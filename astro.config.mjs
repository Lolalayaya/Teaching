// @ts-check
import { defineConfig } from 'astro/config';
import { GITHUB } from './site.config.mjs';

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
});
