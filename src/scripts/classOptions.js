// 任教班級的設定已經移到專案根目錄的 site.config.mjs，
// 這裡只轉出去，讓原本 import classOptions.js 的程式不用改。
import { TAUGHT_CLASSES } from '../../site.config.mjs';

export { TAUGHT_CLASSES };
export const GRADES = Object.keys(TAUGHT_CLASSES);
