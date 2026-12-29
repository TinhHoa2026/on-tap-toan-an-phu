(function(global){
"use strict";

/* =========================================================================
   V60 + V66 — CHIA SẺ / NGỪNG CHIA SẺ NGÂN HÀNG ADMIN ĐẾN THỜI ĐIỂM HIỆN TẠI
   - Admin có nút bật/tắt ngay trong tab Ngân hàng và trang Quản trị:
       • 🤝 Chia sẻ đến hiện tại: lưu mốc thời gian hiện tại (cutoffTs),
         đẩy cấu hình (ngan-hang-de/shared_bank_config.json) và phần câu hỏi
         bổ sung của Admin (ngan-hang-de/shared_bank_snapshot.json) lên GitHub.
       • 🔒 Ngừng chia sẻ: tắt chia sẻ kho mở rộng của Admin cho GV ngay lập tức
         (đồng bộ cả máy cục bộ lẫn GitHub để mọi máy GV1..GV10 cập nhật theo).
   - Khi đang BẬT chia sẻ:
       • GV (kể cả GV1..GV10) tự động thấy toàn bộ câu hỏi Admin đến mốc
         cutoffTs (từ PUBLISHED_EXAM_POOLS, các file JSON chương bổ sung và
         shared_bank_snapshot.json), lọc trùng thông minh, nạp trên RAM nhẹ máy.
       • Các câu hỏi Admin soạn MỚI sau mốc cutoffTs vẫn giữ riêng cho đến khi
         Admin bấm "Chia sẻ đến hiện tại" lần tiếp theo.
   - Khi NGỪNG chia sẻ:
       • GV không thấy kho câu hỏi mở rộng của Admin (chỉ thấy kho cơ bản /
         câu hỏi do chính GV nạp). Riêng Admin luôn thấy đủ 100%.
   ========================================================================= */

const SHARE_CFG_LS_KEY="OTAP_ADMIN_BANK_SHARE_CFG_V60";
const SHARE_CFG_PATH="ngan-hang-de/shared_bank_config.json";
const SHARE_SNAP_PATH="ngan-hang-de/shared_bank_snapshot.json";

const EXTRA_CHAPTER_JSON_FILES={
  "10":[
    "ngan-hang-de/khoi-10/T10_C1.json",
    "ngan-hang-de/khoi-10/T10_C2.json",
    "ngan-hang-de/khoi-10/T10_C3.json",
    "ngan-hang-de/khoi-10/T10_C4.json",
    "ngan-hang-de/khoi-10/T10_C5.json",
    "ngan-hang-de/khoi-10/T10_C6.json",
    "ngan-hang-de/khoi-10/T10_C8.json",
    "ngan-hang-de/khoi-10/T10_C9.json",
    "ngan-hang-de/khoi-12/T10_C3.json",
    "ngan-hang-de/khoi-12/T10_C5.json",
    "ngan-hang-de/khoi-12/T10_C6.json",
    "ngan-hang-de/khoi-12/T10_C7.json",
    "ngan-hang-de/khoi-12/T10_C8.json",
    "ngan-hang-de/khoi-12/T10_C9.json"
  ],
  "11":[
    "ngan-hang-de/khoi-11/T11_C1.json",
    "ngan-hang-de/khoi-11/T11_C2.json",
    "ngan-hang-de/khoi-11/T11_C3.json",
    "ngan-hang-de/khoi-11/T11_C4.json",
    "ngan-hang-de/khoi-11/T11_C5.json",
    "ngan-hang-de/khoi-11/T11_C6.json",
    "ngan-hang-de/khoi-11/T11_C7.json",
    "ngan-hang-de/khoi-11/T11_C8.json",
    "ngan-hang-de/khoi-11/T11_C9.json",
    "ngan-hang-de/khoi-11/T11_CD.json"
  ],
  "12":[
    "ngan-hang-de/khoi-12/T12_C1.json",
    "ngan-hang-de/khoi-12/T12_C2.json",
    "ngan-hang-de/khoi-12/T12_C3.json",
    "ngan-hang-de/khoi-12/T12_C4.json",
    "ngan-hang-de/khoi-12/T12_C5.json",
    "ngan-hang-de/khoi-12/T12_C6.json",
    "ngan-hang-de/khoi-12/T12_CD.json"
  ]
};

const _extraJsonLoadedGrades={};
const _extraJsonInFlight={};
let _snapshotLoaded=false;
let _snapshotInFlight=null;
let _remoteCfgFetched=false;
let _remoteCfgPromise=null;
let _lastHydratedPoolSig="";

function isAdminRoleV60(){
  return Boolean(global.currentUser&&global.currentUser.role==="admin");
}
function isTeacherRoleV60(){
  return Boolean(global.currentUser&&global.currentUser.role==="teacher");
}
function isStaffRoleV60(){
  return isAdminRoleV60()||isTeacherRoleV60();
}

function getRepoNameV60(){
  try{
    const cfg=JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}");
    if(cfg&&cfg.repo&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cfg.repo.trim())){
      return cfg.repo.trim();
    }
  }catch(_){}
  return "TinhHoa2026/on-tap-toan-an-phu";
}

