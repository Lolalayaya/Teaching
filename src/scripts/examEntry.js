import { readUnlock } from './siteGate.js';
import { readSelection, classCode } from './classSelection.js';
import { examVersion, EXAM_VERSIONS } from './examVersion.js';

// 段考入口：講義裡放
//   <div data-exam-entry data-grade="7" data-form-a="…" data-form-b="…" data-form-c="…"></div>
// 學生用自己班的密碼登入後選座號，這裡用 examVersion() 算出該考哪一卷，顯示那一卷的表單。
// 同一個班級＋座號永遠是同一卷；選錯座號會拿到別人的卷，考完 mergeResults 會標出「卷別不符」。
// 老師模式顯示三卷連結和查卷別的工具。

const SEAT_KEY = 'teaching-site:exam-seat';
const MAX_SEAT = 27;

// siteGate.js 的班級登入一小時到期時會重新整理頁面，嵌在頁面裡的表單答案就沒了。
// 剩下的登入時間不到 40 分鐘就先不給卷，請學生重新登入（重新登入會重算一小時）。
// 60 分鐘要跟 siteGate.js 的 CLASS_SESSION_MS 一致。
const CLASS_SESSION_MS = 60 * 60 * 1000;
const MIN_REMAINING_MS = 40 * 60 * 1000;

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  children.forEach((child) => node.append(child));
  return node;
}

function formFigure(version, url) {
  if (!url || url.includes('PLACEHOLDER')) {
    return el('p', { className: 'exam-note', textContent: `${version}卷的表單還沒準備好，請舉手告訴老師。` });
  }
  return el('figure', { className: 'embed' }, [
    el('figcaption', {}, [el('span', { className: 'tag', textContent: 'Google 表單' }), ` 段考・${version}卷`]),
    el('div', { className: 'embed-frame', style: 'aspect-ratio: 3 / 4' }, [
      el('iframe', { src: url, title: `段考 ${version}卷`, loading: 'lazy' }),
    ]),
    el('p', { className: 'embed-fallback' }, [
      '表單顯示不出來？',
      el('a', { href: url, target: '_blank', rel: 'noopener', textContent: `在新視窗開啟${version}卷 →` }),
    ]),
  ]);
}

function seatSelect(selected) {
  const select = el('select', { className: 'exam-seat-select' });
  select.append(el('option', { value: '', textContent: '請選擇座號' }));
  for (let seat = 1; seat <= MAX_SEAT; seat++) {
    select.append(el('option', { value: String(seat), textContent: `${seat} 號`, selected: seat === selected }));
  }
  return select;
}

function readSeat(code) {
  try {
    const saved = JSON.parse(localStorage.getItem(SEAT_KEY) ?? 'null');
    return saved && saved.code === code ? Number(saved.seat) : null;
  } catch {
    return null;
  }
}

function renderTeacher(root, forms) {
  const select = seatSelect(null);
  const classInput = el('input', { type: 'text', placeholder: '班級，例如 703', size: 8 });
  const result = el('span', { className: 'exam-lookup-result' });
  const lookup = () => {
    const seat = Number(select.value);
    const code = classInput.value.trim();
    result.textContent = seat && /^\d{3}$/.test(code) ? `→ ${code} 班 ${seat} 號考 ${examVersion(code, seat)}卷` : '';
  };
  select.addEventListener('change', lookup);
  classInput.addEventListener('input', lookup);

  root.replaceChildren(
    el('p', { className: 'exam-note', textContent: '老師模式：學生端只會看到自己那一卷。完整對照表在 teacher-notes/段考-卷別對照表.md。' }),
    el('p', { className: 'exam-lookup' }, ['查卷別：', classInput, ' ', select, ' ', result]),
    el(
      'ul',
      {},
      EXAM_VERSIONS.map((v) =>
        el('li', {}, [
          forms[v] && !forms[v].includes('PLACEHOLDER')
            ? el('a', { href: forms[v], target: '_blank', rel: 'noopener', textContent: `${v}卷表單` })
            : `${v}卷表單（還沒貼網址）`,
        ])
      )
    )
  );
}

function renderStudent(root, forms, code) {
  const select = seatSelect(readSeat(code));
  const button = el('button', { type: 'button', className: 'exam-button', textContent: '確認座號' });
  const picker = el('div', { className: 'exam-picker' }, [
    el('p', {}, [`你的班級：${code}。請選擇自己的座號：`]),
    el('p', {}, [select, ' ', button]),
  ]);

  const showPaper = (seat) => {
    const version = examVersion(code, seat);
    const change = el('button', { type: 'button', className: 'exam-link-button', textContent: '座號選錯了？重新選擇' });
    change.addEventListener('click', () => {
      localStorage.removeItem(SEAT_KEY);
      renderStudent(root, forms, code);
    });
    root.replaceChildren(
      el('div', { className: 'exam-paper-banner' }, [
        el('p', {}, [`${code} 班 ${seat} 號：請作答 `, el('strong', { textContent: `${version}卷` })]),
        el('p', { className: 'exam-note' }, [`表單最上面也會寫「本卷是【${version}卷】」，兩邊不一樣請舉手。`, ' ', change]),
      ]),
      formFigure(version, forms[version])
    );
  };

  button.addEventListener('click', () => {
    const seat = Number(select.value);
    if (!seat) return;
    if (!window.confirm(`你是 ${code} 班 ${seat} 號，對嗎？\n選錯座號會拿到別人的試卷，成績可能不算。`)) return;
    localStorage.setItem(SEAT_KEY, JSON.stringify({ code, seat }));
    showPaper(seat);
  });

  const saved = readSeat(code);
  if (saved) showPaper(saved);
  else root.replaceChildren(picker);
}

export function initExamEntries() {
  document.querySelectorAll('[data-exam-entry]').forEach((root) => {
    const forms = { A: root.dataset.formA, B: root.dataset.formB, C: root.dataset.formC };
    if (readUnlock()?.mode === 'teacher') {
      renderTeacher(root, forms);
      return;
    }
    const selection = readSelection();
    if (!selection || selection.grade !== root.dataset.grade) {
      root.replaceChildren(
        el('p', { className: 'exam-note', textContent: '請先按頁面上方的「登出／換班級」，用自己班的密碼登入，再回到這一頁。' })
      );
      return;
    }
    const unlockedAt = readUnlock()?.unlockedAt ?? 0;
    if (CLASS_SESSION_MS - (Date.now() - unlockedAt) < MIN_REMAINING_MS) {
      root.replaceChildren(
        el('p', {}, [
          '開始考試前，請先按頁面上方的「登出／換班級」，再用自己班的密碼重新登入，然後回到這一頁。',
        ]),
        el('p', { className: 'exam-note', textContent: '網站登入一小時後會自動登出，重新登入可以確保作答到一半不會被登出、答案不見。' })
      );
      return;
    }
    renderStudent(root, forms, classCode(selection));
  });
}
