/**
 * 点击位置的 2D 冲击波与火星。
 *
 * 3D 里的粒子负责「树炸开」，这一层负责「指尖按下去的那一下」：
 * 两圈扩散的光环 + 一圈飞散的金色火星 + 一次全屏暖光爆闪，
 * 让点击在手机上也有实打实的反馈。
 */

const SPARK_COUNT = 26;
const COLORS = ['#fff6d6', '#ffe0a3', '#ffd166', '#ffb347', '#ff6b6b', '#8ef0b0'];

let flashEl = null;

export function initBurstEffect() {
    flashEl = document.getElementById('flash');
}

/** @param {number} x 视口坐标 @param {number} y 视口坐标 */
export function spawnBurst(x, y) {
    if (flashEl) {
        flashEl.style.setProperty('--fx', `${(x / window.innerWidth) * 100}%`);
        flashEl.style.setProperty('--fy', `${(y / window.innerHeight) * 100}%`);
        flashEl.classList.remove('fire');
        void flashEl.offsetWidth;
        flashEl.classList.add('fire');
    }

    // 冲击波：两圈错开扩散
    spawnRing(x, y, 0, false);
    spawnRing(x, y, 120, true);

    // 火星：随机方向、随机距离
    for (let i = 0; i < SPARK_COUNT; i++) {
        const angle = (i / SPARK_COUNT) * Math.PI * 2 + Math.random() * 0.35;
        const distance = 70 + Math.random() * 150;
        const size = 3 + Math.random() * 4;

        const dot = document.createElement('div');
        dot.className = 'spark-dot';
        dot.style.setProperty('--x', `${x}px`);
        dot.style.setProperty('--y', `${y}px`);
        dot.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
        dot.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
        dot.style.setProperty('--c', COLORS[Math.floor(Math.random() * COLORS.length)]);
        dot.style.width = `${size}px`;
        dot.style.height = `${size}px`;
        dot.style.animationDelay = `${Math.random() * 60}ms`;
        document.body.appendChild(dot);
        dot.addEventListener('animationend', () => dot.remove(), { once: true });

        // 兜底：极端情况下 animationend 不触发，也不要把节点留在页面上
        setTimeout(() => dot.remove(), 2000);
    }
}

function spawnRing(x, y, delay, thin) {
    const ring = document.createElement('div');
    ring.className = thin ? 'shockwave thin' : 'shockwave';
    ring.style.setProperty('--x', `${x}px`);
    ring.style.setProperty('--y', `${y}px`);
    ring.style.setProperty('--delay', `${delay}ms`);
    document.body.appendChild(ring);
    ring.addEventListener('animationend', () => ring.remove(), { once: true });
    setTimeout(() => ring.remove(), 2500);
}
