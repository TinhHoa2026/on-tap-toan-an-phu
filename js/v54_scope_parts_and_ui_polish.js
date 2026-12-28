(function(global){
"use strict";

/* =========================================================================
   V54 — CHẶN LẠC HỌC KÌ TOÁN 10/11/12 + RÀ SOÁT & CHUYỂN CÂU LỆCH KHỐI/CHƯƠNG
       + HIỆN ĐỀ SỐ MẤY TRÊN MÀN HÌNH THI (GV/ADMIN)
       + PHÂN LOẠI & NHÓM RIÊNG ĐỀ 3 PHẦN – ĐỀ 4 PHẦN
       + GOM GỌN NÚT LỆNH & TINH CHỈNH BỐ CỤC GIAO DIỆN ĐẸP
   ========================================================================= */

function escH(s){
  return String(s==null?"":s)
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;");
}

function stripPlainV54(s){
  return String(s||"")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/<img\b[^>]*>/gi," ")
    .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ")
    .replace(/\s+/g," ")
    .trim();
}

/* =========================================================================
   1. NHẬN DIỆN CHÍNH XÁC CHƯƠNG/KHỐI CỦA CÂU HỎI & CHẶN LẠC HỌC KÌ (TOÁN 10/11/12)
   ========================================================================= */
function detectExactScopeMismatchV54(qObj){
  if(!qObj||typeof qObj!=="object")return null;
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const text=stripPlainV54(rawQ+" "+rawSol);
  if(text.length<10)return null;

  // 1. Toán 10 - Chương 7 (HK2): Phương pháp tọa độ trong mặt phẳng Oxy (đường thẳng, vectơ pháp tuyến, đường tròn, conic)
  const isOxyLineOrConic=/(hệ\s*tọa\s*độ\s*Oxy|mặt\s*phẳng\s*tọa\s*độ\s*Oxy|mặt\s*phẳng\s*Oxy)/i.test(text)
    &&/(vectơ\s*pháp\s*tuyến|véctơ\s*pháp\s*tuyến|vectơ\s*chỉ\s*phương|véctơ\s*chỉ\s*phương|phương\s*trình\s*tổng\s*quát|phương\s*trình\s*tham\s*số|khoảng\s*cách\s*từ.*đến\s*đường\s*thẳng|góc\s*giữa\s*hai\s*đường\s*thẳng|phương\s*trình\s*đường\s*tròn|phương\s*trình\s*chính\s*tắc\s*của\s*(?:elip|hypebol|parabol)|tiêu\s*cự|đường\s*chuẩn)/i.test(text)
    &&!/Oxyz|mặt\s*phẳng\s*\([A-Z]\)|mặt\s*cầu/i.test(text);
  if(isOxyLineOrConic){
    return{
      grade:"10",
      chapterId:"T10_C7",
      term:"HK2",
      label:"Toán 10 – Chương 7 (Phương pháp tọa độ trong mặt phẳng Oxy • HK2)"
    };
  }

  // 2. Toán 10 - Chương 6 (HK2): Tam thức bậc hai & BPT bậc hai
  if(/(tam\s*thức\s*bậc\s*hai|dấu\s*của\s*tam\s*thức|bất\s*phương\s*trình\s*bậc\s*hai\s*một\s*ẩn|phương\s*trình\s*quy\s*về\s*phương\s*trình\s*bậc\s*hai)/i.test(text)&&!/đạo\s*hàm|Oxyz/i.test(text)){
    return{
      grade:"10",
      chapterId:"T10_C6",
      term:"HK2",
      label:"Toán 10 – Chương 6 (Hàm số, đồ thị và ứng dụng • HK2)"
    };
  }

  // 3. Toán 10 - Chương 8 (HK2): Đại số tổ hợp
  if(/(quy\s*tắc\s*cộng|quy\s*tắc\s*nhân|hoán\s*vị|chỉnh\s*hợp|tổ\s*hợp|nhị\s*thức\s*newton|khai\s*triển\s*\([^)]+\)\^[45])/i.test(text)&&!/xác\s*suất\s*có\s*điều\s*kiện|bayes/i.test(text)){
    return{
      grade:"10",
      chapterId:"T10_C8",
      term:"HK2",
      label:"Toán 10 – Chương 8 (Đại số tổ hợp • HK2)"
    };
  }

  // 4. Toán 10 - Chương 9 (HK2): Xác suất cổ điển
  if(/(không\s*gian\s*mẫu|biến\s*cố\s*đối|xác\s*suất\s*của\s*biến\s*cố)/i.test(text)&&!/xác\s*suất\s*có\s*điều\s*kiện|công\s*thức\s*bayes|xác\s*suất\s*toàn\s*phần|độc\s*lập.*P\(A\s*∪\s*B\)/i.test(text)){
    return{
      grade:"10",
      chapterId:"T10_C9",
      term:"HK2",
      label:"Toán 10 – Chương 9 (Tính xác suất theo định nghĩa cổ điển • HK2)"
    };
  }

  // 5. Sử dụng bộ nhận diện câu thực tế V53 nếu có
  if(global.OTAP_V53&&typeof global.OTAP_V53.suggestRealworldTarget==="function"){
    const sug=global.OTAP_V53.suggestRealworldTarget(qObj);
    if(sug&&sug.grade&&sug.chapterId){
      const chNum=parseInt((String(sug.chapterId).match(/C(\d+)/i)||[0,1])[1],10);
      const term=(sug.grade==="10"&&chNum>=6)||(sug.grade==="11"&&chNum>=6)||(sug.grade==="12"&&chNum>=4)?"HK2":"HK1";
      return{
        grade:String(sug.grade),
        chapterId:String(sug.chapterId).toUpperCase(),
        lessonId:sug.lessonId||"",
        level:sug.level||qObj.level||"TH",
        term:term,
        label:"Toán "+sug.grade+" – "+sug.chapterId+" ("+sug.reason+")"
      };
    }
  }
  return null;
}

