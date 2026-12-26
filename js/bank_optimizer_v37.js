(function(global){
"use strict";

function escH(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function setSmMsg(html,isErr){
  const el=document.getElementById("sm-v37-result")||document.getElementById("sm-opt-result");
  if(!el)return;
  el.style.color=isErr?"#dc2626":"#065f46";
  el.innerHTML=html;
}
function getGhCfg(){
  let cfg={repo:"TinhHoa2026/on-tap-toan-an-phu",token:""};
  try{cfg={...cfg,...JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}")};}catch(_){}
  return{
    repo:String(cfg.repo||"TinhHoa2026/on-tap-toan-an-phu").trim(),
    token:String(cfg.token||"").trim()
  };
}
function estBytes(val){try{return new Blob([typeof val==="string"?val:JSON.stringify(val)]).size;}catch(_){return JSON.stringify(val||"").length;}}

/* --- 1. PURGE BROKEN WMF/EMF + AUTO-CANVAS PNG & COMPRESS REAL IMAGES TO WEBP --- */
async function cleanFieldMedia(rawStr,stats){
  if(typeof rawStr!=="string"||!rawStr||rawStr.indexOf("<img")===-1)return rawStr;
  let out=rawStr;
  out=out.replace(/<img\b[^>]*src=["']data:image\/(?:x-wmf|wmf|x-emf|emf|tiff)[^"']*["'][^>]*>/gi,()=>{
    stats.wmfRemoved++;
    return'<span class="mt-wmf-fallback">[Công thức MathType]</span>';
  });
  const hasDiagTag=/\[(?:DIAGRAM|WEB_MODEL)\s*:/i.test(out);
  if(hasDiagTag){
    out=out.replace(/<img\b[^>]*src=["']data:image\/png;base64,[^"']{4000,}["'][^>]*>/gi,()=>{
      stats.autoPngRemoved++;
      return"";
    });
  }
  out=out.replace(/<img\b[^>]*src=["']data:image\/png;base64,[^"']{4000,}["'][^>]*alt=["'](?:Đồ thị hàm số|Bảng biến thiên|Bảng phân bố tần số ghép nhóm|Hình minh họa bài toán thực tế|Hình vẽ giả thuyết|Hình minh họa lời giải)["'][^>]*>/gi,()=>{
    stats.autoPngRemoved++;
    return"";
  });
  if(typeof global.compressImageDataUrl==="function"){
    const imgRx=/(<img\b[^>]*\bsrc=["'])(data:image\/(?:png|jpeg|jpg|webp|gif);base64,[^"']{18000,})(["'][^>]*>)/gi;
    const matches=[...out.matchAll(imgRx)];
    for(const m of matches){
      const oldSrc=m[2];
      try{
        const nextSrc=await global.compressImageDataUrl(oldSrc,640,0.68);
        if(nextSrc&&nextSrc.length<oldSrc.length*0.92){
          out=out.replace(oldSrc,()=>nextSrc);
          stats.webpCompressed++;
        }
      }catch(_){}
    }
  }
  return out;
}

async function runBankMediaPurgeAndCompress(){
  const btn=document.getElementById("btn-sm-v37-purge");
  if(btn){btn.disabled=true;btn.textContent="⏳ Đang lọc & nén...";}
  setSmMsg("⏳ Đang quét toàn bộ Ngân hàng câu hỏi để lọc ảnh WMF/EMF rác & nén ảnh thật sang WebP (giữ 100% câu hỏi)...");
  try{
    const saved=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
    const beforeBytes=estBytes(saved);
    const stats={wmfRemoved:0,autoPngRemoved:0,webpCompressed:0,questionsTouched:0};
    const nextSaved=[];
    for(const rawQ of (Array.isArray(saved)?saved:[])){
      if(!rawQ||typeof rawQ!=="object")continue;
      const q=typeof global.otapCompactQuestionForStorage==="function"?global.otapCompactQuestionForStorage(rawQ):{...rawQ};
      const prevLen=JSON.stringify(q).length;
      if(typeof q.q==="string")q.q=await cleanFieldMedia(q.q,stats);
      if(typeof q.solution==="string")q.solution=await cleanFieldMedia(q.solution,stats);
      if(Array.isArray(q.options)){
        const opts=[];for(const o of q.options)opts.push(typeof o==="string"?await cleanFieldMedia(o,stats):o);
        q.options=opts;
      }
      if(Array.isArray(q.statements)){
        const sts=[];for(const st of q.statements)sts.push(st&&typeof st.text==="string"?{...st,text:await cleanFieldMedia(st.text,stats)}:st);
        q.statements=sts;
      }
      if(JSON.stringify(q).length!==prevLen)stats.questionsTouched++;
      nextSaved.push(q);
    }
    if(nextSaved.length>0&&typeof global.otapWriteJson==="function"){
      global.otapWriteJson("CUSTOM_WORD_QUESTIONS",nextSaved);
      if(typeof global.REGISTER_QUESTIONS==="function")global.REGISTER_QUESTIONS(nextSaved,{overrideExisting:true});
    }
    const afterBytes=estBytes(nextSaved);
    const beforeKB=Math.round(beforeBytes/1024);
    const afterKB=Math.round(afterBytes/1024);
    const pct=beforeBytes>0?Math.max(0,Math.round(((beforeBytes-afterBytes)/beforeBytes)*100)):0;
    if(typeof global.renderStorageManagerModalContent==="function")global.renderStorageManagerModalContent();
    setSmMsg(`✅ <b>Đã giữ nguyên 100% (${nextSaved.length} câu)!</b> • Dung lượng: <b>${beforeKB.toLocaleString("vi-VN")} KB → ${afterKB.toLocaleString("vi-VN")} KB</b> (giảm <b>${pct}%</b>) • Gỡ <b>${stats.wmfRemoved}</b> ảnh WMF hỏng, <b>${stats.autoPngRemoved}</b> PNG thừa, nén <b>${stats.webpCompressed}</b> ảnh thật sang WebP (${stats.questionsTouched} câu tối ưu).`);
  }catch(err){
    setSmMsg(`❌ Lỗi nén lọc ảnh rác: ${escH(err.message||err)}`,true);
  }finally{
    if(btn){btn.disabled=false;btn.textContent="🧹 Quét & Nén ảnh rác";}
  }
}

/* --- 2. SPLIT QUESTION BANK INTO LIGHTWEIGHT PER-GRADE/CHAPTER JSON FILES --- */
function buildSplitBankFilesMap(){
  const delSet=typeof global.getDeletedBankQuestionIdsSet==="function"?global.getDeletedBankQuestionIdsSet():new Set();
  const byId=new Map();
  const saved=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
  const allSrc=[...(Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[]),...(Array.isArray(saved)?saved:[])];
  allSrc.forEach(q=>{
    if(!q||typeof q!=="object"||!q.id||delSet.has(q.id))return;
    const compact=typeof global.otapCompactQuestionForStorage==="function"?global.otapCompactQuestionForStorage(q):{...q};
    byId.set(String(compact.id),compact);
  });
  const grouped={};
  byId.forEach(q=>{
    const g=["10","11","12"].includes(String(q.grade))?String(q.grade):"12";
    const ch=String(q.chapterId||`T${g}_OTHER`).replace(/[^A-Za-z0-9_-]/g,"_");
    if(!grouped[g])grouped[g]={};
    if(!grouped[g][ch])grouped[g][ch]=[];
    grouped[g][ch].push(q);
  });
  const files=[];
  const manifest={version:"1.0",updatedAt:new Date().toISOString(),totalQuestions:byId.size,grades:{}};
  ["10","11","12"].forEach(g=>{
    const chMap=grouped[g]||{};
    manifest.grades[g]=[];
    Object.keys(chMap).sort().forEach(ch=>{
      const arr=chMap[ch];
      const relPath=`ngan-hang-de/khoi-${g}/${ch}.json`;
      const content=JSON.stringify(arr);
      const kb=Math.max(1,Math.round(estBytes(content)/1024));
      files.push({path:relPath,content,kb,count:arr.length});
      manifest.grades[g].push({chapterId:ch,path:relPath,count:arr.length,kb});
    });
  });
  const mPath="ngan-hang-de/index_manifest.json";
  files.unshift({path:mPath,content:JSON.stringify(manifest,null,2),kb:Math.max(1,Math.round(estBytes(manifest)/1024)),count:byId.size});
  return{files,manifest};
}

async function exportSplitBankZipByGradeChapter(){
  setSmMsg("⏳ Đang đóng gói Ngân hàng câu hỏi tách nhẹ theo Khối–Chương...");
  try{
    const okZip=typeof global.otapEnsureVendorLib==="function"?await global.otapEnsureVendorLib("jszip"):Boolean(global.JSZip);
    if(!okZip||typeof global.JSZip==="undefined")throw new Error("Không tải được JSZip.");
    const {files,manifest}=buildSplitBankFilesMap();
    if(!manifest.totalQuestions)throw new Error("Ngân hàng hiện chưa có câu hỏi nào để xuất.");
    const zip=new global.JSZip();
    files.forEach(f=>zip.file(f.path,f.content));
    const blob=await zip.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:9}});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;a.download="ngan_hang_tach_khoi_chuong.zip";
    document.body.appendChild(a);a.click();document.body.removeChild(a);
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    setSmMsg(`✅ Đã tải <b>ngan_hang_tach_khoi_chuong.zip</b> gồm <b>${manifest.totalQuestions} câu</b> chia thành <b>${files.length-1} file JSON nhỏ</b> (${Math.round(blob.size/1024)} KB nén)!`);
  }catch(err){
    setSmMsg(`❌ Lỗi xuất ZIP ngân hàng: ${escH(err.message||err)}`,true);
  }
}

async function ghApi(url,token,method,bodyObj){
  const resp=await fetch(url,{
    method:method||"GET",
    headers:{"Accept":"application/vnd.github+json","Authorization":"Bearer "+token,"Content-Type":"application/json"},
    body:bodyObj?JSON.stringify(bodyObj):undefined
  });
  const txt=await resp.text();
  let j={};try{j=txt?JSON.parse(txt):{};}catch(_){}
  if(!resp.ok)throw new Error(`GitHub API ${resp.status}: ${j.message||txt.slice(0,140)}`);
  return j;
}

async function pushSplitBankToGitHubAtomic(){
  const {repo,token}=getGhCfg();
  if(!token){alert("Thầy chưa lưu GitHub Token. Hãy dán GitHub Token trong mục 🚀 Phát hành hoặc 🛡️ Quản trị trước nhé.");return;}
  if(!confirm("Đẩy toàn bộ Ngân hàng câu hỏi (đã tách file JSON nhỏ theo Khối–Chương) lên kho GitHub trong 1 Commit?\nSau khi báo thành công, thầy có thể yên tâm dọn CUSTOM_WORD_QUESTIONS để nhẹ máy!"))return;
  const btn=document.getElementById("btn-sm-v37-push-bank");
  if(btn){btn.disabled=true;btn.textContent="⏳ Đang đẩy...";}
  try{
    const {files,manifest}=buildSplitBankFilesMap();
    if(!manifest.totalQuestions)throw new Error("Không có câu hỏi để đẩy.");
    const apiBase=`https://api.github.com/repos/${repo}`;
    const refData=await ghApi(`${apiBase}/git/ref/heads/main`,token,"GET");
    const headSha=refData?.object?.sha;
    const headCommit=await ghApi(`${apiBase}/git/commits/${headSha}`,token,"GET");
    const baseTreeSha=headCommit?.tree?.sha;
    const treeItems=[];
    for(let i=0;i<files.length;i++){
      setSmMsg(`☁️ Đang đẩy ${i+1}/${files.length}: <code>${escH(files[i].path)}</code> (${files[i].kb} KB)...`);
      const blob=await ghApi(`${apiBase}/git/blobs`,token,"POST",{content:files[i].content,encoding:"utf-8"});
      treeItems.push({path:files[i].path,mode:"100644",type:"blob",sha:blob.sha});
    }
    const newTree=await ghApi(`${apiBase}/git/trees`,token,"POST",{base_tree:baseTreeSha,tree:treeItems});
    const newCommit=await ghApi(`${apiBase}/git/commits`,token,"POST",{
      message:`chore(bank): sync split question bank (${manifest.totalQuestions} questions, ${files.length-1} chapter files)`,
      tree:newTree.sha,parents:[headSha]
    });
    await ghApi(`${apiBase}/git/refs/heads/main`,token,"PATCH",{sha:newCommit.sha,force:false});
    global._otapSplitBankManifest=null;
    global._otapSplitBankManifestMissing=false;
    global._otapSplitBankLoadedGrades={};
    setSmMsg(`✅ <b>ĐÃ ĐẨY THÀNH CÔNG ${manifest.totalQuestions} CÂU (${files.length-1} file nhẹ) LÊN GITHUB!</b> (Commit <code>${newCommit.sha.slice(0,7)}</code>). Giờ thầy có thể tích ô dọn <code>CUSTOM_WORD_QUESTIONS</code> an toàn để giải phóng bộ nhớ trình duyệt!`);
  }catch(err){
    setSmMsg(`❌ Lỗi đẩy Ngân hàng lên GitHub: ${escH(err.message||err)}`,true);
  }finally{
    if(btn){btn.disabled=false;btn.textContent="☁️ Đẩy tách Khối–Chương lên GitHub";}
  }
}

/* --- 3. ROOM EXCEL EXPORT WITH AUTO GOOGLE SHEETS PULL & MULTI-EXAM AGGREGATION --- */
async function exportExamRoomExcelWithSync(roomCode){
  const code=String(roomCode||"").toUpperCase().trim();
  const room=(typeof global.getSavedExamRooms==="function"?global.getSavedExamRooms():[]).find(r=>r&&String(r.code||"").toUpperCase()===code);
  if(!room){alert("Không tìm thấy phòng thi "+code);return;}
  const smEl=document.getElementById("erm-staff-msg");
  const setRm=(txt,err)=>{if(smEl){smEl.style.color=err?"#dc2626":"#0f766e";smEl.innerHTML=txt;}};

  setRm(`⏳ Đang tải thư viện Excel & kéo điểm mới nhất từ Google Sheets cho phòng <b>${escH(code)}</b>...`);
  const okX=typeof global.otapEnsureVendorLib==="function"?await global.otapEnsureVendorLib("xlsx"):Boolean(global.XLSX);
  if(!okX||typeof global.XLSX==="undefined"){alert("Không tải được thư viện xuất Excel (XLSX). Vui lòng kiểm tra kết nối mạng.");return;}

  let sheetsUrl=(global.siteConfig&&global.siteConfig.sheetsUrl)||"";
  if(!sheetsUrl){
    try{const sc=JSON.parse(localStorage.getItem("OTAP_SITE_CONFIG")||localStorage.getItem("AN_PHU_SITE_CONFIG")||"{}");sheetsUrl=sc.sheetsUrl||"";}catch(_){}
  }
  let sheetDiag="";
  let addedNow=0;
  let fetchedCount=0;
  if(sheetsUrl){
    try{
      const sep=sheetsUrl.includes("?")?"&":"?";
      const resp=await fetch(`${sheetsUrl}${sep}action=getScores&t=${Date.now()}`,{cache:"no-store"});
      const rawTxt=await resp.text();
      let parsed=null;
      try{parsed=JSON.parse(rawTxt);}catch(_){sheetDiag="Google Sheets chưa trả về JSON (cần bật doGet trong Apps Script, quyền 'Bất kỳ ai' & triển khai phiên bản mới).";}
      const rows=Array.isArray(parsed)?parsed:(parsed&&(Array.isArray(parsed.data)?parsed.data:(Array.isArray(parsed.rows)?parsed.rows:(Array.isArray(parsed.records)?parsed.records:null))));
      if(Array.isArray(rows)){
        fetchedCount=rows.length;
        if(typeof global.loadExamRecordsFromStorage==="function")global.loadExamRecordsFromStorage();
        const curRecs=Array.isArray(global.examRecords)?global.examRecords:[];
        const normKey=r=>`${String(r.time||"").trim()}|${String(r.cls||"").trim().toUpperCase()}|${String(r.name||"").trim().toLowerCase()}|${String(r.exam||"").trim().toUpperCase()}`;
        const existingKeys=new Set(curRecs.map(normKey));
        rows.forEach(row=>{
          if(!row||typeof row!=="object")return;
          const rec={
            time:row.time||row.timestamp||row.thoiGian||"",
            name:row.name||row.studentName||row.hoTen||"",
            cls:row.cls||row.className||row.lop||"",
            exam:row.exam||row.examId||row.roomCode||code,
            roomCode:row.roomCode||code,
            score:Number(parseFloat(row.score!=null?row.score:(row.diem!=null?row.diem:0))||0),
            detail:row.detail||row.chiTiet||"",
            tabSwitches:parseInt((String(row.detail||"").match(/Tab[:\s]*(\d+)/i)||[0,0])[1])||0,
            status:"DONE"
          };
          const k=normKey(rec);
          if(!existingKeys.has(k)){
            existingKeys.add(k);
            curRecs.push(rec);
            addedNow++;
          }
        });
        global.examRecords=curRecs;
        if(typeof global.saveExamRecordsToStorage==="function")global.saveExamRecordsToStorage();
      }
    }catch(err){
      sheetDiag=`Không kéo được từ Google Sheets (${err&&err.message?err.message:err}).`;
    }
  }else{
    sheetDiag="Chưa cấu hình URL Google Sheets trong Quản trị (đang xuất dữ liệu lưu cục bộ trên máy này).";
  }

  if(typeof global.loadExamRecordsFromStorage==="function")global.loadExamRecordsFromStorage();
  const allRecs=Array.isArray(global.examRecords)?global.examRecords:[];
  const roomExamIds=new Set([
    String(room.examId||"").trim().toUpperCase(),
    ...(Array.isArray(room.examIds)?room.examIds.map(x=>String(x||"").trim().toUpperCase()):[])
  ].filter(Boolean));
  const roomTitleNorm=String(room.examTitle||"").trim().toLowerCase();

  const matched=allRecs.filter(r=>{
    if(!r)return false;
    const st=String(r.status||"DONE").toUpperCase();
    if(st==="DOING")return false;
    const rCode=String(r.roomCode||"").trim().toUpperCase();
    const rExam=String(r.exam||"").trim().toUpperCase();
    if(rCode&&rCode===code)return true;
    if(rExam===code)return true;
    if(roomExamIds.size&&roomExamIds.has(rExam))return true;
    if(roomTitleNorm&&rExam&&rExam.toLowerCase()===roomTitleNorm)return true;
    return false;
  });

  const wb=global.XLSX.utils.book_new();
  const detailRows=matched.map((r,i)=>({
    "STT":i+1,
    "Thời gian nộp":r.time||"",
    "Họ và tên":r.name||"",
    "Lớp":r.cls||"",
    "Mã phòng":code,
    "Mã đề / Đề":r.exam||room.examTitle||room.examId||"",
    "Điểm số":Number(isFinite(Number(r.score))?Number(r.score):0),
    "Chi tiết":r.detail||"",
    "Số lần chuyển tab":Number(r.tabSwitches||0)
  }));
  global.XLSX.utils.book_append_sheet(
    wb,
    global.XLSX.utils.json_to_sheet(detailRows.length?detailRows:[{"Ghi chú":`Chưa có bài nộp khớp phòng ${code}`}]),
    "Bang_Diem_Chi_Tiet"
  );

  // Best-score summary per student
  const bestMap=new Map();
  matched.forEach(r=>{
    const key=`${String(r.cls||"").trim().toUpperCase()}|${String(r.name||"").trim().toLowerCase()}`;
    const sc=Number(r.score)||0;
    const prev=bestMap.get(key);
    if(!prev||sc>prev.bestScore||(!prev.lastTime&&r.time)){
      bestMap.set(key,{name:r.name||"",cls:r.cls||"",attempts:prev?prev.attempts+1:1,bestScore:prev?Math.max(prev.bestScore,sc):sc,lastTime:r.time||prev?.lastTime||"",detail:r.detail||""});
    }else{
      prev.attempts++;
    }
  });
  const summaryRows=[...bestMap.values()].sort((a,b)=>String(a.cls).localeCompare(String(b.cls),"vi")||String(a.name).localeCompare(String(b.name),"vi")).map((s,i)=>({
    "STT":i+1,"Họ và tên":s.name,"Lớp":s.cls,"Số lượt nộp":s.attempts,"Điểm cao nhất":s.bestScore,"Lần nộp cuối":s.lastTime,"Chi tiết":s.detail
  }));
  global.XLSX.utils.book_append_sheet(
    wb,
    global.XLSX.utils.json_to_sheet(summaryRows.length?summaryRows:[{"Ghi chú":"Chưa có học sinh nộp bài"}]),
    "Tong_Hop_Hoc_Sinh"
  );

  const scoresNum=matched.map(r=>Number(r.score)||0);
  const avgScore=scoresNum.length?+(scoresNum.reduce((a,b)=>a+b,0)/scoresNum.length).toFixed(2):0;
  const maxScore=scoresNum.length?Math.max(...scoresNum):0;
  const minScore=scoresNum.length?Math.min(...scoresNum):0;
  const metaRows=[
    {"Mục":"Mã phòng thi","Giá trị":code},
    {"Mục":"Tên đề thi","Giá trị":room.examTitle||room.examId||""},
    {"Mục":"Khối","Giá trị":room.grade||""},
    {"Mục":"Số lượt nộp khớp phòng","Giá trị":matched.length},
    {"Mục":"Số học sinh đã nộp","Giá trị":summaryRows.length},
    {"Mục":"Điểm trung bình","Giá trị":avgScore},
    {"Mục":"Điểm cao nhất","Giá trị":maxScore},
    {"Mục":"Điểm thấp nhất","Giá trị":minScore},
    {"Mục":"Lượt mới kéo từ Sheets","Giá trị":addedNow},
    {"Mục":"Tổng dòng đọc từ Sheets","Giá trị":fetchedCount},
    {"Mục":"Ghi chú chẩn đoán","Giá trị":sheetDiag||"OK"}
  ];
  global.XLSX.utils.book_append_sheet(wb,global.XLSX.utils.json_to_sheet(metaRows),"Thong_Tin_Phong");

  const stamp=new Date().toISOString().slice(0,10);
  const fname=`Bang_Diem_Phong_${code}_${stamp}.xlsx`;
  global.XLSX.writeFile(wb,fname);

  if(matched.length>0){
    setRm(`✅ Đã xuất <b>${escH(fname)}</b> (${matched.length} lượt nộp, ${summaryRows.length} HS${addedNow?`, +${addedNow} mới từ Sheets`:""}).`);
  }else{
    setRm(`⚠️ Đã xuất file chẩn đoán <b>${escH(fname)}</b> nhưng chưa có bài nộp khớp phòng <b>${escH(code)}</b>. ${escH(sheetDiag||"Kiểm tra học sinh đã bấm Nộp bài và khớp mã đề/phòng.")}`,true);
  }
}
/* --- 4. AI VISION LEARN: PDF BATCH LEARNING VIA GEMINI PRO (0đ API!) --- */
function getAvlBatchPrompt(){
  const g=document.getElementById("avl-grade")?.value||"12";
  const chSel=document.getElementById("avl-chapter")?.value||"ALL";
  const chDesc=(chSel==="ALL")?`tự phân loại ĐÚNG chapterId từng bài (VD: T${g}_C1, T${g}_C2, T${g}_C3...)`:`Chương ${chSel}`;
  const note=(document.getElementById("avl-note")?.value||"").trim();
  return`Bạn là Hội đồng 30 Chuyên gia Toán THPT (GDPT 2018 – KNTT). Hãy đọc TOÀN BỘ các bài toán thực tế / hình vẽ từ file PDF (hoặc ảnh) đính kèm và trích xuất thành danh sách các DẠNG TOÁN MỚI để dạy AI học (Khối ${g}, ${chDesc}).${note?`\nYêu cầu thêm của GV: ${note}`:""}
QUY TẮC:
- Tách đủ các dạng bài tiêu biểu (tối đa 12 dạng/lần), diễn đạt tiếng Việt tự nhiên, gần tâm lý học sinh Việt Nam.
- Ghi chính xác "chapterId" cho TỪNG bài (VD: "T12_C1", "T12_C2", "T12_C3").
- Với mỗi dạng có hình minh họa trực quan, tạo "svgScene" gồm "elements" (bản thô giả thuyết) và "solutionElements" (đường phụ/tô màu lời giải) nằm trong khung [24..400] x [32..218] (chừa y=20 cho tiêu đề; KHÔNG dùng ellipse).
- Các lệnh hợp lệ trong elements/solutionElements: line(x1,y1,x2,y2,stroke,sw,dash), arrow(x1,y1,x2,y2,stroke,sw,dash,both,headLen), polygon(points,fill,opacity,stroke,sw), rect(x,y,w,h,rx,fill,stroke,sw), circle(cx,cy,r,fill,stroke,sw), path(d,fill,stroke,sw,dash), dot(x,y,fill,r), text(x,y,text,size,bold,italic,anchor,fill).
CHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON:
[{"pattern":{"chapterId":"T12_C1","subtopic_tag":"TEN_DANG","title":"Tên dạng toán tiếng Việt","methodSummary":"Các bước giải ngắn gọn","sampleStemLatex":"Đề mẫu 1 câu gọn dùng LaTeX chuẩn $...$","commonTraps":"Bẫy sai hay gặp"},"svgScene":{"sceneKey":"ten_khong_dau","title":"Tên hình","width":430,"height":236,"elements":[],"solutionElements":[]}}]`;
}

function toggleAvlGproBox(forceOpen){
  const box=document.getElementById("avl-gpro-box");
  if(!box)return;
  if(forceOpen===true)box.classList.remove("hidden");
  else box.classList.toggle("hidden");
  if(!box.classList.contains("hidden")){
    const ta=document.getElementById("avl-gpro-io");
    if(ta&&!ta.value.trim())ta.value=getAvlBatchPrompt();
  }
}

function copyAvlGproPrompt(){
  toggleAvlGproBox(true);
  const pr=getAvlBatchPrompt();
  const ta=document.getElementById("avl-gpro-io");
  if(ta){ta.value=pr;ta.select();}
  try{navigator.clipboard.writeText(pr);}catch(_){}
  const st=document.getElementById("avl-status");
  if(st){st.style.color="#0f766e";st.textContent="📋 Đã chép lệnh! Thả file PDF vào Gemini Pro web → dán JSON trả về vào ô dưới rồi bấm Nạp hàng loạt (0đ API).";}
}

async function importAvlGproBatchJson(){
  const ta=document.getElementById("avl-gpro-io");
  const st=document.getElementById("avl-status");
  if(!ta||!ta.value.trim()){alert("Thầy dán đoạn JSON kết quả từ Gemini Pro web vào ô trước nhé.");return;}
  try{
    const raw=ta.value.trim();
    const mArr=raw.match(/\[[\s\S]*\]/);
    const mObj=raw.match(/\{[\s\S]*\}/);
    const parseResilientJson=(txt)=>{
      try{return JSON.parse(txt);}catch(_){
        const fixed=String(txt||"")
          .replace(/:\s*True\b/g,":true")
          .replace(/:\s*False\b/g,":false")
          .replace(/:\s*None\b/g,":null")
          .replace(/,\s*([}\]])/g,"$1");
        return JSON.parse(fixed);
      }
    };
    let list=[];
    if(mArr){list=parseResilientJson(mArr[0]);}
    else if(mObj){list=[parseResilientJson(mObj[0])];}
    else throw new Error("Không tìm thấy JSON hợp lệ ([...] hoặc {...}).");
    if(!Array.isArray(list)||!list.length)throw new Error("Danh sách JSON rỗng.");

    const grade=document.getElementById("avl-grade")?.value||"12";
    const selCh=document.getElementById("avl-chapter")?.value||"ALL";
    const fallbackCh=(selCh&&selCh!=="ALL")?selCh:`T${grade}_C1`;
    const levelTier=typeof global.otapNormalizeExamLevelTier==="function"?global.otapNormalizeExamLevelTier(document.getElementById("avl-level")?.value||"chuan"):"chuan";
    const mem=typeof global.otapLoadSelfLearnMemory==="function"?global.otapLoadSelfLearnMemory():{acceptedRules:[],errorRules:[],learnedPatterns:[]};
    mem.learnedPatterns=Array.isArray(mem.learnedPatterns)?mem.learnedPatterns:[];

    let patCnt=0,svgCnt=0;
    const addedPatterns=[];
    list.forEach((item,i)=>{
      if(!item||typeof item!=="object")return;
      const pRaw=item.pattern||(item.title?item:null);
      const sRaw=item.svgScene||null;
      const sKey=sRaw&&sRaw.sceneKey?String(sRaw.sceneKey).toLowerCase().replace(/[^a-z0-9_]/g,"_"):"";
      if(pRaw&&pRaw.title){
        const pat={
          id:`PAT_PDF_${Date.now().toString(36)}_${i}`,
          grade,chapterId:String(pRaw.chapterId||item.chapterId||fallbackCh).toUpperCase().trim(),levelTier,source:"gemini_pro_pdf_batch",
          subtopic_tag:String(pRaw.subtopic_tag||`PDF_TOPIC_${i+1}`).toUpperCase().replace(/[^A-Z0-9_]/g,"_"),
          title:String(pRaw.title),
          methodSummary:String(pRaw.methodSummary||""),
          sampleStemLatex:String(pRaw.sampleStemLatex||""),
          commonTraps:String(pRaw.commonTraps||""),
          sceneKey:sKey,
          createdAt:new Date().toLocaleDateString("vi-VN")
        };
        if(typeof global.otapUpsertLearnedPattern==="function"){
          const upRes=global.otapUpsertLearnedPattern(mem,pat,{explicitGrade:grade,chapterId:pat.chapterId});
          if(upRes&&upRes.status==="added"){addedPatterns.push(upRes.pattern);patCnt++;}
        }else{
          mem.learnedPatterns=mem.learnedPatterns.filter(x=>x&&x.title!==pat.title);
          mem.learnedPatterns.push(pat);
          addedPatterns.push(pat);
          patCnt++;
        }
      }
      if(sRaw&&Array.isArray(sRaw.elements)&&sRaw.elements.length>0&&global.MATH_SVG_ENGINE&&typeof global.MATH_SVG_ENGINE.registerCustomScene==="function"){
        const sceneDef={
          sceneKey:sKey||`pdf_scene_${Date.now().toString(36)}_${i}`,
          title:String(sRaw.title||pRaw?.title||"Hình PDF mới"),
          width:Math.min(560,Math.max(320,Number(sRaw.width)||420)),
          height:Math.min(320,Math.max(180,Number(sRaw.height)||230)),
          defaults:sRaw.defaults||{},
          elements:sRaw.elements,
          solutionElements:Array.isArray(sRaw.solutionElements)?sRaw.solutionElements:[]
        };
        global.MATH_SVG_ENGINE.registerCustomScene(sceneDef.sceneKey,sceneDef,true);
        svgCnt++;
      }
    });
    if(mem.learnedPatterns.length>60)mem.learnedPatterns=mem.learnedPatterns.slice(-60);
    if(typeof global.otapSaveSelfLearnMemory==="function")global.otapSaveSelfLearnMemory(mem);
    if(addedPatterns.length&&typeof global.otapInjectLearnedPatternsIntoTaxonomy==="function")global.otapInjectLearnedPatternsIntoTaxonomy(addedPatterns);
    const syncRes=typeof global.otapPushSelfLearnKnowledgeToGitHub==="function"?await global.otapPushSelfLearnKnowledgeToGitHub(true):null;
    document.getElementById("avl-gpro-box")?.classList.add("hidden");
    const pv=document.getElementById("avl-preview");
    if(pv){
      pv.classList.remove("hidden");
      pv.innerHTML=`<div style="padding:9px 11px;background:#ecfdf5;border:1.5px solid #86efac;border-radius:8px;color:#065f46;font-size:0.84rem;"><b>✅ ĐÃ DẠY AI HỌC XONG ${patCnt} DẠNG TOÁN &amp; ${svgCnt} HÌNH SVG MỚI (0đ API)!</b>${addedPatterns.map(p=>`<div style="margin-top:4px;">• [${escH(p.chapterId)}] <b>${escH(p.title)}</b> <code>${escH(p.subtopic_tag)}</code></div>`).join("")}</div>`;
    }
    if(st){st.style.color="#059669";st.textContent=syncRes&&syncRes.ok?"✅ Đã học & đồng bộ lên GitHub thành công!":"✅ Đã nạp vào Bộ nhớ AI phiên này.";}
  }catch(err){
    if(st){st.style.color="#dc2626";st.textContent="❌ Lỗi đọc JSON: "+(err.message||err);}
  }
}

global.OTAP_BANK_OPT_V37={
  version:"1.2-v39-resilient-json",
  runBankMediaPurgeAndCompress,
  buildSplitBankFilesMap,
  exportSplitBankZipByGradeChapter,
  pushSplitBankToGitHubAtomic,
  exportExamRoomExcelWithSync,
  getAvlBatchPrompt,
  toggleAvlGproBox,
  copyAvlGproPrompt,
  importAvlGproBatchJson
};
})(window);
