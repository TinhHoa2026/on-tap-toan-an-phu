(function(global){
"use strict";
const STORE_KEY="OTAP_ESSAY_SUBMISSIONS_V27";
const IDB_NAME="OTAP_ESSAY_MEDIA_DB_V1";
const IDB_STORE="photos";
const SYMBOLS=["≤","≥","≠","∈","⊂","∩","∪","⇔","⇒","∞","√","±","π","()/()"];

function escH(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function fmtScore(n){const v=Math.round((Number(n)||0)*100)/100;return String(v).replace(".",",");}
function roundStep(val,step){const st=step||0.25;return Math.round((Number(val)||0)/st)*st;}

/* --- Lightweight IndexedDB for compressed paper photos (ZERO localStorage bloat!) --- */
let _idbPromise=null;
function openMediaDb(){
  if(_idbPromise)return _idbPromise;
  _idbPromise=new Promise((resolve)=>{
    try{
      if(typeof indexedDB==="undefined"){resolve(null);return;}
      const req=indexedDB.open(IDB_NAME,1);
      req.onupgradeneeded=(ev)=>{const db=ev.target.result;if(!db.objectStoreNames.contains(IDB_STORE))db.createObjectStore(IDB_STORE);};
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>resolve(null);
    }catch(_){resolve(null);}
  });
  return _idbPromise;
}
async function savePhotoIdb(photoId,dataUrl){
  if(!photoId||!dataUrl)return false;
  const db=await openMediaDb();
  if(!db)return false;
  return new Promise((resolve)=>{
    try{
      const tx=db.transaction(IDB_STORE,"readwrite");
      tx.objectStore(IDB_STORE).put(dataUrl,photoId);
      tx.oncomplete=()=>resolve(true);
      tx.onerror=()=>resolve(false);
    }catch(_){resolve(false);}
  });
}
async function getPhotoIdb(photoId){
  if(!photoId)return"";
  const db=await openMediaDb();
  if(!db)return"";
  return new Promise((resolve)=>{
    try{
      const tx=db.transaction(IDB_STORE,"readonly");
      const r=tx.objectStore(IDB_STORE).get(photoId);
      r.onsuccess=()=>resolve(r.result||"");
      r.onerror=()=>resolve("");
    }catch(_){resolve("");}
  });
}

function loadSubmissions(){
  try{
    const arr=typeof global.otapReadJson==="function"?global.otapReadJson(STORE_KEY,[]):JSON.parse(localStorage.getItem(STORE_KEY)||"[]");
    return Array.isArray(arr)?arr:[];
  }catch(_){return[];}
}
function saveSubmissions(list){
  const trimmed=(Array.isArray(list)?list:[]).slice(0,180).map(it=>{
    const c={...it};
    if(c.items)c.items=c.items.map(x=>{const nx={...x};delete nx._inlinePhotoData;return nx;});
    return c;
  });
  if(typeof global.otapWriteJson==="function")global.otapWriteJson(STORE_KEY,trimmed);
  else try{localStorage.setItem(STORE_KEY,JSON.stringify(trimmed));}catch(_){}
}

/* --- RULE 1: Automatic Rubric Extractor (parses (0,25đ) / (0.5đ) steps from solution or q.rubric) --- */
function extractEssayRubric(qObj){
  if(!qObj)return[];
  const maxPts=Number(qObj.points)||1.0;
  if(Array.isArray(qObj.rubric)&&qObj.rubric.length>0){
    return qObj.rubric.map((r,i)=>({
      id:`S${i+1}`,
      desc:String(r.desc||r.step||`Bước ${i+1}`).trim(),
      pts:Number(r.pts||r.points||0.25),ask:String(r.ask||"").trim(),key:String(r.key||"").trim(),hint:String(r.hint||"").trim()
    }));
  }
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"")
    .replace(/<br\s*\/?>/gi,"\n").replace(/<\/(?:div|p|li)>/gi,"\n").replace(/<[^>]+>/g," ").replace(/\$/g,"");
  const lines=rawSol.split(/\n+/).map(s=>s.trim()).filter(Boolean);
  const steps=[];
  const ptsRx=/\(\s*(\d+(?:[.,]\d+)?)\s*(?:đ|₫|d|điểm)?\s*\)/i;
  lines.forEach(ln=>{
    const m=ln.match(ptsRx);
    if(m){
      const pVal=parseFloat(m[1].replace(",","."));
      const desc=ln.replace(ptsRx,"").replace(/\s+/g," ").trim();
      const hasU=/đ|₫|d|điểm/i.test(m[0]);
      if(isFinite(pVal)&&pVal>=0.1&&pVal<=2.0&&(hasU||pVal===0.25||pVal===0.5||pVal===0.75||pVal===1)&&desc){
        steps.push({id:`S${steps.length+1}`,desc,pts:pVal});
      }
    }
  });
  if(steps.length>0)return steps;
  // Fallback: split evenly into 0.25đ increments up to maxPts (max 4 steps)
  const nSteps=Math.max(1,Math.min(4,Math.round(maxPts/0.25)));
  const per=Math.round((maxPts/nSteps)*100)/100;
  const fallbackLabels=["Thiết lập mô hình / điều kiện bài toán","Biến đổi trung gian / lập phương trình – hệ","Tính toán chính xác kết quả","Kết luận đúng yêu cầu đề bài"];
  return Array.from({length:nSteps},(_,i)=>({id:`S${i+1}`,desc:fallbackLabels[i]||`Bước ${i+1}`,pts:per}));
}

/* --- Student Online Workspace: Math Symbol Bar + Camera/Photo Upload with Anti-Cheat Grace --- */
function switchStudentMode(qIdx,mode){
  const isSteps=(mode==="steps");
  document.getElementById(`eg_step_wrap_${qIdx}`)?.classList.toggle("hidden",!isSteps);
  document.getElementById(`q_essay_${qIdx}`)?.classList.toggle("hidden",isSteps);
  document.getElementById(`eg_mtab_steps_${qIdx}`)?.classList.toggle("active",isSteps);
  document.getElementById(`eg_mtab_free_${qIdx}`)?.classList.toggle("active",!isSteps);
}
function toggleStepHint(qIdx,si){document.getElementById(`eg_hint_${qIdx}_${si}`)?.classList.toggle("hidden");}
function buildStudentEssayControlsHtml(qIdx,qObj){
  const symBtns=SYMBOLS.map(sym=>`<button type="button" class="eg-sym-btn" onclick="window.OTAP_ESSAY_GRADER.insertSym(${qIdx},'${escH(sym)}')">${escH(sym)}</button>`).join("");
  const rbs=extractEssayRubric(qObj||{points:1.0});
  const deriveNonSpoilerHint=(rb,si)=>{
    if(rb&&rb.hint&&String(rb.hint).trim())return String(rb.hint).trim();
    const d=String((rb&&rb.desc)||"").toLowerCase();
    if(/∩|\\cap|giao/.test(d))return"Xác định tập hợp giao của hai khoảng/đoạn từ giả thiết bài toán.";
    if(/∪|\\cup|hợp/.test(d))return"Xác định tập hợp hợp của các tập hợp liên quan.";
    if(/⊂|\\subset|nằm\s*hoàn\s*toàn|tập\s*con/.test(d))return"Viết điều kiện bao hàm (tập con) giữa hai khoảng/đoạn đã cho.";
    if(/\\begin\{cases\}|hệ|bất\s*phương\s*trình|<=|≥|≤|</.test(d)&&si<rbs.length-1)return"Chuyển điều kiện về hệ bất phương trình / phương trình (chú ý dấu < và ≤ ở đầu mút).";
    if(/đỉnh|miền\s*nghiệm|lợi\s*nhuận|tối\s*ưu|f\s*\(/.test(d))return"Lập hàm mục tiêu hoặc tính giá trị biểu thức tại các đỉnh miền nghiệm.";
    if(si===rbs.length-1)return"Giải hoàn chỉnh, đối chiếu điều kiện xác định và kết luận rõ ràng theo yêu cầu đề.";
    const fb=["Đặt ẩn / xác định điều kiện và tập hợp ban đầu từ giả thiết.","Thiết lập mối liên hệ toán học (phương trình / bất phương trình / tập con).","Biến đổi tương đương và giải tìm giá trị tham số / nghiệm.","Đối chiếu điều kiện và kết luận đáp số cuối cùng."];
    return fb[si]||"Trình bày lập luận và phép biến đổi ở bước này.";
  };
  const stepsHtml=rbs.map((rb,si)=>{
    const askTxt=(rb.ask&&rb.ask.trim())?rb.ask.trim():deriveNonSpoilerHint(rb,si);
    return`<div class="eg-step-box"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;"><span style="font-size:0.82rem;font-weight:700;color:#1e3a8a;">Ý ${si+1} (${fmtScore(rb.pts)}đ): ${escH(askTxt)}</span></div><input type="text" id="q_essay_step_${qIdx}_${si}" data-step-id="${escH(rb.id)}" data-max-pts="${rb.pts}" onfocus="window._egActiveInputId=this.id" placeholder="Nhập câu trả lời ngắn gọn cho Ý ${si+1}..." style="width:100%;padding:6px 9px;font-size:0.86rem;border:1px solid #93c5fd;border-radius:6px;background:#fff;"></div>`;
  }).join("");
  setTimeout(()=>{const ta=document.getElementById(`q_essay_${qIdx}`);if(ta)ta.classList.add("hidden");},0);
  return`<div class="eg-student-tools"><div class="eg-mode-tabs"><button type="button" class="eg-mtab active" id="eg_mtab_steps_${qIdx}" onclick="window.OTAP_ESSAY_GRADER.switchStudentMode(${qIdx},'steps')">🧩 Trả lời theo từng ý thang điểm (${rbs.length} ý)</button><button type="button" class="eg-mtab" id="eg_mtab_free_${qIdx}" onclick="window.OTAP_ESSAY_GRADER.switchStudentMode(${qIdx},'free')">✍️ Gõ tự do / 📷 Chụp giấy</button></div><div id="eg_step_wrap_${qIdx}" style="display:grid;gap:6px;margin-top:4px;">${stepsHtml}</div><div class="eg-sym-bar" title="Chèn nhanh ký hiệu Toán học vào ô đang nhập">${symBtns}</div><div class="eg-photo-row"><label class="btn btn-outline btn-sm" style="margin:0;cursor:pointer;display:inline-flex;align-items:center;gap:5px;" onclick="window.OTAP_ESSAY_GRADER.grantCameraGrace()"><span>📷 Chụp / Tải ảnh bài giấy</span><input type="file" id="q_essay_img_${qIdx}" accept="image/*" capture="environment" style="display:none" onchange="window.OTAP_ESSAY_GRADER.handleStudentPhoto(${qIdx},event)"></label><span id="q_essay_img_status_${qIdx}" style="font-size:0.78rem;color:#475569;">Hoặc viết giấy rồi chụp (nén WebP ~60 KB/ảnh)</span></div><div id="q_essay_img_preview_${qIdx}" class="eg-photo-preview hidden"></div></div>`;
}
function insertSym(qIdx,sym){
  const activeId=global._egActiveInputId||"";
  const target=(activeId&&activeId.startsWith(`q_essay_step_${qIdx}_`)?document.getElementById(activeId):null)||document.getElementById(`q_essay_${qIdx}`)||document.getElementById(`q_essay_step_${qIdx}_0`);
  if(!target)return;
  const s=target.selectionStart??target.value.length,e=target.selectionEnd??target.value.length;
  const ins=sym==="()/()"?"()/()":sym;
  target.value=target.value.slice(0,s)+ins+target.value.slice(e);
  const nextPos=sym==="()/()"?s+1:s+ins.length;
  target.focus();
  if(target.setSelectionRange)target.setSelectionRange(nextPos,nextPos);
}
function normMathKey(s){
  return String(s||"").toLowerCase()
    .replace(/<[^>]+>/g,"").replace(/\$/g,"")
    .replace(/\\le\b|≤/g,"<=").replace(/\\ge\b|≥/g,">=").replace(/\\ne\b|≠/g,"!=")
    .replace(/\\subset\b|⊆|⊂/g,"⊂").replace(/\\cap\b/g,"∩").replace(/\\cup\b/g,"∪").replace(/\\in\b/g,"∈")
    .replace(/[−–—]/g,"-").replace(/,/g,".").replace(/\s+/g,"");
}
function isStepAnswerEquivalent(userStr,keyStr){
  const u=normMathKey(userStr),k=normMathKey(keyStr);
  if(!u||!k)return false;
  if(u===k)return true;
  const uRhs=u.includes("=")?u.split("=").pop():u;
  const kRhs=k.includes("=")?k.split("=").pop():k;
  if(uRhs&&kRhs&&uRhs===kRhs)return true;
  const un=parseFloat(uRhs),kn=parseFloat(kRhs);
  if(/^-?\d+(?:\.\d+)?$/.test(uRhs)&&/^-?\d+(?:\.\d+)?$/.test(kRhs)&&Math.abs(un-kn)<=0.01)return true;
  const mInt=(x)=>x.match(/([\(\[])(-?\d+(?:\.\d+)?);(-?\d+(?:\.\d+)?)([\)\]])/);
  const mIneq=(x)=>x.match(/(-?\d+(?:\.\d+)?)(<=|<)[a-z](<=|<)(-?\d+(?:\.\d+)?)/);
  const iu=mInt(u),ik=mIneq(k);
  if(iu&&ik){
    const lOk=(iu[1]==="("&&ik[2]==="<")||(iu[1]==="["&&ik[2]==="<=");
    const rOk=(iu[4]===")"&&ik[3]==="<")||(iu[4]==="]"&&ik[3]==="<=");
    if(lOk&&rOk&&parseFloat(iu[2])===parseFloat(ik[1])&&parseFloat(iu[3])===parseFloat(ik[4]))return true;
  }
  const iu2=mIneq(u),ik2=mInt(k);
  if(iu2&&ik2){
    const lOk=(ik2[1]==="("&&iu2[2]==="<")||(ik2[1]==="["&&iu2[2]==="<=");
    const rOk=(ik2[4]===")"&&iu2[3]==="<")||(ik2[4]==="]"&&iu2[3]==="<=");
    if(lOk&&rOk&&parseFloat(iu2[1])===parseFloat(ik2[2])&&parseFloat(iu2[4])===parseFloat(ik2[3]))return true;
  }
  return false;
}
function gradeOnlineStepsInstant(qObj,stepInputs){
  const rbs=extractEssayRubric(qObj||{points:1.0});
  let earned=0,autoGradedCount=0,pendingCount=0;
  const rows=rbs.map((rb,si)=>{
    const uVal=String((stepInputs&&stepInputs[si])||"").trim();
    const askTxt=rb.ask||rb.desc||`Ý ${si+1}`;
    let cls="option-label",badge="";
    if(!uVal){
      cls+=" wrong-opt";badge=`<b style="color:#dc2626;">+0/${fmtScore(rb.pts)}đ (Bỏ trống)</b>`;autoGradedCount++;
    }else if(rb.key){
      if(isStepAnswerEquivalent(uVal,rb.key)){
        earned+=rb.pts;cls+=" correct-opt";badge=`<b style="color:#059669;">✔ +${fmtScore(rb.pts)}đ</b>`;autoGradedCount++;
      }else{
        cls+=" wrong-opt";badge=`<b style="color:#dc2626;">✘ +0/${fmtScore(rb.pts)}đ</b> <span style="color:#475569;font-size:0.78rem;">(ĐA chuẩn: ${escH(rb.key)})</span>`;autoGradedCount++;
      }
    }else{
      pendingCount++;badge=`<b style="color:#b45309;">⏳ Chờ AI/GV chấm (${fmtScore(rb.pts)}đ)</b>`;
    }
    return`<div class="${cls}" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 10px;margin:4px 0;"><span><b>Ý ${si+1}:</b> ${escH(askTxt)} → <b>${escH(uVal||"(Trống)")}</b></span><span>${badge}</span></div>`;
  }).join("");
  earned=Math.min(Number(qObj?.points)||1.0,Math.round(earned*100)/100);
  return{earned,autoGradedCount,pendingCount,totalSteps:rbs.length,rowsHtml:rows};
}
function grantCameraGrace(){
  global._otapEssayCameraGraceUntil=Date.now()+45000;
}
async function compressEssayPhoto(file){
  const rawUrl=await new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=rej;fr.readAsDataURL(file);});
  if(typeof global.compressImageDataUrl==="function"){
    try{return await global.compressImageDataUrl(rawUrl,1100,0.65);}catch(_){}
  }
  return rawUrl;
}
async function handleStudentPhoto(qIdx,ev){
  const file=ev?.target?.files?.[0];
  if(!file)return;
  global._otapEssayCameraGraceUntil=Date.now()+15000;
  const stEl=document.getElementById(`q_essay_img_status_${qIdx}`);
  const pvEl=document.getElementById(`q_essay_img_preview_${qIdx}`);
  if(stEl)stEl.innerText="⏳ Đang nén ảnh tối ưu...";
  try{
    const compressed=await compressEssayPhoto(file);
    const kb=Math.round((compressed.length*0.75)/1024);
    global._otapActiveEssayPhotos=global._otapActiveEssayPhotos||{};
    global._otapActiveEssayPhotos[qIdx]=compressed;
    if(stEl)stEl.innerText=`✔ Đã đính kèm ảnh (${kb} KB)`;
    if(pvEl){
      pvEl.classList.remove("hidden");
      pvEl.innerHTML=`<img src="${compressed}" alt="Bài làm tự luận" style="max-width:220px;max-height:160px;border-radius:6px;border:1px solid #cbd5e1;"><button type="button" class="btn btn-danger btn-sm" style="padding:2px 8px;font-size:0.74rem;" onclick="window.OTAP_ESSAY_GRADER.removeStudentPhoto(${qIdx})">✖ Bỏ ảnh</button>`;
    }
  }catch(err){
    if(stEl)stEl.innerText="❌ Lỗi nén ảnh: "+(err.message||err);
  }
}
function removeStudentPhoto(qIdx){
  if(global._otapActiveEssayPhotos)delete global._otapActiveEssayPhotos[qIdx];
  const inp=document.getElementById(`q_essay_img_${qIdx}`);if(inp)inp.value="";
  const pv=document.getElementById(`q_essay_img_preview_${qIdx}`);if(pv){pv.innerHTML="";pv.classList.add("hidden");}
  const st=document.getElementById(`q_essay_img_status_${qIdx}`);if(st)st.innerText="Đã gỡ ảnh đính kèm.";
}

/* --- Capture Online Essay Submission & Optional Server-Side Apps Script Auto-Grade --- */
async function captureOnlineEssaySubmission(payload){
  const items=payload.items||[];
  if(!items.length)return null;
  const subId="ESS_"+Date.now()+"_"+Math.random().toString(36).slice(2,6);
  const storedItems=[];
  for(const it of items){
    let photoId="";
    if(it.photoDataUrl){
      photoId=`${subId}_Q${it.qIndex}`;
      await savePhotoIdb(photoId,it.photoDataUrl);
    }
    storedItems.push({
      qIndex:it.qIndex,
      qId:it.qId||"",
      qPreview:String(it.qPreview||"").slice(0,180),
      maxPts:Number(it.maxPts)||1.0,
      rubric:it.rubric||[],
      studentText:String(it.studentText||"").trim(),
      photoId,
      driveUrl:"",
      transcript:"",
      stepScores:(it.rubric||[]).map(r=>({id:r.id,desc:r.desc,maxPts:r.pts,earned:0,note:""})),
      earned:0,
      confidence:"pending",
      needsReview:true,
      comment:"Chờ chấm tự luận"
    });
  }
  const rec={
    id:subId,
    source:"online",
    examId:payload.examId||"",
    examTitle:payload.examTitle||"",
    studentName:payload.studentName||"",
    cls:payload.cls||"",
    submittedAt:new Date().toLocaleString("vi-VN"),
    objEarned:Number(payload.objEarned)||0,
    objMax:Number(payload.objMax)||0,
    essayMax:storedItems.reduce((a,x)=>a+x.maxPts,0),
    essayEarned:0,
    totalMax:(Number(payload.objMax)||0)+storedItems.reduce((a,x)=>a+x.maxPts,0),
    status:"PENDING", // PENDING | AI_GRADED | APPROVED
    items:storedItems
  };
  const all=loadSubmissions();
  all.unshift(rec);
  saveSubmissions(all);
  global._otapActiveEssayPhotos={};

  // Push to Google Apps Script if configured (saves photo to Drive + server-side Gemini API if teacher configured it)
  const sheetsUrl=(global.siteConfig&&global.siteConfig.sheetsUrl)||"";
  if(sheetsUrl){
    try{
      const cloudPayload={
        action:"submitEssay",
        subId:rec.id,
        name:rec.studentName,
        cls:rec.cls,
        examId:rec.examId,
        examTitle:rec.examTitle,
        objEarned:rec.objEarned,
        objMax:rec.objMax,
        essayMax:rec.essayMax,
        items:items.map(it=>({
          qIndex:it.qIndex,
          maxPts:it.maxPts,
          rubric:it.rubric,
          studentText:it.studentText||"",
          photoBase64:it.photoDataUrl||""
        }))
      };
      fetch(sheetsUrl,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(cloudPayload)}).catch(()=>{});
    }catch(_){}
  }
  return rec;
}

