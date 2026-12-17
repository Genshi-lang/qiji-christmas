/**
 * 界面：选择照片按钮、快捷键、加载遮罩。
 * （保存视频和玩法弹窗已按需求去掉，页面只留「选择照片」一个按钮。）
 */
import { STATE } from './config.js?v=20261217f';
import { handleImageUpload } from './photos.js?v=20261217f';
import { isDemoMode } from './demo.js?v=20261217f';

export function initUI() {
    document.getElementById('file-input').addEventListener('change', handleImageUpload);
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
