/**
 * 第十四週・編劇任務 四格漫畫劇本試算表（七年級） —— Google Apps Script，每班自動建立一份劇本試算表
 *
 * 小組寫一篇四格漫畫，每人負責一格（見 week14-7-intro.md）。組別沿用原本的分組：
 *   4人組一人一格；5人組第4格兩人合寫；6人組第3、4格各兩人合寫（負責人那一格寫兩個名字）。
 * 每班一份試算表，每組一個分頁，格式固定，組員寫的時候看得到彼此那一格。
 * 「總覽」分頁會自動算每組寫了幾格，上課時老師開著巡就知道哪組卡住。
 *
 * 每組分頁的版面：
 *   第1～4列：組別、風格（下拉選單，素材庫第1～4頁）、主角、組員（從 CLASS_GROUPS 帶入）
 *   E1／F1：Canva連結（第十五週組長貼上全組漫畫檔的連結；12/01之前建好的試算表，執行一次 addCanvaLinkColumn() 補上）
 *   第5列：表頭　格｜負責人｜場景｜畫面｜台詞1｜台詞2｜台詞3｜資料根據
 *   （2026-12-01加了台詞3；12/01之前建好的10班試算表，執行一次 addLine3Column() 補上）
 *   第6～9列：第1格・起～第4格・合
 *   第11～14列：第4格的大數字和提醒（第4格的人寫）：大數字、提醒、資料來源
 *   （2026-12-01改了第11列的標題；之前建好的試算表執行一次 renameEndingTitle() 更新）
 * 擋得住的規則（資料驗證，輸入不符合會被拒絕）：
 *   - 台詞：「誰：說的話」，說的話15個字以內
 *   - 提醒：10個字以內
 *   - 風格：只能選下拉選單的4種
 * 欄位標題有設「警告保護」，學生改到標題時會跳出提醒，不會真的擋住。
 *
 * 使用方式：
 * 1. 確認下面 CLASS_GROUPS（已填入2026-11-30的分組名單）；有人換組就先改這裡
 * 2. 開啟 https://script.google.com/ → 新增專案，把這個檔案的內容整個貼進去
 * 3. 選 createSheets 執行（第一次會要求授權，允許即可）
 *    - 已經建過的班級會跳過，不會重複建立（記在「專案設定 → 指令碼屬性」）
 *    - 只想先建某幾班：把 CLASSES 改成例如 ['703']
 * 4. 執行紀錄會印出每班的 <tr> 連結列，整段貼到 week14-7-intro.md 第七節的表格 <tbody> 裡
 *
 * 上課中或上完課執行 checkProgress()：印出每班每組還沒寫的格子、負責人沒填的格子。
 * 評分直接看試算表（照講義第八節的檢查表），每個人寫了什麼用「檔案 → 版本記錄」對照。
 */

var CLASSES = ['701', '702', '703', '704', '705', '706', '707', '708', '709', '710'];