function getGitHubCfgV60(){
  let saved={};
  try{saved=JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}")||{};}catch(_){}
  const repo=(document.getElementById("gh-sync-repo")&&document.getElementById("gh-sync-repo").value||saved.repo||"TinhHoa2026/on-tap-toan-an-phu").trim();
  const token=(document.getElementById("gh-sync-token")&&document.getElementById("gh-sync-token").value||saved.token||"").trim();
  return {repo:repo,token:token};
}

function defaultShareConfigV60(){
  return {
    enabled:true,
    cutoffTs:0,
    cutoffLabel:"Toàn bộ kho hiện có",
    stoppedLabel:"",
    updatedTs:0,
    updatedBy:"Admin"
  };
}

function readLocalShareConfigV60(){
  try{
    const raw=JSON.parse(localStorage.getItem(SHARE_CFG_LS_KEY)||"null");
    if(raw&&typeof raw==="object"){
      return Object.assign(defaultShareConfigV60(),raw);
    }
  }catch(_){}
  return defaultShareConfigV60();
}

function writeLocalShareConfigV60(cfg){
  const merged=Object.assign(defaultShareConfigV60(),cfg||{});
  try{localStorage.setItem(SHARE_CFG_LS_KEY,JSON.stringify(merged));}catch(_){}
  global._otapAdminBankShareCfg=merged;
  return merged;
}

function getShareConfigSyncV60(){
  if(global._otapAdminBankShareCfg&&typeof global._otapAdminBankShareCfg==="object"){
    return global._otapAdminBankShareCfg;
  }
  const loc=readLocalShareConfigV60();
  global._otapAdminBankShareCfg=loc;
  return loc;
}

async function fetchRemoteShareConfigV60(force){
  if(_remoteCfgFetched&&!force)return getShareConfigSyncV60();
  if(_remoteCfgPromise&&!force)return _remoteCfgPromise;

  const p=(async function(){
    const repo=getRepoNameV60();
    const ts=Date.now();
    const urls=[
      "https://raw.githubusercontent.com/"+repo+"/main/"+SHARE_CFG_PATH+"?v="+ts,
      SHARE_CFG_PATH+"?v="+ts
    ];
    let remoteCfg=null;
    for(let i=0;i<urls.length;i++){
      try{
        const r=await fetch(urls[i],{cache:"no-store"});
        if(r.ok){
          const d=await r.json();
          if(d&&typeof d==="object"&&typeof d.enabled==="boolean"){
            remoteCfg=d;
            break;
          }
        }
      }catch(_){}
    }
    const localCfg=readLocalShareConfigV60();
    if(remoteCfg){
      if(Number(remoteCfg.updatedTs||0)>=Number(localCfg.updatedTs||0)){
        writeLocalShareConfigV60(remoteCfg);
      }else{
        global._otapAdminBankShareCfg=localCfg;
      }
    }else{
      global._otapAdminBankShareCfg=localCfg;
    }
    _remoteCfgFetched=true;
    _remoteCfgPromise=null;
    return getShareConfigSyncV60();
  })();

  _remoteCfgPromise=p;
  return p;
}

function shouldShareAdminBankToCurrentUserV60(){
  if(isAdminRoleV60())return true;
  if(!isTeacherRoleV60())return false;
  const cfg=getShareConfigSyncV60();
  return cfg.enabled!==false;
}

function getActiveCutoffTsForTeacherV60(){
  if(isAdminRoleV60())return 0; // Admin luôn thấy toàn bộ
  const cfg=getShareConfigSyncV60();
  return Number(cfg.cutoffTs||0);
}

function stripAdminSharedQuestionsFromRamV60(){
  if(!Array.isArray(global.ALL_QUESTIONS))return 0;
  const before=global.ALL_QUESTIONS.length;
  global.ALL_QUESTIONS=global.ALL_QUESTIONS.filter(function(q){
    return !(q&&q._sharedFromAdminBank);
  });
  _lastHydratedPoolSig="";
  Object.keys(_extraJsonLoadedGrades).forEach(function(k){delete _extraJsonLoadedGrades[k];});
  _snapshotLoaded=false;
  return before-global.ALL_QUESTIONS.length;
}

function normalizeStemSigV60(q){
  if(!q||typeof q!=="object")return "";
  const rawQ=String(q.q||"");
  const imgTag=rawQ.match(/src=["']([^"']+)["']/i);
  const imgFp=imgTag?("|IMG:"+imgTag[1].length+":"+imgTag[1].slice(-24)):"";
  const raw=rawQ.replace(/<img[^>]*>/gi,"[IMG]").replace(/<svg[\s\S]*?<\/svg>/gi,"[SVG]").replace(/<[^>]+>/g," ");
  const clean=raw
    .replace(/^\s*(?:Câu\s*\d+\s*[:\.]\s*)+/i,"")
    .replace(/^\s*\[(?:NB|TH|VD|VDC)\]\s*/i,"")
    .replace(/\s+/g," ")
    .trim()
    .toLowerCase();
  if(!clean)return "";
  const ansFp=q.type==="tf"&&Array.isArray(q.statements)&&q.statements[0]
    ?("|TF:"+String(q.statements[0].text||"").replace(/<[^>]+>/g,"").trim().slice(0,40).toLowerCase())
    :(Array.isArray(q.options)&&q.options[0]
      ?("|OPT:"+String(q.options[0]||"").replace(/<[^>]+>/g,"").trim().slice(0,30).toLowerCase())
      :("|ANS:"+String(q.answer||"").trim().slice(0,20)));
  return String(q.grade||"")+"|"+String(q.type||"mcq")+"|"+clean.slice(0,200)+imgFp+ansFp;
}

