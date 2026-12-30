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
  btn.textContent="🚩 Lỗi HS báo ("+openCnt+")";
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
  const res=auditQuestionForMastery10LevelsV95(q);
  return Boolean(res.hardFail);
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
        const sub=readyQs.filter(function(q){return String(q.grade)===g&&String(q.lessonId)===l.id;});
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
    "<div style='font-size:0.81rem;color:#334155;margin-bottom:8px;'>💡 <b>Chuẩn khuyến nghị cho Tháp 10 Tầng (Theo Bài):</b> Mỗi bài nên có tối thiểu <b>4 câu NB, 3 câu TH, 3 câu VD</b> đạt chuẩn (0 lỗi) để đủ xoay vòng từ Level 1 → Level 10 và Vòng Vá Lỗ Hổng.</div>"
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

  setTimeout(function(){
    installCloudAccountAndSheetHooksV95();
    installExamShuffleAndStudentBugButtonHooksV95();
    mountTopbarBugInboxButtonV95();
    installAuditorSaveRefreshHookV96();
    // Tự động chuẩn hóa lỗi đáp án/số học an toàn trong bộ nhớ ngay khi mở trang
    try{
      if(global.OTAP_V93&&typeof global.OTAP_V93.scanAndHealBankAnswers==="function"){
        global.OTAP_V93.scanAndHealBankAnswers(false);
      }
    }catch(_){}
    // Tự động đồng bộ tài khoản Gmail HS & báo lỗi câu hỏi từ Google Sheets
    syncCloudBugsAndAccountsV95(false);
  },1100);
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
})(window);