function installTerm1ScopeGuardV54(){
  if(typeof global.otapAuditExamByGroup2Tier1!=="function"||global.otapAuditExamByGroup2Tier1._v54Wrapped)return;
  const origTier1=global.otapAuditExamByGroup2Tier1;
  const wrapped=function(questions,aiObj,registry,options){
    const res=origTier1.apply(this,arguments);
    if(!res||!Array.isArray(questions))return res;

    const examGrade=String((aiObj&&aiObj.grade)||"12");
    const title=String((aiObj&&aiObj.title)||"");
    const isTerm1=/cuối\s*k[ìỳ]\s*1|giữa\s*k[ìỳ]\s*1|học\s*k[ìỳ]\s*1|\bhk\s*1\b|\bck\s*1\b/i.test(title);
    const reasonsByIndex={};
    Object.keys(res.reasonsByIndex||{}).forEach(function(k){
      reasonsByIndex[Number(k)]=(res.reasonsByIndex[k]||[]).slice();
    });

    questions.forEach(function(q,idx){
      if(!q)return;
      const det=detectExactScopeMismatchV54(q);
      if(!det)return;

      // Chặn lạc học kì 2 trong đề HK1 Toán 10 / 11
      if(isTerm1&&String(det.grade)===examGrade&&det.term==="HK2"){
        const msg="Lạc học kì (HK2 lọt vào đề HK1 Toán "+examGrade+"): câu này thuộc "+det.label+" — không có trong ma trận Học kì 1.";
        if(!reasonsByIndex[idx])reasonsByIndex[idx]=[];
        if(reasonsByIndex[idx].indexOf(msg)===-1)reasonsByIndex[idx].push(msg);
      }

      // Chặn lạc chương rõ rệt giữa các khối
      if(String(det.grade)!==examGrade&&((examGrade==="10"&&det.grade==="12")||(examGrade==="12"&&det.grade==="10"))){
        const msg="Lệch khối lớp: đề Toán "+examGrade+" nhưng câu hỏi thuộc "+det.label+".";
        if(!reasonsByIndex[idx])reasonsByIndex[idx]=[];
        if(reasonsByIndex[idx].indexOf(msg)===-1)reasonsByIndex[idx].push(msg);
      }
    });

    const nextRejected=Object.keys(reasonsByIndex).map(Number).sort(function(a,b){return a-b;});
    return Object.assign({},res,{
      passed:nextRejected.length===0,
      rejectedIndices:nextRejected,
      reasonsByIndex:reasonsByIndex
    });
  };
  wrapped._v54Wrapped=true;
  global.otapAuditExamByGroup2Tier1=wrapped;
}

/* =========================================================================
   2. MODAL RÀ SOÁT & TỰ ĐỘNG DI CHUYỂN HÀNG LOẠT CÂU LỆCH KHỐI / CHƯƠNG / BÀI
   ========================================================================= */
