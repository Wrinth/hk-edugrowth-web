/* v2.7.7 R6 驗收：URL prog/kw 直達 DSE、toast 行為、
   缺欄全有核實日期＋來源、桌面版面修復。用法：node tests/r6-status.test.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..");
const tpl = fs.readFileSync(path.join(root, "index.template.html"), "utf8");
let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; };
ok(tpl.includes("v2.7.7"), "徽章 v2.7.7");

/* ---- 1. URL 帶 prog/kw 直接還原 DSE 分頁 ---- */
const start = tpl.indexOf("function parseHashParams");
const end = tpl.indexOf("/* P1-5 pure:end */");
assert(start > 0 && end > start, "搵唔到 pure 區段");
const code = tpl.slice(start, end) +
  "\nmodule.exports = {parseRoute, routeCalcTab, decodeCalcState};";
const mod = {exports: {}};
new Function("module", "exports", code)(mod, mod.exports);
const {parseRoute, routeCalcTab, decodeCalcState} = mod.exports;
ok(routeCalcTab(parseRoute("#/calculators?prog=JS3648&kw=%E8%AD%B7%E7%90%86")) === "dse",
  "prog+kw 連結直接 DSE 分頁");
ok(routeCalcTab(parseRoute("#/calculators?kw=JS45")) === "dse", "只有 kw 都直達 DSE");
ok(routeCalcTab(parseRoute("#/calculators?prog=JS4903")) === "dse", "只有 prog 都直達 DSE");
ok(routeCalcTab(parseRoute("#/calculators")) === null, "無參數唔強制分頁（跟年級/記憶）");
ok(routeCalcTab(parseRoute("#/schools?prog=JS3648")) === null, "非算分頁唔受影響");
ok(decodeCalcState(parseRoute("#/calculators?prog=JS3648").params).prog === "JS3648",
  "目標課程還原");
/* 初始化順序：applyRoute 先 setCalcTab 再 showView，keepCalcTab 防覆蓋 */
const routeIdx = tpl.indexOf("const calcTab = routeCalcTab(route);");
const showIdx = tpl.indexOf("showView(route.view, {noPush:true, keepCalcTab: !!calcTab});");
ok(routeIdx > 0 && showIdx > routeIdx, "applyRoute 先定 DSE 分頁後先顯示，唔先落呈分試");
ok(tpl.includes('if (typeof setCalcTab === "function") setCalcTab("dse");'),
  "applyCalcUrlState 本身亦先切 DSE");

/* ---- 2. toast 自動消失／唔跨頁／唔置中遮擋 ---- */
ok(tpl.includes("function hideToast()"), "hideToast 存在");
ok(tpl.includes("toastTimer = setTimeout(hideToast, 2600)"), "toast 自動消失");
ok(tpl.includes('if (name !== currentView && typeof hideToast === "function") hideToast();'),
  "切頁清 toast，唔跨頁殘留");
const r6css = tpl.slice(tpl.indexOf("/* v2.7.7 R6"));
ok(/\.toast\{left:auto;right:16px;bottom:24px/.test(r6css), "toast 改右下角，唔置中");
ok(!/\.toast\{[^}]*left:50%/.test(r6css), "R6 toast 無置中定位");
ok(tpl.includes('document.querySelectorAll("dialog[open]")'), "彈窗內 toast 仍搬入 top layer 可見");

/* ---- 3. 缺欄全有核實日期＋來源，無例外 ---- */
ok(!tpl.includes("待更新"), "全站再無裸「待更新」");
ok(tpl.includes("function pendingMetaHtml(e, x)") && tpl.includes("最後核實："),
  "pending 統一帶最後核實日期");
ok(tpl.includes("sourceLinksHtml(x)"), "pending 統一帶來源連結");
ok(tpl.includes("地址待核實</span>") && tpl.includes("pendingMetaHtml(e, x)"),
  "地址待核實有日期＋來源");
ok(/學費待核實<\/span> <span class="source-note">（官方半日／全日學費組合異常，核實中；最後核實：/.test(tpl),
  "學費異常（禧年類）有日期＋來源");
ok(tpl.includes("pendingText(e, s)"), "短名單文字缺欄有日期＋來源");
ok(!tpl.includes('|| "待更新"') && !tpl.includes('|| "待核實（請向學校查詢）"'),
  "補習對比/短名單無裸待核實");
ok((tpl.match(/pendingHtml\(x\.enrichment, x\)/g) || []).length >= 7,
  "補習對比表缺欄全用 pendingHtml");
ok(tpl.includes("學費 ${pendingHtml(e, s)}"), "N 班卡片學費缺失有日期＋來源");

/* ---- 4. 桌面版面 ---- */
ok(/\.elective-row\{grid-template-columns:minmax\(0,1fr\) 150px 42px/.test(r6css),
  "選修行固定移除欄，唔拉伸成空橢圓");
ok(/\.remove-elective\{width:42px;height:42px;padding:0;border-radius:50%/.test(r6css),
  "移除按鈕正圓 42px");
ok(/\.chip,\.district-chips button,\.hot-tags button\{white-space:nowrap/.test(r6css),
  "篩選 chips 唔截斷換行");
ok(/\.hot-tags\{flex-wrap:wrap;overflow:visible\}/.test(r6css), "熱門標籤換行唔橫截");
ok(r6css.includes(".tag:empty{display:none}"), "空 tag/chip 唔顯示");
ok(tpl.includes("if (s.district) tags.push"), "無地區唔生成空 chip");
ok(/@media \(min-width:1600px\)\{[^}]*max-width:1680px/.test(r6css.replace(/\n/g, "")),
  "1920 寬屏容器加寬至 1680");
ok(r6css.includes(".layout-3{grid-template-columns:300px minmax(0,1fr) 300px}"),
  "寬屏三欄用滿寬度，卡片唔只佔中央兩欄");
ok(r6css.includes(".view.active{animation:none}"), "切頁無褪色動畫");
ok(tpl.includes('window.scrollTo({top:0, behavior:"auto"})'), "切頁即時捲頂唔拖影");

console.log(`r6-status: ${checks} checks PASS`);
