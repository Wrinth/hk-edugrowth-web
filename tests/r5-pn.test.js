/* R5 驗收：N 班學費金額卡片完整顯示、月費標示、無長文截斷。用法：node tests/r5-pn.test.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const tpl = fs.readFileSync(path.join(__dirname, "..", "index.template.html"), "utf8");
let checks = 0; const ok = (c, m) => { assert(c, m); checks++; };
ok(tpl.includes("v2.7.8"), "徽章 v2.7.7");
ok(tpl.includes("preNurseryTuitionMonthly"), "月費欄位已接入");
ok(!tpl.includes('if (!fee && e.preNurseryInfo) bits.push'), "卡片不再塞長文 preNurseryInfo");
const start = tpl.indexOf("function pnTuitionText"), end = tpl.indexOf("function filterSchools");
assert(start > 0 && end > start);
const code = 'const esc=s=>String(s??"");const money=n=>"HK$"+Number(n).toLocaleString("en-HK");'
  + 'const pendingHtml=(e,x)=>"待核實（最後核實："+((e&&e.minedAt)||"2026-12-19")+"；來源連結）";\n'
  + tpl.slice(start, end) + "\nmodule.exports={pnTuitionText,pnSummaryHtml};";
const mod = {exports:{}}; new Function("module","exports",code)(mod,mod.exports);
const {pnTuitionText, pnSummaryHtml} = mod.exports;
ok(pnTuitionText({preNurseryTuitionHalfDay:76700,preNurseryTuitionYear:"2025/26"}).includes("76,700"), "全年金額顯示");
ok(pnTuitionText({preNurseryTuitionMonthly:"半日HK$7,800/月（12期）"}).includes("7,800/月"), "月費金額顯示唔乘算");
const card = pnSummaryHtml({enrichment:{preNurseryAge:"2-3歲",preNurseryTuitionMonthly:"HK$7,400/月",preNurseryAdmissionDate:"全年接受申請",preNurseryInfo:"好長好長嘅補充文字".repeat(20)}});
ok(card.includes("年齡 2-3歲") && card.includes("學費 HK$7,400/月") && card.includes("報名 全年接受申請"), "卡片年齡+學費+報名齊");
ok(!card.includes("好長好長"), "卡片無長文截斷");
ok(card.length < 160, "卡片摘要短");
const pending = pnSummaryHtml({enrichment:{preNurseryAge:"2-3歲",minedAt:"2026-12-19"}});
ok(pending.includes("學費") && pending.includes("待核實") && pending.includes("2026-12-19"), "無學費待核實+日期");
console.log(`r5-pn: ${checks} checks PASS`);
