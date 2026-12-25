(function(global){
"use strict";

const GOV_KEY="OTAP_GOVERNANCE_V40";
const QUOTA_KEY="OTAP_TEACHER_QUOTA_V40";

function escH(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function todayIso(){return new Date().toISOString().slice(0,10);}
function normEmail(e){return String(e||"").trim().toLowerCase();}
function normName(n){return String(n||"").normalize("NFC").trim().replace(/\s+/g," ").toLowerCase();}
function normCls(c){return String(c||"").trim().toUpperCase();}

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
    version:"41.1-pro",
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
    accounts:[]
  };
}

function loadGovState(){
  const def=defaultGovState();
  try{
    const raw=JSON.parse(localStorage.getItem(GOV_KEY)||"null");
    if(raw&&typeof raw==="object"){
      return{
        version:"41.1-pro",
        updatedAt:raw.updatedAt||def.updatedAt,
        sharedScope:{...def.sharedScope,...(raw.sharedScope||{})},
        teacherLimits:{...def.teacherLimits,...(raw.teacherLimits||{})},
        examVisibilityOverrides:(raw.examVisibilityOverrides&&typeof raw.examVisibilityOverrides==="object")?{...raw.examVisibilityOverrides}:{},
        accounts:Array.isArray(raw.accounts)?raw.accounts:[]
      };
    }
  }catch(_){}
  return def;
}

function saveGovState(st){
  st.version="41.1-pro";
  st.updatedAt=new Date().toISOString();
  if(!st.examVisibilityOverrides||typeof st.examVisibilityOverrides!=="object")st.examVisibilityOverrides={};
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

async function pullPendingAccountsFromSheets(){
  try{
    const sUrl=global.siteConfig&&global.siteConfig.sheetsUrl?String(global.siteConfig.sheetsUrl).trim():"";
    if(!sUrl)return[];
    const sep=sUrl.includes("?")?"&":"?";
    const r=await fetch(`${sUrl}${sep}action=getAccounts&t=${Date.now()}`,{cache:"no-store"});
    if(!r.ok)return[];
    const data=await r.json();
    if(data&&data.ok&&Array.isArray(data.accounts))return data.accounts;
  }catch(_){}
  return[];
}

async function bootstrapGovFromRepo(){
  try{
    const local=loadGovState();
    const remote=await fetchRemoteGovJson();
    const sheetsAccounts=await pullPendingAccountsFromSheets();
    if(!remote&&(!sheetsAccounts||!sheetsAccounts.length))return local;

    const accMap=new Map();
    const ingest=(arr)=>{
      (Array.isArray(arr)?arr:[]).forEach(a=>{
        if(!a||!a.email)return;
        const k=normEmail(a.email);
        const prev=accMap.get(k);
        if(!prev||Number(a.updatedTs||0)>=Number(prev.updatedTs||0)){
          accMap.set(k,{...(prev||{}),...a,email:k});
        }
      });
    };
    if(remote&&Array.isArray(remote.accounts))ingest(remote.accounts);
    ingest(sheetsAccounts);
    ingest(local.accounts);

    const useRemoteCfg=Boolean(remote&&String(remote.updatedAt||"")>String(local.updatedAt||""));
    const merged={
      version:"41.1-pro",
      updatedAt:useRemoteCfg?(remote.updatedAt||local.updatedAt):local.updatedAt,
      sharedScope:useRemoteCfg?{...local.sharedScope,...(remote.sharedScope||{})}:local.sharedScope,
      teacherLimits:useRemoteCfg?{...local.teacherLimits,...(remote.teacherLimits||{})}:local.teacherLimits,
      examVisibilityOverrides:mergeOverrides(remote&&remote.examVisibilityOverrides,local.examVisibilityOverrides),
      accounts:[...accMap.values()]
    };
    return saveGovState(merged);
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
      body:JSON.stringify({message:"chore(gov): sync V41 Pro accounts, visibility locks & room limits",content:contentB64,sha})
    });
    if(!silent)alert(p.ok?"✅ Đã đồng bộ Tài khoản Email, Trạng thái Khóa đề & Giới hạn GV lên GitHub!":"⚠️ Chưa thể đồng bộ lên GitHub (HTTP "+p.status+").");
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
  try{
    const sUrl=global.siteConfig&&global.siteConfig.sheetsUrl;
    if(sUrl){
      fetch(sUrl,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain"},body:JSON.stringify({action:"registerAccount",account:clean})}).catch(()=>{});
    }
  }catch(_){}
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

function renderAdminAccountsTable(){
  const host=document.getElementById("adm-accounts-table-wrap");
  const badge=document.getElementById("adm-accounts-badge");
  if(!host)return;
  const st=loadGovState();
  const roleF=document.getElementById("adm-acc-role-filter")?.value||"ALL";
  const statusF=document.getElementById("adm-acc-status-filter")?.value||"ALL";
  const kw=(document.getElementById("adm-acc-search")?.value||"").trim().toLowerCase();
  const pendingCnt=st.accounts.filter(a=>a&&(a.status==="pending"||a.status==="need_info")).length;
  if(badge)badge.textContent=`${st.accounts.length} tài khoản${pendingCnt?` • ${pendingCnt} cần duyệt`:""}`;

  const filtered=st.accounts.filter(a=>{
    if(!a)return false;
    if(roleF!=="ALL"&&a.role!==roleF)return false;
    if(statusF!=="ALL"&&a.status!==statusF)return false;
    if(kw&&!`${a.email} ${a.fullName} ${a.cls} ${a.phone} ${a.note}`.toLowerCase().includes(kw))return false;
    return true;
  });
  if(!filtered.length){
    host.innerHTML=`<div style="padding:12px;color:#64748b;font-size:0.84rem;text-align:center;">Chưa có tài khoản Email nào khớp bộ lọc. Khi Học sinh hoặc Giáo viên đăng ký bằng Email ngoài màn hình đăng nhập (hoặc Admin bấm <b>➕ Thêm / Duyệt nhanh</b>), thông tin sẽ hiện ở đây.</div>`;
    return;
  }
  const stMap={
    approved:`<span style="color:#059669;font-weight:700;">✅ Đã duyệt</span>`,
    pending:`<span style="color:#d97706;font-weight:700;">⏳ Chờ duyệt</span>`,
    need_info:`<span style="color:#7c3aed;font-weight:700;">📝 Cần bổ sung</span>`,
    locked:`<span style="color:#dc2626;font-weight:700;">🔒 Đã khóa</span>`
  };
  host.innerHTML=`<div style="overflow-x:auto;"><table class="matrix-table" style="min-width:760px;margin:0;font-size:0.81rem;"><thead><tr><th>Email &amp; Họ tên</th><th>Vai trò / Lớp</th><th>Thông tin &amp; Mật khẩu</th><th>Trạng thái</th><th>Thao tác quản trị</th></tr></thead><tbody>${filtered.map(a=>{
    const em=escH(a.email);
    const pwBadge=a.passHash?`<span style="color:#047857;font-size:0.74rem;font-weight:700;">🔑 Đã đặt MK riêng</span>`:`<span style="color:#b45309;font-size:0.74rem;font-weight:700;">⚠️ Chưa đặt MK</span>`;
    const roomBadge=a.role==="teacher"?`<div style="font-size:0.73rem;color:#6d28d9;">🏠 Phòng riêng: <code>${em}</code></div>`:"";
    const limTxt=(a.role==="teacher"&&a.customLimits)?`<div style="font-size:0.74rem;color:#0369a1;">🎚️ Riêng: ${a.customLimits.maxAiExamsPerDay??"MĐ"} đề • ${a.customLimits.maxAiEditsPerDay??"MĐ"} sửa • ${a.customLimits.maxPrivateStorageKB??"MĐ"} KB</div>`:"";
    return`<tr>
      <td class="left"><b>${escH(a.fullName||"(Chưa rõ)")}</b><br><code style="font-size:0.76rem;">${em}</code>${roomBadge}</td>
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
  const roleAns=prompt("2) Vai trò tài khoản (nhập 'gv' cho Giáo viên, hoặc 'hs' cho Học sinh):","gv");
  if(roleAns===null)return;
  const role=/^hs|hoc|stu/i.test(roleAns.trim())?"student":"teacher";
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
  alert(`✅ Đã thêm & duyệt ngay ${role==="teacher"?"Giáo viên":"Học sinh"} ${fullName.trim()} (${email})!\nHãy bấm '☁️ Đồng bộ GitHub' nếu chưa bật tự đẩy.`);
}

function handleAdminAccountAction(email,action){
  const st=loadGovState();
  const k=normEmail(email);
  const idx=st.accounts.findIndex(a=>a&&normEmail(a.email)===k);
  if(idx<0)return;
  const acc=st.accounts[idx];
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
    st.accounts.splice(idx,1);
  }
  saveGovState(st);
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
  version:"41.1-pro",
  defaultGovState,
  loadGovState,
  saveGovState,
  bootstrapGovFromRepo,
  pushGovToGitHub,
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
})(window);