/* --- Match handwritten student name/class against STUDENT_ROSTER --- */
function matchStudentInRoster(rawName,rawCls){
  const roster=global.STUDENT_ROSTER||{};
  const cleanCls=String(rawCls||"").toUpperCase().replace(/\s+/g,"");
  const norm=(s)=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ").trim();
  const targetN=norm(rawName);
  const clsKeys=Object.keys(roster);
  const searchClasses=cleanCls&&roster[cleanCls]?[cleanCls]:clsKeys;
  for(const ck of searchClasses){
    const hit=(roster[ck]||[]).find(nm=>norm(nm)===targetN||(targetN.length>=5&&norm(nm).includes(targetN)));
    if(hit)return{name:hit,cls:ck,matched:true};
  }
  return{name:rawName||"Chưa rõ tên",cls:cleanCls||"",matched:false};
}

/* --- Build Standardized 5-Rule Grading Prompt (used by BOTH Gemini Pro Mode A & Gemini API Mode B) --- */
function buildStandardGradingPrompt(submissionsToGrade){
  const payload=submissionsToGrade.map(sub=>({
    subId:sub.id,
    student:`${sub.studentName} (${sub.cls})`,
    exam:sub.examTitle,
    items:sub.items.map(it=>({
      qIndex:it.qIndex,
      maxPts:it.maxPts,
      question:it.qPreview,
      rubric:it.rubric,
      studentText:it.studentText||"(Xem ảnh bài giấy đính kèm)"
    }))
  }));
  return`Bạn là Giám khảo Tổ Toán THPT chấm bài TỰ LUẬN theo đúng 5 QUY TẮC CHUẨN:
1. Chấm chặt theo từng bước nguyên tử trong mảng rubric (0,25đ hoặc 0,5đ mỗi bước).
2. Chấm theo tương đương toán học (chấp nhận mọi cách giải hợp lệ khác lời giải mẫu, VD m ∈ (11;12] tương đương 11 < m ≤ 12).
3. Kiểm tra kỹ dấu biên (< vs ≤, ngoặc tròn vs ngoặc vuông) và điều kiện xác định.
4. Quy tắc kéo theo (ECF): sai bước trước nhưng đúng phương pháp bước sau thì đánh dấu needsReview:true và ghi chú rõ cho GV quyết định.
5. Với ảnh viết tay: BẮT BUỘC chép lại nguyên văn từng dòng vào "transcript" trước khi chấm; mỗi ý trừ điểm ghi nhận xét ≤ 20 từ; đánh giá confidence ("high"|"medium"|"low").

DỮ LIỆU BÀI LÀM CẦN CHẤM:
${JSON.stringify(payload,null,2)}

CHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON HỢP LỆ (không viết chữ thừa bên ngoài):
[{"subId":"...","detectedName":"","detectedClass":"","items":[{"qIndex":0,"transcript":"Chép lại bài làm HS","stepScores":[{"id":"S1","earned":0.25,"note":"Đúng"}],"earned":0.75,"confidence":"high","needsReview":false,"comment":"Nhận xét ngắn gọn"}]}]`;
}

