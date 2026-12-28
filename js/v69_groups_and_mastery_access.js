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
})(window);
