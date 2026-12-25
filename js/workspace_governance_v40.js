(function(global){
"use strict";

const GOV_KEY="OTAP_GOVERNANCE_V40";
const QUOTA_KEY="OTAP_TEACHER_QUOTA_V40";

function escH(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function todayIso(){return new Date().toISOString().slice(0,10);}
function normEmail(e){return String(e||"").trim().toLowerCase();}

function defaultGovState(){
  return{
    version:"40.0",
    updatedAt:new Date().toISOString(),
    sharedScope:{grades:["10","11","12"],lectures:true,bank:true,exams:true,aiPatterns:true},
    teacherLimits:{
      maxAiExamsPerDay:5,
      maxAiEditsPerDay:15,
      maxPrivateStorageKB:1500,
      maxImageSizeKB:120,
      defaultTeacherVisibility:"private",
      blockSystemFilePush:true
    },
    accounts:[]
  };
}

function loadGovState(){
  const def=defaultGovState();
  try{
    const raw=JSON.parse(localStorage.getItem(GOV_KEY)||"null");
    if(raw&&typeof raw==="object"){
      return{
        version:"40.0",
        updatedAt:raw.updatedAt||def.updatedAt,
        sharedScope:{...def.sharedScope,...(raw.sharedScope||{})},
        teacherLimits:{...def.teacherLimits,...(raw.teacherLimits||{})},
        accounts:Array.isArray(raw.accounts)?raw.accounts:[]
      };
    }
  }catch(_){}
  return def;
}

function saveGovState(st){
  st.updatedAt=new Date().toISOString();
  try{
    if(typeof global.safeLocalSet==="function")global.safeLocalSet(GOV_KEY,JSON.stringify(st),true);
    else localStorage.setItem(GOV_KEY,JSON.stringify(st));
  }catch(_){}
  global._otapGovStateCache=st;
  return st;
}

async function bootstrapGovFromRepo(){
  try{
    const r=await fetch("data/accounts_governance.json?v="+Date.now(),{cache:"no-store"});
    if(!r.ok)return loadGovState();
    const remote=await r.json();
    if(!remote||typeof remote!=="object")return loadGovState();
    const local=loadGovState();
    const accMap=new Map();
    (Array.isArray(remote.accounts)?remote.accounts:[]).forEach(a=>{if(a&&a.email)accMap.set(normEmail(a.email),a);});
    (Array.isArray(local.accounts)?local.accounts:[]).forEach(a=>{
      if(!a||!a.email)return;
      const k=normEmail(a.email);
      const prev=accMap.get(k);
      if(!prev||Number(a.updatedTs||0)>=Number(prev.updatedTs||0))accMap.set(k,a);
    });
    const useRemoteCfg=String(remote.updatedAt||"")>String(local.updatedAt||"");
    const merged={
      version:"40.0",
      updatedAt:useRemoteCfg?(remote.updatedAt||local.updatedAt):local.updatedAt,
      sharedScope:useRemoteCfg?{...local.sharedScope,...(remote.sharedScope||{})}:local.sharedScope,
      teacherLimits:useRemoteCfg?{...local.teacherLimits,...(remote.teacherLimits||{})}:local.teacherLimits,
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
      if(!silent)alert("⚠️ Chưa lưu GitHub Token. Thầy lưu Token trong mục 🚀 Cập nhật / Phát hành để đồng bộ Tài khoản & Cấu hình đa máy.");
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
      body:JSON.stringify({message:"chore(gov): sync accounts, shared scope & teacher safety limits",content:contentB64,sha})
    });
    if(!silent)alert(p.ok?"✅ Đã đồng bộ Tài khoản Email, Phân bổ dùng chung & Giới hạn GV lên GitHub!":"⚠️ Chưa thể đồng bộ lên GitHub (HTTP "+p.status+").");
    return{ok:p.ok};
  }catch(err){
    if(!silent)alert("❌ Lỗi đồng bộ quản trị: "+err.message);
    return{ok:false,error:err.message};
  }
}

function findAccountByEmail(email){
  const k=normEmail(email);
  if(!k)return null;
  return loadGovState().accounts.find(a=>a&&normEmail(a.email)===k)||null;
}

function upsertAccountRecord(rec){
  const st=loadGovState();
  const k=normEmail(rec.email);
  if(!k)return null;
  const idx=st.accounts.findIndex(a=>a&&normEmail(a.email)===k);
  const now=Date.now();
  const clean={
    id:(idx>=0&&st.accounts[idx].id)||("ACC_"+now.toString(36)),
    email:k,
    role:rec.role||"student",
    fullName:String(rec.fullName||"").trim(),
    cls:String(rec.cls||"").trim().toUpperCase(),
    phone:String(rec.phone||"").trim(),
    note:String(rec.note||"").trim(),
    status:rec.status||"approved",
    adminNote:String(rec.adminNote||"").trim(),
    customLimits:rec.customLimits||null,
    createdAt:(idx>=0&&st.accounts[idx].createdAt)||new Date().toLocaleString("vi-VN"),
    updatedTs:now
  };
  if(idx>=0)st.accounts[idx]={...st.accounts[idx],...clean};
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
      if(ex.ownerId===oid||(ex.visibility==="private"&&!ex.ownerId)){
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
    host.innerHTML=`<div style="padding:12px;color:#64748b;font-size:0.84rem;text-align:center;">Chưa có tài khoản Email nào khớp bộ lọc. Khi Học sinh hoặc Giáo viên đăng ký bằng Email ngoài màn hình đăng nhập, thông tin sẽ tự hiện ở đây.</div>`;
    return;
  }
  const stMap={
    approved:`<span style="color:#059669;font-weight:700;">✅ Đã duyệt</span>`,
    pending:`<span style="color:#d97706;font-weight:700;">⏳ Chờ duyệt</span>`,
    need_info:`<span style="color:#7c3aed;font-weight:700;">📝 Cần bổ sung</span>`,
    locked:`<span style="color:#dc2626;font-weight:700;">🔒 Đã khóa</span>`
  };
  host.innerHTML=`<div style="overflow-x:auto;"><table class="matrix-table" style="min-width:740px;margin:0;font-size:0.81rem;"><thead><tr><th>Email &amp; Họ tên</th><th>Vai trò / Lớp</th><th>Thông tin bổ sung</th><th>Trạng thái</th><th>Thao tác quản trị</th></tr></thead><tbody>${filtered.map(a=>{
    const em=escH(a.email);
    const limTxt=(a.role==="teacher"&&a.customLimits)?`<div style="font-size:0.74rem;color:#0369a1;">🎚️ Riêng: ${a.customLimits.maxAiExamsPerDay??"MĐ"} đề • ${a.customLimits.maxAiEditsPerDay??"MĐ"} sửa • ${a.customLimits.maxPrivateStorageKB??"MĐ"} KB</div>`:"";
    return`<tr>
      <td class="left"><b>${escH(a.fullName||"(Chưa rõ)")}</b><br><code style="font-size:0.76rem;">${em}</code></td>
      <td>${a.role==="teacher"?"🧑‍🏫 Giáo viên":"🎓 Học sinh"}${a.cls?`<br><b>${escH(a.cls)}</b>`:""}</td>
      <td class="left">${a.phone?`📞 ${escH(a.phone)}<br>`:""}${a.note?`💬 ${escH(a.note)}<br>`:""}${a.adminNote?`<span style="color:#7c3aed;font-weight:700;">📌 Admin nhắc: ${escH(a.adminNote)}</span>`:""}${limTxt}</td>
      <td>${stMap[a.status]||escH(a.status)}<br><small style="color:#64748b;">${escH(a.createdAt||"")}</small></td>
      <td><div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:center;">
        ${a.status!=="approved"?`<button type="button" class="btn btn-success btn-xs" onclick="otapGovAccountAction('${em}','approve')">✅ Duyệt</button>`:""}
        <button type="button" class="btn btn-outline btn-xs" style="border-color:#7c3aed;color:#5b21b6;" onclick="otapGovAccountAction('${em}','need_info')">📝 Bổ sung</button>
        <button type="button" class="btn btn-ghost btn-xs" onclick="otapGovAccountAction('${em}','${a.status==="locked"?"unlock":"lock"}')">${a.status==="locked"?"🔓 Mở":"🔒 Khóa"}</button>
        ${a.role==="teacher"?`<button type="button" class="btn btn-outline btn-xs" style="border-color:#0284c7;color:#0369a1;" onclick="otapGovAccountAction('${em}','quota')">🎚️ Hạn mức</button>`:""}
        <button type="button" class="btn btn-danger btn-xs" onclick="otapGovAccountAction('${em}','delete')">🗑️</button>
      </div></td>
    </tr>`;
  }).join("")}</tbody></table></div>`;
}

function handleAdminAccountAction(email,action){
  const st=loadGovState();
  const k=normEmail(email);
  const idx=st.accounts.findIndex(a=>a&&normEmail(a.email)===k);
  if(idx<0)return;
  const acc=st.accounts[idx];
  if(action==="approve"){
    acc.status="approved";acc.adminNote="";acc.updatedTs=Date.now();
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
    blockSystemFilePush:Boolean(document.getElementById("gov-lim-block-sys")?.checked)
  };
  saveGovState(st);
  pushGovToGitHub(true).catch(()=>{});
  const msgEl=document.getElementById("gov-save-msg");
  if(msgEl){msgEl.style.color="#059669";msgEl.textContent=`✅ Đã lưu! Giới hạn GV: ${st.teacherLimits.maxAiExamsPerDay} đề AI/ngày • ${st.teacherLimits.maxAiEditsPerDay} Sửa/Thay câu/ngày • ${st.teacherLimits.maxPrivateStorageKB} KB kho riêng • Mặc định: ${st.teacherLimits.defaultTeacherVisibility==="private"?"Phòng riêng GV":"Dùng chung"}.`;}
}

function resetAdminGovernanceDefaults(){
  const st=loadGovState();
  const def=defaultGovState();
  st.sharedScope=def.sharedScope;
  st.teacherLimits=def.teacherLimits;
  saveGovState(st);
  hydrateAdminGovernanceControls();
  const msgEl=document.getElementById("gov-save-msg");
  if(msgEl){msgEl.style.color="#0369a1";msgEl.textContent="↩ Đã khôi phục mặc định (5 đề AI/ngày • 15 Sửa/Thay câu/ngày • 1.500 KB • Phòng riêng GV).";}
}

global.OTAP_GOV_V40={
  version:"1.0-v40",
  defaultGovState,
  loadGovState,
  saveGovState,
  bootstrapGovFromRepo,
  pushGovToGitHub,
  findAccountByEmail,
  upsertAccountRecord,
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

// === OTAP_V41_ROSTER_LOCK_EXTENSION ===
(function(global){
  "use strict";
  const ROSTER_LOCKS_KEY = "OTAP_ROSTER_LOCKS_V41";
  const PRIVATE_ROOMS_KEY = "OTAP_PRIVATE_ROOMS_V41";
  const PRIVATE_ASSIGNS_KEY = "OTAP_PRIVATE_ASSIGNS_V41";

  function readJson(k, defVal){
    try{ const r = JSON.parse(localStorage.getItem(k)||"null"); return r ?? defVal; }catch(_){ return defVal; }
  }
  function writeJson(k, v){
    try{
      if(typeof global.safeLocalSet === "function") global.safeLocalSet(k, JSON.stringify(v), true);
      else localStorage.setItem(k, JSON.stringify(v));
    }catch(_){}
  }
  function normContact(val){
    const s = String(val||"").trim().toLowerCase();
    if(!s) return "";
    if(s.includes("@")) return "gmail:"+s;
    const d = s.replace(/\D+/g,"");
    if(d.length>=9) return "phone:"+(d.startsWith("84")&&d.length>=11 ? "0"+d.slice(2) : d);
    return "";
  }
  async function hashPin(pin){
    const clean = String(pin||"").trim();
    if(!clean) return "";
    if(global.crypto && global.crypto.subtle){
      const buf = await global.crypto.subtle.digest("SHA-256", new TextEncoder().encode("OTAP_PIN:"+clean));
      return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,"0")).join("");
    }
    return "plain:"+clean;
  }
  function getDeviceSig(){
    let sig = "";
    try{ sig = localStorage.getItem("OTAP_DEVICE_SIG_V41") || ""; }catch(_){}
    if(!sig){
      sig = "DEV_" + Math.random().toString(36).slice(2,10).toUpperCase();
      try{ localStorage.setItem("OTAP_DEVICE_SIG_V41", sig); }catch(_){}
    }
    return sig;
  }
  function rosterKey(cls, name){
    return String(cls||"").trim().toUpperCase() + "::" + String(name||"").trim().toLowerCase();
  }
  function getRosterLock(cls, name){
    const locks = readJson(ROSTER_LOCKS_KEY, {});
    return locks[rosterKey(cls, name)] || null;
  }
  async function claimOrVerifyRosterLock(cls, name, contact, pin, isRegister){
    const k = rosterKey(cls, name);
    const ck = normContact(contact);
    const locks = readJson(ROSTER_LOCKS_KEY, {});
    const existing = locks[k];
    const pinHash = await hashPin(pin);

    if(!existing){
      if(!isRegister) return { ok:true, tier:"GUEST", reason:"Chưa liên kết (chỉ xem đề chung)" };
      if(!ck) return { ok:false, reason:"Vui lòng nhập Gmail hoặc SĐT hợp lệ để liên kết." };
      if(!/^\d{4,6}$/.test(String(pin||"").trim())) return { ok:false, reason:"Vui lòng đặt mã PIN gồm 4–6 chữ số." };
      locks[k] = { cls:String(cls).toUpperCase(), name, contactKey:ck, contactRaw:String(contact).trim(), pinHash, verified:true, updatedAt:new Date().toISOString() };
      writeJson(ROSTER_LOCKS_KEY, locks);
      const sUrl = global.siteConfig && global.siteConfig.sheetsUrl;
      if(sUrl){
        fetch(sUrl, { method:"POST", mode:"no-cors", headers:{"Content-Type":"text/plain"}, body:JSON.stringify({ action:"bindStudentRoster", lock:locks[k] }) }).catch(()=>{});
      }
      return { ok:true, tier:"VERIFIED", lock:locks[k] };
    }

    const contactMatch = ck && ck === existing.contactKey;
    const pinMatch = pinHash && pinHash === existing.pinHash;
    if(contactMatch || pinMatch){
      return { ok:true, tier:"VERIFIED", lock:existing };
    }
    return { ok:false, reason:"Tên này đã được khóa 1–1 với tài khoản khác. Vui lòng nhập đúng Gmail/SĐT hoặc mã PIN của em (hoặc báo GV/Admin đặt lại PIN)." };
  }
  function resetRosterLockPin(cls, name){
    const k = rosterKey(cls, name);
    const locks = readJson(ROSTER_LOCKS_KEY, {});
    if(!locks[k]) return false;
    delete locks[k];
    writeJson(ROSTER_LOCKS_KEY, locks);
    return true;
  }
  function listRosterLocks(){
    return Object.values(readJson(ROSTER_LOCKS_KEY, {}));
  }
  async function pullAccountsFromSheets(){
    const sUrl = global.siteConfig && global.siteConfig.sheetsUrl;
    if(!sUrl) return { ok:false, reason:"Chưa cấu hình sheetsUrl" };
    try{
      const sep = sUrl.includes("?") ? "&" : "?";
      const r = await fetch(sUrl + sep + "action=getAccounts&t=" + Date.now(), { cache:"no-store" });
      if(!r.ok) return { ok:false, reason:"HTTP " + r.status };
      const data = await r.json();
      const rows = Array.isArray(data.accounts) ? data.accounts : (Array.isArray(data) ? data : []);
      if(!rows.length) return { ok:true, count:0 };
      const st = loadGovState();
      const map = new Map(st.accounts.map(a=>[normEmail(a.email), a]));
      rows.forEach(row=>{
        const em = normEmail(row.email || row.Email);
        if(!em) return;
        const prev = map.get(em);
        const remoteTs = Number(row.updatedTs || 0);
        const localTs = Number((prev && prev.updatedTs) || 0);
        if(!prev || remoteTs >= localTs){
          map.set(em, {
            email: em,
            name: row.name || row.Name || (prev && prev.name) || em,
            role: row.role || row.Role || (prev && prev.role) || "teacher",
            cls: row.cls || row.Class || (prev && prev.cls) || "",
            status: row.status || row.Status || (prev && prev.status) || "pending",
            adminNote: row.adminNote || (prev && prev.adminNote) || "",
            createdAt: row.createdAt || (prev && prev.createdAt) || new Date().toLocaleString("vi-VN"),
            updatedTs: remoteTs || Date.now()
          });
        }
      });
      st.accounts = [...map.values()];
      saveGovState(st);
      if(typeof renderAdminAccountsTable === "function") renderAdminAccountsTable();
      return { ok:true, count:rows.length };
    }catch(err){
      return { ok:false, reason:err.message };
    }
  }
  function syncAccountStatusToSheets(account){
    const sUrl = global.siteConfig && global.siteConfig.sheetsUrl;
    if(!sUrl || !account) return;
    fetch(sUrl, {
      method:"POST", mode:"no-cors", headers:{"Content-Type":"text/plain"},
      body:JSON.stringify({ action:"updateAccountStatus", account })
    }).catch(()=>{});
  }
  function getPrivateRooms(){ return readJson(PRIVATE_ROOMS_KEY, []); }
  function savePrivateRooms(rooms){ writeJson(PRIVATE_ROOMS_KEY, rooms); }
  function addVerifiedStudentToRoom(roomId, studentRosterKey){
    const locks = readJson(ROSTER_LOCKS_KEY, {});
    const lk = locks[studentRosterKey];
    if(!lk || !lk.verified){
      return { ok:false, reason:"Chỉ được thêm học sinh đã liên kết Gmail/SĐT và khóa danh tính vào phòng riêng GV." };
    }
    const rooms = getPrivateRooms();
    const room = rooms.find(r=>r.id === roomId);
    if(!room) return { ok:false, reason:"Không tìm thấy phòng riêng." };
    room.members = Array.from(new Set([...(room.members||[]), studentRosterKey]));
    savePrivateRooms(rooms);
    return { ok:true };
  }
  function getPrivateAssignments(){ return readJson(PRIVATE_ASSIGNS_KEY, []); }
  function addPrivateAssignment(targetRosterKey, cls, examIds, note){
    const locks = readJson(ROSTER_LOCKS_KEY, {});
    if(targetRosterKey && (!locks[targetRosterKey] || !locks[targetRosterKey].verified)){
      return { ok:false, reason:"Học sinh chưa liên kết Gmail/SĐT — không thể giao riêng." };
    }
    const list = getPrivateAssignments();
    list.unshift({ id:"PA_"+Date.now(), targetRosterKey:targetRosterKey||"", cls:String(cls||"").toUpperCase(), examIds:examIds||[], note:note||"", createdAt:new Date().toLocaleString("vi-VN") });
    writeJson(PRIVATE_ASSIGNS_KEY, list);
    return { ok:true };
  }
  function detectDuplicateDeviceInRoom(records, currentRec){
    if(!currentRec || !currentRec.deviceSig || !currentRec.exam) return false;
    return (records||[]).some(r =>
      r && r !== currentRec &&
      r.exam === currentRec.exam &&
      r.deviceSig === currentRec.deviceSig &&
      (r.name !== currentRec.name || r.cls !== currentRec.cls)
    );
  }

  const prevGov = global.OTAP_GOV_V40 || {};
  global.OTAP_GOV_V40 = Object.assign({}, prevGov, {
    rosterKey,
    getRosterLock,
    claimOrVerifyRosterLock,
    resetRosterLockPin,
    listRosterLocks,
    pullAccountsFromSheets,
    syncAccountStatusToSheets,
    getDeviceSig,
    getPrivateRooms,
    savePrivateRooms,
    addVerifiedStudentToRoom,
    getPrivateAssignments,
    addPrivateAssignment,
    detectDuplicateDeviceInRoom
  });
})(window);