function scanMisplacedQuestionsAndPatternsV54(){
  const findings=[];
  const qs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  qs.forEach(function(q){
    if(!q||!q.id)return;
    const det=detectExactScopeMismatchV54(q);
    if(!det)return;
    const curG=String(q.grade||"12");
    const curCh=String(q.chapterId||(q.lessonId?String(q.lessonId).split("_").slice(0,2).join("_"):"")||"").toUpperCase();
    const wrongGrade=curG!==String(det.grade);
    const wrongChapter=Boolean(curCh&&det.chapterId&&curCh!==String(det.chapterId).toUpperCase());
    if(wrongGrade||wrongChapter){
      findings.push({
        kind:"question",
        id:q.id,
        ref:q,
        curGrade:curG,
        curCh:curCh||("T"+curG+"_?"),
        targetGrade:String(det.grade),
        targetCh:String(det.chapterId).toUpperCase(),
        targetLs:det.lessonId||"",
        targetLevel:det.level||q.level||"TH",
        preview:stripPlainV54((q._rawSource&&q._rawSource.q)||q.q||"").slice(0,115),
        reason:det.label
      });
    }
  });

  if(typeof global.otapLoadSelfLearnMemory==="function"){
    try{
      const mem=global.otapLoadSelfLearnMemory();
      const pats=(mem&&Array.isArray(mem.learnedPatterns))?mem.learnedPatterns:[];
      pats.forEach(function(p,idx){
        if(!p)return;
        const fakeQ={q:(p.canonicalTitle||p.title||"")+" "+(p.methodSummary||""),solution:"",realworld_scene:p.sceneKey||""};
        const det=detectExactScopeMismatchV54(fakeQ);
        if(!det)return;
        const curG=String(p.grade||"12");
        const curCh=String(p.chapterId||"").toUpperCase();
        if(curG!==String(det.grade)||(curCh&&curCh!==String(det.chapterId).toUpperCase())){
          findings.push({
            kind:"pattern",
            id:"PAT_"+idx,
            patternIdx:idx,
            ref:p,
            curGrade:curG,
            curCh:curCh||("T"+curG+"_?"),
            targetGrade:String(det.grade),
            targetCh:String(det.chapterId).toUpperCase(),
            targetLs:det.lessonId||"",
            targetLevel:det.level||p.level||"VD",
            preview:"🎓 Dạng AI đã học: "+String(p.canonicalTitle||p.title||"").slice(0,95),
            reason:det.label
          });
        }
      });
    }catch(_){}
  }
  return findings;
}

function openBatchScopeRelocateModalV54(){
  if(global.OTAP_V84&&typeof global.OTAP_V84.openAuditModal==="function"){
    global.OTAP_V84.openAuditModal("all");
    return;
  }
  let modal=document.getElementById("v54-batch-reloc-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v54-batch-reloc-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1320";
    modal.onclick=function(ev){if(ev.target===modal)modal.classList.add("hidden");};
    modal.innerHTML=
      "<div class='modal-box' style='max-width:860px;width:95vw;max-height:88vh;display:flex;flex-direction:column;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;'>"
          +"<h3 style='margin:0;color:#9a3412;font-size:1.02rem;'>🔍 RÀ SOÁT &amp; DI CHUYỂN CÂU LỆCH KHỐI / CHƯƠNG / BÀI</h3>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v54-batch-reloc-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
        +"<div id='v54-batch-reloc-summary' style='font-size:0.84rem;color:#334155;margin-bottom:10px;padding:8px 12px;border-radius:8px;background:#fff7ed;border:1px solid #fdba74;'></div>"
        +"<div id='v54-batch-reloc-list' style='flex:1 1 auto;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px;'></div>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid #e2e8f0;'>"
          +"<label style='display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;font-weight:700;cursor:pointer;margin:0;'><input type='checkbox' id='v54-reloc-chk-all' checked style='width:auto;' onchange=\"document.querySelectorAll('.v54-reloc-item-chk').forEach(function(c){c.checked=this.checked;}.bind(this))\"> Chọn tất cả</label>"
          +"<div style='display:flex;gap:8px;'>"
            +"<button type='button' class='btn btn-sm' id='v54-btn-exec-batch-reloc' style='background:#ea580c;color:#fff;' onclick='window.OTAP_V54.executeBatchRelocate()'>🚚 Di chuyển các mục đã chọn về đúng Khối/Chương/Bài</button>"
            +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v54-batch-reloc-modal').classList.add('hidden')\">Đóng</button>"
          +"</div>"
        +"</div>"
      +"</div>";
    document.body.appendChild(modal);
  }

  const findings=scanMisplacedQuestionsAndPatternsV54();
  global._v54BatchFindings=findings;
  const sumEl=document.getElementById("v54-batch-reloc-summary");
  const listEl=document.getElementById("v54-batch-reloc-list");
  const execBtn=document.getElementById("v54-btn-exec-batch-reloc");

  if(findings.length===0){
    sumEl.innerHTML="✅ <b>Tuyệt vời!</b> Toàn bộ Ngân hàng câu hỏi &amp; Bộ nhớ dạng toán thực tế hiện đang nằm đúng Khối / Chương / Bài (0 mục lệch).";
    listEl.innerHTML="<div style='text-align:center;color:#059669;padding:24px;font-weight:700;'>Không phát hiện câu hỏi hoặc dạng toán thực tế nào bị lệch khối/chương.</div>";
    if(execBtn)execBtn.disabled=true;
  }else{
    const qCnt=findings.filter(function(f){return f.kind==="question";}).length;
    const pCnt=findings.filter(function(f){return f.kind==="pattern";}).length;
    sumEl.innerHTML="⚠️ Phát hiện <b>"+findings.length+" mục lệch Khối/Chương/Bài</b> ("+qCnt+" câu trong Ngân hàng, "+pCnt+" dạng toán thực tế trong Bộ nhớ AI). Bấm nút cam bên dưới để tự động di chuyển sạch về đúng vị trí!";
    listEl.innerHTML=findings.map(function(f,i){
      return "<label style='display:flex;align-items:flex-start;gap:8px;padding:9px 11px;border:1px solid #e2e8f0;border-left:4px solid #ea580c;border-radius:8px;background:#fff;cursor:pointer;margin:0;'>"
        +"<input type='checkbox' class='v54-reloc-item-chk' value='"+i+"' checked style='width:auto;margin-top:3px;'>"
        +"<div style='flex:1;min-width:0;'>"
          +"<div style='font-size:0.8rem;font-weight:700;color:#0f172a;margin-bottom:3px;'>"
            +"<span style='background:#fee2e2;color:#b91c1c;padding:1px 6px;border-radius:6px;'>Đang ở: Toán "+escH(f.curGrade)+" • "+escH(f.curCh)+"</span>"
            +" <span style='color:#64748b;'>→</span> "
            +"<span style='background:#dcfce7;color:#166534;padding:1px 6px;border-radius:6px;'>Đích chuẩn: Toán "+escH(f.targetGrade)+" • "+escH(f.targetCh)+" ["+escH(f.targetLevel)+"]</span>"
          +"</div>"
          +"<div style='font-size:0.81rem;color:#334155;line-height:1.35;'>"+escH(f.preview)+"</div>"
          +"<div style='font-size:0.74rem;color:#9a3412;margin-top:2px;'>📌 "+escH(f.reason)+"</div>"
        +"</div>"
      +"</label>";
    }).join("");
    if(execBtn)execBtn.disabled=false;
  }
  modal.classList.remove("hidden");
}

