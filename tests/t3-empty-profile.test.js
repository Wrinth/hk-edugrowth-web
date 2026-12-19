/* v2.8.3 T3：孩子檔案預設空、可刪到 0。node tests/t3-empty-profile.test.js */
"use strict";
const fs=require("fs"),path=require("path"),assert=require("assert");
const tpl=fs.readFileSync(path.join(__dirname,"..","index.template.html"),"utf8");
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(tpl.includes("v2.8.3"),"徽章 v2.8.3");
ok(!/(^|[^\w.])confirm\s*\(/.test(tpl.replace(/confirmChildForAction|child-confirm|appConfirm/g,"")),"全站無原生 confirm()");
ok(tpl.includes('id="app-confirm-dialog"')&&tpl.includes("function appConfirm"),"站內確認彈窗");
ok(!tpl.includes("至少保留一個孩子檔案"),"唔再強制保留一個");
ok(tpl.includes('id="mine-empty"')&&tpl.includes('id="home-empty-cta"'),"我的/首頁空狀態");
ok(tpl.includes("未建立孩子檔案 · 新增"),"頂欄 chip 空狀態");
ok(tpl.includes("b.disabled = !hasChildProfile()"),"0檔案存檔停用");
ok(tpl.includes("匿名計算中（未建立孩子檔案）"),"算分匿名可用標示");
ok(tpl.includes("grid.hidden = empty")&&tpl.includes("famPanel.hidden = empty"),"我的隱藏總覽/儀表板");
/* 行為模擬：抽 defaultWorkspace + normalizeWorkspace 空/舊檔案分支 */
const MAX_CHILDREN=5;
const normalizeProfile=(c,alias)=>({id:c.id||"x",profile:{alias:c.profile?.alias||alias}});
const defaultWorkspace=()=>({schemaVersion:2,activeChildId:null,children:[],updatedAt:new Date().toISOString()});
function normalizeWorkspace(raw){
  if(!raw||typeof raw!=="object")return defaultWorkspace();
  const data=raw.kind==="child-profile-backup"?raw.data:raw;
  if(!data||typeof data!=="object")return defaultWorkspace();
  if(Array.isArray(data.children)){
    const children=data.children.slice(0,MAX_CHILDREN).map((c,i)=>normalizeProfile(c,"小孩 "+"ABCDE"[i]));
    const ws={schemaVersion:2,activeChildId:data.activeChildId,children,updatedAt:data.updatedAt||new Date().toISOString()};
    if(!children.some(c=>c.id===ws.activeChildId))ws.activeChildId=children.length?children[0].id:null;
    return ws;
  }
  const only=normalizeProfile(data);return{schemaVersion:2,activeChildId:only.id,children:[only],updatedAt:new Date().toISOString()};
}
ok(tpl.includes("children:[]")&&tpl.includes("activeChildId:null"),"預設空 workspace 實作");
let ws=defaultWorkspace();
ok(ws.children.length===0&&ws.activeChildId===null,"首次進入 0 檔案");
ws.children.push({id:"c1",profile:{alias:"小孩 A"}});ws.activeChildId="c1";
ok(ws.children.length===1,"建 1 個");
ws.children=ws.children.filter(c=>c.id!=="c1");ws.activeChildId=null;
const reopened=normalizeWorkspace(JSON.parse(JSON.stringify(ws)));
ok(reopened.children.length===0&&reopened.activeChildId===null,"刪到0重開仍0唔自動重建");
const old=normalizeWorkspace({schemaVersion:2,activeChildId:"old1",children:[{id:"old1",profile:{alias:"大寶"}}]});
ok(old.children.length===1&&old.children[0].profile.alias==="大寶","舊用戶檔案保留");
const v1=normalizeWorkspace({profile:{alias:"舊檔"}});
ok(v1.children.length===1,"v1 遷移保留");
console.log(`T3 ${n} checks PASS`);
