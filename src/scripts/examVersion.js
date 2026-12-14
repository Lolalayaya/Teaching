// 段考分卷：用「班級＋座號」決定學生考 A、B、C 哪一卷。
//
// 1. 先用班級＋座號算出一個看不出規律的卷別（雜湊值除以 3 的餘數）。
// 2. 如果跟前一號（座號少 1）同卷，就改成下一卷，所以座號相鄰的人一定不同卷。
//
// 同一個班級＋座號永遠算出同一卷，學生重新整理頁面也換不了卷。
// 這段規則另外複製了一份在 teacher-notes/scripts/generate-exam-forms.mjs 產生的
// Apps Script（mergeResults 用來檢查有沒有人填錯卷），改規則時兩邊要一起改，
// 改完重跑產生器即可（產生器會直接 import 這個檔案的 SALT）。

export const EXAM_VERSIONS = ['A', 'B', 'C'];
export const SALT = '115-1-exam';

function hash(text) {
  // FNV-1a 32-bit
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** classCode 例如 '703'；seat 是 1～27 的整數。回傳 'A'、'B' 或 'C'。 */
export function examVersion(classCode, seat) {
  let prev = -1;
  let current = -1;
  for (let s = 1; s <= seat; s++) {
    current = hash(`${SALT}|${classCode}|${s}`) % 3;
    if (current === prev) current = (current + 1) % 3;
    prev = current;
  }
  return EXAM_VERSIONS[current];
}