function executeBatchRelocateV54(){
  const findings=Array.isArray(global._v54BatchFindings)?global._v54BatchFindings:[];
  const checked=Array.from(document.querySelectorAll(".v54-reloc-item-chk:checked")).map(function(c){return Number(c.value);});
  if(checked.length===0){alert("Thầy chưa tích chọn mục nào để di chuyển.");return;}

  let movedQ=0;
  let movedP=0;
  const savedBank=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
  let bankDirty=false;
  const mem=typeof global.otapLoadSelfLearnMemory==="function"?global.otapLoadSelfLearnMemory():null;
  let memDirty=false;

  checked.forEach(function(idx){
    const f=findings[idx];
    if(!f)return;
    if(f.kind==="question"&&f.ref){
      const q=f.ref;
      q.grade=f.targetGrade;
      q.chapterId=f.targetCh;
      if(f.targetLs)q.lessonId=f.targetLs;
      else q.lessonId=f.targetCh+"_B1";
      if(q.type!=="tf"&&f.targetLevel)q.level=f.targetLevel;
      if(global.OTAP_V52&&typeof global.OTAP_V52.healBrokenLatexInQuestion==="function"){
        global.OTAP_V52.healBrokenLatexInQuestion(q);
      }
      const bIdx=savedBank.findIndex(function(x){return x&&x.id===q.id;});
      if(bIdx>=0)savedBank[bIdx]=q;
      else savedBank.push(q);
      bankDirty=true;
      movedQ++;
    }else if(f.kind==="pattern"&&mem&&Array.isArray(mem.learnedPatterns)&&mem.learnedPatterns[f.patternIdx]){
      const p=mem.learnedPatterns[f.patternIdx];
      p.grade=f.targetGrade;
      p.chapterId=f.targetCh;
      if(f.targetLs)p.lessonId=f.targetLs;
      p.level=f.targetLevel||p.level||"VD";
      p.manualOverride=true;
      memDirty=true;
      movedP++;
    }
  });

  if(bankDirty&&typeof global.otapWriteJson==="function")global.otapWriteJson("CUSTOM_WORD_QUESTIONS",savedBank);
  if(memDirty&&typeof global.otapSaveSelfLearnMemory==="function")global.otapSaveSelfLearnMemory(mem);
  if(typeof global.renderQuestionBankTreePanel==="function")try{global.renderQuestionBankTreePanel();}catch(_){}

  alert("✅ ĐÃ DI CHUYỂN THÀNH CÔNG!\n\n• Câu hỏi Ngân hàng đã chuyển đúng Khối/Chương/Bài: "+movedQ+" câu\n• Dạng toán thực tế trong Bộ nhớ AI đã chuyển: "+movedP+" dạng");
  openBatchScopeRelocateModalV54();
}

/* =========================================================================
   3. PHÂN LOẠI ĐỀ 3 PHẦN – ĐỀ 4 PHẦN (CÓ TỰ LUẬN)
   ========================================================================= */
