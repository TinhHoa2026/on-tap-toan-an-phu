
/* === MODULE: workspace_governance_v40.js === */
(function(global){
"use strict";

const GOV_KEY="OTAP_GOVERNANCE_V40";
const QUOTA_KEY="OTAP_TEACHER_QUOTA_V40";
const DEFAULT_SHEETS_URL_V95="https://script.google.com/macros/s/AKfycbzcfIJe4hJbIu9DbWye9duvuMCAc9WaNZReL54GM1NORxjQqmr0NVUsERgI38S7rCUT/exec";
const DEFAULT_SPREADSHEET_ID_V95="1aLpd5kjLcP2UGcuVlAvkvmsjJkCez92VP3tpO6oUMD8";

function escH(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function todayIso(){return new Date().toISOString().slice(0,10);}
function normEmail(e){return String(e||"").trim().toLowerCase();}
function normName(n){return String(n||"").normalize("NFC").trim().replace(/\s+/g," ").toLowerCase();}
function normCls(c){return String(c||"").trim().toUpperCase();}

function getActiveSheetsUrl(){
  if(typeof global.otapGetSheetsUrl==="function"){
    const u=String(global.otapGetSheetsUrl()||"").trim();
    if(u)return u;
  }
  if(global.siteConfig&&global.siteConfig.sheetsUrl&&String(global.siteConfig.sheetsUrl).trim()){
    return String(global.siteConfig.sheetsUrl).trim();
  }
  return DEFAULT_SHEETS_URL_V95;
}

function getActiveSpreadsheetId(){
  if(typeof global.otapGetSpreadsheetId==="function"){
    const id=String(global.otapGetSpreadsheetId()||"").trim();
    if(id)return id;
  }
  return DEFAULT_SPREADSHEET_ID_V95;
}

function hashPasswordSync(rawPw,email){
  const clean=String(rawPw||"").trim();
  if(!clean)return"";
  const salted="OTAP_V41PRO::"+normEmail(email)+"::"+clean;
  let h1=0x811c9dc5>>>0;
  let h2=0x9e3779b9>>>0;
  for(let i=0;i<salted.length;i++){
    const ch=salted.charCodeAt(i);
    h1^=ch;
    h1=Math.imul(h1,0x01000193)>>>0;
    h2=Math.imul(h2^((ch+i*31)&0xff),0x85ebca6b)>>>0;
    h2=(h2^(h2>>>13))>>>0;
  }
  return"v41p:"+h1.toString(16).padStart(8,"0")+h2.toString(16).padStart(8,"0");
}

function verifyAccountPassword(acc,rawPw){
  if(!acc||!acc.passHash)return false;
  return acc.passHash===hashPasswordSync(rawPw,acc.email);
}

function maskEmailDisplay(email){
  const em=normEmail(email);
  const parts=em.split("@");
  if(parts.length!==2)return"***";
  const u=parts[0];
  const shown=u.length<=2?u[0]+"*":u.slice(0,2)+"***"+(u.length>4?u.slice(-1):"");
  return shown+"@"+parts[1];
}

function defaultGovState(){
  return{
    version:"95.0-pro-cloud",
    updatedAt:new Date().toISOString(),
    sharedScope:{grades:["10","11","12"],lectures:true,bank:true,exams:true,aiPatterns:true},
    teacherLimits:{
      maxAiExamsPerDay:5,
      maxAiEditsPerDay:15,
      maxPrivateStorageKB:1500,
      maxImageSizeKB:120,
      defaultTeacherVisibility:"private",
      blockSystemFilePush:true,
      requireStudentEmailGlobal:false
    },
    examVisibilityOverrides:{},
    deletedAccountEmails:{},
    accounts:[]
  };
}

function loadGovState(){
  const def=defaultGovState();
  try{
    const raw=JSON.parse(localStorage.getItem(GOV_KEY)||"null");
    if(raw&&typeof raw==="object"){
      return{
        version:"95.0-pro-cloud",
        updatedAt:raw.updatedAt||def.updatedAt,
        sharedScope:{...def.sharedScope,...(raw.sharedScope||{})},
        teacherLimits:{...def.teacherLimits,...(raw.teacherLimits||{})},
        examVisibilityOverrides:(raw.examVisibilityOverrides&&typeof raw.examVisibilityOverrides==="object")?{...raw.examVisibilityOverrides}:{},
        deletedAccountEmails:(raw.deletedAccountEmails&&typeof raw.deletedAccountEmails==="object")?{...raw.deletedAccountEmails}:{},
        accounts:Array.isArray(raw.accounts)?raw.accounts:[]
      };
    }
  }catch(_){}
  return def;
}

function saveGovState(st){
  st.version="95.0-pro-cloud";
  st.updatedAt=new Date().toISOString();
  if(!st.examVisibilityOverrides||typeof st.examVisibilityOverrides!=="object")st.examVisibilityOverrides={};
  if(!st.deletedAccountEmails||typeof st.deletedAccountEmails!=="object")st.deletedAccountEmails={};
  try{
    if(typeof global.safeLocalSet==="function")global.safeLocalSet(GOV_KEY,JSON.stringify(st),true);
    else localStorage.setItem(GOV_KEY,JSON.stringify(st));
  }catch(_){}
  global._otapGovStateCache=st;
  return st;
}

function mergeOverrides(remoteOv,localOv){
  const out={};
  const rObj=(remoteOv&&typeof remoteOv==="object")?remoteOv:{};
  const lObj=(localOv&&typeof localOv==="object")?localOv:{};
  const keys=new Set([...Object.keys(rObj),...Object.keys(lObj)]);
  keys.forEach(id=>{
    const a=rObj[id],b=lObj[id];
    if(a&&b){
      out[id]=(Number(b.updatedTs||0)>=Number(a.updatedTs||0))?b:a;
    }else if(a||b){
      out[id]=a||b;
    }
  });
  return out;
}

function getRepoSlug(){
  try{
    const cfg=JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}");
    if(cfg&&cfg.repo&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(String(cfg.repo).trim())){
      return String(cfg.repo).trim();
    }
  }catch(_){}
  return"TinhHoa2026/on-tap-toan-an-phu";
}

async function fetchRemoteGovJson(){
  const repo=getRepoSlug();
  const urls=[
    `https://raw.githubusercontent.com/${repo}/main/data/accounts_governance.json?v=${Date.now()}`,
    `data/accounts_governance.json?v=${Date.now()}`
  ];
  for(const u of urls){
    try{
      const r=await fetch(u,{cache:"no-store"});
      if(r.ok){
        const j=await r.json();
        if(j&&typeof j==="object")return j;
      }
    }catch(_){}
  }
  return null;
}

/* V95: Đẩy bản ghi tài khoản đăng ký từ điện thoại HS/GV lên Google Sheets KetQua
   tương thích 100% với Apps Script lưu điểm hiện có (không cần sửa backend Apps Script!) */
function postAccountToCloudSheetsV95(cleanAcc){
  try{
    const sUrl=getActiveSheetsUrl();
    if(!sUrl||!cleanAcc||!cleanAcc.email)return Promise.resolve(false);
    const compact={
      id:cleanAcc.id||("ACC_"+Date.now().toString(36)),
      em:normEmail(cleanAcc.email),
      rl:cleanAcc.role||"student",
      fn:cleanAcc.fullName||"",
      cl:cleanAcc.cls||"",
      ph:cleanAcc.phone||"",
      nt:String(cleanAcc.note||"").slice(0,140),
      st:cleanAcc.status||"approved",
      an:String(cleanAcc.adminNote||"").slice(0,120),
      pw:cleanAcc.passHash||"",
      ca:cleanAcc.createdAt||new Date().toLocaleString("vi-VN"),
      ts:Number(cleanAcc.updatedTs)||Date.now()
    };
    const payload={
      action:"registerAccount",
      account:cleanAcc,
      receiptId:"ACC_"+compact.ts.toString(36).toUpperCase(),
      name:"[OTAP_ACC]",
      cls:cleanAcc.cls||cleanAcc.role||"HS",
      exam:"__OTAP_ACC_V95__",
      score:0,
      detail:JSON.stringify(compact)
    };
    return fetch(sUrl,{
      method:"POST",
      mode:"no-cors",
      headers:{"Content-Type":"text/plain;charset=utf-8"},
      body:JSON.stringify(payload)
    }).then(()=>true).catch(()=>false);
  }catch(_){
    return Promise.resolve(false);
  }
}

function parseAccountFromSheetRowV95(row){
  if(!row)return null;
  let nameVal="",clsVal="",examVal="",detailVal="",timeVal="";
  if(Array.isArray(row)){
    timeVal=row[0];nameVal=row[1];clsVal=row[2];examVal=row[3];detailVal=row[5];
  }else if(typeof row==="object"){
    if(row.email&&row.fullName)return row;
    timeVal=row.time||row.timestamp||"";
    nameVal=row.name||row.studentName||"";
    clsVal=row.cls||row.className||"";
    examVal=row.exam||row.examId||"";
    detailVal=row.detail||row.chiTiet||"";
  }
  const exStr=String(examVal||"").trim();
  const nmStr=String(nameVal||"").trim();
  if(exStr!=="__OTAP_ACC_V95__"&&nmStr!=="[OTAP_ACC]")return null;
  try{
    const d=typeof detailVal==="string"?JSON.parse(detailVal):detailVal;
    if(!d||!d.em)return null;
    if(d._deleted){
      return {_deleted:true,email:normEmail(d.em),updatedTs:Number(d.ts)||0};
    }
    return {
      id:d.id||("ACC_"+(d.ts||Date.now()).toString(36)),
      email:normEmail(d.em),
      role:d.rl||"student",
      fullName:String(d.fn||"").trim(),
      cls:normCls(d.cl||clsVal||""),
      phone:String(d.ph||"").trim(),
      note:String(d.nt||"").trim(),
      status:d.st||"approved",
      adminNote:String(d.an||"").trim(),
      passHash:String(d.pw||""),
      createdAt:String(d.ca||timeVal||new Date().toLocaleString("vi-VN")),
      updatedTs:Number(d.ts)||0,
      _fromCloudSheets:true
    };
  }catch(_){
    return null;
  }
}

/* V96 FAST GVIZ: Lọc ngay tại máy chủ Google Sheets bằng truy vấn TQ (chỉ tải các dòng tài khoản & báo lỗi, bỏ qua hàng nghìn dòng điểm thi -> tải dưới 0,6 giây!) */
function fetchSystemRowsFastViaGvizV96(spreadsheetId, sheetName, timeoutMs, forceRefresh){
  const sid=String(spreadsheetId||getActiveSpreadsheetId()||"").trim();
  const sname=String(sheetName||"KetQua").trim()||"KetQua";
  if(!sid)return Promise.reject(new Error("Thiếu Spreadsheet ID"));
  const cache=global._otapV96SysRowsCache;
  if(!forceRefresh&&cache&&cache.sid===sid&&(Date.now()-cache.ts)<4500&&Array.isArray(cache.rows)){
    return Promise.resolve(cache.rows);
  }
  if(!forceRefresh&&global._otapV96SysRowsInFlight){
    return global._otapV96SysRowsInFlight;
  }
  const tq="select * where D = '__OTAP_ACC_V95__' or D = '__OTAP_BUG_V95__' or D = '__OTAP_BUG_STATUS_V95__' or B = '[OTAP_ACC]' or B = '[OTAP_BUG]' or B = '[OTAP_BUG_ST]'";
  const p=new Promise(function(resolve,reject){
    const cbName="__otapGvizSysV96_"+Date.now()+"_"+Math.floor(Math.random()*100000);
    let settled=false;
    let sc=null;
    const cleanup=function(){
      try{delete global[cbName];}catch(_){global[cbName]=undefined;}
      if(sc&&sc.parentNode){try{sc.parentNode.removeChild(sc);}catch(_){}}
    };
    const timer=setTimeout(function(){
      if(settled)return;
      settled=true;
      cleanup();
      reject(new Error("GVIZ filtered query timeout"));
    },Number(timeoutMs)||6500);
    global[cbName]=function(payload){
      if(settled)return;
      settled=true;
      clearTimeout(timer);
      cleanup();
      try{
        if(!payload||payload.status==="error"||!payload.table||!Array.isArray(payload.table.rows)){
          reject(new Error("GVIZ filtered payload invalid"));
          return;
        }
        const out=[];
        const gRows=payload.table.rows;
        for(let i=0;i<gRows.length;i++){
          const r=gRows[i];
          const c=r&&Array.isArray(r.c)?r.c:[];
          const getVal=function(idx){
            const cell=c[idx];
            if(!cell)return "";
            if(idx===0&&typeof global.otapFormatGvizDateCell==="function")return global.otapFormatGvizDateCell(cell);
            if(cell.f!==undefined&&cell.f!==null&&String(cell.f).trim()!==""&&idx===5)return String(cell.f);
            if(cell.v!==undefined&&cell.v!==null)return String(cell.v);
            if(cell.f!==undefined&&cell.f!==null)return String(cell.f);
            return "";
          };
          out.push([getVal(0),getVal(1),getVal(2),getVal(3),c[4]&&c[4].v!==undefined?c[4].v:0,getVal(5),getVal(6)]);
        }
        global._otapV96SysRowsCache={sid:sid,ts:Date.now(),rows:out};
        resolve(out);
      }catch(err){reject(err);}
    };
    sc=document.createElement("script");
    sc.async=true;
    sc.src="https://docs.google.com/spreadsheets/d/"+encodeURIComponent(sid)+"/gviz/tq?tqx="+encodeURIComponent("out:json;responseHandler:"+cbName)+"&sheet="+encodeURIComponent(sname)+"&tq="+encodeURIComponent(tq)+"&t="+Date.now();
    sc.onerror=function(){
      if(settled)return;
      settled=true;
      clearTimeout(timer);
      cleanup();
      reject(new Error("GVIZ filtered script error"));
    };
    (document.head||document.documentElement).appendChild(sc);
  }).catch(function(){
    // Fallback an toàn: chỉ tải toàn bảng KetQua nếu truy vấn lọc bị lỗi mạng
    if(typeof global.otapFetchSheetRowsViaGvizJsonp==="function"){
      return global.otapFetchSheetRowsViaGvizJsonp(sid,sname,9000).then(function(rows){
        if(Array.isArray(rows))global._otapV96SysRowsCache={sid:sid,ts:Date.now(),rows:rows};
        return rows;
      });
    }
    return [];
  }).finally(function(){
    global._otapV96SysRowsInFlight=null;
  });
  global._otapV96SysRowsInFlight=p;
  return p;
}
global.otapFetchSystemRowsFastViaGviz=fetchSystemRowsFastViaGvizV96;

async function pullPendingAccountsFromSheets(forceRefresh){
  const found=[];
  let gvizOk=false;
  // Kênh 1 (SIÊU TỐC V96 — ZERO-CORS, LỌC SERVER-SIDE): chỉ tải đúng dòng tài khoản & báo lỗi (~0,4s)
  try{
    const sid=getActiveSpreadsheetId();
    if(sid){
      const rows=await fetchSystemRowsFastViaGvizV96(sid,"KetQua",6500,Boolean(forceRefresh));
      if(Array.isArray(rows)){
        gvizOk=true;
        rows.forEach(r=>{
          const acc=parseAccountFromSheetRowV95(r);
          if(acc)found.push(acc);
        });
        if(global.OTAP_V95&&typeof global.OTAP_V95.ingestBugRowsFromKetQua==="function"){
          try{global.OTAP_V95.ingestBugRowsFromKetQua(rows);}catch(_){}
        }
      }
    }
  }catch(_){}

  // Kênh 2 (CHỈ chạy dự phòng khi Kênh 1 thất bại — không bao giờ làm chậm 3–8 giây vô ích!)
  if(!gvizOk){
    try{
      const sUrl=getActiveSheetsUrl();
      if(sUrl){
        const sep=sUrl.includes("?")?"&":"?";
        const ctrl=typeof AbortController!=="undefined"?new AbortController():null;
        const tid=ctrl?setTimeout(()=>ctrl.abort(),4500):null;
        const r=await fetch(`${sUrl}${sep}action=getAccounts&t=${Date.now()}`,{cache:"no-store",signal:ctrl?ctrl.signal:undefined});
        if(tid)clearTimeout(tid);
        if(r.ok){
          const txt=await r.text();
          if(txt&&txt.trim().startsWith("{")){
            const data=JSON.parse(txt);
            if(data&&data.ok&&Array.isArray(data.accounts)){
              data.accounts.forEach(a=>{if(a&&a.email)found.push(a);});
            }
          }
        }
      }
    }catch(_){}
  }
  return found;
}

async function bootstrapGovFromRepo(opts){
  const forceRefresh=Boolean(opts&&opts.forceRefresh);
  try{
    const local=loadGovState();
    const [remote,sheetsAccounts]=await Promise.all([
      fetchRemoteGovJson(),
      pullPendingAccountsFromSheets(forceRefresh)
    ]);
    if(!remote&&(!sheetsAccounts||!sheetsAccounts.length))return local;

    const delMap=mergeOverrides(remote&&remote.deletedAccountEmails,local.deletedAccountEmails);
    (Array.isArray(sheetsAccounts)?sheetsAccounts:[]).forEach(item=>{
      if(item&&item._deleted&&item.email){
        const k=normEmail(item.email);
        if(!delMap[k]||Number(item.updatedTs||0)>Number(delMap[k].updatedTs||0)){
          delMap[k]={updatedTs:Number(item.updatedTs)||Date.now()};
        }
      }
    });

    const accMap=new Map();
    let newCloudCount=0;
    const localEmailSet=new Set((local.accounts||[]).map(a=>a&&normEmail(a.email)).filter(Boolean));

    const ingest=(arr,isCloud)=>{
      (Array.isArray(arr)?arr:[]).forEach(a=>{
        if(!a||a._deleted||!a.email)return;
        const k=normEmail(a.email);
        const delRec=delMap[k];
        if(delRec&&Number(delRec.updatedTs||0)>=Number(a.updatedTs||0))return;
        const prev=accMap.get(k);
        if(!prev||Number(a.updatedTs||0)>=Number(prev.updatedTs||0)){
          accMap.set(k,{...(prev||{}),...a,email:k});
          if(isCloud&&!localEmailSet.has(k))newCloudCount++;
        }
      });
    };
    if(remote&&Array.isArray(remote.accounts))ingest(remote.accounts,false);
    ingest(local.accounts,false);
    ingest(sheetsAccounts,true);

    const useRemoteCfg=Boolean(remote&&String(remote.updatedAt||"")>String(local.updatedAt||""));
    const merged={
      version:"95.0-pro-cloud",
      updatedAt:useRemoteCfg?(remote.updatedAt||local.updatedAt):local.updatedAt,
      sharedScope:useRemoteCfg?{...local.sharedScope,...(remote.sharedScope||{})}:local.sharedScope,
      teacherLimits:useRemoteCfg?{...local.teacherLimits,...(remote.teacherLimits||{})}:local.teacherLimits,
      examVisibilityOverrides:mergeOverrides(remote&&remote.examVisibilityOverrides,local.examVisibilityOverrides),
      deletedAccountEmails:delMap,
      accounts:[...accMap.values()].sort((a,b)=>Number(b.updatedTs||0)-Number(a.updatedTs||0))
    };
    const saved=saveGovState(merged);

    // Nếu Admin đang mở và phát hiện tài khoản mới từ điện thoại HS qua Google Sheets -> tự lưu GitHub nếu có Token!
    if(newCloudCount>0&&global.currentUser&&global.currentUser.role==="admin"){
      try{
        const cfg=JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}");
        if(cfg&&cfg.token){pushGovToGitHub(true).catch(()=>{});}
      }catch(_){}
    }
    return saved;
  }catch(_){return loadGovState();}
}

async function pushGovToGitHub(silent){
  try{
    const cfg=JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}");
    const repo=String(cfg.repo||"TinhHoa2026/on-tap-toan-an-phu").trim();
    const token=String(cfg.token||"").trim();
    if(!token){
      if(!silent)alert("⚠️ Chưa lưu GitHub Token. Thầy lưu Token trong mục 🚀 Cập nhật / Phát hành để đồng bộ Tài khoản, Khóa riêng & Cấu hình đa máy.");
      return{ok:false,noToken:true};
    }
    const st=loadGovState();
    const apiUrl=`https://api.github.com/repos/${repo}/contents/data/accounts_governance.json`;
    let sha=undefined;
    const g=await fetch(apiUrl,{headers:{"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json"}});
    if(g.ok){const ex=await g.json();sha=ex.sha;}
    const contentB64=typeof global.utf8ToBase64==="function"
      ?global.utf8ToBase64(JSON.stringify(st,null,2)+"\n")
      :btoa(unescape(encodeURIComponent(JSON.stringify(st,null,2)+"\n")));
    const p=await fetch(apiUrl,{
      method:"PUT",
      headers:{"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json","Content-Type":"application/json"},
      body:JSON.stringify({message:"chore(gov): sync V95 accounts, student Gmail registrations & governance",content:contentB64,sha})
    });
    if(!silent)alert(p.ok?"✅ Đã đồng bộ Tài khoản Email ("+st.accounts.length+" TK), Trạng thái Khóa đề & Giới hạn GV lên GitHub!":"⚠️ Chưa thể đồng bộ lên GitHub (HTTP "+p.status+").");
    return{ok:p.ok};
  }catch(err){
    if(!silent)alert("❌ Lỗi đồng bộ quản trị: "+err.message);
    return{ok:false,error:err.message};
  }
}

function setExamVisibilityOverride(examId,visibility,ownerId){
  if(!examId)return null;
  const st=loadGovState();
  if(!st.examVisibilityOverrides||typeof st.examVisibilityOverrides!=="object")st.examVisibilityOverrides={};
  const entry={
    visibility:visibility==="private"?"private":"shared",
    ownerId:ownerId||"admin",
    updatedTs:Date.now()
  };
  st.examVisibilityOverrides[String(examId)]=entry;
  saveGovState(st);
  pushGovToGitHub(true).catch(()=>{});
  return entry;
}

function findAccountByEmail(email){
  const k=normEmail(email);
  if(!k)return null;
  return loadGovState().accounts.find(a=>a&&normEmail(a.email)===k)||null;
}

function findStudentAccountByRoster(cls,fullName){
  const c=normCls(cls);
  const n=normName(fullName);
  if(!c||!n)return null;
  return loadGovState().accounts.find(a=>a&&a.role==="student"&&normCls(a.cls)===c&&normName(a.fullName)===n)||null;
}

function upsertAccountRecord(rec){
  const st=loadGovState();
  const k=normEmail(rec.email);
  if(!k)return null;
  if(st.deletedAccountEmails&&st.deletedAccountEmails[k])delete st.deletedAccountEmails[k];
  const idx=st.accounts.findIndex(a=>a&&normEmail(a.email)===k);
  const prev=idx>=0?st.accounts[idx]:null;
  const now=Date.now();
  const nextPassHash=rec.passHash||(rec.rawPassword?hashPasswordSync(rec.rawPassword,k):(prev&&prev.passHash)||"");
  const clean={
    id:(prev&&prev.id)||("ACC_"+now.toString(36)),
    email:k,
    role:rec.role||(prev&&prev.role)||"student",
    fullName:String(rec.fullName||(prev&&prev.fullName)||"").trim(),
    cls:normCls(rec.cls||(prev&&prev.cls)||""),
    phone:String(rec.phone!==undefined?rec.phone:(prev&&prev.phone)||"").trim(),
    note:String(rec.note!==undefined?rec.note:(prev&&prev.note)||"").trim(),
    status:rec.status||(prev&&prev.status)||"approved",
    adminNote:String(rec.adminNote!==undefined?rec.adminNote:(prev&&prev.adminNote)||"").trim(),
    passHash:nextPassHash,
    customLimits:rec.customLimits!==undefined?rec.customLimits:(prev&&prev.customLimits)||null,
    createdAt:(prev&&prev.createdAt)||new Date().toLocaleString("vi-VN"),
    updatedTs:now
  };
  if(idx>=0)st.accounts[idx]={...prev,...clean};
  else st.accounts.unshift(clean);
  saveGovState(st);
  postAccountToCloudSheetsV95(clean);
  pushGovToGitHub(true).catch(()=>{});
  return clean;
}

function getCurrentOwnerId(){
  const u=global.currentUser||{};
  if(u.role==="admin")return"admin";
  if(u.email&&String(u.email).includes("@"))return normEmail(u.email);
  const nm=String(u.name||"gv").trim().toLowerCase().replace(/\s+/g,"_");
  return`${u.role||"teacher"}:${nm}`;
}

function getEffectiveTeacherLimits(ownerId){
  const st=loadGovState();
  const base={...st.teacherLimits};
  const emailKey=normEmail(ownerId||((global.currentUser&&global.currentUser.email)||""));
  if(emailKey){
    const acc=st.accounts.find(a=>a&&normEmail(a.email)===emailKey);
    if(acc&&acc.customLimits&&typeof acc.customLimits==="object"){
      if(isFinite(Number(acc.customLimits.maxAiExamsPerDay)))base.maxAiExamsPerDay=Number(acc.customLimits.maxAiExamsPerDay);
      if(isFinite(Number(acc.customLimits.maxAiEditsPerDay)))base.maxAiEditsPerDay=Number(acc.customLimits.maxAiEditsPerDay);
      if(isFinite(Number(acc.customLimits.maxPrivateStorageKB)))base.maxPrivateStorageKB=Number(acc.customLimits.maxPrivateStorageKB);
    }
  }
  return base;
}

function getTeacherUsageToday(ownerId){
  const oid=ownerId||getCurrentOwnerId();
  const day=todayIso();
  try{
    const all=JSON.parse(localStorage.getItem(QUOTA_KEY)||"{}");
    const rec=all[oid];
    if(rec&&rec.day===day)return rec;
  }catch(_){}
  return{day,aiExams:0,aiEdits:0};
}

function recordTeacherUsage(actionType,amount){
  const u=global.currentUser||{};
  if(u.role!=="teacher")return;
  const oid=getCurrentOwnerId();
  const day=todayIso();
  let all={};
  try{all=JSON.parse(localStorage.getItem(QUOTA_KEY)||"{}");}catch(_){}
  const rec=(all[oid]&&all[oid].day===day)?all[oid]:{day,aiExams:0,aiEdits:0};
  const inc=Math.max(1,Number(amount)||1);
  if(actionType==="ai_exam")rec.aiExams+=inc;
  if(actionType==="ai_edit")rec.aiEdits+=inc;
  all[oid]=rec;
  try{localStorage.setItem(QUOTA_KEY,JSON.stringify(all));}catch(_){}
}

function estimateTeacherPrivateKB(ownerId){
  const oid=ownerId||getCurrentOwnerId();
  let bytes=0;
  try{
    const localEx=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_MATRIX_EXAMS",[]):[];
    const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
    (Array.isArray(localEx)?localEx:[]).forEach(ex=>{
      if(!ex)return;
      if(ex.ownerId===oid){
        bytes+=JSON.stringify(ex).length;
        if(pools&&pools[ex.id])bytes+=JSON.stringify(pools[ex.id]).length;
      }
    });
  }catch(_){}
  return Math.round(bytes/1024);
}

function checkTeacherQuota(actionType,extraCountOrKB){
  const u=global.currentUser||{};
  if(u.role!=="teacher")return{ok:true};
  const oid=getCurrentOwnerId();
  const lim=getEffectiveTeacherLimits(oid);
  const used=getTeacherUsageToday(oid);
  if(actionType==="ai_exam"){
    const need=Math.max(1,Number(extraCountOrKB)||1);
    if(used.aiExams+need>lim.maxAiExamsPerDay){
      return{ok:false,reason:`⛔ Đã chạm hạn mức an toàn hôm nay: tối đa ${lim.maxAiExamsPerDay} đề AI/ngày (thầy/cô đã tạo ${used.aiExams}/${lim.maxAiExamsPerDay} đề).\nLiên hệ Admin trong mục 🛡️ Quản trị để tăng hạn mức nếu cần.`};
    }
  }
  if(actionType==="ai_edit"){
    const need=Math.max(1,Number(extraCountOrKB)||1);
    if(used.aiEdits+need>lim.maxAiEditsPerDay){
      return{ok:false,reason:`⛔ Đã chạm hạn mức an toàn hôm nay: tối đa ${lim.maxAiEditsPerDay} lượt Sửa/Thay câu AI/ngày (đã dùng ${used.aiEdits}/${lim.maxAiEditsPerDay}).\nLiên hệ Admin để mở rộng thêm lượt nếu cần.`};
    }
  }
  if(actionType==="storage"){
    const curKB=estimateTeacherPrivateKB(oid);
    const addKB=Math.max(0,Number(extraCountOrKB)||0);
    if(curKB+addKB>lim.maxPrivateStorageKB){
      return{ok:false,reason:`⛔ Kho phòng riêng của giáo viên đang chiếm ${curKB} KB / giới hạn ${lim.maxPrivateStorageKB} KB (chặn để tránh nặng web).\nThầy/cô hãy xóa bớt đề nháp cũ hoặc liên hệ Admin tăng dung lượng kho riêng.`};
    }
  }
  return{ok:true,limits:lim,used};
}

async function syncCloudAccountsNowV95(showToast){
  const t0=Date.now();
  const btn=document.getElementById("gov-btn-fast-sync-mail");
  const oldTxt=btn?btn.textContent:"";
  if(btn){btn.disabled=true;btn.textContent="⏳ Đang quét nhanh...";}
  try{
    const beforeSet=new Set((loadGovState().accounts||[]).map(a=>a&&normEmail(a.email)).filter(Boolean));
    const st=await bootstrapGovFromRepo({forceRefresh:Boolean(showToast)});
    renderAdminAccountsTable();
    const afterAccs=st.accounts||[];
    const afterCnt=afterAccs.length;
    const newlyAdded=afterAccs.filter(a=>a&&a.email&&!beforeSet.has(normEmail(a.email))).length;
    const cloudCnt=afterAccs.filter(a=>a&&a._fromCloudSheets).length;
    const stuCnt=afterAccs.filter(a=>a&&a.role==="student").length;
    const gvCnt=afterAccs.filter(a=>a&&a.role==="teacher").length;
    const sec=((Date.now()-t0)/1000).toFixed(2).replace(".",",");
    if(showToast){
      alert(`✅ ĐỒNG BỘ TÀI KHOẢN EMAIL SIÊU TỐC HOÀN TẤT (${sec} giây)!\n• Tổng tài khoản hiện có: ${afterCnt} (${stuCnt} Học sinh • ${gvCnt} Giáo viên)\n• Trong đó từ Điện thoại/Cloud: ${cloudCnt} tài khoản\n• Mới tải thêm ngay lượt bấm này: +${newlyAdded} tài khoản${newlyAdded===0?" (các TK mới đã được tự động đồng bộ nền trước đó)":""}.`);
    }
    return st;
  }finally{
    if(btn){btn.disabled=false;btn.textContent=oldTxt||"⚡ Quét nhanh Email từ Điện thoại HS (Google Sheets)";}
  }
}

function renderAdminAccountsTable(){
  const host=document.getElementById("adm-accounts-table-wrap");
  const badge=document.getElementById("adm-accounts-badge");
  if(!host)return;
  const st=loadGovState();
  const roleF=document.getElementById("adm-acc-role-filter")?.value||"ALL";
  const statusF=document.getElementById("adm-acc-status-filter")?.value||"ALL";
  const kw=(document.getElementById("adm-acc-search")?.value||"").trim().toLowerCase();
  const stuCnt=st.accounts.filter(a=>a&&a.role==="student").length;
  const gvCnt=st.accounts.filter(a=>a&&a.role==="teacher").length;
  const pendingCnt=st.accounts.filter(a=>a&&(a.status==="pending"||a.status==="need_info")).length;
  if(badge)badge.textContent=`${st.accounts.length} TK (${stuCnt} HS · ${gvCnt} GV)${pendingCnt?` • ${pendingCnt} cần duyệt`:""}`;

  const syncBar=`<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:8px 11px;margin-bottom:10px;border-radius:8px;background:#ecfdf5;border:1px solid #6ee7b7;font-size:0.81rem;color:#065f46;">
    <div>📱 <b>Đồng bộ đăng ký Email từ Điện thoại Học sinh &amp; Giáo viên:</b> Đang ghi nhận <b>${stuCnt} Học sinh</b> &amp; <b>${gvCnt} Giáo viên</b>.</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;">
      <button type="button" id="gov-btn-fast-sync-mail" class="btn btn-success btn-xs" onclick="window.OTAP_GOV_V40.syncCloudAccountsNow(true)">⚡ Quét nhanh Email từ Điện thoại HS (Google Sheets)</button>
    </div>
  </div>`;

  const filtered=st.accounts.filter(a=>{
    if(!a)return false;
    if(roleF!=="ALL"&&a.role!==roleF)return false;
    if(statusF!=="ALL"&&a.status!==statusF)return false;
    if(kw&&!`${a.email} ${a.fullName} ${a.cls} ${a.phone} ${a.note}`.toLowerCase().includes(kw))return false;
    return true;
  });
  if(!filtered.length){
    host.innerHTML=syncBar+`<div style="padding:12px;color:#64748b;font-size:0.84rem;text-align:center;">Chưa có tài khoản Email nào khớp bộ lọc. Bấm nút <b>🔄 Quét Email mới từ Điện thoại HS</b> phía trên để tải danh sách học sinh vừa đăng ký trên điện thoại (hoặc bấm <b>➕ Thêm / Duyệt nhanh</b>).</div>`;
    return;
  }
  const stMap={
    approved:`<span style="color:#059669;font-weight:700;">✅ Đã duyệt</span>`,
    pending:`<span style="color:#d97706;font-weight:700;">⏳ Chờ duyệt</span>`,
    need_info:`<span style="color:#7c3aed;font-weight:700;">📝 Cần bổ sung</span>`,
    locked:`<span style="color:#dc2626;font-weight:700;">🔒 Đã khóa</span>`
  };
  host.innerHTML=syncBar+`<div style="overflow-x:auto;"><table class="matrix-table" style="min-width:760px;margin:0;font-size:0.81rem;"><thead><tr><th>Email &amp; Họ tên</th><th>Vai trò / Lớp</th><th>Thông tin &amp; Mật khẩu</th><th>Trạng thái</th><th>Thao tác quản trị</th></tr></thead><tbody>${filtered.map(a=>{
    const em=escH(a.email);
    const pwBadge=a.passHash?`<span style="color:#047857;font-size:0.74rem;font-weight:700;">🔑 Đã đặt MK riêng</span>`:`<span style="color:#b45309;font-size:0.74rem;font-weight:700;">⚠️ Chưa đặt MK</span>`;
    const cloudTag=a._fromCloudSheets?` <span style="background:#dbeafe;color:#1d4ed8;padding:1px 6px;border-radius:999px;font-size:0.69rem;font-weight:800;">📱 ĐT/Cloud</span>`:"";
    const roomBadge=a.role==="teacher"?`<div style="font-size:0.73rem;color:#6d28d9;">🏠 Phòng riêng: <code>${em}</code></div>`:"";
    const limTxt=(a.role==="teacher"&&a.customLimits)?`<div style="font-size:0.74rem;color:#0369a1;">🎚️ Riêng: ${a.customLimits.maxAiExamsPerDay??"MĐ"} đề • ${a.customLimits.maxAiEditsPerDay??"MĐ"} sửa • ${a.customLimits.maxPrivateStorageKB??"MĐ"} KB</div>`:"";
    return`<tr>
      <td class="left"><b>${escH(a.fullName||"(Chưa rõ)")}</b>${cloudTag}<br><code style="font-size:0.76rem;">${em}</code>${roomBadge}</td>
      <td>${a.role==="teacher"?"🧑‍🏫 Giáo viên":(a.role==="admin"?"🛡️ Admin":"🎓 Học sinh")}${a.cls?`<br><b>${escH(a.cls)}</b>`:""}</td>
      <td class="left">${pwBadge}<br>${a.phone?`📞 ${escH(a.phone)}<br>`:""}${a.note?`💬 ${escH(a.note)}<br>`:""}${a.adminNote?`<span style="color:#7c3aed;font-weight:700;">📌 Admin nhắc: ${escH(a.adminNote)}</span>`:""}${limTxt}</td>
      <td>${stMap[a.status]||escH(a.status)}<br><small style="color:#64748b;">${escH(a.createdAt||"")}</small></td>
      <td><div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:center;">
        ${a.status!=="approved"?`<button type="button" class="btn btn-success btn-xs" onclick="otapGovAccountAction('${em}','approve')">✅ Duyệt</button>`:""}
        <button type="button" class="btn btn-outline btn-xs" style="border-color:#0f766e;color:#0f766e;" onclick="otapGovAccountAction('${em}','reset_pw')">🔑 Đổi MK</button>
        <button type="button" class="btn btn-outline btn-xs" style="border-color:#7c3aed;color:#5b21b6;" onclick="otapGovAccountAction('${em}','need_info')">📝 Bổ sung</button>
        <button type="button" class="btn btn-ghost btn-xs" onclick="otapGovAccountAction('${em}','${a.status==="locked"?"unlock":"lock"}')">${a.status==="locked"?"🔓 Mở":"🔒 Khóa"}</button>
        ${a.role==="teacher"?`<button type="button" class="btn btn-outline btn-xs" style="border-color:#0284c7;color:#0369a1;" onclick="otapGovAccountAction('${em}','quota')">🎚️ Hạn mức</button>`:""}
        <button type="button" class="btn btn-danger btn-xs" onclick="otapGovAccountAction('${em}','delete')">🗑️</button>
      </div></td>
    </tr>`;
  }).join("")}</tbody></table></div>`;
}

function quickAddAccountByAdmin(){
  const rawEmail=prompt("1) Nhập địa chỉ Email (Gmail) cần thêm & duyệt ngay:");
  if(rawEmail===null)return;
  const email=normEmail(rawEmail);
  if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){alert("Email không hợp lệ.");return;}
  const roleAns=prompt("2) Vai trò tài khoản (nhập 'gv' cho Giáo viên, hoặc 'hs' cho Học sinh):","hs");
  if(roleAns===null)return;
  const role=/^gv|teach/i.test(roleAns.trim())?"teacher":"student";
  const fullName=prompt(`3) Họ và tên hiển thị (${role==="teacher"?"Giáo viên":"Học sinh"}):`,"");
  if(fullName===null||!fullName.trim())return;
  const cls=role==="student"?(prompt("4) Lớp của học sinh (VD: 12A1):","")||"").trim().toUpperCase():"Tổ Toán";
  const minLen=role==="teacher"?6:4;
  const rawPw=prompt(`5) Đặt mật khẩu đăng nhập riêng (tối thiểu ${minLen} ký tự, gửi cho người dùng tự nhớ):`,"");
  if(rawPw===null)return;
  if(rawPw.trim().length<minLen){alert(`Mật khẩu phải có ít nhất ${minLen} ký tự.`);return;}
  upsertAccountRecord({
    email,
    role,
    fullName:fullName.trim(),
    cls,
    note:"Admin cấp & duyệt trực tiếp",
    status:"approved",
    adminNote:"",
    rawPassword:rawPw.trim()
  });
  renderAdminAccountsTable();
  alert(`✅ Đã thêm & duyệt ngay ${role==="teacher"?"Giáo viên":"Học sinh"} ${fullName.trim()} (${email})!`);
}

function handleAdminAccountAction(email,action){
  const st=loadGovState();
  const k=normEmail(email);
  const idx=st.accounts.findIndex(a=>a&&normEmail(a.email)===k);
  if(idx<0)return;
  const acc=st.accounts[idx];
  let syncToCloud=true;
  if(action==="approve"){
    acc.status="approved";acc.adminNote="";acc.updatedTs=Date.now();
  }else if(action==="reset_pw"){
    const minLen=acc.role==="teacher"?6:4;
    const newPw=prompt(`Đặt lại mật khẩu mới cho ${acc.fullName} (${acc.email})\n(Tối thiểu ${minLen} ký tự):`,"");
    if(newPw===null)return;
    if(newPw.trim().length<minLen){alert(`Mật khẩu mới phải có ít nhất ${minLen} ký tự.`);return;}
    acc.passHash=hashPasswordSync(newPw.trim(),acc.email);
    acc.updatedTs=Date.now();
    alert(`✅ Đã cập nhật mật khẩu mới cho ${acc.email}. Hãy báo người dùng ghi nhớ mật khẩu này.`);
  }else if(action==="need_info"){
    const msg=prompt(`Nhập yêu cầu bổ sung thông tin gửi tới ${acc.fullName} (${acc.email}):`,acc.adminNote||"Vui lòng bổ sung SĐT liên hệ / xác minh đúng họ tên lớp hoặc tổ chuyên môn.");
    if(msg===null)return;
    acc.status="need_info";acc.adminNote=msg.trim();acc.updatedTs=Date.now();
  }else if(action==="lock"){
    if(!confirm(`Khóa tài khoản ${acc.email}?`))return;
    acc.status="locked";acc.updatedTs=Date.now();
  }else if(action==="unlock"){
    acc.status="approved";acc.updatedTs=Date.now();
  }else if(action==="quota"){
    const cur=getEffectiveTeacherLimits(acc.email);
    const exStr=prompt(`Hạn mức riêng cho GV ${acc.fullName} (${acc.email}):\n1) Số đề AI tối đa/ngày:`,String(cur.maxAiExamsPerDay));
    if(exStr===null)return;
    const edStr=prompt(`2) Lượt Sửa/Thay câu AI tối đa/ngày:`,String(cur.maxAiEditsPerDay));
    if(edStr===null)return;
    const kbStr=prompt(`3) Dung lượng kho riêng tối đa (KB):`,String(cur.maxPrivateStorageKB));
    if(kbStr===null)return;
    acc.customLimits={
      maxAiExamsPerDay:Math.max(0,parseInt(exStr,10)||cur.maxAiExamsPerDay),
      maxAiEditsPerDay:Math.max(0,parseInt(edStr,10)||cur.maxAiEditsPerDay),
      maxPrivateStorageKB:Math.max(100,parseInt(kbStr,10)||cur.maxPrivateStorageKB)
    };
    acc.updatedTs=Date.now();
  }else if(action==="delete"){
    if(!confirm(`Xóa vĩnh viễn tài khoản ${acc.fullName} (${acc.email}) khỏi hệ thống?`))return;
    const delTs=Date.now();
    st.deletedAccountEmails=st.deletedAccountEmails||{};
    st.deletedAccountEmails[k]={updatedTs:delTs};
    st.accounts.splice(idx,1);
    syncToCloud=false;
    try{
      const sUrl=getActiveSheetsUrl();
      if(sUrl){
        fetch(sUrl,{
          method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},
          body:JSON.stringify({name:"[OTAP_ACC]",cls:"DEL",exam:"__OTAP_ACC_V95__",score:0,detail:JSON.stringify({em:k,_deleted:true,ts:delTs})})
        }).catch(()=>{});
      }
    }catch(_){}
  }
  saveGovState(st);
  if(syncToCloud)postAccountToCloudSheetsV95(acc);
  renderAdminAccountsTable();
  pushGovToGitHub(true).catch(()=>{});
}

function hydrateAdminGovernanceControls(){
  const st=loadGovState();
  const s=st.sharedScope,l=st.teacherLimits;
  const setChk=(id,val)=>{const el=document.getElementById(id);if(el)el.checked=Boolean(val);};
  const setVal=(id,val)=>{const el=document.getElementById(id);if(el)el.value=val;};
  setChk("gov-share-g10",(s.grades||[]).includes("10"));
  setChk("gov-share-g11",(s.grades||[]).includes("11"));
  setChk("gov-share-g12",(s.grades||[]).includes("12"));
  setChk("gov-share-lectures",s.lectures!==false);
  setChk("gov-share-bank",s.bank!==false);
  setChk("gov-share-exams",s.exams!==false);
  setChk("gov-share-aipatterns",s.aiPatterns!==false);
  setVal("gov-lim-ai-exams",l.maxAiExamsPerDay);
  setVal("gov-lim-ai-edits",l.maxAiEditsPerDay);
  setVal("gov-lim-storage-kb",l.maxPrivateStorageKB);
  setVal("gov-lim-img-kb",l.maxImageSizeKB);
  setVal("gov-lim-default-vis",l.defaultTeacherVisibility||"private");
  setChk("gov-lim-block-sys",l.blockSystemFilePush!==false);
  setChk("gov-lim-require-stu-email",Boolean(l.requireStudentEmailGlobal));
  renderAdminAccountsTable();
  // Tự động đồng bộ tài khoản mới từ điện thoại HS trong nền mỗi khi Admin mở bảng quản trị
  bootstrapGovFromRepo().then(()=>renderAdminAccountsTable()).catch(()=>{});
}

function saveAdminGovernanceControls(){
  const st=loadGovState();
  const grades=[];
  if(document.getElementById("gov-share-g10")?.checked)grades.push("10");
  if(document.getElementById("gov-share-g11")?.checked)grades.push("11");
  if(document.getElementById("gov-share-g12")?.checked)grades.push("12");
  st.sharedScope={
    grades:grades.length?grades:["10","11","12"],
    lectures:Boolean(document.getElementById("gov-share-lectures")?.checked),
    bank:Boolean(document.getElementById("gov-share-bank")?.checked),
    exams:Boolean(document.getElementById("gov-share-exams")?.checked),
    aiPatterns:Boolean(document.getElementById("gov-share-aipatterns")?.checked)
  };
  const exVal=parseInt(document.getElementById("gov-lim-ai-exams")?.value,10);
  const edVal=parseInt(document.getElementById("gov-lim-ai-edits")?.value,10);
  const kbVal=parseInt(document.getElementById("gov-lim-storage-kb")?.value,10);
  const imVal=parseInt(document.getElementById("gov-lim-img-kb")?.value,10);
  st.teacherLimits={
    maxAiExamsPerDay:Math.max(0,Math.min(500,isNaN(exVal)?5:exVal)),
    maxAiEditsPerDay:Math.max(0,Math.min(1000,isNaN(edVal)?15:edVal)),
    maxPrivateStorageKB:Math.max(100,Math.min(100000,isNaN(kbVal)?1500:kbVal)),
    maxImageSizeKB:Math.max(20,Math.min(2000,isNaN(imVal)?120:imVal)),
    defaultTeacherVisibility:document.getElementById("gov-lim-default-vis")?.value==="shared"?"shared":"private",
    blockSystemFilePush:Boolean(document.getElementById("gov-lim-block-sys")?.checked),
    requireStudentEmailGlobal:Boolean(document.getElementById("gov-lim-require-stu-email")?.checked)
  };
  saveGovState(st);
  pushGovToGitHub(true).catch(()=>{});
  const msgEl=document.getElementById("gov-save-msg");
  if(msgEl){
    msgEl.style.color="#059669";
    msgEl.textContent=`✅ Đã lưu! Giới hạn GV: ${st.teacherLimits.maxAiExamsPerDay} đề AI/ngày • ${st.teacherLimits.maxAiEditsPerDay} Sửa/ngày • ${st.teacherLimits.maxPrivateStorageKB} KB • Phòng riêng GV • Xác thực Email toàn trang: ${st.teacherLimits.requireStudentEmailGlobal?"BẬT":"TẮT (chọn theo từng phòng thi)"}.`;
  }
}

function resetAdminGovernanceDefaults(){
  const st=loadGovState();
  const def=defaultGovState();
  st.sharedScope=def.sharedScope;
  st.teacherLimits=def.teacherLimits;
  saveGovState(st);
  hydrateAdminGovernanceControls();
  const msgEl=document.getElementById("gov-save-msg");
  if(msgEl){msgEl.style.color="#0369a1";msgEl.textContent="↩ Đã khôi phục mặc định (5 đề AI/ngày • 15 Sửa/ngày • 1.500 KB • Phòng riêng GV • Xác thực Email toàn trang: TẮT).";}
}

global.OTAP_GOV_V40={
  version:"96.0-pro-fast-cloud",
  fetchSystemRowsFastViaGviz:fetchSystemRowsFastViaGvizV96,
  defaultGovState,
  loadGovState,
  saveGovState,
  bootstrapGovFromRepo,
  pushGovToGitHub,
  postAccountToCloudSheetsV95,
  parseAccountFromSheetRowV95,
  syncCloudAccountsNow:syncCloudAccountsNowV95,
  setExamVisibilityOverride,
  hashPasswordSync,
  verifyAccountPassword,
  maskEmailDisplay,
  findAccountByEmail,
  findStudentAccountByRoster,
  upsertAccountRecord,
  quickAddAccountByAdmin,
  getCurrentOwnerId,
  getEffectiveTeacherLimits,
  getTeacherUsageToday,
  recordTeacherUsage,
  estimateTeacherPrivateKB,
  checkTeacherQuota,
  renderAdminAccountsTable,
  handleAdminAccountAction,
  hydrateAdminGovernanceControls,
  saveAdminGovernanceControls,
  resetAdminGovernanceDefaults
};
})(window);;

/* === MODULE: v56_skkn_teacher_accounts.js === */
(function(global){
"use strict";

/* =========================================================================
   V57 — 10 TÀI KHOẢN GIÁO VIÊN THỰC NGHIỆM / CHẤM ĐIỂM SKKN (GV1 -> GV10)
   - Mỗi tài khoản có mật khẩu riêng & không gian phòng riêng độc lập.
   - KHÔNG điền sẵn mật khẩu mặc định lúc đăng nhập, KHÔNG lộ mật khẩu khi báo lỗi.
   - Riêng Admin có nút xem & sao chép nhanh danh sách 10 tài khoản trong mục Quản trị.
   ========================================================================= */

const SKKN_TEACHER_ACCOUNTS=[
  {code:"GV1", label:"Giáo viên thực nghiệm 01 (GV1)", email:"gv1@skkn.anphu.edu.vn",  pass:"SKKN@2026#01"},
  {code:"GV2", label:"Giáo viên thực nghiệm 02 (GV2)", email:"gv2@skkn.anphu.edu.vn",  pass:"SKKN@2026#02"},
  {code:"GV3", label:"Giáo viên thực nghiệm 03 (GV3)", email:"gv3@skkn.anphu.edu.vn",  pass:"SKKN@2026#03"},
  {code:"GV4", label:"Giáo viên thực nghiệm 04 (GV4)", email:"gv4@skkn.anphu.edu.vn",  pass:"SKKN@2026#04"},
  {code:"GV5", label:"Giáo viên thực nghiệm 05 (GV5)", email:"gv5@skkn.anphu.edu.vn",  pass:"SKKN@2026#05"},
  {code:"GV6", label:"Giáo viên thực nghiệm 06 (GV6)", email:"gv6@skkn.anphu.edu.vn",  pass:"SKKN@2026#06"},
  {code:"GV7", label:"Giáo viên thực nghiệm 07 (GV7)", email:"gv7@skkn.anphu.edu.vn",  pass:"SKKN@2026#07"},
  {code:"GV8", label:"Giáo viên thực nghiệm 08 (GV8)", email:"gv8@skkn.anphu.edu.vn",  pass:"SKKN@2026#08"},
  {code:"GV9", label:"Giáo viên thực nghiệm 09 (GV9)", email:"gv9@skkn.anphu.edu.vn",  pass:"SKKN@2026#09"},
  {code:"GV10",label:"Giáo viên thực nghiệm 10 (GV10)",email:"gv10@skkn.anphu.edu.vn", pass:"SKKN@2026#10"}
];

function findSkknAccountByInput(rawUser){
  const clean=String(rawUser||"").trim().toUpperCase().replace(/\s+/g,"");
  if(!clean)return null;
  return SKKN_TEACHER_ACCOUNTS.find(function(acc){
    return acc.code===clean||acc.email.toUpperCase()===clean;
  })||null;
}

function clearDefaultTeacherLoginInputsV57(){
  const nameInp=document.getElementById("teacher-name-input");
  const pwInp=document.getElementById("teacher-pass-input");
  if(nameInp){
    if(nameInp.value==="Giáo viên Tổ Toán")nameInp.value="";
    nameInp.placeholder="Nhập mã tài khoản (GV1..GV10) hoặc Họ tên...";
    nameInp.setAttribute("autocomplete","off");
  }
  if(pwInp){
    pwInp.value="";
    pwInp.placeholder="Nhập mật khẩu giáo viên...";
    pwInp.setAttribute("autocomplete","new-password");
  }
}

function installSkknTeacherLoginV57(){
  // 1. Không tự động điền mật khẩu giáo viên từ localStorage lúc mở trang
  if(typeof global.loadSavedPasswordsOnInit==="function"&&!global.loadSavedPasswordsOnInit._v57Wrapped){
    const origLoadPw=global.loadSavedPasswordsOnInit;
    const wrappedLoadPw=function(){
      origLoadPw.apply(this,arguments);
      const pwInp=document.getElementById("teacher-pass-input");
      if(pwInp)pwInp.value="";
    };
    wrappedLoadPw._v57Wrapped=true;
    global.loadSavedPasswordsOnInit=wrappedLoadPw;
  }

  // 2. Wrap enterStaffPortal để hỗ trợ xác thực GV1..GV10 và không lộ mật khẩu mặc định
  if(typeof global.enterStaffPortal==="function"&&!global.enterStaffPortal._v57Wrapped){
    const origEnter=global.enterStaffPortal;
    const wrappedEnter=function(role){
      if(role!=="teacher"){
        return origEnter.apply(this,arguments);
      }
      try{
        const rawUser=(document.getElementById("teacher-name-input")&&document.getElementById("teacher-name-input").value||"").trim();
        const rawPass=(document.getElementById("teacher-pass-input")&&document.getElementById("teacher-pass-input").value||"").trim();
        if(!rawUser||!rawPass){
          if(typeof global.showLoginInlineMessage==="function"){
            global.showLoginInlineMessage("⚠️ Vui lòng nhập đầy đủ Tên tài khoản (VD: GV1..GV10) và Mật khẩu giáo viên.",false);
          }
          return;
        }

        const skknAcc=findSkknAccountByInput(rawUser);
        if(skknAcc){
          if(rawPass!==skknAcc.pass){
            if(typeof global.showLoginInlineMessage==="function"){
              global.showLoginInlineMessage("❌ Mật khẩu tài khoản "+skknAcc.code+" không chính xác. Vui lòng kiểm tra lại!",false);
            }
            return;
          }
          // Đăng nhập thành công tài khoản thực nghiệm SKKN với không gian riêng theo email
          if(typeof global.currentUser==="object"&&global.currentUser){
            global.currentUser.name=skknAcc.label;
            global.currentUser.cls="Tổ Toán (SKKN)";
            global.currentUser.grade="10";
            global.currentUser.role="teacher";
            global.currentUser.email=skknAcc.email;
            global.currentUser.accountCode=skknAcc.code;
          }else{
            global.currentUser={name:skknAcc.label,cls:"Tổ Toán (SKKN)",grade:"10",role:"teacher",email:skknAcc.email,accountCode:skknAcc.code};
          }
          const lbl=document.getElementById("portal-user-label");
          if(lbl)lbl.innerText=skknAcc.label;
          // Cách ly ô API Key của GV1..GV10 khỏi khóa Admin trên máy dùng chung
          try{
            const keyInp=document.getElementById("ai-gemini-key");
            const perAccKey=localStorage.getItem("GEMINI_API_KEY_CFG_"+skknAcc.code)||"";
            if(keyInp){
              keyInp.value=perAccKey;
              keyInp.type="password";
            }
          }catch(_){}
          if(typeof global.showLoginInlineMessage==="function")global.showLoginInlineMessage("");
          if(typeof global.applyRolePermissions==="function")global.applyRolePermissions();
          const ls=document.getElementById("login-screen");if(ls)ls.classList.add("hidden");
          const ps=document.getElementById("portal-screen");if(ps)ps.classList.remove("hidden");
          if(typeof global.showRootFolders==="function")global.showRootFolders();
          window.scrollTo(0,0);
          return;
        }

        // Nếu không phải GV1..GV10: kiểm tra mật khẩu GV thông thường nhưng không tiết lộ mật khẩu mặc định khi sai
        const isOk=typeof global.isValidTeacherPassword==="function"?global.isValidTeacherPassword(rawPass):false;
        if(!isOk){
          if(typeof global.showLoginInlineMessage==="function"){
            global.showLoginInlineMessage("❌ Sai tên tài khoản hoặc mật khẩu giáo viên. Vui lòng kiểm tra lại!",false);
          }
          return;
        }
        return origEnter.apply(this,arguments);
      }catch(err){
        if(typeof global.showLoginInlineMessage==="function"){
          global.showLoginInlineMessage("Lỗi đăng nhập giáo viên: "+(err&&err.message?err.message:String(err)),false);
        }
      }
    };
    wrappedEnter._v57Wrapped=true;
    global.enterStaffPortal=wrappedEnter;
  }

  // 3. Khi đăng xuất thì xóa trắng ô mật khẩu giáo viên để không hiện sẵn cho người sau
  if(typeof global.logoutPortal==="function"&&!global.logoutPortal._v57Wrapped){
    const origLogout=global.logoutPortal;
    const wrappedLogout=function(){
      const r=origLogout.apply(this,arguments);
      clearDefaultTeacherLoginInputsV57();
      return r;
    };
    wrappedLogout._v57Wrapped=true;
    global.logoutPortal=wrappedLogout;
  }
}

/* =========================================================================
   4. BẢNG TRA CỨU & SAO CHÉP 10 TÀI KHOẢN GV1–GV10 (CHỈ HIỆN CHO ADMIN)
   ========================================================================= */
function openSkknAccountsModalForAdminV57(){
  if(!global.currentUser||global.currentUser.role!=="admin"){
    alert("Chỉ tài khoản Admin mới được xem danh sách 10 tài khoản thực nghiệm SKKN.");
    return;
  }
  let modal=document.getElementById("v57-skkn-accounts-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v57-skkn-accounts-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1350";
    modal.onclick=function(ev){if(ev.target===modal)modal.classList.add("hidden");};
    const rowsHtml=SKKN_TEACHER_ACCOUNTS.map(function(a,i){
      return "<tr>"
        +"<td style='padding:6px 10px;border:1px solid #cbd5e1;text-align:center;font-weight:700;'>"+(i+1)+"</td>"
        +"<td style='padding:6px 10px;border:1px solid #cbd5e1;font-weight:800;color:#1d4ed8;'>"+a.code+"</td>"
        +"<td style='padding:6px 10px;border:1px solid #cbd5e1;font-family:monospace;font-weight:800;color:#b91c1c;'>"+a.pass+"</td>"
        +"<td style='padding:6px 10px;border:1px solid #cbd5e1;color:#334155;'>"+a.label+"</td>"
      +"</tr>";
    }).join("");
    modal.innerHTML=
      "<div class='modal-box' style='max-width:680px;width:95vw;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;'>"
          +"<h3 style='margin:0;color:#1e3a8a;font-size:1rem;'>📋 10 TÀI KHOẢN GIÁO VIÊN THỰC NGHIỆM / CHẤM SKKN</h3>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v57-skkn-accounts-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
        +"<div style='font-size:0.82rem;color:#475569;margin-bottom:10px;'>Hướng dẫn gửi GV thực nghiệm: Chọn tab <b>Giáo viên</b> → nhập <b>Mã tài khoản</b> (<code>GV1</code>..<code>GV10</code>) vào ô <i>Tên hiển thị / Tài khoản</i> và nhập đúng <b>Mật khẩu</b> tương ứng (mỗi GV có phòng riêng độc lập).</div>"
        +"<div style='overflow-x:auto;'><table style='width:100%;border-collapse:collapse;font-size:0.84rem;'>"
          +"<thead><tr style='background:#eff6ff;color:#1e3a8a;'><th style='padding:7px 10px;border:1px solid #cbd5e1;'>STT</th><th style='padding:7px 10px;border:1px solid #cbd5e1;'>Tài khoản</th><th style='padding:7px 10px;border:1px solid #cbd5e1;'>Mật khẩu</th><th style='padding:7px 10px;border:1px solid #cbd5e1;'>Tên hiển thị</th></tr></thead>"
          +"<tbody>"+rowsHtml+"</tbody>"
        +"</table></div>"
        +"<div style='display:flex;justify-content:flex-end;gap:8px;margin-top:12px;'>"
          +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V57.copyAllAccountsText()'>📋 Sao chép bảng 10 tài khoản gửi Zalo/Word</button>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v57-skkn-accounts-modal').classList.add('hidden')\">Đóng</button>"
        +"</div>"
      +"</div>";
    document.body.appendChild(modal);
  }
  modal.classList.remove("hidden");
}

function copyAllSkknAccountsTextV57(){
  const lines=["DANH SÁCH 10 TÀI KHOẢN GIÁO VIÊN THỰC NGHIỆM / CHẤM ĐIỂM SKKN",
    "Link web: https://tinhhoa2026.github.io/on-tap-toan-an-phu/",
    "Cách vào: Chọn tab Giáo viên → nhập Mã tài khoản và Mật khẩu bên dưới:",
    ""];
  SKKN_TEACHER_ACCOUNTS.forEach(function(a,i){
    lines.push((i+1)+". Tài khoản: "+a.code+"  |  Mật khẩu: "+a.pass);
  });
  const txt=lines.join("\n");
  if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function"){
    navigator.clipboard.writeText(txt).then(function(){
      alert("✅ Đã sao chép danh sách 10 tài khoản GV1–GV10 kèm mật khẩu vào clipboard!");
    },function(){
      prompt("Thầy bấm Ctrl+C để sao chép:",txt);
    });
  }else{
    prompt("Thầy bấm Ctrl+C để sao chép:",txt);
  }
}

function mountAdminSkknButtonV57(){
  const adminPanel=document.getElementById("view-admin-panel");
  if(!adminPanel)return;
  const bar=adminPanel.querySelector(".nav-crumb-bar");
  if(!bar||document.getElementById("v57-btn-skkn-accounts"))return;
  const btn=document.createElement("button");
  btn.id="v57-btn-skkn-accounts";
  btn.type="button";
  btn.className="btn btn-sm";
  btn.style.cssText="background:#0f766e;color:#fff;font-weight:700;";
  btn.textContent="📋 10 TK GV1–GV10 (SKKN)";
  btn.onclick=openSkknAccountsModalForAdminV57;
  bar.appendChild(btn);
}

installSkknTeacherLoginV57();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installSkknTeacherLoginV57();
    clearDefaultTeacherLoginInputsV57();
    mountAdminSkknButtonV57();
  });
}else{
  clearDefaultTeacherLoginInputsV57();
  mountAdminSkknButtonV57();
}

global.OTAP_V57={
  version:"57.0-skkn-teacher-accounts",
  openAccountsModal:openSkknAccountsModalForAdminV57,
  copyAllAccountsText:copyAllSkknAccountsTextV57
};
})(window);;

/* === MODULE: v67_adaptive_mastery_ladder.js === */
(function(global){
"use strict";

/* =========================================================================
   V81 — THÁP NĂNG LỰC 10 CẤP ĐỦ 3 KHỐI (10 – 11 – 12) & 4 CHẾ ĐỘ LUYỆN TẬP
   1. Sửa triệt để lỗi nhận sai Khối (đọc chính xác Toán 10 / 11 / 12 từ
      openGradeFolder & breadcrumb #bc-grade-name thay vì rơi về Khối 12).
   2. Hỗ trợ đủ 4 chế độ trên cùng Tháp Năng Lực 10 Cấp:
      • 📄 Theo Bài học (5 câu/level, đạt ≥ 4/5 lên cấp)
      • 📂 Theo Chương (5 câu/level, đạt ≥ 4/5 lên cấp)
      • 📅 Theo Học kì (HK1 / HK2 — chuẩn 3 dạng thức MCQ + ĐS + TLN,
        tăng dần từ 8 → 10 → 12 → 16 → 22 câu, chấm thang điểm Bộ GD&ĐT)
      • 🎓 Theo Tốt nghiệp THPT (tổng hợp 12 + liên thông 10/11, chuẩn 3
        dạng thức 8 → 12 → 16 → 18 → 22 câu, chấm thang điểm ĐS 10/25/50/100%)
   3. Vòng Vá Lỗ Hổng tự động rút câu cùng bài/dạng khi làm sai + Phiếu Minh chứng.
   ========================================================================= */

let _lastOpenedGradeV81="";
let _activeSession=null;
let _cooldownTimer=null;

const SEMESTER_CHAPTERS={
  "10":{
    hk1:["T10_C1","T10_C2","T10_C3","T10_C4","T10_C5"],
    hk2:["T10_C6","T10_C7","T10_C8","T10_C9"]
  },
  "11":{
    hk1:["T11_C1","T11_C2","T11_C3","T11_C4","T11_C5"],
    hk2:["T11_C6","T11_C7","T11_C8","T11_C9"]
  },
  "12":{
    hk1:["T12_C1","T12_C2","T12_C3"],
    hk2:["T12_C4","T12_C5","T12_C6"]
  }
};

// Công thức 10 Level cho chế độ Theo Bài / Theo Chương (gói 5 câu)
const UNIT_LEVELS=[
  {lv:1, title:"Khởi động nền tảng",  recipe:{NB:5,TH:0,VD:0}, minPass:4},
  {lv:2, title:"Nền tảng vững chắc",  recipe:{NB:4,TH:1,VD:0}, minPass:4},
  {lv:3, title:"Đọc hiểu sơ cấp",     recipe:{NB:3,TH:2,VD:0}, minPass:4},
  {lv:4, title:"Biến đổi cơ bản",     recipe:{NB:2,TH:3,VD:0}, minPass:4},
  {lv:5, title:"Liên kết kiến thức",  recipe:{NB:2,TH:2,VD:1}, minPass:4},
  {lv:6, title:"Xử lý chuẩn xác",     recipe:{NB:1,TH:3,VD:1}, minPass:4},
  {lv:7, title:"Vận dụng ổn định",    recipe:{NB:1,TH:2,VD:2}, minPass:4},
  {lv:8, title:"Vận dụng nâng cao",   recipe:{NB:1,TH:1,VD:3}, minPass:4},
  {lv:9, title:"Làm chủ chuyên đề",   recipe:{NB:2,TH:0,VD:3}, minPass:4},
  {lv:10,title:"Chốt chéo toàn diện", recipe:{NB:0,TH:1,VD:4}, minPass:4}
];

// Công thức 10 Level chuẩn 3 Dạng thức (MCQ + ĐS + TLN) cho Học kì & Tốt nghiệp
const EXAM3P_LEVELS=[
  {lv:1, title:"Khởi động 3 phần",     mcq:{NB:5,TH:1,VD:0}, tf:{NB:1,TH:0,VD:0}, short:{NB:1,TH:0,VD:0}, passScore:7.5, minShort:0},
  {lv:2, title:"Nền tảng 3 phần",      mcq:{NB:4,TH:2,VD:0}, tf:{NB:1,TH:0,VD:0}, short:{NB:0,TH:1,VD:0}, passScore:7.5, minShort:0},
  {lv:3, title:"Củng cố Học kì/TN",    mcq:{NB:3,TH:3,VD:0}, tf:{NB:1,TH:1,VD:0}, short:{NB:0,TH:2,VD:0}, passScore:7.5, minShort:1},
  {lv:4, title:"Thông hiểu chuẩn",     mcq:{NB:2,TH:3,VD:1}, tf:{NB:1,TH:1,VD:0}, short:{NB:0,TH:1,VD:1}, passScore:7.5, minShort:1},
  {lv:5, title:"Tăng tốc 12 câu",      mcq:{NB:3,TH:4,VD:1}, tf:{NB:0,TH:2,VD:0}, short:{NB:0,TH:1,VD:1}, passScore:8.0, minShort:1},
  {lv:6, title:"Vận dụng 12 câu",      mcq:{NB:2,TH:4,VD:2}, tf:{NB:0,TH:1,VD:1}, short:{NB:0,TH:0,VD:2}, passScore:8.0, minShort:1},
  {lv:7, title:"Mô phỏng 16 câu",      mcq:{NB:3,TH:5,VD:2}, tf:{NB:1,TH:1,VD:1}, short:{NB:0,TH:1,VD:2}, passScore:8.0, minShort:2},
  {lv:8, title:"Chuyên sâu 16 câu",    mcq:{NB:2,TH:5,VD:3}, tf:{NB:0,TH:2,VD:1}, short:{NB:0,TH:0,VD:3}, passScore:8.0, minShort:2},
  {lv:9, title:"Đề chuẩn 22 câu (A)",  mcq:{NB:4,TH:5,VD:3}, tf:{NB:1,TH:2,VD:1}, short:{NB:0,TH:2,VD:4}, passScore:8.0, minShort:4},
  {lv:10,title:"Chốt chéo 22 câu (B)", mcq:{NB:3,TH:5,VD:4}, tf:{NB:1,TH:1,VD:2}, short:{NB:0,TH:1,VD:5}, passScore:8.5, minShort:4}
];

function escV81(s){
  return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function getActiveGradeV81(){
  const bc=document.getElementById("bc-grade-name");
  if(bc){
    const m=(bc.textContent||"").match(/\b(10|11|12)\b/);
    if(m)return m[1];
  }
  if(_lastOpenedGradeV81)return _lastOpenedGradeV81;
  if(global.selectedFolderGrade)return String(global.selectedFolderGrade);
  return "12";
}

function getUserStorageKeyV81(grade,modeKey,targetId){
  const u=global.currentUser||{};
  const who=String(u.email||u.accountCode||u.name||"guest").trim().toLowerCase().replace(/[^a-z0-9_@.-]/g,"_");
  return "OTAP_MASTERY_V81_"+who+"_G"+String(grade||"12")+"_"+String(modeKey||"chapter")+"_"+String(targetId||"ALL");
}

function loadMasteryStateV81(grade,modeKey,targetId){
  const key=getUserStorageKeyV81(grade,modeKey,targetId);
  try{
    const raw=JSON.parse(localStorage.getItem(key)||"null");
    if(raw&&typeof raw==="object"){
      return Object.assign({
        grade:String(grade||"12"),
        modeKey:String(modeKey||"chapter"),
        targetId:String(targetId||"ALL"),
        currentLevel:1,
        maxLevelReached:0,
        totalPacks:0,
        totalCorrect:0,
        totalAnswered:0,
        remediatedCount:0,
        attemptedIds:[],
        history:[],
        updatedAt:""
      },raw);
    }
  }catch(_){}
  return {
    grade:String(grade||"12"),
    modeKey:String(modeKey||"chapter"),
    targetId:String(targetId||"ALL"),
    currentLevel:1,
    maxLevelReached:0,
    totalPacks:0,
    totalCorrect:0,
    totalAnswered:0,
    remediatedCount:0,
    attemptedIds:[],
    history:[],
    updatedAt:""
  };
}

function saveMasteryStateV81(st){
  if(!st)return;
  st.attemptedIds=Array.isArray(st.attemptedIds)?st.attemptedIds.slice(-400):[];
  st.history=Array.isArray(st.history)?st.history.slice(-20):[];
  st.updatedAt=new Date().toLocaleString("vi-VN");
  try{localStorage.setItem(getUserStorageKeyV81(st.grade,st.modeKey,st.targetId),JSON.stringify(st));}catch(_){}
}

function normalizeLevelV81(q){
  const lv=String((q&&q.level)||"").toUpperCase().trim();
  if(lv==="NB"||lv==="TH"||lv==="VD")return lv;
  if(lv==="VDC")return "VD";
  if(q&&q.type==="tf"){const _tfl=String(q.level||"").toUpperCase().trim();return (_tfl==="NB"||_tfl==="TH"||_tfl==="VD")?_tfl:(_tfl==="VDC"?"VD":"TH");}
  if(q&&q.type==="short")return "VD";
  return "TH";
}

function getSafeMcqAnswerIdxV93(q){
  if(!q||!Array.isArray(q.options)||q.options.length<2)return -1;
  if(global.OTAP_V93&&typeof global.OTAP_V93.resolveVerifiedMcqAnswer==="function"){
    return global.OTAP_V93.resolveVerifiedMcqAnswer(q,true).index;
  }
  if(typeof q.answer==="number"&&isFinite(q.answer)&&q.answer>=0&&q.answer<q.options.length)return Math.round(q.answer);
  const s=String(q.answer==null?"":q.answer).trim().toUpperCase();
  if(/^[0-3]$/.test(s))return parseInt(s,10);
  if(/^[A-D]$/.test(s))return "ABCD".indexOf(s);
  return -1;
}

function getSafeBoolV93(v){
  if(global.OTAP_V93&&typeof global.OTAP_V93.parseStrictBool==="function")return global.OTAP_V93.parseStrictBool(v);
  if(typeof v==="boolean")return v;
  const s=String(v==null?"":v).trim().toLowerCase();
  return s==="true"||s==="1"||s==="đúng"||s==="dung"||s==="đ";
}

function isAutoGradableV81(q){
  if(!q||typeof q!=="object"||!q.id||!q.q)return false;
  if(global.OTAP_V95&&typeof global.OTAP_V95.isQuestionQuarantinedFromMastery==="function"){
    if(global.OTAP_V95.isQuestionQuarantinedFromMastery(q))return false;
  }
  if(q.type==="mcq"){
    if(!Array.isArray(q.options)||q.options.length<2)return false;
    return getSafeMcqAnswerIdxV93(q)>=0;
  }
  if(q.type==="tf")return Array.isArray(q.statements)&&q.statements.length>=4;
  if(q.type==="short"){
    if(global.OTAP_V93&&typeof global.OTAP_V93.resolveVerifiedShortAnswer==="function"){
      global.OTAP_V93.resolveVerifiedShortAnswer(q,true);
    }
    return String(q.answer==null?"":q.answer).trim().length>0;
  }
  return false;
}

/* V95: Đóng gói câu hỏi với bản đồ trộn phương án bất biến (optMap) để
   khi xáo trộn A/B/C/D cho học sinh thi KHÔNG BAO GIỜ lệch đáp án đúng! */
function prepareMasteryItemV95(q,shouldShuffleMcq){
  if(!q)return null;
  if(q.type==="mcq"&&Array.isArray(q.options)&&q.options.length>=2){
    const res=(global.OTAP_V93&&typeof global.OTAP_V93.resolveVerifiedMcqAnswer==="function")
      ?global.OTAP_V93.resolveVerifiedMcqAnswer(q,true)
      :{index:getSafeMcqAnswerIdxV93(q),multiCorrectIndices:[]};
    const rightOrigIdx=res.index>=0?res.index:0;
    const multiSet=new Set(Array.isArray(res.multiCorrectIndices)?res.multiCorrectIndices:[]);
    multiSet.add(rightOrigIdx);
    const baseMap=q.options.map(function(optTxt,oIdx){
      return {
        origIdx:oIdx,
        text:optTxt,
        isCorrect:multiSet.has(oIdx),
        isPrimaryCorrect:oIdx===rightOrigIdx
      };
    });
    const optMap=shouldShuffleMcq!==false?shuffleV81(baseMap):baseMap;
    return {q:q,section:"mcq",optMap:optMap,origCorrectIdx:rightOrigIdx};
  }
  if(q.type==="tf"&&Array.isArray(q.statements)){
    if(global.OTAP_V93&&typeof global.OTAP_V93.reconcileTfStatementsWithSolution==="function"){
      global.OTAP_V93.reconcileTfStatementsWithSolution(q,true);
    }
    return {q:q,section:"tf"};
  }
  if(q.type==="short"){
    if(global.OTAP_V93&&typeof global.OTAP_V93.resolveVerifiedShortAnswer==="function"){
      global.OTAP_V93.resolveVerifiedShortAnswer(q,true);
    }
    return {q:q,section:"short"};
  }
  return {q:q,section:q.type};
}

function shuffleV81(arr){
  const a=arr.slice();
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    const t=a[i];a[i]=a[j];a[j]=t;
  }
  return a;
}

function getLessonNameV81(grade,lessonId,chapterId){
  if(typeof global.otapGetLessonDisplayName==="function"){
    try{return global.otapGetLessonDisplayName(grade,lessonId,chapterId);}catch(_){}
  }
  return String(lessonId||chapterId||("Toán "+grade));
}

function isExam3PartModeV81(modeKey){
  return modeKey==="hk1"||modeKey==="hk2"||modeKey==="tot_nghiep";
}

function getModeDisplayLabelV81(grade,modeKey,targetId){
  if(modeKey==="hk1")return "Học kì 1 – Toán "+grade+" (3 dạng thức)";
  if(modeKey==="hk2")return "Học kì 2 – Toán "+grade+" (3 dạng thức)";
  if(modeKey==="tot_nghiep")return "Ôn Tốt nghiệp THPT (3 dạng thức)";
  if(modeKey==="lesson")return "Theo Bài: "+getLessonNameV81(grade,targetId,"");
  if(targetId&&targetId!=="ALL")return "Theo Chương: "+getLessonNameV81(grade,"",targetId);
  return "Toàn Khối "+grade;
}

/* =========================================================================
   1. BỘ RÚT CÂU HỎI CHO CẢ 4 CHẾ ĐỘ (THEO BÀI / CHƯƠNG / HỌC KÌ / TỐT NGHIỆP)
   ========================================================================= */
function getScopedPoolV81(grade,modeKey,targetId){
  const g=String(grade||"12");
  const all=(global.ALL_QUESTIONS||[]).filter(isAutoGradableV81);

  if(modeKey==="tot_nghiep"){
    // Tốt nghiệp THPT: ưu tiên toàn bộ Toán 12 + liên thông Toán 10/11
    return all;
  }
  const gradePool=all.filter(function(q){return String(q.grade)===g;});
  if(modeKey==="hk1"||modeKey==="hk2"){
    const allowed=(SEMESTER_CHAPTERS[g]&&SEMESTER_CHAPTERS[g][modeKey])||[];
    if(allowed.length){
      const set=new Set(allowed);
      const sub=gradePool.filter(function(q){return set.has(q.chapterId);});
      if(sub.length>=6)return sub;
    }
    return gradePool;
  }
  if(modeKey==="lesson"&&targetId&&targetId!=="ALL"){
    const sub=gradePool.filter(function(q){return q.lessonId===targetId;});
    return sub.length>0?sub:gradePool;
  }
  if(modeKey==="chapter"&&targetId&&targetId!=="ALL"){
    const sub=gradePool.filter(function(q){return q.chapterId===targetId;});
    return sub.length>0?sub:gradePool;
  }
  return gradePool;
}

function buildMasteryPackV81(grade,modeKey,targetId,levelNum,attemptedIds){
  const g=String(grade||"12");
  const seenSet=new Set(Array.isArray(attemptedIds)?attemptedIds:[]);
  const scopedPool=getScopedPoolV81(g,modeKey,targetId);
  const fallbackGradePool=(global.ALL_QUESTIONS||[]).filter(function(q){
    return isAutoGradableV81(q)&&(modeKey==="tot_nghiep"||String(q.grade)===g);
  });

  const picked=[];
  const pickedIds=new Set();

  function pickTyped(qType,targetLv,needCount){
    if(needCount<=0)return;
    const adjOrder=targetLv==="NB"?["TH","VD"]:(targetLv==="VD"?["TH","NB"]:["NB","VD"]);
    const isTn=(modeKey==="tot_nghiep");
    const tiers=[
      function(q){return (!isTn||String(q.grade)==="12")&&(!qType||q.type===qType)&&(!targetLv||normalizeLevelV81(q)===targetLv)&&!seenSet.has(q.id);},
      function(q){return (!qType||q.type===qType)&&(!targetLv||normalizeLevelV81(q)===targetLv)&&!seenSet.has(q.id);},
      function(q){return (!qType||q.type===qType)&&(!targetLv||normalizeLevelV81(q)===adjOrder[0])&&!seenSet.has(q.id);},
      function(q){return (!qType||q.type===qType)&&!seenSet.has(q.id);},
      function(q){return (!qType||q.type===qType);}
    ];
    let got=0;
    const poolsToTry=[scopedPool,fallbackGradePool];
    for(let pIdx=0;pIdx<poolsToTry.length&&got<needCount;pIdx++){
      const pool=poolsToTry[pIdx];
      for(let t=0;t<tiers.length&&got<needCount;t++){
        const cands=shuffleV81(pool.filter(function(q){return !pickedIds.has(q.id)&&tiers[t](q);}));
        for(let i=0;i<cands.length&&got<needCount;i++){
          const q=cands[i];
          pickedIds.add(q.id);
          picked.push(prepareMasteryItemV95(q,true));
          got++;
        }
      }
    }
  }

  if(isExam3PartModeV81(modeKey)){
    const meta=EXAM3P_LEVELS[Math.max(0,Math.min(9,(levelNum||1)-1))];
    // Phần I: Trắc nghiệm nhiều lựa chọn
    pickTyped("mcq","NB",meta.mcq.NB);
    pickTyped("mcq","TH",meta.mcq.TH);
    pickTyped("mcq","VD",meta.mcq.VD);
    // Phần II: Đúng / Sai (phân tầng chuẩn NB: 4 NB | TH: 2NB+2TH | VD: 2NB+1TH+1VD)
    if(typeof meta.tf==="object"&&meta.tf){
      pickTyped("tf","NB",meta.tf.NB||0);
      pickTyped("tf","TH",meta.tf.TH||0);
      pickTyped("tf","VD",meta.tf.VD||0);
    }else{
      pickTyped("tf","",Number(meta.tf)||1);
    }
    // Phần III: Trả lời ngắn
    pickTyped("short","NB",meta.short.NB);
    pickTyped("short","TH",meta.short.TH);
    pickTyped("short","VD",meta.short.VD);
    return {is3Part:true,meta:meta,items:picked};
  }else{
    const meta=UNIT_LEVELS[Math.max(0,Math.min(9,(levelNum||1)-1))];
    pickTyped("","NB",meta.recipe.NB);
    pickTyped("","TH",meta.recipe.TH);
    pickTyped("","VD",meta.recipe.VD);
    return {is3Part:false,meta:meta,items:picked};
  }
}

function findRemediationQuestionV81(wrongQ,excludeIdsSet){
  if(!wrongQ)return null;
  const g=String(wrongQ.grade||"12");
  const pool=(global.ALL_QUESTIONS||[]).filter(function(q){
    return q&&String(q.grade)===g&&isAutoGradableV81(q)&&!excludeIdsSet.has(q.id);
  });
  const targetLv=normalizeLevelV81(wrongQ);
  const tiers=[
    function(q){return q.lessonId===wrongQ.lessonId&&normalizeLevelV81(q)===targetLv&&q.type===wrongQ.type;},
    function(q){return q.lessonId===wrongQ.lessonId&&normalizeLevelV81(q)===targetLv;},
    function(q){return q.lessonId===wrongQ.lessonId;},
    function(q){return q.chapterId===wrongQ.chapterId&&normalizeLevelV81(q)===targetLv;},
    function(q){return q.chapterId===wrongQ.chapterId;}
  ];
  for(let t=0;t<tiers.length;t++){
    const cands=shuffleV81(pool.filter(tiers[t]));
    if(cands.length>0)return cands[0];
  }
  return null;
}

/* =========================================================================
   2. CHẤM ĐIỂM CHUẨN BỘ GD&ĐT (HỖ TRỢ ĐIỂM THÀNH PHẦN 10/25/50/100% CHO ĐS)
   ========================================================================= */
function normShortV81(val){
  return String(val||"").trim().replace(/\s+/g,"").replace(/,/g,".").toLowerCase();
}

function gradeSingleQuestionV81(itemOrQ,userAns){
  const item=(itemOrQ&&itemOrQ.q)?itemOrQ:{q:itemOrQ};
  const q=item.q;
  if(!q)return {fullCorrect:false,ratio:0,rightSub:0};
  if(q.type==="mcq"){
    const uIdx=(userAns!==null&&userAns!==undefined&&userAns!==""&&!isNaN(Number(userAns)))?Number(userAns):-1;
    if(Array.isArray(item.optMap)&&item.optMap.length>=2){
      const primaryDispIdx=item.optMap.findIndex(function(o){return o&&o.isPrimaryCorrect;});
      const verifiedDispIdx=primaryDispIdx>=0?primaryDispIdx:item.optMap.findIndex(function(o){return o&&o.isCorrect;});
      const ok=Boolean(uIdx>=0&&item.optMap[uIdx]&&item.optMap[uIdx].isCorrect);
      return {fullCorrect:ok,ratio:ok?1:0,verifiedAnsIdx:verifiedDispIdx>=0?verifiedDispIdx:0};
    }
    const rightIdx=getSafeMcqAnswerIdxV93(q);
    const ok=(uIdx>=0&&rightIdx>=0&&uIdx===rightIdx);
    return {fullCorrect:ok,ratio:ok?1:0,verifiedAnsIdx:rightIdx};
  }
  if(q.type==="short"){
    if(global.OTAP_V93&&typeof global.OTAP_V93.isShortAnswerEquivalent==="function"){
      const ok=global.OTAP_V93.isShortAnswerEquivalent(userAns,q.answer,q.q);
      return {fullCorrect:ok,ratio:ok?1:0};
    }
    const u=normShortV81(userAns),a=normShortV81(q.answer);
    if(!u||!a)return {fullCorrect:false,ratio:0};
    let ok=(u===a);
    if(!ok){
      const un=parseFloat(u),an=parseFloat(a);
      ok=isFinite(un)&&isFinite(an)&&Math.abs(un-an)<1e-3;
    }
    return {fullCorrect:ok,ratio:ok?1:0};
  }
  if(q.type==="tf"&&Array.isArray(q.statements)){
    if(!Array.isArray(userAns))return {fullCorrect:false,ratio:0,rightSub:0};
    let rightSub=0;
    for(let i=0;i<Math.min(4,q.statements.length);i++){
      const keyBool=getSafeBoolV93(q.statements[i]&&q.statements[i].correct);
      if(userAns[i]!==null&&userAns[i]!==undefined&&Boolean(userAns[i])===keyBool){
        rightSub++;
      }
    }
    // Quy chế TN THPT 2025-2026: 1 ý=10%, 2 ý=25%, 3 ý=50%, 4 ý=100%
    const ratioMap=[0,0.1,0.25,0.5,1.0];
    return {fullCorrect:rightSub===4,ratio:ratioMap[rightSub]||0,rightSub:rightSub};
  }
  return {fullCorrect:false,ratio:0,rightSub:0};
}

function computePackEvaluationV81(pack,gradedResults){
  if(!pack.is3Part){
    const rightCnt=gradedResults.filter(function(r){return r.fullCorrect;}).length;
    const passed=rightCnt>=pack.meta.minPass;
    const score10=pack.items.length?Math.round((rightCnt/pack.items.length)*100)/10:0;
    return {passed:passed,rightCnt:rightCnt,totalCnt:pack.items.length,score10:score10,shortRight:0,shortTotal:0};
  }
  // Chế độ 3 dạng thức: trọng số chuẩn Bộ GD&ĐT (MCQ: 0.25, ĐS: 1.0, Short: 0.5) quy đổi về thang 10
  let maxPts=0,gotPts=0,shortRight=0,shortTotal=0,rightCnt=0;
  pack.items.forEach(function(it,idx){
    const q=it.q;
    const gr=gradedResults[idx]||{fullCorrect:false,ratio:0};
    const w=(q.type==="tf")?1.0:(q.type==="short"?0.5:0.25);
    maxPts+=w;
    gotPts+=w*gr.ratio;
    if(gr.fullCorrect)rightCnt++;
    if(q.type==="short"){
      shortTotal++;
      if(gr.fullCorrect)shortRight++;
    }
  });
  const score10=maxPts>0?Math.round((gotPts/maxPts)*100)/10:0;
  const needShort=Math.min(shortTotal,pack.meta.minShort||0);
  const passed=(score10>=pack.meta.passScore)&&(shortRight>=needShort);
  return {
    passed:passed,
    rightCnt:rightCnt,
    totalCnt:pack.items.length,
    score10:score10,
    shortRight:shortRight,
    shortTotal:shortTotal,
    needShort:needShort
  };
}

/* =========================================================================
   3. GIAO DIỆN MODAL THÁP NĂNG LỰC (HỖ TRỢ ĐỦ 3 PHẦN + VÁ LỖ HỔNG + MINH CHỨNG)
   ========================================================================= */
function ensureModalV81(){
  let modal=document.getElementById("v79-mastery-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v79-mastery-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1400";
    modal.innerHTML=
      "<div class='modal-box' style='max-width:880px;width:96vw;max-height:90vh;overflow-y:auto;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;'>"
          +"<div id='v79-modal-header-title' style='font-size:1.02rem;font-weight:800;color:#0f766e;'>🏆 THÁP NĂNG LỰC 10 CẤP</div>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V79.closeModal()'>✖ Đóng</button>"
        +"</div>"
        +"<div id='v79-modal-body'></div>"
      +"</div>";
    document.body.appendChild(modal);
  }
  return modal;
}

function buildLadderBarHtmlV81(curLv,maxLv,is3Part){
  const list=is3Part?EXAM3P_LEVELS:UNIT_LEVELS;
  return "<div style='display:grid;grid-template-columns:repeat(10,1fr);gap:4px;margin:8px 0 12px;'>"
    +list.map(function(m){
      const passed=m.lv<=maxLv;
      const isCur=m.lv===curLv;
      const bg=passed?"#10b981":(isCur?"#2563eb":"#e2e8f0");
      const fg=(passed||isCur)?"#fff":"#475569";
      const border=isCur?"2px solid #1e3a8a":"1px solid transparent";
      return "<div title='Level "+m.lv+": "+m.title+"' style='text-align:center;padding:5px 2px;border-radius:6px;font-size:0.74rem;font-weight:800;background:"+bg+";color:"+fg+";border:"+border+";'>L"+m.lv+"</div>";
    }).join("")
    +"</div>";
}

function renderQuestionCardV81(itemOrQ,idx,prefixId,submitted,userAns,gr){
  const item=(itemOrQ&&itemOrQ.q)?itemOrQ:{q:itemOrQ};
  const q=item.q;
  const lv=normalizeLevelV81(q);
  const isOk=Boolean(gr&&gr.fullCorrect);
  const borderCol=submitted?(isOk?"#10b981":"#ef4444"):"#cbd5e1";
  const bgCol=submitted?(isOk?"#f0fdf4":"#fef2f2"):"#fff";
  let inputHtml="";
  let verifiedDispLetter="";

  if(q.type==="mcq"){
    const optList=Array.isArray(item.optMap)&&item.optMap.length>=2
      ?item.optMap
      :(q.options||[]).map(function(o,oi){return {origIdx:oi,text:o,isCorrect:oi===getSafeMcqAnswerIdxV93(q),isPrimaryCorrect:oi===getSafeMcqAnswerIdxV93(q)};});
    const verifiedAnsIdx=(gr&&typeof gr.verifiedAnsIdx==="number"&&gr.verifiedAnsIdx>=0)
      ?gr.verifiedAnsIdx
      :Math.max(0,optList.findIndex(function(o){return o&&o.isPrimaryCorrect;}));
    verifiedDispLetter="ABCD"[verifiedAnsIdx]||"A";

    inputHtml="<div style='display:grid;gap:6px;margin-top:8px;'>"
      +optList.map(function(optObj,oIdx){
        const rawOpt=optObj&&optObj.text!==undefined?optObj.text:optObj;
        const cleanOpt=(global.OTAP_V93&&typeof global.OTAP_V93.cleanOptionPrefix==="function")?global.OTAP_V93.cleanOptionPrefix(rawOpt):rawOpt;
        const isChecked=(userAns!==null&&userAns!==undefined&&userAns!==""&&Number(userAns)===oIdx);
        const checked=isChecked?"checked":"";
        const isRightOpt=submitted&&(Boolean(optObj&&optObj.isCorrect)||verifiedAnsIdx===oIdx);
        const optBg=isRightOpt?"#dcfce7":(submitted&&isChecked&&!isRightOpt?"#fee2e2":"#f8fafc");
        return "<label style='display:flex;align-items:flex-start;gap:8px;padding:7px 10px;border:1px solid #cbd5e1;border-radius:7px;background:"+optBg+";cursor:pointer;'>"
          +"<input type='radio' name='"+prefixId+"_q_"+idx+"' value='"+oIdx+"' "+checked+(submitted?" disabled":"")+">"
          +"<span><b>"+"ABCD"[oIdx]+".</b> "+cleanOpt+"</span>"
        +"</label>";
      }).join("")
      +"</div>";
  }else if(q.type==="tf"){
    inputHtml="<div style='display:grid;gap:6px;margin-top:8px;'>"
      +(q.statements||[]).slice(0,4).map(function(st,sIdx){
        const curVal=Array.isArray(userAns)?userAns[sIdx]:null;
        const stCorrectBool=getSafeBoolV93(st&&st.correct);
        const okMark=submitted?(curVal!==null&&curVal!==undefined&&Boolean(curVal)===stCorrectBool?" ✅":" ❌ (Đáp án: "+(stCorrectBool?"Đúng":"Sai")+")"):"";
        return "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border:1px solid #cbd5e1;border-radius:7px;background:#f8fafc;'>"
          +"<div style='flex:1;min-width:220px;'><b>"+"abcd"[sIdx]+")</b> "+(st&&st.text||"")+okMark+"</div>"
          +"<div style='display:flex;gap:8px;font-weight:700;font-size:0.84rem;'>"
            +"<label style='cursor:pointer;'><input type='radio' name='"+prefixId+"_tf_"+idx+"_"+sIdx+"' value='true' "+(curVal===true?"checked":"")+(submitted?" disabled":"")+"> Đúng</label>"
            +"<label style='cursor:pointer;'><input type='radio' name='"+prefixId+"_tf_"+idx+"_"+sIdx+"' value='false' "+(curVal===false?"checked":"")+(submitted?" disabled":"")+"> Sai</label>"
          +"</div>"
        +"</div>";
      }).join("")
      +"</div>";
  }else{
    inputHtml="<div style='margin-top:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;'>"
      +"<input type='text' id='"+prefixId+"_short_"+idx+"' value='"+escV81(userAns||"")+"' placeholder='Nhập đáp số (VD: 12,5)...' "+(submitted?"disabled":"")+" style='max-width:220px;padding:7px 10px;border:1.5px solid #94a3b8;border-radius:7px;font-weight:700;'>"
      +(submitted?("<span style='font-weight:800;color:#059669;'>Đáp án chuẩn: "+escV81(q.answer)+"</span>"):"")
      +"</div>";
  }

  let solHtml="";
  if(submitted){
    let rawSol=typeof global.formatSolutionHtml==="function"?global.formatSolutionHtml(q.solution||"",q):(q.solution||"");
    // Đồng bộ hiển thị chữ cái chốt cuối lời giải (chỉ trên giao diện) theo đúng vị trí phương án đã xáo trộn trên màn hình học sinh
    if(q.type==="mcq"&&verifiedDispLetter){
      rawSol=String(rawSol||"").replace(/((?:vậy\s*)?(?:chọn(?:\s+đáp\s*án|\s+phương\s*án)?|đáp\s*án\s+đúng\s+là)\s*[:.]?\s*)[A-D](?=\s*(?:[\.\)\!<]|$))/gi,"$1"+verifiedDispLetter);
    }
    const rightSubNum=(q.type==="tf"&&gr&&typeof gr.rightSub==="number")?gr.rightSub:0;
    const tfNote=(q.type==="tf"&&gr)?(" — Đúng "+rightSubNum+"/4 ý ("+Math.round((gr.ratio||0)*100)+"% điểm)"):"";
    const dispKeyChip=(q.type==="mcq"&&verifiedDispLetter)
      ?(" <span style='display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;background:#dcfce7;color:#166534;font-size:0.76rem;'>Đáp án đúng: "+verifiedDispLetter+"</span>")
      :"";
    solHtml="<div style='margin-top:8px;padding:8px 10px;background:#fff;border-left:3px solid "+(isOk?"#10b981":"#ef4444")+";border-radius:6px;font-size:0.86rem;'>"
      +"<div style='font-weight:800;color:"+(isOk?"#065f46":"#b91c1c")+";margin-bottom:4px;'>"+(isOk?"✅ Chính xác hoàn toàn!":"❌ Chưa trọn vẹn"+tfNote+" — Hãy xem kỹ lời giải:")+dispKeyChip+"</div>"
      +(rawSol||"<i>Chưa có lời giải chi tiết.</i>")
      +"</div>";
  }

  const isStaff=Boolean(global.currentUser&&(global.currentUser.role==="admin"||global.currentUser.role==="teacher"));
  const bugBtn="<button type='button' class='btn btn-outline btn-xs' style='padding:2px 8px;font-size:0.74rem;border-color:#fca5a5;color:#b91c1c;background:#fff;' onclick=\"window.OTAP_V79.reportQuestionBug('"+prefixId+"',"+idx+")\" title='Báo cho Thầy/Cô nếu câu này lệch đáp án, thiếu làm tròn hoặc lỗi hiển thị'>🚩 Báo lỗi câu này</button>";
  const editBtn=(isStaff&&typeof global.openEditQuestionModal==="function")
    ?("<button type='button' class='btn btn-ghost btn-xs' style='padding:2px 7px;font-size:0.74rem;' onclick=\"openEditQuestionModal('"+escV81(q.id)+"')\">✏️ Sửa câu</button>")
    :"";

  return "<div style='padding:12px 14px;border:1.5px solid "+borderCol+";border-radius:10px;background:"+bgCol+";margin-bottom:10px;'>"
    +"<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;font-size:0.8rem;'>"
      +"<div><span class='badge' style='background:#eff6ff;color:#1d4ed8;'>Câu "+(idx+1)+"</span> <span class='badge'>"+lv+"</span> <span style='color:#64748b;'>"+escV81(getLessonNameV81(q.grade,q.lessonId,q.chapterId))+"</span></div>"
      +"<div style='display:flex;gap:5px;align-items:center;'>"+bugBtn+editBtn+"</div>"
    +"</div>"
    +"<div style='font-size:0.93rem;line-height:1.5;'>"+q.q+"</div>"
    +inputHtml
    +solHtml
  +"</div>";
}

function reportMasteryQuestionBugV95(prefixId,idx){
  if(!_activeSession||!global.OTAP_V94||typeof global.OTAP_V94.openBugReportModal!=="function")return;
  const s=_activeSession;
  let item=null,uAns=null,srcLbl="Tháp 10 Tầng";
  if(prefixId==="v79r"){
    const cur=s.remediationQueue[s.remIndex];
    if(!cur)return;
    item=cur.remItem||prepareMasteryItemV95(cur.remQ,false);
    uAns=s.remSubmitted?s.remUserAns:collectAnswersV81([item],"v79r")[0];
    srcLbl="Tháp 10 Tầng (Vòng Vá Lỗ Hổng)";
  }else{
    item=s.pack&&s.pack.items&&s.pack.items[idx];
    if(!item)return;
    uAns=s.submitted?s.userAnswers[idx]:collectAnswersV81(s.pack.items,"v79p")[idx];
    srcLbl="Tháp 10 Tầng (Level "+(s.pack.meta&&s.pack.meta.lv||1)+"/10)";
  }
  const q=item.q||item;
  const stripPlain=function(x){return String(x||"").replace(/<[^>]+>/g," ").replace(/\$/g,"").replace(/\s+/g," ").trim();};
  let uTxt="",kTxt="";
  if(q.type==="mcq"){
    const opts=Array.isArray(item.optMap)?item.optMap:(q.options||[]).map(function(o,oi){return {text:o,isCorrect:oi===getSafeMcqAnswerIdxV93(q)};});
    if(uAns!==null&&uAns!==undefined&&opts[uAns]){
      uTxt=("ABCD"[uAns]||uAns)+". "+stripPlain(opts[uAns].text).slice(0,60);
    }else uTxt="(Chưa chọn)";
    const kIdx=opts.findIndex(function(o){return o&&o.isCorrect;});
    if(kIdx>=0&&opts[kIdx])kTxt=("ABCD"[kIdx]||kIdx)+". "+stripPlain(opts[kIdx].text).slice(0,60);
  }else if(q.type==="tf"){
    const fmtTf=function(arr){return ["a","b","c","d"].map(function(l,i){const v=arr&&arr[i];return l+")"+(v===true?"Đ":(v===false?"S":"?"));}).join(" ");};
    uTxt=Array.isArray(uAns)?fmtTf(uAns):"(Chưa chọn)";
    kTxt=fmtTf((q.statements||[]).slice(0,4).map(function(st){return getSafeBoolV93(st&&st.correct);}));
  }else{
    uTxt=String(uAns||"(Trống)");
    kTxt=String(q.answer??"");
  }
  global.OTAP_V94.openBugReportModal({
    questionObj:q,
    questionId:q.id,
    grade:q.grade,
    sourceMode:srcLbl,
    userAnsText:uTxt,
    systemAnsText:kTxt
  });
}

function collectAnswersV81(items,prefixId){
  return items.map(function(item,idx){
    const q=item.q||item;
    if(q.type==="mcq"){
      const checked=document.querySelector("input[name='"+prefixId+"_q_"+idx+"']:checked");
      return checked?parseInt(checked.value,10):null;
    }
    if(q.type==="tf"){
      const arr=[];
      for(let s=0;s<4;s++){
        const ch=document.querySelector("input[name='"+prefixId+"_tf_"+idx+"_"+s+"']:checked");
        arr.push(ch?(ch.value==="true"):null);
      }
      return arr;
    }
    const inp=document.getElementById(prefixId+"_short_"+idx);
    return inp?inp.value.trim():"";
  });
}

function startMasterySessionV81(grade,modeKey,targetId){
  if(global.OTAP_V83&&typeof global.OTAP_V83.canCurrentUserAccessMastery==="function"){
    const acc=global.OTAP_V83.canCurrentUserAccessMastery();
    if(!acc.allowed){
      alert("🔒 "+acc.reason);
      return;
    }
  }
  const g=String(grade||getActiveGradeV81());
  const mk=String(modeKey||"chapter");
  const tid=String(targetId||"ALL");
  if(global.OTAP_V60&&typeof global.OTAP_V60.hydrateAdminPools==="function"){
    try{global.OTAP_V60.hydrateAdminPools(false);}catch(_){}
  }
  if(global.OTAP_V93&&typeof global.OTAP_V93.scanAndHealBankAnswers==="function"){
    try{global.OTAP_V93.scanAndHealBankAnswers(false);}catch(_){}
  }
  const st=loadMasteryStateV81(g,mk,tid);
  const pack=buildMasteryPackV81(g,mk,tid,st.currentLevel,st.attemptedIds);
  if(!pack.items.length){
    alert("⚠️ Ngân hàng Khối "+g+" chưa có đủ câu hỏi cho chế độ này. Thầy/cô hãy dùng nút ✨ Soạn bổ sung câu để nạp thêm!");
    return;
  }
  _activeSession={
    mode:"pack",
    state:st,
    pack:pack,
    submitted:false,
    userAnswers:[],
    graded:[],
    evalRes:null,
    remediationQueue:[],
    remIndex:0,
    remSubmitted:false,
    remUserAns:null,
    remGraded:null,
    remRetryCount:0
  };
  renderSessionV81();
}

function renderSessionV81(){
  if(!_activeSession)return;
  const modal=ensureModalV81();
  const body=document.getElementById("v79-modal-body");
  const titleEl=document.getElementById("v79-modal-header-title");
  const s=_activeSession;
  const st=s.state;
  const pack=s.pack;
  const meta=pack.meta;
  const modeLbl=getModeDisplayLabelV81(st.grade,st.modeKey,st.targetId);

  if(titleEl){
    titleEl.textContent="🏆 THÁP 10 CẤP ("+modeLbl+") — LEVEL "+meta.lv+"/10: "+meta.title;
  }

  let html=buildLadderBarHtmlV81(meta.lv,st.maxLevelReached,pack.is3Part);

  if(s.mode==="pack"){
    if(pack.is3Part){
      const mcqCnt=pack.items.filter(function(x){return x.q.type==="mcq";}).length;
      const tfCnt=pack.items.filter(function(x){return x.q.type==="tf";}).length;
      const shCnt=pack.items.filter(function(x){return x.q.type==="short";}).length;
      html+="<div style='padding:9px 12px;border-radius:8px;background:#eff6ff;border:1px solid #93c5fd;font-size:0.83rem;color:#1e3a8a;margin-bottom:10px;'>"
        +"🎓 <b>Quy chuẩn vượt Level "+meta.lv+"/10 (3 Dạng thức — "+pack.items.length+" câu):</b> "
        +"Phần I: <b>"+mcqCnt+" TN</b> • Phần II: <b>"+tfCnt+" Đúng/Sai</b> (chấm 10/25/50/100%) • Phần III: <b>"+shCnt+" Trả lời ngắn</b>.<br>"
        +"✅ <b>Điều kiện lên Level "+Math.min(10,meta.lv+1)+":</b> Đạt từ <b>"+meta.passScore.toFixed(1).replace(".",",")+"/10 điểm</b>"
        +(meta.minShort>0?(" VÀ Phần III (TLN) đúng tối thiểu <b>"+Math.min(shCnt,meta.minShort)+"/"+shCnt+" câu</b>"):"")
        +". Câu sai sẽ được luyện bù cùng dạng ngay sau khi nộp!"
        +"</div>";
    }else{
      html+="<div style='padding:8px 12px;border-radius:8px;background:#eff6ff;border:1px solid #93c5fd;font-size:0.83rem;color:#1e3a8a;margin-bottom:10px;'>"
        +"🎯 <b>Quy chuẩn vượt Level "+meta.lv+"/10:</b> Gói 5 câu (<b>"+meta.recipe.NB+" NB + "+meta.recipe.TH+" TH + "+meta.recipe.VD+" VD</b>) • Đạt từ <b>"+meta.minPass+"/"+pack.items.length+" câu đúng</b> để mở khóa Level "+Math.min(10,meta.lv+1)+"!"
        +"</div>";
    }

    // Nhóm hiển thị rõ 3 phần nếu là chế độ Học kì / Tốt nghiệp
    let lastSec="";
    pack.items.forEach(function(it,idx){
      if(pack.is3Part&&it.q.type!==lastSec){
        lastSec=it.q.type;
        const secTitle=lastSec==="mcq"?"PHẦN I. TRẮC NGHIỆM NHIỀU LỰA CHỌN":(lastSec==="tf"?"PHẦN II. TRẮC NGHIỆM ĐÚNG / SAI":"PHẦN III. TRẢ LỜI NGẮN");
        html+="<div style='margin:10px 0 6px;padding:6px 10px;border-radius:7px;background:#1e3a8a;color:#fff;font-size:0.82rem;font-weight:800;'>"+secTitle+"</div>";
      }
      html+=renderQuestionCardV81(it,idx,"v79p",s.submitted,s.userAnswers[idx],s.graded[idx]);
    });

    if(!s.submitted){
      html+="<div style='display:flex;justify-content:flex-end;gap:8px;margin-top:12px;'>"
        +"<button type='button' class='btn btn-success' style='font-weight:800;' onclick='window.OTAP_V79.submitPack()'>✅ Nộp bài &amp; Xét vượt Level "+meta.lv+"</button>"
        +"</div>";
    }else{
      const ev=s.evalRes;
      html+="<div style='padding:12px 14px;border-radius:10px;background:"+(ev.passed?"#ecfdf5":"#fffbeb")+";border:1.5px solid "+(ev.passed?"#34d399":"#fbbf24")+";margin-top:10px;'>"
        +"<div style='font-size:0.95rem;font-weight:800;color:"+(ev.passed?"#065f46":"#92400e")+";'>"
          +(ev.passed
            ?("🎉 VƯỢT CẤP THÀNH CÔNG! Điểm chuẩn: "+String(ev.score10).replace(".",",")+"/10 ("+ev.rightCnt+"/"+ev.totalCnt+" câu trọn vẹn) — ĐÃ MỞ KHÓA LEVEL "+st.currentLevel+"/10!")
            :("📌 Điểm chuẩn: "+String(ev.score10).replace(".",",")+"/10 ("+ev.rightCnt+"/"+ev.totalCnt+" câu trọn vẹn"+(pack.is3Part?(", TLN: "+ev.shortRight+"/"+ev.shortTotal):"")+"). Chưa đạt ngưỡng lên cấp — hãy xem lời giải & vá lỗ hổng cùng dạng!"))
        +"</div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;'>"
          +(s.remediationQueue.length>0
            ?("<button type='button' class='btn btn-sm' style='background:#d97706;color:#fff;font-weight:800;' onclick='window.OTAP_V79.startRemediation()'>🛠️ Luyện bù "+s.remediationQueue.length+" câu cùng dạng (Vá lỗ hổng)</button>")
            :"")
          +"<button type='button' id='v79-btn-next-pack' class='btn btn-success btn-sm' style='font-weight:800;' onclick='window.OTAP_V79.nextPack()'>"
            +(ev.passed?("🚀 Chinh phục Level "+st.currentLevel+"/10 tiếp theo"):"🔄 Làm gói mới ở Level "+st.currentLevel)
          +"</button>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V79.openEvidenceModal()'>📜 Xem Phiếu Minh chứng</button>"
        +"</div>"
      +"</div>";
    }
  }else if(s.mode==="remediation"){
    const curRem=s.remediationQueue[s.remIndex];
    if(!curRem){startMasterySessionV81(st.grade,st.modeKey,st.targetId);return;}
    if(!curRem.remItem)curRem.remItem=prepareMasteryItemV95(curRem.remQ,true);
    html+="<div style='padding:10px 12px;border-radius:8px;background:#fff7ed;border:1.5px solid #fb923c;font-size:0.84rem;color:#9a3412;margin-bottom:10px;'>"
      +"🛠️ <b>VÒNG VÁ LỖ HỔNG ("+(s.remIndex+1)+"/"+s.remediationQueue.length+"):</b> Luyện lại câu <b>cùng dạng</b> thuộc bài <b>"+escV81(getLessonNameV81(curRem.origQ.grade,curRem.origQ.lessonId,curRem.origQ.chapterId))+"</b>."
      +"</div>";
    html+=renderQuestionCardV81(curRem.remItem,0,"v79r",s.remSubmitted,s.remUserAns,s.remGraded);

    if(!s.remSubmitted){
      html+="<div style='display:flex;justify-content:flex-end;margin-top:10px;'><button type='button' class='btn btn-success' style='font-weight:800;' onclick='window.OTAP_V79.submitRemediation()'>✅ Kiểm tra câu vá lỗ hổng</button></div>";
    }else{
      const ok=Boolean(s.remGraded&&s.remGraded.fullCorrect);
      html+="<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:10px;'>"
        +"<div style='font-weight:800;color:"+(ok?"#065f46":"#b91c1c")+";'>"+(ok?"✅ Đã vá xong lỗ hổng kiến thức này!":"⚠️ Chưa chính xác — hãy đọc kỹ lời giải trên!")+"</div>"
        +"<div style='display:flex;gap:8px;'>"
          +(!ok&&s.remRetryCount<1?"<button type='button' class='btn btn-sm' style='background:#d97706;color:#fff;font-weight:700;' onclick='window.OTAP_V79.retryRemediation()'>🔄 Thử thêm 1 câu cùng dạng</button>":"")
          +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V79.nextRemediationOrPack()'>"
            +(s.remIndex+1<s.remediationQueue.length?"➡ Câu vá tiếp theo":("🚀 Tiếp tục Level "+st.currentLevel+"/10"))
          +"</button>"
        +"</div>"
      +"</div>";
    }
  }

  body.innerHTML=html;
  modal.classList.remove("hidden");
  if(typeof global.renderMath==="function")global.renderMath();
}

function submitPackV81(){
  if(!_activeSession||_activeSession.submitted)return;
  const s=_activeSession;
  const st=s.state;
  const answers=collectAnswersV81(s.pack.items,"v79p");
  let blankCnt=0;
  s.pack.items.forEach(function(it,i){
    const a=answers[i];
    if(it.q.type==="mcq"&&(a===null||a===undefined))blankCnt++;
    else if(it.q.type==="short"&&!String(a||"").trim())blankCnt++;
    else if(it.q.type==="tf"&&(!Array.isArray(a)||a.some(function(x){return x===null||x===undefined;})))blankCnt++;
  });
  if(blankCnt>0&&!confirm("Em còn "+blankCnt+"/"+s.pack.items.length+" câu chưa chọn đủ đáp án.\nEm có chắc muốn nộp bài ngay không?")){
    return;
  }
  const graded=s.pack.items.map(function(it,idx){return gradeSingleQuestionV81(it,answers[idx]);});
  const evalRes=computePackEvaluationV81(s.pack,graded);

  s.submitted=true;
  s.userAnswers=answers;
  s.graded=graded;
  s.evalRes=evalRes;

  st.totalPacks++;
  st.totalCorrect+=evalRes.rightCnt;
  st.totalAnswered+=evalRes.totalCnt;
  s.pack.items.forEach(function(it){
    if(it.q&&it.q.id&&st.attemptedIds.indexOf(it.q.id)===-1)st.attemptedIds.push(it.q.id);
  });
  if(evalRes.passed){
    st.maxLevelReached=Math.max(st.maxLevelReached,s.pack.meta.lv);
    st.currentLevel=Math.min(10,s.pack.meta.lv+1);
  }
  st.history.push({
    ts:new Date().toLocaleString("vi-VN"),
    lv:s.pack.meta.lv,
    right:evalRes.rightCnt,
    total:evalRes.totalCnt,
    score10:evalRes.score10,
    passed:evalRes.passed
  });
  saveMasteryStateV81(st);

  // Hàng chờ vá lỗ hổng (tối đa 3 câu đại diện cho các câu sai)
  const excludeSet=new Set(st.attemptedIds);
  const remQueue=[];
  s.pack.items.forEach(function(it,idx){
    if(!graded[idx].fullCorrect&&remQueue.length<3){
      const remQ=findRemediationQuestionV81(it.q,excludeSet);
      if(remQ){excludeSet.add(remQ.id);remQueue.push({origQ:it.q,remQ:remQ,remItem:prepareMasteryItemV95(remQ,true)});}
    }
  });
  s.remediationQueue=remQueue;

  renderSessionV81();
  mountMasteryBannerInPracticePanelV81();

  if(!evalRes.passed){
    const nextBtn=document.getElementById("v79-btn-next-pack");
    if(nextBtn){
      let sec=4;
      nextBtn.disabled=true;
      const origTxt=nextBtn.textContent;
      nextBtn.textContent="📖 Đọc lời giải ("+sec+"s)...";
      if(_cooldownTimer)clearInterval(_cooldownTimer);
      _cooldownTimer=setInterval(function(){
        sec--;
        if(sec<=0){clearInterval(_cooldownTimer);_cooldownTimer=null;nextBtn.disabled=false;nextBtn.textContent=origTxt;}
        else nextBtn.textContent="📖 Đọc lời giải ("+sec+"s)...";
      },1000);
    }
  }
}

function startRemediationV81(){
  if(!_activeSession||!_activeSession.remediationQueue.length)return;
  _activeSession.mode="remediation";
  _activeSession.remIndex=0;
  _activeSession.remSubmitted=false;
  _activeSession.remUserAns=null;
  _activeSession.remGraded=null;
  _activeSession.remRetryCount=0;
  renderSessionV81();
}

function submitRemediationV81(){
  if(!_activeSession||_activeSession.remSubmitted)return;
  const s=_activeSession;
  const cur=s.remediationQueue[s.remIndex];
  if(!cur)return;
  if(!cur.remItem)cur.remItem=prepareMasteryItemV95(cur.remQ,true);
  const ans=collectAnswersV81([cur.remItem],"v79r")[0];
  const rq=cur.remItem.q||cur.remQ;
  const isBlank=(rq.type==="mcq"&&(ans===null||ans===undefined))
    ||(rq.type==="short"&&!String(ans||"").trim())
    ||(rq.type==="tf"&&(!Array.isArray(ans)||ans.some(function(x){return x===null||x===undefined;})));
  if(isBlank&&!confirm("Em chưa chọn/nhập đủ đáp án cho câu vá lỗ hổng này.\nEm có chắc muốn nộp kiểm tra ngay không?")){
    return;
  }
  const gr=gradeSingleQuestionV81(cur.remItem,ans);
  s.remSubmitted=true;
  s.remUserAns=ans;
  s.remGraded=gr;
  if(rq.id&&s.state.attemptedIds.indexOf(rq.id)===-1)s.state.attemptedIds.push(rq.id);
  if(gr.fullCorrect)s.state.remediatedCount++;
  saveMasteryStateV81(s.state);
  renderSessionV81();
}

function retryRemediationV81(){
  if(!_activeSession)return;
  const s=_activeSession;
  const cur=s.remediationQueue[s.remIndex];
  if(!cur)return;
  const nextRem=findRemediationQuestionV81(cur.origQ,new Set(s.state.attemptedIds));
  if(nextRem){
    cur.remQ=nextRem;cur.remItem=prepareMasteryItemV95(nextRem,true);s.remSubmitted=false;s.remUserAns=null;s.remGraded=null;s.remRetryCount++;
    renderSessionV81();
  }else{
    nextRemediationOrPackV81();
  }
}

function nextRemediationOrPackV81(){
  if(!_activeSession)return;
  const s=_activeSession;
  if(s.remIndex+1<s.remediationQueue.length){
    s.remIndex++;s.remSubmitted=false;s.remUserAns=null;s.remGraded=null;s.remRetryCount=0;
    renderSessionV81();
  }else{
    startMasterySessionV81(s.state.grade,s.state.modeKey,s.state.targetId);
  }
}

function openEvidenceModalV81(grade,modeKey,targetId){
  const g=String(grade||(_activeSession&&_activeSession.state.grade)||getActiveGradeV81());
  const mk=String(modeKey||(_activeSession&&_activeSession.state.modeKey)||"chapter");
  const tid=String(targetId||(_activeSession&&_activeSession.state.targetId)||"ALL");
  const st=loadMasteryStateV81(g,mk,tid);
  const u=global.currentUser||{name:"Học sinh",cls:"—"};
  const is3P=isExam3PartModeV81(mk);
  const list=is3P?EXAM3P_LEVELS:UNIT_LEVELS;
  const lvInfo=st.maxLevelReached>0?list[st.maxLevelReached-1]:null;
  const accPct=st.totalAnswered>0?Math.round((st.totalCorrect/st.totalAnswered)*100):0;

  const modal=ensureModalV81();
  const titleEl=document.getElementById("v79-modal-header-title");
  const body=document.getElementById("v79-modal-body");
  if(titleEl)titleEl.textContent="📜 PHIẾU MINH CHỨNG NĂNG LỰC — "+getModeDisplayLabelV81(g,mk,tid);

  const histRows=(st.history||[]).slice().reverse().map(function(h,i){
    return "<tr>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;text-align:center;'>"+(i+1)+"</td>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;'>"+escV81(h.ts)+"</td>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;text-align:center;font-weight:700;'>Level "+h.lv+"</td>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;text-align:center;'>"+h.right+"/"+h.total+(h.score10!==undefined?(" ("+String(h.score10).replace(".",",")+"đ)"):"")+"</td>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;text-align:center;color:"+(h.passed?"#059669":"#d97706")+";font-weight:700;'>"+(h.passed?"✅ Vượt cấp":"🛠️ Cần vá")+"</td>"
    +"</tr>";
  }).join("");

  body.innerHTML=
    "<div style='padding:16px;border:2px solid #0f766e;border-radius:12px;background:#f0fdfa;'>"
      +"<div style='text-align:center;margin-bottom:10px;'>"
        +"<div style='font-size:0.82rem;font-weight:700;color:#0f766e;'>TRƯỜNG THPT AN PHÚ – TỔ TOÁN</div>"
        +"<div style='font-size:1.12rem;font-weight:900;color:#134e4a;'>PHIẾU MINH CHỨNG NĂNG LỰC — "+escV81(getModeDisplayLabelV81(g,mk,tid))+"</div>"
      +"</div>"
      +"<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-bottom:10px;font-size:0.85rem;'>"
        +"<div style='background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #99f6e4;'><b>Học sinh:</b> "+escV81(u.name||"Khách")+"<br><b>Lớp:</b> "+escV81(u.cls||"—")+"</div>"
        +"<div style='background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #99f6e4;'><b>Cấp độ đạt:</b> <span style='font-size:1.08rem;font-weight:900;color:#059669;'>Level "+st.maxLevelReached+"/10</span><br><small>"+(lvInfo?lvInfo.title:"Chưa vượt Level 1")+"</small></div>"
        +"<div style='background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #99f6e4;'><b>Số lượt luyện:</b> "+st.totalPacks+" lượt<br><b>Chính xác:</b> "+accPct+"% ("+st.totalCorrect+"/"+st.totalAnswered+")</div>"
        +"<div style='background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #99f6e4;'><b>Lỗ hổng đã vá:</b> <b style='color:#0284c7;'>"+st.remediatedCount+" kỹ năng</b><br><b>Quy đổi tham khảo:</b> "+st.maxLevelReached+",0/10</div>"
      +"</div>"
      +buildLadderBarHtmlV81(st.currentLevel,st.maxLevelReached,is3P)
      +(histRows
        ?("<table style='width:100%;border-collapse:collapse;font-size:0.82rem;background:#fff;margin-top:8px;'><thead><tr style='background:#ccfbf1;'><th style='padding:6px;border:1px solid #cbd5e1;'>#</th><th style='padding:6px;border:1px solid #cbd5e1;'>Thời gian</th><th style='padding:6px;border:1px solid #cbd5e1;'>Level</th><th style='padding:6px;border:1px solid #cbd5e1;'>Kết quả</th><th style='padding:6px;border:1px solid #cbd5e1;'>Trạng thái</th></tr></thead><tbody>"+histRows+"</tbody></table>")
        :"<div style='text-align:center;color:#64748b;font-size:0.84rem;padding:10px;'>Chưa có lượt luyện nào ở chế độ này.</div>")
    +"</div>"
    +"<div style='display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:12px;'>"
      +"<button type='button' class='btn btn-outline btn-sm' onclick='window.print()'>🖨️ In / Lưu PDF Minh chứng</button>"
      +"<button type='button' class='btn btn-success btn-sm' onclick=\"window.OTAP_V79.startSession('"+g+"','"+mk+"','"+tid+"')\">🚀 Luyện tiếp Level "+st.currentLevel+"</button>"
    +"</div>";
  modal.classList.remove("hidden");
}

function closeModalV81(){
  const m=document.getElementById("v79-mastery-modal");
  if(m)m.classList.add("hidden");
  if(_cooldownTimer){clearInterval(_cooldownTimer);_cooldownTimer=null;}
}

/* =========================================================================
   4. THẺ THÁP NĂNG LỰC TRONG TAB ÔN LUYỆN (ĐÚNG KHỐI 10/11/12 + 4 CHẾ ĐỘ)
   ========================================================================= */
function onBannerModeChangeV81(){
  const g=getActiveGradeV81();
  const modeSel=document.getElementById("v81-mode-sel");
  const targetSel=document.getElementById("v81-target-sel");
  const startBtn=document.getElementById("v81-btn-start-ladder");
  const ladderBox=document.getElementById("v81-banner-ladder");
  const subTxt=document.getElementById("v81-banner-sub");
  if(!modeSel||!targetSel)return;

  const mk=modeSel.value||"chapter";
  const chapters=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];

  if(mk==="chapter"){
    targetSel.style.display="";
    targetSel.innerHTML="<option value='ALL'>📚 Toàn Khối "+g+" (tất cả chương)</option>"
      +chapters.map(function(c){return "<option value='"+escV81(c.id)+"'>📂 "+escV81(c.title)+"</option>";}).join("");
  }else if(mk==="lesson"){
    targetSel.style.display="";
    let opts="";
    chapters.forEach(function(c){
      (c.lessons||[]).forEach(function(l){
        opts+="<option value='"+escV81(l.id)+"'>📄 "+escV81(c.title.split(".")[0])+" – "+escV81(l.title)+"</option>";
      });
    });
    targetSel.innerHTML=opts||"<option value='ALL'>Tất cả bài</option>";
  }else{
    targetSel.style.display="none";
    targetSel.innerHTML="<option value='ALL'>ALL</option>";
  }

  refreshBannerStateDisplayV81();
}

function refreshBannerStateDisplayV81(){
  const g=getActiveGradeV81();
  const modeSel=document.getElementById("v81-mode-sel");
  const targetSel=document.getElementById("v81-target-sel");
  const startBtn=document.getElementById("v81-btn-start-ladder");
  const ladderBox=document.getElementById("v81-banner-ladder");
  const subTxt=document.getElementById("v81-banner-sub");
  if(!modeSel)return;

  const mk=modeSel.value||"chapter";
  const tid=(targetSel&&targetSel.value)||"ALL";
  const st=loadMasteryStateV81(g,mk,tid);
  const is3P=isExam3PartModeV81(mk);

  if(startBtn)startBtn.textContent="🚀 Luyện Level "+st.currentLevel+"/10";
  if(ladderBox)ladderBox.innerHTML=buildLadderBarHtmlV81(st.currentLevel,st.maxLevelReached,is3P);
  if(subTxt){
    subTxt.innerHTML=is3P
      ?("Chế độ <b>3 Dạng thức (MCQ + Đúng/Sai + Trả lời ngắn)</b>: 8 → 12 → 16 → 22 câu chuẩn Bộ GD&amp;ĐT • Đạt <b>Level "+st.maxLevelReached+"/10</b> (đã vá <b>"+st.remediatedCount+"</b> lỗ hổng).")
      :("Gói <b>5 câu tăng dần NB → TH → VD</b> • Sai câu nào tự rút câu cùng dạng vá lỗ hổng • Đạt <b>Level "+st.maxLevelReached+"/10</b> (đã vá <b>"+st.remediatedCount+"</b> lỗ hổng).");
  }
}

function mountMasteryBannerInPracticePanelV81(){
  const panel=document.getElementById("panel-practice");
  if(!panel||panel.classList.contains("hidden"))return;
  const g=getActiveGradeV81();
  const old=document.getElementById("v79-practice-mastery-card");
  if(old)old.remove();

  const card=document.createElement("div");
  card.id="v79-practice-mastery-card";
  card.className="card";

  const access=(global.OTAP_V83&&typeof global.OTAP_V83.canCurrentUserAccessMastery==="function")
    ?global.OTAP_V83.canCurrentUserAccessMastery()
    :{allowed:true,reason:"",mode:"all"};

  if(!access.allowed&&global.OTAP_V83&&typeof global.OTAP_V83.renderLockedMasteryCardHtml==="function"){
    card.style.cssText="margin-bottom:12px;padding:14px 18px;background:#fef2f2;border:1.5px solid #fca5a5;";
    card.innerHTML=global.OTAP_V83.renderLockedMasteryCardHtml(g,access);
    panel.prepend(card);
    return;
  }

  card.style.cssText="margin-bottom:12px;padding:14px 18px;background:linear-gradient(135deg,#ecfdf5,#eff6ff);border:1.5px solid #34d399;";

  const tnOption=(g==="12")?"<option value='tot_nghiep'>🎓 Theo Tốt nghiệp THPT (3 dạng thức)</option>":"";
  const isAdm=Boolean(global.currentUser&&global.currentUser.role==="admin");
  const isStaff=Boolean(global.currentUser&&(global.currentUser.role==="admin"||global.currentUser.role==="teacher"));
  const shareBadge=(isAdm&&global.OTAP_V83&&typeof global.OTAP_V83.getShareSummaryBadge==="function")
    ?global.OTAP_V83.getShareSummaryBadge():null;
  const shareBadgeHtml=shareBadge
    ?("<span style='display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:800;background:"+shareBadge.bg+";border:1px solid "+shareBadge.bd+";color:"+shareBadge.fg+";'>"+escV81(shareBadge.txt)+"</span>")
    :"";
  const adminShareBtn=isAdm
    ?"<button type='button' class='btn btn-sm' style='background:#0f766e;color:#fff;font-weight:700;' onclick='window.OTAP_V83&&window.OTAP_V83.openMasteryShareModal()'>🔐 Chia sẻ Tháp</button>"
    :"";
  const staffGroupBtn=isStaff
    ?"<button type='button' class='btn btn-outline btn-sm' style='border-color:#0284c7;color:#0369a1;font-weight:700;' onclick='window.OTAP_V83&&window.OTAP_V83.openGroupsModal()'>👥 Nhóm HS</button>"
      +"<button type='button' id='v95-btn-mastery-auditor' class='btn btn-sm' style='background:#7c3aed;color:#fff;font-weight:800;' onclick='window.OTAP_V95&&window.OTAP_V95.openMasteryAuditorModal()'>🛡️ Rà soát câu Tháp</button>"
    :"";

  card.innerHTML=
    "<div style='display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;'>"
      +"<div style='flex:1;min-width:250px;'>"
        +"<div style='font-size:1rem;font-weight:900;color:#065f46;'>🏆 THÁP NĂNG LỰC 10 CẤP — TOÁN "+escV81(g)+" (LEVEL 1 → 10)"+shareBadgeHtml+"</div>"
        +"<div id='v81-banner-sub' style='font-size:0.82rem;color:#334155;margin-top:2px;'></div>"
      +"</div>"
      +"<div style='display:flex;gap:6px;flex-wrap:wrap;align-items:center;'>"
        +"<select id='v81-mode-sel' onchange='window.OTAP_V79.onModeChange()' style='max-width:210px;padding:5px 8px;border:1px solid #34d399;border-radius:7px;font-size:0.8rem;font-weight:700;background:#fff;'>"
          +"<option value='chapter'>📂 Theo Chương (Toán "+g+")</option>"
          +"<option value='lesson'>📄 Theo Bài học (Toán "+g+")</option>"
          +"<option value='hk1'>📅 Theo Học kì 1 (3 dạng thức)</option>"
          +"<option value='hk2'>📅 Theo Học kì 2 (3 dạng thức)</option>"
          +tnOption
        +"</select>"
        +"<select id='v81-target-sel' onchange='window.OTAP_V79.refreshBanner()' style='max-width:220px;padding:5px 8px;border:1px solid #93c5fd;border-radius:7px;font-size:0.8rem;font-weight:700;background:#fff;'></select>"
        +"<button type='button' id='v81-btn-start-ladder' class='btn btn-success btn-sm' style='font-weight:800;' onclick=\"window.OTAP_V79.startSession(window.OTAP_V79.getActiveGrade(), document.getElementById('v81-mode-sel').value, document.getElementById('v81-target-sel').value)\">🚀 Luyện Level 1/10</button>"
        +"<button type='button' class='btn btn-outline btn-sm' onclick=\"window.OTAP_V79.openEvidenceModal(window.OTAP_V79.getActiveGrade(), document.getElementById('v81-mode-sel').value, document.getElementById('v81-target-sel').value)\">📜 Phiếu Minh chứng</button>"
        +staffGroupBtn
        +adminShareBtn
      +"</div>"
    +"</div>"
    +"<div id='v81-banner-ladder'></div>";

  panel.prepend(card);
  onBannerModeChangeV81();
}

function installV81Hooks(){
  if(typeof global.openGradeFolder==="function"&&!global.openGradeFolder._v81GradeTracked){
    const origOpen=global.openGradeFolder;
    const wrapOpen=function(grade){
      _lastOpenedGradeV81=String(grade||"12");
      return origOpen.apply(this,arguments);
    };
    wrapOpen._v81GradeTracked=true;
    global.openGradeFolder=wrapOpen;
  }

  if(typeof global.renderPracticePanel==="function"&&!global.renderPracticePanel._v81Wrapped){
    const origPrac=global.renderPracticePanel;
    const wrapPrac=function(){
      const r=origPrac.apply(this,arguments);
      setTimeout(mountMasteryBannerInPracticePanelV81,30);
      return r;
    };
    wrapPrac._v81Wrapped=true;
    global.renderPracticePanel=wrapPrac;
  }
}

installV81Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV81Hooks();
    mountMasteryBannerInPracticePanelV81();
  });
}else{
  mountMasteryBannerInPracticePanelV81();
}

global.OTAP_V79={
  version:"93.0-mastery-ladder-verified-grading",
  getActiveGrade:getActiveGradeV81,
  onModeChange:onBannerModeChangeV81,
  refreshBanner:refreshBannerStateDisplayV81,
  remountBanner:mountMasteryBannerInPracticePanelV81,
  startSession:startMasterySessionV81,
  submitPack:submitPackV81,
  startRemediation:startRemediationV81,
  submitRemediation:submitRemediationV81,
  retryRemediation:retryRemediationV81,
  nextRemediationOrPack:nextRemediationOrPackV81,
  reportQuestionBug:reportMasteryQuestionBugV95,
  prepareMasteryItem:prepareMasteryItemV95,
  gradeSingleQuestion:gradeSingleQuestionV81,
  nextPack:function(){if(_activeSession)startMasterySessionV81(_activeSession.state.grade,_activeSession.state.modeKey,_activeSession.state.targetId);},
  openEvidenceModal:openEvidenceModalV81,
  closeModal:closeModalV81
};
})(window);;

/* === MODULE: v69_groups_and_mastery_access.js === */
(function(global){
"use strict";

/* =========================================================================
   V83 — QUẢN LÝ NHÓM HỌC SINH (GV/ADMIN) & PHÂN QUYỀN CHIA SẺ THÁP NĂNG LỰC
   1. Giáo viên & Admin tạo Nhóm học sinh và thêm HS cụ thể vào nhóm:
      • Chọn trực tiếp từ Danh sách Lớp của trường (getStudentRosterMap)
      • Thêm nhanh 1 HS (Họ tên + Lớp + Email/SĐT)
      • Dán nhanh danh sách nhiều HS cùng lúc
      • Đồng bộ lên GitHub (ngan-hang-de/student_groups.json) & localStorage
   2. Admin phân quyền Chia sẻ bộ Tháp Năng Lực 10 Cấp:
      • 🔒 Không chia sẻ (chỉ Admin dùng)
      • 🌐 Chia sẻ công khai cho tất cả (GV + HS)
      • 🎯 Chia sẻ có chọn lọc (kết hợp linh hoạt 4 đối tượng):
          - Theo Nhóm HS cụ thể
          - Theo Giáo viên cụ thể (GV1..GV10 / GV khác + tự động mở cho HS thuộc nhóm của GV đó)
          - Theo Học sinh cụ thể (Họ tên | Lớp)
          - Theo Học sinh đăng ký Email hoặc Số điện thoại (tất cả HS đã đăng ký HOẶC danh sách Email/SĐT cụ thể)
      • Đồng bộ lên GitHub (ngan-hang-de/mastery_share_config.json) & localStorage
   ========================================================================= */

const GROUPS_LS_KEY="OTAP_STUDENT_GROUPS_V83";
const SHARE_LS_KEY="OTAP_MASTERY_SHARE_CFG_V83";
const CONTACT_LS_KEY="OTAP_STUDENT_CONTACT_V83";

const GROUPS_GH_PATH="ngan-hang-de/student_groups.json";
const SHARE_GH_PATH="ngan-hang-de/mastery_share_config.json";

const SKKN_CODES=["GV1","GV2","GV3","GV4","GV5","GV6","GV7","GV8","GV9","GV10"];

let _remoteSyncedV83=false;
let _remoteSyncPromiseV83=null;
let _activeGroupIdV83="";

function escV83(s){
  return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function normTextV83(s){
  return String(s||"").trim().toLowerCase().replace(/\s+/g," ");
}

function normClassV83(s){
  return String(s||"").trim().toUpperCase().replace(/\s+/g,"");
}

function normContactV83(raw){
  const s=String(raw||"").trim().toLowerCase();
  if(!s)return "";
  if(s.indexOf("@")>=0)return s.replace(/\s+/g,"");
  // Chuẩn hóa số điện thoại Việt Nam (+84... -> 0...)
  let digits=s.replace(/[^\d+]/g,"");
  if(digits.startsWith("+84"))digits="0"+digits.slice(3);
  else if(digits.startsWith("84")&&digits.length>=10)digits="0"+digits.slice(2);
  return digits.replace(/[^\d]/g,"");
}

function isValidEmailOrPhoneV83(raw){
  const s=String(raw||"").trim();
  if(!s)return false;
  if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))return true;
  const p=normContactV83(s);
  return /^0\d{8,10}$/.test(p);
}

function isAdminV83(){
  return Boolean(global.currentUser&&global.currentUser.role==="admin");
}

function isTeacherV83(){
  return Boolean(global.currentUser&&global.currentUser.role==="teacher");
}

function isStaffV83(){
  return isAdminV83()||isTeacherV83();
}

function getCurrentOwnerMetaV83(){
  const u=global.currentUser||{};
  if(u.role==="admin")return {ownerId:"ADMIN",ownerLabel:"Admin THPT An Phú"};
  const code=String(u.accountCode||"").trim().toUpperCase();
  if(code)return {ownerId:code,ownerLabel:u.name||code};
  const em=String(u.email||"").trim().toLowerCase();
  if(em)return {ownerId:em,ownerLabel:u.name||em};
  const nm=String(u.name||"GV").trim();
  return {ownerId:normTextV83(nm)||"gv",ownerLabel:nm};
}

function getRepoAndTokenV83(){
  let saved={};
  try{saved=JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}")||{};}catch(_){}
  const repo=(document.getElementById("gh-sync-repo")&&document.getElementById("gh-sync-repo").value||saved.repo||"TinhHoa2026/on-tap-toan-an-phu").trim();
  const token=(document.getElementById("gh-sync-token")&&document.getElementById("gh-sync-token").value||saved.token||"").trim();
  return {repo:repo,token:token};
}

function toBase64Utf8V83(str){
  return btoa(unescape(encodeURIComponent(str)));
}

async function putJsonToGitHubV83(path,dataObj,commitMsg){
  const cfg=getRepoAndTokenV83();
  if(!cfg.token)return {ok:false,noToken:true};
  const apiUrl="https://api.github.com/repos/"+cfg.repo+"/contents/"+path;
  let sha="";
  try{
    const gr=await fetch(apiUrl,{
      headers:{"Authorization":"token "+cfg.token,"Accept":"application/vnd.github.v3+json"},
      cache:"no-store"
    });
    if(gr.ok){
      const gd=await gr.json();
      if(gd&&gd.sha)sha=gd.sha;
    }
  }catch(_){}
  const body={
    message:commitMsg||("Update "+path),
    content:toBase64Utf8V83(JSON.stringify(dataObj,null,2))
  };
  if(sha)body.sha=sha;
  const pr=await fetch(apiUrl,{
    method:"PUT",
    headers:{
      "Authorization":"token "+cfg.token,
      "Accept":"application/vnd.github.v3+json",
      "Content-Type":"application/json"
    },
    body:JSON.stringify(body)
  });
  if(!pr.ok){
    const txt=await pr.text().catch(function(){return "";});
    throw new Error("GitHub HTTP "+pr.status+": "+txt.slice(0,180));
  }
  return {ok:true};
}

function downloadJsonV83(filename,obj){
  try{
    const blob=new Blob([JSON.stringify(obj,null,2)],{type:"application/json;charset=utf-8"});
    const a=document.createElement("a");
    a.href=URL.createObjectURL(blob);
    a.download=filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},400);
  }catch(_){}
}

/* =========================================================================
   1. LƯU TRỮ & ĐỒNG BỘ NHÓM HỌC SINH + CẤU HÌNH CHIA SẺ THÁP NĂNG LỰC
   ========================================================================= */
function defaultGroupsStoreV83(){
  return {groups:[],updatedTs:0};
}

function readGroupsStoreV83(){
  try{
    const raw=JSON.parse(localStorage.getItem(GROUPS_LS_KEY)||"null");
    if(raw&&Array.isArray(raw.groups))return raw;
  }catch(_){}
  return defaultGroupsStoreV83();
}

function writeGroupsStoreV83(store){
  const clean={
    groups:Array.isArray(store&&store.groups)?store.groups:[],
    updatedTs:Number(store&&store.updatedTs)||Date.now()
  };
  try{localStorage.setItem(GROUPS_LS_KEY,JSON.stringify(clean));}catch(_){}
  global._otapStudentGroupsV83=clean;
  return clean;
}

function getAllGroupsV83(){
  if(global._otapStudentGroupsV83&&Array.isArray(global._otapStudentGroupsV83.groups)){
    return global._otapStudentGroupsV83.groups;
  }
  return readGroupsStoreV83().groups;
}

function defaultShareCfgV83(){
  return {
    mode:"all", // "none" | "all" | "targeted"
    allowedGroupIds:[],
    allowedTeachers:[],
    autoIncludeTeacherGroups:true,
    allowedStudents:[], // [{name, cls}]
    allowAllRegisteredContacts:false,
    allowedContacts:[], // normalized emails / phones
    updatedTs:0,
    updatedAt:"",
    updatedBy:"Admin"
  };
}

function readShareCfgV83(){
  try{
    const raw=JSON.parse(localStorage.getItem(SHARE_LS_KEY)||"null");
    if(raw&&typeof raw==="object")return Object.assign(defaultShareCfgV83(),raw);
  }catch(_){}
  return defaultShareCfgV83();
}

function writeShareCfgV83(cfg){
  const merged=Object.assign(defaultShareCfgV83(),cfg||{});
  try{localStorage.setItem(SHARE_LS_KEY,JSON.stringify(merged));}catch(_){}
  global._otapMasteryShareCfgV83=merged;
  return merged;
}

function getShareCfgV83(){
  if(global._otapMasteryShareCfgV83&&typeof global._otapMasteryShareCfgV83==="object"){
    return global._otapMasteryShareCfgV83;
  }
  const loc=readShareCfgV83();
  global._otapMasteryShareCfgV83=loc;
  return loc;
}

function getSavedStudentContactV83(){
  try{
    const u=global.currentUser||{};
    const key=CONTACT_LS_KEY+"_"+normTextV83(u.name||"guest")+"_"+normClassV83(u.cls||"");
    const saved=JSON.parse(localStorage.getItem(key)||"null");
    if(saved&&typeof saved==="object")return saved;
    const anySaved=JSON.parse(localStorage.getItem(CONTACT_LS_KEY+"_LAST")||"null");
    if(anySaved&&typeof anySaved==="object")return anySaved;
  }catch(_){}
  return {email:"",phone:""};
}

function saveStudentContactV83(email,phone){
  const u=global.currentUser||{};
  const payload={email:String(email||"").trim(),phone:String(phone||"").trim(),ts:Date.now()};
  try{
    const key=CONTACT_LS_KEY+"_"+normTextV83(u.name||"guest")+"_"+normClassV83(u.cls||"");
    localStorage.setItem(key,JSON.stringify(payload));
    localStorage.setItem(CONTACT_LS_KEY+"_LAST",JSON.stringify(payload));
  }catch(_){}
  if(global.currentUser){
    if(payload.email)global.currentUser.email=payload.email;
    if(payload.phone)global.currentUser.phone=payload.phone;
  }
}

async function fetchRemoteV83(force){
  if(_remoteSyncedV83&&!force)return;
  if(_remoteSyncPromiseV83&&!force)return _remoteSyncPromiseV83;

  _remoteSyncPromiseV83=(async function(){
    const repo=getRepoAndTokenV83().repo;
    const ts=Date.now();

    async function fetchOne(path){
      const urls=[
        "https://raw.githubusercontent.com/"+repo+"/main/"+path+"?v="+ts,
        path+"?v="+ts
      ];
      for(let i=0;i<urls.length;i++){
        try{
          const r=await fetch(urls[i],{cache:"no-store"});
          if(r.ok){
            const d=await r.json();
            if(d&&typeof d==="object")return d;
          }
        }catch(_){}
      }
      return null;
    }

    const [remoteGroups,remoteShare]=await Promise.all([
      fetchOne(GROUPS_GH_PATH),
      fetchOne(SHARE_GH_PATH)
    ]);

    if(remoteGroups&&Array.isArray(remoteGroups.groups)){
      const loc=readGroupsStoreV83();
      if(Number(remoteGroups.updatedTs||0)>=Number(loc.updatedTs||0)){
        writeGroupsStoreV83(remoteGroups);
      }
    }
    if(remoteShare&&typeof remoteShare.mode==="string"){
      const locS=readShareCfgV83();
      if(Number(remoteShare.updatedTs||0)>=Number(locS.updatedTs||0)){
        writeShareCfgV83(remoteShare);
      }
    }

    _remoteSyncedV83=true;
    _remoteSyncPromiseV83=null;
    refreshMasteryAndAdminUiV83();
  })();

  return _remoteSyncPromiseV83;
}

function refreshMasteryAndAdminUiV83(){
  try{
    const prac=document.getElementById("panel-practice");
    if(prac&&!prac.classList.contains("hidden")&&global.OTAP_V79&&typeof global.OTAP_V79.remountBanner==="function"){
      global.OTAP_V79.remountBanner();
    }else if(prac&&!prac.classList.contains("hidden")&&typeof global.renderPracticePanel==="function"){
      // Không re-render toàn bộ practice để tránh giật; chỉ cập nhật nếu có remountBanner
    }
  }catch(_){}
  renderAdminMasteryShareBarV83();
}

/* =========================================================================
   2. BỘ KIỂM TRA QUYỀN TRUY CẬP THÁP NĂNG LỰC (ACCESS GATE)
   ========================================================================= */
function getCurrentUserContactsV83(){
  const u=global.currentUser||{};
  const saved=getSavedStudentContactV83();
  const list=[];
  [u.email,u.phone,u.sdt,saved.email,saved.phone].forEach(function(val){
    const n=normContactV83(val);
    if(n&&list.indexOf(n)<0)list.push(n);
  });
  return list;
}

function studentMatchesEntryV83(user,entry){
  if(!entry)return false;
  const uName=normTextV83(user.name||"");
  const uCls=normClassV83(user.cls||"");
  const uContacts=getCurrentUserContactsV83();

  // Khớp theo email hoặc số điện thoại nếu entry có contact
  const eContact=normContactV83(entry.contact||entry.email||entry.phone||"");
  if(eContact&&uContacts.indexOf(eContact)>=0)return true;

  // Khớp theo Họ tên (+ Lớp nếu entry có ghi lớp)
  const eName=normTextV83(entry.name||"");
  const eCls=normClassV83(entry.cls||"");
  if(eName&&uName&&eName===uName){
    if(!eCls||!uCls||eCls===uCls)return true;
  }
  return false;
}

function teacherMatchesAllowedV83(user,allowedList){
  if(!Array.isArray(allowedList)||!allowedList.length)return false;
  const candidates=[
    String(user.accountCode||"").trim().toLowerCase(),
    normTextV83(user.name||""),
    normContactV83(user.email||"")
  ].filter(Boolean);
  return allowedList.some(function(raw){
    const k=String(raw||"").trim().toLowerCase();
    return k&&candidates.some(function(c){return c===k||c.indexOf("("+k+")")>=0;});
  });
}

function canCurrentUserAccessMasteryV83(){
  const u=global.currentUser||{};
  const cfg=getShareCfgV83();

  // Admin luôn có toàn quyền
  if(u.role==="admin"){
    return {allowed:true,reason:"Quản trị viên (Toàn quyền)",mode:cfg.mode};
  }
  if(cfg.mode==="none"){
    return {allowed:false,reason:"Admin hiện đang tắt chia sẻ bộ Tháp Năng Lực 10 Cấp.",mode:"none",allowContactVerify:false};
  }
  if(cfg.mode==="all"){
    return {allowed:true,reason:"Đang mở công khai cho toàn trường",mode:"all"};
  }

  // Chế độ "targeted" (Chia sẻ có chọn lọc)
  const groups=getAllGroupsV83();
  const allowedGroupIds=Array.isArray(cfg.allowedGroupIds)?cfg.allowedGroupIds:[];
  const allowedTeachers=Array.isArray(cfg.allowedTeachers)?cfg.allowedTeachers:[];
  const allowedStudents=Array.isArray(cfg.allowedStudents)?cfg.allowedStudents:[];
  const allowedContacts=Array.isArray(cfg.allowedContacts)?cfg.allowedContacts.map(normContactV83).filter(Boolean):[];

  // 1. Nếu là Giáo viên
  if(u.role==="teacher"){
    if(teacherMatchesAllowedV83(u,allowedTeachers)){
      return {allowed:true,reason:"Giáo viên được Admin cấp quyền chia sẻ",mode:"targeted"};
    }
    return {
      allowed:false,
      reason:"Tài khoản Giáo viên này chưa nằm trong danh sách được Admin chia sẻ Tháp Năng Lực.",
      mode:"targeted",
      allowContactVerify:false
    };
  }

  // 2. Nếu là Học sinh — kiểm tra 4 kênh chia sẻ
  // 2a. Theo Nhóm cụ thể được chia sẻ
  for(let i=0;i<groups.length;i++){
    const grp=groups[i];
    if(!grp)continue;
    const isGrpAllowed=allowedGroupIds.indexOf(grp.id)>=0
      ||(cfg.autoIncludeTeacherGroups&&allowedTeachers.some(function(t){
        return normTextV83(t)===normTextV83(grp.ownerId||"")||normTextV83(t)===normTextV83(grp.ownerLabel||"");
      }));
    if(isGrpAllowed&&Array.isArray(grp.members)){
      if(grp.members.some(function(m){return studentMatchesEntryV83(u,m);})){
        return {allowed:true,reason:"Thuộc nhóm được chia sẻ: "+grp.name,mode:"targeted"};
      }
    }
  }

  // 2b. Theo Học sinh cụ thể
  if(allowedStudents.some(function(st){return studentMatchesEntryV83(u,st);})){
    return {allowed:true,reason:"Học sinh được Admin cấp quyền trực tiếp",mode:"targeted"};
  }

  // 2c. Theo Email / Số điện thoại đã đăng ký
  const userContacts=getCurrentUserContactsV83();
  if(cfg.allowAllRegisteredContacts&&userContacts.length>0){
    return {allowed:true,reason:"Học sinh đã xác thực Email/SĐT ("+userContacts[0]+")",mode:"targeted"};
  }
  if(allowedContacts.length>0&&userContacts.some(function(c){return allowedContacts.indexOf(c)>=0;})){
    return {allowed:true,reason:"Khớp Email/SĐT được Admin chia sẻ",mode:"targeted"};
  }

  const canTryContact=Boolean(cfg.allowAllRegisteredContacts||allowedContacts.length>0||allowedGroupIds.length>0);
  return {
    allowed:false,
    reason:"Tháp Năng Lực hiện chỉ chia sẻ cho các nhóm / học sinh được Admin chọn.",
    mode:"targeted",
    allowContactVerify:canTryContact
  };
}

function getShareSummaryBadgeV83(){
  const cfg=getShareCfgV83();
  if(cfg.mode==="none")return {bg:"#fef2f2",bd:"#fca5a5",fg:"#991b1b",txt:"🔒 Không chia sẻ (Chỉ Admin)"};
  if(cfg.mode==="all")return {bg:"#ecfdf5",bd:"#6ee7b7",fg:"#065f46",txt:"🌐 Đang chia sẻ Công khai (Tất cả GV & HS)"};
  const parts=[];
  if((cfg.allowedGroupIds||[]).length)parts.push(cfg.allowedGroupIds.length+" nhóm");
  if((cfg.allowedTeachers||[]).length)parts.push(cfg.allowedTeachers.length+" GV");
  if((cfg.allowedStudents||[]).length)parts.push(cfg.allowedStudents.length+" HS");
  if(cfg.allowAllRegisteredContacts)parts.push("Mọi HS đăng ký Email/SĐT");
  else if((cfg.allowedContacts||[]).length)parts.push(cfg.allowedContacts.length+" Email/SĐT");
  return {
    bg:"#fffbeb",bd:"#fcd34d",fg:"#92400e",
    txt:"🎯 Chia sẻ có chọn lọc ("+(parts.length?parts.join(" • "):"Chưa chọn đối tượng")+")"
  };
}

function renderLockedMasteryCardHtmlV83(grade,access){
  const contactBox=access.allowContactVerify
    ?("<div style='margin-top:10px;padding:10px 12px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;'>"
        +"<div style='font-size:0.8rem;color:#334155;font-weight:700;width:100%;'>📧 Hoặc xác thực Email / Số điện thoại để mở khóa Tháp Năng Lực:</div>"
        +"<input id='v83-student-contact-inp' type='text' placeholder='Nhập Email (VD: an@gmail.com) hoặc SĐT (VD: 0912345678)...' style='flex:1;min-width:220px;padding:6px 10px;border:1px solid #94a3b8;border-radius:6px;font-size:0.84rem;'>"
        +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V83.verifyStudentContact()'>🔓 Xác nhận & Mở khóa</button>"
      +"</div>"
      +"<div id='v83-contact-verify-msg' style='font-size:0.79rem;margin-top:5px;'></div>")
    :"";

  return "<div style='display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;'>"
    +"<div>"
      +"<div style='font-size:0.96rem;font-weight:900;color:#991b1b;'>🔒 THÁP NĂNG LỰC 10 CẤP — TOÁN "+escV83(grade)+" (CHƯA MỞ CHIA SẺ)</div>"
      +"<div style='font-size:0.83rem;color:#475569;margin-top:3px;'>"+escV83(access.reason)+"</div>"
    +"</div>"
  +"</div>"+contactBox;
}

function verifyStudentContactV83(){
  const inp=document.getElementById("v83-student-contact-inp");
  const msg=document.getElementById("v83-contact-verify-msg");
  const raw=(inp&&inp.value||"").trim();
  if(!isValidEmailOrPhoneV83(raw)){
    if(msg){msg.style.color="#dc2626";msg.textContent="⚠️ Vui lòng nhập đúng định dạng Email (có @) hoặc Số điện thoại (9–11 chữ số, bắt đầu bằng 0 hoặc +84).";}
    return;
  }
  const isEmail=raw.indexOf("@")>=0;
  saveStudentContactV83(isEmail?raw:"",isEmail?"":normContactV83(raw));
  const check=canCurrentUserAccessMasteryV83();
  if(check.allowed){
    if(msg){msg.style.color="#059669";msg.textContent="✅ Xác thực thành công! Đang mở khóa Tháp Năng Lực...";}
    setTimeout(function(){
      if(global.OTAP_V79&&typeof global.OTAP_V79.remountBanner==="function"){
        global.OTAP_V79.remountBanner();
      }
    },250);
  }else{
    if(msg){msg.style.color="#dc2626";msg.textContent="❌ Email/SĐT này chưa có trong danh sách được chia sẻ. Em hãy báo GV bộ môn thêm vào nhóm nhé.";}
  }
}

/* =========================================================================
   3. MODAL QUẢN LÝ NHÓM HỌC SINH (GV TẠO NHÓM & ADD HS CỤ THỂ)
   ========================================================================= */
function getRosterMapV83(){
  if(typeof global.getStudentRosterMap==="function"){
    try{
      const m=global.getStudentRosterMap();
      if(m&&typeof m==="object")return m;
    }catch(_){}
  }
  return {};
}

function getVisibleGroupsForCurrentStaffV83(){
  const all=getAllGroupsV83();
  if(isAdminV83())return all;
  const me=getCurrentOwnerMetaV83();
  return all.filter(function(g){
    return g&&normTextV83(g.ownerId||"")===normTextV83(me.ownerId);
  });
}

function ensureGroupsModalV83(){
  let m=document.getElementById("v83-groups-modal");
  if(m)return m;
  m=document.createElement("div");
  m.id="v83-groups-modal";
  m.className="modal-backdrop hidden";
  m.style.zIndex="1370";
  m.onclick=function(e){if(e.target===m)m.classList.add("hidden");};
  m.innerHTML=
    "<div class='modal-box' style='max-width:960px;width:96%;max-height:92vh;overflow-y:auto;padding:18px 20px;'>"
      +"<div style='display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:1.5px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;'>"
        +"<div>"
          +"<div style='font-size:1.05rem;font-weight:900;color:#0f172a;'>👥 QUẢN LÝ NHÓM HỌC SINH (GIÁO VIÊN / ADMIN)</div>"
          +"<div style='font-size:0.79rem;color:#475569;'>Tạo nhóm ôn tập và thêm học sinh cụ thể từ danh sách lớp hoặc nhập tay (kèm Email/SĐT).</div>"
        +"</div>"
        +"<div style='display:flex;gap:6px;align-items:center;'>"
          +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V83.syncGroupsToGitHub()'>☁️ Đồng bộ lên GitHub</button>"
          +"<button type='button' class='btn btn-ghost btn-sm' onclick=\"document.getElementById('v83-groups-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
      +"</div>"
      +"<div id='v83-groups-body'></div>"
    +"</div>";
  document.body.appendChild(m);
  return m;
}

function openGroupsModalV83(){
  if(!isStaffV83()){
    alert("Chức năng này dành cho Giáo viên và Admin.");
    return;
  }
  const m=ensureGroupsModalV83();
  m.classList.remove("hidden");
  renderGroupsModalBodyV83();
}

function renderGroupsModalBodyV83(){
  const body=document.getElementById("v83-groups-body");
  if(!body)return;
  const groups=getVisibleGroupsForCurrentStaffV83();
  if(!_activeGroupIdV83||!groups.some(function(g){return g.id===_activeGroupIdV83;})){
    _activeGroupIdV83=groups.length?groups[0].id:"";
  }
  const activeGrp=groups.find(function(g){return g.id===_activeGroupIdV83;})||null;
  const roster=getRosterMapV83();
  const classNames=Object.keys(roster).sort();

  const groupListHtml=groups.length
    ?groups.map(function(g){
      const isAct=g.id===_activeGroupIdV83;
      const cnt=Array.isArray(g.members)?g.members.length:0;
      return "<div onclick=\"window.OTAP_V83.selectGroup('"+escV83(g.id)+"')\" style='cursor:pointer;padding:9px 11px;border-radius:8px;margin-bottom:6px;border:1.5px solid "+(isAct?"#2563eb":"#e2e8f0")+";background:"+(isAct?"#eff6ff":"#fff")+";'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;'>"
          +"<div style='font-weight:800;font-size:0.86rem;color:#0f172a;'>"+escV83(g.name)+"</div>"
          +"<span style='font-size:0.74rem;font-weight:800;background:#dbeafe;color:#1d4ed8;padding:2px 7px;border-radius:999px;'>"+cnt+" HS</span>"
        +"</div>"
        +"<div style='font-size:0.74rem;color:#64748b;margin-top:2px;'>Khối "+escV83(g.grade||"Chung")+" • Tạo bởi: "+escV83(g.ownerLabel||g.ownerId||"GV")+"</div>"
      +"</div>";
    }).join("")
    :"<div style='padding:14px;text-align:center;color:#64748b;font-size:0.83rem;border:1px dashed #cbd5e1;border-radius:8px;'>Chưa có nhóm nào. Hãy tạo nhóm đầu tiên ở ô bên trên!</div>";

  let rightHtml="";
  if(activeGrp){
    const members=Array.isArray(activeGrp.members)?activeGrp.members:[];
    const memberRows=members.length
      ?members.map(function(mem,idx){
        return "<tr>"
          +"<td style='padding:5px 8px;border:1px solid #e2e8f0;text-align:center;'>"+(idx+1)+"</td>"
          +"<td style='padding:5px 8px;border:1px solid #e2e8f0;font-weight:700;'>"+escV83(mem.name)+"</td>"
          +"<td style='padding:5px 8px;border:1px solid #e2e8f0;text-align:center;'>"+escV83(mem.cls||"—")+"</td>"
          +"<td style='padding:5px 8px;border:1px solid #e2e8f0;font-size:0.78rem;color:#0369a1;'>"+escV83(mem.contact||"—")+"</td>"
          +"<td style='padding:5px 8px;border:1px solid #e2e8f0;text-align:center;'>"
            +"<button type='button' class='btn btn-danger btn-sm' style='padding:2px 7px;font-size:0.72rem;' onclick=\"window.OTAP_V83.removeMember('"+escV83(activeGrp.id)+"',"+idx+")\">Xóa</button>"
          +"</td>"
        +"</tr>";
      }).join("")
      :"<tr><td colspan='5' style='padding:12px;text-align:center;color:#64748b;'>Nhóm chưa có học sinh nào. Hãy chọn từ Danh sách Lớp hoặc nhập tay bên dưới.</td></tr>";

    rightHtml=
      "<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0;'>"
        +"<div>"
          +"<div style='font-size:0.98rem;font-weight:900;color:#1e3a8a;'>📌 "+escV83(activeGrp.name)+" ("+members.length+" học sinh)</div>"
          +"<div style='font-size:0.77rem;color:#64748b;'>Mã nhóm: <code>"+escV83(activeGrp.id)+"</code> • Chủ nhóm: "+escV83(activeGrp.ownerLabel||activeGrp.ownerId)+"</div>"
        +"</div>"
        +"<button type='button' class='btn btn-danger btn-sm' onclick=\"window.OTAP_V83.deleteGroup('"+escV83(activeGrp.id)+"')\">🗑️ Xóa nhóm này</button>"
      +"</div>"

      // Cách A: Chọn từ danh sách lớp của trường
      +"<div style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;margin-bottom:10px;'>"
        +"<div style='font-weight:800;font-size:0.84rem;color:#0f172a;margin-bottom:6px;'>🏫 Cách 1: Chọn học sinh từ Danh sách Lớp của trường</div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px;'>"
          +"<select id='v83-roster-cls-sel' onchange='window.OTAP_V83.renderRosterStudents()' style='padding:5px 8px;border:1px solid #94a3b8;border-radius:6px;font-size:0.83rem;font-weight:700;'>"
            +"<option value=''>-- Chọn Lớp ("+classNames.length+" lớp) --</option>"
            +classNames.map(function(c){return "<option value='"+escV83(c)+"'>Lớp "+escV83(c)+" ("+(roster[c]||[]).length+" HS)</option>";}).join("")
          +"</select>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V83.toggleAllRosterChecks(true)'>☑ Chọn cả lớp</button>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V83.toggleAllRosterChecks(false)'>☐ Bỏ chọn</button>"
          +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V83.addCheckedRosterToGroup()'>➕ Thêm HS đã chọn vào nhóm</button>"
        +"</div>"
        +"<div id='v83-roster-students-box' style='max-height:150px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(185px,1fr));gap:4px;font-size:0.8rem;'>"
          +"<div style='color:#64748b;grid-column:1/-1;'>Chọn một lớp ở ô trên để tick chọn học sinh.</div>"
        +"</div>"
      +"</div>"

      // Cách B: Thêm nhanh 1 HS hoặc dán nhiều dòng
      +"<div style='background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:10px 12px;margin-bottom:10px;'>"
        +"<div style='font-weight:800;font-size:0.84rem;color:#065f46;margin-bottom:6px;'>✍️ Cách 2: Thêm trực tiếp học sinh cụ thể (Họ tên + Lớp + Email/SĐT)</div>"
        +"<div style='display:grid;grid-template-columns:1.3fr 0.7fr 1.2fr auto;gap:6px;align-items:center;'>"
          +"<input id='v83-add-st-name' type='text' placeholder='Họ và tên HS (VD: Nguyễn Văn An)' style='padding:6px 8px;border:1px solid #86efac;border-radius:6px;font-size:0.82rem;'>"
          +"<input id='v83-add-st-cls' type='text' placeholder='Lớp (12A1)' style='padding:6px 8px;border:1px solid #86efac;border-radius:6px;font-size:0.82rem;'>"
          +"<input id='v83-add-st-contact' type='text' placeholder='Email hoặc SĐT (tùy chọn)' style='padding:6px 8px;border:1px solid #86efac;border-radius:6px;font-size:0.82rem;'>"
          +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V83.addSingleMember()'>➕ Thêm</button>"
        +"</div>"
        +"<details style='margin-top:6px;'>"
          +"<summary style='cursor:pointer;font-size:0.78rem;color:#047857;font-weight:700;'>📋 Hoặc dán nhanh nhiều học sinh (mỗi dòng: Họ tên | Lớp | Email hoặc SĐT)</summary>"
          +"<textarea id='v83-bulk-members-txt' rows='3' placeholder='Nguyễn Văn An | 12A1 | 0912345678\nTrần Thị Bình | 12A1 | binh@gmail.com' style='width:100%;margin-top:5px;padding:6px;border:1px solid #86efac;border-radius:6px;font-size:0.8rem;'></textarea>"
          +"<button type='button' class='btn btn-primary btn-sm' style='margin-top:4px;' onclick='window.OTAP_V83.addBulkMembers()'>📥 Thêm tất cả dòng đã dán</button>"
        +"</details>"
      +"</div>"

      // Bảng thành viên hiện có
      +"<div style='max-height:240px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;'>"
        +"<table style='width:100%;border-collapse:collapse;font-size:0.82rem;background:#fff;'>"
          +"<thead><tr style='background:#f1f5f9;'><th style='padding:6px;border:1px solid #e2e8f0;width:36px;'>#</th><th style='padding:6px;border:1px solid #e2e8f0;text-align:left;'>Họ và tên</th><th style='padding:6px;border:1px solid #e2e8f0;width:72px;'>Lớp</th><th style='padding:6px;border:1px solid #e2e8f0;text-align:left;'>Email / SĐT</th><th style='padding:6px;border:1px solid #e2e8f0;width:62px;'>Xóa</th></tr></thead>"
          +"<tbody>"+memberRows+"</tbody>"
        +"</table>"
      +"</div>";
  }else{
    rightHtml="<div style='padding:30px;text-align:center;color:#64748b;'>👈 Hãy tạo hoặc chọn một nhóm bên trái để thêm học sinh.</div>";
  }

  body.innerHTML=
    "<div style='display:grid;grid-template-columns:minmax(240px,280px) 1fr;gap:14px;align-items:start;'>"
      +"<div>"
        +"<div style='background:#eff6ff;border:1.5px solid #93c5fd;border-radius:10px;padding:10px;margin-bottom:10px;'>"
          +"<div style='font-weight:800;font-size:0.84rem;color:#1e40af;margin-bottom:6px;'>➕ Tạo nhóm học sinh mới</div>"
          +"<input id='v83-new-grp-name' type='text' placeholder='Tên nhóm (VD: Ôn TN 12A1)...' style='width:100%;padding:6px 8px;border:1px solid #93c5fd;border-radius:6px;font-size:0.83rem;margin-bottom:6px;box-sizing:border-box;'>"
          +"<div style='display:flex;gap:6px;'>"
            +"<select id='v83-new-grp-grade' style='flex:1;padding:5px 7px;border:1px solid #93c5fd;border-radius:6px;font-size:0.81rem;'>"
              +"<option value='12'>Khối 12</option><option value='11'>Khối 11</option><option value='10'>Khối 10</option><option value='Chung'>Liên khối</option>"
            +"</select>"
            +"<button type='button' class='btn btn-primary btn-sm' onclick='window.OTAP_V83.createGroup()'>Tạo nhóm</button>"
          +"</div>"
        +"</div>"
        +"<div style='font-weight:800;font-size:0.82rem;color:#334155;margin-bottom:6px;'>Danh sách nhóm ("+groups.length+")</div>"
        +"<div style='max-height:420px;overflow-y:auto;'>"+groupListHtml+"</div>"
      +"</div>"
      +"<div>"+rightHtml+"</div>"
    +"</div>"
    +"<div id='v83-groups-sync-status' style='font-size:0.8rem;margin-top:10px;font-weight:700;'></div>";
}

function createGroupV83(){
  const name=(document.getElementById("v83-new-grp-name")&&document.getElementById("v83-new-grp-name").value||"").trim();
  const grade=(document.getElementById("v83-new-grp-grade")&&document.getElementById("v83-new-grp-grade").value)||"12";
  if(!name){alert("Vui lòng nhập tên nhóm!");return;}
  const store=readGroupsStoreV83();
  const me=getCurrentOwnerMetaV83();
  const newGrp={
    id:"GRP_"+Date.now()+"_"+Math.floor(Math.random()*900+100),
    name:name,
    grade:grade,
    ownerId:me.ownerId,
    ownerLabel:me.ownerLabel,
    members:[],
    createdAt:new Date().toLocaleString("vi-VN")
  };
  store.groups.unshift(newGrp);
  store.updatedTs=Date.now();
  writeGroupsStoreV83(store);
  _activeGroupIdV83=newGrp.id;
  renderGroupsModalBodyV83();
}

function selectGroupV83(id){
  _activeGroupIdV83=String(id||"");
  renderGroupsModalBodyV83();
}

function deleteGroupV83(id){
  if(!confirm("Xóa nhóm này khỏi danh sách?"))return;
  const store=readGroupsStoreV83();
  store.groups=store.groups.filter(function(g){return g&&g.id!==id;});
  store.updatedTs=Date.now();
  writeGroupsStoreV83(store);
  if(_activeGroupIdV83===id)_activeGroupIdV83="";
  renderGroupsModalBodyV83();
}

function renderRosterStudentsV83(){
  const clsSel=document.getElementById("v83-roster-cls-sel");
  const box=document.getElementById("v83-roster-students-box");
  if(!clsSel||!box)return;
  const cls=clsSel.value;
  if(!cls){
    box.innerHTML="<div style='color:#64748b;grid-column:1/-1;'>Chọn một lớp ở ô trên để tick chọn học sinh.</div>";
    return;
  }
  const roster=getRosterMapV83();
  const list=roster[cls]||[];
  if(!list.length){
    box.innerHTML="<div style='color:#64748b;grid-column:1/-1;'>Không tìm thấy danh sách học sinh của lớp này.</div>";
    return;
  }
  box.innerHTML=list.map(function(name,idx){
    return "<label style='display:flex;align-items:center;gap:5px;padding:3px 6px;background:#fff;border:1px solid #e2e8f0;border-radius:5px;cursor:pointer;'>"
      +"<input type='checkbox' class='v83-roster-chk' value='"+escV83(name)+"' data-cls='"+escV83(cls)+"'>"
      +"<span>"+(idx+1)+". "+escV83(name)+"</span>"
    +"</label>";
  }).join("");
}

function toggleAllRosterChecksV83(checked){
  document.querySelectorAll(".v83-roster-chk").forEach(function(cb){cb.checked=Boolean(checked);});
}

function pushMembersToActiveGroupV83(newMembers){
  if(!_activeGroupIdV83||!newMembers.length)return 0;
  const store=readGroupsStoreV83();
  const grp=store.groups.find(function(g){return g&&g.id===_activeGroupIdV83;});
  if(!grp)return 0;
  if(!Array.isArray(grp.members))grp.members=[];
  let added=0;
  newMembers.forEach(function(m){
    const nm=String(m.name||"").trim();
    const cl=normClassV83(m.cls||"");
    const ct=String(m.contact||"").trim();
    if(!nm&&!ct)return;
    const dup=grp.members.some(function(ex){
      if(ct&&ex.contact&&normContactV83(ex.contact)===normContactV83(ct))return true;
      return nm&&normTextV83(ex.name)===normTextV83(nm)&&normClassV83(ex.cls)===cl;
    });
    if(!dup){
      grp.members.push({name:nm||ct,cls:cl,contact:ct});
      added++;
    }
  });
  if(added>0){
    store.updatedTs=Date.now();
    writeGroupsStoreV83(store);
  }
  renderGroupsModalBodyV83();
  return added;
}

function addCheckedRosterToGroupV83(){
  const items=[];
  document.querySelectorAll(".v83-roster-chk:checked").forEach(function(cb){
    items.push({name:cb.value,cls:cb.getAttribute("data-cls")||"",contact:""});
  });
  if(!items.length){alert("Thầy/cô hãy tick chọn ít nhất 1 học sinh trong lớp.");return;}
  const added=pushMembersToActiveGroupV83(items);
  const st=document.getElementById("v83-groups-sync-status");
  if(st){st.style.color="#059669";st.textContent="✅ Đã thêm +"+added+" học sinh vào nhóm! (Bấm '☁️ Đồng bộ lên GitHub' để áp dụng cho mọi máy).";}
}

function addSingleMemberV83(){
  const name=(document.getElementById("v83-add-st-name")&&document.getElementById("v83-add-st-name").value||"").trim();
  const cls=(document.getElementById("v83-add-st-cls")&&document.getElementById("v83-add-st-cls").value||"").trim();
  const contact=(document.getElementById("v83-add-st-contact")&&document.getElementById("v83-add-st-contact").value||"").trim();
  if(!name&&!contact){alert("Vui lòng nhập Họ tên hoặc Email/SĐT học sinh.");return;}
  pushMembersToActiveGroupV83([{name:name,cls:cls,contact:contact}]);
}

function addBulkMembersV83(){
  const raw=(document.getElementById("v83-bulk-members-txt")&&document.getElementById("v83-bulk-members-txt").value||"").trim();
  if(!raw){alert("Vui lòng dán ít nhất 1 dòng học sinh.");return;}
  const lines=raw.split(/\r?\n/).map(function(l){return l.trim();}).filter(Boolean);
  const items=lines.map(function(line){
    const parts=line.split(/[|,\t]/).map(function(p){return p.trim();});
    return {name:parts[0]||"",cls:parts[1]||"",contact:parts[2]||""};
  });
  const added=pushMembersToActiveGroupV83(items);
  alert("✅ Đã thêm +"+added+" học sinh mới vào nhóm!");
}

function removeMemberV83(grpId,idx){
  const store=readGroupsStoreV83();
  const grp=store.groups.find(function(g){return g&&g.id===grpId;});
  if(!grp||!Array.isArray(grp.members))return;
  grp.members.splice(idx,1);
  store.updatedTs=Date.now();
  writeGroupsStoreV83(store);
  renderGroupsModalBodyV83();
}

async function syncGroupsToGitHubV83(){
  const store=readGroupsStoreV83();
  store.updatedTs=Date.now();
  writeGroupsStoreV83(store);
  const st=document.getElementById("v83-groups-sync-status");
  if(st){st.style.color="#0369a1";st.textContent="⏳ Đang đồng bộ danh sách Nhóm học sinh lên GitHub...";}
  try{
    const res=await putJsonToGitHubV83(GROUPS_GH_PATH,store,"Cap nhat Nhom hoc sinh ("+store.groups.length+" nhom)");
    if(res.noToken){
      if(st){st.style.color="#b45309";st.textContent="⚠️ Đã lưu trên máy này (chưa có GitHub Token để đẩy tự động).";}
      if(confirm("Đã lưu nhóm trên trình duyệt này. Chưa có GitHub Token để đẩy tự động.\nBấm OK để tải file student_groups.json (đẩy vào ngan-hang-de/ trên GitHub).")){
        downloadJsonV83("student_groups.json",store);
      }
      return;
    }
    if(st){st.style.color="#059669";st.textContent="✅ Đã đồng bộ thành công "+store.groups.length+" nhóm lên GitHub!";}
    alert("✅ Đã đồng bộ "+store.groups.length+" nhóm học sinh lên GitHub thành công!");
  }catch(err){
    if(st){st.style.color="#dc2626";st.textContent="❌ Lỗi đồng bộ: "+err.message;}
  }
}

/* =========================================================================
   4. MODAL PHÂN QUYỀN CHIA SẺ THÁP NĂNG LỰC (CHỈ ADMIN)
   ========================================================================= */
function ensureMasteryShareModalV83(){
  let m=document.getElementById("v83-share-modal");
  if(m)return m;
  m=document.createElement("div");
  m.id="v83-share-modal";
  m.className="modal-backdrop hidden";
  m.style.zIndex="1380";
  m.onclick=function(e){if(e.target===m)m.classList.add("hidden");};
  m.innerHTML=
    "<div class='modal-box' style='max-width:840px;width:96%;max-height:92vh;overflow-y:auto;padding:18px 20px;'>"
      +"<div style='display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:1.5px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;'>"
        +"<div>"
          +"<div style='font-size:1.05rem;font-weight:900;color:#0f172a;'>🔐 PHÂN QUYỀN CHIA SẺ BỘ THÁP NĂNG LỰC 10 CẤP (ADMIN)</div>"
          +"<div style='font-size:0.79rem;color:#475569;'>Chọn Không chia sẻ, Công khai, hoặc Chia sẻ cụ thể theo Nhóm / GV / Học sinh / Email hoặc Số điện thoại.</div>"
        +"</div>"
        +"<button type='button' class='btn btn-ghost btn-sm' onclick=\"document.getElementById('v83-share-modal').classList.add('hidden')\">✖ Đóng</button>"
      +"</div>"
      +"<div id='v83-share-body'></div>"
    +"</div>";
  document.body.appendChild(m);
  return m;
}

function openMasteryShareModalV83(){
  if(!isAdminV83()){
    alert("🔒 Chỉ Admin mới có quyền cấu hình chia sẻ Tháp Năng Lực.");
    return;
  }
  const m=ensureMasteryShareModalV83();
  m.classList.remove("hidden");
  renderMasteryShareModalBodyV83();
}

function renderMasteryShareModalBodyV83(){
  const body=document.getElementById("v83-share-body");
  if(!body)return;
  const cfg=getShareCfgV83();
  const groups=getAllGroupsV83();
  const roster=getRosterMapV83();
  const classNames=Object.keys(roster).sort();

  const allowedGrpSet=new Set(cfg.allowedGroupIds||[]);
  const allowedTeacherUpper=new Set((cfg.allowedTeachers||[]).map(function(x){return String(x||"").trim().toUpperCase();}));
  const extraTeachers=(cfg.allowedTeachers||[]).filter(function(x){return SKKN_CODES.indexOf(String(x||"").trim().toUpperCase())<0;});

  const grpChecksHtml=groups.length
    ?groups.map(function(g){
      const cnt=Array.isArray(g.members)?g.members.length:0;
      return "<label style='display:flex;align-items:center;gap:6px;padding:6px 9px;background:#fff;border:1px solid #cbd5e1;border-radius:7px;cursor:pointer;font-size:0.82rem;'>"
        +"<input type='checkbox' class='v83-sh-grp' value='"+escV83(g.id)+"' "+(allowedGrpSet.has(g.id)?"checked":"")+">"
        +"<span><b>"+escV83(g.name)+"</b> ("+cnt+" HS • "+escV83(g.ownerLabel||g.ownerId)+")</span>"
      +"</label>";
    }).join("")
    :"<div style='color:#64748b;font-size:0.81rem;'>Chưa có nhóm học sinh nào. Bấm <b>👥 Tạo / Quản lý Nhóm HS</b> để tạo nhóm.</div>";

  const teacherChecksHtml=SKKN_CODES.map(function(code){
    return "<label style='display:inline-flex;align-items:center;gap:4px;padding:4px 8px;background:#fff;border:1px solid #cbd5e1;border-radius:6px;cursor:pointer;font-size:0.8rem;font-weight:700;'>"
      +"<input type='checkbox' class='v83-sh-gv' value='"+code+"' "+(allowedTeacherUpper.has(code)?"checked":"")+">"
      +code
    +"</label>";
  }).join("");

  const studentsText=(cfg.allowedStudents||[]).map(function(s){
    return s.cls?(s.name+" | "+s.cls):s.name;
  }).join("\n");

  const contactsText=(cfg.allowedContacts||[]).join("\n");

  body.innerHTML=
    "<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin-bottom:14px;'>"
      +"<label style='display:flex;align-items:flex-start;gap:8px;padding:10px 12px;border-radius:10px;cursor:pointer;border:2px solid "+(cfg.mode==="none"?"#dc2626":"#e2e8f0")+";background:"+(cfg.mode==="none"?"#fef2f2":"#fff")+";'>"
        +"<input type='radio' name='v83-share-mode' value='none' "+(cfg.mode==="none"?"checked":"")+" onchange='window.OTAP_V83.onShareModeRadio()'>"
        +"<div><div style='font-weight:800;color:#991b1b;font-size:0.87rem;'>🔒 Không chia sẻ</div><div style='font-size:0.75rem;color:#64748b;'>Chỉ duy nhất Admin sử dụng Tháp Năng Lực.</div></div>"
      +"</label>"
      +"<label style='display:flex;align-items:flex-start;gap:8px;padding:10px 12px;border-radius:10px;cursor:pointer;border:2px solid "+(cfg.mode==="all"?"#059669":"#e2e8f0")+";background:"+(cfg.mode==="all"?"#ecfdf5":"#fff")+";'>"
        +"<input type='radio' name='v83-share-mode' value='all' "+(cfg.mode==="all"?"checked":"")+" onchange='window.OTAP_V83.onShareModeRadio()'>"
        +"<div><div style='font-weight:800;color:#065f46;font-size:0.87rem;'>🌐 Chia sẻ Công khai</div><div style='font-size:0.75rem;color:#64748b;'>Tất cả Giáo viên & Học sinh đều dùng được.</div></div>"
      +"</label>"
      +"<label style='display:flex;align-items:flex-start;gap:8px;padding:10px 12px;border-radius:10px;cursor:pointer;border:2px solid "+(cfg.mode==="targeted"?"#d97706":"#e2e8f0")+";background:"+(cfg.mode==="targeted"?"#fffbeb":"#fff")+";'>"
        +"<input type='radio' name='v83-share-mode' value='targeted' "+(cfg.mode==="targeted"?"checked":"")+" onchange='window.OTAP_V83.onShareModeRadio()'>"
        +"<div><div style='font-weight:800;color:#92400e;font-size:0.87rem;'>🎯 Chia sẻ có chọn lọc</div><div style='font-size:0.75rem;color:#64748b;'>Chỉ mở cho Nhóm / GV / HS / Email–SĐT được chọn.</div></div>"
      +"</label>"
    +"</div>"

    +"<div id='v83-targeted-panel' style='display:"+(cfg.mode==="targeted"?"block":"none")+";'>"
      // 1. Nhóm HS
      +"<div style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:11px 13px;margin-bottom:10px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;flex-wrap:wrap;gap:6px;'>"
          +"<div style='font-weight:800;font-size:0.86rem;color:#1e3a8a;'>1️⃣ Chia sẻ theo Nhóm Học sinh cụ thể:</div>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V83.openGroupsModal()'>👥 Tạo / Quản lý Nhóm HS</button>"
        +"</div>"
        +"<div style='display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:6px;'>"+grpChecksHtml+"</div>"
      +"</div>"

      // 2. Giáo viên cụ thể
      +"<div style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:11px 13px;margin-bottom:10px;'>"
        +"<div style='font-weight:800;font-size:0.86rem;color:#1e3a8a;margin-bottom:6px;'>2️⃣ Chia sẻ cho Giáo viên cụ thể:</div>"
        +"<div style='display:flex;gap:6px;flex-wrap:wrap;margin-bottom:7px;'>"+teacherChecksHtml+"</div>"
        +"<input id='v83-sh-extra-gv' type='text' value='"+escV83(extraTeachers.join(", "))+"' placeholder='Thêm tên/email GV khác (cách nhau bằng dấu phẩy)...' style='width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:0.82rem;box-sizing:border-box;margin-bottom:6px;'>"
        +"<label style='display:flex;align-items:center;gap:6px;font-size:0.8rem;color:#0f766e;font-weight:700;cursor:pointer;'>"
          +"<input id='v83-sh-auto-gv-grp' type='checkbox' "+(cfg.autoIncludeTeacherGroups!==false?"checked":"")+">"
          +"<span>Tự động mở khóa cho toàn bộ Học sinh nằm trong các Nhóm do những GV được chọn tạo ra</span>"
        +"</label>"
      +"</div>"

      // 3. Học sinh cụ thể
      +"<div style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:11px 13px;margin-bottom:10px;'>"
        +"<div style='font-weight:800;font-size:0.86rem;color:#1e3a8a;margin-bottom:6px;'>3️⃣ Chia sẻ cho Học sinh cụ thể (Họ tên | Lớp):</div>"
        +"<div style='display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px;'>"
          +"<select id='v83-sh-pick-cls' onchange='window.OTAP_V83.populateShareStudentPick()' style='padding:5px 7px;border:1px solid #94a3b8;border-radius:6px;font-size:0.8rem;'>"
            +"<option value=''>+ Chọn nhanh từ Lớp...</option>"
            +classNames.map(function(c){return "<option value='"+escV83(c)+"'>Lớp "+escV83(c)+"</option>";}).join("")
          +"</select>"
          +"<select id='v83-sh-pick-st' style='padding:5px 7px;border:1px solid #94a3b8;border-radius:6px;font-size:0.8rem;min-width:190px;'><option value=''>-- Chọn HS --</option></select>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V83.appendPickedStudentToShare()'>➕ Thêm HS này</button>"
        +"</div>"
        +"<textarea id='v83-sh-students' rows='3' placeholder='Mỗi dòng 1 học sinh, VD:\nNguyễn Văn An | 12A1\nTrần Thị Bình | 11A2' style='width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:0.81rem;box-sizing:border-box;'>"+escV83(studentsText)+"</textarea>"
      +"</div>"

      // 4. Học sinh đăng ký Email / Số điện thoại
      +"<div style='background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:11px 13px;margin-bottom:10px;'>"
        +"<div style='font-weight:800;font-size:0.86rem;color:#065f46;margin-bottom:6px;'>4️⃣ Chia sẻ theo Học sinh đăng ký Email hoặc Số điện thoại:</div>"
        +"<label style='display:flex;align-items:center;gap:6px;font-size:0.82rem;color:#065f46;font-weight:700;cursor:pointer;margin-bottom:7px;'>"
          +"<input id='v83-sh-allow-all-contact' type='checkbox' "+(cfg.allowAllRegisteredContacts?"checked":"")+">"
          +"<span>Cho phép TẤT CẢ học sinh đã đăng ký / xác thực Email hoặc Số điện thoại được vào luyện Tháp</span>"
        +"</label>"
        +"<div style='font-size:0.78rem;color:#334155;margin-bottom:4px;'>Hoặc chỉ cấp phép cho danh sách <b>Email / Số điện thoại cụ thể</b> bên dưới (mỗi dòng 1 email hoặc SĐT):</div>"
        +"<textarea id='v83-sh-contacts' rows='3' placeholder='hocsinh01@gmail.com\n0912345678\n0987654321' style='width:100%;padding:6px 8px;border:1px solid #86efac;border-radius:6px;font-size:0.81rem;box-sizing:border-box;'>"+escV83(contactsText)+"</textarea>"
      +"</div>"
    +"</div>"

    +"<div id='v83-share-status' style='font-size:0.81rem;font-weight:700;margin-bottom:10px;'></div>"
    +"<div style='display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;'>"
      +"<button type='button' class='btn btn-ghost btn-sm' onclick=\"document.getElementById('v83-share-modal').classList.add('hidden')\">Hủy</button>"
      +"<button type='button' class='btn btn-success btn-sm' style='font-weight:800;' onclick='window.OTAP_V83.saveMasteryShareConfig()'>💾 Lưu & Đồng bộ Phân quyền</button>"
    +"</div>";
}

function onShareModeRadioV83(){
  const sel=document.querySelector("input[name='v83-share-mode']:checked");
  const mode=sel?sel.value:"all";
  const panel=document.getElementById("v83-targeted-panel");
  if(panel)panel.style.display=(mode==="targeted")?"block":"none";
}

function populateShareStudentPickV83(){
  const cls=(document.getElementById("v83-sh-pick-cls")&&document.getElementById("v83-sh-pick-cls").value)||"";
  const stSel=document.getElementById("v83-sh-pick-st");
  if(!stSel)return;
  const roster=getRosterMapV83();
  const list=roster[cls]||[];
  stSel.innerHTML="<option value=''>-- Chọn HS ("+list.length+") --</option>"
    +list.map(function(n){return "<option value='"+escV83(n)+"'>"+escV83(n)+"</option>";}).join("");
}

function appendPickedStudentToShareV83(){
  const cls=(document.getElementById("v83-sh-pick-cls")&&document.getElementById("v83-sh-pick-cls").value)||"";
  const name=(document.getElementById("v83-sh-pick-st")&&document.getElementById("v83-sh-pick-st").value)||"";
  const ta=document.getElementById("v83-sh-students");
  if(!name||!ta){alert("Hãy chọn Lớp và Học sinh trước.");return;}
  const line=cls?(name+" | "+cls):name;
  const cur=ta.value.trim();
  if(cur.split(/\r?\n/).some(function(l){return normTextV83(l)===normTextV83(line);}))return;
  ta.value=cur?(cur+"\n"+line):line;
}

async function saveMasteryShareConfigV83(){
  if(!isAdminV83())return;
  const sel=document.querySelector("input[name='v83-share-mode']:checked");
  const mode=sel?sel.value:"all";

  const allowedGroupIds=[];
  document.querySelectorAll(".v83-sh-grp:checked").forEach(function(cb){allowedGroupIds.push(cb.value);});

  const allowedTeachers=[];
  document.querySelectorAll(".v83-sh-gv:checked").forEach(function(cb){allowedTeachers.push(cb.value);});
  const extraGvRaw=(document.getElementById("v83-sh-extra-gv")&&document.getElementById("v83-sh-extra-gv").value||"").trim();
  if(extraGvRaw){
    extraGvRaw.split(/[,;\n]/).map(function(x){return x.trim();}).filter(Boolean).forEach(function(x){
      if(allowedTeachers.indexOf(x)<0)allowedTeachers.push(x);
    });
  }

  const autoIncludeTeacherGroups=Boolean(document.getElementById("v83-sh-auto-gv-grp")&&document.getElementById("v83-sh-auto-gv-grp").checked);

  const stRaw=(document.getElementById("v83-sh-students")&&document.getElementById("v83-sh-students").value||"").trim();
  const allowedStudents=stRaw?stRaw.split(/\r?\n/).map(function(line){
    const p=line.split(/[|,\t]/).map(function(x){return x.trim();});
    return {name:p[0]||"",cls:normClassV83(p[1]||"")};
  }).filter(function(x){return x.name;}):[];

  const allowAllRegisteredContacts=Boolean(document.getElementById("v83-sh-allow-all-contact")&&document.getElementById("v83-sh-allow-all-contact").checked);

  const ctRaw=(document.getElementById("v83-sh-contacts")&&document.getElementById("v83-sh-contacts").value||"").trim();
  const allowedContacts=ctRaw?ctRaw.split(/[\r\n,;]+/).map(normContactV83).filter(Boolean):[];

  const nowTs=Date.now();
  const newCfg={
    mode:mode,
    allowedGroupIds:allowedGroupIds,
    allowedTeachers:allowedTeachers,
    autoIncludeTeacherGroups:autoIncludeTeacherGroups,
    allowedStudents:allowedStudents,
    allowAllRegisteredContacts:allowAllRegisteredContacts,
    allowedContacts:allowedContacts,
    updatedTs:nowTs,
    updatedAt:new Date(nowTs).toLocaleString("vi-VN"),
    updatedBy:(global.currentUser&&global.currentUser.name)||"Admin"
  };

  writeShareCfgV83(newCfg);
  refreshMasteryAndAdminUiV83();

  const st=document.getElementById("v83-share-status");
  if(st){st.style.color="#0369a1";st.textContent="⏳ Đang đồng bộ cấu hình phân quyền Tháp Năng Lực lên GitHub...";}

  try{
    const res=await putJsonToGitHubV83(SHARE_GH_PATH,newCfg,"Cap nhat phan quyen chia se Thap Nang Luc ("+mode+")");
    if(res.noToken){
      if(st){st.style.color="#b45309";st.textContent="⚠️ Đã lưu trên máy này (chưa có GitHub Token để đồng bộ cho máy khác).";}
      if(confirm("Đã lưu phân quyền trên máy này. Chưa có GitHub Token để đẩy tự động.\nBấm OK để tải file mastery_share_config.json (upload vào ngan-hang-de/ trên GitHub).")){
        downloadJsonV83("mastery_share_config.json",newCfg);
      }
      return;
    }
    if(st){st.style.color="#059669";st.textContent="✅ Đã lưu & đồng bộ phân quyền Tháp Năng Lực lên GitHub thành công!";}
    alert("✅ Đã cập nhật phân quyền chia sẻ Tháp Năng Lực ("+getShareSummaryBadgeV83().txt+")!");
  }catch(err){
    if(st){st.style.color="#dc2626";st.textContent="❌ Lỗi đẩy GitHub: "+err.message;}
  }
}

/* =========================================================================
   5. GẮN NÚT TOPBAR "👥 Nhóm HS" (GV/ADMIN) & THANH QUẢN TRỊ CHIA SẺ THÁP
   ========================================================================= */
function mountStaffTopbarGroupButtonV83(){
  const bar=document.getElementById("staff-topbar-actions");
  if(!bar)return;
  let btn=document.getElementById("v83-btn-top-groups");
  if(!btn){
    btn=document.createElement("button");
    btn.id="v83-btn-top-groups";
    btn.type="button";
    btn.className="btn btn-outline btn-sm";
    btn.style.cssText="border-color:#0284c7;color:#0369a1;font-weight:700;";
    btn.textContent="👥 Nhóm HS";
    btn.title="Tạo nhóm và thêm học sinh cụ thể (GV & Admin)";
    btn.onclick=openGroupsModalV83;
    const roomBtn=document.getElementById("btn-top-room");
    if(roomBtn&&roomBtn.parentNode===bar){
      bar.insertBefore(btn,roomBtn.nextSibling);
    }else{
      bar.prepend(btn);
    }
  }
  btn.classList.toggle("hidden",!isStaffV83());
}

function renderAdminMasteryShareBarV83(){
  const admPanel=document.getElementById("view-admin-panel");
  if(!admPanel)return;
  const old=document.getElementById("v83-admin-mastery-share-bar");
  if(old)old.remove();
  if(!isAdminV83())return;

  const badge=getShareSummaryBadgeV83();
  const grpCount=getAllGroupsV83().length;
  const div=document.createElement("div");
  div.id="v83-admin-mastery-share-bar";
  div.style.cssText="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding:10px 14px;border-radius:10px;margin:10px 0;background:"+badge.bg+";border:1.5px solid "+badge.bd+";color:"+badge.fg+";";
  div.innerHTML=
    "<div style='font-size:0.84rem;line-height:1.45;'>"
      +"<div><b>🏆 PHÂN QUYỀN CHIA SẺ THÁP NĂNG LỰC 10 CẤP:</b> "+escV83(badge.txt)+"</div>"
      +"<div style='font-size:0.76rem;opacity:0.9;'>Hiện có <b>"+grpCount+"</b> nhóm học sinh. Admin có thể khóa, mở công khai hoặc chọn chính xác Nhóm / GV / HS / Email–SĐT.</div>"
    +"</div>"
    +"<div style='display:flex;gap:8px;flex-wrap:wrap;'>"
      +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V83.openGroupsModal()'>👥 Quản lý Nhóm HS ("+grpCount+")</button>"
      +"<button type='button' class='btn btn-primary btn-sm' onclick='window.OTAP_V83.openMasteryShareModal()'>🔐 Cấu hình Chia sẻ Tháp</button>"
    +"</div>";

  const v60Bar=admPanel.querySelector(".v60-admin-share-wrap-admin");
  if(v60Bar&&v60Bar.parentNode){
    v60Bar.parentNode.insertBefore(div,v60Bar.nextSibling);
  }else{
    admPanel.prepend(div);
  }
}

function installV83Hooks(){
  if(typeof global.applyRolePermissions==="function"&&!global.applyRolePermissions._v83Wrapped){
    const orig=global.applyRolePermissions;
    const wrap=function(){
      const r=orig.apply(this,arguments);
      mountStaffTopbarGroupButtonV83();
      fetchRemoteV83(false);
      return r;
    };
    wrap._v83Wrapped=true;
    global.applyRolePermissions=wrap;
  }
  if(typeof global.openAdminManagementView==="function"&&!global.openAdminManagementView._v83Wrapped){
    const origA=global.openAdminManagementView;
    const wrapA=function(){
      const r=origA.apply(this,arguments);
      setTimeout(renderAdminMasteryShareBarV83,80);
      return r;
    };
    wrapA._v83Wrapped=true;
    global.openAdminManagementView=wrapA;
  }
}

installV83Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV83Hooks();
    mountStaffTopbarGroupButtonV83();
    fetchRemoteV83(false);
  });
}else{
  mountStaffTopbarGroupButtonV83();
  fetchRemoteV83(false);
}

global.OTAP_V83={
  version:"83.0-groups-and-mastery-access",
  fetchRemote:fetchRemoteV83,
  canCurrentUserAccessMastery:canCurrentUserAccessMasteryV83,
  getShareSummaryBadge:getShareSummaryBadgeV83,
  renderLockedMasteryCardHtml:renderLockedMasteryCardHtmlV83,
  verifyStudentContact:verifyStudentContactV83,
  openGroupsModal:openGroupsModalV83,
  createGroup:createGroupV83,
  selectGroup:selectGroupV83,
  deleteGroup:deleteGroupV83,
  renderRosterStudents:renderRosterStudentsV83,
  toggleAllRosterChecks:toggleAllRosterChecksV83,
  addCheckedRosterToGroup:addCheckedRosterToGroupV83,
  addSingleMember:addSingleMemberV83,
  addBulkMembers:addBulkMembersV83,
  removeMember:removeMemberV83,
  syncGroupsToGitHub:syncGroupsToGitHubV83,
  openMasteryShareModal:openMasteryShareModalV83,
  onShareModeRadio:onShareModeRadioV83,
  populateShareStudentPick:populateShareStudentPickV83,
  appendPickedStudentToShare:appendPickedStudentToShareV83,
  saveMasteryShareConfig:saveMasteryShareConfigV83,
  getAllGroups:getAllGroupsV83
};
})(window);;

/* === MODULE: v73_v92_tf_level_and_btcc_fix.js === */
(function(global){
"use strict";

/* =========================================================================
   V92 — CHUẨN HÓA TOÀN DIỆN MỨC ĐỘ CÂU ĐÚNG/SAI (NB – TH – VD), BẢO VỆ BÀI
   TẬP CUỐI CHƯƠNG (_BTCC/_BT) & ĐỒNG BỘ MA TRẬN – NGÂN HÀNG – NẠP JSON
   ========================================================================= */

function stripPlainV92(html){
  return String(html||"")
    .replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/\$+/g," ")
    .replace(/\s+/g," ").trim();
}

function isEndOfChapterIdV92(lsId){
  return /_(?:BTCC|BT|ONTAP|CUOICHUONG)$/i.test(String(lsId||"").trim());
}

function resolveCanonicalLessonV92(grade,chapterId,lessonId){
  const tree=global.CURRICULUM_TREE||{};
  let g=String(grade||"").trim();
  let ch=String(chapterId||"").trim();
  let ls=String(lessonId||"").trim();

  const mLs=ls.match(/^T(10|11|12)_C(\d+)/i);
  const mCh=ch.match(/^T(10|11|12)_C(\d+)/i);
  if(mLs){
    if(!g)g=mLs[1];
    if(!ch||!ch.toUpperCase().startsWith("T"+g+"_"))ch="T"+mLs[1]+"_C"+mLs[2];
  }else if(mCh&&!g){
    g=mCh[1];
  }
  if(!tree[g])g=tree["12"]?"12":(Object.keys(tree)[0]||"12");

  const chs=(tree[g]&&Array.isArray(tree[g].chapters))?tree[g].chapters:[];
  if(!chs.length)return {grade:g,chapterId:ch,lessonId:ls};

  let chObj=chs.find(function(c){return c&&String(c.id||"").toUpperCase()===ch.toUpperCase();});
  if(!chObj&&ls){
    chObj=chs.find(function(c){
      return c&&Array.isArray(c.lessons)&&c.lessons.some(function(l){
        if(!l||!l.id)return false;
        const a=String(l.id).toUpperCase(),b=ls.toUpperCase();
        return a===b||a.replace(/_BTCC$/,"_BT")===b.replace(/_BTCC$/,"_BT");
      });
    });
  }
  if(!chObj)chObj=chs[0];
  ch=chObj.id;

  const lessons=Array.isArray(chObj.lessons)?chObj.lessons:[];
  let lsObj=lessons.find(function(l){return l&&String(l.id||"").toUpperCase()===ls.toUpperCase();});
  if(!lsObj&&ls){
    const lsNorm=ls.toUpperCase().replace(/_BTCC$/,"_BT");
    lsObj=lessons.find(function(l){
      return l&&String(l.id||"").toUpperCase().replace(/_BTCC$/,"_BT")===lsNorm;
    });
  }
  if(!lsObj&&isEndOfChapterIdV92(ls)){
    lsObj=lessons.find(function(l){
      return l&&(isEndOfChapterIdV92(l.id)||/cuối\s*chương|ôn\s*tập\s*chương/i.test(String(l.title||"")));
    });
  }
  if(!lsObj&&lessons.length)lsObj=lessons[0];
  ls=lsObj?lsObj.id:ls;
  return {grade:g,chapterId:ch,lessonId:ls};
}

function inferTfLevelFromContentV92(qObj){
  if(!qObj||typeof qObj!=="object")return "TH";
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");

  const mTag=rawQ.match(/\[\s*(NB|TH|VD|VDC)\s*\]/i);
  if(mTag){
    const t=mTag[1].toUpperCase();
    return t==="VDC"?"VD":t;
  }

  if(Array.isArray(qObj.statements)&&qObj.statements.length>0){
    let cNb=0,cTh=0,cVd=0;
    qObj.statements.forEach(function(st){
      if(!st)return;
      let sl=String(st.level||"").toUpperCase().trim();
      if(!sl){
        const sm=String(st.text||"").match(/\[\s*(NB|TH|VD|VDC)\s*\]/i);
        if(sm)sl=sm[1].toUpperCase();
      }
      if(sl==="NB")cNb++;
      else if(sl==="TH")cTh++;
      else if(sl==="VD"||sl==="VDC")cVd++;
    });
    if(cNb+cTh+cVd>0){
      // Chuẩn quy tắc GV: NB = 4 ý NB; TH = 2 NB + 2 TH; VD = 2 NB + 1 TH + 1 VD
      if(cVd>=1)return "VD";
      if(cTh>=1)return "TH";
      return "NB";
    }
  }

  const plainQ=stripPlainV92(rawQ);
  const plainAll=(plainQ+" "+stripPlainV92(rawSol)).toLowerCase();
  if(/(?:tối\s*ưu|chi\s*phí\s*thấp\s*nhất|lợi\s*nhuận\s*lớn\s*nhất|doanh\s*thu\s*lớn\s*nhất|vùng\s*phủ\s*sóng|mô\s*hình\s*hóa|hải\s*đăng|flycam|khinh\s*khí\s*cầu|cù\s*lao|ngoại\s*lệ)/i.test(plainAll)){
    return "VD";
  }

  const words=plainQ.split(/\s+/).filter(Boolean).length;
  const solWords=stripPlainV92(rawSol).split(/\s+/).filter(Boolean).length;
  if(words<=24&&solWords<=45&&!/tham\s*số\s*m|biện\s*luận|tìm\s*giá\s*trị\s*lớn\s*nhất|nhỏ\s*nhất/i.test(plainAll)){
    return "NB";
  }
  return "TH";
}

function normalizeLevelV92(rawLevel,qObj,fallback){
  const s=String(rawLevel||"").toUpperCase().trim();
  if(s==="NB"||s==="TH"||s==="VD")return s;
  if(s==="VDC"||s==="VDT")return "VD";
  if(qObj&&String(qObj.type||"").toLowerCase()==="tf"){
    return inferTfLevelFromContentV92(qObj);
  }
  const fb=String(fallback||"TH").toUpperCase().trim();
  return (fb==="NB"||fb==="TH"||fb==="VD")?fb:"TH";
}

function parseResilientQuestionJsonV92(rawTxt){
  let s=String(rawTxt||"").trim()
    .replace(/^```(?:json)?\s*/i,"")
    .replace(/```\s*$/i,"").trim();
  const tryParse=function(txt){
    try{return JSON.parse(txt);}catch(_){
      const fixed=String(txt||"")
        .replace(/:\s*True\b/g,":true")
        .replace(/:\s*False\b/g,":false")
        .replace(/:\s*None\b/g,":null")
        .replace(/,\s*([}\]])/g,"$1");
      return JSON.parse(fixed);
    }
  };
  let parsed=null;
  const mArr=s.match(/\[[\s\S]*\]/);
  const mObj=s.match(/\{[\s\S]*\}/);
  if(mObj&&(!mArr||mObj.index<mArr.index)){
    try{parsed=tryParse(mObj[0]);}catch(_){if(mArr)parsed=tryParse(mArr[0]);else throw _;}
  }else if(mArr){
    parsed=tryParse(mArr[0]);
  }else if(mObj){
    parsed=tryParse(mObj[0]);
  }else{
    throw new Error("Không tìm thấy mảng JSON [...] hoặc object JSON {...} hợp lệ.");
  }
  if(Array.isArray(parsed))return parsed;
  if(parsed&&typeof parsed==="object"){
    if(Array.isArray(parsed.questions))return parsed.questions;
    if(Array.isArray(parsed.items))return parsed.items;
    if(Array.isArray(parsed.data))return parsed.data;
    if(Array.isArray(parsed.results))return parsed.results;
    const arrKey=Object.keys(parsed).find(function(k){return Array.isArray(parsed[k])&&parsed[k].length>0&&typeof parsed[k][0]==="object";});
    if(arrKey)return parsed[arrKey];
    if(parsed.q||parsed.question||parsed.stem||parsed.de_bai)return [parsed];
  }
  return [];
}

function normalizeSingleQuestionV92(q,opts){
  if(!q||typeof q!=="object")return q;
  const o=opts||{};
  const tp=String(q.type||"mcq").toLowerCase().trim();
  q.type=["mcq","tf","short","essay"].indexOf(tp)>=0?tp:(Array.isArray(q.statements)&&q.statements.length>=2?"tf":"mcq");

  if(q.grade||q.chapterId||q.lessonId){
    const loc=resolveCanonicalLessonV92(q.grade,q.chapterId,q.lessonId);
    q.grade=loc.grade;
    q.chapterId=loc.chapterId;
    q.lessonId=loc.lessonId;
  }

  const curLv=String(q.level||"").toUpperCase().trim();
  if(curLv==="NB"||curLv==="TH"||curLv==="VD"){
    q.level=curLv;
  }else if(curLv==="VDC"||curLv==="VDT"){
    q.level="VD";
  }else if(o.inferEmpty!==false){
    q.level=normalizeLevelV92("",q,"TH");
  }
  q._v92NormDone=true;
  return q;
}

function installCoreAppMainFixesV92(){
  // 1A. REGISTER_QUESTIONS: chuẩn hóa _BT/_BTCC + bảo toàn NB/TH/VD cho Đúng/Sai
  if(typeof global.REGISTER_QUESTIONS==="function"&&!global.REGISTER_QUESTIONS._v92Wrapped){
    const origReg=global.REGISTER_QUESTIONS;
    const wrappedReg=function(qArray,opts){
      if(Array.isArray(qArray)){
        for(let i=0;i<qArray.length;i++){
          const q=qArray[i];
          if(q&&typeof q==="object"&&!q._v92NormDone)normalizeSingleQuestionV92(q,{inferEmpty:true});
        }
      }
      return origReg.call(this,qArray,opts);
    };
    wrappedReg._v92Wrapped=true;
    global.REGISTER_QUESTIONS=wrappedReg;
  }

  // 1B. otapResolveStrictQuestionLabel: GIỮ level Đúng/Sai & bảo vệ Bài tập cuối chương
  if(typeof global.otapResolveStrictQuestionLabel==="function"&&!global.otapResolveStrictQuestionLabel._v92Wrapped){
    const origResolve=global.otapResolveStrictQuestionLabel;
    const wrappedResolve=function(q,fallbackExamObj){
      const res=origResolve.apply(this,arguments);
      if(!res||!q)return res;
      if(String(res.type||q.type||"").toLowerCase()==="tf"){
        res.level=normalizeLevelV92(q.level||res.level,q,"TH");
      }
      const oldG=String(q.grade||"").trim();
      const oldCh=String(q.chapterId||"").toUpperCase().trim();
      const oldLs=String(q.lessonId||"").trim();
      if(oldLs&&(q._lockedLesson||isEndOfChapterIdV92(oldLs))){
        if((!oldG||oldG===String(res.grade))&&(!oldCh||oldCh===String(res.chapterId||"").toUpperCase())){
          const canon=resolveCanonicalLessonV92(res.grade,res.chapterId,oldLs);
          res.lessonId=canon.lessonId;
          res.chapterId=canon.chapterId;
        }
      }
      return res;
    };
    wrappedResolve._v92Wrapped=true;
    global.otapResolveStrictQuestionLabel=wrappedResolve;
  }

  // 1C. reclassifyQuestionBankForGrade: bảo toàn NB/TH/VD của Đúng/Sai & bảo toàn Bài tập cuối chương
  if(typeof global.reclassifyQuestionBankForGrade==="function"&&!global.reclassifyQuestionBankForGrade._v92Wrapped){
    const origReclass=global.reclassifyQuestionBankForGrade;
    const wrappedReclass=function(grade,silentMode){
      const snap=new Map();
      (global.ALL_QUESTIONS||[]).forEach(function(q){
        if(!q||!q.id)return;
        snap.set(q.id,{
          type:q.type,
          level:q.level,
          grade:q.grade,
          chapterId:q.chapterId,
          lessonId:q.lessonId,
          _lockedLesson:Boolean(q._lockedLesson),
          _lockedLevel:Boolean(q._lockedLevel)
        });
      });
      const ret=origReclass.apply(this,arguments);
      let restored=0;
      const restoreOne=function(q){
        if(!q||!q.id)return;
        const old=snap.get(q.id);
        if(!old)return;
        if(String(q.type||"").toLowerCase()==="tf"){
          const keepLv=normalizeLevelV92(old.level||q.level,q,"TH");
          if(q.level!==keepLv){q.level=keepLv;restored++;}
        }else if(old._lockedLevel&&old.level){
          q.level=old.level;
        }
        if(old.lessonId&&(old._lockedLesson||isEndOfChapterIdV92(old.lessonId))){
          if(String(q.grade)===String(old.grade)&&String(q.chapterId||"").toUpperCase()===String(old.chapterId||"").toUpperCase()){
            const cLoc=resolveCanonicalLessonV92(q.grade,q.chapterId,old.lessonId);
            if(q.lessonId!==cLoc.lessonId){q.lessonId=cLoc.lessonId;restored++;}
          }
        }
      };
      (global.ALL_QUESTIONS||[]).forEach(restoreOne);
      if(restored>0&&typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
        try{
          const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
          saved.forEach(restoreOne);
          global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
        }catch(_){}
      }
      return ret;
    };
    wrappedReclass._v92Wrapped=true;
    global.reclassifyQuestionBankForGrade=wrappedReclass;
  }

  // 1D. Cho phép chọn & lưu mức NB/TH/VD cho câu Đúng/Sai ngay trong hộp Sửa câu
  if(typeof global.toggleEditQuestionFieldsByType==="function"&&!global.toggleEditQuestionFieldsByType._v92Wrapped){
    const origT=global.toggleEditQuestionFieldsByType;
    const wrapT=function(){
      const r=origT.apply(this,arguments);
      const lvlEl=document.getElementById("eq-level");
      if(lvlEl){lvlEl.disabled=false;lvlEl.style.opacity="1";}
      return r;
    };
    wrapT._v92Wrapped=true;
    global.toggleEditQuestionFieldsByType=wrapT;
  }

  if(typeof global.openEditQuestionModal==="function"&&!global.openEditQuestionModal._v92Wrapped){
    const origOpenEdit=global.openEditQuestionModal;
    const wrapOpenEdit=function(qIdOrObj){
      const r=origOpenEdit.apply(this,arguments);
      try{
        const qId=String((document.getElementById("eq-id")&&document.getElementById("eq-id").value)||"").trim();
        const qObj=(qIdOrObj&&typeof qIdOrObj==="object")?qIdOrObj:((global.ALL_QUESTIONS||[]).find(function(x){return x&&String(x.id||"")===qId;})||global._editingQuestionBaseObj);
        const lvlEl=document.getElementById("eq-level");
        if(lvlEl&&qObj){
          lvlEl.disabled=false;
          lvlEl.value=normalizeLevelV92(qObj.level,qObj,"TH");
        }
      }catch(_){}
      return r;
    };
    wrapOpenEdit._v92Wrapped=true;
    global.openEditQuestionModal=wrapOpenEdit;
  }

  if(typeof global.saveEditedQuestionInBank==="function"&&!global.saveEditedQuestionInBank._v92Wrapped){
    const origSave=global.saveEditedQuestionInBank;
    const wrapSave=function(){
      const qId=String((document.getElementById("eq-id")&&document.getElementById("eq-id").value)||"").trim();
      const qType=String((document.getElementById("eq-type")&&document.getElementById("eq-type").value)||"mcq").toLowerCase();
      const chosenLvl=normalizeLevelV92(document.getElementById("eq-level")&&document.getElementById("eq-level").value,null,"TH");
      const chosenLs=String((document.getElementById("eq-lesson")&&document.getElementById("eq-lesson").value)||"").trim();

      const r=origSave.apply(this,arguments);

      try{
        if(qId&&qType==="tf"){
          const fixTarget=function(obj){
            if(!obj||String(obj.id||"")!==qId)return false;
            obj.level=chosenLvl;
            obj._lockedLevel=true;
            if(chosenLs){
              obj.lessonId=chosenLs;
              if(isEndOfChapterIdV92(chosenLs))obj._lockedLesson=true;
            }
            return true;
          };
          if(Array.isArray(global.ALL_QUESTIONS))global.ALL_QUESTIONS.forEach(fixTarget);
          if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
            const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
            let dirty=false;
            saved.forEach(function(item){if(fixTarget(item))dirty=true;});
            if(dirty)global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
            const pools=global.otapReadJson("AI_CLONED_EXAM_POOLS",{});
            let pDirty=false;
            Object.keys(pools||{}).forEach(function(exId){
              if(Array.isArray(pools[exId]))pools[exId].forEach(function(item){if(fixTarget(item))pDirty=true;});
            });
            if(pDirty)global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
          }
          if(typeof global.renderMatrixBuilderTable==="function"){
            const mb=document.getElementById("view-matrix-builder");
            if(mb&&!mb.classList.contains("hidden"))global.renderMatrixBuilderTable();
          }
          if(typeof global.renderQuestionBankTreePanel==="function"){
            const bp=document.getElementById("panel-bank");
            if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
          }
        }
      }catch(_){}
      return r;
    };
    wrapSave._v92Wrapped=true;
    global.saveEditedQuestionInBank=wrapSave;
  }

  // 1E. renderMatrixBuilderTable: chuẩn hóa nhanh (bỏ qua câu đã gắn _v92NormDone -> 0ms!)
  if(typeof global.renderMatrixBuilderTable==="function"&&!global.renderMatrixBuilderTable._v92Wrapped){
    const origMat=global.renderMatrixBuilderTable;
    const wrapMat=function(){
      if(Array.isArray(global.ALL_QUESTIONS)){
        global.ALL_QUESTIONS.forEach(function(q){
          if(q&&typeof q==="object"&&!q._v92NormDone&&(!q.level||q.type==="tf"||isEndOfChapterIdV92(q.lessonId))){
            normalizeSingleQuestionV92(q,{inferEmpty:true});
          }
        });
      }
      return origMat.apply(this,arguments);
    };
    wrapMat._v92Wrapped=true;
    global.renderMatrixBuilderTable=wrapMat;
  }

  // 1F. renderQuestionBankTreePanel: chuẩn hóa nhanh (bỏ qua câu đã gắn _v92NormDone -> 0ms!)
  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v92Wrapped){
    const origBank=global.renderQuestionBankTreePanel;
    const wrapBank=function(){
      if(Array.isArray(global.ALL_QUESTIONS)){
        global.ALL_QUESTIONS.forEach(function(q){
          if(q&&typeof q==="object"&&!q._v92NormDone&&(q.type==="tf"||isEndOfChapterIdV92(q.lessonId))){
            normalizeSingleQuestionV92(q,{inferEmpty:true});
          }
        });
      }
      const r=origBank.apply(this,arguments);
      setTimeout(decorateBankTfLevelBadgesV92,60);
      return r;
    };
    wrapBank._v92Wrapped=true;
    global.renderQuestionBankTreePanel=wrapBank;
  }
}

function decorateBankTfLevelBadgesV92(){
  const bp=document.getElementById("panel-bank");
  if(!bp||bp.classList.contains("hidden"))return;
  const g=String(global.selectedFolderGrade||"12");
  const qs=(global.ALL_QUESTIONS||[]).filter(function(q){return q&&String(q.grade)===g&&q.type==="tf";});
  if(!qs.length)return;

  const tfMap={};
  qs.forEach(function(q){
    const lid=String(q.lessonId||"");
    if(!tfMap[lid])tfMap[lid]={NB:0,TH:0,VD:0,tot:0};
    const lv=normalizeLevelV92(q.level,q,"TH");
    tfMap[lid][lv]++;
    tfMap[lid].tot++;
  });

  bp.querySelectorAll("button[onclick*='toggleLessonQuestionDrawer']").forEach(function(btn){
    const m=String(btn.getAttribute("onclick")||"").match(/toggleLessonQuestionDrawer\s*\([^,]+,\s*['"]([^'"]+)['"]/);
    if(!m)return;
    const st=tfMap[m[1]];
    if(!st||!st.tot)return;
    const row=btn.closest(".lesson-item, .lesson-row, .bank-lesson-row, div");
    const scope=row&&row.parentNode?row.parentNode:row;
    if(!scope)return;
    scope.querySelectorAll(".q-badge").forEach(function(b){
      if(/^ĐS:\s*\d+$/.test((b.textContent||"").trim())){
        b.textContent="ĐS: "+st.tot+" (NB:"+st.NB+"·TH:"+st.TH+"·VD:"+st.VD+")";
        b.title="Phân bố mức độ câu Đúng/Sai trong bài này: NB="+st.NB+", TH="+st.TH+", VD="+st.VD;
      }
    });
  });
}

function repairLegacyTfLevelsInBankV92(showAlert){
  let fixedLvl=0,fixedBtcc=0,totalTf=0;
  const fixArr=function(arr,countStats){
    if(!Array.isArray(arr))return false;
    let dirty=false;
    arr.forEach(function(q){
      if(!q||typeof q!=="object")return;
      const oldLs=String(q.lessonId||"");
      const oldLv=String(q.level||"").toUpperCase().trim();
      const loc=resolveCanonicalLessonV92(q.grade,q.chapterId,q.lessonId);
      if(loc.lessonId&&loc.lessonId!==oldLs){
        q.grade=loc.grade;q.chapterId=loc.chapterId;q.lessonId=loc.lessonId;
        dirty=true;
        if(countStats)fixedBtcc++;
      }
      if(String(q.type||"").toLowerCase()==="tf"){
        if(countStats)totalTf++;
        if(oldLv!=="NB"&&oldLv!=="TH"&&oldLv!=="VD"){
          q.level=normalizeLevelV92(oldLv,q,"TH");
          dirty=true;
          if(countStats)fixedLvl++;
        }
      }
    });
    return dirty;
  };

  fixArr(global.ALL_QUESTIONS,true);
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      if(fixArr(saved,false))global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
    }
  }catch(_){}

  if(typeof global.renderMatrixBuilderTable==="function"){
    const mb=document.getElementById("view-matrix-builder");
    if(mb&&!mb.classList.contains("hidden"))global.renderMatrixBuilderTable();
  }
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
  if(global.OTAP_V80&&typeof global.OTAP_V80.onChapterChange==="function"){
    try{global.OTAP_V80.onChapterChange();}catch(_){}
  }

  if(showAlert){
    alert(
      "✅ ĐÃ CHUẨN HÓA MỨC ĐỘ ĐÚNG/SAI & BÀI TẬP CUỐI CHƯƠNG!\n"
      +"• Tổng câu Đúng/Sai trong kho: "+totalTf+" câu\n"
      +"• Đã khôi phục/phân loại mức NB–TH–VD cho: "+fixedLvl+" câu ĐS bị rỗng nhãn\n"
      +"• Đã đồng bộ mã Bài tập cuối chương (_BT ↔ _BTCC): "+fixedBtcc+" câu\n"
      +"(Thầy có thể bấm Sửa từng câu Đúng/Sai để đổi mức NB / TH / VD bất cứ lúc nào!)"
    );
  }
  return {totalTf:totalTf,fixedLvl:fixedLvl,fixedBtcc:fixedBtcc};
}

function bootV92(){
  installCoreAppMainFixesV92();
  // V98 PERF: Không chạy quét toàn bộ kho đồng bộ ngay lúc mở trang (gây đơ điện thoại).
  // Chỉ chuẩn hóa nhẹ khi trình duyệt rảnh & người dùng là GV/Admin (hoặc khi mở Ma trận/Ngân hàng).
  const idleFn=global.requestIdleCallback||function(cb){return setTimeout(cb,2500);};
  idleFn(function(){
    installCoreAppMainFixesV92();
    const role=(global.currentUser&&global.currentUser.role)||"";
    if(role==="admin"||role==="teacher"){
      try{repairLegacyTfLevelsInBankV92(false);}catch(_){}
    }
  });
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",bootV92);
}else{
  bootV92();
}

global.OTAP_V92={
  version:"92.0-tf-level-btcc-and-json-builder-fix",
  resolveCanonicalLesson:resolveCanonicalLessonV92,
  isEndOfChapterId:isEndOfChapterIdV92,
  inferTfLevelFromContent:inferTfLevelFromContentV92,
  normalizeLevel:normalizeLevelV92,
  normalizeSingleQuestion:normalizeSingleQuestionV92,
  parseResilientQuestionJson:parseResilientQuestionJsonV92,
  repairLegacyTfLevelsInBank:repairLegacyTfLevelsInBankV92
};
})(window);;

/* === MODULE: v74_v93_mastery_grading_integrity.js === */
(function(global){
"use strict";

/* =========================================================================
   V95 (UPGRADED FROM V93) — BỘ KIỂM CHỨNG ĐÁP ÁN ↔ LỜI GIẢI 6 LỚP & CHỐNG
   CHẤM SAI OAN KHI TRỘN PHƯƠNG ÁN TRÊN THÁP 10 TẦNG + ĐỀ THI + ÔN LUYỆN
   1. Bảo toàn ngữ nghĩa toán học khi bóc HTML MathType (<sup class="mt-sup">,
      <span class="mt-overline">, <span class="mt-frac">, <span class="mt-sqrt">...)
      để phương án đã convert MathType vẫn khớp 100% với lời giải LaTeX (loi 1.jpg).
   2. Sửa triệt để phân tích loại trừ/khẳng định mệnh đề khi có chú thích trong
      ngoặc "(cụ thể là mệnh đề sai vì...) nên là mệnh đề toán học" (Loi 2/6/7.jpg).
   3. Bộ tính toán & đối chứng phép tính số học cuối lời giải:
      - Bắt & tự sửa lỗi tính sai kiểu 2(2) + (-2) = 4 -> 2 (loi 4.jpg).
      - Tự sửa câu Trả lời ngắn lệch đáp án với lời giải: 860/20 = 43 vs 44,5 (loi 5.jpg),
        8 - 5 = 3,0 vs 3,3 (1798591078560.jpg).
   4. Chấm câu Trả lời ngắn thông minh: hỗ trợ phân số, dấu phẩy/chấm, "43" == "43,0",
      và dung sai làm tròn ±0.055 khi đề bài QUÊN ghi quy tắc làm tròn (loi 3.jpg).
   5. Phát hiện câu MCQ có ≥ 2 phương án cùng đúng trong câu đơn điệu/BBT (1798590795145).
   6. Đối khớp câu Đúng/Sai a)–d) giữa statements[].correct và lời giải chi tiết.
   ========================================================================= */

function preserveMathTypeSemanticsBeforeStripV95(html){
  let s=String(html||"");
  if(!s)return "";
  // Bảo toàn gạch ngang trên đầu (\overline{M})
  s=s.replace(/<span[^>]*class="[^"]*\bmt-(?:overline|bar)\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi," BAR_($1) ");
  // Bảo toàn vectơ
  s=s.replace(/<span[^>]*class="[^"]*\bmt-vec(?:-body)?\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi," VEC_($1) ");
  // Bảo toàn phân số MathType <span class="mt-frac"><span>A</span><span>B</span></span>
  s=s.replace(/<span[^>]*class="[^"]*\bmt-frac\b[^"]*"[^>]*>\s*<span[^>]*>([\s\S]*?)<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>\s*<\/span>/gi," FRAC($1)($2) ");
  // Bảo toàn căn thức MathType
  s=s.replace(/<span[^>]*class="[^"]*\bmt-sqrt-inner\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi," SQRT($1) ");
  // Bảo toàn số mũ / chỉ số dưới
  s=s.replace(/<sup[^>]*>([\s\S]*?)<\/sup>/gi,"^($1)");
  s=s.replace(/<sub[^>]*>([\s\S]*?)<\/sub>/gi,"_($1)");
  return s;
}

function stripHtmlPlainV93(s){
  return preserveMathTypeSemanticsBeforeStripV95(s)
    .replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi," ")
    .replace(/<br\s*\/?>/gi,"\n")
    .replace(/<\/(?:p|div|li|tr)>/gi,"\n")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ")
    .replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&le;/gi,"≤").replace(/&ge;/gi,"≥").replace(/&ne;/gi,"≠").replace(/&amp;/gi,"&")
    .replace(/\u00A0/g," ")
    .trim();
}

function cleanOptionPrefixV93(opt){
  return String(opt||"").replace(/^(?:<[^>]+>\s*)*[A-D][\.\)]\s*(?:<\/[^>]+>\s*)*/i,"").trim();
}

function parseMcqAnswerIndexV93(rawAns,optCount){
  const maxIdx=Math.max(1,(Number(optCount)||4))-1;
  if(typeof rawAns==="number"&&isFinite(rawAns)){
    const n=Math.round(rawAns);
    return (n>=0&&n<=maxIdx)?n:-1;
  }
  const s=stripHtmlPlainV93(rawAns).replace(/\$/g,"").trim();
  if(!s)return -1;
  if(/^[0-3]$/.test(s)){
    const n=parseInt(s,10);
    return (n>=0&&n<=maxIdx)?n:-1;
  }
  const mLet=s.match(/^(?:(?:đáp\s*án|phương\s*án|chọn)\s*[:.]?\s*)?([A-D])[\.\)\s]*$/i);
  if(mLet){
    const idx="ABCD".indexOf(mLet[1].toUpperCase());
    return (idx>=0&&idx<=maxIdx)?idx:-1;
  }
  return -1;
}

function parseStrictBoolV93(val){
  if(typeof val==="boolean")return val;
  if(typeof val==="number")return val!==0;
  const s=String(val==null?"":val).trim().toLowerCase();
  if(s==="true"||s==="1"||s==="đúng"||s==="dung"||s==="đ"||s==="d"||s==="yes")return true;
  if(s==="false"||s==="0"||s==="sai"||s==="s"||s==="no"||s==="")return false;
  return Boolean(val);
}

function normMathTokenV93(raw){
  let s=stripHtmlPlainV93(raw).normalize("NFC");
  s=cleanOptionPrefixV93(s);
  s=s.replace(/\$/g,"")
     .replace(/\\(?:left|right)\./g," ")
     .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\s*\{\s*([^{}]*)\s*\}/g," $1 ")
     .replace(/\\(?:overline|bar)\s*\{\s*([^{}]*)\s*\}/g," BAR_$1 ")
     .replace(/\\(?:overline|bar)\s+([A-Za-z])/g," BAR_$1 ")
     .replace(/BAR_\(\s*([^()]*?)\s*\)/g," BAR_$1 ")
     .replace(/([A-Za-z])\u0304/g," BAR_$1 ")
     .replace(/\\(?:overrightarrow|vec)\s*\{\s*([^{}]*)\s*\}/g," VEC_$1 ")
     .replace(/VEC_\(\s*([^()]*?)\s*\)/g," VEC_$1 ")
     .replace(/\\(?:mathbb)\s*\{\s*([A-Za-z])\s*\}/g," $1 ")
     .replace(/\\(?:mathbb)\s+([A-Za-z])/g," $1 ")
     .replace(/[ℝ]/g," R ").replace(/[ℕ]/g," N ").replace(/[ℤ]/g," Z ").replace(/[ℚ]/g," Q ")
     .replace(/\\forall\b/g," ∀ ").replace(/\\exists\b/g," ∃ ")
     .replace(/\\in\b/g," ∈ ").replace(/\\notin\b/g," ∉ ")
     .replace(/\\leqslant\b|\\le\b|<=/g," ≤ ")
     .replace(/\\geqslant\b|\\ge\b|>=/g," ≥ ")
     .replace(/\\neq\b|\\ne\b|!=/g," ≠ ")
     .replace(/\\subset\b|\\subseteq\b/g," ⊂ ")
     .replace(/\\cap\b/g," ∩ ").replace(/\\cup\b/g," ∪ ")
     .replace(/\\setminus\b/g," \\ ")
     .replace(/\\infty\b/g," ∞ ").replace(/\\pm\b/g," ± ")
     .replace(/\\cdot\b|\\times\b|·/g," * ")
     .replace(/\\left\s*|\s*\\right/g,"")
     .replace(/\\(?:d|t)?frac\s*\{\s*([^{}]*)\s*\}\s*\{\s*([^{}]*)\s*\}/g," FRAC($1)($2) ")
     .replace(/\\sqrt\s*\{\s*([^{}]*)\s*\}/g," SQRT($1) ")
     .replace(/\^\s*\{\s*([^{}]*)\s*\}/g,"^$1")
     .replace(/\^\(\s*([^()]*?)\s*\)/g,"^$1")
     .replace(/_\s*\{\s*([^{}]*)\s*\}/g,"_$1")
     .replace(/_\(\s*([^()]*?)\s*\)/g,"_$1")
     .replace(/[−–—]/g,"-")
     .replace(/[“”"'`]/g,"")
     .replace(/[\s]+/g," ")
     .replace(/[\s.;:,!?]+$/,"")
     .trim().toLowerCase();
  return s;
}

function compactMathTokenV93(normStr){
  return String(normStr||"").replace(/\s+/g,"").replace(/[,;:.!?]+$/,"");
}

function parseNumericExprV93(str){
  let s=stripHtmlPlainV93(str).replace(/\$/g,"").trim();
  s=s.replace(/FRAC\(\s*([^()]+)\s*\)\(\s*([^()]+)\s*\)/gi,"($1)/($2)");
  s=s.replace(/\\(?:d|t)?frac\s*\{\s*([^{}]+)\s*\}\s*\{\s*([^{}]+)\s*\}/g,"($1)/($2)");
  s=s.replace(/\^\(\s*([^()]*)\s*\)/g,"^$1");
  s=s.replace(/[−–—]/g,"-").replace(/,/g,".");
  s=s.replace(/\s*(?:triệu\s*đồng|nghìn\s*đồng|đồng|km\/h|km\/giờ|km\/phút|m\/s|m\/phút|cm²|m²|m³|cm|dm|km|mm|giờ|phút|giây|kWh|gam|lít|lit|độ|rad|mét|m|s|g|N|J|%)\.?$/i,"").trim();
  s=s.replace(/\s+/g,"");
  if(!s)return {str:"",num:NaN};
  const mFrac=s.match(/^\(?(-?\d+(?:\.\d+)?)\)?\/?\(?(-?\d+(?:\.\d+)?)\)?$/);
  if(s.indexOf("/")!==-1&&mFrac){
    const a=parseFloat(mFrac[1]),b=parseFloat(mFrac[2]);
    if(isFinite(a)&&isFinite(b)&&Math.abs(b)>1e-9)return {str:s,num:a/b};
  }
  if(/^-?\d+(?:\.\d+)?$/.test(s)){
    const num=parseFloat(s);
    // Chuẩn hóa "43.0" -> "43" để so khớp chuỗi chính xác
    return {str:isFinite(num)?String(num):s,num:num};
  }
  return {str:s.toLowerCase(),num:NaN};
}

function isShortAnswerEquivalentV93(userVal,keyVal,questionStem){
  const u=parseNumericExprV93(userVal);
  const k=parseNumericExprV93(keyVal);
  if(!u.str||!k.str)return false;
  if(u.str===k.str)return true;
  if(isFinite(u.num)&&isFinite(k.num)){
    if(Math.abs(u.num-k.num)<=0.0051)return true;
    // V95: Nếu đáp án chuẩn là số thập phân nhưng ĐỀ BÀI QUÊN GHI QUY TẮC LÀM TRÒN (loi 3.jpg: 4,06 vs 4,1),
    // chấp nhận dung sai làm tròn 1 chữ số thập phân (±0.055) để không chấm sai oan học sinh tính đúng!
    const rawKey=String(keyVal||"").trim();
    if(/[.,]\d+$/.test(rawKey)&&questionStem){
      const plainStem=stripHtmlPlainV93(questionStem);
      if(!/làm\s*tròn|hàng\s*phần|chữ\s*số\s*thập\s*phân/i.test(plainStem)){
        if(Math.abs(u.num-k.num)<=0.055)return true;
      }
    }
  }
  return false;
}

/* =========================================================================
   BỘ TÍNH TOÁN & ĐỐI CHỨNG PHÉP TÍNH SỐ HỌC TRONG LỜI GIẢI (BẮT 2(2)+(-2)=4,
   860/20=43 vs 44,5, 8-5=3,0 vs 3,3)
   ========================================================================= */
/* V96 STRICT ARITHMETIC + SQRT EVALUATOR: Hỗ trợ số ngăn cách hàng nghìn (11 000), căn thức √ / SQRT(...) và ký hiệu ≈ */
function normalizeSpacedThousandsV96(str){
  let s=String(str||"");
  for(let k=0;k<3;k++){
    const nx=s.replace(/(\b\d{1,3})\s+(\d{3})(?!\d)/g,"$1$2");
    if(nx===s)break;
    s=nx;
  }
  return s;
}

function evalPureArithmeticExprV95(exprRaw){
  if(!exprRaw)return NaN;
  let e=normalizeSpacedThousandsV96(String(exprRaw))
    .replace(/\$/g,"")
    .replace(/FRAC\(\s*([^()]+)\s*\)\(\s*([^()]+)\s*\)/gi,"(($1)/($2))")
    .replace(/\\(?:d|t)?frac\s*\{\s*([^{}]+)\s*\}\s*\{\s*([^{}]+)\s*\}/g,"(($1)/($2))")
    .replace(/\\sqrt\s*\{((?:[^{}]|\{[^{}]*\})+)\}/g,"SQRT($1)")
    .replace(/√\s*\(/g,"SQRT(")
    .replace(/√\s*(\d+(?:[.,]\d+)?)/g,"SQRT($1)")
    .replace(/\\cdot\b|\\times\b|·|×/g,"*")
    .replace(/[−–—]/g,"-")
    .replace(/(\d),(\d)/g,"$1.$2")
    .replace(/\^\(\s*(-?\d+)\s*\)/g,"**($1)")
    .replace(/\^\s*\{\s*(-?\d+)\s*\}/g,"**($1)")
    .replace(/\^\s*(\d+)/g,"**$1")
    .trim();
  const hasSqrt=/\bSQRT\s*\(/i.test(e);
  // Tạm thay SQRT( thành token an toàn để kiểm tra không còn biến chữ cái (x, y, m, pi...)
  const checkStr=e.replace(/\bSQRT\s*\(/gi,"(");
  if(/[a-zA-Zà-ỹÀ-Ỹ√π∞]/.test(checkStr))return NaN;
  if(!/^[\d+\-*/().\s]+$/.test(checkStr))return NaN;
  const strippedSign=checkStr.replace(/^\s*-\s*/,"");
  if(!hasSqrt&&!/[+\-*/]/.test(strippedSign)&&!/\d\s*\(/.test(checkStr))return NaN;
  // Chuyển nhân ngầm 2(2) -> 2*(2), 2 SQRT(3) -> 2*SQRT(3), )( -> )*(, )2 -> )*2
  e=e.replace(/\bSQRT\s*\(/gi,"__MSQRT__(")
     .replace(/(\d)\s*__MSQRT__\(/g,"$1*__MSQRT__(")
     .replace(/\)\s*__MSQRT__\(/g,")*__MSQRT__(")
     .replace(/(\d)\s*\(/g,"$1*(")
     .replace(/\)\s*\(/g,")*(")
     .replace(/\)\s*(\d)/g,")*$1")
     .replace(/__MSQRT__\(/g,"Math.sqrt(");
  try{
    const val=Function('"use strict"; return ('+e+');')();
    return (typeof val==="number"&&isFinite(val))?val:NaN;
  }catch(_){
    return NaN;
  }
}

function formatCleanViNumberV95(num,preferDecimals){
  if(!isFinite(num))return "";
  if(Math.abs(num-Math.round(num))<1e-7)return String(Math.round(num));
  const dec=(typeof preferDecimals==="number"&&preferDecimals>=0)?preferDecimals:1;
  const rounded=Number(num.toFixed(dec));
  return String(rounded).replace(".",",");
}

function extractConclusionNumbersV96(plainSol){
  const normSol=normalizeSpacedThousandsV96(String(plainSol||"")).replace(/\$/g," ");
  const sents=normSol.split(/(?<=\.|!|\?)\s+(?=[A-ZÀ-Ỹ])|\n+/).map(function(s){return s.trim();}).filter(Boolean);
  let concSent="";
  for(let i=sents.length-1;i>=0;i--){
    if(/^(?:vậy|do\s*đó|suy\s*ra|kết\s*luận|như\s*vậy|đáp\s*số|từ\s*đó)\b/i.test(sents[i])
      ||/(?:vậy\s+để|vậy\s+giá|vậy\s+số|vậy\s+đáp|đạt\s+được\s+tại|giá\s+bán\s+mỗi\s+vé\s+là|kết\s*quả\s*(?:chuẩn|cần\s*tìm)?\s*(?:là|bằng))/i.test(sents[i])){
      concSent=sents[i];
      break;
    }
  }
  if(!concSent&&sents.length>0)concSent=sents[sents.length-1];
  const nums=[];
  const addNum=function(rawTok){
    const p=parseNumericExprV93(rawTok);
    if(isFinite(p.num)&&!nums.some(function(n){return Math.abs(n-p.num)<1e-6;}))nums.push(p.num);
  };
  const rxList=[
    /(?:là|bằng|tại\s*[a-zA-Z]\s*=|đáp\s*số\s*[:=]?|kết\s*quả\s*[:=]?)\s*(-?\d+(?:[.,]\d+)?(?:\s*\/\s*-?\d+(?:[.,]\d+)?)?)/gi,
    /(?:có|tồn\s*tại|gồm|được|tìm\s*được|thu\s*được|chứa)\s+(?:tất\s*cả\s+|tổng\s*cộng\s+|đúng\s+|duy\s*nhất\s+|nhiều\s*nhất\s+|ít\s*nhất\s+)?(\d+)\s+(?:cặp|nghiệm|giá\s*trị|điểm|số|phần\s*tử|cách|hình|đường|mặt|vectơ|phương\s*án|tập|mệnh\s*đề|khẳng\s*định|biến\s*cố|trường\s*hợp|nhóm|học\s*sinh|người|bộ)/gi,
    /^(?:vậy|do\s*đó|suy\s*ra|kết\s*luận|như\s*vậy)[^.\n]{0,35}?\bcó\s+(\d+)\b/gi,
    /(?:≈|=)\s*(-?\d+(?:[.,]\d+)?)/g
  ];
  rxList.forEach(function(rx){
    let m;
    while((m=rx.exec(concSent))!==null)addNum(m[1]);
  });
  if(sents.length>=2){
    const prevS=sents[sents.length-2];
    const mAt=prevS.match(/đạt\s+(?:được\s+|giá\s+trị\s+(?:lớn|nhỏ)\s+nhất\s+)?tại\s*[a-zA-Z]\s*=\s*(-?\d+(?:[.,]\d+)?)/i);
    if(mAt)addNum(mAt[1]);
  }
  return {conclusionText:concSent,nums:nums};
}

function inspectSolutionArithmeticV95(qObj){
  if(!qObj)return {arithMismatches:[],finalValue:NaN,explicitFinalVal:NaN,finalExpr:"",conclusionNums:[],conclusionMatchesStored:false,isBoundaryOnly:false,confidence:"low"};
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const plainQ=stripHtmlPlainV93(rawQ);
  const isCountingQ=/(?:có\s*bao\s*nhiêu|bao\s*nhiêu\s*(?:cặp|nghiệm|giá\s*trị|điểm|số|cách|đường|mặt|phần\s*tử|hình|biến\s*cố|trường\s*hợp|tập|vectơ|mệnh\s*đề)|có\s*mấy|tìm\s*số\s*(?:nghiệm|giá\s*trị|cặp|điểm|đường\s*tiệm\s*cận|điểm\s*cực\s*trị)|số\s*(?:nghiệm|cặp\s*số|giá\s*trị\s*nguyên|điểm\s*cực\s*trị|đường\s*tiệm\s*cận))/i.test(plainQ);
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const plainSol=normalizeSpacedThousandsV96(stripHtmlPlainV93(rawSol));
  const arithMismatches=[];
  let lastComputedVal=NaN;
  let lastExpr="";
  let lastWasBoundary=false;
  let boundaryCalcCount=0;
  let nonBoundaryCalcCount=0;

  // VÒNG 1: Đọc câu kết luận cuối trước để KHÔNG BAO GIỜ suy diễn nhầm giá trị đầu mút (VD: R(110) = 11000) thành đáp án khi đề hỏi x = 80!
  const concInfo=extractConclusionNumbersV96(plainSol);
  const storedNumObj=parseNumericExprV93(qObj.answer);
  const conclusionMatchesStored=isFinite(storedNumObj.num)&&concInfo.nums.some(function(v){
    return Math.abs(v-storedNumObj.num)<=0.055;
  });

  // VÒNG 2: Kiểm tra toàn bộ chuỗi đẳng thức & xấp xỉ (= và ≈), kể cả căn thức √ / SQRT(...)
  const chunks=plainSol.split(/[\n;]|(?<=\d|[)])\.\s+(?=[A-ZÀ-Ỹ\-•])/).map(function(c){return c.trim();}).filter(Boolean);
  chunks.forEach(function(chunk){
    if(chunk.indexOf("=")===-1&&chunk.indexOf("≈")===-1)return;
    const isBoundaryChunk=/(?:^|\s)(?:tại|khi|với|thay|thử)\s*(?:[a-zA-Z]\s*=|(?:cặp\s*(?:số\s*)?|điểm\s*[A-Z]?\s*)?\(\s*-?\d+(?:[.,]\d+)?\s*[,;]\s*-?\d+)|nhóm\s*\d+|[RfFgPh]\s*\(\s*-?\d+(?:[.,]\d+)?\s*\)\s*=|\((?:đúng|sai|nhận|loại|thỏa\s*mãn|không\s*thỏa[^)]*)\)|(?:>=|<=|≥|≤|(?<![=<])\s[<>]\s)\s*-?\d/i.test(chunk);
    const tokens=[];
    const ops=[];
    const splitRe=/([=≈])/g;
    let lastIdx=0, sm;
    while((sm=splitRe.exec(chunk))!==null){
      tokens.push(chunk.slice(lastIdx,sm.index).replace(/[.,!?]+$/,"").trim());
      ops.push(sm[1]);
      lastIdx=sm.index+1;
    }
    tokens.push(chunk.slice(lastIdx).replace(/[.,!?]+$/,"").trim());
    if(tokens.length<2)return;

    for(let i=0;i<tokens.length-1;i++){
      const lhsRaw=tokens[i].indexOf(":")!==-1?tokens[i].split(":").pop().trim():tokens[i];
      const lhsVal=evalPureArithmeticExprV95(lhsRaw);
      if(!isFinite(lhsVal))continue;
      const opUsed=ops[i];
      const rhsClean=tokens[i+1]
        .replace(/\s*(?:triệu\s*đồng|nghìn\s*đồng|đồng|cm|dm|mm|km|mét|m|giờ|phút|giây|%|độ|rad|\(.*?\)).*$/i,"")
        .replace(/[.,;!?]+$/,"")
        .trim();
      const rhsNumObj=parseNumericExprV93(rhsClean);
      const isPureRhsNum=isFinite(rhsNumObj.num)&&!/[+\-*/√]|SQRT/i.test(rhsClean.replace(/^-/,""));
      if(isPureRhsNum){
        const tol=(opUsed==="≈")?0.08:0.06;
        if(Math.abs(lhsVal-rhsNumObj.num)>tol){
          arithMismatches.push({
            expr:lhsRaw.trim(),
            op:opUsed,
            trueVal:lhsVal,
            claimedVal:rhsNumObj.num,
            claimedRaw:rhsClean
          });
        }
      }
      if(isBoundaryChunk){
        boundaryCalcCount++;
        if(nonBoundaryCalcCount===0){lastComputedVal=lhsVal;lastExpr=lhsRaw;lastWasBoundary=true;}
      }else{
        nonBoundaryCalcCount++;
        lastComputedVal=lhsVal;
        lastExpr=lhsRaw;
        lastWasBoundary=false;
      }
    }
  });

  let explicitFinalVal=NaN;
  const mExplicitAns=plainSol.match(/(?:kết\s*quả\s*chuẩn\s*là|vậy\s*đáp\s*số\s*(?:là)?|đáp\s*án\s*chuẩn\s*(?:là)?|vậy[^.\n]{0,75}(?:là|bằng))\s*[:=]?\s*(-?\d+(?:[.,]\d+)?)/i)
    ||plainSol.match(/(?:vậy|do\s*đó|suy\s*ra|kết\s*luận|như\s*vậy)[^.\n]{0,40}?(?:có|tồn\s*tại|gồm|được)\s+(?:tất\s*cả\s+|tổng\s*cộng\s+|đúng\s+|duy\s*nhất\s+)?(\d+)\s+(?:cặp|nghiệm|giá\s*trị|điểm|số|phần\s*tử|cách|hình|đường|mặt|vectơ|phương\s*án|tập|mệnh\s*đề|biến\s*cố|trường\s*hợp)/i);
  if(mExplicitAns){
    const p=parseNumericExprV93(mExplicitAns[1]);
    if(isFinite(p.num))explicitFinalVal=p.num;
  }

  const hasProvenArithErr=arithMismatches.length>0;
  const bestVal=hasProvenArithErr
    ?arithMismatches[arithMismatches.length-1].trueVal
    :(isFinite(explicitFinalVal)?explicitFinalVal:(isCountingQ?NaN:lastComputedVal));
  const isBoundaryOnly=!hasProvenArithErr&&!isFinite(explicitFinalVal)&&(isCountingQ||lastWasBoundary||boundaryCalcCount>=2);
  const confidence=hasProvenArithErr?"high":((!isBoundaryOnly&&isFinite(explicitFinalVal))?"high":((!isBoundaryOnly&&!isCountingQ&&nonBoundaryCalcCount>0&&concInfo.nums.length===0)?"medium":"low"));

  return {
    arithMismatches:arithMismatches,
    finalValue:bestVal,
    explicitFinalVal:explicitFinalVal,
    conclusionNums:concInfo.nums,
    conclusionText:concInfo.conclusionText,
    conclusionMatchesStored:conclusionMatchesStored,
    isBoundaryOnly:isBoundaryOnly,
    confidence:confidence,
    finalExpr:lastExpr
  };
}

/* =========================================================================
   PHÁT HIỆN CÂU ĐƠN ĐIỆU / BBT CÓ ≥ 2 PHƯƠNG ÁN CÙNG ĐÚNG (1798590795145.jpg)
   ========================================================================= */
function detectMultiCorrectMonotonicityMcqV95(qObj){
  if(!qObj||qObj.type!=="mcq"||!Array.isArray(qObj.options)||qObj.options.length<2)return [];
  const plainQ=stripHtmlPlainV93((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"").toLowerCase();
  if(!/(?:đồng\s*biến|nghịch\s*biến)\s+trên\s+khoảng\s+nào/.test(plainQ))return [];
  const askDec=/nghịch\s*biến/.test(plainQ);
  const plainSol=stripHtmlPlainV93((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  // Tìm câu nêu các khoảng mang dấu âm / nghịch biến (hoặc dương / đồng biến) trong lời giải
  const targetRx=askDec
    ?/(?:mang\s+dấu\s+âm|nghịch\s+biến|f'\(x\)\s*<\s*0|y'\s*<\s*0)[^.\n]*?trên\s+(?:các\s+)?khoảng\s+([^\n.]+)/i
    :/(?:mang\s+dấu\s+dương|đồng\s+biến|f'\(x\)\s*>\s*0|y'\s*>\s*0)[^.\n]*?trên\s+(?:các\s+)?khoảng\s+([^\n.]+)/i;
  const m=plainSol.match(targetRx);
  if(!m)return [];
  // Cắt bỏ vế đối lập phía sau dấu phẩy (VD: ", mang dấu dương trên (-1; 1)" hoặc ", đồng biến trên...")
  const subClause=String(m[1]||"").split(/,\s*(?:mang\s+dấu|đồng\s*biến|nghịch\s*biến|và\s+(?:mang\s+dấu|đồng|nghịch)|f'\(x\)|y')/i)[0];
  const clauseComp=compactMathTokenV93(normMathTokenV93(subClause));
  const validIndices=[];
  qObj.options.forEach(function(opt,idx){
    const oComp=compactMathTokenV93(normMathTokenV93(opt));
    if(oComp&&oComp.length>=5&&oComp.startsWith("(")&&oComp.endsWith(")")&&clauseComp.indexOf(oComp)!==-1){
      validIndices.push(idx);
    }
  });
  return validIndices.length>=2?validIndices:[];
}

function inferTrueMcqAnswerFromSolutionV93(qObj){
  if(!qObj||qObj.type!=="mcq"||!Array.isArray(qObj.options)||qObj.options.length<2)return null;
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const plainSol=stripHtmlPlainV93(rawSol);
  if(plainSol.length<5)return null;

  const rawOpts=qObj.options;
  const optCount=rawOpts.length;
  const normOpts=rawOpts.map(normMathTokenV93);
  const compOpts=normOpts.map(compactMathTokenV93);
  const letters="ABCD";

  // LỚP 0: Nếu cả 4 phương án là số phân biệt và lời giải có phép tính số học cuối tường minh (VD: R = 90 - 30 = 60)
  // -> ưu tiên khớp giá trị số thật (tránh trường hợp chữ cái "Chọn A" bị ghi đè sai trước đó!)
  const parsedOpts=rawOpts.map(parseNumericExprV93);
  const allNumericOpts=parsedOpts.every(function(p){return isFinite(p.num);});
  const distinctNums=allNumericOpts?new Set(parsedOpts.map(function(p){return p.num.toFixed(4);})):null;
  if(allNumericOpts&&distinctNums.size===optCount){
    const arith=inspectSolutionArithmeticV95(qObj);
    if(isFinite(arith.finalValue)){
      const hits=[];
      for(let o=0;o<optCount;o++){
        if(Math.abs(parsedOpts[o].num-arith.finalValue)<=0.01)hits.push(o);
      }
      if(hits.length===1){
        return {index:hits[0],confidence:"high",layer:0,reason:"Kết quả phép tính lời giải ("+formatCleanViNumberV95(arith.finalValue)+") khớp phương án "+letters[hits[0]]};
      }
    }
  }

  // LỚP 1: So khớp nội dung câu kết luận ("Vậy ...", "Do đó ...", "Suy ra ...", "nên đường thẳng ... và ...") với từng phương án
  const solLines=plainSol.split(/\n+/).map(function(x){return x.trim();}).filter(Boolean);
  const concCandidates=[];
  for(let i=solLines.length-1;i>=0;i--){
    const ln=solLines[i];
    const mC=ln.match(/(?:vậy|do\s*đó|suy\s*ra|kết\s*luận|như\s*vậy|từ\s*đó|đáp\s*số|ta\s*có\s*mệnh\s*đề\s*phủ\s*định\s*là)\s*[:,]?\s*([\s\S]+)$/i);
    if(mC&&mC[1].trim().length>=2){
      concCandidates.push(mC[1].trim());
      break;
    }
  }
  if(solLines.length>0)concCandidates.push(solLines[solLines.length-1]);

  for(let ci=0;ci<concCandidates.length;ci++){
    const cNorm=normMathTokenV93(concCandidates[ci]);
    const cComp=compactMathTokenV93(cNorm);
    if(!cComp)continue;
    const matched=[];
    for(let o=0;o<optCount;o++){
      const oComp=compOpts[o];
      if(!oComp||oComp.length<2)continue;
      let hit=false;
      if(cComp===oComp){
        hit=true;
      }else if(oComp.length>=4){
        const pos=cComp.indexOf(oComp);
        if(pos>=0){
          const prevCh=pos>0?cComp[pos-1]:"";
          const nextCh=pos+oComp.length<cComp.length?cComp[pos+oComp.length]:"";
          const prevBad=/[a-z0-9à-ỹ\-]/.test(prevCh)&&/[a-z0-9à-ỹ]/.test(oComp[0]);
          const nextBad=/[a-z0-9à-ỹ≤≥<>]/.test(nextCh)&&/[a-z0-9à-ỹ≤≥<>]/.test(oComp[oComp.length-1]);
          if(!prevBad&&!nextBad)hit=true;
        }
      }
      if(hit)matched.push(o);
    }
    if(matched.length===1){
      return {index:matched[0],confidence:"high",layer:1,reason:"Câu kết luận lời giải khớp duy nhất phương án "+letters[matched[0]]};
    }
  }

  // LỚP 2: Phân tích loại trừ & khẳng định từng phương án theo câu trong lời giải
  // V95 FIX: Bóc bỏ chú thích trong ngoặc đơn "(cụ thể là mệnh đề sai vì 15 chia hết cho 3 và 5)" trước khi xét khẳng định/phủ định (sửa triệt để Loi 2/6/7.jpg!)
  const sentences=plainSol.split(/(?<=[.!?])\s+|\n+/).map(function(s){return s.trim();}).filter(Boolean);
  const strongPosEndRx=/(?:nên\s+là\s+(?:một\s+)?mệnh\s*đề(?:\s+toán\s+học)?|là\s+phương\s+án\s+đúng|là\s+đáp\s+án\s+đúng|thỏa\s+mãn\s+yêu\s+cầu(?:\s+bài\s+toán)?)/i;
  const negRx=/(?:không\s+phải(?:\s+là)?\s+mệnh\s*đề|không\s+phải|không\s+là|không\s+thỏa|không\s+đúng|phương\s+án\s+sai|đáp\s+án\s+sai|bị\s+loại|loại\s+bỏ|câu\s+cảm\s+thán|câu\s+nghi\s+vấn|câu\s+cầu\s+khiến|câu\s+mệnh\s+lệnh|câu\s+hỏi)/i;
  const posRx=/(?:là\s+(?:một\s+)?mệnh\s*đề(?:\s+toán\s+học)?|là\s+khẳng\s+định\s+đúng|là\s+phương\s+án\s+đúng|là\s+đáp\s+án\s+đúng|thỏa\s+mãn|thuộc\s+miền\s+nghiệm)/i;

  const rejected=new Set();
  const affirmed=new Set();
  sentences.forEach(function(sent){
    // Xóa phần giải thích phụ trong ngoặc đơn nhưng giữ lại mệnh đề trích dẫn trong ngoặc kép
    const sentWithoutParens=sent.replace(/\([^()]{4,140}\)/g," ");
    const sNorm=normMathTokenV93(sent);
    const sComp=compactMathTokenV93(sNorm);

    const hasStrongPos=strongPosEndRx.test(sentWithoutParens);
    const isNeg=!hasStrongPos&&negRx.test(sentWithoutParens);
    const isPos=hasStrongPos||(!isNeg&&posRx.test(sentWithoutParens));
    if(!isNeg&&!isPos)return;

    for(let o=0;o<optCount;o++){
      const oComp=compOpts[o];
      let mentionsOpt=false;
      if(oComp.length>=6&&sComp.indexOf(oComp)!==-1){
        mentionsOpt=true;
      }else if(oComp.length>=12){
        if(sComp.indexOf(oComp.slice(0,Math.min(18,oComp.length)))!==-1)mentionsOpt=true;
      }
      if(!mentionsOpt){
        const refRx=new RegExp("(?:phương\\s*án|đáp\\s*án|câu|ý)\\s+"+letters[o]+"\\b","i");
        if(refRx.test(sentWithoutParens))mentionsOpt=true;
      }
      if(mentionsOpt){
        if(isPos){affirmed.add(o);rejected.delete(o);}
        else if(isNeg&&!affirmed.has(o)){rejected.add(o);}
      }
    }
  });
  rejected.forEach(function(o){if(!affirmed.has(o))affirmed.delete(o);});
  if(affirmed.size===1){
    const win=[...affirmed][0];
    return {index:win,confidence:"high",layer:2,reason:"Lời giải khẳng định phương án "+letters[win]};
  }
  if(optCount>=3&&rejected.size===optCount-1){
    for(let o=0;o<optCount;o++){
      if(!rejected.has(o)){
        return {index:o,confidence:"high",layer:2,reason:"Lời giải loại trừ "+(optCount-1)+" phương án sai, còn lại "+letters[o]};
      }
    }
  }

  // LỚP 3: Khớp giá trị số duy nhất ở câu kết luận khi cả 4 phương án đều là số phân biệt
  if(allNumericOpts&&distinctNums.size===optCount&&concCandidates.length>0){
    const lastLine=concCandidates[0];
    const numMatches=lastLine.match(/-?\d+(?:[.,]\d+)?(?:\s*\/\s*-?\d+(?:[.,]\d+)?)?/g)||[];
    if(numMatches.length>0){
      const lastNumObj=parseNumericExprV93(numMatches[numMatches.length-1]);
      if(isFinite(lastNumObj.num)){
        const hits=[];
        for(let o=0;o<optCount;o++){
          if(Math.abs(parsedOpts[o].num-lastNumObj.num)<=0.005)hits.push(o);
        }
        if(hits.length===1){
          return {index:hits[0],confidence:"high",layer:3,reason:"Kết quả số cuối lời giải khớp phương án "+letters[hits[0]]};
        }
      }
    }
  }

  // LỚP 4: Chỉ báo chọn chữ cái tường minh ở cuối lời giải (Chọn B. / Đáp án đúng là C)
  // Lưu ý: đặt sau Lớp 0-3 để nếu phương án từng bị trộn mà chữ cái cũ chưa cập nhật thì Lớp 0-3 đã bắt đúng theo nội dung toán học!
  const tailSol=plainSol.slice(-260);
  const explicitRx=/(?:chọn(?:\s+đáp\s*án|\s+phương\s*án)?|đáp\s*án(?:\s+đúng)?(?:\s*là)?|phương\s*án(?:\s+đúng)?(?:\s*là)?)\s*[:.]?\s*([A-D])(?=\s*(?:[\.\)\!\n,;]|$))/gi;
  let lastExplicitIdx=-1,mEx;
  while((mEx=explicitRx.exec(tailSol))!==null){
    const idx=letters.indexOf(mEx[1].toUpperCase());
    if(idx>=0&&idx<optCount)lastExplicitIdx=idx;
  }
  if(lastExplicitIdx>=0){
    return {index:lastExplicitIdx,confidence:"high",layer:4,reason:"Lời giải ghi Chọn "+letters[lastExplicitIdx]};
  }

  return null;
}

function resolveVerifiedMcqAnswerV93(qObj,applyHeal){
  if(!qObj||qObj.type!=="mcq"||!Array.isArray(qObj.options)||qObj.options.length<2){
    return {index:-1,healed:false,storedIndex:-1,reason:"",multiCorrectIndices:[]};
  }
  const stored=parseMcqAnswerIndexV93(qObj.answer,qObj.options.length);
  const inferred=inferTrueMcqAnswerFromSolutionV93(qObj);
  const multiCorrect=detectMultiCorrectMonotonicityMcqV95(qObj);

  let finalIdx=stored;
  let healed=false;
  let reason="";

  if(inferred&&inferred.confidence==="high"&&inferred.index>=0&&inferred.index<qObj.options.length){
    if(stored!==inferred.index){
      finalIdx=inferred.index;
      healed=true;
      reason=inferred.reason;
    }
  }
  if(finalIdx<0)finalIdx=0;

  if(applyHeal&&(healed||typeof qObj.answer!=="number"||qObj.answer!==finalIdx)){
    qObj._prevBadAnswer=qObj.answer;
    qObj.answer=finalIdx;
    if(qObj._rawSource&&typeof qObj._rawSource==="object")qObj._rawSource.answer=finalIdx;
    if(healed){
      qObj._v93AnswerHealed=true;
      qObj._v93AnswerReason=reason;
    }
  }
  return {index:finalIdx,healed:healed,storedIndex:stored,reason:reason,multiCorrectIndices:multiCorrect};
}

/* =========================================================================
   KIỂM CHỨNG & TỰ SỬA CÂU TRẢ LỜI NGẮN (SHORT) + ĐÚNG/SAI (TF) THEO LỜI GIẢI
   ========================================================================= */
function resolveVerifiedShortAnswerV95(qObj,applyHeal){
  if(!qObj||qObj.type!=="short")return {answer:String(qObj&&qObj.answer||""),healed:false,reason:""};
  const rawAns=String(qObj.answer==null?"":qObj.answer).trim();
  const parsedStored=parseNumericExprV93(rawAns);
  const arith=inspectSolutionArithmeticV95(qObj);

  let healed=false;
  let finalAns=rawAns;
  let reason="";

  // VÒNG 1 CHỐT CHẶN CHỐNG BÁO OAN (VD: Câu rạp chiếu phim R(110)=11000 nhưng kết luận chốt x=80 trùng ĐA 80):
  if(arith.arithMismatches.length===0&&arith.conclusionMatchesStored){
    return {answer:rawAns,healed:false,reason:"Khớp câu kết luận lời giải",arith:arith};
  }

  // Trường hợp 1 (CHẮC CHẮN 100%): Lời giải tính sai số học / căn thức kiểu 2(2)+(-2)=4 -> 2 hoặc √608 ≈ 14,1 -> 24,7
  if(arith.arithMismatches.length>0){
    const lastMis=arith.arithMismatches[arith.arithMismatches.length-1];
    if(isFinite(parsedStored.num)&&Math.abs(parsedStored.num-lastMis.claimedVal)<=0.08){
      const decM=rawAns.match(/[.,](\d+)$/);
      const prefDec=decM?decM[1].length:1;
      let fixedStr=formatCleanViNumberV95(lastMis.trueVal,prefDec);
      if(fixedStr.length>4)fixedStr=formatCleanViNumberV95(lastMis.trueVal,1);
      if(fixedStr&&fixedStr.length<=4){
        finalAns=fixedStr;
        healed=true;
        const opSym=lastMis.op||"=";
        reason="Sửa lỗi tính toán sai trong lời giải ("+lastMis.expr+" "+opSym+" "+fixedStr+" thay vì "+lastMis.claimedRaw+")";
        if(applyHeal){
          const escClaimed=lastMis.claimedRaw.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
          const rxReplace=new RegExp("([=≈]\\s*)"+escClaimed+"(?=\\s*(?:[.,;\\n<(]|\\s*mét|\\s*cm|\\s*m|$))");
          qObj.solution=String(qObj.solution||"").replace(rxReplace,"$1"+fixedStr);
          if(qObj._rawSource&&qObj._rawSource.solution){
            qObj._rawSource.solution=String(qObj._rawSource.solution).replace(rxReplace,"$1"+fixedStr);
          }
        }
      }
    }
  }
  // Trường hợp 2 (CHỈ sửa khi có độ tin cậy CAO — không phải phép tính đầu mút R(50)/R(110) và không khớp câu kết luận!)
  else if(false&&arith.confidence==="high"&&!arith.isBoundaryOnly&&!arith.conclusionMatchesStored&&isFinite(arith.finalValue)&&isFinite(parsedStored.num)&&Math.abs(arith.finalValue-parsedStored.num)>0.15){
    const decMatch=rawAns.match(/[.,](\d+)$/);
    const preferDec=decMatch?decMatch[1].length:1;
    const fixedStr=formatCleanViNumberV95(arith.finalValue,preferDec);
    if(fixedStr&&fixedStr.length<=4){
      finalAns=fixedStr;
      healed=true;
      reason="Khớp kết quả kết luận cuối lời giải ("+fixedStr+" thay vì "+rawAns+")";
    }
  }

  // Dọn mã \right. / \left. thừa nếu có
  if(applyHeal){
    if(/\\(?:left|right)\./.test(String(qObj.solution||""))){
      qObj.solution=String(qObj.solution).replace(/\\(?:left|right)\./g,"");
      if(qObj._rawSource&&qObj._rawSource.solution)qObj._rawSource.solution=String(qObj._rawSource.solution).replace(/\\(?:left|right)\./g,"");
    }
    if(healed){
      qObj._prevBadAnswer=qObj.answer;
      qObj.answer=finalAns;
      if(qObj._rawSource)qObj._rawSource.answer=finalAns;
      qObj._v95ShortHealed=true;
      qObj._v95ShortReason=reason;
    }
  }
  return {answer:finalAns,healed:healed,reason:reason,arith:arith};
}

function reconcileTfStatementsWithSolutionV95(qObj,applyHeal){
  if(!qObj||qObj.type!=="tf"||!Array.isArray(qObj.statements)||qObj.statements.length<4){
    return {mismatches:[],healedCount:0};
  }
  const plainSol=stripHtmlPlainV93((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const mismatches=[];
  let healedCount=0;
  const labels=["a","b","c","d"];

  // Tách lời giải theo các mục a), b), c), d)
  for(let i=0;i<4;i++){
    const st=qObj.statements[i];
    if(!st)continue;
    st.correct=parseStrictBoolV93(st.correct);
    const curLbl=labels[i];
    const nextLbl=i<3?labels[i+1]:null;
    const segRx=nextLbl
      ?new RegExp("(?:^|\\n|\\s)"+curLbl+"[\\)\\.]\\s*([\\s\\S]*?)(?=(?:\\n|\\s)"+nextLbl+"[\\)\\.]\\s)","i")
      :new RegExp("(?:^|\\n|\\s)"+curLbl+"[\\)\\.]\\s*([\\s\\S]*)$","i");
    const m=plainSol.match(segRx);
    if(!m||!m[1])continue;
    const seg=m[1].trim();
    let solBool=null;
    // Khớp đầu dòng "a) Đúng." / "a) Sai:"
    const mHead=seg.match(/^(?:mệnh\s*đề\s*)?(đúng|sai)\b/i);
    if(mHead){
      solBool=mHead[1].toLowerCase()==="đúng";
    }else{
      // Khớp cuối đoạn "=> Đúng", "nên a) đúng", "là khẳng định sai."
      const mTail=seg.match(/(?:⇒|=>|suy\s*ra|vậy|nên(?:\s+mệnh\s*đề|\s+khẳng\s*định|\s+[a-d]\))?|là(?:\s+mệnh\s*đề|\s+khẳng\s*định)?)\s+(đúng|sai)\s*[.!]*$/i);
      if(mTail)solBool=mTail[1].toLowerCase()==="đúng";
    }
    if(solBool!==null&&solBool!==st.correct){
      mismatches.push({idx:i,letter:curLbl,stored:st.correct,inferred:solBool});
      if(applyHeal){
        st.correct=solBool;
        if(qObj._rawSource&&Array.isArray(qObj._rawSource.statements)&&qObj._rawSource.statements[i]){
          qObj._rawSource.statements[i].correct=solBool;
        }
        healedCount++;
      }
    }
  }
  return {mismatches:mismatches,healedCount:healedCount};
}

/* =========================================================================
   QUÉT & TỰ SỬA TOÀN BỘ NGÂN HÀNG CÂU HỎI BỊ LỆCH ĐÁP ÁN SO VỚI LỜI GIẢI
   ========================================================================= */
function scanAndHealBankAnswersV93(showAlert){
  const report=[];
  let normalizedTypeCnt=0;
  let shortHealedCnt=0;
  let tfHealedCnt=0;

  const healArray=function(arr,collectReport){
    if(!Array.isArray(arr))return false;
    let dirty=false;
    arr.forEach(function(q){
      if(!q||typeof q!=="object")return;
      if(global.OTAP_V94&&typeof global.OTAP_V94.isQuestionCertified==="function"&&global.OTAP_V94.isQuestionCertified(q)){
        return;
      }
      if(q.type==="mcq"&&Array.isArray(q.options)&&q.options.length>=2){
        const oldAns=q.answer;
        const res=resolveVerifiedMcqAnswerV93(q,true);
        if(res.healed){
          dirty=true;
          if(collectReport){
            report.push({
              id:q.id,
              grade:q.grade,
              lessonId:q.lessonId,
              oldLetter:("ABCD"[res.storedIndex]||String(oldAns)),
              newLetter:"ABCD"[res.index],
              reason:res.reason,
              stem:stripHtmlPlainV93(q.q).slice(0,72)
            });
          }
        }else if(oldAns!==q.answer){
          dirty=true;
          if(collectReport)normalizedTypeCnt++;
        }
      }else if(q.type==="short"){
        const sRes=resolveVerifiedShortAnswerV95(q,true);
        if(sRes.healed){
          dirty=true;
          if(collectReport){
            shortHealedCnt++;
            report.push({
              id:q.id,
              grade:q.grade,
              lessonId:q.lessonId,
              oldLetter:String(q._prevBadAnswer||""),
              newLetter:String(q.answer),
              reason:sRes.reason,
              stem:stripHtmlPlainV93(q.q).slice(0,72)
            });
          }
        }
      }else if(q.type==="tf"&&Array.isArray(q.statements)){
        q.statements.forEach(function(st){
          if(!st)return;
          const b=parseStrictBoolV93(st.correct);
          if(st.correct!==b){st.correct=b;dirty=true;if(collectReport)normalizedTypeCnt++;}
        });
        const tfRes=reconcileTfStatementsWithSolutionV95(q,true);
        if(tfRes.healedCount>0){
          dirty=true;
          if(collectReport)tfHealedCnt+=tfRes.healedCount;
        }
      }
    });
    return dirty;
  };

  healArray(global.ALL_QUESTIONS,true);
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      if(healArray(saved,false))global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
      const pools=global.otapReadJson("AI_CLONED_EXAM_POOLS",{});
      let pDirty=false;
      Object.keys(pools||{}).forEach(function(exId){
        if(healArray(pools[exId],false))pDirty=true;
      });
      if(pDirty)global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
    }
  }catch(_){}
  if(global.PUBLISHED_EXAM_POOLS&&typeof global.PUBLISHED_EXAM_POOLS==="object"){
    Object.keys(global.PUBLISHED_EXAM_POOLS).forEach(function(exId){
      healArray(global.PUBLISHED_EXAM_POOLS[exId],false);
    });
  }

  if(showAlert){
    if(report.length===0&&normalizedTypeCnt===0&&tfHealedCnt===0){
      alert("✅ QUÉT ĐỐI CHIẾU ĐÁP ÁN ↔ LỜI GIẢI HOÀN TẤT!\nToàn bộ câu hỏi Trắc nghiệm, Đúng/Sai và Trả lời ngắn đều khớp chuẩn với lời giải (0 câu lệch đáp án).");
    }else{
      const sample=report.slice(0,8).map(function(r,i){
        return (i+1)+". [Toán "+r.grade+" · "+r.lessonId+"] "+r.oldLetter+" → "+r.newLetter+" ("+r.reason+"): "+r.stem+"...";
      }).join("\n");
      alert(
        "🛡️ ĐÃ TỰ ĐỘNG PHÁT HIỆN & SỬA "+(report.length+tfHealedCnt)+" MỤC LỆCH ĐÁP ÁN SO VỚI LỜI GIẢI"
        +(shortHealedCnt?(" (gồm "+shortHealedCnt+" câu Trả lời ngắn tính lệch)"):"")
        +(tfHealedCnt?(" (và "+tfHealedCnt+" mệnh đề Đúng/Sai)"):"")
        +(normalizedTypeCnt?(" + chuẩn hóa kiểu dữ liệu "+normalizedTypeCnt+" câu"):"")+"!\n\n"
        +(sample?sample+(report.length>8?"\n... và "+(report.length-8)+" câu khác.":""):"")
        +"\n\n✅ Học sinh làm trên Tháp Năng Lực & Đề thi sẽ được chấm đúng chuẩn, không còn bị đánh giá sai oan!"
      );
    }
  }
  return {healedCount:report.length,shortHealedCnt:shortHealedCnt,tfHealedCnt:tfHealedCnt,normalizedTypeCnt:normalizedTypeCnt,report:report};
}

/* =========================================================================
   CHẶN LỖI TẬN GỐC Ở REGISTER_QUESTIONS & SAVE EDITED QUESTION
   ========================================================================= */
function installV93IntegrityHooks(){
  if(typeof global.REGISTER_QUESTIONS==="function"&&!global.REGISTER_QUESTIONS._v93Wrapped){
    const origReg=global.REGISTER_QUESTIONS;
    const _v93LazyQueue=[];
    let _v93LazyRunning=false;
    function verifySingleV93(q){
      if(!q||typeof q!=="object"||q._v93VerifiedDone)return;
      q._v93VerifiedDone=true;
      if(q.type==="mcq"&&Array.isArray(q.options)&&q.options.length>=2){
        resolveVerifiedMcqAnswerV93(q,true);
      }else if(q.type==="short"){
        resolveVerifiedShortAnswerV95(q,true);
      }else if(q.type==="tf"&&Array.isArray(q.statements)){
        q.statements.forEach(function(st){if(st)st.correct=parseStrictBoolV93(st.correct);});
        reconcileTfStatementsWithSolutionV95(q,true);
      }
    }
    function pumpV93Lazy(){
      if(_v93LazyRunning)return;
      _v93LazyRunning=true;
      function step(){
        const t0=Date.now();
        while(_v93LazyQueue.length>0&&(Date.now()-t0<8)){
          const q=_v93LazyQueue.shift();
          try{verifySingleV93(q);}catch(_){}
        }
        if(_v93LazyQueue.length>0){
          setTimeout(step,30);
        }else{
          _v93LazyRunning=false;
        }
      }
      setTimeout(step,80);
    }
    const wrapReg=function(qArray,opts){
      if(Array.isArray(qArray)){
        // V102 ZERO-FREEZE: Nạp hàng loạt (>20 câu) đẩy xác thực regex/số học sang hàng đợi rảnh 8ms/khung hình
        if(qArray.length>20){
          for(let i=0;i<qArray.length;i++){
            const q=qArray[i];
            if(!q||typeof q!=="object"||q._v93VerifiedDone)continue;
            if(q.type==="tf"&&Array.isArray(q.statements)){
              for(let j=0;j<q.statements.length;j++){
                if(q.statements[j])q.statements[j].correct=parseStrictBoolV93(q.statements[j].correct);
              }
            }
            _v93LazyQueue.push(q);
          }
          if(_v93LazyQueue.length>0)pumpV93Lazy();
        }else{
          qArray.forEach(function(q){verifySingleV93(q);});
        }
      }
      return origReg.call(this,qArray,opts);
    };
    wrapReg._v93Wrapped=true;
    global.REGISTER_QUESTIONS=wrapReg;
  }

  if(typeof global.saveEditedQuestionInBank==="function"&&!global.saveEditedQuestionInBank._v93Wrapped){
    const origSave=global.saveEditedQuestionInBank;
    const wrapSave=function(){
      const tpEl=document.getElementById("eq-type");
      const ansEl=document.getElementById("eq-answer");
      if(tpEl&&tpEl.value==="mcq"&&ansEl){
        const parsedIdx=parseMcqAnswerIndexV93(ansEl.value,4);
        if(parsedIdx>=0)ansEl.value=String(parsedIdx);
      }
      return origSave.apply(this,arguments);
    };
    wrapSave._v93Wrapped=true;
    global.saveEditedQuestionInBank=wrapSave;
  }
}

function bootV93(){
  installV93IntegrityHooks();
  // V98 PERF: KHÔNG quét đồng bộ toàn bộ ALL_QUESTIONS + CUSTOM_WORD_QUESTIONS + POOLS lúc vừa vào web!
  // Việc xác thực câu hỏi chạy tức thì từng câu khi mở Tháp / Đề thi / Trạm Rà soát (0ms lag lúc tải trang).
  setTimeout(installV93IntegrityHooks,500);
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",bootV93);
}else{
  bootV93();
}

global.OTAP_V93={
  version:"96.0-strict-3loop-truth-engine",
  stripHtmlPlain:stripHtmlPlainV93,
  cleanOptionPrefix:cleanOptionPrefixV93,
  parseMcqAnswerIndex:parseMcqAnswerIndexV93,
  parseStrictBool:parseStrictBoolV93,
  normMathToken:normMathTokenV93,
  compactMathToken:compactMathTokenV93,
  parseNumericExpr:parseNumericExprV93,
  isShortAnswerEquivalent:isShortAnswerEquivalentV93,
  evalPureArithmeticExpr:evalPureArithmeticExprV95,
  inspectSolutionArithmetic:inspectSolutionArithmeticV95,
  detectMultiCorrectMonotonicityMcq:detectMultiCorrectMonotonicityMcqV95,
  inferTrueMcqAnswerFromSolution:inferTrueMcqAnswerFromSolutionV93,
  resolveVerifiedMcqAnswer:resolveVerifiedMcqAnswerV93,
  resolveVerifiedShortAnswer:resolveVerifiedShortAnswerV95,
  reconcileTfStatementsWithSolution:reconcileTfStatementsWithSolutionV95,
  scanAndHealBankAnswers:scanAndHealBankAnswersV93
};
})(window);;

/* === MODULE: v75_v94_full_audit_bugreport_and_lock.js === */
(function(global){
"use strict";

/* ============================================================================
   V94 — TỔNG HỢP 4 NÂNG CẤP TRỌNG TÂM (KHÔNG LÀM NẶNG index.html)
   1. Xem toàn câu (Full MathType + Bảng/Hình + Đáp án + Lời giải) & Chuyển nhãn
      tại chỗ (Khối -> Chương -> Bài -> Mức độ) trong hộp thoại Rà soát YCCĐ.
   2. Chuyên gia giải & kiểm định lại toàn bộ ngân hàng theo Bài/Chương/Khối:
      - Lớp 1 (0đ API): Tính toán số học (bắt lỗi 4+(-2)=4, lệch phân số 860/20),
        bắt thiếu cụm "làm tròn" cho câu short thập phân, dọn \left. / \right. thừa.
      - Lớp 2 (AI Blind-Solve): Giải độc lập đề bài (ẩn đáp án cũ) theo lô 5 câu.
   3. Hộp thư Học sinh báo câu lỗi (trong lúc làm bài & khi xem lại lời giải):
      - Cho phép báo lỗi nhanh (để trống mô tả) hoặc chọn nhóm lỗi + ghi chú.
      - Giao diện GV xem lỗi có đủ: Xem toàn câu, Dán nhãn tại chỗ, Sửa đề & Chốt.
   4. Khóa "Đã xác nhận đúng" (Teacher Certified Lock):
      - Mọi câu GV đã xác nhận đúng nhãn / đúng chất lượng sẽ được gắn cờ
        _teacherCertified = true và lưu ID vào OTAP_TEACHER_CERTIFIED_IDS_V94.
      - Các chức năng rà soát YCCĐ, kiểm định toán học, sửa tự động sẽ BỎ QUA
        hoàn toàn các câu đã xác nhận để tiết kiệm thời gian.
   ============================================================================ */

const CERT_STORE_KEY = "OTAP_TEACHER_CERTIFIED_IDS_V94";
const BUG_STORE_KEY  = "OTAP_QUESTION_BUG_REPORTS_V94";
const AUDIT_LOG_KEY  = "OTAP_EXPERT_AUDIT_CACHE_V94";

let _activeBugCtx = null;

function escH(s){
  return String(s ?? "")
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;");
}

function readJsonStore(key, fallback){
  try{
    if(typeof global.otapReadJson === "function"){
      const v = global.otapReadJson(key, fallback);
      if(v !== undefined && v !== null) return v;
    }
  }catch(_){}
  try{
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  }catch(_){
    return fallback;
  }
}

function writeJsonStore(key, val){
  try{
    if(typeof global.otapWriteJson === "function"){
      global.otapWriteJson(key, val);
      return;
    }
  }catch(_){}
  try{
    localStorage.setItem(key, JSON.stringify(val));
  }catch(_){}
}

/* ============================================================================
   PHẦN 1: QUẢN LÝ KHÓA "ĐÃ XÁC NHẬN ĐÚNG" (BỎ QUA KHI CHỈNH SỬA / RÀ SOÁT)
   ============================================================================ */
function getCertifiedMap(){
  const obj = readJsonStore(CERT_STORE_KEY, {});
  return (obj && typeof obj === "object" && !Array.isArray(obj)) ? obj : {};
}
function saveCertifiedMap(mapObj){
  writeJsonStore(CERT_STORE_KEY, mapObj);
}
function isQuestionCertified(qOrId){
  const qid = (typeof qOrId === "object" && qOrId) ? qOrId.id : qOrId;
  if(!qid) return false;
  if(typeof qOrId === "object" && qOrId && qOrId._teacherCertified) return true;
  const map = getCertifiedMap();
  return Boolean(map[String(qid)]);
}
function setQuestionCertified(qOrId, flag, metaReason){
  const qid = (typeof qOrId === "object" && qOrId) ? qOrId.id : qOrId;
  if(!qid) return false;
  const map = getCertifiedMap();
  if(flag){
    map[String(qid)] = {
      at: new Date().toLocaleString("vi-VN"),
      reason: String(metaReason || "GV xác nhận đúng nhãn & chất lượng")
    };
  }else{
    delete map[String(qid)];
  }
  saveCertifiedMap(map);
  if(Array.isArray(global.ALL_QUESTIONS)){
    const hit = global.ALL_QUESTIONS.find(x => x && x.id === qid);
    if(hit){
      hit._teacherCertified = Boolean(flag);
      hit._teacherOverride = Boolean(flag);
      hit._bankEditedTs = Date.now();
    }
  }
  return Boolean(flag);
}
function countCertified(){
  return Object.keys(getCertifiedMap()).length;
}

/* ============================================================================
   PHẦN 2: HELPER ĐỒNG BỘ DỮ LIỆU CÂU HỎI & DỰNG FULL PREVIEW
   ============================================================================ */
function getTree(){
  return (typeof global.CURRICULUM_TREE !== "undefined" && global.CURRICULUM_TREE) ? global.CURRICULUM_TREE : {};
}
function findQuestionById(qid, examId, qIdx){
  if(qid && Array.isArray(global.ALL_QUESTIONS)){
    const hit = global.ALL_QUESTIONS.find(q => q && String(q.id) === String(qid));
    if(hit) return hit;
  }
  const custom = readJsonStore("CUSTOM_WORD_QUESTIONS", []);
  if(qid && Array.isArray(custom)){
    const hit2 = custom.find(q => q && String(q.id) === String(qid));
    if(hit2) return hit2;
  }
  if(examId){
    const localPools = readJsonStore("AI_CLONED_EXAM_POOLS", {});
    const arr = (Array.isArray(localPools[examId]) && localPools[examId].length)
      ? localPools[examId]
      : (global.PUBLISHED_EXAM_POOLS && global.PUBLISHED_EXAM_POOLS[examId]) || [];
    if(qid){
      const h = arr.find(q => q && String(q.id) === String(qid));
      if(h) return h;
    }
    if(typeof qIdx === "number" && qIdx >= 0 && arr[qIdx]) return arr[qIdx];
  }
  return null;
}

function persistQuestionUpdate(updatedQ, examId, qIdx){
  if(!updatedQ || !updatedQ.id) return;
  updatedQ._bankEditedTs = Date.now();
  if(Array.isArray(global.ALL_QUESTIONS)){
    const i = global.ALL_QUESTIONS.findIndex(q => q && q.id === updatedQ.id);
    if(i !== -1) global.ALL_QUESTIONS[i] = { ...global.ALL_QUESTIONS[i], ...updatedQ };
  }
  try{
    const custom = readJsonStore("CUSTOM_WORD_QUESTIONS", []);
    if(Array.isArray(custom)){
      const ci = custom.findIndex(q => q && q.id === updatedQ.id);
      if(ci !== -1){
        custom[ci] = { ...custom[ci], ...updatedQ };
      }else{
        custom.push({ ...updatedQ });
      }
      writeJsonStore("CUSTOM_WORD_QUESTIONS", custom);
    }
  }catch(_){}
  if(examId){
    try{
      const pools = readJsonStore("AI_CLONED_EXAM_POOLS", {});
      if(Array.isArray(pools[examId])){
        pools[examId] = pools[examId].map((q, idx) =>
          ((q && q.id === updatedQ.id) || idx === qIdx) ? { ...q, ...updatedQ } : q
        );
        writeJsonStore("AI_CLONED_EXAM_POOLS", pools);
      }
    }catch(_){}
    if(global.PUBLISHED_EXAM_POOLS && Array.isArray(global.PUBLISHED_EXAM_POOLS[examId])){
      global.PUBLISHED_EXAM_POOLS[examId] = global.PUBLISHED_EXAM_POOLS[examId].map((q, idx) =>
        ((q && q.id === updatedQ.id) || idx === qIdx) ? { ...q, ...updatedQ } : q
      );
    }
  }
}

function renderFullQuestionHtml(qObj){
  if(!qObj) return "<em>Không có dữ liệu câu hỏi.</em>";
  const qCopy = { ...qObj };
  let stem = String(qCopy.q || "");
  if(typeof global.convertLatexToMathTypeFormat === "function" && /\$/i.test(stem)){
    try{ stem = global.convertLatexToMathTypeFormat(stem, false, qCopy); }catch(_){}
  }
  let body = `<div style="font-size:0.94rem;line-height:1.65;color:#0f172a;margin-bottom:8px;">${stem}</div>`;
  otapReconcileMcqAnswerAndSolution(qCopy);
if(qCopy.type === "mcq" && Array.isArray(qCopy.options)){
    body += `<div style="display:grid;gap:4px;margin-bottom:8px;">` +
      qCopy.options.map((op, i) => {
        const isAns = Number(qCopy.answer) === i;
        return `<div style="padding:4px 8px;border-radius:6px;background:${isAns ? "#dcfce7" : "#f8fafc"};border:1px solid ${isAns ? "#86efac" : "#e2e8f0"};"><b>${"ABCD"[i]}.</b> ${op}${isAns ? ' <span style="color:#15803d;font-weight:800;">✓</span>' : ""}</div>`;
      }).join("") + `</div>`;
  }else if(qCopy.type === "tf" && Array.isArray(qCopy.statements)){
    body += `<div style="display:grid;gap:4px;margin-bottom:8px;">` +
      qCopy.statements.map((st, i) => {
        const isT = Boolean(st && st.correct);
        return `<div style="padding:4px 8px;border-radius:6px;background:#f8fafc;border:1px solid #e2e8f0;"><b>${"abcd"[i]})</b> ${st && st.text ? st.text : ""} — <b style="color:${isT ? "#059669" : "#dc2626"};">${isT ? "Đúng" : "Sai"}</b></div>`;
      }).join("") + `</div>`;
  }else if(qCopy.type === "short"){
    body += `<div style="margin-bottom:8px;padding:5px 9px;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:6px;font-weight:700;color:#065f46;">Đáp án chuẩn: ${escH(qCopy.answer ?? "")}</div>`;
  }
  if(qCopy.solution){
    let sol = String(qCopy.solution || "").replace(/\\right\./g,"").replace(/\\left\./g,"");
    body += `<div style="padding:8px 10px;background:#f8fafc;border-left:3px solid #2563eb;border-radius:4px;font-size:0.88rem;line-height:1.6;"><b>Lời giải:</b><br>${sol}</div>`;
  }
  return body;
}

/* ============================================================================
   PHẦN 3: BỘ KIỂM ĐỊNH TOÁN HỌC 0Đ (JS) + CHUYÊN GIA GIẢI LẠI THEO BÀI/CHƯƠNG/KHỐI
   ============================================================================ */
function cleanOrphanLatex(str){
  return String(str || "")
    .replace(/\\right\./g, "")
    .replace(/\\left\./g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}


function otapReconcileMcqAnswerAndSolution(qObj){
  if(!qObj || typeof qObj !== "object") return qObj;
  // V95 FIX: TUYỆT ĐỐI KHÔNG lấy qObj.answer=0 mặc định để ghi đè ngược chữ cái đúng trong lời giải!
  // Luôn dùng bộ đối chứng 6 lớp OTAP_V93 để sửa qObj.answer THEO lời giải toán học trước.
  if(qObj.type === "mcq" && Array.isArray(qObj.options) && qObj.options.length >= 2){
    if(global.OTAP_V93 && typeof global.OTAP_V93.resolveVerifiedMcqAnswer === "function"){
      global.OTAP_V93.resolveVerifiedMcqAnswer(qObj, true);
    }else if(typeof qObj.answer === "string"){
      const s = qObj.answer.trim().toUpperCase();
      if(/^[0-3]$/.test(s)) qObj.answer = parseInt(s, 10);
      else if(/^[A-D]$/.test(s)) qObj.answer = "ABCD".indexOf(s);
    }
  }else if(qObj.type === "short" && global.OTAP_V93 && typeof global.OTAP_V93.resolveVerifiedShortAnswer === "function"){
    global.OTAP_V93.resolveVerifiedShortAnswer(qObj, true);
  }else if(qObj.type === "tf" && global.OTAP_V93 && typeof global.OTAP_V93.reconcileTfStatementsWithSolution === "function"){
    global.OTAP_V93.reconcileTfStatementsWithSolution(qObj, true);
  }
  return qObj;
}

function quickMathAuditQuestion(q){
  const issues = [];
  if(!q || typeof q !== "object") return issues;
  if(isQuestionCertified(q)) return []; // BỎ QUA câu GV đã xác nhận đúng

  const rawQ = String((q._rawSource && q._rawSource.q) || q.q || "");
  const rawSol = String((q._rawSource && q._rawSource.solution) || q.solution || "");
  const plainQ = rawQ.replace(/<svg[\s\S]*?<\/svg>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();
  const plainSol = rawSol.replace(/<svg[\s\S]*?<\/svg>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();

  // 1. Lỗi \right. / \left. thừa (loi 4.jpg)
  if(/\\(?:left|right)\./.test(rawSol) || /\\(?:left|right)\./.test(rawQ)){
    issues.push({ code:"LATEX_ORPHAN", msg:"Còn sót mã LaTeX thừa (\\right. hoặc \\left.)." });
  }

  // 2. Thiếu yêu cầu làm tròn cho câu trả lời ngắn có số thập phân (loi 3.jpg)
  if(q.type === "short"){
    const ansStr = String(q.answer ?? "").replace(/<[^>]+>/g,"").replace(/\$/g,"").trim();
    if(/[.,]\d+/.test(ansStr) && !/làm tròn|hàng phần|chữ số thập phân/i.test(plainQ)){
      issues.push({ code:"MISSING_ROUNDING", msg:`Đáp án (${ansStr}) là số thập phân nhưng đề chưa ghi quy tắc làm tròn.` });
    }
  }

  // 3. Bắt lỗi cộng/trừ cơ bản sai kiểu 4 + (-2) = 4 (loi 4.jpg)
  const addParenRe = /(-?\d+(?:\.\d+)?)\s*\+\s*\(\s*(-?\d+(?:\.\d+)?)\s*\)\s*=\s*(-?\d+(?:\.\d+)?)/g;
  let m;
  while((m = addParenRe.exec(plainSol)) !== null){
    const a = parseFloat(m[1]), b = parseFloat(m[2]), claimed = parseFloat(m[3]);
    if(isFinite(a) && isFinite(b) && isFinite(claimed) && Math.abs((a + b) - claimed) > 1e-6){
      issues.push({ code:"WRONG_ARITH", msg:`Tính sai trong lời giải: ${a} + (${b}) = ${a + b} nhưng ghi ${claimed}.` });
    }
  }

  // 4. Bắt lỗi lệch giữa phép chia cuối \frac{860}{20} / 860/20 với q.answer (loi 5.jpg)
  if(q.type === "short"){
    const ansNum = parseFloat(String(q.answer ?? "").replace(",","."));
    const divMatches = [...plainSol.matchAll(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:[.,]\d+)?)/g)];
    if(divMatches.length > 0 && isFinite(ansNum)){
      const last = divMatches[divMatches.length - 1];
      const realVal = parseFloat(last[1]) / parseFloat(last[2]);
      if(isFinite(realVal) && Math.abs(realVal - ansNum) > 0.15){
        issues.push({ code:"ANSWER_MISMATCH", msg:`Nghi lệch đáp án: ${last[1]}/${last[2]} = ${Math.round(realVal*100)/100} nhưng Đáp án chuẩn ghi ${q.answer}.` });
      }
    }
  }
  return issues;
}

function ensureExpertModal(){
  if(document.getElementById("v94-expert-modal")) return;
  const wrap = document.createElement("div");
  wrap.id = "v94-expert-modal";
  wrap.className = "modal-backdrop hidden";
  wrap.style.zIndex = "1220";
  wrap.innerHTML = `
    <div class="modal-box" style="max-width:1020px;width:96%;max-height:92vh;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <h3 style="margin:0;color:#1e3a8a;">🧠 CHUYÊN GIA GIẢI &amp; KIỂM ĐỊNH NGÂN HÀNG (V94)</h3>
        <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('v94-expert-modal').classList.add('hidden')">✖ Đóng</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:10px;margin-bottom:10px;">
        <div>
          <label style="font-size:0.78rem;font-weight:700;">Khối:</label>
          <select id="v94-exp-grade" onchange="OTAP_V94.syncExpertChapters()" style="width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1;">
            <option value="12">Toán 12</option>
            <option value="11">Toán 11</option>
            <option value="10">Toán 10</option>
            <option value="ALL">Tất cả khối</option>
          </select>
        </div>
        <div>
          <label style="font-size:0.78rem;font-weight:700;">Chương:</label>
          <select id="v94-exp-ch" onchange="OTAP_V94.syncExpertLessons()" style="width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1;"><option value="ALL">Tất cả chương</option></select>
        </div>
        <div>
          <label style="font-size:0.78rem;font-weight:700;">Bài học:</label>
          <select id="v94-exp-ls" style="width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1;"><option value="ALL">Tất cả bài</option></select>
        </div>
        <div style="display:flex;align-items:flex-end;gap:6px;">
          <button type="button" class="btn btn-sm btn-full" style="background:#0f766e;color:#fff;" onclick="OTAP_V94.runQuickMathScan()">⚡ Quét lỗi toán học (0đ)</button>
        </div>
        <div style="display:flex;align-items:flex-end;gap:6px;">
          <button type="button" class="btn btn-sm btn-full" style="background:#7c3aed;color:#fff;" onclick="OTAP_V94.runAiBlindSolveBatch()">🧠 AI Giải độc lập (lô 5 câu)</button>
        </div>
      </div>
      <div id="v94-exp-status" style="font-size:0.84rem;font-weight:700;color:#0f766e;margin-bottom:8px;">
        🔒 Đã khóa bảo vệ <b id="v94-cert-cnt">${countCertified()}</b> câu GV xác nhận đúng (tự động bỏ qua khi quét/sửa).
      </div>
      <div id="v94-exp-results"></div>
    </div>`;
  document.body.appendChild(wrap);
}

function syncExpertChapters(){
  const g = document.getElementById("v94-exp-grade")?.value || "12";
  const chSel = document.getElementById("v94-exp-ch");
  if(!chSel) return;
  const tree = getTree();
  const chs = g === "ALL" ? [] : ((tree[g] && tree[g].chapters) || []);
  chSel.innerHTML = `<option value="ALL">Tất cả chương</option>` + chs.map(c => `<option value="${escH(c.id)}">${escH(c.title)}</option>`).join("");
  syncExpertLessons();
}

function syncExpertLessons(){
  const g = document.getElementById("v94-exp-grade")?.value || "12";
  const chId = document.getElementById("v94-exp-ch")?.value || "ALL";
  const lsSel = document.getElementById("v94-exp-ls");
  if(!lsSel) return;
  const tree = getTree();
  const chObj = chId === "ALL" ? null : ((tree[g] && tree[g].chapters) || []).find(c => c.id === chId);
  const lessons = (chObj && chObj.lessons) || [];
  lsSel.innerHTML = `<option value="ALL">Tất cả bài</option>` + lessons.map(l => `<option value="${escH(l.id)}">${escH(l.title)}</option>`).join("");
}

function getFilteredBankQuestions(){
  const g = document.getElementById("v94-exp-grade")?.value || "12";
  const chId = document.getElementById("v94-exp-ch")?.value || "ALL";
  const lsId = document.getElementById("v94-exp-ls")?.value || "ALL";
  return (global.ALL_QUESTIONS || []).filter(q => {
    if(!q || !q.id) return false;
    if(g !== "ALL" && String(q.grade) !== g) return false;
    if(chId !== "ALL" && String(q.chapterId) !== chId) return false;
    if(lsId !== "ALL" && String(q.lessonId) !== lsId) return false;
    return true;
  });
}

function renderExpertResults(rows, titleMsg){
  const host = document.getElementById("v94-exp-results");
  const st = document.getElementById("v94-exp-status");
  if(st) st.innerHTML = `${titleMsg} • 🔒 Đang bỏ qua <b>${countCertified()}</b> câu GV đã xác nhận đúng.`;
  if(!host) return;
  if(!rows.length){
    host.innerHTML = `<div style="padding:18px;text-align:center;color:#059669;font-weight:700;background:#ecfdf5;border-radius:8px;">✅ Không phát hiện câu nghi lỗi nào trong phạm vi đã chọn!</div>`;
    return;
  }
  host.innerHTML = rows.map(r => {
    const q = r.q;
    const issHtml = (r.issues || []).map(it => `<span style="display:inline-block;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;border-radius:999px;padding:2px 8px;font-size:0.76rem;font-weight:700;margin:2px 4px 2px 0;">⚠️ ${escH(it.msg)}</span>`).join("");
    const aiBlock = r.aiResult ? `
      <div style="margin-top:8px;padding:8px 10px;background:#f5f3ff;border:1px solid #c4b5fd;border-radius:8px;font-size:0.86rem;">
        <b style="color:#5b21b6;">🧠 Chuyên gia AI giải độc lập:</b> Đáp án đề xuất: <b style="color:#dc2626;">${escH(r.aiResult.answer)}</b>
        ${r.aiResult.note ? `<div style="color:#475569;font-size:0.8rem;margin-top:3px;">${escH(r.aiResult.note)}</div>` : ""}
        <div style="margin-top:4px;font-size:0.84rem;">${escH(r.aiResult.solution || "").slice(0,380)}</div>
      </div>` : "";
    return `
      <div style="border:1.5px solid #cbd5e1;border-radius:10px;padding:12px;margin-bottom:10px;background:#fff;">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <div>
            <b>${escH(q.id)}</b>
            <span style="font-size:0.8rem;color:#475569;">• Toán ${escH(q.grade)} · ${escH(q.chapterId)} · ${escH(q.lessonId)} · [${escH(q.level || "ĐS")}]</span>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V94.cleanLatexOnOne('${escH(q.id)}')">🧹 Dọn \\right.</button>
            <button type="button" class="btn btn-sm" onclick="OTAP_V94.openEditorFor('${escH(q.id)}')">✏️ Sửa đề</button>
            <button type="button" class="btn btn-success btn-sm" onclick="OTAP_V94.certifyAndSkip('${escH(q.id)}')">🔒 Xác nhận đúng (Bỏ qua sau này)</button>
          </div>
        </div>
        <div style="margin-bottom:6px;">${issHtml}</div>
        <details>
          <summary style="cursor:pointer;font-size:0.84rem;font-weight:700;color:#1d4ed8;">👁️ Xem toàn câu (Đề + Đáp án + Lời giải)</summary>
          <div style="margin-top:8px;">${renderFullQuestionHtml(q)}</div>
        </details>
        ${aiBlock}
      </div>`;
  }).join("");
  if(typeof global.renderMath === "function") global.renderMath();
}

function runQuickMathScan(){
  const pool = getFilteredBankQuestions();
  const skipped = pool.filter(q => isQuestionCertified(q)).length;
  const flagged = [];
  pool.forEach(q => {
    if(isQuestionCertified(q)) return;
    const iss = quickMathAuditQuestion(q);
    if(iss.length > 0) flagged.push({ q, issues: iss });
  });
  renderExpertResults(flagged, `⚡ Đã quét ${pool.length - skipped} câu (bỏ qua ${skipped} câu đã xác nhận) → Phát hiện <b>${flagged.length}</b> câu nghi lỗi toán học / làm tròn / LaTeX`);
}

async function runAiBlindSolveBatch(){
  const apiKey = (typeof global.athGetGeminiApiKey === "function" ? global.athGetGeminiApiKey() : "") ||
    (localStorage.getItem("GEMINI_API_KEY_CFG") || "").trim();
  if(!apiKey){
    alert("Chưa có Gemini API Key. Thầy có thể dùng nút '⚡ Quét lỗi toán học (0đ)' trước hoặc cấu hình API Key trong mục AI.");
    return;
  }
  const pool = getFilteredBankQuestions().filter(q => !isQuestionCertified(q));
  const batch = pool.slice(0, 5);
  if(!batch.length){ alert("Không còn câu nào chưa xác nhận trong phạm vi đã chọn."); return; }
  const st = document.getElementById("v94-exp-status");
  if(st) st.innerHTML = `⏳ Chuyên gia AI đang giải độc lập ${batch.length} câu (ẩn đáp án cũ để tránh ảo giác)...`;
  const blindItems = batch.map(q => ({
    id: q.id,
    type: q.type,
    q: String((q._rawSource && q._rawSource.q) || q.q || "").replace(/<svg[\s\S]*?<\/svg>/gi,"[HINH_VE]").replace(/<[^>]+>/g," ").trim(),
    options: Array.isArray(q.options) ? q.options.map(o => String(o||"").replace(/<[^>]+>/g," ").trim()) : undefined,
    statements: Array.isArray(q.statements) ? q.statements.map(s => String((s&&s.text)||"").replace(/<[^>]+>/g," ").trim()) : undefined
  }));
  const prompt = `Bạn là Chuyên gia Toán THPT GDPT 2018 – KNTT. Hãy GIẢI ĐỘC LẬP từng câu sau (tính toán thật kỹ số học, kiểm tra yêu cầu làm tròn).
QUY TẮC CHỐNG XUNG ĐỘT KHI TRỘN ĐÁP ÁN: KHÔNG gắn cố định chữ cái A/B/C/D theo thứ tự sinh nháp; khi nêu đáp án/điểm/giá trị đúng trong lời giải phải khớp đúng phương án thực tế (vd: M(1; 0) thì lấy đúng chỉ số/nội dung phương án chứa M(1; 0)). Chỉ trả về JSON mảng: [{"id":"...","answer":"kết quả","solution":"lời giải ngắn gọn chính xác","note":"cảnh báo nếu thiếu yêu cầu làm tròn"}]
DANH SÁCH:
${JSON.stringify(blindItems)}`;
  try{
    const res = await global.otapCallGeminiWithFallback(apiKey, {
      contents:[{ parts:[{ text: prompt }] }],
      generationConfig:{ temperature: 0.1 }
    });
    const m = String(res.text || "").match(/\[[\s\S]*\]/);
    if(!m) throw new Error("AI không trả về JSON mảng hợp lệ.");
    const arr = JSON.parse(m[0]);
    const normCmpVal = (s) => String(s ?? "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\$/g, "")
      .replace(/^[A-Da-d][\.\)\s]+/, "")
      .replace(/\s+/g, "")
      .replace(",", ".")
      .toLowerCase()
      .trim();

    const rows = batch.map(q => {
      const aiR = arr.find(x => x && x.id === q.id) || null;
      const iss = quickMathAuditQuestion(q);
      if(aiR && aiR.answer !== undefined && aiR.answer !== null){
        const aiRaw = String(aiR.answer).trim();
        const aiNorm = normCmpVal(aiRaw);
        let isMatch = false;

        if(q.type === "mcq" && Array.isArray(q.options) && q.options.length > 0){
          const ansIdx = Number(q.answer);
          const ansLetter = ["A","B","C","D"][ansIdx] || "";
          const ansOptText = q.options[ansIdx] !== undefined ? String(q.options[ansIdx]) : "";
          const ansOptNorm = normCmpVal(ansOptText);
          // Khớp theo chỉ số 0..3, theo chữ cái A..D, hoặc theo nội dung phương án (vd: 0 -> "2")
          if(aiNorm === String(ansIdx) || aiRaw.toUpperCase() === ansLetter || (ansOptNorm && aiNorm === ansOptNorm)){
            isMatch = true;
          }
          if(!isMatch){
            iss.push({
              code:"AI_DIFF",
              msg:`Lệch chuyên gia AI: Ngân hàng chọn ${ansLetter || ansIdx} (${ansOptText.replace(/<[^>]+>/g,"").replace(/\$/g,"").trim()}) vs AI giải '${aiRaw}'`
            });
          }
        }else if(q.type === "tf" && Array.isArray(q.statements)){
          const bankTf = q.statements.map(s => (s && s.correct) ? "D" : "S").join("");
          const aiTf = aiRaw.toUpperCase().replace(/[^ĐDSFTRUEFALSE]/g, "").replace(/Đ/g,"D").replace(/TRUE/g,"D").replace(/FALSE/g,"S").replace(/F/g,"S");
          if(normCmpVal(aiRaw) === normCmpVal(q.answer) || (aiTf && aiTf === bankTf)){
            isMatch = true;
          }
          if(!isMatch){
            iss.push({ code:"AI_DIFF", msg:`Lệch chuyên gia AI (Đúng/Sai): Ngân hàng ghi '${bankTf}' vs AI giải '${aiRaw}'` });
          }
        }else{
          const bankNorm = normCmpVal(q.answer);
          const aiNum = parseFloat(aiNorm);
          const bankNum = parseFloat(bankNorm);
          if(aiNorm === bankNorm || (isFinite(aiNum) && isFinite(bankNum) && Math.abs(aiNum - bankNum) <= 0.01)){
            isMatch = true;
          }
          if(!isMatch){
            iss.push({ code:"AI_DIFF", msg:`Lệch chuyên gia AI: Ngân hàng ghi '${q.answer}' vs AI giải '${aiRaw}'` });
          }
        }
      }
      return { q, issues: iss, aiResult: aiR };
    });
    renderExpertResults(rows, `🧠 Chuyên gia AI đã giải độc lập xong ${rows.length} câu`);
  }catch(err){
    if(st) st.innerHTML = `<span style="color:#dc2626;">❌ Lỗi gọi AI: ${escH(err.message || err)}</span>`;
  }
}

function cleanLatexOnOne(qid){
  const q = findQuestionById(qid);
  if(!q) return;
  q.q = cleanOrphanLatex(q.q);
  q.solution = cleanOrphanLatex(q.solution);
  if(q._rawSource){
    q._rawSource.q = cleanOrphanLatex(q._rawSource.q);
    q._rawSource.solution = cleanOrphanLatex(q._rawSource.solution);
  }
  persistQuestionUpdate(q);
  runQuickMathScan();
}

function certifyAndSkip(qid){
  setQuestionCertified(qid, true, "GV xác nhận từ Chuyên gia kiểm định V94");
  runQuickMathScan();
}

function openEditorFor(qid, examId, qIdx, bugReportId){
  const q = findQuestionById(qid, examId, qIdx);
  if(q && typeof global.openEditQuestionModal === "function"){
    global._editingQuestionContext = {
      source: bugReportId ? "bug_inbox" : "v94_expert",
      reportId: bugReportId || "",
      examId: examId || "",
      qIndex: typeof qIdx === "number" ? qIdx : -1
    };
    global.openEditQuestionModal(q.id);
    const eqModal = document.getElementById("edit-question-modal");
    if(eqModal) eqModal.style.zIndex = "1460";
  }else{
    alert("Không tìm thấy câu hỏi gốc trong bộ nhớ hiện tại.");
  }
}

function openExpertAuditModal(){
  ensureExpertModal();
  document.getElementById("v94-expert-modal").classList.remove("hidden");
  syncExpertChapters();
  runQuickMathScan();
}

/* ============================================================================
   PHẦN 4: HỘP THƯ HỌC SINH BÁO CÂU LỖI (BÁO NHANH HOẶC GHI NỘI DUNG)
   ============================================================================ */
function readBugReports(){
  const v = readJsonStore(BUG_STORE_KEY, []);
  return Array.isArray(v) ? v : [];
}
function writeBugReports(list){
  writeJsonStore(BUG_STORE_KEY, (Array.isArray(list) ? list : []).slice(-500));
}

function ensureBugModals(){
  if(!document.getElementById("v94-bug-send-modal")){
    const d = document.createElement("div");
    d.id = "v94-bug-send-modal";
    d.className = "modal-backdrop hidden";
    d.style.zIndex = "1240";
    d.innerHTML = `
      <div class="modal-box" style="max-width:520px;width:95%;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 style="margin:0;color:#b91c1c;font-size:1.05rem;">🚩 Báo câu hỏi bị lỗi</h3>
          <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('v94-bug-send-modal').classList.add('hidden')">✖</button>
        </div>
        <div id="v94-bs-summary" style="font-size:0.84rem;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;margin-bottom:10px;max-height:130px;overflow:auto;"></div>
        <label style="display:block;font-size:0.83rem;font-weight:700;margin-bottom:4px;">Nhóm lỗi gặp phải:</label>
        <select id="v94-bs-reason" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid #cbd5e1;margin-bottom:8px;">
          <option value="Em làm đúng nhưng web chấm sai (lệch/xáo trộn đáp án)">Em làm đúng nhưng web chấm sai (lệch / xáo trộn đáp án)</option>
          <option value="Lệch đáp án / lời giải tính sai">Đáp án chuẩn không khớp lời giải / tính sai</option>
          <option value="Thiếu yêu cầu làm tròn">Đề thiếu quy tắc làm tròn số thập phân</option>
          <option value="Lỗi công thức / thiếu hình vẽ">Lỗi hiển thị công thức toán / thiếu hoặc sai hình vẽ</option>
          <option value="Có 2 đáp án đúng hoặc đề sai dữ kiện">Câu hỏi có 2 đáp án đúng hoặc sai dữ kiện</option>
          <option value="Báo nhanh (GV kiểm tra lại)">Khác — Báo nhanh nhờ Thầy/Cô kiểm tra lại</option>
        </select>
        <label style="display:block;font-size:0.83rem;font-weight:700;margin-bottom:4px;">Ghi chú nội dung lỗi (có thể để trống):</label>
        <textarea id="v94-bs-note" rows="3" placeholder="Ví dụ: Em tính ra 43,0 nhưng đáp án là 44,5..." style="width:100%;padding:7px 9px;border-radius:6px;border:1px solid #cbd5e1;margin-bottom:10px;"></textarea>
        <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V94.submitBugReport(true)">⚡ Báo lỗi nhanh</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="OTAP_V94.submitBugReport(false)">🚩 Gửi báo lỗi</button>
        </div>
      </div>`;
    document.body.appendChild(d);
  }
  if(!document.getElementById("v94-bug-inbox-modal")){
    const d2 = document.createElement("div");
    d2.id = "v94-bug-inbox-modal";
    d2.className = "modal-backdrop hidden";
    d2.style.zIndex = "1210";
    d2.innerHTML = `
      <div class="modal-box" style="max-width:980px;width:96%;max-height:92vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <h3 style="margin:0;color:#1e3a8a;">📋 Hộp thư câu hỏi học sinh báo lỗi (Đồng bộ Điện thoại &amp; PC)</h3>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-success btn-sm" onclick="window.OTAP_V95&&window.OTAP_V95.syncCloudBugsAndAccounts(true)">🔄 Tải báo lỗi mới từ Điện thoại HS</button>
            <select id="v94-bi-status" onchange="OTAP_V94.renderBugInbox()" style="padding:5px 8px;border-radius:6px;border:1px solid #cbd5e1;">
              <option value="OPEN">Chờ xử lý</option>
              <option value="ALL">Tất cả</option>
              <option value="FIXED">Đã sửa</option>
              <option value="IGNORED">Bỏ qua</option>
            </select>
            <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('v94-bug-inbox-modal').classList.add('hidden')">✖ Đóng</button>
          </div>
        </div>
        <div id="v94-bi-list"></div>
      </div>`;
    document.body.appendChild(d2);
  }
}

function openBugReportModal(ctx){
  ensureBugModals();
  const c = ctx || {};
  const qObj = c.questionObj ||
    (Array.isArray(global.preparedQuestions) && typeof c.qIndex === "number" ? global.preparedQuestions[c.qIndex] : null) ||
    findQuestionById(c.questionId, c.examId, c.qIndex) || {};
  const plain = String(qObj.q || "").replace(/<svg[\s\S]*?<\/svg>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();
  _activeBugCtx = {
    questionId: qObj.id || c.questionId || ("Q_" + Date.now()),
    examId: c.examId || (global.activeExamMeta && global.activeExamMeta.id) || "",
    examTitle: c.examTitle || (global.activeExamMeta && global.activeExamMeta.title) || "",
    sourceMode: c.sourceMode || "",
    userAnsText: c.userAnsText || "",
    systemAnsText: c.systemAnsText || "",
    stemPreview: plain.slice(0, 180),
    qIndex: typeof c.qIndex === "number" ? c.qIndex : -1,
    grade: String(qObj.grade || c.grade || global.selectedFolderGrade || "12"),
    chapterId: qObj.chapterId || "",
    lessonId: qObj.lessonId || "",
    snapshot: { q: qObj.q || "", type: qObj.type || "mcq", level: qObj.level || "", options: qObj.options || [], statements: qObj.statements || [], answer: qObj.answer, solution: qObj.solution || "" }
  };
  let ansCmpHtml = "";
  if(_activeBugCtx.userAnsText || _activeBugCtx.systemAnsText){
    ansCmpHtml = `<div style="margin-top:6px;padding:5px 8px;border-radius:6px;background:#fff7ed;border:1px solid #fed7aa;font-size:0.8rem;color:#9a3412;">`
      + `📝 <b>Bài chọn/nhập của em:</b> ${escH(_activeBugCtx.userAnsText || "(Chưa chọn)")}`
      + (_activeBugCtx.systemAnsText ? ` &nbsp;|&nbsp; 🎯 <b>Web đang chấm:</b> ${escH(_activeBugCtx.systemAnsText)}` : "")
      + `</div>`;
  }
  document.getElementById("v94-bs-summary").innerHTML =
    `<div><span style="background:#fee2e2;color:#b91c1c;padding:1px 6px;border-radius:4px;font-weight:700;font-size:0.76rem;">${escH(_activeBugCtx.sourceMode || _activeBugCtx.examTitle || "Câu hỏi")}</span> <b>${escH(_activeBugCtx.questionId)}</b> — ${escH(plain.slice(0,220))}</div>` + ansCmpHtml;
  document.getElementById("v94-bs-note").value = "";
  document.getElementById("v94-bug-send-modal").classList.remove("hidden");
}

function submitBugReport(isQuick){
  if(!_activeBugCtx) return;
  const user = (typeof global.currentUser === "object" && global.currentUser) ? global.currentUser : {};
  const reason = isQuick ? "Em làm đúng nhưng web chấm sai (Báo nhanh)" : (document.getElementById("v94-bs-reason")?.value || "Báo nhanh");
  const note = isQuick ? "" : String(document.getElementById("v94-bs-note")?.value || "").trim();
  const reportObj = {
    id: "BUG_" + Date.now() + "_" + Math.random().toString(36).slice(2,5),
    createdAt: new Date().toLocaleString("vi-VN"),
    updatedTs: Date.now(),
    status: "OPEN",
    reporterName: user.name || "Học sinh",
    reporterClass: user.cls || "",
    reporterEmail: user.email || "",
    reason,
    note,
    ..._activeBugCtx
  };
  const list = readBugReports();
  list.unshift(reportObj);
  writeBugReports(list);
  // V95: Đẩy báo lỗi từ điện thoại HS thẳng lên Google Sheets để Admin/GV trên máy khác nhận được ngay!
  if(global.OTAP_V95 && typeof global.OTAP_V95.postBugReportToCloud === "function"){
    try{ global.OTAP_V95.postBugReportToCloud(reportObj); }catch(_){}
  }
  document.getElementById("v94-bug-send-modal").classList.add("hidden");
  _activeBugCtx = null;
  refreshFloatingBugCounterV95();
  alert("✔ Đã gửi báo lỗi câu hỏi về hộp thư của Thầy/Cô! Cảm ơn em đã phản hồi để hệ thống chính xác hơn.");
}

function refreshFloatingBugCounterV95(){
  const openCnt = readBugReports().filter(r => r && r.status === "OPEN").length;
  const btn1 = document.querySelector("#v94-floating-tools button[onclick*='openBugInboxModal']");
  if(btn1) btn1.innerHTML = `🚩 Lỗi HS báo (${openCnt})`;
  const btn2 = document.getElementById("v95-top-bug-btn");
  if(btn2) btn2.innerHTML = `🚩 Báo lỗi HS/GV (${openCnt})`;
  const btnAdm = document.getElementById("v107-adm-bug-btn");
  if(btnAdm) btnAdm.innerHTML = `🚩 Rà soát Báo lỗi HS/GV (${openCnt} chưa xử lý)`;
  const btn3 = document.getElementById("v95-mastery-bug-btn");
  if(btn3) btn3.innerHTML = `🚩 Lỗi HS báo (${openCnt})`;
}

function openBugInboxModal(){
  ensureBugModals();
  document.getElementById("v94-bug-inbox-modal").classList.remove("hidden");
  renderBugInbox();
  if(global.OTAP_V95 && typeof global.OTAP_V95.syncCloudBugsAndAccounts === "function"){
    global.OTAP_V95.syncCloudBugsAndAccounts(false).then(() => {
      renderBugInbox();
      refreshFloatingBugCounterV95();
    }).catch(() => {});
  }
}

function renderBugInbox(){
  const host = document.getElementById("v94-bi-list");
  if(!host) return;
  const allReports = readBugReports();
  const openCnt = allReports.filter(r => r && r.status === "OPEN").length;
  const fixedCnt = allReports.filter(r => r && r.status === "FIXED").length;
  const ignCnt = allReports.filter(r => r && r.status === "IGNORED").length;
  const stFilter = document.getElementById("v94-bi-status")?.value || "OPEN";
  const list = allReports.filter(r => stFilter === "ALL" || r.status === stFilter);
  const statsBar = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:8px 11px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;margin-bottom:10px;font-size:0.83rem;">
    <span>📊 <b>Tổng hợp báo lỗi HS/GV:</b></span>
    <span style="background:#dc2626;color:#fff;padding:2px 8px;border-radius:999px;font-weight:800;">🚩 Chưa xử lý: ${openCnt}</span>
    <span style="background:#059669;color:#fff;padding:2px 8px;border-radius:999px;font-weight:700;">✔ Đã sửa: ${fixedCnt}</span>
    <span style="background:#64748b;color:#fff;padding:2px 8px;border-radius:999px;font-weight:700;">Bỏ qua: ${ignCnt}</span>
    <span style="color:#475569;margin-left:auto;">Mỗi câu có sẵn <b>🏷️ Dán nhãn (Khối/Chương/Bài/Mức độ)</b> &amp; <b>✏️ Sửa đề trực tiếp</b></span>
  </div>`;
  if(!list.length){
    host.innerHTML = statsBar + `<div style="padding:18px;text-align:center;color:#64748b;">Chưa có báo lỗi nào ở mục này.</div>`;
    return;
  }
  const tree = getTree();
  host.innerHTML = statsBar + list.map(r => {
    const q = findQuestionById(r.questionId, r.examId, r.qIndex) || r.snapshot || { id: r.questionId };
    const g = String(q.grade || r.grade || "12");
    const chs = (tree[g] && tree[g].chapters) || [];
    const curCh = q.chapterId || r.chapterId || (chs[0] && chs[0].id) || "";
    const chObj = chs.find(c => c.id === curCh) || chs[0];
    const lss = (chObj && chObj.lessons) || [];
    const curLs = q.lessonId || r.lessonId || (lss[0] && lss[0].id) || "";
    const grOpts = ["10","11","12"].map(gv => `<option value="${gv}" ${gv === g ? "selected" : ""}>Toán ${gv}</option>`).join("");
    const chOpts = chs.map(c => `<option value="${escH(c.id)}" ${c.id === curCh ? "selected" : ""}>${escH(c.title)}</option>`).join("");
    const lsOpts = lss.map(l => `<option value="${escH(l.id)}" ${l.id === curLs ? "selected" : ""}>${escH(l.title)}</option>`).join("");
    const qLvl = String(q.level || "TH").toUpperCase();
    return `
      <div style="border:1.5px solid #cbd5e1;border-radius:10px;padding:12px;margin-bottom:10px;background:#fff;">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <div>
            <b>${escH(r.questionId)}</b>
            ${r.sourceMode ? `<span style="background:#dbeafe;color:#1d4ed8;padding:1px 7px;border-radius:999px;font-size:0.73rem;font-weight:800;">${escH(r.sourceMode)}</span>` : ""}
            <span style="font-size:0.8rem;color:#475569;">• ${escH(r.reporterName)} (${escH(r.reporterClass || "HS/GV")}) • ${escH(r.createdAt)}</span>
          </div>
          <span style="font-size:0.78rem;font-weight:700;color:#b91c1c;">${escH(r.reason)}</span>
        </div>
        ${(r.userAnsText || r.systemAnsText) ? `<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:6px;padding:5px 9px;font-size:0.82rem;color:#9a3412;margin-bottom:6px;">📝 <b>Chọn/nhập:</b> ${escH(r.userAnsText || "(Trống)")} &nbsp;|&nbsp; 🎯 <b>Web chấm lúc báo:</b> ${escH(r.systemAnsText || "—")}</div>` : ""}
        ${r.note ? `<div style="background:#fef2f2;border-left:3px solid #dc2626;padding:6px 9px;font-size:0.85rem;margin-bottom:6px;">💬 Ghi chú: ${escH(r.note)}</div>` : ""}
        <details open style="margin-bottom:8px;">
          <summary style="cursor:pointer;font-size:0.82rem;font-weight:700;color:#1e3a8a;">👁️ Xem toàn câu (Toán ${escH(g)} · ${escH(curCh)} · ${escH(curLs)} · ${escH(qLvl)})</summary>
          <div style="margin-top:6px;">${renderFullQuestionHtml(q)}</div>
        </details>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <select id="v94-bgr-${escH(r.id)}" onchange="OTAP_V94.syncBugChapters('${escH(r.id)}')" style="padding:4px 6px;border-radius:6px;border:1px solid #94a3b8;font-weight:700;">${grOpts}</select>
          <select id="v94-bch-${escH(r.id)}" onchange="OTAP_V94.syncBugLessons('${escH(r.id)}')" style="padding:4px 6px;border-radius:6px;border:1px solid #cbd5e1;max-width:210px;">${chOpts}</select>
          <select id="v94-bls-${escH(r.id)}" style="padding:4px 6px;border-radius:6px;border:1px solid #cbd5e1;max-width:210px;">${lsOpts}</select>
          <select id="v94-blv-${escH(r.id)}" style="padding:4px 6px;border-radius:6px;border:1px solid #cbd5e1;">
            ${["NB","TH","VD"].map(lv => `<option value="${lv}" ${qLvl===lv?"selected":""}>${lv}</option>`).join("")}
          </select>
          <button type="button" class="btn btn-outline btn-sm" style="border-color:#2563eb;color:#1d4ed8;font-weight:700;" onclick="OTAP_V94.saveBugLabel('${escH(r.id)}')">🏷️ Lưu nhãn</button>
          <button type="button" class="btn btn-sm" style="background:#0f766e;color:#fff;font-weight:700;" onclick="OTAP_V94.openEditorFor('${escH(r.questionId)}','${escH(r.examId)}',${r.qIndex},'${escH(r.id)}')">✏️ Sửa đề</button>
          <button type="button" class="btn btn-success btn-sm" onclick="OTAP_V94.certifyBugQuestion('${escH(r.id)}')">🔒 Xác nhận đúng</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="OTAP_V94.setBugStatus('${escH(r.id)}','FIXED')">✔ Đã sửa</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="OTAP_V94.setBugStatus('${escH(r.id)}','IGNORED')">Bỏ qua</button>
        </div>
      </div>`;
  }).join("");
  if(typeof global.renderMath === "function") global.renderMath();
}

function syncBugChapters(reportId){
  const tree = getTree();
  const grade = document.getElementById("v94-bgr-" + reportId)?.value || "12";
  const chSel = document.getElementById("v94-bch-" + reportId);
  if(!chSel) return;
  const chs = (tree[grade] && tree[grade].chapters) || [];
  chSel.innerHTML = chs.map(c => `<option value="${escH(c.id)}">${escH(c.title)}</option>`).join("");
  syncBugLessons(reportId, grade);
}

function syncBugLessons(reportId, gradeOpt){
  const tree = getTree();
  const grade = document.getElementById("v94-bgr-" + reportId)?.value || gradeOpt || "12";
  const chId = document.getElementById("v94-bch-" + reportId)?.value;
  const lsSel = document.getElementById("v94-bls-" + reportId);
  if(!lsSel) return;
  const chObj = ((tree[grade] && tree[grade].chapters) || []).find(c => c.id === chId);
  const lss = (chObj && chObj.lessons) || [];
  lsSel.innerHTML = lss.map(l => `<option value="${escH(l.id)}">${escH(l.title)}</option>`).join("");
}

function saveBugLabel(reportId, gradeOpt){
  const list = readBugReports();
  const r = list.find(x => x.id === reportId);
  if(!r) return;
  const grade = document.getElementById("v94-bgr-" + reportId)?.value || gradeOpt || r.grade || "12";
  const chId = document.getElementById("v94-bch-" + reportId)?.value || r.chapterId;
  const lsId = document.getElementById("v94-bls-" + reportId)?.value || r.lessonId;
  const lv   = document.getElementById("v94-blv-" + reportId)?.value || "TH";
  const base = findQuestionById(r.questionId, r.examId, r.qIndex) || { id: r.questionId, grade };
  persistQuestionUpdate({ ...base, grade: String(grade), chapterId: chId, lessonId: lsId, level: lv }, r.examId, r.qIndex);
  r.grade = String(grade);
  r.chapterId = chId;
  r.lessonId = lsId;
  r.status = "FIXED";
  r.updatedTs = Date.now();
  writeBugReports(list);
  if(global.OTAP_V95 && typeof global.OTAP_V95.postBugStatusToCloud === "function"){
    try{ global.OTAP_V95.postBugStatusToCloud(r.id, "FIXED"); }catch(_){}
  }
  refreshFloatingBugCounterV95();
  renderBugInbox();
}

function certifyBugQuestion(reportId){
  const list = readBugReports();
  const r = list.find(x => x.id === reportId);
  if(!r) return;
  setQuestionCertified(r.questionId, true, "GV xác nhận từ hộp thư báo lỗi");
  r.status = "FIXED";
  writeBugReports(list);
  renderBugInbox();
}

function setBugStatus(reportId, status){
  const list = readBugReports();
  const r = list.find(x => x.id === reportId);
  if(!r) return;
  r.status = status;
  r.updatedTs = Date.now();
  writeBugReports(list);
  if(global.OTAP_V95 && typeof global.OTAP_V95.postBugStatusToCloud === "function"){
    try{ global.OTAP_V95.postBugStatusToCloud(r.id, status); }catch(_){}
  }
  refreshFloatingBugCounterV95();
  renderBugInbox();
}

/* ============================================================================
   PHẦN 5: TỰ ĐỘNG NÂNG CẤP MODAL YCCĐ V70 (XEM TOÀN CÂU + CHUYỂN NHÃN + KHÓA)
   ============================================================================ */
function enhanceYccdModalInDom(){
  const modal = document.getElementById("otap-yccd-audit-modal") ||
    [...document.querySelectorAll(".modal-backdrop:not(.hidden)")].find(m => /RÀ SOÁT & CHUYỂN NHÃN/i.test(m.textContent || ""));
  if(!modal) return;
  const tree = getTree();
  const cards = modal.querySelectorAll("[data-qid], .yccd-audit-row");
  cards.forEach(card => {
    if(card.dataset.v94Enhanced) return;
    card.dataset.v94Enhanced = "1";
    const qid = card.getAttribute("data-qid") || "";
    const q = qid ? findQuestionById(qid) : null;
    if(!q) return;
    const bar = document.createElement("div");
    bar.style.cssText = "margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;display:flex;gap:6px;flex-wrap:wrap;align-items:center;";
    const g = String(q.grade || "12");
    const chs = (tree[g] && tree[g].chapters) || [];
    const curCh = q.chapterId || (chs[0] && chs[0].id) || "";
    const chObj = chs.find(c => c.id === curCh) || chs[0];
    const lss = (chObj && chObj.lessons) || [];
    bar.innerHTML = `
      <details style="width:100%;">
        <summary style="cursor:pointer;font-size:0.8rem;font-weight:700;color:#1d4ed8;">👁️ Xem toàn câu (không cắt cụt)</summary>
        <div style="margin-top:6px;padding:8px;background:#f8fafc;border-radius:8px;">${renderFullQuestionHtml(q)}</div>
      </details>
      <select class="v94-ym-ch" style="padding:3px 6px;font-size:0.78rem;border-radius:5px;border:1px solid #cbd5e1;max-width:190px;">
        ${chs.map(c => `<option value="${escH(c.id)}" ${c.id===curCh?"selected":""}>${escH(c.title)}</option>`).join("")}
      </select>
      <select class="v94-ym-ls" style="padding:3px 6px;font-size:0.78rem;border-radius:5px;border:1px solid #cbd5e1;max-width:190px;">
        ${lss.map(l => `<option value="${escH(l.id)}" ${l.id===q.lessonId?"selected":""}>${escH(l.title)}</option>`).join("")}
      </select>
      <button type="button" class="btn btn-outline btn-sm v94-ym-save">💾 Lưu nhãn</button>
      <button type="button" class="btn btn-success btn-sm v94-ym-cert">${isQuestionCertified(q) ? "🔒 Đã khóa đúng" : "🔒 Xác nhận đúng"}</button>
    `;
    bar.querySelector(".v94-ym-save").onclick = () => {
      const nCh = bar.querySelector(".v94-ym-ch").value;
      const nLs = bar.querySelector(".v94-ym-ls").value;
      persistQuestionUpdate({ ...q, chapterId: nCh, lessonId: nLs });
      bar.querySelector(".v94-ym-save").textContent = "✔ Đã lưu nhãn";
    };
    bar.querySelector(".v94-ym-cert").onclick = () => {
      setQuestionCertified(q.id, true, "GV xác nhận đúng nhãn từ YCCĐ");
      bar.querySelector(".v94-ym-cert").textContent = "🔒 Đã khóa đúng";
    };
    card.appendChild(bar);
  });
}

/* ============================================================================
   PHẦN 6: GẮN 2 NÚT GỌN TRÊN THANH CÔNG CỤ NGÂN HÀNG (GV/ADMIN) & BỎ QUA TOÀN CỤC
   ============================================================================ */
function injectToolbarButtons(){
  if(document.getElementById("v94-floating-tools")) return;
  const box = document.createElement("div");
  box.id = "v94-floating-tools";
  box.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:980;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;";
  const openCnt = readBugReports().filter(r => r.status === "OPEN").length;
  box.innerHTML = `
    <button type="button" class="btn btn-sm" style="background:#1e3a8a;color:#fff;box-shadow:0 3px 10px rgba(0,0,0,0.18);" onclick="OTAP_V94.openExpertAuditModal()">🧠 Chuyên gia kiểm định</button>
    <button type="button" class="btn btn-sm" style="background:#b91c1c;color:#fff;box-shadow:0 3px 10px rgba(0,0,0,0.18);" onclick="OTAP_V94.openBugInboxModal()">🚩 Lỗi HS báo (${openCnt})</button>
  `;
  const userRole = (global.currentUser && global.currentUser.role) || "";
  if(userRole === "teacher" || userRole === "admin"){
    document.body.appendChild(box);
  }
}

/* Hook bỏ qua câu đã xác nhận trong các hàm kiểm định sẵn có */
if(typeof global.otapIsWarningSuppressedByTeacher === "function"){
  const _origSup = global.otapIsWarningSuppressedByTeacher;
  global.otapIsWarningSuppressedByTeacher = function(qObj, reasonStr){
    if(isQuestionCertified(qObj)) return true;
    return _origSup.apply(this, arguments);
  };
}


if (typeof global.otapReconcileMcqAnswerAndSolution !== "function") {
  global.otapReconcileMcqAnswerAndSolution = otapReconcileMcqAnswerAndSolution;
}
// Tự động đồng bộ đáp án & chữ cái lời giải khi nạp/hiển thị câu MCQ từ JSON
if (typeof global.applyMathTypeConversionToQuestion === "function" && !global._v94_2_mtHooked) {
  global._v94_2_mtHooked = true;
  const _origMt = global.applyMathTypeConversionToQuestion;
  global.applyMathTypeConversionToQuestion = function(qObj, forceReconvert) {
    const res = _origMt.apply(this, arguments);
    return otapReconcileMcqAnswerAndSolution(res);
  };
}

global.OTAP_V94 = {
  version: "1.0-v94",
  isQuestionCertified,
  setQuestionCertified,
  countCertified,
  quickMathAuditQuestion,
  cleanOrphanLatex,
  openExpertAuditModal,
  syncExpertChapters,
  syncExpertLessons,
  runQuickMathScan,
  runAiBlindSolveBatch,
  cleanLatexOnOne,
  certifyAndSkip,
  openEditorFor,
  openBugReportModal,
  submitBugReport,
  openBugInboxModal,
  renderBugInbox,
  readBugReports,
  writeBugReports,
  refreshFloatingBugCounter: refreshFloatingBugCounterV95,
  syncBugChapters,
  syncBugLessons,
  saveBugLabel,
  certifyBugQuestion,
  setBugStatus,
  enhanceYccdModalInDom,
  injectToolbarButtons
};

// V98 PERF: Gỡ bỏ setInterval(1800ms) chạy vĩnh viễn gây hao CPU/đứng hình điện thoại!
// Thay bằng móc sự kiện gọn nhẹ khi phân quyền hoặc khi người dùng bấm mở hộp thoại.
function syncV94RoleToolbarOnce(){
  try{
    const role = (global.currentUser && global.currentUser.role) || "";
    const existing = document.getElementById("v94-floating-tools");
    // V98 UI: Ẩn thanh nổi góc dưới phải (đã gom gọn lên Topbar & Điều hành) để không che nội dung
    if(existing) existing.remove();
    if(role === "teacher" || role === "admin"){
      enhanceYccdModalInDom();
    }
  }catch(_){}
}
if(typeof global.applyRolePermissions === "function" && !global.applyRolePermissions._v98CleanV94){
  const _origApV94 = global.applyRolePermissions;
  const _wrapApV94 = function(){
    const r = _origApV94.apply(this, arguments);
    setTimeout(syncV94RoleToolbarOnce, 80);
    return r;
  };
  _wrapApV94._v98CleanV94 = true;
  global.applyRolePermissions = _wrapApV94;
}
document.addEventListener("click", function(ev){
  const t = ev && ev.target;
  if(t && t.closest && t.closest("[onclick*='Yccd'], [onclick*='yccd'], [onclick*='Audit']")){
    setTimeout(enhanceYccdModalInDom, 150);
  }
}, true);

})(window);;

/* === MODULE: v76_v95_cloud_sync_bugreport_and_mastery_auditor.js === */
(function(global){
"use strict";

/* ============================================================================
   V95 — ĐỒNG BỘ ĐĂNG KÝ GMAIL ĐA THIẾT BỊ + BÁO LỖI CÂU HỎI TỪ HỌC SINH (CLOUD)
         + CHỐNG LỆCH ĐÁP ÁN KHI TRỘN ĐỀ + TRẠM RÀ SOÁT CÂU CHUẨN THÁP 10 TẦNG
   ============================================================================ */

const DEFAULT_SHEETS_URL_V95="https://script.google.com/macros/s/AKfycbzcfIJe4hJbIu9DbWye9duvuMCAc9WaNZReL54GM1NORxjQqmr0NVUsERgI38S7rCUT/exec";
const DEFAULT_SPREADSHEET_ID_V95="1aLpd5kjLcP2UGcuVlAvkvmsjJkCez92VP3tpO6oUMD8";
const QUARANTINE_LS_KEY="OTAP_MASTERY_QUARANTINE_IDS_V95";
const MASTERY_CERT_KEY="OTAP_TEACHER_CERTIFIED_IDS_V94";

let _cloudSyncInFlightV95=null;
let _lastCloudSyncTsV95=0;
let _auditorTabV95="issues"; // "issues" | "coverage"

function escH(s){
  return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function stripPlain(s){
  if(global.OTAP_V93&&typeof global.OTAP_V93.stripHtmlPlain==="function"){
    return global.OTAP_V93.stripHtmlPlain(s);
  }
  return String(s||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>/gi," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
}

function getSheetsUrlV95(){
  if(typeof global.otapGetSheetsUrl==="function"){
    const u=String(global.otapGetSheetsUrl()||"").trim();
    if(u)return u;
  }
  if(global.siteConfig&&global.siteConfig.sheetsUrl&&String(global.siteConfig.sheetsUrl).trim()){
    return String(global.siteConfig.sheetsUrl).trim();
  }
  return DEFAULT_SHEETS_URL_V95;
}

function getSpreadsheetIdV95(){
  if(typeof global.otapGetSpreadsheetId==="function"){
    const id=String(global.otapGetSpreadsheetId()||"").trim();
    if(id)return id;
  }
  return DEFAULT_SPREADSHEET_ID_V95;
}

function readLocalJsonV95(key,fb){
  try{
    if(typeof global.otapReadJson==="function"){
      const v=global.otapReadJson(key,fb);
      if(v!==undefined&&v!==null)return v;
    }
  }catch(_){}
  try{
    const raw=localStorage.getItem(key);
    return raw?JSON.parse(raw):fb;
  }catch(_){return fb;}
}

function writeLocalJsonV95(key,val){
  try{
    if(typeof global.otapWriteJson==="function"){
      global.otapWriteJson(key,val);
      return;
    }
  }catch(_){}
  try{localStorage.setItem(key,JSON.stringify(val));}catch(_){}
}

/* ============================================================================
   PHẦN 1: CẦU NỐI CLOUD ZERO-CORS CHO TÀI KHOẢN GMAIL HS & BÁO LỖI CÂU HỎI
   ============================================================================ */
function isSystemKetQuaRowV95(row){
  if(!row)return false;
  let nm="",ex="";
  if(Array.isArray(row)){
    nm=String(row[1]||"").trim();
    ex=String(row[3]||"").trim();
  }else if(typeof row==="object"){
    nm=String(row.name||row.studentName||row.hoTen||"").trim();
    ex=String(row.exam||row.examId||row.maDe||"").trim();
  }
  return ex==="__OTAP_ACC_V95__"||ex==="__OTAP_BUG_V95__"||ex==="__OTAP_BUG_STATUS_V95__"
    ||nm==="[OTAP_ACC]"||nm==="[OTAP_BUG]"||nm==="[OTAP_BUG_ST]";
}

function postBugReportToCloudV95(rep){
  try{
    const sUrl=getSheetsUrlV95();
    if(!sUrl||!rep)return Promise.resolve(false);
    const compact={
      id:rep.id,
      ca:rep.createdAt||new Date().toLocaleString("vi-VN"),
      ts:Number(rep.updatedTs)||Date.now(),
      st:rep.status||"OPEN",
      rn:String(rep.reporterName||"Học sinh").slice(0,60),
      rc:String(rep.reporterClass||"").slice(0,20),
      em:String(rep.reporterEmail||"").slice(0,70),
      rs:String(rep.reason||"").slice(0,110),
      nt:String(rep.note||"").slice(0,200),
      qid:String(rep.questionId||""),
      exId:String(rep.examId||""),
      qIdx:typeof rep.qIndex==="number"?rep.qIndex:-1,
      g:String(rep.grade||"12"),
      ch:String(rep.chapterId||""),
      ls:String(rep.lessonId||""),
      src:String(rep.sourceMode||rep.examTitle||"").slice(0,70),
      ua:String(rep.userAnsText||"").slice(0,90),
      ka:String(rep.systemAnsText||"").slice(0,90),
      sp:String(rep.stemPreview||"").slice(0,160)
    };
    const payload={
      action:"reportQuestionBug",
      receiptId:compact.id,
      name:"[OTAP_BUG]",
      cls:compact.rc||"HS",
      exam:"__OTAP_BUG_V95__",
      score:0,
      detail:JSON.stringify(compact)
    };
    return fetch(sUrl,{
      method:"POST",
      mode:"no-cors",
      headers:{"Content-Type":"text/plain;charset=utf-8"},
      body:JSON.stringify(payload)
    }).then(function(){return true;}).catch(function(){return false;});
  }catch(_){
    return Promise.resolve(false);
  }
}

function postBugStatusToCloudV95(reportId,status){
  try{
    const sUrl=getSheetsUrlV95();
    if(!sUrl||!reportId)return Promise.resolve(false);
    const payload={
      name:"[OTAP_BUG_ST]",
      cls:String(status||"FIXED"),
      exam:"__OTAP_BUG_STATUS_V95__",
      score:0,
      detail:JSON.stringify({id:String(reportId),st:String(status||"FIXED"),ts:Date.now()})
    };
    return fetch(sUrl,{
      method:"POST",
      mode:"no-cors",
      headers:{"Content-Type":"text/plain;charset=utf-8"},
      body:JSON.stringify(payload)
    }).then(function(){return true;}).catch(function(){return false;});
  }catch(_){
    return Promise.resolve(false);
  }
}

function ingestBugRowsFromKetQuaV95(rows){
  if(!Array.isArray(rows)||!global.OTAP_V94||typeof global.OTAP_V94.readBugReports!=="function")return 0;
  const curList=global.OTAP_V94.readBugReports();
  const byId=new Map();
  curList.forEach(function(r){if(r&&r.id)byId.set(r.id,r);});
  const statusUpdates=new Map();
  let added=0,changed=false;

  rows.forEach(function(row){
    if(!row)return;
    let nm="",ex="",det="",tm="";
    if(Array.isArray(row)){
      tm=row[0];nm=String(row[1]||"").trim();ex=String(row[3]||"").trim();det=row[5];
    }else if(typeof row==="object"){
      tm=row.time||row.timestamp||"";
      nm=String(row.name||row.studentName||"").trim();
      ex=String(row.exam||row.examId||"").trim();
      det=row.detail||row.chiTiet||"";
    }
    if(ex==="__OTAP_BUG_STATUS_V95__"||nm==="[OTAP_BUG_ST]"){
      try{
        const d=typeof det==="string"?JSON.parse(det):det;
        if(d&&d.id&&d.st){
          const prev=statusUpdates.get(d.id);
          if(!prev||Number(d.ts||0)>=Number(prev.ts||0)){
            statusUpdates.set(d.id,{st:d.st,ts:Number(d.ts)||0});
          }
        }
      }catch(_){}
      return;
    }
    if(ex!=="__OTAP_BUG_V95__"&&nm!=="[OTAP_BUG]")return;
    try{
      const d=typeof det==="string"?JSON.parse(det):det;
      if(!d||!d.id||!d.qid)return;
      if(!byId.has(d.id)){
        const rec={
          id:d.id,
          createdAt:String(d.ca||tm||new Date().toLocaleString("vi-VN")),
          updatedTs:Number(d.ts)||0,
          status:d.st||"OPEN",
          reporterName:d.rn||"Học sinh",
          reporterClass:d.rc||"",
          reporterEmail:d.em||"",
          reason:d.rs||"Học sinh báo lỗi",
          note:d.nt||"",
          questionId:d.qid,
          examId:d.exId||"",
          qIndex:typeof d.qIdx==="number"?d.qIdx:-1,
          grade:String(d.g||"12"),
          chapterId:d.ch||"",
          lessonId:d.ls||"",
          sourceMode:d.src||"",
          userAnsText:d.ua||"",
          systemAnsText:d.ka||"",
          stemPreview:d.sp||"",
          snapshot:{q:d.sp||""},
          _fromCloud:true
        };
        byId.set(rec.id,rec);
        added++;
        changed=true;
      }
    }catch(_){}
  });

  statusUpdates.forEach(function(up,id){
    const rec=byId.get(id);
    if(rec&&Number(up.ts||0)>=Number(rec.updatedTs||0)&&rec.status!==up.st){
      rec.status=up.st;
      rec.updatedTs=up.ts;
      changed=true;
    }
  });

  if(changed){
    const merged=[...byId.values()].sort(function(a,b){return Number(b.updatedTs||0)-Number(a.updatedTs||0);});
    global.OTAP_V94.writeBugReports(merged);
    if(typeof global.OTAP_V94.refreshFloatingBugCounter==="function"){
      global.OTAP_V94.refreshFloatingBugCounter();
    }
  }
  return added;
}

function ingestAccountRowsFallbackV95(rows){
  if(!Array.isArray(rows))return 0;
  if(global.OTAP_GOV_V40&&typeof global.OTAP_GOV_V40.parseAccountFromSheetRowV95==="function"){
    const st=global.OTAP_GOV_V40.loadGovState();
    const map=new Map((st.accounts||[]).filter(Boolean).map(function(a){return [String(a.email||"").toLowerCase(),a];}));
    const delMap=st.deletedAccountEmails||{};
    let added=0,dirty=false;
    rows.forEach(function(r){
      const parsed=global.OTAP_GOV_V40.parseAccountFromSheetRowV95(r);
      if(!parsed||!parsed.email)return;
      const k=String(parsed.email).toLowerCase();
      if(parsed._deleted){
        delMap[k]={updatedTs:Number(parsed.updatedTs)||Date.now()};
        if(map.has(k)){map.delete(k);dirty=true;}
        return;
      }
      if(delMap[k]&&Number(delMap[k].updatedTs||0)>=Number(parsed.updatedTs||0))return;
      const prev=map.get(k);
      if(!prev){
        map.set(k,parsed);added++;dirty=true;
      }else if(Number(parsed.updatedTs||0)>Number(prev.updatedTs||0)){
        map.set(k,Object.assign({},prev,parsed));dirty=true;
      }
    });
    if(dirty){
      st.deletedAccountEmails=delMap;
      st.accounts=[...map.values()].sort(function(a,b){return Number(b.updatedTs||0)-Number(a.updatedTs||0);});
      global.OTAP_GOV_V40.saveGovState(st);
      if(typeof global.OTAP_GOV_V40.renderAdminAccountsTable==="function"){
        try{global.OTAP_GOV_V40.renderAdminAccountsTable();}catch(_){}
      }
    }
    return added;
  }
  return 0;
}

async function syncCloudBugsAndAccountsV95(showToast){
  if(_cloudSyncInFlightV95&&!showToast)return _cloudSyncInFlightV95;
  if(!showToast&&Date.now()-_lastCloudSyncTsV95<4000)return {ok:true,cached:true};

  _cloudSyncInFlightV95=(async function(){
    let newAcc=0,newBugs=0;
    try{
      if(typeof global.otapEnsureGovV40Loaded==="function"){
        await global.otapEnsureGovV40Loaded();
      }
      const sid=getSpreadsheetIdV95();
      const fastFetcher=global.otapFetchSystemRowsFastViaGviz||global.otapFetchSheetRowsViaGvizJsonp;
      if(sid&&typeof fastFetcher==="function"){
        const rows=await fastFetcher(sid,"KetQua",6500,Boolean(showToast));
        if(Array.isArray(rows)){
          newAcc=ingestAccountRowsFallbackV95(rows);
          newBugs=ingestBugRowsFromKetQuaV95(rows);
        }
      }
      // Dùng lại cache 4,5s vừa tải (không gọi lặp Google Sheets lần 2!)
      if(global.OTAP_GOV_V40&&typeof global.OTAP_GOV_V40.bootstrapGovFromRepo==="function"){
        await global.OTAP_GOV_V40.bootstrapGovFromRepo({forceRefresh:false});
        if(typeof global.OTAP_GOV_V40.renderAdminAccountsTable==="function"){
          try{global.OTAP_GOV_V40.renderAdminAccountsTable();}catch(_){}
        }
      }
      _lastCloudSyncTsV95=Date.now();
      mountTopbarBugInboxButtonV95();
      if(global.OTAP_V94&&typeof global.OTAP_V94.refreshFloatingBugCounter==="function"){
        global.OTAP_V94.refreshFloatingBugCounter();
      }
      if(showToast){
        const totalAcc=global.OTAP_GOV_V40?global.OTAP_GOV_V40.loadGovState().accounts.length:0;
        const openBugs=global.OTAP_V94?global.OTAP_V94.readBugReports().filter(function(x){return x&&x.status==="OPEN";}).length:0;
        alert("✅ ĐỒNG BỘ TỪ ĐIỆN THOẠI HỌC SINH (CLOUD) HOÀN TẤT!\n"
          +"• Tài khoản Email đã ghi nhận: "+totalAcc+" TK (mới tải thêm: +"+newAcc+")\n"
          +"• Báo lỗi câu hỏi chờ xử lý: "+openBugs+" báo lỗi (mới tải thêm: +"+newBugs+")");
      }
      return {ok:true,newAcc:newAcc,newBugs:newBugs};
    }catch(err){
      if(showToast)alert("⚠️ Chưa kết nối được Google Sheets: "+(err&&err.message||err));
      return {ok:false,error:String(err&&err.message||err)};
    }finally{
      _cloudSyncInFlightV95=null;
    }
  })();

  return _cloudSyncInFlightV95;
}

/* ============================================================================
   PHẦN 2: CHẶN DÒNG HỆ THỐNG KHỎI THỐNG KÊ ĐIỂM + NỐI NHÓM HS / CHIA SẺ THÁP
   ============================================================================ */
function installCloudAccountAndSheetHooksV95(){
  // 2A. Ẩn hoàn toàn dòng __OTAP_ACC_V95__ & __OTAP_BUG_V95__ khỏi bảng Thống kê điểm
  if(typeof global.otapNormalizeSheetRowToRecord==="function"&&!global.otapNormalizeSheetRowToRecord._v95Wrapped){
    const origNormRow=global.otapNormalizeSheetRowToRecord;
    const wrapNormRow=function(row){
      if(isSystemKetQuaRowV95(row)){
        try{
          ingestAccountRowsFallbackV95([row]);
          ingestBugRowsFromKetQuaV95([row]);
        }catch(_){}
        return null;
      }
      return origNormRow.apply(this,arguments);
    };
    wrapNormRow._v95Wrapped=true;
    global.otapNormalizeSheetRowToRecord=wrapNormRow;
  }

  // 2B. Khi mở hộp Đăng ký / Đăng nhập Gmail -> tự tải tài khoản từ Cloud để HS đăng ký trên ĐT vào được trên PC & ngược lại
  if(typeof global.openGmailRegisterModal==="function"&&!global.openGmailRegisterModal._v95Wrapped){
    const origOpenGm=global.openGmailRegisterModal;
    const wrapOpenGm=function(){
      const r=origOpenGm.apply(this,arguments);
      syncCloudBugsAndAccountsV95(false).then(function(){
        if(typeof global.otapCheckExistingEmailHint==="function"){
          try{global.otapCheckExistingEmailHint();}catch(_){}
        }
      });
      return r;
    };
    wrapOpenGm._v95Wrapped=true;
    global.openGmailRegisterModal=wrapOpenGm;
  }

  // 2C. Đảm bảo sau khi submitGmailRegistration thành công luôn đẩy lên Cloud Sheets ngay lập tức
  if(typeof global.submitGmailRegistration==="function"&&!global.submitGmailRegistration._v95Wrapped){
    const origSubGm=global.submitGmailRegistration;
    const wrapSubGm=async function(){
      const emBefore=String(document.getElementById("gmail-input")&&document.getElementById("gmail-input").value||"").trim().toLowerCase();
      const r=await origSubGm.apply(this,arguments);
      if(emBefore&&global.OTAP_GOV_V40&&typeof global.OTAP_GOV_V40.findAccountByEmail==="function"){
        const acc=global.OTAP_GOV_V40.findAccountByEmail(emBefore);
        if(acc&&typeof global.OTAP_GOV_V40.postAccountToCloudSheetsV95==="function"){
          global.OTAP_GOV_V40.postAccountToCloudSheetsV95(acc);
        }
      }
      return r;
    };
    wrapSubGm._v95Wrapped=true;
    global.submitGmailRegistration=wrapSubGm;
  }

  // 2D. Khi HS xác thực Email/SĐT trực tiếp trên thẻ Tháp Năng Lực -> cũng đẩy về Admin!
  if(global.OTAP_V83&&typeof global.OTAP_V83.verifyStudentContact==="function"&&!global.OTAP_V83.verifyStudentContact._v95Wrapped){
    const origVerify=global.OTAP_V83.verifyStudentContact;
    const wrapVerify=function(){
      const inp=document.getElementById("v83-student-contact-inp");
      const raw=String(inp&&inp.value||"").trim();
      const r=origVerify.apply(this,arguments);
      if(raw){
        const u=global.currentUser||{};
        const isEm=raw.indexOf("@")>=0;
        if(isEm&&global.OTAP_GOV_V40&&typeof global.OTAP_GOV_V40.upsertAccountRecord==="function"){
          global.OTAP_GOV_V40.upsertAccountRecord({
            email:raw,
            role:"student",
            fullName:u.name||raw.split("@")[0],
            cls:u.cls||"",
            note:"Xác thực từ Tháp Năng Lực",
            status:"approved"
          });
        }
      }
      return r;
    };
    wrapVerify._v95Wrapped=true;
    global.OTAP_V83.verifyStudentContact=wrapVerify;
  }

  // 2E. Gắn bộ chọn nhanh "HS đã đăng ký Email/SĐT (Cloud)" vào Modal Nhóm HS & Modal Chia sẻ Tháp
  if(global.OTAP_V83&&typeof global.OTAP_V83.openGroupsModal==="function"&&!global.OTAP_V83.openGroupsModal._v95Wrapped){
    const origOpenGrp=global.OTAP_V83.openGroupsModal;
    const wrapOpenGrp=function(){
      const r=origOpenGrp.apply(this,arguments);
      setTimeout(injectRegisteredGmailPickerIntoGroupsModalV95,60);
      syncCloudBugsAndAccountsV95(false).then(function(){
        setTimeout(injectRegisteredGmailPickerIntoGroupsModalV95,60);
      });
      return r;
    };
    wrapOpenGrp._v95Wrapped=true;
    global.OTAP_V83.openGroupsModal=wrapOpenGrp;
  }

  if(global.OTAP_V83&&typeof global.OTAP_V83.openMasteryShareModal==="function"&&!global.OTAP_V83.openMasteryShareModal._v95Wrapped){
    const origOpenSh=global.OTAP_V83.openMasteryShareModal;
    const wrapOpenSh=function(){
      const r=origOpenSh.apply(this,arguments);
      setTimeout(injectRegisteredGmailHelperIntoShareModalV95,60);
      syncCloudBugsAndAccountsV95(false).then(function(){
        setTimeout(injectRegisteredGmailHelperIntoShareModalV95,60);
      });
      return r;
    };
    wrapOpenSh._v95Wrapped=true;
    global.OTAP_V83.openMasteryShareModal=wrapOpenSh;
  }
}

function getRegisteredStudentAccountsV95(){
  if(!global.OTAP_GOV_V40||typeof global.OTAP_GOV_V40.loadGovState!=="function")return [];
  const st=global.OTAP_GOV_V40.loadGovState();
  return (st.accounts||[]).filter(function(a){return a&&a.role==="student"&&a.email&&a.status!=="locked";});
}

function injectRegisteredGmailPickerIntoGroupsModalV95(){
  const body=document.getElementById("v83-groups-body");
  if(!body)return;
  const old=document.getElementById("v95-grp-gmail-picker");
  if(old)old.remove();
  const addNameInp=document.getElementById("v83-add-st-name");
  if(!addNameInp)return;
  const hostCard=addNameInp.closest("div[style*='background:#f0fdf4']");
  if(!hostCard||!hostCard.parentNode)return;

  const stuAccs=getRegisteredStudentAccountsV95();
  const box=document.createElement("div");
  box.id="v95-grp-gmail-picker";
  box.style.cssText="background:#faf5ff;border:1.5px solid #c4b5fd;border-radius:10px;padding:10px 12px;margin-bottom:10px;";
  box.innerHTML=
    "<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;'>"
      +"<div style='font-weight:800;font-size:0.84rem;color:#5b21b6;'>📱 Cách 3: Chọn từ Học sinh đã đăng ký Email/Gmail trên Điện thoại ("+stuAccs.length+" HS)</div>"
      +"<div style='display:flex;gap:6px;'>"
        +"<button type='button' class='btn btn-outline btn-xs' onclick='window.OTAP_V95.syncCloudBugsAndAccounts(true).then(window.OTAP_V95.refreshGroupGmailPicker)'>🔄 Tải ĐK mới</button>"
        +(stuAccs.length?"<button type='button' class='btn btn-success btn-xs' onclick='window.OTAP_V95.addCheckedGmailStudentsToGroup()'>➕ Thêm Email đã chọn vào nhóm</button>":"")
      +"</div>"
    +"</div>"
    +(stuAccs.length
      ?("<div style='max-height:130px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:4px;font-size:0.79rem;'>"
        +stuAccs.map(function(a){
          return "<label style='display:flex;align-items:center;gap:5px;padding:4px 7px;background:#fff;border:1px solid #ddd6fe;border-radius:6px;cursor:pointer;'>"
            +"<input type='checkbox' class='v95-gmail-stu-chk' data-name='"+escH(a.fullName)+"' data-cls='"+escH(a.cls)+"' data-email='"+escH(a.email)+"'>"
            +"<span><b>"+escH(a.fullName)+"</b> ("+escH(a.cls||"HS")+")<br><small style='color:#6d28d9;'>"+escH(a.email)+"</small></span>"
          +"</label>";
        }).join("")
        +"</div>")
      :"<div style='font-size:0.79rem;color:#64748b;'>Chưa có học sinh nào đăng ký Email hoặc bấm <b>🔄 Tải ĐK mới</b> để đồng bộ từ Google Sheets.</div>");
  hostCard.parentNode.insertBefore(box,hostCard.nextSibling);
}

function addCheckedGmailStudentsToGroupV95(){
  const checks=[...document.querySelectorAll(".v95-gmail-stu-chk:checked")];
  if(!checks.length){alert("Vui lòng tích chọn ít nhất 1 học sinh đã đăng ký Email.");return;}
  const bulkTa=document.getElementById("v83-bulk-members-txt");
  if(bulkTa&&global.OTAP_V83&&typeof global.OTAP_V83.addBulkMembers==="function"){
    bulkTa.value=checks.map(function(c){
      return (c.getAttribute("data-name")||"")+" | "+(c.getAttribute("data-cls")||"")+" | "+(c.getAttribute("data-email")||"");
    }).join("\n");
    global.OTAP_V83.addBulkMembers();
    setTimeout(injectRegisteredGmailPickerIntoGroupsModalV95,60);
  }
}

function injectRegisteredGmailHelperIntoShareModalV95(){
  const ta=document.getElementById("v83-sh-contacts");
  if(!ta||!ta.parentNode)return;
  const old=document.getElementById("v95-share-gmail-helper");
  if(old)old.remove();
  const stuAccs=getRegisteredStudentAccountsV95();
  const bar=document.createElement("div");
  bar.id="v95-share-gmail-helper";
  bar.style.cssText="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;padding:6px 9px;background:#fff;border:1px solid #86efac;border-radius:7px;font-size:0.79rem;";
  bar.innerHTML=
    "<span>📱 Đang có <b>"+stuAccs.length+" học sinh</b> đã đăng ký Email từ điện thoại/máy tính.</span>"
    +"<div style='display:flex;gap:6px;'>"
      +"<button type='button' class='btn btn-outline btn-xs' onclick='window.OTAP_V95.syncCloudBugsAndAccounts(true).then(window.OTAP_V95.refreshShareGmailHelper)'>🔄 Đồng bộ Email mới</button>"
      +(stuAccs.length?"<button type='button' class='btn btn-success btn-xs' onclick='window.OTAP_V95.fillRegisteredEmailsToShareBox()'>➕ Đưa tất cả "+stuAccs.length+" Email HS vào ô dưới</button>":"")
    +"</div>";
  ta.parentNode.insertBefore(bar,ta);
}

function fillRegisteredEmailsToShareBoxV95(){
  const ta=document.getElementById("v83-sh-contacts");
  if(!ta)return;
  const stuAccs=getRegisteredStudentAccountsV95();
  const set=new Set(ta.value.split(/[\r\n,;]+/).map(function(x){return x.trim().toLowerCase();}).filter(Boolean));
  stuAccs.forEach(function(a){if(a.email)set.add(a.email.toLowerCase());if(a.phone)set.add(a.phone);});
  ta.value=[...set].join("\n");
}

/* ============================================================================
   PHẦN 3: CHỐNG LỆCH ĐÁP ÁN KHI TRỘN ĐỀ & NÚT BÁO LỖI Ở ÔN LUYỆN / PHÒNG THI
   ============================================================================ */
function installExamShuffleAndStudentBugButtonHooksV95(){
  // 3A. Sửa triệt để beginExamSession khi trộn phương án A-D (hỗ trợ answer chuỗi "B"/"2", khớp lời giải 6 lớp, trùng text phương án)
  if(typeof global.beginExamSession==="function"&&!global.beginExamSession._v95Wrapped){
    const origBegin=global.beginExamSession;
    const wrapBegin=function(meta,rawQuestions){
      const healedRaw=(Array.isArray(rawQuestions)?rawQuestions:[]).filter(Boolean).map(function(item){
        const cp=Object.assign({},item);
        if(Array.isArray(item.options))cp.options=item.options.slice();
        if(Array.isArray(item.statements))cp.statements=item.statements.map(function(s){return Object.assign({},s);});
        if(global.OTAP_V93){
          if(cp.type==="mcq"&&Array.isArray(cp.options)&&cp.options.length>=2){
            const vr=global.OTAP_V93.resolveVerifiedMcqAnswer(cp,true);
            cp._v95MultiCorrect=vr.multiCorrectIndices||[];
          }else if(cp.type==="short"){
            global.OTAP_V93.resolveVerifiedShortAnswer(cp,true);
          }else if(cp.type==="tf"&&Array.isArray(cp.statements)){
            cp.statements.forEach(function(st){if(st)st.correct=global.OTAP_V93.parseStrictBool(st.correct);});
            global.OTAP_V93.reconcileTfStatementsWithSolution(cp,true);
          }
        }
        return cp;
      });

      const ret=origBegin.call(this,meta,healedRaw);

      // Cố định lại bản đồ trộn phương án bất biến trên global.preparedQuestions
      try{
        if(Array.isArray(global.preparedQuestions)){
          global.preparedQuestions.forEach(function(pq){
            if(!pq||pq.type!=="mcq"||!Array.isArray(pq.options)||pq.options.length<2)return;
            const vr=(global.OTAP_V93&&typeof global.OTAP_V93.resolveVerifiedMcqAnswer==="function")
              ?global.OTAP_V93.resolveVerifiedMcqAnswer(pq,true)
              :{index:(typeof pq.answer==="number"?pq.answer:0),multiCorrectIndices:[]};
            const rightOrig=vr.index>=0?vr.index:0;
            const multiSet=new Set(Array.isArray(vr.multiCorrectIndices)?vr.multiCorrectIndices:[]);
            multiSet.add(rightOrig);

            // Tạo mảng đối tượng có gắn cờ isCorrect trước khi trộn
            const tagged=pq.options.map(function(txt,oi){
              return {origIdx:oi,text:txt,isCorrect:multiSet.has(oi),isPrimary:oi===rightOrig};
            });
            for(let i=tagged.length-1;i>0;i--){
              const j=Math.floor(Math.random()*(i+1));
              const tmp=tagged[i];tagged[i]=tagged[j];tagged[j]=tmp;
            }
            pq._v95OptMap=tagged;
            pq.mixedOptions=tagged.map(function(o){return o.text;});
            const primIdx=tagged.findIndex(function(o){return o.isPrimary;});
            pq.correctIndex=primIdx>=0?primIdx:0;
          });
          if(typeof global.renderQuestions==="function"){
            global.renderQuestions();
          }
        }
      }catch(_){}
      return ret;
    };
    wrapBegin._v95Wrapped=true;
    global.beginExamSession=wrapBegin;
  }

  // 3B. Gắn nút "🚩 Báo lỗi câu này" vào từng câu trong màn hình đang làm bài (#questions-container)
  if(typeof global.renderQuestions==="function"&&!global.renderQuestions._v95Wrapped){
    const origRenderQ=global.renderQuestions;
    const wrapRenderQ=function(){
      const r=origRenderQ.apply(this,arguments);
      decorateExamQuestionCardsWithBugBtnV95("#questions-container",false);
      return r;
    };
    wrapRenderQ._v95Wrapped=true;
    global.renderQuestions=wrapRenderQ;
  }

  // 3C. Bọc submitExam để chấm chuẩn câu Trả lời ngắn tương đương + đa phương án đúng + gắn nút "🚩 Báo lỗi câu này" ở màn Xem kết quả (#review-container)
  if(typeof global.submitExam==="function"&&!global.submitExam._v95Wrapped){
    const origSubmit=global.submitExam;
    const wrapSubmit=function(){
      try{
        if(Array.isArray(global.preparedQuestions)){
          global.preparedQuestions.forEach(function(pq,idx){
            if(!pq)return;
            // Nếu câu MCQ có 2 phương án đều đúng theo BBT (VD: 2 khoảng nghịch biến) và HS chọn 1 trong 2 phương án đúng đó -> khớp correctIndex cho HS hưởng trọn điểm!
            if(pq.type==="mcq"&&Array.isArray(pq._v95OptMap)){
              const sel=document.querySelector('input[name="q_'+idx+'"]:checked');
              const uIdx=sel?parseInt(sel.value,10):-1;
              if(uIdx>=0&&pq._v95OptMap[uIdx]&&pq._v95OptMap[uIdx].isCorrect){
                pq.correctIndex=uIdx;
              }
            }
            // Nếu câu Short HS nhập kết quả tương đương toán học (VD: 43,0 vs 43; 25/2 vs 12,5; 4,06 vs 4,1 khi thiếu làm tròn)
            if(pq.type==="short"&&global.OTAP_V93&&typeof global.OTAP_V93.isShortAnswerEquivalent==="function"){
              const inp=document.getElementById("q_short_"+idx);
              if(inp){
                const rawVal=inp.value;
                if(rawVal&&global.OTAP_V93.isShortAnswerEquivalent(rawVal,pq.answer,pq.q)){
                  pq._v95OriginalStudentRaw=rawVal;
                  inp.value=String(pq.answer);
                }
              }
            }
          });
        }
      }catch(_){}

      const r=origSubmit.apply(this,arguments);
      decorateExamQuestionCardsWithBugBtnV95("#review-container",true);
      return r;
    };
    wrapSubmit._v95Wrapped=true;
    global.submitExam=wrapSubmit;
  }
}

function decorateExamQuestionCardsWithBugBtnV95(containerSel,isReview){
  const host=document.querySelector(containerSel);
  if(!host)return;
  const cards=host.querySelectorAll(".question-card");
  cards.forEach(function(card,idx){
    if(card.querySelector(".v95-stu-bug-btn"))return;
    const titleEl=card.querySelector(".q-title")||card.firstElementChild;
    if(!titleEl)return;

    // Nếu là màn xem lại kết quả MCQ đã trộn phương án: đồng bộ chữ cái "Chọn X" cuối lời giải với chữ cái hiển thị thực tế
    if(isReview&&Array.isArray(global.preparedQuestions)&&global.preparedQuestions[idx]){
      const pq=global.preparedQuestions[idx];
      if(pq.type==="mcq"&&typeof pq.correctIndex==="number"){
        const dispLet="ABCD"[pq.correctIndex]||"A";
        const solBox=card.querySelector(".solution-box");
        if(solBox){
          solBox.innerHTML=solBox.innerHTML.replace(/((?:vậy\s*)?(?:chọn(?:\s+đáp\s*án|\s+phương\s*án)?|đáp\s*án\s+đúng\s+là)\s*[:.]?\s*)[A-D](?=\s*(?:[\.\)\!<]|$))/gi,"$1"+dispLet);
        }
      }
    }

    const btn=document.createElement("button");
    btn.type="button";
    btn.className="btn btn-outline btn-xs v95-stu-bug-btn";
    btn.style.cssText="float:right;margin-left:8px;padding:2px 8px;font-size:0.74rem;border-color:#fca5a5;color:#b91c1c;background:#fff;";
    btn.textContent="🚩 Báo lỗi câu này";
    btn.title="Báo cho Thầy/Cô kiểm tra nếu câu hỏi bị lệch đáp án, lỗi công thức hoặc thiếu dữ kiện";
    btn.onclick=function(){reportExamQuestionBugV95(idx,isReview);};
    titleEl.insertBefore(btn,titleEl.firstChild);
  });
}

function reportExamQuestionBugV95(qIdx,isReview){
  if(!global.OTAP_V94||typeof global.OTAP_V94.openBugReportModal!=="function")return;
  const pq=(Array.isArray(global.preparedQuestions)&&global.preparedQuestions[qIdx])||{};
  const meta=global.activeExamMeta||{};
  let uTxt="",kTxt="";

  if(pq.type==="mcq"){
    const opts=Array.isArray(pq.mixedOptions)?pq.mixedOptions:(pq.options||[]);
    const sel=document.querySelector('input[name="q_'+qIdx+'"]:checked');
    const uIdx=sel?parseInt(sel.value,10):-1;
    uTxt=(uIdx>=0&&opts[uIdx])?(("ABCD"[uIdx]||uIdx)+". "+stripPlain(opts[uIdx]).slice(0,60)):(isReview?"(Xem lại sau nộp)":"(Chưa chọn)");
    const kIdx=typeof pq.correctIndex==="number"?pq.correctIndex:0;
    kTxt=opts[kIdx]?(("ABCD"[kIdx]||kIdx)+". "+stripPlain(opts[kIdx]).slice(0,60)):"";
  }else if(pq.type==="tf"){
    const sts=Array.isArray(pq.statements)?pq.statements:[];
    kTxt=["a","b","c","d"].map(function(l,i){return l+")"+(sts[i]&&sts[i].correct?"Đ":"S");}).join(" ");
    const uArr=["a","b","c","d"].map(function(l,i){
      const sel=document.querySelector('input[name="q_'+qIdx+'_'+i+'"]:checked');
      return l+")"+(sel?(sel.value==="true"?"Đ":"S"):"?");
    });
    uTxt=uArr.join(" ");
  }else if(pq.type==="short"){
    const inp=document.getElementById("q_short_"+qIdx);
    uTxt=pq._v95OriginalStudentRaw||(inp?inp.value:"")||"(Trống)";
    kTxt=String(pq.answer??"");
  }

  global.OTAP_V94.openBugReportModal({
    questionObj:pq,
    questionId:pq.id,
    examId:meta.id||"",
    examTitle:meta.title||"",
    qIndex:qIdx,
    grade:pq.grade||meta.grade||global.selectedFolderGrade||"12",
    sourceMode:(meta.title||"Đề thi / Ôn luyện")+" (Câu "+(qIdx+1)+")",
    userAnsText:uTxt,
    systemAnsText:kTxt
  });
}

function mountTopbarBugInboxButtonV95(){
  const bar=document.getElementById("staff-topbar-actions");
  if(!bar)return;
  const u=global.currentUser||{};
  const isStaff=(u.role==="admin"||u.role==="teacher");
  let btn=document.getElementById("v95-top-bug-btn");
  const openCnt=(global.OTAP_V94&&typeof global.OTAP_V94.readBugReports==="function")
    ?global.OTAP_V94.readBugReports().filter(function(r){return r&&r.status==="OPEN";}).length:0;
  if(!btn){
    btn=document.createElement("button");
    btn.id="v95-top-bug-btn";
    btn.type="button";
    btn.className="btn btn-outline btn-sm";
    btn.style.cssText="border-color:#ef4444;color:#b91c1c;font-weight:800;";
    btn.onclick=function(){
      if(global.OTAP_V94&&typeof global.OTAP_V94.openBugInboxModal==="function"){
        global.OTAP_V94.openBugInboxModal();
      }
    };
    const grpBtn=document.getElementById("v83-btn-top-groups")||document.getElementById("btn-top-stats");
    if(grpBtn&&grpBtn.parentNode===bar)bar.insertBefore(btn,grpBtn.nextSibling);
    else bar.appendChild(btn);
  }
  btn.textContent="🚩 Báo lỗi HS/GV ("+openCnt+")";btn.title="Mở hộp thư rà soát lỗi HS/GV báo — chỉnh sửa đề & dán nhãn trực tiếp";
  btn.classList.toggle("hidden",!isStaff);
}

/* ============================================================================
   PHẦN 4: TRẠM RÀ SOÁT & CHUẨN HÓA CÂU HỎI ĐẠT CHUẨN THI THÁP 10 TẦNG (8 CỔNG)
   ============================================================================ */
function getQuarantineMapV95(){
  const obj=readLocalJsonV95(QUARANTINE_LS_KEY,{});
  return (obj&&typeof obj==="object"&&!Array.isArray(obj))?obj:{};
}

function saveQuarantineMapV95(map){
  writeLocalJsonV95(QUARANTINE_LS_KEY,map||{});
}

function isCertifiedV95(q){
  if(!q)return false;
  if(global.OTAP_V94&&typeof global.OTAP_V94.isQuestionCertified==="function"){
    return global.OTAP_V94.isQuestionCertified(q);
  }
  const map=readLocalJsonV95(MASTERY_CERT_KEY,{});
  return Boolean(q._teacherCertified||(q.id&&map&&map[q.id]));
}

function hasVisualInHtmlV95(html){
  const s=String(html||"");
  return /<svg\b|<img\b|<table\b|\[DIAGRAM:/i.test(s);
}

function auditQuestionForMastery10LevelsV95(q){
  const issues=[];
  if(!q||typeof q!=="object"||!q.id)return {issues:[{code:"INVALID",severity:"hard",msg:"Câu hỏi rỗng hoặc thiếu ID"}],hardFail:true};
  if(isCertifiedV95(q))return {issues:[],hardFail:false,certified:true};

  const qMap=getQuarantineMapV95();
  if(qMap[q.id]){
    issues.push({code:"MANUAL_QUARANTINE",severity:"hard",msg:"GV đang tạm khóa câu này khỏi Tháp 10 Tầng"});
  }

  const rawQ=String((q._rawSource&&q._rawSource.q)||q.q||"");
  const rawSol=String((q._rawSource&&q._rawSource.solution)||q.solution||"");
  const plainQ=stripPlain(rawQ);
  const plainSol=stripPlain(rawSol);

  // Cổng GDPT 2018: Chặn dùng đạo hàm cấp hai y''/f''(x) cho bài cực trị/tối ưu Toán 12 (và các bài không phải Bài 33 Toán 11)
  const _isGdptAcc=(global.OTAP_V107&&typeof global.OTAP_V107.isQuestionGdpt2018Accepted==="function"&&global.OTAP_V107.isQuestionGdpt2018Accepted(q));
  const _stemAsksY2=/(?:(?<![a-zA-Z])(?:y|f|g|s)\s*(?:''|′′|″|\^\{\s*''\s*\}|\^\{\s*\\prime\\prime\s*\})(?![a-zA-Z0-9])|đạo\s*hàm\s*cấp\s*(?:hai|2)|gia\s*tốc\s*tức\s*thời)/i.test(rawQ+" "+plainQ);
  const _isLegitT11B33=(String(q.grade)==="11"&&(/T11_C9_B33/i.test(String(q.lessonId||""))||_stemAsksY2));
  const _usesY2Sol=/(?:(?<![a-zA-Z])(?:y|f|g|h|C|V|S|P|R|L)\s*(?:''|′′|″|\^\{\s*''\s*\}|\^\{\s*\\prime\\prime\s*\})(?![a-zA-Z0-9])|\\frac\{\s*d\^2\s*[yf]\s*\}\{\s*d\s*x\^2\s*\}|đạo\s*hàm\s*cấp\s*(?:hai|2)|quy\s*tắc\s*(?:2|hai)\s*tìm\s*cực\s*trị)/i.test(rawSol+" "+plainSol);
  if(_usesY2Sol&&!_isLegitT11B33&&!_isGdptAcc){
    issues.push({code:"GDPT2018_Y2_FORBIDDEN",severity:"hard",msg:"Lời giải dùng đạo hàm cấp 2 (y'') không đúng chuẩn SGK GDPT 2018 — cần đổi sang xét dấu y' / Bảng biến thiên"});
  }

  // Cổng 1: Lời giải chi tiết (bắt buộc cho Tháp 10 Tầng để HS tự học & vá lỗ hổng)
  if(plainSol.length<10){
    issues.push({code:"NO_SOLUTION",severity:"soft",msg:"Thiếu lời giải chi tiết (học sinh làm sai trên Tháp sẽ không có hướng dẫn vá lỗ hổng)"});
  }

  // Cổng 2: Mã LaTeX vỡ (\right., \left., \{1. thiếu }, \n thô)
  if(/\\(?:left|right)\./.test(rawQ)||/\\(?:left|right)\./.test(rawSol)){
    issues.push({code:"LATEX_ORPHAN",severity:"soft",autoFixable:true,msg:"Còn sót mã LaTeX thừa (\\left. hoặc \\right.)"});
  }
  if(/\\\{\s*[-0-9a-zA-Z,;]+\s*\.(?!\d)/.test(rawQ)||(Array.isArray(q.statements)&&q.statements.some(function(st){return /\\\{\s*[-0-9a-zA-Z,;]+\s*(?:$|\.(?!\d))/.test(String(st&&st.text||""));}))){
    issues.push({code:"BROKEN_SET_BRACE",severity:"soft",autoFixable:true,msg:"Tập hợp thiếu dấu đóng ngoặc nhọn '}' (VD: ℝ \\ {1.)"});
  }

  // Cổng 3: Thiếu hình/bảng khi đề tham chiếu "như hình vẽ / bảng sau / đồ thị bên" HOẶC gắn nhầm hình lực vào câu tọa độ Oxyz
  const mentionsVisual=/(?:như\s+hình\s+(?:vẽ|bên|dưới)|đồ\s+thị\s+(?:như\s+)?hình\s+(?:bên|vẽ)|bảng\s+biến\s+thiên\s+như\s+hình|(?:cho\s+bởi|ghi\s+lại\s+ở|thu\s+được)\s+bảng\s+sau\s*[:.]?\s*(?:$|\.\s))/i.test(plainQ);
  const hasInlineBracketTable=/\[\s*-?\d+\s*;\s*-?\d+\s*[\]\)]/.test(plainQ);
  if(mentionsVisual&&!hasVisualInHtmlV95(q.q)&&!hasInlineBracketTable){
    issues.push({code:"MISSING_VISUAL",severity:"hard",msg:"Đề tham chiếu 'hình vẽ / bảng sau' nhưng chưa có hình SVG hoặc bảng số liệu (Cấm đưa vào Tháp)"});
  }
  if(/hệ\s+tọa\s+độ\s+Oxyz[\s\S]{0,80}cho\s+ba\s+điểm\s+A/i.test(plainQ)&&!/lực|đèn|treo|dây|vật\s+nặng/i.test(plainQ)&&/>T[₁1]</.test(String(q.q||""))){
    issues.push({code:"WRONG_FORCE_SVG",severity:"soft",autoFixable:true,msg:"Câu tọa độ tam giác Oxyz thuần túy bị gắn nhầm hình phân tích lực thực tế (T1, T2, T3, P)"});
  }

  // Cổng 4: Kiểm định riêng cho Trắc nghiệm 4 lựa chọn (MCQ)
  if(q.type==="mcq"){
    const opts=Array.isArray(q.options)?q.options:[];
    if(opts.length!==4){
      issues.push({code:"MCQ_OPT_COUNT",severity:"hard",msg:"Trắc nghiệm không đủ 4 phương án A, B, C, D (hiện có "+opts.length+")"});
    }else{
      const sigs=opts.map(function(o){
        return global.OTAP_V93?global.OTAP_V93.compactMathToken(global.OTAP_V93.normMathToken(o)):stripPlain(o).toLowerCase();
      });
      if(sigs.some(function(s){return !s;})){
        issues.push({code:"MCQ_EMPTY_OPT",severity:"hard",msg:"Có phương án lựa chọn bị rỗng nội dung"});
      }else if(new Set(sigs).size<4){
        issues.push({code:"MCQ_DUP_OPT",severity:"hard",msg:"Có ≥ 2 phương án A–D bị trùng nội dung toán học"});
      }

      if(global.OTAP_V93){
        const storedIdx=global.OTAP_V93.parseMcqAnswerIndex(q.answer,4);
        if(typeof q.answer!=="number"||storedIdx<0){
          issues.push({code:"MCQ_ANS_TYPE",severity:"soft",autoFixable:true,msg:"Đáp án lưu kiểu chuỗi '"+String(q.answer)+"' dễ gây lỗi khi trộn đề (cần chuẩn hóa 0..3)"});
        }
        const inf=global.OTAP_V93.inferTrueMcqAnswerFromSolution(q);
        if(inf&&inf.confidence==="high"&&inf.index>=0&&inf.index!==storedIdx){
          issues.push({
            code:"MCQ_ANS_CONFLICT",
            severity:"hard",
            autoFixable:true,
            inferredIdx:inf.index,
            msg:"Đáp án đang lưu ("+("ABCD"[storedIdx]||q.answer)+") LỆCH với Lời giải ("+("ABCD"[inf.index])+" — "+inf.reason+")"
          });
        }
        const multi=global.OTAP_V93.detectMultiCorrectMonotonicityMcq(q);
        if(multi.length>=2){
          issues.push({
            code:"MCQ_MULTI_TRUE",
            severity:"hard",
            msg:"Câu đơn điệu/BBT có tới "+multi.length+" phương án cùng đúng ("+multi.map(function(i){return "ABCD"[i];}).join(", ")+") làm HS chọn đúng vẫn dễ bị thiệt"
          });
        }
      }
    }
  }

  // Cổng 5: Kiểm định riêng cho Đúng / Sai (TF) — chuẩn NB(4 NB) | TH(2NB+2TH) | VD(2NB+1TH+1VD)
  if(q.type==="tf"){
    const sts=Array.isArray(q.statements)?q.statements:[];
    if(sts.length<4){
      issues.push({code:"TF_COUNT",severity:"hard",msg:"Câu Đúng/Sai thiếu đủ 4 mệnh đề a, b, c, d"});
    }else{
      const emptyIdx=[];
      for(let ti=0;ti<4;ti++){
        const stTxt=stripPlain((sts[ti]&&sts[ti].text)||"").replace(/^[a-d][\)\.\:\-]\s*/i,"").trim();
        if(stTxt.length<3||/^(đúng|sai|true|false)$/i.test(stTxt))emptyIdx.push("abcd"[ti]);
      }
      if(emptyIdx.length>0){
        issues.push({code:"TF_EMPTY_STATEMENT",severity:"hard",msg:"Câu Đúng/Sai bị RỖNG nội dung ý "+emptyIdx.join(", ")+") (cần xóa hoặc bổ sung mệnh đề)"});
      }
      const bools=sts.slice(0,4).map(function(s){return global.OTAP_V93?global.OTAP_V93.parseStrictBool(s&&s.correct):Boolean(s&&s.correct);});
      const trueCnt=bools.filter(Boolean).length;
      if(trueCnt===0||trueCnt===4){
        issues.push({code:"TF_ALL_SAME",severity:"soft",msg:"4 mệnh đề a–d đang toàn "+(trueCnt===4?"Đúng":"Sai")+" (nên có cả Đúng lẫn Sai)"});
      }
      const curLv=String(q.level||"").toUpperCase().trim();
      if(curLv!=="NB"&&curLv!=="TH"&&curLv!=="VD"){
        issues.push({code:"TF_NO_LEVEL",severity:"soft",autoFixable:true,msg:"Câu Đúng/Sai chưa gắn mức NB (4 NB) / TH (2NB+2TH) / VD (2NB+1TH+1VD)"});
      }
      if(global.OTAP_V93){
        const tfRec=global.OTAP_V93.reconcileTfStatementsWithSolution(q,false);
        if(tfRec.mismatches.length>0){
          issues.push({
            code:"TF_SOL_CONFLICT",
            severity:"hard",
            autoFixable:true,
            msg:"Mệnh đề "+tfRec.mismatches.map(function(m){return m.letter+")";}).join(", ")+" lệch Đúng/Sai so với lời giải chi tiết"
          });
        }
      }
    }
  }

  // Cổng 6: Kiểm định riêng cho Trả lời ngắn (SHORT) — chuẩn ≤ 4 ký tự, khớp phép tính, có quy tắc làm tròn
  if(q.type==="short"){
    const rawAns=String(q.answer??"").trim();
    const cleanAns=stripPlain(rawAns).replace(/\$/g,"").trim();
    if(!cleanAns){
      issues.push({code:"SHORT_EMPTY",severity:"hard",msg:"Câu Trả lời ngắn bị trống đáp án"});
    }else{
      if(cleanAns.length>4||/[a-zA-Zà-ỹ%]/.test(cleanAns)){
        issues.push({code:"SHORT_FORMAT",severity:"soft",autoFixable:true,msg:"Đáp án TLN '"+cleanAns+"' vượt 4 ký tự hoặc dính đơn vị/chữ"});
      }
      if(/[.,]\d+/.test(cleanAns)&&!/làm\s*tròn|hàng\s*phần|chữ\s*số\s*thập\s*phân/i.test(plainQ)){
        issues.push({code:"SHORT_ROUNDING",severity:"soft",autoFixable:true,msg:"Đáp án '"+cleanAns+"' là số thập phân nhưng đề chưa ghi quy tắc làm tròn"});
      }
      if(global.OTAP_V93){
        const arith=global.OTAP_V93.inspectSolutionArithmetic(q);
        const pAns=global.OTAP_V93.parseNumericExpr(cleanAns);
        if(arith.arithMismatches.length>0){
          const m=arith.arithMismatches[arith.arithMismatches.length-1];
          const roundedTrue=Math.round(m.trueVal*100)/100;
          issues.push({
            code:"SHORT_WRONG_ARITH",
            severity:"hard",
            autoFixable:true,
            msg:"Vòng 2 bắt lỗi tính toán sai: "+m.expr+" "+(m.op||"=")+" "+String(roundedTrue).replace(".",",")+" (lời giải ghi "+m.claimedRaw+", ĐA: "+cleanAns+")"
          });
        }else if(!arith.conclusionMatchesStored&&!arith.isBoundaryOnly&&arith.confidence==="high"&&isFinite(arith.finalValue)&&isFinite(pAns.num)&&Math.abs(arith.finalValue-pAns.num)>0.15){
          issues.push({
            code:"SHORT_ANS_MISMATCH",
            severity:"hard",
            autoFixable:true,
            msg:"Vòng 1–2 xác thực lệch đáp án: Kết luận lời giải ("+String(Math.round(arith.finalValue*100)/100).replace(".",",")+") khác Đáp án đang lưu ("+cleanAns+")"
          });
        }else if(!arith.conclusionMatchesStored&&!arith.isBoundaryOnly&&arith.confidence==="medium"&&isFinite(arith.finalValue)&&isFinite(pAns.num)&&Math.abs(arith.finalValue-pAns.num)>0.15){
          // Độ tin cậy trung bình: CHỈ cảnh báo để GV kiểm tra thủ công, CẤM tự sửa mù!
          issues.push({
            code:"SHORT_CHECK_MANUAL",
            severity:"soft",
            autoFixable:false,
            msg:"Cần GV kiểm tra thủ công: phép tính gần cuối ra "+String(Math.round(arith.finalValue*100)/100).replace(".",",")+" trong khi ĐA lưu "+cleanAns+" (không tự sửa)"
          });
        }
      }
    }
  }

  const hardFail=issues.some(function(it){return it.severity==="hard";});
  return {issues:issues,hardFail:hardFail};
}

function isQuestionQuarantinedFromMasteryV95(q){
  if(!q||typeof q!=="object")return false;
  if(q._v118Accepted===true)return false;
  if(q._quarantineNeedRewrite===true)return true;
  const sig=(q._bankEditedTs||0)+":"+(q.grade||"")+":"+(q.type||"")+":"+(q.answer==null?"":String(q.answer))+":"+(q.q?String(q.q).length:0)+":"+(q.solution?String(q.solution).length:0);
  if(q._v95QCacheSig===sig)return Boolean(q._v95QCacheVal);
  const res=auditQuestionForMastery10LevelsV95(q);
  const hard=Boolean(res.hardFail);
  try{q._v95QCacheSig=sig;q._v95QCacheVal=hard;}catch(_){}
  return hard;
}

function autoFixSingleQuestionForMasteryV95(q){
  if(!q||typeof q!=="object"||isCertifiedV95(q))return false;
  let changed=false;

  // 1. Dọn \left. / \right.
  const cleanOrph=function(s){return String(s||"").replace(/\\(?:left|right)\./g,"");};
  if(/\\(?:left|right)\./.test(String(q.q||""))||/\\(?:left|right)\./.test(String(q.solution||""))){
    q.q=cleanOrph(q.q);
    q.solution=cleanOrph(q.solution);
    if(q._rawSource){q._rawSource.q=cleanOrph(q._rawSource.q);q._rawSource.solution=cleanOrph(q._rawSource.solution);}
    changed=true;
  }

  // 2. Vá lỗi tập hợp thiếu dấu '}' kiểu ℝ \ {1. -> ℝ \ {1}.
  const fixBrace=function(s){return String(s||"").replace(/(\\\{\s*[-0-9a-zA-Z,;]+)\s*(\.(?!\d)|$)/g,"$1\\}$2");};
  if(Array.isArray(q.statements)){
    q.statements.forEach(function(st){
      if(st&&st.text){
        const nx=fixBrace(st.text);
        if(nx!==st.text){st.text=nx;changed=true;}
      }
    });
  }
  const nxQ=fixBrace(q.q);
  if(nxQ!==q.q){q.q=nxQ;changed=true;}

  // 3. Gỡ hình phân tích lực (T1, T2, T3, P) gắn nhầm vào câu tọa độ Oxyz thuần
  const plainQ=stripPlain((q._rawSource&&q._rawSource.q)||q.q||"");
  if(/hệ\s+tọa\s+độ\s+Oxyz[\s\S]{0,80}cho\s+ba\s+điểm\s+A/i.test(plainQ)&&!/lực|đèn|treo|dây|vật\s+nặng/i.test(plainQ)&&/>T[₁1]</.test(String(q.q||""))){
    q.q=String(q.q||"").replace(/<div[^>]*class="[^"]*ms-svg-wrap[^"]*"[^>]*>[\s\S]*?<\/svg>\s*<\/div>/gi,"").replace(/<svg[\s\S]*?<\/svg>/gi,"").trim();
    if(q._rawSource&&q._rawSource.q)q._rawSource.q=String(q._rawSource.q).replace(/\[DIAGRAM:[^\]]+\]/gi,"").replace(/<svg[\s\S]*?<\/svg>/gi,"").trim();
    changed=true;
  }

  // 4. Sửa đáp án MCQ / Short / TF theo lời giải 6 lớp
  if(q.type==="mcq"&&global.OTAP_V93){
    const oldAns=q.answer;
    const r=global.OTAP_V93.resolveVerifiedMcqAnswer(q,true);
    if(r.healed||q.answer!==oldAns)changed=true;
  }else if(q.type==="tf"){
    if(global.OTAP_V93){
      const tr=global.OTAP_V93.reconcileTfStatementsWithSolution(q,true);
      if(tr.healedCount>0)changed=true;
    }
    const curLv=String(q.level||"").toUpperCase().trim();
    if(curLv!=="NB"&&curLv!=="TH"&&curLv!=="VD"){
      q.level=(global.OTAP_V92&&typeof global.OTAP_V92.normalizeLevel==="function")?global.OTAP_V92.normalizeLevel("",q,"TH"):"TH";
      changed=true;
    }
    // Gắn nhãn mức độ chuẩn cho từng ý a..d theo quy tắc NB(4NB) | TH(2NB+2TH) | VD(2NB+1TH+1VD)
    if(Array.isArray(q.statements)&&q.statements.length>=4){
      const recipe=q.level==="NB"?["NB","NB","NB","NB"]:(q.level==="TH"?["NB","NB","TH","TH"]:["NB","NB","TH","VD"]);
      q.statements.slice(0,4).forEach(function(st,idx){
        if(st&&!st.level){st.level=recipe[idx];changed=true;}
      });
    }
  }else if(q.type==="short"&&global.OTAP_V93){
    const sr=global.OTAP_V93.resolveVerifiedShortAnswer(q,true);
    if(sr.healed)changed=true;
    // Chuẩn hóa đáp án dính đơn vị & dấu chấm thập phân -> dấu phẩy chuẩn ≤ 4 ký tự
    const p=global.OTAP_V93.parseNumericExpr(q.answer);
    if(isFinite(p.num)){
      let fmt=Math.abs(p.num-Math.round(p.num))<1e-7?String(Math.round(p.num)):String(Number(p.num.toFixed(2))).replace(".",",");
      if(fmt.length>4)fmt=String(Number(p.num.toFixed(1))).replace(".",",");
      if(fmt.length<=4&&String(q.answer).trim()!==fmt&&(/[a-zA-Zà-ỹ%\s]/.test(String(q.answer))||String(q.answer).length>4)){
        q.answer=fmt;
        if(q._rawSource)q._rawSource.answer=fmt;
        changed=true;
      }
    }
    // Bổ sung quy tắc làm tròn vào cuối đề nếu đáp án là số thập phân mà đề thiếu
    const cleanAns=String(q.answer||"").trim();
    const mDec=cleanAns.match(/[.,](\d+)$/);
    if(mDec&&!/làm\s*tròn|hàng\s*phần|chữ\s*số\s*thập\s*phân/i.test(plainQ)){
      const unitTxt=mDec[1].length===1?"hàng phần mười":(mDec[1].length===2?"hàng phần trăm":"2 chữ số thập phân");
      const note=" (kết quả làm tròn đến "+unitTxt+")";
      if(/\.\s*$/.test(q.q))q.q=q.q.replace(/\.\s*$/,note+".");
      else q.q=String(q.q||"").trim()+note+".";
      if(q._rawSource&&q._rawSource.q){
        if(/\.\s*$/.test(q._rawSource.q))q._rawSource.q=q._rawSource.q.replace(/\.\s*$/,note+".");
        else q._rawSource.q=String(q._rawSource.q||"").trim()+note+".";
      }
      changed=true;
    }
  }

  if(changed)q._bankEditedTs=Date.now();
  return changed;
}

function persistBankChangesV95(changedIdsSet){
  if(!changedIdsSet||!changedIdsSet.size)return;
  try{
    const custom=readLocalJsonV95("CUSTOM_WORD_QUESTIONS",[]);
    if(Array.isArray(custom)){
      const byId=new Map(custom.filter(Boolean).map(function(x){return [x.id,x];}));
      (global.ALL_QUESTIONS||[]).forEach(function(q){
        if(q&&changedIdsSet.has(q.id)){
          byId.set(q.id,Object.assign({},byId.get(q.id)||{},q));
        }
      });
      writeLocalJsonV95("CUSTOM_WORD_QUESTIONS",[...byId.values()]);
    }
  }catch(_){}
}

/* ============================================================================
   GIAO DIỆN MODAL: 🛡️ TRẠM RÀ SOÁT & CHUẨN HÓA CÂU HỎI THÁP 10 TẦNG
   ============================================================================ */
const HISTORY_LS_KEY_V96="OTAP_V96_AUDIT_HISTORY_V1";

function readAuditHistoryV96(){
  const arr=readLocalJsonV95(HISTORY_LS_KEY_V96,[]);
  return Array.isArray(arr)?arr:[];
}

function saveAuditHistoryV96(arr){
  writeLocalJsonV95(HISTORY_LS_KEY_V96,(Array.isArray(arr)?arr:[]).slice(0,180));
}

function deepCloneQuestionV96(q){
  try{return JSON.parse(JSON.stringify(q));}catch(_){return Object.assign({},q);}
}

function describeQuestionDiffV96(beforeQ, afterQ){
  const diffs=[];
  if(!beforeQ||!afterQ)return diffs;
  if(String(beforeQ.answer??"")!==String(afterQ.answer??"")){
    const fmtAns=function(q){
      if(q.type==="mcq"&&Array.isArray(q.options)){
        const idx=global.OTAP_V93?global.OTAP_V93.parseMcqAnswerIndex(q.answer,q.options.length):Number(q.answer);
        return ("ABCD"[idx]||String(q.answer))+(idx>=0&&q.options[idx]?" ("+stripPlain(q.options[idx]).slice(0,35)+")":"");
      }
      return String(q.answer??"");
    };
    diffs.push({field:"Đáp án chuẩn",before:fmtAns(beforeQ),after:fmtAns(afterQ)});
  }
  if(String(beforeQ.level||"")!==String(afterQ.level||"")){
    diffs.push({field:"Mức độ",before:beforeQ.level||"(trống)",after:afterQ.level||"(trống)"});
  }
  if(String(beforeQ.q||"")!==String(afterQ.q||"")){
    diffs.push({field:"Nội dung đề bài",before:stripPlain(beforeQ.q).slice(0,150),after:stripPlain(afterQ.q).slice(0,150)});
  }
  if(String(beforeQ.solution||"")!==String(afterQ.solution||"")){
    diffs.push({field:"Lời giải chi tiết",before:stripPlain(beforeQ.solution).slice(0,180),after:stripPlain(afterQ.solution).slice(0,180)});
  }
  if(beforeQ.type==="tf"&&Array.isArray(beforeQ.statements)&&Array.isArray(afterQ.statements)){
    const bStr=beforeQ.statements.slice(0,4).map(function(s,i){return "abcd"[i]+")"+(s&&s.correct?"Đ":"S");}).join(" ");
    const aStr=afterQ.statements.slice(0,4).map(function(s,i){return "abcd"[i]+")"+(s&&s.correct?"Đ":"S");}).join(" ");
    if(bStr!==aStr)diffs.push({field:"Đúng/Sai a–d",before:bStr,after:aStr});
  }
  return diffs;
}

/* VÒNG 3: HẬU KIỂM GIẢ LẬP TRÊN BẢN SAO TRƯỚC KHI ÁP DỤNG */
function simulateAutoFixWithLoop3VerifyV96(q){
  const beforeSnap=deepCloneQuestionV96(q);
  const simClone=deepCloneQuestionV96(q);
  const beforeAudit=auditQuestionForMastery10LevelsV95(beforeSnap);
  const changed=autoFixSingleQuestionForMasteryV95(simClone);
  const afterAudit=auditQuestionForMastery10LevelsV95(simClone);
  const diffs=describeQuestionDiffV96(beforeSnap,simClone);
  const beforeHard=beforeAudit.issues.filter(function(i){return i.severity==="hard";}).length;
  const afterHard=afterAudit.issues.filter(function(i){return i.severity==="hard";}).length;
  const verifiedSafe=Boolean(changed&&diffs.length>0&&afterHard<=beforeHard&&(afterAudit.issues.length<=beforeAudit.issues.length));
  return {
    ok:verifiedSafe,
    changed:changed,
    beforeSnap:beforeSnap,
    afterSnap:simClone,
    diffs:diffs,
    beforeIssues:beforeAudit.issues,
    afterIssues:afterAudit.issues
  };
}

function recordAuditHistoryEntryV96(actionType, qId, beforeSnap, afterSnap, diffs){
  const hist=readAuditHistoryV96();
  hist.unshift({
    hid:"H96_"+Date.now()+"_"+Math.random().toString(36).slice(2,6),
    time:new Date().toLocaleString("vi-VN"),
    action:actionType,
    questionId:qId,
    grade:String((beforeSnap&&beforeSnap.grade)||(afterSnap&&afterSnap.grade)||"12"),
    lessonId:String((beforeSnap&&beforeSnap.lessonId)||(afterSnap&&afterSnap.lessonId)||""),
    stemPreview:stripPlain((beforeSnap&&beforeSnap.q)||(afterSnap&&afterSnap.q)||"").slice(0,110),
    diffs:Array.isArray(diffs)?diffs:[],
    beforeSnapshot:beforeSnap?deepCloneQuestionV96(beforeSnap):null,
    afterSnapshot:afterSnap?deepCloneQuestionV96(afterSnap):null,
    undone:false
  });
  saveAuditHistoryV96(hist);
}

function findParentExamForQuestionV96(qid){
  if(!qid)return null;
  const allExams=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
  const localPools=readLocalJsonV95("AI_CLONED_EXAM_POOLS",{});
  const pubPools=global.PUBLISHED_EXAM_POOLS||{};
  const checkPoolMap=function(poolMap){
    if(!poolMap||typeof poolMap!=="object")return null;
    const keys=Object.keys(poolMap);
    for(let i=0;i<keys.length;i++){
      const exId=keys[i];
      const arr=poolMap[exId];
      if(!Array.isArray(arr))continue;
      const qIdx=arr.findIndex(function(x){return x&&x.id===qid;});
      if(qIdx!==-1)return {examId:exId,qIdx:qIdx};
    }
    return null;
  };
  let hit=checkPoolMap(localPools)||checkPoolMap(pubPools);
  if(hit)return hit;
  const mPrefix=String(qid).match(/^(.+)_Q(\d+)$/i);
  if(mPrefix){
    const candExId=mPrefix[1];
    const candIdx=Math.max(0,parseInt(mPrefix[2],10)-1);
    const exExists=allExams.find(function(e){return e&&e.id===candExId;})||localPools[candExId]||pubPools[candExId];
    if(exExists)return {examId:candExId,qIdx:candIdx};
  }
  return null;
}

function openEditQuestionFromAuditorV96(qid){
  if(typeof global.openEditQuestionModal!=="function"){
    alert("Không tìm thấy trình sửa câu hỏi (openEditQuestionModal).");
    return;
  }
  global.openEditQuestionModal(qid,{source:"v96_auditor"});
  const eqM=document.getElementById("edit-question-modal");
  if(eqM)eqM.style.zIndex="1520";
  const prM=document.getElementById("preview-question-modal");
  if(prM)prM.style.zIndex="1550";
}

function openEditExamFromAuditorV96(qid){
  const parent=findParentExamForQuestionV96(qid);
  if(parent&&typeof global.openExamEditorModal==="function"){
    global.openExamEditorModal(parent.examId,parent.qIdx);
    const eem=document.getElementById("edit-exam-modal");
    if(eem)eem.style.zIndex="1480";
  }else{
    alert("Câu hỏi '"+qid+"' thuộc Ngân hàng câu hỏi độc lập (chưa gắn cố định trong một đề kiểm tra cụ thể).\nThầy hãy bấm nút '✏️ Sửa câu' ngay bên cạnh để chỉnh sửa đề bài, đáp án và lời giải.");
  }
}

function deleteQuestionFromAuditorV96(qid){
  const q=(global.ALL_QUESTIONS||[]).find(function(x){return x&&x.id===qid;});
  if(!q){alert("Không tìm thấy câu hỏi '"+qid+"' trong ngân hàng.");return;}
  if(!confirm("🗑️ XÁC NHẬN XÓA CÂU HỎI KHỎI NGÂN HÀNG?\n\n• Mã câu: "+qid+"\n• Câu hỏi sẽ bị xóa khỏi ngân hàng và không xuất hiện lại trên Tháp / Đề thi.\n• Bản sao lưu vẫn được giữ trong tab '📜 Lịch sử & Hoàn tác' để thầy khôi phục nếu cần."))return;

  const snap=deepCloneQuestionV96(q);
  global.ALL_QUESTIONS=(global.ALL_QUESTIONS||[]).filter(function(x){return !x||x.id!==qid;});
  try{
    const custom=readLocalJsonV95("CUSTOM_WORD_QUESTIONS",[]);
    if(Array.isArray(custom)){
      writeLocalJsonV95("CUSTOM_WORD_QUESTIONS",custom.filter(function(x){return !x||x.id!==qid;}));
    }
  }catch(_){}
  try{
    if(typeof global.getDeletedBankQuestionIdsSet==="function"&&typeof global.saveDeletedBankQuestionIdsSet==="function"){
      const delSet=global.getDeletedBankQuestionIdsSet();
      delSet.add(qid);
      global.saveDeletedBankQuestionIdsSet(delSet);
    }else{
      const arr=JSON.parse(localStorage.getItem("DELETED_BANK_QUESTION_IDS")||"[]");
      if(!arr.includes(qid))arr.push(qid);
      localStorage.setItem("DELETED_BANK_QUESTION_IDS",JSON.stringify(arr));
    }
  }catch(_){}
  recordAuditHistoryEntryV96("DELETE",qid,snap,null,[{field:"Trạng thái",before:"Đang trong Ngân hàng",after:"Đã xóa (có thể Hoàn tác)"}]);
  renderAuditorBodyV95();
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
}

function undoHistoryEntryV96(hid){
  const hist=readAuditHistoryV96();
  const entry=hist.find(function(h){return h&&h.hid===hid;});
  if(!entry||!entry.beforeSnapshot){alert("Không có bản sao gốc để hoàn tác.");return;}
  const snap=deepCloneQuestionV96(entry.beforeSnapshot);
  snap._bankEditedTs=Date.now();
  if(entry.action==="DELETE"){
    try{
      if(typeof global.getDeletedBankQuestionIdsSet==="function"&&typeof global.saveDeletedBankQuestionIdsSet==="function"){
        const delSet=global.getDeletedBankQuestionIdsSet();
        delSet.delete(snap.id);
        global.saveDeletedBankQuestionIdsSet(delSet);
      }else{
        const arr=JSON.parse(localStorage.getItem("DELETED_BANK_QUESTION_IDS")||"[]").filter(function(x){return x!==snap.id;});
        localStorage.setItem("DELETED_BANK_QUESTION_IDS",JSON.stringify(arr));
      }
    }catch(_){}
  }
  if(Array.isArray(global.ALL_QUESTIONS)){
    const idx=global.ALL_QUESTIONS.findIndex(function(x){return x&&x.id===snap.id;});
    if(idx!==-1)global.ALL_QUESTIONS[idx]=snap;
    else global.ALL_QUESTIONS.push(snap);
  }
  persistBankChangesV95(new Set([snap.id]));
  entry.undone=true;
  entry.undoneAt=new Date().toLocaleString("vi-VN");
  saveAuditHistoryV96(hist);
  renderAuditorBodyV95();
  alert("↩️ Đã hoàn tác khôi phục nguyên trạng câu hỏi '"+snap.id+"'!");
}

function ensureDiffPreviewModalV96(){
  let m=document.getElementById("v96-diff-preview-modal");
  if(m)return m;
  m=document.createElement("div");
  m.id="v96-diff-preview-modal";
  m.className="modal-backdrop hidden";
  m.style.zIndex="1460";
  m.onclick=function(e){if(e.target===m)m.classList.add("hidden");};
  m.innerHTML=
    "<div class='modal-box' style='max-width:860px;width:95vw;max-height:90vh;overflow-y:auto;padding:18px 20px;'>"
      +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:1.5px solid #e2e8f0;padding-bottom:8px;margin-bottom:10px;'>"
        +"<h3 id='v96-diff-title' style='margin:0;color:#1e3a8a;font-size:1.02rem;'>🔍 Xem trước thay đổi trước khi áp dụng (Vòng 3 Hậu kiểm)</h3>"
        +"<button type='button' class='btn btn-ghost btn-sm' onclick=\"document.getElementById('v96-diff-preview-modal').classList.add('hidden')\">✖ Đóng</button>"
      +"</div>"
      +"<div id='v96-diff-body'></div>"
      +"<div id='v96-diff-footer' style='display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:12px;border-top:1px solid #e2e8f0;padding-top:10px;'></div>"
    +"</div>";
  document.body.appendChild(m);
  return m;
}

function openDiffPreviewForOneV96(qid){
  const q=(global.ALL_QUESTIONS||[]).find(function(x){return x&&x.id===qid;});
  if(!q){alert("Không tìm thấy câu hỏi.");return;}
  const sim=simulateAutoFixWithLoop3VerifyV96(q);
  const m=ensureDiffPreviewModalV96();
  const titleEl=document.getElementById("v96-diff-title");
  const bodyEl=document.getElementById("v96-diff-body");
  const footEl=document.getElementById("v96-diff-footer");
  titleEl.textContent="🔍 Xem trước Trước ↔ Sau cho câu "+q.id;

  if(!sim.ok||!sim.diffs.length){
    bodyEl.innerHTML=
      "<div style='padding:14px;background:#fffbeb;border:1.5px solid #fcd34d;border-radius:10px;color:#92400e;font-size:0.88rem;'>"
        +"<b>⚠️ Cổng Vòng 3 (Hậu kiểm an toàn) chặn tự sửa tự động câu này!</b><br>"
        +"Hệ thống không đủ cơ sở chắc chắn 100% để tự ghi đè (hoặc bản sửa giả lập không giảm được lỗi). Thầy hãy bấm <b>✏️ Mở sửa câu</b> để tự kiểm tra và chỉnh chính xác theo chuyên môn."
      +"</div>";
    footEl.innerHTML=
      "<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v96-diff-preview-modal').classList.add('hidden')\">✖ Đóng</button>"
      +"<button type='button' class='btn btn-sm' onclick=\"document.getElementById('v96-diff-preview-modal').classList.add('hidden');window.OTAP_V95.openEditQuestion('"+escH(q.id)+"')\">✏️ Mở sửa câu</button>";
    m.classList.remove("hidden");
    return;
  }

  const diffRows=sim.diffs.map(function(d){
    return "<div style='border:1px solid #cbd5e1;border-radius:8px;padding:9px 11px;margin-bottom:8px;background:#fff;'>"
      +"<div style='font-weight:800;font-size:0.82rem;color:#1e3a8a;margin-bottom:5px;'>📌 "+escH(d.field)+"</div>"
      +"<div style='background:#fef2f2;color:#991b1b;padding:5px 8px;border-radius:6px;font-size:0.82rem;margin-bottom:4px;'><b>Cũ:</b> <span style='text-decoration:line-through;'>"+escH(d.before)+"</span></div>"
      +"<div style='background:#ecfdf5;color:#065f46;padding:5px 8px;border-radius:6px;font-size:0.82rem;'><b>Mới:</b> <b>"+escH(d.after)+"</b></div>"
    +"</div>";
  }).join("");

  bodyEl.innerHTML=
    "<div style='padding:9px 12px;background:#f0fdf4;border:1px solid #86efac;border-radius:8px;font-size:0.82rem;color:#166534;margin-bottom:10px;'>"
      +"✅ <b>Đã qua 3 vòng kiểm chứng an toàn:</b> Lỗi trước sửa: <b>"+sim.beforeIssues.length+"</b> → Lỗi sau sửa: <b>"+sim.afterIssues.length+"</b>. Bản gốc sẽ tự động lưu vào tab <b>📜 Lịch sử &amp; Hoàn tác</b> để thầy khôi phục bất cứ lúc nào."
    +"</div>"+diffRows;

  footEl.innerHTML=
    "<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v96-diff-preview-modal').classList.add('hidden')\">✖ Hủy (Giữ nguyên)</button>"
    +"<button type='button' class='btn btn-success btn-sm' style='font-weight:800;' onclick=\"window.OTAP_V95.confirmApplySingleFix('"+escH(q.id)+"')\">✅ Xác nhận áp dụng &amp; Lưu lịch sử</button>";
  m.classList.remove("hidden");
}

function confirmApplySingleFixV96(qid){
  const idx=(global.ALL_QUESTIONS||[]).findIndex(function(x){return x&&x.id===qid;});
  if(idx===-1)return;
  const q=global.ALL_QUESTIONS[idx];
  const sim=simulateAutoFixWithLoop3VerifyV96(q);
  if(!sim.ok){alert("Bản sửa không qua cổng an toàn Vòng 3.");return;}
  global.ALL_QUESTIONS[idx]=sim.afterSnap;
  persistBankChangesV95(new Set([qid]));
  recordAuditHistoryEntryV96("AUTO_FIX",qid,sim.beforeSnap,sim.afterSnap,sim.diffs);
  document.getElementById("v96-diff-preview-modal")?.classList.add("hidden");
  renderAuditorBodyV95();
}

function openBatchDiffPreviewV96(){
  const pool=getScopedQuestionsForAuditorV95();
  const candidates=[];
  pool.forEach(function(q){
    if(isCertifiedV95(q))return;
    const sim=simulateAutoFixWithLoop3VerifyV96(q);
    if(sim.ok&&sim.diffs.length>0){
      candidates.push({q:q,sim:sim});
    }
  });
  const m=ensureDiffPreviewModalV96();
  const titleEl=document.getElementById("v96-diff-title");
  const bodyEl=document.getElementById("v96-diff-body");
  const footEl=document.getElementById("v96-diff-footer");
  titleEl.textContent="⚡ Xem trước danh sách tự sửa an toàn (Vòng 3 Hậu kiểm)";

  if(!candidates.length){
    bodyEl.innerHTML="<div style='padding:16px;text-align:center;color:#059669;font-weight:700;background:#ecfdf5;border-radius:8px;'>✅ Không có câu nào đủ điều kiện tự sửa an toàn trong phạm vi hiện tại (các lỗi phức tạp cần GV mở sửa thủ công).</div>";
    footEl.innerHTML="<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v96-diff-preview-modal').classList.add('hidden')\">✖ Đóng</button>";
    m.classList.remove("hidden");
    return;
  }

  window._v96PendingBatchSims=candidates;
  const rowsHtml=candidates.map(function(c,i){
    const dTxt=c.sim.diffs.map(function(d){return "<b>"+escH(d.field)+":</b> <span style='color:#991b1b;text-decoration:line-through;'>"+escH(d.before.slice(0,55))+"</span> → <span style='color:#065f46;font-weight:700;'>"+escH(d.after.slice(0,55))+"</span>";}).join("<br>");
    return "<label style='display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:6px;background:#fff;cursor:pointer;'>"
      +"<input type='checkbox' class='v96-batch-chk' data-idx='"+i+"' checked style='margin-top:3px;width:auto;'>"
      +"<div style='flex:1;font-size:0.8rem;'>"
        +"<div><b>"+escH(c.q.id)+"</b> <span class='badge'>Toán "+escH(c.q.grade)+" · "+escH(c.q.lessonId||c.q.chapterId)+"</span></div>"
        +"<div style='margin-top:3px;'>"+dTxt+"</div>"
      +"</div>"
    +"</label>";
  }).join("");

  bodyEl.innerHTML=
    "<div style='padding:9px 12px;background:#eff6ff;border:1px solid #93c5fd;border-radius:8px;font-size:0.82rem;color:#1e3a8a;margin-bottom:10px;'>"
      +"🛡️ <b>Tìm thấy "+candidates.length+" câu đã vượt qua 3 vòng kiểm chứng an toàn.</b> Thầy có thể bỏ tích bất kỳ câu nào chưa muốn sửa; toàn bộ bản gốc sẽ được lưu trong tab <b>📜 Lịch sử &amp; Hoàn tác</b>."
    +"</div>"+rowsHtml;

  footEl.innerHTML=
    "<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v96-diff-preview-modal').classList.add('hidden')\">✖ Hủy</button>"
    +"<button type='button' class='btn btn-success btn-sm' style='font-weight:800;' onclick='window.OTAP_V95.confirmApplyBatchFix()'>✅ Áp dụng các câu đã chọn &amp; Lưu lịch sử</button>";
  m.classList.remove("hidden");
}

function confirmApplyBatchFixV96(){
  const list=window._v96PendingBatchSims||[];
  const chks=[...document.querySelectorAll(".v96-batch-chk:checked")];
  const changedIds=new Set();
  chks.forEach(function(el){
    const item=list[Number(el.getAttribute("data-idx"))];
    if(!item||!item.sim||!item.sim.ok)return;
    const qid=item.q.id;
    const idx=(global.ALL_QUESTIONS||[]).findIndex(function(x){return x&&x.id===qid;});
    if(idx!==-1){
      global.ALL_QUESTIONS[idx]=item.sim.afterSnap;
      changedIds.add(qid);
      recordAuditHistoryEntryV96("BATCH_FIX",qid,item.sim.beforeSnap,item.sim.afterSnap,item.sim.diffs);
    }
  });
  if(changedIds.size>0)persistBankChangesV95(changedIds);
  window._v96PendingBatchSims=[];
  document.getElementById("v96-diff-preview-modal")?.classList.add("hidden");
  renderAuditorBodyV95();
  alert("✅ Đã áp dụng sửa an toàn cho "+changedIds.size+" câu hỏi và lưu đầy đủ vào tab '📜 Lịch sử & Hoàn tác'!");
}

function ensureMasteryAuditorModalV95(){
  let m=document.getElementById("v95-mastery-auditor-modal");
  if(m)return m;
  m=document.createElement("div");
  m.id="v95-mastery-auditor-modal";
  m.className="modal-backdrop hidden";
  m.style.zIndex="1350";
  m.onclick=function(e){if(e.target===m)m.classList.add("hidden");};
  m.innerHTML=
    "<div class='modal-box' style='max-width:1080px;width:96vw;max-height:92vh;overflow-y:auto;padding:18px 20px;'>"
      +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1.5px solid #e2e8f0;padding-bottom:10px;margin-bottom:10px;'>"
        +"<div>"
          +"<h3 style='margin:0;color:#5b21b6;font-size:1.05rem;'>🛡️ TRẠM RÀ SOÁT &amp; CHUẨN HÓA CÂU HỎI ĐẠT CHUẨN THÁP 10 TẦNG (V96)</h3>"
          +"<div style='font-size:0.79rem;color:#475569;margin-top:2px;'>Kiểm chứng chặt 3 vòng (Kết luận → Số học &amp; Căn thức → Hậu kiểm giả lập) • Xem Trước ↔ Sau trước khi sửa • Có Lịch sử &amp; Hoàn tác 1 chạm.</div>"
        +"</div>"
        +"<div style='display:flex;gap:6px;flex-wrap:wrap;'>"
          +"<button type='button' id='v95-tab-issues' class='btn btn-sm' style='background:#5b21b6;color:#fff;' onclick=\"window.OTAP_V95.switchAuditorTab('issues')\">🔎 Câu cần chuẩn hóa</button>"
          +"<button type='button' id='v95-tab-history' class='btn btn-outline btn-sm' onclick=\"window.OTAP_V95.switchAuditorTab('history')\">📜 Lịch sử &amp; Hoàn tác</button>"
          +"<button type='button' id='v95-tab-coverage' class='btn btn-outline btn-sm' onclick=\"window.OTAP_V95.switchAuditorTab('coverage')\">📊 Độ phủ 10 Tầng</button>"
          +"<button type='button' id='v108-btn-open-y2' class='btn btn-outline btn-sm' style='border-color:#dc2626;color:#b91c1c;font-weight:800;' onclick=\"window.OTAP_V107&&window.OTAP_V107.openY2AuditorV108()\">📊 Rà soát y'' &amp; Max–Min (GDPT 2018)</button>"
          +"<button type='button' id='v108-btn-open-autofill' class='btn btn-sm' style='background:linear-gradient(135deg,#059669,#0284c7);color:#fff;font-weight:800;' onclick=\"window.OTAP_V107&&window.OTAP_V107.openMasteryAutoFillV108()\">🤖 AI Tự soạn bù đủ Tháp (1–3 Khối)</button>"
          +"<button type='button' class='btn btn-ghost btn-sm' onclick=\"document.getElementById('v95-mastery-auditor-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
      +"</div>"
      +"<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:10px;margin-bottom:10px;'>"
        +"<div><label style='font-size:0.77rem;font-weight:700;'>Khối lớp:</label>"
          +"<select id='v95-ma-grade' onchange='window.OTAP_V95.onAuditorGradeChange()' style='width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1;'>"
            +"<option value='10'>Toán 10</option><option value='11'>Toán 11</option><option value='12'>Toán 12</option><option value='ALL'>Tất cả 3 khối</option>"
          +"</select></div>"
        +"<div><label style='font-size:0.77rem;font-weight:700;'>Chương:</label>"
          +"<select id='v95-ma-ch' onchange='window.OTAP_V95.onAuditorChapterChange()' style='width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1;'><option value='ALL'>Tất cả chương</option></select></div>"
        +"<div><label style='font-size:0.77rem;font-weight:700;'>Bài học:</label>"
          +"<select id='v95-ma-ls' onchange='window.OTAP_V95.renderAuditorBody()' style='width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1;'><option value='ALL'>Tất cả bài</option></select></div>"
        +"<div><label style='font-size:0.77rem;font-weight:700;'>Bộ lọc lỗi:</label>"
          +"<select id='v95-ma-filter' onchange='window.OTAP_V95.renderAuditorBody()' style='width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1;'>"
            +"<option value='ALL_ISSUES'>⚠️ Tất cả câu có cảnh báo</option>"
            +"<option value='HARD_ONLY'>🚫 Đang chặn khỏi Tháp (Lỗi nặng)</option>"
            +"<option value='ANS_ERR'>🎯 Lệch đáp án / tính sai số học</option>"
            +"<option value='TF_ERR'>🧩 Đúng/Sai lệch chuẩn NB–TH–VD</option>"
            +"<option value='SHORT_ERR'>✏️ Trả lời ngắn thiếu làm tròn / >4 ký tự</option>"
            +"<option value='VISUAL_LATEX'>🖼️ Thiếu hình / gắn nhầm hình / lỗi LaTeX</option>"
            +"<option value='EVERYTHING'>🔍 Tất cả câu (kể cả đã sửa / đạt chuẩn)</option>"
          +"</select></div>"
        +"<div><label style='font-size:0.77rem;font-weight:700;'>Tìm mã câu / từ khóa:</label>"
          +"<input type='text' id='v95-ma-search' placeholder='VD: rạp chiếu phim, Q18...' oninput='window.OTAP_V95.renderAuditorBody()' style='width:100%;padding:5px 8px;border-radius:6px;border:1px solid #cbd5e1;font-size:0.82rem;'>"
        +"</div>"
        +"<div style='display:flex;align-items:flex-end;'>"
          +"<button type='button' class='btn btn-success btn-sm btn-full' style='font-weight:800;' onclick='window.OTAP_V95.autoFixAllInScope()'>⚡ Xem &amp; Tự sửa sạch (0đ)</button>"
        +"</div>"
      +"</div>"
      +"<div id='v95-ma-summary' style='margin-bottom:10px;'></div>"
      +"<div id='v95-ma-body'></div>"
    +"</div>";
  document.body.appendChild(m);
  return m;
}

function openMasteryAuditorModalV95(defaultGrade){
  const u=global.currentUser||{};
  if(u.role!=="admin"&&u.role!=="teacher"){
    alert("Chức năng này dành cho Admin và Giáo viên.");
    return;
  }
  if(global.OTAP_V60&&typeof global.OTAP_V60.hydrateAdminPools==="function"){
    try{global.OTAP_V60.hydrateAdminPools(false);}catch(_){}
  }
  const m=ensureMasteryAuditorModalV95();
  const g=String(defaultGrade||(global.OTAP_V79&&global.OTAP_V79.getActiveGrade&&global.OTAP_V79.getActiveGrade())||global.selectedFolderGrade||"12");
  const gSel=document.getElementById("v95-ma-grade");
  if(gSel)gSel.value=(g==="10"||g==="11"||g==="12")?g:"12";
  m.classList.remove("hidden");
  onAuditorGradeChangeV95();
}

function switchAuditorTabV95(tab){
  _auditorTabV95=(tab==="coverage"||tab==="history")?tab:"issues";
  const b1=document.getElementById("v95-tab-issues");
  const bH=document.getElementById("v95-tab-history");
  const b2=document.getElementById("v95-tab-coverage");
  [[b1,"issues"],[bH,"history"],[b2,"coverage"]].forEach(function(pair){
    const el=pair[0], key=pair[1];
    if(!el)return;
    const act=_auditorTabV95===key;
    el.className=act?"btn btn-sm":"btn btn-outline btn-sm";
    el.style.background=act?"#5b21b6":"";
    el.style.color=act?"#fff":"";
  });
  renderAuditorBodyV95();
}

function onAuditorGradeChangeV95(){
  const g=(document.getElementById("v95-ma-grade")&&document.getElementById("v95-ma-grade").value)||"12";
  const chSel=document.getElementById("v95-ma-ch");
  const tree=global.CURRICULUM_TREE||{};
  const chs=g==="ALL"?[]:((tree[g]&&tree[g].chapters)||[]);
  if(chSel){
    chSel.innerHTML="<option value='ALL'>Tất cả chương</option>"+chs.map(function(c){return "<option value='"+escH(c.id)+"'>"+escH(c.title)+"</option>";}).join("");
  }
  onAuditorChapterChangeV95();
}

function onAuditorChapterChangeV95(){
  const g=(document.getElementById("v95-ma-grade")&&document.getElementById("v95-ma-grade").value)||"12";
  const chId=(document.getElementById("v95-ma-ch")&&document.getElementById("v95-ma-ch").value)||"ALL";
  const lsSel=document.getElementById("v95-ma-ls");
  const tree=global.CURRICULUM_TREE||{};
  const chObj=(g==="ALL"||chId==="ALL")?null:((tree[g]&&tree[g].chapters)||[]).find(function(c){return c.id===chId;});
  const lss=(chObj&&chObj.lessons)||[];
  if(lsSel){
    lsSel.innerHTML="<option value='ALL'>Tất cả bài</option>"+lss.map(function(l){return "<option value='"+escH(l.id)+"'>"+escH(l.title)+"</option>";}).join("");
  }
  renderAuditorBodyV95();
}

function getScopedQuestionsForAuditorV95(){
  const g=(document.getElementById("v95-ma-grade")&&document.getElementById("v95-ma-grade").value)||"12";
  const chId=(document.getElementById("v95-ma-ch")&&document.getElementById("v95-ma-ch").value)||"ALL";
  const lsId=(document.getElementById("v95-ma-ls")&&document.getElementById("v95-ma-ls").value)||"ALL";
  return (global.ALL_QUESTIONS||[]).filter(function(q){
    if(!q||!q.id||q.type==="essay")return false;
    if(g!=="ALL"&&String(q.grade)!==g)return false;
    if(chId!=="ALL"&&String(q.chapterId)!==chId)return false;
    if(lsId!=="ALL"&&String(q.lessonId)!==lsId)return false;
    return true;
  });
}

function renderQuestionPreviewInAuditorV95(q){
  let stem=String(q.q||"");
  if(typeof global.convertLatexToMathTypeFormat==="function"&&/\$/.test(stem)){
    try{stem=global.convertLatexToMathTypeFormat(stem,false,q);}catch(_){}
  }
  let h="<div style='font-size:0.9rem;line-height:1.55;margin-bottom:8px;'>"+stem+"</div>";
  if(q.type==="mcq"&&Array.isArray(q.options)){
    const ansIdx=global.OTAP_V93?global.OTAP_V93.parseMcqAnswerIndex(q.answer,q.options.length):Number(q.answer);
    h+="<div style='display:grid;gap:4px;margin-bottom:8px;'>"+q.options.map(function(o,i){
      const right=i===ansIdx;
      return "<div style='padding:4px 8px;border-radius:6px;background:"+(right?"#dcfce7":"#fff")+";border:1px solid "+(right?"#86efac":"#e2e8f0")+";'><b>"+"ABCD"[i]+".</b> "+o+(right?" <b style='color:#15803d;'>✓ (Đang lưu)</b>":"")+"</div>";
    }).join("")+"</div>";
  }else if(q.type==="tf"&&Array.isArray(q.statements)){
    h+="<div style='display:grid;gap:4px;margin-bottom:8px;'>"+q.statements.slice(0,4).map(function(st,i){
      const ok=global.OTAP_V93?global.OTAP_V93.parseStrictBool(st&&st.correct):Boolean(st&&st.correct);
      const stLv=(st&&st.level)?(" <span class='badge'>"+escH(st.level)+"</span>"):"";
      return "<div style='padding:4px 8px;border-radius:6px;background:#fff;border:1px solid #e2e8f0;'><b>"+"abcd"[i]+")</b>"+stLv+" "+(st&&st.text||"")+" — <b style='color:"+(ok?"#059669":"#dc2626")+";'>"+(ok?"Đúng":"Sai")+"</b></div>";
    }).join("")+"</div>";
  }else if(q.type==="short"){
    h+="<div style='padding:5px 9px;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:6px;font-weight:700;color:#065f46;margin-bottom:8px;'>Đáp án chuẩn đang lưu: "+escH(q.answer??"")+"</div>";
  }
  if(q.solution){
    h+="<div style='padding:7px 10px;background:#fff;border-left:3px solid #2563eb;border-radius:4px;font-size:0.84rem;'><b>Lời giải:</b><br>"+q.solution+"</div>";
  }
  return h;
}

function renderHistoryTabV96(host){
  const hist=readAuditHistoryV96();
  if(!hist.length){
    host.innerHTML="<div style='padding:22px;text-align:center;color:#64748b;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;'>Chưa có lịch sử tự sửa hoặc xóa câu hỏi nào. Mọi thay đổi từ Trạm Rà Soát sẽ được lưu bản gốc tại đây để thầy đối chiếu và Hoàn tác (Undo) bất cứ lúc nào.</div>";
    return;
  }
  host.innerHTML=hist.map(function(h){
    const actLbl=h.action==="DELETE"?"🗑️ Đã xóa câu":(h.action==="BATCH_FIX"?"⚡ Tự sửa hàng loạt":"⚡ Tự sửa 1 câu");
    const actBg=h.action==="DELETE"?"#fef2f2":"#eff6ff";
    const actCol=h.action==="DELETE"?"#b91c1c":"#1d4ed8";
    const diffHtml=(h.diffs||[]).map(function(d){
      return "<div style='font-size:0.8rem;margin-top:3px;'>• <b>"+escH(d.field)+":</b> <span style='color:#991b1b;text-decoration:line-through;'>"+escH(d.before)+"</span> → <span style='color:#065f46;font-weight:700;'>"+escH(d.after)+"</span></div>";
    }).join("");
    return "<div style='border:1.5px solid "+(h.undone?"#cbd5e1":"#93c5fd")+";border-radius:10px;padding:11px 13px;margin-bottom:9px;background:"+(h.undone?"#f8fafc":"#fff")+";'>"
      +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;'>"
        +"<div>"
          +"<span style='background:"+actBg+";color:"+actCol+";padding:2px 8px;border-radius:999px;font-size:0.74rem;font-weight:800;'>"+actLbl+"</span> "
          +"<b>"+escH(h.questionId)+"</b> "
          +"<span style='font-size:0.78rem;color:#475569;'>• Toán "+escH(h.grade)+" · "+escH(h.lessonId)+" • "+escH(h.time)+"</span>"
          +(h.undone?" <span style='color:#059669;font-weight:800;font-size:0.76rem;'>(✔ Đã hoàn tác "+escH(h.undoneAt||"")+")</span>":"")
        +"</div>"
        +"<div style='display:flex;gap:5px;flex-wrap:wrap;'>"
          +(!h.undone?("<button type='button' class='btn btn-outline btn-xs' style='border-color:#d97706;color:#b45309;font-weight:800;' onclick=\"window.OTAP_V95.undoHistoryEntry('"+escH(h.hid)+"')\">↩️ Hoàn tác (Khôi phục gốc)</button>"):"")
          +(h.action!=="DELETE"||h.undone?("<button type='button' class='btn btn-sm' style='padding:3px 9px;font-size:0.76rem;' onclick=\"window.OTAP_V95.openEditQuestion('"+escH(h.questionId)+"')\">✏️ Mở sửa câu này</button>"):"")
        +"</div>"
      +"</div>"
      +(h.stemPreview?"<div style='font-size:0.81rem;color:#334155;margin-top:5px;'>"+escH(h.stemPreview)+"...</div>":"")
      +diffHtml
    +"</div>";
  }).join("");
}

function renderAuditorBodyV95(){
  const sumEl=document.getElementById("v95-ma-summary");
  const bodyEl=document.getElementById("v95-ma-body");
  if(!bodyEl||!sumEl)return;

  const histCnt=readAuditHistoryV96().length;
  const tabHist=document.getElementById("v95-tab-history");
  if(tabHist)tabHist.textContent="📜 Lịch sử & Hoàn tác ("+histCnt+")";

  const pool=getScopedQuestionsForAuditorV95();
  let readyCnt=0,hardCnt=0,softCnt=0,certCnt=0;
  const audited=pool.map(function(q){
    const res=auditQuestionForMastery10LevelsV95(q);
    if(res.certified)certCnt++;
    if(res.hardFail)hardCnt++;
    else{
      readyCnt++;
      if(res.issues.length>0)softCnt++;
    }
    return {q:q,issues:res.issues,hardFail:res.hardFail,certified:Boolean(res.certified)};
  });

  sumEl.innerHTML=
    "<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:10px 14px;border-radius:10px;background:#f5f3ff;border:1.5px solid #c4b5fd;font-size:0.84rem;'>"
      +"<div>"
        +"📦 Tổng câu trong phạm vi: <b>"+pool.length+"</b> &nbsp;•&nbsp; "
        +"<span style='color:#059669;font-weight:800;'>✅ Đủ chuẩn thi Tháp: "+readyCnt+" câu</span> &nbsp;•&nbsp; "
        +"<span style='color:#dc2626;font-weight:800;'>🚫 Tự động cách ly (lỗi nặng): "+hardCnt+" câu</span> &nbsp;•&nbsp; "
        +"<span style='color:#d97706;font-weight:700;'>⚠️ Cảnh báo nhẹ: "+softCnt+" câu</span> &nbsp;•&nbsp; "
        +"<span style='color:#1d4ed8;font-weight:700;'>🔒 GV đã xác nhận: "+certCnt+"</span>"
      +"</div>"
    +"</div>";

  if(_auditorTabV95==="coverage"){
    renderCoverageTableV95(bodyEl);
    return;
  }
  if(_auditorTabV95==="history"){
    renderHistoryTabV96(bodyEl);
    return;
  }

  const filterMode=(document.getElementById("v95-ma-filter")&&document.getElementById("v95-ma-filter").value)||"ALL_ISSUES";
  const kw=(document.getElementById("v95-ma-search")&&document.getElementById("v95-ma-search").value||"").trim().toLowerCase();
  const filtered=audited.filter(function(row){
    if(kw){
      const hay=(String(row.q.id||"")+" "+stripPlain(row.q.q||"")+" "+stripPlain(row.q.solution||"")+" "+String(row.q.lessonId||"")).toLowerCase();
      if(!hay.includes(kw))return false;
      return true;
    }
    if(filterMode==="EVERYTHING")return true;
    if(!row.issues.length)return false;
    if(filterMode==="HARD_ONLY")return row.hardFail;
    if(filterMode==="ANS_ERR")return row.issues.some(function(i){return /CONFLICT|ARITH|MISMATCH|MULTI_TRUE|ANS_TYPE|CHECK_MANUAL/.test(i.code);});
    if(filterMode==="TF_ERR")return row.q.type==="tf";
    if(filterMode==="SHORT_ERR")return row.q.type==="short";
    if(filterMode==="VISUAL_LATEX")return row.issues.some(function(i){return /VISUAL|SVG|LATEX|BRACE/.test(i.code);});
    return true;
  });

  if(!filtered.length){
    bodyEl.innerHTML="<div style='padding:22px;text-align:center;background:#ecfdf5;border:1.5px solid #6ee7b7;border-radius:10px;color:#065f46;font-weight:800;'>🎉 Không có câu hỏi nào vướng lỗi ở bộ lọc này! (Nếu muốn tìm lại câu đã sửa, hãy gõ từ khóa vào ô tìm kiếm hoặc mở tab 📜 Lịch sử &amp; Hoàn tác.)</div>";
    return;
  }

  const qMap=getQuarantineMapV95();
  bodyEl.innerHTML=filtered.slice(0,80).map(function(row){
    const q=row.q;
    const isQuar=Boolean(qMap[q.id]);
    const hasAutoFix=row.issues.some(function(i){return i.autoFixable;});
    const hasParentExam=Boolean(findParentExamForQuestionV96(q.id));
    const badges=row.issues.length
      ?row.issues.map(function(it){
          const hard=it.severity==="hard";
          return "<span style='display:inline-block;padding:2px 8px;border-radius:999px;font-size:0.75rem;font-weight:700;margin:2px 4px 2px 0;background:"+(hard?"#fef2f2":"#fffbeb")+";color:"+(hard?"#b91c1c":"#92400e")+";border:1px solid "+(hard?"#fca5a5":"#fde68a")+";'>"+(hard?"🚫 ":"⚠️ ")+escH(it.msg)+"</span>";
        }).join("")
      :"<span style='display:inline-block;padding:2px 8px;border-radius:999px;font-size:0.75rem;font-weight:700;background:#ecfdf5;color:#065f46;border:1px solid #6ee7b7;'>✅ Đang đạt chuẩn Tháp"+(row.certified?" (GV đã khóa đúng)":"")+"</span>";

    return "<div style='border:1.5px solid "+(row.hardFail?"#fca5a5":"#cbd5e1")+";border-radius:10px;padding:12px;margin-bottom:10px;background:#fff;'>"
      +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;'>"
        +"<div>"
          +"<b>"+escH(q.id)+"</b> "
          +"<span class='badge'>Toán "+escH(q.grade)+" · "+escH(q.lessonId||q.chapterId)+"</span> "
          +"<span class='badge' style='background:#eff6ff;color:#1d4ed8;'>"+escH(String(q.type||"").toUpperCase())+" · "+escH(q.level||"TH")+"</span>"
          +(row.hardFail?" <span style='font-size:0.74rem;font-weight:800;color:#dc2626;'>(Đang chặn khỏi Tháp)</span>":"")
        +"</div>"
        +"<div style='display:flex;gap:5px;flex-wrap:wrap;'>"
          +(hasAutoFix?("<button type='button' class='btn btn-success btn-xs' onclick=\"window.OTAP_V95.autoFixOne('"+escH(q.id)+"')\">🔍 Xem &amp; Tự sửa</button>"):"")
          +"<button type='button' class='btn btn-sm' style='padding:3px 9px;font-size:0.77rem;' onclick=\"window.OTAP_V95.openEditQuestion('"+escH(q.id)+"')\">✏️ Sửa câu</button>"
          +(hasParentExam?("<button type='button' class='btn btn-outline btn-xs' style='border-color:#7c3aed;color:#5b21b6;font-weight:700;' onclick=\"window.OTAP_V95.openEditExam('"+escH(q.id)+"')\">📝 Sửa đề gốc</button>"):"")
          +"<button type='button' class='btn btn-outline btn-xs' style='border-color:#059669;color:#059669;' onclick=\"window.OTAP_V95.certifyReadyForMastery('"+escH(q.id)+"')\">🔒 Đạt chuẩn Tháp</button>"
          +"<button type='button' class='btn btn-ghost btn-xs' style='color:"+(isQuar?"#0284c7":"#b45309")+";' onclick=\"window.OTAP_V95.toggleManualQuarantine('"+escH(q.id)+"')\">"+(isQuar?"🔓 Mở lại vào Tháp":"🚫 Khóa khỏi Tháp")+"</button>"
          +"<button type='button' class='btn btn-danger btn-xs' style='padding:3px 8px;' onclick=\"window.OTAP_V95.deleteQuestionFromAuditor('"+escH(q.id)+"')\">🗑️ Xóa câu</button>"
        +"</div>"
      +"</div>"
      +"<div style='margin-bottom:6px;'>"+badges+"</div>"
      +"<details>"
        +"<summary style='cursor:pointer;font-size:0.82rem;font-weight:700;color:#1d4ed8;'>👁️ Xem toàn câu (Đề + Phương án + Đáp án + Lời giải)</summary>"
        +"<div style='margin-top:8px;padding:10px;background:#f8fafc;border-radius:8px;'>"+renderQuestionPreviewInAuditorV95(q)+"</div>"
      +"</details>"
    +"</div>";
  }).join("")+(filtered.length>80?"<div style='text-align:center;font-size:0.82rem;color:#64748b;padding:8px;'>Đang hiển thị 80/"+filtered.length+" câu đầu tiên. Thầy có thể gõ từ khóa vào ô tìm kiếm để lọc nhanh hơn.</div>":"");

  if(typeof global.renderMath==="function")global.renderMath();
}

function renderCoverageTableV95(host){
  const gSel=(document.getElementById("v95-ma-grade")&&document.getElementById("v95-ma-grade").value)||"12";
  const grades=gSel==="ALL"?["10","11","12"]:[gSel];
  const tree=global.CURRICULUM_TREE||{};
  const chFilter=(document.getElementById("v95-ma-ch")&&document.getElementById("v95-ma-ch").value)||"ALL";

  const readyQs=(global.ALL_QUESTIONS||[]).filter(function(q){
    return q&&q.id&&q.type!=="essay"&&!isQuestionQuarantinedFromMasteryV95(q);
  });

  let rowsHtml="";
  grades.forEach(function(g){
    const chs=(tree[g]&&tree[g].chapters)||[];
    chs.forEach(function(c){
      if(chFilter!=="ALL"&&c.id!==chFilter)return;
      (c.lessons||[]).forEach(function(l){
        const _lNorm=String(l.id||"").toUpperCase().replace(/_BTCC$/,"_BT");
        const sub=readyQs.filter(function(q){if(String(q.grade)!==g)return false;const ql=String(q.lessonId||"").toUpperCase();return ql===String(l.id||"").toUpperCase()||ql.replace(/_BTCC$/,"_BT")===_lNorm;});
        let nb=0,th=0,vd=0,tf=0,sh=0;
        sub.forEach(function(q){
          const lv=String(q.level||"TH").toUpperCase();
          if(lv==="NB")nb++;else if(lv==="VD")vd++;else th++;
          if(q.type==="tf")tf++;
          if(q.type==="short")sh++;
        });
        const okLadder=(nb>=4&&th>=3&&vd>=3);
        const missingLv=nb<4?"NB":(th<3?"TH":"VD");
        rowsHtml+="<tr>"
          +"<td style='padding:6px 8px;border:1px solid #e2e8f0;'><b>Toán "+escH(g)+"</b> · "+escH(c.title.split(".")[0])+"</td>"
          +"<td style='padding:6px 8px;border:1px solid #e2e8f0;text-align:left;'><b>"+escH(l.title)+"</b> <small style='color:#64748b;'>("+escH(l.id)+")</small></td>"
          +"<td style='padding:6px 8px;border:1px solid #e2e8f0;text-align:center;font-weight:700;color:"+(nb<4?"#dc2626":"#059669")+";'>"+nb+"</td>"
          +"<td style='padding:6px 8px;border:1px solid #e2e8f0;text-align:center;font-weight:700;color:"+(th<3?"#dc2626":"#059669")+";'>"+th+"</td>"
          +"<td style='padding:6px 8px;border:1px solid #e2e8f0;text-align:center;font-weight:700;color:"+(vd<3?"#dc2626":"#059669")+";'>"+vd+"</td>"
          +"<td style='padding:6px 8px;border:1px solid #e2e8f0;text-align:center;'>"+tf+" ĐS · "+sh+" TLN</td>"
          +"<td style='padding:6px 8px;border:1px solid #e2e8f0;text-align:center;'>"
            +(okLadder
              ?"<span style='color:#059669;font-weight:800;'>✅ Đủ chạy L1→L10</span>"
              :"<button type='button' class='btn btn-outline btn-xs' style='border-color:#2563eb;color:#1d4ed8;' onclick=\"window.OTAP_V95.jumpToTargetedBuilder('"+escH(g)+"','"+escH(c.id)+"','"+escH(l.id)+"','"+missingLv+"')\">✨ Soạn bù "+missingLv+"</button>")
          +"</td>"
        +"</tr>";
      });
    });
  });

  host.innerHTML=
    "<div style='display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:10px;background:linear-gradient(135deg,#ecfdf5,#eff6ff);border:1.5px solid #6ee7b7;margin-bottom:10px;'>"
      +"<div style='font-size:0.82rem;color:#1e293b;flex:1;min-width:240px;'>💡 <b>Chuẩn Tháp 10 Tầng (Theo Bài):</b> Tối thiểu <b>4 NB · 3 TH · 3 VD</b> đạt chuẩn 0 lỗi (Level 1 → Level 10 &amp; Vá Lỗ Hổng). Bấm nút bên phải để AI <b>tự động soạn bù lần lượt hết các bài thiếu (1, 2 hoặc 3 khối)</b>, kiểm chứng 10 cổng, tách câu trùng &amp; tự nạp Ngân hàng không chạm trần bộ nhớ!</div>"
      +"<button type='button' class='btn btn-success btn-sm' style='background:linear-gradient(135deg,#059669,#0284c7);border:none;font-weight:800;white-space:nowrap;' onclick=\"window.OTAP_V107&&window.OTAP_V107.openMasteryAutoFillV108()\">🤖 AI Tự động soạn bù đủ Tháp (1–3 Khối)</button>"
    +"</div>"
    +"<div style='overflow-x:auto;'><table style='width:100%;border-collapse:collapse;font-size:0.82rem;background:#fff;'>"
      +"<thead><tr style='background:#f1f5f9;'>"
        +"<th style='padding:7px;border:1px solid #cbd5e1;'>Khối / Chương</th>"
        +"<th style='padding:7px;border:1px solid #cbd5e1;text-align:left;'>Bài học</th>"
        +"<th style='padding:7px;border:1px solid #cbd5e1;'>NB (≥4)</th>"
        +"<th style='padding:7px;border:1px solid #cbd5e1;'>TH (≥3)</th>"
        +"<th style='padding:7px;border:1px solid #cbd5e1;'>VD (≥3)</th>"
        +"<th style='padding:7px;border:1px solid #cbd5e1;'>ĐS &amp; TLN</th>"
        +"<th style='padding:7px;border:1px solid #cbd5e1;'>Trạng thái Tháp</th>"
      +"</tr></thead>"
      +"<tbody>"+rowsHtml+"</tbody>"
    +"</table></div>";
}

function jumpToTargetedBuilderV95(grade,chapterId,lessonId,level){
  document.getElementById("v95-mastery-auditor-modal")?.classList.add("hidden");
  if(global.OTAP_V80&&typeof global.OTAP_V80.openModal==="function"){
    global.OTAP_V80.openModal(grade);
    setTimeout(function(){
      const chEl=document.getElementById("v80-chapter");
      if(chEl){chEl.value=chapterId;global.OTAP_V80.onChapterChange();}
      const lsEl=document.getElementById("v80-lesson");
      if(lsEl){lsEl.value=lessonId;global.OTAP_V80.updateStatsBanner();}
      const lvEl=document.getElementById("v80-level");
      if(lvEl&&level)lvEl.value=level;
    },80);
  }
}

function autoFixOneV95(qid){
  openDiffPreviewForOneV96(qid);
}

function autoFixAllInScopeV95(){
  openBatchDiffPreviewV96();
}

function certifyReadyForMasteryV95(qid){
  const qMap=getQuarantineMapV95();
  if(qMap[qid]){delete qMap[qid];saveQuarantineMapV95(qMap);}
  if(global.OTAP_V94&&typeof global.OTAP_V94.setQuestionCertified==="function"){
    global.OTAP_V94.setQuestionCertified(qid,true,"Đạt chuẩn Tháp 10 Tầng (V96)");
  }
  renderAuditorBodyV95();
}

function toggleManualQuarantineV95(qid){
  const qMap=getQuarantineMapV95();
  if(qMap[qid])delete qMap[qid];
  else qMap[qid]=Date.now();
  saveQuarantineMapV95(qMap);
  renderAuditorBodyV95();
}

function installAuditorSaveRefreshHookV96(){
  if(typeof global.saveEditedQuestionInBank==="function"&&!global.saveEditedQuestionInBank._v96Wrapped){
    const origSave=global.saveEditedQuestionInBank;
    const wrapped=function(){
      const ret=origSave.apply(this,arguments);
      const audM=document.getElementById("v95-mastery-auditor-modal");
      if(audM&&!audM.classList.contains("hidden")){
        setTimeout(function(){try{renderAuditorBodyV95();}catch(_){}},120);
      }
      return ret;
    };
    wrapped._v96Wrapped=true;
    global.saveEditedQuestionInBank=wrapped;
  }
}

/* ============================================================================
   KHỞI ĐỘNG TOÀN BỘ HỆ THỐNG V95
   ============================================================================ */
function bootV95(){
  installCloudAccountAndSheetHooksV95();
  installExamShuffleAndStudentBugButtonHooksV95();
  mountTopbarBugInboxButtonV95();
  installAuditorSaveRefreshHookV96();

  // V98 PERF: KHÔNG chạy scanAndHealBankAnswers toàn kho & KHÔNG gọi mạng GVIZ khi mới ở màn hình đăng nhập!
  // Chỉ đồng bộ Cloud khi người dùng đã đăng nhập vào cổng (hoặc bấm mở hộp Gmail / Quản trị / Hộp thư lỗi).
  setTimeout(function(){
    installCloudAccountAndSheetHooksV95();
    installExamShuffleAndStudentBugButtonHooksV95();
    mountTopbarBugInboxButtonV95();
    installAuditorSaveRefreshHookV96();
    const portal=document.getElementById("portal-screen");
    if(portal&&!portal.classList.contains("hidden")){
      syncCloudBugsAndAccountsV95(false);
    }
  },1200);
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",bootV95);
}else{
  bootV95();
}

global.OTAP_V95={
  version:"96.0-fast-gmail-sync-strict-3loop-auditor-and-undo",
  postBugReportToCloud:postBugReportToCloudV95,
  postBugStatusToCloud:postBugStatusToCloudV95,
  ingestBugRowsFromKetQua:ingestBugRowsFromKetQuaV95,
  syncCloudBugsAndAccounts:syncCloudBugsAndAccountsV95,
  refreshGroupGmailPicker:injectRegisteredGmailPickerIntoGroupsModalV95,
  addCheckedGmailStudentsToGroup:addCheckedGmailStudentsToGroupV95,
  refreshShareGmailHelper:injectRegisteredGmailHelperIntoShareModalV95,
  fillRegisteredEmailsToShareBox:fillRegisteredEmailsToShareBoxV95,
  auditQuestionForMastery10Levels:auditQuestionForMastery10LevelsV95,
  isQuestionQuarantinedFromMastery:isQuestionQuarantinedFromMasteryV95,
  autoFixSingleQuestionForMastery:autoFixSingleQuestionForMasteryV95,
  openMasteryAuditorModal:openMasteryAuditorModalV95,
  switchAuditorTab:switchAuditorTabV95,
  onAuditorGradeChange:onAuditorGradeChangeV95,
  onAuditorChapterChange:onAuditorChapterChangeV95,
  renderAuditorBody:renderAuditorBodyV95,
  autoFixOne:autoFixOneV95,
  autoFixAllInScope:autoFixAllInScopeV95,
  certifyReadyForMastery:certifyReadyForMasteryV95,
  toggleManualQuarantine:toggleManualQuarantineV95,
  jumpToTargetedBuilder:jumpToTargetedBuilderV95,
  openEditQuestion:openEditQuestionFromAuditorV96,
  openEditExam:openEditExamFromAuditorV96,
  deleteQuestionFromAuditor:deleteQuestionFromAuditorV96,
  confirmApplySingleFix:confirmApplySingleFixV96,
  confirmApplyBatchFix:confirmApplyBatchFixV96,
  undoHistoryEntry:undoHistoryEntryV96,
  simulateAutoFix:simulateAutoFixWithLoop3VerifyV96
};
})(window);;

/* === MODULE: v78_v98_perf_matrix_and_fast_bank.js === */
(function(global){
"use strict";

/* ============================================================================
   V98 — TỐI ƯU TỐC ĐỘ SIÊU NHẸ (LAZY LOAD GÓI GV/ADMIN + DEBOUNCE KATEX)
       + SOẠN ĐỀ MA TRẬN TỪ NGÂN HÀNG CÓ SẴN (1 CHẠM + ĐỔI CÂU TỨC THÌ)
       + NẠP NHANH NGÂN HÀNG 1 BƯỚC (FILE MẪU WORD .DOCX / LATEX .TEX -> RÃ NHẸ)
       + TINH GỌN NÚT LỆNH THỪA
   ============================================================================ */

let _staffBundlePromiseV98=null;
let _staffBundleLoadedV98=false;
let _renderMathDebounceTimerV98=null;
let _fastImportParsedQsV98=[];
let _matrixDrawnPreviewV98=null;

function escV98(s){
  return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function isStaffV98(){
  return Boolean(global.currentUser&&(global.currentUser.role==="admin"||global.currentUser.role==="teacher"));
}

/* ============================================================================
   PHẦN 1: LAZY-LOAD GÓI GIÁO VIÊN / ADMIN (HỌC SINH KHÔNG TẢI 750KB MÃ THỪA!)
           + DEBOUNCE renderMath() CHỐNG ĐỨNG HÌNH ĐIỆN THOẠI
   ============================================================================ */
function ensureStaffBundleLoadedV98(){
  if(_staffBundleLoadedV98||global._OTAP_STAFF_BUNDLE_V98_LOADED){
    _staffBundleLoadedV98=true;
    return Promise.resolve(true);
  }
  if(_staffBundlePromiseV98)return _staffBundlePromiseV98;
  _staffBundlePromiseV98=new Promise(function(resolve){
    const sc=document.createElement("script");
    sc.src="js/otap_staff_bundle_v98.js?v=20270102v119";
    sc.async=false;
    sc.onload=function(){
      _staffBundleLoadedV98=true;
      global._OTAP_STAFF_BUNDLE_V98_LOADED=true;
      resolve(true);
    };
    sc.onerror=function(){
      _staffBundlePromiseV98=null;
      resolve(false);
    };
    document.body.appendChild(sc);
  });
  return _staffBundlePromiseV98;
}

function installPerformanceOptimizationsV98(){
  // 1A. Gom nhiều lời gọi renderMath() liên tiếp trong 65ms thành 1 lượt KaTeX duy nhất (chống giật/đứng hình)
  if(typeof global.renderMath==="function"&&!global.renderMath._v98Debounced){
    const origRenderMath=global.renderMath;
    const debouncedRenderMath=function(){
      const args=arguments;
      const ctx=this;
      if(_renderMathDebounceTimerV98)clearTimeout(_renderMathDebounceTimerV98);
      _renderMathDebounceTimerV98=setTimeout(function(){
        _renderMathDebounceTimerV98=null;
        try{origRenderMath.apply(ctx,args);}catch(_){}
      },65);
    };
    debouncedRenderMath._v98Debounced=true;
    debouncedRenderMath.immediate=origRenderMath;
    global.renderMath=debouncedRenderMath;
  }

  // 1B. Tự động nạp gói GV/Admin chỉ khi GV hoặc Admin đăng nhập (HS không bao giờ bị tải nặng!)
  if(typeof global.applyRolePermissions==="function"&&!global.applyRolePermissions._v98PerfWrapped){
    const origAp=global.applyRolePermissions;
    const wrapAp=function(){
      const r=origAp.apply(this,arguments);
      if(isStaffV98()){
        ensureStaffBundleLoadedV98().then(function(){
          mountFastBankButtonsV98();
          cleanupRedundantButtonsV98();
        });
      }else{
        cleanupRedundantButtonsV98();
      }
      return r;
    };
    wrapAp._v98PerfWrapped=true;
    global.applyRolePermissions=wrapAp;
  }

  // 1C. Bọc các nút mở Ma trận / Ngân hàng + Đẩy nổi toàn cục cửa sổ Sửa câu & Xem thử lên trên cùng (z-index 99999 !important + body root)
  if(!document.getElementById("v101-modal-top-css")){
    const st=document.createElement("style");
    st.id="v101-modal-top-css";
    st.textContent=
      "#edit-question-modal:not(.hidden){z-index:99999 !important;position:fixed !important;}"
      +"#preview-question-modal:not(.hidden){z-index:100000 !important;position:fixed !important;}"
      +"#exam-room-modal:not(.hidden){z-index:99990 !important;}"
      +"#v101-more-menu-drop{position:absolute;top:calc(100% + 6px);right:0;min-width:230px;background:#fff;border:1.5px solid #cbd5e1;border-radius:10px;box-shadow:0 12px 28px rgba(15,23,42,0.22);padding:6px;z-index:5000;display:flex;flex-direction:column;gap:4px;}"
      +"#v101-more-menu-drop button{width:100%;text-align:left;justify-content:flex-start;padding:7px 10px;border-radius:7px;font-size:0.83rem;font-weight:700;background:#f8fafc;color:#0f172a;border:1px solid #e2e8f0;cursor:pointer;}"
      +"#v101-more-menu-drop button:hover{background:#eff6ff;border-color:#93c5fd;color:#1d4ed8;}";
    if(document.head)document.head.appendChild(st);
  }

  function elevateModalToBodyRootV101(el,zVal){
    if(!el)return;
    try{
      if(document.body&&el.parentNode!==document.body)document.body.appendChild(el);
      el.classList.remove("hidden");
      el.style.setProperty("z-index",String(zVal),"important");
    }catch(_){}
  }

  if(typeof global.openEditQuestionModal==="function"&&!global.openEditQuestionModal._v99TopZ){
    const origOpenEdit=global.openEditQuestionModal;
    const wrapOpenEdit=function(){
      // Nếu Trung tâm Điều hành V97 đang mở, ẩn tạm để cửa sổ Sửa luôn thoáng rõ 100%
      const cm=document.getElementById("v97-control-modal");
      if(cm&&!cm.classList.contains("hidden"))cm.classList.add("hidden");
      const r=origOpenEdit.apply(this,arguments);
      elevateModalToBodyRootV101(document.getElementById("edit-question-modal"),99999);
      return r;
    };
    wrapOpenEdit._v99TopZ=true;
    global.openEditQuestionModal=wrapOpenEdit;
  }
  if(typeof global.openPreviewQuestionModal==="function"&&!global.openPreviewQuestionModal._v99TopZ){
    const origOpenPrev=global.openPreviewQuestionModal;
    const wrapOpenPrev=function(qArg){
      const r=origOpenPrev.apply(this,arguments);
      const pqm=document.getElementById("preview-question-modal");
      elevateModalToBodyRootV101(pqm,100000);
      // V106: Thêm nút xóa nhanh hình vẽ ngay trong hộp Xem thử (chỉ dành cho GV/Admin)
      try{
        if(pqm&&isStaffV98()&&qArg&&typeof qArg==="object"&&qArg.id){
          const oldBar=document.getElementById("v106-prev-del-vis-bar");
          if(oldBar)oldBar.remove();
          const box=pqm.querySelector(".modal-box")||pqm;
          const domHtml=String(box.innerHTML||"");
          const hasQVis=/<svg\b|<img\b|\[(?:DIAGRAM|WEB_MODEL):/i.test(String(qArg.q||"")+" "+String((qArg._rawSource&&qArg._rawSource.q)||""));
          const hasSolVis=/<svg\b|<img\b|\[(?:DIAGRAM|WEB_MODEL):|otap-sol-vis-wrap/i.test(String(qArg.solution||"")+" "+String((qArg._rawSource&&qArg._rawSource.solution)||""))||/otap-sol-vis-wrap|Hình minh họa lời giải|Bảng biến thiên minh họa/i.test(domHtml);
          const anyDomSvg=Boolean(box.querySelector("svg:not(.mt-sqrt-svg):not(.mt-hat-svg):not(.mt-delim-svg), img, .otap-sol-vis-wrap, .ms-svg-wrap"));
          if(hasQVis||hasSolVis||anyDomSvg){
            const bar=document.createElement("div");
            bar.id="v106-prev-del-vis-bar";
            bar.style.cssText="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;align-items:center;margin:8px 0 4px;padding:7px 10px;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;";
            const qidEsc=String(qArg.id).replace(/'/g,"\\'");
            bar.innerHTML="<span style='font-size:0.78rem;color:#991b1b;font-weight:700;margin-right:auto;'>Hình sai? Xóa sạch để vẽ lại:</span>"
              +(hasQVis||anyDomSvg?"<button type='button' class='btn btn-outline btn-sm' style='border-color:#dc2626;color:#dc2626;font-weight:700;padding:2px 8px;font-size:0.74rem;' onclick=\"window.OTAP_V107&&window.OTAP_V107.deleteVisualDirectV108('"+qidEsc+"','question')\">🗑️ Xóa hình Đề bài</button>":"")
              +(hasSolVis||anyDomSvg?"<button type='button' class='btn btn-outline btn-sm' style='border-color:#b91c1c;color:#b91c1c;background:#fff;font-weight:700;padding:2px 8px;font-size:0.74rem;' onclick=\"window.OTAP_V107&&window.OTAP_V107.deleteVisualDirectV108('"+qidEsc+"','solution')\">🗑️ Xóa hình Lời giải</button>":"")
              +"<button type='button' class='btn btn-danger btn-sm' style='font-weight:700;padding:2px 8px;font-size:0.74rem;' onclick=\"window.OTAP_V107&&window.OTAP_V107.deleteVisualDirectV108('"+qidEsc+"','both')\">🧹 Xóa sạch cả 2</button>";
            const footer=box.querySelector(".modal-footer");
            if(footer&&footer.parentNode===box)box.insertBefore(bar,footer);
            else box.appendChild(bar);
          }
        }
      }catch(_){}
      return r;
    };
    wrapOpenPrev._v99TopZ=true;
    global.openPreviewQuestionModal=wrapOpenPrev;
  }

  // V102 ZERO-FREEZE: Thay vòng lặp đồng bộ hàng nghìn câu trong loadQuestionBankForGrade bằng hàng đợi chống trùng 8ms không đơ Chrome!
  if(typeof global.loadQuestionBankForGrade==="function"&&!global.loadQuestionBankForGrade._v101NonBlocking){
    const _v101LazyQueue=[];
    const _v101QueuedSet=(typeof WeakSet==="function")?new WeakSet():null;
    let _v101LazyRunning=false;
    function pumpLazyMathTypeV101(){
      if(_v101LazyRunning)return;
      _v101LazyRunning=true;
      function tick(){
        const t0=Date.now();
        while(_v101LazyQueue.length>0&&(Date.now()-t0<8)){
          const q=_v101LazyQueue.shift();
          if(q&&!q._mtNormalized&&typeof global.applyMathTypeConversionToQuestion==="function"){
            try{global.applyMathTypeConversionToQuestion(q,false);}catch(_){}
            finally{q._mtNormalized=true;}
          }
        }
        if(_v101LazyQueue.length>0){
          setTimeout(tick,35);
        }else{
          _v101LazyRunning=false;
        }
      }
      setTimeout(tick,45);
    }

    const nonBlockingLoadBank=async function(grade,forceReload){
      const g=String(grade||global.selectedFolderGrade||"12");
      global._loadedBankGrades=global._loadedBankGrades||{};
      if(!forceReload&&global._loadedBankGrades[g])return;
      global._loadedBankGrades[g]=true;
      try{if(typeof global.loadBankManifestOnce==="function")await global.loadBankManifestOnce();}catch(_){}
      const folderPrefix="ngan-hang-de/khoi-"+g+"/";
      const qFiles=Array.isArray(global.QUESTION_BANK_FILES)?global.QUESTION_BANK_FILES:[];
      const defaultFiles=qFiles.filter(function(p){return String(p).indexOf("/khoi-"+g+"/")>=0;});
      const manifestCache=(global._bankManifestCache&&Array.isArray(global._bankManifestCache[g]))?global._bankManifestCache[g]:[];
      const manifestFiles=manifestCache.map(function(f){return (f.indexOf("ngan-hang-de/")===0||f.indexOf("./")===0)?f:(folderPrefix+f);});
      const autoGradeBundle=folderPrefix+"ngan_hang_khoi_"+g+".js";
      const allPaths=Array.from(new Set([].concat(defaultFiles,manifestFiles,[autoGradeBundle])));
      if(typeof global.loadOptionalExternalScript==="function"){
        await Promise.all(allPaths.map(function(path){
          return new Promise(function(resolve){
            global.loadOptionalExternalScript(path,function(){resolve(true);},function(){resolve(false);});
          });
        }));
      }
      // KHÔNG chạy vòng lặp đồng bộ hàng nghìn câu! Đẩy sang hàng đợi rảnh 8ms/khung hình (chống trùng bằng WeakSet)
      const allQs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
      for(let i=0;i<allQs.length;i++){
        const q=allQs[i];
        if(q&&!q._mtNormalized){
          if(_v101QueuedSet){
            if(_v101QueuedSet.has(q))continue;
            _v101QueuedSet.add(q);
          }
          _v101LazyQueue.push(q);
        }
      }
      if(_v101LazyQueue.length>0)pumpLazyMathTypeV101();
      const bankPanel=document.getElementById("panel-bank");
      if(bankPanel&&!bankPanel.classList.contains("hidden")&&String(global.selectedFolderGrade)===g&&typeof global.renderQuestionBankTreePanel==="function"){
        global.renderQuestionBankTreePanel();
      }
    };
    nonBlockingLoadBank._v101NonBlocking=true;
    global.loadQuestionBankForGrade=nonBlockingLoadBank;
  }

  if(typeof global.renderMatrixBuilderTable==="function"&&!global.renderMatrixBuilderTable._v98Wrapped){
    const origMat=global.renderMatrixBuilderTable;
    let _v104MatQuickTimer=null;
    const wrapMat=function(){
      const r=origMat.apply(this,arguments);
      if(_v104MatQuickTimer)clearTimeout(_v104MatQuickTimer);
      _v104MatQuickTimer=setTimeout(function(){
        _v104MatQuickTimer=null;
        mountMatrixBankQuickBarV98();
        unlockMatrixCellInputsV99();
      },80);
      return r;
    };
    wrapMat._v98Wrapped=true;
    global.renderMatrixBuilderTable=wrapMat;
  }

  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v98Wrapped){
    const origBank=global.renderQuestionBankTreePanel;
    const wrapBank=function(){
      const r=origBank.apply(this,arguments);
      setTimeout(function(){
        mountFastBankButtonsV98();
        cleanupRedundantButtonsV98();
      },40);
      return r;
    };
    wrapBank._v98Wrapped=true;
    global.renderQuestionBankTreePanel=wrapBank;
  }

  // V100 PERF: Chống đơ khi 45+ HS cùng vào thi — cooldown 90s cho pullExamsFromGoogleSheets tự động
  if(typeof global.pullExamsFromGoogleSheets==="function"&&!global.pullExamsFromGoogleSheets._v100Cooldown){
    const origPull=global.pullExamsFromGoogleSheets;
    let lastAutoPullTs=0;
    const wrapPull=function(silent,force){
      const now=Date.now();
      if(!force&&(now-lastAutoPullTs<90000)){
        return Promise.resolve();
      }
      lastAutoPullTs=now;
      return origPull.apply(this,arguments);
    };
    wrapPull._v100Cooldown=true;
    global.pullExamsFromGoogleSheets=wrapPull;
  }

  // V100 ROOM FIX: Đảm bảo Phòng thi luôn có mục "📚 Tất cả các mục" & hiện 100% đề vừa tạo (kể cả Đề 25 tự do!)
  if(typeof global.initErmCascadePicker==="function"&&!global.initErmCascadePicker._v100Wrapped){
    const origInitErm=global.initErmCascadePicker;
    const wrapInitErm=function(){
      const catSel=document.getElementById("erm-pick-cat");
      if(catSel&&!catSel.querySelector("option[value='ALL']")){
        const opt=document.createElement("option");
        opt.value="ALL";
        opt.textContent="📚 Tất cả các mục (đủ mọi đề)";
        catSel.insertBefore(opt,catSel.firstChild);
      }
      if(catSel&&!global._v100KeepRoomCat)catSel.value="ALL";
      return origInitErm.apply(this,arguments);
    };
    wrapInitErm._v100Wrapped=true;
    global.initErmCascadePicker=wrapInitErm;
  }

  if(typeof global.onErmCascadeLevelChange==="function"&&!global.onErmCascadeLevelChange._v100Wrapped){
    const origErmChange=global.onErmCascadeLevelChange;
    const wrapErmChange=function(){
      const cat=String(document.getElementById("erm-pick-cat")?.value||"ALL");
      if(cat!=="ALL"){
        return origErmChange.apply(this,arguments);
      }
      const g=String(document.getElementById("erm-pick-grade")?.value||"12");
      const modeF=String(document.getElementById("erm-pick-mode")?.value||"ALL");
      const lv=String(document.getElementById("erm-pick-level")?.value||"ALL");
      const qSearch=String(document.getElementById("erm-pick-search")?.value||"").trim().toLowerCase();
      const delSet=typeof global.getDeletedExamIdsSet==="function"?global.getDeletedExamIdsSet():new Set();
      let list=(typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[]).filter(function(e){
        return e&&e.id&&!delSet.has(e.id)&&String(e.grade)===g;
      });
      // Đưa thêm cả CUSTOM_MATRIX_EXAMS nếu chưa nằm trong getAllExamsList
      try{
        const customMat=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_MATRIX_EXAMS",[]):[];
        const seen=new Set(list.map(function(e){return e.id;}));
        (customMat||[]).forEach(function(ce){
          if(ce&&ce.id&&!seen.has(ce.id)&&!delSet.has(ce.id)&&String(ce.grade)===g){
            seen.add(ce.id);
            list.push(ce);
          }
        });
      }catch(_){}
      if(modeF==="free")list=list.filter(function(e){return !e.strictMode;});
      else if(modeF==="strict")list=list.filter(function(e){return Boolean(e.strictMode);});
      if(lv!=="ALL"&&typeof global.otapNormalizeExamLevelTier==="function"){
        list=list.filter(function(e){return global.otapNormalizeExamLevelTier(e)===lv;});
      }
      const nowTs=Date.now();
      const recentCutoff=nowTs-48*3600*1000;
      list.sort(function(a,b){
        const ta=Number(a._updatedTs||a.createdTs||0);
        const tb=Number(b._updatedTs||b.createdTs||0);
        const ra=ta>=recentCutoff?1:0, rb=tb>=recentCutoff?1:0;
        if(ra!==rb)return rb-ra;
        if(ra&&rb&&ta!==tb)return tb-ta;
        const na=Number(a.seqNumber)||(parseInt((String(a.title||"").match(/Đề\s*(\d+)/i)||[])[1],10)||999);
        const nb=Number(b.seqNumber)||(parseInt((String(b.title||"").match(/Đề\s*(\d+)/i)||[])[1],10)||999);
        return nb-na;
      });
      const sel=document.getElementById("erm-exam-select");
      const prevSel=sel?sel.value:"";
      const enriched=list.map(function(e){
        const qs=typeof global.getQuestionsForExamEditor==="function"?global.getQuestionsForExamEditor(e):[];
        const q1Raw=qs[0]?String(qs[0].q||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>|<[^>]+>/gi," ").replace(/\s+/g," ").trim():"";
        const src=typeof global.otapGetExamSourceMeta==="function"?global.otapGetExamSourceMeta(e):{cls:"",label:e.strictMode?"🔒 Nghiêm túc":"✍️ Tự do"};
        const shortNo=(String(e.title||"").match(/Đề\s*\d+/i)||[""])[0]||e.title||e.id;
        const lvShort=typeof global.otapGetLevelTierMeta==="function"?global.otapGetLevelTierMeta(e).short:"Level 1";
        const shortId=typeof global.otapShortExamId==="function"?global.otapShortExamId(e.id):String(e.id).slice(-5);
        const isNew=Number(e._updatedTs||e.createdTs||0)>=recentCutoff;
        return {e:e,qCnt:qs.length,q1Preview:q1Raw.slice(0,82),src:src,shortNo:shortNo,lvShort:lvShort,shortId:shortId,isNew:isNew};
      }).filter(function(it){
        if(!qSearch)return true;
        return (it.e.title+" "+it.e.id+" "+it.shortNo+" "+it.src.label+" "+it.q1Preview).toLowerCase().indexOf(qSearch)>=0;
      });
      const cntEl=document.getElementById("erm-pick-count");
      if(cntEl)cntEl.textContent=enriched.length+" đề";
      if(sel){
        sel.innerHTML=enriched.length
          ?enriched.map(function(it){return "<option value='"+escV98(it.e.id)+"'>"+escV98(it.shortNo)+" ("+escV98(it.src.label)+" • #"+escV98(it.shortId)+")</option>";}).join("")
          :"<option value=''>(Không có đề phù hợp)</option>";
        if(prevSel&&enriched.some(function(it){return it.e.id===prevSel;}))sel.value=prevSel;
      }
      const activeId=sel?sel.value:"";
      const poolSet=new Set(Array.isArray(global._ermMultiExamIds)?global._ermMultiExamIds:[]);
      const box=document.getElementById("erm-visual-exam-list");
      if(!box)return;
      if(!enriched.length){
        box.innerHTML="<div style='padding:12px;text-align:center;color:#64748b;font-size:0.82rem;'>Không tìm thấy đề phù hợp.</div>";
        return;
      }
      box.innerHTML=enriched.map(function(it){
        const sid=escV98(it.e.id);
        const inPool=poolSet.has(it.e.id);
        const isSel=(it.e.id===activeId)||inPool;
        const newTag=it.isNew?"<span style='background:#dcfce7;color:#15803d;border:1px solid #86efac;border-radius:999px;padding:0 6px;font-size:0.68rem;font-weight:800;'>🆕 Mới tạo</span>":"";
        return "<div class='erm-pick-row "+(isSel?"selected":"")+"' data-exam-id='"+sid+"' onclick=\"otapSelectVisualErmExam('"+sid+"')\">"
          +"<div style='min-width:0;flex:1;'>"
            +"<div style='display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:0.82rem;'>"
              +"<b style='color:#1e3a8a;'>"+escV98(it.shortNo)+"</b>"
              +newTag
              +"<span class='erm-src-pill "+it.src.cls+"'>"+it.src.label+"</span>"
              +"<span style='color:#475569;font-size:0.74rem;font-weight:700;'>"+escV98(it.lvShort)+" · "+it.qCnt+" câu · "+(it.e.durationMinutes||15)+"p</span>"
              +"<code style='font-size:0.69rem;color:#64748b;background:#f1f5f9;padding:0 4px;border-radius:4px;'>#"+escV98(it.shortId)+"</code>"
            +"</div>"
            +"<div style='font-size:0.74rem;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;'>"+(it.q1Preview?("Câu 1: "+escV98(it.q1Preview)+"..."):escV98(it.e.title||""))+"</div>"
          +"</div>"
          +"<div style='display:flex;gap:4px;flex-shrink:0;' onclick='event.stopPropagation()'>"
            +"<button type='button' class='btn btn-outline btn-sm' style='padding:2px 7px;font-size:0.73rem;' onclick=\"otapOpenRoomExamInspectorModal('"+sid+"')\">👁️ Xem</button>"
            +"<button type='button' class='btn btn-sm' style='padding:2px 8px;font-size:0.73rem;background:"+(inPool?"#059669":"#7c3aed")+";color:#fff;' onclick=\"otapToggleExamInMultiRoomPool('"+sid+"')\">"+(inPool?"✔ Đã chọn":"➕ Chọn")+"</button>"
          +"</div>"
        +"</div>";
      }).join("");
    };
    wrapErmChange._v100Wrapped=true;
    global.onErmCascadeLevelChange=wrapErmChange;
  }
}

function cleanupRedundantButtonsV98(){
  // Ẩn thanh nút nổi cũ bị trùng với Topbar để giao diện thoáng, nhẹ DOM
  const oldFab=document.getElementById("v94-floating-tools");
  if(oldFab)oldFab.remove();
  // Nếu là Học sinh, ẩn sạch nút điều hành GV nếu lỡ xuất hiện
  if(!isStaffV98()){
    const v97Fab=document.getElementById("v97-compact-fab");
    if(v97Fab)v97Fab.remove();
    const fastTop=document.getElementById("v98-top-fast-bank-btn");
    if(fastTop)fastTop.classList.add("hidden");
  }
}

/* ============================================================================
   PHẦN 2: SOẠN ĐỀ MA TRẬN LẤY NGUỒN TỪ NGÂN HÀNG CÓ SẴN CỦA WEB (1 CHẠM)
   ============================================================================ */
const _v104InvCache={};
function getBankInventoryByGradeV98(grade){
  const g=String(grade||"12");
  const srcArr=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  const now=Date.now();
  const hit=_v104InvCache[g];
  if(hit&&hit.len===srcArr.length&&(now-hit.ts<2000)){
    return hit.val;
  }
  const all=srcArr.filter(function(q){
    if(!q||!q.id||String(q.grade)!==g||q.type==="essay")return false;
    if(global.OTAP_V95&&typeof global.OTAP_V95.isQuestionQuarantinedFromMastery==="function"){
      if(global.OTAP_V95.isQuestionQuarantinedFromMastery(q))return false;
    }
    return true;
  });
  let mcq=0,tf=0,sh=0,nb=0,th=0,vd=0;
  const byLesson={};
  all.forEach(function(q){
    if(q.type==="mcq")mcq++;else if(q.type==="tf")tf++;else if(q.type==="short")sh++;
    const lv=String(q.level||"TH").toUpperCase();
    if(lv==="NB")nb++;else if(lv==="VD")vd++;else th++;
    const lid=String(q.lessonId||"");
    if(!byLesson[lid])byLesson[lid]={mcq:{NB:[],TH:[],VD:[]},tf:{NB:[],TH:[],VD:[]},short:{NB:[],TH:[],VD:[]}};
    const tp=q.type==="tf"?"tf":(q.type==="short"?"short":"mcq");
    const lvKey=(lv==="NB"||lv==="VD")?lv:"TH";
    byLesson[lid][tp][lvKey].push(q);
  });
  const res={total:all.length,mcq:mcq,tf:tf,short:sh,nb:nb,th:th,vd:vd,byLesson:byLesson,all:all};
  _v104InvCache[g]={len:srcArr.length,ts:now,val:res};
  return res;
}

function unlockMatrixCellInputsV99(){
  const tbl=document.getElementById("mb-table-container");
  if(!tbl)return;
  tbl.querySelectorAll("input.mb-cell").forEach(function(inp){
    const origMax=inp.getAttribute("max");
    if(origMax!==null&&!inp.dataset.origAvail){
      inp.dataset.origAvail=origMax;
    }
    // Mở khóa gõ số tự do (không bị kẹt max="0" khi ô ghi (/0))
    inp.removeAttribute("disabled");
    inp.removeAttribute("readonly");
    inp.setAttribute("max","50");
    if(!inp._v99FocusSelect){
      inp._v99FocusSelect=true;
      inp.addEventListener("focus",function(){try{this.select();}catch(_){}});
      inp.addEventListener("input",function(){
        const av=parseInt(this.dataset.origAvail||"99",10);
        const cur=parseInt(this.value||"0",10);
        if(cur>av){
          this.style.borderColor="#d97706";
          this.style.background="#fffbeb";
          this.title="Đang nhập "+cur+" câu (vượt tồn kho hiện tại "+av+" câu) — khi Bốc đề từ NH hệ thống sẽ tự bù từ cùng chương hoặc thầy bấm ⚡ Nạp nhanh NH.";
        }else{
          this.style.borderColor="";
          this.style.background="";
          this.title="";
        }
      });
    }
  });
}

function mountMatrixBankQuickBarV98(){
  const view=document.getElementById("view-matrix-builder");
  const tblWrap=document.getElementById("mb-table-container");
  if(!view||!tblWrap||view.classList.contains("hidden"))return;

  const grade=(document.getElementById("mb-grade")&&document.getElementById("mb-grade").value)||"12";
  const inv=getBankInventoryByGradeV98(grade);

  let bar=document.getElementById("v98-matrix-bank-bar");
  if(!bar){
    bar=document.createElement("div");
    bar.id="v98-matrix-bank-bar";
    bar.style.cssText="background:linear-gradient(135deg,#ecfdf5,#eff6ff);border:1.5px solid #10b981;border-radius:10px;padding:11px 14px;margin-bottom:12px;";
    tblWrap.parentNode.insertBefore(bar,tblWrap);
  }

  bar.innerHTML=
    "<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;'>"
      +"<div>"
        +"<div style='font-weight:900;color:#065f46;font-size:0.93rem;'>📚 SOẠN ĐỀ MA TRẬN SIÊU TỐC TỪ NGÂN HÀNG CÓ SẴN CỦA WEB (0đ API • 0,1 GIÂY)</div>"
        +"<div style='font-size:0.8rem;color:#334155;margin-top:2px;'>Kho sạch <b>Toán "+escV98(grade)+"</b> hiện có: <b>"+inv.total+" câu</b> (<b>"+inv.mcq+" TN</b> · <b>"+inv.tf+" Đúng/Sai</b> · <b>"+inv.short+" TLN</b> &nbsp;|&nbsp; NB:"+inv.nb+" · TH:"+inv.th+" · VD:"+inv.vd+").</div>"
      +"</div>"
      +"<button type='button' class='btn btn-outline btn-xs' style='border-color:#0f766e;color:#0f766e;font-weight:700;' onclick=\"window.OTAP_V98.openFastBankImportModal('"+escV98(grade)+"')\">⚡ Nạp thêm câu vào Ngân hàng</button>"
    +"</div>"
    +"<div style='display:flex;gap:6px;flex-wrap:wrap;align-items:center;'>"
      +"<span style='font-size:0.79rem;font-weight:700;color:#1e3a8a;'>Điền nhanh ma trận khớp kho thật:</span>"
      +"<button type='button' class='btn btn-outline btn-xs' onclick=\"window.OTAP_V98.autoFillMatrixFromBank('tx')\">📌 Thường xuyên (10 câu)</button>"
      +"<button type='button' class='btn btn-outline btn-xs' onclick=\"window.OTAP_V98.autoFillMatrixFromBank('gk')\">📘 Giữa kì (18 câu · 3 phần)</button>"
      +"<button type='button' class='btn btn-outline btn-xs' onclick=\"window.OTAP_V98.autoFillMatrixFromBank('ck')\">📕 Cuối kì / TN (22 câu · 3 phần)</button>"
      +"<button type='button' class='btn btn-success btn-sm' style='font-weight:800;margin-left:auto;' onclick='window.OTAP_V98.drawAndPreviewFromBankNow()'>⚡ Bốc đề từ Ngân hàng &amp; Đổi câu tức thì</button>"
    +"</div>";
}

function autoFillMatrixFromBankV98(preset){
  const grade=(document.getElementById("mb-grade")&&document.getElementById("mb-grade").value)||"12";
  const tbl=document.getElementById("mb-table-container");
  if(!tbl)return;

  // Đặt lại toàn bộ ô ma trận về 0
  const inputs=[...tbl.querySelectorAll("input.mb-cell")];
  inputs.forEach(function(inp){inp.value="0";});

  const targets=preset==="tx"
    ?{mcq:{NB:3,TH:2,VD:1},tf:{NB:1,TH:1,VD:0},short:{NB:0,TH:1,VD:1},title:"Đề kiểm tra thường xuyên",dur:15}
    :(preset==="gk"
      ?{mcq:{NB:5,TH:4,VD:3},tf:{NB:1,TH:1,VD:0},short:{NB:0,TH:2,VD:2},title:"Đề kiểm tra giữa kì",dur:45}
      :{mcq:{NB:5,TH:4,VD:3},tf:{NB:1,TH:2,VD:1},short:{NB:0,TH:2,VD:4},title:"Đề kiểm tra cuối kì 1",dur:90});

  const titleSel=document.getElementById("mb-title");
  if(titleSel&&[...titleSel.options].some(function(o){return o.value===targets.title;}))titleSel.value=targets.title;
  const durInp=document.getElementById("mb-duration");
  if(durInp)durInp.value=String(targets.dur);

  const inv=getBankInventoryByGradeV98(grade);
  const invMap=inv.byLesson;

  // Phân bổ vòng tròn (round-robin) trên các bài có sẵn câu trong Ngân hàng
  function distribute(qType,lvKey,needTotal){
    if(needTotal<=0)return 0;
    const matchedInputs=inputs.filter(function(inp){
      const d=inp.dataset||{};
      const tp=(d.type||d.qtype||"").toLowerCase();
      const lv=(d.level||"").toUpperCase();
      const lid=d.lesson||d.lessonId||"";
      if(!lid||!invMap[lid])return false;
      const avail=(invMap[lid][qType]&&invMap[lid][qType][lvKey])?invMap[lid][qType][lvKey].length:0;
      if(avail<=0)return false;
      if(tp!==qType)return false;
      if(qType==="tf"&&!lv)return true;
      return lv===lvKey;
    });
    if(!matchedInputs.length)return 0;
    let placed=0,guard=0;
    while(placed<needTotal&&guard<200){
      guard++;
      let progress=false;
      for(let i=0;i<matchedInputs.length&&placed<needTotal;i++){
        const inp=matchedInputs[i];
        const lid=inp.dataset.lesson||inp.dataset.lessonId||"";
        const maxAvail=(invMap[lid]&&invMap[lid][qType]&&invMap[lid][qType][lvKey])?invMap[lid][qType][lvKey].length:0;
        const curVal=parseInt(inp.value,10)||0;
        if(curVal<maxAvail){
          inp.value=String(curVal+1);
          placed++;
          progress=true;
        }
      }
      if(!progress)break;
    }
    return placed;
  }

  let totalPlaced=0;
  ["mcq","tf","short"].forEach(function(tp){
    ["NB","TH","VD"].forEach(function(lv){
      totalPlaced+=distribute(tp,lv,targets[tp][lv]||0);
    });
  });

  // Trigger oninput/onchange để tổng số câu trên bảng ma trận tự cập nhật
  inputs.forEach(function(inp){
    if(parseInt(inp.value,10)>0){
      inp.dispatchEvent(new Event("input",{bubbles:true}));
      inp.dispatchEvent(new Event("change",{bubbles:true}));
    }
  });

  if(typeof global.updateManualMatrixTotalsSummary==="function")global.updateManualMatrixTotalsSummary();
  if(totalPlaced===0){
    alert("⚠️ Ngân hàng Toán "+grade+" chưa có câu hỏi phù hợp cho mẫu này. Thầy/cô bấm nút '⚡ Nạp thêm câu vào Ngân hàng' để nạp nhanh trong 5 giây!");
  }
}

function drawAndPreviewFromBankNowV98(){
  const grade=(document.getElementById("mb-grade")&&document.getElementById("mb-grade").value)||"12";
  const title=(document.getElementById("mb-title")&&document.getElementById("mb-title").value)||"Đề kiểm tra";
  const duration=Math.max(5,parseInt((document.getElementById("mb-duration")&&document.getElementById("mb-duration").value)||"45",10)||45);
  const strict=(document.getElementById("mb-strict")&&document.getElementById("mb-strict").value)==="true";
  const levelTier=(document.getElementById("mb-level-tier")&&document.getElementById("mb-level-tier").value)||"chuan";
  const tbl=document.getElementById("mb-table-container");
  if(!tbl)return;

  const inv=getBankInventoryByGradeV98(grade);
  const usedIds=new Set();
  const drawn=[];

  const inputs=[...tbl.querySelectorAll("input.mb-cell")].filter(function(i){return (parseInt(i.value,10)||0)>0;});
  if(!inputs.length){
    alert("Thầy/cô hãy chọn 1 trong 3 nút điền nhanh Ma trận (Thường xuyên / Giữa kì / Cuối kì) hoặc nhập số câu > 0 trên bảng trước khi bốc đề!");
    return;
  }

  function shuffle(a){
    const cp=a.slice();
    for(let i=cp.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=cp[i];cp[i]=cp[j];cp[j]=t;}
    return cp;
  }

  inputs.forEach(function(inp){
    const need=parseInt(inp.value,10)||0;
    const d=inp.dataset||{};
    const lid=d.lesson||d.lessonId||"";
    const tp=(d.type||d.qtype||"mcq").toLowerCase();
    const lv=(d.level||"").toUpperCase();
    const pts=tp==="tf"?1.0:(tp==="short"?0.5:0.25);

    const exact=shuffle(inv.all.filter(function(q){
      return !usedIds.has(q.id)&&q.lessonId===lid&&q.type===tp&&(!lv||String(q.level||"TH").toUpperCase()===lv);
    }));
    const fallback=exact.length<need
      ?shuffle(inv.all.filter(function(q){return !usedIds.has(q.id)&&q.type===tp&&!exact.some(function(e){return e.id===q.id;});}))
      :[];
    const picked=exact.concat(fallback).slice(0,need);
    picked.forEach(function(q){
      usedIds.add(q.id);
      drawn.push(Object.assign({},q,{points:pts,_slotLesson:lid,_slotType:tp,_slotLevel:lv}));
    });
  });

  if(!drawn.length){
    alert("⚠️ Không bốc được câu nào từ Ngân hàng Toán "+grade+". Thầy/cô hãy bấm '⚡ Nạp nhanh NH' để bổ sung câu hỏi trước!");
    return;
  }

  // Sắp xếp theo 3 phần chuẩn Bộ GD&ĐT: MCQ -> TF -> Short
  const order={mcq:1,tf:2,short:3};
  drawn.sort(function(a,b){return (order[a.type]||9)-(order[b.type]||9);});

  _matrixDrawnPreviewV98={
    grade:grade,
    title:title,
    durationMinutes:duration,
    strictMode:strict,
    levelTier:levelTier,
    questions:drawn
  };
  renderMatrixDrawnPreviewModalV98();
}

function renderMatrixDrawnPreviewModalV98(){
  if(!_matrixDrawnPreviewV98)return;
  let m=document.getElementById("v98-matrix-preview-modal");
  if(!m){
    m=document.createElement("div");
    m.id="v98-matrix-preview-modal";
    m.className="modal-backdrop hidden";
    m.style.zIndex="1460";
    m.onclick=function(e){if(e.target===m)m.classList.add("hidden");};
    m.innerHTML=
      "<div class='modal-box' style='max-width:940px;width:96vw;max-height:92vh;overflow-y:auto;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1.5px solid #e2e8f0;padding-bottom:10px;margin-bottom:10px;'>"
          +"<div><h3 id='v98-mp-title' style='margin:0;color:#065f46;font-size:1.03rem;'>⚡ ĐỀ ĐÃ BỐC TỪ NGÂN HÀNG CÓ SẴN</h3>"
          +"<div style='font-size:0.79rem;color:#475569;'>Thầy/cô có thể bấm <b>🔄 Đổi câu khác từ Ngân hàng</b> trên từng câu (0đ API) rồi bấm <b>💾 Lưu đề ngay</b>.</div></div>"
          +"<div style='display:flex;gap:6px;flex-wrap:wrap;'>"
            +"<button type='button' class='btn btn-success btn-sm' style='font-weight:800;' onclick='window.OTAP_V98.saveDrawnBankExamNow()'>💾 Lưu đề vào Kho Đề ngay</button>"
            +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V98.runDrawnBankExamPreview()'>▶ Thi thử ngay</button>"
            +"<button type='button' class='btn btn-ghost btn-sm' onclick=\"document.getElementById('v98-matrix-preview-modal').classList.add('hidden')\">✖ Đóng</button>"
          +"</div>"
        +"</div>"
        +"<div id='v98-mp-list'></div>"
      +"</div>";
    document.body.appendChild(m);
  }
  const d=_matrixDrawnPreviewV98;
  document.getElementById("v98-mp-title").textContent="⚡ ĐỀ BỐC TỪ NGÂN HÀNG — "+d.title+" (Toán "+d.grade+" · "+d.questions.length+" câu)";
  const host=document.getElementById("v98-mp-list");
  host.innerHTML=d.questions.map(function(q,idx){
    const plain=String(q.q||"").replace(/<svg[\s\S]*?<\/svg>/gi,"[Hình SVG]").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
    return "<div style='border:1px solid #cbd5e1;border-radius:8px;padding:9px 12px;margin-bottom:8px;background:#fff;'>"
      +"<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;'>"
        +"<div><b>Câu "+(idx+1)+"</b> <span class='badge'>"+escV98(String(q.type||"").toUpperCase())+" · "+escV98(q.level||"TH")+"</span> <small style='color:#64748b;'>"+escV98(q.lessonId||"")+" ("+escV98(q.id)+")</small></div>"
        +"<div style='display:flex;gap:5px;'>"
          +"<button type='button' class='btn btn-outline btn-xs' onclick='window.OTAP_V98.swapDrawnBankQuestion("+idx+")'>🔄 Đổi câu khác từ NH</button>"
          +"<button type='button' class='btn btn-ghost btn-xs' style='color:#dc2626;' onclick='window.OTAP_V98.removeDrawnBankQuestion("+idx+")'>🗑️</button>"
        +"</div>"
      +"</div>"
      +"<div style='font-size:0.86rem;color:#0f172a;line-height:1.45;'>"+escV98(plain.slice(0,220))+(plain.length>220?"...":"")+"</div>"
    +"</div>";
  }).join("");
  m.classList.remove("hidden");
}

function swapDrawnBankQuestionV98(idx){
  if(!_matrixDrawnPreviewV98||!_matrixDrawnPreviewV98.questions[idx])return;
  const d=_matrixDrawnPreviewV98;
  const cur=d.questions[idx];
  const usedIds=new Set(d.questions.map(function(q){return q.id;}));
  const inv=getBankInventoryByGradeV98(d.grade);
  const cands=inv.all.filter(function(q){
    return !usedIds.has(q.id)&&q.type===cur.type&&(q.lessonId===cur.lessonId||q.chapterId===cur.chapterId);
  });
  const pool=cands.length?cands:inv.all.filter(function(q){return !usedIds.has(q.id)&&q.type===cur.type;});
  if(!pool.length){alert("Ngân hàng không còn câu khác cùng dạng để đổi.");return;}
  const next=pool[Math.floor(Math.random()*pool.length)];
  d.questions[idx]=Object.assign({},next,{points:cur.points});
  renderMatrixDrawnPreviewModalV98();
}

function removeDrawnBankQuestionV98(idx){
  if(!_matrixDrawnPreviewV98)return;
  _matrixDrawnPreviewV98.questions.splice(idx,1);
  renderMatrixDrawnPreviewModalV98();
}

function saveDrawnBankExamNowV98(){
  if(!_matrixDrawnPreviewV98||!_matrixDrawnPreviewV98.questions.length)return;
  const d=_matrixDrawnPreviewV98;
  const exId="BANK_DE_"+d.grade+"_"+Date.now().toString(36).toUpperCase().slice(-5);
  const pwOn=Boolean(document.getElementById("mb-pw-enable")&&document.getElementById("mb-pw-enable").checked);
  const pwVal=pwOn?String(document.getElementById("mb-password")&&document.getElementById("mb-password").value||"").trim():"";
  const oid=(typeof global.otapGetCurrentUserOwnerId==="function")?global.otapGetCurrentUserOwnerId():"admin";
  const exObj={
    id:exId,
    grade:d.grade,
    title:d.title+" (Ngân hàng · "+d.questions.length+" câu)",
    category:"cuoi_ki_1",
    isTestExam:true,
    durationMinutes:d.durationMinutes,
    strictMode:d.strictMode,
    password:pwVal,
    maxTabSwitches:2,
    levelTier:d.levelTier,
    ownerId:oid,
    ownerName:(global.currentUser&&global.currentUser.name)||"Giáo viên",
    visibility:(global.currentUser&&global.currentUser.role==="admin")?"shared":"private",
    _updatedTs:Date.now()
  };
  try{
    const localEx=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_MATRIX_EXAMS",[]):[];
    localEx.unshift(exObj);
    if(typeof global.otapWriteJson==="function")global.otapWriteJson("CUSTOM_MATRIX_EXAMS",localEx);
    const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
    pools[exId]=d.questions.map(function(q){return Object.assign({},q);});
    if(typeof global.otapWriteJson==="function")global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
    document.getElementById("v98-matrix-preview-modal")?.classList.add("hidden");
    alert("✅ Đã tạo & lưu đề '"+exObj.title+"' ("+d.questions.length+" câu lấy trực tiếp từ Ngân hàng)!\nThầy/cô có thể vào mục 📝 Đề kiểm tra hoặc 🚪 Phòng thi để phát cho học sinh ngay.");
  }catch(err){
    alert("❌ Lỗi lưu đề: "+err.message);
  }
}

function runDrawnBankExamPreviewV98(){
  if(!_matrixDrawnPreviewV98||!_matrixDrawnPreviewV98.questions.length)return;
  const d=_matrixDrawnPreviewV98;
  document.getElementById("v98-matrix-preview-modal")?.classList.add("hidden");
  if(typeof global.beginExamSession==="function"){
    global.beginExamSession({
      id:"PREVIEW_BANK_"+Date.now(),
      grade:d.grade,
      title:d.title+" (Xem thử từ Ngân hàng)",
      durationMinutes:d.durationMinutes,
      strictMode:false,
      maxTabSwitches:2
    },d.questions);
  }
}

/* ============================================================================
   PHẦN 3: NẠP NHANH NGÂN HÀNG 1 CHẠM (FILE MẪU WORD .DOCX & LATEX .TEX -> RÃ NHẸ)
   ============================================================================ */
function getSampleLatexTemplateTextV98(){
  return "% FILE MẪU NẠP NHANH NGÂN HÀNG CÂU HỎI TOÁN THPT (CHUẨN EX_TEST - V98)\n"
    +"% Quy ước mức độ: %[NB], %[TH], %[VD] đặt ngay sau \\begin{ex}\n"
    +"% Đúng/Sai chuẩn: NB (4 ý NB), TH (2 NB + 2 TH), VD (2 NB + 1 TH + 1 VD)\n\n"
    +"\\begin{ex}\n"
    +"%[NB]\n"
    +"Cho hàm số $y = x^3 - 3x + 2$. Đạo hàm $y'$ của hàm số đã cho là:\n"
    +"\\choice\n"
    +"{\\True $y' = 3x^2 - 3$}\n"
    +"{$y' = 3x^2 + 3$}\n"
    +"{$y' = x^2 - 3$}\n"
    +"{$y' = 3x^2 - 1$}\n"
    +"\\loigiai{Ta có $y' = (x^3 - 3x + 2)' = 3x^2 - 3$. Vậy chọn phương án A.}\n"
    +"\\end{ex}\n\n"
    +"\\begin{ex}\n"
    +"%[TH]\n"
    +"Cho hàm số $y = \\frac{2x - 1}{x - 1}$ có đồ thị $(C)$. Xét tính đúng sai của các khẳng định sau:\n"
    +"\\choiceTF\n"
    +"{\\True Tập xác định của hàm số là $D = \\mathbb{R} \\setminus \\{1\\}$.}\n"
    +"{Đường thẳng $x = 2$ là tiệm cận đứng của đồ thị $(C)$.}\n"
    +"{\\True Đường thẳng $y = 2$ là tiệm cận ngang của đồ thị $(C)$.}\n"
    +"{\\True Hàm số nghịch biến trên từng khoảng xác định.}\n"
    +"\\loigiai{a) Đúng vì $x - 1 \\ne 0 \\Leftrightarrow x \\ne 1$.\n"
    +"b) Sai vì tiệm cận đứng là $x = 1$.\n"
    +"c) Đúng vì $\\lim_{x \\to \\pm\\infty} y = 2$.\n"
    +"d) Đúng vì $y' = \\frac{-1}{(x-1)^2} < 0, \\forall x \\ne 1$.}\n"
    +"\\end{ex}\n\n"
    +"\\begin{ex}\n"
    +"%[VD]\n"
    +"Một tấm bìa hình vuông cạnh $12\\text{ cm}$, người ta cắt ở bốn góc bốn hình vuông nhỏ cạnh $x\\text{ cm}$ rồi gấp lại thành hộp không nắp. Tìm $x$ (cm) để thể tích hộp lớn nhất.\n"
    +"\\shortans{2}\n"
    +"\\loigiai{Thể tích hộp là $V(x) = x(12 - 2x)^2$ với $0 < x < 6$. Đạo hàm $V'(x) = 12(x - 2)(x - 6) = 0 \\Leftrightarrow x = 2$. Vậy đáp số là $2$.}\n"
    +"\\end{ex}\n";
}

function downloadTemplateFileV98(kind){
  if(kind==="tex"){
    const a=document.createElement("a");
    const blob=new Blob([getSampleLatexTemplateTextV98()],{type:"text/plain;charset=utf-8"});
    a.href=URL.createObjectURL(blob);
    a.download="Mau_Nap_Nhanh_Ngan_Hang_Toan_V98.tex";
    document.body.appendChild(a);a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},500);
    return;
  }
  // File mẫu Word .docx đã được đóng gói sẵn trong tai-nguyen/
  const a=document.createElement("a");
  a.href="tai-nguyen/Mau_Nap_Nhanh_Ngan_Hang_Toan_V98.docx";
  a.download="Mau_Nap_Nhanh_Ngan_Hang_Toan_V98.docx";
  document.body.appendChild(a);a.click();
  setTimeout(function(){a.remove();},500);
}

function stripBloatHtmlV98(s){
  return String(s||"")
    .replace(/<!--[\s\S]*?-->/g,"")
    .replace(/\s+style="[^"]*mso-[^"]*"/gi,"")
    .replace(/<\/?(?:o:p|w:[^>]+|font)[^>]*>/gi,"")
    .replace(/\u00A0/g," ")
    .replace(/[ \t]{2,}/g," ")
    .trim();
}

function parseExTestLatexFastV98(rawTex,meta){
  const blocks=String(rawTex||"").match(/\\begin\{ex\}[\s\S]*?\\end\{ex\}/gi)||[];
  const out=[];
  const now=Date.now();
  blocks.forEach(function(blk,idx){
    let inner=blk.replace(/^\\begin\{ex\}/i,"").replace(/\\end\{ex\}$/i,"").trim();
    const lvM=inner.match(/%\s*\[\s*(NB|TH|VD|VDC)\s*\]/i);
    let lv=lvM?lvM[1].toUpperCase():"TH";
    if(lv==="VDC")lv="VD";
    inner=inner.replace(/^\s*%[^\n]*\n?/gm,"").trim();

    let sol="";
    const mSol=inner.match(/\\loigiai\s*\{([\s\S]*)\}\s*$/i);
    if(mSol){
      sol=stripBloatHtmlV98(mSol[1]);
      inner=inner.slice(0,mSol.index).trim();
    }

    const extractBracedList=function(str){
      const items=[];
      let i=0;
      while(i<str.length){
        while(i<str.length&&str[i]!=="{")i++;
        if(i>=str.length)break;
        let depth=0,start=i+1;
        for(;i<str.length;i++){
          if(str[i]==="{")depth++;
          else if(str[i]==="}"){depth--;if(depth===0){items.push(str.slice(start,i).trim());i++;break;}}
        }
      }
      return items;
    };

    const mChoiceTF=inner.match(/\\choiceTF\b/i);
    const mChoice=inner.match(/\\choice\b/i);
    const mShort=inner.match(/\\shortans\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/i);

    if(mChoiceTF){
      const qStem=stripBloatHtmlV98(inner.slice(0,mChoiceTF.index));
      const rawItems=extractBracedList(inner.slice(mChoiceTF.index+mChoiceTF[0].length)).slice(0,4);
      const stmts=rawItems.map(function(it){
        const isT=/\\True\b/i.test(it);
        return {text:stripBloatHtmlV98(it.replace(/\\True\b/gi,"")),correct:isT,explain:""};
      });
      if(qStem&&stmts.length>=4){
        out.push({id:"V98_TEX_"+meta.grade+"_"+now+"_"+(idx+1),grade:meta.grade,chapterId:meta.chapterId,lessonId:meta.lessonId,type:"tf",level:lv,q:qStem,statements:stmts,solution:sol});
      }
    }else if(mChoice){
      const qStem=stripBloatHtmlV98(inner.slice(0,mChoice.index));
      const rawItems=extractBracedList(inner.slice(mChoice.index+mChoice[0].length)).slice(0,4);
      let ansIdx=0;
      const opts=rawItems.map(function(it,oi){
        if(/\\True\b/i.test(it))ansIdx=oi;
        return stripBloatHtmlV98(it.replace(/\\True\b/gi,""));
      });
      if(qStem&&opts.length>=2){
        out.push({id:"V98_TEX_"+meta.grade+"_"+now+"_"+(idx+1),grade:meta.grade,chapterId:meta.chapterId,lessonId:meta.lessonId,type:"mcq",level:lv,q:qStem,options:opts,answer:ansIdx,solution:sol});
      }
    }else if(mShort){
      const qStem=stripBloatHtmlV98(inner.slice(0,mShort.index));
      const ans=stripBloatHtmlV98(mShort[1]).replace(/\$/g,"").replace(/\./g,",").trim();
      if(qStem&&ans){
        out.push({id:"V98_TEX_"+meta.grade+"_"+now+"_"+(idx+1),grade:meta.grade,chapterId:meta.chapterId,lessonId:meta.lessonId,type:"short",level:lv,q:qStem,answer:ans,solution:sol});
      }
    }
  });
  return out;
}

function parsePlainWordTextFastV98(rawText,meta){
  // Tách theo "Câu 1." / "Câu 1:" ở đầu dòng
  const normalized=String(rawText||"").replace(/\r\n/g,"\n").trim();
  if(/\\begin\{ex\}/i.test(normalized))return parseExTestLatexFastV98(normalized,meta);
  const parts=normalized.split(/(?:^|\n)(?=Câu\s+\d+\s*[:.])/i).map(function(p){return p.trim();}).filter(Boolean);
  const out=[];
  const now=Date.now();

  parts.forEach(function(blk,idx){
    if(!/^Câu\s+\d+/i.test(blk))return;
    let body=blk.replace(/^Câu\s+\d+\s*[:.]\s*/i,"").trim();
    const lvM=body.match(/^\[\s*(NB|TH|VD|VDC)\s*\]\s*/i);
    let lv=lvM?lvM[1].toUpperCase():"TH";
    if(lv==="VDC")lv="VD";
    if(lvM)body=body.slice(lvM[0].length).trim();

    let sol="";
    const solIdx=body.search(/(?:^|\n)\s*(?:Lời\s*giải|Hướng\s*dẫn(?:\s*giải)?)\s*[:.]/i);
    if(solIdx>=0){
      sol=stripBloatHtmlV98(body.slice(solIdx).replace(/^(?:Lời\s*giải|Hướng\s*dẫn(?:\s*giải)?)\s*[:.]\s*/i,""));
      body=body.slice(0,solIdx).trim();
    }

    let rawAns="";
    const ansIdx=body.search(/(?:^|\n)\s*(?:Đáp\s*án(?:\s*đúng)?|Đáp\s*số)\s*[:.]/i);
    if(ansIdx>=0){
      rawAns=body.slice(ansIdx).replace(/^(?:Đáp\s*án(?:\s*đúng)?|Đáp\s*số)\s*[:.]\s*/i,"").trim();
      body=body.slice(0,ansIdx).trim();
    }

    // Kiểm tra Đúng/Sai (a) b) c) d))
    const hasTf=/(?:^|\n)\s*a\)\s+/i.test(body)&&/(?:^|\n)\s*d\)\s+/i.test(body);
    const hasMcq=/(?:^|\n|\s)A\.\s+/.test(body)&&/(?:^|\n|\s)D\.\s+/.test(body);

    if(hasTf){
      const aPos=body.search(/(?:^|\n)\s*a\)\s+/i);
      const qStem=stripBloatHtmlV98(body.slice(0,aPos));
      const stPart=body.slice(aPos);
      const stMatches=[...stPart.matchAll(/(?:^|\n)\s*([a-d])\)\s+([\s\S]*?)(?=(?:\n\s*[a-d]\)\s+)|$)/gi)];
      if(qStem&&stMatches.length>=4){
        const stmts=stMatches.slice(0,4).map(function(m,si){
          let txt=m[2].trim();
          let isT=false;
          if(/\[\s*Đúng\s*\]|\(\s*Đúng\s*\)/i.test(txt)){isT=true;txt=txt.replace(/\[\s*Đúng\s*\]|\(\s*Đúng\s*\)/gi,"").trim();}
          else if(/\[\s*Sai\s*\]|\(\s*Sai\s*\)/i.test(txt)){isT=false;txt=txt.replace(/\[\s*Sai\s*\]|\(\s*Sai\s*\)/gi,"").trim();}
          else if(rawAns){
            const rx=new RegExp("abcd"[si]+"\\s*[\\)\\.:\\-]?\\s*(Đúng|Đ|True|Sai|S|False)","i");
            const am=rawAns.match(rx);
            if(am)isT=/^(đ|true)/i.test(am[1]);
          }
          return {text:stripBloatHtmlV98(txt),correct:isT,explain:""};
        });
        out.push({id:"V98_DOC_"+meta.grade+"_"+now+"_"+(idx+1),grade:meta.grade,chapterId:meta.chapterId,lessonId:meta.lessonId,type:"tf",level:lv,q:qStem,statements:stmts,solution:sol});
      }
    }else if(hasMcq){
      const aPos=body.search(/(?:^|\n)\s*A\.\s+/);
      const qStem=stripBloatHtmlV98(body.slice(0,aPos>=0?aPos:body.indexOf("A.")));
      const optPart=body.slice(aPos>=0?aPos:body.indexOf("A."));
      const optMatches=[...optPart.matchAll(/(?:^|\n|\s)([A-D])\.\s+([\s\S]*?)(?=(?:\n|\s)[A-D]\.\s+|$)/g)];
      if(qStem&&optMatches.length>=4){
        let ansNum=0;
        const opts=optMatches.slice(0,4).map(function(m,oi){
          let t=m[2].trim();
          if(/^\*|\[\s*Đúng\s*\]/i.test(t)){ansNum=oi;t=t.replace(/^\*|\[\s*Đúng\s*\]/gi,"").trim();}
          return stripBloatHtmlV98(t);
        });
        const mLet=rawAns.match(/\b([A-D])\b/i);
        if(mLet)ansNum="ABCD".indexOf(mLet[1].toUpperCase());
        out.push({id:"V98_DOC_"+meta.grade+"_"+now+"_"+(idx+1),grade:meta.grade,chapterId:meta.chapterId,lessonId:meta.lessonId,type:"mcq",level:lv,q:qStem,options:opts,answer:ansNum,solution:sol});
      }
    }else if(rawAns){
      const qStem=stripBloatHtmlV98(body);
      const ans=stripBloatHtmlV98(rawAns).replace(/\$/g,"").replace(/\./g,",").trim();
      if(qStem&&ans){
        out.push({id:"V98_DOC_"+meta.grade+"_"+now+"_"+(idx+1),grade:meta.grade,chapterId:meta.chapterId,lessonId:meta.lessonId,type:"short",level:lv,q:qStem,answer:ans,solution:sol});
      }
    }
  });
  return out;
}

async function extractTextFromDocxFileV98(file){
  if(typeof global.otapEnsureVendorLib==="function"){
    try{await global.otapEnsureVendorLib("jszip");}catch(_){}
  }
  if(typeof global.JSZip==="undefined"){
    throw new Error("Chưa tải xong thư viện JSZip để đọc file Word (.docx).");
  }
  const buf=await file.arrayBuffer();
  const zip=await global.JSZip.loadAsync(buf);
  const docXml=await zip.file("word/document.xml").async("string");
  const parser=new DOMParser();
  const xml=parser.parseFromString(docXml,"application/xml");
  const paras=[...xml.getElementsByTagName("w:p")];
  const lines=paras.map(function(p){
    const ts=[...p.getElementsByTagName("w:t")].map(function(t){return t.textContent||"";});
    const mts=[...p.getElementsByTagName("m:t")].map(function(t){return t.textContent||"";});
    if(mts.length&&!ts.length)return "$"+mts.join("")+"$";
    return ts.join("");
  }).filter(function(l){return l.trim().length>0;});
  return lines.join("\n");
}

function ensureFastBankModalV98(){
  let m=document.getElementById("v98-fast-bank-modal");
  if(m)return m;
  m=document.createElement("div");
  m.id="v98-fast-bank-modal";
  m.className="modal-backdrop hidden";
  m.style.zIndex="1450";
  m.onclick=function(e){if(e.target===m)m.classList.add("hidden");};
  m.innerHTML=
    "<div class='modal-box' style='max-width:860px;width:96vw;max-height:92vh;overflow-y:auto;padding:18px 20px;'>"
      +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1.5px solid #e2e8f0;padding-bottom:10px;margin-bottom:10px;'>"
        +"<div>"
          +"<h3 style='margin:0;color:#0f766e;font-size:1.05rem;'>⚡ NẠP NHANH NGÂN HÀNG CÂU HỎI (1 CHẠM — WORD / LATEX → RÃ SIÊU NHẸ)</h3>"
          +"<div style='font-size:0.79rem;color:#475569;margin-top:2px;'>Tự động chuyển Word (.docx) / LaTeX ex_test (.tex) sang ngôn ngữ JSON siêu nhẹ của web, không làm nặng trang.</div>"
        +"</div>"
        +"<button type='button' class='btn btn-ghost btn-sm' onclick=\"document.getElementById('v98-fast-bank-modal').classList.add('hidden')\">✖ Đóng</button>"
      +"</div>"

      +"<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;background:#f0fdfa;border:1.5px solid #5eead4;border-radius:10px;padding:10px 12px;margin-bottom:10px;'>"
        +"<span style='font-size:0.82rem;font-weight:800;color:#115e59;'>1️⃣ Tải file mẫu chuẩn về soạn (0đ):</span>"
        +"<button type='button' class='btn btn-success btn-xs' onclick=\"window.OTAP_V98.downloadTemplate('docx')\">📄 Tải File Mẫu Word (.docx)</button>"
        +"<button type='button' class='btn btn-outline btn-xs' style='border-color:#0284c7;color:#0369a1;font-weight:700;' onclick=\"window.OTAP_V98.downloadTemplate('tex')\">📐 Tải File Mẫu LaTeX ex_test (.tex)</button>"
      +"</div>"

      +"<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;margin-bottom:10px;'>"
        +"<div><label style='font-size:0.79rem;font-weight:700;'>2️⃣ Chọn Khối:</label>"
          +"<select id='v98-fb-grade' onchange='window.OTAP_V98.onFastBankGradeChange()' style='width:100%;padding:6px;border-radius:6px;border:1px solid #cbd5e1;'>"
            +"<option value='10'>Toán 10</option><option value='11'>Toán 11</option><option value='12'>Toán 12</option>"
          +"</select></div>"
        +"<div><label style='font-size:0.79rem;font-weight:700;'>Chương:</label>"
          +"<select id='v98-fb-ch' onchange='window.OTAP_V98.onFastBankChapterChange()' style='width:100%;padding:6px;border-radius:6px;border:1px solid #cbd5e1;'></select></div>"
        +"<div><label style='font-size:0.79rem;font-weight:700;'>Bài học:</label>"
          +"<select id='v98-fb-ls' style='width:100%;padding:6px;border-radius:6px;border:1px solid #cbd5e1;'></select></div>"
      +"</div>"

      +"<div style='background:#f8fafc;border:1.5px dashed #3b82f6;border-radius:10px;padding:10px 12px;margin-bottom:10px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px;'>"
          +"<label style='font-size:0.82rem;font-weight:800;color:#1d4ed8;margin:0;'>3️⃣ Chọn file Word (.docx) / LaTeX (.tex) / .txt HOẶC dán trực tiếp vào ô dưới:</label>"
          +"<input type='file' id='v98-fb-file' accept='.docx,.tex,.txt' onchange='window.OTAP_V98.handleFastBankFile(event)' style='font-size:0.8rem;max-width:250px;'>"
        +"</div>"
        +"<textarea id='v98-fb-text' rows='6' placeholder='Dán trực tiếp các câu hỏi theo mẫu Word (Câu 1. [NB] ... A. B. C. D. Đáp án: A Lời giải: ...) hoặc mã LaTeX ex_test (\\begin{ex}...\\end{ex}) rồi bấm Phân tích...' style='width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:7px;font-family:monospace;font-size:0.8rem;box-sizing:border-box;'></textarea>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px;'>"
          +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#2563eb;color:#1d4ed8;font-weight:700;' onclick='window.OTAP_V98.parseFastBankInput()'>⚡ Phân tích &amp; Rã về ngôn ngữ nhẹ của Web</button>"
          +"<button type='button' id='v98-fb-commit-btn' class='btn btn-success btn-sm hidden' style='font-weight:800;' onclick='window.OTAP_V98.commitFastBankImport()'>🚀 Nạp thẳng vào Ngân hàng ngay</button>"
          +"<button type='button' class='btn btn-sm' style='background:#4f46e5;color:#fff;font-weight:800;' onclick='window.OTAP_V98.fastPushBankToGitHub()' title='Đẩy 1 chạm toàn bộ câu mới lên GitHub cho mọi máy GV/HS'>☁️ Đẩy NH lên GitHub (1 chạm)</button>"
          +"<span id='v98-fb-status' style='font-size:0.82rem;font-weight:700;color:#0f766e;'></span>"
        +"</div>"
      +"</div>"
      +"<div id='v98-fb-preview' style='max-height:240px;overflow-y:auto;'></div>"
    +"</div>";
  document.body.appendChild(m);
  return m;
}

function openFastBankImportModalV98(defaultGrade){
  if(!isStaffV98()){alert("Chức năng này dành cho Giáo viên và Admin.");return;}
  const m=ensureFastBankModalV98();
  const g=String(defaultGrade||global.selectedFolderGrade||"12");
  const gSel=document.getElementById("v98-fb-grade");
  if(gSel)gSel.value=(g==="10"||g==="11"||g==="12")?g:"12";
  onFastBankGradeChangeV98();
  _fastImportParsedQsV98=[];
  document.getElementById("v98-fb-preview").innerHTML="";
  document.getElementById("v98-fb-status").textContent="";
  document.getElementById("v98-fb-commit-btn")?.classList.add("hidden");
  m.classList.remove("hidden");
}

function onFastBankGradeChangeV98(){
  const g=(document.getElementById("v98-fb-grade")&&document.getElementById("v98-fb-grade").value)||"12";
  const chSel=document.getElementById("v98-fb-ch");
  const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
  if(chSel)chSel.innerHTML=chs.map(function(c){return "<option value='"+escV98(c.id)+"'>"+escV98(c.title)+"</option>";}).join("");
  onFastBankChapterChangeV98();
}

function onFastBankChapterChangeV98(){
  const g=(document.getElementById("v98-fb-grade")&&document.getElementById("v98-fb-grade").value)||"12";
  const chId=(document.getElementById("v98-fb-ch")&&document.getElementById("v98-fb-ch").value)||"";
  const lsSel=document.getElementById("v98-fb-ls");
  const chObj=((global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[]).find(function(c){return c.id===chId;});
  const lss=(chObj&&chObj.lessons)||[];
  if(lsSel)lsSel.innerHTML=lss.map(function(l){return "<option value='"+escV98(l.id)+"'>"+escV98(l.title)+"</option>";}).join("");
}

async function handleFastBankFileV98(ev){
  const f=ev&&ev.target&&ev.target.files&&ev.target.files[0];
  if(!f)return;
  const st=document.getElementById("v98-fb-status");
  if(st){st.style.color="#0369a1";st.textContent="⏳ Đang đọc & rã file "+f.name+"...";}
  try{
    let text="";
    if(/\.docx$/i.test(f.name)){
      text=await extractTextFromDocxFileV98(f);
    }else{
      text=await f.text();
    }
    const ta=document.getElementById("v98-fb-text");
    if(ta)ta.value=text;
    parseFastBankInputV98();
  }catch(err){
    if(st){st.style.color="#dc2626";st.textContent="❌ Lỗi đọc file: "+err.message;}
  }
}

function parseFastBankInputV98(){
  const raw=(document.getElementById("v98-fb-text")&&document.getElementById("v98-fb-text").value||"").trim();
  const st=document.getElementById("v98-fb-status");
  const prev=document.getElementById("v98-fb-preview");
  const btn=document.getElementById("v98-fb-commit-btn");
  if(!raw){
    if(st){st.style.color="#dc2626";st.textContent="⚠️ Hãy chọn file .docx/.tex hoặc dán nội dung câu hỏi vào ô trên.";}
    return;
  }
  const meta={
    grade:(document.getElementById("v98-fb-grade")&&document.getElementById("v98-fb-grade").value)||"12",
    chapterId:(document.getElementById("v98-fb-ch")&&document.getElementById("v98-fb-ch").value)||"",
    lessonId:(document.getElementById("v98-fb-ls")&&document.getElementById("v98-fb-ls").value)||""
  };
  const parsed=parsePlainWordTextFastV98(raw,meta);
  _fastImportParsedQsV98=parsed;
  if(!parsed.length){
    if(st){st.style.color="#dc2626";st.textContent="❌ Chưa tách được câu nào. Thầy/cô hãy tải File Mẫu Word/LaTeX phía trên để xem đúng cấu trúc chuẩn!";}
    if(btn)btn.classList.add("hidden");
    if(prev)prev.innerHTML="";
    return;
  }
  const kb=(JSON.stringify(parsed).length/1024).toFixed(1);
  const mcqC=parsed.filter(function(x){return x.type==="mcq";}).length;
  const tfC=parsed.filter(function(x){return x.type==="tf";}).length;
  const shC=parsed.filter(function(x){return x.type==="short";}).length;
  if(st){st.style.color="#059669";st.textContent="✅ Đã rã siêu nhẹ "+parsed.length+" câu ("+mcqC+" TN · "+tfC+" ĐS · "+shC+" TLN) — chỉ "+kb+" KB!";}
  if(btn)btn.classList.remove("hidden");
  if(prev){
    prev.innerHTML=parsed.map(function(q,i){
      return "<div style='padding:7px 10px;border:1px solid #cbd5e1;border-radius:7px;margin-bottom:5px;background:#fff;font-size:0.83rem;'>"
        +"<b>Câu "+(i+1)+" ["+q.type.toUpperCase()+" · "+q.level+"]</b>: "+escV98(q.q.slice(0,150))+(q.q.length>150?"...":"")
      +"</div>";
    }).join("");
  }
}

function commitFastBankImportV98(){
  if(!_fastImportParsedQsV98.length)return;
  const oid=(typeof global.otapGetCurrentUserOwnerId==="function")?global.otapGetCurrentUserOwnerId():"";
  const ready=_fastImportParsedQsV98.map(function(q){
    const cp=Object.assign({},q,{
      _lockedLesson:true,
      _lockedLevel:true,
      _ownerId:oid,
      _bankEditedTs:Date.now(),
      _rawSource:{q:q.q,options:q.options?q.options.slice():undefined,statements:q.statements?q.statements.map(function(s){return Object.assign({},s);}):undefined,answer:q.answer,solution:q.solution||""}
    });
    if(typeof global.applyMathTypeConversionToQuestion==="function"){
      try{return global.applyMathTypeConversionToQuestion(cp,false);}catch(_){}
    }
    return cp;
  });
  if(typeof global.REGISTER_QUESTIONS==="function"){
    global.REGISTER_QUESTIONS(ready,{overrideExisting:true});
  }else if(Array.isArray(global.ALL_QUESTIONS)){
    ready.forEach(function(q){global.ALL_QUESTIONS.push(q);});
  }
  try{
    const saved=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
    const merged=saved.concat(ready);
    if(typeof global.otapWriteJson==="function")global.otapWriteJson("CUSTOM_WORD_QUESTIONS",merged);
  }catch(_){}
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
  if(typeof global.renderMatrixBuilderTable==="function"){
    const mb=document.getElementById("view-matrix-builder");
    if(mb&&!mb.classList.contains("hidden"))global.renderMatrixBuilderTable();
  }
  document.getElementById("v98-fast-bank-modal")?.classList.add("hidden");
  alert("✅ Đã nạp thành công +"+ready.length+" câu hỏi siêu nhẹ vào Ngân hàng (đã sẵn sàng dùng ngay cho Ma trận & Tháp 10 Tầng)!\n💡 Mẹo: Bấm '☁️ Đẩy nhanh lên GitHub' nếu muốn đẩy ngay lên máy chủ cho mọi máy khác.");
}

function quickCreateRoomForExamV100(examId){
  if(!examId)return;
  const all=(typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[]);
  const ex=all.find(function(e){return e&&e.id===examId;});
  if(typeof global.openExamRoomModal!=="function"){
    alert("Chức năng Phòng thi chưa sẵn sàng.");
    return;
  }
  global._v100KeepRoomCat=false;
  global.openExamRoomModal();
  setTimeout(function(){
    const gSel=document.getElementById("erm-pick-grade");
    if(gSel&&ex&&ex.grade)gSel.value=String(ex.grade);
    const catSel=document.getElementById("erm-pick-cat");
    if(catSel)catSel.value="ALL";
    global._ermMultiExamIds=[examId];
    if(typeof global.onErmCascadeLevelChange==="function")global.onErmCascadeLevelChange();
    if(typeof global.otapSelectVisualErmExam==="function")global.otapSelectVisualErmExam(examId);
    if(typeof global.renderErmMultiExamChips==="function")global.renderErmMultiExamChips();
    const modal=document.getElementById("exam-room-modal");
    if(modal)modal.style.zIndex="1850";
  },60);
}

async function fastPushBankToGitHubV100(){
  if(!global.OTAP_V60||typeof global.OTAP_V60.setAdminShareState!=="function"){
    await ensureStaffBundleLoadedV98();
  }
  if(global.OTAP_V60&&typeof global.OTAP_V60.setAdminShareState==="function"){
    return global.OTAP_V60.setAdminShareState(true);
  }
  if(typeof global.openSyncCenterModal==="function"){
    global.openSyncCenterModal();
  }else{
    alert("Vui lòng vào mục Quản trị để đồng bộ GitHub.");
  }
}

function mountFastBankButtonsV98(){
  if(!isStaffV98())return;
  const bar=document.getElementById("staff-topbar-actions");
  if(bar&&!document.getElementById("v98-top-fast-bank-btn")){
    const btn=document.createElement("button");
    btn.id="v98-top-fast-bank-btn";
    btn.type="button";
    btn.className="btn btn-sm";
    btn.style.cssText="background:#0f766e;color:#fff;font-weight:800;";
    btn.textContent="⚡ Nạp nhanh NH";
    btn.title="Nạp nhanh câu hỏi Word (.docx) / LaTeX (.tex) vào Ngân hàng 1 chạm + Tải file mẫu";
    btn.onclick=function(){openFastBankImportModalV98(global.selectedFolderGrade||"12");};
    const matBtn=document.getElementById("btn-top-matrix");
    if(matBtn&&matBtn.parentNode===bar)bar.insertBefore(btn,matBtn);
    else bar.prepend(btn);
  }
  const topBtn=document.getElementById("v98-top-fast-bank-btn");
  if(topBtn)topBtn.classList.remove("hidden");
  compactStaffTopbarV101();
}

function compactStaffTopbarV101(){
  if(!isStaffV98())return;
  const bar=document.getElementById("staff-topbar-actions");
  if(!bar)return;
  // Gom các nút phụ (Giao việc AI, Điều hành, Nhóm HS, Thống kê, Bộ nhớ) vào 1 menu gọn "🧰 Tiện ích & AI ▾"
  const secondaryTargets=[];
  Array.from(bar.children).forEach(function(el){
    if(!el||el.tagName!=="BUTTON")return;
    if(el.id==="v101-more-menu-wrap"||el.id==="v101-more-menu-btn")return;
    const txt=(el.textContent||"").trim();
    if(/Giao việc AI|Điều hành|Nhóm HS|Thống kê|Bộ nhớ/i.test(txt)){
      secondaryTargets.push(el);
    }
  });
  if(secondaryTargets.length<2)return;

  let wrap=document.getElementById("v101-more-menu-wrap");
  if(!wrap){
    wrap=document.createElement("div");
    wrap.id="v101-more-menu-wrap";
    wrap.style.cssText="position:relative;display:inline-flex;align-items:center;";
    wrap.innerHTML=
      "<button type='button' id='v101-more-menu-btn' class='btn btn-sm' style='background:#1e293b;color:#fff;font-weight:800;'>🧰 Tiện ích &amp; AI ▾</button>"
      +"<div id='v101-more-menu-drop' class='hidden'></div>";
    const adminBtn=document.getElementById("btn-top-admin");
    if(adminBtn&&adminBtn.parentNode===bar)bar.insertBefore(wrap,adminBtn);
    else bar.appendChild(wrap);

    const toggleBtn=wrap.querySelector("#v101-more-menu-btn");
    const drop=wrap.querySelector("#v101-more-menu-drop");
    toggleBtn.onclick=function(ev){
      ev.stopPropagation();
      drop.classList.toggle("hidden");
    };
    if(!global._v101MoreMenuDocClick){
      global._v101MoreMenuDocClick=true;
      document.addEventListener("click",function(){
        const d=document.getElementById("v101-more-menu-drop");
        if(d)d.classList.add("hidden");
      });
    }
  }
  const drop=wrap.querySelector("#v101-more-menu-drop");
  secondaryTargets.forEach(function(origBtn){
    origBtn.style.display="none";
    const key=(origBtn.id||origBtn.textContent||"").trim();
    if(drop.querySelector("[data-v101-proxy='"+key.replace(/'/g,"")+"']"))return;
    const item=document.createElement("button");
    item.type="button";
    item.setAttribute("data-v101-proxy",key.replace(/'/g,""));
    item.textContent=(origBtn.textContent||"").trim();
    item.onclick=function(ev){
      ev.stopPropagation();
      drop.classList.add("hidden");
      origBtn.click();
    };
    drop.appendChild(item);
  });
}

function bootV98(){
  installPerformanceOptimizationsV98();
  if(isStaffV98()){
    ensureStaffBundleLoadedV98().then(function(){
      mountFastBankButtonsV98();
      cleanupRedundantButtonsV98();
      setTimeout(compactStaffTopbarV101,450);
    });
  }else{
    cleanupRedundantButtonsV98();
  }
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",bootV98);
}else{
  bootV98();
}

global.OTAP_V98={
  version:"106.0-delete-visual-and-bbt-batch-fix",
  ensureStaffBundleLoaded:ensureStaffBundleLoadedV98,
  getBankInventoryByGrade:getBankInventoryByGradeV98,
  autoFillMatrixFromBank:autoFillMatrixFromBankV98,
  drawAndPreviewFromBankNow:drawAndPreviewFromBankNowV98,
  swapDrawnBankQuestion:swapDrawnBankQuestionV98,
  removeDrawnBankQuestion:removeDrawnBankQuestionV98,
  saveDrawnBankExamNow:saveDrawnBankExamNowV98,
  runDrawnBankExamPreview:runDrawnBankExamPreviewV98,
  openFastBankImportModal:openFastBankImportModalV98,
  onFastBankGradeChange:onFastBankGradeChangeV98,
  onFastBankChapterChange:onFastBankChapterChangeV98,
  handleFastBankFile:handleFastBankFileV98,
  parseFastBankInput:parseFastBankInputV98,
  commitFastBankImport:commitFastBankImportV98,
  downloadTemplate:downloadTemplateFileV98,
  parseExTestLatexFast:parseExTestLatexFastV98,
  parsePlainWordTextFast:parsePlainWordTextFastV98,
  extractTextFromDocxFile:extractTextFromDocxFileV98,
  quickCreateRoomForExam:quickCreateRoomForExamV100,
  fastPushBankToGitHub:fastPushBankToGitHubV100
};
})(window);;
/* === MODULE: v107_teacher_gmail_login_bug_topbar_and_nav_guard.js === */
(function(global){
"use strict";

function readGovAccountsV107(){
  try{
    if(global.OTAP_GOV_V40&&typeof global.OTAP_GOV_V40.loadGovState==="function"){
      const st=global.OTAP_GOV_V40.loadGovState();
      if(st&&Array.isArray(st.accounts))return st.accounts;
    }
  }catch(_){}
  try{
    const raw=JSON.parse(localStorage.getItem("OTAP_GOVERNANCE_V40")||"null");
    if(raw&&Array.isArray(raw.accounts))return raw.accounts;
  }catch(_){}
  return [];
}

function findMatchedTeacherAccountV107(query){
  const q=String(query||"").trim().toLowerCase();
  if(!q)return null;
  const accs=readGovAccountsV107().filter(function(a){return a&&a.role==="teacher";});
  let hit=accs.find(function(a){return String(a.email||"").trim().toLowerCase()===q;});
  if(hit)return hit;
  hit=accs.find(function(a){return String(a.fullName||"").trim().toLowerCase()===q;});
  if(hit)return hit;
  if(q.indexOf("@")===-1){
    hit=accs.find(function(a){return String(a.email||"").trim().toLowerCase().split("@")[0]===q;});
  }
  return hit||null;
}

function updateTeacherLoginHintV107(){
  const hintEl=document.getElementById("teacher-gmail-match-hint");
  const inp=document.getElementById("teacher-name-input");
  if(!hintEl||!inp)return;
  const q=String(inp.value||"").trim();
  if(!q){hintEl.classList.add("hidden");hintEl.innerHTML="";return;}
  const acc=findMatchedTeacherAccountV107(q);
  if(!acc){hintEl.classList.add("hidden");hintEl.innerHTML="";return;}
  hintEl.classList.remove("hidden");
  const safeName=String(acc.fullName||"").replace(/</g,"&lt;");
  const safeEmail=String(acc.email||"").replace(/</g,"&lt;");
  if(acc.status==="locked"){
    hintEl.style.background="#fef2f2";hintEl.style.borderColor="#fca5a5";hintEl.style.color="#991b1b";
    hintEl.innerHTML="🔒 Tài khoản <b>"+safeName+"</b> ("+safeEmail+") đang bị Admin khóa.";
  }else if(acc.status==="need_info"){
    hintEl.style.background="#f5f3ff";hintEl.style.borderColor="#c4b5fd";hintEl.style.color="#5b21b6";
    hintEl.innerHTML="📝 Admin yêu cầu bổ sung cho <b>"+safeEmail+"</b>. Hãy bấm <b>🔑 Đăng nhập Gmail đã ĐK</b> để cập nhật.";
  }else if(acc.status==="pending"){
    hintEl.style.background="#fffbeb";hintEl.style.borderColor="#fcd34d";hintEl.style.color="#92400e";
    hintEl.innerHTML="⏳ Gmail <b>"+safeEmail+"</b> đang chờ Admin duyệt (hoặc nhập mật khẩu GV để vào).";
  }else{
    hintEl.style.background="#f0fdf4";hintEl.style.borderColor="#86efac";hintEl.style.color="#166534";
    hintEl.innerHTML="✅ Khớp Gmail đã đăng ký: <b>"+safeName+"</b> ("+safeEmail+") — có thể đăng nhập trực tiếp tại đây.";
  }
}

function installTeacherLoginBridgeV107(){
  if(typeof global.enterStaffPortal!=="function"||global.enterStaffPortal._v107Wrapped)return;
  const origEnter=global.enterStaffPortal;
  const wrappedEnter=function(role){
    if(role!=="teacher")return origEnter.apply(this,arguments);
    const nameInp=document.getElementById("teacher-name-input");
    const passInp=document.getElementById("teacher-pass-input");
    const rawName=String((nameInp&&nameInp.value)||"").trim();
    const rawPass=String((passInp&&passInp.value)||"").trim();
    const matchedAcc=findMatchedTeacherAccountV107(rawName);

    if(matchedAcc){
      if(matchedAcc.status==="locked"){
        if(typeof global.showLoginInlineMessage==="function"){
          global.showLoginInlineMessage("🔒 Tài khoản Gmail "+matchedAcc.email+" đã bị Admin khóa.",false);
        }
        return;
      }
      if(matchedAcc.status==="need_info"){
        if(typeof global.showLoginInlineMessage==="function"){
          global.showLoginInlineMessage("📝 Admin yêu cầu bổ sung thông tin cho "+matchedAcc.email+". Vui lòng bấm '🔑 Đăng nhập Gmail đã ĐK' để cập nhật.",false);
        }
        return;
      }
    }

    const hasStdPw=(typeof global.isValidTeacherPassword==="function")?global.isValidTeacherPassword(rawPass):false;
    const isApprovedGmailLogin=Boolean(matchedAcc&&matchedAcc.status==="approved"&&(!rawPass||hasStdPw));

    if(isApprovedGmailLogin&&!hasStdPw){
      const displayName=matchedAcc.fullName||rawName||matchedAcc.email;
      global.currentUser={name:displayName,cls:matchedAcc.cls||"Tổ Toán",grade:"10",role:"teacher",email:matchedAcc.email};
      const lbl=document.getElementById("portal-user-label");
      if(lbl)lbl.innerText=displayName+" ("+matchedAcc.email+")";
      if(typeof global.showLoginInlineMessage==="function")global.showLoginInlineMessage("",true);
      if(typeof global.applyRolePermissions==="function")global.applyRolePermissions();
      const ls=document.getElementById("login-screen");if(ls)ls.classList.add("hidden");
      const ps=document.getElementById("portal-screen");if(ps)ps.classList.remove("hidden");
      if(typeof global.showRootFolders==="function")global.showRootFolders();
      window.scrollTo(0,0);
      return;
    }

    const res=origEnter.apply(this,arguments);
    if(global.currentUser&&global.currentUser.role==="teacher"&&matchedAcc&&!global.currentUser.email){
      global.currentUser.email=matchedAcc.email;
      const lbl=document.getElementById("portal-user-label");
      if(lbl&&lbl.innerText.indexOf(matchedAcc.email)===-1){
        lbl.innerText=(matchedAcc.fullName||global.currentUser.name)+" ("+matchedAcc.email+")";
      }
    }

    const msgBox=document.getElementById("login-inline-msg");
    if(msgBox&&!msgBox.classList.contains("hidden")&&/sai tên tài khoản|mật khẩu/i.test(msgBox.textContent||"")){
      if(matchedAcc&&matchedAcc.status==="pending"){
        msgBox.textContent="⏳ Gmail "+matchedAcc.email+" đang chờ Admin duyệt. Vui lòng bấm '🔑 Đăng nhập Gmail đã ĐK' hoặc liên hệ Admin.";
      }else if(rawName.indexOf("@")!==-1){
        msgBox.textContent="⚠️ Chưa khớp Gmail/mật khẩu giáo viên. Nếu đã đăng ký Gmail, hãy bấm '🔑 Đăng nhập Gmail đã ĐK' để tránh nhầm.";
      }
    }
    return res;
  };
  wrappedEnter._v107Wrapped=true;
  global.enterStaffPortal=wrappedEnter;
}

function ensureAdminBugReviewButtonsV107(){
  const role=(global.currentUser&&global.currentUser.role)||"";
  const isStaff=(role==="admin"||role==="teacher");
  const openCnt=(global.OTAP_V94&&typeof global.OTAP_V94.readBugReports==="function")
    ?global.OTAP_V94.readBugReports().filter(function(r){return r&&r.status==="OPEN";}).length:0;

  const bar=document.getElementById("staff-topbar-actions");
  if(bar){
    let topBtn=document.getElementById("v95-top-bug-btn");
    if(!topBtn){
      topBtn=document.createElement("button");
      topBtn.id="v95-top-bug-btn";
      topBtn.type="button";
      topBtn.className="btn btn-outline btn-sm";
      topBtn.style.cssText="border-color:#dc2626;color:#b91c1c;background:#fef2f2;font-weight:800;";
      topBtn.onclick=function(){
        if(global.OTAP_V94&&typeof global.OTAP_V94.openBugInboxModal==="function"){
          global.OTAP_V94.openBugInboxModal();
        }
      };
      const admBtn=document.getElementById("btn-top-admin");
      if(admBtn&&admBtn.parentNode===bar)bar.insertBefore(topBtn,admBtn);
      else bar.appendChild(topBtn);
    }
    topBtn.textContent="🚩 Báo lỗi HS/GV ("+openCnt+")";
    topBtn.title="Mở hộp thư rà soát lỗi HS/GV báo — xem số lỗi, dán nhãn và sửa đề trực tiếp";
    topBtn.classList.toggle("hidden",!isStaff);
  }

  const admView=document.getElementById("view-admin-panel");
  if(admView&&role==="admin"&&!document.getElementById("v107-adm-bug-bar")){
    const barCard=document.createElement("div");
    barCard.id="v107-adm-bug-bar";
    barCard.className="card";
    barCard.style.cssText="padding:12px 16px;border:1.5px solid #fca5a5;background:#fef2f2;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;";
    barCard.innerHTML=
      "<div><b style='color:#991b1b;font-size:0.95rem;'>🚩 TRUNG TÂM RÀ SOÁT BÁO LỖI HS / GV</b>"
      +"<div style='font-size:0.8rem;color:#7f1d1d;'>Xem ngay số câu bị báo lỗi, dán lại nhãn Khối/Chương/Bài/Mức độ hoặc bấm Sửa đề trực tiếp.</div></div>"
      +"<div style='display:flex;gap:8px;flex-wrap:wrap;'>"
      +"<button type='button' id='v107-adm-bug-btn' class='btn btn-danger btn-sm' style='font-weight:800;' onclick='window.OTAP_V94&&window.OTAP_V94.openBugInboxModal()'>🚩 Rà soát Báo lỗi HS/GV ("+openCnt+" chưa xử lý)</button>"
      +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#0f766e;color:#0f766e;font-weight:700;' onclick='window.OTAP_V84&&window.OTAP_V84.openAuditModal(\"t11_deriv\")'>📐 Rà soát Đạo hàm K11 → C9</button>"
      +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#dc2626;color:#b91c1c;background:#fff;font-weight:800;' onclick='window.OTAP_V107&&window.OTAP_V107.openY2AuditorV108()'>📊 Rà soát y'' &amp; Max–Min (GDPT 2018)</button>"
      +"<button type='button' class='btn btn-sm' style='background:linear-gradient(135deg,#059669,#0284c7);color:#fff;font-weight:800;' onclick='window.OTAP_V107&&window.OTAP_V107.openMasteryAutoFillV108()'>🤖 AI Tự soạn bù đủ Tháp 10 Tầng</button>"
      +"<button type='button' class='btn btn-sm' style='background:#0d9488;color:#fff;font-weight:800;' onclick='window.OTAP_V107&&window.OTAP_V107.openSchoolExamsBatchImporterV111()'>🏫 Nạp Đề các trường (10/11/12)</button>"
      +"</div>";
    const firstCard=admView.querySelector(".card");
    if(firstCard&&firstCard.parentNode)firstCard.parentNode.insertBefore(barCard,firstCard);
    else admView.appendChild(barCard);
  }
  const admBtn2=document.getElementById("v107-adm-bug-btn");
  if(admBtn2)admBtn2.textContent="🚩 Rà soát Báo lỗi HS/GV ("+openCnt+" chưa xử lý)";
}

function installV107CoreHooks(){
  installTeacherLoginBridgeV107();
  if(typeof global.switchSubTab==="function"&&!global.switchSubTab._v107Wrapped){
    const origSw=global.switchSubTab;
    const wrapSw=function(tabName,skipPush){
      if(!skipPush&&global._otapCurrentSubTab&&global._otapCurrentSubTab!==tabName&&typeof global.otapPushNavSnapshot==="function"){
        global.otapPushNavSnapshot();
      }
      return origSw.apply(this,arguments);
    };
    wrapSw._v107Wrapped=true;
    global.switchSubTab=wrapSw;
  }
  if(typeof global.applyRolePermissions==="function"&&!global.applyRolePermissions._v107Wrapped){
    const origApply=global.applyRolePermissions;
    const wrapApply=function(){
      const r=origApply.apply(this,arguments);
      setTimeout(ensureAdminBugReviewButtonsV107,80);
      return r;
    };
    wrapApply._v107Wrapped=true;
    global.applyRolePermissions=wrapApply;
  }
  if(typeof global.openAdminManagementView==="function"&&!global.openAdminManagementView._v107Wrapped){
    const origAdm=global.openAdminManagementView;
    const wrapAdm=function(){
      const r=origAdm.apply(this,arguments);
      setTimeout(ensureAdminBugReviewButtonsV107,80);
      return r;
    };
    wrapAdm._v107Wrapped=true;
    global.openAdminManagementView=wrapAdm;
  }
  if(typeof global.saveEditedQuestionInBank==="function"&&!global.saveEditedQuestionInBank._v107BugRefresh){
    const origSave=global.saveEditedQuestionInBank;
    const wrapSave=function(){
      const ctx=global._editingQuestionContext;
      const r=origSave.apply(this,arguments);
      if(ctx&&ctx.source==="bug_inbox"&&ctx.reportId&&global.OTAP_V94&&typeof global.OTAP_V94.setBugStatus==="function"){
        setTimeout(function(){
          try{
            global.OTAP_V94.setBugStatus(ctx.reportId,"FIXED");
            ensureAdminBugReviewButtonsV107();
          }catch(_){}
        },120);
      }
      return r;
    };
    wrapSave._v107BugRefresh=true;
    global.saveEditedQuestionInBank=wrapSave;
  }
}

function bootV107Core(){
  installV107CoreHooks();
  updateTeacherLoginHintV107();
  ensureAdminBugReviewButtonsV107();
  setTimeout(function(){
    installV107CoreHooks();
    updateTeacherLoginHintV107();
    ensureAdminBugReviewButtonsV107();
  },700);
}

if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bootV107Core);
else bootV107Core();

async function ensureStaffV108Ready(){
  if(!global.OTAP_V108){
    if(global.OTAP_V98&&typeof global.OTAP_V98.ensureStaffBundle==="function"){
      await global.OTAP_V98.ensureStaffBundle();
    }else if(typeof ensureStaffBundleLoadedV98==="function"){
      await ensureStaffBundleLoadedV98();
    }
  }
  return Boolean(global.OTAP_V108);
}

async function openMasteryAutoFillV108Launcher(presetGrades){
  const u=global.currentUser||{};
  if(u.role!=="admin"&&u.role!=="teacher"){alert("Chức năng này dành cho Admin và Giáo viên.");return;}
  if(await ensureStaffV108Ready()&&typeof global.OTAP_V108.openModal==="function"){
    global.OTAP_V108.openModal(presetGrades);
  }else{
    alert("⏳ Đang nạp mô-đun V108, thầy vui lòng thử lại sau 2 giây.");
  }
}

const GDPT2018_ACCEPTED_KEY_V109="OTAP_V109_GDPT2018_ACCEPTED_IDS";

function readGdpt2018AcceptedMapV109(){
  try{
    const obj=JSON.parse(localStorage.getItem(GDPT2018_ACCEPTED_KEY_V109)||"{}");
    return (obj&&typeof obj==="object"&&!Array.isArray(obj))?obj:{};
  }catch(_){return {};}
}

function isQuestionGdpt2018AcceptedV109(qOrId){
  const id=typeof qOrId==="string"?qOrId:(qOrId&&qOrId.id);
  if(qOrId&&typeof qOrId==="object"){
    if(qOrId._gdpt2018Approved||qOrId._teacherCertified||qOrId._teacherOverride)return true;
    if(global.OTAP_V94&&typeof global.OTAP_V94.isQuestionCertified==="function"&&global.OTAP_V94.isQuestionCertified(qOrId))return true;
  }
  if(!id)return false;
  const map=readGdpt2018AcceptedMapV109();
  return Boolean(map[String(id)]);
}

function markQuestionGdpt2018AcceptedV109(qId,reason){
  const id=String(qId||"").trim();
  if(!id)return;
  const map=readGdpt2018AcceptedMapV109();
  map[id]={ts:Date.now(),reason:String(reason||"GV xác nhận đạt chuẩn GDPT 2018")};
  try{localStorage.setItem(GDPT2018_ACCEPTED_KEY_V109,JSON.stringify(map));}catch(_){}
  try{
    if(Array.isArray(global.ALL_QUESTIONS)){
      global.ALL_QUESTIONS.forEach(function(q){
        if(q&&String(q.id)===id){q._gdpt2018Approved=true;q._teacherCertified=true;}
      });
    }
    if(global.OTAP_V94&&typeof global.OTAP_V94.setQuestionCertified==="function"){
      global.OTAP_V94.setQuestionCertified(id,true,reason||"GV xác nhận chuẩn GDPT 2018");
    }
  }catch(_){}
  setTimeout(function(){
    try{
      const ym=document.getElementById("v108-y2-modal");
      if(ym&&!ym.classList.contains("hidden")&&global.OTAP_V108&&typeof global.OTAP_V108.renderY2Body==="function"){
        global.OTAP_V108.renderY2Body();
      }
      const mm=document.getElementById("v95-mastery-auditor-modal");
      if(mm&&!mm.classList.contains("hidden")&&global.OTAP_V95&&typeof global.OTAP_V95.renderAuditorBody==="function"){
        global.OTAP_V95.renderAuditorBody();
      }
    }catch(_){}
  },80);
}

function handleGlobalEscKeyV109(e){
  if(!e||e.key!=="Escape"||e.isComposing)return;
  const role=(global.currentUser&&global.currentUser.role)||"";
  // Không tự đóng màn hình đang làm bài thi khi bấm nhầm Esc
  const examScr=document.getElementById("exam-screen");
  if(examScr&&!examScr.classList.contains("hidden"))return;

  // 1. Ưu tiên đóng đúng 1 modal/popup đang nằm trên cùng (z-index cao nhất)
  const visibleModals=Array.from(document.querySelectorAll(".modal-backdrop:not(.hidden)")).filter(function(m){
    const cs=global.getComputedStyle?global.getComputedStyle(m):null;
    return !cs||(cs.display!=="none"&&cs.visibility!=="hidden");
  });
  if(visibleModals.length>0){
    visibleModals.sort(function(a,b){
      const za=parseInt((global.getComputedStyle&&global.getComputedStyle(a).zIndex)||a.style.zIndex||"1000",10)||1000;
      const zb=parseInt((global.getComputedStyle&&global.getComputedStyle(b).zIndex)||b.style.zIndex||"1000",10)||1000;
      return za-zb;
    });
    const topM=visibleModals[visibleModals.length-1];
    e.preventDefault();
    if(topM.id==="v108-autofill-modal"&&global.OTAP_V108&&typeof global.OTAP_V108.closeModal==="function"){
      global.OTAP_V108.closeModal();return;
    }
    if(topM.id==="preview-question-modal"&&typeof global.closePreviewQuestionModal==="function"){
      global.closePreviewQuestionModal();return;
    }
    if(topM.id==="edit-question-modal"&&typeof global.closeEditQuestionModal==="function"){
      global.closeEditQuestionModal();return;
    }
    const closeBtn=topM.querySelector("button[onclick*='close'], button[onclick*=\"classList.add('hidden')\"]");
    if(closeBtn&&typeof closeBtn.click==="function"){closeBtn.click();return;}
    topM.classList.add("hidden");
    return;
  }

  // 2. Nếu không có modal nào mở → đóng tab / màn hình hiện hành và trở về màn hình liền kề trước đó!
  if(role==="admin"||role==="teacher"||role==="student"){
    const rootView=document.getElementById("view-root-folders");
    const loginScr=document.getElementById("login-screen");
    if(loginScr&&!loginScr.classList.contains("hidden"))return;
    if(rootView&&!rootView.classList.contains("hidden"))return;
    if(typeof global.goBackPreviousFolder==="function"){
      e.preventDefault();
      global.goBackPreviousFolder();
    }
  }
}

if(!global._v109EscBound){
  global._v109EscBound=true;
  document.addEventListener("keydown",handleGlobalEscKeyV109);
}

async function openY2AuditorV108Launcher(initialTab){
  const u=global.currentUser||{};
  if(u.role!=="admin"&&u.role!=="teacher"){alert("Chức năng này dành cho Admin và Giáo viên.");return;}
  if(await ensureStaffV108Ready()&&typeof global.OTAP_V108.openY2Modal==="function"){
    global.OTAP_V108.openY2Modal(initialTab||"y2");
  }else{
    alert("⏳ Đang nạp mô-đun rà soát chuẩn lời giải GDPT 2018, thầy vui lòng thử lại sau 2 giây.");
  }
}

async function deleteVisualDirectV108Launcher(qId,kind){
  await ensureStaffV108Ready();
  if(global.OTAP_V70&&typeof global.OTAP_V70.deleteQuestionVisualDirect==="function"){
    global.OTAP_V70.deleteQuestionVisualDirect(qId,kind);
  }
}

global.OTAP_V107={
  version:"109.0-esc-close-gdpt2018-y2-and-maxmin-bbt",
  findMatchedTeacherAccount:findMatchedTeacherAccountV107,
  updateTeacherLoginHint:updateTeacherLoginHintV107,
  ensureAdminBugReviewButtons:ensureAdminBugReviewButtonsV107,
  openMasteryAutoFillV108:openMasteryAutoFillV108Launcher,
  openY2AuditorV108:openY2AuditorV108Launcher,
  deleteVisualDirectV108:deleteVisualDirectV108Launcher,
  isQuestionGdpt2018Accepted:isQuestionGdpt2018AcceptedV109,
  markQuestionGdpt2018Accepted:markQuestionGdpt2018AcceptedV109,
  handleGlobalEscKey:handleGlobalEscKeyV109,
  openSchoolExamsBatchImporterV111:async function(defaultGrade){
    const u=global.currentUser||{};
    if(u.role!=="admin"&&u.role!=="teacher"){alert("Chức năng này dành cho Admin và Giáo viên.");return;}
    await ensureStaffV108Ready();
    if(global.OTAP_V111&&typeof global.OTAP_V111.openModal==="function"){
      global.OTAP_V111.openModal(defaultGrade||global.selectedFolderGrade||"12");
    }else{
      alert("⏳ Đang nạp mô-đun Nạp Đề các trường (V111), thầy vui lòng thử lại sau 2 giây.");
    }
  }
};
})(window);

/* === MODULE: v117_core_quarantine_and_mastery_tracker.js === */
(function(global){
"use strict";

const V117_MASTERY_LOG_KEY = "OTAP_MASTERY_PROGRESS_LOG_V117";
const V117_BOILERPLATE_RE = /đối\s+chiếu\s+bốn\s+phương\s+án|xét\s+mệnh\s+đề\s+theo\s+giả\s+thiết\s+đề\s+bài,\s*khẳng\s+định\s+này|thực\s+hiện\s+tính\s+toán\s+theo\s+dữ\s+kiện\s+đề\s+bài.*ta\s+được\s+đáp\s+số|vận\s+dụng\s+kiến\s+thức\s+trọng\s+tâm\s+toán\s+\d+|trình\s+bày\s+đầy\s+đủ\s+các\s+bước\s+lập\s+luận,\s*tính\s+toán\s+chính\s+xác|áp\s+dụng\s+quy\s+tắc\s+làm\s+tròn\s+số\s+gần\s+đúng\s+và\s+các\s+số\s+đặc\s+trưng|áp\s+dụng\s+định\s+nghĩa\s+mệnh\s+đề\s+toán\s+học\s+và\s+quy\s+tắc\s+lập\s+mệnh\s+đề\s+phủ\s+định|áp\s+dụng\s+giá\s+trị\s+lượng\s+giác\s+của\s+góc\s+từ\s+0|biểu\s+diễn\s+các\s+tập\s+hợp\s+trên\s+trục\s+số\s+và\s+thực\s+hiện\s+các\s+phép\s+toán|thay\s+tọa\s+độ\s+điểm\s+vào\s+bất\s+phương\s+trình\s*\/\s*hệ\s+bất\s+phương\s+trình/i;
const V117_SELF_CONTRA_RE = /(?:khoan[\s,]|đợi\s+chút|xin\s+lỗi|xin\s+tính\s+lại|tính\s+lại\s+theo|chỉnh\s+lại\s+(?:số\s+liệu|phương\s+án|điểm|đề|hệ\s+số)|sửa\s+lại\s+(?:đáp\s+án|ý|điểm|đề)|đổi\s+ý\s+[a-d]|hãy\s+đổi\s+số\s+liệu|cho\s+khớp\s+phương\s+án|cho\s+hợp\s+lý\s+với|giả\s+thiết\s+chuẩn\s+hóa\s+cho\s+kết\s+quả|vô\s+lý\.\s*hãy|ta\s+điều\s+chỉnh|để\s+ra\s+số\s+đẹp)/i;

function readJsonCoreV117(k, fb){
  try{
    if(typeof global.otapReadJson === "function"){
      const v = global.otapReadJson(k, fb);
      if(v !== undefined && v !== null) return v;
    }
  }catch(_){}
  try{ const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; }catch(_){ return fb; }
}
function writeJsonCoreV117(k, v){
  try{
    if(typeof global.otapWriteJson === "function"){ global.otapWriteJson(k, v); return; }
  }catch(_){}
  try{ localStorage.setItem(k, JSON.stringify(v)); }catch(_){}
}

function getHiddenOrDeletedIdSetV117(){
  const s = new Set();
  try{
    const a1 = readJsonCoreV117("OTAP_DEDUP_HIDDEN_Q_IDS", []);
    if(Array.isArray(a1)) a1.forEach(function(id){ if(id) s.add(String(id)); });
    if(typeof global.getDeletedBankQuestionIdsSet === "function"){
      const d = global.getDeletedBankQuestionIdsSet();
      if(d && typeof d.forEach === "function") d.forEach(function(id){ if(id) s.add(String(id)); });
    }
  }catch(_){}
  return s;
}

function isQuestionQuarantinedV117(q){
  if(!q || typeof q !== "object") return true;
  if(q._v118Accepted === true) return false;
  if(q._quarantineNeedRewrite === true) return true;
  if(q.id && getHiddenOrDeletedIdSetV117().has(String(q.id))) return true;
  const sol = String((q._rawSource && q._rawSource.solution) || q.solution || "");
  if(V117_BOILERPLATE_RE.test(sol) || V117_SELF_CONTRA_RE.test(sol)) return true;
  return false;
}

function computePassedLevelsV117(st){
  const set = new Set();
  const maxLv = Math.max(0, Math.min(10, parseInt(st && st.maxLevelReached, 10) || 0));
  for(let i = 1; i <= maxLv; i++) set.add(i);
  if(Array.isArray(st && st.history)){
    st.history.forEach(function(h){
      if(h && h.passed && h.lv >= 1 && h.lv <= 10) set.add(Number(h.lv));
    });
  }
  return Array.from(set).sort(function(a, b){ return a - b; });
}

function getModeLabelCoreV117(modeKey){
  if(modeKey === "lesson") return "Theo Bài học";
  if(modeKey === "chapter") return "Theo Chương";
  if(modeKey === "hk1") return "Học kì 1 (3 phần)";
  if(modeKey === "hk2") return "Học kì 2 (3 phần)";
  if(modeKey === "tot_nghiep") return "Tốt nghiệp THPT (3 phần)";
  return String(modeKey || "Theo Chương");
}

function getTargetLabelCoreV117(grade, modeKey, targetId){
  if(modeKey === "hk1") return "Học kì 1 – Toán " + grade;
  if(modeKey === "hk2") return "Học kì 2 – Toán " + grade;
  if(modeKey === "tot_nghiep") return "Ôn thi TN THPT";
  if(!targetId || targetId === "ALL") return "Toàn Khối " + grade;
  try{
    const tree = global.CURRICULUM_TREE && global.CURRICULUM_TREE[String(grade)];
    if(tree && Array.isArray(tree.chapters)){
      for(let i = 0; i < tree.chapters.length; i++){
        const ch = tree.chapters[i];
        if(ch.id === targetId) return ch.title || ch.id;
        const ls = (ch.lessons || []).find(function(l){ return l && l.id === targetId; });
        if(ls) return ls.title || ls.id;
      }
    }
  }catch(_){}
  return String(targetId);
}

function syncCurrentMasteryProgressLogV117(){
  try{
    const u = global.currentUser || {};
    const who = String(u.email || u.accountCode || u.name || "guest").trim().toLowerCase().replace(/[^a-z0-9_@.-]/g,"_");
    const prefix = "OTAP_MASTERY_V81_" + who + "_";
    const log = readJsonCoreV117(V117_MASTERY_LOG_KEY, {});
    let dirty = false;

    for(let i = 0; i < localStorage.length; i++){
      const k = localStorage.key(i);
      if(!k || k.indexOf(prefix) !== 0) continue;
      let st = null;
      try{ st = JSON.parse(localStorage.getItem(k) || "null"); }catch(_){}
      if(!st || typeof st !== "object") continue;

      const passedLevels = computePassedLevelsV117(st);
      const enriched = Object.assign({}, st, {
        studentName: u.name || st.studentName || "Khách",
        studentClass: u.cls || st.studentClass || "",
        studentEmail: u.email || st.studentEmail || "",
        studentRole: u.role || st.studentRole || "student",
        passedLevels: passedLevels,
        modeLabel: getModeLabelCoreV117(st.modeKey),
        targetLabel: getTargetLabelCoreV117(st.grade, st.modeKey, st.targetId),
        updatedTs: Date.now()
      });
      try{ localStorage.setItem(k, JSON.stringify(enriched)); }catch(_){}

      log[k] = {
        key: k,
        studentName: enriched.studentName,
        studentClass: enriched.studentClass,
        studentEmail: enriched.studentEmail,
        studentRole: enriched.studentRole,
        grade: String(enriched.grade || "12"),
        modeKey: String(enriched.modeKey || "chapter"),
        modeLabel: enriched.modeLabel,
        targetId: String(enriched.targetId || "ALL"),
        targetLabel: enriched.targetLabel,
        maxLevelReached: Number(enriched.maxLevelReached || 0),
        currentLevel: Number(enriched.currentLevel || 1),
        passedLevels: passedLevels,
        totalPacks: Number(enriched.totalPacks || 0),
        totalCorrect: Number(enriched.totalCorrect || 0),
        totalAnswered: Number(enriched.totalAnswered || 0),
        remediatedCount: Number(enriched.remediatedCount || 0),
        updatedAt: enriched.updatedAt || new Date().toLocaleString("vi-VN"),
        updatedTs: enriched.updatedTs
      };
      dirty = true;
    }

    if(dirty) writeJsonCoreV117(V117_MASTERY_LOG_KEY, log);
  }catch(_){}
}

function pushMasteryLevelToSheetIfConfiguredV117(latestRec){
  try{
    const u = global.currentUser || {};
    if(!latestRec || u.role !== "student") return;
    const examTag = "[THÁP 10 TẦNG] K" + latestRec.grade + " • " + latestRec.modeLabel + " • " + latestRec.targetLabel;
    const detail = "LEVEL:" + latestRec.maxLevelReached + "/10|PASSED:" + (latestRec.passedLevels || []).join(",") + "|PACKS:" + latestRec.totalPacks + "|ACC:" + (latestRec.totalAnswered > 0 ? Math.round((latestRec.totalCorrect / latestRec.totalAnswered) * 100) : 0) + "%|REM:" + latestRec.remediatedCount;
    const rec = {
      time: latestRec.updatedAt || new Date().toLocaleString("vi-VN"),
      cls: u.cls || "",
      name: u.name || "",
      exam: examTag,
      score: Number(latestRec.maxLevelReached || 0).toFixed(2),
      correct: String(latestRec.totalCorrect || 0) + "/" + String(latestRec.totalAnswered || 0),
      violations: 0,
      status: "Đạt Level " + latestRec.maxLevelReached + "/10",
      note: detail
    };
    if(Array.isArray(global.examRecords)){
      const idx = global.examRecords.findIndex(function(r){ return r && r.cls === rec.cls && r.name === rec.name && r.exam === rec.exam; });
      if(idx >= 0) global.examRecords[idx] = rec;
      else global.examRecords.push(rec);
      if(typeof global.saveExamRecordsToStorage === "function") global.saveExamRecordsToStorage();
    }
    const url = global.siteConfig && global.siteConfig.sheetsUrl;
    if(url && /^https?:\/\//i.test(url)){
      fetch(url, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rec)
      }).catch(function(){});
    }
  }catch(_){}
}

function installV117CoreHooks(){
  if(global.OTAP_V95 && typeof global.OTAP_V95.isQuestionQuarantinedFromMastery === "function" && !global.OTAP_V95.isQuestionQuarantinedFromMastery._v117){
    const origQ = global.OTAP_V95.isQuestionQuarantinedFromMastery;
    const wrapQ = function(q){
      if(isQuestionQuarantinedV117(q)) return true;
      return origQ.apply(this, arguments);
    };
    wrapQ._v117 = true;
    global.OTAP_V95.isQuestionQuarantinedFromMastery = wrapQ;
  }

  if(typeof global.runExamFromMatrixObject === "function" && !global.runExamFromMatrixObject._v117){
    const origRun = global.runExamFromMatrixObject;
    const wrapRun = function(){
      if(Array.isArray(global.ALL_QUESTIONS)){
        const hidden = getHiddenOrDeletedIdSetV117();
        const origAll = global.ALL_QUESTIONS;
        const cleanAll = origAll.filter(function(q){ return q && !isQuestionQuarantinedV117(q) && !hidden.has(String(q.id || "")); });
        if(cleanAll.length > 0){
          global.ALL_QUESTIONS = cleanAll;
          try{ return origRun.apply(this, arguments); }
          finally{ global.ALL_QUESTIONS = origAll; }
        }
      }
      return origRun.apply(this, arguments);
    };
    wrapRun._v117 = true;
    global.runExamFromMatrixObject = wrapRun;
  }

  if(global.OTAP_V79 && typeof global.OTAP_V79.submitPack === "function" && !global.OTAP_V79.submitPack._v117){
    const origSub = global.OTAP_V79.submitPack;
    const wrapSub = function(){
      const r = origSub.apply(this, arguments);
      setTimeout(function(){
        syncCurrentMasteryProgressLogV117();
        try{
          const log = readJsonCoreV117(V117_MASTERY_LOG_KEY, {});
          const vals = Object.values(log).sort(function(a, b){ return (b.updatedTs || 0) - (a.updatedTs || 0); });
          if(vals[0]) pushMasteryLevelToSheetIfConfiguredV117(vals[0]);
        }catch(_){}
      }, 60);
      return r;
    };
    wrapSub._v117 = true;
    global.OTAP_V79.submitPack = wrapSub;
  }

  if(typeof global.REGISTER_QUESTIONS === "function" && !global.REGISTER_QUESTIONS._v117){
    const origReg = global.REGISTER_QUESTIONS;
    const wrapReg = function(list, opts){
      if(Array.isArray(list) && list.length){
        const hidden = getHiddenOrDeletedIdSetV117();
        const filtered = list.filter(function(q){ return q && q.id && !hidden.has(String(q.id)); });
        return origReg.call(this, filtered, opts);
      }
      return origReg.apply(this, arguments);
    };
    wrapReg._v117 = true;
    global.REGISTER_QUESTIONS = wrapReg;
  }
}

installV117CoreHooks();
if(document.readyState === "loading"){
  document.addEventListener("DOMContentLoaded", installV117CoreHooks);
}
setTimeout(installV117CoreHooks, 400);

global.OTAP_V117_CORE = {
  version: "117.0-core",
  isQuestionQuarantined: isQuestionQuarantinedV117,
  syncCurrentMasteryProgressLog: syncCurrentMasteryProgressLogV117,
  getMasteryLogKey: function(){ return V117_MASTERY_LOG_KEY; },
  getModeLabel: getModeLabelCoreV117,
  getTargetLabel: getTargetLabelCoreV117,
  computePassedLevels: computePassedLevelsV117
};
})(window);