function resolveValidTreeTargetV60(q,fallbackGrade){
  const tree=global.CURRICULUM_TREE||{};
  let chId=String(q.chapterId||"").trim();
  let lsId=String(q.lessonId||"").trim();

  let grade=String(q.grade||fallbackGrade||"").trim();
  const mLs=lsId.match(/^T(10|11|12)_C(\d+)/i);
  const mCh=chId.match(/^T(10|11|12)_C(\d+)/i);
  if(mLs){
    grade=mLs[1];
    if(!chId||!chId.startsWith("T"+grade+"_"))chId="T"+grade+"_C"+mLs[2];
  }else if(mCh){
    grade=mCh[1];
  }
  if(!tree[grade])grade=tree[String(fallbackGrade||"12")]?String(fallbackGrade||"12"):"12";

  const chapters=(tree[grade]&&Array.isArray(tree[grade].chapters))?tree[grade].chapters:[];
  if(!chapters.length)return {grade:grade,chapterId:chId,lessonId:lsId};

  let chObj=chapters.find(function(c){return c&&c.id===chId;});
  if(!chObj&&lsId){
    chObj=chapters.find(function(c){return c&&Array.isArray(c.lessons)&&c.lessons.some(function(l){return l&&l.id===lsId;});});
  }
  if(!chObj)chObj=chapters[0];
  chId=chObj.id;

  const lessons=Array.isArray(chObj.lessons)?chObj.lessons:[];
  let lsObj=lessons.find(function(l){return l&&l.id===lsId;});
  if(!lsObj&&lsId){
    const alt1=lsId.replace(/_BT$/,"_BTCC");
    const alt2=lsId.replace(/_BTCC$/,"_BT");
    lsObj=lessons.find(function(l){return l&&(l.id===alt1||l.id===alt2);});
  }
  if(!lsObj&&lessons.length>0)lsObj=lessons[0];
  lsId=lsObj?lsObj.id:lsId;

  return {grade:grade,chapterId:chId,lessonId:lsId};
}

function buildExistingIndexesV60(){
  const idSet=new Set();
  const sigSet=new Set();
  const arr=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  for(let i=0;i<arr.length;i++){
    const q=arr[i];
    if(!q||!q.id)continue;
    idSet.add(String(q.id));
    const sig=normalizeStemSigV60(q);
    if(sig)sigSet.add(sig);
  }
  return {idSet:idSet,sigSet:sigSet};
}

function getItemTimestampV60(q,parentTs){
  const qTs=Number((q&&(q._bankEditedTs||q.createdTs||q._updatedTs))||0);
  if(qTs>1000000000000)return qTs;
  const pTs=Number(parentTs||0);
  if(pTs>1000000000000)return pTs;
  return 0;
}

function registerSharedQuestionsCleanlyV60(rawList,fallbackGrade,sourceTag,parentTs){
  if(!Array.isArray(rawList)||rawList.length===0)return 0;
  if(typeof global.REGISTER_QUESTIONS!=="function")return 0;
  if(!shouldShareAdminBankToCurrentUserV60())return 0;

  const cutoffTs=getActiveCutoffTsForTeacherV60();
  const delSet=(typeof global.getDeletedBankQuestionIdsSet==="function")?global.getDeletedBankQuestionIdsSet():new Set();
  const idx=buildExistingIndexesV60();
  const toAdd=[];

  for(let i=0;i<rawList.length;i++){
    const raw=rawList[i];
    if(!raw||typeof raw!=="object"||!raw.q)continue;
    const qid=String(raw.id||"").trim();
    if(!qid||delSet.has(qid)||idx.idSet.has(qid))continue;

    // Nếu Admin đặt mốc cutoffTs, không chia sẻ câu hỏi được tạo/cập nhật SAU mốc đó cho GV
    if(cutoffTs>0){
      const itemTs=getItemTimestampV60(raw,parentTs);
      if(itemTs>cutoffTs)continue;
    }

    const target=resolveValidTreeTargetV60(raw,fallbackGrade);
    const cloned=Object.assign({},raw,{
      id:qid,
      grade:target.grade,
      chapterId:target.chapterId,
      lessonId:target.lessonId,
      type:String(raw.type||"mcq"),
      level:(global.OTAP_V92&&typeof global.OTAP_V92.normalizeLevel==="function")?global.OTAP_V92.normalizeLevel(raw.level,raw,"TH"):(["NB","TH","VD"].indexOf(String(raw.level||"").toUpperCase().trim())>=0?String(raw.level).toUpperCase().trim():(String(raw.level||"").toUpperCase().trim()==="VDC"?"VD":"TH")),
      _sharedFromAdminBank:true,
      _sharedSource:sourceTag||"admin_shared"
    });

    const sig=normalizeStemSigV60(cloned);
    if(sig&&idx.sigSet.has(sig))continue;

    idx.idSet.add(qid);
    if(sig)idx.sigSet.add(sig);
    toAdd.push(cloned);
  }

  if(toAdd.length===0)return 0;

  global.REGISTER_QUESTIONS(toAdd,{overrideExisting:false});
  if(typeof global.applyMathTypeConversionToQuestion==="function"){
    for(let j=0;j<toAdd.length;j++){
      try{
        if(!toAdd[j]._mtNormalized)global.applyMathTypeConversionToQuestion(toAdd[j],false);
      }catch(_){}
    }
  }
  return toAdd.length;
}