function classifyExamPartGroupV54(ex){
  if(!ex)return{key:"3_phan",label:"📘 3 phần",short:"3 phần",qCount:0,hasEssay:false,bg:"#e0f2fe",color:"#0369a1",border:"#7dd3fc"};
  const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
  const pubPools=global.PUBLISHED_EXAM_POOLS||{};
  let qs=Array.isArray(pools[ex.id])&&pools[ex.id].length>0?pools[ex.id]
    :(Array.isArray(pubPools[ex.id])&&pubPools[ex.id].length>0?pubPools[ex.id]
    :(Array.isArray(ex.questions)&&ex.questions.length>0?ex.questions:[]));

  const types=new Set();
  let qCount=qs.length;
  if(qs.length>0){
    qs.forEach(function(q){if(q)types.add(String(q.type||"mcq").toLowerCase());});
  }else if(Array.isArray(ex.matrix)&&ex.matrix.length>0){
    ex.matrix.forEach(function(r){
      if(r&&parseInt(r.count,10)>0){
        types.add(String(r.type||"mcq").toLowerCase());
        qCount+=parseInt(r.count,10)||0;
      }
    });
  }

  const hasEssay=types.has("essay");
  const partCount=types.size;
  if(hasEssay){
    return{
      key:"4_phan",
      label:"📗 4 phần (Có TL)",
      short:"4 phần",
      qCount:qCount,
      hasEssay:true,
      bg:"#f3e8ff",
      color:"#6d28d9",
      border:"#c4b5fd"
    };
  }
  if(partCount>=3||(types.has("mcq")&&(types.has("tf")||types.has("short")))){
    return{
      key:"3_phan",
      label:"📘 3 phần",
      short:"3 phần",
      qCount:qCount,
      hasEssay:false,
      bg:"#e0f2fe",
      color:"#0369a1",
      border:"#7dd3fc"
    };
  }
  return{
    key:"other",
    label:"📙 "+Math.max(1,partCount)+" phần",
    short:Math.max(1,partCount)+" phần",
    qCount:qCount,
    hasEssay:false,
    bg:"#fef3c7",
    color:"#b45309",
    border:"#fcd34d"
  };
}

/* =========================================================================
   4. HIỆN RÕ "ĐỀ SỐ MẤY" + MỨC ĐỘ + 3/4 PHẦN TRÊN MÀN HÌNH THI CHO GV/ADMIN (HÌNH 2)
   ========================================================================= */
function renderStaffExamBannerInExamScreenV54(meta,questions){
  const examScreen=document.getElementById("exam-screen");
  if(!examScreen)return;
  const isStaff=global.currentUser&&(global.currentUser.role==="admin"||global.currentUser.role==="teacher");
  let bar=document.getElementById("v54-staff-exam-info-bar");
  if(!isStaff){
    if(bar)bar.remove();
    return;
  }

  const ex=meta||{};
  const title=String(ex.title||"Đề kiểm tra");
  const mNum=title.match(/Đề\s*(\d+)/i);
  const examNumBadge=mNum?("ĐỀ "+mNum[1].padStart(2,"0")):("ĐỀ #"+String(ex.id||"").slice(-5));
  const lvRaw=String(ex.levelTier||"co_ban").toLowerCase();
  const lvLabel=/kha_gioi/.test(lvRaw)?"Level 3 (Khá–Giỏi)":(/chuan/.test(lvRaw)?"Level 2 (Chuẩn TN)":"Level 1 (Cơ bản)");
  const partInfo=classifyExamPartGroupV54(Object.assign({},ex,{questions:questions}));
  const qCnt=Array.isArray(questions)&&questions.length>0?questions.length:partInfo.qCount;
  const safeId=escH(ex.id||"");

  if(!bar){
    bar=document.createElement("div");
    bar.id="v54-staff-exam-info-bar";
    bar.style.cssText="max-width:880px;margin:10px auto 0;padding:8px 14px;border-radius:10px;background:linear-gradient(90deg,#eff6ff,#f8fafc);border:1.5px solid #93c5fd;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;";
    const examBar=examScreen.querySelector(".exam-bar");
    if(examBar&&examBar.parentNode){
      examBar.parentNode.insertBefore(bar,examBar.nextSibling);
    }else{
      examScreen.insertBefore(bar,examScreen.firstChild);
    }
  }

  bar.innerHTML=
    "<div style='display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:0.83rem;'>"
      +"<span style='background:#1d4ed8;color:#fff;padding:3px 9px;border-radius:999px;font-weight:800;letter-spacing:0.3px;'>📋 "+escH(examNumBadge)+"</span>"
      +"<span style='background:"+partInfo.bg+";color:"+partInfo.color+";border:1px solid "+partInfo.border+";padding:2px 8px;border-radius:999px;font-weight:800;font-size:0.76rem;'>"+escH(partInfo.label)+" • "+qCnt+" câu</span>"
      +"<span style='background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;padding:2px 8px;border-radius:999px;font-weight:700;font-size:0.76rem;'>"+escH(lvLabel)+"</span>"
      +"<strong style='color:#0f172a;'>"+escH(title)+"</strong>"
    +"</div>"
    +(safeId
      ?"<div style='display:flex;gap:6px;flex-wrap:wrap;'>"
        +"<button type='button' class='btn btn-outline btn-xs' style='padding:3px 9px;font-size:0.76rem;' onclick=\"if(typeof openExamEditorModal==='function')openExamEditorModal('"+safeId+"')\">✏️ Sửa đề này</button>"
        +"<button type='button' class='btn btn-outline btn-xs' style='padding:3px 9px;font-size:0.76rem;border-color:#7c3aed;color:#6d28d9;' onclick=\"if(typeof openExamAuditModal==='function')openExamAuditModal('"+safeId+"')\">🔎 Rà soát đề</button>"
      +"</div>"
      :"");
}

