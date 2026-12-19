/* v2.7.0 B類驗收：待核實統一格式（有日期+來源連結、無「尚未核實」）、
   資料完整/部分資料標示、深度標籤只限深度校、對比表下半欄位有來源連結。
   用法：node tests/coverage-v270.test.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..");
const tpl = fs.readFileSync(path.join(root, "index.template.html"), "utf8");
let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; };

ok(!tpl.includes("尚未核實"), "唔再出現「尚未核實」無日期");
ok(tpl.includes("資料完整") && tpl.includes("部分資料"), "完整度標示存在");
ok(tpl.includes("coverage-note"), "數據頁覆蓋數量位置存在");
ok(tpl.includes('["校舍面積"') && tpl.includes('["創校年份"') && tpl.includes('["宗教背景"'),
  "對比表下半欄位存在");

/* 抽取 helpers 執行 */
const start = tpl.indexOf("const EDB_SCHOOL_SEARCH_URL");
const end = tpl.indexOf("function isSpecialSchool");
assert(start > 0 && end > start, "搵唔到 helpers 區段");
const code = 'const esc = s => String(s ?? "").replace(/[&<>"\']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;","\'":"&#39;"}[c]));\n'
  + 'const hasPreNursery = s => s.category === "幼稚園暨幼兒中心";\n'
  + tpl.slice(start, end)
  + "\nmodule.exports = {pendingHtml, completenessOf, completenessTag, isDeepSchool};";
const mod = {exports: {}};
new Function("module", "exports", code)(mod, mod.exports);
const {pendingHtml, completenessOf, completenessTag, isDeepSchool} = mod.exports;

/* 待核實格式：無 minedAt 用官方同步日期，必有日期+連結 */
const html = pendingHtml({}, {updatedAt: "2026-12-19", website: "example.edu.hk", nameZh: "示範"});
ok(html.includes("待核實（最後核實：2026-12-19") || html.includes("待核實") && html.includes("最後核實：2026-12-19"),
  "待核實含日期");
ok(html.includes("學校官網查證") && html.includes("教育局學校資料"), "待核實含來源連結");
const html2 = pendingHtml({minedAt: "2026-12-18"}, {updatedAt: "2026-12-19"});
ok(html2.includes("最後核實：2026-12-18"), "深度校用 minedAt");

/* 完整度 */
const full = {level: "primary", category: "小學", enrichment: {
  phone: "1", email: "a@b", admissionDeadline: "x", admissionQuota: "x",
  admissionRequirements: "x", openDayDate: "x", tuitionYear: "2025/26", throughTrainInfo: "x"}};
ok(completenessOf(full).complete, "齊全=資料完整");
ok(completenessTag(full).includes("資料完整 8/8"), "完整標籤");
const part = {level: "secondary", enrichment: {phone: "1", tuitionYear: "2025/26"}};
ok(!completenessOf(part).complete && completenessTag(part).includes("部分資料 2/7"), "部分標籤");
const pn = {level: "kindergarten", category: "幼稚園暨幼兒中心", enrichment: {
  phone: "1", email: "a@b", admissionDeadline: "x", admissionQuota: "x",
  admissionRequirements: "x", openDayDate: "x", tuitionYear: "2026/27",
  preNurseryAge: "2至3歲", preNurseryQuota: "24人", preNurseryTuitionMonthly: "HK$7,400/月"}};
ok(completenessOf(pn).complete && completenessOf(pn).total === 10, "N班完整度含N班欄位");

/* 深度標籤判定 */
ok(isDeepSchool({deepData: true, enrichment: {}}), "deepData=true 為深度校");
ok(!isDeepSchool({deepData: false, enrichment: {phone: "1"}}), "只有官方底層唔算深度校");
ok(isDeepSchool({enrichment: {minedAt: "2026-12-19"}}), "舊後端 minedAt 兼容");

console.log(`coverage-v270: ${checks} checks PASS`);