function applyGradedJsonResults(jsonText){
  const m=String(jsonText||"").match(/\[[\s\S]*\]/);
  if(!m)throw new Error("Không tìm thấy mảng JSON [...] hợp lệ trong kết quả dán vào.");
  const arr=JSON.parse(m[0]);
  if(!Array.isArray(arr)||!arr.length)throw new Error("Mảng JSON rỗng.");
  const all=loadSubmissions();
  let updatedCnt=0;
  arr.forEach(res=>{
    const sub=all.find(s=>s.id===res.subId);
    if(!sub)return;
    if((!sub.studentName||sub.studentName.startsWith("Bài giấy #"))&&res.detectedName){
      const mt=matchStudentInRoster(res.detectedName,res.detectedClass||sub.cls);
      sub.studentName=mt.name;if(mt.cls)sub.cls=mt.cls;
    }
    let sumEssay=0;
    (res.items||[]).forEach(rIt=>{
      const target=sub.items.find(x=>Number(x.qIndex)===Number(rIt.qIndex))||sub.items[0];
      if(!target)return;
      if(rIt.transcript)target.transcript=String(rIt.transcript);
      if(Array.isArray(rIt.stepScores)&&rIt.stepScores.length>0){
        target.stepScores=target.rubric.map((rb,ri)=>{
          const hit=rIt.stepScores.find(s=>s.id===rb.id)||rIt.stepScores[ri]||{};
          const eVal=Math.max(0,Math.min(rb.pts,roundStep(hit.earned||0,0.25)));
          return{id:rb.id,desc:rb.desc,maxPts:rb.pts,earned:eVal,note:String(hit.note||"")};
        });
        target.earned=Math.min(target.maxPts,roundStep(target.stepScores.reduce((a,s)=>a+s.earned,0),0.25));
      }else{
        target.earned=Math.max(0,Math.min(target.maxPts,roundStep(rIt.earned||0,0.25)));
      }
      target.confidence=String(rIt.confidence||"medium").toLowerCase();
      target.needsReview=Boolean(rIt.needsReview||target.confidence!=="high");
      target.comment=String(rIt.comment||"Đã chấm bằng AI");
    });
    sumEssay=sub.items.reduce((a,x)=>a+(Number(x.earned)||0),0);
    sub.essayEarned=Math.round(sumEssay*100)/100;
    sub.status="AI_GRADED";
    updatedCnt++;
  });
  saveSubmissions(all);
  return updatedCnt;
}

