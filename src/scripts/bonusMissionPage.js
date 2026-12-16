// 八年級期末「補充任務」闖關頁的互動。關卡內容在 src/content/bonus-*.config.json，
// 由 src/components/BonusMission.astro 放進 <script id="bonus-config">。
//
// 流程：填班級座號姓名 → 一關一關過 → 最後一關過了，自動把通關碼送到 Apps Script
// → Apps Script 回覆「已收到」才顯示「通關！100分」。送失敗就不顯示完成，請學生再按一次。
import {
  CLASS_CODES,
  MAX_SEAT,
  bubbleSteps,
  insertionSteps,
  moveCard,
  middleGuess,
  narrowRange,
  parseNumber,
  submitUrl,
  endpointReady,
  validateIdentity,
} from './bonusMission.js';
import { readSelection, classCode as toClassCode } from './classSelection.js';

const root = document.querySelector('[data-bonus]');
const config = JSON.parse(document.getElementById('bonus-config').textContent);
const STORAGE_KEY = `teaching-site:${config.activity}`;
const SUBMIT_TIMEOUT_MS = 20000;

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'className') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else node.setAttribute(key, value);
  }
  children.filter((c) => c !== null && c !== undefined).forEach((child) => node.append(child));
  return node;
}

// ---- 進度 ----

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (saved && saved.version === config.version) return saved;
  } catch {
    // 壞掉的紀錄就重來
  }
  return { version: config.version, identity: null, level: 0, submitted: false };
}

let state = loadState();
const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

// ---- 共用的小元件 ----

function feedbackBox() {
  return el('p', { className: 'feedback', role: 'status', 'aria-live': 'polite' });
}

function say(box, text, kind) {
  box.textContent = text;
  box.className = `feedback${kind ? ` is-${kind}` : ''}`;
}

function cardRow(values, classFor) {
  return el(
    'div',
    { className: 'cards' },
    values.map((v, i) => el('span', { className: `card ${classFor(i)}`.trim(), text: String(v) }))
  );
}

// ---- 各種關卡 ----
// 每個 render 函式把關卡畫進 body，過關時呼叫 finish(說明文字)。

function renderBubble(level, body, finish) {
  const { steps } = bubbleSteps(level.values, { passes: level.passes ?? Infinity });
  let index = 0;
  let list = [...level.values];
  const full = level.passes === undefined;
  const board = el('div');
  const counter = el('p', { className: 'counter' });
  const fb = feedbackBox();
  const question = el('p', { className: 'question' });
  const yes = el('button', { type: 'button', className: 'choice-btn', text: '交換' });
  const no = el('button', { type: 'button', className: 'choice-btn', text: '不換' });
  const buttons = el('div', { className: 'btn-row' }, [yes, no]);

  const draw = () => {
    const step = steps[index];
    if (!step) {
      board.replaceChildren(cardRow(list, () => (full ? 'is-settled' : '')));
      counter.textContent = `一共比較了 ${steps.length} 次`;
      question.textContent = '';
      buttons.remove();
      finish(level.done);
      return;
    }
    board.replaceChildren(
      cardRow(list, (i) => {
        if (i >= step.settledFrom) return 'is-settled';
        if (i === step.i || i === step.i + 1) return 'is-active';
        return '';
      })
    );
    counter.textContent = `第 ${step.pass + 1} 輪・已經比較 ${index} 次`;
    question.textContent = `比較 ${list[step.i]} 和 ${list[step.i + 1]}：要交換嗎？`;
  };

  const answer = (swap) => {
    const step = steps[index];
    const [a, b] = [list[step.i], list[step.i + 1]];
    if (swap !== step.swap) {
      say(fb, step.swap ? `${a} 比 ${b} 大，大的要換到右邊，應該「交換」。` : `${a} 沒有比 ${b} 大，不用換。`, 'wrong');
      return;
    }
    say(fb, swap ? `${a} 比 ${b} 大，換！` : '不用換，往右移一格。', 'right');
    if (swap) [list[step.i], list[step.i + 1]] = [list[step.i + 1], list[step.i]];
    index++;
    draw();
  };
  yes.addEventListener('click', () => answer(true));
  no.addEventListener('click', () => answer(false));

  body.append(board, counter, question, buttons, fb);
  draw();
}

