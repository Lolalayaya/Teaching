// 八年級期末「補充任務」闖關（排序、二分法）的純邏輯：不碰 DOM，可以在 Node 測試。
// 頁面互動在 bonusMissionPage.js；收分數的 Apps Script 在
// teacher-notes/scripts/create-bonus-mission-webapp.gs.js。

export const CLASS_CODES = ['801', '802', '803', '804', '805', '806', '807', '808'];
export const MAX_SEAT = 27;

// 通關碼的規則要跟 Apps Script 的 expectedCode() 一樣，改的時候兩邊一起改。
export const CODE_SALT = '115-1-bonus';

function fnv1a(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** 每個人、每個闖關都不一樣的6碼通關碼。抄同學的碼，Apps Script 會對不上。 */
export function completionCode(activity, classCode, seat) {
  return fnv1a(`${CODE_SALT}|${activity}|${classCode}|${Number(seat)}`).toString(36).toUpperCase().padStart(7, '0').slice(-6);
}

/** 回傳錯誤訊息；沒問題回傳 null。 */
export function validateIdentity({ classCode, seat, name }) {
  if (!CLASS_CODES.includes(classCode)) return '請選擇班級。';
  const n = Number(seat);
  if (!Number.isInteger(n) || n < 1 || n > MAX_SEAT) return '請選擇座號。';
  if (!/^[一-龥]{2,4}$/.test(String(name ?? '').trim())) return '姓名請填2～4個中文字。';
  return null;
}

/**
 * 泡沫排序（由小到大）每一次比較。每一輪都比到「還沒排好的最後一個」，不提早結束。
 * 回傳 [{ before, i, swap, pass, settledFrom }]：比第 i、i+1 項；swap 表示要交換；
 * settledFrom 是這一輪開始時，從這個位置以後都已經排好了。
 */
export function bubbleSteps(values, { passes = Infinity } = {}) {
  const list = [...values];
  const steps = [];
  const n = list.length;
  for (let pass = 0; pass < Math.min(n - 1, passes); pass++) {
    for (let i = 0; i < n - 1 - pass; i++) {
      const swap = list[i] > list[i + 1];
      steps.push({ before: [...list], i, swap, pass, settledFrom: n - pass });
      if (swap) [list[i], list[i + 1]] = [list[i + 1], list[i]];
    }
  }
  return { steps, result: list };
}

/**
 * 插入排序（由小到大）每一次插入。第1張一開始就算「排好的部分」。
 * 回傳 [{ before, index, value, target }]：把第 index 張（value）拿起來，插到位置 target
 * （0＝最前面）。target 永遠在 0～index 之間。相同的數字插在後面，維持原本順序。
 */
export function insertionSteps(values) {
  const list = [...values];
  const steps = [];
  for (let index = 1; index < list.length; index++) {
    const value = list[index];
    let target = index;
    while (target > 0 && list[target - 1] > value) target--;
    steps.push({ before: [...list], index, value, target });
    list.splice(index, 1);
    list.splice(target, 0, value);
  }
  return { steps, result: list };
}

/** 把第 index 張移到 target（插入排序的一步），回傳新陣列。 */
export function moveCard(list, index, target) {
  const out = [...list];
  const [value] = out.splice(index, 1);
  out.splice(target, 0, value);
  return out;
}

/** 電腦用「每次猜中間」猜：中間＝（下限＋上限）÷2 無條件捨去；太大→上限＝猜測−1，太小→下限＝猜測＋1。 */
export function middleGuess(low, high) {
  return Math.floor((low + high) / 2);
}

export function narrowRange(low, high, guess, answer) {
  if (guess > answer) return { low, high: guess - 1, result: 'big' };
  if (guess < answer) return { low: guess + 1, high, result: 'small' };
  return { low: guess, high: guess, result: 'hit' };
}

/** 用每次猜中間的方法，猜到 answer 要猜的每一個數字。 */
export function binaryGuesses(low, high, answer) {
  const guesses = [];
  let lo = low;
  let hi = high;
  for (;;) {
    const g = middleGuess(lo, hi);
    guesses.push(g);
    const next = narrowRange(lo, hi, g, answer);
    if (next.result === 'hit') return guesses;
    lo = next.low;
    hi = next.high;
  }
}

/** 範圍 low～high 用每次猜中間，最多要猜幾次。 */
export function maxBinaryGuesses(low, high) {
  let worst = 0;
  for (let answer = low; answer <= high; answer++) worst = Math.max(worst, binaryGuesses(low, high, answer).length);
  return worst;
}

/** 數字答案：全形數字、逗號、空白都接受。 */
export function parseNumber(input) {
  const cleaned = String(input ?? '')
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，\s　]/g, '');
  return /^-?\d+$/.test(cleaned) ? Number(cleaned) : null;
}

/** 送到 Apps Script 網頁應用程式的網址（用 GET，不會觸發 CORS 預檢）。 */
export function submitUrl(endpoint, { activity, classCode, seat, name }) {
  const params = new URLSearchParams({
    activity,
    cls: classCode,
    seat: String(Number(seat)),
    name: String(name).trim(),
    code: completionCode(activity, classCode, seat),
  });
  return `${endpoint}?${params.toString()}`;
}

export function endpointReady(endpoint) {
  return typeof endpoint === 'string' && /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(endpoint);
}
