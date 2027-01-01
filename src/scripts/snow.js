import { activeHoliday } from './holidays.js';

// 飄雪＋積雪：雪落到畫面最下面會慢慢堆高，滑鼠或手指劃過去可以把雪撥開。
// 下 90 秒就停，停了以後不再重畫，不會一直佔用電腦教室的電腦。
const OFF_KEY = 'teaching-site:snow-off'; // sessionStorage：電腦是共用的，關掉只影響這個分頁
const SNOW_MS = 90 * 1000;
const COL = 4; // 積雪每一欄的寬度（px）
const MAX_DEPTH = 46;

// 雪在文字後面。深色模式的字是淺色的，積雪要跟著變暗，字疊在雪上才看得清楚。
function isDark() {
  const theme = document.documentElement.getAttribute('data-theme');
  return theme ? theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
}

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function isOff() {
  try {
    return sessionStorage.getItem(OFF_KEY) === '1';
  } catch {
    return false;
  }
}

function startSnow() {
  const canvas = document.createElement('canvas');
  canvas.className = 'snow-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  document.body.classList.add('has-snow');
  const ctx = canvas.getContext('2d');

  let w = 0;
  let h = 0;
  let depth = [];
  let flakes = [];
  let frame = 0;
  let last = 0;
  let elapsed = 0;

  const newFlake = (y) => ({
    x: Math.random() * w,
    y,
    r: 1.4 + Math.random() * 2.8,
    speed: 40 + Math.random() * 60,
    phase: Math.random() * Math.PI * 2,
  });

  // 每一欄的高度上限有一點起伏，堆滿時才不會變成一條直線
  const limit = (i) => MAX_DEPTH * (0.72 + 0.18 * Math.sin(i / 23) + 0.1 * Math.sin(i / 7));

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const cols = Math.ceil(w / COL) + 1;
    depth = Array.from({ length: cols }, (_, i) => depth[i] ?? 0);
  }

  function land(flake) {
    const center = Math.round(flake.x / COL);
    const spread = 7;
    for (let d = -spread; d <= spread; d++) {
      const i = center + d;
      if (i < 0 || i >= depth.length) continue;
      const add = flake.r * 2 * (1 - Math.abs(d) / (spread + 1));
      depth[i] = Math.max(depth[i], Math.min(limit(i), depth[i] + add));
    }
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(96, 116, 150, 0.35)';
    ctx.lineWidth = 0.75;
    for (const f of flakes) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-2, h + 2);
    depth.forEach((d, i) => ctx.lineTo(i * COL, h - d + (d < 0.5 ? 2 : 0)));
    ctx.lineTo(w + 2, h + 2);
    ctx.closePath();
    const shade = ctx.createLinearGradient(0, h - MAX_DEPTH, 0, h);
    const dark = isDark();
    shade.addColorStop(0, dark ? '#56617a' : '#ffffff');
    shade.addColorStop(1, dark ? '#38415a' : '#dbe5f2');
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.stroke();
  }

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    elapsed += dt * 1000;
    const snowing = elapsed < SNOW_MS;
    flakes = flakes.filter((f) => {
      f.y += f.speed * dt;
      f.x += Math.sin(f.phase + f.y / 60) * 14 * dt;
      const col = Math.min(depth.length - 1, Math.max(0, Math.round(f.x / COL)));
      if (f.y < h - depth[col]) return true;
      land(f);
      if (snowing) Object.assign(f, newFlake(-10));
      return snowing;
    });
    draw();
    frame = flakes.length ? requestAnimationFrame(tick) : 0;
  }

  function run() {
    if (frame || !flakes.length) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function onPointer(event) {
    if (event.clientY < h - MAX_DEPTH - 6) return;
    const center = Math.round(event.clientX / COL);
    for (let i = Math.max(0, center - 7); i <= Math.min(depth.length - 1, center + 7); i++) {
      depth[i] *= 0.35 + 0.65 * (Math.abs(i - center) / 8);
    }
    if (!frame) draw();
  }

  function onResize() {
    resize();
    if (!frame) draw();
  }

  const onVisibility = () => (document.hidden ? pause() : run());

  resize();
  if (reduceMotion()) {
    // 系統設定「減少動態效果」：不飄雪，直接放一層積好的雪
    depth = depth.map((_, i) => limit(i) * 0.7);
    draw();
  } else {
    const count = Math.min(90, Math.max(30, Math.round(w / 16)));
    flakes = Array.from({ length: count }, () => newFlake((Math.random() * 1.6 - 1) * h));
    run();
  }
  // 切換深淺色時，如果雪已經停了也要重畫一次
  const themeWatcher = new MutationObserver(() => {
    if (!frame) draw();
  });
  themeWatcher.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  window.addEventListener('resize', onResize);
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    pause();
    themeWatcher.disconnect();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointer);
    document.removeEventListener('visibilitychange', onVisibility);
    canvas.remove();
    document.body.classList.remove('has-snow');
  };
}

// enabled：這一頁要不要下雪。還沒登入的班級選擇畫面一律會下。
export function initSnow(enabled) {
  const locked =
    document.querySelector('[data-site-gate]') &&
    document.documentElement.getAttribute('data-gate-state') !== 'unlocked';
  if (!activeHoliday()?.snow || !(enabled || locked)) return;

  let stop = isOff() ? null : startSnow();

  const themeToggle = document.querySelector('[data-theme-toggle]');
  if (!themeToggle) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'theme-toggle';
  const label = () => (button.textContent = stop ? '停止下雪' : '開始下雪');
  label();
  button.addEventListener('click', () => {
    if (stop) {
      stop();
      stop = null;
    } else {
      stop = startSnow();
    }
    try {
      if (stop) sessionStorage.removeItem(OFF_KEY);
      else sessionStorage.setItem(OFF_KEY, '1');
    } catch {
      /* sessionStorage 不能用時，只影響這一頁 */
    }
    label();
  });
  themeToggle.after(button);
}
