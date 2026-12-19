/* S3 第一批驗收：校本數據補齊、異常官方值顯示、覆蓋統計分開計。
   用法：node tests/s3-schoolbased.test.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const tpl = fs.readFileSync(path.join(__dirname, "..", "index.template.html"), "utf8");
let checks = 0; const ok = (c, m) => { assert(c, m); checks++; };
ok(tpl.includes("v2.8.1"), "徽章 v2.8.0");
/* 異常官方值：全日學費低於半日唔再隱藏，顯示官方數字加註明 */
ok(!tpl.includes("官方半日／全日學費組合異常，核實中"), "唔再隱藏異常學費");
ok(tpl.includes("教育局幼稚園概覽公布數字，全日班學費低於半日班"), "異常學費官方註明");
ok(tpl.includes("教育局幼稚園概覽公布）"), "低師生比來源註明");
/* 覆蓋統計：校本/通用分開，頁尾逐項 */
ok(tpl.includes("coverageSplit"), "覆蓋分開統計函數");
ok(tpl.includes('校本 ${field("admissionDeadline").schoolBased'), "頁尾校本截止數字（v2.9 /meta coverage）");
ok(tpl.includes('校本 ${field("openDayDate").schoolBased'), "頁尾校本開放日數字（v2.9 /meta coverage）");
/* 抽取 tuitionAnomaly + schoolTuitionHtml + ratioHtml 實測 */
const start = tpl.indexOf("function tuitionAnomaly");
const end = tpl.indexOf("function stageMatchesSchool");
assert(start > 0 && end > start);
const code = 'const esc=s=>String(s??"");const money=n=>"HK$"+Number(n).toLocaleString("en-HK");'
  + 'const pendingHtml=(e,x)=>"待核實";const sourceLinksHtml=s=>"來源連結";\n'
  + tpl.slice(start, end)
  + "\nmodule.exports={tuitionAnomaly,schoolTuitionHtml,ratioHtml};";
const mod = {exports:{}}; new Function("module","exports",code)(mod,mod.exports);
const {tuitionAnomaly, schoolTuitionHtml, ratioHtml} = mod.exports;
const anomalySchool = {level:"kindergarten", fundingType:"private",
  earlyChildhood:{tuitionBySession:[
    {session:"half-day",label:"半日班",annualTuitionHkd:23472},
    {session:"full-day",label:"全日班",annualTuitionHkd:21972}]}};
ok(tuitionAnomaly(anomalySchool.earlyChildhood) === true, "偵測全日低於半日");
const html = schoolTuitionHtml(anomalySchool, {});
ok(html.includes("23,472") && html.includes("21,972"), "異常學費兩數字都顯示");
ok(html.includes("教育局幼稚園概覽公布"), "異常學費有官方註明");
ok(ratioHtml({studentTeacherRatio:1.8, enrichment:{}}).includes("1 : 1.8")
   && ratioHtml({studentTeacherRatio:1.8, enrichment:{}}).includes("教育局"), "1:1.8 顯示連來源");
ok(!ratioHtml({studentTeacherRatio:10.2, enrichment:{}}).includes("教育局"), "正常師生比唔加註");
console.log(`s3-schoolbased: ${checks} checks PASS`);
