/**
 * 炸开时中间区域播放的圣诞视频。
 *
 * 交互：点一下屏幕 → 粒子炸开的同时视频在金框里从头播（带声音，点击本身就是播放手势）。
 * 规则：视频没播完时点屏幕不会把星云收回成树，只轻轻抖一下；播完后再点才收拢。
 *
 * 视频 960×720、约 4.6MB：在这个金框尺寸下看着清楚，加载也快。为了"点下去就有画面"做了两件事：
 *  1. 页面一打开就在后台静默下载，用户看树的这几秒足够把它拉下来；
 *  2. 网络慢时金框下会显示「视频加载中 xx%」，并且数据一到就自动起播，不会一直是黑框。
 */

/** 公网用 jsDelivr 拉同一个仓库里的视频：国内比 GitHub Pages 快，而且支持分片。
 *  用提交号固定版本（不用 @main），否则 jsDelivr 会长时间命中旧的 10MB 缓存。 */
const CDN_SRC = 'https://cdn.jsdelivr.net/gh/Genshi-lang/qiji-christmas@08a4b91/assets/qiji-christmas.mp4';
const LOCAL_SRC = './assets/qiji-christmas.mp4';

let stage = null;
let frame = null;
let video = null;
let tipEl = null;
let barEl = null;

let running = false;
let finished = false;
let duration = 0;
let sourcePromise = null;
let wantPlay = false;
let stallTimer = 0;
let watchTimer = 0;

/** 本地/局域网直接用同源文件（最快）；公网优先走 CDN，失败再回落到同源。 */
function isLocalHost() {
    const h = location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '' || /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(h);
}

let usingCdn = false;

function loadSource() {
    if (sourcePromise) return sourcePromise;

    sourcePromise = Promise.resolve().then(() => {
        if (!video) return;

        if (isLocalHost()) {
            video.src = LOCAL_SRC;
            video.load();
            return;
        }

        // 公网直接挂 CDN 地址：能播就不折腾，播不了（被墙/超时）再换回同源
        usingCdn = true;
        video.src = CDN_SRC;
        video.load();
    });

    return sourcePromise;
}

/** CDN 拉不动时的退路：换回 GitHub Pages 同源文件再试一次。 */
function fallbackToLocal() {
    if (!video || !usingCdn) return;
    usingCdn = false;
    video.src = LOCAL_SRC;
    video.load();
    if (running && !finished) {
        setTip('正在换一条线路加载视频…');
        wantPlay = true;
    }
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
        if (barEl) {
            const total = duration || video.duration || 0;
            const pct = total > 0 ? Math.min(100, (video.currentTime / total) * 100) : 0;
            barEl.style.width = pct.toFixed(1) + '%';
        }
        // 画面在走就说明没卡了，文案自动复位，别让「缓冲中」一直挂着
        if (running && !finished && video.currentTime > 0.2 && !video.paused) {
            if (tipEl && tipEl.textContent.indexOf('视频播放中') !== 0) {
                setTip('视频播放中 · 播完轻触屏幕回到圣诞树');
            }
        }
    });

    // 下载/缓冲期间告诉用户在下东西，别让金框干黑着
    video.addEventListener('progress', reportLoading);

    video.addEventListener('waiting', () => {
        if (!running || finished) return;
        // 卡顿要持续一小会儿才提示，避免一帧的抖动就闪出「缓冲中」
        clearTimeout(stallTimer);
        stallTimer = setTimeout(() => {
            if (running && !finished && video.paused === false && video.readyState < 3) {
                setTip('视频缓冲中…');
            }
        }, 900);
    });

    // 数据够了就起播：用户点得早、网又慢的情况下靠它兜住
    video.addEventListener('canplay', () => {
        if (wantPlay && running && !finished) playNow();
    });

    video.addEventListener('playing', () => {
        clearTimeout(stallTimer);
        if (!running || finished) return;
        setTip('视频播放中 · 播完轻触屏幕回到圣诞树');
    });

    video.addEventListener('ended', () => {
        wantPlay = false;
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
        if (usingCdn) {
            fallbackToLocal();
            return;
        }
        setTip('视频加载失败，轻触屏幕回到圣诞树');
        finished = true;
        if (stage) stage.dataset.finished = '1';
    });

    // 提前开始下载，别等用户点了才开始拉视频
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
    wantPlay = true;
    stage.classList.add('is-on');
    stage.classList.remove('is-fading', 'is-nudge');
    stage.dataset.finished = '0';
    if (barEl) barEl.style.width = '0%';

    if (!video) return;

    setTip('视频加载中…');
    await loadSource();
    if (!video.src) return;

    try {
        video.currentTime = 0;
    } catch (err) {
        /* 元数据还没到手时设置 currentTime 会抛错，忽略即可 */
    }
    video.muted = false;
    playNow();

    // 兜底看门狗：6 秒还起不来（CDN 太慢/卡住），就换同源再试
    clearTimeout(watchTimer);
    watchTimer = setTimeout(() => {
        if (!running || finished) return;
        if (video.readyState < 3 && usingCdn) fallbackToLocal();
    }, 6000);
}

function playNow() {
    if (!video) return;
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
    wantPlay = false;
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

    // 如果之前因为没数据没播起来，这一下点击也算手势，再试一次
    if (video && video.paused && !finished) {
        wantPlay = true;
        playNow();
    }
}

function reportLoading() {
    if (!running || finished || !video) return;
    if (video.readyState >= 3) return; // 已经能播了就不用报进度

    const total = duration || video.duration || 0;
    if (!total || !video.buffered.length) {
        setTip('视频加载中…');
        return;
    }
    const pct = Math.min(99, Math.round((video.buffered.end(video.buffered.length - 1) / total) * 100));
    setTip(`视频加载中 ${pct}%`);
}

function setTip(text) {
    if (tipEl) tipEl.textContent = text;
    if (frame) frame.dataset.tip = text;
}

// 调试用：暴露总时长，方便在控制台核对
export function getSlideshowDuration() {
    return duration;
}
