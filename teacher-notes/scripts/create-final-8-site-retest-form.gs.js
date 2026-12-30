/**
 * 期末・網站使用調查重測（八年級） —— Google Apps Script，自動建立Google表單
 *
 * ⚠️ 2026-12-30 起不要再執行這個檔案的 createForm：網站使用調查已經併進段考三表單
 *    （老師：分成兩份表單，學生常常只填一份）。generate-exam-forms.mjs 會從這個檔案讀出
 *    TASKS、SUS_ITEMS、JOURNEY_ROWS，接在段考三每一卷的測驗後面，所以題目還是改這裡，
 *    改完重跑產生器。分析用段考三腳本的 mergeRetest。
 *
 * 從 create-week7-8-site-task-form.gs.js（10月表單A）和 create-final-7-site-retest-form.gs.js 複製改寫，設計見
 * teacher-notes/網站易用性期末重測設計.md。跟10月版的差別：
 *   - 任務1~3換新題（舊答案學生看過），題目「類型」不變才能前後比較；
 *     任務4一字不改，當作沒改版頁面的對照題（跟七年級同一個原則，2026-12-16）
 *   - 任務1~3選對學生有用的內容：Scratch密碼規則、作業檔名、繳交截止時間（待老師確認）
 *   - 「卡住的地方」說明只寫「選填」，不放任何範例或說明（10月有人照抄說明）
 *   - SUS前加一句「有一半是反過來問的」提醒
 *   - SUS十題、找到了嗎／難不難找的選項、旅程六列一字不改
 *
 * 放在段考入口頁（exam-final-8.md）的測驗下方，考完測驗接著填。記名，不計分。
 *
 * 使用方式：
 * 1. 開啟 https://script.google.com/ → 新增專案，貼上這個檔案
 * 2. 執行 createForm（第一次要授權）
 * 3. 執行紀錄會印出：
 *    - 編輯用網址 → 貼到下面 FORM_EDIT_URL（computeSusScores 用）
 *    - 填答/嵌入用網址 → 貼到 exam-final-8.md frontmatter 的 embeds.url，取代
 *      PLACEHOLDER_RETEST_8_FORM_ID
 * 4. 回覆連結到一張Google試算表；⚙️設定確認「收集電子郵件地址」選「已驗證」
 *
 * ⚠️ 不要開測驗模式：10月的「分數」欄逐字比對會誤判，答案由老師人工判讀。
 */

var TASKS = [
  {
    title: '任務1：找到「第四週」的講義，寫下Scratch帳號的密碼規則。',
    answerNote: 'mihjh+座號（寫mihjh+學號是抄到使用者名稱；2026-12-30從W12改成W4，避開段考三範圍）',
  },
  {
    title: '任務2：找到「第十週」的講義，寫下作業檔名最後面的關鍵字（日期後面那幾個字）。',
    answerNote: '搜尋（寫排序是抄到第八週；2026-12-30從W15改成W10，避開段考三範圍）',
  },
  {
    title: '任務3：從第十週講義點進「前往定位行動任務繳交」，寫下打開的頁面上寫的截止時間。',
    answerNote: '12/04（五）11:10（寫法不拘；講義上沒有寫，一定要點進Scratchy頁面才看得到。2026-12-30確認頁面上的時間；老師如果改過，以當時頁面為準）',
  },
  {
    title: '任務4：找到「課堂規則與自由時間白名單」頁面，寫下一個自由時間可以使用的網站名稱。',
    answerNote: '白名單表格裡任一個網站都算對',
  },
];

// SUS（System Usability Scale）國中生改寫版。奇數題是正面敘述、偶數題是負面敘述，
// 順序不能動，computeSusScores() 靠題號奇偶計分。作品集中註明「兒童改寫版」。
var SUS_ITEMS = [
  '我會想要常常使用這個課程網站。',
  '我覺得這個網站太複雜了，很多地方沒必要弄得那麼麻煩。',
  '我覺得這個網站很好用。',
  '我需要老師或同學幫忙，才會用這個網站。',
  '我覺得網站上的各個部分都安排得很順、很有條理。',
  '我覺得這個網站有很多地方前後不一樣，讓人搞混。',
  '我覺得大部分同學很快就能學會用這個網站。',
  '我覺得這個網站用起來很卡、很不方便。',
  '我用這個網站的時候很有把握，知道自己在做什麼。',
  '我要先學很多東西，才能開始用這個網站。',
];
var SUS_TITLE_PREFIX = 'SUS';

var JOURNEY_ROWS = [
  '進入課程網站',
  '找到這週的講義',
  '閱讀講義內容',
  '使用講義裡的表單或Scratch專案',
  '前往繳交作業（表單或Scratchy）',
  '查成績或看課堂規則',
];