/** 每班的組別和組員（第五週正式分組名單，2026-11-30）：[組名, 組員] */
var CLASS_GROUPS = {
  '701': [
    ['資訊安全1', '1何軒宇、6黃翊豪、9劉晉嘉、11賴立恩、12賴詩順'],
    ['資訊安全2', '2吳子其、3李庭毓、4洪永軒、5莊奇宏、10蔡奕威'],
    ['個資保護1', '17李采宸、19周品涵、20徐詩涵、22陳巧翌、24劉佳欣'],
    ['個資保護2', '13江孋于、14何宛臻、15何培毓、21許芷瑄、23彭琦茹'],
    ['合理使用原則1', '7黃毅翔、8劉安珵、16吳品頤、18李珮綺'],
  ],
  '702': [
    ['資訊安全1', '4冼奕宏、14林欣柔、21劉旻芯、22蔡虹奇、26羅妮靜'],
    ['資訊安全2', '7高紘睿、17許語瞳、18黃子芮、20劉于甄、23鄭婕希'],
    ['個資保護1', '8許祥碍、9陳士成、10陳士恩、12劉孟勳、13賴冠嘉'],
    ['個資保護2', '1方苗澧、2何汭蒹、11陳鈺篁、24賴依旋、25戴歆芮'],
    ['合理使用原則1', '3吳柏翰、5林引士、6林文傑、15姚采妍、16張詩宇'],
  ],
  '703': [
    ['資訊安全1', '6張秉綸、7張晉瑀、9許勝恩、10郭昱宏、13賴又霆、19李欣宸'],
    ['資訊安全2', '3何奎融、4余承憲、8許紘綸、11陳偊豪、20林子媄'],
    ['個資保護1', '15王薔媚、16石珮君、17朱羽喬、18何柔萱、25楊子萱、27鄭以琳'],
    ['個資保護2', '21林宥瑄、22武芳儀、23洪翊瑄、24梅芷琳、26劉芝玲'],
    ['合理使用原則1', '1王柏勛、2何秉彥、5邱文忠、12潘辰威、14許智傑'],
  ],
  '704': [
    ['資訊安全1', '1王永寬、2何承霖、3沈天順、4周秉綸、8張博惟'],
    ['資訊安全2', '16何美誼、18李苡嫙、19柯妤臻、20張睿妡、21莊芷穎'],
    ['個資保護1', '5林繹献、6胡宥霆、9張博鈞、10曾仲誠、11趙余諺'],
    ['個資保護2', '14何沛樺、15何禹丞、22許嘉恩、23黃瓊惠'],
    ['合理使用原則1', '7張晉佳、12潘承熙、13古恩瑄、17吳岫蓁、24劉宜柔'],
  ],
  '705': [
    ['資訊安全1', '5吳易儒、6杜紹麒、7施力銘、9許譽薰、10郭文平'],
    ['個資保護1', '1石豐維、2江柏葳、8翁常維、11游東樺、12黃子偉'],
    ['個資保護2', '3何于億、4何庭毅、18楊紫媛、21劉瑀蕎'],
    ['合理使用原則1', '15武恩羽、16張鳴庭、22蔡芳綺、23賴映岑、24賴語晞'],
    ['合理使用原則2', '13何婕綝、14周令子、17黃苡緁、19劉育婷、20劉宜璇'],
  ],
  '706': [
    ['資訊安全1', '4涂宇喆、22郭婕卉、24劉語珊、25蕭慧謹、26戴瑜涵'],
    ['資訊安全2', '3柯富捷、14王姿柔、15李沛珊、18李儒樺、19殷佩蓁'],
    ['個資保護1', '1王啟霖、2吳宸宇、9劉秉諺、11潘佑豪、12盧威辰'],
    ['個資保護2', '7許凱維、16李香嬡、17李梓瑄、20張芷瑄、21許巧妮'],
    ['合理使用原則1', '5張承寬、6許向震、8許翔景、10劉博晉、13賴品辰'],
    // 23號在家自學、不會到校上課，不用分組
  ],
  '707': [
    ['資訊安全1', '1何育慶、2李佳晉、5林琮恩、8梁宥昕、11童秉瑞'],
    ['個資保護1', '4林宸、7胡震樺、9莊峯奇、14劉建志'],
    ['個資保護2', '3李翞、6林楷宸、12楊介然、13楊勝安、15盧兆恩'],
    ['合理使用原則1', '10陳詣斌、16何賢淑、17陳柔妘、18蕭博云、19蘇郁喬'],
  ],
  '708': [
    ['資訊安全1', '14王苡璇、15石海妘、18徐依柔、21黃筠恩、22鍾怡婕'],
    ['資訊安全2', '7廖博凱、8劉子汧、9劉淾權、13王思蓉、19許珮儀'],
    ['個資保護1', '1何育丞、2林東震、3徐慕恆、4郭祐廷'],
    ['個資保護2', '16何秉儒、17何雨蕎、20黃苡晞、23簡安黎、24簡沛儀'],
    ['合理使用原則1', '5曾于晏、6黃崇恩、10鄭博宸、11賴柏任、12簡睦恩'],
  ],
  '709': [
    ['資訊安全1', '10何芸晴、18馬梓茵、23黃筠雅、24劉宥希、25蔡文晴、26蔡宜庭'],
    ['資訊安全2', '12吳昱萱、13李星晴、15林詠綺、17侯依葶、20曾立馨'],
    ['個資保護1', '4劉柏宸、5王苡榳、9何欣晏、11何若書、19陳曉恩'],
    ['個資保護2', '1徐建瑒、2張聿忻、3陳芃睿、16邱暄雲、22黃彥蓉'],
    ['合理使用原則1', '6王睫茹、7何子安、8何孟芹、14周品涵、21黃冠芝'],
  ],
  '710': [
    ['資訊安全1', '6温子安、7葉芝瑜、10謝沂縈'],
    ['個資保護1', '1吳孟熹、4何品加、5許莠莉、9鄭琇尹'],
    ['合理使用原則1', '2王雅柔、3何宜靜、8蔡昀芯、11蘇郁卉'],
  ],
};