function renderInsertion(level, body, finish) {
  const { steps } = insertionSteps(level.values);
  let index = 0;
  let list = [...level.values];
  const board = el('div');
  const question = el('p', { className: 'question' });
  const fb = feedbackBox();

  const draw = () => {
    const step = steps[index];
    if (!step) {
      board.replaceChildren(cardRow(list, () => 'is-settled'));
      question.textContent = '';
      finish(level.done);
      return;
    }
    const sorted = list.slice(0, step.index);
    const rest = list.slice(step.index + 1);
    const row = el('div', { className: 'cards' });
    for (let slot = 0; slot <= sorted.length; slot++) {
      row.append(el('button', { type: 'button', className: 'slot-btn', text: '插在這裡', onClick: () => pick(slot) }));
      if (slot < sorted.length) row.append(el('span', { className: 'card is-settled', text: String(sorted[slot]) }));
    }
    board.replaceChildren(
      el('p', { className: 'hand' }, ['拿起來的牌：', el('span', { className: 'card is-active', text: String(step.value) })]),
      row,
      rest.length ? el('p', { className: 'counter' }, ['還沒拿的牌：', cardRow(rest, () => 'is-waiting')]) : null
    );
    question.textContent = `${step.value} 要插在哪裡？`;
  };

  const pick = (slot) => {
    const step = steps[index];
    const sorted = list.slice(0, step.index);
    if (slot !== step.target) {
      say(
        fb,
        slot > step.target
          ? `${step.value} 比 ${sorted[slot - 1]} 小，要插在 ${sorted[slot - 1]} 的左邊。`
          : `${step.value} 比 ${sorted[slot]} 大，要插在 ${sorted[slot]} 的右邊。`,
        'wrong'
      );
      return;
    }
    say(fb, '對！', 'right');
    list = moveCard(list, step.index, step.target);
    index++;
    draw();
  };

  body.append(board, question, fb);
  draw();
}

function renderChoice(level, body, finish) {
  const fb = feedbackBox();
  const buttons = level.options.map((text, i) =>
    el('button', {
      type: 'button',
      className: 'choice-btn is-wide',
      text,
      onClick: (event) => {
        if (i === level.answer) {
          buttons.forEach((b) => (b.disabled = true));
          event.currentTarget.classList.add('is-right');
          say(fb, '答對了！', 'right');
          finish(level.done);
        } else {
          event.currentTarget.classList.add('is-wrong');
          say(fb, `再想想：${level.hint}`, 'wrong');
        }
      },
    })
  );
  body.append(el('div', { className: 'btn-col' }, buttons), fb);
}

function numberInput(placeholder) {
  return el('input', { type: 'text', inputmode: 'numeric', className: 'num-input', placeholder, autocomplete: 'off' });
}

function renderNumber(level, body, finish) {
  const input = numberInput('輸入數字');
  const fb = feedbackBox();
  const submit = () => {
    const value = parseNumber(input.value);
    if (value === null) return say(fb, '請輸入一個數字。', 'wrong');
    if (value !== level.answer) return say(fb, `不對喔。${level.hint}`, 'wrong');
    input.disabled = true;
    button.disabled = true;
    say(fb, '答對了！', 'right');
    finish(level.done);
  };
  const button = el('button', { type: 'button', className: 'primary-btn', text: '確認', onClick: submit });
  input.addEventListener('keydown', (e) => e.key === 'Enter' && submit());
  body.append(el('div', { className: 'btn-row' }, [input, button]), fb);
}

function renderGuess(level, body, finish) {
  const fb = feedbackBox();
  const status = el('p', { className: 'question' });
  const history = el('p', { className: 'counter' });
  const input = numberInput(`${level.min}～${level.max}`);
  const button = el('button', { type: 'button', className: 'primary-btn', text: '猜' });
  let answer;
  let low;
  let high;
  let count;
  let guesses;

  const start = () => {
    answer = level.min + Math.floor(Math.random() * (level.max - level.min + 1));
    low = level.min;
    high = level.max;
    count = 0;
    guesses = [];
    input.disabled = false;
    button.disabled = false;
    draw();
  };
  const draw = () => {
    status.textContent = `答案在 ${low} ~ ${high} 之間・已經猜了 ${count} 次（最多 ${level.limit} 次）`;
    history.textContent = guesses.length ? `猜過：${guesses.join('、')}` : '';
  };
  const guess = () => {
    const g = parseNumber(input.value);
    input.value = '';
    input.focus();
    if (g === null || g < level.min || g > level.max) return say(fb, `請輸入 ${level.min}～${level.max} 之間的數字，這次不算。`, 'wrong');
    count++;
    const next = narrowRange(low, high, g, answer);
    guesses.push(g);
    if (next.result === 'hit') {
      input.disabled = true;
      button.disabled = true;
      draw();
      say(fb, `答對了！答案就是 ${answer}，你猜了 ${count} 次。`, 'right');
      finish();
      return;
    }
    low = Math.max(low, next.low);
    high = Math.min(high, next.high);
    draw();
    if (count >= level.limit) {
      input.disabled = true;
      button.disabled = true;
      say(fb, `已經猜了 ${level.limit} 次還沒猜中（答案是 ${answer}）。每次都猜「下限和上限的中間」試試看。`, 'wrong');
      body.append(
        el('button', {
          type: 'button',
          className: 'primary-btn',
          text: '換一個數字重來',
          onClick: (e) => {
            e.currentTarget.remove();
            say(fb, '');
            start();
          },
        })
      );
      return;
    }
    say(fb, next.result === 'big' ? `${g} 太大了！` : `${g} 太小了！`, 'hint');
  };
  button.addEventListener('click', guess);
  input.addEventListener('keydown', (e) => e.key === 'Enter' && guess());
  body.append(status, el('div', { className: 'btn-row' }, [input, button]), history, fb);
  start();
}

