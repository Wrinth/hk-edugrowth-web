/* v2.7.4 R3 驗收：示例分數與跨孩子沿用。
   新檔案呈分/DSE 無冒充預填、兩孩子互不影響、清空待輸入、
   示例標示出現/消失/恢復。用法：node tests/dse-r3.test.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..");
const tpl = fs.readFileSync(path.join(root, "index.template.html"), "utf8");
let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; };

/* ---- 純函數 ---- */
const start = tpl.indexOf("/* R3 pure:start");
const end = tpl.indexOf("/* R3 pure:end */");
assert(start > 0 && end > start, "搵唔到 R3 pure 區段");
const code = tpl.slice(start, end) +
  "\nmodule.exports = {resolveExampleState, blankPrimaryScores, hasAnyPrimaryScore};";
const mod = {exports: {}};
new Function("module", "exports", code)(mod, mod.exports);
const {resolveExampleState, blankPrimaryScores, hasAnyPrimaryScore} = mod.exports;

const SAMPLE = {chinese:[86,88,""], maths:[90,87,""]};
/* 新檔案（無已存分數）→ 示例模式，標示必須出現，唔冒充真實 */
let st = resolveExampleState(null, SAMPLE);
ok(st.example === true, "新檔案入示例模式");
ok(st.values.chinese[0] === 86, "示例值正確");
/* 示例值係深拷貝，改示例唔污染常數/其他孩子 */
st.values.chinese[0] = 1;
ok(SAMPLE.chinese[0] === 86, "示例深拷貝唔污染常數");
/* 有已存真實分數 → 非示例，用自己分數 */
st = resolveExampleState({chinese:[70,"",""], maths:[60,"",""]}, SAMPLE);
ok(st.example === false && st.values.chinese[0] === 70, "已存分數非示例");
/* 清空後已存空白 → 非示例、待輸入，唔彈返示例冒充 */
const blank = blankPrimaryScores(["chinese","maths"]);
ok(!hasAnyPrimaryScore(blank), "空白分數待輸入判斷");
st = resolveExampleState(blank, SAMPLE);
ok(st.example === false && !hasAnyPrimaryScore(st.values), "清空後重載仍待輸入唔彈示例");
/* 恢復示例：forceExample 顯示示例但唔覆寫已存真實分數 */
const savedReal = {chinese:[70,"",""]};
st = resolveExampleState(savedReal, SAMPLE, true);
ok(st.example === true && st.values.chinese[0] === 86, "恢復示例顯示示例值");
ok(savedReal.chinese[0] === 70, "恢復示例唔覆寫已存真實分數");
st = resolveExampleState(savedReal, SAMPLE);
ok(st.example === false && st.values.chinese[0] === 70, "離開恢復後返真實分數");
/* 兩孩子互不影響：各自 saved 獨立解析 */
const childA = resolveExampleState({chinese:[95,"",""]}, SAMPLE);
const childB = resolveExampleState(null, SAMPLE);
childA.values.chinese[0] = 50;
ok(childB.example === true && childB.values.chinese[0] === 86, "孩子B唔受孩子A改分影響");
ok(hasAnyPrimaryScore({chinese:["",88,""]}) && !hasAnyPrimaryScore({chinese:["","",""]}),
  "hasAnyPrimaryScore 判斷");

/* ---- 結構檢查：呈分試與 DSE 一致 ---- */
ok(tpl.includes('id="primary-example-banner"') && tpl.includes("示例分數"),
  "呈分試有示例橫額");
ok(tpl.includes('id="primary-clear-scores"') && tpl.includes("一鍵清空示例分數"),
  "呈分試有一鍵清空");
ok(tpl.includes('id="primary-restore-example"') && tpl.includes('id="dse-restore-example"'),
  "兩算分器可恢復示例");
ok(tpl.includes("#primary-example-banner[hidden]{display:none!important}"),
  "呈分示例橫額手機桌面同一組件");
/* 每孩獨立保存：primaryScores 入檔案、預設 null、normalize 保留 */
ok(tpl.includes("primaryScores:null"), "新檔案 primaryScores 預設 null（唔繼承）");
ok(tpl.includes("out.primaryScores ="), "normalize 保留 primaryScores");
ok(tpl.includes("profileState.primaryScores = {scores:"), "呈分分數存入當前孩子檔案");
ok(tpl.includes("if (primaryExampleMode) return;"), "示例分數永不存檔");
/* 新增/切換孩子重渲染兩算分器（修跨孩子沿用根源） */
const addChildBody = tpl.slice(tpl.indexOf("function addChild()"), tpl.indexOf("const OFFICIAL_LINKS"));
ok(addChildBody.includes("renderPrimaryInputs()") && addChildBody.includes("renderDseInputs()"),
  "新增孩子重渲染呈分+DSE，唔沿用上一孩子");
const switchBody = tpl.slice(tpl.indexOf("function switchChild(id)"), tpl.indexOf("async function shareFamilySchedule"));
ok(switchBody.includes("renderPrimaryInputs()") && switchBody.includes("renderDseInputs()"),
  "切換孩子重渲染呈分+DSE");
/* 清空後待輸入、唔出錯誤結果；示例唔可存入檔案 */
ok(tpl.includes("待輸入：請輸入呈分成績"), "呈分清空顯示待輸入");
ok(tpl.includes("lastPrimaryResult = null"), "呈分待輸入無結果可存");
ok(tpl.includes("lastDseResult = null"), "DSE 待輸入無結果可存");
ok(tpl.includes("而家係示例分數，改成孩子嘅呈分成績先可以存入檔案"), "呈分示例唔可存檔");
ok(tpl.includes("而家係示例分數，改成你嘅預計等級先可以存入檔案"), "DSE 示例唔可存檔");
/* 改分退出示例（標示消失）兩邊一致 */
ok(tpl.includes("exitPrimaryExampleMode();") && tpl.includes("exitDseExampleMode();"),
  "改分退出示例模式");
ok(tpl.includes("v2.7.4"), "徽章 v2.7.4");

console.log(`R3 tests: ${checks} checks PASS`);