var STYLES = ['第1頁・日系插畫', '第2頁・普普漫畫', '第3頁・火柴人', '第4頁・可愛角色'];
var PANELS = ['第1格・起', '第2格・承', '第3格・轉', '第4格・合'];
var HEADER = ['格', '負責人', '場景', '畫面', '台詞1', '台詞2', '台詞3', '資料根據'];
var HEADER_NOTES = [
  '',
  '班級_座號_姓名，例如 703_05_王小明。兩人合寫就寫兩個名字',
  '一格只能有一個場景，例如：房間、教室、客廳',
  '寫清楚：誰、在做什麼、什麼表情',
  '格式「誰：說的話」，例如「小安：十秒而已，好啊」，說的話15個字以內',
  '沒有第二句就空著，格式同台詞1',
  '沒有第三句就空著，格式同台詞1',
  '第1～3格：參考資料筆記「一、案例經過」的哪一點。第4格：用了誰的宣傳單或「我們發現」',
];

var COLUMN_WIDTHS = [90, 150, 110, 300, 200, 200, 200, 220];
var LINE_COLUMNS = 3; // 台詞1～3在第5～7欄
var FIRST_PANEL_ROW = 6;
var ENDING_ROWS = { title: 11, bigNumber: 12, remind: 13, source: 14 };

/** 這一班的組名清單 */
function groupsOf(cls) {
  return CLASS_GROUPS[cls].map(function (g) { return g[0]; });
}

function createSheets() {
  var props = PropertiesService.getScriptProperties();
  CLASSES.forEach(function (cls) {
    var key = 'sheet_' + cls;
    if (props.getProperty(key)) {
      Logger.log(cls + ' 已經建過，跳過');
      return;
    }
    var ss = SpreadsheetApp.create('W14-' + cls + '-四格漫畫劇本');
    CLASS_GROUPS[cls].forEach(function (g) {
      buildGroupSheet(ss.insertSheet(g[0]), g[0], g[1]);
    });
    buildOverview(ss, groupsOf(cls));
    var blank = ss.getSheetByName('工作表1') || ss.getSheetByName('Sheet1');
    if (blank) ss.deleteSheet(blank);
    ss.setActiveSheet(ss.getSheetByName('總覽'));
    ss.moveActiveSheet(1);

    try {
      DriveApp.getFileById(ss.getId()).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.EDIT);
    } catch (err) {
      Logger.log(cls + ' ⚠️ 共用設定失敗，請手動改成「知道連結的任何人＋編輯者」：' + err.message);
    }
    props.setProperty(key, ss.getId());
  });
  logLinkRows();
}

