/**
 * 炸开时中间区域播放的圣诞视频。
 *
 * 原来这里是照片轮播，现在改成一条完整视频：点一下屏幕，粒子炸开的同时
 * 视频在金框里开始播（从第 0 秒开始，带声音，用户点击本身就是播放手势）。
 *
 * 仍然保留那条体验规则：视频没播完时点屏幕不会把星云收回成树，
 * 只轻轻抖一下提示「还在播放」；播完后再点才收拢。
 */

let stage = null;
let frame = null;
let video = null;
let tipEl = null;
let barEl = null;

let running = false;
let finished = false;
let duration = 0;
let sourcePromise = null;

/**
 * 把视频挂上去。
 * 视频有 10MB 出头，所以在页面一打开就开始默默下载（用户这时在看圣诞树），
 * 等他点屏幕炸开时，多半已经在本地缓存里，一按就能播。
 */
function loadSource() {
    if (sourcePromise) return sourcePromise;

    sourcePromise = (async () => {
        if (!video) return;
        video.src = './assets/qiji-christmas.mp4';
        video.load();
    })();

    return sourcePromise;
}

export function initSlideshow() {
    stage = document.getElementById('photo-stage');
    frame = document.getElementById('photo-stage-frame');
    video = document.getElementById('photo-stage-video');
    tipEl = document.getElementById('photo-stage-tip');
    barEl = document.getElementById('photo-stage-bar');

    if (!video) return;

    video.addEventListener('loadedmetadata', () => {
        duration = Number.isFinite(video.duration) ? video.duration : 0;
    });

    // 金框下面的细进度条，播到哪儿一目了然
    video.addEventListener('timeupdate', () => {
        if (!barEl) return;
        const total = duration || video.duration || 0;
        const pct = total > 0 ? Math.min(100, (video.currentTime / total) * 100) : 0;
        barEl.style.width = pct.toFixed(1) + '%';
    });

    video.addEventListener('ended', () => {
        finished = true;
        if (stage) stage.dataset.finished = '1';
        setTip('轻触屏幕，让粒子重新聚成圣诞树');
        // 停在最后一帧：有些浏览器 ended 后会把画面刷黑，回退一点点更稳
        try {
            const total = video.duration || duration;
            if (total > 0) video.currentTime = Math.max(0, total - 0.05);
        } catch (err) {
            /* 忽略 */
        }
    });

    video.addEventListener('error', () => {
        setTip('视频加载失败，轻触屏幕回到圣诞树');
        finished = true;
        if (stage) stage.dataset.finished = '1';
    });

    // 提前开始下载，别等用户点了才开始拉 10MB
    loadSource();
}

/** 视频是否已经播完（没播完时不允许收拢成树）。 */
export function isSlideshowFinished() {
    return finished;
}

export function isSlideshowRunning() {
    return running;
}

/** 炸开时调用：视频从 0 开始播。 */
export async function startSlideshow() {
    if (!stage) return;

    running = true;
    finished = false;
    stage.classList.add('is-on');
    stage.classList.remove('is-fading', 'is-nudge');
    stage.dataset.finished = '0';
    setTip('视频播放中 · 播完轻触屏幕回到圣诞树');
    if (barEl) barEl.style.width = '0%';

    if (!video) return;

    // 第一次炸开时按需把视频源准备好（本地 mp4 或 base64 兜底）
    await loadSource();
    if (!video.src) return;

    try {
        video.currentTime = 0;
    } catch (err) {
        /* 元数据还没到手时设置 currentTime 会抛错，忽略即可 */
    }
    video.muted = false;
    const playing = video.play();
    if (playing && typeof playing.catch === 'function') {
        playing.catch(() => {
            // 浏览器拦了有声自动播放：退一步先静音播，总比不播好
            video.muted = true;
            video.play().catch(() => {
                setTip('轻触屏幕，让视频开始播放');
            });
        });
    }
}

/** 收拢时调用：暂停并回到开头，下次炸开还是从头播。 */
export function stopSlideshow() {
    running = false;
    finished = false;
    if (stage) {
        stage.classList.remove('is-on', 'is-fading', 'is-nudge');
        stage.dataset.finished = '0';
    }
    if (!video) return;
    if (barEl) barEl.style.width = '0%';
    try {
        video.pause();
        video.currentTime = 0;
    } catch (err) {
        /* 忽略：视频还没拿到元数据 */
    }
}

/** 播放中又被点了屏幕：抖一下 + 提示，别让人以为是点坏了。 */
export function nudgeSlideshow() {
    if (!stage || !running || finished) return;

    stage.classList.remove('is-nudge');
    void stage.offsetWidth; // 强制重排，让动画能重新触发
    stage.classList.add('is-nudge');
    setTimeout(() => stage.classList.remove('is-nudge'), 600);

    // 如果之前被浏览器拦了播放，这一下点击也算手势，再试一次
    if (video && video.paused && !finished) {
        video.play().catch(() => {});
    }
}

function setTip(text) {
    if (tipEl) tipEl.textContent = text;
    if (frame) frame.dataset.tip = text;
}

// 调试用：暴露总时长，方便在控制台核对
export function getSlideshowDuration() {
    return duration;
}
