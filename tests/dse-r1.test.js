/* v2.7.2 R1：DSE 假達標修復——頂部判斷合併通用＋課程專屬要求。
   252 門全量：達標／剛好達標／不達標／缺指定選修；Lai 4 例；抽查 10 門。
   用法：node tests/dse-r1.test.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..");
const tpl = fs.readFileSync(path.join(root, "index.template.html"), "utf8");
const programmes = JSON.parse(fs.readFileSync(path.join(root, "data/jupas-programmes.json"), "utf8"));
assert.strictEqual(programmes.length, 252);
const start = tpl.indexOf("const DSE_CORE"), end = tpl.indexOf("function filteredProgrammes");
const code = 'const GRADE_RANK = {"5**":7,"5*":6,"5":5,"4":4,"3":3,"2":2,"1":1};\n' +
  tpl.slice(start, end) +
  "\nmodule.exports = {parseMinGrade, gradeMeets, progRequirementChecks, progRequirementVerdict, GRADE_ORDER};";
const mod = {exports:{}};
new Function("module", "exports", code)(mod, mod.exports);
const {parseMinGrade, progRequirementChecks, progRequirementVerdict, GRADE_ORDER} = mod.exports;
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const RANK = {"1":1,"2":2,"3":3,"4":4,"5":5,"5*":6,"5**":7};
const up = g => GRADE_ORDER[Math.min(6, GRADE_ORDER.indexOf(g) + 1)];
const down = g => GRADE_ORDER[Math.max(0, GRADE_ORDER.indexOf(g) - 1)];
const effMin = (prog, k) => {
  const rd = prog.requirementsDetail, pr = rd.programmeRequirements || {};
  const a = parseMinGrade(rd[k]), b = parseMinGrade(pr.core?.[k]);
  return b && RANK[b] > RANK[a] ? b : a;
};
/* 構造剛好達標成績：核心=有效最低；選修含每組指定科（最低級）＋補足任意科 */
function exactGrades(prog, f = g => g){
  const rd = prog.requirementsDetail, pr = rd.programmeRequirements || {};
  const electives = [], used = new Set();
  for (const x of rd.specified || [])
    if (!used.has(x.subject)){ used.add(x.subject);
      electives.push({subject:x.subject, grade:f(parseMinGrade(x.minGrade) || rd.electiveMinGrade)}); }
  for (const g of pr.groups || []){
    let need = g.count || 1;
    for (const s of g.subjects){
      if (!need) break;
      const ex = electives.find(e => e.subject === s);
      if (ex){ if (RANK[ex.grade] < RANK[parseMinGrade(g.minGrade)]) ex.grade = f(parseMinGrade(g.minGrade)); need--; }
      else { electives.push({subject:s, grade:f(parseMinGrade(g.minGrade))}); used.add(s); need--; }
    }
  }
  const fillers = ["physics","geography","history","economics","biology","chemistry"];
  while (electives.filter(e => RANK[e.grade] >= RANK[parseMinGrade(rd.electiveMinGrade)]).length < (rd.electiveCount || 2)){
    const s = fillers.find(x => !used.has(x)); used.add(s);
    electives.push({subject:s, grade:f(parseMinGrade(rd.electiveMinGrade))});
  }
  return {chinese:f(effMin(prog,"chinese")), english:f(effMin(prog,"english")),
    maths:f(effMin(prog,"maths")), citizenship:true, electives};
}
let withNote = 0, structured = 0, unjudgeable = 0;
for (const prog of programmes){
  const rd = prog.requirementsDetail, pr = rd.programmeRequirements;
  if (rd.programmeNote){ withNote++; ok(pr, `${prog.jupasCode} 有專屬要求文字但未結構化`); }
  if (pr) structured++;
  if (pr?.unjudgeable) unjudgeable++;
  // 剛好達標：除 unjudgeable 外全部✓；verdict 唔可以係 unmet
  const exact = progRequirementVerdict(prog, exactGrades(prog));
  ok(exact.status !== "unmet", `${prog.jupasCode} 剛好達標誤判未符合：${exact.text}`);
  ok(exact.checks.filter(c => !c.unjudgeable).every(c => c.ok),
     `${prog.jupasCode} 剛好達標有✗：${exact.checks.filter(c=>!c.ok).map(c=>c.label)}`);
  if (!pr?.unjudgeable) ok(exact.status === "met", `${prog.jupasCode} 剛好達標應 met`);
  else ok(exact.status === "partial", `${prog.jupasCode} 有無法判斷專屬要求應 partial，唔好假達標`);
  // 高於要求：達標
  const above = progRequirementVerdict(prog, exactGrades(prog, up));
  ok(above.status !== "unmet", `${prog.jupasCode} 高於要求誤判`);
  // 不達標：核心逐科降一級（最低1級除外）應 unmet 並指出該科
  for (const [k, label] of [["chinese","中文"],["english","英文"],["maths","數學"]]){
    if (effMin(prog, k) === "1") continue;
    const g = exactGrades(prog); g[k] = down(effMin(prog, k));
    const v = progRequirementVerdict(prog, g);
    ok(v.status === "unmet" && v.failed.some(c => c.label.includes(label)),
       `${prog.jupasCode} ${label}低一級應未符合並指出：${v.text}`);
  }
  // 缺指定選修：逐組移除組內科目（換成組外科目同級）應 unmet 並指出專屬要求
  for (const grp of pr?.groups || []){
    const g = exactGrades(prog);
    g.electives = g.electives.map(e => grp.subjects.includes(e.subject)
      ? {subject:["geography","history","economics","pe"].find(s => !grp.subjects.includes(s)), grade:e.grade} : e);
    const v = progRequirementVerdict(prog, g);
    ok(v.status === "unmet" && v.failed.some(c => c.label.includes("專屬要求")),
       `${prog.jupasCode} 缺指定選修（${grp.label}）應未符合：${v.text}`);
  }
}
ok(withNote === 121 && structured === 121, `專屬要求結構化覆蓋 ${structured}/${withNote}`);
/* Lai 4 例：中3英3數2 物3化3生2 */
const lai = {chinese:"3", english:"3", maths:"2", citizenship:true,
  electives:[{subject:"physics",grade:"3"},{subject:"chemistry",grade:"3"},{subject:"biology",grade:"2"}]};
