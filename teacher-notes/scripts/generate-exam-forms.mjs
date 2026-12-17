// 段考三卷表單產生器
//
// 讀 teacher-notes/段考-封閉式測驗題目設計.md（題目的唯一來源），產生：
//   - teacher-notes/scripts/create-exam-7-forms.gs.js（七年級 A/B/C 三卷）
//   - teacher-notes/scripts/create-exam-8-forms.gs.js（八年級 A/B/C 三卷）
//   - teacher-notes/段考-卷別對照表.md（每班每個座號該考哪一卷）
// 另外讀 teacher-notes/段考三-八年級-題目設計.md，產生：
//   - teacher-notes/scripts/create-exam-final-8-forms.gs.js（八年級期末 W12～W16，A/B/C 三卷；
//     合併成績時 807 只算前三區、換算成100分）
//
// 改了題目文件就重跑一次：node teacher-notes/scripts/generate-exam-forms.mjs
//
// 選項順序：用固定種子打亂（重跑結果一樣），而且每4題的正確答案剛好各占
// A、B、C、D 一次，正確答案平均分散在四個位置，學生猜不出「都選B」這種規律。

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { examVersion, SALT, EXAM_VERSIONS } from '../../src/scripts/examVersion.js';

const here = dirname(fileURLToPath(import.meta.url));
const notesDir = join(here, '..');
const readSource = (file) => readFileSync(join(notesDir, file), 'utf8').replace(/\r\n/g, '\n');
const MIDTERM_SOURCE = '段考-封閉式測驗題目設計.md';

const GRADES = {
  7: {
    source: MIDTERM_SOURCE,
    out: 'create-exam-7-forms.gs.js',
    gradeDigit: 7,
    seed: 7,
    heading: '## 七年級',
    title: '段考・七年級資料處理',
    classes: ['701', '702', '703', '704', '705', '706', '707', '708', '709', '710'],
    description: '範圍：第六週到第九週（Google表單、資料蒐集與資料筆記、Google試算表）。共25題單選，每題4分。',
  },
  8: {
    source: MIDTERM_SOURCE,
    out: 'create-exam-8-forms.gs.js',
    gradeDigit: 8,
    seed: 8,
    heading: '## 八年級',
    title: '段考・八年級演算法',
    classes: ['801', '802', '803', '804', '805', '806', '807', '808'],
    description:
      '範圍：第七週到第十週（選擇排序、循序搜尋與二分搜尋，以及它們的Scratch程式）。共25題單選，每題4分。' +
      '題目裡的排行榜都是「第1名分數最高」，由高到低排列。',
  },
  'final-8': {
    source: '段考三-八年級-題目設計.md',
    out: 'create-exam-final-8-forms.gs.js',
    gradeDigit: 8,
    seed: 81,
    heading: '## 八年級期末',
    title: '段考三・八年級猜數字程式',
    classes: ['801', '802', '803', '804', '805', '806', '807', '808'],
    description: '範圍：第十二週到第十六週（用Scratch寫猜數字遊戲）。共25題單選，每題4分。',
    // 807 只上到 W14：照樣寫整份卷，但 mergeResults 只算前3區（W12～W14），換算成100分
    partial: { classes: ['807'], sections: 3 },
  },
  'final-7': {
    source: '段考三-七年級-題目設計.md',
    out: 'create-exam-final-7-forms.gs.js',
    gradeDigit: 7,
    seed: 71,
    heading: '## 七年級期末',
    title: '段考三・七年級四格漫畫',
    classes: ['701', '702', '703', '704', '705', '706', '707', '708', '709', '710'],
    description: '範圍：第十四週到第十七週（編劇、用Canva畫四格漫畫、對話框、合成）。共25題單選，每題4分。',
    // 708 考完試才合成（W17）：照樣寫整份卷，但 mergeResults 只算前3區（W14～W16），換算成100分
    partial: { classes: ['708'], sections: 3 },
  },
};

