/* R4 驗收：通用數據與校本數據分開標示。
   抽查模擬 15 間：通用欄位全部有標示、校本欄位無誤標、
   覆蓋統計分開計通用與校本、完整度分開計。
   用法：node tests/r4-generic.test.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..");
const tpl = fs.readFileSync(path.join(root, "index.template.html"), "utf8");
let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; };

ok(tpl.includes("教育局通用日程，非校本截止"), "通用截止標示文案存在");
ok(tpl.includes("容量／班數，非收生名額"), "容量名額標示文案存在");
ok(tpl.includes("v2.7.6"), "徽章 v2.7.6");

const start = tpl.indexOf("const EDB_SCHOOL_SEARCH_URL");
const end = tpl.indexOf("function isSpecialSchool");
assert(start > 0 && end > start, "搵唔到 helpers 區段");
const code = 'const esc = s => String(s ?? "").replace(/[&<>"\']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;","\'":"&#39;"}[c]));\n'
  + 'const hasPreNursery = s => s.category === "幼稚園暨幼兒中心";\n'
  + tpl.slice(start, end)
  + "\nmodule.exports = {isGenericField, genericTagHtml, schoolFieldHtml, coverageSplit, completenessOf};";
const mod = {exports: {}};
new Function("module", "exports", code)(mod, mod.exports);
const {isGenericField, schoolFieldHtml, coverageSplit, completenessOf} = mod.exports;

/* 抽查 15 間模擬：5 通用、5 校本、5 混合 */
const schools = [];
for (let i = 0; i < 5; i++) schools.push({level: "primary", enrichment: {
  admissionDeadline: "教育局通用日程", admissionQuota: "小一共 4 班",
  admissionRequirements: "通用要求",
  genericFields: ["admissionDeadline", "admissionQuota", "admissionRequirements"]}});
for (let i = 0; i < 5; i++) schools.push({level: "primary", enrichment: {
  admissionDeadline: "校本截止 2026-10-31", admissionQuota: "自行分配學額 40 個",
  openDayDate: "2026-11-14 開放日"}});
for (let i = 0; i < 5; i++) schools.push({level: "primary", enrichment: {
  admissionDeadline: "教育局通用日程", admissionQuota: "自行分配學額 30 個",
  openDayDate: "2026-10-10 簡介會", genericFields: ["admissionDeadline"]}});

for (const s of schools) {
  for (const f of ["admissionDeadline", "admissionQuota", "admissionRequirements"]) {
    const html = schoolFieldHtml(s, f);
    if (isGenericField(s.enrichment, f)) {
      ok(html.includes("非校本") || html.includes("非收生名額") || html.includes("非校本準則"),
        "通用欄位必有標示: " + f);
    } else if (s.enrichment[f]) {
      ok(!html.includes("通用日程，非校本") && !html.includes("容量／班數"),
        "校本欄位唔誤標: " + f);
    }
  }
}

const cov = coverageSplit(schools);
ok(cov.admissionDeadline.generic === 10 && cov.admissionDeadline.schoolBased === 5,
  "截止通用/校本分開計");
ok(cov.admissionQuota.generic === 5 && cov.admissionQuota.schoolBased === 10,
  "名額通用/校本分開計");
ok(cov.openDayDate.schoolBased === 10 && cov.openDayDate.generic === 0,
  "開放日校本計");

const c = completenessOf(schools[0]);
ok(c.generic === 3 && c.schoolBased === 0, "完整度分開計通用");
const c2 = completenessOf(schools[5]);
ok(c2.generic === 0 && c2.schoolBased === 3, "完整度分開計校本");

console.log(`R4 generic tests: ${checks} checks PASS`);
