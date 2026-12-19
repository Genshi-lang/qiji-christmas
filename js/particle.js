/**
 * 单个粒子的行为：在「树形」「散开」「聚焦」三种目标位置之间插值。
 */
import * as THREE from 'three';
import { CONFIG, STATE } from './config.js?v=20261217u';
import { camera, mainGroup, clock } from './scene.js?v=20261217u';
import { damp } from './utils.js?v=20261217u';

/**
 * 复用的临时对象。
 * 原来的实现每个粒子每帧都 `new THREE.Vector3(s,s,s)`，FOCUS 模式下还要再
 * `new THREE.Matrix4().invert()` —— 3500 个粒子 × 60fps 就是每秒二十多万个
 * 一次性对象，GC 压力全浪费在这上面了。
 */
const _tmpScale = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _invMatrix = new THREE.Matrix4();

/**
 * FOCUS 模式下被选中照片飞到的位置（世界坐标）。
 * 原来是写死的 (0, 2, 35)，竖屏手机把相机推到 65 开外后，照片只占屏幕一小块。
 * 改成「相机正前方固定距离」，不管横竖屏、无论用户怎么缩放，照片的观感大小都一致。
 */
const FOCUS_DISTANCE = 18;
const _camDir = new THREE.Vector3();
const _focusWorld = new THREE.Vector3();

export const particleSystem = [];

/** 所有 InstancedMesh，每帧统一置一次 needsUpdate。 */
export const instancedMeshes = [];

export function registerInstancedMesh(mesh) {
    instancedMeshes.push(mesh);
    return mesh;
}

export class Particle {
    /**
     * @param {THREE.Object3D} mesh
     *   照片是真正在场景图里的 Group；装饰物和金尘则是**游离的 Object3D**
     *   —— 它不进场景图，只当一个持久的变换容器（位置 / 旋转 / 缩放），
     *   每帧把合成好的矩阵写进对应 InstancedMesh 的第 index 个实例。
     *   这样 3500 个粒子从 3500 次 draw call 压缩到 6 次。
     * @param {{mesh: THREE.InstancedMesh, index: number} | null} instanced
     */
    constructor(mesh, type, isDust = false, instanced = null) {
        this.mesh = mesh;
        this.type = type;
        this.isDust = isDust;
        this.instanced = instanced;

        this.posTree = new THREE.Vector3();
        this.posScatter = new THREE.Vector3();
        this.baseScale = mesh.scale.x;

        const speedMult = type === 'PHOTO' ? 0.3 : 2.0;
        this.spinSpeed = new THREE.Vector3(
            (Math.random() - 0.5) * speedMult,
            (Math.random() - 0.5) * speedMult,
            (Math.random() - 0.5) * speedMult
        );

        this.calculatePositions();
    }

    calculatePositions() {
        this.randomizeScatterPosition(this.isDust ? 12 : 8, this.isDust ? 20 : 12);

        if (this.type === 'PHOTO') {
            // 照片的树形位置由 photos.js 的 updatePhotoLayout() 统一排布
            this.posTree.set(0, 0, 0);
            return;
        }

        const h = CONFIG.particles.treeHeight;
        let t = Math.pow(Math.random(), 0.8);
        const y = t * h - h / 2;

        const rMax = Math.max(CONFIG.particles.treeRadius * (1.0 - t), 0.5);
        const angle = t * 50 * Math.PI + Math.random() * Math.PI;
        const r = rMax * (0.8 + Math.random() * 0.4);

        this.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    }

    /** 在一个球壳里均匀取点，作为散开时的位置。 */
    randomizeScatterPosition(minR, spread) {
        const r = minR + Math.random() * spread;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        this.posScatter.set(
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.sin(phi) * Math.sin(theta),
            r * Math.cos(phi)
        );
    }

    update(dt, mode, focusTargetMesh) {
        const isFocused = Boolean(focusTargetMesh) && this.mesh === focusTargetMesh;

        let target;
        if (isFocused) {
            // 相机正前方 —— 位置和大小都不受树的旋转影响，竖屏横屏观感一致
            camera.getWorldDirection(_camDir);
            _focusWorld.copy(camera.position).addScaledVector(_camDir, FOCUS_DISTANCE);

            // 世界坐标换算回 mainGroup 局部坐标
            _invMatrix.copy(mainGroup.matrixWorld).invert();
            target = _tmpTarget.copy(_focusWorld).applyMatrix4(_invMatrix);
        } else if (mode === 'SCATTER' || mode === 'FOCUS') {
            target = this.posScatter;
        } else {
            target = this.posTree;
        }

        // 点击炸开的瞬间把归位速度拉高，配合 STATE.burst 的衰减，
        // 粒子会「砰」地弹出去，再慢慢飘散，而不是匀速平移。
        const burstBoost = mode === 'SCATTER' ? 1 + STATE.burst * 3.4 : 1;
        this.mesh.position.lerp(target, damp((isFocused ? 5.0 : 2.0) * burstBoost, dt));

        if (mode === 'SCATTER') {
            this.mesh.rotation.x += this.spinSpeed.x * dt;
            this.mesh.rotation.y += this.spinSpeed.y * dt;
            this.mesh.rotation.z += this.spinSpeed.z * dt;
        } else if (mode === 'TREE') {
            if (this.type === 'PHOTO') {
                this.mesh.lookAt(0, this.mesh.position.y, 0);
                this.mesh.rotateY(Math.PI);
            } else {
                const k = damp(1.0, dt);
                this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, 0, k);
                this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, 0, k);
                this.mesh.rotation.y += 0.5 * dt;
            }
        }

        if (isFocused) this.mesh.lookAt(camera.position);

        this.mesh.scale.lerp(_tmpScale.setScalar(this.targetScale(mode, isFocused)), damp(4, dt));

        if (this.instanced) {
            this.mesh.updateMatrix();
            this.instanced.mesh.setMatrixAt(this.instanced.index, this.mesh.matrix);
        }
    }

    targetScale(mode, isFocused) {
        // 炸开时照片飞到镜头前要「让位」给上下两段祝福文字，所以略小一点；
        // 演示模式的 FOCUS 没有文字，可以更大更满。
        if (isFocused) return mode === 'SCATTER' ? 3.2 : 4.5;

        if (this.isDust) {
            // 金尘只在散开时出现，聚成树时缩到 0 藏起来
            if (mode === 'TREE') return 0;
            return this.baseScale * (0.8 + 0.4 * Math.sin(clock.elapsedTime * 4 + this.mesh.id));
        }
        // 炸开时真正的展示交给 DOM 轮播，3D 里的照片只当背景，不用再放大
        if (mode === 'SCATTER' && this.type === 'PHOTO') return this.baseScale;
        if (mode === 'FOCUS') return this.baseScale * 0.8;
        return this.baseScale;
    }
}

/** 每帧更新全部粒子，最后统一提交实例矩阵。 */
export function updateParticles(dt, mode, focusTarget) {
    for (const p of particleSystem) p.update(dt, mode, focusTarget);
    for (const m of instancedMeshes) m.instanceMatrix.needsUpdate = true;
}

/**
 * 重新撒一遍散开位置。
 * 每次点击都换一组落点，连续点几下会像一次次新的爆炸，而不是同一团星云在抖。
 */
export function reseedScatter(factor = 1.25) {
    for (const p of particleSystem) {
        p.randomizeScatterPosition(
            (p.isDust ? 12 : 8) * factor,
            (p.isDust ? 20 : 12) * factor
        );
    }
}
