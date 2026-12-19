/**
 * 界面：快捷键、加载遮罩。
 * （「选择照片」按钮已按需求删掉，页面只靠轻触屏幕交互。）
 */
import { STATE } from './config.js?v=20261217g';
import { isDemoMode } from './demo.js?v=20261217g';

export function initUI() {
    window.addEventListener('keydown', onKeyDown);
}

/* ---------- 快捷键 ---------- */

function onKeyDown(e) {
    // 在输入框里打字时不触发快捷键
    if (e.target instanceof HTMLInputElement) return;
    // 放过一切组合键：Cmd/Ctrl+S 是「保存网页」，不该把树炸开
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isDemoMode()) return;

    switch (e.key.toLowerCase()) {
        case 'h':
            // 隐藏全部 UI，方便截图 / 录屏当壁纸
            document.body.classList.toggle('ui-hidden-all');
            break;
        case 't':
            STATE.mode = 'TREE';
            STATE.focusTarget = null;
            break;
        case 's':
            STATE.mode = 'SCATTER';
            STATE.focusTarget = null;
            break;
    }
}

export function hideLoader() {
    const loader = document.getElementById('loader');
    if (!loader) return;
    loader.style.opacity = '0';
    setTimeout(() => loader.remove(), 800);
}
