/**
 * 八年級期末「補充任務」闖關收分數 —— Google Apps Script 網頁應用程式
 *
 * 闖關頁（/bonus-sort/、/bonus-binary/）最後一關過了，會自動把
 * 班級、座號、姓名、通關碼送到這裡。這裡驗證通關碼跟班級座號對得上，就在試算表
 * 記一筆100分，回覆「已收到」；闖關頁收到回覆才顯示「通關！100分」。
 * 老師不用檢查作品，學生也不會忘記傳（沒傳成功就不會看到完成畫面）。
 *
 * 使用方式（只要做一次，兩個闖關共用同一個網址）：
 * 1. 開啟 https://script.google.com/ → 新增專案，把這個檔案整個貼上
 * 2. 選 setup 執行（第一次要授權）。會建立成績試算表，執行紀錄印出網址。
 * 3. 右上角「部署」→「新增部署作業」→ 齒輪選「網頁應用程式」：
 *    - 執行身分：我
 *    - 誰可以存取：所有人
 *    按「部署」，複製「網頁應用程式網址」（https://script.google.com/macros/s/…/exec）
 * 4. 把網址貼到 src/content/bonus-sort.config.json 和 bonus-binary.config.json 的
 *    "endpoint"，取代 PLACEHOLDER。
 * 5. 之後改了這份程式碼，要「部署」→「管理部署作業」→ 編輯 → 版本選「新版本」，
 *    網址才會用到新的程式（網址不會變）。
 *
 * 試算表：「紀錄」分頁每送一次記一列（重送也會記）；執行 summarize 會整理成
 * 「成績」分頁，每人每個闖關一列，可以重複執行。
 */

var ACTIVITIES = {
  'bonus-sort': '補充一・排序闖關',
  'bonus-binary': '補充二・二分法闖關',
};
var SCORE = 100;

// ---- 通關碼：跟 src/scripts/bonusMission.js 的 completionCode() 一樣，改的時候兩邊一起改 ----
var CODE_SALT = '115-1-bonus';

function fnv1a(text) {
  var h = 0x811c9dc5;
  for (var i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function expectedCode(activity, classCode, seat) {
  var code = ('0000000' + fnv1a(CODE_SALT + '|' + activity + '|' + classCode + '|' + seat).toString(36).toUpperCase()).slice(-7);
  return code.slice(-6);
}

function setup() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('八年級期末補充任務・闖關成績');
  props.setProperty('SHEET_ID', ss.getId());
  var log = ss.getSheetByName('紀錄') || ss.getSheets()[0].setName('紀錄');
  if (log.getLastRow() === 0) {
    log.appendRow(['送出時間', '闖關', '班級', '座號', '姓名', '班級座號姓名', '分數']);
    log.getRange(1, 1, 1, 7).setFontWeight('bold');
    log.setFrozenRows(1);
  }
  Logger.log('成績試算表：' + ss.getUrl());
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  var activity = String(p.activity || '');
  var classCode = String(p.cls || '');
  var seat = Number(p.seat);
  var name = String(p.name || '').trim();
  var code = String(p.code || '').toUpperCase();

  if (!ACTIVITIES[activity]) return reply({ ok: false, error: '不認得這個闖關' });
  if (!/^80[1-8]$/.test(classCode)) return reply({ ok: false, error: '班級不對' });
  if (!(seat >= 1 && seat <= 27 && Math.floor(seat) === seat)) return reply({ ok: false, error: '座號不對' });
  if (!/^[一-龥]{2,4}$/.test(name)) return reply({ ok: false, error: '姓名要是2～4個中文字' });
  if (code !== expectedCode(activity, classCode, seat)) return reply({ ok: false, error: '通關碼對不上' });

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
    var seatText = seat < 10 ? '0' + seat : String(seat);
    ss.getSheetByName('紀錄').appendRow([
      new Date(),
      ACTIVITIES[activity],
      classCode,
      seat,
      name,
      classCode + '_' + seatText + '_' + name,
      SCORE,
    ]);
  } finally {
    lock.releaseLock();
  }
  return reply({ ok: true, score: SCORE });
}

/** 把「紀錄」整理成「成績」分頁：每人每個闖關只留第一次送出，標出同一座號不同姓名。 */
function summarize() {
  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  var rows = ss.getSheetByName('紀錄').getDataRange().getValues().slice(1);
  var seen = {};
  var names = {};
  var out = [];
  rows.forEach(function (r) {
    var key = r[1] + '|' + r[2] + '|' + r[3];
    var person = r[2] + '|' + r[3];
    names[person] = names[person] || {};
    names[person][r[4]] = true;
    if (seen[key]) {
      seen[key][6]++;
      return;
    }
    seen[key] = [r[2], r[3], r[4], r[1], r[6], r[0], 1, ''];
    out.push(seen[key]);
  });
  out.forEach(function (row) {
    if (Object.keys(names[row[0] + '|' + row[1]]).length > 1) row[7] = '⚠️ 同一座號有不同姓名';
  });
  out.sort(function (a, b) {
    return a[3] === b[3] ? (a[0] === b[0] ? a[1] - b[1] : a[0] < b[0] ? -1 : 1) : a[3] < b[3] ? -1 : 1;
  });
  var sheet = ss.getSheetByName('成績') || ss.insertSheet('成績');
  sheet.clear();
  var header = ['班級', '座號', '姓名', '闖關', '分數', '第一次送出', '送出次數', '檢查'];
  sheet.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
  if (out.length) sheet.getRange(2, 1, out.length, header.length).setValues(out);
  sheet.setFrozenRows(1);
  Logger.log('整理好 ' + out.length + ' 筆：' + ss.getUrl());
}