/* --- MODE B: Direct Gemini Vision API Auto-Grader (supports both online text & compressed paper images) --- */
async function gradeSubmissionsWithGeminiApi(targetIds){
  const apiKey=(typeof global.athGetGeminiApiKey==="function"?global.athGetGeminiApiKey():"")||(document.getElementById("ai-gemini-key")?.value||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  if(!apiKey){alert("Chưa có Gemini API Key. Thầy có thể nhập API Key (Chế độ B) hoặc dùng nút '📦 Chép gói chấm Gemini Pro' (Chế độ A – 0đ API)!");return;}
  const all=loadSubmissions();
  const targets=all.filter(s=>targetIds?targetIds.includes(s.id):s.status==="PENDING");
  if(!targets.length){alert("Không có bài tự luận nào đang chờ chấm.");return;}
  const stEl=document.getElementById("eg-status-bar");
  const models=typeof global.otapDiscoverPriorityGeminiModels==="function"?await global.otapDiscoverPriorityGeminiModels(apiKey):["gemini-2.5-flash"];
  const model=models[0]||"gemini-2.5-flash";
  const url="https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent?key="+encodeURIComponent(apiKey);
  let okCount=0;
  for(let i=0;i<targets.length;i++){
    const sub=targets[i];
    if(stEl)stEl.innerText=`⏳ AI đang đọc & chấm bài ${i+1}/${targets.length}: ${sub.studentName} (${sub.cls})...`;
    const parts=[{text:buildStandardGradingPrompt([sub])}];
    for(const it of sub.items){
      if(it.photoId){
        const dUrl=await getPhotoIdb(it.photoId);
        const mB=dUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if(mB){
          parts.push({text:`Ảnh bài làm của Câu ${it.qIndex+1} (subId=${sub.id}):`});
          parts.push({inline_data:{mime_type:mB[1],data:mB[2]}});
        }
      }
    }
    try{
      const resp=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts}],generationConfig:{temperature:0.15,maxOutputTokens:4096}})});
      if(!resp.ok)continue;
      const data=await resp.json();
      const txt=data?.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("\n")||"";
      if(txt)okCount+=applyGradedJsonResults(txt);
    }catch(_){}
  }
  if(stEl)stEl.innerText=`✅ Đã chấm tự động xong ${okCount}/${targets.length} bài tự luận! Thầy rà nhanh các bài có cờ ⚠️ rồi bấm Chốt điểm.`;
  renderTeacherDashboard();
}