function buildGroupSheet(sheet, group, members) {
  sheet.getRange('A1:A4').setValues([['組別'], ['風格'], ['主角'], ['組員']]).setFontWeight('bold');
  sheet.getRange('B1').setValue(group).setFontWeight('bold');
  sheet.getRange('B4').setValue(members);
  ['B1:D1', 'B2:D2', 'B3:D3', 'B4:H4'].forEach(function (a1) {
    sheet.getRange(a1).merge();
  });
  buildCanvaLinkCell(sheet);
  sheet.getRange('B2').setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList(STYLES, true)
      .setAllowInvalid(false)
      .setHelpText('全組只選一種風格，四格都用這一頁的人物')
      .build()
  );
  sheet.getRange('B3').setNote('主角的名字＋素材庫裡是哪一個，例如：小安（第1頁左上，短髮女生）');

  var header = sheet.getRange(5, 1, 1, HEADER.length);
  header.setValues([HEADER]).setFontWeight('bold').setBackground('#eeeeee');
  HEADER_NOTES.forEach(function (note, i) {
    if (note) sheet.getRange(5, i + 1).setNote(note);
  });

  sheet
    .getRange(FIRST_PANEL_ROW, 1, PANELS.length, 1)
    .setValues(PANELS.map(function (p) { return [p]; }))
    .setFontWeight('bold');

  sheet.getRange(FIRST_PANEL_ROW, 5, PANELS.length, LINE_COLUMNS).setDataValidation(lineRule('E'));

  setEndingTitle(sheet);
  sheet
    .getRange(ENDING_ROWS.bigNumber, 1, 3, 1)
    .setValues([['大數字'], ['提醒'], ['資料來源']])
    .setFontWeight('bold');
  [ENDING_ROWS.bigNumber, ENDING_ROWS.remind, ENDING_ROWS.source].forEach(function (row) {
    sheet.getRange(row, 2, 1, 3).merge();
  });
  setEndingNotes(sheet);
  sheet.getRange(ENDING_ROWS.remind, 2).setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireFormulaSatisfied('=LEN(B' + ENDING_ROWS.remind + ')<=10')
      .setAllowInvalid(false)
      .setHelpText('提醒要叫大家去做一件事，10個字以內，例如：驗證碼，誰問都不給')
      .build()
  );

  COLUMN_WIDTHS.forEach(function (w, i) {
    sheet.setColumnWidth(i + 1, w);
  });
  sheet.getRange(1, 1, ENDING_ROWS.source, HEADER.length).setWrap(true).setVerticalAlignment('top');
  sheet.setFrozenRows(5);

  [
    sheet.getRange('A1:B1'),
    sheet.getRange('A2:A3'),
    sheet.getRange('A4:B4'),
    sheet.getRange(5, 1, 1, HEADER.length),
    sheet.getRange(FIRST_PANEL_ROW, 1, PANELS.length, 1),
    sheet.getRange(ENDING_ROWS.title, 1, 4, 1),
  ].forEach(function (range) {
    range.protect().setDescription('標題，不用改').setWarningOnly(true);
  });
}

/** 台詞驗證：「誰：說的話」，說的話15個字以內。col 是套用範圍最左上角那一欄（公式會自動往右、往下對應） */
function lineRule(col) {
  return SpreadsheetApp.newDataValidation()
    .requireFormulaSatisfied('=REGEXMATCH(' + col + FIRST_PANEL_ROW + ',"^[^：:]{1,6}[：:].{1,15}$")')
    .setAllowInvalid(false)
    .setHelpText('格式：誰：說的話，例如「小明：咦？我的帳號登入失敗？」。說的話要在15個字以內')
    .build();
}

/** 2026-12-01 規則改成每格最多3句：已經建好的試算表，在「台詞2」右邊插入「台詞3」欄。
 *  執行一次就好；已經有台詞3的分頁會跳過，重複執行也不會多插一欄。 */