/* =========================================================================
   5. TĂNG CƯỜNG panel-exams: BADGE 3 PHẦN / 4 PHẦN + NHÓM RIÊNG + GOM GỌN NÚT LỆNH
   ========================================================================= */
function enhanceExamsPanelDomV54(){
  const panel=document.getElementById("panel-exams");
  if(!panel)return;

  const allExams=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
  const examById=new Map();
  allExams.forEach(function(e){if(e&&e.id)examById.set(e.id,e);});

  const activePartFilter=global._v54ExamPartFilter||"ALL";
  let count3=0,count4=0,countOther=0;

  // 1. Gắn badge "📘 3 phần" / "📗 4 phần (Có TL)" lên từng thẻ đề và gán data-v54-part
  const tiles=Array.from(panel.querySelectorAll(".exam-tile"));
  tiles.forEach(function(tile){
    const btnWithId=tile.querySelector("[data-exam-id]");
    const exId=btnWithId?btnWithId.getAttribute("data-exam-id"):"";
    const ex=examById.get(exId);
    const pInfo=classifyExamPartGroupV54(ex);
    tile.dataset.v54Part=pInfo.key;

    if(pInfo.key==="4_phan")count4++;
    else if(pInfo.key==="3_phan")count3++;
    else countOther++;

    // Gắn badge vào cạnh badge Level / Đề XX
    if(!tile.querySelector(".v54-part-badge")){
      const topRow=tile.querySelector("div > div");
      const badgeWrap=topRow&&topRow.children[1];
      if(badgeWrap){
        const b=document.createElement("span");
        b.className="v54-part-badge";
        b.style.cssText="background:"+pInfo.bg+";color:"+pInfo.color+";border:1px solid "+pInfo.border+";border-radius:10px;padding:1px 7px;font-size:0.7rem;font-weight:800;white-space:nowrap;";
        b.textContent=pInfo.label;
        badgeWrap.appendChild(b);
      }
    }
  });

  // 2. Chèn thanh lọc nhanh "Tất cả | 📘 Đề 3 phần | 📗 Đề 4 phần (Có Tự luận)"
  const lvBar=panel.querySelector(".exam-lv-bar");
  if(lvBar&&!panel.querySelector("#v54-part-filter-bar")){
    const fBar=document.createElement("div");
    fBar.id="v54-part-filter-bar";
    fBar.style.cssText="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:-6px 0 12px;padding:7px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:9px;";
    const mkPill=function(key,txt,cnt,col){
      const act=activePartFilter===key;
      const st=act
        ?"background:"+col+";color:#fff;border:1px solid "+col+";"
        :"background:#fff;color:#334155;border:1px solid #cbd5e1;";
      return "<button type='button' class='btn btn-xs' style='"+st+"border-radius:999px;padding:3px 10px;font-size:0.77rem;font-weight:700;' onclick=\"window._v54ExamPartFilter='"+key+"';if(typeof renderExamsPanel==='function')renderExamsPanel();\">"+txt+" <span style='opacity:0.85;'>("+cnt+")</span></button>";
    };
    fBar.innerHTML=
      "<span style='font-size:0.78rem;font-weight:800;color:#475569;margin-right:2px;'>📂 Phân loại phần thi:</span>"
      +mkPill("ALL","Tất cả",tiles.length,"#1e3a8a")
      +mkPill("3_phan","📘 Đề 3 phần (TN + Đ/S + TLN)",count3,"#0369a1")
      +mkPill("4_phan","📗 Đề 4 phần (Có Tự luận)",count4,"#6d28d9")
      +(countOther>0?mkPill("other","📙 1–2 phần",countOther,"#b45309"):"");
    lvBar.parentNode.insertBefore(fBar,lvBar.nextSibling);
  }

  // 3. Nhóm riêng các thẻ đề trong mỗi .exam-cards-grid thành Nhóm 3 phần và Nhóm 4 phần
  const grids=Array.from(panel.querySelectorAll(".exam-cards-grid"));
  grids.forEach(function(grid){
    if(grid.dataset.v54Grouped==="1")return;
    const gridTiles=Array.from(grid.children).filter(function(el){return el.classList&&el.classList.contains("exam-tile");});
    if(gridTiles.length===0)return;

    const visibleTiles=gridTiles.filter(function(t){
      return activePartFilter==="ALL"||t.dataset.v54Part===activePartFilter;
    });
    const g3=visibleTiles.filter(function(t){return t.dataset.v54Part==="3_phan";});
    const g4=visibleTiles.filter(function(t){return t.dataset.v54Part==="4_phan";});
    const gO=visibleTiles.filter(function(t){return t.dataset.v54Part!=="3_phan"&&t.dataset.v54Part!=="4_phan";});

    grid.dataset.v54Grouped="1";
    const wrapper=document.createElement("div");
    wrapper.className="v54-grouped-grids-wrap";
    wrapper.style.cssText="display:flex;flex-direction:column;gap:12px;";

    const appendGroup=function(title,bg,border,color,items){
      if(items.length===0)return;
      const sec=document.createElement("div");
      sec.style.cssText="border:1px solid "+border+";border-radius:10px;background:#fff;padding:10px;";
      const hd=document.createElement("div");
      hd.style.cssText="display:flex;justify-content:space-between;align-items:center;padding:5px 10px;margin-bottom:9px;border-radius:7px;background:"+bg+";color:"+color+";font-size:0.8rem;font-weight:800;";
      hd.innerHTML="<span>"+title+"</span><span style='background:#fff;border:1px solid "+border+";border-radius:999px;padding:1px 8px;font-size:0.74rem;'>"+items.length+" đề</span>";
      const subGrid=document.createElement("div");
      subGrid.className="exam-cards-grid";
      subGrid.dataset.v54Grouped="1";
      items.forEach(function(it){subGrid.appendChild(it);});
      sec.appendChild(hd);
      sec.appendChild(subGrid);
      wrapper.appendChild(sec);
    };

    if(visibleTiles.length===0){
      wrapper.innerHTML="<div style='padding:10px 14px;font-size:0.81rem;color:#64748b;font-style:italic;'>Không có đề thuộc nhóm đang lọc trong mục này.</div>";
    }else{
      appendGroup("📘 NHÓM ĐỀ 3 PHẦN (Trắc nghiệm • Đúng/Sai • Trả lời ngắn)","#f0f9ff","#bae6fd","#0369a1",g3);
      appendGroup("📗 NHÓM ĐỀ 4 PHẦN (Có Phần IV Tự luận)","#faf5ff","#ddd6fe","#6d28d9",g4);
      appendGroup("📙 NHÓM ĐỀ 1–2 PHẦN (Ôn luyện nhanh)","#fffbeb","#fde68a","#b45309",gO);
    }
    grid.parentNode.replaceChild(wrapper,grid);
  });

  // 4. Gom gọn thanh nút lệnh trong .panel-actions (Chính lộ ra ngoài, phụ gom vào "⚙️ Công cụ ▾")
  const actionsBar=panel.querySelector(".panel-actions");
  const isStaff=global.currentUser&&(global.currentUser.role==="admin"||global.currentUser.role==="teacher");
  if(actionsBar&&isStaff&&!actionsBar.querySelector("#v54-tools-dropdown-wrap")){
    const btns=Array.from(actionsBar.querySelectorAll(":scope > button"));
    const secondaryBtns=[];
    btns.forEach(function(b){
      const txt=(b.textContent||"").trim();
      if(/Di chuyển đề|Bổ sung câu|Đồng bộ số đề|Xóa hết/i.test(txt)){
        secondaryBtns.push(b);
      }
    });

    // Nút 1 chạm "🔍 Quét lệch khối/chương" gọn gàng
    const scanBtn=document.createElement("button");
    scanBtn.type="button";
    scanBtn.className="btn btn-outline btn-sm";
    scanBtn.style.cssText="border-color:#ea580c;color:#c2410c;font-weight:700;";
    scanBtn.textContent="🔍 Quét lệch khối/chương";
    scanBtn.title="Rà soát toàn bộ câu thực tế & ngân hàng bị lệch Khối/Chương/Bài để di chuyển 1 chạm";
    scanBtn.onclick=openBatchScopeRelocateModalV54;
    actionsBar.appendChild(scanBtn);

    if(secondaryBtns.length>0){
      const wrap=document.createElement("div");
      wrap.id="v54-tools-dropdown-wrap";
      wrap.style.cssText="position:relative;display:inline-flex;";
      const trig=document.createElement("button");
      trig.type="button";
      trig.className="btn btn-outline btn-sm";
      trig.style.cssText="font-weight:700;";
      trig.textContent="⚙️ Công cụ đề ▾";
      const menu=document.createElement("div");
      menu.className="v54-tools-menu hidden";
      menu.style.cssText="position:absolute;right:0;top:calc(100% + 5px);z-index:200;min-width:215px;background:#fff;border:1.5px solid #cbd5e1;border-radius:10px;box-shadow:0 10px 25px rgba(15,23,42,0.14);padding:6px;display:flex;flex-direction:column;gap:4px;";
      secondaryBtns.forEach(function(sb){
        sb.style.width="100%";
        sb.style.textAlign="left";
        sb.style.justifyContent="flex-start";
        sb.addEventListener("click",function(){menu.classList.add("hidden");});
        menu.appendChild(sb);
      });
      trig.onclick=function(ev){
        ev.stopPropagation();
        menu.classList.toggle("hidden");
      };
      document.addEventListener("click",function(){menu.classList.add("hidden");});
      wrap.appendChild(trig);
      wrap.appendChild(menu);
      actionsBar.appendChild(wrap);
    }
  }
}