/* --- LUỒNG 2: Paper Batch Upload (GV nạp ảnh bài giấy cả lớp) --- */
async function handleTeacherPaperBatchUpload(ev){
  const files=Array.from(ev?.target?.files||[]);
  if(!files.length)return;
  const exSel=document.getElementById("eg-paper-exam-sel");
  const exId=exSel?.value||"";
  const exObj=(typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[]).find(e=>e&&e.id===exId);
  const qs=exObj&&typeof global.getQuestionsForExamEditor==="function"?global.getQuestionsForExamEditor(exObj):[];
  const essayQs=qs.map((q,qi)=>({q,qi})).filter(x=>x.q&&x.q.type==="essay");
  const activeEssays=essayQs.length>0?essayQs:[{q:{id:"PAPER_Q1",q:"Câu tự luận bài kiểm tra giấy",points:2.0,solution:""},qi:0}];
  const stEl=document.getElementById("eg-status-bar");
  if(stEl)stEl.innerText=`⏳ Đang nén ${files.length} ảnh bài giấy...`;
  const all=loadSubmissions();
  for(let fi=0;fi<files.length;fi++){
    const f=files[fi];
    const comp=await compressEssayPhoto(f);
    const subId="PAP_"+Date.now()+"_"+fi;
    const pId=`${subId}_Q0`;
    await savePhotoIdb(pId,comp);
    const items=activeEssays.map(({q,qi},k)=>({
      qIndex:qi,qId:q.id||"",qPreview:typeof global.otapStripHtmlKeepMathText==="function"?global.otapStripHtmlKeepMathText(q.q||"").slice(0,180):String(q.q||"").slice(0,180),
      maxPts:Number(q.points)||1.0,rubric:extractEssayRubric(q),studentText:"",photoId:k===0?pId:"",driveUrl:"",transcript:"",
      stepScores:extractEssayRubric(q).map(r=>({id:r.id,desc:r.desc,maxPts:r.pts,earned:0,note:""})),
      earned:0,confidence:"pending",needsReview:true,comment:"Ảnh bài giấy chờ chấm"
    }));
    all.unshift({
      id:subId,source:"paper",examId:exObj?exObj.id:"PAPER_EXAM",examTitle:exObj?exObj.title:"Bài kiểm tra giấy",
      studentName:`Bài giấy #${fi+1} (${f.name.replace(/\.[^.]+$/,"").slice(0,22)})`,cls:"",
      submittedAt:new Date().toLocaleString("vi-VN"),objEarned:0,objMax:0,
      essayMax:items.reduce((a,x)=>a+x.maxPts,0),essayEarned:0,totalMax:items.reduce((a,x)=>a+x.maxPts,0),
      status:"PENDING",items
    });
  }
  saveSubmissions(all);
  if(ev&&ev.target)ev.target.value="";
  if(stEl)stEl.innerText=`✔ Đã nạp ${files.length} ảnh bài giấy (đã nén ~100KB/ảnh). Bấm Chấm AI hoặc Chép gói Gemini Pro!`;
  renderTeacherDashboard();
}

