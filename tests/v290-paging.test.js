/* v2.9.0 前端按需分頁驗收：node tests/v290-paging.test.js
   參數組裝、防抖／競態純函數、無全量 endpoint、按需載入標記、
   meta/count/match/batch/detail 使用。 */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const tpl = fs.readFileSync(path.join(__dirname, "..", "index.template.html"), "utf8");
let checks = 0;
const ok = (c, m) => { assert(c, m); checks++; };
ok(tpl.includes("全港官方公開數據 · v2.9.0"), "徽章 v2.9.0");

/* 抽取 v2.9 pure 區段實測 */
const start = tpl.indexOf("/* v2.9 pure:start");
const end = tpl.indexOf("/* v2.9 pure:end */");
assert(start > 0 && end > start, "v2.9 pure 區段存在");
const code = tpl.slice(start, end)
  + "\nmodule.exports = {debounce, createRequestGate, buildSchoolPageParams,"
  + " buildTutoringPageParams, buildMatchParams, pageCacheKey, chunkIds,"
  + " detailStatsAverage, zeroRelaxations};";
const mod = {exports:{}};
new Function("module", "exports", code)(mod, mod.exports);
const {debounce, createRequestGate, buildSchoolPageParams, buildTutoringPageParams,
  buildMatchParams, pageCacheKey, chunkIds, detailStatsAverage, zeroRelaxations} = mod.exports;

/* 學校 page 參數組裝：全篩選映射、空值省略 */
const full = buildSchoolPageParams({
  q:"九龍塘", level:"primary", districts:new Set(["九龍城區","沙田區"]),
  net:"41", netDistrict:"九龍城區", schemeOnly:true, session:"full-day",
  tuitionMax:"50000", includeUnknownTuition:true, funding:"aided", gender:"男女",
  religion:"基督教", lang:"英文", nClass:true,
  landmark:{name:"九龍塘", district:"九龍城區", schoolNet:41}, sort:"tuition"
}, 2, 20);
assert.deepStrictEqual(full, {
  page:"2", size:"20", keyword:"九龍塘", level:"primary",
  districts:"九龍城區,沙田區", schoolNet:"41", netDistrict:"九龍城區",
  schemeOnly:"true", session:"full-day", tuitionMax:"50000",
  includeUnknownTuition:"true", funding:"aided", gender:"男女",
  religion:"基督教", language:"英文", hasPreNursery:"true",
  landmark:"九龍塘", sort:"tuition"
}); checks++;
assert.deepStrictEqual(buildSchoolPageParams({q:"", districts:new Set()}, 0, 20),
  {page:"0", size:"20"}); checks++;
/* count 用同一組裝但無 page/size */
const countParams = buildSchoolPageParams({level:"kindergarten", districts:new Set(["沙田區"])});
ok(!("page" in countParams) && countParams.level === "kindergarten", "count 參數無分頁");
/* 補習 page 參數 */
assert.deepStrictEqual(
  buildTutoringPageParams({q:"英文", districts:new Set(["沙田區"]), subject:"語文",
    landmark:{name:"沙田"}}, 1, 20),
  {page:"1", size:"20", keyword:"英文", districts:"沙田區", category:"語文", landmark:"沙田"});
checks++;
/* match 參數 */
assert.deepStrictEqual(buildMatchParams(new Set(["沙田區","大埔區"]), 2, 6),
  {districts:"沙田區,大埔區", band:"2", limitPerTier:"6"}); checks++;