function renderReverse(level, body, finish) {
  const fb = feedbackBox();
  const area = el('div');
  const secretInput = numberInput(`${level.min}～${level.max}`);
  secretInput.type = 'password';
  const startBtn = el('button', { type: 'button', className: 'primary-btn', text: '開始' });

  const play = (secret) => {
    let low = level.min;
    let high = level.max;
    let count = 0;
    let guess;
    const line = el('p', { className: 'question' });
    const answers = [
      ['太大了', 'big'],
      ['太小了', 'small'],
      ['答對了', 'hit'],
    ].map(([text, result]) =>
      el('button', { type: 'button', className: 'choice-btn', text, onClick: () => reply(result) })
    );
    const next = () => {
      guess = middleGuess(low, high);
      count++;
      line.textContent = `電腦第 ${count} 次猜：${guess}`;
    };
    const reply = (result) => {
      const truth = narrowRange(low, high, guess, secret);
      if (result !== truth.result) {
        const right = { big: '太大了', small: '太小了', hit: '答對了' }[truth.result];
        say(fb, `電腦猜 ${guess}，你想的是 ${secret}，應該回答「${right}」。`, 'wrong');
        return;
      }
      if (result === 'hit') {
        answers.forEach((b) => (b.disabled = true));
        line.textContent = `電腦猜 ${guess}，答對了！`;
        say(fb, `電腦只猜了 ${count} 次就猜中你的數字。1～100不管你想哪個數字，電腦最多猜7次。`, 'right');
        finish();
        return;
      }
      low = truth.low;
      high = truth.high;
      say(fb, `電腦知道答案在 ${low} ~ ${high} 之間了。`, 'hint');
      next();
    };
    area.replaceChildren(line, el('div', { className: 'btn-row' }, answers));
    next();
  };

  const begin = () => {
    const secret = parseNumber(secretInput.value);
    if (secret === null || secret < level.min || secret > level.max) {
      say(fb, `請輸入 ${level.min}～${level.max} 之間的數字。`, 'wrong');
      return;
    }
    say(fb, '');
    play(secret);
  };
  startBtn.addEventListener('click', begin);
  secretInput.addEventListener('keydown', (e) => e.key === 'Enter' && begin());
  area.append(el('div', { className: 'btn-row' }, [secretInput, startBtn]));
  body.append(area, fb);
}

const RENDERERS = {
  bubble: renderBubble,
  insertion: renderInsertion,
  choice: renderChoice,
  number: renderNumber,
  guess: renderGuess,
  reverse: renderReverse,
};

// ---- 畫面 ----

function header() {
  const levels = config.levels.length;
  const passed = Math.min(state.level, levels);
  return el('div', { className: 'progress', 'aria-label': `進度 ${passed}／${levels}` }, [
    ...config.levels.map((_, i) => el('span', { className: `dot${i < passed ? ' is-done' : ''}${i === passed ? ' is-now' : ''}` })),
  ]);
}