/* --- Teacher Step Adjust, Finalize & Sync to examRecords / Excel / Sheets --- */
function adjustStepScore(subId,qIndex,stepIdx,delta){
  const all=loadSubmissions();
  const sub=all.find(s=>s.id===subId);if(!sub)return;
  const it=sub.items.find(x=>Number(x.qIndex)===Number(qIndex));if(!it||!it.stepScores[stepIdx])return;
  const st=it.stepScores[stepIdx];
  st.earned=Math.max(0,Math.min(st.maxPts,roundStep((Number(st.earned)||0)+delta,0.25)));
  it.earned=Math.min(it.maxPts,roundStep(it.stepScores.reduce((a,x)=>a+(Number(x.earned)||0),0),0.25));
  sub.essayEarned=Math.round(sub.items.reduce((a,x)=>a+(Number(x.earned)||0),0)*100)/100;
  saveSubmissions(all);
  renderTeacherDashboard();
}
function approveAndSyncSubmission(subId){
  const all=loadSubmissions();
  const sub=all.find(s=>s.id===subId);if(!sub)return;
  const nameInp=document.getElementById(`eg-stu-name-${subId}`);
  const clsInp=document.getElementById(`eg-stu-cls-${subId}`);
  if(nameInp&&nameInp.value.trim())sub.studentName=nameInp.value.trim();
  if(clsInp&&clsInp.value.trim())sub.cls=clsInp.value.trim().toUpperCase();
  sub.status="APPROVED";
  sub.items.forEach(it=>{it.needsReview=false;});
  saveSubmissions(all);
  const totalPts=(Number(sub.objEarned)||0)+(Number(sub.essayEarned)||0);
  const score10=sub.totalMax>0?Number(((totalPts/sub.totalMax)*10).toFixed(2)):Number(totalPts.toFixed(2));
  if(Array.isArray(global.examRecords)){
    const exIdx=global.examRecords.findIndex(r=>r&&r.exam===sub.examId&&r.name===sub.studentName&&(!sub.cls||r.cls===sub.cls));
    const detailStr=`TN:${fmtScore(sub.objEarned)}đ + TL:${fmtScore(sub.essayEarned)}đ (${sub.source==="paper"?"Giấy":"Online"})`;
    if(exIdx>=0){global.examRecords[exIdx].score=score10;global.examRecords[exIdx].detail=detailStr;global.examRecords[exIdx].status="DONE";}
    else{global.examRecords.push({time:sub.submittedAt,name:sub.studentName,cls:sub.cls||"Chưa gán lớp",exam:sub.examId,score:score10,detail:detailStr,tabSwitches:0,status:"DONE"});}
    if(typeof global.saveExamRecordsToStorage==="function")global.saveExamRecordsToStorage();
  }
  const sheetsUrl=(global.siteConfig&&global.siteConfig.sheetsUrl)||"";
  if(sheetsUrl){
    fetch(sheetsUrl,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action:"saveEssayGrade",subId:sub.id,name:sub.studentName,cls:sub.cls,exam:sub.examId,score:score10,essayEarned:sub.essayEarned,detail:`TN:${fmtScore(sub.objEarned)} + TL:${fmtScore(sub.essayEarned)}`})}).catch(()=>{});
  }
  const stEl=document.getElementById("eg-status-bar");
  if(stEl)stEl.innerText=`✅ Đã chốt điểm ${score10}đ cho ${sub.studentName} (${sub.cls||"?"}) và cập nhật Bảng điểm / Excel!`;
  renderTeacherDashboard();
}
function deleteSubmission(subId){
  if(!confirm("Xóa bài tự luận này khỏi danh sách chấm?"))return;
  saveSubmissions(loadSubmissions().filter(s=>s.id!==subId));
  renderTeacherDashboard();
}

