/* v2.7.1 C類驗收：C1 toast 層級（top layer dialog 內）、
   C2 目標課程＋關鍵字 URL 往返還原＋本機保存、C3 短名單首屏入口。
   用法：node tests/c-group.test.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..");
const tpl = fs.readFileSync(path.join(root, "index.template.html"), "utf8");
let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; };

/* ---- C1 toast 高於彈窗 ---- */
const toastCss = /\.toast\{[^}]*z-index:(\d+)/.exec(tpl);
ok(toastCss && Number(toastCss[1]) >= 9999, "toast z-index 最高");
const zIndexes = [...tpl.matchAll(/z-index:(\d+)/g)].map(m => Number(m[1]));
ok(Math.max(...zIndexes) === Number(toastCss[1]), "全站無元素 z-index 高過 toast");
ok(tpl.includes('document.querySelectorAll("dialog[open]")'),
  "toast 搬入最頂層已開啟 dialog（top layer 內先唔被遮）");
ok(tpl.includes("host.appendChild(t)"), "placeToast 重新掛載 toast");
ok(tpl.includes('document.addEventListener("close"') && tpl.includes("placeToast()"),
  "dialog 關閉時 toast 搬出唔跟住消失");
/* 手動複製窗：先開窗後 toast，確認喺窗內可見 */
const manualIdx = tpl.indexOf("showManualCopy(copyText);");
const manualToastIdx = tpl.indexOf("已彈出內容俾你手動複製", manualIdx);
ok(manualIdx > 0 && manualToastIdx > manualIdx, "手動複製先開窗後出 toast");
/* 四種分享統一經 shareWithConfirm（toast 確認） */
ok((tpl.match(/shareWithConfirm\(/g) || []).length >= 5, "分享入口統一確認路徑");

/* ---- C2 純函數往返 ---- */
const start = tpl.indexOf("function parseHashParams");
const end = tpl.indexOf("/* P1-5 pure:end */");
assert(start > 0 && end > start, "搵唔到 pure 區段");
const code = tpl.slice(start, end) +
  "\nmodule.exports = {parseRoute, encodeCalcHash, decodeCalcState," +
  " nextCalcUiState, nextCalcUiStateWithProg, resolveCalcTab};";
const mod = {exports: {}};
new Function("module", "exports", code)(mod, mod.exports);
const {parseRoute, encodeCalcHash, decodeCalcState,
  nextCalcUiState, nextCalcUiStateWithProg} = mod.exports;

/* 選目標課程＋關鍵字 → URL → 新分頁解析還原 */
const hash = encodeCalcHash({prog: "JS3648", kw: "護理"});
ok(hash.startsWith("#/calculators?"), "算分 URL 格式: " + hash);
const route = parseRoute(hash);
ok(route.view === "calculators", "還原去算分器");
const st = decodeCalcState(route.params);
ok(st.prog === "JS3648" && st.kw === "護理", "目標課程＋關鍵字完整還原，唔重置 JS4018");
/* 英文/編號關鍵字、空狀態、舊連結相容 */
ok(decodeCalcState(parseRoute(encodeCalcHash({prog: "JS4513", kw: "JS45"})).params).kw === "JS45",
  "編號關鍵字還原");
ok(encodeCalcHash({prog: "", kw: ""}) === "#/calculators", "空狀態連結乾淨");
ok(decodeCalcState(parseRoute("#/calculators").params).prog === "", "舊連結無參數相容");
ok(parseRoute("#/school/abc").detail.id === "abc", "P1-5 詳情連結相容");
ok(decodeCalcState({prog: "js3648"}).prog === "JS3648", "課程編號大小寫正規化");
/* 本機保存：progState 寫入且切換分頁唔丟失 */
let saved = nextCalcUiStateWithProg(null, "child1", "dse", {prog: "JS3648", kw: "護理"});
ok(saved.progState.prog === "JS3648" && saved.progState.kw === "護理", "本機保存目標課程＋關鍵字");
saved = nextCalcUiState(saved, "child1", "primary");
ok(saved.progState && saved.progState.prog === "JS3648", "切換分頁保留 progState");
saved = nextCalcUiStateWithProg(saved, "child1", "dse", {prog: "JS4513", kw: ""});
ok(saved.progState.prog === "JS4513" && saved.progState.kw === "", "更新目標課程覆寫舊值");
/* 綁定存在：programme/keyword 變更即持久化 */
ok(tpl.includes('$("#programme").addEventListener("change", () => { persistCalcProgState();'),
  "目標課程變更即保存");
ok(tpl.includes('$("#prog-keyword").addEventListener("input", () => { persistCalcProgState();'),
  "關鍵字輸入即保存");
ok(tpl.includes("restoreCalcProgState();"), "重載還原算分狀態");

/* ---- C3 短名單首屏入口 ---- */
/* 「我的」首屏：全家總覽 panel 內（child-tabs 之前）有短名單入口 */
const mineStart = tpl.indexOf('id="view-mine"');
const familyPanel = tpl.indexOf('id="family-overview-panel"', mineStart);
const childTabs = tpl.indexOf('id="child-tabs"', mineStart);
const mineShortlist = tpl.indexOf('data-share-shortlist="tracked"', mineStart);
ok(familyPanel > mineStart && mineShortlist > familyPanel && mineShortlist < childTabs,
  "「我的」首屏全家總覽有短名單入口，唔使捲去追蹤清單");
/* 對比彈窗：shareBar 喺空籃檢查之前，空短名單都見入口 */
const compareFn = tpl.indexOf("function renderCompare()");
const shareBarIdx = tpl.indexOf('data-share-shortlist="compare"', compareFn);
const emptyIdx = tpl.indexOf("對比籃是空的", compareFn);
ok(shareBarIdx > compareFn && shareBarIdx < emptyIdx,
  "對比彈窗頂部短名單入口（空籃都顯示）");
ok(tpl.includes('box.innerHTML = shareBar +'), "空對比籃仍顯示分享入口");
/* 空短名單點擊清晰提示保留 */
ok(tpl.includes("對比籃係空嘅，先加入學校再分享短名單"), "空對比籃提示");
ok(tpl.includes("短名單係空嘅，先去學校庫追蹤幾間心儀學校"), "空短名單提示");

console.log(`C組驗收 ${checks} 項全 PASS`);