/* 快取 key 與參數次序無關 */
ok(pageCacheKey("/x", {b:"2", a:"1"}) === pageCacheKey("/x", {a:"1", b:"2"}), "pageCacheKey 穩定");
/* batch 分批上限 10 */
assert.deepStrictEqual(chunkIds([1,2,3,4,5,6,7,8,9,10,11], 10).map(c => c.length), [10,1]);
checks++;
/* detailStats 平均形狀容錯 */
ok(detailStatsAverage({"學士":{avg:72.4, n:120}}, "學士").avg === 72, "detailStats {avg,n}");
ok(detailStatsAverage({"學士":65}, "學士").avg === 65, "detailStats 純數字");
ok(detailStatsAverage([{label:"學士", avg:60, n:30}], "學士").n === 30, "detailStats 陣列");
ok(detailStatsAverage(null, "學士") === null, "detailStats 缺失回 null");
/* 0 結果放寬：只標記生效條件 */
const relax = zeroRelaxations({q:"x", districts:new Set(), level:"primary",
  tuitionMax:"", includeUnknownTuition:false, landmark:null});
ok(relax.find(([l]) => l === "搜尋關鍵字")[2] === true, "放寬：關鍵字生效");
ok(relax.find(([l]) => l === "地區")[2] === false, "放寬：地區未生效唔查");
ok(relax.find(([l]) => l === "學費待核實未包含")[2] === false, "放寬：無學費上限唔查待核實");

/* 競態 gate：舊序號失效 */
const gate = createRequestGate();
const s1 = gate.next(), s2 = gate.next();
ok(!gate.isCurrent(s1) && gate.isCurrent(s2), "競態：舊回應唔覆蓋新篩選");

/* 無全量 endpoint／全量載入標記 */
ok(!tpl.includes('"/api/v1/public/schools"'), "無全量 schools endpoint");
ok(!tpl.includes("loadSchools") && !tpl.includes("fetchSchoolsFresh"), "無全量載入函數");
ok(!tpl.includes("schools-cache-v1"), "無 IndexedDB 全量快取");
ok(tpl.includes("DATA.schools = items"), "DATA.schools 只放當前頁");
ok(tpl.includes("DATA.tutoringCentres = items"), "DATA.tutoringCentres 只放當前頁");
ok(tpl.includes("僅供測試／對照"), "filterSchools/matchSchools 標註僅測試用");

/* 按需載入標記：邊頁取邊接口 */
for (const [marker, msg] of [
  ['cachedApiGet("/api/v1/public/schools/page"', "學校頁取 page"],
  ['cachedApiGet("/api/v1/public/tutoring/page"', "補習頁取 page"],
  ['cachedApiGet("/api/v1/public/schools/meta"', "首頁取 meta"],
  ['cachedApiGet("/api/v1/public/schools/count"', "精靈/診斷取 count"],
  ['cachedApiGet("/api/v1/public/schools/match"', "配對取 match"],
  ["schools/batch", "學校 batch"], ["tutoring/batch", "補習 batch"],
  ["fetchEntityDetail(type, id", "詳情按 id 取"],
  ["fetchBatch(\"school\", ids)", "短名單 batch"],
  ["ensureTrackedData", "追蹤 batch 補齊"],
  ["detailStats", "詳情統計用 detailStats"],
  ["excludedUnknownTuition", "countText 用 excludedUnknownTuition"],
  ["AbortController", "競態 AbortController"],
  ["scheduleSchoolsPage = debounce", "學校搜尋防抖"],
  ["scheduleWizardCount = debounce(requestWizardCount, 300)", "精靈 count 防抖 300ms"],
  ["skipOnDemand: !!route.detail", "直達詳情唔預取列表"],
  ["refreshCompareButtons(type, id)", "toggleCompare 唔重請求列表"],
  ["tutoring-pager", "補習分頁器"],
  ["page: tutoringPage > 0 ? tutoringPage", "補習 page 入 URL"]
]) ok(tpl.includes(marker), msg);
ok(!tpl.includes("DATA.schools.filter(x => x.level === s.level)"),
  "詳情百分位唔掃全量");

/* 防抖行為：連續觸發只執行最後一次 */
let calls = [];
const debounced = debounce(v => calls.push(v), 30);
debounced(1); debounced(2); debounced(3);
setTimeout(() => {
  assert.deepStrictEqual(calls, [3]); checks++;
  console.log(`v290-paging: ${checks} checks PASS`);
}, 80);
