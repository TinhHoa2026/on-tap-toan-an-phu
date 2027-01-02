(function(global){
"use strict";

const ALLOWED_ROOT_FILES=new Set(["index.html","danh_sach_de_thi.json","danh_sach_de_thi.js"]);
const ALLOWED_PREFIXES=["css/","js/","du-lieu/","data/","ngan-hang-de/",".github/workflows/"];

function escH(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function setLog(msg,isErr){
  const el=document.getElementById("ocu-status");
  if(!el)return;
  el.style.color=isErr?"#dc2626":"#0f766e";
  el.innerHTML=msg;
}
function setProg(pct){
  const fill=document.getElementById("ocu-prog-fill");
  const txt=document.getElementById("ocu-prog-pct");
  const wrap=document.getElementById("ocu-prog-wrap");
  if(wrap)wrap.classList.remove("hidden");
  if(fill)fill.style.width=`${Math.max(0,Math.min(100,pct))}%`;
  if(txt)txt.textContent=`${Math.max(0,Math.min(100,pct))}%`;
}

function getGhConfig(){
  let saved={repo:"TinhHoa2026/on-tap-toan-an-phu",token:""};
  try{saved={...saved,...JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}")};}catch(_){}
  const repoInp=document.getElementById("ocu-repo")?.value?.trim();
  const tokInp=document.getElementById("ocu-token")?.value?.trim();
  const repo=repoInp||saved.repo||"TinhHoa2026/on-tap-toan-an-phu";
  const token=tokInp||saved.token||"";
  return{repo,token};
}

function normalizeZipEntries(rawMap){
  const names=Object.keys(rawMap).filter(n=>n&&!n.startsWith("__MACOSX/")&&!/(?:^|\/)(?:\.DS_Store|Thumbs\.db)$/i.test(n));
  // Auto-strip single top-level wrapper folder (e.g. "V33/index.html" -> "index.html")
  const topDirs=new Set(names.map(n=>n.includes("/")?n.split("/")[0]:""));
  let stripPrefix="";
  if(topDirs.size===1){
    const only=[...topDirs][0];
    if(only&&!ALLOWED_PREFIXES.includes(only+"/")&&only!==".github"){
      stripPrefix=only+"/";
    }
  }
  const out=[];
  for(const origName of names){
    const rel=stripPrefix&&origName.startsWith(stripPrefix)?origName.slice(stripPrefix.length):origName;
    if(!rel||rel.includes(".."))continue;
    const ok=ALLOWED_ROOT_FILES.has(rel)||ALLOWED_PREFIXES.some(pf=>rel.startsWith(pf));
    if(!ok)continue;
    out.push({path:rel,content:rawMap[origName]});
  }
  return out;
}

function validateExtractedFiles(files){
  const errors=[];
  if(!files.length){errors.push("Gói ZIP không chứa tệp web hợp lệ nào (index.html, css/, js/, du-lieu/, data/).");return errors;}
  for(const f of files){
    const p=f.path,txt=String(f.content||"");
    if(p.endsWith(".js")){
      try{new Function(txt);}catch(err){errors.push(`Lỗi cú pháp JS trong ${p}: ${err.message}`);}
    }else if(p.endsWith(".json")){
      try{JSON.parse(txt);}catch(err){errors.push(`Lỗi cú pháp JSON trong ${p}: ${err.message}`);}
    }else if(p==="index.html"){
      if(!/<!DOCTYPE\s+html>/i.test(txt)||!/<\/html>/i.test(txt)){
        errors.push("index.html thiếu thẻ <!DOCTYPE html> hoặc </html>.");
      }
    }
  }
  return errors;
}

async function ghApi(url,token,method,bodyObj){
  const resp=await fetch(url,{
    method:method||"GET",
    headers:{
      "Accept":"application/vnd.github+json",
      "Authorization":"Bearer "+token,
      "Content-Type":"application/json"
    },
    body:bodyObj?JSON.stringify(bodyObj):undefined
  });
  const txt=await resp.text();
  let json={};
  try{json=txt?JSON.parse(txt):{};}catch(_){}
  if(!resp.ok){
    const e=new Error(`GitHub API ${resp.status}: ${json.message||txt.slice(0,160)}`);
    e.status=resp.status;
    throw e;
  }
  return json;
}

async function commitTreeAtomic(repo,token,files,commitMsg){
  const apiBase=`https://api.github.com/repos/${repo}`;
  const refData=await ghApi(`${apiBase}/git/ref/heads/main`,token,"GET");
  const headSha=refData?.object?.sha;
  if(!headSha)throw new Error("Không lấy được mã commit hiện tại của nhánh main.");
  const headCommit=await ghApi(`${apiBase}/git/commits/${headSha}`,token,"GET");
  const baseTreeSha=headCommit?.tree?.sha;
  if(!baseTreeSha)throw new Error("Không lấy được base_tree của nhánh main.");

  const treeItems=[];
  for(let i=0;i<files.length;i++){
    const f=files[i];
    setProg(22+Math.round(((i+1)/files.length)*48));
    setLog(`☁️ Đang tải tệp ${i+1}/${files.length}: <b>${escH(f.path)}</b>...`);
    const blob=await ghApi(`${apiBase}/git/blobs`,token,"POST",{content:f.content,encoding:"utf-8"});
    treeItems.push({path:f.path,mode:"100644",type:"blob",sha:blob.sha});
  }
  setProg(76);
  setLog("🌳 Đang gom toàn bộ tệp vào 1 Commit nguyên tử duy nhất...");
  const newTree=await ghApi(`${apiBase}/git/trees`,token,"POST",{base_tree:baseTreeSha,tree:treeItems});
  setProg(86);
  const newCommit=await ghApi(`${apiBase}/git/commits`,token,"POST",{
    message:commitMsg,
    tree:newTree.sha,
    parents:[headSha]
  });
  setProg(94);
  await ghApi(`${apiBase}/git/refs/heads/main`,token,"PATCH",{sha:newCommit.sha,force:false});
  return newCommit.sha;
}

let _countdownTimer=null;
function startDeployCountdown(commitSha,zipName,skippedWf){
  let sec=45;
  clearInterval(_countdownTimer);
  const renderTick=()=>{
    const wfNote=skippedWf?`<div style="margin-top:4px;color:#92400e;font-size:0.78rem;">ℹ️ Lưu ý: Tệp <code>.github/workflows/</code> đã bỏ qua do GitHub Token chưa bật quyền <b>workflow</b> (nếu thầy đã tạo workflow ở V31 thì không cần làm gì thêm).</div>`:"";
    if(sec>0){
      setLog(`✅ <b>CẬP NHẬT 1 CHẠM THÀNH CÔNG!</b> (${escH(zipName)} · Commit <code>${commitSha.slice(0,7)}</code>)<br>⏳ Đang chờ GitHub Pages dựng web mới: <b>${sec}s</b> <button type="button" class="btn btn-success btn-sm" style="margin-left:8px;padding:2px 9px;font-size:0.76rem;" onclick="window.location.reload(true)">🔄 Tải lại ngay</button>${wfNote}`);
      sec--;
    }else{
      clearInterval(_countdownTimer);
      setLog(`🎉 <b>Đã dựng xong bản mới!</b> Bấm <button type="button" class="btn btn-success btn-sm" style="padding:2px 9px;font-size:0.76rem;" onclick="window.location.reload(true)">🔄 Tải lại trang</button> để sử dụng ngay.${wfNote}`);
    }
  };
  renderTick();
  _countdownTimer=setInterval(renderTick,1000);
}

async function runOneClickZipUpdate(){
  if(global.currentUser&&global.currentUser.role!=="admin"){alert("⛔ Chỉ Admin mới được phép cập nhật tệp hệ thống (index.html, js/, css/) để bảo vệ web an toàn.");return;}
  const inp=document.getElementById("ocu-zip-file");
  const btn=document.getElementById("btn-ocu-run");
  const file=inp?.files?.[0];
  if(!file||!/\.zip$/i.test(file.name)){alert("Thầy vui lòng chọn đúng 1 tệp cập nhật đuôi .zip (ví dụ V33.zip).");return;}
  const {repo,token}=getGhConfig();
  if(!token){alert("Chưa có GitHub Token. Thầy dán GitHub Token vào ô hoặc lưu trong mục Phát hành trước nhé.");document.getElementById("ocu-token")?.focus();return;}
  if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)){alert("Tên kho GitHub không hợp lệ (định dạng chuẩn: TinhHoa2026/on-tap-toan-an-phu).");return;}

  // Save config cleanly if typed inline
  try{
    const prev=JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}");
    const merged={repo,token};
    if(merged.token!==prev.token||merged.repo!==prev.repo){
      if(typeof global.safeLocalSet==="function")global.safeLocalSet("GH_SYNC_CFG",JSON.stringify(merged));
      else localStorage.setItem("GH_SYNC_CFG",JSON.stringify(merged));
    }
  }catch(_){}

  if(btn)btn.disabled=true;
  setProg(6);
  setLog("⏳ Đang nạp thư viện giải nén JSZip...");
  try{
    const okZip=typeof global.otapEnsureVendorLib==="function"?await global.otapEnsureVendorLib("jszip"):Boolean(global.JSZip);
    if(!okZip||typeof global.JSZip==="undefined")throw new Error("Không tải được JSZip. Kiểm tra kết nối mạng.");
    setProg(12);
    setLog(`📦 Đang giải nén & kiểm định 0 lỗi cho <b>${escH(file.name)}</b>...`);
    const zip=await global.JSZip.loadAsync(await file.arrayBuffer());
    const rawMap={};
    const names=Object.keys(zip.files);
    for(const nm of names){
      const entry=zip.files[nm];
      if(!entry||entry.dir)continue;
      rawMap[nm]=await entry.async("string");
    }
    const files=normalizeZipEntries(rawMap);
    const valErrs=validateExtractedFiles(files);
    if(valErrs.length>0){
      throw new Error("ĐÃ KHÓA CẬP NHẬT VÌ PHÁT HIỆN LỖI:<br>• "+valErrs.map(escH).join("<br>• "));
    }
    setProg(20);
    setLog(`🛡️ Kiểm định vượt qua 100% (${files.length} tệp sạch cú pháp JS/JSON/HTML). Bắt đầu đẩy 1 commit lên <b>${escH(repo)}</b>...`);
    const commitMsg=`chore(release): 1-click atomic update from ${file.name} (${files.length} files)`;
    let sha="",skippedWf=false;
    try{
      sha=await commitTreeAtomic(repo,token,files,commitMsg);
    }catch(pushErr){
      const hasWf=files.some(f=>f.path.startsWith(".github/workflows/"));
      if(hasWf&&(pushErr.status===404||pushErr.status===422||/workflow/i.test(pushErr.message))){
        skippedWf=true;
        const webOnly=files.filter(f=>!f.path.startsWith(".github/workflows/"));
        setLog("⚠️ Token chưa bật quyền workflow — đang tự động đẩy toàn bộ tệp web chính...");
        sha=await commitTreeAtomic(repo,token,webOnly,commitMsg+" [skip workflow]");
      }else{
        throw pushErr;
      }
    }
    setProg(100);
    startDeployCountdown(sha,file.name,skippedWf);
  }catch(err){
    setProg(0);
    setLog(`❌ Cập nhật thất bại: ${err.message||err}`,true);
  }finally{
    if(btn)btn.disabled=false;
  }
}

function hydrateUi(){
  const cfg=getGhConfig();
  const rEl=document.getElementById("ocu-repo");
  const tEl=document.getElementById("ocu-token");
  if(rEl&&!rEl.value)rEl.value=cfg.repo;
  if(tEl&&!tEl.value&&cfg.token)tEl.value=cfg.token;
}

global.OTAP_ONE_CLICK_UPDATER={
  version:"1.0-v33-atomic-git-api",
  hydrateUi,
  normalizeZipEntries,
  validateExtractedFiles,
  runOneClickZipUpdate
};
})(window);