/* --- MODE A: Copy Gemini Pro Batch Prompt & Import JSON --- */
function copyGeminiProBatchPrompt(){
  const all=loadSubmissions();
  const pending=all.filter(s=>s.status!=="APPROVED");
  if(!pending.length){alert("Không có bài tự luận nào cần chấm.");return;}
  const promptTxt=buildStandardGradingPrompt(pending.slice(0,15));
  const box=document.getElementById("eg-geminipro-box");
  const ta=document.getElementById("eg-geminipro-io");
  if(box)box.classList.remove("hidden");
  if(ta){ta.value=promptTxt;ta.select();}
  try{navigator.clipboard.writeText(promptTxt);}catch(_){}
  const stEl=document.getElementById("eg-status-bar");
  if(stEl)stEl.innerText=`📋 Đã chép gói chấm (${Math.min(15,pending.length)} bài) kèm biểu điểm 0,25đ! Dán sang Gemini Pro (kèm ảnh giấy nếu có) rồi dán JSON kết quả vào ô dưới.`;
}
function importGeminiProJsonFromBox(){
  const ta=document.getElementById("eg-geminipro-io");
  if(!ta||!ta.value.trim()){alert("Thầy hãy dán đoạn JSON kết quả chấm từ Gemini Pro vào ô trước.");return;}
  try{
    const cnt=applyGradedJsonResults(ta.value);
    alert(`✅ Đã nhập điểm & nhận xét tự luận cho ${cnt} học sinh từ Gemini Pro!`);
    document.getElementById("eg-geminipro-box")?.classList.add("hidden");
    renderTeacherDashboard();
  }catch(err){alert("❌ Lỗi đọc JSON: "+(err.message||err));}
}

