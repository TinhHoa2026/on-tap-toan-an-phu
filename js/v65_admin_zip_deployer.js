(function(global){
"use strict";

/* =========================================================================
   V73 — CÔNG CỤ QUẢN TRỊ: CÀI ĐÈ TRỌN GÓI FILE .ZIP LÊN GITHUB (1 COMMIT DUY NHẤT)
   - Dành riêng cho tài khoản Admin trong trang 🛡️ Quản trị.
   - Admin chỉ cần chọn file .zip bản cập nhật (VD: V73_...zip):
     • Tự giải nén bằng JSZip trên trình duyệt, liệt kê toàn bộ file (index.html,
       js/v49..v65.js, ...).
     • Dùng GitHub Git Data API (Blobs → Tree → Commit → Update Ref) để GHI ĐÈ
       100% tất cả file trùng đường dẫn trong ĐÚNG 1 COMMIT duy nhất — không bao
       giờ sót file như v50 hay v59 khi kéo thả thủ công!
   ========================================================================= */

let _v73ParsedEntries=[];
let _v73ZipFileName="";

function isAdminOnlyV73(){
  return Boolean(global.currentUser&&global.currentUser.role==="admin");
}

function getGhCfgV73(){
  let saved={};
  try{saved=JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}")||{};}catch(_){}
  const repo=(document.getElementById("gh-sync-repo")&&document.getElementById("gh-sync-repo").value||saved.repo||"TinhHoa2026/on-tap-toan-an-phu").trim();
  const token=(document.getElementById("gh-sync-token")&&document.getElementById("gh-sync-token").value||saved.token||"").trim();
  return {repo:repo,token:token};
}

function bytesToBase64V73(u8){
  let bin="";
  const chunk=0x8000;
  for(let i=0;i<u8.length;i+=chunk){
    bin+=String.fromCharCode.apply(null,u8.subarray(i,i+chunk));
  }
  return btoa(bin);
}

function normalizeZipEntriesV73(rawFiles){
  // Lọc bỏ thư mục, __MACOSX, .DS_Store và chuẩn hóa dấu gạch chéo '/'
  let list=rawFiles.filter(function(f){
    if(!f||f.dir)return false;
    const p=String(f.path||"").replace(/\\/g,"/").replace(/^\/+/,"");
    if(!p||p.startsWith("__MACOSX/")||p.endsWith("/.DS_Store")||p===".DS_Store")return false;
    return true;
  }).map(function(f){
    return {
      path:String(f.path||"").replace(/\\/g,"/").replace(/^\/+/,""),
      entry:f.entry
    };
  });

  // Nếu toàn bộ file nằm lồng trong 1 thư mục gốc duy nhất (VD: V73_xxx/index.html) thì tự bóc vỏ thư mục đó
  if(list.length>0){
    const firstSegs=new Set(list.map(function(x){
      const idx=x.path.indexOf("/");
      return idx>0?x.path.slice(0,idx):"";
    }));
    const hasRootFile=list.some(function(x){return x.path.indexOf("/")===-1;});
    if(!hasRootFile&&firstSegs.size===1){
      const prefix=[...firstSegs][0]+"/";
      if(prefix!=="js/"&&prefix!=="ngan-hang-de/"&&prefix!=="bai-giang/"&&prefix!=="tai-nguyen/"){
        list=list.map(function(x){return {path:x.path.slice(prefix.length),entry:x.entry};});
      }
    }
  }
  return list;
}

async function handleAdminZipFileSelectV73(ev){
  if(!isAdminOnlyV73()){
    alert("Chỉ Admin mới có quyền sử dụng công cụ cài đặt gói ZIP.");
    return;
  }
  const file=ev&&ev.target&&ev.target.files&&ev.target.files[0];
  const stEl=document.getElementById("v73-zip-status");
  const listEl=document.getElementById("v73-zip-file-list");
  const deployBtn=document.getElementById("v73-btn-deploy-zip");
  _v73ParsedEntries=[];
  _v73ZipFileName="";
  if(deployBtn)deployBtn.classList.add("hidden");
  if(listEl)listEl.innerHTML="";
  if(!file)return;

  if(stEl){stEl.style.color="#0369a1";stEl.textContent="⏳ Đang đọc và kiểm tra gói ZIP: "+file.name+"...";}
  try{
    if(typeof global.otapEnsureVendorLib==="function"){
      await global.otapEnsureVendorLib("jszip");
    }
    if(typeof global.JSZip==="undefined"){
      throw new Error("Không tải được thư viện JSZip. Thầy kiểm tra kết nối mạng rồi thử lại.");
    }
    const buf=await file.arrayBuffer();
    const zip=await global.JSZip.loadAsync(buf);
    const rawFiles=[];
    zip.forEach(function(relPath,zipEntry){
      rawFiles.push({path:relPath,dir:zipEntry.dir,entry:zipEntry});
    });
    const cleanList=normalizeZipEntriesV73(rawFiles);
    if(!cleanList.length){
      throw new Error("Gói ZIP không chứa file hợp lệ nào.");
    }

    const loaded=[];
    let totalBytes=0;
    for(let i=0;i<cleanList.length;i++){
      const item=cleanList[i];
      const u8=await item.entry.async("uint8array");
      totalBytes+=u8.length;
      loaded.push({path:item.path,bytes:u8,size:u8.length});
    }
    _v73ParsedEntries=loaded;
    _v73ZipFileName=file.name;

    if(stEl){
      stEl.style.color="#065f46";
      stEl.innerHTML="✅ Đã giải nén sẵn sàng <b>"+loaded.length+" file</b> (~"+Math.round(totalBytes/1024)+" KB) từ <b>"+file.name+"</b>. Bấm nút bên dưới để <b>ghi đè 100% tất cả file trùng</b> lên GitHub trong 1 commit duy nhất!";
    }
    if(listEl){
      listEl.innerHTML="<div style='max-height:170px;overflow-y:auto;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;font-size:0.79rem;font-family:monospace;line-height:1.55;'>"
        +loaded.map(function(f,idx){
          return "<div>"+(idx+1)+". <b style='color:#1d4ed8;'>"+f.path.replace(/</g,"&lt;")+"</b> <span style='color:#64748b;'>("+Math.max(1,Math.round(f.size/1024))+" KB)</span></div>";
        }).join("")
        +"</div>";
    }
    if(deployBtn){
      deployBtn.classList.remove("hidden");
      deployBtn.textContent="🚀 Cài đè toàn bộ "+loaded.length+" file lên GitHub (1 chạm)";
    }
  }catch(err){
    if(stEl){stEl.style.color="#dc2626";stEl.textContent="❌ Lỗi đọc file ZIP: "+(err&&err.message?err.message:String(err));}
  }
}

async function ghApiFetchV73(url,token,method,bodyObj){
  const opts={
    method:method||"GET",
    headers:{
      "Authorization":"Bearer "+token,
      "Accept":"application/vnd.github+json"
    }
  };
  if(bodyObj!==undefined){
    opts.headers["Content-Type"]="application/json";
    opts.body=JSON.stringify(bodyObj);
  }
  const resp=await fetch(url,opts);
  if(!resp.ok){
    const txt=await resp.text();
    throw new Error("GitHub HTTP "+resp.status+": "+txt.slice(0,160));
  }
  return resp.json();
}

async function deployLoadedZipToGitHubV73(){
  if(!isAdminOnlyV73()){
    alert("Chỉ tài khoản Admin mới có quyền cài đè hệ thống lên GitHub.");
    return;
  }
  if(!_v73ParsedEntries.length){
    alert("Thầy hãy chọn file .zip cập nhật trước.");
    return;
  }
  const gh=getGhCfgV73();
  if(!gh.token){
    if(typeof global.openSyncCenterModal==="function"){
      global.openSyncCenterModal("🔑 Để cài đè trọn gói ZIP tự động lên GitHub, thầy hãy dán <b>GitHub Token</b> vào ô Cách 1 rồi bấm Lưu, sau đó quay lại bấm Cài đè ZIP.");
    }else{
      alert("⚠️ Chưa có GitHub Token. Thầy hãy nhập GitHub Token trong mục Đồng bộ GitHub trước.");
    }
    return;
  }

  if(!confirm("🚀 XÁC NHẬN CÀI ĐÈ TRỌN GÓI "+_v73ParsedEntries.length+" FILE TỪ \""+_v73ZipFileName+"\" LÊN GITHUB ("+gh.repo+")?\n\n• Toàn bộ file trùng tên (kể cả index.html, js/v50, js/v59...) sẽ được GHI ĐÈ 100% trong ĐÚNG 1 COMMIT duy nhất.\n• Không bao giờ bị sót file như khi upload thủ công."))return;

  const btn=document.getElementById("v73-btn-deploy-zip");
  const stEl=document.getElementById("v73-zip-status");
  if(btn){btn.disabled=true;btn.textContent="⏳ Đang đẩy đè lên GitHub...";}

  try{
    const baseApi="https://api.github.com/repos/"+gh.repo;
    // 1. Lấy nhánh mặc định & commit HEAD mới nhất
    if(stEl){stEl.style.color="#0369a1";stEl.textContent="⏳ Bước 1/4: Đang kết nối kho "+gh.repo+"...";}
    const repoInfo=await ghApiFetchV73(baseApi,gh.token,"GET");
    const branch=(repoInfo&&repoInfo.default_branch)||"main";
    const refData=await ghApiFetchV73(baseApi+"/git/ref/heads/"+encodeURIComponent(branch),gh.token,"GET");
    const headCommitSha=refData.object.sha;
    const commitData=await ghApiFetchV73(baseApi+"/git/commits/"+headCommitSha,gh.token,"GET");
    const baseTreeSha=commitData.tree.sha;

    // 2. Tạo blob cho từng file (chạy song song từng lô 4 file để nhanh & ổn định)
    const treeItems=[];
    const total=_v73ParsedEntries.length;
    for(let i=0;i<total;i+=4){
      const slice=_v73ParsedEntries.slice(i,i+4);
      if(stEl){stEl.textContent="⏳ Bước 2/4: Đang tải lên "+Math.min(i+slice.length,total)+"/"+total+" file ("+slice.map(function(x){return x.path;}).join(", ")+")...";}
      const results=await Promise.all(slice.map(async function(item){
        const b64=bytesToBase64V73(item.bytes);
        const blobRes=await ghApiFetchV73(baseApi+"/git/blobs",gh.token,"POST",{content:b64,encoding:"base64"});
        return {path:item.path,mode:"100644",type:"blob",sha:blobRes.sha};
      }));
      results.forEach(function(r){treeItems.push(r);});
    }

    // 3. Tạo Git Tree mới ghi đè toàn bộ đường dẫn trong ZIP
    if(stEl){stEl.textContent="⏳ Bước 3/4: Đang đóng gói cây thư mục ghi đè "+total+" file...";}
    const newTree=await ghApiFetchV73(baseApi+"/git/trees",gh.token,"POST",{
      base_tree:baseTreeSha,
      tree:treeItems
    });

    // 4. Tạo 1 commit duy nhất & cập nhật nhánh
    if(stEl){stEl.textContent="⏳ Bước 4/4: Đang phát hành 1 commit nguyên tử lên nhánh "+branch+"...";}
    const nowLbl=new Date().toLocaleString("vi-VN");
    const newCommit=await ghApiFetchV73(baseApi+"/git/commits",gh.token,"POST",{
      message:"Cai de tron goi "+_v73ZipFileName+" ("+total+" file) - "+nowLbl,
      tree:newTree.sha,
      parents:[headCommitSha]
    });
    await ghApiFetchV73(baseApi+"/git/refs/heads/"+encodeURIComponent(branch),gh.token,"PATCH",{
      sha:newCommit.sha,
      force:false
    });

    if(stEl){
      stEl.style.color="#065f46";
      stEl.innerHTML="✅ <b>CÀI ĐÈ THÀNH CÔNG "+total+"/"+total+" FILE</b> từ <b>"+_v73ZipFileName+"</b> lên nhánh <code>"+branch+"</code> (1 commit duy nhất)! Chờ ~45–60 giây để GitHub Pages cập nhật rồi bấm <b>Ctrl + F5</b>.";
    }
    alert("✅ CÀI ĐÈ THÀNH CÔNG "+total+"/"+total+" FILE TỪ GÓI \""+_v73ZipFileName+"\" LÊN GITHUB!\n\n• Đã ghi đè 100% mọi file trùng trong đúng 1 commit duy nhất.\n• Thầy chờ ~45–60 giây để GitHub Pages xuất bản xong rồi bấm Ctrl + F5 nhé!");
  }catch(err){
    if(stEl){stEl.style.color="#dc2626";stEl.textContent="❌ Lỗi cài đè ZIP lên GitHub: "+(err&&err.message?err.message:String(err));}
    alert("❌ Lỗi cài đè ZIP lên GitHub:\n"+(err&&err.message?err.message:String(err))+"\n\nThầy kiểm tra lại GitHub Token (phải có quyền repo/contents) rồi thử lại.");
  }finally{
    if(btn){btn.disabled=false;btn.textContent="🚀 Cài đè toàn bộ "+_v73ParsedEntries.length+" file lên GitHub (1 chạm)";}
  }
}

function mountAdminZipDeployerBoxV73(){
  if(!isAdminOnlyV73())return;
  const admPanel=document.getElementById("view-admin-panel");
  if(!admPanel||document.getElementById("v73-admin-zip-card"))return;

  const card=document.createElement("div");
  card.id="v73-admin-zip-card";
  card.className="card";
  card.style.cssText="margin-top:10px;padding:14px 16px;background:linear-gradient(135deg,#f0f9ff,#ecfdf5);border:1.5px solid #38bdf8;";
  card.innerHTML=
    "<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;'>"
      +"<div>"
        +"<h3 style='margin:0;color:#0369a1;font-size:0.98rem;'>📦 CÀI ĐÈ GÓI CẬP NHẬT (.ZIP) LÊN GITHUB — 1 CHẠM (CHỐNG SÓT FILE)</h3>"
        +"<div style='font-size:0.8rem;color:#334155;margin-top:2px;'>Chọn file <code>V73_...zip</code> → Web tự giải nén &amp; <b>ghi đè 100% mọi file trùng</b> (<code>index.html</code>, <code>js/v50</code>, <code>js/v59</code>...) trong đúng 1 commit duy nhất trên GitHub.</div>"
      +"</div>"
    +"</div>"
    +"<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;'>"
      +"<input type='file' id='v73-zip-file-input' accept='.zip' style='max-width:320px;background:#fff;padding:5px 8px;border:1px solid #94a3b8;border-radius:7px;font-size:0.82rem;'>"
      +"<button type='button' id='v73-btn-deploy-zip' class='btn btn-success btn-sm hidden' style='font-weight:800;' onclick='window.OTAP_V73.deployZipNow()'>🚀 Cài đè lên GitHub</button>"
    +"</div>"
    +"<div id='v73-zip-status' style='font-size:0.82rem;font-weight:600;margin-top:8px;color:#475569;'></div>"
    +"<div id='v73-zip-file-list' style='margin-top:6px;'></div>";

  const shareBar=admPanel.querySelector(".v60-admin-share-wrap-adm");
  const navBar=admPanel.querySelector(".nav-crumb-bar");
  const anchor=shareBar||navBar;
  if(anchor&&anchor.parentNode){
    anchor.parentNode.insertBefore(card,anchor.nextSibling);
  }else{
    admPanel.prepend(card);
  }

  const inp=document.getElementById("v73-zip-file-input");
  if(inp)inp.addEventListener("change",handleAdminZipFileSelectV73);
}

function installV73Hooks(){
  if(typeof global.openAdminManagementView==="function"&&!global.openAdminManagementView._v73Wrapped){
    const origOpenAdm=global.openAdminManagementView;
    const wrappedOpenAdm=function(){
      const r=origOpenAdm.apply(this,arguments);
      setTimeout(mountAdminZipDeployerBoxV73,60);
      return r;
    };
    wrappedOpenAdm._v73Wrapped=true;
    global.openAdminManagementView=wrappedOpenAdm;
  }
}

installV73Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV73Hooks();
    mountAdminZipDeployerBoxV73();
  });
}else{
  mountAdminZipDeployerBoxV73();
}

global.OTAP_V73={
  version:"73.0-admin-zip-deployer",
  deployZipNow:deployLoadedZipToGitHubV73
};
})(window);
