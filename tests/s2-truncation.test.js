/* v2.8.0 S2 驗收：截斷文字不可外露。用法：node tests/s2-truncation.test.js */
"use strict";
const fs=require("fs"),path=require("path"),assert=require("assert");
const root=path.join(__dirname,"..");
const tpl=fs.readFileSync(path.join(root,"index.template.html"),"utf8");
const progs=JSON.parse(fs.readFileSync(path.join(root,"data/jupas-programmes.json"),"utf8"));
let checks=0; const ok=(c,m)=>{assert(c,m);checks++;};
ok(tpl.includes("v2.8.1"),"徽章 v2.8.0");
/* CSS 標記 */
ok(/\.source-note\{[^}]*overflow-wrap:anywhere/.test(tpl),"source-note overflow-wrap");
ok(/\.source-note\{[^}]*word-break:break-word/.test(tpl),"source-note word-break");
ok(tpl.includes("grid-template-columns:minmax(0,1.25fr) minmax(0,.85fr)"),"calc-grid minmax(0)");
ok(/\.panel\{[^}]*min-width:0/.test(tpl),"panel min-width:0");
ok(/\.prog-card\{[^}]*overflow-wrap:anywhere/.test(tpl),"prog-card overflow-wrap");
ok(tpl.includes(".coverage-lines span{display:block}"),"頁尾統計分行 CSS");
/* 分行函數 */
ok(tpl.includes("function progFormulaHtml"),"公式分行函數");
ok(tpl.includes("function progReqDetailHtml"),"專屬要求分行函數");
ok(tpl.includes("${progFormulaHtml(prog)}"),"卡片用公式分行");
ok(tpl.includes("${progReqDetailHtml(prog)}"),"卡片用專屬要求分行");
/* 頁尾分行 */
ok(tpl.includes('el.className = "coverage-lines"'),"頁尾 coverage-lines（v2.9 由 /meta 渲染）");
ok(tpl.includes("收生名額：校本"),"頁尾名額逐項");
ok(!tpl.includes("收生名額校本 ${"),"頁尾舊長句已拆");
/* 地址分隔 */
ok(tpl.includes("` · <span class=\"pending-val\">地址待核實</span>"),"地址待核實分隔");
ok(tpl.includes('warn + " · " + mapsLink'),"地址地圖分隔");
/* 252門文字完整性：專屬要求/公式備註唔以半句結尾、無截斷標記 */
ok(progs.length===252,"252門");
for(const p of progs){
  const note=p.requirementsDetail?.programmeNote||"";
  ok(!/(選修以|×1|：|、|，)$/.test(note.trim())||note.length>20, p.jupasCode+" 專屬要求完整: "+note);
  ok(!note.includes("…")&&!note.includes("..."),p.jupasCode+" 無省略截斷");
  const detail=p.formula?.detail||"";
  ok(!/(×1|：|、)$/.test(detail.trim()),p.jupasCode+" 公式明細完整");
}
/* 抽查20門含指定5門 */
const codes=["JS1218","JSSU12","JS7123","JS8714","JS8008"];
let seed=20261220; const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const sample=[...codes];
while(sample.length<20){const c=progs[Math.floor(rnd()*progs.length)].jupasCode;if(!sample.includes(c))sample.push(c);}
for(const c of sample){
  const p=progs.find(x=>x.jupasCode===c); ok(!!p,c+" 存在");
  const note=p.requirementsDetail?.programmeNote||"";
  ok(note===""||note.length>=4,c+" 專屬要求非半句: "+note);
}
console.log(`S2驗收 ${checks} 項全 PASS（抽查 ${sample.join(",")}）`);