/* --- Teacher Tab UI inside #view-stats-dashboard --- */
let _filterReviewOnly=false;
function toggleReviewOnlyFilter(checked){_filterReviewOnly=Boolean(checked);renderTeacherDashboard();}
async function renderTeacherDashboard(){
  const host=document.getElementById("stat-tab-body");
  if(!host)return;
  const all=loadSubmissions();
  const exams=(typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[]);
  const visible=_filterReviewOnly?all.filter(s=>s.status!=="APPROVED"&&s.items.some(it=>it.needsReview)):all;
  const needReviewCnt=all.filter(s=>s.status!=="APPROVED"&&s.items.some(it=>it.needsReview)).length;
  const exOpts=exams.slice(0,40).map(e=>`<option value="${escH(e.id)}">[Khối ${e.grade}] ${escH(e.title||e.id)}</option>`).join("");
  let html=`<div class="eg-panel-bar">
    <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:8px;">
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-sm" style="background:#7c3aed;color:#fff;" onclick="window.OTAP_ESSAY_GRADER.copyGeminiProBatchPrompt()">📦 Chép gói chấm Gemini Pro (0đ)</button>
        <button type="button" class="btn btn-sm" style="background:#0f766e;color:#fff;" onclick="window.OTAP_ESSAY_GRADER.gradeSubmissionsWithGeminiApi()">🤖 AI Chấm tự động (API)</button>
        <select id="eg-paper-exam-sel" style="width:auto;max-width:210px;padding:5px 8px;font-size:0.8rem;"><option value="">-- Đề cho bài giấy --</option>${exOpts}</select>
        <label class="btn btn-outline btn-sm" style="margin:0;cursor:pointer;">📷 Nạp ảnh bài giấy cả lớp<input type="file" accept="image/*" multiple style="display:none" onchange="window.OTAP_ESSAY_GRADER.handleTeacherPaperBatchUpload(event)"></label>
      </div>
      <label style="display:inline-flex;align-items:center;gap:5px;margin:0;font-size:0.81rem;font-weight:700;color:#b45309;cursor:pointer;"><input type="checkbox" ${_filterReviewOnly?"checked":""} onchange="window.OTAP_ESSAY_GRADER.toggleReviewOnlyFilter(this.checked)" style="width:auto;"><span>⚠️ Chỉ hiện cần duyệt (${needReviewCnt})</span></label>
    </div>
    <div id="eg-status-bar" style="font-size:0.82rem;font-weight:700;color:#0f766e;margin-bottom:6px;">Tổng: ${all.length} bài tự luận (${all.filter(s=>s.status==="APPROVED").length} đã chốt • ${needReviewCnt} cần GV xem).</div>
    <div id="eg-geminipro-box" class="hidden" style="background:#f5f3ff;border:1.5px solid #c4b5fd;border-radius:9px;padding:10px;margin-bottom:10px;">
      <div style="font-size:0.8rem;font-weight:700;color:#5b21b6;margin-bottom:4px;">📋 Bước 1: Chép nội dung bên dưới dán sang Gemini Pro • Bước 2: Dán mảng JSON Gemini Pro trả về vào chính ô này rồi bấm Nhập điểm:</div>
      <textarea id="eg-geminipro-io" rows="5" style="width:100%;font-family:monospace;font-size:0.78rem;padding:7px;border-radius:6px;border:1px solid #cbd5e1;"></textarea>
      <div style="display:flex;gap:6px;margin-top:6px;"><button type="button" class="btn btn-success btn-sm" onclick="window.OTAP_ESSAY_GRADER.importGeminiProJsonFromBox()">📥 Nhập JSON điểm từ Gemini Pro</button><button type="button" class="btn btn-ghost btn-sm" onclick="document.getElementById('eg-geminipro-box').classList.add('hidden')">Đóng</button></div>
    </div>
  </div>`;
  if(!visible.length){
    html+=`<div style="padding:18px;text-align:center;background:#f8fafc;border:1.5px dashed #cbd5e1;border-radius:10px;color:#64748b;font-size:0.88rem;">Chưa có bài tự luận nào trong bộ lọc này. Học sinh nộp câu tự luận Online hoặc thầy bấm <b>📷 Nạp ảnh bài giấy cả lớp</b> ở trên để bắt đầu chấm.</div>`;
    host.innerHTML=html;
    return;
  }
  const photoJobs=[];
  html+=visible.map(sub=>{
    const stBadge=sub.status==="APPROVED"?`<span class="badge" style="background:#dcfce7;color:#166534;">✅ Đã chốt</span>`:(sub.status==="AI_GRADED"?`<span class="badge" style="background:#fef3c7;color:#92400e;">🤖 AI đã chấm</span>`:`<span class="badge" style="background:#e2e8f0;color:#334155;">⏳ Chờ chấm</span>`);
    const totalPts=(Number(sub.objEarned)||0)+(Number(sub.essayEarned)||0);
    const sc10=sub.totalMax>0?((totalPts/sub.totalMax)*10).toFixed(2):totalPts.toFixed(2);
    const itemsHtml=sub.items.map(it=>{
      const imgSlotId=`eg-img-slot-${sub.id}-${it.qIndex}`;
      if(it.photoId)photoJobs.push({slotId:imgSlotId,photoId:it.photoId});
      const stepsHtml=(it.stepScores||[]).map((st,si)=>`<div class="eg-step-row"><span style="flex:1;"><b>${escH(st.id)}:</b> ${escH(st.desc)} ${st.note?`<em style="color:#475569;">(${escH(st.note)})</em>`:""}</span><span style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;"><button type="button" class="eg-mini-btn" onclick="window.OTAP_ESSAY_GRADER.adjustStepScore('${escH(sub.id)}',${it.qIndex},${si},-0.25)">−</button><b style="min-width:52px;text-align:center;color:#1e3a8a;">${fmtScore(st.earned)}/${fmtScore(st.maxPts)}đ</b><button type="button" class="eg-mini-btn" onclick="window.OTAP_ESSAY_GRADER.adjustStepScore('${escH(sub.id)}',${it.qIndex},${si},0.25)">+</button></span></div>`).join("");
      return`<div class="eg-split-grid">
        <div class="eg-col-left">
          <div style="font-size:0.78rem;font-weight:800;color:#1e3a8a;margin-bottom:4px;">Câu ${it.qIndex+1} (${fmtScore(it.maxPts)}đ) ${it.needsReview?'<span style="color:#dc2626;">⚠️ Cần GV xem</span>':""}</div>
          ${it.photoId?`<div id="${imgSlotId}" style="margin-bottom:6px;font-size:0.76rem;color:#64748b;">⏳ Đang tải ảnh bài giấy...</div>`:""}
          ${it.studentText?`<div style="background:#f8fafc;border:1px solid #e2e8f0;padding:7px 9px;border-radius:6px;font-size:0.83rem;white-space:pre-wrap;">${escH(it.studentText)}</div>`:""}
        </div>
        <div class="eg-col-right">
          ${it.transcript?`<div style="background:#eff6ff;border-left:3px solid #2563eb;padding:5px 8px;border-radius:4px;font-size:0.78rem;margin-bottom:6px;"><b>📝 AI đọc từ bài làm:</b> ${escH(it.transcript)}</div>`:""}
          <div style="display:grid;gap:4px;">${stepsHtml}</div>
          <div style="margin-top:6px;font-size:0.79rem;color:#059669;font-weight:700;">Điểm câu: ${fmtScore(it.earned)} / ${fmtScore(it.maxPts)}đ • ${escH(it.comment||"")}</div>
        </div>
      </div>`;
    }).join("");
    return`<div class="q-item-row" style="padding:10px 12px;margin-bottom:10px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          ${stBadge}<span class="badge">${sub.source==="paper"?"📄 Giấy":"💻 Online"}</span>
          <input type="text" id="eg-stu-name-${escH(sub.id)}" value="${escH(sub.studentName)}" style="width:165px;padding:3px 7px;font-size:0.82rem;font-weight:700;">
          <input type="text" id="eg-stu-cls-${escH(sub.id)}" value="${escH(sub.cls)}" placeholder="Lớp (VD 10A1)" style="width:76px;padding:3px 6px;font-size:0.82rem;">
          <span style="font-size:0.8rem;color:#475569;">${escH(sub.examTitle)} • Tổng quy đổi: <b style="color:#dc2626;">${sc10}đ</b></span>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" onclick="window.OTAP_ESSAY_GRADER.gradeSubmissionsWithGeminiApi(['${escH(sub.id)}'])">🤖 Chấm bài này</button>
          <button type="button" class="btn btn-success btn-sm" onclick="window.OTAP_ESSAY_GRADER.approveAndSyncSubmission('${escH(sub.id)}')">✅ Chốt điểm</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="window.OTAP_ESSAY_GRADER.deleteSubmission('${escH(sub.id)}')">🗑️</button>
        </div>
      </div>
      ${itemsHtml}
    </div>`;
  }).join("");
  host.innerHTML=html;
  for(const job of photoJobs){
    const dUrl=await getPhotoIdb(job.photoId);
    const el=document.getElementById(job.slotId);
    if(el&&dUrl)el.innerHTML=`<img src="${dUrl}" alt="Ảnh bài làm" style="width:100%;max-width:360px;border-radius:7px;border:1px solid #cbd5e1;cursor:zoom-in;" onclick="window.open(this.src,'_blank')">`;
    else if(el)el.innerText="(Ảnh lưu trên Drive hoặc phiên khác)";
  }
}

global.OTAP_ESSAY_GRADER={
  version:"4.0-v32-solution-guided-instant-grade",
  extractEssayRubric,
  switchStudentMode,
  toggleStepHint,
  buildStudentEssayControlsHtml,
  insertSym,
  gradeOnlineStepsInstant,
  isStepAnswerEquivalent,
  grantCameraGrace,
  handleStudentPhoto,
  removeStudentPhoto,
  captureOnlineEssaySubmission,
  buildStandardGradingPrompt,
  applyGradedJsonResults,
  gradeSubmissionsWithGeminiApi,
  handleTeacherPaperBatchUpload,
  adjustStepScore,
  approveAndSyncSubmission,
  deleteSubmission,
  copyGeminiProBatchPrompt,
  importGeminiProJsonFromBox,
  toggleReviewOnlyFilter,
  renderTeacherDashboard,
  loadSubmissions
};
})(window);
