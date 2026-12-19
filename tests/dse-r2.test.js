/* v2.7.3 R2 驗收：公式文案單一數據源。
   252 門全量掃描：公式行與結構化 weights/weightGroups/estimate/detail 一致、
   無內部備註字樣；抽查 20 門；JS8007/JS8012/JS7101/JS5102 重現案例。
   用法：node tests/dse-r2.test.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..");
const tpl = fs.readFileSync(path.join(root, "index.template.html"), "utf8");
const dataText = fs.readFileSync(path.join(root, "data/jupas-programmes.json"), "utf8");
const programmes = JSON.parse(dataText);
assert.strictEqual(programmes.length, 252, "課程總數應為 252");

const start = tpl.indexOf("const DSE_CORE");
const end = tpl.indexOf("function filteredProgrammes");
assert(start > 0 && end > start, "搵唔到 DSE 邏輯區段");
const code = 'const GRADE_RANK = {"5**":7,"5*":6,"5":5,"4":4,"3":3,"2":2,"1":1};\n' +
  tpl.slice(start, end) +
  "\nmodule.exports = {progFormulaText, progWeightingInfo, progEstimateTag," +
  " programmeScore, SUBJECT_LABEL};";
const mod = {exports:{}};
new Function("module", "exports", code)(mod, mod.exports);
const {progFormulaText, progWeightingInfo, progEstimateTag, programmeScore, SUBJECT_LABEL} = mod.exports;

let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; };

/* 內部備註字樣：數據檔、模板、生成頁面全清 */
const INTERNAL = ["weights留空", "未結構化", "單科key", "官方表未列", "泛選修",
  "故null", "TODO", "未逐科核實故", "以2025官方表"];
for (const w of INTERNAL){
  ok(!dataText.includes(w), `數據檔唔可有內部字樣「${w}」`);
  ok(!tpl.includes(w), `模板唔可有內部字樣「${w}」`);
}
ok(!tpl.includes("formula?.note") && !tpl.includes("formula.note"),
  "公式文案唔可再讀文字備註 note");
ok(tpl.includes("v2.7.3"), "徽章 v2.7.3");

/* 252 門全量：公式行 = 結構化數據生成，無第二來源 */
for (const prog of programmes){
  const f = prog.formula, text = progFormulaText(prog), info = progWeightingInfo(prog);
  ok(!("note" in f), `${prog.jupasCode} formula 唔可再有 note 文字備註`);
  for (const w of INTERNAL) ok(!text.includes(w), `${prog.jupasCode} 公式行有內部字樣「${w}」：${text}`);
  /* 每個結構化加權都要喺公式行出現（科目＋倍數） */
  for (const [k, v] of Object.entries(f.weights || {})){
    if (v === 1) continue;
    ok(text.includes(`${SUBJECT_LABEL[k] || k} ×${v}`),
      `${prog.jupasCode} 公式行缺加權 ${k}×${v}：${text}`);
  }
  for (const g of f.weightGroups || [])
    ok(text.includes(`×${g.weight}`) && (text.includes(g.label || "\0") || g.subjects.some(id => text.includes(SUBJECT_LABEL[id] || id))),
      `${prog.jupasCode} 公式行缺加權組：${text}`);
  /* 無加權文案只可喺真係無加權又非估算時出現 */
  if (info.hasWeighting) ok(!text.includes("無科目加權"),
    `${prog.jupasCode} 有加權唔可寫無加權：${text}`);
  else ok(text.includes("無科目加權"), `${prog.jupasCode} 無加權應明示：${text}`);
  /* 估算統一標示：公式行＋差距標籤一致 */
  if (f.estimate){
    ok(text.includes("估算"), `${prog.jupasCode} 估算課程公式行要有估算標示：${text}`);
    ok(progEstimateTag(prog).includes("估算"), `${prog.jupasCode} 差距旁要有估算標示`);
  } else {
    ok(!text.includes("估算") && progEstimateTag(prog) === "",
      `${prog.jupasCode} 非估算唔可標估算：${text}`);
  }
  /* detail 只可放非加權資訊，唔可獨立寫加權內容 */
  if (f.detail) ok(!/[x×]\d|加權/.test(f.detail),
    `${prog.jupasCode} detail 唔可寫加權內容：${f.detail}`);
  /* 加分比例：有 bonusRate 就要喺文案出現並實際計分 */
  if (f.bonusSixth && f.bonusRate)
    ok(text.includes(`×${f.bonusRate}`), `${prog.jupasCode} 公式行缺加分比例：${text}`);
}

/* 重現案例 */
const byCode = c => programmes.find(p => p.jupasCode === c);
ok(progFormulaText(byCode("JS8007")).includes("企業、會計與財務概論 ×1.5") &&
   progFormulaText(byCode("JS8007")).includes("應用學習 ×1.5") &&
   progFormulaText(byCode("JS8007")).includes("經濟 ×1.5"),
  "JS8007 公式行含全部加權科目");
ok(progFormulaText(byCode("JS8012")).includes("地理 ×1.5") &&
   progFormulaText(byCode("JS8012")).includes("英文 ×1.5"), "JS8012 公式行含地理加權");
ok(progFormulaText(byCode("JS7101")).includes("中國歷史 ×1.5") &&
   progFormulaText(byCode("JS7101")).includes("中國文學 ×1.5"), "JS7101 公式行含中史/中國文學加權");
ok(!progFormulaText(byCode("JS5102")).includes("weights") &&
   progFormulaText(byCode("JS5102")).includes("估算"), "JS5102 無內部備註、標估算");
/* 補入 weights 後實際計分：JS8012 地理 5 級（7分制=5）×1.5 */
const g8012 = {chinese:"3", english:"3", maths:"3", citizenship:true,
  electives:[{subject:"geography", grade:"5"}, {subject:"economics", grade:"3"}]};
ok(programmeScore(byCode("JS8012"), g8012).entries
  .find(e => e.id === "geography").weight === 1.5, "JS8012 地理實際以 ×1.5 計分");
/* JS6468 第六科 ×0.5 實際計分（8.5制：5科5級=27.5，第六科4級=4×0.5=2） */
const g6468 = {chinese:"5", english:"5", maths:"5", citizenship:true,
  electives:[{subject:"physics", grade:"5"}, {subject:"chemistry", grade:"5"},
             {subject:"biology", grade:"4"}]};
ok(Math.abs(programmeScore(byCode("JS6468"), g6468).total - 29.5) < 0.01,
  "JS6468 第六科 ×0.5 計分");

/* 抽查 20 門（固定種子，逐門公式行與結構化數據一致） */
let seed = 20261219;
const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const sample = [...programmes].sort(() => rand() - 0.5).slice(0, 20);
for (const prog of sample){
  const text = progFormulaText(prog);
  const structured = Object.entries(prog.formula.weights || {}).filter(([,v]) => v !== 1);
  for (const [k, v] of structured)
    ok(text.includes(`${SUBJECT_LABEL[k] || k} ×${v}`), `抽查 ${prog.jupasCode} ${k}×${v}`);
  ok(!!prog.formula.estimate === text.includes("估算"), `抽查 ${prog.jupasCode} 估算標示一致`);
}
console.log(`dse-r2: ${checks} checks PASS（抽查 ${sample.map(p => p.jupasCode).join(",")}）`);