const clean = (text) => text.replace(/\*\*/g, '').replace(/`/g, '').trim();

function parseGrade(grade) {
  const { heading } = GRADES[grade];
  const source = readSource(GRADES[grade].source);
  const start = source.indexOf(heading);
  if (start < 0) throw new Error(`找不到 ${heading}`);
  const next = source.indexOf('\n## ', start + heading.length);
  const lines = source.slice(start, next < 0 ? undefined : next).split('\n');

  const versions = Object.fromEntries(EXAM_VERSIONS.map((v) => [v, []]));
  let section = null;
  let number = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const sec = line.match(/^### (第.區：.+)$/);
    if (sec) {
      section = clean(sec[1]);
      EXAM_VERSIONS.forEach((v) => versions[v].push({ section, questions: [] }));
      continue;
    }
    const q = line.match(/^\*\*第(\d+)題｜/);
    if (q) {
      number = Number(q[1]);
      continue;
    }
    const ver = line.match(/^- \*\*([ABC])卷\*\* (.+)$/);
    if (ver) {
      const optionLine = lines[i + 1] ?? '';
      if (!optionLine.startsWith('  ')) throw new Error(`第${number}題 ${ver[1]}卷 後面沒有選項列`);
      const options = optionLine
        .trim()
        .split('｜')
        .map((o) => o.replace(/^[A-D]\.\s*/, ''));
      const correct = options.filter((o) => o.includes('✅'));
      if (options.length !== 4 || correct.length !== 1) {
        throw new Error(`第${number}題 ${ver[1]}卷：要有4個選項、剛好1個✅（現在 ${options.length} 個選項、${correct.length} 個✅）`);
      }
      const opts = options.map((o) => ({ text: clean(o.replace('✅', '')), correct: o.includes('✅') }));
      const sections = versions[ver[1]];
      sections[sections.length - 1].questions.push({ number, title: clean(ver[2]), options: opts });
      i++;
    }
  }

  for (const v of EXAM_VERSIONS) {
    const total = versions[v].reduce((n, s) => n + s.questions.length, 0);
    if (total !== 25) throw new Error(`${grade}年級 ${v}卷 有 ${total} 題，應該是25題`);
  }
  return versions;
}

// 固定種子的亂數（mulberry32）
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// 正確答案放在 target 位置，其餘三個選項打亂。
function orderOptions(options, target, rand) {
  const wrong = shuffle(
    options.filter((o) => !o.correct),
    rand
  );
  wrong.splice(target, 0, options.find((o) => o.correct));
  return wrong;
}

function buildData(grade, versions) {
  const data = {};
  const answerPositions = { A: 0, B: 0, C: 0, D: 0 };
  for (const v of EXAM_VERSIONS) {
    const rand = rng(GRADES[grade].seed * 1000 + v.charCodeAt(0));
    // 正確答案位置：每4題用一組打亂的 0,1,2,3，讓 A～D 出現次數接近
    let pool = [];
    const nextTarget = () => {
      if (!pool.length) pool = shuffle([0, 1, 2, 3], rand);
      return pool.pop();
    };
    data[v] = versions[v].map((sec) => ({
      section: sec.section,
      questions: sec.questions.map((q) => {
        const target = nextTarget();
        const ordered = orderOptions(q.options, target, rand);
        const answer = ordered.findIndex((o) => o.correct);
        answerPositions['ABCD'[answer]]++;
        return { n: q.number, t: q.title, o: ordered.map((o) => o.text), a: answer };
      }),
    }));
  }
  return { data, answerPositions };
}

function gsFile(grade, data) {
  const g = GRADES[grade];
  const d = g.gradeDigit;
  const P = g.partial;
  if (P) {
    // 部分計分靠題目標題找出前幾區的題目，同一卷裡標題不能重複
    for (const v of EXAM_VERSIONS) {
      const titles = data[v].flatMap((sec) => sec.questions.map((q) => q.t));
      if (new Set(titles).size !== titles.length) throw new Error(`${g.title} ${v}卷有重複的題目標題`);
    }
  }
  const partialDoc = P
    ? `
 *    ${P.classes.join('、')} 只算前${P.sections}區的題目，換算成100分（「計分說明」欄會寫原始分數）。`
    : '';
  const partialVars = P
    ? `

// 沒上到後面幾週的班級：照樣寫整份卷，但分數只算前 PARTIAL_SECTIONS 區的題目，換算成100分
var PARTIAL_CLASSES = ${JSON.stringify(P.classes)};
var PARTIAL_SECTIONS = ${P.sections};

function partialTitles(v) {
  var titles = {};
  VERSIONS[v].slice(0, PARTIAL_SECTIONS).forEach(function (sec) {
    sec.questions.forEach(function (q) {
      titles[q.t] = true;
    });
  });
  return titles;
}`
    : '';
  const scoreLoop = P
    ? `        var score = 0;
        var partialScore = 0;
        var titles = partialTitles(v);
        var partialCount = Object.keys(titles).length;
        r.getGradableItemResponses().forEach(function (ir) {
          var points = Number(ir.getScore()) || 0;
          score += points;
          if (titles[ir.getItem().getTitle()]) partialScore += points;
        });`
    : `        var score = 0;
        r.getGradableItemResponses().forEach(function (ir) {
          score += Number(ir.getScore()) || 0;
        });`;
  const partialApply = P
    ? `
        var note = '';
        if (PARTIAL_CLASSES.indexOf(classCode) >= 0) {
          note = '只算前' + PARTIAL_SECTIONS + '區（' + partialCount + '題），原始分數' + score;
          score = Math.round((partialScore / (partialCount * POINTS)) * 100);
        }`
    : '';
  return `/**
 * ${g.title}・A／B／C 三卷段考表單 —— Google Apps Script
 *
 * ⚠️ 這個檔案是 teacher-notes/scripts/generate-exam-forms.mjs 產生的，不要直接改。
 *    要改題目請改 teacher-notes/段考-封閉式測驗題目設計.md，再重跑產生器。
 *
 * 每卷25題單選、每題4分＝100分；「班級座號姓名」必填、0分。
 * 學生考哪一卷由課程網站的段考入口頁決定（班級＋座號，座號相鄰一定不同卷），
 * 對照表在 teacher-notes/段考-卷別對照表.md。
 *
 * 使用方式：
 * 1. 開啟 https://script.google.com/ → 新增專案，把這個檔案整個貼上
 * 2. 選 createForms 執行（第一次要授權）。會建立三份表單，執行紀錄印出每卷的
 *    編輯網址和嵌入網址（嵌入網址已加 ?embedded=true），把三個嵌入網址貼回
 *    段考入口頁 md 檔的 data-form-a／data-form-b／data-form-c。
 *    ⚠️ 只要執行一次；再執行會再建三份新表單。
 * 3. 三份表單都要到右上角⚙️（設定）手動調整：
 *    -「測驗」→「成績發布」選「稍後，手動審閱後」
 *    -「測驗」→「回覆者可以看到」三個都不要勾（答錯的問題、正確答案、分數）
 *    -「回覆」→「收集電子郵件地址」選「已驗證」
 *    （題目順序已自動設定為在每個區段內打亂；選項順序已由產生器預先打亂好。）
 * 4. 全部班級考完後，執行 mergeResults：把三卷的回覆合併到一張試算表
 *    （第一次會新建，之後重跑會覆蓋同一張），並標出「卷別不符」和「重複作答」。
 *    可以重複執行。${partialDoc}
 */

var EXAM_TITLE = ${JSON.stringify(g.title)};
var GRADE = ${JSON.stringify(String(d))};
var DESCRIPTION = ${JSON.stringify(g.description)};
var NAME_ITEM_TITLE = '班級座號姓名';
var POINTS = 4;${partialVars}

/** 「班級座號姓名」格式：${d}年級班級(${d}01~${d}10)_座號(01~27)_姓名(2~4個中文字)。 */
var NAME_ID_PATTERN = '^${d}(0[1-9]|10)_(0[1-9]|1[0-9]|2[0-7])_[一-龥]{2,4}$';

// t = 題目，o = 選項（已打亂），a = 正確選項的位置（0 起算），n = 題號（三卷同題號考同一個觀念）
var VERSIONS = ${JSON.stringify(data, null, 2)};

function createForms() {
  var props = PropertiesService.getScriptProperties();
  ['A', 'B', 'C'].forEach(function (v) {
    var form = FormApp.create(EXAM_TITLE + '・' + v + '卷');
    form.setIsQuiz(true);
    form.setDescription(
      '本卷是【' + v + '卷】。開始作答前，請確認課程網站上顯示的也是' + v + '卷，不一樣請舉手告訴老師。\\n\\n' + DESCRIPTION
    );
    form.setCollectEmail(true);
    form.setLimitOneResponsePerUser(true);
    form.setShuffleQuestions(true);
    form.setProgressBar(true);
    form.setConfirmationMessage('已送出。成績會在全部班級考完後公布。');

    var nameItem = form.addTextItem();
    nameItem
      .setTitle(NAME_ITEM_TITLE)
      .setHelpText('格式：班級_座號_姓名，例如 ${d}10_06_王小明（座號一定要兩位數）。')
      .setRequired(true)
      .setValidation(
        FormApp.createTextValidation()
          .requireTextMatchesPattern(NAME_ID_PATTERN)
          .setHelpText('格式不對：請照「班級_座號_姓名」填寫，例如 ${d}10_06_王小明')
          .build()
      );

    VERSIONS[v].forEach(function (sec) {
      form.addPageBreakItem().setTitle(sec.section);
      sec.questions.forEach(function (q) {
        var item = form.addMultipleChoiceItem();
        item.setTitle(q.t).setPoints(POINTS).setRequired(true);
        item.setChoices(
          q.o.map(function (text, i) {
            return item.createChoice(text, i === q.a);
          })
        );
      });
    });

    props.setProperty('FORM_ID_' + v, form.getId());
    Logger.log(v + '卷 編輯網址：' + form.getEditUrl());
    Logger.log(v + '卷 嵌入網址（貼到 data-form-' + v.toLowerCase() + '）：' + form.getPublishedUrl() + '?embedded=true');
  });
}

// ---- 分卷規則：跟 src/scripts/examVersion.js 一樣，改的時候兩邊要一起改 ----
var SALT = ${JSON.stringify(SALT)};

function fnv1a(text) {
  var h = 0x811c9dc5;
  for (var i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function expectedVersion(classCode, seat) {
  var prev = -1;
  var current = -1;
  for (var s = 1; s <= seat; s++) {
    current = fnv1a(SALT + '|' + classCode + '|' + s) % 3;
    if (current === prev) current = (current + 1) % 3;
    prev = current;
  }
  return ['A', 'B', 'C'][current];
}

function mergeResults() {
  var props = PropertiesService.getScriptProperties();
  var sheetId = props.getProperty('MERGE_SHEET_ID');
  var ss = sheetId ? SpreadsheetApp.openById(sheetId) : SpreadsheetApp.create(EXAM_TITLE + '・三卷合併成績');
  props.setProperty('MERGE_SHEET_ID', ss.getId());

  var rows = [];
  ['A', 'B', 'C'].forEach(function (v) {
    var formId = props.getProperty('FORM_ID_' + v);
    if (!formId) throw new Error('找不到' + v + '卷的表單，請先執行 createForms');
    FormApp.openById(formId)
      .getResponses()
      .forEach(function (r) {
        var id = '';
        r.getItemResponses().forEach(function (ir) {
          if (ir.getItem().getTitle() === NAME_ITEM_TITLE) id = String(ir.getResponse()).trim();
        });
${scoreLoop}
        var parts = id.split('_');
        var classCode = parts[0] || '';
        var seat = Number(parts[1]) || 0;
        var expected = seat ? expectedVersion(classCode, seat) : '';${partialApply}
        rows.push([
          classCode,
          seat,
          parts[2] || '',
          id,
          r.getRespondentEmail(),
          v,
          expected,
          expected === v ? '✔' : '⚠️ 卷別不符',
          score,
          '',
          r.getTimestamp(),${P ? '\n          note,' : ''}
        ]);
      });
  });

  rows.sort(function (x, y) {
    return x[0] === y[0] ? x[1] - y[1] : x[0] < y[0] ? -1 : 1;
  });
  var count = {};
  rows.forEach(function (row) {
    var key = row[0] + '_' + row[1];
    count[key] = (count[key] || 0) + 1;
  });
  rows.forEach(function (row) {
    if (count[row[0] + '_' + row[1]] > 1) row[9] = '⚠️ 重複作答';
  });

  var header = ['班級', '座號', '姓名', '班級座號姓名', 'Email', '作答卷別', '應考卷別', '卷別檢查', '分數', '重複檢查', '送出時間'${P ? ", '計分說明'" : ''}];
  var sheet = ss.getSheets()[0];
  sheet.clear();
  sheet.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
  if (rows.length) sheet.getRange(2, 1, rows.length, header.length).setValues(rows);
  sheet.setFrozenRows(1);
  Logger.log('已合併 ' + rows.length + ' 筆：' + ss.getUrl());
}
`;
}

function versionTable() {
  let md = `# 段考・卷別對照表

由 \`teacher-notes/scripts/generate-exam-forms.mjs\` 依 \`src/scripts/examVersion.js\` 的規則產生，不要手動改。
規則：班級＋座號先打散算出一卷；跟前一號同卷就改成下一卷，所以座號相鄰的人一定不同卷。
課程網站的段考入口頁用同一套規則，考完 \`mergeResults\` 也會照這張表檢查「卷別不符」。
`;
  for (const grade of [7, 8]) {
    const { classes } = GRADES[grade];
    md += `\n## ${grade === 7 ? '七' : '八'}年級\n\n| 座號 | ${classes.join(' | ')} |\n| --- | ${classes.map(() => '---').join(' | ')} |\n`;
    for (let seat = 1; seat <= 27; seat++) {
      md += `| ${seat} | ${classes.map((c) => examVersion(c, seat)).join(' | ')} |\n`;
    }
    md += `\n各班人數（以27號算）：\n\n| 班級 | A | B | C |\n| --- | --- | --- | --- |\n`;
    for (const c of classes) {
      const n = { A: 0, B: 0, C: 0 };
      for (let seat = 1; seat <= 27; seat++) n[examVersion(c, seat)]++;
      md += `| ${c} | ${n.A} | ${n.B} | ${n.C} |\n`;
    }
  }
  return md;
}

for (const grade of Object.keys(GRADES)) {
  const { data, answerPositions } = buildData(grade, parseGrade(grade));
  writeFileSync(join(here, GRADES[grade].out), gsFile(grade, data));
  console.log(`${GRADES[grade].title}：三卷各25題，正確答案位置分布`, answerPositions);
}
writeFileSync(join(notesDir, '段考-卷別對照表.md'), versionTable());
console.log('卷別對照表已更新');
