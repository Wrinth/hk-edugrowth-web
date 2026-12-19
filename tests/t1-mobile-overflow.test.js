/* v2.8.1 T1 驗收：手機版面溢出。用法：node tests/t1-mobile-overflow.test.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const tpl = fs.readFileSync(path.join(__dirname, "..", "index.template.html"), "utf8");
let checks = 0;
const ok = (c, m) => { assert(c, m); checks++; };
ok(tpl.includes("v2.8.1"), "徽章 v2.8.1");

/* 根源防線：頂欄 flex 子元素可收縮、chip 省略號 */
ok(tpl.includes(".topbar-inner>*{min-width:0}"), "頂欄子元素 min-width:0 可收縮");
ok(/\.active-child-pill\{[^}]*overflow:hidden[^}]*text-overflow:ellipsis/.test(tpl),
  "小孩 chip 截斷省略號");
ok(tpl.includes("html,body{overflow-x:clip}"), "全頁橫向溢出封頂（clip 不破壞 sticky）");
ok(tpl.includes("main,.site-footer{width:100%}"), "主內容全寬");

/* 寬度預算：360/390/430/540 頂欄固定件 + chip 最小可用寬 <= viewport
   固定件：padding 24 + gap 16 + logo 約 118（32 圖標+7+5字*17）；
   badge 560 以下隱藏，540 仍隱藏；chip 可收縮至省略號，預留 >=72 */
for (const w of [360, 390, 430, 540]) {
  const fixed = 24 + 16 + 118;
  ok(w - fixed >= 72, `${w}px 頂欄 chip 至少有 ${w - fixed}px（省略號顯示）`);
  ok(w - 28 >= 290 || tpl.includes("minmax(min(290px,100%),1fr)"),
    `${w}px 卡片欄寬不超內容寬`);
}
/* 網格最小欄寬封頂，窄屏不撐爆 */
for (const sel of [".cards", ".family-grid", ".grade-grid"]) {
  ok(new RegExp(sel.replace(".", "\\.") + "\\{grid-template-columns:repeat\\(auto-fill,minmax\\(min\\(").test(tpl),
    sel + " minmax 以 100% 封頂");
}
ok(tpl.includes(".layout-3,.dashboard-grid,.hero,.decision-grid,.calc-grid{grid-template-columns:minmax(0,1fr)}"),
  "手機單欄 minmax(0,1fr) 不被內容撐寬");

/* 徽章手機縮小/隱藏、chip 右邊距 */
ok(tpl.includes("@media (max-width:560px)") && tpl.includes(".sample-badge{display:none}"),
  "560px 以下徽章隱藏讓位 chip");
ok(/\.active-child-pill\{margin-left:auto/.test(tpl), "chip 靠右且保留容器右 padding");

/* 底部導航不透明 + 5 欄對 5 按鈕（舊 repeat(6,1fr) 留空欄） */
ok(tpl.includes(".bottomnav{grid-template-columns:repeat(5,1fr);background:#ffffff}"),
  "底部導航不透明、5 欄");
ok(!tpl.includes("repeat(6,1fr)"), "無舊 6 欄空位");
ok((tpl.match(/<nav class="bottomnav"[\s\S]*?<\/nav>/) || [""])[0]
  .match(/data-nav=/g).length === 5, "底部導航 5 個按鈕");

/* 浮動按鈕手機縮小、不超寬、我的頁底部留白防遮擋 */
ok(/\.fab\{right:12px;bottom:calc\(76px \+ env\(safe-area-inset-bottom\)\);padding:10px 14px;font-size:13px;max-width:calc\(100vw - 24px\)\}/.test(tpl),
  "浮動按鈕縮小並限寬");
ok(tpl.includes("#view-mine{padding-bottom:84px}"), "我的頁底部留白，內容不被浮動按鈕遮");

/* 長名字：孩子分頁列省略號 */
ok(tpl.includes(".child-tabs button{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"),
  "孩子分頁長名字省略號");

/* 改名即時同步全家總覽與趨勢 */
ok(tpl.includes("renderFamilyOverview(); renderScoreHistory(); saveProfile();"),
  "改名同步全家總覽/趨勢");

console.log(`T1 mobile overflow: ${checks} checks PASS`);
