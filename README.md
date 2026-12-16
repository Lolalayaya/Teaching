# 柔雅老師的資訊柑仔店

用 Astro 建置的國中資訊科技課程教材網站,包含課程講義(公告與作業也寫在講義裡)、學生作品展示與評分標準,部署在 GitHub Pages 上。

## 開始使用

```sh
npm install
npm run dev       # 本機開發, http://localhost:4321
npm run build     # 產生 production 版本到 ./dist
npm run preview   # 用 production base path 預覽 build 結果
```

## 部署到 GitHub Pages(第一次設定)

1. 到 GitHub 建立一個新的 repository(例如 `teaching-site`)。
2. 打開 [site.config.mjs](site.config.mjs),這是唯一的網站設定檔:
   - `SITE`:網站名稱、一句話介紹、首頁標語、頁尾文字
   - `GITHUB`:你的 GitHub 帳號(`owner`)、repo 名稱(`repo`)、分支(`branch`)。網站網址和老師後台存檔的位置都由這裡決定
   - `TAUGHT_CLASSES`:這學期任教的年級與班級
3. 打開 [src/scripts/classPasswords.js](src/scripts/classPasswords.js),改掉老師密碼和每週密語。
4. 把這個資料夾 push 到剛建立的 GitHub repo 的 `master` 分支。如果要用別的分支名稱,`site.config.mjs` 的 `branch` 和 `.github/workflows/deploy.yml` 的 `branches` 要一起改。
5. 到 repo 的 **Settings → Pages**,把 **Source** 設定成 **GitHub Actions**。
6. push 之後,`.github/workflows/deploy.yml` 會自動 build 並部署,完成後網址會是 `https://<你的帳號>.github.io/<repo 名稱>/`。

## 新增內容的方式

不確定要改哪個檔案時,先看 `templates/` 資料夾——裡面兩個範本檔案就是照著下面規則做的,複製貼上、填空即可,不用自己記路徑:

- **新增一篇講義**:複製 [`templates/新增課程講義.md`](templates/新增課程講義.md) 的內容,貼到 `src/content/lectures/` 底下的新檔案。也可以直接請 Claude Code 幫忙依照現有講義的格式新增。
- **公告/作業**:目前沒有獨立的公告集合(`src/content.config.ts` 只有 `lectures` 和 `showcase`),公告和作業直接寫在當週講義裡。
- **新增一筆學生作品**:複製 [`templates/新增學生作品.md`](templates/新增學生作品.md) 的內容,貼到 `src/content/showcase/` 底下的新檔案。
- **調整評分標準**:直接編輯 `src/pages/grades.md`——這是唯一一個不在 `src/content/` 底下的頁面,因為它只是一頁固定文字,不是像講義/作品那樣「一筆一個檔案」的列表內容。

新增檔案的 frontmatter 格式都有 schema 驗證(見 `src/content.config.ts`),`npm run build` 時如果格式錯誤會直接報錯,方便及早發現問題。

### Frontmatter 共用欄位(講義/學生作品都可以用)

```yaml
semester: 115-1         # 民國學年度-學期,例如 115-1(115學年度上學期)、115-2(115學年度下學期),選填
grades: ['7']           # 適用年級,可寫多個,如 ['7', '8'];不填 = 全年級皆適用
classes: ['701', '703'] # 適用班級,格式是「年級+兩位數班號」,如 701 代表 7年1班;不填 = 該年級全部班皆適用
embeds:                 # 附掛的外部連結,可以放多筆
  - type: scratch        # scratch | google-doc | google-sheet | google-form | canva
    title: 標題文字
    url: 嵌入用的網址
```

**`grades`/`classes` 只是首頁「選班級」功能的篩選依據,不是存取控制**——這是純靜態網站,沒有登入機制,所有內容本來就對任何訪客公開,篩選只是方便學生一進站就看到跟自己相關的內容,不會、也無法阻止任何人看到其他班級的內容。

### 如何取得各平台的「嵌入用網址」

- **Scratch**:打開專案的分享頁,網址是 `scratch.mit.edu/projects/數字ID`,把它改成 `scratch.mit.edu/projects/數字ID/embed` 就是嵌入網址。
- **Google 文件/試算表**:「檔案 → 分享 → 發布到網路」,或直接用一般分享連結把 `/edit` 換成 `/preview`。
- **Google 表單**:「傳送 → `<>`(嵌入 HTML)」,把裡面 `<iframe src="...">` 的網址整段複製起來。
- **Canva**:「分享 → 更多 → 嵌入」,一樣是複製 `<iframe>` 裡的網址。

## 選班級功能

學生進站時輸入班級密碼(規則見 `src/scripts/classPasswords.js`),網站就知道他是哪一班,並把選擇存在瀏覽器的 `localStorage`,用來篩選列表頁要顯示哪些內容;班級登入 1 小時後會自動過期。輸入老師密碼則進入老師模式,可以看到所有班級和 `published: false` 的內容。**這些都不是真正的登入**:密碼規則寫在前端程式碼裡,看原始碼就找得到,只能擋住大部分學生,不能用來保護個資、成績或答案。這個機制之後如果真的需要更嚴謹的存取控制(例如真的要做學生登入),需要另外導入後端服務,已超出目前純 GitHub Pages 靜態架構的範圍。

## 關於成績公告

目前 `src/pages/grades.md` 只公告評分等級與標準說明,**不會公開任何個別學生的具體成績**。因為這是純靜態網站(GitHub Pages 沒有後端),任何「輸入學號查成績」的功能實際上都會把全班成績整包送到瀏覽器,無法真正做到只讓學生看到自己的成績。如果未來真的需要線上查詢個別成績,需要額外導入一個小型後端服務(例如 Cloudflare Workers)才能做到安全的存取控制。

需要回傳到老師手上的測驗/作業(自動計分、收集回覆),請改用 Google 表單並以 `embeds` 的 `google-form` 類型嵌入,而不要自己刻一個會存資料的功能。

## 目前刻意不做的功能(已與老師確認過)

- **Scratch 作業自動批改**:不在這個教材網站範圍內,但已經有獨立專案在做這件事——`Scratchy`(Next.js + Prisma + scratch-vm,部署在Render),學生上傳 `.sb3` 後自動跑模擬比對參考解答＋靜態規則檢查、算出建議分數,老師審核後公布。這個網站的講義只負責連過去(見 `week4-8-intro.md` 的繳交連結),不嵌入、不重做評分邏輯。
- **網站內建 Python 執行環境**:先跳過,等確認學生程度後再決定要不要做。
- **真正的登入/後端存取控制**:先不做,開學後視實際需求再評估。
- **搜尋功能、多語言**:目前規模不需要。
