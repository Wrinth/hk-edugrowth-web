/* v2.9.0 按需分頁驗收（取代 v2.8.2 全量載入＋IndexedDB 快取）：
   用法：node tests/t2-loading.test.js
   目標：唔一次過傳全部數據；學校／補習進入該頁先取一頁 20 間，
   詳情／對比／追蹤按 id 取，首頁只取 meta＋精靈 count。 */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const tpl = fs.readFileSync(path.join(__dirname, "..", "index.template.html"), "utf8");
let checks = 0;
const ok = (c, m) => { assert(c, m); checks++; };
ok(tpl.includes("v2.9.0"), "徽章 v2.9.0");

/* 全量載入已移除 */
ok(!tpl.includes("loadSchools"), "無全量 loadSchools");
ok(!tpl.includes("fetchSchoolsFresh"), "無全量 fetchSchoolsFresh");
ok(!tpl.includes("schools-cache-v1"), "無 IndexedDB 全量快取 key");
ok(!/fetch\(API_BASE_URL \+ "\/api\/v1\/public\/schools"/.test(tpl), "無全量 schools endpoint fetch");
ok(!tpl.includes('"/api/v1/public/schools"'), "無全量 schools endpoint 字串");
ok(!tpl.includes('"/api/v1/public/tutoring?"'), "無舊 tutoring 全量式查詢");

/* 按需分頁接口 */
for (const ep of ["/api/v1/public/schools/page", "/api/v1/public/tutoring/page",
    "/api/v1/public/schools/meta", "/api/v1/public/schools/count",
    "/api/v1/public/schools/match", "schools/batch", "tutoring/batch"])
  ok(tpl.includes(ep), "按需接口 " + ep);
ok(tpl.includes("fetchEntityDetail"), "詳情按 id 按需取");
ok(tpl.includes("onDemandForView"), "showView 按需載入");
ok(tpl.includes('else onDemandForView("home")'), "init 首頁只取 meta＋count");
ok(!tpl.includes("loadSchools();\n  loadTutoring();"), "init 唔預取全量");

/* 骨架屏只等一頁＋錯誤重試 */
ok(tpl.includes("function schoolSkeletonHtml()"), "骨架屏函數");
ok(tpl.includes("skeleton-card") && tpl.includes("skeleton-pulse"), "骨架屏卡片與動畫");
ok(tpl.includes('role="progressbar"'), "進度條");
ok(tpl.includes("每次只取 20 間"), "一頁 20 間提示");
ok(tpl.includes("requestSchoolsPage({force:true})"), "學校失敗重試強制重取一頁");
ok(tpl.includes("requestTutoringPage({force:true})"), "補習失敗重試強制重取一頁");
ok(!tpl.includes("schoolsLoadProgress"), "無全量下載 MB 進度");

/* 篩選先可用 + 漸進渲染 */
ok(tpl.includes("篩選可以先揀"), "載入中篩選先可用提示");
ok(tpl.includes("function renderCardsProgressive("), "卡片漸進渲染");
ok(tpl.includes("requestAnimationFrame"), "其餘卡片下一幀補上");

console.log(`t2-loading: ${checks} checks PASS`);