function createForm() {
  var form = FormApp.create('期末-8-網站使用調查（重測）');
  form.setDescription(
    '到課程網站上找出指定的頁面，把答案抄下來。\n' +
      '請先用「在新視窗開啟」把這份表單開在另一個分頁，再回原本的分頁找答案。\n' +
      '填班級座號姓名只是為了確認你有交；你對網站的任何批評都不會影響成績，' +
      '老師會根據大家的意見改版網站，寫得越具體越有幫助。'
  );
  form.setCollectEmail(true);
  form.setLimitOneResponsePerUser(true);

  addNameIdItem(form);

  TASKS.forEach(function (task, index) {
    var n = index + 1;
    form.addPageBreakItem().setTitle('任務' + n);

    form.addTextItem().setTitle(task.title).setRequired(true);

    form
      .addMultipleChoiceItem()
      .setTitle('任務' + n + '：找到了嗎？')
      .setChoiceValues(['順利找到', '找了很久才找到', '找不到'])
      .setRequired(true);

    form
      .addScaleItem()
      .setTitle('任務' + n + '：難不難找？')
      .setBounds(1, 5)
      .setLabels('很好找', '很難找')
      .setRequired(true);

    form
      .addParagraphTextItem()
      .setTitle('任務' + n + '：卡住的地方（選填）')
      // 10月連「沒有卡住就留空」這種說明都有人照抄，期末版只寫選填
      .setHelpText('選填')
      .setRequired(false);
  });

  form
    .addPageBreakItem()
    .setTitle('整體使用感受')
    .setHelpText('想想你這學期使用課程網站的經驗，選出你同不同意下面每一句話。沒有標準答案。\n每題都要讀，有一半是反過來問的。');

  SUS_ITEMS.forEach(function (statement, index) {
    form
      .addScaleItem()
      .setTitle(SUS_TITLE_PREFIX + (index + 1) + '. ' + statement)
      .setBounds(1, 5)
      .setLabels('非常不同意', '非常同意')
      .setRequired(true);
  });

  form
    .addPageBreakItem()
    .setTitle('每一步的感覺')
    .setHelpText('上課時你會用網站做下面這些事，每一步各選一個最接近你感覺的表情。');

  form
    .addGridItem()
    .setTitle('做這些事的時候，你的感覺是？')
    .setRows(JOURNEY_ROWS)
    .setColumns(['😀 很順', '😐 普通', '😣 卡住'])
    .setRequired(true);

  Logger.log('編輯用網址（自己改題目用，也貼到 FORM_EDIT_URL）：' + form.getEditUrl());
  // 一定要加 ?embedded=true，不然嵌入iframe會被Google擋掉（顯示「docs.google.com拒絕連線」）
  Logger.log('填答/嵌入用網址（貼到 exam-final-8.md 的 embeds.url）：' + form.getPublishedUrl() + '?embedded=true');
  Logger.log('參考答案：' + TASKS.map(function (t, i) { return '任務' + (i + 1) + '＝' + t.answerNote; }).join('；'));
}

/** 「班級座號姓名」格式：班級(17開頭)+班級編號(01~10)_座號(01~27)_姓名(2~4個中文字)。
 *  這個函式跟其他 create-week*.gs.js 裡的重複——每個 Apps Script 專案是各自獨立
 *  的檔案，沒辦法跨檔案共用函式，所以每份腳本各自複製一份。 */
var NAME_ID_PATTERN = '^[1278](0[1-9]|10)_(0[1-9]|1[0-9]|2[0-7])_[一-龥]{2,4}$';

/** 新增「班級座號姓名」文字題，用正規表示法擋格式。這份表單不計分，所以不設分數。 */
function addNameIdItem(form) {
  return form
    .addTextItem()
    .setTitle('請輸入 班級座號姓名（格式：班級_座號_姓名，例如 808_16_王小明）')
    .setHelpText('格式：班級_座號_姓名，例如 808_16_王小明。')
    .setRequired(true)
    .setValidation(
      FormApp.createTextValidation()
        .setHelpText('格式錯誤，請依照 班級_座號_姓名 輸入，例如 808_16_王小明。')
        .requireTextMatchesPattern(NAME_ID_PATTERN)
        .build()
    );
}

/** 執行過一次 createForm() 之後，把印出的「編輯用網址」貼在這裡。 */
var FORM_EDIT_URL = 'PLACEHOLDER_貼上createForm印出的編輯用網址';

/**
 * 計算每份回覆的SUS分數（0~100）與全體平均。
 * 標準SUS計分：奇數題(正面)＝分數−1，偶數題(負面)＝5−分數，10題加總×2.5。
 * 只讀取回覆、不會修改任何東西，可以重複執行。
 */
function computeSusScores() {
  var form = FormApp.openByUrl(FORM_EDIT_URL);
  var susItems = form.getItems(FormApp.ItemType.SCALE).filter(function (item) {
    return item.getTitle().indexOf(SUS_TITLE_PREFIX) === 0;
  });
  if (susItems.length !== 10) {
    Logger.log('找到 ' + susItems.length + ' 題SUS，應該是10題，請檢查題目標題是否被改過');
    return;
  }

  var responses = form.getResponses();
  var total = 0;
  var counted = 0;
  responses.forEach(function (response) {
    var sum = 0;
    for (var i = 0; i < susItems.length; i++) {
      var itemResponse = response.getResponseForItem(susItems[i]);
      if (!itemResponse) return;
      var value = Number(itemResponse.getResponse());
      sum += i % 2 === 0 ? value - 1 : 5 - value;
    }
    var score = sum * 2.5;
    total += score;
    counted++;
    Logger.log(response.getTimestamp() + '：SUS ' + score);
  });

  if (counted === 0) {
    Logger.log('還沒有完整的SUS回覆');
    return;
  }
  Logger.log('共 ' + counted + ' 份，平均SUS ' + (total / counted).toFixed(1) + '（業界平均約68）');
}