function hydrateAdminPublishedPoolsIntoBankV60(force){
  if(!shouldShareAdminBankToCurrentUserV60()){
    if(isTeacherRoleV60())stripAdminSharedQuestionsFromRamV60();
    return 0;
  }
  const pools=global.PUBLISHED_EXAM_POOLS||{};
  const poolKeys=Object.keys(pools);
  if(poolKeys.length===0)return 0;

  const cutoffTs=getActiveCutoffTsForTeacherV60();
  const curSig=cutoffTs+":"+poolKeys.length+":"+poolKeys.reduce(function(acc,k){return acc+(Array.isArray(pools[k])?pools[k].length:0);},0);
  if(!force&&curSig===_lastHydratedPoolSig)return 0;
  _lastHydratedPoolSig=curSig;

  const examMetaMap={};
  const pubExams=Array.isArray(global.PUBLISHED_EXAMS)?global.PUBLISHED_EXAMS:[];
  for(let i=0;i<pubExams.length;i++){
    const ex=pubExams[i];
    if(ex&&ex.id)examMetaMap[ex.id]={grade:String(ex.grade||"12"),ts:Number(ex._updatedTs||ex.createdTs||0)};
  }

  let totalAdded=0;
  for(let k=0;k<poolKeys.length;k++){
    const exId=poolKeys[k];
    const qs=pools[exId];
    if(!Array.isArray(qs)||qs.length===0)continue;
    const meta=examMetaMap[exId]||{};
    let fbGrade=meta.grade||"";
    if(!fbGrade){
      const m=String(exId).match(/(?:DE|TOAN)[_\-]?(10|11|12)\b/i);
      fbGrade=m?m[1]:"12";
    }
    totalAdded+=registerSharedQuestionsCleanlyV60(qs,fbGrade,"published_exam_pool",meta.ts||0);
  }
  return totalAdded;
}

async function loadSharedSnapshotFromRepoV60(){
  if(_snapshotLoaded||!shouldShareAdminBankToCurrentUserV60())return 0;
  if(_snapshotInFlight)return _snapshotInFlight;

  const p=(async function(){
    const repo=getRepoNameV60();
    const ts=Date.now();
    const urls=[
      "https://raw.githubusercontent.com/"+repo+"/main/"+SHARE_SNAP_PATH+"?v="+ts,
      SHARE_SNAP_PATH+"?v="+ts
    ];
    let added=0;
    for(let i=0;i<urls.length;i++){
      try{
        const r=await fetch(urls[i],{cache:"no-store"});
        if(!r.ok)continue;
        const data=await r.json();
        const arr=Array.isArray(data)?data:(Array.isArray(data&&data.questions)?data.questions:[]);
        const snapTs=Number((data&&data.cutoffTs)||0);
        if(arr.length>0){
          added+=registerSharedQuestionsCleanlyV60(arr,"12","admin_snapshot",snapTs);
        }
        break;
      }catch(_){}
    }
    _snapshotLoaded=true;
    _snapshotInFlight=null;
    return added;
  })();

  _snapshotInFlight=p;
  return p;
}

async function loadExtraChapterJsonForGradeV60(grade){
  if(!shouldShareAdminBankToCurrentUserV60())return 0;
  const g=String(grade||"12");
  if(_extraJsonLoadedGrades[g])return 0;
  if(_extraJsonInFlight[g])return _extraJsonInFlight[g];

  const paths=EXTRA_CHAPTER_JSON_FILES[g]||[];
  if(!paths.length){
    _extraJsonLoadedGrades[g]=true;
    return 0;
  }

  const p=(async function(){
    let totalAdded=0;
    const ts=Date.now();
    await Promise.all(paths.map(async function(relPath){
      try{
        const r=await fetch(relPath+"?v="+ts,{cache:"no-store"});
        if(!r.ok)return;
        const arr=await r.json();
        if(Array.isArray(arr)&&arr.length>0){
          totalAdded+=registerSharedQuestionsCleanlyV60(arr,g,"github_chapter_json",0);
        }
      }catch(_){}
    }));
    _extraJsonLoadedGrades[g]=true;
    delete _extraJsonInFlight[g];
    return totalAdded;
  })();

  _extraJsonInFlight[g]=p;
  return p;
}

function refreshBankOrMatrixUiIfVisibleV60(){
  try{
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden")&&typeof global.renderQuestionBankTreePanel==="function"){
      global.renderQuestionBankTreePanel();
    }
    const mb=document.getElementById("view-matrix-builder");
    if(mb&&!mb.classList.contains("hidden")&&typeof global.renderMatrixBuilderTable==="function"){
      global.renderMatrixBuilderTable();
    }
    renderAdminShareControlBarsV60();
  }catch(_){}
}

