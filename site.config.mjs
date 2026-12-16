// 網站設定：換老師、換 repo、換學期時，只需要改這個檔案。
//
// 這裡的值會被網站頁面、老師後台（/admin）和 astro.config.mjs 一起讀取。
// 唯一不能從這裡讀的是 .github/workflows/deploy.yml 的分支名稱，
// 改 GITHUB.branch 時要記得也去改那個檔案的 `branches: [...]`。
//
// 老師密碼、班級密碼規則不放這裡，在 src/scripts/classPasswords.js。

// 網站名稱與說明文字
export const SITE = {
  // 出現在導覽列、首頁大標題、分頁標題（例如「課程講義 | 柔雅老師的資訊柑仔店」）、頁尾
  name: '柔雅老師的資訊柑仔店',
  // 搜尋引擎與分享連結會顯示的一句話介紹
  description: '國中資訊科技課程教材網站',
  // 首頁大標題下面那一句
  tagline: '這裡收錄資訊科技課程的講義與同學們的作品，歡迎隨時進來逛逛、複習功課！',
  // 每頁最下面，接在網站名稱後面
  footer: '僅供本班學生課程學習使用',
};

// GitHub 帳號與 repo：決定網站網址，也決定老師後台要把內容存到哪裡。
// 網站網址會是 https://<owner>.github.io/<repo>/
export const GITHUB = {
  owner: 'Lolalayaya',
  repo: 'Teaching',
  branch: 'master',
};

// 這學期實際任教的班級：key 是年級，value 是班號（兩位數字串）。
// 會用在進站選班級、班級密碼、後台的班級勾選。
export const TAUGHT_CLASSES = {
  7: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'],
  8: ['01', '02', '03', '04', '05', '06', '07', '08'],
};
