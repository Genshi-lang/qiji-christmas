/**
 * 入口：搭好场景，绑定「轻触屏幕 → 粒子炸开 + 圣诞祝福」的交互，然后跑渲染循环。
 *
 * 点击交互全部走 pointer 事件，手机和电脑同一套逻辑；
 * 判断「轻触」还是「拖拽」靠按下到抬起的位移与时长，拖拽旋转不会误触。
 */
import { CONFIG, STATE, applyQuality } from './config.js?v=20261217j';
import { initScene, composer, controls, mainGroup, clock } from './scene.js?v=20261217j';
import { createTree, createDust, updateStar } from './tree.js?v=20261217j';
import { createSnow, updateSnow } from './snow.js?v=20261217j';
import { initPhotos, loadInitialPhotos } from './photos.js?v=20261217j';
import { updateParticles, reseedScatter, particleSystem } from './particle.js?v=20261217j';
import { initUI, hideLoader } from './ui.js?v=20261217j';
import { initDemo, updateDemo } from './demo.js?v=20261217j';
import { initSparkBurst, triggerSparkBurst, updateSparkBurst } from './sparkburst.js?v=20261217j';
import { initBurstEffect, spawnBurst } from './burst.js?v=20261217j';
import { initGreeting, showGreeting, hideGreeting, isGreetingVisible } from './greeting.js?v=20261217j';
import {
    initSlideshow,
    startSlideshow,
    stopSlideshow,
    isSlideshowFinished,
    nudgeSlideshow,
} from './slideshow.js?v=20261217j';

/** 按下到抬起超过这个位移（px）就当成拖拽，不触发炸开。 */
const TAP_MOVE_LIMIT = 14;
/** 按住超过这个时长（ms）也不再当成轻触。 */
const TAP_TIME_LIMIT = 600;
/** 两次触发之间的最小间隔，防止连点把动画打得乱跳。 */
const TAP_COOLDOWN = 320;

let lastTapAt = 0;

function boot() {
    const tier = applyQuality();
    console.info(
        `[tree] 画质档位：${tier}（装饰物 ${CONFIG.particles.count} / 金尘 ${CONFIG.particles.dustCount} / 雪花 ${CONFIG.particles.snowCount}）`
    );

    initDemo(pickRandomPhoto);

    initScene();
    createTree();
    createDust();
    createSnow();
    initPhotos();
    initUI();
    initSparkBurst();
    initBurstEffect();
    initGreeting();
    initSlideshow();
    bindTap();

    animate();
    hideLoader();

    loadInitialPhotos();
}

/** 随机挑一张照片作为 FOCUS 目标（演示模式用）。 */
function pickRandomPhoto() {
    const photos = particleSystem.filter((p) => p.type === 'PHOTO');
    return photos.length ? photos[Math.floor(Math.random() * photos.length)].mesh : null;
}

/* ---------- 轻触交互 ---------- */

function bindTap() {
    const surface = document.getElementById('canvas-container');
    if (!surface) return;

    let startX = 0;
    let startY = 0;
    let startAt = 0;
    let moved = false;
    let tracking = false;

    surface.addEventListener('pointerdown', (e) => {
        // 鼠标只认左键；触摸和手写笔都算
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        tracking = true;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        startAt = performance.now();
    });

    surface.addEventListener('pointermove', (e) => {
        if (!tracking) return;
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > TAP_MOVE_LIMIT) moved = true;
    });

    surface.addEventListener('pointercancel', () => { tracking = false; });

    surface.addEventListener('pointerup', (e) => {
        if (!tracking) return;
        tracking = false;

        if (moved) return;
        if (performance.now() - startAt > TAP_TIME_LIMIT) return;

        trigger(e.clientX, e.clientY);
    });

    // 键盘也能玩：空格 / 回车
    window.addEventListener('keydown', (e) => {
        if (e.target instanceof HTMLInputElement) return;
        if (e.code !== 'Space' && e.code !== 'Enter') return;
        e.preventDefault();
        trigger(window.innerWidth / 2, window.innerHeight / 2);
    });
}

/**
 * 一次点击 = 一次爆炸或一次收拢。
 * 树在 → 炸成星云并送出祝福；星云在 → 重新聚成树。
 */
function trigger(x, y) {
    const now = performance.now();
    if (now - lastTapAt < TAP_COOLDOWN) return;
    lastTapAt = now;

    document.getElementById('tap-hint')?.classList.add('gone');

    if (STATE.mode === 'SCATTER' || isGreetingVisible()) {
        // 照片还在轮播时先别收：用户正看照片，突然缩回树上会很突兀
        if (!isSlideshowFinished()) {
            nudgeSlideshow();
            return;
        }
        gatherTree();
    } else {
        explodeTree(x, y);
    }
}

function explodeTree(x, y) {
    STATE.mode = 'SCATTER';
    STATE.focusTarget = null;
    STATE.burst = 1;

    reseedScatter(1.2);
    triggerSparkBurst();
    spawnBurst(x, y);
    showGreeting();
    startSlideshow();
}

function gatherTree() {
    STATE.mode = 'TREE';
    STATE.focusTarget = null;
    STATE.burst = 0;
    stopSlideshow();
    hideGreeting();
}

/* ---------- 渲染循环 ---------- */

function animate() {
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.1); // 切回标签页时 dt 会很大，钳一下防止粒子瞬移

    STATE.burst = Math.max(0, STATE.burst - dt * 1.6);

    updateDemo(dt, pickRandomPhoto);
    updateRotation(dt);

    // 必须在 updateParticles 之前刷新：FOCUS 模式要把世界坐标换算回 mainGroup
    // 的局部坐标，而 matrixWorld 默认要等到 render() 才更新。
    mainGroup.updateMatrixWorld(true);

    updateParticles(dt, STATE.mode, STATE.focusTarget);
    updateSnow(dt);
    updateSparkBurst(dt);
    updateStar();

    controls.update();
    composer.render();
}

/** 散开时轻微自转，聚成树时慢慢转，用户拖拽时暂停。 */
function updateRotation(dt) {
    if (!STATE.userControllingCamera) {
        const spin = STATE.mode === 'TREE' ? 0.3 : 0.1;
        STATE.rotation.y += spin * dt;
        if (STATE.mode === 'TREE') {
            STATE.rotation.x += (0 - STATE.rotation.x) * 2.0 * dt;
        }
    }

    mainGroup.rotation.y = STATE.rotation.y;
    mainGroup.rotation.x = STATE.rotation.x;
}

boot();
