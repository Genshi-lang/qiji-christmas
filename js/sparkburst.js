/**
 * 3D 火星爆发：在树心炸出一团金色碎钻，配合树的粒子散开一起使用。
 *
 * 独立挂在 scene 上（不跟着 mainGroup 转），所以爆炸的形状不会被树的朝向带偏。
 * 用一份 Points + AdditiveBlending 搞定，几百颗火星只有一个 draw call。
 */
import * as THREE from 'three';
import { scene } from './scene.js?v=20261217l';
import { createSparkTexture } from './utils.js?v=20261217l';

const COUNT = 300;
const CENTER = new THREE.Vector3(0, 2, 0);

const PALETTE = [
    [1.0, 0.97, 0.82],   // 暖白
    [1.0, 0.86, 0.45],   // 香槟金
    [1.0, 0.72, 0.28],   // 琥珀
    [1.0, 0.42, 0.35],   // 圣诞红
    [0.58, 0.92, 0.68],  // 松针绿
];

let points = null;
let positions = null;
let colors = null;
let velocities = null;
let baseColors = null;
let lifeTotal = null;
let lifeLeft = null;
let delay = null;
let active = false;

export function initSparkBurst() {
    positions = new Float32Array(COUNT * 3);
    colors = new Float32Array(COUNT * 3);
    velocities = new Float32Array(COUNT * 3);
    baseColors = new Float32Array(COUNT * 3);
    lifeTotal = new Float32Array(COUNT);
    lifeLeft = new Float32Array(COUNT);
    delay = new Float32Array(COUNT);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
        size: 0.9,
        map: createSparkTexture(),
        vertexColors: true,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
    });

    points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.visible = false;
    scene.add(points);
}

export function triggerSparkBurst() {
    if (!points) return;

    for (let i = 0; i < COUNT; i++) {
        // 出发点集中在树心附近的一小团，看起来才像「从一处炸开」
        positions[i * 3] = CENTER.x + (Math.random() - 0.5) * 1.6;
        positions[i * 3 + 1] = CENTER.y + (Math.random() - 0.5) * 1.6;
        positions[i * 3 + 2] = CENTER.z + (Math.random() - 0.5) * 1.6;

        // 球面均匀方向，速度拉开层次
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 7 + Math.pow(Math.random(), 0.6) * 26;

        velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
        velocities[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed * 0.9 + 2;
        velocities[i * 3 + 2] = Math.cos(phi) * speed;

        const c = PALETTE[Math.floor(Math.random() * PALETTE.length)];
        baseColors[i * 3] = c[0];
        baseColors[i * 3 + 1] = c[1];
        baseColors[i * 3 + 2] = c[2];
        colors[i * 3] = c[0];
        colors[i * 3 + 1] = c[1];
        colors[i * 3 + 2] = c[2];

        lifeTotal[i] = 0.9 + Math.random() * 1.1;
        lifeLeft[i] = lifeTotal[i];
        delay[i] = Math.random() * 0.22;
    }

    points.geometry.attributes.position.needsUpdate = true;
    points.geometry.attributes.color.needsUpdate = true;
    points.visible = true;
    active = true;
}

export function updateSparkBurst(dt) {
    if (!active || !points) return;

    let alive = 0;
    const drag = Math.exp(-1.5 * dt);

    for (let i = 0; i < COUNT; i++) {
        if (delay[i] > 0) {
            delay[i] -= dt;
            colors[i * 3] = 0;
            colors[i * 3 + 1] = 0;
            colors[i * 3 + 2] = 0;
            alive++;
            continue;
        }

        lifeLeft[i] -= dt;
        if (lifeLeft[i] <= 0) {
            colors[i * 3] = 0;
            colors[i * 3 + 1] = 0;
            colors[i * 3 + 2] = 0;
            continue;
        }

        alive++;

        positions[i * 3] += velocities[i * 3] * dt;
        positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
        positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;

        // 空气阻力 + 一点点下坠，火星才有「散开又慢慢落下」的重量感
        velocities[i * 3] *= drag;
        velocities[i * 3 + 1] = velocities[i * 3 + 1] * drag - 6 * dt;
        velocities[i * 3 + 2] *= drag;

        // 加法混合下，颜色乘亮度就等于淡出，不用改材质透明度
        const k = lifeLeft[i] / lifeTotal[i];
        const fade = k * k;
        colors[i * 3] = baseColors[i * 3] * fade;
        colors[i * 3 + 1] = baseColors[i * 3 + 1] * fade;
        colors[i * 3 + 2] = baseColors[i * 3 + 2] * fade;
    }

    points.geometry.attributes.position.needsUpdate = true;
    points.geometry.attributes.color.needsUpdate = true;

    if (alive === 0) {
        active = false;
        points.visible = false;
    }
}
