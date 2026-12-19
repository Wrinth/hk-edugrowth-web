/* v2.6.6 A組驗收：A1 基本要求判斷（252門×達標/剛好/不達標）、
   A2 公式文案一致性（252門掃描）、A3 示例分數標示存在且唔喺媒體查詢內。
   用法：node tests/dse-a-group.test.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..");
const tpl = fs.readFileSync(path.join(root, "index.template.html"), "utf8");
const programmes = JSON.parse(fs.readFileSync(path.join(root, "data/jupas-programmes.json"), "utf8"));
assert.strictEqual(programmes.length, 252, "課程總數應為 252");

/* 抽取 DSE 純邏輯區段執行（唔使 DOM） */
const start = tpl.indexOf("const DSE_CORE");
const end = tpl.indexOf("function filteredProgrammes");
assert(start > 0 && end > start, "搵唔到 DSE 邏輯區段");
const code = 'const GRADE_RANK = {"5**":7,"5*":6,"5":5,"4":4,"3":3,"2":2,"1":1};\n' +
  tpl.slice(start, end) +
  "\nmodule.exports = {parseMinGrade, gradeMeets, progRequirementChecks, progFormulaText," +
  " progWeightingInfo, progEstimateTag, programmeScore, hasAnyDseGrade, GRADE_ORDER};";
const mod = {exports:{}};
new Function("module", "exports", code)(mod, mod.exports);
const {parseMinGrade, gradeMeets, progRequirementChecks, progFormulaText,
  progWeightingInfo, progEstimateTag, programmeScore, hasAnyDseGrade, GRADE_ORDER} = mod.exports;

let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; };

/* ---- A1 ---- */
ok(parseMinGrade("2（一般要求，個別課程或更高）") === "2", "解析帶註釋等級");
ok(gradeMeets("5", "2（一般要求，個別課程或更高）"), "JS3648 情景：數學5達2級要求");
ok(gradeMeets("5**", "5*") && gradeMeets("5*", "5") && !gradeMeets("4", "5"), "5/5*/5** 映射");
const up = g => GRADE_ORDER[Math.min(GRADE_ORDER.length - 1, GRADE_ORDER.indexOf(g) + 1)];
const down = g => GRADE_ORDER[Math.max(0, GRADE_ORDER.indexOf(g) - 1)];
for (const prog of programmes){
  const rd = prog.requirementsDetail;
  const ele = rd.electiveCount || 2;
  const pr = rd.programmeRequirements || {};
  const eff = k => { const a = parseMinGrade(rd[k]), b = parseMinGrade(pr.core?.[k]);
    const R = {"1":1,"2":2,"3":3,"4":4,"5":5,"5*":6,"5**":7};
    return b && R[b] > R[a] ? b : a; };
  const mkGrades = f => ({
    chinese: f(eff("chinese")), english: f(eff("english")),
    maths: f(eff("maths")), citizenship: true,
    electives: Array.from({length: ele}, () => ({subject:"physics", grade: f(parseMinGrade(rd.electiveMinGrade) || "3")}))
  });
  // 剛好達標：逐科等於最低要求（指定科目除外，嗰啲要指定科）
  const exact = progRequirementChecks(prog, mkGrades(g => g));
  for (const c of exact.slice(0, 5)) ok(c.ok, `${prog.jupasCode} 剛好達標應✓：${c.label}`);
  // 高於要求：達標
  const above = progRequirementChecks(prog, mkGrades(up));
  for (const c of above.slice(0, 5)) ok(c.ok, `${prog.jupasCode} 高於要求應✓：${c.label}`);
  // 低於要求：核心三科同選修應✗（最低要求係1級時無得再低，跳過）
  const below = progRequirementChecks(prog, mkGrades(down));
  const mins = [eff("chinese"), eff("english"), eff("maths"), null, rd.electiveMinGrade];
  below.slice(0, 5).forEach((c, i) => {
    if (i === 3) return;
    if (parseMinGrade(mins[i]) !== "1") ok(!c.ok, `${prog.jupasCode} 低於要求應✗：${c.label}`);
  });
}
/* JS3648 驗收 + 抽查10門不同院校 */
const js3648 = programmes.find(p => p.jupasCode === "JS3648");
const g3648 = {chinese:"5", english:"5*", maths:"5", citizenship:true,
  electives:[{subject:"biology",grade:"5"},{subject:"chemistry",grade:"4"}]};