async function ensureFullAdminSharedBankV60(grade){
  const g=String(grade||global.selectedFolderGrade||"12");
  await fetchRemoteShareConfigV60(false);

  if(!shouldShareAdminBankToCurrentUserV60()){
    const removed=stripAdminSharedQuestionsFromRamV60();
    if(removed>0)refreshBankOrMatrixUiIfVisibleV60();
    return 0;
  }

  let added=0;
  try{
    const hasPools=global.PUBLISHED_EXAM_POOLS&&Object.keys(global.PUBLISHED_EXAM_POOLS).length>0;
    if(!hasPools&&typeof global.loadPublishedExamsFromRepo==="function"){
      await global.loadPublishedExamsFromRepo(null,{preferFresh:false});
    }
  }catch(_){}

  added+=hydrateAdminPublishedPoolsIntoBankV60(false);
  added+=await loadSharedSnapshotFromRepoV60();
  added+=await loadExtraChapterJsonForGradeV60(g);

  if(added>0){
    refreshBankOrMatrixUiIfVisibleV60();
  }
  return added;
}

/* =========================================================================
   ĐẨY CẤU HÌNH CHIA SẺ & SNAPSHOT CÂU HỎI MỚI CỦA ADMIN LÊN GITHUB
   ========================================================================= */
function utf8ToBase64V60(str){
  if(typeof global.utf8ToBase64==="function")return global.utf8ToBase64(str);
  const bytes=new TextEncoder().encode(str);
  let bin="";
  for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);
  return btoa(bin);
}

async function putJsonFileToGitHubV60(filePath,objData,commitMsg){
  const gh=getGitHubCfgV60();
  if(!gh.token)return {ok:false,noToken:true};
  const apiUrl="https://api.github.com/repos/"+gh.repo+"/contents/"+filePath;
  let sha=undefined;
  const getResp=await fetch(apiUrl,{
    headers:{"Authorization":"Bearer "+gh.token,"Accept":"application/vnd.github+json"}
  });
  if(getResp.ok){
    const existing=await getResp.json();
    sha=existing.sha;
  }
  const bodyStr=JSON.stringify(objData,null,2);
  const putResp=await fetch(apiUrl,{
    method:"PUT",
    headers:{
      "Authorization":"Bearer "+gh.token,
      "Accept":"application/vnd.github+json",
      "Content-Type":"application/json"
    },
    body:JSON.stringify({
      message:commitMsg,
      content:utf8ToBase64V60(bodyStr),
      sha:sha
    })
  });
  if(!putResp.ok){
    const errTxt=await putResp.text();
    throw new Error("GitHub HTTP "+putResp.status+": "+errTxt.slice(0,140));
  }
  return {ok:true,repo:gh.repo};
}

function buildAdminDeltaSnapshotV60(cutoffTs){
  // Lấy các câu hỏi cục bộ của Admin chưa nằm trong PUBLISHED_EXAM_POOLS để đóng gói nhẹ
  const poolIdSet=new Set();
  const pools=global.PUBLISHED_EXAM_POOLS||{};
  Object.keys(pools).forEach(function(k){
    (pools[k]||[]).forEach(function(q){if(q&&q.id)poolIdSet.add(String(q.id));});
  });

  const allQs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  const delta=[];
  for(let i=0;i<allQs.length;i++){
    const q=allQs[i];
    if(!q||!q.id||!q.q)continue;
    if(q._sharedFromAdminBank)continue;
    if(poolIdSet.has(String(q.id)))continue;
    const copy=Object.assign({},q);
    delete copy._mtNormalized;
    delete copy._sharedFromAdminBank;
    delete copy._sharedSource;
    delta.push(copy);
  }
  return {
    version:"1.0",
    cutoffTs:cutoffTs,
    cutoffLabel:new Date(cutoffTs).toLocaleString("vi-VN"),
    count:delta.length,
    questions:delta
  };
}