function addLine3Column() {
  var props = PropertiesService.getScriptProperties();
  CLASSES.forEach(function (cls) {
    var id = props.getProperty('sheet_' + cls);
    if (!id) return;
    var ss = SpreadsheetApp.openById(id);
    groupsOf(cls).forEach(function (group) {
      var sheet = ss.getSheetByName(group);
      if (!sheet) return;
      if (sheet.getRange(5, 7).getValue() === '台詞3') {
        Logger.log(cls + ' ' + group + '　已經有台詞3，跳過');
        return;
      }
      sheet.insertColumnAfter(6);
      sheet.getRange(5, 7).setValue('台詞3').setNote(HEADER_NOTES[6]);
      sheet.getRange(FIRST_PANEL_ROW, 7, PANELS.length, 1).setDataValidation(lineRule('G'));
      sheet.setColumnWidth(7, 200);
      sheet.getRange(1, 7, ENDING_ROWS.source, 1).setWrap(true).setVerticalAlignment('top');
      Logger.log(cls + ' ' + group + '　✓ 已加上台詞3');
    });
  });
}

var ENDING_TITLE = '第4格的大數字和提醒（第4格的人寫）';

/** 第11列小標題：字比A欄寬，合併A～D欄才不會擠成好幾行 */
function setEndingTitle(sheet) {
  var range = sheet.getRange(ENDING_ROWS.title, 1, 1, 4);
  range.merge();
  range.setValue(ENDING_TITLE).setFontWeight('bold').setWrap(false);
}

/** 第4格三個欄位的提示（2026-12-01放寬：宣傳單沒做完、或707沒做宣傳單，可以用第十週的「我們發現」） */
function setEndingNotes(sheet) {
  sheet.getRange(ENDING_ROWS.bigNumber, 2).setNote('從組員的宣傳單或「我們發現」選一個數字，換成好懂的說法，例如：每5人就有2人');
  sheet.getRange(ENDING_ROWS.source, 2).setNote('這個數字從哪裡來，例如：本班問卷（20人）、兒福聯盟2020調查');
  sheet.getRange(5, HEADER.indexOf('資料根據') + 1).setNote(HEADER_NOTES[HEADER.indexOf('資料根據')]);
}

/** 2026-12-01 更新已經建好的試算表：第11列「第4格還要寫」改成 ENDING_TITLE，
 *  第4格欄位和「資料根據」的提示改成「宣傳單或我們發現」。重複執行也不會出錯 */
function renameEndingTitle() {
  var props = PropertiesService.getScriptProperties();
  CLASSES.forEach(function (cls) {
    var id = props.getProperty('sheet_' + cls);
    if (!id) return;
    var ss = SpreadsheetApp.openById(id);
    groupsOf(cls).forEach(function (group) {
      var sheet = ss.getSheetByName(group);
      if (!sheet) return;
      setEndingTitle(sheet);
      setEndingNotes(sheet);
      Logger.log(cls + ' ' + group + '　✓ 已更新第4格標題和提示');
    });
  });
}

/** E1「Canva連結」標籤＋F1:H1 讓組長貼連結（第十五週用） */
function buildCanvaLinkCell(sheet) {
  sheet.getRange('E1').setValue('Canva連結').setFontWeight('bold');
  sheet.getRange('F1:H1').merge();
  sheet.getRange('F1').setNote('第十五週：組長把全組漫畫的Canva連結貼在這裡（分享 → 團隊中知道連結的人 → 可編輯）');
}

/** 總覽第F欄：每組的Canva連結，沒貼的組一眼就看得到 */
function buildOverviewCanvaColumn(sheet, groups) {
  sheet.getRange('F1').setValue('漫畫Canva連結').setFontWeight('bold').setBackground('#eeeeee');
  sheet.getRange(2, 6, groups.length, 1).setValues(groups.map(function (group) {
    return ["=IF('" + group + "'!F1=\"\",\"（還沒貼）\",'" + group + "'!F1)"];
  }));
  sheet.setColumnWidth(6, 300);
}

/** 2026-12-01 第十五週要用：已經建好的試算表，每組分頁加上 E1「Canva連結」，總覽加上F欄。
 *  執行一次就好；已經有的會跳過，重複執行沒關係。 */
