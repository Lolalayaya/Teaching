// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdirSync, readFileSync } from 'node:fs';
import { GITHUB } from './site.config.mjs';

// 不列進 sitemap 的頁面：這些頁面都有 noindex（見 BaseLayout 的 noindex、
// 各互動任務頁的 <meta name="robots">），sitemap 只放要讓搜尋引擎收錄的頁面。
// 新增一個 noindex 頁面時，記得也把網址開頭加到這裡。
const NOINDEX_PATHS = [
  '/admin/',
  '/showcase/',
  '/escape-room/',
  '/punctuation-screenshot/',
  '/tech-time-machine/',
  '/reverse-mission/',
  '/bonus-binary/',
  '/bonus-sort/',
  '/wish/',
];

// 還沒公開（published: false）的講義也不列進 sitemap，講義內頁同樣會加 noindex。
// 改成公開後重新 build，就會自動列回來。
const LECTURES_DIR = new URL('./src/content/lectures/', import.meta.url);
const UNPUBLISHED_LECTURES = readdirSync(LECTURES_DIR)
  .filter((file) => file.endsWith('.md'))
  .filter((file) => {
    const frontmatter = readFileSync(new URL(file, LECTURES_DIR), 'utf8').split(/^---\s*$/m)[1] ?? '';
    return /^published:\s*false\s*$/m.test(frontmatter);
  })
  .map((file) => `/lectures/${file.replace(/\.md$/, '')}/`);

// GitHub Pages project-site 部署設定。
// 帳號與 repo 名稱不要改這裡,改 site.config.mjs 的 GITHUB,
// site 和 base 會自動算出來。
// https://astro.build/config
export default defineConfig({
  site: `https://${GITHUB.owner}.github.io`,
  base: `/${GITHUB.repo}/`,
  // 老師後台合併進單一 /admin 入口（見 src/pages/admin/index.astro），
  // 舊的 /escape-room/admin 網址保留一個靜態轉址，避免書籤失效。
  redirects: {
    '/escape-room/admin': `/${GITHUB.repo}/admin`,
  },
  // 產生 sitemap-index.xml，網址是 https://<owner>.github.io/<repo>/sitemap-index.xml
  integrations: [
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname.slice(`/${GITHUB.repo}`.length);
        return (
          !NOINDEX_PATHS.some((prefix) => path.startsWith(prefix)) &&
          !UNPUBLISHED_LECTURES.includes(path)
        );
      },
    }),
  ],
});
