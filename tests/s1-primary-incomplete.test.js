/* v2.7.8 S1 驗收：呈分試資料不足不可推算 Band。
   只填1科/填一半/示例三種無 Band 結論、填齊正常、趨勢只記完整、舊不完整記錄清洗。
   用法：node tests/s1-primary-incomplete.test.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..");
const tpl = fs.readFileSync(path.join(root, "index.template.html"), "utf8");
let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; };

const start = tpl.indexOf("/* S1 pure:start");
const end = tpl.indexOf("/* S1 pure:end */");
assert(start > 0 && end > start, "搵唔到 S1 pure 區段");
const code = tpl.slice(start, end) +
  "\nmodule.exports = {primaryCompleteness, classifyPrimaryHistoryEntry, cleanScoreHistory};";
const mod = {exports: {}};
new Function("module", "exports", code)(mod, mod.exports);
const {primaryCompleteness, classifyPrimaryHistoryEntry, cleanScoreHistory} = mod.exports;

/* 新制 88844222 八科 / 舊制 999632 六科（與 data 一致） */
const NEW = ["chinese","english","maths","humanities","science","physicalEducation","visualArts","music"]
  .map(id => ({id, label:id}));
const OLD = ["chinese","english","maths","generalStudies","visualArts","music"]
  .map(id => ({id, label:id}));

/* 重現：只填中文 50 → 不完整，唔可以推算（舊 bug 出 Band 1 傾向 400/3800） */
let c = primaryCompleteness({chinese:[50,"",""]}, NEW);
ok(!c.complete && c.filledCount === 1 && c.requiredCount === 8, "只填中文50不完整");
ok(c.missing.length === 7, "尚欠7科列明");
/* 填一半 */
c = primaryCompleteness({chinese:[80,"",""], english:[80,"",""], maths:[80,"",""], science:[80,"",""]}, NEW);
ok(!c.complete && c.filledCount === 4, "填一半不完整");
/* 填齊：每科至少一次（小五下一次都算），0 分都算已填 */
const full = Object.fromEntries(NEW.map(s => [s.id, [80,"",""]]));
c = primaryCompleteness(full, NEW);
ok(c.complete && c.filledCount === 8, "新制填齊完整");
full.music = [0,"",""];
ok(primaryCompleteness(full, NEW).complete, "0分算已填唔當缺失");
/* 舊制按舊制科目判定：常識代替人文/科學/體育 */
const fullOld = Object.fromEntries(OLD.map(s => [s.id, ["",75,""]]));
ok(primaryCompleteness(fullOld, OLD).complete, "舊制填齊完整");
ok(!primaryCompleteness(fullOld, NEW).complete, "舊制分數唔冒充新制填齊");
/* 全空白 */
ok(!primaryCompleteness({}, NEW).complete, "全空白不完整");

/* 舊不完整記錄識別：中文50其餘0、total400、band1 → 清除 Band、標 incomplete */
const oldBad = {id:"a", type:"primary", total:400, standardized:10.5, band:1,
  subjects:{中文:50, 英文:0, 數學:0, 人文科:0, 科學科:0, 體育:0, 視覺藝術:0, 音樂:0}};
ok(classifyPrimaryHistoryEntry(oldBad).incomplete, "舊推算記錄識別為不完整");
const cleaned = cleanScoreHistory([oldBad,
  {id:"b", type:"primary", total:3302, band:1, complete:true, subjects:{中文:86}},
  {id:"c", type:"dse", total:31.4, band:null, subjects:{}},
  {id:"d", type:"primary", total:3000, band:2,
   subjects:{中文:80, 英文:80, 數學:80, 常識:80, 視覺藝術:80, 音樂:80}}]);
ok(cleaned[0].incomplete && cleaned[0].band === null, "不完整記錄 Band 結論清除");
ok(!cleaned[1].incomplete && cleaned[1].band === 1, "complete標記記錄保留");
ok(!cleaned[2].incomplete, "DSE記錄唔受影響");
ok(!cleaned[3].incomplete && cleaned[3].band === 2, "舊完整記錄（各科有分）保留");
ok(classifyPrimaryHistoryEntry({type:"primary", complete:false, subjects:{}}).incomplete,
  "complete:false 明確不完整");

/* ---- 結構檢查 ---- */
ok(tpl.includes("資料不足，填齊各科後計算"), "不完整顯示資料不足文案");
ok(tpl.includes("資料不足，未能推算 Band"), "不完整唔出 Band 結論");
ok(tpl.includes("示例分數，不顯示 Band 傾向"), "示例狀態唔出 Band 結論");
ok(tpl.includes("示例結果（唔係孩子成績）"), "示例結果視覺區分標示");
const calcBody = tpl.slice(tpl.indexOf("function calcPrimary()"), tpl.indexOf('$("#cohort").addEventListener'));
ok(calcBody.includes("if (!completeness.complete || primaryExampleMode)"),
  "calcPrimary 不完整/示例分支攔截 Band");
ok(calcBody.indexOf("lastPrimaryResult = null") < calcBody.indexOf("Band 1 傾向"),
  "攔截分支喺 Band 計算之前清結果");
ok(tpl.includes("資料不足，填齊各科後計算，先可以存入檔案"), "存檔攔截不完整記錄");
ok(tpl.includes('entry.type === "primary" && entry.complete !== true'),
  "saveScoreToProfile 防線：非完整唔入趨勢");
ok(tpl.includes("complete:true, filledSubjects:lastPrimaryResult.filledSubjects"),
  "新記錄帶完整標記");
ok(tpl.includes("out.scoreHistory = cleanScoreHistory(out.scoreHistory)"),
  "normalize 載入時清洗舊不完整記錄");
ok(tpl.includes('x.type === "primary" && !x.incomplete'), "趨勢圖剔除不完整記錄");
ok(tpl.includes("資料不足推算記錄（已剔除趨勢，Band 結論已清除）"), "舊記錄標示");
ok(tpl.includes("data-score-delete") && tpl.includes("data-score-keep"),
  "舊記錄可刪除/確認完整保留");
ok(!tpl.includes("lastPrimaryResult ? lastPrimaryResult.band : 2"),
  "學校配對唔再預設 Band 2 冒充");
ok(tpl.includes("v2.8.1"), "徽章 v2.7.8");

console.log(`S1 tests: ${checks} checks PASS`);