ok(progRequirementChecks(js3648, g3648).every(c => c.ok), "JS3648 數學5全達標");
const seen = new Set(), sample10 = [];
for (const p of programmes) if (!seen.has(p.institution)){ seen.add(p.institution); sample10.push(p); }
ok(sample10.length >= 9, "抽查覆蓋9院校");
for (const p of sample10){
  const c = progRequirementChecks(p, g3648);
  ok(c[2].ok === gradeMeets("5", p.requirementsDetail.maths), `${p.jupasCode} 數學判斷一致`);
}

/* ---- A2 ---- */
for (const prog of programmes){
  const text = progFormulaText(prog), info = progWeightingInfo(prog);
  if (info.hasWeighting) ok(!text.includes("無科目加權"), `${prog.jupasCode} 有加權唔可寫無加權：${text}`);
  if (info.estimate) ok(text.includes("估算") && progEstimateTag(prog).includes("估算"),
    `${prog.jupasCode} 估算要有標示`);
  // 備註有倍數而文案無交代 = 矛盾
  const noteMults = [...(prog.formula.note || "").matchAll(/[x×]\s*(\d+(?:\.\d+)?)/g)]
    .map(m => parseFloat(m[1])).filter(v => v !== (prog.formula.scoreFactor || 1));
  for (const v of noteMults)
    ok(text.includes("×" + v) || text.includes("x" + v) || info.unstructured,
      `${prog.jupasCode} 備註倍數 ${v} 文案要交代：${text}`);
}
const js4513 = programmes.find(p => p.jupasCode === "JS4513");
ok(progFormulaText(js4513).includes("生物/化學/物理最佳一科 ×1.2"), "JS4513 公式行有加權明細");
ok(!progFormulaText(js4513).includes("無科目加權"), "JS4513 唔寫無加權");
const score4513 = programmeScore(js4513, g3648).total;
const noBio = programmeScore(js4513, {...g3648, electives:[{subject:"economics",grade:"5"},{subject:"chemistry",grade:"4"}]}).total;
ok(score4513 > noBio, "JS4513 best-of 加權實際計入分數");
const js8727 = programmes.find(p => p.jupasCode === "JS8727");
ok(progFormulaText(js8727).includes("中文 ×1.5") && progFormulaText(js8727).includes("英文 ×1.5"),
  "教大言語治療加權明細");
ok(progEstimateTag(js3648).includes("估算"), "理大護理差距旁標估算");

/* ---- A3 ---- */
ok(tpl.includes('id="dse-example-banner"') && tpl.includes("示例分數") && tpl.includes("一鍵清空示例分數"),
  "示例標示+一鍵清空存在");
const bannerCss = tpl.match(/#dse-example-banner\{[^}]*\}/);
ok(bannerCss && /display:block/.test(bannerCss[0]), "banner 預設 display:block（手機桌面同一組件）");
ok(!/@media[^{]*\{[^}]*#dse-example-banner/.test(tpl), "banner 唔喺媒體查詢內先顯示");
ok(tpl.includes("saveGrades && !dseExampleMode"), "示例分數唔存入檔案");
ok(tpl.includes("待輸入：請輸入你嘅預計等級"), "清空後差距區待輸入狀態");
ok(!hasAnyDseGrade({chinese:"",english:"",maths:"",electives:[{subject:"physics",grade:""}]}),
  "空等級判定待輸入");
ok(tpl.includes("renderDseInputs();\n  renderActiveChildPill(true)") ||
   /switchChild[\s\S]{0,600}renderDseInputs\(\)/.test(tpl), "切換孩子重渲染 DSE 輸入/示例標示");

console.log(`A組驗收 PASS：${checks} 項斷言（252門基本要求三種情況、公式文案掃描、示例標示）`);