const byCode = c => programmes.find(p => p.jupasCode === c);
let v = progRequirementVerdict(byCode("JS4903"), lai);
ok(v.status === "unmet" && /中文達 4/.test(v.text) && /英文達 5/.test(v.text) && /數學達 3/.test(v.text),
   `JS4903 應未符合並指出中4英5數3：${v.text}`);
v = progRequirementVerdict(byCode("JS6456"), lai);
ok(v.status === "unmet" && /英文達 4/.test(v.text), `JS6456 英文3應未符合：${v.text}`);
for (const c of ["JS8007","JS8012"]){
  v = progRequirementVerdict(byCode(c), lai);
  ok(v.status === "unmet" && v.failed.some(x => x.label.includes("專屬要求")),
     `${c} 缺指定選修應未符合：${v.text}`);
}
/* 隨機抽查 10 門（固定種子）逐科一致：剛好達標全✓、任一核心降級該科✗ */
let seed = 20261219; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const sample = [...programmes].sort(() => rnd() - 0.5).slice(0, 10);
for (const prog of sample){
  const g = exactGrades(prog);
  ok(progRequirementChecks(prog, g).filter(c => !c.unjudgeable).every(c => c.ok),
     `抽查 ${prog.jupasCode} 逐科應全✓`);
  const g2 = {...g, english: down(effMin(prog, "english"))};
  if (effMin(prog, "english") !== "1")
    ok(progRequirementChecks(prog, g2).some(c => !c.ok && c.label.includes("英文")),
       `抽查 ${prog.jupasCode} 英文降級應✗`);
}
console.log(`R1 PASS ${n} assertions; 專屬要求 ${structured}/121 結構化，其中 ${unjudgeable} 門含無法判斷項（partial 標示）；抽查10門：${sample.map(p=>p.jupasCode).join(",")}`);
