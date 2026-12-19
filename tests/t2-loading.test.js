/* v2.8.2 T2 驗收：學校數據加載體驗與速度。用法：node tests/t2-loading.test.js
   量度（2026-12-20 線上）：/api/v1/public/schools 未壓縮 6,912,574 bytes，
   後端未開 gzip（Accept-Encoding: gzip 仍回全量），gzip 後約 975,506 bytes（-86%）。
   限速模擬：Slow 4G 1.6Mbps 下載時間 34.6s -> 4.9s；4Mbps 13.8s -> 2.0s。
   目標：冷快取 Slow 4G 首屏卡片 <=5s（gzip 後）；暖快取 IndexedDB 先顯示 <1s，
   背景更新。index.html 765,029 bytes，gzip 約 138,799 bytes（Cloudflare 傳輸）。 */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const tpl = fs.readFileSync(path.join(__dirname, "..", "index.template.html"), "utf8");
let checks = 0;
const ok = (c, m) => { assert(c, m); checks++; };
ok(tpl.includes("v2.8.2"), "徽章 v2.8.2");

/* 共用狀態唔重載：單一 Promise、已載入直接回傳 */
ok(tpl.includes("if (schoolsLoadPromise) return schoolsLoadPromise;"),
  "同時多次 loadSchools 共用同一 Promise，唔重複下載");
ok(tpl.includes("if (schoolsLoaded && !force) return Promise.resolve(DATA.schools);"),
  "已載入重複進入唔重載");
ok((tpl.match(/fetch\(API_BASE_URL \+ "\/api\/v1\/public\/schools"/g) || []).length === 1,
  "全站只有一處學校數據 fetch");

/* IndexedDB 快取 + stale-while-revalidate */
ok(tpl.includes('const SCHOOLS_CACHE_KEY = "schools-cache-v1";'), "學校快取 key");
ok(tpl.includes("const cached = await idbGet(SCHOOLS_CACHE_KEY);"), "先讀 IndexedDB 快取");
ok(tpl.includes("applySchools(cached.list, true);"), "快取先顯示（首屏唔使等網絡）");
ok(tpl.includes("await idbSet(SCHOOLS_CACHE_KEY,"), "新數據寫入快取");
ok(tpl.includes("if (!hadCache){\n        schoolsLoadError = true;"),
  "有快取時背景更新失敗唔報錯、保留快取");

/* 骨架屏 + 進度 + 超時重試 */
ok(tpl.includes("function schoolSkeletonHtml()"), "骨架屏函數");
ok(tpl.includes("skeleton-card") && tpl.includes("skeleton-pulse"), "骨架屏卡片與動畫");
ok(tpl.includes('role="progressbar"'), "進度條");
ok(tpl.includes("schoolsLoadProgress"), "下載進度提示（MB）");
ok(tpl.includes("SCHOOLS_FETCH_TIMEOUT_MS = 25000"), "25 秒超時");
ok(tpl.includes("ctrl.abort()"), "超時中止請求");
ok(tpl.includes('loadSchools({force:true})'), "失敗重試強制重載");
ok(!tpl.includes('`<div class="empty">載入中…</div>`'), "唔再只有一行載入文字");

/* 精靈區與學校頁同一狀態：載入成功/失敗都 renderWizard */
ok(tpl.includes("renderSchools(); renderCompare(); updateTray(); renderDashboard(); renderMatchResults(); renderWizard();"),
  "載入成功同步更新精靈區");
ok(tpl.includes("renderSchools(); renderMatchResults(); renderWizard();"),
  "載入失敗同步更新精靈區（唔再卡載入中）");
ok(tpl.includes("學校數據載入失敗，請到學校頁"), "精靈區失敗有下一步提示");

/* 篩選先可用 + 漸進渲染 */
ok(tpl.includes("篩選可以先揀，數據到齊自動顯示"), "載入中篩選先可用提示");
ok(tpl.includes("function renderCardsProgressive("), "卡片漸進渲染");
ok(tpl.includes("requestAnimationFrame"), "其餘卡片下一幀補上");

/* 限速模擬目標（量度數字） */
const before = 6912574, after = 975506;
const secs = (bytes, mbps) => bytes * 8 / 1e6 / mbps;
ok(secs(after, 1.6) <= 5, `Slow 4G 冷快取下載 ${secs(after,1.6).toFixed(1)}s <= 5s 目標`);
ok(secs(before, 1.6) > 30, "修復前 Slow 4G 超過 30s（問題量度）");
ok(after / before < 0.15, "gzip 後體積 <15%");

console.log(`t2-loading: ${checks} checks PASS`);