function downloadJsonFallbackV60(filename,objData){
  const blob=new Blob([JSON.stringify(objData,null,2)],{type:"application/json;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;
  a.download=filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function(){URL.revokeObjectURL(url);},1200);
}

async function adminSetBankShareStateV60(enable){
  if(!isAdminRoleV60()){
    alert("Chỉ tài khoản Admin mới có quyền bật/tắt chia sẻ Ngân hàng câu hỏi cho Giáo viên.");
    return;
  }
  const nowTs=Date.now();
  const nowLabel=new Date(nowTs).toLocaleString("vi-VN");
  const prev=getShareConfigSyncV60();

  const confirmMsg=enable
    ?("🤝 XÁC NHẬN CHIA SẺ NGÂN HÀNG ĐẾN THỜI ĐIỂM HIỆN TẠI ("+nowLabel+")?\n\n• Toàn bộ câu hỏi hiện có của Admin (cả 3 khối 10–11–12) tính đến "+nowLabel+" sẽ được mở chia sẻ cho tất cả tài khoản Giáo viên (GV1–GV10).\n• Những câu hỏi Admin soạn thêm SAU mốc này sẽ không tự lộ cho đến khi thầy bấm cập nhật lại.")
    :("🔒 XÁC NHẬN NGỪNG CHIA SẺ NGÂN HÀNG ADMIN CHO GIÁO VIÊN?\n\n• Các tài khoản Giáo viên (GV1–GV10) sẽ ngừng thấy kho câu hỏi mở rộng của Admin.\n• Dữ liệu gốc của Admin vẫn giữ nguyên 100% và có thể bật chia sẻ lại bất cứ lúc nào.");

  if(!confirm(confirmMsg))return;

  const newCfg={
    enabled:Boolean(enable),
    cutoffTs:enable?nowTs:Number(prev.cutoffTs||0),
    cutoffLabel:enable?nowLabel:(prev.cutoffLabel||""),
    stoppedLabel:enable?"":nowLabel,
    updatedTs:nowTs,
    updatedBy:(global.currentUser&&global.currentUser.name)||"Admin THPT An Phú"
  };

  writeLocalShareConfigV60(newCfg);
  renderAdminShareControlBarsV60();

  const statusEls=document.querySelectorAll(".v60-admin-share-status");
  statusEls.forEach(function(el){el.textContent="⏳ Đang đồng bộ trạng thái lên GitHub cho toàn bộ máy GV...";});

  try{
    const cfgRes=await putJsonFileToGitHubV60(
      SHARE_CFG_PATH,
      newCfg,
      (enable?"Mo chia se Ngan hang Admin den ":"Ngung chia se Ngan hang Admin luc ")+nowLabel
    );

    if(cfgRes.noToken){
      statusEls.forEach(function(el){el.textContent="⚠️ Đã lưu trên máy này (chưa có GitHub Token để đẩy tự động cho máy GV khác).";});
      if(confirm("⚠️ Đã lưu trạng thái trên trình duyệt máy này, nhưng chưa có GitHub Token nên máy của GV1–GV10 chưa tự cập nhật.\n\n• Bấm OK để tải file shared_bank_config.json (upload vào thư mục ngan-hang-de/ trên GitHub).\n• Hoặc bấm Hủy rồi vào nút Đồng bộ GitHub để dán Token 1 lần dùng mãi mãi.")){
        downloadJsonFallbackV60("shared_bank_config.json",newCfg);
      }
      return;
    }

    let snapNote="";
    if(enable){
      try{
        const snap=buildAdminDeltaSnapshotV60(nowTs);
        if(snap.count>0){
          const snapSize=JSON.stringify(snap).length;
          if(snapSize<18*1024*1024){
            await putJsonFileToGitHubV60(
              SHARE_SNAP_PATH,
              snap,
              "Dong bo +"+snap.count+" cau hoi bo sung cua Admin den "+nowLabel
            );
            snapNote="\n• Đã đồng bộ thêm +"+snap.count+" câu hỏi cục bộ mới nhất của Admin lên GitHub.";
          }
        }
      }catch(snapErr){
        snapNote="\n• Lưu ý: Đã bật chia sẻ kho đề xuất bản, nhưng chưa đẩy được gói câu hỏi cục bộ ("+snapErr.message+").";
      }
    }

    renderAdminShareControlBarsV60();
    alert(
      (enable
        ?"✅ ĐÃ MỞ CHIA SẺ NGÂN HÀNG ADMIN ĐẾN THỜI ĐIỂM HIỆN TẠI ("+nowLabel+")!"+snapNote+"\n\nTất cả tài khoản GV1–GV10 vào web sẽ nhận ngay trọn bộ câu hỏi đến mốc này."
        :"✅ ĐÃ NGỪNG CHIA SẺ NGÂN HÀNG ADMIN CHO GIÁO VIÊN ("+nowLabel+")!\n\nTất cả tài khoản GV1–GV10 sẽ không còn thấy kho câu hỏi mở rộng của Admin.")
    );
  }catch(err){
    renderAdminShareControlBarsV60();
    alert("⚠️ Đã lưu trạng thái trên máy này nhưng đẩy lên GitHub bị lỗi:\n"+err.message+"\n\nThầy kiểm tra lại GitHub Token trong mục Đồng bộ GitHub rồi bấm lại nhé.");
  }
}

/* =========================================================================
   GIAO DIỆN ĐIỀU KHIỂN CHIA SẺ CHO ADMIN + THÔNG BÁO CHO GV
   ========================================================================= */
function buildAdminShareControlHtmlV60(){
  const cfg=getShareConfigSyncV60();
  const isOn=cfg.enabled!==false;
  const badgeStyle=isOn
    ?"background:#ecfdf5;border:1.5px solid #6ee7b7;color:#065f46;"
    :"background:#fef2f2;border:1.5px solid #fca5a5;color:#991b1b;";
  const stateTxt=isOn
    ?("🟢 ĐANG CHIA SẺ Ngân hàng Admin cho GV1–GV10"+(cfg.cutoffLabel?" (mốc đến: <b>"+cfg.cutoffLabel+"</b>)":""))
    :("🔴 ĐÃ NGỪNG CHIA SẺ Ngân hàng Admin cho GV1–GV10"+(cfg.stoppedLabel?" (ngừng lúc: <b>"+cfg.stoppedLabel+"</b>)":""));

  return "<div class='v60-admin-share-bar' style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding:10px 14px;border-radius:10px;margin-bottom:10px;"+badgeStyle+"'>"
    +"<div style='font-size:0.84rem;line-height:1.45;'>"
      +"<div><b>🤝 CHẾ ĐỘ CHIA SẺ NGÂN HÀNG ADMIN → GIÁO VIÊN:</b> "+stateTxt+"</div>"
      +"<div class='v60-admin-share-status' style='font-size:0.77rem;opacity:0.88;margin-top:2px;'>"
        +(isOn
          ?"Bấm <b>Cập nhật chia sẻ đến hiện tại</b> sau khi thầy soạn thêm câu hỏi mới, hoặc bấm <b>Ngừng chia sẻ</b> bất cứ lúc nào."
          :"Hiện GV chỉ thấy kho câu hỏi mặc định và câu do chính GV nạp. Bấm <b>Chia sẻ đến hiện tại</b> để mở lại cho GV.")
      +"</div>"
    +"</div>"
    +"<div style='display:flex;gap:8px;flex-wrap:wrap;'>"
      +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V60.setAdminShareState(true)'>"
        +(isOn?"🔄 Cập nhật chia sẻ đến hiện tại":"🤝 Chia sẻ đến hiện tại")
      +"</button>"
      +(isOn?"<button type='button' class='btn btn-danger btn-sm' onclick='window.OTAP_V60.setAdminShareState(false)'>🔒 Ngừng chia sẻ</button>":"")
    +"</div>"
  +"</div>";
}

function renderAdminShareControlBarsV60(){
  // 1. Trong tab Ngân hàng (chỉ hiện cho Admin)
  try{
    const bankPanel=document.getElementById("panel-bank");
    if(bankPanel&&!bankPanel.classList.contains("hidden")){
      const oldBar=bankPanel.querySelector(".v60-admin-share-wrap-bank");
      if(oldBar)oldBar.remove();
      if(isAdminRoleV60()){
        const wrap=document.createElement("div");
        wrap.className="v60-admin-share-wrap-bank";
        wrap.innerHTML=buildAdminShareControlHtmlV60();
        const firstCard=bankPanel.querySelector(".card");
        if(firstCard&&firstCard.parentNode){
          firstCard.parentNode.insertBefore(wrap,firstCard);
        }else{
          bankPanel.prepend(wrap);
        }
      }
    }
  }catch(_){}

  // 2. Trong trang Quản trị (chỉ hiện cho Admin)
  try{
    const admPanel=document.getElementById("view-admin-panel");
    if(admPanel){
      const oldAdm=admPanel.querySelector(".v60-admin-share-wrap-adm");
      if(oldAdm)oldAdm.remove();
      if(isAdminRoleV60()){
        const wrap=document.createElement("div");
        wrap.className="v60-admin-share-wrap-adm";
        wrap.style.marginTop="10px";
        wrap.innerHTML=buildAdminShareControlHtmlV60();
        const navBar=admPanel.querySelector(".nav-crumb-bar");
        if(navBar&&navBar.parentNode){
          navBar.parentNode.insertBefore(wrap,navBar.nextSibling);
        }else{
          admPanel.prepend(wrap);
        }
      }
    }
  }catch(_){}
}

function injectSharedBankBadgeV60(){
  try{
    if(!isStaffRoleV60())return;
    const panel=document.getElementById("panel-bank");
    if(!panel||panel.classList.contains("hidden"))return;
    const sub=panel.querySelector(".panel-head-sub");
    if(!sub)return;
    const oldPill=sub.querySelector(".v60-shared-bank-pill");
    if(oldPill)oldPill.remove();

    const cfg=getShareConfigSyncV60();
    const g=String(global.selectedFolderGrade||"12");

    if(isTeacherRoleV60()&&cfg.enabled===false){
      const pill=document.createElement("span");
      pill.className="v60-shared-bank-pill";
      pill.style.cssText="display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:#fef2f2;border:1px solid #fca5a5;color:#991b1b;font-size:0.75rem;font-weight:700;";
      pill.textContent="🔒 Admin hiện đang tạm ngừng chia sẻ kho câu hỏi mở rộng";
      sub.appendChild(pill);
      return;
    }

    const sharedCnt=(global.ALL_QUESTIONS||[]).filter(function(q){
      return q&&String(q.grade)===g&&q._sharedFromAdminBank;
    }).length;
    if(sharedCnt>0){
      const pill=document.createElement("span");
      pill.className="v60-shared-bank-pill";
      pill.style.cssText="display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;font-size:0.75rem;font-weight:700;";
      pill.textContent="🤝 Kho dùng chung từ Admin (+"+sharedCnt+" câu"+(cfg.cutoffLabel&&cfg.cutoffTs?" • mốc "+cfg.cutoffLabel:"")+")";
      sub.appendChild(pill);
    }
  }catch(_){}
}

function installHooksV60(){
  if(typeof global.REGISTER_PUBLISHED_EXAMS==="function"&&!global.REGISTER_PUBLISHED_EXAMS._v60Wrapped){
    const origReg=global.REGISTER_PUBLISHED_EXAMS;
    const wrappedReg=function(){
      const r=origReg.apply(this,arguments);
      fetchRemoteShareConfigV60(false).then(function(){
        const added=hydrateAdminPublishedPoolsIntoBankV60(true);
        if(added>0)refreshBankOrMatrixUiIfVisibleV60();
      }).catch(function(){});
      return r;
    };
    wrappedReg._v60Wrapped=true;
    global.REGISTER_PUBLISHED_EXAMS=wrappedReg;
  }

  if(typeof global.openGradeFolder==="function"&&!global.openGradeFolder._v60Wrapped){
    const origOpen=global.openGradeFolder;
    const wrappedOpen=function(grade){
      const r=origOpen.apply(this,arguments);
      if(isStaffRoleV60()){
        ensureFullAdminSharedBankV60(grade).catch(function(){});
      }
      return r;
    };
    wrappedOpen._v60Wrapped=true;
    global.openGradeFolder=wrappedOpen;
  }

  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v60Wrapped){
    const origRender=global.renderQuestionBankTreePanel;
    const wrappedRender=function(){
      try{
        if(shouldShareAdminBankToCurrentUserV60()){
          hydrateAdminPublishedPoolsIntoBankV60(false);
        }else if(isTeacherRoleV60()){
          stripAdminSharedQuestionsFromRamV60();
        }
      }catch(_){}
      const r=origRender.apply(this,arguments);
      renderAdminShareControlBarsV60();
      injectSharedBankBadgeV60();
      if(isStaffRoleV60()){
        const g=String(global.selectedFolderGrade||"12");
        if(!_remoteCfgFetched||!_extraJsonLoadedGrades[g]){
          ensureFullAdminSharedBankV60(g).catch(function(){});
        }
      }
      return r;
    };
    wrappedRender._v60Wrapped=true;
    global.renderQuestionBankTreePanel=wrappedRender;
  }

  if(typeof global.openAdminManagementView==="function"&&!global.openAdminManagementView._v60Wrapped){
    const origAdm=global.openAdminManagementView;
    const wrappedAdm=function(){
      const r=origAdm.apply(this,arguments);
      fetchRemoteShareConfigV60(false).then(function(){
        renderAdminShareControlBarsV60();
      }).catch(function(){
        renderAdminShareControlBarsV60();
      });
      return r;
    };
    wrappedAdm._v60Wrapped=true;
    global.openAdminManagementView=wrappedAdm;
  }

  if(typeof global.openTeacherMatrixModal==="function"&&!global.openTeacherMatrixModal._v60Wrapped){
    const origMatrix=global.openTeacherMatrixModal;
    const wrappedMatrix=function(){
      const r=origMatrix.apply(this,arguments);
      fetchRemoteShareConfigV60(true).then(function(){
        return Promise.all(["10","11","12"].map(function(g){return ensureFullAdminSharedBankV60(g);}));
      }).catch(function(){});
      return r;
    };
    wrappedMatrix._v60Wrapped=true;
    global.openTeacherMatrixModal=wrappedMatrix;
  }

  if(typeof global.enterStaffPortal==="function"&&!global.enterStaffPortal._v60Wrapped){
    const origEnter=global.enterStaffPortal;
    const wrappedEnter=function(){
      const r=origEnter.apply(this,arguments);
      setTimeout(function(){
        if(isStaffRoleV60()){
          fetchRemoteShareConfigV60(true).then(function(){
            if(shouldShareAdminBankToCurrentUserV60()){
              return Promise.all(["10","11","12"].map(function(g){return ensureFullAdminSharedBankV60(g);}));
            }else if(isTeacherRoleV60()){
              stripAdminSharedQuestionsFromRamV60();
              refreshBankOrMatrixUiIfVisibleV60();
            }
          }).catch(function(){});
        }
      },250);
      return r;
    };
    wrappedEnter._v60Wrapped=true;
    global.enterStaffPortal=wrappedEnter;
  }

  if(typeof global.otapIsSharedResourceAllowed==="function"&&!global.otapIsSharedResourceAllowed._v60Wrapped){
    const origAllow=global.otapIsSharedResourceAllowed;
    const wrappedAllow=function(resKey,gradeStr){
      if(resKey==="bank"&&isTeacherRoleV60()){
        return true;
      }
      return origAllow.apply(this,arguments);
    };
    wrappedAllow._v60Wrapped=true;
    global.otapIsSharedResourceAllowed=wrappedAllow;
  }
}

installHooksV60();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installHooksV60();
    fetchRemoteShareConfigV60(false).then(function(){
      try{hydrateAdminPublishedPoolsIntoBankV60(false);}catch(_){}
    }).catch(function(){});
  });
}else{
  fetchRemoteShareConfigV60(false).then(function(){
    try{hydrateAdminPublishedPoolsIntoBankV60(false);}catch(_){}
  }).catch(function(){});
}

global.OTAP_V60={
  version:"66.0-admin-share-bank-toggle",
  getShareConfig:getShareConfigSyncV60,
  fetchRemoteShareConfig:fetchRemoteShareConfigV60,
  setAdminShareState:adminSetBankShareStateV60,
  hydrateAdminPools:hydrateAdminPublishedPoolsIntoBankV60,
  ensureFullBankForGrade:ensureFullAdminSharedBankV60
};
})(window);
