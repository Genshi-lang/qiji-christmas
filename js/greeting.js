/**
 * 炸开时浮出的祝福卡片。
 *
 * 标题固定为店名 + 圣诞祝福，下面的那一句每次随机，且不会连续两次重复 ——
 * 让顾客多点几次也能收到不一样的祝福。
 */

const BLESSINGS = [
    '🎄 圣诞快乐！愿你平安喜乐，万事顺遂，新的一年越来越好 ✨',
    '🎁 圣诞快乐呀～愿所有美好如约而至，所有烦恼都被温柔化解',
    '🎅 叮～你的圣诞祝福已送达！愿你被爱包围，被好运眷顾',
    '🌟 圣诞快乐！愿你和家人平安健康，日子温暖有光',
    '🔔 愿圣诞的星光照亮你的路，愿新年的钟声带来新的希望。圣诞快乐 🎄',
];

let rootEl = null;
let blessEl = null;
let lastIndex = -1;
let hideTimer = 0;

export function initGreeting() {
    rootEl = document.getElementById('greeting');
    blessEl = rootEl ? rootEl.querySelector('.greeting-bless') : null;
}

function pickBlessing() {
    if (BLESSINGS.length === 1) return BLESSINGS[0];

    let index = Math.floor(Math.random() * BLESSINGS.length);
    if (index === lastIndex) index = (index + 1 + Math.floor(Math.random() * (BLESSINGS.length - 1))) % BLESSINGS.length;
    lastIndex = index;
    return BLESSINGS[index];
}

/** 显示一句随机祝福；重复调用会换下一句并重播入场动画。 */
export function showGreeting() {
    if (!rootEl || !blessEl) return;

    clearTimeout(hideTimer);

    // 先撤掉 visible 让 CSS 动画能从 0 重新播一遍
    rootEl.classList.remove('visible');
    void rootEl.offsetWidth;

    blessEl.textContent = pickBlessing();

    document.body.classList.add('greeting-on');
    requestAnimationFrame(() => rootEl.classList.add('visible'));
}

export function hideGreeting() {
    if (!rootEl) return;
    clearTimeout(hideTimer);
    rootEl.classList.remove('visible');
    document.body.classList.remove('greeting-on');
}

export function isGreetingVisible() {
    return Boolean(rootEl && rootEl.classList.contains('visible'));
}
