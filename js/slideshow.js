/**
 * 炸开时中间区域的照片轮播。
 *
 * 为什么不用 3D 里的照片：那些照片会跟着粒子一起乱飞、还会被粒子挡在前面，
 * 用户反馈"根本看不到照片"。所以展示环节交给 DOM —— 固定居中、金框、淡入淡出，
 * 一张一张过，永远在标题和祝福之间的空档里，粒子再多也挡不住。
 *
 * 另外这里管一个体验规则：一轮照片没放完之前，点击屏幕不会把星云收回成树，
 * 免得用户刚看到第二张就被打断。
 */
import { gallerySources } from './photos.js?v=20261217f';

/** 每张停留时长（ms）。 */
const HOLD = 2600;
/** 换图时的淡出淡入时长（ms）。 */
const FADE = 620;
/** 没有照片时，占位卡停留多久算"放完一轮"。 */
const PLACEHOLDER_HOLD = 3200;

let stage = null;
let frame = null;
let imgEl = null;
let cardEl = null;
let tipEl = null;

let order = [];
let cursor = 0;
let timer = null;
let running = false;
let finished = false;
let usingPlaceholder = true;

export function initSlideshow() {
    stage = document.getElementById('photo-stage');
    frame = document.getElementById('photo-stage-frame');
    imgEl = document.getElementById('photo-stage-img');
    cardEl = document.getElementById('photo-stage-card');
    tipEl = document.getElementById('photo-stage-tip');
}

/** 一轮照片是否已经放完（没放完时不允许收拢成树）。 */
export function isSlideshowFinished() {
    return finished;
}

export function isSlideshowRunning() {
    return running;
}

/** 开始新一轮：洗牌、立刻显示第一张。 */
export function startSlideshow() {
    if (!stage) return;

    running = true;
    finished = false;
    cursor = 0;

    const sources = gallerySources();
    usingPlaceholder = sources.length === 0;
    order = shuffle(sources);

    // 占位卡没有图，直接把图藏起来
    imgEl.hidden = usingPlaceholder;
    cardEl.hidden = !usingPlaceholder;

    stage.classList.add('is-on');
    stage.classList.remove('is-fading');
    stage.dataset.finished = '0';
    stage.dataset.total = String(order.length);

    if (usingPlaceholder) {
        setTip('还没有照片，点「选择照片」把你的照片放进来');
        // 占位卡也算一轮，但时间短一点，避免用户被卡住太久
        timer = setTimeout(() => {
            finished = true;
            setTip('轻触屏幕，让粒子重新聚成圣诞树');
        }, PLACEHOLDER_HOLD);
        return;
    }

    showCurrent(0);
    setTip('照片播放中 · 放完后轻触屏幕回到圣诞树');

    const advance = () => {
        if (cursor + 1 >= order.length) {
            finished = true;
            stage.dataset.finished = '1';
            setTip('轻触屏幕，让粒子重新聚成圣诞树');
            return;
        }
        cursor += 1;
        showCurrent(cursor);
        timer = setTimeout(advance, HOLD);
    };
    timer = setTimeout(advance, HOLD);
}

/** 收拢时调用：停掉计时器并淡出。 */
export function stopSlideshow() {
    running = false;
    finished = false;
    clearTimeout(timer);
    timer = null;
    if (!stage) return;
    stage.classList.remove('is-on', 'is-fading');
}

/** 播放中被点了屏幕：轻轻提一句，别让人以为是点坏了。 */
export function nudgeSlideshow() {
    if (!stage || !running || finished) return;
    stage.classList.remove('is-nudge');
    // 强制重排，让下一次添加能重新触发动画
    void stage.offsetWidth;
    stage.classList.add('is-nudge');
    setTimeout(() => stage.classList.remove('is-nudge'), 600);
}

function showCurrent(index) {
    const src = order[index];
    if (!src) return;

    // 先淡出旧图，半程时换 src 再淡入，切换不会「啪」地跳一下
    stage.classList.add('is-fading');
    setTimeout(() => {
        imgEl.src = src;
        const done = () => stage.classList.remove('is-fading');
        if (imgEl.complete) {
            requestAnimationFrame(done);
        } else {
            imgEl.onload = done;
            imgEl.onerror = done;
        }
    }, FADE * 0.45);
}

function setTip(text) {
    if (tipEl) tipEl.textContent = text;
}

/** Fisher–Yates：每轮顺序都不一样，但一轮之内不重复。 */
function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}