function showIntro() {
  const selection = readSelection();
  const preset = selection && selection.grade === '8' ? toClassCode(selection) : '';
  const classSelect = el('select', { className: 'field' }, [
    el('option', { value: '', text: '班級' }),
    ...CLASS_CODES.map((c) => {
      const opt = el('option', { value: c, text: `${c} 班` });
      if (c === preset) opt.selected = true;
      return opt;
    }),
  ]);
  const seatSelect = el('select', { className: 'field' }, [
    el('option', { value: '', text: '座號' }),
    ...Array.from({ length: MAX_SEAT }, (_, i) => el('option', { value: String(i + 1), text: `${i + 1} 號` })),
  ]);
  const nameInput = el('input', { type: 'text', className: 'field', placeholder: '姓名', autocomplete: 'off' });
  const fb = feedbackBox();
  const start = () => {
    const identity = { classCode: classSelect.value, seat: Number(seatSelect.value), name: nameInput.value.trim() };
    const error = validateIdentity(identity);
    if (error) return say(fb, error, 'wrong');
    if (!window.confirm(`你是 ${identity.classCode} 班 ${identity.seat} 號 ${identity.name}，對嗎？\n成績會記在這個名字下面。`)) return;
    state.identity = identity;
    save();
    render();
  };
  root.replaceChildren(
    el('section', { className: 'panel' }, [
      el('h1', { text: config.title }),
      el('p', { className: 'subtitle', text: config.subtitle }),
      el('p', { text: config.intro }),
      el('p', { className: 'counter', text: `共 ${config.levels.length} 關。先填好自己的班級、座號、姓名，過關後成績會自動送給老師。` }),
      el('div', { className: 'btn-row' }, [classSelect, seatSelect, nameInput]),
      el('button', { type: 'button', className: 'primary-btn', text: '開始闖關', onClick: start }),
      fb,
    ])
  );
}

function showLevel() {
  const level = config.levels[state.level];
  const body = el('div', { className: 'level-body' });
  const nextBtn = el('button', {
    type: 'button',
    className: 'primary-btn',
    text: state.level + 1 < config.levels.length ? '下一關 →' : '送出成績 →',
    hidden: '',
    onClick: () => {
      state.level++;
      save();
      render();
    },
  });
  const finish = (doneText) => {
    if (doneText) body.append(el('p', { className: 'done-note', text: doneText }));
    nextBtn.hidden = false;
    nextBtn.focus();
  };
  root.replaceChildren(
    header(),
    el('section', { className: 'panel' }, [
      el('p', { className: 'level-index', text: `第 ${state.level + 1} 關／共 ${config.levels.length} 關` }),
      el('h2', { text: level.title }),
      el('p', { className: 'prompt', text: level.prompt }),
      body,
      nextBtn,
    ])
  );
  RENDERERS[level.type](level, body, finish);
}

function showDone() {
  const { classCode, seat, name } = state.identity;
  root.replaceChildren(
    header(),
    el('section', { className: 'panel is-finale' }, [
      el('h1', { text: '通關！100分' }),
      el('p', { text: `老師已經收到你的成績：${classCode} 班 ${seat} 號 ${name}。` }),
      el('p', { className: 'counter', text: '可以關掉這個分頁了。' }),
    ])
  );
}

async function showSending() {
  const status = el('p', { className: 'question', text: '正在把成績送給老師…' });
  const fb = feedbackBox();
  const retry = el('button', { type: 'button', className: 'primary-btn', text: '再傳一次', hidden: '', onClick: () => showSending() });
  root.replaceChildren(
    header(),
    el('section', { className: 'panel' }, [el('h2', { text: '全部過關了！' }), status, fb, retry])
  );

  const fail = (text) => {
    status.textContent = '成績還沒有送出去。';
    say(fb, text, 'wrong');
    retry.hidden = false;
  };
  if (!endpointReady(config.endpoint)) {
    fail('傳送網址還沒設定好，請舉手告訴老師。');
    return;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS);
  try {
    const response = await fetch(submitUrl(config.endpoint, { activity: config.activity, ...state.identity }), {
      signal: controller.signal,
    });
    const result = await response.json();
    if (!result.ok) {
      fail(`${result.error ?? '傳送失敗'}。請舉手找老師。`);
      return;
    }
    state.submitted = true;
    save();
    showDone();
  } catch {
    fail('傳送失敗（可能是網路斷了）。請按「再傳一次」，還是不行就舉手找老師。');
  } finally {
    clearTimeout(timer);
  }
}

function render() {
  if (!state.identity) return showIntro();
  if (state.submitted) return showDone();
  if (state.level >= config.levels.length) return showSending();
  return showLevel();
}

document.querySelector('[data-reset]')?.addEventListener('click', () => {
  if (!window.confirm('要從第1關重新開始嗎？')) return;
  state = { version: config.version, identity: null, level: 0, submitted: false };
  save();
  render();
});

render();
