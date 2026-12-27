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
  const roomsList=typeof global.getSavedExamRooms==="function"?global.getSavedExamRooms():[];
  const room=roomsList.find(function(r){return r&&String(r.code||"").toUpperCase()===code;});
  if(!room){alert("Không tìm thấy phòng thi "+code);return;}
  const smEl=document.getElementById("erm-staff-msg");
  const setRm=function(txt,err){if(smEl){smEl.style.color=err?"#dc2626":"#0f766e";smEl.innerHTML=txt;}};

  setRm("⏳ Đang tải thư viện Excel & đồng bộ điểm mới nhất từ Google Sheets cho phòng <b>"+escH(code)+"</b>...");
  const okX=typeof global.otapEnsureVendorLib==="function"?await global.otapEnsureVendorLib("xlsx"):Boolean(global.XLSX);
  if(!okX||typeof global.XLSX==="undefined"){
    alert("Không tải được thư viện xuất Excel (XLSX). Vui lòng kiểm tra kết nối mạng.");
    return;
  }

  let syncRes={ok:false,fetchedTotal:0,validRows:0,skippedEmpty:0,added:0,total:0,error:""};
  if(typeof global.otapPullScoresFromGoogleSheets==="function"){
    syncRes=await global.otapPullScoresFromGoogleSheets();
  }else{
    let sheetsUrl="";
    if(global.siteConfig&&global.siteConfig.sheetsUrl){
      sheetsUrl=String(global.siteConfig.sheetsUrl).trim();
    }else{
      try{
        const sc=JSON.parse(localStorage.getItem("SITE_CONFIG_CFG")||"null");
        if(sc&&sc.sheetsUrl)sheetsUrl=String(sc.sheetsUrl).trim();
      }catch(_){}
    }
    if(!sheetsUrl){
      syncRes.error="Chưa cấu hình URL Google Sheets trong Quản trị.";
    }else{
      try{
        const sep=sheetsUrl.indexOf("?")!==-1?"&":"?";
        const resp=await fetch(sheetsUrl+sep+"action=getScores&t="+Date.now());
        const rawTxt=await resp.text();
        let parsed=null;
        try{parsed=JSON.parse(rawTxt);}catch(_){parsed=null;}
        let rows=null;
        if(Array.isArray(parsed)){
          rows=parsed;
        }else if(parsed&&typeof parsed==="object"){
          if(Array.isArray(parsed.data))rows=parsed.data;
          else if(Array.isArray(parsed.rows))rows=parsed.rows;
          else if(Array.isArray(parsed.records))rows=parsed.records;
          else if(Array.isArray(parsed.scores))rows=parsed.scores;
          else if(Array.isArray(parsed.items))rows=parsed.items;
        }
        if(Array.isArray(rows)){
          syncRes.ok=true;
          syncRes.fetchedTotal=rows.length;
        }else{
          syncRes.error="Google Sheets trả về dữ liệu không phải mảng JSON.";
        }
      }catch(netErr){
        syncRes.error="Không kết nối được Google Sheets ("+(netErr&&netErr.message?netErr.message:netErr)+").";
      }
    }
  }

  const normText=function(s){
    const raw=String(s==null?"":s);
    try{return raw.normalize("NFC").replace(/\s+/g," ").trim();}catch(_){return raw.replace(/\s+/g," ").trim();}
  };
  const normKey=function(s){return normText(s).toUpperCase();};
  const normScore=function(v){
    if(typeof v==="number")return isFinite(v)?v:0;
    const n=parseFloat(String(v==null?"":v).trim().replace(",","."));
    return isFinite(n)?n:0;
  };

  const allEx=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
  const poolIds=Array.isArray(room.examIds)&&room.examIds.length>0?room.examIds:[room.examId];
  const matchSet=new Set();
  const titleByNormId=new Map();
  if(code)matchSet.add(code);
  for(let i=0;i<poolIds.length;i++){
    const eid=poolIds[i];
    if(!eid)continue;
    const nk=normKey(eid);
    matchSet.add(nk);
    const exObj=allEx.find(function(x){return x&&normKey(x.id)===nk;});
    if(exObj&&exObj.title){
      matchSet.add(normKey(exObj.title));
      titleByNormId.set(nk,exObj.title);
    }
  }
  if(Array.isArray(room.examTitles)){
    room.examTitles.forEach(function(t){if(t)matchSet.add(normKey(t));});
  }
  if(room.examTitle)matchSet.add(normKey(room.examTitle));

  const liveRecs=typeof global.otapGetExamRecords==="function"?global.otapGetExamRecords():(Array.isArray(global.examRecords)?global.examRecords:[]);
  const allDoneRecs=liveRecs.filter(function(r){
    if(!r)return false;
    if(String(r.status||"DONE").toUpperCase()==="DOING")return false;
    return Boolean(normText(r.name)||normText(r.exam));
  });

  const doneRecs=allDoneRecs.filter(function(r){
    const rExam=normKey(r.exam);
    const rRoom=normKey(r.roomCode);
    if(rRoom&&rRoom===code)return true;
    if(rExam&&matchSet.has(rExam))return true;
    return false;
  });

  let exportRecs=doneRecs;
  let isFallbackExport=false;
  const roomGrade=String(room.grade||"").trim();

  if(doneRecs.length===0){
    const expectedList=poolIds.filter(Boolean).join(", ");
    const diagLine=!syncRes.ok
      ? ("📌 Lỗi đồng bộ Google Sheets: "+syncRes.error)
      : ("📊 Đã đọc "+syncRes.validRows+" bài hợp lệ từ Google Sheets (bỏ qua "+syncRes.skippedEmpty+" dòng trống), mã đề của phòng này: "+expectedList+".");
    if(allDoneRecs.length>0){
      const byGrade=roomGrade?allDoneRecs.filter(function(r){return normKey(r.cls).indexOf(roomGrade)===0;}):[];
      const fallbackPool=byGrade.length>0?byGrade:allDoneRecs;
      const scopeTxt=byGrade.length>0?("Khối "+roomGrade+" ("+byGrade.length+" bài)"):("toàn trường ("+allDoneRecs.length+" bài)");
      const okFallback=confirm(
        "Chưa có học sinh nào nộp bài khớp đúng mã phòng \""+code+"\" ("+poolIds.length+" đề).\n\n"
        +diagLine
        +"\n\nThầy/cô có muốn xuất ngay bảng điểm của "+scopeTxt+" để xem và lọc trên Excel không?"
      );
      if(!okFallback){
        setRm("⚠️ Phòng <b>"+escH(code)+"</b>: 0 bài khớp mã đề. "+escH(syncRes.error||("Đã đọc "+syncRes.validRows+" bài trên Sheets.")),true);
        return;
      }
      exportRecs=fallbackPool;
      isFallbackExport=true;
    }else{
      const msg="Chưa có học sinh nào nộp bài cho phòng \""+code+"\" ("+poolIds.length+" đề).\n\n"+diagLine+"\n\nLưu ý: học sinh phải bấm nút \"Nộp bài\" thì điểm mới được ghi vào Google Sheets.";
      setRm("⚠️ Phòng <b>"+escH(code)+"</b>: 0 bài đã nộp. "+escH(syncRes.error||""),true);
      alert(msg);
      return;
    }
  }

  const sortedExportRecs=exportRecs.slice().sort(function(a,b){
    return normKey(a.cls).localeCompare(normKey(b.cls),"vi")
      ||normText(a.name).localeCompare(normText(b.name),"vi")
      ||String(a.time||"").localeCompare(String(b.time||""));
  });
  const rankLabel=function(sc){
    if(sc>=8.0)return "Giỏi";
    if(sc>=6.5)return "Khá";
    if(sc>=5.0)return "Đạt";
    return "Chưa đạt";
  };
  const rows=sortedExportRecs.map(function(r,idx){
    const nk=normKey(r.exam);
    const sc=normScore(r.score);
    return {
      "STT":idx+1,
      "Họ và tên":normText(r.name),
      "Lớp":normKey(r.cls),
      "Đề đã làm":titleByNormId.get(nk)||normText(r.exam),
      "Mã đề gốc":normText(r.exam),
      "Thời gian nộp":r.time||"",
      "Điểm số":sc,
      "Xếp loại":rankLabel(sc),
      "Chi tiết":normText(r.detail),
      "Số lần chuyển tab":Number(r.tabSwitches||0)
    };
  });

  const bestByStudent=new Map();
  exportRecs.forEach(function(r){
    const stuCls=normKey(r.cls);
    const stuName=normText(r.name);
    const key=stuCls+"|"+stuName.toLowerCase();
    const sc=normScore(r.score);
    const prev=bestByStudent.get(key);
    if(!prev){
      bestByStudent.set(key,{name:stuName,cls:stuCls,exam:normText(r.exam),attempts:1,bestScore:sc,lastTime:r.time||"",detail:normText(r.detail)});
    }else{
      prev.attempts++;
      if(sc>prev.bestScore){prev.bestScore=sc;prev.exam=normText(r.exam);prev.detail=normText(r.detail);}
      if(r.time)prev.lastTime=r.time;
    }
  });
  const studentSummaryRows=Array.from(bestByStudent.values())
    .sort(function(a,b){
      return String(a.cls).localeCompare(String(b.cls),"vi")||String(a.name).localeCompare(String(b.name),"vi");
    })
    .map(function(s,idx){
      return {
        "STT":idx+1,
        "Họ và tên":s.name,
        "Lớp":s.cls,
        "Mã đề (điểm cao nhất)":s.exam,
        "Số lượt nộp":s.attempts,
        "Điểm cao nhất":s.bestScore,
        "Xếp loại":rankLabel(s.bestScore),
        "Thời gian nộp cuối":s.lastTime,
        "Chi tiết":s.detail
      };
    });

  const byCls={};
  exportRecs.forEach(function(r){
    const c=normKey(r.cls)||"Chưa rõ";
    if(!byCls[c])byCls[c]={scores:[],students:new Set()};
    byCls[c].scores.push(normScore(r.score));
    byCls[c].students.add(normText(r.name).toLowerCase());
  });
  const classSummaryRows=Object.keys(byCls).sort().map(function(c){
    const arr=byCls[c].scores;
    let sum=0,mx=0,mn=0,passCnt=0,goodCnt=0;
    for(let i=0;i<arr.length;i++){
      sum+=arr[i];
      if(i===0||arr[i]>mx)mx=arr[i];
      if(i===0||arr[i]<mn)mn=arr[i];
      if(arr[i]>=5.0)passCnt++;
      if(arr[i]>=8.0)goodCnt++;
    }
    const avg=arr.length?Number((sum/arr.length).toFixed(2)):0;
    const passPct=arr.length?Number(((passCnt/arr.length)*100).toFixed(1))+"%":"0%";
    const goodPct=arr.length?Number(((goodCnt/arr.length)*100).toFixed(1))+"%":"0%";
    return {
      "Lớp":c,
      "Số HS đã nộp":byCls[c].students.size,
      "Số lượt nộp":arr.length,
      "Điểm TB":avg,
      "Cao nhất":arr.length?mx:0,
      "Thấp nhất":arr.length?mn:0,
      "Tỷ lệ Đạt (≥5)":passPct,
      "Tỷ lệ Giỏi (≥8)":goodPct
    };
  });

  // 4th sheet: Chua_Nop_Bai (compare against STUDENT_ROSTER for participating classes)
  const roster=(typeof global.getStudentRosterMap==="function"?global.getStudentRosterMap():(typeof global.STUDENT_ROSTER!=="undefined"?global.STUDENT_ROSTER:{}))||{};
  const submittedKeySet=new Set();
  const participatingClasses=new Set();
  exportRecs.forEach(function(r){
    const c=normKey(r.cls);
    const n=normText(r.name).toLowerCase();
    if(c){
      participatingClasses.add(c);
      if(n)submittedKeySet.add(c+"|"+n);
    }
  });
  const missingRows=[];
  let missStt=1;
  Object.keys(roster).sort().forEach(function(cls){
    const ck=normKey(cls);
    if(participatingClasses.size>0&&!participatingClasses.has(ck))return;
    const list=Array.isArray(roster[cls])?roster[cls]:[];
    list.forEach(function(stuName){
      const nk=normText(stuName).toLowerCase();
      if(!submittedKeySet.has(ck+"|"+nk)){
        missingRows.push({
          "STT":missStt++,
          "Họ và tên":normText(stuName),
          "Lớp":ck,
          "Trạng thái":"Chưa nộp bài",
          "Mã phòng":code
        });
      }
    });
  });

  const safeSheetName=isFallbackExport
    ? ("TongHop_"+(roomGrade||"ALL")).slice(0,28)
    : ("Diem_"+code.replace(/[:\\/?*\[\]]/g,"_").slice(0,22));
  const wb=global.XLSX.utils.book_new();
  const ws1=global.XLSX.utils.json_to_sheet(rows);
  ws1["!cols"]=[{wch:5},{wch:25},{wch:9},{wch:30},{wch:22},{wch:19},{wch:9},{wch:11},{wch:20},{wch:14}];
  global.XLSX.utils.book_append_sheet(wb,ws1,safeSheetName);

  const ws2=global.XLSX.utils.json_to_sheet(studentSummaryRows.length?studentSummaryRows:[{"Ghi chú":"Không có"}]);
  ws2["!cols"]=[{wch:5},{wch:25},{wch:9},{wch:22},{wch:12},{wch:13},{wch:11},{wch:19},{wch:20}];
  global.XLSX.utils.book_append_sheet(wb,ws2,"Tong_Hop_HS");

  const ws3=global.XLSX.utils.json_to_sheet(classSummaryRows.length?classSummaryRows:[{"Ghi chú":"Không có"}]);
  ws3["!cols"]=[{wch:10},{wch:14},{wch:12},{wch:10},{wch:10},{wch:10},{wch:15},{wch:15}];
  global.XLSX.utils.book_append_sheet(wb,ws3,"Tong_Hop_Lop");

  const ws4=global.XLSX.utils.json_to_sheet(missingRows.length?missingRows:[{"Ghi chú":"Tất cả học sinh trong các lớp tham gia đều đã nộp bài!"}]);
  ws4["!cols"]=[{wch:6},{wch:26},{wch:10},{wch:16},{wch:12}];
  global.XLSX.utils.book_append_sheet(wb,ws4,"Chua_Nop_Bai");

  const dateTag=new Date().toISOString().slice(0,10);
  const outName=isFallbackExport
    ? ("Diem_TongHop_Khoi_"+(roomGrade||"ALL")+"_"+dateTag+".xlsx")
    : ("Diem_PhongThi_"+code+"_"+dateTag+".xlsx");
  global.XLSX.writeFile(wb,outName);

  if(isFallbackExport){
    setRm("✅ Đã xuất <b>"+escH(outName)+"</b> ("+rows.length+" lượt nộp / "+studentSummaryRows.length+" HS — xuất dự phòng do chưa có bài khớp mã <b>"+escH(code)+"</b>).");
  }else{
    setRm("✅ Đã xuất Excel phòng <b>"+escH(code)+"</b> gồm <b>"+rows.length+" lượt nộp ("+studentSummaryRows.length+" HS)</b>"+(syncRes.added?" (vừa đồng bộ thêm +"+syncRes.added+" bài từ Sheets)":"")+"!");
  }
  if(typeof global.refreshStatsDashboard==="function")global.refreshStatsDashboard();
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
  version:"1.4-v47-excel-4sheets",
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