function addCanvaLinkColumn() {
  var props = PropertiesService.getScriptProperties();
  CLASSES.forEach(function (cls) {
    var id = props.getProperty('sheet_' + cls);
    if (!id) return;
    var ss = SpreadsheetApp.openById(id);
    var groups = groupsOf(cls);
    groups.forEach(function (group) {
      var sheet = ss.getSheetByName(group);
      if (!sheet) return;
      if (sheet.getRange('E1').getValue() === 'Canva連結') {
        Logger.log(cls + ' ' + group + '　已經有Canva連結，跳過');
        return;
      }
      buildCanvaLinkCell(sheet);
      Logger.log(cls + ' ' + group + '　✓ 已加上Canva連結');
    });
    var overview = ss.getSheetByName('總覽');
    if (overview && overview.getRange('F1').getValue() !== '漫畫Canva連結') {
      buildOverviewCanvaColumn(overview, groups);
      Logger.log(cls + ' 總覽　✓ 已加上Canva連結欄');
    }
  });
}

/** 總覽：每組選了什麼風格、主角，寫了幾格（看「畫面」欄有沒有填） */
function buildOverview(ss, groups) {
  var sheet = ss.insertSheet('總覽');
  buildOverviewCanvaColumn(sheet, groups);
  sheet.getRange('A1:E1').setValues([['組別', '風格', '主角', '已寫格數（共4格）', '第4格大數字']]).setFontWeight('bold').setBackground('#eeeeee');
  var last = FIRST_PANEL_ROW + PANELS.length - 1;
  var rows = groups.map(function (group) {
    var ref = "'" + group + "'!";
    return [
      group,
      '=' + ref + 'B2',
      '=' + ref + 'B3',
      '=COUNTA(' + ref + 'D' + FIRST_PANEL_ROW + ':D' + last + ')',
      '=' + ref + 'B' + ENDING_ROWS.bigNumber,
    ];
  });
  sheet.getRange(2, 1, rows.length, 5).setValues(rows);
  [140, 150, 220, 130, 220].forEach(function (w, i) {
    sheet.setColumnWidth(i + 1, w);
  });
  sheet.getRange(1, 1, rows.length + 1, 5).protect().setDescription('總覽是自動算的').setWarningOnly(true);
}

/** 印出講義用的連結列（每班一列，只顯示給登入的班級） */
function logLinkRows() {
  var props = PropertiesService.getScriptProperties();
  var lines = CLASSES.map(function (cls) {
    var id = props.getProperty('sheet_' + cls);
    if (!id) return '';
    return (
      '    <tr data-only-class="' + cls + '" hidden><td>' + cls + '</td><td>' +
      '<a href="https://docs.google.com/spreadsheets/d/' + id + '/edit" target="_blank" rel="noopener">打開劇本試算表</a></td></tr>'
    );
  }).filter(String);
  Logger.log('===== 貼到 week14-7-intro.md 第七節表格的 <tbody> 裡 =====\n' + lines.join('\n'));
}

/** 印出每班每組還沒寫的格子（畫面空著）和負責人沒填的格子 */
function checkProgress() {
  var props = PropertiesService.getScriptProperties();
  CLASSES.forEach(function (cls) {
    var id = props.getProperty('sheet_' + cls);
    if (!id) return;
    var ss = SpreadsheetApp.openById(id);
    groupsOf(cls).forEach(function (group) {
      var sheet = ss.getSheetByName(group);
      if (!sheet) return;
      var values = sheet.getRange(FIRST_PANEL_ROW, 1, PANELS.length, HEADER.length).getValues();
      var problems = [];
      if (!String(sheet.getRange('B2').getValue()).trim()) problems.push('沒選風格');
      if (!String(sheet.getRange('B3').getValue()).trim()) problems.push('沒寫主角');
      values.forEach(function (row) {
        if (!String(row[3]).trim()) problems.push(row[0] + '畫面空著');
        else if (!String(row[1]).trim()) problems.push(row[0] + '沒寫負責人');
      });
      if (!String(sheet.getRange(ENDING_ROWS.bigNumber, 2).getValue()).trim()) problems.push('第4格沒寫大數字');
      Logger.log(cls + ' ' + group + '：' + (problems.length ? problems.join('、') : '✓ 都寫了'));
    });
  });
}
