/**
 * 新年抽籤許願（7、8年級共用） —— Google Apps Script，自動建立Google表單＋回覆試算表
 *
 * 學生在網站 /wish/ 抽籤，抽到的籤會自動帶進表單，再寫下新希望。
 * 下學期末要把「籤＋願望＋老師的回信」寄回給學生，所以回覆試算表不要刪、不要改欄位名稱。
 * ⚠️ 學生的願望只留在試算表，不要下載放進 repo（repo 是公開的）。
 *
 * 使用方式：
 * 1. 用老師的學校 Google 帳號開啟 https://script.google.com/ → 新增專案，貼上這個檔案
 * 2. 執行 createForm（第一次要授權）。只要執行一次，重複執行會多建一份表單
 * 3. 執行紀錄會印出「網站用網址」，整串貼到 src/scripts/wishLots.js 的 WISH_FORM_URL
 *    （網址裡的 {LOT} 要留著）
 * 4. 表單⚙️設定確認「收集電子郵件地址」選「已驗證」，下學期才有正確的信箱可以寄
 */

/** 要跟 src/scripts/wishLots.js 的籤名完全一樣，差一個字就帶不進表單。 */
var LOTS = ['春芽籤', '行舟籤', '晴日籤', '登山籤', '燈火籤', '過橋籤', '抬頭籤', '紙鳶籤', '拾貝籤'];

/** 班級(17開頭)+班級編號(01~10)_座號(01~27)_姓名(2~4個中文字)，跟其他表單腳本相同。 */
var NAME_ID_PATTERN = '^[1278](0[1-9]|10)_(0[1-9]|1[0-9]|2[0-7])_[一-龥]{2,4}$';

function createForm() {
  var form = FormApp.create('2027新年抽籤許願');
  form.setDescription(
    '寫下今年的新希望，下學期末會寄回給你。\n' +
      '老師會看到你寫的內容，不會公開給其他同學。這份表單不計分。'
  );
  form.setCollectEmail(true);
  form.setLimitOneResponsePerUser(true);
  form.setAllowResponseEdits(true);
  form.setConfirmationMessage('已收到你的新希望。請回到網站，把信封起來。');

  var lotItem = form
    .addMultipleChoiceItem()
    .setTitle('我抽到的籤')
    .setHelpText('請選網站上抽到的籤。如果已經自動選好，不用更改。')
    .setChoiceValues(LOTS)
    .setRequired(true);

  form
    .addTextItem()
    .setTitle('請輸入 班級座號姓名（格式：班級_座號_姓名，例如 710_16_王小明）')
    .setRequired(true)
    .setValidation(
      FormApp.createTextValidation()
        .setHelpText('格式錯誤，請依照 班級_座號_姓名 輸入，例如 710_16_王小明。')
        .requireTextMatchesPattern(NAME_ID_PATTERN)
        .build()
    );

  form
    .addParagraphTextItem()
    .setTitle('我的新年新希望')
    .setHelpText('可以回答籤上的問題，也可以寫自己想寫的願望。')
    .setRequired(true);

  form.addParagraphTextItem().setTitle('給半年後的自己一句話（選填）').setRequired(false);

  var sheet = SpreadsheetApp.create('2027新年抽籤許願（回覆）');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());

  // 從預先填入的網址找出「我抽到的籤」的欄位編號，網站才能自動帶入
  var prefilled = form
    .createResponse()
    .withItemResponse(lotItem.createResponse(LOTS[0]))
    .toPrefilledUrl();
  var entry = prefilled.match(/entry\.\d+/)[0];

  Logger.log('編輯用網址：' + form.getEditUrl());
  Logger.log('回覆試算表：' + sheet.getUrl());
  Logger.log(
    '網站用網址（整串貼到 WISH_FORM_URL）：' +
      form.getPublishedUrl() + '?embedded=true&usp=pp_url&' + entry + '={LOT}'
  );
}