/* =========================================================================
   6. BƠM CSS TINH CHỈNH TỔNG THỂ NÚT LỆNH & BỐ CỤC ĐẸP
   ========================================================================= */
function injectV54PolishStyles(){
  if(document.getElementById("v54-ui-polish-style"))return;
  const st=document.createElement("style");
  st.id="v54-ui-polish-style";
  st.textContent=
    "#staff-topbar-actions{gap:6px !important;align-items:center !important;}"
    +"#staff-topbar-actions .btn{height:34px;padding:0 11px !important;font-size:0.8rem !important;border-radius:9px !important;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;box-shadow:0 1px 2px rgba(15,23,42,0.06);}"
    +".panel-actions{gap:6px !important;align-items:center !important;}"
    +".panel-actions .btn{height:32px;padding:0 10px !important;font-size:0.79rem !important;border-radius:8px !important;display:inline-flex;align-items:center;gap:4px;}"
    +".exam-tile{border-radius:12px !important;padding:12px 13px !important;box-shadow:0 2px 6px rgba(15,23,42,0.05) !important;transition:transform 0.14s ease,box-shadow 0.14s ease;}"
    +".exam-tile:hover{transform:translateY(-1px);box-shadow:0 6px 14px rgba(15,23,42,0.09) !important;}"
    +".exam-staff-strip{display:grid !important;grid-template-columns:repeat(auto-fit,minmax(62px,1fr));gap:5px !important;margin-top:6px !important;}"
    +".exam-staff-strip > button, .exam-staff-strip .exam-more-btn{border-radius:7px !important;font-size:0.76rem !important;padding:4px 6px !important;font-weight:700 !important;}"
    +".v54-tools-menu.hidden{display:none !important;}";
  document.head.appendChild(st);
}

