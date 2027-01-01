import { activeHoliday } from './holidays.js';
import { ADVICE_TOPICS, LOTS, WISH_FORM_URL, wishFormUrl } from './wishLots.js';
import { readUnlock } from './siteGate.js';
import { classCode } from './classSelection.js';

// 抽到的籤存在 sessionStorage，並綁定這一次的班級登入：同一次登入重新整理還是同一支籤，
// 下一班的同學在同一台電腦重新登入，就會是全新的籤筒。
const KEY = 'teaching-site:wish';

function readState(session) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    return saved?.session === session ? saved : null;
  } catch {
    return null;
  }
}

function saveState(state) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* 存不了就只留在這一頁 */
  }
}

export function initWishPage() {
  const root = document.querySelector('[data-wish]');
  const unlock = readUnlock();
  if (!root || !unlock) return;

  const isTeacher = unlock.mode === 'teacher';
  const open = Boolean(activeHoliday()?.wish) && Boolean(WISH_FORM_URL);
  const $ = (name) => root.querySelector(`[data-wish-${name}]`);

  function show(step) {
    root.querySelectorAll('[data-wish-step]').forEach((el) => {
      el.hidden = el.dataset.wishStep !== step;
    });
  }

  if (!open && !isTeacher) {
    show('closed');
    return;
  }

  const session = isTeacher ? 'teacher' : `${classCode(unlock)}-${unlock.unlockedAt}`;
  let state = isTeacher ? null : readState(session);
  $('teacher').hidden = !isTeacher;

  function showLot(lot) {
    $('lot-name').textContent = lot.name;
    $('lot-number').textContent = `第${'一二三四五六七八九十'[LOTS.indexOf(lot)]}籤`;
    const lines = (texts) =>
      texts.map((text) => Object.assign(document.createElement('p'), { textContent: text }));
    $('lot-poem').replaceChildren(...lines(lot.poem));
    $('lot-advice').replaceChildren(...lines(lot.advice.map((text, i) => `${ADVICE_TOPICS[i]}　${text}`)));
    $('lot-rank').textContent = lot.rank;
    $('lot-note').textContent = lot.note;
    $('lot-middling').hidden = lot.rank !== '中平';
    $('lot-prompt').textContent = lot.prompt;
    $('sealed-lot').textContent = lot.name;
    $('form-lot').textContent = lot.name;
    const hasForm = Boolean(WISH_FORM_URL);
    $('form').hidden = !hasForm;
    $('no-form').hidden = hasForm;
    if (hasForm) {
      const url = wishFormUrl(lot.name);
      $('frame').src = url;
      $('link').href = url.replace('embedded=true&', '');
    }
    show('write');
  }

  $('draw').addEventListener('click', () => {
    const button = $('draw');
    button.disabled = true;
    $('jar').classList.add('is-shaking');
    const wait = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100;
    setTimeout(() => {
      $('jar').classList.remove('is-shaking');
      button.disabled = false;
      const lot = LOTS[Math.floor(Math.random() * LOTS.length)];
      state = { session, lot: lot.name, sealed: false };
      if (!isTeacher) saveState(state);
      showLot(lot);
      $('lot-name').focus();
    }, wait);
  });

  $('seal').addEventListener('click', () => {
    state = { ...state, sealed: true };
    if (!isTeacher) saveState(state);
    show('sealed');
    $('sealed-title').focus();
  });
  $('back').addEventListener('click', () => {
    state = { ...state, sealed: false };
    if (!isTeacher) saveState(state);
    show('write');
  });
  $('redraw').addEventListener('click', () => show('draw'));

  const lot = LOTS.find((l) => l.name === state?.lot);
  if (!lot) {
    show('draw');
    return;
  }
  showLot(lot);
  if (state.sealed) show('sealed');
}

// 首頁入口卡片：活動期間且表單準備好才給學生看，老師模式在活動期間都看得到。
export function initWishEntry() {
  const entry = document.querySelector('[data-wish-entry]');
  if (!entry || !activeHoliday()?.wish) return;
  entry.hidden = !(WISH_FORM_URL || readUnlock()?.mode === 'teacher');
}