/* =========================================================================
   CÀI ĐẶT HOOK V54
   ========================================================================= */
function installAllV54Hooks(){
  injectV54PolishStyles();
  installTerm1ScopeGuardV54();

  if(typeof global.beginExamSession==="function"&&!global.beginExamSession._v54Wrapped){
    const origBegin=global.beginExamSession;
    const wrappedBegin=function(meta,rawQuestions){
      const r=origBegin.apply(this,arguments);
      try{renderStaffExamBannerInExamScreenV54(meta,rawQuestions);}catch(_){}
      return r;
    };
    wrappedBegin._v54Wrapped=true;
    global.beginExamSession=wrappedBegin;
  }

  if(typeof global.renderExamsPanel==="function"&&!global.renderExamsPanel._v54Wrapped){
    const origRenderExams=global.renderExamsPanel;
    const wrappedRenderExams=function(){
      const r=origRenderExams.apply(this,arguments);
      try{enhanceExamsPanelDomV54();}catch(_){}
      return r;
    };
    wrappedRenderExams._v54Wrapped=true;
    global.renderExamsPanel=wrappedRenderExams;
  }

  // Gắn nút "🔍 Quét lệch khối/chương" vào Ngân hàng câu hỏi nếu đang mở
  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v54Wrapped){
    const origBank=global.renderQuestionBankTreePanel;
    const wrappedBank=function(){
      const r=origBank.apply(this,arguments);
      try{
        const bp=document.getElementById("panel-bank");
        const act=bp&&bp.querySelector(".panel-actions");
        if(act&&!act.querySelector("#v54-bank-scan-btn")){
          const b=document.createElement("button");
          b.id="v54-bank-scan-btn";
          b.type="button";
          b.className="btn btn-outline btn-sm";
          b.style.cssText="border-color:#ea580c;color:#c2410c;font-weight:700;";
          b.textContent="🔍 Quét & Chuyển câu lệch khối/chương";
          b.onclick=openBatchScopeRelocateModalV54;
          act.appendChild(b);
        }
      }catch(_){}
      return r;
    };
    wrappedBank._v54Wrapped=true;
    global.renderQuestionBankTreePanel=wrappedBank;
  }
}

installAllV54Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installAllV54Hooks();
    enhanceExamsPanelDomV54();
  });
}

global.OTAP_V54={
  version:"54.0-scope-parts-and-ui-polish",
  detectExactScopeMismatch:detectExactScopeMismatchV54,
  classifyExamPartGroup:classifyExamPartGroupV54,
  openBatchScopeRelocateModal:openBatchScopeRelocateModalV54,
  executeBatchRelocate:executeBatchRelocateV54,
  renderStaffExamBanner:renderStaffExamBannerInExamScreenV54,
  enhanceExamsPanelDom:enhanceExamsPanelDomV54
};
})(window);
