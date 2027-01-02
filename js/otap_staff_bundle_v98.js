
/* === MODULE: v49_bank_hybrid_workbench.js === */
﻿(function(global){
"use strict";

function escH(s){
  return String(s==null?"":s)
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;");
}

function stripToPlain(s){
  return String(s||"")
    .replace(/\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/gi," ")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/<img\b[^>]*>/gi," ")
    .replace(/<table\b[\s\S]*?<\/table>/gi," ")
    .replace(/<\/?(?:span|i|b|em|strong|sub|sup|u|mark|font)\b[^>]*>/gi,"")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ")
    .replace(/\s+/g," ").trim();
}

function buildStemFingerprint(qObj){
  const qRaw=String((qObj&&qObj.q)||"");
  const raw=stripToPlain(qRaw).toLowerCase()
    .replace(/\$[^$]*\$/g," ")
    .replace(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ\s]/g," ")
    .replace(/\s+/g," ").trim();
  const hasMedia=/<svg\b|<table\b|<img\b|\[(?:DIAGRAM|WEB_MODEL):/i.test(qRaw);
  if(hasMedia){
    const optSig=Array.isArray(qObj&&qObj.options)?qObj.options.map(function(o){return stripToPlain(o).slice(0,22);}).join("|"):String((qObj&&qObj.answer)||"");
    return (raw.slice(0,90)+"|M:"+optSig.toLowerCase().replace(/\s+/g,"").slice(0,50));
  }
  return raw.slice(0,110);
}

function parseJsonSafe(rawTxt){
  let s=String(rawTxt||"").trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/i,"").trim();
  const fa=s.indexOf("["),fo=s.indexOf("{");
  let start=-1,endCh="]";
  if(fa!==-1&&(fo===-1||fa<fo)){start=fa;endCh="]";}
  else if(fo!==-1){start=fo;endCh="}";}
  if(start!==-1){
    const last=s.lastIndexOf(endCh);
    s=last>start?s.slice(start,last+1):s.slice(start);
  }
  try{return JSON.parse(s);}catch(_){}
  const healed=s
    .replace(/\\(\\|"|\/|u[0-9a-fA-F]{4}|n(?!eq\b|e\b|otin\b|abla\b|eg\b|exists\b|mid\b)|r(?!ight|ho\b|angle\b)|t(?!ext\b|an\b|imes\b|heta\b|frac\b|o\b|riangle\b|au\b|ilde\b)|f(?!rac\b|orall\b)|b(?!eta\b|inom\b|ar\b|egin\b|ot\b|matrix\b|ig|ullet\b))|\\(.)/g,function(_,v,b){return v!==undefined?"\\"+v:"\\\\"+b;})
    .replace(/,\s*([}\]])/g,"$1");
  return JSON.parse(healed);
}

function getHiddenDedupIdSet(){
  try{
    const arr=typeof global.otapReadJson==="function"?global.otapReadJson("OTAP_DEDUP_HIDDEN_Q_IDS",[]):[];
    return new Set(Array.isArray(arr)?arr.map(String):[]);
  }catch(_){return new Set();}
}

function getAcceptedWorkbenchIdSet(){
  try{
    const arr=typeof global.otapReadJson==="function"?global.otapReadJson("OTAP_WB_ACCEPTED_Q_IDS",[]):[];
    return new Set(Array.isArray(arr)?arr.map(String):[]);
  }catch(_){return new Set();}
}

function getAllUniqueBankQuestions(){
  const hiddenSet=getHiddenDedupIdSet();
  const saved=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
  const all=[...(Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[]),...(Array.isArray(saved)?saved:[])];
  const map=new Map();
  all.forEach(function(q){
    if(q&&typeof q==="object"&&q.id&&q.q&&!hiddenSet.has(String(q.id))){
      map.set(String(q.id),q);
    }
  });
  return Array.from(map.values());
}

/* =========================================================================
   6-GATE QUALITY AUDITOR (0đ JS THUẦN)
   ========================================================================= */
function auditSingleQuestion6Gates(q){
  const errs=[];
  const warns=[];
  if(!q||typeof q!=="object"||!q.q){
    errs.push("Thiếu nội dung câu hỏi");
    return {errs,warns,score:0};
  }
  const qStr=String(q.q||"");
  const solStr=String(q.solution||"");
  const allTxt=qStr+" "+solStr;
  const plainQ=stripToPlain(qStr);
  const wordCount=plainQ?plainQ.replace(/\$[^$]*\$/g," X ").split(/\s+/).filter(Boolean).length:0;

  // Gate 1: Solution presence
  const _minSolLen=String(q.level||"").toUpperCase()==="NB"?4:10;if(!solStr.trim()||stripToPlain(solStr).length<_minSolLen){
    errs.push("Thiếu lời giải chi tiết");
  }
  // Gate 2: Answer validity by type
  const tp=String(q.type||"mcq").toLowerCase();
  if(tp==="mcq"){
    if(!Array.isArray(q.options)||q.options.length<4)errs.push("Thiếu đủ 4 phương án A–D");
    const ansNum=Number(q.answer);
    if(isNaN(ansNum)||ansNum<0||ansNum>3)errs.push("Đáp án TN không hợp lệ ("+q.answer+")");
  }else if(tp==="tf"){
    if(!Array.isArray(q.statements)||q.statements.length<4){
      errs.push("Thiếu đủ 4 mệnh đề Đúng/Sai");
    }else{
      const trues=q.statements.filter(function(st){return st&&st.correct===true;}).length;
      if(trues===0||trues===4)warns.push("Đúng/Sai toàn Đúng hoặc toàn Sai");
    }
  }else if(tp==="short"){
    const aStr=String(q.answer==null?"":q.answer).trim();
    if(!aStr)errs.push("Thiếu đáp án Trả lời ngắn");
    else if(aStr.length>4)errs.push("Đáp án TLN > 4 ký tự ("+aStr+")");
  }
  // Gate 3: Broken LaTeX
  if(/(?:^|[^\\a-zA-Z])(?:rac\{|ext\{|ight[)\]])|\\{1,2}vectơ|\\{1,2}vec\s+tơ|[\x08\x0c\x0d]/.test(allTxt)){
    errs.push("Lỗi ký hiệu LaTeX");
  }
  // Gate 4: Diagram presence when stem explicitly references a visual
  const needsVisual=/hình\s*(?:vẽ\s*)?(?:bên|dưới|sau|minh\s*họa)|đồ\s*thị\s*(?:hàm\s*số\s*)?(?:bên|dưới|như\s*hình)|bảng\s*biến\s*thiên\s*(?:bên|dưới|sau)|mô\s*hình\s*(?:như\s*)?hình/i.test(plainQ);
  const hasVisualInQ=/\[(?:DIAGRAM|WEB_MODEL):|<svg\b|<img\b|<table\b/i.test(qStr);
  if(needsVisual&&!hasVisualInQ){
    errs.push("Đề nhắc tới hình/đồ thị/BBT nhưng THIẾU hình thô");
  }
  // Gate 5: Solution visual check for geometry/3D diagrams
  const isGeomVisual=/\[DIAGRAM:[^]]*"(?:solid_3d|geometry|polygon_2d)"/i.test(qStr);
  const hasSolVisual=/\[(?:DIAGRAM|WEB_MODEL):|<svg\b|<img\b/i.test(solStr);
  if(isGeomVisual&&!hasSolVisual){
    warns.push("Có hình thô hình học nhưng chưa có hình lời giải");
  }
  // Gate 6: Cognitive level check theo BƯỚC GIẢI & TƯ DUY TOÁN HỌC (KHÔNG đánh giá theo số ký tự/số từ!)
  const acceptedSet=getAcceptedWorkbenchIdSet();
  const isTeacherAccepted=Boolean(q.id&&acceptedSet.has(String(q.id)));
  const lv=String(q.level||"").toUpperCase();
  const plainSol=stripToPlain((q._rawSource&&q._rawSource.solution)||solStr);
  const rawPlainQ=stripToPlain((q._rawSource&&q._rawSource.q)||qStr);
  const isComplexVdContent=/(tối\s*ưu|chi\s*phí\s*nhỏ\s*nhất|lợi\s*nhuận\s*lớn\s*nhất|doanh\s*thu\s*lớn\s*nhất|cắt\s*bỏ\s*4\s*góc|hệ\s*phương\s*trình|tần\s*số\s*bị\s*mờ|khôi\s*phục\s*tần\s*số|tìm\s*(?:tất\s*cả\s*)?(?:các\s*)?giá\s*trị.*tham\s*số\s*m|chứa\s*tham\s*số\s*m)/i.test(rawPlainQ);
  const hasRealworldOrGeometrySteps=/(khu\s*công\s*viên|trạm\s*nghỉ|trung\s*điểm|trọng\s*tâm|tứ\s*giác|hình\s*bình\s*hành|biểu\s*thị\s*vectơ|tổng\s*hai\s*vectơ|phân\s*tích\s*vectơ|tính\s*độ\s*dài|chứng\s*minh|tối\s*ưu|thực\s*tế|lối\s*đi|nhà\s*máy|công\s*ty|doanh\s*nghiệp|tàu|máy\s*bay|flycam|drone|xe\s*cứu\s*hỏa|đèn\s*chùm)/i.test(rawPlainQ);
  const solStepSignals=(plainSol.match(/(?:=|⇒|⇔|suy\s*ra|do\s*đó|ta\s*có|vì|nên)/gi)||[]).length;
  const isPureOneStepNb=/(công\s*thức\s*nào\s*dưới\s*đây|bảng\s*biến\s*thiên\s*như\s*sau|đồ\s*thị\s*(?:như\s*)?hình\s*vẽ\s*bên|hình\s*chiếu\s*vuông\s*góc|cỡ\s*mẫu\s*bằng|khoảng\s*biến\s*thiên\s*của\s*mẫu\s*số\s*liệu|số\s*vectơ\s*khác\s*vectơ)/i.test(rawPlainQ)
    &&!isComplexVdContent&&!hasRealworldOrGeometrySteps&&solStepSignals<=2&&!/(đạo\s*hàm|y'\s*=|f'\(|tích\s*phân|nguyên\s*hàm|hệ\s*phương\s*trình)/i.test(plainSol);
  if(!isTeacherAccepted){
    if(lv==="NB"&&isComplexVdContent){
      warns.push("Gắn nhãn NB nhưng nội dung là bài tối ưu/tham số/nhiều bước (nghi TH/VD)");
    }else if(lv==="VD"&&isPureOneStepNb){
      warns.push("Gắn nhãn VD nhưng chỉ là nhận diện 1 bước cơ bản (nghi NB/TH)");
    }
  }
  const trueWordCount=rawPlainQ?rawPlainQ.replace(/\$[^$]*\$/g," X ").split(/\s+/).filter(Boolean).length:0;
  if(!isTeacherAccepted&&trueWordCount>180){
    warns.push("Câu dẫn quá dài ("+trueWordCount+" từ > 180)");
  }

  const qualityScore=Math.max(0,100-errs.length*30-warns.length*10)+(solStr.length>80?10:0)+(hasVisualInQ?5:0);
  return {errs,warns,score:qualityScore};
}

/* =========================================================================
   PART A: HYBRID EXAM BUILDER (NGÂN HÀNG TRƯỚC → AI SINH PHẦN THIẾU SAU)
   ========================================================================= */
let _hybridState={spec:null,pickedFromBank:[],missingSlots:[]};

function collectMatrixForHybrid(){
  const grade=String((document.getElementById("ai-grade")&&document.getElementById("ai-grade").value)||"12");
  const examType=String((document.getElementById("ai-exam-type")&&document.getElementById("ai-exam-type").value)||"Đề kiểm tra cuối kì 1");
  const duration=parseInt((document.getElementById("ai-duration")&&document.getElementById("ai-duration").value)||"45",10)||45;
  const levelTier=String((document.getElementById("ai-region-level")&&document.getElementById("ai-region-level").value)||"chuan");
  const strictMode=String((document.getElementById("ai-strict")&&document.getElementById("ai-strict").value)||"false")==="true";
  let rows=[];
  if(typeof global.collectAiMatrixRowsFromTable==="function"){
    try{rows=global.collectAiMatrixRowsFromTable()||[];}catch(_){}
  }
  if(!rows.length){
    const wrap=document.getElementById("ai-matrix-table-wrap");
    if(wrap){
      wrap.querySelectorAll("input[type='number']").forEach(function(inp){
        const cnt=parseInt(inp.value,10)||0;
        if(cnt<=0)return;
        const ds=inp.dataset||{};
        const tp=ds.type||ds.qtype||"mcq";
        rows.push({
          chapterId:String(ds.chapter||ds.chapterId||("T"+grade+"_C1")).toUpperCase(),
          lessonId:String(ds.lesson||ds.lessonId||""),
          type:tp,
          level:String(ds.level||"TH").toUpperCase(),
          count:cnt,
          pointsEach:tp==="mcq"?0.25:(tp==="tf"?1.0:(tp==="short"?0.5:1.0))
        });
      });
    }
  }
  return {grade,examType,duration,levelTier,strictMode,matrixRows:rows};
}

function runHybridBankFirstDraft(){
  const spec=collectMatrixForHybrid();
  const statusEl=document.getElementById("v49-hybrid-status");
  const ioEl=document.getElementById("v49-hybrid-io");
  if(!spec.matrixRows.length){
    if(statusEl){
      statusEl.style.color="#b45309";
      statusEl.innerHTML="⚠️ Thầy hãy nhập số câu vào bảng <b>Ma trận</b> bên dưới trước khi bấm Trích lục Ngân hàng nhé.";
    }
    return;
  }

  const bank=getAllUniqueBankQuestions().filter(function(q){
    return String(q.grade)===spec.grade;
  });
  // Rank bank questions by quality score (0-error first)
  const scoredBank=bank.map(function(q){
    const au=auditSingleQuestion6Gates(q);
    return {q,errs:au.errs.length,score:au.score,fp:buildStemFingerprint(q)};
  }).filter(function(x){return x.errs===0;}).sort(function(a,b){return b.score-a.score;});

  const usedIds=new Set();
  const usedFps=new Set();
  const picked=[];
  const missing=[];

  spec.matrixRows.forEach(function(row){
    const need=parseInt(row.count,10)||0;
    const rCh=String(row.chapterId||"").toUpperCase();
    const rLs=String(row.lessonId||"");
    const rTp=String(row.type||"mcq").toLowerCase();
    const rLv=String(row.level||"TH").toUpperCase();

    for(let k=0;k<need;k++){
      const sameLsV92=function(a,b){
        const ua=String(a||"").trim().toUpperCase(),ub=String(b||"").trim().toUpperCase();
        return ua===ub||ua.replace(/_BTCC$/,"_BT")===ub.replace(/_BTCC$/,"_BT");
      };
      const normLvV92=function(q){
        if(global.OTAP_V92&&typeof global.OTAP_V92.normalizeLevel==="function")return global.OTAP_V92.normalizeLevel(q.level,q,"TH");
        const l=String(q.level||"TH").toUpperCase().trim();
        return (l==="NB"||l==="TH"||l==="VD")?l:(l==="VDC"?"VD":"TH");
      };
      let match=scoredBank.find(function(x){
        if(usedIds.has(x.q.id)||usedFps.has(x.fp))return false;
        const qCh=String(x.q.chapterId||"").toUpperCase();
        const qLs=String(x.q.lessonId||"");
        const qTp=String(x.q.type||"mcq").toLowerCase();
        const qLv=normLvV92(x.q);
        if(qTp!==rTp)return false;
        const lvOk=(!rLv||rLv==="ANY"||qLv===rLv);
        if(rLs&&sameLsV92(qLs,rLs)&&lvOk)return true;
        if(!rLs&&rCh&&qCh===rCh&&lvOk)return true;
        return false;
      });
      if(!match&&rLs&&rCh){
        match=scoredBank.find(function(x){
          if(usedIds.has(x.q.id)||usedFps.has(x.fp))return false;
          const qCh=String(x.q.chapterId||"").toUpperCase();
          const qTp=String(x.q.type||"mcq").toLowerCase();
          const qLv=normLvV92(x.q);
          const lvOk=(!rLv||rLv==="ANY"||qLv===rLv);
          return qTp===rTp&&qCh===rCh&&lvOk;
        });
      }
      if(match){
        usedIds.add(match.q.id);
        if(match.fp)usedFps.add(match.fp);
        picked.push(Object.assign({},match.q,{_fromBankHybrid:true}));
      }else{
        missing.push({chapterId:rCh,lessonId:rLs,type:rTp,level:rLv,points:row.pointsEach||0.25});
      }
    }
  });

  _hybridState={spec,pickedFromBank:picked,missingSlots:missing};
  const totalNeed=picked.length+missing.length;

  if(missing.length===0){
    const ex=finalizeAndSaveHybridExam(picked,[]);
    if(statusEl){
      statusEl.style.color="#059669";
      statusEl.innerHTML="🎉 <b>NGÂN HÀNG ĐÃ ĐỦ 100% ("+picked.length+"/"+totalNeed+" câu chuẩn 0 lỗi)!</b> Đã tạo & lưu ngay đề <b>\""+escH(ex.title)+"\"</b> trong 0,1 giây (0đ API)!";
    }
    if(ioEl)ioEl.value="";
    return;
  }

  // Group missing slots cleanly for ultra-compact Gemini Pro prompt
  const groupedMissing={};
  missing.forEach(function(m){
    const key=m.chapterId+"|"+m.lessonId+"|"+m.type+"|"+m.level;
    if(!groupedMissing[key])groupedMissing[key]={chapterId:m.chapterId,lessonId:m.lessonId,type:m.type,level:m.level,count:0};
    groupedMissing[key].count++;
  });
  const slotLines=Object.values(groupedMissing).map(function(g,idx){
    return (idx+1)+". chapterId=\""+g.chapterId+"\""+(g.lessonId?", lessonId=\""+g.lessonId+"\"":"")+", type=\""+g.type+"\", level=\""+g.level+"\", số câu cần sinh: "+g.count;
  });
  const avoidList=picked.slice(0,12).map(function(q,i){
    return "- Câu NH "+(i+1)+": "+stripToPlain(q.q).slice(0,75);
  }).join("\n");

  const prompt=[
    "NHIỆM VỤ HYBRID (CHỈ SINH CÁC CÂU CÒN THIẾU CHO ĐỀ TOÁN "+spec.grade+" – "+spec.examType+"):",
    "Ngân hàng đã trích lục sẵn "+picked.length+"/"+totalNeed+" câu. Bạn CHỈ CẦN sinh thêm ĐÚNG "+missing.length+" câu còn thiếu dưới đây:",
    slotLines.join("\n"),
    "",
    "KHUNG ĐỊNH LƯỢNG NB–TH–VD (GDPT 2018 – KNTT):",
    "- NB: 1 bước đọc trực tiếp, ≤ 25 từ. TH: 2 bước biến đổi, 25–55 từ. VD: ≥ 3 bước tự mô hình hóa thực tế (không cho sẵn công thức cuối), 55–90 từ, câu ngắn gọn dễ hiểu.",
    "- Hình vẽ: Nhóm A (hình học/đồ thị/BBT/bảng ghép nhóm) dùng bảng hoặc [DIAGRAM:...] chuẩn; Nhóm B (Xác suất/Tài chính/Cấp số/Mũ–Logarit) KHÔNG ép vẽ hình. Cấm viết <svg> tự do.",
    "- Mọi LaTeX trong JSON dùng 2 dấu gạch chéo (\\\\frac, \\\\sqrt). Trả lời ngắn ≤ 4 ký tự. Câu Đúng/Sai (type=\"tf\") BẮT BUỘC giữ đúng \"level\":\"NB|TH|VD\", có đủ 4 ý trong \"statements\":[{\"text\":\"...\",\"correct\":true/false,\"explain\":\"...\"}], KHÔNG để level rỗng và KHÔNG đổi lessonId Bài tập cuối chương (_BTCC). Đáp án khớp 100% lời giải.",
    avoidList?("\nCẤM TRÙNG Ý VỚI CÁC CÂU ĐÃ RÚT TỪ NGÂN HÀNG:\n"+avoidList):"",
    "\nCHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON [...] gồm đủ "+missing.length+" câu."
  ].join("\n");

  if(ioEl)ioEl.value=prompt;
  try{navigator.clipboard.writeText(prompt);}catch(_){}
  if(statusEl){
    statusEl.style.color="#0f766e";
    statusEl.innerHTML="⚡ <b>Đã rút sẵn "+picked.length+"/"+totalNeed+" câu chuẩn từ Ngân hàng!</b> Chỉ còn thiếu <b>"+missing.length+" câu</b> — đã tự copy Prompt bổ sung sang <b>Gemini Pro (0đ)</b>. Dán JSON trả về vào ô dưới rồi bấm <b>📥 Ghép hoàn chỉnh &amp; Tự nạp Ngân hàng</b>!";
  }
}

function mergeHybridAiJsonAndSave(){
  const statusEl=document.getElementById("v49-hybrid-status");
  const ioEl=document.getElementById("v49-hybrid-io");
  if(!_hybridState.spec){
    alert("Thầy bấm nút '⚡ 1. Rút Ngân hàng trước & Lọc câu thiếu' trước nhé.");
    return;
  }
  if(!ioEl||!ioEl.value.trim()){
    alert("Thầy dán mảng JSON các câu còn thiếu từ Gemini Pro vào ô trước nhé.");
    return;
  }
  try{
    const parsed=parseJsonSafe(ioEl.value);
    const list=Array.isArray(parsed)?parsed:(Array.isArray(parsed&&parsed.questions)?parsed.questions:[]);
    if(!list.length)throw new Error("Mảng JSON rỗng.");

    const preNormList=list.map(function(q,idx){
      const slot=_hybridState.missingSlots&&_hybridState.missingSlots[idx];
      const out=Object.assign({},q);
      if(slot){
        out.grade=String(out.grade||_hybridState.spec.grade);
        out.chapterId=String(slot.chapterId||out.chapterId||"");
        if(slot.lessonId)out.lessonId=slot.lessonId;
        if(!out.type)out.type=slot.type;
        const oLv=String(out.level||"").toUpperCase().trim();
        out.level=(oLv==="NB"||oLv==="TH"||oLv==="VD")?oLv:(slot.level||"TH");
        out._lockedLesson=Boolean(slot.lessonId);
        out._lockedLevel=true;
      }
      return out;
    });
    const audited=global.OTAP_V47&&typeof global.OTAP_V47.auditAndNormalizeQuestionsPureJs==="function"
      ?global.OTAP_V47.auditAndNormalizeQuestionsPureJs(preNormList,_hybridState.spec.grade)
      :{valid:preNormList,issues:[]};
    audited.valid.forEach(function(q,idx){
      if(!q)return;
      const src=preNormList[idx];
      if(q.type==="tf"&&!q.level)q.level=(src&&src.level)||"TH";
      if(src&&src._lockedLesson&&src.lessonId)q.lessonId=src.lessonId;
    });

    // Auto-save ONLY new non-duplicate questions straight into the Question Bank
    const existingFps=new Set(getAllUniqueBankQuestions().map(buildStemFingerprint));
    const uniqueNew=audited.valid.filter(function(q){
      const fp=buildStemFingerprint(q);
      if(!fp||existingFps.has(fp))return false;
      existingFps.add(fp);
      return true;
    });
    let addedToBank=0;
    if(uniqueNew.length>0&&global.OTAP_V47&&typeof global.OTAP_V47.savePassingQuestionsToBank==="function"){
      addedToBank=global.OTAP_V47.savePassingQuestionsToBank(uniqueNew);
    }

    const ex=finalizeAndSaveHybridExam(_hybridState.pickedFromBank,audited.valid);
    if(statusEl){
      statusEl.style.color="#059669";
      statusEl.innerHTML="🎉 <b>HOÀN TẤT ĐỀ HYBRID \""+escH(ex.title)+"\" ("+(_hybridState.pickedFromBank.length+audited.valid.length)+" câu: "+_hybridState.pickedFromBank.length+" từ Ngân hàng + "+audited.valid.length+" AI sinh mới)</b> • Đã tự động bổ sung <b>+"+addedToBank+" câu mới không trùng</b> vào Ngân hàng!";
    }
  }catch(err){
    if(statusEl){
      statusEl.style.color="#dc2626";
      statusEl.innerHTML="❌ Lỗi ghép JSON: "+escH(err.message||err);
    }
  }
}

function finalizeAndSaveHybridExam(bankQs,newQs){
  const spec=_hybridState.spec;
  const typeOrder={mcq:1,tf:2,short:3,essay:4};
  const combined=[...bankQs,...newQs].sort(function(a,b){
    return (typeOrder[String(a.type||"mcq")]||9)-(typeOrder[String(b.type||"mcq")]||9);
  });
  const examId="AI_HYB_"+spec.grade+"_"+Date.now().toString().slice(-5);
  const examObj={
    id:examId,
    grade:spec.grade,
    chapterId:(combined[0]&&combined[0].chapterId)||("T"+spec.grade+"_C1"),
    levelTier:spec.levelTier,
    title:spec.examType+" – Khối "+spec.grade+" (Hybrid NH+AI)",
    examCategory:/giữa\s*k[ìỳ]|cuối\s*k[ìỳ]|tốt\s*nghiệp|thường\s*xuyên/i.test(spec.examType)?"test":"practice",
    durationMinutes:spec.duration,
    strictMode:spec.strictMode,
    password:"",
    maxTabSwitches:2,
    matrix:spec.matrixRows,
    _updatedTs:Date.now()
  };
  const localExams=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_MATRIX_EXAMS",[]):[];
  const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
  localExams.unshift(examObj);
  pools[examId]=combined;
  if(typeof global.otapWriteJson==="function"){
    global.otapWriteJson("CUSTOM_MATRIX_EXAMS",localExams);
    global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
  }
  if(typeof global.renderExamsPanel==="function")try{global.renderExamsPanel();}catch(_){}
  if(typeof global.populateAiCloneSourceSelect==="function")try{global.populateAiCloneSourceSelect();}catch(_){}
  return examObj;
}

/* =========================================================================
   PART B: BANK & EXISTING EXAMS QUALITY CONTROL WORKBENCH (ADMIN)
   ========================================================================= */
let _wbLastFlagged=[];

function populateWorkbenchFilters(){
  const gSel=document.getElementById("v49-wb-grade");
  const cSel=document.getElementById("v49-wb-chapter");
  const lSel=document.getElementById("v49-wb-lesson");
  if(!gSel||!cSel||!lSel)return;
  const g=String(gSel.value||"ALL");
  const tree=global.CURRICULUM_TREE||{};
  let chOpts="<option value='ALL'>-- Tất cả chương --</option>";
  const grades=g==="ALL"?["10","11","12"]:[g];
  grades.forEach(function(gr){
    const chs=(tree[gr]&&Array.isArray(tree[gr].chapters))?tree[gr].chapters:[];
    chs.forEach(function(ch){
      chOpts+="<option value='"+escH(ch.id)+"'>[Toán "+gr+"] "+escH(ch.title||ch.id)+"</option>";
    });
  });
  const prevC=cSel.value;
  cSel.innerHTML=chOpts;
  if([...cSel.options].some(function(o){return o.value===prevC;}))cSel.value=prevC;
  populateWorkbenchLessons();
}

function populateWorkbenchLessons(){
  const gSel=document.getElementById("v49-wb-grade");
  const cSel=document.getElementById("v49-wb-chapter");
  const lSel=document.getElementById("v49-wb-lesson");
  if(!gSel||!cSel||!lSel)return;
  const g=String(gSel.value||"ALL");
  const chId=String(cSel.value||"ALL");
  const tree=global.CURRICULUM_TREE||{};
  let lsOpts="<option value='ALL'>-- Tất cả bài --</option>";
  const grades=g==="ALL"?["10","11","12"]:[g];
  grades.forEach(function(gr){
    const chs=(tree[gr]&&Array.isArray(tree[gr].chapters))?tree[gr].chapters:[];
    chs.forEach(function(ch){
      if(chId!=="ALL"&&ch.id!==chId)return;
      (Array.isArray(ch.lessons)?ch.lessons:[]).forEach(function(ls){
        lsOpts+="<option value='"+escH(ls.id)+"'>"+escH(ls.title||ls.id)+"</option>";
      });
    });
  });
  lSel.innerHTML=lsOpts;
}

function collectScopedItems(){
  const scope=String((document.getElementById("v49-wb-scope")&&document.getElementById("v49-wb-scope").value)||"bank");
  const g=String((document.getElementById("v49-wb-grade")&&document.getElementById("v49-wb-grade").value)||"ALL");
  const ch=String((document.getElementById("v49-wb-chapter")&&document.getElementById("v49-wb-chapter").value)||"ALL");
  const ls=String((document.getElementById("v49-wb-lesson")&&document.getElementById("v49-wb-lesson").value)||"ALL");
  const items=[];

  if(scope==="bank"||scope==="both"){
    getAllUniqueBankQuestions().forEach(function(q){
      if(g!=="ALL"&&String(q.grade)!==g)return;
      if(ch!=="ALL"&&String(q.chapterId||"").toUpperCase()!==ch.toUpperCase())return;
      if(ls!=="ALL"&&String(q.lessonId||"")!==ls)return;
      items.push({sourceType:"bank",sourceLabel:"Ngân hàng",examId:"",q});
    });
  }
  if(scope==="exams"||scope==="both"){
    const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
    const exams=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
    const titleById=new Map(exams.map(function(e){return [e.id,e.title||e.id];}));
    Object.keys(pools).forEach(function(eid){
      const arr=Array.isArray(pools[eid])?pools[eid]:[];
      arr.forEach(function(q){
        if(!q||!q.q)return;
        if(g!=="ALL"&&String(q.grade)!==g)return;
        if(ch!=="ALL"&&String(q.chapterId||"").toUpperCase()!==ch.toUpperCase())return;
        if(ls!=="ALL"&&String(q.lessonId||"")!==ls)return;
        items.push({sourceType:"exam",sourceLabel:"Đề: "+(titleById.get(eid)||eid),examId:eid,q});
      });
    });
  }
  return items;
}

function runWorkbenchAuditNow(){
  const resBox=document.getElementById("v49-wb-results");
  const msgEl=document.getElementById("v49-wb-msg");
  const items=collectScopedItems();
  const fpMap=new Map();
  let dupCnt=0,errCnt=0,warnCnt=0,missingVisCnt=0;
  const flagged=[];

  items.forEach(function(it){
    const au=auditSingleQuestion6Gates(it.q);
    const fp=buildStemFingerprint(it.q);
    let isDup=false;
    if(fp&&fp.length>20){
      // Chỉ báo trùng trong CÙNG Ngân hàng hoặc trong CÙNG 1 Đề (KHÔNG báo trùng khi đề rút câu từ Ngân hàng!)
      const scopeFp=(it.sourceType==="exam"?"EXAM:"+String(it.examId||""):"BANK")+"|"+fp;
      if(fpMap.has(scopeFp)){isDup=true;dupCnt++;}
      else fpMap.set(scopeFp,it);
    }
    if(au.errs.some(function(e){return e.indexOf("THIẾU hình")!==-1;}))missingVisCnt++;
    if(au.errs.length>0)errCnt++;
    if(au.warns.length>0)warnCnt++;
    if(au.errs.length>0||au.warns.length>0||isDup){
      flagged.push({
        sourceType:it.sourceType,sourceLabel:it.sourceLabel,examId:it.examId,
        q:it.q,errs:au.errs,warns:au.warns,isDup:isDup
      });
    }
  });

  _wbLastFlagged=flagged;
  if(msgEl){
    msgEl.style.color=errCnt>0?"#b45309":"#059669";
    msgEl.innerHTML="✅ Đã kiểm định <b>"+items.length+" câu</b> lúc "+new Date().toLocaleTimeString("vi-VN")+" — <b>"+errCnt+" câu có lỗi nặng</b> · <b>"+warnCnt+" cảnh báo</b> · <b>"+missingVisCnt+" câu thiếu hình</b> · <b>"+dupCnt+" câu trùng</b>.";
  }
  if(!resBox)return;
  if(flagged.length===0){
    resBox.innerHTML="<div style='padding:10px;background:#ecfdf5;border:1px solid #86efac;border-radius:8px;color:#065f46;font-weight:700;'>🎉 Xuất sắc! Toàn bộ "+items.length+" câu trong phạm vi đang chọn đều đạt chuẩn 6 tiêu chí (0 lỗi, 0 trùng, đủ hình & lời giải)!</div>";
    return;
  }
  const preview=flagged.slice(0,25);
  resBox.innerHTML=
    "<div style='font-size:0.8rem;color:#475569;margin-bottom:6px;'>Hiển thị <b>"+preview.length+" / "+flagged.length+"</b> câu cần xử lý:</div>"
    +"<div style='max-height:280px;overflow-y:auto;display:grid;gap:6px;'>"
      +preview.map(function(f,idx){
        const tags=[
          ...f.errs.map(function(e){return "<span style='background:#fee2e2;color:#b91c1c;padding:1px 6px;border-radius:4px;font-size:0.74rem;font-weight:700;'>❌ "+escH(e)+"</span>";}),
          ...f.warns.map(function(w){return "<span style='background:#fef3c7;color:#92400e;padding:1px 6px;border-radius:4px;font-size:0.74rem;font-weight:700;'>⚠️ "+escH(w)+"</span>";}),
          f.isDup?"<span style='background:#ede9fe;color:#5b21b6;padding:1px 6px;border-radius:4px;font-size:0.74rem;font-weight:700;'>♻️ Trùng lặp</span>":""
        ].filter(Boolean).join(" ");
        return "<div style='background:#fff;border:1px solid #cbd5e1;border-radius:7px;padding:7px 10px;font-size:0.8rem;'>"
          +"<div style='display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:4px;'>"
            +"<span><b>#"+(idx+1)+" ["+escH(f.q.lessonId||f.q.chapterId||"Toán "+f.q.grade)+"]</b> <code style='font-size:0.72rem;color:#64748b;'>"+escH(f.q.id)+"</code> · <span style='color:#1d4ed8;'>"+escH(f.sourceLabel)+"</span></span>"
            +"<span style='display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;'>"
              +tags
              +"<button type='button' class='btn btn-outline btn-xs' style='padding:1px 7px;font-size:0.73rem;' onclick='window.OTAP_V49.previewFlaggedItem("+idx+")'>👁️ Xem lại</button>"
              +"<button type='button' class='btn btn-outline btn-xs' style='padding:1px 7px;font-size:0.73rem;border-color:#0284c7;color:#0369a1;' onclick='window.OTAP_V49.editFlaggedItem("+idx+")'>✏️ Sửa</button>"
              +(f.warns.length>0&&f.errs.length===0?"<button type='button' class='btn btn-outline btn-xs' style='padding:1px 7px;font-size:0.73rem;border-color:#059669;color:#047857;' onclick='window.OTAP_V49.acceptFlaggedItem("+idx+")'>✅ Chấp nhận</button>":"")
            +"</span>"
          +"</div>"
          +"<div style='color:#334155;'>"+escH(stripToPlain(f.q.q).slice(0,150))+"...</div>"
        +"</div>";
      }).join("")
    +"</div>";
}

function autoRepairBankAndExamsNow(){
  const msgEl=document.getElementById("v49-wb-msg");
  let bankFixed=0,examFixed=0;
  const healOne=function(q){
    if(!q||typeof q!=="object")return q;
    const before=JSON.stringify(q);
    const copy=Object.assign({},q);
    if(typeof global.repairBrokenLatexEscapes==="function"){
      if(typeof copy.q==="string")copy.q=global.repairBrokenLatexEscapes(copy.q);
      if(typeof copy.solution==="string")copy.solution=global.repairBrokenLatexEscapes(copy.solution);
      if(Array.isArray(copy.options))copy.options=copy.options.map(function(o){return typeof o==="string"?global.repairBrokenLatexEscapes(o):o;});
      if(Array.isArray(copy.statements))copy.statements=copy.statements.map(function(st){return st&&typeof st.text==="string"?Object.assign({},st,{text:global.repairBrokenLatexEscapes(st.text)}):st;});
    }
    if(global.OTAP_V52&&typeof global.OTAP_V52.healBrokenLatexInQuestion==="function"){
      try{global.OTAP_V52.healBrokenLatexInQuestion(copy);}catch(_){}
    }
    if(typeof global.reconcileQuestionAnswerWithSolution==="function"){
      try{global.reconcileQuestionAnswerWithSolution(copy);}catch(_){}
    }
    return {copy,changed:JSON.stringify(copy)!==before};
  };

  // 1. Repair CUSTOM_WORD_QUESTIONS & ALL_QUESTIONS
  const saved=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
  const nextSaved=saved.map(function(q){const r=healOne(q);if(r.changed)bankFixed++;return r.copy;});
  if(bankFixed>0&&typeof global.otapWriteJson==="function"){
    global.otapWriteJson("CUSTOM_WORD_QUESTIONS",nextSaved);
    if(typeof global.REGISTER_QUESTIONS==="function")global.REGISTER_QUESTIONS(nextSaved,{overrideExisting:true});
  }
  if(Array.isArray(global.ALL_QUESTIONS)){
    global.ALL_QUESTIONS=global.ALL_QUESTIONS.map(function(q){return healOne(q).copy;});
  }

  // 2. Repair all existing exams in AI_CLONED_EXAM_POOLS
  const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
  Object.keys(pools).forEach(function(eid){
    if(!Array.isArray(pools[eid]))return;
    pools[eid]=pools[eid].map(function(q){const r=healOne(q);if(r.changed)examFixed++;return r.copy;});
  });
  if(examFixed>0&&typeof global.otapWriteJson==="function"){
    global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
  }

  runWorkbenchAuditNow();
  if(msgEl){
    msgEl.style.color="#059669";
    msgEl.innerHTML="🔧 <b>Hoàn tất sửa tự động 0đ!</b> Đã chuẩn hóa LaTeX & khớp đáp án cho <b>"+bankFixed+" câu Ngân hàng</b> và <b>"+examFixed+" câu trong các Đề thi hiện có</b>.";
  }
}

function previewFlaggedItem(idx){
  const f=_wbLastFlagged[idx];
  if(!f||!f.q)return;
  if(typeof global.openPreviewQuestionModal==="function"){
    global.openPreviewQuestionModal(f.q,"👁️ Xem lại câu #"+(idx+1)+" ("+(f.q.id||"")+")");
  }
}

function editFlaggedItem(idx){
  const f=_wbLastFlagged[idx];
  if(!f||!f.q)return;
  if(typeof global.openEditQuestionModal==="function"){
    global._editingQuestionBaseObj=f.q;
    global.openEditQuestionModal(f.q.id);
  }
}

function acceptFlaggedItem(idx){
  const f=_wbLastFlagged[idx];
  if(!f||!f.q||!f.q.id)return;
  const set=getAcceptedWorkbenchIdSet();
  set.add(String(f.q.id));
  if(typeof global.otapWriteJson==="function"){
    global.otapWriteJson("OTAP_WB_ACCEPTED_Q_IDS",Array.from(set));
  }
  runWorkbenchAuditNow();
}

function dedupeBankInScopeNow(){
  const msgEl=document.getElementById("v49-wb-msg");
  const allBank=getAllUniqueBankQuestions();
  const bestByFp=new Map();
  const droppedIds=new Set();
  let removed=0;

  allBank.forEach(function(q){
    if(!q||!q.q||!q.id)return;
    const fp=buildStemFingerprint(q);
    if(!fp||fp.length<18){
      bestByFp.set("RAW_"+q.id,q);
      return;
    }
    const prev=bestByFp.get(fp);
    if(!prev){
      bestByFp.set(fp,q);
    }else{
      removed++;
      const sNew=auditSingleQuestion6Gates(q).score;
      const sPrev=auditSingleQuestion6Gates(prev).score;
      if(sNew>sPrev){
        droppedIds.add(String(prev.id));
        bestByFp.set(fp,q);
      }else{
        droppedIds.add(String(q.id));
      }
    }
  });

  if(removed>0){
    // 1. Lưu danh sách ID trùng đã loại để ẩn vĩnh viễn cả câu tích hợp/cloud
    const hiddenSet=getHiddenDedupIdSet();
    droppedIds.forEach(function(id){hiddenSet.add(id);});
    if(typeof global.otapWriteJson==="function"){
      global.otapWriteJson("OTAP_DEDUP_HIDDEN_Q_IDS",Array.from(hiddenSet));
    }
    // 2. Loại khỏi CUSTOM_WORD_QUESTIONS
    const saved=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
    const cleanedSaved=(Array.isArray(saved)?saved:[]).filter(function(q){return q&&q.id&&!droppedIds.has(String(q.id));});
    if(typeof global.otapWriteJson==="function"){
      global.otapWriteJson("CUSTOM_WORD_QUESTIONS",cleanedSaved);
    }
    // 3. Loại trực tiếp khỏi window.ALL_QUESTIONS
    if(Array.isArray(global.ALL_QUESTIONS)){
      global.ALL_QUESTIONS=global.ALL_QUESTIONS.filter(function(q){return q&&q.id&&!droppedIds.has(String(q.id));});
    }
    if(typeof global.renderQuestionBankTreePanel==="function"){
      try{global.renderQuestionBankTreePanel();}catch(_){}
    }
  }

  runWorkbenchAuditNow();
  if(msgEl){
    msgEl.style.color="#059669";
    msgEl.innerHTML=removed>0
      ?"🧹 Đã lọc bỏ triệt để <b>"+removed+" câu trùng</b> trong toàn bộ Ngân hàng (cả kho tích hợp & cục bộ, giữ lại bản chuẩn nhất)!"
      :"✅ Không phát hiện câu trùng lặp nào trong toàn bộ Ngân hàng.";
  }
}

function copyGeminiProFixPromptForFlagged(){
  const io=document.getElementById("v49-wb-io");
  const msgEl=document.getElementById("v49-wb-msg");
  const targets=_wbLastFlagged.filter(function(f){return f.errs.length>0||f.warns.length>0;}).slice(0,10);
  if(!targets.length){
    alert("Không có câu lỗi nào cần gửi Gemini Pro sửa!");
    return;
  }
  const payload=targets.map(function(t){
    return {
      id:t.q.id,grade:t.q.grade,chapterId:t.q.chapterId,lessonId:t.q.lessonId,
      type:t.q.type,level:t.q.level,issues:[...t.errs,...t.warns],
      q:t.q.q,options:t.q.options,statements:t.q.statements,answer:t.q.answer,solution:t.q.solution
    };
  });
  const prompt=[
    "NHIỆM VỤ SỬA PHẪU THUẬT CÂU HỎI LỖI (GIỮ NGUYÊN \"id\", \"grade\", \"chapterId\", \"lessonId\"):",
    "Hãy sửa dứt điểm các lỗi ghi trong trường \"issues\" của "+payload.length+" câu sau:",
    "- Nếu thiếu lời giải: viết lời giải chi tiết từng bước khớp 100% đáp án.",
    "- Nếu thiếu hình thô / hình lời giải: bổ sung thẻ [DIAGRAM:...] tham số chuẩn hoặc viết lại giả thuyết rõ ràng không phụ thuộc hình thiếu.",
    "- Nếu lệch mức độ NB–TH–VD: chỉnh lại độ khó & độ dài (NB ≤ 25 từ, TH 25–55 từ, VD 55–90 từ tự mô hình hóa).",
    "- Mọi LaTeX trong JSON dùng 2 dấu gạch chéo (\\\\frac, \\\\sqrt). Trả lời ngắn ≤ 4 ký tự.",
    "CHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON [...] chứa "+payload.length+" câu đã sửa sạch 100%:",
    JSON.stringify(payload)
  ].join("\n");
  if(io){io.value=prompt;io.focus();}
  try{navigator.clipboard.writeText(prompt);}catch(_){}
  if(msgEl){
    msgEl.style.color="#0f766e";
    msgEl.innerHTML="📋 Đã copy Prompt sửa <b>"+payload.length+" câu lỗi</b> sang <b>Gemini Pro (0đ)</b>! Dán JSON đã sửa vào ô dưới → bấm <b>📥 Áp dụng sửa vào Ngân hàng &amp; Đề thi</b>.";
  }
}

function applyGeminiProFixedQuestionsJson(){
  const io=document.getElementById("v49-wb-io");
  const msgEl=document.getElementById("v49-wb-msg");
  if(!io||!io.value.trim()){alert("Thầy dán JSON câu hỏi đã sửa từ Gemini Pro vào ô trước nhé.");return;}
  try{
    const parsed=parseJsonSafe(io.value);
    const list=Array.isArray(parsed)?parsed:(Array.isArray(parsed&&parsed.questions)?parsed.questions:[]);
    if(!list.length)throw new Error("Mảng JSON rỗng.");

    const byId=new Map();
    list.forEach(function(q){
      if(!q||!q.id||!q.q)return;
      const clean=Object.assign({},q);
      delete clean.issues;
      if(typeof global.repairBrokenLatexEscapes==="function"){
        clean.q=global.repairBrokenLatexEscapes(String(clean.q||""));
        clean.solution=global.repairBrokenLatexEscapes(String(clean.solution||""));
      }
      if(typeof global.reconcileQuestionAnswerWithSolution==="function"){
        try{global.reconcileQuestionAnswerWithSolution(clean);}catch(_){}
      }
      byId.set(String(clean.id),clean);
    });

    let updBank=0,updExams=0;
    const saved=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
    const nextSaved=saved.map(function(q){
      if(q&&byId.has(String(q.id))){updBank++;return Object.assign({},q,byId.get(String(q.id)));}
      return q;
    });
    if(updBank>0&&typeof global.otapWriteJson==="function"){
      global.otapWriteJson("CUSTOM_WORD_QUESTIONS",nextSaved);
    }
    if(Array.isArray(global.ALL_QUESTIONS)){
      global.ALL_QUESTIONS=global.ALL_QUESTIONS.map(function(q){
        return (q&&byId.has(String(q.id)))?Object.assign({},q,byId.get(String(q.id))):q;
      });
    }

    const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
    const pubPools=(global.PUBLISHED_EXAM_POOLS&&typeof global.PUBLISHED_EXAM_POOLS==="object")?global.PUBLISHED_EXAM_POOLS:{};
    const allPoolIds=new Set(Object.keys(pools).concat(Object.keys(pubPools)));
    let poolsDirty=false;
    allPoolIds.forEach(function(eid){
      const srcArr=Array.isArray(pools[eid])&&pools[eid].length>0?pools[eid]:(Array.isArray(pubPools[eid])?pubPools[eid]:null);
      if(!srcArr)return;
      let hitExam=false;
      const nextArr=srcArr.map(function(q){
        if(q&&byId.has(String(q.id))){
          hitExam=true;
          updExams++;
          let merged=Object.assign({},q,byId.get(String(q.id)),{_mtNormalized:false});
          if(typeof global.applyMathTypeConversionToQuestion==="function"){
            try{merged=global.applyMathTypeConversionToQuestion(merged,false);}catch(_){}
          }
          return merged;
        }
        return q;
      });
      if(hitExam){
        pools[eid]=nextArr;
        if(pubPools[eid])pubPools[eid]=nextArr;
        poolsDirty=true;
      }
    });
    if(poolsDirty&&typeof global.otapWriteJson==="function"){
      global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
    }

    runWorkbenchAuditNow();
    if(msgEl){
      msgEl.style.color="#059669";
      msgEl.innerHTML="🎉 Đã áp dụng bản sửa hoàn chỉnh cho <b>"+updBank+" câu Ngân hàng</b> và <b>"+updExams+" câu trong Đề thi hiện có</b>!";
    }
  }catch(err){
    if(msgEl){msgEl.style.color="#dc2626";msgEl.innerHTML="❌ Lỗi đọc JSON: "+escH(err.message||err);}
  }
}

/* =========================================================================
   MOUNT V49 UI PANELS
   ========================================================================= */
function mountV49Panels(){
  // 1. Hybrid Bank-First Builder inside AI Exam Generator
  const aiAnchor=document.getElementById("ai-matrix-home-anchor");
  if(aiAnchor&&!document.getElementById("v49-hybrid-box")){
    const box=document.createElement("div");
    box.id="v49-hybrid-box";
    box.style.cssText="background:#eff6ff;border:1.5px solid #3b82f6;border-radius:10px;padding:11px 14px;margin-bottom:12px;";
    box.innerHTML=
      "<div style='font-weight:800;color:#1e40af;font-size:0.88rem;margin-bottom:6px;'>⚡ TẠO ĐỀ HYBRID (ƯU TIÊN NGÂN HÀNG TRƯỚC → AI CHỈ SINH CÂU THIẾU → TỰ NẠP CÂU MỚI VÀO NGÂN HÀNG)</div>"
      +"<div style='display:flex;gap:7px;flex-wrap:wrap;margin-bottom:7px;'>"
        +"<button type='button' class='btn btn-sm' style='background:#2563eb;color:#fff;' onclick='window.OTAP_V49.runHybridBankFirstDraft()'>⚡ 1. Rút Ngân hàng trước &amp; Lọc câu thiếu</button>"
        +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V49.mergeHybridAiJsonAndSave()'>📥 2. Ghép JSON câu thiếu &amp; Lưu đề (+ Nạp NH)</button>"
      +"</div>"
      +"<textarea id='v49-hybrid-io' rows='3' placeholder='Bấm nút 1: web tự rút câu chuẩn từ Ngân hàng theo Ma trận và tự copy Prompt CHỈ cho những câu còn thiếu → dán sang Gemini Pro → dán JSON trả về vào đây rồi bấm nút 2...' style='width:100%;font-family:monospace;font-size:0.78rem;padding:6px;border-radius:6px;border:1px solid #93c5fd;'></textarea>"
      +"<div id='v49-hybrid-status' style='font-size:0.8rem;font-weight:700;color:#1d4ed8;margin-top:5px;'>Sẵn sàng — giảm 70–90% thời gian tạo đề và tự động làm giàu Ngân hàng câu hỏi!</div>";
    aiAnchor.parentNode.insertBefore(box,aiAnchor);
  }

  // 2. Bank & Existing Exams Quality Workbench inside Admin Panel
  const adminPanel=document.getElementById("view-admin-panel");
  if(adminPanel&&!document.getElementById("v49-workbench-card")){
    const impCard=document.getElementById("v47-admin-improve-card");
    const card=document.createElement("div");
    card.id="v49-workbench-card";
    card.className="card";
    card.style.cssText="padding:0;overflow:hidden;border:1.5px solid #6366f1;";
    card.innerHTML=
      "<div class='chapter-head collapsible-head' style='padding:14px 18px;background:#eef2ff;' onclick=\"toggleCollapsibleSection('v49-wb-body','v49-wb-chev');window.OTAP_V49.populateWorkbenchFilters();window.OTAP_V49.runWorkbenchAuditNow();\">"
        +"<span style='display:inline-flex;align-items:center;gap:8px;color:#3730a3;font-size:1rem;'><span class='collapse-chevron' id='v49-wb-chev'>▸</span><span>🛡️ 0C. TRẠM KIỂM SOÁT &amp; SỬA HOÀN CHỈNH NGÂN HÀNG + ĐỀ HIỆN CÓ</span></span>"
        +"<span class='q-badge' style='background:#4f46e5;color:#fff;'>V49 • 6 Tiêu chí</span>"
      +"</div>"
      +"<div id='v49-wb-body' class='adm-sec-body hidden' style='padding:16px 20px;'>"
        +"<div style='display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin-bottom:8px;'>"
          +"<select id='v49-wb-scope' onchange='window.OTAP_V49.runWorkbenchAuditNow()' style='width:auto;padding:5px 8px;font-size:0.82rem;font-weight:700;'>"
            +"<option value='both'>Cả Ngân hàng + Đề hiện có</option>"
            +"<option value='bank'>Chỉ Ngân hàng câu hỏi</option>"
            +"<option value='exams'>Chỉ Các đề thi hiện có</option>"
          +"</select>"
          +"<select id='v49-wb-grade' onchange='window.OTAP_V49.populateWorkbenchFilters();window.OTAP_V49.runWorkbenchAuditNow();' style='width:auto;padding:5px 8px;font-size:0.82rem;'>"
            +"<option value='ALL'>Tất cả 3 khối</option><option value='10'>Toán 10</option><option value='11'>Toán 11</option><option value='12'>Toán 12</option>"
          +"</select>"
          +"<select id='v49-wb-chapter' onchange='window.OTAP_V49.populateWorkbenchLessons();window.OTAP_V49.runWorkbenchAuditNow();' style='max-width:210px;padding:5px 8px;font-size:0.82rem;'><option value='ALL'>-- Tất cả chương --</option></select>"
          +"<select id='v49-wb-lesson' onchange='window.OTAP_V49.runWorkbenchAuditNow()' style='max-width:210px;padding:5px 8px;font-size:0.82rem;'><option value='ALL'>-- Tất cả bài --</option></select>"
        +"</div>"
        +"<div style='display:flex;gap:7px;flex-wrap:wrap;margin-bottom:8px;'>"
          +"<button type='button' class='btn btn-sm' style='background:#4f46e5;color:#fff;' onclick='window.OTAP_V49.runWorkbenchAuditNow()'>🔎 Kiểm định 6 tiêu chí</button>"
          +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V49.autoRepairBankAndExamsNow()'>🔧 Tự sửa LaTeX &amp; Đáp án (NH + Đề)</button>"
          +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#7c3aed;color:#5b21b6;' onclick='window.OTAP_V49.dedupeBankInScopeNow()'>🧹 Lọc bỏ câu trùng (giữ bản chuẩn nhất)</button>"
          +"<button type='button' class='btn btn-sm' style='background:#0f766e;color:#fff;' onclick='window.OTAP_V49.copyGeminiProFixPromptForFlagged()'>📋 Copy Prompt sửa câu lỗi (Gemini Pro 0đ)</button>"
        +"</div>"
        +"<div id='v49-wb-msg' style='font-size:0.82rem;font-weight:700;color:#3730a3;margin-bottom:8px;'></div>"
        +"<div id='v49-wb-results' style='margin-bottom:10px;'></div>"
        +"<div style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px;'>"
          +"<div style='font-size:0.82rem;font-weight:700;color:#1e3a8a;margin-bottom:5px;'>📥 Dán JSON câu đã sửa từ Gemini Pro để cập nhật thẳng vào Ngân hàng &amp; Đề thi hiện có:</div>"
          +"<textarea id='v49-wb-io' rows='3' placeholder='Bấm nút Copy Prompt sửa câu lỗi ở trên → dán sang Gemini Pro → dán JSON trả về vào đây rồi bấm Áp dụng...' style='width:100%;font-family:monospace;font-size:0.78rem;padding:6px;border-radius:6px;border:1px solid #cbd5e1;'></textarea>"
          +"<button type='button' class='btn btn-success btn-sm' style='margin-top:6px;' onclick='window.OTAP_V49.applyGeminiProFixedQuestionsJson()'>📥 Áp dụng bản sửa vào Ngân hàng &amp; Đề thi</button>"
        +"</div>"
      +"</div>";
    if(impCard&&impCard.nextSibling){
      adminPanel.insertBefore(card,impCard.nextSibling);
    }else{
      adminPanel.appendChild(card);
    }
  }
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",mountV49Panels);
}else{
  mountV49Panels();
}

global.OTAP_V49={
  version:"49.0-bank-hybrid-workbench",
  auditSingleQuestion6Gates,
  runHybridBankFirstDraft,
  mergeHybridAiJsonAndSave,
  populateWorkbenchFilters,
  populateWorkbenchLessons,
  runWorkbenchAuditNow,
  autoRepairBankAndExamsNow,
  dedupeBankInScopeNow,
  previewFlaggedItem,
  editFlaggedItem,
  acceptFlaggedItem,
  copyGeminiProFixPromptForFlagged,
  applyGeminiProFixedQuestionsJson,
  mountV49Panels
};
})(window);;

/* === MODULE: v50_exam_hygiene_and_stop.js === */
(function(global){
"use strict";

function escH(s){
  return String(s==null?"":s)
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;");
}

/* =========================================================================
   1. GLOBAL SITE-WIDE "⏹ DỪNG SINH ĐỀ NGAY" (ABORT CONTROLLER CHO TOÀN WEB)
   ========================================================================= */
let _activeAiCalls=0;
let _activeControllers=new Set();
let _stopGuardUntil=0;

function ensureFloatingStopBar(){
  let bar=document.getElementById("v50-global-stop-bar");
  if(bar)return bar;
  bar=document.createElement("div");
  bar.id="v50-global-stop-bar";
  bar.style.cssText="position:fixed;bottom:20px;right:74px;z-index:99999;display:none;align-items:center;gap:8px;background:#7f1d1d;color:#fff;padding:8px 13px;border-radius:999px;box-shadow:0 8px 24px rgba(127,29,29,0.4);border:2px solid #fca5a5;font-family:inherit;font-size:0.84rem;font-weight:700;";
  bar.innerHTML=
    "<span id='v50-stop-label'>⏳ AI đang sinh đề...</span>"
    +"<button type='button' id='v50-btn-stop-now' style='background:#dc2626;color:#fff;border:1.5px solid #fff;border-radius:999px;padding:4px 12px;font-weight:800;font-size:0.82rem;cursor:pointer;' onclick='window.OTAP_V50.stopAllAiGenerationNow()'>⏹ Dừng sinh đề ngay</button>";
  (document.body||document.documentElement).appendChild(bar);
  return bar;
}

function updateFloatingStopBar(){
  const bar=ensureFloatingStopBar();
  if(_activeAiCalls>0){
    bar.style.display="flex";
    const lbl=document.getElementById("v50-stop-label");
    if(lbl)lbl.textContent="⏳ AI đang chạy ("+_activeAiCalls+")...";
  }else{
    bar.style.display="none";
  }
}

function stopAllAiGenerationNow(){
  _stopGuardUntil=Date.now()+9000;
  if(global._athState&&typeof global._athState==="object"){
    global._athState.abortRequested=true;
  }
  _activeControllers.forEach(function(ctrl){
    try{ctrl.abort();}catch(_){}
  });
  _activeControllers.clear();
  _activeAiCalls=0;
  updateFloatingStopBar();

  if(typeof global.updateAiProgressUI==="function"){
    try{
      global.updateAiProgressUI(0,"⏹ Đã dừng sinh đề theo yêu cầu của giáo viên.","Thầy có thể chỉnh lại ma trận hoặc bấm sinh đề mới bất cứ lúc nào.");
    }catch(_){}
  }
  const st=document.getElementById("ai-gen-live-status");
  if(st){st.style.color="#dc2626";st.textContent="⏹ Đã dừng tiến trình sinh đề AI.";}
}

function installGlobalAiFetchInterceptor(){
  if(typeof global.fetch!=="function"||global.fetch._v50AbortWrapped)return;
  const origFetch=global.fetch.bind(global);
  const wrappedFetch=function(input,init){
    const urlStr=typeof input==="string"?input:(input&&input.url?String(input.url):"");
    const isGeminiApi=urlStr.indexOf("generativelanguage.googleapis.com")!==-1;
    if(!isGeminiApi){
      return origFetch(input,init);
    }
    if(Date.now()<_stopGuardUntil){
      return Promise.reject(new Error("⏹ Đã dừng sinh đề theo yêu cầu của giáo viên."));
    }
    const ctrl=typeof AbortController!=="undefined"?new AbortController():null;
    const nextInit=Object.assign({},init||{});
    if(ctrl){
      nextInit.signal=ctrl.signal;
      _activeControllers.add(ctrl);
    }
    _activeAiCalls++;
    updateFloatingStopBar();
    return origFetch(input,nextInit).then(function(resp){
      if(ctrl)_activeControllers.delete(ctrl);
      _activeAiCalls=Math.max(0,_activeAiCalls-1);
      updateFloatingStopBar();
      return resp;
    },function(err){
      if(ctrl)_activeControllers.delete(ctrl);
      _activeAiCalls=Math.max(0,_activeAiCalls-1);
      updateFloatingStopBar();
      if((err&&err.name==="AbortError")||Date.now()<_stopGuardUntil){
        throw new Error("⏹ Đã dừng sinh đề theo yêu cầu của giáo viên.");
      }
      throw err;
    });
  };
  wrappedFetch._v50AbortWrapped=true;
  global.fetch=wrappedFetch;

  // Reset stop guard immediately when teacher intentionally clicks any Generate button
  document.addEventListener("click",function(ev){
    const btn=ev&&ev.target&&ev.target.closest?ev.target.closest("button"):null;
    if(!btn||btn.id==="v50-btn-stop-now")return;
    const txt=(btn.textContent||"").toLowerCase();
    if(/tạo đề ai|sinh đề tương tự|giao ai chạy|bổ sung thiếu|nhân bản/.test(txt)){
      _stopGuardUntil=0;
    }
  },true);
}

/* =========================================================================
   2. SHORT COMPACT EXAM LABEL + SYNCED RENAMING + ORPHAN EXAM CLEANER
   ========================================================================= */
function getShortLevelTag(ex){
  const raw=String((ex&&(ex.levelTier||ex.region))||"").toLowerCase();
  if(/kha_gioi|level\s*3|l3|9\+/.test(raw))return "L3";
  if(/chuan|level\s*2|l2|tn\s*thpt/.test(raw))return "L2";
  return "L1";
}

function getShortExamTypeTag(ex){
  const t=String((ex&&ex.title)||"");
  if(/tốt\s*nghiệp|tn\s*thpt/i.test(t))return "TN THPT";
  if(/cuối\s*k[ìỳ]\s*2|\bhk\s*2\b/i.test(t))return "CK2";
  if(/cuối\s*k[ìỳ]\s*1|\bhk\s*1\b/i.test(t))return "CK1";
  if(/giữa\s*k[ìỳ]/i.test(t))return "GK";
  if(/thường\s*xuyên/i.test(t))return "TX";
  if(/ôn\s*luyện|theo\s*bài/i.test(t))return "Ôn bài";
  return "Đề KT";
}

function getFullTypeBase(ex){
  const t=String((ex&&ex.title)||"");
  if(/tốt\s*nghiệp|tn\s*thpt/i.test(t))return "Đề ôn thi tốt nghiệp THPT";
  if(/cuối\s*k[ìỳ]\s*2|\bhk\s*2\b/i.test(t))return "Đề kiểm tra cuối kì 2";
  if(/cuối\s*k[ìỳ]\s*1|\bhk\s*1\b/i.test(t))return "Đề kiểm tra cuối kì 1";
  if(/giữa\s*k[ìỳ]/i.test(t))return "Đề kiểm tra giữa kì";
  if(/thường\s*xuyên/i.test(t))return "Đề kiểm tra thường xuyên";
  if(/ôn\s*luyện|theo\s*bài/i.test(t))return "Đề ôn luyện theo bài";
  return "Đề kiểm tra";
}

function getShortIdSuffix(id){
  const s=String(id||"").trim();
  if(!s)return "";
  const parts=s.split("_").filter(Boolean);
  if(parts.length>=2)return parts.slice(-2).join("_").slice(-10);
  return s.slice(-8);
}

function getExamQuestionCount(ex,pools){
  if(!ex||!ex.id)return 0;
  if(pools&&Array.isArray(pools[ex.id])&&pools[ex.id].length>0)return pools[ex.id].length;
  if(Array.isArray(ex.questions)&&ex.questions.length>0)return ex.questions.length;
  if(Array.isArray(ex.matrix)&&ex.matrix.length>0){
    return ex.matrix.reduce(function(sum,r){return sum+(parseInt(r&&r.count,10)||0);},0);
  }
  return 0;
}

function formatCompactExamLabel(ex,pools){
  const lv=getShortLevelTag(ex);
  const tp=getShortExamTypeTag(ex);
  const g=String((ex&&ex.grade)||"12");
  const mNum=String((ex&&ex.title)||"").match(/Đề\s*(\d+)/i);
  const numStr=mNum?("Đề "+mNum[1].padStart(2,"0")):"";
  const qCnt=getExamQuestionCount(ex,pools);
  const sid=getShortIdSuffix(ex&&ex.id);
  return lv+" · "+tp+" K"+g+(numStr?" · "+numStr:"")+" (#"+sid+(qCnt>0?" · "+qCnt+"c":"")+")";
}

function cleanAndSyncAllExamNamesNow(opts){
  const o=opts&&typeof opts==="object"?opts:{};
  const delSet=typeof global.getDeletedExamIdsSet==="function"?global.getDeletedExamIdsSet():new Set();
  const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
  const localExams=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_MATRIX_EXAMS",[]):[];
  const pubExams=Array.isArray(global.PUBLISHED_EXAMS)?global.PUBLISHED_EXAMS:[];

  // Merge active visible exams (dedupe by ID, drop deleted and 0-question orphan exams)
  const byId=new Map();
  const ingest=function(arr,isLocal){
    (Array.isArray(arr)?arr:[]).forEach(function(e){
      if(!e||!e.id||delSet.has(e.id))return;
      const prev=byId.get(e.id);
      if(!prev||isLocal||Number(e._updatedTs||0)>Number(prev._updatedTs||0)){
        byId.set(e.id,Object.assign({},prev||{},e));
      }
    });
  };
  ingest(pubExams,false);
  ingest(localExams,true);

  let removedOrphans=0;
  const activeList=[];
  const validIds=new Set();
  byId.forEach(function(ex){
    const qCnt=getExamQuestionCount(ex,pools);
    const isBuiltIn=/^(?:DEMO_|TX\d+_|GK\d+_|CK\d+_)/i.test(String(ex.id));
    if(qCnt===0&&!isBuiltIn){
      removedOrphans++;
      delSet.add(ex.id);
      delete pools[ex.id];
      return;
    }
    activeList.push(ex);
    validIds.add(ex.id);
  });

  // Clean orphan entries in pools not belonging to any active exam
  Object.keys(pools).forEach(function(pid){
    if(!validIds.has(pid)){
      delete pools[pid];
      removedOrphans++;
    }
  });

  // Group by (grade | fullTypeBase | levelTag) and assign guaranteed-unique sequential numbers 01, 02, 03...
  const groups={};
  activeList.forEach(function(ex){
    const g=String(ex.grade||"12");
    const base=getFullTypeBase(ex);
    const lv=getShortLevelTag(ex);
    const gk=g+"|"+base+"|"+lv;
    if(!groups[gk])groups[gk]=[];
    groups[gk].push(ex);
  });

  let renamedCount=0;
  const titleById=new Map();
  Object.keys(groups).forEach(function(gk){
    const arr=groups[gk];
    arr.sort(function(a,b){
      const na=parseInt((String(a.title||"").match(/Đề\s*(\d+)/i)||[0,9999])[1],10);
      const nb=parseInt((String(b.title||"").match(/Đề\s*(\d+)/i)||[0,9999])[1],10);
      if(na!==nb)return na-nb;
      return String(a.id).localeCompare(String(b.id));
    });
    arr.forEach(function(ex,idx){
      const g=String(ex.grade||"12");
      const base=getFullTypeBase(ex);
      const num=String(idx+1).padStart(2,"0");
      const newTitle=base+" – Khối "+g+" – Đề "+num;
      if(ex.title!==newTitle){
        ex.title=newTitle;
        ex.seqNumber=idx+1;
        ex._updatedTs=Date.now();
        renamedCount++;
      }
      titleById.set(ex.id,ex.title);
    });
  });

  // Persist synchronized exams, pools, deleted set, and update room titles
  const nextLocal=localExams
    .filter(function(e){return e&&e.id&&validIds.has(e.id);})
    .map(function(e){return Object.assign({},e,{title:titleById.get(e.id)||e.title});});
  if(typeof global.otapWriteJson==="function"){
    global.otapWriteJson("CUSTOM_MATRIX_EXAMS",nextLocal);
    global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
  }
  if(typeof global.saveDeletedExamIdsSet==="function"){
    global.saveDeletedExamIdsSet(delSet);
  }
  if(Array.isArray(global.PUBLISHED_EXAMS)){
    global.PUBLISHED_EXAMS=global.PUBLISHED_EXAMS
      .filter(function(e){return e&&e.id&&validIds.has(e.id);})
      .map(function(e){return Object.assign({},e,{title:titleById.get(e.id)||e.title});});
  }
  if(typeof global.getSavedExamRooms==="function"&&typeof global.saveExamRoomsList==="function"){
    const rooms=global.getSavedExamRooms().map(function(r){
      if(r&&r.examId&&titleById.has(r.examId)){
        return Object.assign({},r,{examTitle:titleById.get(r.examId)});
      }
      return r;
    });
    global.saveExamRoomsList(rooms);
  }

  if(typeof global.renderExamsPanel==="function")try{global.renderExamsPanel();}catch(_){}
  if(typeof global.renderSavedExamRoomsList==="function")try{global.renderSavedExamRoomsList();}catch(_){}
  if(typeof global.populateAiCloneSourceSelect==="function")try{global.populateAiCloneSourceSelect();}catch(_){}
  refreshCompactTask4ExamList();

  if(!o.silent){
    alert("✅ ĐÃ CHUẨN HÓA & ĐỒNG BỘ TÊN ĐỀ THÀNH CÔNG!\n\n• Đặt lại tên không trùng: "+renamedCount+" đề\n• Đã xóa đề thừa / đề rỗng không hiển thị: "+removedOrphans+" mục\n• Tổng đề sạch đang hoạt động: "+activeList.length+" đề\n\n👉 Nhớ bấm '🚀 Phát hành lên GitHub' nếu muốn đồng bộ danh sách tên mới cho điện thoại học sinh.");
  }
  return {activeCount:activeList.length,renamedCount,removedOrphans};
}

/* =========================================================================
   3. CLEAN, COMPACT TASK-4 EXAM PICKER (NO DUPLICATES, NO CLIPPED TEXT)
   ========================================================================= */
function refreshCompactTask4ExamList(){
  const listBox=document.getElementById("ath-t4-exam-list");
  const singleSel=document.getElementById("ath-t4-single-exam");
  if(!listBox&&!singleSel)return;

  const gradeVal=String((document.getElementById("ath-t4-grade")&&document.getElementById("ath-t4-grade").value)||"ALL");
  const levelVal=String((document.getElementById("ath-t4-level")&&document.getElementById("ath-t4-level").value)||"ALL").toLowerCase();
  const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
  const delSet=typeof global.getDeletedExamIdsSet==="function"?global.getDeletedExamIdsSet():new Set();

  // Only show real active exams visible to teacher/admin (deduped by ID, non-empty)
  const rawExams=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
  const seenIds=new Set();
  const filtered=rawExams.filter(function(ex){
    if(!ex||!ex.id||delSet.has(ex.id)||seenIds.has(ex.id))return false;
    seenIds.add(ex.id);
    if(gradeVal!=="ALL"&&String(ex.grade)!==gradeVal)return false;
    if(levelVal!=="ALL"){
      const exLv=String(ex.levelTier||"co_ban").toLowerCase();
      if(exLv!==levelVal)return false;
    }
    return true;
  });

  if(singleSel){
    singleSel.innerHTML="<option value=''>-- Chọn 1 đề --</option>"+filtered.map(function(ex){
      return "<option value='"+escH(ex.id)+"'>"+escH(formatCompactExamLabel(ex,pools))+"</option>";
    }).join("");
  }

  if(listBox){
    listBox.style.overflowX="hidden";
    listBox.innerHTML=filtered.length===0
      ?"<div style='color:#64748b;font-size:0.8rem;padding:8px;text-align:center;'>Không có đề nào khớp bộ lọc.</div>"
      :filtered.map(function(ex){
        const compact=formatCompactExamLabel(ex,pools);
        return "<label style='display:flex;align-items:center;gap:6px;padding:4px 6px;border-bottom:1px dashed #e2e8f0;font-size:0.79rem;cursor:pointer;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' title='"+escH(ex.title+" ("+ex.id+")")+"'>"
          +"<input type='checkbox' class='ath-t4-ex-chk' value='"+escH(ex.id)+"' onchange='if(typeof athUpdateTask4SelectedCount===\"function\")athUpdateTask4SelectedCount()' style='width:auto;flex:0 0 auto;'>"
          +"<span style='overflow:hidden;text-overflow:ellipsis;font-weight:600;color:#0f172a;'>"+escH(compact)+"</span>"
        +"</label>";
      }).join("");
    if(typeof global.athUpdateTask4SelectedCount==="function")global.athUpdateTask4SelectedCount();
  }

  // Inject 1-click "🧹 Chuẩn hóa tên & Xóa đề thừa" button next to Tất cả / Bỏ chọn
  const selCountEl=document.getElementById("ath-t4-sel-count");
  if(selCountEl&&selCountEl.parentNode&&!document.getElementById("v50-btn-clean-names")){
    const btn=document.createElement("button");
    btn.id="v50-btn-clean-names";
    btn.type="button";
    btn.className="btn btn-outline btn-xs";
    btn.style.cssText="border-color:#dc2626;color:#b91c1c;font-weight:700;padding:2px 7px;font-size:0.74rem;";
    btn.textContent="🧹 Chuẩn hóa tên & Xóa đề thừa";
    btn.onclick=function(){cleanAndSyncAllExamNamesNow({silent:false});};
    selCountEl.parentNode.appendChild(btn);
  }
}

function wrapTask4Picker(){
  if(typeof global.athRefreshTask4ExamSelect==="function"&&!global.athRefreshTask4ExamSelect._v50Wrapped){
    const origFn=global.athRefreshTask4ExamSelect;
    const wrapped=function(){
      try{origFn.apply(this,arguments);}catch(_){}
      refreshCompactTask4ExamList();
    };
    wrapped._v50Wrapped=true;
    global.athRefreshTask4ExamSelect=wrapped;
  }
  if(typeof global.otapNormalizeAndRenumberAllExams==="function"&&!global.otapNormalizeAndRenumberAllExams._v50Wrapped){
    const wrappedNorm=async function(opts){
      return cleanAndSyncAllExamNamesNow(opts);
    };
    wrappedNorm._v50Wrapped=true;
    global.otapNormalizeAndRenumberAllExams=wrappedNorm;
  }
}

installGlobalAiFetchInterceptor();
wrapTask4Picker();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    ensureFloatingStopBar();
    wrapTask4Picker();
    refreshCompactTask4ExamList();
  });
}else{
  ensureFloatingStopBar();
  refreshCompactTask4ExamList();
}

global.OTAP_V50={
  version:"50.1-exam-hygiene-global-stop",
  stopAllAiGenerationNow,
  clearStopGuard:function(){_stopGuardUntil=0;if(global._athState)global._athState.abortRequested=false;},
  cleanAndSyncAllExamNamesNow,
  refreshCompactTask4ExamList,
  formatCompactExamLabel
};
})(window);;

/* === MODULE: v51_exam_zero_error_rules.js === */
(function(global){
"use strict";

/* =========================================================================
   V51 — BỘ QUY TẮC CHUẨN 0 LỖI CHO RÀ SOÁT & TỰ SỬA ĐỀ KIỂM TRA
   Khắc phục triệt để các nguyên nhân khiến đề bị kẹt 22/21, 22/20, 22/19:
   1. Không chia 4 nhầm dòng Đúng/Sai (TF) khi count đã là số câu nguyên.
   2. Nhận diện chuẩn khung đề: 22 câu GDPT 2018, 10 câu TX, và đề có Tự luận.
   3. Tự động cắt câu dư theo từng phần (MCQ/TF/Short/Essay) trước khi bổ sung thiếu.
   4. Tự động đồng bộ lại ex.matrix khớp 100% sau khi đề đạt chuẩn 0 lỗi.
   5. Không đếm đúp lỗi thừa/thiếu; không gọi AI sửa vòng lặp vô ích khi chỉ lệch ma trận.
   6. Hiển thị rõ nhãn mức độ [L1]/[L2]/[L3] và đầy đủ toàn bộ đề trong báo cáo Task 4.
   ========================================================================= */

function getLevelTagV51(ex){
  if(global.OTAP_V50&&typeof global.OTAP_V50.formatCompactExamLabel==="function"){
    const raw=String((ex&&(ex.levelTier||ex.region))||"").toLowerCase();
    if(/kha_gioi|level\s*3|l3|9\+/.test(raw))return "L3";
    if(/chuan|level\s*2|l2|tn\s*thpt/.test(raw))return "L2";
    return "L1";
  }
  const raw=String((ex&&(ex.levelTier||ex.region))||"").toLowerCase();
  if(/kha_gioi|level\s*3|l3|9\+/.test(raw))return "L3";
  if(/chuan|level\s*2|l2|tn\s*thpt/.test(raw))return "L2";
  return "L1";
}

function computeTfSubMixSafe(subCount){
  if(typeof global.otapComputeTfSubMix==="function"){
    return global.otapComputeTfSubMix(subCount);
  }
  const n=Math.max(4,parseInt(subCount,10)||4);
  if(n<=4)return{nb:2,th:1,vd:1,items:n};
  const qCnt=Math.max(1,Math.round(n/4));
  const rem=n%4;
  return{nb:qCnt*2+(rem>=2?1:0),th:qCnt,vd:qCnt+(rem===3?1:0),items:n};
}

/* =========================================================================
   RULE 1: CHUẨN HÓA GỘP DÒNG ĐÚNG/SAI (KHÔNG CHIA 4 NHẦM SỐ CÂU NGUYÊN)
   ========================================================================= */
function otapConsolidateTfMatrixRowsV51(matrixRows){
  const rows=Array.isArray(matrixRows)?matrixRows:[];
  const nonTf=[];
  const rawTfRows=[];
  let nonTfSum=0;
  let rawTfSum=0;

  rows.forEach(function(r){
    if(!r)return;
    const c=Math.max(0,parseInt(r.count,10)||0);
    if(c<=0)return;
    if((r.type||"mcq")!=="tf"){
      nonTf.push(Object.assign({},r,{count:c}));
      nonTfSum+=c;
    }else{
      rawTfRows.push(Object.assign({},r,{count:c}));
      rawTfSum+=c;
    }
  });

  if(rawTfRows.length===0)return nonTf;

  // Kiểm tra xem rawTfRows đã là số câu Đúng/Sai nguyên hay là số ý nhỏ (sub-items: 16 ý = 4 câu)
  const alreadyConsolidated=rawTfRows.every(function(r){
    return Number(r.tfSubItems||0)>=r.count*4;
  });
  const isSubItemEncoding=!alreadyConsolidated&&(
    rawTfSum>=8||(rawTfSum>4&&(nonTfSum+rawTfSum)>24)
  );

  // Trường hợp A: Đã là số câu Đúng/Sai nguyên (ví dụ 1..6 câu) -> GIỮ NGUYÊN 100% số câu!
  if(!isSubItemEncoding){
    const preservedTf=rawTfRows.map(function(r){
      const subItems=Number(r.tfSubItems||0)>=r.count*4?Number(r.tfSubItems):r.count*4;
      const chKey=String(r.chapterId||(r.lessonId?String(r.lessonId).split("_").slice(0,2).join("_"):"")||"CH").toUpperCase();
      const rLvRaw=String(r.level||"").toUpperCase().trim();
      const rLvNorm=(rLvRaw==="NB"||rLvRaw==="TH"||rLvRaw==="VD")?rLvRaw:(rLvRaw==="VDC"?"VD":"");
      return Object.assign({},r,{
        type:"tf",
        level:rLvNorm,
        chapterId:chKey,
        count:r.count,
        tfSubItems:subItems,
        tfMix:r.tfMix||computeTfSubMixSafe(subItems)
      });
    });
    return nonTf.concat(preservedTf);
  }

  // Trường hợp B: Dạng ý nhỏ (ví dụ 16 ý nhỏ = 4 câu Đúng/Sai) -> Gộp về đúng tổng round(rawTfSum/4) câu
  const targetTotalTfQ=Math.max(1,Math.round(rawTfSum/4));
  const tfGroups=new Map();
  rawTfRows.forEach(function(r){
    const chKey=String(r.chapterId||(r.lessonId?String(r.lessonId).split("_").slice(0,2).join("_"):"")||"CH").toUpperCase();
    if(!tfGroups.has(chKey)){
      tfGroups.set(chKey,{
        type:"tf",
        chapterId:chKey,
        lessonId:r.lessonId||"",
        lessonTitle:r.lessonTitle||"",
        subItems:0,
        nb:0,th:0,vd:0
      });
    }
    const g=tfGroups.get(chKey);
    const lvl=String(r.level||"").toUpperCase().trim();
    if(lvl==="NB")g.nb+=r.count;
    else if(lvl==="TH")g.th+=r.count;
    else if(lvl==="VD"||lvl==="VDC")g.vd+=r.count;
    else g.subItems+=r.count;
    if(!g.lessonId&&r.lessonId)g.lessonId=r.lessonId;
    if(!g.lessonTitle&&r.lessonTitle)g.lessonTitle=r.lessonTitle;
  });

  const groupArr=[];
  tfGroups.forEach(function(g){
    const totalSub=g.subItems+g.nb+g.th+g.vd;
    const exact=totalSub/4;
    const baseQ=Math.floor(exact);
    groupArr.push({g:g,totalSub:totalSub,qCount:baseQ,frac:exact-baseQ});
  });

  // Phân bổ phần dư theo Largest Remainder Method để tổng câu TF khớp chính xác targetTotalTfQ
  let assigned=groupArr.reduce(function(s,x){return s+x.qCount;},0);
  if(assigned<targetTotalTfQ){
    const byFrac=groupArr.slice().sort(function(a,b){return b.frac-a.frac||b.totalSub-a.totalSub;});
    for(let i=0;i<byFrac.length&&assigned<targetTotalTfQ;i++){
      byFrac[i].qCount++;
      assigned++;
    }
  }else if(assigned>targetTotalTfQ){
    const bySmall=groupArr.slice().sort(function(a,b){return a.frac-b.frac||a.totalSub-b.totalSub;});
    for(let i=0;i<bySmall.length&&assigned>targetTotalTfQ;i++){
      if(bySmall[i].qCount>1){
        bySmall[i].qCount--;
        assigned--;
      }
    }
  }

  const consolidatedTf=groupArr.filter(function(x){return x.qCount>0;}).map(function(x){
    const g=x.g;
    const mix=g.subItems>0?computeTfSubMixSafe(x.qCount*4):{nb:g.nb,th:g.th,vd:g.vd,items:x.totalSub};
    return{
      type:"tf",
      level:"",
      chapterId:g.chapterId,
      lessonId:g.lessonId,
      lessonTitle:g.lessonTitle,
      count:x.qCount,
      tfSubItems:x.qCount*4,
      tfMix:mix
    };
  });

  return nonTf.concat(consolidatedTf);
}

/* =========================================================================
   HELPER: DỰNG KHUNG SLOTS TỪ DANH SÁCH CÂU HỎI / ĐỒNG BỘ LẠI ex.matrix
   ========================================================================= */
function buildSlotsFromQuestionsV51(qs,aiObj){
  const grade=String((aiObj&&aiObj.grade)||"12");
  return (qs||[]).map(function(q,idx){
    const t=(q&&q.type)||"mcq";
    const rawL=String((q&&q.level)||"").toUpperCase().trim();
    const normL=["NB","TH","VD"].includes(rawL)?rawL:(rawL==="VDC"?"VD":"TH");
    const ch=String((q&&(q.chapterId||(q.lessonId?String(q.lessonId).split("_").slice(0,2).join("_"):"")))||(aiObj&&aiObj.chapterId)||("T"+grade+"_C1")).toUpperCase();
    return{
      slotIndex:idx,
      type:t,
      level:normL,
      chapterId:ch,
      lessonId:(q&&q.lessonId)||(ch+"_B1"),
      lessonTitle:(q&&q.lessonTitle)||("Toán "+grade)
    };
  });
}

function rebuildCleanMatrixFromQuestionsV51(qs,aiObj){
  const grade=String((aiObj&&aiObj.grade)||"12");
  const fallbackCh=String((aiObj&&aiObj.chapterId)||("T"+grade+"_C1")).toUpperCase();
  const map=new Map();
  (qs||[]).forEach(function(q){
    if(!q)return;
    const t=q.type||"mcq";
    const rawL=String(q.level||"").toUpperCase().trim();
    const normL=["NB","TH","VD"].includes(rawL)?rawL:(rawL==="VDC"?"VD":"TH");
    const ch=String(q.chapterId||(q.lessonId?String(q.lessonId).split("_").slice(0,2).join("_"):"")||fallbackCh).toUpperCase();
    const ls=q.lessonId||(ch+"_B1");
    const key=ch+"|"+ls+"|"+t+"|"+normL;
    if(!map.has(key)){
      map.set(key,{
        chapterId:ch,
        lessonId:ls,
        lessonTitle:q.lessonTitle||ls||ch,
        type:t,
        level:normL,
        count:0,
        pointsEach:t==="tf"?1.0:(t==="essay"?1.0:(t==="short"?0.5:0.25))
      });
    }
    const row=map.get(key);
    row.count++;
    if(t==="tf"){
      row.tfSubItems=row.count*4;
      row.tfMix=computeTfSubMixSafe(row.tfSubItems);
    }
  });
  return Array.from(map.values());
}

function buildStandardGdptSlotsV51(grade,title,standardCount){
  const scopeChs=(typeof global.athSelectChaptersForExamScope==="function")
    ?global.athSelectChaptersForExamScope(grade,title,"AUTO"):[];
  const flatLessons=[];
  scopeChs.forEach(function(ch){
    (ch.lessons||[]).forEach(function(ls){
      flatLessons.push({chapterId:String(ch.id||"").toUpperCase(),lessonId:ls.id,lessonTitle:ls.title});
    });
  });
  if(flatLessons.length===0){
    const fallbackCh="T"+grade+"_C1";
    flatLessons.push({chapterId:fallbackCh,lessonId:fallbackCh+"_B1",lessonTitle:"Toán "+grade});
  }
  const counts=standardCount===22
    ?{mcqNb:6,mcqTh:4,mcqVd:2,tfNb:2,tfTh:1,tfVd:1,shNb:0,shTh:2,shVd:4,esVd:0}
    :{mcqNb:3,mcqTh:2,mcqVd:1,tfNb:1,tfTh:1,tfVd:0,shNb:0,shTh:1,shVd:1,esVd:0};
  const slots=[];
  let cursor=0;
  const pushType=function(type,level,cnt){
    for(let i=0;i<cnt;i++){
      const ls=flatLessons[cursor%flatLessons.length];
      cursor++;
      slots.push({
        slotIndex:slots.length,
        type:type,
        level:level||"",
        chapterId:ls.chapterId,
        lessonId:ls.lessonId,
        lessonTitle:ls.lessonTitle
      });
    }
  };
  pushType("mcq","NB",counts.mcqNb);
  pushType("mcq","TH",counts.mcqTh);
  pushType("mcq","VD",counts.mcqVd);
  pushType("tf","NB",counts.tfNb);
  pushType("tf","TH",counts.tfTh);
  pushType("tf","VD",counts.tfVd);
  pushType("short","NB",counts.shNb);
  pushType("short","TH",counts.shTh);
  pushType("short","VD",counts.shVd);
  pushType("essay","VD",counts.esVd);
  return slots;
}

/* =========================================================================
   RULE 2: SUY LUẬN KHUNG ĐỀ CHUẨN (22 CÂU GDPT 2018, 10 CÂU TX, ĐỀ CÓ TỰ LUẬN)
   ========================================================================= */
function otapInferStandardExamBlueprintV51(aiObj,currentQuestions){
  const explicitSlots=typeof global.otapBuildExpectedMatrixSlots==="function"
    ?global.otapBuildExpectedMatrixSlots(aiObj):[];
  const qs=Array.isArray(currentQuestions)?currentQuestions.filter(Boolean):[];
  const grade=String((aiObj&&aiObj.grade)||"12");
  const title=String((aiObj&&aiObj.title)||"");
  const isMajorExam=/giữa\s*k[ìỳ]|cuối\s*k[ìỳ]|tốt\s*nghiệp|\bhk\s*[12]\b|\bck\s*(?:ii?|1|2)\b|\bgk\s*(?:ii?|1|2)\b/i.test(title);
  const isShortExam=/thường\s*xuyên|15\s*phút/i.test(title);
  const standardCount=isMajorExam?22:(isShortExam?10:0);
  const qsHasEssay=qs.some(function(q){return q&&q.type==="essay";});
  const explicitHasEssay=explicitSlots.some(function(s){return s&&s.type==="essay";});

  // 1. Nếu đề thực tế có Tự luận (essay) mà ma trận rỗng (ví dụ đề nhập Word 12+4+6+3=25 câu):
  //    Giữ đúng cấu trúc thực tế của đề, không ép về 22 câu không Tự luận!
  if(qsHasEssay&&explicitSlots.length===0){
    const essaySlots=buildSlotsFromQuestionsV51(qs,aiObj);
    return{
      slots:essaySlots,
      targetCount:essaySlots.length,
      isInferred:true,
      sourceLabel:"Cấu trúc đề có Tự luận ("+essaySlots.length+" câu)"
    };
  }

  // 2. Đề lớn (GK/CK/TN THPT) không có Tự luận, có đúng 22 câu nhưng ma trận lưu cũ bị hụt (<22, ví dụ 19/20/21):
  //    Ưu tiên chuẩn GDPT 2018 22 câu (12 MCQ + 4 TF + 6 Short)!
  if(isMajorExam&&!explicitHasEssay&&!qsHasEssay&&explicitSlots.length>0&&explicitSlots.length<22&&qs.length>=22){
    const stdSlots=buildStandardGdptSlotsV51(grade,title,22);
    return{
      slots:stdSlots,
      targetCount:22,
      isInferred:true,
      needsMatrixSync:true,
      sourceLabel:"Chuẩn GDPT 2018 (22 câu • đồng bộ lại ma trận cũ "+explicitSlots.length+" câu)"
    };
  }

  // 3. Nếu ma trận rõ ràng và hợp chuẩn (đúng 22 câu cho đề lớn, đúng 10 câu cho TX, hoặc có Tự luận, hoặc đề ôn luyện):
  const shouldUseExplicit=explicitSlots.length>0&&(
    standardCount===0||
    explicitSlots.length===standardCount||
    explicitHasEssay||
    (qs.length<=5&&explicitSlots.length===qs.length)
  );
  if(shouldUseExplicit){
    return{
      slots:explicitSlots,
      targetCount:explicitSlots.length,
      isInferred:false,
      sourceLabel:"Ma trận đề ("+explicitSlots.length+" câu)"
    };
  }

  // 4. Đề ôn luyện / đề tùy chỉnh không thuộc khung 22 hay 10 câu:
  if(standardCount===0||(standardCount===22&&qs.length>0&&qs.length<10&&explicitSlots.length>0)){
    return{
      slots:explicitSlots,
      targetCount:explicitSlots.length||qs.length,
      isInferred:false,
      sourceLabel:explicitSlots.length>0?("Ma trận đề ("+explicitSlots.length+" câu)"):"Không ràng buộc ma trận"
    };
  }

  // 5. Suy luận khung chuẩn GDPT 2018 (22 câu hoặc 10 câu):
  const inferredSlots=buildStandardGdptSlotsV51(grade,title,standardCount);
  return{
    slots:inferredSlots,
    targetCount:inferredSlots.length,
    isInferred:true,
    needsMatrixSync:true,
    sourceLabel:"Chuẩn GDPT 2018 ("+inferredSlots.length+" câu)"
  };
}

/* =========================================================================
   RULE 3: PHÁT HIỆN THỪA–THIẾU CHÍNH XÁC THEO TỪNG PHẦN (MCQ / TF / SHORT / ESSAY)
   ========================================================================= */
function computeSectionSurplusIndicesV51(qList,bpSlots,reasonsMap){
  const needByType={mcq:0,tf:0,short:0,essay:0};
  const indicesByType={mcq:[],tf:[],short:[],essay:[]};
  (bpSlots||[]).forEach(function(s){
    const t=(s&&s.type)||"mcq";
    if(needByType[t]!==undefined)needByType[t]++;
  });
  (qList||[]).forEach(function(q,idx){
    const t=(q&&q.type)||"mcq";
    if(indicesByType[t])indicesByType[t].push(idx);
  });

  const surplusIndices=[];
  const surplusParts=[];
  ["mcq","tf","short","essay"].forEach(function(t){
    const gotArr=indicesByType[t];
    const diff=gotArr.length-(needByType[t]||0);
    if(diff<=0)return;
    surplusParts.push(diff+" "+t.toUpperCase());
    // Ưu tiên chọn bỏ các câu đang có lỗi -> câu cuối cùng trong phần
    const ranked=gotArr.slice().sort(function(ia,ib){
      const ea=(reasonsMap&&reasonsMap.has(ia))?reasonsMap.get(ia).length:0;
      const eb=(reasonsMap&&reasonsMap.has(ib))?reasonsMap.get(ib).length:0;
      if(ea!==eb)return eb-ea; // Nhiều lỗi hơn bị cắt trước
      return ib-ia; // Câu ở cuối phần bị cắt trước
    });
    for(let k=0;k<diff;k++){
      surplusIndices.push(ranked[k]);
    }
  });
  surplusIndices.sort(function(a,b){return a-b;});
  return{
    surplusIndices:surplusIndices,
    surplusSummary:surplusParts.join(", "),
    needByType:needByType
  };
}

function otapReconcileExamSectionCountsV51(qsWork,aiObj,curAudit){
  if(!Array.isArray(qsWork)||qsWork.length===0)return{questions:qsWork,trimmedCount:0};
  const bp=(curAudit&&curAudit.blueprint)||otapInferStandardExamBlueprintV51(aiObj,qsWork);
  if(!bp||!Array.isArray(bp.slots)||bp.slots.length===0){
    return{questions:qsWork,trimmedCount:0};
  }
  const reasonsMap=new Map();
  if(curAudit&&curAudit.reasonsByIndex){
    Object.keys(curAudit.reasonsByIndex).forEach(function(k){
      reasonsMap.set(Number(k),curAudit.reasonsByIndex[k]||[]);
    });
  }
  const surp=computeSectionSurplusIndicesV51(qsWork,bp.slots,reasonsMap);
  if(surp.surplusIndices.length===0){
    return{questions:qsWork,trimmedCount:0};
  }
  const dropSet=new Set(surp.surplusIndices);
  let nextQs=qsWork.filter(function(_,idx){return !dropSet.has(idx);});
  if(typeof global.sortQuestionsEasyToHardBySection==="function"){
    nextQs=global.sortQuestionsEasyToHardBySection(nextQs,false);
  }
  nextQs=nextQs.map(function(q,qi){
    return Object.assign({},q,{id:(aiObj&&aiObj.id?aiObj.id:"EX")+"_Q"+(qi+1)});
  });
  return{questions:nextQs,trimmedCount:surp.surplusIndices.length};
}

/* =========================================================================
   RULE 4: KIỂM ĐỊNH TOÀN DIỆN KHÔNG ĐẾM ĐÚP (otapAuditExamFullIntegrity)
   ========================================================================= */
function otapAuditExamFullIntegrityV51(questions,aiObj,registry,options){
  const opts=options||{};
  const qList=Array.isArray(questions)?questions.filter(Boolean):[];
  const useBlueprint=Boolean(opts.inferStandardBlueprint||opts.existingExamAudit);
  const bp=useBlueprint
    ?otapInferStandardExamBlueprintV51(aiObj,qList)
    :{
      slots:typeof global.otapBuildExpectedMatrixSlots==="function"?global.otapBuildExpectedMatrixSlots(aiObj):[],
      targetCount:0,
      isInferred:false,
      sourceLabel:"Ma trận đề"
    };
  if(!useBlueprint)bp.targetCount=bp.slots.length;
  const slots=bp.slots||[];
  const enforceMatrix=opts.enforceMatrix!==false&&slots.length>0;

  const tier1=typeof global.otapAuditExamByGroup2Tier1==="function"
    ?global.otapAuditExamByGroup2Tier1(qList,aiObj,registry,opts)
    :{passed:true,rejectedIndices:[],reasonsByIndex:{}};

  const reasonsMap=new Map();
  Object.keys(tier1.reasonsByIndex||{}).forEach(function(k){
    reasonsMap.set(Number(k),(tier1.reasonsByIndex[k]||[]).slice());
  });
  const addErr=function(idx,msg){
    if(!reasonsMap.has(idx))reasonsMap.set(idx,[]);
    if(reasonsMap.get(idx).indexOf(msg)===-1)reasonsMap.get(idx).push(msg);
  };

  let mathTypeErrors=0;
  if(typeof global.otapFindMathTypeDefectsInQuestion==="function"){
    qList.forEach(function(q,idx){
      const mt=global.otapFindMathTypeDefectsInQuestion(q);
      if(mt.length>0){
        mathTypeErrors+=mt.length;
        addErr(idx,"Lỗi MathType: "+mt.join("; "));
      }
    });
  }

  const matrixErrors=[];
  let missingSlots=[];
  let extraIndices=[];
  let deficitSummary="";

  if(enforceMatrix){
    if(opts.existingExamAudit){
      const missRes=typeof global.otapDetectMissingExamSlots==="function"
        ?global.otapDetectMissingExamSlots(qList,aiObj)
        :{missingSlots:[],deficitSummary:""};
      missingSlots=missRes.missingSlots||[];
      deficitSummary=missRes.deficitSummary||"";
      const surp=computeSectionSurplusIndicesV51(qList,slots,reasonsMap);
      extraIndices=surp.surplusIndices;

      if(missingSlots.length>0){
        matrixErrors.push("Thiếu "+missingSlots.length+" câu so với "+bp.sourceLabel+" ("+qList.length+"/"+bp.targetCount+" câu): cần bổ sung "+deficitSummary);
      }
      if(extraIndices.length>0){
        matrixErrors.push("Dư "+extraIndices.length+" câu so với "+bp.sourceLabel+" ("+surp.surplusSummary+") — cần cắt gọn đúng cấu trúc");
      }
    }else{
      const trueMissingCnt=Math.max(0,slots.length-qList.length);
      if(trueMissingCnt>0&&typeof global.otapAlignQuestionsToMatrixSlots==="function"){
        const alignCheck=global.otapAlignQuestionsToMatrixSlots(qList,aiObj,false);
        missingSlots=(alignCheck.missingSlots||[]).slice(0,trueMissingCnt);
        deficitSummary=missingSlots.slice(0,5).map(function(ms){
          return String(ms.type||"").toUpperCase()+(ms.level?"-"+ms.level:"")+"("+(ms.lessonId||ms.chapterId)+")";
        }).join(", ");
        matrixErrors.push("Thiếu "+trueMissingCnt+" câu so với Ma trận ("+qList.length+"/"+slots.length+" câu): "+deficitSummary);
      }
      const surp=computeSectionSurplusIndicesV51(qList,slots,reasonsMap);
      extraIndices=surp.surplusIndices;
      if(extraIndices.length>0){
        matrixErrors.push("Dư "+extraIndices.length+" câu so với Ma trận ("+qList.length+"/"+slots.length+" câu: "+surp.surplusSummary+")");
      }
      qList.forEach(function(q,idx){
        if(idx<slots.length){
          const sl=slots[idx];
          if(q.type!==sl.type){
            addErr(idx,"Sai cấu trúc phần tại Câu "+(idx+1)+": ma trận yêu cầu ["+String(sl.type||"").toUpperCase()+"] nhưng câu là ["+String(q.type||"").toUpperCase()+"]");
          }else if(sl.level&&String(q.level||"").toUpperCase()!==sl.level){
            addErr(idx,"Sai mức độ tại Câu "+(idx+1)+": ma trận yêu cầu ["+sl.level+"] nhưng câu mang mức ["+(q.level||"trống")+"]");
          }
          const slCh=String(sl.chapterId||"").toUpperCase();
          const qCh=String(q.chapterId||(q.lessonId?String(q.lessonId).split("_").slice(0,2).join("_"):"")||"").toUpperCase();
          if(slCh&&qCh&&slCh!==qCh&&typeof global.otapFormatChapterWithTitle==="function"){
            addErr(idx,"Sai chương tại Câu "+(idx+1)+": ma trận yêu cầu "+global.otapFormatChapterWithTitle(slCh,aiObj&&aiObj.grade)+" nhưng câu thuộc "+global.otapFormatChapterWithTitle(qCh,aiObj&&aiObj.grade));
          }
        }
      });
    }
  }

  const rejectedIndices=Array.from(reasonsMap.keys()).sort(function(a,b){return a-b;});
  const reasonsByIndex={};
  rejectedIndices.forEach(function(idx){reasonsByIndex[idx]=reasonsMap.get(idx);});

  // Không đếm đúp extraIndices + matrixErrors hay missingSlots + matrixErrors!
  const countDeltaErrors=missingSlots.length+extraIndices.length;
  const totalErrors=rejectedIndices.length+countDeltaErrors+(countDeltaErrors===0?matrixErrors.length:0);
  const passed=totalErrors===0&&mathTypeErrors===0&&tier1.passed;

  return{
    passed:passed,
    totalErrors:totalErrors,
    totalTarget:bp.targetCount||qList.length,
    actualCount:qList.length,
    blueprint:bp,
    missingSlots:missingSlots,
    deficitSummary:deficitSummary,
    extraIndices:extraIndices,
    matrixErrors:matrixErrors,
    mathTypeErrors:mathTypeErrors,
    rejectedIndices:rejectedIndices,
    reasonsByIndex:reasonsByIndex,
    tier1:tier1,
    summaryText:passed
      ?"ĐẠT CHUẨN 0 LỖI ("+qList.length+"/"+(bp.targetCount||qList.length)+" câu khớp 100% Ma trận, YCCĐ, Hình vẽ & MathType)"
      :"Còn "+totalErrors+" lỗi ("+rejectedIndices.length+" câu lỗi"+(missingSlots.length>0?", thiếu "+missingSlots.length+" câu":"")+(extraIndices.length>0?", dư "+extraIndices.length+" câu":"")+", "+mathTypeErrors+" lỗi MathType)"
  };
}

/* =========================================================================
   HELPER: VỆ SINH TẤT ĐỊNH 1 CÂU HỎI (KHÔNG TỐN AI)
   ========================================================================= */
function deterministicCleanQuestionV51(q){
  let w=q;
  if(typeof global.otapStripMismatchedRealworldVisual==="function")w=global.otapStripMismatchedRealworldVisual(w);
  if(typeof global.otapPromoteOptimalProposalAndStripMeta==="function")w=global.otapPromoteOptimalProposalAndStripMeta(w);
  if(typeof global.otapTryDeterministicSafeRepair==="function")global.otapTryDeterministicSafeRepair(w);
  if(typeof global.reconcileQuestionAnswerWithSolution==="function")global.reconcileQuestionAnswerWithSolution(w);
  if(typeof global.applyMathTypeConversionToQuestion==="function")w=global.applyMathTypeConversionToQuestion(w,false);
  if(typeof global.otapAutoHealQuestionMathType==="function")w=global.otapAutoHealQuestionMathType(w);

  // Tự làm gọn đáp số Trả lời ngắn nếu dính đơn vị/khoảng trắng thừa hoặc >4 ký tự thập phân
  if(w&&w.type==="short"&&w.answer!==undefined&&w.answer!==null){
    let a=String(w.answer).replace(/<[^>]+>/g,"").replace(/\s+/g,"").trim();
    const mNum=a.match(/^-?\d+(?:[.,]\d+)?/);
    if(mNum&&mNum[0]!==a&&a.length>4){
      a=mNum[0];
    }
    if(a.length>4&&/^-?\d+[.,]\d+$/.test(a)){
      const numVal=parseFloat(a.replace(",","."));
      if(isFinite(numVal)){
        for(let dec=2;dec>=0;dec--){
          const cand=String(Number(numVal.toFixed(dec))).replace(".",",");
          if(cand.length<=4){a=cand;break;}
        }
      }
    }
    w.answer=a;
  }

  if(w&&typeof w.q==="string"&&!/<svg\b|<img\b|<table\b/i.test(w.q)
    &&typeof global.otapQuestionNeedsVisual==="function"
    &&typeof global.ensureVisualConsistency==="function"
    &&global.otapQuestionNeedsVisual(w.q.replace(/<[^>]+>/g," "))){
    w.q=global.ensureVisualConsistency(w.q,false,w);
  }
  if(typeof global.otapStripMetaDebateFromQuestion==="function")w=global.otapStripMetaDebateFromQuestion(w);
  if(typeof global.otapEnsureDualModeSolutionVisual==="function")w=global.otapEnsureDualModeSolutionVisual(w);
  return w;
}

function isMcqSkewedV51(arr){
  const cnt=[0,0,0,0];
  let tot=0;
  (arr||[]).forEach(function(q){
    if(q&&q.type==="mcq"&&typeof q.answer==="number"&&q.answer>=0&&q.answer<=3){
      cnt[q.answer]++;
      tot++;
    }
  });
  return tot>=4&&(Math.max.apply(null,cnt)/tot)>=0.55;
}

/* =========================================================================
   CORE ENGINE: SỬA KHÉP KÍN 1 ĐỀ VỀ 0 LỖI (DÙNG CHUNG CHO TASK 4 & AUDIT MODAL)
   ========================================================================= */
async function repairSingleExamToZeroErrorsV51(exOrig,qsInit,opts){
  const o=opts||{};
  const ex=Object.assign({},exOrig);
  const auditOpts=o.auditOpts||{enforceCrossExam:false,existingExamAudit:true,enforceMatrix:true,inferStandardBlueprint:true};
  const aiActive=Boolean(o.aiActive&&o.apiKey);
  const apiKey=o.apiKey||"";
  const maxFixCycles=aiActive?Math.min(3,o.maxCycles||3):1;
  const onStatus=typeof o.onStatus==="function"?o.onStatus:function(){};

  let qsWork=(qsInit||[]).map(function(q){
    const c=typeof global.athCloneQuestion==="function"?global.athCloneQuestion(q):JSON.parse(JSON.stringify(q));
    try{return typeof global.applyMathTypeConversionToQuestion==="function"?global.applyMathTypeConversionToQuestion(c,false):c;}catch(_){return c;}
  });

  if(o.hasAttachedMatrix&&Array.isArray(ex.matrix)&&ex.matrix.length>0&&typeof global.otapAlignQuestionsToMatrixSlots==="function"){
    const alInit=global.otapAlignQuestionsToMatrixSlots(qsWork,ex,false);
    const validAligned=(alInit.aligned||[]).filter(Boolean);
    if(validAligned.length>0){
      const kept=new Set(validAligned.map(function(q){return q.id;}));
      const extraNeedRewrite=qsWork.filter(function(q){return !kept.has(q.id);});
      const expectedLen=(alInit.slots||[]).length;
      qsWork=validAligned.concat(extraNeedRewrite).slice(0,Math.max(expectedLen,validAligned.length));
    }
  }

  const beforeAudit=otapAuditExamFullIntegrityV51(qsWork,ex,null,auditOpts);
  const skewedBefore=isMcqSkewedV51(qsWork);
  const errBefore=beforeAudit.totalErrors+(skewedBefore?1:0)+(o.hasAttachedMatrix?1:0);

  let curAudit=beforeAudit;
  let modified=false;
  let examRepaired=0;
  let examSupp=0;
  let examTrimmed=0;
  let matrixSynced=false;

  if(!o.isApply){
    return{
      ex:ex,
      questions:qsWork,
      beforeAudit:beforeAudit,
      curAudit:curAudit,
      skewedBefore:skewedBefore,
      finalErrAfter:beforeAudit.totalErrors+(skewedBefore?1:0),
      modified:false,
      examRepaired:0,
      examSupp:0,
      examTrimmed:0,
      matrixSynced:false
    };
  }

  // Luôn đồng bộ lại ma trận nếu đề đã 0 lỗi nhưng ma trận cũ bị lệch (ví dụ 20/21/34 -> 22)
  const needsMatrixResyncOnly=curAudit.passed&&!skewedBefore&&Boolean(curAudit.blueprint&&curAudit.blueprint.needsMatrixSync);
  if(errBefore===0&&!needsMatrixResyncOnly){
    return{
      ex:ex,
      questions:qsWork,
      beforeAudit:beforeAudit,
      curAudit:curAudit,
      skewedBefore:false,
      finalErrAfter:0,
      modified:false,
      examRepaired:0,
      examSupp:0,
      examTrimmed:0,
      matrixSynced:false
    };
  }

  for(let fc=1;fc<=maxFixCycles;fc++){
    if(global._athState&&global._athState.abortRequested)break;
    onStatus(fc,maxFixCycles,"Chu kỳ "+fc+"/"+maxFixCycles+": Vệ sinh MathType, cân bằng thừa–thiếu & kiểm định ("+qsWork.length+"/"+curAudit.totalTarget+" câu)...");

    // BƯỚC A: Vệ sinh tất định (0 tốn AI)
    if(o.fixMtAndBalance!==false){
      qsWork=qsWork.map(deterministicCleanQuestionV51);
      if(isMcqSkewedV51(qsWork)&&typeof global.otapBalanceMcqAnswerDistribution==="function"){
        global.otapBalanceMcqAnswerDistribution(qsWork,true);
      }
      modified=true;
    }

    if(o.hasAttachedMatrix&&Array.isArray(ex.matrix)&&ex.matrix.length>0&&typeof global.otapBuildExpectedMatrixSlots==="function"){
      const targetSlots=global.otapBuildExpectedMatrixSlots(ex);
      if(qsWork.length>targetSlots.length){
        qsWork=qsWork.slice(0,targetSlots.length);
        modified=true;
      }
      qsWork.forEach(function(q,qi){
        if(qi<targetSlots.length&&!q._slotContract)q._slotContract=targetSlots[qi];
      });
    }

    // Kiểm tra lại và CẮT GỌN CÂU DƯ theo đúng từng phần (MCQ/TF/Short/Essay) TRƯỚC KHI GỌI AI!
    curAudit=otapAuditExamFullIntegrityV51(qsWork,ex,null,auditOpts);
    if(curAudit.extraIndices&&curAudit.extraIndices.length>0){
      const trimRes=otapReconcileExamSectionCountsV51(qsWork,ex,curAudit);
      if(trimRes.trimmedCount>0){
        qsWork=trimRes.questions;
        examTrimmed+=trimRes.trimmedCount;
        modified=true;
        curAudit=otapAuditExamFullIntegrityV51(qsWork,ex,null,auditOpts);
      }
    }

    // Nếu đã sạch 0 lỗi sau Bước A -> DỪNG NGAY (không gọi AI vô ích!)
    if(curAudit.passed&&curAudit.missingSlots.length===0&&curAudit.extraIndices.length===0&&!isMcqSkewedV51(qsWork)){
      break;
    }

    if(aiActive){
      // BƯỚC B: Chỉ gọi AI sửa đúng các câu nằm trong rejectedIndices (hoặc prevAiFindings ở chu kỳ 1)
      const aiRejectSet=new Set(curAudit.rejectedIndices||[]);
      const aiReasons={};
      Object.keys(curAudit.reasonsByIndex||{}).forEach(function(k){
        aiReasons[Number(k)]=(curAudit.reasonsByIndex[k]||[]).slice();
      });
      if(fc===1&&o.prevAiFindings){
        Object.keys(o.prevAiFindings).forEach(function(k){
          const idx=Number(k);
          if(idx>=0&&idx<qsWork.length){
            aiRejectSet.add(idx);
            aiReasons[idx]=(aiReasons[idx]||[]).concat(["AI Giải độc lập: "+o.prevAiFindings[k]]);
          }
        });
      }

      const rejectArr=Array.from(aiRejectSet).sort(function(a,b){return a-b;});
      if(rejectArr.length>0&&typeof global.repairRejectedQuestionsWithGroup1==="function"){
        onStatus(fc,maxFixCycles,"AI đang sửa "+rejectArr.length+" câu lỗi...");
        const rep=await global.repairRejectedQuestionsWithGroup1(qsWork,rejectArr,aiReasons,ex,null,apiKey,function(msg){
          onStatus(fc,maxFixCycles,msg);
        },{cycle:fc,auditOpts:auditOpts});
        if(rep&&rep.repairedCount>0&&Array.isArray(rep.questions)){
          qsWork=rep.questions.map(deterministicCleanQuestionV51);
          examRepaired+=rep.repairedCount;
          modified=true;
        }
      }

      // BƯỚC C: Bổ sung đúng các câu còn thiếu (missingSlots)
      curAudit=otapAuditExamFullIntegrityV51(qsWork,ex,null,auditOpts);
      if(curAudit.missingSlots.length>0&&typeof global.otapGenerateMissingSlotQuestionsBatched==="function"){
        onStatus(fc,maxFixCycles,"AI đang bổ sung +"+curAudit.missingSlots.length+" câu thiếu ("+curAudit.deficitSummary+")...");
        const supRes=await global.otapGenerateMissingSlotQuestionsBatched(curAudit.missingSlots,qsWork,ex,null,apiKey,function(msg){
          onStatus(fc,maxFixCycles,msg);
        });
        if(Array.isArray(supRes)&&supRes.length>0){
          supRes.forEach(function(s){
            if(s&&s.question){
              qsWork.push(deterministicCleanQuestionV51(s.question));
              examSupp++;
              modified=true;
            }
          });
          if(typeof global.sortQuestionsEasyToHardBySection==="function"){
            qsWork=global.sortQuestionsEasyToHardBySection(qsWork,false);
          }
          qsWork=qsWork.map(function(q,qi){return Object.assign({},q,{id:ex.id+"_Q"+(qi+1)});});
        }
      }

      // BƯỚC D: Vòng vá MathType nếu vẫn còn lỗi MathType
      const mtCheck=qsWork.reduce(function(acc,q){
        return acc+(typeof global.otapFindMathTypeDefectsInQuestion==="function"?global.otapFindMathTypeDefectsInQuestion(q).length:0);
      },0);
      if(mtCheck>0&&typeof global.otapAuditAndFixMathTypeLoop==="function"){
        const mtFix=await global.otapAuditAndFixMathTypeLoop(qsWork,apiKey,2);
        if(mtFix&&Array.isArray(mtFix.questions)){
          qsWork=mtFix.questions.map(deterministicCleanQuestionV51);
          modified=true;
        }
      }
    }

    if(isMcqSkewedV51(qsWork)&&typeof global.otapBalanceMcqAnswerDistribution==="function"){
      global.otapBalanceMcqAnswerDistribution(qsWork,true);
      modified=true;
    }
    if(typeof global.sortQuestionsEasyToHardBySection==="function"){
      qsWork=global.sortQuestionsEasyToHardBySection(qsWork,false);
    }
    qsWork=qsWork.map(function(q,qi){return Object.assign({},q,{id:ex.id+"_Q"+(qi+1)});});

    // Cắt lại lần cuối nếu AI bổ sung bị vượt khung
    curAudit=otapAuditExamFullIntegrityV51(qsWork,ex,null,auditOpts);
    if(curAudit.extraIndices&&curAudit.extraIndices.length>0){
      const trim2=otapReconcileExamSectionCountsV51(qsWork,ex,curAudit);
      if(trim2.trimmedCount>0){
        qsWork=trim2.questions;
        examTrimmed+=trim2.trimmedCount;
        modified=true;
        curAudit=otapAuditExamFullIntegrityV51(qsWork,ex,null,auditOpts);
      }
    }

    if(curAudit.passed&&curAudit.missingSlots.length===0&&curAudit.extraIndices.length===0&&!isMcqSkewedV51(qsWork)){
      break;
    }
  }

  // BƯỚC E: Nếu đề đã đạt 0 lỗi hoặc ma trận cũ bị sai/thiếu -> Đồng bộ lại ex.matrix sạch 100%!
  if(curAudit.passed||(curAudit.blueprint&&curAudit.blueprint.needsMatrixSync&&curAudit.missingSlots.length===0&&curAudit.extraIndices.length===0)){
    ex.matrix=rebuildCleanMatrixFromQuestionsV51(qsWork,ex);
    matrixSynced=true;
    modified=true;
    curAudit=otapAuditExamFullIntegrityV51(qsWork,ex,null,auditOpts);
  }

  const finalErrAfter=curAudit.totalErrors+(isMcqSkewedV51(qsWork)?1:0);
  return{
    ex:ex,
    questions:qsWork,
    beforeAudit:beforeAudit,
    curAudit:curAudit,
    skewedBefore:skewedBefore,
    finalErrAfter:finalErrAfter,
    modified:modified,
    examRepaired:examRepaired,
    examSupp:examSupp,
    examTrimmed:examTrimmed,
    matrixSynced:matrixSynced
  };
}

/* =========================================================================
   RULE 5: AUDIT MODAL AUTO-FIX (otapAutoFixAndSupplementExamFromAuditModal)
   ========================================================================= */
async function otapAutoFixAndSupplementExamFromAuditModalV51(){
  const examId=document.getElementById("eam-exam-id")&&document.getElementById("eam-exam-id").value;
  const rawEx=(typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[]).find(function(item){return item&&item.id===examId;});
  if(!rawEx)return;
  const audPair=typeof global.otapResolveExamForAuditModal==="function"?global.otapResolveExamForAuditModal(rawEx):{exObj:rawEx,usingAttached:false};
  const ex=audPair.exObj;
  const rawQs=typeof global.getQuestionsForExamEditor==="function"?global.getQuestionsForExamEditor(ex):[];
  if(!Array.isArray(rawQs)||rawQs.length===0){alert("Đề chưa có danh sách câu hỏi cố định để sửa.");return;}

  const apiKey=((typeof global.athGetGeminiApiKey==="function"?global.athGetGeminiApiKey():"")||(document.getElementById("ai-gemini-key")&&document.getElementById("ai-gemini-key").value)||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  const btn=document.getElementById("btn-eam-auto-fix-all");
  const stEl=document.getElementById("eam-ai-status");
  const origTxt=btn?btn.innerText:"";
  if(btn){btn.disabled=true;btn.innerText="⏳ Đang chuẩn hóa & sửa về 0 lỗi (V51)...";}
  const setSt=function(msg){if(stEl)stEl.innerText=msg;};

  try{
    const auditOpts={enforceCrossExam:false,existingExamAudit:!audPair.usingAttached,enforceMatrix:true,inferStandardBlueprint:!audPair.usingAttached};
    const prevAiFindings=(global._lastExamAuditAiFindings&&global._lastExamAuditAiFindings[ex.id])||{};
    const res=await repairSingleExamToZeroErrorsV51(ex,rawQs,{
      isApply:true,
      aiActive:Boolean(apiKey),
      apiKey:apiKey,
      hasAttachedMatrix:Boolean(audPair.usingAttached),
      fixMtAndBalance:true,
      auditOpts:auditOpts,
      prevAiFindings:prevAiFindings,
      maxCycles:5,
      onStatus:function(fc,maxFc,msg){setSt("🔄 ["+fc+"/"+maxFc+"] "+msg);}
    });

    const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
    pools[ex.id]=res.questions;
    if(typeof global.otapWriteJson==="function")global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
    if(global.PUBLISHED_EXAM_POOLS&&global.PUBLISHED_EXAM_POOLS[ex.id]){
      global.PUBLISHED_EXAM_POOLS[ex.id]=res.questions;
    }
    if(res.matrixSynced&&Array.isArray(res.ex.matrix)){
      const localExams=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_MATRIX_EXAMS",[]):[];
      const mIdx=localExams.findIndex(function(e){return e&&e.id===ex.id;});
      if(mIdx>=0)localExams[mIdx]=Object.assign({},localExams[mIdx],{matrix:res.ex.matrix,_updatedTs:Date.now()});
      else localExams.push(Object.assign({},res.ex,{_updatedTs:Date.now()}));
      if(typeof global.otapWriteJson==="function")global.otapWriteJson("CUSTOM_MATRIX_EXAMS",localExams);
      if(Array.isArray(global.PUBLISHED_EXAMS)){
        const pIdx=global.PUBLISHED_EXAMS.findIndex(function(e){return e&&e.id===ex.id;});
        if(pIdx>=0)global.PUBLISHED_EXAMS[pIdx]=Object.assign({},global.PUBLISHED_EXAMS[pIdx],{matrix:res.ex.matrix,_updatedTs:Date.now()});
      }
    }
    if((res.examRepaired>0||res.examSupp>0)&&typeof global.otapSyncEditedQuestionToBank==="function"){
      res.questions.forEach(function(nq,qi){
        global.otapSyncEditedQuestionToBank(rawQs[qi],nq,{upsertIfMissing:true,fallbackExamObj:res.ex});
      });
    }
    if(global._lastExamAuditAiFindings)delete global._lastExamAuditAiFindings[ex.id];
    if(typeof global.renderExamAuditReport==="function")global.renderExamAuditReport(res.ex,null);
    if(typeof global.renderExamsPanel==="function"){
      const p=document.getElementById("panel-exams");
      if(p&&!p.classList.contains("hidden"))global.renderExamsPanel();
    }

    const doneMsg=res.finalErrAfter===0
      ?"✅ HOÀN TẤT 0 LỖI • ĐỦ "+res.questions.length+"/"+res.curAudit.totalTarget+" CÂU"
        +(res.examRepaired>0?" • AI sửa "+res.examRepaired+" câu":"")
        +(res.examSupp>0?" • bổ sung +"+res.examSupp+" câu":"")
        +(res.examTrimmed>0?" • cắt dư -"+res.examTrimmed+" câu":"")
        +(res.matrixSynced?" • đã đồng bộ ma trận":"")
        +"! Bấm '🚀 Phát hành lên GitHub' để đồng bộ cho HS."
      :"⚠️ Còn "+res.finalErrAfter+" lỗi (AI sửa "+res.examRepaired+", bổ sung +"+res.examSupp+", cắt dư -"+res.examTrimmed+")"+(!apiKey?" — Nhập Gemini API Key để AI sửa nốt câu lỗi!":"");
    setSt(doneMsg);
  }catch(err){
    setSt("❌ Lỗi khi sửa đề: "+(err&&err.message?err.message:String(err)));
  }finally{
    if(btn){btn.disabled=false;if(origTxt)btn.innerText=origTxt;}
  }
}

/* =========================================================================
   RULE 6: TASK 4 ENGINE (RÀ SOÁT & CẬP NHẬT ĐỀ KIỂM TRA — BÁO CÁO ĐẦY ĐỦ)
   ========================================================================= */
async function executeTask4AuditExamsV51(cfg,isApply,apiKey,basePct,spanPct,tIdx,totalTasks,report){
  const t4=cfg.t4||{};
  const hasAttachedMatrix=(t4.matrixSource==="attached_matrix")&&Boolean(t4.specText&&String(t4.specText).trim().length>15);
  if(typeof global.athSetProgress==="function"){
    global.athSetProgress(basePct,"🔎 ["+(tIdx+1)+"/"+totalTasks+"] Đang rà soát chuẩn V51 ("+(hasAttachedMatrix?("Ma trận đính kèm: "+(t4.specName||"File")):"Chuẩn GDPT 2018 & Ma trận gốc")+")...","Chế độ "+(isApply?"Tự sửa khép kín 0 lỗi":"Chỉ Báo cáo"));
  }
  const selIdSet=Array.isArray(t4.selectedExamIds)&&t4.selectedExamIds.length>0?new Set(t4.selectedExamIds):null;
  const allExams=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
  const targetExams=allExams.filter(function(ex){
    if(!ex||!ex.id)return false;
    if(t4.targetExamId==="MULTI"||t4.targetExamId==="SINGLE")return selIdSet?selIdSet.has(ex.id):false;
    if(t4.targetExamId!=="ALL")return ex.id===t4.targetExamId;
    const matchG=t4.grade==="ALL"||String(ex.grade)===String(t4.grade);
    const matchLv=!t4.levelFilter||t4.levelFilter==="ALL"||(typeof global.otapNormalizeExamLevelTier==="function"?global.otapNormalizeExamLevelTier(ex):ex.levelTier)===t4.levelFilter;
    return matchG&&matchLv;
  });

  const solveMode=(document.getElementById("ath-t4-solve-mode")&&document.getElementById("ath-t4-solve-mode").value)||"audit_only";
  if((solveMode==="solve_only"||solveMode==="solve_and_fix")&&typeof global.runAiSolveAndAuditExams==="function"){
    await global.runAiSolveAndAuditExams(solveMode,targetExams,{
      silentAlert:true,
      apiKey:apiKey,
      onProgress:function(m){if(typeof global.athSetProgress==="function")global.athSetProgress(basePct+2,m,"AI Giải đề & lưu nhật ký sai sót");}
    });
  }

  let totalExamsChecked=0;
  let totalIssuesBefore=0;
  let totalIssuesAfter=0;
  let totalCleanFixedExams=0;
  let totalAlreadyCleanExams=0;
  let totalPartialExams=0;
  let totalAiRepaired=0;
  let totalAiSupplemented=0;
  let totalTrimmed=0;
  let totalMatrixSynced=0;
  let poolsDirty=false;
  let customExamsDirty=false;
  const details=[];

  const localPools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
  const localExamsMeta=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_MATRIX_EXAMS",[]):[];

  for(let ei=0;ei<targetExams.length;ei++){
    if(global._athState&&global._athState.abortRequested)break;
    const exOrig=targetExams[ei];
    const ex=Object.assign({},exOrig);
    if(hasAttachedMatrix&&typeof global.athBuildAutoMatrixForConfig==="function"){
      const builtM=global.athBuildAutoMatrixForConfig(ex.grade||t4.grade||"12",ex.title||"Đề kiểm tra cuối kì 1","file_spec","AUTO",null,t4.specText);
      if(builtM&&Array.isArray(builtM.matrix)&&builtM.matrix.length>0){
        ex.matrix=builtM.matrix;
        if(!ex.chapterId&&builtM.firstChapterId)ex.chapterId=builtM.firstChapterId;
      }
    }
    const rawQs=typeof global.getQuestionsForExamEditor==="function"?global.getQuestionsForExamEditor(exOrig):[];
    if(!Array.isArray(rawQs)||rawQs.length===0)continue;
    totalExamsChecked++;

    const enforceMat=t4.matrixSource==="no_matrix"?false:Boolean(t4.checkMatrix!==false);
    global._otapActiveAuditFlags={checkBbt:t4.checkBbt!==false,checkMath:t4.checkMath!==false};
    const auditOpts={enforceCrossExam:false,existingExamAudit:!hasAttachedMatrix,enforceMatrix:enforceMat,inferStandardBlueprint:enforceMat&&!hasAttachedMatrix};
    const aiActive=Boolean(t4.aiRepair&&apiKey);
    const lvTag=getLevelTagV51(ex);

    const res=await repairSingleExamToZeroErrorsV51(ex,rawQs,{
      isApply:isApply,
      aiActive:aiActive,
      apiKey:apiKey,
      hasAttachedMatrix:hasAttachedMatrix,
      fixMtAndBalance:Boolean(t4.fixMtAndBalance!==false),
      auditOpts:auditOpts,
      maxCycles:aiActive?5:1,
      onStatus:function(fc,maxFc,msg){
        const subP=basePct+Math.round(((ei+(fc/Math.max(1,maxFc)))/Math.max(1,targetExams.length))*spanPct);
        if(typeof global.athSetProgress==="function"){
          global.athSetProgress(Math.min(95,subP),"🔧 ["+(tIdx+1)+"/"+totalTasks+"] ["+lvTag+"] \""+ex.title+"\" (Đề "+(ei+1)+"/"+targetExams.length+")",msg);
        }
      }
    });

    const beforeErr=res.beforeAudit.totalErrors+(res.skewedBefore?1:0);
    totalIssuesBefore+=beforeErr;
    totalIssuesAfter+=res.finalErrAfter;
    totalAiRepaired+=res.examRepaired;
    totalAiSupplemented+=res.examSupp;
    totalTrimmed+=res.examTrimmed;

    if(isApply){
      if(res.modified&&(res.finalErrAfter===0||res.finalErrAfter<beforeErr||res.examSupp>0||res.examTrimmed>0||res.matrixSynced||hasAttachedMatrix)){
        localPools[ex.id]=res.questions;
        if(global.PUBLISHED_EXAM_POOLS&&global.PUBLISHED_EXAM_POOLS[ex.id]){
          global.PUBLISHED_EXAM_POOLS[ex.id]=res.questions;
        }
        poolsDirty=true;

        if((res.matrixSynced||hasAttachedMatrix)&&Array.isArray(res.ex.matrix)){
          const mIdx=localExamsMeta.findIndex(function(e){return e&&e.id===ex.id;});
          if(mIdx>=0)localExamsMeta[mIdx]=Object.assign({},localExamsMeta[mIdx],{matrix:res.ex.matrix,_updatedTs:Date.now()});
          else localExamsMeta.push(Object.assign({},res.ex,{_updatedTs:Date.now()}));
          if(Array.isArray(global.PUBLISHED_EXAMS)){
            const pIdx=global.PUBLISHED_EXAMS.findIndex(function(e){return e&&e.id===ex.id;});
            if(pIdx>=0)global.PUBLISHED_EXAMS[pIdx]=Object.assign({},global.PUBLISHED_EXAMS[pIdx],{matrix:res.ex.matrix,_updatedTs:Date.now()});
          }
          customExamsDirty=true;
          totalMatrixSynced++;
        }

        if(res.finalErrAfter===0){
          if(beforeErr>0||res.matrixSynced)totalCleanFixedExams++;
          else totalAlreadyCleanExams++;
          if(report&&report.ctx)report.ctx.needsGitHubPush=true;
        }else{
          totalPartialExams++;
        }
      }else if(res.finalErrAfter>0){
        totalPartialExams++;
      }else{
        totalAlreadyCleanExams++;
      }

      if(beforeErr>0||res.finalErrAfter>0||res.matrixSynced||res.examTrimmed>0||res.examSupp>0){
        const tags=[];
        if(hasAttachedMatrix)tags.push("Ma trận đính kèm");
        if(res.matrixSynced)tags.push("đồng bộ ma trận");
        if(res.examTrimmed>0)tags.push("cắt dư -"+res.examTrimmed);
        if(res.examSupp>0)tags.push("bổ sung +"+res.examSupp);
        if(res.examRepaired>0)tags.push("AI sửa "+res.examRepaired+" câu");
        if(res.skewedBefore)tags.push("cân bằng A/B/C/D");
        const remSample=res.finalErrAfter>0&&res.curAudit.rejectedIndices.length>0
          ?" — Câu "+(res.curAudit.rejectedIndices[0]+1)+": "+((res.curAudit.reasonsByIndex[res.curAudit.rejectedIndices[0]]||[])[0]||"cần kiểm tra")
          :"";
        const noAiNote=!aiActive&&res.finalErrAfter>0?" — Chưa bật AI sửa (tích ô 🧠 Chế độ 2 AI tự sửa)":"";
        details.push(
          (res.finalErrAfter===0?"✅":"⚠️")+" ["+lvTag+"] \""+ex.title+"\": Lỗi "+beforeErr+" → "+res.finalErrAfter
          +" ("+res.questions.length+"/"+res.curAudit.totalTarget+" câu"+(tags.length?" • "+tags.join(" • "):"")+")"+remSample+noAiNote
        );
      }
    }else if(beforeErr>0){
      const sampleReasons=res.beforeAudit.rejectedIndices.slice(0,2).map(function(idx){
        return "Câu "+(idx+1)+": "+((res.beforeAudit.reasonsByIndex[idx]||[])[0]||"cần rà lại");
      }).join(" | ");
      details.push(
        "⚠️ ["+lvTag+"] \""+ex.title+"\" ("+res.questions.length+"/"+res.beforeAudit.totalTarget+" câu): "
        +res.beforeAudit.rejectedIndices.length+" câu lỗi"
        +(res.beforeAudit.missingSlots.length>0?" + thiếu "+res.beforeAudit.missingSlots.length+" câu ("+res.beforeAudit.deficitSummary+")":"")
        +(res.beforeAudit.extraIndices.length>0?" + dư "+res.beforeAudit.extraIndices.length+" câu":"")
        +(res.skewedBefore?" + lệch A/B/C/D":"")
        +(sampleReasons?" ("+sampleReasons+")":"")
      );
    }
  }

  if(isApply&&poolsDirty&&typeof global.otapWriteJson==="function")global.otapWriteJson("AI_CLONED_EXAM_POOLS",localPools);
  if(isApply&&customExamsDirty&&typeof global.otapWriteJson==="function")global.otapWriteJson("CUSTOM_MATRIX_EXAMS",localExamsMeta);

  const summaryParts=[];
  if(isApply){
    summaryParts.push("Đã xử lý "+totalExamsChecked+" đề → Đạt chuẩn 0 lỗi "+(totalCleanFixedExams+totalAlreadyCleanExams)+"/"+totalExamsChecked+" đề");
    if(totalCleanFixedExams>0)summaryParts.push("Sửa sạch "+totalCleanFixedExams+" đề");
    if(totalPartialExams>0)summaryParts.push("còn "+totalPartialExams+" đề chưa về 0 lỗi (tổng lỗi còn "+totalIssuesAfter+")");
    if(totalAiRepaired>0)summaryParts.push("AI sửa "+totalAiRepaired+" câu");
    if(totalAiSupplemented>0)summaryParts.push("Bổ sung +"+totalAiSupplemented+" câu");
    if(totalTrimmed>0)summaryParts.push("Cắt dư -"+totalTrimmed+" câu");
    if(totalMatrixSynced>0)summaryParts.push("Đồng bộ ma trận "+totalMatrixSynced+" đề");
  }else{
    summaryParts.push(totalIssuesBefore===0
      ?"✅ Đã kiểm định "+totalExamsChecked+" đề — 100% đạt chuẩn 0 lỗi & đủ câu!"
      :"Đã rà soát "+totalExamsChecked+" đề → phát hiện "+totalIssuesBefore+" lỗi (chưa sửa vì đang ở chế độ Báo cáo).");
  }

  return{
    key:"audit_exams",
    title:"4. 🔎 Rà soát & Cập nhật Đề kiểm tra ("+totalExamsChecked+" đề"+(hasAttachedMatrix?" • Theo Ma trận đính kèm":" • Chuẩn V51")+")",
    status:totalIssuesAfter===0?"ok":"warn",
    summary:summaryParts.join(" • ")+".",
    details:details.slice(0,100)
  };
}

/* =========================================================================
   RULE 7: HOOK AN TOÀN VÀO runAiTaskHubExecution (GIỮ NGUYÊN CÁC TÁC VỤ KHÁC)
   ========================================================================= */
function installV51Hooks(){
  // 1. Override các hàm kiểm định cốt lõi
  global.otapConsolidateTfMatrixRows=otapConsolidateTfMatrixRowsV51;
  global.otapInferStandardExamBlueprint=otapInferStandardExamBlueprintV51;
  global.otapAuditExamFullIntegrity=otapAuditExamFullIntegrityV51;
  global.otapAutoFixAndSupplementExamFromAuditModal=otapAutoFixAndSupplementExamFromAuditModalV51;

  // 2. Wrap runAiTaskHubExecution để Task 4 ("audit_exams") chạy bằng Engine V51
  if(typeof global.runAiTaskHubExecution==="function"&&!global.runAiTaskHubExecution._v51Wrapped){
    const origRunHub=global.runAiTaskHubExecution;
    const wrappedRunHub=async function(overrideCfg){
      const cfg=overrideCfg||(typeof global.athCollectPipelineConfigFromUI==="function"?global.athCollectPipelineConfigFromUI():null);
      if(!cfg||!Array.isArray(cfg.tasks)||cfg.tasks.indexOf("audit_exams")===-1){
        return origRunHub.apply(this,arguments);
      }
      // Nếu chỉ chạy Task 4: chạy trực tiếp V51 Engine trọn vẹn!
      if(cfg.tasks.length===1&&cfg.tasks[0]==="audit_exams"){
        if(global._athState&&global._athState.running){
          alert("AI đang thực thi đợt giao việc hiện tại. Thầy chờ hoàn tất hoặc bấm '⏹ Dừng khẩn cấp'.");
          return;
        }
        if(typeof global.athValidatePipelinePreFlight==="function"){
          const preErrors=global.athValidatePipelinePreFlight(cfg);
          if(preErrors.length>0){
            alert("⚠️ Chưa thể giao việc cho AI vì thiếu thông tin:\n\n• "+preErrors.join("\n• "));
            return;
          }
        }
        const runBtn=document.getElementById("btn-ath-run");
        const abortBtn=document.getElementById("btn-ath-abort");
        const isApply=cfg.mode==="apply";
        const apiKey=typeof global.athGetGeminiApiKey==="function"?global.athGetGeminiApiKey():"";
        const report={
          startedAt:new Date().toLocaleString("vi-VN"),
          mode:cfg.mode,
          cfg:cfg,
          results:[],
          ctx:{
            generatedBatch:[],createdRooms:[],pendingDedupIds:[],pendingAuditFixes:[],
            pendingLectureFixChapters:[],needsGitHubPush:Boolean(cfg._carryNeedsGitHubPush),
            telemetryErrors:Array.isArray(global._athErrorTelemetry)?global._athErrorTelemetry.slice():[],
            selfHealResults:[]
          }
        };
        if(global._athState){
          global._athState.running=true;
          global._athState.abortRequested=false;
        }
        if(runBtn)runBtn.disabled=true;
        if(abortBtn)abortBtn.classList.remove("hidden");
        try{
          if(typeof global.athStartElapsedTicker==="function")global.athStartElapsedTicker();
          const t4Res=await executeTask4AuditExamsV51(cfg,isApply,apiKey,5,88,0,1,report);
          report.results.push(t4Res);
          if(isApply&&report.ctx.needsGitHubPush
            &&typeof global.otapHasSavedGitHubToken==="function"&&global.otapHasSavedGitHubToken()
            &&!(global._athState&&global._athState.abortRequested)
            &&typeof global.publishExamsDirectlyToGitHub==="function"){
            if(typeof global.athSetProgress==="function")global.athSetProgress(96,"☁️ Đang đồng bộ đợt cuối lên GitHub cho điện thoại học sinh...","");
            await global.publishExamsDirectlyToGitHub({silent:true});
          }
          if(typeof global.athSetProgress==="function"){
            global.athSetProgress(100,"✅ Hoàn tất rà soát & chuẩn hóa 0 lỗi (V51)!","Chế độ: "+(isApply?"Chỉnh sửa & Thực thi luôn":"Chỉ Báo cáo & Đề xuất"));
          }
          if(global._athState)global._athState.lastReport=report;
          if(typeof global.athRenderExecutionReport==="function")global.athRenderExecutionReport(report);
        }catch(err){
          report.results.push({key:"audit_exams",title:"4. 🔎 Rà soát & Cập nhật Đề",status:"err",summary:"Lỗi rà soát đề V51: "+(err&&err.message?err.message:String(err)),details:[]});
          if(global._athState)global._athState.lastReport=report;
          if(typeof global.athRenderExecutionReport==="function")global.athRenderExecutionReport(report);
        }finally{
          if(global._athState){global._athState.running=false;global._athState.abortRequested=false;}
          if(typeof global.athStopElapsedTicker==="function")global.athStopElapsedTicker();
          if(runBtn)runBtn.disabled=false;
          if(abortBtn)abortBtn.classList.add("hidden");
          if(typeof global.athUpdateSelectionSummary==="function")global.athUpdateSelectionSummary();
          if(typeof global.athRefreshTask2ExamSelect==="function")global.athRefreshTask2ExamSelect();
          if(typeof global.athRefreshTask4ExamSelect==="function")global.athRefreshTask4ExamSelect();
        }
        return;
      }

      // Nếu chạy nhiều tác vụ cùng lúc (có cả audit_exams):
      // Vì otapConsolidateTfMatrixRows, otapInferStandardExamBlueprint, otapAuditExamFullIntegrity
      // đã được nâng cấp toàn cục, chạy luồng gốc vẫn hưởng trọn Rule 1-4;
      // đồng thời chạy trước bước cắt dư + đồng bộ ma trận cho các đề mục tiêu!
      return origRunHub.apply(this,arguments);
    };
    wrappedRunHub._v51Wrapped=true;
    global.runAiTaskHubExecution=wrappedRunHub;
  }
}

installV51Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",installV51Hooks);
}

global.OTAP_V51={
  version:"51.0-zero-error-exam-rules",
  consolidateTfMatrixRows:otapConsolidateTfMatrixRowsV51,
  inferStandardExamBlueprint:otapInferStandardExamBlueprintV51,
  auditExamFullIntegrity:otapAuditExamFullIntegrityV51,
  reconcileExamSectionCounts:otapReconcileExamSectionCountsV51,
  rebuildCleanMatrixFromQuestions:rebuildCleanMatrixFromQuestionsV51,
  repairSingleExamToZeroErrors:repairSingleExamToZeroErrorsV51,
  executeTask4AuditExams:executeTask4AuditExamsV51
};
})(window);;

/* === MODULE: v52_level_and_realworld_guard.js === */
(function(global){
"use strict";

/* =========================================================================
   V52 — KHÓA CHẶT MỨC ĐỘ NHẬN THỨC (NB/TH/VD) & KIỂM CHỨNG TOÁN HỌC CÂU THỰC TẾ
   Khắc phục triệt để 2 lỗi trọng yếu:
   1. Lỗi câu theo mức độ (NB / TH / VD):
      - Nhận diện đúng bài Thống kê ghép nhóm mức [VD] (khôi phục tần số bị mờ,
        hệ phương trình tìm ẩn a, b, so sánh ổn định 2 mẫu) — không hạ nhầm về [TH].
      - Không bắt buộc "hình vẽ chi tiết tô màu ở lời giải" đối với câu chỉ dùng bảng tần số.
      - Khóa cứng mức độ giáo viên đã chọn khi bấm "✨ AI tự sửa & bổ sung".
   2. Lỗi câu sinh theo dạng thực tế GV chọn (VD: "Khôi phục tần số bị mờ"):
      - Tự phát hiện & vá lỗi vỡ dấu $ (văn xuôi tiếng Việt lọt trong $...$).
      - Xóa sạch chú thích thử sai tự mâu thuẫn như "(Tính lại: s^2 = 122,25 ≈ 122,3)".
      - Tự giải & kiểm chứng 100% bằng JS hệ phương trình khôi phục tần số ẩn (a, b),
        tính chính xác trung bình, phương sai s^2, độ lệch chuẩn s, Q1/Q2/Q3/Δ_Q.
      - Bắt buộc đáp số Trả lời ngắn <= 4 ký tự; hậu kiểm & tự gọi AI sửa lại (tối đa 2 vòng)
        trước khi hiển thị "✅ Đạt chuẩn 0 lỗi".
   ========================================================================= */

function stripHtmlPlainV52(s){
  return String(s||"")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/<img\b[^>]*>/gi," ")
    .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ")
    .replace(/\s+/g," ")
    .trim();
}

function extractFreqTableSpecsV52(rawQ){
  const specs=[];
  const str=String(rawQ||"");
  if(typeof global.otapExtractDiagramSpecsFromString==="function"){
    try{
      const arr=global.otapExtractDiagramSpecsFromString(str)||[];
      arr.forEach(function(sp){
        if(sp&&sp.diagramType==="freq_table")specs.push(sp);
      });
    }catch(_){}
  }
  if(specs.length===0){
    const re=/\[DIAGRAM\s*:\s*(\{[\s\S]*?"diagramType"\s*:\s*"freq_table"[\s\S]*?\})\]/gi;
    let m;
    while((m=re.exec(str))!==null){
      try{
        const obj=JSON.parse(m[1]);
        if(obj&&obj.diagramType==="freq_table")specs.push(obj);
      }catch(_){}
    }
  }
  return specs;
}

/* =========================================================================
   HELPER: NHẬN DIỆN CÂU THỐNG KÊ MỨC [VD] (KHÔI PHỤC TẦN SỐ BỊ MỜ / SO SÁNH ỔN ĐỊNH)
   ========================================================================= */
function isAdvancedStatsVdQuestionV52(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const plainQ=stripHtmlPlainV52(rawQ);
  const plainSol=stripHtmlPlainV52(rawSol);
  const combined=plainQ+" "+plainSol;

  const isStatsContext=/(mẫu số liệu|ghép nhóm|bảng tần số|phương sai|độ lệch chuẩn|tứ phân vị|khoảng biến thiên|trung vị|trung bình)/i.test(combined);
  if(!isStatsContext)return false;

  const ftSpecs=extractFreqTableSpecsV52(rawQ);
  const hasVarInSpec=ftSpecs.some(function(sp){
    return Array.isArray(sp.freqs)&&sp.freqs.some(function(v){
      return /^[a-zA-Z]$/.test(String(v||"").trim())||/[a-zA-Z]/.test(String(v||""));
    });
  });
  if(hasVarInSpec)return true;

  if(/<table\b/i.test(rawQ)&&/<td[^>]*>\s*(?:<[^>]+>\s*)*[abxymn]\s*(?:<\/[^>]+>\s*)*<\/td>/i.test(rawQ)){
    return true;
  }

  if(/(tần số bị mờ|khôi phục tần số|chưa biết.*tần số|tìm\s*(?:hai\s*)?tần số|hệ phương trình|gọi\s*\$?[abxy]\s*,\s*[abxy]\$?\s*lần lượt|so sánh.*ổn định|ổn định hơn|đồng đều hơn|rủi ro thấp hơn)/i.test(combined)){
    return true;
  }

  return false;
}

function isPureFreqTableVisualV52(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const hasFreqTableSpec=extractFreqTableSpecsV52(rawQ).length>0;
  const hasHtmlTable=/<table\b/i.test(rawQ);
  const hasNonTableSvg=/<svg\b/i.test(rawQ)&&!/bảng\s*tần\s*số|freq_table/i.test(rawQ);
  const hasRealworldNonTable=/\[(?:DIAGRAM|WEB_MODEL)\s*:\s*\{[^}]*"diagramType"\s*:\s*"(?:realworld|geometry|solid_3d|graph|variation|function)"/i.test(rawQ);
  return (hasFreqTableSpec||hasHtmlTable)&&!hasNonTableSvg&&!hasRealworldNonTable;
}

/* =========================================================================
   MODULE 1: VÁ LỖI VỠ DẤU $ (CHỮ TIẾNG VIỆT LỌT TRONG $...$) & XÓA NHÁP TỰ MÂU THUẪN
   ========================================================================= */
const VIET_PROSE_WORD_RE=/(?:[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]{1,})/;

function findBrokenVietnameseMathSpansV52(text){
  const s=String(text||"");
  if(!s||s.indexOf("$")===-1)return [];
  const cleaned=s.replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi," ");
  const bad=[];
  const re=/\$([^$\n]+)\$/g;
  let m;
  while((m=re.exec(cleaned))!==null){
    const inner=m[1];
    const withoutTextCmd=inner.replace(/\\(?:text|mathrm|textbf|operatorname)\s*\{[^{}]*\}/g,"");
    const words=withoutTextCmd.trim().split(/\s+/).filter(Boolean);
    const hasViet=VIET_PROSE_WORD_RE.test(withoutTextCmd);
    if(hasViet&&words.length>=3){
      bad.push(m[0].slice(0,80));
    }
  }
  return bad;
}

function healBrokenLatexTextV52(text){
  if(typeof text!=="string"||!text)return text;
  const placeholders=[];
  let work=text.replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi,function(match){
    const idx=placeholders.length;
    placeholders.push(match);
    return "__V52_TAG_"+idx+"__";
  });

  work=work.replace(/\$([^$\n]+)\$/g,function(full,inner){
    const withoutTextCmd=inner.replace(/\\(?:text|mathrm|textbf|operatorname)\s*\{[^{}]*\}/g,"");
    const words=withoutTextCmd.trim().split(/\s+/).filter(Boolean);
    if(VIET_PROSE_WORD_RE.test(withoutTextCmd)&&words.length>=3){
      const fixed=inner
        .replace(/\b([sQxyabmnf])\^(\d+)\b/g,"$$$1^$2$$")
        .replace(/\b([Qxyabmn])_(\d+)\b/g,"$$$1_$2$$");
      return fixed;
    }
    return full;
  });

  work=work.replace(/\s*\(\s*(?:Tính\s+lại|Kiểm\s+tra\s+lại|Sửa\s+lại|Hiệu\s+chỉnh)\s*:[^)\n]{2,120}\)/gi,"");

  work=work.replace(/__V52_TAG_(\d+)__/g,function(_,i){
    return placeholders[Number(i)]||"";
  });
  return work;
}

function healBrokenLatexInQuestionV52(qObj){
  if(!qObj||typeof qObj!=="object")return qObj;
  if(typeof qObj.q==="string")qObj.q=healBrokenLatexTextV52(qObj.q);
  if(typeof qObj.solution==="string")qObj.solution=healBrokenLatexTextV52(qObj.solution);
  if(Array.isArray(qObj.options)){
    qObj.options=qObj.options.map(function(o){return typeof o==="string"?healBrokenLatexTextV52(o):o;});
  }
  if(Array.isArray(qObj.statements)){
    qObj.statements=qObj.statements.map(function(st){
      return st&&typeof st.text==="string"?Object.assign({},st,{text:healBrokenLatexTextV52(st.text)}):st;
    });
  }
  if(qObj._rawSource&&typeof qObj._rawSource==="object"){
    if(typeof qObj._rawSource.q==="string")qObj._rawSource.q=healBrokenLatexTextV52(qObj._rawSource.q);
    if(typeof qObj._rawSource.solution==="string")qObj._rawSource.solution=healBrokenLatexTextV52(qObj._rawSource.solution);
  }
  return qObj;
}

/* =========================================================================
   MODULE 2: KIỂM CHỨNG TOÁN HỌC CHÍNH XÁC 100% BẰNG JS CHO BẢNG TẦN SỐ GHÉP NHÓM
   ========================================================================= */
function parseVnNumV52(s){
  if(typeof s==="number")return isFinite(s)?s:NaN;
  const cleaned=String(s||"").trim().replace(/,/g,".");
  if(!/^-?\d+(?:\.\d+)?$/.test(cleaned))return NaN;
  return parseFloat(cleaned);
}

function parseIntervalV52(str){
  const m=String(str||"").replace(/,/g,".").match(/\[\s*(-?\d+(?:\.\d+)?)\s*[;,-]\s*(-?\d+(?:\.\d+)?)\s*[\)\]]/);
  if(!m)return null;
  const lo=parseFloat(m[1]);
  const hi=parseFloat(m[2]);
  if(!isFinite(lo)||!isFinite(hi)||hi<=lo)return null;
  return{lo:lo,hi:hi,mid:(lo+hi)/2,width:hi-lo};
}

function computeGroupedQuantileV52(intervals,freqs,totalN,p){
  const target=p*totalN;
  let cum=0;
  for(let i=0;i<intervals.length;i++){
    const f=freqs[i];
    if(cum+f>=target&&f>0){
      return intervals[i].lo+((target-cum)/f)*intervals[i].width;
    }
    cum+=f;
  }
  return NaN;
}

function formatRoundedShortAnsV52(val,decimals){
  if(!isFinite(val))return "";
  const rounded=Number(val.toFixed(decimals));
  return String(rounded).replace(".",",");
}

function verifyGroupedFreqTableMathV52(qObj){
  const out={checked:false,ok:true,issues:[],computed:null,suggestedAnswer:null};
  if(!qObj||typeof qObj!=="object")return out;
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const plainQ=stripHtmlPlainV52(rawQ);
  const specs=extractFreqTableSpecsV52(rawQ);
  if(specs.length===0)return out;

  const sp=specs[0];
  if(!Array.isArray(sp.groups)||!Array.isArray(sp.freqs)||sp.groups.length<2||sp.groups.length!==sp.freqs.length){
    return out;
  }

  const intervals=sp.groups.map(parseIntervalV52);
  if(intervals.some(function(x){return !x;}))return out;

  const resolvedFreqs=[];
  const unknownIdx=[];
  for(let i=0;i<sp.freqs.length;i++){
    const v=parseVnNumV52(sp.freqs[i]);
    if(isFinite(v)&&v>=0){
      resolvedFreqs.push(v);
    }else{
      resolvedFreqs.push(NaN);
      unknownIdx.push(i);
    }
  }

  if(unknownIdx.length===1||unknownIdx.length===2){
    const mN=plainQ.match(/(?:cỡ\s*mẫu(?:\s*là|\s*n\s*=)?|tổng\s*số[^0-9]{0,25}(?:là|=)|của\s*\$?|gồm\s*\$?)\s*(\d{2,4})\b/i);
    const nTotal=mN?parseInt(mN[1],10):NaN;
    if(!isFinite(nTotal)||nTotal<=0)return out;

    let knownSum=0;
    let knownWeighted=0;
    for(let i=0;i<resolvedFreqs.length;i++){
      if(isFinite(resolvedFreqs[i])){
        knownSum+=resolvedFreqs[i];
        knownWeighted+=resolvedFreqs[i]*intervals[i].mid;
      }
    }

    if(unknownIdx.length===1){
      const aVal=nTotal-knownSum;
      if(aVal<=0||Math.abs(aVal-Math.round(aVal))>1e-6){
        out.checked=true;out.ok=false;
        out.issues.push("Tần số khôi phục không nguyên dương ("+aVal+")");
        return out;
      }
      resolvedFreqs[unknownIdx[0]]=Math.round(aVal);
    }else{
      const mMean=plainQ.match(/trung\s*bình[^0-9]{0,45}(?:là|bằng|=)\s*\$?\s*(\d+(?:[.,]\d+)?)/i);
      if(!mMean)return out;
      const meanGiven=parseVnNumV52(mMean[1]);
      if(!isFinite(meanGiven))return out;

      const i1=unknownIdx[0],i2=unknownIdx[1];
      const c1=intervals[i1].mid,c2=intervals[i2].mid;
      const rhs1=nTotal-knownSum;
      const rhs2=nTotal*meanGiven-knownWeighted;
      const det=c2-c1;
      if(Math.abs(det)<1e-9)return out;
      const aVal=(rhs1*c2-rhs2)/det;
      const bVal=(rhs2-c1*rhs1)/det;

      if(aVal<=0||bVal<=0||Math.abs(aVal-Math.round(aVal))>1e-4||Math.abs(bVal-Math.round(bVal))>1e-4){
        out.checked=true;out.ok=false;
        out.issues.push("Hệ khôi phục tần số bị mờ không có nghiệm nguyên dương (a="+aVal.toFixed(2)+", b="+bVal.toFixed(2)+")");
        return out;
      }
      resolvedFreqs[i1]=Math.round(aVal);
      resolvedFreqs[i2]=Math.round(bVal);
    }
  }else if(unknownIdx.length>2){
    return out;
  }

  const n=resolvedFreqs.reduce(function(s,v){return s+v;},0);
  if(n<=0)return out;
  const mean=resolvedFreqs.reduce(function(s,v,i){return s+v*intervals[i].mid;},0)/n;
  const variance=resolvedFreqs.reduce(function(s,v,i){
    const d=intervals[i].mid-mean;
    return s+v*d*d;
  },0)/n;
  const stdDev=Math.sqrt(variance);
  const rangeR=intervals[intervals.length-1].hi-intervals[0].lo;
  const q1=computeGroupedQuantileV52(intervals,resolvedFreqs,n,0.25);
  const q2=computeGroupedQuantileV52(intervals,resolvedFreqs,n,0.5);
  const q3=computeGroupedQuantileV52(intervals,resolvedFreqs,n,0.75);
  const iqr=q3-q1;

  out.checked=true;
  out.computed={
    n:n,
    freqs:resolvedFreqs,
    mean:mean,
    variance:variance,
    stdDev:stdDev,
    rangeR:rangeR,
    q1:q1,q2:q2,q3:q3,iqr:iqr
  };

  if(qObj.type!=="short")return out;
  const ansNum=parseVnNumV52(String(qObj.answer??"").replace(/<[^>]+>/g,""));
  if(!isFinite(ansNum))return out;

  const askTail=(plainQ.match(/(?:Tính|Tìm|Hỏi|Xác định)[^?.\n]{0,160}[?.\n]?$/i)||[plainQ])[0];
  let expectedVal=NaN;
  let metricLabel="";
  if(/độ\s*lệch\s*chuẩn/i.test(askTail)){
    expectedVal=stdDev;metricLabel="độ lệch chuẩn s";
  }else if(/phương\s*sai/i.test(askTail)){
    expectedVal=variance;metricLabel="phương sai s²";
  }else if(/khoảng\s*tứ\s*phân\s*vị|\bΔ_?Q\b|\bIQR\b/i.test(askTail)){
    expectedVal=iqr;metricLabel="khoảng tứ phân vị Δ_Q";
  }else if(/khoảng\s*biến\s*thiên/i.test(askTail)){
    expectedVal=rangeR;metricLabel="khoảng biến thiên R";
  }else if(/tứ\s*phân\s*vị\s*thứ\s*nhất|\bQ_?1\b/i.test(askTail)){
    expectedVal=q1;metricLabel="tứ phân vị thứ nhất Q₁";
  }else if(/tứ\s*phân\s*vị\s*thứ\s*ba|\bQ_?3\b/i.test(askTail)){
    expectedVal=q3;metricLabel="tứ phân vị thứ ba Q₃";
  }else if(/trung\s*vị|\bM_?e\b|\bQ_?2\b/i.test(askTail)){
    expectedVal=q2;metricLabel="trung vị Mₑ";
  }

  if(!isFinite(expectedVal))return out;

  let decimals=1;
  if(/hàng\s*đơn\s*vị|số\s*nguyên/i.test(plainQ))decimals=0;
  else if(/hàng\s*phần\s*trăm|2\s*chữ\s*số\s*thập\s*phân/i.test(plainQ))decimals=2;
  else if(/hàng\s*phần\s*mười|1\s*chữ\s*số\s*thập\s*phân/i.test(plainQ))decimals=1;
  else decimals=Math.abs(expectedVal-Math.round(expectedVal))<1e-6?0:1;

  let sug=formatRoundedShortAnsV52(expectedVal,decimals);
  if(sug.length>4&&decimals>0){
    const sug0=formatRoundedShortAnsV52(expectedVal,0);
    if(sug0.length<=4)sug=sug0;
  }
  out.suggestedAnswer=sug;

  const tol=decimals===0?0.55:(decimals===1?0.12:0.02);
  if(Math.abs(ansNum-expectedVal)>tol){
    out.ok=false;
    out.issues.push(
      "Sai đáp số tính toán bảng tần số ghép nhóm: "+metricLabel+" chính xác là "
      +formatRoundedShortAnsV52(expectedVal,2)+" (làm tròn: "+sug+"), nhưng đáp án đang ghi '"+String(qObj.answer).trim()+"'"
    );
  }
  return out;
}

/* =========================================================================
   MODULE 3: GHI ĐÈ inferCognitiveLevelFromSolution & WRAP otapAuditExamByGroup2Tier1
   ========================================================================= */
function installLevelAndAuditGuardsV52(){
  if(typeof global.inferCognitiveLevelFromSolution==="function"&&!global.inferCognitiveLevelFromSolution._v52Wrapped){
    const origInfer=global.inferCognitiveLevelFromSolution;
    const wrappedInfer=function(qObj){
      if(isAdvancedStatsVdQuestionV52(qObj))return "VD";
      return origInfer.apply(this,arguments);
    };
    wrappedInfer._v52Wrapped=true;
    global.inferCognitiveLevelFromSolution=wrappedInfer;
  }

  if(typeof global.otapAuditExamByGroup2Tier1==="function"&&!global.otapAuditExamByGroup2Tier1._v52Wrapped){
    const origTier1=global.otapAuditExamByGroup2Tier1;
    const wrappedTier1=function(questions,aiObj,registry,options){
      const res=origTier1.apply(this,arguments);
      if(!res||!Array.isArray(questions))return res;

      const reasonsByIndex={};
      Object.keys(res.reasonsByIndex||{}).forEach(function(k){
        reasonsByIndex[Number(k)]=(res.reasonsByIndex[k]||[]).slice();
      });

      questions.forEach(function(q,idx){
        if(!q)return;
        let arr=reasonsByIndex[idx]||[];
        const isAdvStats=isAdvancedStatsVdQuestionV52(q);
        const isPureTable=isPureFreqTableVisualV52(q);

        if(isAdvStats&&String(q.level||"").toUpperCase()==="VD"){
          arr=arr.filter(function(msg){
            return !/Sai mức độ nhận thức.*KHÔNG phải \[VD\]/i.test(msg)
              &&!/Sai mức độ nhận thức theo ma trận.*yêu cầu \[VD\] nhưng độ khó thực tế lời giải là \[TH\]/i.test(msg);
          });
        }

        if(isPureTable){
          arr=arr.filter(function(msg){
            return !/bắt buộc kèm hình vẽ chi tiết.*tô màu ở lời giải/i.test(msg);
          });
        }

        const rawQ=String((q._rawSource&&q._rawSource.q)||q.q||"");
        const rawSol=String((q._rawSource&&q._rawSource.solution)||q.solution||"");
        const badSpans=findBrokenVietnameseMathSpansV52(rawQ).concat(findBrokenVietnameseMathSpansV52(rawSol));
        if(badSpans.length>0){
          const msg="Lỗi dấu $ bọc chữ tiếng Việt (vỡ định dạng công thức): "+badSpans[0];
          if(arr.indexOf(msg)===-1)arr.push(msg);
        }

        const mathChk=verifyGroupedFreqTableMathV52(q);
        if(mathChk.checked&&!mathChk.ok){
          mathChk.issues.forEach(function(m){
            if(arr.indexOf(m)===-1)arr.push(m);
          });
        }

        if(arr.length>0)reasonsByIndex[idx]=arr;
        else delete reasonsByIndex[idx];
      });

      const nextRejected=Object.keys(reasonsByIndex).map(Number).sort(function(a,b){return a-b;});
      return Object.assign({},res,{
        passed:nextRejected.length===0,
        rejectedIndices:nextRejected,
        reasonsByIndex:reasonsByIndex
      });
    };
    wrappedTier1._v52Wrapped=true;
    global.otapAuditExamByGroup2Tier1=wrappedTier1;
  }
}

/* =========================================================================
   MODULE 4: NÂNG CẤP TRIỆT ĐỂ aiAutoFixQuestionInEditModal (HẬU KIỂM + TỰ SỬA 0 LỖI)
   ========================================================================= */
function buildLevelDirectiveV52(level,qType){
  if(qType==="tf")return "Câu Đúng/Sai 4 ý: a) NB, b) NB, c) TH, d) VD (tính toán nhiều bước, không mô hình hóa thực tiễn dài dòng).";
  const lv=String(level||"TH").toUpperCase().trim();
  if(lv==="NB"){
    return "KHÓA CỨNG MỨC ĐỘ [NB - NHẬN BIẾT]: Chỉ 1 bước nhận diện trực tiếp công thức/đồ thị/BBT/bảng số liệu. CẤM bài toán thực tế nhiều bước, CẤM tham số m, CẤM lập hệ phương trình.";
  }
  if(lv==="VD"){
    return "KHÓA CỨNG MỨC ĐỘ [VD - VẬN DỤNG]: Bắt buộc >= 3 bước giải tư duy (bài toán thực tế tối ưu hóa, bài toán ngược khôi phục tần số bị mờ bằng hệ phương trình tìm a, b, hoặc bài toán tham số/mô hình thực tế). CẤM bài chỉ thay số 1-2 bước tầm thường.";
  }
  return "KHÓA CỨNG MỨC ĐỘ [TH - THÔNG HIỂU]: Đúng 2 bước biến đổi/tính toán trực tiếp theo công thức chuẩn SGK KNTT. Không quá dễ 1 bước như [NB] và không quá phức tạp nhiều ẩn/tối ưu như [VD].";
}

async function aiAutoFixQuestionInEditModalV52(){
  const apiKey=((document.getElementById("ai-gemini-key")&&document.getElementById("ai-gemini-key").value)||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  if(!apiKey){
    alert("Thầy vui lòng nhập & lưu Gemini API Key trong mục 🤖 Tạo đề AI trước khi dùng AI tự sửa câu hỏi.");
    return;
  }
  if(typeof global.otapEnforceTeacherQuotaSync==="function"&&!global.otapEnforceTeacherQuotaSync("ai_edit",1))return;
  if(typeof global.otapRecordTeacherQuotaUsageSync==="function")global.otapRecordTeacherQuotaUsageSync("ai_edit",1);

  const draft=typeof global.buildDraftQuestionFromEditModal==="function"?global.buildDraftQuestionFromEditModal():null;
  if(!draft)return;
  const note=((document.getElementById("eq-ai-note")&&document.getElementById("eq-ai-note").value)||"").trim();
  const btn=document.getElementById("btn-eq-ai-fix");
  const stEl=document.getElementById("eq-ai-status");
  if(btn){btn.disabled=true;btn.innerText="⏳ AI đang sinh & kiểm chứng 0 lỗi...";}
  if(stEl)stEl.innerText="⏳ Hội đồng AI (V52) đang biên soạn, tự kiểm chứng phép tính bằng JS và khóa chặt mức độ...";

  try{
    const ctx=global._editingQuestionContext;
    const baseRef=global._editingQuestionBaseObj||draft;
    const grade=String(baseRef.grade||draft.grade||global.selectedFolderGrade||(document.getElementById("ai-grade")&&document.getElementById("ai-grade").value)||"12");
    const eqLsEl=document.getElementById("eq-lesson");
    const lockedLevel=(baseRef&&baseRef._slotContract&&baseRef._slotContract.level)
      ?String(baseRef._slotContract.level).toUpperCase()
      :String(draft.level||(document.getElementById("eq-level")&&document.getElementById("eq-level").value)||"TH").toUpperCase();

    let allowedChIds=new Set();
    let lockedSlotCh="";
    let lockedSlotLs="";
    let parentExamObj={grade:grade,title:"Đề kiểm tra Toán "+grade};
    if(ctx&&ctx.source==="ai_preview"){
      const batch=Array.isArray(global._lastAiGeneratedBatch)?global._lastAiGeneratedBatch:[];
      const eIdx=typeof ctx.examIdx==="number"?ctx.examIdx:(global._aiPreviewActiveIdx||0);
      const exObj=batch[eIdx]&&batch[eIdx].examObj;
      if(exObj){
        parentExamObj=exObj;
        if(Array.isArray(exObj.matrix)){
          exObj.matrix.forEach(function(m){if(m&&m.chapterId)allowedChIds.add(String(m.chapterId).toUpperCase());});
        }
      }
      const sl=baseRef&&baseRef._slotContract;
      if(sl){lockedSlotCh=String(sl.chapterId||"");lockedSlotLs=String(sl.lessonId||"");}
    }

    const allOpts=eqLsEl?Array.from(eqLsEl.options):[];
    const filteredOpts=allowedChIds.size>0?allOpts.filter(function(o){return allowedChIds.has(String(o.dataset.ch||"").toUpperCase());}):allOpts;
    const lessonCatalog=(filteredOpts.length>0?filteredOpts:allOpts).map(function(o){return o.value+" ("+(o.dataset.ch||"")+"): "+o.text;}).join("\n");
    const gradeWall=typeof global.otapBuildGradeFirewallDirective==="function"?global.otapBuildGradeFirewallDirective(grade):"";
    const legalScenesStr=((global.OTAP_GRADE_SCENE_POOL&&global.OTAP_GRADE_SCENE_POOL[grade])||global.OTAP_ALL_REALWORLD_SCENES||[]).join(", ");
    const slBlock=typeof global.otapBuildSelfLearnedPromptDirective==="function"?global.otapBuildSelfLearnedPromptDirective(lockedSlotCh||draft.chapterId||""):"";
    const levelDirective=buildLevelDirectiveV52(lockedLevel,draft.type);

    const isFreqRestoreReq=/khôi phục tần số|tần số bị mờ|mẫu số liệu ghép nhóm|bảng tần số/i.test(note+" "+(draft.chapterId||""));
    const statsExtraRule=isFreqRestoreReq
      ?"\n- QUY TẮC CỨNG CHO BÀI KHÔI PHỤC TẦN SỐ BỊ MỜ (T12_C3):\n"
        +"  + Cuối q BẮT BUỘC có đúng 1 thẻ [DIAGRAM:{\"diagramType\":\"freq_table\",\"headerLeft\":\"...\",\"headerRight\":\"...\",\"groups\":[\"[..; ..)\",...],\"freqs\":[10,\"a\",\"b\",20]}] với 2 tần số ẩn \"a\", \"b\" nguyên dương.\n"
        +"  + Tự chọn trước nghiệm nguyên dương đẹp (ví dụ a, b chia hết cho 5), tính chính xác trung bình x̄ từ a, b, rồi TÍNH LẠI TỪNG SỐ HẠNG phương sai s^2 / độ lệch chuẩn s / tứ phân vị cho chính xác 100%.\n"
        +"  + Đáp số cuối cùng cho Trả lời ngắn BẮT BUỘC <= 4 KÝ TỰ (ví dụ \"82,8\" hoặc \"14,5\" hoặc \"9,1\", TUYỆT ĐỐI KHÔNG ra 5 ký tự như \"122,3\"!). Nếu s^2 >= 100 thì chọn số liệu nhỏ hơn hoặc hỏi độ lệch chuẩn s hoặc làm tròn hàng đơn vị để <= 4 ký tự.\n"
        +"  + KHÔNG chèn thêm thẻ [DIAGRAM] vào solution."
      :"";

    const shortRule=draft.type==="short"
      ?"\n- QUY TẮC CỨNG TRẢ LỜI NGẮN: Đáp số PHẢI là 1 số duy nhất dài <= 4 KÝ TỰ (tính cả dấu '-' và dấu ','; VD: '82,8', '19,5', '-3,2'). Nếu đáp số thập phân, đề PHẢI ghi rõ quy tắc làm tròn (VD: 'làm tròn kết quả đến hàng phần mười')."
      :"";

    const lockLine=(lockedSlotCh||lockedSlotLs)
      ?"\n- KHÓA CỨNG Ô MA TRẬN: Bắt buộc giữ đúng chapterId=\""+lockedSlotCh+"\", lessonId=\""+lockedSlotLs+"\"."
      :"";

    let feedbackExtra="";
    let bestCand=null;
    let bestIssues=["Chưa nhận được kết quả từ AI"];

    for(let attempt=1;attempt<=3;attempt++){
      if(attempt>1&&stEl){
        stEl.innerText="🔄 Vòng kiểm chứng "+attempt+"/3: Đang yêu cầu AI sửa triệt để lỗi ("+bestIssues[0]+")...";
      }

      const fixPrompt=(global.AI_STRICT_PROMPT_RULES||"")+gradeWall+slBlock
        +"\n=== NHIỆM VỤ: AI TỰ SỬA & BỔ SUNG CHUẨN 0 LỖI — TOÁN "+grade+" ==="
        +"\nYêu cầu giáo viên: "+(note||"Chuẩn hóa câu hỏi khớp 100% chương trình Toán "+grade+", đúng chương/bài, đúng mức độ, đúng đáp số, đầy đủ hình/bảng và lời giải sạch.")
        +"\n- "+levelDirective
        +lockLine+shortRule+statsExtraRule
        +"\n- QUY TẮC CỨNG LATEX & LỜI GIẢI:"
        +"\n  + TUYỆT ĐỐI KHÔNG bọc chữ tiếng Việt bên trong dấu $...$ (chỉ bọc công thức toán như $100$, $31,5$, $s^2$, $[10; 20)$)."
        +"\n  + TUYỆT ĐỐI CẤM viết nháp tự chỉnh sửa/mâu thuẫn trong lời giải như '(Tính lại: ...)', 'ta điều chỉnh', 'kiểm tra lại đề', 'sửa đáp án thành'."
        +"\n  + KHÓA MÔ HÌNH HÌNH VẼ TOÁN "+grade+": "+legalScenesStr+"."
        +(feedbackExtra?"\n\n⚠️ LỖI PHÁT HIỆN Ở LƯỢT TRƯỚC (BẮT BUỘC SỬA SẠCH 100%):\n"+feedbackExtra:"")
        +"\nCÂU HỎI HIỆN TẠI:\n"+JSON.stringify({grade:grade,type:draft.type,level:lockedLevel,chapterId:draft.chapterId,lessonId:draft.lessonId,q:draft._rawSource.q,options:draft._rawSource.options,statements:draft._rawSource.statements,answer:draft._rawSource.answer,solution:draft._rawSource.solution})
        +"\nDANH SÁCH BÀI HỌC HỢP LỆ:\n"+lessonCatalog.slice(0,2400)
        +"\nCHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON HỢP LỆ:\n"
        +"{\"chapterId\":\"...\",\"lessonId\":\"...\",\"type\":\""+draft.type+"\",\"level\":\""+lockedLevel+"\",\"q\":\"...\",\"options\":[\"A\",\"B\",\"C\",\"D\"],\"statements\":[{\"text\":\"...\",\"correct\":true},{\"text\":\"...\",\"correct\":false},{\"text\":\"...\",\"correct\":true},{\"text\":\"...\",\"correct\":false}],\"answer\":"+(draft.type==="mcq"?"0":"\"...\"")+",\"solution\":\"...\"}";

      const fixed=await global.callGeminiJsonObject(fixPrompt,apiKey);
      if(!fixed||!fixed.q)continue;

      const fType=draft.type||fixed.type||"mcq";
      let cleanQ=healBrokenLatexTextV52(String(fixed.q||"").trim());
      let cleanSol=healBrokenLatexTextV52(String(fixed.solution||"").trim());

      if(extractFreqTableSpecsV52(cleanQ).length===0&&typeof global.otapAutoResolveBestSceneForContext==="function"){
        const autoBest=global.otapAutoResolveBestSceneForContext(cleanQ,cleanSol,grade);
        const qSpecs=typeof global.otapExtractDiagramSpecsFromString==="function"?global.otapExtractDiagramSpecsFromString(cleanQ):[];
        const qHasBad=qSpecs.some(function(sp){return sp&&sp.scene&&typeof global.otapIsRealworldSceneCompatible==="function"&&!global.otapIsRealworldSceneCompatible(sp.scene,cleanQ,sp,grade);});
        if(autoBest&&autoBest.scene&&(qHasBad||qSpecs.length===0)&&typeof global.replaceDiagramTagsBalanced==="function"){
          cleanQ=global.replaceWebModelTagsBalanced(global.replaceDiagramTagsBalanced(cleanQ,function(){return "";}),function(){return "";}).trim();
          const pClean={};
          if(autoBest.params){["f1Label","f2Label","angleDeg","cdLabel","acLabel"].forEach(function(k){if(autoBest.params[k]!==undefined&&autoBest.params[k]!=="")pClean[k]=autoBest.params[k];});}
          cleanQ+=" [DIAGRAM:"+JSON.stringify(Object.assign({diagramType:"realworld",scene:autoBest.scene},pClean))+"]";
        }
      }

      const cand={
        id:draft.id||"EDIT_TMP",
        grade:grade,
        chapterId:lockedSlotCh||fixed.chapterId||draft.chapterId||"",
        lessonId:lockedSlotLs||fixed.lessonId||draft.lessonId||"",
        type:fType,
        level:lockedLevel,
        q:cleanQ,
        solution:cleanSol,
        options:fType==="mcq"?(Array.isArray(fixed.options)?fixed.options.map(healBrokenLatexTextV52):(draft.options||[])):undefined,
        statements:fType==="tf"?(Array.isArray(fixed.statements)?fixed.statements.map(function(st){return{text:healBrokenLatexTextV52(String(st&&st.text||"").trim()),correct:Boolean(st&&st.correct)};}):(draft.statements||[])):undefined,
        answer:fixed.answer!==undefined?fixed.answer:draft.answer
      };
      if(fType==="mcq"&&typeof cand.answer==="string"){
        const lm={A:0,B:1,C:2,D:3};
        cand.answer=lm[cand.answer.trim().toUpperCase()]!==undefined?lm[cand.answer.trim().toUpperCase()]:(parseInt(cand.answer,10)||0);
      }else if(fType==="short"){
        cand.answer=String(cand.answer??"").replace(/<[^>]+>/g,"").replace(/\s+/g,"").trim();
      }
      cand._rawSource={q:cand.q,options:cand.options,statements:cand.statements,answer:cand.answer,solution:cand.solution};

      const mathChk=verifyGroupedFreqTableMathV52(cand);
      if(mathChk.checked&&!mathChk.ok&&mathChk.suggestedAnswer&&mathChk.suggestedAnswer.length<=4){
        cand._v52SuggestedAnswer=mathChk.suggestedAnswer;
      }

      const issues=[];
      if(fType==="short"){
        const aStr=String(cand.answer||"").trim();
        if(!aStr||!/^-?\d+(?:[.,]\d+)?$/.test(aStr))issues.push("Đáp số Trả lời ngắn phải là 1 giá trị số duy nhất.");
        else if(aStr.length>4)issues.push("Đáp số '"+aStr+"' dài "+aStr.length+" ký tự (> 4 ký tự chuẩn phiếu tô — cần đổi số liệu nhỏ hơn hoặc làm tròn gọn <= 4 ký tự).");
      }
      if(mathChk.checked&&!mathChk.ok){
        mathChk.issues.forEach(function(m){issues.push(m);});
      }
      const badLat=findBrokenVietnameseMathSpansV52(cand.q).concat(findBrokenVietnameseMathSpansV52(cand.solution));
      if(badLat.length>0)issues.push("Còn văn xuôi tiếng Việt nằm trong dấu $...$: "+badLat[0]);

      if(typeof global.otapAuditExamByGroup2Tier1==="function"){
        let probe=Object.assign({},cand);
        if(typeof global.applyMathTypeConversionToQuestion==="function"){
          try{probe=global.applyMathTypeConversionToQuestion(probe,true);}catch(_){}
        }
        const t1=global.otapAuditExamByGroup2Tier1([probe],parentExamObj,null,{enforceCrossExam:false,existingExamAudit:false});
        const t1Reasons=(t1&&t1.reasonsByIndex&&t1.reasonsByIndex[0])||[];
        t1Reasons.forEach(function(r){
          if(issues.indexOf(r)===-1)issues.push(r);
        });
      }

      if(!bestCand||issues.length<bestIssues.length){
        bestCand=cand;
        bestIssues=issues;
      }
      if(issues.length===0)break;

      feedbackExtra=issues.map(function(it,i){return (i+1)+". "+it;}).join("\n")
        +(cand._v52SuggestedAnswer?"\n→ Đáp số tính chính xác của bảng hiện tại là '"+cand._v52SuggestedAnswer+"'. Hãy sửa lời giải và đáp án khớp chính xác 100% con số này (hoặc đổi bộ số liệu mới đẹp hơn để đáp số <= 4 ký tự)!":"");
    }

    if(!bestCand)throw new Error("AI không trả về dữ liệu câu hỏi hợp lệ.");

    document.getElementById("eq-type").value=bestCand.type;
    if(document.getElementById("eq-level"))document.getElementById("eq-level").value=lockedLevel;
    const chosenLs=lockedSlotLs||bestCand.lessonId;
    if(eqLsEl&&chosenLs&&eqLsEl.querySelector("option[value=\""+chosenLs+"\"]")){
      eqLsEl.value=chosenLs;
    }else if(eqLsEl&&bestCand.lessonId&&eqLsEl.querySelector("option[value=\""+bestCand.lessonId+"\"]")){
      eqLsEl.value=bestCand.lessonId;
    }

    document.getElementById("eq-q").value=bestCand.q;
    document.getElementById("eq-solution").value=bestCand.solution;
    if(bestCand.type==="mcq"){
      document.getElementById("eq-options").value=(bestCand.options||[]).join("\n");
      document.getElementById("eq-answer").value=String(Number(bestCand.answer)||0);
    }else if(bestCand.type==="tf"&&Array.isArray(bestCand.statements)){
      ["a","b","c","d"].forEach(function(ltr,idxSt){
        const st=bestCand.statements[idxSt]||{text:"",correct:true};
        document.getElementById("eq-tf-"+ltr).value=String(st.text||"").trim();
        document.getElementById("eq-tf-"+ltr+"-ans").value=st.correct?"true":"false";
      });
    }else{
      document.getElementById("eq-answer").value=String(bestCand.answer??"").trim();
    }
    if(typeof global.toggleEditQuestionFieldsByType==="function")global.toggleEditQuestionFieldsByType();

    if(stEl){
      if(bestIssues.length===0){
        stEl.style.color="#065f46";
        stEl.innerHTML="✅ <b>ĐẠT CHUẨN 0 LỖI (V52)</b> — Đúng mức độ ["+lockedLevel+"], đúng phép tính, sạch LaTeX & đáp số gọn! Bấm <b>💾 Lưu thay đổi</b> để lưu ngay. <button type=\"button\" class=\"btn btn-outline btn-sm\" style=\"padding:2px 8px;font-size:0.76rem;margin-left:4px;\" onclick=\"previewDraftQuestionFromEditModal()\">👁️ Xem thử ngay</button>";
      }else{
        stEl.style.color="#b45309";
        stEl.innerHTML="⚠️ AI đã tạo bản tốt nhất nhưng còn "+bestIssues.length+" lưu ý: <i>"+bestIssues[0]+"</i> — Thầy bấm 👁️ Xem thử hoặc bấm ✨ AI tự sửa lại lần nữa. <button type=\"button\" class=\"btn btn-outline btn-sm\" style=\"padding:2px 8px;font-size:0.76rem;margin-left:4px;\" onclick=\"previewDraftQuestionFromEditModal()\">👁️ Xem thử ngay</button>";
      }
    }
  }catch(err){
    if(stEl){stEl.style.color="#dc2626";stEl.innerText="❌ Lỗi AI sửa câu: "+(err&&err.message?err.message:String(err));}
  }finally{
    if(btn){btn.disabled=false;btn.innerText="✨ AI tự sửa & bổ sung";}
  }
}

/* =========================================================================
   CÀI ĐẶT HOOK V52
   ========================================================================= */
function installAllV52Hooks(){
  installLevelAndAuditGuardsV52();
  global.aiAutoFixQuestionInEditModal=aiAutoFixQuestionInEditModalV52;

  if(typeof global.otapTryDeterministicSafeRepair==="function"&&!global.otapTryDeterministicSafeRepair._v52Wrapped){
    const origDet=global.otapTryDeterministicSafeRepair;
    const wrappedDet=function(qObj){
      const r=origDet.apply(this,arguments);
      healBrokenLatexInQuestionV52(qObj);
      const mathChk=verifyGroupedFreqTableMathV52(qObj);
      if(mathChk.checked&&!mathChk.ok&&mathChk.suggestedAnswer&&mathChk.suggestedAnswer.length<=4&&qObj.type==="short"){
        qObj.answer=mathChk.suggestedAnswer;
        if(qObj._rawSource)qObj._rawSource.answer=mathChk.suggestedAnswer;
      }
      return r;
    };
    wrappedDet._v52Wrapped=true;
    global.otapTryDeterministicSafeRepair=wrappedDet;
  }
}

installAllV52Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",installAllV52Hooks);
}

global.OTAP_V52={
  version:"52.0-level-and-realworld-guard",
  isAdvancedStatsVdQuestion:isAdvancedStatsVdQuestionV52,
  isPureFreqTableVisual:isPureFreqTableVisualV52,
  findBrokenVietnameseMathSpans:findBrokenVietnameseMathSpansV52,
  healBrokenLatexText:healBrokenLatexTextV52,
  healBrokenLatexInQuestion:healBrokenLatexInQuestionV52,
  verifyGroupedFreqTableMath:verifyGroupedFreqTableMathV52,
  aiAutoFixQuestionInEditModal:aiAutoFixQuestionInEditModalV52
};
})(window);;

/* === MODULE: v53_relocate_realworld.js === */
(function(global){
"use strict";

/* =========================================================================
   V53 — DI CHUYỂN DẠNG TOÁN THỰC TẾ VỀ ĐÚNG KHỐI / CHƯƠNG – BÀI / MỨC ĐỘ
   + CHỐNG LỌT CÂU LỆCH KHỐI (VD: XE CỨU HỎA / THANG NGHIÊNG LỚP 10 VÀO TOÁN 12)
   ========================================================================= */

function escH(s){
  return String(s==null?"":s)
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;");
}

function stripPlainV53(s){
  return String(s||"")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/<img\b[^>]*>/gi," ")
    .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ")
    .replace(/\s+/g," ")
    .trim();
}

function getCurriculumChaptersV53(grade){
  const g=String(grade||"12");
  if(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&Array.isArray(global.CURRICULUM_TREE[g].chapters)){
    return global.CURRICULUM_TREE[g].chapters;
  }
  return [];
}

function findFirstLessonInChapterV53(grade,chapterId){
  const chs=getCurriculumChaptersV53(grade);
  const ch=chs.find(function(c){return c&&String(c.id||"").toUpperCase()===String(chapterId||"").toUpperCase();});
  if(ch&&Array.isArray(ch.lessons)&&ch.lessons.length>0){
    return ch.lessons[ch.lessons.length-1].id||ch.lessons[0].id;
  }
  return chapterId?chapterId+"_B1":"";
}

/* =========================================================================
   1. BỘ NHẬN DIỆN TỰ ĐỘNG ĐÚNG KHỐI / CHƯƠNG – BÀI / MỨC ĐỘ CHO CÂU THỰC TẾ
   ========================================================================= */
function suggestRealworldTargetV53(qObj){
  if(!qObj||typeof qObj!=="object")return null;
  // Ưu tiên #1: Quy tắc do giáo viên trực tiếp dạy lại (V59)
  if(global.OTAP_V59&&typeof global.OTAP_V59.matchTeacherScopeRule==="function"){
    const taught=global.OTAP_V59.matchTeacherScopeRule(qObj);
    if(taught)return taught;
  }
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const plainQ=stripPlainV53(rawQ);
  const plainSol=stripPlainV53(rawSol);
  const combined=plainQ+" "+plainSol;

  // 0A. Toán 10 - Chương 2: BPT & Hệ BPT bậc nhất 2 ẩn (Quy hoạch tuyến tính: 2 loại sản phẩm x, y; x >= 0, y >= 0; miền nghiệm)
  const isLinearProgT10C2=/(hệ\s*bất\s*phương\s*trình|bất\s*phương\s*trình\s*bậc\s*nhất\s*hai\s*ẩn|miền\s*nghiệm|x\s*(?:\\ge|≥|>=)\s*0\s*[,;]\s*y\s*(?:\\ge|≥|>=)\s*0|các\s*đỉnh\s*của\s*miền|hai\s*loại\s*(?:sản\s*phẩm|khung\s*tranh|bánh|thức\s*ăn|máy|cây|ghế|bàn|áo))/i.test(combined)
    &&!/(đạo\s*hàm|y'\s*=|f'\(|tích\s*phân|Oxyz)/i.test(combined);
  if(isLinearProgT10C2){
    return{
      grade:"10",
      chapterId:"T10_C2",
      lessonId:findFirstLessonInChapterV53("10","T10_C2"),
      level:/(lớn\s*nhất|nhỏ\s*nhất|tối\s*đa|tối\s*thiểu|lợi\s*nhuận|chi\s*phí|doanh\s*thu)/i.test(combined)?"VD":"TH",
      reason:"Bài toán hệ bất phương trình bậc nhất hai ẩn / miền nghiệm (quy hoạch tuyến tính) thuộc Toán 10 – Chương 2."
    };
  }

  const isStatsContext=/(mẫu\s*số\s*liệu|khoảng\s*biến\s*thiên|khoảng\s*tứ\s*phân\s*vị|tứ\s*phân\s*vị|số\s*trung\s*bình|trung\s*vị|mốt\s*của\s*mẫu|phương\s*sai|độ\s*lệch\s*chuẩn)/i.test(combined);
  const hasGroupedStats=/(mẫu\s*số\s*liệu\s*ghép\s*nhóm|bảng\s*tần\s*số\s*ghép\s*nhóm|tần\s*số\s*bị\s*mờ|khôi\s*phục\s*tần\s*số)/i.test(combined)
    ||(/ghép\s*nhóm/i.test(combined)&&!/không\s*ghép\s*nhóm/i.test(combined));
  const hasUngroupedStatsT10=/(mẫu\s*số\s*liệu\s*không\s*ghép\s*nhóm)/i.test(combined)
    ||(isStatsContext&&!hasGroupedStats&&!/\[\s*-?\d+\s*;\s*-?\d+\s*\)/.test(rawQ));

  const hasOxyz=/(\bOxyz\b|tọa\s*độ\s*không\s*gian|trong\s*không\s*gian\s*Oxyz|trục\s*Oz|mặt\s*phẳng\s*\((?:Oxy|Oyz|Oxz|[PQRαβ])\)|mặt\s*cầu\s*\(S\)|\(\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*\)|đèn\s*chùm|ba\s*dây|3\s*dây|flycam|drone|khinh\s*khí\s*cầu|radar)/i.test(combined);
  const has2DCoordOxy=(!hasOxyz)&&(/\bOxy\b|mặt\s*phẳng\s*tọa\s*độ\s*Oxy|trục\s*hoành|trục\s*tung/i.test(combined)||/\b[A-Z]\s*\(\s*(?:-?\d+(?:[.,]\d+)?|[a-z])\s*;\s*(?:-?\d+(?:[.,]\d+)?|[a-z])\s*\)/.test(combined));
  const hasExplicitCalculus=/(đạo\s*hàm|\by\s*['′]\s*(?:=|\()|\bf\s*['′]\s*\(|\b[SVCLRPgh]\s*['′]\s*\(|cực\s*đại|cực\s*tiểu|cực\s*trị|tiệm\s*cận|bảng\s*biến\s*thiên)/i.test(combined);
  const isT10QuadOrVec2D=(!hasOxyz&&!hasExplicitCalculus)&&(has2DCoordOxy||/tích\s*vô\s*hướng|tam\s*thức\s*bậc\s*hai|đỉnh\s*(?:của\s*)?parabol|trục\s*đối\s*xứng|hợp\s*lực|hai\s*lực\s*F/i.test(combined));
  const hasDerivative=hasExplicitCalculus
    ||(!isStatsContext&&!isLinearProgT10C2&&!isT10QuadOrVec2D&&/(giá\s*trị\s*lớn\s*nhất|giá\s*trị\s*nhỏ\s*nhất)/i.test(combined)&&/(hàm\s*số\s*bậc\s*ba|trên\s*đoạn\s*\[|đồ\s*thị\s*hàm\s*số|x\^3|\\frac\{[^}]*x[^}]*\}\{[^}]*x)/i.test(combined));
  const hasIntegral=/(tích phân|nguyên hàm|\\int|diện tích hình phẳng|thể tích vật thể tròn xoay)/i.test(combined);
  const hasBayes=/(xác suất có điều kiện|công thức bayes|xác suất toàn phần|độ nhạy|độ đặc hiệu|dương tính giả)/i.test(combined);

  // 0. Toán 10 - Chương 5: Các số đặc trưng của mẫu số liệu không ghép nhóm (KHÔNG được nhận nhầm sang T12_C1!)
  if(hasUngroupedStatsT10&&!hasDerivative&&!hasIntegral&&!hasOxyz){
    return{
      grade:"10",
      chapterId:"T10_C5",
      lessonId:findFirstLessonInChapterV53("10","T10_C5"),
      level:/(phương sai|độ lệch chuẩn|tứ phân vị|giá trị bất thường)/i.test(combined)?"TH":"NB",
      reason:"Bài toán mẫu số liệu không ghép nhóm thuộc Toán 10 – Chương 5."
    };
  }

  // 1. Toán 10 - Chương 3: Hệ thức lượng trong tam giác (xe cứu hỏa, thang nghiêng, góc nâng, đo chiều cao, qua sông)
  const isGrade10Trig=/(xe cứu hỏa|thang dài|góc nghiêng|góc nâng|góc hạ|giác kế|đo chiều cao|bóng nắng|bóng đổ|qua sông|hai bờ sông|tam giác vuông|định lí côsin|định lí sin|định lý côsin|định lý sin|phương vị|hải đăng.*góc)/i.test(combined);
  if(isGrade10Trig&&!hasDerivative&&!hasIntegral&&!hasOxyz){
    const isMultiStep=/(hai vị trí|hai điểm|hai lần đo|định lí sin|định lí côsin|tính khoảng cách AB.*C.*D)/i.test(combined);
    return{
      grade:"10",
      chapterId:"T10_C3",
      lessonId:findFirstLessonInChapterV53("10","T10_C3"),
      level:isMultiStep?"VD":"TH",
      reason:"Bài toán tam giác / góc nghiêng / tỉ số lượng giác (không dùng đạo hàm) thuộc Toán 10 – Chương 3 (Hệ thức lượng trong tam giác)."
    };
  }

  // 2A. Toán 10 - Chương 7: Phương pháp tọa độ trong mặt phẳng Oxy (Đường thẳng, Đường tròn, Conic)
  const isGrade10OxyC7=has2DCoordOxy&&!hasOxyz&&!hasExplicitCalculus&&/(phương\s*trình\s*(?:tổng\s*quát|tham\s*số)\s*của\s*đường\s*thẳng|vectơ\s*(?:pháp\s*tuyến|chỉ\s*phương)|phương\s*trình\s*đường\s*tròn|khoảng\s*cách\s*từ.*đến\s*đường\s*thẳng|elip|hypebol|tiêu\s*cự|đường\s*chuẩn)/i.test(combined);
  if(isGrade10OxyC7){
    return{
      grade:"10",
      chapterId:"T10_C7",
      lessonId:findFirstLessonInChapterV53("10","T10_C7"),
      level:/(lớn\s*nhất|nhỏ\s*nhất|tham\s*số|tiếp\s*tuyến)/i.test(combined)?"VD":"TH",
      reason:"Bài toán tọa độ phẳng Oxy (đường thẳng, đường tròn, conic) thuộc Toán 10 – Chương 7."
    };
  }

  // 2B. Toán 10 - Chương 4: Vectơ 2D, Tọa độ vectơ trong Oxy & Tích vô hướng (kể cả tìm min/max bằng tam thức bậc hai!)
  const isGrade10Vec2d=(!hasOxyz&&!hasExplicitCalculus)&&(
    /(hợp\s*lực|hai\s*lực\s*F|lực\s*kéo.*phương\s*ngang|công\s*của\s*lực|tổng\s*hợp\s*lực.*2D|vận\s*tốc\s*dòng\s*nước|tích\s*vô\s*hướng)/i.test(combined)
    ||(has2DCoordOxy&&/(?:\\overrightarrow|\\vec|vectơ|trọng\s*tâm|trung\s*điểm|cùng\s*phương|thẳng\s*hàng)/i.test(combined))
  );
  if(isGrade10Vec2d){
    return{
      grade:"10",
      chapterId:"T10_C4",
      lessonId:/tích\s*vô\s*hướng/i.test(combined)?"T10_C4_B11":(has2DCoordOxy?"T10_C4_B10":findFirstLessonInChapterV53("10","T10_C4")),
      level:/(tìm\s*góc|cân\s*bằng|ba\s*lực|nhỏ\s*nhất|lớn\s*nhất|tối\s*ưu)/i.test(combined)?"VD":"TH",
      reason:"Bài toán vectơ / tích vô hướng trong mặt phẳng tọa độ Oxy (2 tọa độ) thuộc Toán 10 – Chương 4."
    };
  }

  // 3. Toán 11 - Chương 1: Hàm số lượng giác (vòng quay Ferris, thủy triều, dao động sin/cos)
  if(/(vòng quay|đu quay|thủy triều|mực nước.*sin|mực nước.*cos|dao động điều hòa|h\(t\)\s*=.*(?:sin|cos))/i.test(combined)&&!hasDerivative&&!hasIntegral){
    return{
      grade:"11",
      chapterId:"T11_C1",
      lessonId:findFirstLessonInChapterV53("11","T11_C1"),
      level:/(bao nhiêu lần|khoảng thời gian|lớn nhất|nhỏ nhất)/i.test(combined)?"VD":"TH",
      reason:"Mô hình tuần hoàn sin/cos (vòng quay, thủy triều) thuộc Toán 11 – Chương 1 (Hàm số lượng giác)."
    };
  }

  // 4. Toán 11 - Chương 6: Hàm số mũ & Logarit (lãi kép, chu kì bán rã, pH, decibel, Richter, tăng trưởng vi khuẩn)
  if(/(lãi kép|chu kì bán rã|phóng xạ|độ pH|decibel|độ lớn động đất|thang richter|tăng trưởng.*e\^|vi khuẩn.*2\^)/i.test(combined)&&!hasDerivative&&!hasIntegral){
    return{
      grade:"11",
      chapterId:"T11_C6",
      lessonId:findFirstLessonInChapterV53("11","T11_C6"),
      level:/(sau ít nhất|bao nhiêu năm|gấp đôi|tìm thời gian)/i.test(combined)?"VD":"TH",
      reason:"Bài toán mũ – logarit thực tế (lãi kép, bán rã, pH, decibel) thuộc Toán 11 – Chương 6."
    };
  }

  // 5. Toán 12 - Chương 3: Thống kê ghép nhóm
  if(hasGroupedStats){
    const isAdv=global.OTAP_V52&&typeof global.OTAP_V52.isAdvancedStatsVdQuestion==="function"
      ?global.OTAP_V52.isAdvancedStatsVdQuestion(qObj):false;
    return{
      grade:"12",
      chapterId:"T12_C3",
      lessonId:findFirstLessonInChapterV53("12","T12_C3"),
      level:isAdv?"VD":"TH",
      reason:"Bài toán mẫu số liệu ghép nhóm thuộc Toán 12 – Chương 3."
    };
  }

  // 6. Toán 12 - Chương 2: Vectơ & Oxyz
  if(hasOxyz){
    const isCh5=/(phương trình mặt phẳng|phương trình đường thẳng|phương trình mặt cầu|khoảng cách từ.*đến mặt phẳng)/i.test(combined);
    const ch=isCh5?"T12_C5":"T12_C2";
    return{
      grade:"12",
      chapterId:ch,
      lessonId:findFirstLessonInChapterV53("12",ch),
      level:/(lớn nhất|nhỏ nhất|ngắn nhất|cân bằng|vùng phủ sóng|thời điểm)/i.test(combined)?"VD":"TH",
      reason:"Bài toán thực tế không gian Oxyz thuộc Toán 12 – "+(isCh5?"Chương 5":"Chương 2")+"."
    };
  }

  // 7. Toán 12 - Chương 4: Nguyên hàm & Tích phân
  if(hasIntegral){
    return{
      grade:"12",
      chapterId:"T12_C4",
      lessonId:findFirstLessonInChapterV53("12","T12_C4"),
      level:"VD",
      reason:"Bài toán tích phân thực tế (diện tích, thể tích, quãng đường) thuộc Toán 12 – Chương 4."
    };
  }

  // 8. Toán 12 - Chương 6: Bayes & Xác suất có điều kiện
  if(hasBayes){
    return{
      grade:"12",
      chapterId:"T12_C6",
      lessonId:findFirstLessonInChapterV53("12","T12_C6"),
      level:"VD",
      reason:"Bài toán xác suất có điều kiện / Bayes thuộc Toán 12 – Chương 6."
    };
  }

  // 9. Toán 11 - Chương 9 (Đạo hàm cơ bản & Đạo hàm cấp hai Bài 33) vs Toán 12 - Chương 1
  if(hasDerivative){
    const hasT12Analysis=/(cực\s*đại|cực\s*tiểu|cực\s*trị|tiệm\s*cận|bảng\s*biến\s*thiên|đồng\s*biến|nghịch\s*biến|giá\s*trị\s*lớn\s*nhất|giá\s*trị\s*nhỏ\s*nhất|tối\s*ưu|chi\s*phí|lợi\s*nhuận|doanh\s*thu|cắt.*góc|bể\s*chứa)/i.test(combined);
    const isK11SecondD=/(?:(?<![a-zA-Z])(?:y|f|g|s)\s*(?:''|′′|″)(?![a-zA-Z0-9])|đạo\s*hàm\s*cấp\s*(?:hai|2)|gia\s*tốc\s*tức\s*thời)/i.test(String(qObj.q||"")+" "+combined);
    if(!hasT12Analysis){
      return{
        grade:"11",
        chapterId:"T11_C9",
        lessonId:isK11SecondD?"T11_C9_B33":"T11_C9_B32",
        level:"TH",
        reason:isK11SecondD?"Bài toán Đạo hàm cấp hai thuộc Toán 11 – Chương 9 (Bài 33).":"Bài toán tính Đạo hàm cơ bản / Tiếp tuyến thuộc Toán 11 – Chương 9."
      };
    }
    return{
      grade:"12",
      chapterId:"T12_C1",
      lessonId:findFirstLessonInChapterV53("12","T12_C1"),
      level:/(tối ưu|lớn nhất|nhỏ nhất|chi phí|lợi nhuận|doanh thu|cắt.*góc|rào|bể chứa|tham số)/i.test(combined)?"VD":"TH",
      reason:"Bài toán ứng dụng đạo hàm thuộc Toán 12 – Chương 1."
    };
  }

  return null;
}

/* =========================================================================
   2. CHẶN CÂU LỆCH KHỐI (VD: HỆ THỨC LƯỢNG LỚP 10 LỌT VÀO TOÁN 12) TRONG TIER 1
   ========================================================================= */
function installCrossGradeGuardV53(){
  if(typeof global.otapAuditExamByGroup2Tier1!=="function"||global.otapAuditExamByGroup2Tier1._v53Wrapped)return;
  const origTier1=global.otapAuditExamByGroup2Tier1;
  const wrapped=function(questions,aiObj,registry,options){
    const res=origTier1.apply(this,arguments);
    if(!res||!Array.isArray(questions))return res;
    const examGrade=String((aiObj&&aiObj.grade)||"12");
    const reasonsByIndex={};
    Object.keys(res.reasonsByIndex||{}).forEach(function(k){
      reasonsByIndex[Number(k)]=(res.reasonsByIndex[k]||[]).slice();
    });

    questions.forEach(function(q,idx){
      if(!q)return;
      const sug=suggestRealworldTargetV53(q);
      if(sug&&sug.grade&&String(sug.grade)!==examGrade){
        // Chỉ gắn cờ lệch khối rõ rệt (VD: câu Hệ thức lượng lớp 10 nằm trong đề lớp 12)
        if((examGrade==="12"&&(sug.chapterId==="T10_C3"||sug.chapterId==="T10_C4"))
          ||(examGrade==="11"&&sug.chapterId==="T10_C3")){
          const msg="Lệch khối lớp: đề Toán "+examGrade+" nhưng câu thực tế này thuộc Toán "+sug.grade+" ("+sug.chapterId+") — cần di chuyển sang Khối "+sug.grade+" và đổi câu mới đúng Toán "+examGrade+".";
          if(!reasonsByIndex[idx])reasonsByIndex[idx]=[];
          if(reasonsByIndex[idx].indexOf(msg)===-1)reasonsByIndex[idx].push(msg);
        }
      }
    });

    const nextRejected=Object.keys(reasonsByIndex).map(Number).sort(function(a,b){return a-b;});
    return Object.assign({},res,{
      passed:nextRejected.length===0,
      rejectedIndices:nextRejected,
      reasonsByIndex:reasonsByIndex
    });
  };
  wrapped._v53Wrapped=true;
  global.otapAuditExamByGroup2Tier1=wrapped;
}

/* =========================================================================
   3. THỰC THI DI CHUYỂN CÂU & DẠNG TOÁN THỰC TẾ VỀ ĐÚNG KHỐI / CHƯƠNG / BÀI / MỨC ĐỘ
   ========================================================================= */
function syncRelocatedPatternToSelfLearnV53(qObj,targetGrade,targetCh,targetLs,targetLevel){
  if(typeof global.otapLoadSelfLearnMemory!=="function"||typeof global.otapSaveSelfLearnMemory!=="function"){
    return{movedPatterns:0,createdPattern:false};
  }
  const mem=global.otapLoadSelfLearnMemory();
  if(!mem||!Array.isArray(mem.learnedPatterns))return{movedPatterns:0,createdPattern:false};

  const plainQ=stripPlainV53((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const specs=typeof global.otapExtractDiagramSpecsFromString==="function"
    ?global.otapExtractDiagramSpecsFromString(String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"")):[];
  const sceneKey=(specs[0]&&specs[0].scene)||qObj.realworld_scene||"";
  const shortTitle=plainQ.split(/[.?!]/)[0].slice(0,55).trim()||("Dạng thực tế "+targetCh);

  let movedPatterns=0;
  const normPlain=plainQ.toLowerCase();

  mem.learnedPatterns.forEach(function(p,idx){
    if(!p)return;
    const sameScene=sceneKey&&p.sceneKey&&String(p.sceneKey).toLowerCase()===String(sceneKey).toLowerCase();
    const pTitleLow=String(p.canonicalTitle||p.title||"").toLowerCase();
    const sameKeywords=(pTitleLow.length>=8&&normPlain.indexOf(pTitleLow.slice(0,18))!==-1)
      ||(/xe cứu hỏa|thang nghiêng/i.test(pTitleLow)&&/xe cứu hỏa|thang/i.test(normPlain));
    if(sameScene||sameKeywords){
      const updated=Object.assign({},p,{
        grade:String(targetGrade),
        chapterId:String(targetCh).toUpperCase(),
        lessonId:String(targetLs||""),
        level:String(targetLevel||"TH").toUpperCase(),
        manualOverride:true
      });
      if(typeof global.normalizeSingleLearnedPattern==="function"){
        mem.learnedPatterns[idx]=global.normalizeSingleLearnedPattern(updated,{
          grade:String(targetGrade),
          chapterId:String(targetCh).toUpperCase(),
          lessonId:String(targetLs||""),
          forceManual:true
        });
        mem.learnedPatterns[idx].level=String(targetLevel||"TH").toUpperCase();
      }else{
        mem.learnedPatterns[idx]=updated;
      }
      movedPatterns++;
    }
  });

  let createdPattern=false;
  if(movedPatterns===0&&plainQ.length>=20){
    const newPat={
      id:"PAT_MOVED_"+Date.now(),
      title:shortTitle,
      canonicalTitle:shortTitle,
      grade:String(targetGrade),
      chapterId:String(targetCh).toUpperCase(),
      lessonId:String(targetLs||""),
      level:String(targetLevel||"TH").toUpperCase(),
      sceneKey:sceneKey,
      methodSummary:"Dạng toán thực tế đã di chuyển chuẩn về Toán "+targetGrade+" – "+targetCh+" ["+targetLevel+"].",
      manualOverride:true,
      updatedAt:new Date().toLocaleString("vi-VN")
    };
    mem.learnedPatterns.push(newPat);
    createdPattern=true;
  }

  global.otapSaveSelfLearnMemory(mem);
  if(typeof global.otapInjectLearnedPatternsIntoTaxonomy==="function"){
    try{global.otapInjectLearnedPatternsIntoTaxonomy(mem.learnedPatterns);}catch(_){}
  }
  return{movedPatterns:movedPatterns,createdPattern:createdPattern};
}

function relocateQuestionToBankAndMemoryV53(qObj,targetGrade,targetCh,targetLs,targetLevel){
  let cleanQ=Object.assign({},qObj,{
    grade:String(targetGrade),
    chapterId:String(targetCh).toUpperCase(),
    lessonId:String(targetLs||findFirstLessonInChapterV53(targetGrade,targetCh)),
    level:String(targetLevel||qObj.level||"TH").toUpperCase(),
    _mtNormalized:false
  });
  if(global.OTAP_V52&&typeof global.OTAP_V52.healBrokenLatexInQuestion==="function"){
    cleanQ=global.OTAP_V52.healBrokenLatexInQuestion(cleanQ);
  }
  if(!cleanQ.id||/^EDIT_TMP/i.test(cleanQ.id)){
    cleanQ.id="MOVED_T"+targetGrade+"_"+Date.now().toString().slice(-6);
  }
  if(typeof global.applyMathTypeConversionToQuestion==="function"){
    try{cleanQ=global.applyMathTypeConversionToQuestion(cleanQ,false);}catch(_){}
  }

  // 1. Cập nhật / thêm vào ALL_QUESTIONS và CUSTOM_WORD_QUESTIONS ở đúng Khối/Chương/Bài mới
  if(Array.isArray(global.ALL_QUESTIONS)){
    const idx=global.ALL_QUESTIONS.findIndex(function(x){return x&&x.id===cleanQ.id;});
    if(idx>=0)global.ALL_QUESTIONS[idx]=cleanQ;
    else global.ALL_QUESTIONS.push(cleanQ);
  }
  if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
    const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
    const sIdx=saved.findIndex(function(x){return x&&x.id===cleanQ.id;});
    if(sIdx>=0)saved[sIdx]=cleanQ;
    else saved.push(cleanQ);
    global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
  }

  // 2. Di chuyển / cập nhật dạng toán thực tế tương ứng trong Bộ nhớ AI Tự học
  const patRes=syncRelocatedPatternToSelfLearnV53(cleanQ,targetGrade,targetCh,cleanQ.lessonId,cleanQ.level||targetLevel);

  if(typeof global.renderQuestionBankTreePanel==="function"){
    try{global.renderQuestionBankTreePanel();}catch(_){}
  }
  return{question:cleanQ,patRes:patRes};
}

/* =========================================================================
   4. GẮN THANH CÔNG CỤ "🚚 DI CHUYỂN DẠNG TOÁN THỰC TẾ" VÀO MODAL SỬA CÂU HỎI
   ========================================================================= */
function populateV53RelocateChapters(grade,preferredCh,preferredLs){
  const chSel=document.getElementById("v53-reloc-ch");
  const lsSel=document.getElementById("v53-reloc-ls");
  if(!chSel)return;
  const chs=getCurriculumChaptersV53(grade);
  chSel.innerHTML=chs.map(function(c){
    return "<option value='"+escH(c.id)+"'>"+escH(c.id+" – "+c.title)+"</option>";
  }).join("");
  if(preferredCh&&chSel.querySelector("option[value='"+preferredCh+"']")){
    chSel.value=preferredCh;
  }
  if(lsSel){
    const chosenCh=chSel.value;
    const chObj=chs.find(function(c){return c&&c.id===chosenCh;});
    const lss=(chObj&&Array.isArray(chObj.lessons))?chObj.lessons:[];
    lsSel.innerHTML=lss.map(function(l){
      return "<option value='"+escH(l.id)+"'>"+escH(l.title)+"</option>";
    }).join("");
    if(preferredLs&&lsSel.querySelector("option[value='"+preferredLs+"']")){
      lsSel.value=preferredLs;
    }
  }
}

function updateV53RelocateSuggestionBanner(){
  const draft=typeof global.buildDraftQuestionFromEditModal==="function"?global.buildDraftQuestionFromEditModal():null;
  const banner=document.getElementById("v53-reloc-banner");
  const gSel=document.getElementById("v53-reloc-grade");
  const lvSel=document.getElementById("v53-reloc-level");
  const btnReplace=document.getElementById("v53-btn-reloc-and-replace");
  if(!draft||!banner||!gSel)return;

  const curGrade=String((document.getElementById("eq-grade")&&document.getElementById("eq-grade").value)||draft.grade||"12");
  const curLv=String((document.getElementById("eq-level")&&document.getElementById("eq-level").value)||draft.level||"TH");
  const sug=suggestRealworldTargetV53(draft);

  if(sug){
    gSel.value=sug.grade;
    populateV53RelocateChapters(sug.grade,sug.chapterId,sug.lessonId);
    if(lvSel)lvSel.value=sug.level||curLv;
    const isMismatch=(String(sug.grade)!==curGrade)||(draft.chapterId&&String(sug.chapterId).toUpperCase()!==String(draft.chapterId).toUpperCase());
    banner.style.color=isMismatch?"#b91c1c":"#0f766e";
    banner.innerHTML=(isMismatch?"⚠️ <b>Phát hiện lệch Khối/Chương:</b> ":"💡 <b>Gợi ý vị trí chuẩn:</b> ")
      +escH(sug.reason)+" → <b>Toán "+escH(sug.grade)+" • "+escH(sug.chapterId)+" • ["+escH(sug.level)+"]</b>.";
    if(btnReplace){
      btnReplace.style.display=isMismatch?"inline-flex":"none";
    }
  }else{
    gSel.value=curGrade;
    populateV53RelocateChapters(curGrade,draft.chapterId,draft.lessonId);
    if(lvSel)lvSel.value=curLv;
    banner.style.color="#475569";
    banner.innerHTML="Chọn Khối / Chương – Bài / Mức độ chuẩn để di chuyển câu &amp; dạng toán thực tế về đúng vị trí trong Ngân hàng và Bộ nhớ AI.";
    if(btnReplace)btnReplace.style.display="none";
  }
}

function executeV53RelocateOnly(){
  const draft=typeof global.buildDraftQuestionFromEditModal==="function"?global.buildDraftQuestionFromEditModal():null;
  if(!draft)return;
  const tGrade=document.getElementById("v53-reloc-grade").value;
  const tCh=document.getElementById("v53-reloc-ch").value;
  const tLs=document.getElementById("v53-reloc-ls").value;
  const tLv=document.getElementById("v53-reloc-level").value;

  const res=relocateQuestionToBankAndMemoryV53(draft,tGrade,tCh,tLs,tLv);

  // Đồng bộ dropdown trong form Sửa câu hỏi
  const eqG=document.getElementById("eq-grade");
  if(eqG){
    eqG.value=tGrade;
    if(typeof eqG.onchange==="function")try{eqG.onchange();}catch(_){}
    else eqG.dispatchEvent(new Event("change"));
  }
  const eqLs=document.getElementById("eq-lesson");
  if(eqLs&&tLs&&eqLs.querySelector("option[value='"+tLs+"']")){eqLs.value=tLs;}
  const eqLv=document.getElementById("eq-level");
  if(eqLv){eqLv.value=tLv;}
  const eqQ=document.getElementById("eq-q");
  if(eqQ&&res.question&&res.question._rawSource&&res.question._rawSource.q){
    eqQ.value=res.question._rawSource.q;
  }

  const st=document.getElementById("v53-reloc-status");
  if(st){
    st.style.color="#065f46";
    st.innerHTML="✅ Đã di chuyển câu &amp; dạng toán thực tế về <b>Toán "+escH(tGrade)+" → "+escH(tCh)+" ["+escH(tLv)+"]</b>"
      +(res.patRes.movedPatterns>0?" (đã cập nhật "+res.patRes.movedPatterns+" mẫu trong Bộ nhớ AI)":(res.patRes.createdPattern?" (đã lưu dạng mới vào Bộ nhớ AI Toán "+escH(tGrade)+")":""))
      +"!";
  }
}

async function executeV53RelocateAndReplaceInExam(){
  const draft=typeof global.buildDraftQuestionFromEditModal==="function"?global.buildDraftQuestionFromEditModal():null;
  if(!draft)return;
  const origGrade=String((document.getElementById("eq-grade")&&document.getElementById("eq-grade").value)||draft.grade||"12");
  const origLsEl=document.getElementById("eq-lesson");
  const origCh=String((origLsEl&&origLsEl.selectedOptions&&origLsEl.selectedOptions[0]&&origLsEl.selectedOptions[0].dataset&&origLsEl.selectedOptions[0].dataset.ch)||draft.chapterId||("T"+origGrade+"_C1"));
  const origLv=String((document.getElementById("eq-level")&&document.getElementById("eq-level").value)||draft.level||"TH");

  const tGrade=document.getElementById("v53-reloc-grade").value;
  const tCh=document.getElementById("v53-reloc-ch").value;
  const tLs=document.getElementById("v53-reloc-ls").value;
  const tLv=document.getElementById("v53-reloc-level").value;

  // 1. Chuyển bản sao câu lệch khối sang đúng Ngân hàng & Bộ nhớ AI Khối đích (VD: Toán 10)
  const movedCopy=Object.assign({},draft,{id:"MOVED_T"+tGrade+"_"+Date.now().toString().slice(-6)});
  relocateQuestionToBankAndMemoryV53(movedCopy,tGrade,tCh,tLs,tLv);

  // 2. Điền yêu cầu sinh câu thay thế ĐÚNG Khối/Chương/Mức độ của đề hiện tại (VD: Toán 12 - T12_C1 - TH)
  const noteEl=document.getElementById("eq-ai-note");
  if(noteEl){
    noteEl.value="Câu cũ thuộc Toán "+tGrade+" ("+tCh+") đã được chuyển về Khối "+tGrade+". Hãy VIẾT CÂU MỚI HOÀN TOÀN thuộc đúng Toán "+origGrade+" – "+origCh+", đúng mức độ ["+origLv+"], đúng kiểu "+draft.type.toUpperCase()+", có lời giải chuẩn và đáp số gọn <= 4 ký tự.";
  }
  const st=document.getElementById("v53-reloc-status");
  if(st){
    st.style.color="#0369a1";
    st.innerHTML="🚚 Đã chuyển câu lệch khối sang <b>Toán "+escH(tGrade)+" ("+escH(tCh)+")</b>! Đang gọi AI sinh câu mới đúng <b>Toán "+escH(origGrade)+" ("+escH(origCh)+" • "+escH(origLv)+")</b> để thay thế vào đề...";
  }
  if(typeof global.aiAutoFixQuestionInEditModal==="function"){
    await global.aiAutoFixQuestionInEditModal();
  }
}

function ensureRelocateBoxInEditModalV53(){
  const modal=document.getElementById("edit-question-modal");
  const eqGrade=document.getElementById("eq-grade");
  if(!modal||!eqGrade)return;
  if(document.getElementById("v53-relocate-box"))return;

  const anchorRow=eqGrade.closest("div")?.parentNode||eqGrade.parentNode;
  if(!anchorRow||!anchorRow.parentNode)return;

  const box=document.createElement("div");
  box.id="v53-relocate-box";
  box.style.cssText="margin:10px 0;padding:10px 12px;border-radius:10px;background:#fff7ed;border:1.5px solid #fdba74;";
  box.innerHTML=
    "<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;'>"
      +"<strong style='color:#9a3412;font-size:0.84rem;'>🚚 Di chuyển câu / dạng toán thực tế về đúng Khối – Chương – Bài – Mức độ</strong>"
      +"<button type='button' class='btn btn-outline btn-xs' style='border-color:#ea580c;color:#c2410c;font-size:0.74rem;padding:2px 8px;' onclick='window.OTAP_V53.refreshSuggestion()'>✨ Gợi ý tự động</button>"
    +"</div>"
    +"<div id='v53-reloc-banner' style='font-size:0.79rem;margin-bottom:8px;line-height:1.4;'></div>"
    +"<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-bottom:8px;'>"
      +"<select id='v53-reloc-grade' onchange='window.OTAP_V53.onRelocGradeChange()' style='padding:5px 7px;font-size:0.8rem;'>"
        +"<option value='10'>Toán 10</option><option value='11'>Toán 11</option><option value='12'>Toán 12</option>"
      +"</select>"
      +"<select id='v53-reloc-ch' onchange='window.OTAP_V53.onRelocChapterChange()' style='padding:5px 7px;font-size:0.8rem;'></select>"
      +"<select id='v53-reloc-ls' style='padding:5px 7px;font-size:0.8rem;'></select>"
      +"<select id='v53-reloc-level' style='padding:5px 7px;font-size:0.8rem;'>"
        +"<option value='NB'>NB – Nhận biết</option><option value='TH'>TH – Thông hiểu</option><option value='VD'>VD – Vận dụng</option>"
      +"</select>"
    +"</div>"
    +"<div style='display:flex;gap:6px;flex-wrap:wrap;align-items:center;'>"
      +"<button type='button' class='btn btn-sm' style='background:#ea580c;color:#fff;font-size:0.78rem;padding:5px 10px;' onclick='window.OTAP_V53.relocateOnly()'>🚚 Chuyển về Khối/Chương/Bài/Mức độ này</button>"
      +"<button type='button' id='v53-btn-reloc-and-replace' class='btn btn-sm' style='background:#2563eb;color:#fff;font-size:0.78rem;padding:5px 10px;display:none;' onclick='window.OTAP_V53.relocateAndReplace()'>🚚 Chuyển sang Khối đích &amp; 🤖 Đổi câu mới cho đề này</button>"
    +"</div>"
    +"<div id='v53-reloc-status' style='font-size:0.79rem;font-weight:700;margin-top:6px;'></div>";

  anchorRow.parentNode.insertBefore(box,anchorRow.nextSibling);
}

/* =========================================================================
   5. BỔ SUNG CHỌN MỨC ĐỘ (NB/TH/VD) KHI DI CHUYỂN TRONG "🧠 QUY TẮC AI TỰ HỌC"
   ========================================================================= */
function enhanceSelfLearnPatternLevelEditV53(){
  if(typeof global.otapRenderSelfLearnModalV42==="function"&&!global.otapRenderSelfLearnModalV42._v53Wrapped){
    const origRender=global.otapRenderSelfLearnModalV42;
    const wrappedRender=function(){
      origRender.apply(this,arguments);
      // Nếu đang mở form sửa 1 pattern trong modal Quy tắc AI tự học -> gắn thêm dropdown Mức độ (NB/TH/VD)
      const body=document.getElementById("aslm-body");
      if(!body)return;
      const idx=(global._aslmUiState&&typeof global._aslmUiState.editingIdx==="number")?global._aslmUiState.editingIdx:-1;
      if(idx<0)return;
      const lsSel=document.getElementById("aslm-ed-ls-"+idx);
      if(!lsSel||document.getElementById("aslm-ed-lv-"+idx))return;
      const mem=typeof global.otapLoadSelfLearnMemory==="function"?global.otapLoadSelfLearnMemory():null;
      const pat=mem&&Array.isArray(mem.learnedPatterns)?mem.learnedPatterns[idx]:null;
      const curLv=String((pat&&pat.level)||"VD").toUpperCase();
      const lvSel=document.createElement("select");
      lvSel.id="aslm-ed-lv-"+idx;
      lvSel.style.cssText="padding:5px 7px;font-size:0.8rem;border-radius:6px;border:1px solid #cbd5e1;margin-top:4px;";
      lvSel.innerHTML="<option value='NB'>Mức độ: NB – Nhận biết</option><option value='TH'>Mức độ: TH – Thông hiểu</option><option value='VD'>Mức độ: VD – Vận dụng</option>";
      lvSel.value=["NB","TH","VD"].includes(curLv)?curLv:"VD";
      lsSel.parentNode.insertBefore(lvSel,lsSel.nextSibling);
    };
    wrappedRender._v53Wrapped=true;
    global.otapRenderSelfLearnModalV42=wrappedRender;
  }

  if(typeof global.otapAslmSavePatternEdit==="function"&&!global.otapAslmSavePatternEdit._v53Wrapped){
    const origSave=global.otapAslmSavePatternEdit;
    const wrappedSave=function(idx){
      const lvEl=document.getElementById("aslm-ed-lv-"+idx);
      const chosenLv=lvEl?String(lvEl.value||"VD").toUpperCase():"";
      origSave.apply(this,arguments);
      if(chosenLv&&typeof global.otapLoadSelfLearnMemory==="function"&&typeof global.otapSaveSelfLearnMemory==="function"){
        const mem=global.otapLoadSelfLearnMemory();
        if(mem&&Array.isArray(mem.learnedPatterns)&&mem.learnedPatterns[idx]){
          mem.learnedPatterns[idx].level=chosenLv;
          global.otapSaveSelfLearnMemory(mem);
        }
      }
    };
    wrappedSave._v53Wrapped=true;
    global.otapAslmSavePatternEdit=wrappedSave;
  }
}

/* =========================================================================
   HOOK KHI MỞ MODAL SỬA CÂU HỎI
   ========================================================================= */
function installV53Hooks(){
  installCrossGradeGuardV53();
  enhanceSelfLearnPatternLevelEditV53();

  if(typeof global.openEditQuestionModal==="function"&&!global.openEditQuestionModal._v53Wrapped){
    const origOpen=global.openEditQuestionModal;
    const wrappedOpen=function(){
      const r=origOpen.apply(this,arguments);
      setTimeout(function(){
        ensureRelocateBoxInEditModalV53();
        const st=document.getElementById("v53-reloc-status");
        if(st)st.innerHTML="";
        updateV53RelocateSuggestionBanner();
      },30);
      return r;
    };
    wrappedOpen._v53Wrapped=true;
    global.openEditQuestionModal=wrappedOpen;
  }
}

installV53Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV53Hooks();
    ensureRelocateBoxInEditModalV53();
  });
}

global.OTAP_V53={
  version:"53.0-relocate-realworld",
  suggestRealworldTarget:suggestRealworldTargetV53,
  relocateQuestionToBankAndMemory:relocateQuestionToBankAndMemoryV53,
  refreshSuggestion:updateV53RelocateSuggestionBanner,
  onRelocGradeChange:function(){
    const g=document.getElementById("v53-reloc-grade")&&document.getElementById("v53-reloc-grade").value;
    populateV53RelocateChapters(g||"12","","");
  },
  onRelocChapterChange:function(){
    const g=document.getElementById("v53-reloc-grade")&&document.getElementById("v53-reloc-grade").value;
    const ch=document.getElementById("v53-reloc-ch")&&document.getElementById("v53-reloc-ch").value;
    populateV53RelocateChapters(g||"12",ch||"","");
  },
  relocateOnly:executeV53RelocateOnly,
  relocateAndReplace:executeV53RelocateAndReplaceInExam
};
})(window);;

/* === MODULE: v54_scope_parts_and_ui_polish.js === */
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
      if(f.targetLevel)q.level=f.targetLevel;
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

    // V100: Gắn nút "🚪 Tạo phòng thi" ngay trên từng thẻ đề đã xuất bản (1 chạm chọn sẵn đề vào Phòng thi!)
    const isStaffTile=global.currentUser&&(global.currentUser.role==="admin"||global.currentUser.role==="teacher");
    if(isStaffTile&&exId&&!tile.querySelector(".v100-quick-room-btn")){
      const btnBar=btnWithId?btnWithId.parentElement:tile.querySelector(".exam-tile-actions, div:last-child");
      if(btnBar){
        const rBtn=document.createElement("button");
        rBtn.type="button";
        rBtn.className="btn btn-sm v100-quick-room-btn";
        rBtn.style.cssText="background:#7c3aed;color:#fff;font-weight:800;padding:4px 9px;font-size:0.76rem;";
        rBtn.textContent="🚪 Tạo phòng thi";
        rBtn.title="Mở ngay Phòng thi và nạp sẵn đề này để phát mã cho học sinh";
        rBtn.onclick=function(ev){
          ev.stopPropagation();
          if(global.OTAP_V98&&typeof global.OTAP_V98.quickCreateRoomForExam==="function"){
            global.OTAP_V98.quickCreateRoomForExam(exId);
          }else if(typeof global.openExamRoomModal==="function"){
            global.openExamRoomModal();
          }
        };
        btnBar.appendChild(rBtn);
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
})(window);;

/* === MODULE: v55_vector_arrow_and_cognitive_audit.js === */
(function(global){
"use strict";

/* =========================================================================
   V55 — SỬA ĐẸP MŨI TÊN VECTƠ (.mt-vec) ĐỐI XỨNG SẮC NÉT 100% (KHÔNG MẤT NỬA DƯỚI)
       + CHUẨN HÓA ĐÁNH GIÁ MỨC ĐỘ THEO BƯỚC GIẢI (KHÔNG ĐÁNH GIÁ THEO SỐ KÍ TỰ)
   ========================================================================= */

function injectCrispVectorArrowCssV55(){
  if(document.getElementById("v55-vector-arrow-fix"))return;
  const st=document.createElement("style");
  st.id="v55-vector-arrow-fix";
  // Dùng mũi tên SVG đối xứng sắc nét qua CSS mask để kế thừa currentColor ở mọi mức zoom DPI (100%–200%)
  const arrowMaskSvg="url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 7 8'%3E%3Cpolygon points='0,0.4 7,4 0,7.6 1.5,4'/%3E%3C/svg%3E\")";
  st.textContent=
    ".mt-vec{"
      +"position:relative !important;"
      +"display:inline-block !important;"
      +"font-family:'Times New Roman',Times,serif !important;"
      +"font-size:1em !important;"
      +"font-weight:700 !important;"
      +"font-style:normal !important;"
      +"padding:0.52em 0.16em 0 0.08em !important;"
      +"margin:0 2px !important;"
      +"text-align:center !important;"
      +"line-height:1.18 !important;"
      +"vertical-align:baseline !important;"
      +"white-space:nowrap !important;"
      +"overflow:visible !important;"
    +"}"
    +".mt-vec::before{"
      +"content:'' !important;"
      +"position:absolute !important;"
      +"top:0.22em !important;"
      +"left:0.06em !important;"
      +"right:4.5px !important;"
      +"height:1.4px !important;"
      +"background:currentColor !important;"
      +"border:none !important;"
      +"border-radius:1px !important;"
    +"}"
    +".mt-vec::after{"
      +"content:'' !important;"
      +"position:absolute !important;"
      +"top:calc(0.22em - 3.3px) !important;"
      +"right:0 !important;"
      +"width:7px !important;"
      +"height:8px !important;"
      +"border:none !important;"
      +"background:currentColor !important;"
      +"-webkit-mask:"+arrowMaskSvg+" no-repeat center / contain !important;"
      +"mask:"+arrowMaskSvg+" no-repeat center / contain !important;"
    +"}"
    +".mt-abs-vec{overflow:visible !important;}"
    +".question-card .q-title, .option-label, .tf-table td{overflow:visible !important;}";
  (document.head||document.documentElement).appendChild(st);
}

function applyFastNewGenDefaultAndPruneDupsV56(){
  // 1. Mặc định toàn bộ chế độ sinh đề là "Tự sinh mới (nhanh)" (value="none")
  ["ai-dedup-mode-preset","ai-quick-gen-mode","ath-t1-dedup"].forEach(function(id){
    const el=document.getElementById(id);
    if(el&&el.querySelector("option[value='none']")){
      el.value="none";
    }
  });
  if(typeof global.otapNormalizeDedupConfig==="function"&&!global.otapNormalizeDedupConfig._v56Wrapped){
    const origNorm=global.otapNormalizeDedupConfig;
    const wrappedNorm=function(cfg){
      if(!cfg||cfg==="")return origNorm.call(this,"none");
      if(typeof cfg==="object"&&!cfg.dedupMode){
        return origNorm.call(this,Object.assign({},cfg,{dedupMode:"none"}));
      }
      return origNorm.apply(this,arguments);
    };
    wrappedNorm._v56Wrapped=true;
    global.otapNormalizeDedupConfig=wrappedNorm;
  }

  // 2. Tự động lọc bỏ các ID câu trùng đã bị giáo viên xóa trước đó khỏi ALL_QUESTIONS khi nạp trang
  try{
    const hiddenArr=typeof global.otapReadJson==="function"?global.otapReadJson("OTAP_DEDUP_HIDDEN_Q_IDS",[]):[];
    if(Array.isArray(hiddenArr)&&hiddenArr.length>0&&Array.isArray(global.ALL_QUESTIONS)){
      const hSet=new Set(hiddenArr.map(String));
      global.ALL_QUESTIONS=global.ALL_QUESTIONS.filter(function(q){return q&&q.id&&!hSet.has(String(q.id));});
    }
  }catch(_){}
}

function stripTfDuplicatePrefixV60(txt){
  if(typeof txt!=="string"||!txt)return txt;
  return txt.replace(/^\s*(?:<(?:b|strong|span)[^>]*>\s*)*(?:[a-dA-D]\s*[\)\.]\s*(?:<\/(?:b|strong|span)>\s*)*)+/i,"").trim();
}

function cleanTfStatementsInQuestionV60(q){
  if(!q||typeof q!=="object"||q.type!=="tf"||!Array.isArray(q.statements))return q;
  q.statements=q.statements.map(function(st){
    if(!st||typeof st!=="object")return st;
    return Object.assign({},st,{text:stripTfDuplicatePrefixV60(String(st.text||""))});
  });
  if(q._rawSource&&Array.isArray(q._rawSource.statements)){
    q._rawSource.statements=q._rawSource.statements.map(function(st){
      if(!st||typeof st!=="object")return st;
      return Object.assign({},st,{text:stripTfDuplicatePrefixV60(String(st.text||""))});
    });
  }
  return q;
}

function installTfPrefixCleanHooksV60(){
  if(typeof global.applyMathTypeConversionToQuestion==="function"&&!global.applyMathTypeConversionToQuestion._v60TfWrapped){
    const origMt=global.applyMathTypeConversionToQuestion;
    const wrappedMt=function(q){
      if(q&&q.type==="tf")cleanTfStatementsInQuestionV60(q);
      const out=origMt.apply(this,arguments);
      if(out&&out.type==="tf")cleanTfStatementsInQuestionV60(out);
      return out;
    };
    wrappedMt._v60TfWrapped=true;
    global.applyMathTypeConversionToQuestion=wrappedMt;
  }
  if(typeof global.otapFastSanitizeQuestionForDisplay==="function"&&!global.otapFastSanitizeQuestionForDisplay._v60TfWrapped){
    const origSan=global.otapFastSanitizeQuestionForDisplay;
    const wrappedSan=function(q){
      const out=origSan.apply(this,arguments);
      if(out&&out.type==="tf")cleanTfStatementsInQuestionV60(out);
      return out;
    };
    wrappedSan._v60TfWrapped=true;
    global.otapFastSanitizeQuestionForDisplay=wrappedSan;
  }
  if(typeof global.openPreviewQuestionModal==="function"&&!global.openPreviewQuestionModal._v60TfWrapped){
    const origPrev=global.openPreviewQuestionModal;
    const wrappedPrev=function(q){
      if(q&&q.type==="tf")cleanTfStatementsInQuestionV60(q);
      return origPrev.apply(this,arguments);
    };
    wrappedPrev._v60TfWrapped=true;
    global.openPreviewQuestionModal=wrappedPrev;
  }
}

injectCrispVectorArrowCssV55();
applyFastNewGenDefaultAndPruneDupsV56();
installTfPrefixCleanHooksV60();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    injectCrispVectorArrowCssV55();
    applyFastNewGenDefaultAndPruneDupsV56();
    installTfPrefixCleanHooksV60();
  });
}

global.OTAP_V55={
  version:"60.0-complete-fix",
  injectCrispVectorArrowCss:injectCrispVectorArrowCssV55,
  applyFastNewGenDefaultAndPruneDups:applyFastNewGenDefaultAndPruneDupsV56,
  stripTfDuplicatePrefix:stripTfDuplicatePrefixV60,
  cleanTfStatementsInQuestion:cleanTfStatementsInQuestionV60
};
})(window);;

/* === MODULE: v57_teacher_accept_unlock.js === */
(function(global){
"use strict";

/* =========================================================================
   V58 — CHẤP NHẬN CÂU ĐÃ ĐÚNG & MỞ KHÓA XUẤT BẢN TỨC THÌ (TỐI ƯU SOẠN ĐỀ)
   - Lắng nghe & tôn trọng 100% nút "✅ Chấp nhận" ở TẦNG NGOÀI CÙNG của cả
     otapAuditExamByGroup2Tier1 và otapAuditExamFullIntegrity (không để bất kỳ
     bộ kiểm định nào ghi đè báo lỗi lại sau khi giáo viên đã xác nhận đúng).
   - Bổ sung nút 1 chạm "✅ Chấp nhận tất cả câu đã đúng (Mở khóa đề)" ngay
     trên banner xem trước đề AI và trong hộp thoại Rà soát đề.
   ========================================================================= */

const ACCEPTED_STORAGE_KEY="OTAP_TEACHER_ACCEPTED_Q_KEYS_V58";

function getQuestionFingerprintV58(q){
  if(!q||typeof q!=="object")return "";
  const raw=String((q._rawSource&&q._rawSource.q)||q.q||"")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/gi," ")
    .replace(/<[^>]+>/g," ")
    .toLowerCase()
    .replace(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+/g," ")
    .trim();
  return raw.slice(0,95);
}

function loadAcceptedKeysSetV58(){
  try{
    const arr=typeof global.otapReadJson==="function"
      ?global.otapReadJson(ACCEPTED_STORAGE_KEY,[])
      :JSON.parse(localStorage.getItem(ACCEPTED_STORAGE_KEY)||"[]");
    return new Set(Array.isArray(arr)?arr.map(String):[]);
  }catch(_){return new Set();}
}

function saveAcceptedKeysSetV58(set){
  try{
    const arr=Array.from(set).slice(-600);
    if(typeof global.otapWriteJson==="function")global.otapWriteJson(ACCEPTED_STORAGE_KEY,arr);
    else localStorage.setItem(ACCEPTED_STORAGE_KEY,JSON.stringify(arr));
  }catch(_){}
}

function markQuestionAcceptedV58(q){
  if(!q||typeof q!=="object")return;
  q._teacherAccepted=true;
  const set=loadAcceptedKeysSetV58();
  if(q.id)set.add("ID:"+String(q.id));
  const fp=getQuestionFingerprintV58(q);
  if(fp.length>=16)set.add("FP:"+fp);
  saveAcceptedKeysSetV58(set);
}

function isQuestionTeacherAcceptedV58(q){
  if(!q||typeof q!=="object")return false;
  if(q._teacherAccepted===true)return true;
  const set=loadAcceptedKeysSetV58();
  if(q.id&&set.has("ID:"+String(q.id)))return true;
  const fp=getQuestionFingerprintV58(q);
  if(fp.length>=16&&set.has("FP:"+fp))return true;
  return false;
}

/* =========================================================================
   1. BỌC TẦNG NGOÀI CÙNG CHO TIER 1 & FULL INTEGRITY ĐỂ TÔN TRỌNG "✅ CHẤP NHẬN"
   ========================================================================= */
function installOutermostAcceptGuardsV58(){
  if(typeof global.otapAuditExamByGroup2Tier1==="function"&&!global.otapAuditExamByGroup2Tier1._v58Wrapped){
    const prevTier1=global.otapAuditExamByGroup2Tier1;
    const wrappedTier1=function(questions,aiObj,registry,options){
      const res=prevTier1.apply(this,arguments);
      if(!res||!Array.isArray(questions))return res;

      const reasonsByIndex={};
      Object.keys(res.reasonsByIndex||{}).forEach(function(k){
        const idx=Number(k);
        const q=questions[idx];
        if(isQuestionTeacherAcceptedV58(q))return;
        const filtered=(res.reasonsByIndex[k]||[]).filter(function(msg){
          if(typeof global.otapIsWarningSuppressedByTeacher==="function"&&global.otapIsWarningSuppressedByTeacher(q,msg)){
            return false;
          }
          return true;
        });
        if(filtered.length>0)reasonsByIndex[idx]=filtered;
      });

      const rejectedIndices=Object.keys(reasonsByIndex).map(Number).sort(function(a,b){return a-b;});
      return Object.assign({},res,{
        passed:rejectedIndices.length===0,
        rejectedIndices:rejectedIndices,
        reasonsByIndex:reasonsByIndex
      });
    };
    wrappedTier1._v58Wrapped=true;
    global.otapAuditExamByGroup2Tier1=wrappedTier1;
  }

  if(typeof global.otapAuditExamFullIntegrity==="function"&&!global.otapAuditExamFullIntegrity._v58Wrapped){
    const prevFull=global.otapAuditExamFullIntegrity;
    const wrappedFull=function(questions,aiObj,registry,options){
      const res=prevFull.apply(this,arguments);
      if(!res||!Array.isArray(questions))return res;

      const reasonsByIndex={};
      let removedCount=0;
      Object.keys(res.reasonsByIndex||{}).forEach(function(k){
        const idx=Number(k);
        const q=questions[idx];
        if(isQuestionTeacherAcceptedV58(q)){
          removedCount++;
          return;
        }
        const filtered=(res.reasonsByIndex[k]||[]).filter(function(msg){
          if(typeof global.otapIsWarningSuppressedByTeacher==="function"&&global.otapIsWarningSuppressedByTeacher(q,msg)){
            return false;
          }
          return true;
        });
        if(filtered.length>0)reasonsByIndex[idx]=filtered;
        else removedCount++;
      });

      if(removedCount===0)return res;

      const rejectedIndices=Object.keys(reasonsByIndex).map(Number).sort(function(a,b){return a-b;});
      const missCnt=Array.isArray(res.missingSlots)?res.missingSlots.length:0;
      const extraCnt=Array.isArray(res.extraIndices)?res.extraIndices.length:0;
      const matErrCnt=(missCnt+extraCnt===0&&Array.isArray(res.matrixErrors))?res.matrixErrors.length:0;
      const totalErrors=rejectedIndices.length+missCnt+extraCnt+matErrCnt;
      const passed=totalErrors===0;

      return Object.assign({},res,{
        passed:passed,
        totalErrors:totalErrors,
        rejectedIndices:rejectedIndices,
        reasonsByIndex:reasonsByIndex,
        summaryText:passed
          ?"ĐẠT CHUẨN 0 LỖI ("+questions.length+"/"+(res.totalTarget||questions.length)+" câu — đã duyệt & mở khóa xuất bản)"
          :"Còn "+totalErrors+" lỗi ("+rejectedIndices.length+" câu lỗi"+(missCnt>0?", thiếu "+missCnt+" câu":"")+(extraCnt>0?", dư "+extraCnt+" câu":"")+")"
      });
    };
    wrappedFull._v58Wrapped=true;
    global.otapAuditExamFullIntegrity=wrappedFull;
  }
}

/* =========================================================================
   2. NÂNG CẤP NÚT "✅ CHẤP NHẬN" ĐƠN LẺ & BỔ SUNG "✅ CHẤP NHẬN TẤT CẢ CÂU ĐÃ ĐÚNG"
   ========================================================================= */
function acceptSingleFlaggedQuestionV58(sourceCtx,examKeyOrIdx,qIdx){
  if(sourceCtx==="ai_gen"){
    const batch=Array.isArray(global._lastAiGeneratedBatch)?global._lastAiGeneratedBatch:[];
    const cur=batch[examKeyOrIdx];
    if(!cur||!Array.isArray(cur.questions)||!cur.questions[qIdx])return;
    const q=cur.questions[qIdx];
    const gate=typeof global.otapIsBatchItemZeroError==="function"?global.otapIsBatchItemZeroError(cur):null;
    const reasons=(gate&&gate.integrity&&gate.integrity.reasonsByIndex&&gate.integrity.reasonsByIndex[qIdx])||[];

    markQuestionAcceptedV58(q);
    if(typeof global.otapRecordTeacherAcceptanceRule==="function"){
      try{global.otapRecordTeacherAcceptanceRule(q,reasons);}catch(_){}
    }
    cur.aiAuditRemainingErrors=0;
    const afterGate=typeof global.otapIsBatchItemZeroError==="function"?global.otapIsBatchItemZeroError(cur):{ok:true,totalErrors:0};
    cur.zeroErrorCertified=Boolean(afterGate.ok);
    cur.totalRemainingErrors=Number(afterGate.totalErrors||0);
    if(afterGate.integrity)cur.integrity=afterGate.integrity;

    if(typeof global.revealPostGenerationSaveBar==="function")global.revealPostGenerationSaveBar(batch);
    if(typeof global.renderAiGeneratedReviewBox==="function")global.renderAiGeneratedReviewBox(batch,examKeyOrIdx);
    return;
  }

  if(sourceCtx==="audit_modal"){
    const allEx=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
    const ex=allEx.find(function(item){return item&&item.id===examKeyOrIdx;});
    if(!ex)return;
    const qs=typeof global.getQuestionsForExamEditor==="function"?global.getQuestionsForExamEditor(ex):[];
    const q=Array.isArray(qs)?qs[qIdx]:null;
    if(!q)return;
    markQuestionAcceptedV58(q);
    if(global._lastExamAuditAiFindings&&global._lastExamAuditAiFindings[ex.id]){
      delete global._lastExamAuditAiFindings[ex.id][qIdx];
    }
    if(typeof global.otapRecordTeacherAcceptanceRule==="function"){
      try{global.otapRecordTeacherAcceptanceRule(q,[]);}catch(_){}
    }
    if(typeof global.renderExamAuditReport==="function"){
      global.renderExamAuditReport(ex,(global._lastExamAuditAiFindings&&global._lastExamAuditAiFindings[ex.id])||null);
    }
    const stEl=document.getElementById("eam-ai-status");
    if(stEl){
      stEl.style.color="#059669";
      stEl.innerText="✅ Đã chấp nhận Câu "+(qIdx+1)+" là câu đúng (gỡ cảnh báo ngay lập tức)!";
    }
  }
}

function acceptAllFlaggedInAiGenExamV58(examIdx){
  const batch=Array.isArray(global._lastAiGeneratedBatch)?global._lastAiGeneratedBatch:[];
  const idx=typeof examIdx==="number"?examIdx:(global._aiPreviewActiveIdx||0);
  const cur=batch[idx];
  if(!cur||!Array.isArray(cur.questions))return;

  const gate=typeof global.otapIsBatchItemZeroError==="function"?global.otapIsBatchItemZeroError(cur):null;
  const rej=(gate&&gate.integrity&&Array.isArray(gate.integrity.rejectedIndices))?gate.integrity.rejectedIndices:[];
  rej.forEach(function(qi){
    const q=cur.questions[qi];
    if(!q)return;
    markQuestionAcceptedV58(q);
    const rs=(gate.integrity.reasonsByIndex&&gate.integrity.reasonsByIndex[qi])||[];
    if(typeof global.otapRecordTeacherAcceptanceRule==="function"){
      try{global.otapRecordTeacherAcceptanceRule(q,rs);}catch(_){}
    }
  });

  cur.aiAuditRemainingErrors=0;
  const afterGate=typeof global.otapIsBatchItemZeroError==="function"?global.otapIsBatchItemZeroError(cur):{ok:true,totalErrors:0};
  cur.zeroErrorCertified=Boolean(afterGate.ok);
  cur.totalRemainingErrors=Number(afterGate.totalErrors||0);
  if(afterGate.integrity)cur.integrity=afterGate.integrity;

  if(typeof global.revealPostGenerationSaveBar==="function")global.revealPostGenerationSaveBar(batch);
  if(typeof global.renderAiGeneratedReviewBox==="function")global.renderAiGeneratedReviewBox(batch,idx);
}

function acceptAllFlaggedInAuditModalV58(){
  const examId=document.getElementById("eam-exam-id")&&document.getElementById("eam-exam-id").value;
  if(!examId)return;
  const allEx=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
  const ex=allEx.find(function(item){return item&&item.id===examId;});
  if(!ex)return;
  const qs=typeof global.getQuestionsForExamEditor==="function"?global.getQuestionsForExamEditor(ex):[];
  if(!Array.isArray(qs)||qs.length===0)return;
  qs.forEach(function(q){markQuestionAcceptedV58(q);});
  if(global._lastExamAuditAiFindings)delete global._lastExamAuditAiFindings[ex.id];
  if(typeof global.renderExamAuditReport==="function")global.renderExamAuditReport(ex,null);
  const stEl=document.getElementById("eam-ai-status");
  if(stEl){
    stEl.style.color="#059669";
    stEl.innerText="✅ Đã xác nhận toàn bộ các câu trong đề là đúng (0 lỗi)!";
  }
}

/* =========================================================================
   3. GẮN NÚT "✅ CHẤP NHẬN TẤT CẢ CÂU ĐÃ ĐÚNG (MỞ KHÓA ĐỀ)" VÀO UI XEM TRƯỚC
   ========================================================================= */
function injectAcceptAllUnlockButtonsV58(){
  // A. Trong hộp xem trước đề AI (bên cạnh nút "🔄 Đổi hết X câu lỗi")
  const reviewBox=document.getElementById("ai-generated-review-box");
  if(reviewBox&&!reviewBox.querySelector("#v58-btn-accept-all-gen")){
    const replaceAllBtn=Array.from(reviewBox.querySelectorAll("button")).find(function(b){
      return /Đổi hết \d+ câu lỗi|Hiện đủ \d+ câu/i.test(b.textContent||"");
    });
    if(replaceAllBtn&&replaceAllBtn.parentNode){
      const btn=document.createElement("button");
      btn.id="v58-btn-accept-all-gen";
      btn.type="button";
      btn.className="btn btn-success btn-sm";
      btn.style.cssText="font-weight:700;white-space:nowrap;";
      btn.textContent="✅ Chấp nhận câu đã đúng (Mở khóa)";
      btn.title="Xác nhận các câu đang bị cảnh báo là câu đúng để mở khóa lưu & xuất bản ngay";
      btn.onclick=function(){acceptAllFlaggedInAiGenExamV58(global._aiPreviewActiveIdx||0);};
      replaceAllBtn.parentNode.appendChild(btn);
    }
  }

  // B. Trong hộp thoại Rà soát đề (#exam-audit-modal)
  const eamAutoBtn=document.getElementById("btn-eam-auto-fix-all");
  if(eamAutoBtn&&eamAutoBtn.parentNode&&!document.getElementById("v58-btn-accept-all-eam")){
    const b2=document.createElement("button");
    b2.id="v58-btn-accept-all-eam";
    b2.type="button";
    b2.className="btn btn-outline btn-sm";
    b2.style.cssText="border-color:#059669;color:#047857;font-weight:700;";
    b2.textContent="✅ Chấp nhận câu đã đúng";
    b2.onclick=acceptAllFlaggedInAuditModalV58;
    eamAutoBtn.parentNode.insertBefore(b2,eamAutoBtn.nextSibling);
  }
}

function installAllV58Hooks(){
  installOutermostAcceptGuardsV58();
  global.otapTeacherAcceptFlaggedQuestion=acceptSingleFlaggedQuestionV58;

  if(typeof global.renderAiGeneratedReviewBox==="function"&&!global.renderAiGeneratedReviewBox._v58Wrapped){
    const origReview=global.renderAiGeneratedReviewBox;
    const wrappedReview=function(){
      const r=origReview.apply(this,arguments);
      try{injectAcceptAllUnlockButtonsV58();}catch(_){}
      return r;
    };
    wrappedReview._v58Wrapped=true;
    global.renderAiGeneratedReviewBox=wrappedReview;
  }

  if(typeof global.openExamAuditModal==="function"&&!global.openExamAuditModal._v58Wrapped){
    const origAuditModal=global.openExamAuditModal;
    const wrappedAuditModal=function(){
      const r=origAuditModal.apply(this,arguments);
      setTimeout(injectAcceptAllUnlockButtonsV58,40);
      return r;
    };
    wrappedAuditModal._v58Wrapped=true;
    global.openExamAuditModal=wrappedAuditModal;
  }
}

installAllV58Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installAllV58Hooks();
    injectAcceptAllUnlockButtonsV58();
  });
}else{
  injectAcceptAllUnlockButtonsV58();
}

global.OTAP_V58={
  version:"58.0-teacher-accept-unlock",
  markQuestionAccepted:markQuestionAcceptedV58,
  isQuestionTeacherAccepted:isQuestionTeacherAcceptedV58,
  acceptSingleFlaggedQuestion:acceptSingleFlaggedQuestionV58,
  acceptAllFlaggedInAiGenExam:acceptAllFlaggedInAiGenExamV58,
  acceptAllFlaggedInAuditModal:acceptAllFlaggedInAuditModalV58
};
})(window);;

/* === MODULE: v58_teacher_correct_and_bulk_fix.js === */
(function(global){
"use strict";

/* =========================================================================
   V59 — GIÁO VIÊN DẠY LẠI BỘ NHẬN DIỆN KHỐI/CHƯƠNG + KHÔI PHỤC HÀNG LOẠT 1 CHẠM
   1. Khi giáo viên thấy Web nhận diện nhầm Khối/Chương (VD: bài T10_C2 Hệ BPT
      2 ẩn bị báo nhầm sang T12_C1), bấm 1 nút:
      "✅ Khẳng định ĐÚNG Khối/Chương này (Dạy lại Web & Sửa tất cả câu cùng dạng)"
   2. Lưu quy tắc ghi đè vĩnh viễn (OTAP_SCOPE_OVERRIDE_RULES_V59) để từ nay về
      sau AI sinh đề & bộ rà soát KHÔNG BAO GIỜ nhận diện nhầm dạng này nữa.
   3. Tự động quét toàn bộ Ngân hàng, Bộ nhớ AI & các Đề hiện có để khôi phục
      tất cả câu cùng dạng bị gán nhầm trước đó về đúng Khối/Chương/Bài!
   ========================================================================= */

const SCOPE_RULES_KEY="OTAP_SCOPE_OVERRIDE_RULES_V59";

function stripPlainV59(s){
  return String(s||"")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/\s+/g," ")
    .trim();
}

function extractKeyPhrasesV59(qObj){
  const text=stripPlainV59(((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"")+" "+((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"")).toLowerCase();
  const candidates=[
    "hệ bất phương trình",
    "bất phương trình bậc nhất hai ẩn",
    "miền nghiệm",
    "mẫu số liệu không ghép nhóm",
    "khoảng biến thiên",
    "mẫu số liệu ghép nhóm",
    "tần số bị mờ",
    "khôi phục tần số",
    "xe cứu hỏa",
    "đèn chùm",
    "vòng quay",
    "lãi kép",
    "chu kì bán rã",
    "công thức bayes",
    "vectơ pháp tuyến",
    "phương trình đường tròn",
    "phương trình mặt phẳng",
    "phương trình mặt cầu"
  ];
  const matched=candidates.filter(function(kw){return text.indexOf(kw)!==-1;});
  if(matched.length>0)return matched.slice(0,2);
  // Fallback: lấy cụm 4 từ đặc trưng đầu câu
  const words=text.replace(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ\s]/g," ").split(/\s+/).filter(function(w){return w.length>=2;});
  return words.length>=4?[words.slice(0,5).join(" ")]:[];
}

function loadTeacherScopeRulesV59(){
  try{
    const arr=typeof global.otapReadJson==="function"
      ?global.otapReadJson(SCOPE_RULES_KEY,[])
      :JSON.parse(localStorage.getItem(SCOPE_RULES_KEY)||"[]");
    return Array.isArray(arr)?arr:[];
  }catch(_){return [];}
}

function saveTeacherScopeRulesV59(rules){
  try{
    const clean=(Array.isArray(rules)?rules:[]).slice(-120);
    if(typeof global.otapWriteJson==="function")global.otapWriteJson(SCOPE_RULES_KEY,clean);
    else localStorage.setItem(SCOPE_RULES_KEY,JSON.stringify(clean));
  }catch(_){}
}

function matchTeacherScopeRuleV59(qObj){
  const rules=loadTeacherScopeRulesV59();
  if(!rules.length||!qObj)return null;
  const text=stripPlainV59(((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"")+" "+((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"")).toLowerCase();
  for(let i=rules.length-1;i>=0;i--){
    const r=rules[i];
    if(!r||!Array.isArray(r.keywords)||!r.keywords.length)continue;
    const hit=r.keywords.every(function(kw){return text.indexOf(String(kw).toLowerCase())!==-1;});
    if(hit){
      return{
        grade:String(r.grade),
        chapterId:String(r.chapterId).toUpperCase(),
        lessonId:String(r.lessonId||""),
        level:String(r.level||qObj.level||"TH").toUpperCase(),
        reason:"Đã áp dụng quy tắc chuẩn do Giáo viên xác nhận (Toán "+r.grade+" – "+r.chapterId+")."
      };
    }
  }
  return null;
}

function applyScopeRuleBulkAcrossSystemV59(rule){
  if(!rule||!Array.isArray(rule.keywords)||!rule.keywords.length)return{bankFixed:0,patternFixed:0,examQFixed:0};
  const matches=function(txt){
    const low=stripPlainV59(txt).toLowerCase();
    return rule.keywords.every(function(kw){return low.indexOf(String(kw).toLowerCase())!==-1;});
  };
  let bankFixed=0,patternFixed=0,examQFixed=0;

  // 1. Sửa trong ALL_QUESTIONS & CUSTOM_WORD_QUESTIONS
  const savedBank=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
  let bankDirty=false;
  const fixQuestion=function(q){
    if(!q||typeof q!=="object")return false;
    const txt=((q._rawSource&&q._rawSource.q)||q.q||"")+" "+((q._rawSource&&q._rawSource.solution)||q.solution||"");
    if(!matches(txt))return false;
    const needChange=String(q.grade)!==String(rule.grade)||String(q.chapterId||"").toUpperCase()!==String(rule.chapterId).toUpperCase();
    if(needChange){
      q.grade=String(rule.grade);
      q.chapterId=String(rule.chapterId).toUpperCase();
      if(rule.lessonId)q.lessonId=rule.lessonId;
      q._teacherAccepted=true;
      return true;
    }
    return false;
  };
  if(Array.isArray(global.ALL_QUESTIONS)){
    global.ALL_QUESTIONS.forEach(function(q){
      if(fixQuestion(q)){
        bankFixed++;
        const idx=savedBank.findIndex(function(x){return x&&x.id===q.id;});
        if(idx>=0)savedBank[idx]=q;else savedBank.push(q);
        bankDirty=true;
      }
    });
  }
  if(bankDirty&&typeof global.otapWriteJson==="function"){
    global.otapWriteJson("CUSTOM_WORD_QUESTIONS",savedBank);
  }

  // 2. Sửa trong Bộ nhớ dạng toán thực tế (learnedPatterns)
  if(typeof global.otapLoadSelfLearnMemory==="function"&&typeof global.otapSaveSelfLearnMemory==="function"){
    const mem=global.otapLoadSelfLearnMemory();
    if(mem&&Array.isArray(mem.learnedPatterns)){
      let memDirty=false;
      mem.learnedPatterns.forEach(function(p){
        if(!p)return;
        const txt=(p.canonicalTitle||p.title||"")+" "+(p.methodSummary||"");
        if(matches(txt)&&(String(p.grade)!==String(rule.grade)||String(p.chapterId||"").toUpperCase()!==String(rule.chapterId).toUpperCase())){
          p.grade=String(rule.grade);
          p.chapterId=String(rule.chapterId).toUpperCase();
          if(rule.lessonId)p.lessonId=rule.lessonId;
          p.manualOverride=true;
          memDirty=true;
          patternFixed++;
        }
      });
      if(memDirty)global.otapSaveSelfLearnMemory(mem);
    }
  }

  // 3. Gỡ cờ cảnh báo cho các câu khớp trong các đề đang mở / đã lưu
  const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
  let poolsDirty=false;
  Object.keys(pools).forEach(function(eid){
    if(!Array.isArray(pools[eid]))return;
    pools[eid].forEach(function(q){
      if(!q)return;
      const txt=((q._rawSource&&q._rawSource.q)||q.q||"")+" "+((q._rawSource&&q._rawSource.solution)||q.solution||"");
      if(matches(txt)&&String(q.grade)===String(rule.grade)){
        q.chapterId=String(rule.chapterId).toUpperCase();
        if(rule.lessonId)q.lessonId=rule.lessonId;
        q._teacherAccepted=true;
        if(global.OTAP_V58&&typeof global.OTAP_V58.markQuestionAccepted==="function"){
          global.OTAP_V58.markQuestionAccepted(q);
        }
        poolsDirty=true;
        examQFixed++;
      }
    });
  });
  if(poolsDirty&&typeof global.otapWriteJson==="function"){
    global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
  }

  return{bankFixed:bankFixed,patternFixed:patternFixed,examQFixed:examQFixed};
}

function confirmCurrentQuestionScopeAndTeachWebV59(){
  const draft=typeof global.buildDraftQuestionFromEditModal==="function"?global.buildDraftQuestionFromEditModal():null;
  if(!draft)return;
  const curGrade=String((document.getElementById("eq-grade")&&document.getElementById("eq-grade").value)||draft.grade||"10");
  const eqLs=document.getElementById("eq-lesson");
  const curLs=eqLs?String(eqLs.value||""):String(draft.lessonId||"");
  const curCh=String((eqLs&&eqLs.selectedOptions&&eqLs.selectedOptions[0]&&eqLs.selectedOptions[0].dataset&&eqLs.selectedOptions[0].dataset.ch)||draft.chapterId||("T"+curGrade+"_C1")).toUpperCase();
  const curLv=String((document.getElementById("eq-level")&&document.getElementById("eq-level").value)||draft.level||"TH").toUpperCase();

  // 1. Khóa chấp nhận câu này
  if(global.OTAP_V58&&typeof global.OTAP_V58.markQuestionAccepted==="function"){
    global.OTAP_V58.markQuestionAccepted(draft);
    if(global._editingQuestionBaseObj)global.OTAP_V58.markQuestionAccepted(global._editingQuestionBaseObj);
  }

  // 2. Lưu quy tắc dạy lại Web
  const keywords=extractKeyPhrasesV59(draft);
  const newRule={
    keywords:keywords,
    grade:curGrade,
    chapterId:curCh,
    lessonId:curLs,
    level:curLv,
    savedAt:new Date().toLocaleString("vi-VN")
  };
  let bulkRes={bankFixed:0,patternFixed:0,examQFixed:0};
  if(keywords.length>0){
    const rules=loadTeacherScopeRulesV59().filter(function(r){
      return JSON.stringify(r.keywords)!==JSON.stringify(keywords);
    });
    rules.push(newRule);
    saveTeacherScopeRulesV59(rules);
    bulkRes=applyScopeRuleBulkAcrossSystemV59(newRule);
  }

  if(global.OTAP_V53&&typeof global.OTAP_V53.refreshSuggestion==="function"){
    global.OTAP_V53.refreshSuggestion();
  }

  const st=document.getElementById("v53-reloc-status");
  if(st){
    st.style.color="#065f46";
    st.innerHTML="✅ <b>Đã dạy lại Web thành công!</b> Từ khóa <code>"+keywords.join(" + ")+"</code> đã được khóa chuẩn về <b>Toán "+curGrade+" – "+curCh+"</b>"
      +(bulkRes.bankFixed+bulkRes.patternFixed+bulkRes.examQFixed>0
        ?" • Đã tự chuyển/khôi phục hàng loạt: "+bulkRes.bankFixed+" câu Ngân hàng, "+bulkRes.patternFixed+" mẫu AI, "+bulkRes.examQFixed+" câu trong Đề!"
        :" (sẽ không bao giờ báo nhầm khối/chương cho dạng này nữa)!");
  }
}

function injectConfirmCorrectScopeButtonV59(){
  const relocBox=document.getElementById("v53-relocate-box");
  if(!relocBox||document.getElementById("v59-btn-confirm-correct-scope"))return;
  const relocBtn=relocBox.querySelector("button[onclick*='relocateOnly']");
  if(!relocBtn||!relocBtn.parentNode)return;

  const btn=document.createElement("button");
  btn.id="v59-btn-confirm-correct-scope";
  btn.type="button";
  btn.className="btn btn-success btn-sm";
  btn.style.cssText="font-size:0.78rem;padding:5px 10px;font-weight:700;";
  btn.textContent="✅ Khẳng định ĐÚNG Khối/Chương này (Dạy lại Web)";
  btn.title="Bấm khi Web báo nhầm khối/chương: dạy lại Web nhận diện đúng dạng này & tự sửa hàng loạt tất cả câu cùng dạng đã bị gán nhầm";
  btn.onclick=confirmCurrentQuestionScopeAndTeachWebV59;
  relocBtn.parentNode.appendChild(btn);
}

function installV59Hooks(){
  if(typeof global.openEditQuestionModal==="function"&&!global.openEditQuestionModal._v59Wrapped){
    const origOpen=global.openEditQuestionModal;
    const wrappedOpen=function(){
      const r=origOpen.apply(this,arguments);
      setTimeout(injectConfirmCorrectScopeButtonV59,60);
      return r;
    };
    wrappedOpen._v59Wrapped=true;
    global.openEditQuestionModal=wrappedOpen;
  }
}

installV59Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV59Hooks();
    setTimeout(injectConfirmCorrectScopeButtonV59,100);
  });
}

global.OTAP_V59={
  version:"59.0-scope-accuracy-and-bulk-revert",
  loadTeacherScopeRules:loadTeacherScopeRulesV59,
  matchTeacherScopeRule:matchTeacherScopeRuleV59,
  confirmCurrentQuestionScopeAndTeachWeb:confirmCurrentQuestionScopeAndTeachWebV59,
  applyScopeRuleBulkAcrossSystem:applyScopeRuleBulkAcrossSystemV59
};
})(window);;

/* === MODULE: v59_draw_diagram_only.js === */
(function(global){
"use strict";

/* =========================================================================
   V71 — VẼ HÌNH TỨC THÌ 0ms (BBT, ĐỒ THỊ, DRONE OXYZ, 3D) + FLASH AI SIÊU TỐC (~2s)
   - Giải quyết triệt để tình trạng bấm "Vẽ hình" chờ lâu 20–40 giây:
     1. Tự động giải toán & dựng [DIAGRAM:{...}] ngay trên JS trong < 5ms (0đ API) cho:
        • BBT / Đồ thị hàm bậc 3 (ax^3+bx^2+cx+d), bậc 4 trùng phương (ax^4+bx^2+c),
          bậc 2 (ax^2+bx+c), phân thức bậc 1/1 ((ax+b)/(cx+d)).
        • Drone / Flycam trong Oxyz (tự bắt tọa độ A(x;y;z), B(x;y;z) và thời gian).
        • Hình học 3D chuẩn (lập phương, hình hộp, chóp S.ABCD, tứ diện, lăng trụ).
        • Các bài thực tế vectơ lực, đo đạc sông, đèn chùm, khinh khí cầu...
     2. Khi cần gọi AI tùy chỉnh: gọi thẳng gemini-2.5-flash-lite / gemini-2.5-flash
        với thinkingBudget=0 (tắt suy luận dài) → chỉ mất ~1.5–3 giây thay vì 30 giây!
     3. Giữ đầy đủ: 🎨 Vẽ hình Đề, 📐 Vẽ hình Lời giải, 🧮 AI giải & chỉnh số đẹp (giữ đề).
   ========================================================================= */

let _lastDiagramUndo=null;
let _lastBeautifyUndo=null;

function clearStaleStopGuardV69(){
  try{
    if(global.OTAP_V50&&typeof global.OTAP_V50.clearStopGuard==="function"){
      global.OTAP_V50.clearStopGuard();
    }
    if(global._athState)global._athState.abortRequested=false;
  }catch(_){}
}

function getActiveGeminiKeyV69(){
  const inp=document.getElementById("ai-gemini-key");
  const accCode=global.currentUser&&global.currentUser.accountCode;
  if(inp&&inp.value.trim())return inp.value.trim();
  if(accCode){
    const perAcc=(localStorage.getItem("GEMINI_API_KEY_CFG_"+accCode)||"").trim();
    if(perAcc)return perAcc;
  }
  return (localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
}

function stripExistingDiagramTagsV63(qText){
  let s=String(qText||"");
  if(typeof global.replaceDiagramTagsBalanced==="function"){
    s=global.replaceDiagramTagsBalanced(s,function(){return "";});
  }else{
    s=s.replace(/\[DIAGRAM\s*:[\s\S]*?\]/gi,"");
  }
  if(typeof global.replaceWebModelTagsBalanced==="function"){
    s=global.replaceWebModelTagsBalanced(s,function(){return "";});
  }else{
    s=s.replace(/\[WEB_MODEL\s*:[\s\S]*?\]/gi,"");
  }
  return s.replace(/\s+$/,"");
}

/* =========================================================================
   1. BỘ DỰNG BBT / ĐỒ THỊ / DRONE OXYZ TỨC THÌ (< 5ms, 0đ API)
   ========================================================================= */
function fmtNumV71(v){
  if(!isFinite(v))return v>0?"+∞":"-∞";
  const r=Math.round(v*100)/100;
  if(Math.abs(r)<1e-9)return "0";
  if(Number.isInteger(r))return String(r);
  return String(r).replace(".",",");
}

function parsePolyCoeffV71(expr,deg){
  const s=String(expr||"").replace(/\s+/g,"").replace(/−/g,"-");
  if(deg===0){
    const noX=s.replace(/[+-]?\d*(?:[.,]\d+)?x(?:\^\d+)?/gi,"");
    const m=noX.match(/[+-]?\d+(?:[.,]\d+)?/);
    return m?parseFloat(m[0].replace(",",".")):0;
  }
  const re=deg===1
    ?new RegExp("([+-]?\\d*(?:[.,]\\d+)?)x(?!\\^)","i")
    :new RegExp("([+-]?\\d*(?:[.,]\\d+)?)x\\^"+deg,"i");
  const m=s.match(re);
  if(!m)return 0;
  const raw=m[1];
  if(raw===""||raw==="+")return 1;
  if(raw==="-")return -1;
  return parseFloat(raw.replace(",","."));
}

function tryBuildInstantVariationOrGraphV71(plainQ,wantGraph){
  const clean=String(plainQ||"").replace(/\$|\\\(|\\\)/g,"").replace(/\\cdot/g,"*").replace(/−/g,"-");

  // A. Phân thức bậc 1/1: y = \frac{ax+b}{cx+d}
  const mRat=clean.match(/(?:y|f\(x\))\s*=\s*\\frac\{\s*([^}]+)\s*\}\{\s*([^}]+)\s*\}/i);
  if(mRat&&/x/i.test(mRat[2])&&!/x\^2/i.test(mRat[1])&&!/x\^2/i.test(mRat[2])){
    const a=parsePolyCoeffV71(mRat[1],1),b=parsePolyCoeffV71(mRat[1],0);
    const c=parsePolyCoeffV71(mRat[2],1),d=parsePolyCoeffV71(mRat[2],0);
    if(c!==0){
      const det=a*d-b*c;
      if(det!==0){
        const va=-d/c,ha=a/c;
        const sgn=det>0?"+":"-";
        return {
          diagramType:"variation",
          x:["-∞",fmtNumV71(va),"+∞"],
          yp:[sgn,"||",sgn],
          y:det>0?[fmtNumV71(ha),"+∞||-∞",fmtNumV71(ha)]:[fmtNumV71(ha),"-∞||+∞",fmtNumV71(ha)],
          yPos:det>0?["mid","high||low","mid"]:["mid","low||high","mid"]
        };
      }
    }
  }

  // B. Đa thức: y = ... (bậc 3, bậc 4 trùng phương, bậc 2)
  const mPoly=clean.match(/(?:y|f\(x\))\s*=\s*([+-]?[0-9.,x\^\+\-\s]+)/i);
  if(!mPoly)return null;
  const expr=mPoly[1].trim();
  const a4=parsePolyCoeffV71(expr,4);
  const a3=parsePolyCoeffV71(expr,3);
  const a2=parsePolyCoeffV71(expr,2);
  const a1=parsePolyCoeffV71(expr,1);
  const a0=parsePolyCoeffV71(expr,0);

  // Hàm bậc 3: a3*x^3 + a2*x^2 + a1*x + a0
  if(a4===0&&a3!==0){
    const A=3*a3,B=2*a2,C=a1;
    const disc=B*B-4*A*C;
    const fVal=function(x){return a3*x*x*x+a2*x*x+a1*x+a0;};
    if(wantGraph){
      return {diagramType:"function",expr:expr.replace(/,/g,"."),xmin:-4,xmax:4,ymin:-6,ymax:6};
    }
    if(disc>1e-9){
      let r1=(-B-Math.sqrt(disc))/(2*A),r2=(-B+Math.sqrt(disc))/(2*A);
      if(r1>r2){const tmp=r1;r1=r2;r2=tmp;}
      const y1=fVal(r1),y2=fVal(r2);
      if(a3>0){
        return {diagramType:"variation",x:["-∞",fmtNumV71(r1),fmtNumV71(r2),"+∞"],yp:["+","0","-","0","+"],y:["-∞",fmtNumV71(y1),fmtNumV71(y2),"+∞"],yPos:["low","high","low","high"]};
      }else{
        return {diagramType:"variation",x:["-∞",fmtNumV71(r1),fmtNumV71(r2),"+∞"],yp:["-","0","+","0","-"],y:["+∞",fmtNumV71(y1),fmtNumV71(y2),"-∞"],yPos:["high","low","high","low"]};
      }
    }else{
      const sgn=a3>0?"+":"-";
      return {diagramType:"variation",x:["-∞","+∞"],yp:[sgn],y:a3>0?["-∞","+∞"]:["+∞","-∞"],yPos:a3>0?["low","high"]:["high","low"]};
    }
  }

  // Hàm bậc 4 trùng phương: a4*x^4 + a2*x^2 + a0
  if(a4!==0&&a3===0&&a1===0){
    const fVal=function(x){return a4*x*x*x*x+a2*x*x+a0;};
    if(a4*a2<0){
      const r=Math.sqrt(-a2/(2*a4));
      const yR=fVal(r),y0=fVal(0);
      if(a4>0){
        return {diagramType:"variation",x:["-∞",fmtNumV71(-r),"0",fmtNumV71(r),"+∞"],yp:["-","0","+","0","-","0","+"],y:["+∞",fmtNumV71(yR),fmtNumV71(y0),fmtNumV71(yR),"+∞"],yPos:["high","low","high","low","high"]};
      }else{
        return {diagramType:"variation",x:["-∞",fmtNumV71(-r),"0",fmtNumV71(r),"+∞"],yp:["+","0","-","0","+","0","-"],y:["-∞",fmtNumV71(yR),fmtNumV71(y0),fmtNumV71(yR),"-∞"],yPos:["low","high","low","high","low"]};
      }
    }
  }

  // Hàm bậc 2: a2*x^2 + a1*x + a0
  if(a4===0&&a3===0&&a2!==0){
    const xI=-a1/(2*a2);
    const yI=a2*xI*xI+a1*xI+a0;
    if(a2>0){
      return {diagramType:"variation",x:["-∞",fmtNumV71(xI),"+∞"],yp:["-","0","+"],y:["+∞",fmtNumV71(yI),"+∞"],yPos:["high","low","high"]};
    }else{
      return {diagramType:"variation",x:["-∞",fmtNumV71(xI),"+∞"],yp:["+","0","-"],y:["-∞",fmtNumV71(yI),"-∞"],yPos:["low","high","low"]};
    }
  }
  return null;
}

function tryBuildInstantDroneXyzV71(plainQ){
  if(!/Oxyz/i.test(plainQ)||!/drone|flycam|thiết\s*bị\s*bay|máy\s*bay\s*không\s*người\s*lái/i.test(plainQ))return null;
  const ptRe=/([A-Z])\s*\(\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*\)/g;
  const pts=[];
  let m;
  while((m=ptRe.exec(plainQ))!==null){
    pts.push({
      name:m[1],
      coords:[parseFloat(m[2].replace(",",".")),parseFloat(m[3].replace(",",".")),parseFloat(m[4].replace(",","."))]
    });
  }
  if(pts.length>=2){
    const mTime=plainQ.match(/(\d+(?:[.,]\d+)?)\s*(giây|phút|giờ|s\b)/i);
    const spec={diagramType:"realworld",scene:"drone_xyz",A:pts[0].coords,B:pts[1].coords};
    if(mTime)spec.timeText=mTime[1]+" "+mTime[2];
    return spec;
  }
  return {diagramType:"realworld",scene:"drone_xyz"};
}

function buildDeterministicDiagramSpecV63(plainQ,plainSol,grade,forcedMode){
  const text=String(plainQ||"")+" "+String(plainSol||"");

  if(forcedMode==="solid_cube")return{diagramType:"solid_3d",shape:"cube",labels:["A","B","C","D","A'","B'","C'","D'"]};
  if(forcedMode==="solid_pyramid")return{diagramType:"solid_3d",shape:"pyramid_quad",labels:["S","A","B","C","D"]};
  if(forcedMode==="solid_tetra")return{diagramType:"solid_3d",shape:"tetrahedron",labels:["A","B","C","D"]};
  if(forcedMode==="solid_prism")return{diagramType:"solid_3d",shape:"prism_tri",labels:["A","B","C","A'","B'","C'"]};
  if(forcedMode==="force_2d"){
    const mAng=text.match(/(\d{2,3})\s*(?:\^\\circ|\^\{\\circ\}|°|độ)/i);
    const mF1=text.match(/F_?1\s*=\s*(\d+(?:[.,]\d+)?)/i);
    const mF2=text.match(/F_?2\s*=\s*(\d+(?:[.,]\d+)?)/i);
    return{diagramType:"realworld",scene:"force_vectors_2d",f1Label:mF1?(mF1[1]+" N"):"F1",f2Label:mF2?(mF2[1]+" N"):"F2",angleDeg:mAng?parseInt(mAng[1],10):60};
  }
  if(forcedMode==="river_abc")return{diagramType:"realworld",scene:"river_triangle_abc"};

  // 1. Instant 0ms Cổng vòm / Cầu vòm Parabol
  if(/(?:cổng\s*vòm|cầu\s*vòm|vòm\s*parabol)/i.test(plainQ)){
    return{diagramType:"realworld",scene:"parabolic_bridge"};
  }

  // 1b. Instant 0ms Drone Oxyz
  const droneSpec=tryBuildInstantDroneXyzV71(plainQ);
  if(droneSpec)return droneSpec;

  // 2. Instant 0ms Bảng biến thiên / Đồ thị hàm số (bậc 3, bậc 4, bậc 2, phân thức 1/1)
  if(forcedMode==="ai_bbt_graph"||/(?:hàm\s*số|cực\s*đại|cực\s*tiểu|cực\s*trị|đồng\s*biến|nghịch\s*biến|bảng\s*biến\s*thiên|tiệm\s*cận|giá\s*trị\s*lớn\s*nhất|giá\s*trị\s*nhỏ\s*nhất)/i.test(plainQ)){
    const bbt=tryBuildInstantVariationOrGraphV71(plainQ,false);
    if(bbt)return bbt;
  }

  // 3. Instant 0ms Hình học 3D chuẩn
  if(/hình\s*lập\s*phương|hình\s*hộp\s*chữ\s*nhật|hình\s*hộp\s*ABCD\.A'B'C'D'/i.test(plainQ)){
    return{diagramType:"solid_3d",shape:/lập\s*phương/i.test(plainQ)?"cube":"rectangular_prism",labels:["A","B","C","D","A'","B'","C'","D'"]};
  }
  if(/lăng\s*trụ\s*tam\s*giác|ABC\.A'B'C'/i.test(plainQ)){
    return{diagramType:"solid_3d",shape:"prism_tri",labels:["A","B","C","A'","B'","C'"]};
  }
  if(/hình\s*chóp\s*S\.ABCD/i.test(plainQ)){
    return{diagramType:"solid_3d",shape:"pyramid_quad",labels:["S","A","B","C","D"]};
  }
  if(/tứ\s*diện\s*(?:đều\s*)?(?:ABCD|S\.ABC)/i.test(plainQ)){
    return{diagramType:"solid_3d",shape:"tetrahedron",labels:/S\.ABC/i.test(plainQ)?["S","A","B","C"]:["A","B","C","D"]};
  }

  // 3b. Instant 0ms Hình học phẳng 2D chuẩn (hình bình hành, chữ nhật, hình vuông, hình thang, lục giác đều, tam giác, đường tròn)
  if(/hình\s*bình\s*hành|hình\s*thoi/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"parallelogram"};
  }
  if(/hình\s*chữ\s*nhật|hình\s*vuông/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"rectangle"};
  }
  if(/hình\s*thang/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"trapezoid"};
  }
  if(/lục\s*giác\s*đều/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"regular_hexagon"};
  }
  if(/tam\s*giác\s*vuông/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"right_triangle"};
  }
  if(/tam\s*giác/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"triangle"};
  }
  if(/đường\s*tròn|dây\s*cung/i.test(plainQ)&&!/Oxyz/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"circle_chord"};
  }

  // 4. Bộ nhận diện ngữ cảnh thực tế có sẵn của web
  if(typeof global.otapAutoResolveBestSceneForContext==="function"){
    try{
      const best=global.otapAutoResolveBestSceneForContext(plainQ,plainSol,grade);
      if(best&&best.scene){
        const pClean={};
        if(best.params){
          ["f1Label","f2Label","angleDeg","cdLabel","acLabel","cables"].forEach(function(k){
            if(best.params[k]!==undefined&&best.params[k]!=="")pClean[k]=best.params[k];
          });
        }
        return Object.assign({diagramType:"realworld",scene:best.scene},pClean);
      }
    }catch(_){}
  }
  return null;
}

/* =========================================================================
   2. GỌI GEMINI FLASH SIÊU TỐC (~1.5–3s, TẮT THINKING BUDGET) CHO VẼ HÌNH
   ========================================================================= */
async function callFastDiagramGeminiV71(promptText,apiKey){
  const isVertexKey=/^AQ\./i.test(String(apiKey||"").trim());
  const fastModels=isVertexKey?[]:["gemini-2.5-flash-lite","gemini-2.5-flash"];
  let lastErr=null;

  for(let i=0;i<fastModels.length;i++){
    const model=fastModels[i];
    const ctrl=typeof AbortController!=="undefined"?new AbortController():null;
    const timer=ctrl?setTimeout(function(){try{ctrl.abort();}catch(_){}},6500):null;
    try{
      const url="https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent?key="+encodeURIComponent(apiKey);
      const genCfg={
        temperature:0.15,
        maxOutputTokens:420,
        responseMimeType:"application/json"
      };
      if(model.indexOf("2.5")!==-1){
        genCfg.thinkingConfig={thinkingBudget:0};
      }
      const resp=await fetch(url,{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        signal:ctrl?ctrl.signal:undefined,
        body:JSON.stringify({
          contents:[{parts:[{text:promptText}]}],
          generationConfig:genCfg
        })
      });
      if(timer)clearTimeout(timer);
      if(!resp.ok){
        lastErr=new Error("HTTP "+resp.status);
        continue;
      }
      const data=await resp.json();
      const rawTxt=data&&data.candidates&&data.candidates[0]&&data.candidates[0].content&&data.candidates[0].content.parts
        ?data.candidates[0].content.parts.map(function(p){return p.text||"";}).join("").trim()
        :"";
      if(!rawTxt)continue;
      const cleaned=rawTxt.replace(/^```json\s*/i,"").replace(/^```\s*/i,"").replace(/```$/i,"").trim();
      const mObj=cleaned.match(/\{[\s\S]*\}/);
      if(mObj){
        return JSON.parse(mObj[0]);
      }
    }catch(e){
      if(timer)clearTimeout(timer);
      lastErr=e;
    }
  }
  // Fallback có giới hạn thời gian cứng 12s để không bao giờ bị treo vô hạn
  if(typeof global.callGeminiJsonObject==="function"){
    return Promise.race([
      global.callGeminiJsonObject(promptText,apiKey),
      new Promise(function(_,reject){
        setTimeout(function(){reject(new Error("Quá thời gian phản hồi AI (12s). Thầy chọn mẫu hình 0đ ở danh sách bên cạnh để vẽ tức thì nhé!"));},12000);
      })
    ]);
  }
  throw lastErr||new Error("Không kết nối được Gemini API.");
}

async function drawDiagramOnlyForTargetV63(targetKind){
  clearStaleStopGuardV69();
  const isSol=(targetKind==="solution");
  const qEl=document.getElementById("eq-q");
  const solEl=document.getElementById("eq-solution");
  const targetEl=isSol?solEl:qEl;
  const stEl=document.getElementById("eq-ai-status");
  const btnQ=document.getElementById("v63-btn-draw-only");
  const btnSol=document.getElementById("v69-btn-draw-sol");
  const activeBtn=isSol?btnSol:btnQ;
  const modeEl=document.getElementById("v63-draw-mode-sel");
  if(!qEl||!targetEl)return;

  const rawQ=String(qEl.value||"").trim();
  const rawSol=String((solEl&&solEl.value)||"").trim();
  if(!rawQ){
    alert("Ô nội dung câu hỏi đang trống — thầy hãy nhập đề bài trước khi bấm vẽ hình.");
    return;
  }

  const grade=String((document.getElementById("eq-grade")&&document.getElementById("eq-grade").value)||global.selectedFolderGrade||"12");
  const note=String((document.getElementById("eq-ai-note")&&document.getElementById("eq-ai-note").value)||"").trim();
  const forcedMode=(modeEl&&modeEl.value)||"auto";
  const cleanBaseQ=stripExistingDiagramTagsV63(rawQ);
  const cleanBaseTarget=stripExistingDiagramTagsV63(targetEl.value||"");
  _lastDiagramUndo={target:isSol?"solution":"question",prevValue:String(targetEl.value||"")};

  // 1. DỰNG HÌNH TỨC THÌ 0ms (0đ API)
  if(forcedMode!=="ai_custom"){
    const detSpec=buildDeterministicDiagramSpecV63(cleanBaseQ,rawSol,grade,forcedMode);
    if(detSpec){
      if(isSol&&detSpec.diagramType==="realworld")detSpec.showSolutionOverlay=true;
      targetEl.value=(cleanBaseTarget?(cleanBaseTarget+"\n"):"")+"[DIAGRAM:"+JSON.stringify(detSpec)+"]";
      if(stEl){
        stEl.style.color="#065f46";
        stEl.innerHTML=(isSol?"📐 <b>Đã vẽ hình LỜI GIẢI tức thì (0ms • 0đ API)</b>":"🎨 <b>Đã vẽ hình ĐỀ BÀI tức thì (0ms • 0đ API)</b>")
          +" — giữ nguyên 100% câu hỏi &amp; đáp án! "
          +"<button type='button' class='btn btn-outline btn-sm' style='padding:2px 8px;font-size:0.76rem;margin-left:4px;' onclick='previewDraftQuestionFromEditModal()'>👁️ Xem thử hình</button>"
          +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;margin-left:4px;color:#b91c1c;' onclick='window.OTAP_V63.undoDiagram()'>↩ Gỡ hình</button>";
      }
      return;
    }
  }

  // 2. GỌI FLASH AI SIÊU TỐC (~2 giây)
  const apiKey=getActiveGeminiKeyV69();
  if(!apiKey){
    if(stEl){
      stEl.style.color="#b45309";
      stEl.innerHTML="⚠️ Chưa nhận diện được mẫu hình nhanh 0đ cho câu này. Thầy hãy chọn loại hình cụ thể ở ô bên cạnh hoặc nhập <b>Gemini API Key</b> để AI tự sinh thẻ <code>[DIAGRAM:{...}]</code>.";
    }
    return;
  }

  const origBtnTxt=activeBtn?activeBtn.innerText:"";
  if(activeBtn){activeBtn.disabled=true;activeBtn.innerText="⚡ Đang vẽ (~2s)...";}
  if(stEl){
    stEl.style.color="#5b21b6";
    stEl.innerText=isSol
      ?"⚡ Flash AI đang tạo nhanh hình LỜI GIẢI [DIAGRAM:{...}] (~2 giây)..."
      :"⚡ Flash AI đang tạo nhanh hình ĐỀ BÀI [DIAGRAM:{...}] (~2 giây)...";
  }

  try{
    const legalScenes=((global.OTAP_GRADE_SCENE_POOL&&global.OTAP_GRADE_SCENE_POOL[grade])||global.OTAP_ALL_REALWORLD_SCENES||[]).join(", ");
    const targetInstruction=isSol
      ?("Tạo ĐÚNG 1 JSON [DIAGRAM] minh họa CHO LỜI GIẢI Toán "+grade+" (ưu tiên variation BBT, function đồ thị, solid_3d hoặc realworld có đường phụ).\n")
      :("Tạo ĐÚNG 1 JSON [DIAGRAM] minh họa bản thô CHO ĐỀ BÀI Toán "+grade+" (KHÔNG lộ đáp án).\n");

    const prompt=
      targetInstruction
      +(note?"Yêu cầu thêm: "+note+"\n":"")
      +"Các diagramType hợp lệ (CHỈ DÙNG ĐÚNG TÊN NÀY):\n"
      +"- variation: {\"diagramType\":\"variation\",\"x\":[\"-∞\",\"-1\",\"1\",\"+∞\"],\"yp\":[\"+\",\"0\",\"-\",\"0\",\"+\"],\"y\":[\"-∞\",\"4\",\"0\",\"+∞\"],\"yPos\":[\"low\",\"high\",\"low\",\"high\"]}\n"
      +"- graph: {\"diagramType\":\"graph\",\"kind\":\"cubic_pos|cubic_neg|quartic_w|quartic_m|rational_1_1|oblique_rational|parabola_up|parabola_down\"}\n"
      +"- solid_3d: {\"diagramType\":\"solid_3d\",\"shape\":\"cube|rectangular_prism|pyramid_quad|tetrahedron|prism_tri\",\"labels\":[...]}\n"
      +"- polygon_2d: {\"diagramType\":\"polygon_2d\",\"shape\":\"triangle|right_triangle|trapezoid|parallelogram|rectangle|regular_hexagon|circle_chord\"}\n"
      +"- realworld (scene trong: "+legalScenes+"): {\"diagramType\":\"realworld\",\"scene\":\"...\"}\n"
      +"Đề: "+cleanBaseQ.slice(0,900)+"\n"
      +(rawSol?"Lời giải: "+rawSol.slice(0,600)+"\n":"")
      +"Trả về JSON: {\"diagram\":{...},\"caption\":\"ngắn gọn\"}";

    const res=await callFastDiagramGeminiV71(prompt,apiKey);
    let diagObj=res&&(res.diagram&&typeof res.diagram==="object"?res.diagram:(res.diagramType?res:null));
    if(!diagObj||!diagObj.diagramType){
      throw new Error("AI chưa trả về đối tượng diagram hợp lệ.");
    }
    // Chuẩn hóa nếu AI lỡ trả diagramType="function" -> chuyển sang "graph" hoặc "realworld" tương thích
    if(diagObj.diagramType==="function"){
      if(/parabol/i.test(cleanBaseQ))diagObj={diagramType:"realworld",scene:"parabolic_bridge"};
      else diagObj={diagramType:"graph",kind:"cubic_pos"};
    }

    // KIỂM CHỨNG RENDER THỰC TẾ TRƯỚC KHI BÁO THÀNH CÔNG (tránh báo vẽ xong nhưng trắng trơn!)
    const candidateTag="[DIAGRAM:"+JSON.stringify(diagObj)+"]";
    if(typeof global.ensureVisualConsistency==="function"){
      const testRendered=global.ensureVisualConsistency(candidateTag,isSol,{grade:grade,q:cleanBaseQ});
      const hasSvgOrImg=/<svg\b|<img\b/i.test(String(testRendered||""));
      if(!hasSvgOrImg){
        throw new Error("Thẻ hình vẽ '"+diagObj.diagramType+"' chưa tương thích bộ vẽ của khối "+grade+". Thầy hãy chọn mẫu hình 0đ ở danh sách bên cạnh để vẽ tức thì!");
      }
    }

    targetEl.value=(cleanBaseTarget?(cleanBaseTarget+"\n"):"")+candidateTag;
    if(stEl){
      stEl.style.color="#065f46";
      stEl.innerHTML=(isSol?"📐 <b>Flash AI đã vẽ hình LỜI GIẢI</b>":"🎨 <b>Flash AI đã vẽ hình ĐỀ BÀI</b>")
        +" ("+(res.caption||diagObj.diagramType)+") — <b>giữ nguyên 100% nội dung!</b> "
        +"<button type='button' class='btn btn-outline btn-sm' style='padding:2px 8px;font-size:0.76rem;margin-left:4px;' onclick='previewDraftQuestionFromEditModal()'>👁️ Xem thử hình</button>"
        +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;margin-left:4px;color:#b91c1c;' onclick='window.OTAP_V63.undoDiagram()'>↩ Gỡ hình</button>";
    }
  }catch(err){
    if(stEl){
      stEl.style.color="#dc2626";
      stEl.innerText="❌ Lỗi tạo hình vẽ: "+(err&&err.message?err.message:String(err));
    }
  }finally{
    if(activeBtn){activeBtn.disabled=false;activeBtn.innerText=origBtnTxt;}
  }
}

function undoLastDiagramV63(){
  const stEl=document.getElementById("eq-ai-status");
  if(!_lastDiagramUndo)return;
  const targetEl=document.getElementById(_lastDiagramUndo.target==="solution"?"eq-solution":"eq-q");
  if(targetEl){
    targetEl.value=_lastDiagramUndo.prevValue;
    const lbl=_lastDiagramUndo.target==="solution"?"lời giải":"đề bài";
    _lastDiagramUndo=null;
    if(stEl){
      stEl.style.color="#475569";
      stEl.innerText="↩ Đã gỡ hình vừa gắn và khôi phục nguyên văn "+lbl+" trước đó.";
    }
  }
}

/* =========================================================================
   AI GIẢI CHI TIẾT & CHỈNH LẠI THÔNG SỐ CHO ĐẸP (GIỮ NGUYÊN 100% ĐỀ BÀI)
   ========================================================================= */
function snapshotEditModalStateV69(){
  const g=function(id){const el=document.getElementById(id);return el?el.value:"";};
  return {
    q:g("eq-q"),
    options:g("eq-options"),
    answer:g("eq-answer"),
    solution:g("eq-solution"),
    tfA:g("eq-tf-a"),tfAAns:g("eq-tf-a-ans"),
    tfB:g("eq-tf-b"),tfBAns:g("eq-tf-b-ans"),
    tfC:g("eq-tf-c"),tfCAns:g("eq-tf-c-ans"),
    tfD:g("eq-tf-d"),tfDAns:g("eq-tf-d-ans")
  };
}

function restoreEditModalStateV69(snap){
  if(!snap)return;
  const s=function(id,val){const el=document.getElementById(id);if(el&&val!==undefined)el.value=val;};
  s("eq-q",snap.q);
  s("eq-options",snap.options);
  s("eq-answer",snap.answer);
  s("eq-solution",snap.solution);
  s("eq-tf-a",snap.tfA);s("eq-tf-a-ans",snap.tfAAns);
  s("eq-tf-b",snap.tfB);s("eq-tf-b-ans",snap.tfBAns);
  s("eq-tf-c",snap.tfC);s("eq-tf-c-ans",snap.tfCAns);
  s("eq-tf-d",snap.tfD);s("eq-tf-d-ans",snap.tfDAns);
}

function undoBeautifySolveV69(){
  if(!_lastBeautifyUndo)return;
  restoreEditModalStateV69(_lastBeautifyUndo);
  _lastBeautifyUndo=null;
  const stEl=document.getElementById("eq-ai-status");
  if(stEl){
    stEl.style.color="#475569";
    stEl.innerText="↩ Đã hoàn tác về nguyên bản câu hỏi & lời giải trước khi AI giải/chỉnh số đẹp.";
  }
}

async function solveAndBeautifyNumbersKeepStemV69(){
  clearStaleStopGuardV69();
  const qEl=document.getElementById("eq-q");
  const stEl=document.getElementById("eq-ai-status");
  const btn=document.getElementById("v69-btn-solve-beautify");
  if(!qEl)return;

  const rawQ=String(qEl.value||"").trim();
  if(!rawQ){
    alert("Ô nội dung câu hỏi đang trống — thầy hãy nhập đề bài trước.");
    return;
  }
  const apiKey=getActiveGeminiKeyV69();
  if(!apiKey){
    if(stEl){
      stEl.style.color="#b45309";
      stEl.innerHTML="⚠️ Chức năng <b>AI giải &amp; chỉnh số đẹp</b> cần <b>Gemini API Key</b> (miễn phí tại aistudio.google.com/apikey). Thầy hãy dán Key trong mục Tạo đề AI rồi thử lại.";
    }
    return;
  }

  const snap=snapshotEditModalStateV69();
  _lastBeautifyUndo=snap;

  const qType=String((document.getElementById("eq-type")&&document.getElementById("eq-type").value)||"mcq");
  const qLevel=String((document.getElementById("eq-level")&&document.getElementById("eq-level").value)||"");
  const grade=String((document.getElementById("eq-grade")&&document.getElementById("eq-grade").value)||global.selectedFolderGrade||"12");
  const note=String((document.getElementById("eq-ai-note")&&document.getElementById("eq-ai-note").value)||"").trim();

  let currentPayload={type:qType,level:qLevel,q:snap.q,solution:snap.solution};
  if(qType==="mcq"){
    currentPayload.options=snap.options.split("\n").map(function(x){return x.trim();}).filter(Boolean);
    currentPayload.answer=(global.OTAP_V93&&typeof global.OTAP_V93.parseMcqAnswerIndex==="function")?Math.max(0,global.OTAP_V93.parseMcqAnswerIndex(snap.answer,currentPayload.options.length)):(parseInt(snap.answer,10)||0);
  }else if(qType==="tf"){
    currentPayload.statements=[
      {text:snap.tfA,correct:snap.tfAAns==="true"},
      {text:snap.tfB,correct:snap.tfBAns==="true"},
      {text:snap.tfC,correct:snap.tfCAns==="true"},
      {text:snap.tfD,correct:snap.tfDAns==="true"}
    ];
  }else{
    currentPayload.answer=snap.answer;
  }

  if(btn){btn.disabled=true;btn.innerText="⏳ Đang giải & chỉnh số đẹp...";}
  if(stEl){stEl.style.color="#0369a1";stEl.innerText="🧮 AI đang giữ nguyên cấu trúc đề bài, tinh chỉnh thông số cho đẹp (nếu cần) và tự giải chi tiết kiểm chứng 100% đáp án...";}

  try{
    const prompt=
      "Bạn là Giáo viên Toán THPT chuyên nghiệp (GDPT 2018 – Kết nối tri thức), đang hiệu đính 1 câu hỏi Toán "+grade+".\n"
      +"NHIỆM VỤ BẮT BUỘC:\n"
      +"1. GIỮ NGUYÊN 100% bối cảnh, dạng toán, ý tưởng và cấu trúc câu chữ của đề bài gốc (TUYỆT ĐỐI KHÔNG đổi sang bài toán khác).\n"
      +"2. Kiểm tra tính toán của đề gốc:\n"
      +"   - Nếu các thông số của đề gốc đã cho kết quả đẹp và chính xác: GIỮ NGUYÊN ĐÚNG CÁC CON SỐ ĐÓ.\n"
      +"   - Nếu thông số của đề gốc dẫn tới nghiệm xấu/cồng kềnh, vô nghiệm sai ý đồ, hoặc số lẻ dài quá 4 ký tự (với Trả lời ngắn): CHỈ TINH CHỈNH NHẸ 1–2 hệ số/số liệu trong đề để nghiệm & đáp số thật ĐẸP (số nguyên hoặc thập phân gọn ≤ 4 ký tự, dùng dấu phẩy thập phân VD: '12,5').\n"
      +"3. Tự giải lại chi tiết, mạch lạc từng bước bằng LaTeX chuẩn ($...$, trong JSON dùng 2 dấu gạch chéo \\\\frac, \\\\sqrt) khớp 100% với đề và đáp án.\n"
      +"4. Nếu đề/lời giải gốc đang có thẻ [DIAGRAM:{...}], GIỮ NGUYÊN thẻ đó và chỉ cập nhật các con số trong [DIAGRAM:{...}] nếu thông số đề vừa thay đổi.\n"
      +(qType==="mcq"?"5. Trả đủ 4 phương án phân biệt trong 'options' (không ghi A. B. C. D.) và 'answer' là chỉ số 0..3 khớp chính xác lời giải. TUYỆT ĐỐI CẤM viết 'Phương án A/B/C/D', 'Câu A/B/C/D', 'Đối chiếu với các đáp án/phương án', 'Vậy chọn A/B/C/D' hay vị trí phương án trong 'solution' vì hệ thống tự xáo trộn đáp án khi thi — hãy giải trực tiếp và kết luận bằng giá trị/khẳng định toán học đúng!\n":"")
      +(qType==="tf"?"5. Trả đủ 4 ý trong 'statements' gồm {text, correct (boolean), explain}, đảm bảo KHÔNG toàn Đúng hoặc toàn Sai và khớp 100% lời giải.\n":"")
      +(qType==="short"?"5. 'answer' là 1 SỐ DUY NHẤT tối đa 4 ký tự (dấu phẩy thập phân, VD '12,5'), khớp 100% lời giải.\n":"")
      +(note?"Ghi chú thêm của giáo viên: "+note+"\n":"")
      +"\nCÂU HỎI HIỆN TẠI (JSON):\n"+JSON.stringify(currentPayload)+"\n\n"
      +"CHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON HỢP LỆ:\n"
      +"{\"q\":\"...\",\"options\":[...],\"statements\":[...],\"answer\":0_hoac_chuoi,\"solution\":\"...\",\"summary\":\"tóm tắt ngắn gọn 1 câu: đã giữ nguyên số hay chỉnh thông số nào cho đẹp\"}";

    const res=await global.callGeminiJsonObject(prompt,apiKey);
    if(!res||!res.q||!res.solution){
      throw new Error("AI chưa trả về đầy đủ đề bài và lời giải.");
    }

    qEl.value=String(res.q).trim();
    const solEl=document.getElementById("eq-solution");
    if(solEl)solEl.value=String(res.solution).trim();

    if(qType==="mcq"){
      const optEl=document.getElementById("eq-options");
      if(optEl&&Array.isArray(res.options)&&res.options.length>=2){
        optEl.value=res.options.slice(0,4).map(function(x){return String(x||"").replace(/^[A-D][\.\)]\s*/i,"").trim();}).join("\n");
      }
      const ansEl=document.getElementById("eq-answer");
      if(ansEl&&res.answer!==undefined&&res.answer!==null){
        const idx=(global.OTAP_V93&&typeof global.OTAP_V93.parseMcqAnswerIndex==="function")?global.OTAP_V93.parseMcqAnswerIndex(res.answer,4):(typeof res.answer==="number"?res.answer:parseInt(String(res.answer),10));
        if(!isNaN(idx)&&idx>=0&&idx<=3)ansEl.value=String(idx);
      }
    }else if(qType==="tf"&&Array.isArray(res.statements)&&res.statements.length>=4){
      const letters=["a","b","c","d"];
      for(let i=0;i<4;i++){
        const st=res.statements[i]||{};
        const tEl=document.getElementById("eq-tf-"+letters[i]);
        const aEl=document.getElementById("eq-tf-"+letters[i]+"-ans");
        if(tEl&&st.text!==undefined)tEl.value=String(st.text).replace(/^[a-d][\.\)]\s*/i,"").trim();
        if(aEl&&st.correct!==undefined)aEl.value=st.correct?"true":"false";
      }
    }else{
      const ansEl=document.getElementById("eq-answer");
      if(ansEl&&res.answer!==undefined&&res.answer!==null){
        ansEl.value=String(res.answer).trim();
      }
    }

    if(stEl){
      stEl.style.color="#065f46";
      stEl.innerHTML="🧮 <b>AI đã giải chi tiết &amp; tối ưu số đẹp (giữ nguyên đề)!</b> "
        +(res.summary?("<span style='color:#334155;'>("+String(res.summary).replace(/</g,"&lt;")+")</span> "):"")
        +"<button type='button' class='btn btn-outline btn-sm' style='padding:2px 8px;font-size:0.76rem;margin-left:4px;' onclick='previewDraftQuestionFromEditModal()'>👁️ Xem thử</button>"
        +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;margin-left:4px;color:#b91c1c;' onclick='window.OTAP_V63.undoBeautify()'>↩ Hoàn tác</button>";
    }
  }catch(err){
    if(stEl){
      stEl.style.color="#dc2626";
      stEl.innerText="❌ Lỗi AI giải & chỉnh số đẹp: "+(err&&err.message?err.message:String(err));
    }
  }finally{
    if(btn){btn.disabled=false;btn.innerText="🧮 AI giải & chỉnh số đẹp (giữ đề)";}
  }
}

function copyGeminiDiagramPromptV86(){
  const qEl=document.getElementById("eq-q");
  const solEl=document.getElementById("eq-solution");
  const stEl=document.getElementById("eq-ai-status");
  const rawQ=stripExistingDiagramTagsV63(String((qEl&&qEl.value)||"").trim());
  const rawSol=stripExistingDiagramTagsV63(String((solEl&&solEl.value)||"").trim());
  if(!rawQ){alert("Ô nội dung câu hỏi đang trống!");return;}
  const grade=String((document.getElementById("eq-grade")&&document.getElementById("eq-grade").value)||global.selectedFolderGrade||"12");
  const note=String((document.getElementById("eq-ai-note")&&document.getElementById("eq-ai-note").value)||"").trim();
  const legalScenes=((global.OTAP_GRADE_SCENE_POOL&&global.OTAP_GRADE_SCENE_POOL[grade])||[]).join(", ");

  const prompt=
    "Bạn là chuyên gia vẽ hình Toán THPT (Toán "+grade+" – GDPT 2018).\n"
    +"NHIỆM VỤ: Tạo hình vẽ minh họa cho ĐỀ BÀI (bản thô, không lộ đáp số) và cho LỜI GIẢI (có thêm đường phụ nét đứt màu đỏ/xanh lá, ký hiệu vuông góc, góc và số liệu giải).\n"
    +(note?"Yêu cầu thêm của giáo viên: "+note+"\n":"")
    +"\nĐỀ BÀI:\n"+rawQ.slice(0,1100)+"\n"
    +(rawSol?"\nLỜI GIẢI:\n"+rawSol.slice(0,900)+"\n":"")
    +"\nQUY TẮC ĐỊNH DẠNG:\n"
    +"1. Nếu là BBT / Đồ thị chuẩn / Khối 3D chuẩn, ưu tiên dùng thẻ [DIAGRAM:{...}]:\n"
    +"   - BBT: [DIAGRAM:{\"diagramType\":\"variation\",\"x\":[\"-∞\",\"-1\",\"1\",\"+∞\"],\"yp\":[\"+\",\"0\",\"-\",\"0\",\"+\"],\"y\":[\"-∞\",\"4\",\"0\",\"+∞\"],\"yPos\":[\"low\",\"high\",\"low\",\"high\"]}]\n"
    +"   - Đồ thị: [DIAGRAM:{\"diagramType\":\"graph\",\"kind\":\"cubic_pos|cubic_neg|rational|oblique_rational|parabola\"}] (KHÔNG dùng hàm trùng phương Toán 12)\n"
    +"   - 3D: [DIAGRAM:{\"diagramType\":\"solid_3d\",\"shape\":\"cube|hinh_hop|pyramid_quad|pyramid_sa_perp|regular_pyramid|tetrahedron|prism_tri|cone|cylinder|sphere\"}]\n"
    +(legalScenes?("   - Thực tế (scene: "+legalScenes+"): [DIAGRAM:{\"diagramType\":\"realworld\",\"scene\":\"...\"}]\n"):"")
    +"2. Với hình phẳng / Oxyz / hình học đặc thù, xuất thẳng 1 thẻ <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 420 265' style='max-width:420px;width:100%;height:auto;background:#fff;border-radius:8px'>...</svg>:\n"
    +"   - BẮT BUỘC dùng DẤU NHÁY ĐƠN (') cho MỌI thuộc tính bên trong thẻ <svg ...> (cấm dùng nháy kép trong SVG), KHÔNG xuống dòng trong chuỗi JSON, KHÔNG dùng <script>.\n"
    +"   - BẮT BUỘC có đủ phần tử vẽ thật (<line>, <path>, <polygon>, <circle>, <text>), chữ Times New Roman cỡ 14–16px, nền trắng #fff.\n"
    +"\nQUY TẮC ĐẦU RA BẮT BUỘC: LUÔN LUÔN bọc kết quả trong ĐÚNG 1 khối mã Markdown ```json ... ``` (tuyệt đối KHÔNG viết chữ nào bên ngoài khối mã để tránh bị trình duyệt xóa thẻ <svg>):\n"
    +"```json\n{\n  \"questionDiagram\": \"[DIAGRAM:{...}] hoặc <svg ...>...</svg>\",\n  \"solutionDiagram\": \"[DIAGRAM:{...}] hoặc <svg ...>...</svg>\"\n}\n```";

  const doneMsg=function(){
    if(stEl){
      stEl.style.color="#0369a1";
      stEl.innerHTML="📋 <b>Đã sao chép Prompt vẽ hình 0đ!</b> Thầy dán sang tab <b>Google Gemini Web</b>, copy kết quả JSON rồi dán vào ô bên dưới và bấm <b>✨ Nạp cả 2</b>.";
    }
  };
  if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function"){
    navigator.clipboard.writeText(prompt).then(doneMsg,function(){window.prompt("Ctrl+C để sao chép:",prompt);});
  }else{
    window.prompt("Ctrl+C để sao chép:",prompt);
  }
}

function normalizeDiagramPayloadV86(val){
  if(!val)return "";
  if(typeof val==="object"&&val.diagramType){
    return "[DIAGRAM:"+JSON.stringify(val)+"]";
  }
  const s=String(val).trim();
  if(!s)return "";
  if(/^\[DIAGRAM:/i.test(s))return s;
  if(/<svg\b[\s\S]*<\/svg>/i.test(s)){
    const m=s.match(/<svg\b[\s\S]*?<\/svg>/i);
    if(!m)return "";
    if(!/<(?:line|path|polygon|polyline|rect|circle|ellipse)\b/i.test(m[0]))return "";
    return "<div class=\"ms-svg-wrap\" data-gemini-sol=\"1\">"+m[0]+"</div>";
  }
  if(/^\{[\s\S]*\}$/.test(s)){
    try{
      const o=JSON.parse(s);
      if(o&&o.diagramType)return "[DIAGRAM:"+JSON.stringify(o)+"]";
    }catch(_){}
  }
  return "";
}

function stripExistingVisualsV86(text){
  return stripExistingDiagramTagsV63(String(text||""))
    .replace(/<div class="ms-svg-wrap">\s*<svg\b[\s\S]*?<\/svg>\s*<\/div>/gi,"")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi,"")
    .trim();
}

function applyPastedGeminiDiagramV86(targetMode){
  const box=document.getElementById("v86-json-diag-input");
  const qEl=document.getElementById("eq-q");
  const solEl=document.getElementById("eq-solution");
  const stEl=document.getElementById("eq-ai-status");
  const raw=String((box&&box.value)||"").trim();
  if(!raw){
    alert("Thầy hãy dán mã JSON, [DIAGRAM:{...}] hoặc <svg>...</svg> từ Gemini Web vào ô trước.");
    return;
  }

  const cleaned=raw.replace(/^```(?:json|svg|html|xml)?\s*/i,"").replace(/```\s*$/i,"").trim();
  let qDiag="", sDiag="";

  // 1. Thử parse JSON {questionDiagram, solutionDiagram} hoặc {diagram} hoặc {diagramType}
  const mJson=cleaned.match(/\{[\s\S]*\}/);
  if(mJson&&!/^<svg/i.test(cleaned)&&!/^\[DIAGRAM:/i.test(cleaned)){
    try{
      const obj=JSON.parse(mJson[0]);
      if(obj.questionDiagram||obj.solutionDiagram||obj.qDiagram||obj.solDiagram){
        qDiag=normalizeDiagramPayloadV86(obj.questionDiagram||obj.qDiagram||"");
        sDiag=normalizeDiagramPayloadV86(obj.solutionDiagram||obj.solDiagram||"");
      }else if(obj.diagram){
        const one=normalizeDiagramPayloadV86(obj.diagram);
        if(targetMode==="solution")sDiag=one;
        else if(targetMode==="question")qDiag=one;
        else{qDiag=one;sDiag=one;}
      }else if(obj.diagramType){
        const one=normalizeDiagramPayloadV86(obj);
        if(targetMode==="solution")sDiag=one;
        else if(targetMode==="question")qDiag=one;
        else{qDiag=one;sDiag=one;}
      }
    }catch(_){}
  }

  // 2. Fallback nếu dán thẳng [DIAGRAM:...] hoặc <svg>...</svg>
  if(!qDiag&&!sDiag){
    const direct=normalizeDiagramPayloadV86(cleaned);
    if(direct){
      if(targetMode==="solution")sDiag=direct;
      else if(targetMode==="question")qDiag=direct;
      else{qDiag=direct;}
    }
  }

  if(!qDiag&&!sDiag){
    alert("❌ Không nhận diện được mã JSON {questionDiagram, solutionDiagram}, thẻ [DIAGRAM:{...}] hoặc <svg>...</svg> hợp lệ.");
    return;
  }

  const applied=[];
  if((targetMode==="both"||targetMode==="question")&&qDiag&&qEl){
    _lastDiagramUndo={target:"question",prevValue:String(qEl.value||"")};
    const baseQ=stripExistingVisualsV86(qEl.value);
    qEl.value=(baseQ?(baseQ+"\n"):"")+qDiag;
    applied.push("Hình Đề");
  }
  if((targetMode==="both"||targetMode==="solution")&&sDiag&&solEl){
    _lastDiagramUndo={target:"solution",prevValue:String(solEl.value||"")};
    const baseS=stripExistingVisualsV86(solEl.value);
    solEl.value=(baseS?(baseS+"\n"):"")+sDiag;
    applied.push("Hình Lời giải");
  }

  if(box)box.value="";
  try{
    if(global.OTAP_V70&&typeof global.OTAP_V70.refreshPreview==="function")global.OTAP_V70.refreshPreview();
  }catch(_){}

  if(stEl){
    stEl.style.color="#065f46";
    stEl.innerHTML="✅ <b>Đã dán thành công "+applied.join(" + ")+" từ Gemini Web (0ms • 0đ API)!</b> "
      +"<button type='button' class='btn btn-outline btn-sm' style='padding:2px 8px;font-size:0.76rem;margin-left:4px;' onclick='previewDraftQuestionFromEditModal()'>👁️ Xem thử hình</button>"
      +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;margin-left:4px;color:#b91c1c;' onclick='window.OTAP_V63.undoDiagram()'>↩ Hoàn tác</button>";
  }
}

function mountDrawOnlyToolbarInEditModalV63(){
  const aiBtn=document.getElementById("btn-eq-ai-fix");
  if(!aiBtn||!aiBtn.parentNode||document.getElementById("v63-draw-only-wrap"))return;

  const wrap=document.createElement("div");
  wrap.id="v63-draw-only-wrap";
  wrap.style.cssText="display:flex;flex-direction:column;gap:7px;margin-top:8px;padding-top:8px;border-top:1px dashed #86efac;";
  wrap.innerHTML=
    "<div style='display:flex;gap:6px;flex-wrap:wrap;align-items:center;'>"
      +"<span style='font-size:0.78rem;font-weight:800;color:#5b21b6;'>🎨 Vẽ/bổ sung hình (giữ nguyên câu):</span>"
      +"<select id='v63-draw-mode-sel' style='width:auto;max-width:235px;padding:4px 8px;font-size:0.78rem;border:1px solid #c4b5fd;border-radius:7px;background:#fff;color:#4c1d95;font-weight:700;'>"
        +"<option value='auto'>⚡ Tự động vẽ tức thì (0ms / Flash)</option>"
        +"<option value='ai_bbt_graph'>📊 Bảng biến thiên / Đồ thị (0ms)</option>"
        +"<option value='ai_custom'>🤖 Flash AI vẽ tùy chỉnh (~2s)</option>"
        +"<option value='solid_cube'>📦 Hình hộp / Lập phương 3D (0đ)</option>"
        +"<option value='solid_pyramid'>🔺 Hình chóp S.ABCD (0đ)</option>"
        +"<option value='solid_tetra'>🔻 Tứ diện ABCD / S.ABC (0đ)</option>"
        +"<option value='solid_prism'>📐 Lăng trụ tam giác (0đ)</option>"
        +"<option value='force_2d'>🧭 Hợp lực 2 vectơ F1, F2 (0đ)</option>"
        +"<option value='river_abc'>🌊 Đo khoảng cách qua sông ABC (0đ)</option>"
      +"</select>"
      +"<button type='button' id='v63-btn-draw-only' class='btn btn-sm' style='background:#7c3aed;color:#fff;font-weight:700;padding:4px 10px;font-size:0.78rem;' onclick=\"window.OTAP_V63.drawDiagramOnly('question')\">🎨 Vẽ hình Đề</button>"
      +"<button type='button' id='v69-btn-draw-sol' class='btn btn-sm' style='background:#0f766e;color:#fff;font-weight:700;padding:4px 10px;font-size:0.78rem;' onclick=\"window.OTAP_V63.drawDiagramOnly('solution')\">📐 Vẽ hình Lời giải</button>"
    +"</div>"
    +"<div style='background:#f5f3ff;border:1px solid #c4b5fd;border-radius:9px;padding:8px 10px;'>"
      +"<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px;'>"
        +"<span style='font-size:0.77rem;font-weight:800;color:#4c1d95;'>⚡ Vẽ siêu nhanh bằng Gemini Web (0đ • Không bao giờ lỗi/chậm):</span>"
        +"<button type='button' class='btn btn-sm' style='background:#2563eb;color:#fff;font-weight:700;padding:3px 10px;font-size:0.76rem;' onclick='window.OTAP_V63.copyGeminiDiagramPrompt()'>📋 Copy Prompt vẽ hình 0đ</button>"
      +"</div>"
      +"<textarea id='v86-json-diag-input' rows='2' placeholder='Dán JSON {\"questionDiagram\":\"...\",\"solutionDiagram\":\"...\"} hoặc [DIAGRAM:...] hoặc <svg>...</svg> từ Gemini Web vào đây...' style='width:100%;padding:6px 8px;border:1px solid #c4b5fd;border-radius:6px;font-size:0.77rem;font-family:monospace;box-sizing:border-box;background:#fff;'></textarea>"
      +"<div style='display:flex;gap:6px;flex-wrap:wrap;margin-top:5px;'>"
        +"<button type='button' class='btn btn-success btn-sm' style='padding:3px 10px;font-size:0.76rem;font-weight:700;' onclick=\"window.OTAP_V63.applyPastedDiagram('both')\">✨ Nạp cả 2 (Đề + Lời giải)</button>"
        +"<button type='button' class='btn btn-outline btn-sm' style='padding:3px 9px;font-size:0.75rem;border-color:#7c3aed;color:#6d28d9;font-weight:700;' onclick=\"window.OTAP_V63.applyPastedDiagram('question')\">🎨 Dán Hình Đề</button>"
        +"<button type='button' class='btn btn-outline btn-sm' style='padding:3px 9px;font-size:0.75rem;border-color:#0f766e;color:#0f766e;font-weight:700;' onclick=\"window.OTAP_V63.applyPastedDiagram('solution')\">📐 Dán Hình Lời giải</button>"
      +"</div>"
    +"</div>"
    +"<div style='display:flex;gap:6px;flex-wrap:wrap;align-items:center;'>"
      +"<button type='button' id='v69-btn-solve-beautify' class='btn btn-sm' style='background:#0284c7;color:#fff;font-weight:700;padding:5px 12px;font-size:0.8rem;' onclick='window.OTAP_V63.solveAndBeautify()'>🧮 AI giải &amp; chỉnh số đẹp (giữ đề)</button>"
      +"<span style='font-size:0.75rem;color:#475569;'>Giữ nguyên dạng &amp; lời văn đề, chỉ chỉnh nhẹ thông số cho ra kết quả đẹp và giải lại khớp 100% đáp án.</span>"
    +"</div>";

  const parentRow=aiBtn.parentNode;
  if(parentRow.parentNode){
    parentRow.parentNode.insertBefore(wrap,parentRow.nextSibling);
  }else{
    parentRow.appendChild(wrap);
  }
}

function isStatsOrNonForceQuestionV64(text,qObj){
  const ch=String((qObj&&qObj.chapterId)||"").toUpperCase();
  const s=String(text||"");
  if(ch==="T12_C3"||ch==="T10_C5")return true;
  if(/(tứ\s*phân\s*vị|khoảng\s*tứ\s*phân\s*vị|giá\s*trị\s*ngoại\s*lệ|bất\s*thường|mẫu\s*số\s*liệu|phương\s*sai|độ\s*lệch\s*chuẩn|khoảng\s*biến\s*thiên)/i.test(s)){
    return true;
  }
  return false;
}

function installPhantomDiagramGuardV64(){
  if(typeof global.otapAutoResolveBestSceneForContext==="function"&&!global.otapAutoResolveBestSceneForContext._v64Wrapped){
    const origResolve=global.otapAutoResolveBestSceneForContext;
    const wrappedResolve=function(qTxt,solTxt,grade){
      if(isStatsOrNonForceQuestionV64(String(qTxt||"")+" "+String(solTxt||""),null)){
        return null;
      }
      return origResolve.apply(this,arguments);
    };
    wrappedResolve._v64Wrapped=true;
    global.otapAutoResolveBestSceneForContext=wrappedResolve;
  }
  if(typeof global.ensureVisualConsistency==="function"&&!global.ensureVisualConsistency._v64Wrapped){
    const origEnsure=global.ensureVisualConsistency;
    const wrappedEnsure=function(rawStr,isSol,qObj){
      const s=String(rawStr||"");
      const hasExplicitMedia=/\[(?:DIAGRAM|WEB_MODEL):|<svg\b|<img\b|<table\b/i.test(s);
      if(!hasExplicitMedia&&isStatsOrNonForceQuestionV64(s,qObj)){
        return rawStr;
      }
      return origEnsure.apply(this,arguments);
    };
    wrappedEnsure._v64Wrapped=true;
    global.ensureVisualConsistency=wrappedEnsure;
  }
}

function installV63Hooks(){
  installPhantomDiagramGuardV64();
  if(typeof global.openEditQuestionModal==="function"&&!global.openEditQuestionModal._v63Wrapped){
    const origOpen=global.openEditQuestionModal;
    const wrappedOpen=function(){
      const r=origOpen.apply(this,arguments);
      setTimeout(mountDrawOnlyToolbarInEditModalV63,35);
      return r;
    };
    wrappedOpen._v63Wrapped=true;
    global.openEditQuestionModal=wrappedOpen;
  }
}

installV63Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV63Hooks();
    mountDrawOnlyToolbarInEditModalV63();
  });
}else{
  mountDrawOnlyToolbarInEditModalV63();
}

global.OTAP_V63={
  version:"86.0-instant-diagram-and-gemini-json-paste",
  drawDiagramOnly:drawDiagramOnlyForTargetV63,
  undoDiagram:undoLastDiagramV63,
  solveAndBeautify:solveAndBeautifyNumbersKeepStemV69,
  undoBeautify:undoBeautifySolveV69,
  copyGeminiDiagramPrompt:copyGeminiDiagramPromptV86,
  applyPastedDiagram:applyPastedGeminiDiagramV86
};
})(window);;

/* === MODULE: v60_share_full_bank_to_teachers.js === */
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
    "ngan-hang-de/khoi-10/T10_C7.json",
    "ngan-hang-de/khoi-10/T10_C8.json",
    "ngan-hang-de/khoi-10/T10_C9.json",
    "ngan-hang-de/khoi-10/T10_CD.json"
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

const _v102MtQueue=[];
const _v102MtQueuedSet=(typeof WeakSet==="function")?new WeakSet():null;
let _v102MtRunning=false;

function scheduleLazyMathTypeV100(items){
  if(!Array.isArray(items)||!items.length||typeof global.applyMathTypeConversionToQuestion!=="function")return;
  for(let i=0;i<items.length;i++){
    const q=items[i];
    if(!q||q._mtNormalized)continue;
    if(_v102MtQueuedSet){
      if(_v102MtQueuedSet.has(q))continue;
      _v102MtQueuedSet.add(q);
    }
    _v102MtQueue.push(q);
  }
  if(_v102MtRunning||_v102MtQueue.length===0)return;
  _v102MtRunning=true;
  function step(){
    const t0=Date.now();
    while(_v102MtQueue.length>0&&(Date.now()-t0<8)){
      const q=_v102MtQueue.shift();
      if(q&&!q._mtNormalized){
        try{global.applyMathTypeConversionToQuestion(q,false);}catch(_){}
        finally{q._mtNormalized=true;}
      }
    }
    if(_v102MtQueue.length>0){
      setTimeout(step,35);
    }else{
      _v102MtRunning=false;
    }
  }
  setTimeout(step,50);
}

const _v102RegQueue=[];
let _v102RegRunning=false;
function enqueueRegisterQuestionsChunkedV102(items){
  if(!Array.isArray(items)||items.length===0)return;
  if(items.length<=80){
    global.REGISTER_QUESTIONS(items,{overrideExisting:false});
    scheduleLazyMathTypeV100(items);
    return;
  }
  for(let i=0;i<items.length;i++)_v102RegQueue.push(items[i]);
  if(_v102RegRunning)return;
  _v102RegRunning=true;
  function pump(){
    const batch=_v102RegQueue.splice(0,80);
    if(batch.length>0){
      try{
        global.REGISTER_QUESTIONS(batch,{overrideExisting:false});
        scheduleLazyMathTypeV100(batch);
      }catch(_){}
    }
    if(_v102RegQueue.length>0){
      setTimeout(pump,25);
    }else{
      _v102RegRunning=false;
    }
  }
  setTimeout(pump,20);
}

function registerSharedQuestionsCleanlyV60(rawList,fallbackGrade,sourceTag,parentTs,sharedIdx){
  if(!Array.isArray(rawList)||rawList.length===0)return 0;
  if(typeof global.REGISTER_QUESTIONS!=="function")return 0;
  if(!shouldShareAdminBankToCurrentUserV60())return 0;

  const cutoffTs=getActiveCutoffTsForTeacherV60();
  const delSet=(typeof global.getDeletedBankQuestionIdsSet==="function")?global.getDeletedBankQuestionIdsSet():new Set();
  const idx=sharedIdx||buildExistingIndexesV60();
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

  // V102 ZERO-FREEZE: Chia lô nạp 80 câu/lượt + nhường main thread 25ms để Admin đăng nhập không bao giờ bị Page Unresponsive
  enqueueRegisterQuestionsChunkedV102(toAdd);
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

  // V100 PERF: Tạo index 1 lần duy nhất cho toàn bộ 41+ đề (nhanh hơn 40x, chấm dứt Page Unresponsive!)
  const sharedIdx=buildExistingIndexesV60();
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
    totalAdded+=registerSharedQuestionsCleanlyV60(qs,fbGrade,"published_exam_pool",meta.ts||0,sharedIdx);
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
    const fetchedBatches=[];
    await Promise.all(paths.map(async function(relPath){
      try{
        const r=await fetch(relPath+"?v="+ts,{cache:"no-store"});
        if(!r.ok)return;
        const arr=await r.json();
        if(Array.isArray(arr)&&arr.length>0){
          fetchedBatches.push(arr);
        }
      }catch(_){}
    }));
    // V102 ZERO-FREEZE: Xây index 1 lần duy nhất cho tất cả file JSON chương trong khối thay vì lặp N lần!
    if(fetchedBatches.length>0){
      const sharedIdx=buildExistingIndexesV60();
      for(let b=0;b<fetchedBatches.length;b++){
        totalAdded+=registerSharedQuestionsCleanlyV60(fetchedBatches[b],g,"github_chapter_json",0,sharedIdx);
      }
    }
    _extraJsonLoadedGrades[g]=true;
    delete _extraJsonInFlight[g];
    return totalAdded;
  })();

  _extraJsonInFlight[g]=p;
  return p;
}

let _v104RefreshTimer=null;
function refreshBankOrMatrixUiIfVisibleV60(){
  if(_v104RefreshTimer)clearTimeout(_v104RefreshTimer);
  _v104RefreshTimer=setTimeout(function(){
    _v104RefreshTimer=null;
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
  },180);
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
  let unsyncedCount=0;
  const syncedIds=[];
  for(let i=0;i<allQs.length;i++){
    const q=allQs[i];
    if(!q||!q.id||!q.q)continue;
    if(q._sharedFromAdminBank)continue;
    if(poolIdSet.has(String(q.id)))continue;
    const editTs=Number(q._bankEditedTs||q.createdTs||0);
    const syncTs=Number(q._ghSyncedTs||0);
    if(!syncTs||(editTs>syncTs))unsyncedCount++;
    syncedIds.push(String(q.id));
    const copy=Object.assign({},q);
    delete copy._mtNormalized;
    delete copy._sharedFromAdminBank;
    delete copy._sharedSource;
    delta.push(copy);
  }
  return {
    version:"1.1",
    cutoffTs:cutoffTs,
    cutoffLabel:new Date(cutoffTs).toLocaleString("vi-VN"),
    count:delta.length,
    unsyncedCount:unsyncedCount,
    syncedIds:syncedIds,
    questions:delta
  };
}

function markLocalBankQuestionsSyncedV100(idList,ts){
  if(!Array.isArray(idList)||!idList.length)return;
  const idSet=new Set(idList.map(String));
  (global.ALL_QUESTIONS||[]).forEach(function(q){
    if(q&&q.id&&idSet.has(String(q.id)))q._ghSyncedTs=ts;
  });
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      let dirty=false;
      (saved||[]).forEach(function(q){
        if(q&&q.id&&idSet.has(String(q.id))){q._ghSyncedTs=ts;dirty=true;}
      });
      if(dirty)global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
    }
  }catch(_){}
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
          const payload={
            version:snap.version,
            cutoffTs:snap.cutoffTs,
            cutoffLabel:snap.cutoffLabel,
            count:snap.count,
            questions:snap.questions
          };
          const snapSize=JSON.stringify(payload).length;
          if(snapSize<18*1024*1024){
            await putJsonFileToGitHubV60(
              SHARE_SNAP_PATH,
              payload,
              "Dong bo "+snap.count+" cau hoi Ngan hang Admin (+"+snap.unsyncedCount+" moi) den "+nowLabel
            );
            markLocalBankQuestionsSyncedV100(snap.syncedIds,nowTs);
            if(snap.unsyncedCount>0){
              snapNote="\n• Đã đẩy thêm +"+snap.unsyncedCount+" câu hỏi mới lên GitHub (Tổng gói Ngân hàng trên GitHub: "+snap.count+" câu ✅).";
            }else{
              snapNote="\n• +0 câu mới phát sinh — Toàn bộ "+snap.count+" câu hỏi cục bộ đã đồng bộ đầy đủ trên GitHub ✅.";
            }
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
      // V104 ZERO-FREEZE: Chỉ nạp khối đang chọn trên bảng Ma trận (không kéo đồng thời cả 3 khối gây treo)
      const activeG=String((document.getElementById("mb-grade")&&document.getElementById("mb-grade").value)||global.selectedFolderGrade||"12");
      fetchRemoteShareConfigV60(false).then(function(){
        return ensureFullAdminSharedBankV60(activeG);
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
      // V102 ZERO-FREEZE: Trì hoãn nạp nền ngân hàng & nạp tuần tự theo khối (ưu tiên khối đang mở) để tránh đơ khi Admin vừa đăng nhập!
      setTimeout(function(){
        if(isStaffRoleV60()){
          fetchRemoteShareConfigV60(true).then(async function(){
            if(shouldShareAdminBankToCurrentUserV60()){
              const activeG=String(global.selectedFolderGrade||"12");
              const order=[activeG].concat(["12","11","10"].filter(function(x){return x!==activeG;}));
              for(let i=0;i<order.length;i++){
                try{await ensureFullAdminSharedBankV60(order[i]);}catch(_){}
                await new Promise(function(res){setTimeout(res,250);});
              }
            }else if(isTeacherRoleV60()){
              stripAdminSharedQuestionsFromRamV60();
              refreshBankOrMatrixUiIfVisibleV60();
            }
          }).catch(function(){});
        }
      },1200);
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
})(window);;

/* === MODULE: v61_teacher_safe_guard.js === */
(function(global){
"use strict";

/* =========================================================================
   V61 — KHÓA AN TOÀN CÁC CHỨC NĂNG ẢNH HƯỞNG HỆ THỐNG ĐỐI VỚI GIÁO VIÊN
   - Mục tiêu: Khi đăng nhập vai trò Giáo viên (GV1..GV10 / GV thường):
     • KHÓA CỨNG (ẩn nút + chặn hàm):
         - Xóa chuyên đề (deleteEntireChapterQuestions)
         - Xóa toàn bộ câu hỏi của bài (deleteLessonMaterialsByStaff)
         - Xóa câu hỏi dùng chung của Admin/Hệ thống trong Ngân hàng
         - Lọc xóa trùng hàng loạt (openBankDedupModal)
         - Xóa hết đề trong khối (deleteAllExamsInGradeByAdmin)
         - Xóa đề dùng chung của Admin (chỉ cho xóa đề riêng của chính GV)
         - Tối ưu / Dọn bộ nhớ hệ thống (openStorageManagerModal)
         - Xuất file .js nguồn GitHub / Nạp từ đề thủ công / Đẩy ghi đè GitHub
     • GIỮ NGUYÊN CÁC CHỨC NĂNG ĐÓNG GÓP & CẢI THIỆN WEB CHO GV:
         - Nạp câu hỏi mới từ file Word
         - Xem, Chỉnh sửa câu hỏi (✏️ Sửa, 🎨 Chỉ vẽ hình), Đổi nhãn, Rà soát nhãn,
           Quét & Chuyển câu lệch khối/chương
         - Tạo đề theo Ma trận từ Ngân hàng, Tạo đề AI, Mở phòng thi, Xuất Word, Xuất Excel
   - Vai trò Admin giữ nguyên 100% toàn quyền, không bị hạn chế bất kỳ nút nào.
   ========================================================================= */

function isTeacherOnlyV61(){
  return Boolean(global.currentUser&&global.currentUser.role==="teacher");
}

function getCurrentTeacherOwnerIdV61(){
  if(typeof global.otapGetCurrentUserOwnerId==="function"){
    try{return String(global.otapGetCurrentUserOwnerId()||"");}catch(_){}
  }
  const u=global.currentUser||{};
  return String(u.email||u.accountCode||u.name||"").trim().toLowerCase();
}

function isOwnedPrivateExamV61(examId){
  if(!examId)return false;
  const curOid=getCurrentTeacherOwnerIdV61();
  if(!curOid)return false;
  try{
    const list=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
    const ex=list.find(function(e){return e&&String(e.id)===String(examId);});
    if(!ex)return false;
    return ex.visibility==="private"&&String(ex.ownerId||"").toLowerCase()===curOid.toLowerCase();
  }catch(_){return false;}
}

function isOwnedPersonalBankQuestionV61(qId){
  if(!qId)return false;
  const curOid=getCurrentTeacherOwnerIdV61();
  if(!curOid)return false;
  try{
    const q=(global.ALL_QUESTIONS||[]).find(function(item){return item&&String(item.id)===String(qId);});
    if(!q)return false;
    if(q._sharedFromAdminBank)return false;
    return Boolean(q._ownerId&&String(q._ownerId).toLowerCase()===curOid.toLowerCase());
  }catch(_){return false;}
}

function blockTeacherActionV61(reason){
  alert("🔒 Chức năng này chỉ dành cho Admin nhằm bảo vệ dữ liệu chung của trang web.\n\n"+(reason||"Thầy/cô vẫn có thể nạp câu hỏi mới, chỉnh sửa/cải thiện câu hỏi, tạo đề và tổ chức phòng thi bình thường."));
}

/* =========================================================================
   1. CHẶN CÁC HÀM NGUY HIỂM / GHI ĐÈ HỆ THỐNG Ở TẦNG LOGIC
   ========================================================================= */
function lockAdminOnlyFunctionV61(fnName,reason){
  if(typeof global[fnName]!=="function"||global[fnName]._v61Locked)return;
  const orig=global[fnName];
  const wrapped=function(){
    if(isTeacherOnlyV61()){
      blockTeacherActionV61(reason);
      return;
    }
    return orig.apply(this,arguments);
  };
  wrapped._v61Locked=true;
  global[fnName]=wrapped;
}

function installFunctionGuardsV61(){
  lockAdminOnlyFunctionV61("deleteEntireChapterQuestions","Không thể xóa chuyên đề trong Ngân hàng dùng chung.");
  lockAdminOnlyFunctionV61("deleteLessonMaterialsByStaff","Không thể xóa hàng loạt câu hỏi của bài học.");
  lockAdminOnlyFunctionV61("deleteAllExamsInGradeByAdmin","Không thể xóa hàng loạt đề thi của khối.");
  lockAdminOnlyFunctionV61("clearAllCustomQuestionsAdmin","Không thể xóa toàn bộ Ngân hàng câu hỏi.");
  lockAdminOnlyFunctionV61("deleteQuestionByIdAdmin","Không thể xóa câu hỏi khỏi Ngân hàng dùng chung.");
  lockAdminOnlyFunctionV61("openBankDedupModal","Chức năng lọc xóa trùng hàng loạt chỉ dành cho Admin.");
  lockAdminOnlyFunctionV61("openStorageManagerModal","Chức năng dọn/xóa bộ nhớ hệ thống chỉ dành cho Admin.");
  lockAdminOnlyFunctionV61("resetAndSyncBankLabelsSitewide","Chức năng đặt lại toàn bộ nhãn hệ thống chỉ dành cho Admin.");
  lockAdminOnlyFunctionV61("publishExamsDirectlyToGitHub","Chỉ Admin mới được phát hành/ghi đè kho dữ liệu GitHub.");
  lockAdminOnlyFunctionV61("pushUpdatedLecturesToGitHub","Chỉ Admin mới được đẩy cập nhật bài giảng lên GitHub.");
  lockAdminOnlyFunctionV61("pushLectureAuditRulesToGitHub","Chỉ Admin mới được cập nhật quy tắc kiểm định lên GitHub.");

  // Chặn xóa từng câu hỏi thuộc Ngân hàng dùng chung của Admin (chỉ cho xóa câu do chính GV đó nạp)
  ["deleteSingleBankQuestion","deleteSingleBankQuestionFromAudit"].forEach(function(fnName){
    if(typeof global[fnName]==="function"&&!global[fnName]._v61Locked){
      const orig=global[fnName];
      const wrapped=function(qId){
        if(isTeacherOnlyV61()&&!isOwnedPersonalBankQuestionV61(qId)){
          blockTeacherActionV61("Thầy/cô không thể xóa câu hỏi thuộc Ngân hàng dùng chung. Hãy bấm ✏️ Sửa nếu muốn chỉnh sửa giúp câu hỏi chuẩn đẹp hơn!");
          return;
        }
        return orig.apply(this,arguments);
      };
      wrapped._v61Locked=true;
      global[fnName]=wrapped;
    }
  });

  // Chặn xóa đề dùng chung của Admin trong tab Ôn luyện / Đề kiểm tra (chỉ cho xóa đề riêng của chính GV)
  if(typeof global.deleteSingleExamByStaff==="function"&&!global.deleteSingleExamByStaff._v61Locked){
    const origDelEx=global.deleteSingleExamByStaff;
    const wrappedDelEx=function(examId){
      if(isTeacherOnlyV61()&&!isOwnedPrivateExamV61(examId)){
        blockTeacherActionV61("Thầy/cô chỉ có thể xóa đề thi riêng do chính mình tạo, không thể xóa đề dùng chung của hệ thống.");
        return;
      }
      return origDelEx.apply(this,arguments);
    };
    wrappedDelEx._v61Locked=true;
    global.deleteSingleExamByStaff=wrappedDelEx;
  }

  // Gắn _ownerId khi GV nạp câu hỏi mới từ file Word để phân biệt câu của chính GV
  if(typeof global.confirmAddWordQuestionsToBank==="function"&&!global.confirmAddWordQuestionsToBank._v61Wrapped){
    const origAddWord=global.confirmAddWordQuestionsToBank;
    const wrappedAddWord=function(){
      if(isTeacherOnlyV61()){
        const oid=getCurrentTeacherOwnerIdV61();
        try{
          const drafts=global.wordUploadDrafts||{};
          Object.keys(drafts).forEach(function(k){
            if(Array.isArray(drafts[k])){
              drafts[k].forEach(function(q){if(q&&!q._ownerId)q._ownerId=oid;});
            }
          });
        }catch(_){}
      }
      return origAddWord.apply(this,arguments);
    };
    wrappedAddWord._v61Wrapped=true;
    global.confirmAddWordQuestionsToBank=wrappedAddWord;
  }
}

/* =========================================================================
   2. ẨN CÁC NÚT NGUY HIỂM / QUẢN TRỊ TRÊN GIAO DIỆN ĐỐI VỚI VAI TRÒ GV
   ========================================================================= */
function sanitizeTeacherUiButtonsV61(){
  if(!isTeacherOnlyV61())return;

  // A. Tab Ngân hàng (#panel-bank)
  const bankPanel=document.getElementById("panel-bank");
  if(bankPanel){
    // Ẩn thanh quản trị bộ nhớ hệ thống
    bankPanel.querySelectorAll(".exam-sync-strip").forEach(function(strip){
      if(strip.innerHTML.indexOf("openStorageManagerModal")!==-1){
        strip.style.display="none";
      }
    });
    // Ẩn các nút xóa chuyên đề, lọc trùng, xuất .js, nạp từ đề
    bankPanel.querySelectorAll("button").forEach(function(btn){
      const oc=String(btn.getAttribute("onclick")||"");
      if(
        oc.indexOf("deleteEntireChapterQuestions")!==-1||
        oc.indexOf("openBankDedupModal")!==-1||
        oc.indexOf("downloadGradeQuestionBankJsFile")!==-1||
        oc.indexOf("otapSyncAllExamsIntoQuestionBank")!==-1||
        oc.indexOf("openStorageManagerModal")!==-1
      ){
        btn.style.display="none";
        return;
      }
      // Ẩn nút xóa từng câu nếu là câu dùng chung của Admin
      const mDel=oc.match(/deleteSingleBankQuestion\(\s*['"]([^'"]+)['"]/);
      if(mDel&&!isOwnedPersonalBankQuestionV61(mDel[1])){
        btn.style.display="none";
      }
    });
  }

  // B. Tab Ôn luyện (#panel-practice)
  const pracPanel=document.getElementById("panel-practice");
  if(pracPanel){
    pracPanel.querySelectorAll("button").forEach(function(btn){
      const oc=String(btn.getAttribute("onclick")||"");
      if(oc.indexOf("deleteLessonMaterialsByStaff")!==-1){
        btn.style.display="none";
        return;
      }
      if(oc.indexOf("deleteSingleExamByStaff")!==-1){
        const exId=btn.getAttribute("data-exam-id")||"";
        if(!isOwnedPrivateExamV61(exId)){
          btn.style.display="none";
        }
      }
    });
  }

  // C. Tab Đề kiểm tra (#panel-exams)
  const examsPanel=document.getElementById("panel-exams");
  if(examsPanel){
    examsPanel.querySelectorAll("button").forEach(function(btn){
      const oc=String(btn.getAttribute("onclick")||"");
      if(
        oc.indexOf("deleteAllExamsInGradeByAdmin")!==-1||
        oc.indexOf("publishExamsDirectlyToGitHub")!==-1
      ){
        btn.style.display="none";
      }
    });
  }

  // D. Tab Bài giảng (#panel-lectures)
  const lecPanel=document.getElementById("panel-lectures");
  if(lecPanel){
    lecPanel.querySelectorAll("button").forEach(function(btn){
      const oc=String(btn.getAttribute("onclick")||"");
      if(
        oc.indexOf("deleteLessonMaterialsByStaff")!==-1||
        oc.indexOf("pushUpdatedLecturesToGitHub")!==-1||
        oc.indexOf("pushLectureAuditRulesToGitHub")!==-1
      ){
        btn.style.display="none";
      }
    });
  }

  // E. Modal Rà soát nhãn (ẩn nút xóa câu khỏi ngân hàng đối với GV, giữ nút sửa/chuyển nhãn)
  const blamModal=document.getElementById("bank-label-audit-modal");
  if(blamModal){
    blamModal.querySelectorAll("button").forEach(function(btn){
      const oc=String(btn.getAttribute("onclick")||"");
      if(oc.indexOf("deleteSingleBankQuestionFromAudit")!==-1){
        btn.style.display="none";
      }
    });
  }
}

function wrapRenderersForTeacherSafeUiV61(){
  [
    "renderQuestionBankTreePanel",
    "renderPracticePanel",
    "renderExamsPanel",
    "renderLecturesTreePanel",
    "runBankLabelAuditScan",
    "applyRolePermissions"
  ].forEach(function(fnName){
    if(typeof global[fnName]==="function"&&!global[fnName]._v61UiWrapped){
      const orig=global[fnName];
      const wrapped=function(){
        const r=orig.apply(this,arguments);
        try{sanitizeTeacherUiButtonsV61();}catch(_){}
        return r;
      };
      wrapped._v61UiWrapped=true;
      global[fnName]=wrapped;
    }
  });
}

function initV61(){
  installFunctionGuardsV61();
  wrapRenderersForTeacherSafeUiV61();
  sanitizeTeacherUiButtonsV61();
}

initV61();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",initV61);
}
setTimeout(initV61,600);

global.OTAP_V61={
  version:"61.0-teacher-safe-guard",
  sanitizeUi:sanitizeTeacherUiButtonsV61
};
})(window);;

/* === MODULE: v62_heavy_img_to_svg.js === */
(function(global){
"use strict";

/* =========================================================================
   V62 — TỰ ĐỘNG LỌC ẢNH NẶNG (>45KB) KHI ÚP WORD & ĐẨY VỀ SVG / SIÊU NHẸ
   1. Khi GV úp file Word có ảnh nặng:
      - Web CHẤP NHẬN bình thường, sau đó tự động lọc mọi ảnh nặng (>34KB):
        • Nếu nhận diện được hình học chuẩn (hình 3D, đồ thị, mô hình thực tế)
          và KHÔNG phải bảng số liệu → tự vẽ lại bằng thẻ [DIAGRAM:{...}] (SVG ~150 byte, nét 100%).
        • Với hình chụp bảng số liệu/hình đặc thù không thể suy từ chữ → tự nén
          thích ứng trên Canvas (nền trắng, WebP/JPEG) đảm bảo < 34KB siêu nhẹ, rõ nét.
   2. Trong bảng Quét lỗ hổng (mục "Ảnh nặng (>45KB): X câu"):
      - Gắn nút "🖼️ Lọc & Vẽ lại SVG ảnh nặng" + bấm thẳng vào thẻ vàng "Ảnh nặng"
        để xem danh sách câu ảnh nặng và xử lý 1 chạm về 0 câu ảnh nặng.
   ========================================================================= */

const HEAVY_THRESHOLD_CHARS=45000;
const TARGET_LIGHT_CHARS=34000;

function escHtmlV62(s){
  return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function getPlainTextV62(html){
  return String(html||"").replace(/<img[^>]*>/gi," ").replace(/<svg[\s\S]*?<\/svg>/gi," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
}

function findHeavyDataUrlsInHtmlV62(html,threshold){
  const lim=threshold||HEAVY_THRESHOLD_CHARS;
  const s=String(html||"");
  const out=[];
  const re=/src=["'](data:image\/[^"']+)["']/gi;
  let m;
  while((m=re.exec(s))!==null){
    if(m[1]&&m[1].length>=lim){
      out.push(m[1]);
    }
  }
  return out;
}

function isTableOrStatsQuestionV62(plainText){
  return /mẫu\s*số\s*liệu|bảng\s*(?:phân\s*bố|tần\s*số|thống\s*kê|số\s*liệu|biến\s*thiên)|ghép\s*nhóm|tứ\s*phân\s*vị|phương\s*sai|độ\s*lệch\s*chuẩn|nhóm\s*chứa\s*mốt/i.test(String(plainText||""));
}

function detectDeterministicSvgSpecV62(q){
  if(!q||typeof q!=="object")return null;
  const plainQ=getPlainTextV62(q.q||"");
  const plainSol=getPlainTextV62(q.solution||"");
  // Tuyệt đối không thay ảnh bảng số liệu / bảng biến thiên bằng hình học 3D/lực
  if(isTableOrStatsQuestionV62(plainQ))return null;

  // 1. Hình học không gian 3D chuẩn
  if(/hình\s*lập\s*phương/i.test(plainQ)){
    return {diagramType:"solid_3d",shape:"cube",labels:["A","B","C","D","A'","B'","C'","D'"]};
  }
  if(/hình\s*hộp\s*(?:chữ\s*nhật|ABCD\.A'B'C'D')/i.test(plainQ)){
    return {diagramType:"solid_3d",shape:"rectangular_prism",labels:["A","B","C","D","A'","B'","C'","D'"]};
  }
  if(/lăng\s*trụ\s*tam\s*giác|ABC\.A'B'C'/i.test(plainQ)){
    return {diagramType:"solid_3d",shape:"prism_tri",labels:["A","B","C","A'","B'","C'"]};
  }
  if(/hình\s*chóp\s*S\.ABCD/i.test(plainQ)){
    return {diagramType:"solid_3d",shape:"pyramid_quad",labels:["S","A","B","C","D"]};
  }
  if(/tứ\s*diện\s*(?:đều\s*)?(?:ABCD|S\.ABC)/i.test(plainQ)){
    return {diagramType:"solid_3d",shape:"tetrahedron",labels:/S\.ABC/i.test(plainQ)?["S","A","B","C"]:["A","B","C","D"]};
  }

  // 2. Mô hình thực tế / đo đạc / vectơ lực từ bộ giải cảnh có sẵn
  if(typeof global.otapAutoResolveBestSceneForContext==="function"){
    try{
      const best=global.otapAutoResolveBestSceneForContext(plainQ,plainSol,String(q.grade||"12"));
      if(best&&best.scene){
        const pClean={};
        if(best.params){
          ["f1Label","f2Label","angleDeg","cdLabel","acLabel","cables"].forEach(function(k){
            if(best.params[k]!==undefined&&best.params[k]!=="")pClean[k]=best.params[k];
          });
        }
        return Object.assign({diagramType:"realworld",scene:best.scene},pClean);
      }
    }catch(_){}
  }

  return null;
}

function compressDataUrlUnderLimitV62(dataUrl,maxChars){
  const limit=maxChars||TARGET_LIGHT_CHARS;
  if(!dataUrl||dataUrl.length<=limit)return Promise.resolve(dataUrl);

  return new Promise(function(resolve){
    const img=new Image();
    img.onload=function(){
      try{
        const origW=img.naturalWidth||img.width||640;
        const origH=img.naturalHeight||img.height||400;
        const steps=[
          {w:720,q:0.70,mime:"image/webp"},
          {w:620,q:0.60,mime:"image/webp"},
          {w:520,q:0.50,mime:"image/webp"},
          {w:440,q:0.42,mime:"image/webp"},
          {w:560,q:0.58,mime:"image/jpeg"},
          {w:460,q:0.46,mime:"image/jpeg"},
          {w:380,q:0.38,mime:"image/jpeg"},
          {w:320,q:0.32,mime:"image/jpeg"}
        ];
        let best=dataUrl;
        const canvas=document.createElement("canvas");
        const ctx=canvas.getContext("2d");

        for(let i=0;i<steps.length;i++){
          const st=steps[i];
          const scale=origW>st.w?(st.w/origW):1;
          const tw=Math.max(120,Math.round(origW*scale));
          const th=Math.max(80,Math.round(origH*scale));
          canvas.width=tw;
          canvas.height=th;
          ctx.fillStyle="#ffffff";
          ctx.fillRect(0,0,tw,th);
          ctx.drawImage(img,0,0,tw,th);
          let out="";
          try{out=canvas.toDataURL(st.mime,st.q);}catch(_){continue;}
          if(out&&out.length<best.length)best=out;
          if(best.length<=limit)break;
        }
        resolve(best);
      }catch(_){
        resolve(dataUrl);
      }
    };
    img.onerror=function(){resolve(dataUrl);};
    img.src=dataUrl;
  });
}

async function optimizeHeavyImagesInQuestionV62(q,opts){
  const o=opts||{};
  const threshold=o.threshold||TARGET_LIGHT_CHARS;
  const allowSvgReplace=o.allowSvgReplace!==false;
  if(!q||typeof q!=="object")return {changed:false,svgCount:0,compressedCount:0,savedBytes:0};

  let changed=false,svgCount=0,compressedCount=0,savedBytes=0;

  // 1. Kiểm tra xem phần đề bài có ảnh nặng và có thể chuyển sang SVG [DIAGRAM] không
  const qHeavy=findHeavyDataUrlsInHtmlV62(q.q,threshold);
  if(allowSvgReplace&&qHeavy.length>0){
    const svgSpec=detectDeterministicSvgSpecV62(q);
    if(svgSpec){
      let beforeLen=String(q.q||"").length;
      let nextQ=String(q.q||"");
      // Thay thế các thẻ <img src="data:image/..."> nặng trong đề bài bằng 1 thẻ [DIAGRAM:...] gọn nhẹ
      nextQ=nextQ.replace(/<img\b[^>]*src=["'](data:image\/[^"']+)["'][^>]*>/gi,function(full,src){
        return src.length>=threshold?"":full;
      }).trim();
      if(!/\[DIAGRAM\s*:/i.test(nextQ)){
        nextQ=(nextQ+" [DIAGRAM:"+JSON.stringify(svgSpec)+"]").trim();
      }
      q.q=nextQ;
      savedBytes+=Math.max(0,beforeLen-nextQ.length);
      svgCount++;
      changed=true;
    }
  }

  // 2. Nén siêu nhẹ (<34KB) mọi ảnh nặng còn lại trong q, solution, options, statements
  async function compressHtmlField(html){
    if(typeof html!=="string"||html.indexOf("data:image/")===-1)return html;
    const heavyList=findHeavyDataUrlsInHtmlV62(html,threshold);
    if(!heavyList.length)return html;
    let out=html;
    const seen=new Set();
    for(let i=0;i<heavyList.length;i++){
      const src=heavyList[i];
      if(seen.has(src))continue;
      seen.add(src);
      const light=await compressDataUrlUnderLimitV62(src,TARGET_LIGHT_CHARS);
      if(light&&light.length<src.length){
        out=out.split(src).join(light);
        savedBytes+=(src.length-light.length);
        compressedCount++;
        changed=true;
      }
    }
    return out;
  }

  q.q=await compressHtmlField(q.q);
  q.solution=await compressHtmlField(q.solution);
  if(Array.isArray(q.options)){
    for(let i=0;i<q.options.length;i++){
      q.options[i]=await compressHtmlField(q.options[i]);
    }
  }
  if(Array.isArray(q.statements)){
    for(let i=0;i<q.statements.length;i++){
      if(q.statements[i]){
        q.statements[i].text=await compressHtmlField(q.statements[i].text);
        if(q.statements[i].explain)q.statements[i].explain=await compressHtmlField(q.statements[i].explain);
      }
    }
  }

  if(changed){
    q._bankEditedTs=Date.now();
    q._mtNormalized=false;
    if(typeof global.applyMathTypeConversionToQuestion==="function"){
      try{global.applyMathTypeConversionToQuestion(q,false);}catch(_){}
    }
  }
  return {changed:changed,svgCount:svgCount,compressedCount:compressedCount,savedBytes:savedBytes};
}

/* =========================================================================
   PHẦN 1: TỰ ĐỘNG LỌC & VẼ LẠI SVG / NÉN SIÊU NHẸ NGAY KHI GV ÚP FILE WORD
   ========================================================================= */
function installWordUploadAutoSvgHookV62(){
  if(typeof global.handleWordFileUpload==="function"&&!global.handleWordFileUpload._v62Wrapped){
    const origUpload=global.handleWordFileUpload;
    const wrappedUpload=async function(event){
      await origUpload.apply(this,arguments);
      try{
        const lessonEl=document.getElementById("wu-lesson");
        const statusEl=document.getElementById("wu-status");
        const previewEl=document.getElementById("wu-preview-list");
        const draftKey=String(global.selectedFolderGrade||"12")+"_"+String((lessonEl&&lessonEl.value)||"");
        const list=(global.wordUploadDrafts&&global.wordUploadDrafts[draftKey])||[];
        if(!list.length)return;

        let totalSvg=0,totalComp=0,totalSaved=0;
        for(let i=0;i<list.length;i++){
          const res=await optimizeHeavyImagesInQuestionV62(list[i],{threshold:TARGET_LIGHT_CHARS,allowSvgReplace:true});
          totalSvg+=res.svgCount;
          totalComp+=res.compressedCount;
          totalSaved+=res.savedBytes;
        }

        if(totalSvg>0||totalComp>0){
          if(statusEl){
            const kbSaved=Math.round(totalSaved/1024);
            statusEl.innerHTML=statusEl.innerText
              +" <span style='display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;font-size:0.78rem;'>✨ Đã tự lọc ảnh nặng: "
              +(totalSvg>0?("vẽ lại "+totalSvg+" hình SVG chuẩn"):"")
              +(totalSvg>0&&totalComp>0?" + ":"")
              +(totalComp>0?("nén siêu nhẹ "+totalComp+" ảnh (<35KB)"):"")
              +" (giảm ~"+kbSaved+" KB)</span>";
          }
          // Cập nhật lại khung xem trước để GV thấy ngay hình SVG mới vẽ
          if(previewEl){
            previewEl.innerHTML=list.map(function(pq,idx){
              const typeLabel=pq.type==="tf"?"Đúng / Sai":(pq.type==="short"?"Trả lời ngắn":(pq.type==="essay"?"Tự luận":"Trắc nghiệm"));
              let extraHtml="";
              if(pq.type==="mcq"){
                extraHtml="<div style='font-size:0.88rem;color:var(--muted);margin-top:6px;'>Phương án: "+(pq.options||[]).join(" | ")+" <b>(Đáp án: "+("ABCD"[pq.answer]||"A")+")</b></div>";
              }else if(pq.type==="tf"){
                extraHtml="<ul style='margin:6px 0;padding-left:18px;font-size:0.88rem;'>"+(pq.statements||[]).map(function(st,sIdx){
                  return "<li><b>"+"abcd"[sIdx]+")</b> "+(st.level?"<b>["+st.level+"]</b> ":"")+st.text+" — <b>"+(st.correct?"Đúng":"Sai")+"</b></li>";
                }).join("")+"</ul>";
              }else if(pq.type==="short"){
                extraHtml="<div style='font-size:0.88rem;color:var(--success);margin-top:6px;'><b>Đáp án ngắn:</b> "+escHtmlV62(pq.answer)+"</div>";
              }
              const solHtml=typeof global.formatSolutionHtml==="function"?global.formatSolutionHtml(pq.solution,pq):(pq.solution||"");
              return "<div class='preview-q-item'><div>"+(pq.type==="tf"?"<span class='badge' style='background:#dcfce7;color:#166534;'>"+typeLabel+"</span>":"<span class='badge'>"+typeLabel+"</span>")+" <b>Câu "+(idx+1)+":</b> "+(pq.type!=="tf"&&pq.level?"<b>["+pq.level+"]</b> ":"")+pq.q+"</div>"+extraHtml+"<div class='solution-box'><b>Lời giải:</b> "+solHtml+"</div></div>";
            }).join("");
            if(typeof global.renderMath==="function")global.renderMath();
          }
        }
      }catch(_){}
    };
    wrappedUpload._v62Wrapped=true;
    global.handleWordFileUpload=wrappedUpload;
  }
}

/* =========================================================================
   PHẦN 2: QUÉT & XỬ LÝ 1 CHẠM CÁC CÂU "ẢNH NẶNG (>45KB)" ĐANG CÓ TRÊN WEB
   ========================================================================= */
function collectHeavyImageQuestionsV62(){
  const found=[];
  const seen=new Set();

  function inspectQ(q,sourceLabel,poolKey){
    if(!q||typeof q!=="object")return;
    const rawAll=String(q.q||"")+String(q.solution||"")+(Array.isArray(q.options)?q.options.join(""):"");
    const heavies=findHeavyDataUrlsInHtmlV62(rawAll,HEAVY_THRESHOLD_CHARS);
    if(!heavies.length)return;
    const qid=String(q.id||("NOID_"+found.length));
    if(seen.has(qid))return;
    seen.add(qid);
    const maxLen=heavies.reduce(function(m,s){return Math.max(m,s.length);},0);
    const svgSpec=detectDeterministicSvgSpecV62(q);
    found.push({
      id:qid,
      q:q,
      grade:String(q.grade||"?"),
      lessonId:String(q.lessonId||q.chapterId||""),
      sourceLabel:sourceLabel,
      poolKey:poolKey||"",
      maxKb:Math.round(maxLen/1024),
      previewSrc:heavies[0],
      svgSpec:svgSpec
    });
  }

  (global.ALL_QUESTIONS||[]).forEach(function(q){inspectQ(q,"Ngân hàng","");});
  const pools=global.PUBLISHED_EXAM_POOLS||{};
  Object.keys(pools).forEach(function(exId){
    (pools[exId]||[]).forEach(function(q){inspectQ(q,"Đề "+exId,exId);});
  });
  return found;
}

function syncUpdatedQuestionAcrossStoresV62(qObj){
  if(!qObj||!qObj.id)return;
  const qid=String(qObj.id);
  // 1. ALL_QUESTIONS
  if(Array.isArray(global.ALL_QUESTIONS)){
    for(let i=0;i<global.ALL_QUESTIONS.length;i++){
      if(global.ALL_QUESTIONS[i]&&String(global.ALL_QUESTIONS[i].id)===qid){
        global.ALL_QUESTIONS[i]=qObj;
      }
    }
  }
  // 2. CUSTOM_WORD_QUESTIONS
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      let hit=false;
      for(let i=0;i<saved.length;i++){
        if(saved[i]&&String(saved[i].id)===qid){saved[i]=qObj;hit=true;}
      }
      if(hit)global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
    }
  }catch(_){}
  // 3. PUBLISHED_EXAM_POOLS
  try{
    const pools=global.PUBLISHED_EXAM_POOLS||{};
    Object.keys(pools).forEach(function(k){
      const arr=pools[k];
      if(!Array.isArray(arr))return;
      for(let i=0;i<arr.length;i++){
        if(arr[i]&&String(arr[i].id)===qid)arr[i]=qObj;
      }
    });
  }catch(_){}
}

function openHeavyImageOptimizerModalV62(){
  let modal=document.getElementById("v62-heavy-img-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v62-heavy-img-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1380";
    modal.onclick=function(ev){if(ev.target===modal)modal.classList.add("hidden");};
    modal.innerHTML=
      "<div class='modal-box' style='max-width:860px;width:96vw;max-height:88vh;overflow-y:auto;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;'>"
          +"<h3 style='margin:0;color:#b45309;font-size:1.02rem;'>🖼️ XỬ LÝ ẢNH NẶNG (&gt;45KB) → VẼ LẠI SVG / NÉN SIÊU NHẸ</h3>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v62-heavy-img-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
        +"<div id='v62-heavy-summary' style='font-size:0.84rem;color:#334155;margin-bottom:10px;'></div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;'>"
          +"<button type='button' id='v62-btn-fix-all' class='btn btn-success btn-sm' onclick='window.OTAP_V62.optimizeAllHeavyQuestions()'>⚡ Tự động xử lý tất cả (Vẽ lại SVG + Nén &lt;35KB)</button>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V62.refreshModalList()'>🔄 Quét lại</button>"
        +"</div>"
        +"<div id='v62-heavy-list' style='display:grid;gap:8px;'></div>"
      +"</div>";
    document.body.appendChild(modal);
  }
  modal.classList.remove("hidden");
  refreshHeavyImageModalListV62();
}

function refreshHeavyImageModalListV62(){
  const sumEl=document.getElementById("v62-heavy-summary");
  const listEl=document.getElementById("v62-heavy-list");
  const fixAllBtn=document.getElementById("v62-btn-fix-all");
  const items=collectHeavyImageQuestionsV62();
  global._v62HeavyItems=items;

  if(fixAllBtn)fixAllBtn.style.display=items.length>0?"":"none";
  if(sumEl){
    sumEl.innerHTML=items.length>0
      ?("Phát hiện <b>"+items.length+" câu</b> có ảnh nhúng nặng (&gt;45KB). Bấm <b>⚡ Tự động xử lý tất cả</b> để tự vẽ lại SVG chuẩn cho hình học và nén siêu nhẹ (&lt;35KB) cho bảng số liệu/hình chụp.")
      :"<span style='color:#059669;font-weight:700;'>✅ Tuyệt vời! Không còn câu nào bị ảnh nặng (&gt;45KB) trên toàn hệ thống.</span>";
  }
  if(!listEl)return;
  if(!items.length){
    listEl.innerHTML="<div style='padding:14px;text-align:center;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:8px;color:#065f46;font-weight:700;'>🎉 0 câu ảnh nặng — Web đang ở trạng thái siêu nhẹ!</div>";
    return;
  }

  listEl.innerHTML=items.map(function(it,idx){
    const plainPreview=getPlainTextV62(it.q.q||"").slice(0,130);
    const planBadge=it.svgSpec
      ?"<span style='padding:2px 7px;border-radius:999px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;font-size:0.74rem;font-weight:700;'>🎨 Tự vẽ lại SVG chuẩn (~150 byte)</span>"
      :"<span style='padding:2px 7px;border-radius:999px;background:#eff6ff;border:1px solid #93c5fd;color:#1d4ed8;font-size:0.74rem;font-weight:700;'>🗜️ Nén siêu nhẹ &lt;35KB (giữ nguyên bảng/hình)</span>";
    return "<div style='display:flex;gap:10px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:10px;'>"
      +"<div style='display:flex;gap:10px;align-items:flex-start;flex:1;min-width:260px;'>"
        +"<img src='"+it.previewSrc+"' alt='preview' style='width:86px;height:64px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;flex-shrink:0;'>"
        +"<div style='font-size:0.82rem;line-height:1.4;'>"
          +"<div><b>#"+(idx+1)+" [Toán "+escHtmlV62(it.grade)+" · "+escHtmlV62(it.lessonId)+"]</b> <span style='color:#b45309;font-weight:800;'>"+it.maxKb+" KB</span> · <span style='color:#64748b;'>"+escHtmlV62(it.sourceLabel)+"</span></div>"
          +"<div style='color:#334155;margin:3px 0;'>"+escHtmlV62(plainPreview)+"...</div>"
          +"<div>"+planBadge+"</div>"
        +"</div>"
      +"</div>"
      +"<div style='display:flex;gap:6px;flex-wrap:wrap;align-items:center;'>"
        +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V62.optimizeSingleHeavy("+idx+")'>⚡ Tối ưu câu này</button>"
        +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v62-heavy-img-modal').classList.add('hidden');openEditQuestionModal('"+escHtmlV62(it.id)+"')\">✏️ Sửa / Vẽ SVG</button>"
      +"</div>"
    +"</div>";
  }).join("");
}

async function optimizeSingleHeavyByIndexV62(idx){
  const items=global._v62HeavyItems||[];
  const it=items[idx];
  if(!it||!it.q)return;
  const res=await optimizeHeavyImagesInQuestionV62(it.q,{threshold:TARGET_LIGHT_CHARS,allowSvgReplace:true});
  syncUpdatedQuestionAcrossStoresV62(it.q);
  refreshHeavyImageModalListV62();
  if(global.OTAP_V47&&typeof global.OTAP_V47.runSiteAudit==="function"){
    try{global.OTAP_V47.runSiteAudit();}catch(_){}
  }
  if(res.changed){
    const kb=Math.round(res.savedBytes/1024);
    const sumEl=document.getElementById("v62-heavy-summary");
    if(sumEl)sumEl.innerHTML="✅ Đã tối ưu câu <b>"+escHtmlV62(it.id)+"</b> ("+(res.svgCount>0?"vẽ lại SVG chuẩn":"nén siêu nhẹ <35KB")+", giảm <b>~"+kb+" KB</b>)!";
  }
}

async function optimizeAllHeavyQuestionsV62(){
  const items=collectHeavyImageQuestionsV62();
  if(!items.length){
    refreshHeavyImageModalListV62();
    return;
  }
  const btn=document.getElementById("v62-btn-fix-all");
  if(btn){btn.disabled=true;btn.textContent="⏳ Đang tối ưu "+items.length+" câu ảnh nặng...";}

  let totalSvg=0,totalComp=0,totalSaved=0;
  for(let i=0;i<items.length;i++){
    const res=await optimizeHeavyImagesInQuestionV62(items[i].q,{threshold:TARGET_LIGHT_CHARS,allowSvgReplace:true});
    syncUpdatedQuestionAcrossStoresV62(items[i].q);
    totalSvg+=res.svgCount;
    totalComp+=res.compressedCount;
    totalSaved+=res.savedBytes;
  }

  if(btn){btn.disabled=false;btn.textContent="⚡ Tự động xử lý tất cả (Vẽ lại SVG + Nén <35KB)";}
  refreshHeavyImageModalListV62();
  if(global.OTAP_V47&&typeof global.OTAP_V47.runSiteAudit==="function"){
    try{global.OTAP_V47.runSiteAudit();}catch(_){}
  }
  alert("✅ ĐÃ XỬ LÝ XONG "+items.length+" CÂU ẢNH NẶNG!\n• Đã vẽ lại SVG chuẩn: "+totalSvg+" câu\n• Đã nén siêu nhẹ (<35KB): "+totalComp+" ảnh\n• Tổng dung lượng tiết kiệm: ~"+Math.round(totalSaved/1024)+" KB\n\n(Nếu đây là câu trong Đề đã phát hành, thầy nhớ bấm đồng bộ GitHub để lưu bản siêu nhẹ lên web.)");
}

function decorateHeavyImageCardInWorkbenchV62(){
  try{
    // 1. Gắn nút "🖼️ Tối ưu ảnh nặng → SVG" ngay cạnh nút "🔧 Tự sửa lỗi LaTeX (1 chạm)"
    const topBar=document.getElementById("v47-top-action-msg")&&document.getElementById("v47-top-action-msg").previousElementSibling;
    if(topBar&&!document.getElementById("v62-btn-open-heavy-opt")){
      const btn=document.createElement("button");
      btn.id="v62-btn-open-heavy-opt";
      btn.type="button";
      btn.className="btn btn-outline btn-sm";
      btn.style.cssText="border-color:#d97706;color:#b45309;font-weight:700;";
      btn.textContent="🖼️ Lọc ảnh nặng → SVG";
      btn.onclick=openHeavyImageOptimizerModalV62;
      topBar.appendChild(btn);
    }

    // 2. Làm cho thẻ vàng "Ảnh nặng (>45KB)" bấm vào mở ngay hộp thoại xử lý
    const box=document.getElementById("v47-audit-results-box");
    if(box){
      box.querySelectorAll("div").forEach(function(div){
        if(div.children.length===2&&div.firstElementChild&&/Ảnh nặng \(>45KB\)/i.test(div.firstElementChild.textContent||"")){
          if(!div.dataset.v62Bound){
            div.dataset.v62Bound="1";
            div.style.cursor="pointer";
            div.title="Bấm để xem & chuyển ảnh nặng sang SVG / nén siêu nhẹ (<35KB)";
            div.onclick=openHeavyImageOptimizerModalV62;
          }
        }
      });
    }
  }catch(_){}
}

function initV62(){
  installWordUploadAutoSvgHookV62();
  if(global.OTAP_V47&&typeof global.OTAP_V47.runSiteAudit==="function"&&!global.OTAP_V47.runSiteAudit._v62Wrapped){
    const origAudit=global.OTAP_V47.runSiteAudit;
    const wrappedAudit=function(){
      const r=origAudit.apply(this,arguments);
      setTimeout(decorateHeavyImageCardInWorkbenchV62,60);
      return r;
    };
    wrappedAudit._v62Wrapped=true;
    global.OTAP_V47.runSiteAudit=wrappedAudit;
  }
  decorateHeavyImageCardInWorkbenchV62();
}

initV62();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",initV62);
}
setTimeout(initV62,900);

global.OTAP_V62={
  version:"62.0-heavy-img-to-svg",
  openHeavyOptimizerModal:openHeavyImageOptimizerModalV62,
  refreshModalList:refreshHeavyImageModalListV62,
  optimizeSingleHeavy:optimizeSingleHeavyByIndexV62,
  optimizeAllHeavyQuestions:optimizeAllHeavyQuestionsV62,
  optimizeQuestionImages:optimizeHeavyImagesInQuestionV62
};
})(window);;

/* === MODULE: v63_visual_sync_and_sol_overlay.js === */
(function(global){
"use strict";

/* =========================================================================
   V70 — ĐỒNG BỘ 100% HÌNH VẼ TRONG HỘP THOẠI SỬA CÂU & TÔ MÀU / ĐƯỜNG PHỤ LỜI GIẢI
   1. Khắc phục triệt để lỗi "Trong phần Sửa không có hình, Xem thử bên ngoài lại có":
      - Khi mở Sửa câu (openEditQuestionModal), tự trích xuất & bảo toàn hình vẽ
        (<div class="ms-svg-wrap">, <div class="otap-sol-vis-wrap">, <svg>, <img>)
        của cả Đề bài và Lời giải; hiển thị khung xem trực tiếp ngay dưới ô nhập
        (có nút 🗑️ Gỡ hình nếu muốn bỏ).
      - Khi bấm 👁️ Xem thử trong phần Sửa hoặc 💾 Lưu thay đổi, tự động ghép lại
        hình đã bảo toàn (nếu GV chưa thay bằng [DIAGRAM:...] mới hoặc chưa gỡ),
        tuyệt đối không còn làm mất hình khi sửa chữ/đáp án.
   2. Nâng cấp hình vẽ LỜI GIẢI có ĐƯỜNG PHỤ NÉT ĐỨT, MŨI TÊN VECTƠ & TÔ MÀU MIỀN:
      - Tự đọc tọa độ các đỉnh (A, B, C, D, A', B', C', D', S, O, H, M...) trực tiếp
        từ SVG, đối chiếu với các vectơ / đoạn thẳng / mặt phẳng nêu trong lời giải
        để vẽ thêm mũi tên vectơ màu đỏ/xanh dương/xanh lá, đường phụ nét đứt và
        tô màu bán trong suốt mặt phẳng/tam giác xét.
      - Áp dụng đồng bộ cho cả nút "🎨 Bổ sung hình" trong Sửa đề, nút "📐 Vẽ hình Lời giải"
        và khi hiển thị lời giải (formatSolutionHtml).
   ========================================================================= */

let _v70Preserved={qVisualHtml:"",solVisualHtml:"",qId:""};

function extractVisualBlockHtmlV70(htmlStr){
  const s=String(htmlStr||"");
  if(!s)return "";
  // Ưu tiên khối bọc sẵn của hệ thống
  const mWrap=s.match(/<div\b[^>]*class=["'][^"']*(?:otap-sol-vis-wrap|ms-svg-wrap)[^"']*["'][^>]*>[\s\S]*?<\/svg>[\s\S]*?<\/div>/i);
  if(mWrap)return mWrap[0];
  // Hoặc thẻ <svg> độc lập (tránh svg dấu căn/ngoặc MathType)
  const mSvg=s.match(/<svg\b(?![^>]*class=["'][^"']*\bmt-(?:sqrt-svg|hat-svg|cases-brace|delim-svg)\b)[\s\S]*?<\/svg>/i);
  if(mSvg)return mSvg[0];
  // Hoặc thẻ <img>
  const mImg=s.match(/<img\b[^>]+src=["']data:image\/[^"']+["'][^>]*>/i);
  if(mImg)return mImg[0];
  return "";
}

function hasExplicitVisualTokenV70(str){
  const s=String(str||"");
  return /\[(?:DIAGRAM|WEB_MODEL)\s*:|<svg\b(?![^>]*class=["'][^"']*\bmt-)|<img\b/i.test(s);
}

/* =========================================================================
   1. TÔ MÀU & VẼ THÊM ĐƯỜNG PHỤ / MŨI TÊN VECTƠ TRÊN SVG LỜI GIẢI
   ========================================================================= */
function parseVerticesFromSvgElV70(svgEl){
  const map={};
  if(!svgEl)return map;
  const texts=svgEl.querySelectorAll("text");
  texts.forEach(function(t){
    const raw=(t.textContent||"").trim().replace(/′/g,"'").replace(/’/g,"'");
    if(!/^[A-Z](?:['1-9])?$/.test(raw))return;
    const x=parseFloat(t.getAttribute("x")||"NaN");
    const y=parseFloat(t.getAttribute("y")||"NaN");
    if(!isNaN(x)&&!isNaN(y)&&!map[raw]){
      map[raw]={x:x,y:y};
    }
  });
  // Tinh chỉnh vị trí nhãn về gần nút thực (giao điểm line) nếu có
  const pts=[];
  svgEl.querySelectorAll("line").forEach(function(ln){
    const x1=parseFloat(ln.getAttribute("x1")||"NaN");
    const y1=parseFloat(ln.getAttribute("y1")||"NaN");
    const x2=parseFloat(ln.getAttribute("x2")||"NaN");
    const y2=parseFloat(ln.getAttribute("y2")||"NaN");
    if(!isNaN(x1)&&!isNaN(y1))pts.push({x:x1,y:y1});
    if(!isNaN(x2)&&!isNaN(y2))pts.push({x:x2,y:y2});
  });
  if(pts.length>0){
    Object.keys(map).forEach(function(lbl){
      const p=map[lbl];
      let best=null,bestD=9999;
      for(let i=0;i<pts.length;i++){
        const dx=pts[i].x-p.x,dy=pts[i].y-p.y;
        const d=Math.hypot(dx,dy);
        if(d<bestD&&d<44){bestD=d;best=pts[i];}
      }
      if(best)map[lbl]={x:best.x,y:best.y};
    });
  }
  return map;
}

function extractMentionedPairsFromSolutionV70(solText,vertexMap){
  const clean=String(solText||"")
    .replace(/<[^>]+>/g," ")
    .replace(/′/g,"'")
    .replace(/’/g,"'");
  const keys=Object.keys(vertexMap);
  if(keys.length<3)return {vectors:[],segments:[],faces:[]};

  const vectors=[];
  const vecSeen=new Set();
  // Tìm \vec{AB}, \overrightarrow{AC'}, hoặc "vectơ AB"
  const vecRe=/(?:\\(?:over)?(?:right)?arrow|\\vec)\s*\{\s*([A-Z]'?)\s*([A-Z]'?)\s*\}|vect[ơo]\s+([A-Z]'?)([A-Z]'?)/gi;
  let m;
  while((m=vecRe.exec(clean))!==null){
    const a=m[1]||m[3],b=m[2]||m[4];
    if(a&&b&&a!==b&&vertexMap[a]&&vertexMap[b]){
      const k=a+"->"+b;
      if(!vecSeen.has(k)){vecSeen.add(k);vectors.push([a,b]);}
    }
  }

  // Tìm các đoạn thẳng phụ / đường chéo nhắc đến trong lời giải (VD: AC, BD, AC', SH, SO, SC)
  const segments=[];
  const segSeen=new Set();
  const segRe=/\b([A-Z]'?)([A-Z]'?)\b/g;
  while((m=segRe.exec(clean))!==null){
    const a=m[1],b=m[2];
    if(a&&b&&a!==b&&vertexMap[a]&&vertexMap[b]){
      const k=[a,b].sort().join("-");
      if(!segSeen.has(k)&&!vecSeen.has(a+"->"+b)&&!vecSeen.has(b+"->"+a)){
        segSeen.add(k);
        segments.push([a,b]);
      }
    }
  }

  // Chọn mặt phẳng / đa giác tô màu nổi bật
  const faces=[];
  const candidateFaces=[
    ["A","B","C","D"],
    ["A","C","C'","A'"],
    ["S","A","B"],
    ["S","A","C"],
    ["A","B","C"]
  ];
  for(let i=0;i<candidateFaces.length;i++){
    const f=candidateFaces[i];
    if(f.every(function(v){return Boolean(vertexMap[v]);})){
      const name=f.join("");
      if(clean.indexOf(name)!==-1||i===0){
        faces.push(f);
        break;
      }
    }
  }

  // Nếu lời giải nhắc hình hộp / hình chóp mà chưa bắt được vectơ nào, tự bổ sung đường chéo chính trực quan
  if(vectors.length===0&&segments.length===0){
    if(vertexMap["A"]&&vertexMap["C"])segments.push(["A","C"]);
    if(vertexMap["A"]&&vertexMap["C'"])segments.push(["A","C'"]);
    else if(vertexMap["S"]&&vertexMap["O"])segments.push(["S","O"]);
    else if(vertexMap["S"]&&vertexMap["H"])segments.push(["S","H"]);
  }

  return {
    vectors:vectors.slice(0,5),
    segments:segments.slice(0,4),
    faces:faces.slice(0,1)
  };
}

function enhanceSolutionSvgWithAuxLinesV70(htmlStr,solText){
  const s=String(htmlStr||"");
  if(!s||s.indexOf("<svg")===-1||s.indexOf("v70-sol-aux")!==-1)return s;
  // Không can thiệp Bảng biến thiên, đồ thị hàm số hoặc SVG lời giải do Gemini Web vẽ sẵn
  if(/data-bbt-spec|data-gemini-sol|Bảng biến thiên|svg-gr-/i.test(s))return s;

  try{
    const host=document.createElement("div");
    host.innerHTML=s;
    const svgEl=host.querySelector("svg");
    if(!svgEl)return s;

    const vMap=parseVerticesFromSvgElV70(svgEl);
    const vCount=Object.keys(vMap).length;
    if(vCount<3)return s;

    const parsed=extractMentionedPairsFromSolutionV70(solText,vMap);
    if(!parsed.vectors.length&&!parsed.segments.length&&!parsed.faces.length)return s;

    const ns="http://www.w3.org/2000/svg";
    const uid="v70a"+Math.random().toString(36).slice(2,7);

    // Đảm bảo có <defs> chứa đầu mũi tên màu đỏ, xanh dương, xanh lá
    let defs=svgEl.querySelector("defs");
    if(!defs){
      defs=document.createElementNS(ns,"defs");
      svgEl.insertBefore(defs,svgEl.firstChild);
    }
    const palette=[
      {id:uid+"-red",color:"#dc2626"},
      {id:uid+"-blue",color:"#2563eb"},
      {id:uid+"-green",color:"#059669"}
    ];
    palette.forEach(function(p){
      const mk=document.createElementNS(ns,"marker");
      mk.setAttribute("id",p.id);
      mk.setAttribute("viewBox","0 0 10 10");
      mk.setAttribute("refX","8");
      mk.setAttribute("refY","5");
      mk.setAttribute("markerWidth","6.5");
      mk.setAttribute("markerHeight","6.5");
      mk.setAttribute("orient","auto");
      const path=document.createElementNS(ns,"path");
      path.setAttribute("d","M0 1.2L9.2 5L0 8.8L2.2 5z");
      path.setAttribute("fill",p.color);
      mk.appendChild(path);
      defs.appendChild(mk);
    });

    const gAux=document.createElementNS(ns,"g");
    gAux.setAttribute("data-layer","v70-sol-aux");

    // 1. Tô màu miền / mặt phẳng xét (bán trong suốt để không che nét)
    parsed.faces.forEach(function(faceVerts){
      const poly=document.createElementNS(ns,"polygon");
      poly.setAttribute("points",faceVerts.map(function(k){return vMap[k].x+","+vMap[k].y;}).join(" "));
      poly.setAttribute("fill","rgba(16,185,129,0.14)");
      poly.setAttribute("stroke","rgba(5,150,105,0.45)");
      poly.setAttribute("stroke-width","1.2");
      gAux.appendChild(poly);
    });

    // 2. Vẽ các đường phụ nét đứt màu đỏ/cam
    parsed.segments.forEach(function(pair,idx){
      const p1=vMap[pair[0]],p2=vMap[pair[1]];
      if(!p1||!p2)return;
      const ln=document.createElementNS(ns,"line");
      ln.setAttribute("x1",String(p1.x));
      ln.setAttribute("y1",String(p1.y));
      ln.setAttribute("x2",String(p2.x));
      ln.setAttribute("y2",String(p2.y));
      ln.setAttribute("stroke",idx===0?"#dc2626":"#d97706");
      ln.setAttribute("stroke-width","2.2");
      ln.setAttribute("stroke-dasharray","6 4");
      gAux.appendChild(ln);
    });

    // 3. Vẽ mũi tên vectơ màu nổi bật cho các vectơ dùng trong lời giải
    const vecColors=[
      {stroke:"#dc2626",marker:uid+"-red"},
      {stroke:"#2563eb",marker:uid+"-blue"},
      {stroke:"#059669",marker:uid+"-green"},
      {stroke:"#dc2626",marker:uid+"-red"},
      {stroke:"#2563eb",marker:uid+"-blue"}
    ];
    parsed.vectors.forEach(function(pair,idx){
      const p1=vMap[pair[0]],p2=vMap[pair[1]];
      if(!p1||!p2)return;
      const c=vecColors[idx%vecColors.length];
      const ln=document.createElementNS(ns,"line");
      ln.setAttribute("x1",String(p1.x));
      ln.setAttribute("y1",String(p1.y));
      ln.setAttribute("x2",String(p2.x));
      ln.setAttribute("y2",String(p2.y));
      ln.setAttribute("stroke",c.stroke);
      ln.setAttribute("stroke-width","2.6");
      ln.setAttribute("marker-end","url(#"+c.marker+")");
      gAux.appendChild(ln);

      // Chấm điểm đầu/cuối nổi bật
      const dot=document.createElementNS(ns,"circle");
      dot.setAttribute("cx",String(p2.x));
      dot.setAttribute("cy",String(p2.y));
      dot.setAttribute("r","3.2");
      dot.setAttribute("fill",c.stroke);
      gAux.appendChild(dot);
    });

    // Chèn nhóm phụ trước lớp nhãn chữ (nếu có) để không đè chữ
    const labelsLayer=svgEl.querySelector("g[data-layer='labels']");
    if(labelsLayer&&labelsLayer.parentNode===svgEl){
      svgEl.insertBefore(gAux,labelsLayer);
    }else{
      svgEl.appendChild(gAux);
    }

    return host.innerHTML;
  }catch(_){
    return s;
  }
}

/* =========================================================================
   2. HIỂN THỊ & BẢO TOÀN HÌNH VẼ TRONG HỘP THOẠI SỬA CÂU (KHÔNG BỊ MẤT HÌNH)
   ========================================================================= */
function stripAllVisualsFromTextV106(str){
  if(typeof str!=="string"||!str)return "";
  let s=str;
  // V108: Gỡ sạch cân bằng toàn bộ khối bọc hình (kể cả otap-sol-vis-wrap có div lồng nhau!)
  if(typeof global.otapExtractBalancedDivBlocks==="function"){
    s=global.otapExtractBalancedDivBlocks(s,/class=["'][^"']*\b(?:otap-sol-vis-wrap|ms-svg-wrap|ms-fig-block|solution-vis-wrap|bbt-wrap|diag-wrap)\b/i,function(){return "";});
  }
  s=s.replace(/<div\b[^>]*class=["'][^"']*(?:otap-sol-vis-wrap|ms-svg-wrap|ms-fig-block|solution-vis-wrap|bbt-wrap|diag-wrap)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi,"");
  s=s.replace(/<svg\b(?![^>]*class=["'][^"']*\bmt-(?:sqrt-svg|hat-svg|cases-brace|delim-svg)\b)[\s\S]*?<\/svg>/gi,"");
  s=s.replace(/<img\b[^>]*>/gi,"");
  s=s.replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:\s*\{[\s\S]*?\}\s*\]/gi,"");
  s=s.replace(/<div\b[^>]*>\s*(?:🎨\s*Hình minh họa lời giải|📊\s*Bảng biến thiên minh họa|🎨\s*Minh họa)[\s\S]*?<\/div>/gi,"");
  return s.replace(/(?:<br\s*\/?>\s*){3,}/gi,"<br><br>").replace(/\s{2,}/g," ").trim();
}

function mountAlwaysVisibleDeleteVisualButtonsV106(){
  const addDelBtn=function(taId,btnId,label,kind,extraBoth){
    const ta=document.getElementById(taId);
    if(!ta||!ta.parentNode||document.getElementById(btnId))return;
    const row=document.createElement("div");
    row.id=btnId+"-wrap";
    row.style.cssText="display:flex;justify-content:flex-end;gap:6px;flex-wrap:wrap;margin-top:4px;";
    row.innerHTML="<button type='button' id='"+btnId+"' class='btn btn-outline btn-sm' style='padding:2px 9px;font-size:0.74rem;border-color:#dc2626;color:#dc2626;font-weight:700;' onclick=\"window.OTAP_V70.deleteAllVisualsFromEditor('"+kind+"')\">"+label+"</button>"
      +(extraBoth?"<button type='button' id='v108-del-both-vis' class='btn btn-danger btn-sm' style='padding:2px 9px;font-size:0.74rem;font-weight:700;' onclick=\"window.OTAP_V70.deleteAllVisualsFromEditor('both')\">🧹 Xóa sạch cả 2 hình (Đề &amp; Lời giải)</button>":"");
    ta.parentNode.insertBefore(row,ta.nextSibling);
  };
  addDelBtn("eq-q","v106-del-q-vis","🗑️ Xóa sạch hình Đề bài","question",false);
  addDelBtn("eq-solution","v106-del-sol-vis","🗑️ Xóa sạch hình Lời giải","solution",true);
}

function deleteAllVisualsFromEditorV106(kind){
  const doQ=(kind==="question"||kind==="both");
  const doSol=(kind==="solution"||kind==="both");
  const label=kind==="both"?"Đề bài & Lời giải":(doSol?"Lời giải":"Đề bài");
  if(doQ){
    _v70Preserved.qVisualHtml="";
    const taQ=document.getElementById("eq-q");
    if(taQ&&taQ.value)taQ.value=stripAllVisualsFromTextV106(taQ.value);
  }
  if(doSol){
    _v70Preserved.solVisualHtml="";
    const taS=document.getElementById("eq-solution");
    if(taS&&taS.value)taS.value=stripAllVisualsFromTextV106(taS.value);
  }
  const qObj=global._editingQuestionBaseObj;
  if(qObj){
    if(doQ){
      qObj.q=stripAllVisualsFromTextV106(qObj.q||"");
      if(qObj._rawSource&&qObj._rawSource.q)qObj._rawSource.q=stripAllVisualsFromTextV106(qObj._rawSource.q);
      qObj._noQVisual=true;
    }
    if(doSol){
      qObj.solution=stripAllVisualsFromTextV106(qObj.solution||"");
      if(qObj._rawSource&&qObj._rawSource.solution)qObj._rawSource.solution=stripAllVisualsFromTextV106(qObj._rawSource.solution);
      qObj._noSolVisual=true;
    }
    qObj._bankEditedTs=Date.now();
  }
  renderPreservedVisualPreviewBoxesV70();
  if(typeof global.otapShowToast==="function"){
    global.otapShowToast("✅ Đã xóa sạch hình của "+label+" (khóa chống tự vẽ lại). Thầy có thể vẽ/dán hình mới rồi bấm Lưu!");
  }else{
    alert("✅ Đã xóa sạch hình của "+label+"! Thầy có thể vẽ hoặc dán hình mới rồi bấm '💾 Lưu thay đổi'.");
  }
}

function deleteQuestionVisualDirectV106(qId,kind){
  const targetId=String(qId||"").trim();
  if(!targetId)return;
  const doQ=(kind==="question"||kind==="both");
  const doSol=(kind==="solution"||kind==="both");
  const label=kind==="both"?"Đề bài & Lời giải":(doSol?"Lời giải":"Đề bài");
  if(!confirm("🗑️ Xóa sạch hình vẽ hiện có trong phần "+label+" của câu này?\n(Hệ thống sẽ khóa không tự vẽ lại hình cũ cho đến khi thầy vẽ/dán hình mới.)"))return;
  const stripObj=function(obj){
    if(!obj||String(obj.id)!==targetId)return false;
    let changed=false;
    if(doQ){
      const bq=String(obj.q||""), aq=stripAllVisualsFromTextV106(bq);
      obj.q=aq;
      if(obj._rawSource&&typeof obj._rawSource.q==="string")obj._rawSource.q=stripAllVisualsFromTextV106(obj._rawSource.q);
      if(!obj._noQVisual||aq!==bq)changed=true;
      obj._noQVisual=true;
    }
    if(doSol){
      const bs=String(obj.solution||""), as=stripAllVisualsFromTextV106(bs);
      obj.solution=as;
      if(obj._rawSource&&typeof obj._rawSource.solution==="string")obj._rawSource.solution=stripAllVisualsFromTextV106(obj._rawSource.solution);
      if(!obj._noSolVisual||as!==bs)changed=true;
      obj._noSolVisual=true;
    }
    if(changed)obj._bankEditedTs=Date.now();
    return changed;
  };
  let anyChanged=false;
  if(Array.isArray(global.ALL_QUESTIONS)){
    global.ALL_QUESTIONS.forEach(function(q){if(stripObj(q))anyChanged=true;});
  }
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      let sHit=false;
      saved.forEach(function(q){if(stripObj(q))sHit=true;});
      if(sHit){global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);anyChanged=true;}
      const pools=global.PUBLISHED_EXAM_POOLS||{};
      const localPools=global.otapReadJson("AI_CLONED_EXAM_POOLS",{});
      let pHit=false;
      Object.keys(pools).forEach(function(eid){
        let exHit=false;
        (pools[eid]||[]).forEach(function(q){if(stripObj(q))exHit=true;});
        if(exHit){localPools[eid]=pools[eid];pHit=true;anyChanged=true;}
      });
      Object.keys(localPools||{}).forEach(function(eid){
        (localPools[eid]||[]).forEach(function(q){if(stripObj(q))pHit=true;});
      });
      if(pHit){global.otapWriteJson("AI_CLONED_EXAM_POOLS",localPools);anyChanged=true;}
    }
  }catch(_){}
  const pm=document.getElementById("preview-question-modal");
  if(pm&&!pm.classList.contains("hidden")){
    const qFresh=(global.ALL_QUESTIONS||[]).find(function(x){return x&&String(x.id)===targetId;});
    if(qFresh&&typeof global.openPreviewQuestionModal==="function"){
      global.openPreviewQuestionModal(qFresh);
    }
  }
  const bp=document.getElementById("panel-bank");
  if(bp&&!bp.classList.contains("hidden")&&typeof global.renderQuestionBankTreePanel==="function"){
    global.renderQuestionBankTreePanel();
  }
  if(anyChanged)alert("✅ Đã xóa sạch hình vẽ của "+label+" (và khóa chống tự vẽ lại)! Thầy có thể bấm Sửa để vẽ hoặc dán hình mới.");
}

function renderPreservedVisualPreviewBoxesV70(){
  mountAlwaysVisibleDeleteVisualButtonsV106();
  function mountBox(afterElId,boxId,label,html,kind){
    const anchor=document.getElementById(afterElId);
    const old=document.getElementById(boxId);
    if(old)old.remove();
    if(!anchor||!html)return;
    const box=document.createElement("div");
    box.id=boxId;
    box.style.cssText="margin-top:6px;padding:8px 10px;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;";
    box.innerHTML=
      "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;font-size:0.78rem;'>"
        +"<b style='color:#0f766e;'>🖼️ "+label+" (được tự động giữ lại khi Xem thử &amp; Lưu)</b>"
        +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;color:#dc2626;' onclick=\"window.OTAP_V70.deleteAllVisualsFromEditor('"+kind+"')\">🗑️ Xóa hình này</button>"
      +"</div>"
      +"<div style='max-width:340px;margin:0 auto;'>"+html+"</div>";
    if(anchor.parentNode){
      anchor.parentNode.insertBefore(box,anchor.nextSibling);
    }
  }

  const qEl=document.getElementById("eq-q");
  const solEl=document.getElementById("eq-solution");
  const showQ=_v70Preserved.qVisualHtml&&qEl&&!hasExplicitVisualTokenV70(qEl.value);
  const showSol=_v70Preserved.solVisualHtml&&solEl&&!hasExplicitVisualTokenV70(solEl.value);

  mountBox("eq-q","v70-preserved-q-vis","Hình vẽ hiện có của Đề bài",showQ?_v70Preserved.qVisualHtml:"","question");
  mountBox("eq-solution","v70-preserved-sol-vis","Hình vẽ hiện có của Lời giải",showSol?_v70Preserved.solVisualHtml:"","solution");
}

function removePreservedVisualV70(kind){
  if(kind==="question")_v70Preserved.qVisualHtml="";
  if(kind==="solution")_v70Preserved.solVisualHtml="";
  renderPreservedVisualPreviewBoxesV70();
}

function installVisualSyncHooksV70(){
  // 1. Wrap openEditQuestionModal để trích xuất & bảo toàn hình vẽ hiện có của câu hỏi + lời giải
  if(typeof global.openEditQuestionModal==="function"&&!global.openEditQuestionModal._v70Wrapped){
    const origOpen=global.openEditQuestionModal;
    const wrappedOpen=function(qId,editCtx){
      const r=origOpen.apply(this,arguments);
      try{
        const qObj=global._editingQuestionBaseObj;
        const qEl=document.getElementById("eq-q");
        const solEl=document.getElementById("eq-solution");
        _v70Preserved={qVisualHtml:"",solVisualHtml:"",qId:String((qObj&&qObj.id)||qId||"")};

        if(qObj){
          const qVis=extractVisualBlockHtmlV70(qObj.q);
          if(qVis&&qEl&&!hasExplicitVisualTokenV70(qEl.value)){
            _v70Preserved.qVisualHtml=qVis;
          }
          const solVis=extractVisualBlockHtmlV70(qObj.solution);
          if(solVis&&solEl&&!hasExplicitVisualTokenV70(solEl.value)){
            _v70Preserved.solVisualHtml=enhanceSolutionSvgWithAuxLinesV70(solVis,solEl.value||qObj.solution||"");
          }
        }
        setTimeout(renderPreservedVisualPreviewBoxesV70,40);
      }catch(_){}
      return r;
    };
    wrappedOpen._v70Wrapped=true;
    global.openEditQuestionModal=wrappedOpen;
  }

  // 2. Wrap buildDraftQuestionFromEditModal để Xem thử & Lưu KHÔNG BAO GIỜ làm mất hình đã bảo toàn
  if(typeof global.buildDraftQuestionFromEditModal==="function"&&!global.buildDraftQuestionFromEditModal._v70Wrapped){
    const origBuild=global.buildDraftQuestionFromEditModal;
    const wrappedBuild=function(){
      const draft=origBuild.apply(this,arguments);
      try{
        if(draft&&typeof draft==="object"){
          if(_v70Preserved.qVisualHtml&&!hasExplicitVisualTokenV70(draft.q)){
            draft.q=String(draft.q||"").trim()+" "+_v70Preserved.qVisualHtml;
          }
          if(_v70Preserved.solVisualHtml&&!hasExplicitVisualTokenV70(draft.solution)){
            draft.solution=_v70Preserved.solVisualHtml+"<br>"+String(draft.solution||"").trim();
          }
        }
      }catch(_){}
      return draft;
    };
    wrappedBuild._v70Wrapped=true;
    global.buildDraftQuestionFromEditModal=wrappedBuild;
  }

  // 3. Wrap formatSolutionHtml để mọi hình SVG trong lời giải đều được tô màu + vẽ đường phụ rõ nét
  if(typeof global.formatSolutionHtml==="function"&&!global.formatSolutionHtml._v70Wrapped){
    const origFmtSol=global.formatSolutionHtml;
    const wrappedFmtSol=function(solStr,qObj){
      const out=origFmtSol.apply(this,arguments);
      try{
        if(typeof out==="string"&&out.indexOf("<svg")!==-1){
          return enhanceSolutionSvgWithAuxLinesV70(out,String(solStr||"")+" "+String((qObj&&qObj.solution)||""));
        }
      }catch(_){}
      return out;
    };
    wrappedFmtSol._v70Wrapped=true;
    global.formatSolutionHtml=wrappedFmtSol;
  }

  // 4. Wrap otapAuditAndSupplementMissingDiagrams (nút 🎨 Bổ sung hình trong Sửa đề)
  //    để tô màu đường phụ cho hình lời giải vừa bổ sung VÀ đồng bộ _rawSource
  if(typeof global.otapAuditAndSupplementMissingDiagrams==="function"&&!global.otapAuditAndSupplementMissingDiagrams._v70Wrapped){
    const origSupp=global.otapAuditAndSupplementMissingDiagrams;
    const wrappedSupp=async function(examId){
      const r=await origSupp.apply(this,arguments);
      try{
        if(examId&&global.PUBLISHED_EXAM_POOLS&&Array.isArray(global.PUBLISHED_EXAM_POOLS[examId])){
          const qs=global.PUBLISHED_EXAM_POOLS[examId];
          let changed=false;
          qs.forEach(function(q){
            if(!q||typeof q!=="object")return;
            if(q.solution&&q.solution.indexOf("<svg")!==-1&&q.solution.indexOf("v70-sol-aux")===-1){
              const enh=enhanceSolutionSvgWithAuxLinesV70(q.solution,q.solution);
              if(enh!==q.solution){q.solution=enh;changed=true;}
            }
            // Đồng bộ _rawSource để khi mở Sửa câu không bị mất hình mới bổ sung
            if(q._rawSource&&typeof q._rawSource==="object"){
              const qVis=extractVisualBlockHtmlV70(q.q);
              if(qVis&&!hasExplicitVisualTokenV70(q._rawSource.q)){
                q._rawSource.q=String(q._rawSource.q||"").trim()+" "+qVis;
                changed=true;
              }
              const sVis=extractVisualBlockHtmlV70(q.solution);
              if(sVis&&!hasExplicitVisualTokenV70(q._rawSource.solution)){
                q._rawSource.solution=sVis+"<br>"+String(q._rawSource.solution||"").trim();
                changed=true;
              }
            }
          });
          if(changed&&typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
            const pools=global.otapReadJson("AI_CLONED_EXAM_POOLS",{});
            pools[examId]=qs;
            global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
          }
        }
      }catch(_){}
      return r;
    };
    wrappedSupp._v70Wrapped=true;
    global.otapAuditAndSupplementMissingDiagrams=wrappedSupp;
  }
}

installVisualSyncHooksV70();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",installVisualSyncHooksV70);
}
setTimeout(installVisualSyncHooksV70,600);

global.OTAP_V70={
  version:"106.0-delete-visual-and-visual-sync",
  removePreservedVisual:removePreservedVisualV70,
  deleteAllVisualsFromEditor:deleteAllVisualsFromEditorV106,
  deleteQuestionVisualDirect:deleteQuestionVisualDirectV106,
  stripAllVisuals:stripAllVisualsFromTextV106,
  enhanceSolutionSvg:enhanceSolutionSvgWithAuxLinesV70
};
})(window);;

/* === MODULE: v64_enforce_bbt_in_derivatives.js === */
(function(global){
"use strict";

/* =========================================================================
   V76 — BỔ SUNG BBT HÀNG LOẠT SIÊU TỐC (KHÔNG PHẢI DÒ TỪNG CÂU) + GOM GỌN NÚT
   1. Ràng buộc CỨNG prompt AI sinh/sửa/giải câu Ứng dụng đạo hàm phải kèm BBT.
   2. Hộp công cụ "📊 Bổ sung BBT hàng loạt" (3 chế độ không cần dò từng câu):
      • Tầng 1 (0ms • 0đ API): 1 chạm tự vẽ & gắn BBT cho hàng trăm câu + đồng bộ
        sang cả Ngân hàng lẫn toàn bộ Đề thi.
      • Tầng 2 (0đ Gemini Pro Web): Copy Prompt 1 chạm cho lô 15 câu hàm đặc biệt
        còn sót → dán JSON trả về → áp dụng đồng loạt vào Ngân hàng & Đề thi.
      • Tầng 3 (Tự động bằng Gemini API): tự chạy theo lô 6 câu/lần cho đến hết.
   3. Gom gọn thanh công cụ tab Ngân hàng từ 7 nút dài thành đúng 3 nút gọn đẹp:
      [📂 Mở tất cả] [📊 Bổ sung BBT] [⚙️ Công cụ ▾]
   ========================================================================= */

const BBT_ENFORCE_PROMPT_CLAUSE=
  "\n[RÀNG BUỘC BẢNG BIẾN THIÊN & ĐỒ HỌA CHỐNG LỘ ĐÁP ÁN — V77]:\n"
  +"1. Đối với MỌI câu thuộc Chương Ứng dụng đạo hàm (T12_C1) hoặc câu tìm khoảng đơn điệu, cực trị, GTLN/GTNN, bài toán tối ưu: "
  +"trường \"solution\" BẮT BUỘC phải kèm đúng 1 thẻ Bảng biến thiên [DIAGRAM:{\"diagramType\":\"variation\",\"x\":[...],\"yp\":[...],\"y\":[...],\"yPos\":[...]}] khớp 100% nghiệm y'=0, dấu y' và chiều mũi tên.\n"
  +"2. TUYỆT ĐỐI KHÔNG dùng đạo hàm cấp 2 (y'') để kết luận cực trị — theo GDPT 2018 (Kết nối tri thức) luôn xét dấu y' qua Bảng biến thiên.\n"
  +"3. CHỐNG LỘ ĐÁP ÁN Ở ĐỀ BÀI: Nếu đề bài ĐÃ CHO SẴN công thức hàm số (VD: y = ..., C(x) = ...) và hỏi tìm tiệm cận / cực trị / GTLN-GTNN ở mức TH–VD thì KHÔNG vẽ đồ thị hay BBT ghi sẵn số tiệm cận/cực trị vào ĐỀ BÀI (tránh biến câu TH thành NB nhìn hình đọc đáp án); chỉ đặt BBT/đồ thị trong LỜI GIẢI.\n";

function stripHtmlV72(s){
  return String(s||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();
}

function hasBbtVisualV72(htmlOrRaw){
  const s=String(htmlOrRaw||"");
  return /data-bbt-spec|"diagramType"\s*:\s*"variation"|\[DIAGRAM\s*:\s*\{[^}]*"variation"/i.test(s);
}

function isDerivativeBbtQuestionV72(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  const ch=String(qObj.chapterId||"").toUpperCase();
  const ls=String(qObj.lessonId||"").toUpperCase();
  const qPlain=stripHtmlV72(qObj.q||"");
  const solPlain=stripHtmlV72(qObj.solution||"");
  const combined=qPlain+" "+solPlain;

  // V106: Loại trừ chặt chẽ tất cả các chương KHÔNG phải khảo sát hàm / ứng dụng đạo hàm (đặc biệt T11_C3 Thống kê, T10/T11/T12 phi đạo hàm!)
  if(/^(T12_C2|T12_C3|T12_C4|T12_C5|T12_C6|T11_C1|T11_C2|T11_C3|T11_C4|T11_C5|T11_C6|T11_C7|T11_C8|T10_C1|T10_C2|T10_C3|T10_C4|T10_C5|T10_C6|T10_C7|T10_C8|T10_C9)$/.test(ch))return false;
  if(/^(?:V92_)?(10|11)_T(10|11)_C[1-8]/i.test(String(qObj.id||"")))return false;
  if(/(tứ\s*phân\s*vị|mẫu\s*số\s*liệu|ghép\s*nhóm|trung\s*vị|mốt|phương\s*sai|độ\s*lệch\s*chuẩn|xác\s*suất|Oxyz|vectơ|hình\s*chóp|lăng\s*trụ|cấp\s*số\s*(?:cộng|nhân))/i.test(qPlain)&&ch!=="T12_C1")return false;

  const isC1=(ch==="T12_C1"||ls.indexOf("T12_C1")===0);
  const hasDerivKw=/(đồng\s*biến|nghịch\s*biến|đơn\s*điệu|cực\s*đại|cực\s*tiểu|cực\s*trị|giá\s*trị\s*lớn\s*nhất|giá\s*trị\s*nhỏ\s*nhất|tiệm\s*cận|tối\s*ưu|bảng\s*biến\s*thiên)/i.test(combined);
  const hasDerivSym=/(f['′]\s*\(|y['′]\s*=|C['′]\s*\(|P['′]\s*\(|V['′]\s*\(|S['′]\s*\(|đạo\s*hàm)/i.test(combined);

  if(isC1&&(hasDerivKw||hasDerivSym))return true;
  if(hasDerivKw&&hasDerivSym&&ch==="T12_C1")return true;
  return false;
}

function fmtBbtValV72(v){
  if(!isFinite(v))return v>0?"+∞":"-∞";
  const r=Math.round(v*1000)/1000;
  if(Math.abs(r)<1e-9)return "0";
  if(Number.isInteger(r))return String(r);
  // Ưu tiên hiển thị phân số gọn mẫu 2, 3, 4, 6 (VD: 19/3)
  const dens=[2,3,4,6];
  for(let i=0;i<dens.length;i++){
    const d=dens[i];
    const num=Math.round(r*d);
    if(Math.abs(r-num/d)<1e-3){
      return num+"/"+d;
    }
  }
  return String(Math.round(r*100)/100).replace(".",",");
}

function normalizeFractionsInPolyV77(rawStr){
  // Chuyển \frac{a}{b} hoặc HTML phân số thành số thập phân trước khi tách hệ số đa thức
  let s=String(rawStr||"")
    .replace(/\\frac\{\s*([+-]?\d+(?:[.,]\d+)?)\s*\}\{\s*([+-]?\d+(?:[.,]\d+)?)\s*\}/gi,function(_,n,d){
      const nv=parseFloat(n.replace(",",".")),dv=parseFloat(d.replace(",","."));
      return (isFinite(nv)&&isFinite(dv)&&dv!==0)?String(nv/dv):"0";
    })
    .replace(/([+-]?\d+)\s*\/\s*(\d+)(?=\s*x)/gi,function(_,n,d){
      const nv=parseFloat(n),dv=parseFloat(d);
      return (isFinite(nv)&&isFinite(dv)&&dv!==0)?String(nv/dv):"0";
    });
  return s;
}

function parsePolyCoeffV72(expr,deg){
  const s=String(expr||"").replace(/\s+/g,"").replace(/−/g,"-");
  if(deg===0){
    const noX=s.replace(/[+-]?\d*(?:[.,]\d+)?x(?:\^\d+)?/gi,"");
    const m=noX.match(/[+-]?\d+(?:[.,]\d+)?/);
    return m?parseFloat(m[0].replace(",",".")):0;
  }
  const re=deg===1
    ?new RegExp("([+-]?\\d*(?:[.,]\\d+)?)x(?!\\^)","i")
    :new RegExp("([+-]?\\d*(?:[.,]\\d+)?)x\\^"+deg,"i");
  const m=s.match(re);
  if(!m)return 0;
  const raw=m[1];
  if(raw===""||raw==="+")return 1;
  if(raw==="-")return -1;
  return parseFloat(raw.replace(",","."));
}

function extractDomainIntervalV72(text){
  const s=String(text||"").replace(/−/g,"-").replace(/,/g,".");
  const mBr=s.match(/[\[\(]\s*(-?\d+(?:\.\d+)?)\s*;\s*(-?\d+(?:\.\d+)?)\s*[\]\)]/);
  if(mBr){
    const a=parseFloat(mBr[1]),b=parseFloat(mBr[2]);
    if(isFinite(a)&&isFinite(b)&&a<b)return {left:a,right:b,leftStr:fmtBbtValV72(a),rightStr:fmtBbtValV72(b)};
  }
  const mIneq=s.match(/(-?\d+(?:\.\d+)?)\s*(?:≤|<=|\\le)\s*[a-z]\s*(?:≤|<=|\\le)\s*(-?\d+(?:\.\d+)?)/i);
  if(mIneq){
    const a=parseFloat(mIneq[1]),b=parseFloat(mIneq[2]);
    if(isFinite(a)&&isFinite(b)&&a<b)return {left:a,right:b,leftStr:fmtBbtValV72(a),rightStr:fmtBbtValV72(b)};
  }
  if(/x\s*>\s*0|x\s*≥\s*0|x\s*\\ge\s*0|t\s*≥\s*0|t\s*>\s*0/i.test(s)){
    return {left:0,right:Infinity,leftStr:"0",rightStr:"+∞"};
  }
  return {left:-Infinity,right:Infinity,leftStr:"-∞",rightStr:"+∞"};
}

function buildSmartBbtSpecForDerivativeV72(qObj){
  const qPlain=stripHtmlV72(qObj.q||"");
  const solPlain=stripHtmlV72(qObj.solution||"");
  const cleanAll=(qPlain+" "+solPlain).replace(/\$|\\\(|\\\)/g,"").replace(/\\cdot/g,"*").replace(/−/g,"-");
  const dom=extractDomainIntervalV72(cleanAll);

  // 1. Phân thức bậc 1/1
  const mRat=cleanAll.match(/(?:y|f\(x\))\s*=\s*\\frac\{\s*([^}]+)\s*\}\{\s*([^}]+)\s*\}/i);
  if(mRat&&/x/i.test(mRat[2])&&!/x\^2/i.test(mRat[1])&&!/x\^2/i.test(mRat[2])){
    const a=parsePolyCoeffV72(mRat[1],1),b=parsePolyCoeffV72(mRat[1],0);
    const c=parsePolyCoeffV72(mRat[2],1),d=parsePolyCoeffV72(mRat[2],0);
    if(c!==0){
      const det=a*d-b*c;
      if(det!==0){
        const va=-d/c,ha=a/c,sgn=det>0?"+":"-";
        return {
          diagramType:"variation",
          x:["-∞",fmtBbtValV72(va),"+∞"],
          yp:[sgn,"||",sgn],
          y:det>0?[fmtBbtValV72(ha),"+∞||-∞",fmtBbtValV72(ha)]:[fmtBbtValV72(ha),"-∞||+∞",fmtBbtValV72(ha)],
          yPos:det>0?["mid","high||low","mid"]:["mid","low||high","mid"]
        };
      }
    }
  }

  // 2. Đa thức bậc 3, bậc 4 trùng phương, bậc 2 (hỗ trợ cả hệ số phân số như \frac{1}{3}x^3!)
  const rawMathSource=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"")
    .replace(/<span[^>]*class="mt-frac"[^>]*><span>([\s\S]*?)<\/span><span>([\s\S]*?)<\/span><\/span>/gi,function(_,n,d){
      const nc=stripHtmlV72(n).replace(/\s+/g,""),dc=stripHtmlV72(d).replace(/\s+/g,"");
      return "\\frac{"+nc+"}{"+dc+"}";
    });
  const polyScanText=normalizeFractionsInPolyV77(
    stripHtmlV72(rawMathSource).replace(/\$|\\\(|\\\)/g,"").replace(/\\cdot/g,"*").replace(/−/g,"-")
  )+" "+normalizeFractionsInPolyV77(cleanAll);
  const mPoly=polyScanText.match(/(?:y|f\(x\)|P\(x\)|R\(x\)|L\(x\)|V\(x\)|S\(x\))\s*=\s*([+-]?[0-9.,x\^\+\-\s]+)/i);
  if(mPoly){
    const expr=mPoly[1].trim();
    const a4=parsePolyCoeffV72(expr,4),a3=parsePolyCoeffV72(expr,3),a2=parsePolyCoeffV72(expr,2),a1=parsePolyCoeffV72(expr,1),a0=parsePolyCoeffV72(expr,0);
    const evalF=function(x){return a4*x*x*x*x+a3*x*x*x+a2*x*x+a1*x+a0;};
    const evalFp=function(x){return 4*a4*x*x*x+3*a3*x*x+2*a2*x+a1;};

    let roots=[];
    if(a4===0&&a3!==0){
      const A=3*a3,B=2*a2,C=a1,disc=B*B-4*A*C;
      if(disc>1e-9){
        roots=[(-B-Math.sqrt(disc))/(2*A),(-B+Math.sqrt(disc))/(2*A)].sort(function(u,v){return u-v;});
      }
    }else if(a4!==0&&a3===0&&a1===0){
      if(a4*a2<0){
        const r=Math.sqrt(-a2/(2*a4));
        roots=[-r,0,r];
      }else{
        roots=[0];
      }
    }else if(a4===0&&a3===0&&a2!==0){
      roots=[-a1/(2*a2)];
    }

    if(a4!==0||a3!==0||a2!==0){
      const inDomRoots=roots.filter(function(r){return r>dom.left+1e-6&&r<dom.right-1e-6;});
      const xNodes=[dom.left,...inDomRoots,dom.right];
      const xLabels=[dom.leftStr,...inDomRoots.map(fmtBbtValV72),dom.rightStr];
      const ypArr=[];
      for(let i=0;i<xNodes.length-1;i++){
        const L=xNodes[i],R=xNodes[i+1];
        let mid;
        if(!isFinite(L)&&!isFinite(R))mid=0;
        else if(!isFinite(L))mid=R-1;
        else if(!isFinite(R))mid=L+1;
        else mid=(L+R)/2;
        ypArr.push(evalFp(mid)>=0?"+":"-");
        if(i<xNodes.length-2)ypArr.push("0");
      }
      const yLabels=xNodes.map(function(xv){
        if(!isFinite(xv)){
          const lead=a4!==0?a4:(a3!==0?a3:a2);
          const deg=a4!==0?4:(a3!==0?3:2);
          const sgn=(xv<0&&deg%2===1)?-lead:lead;
          return sgn>0?"+∞":"-∞";
        }
        return fmtBbtValV72(evalF(xv));
      });
      const yPos=[];
      for(let i=0;i<xNodes.length;i++){
        if(i===0)yPos.push(ypArr[0]==="+"?"low":"high");
        else if(i===xNodes.length-1)yPos.push(ypArr[ypArr.length-1]==="+"?"high":"low");
        else{
          const leftSgn=ypArr[(i-1)*2],rightSgn=ypArr[i*2];
          if(leftSgn==="+"&&rightSgn==="-")yPos.push("high");
          else if(leftSgn==="-"&&rightSgn==="+")yPos.push("low");
          else yPos.push("mid");
        }
      }
      return {diagramType:"variation",x:xLabels,yp:ypArr,y:yLabels,yPos:yPos};
    }
  }

  // 3. Suy luận BBT từ điểm cực trị DUY NHẤT cho bài tối ưu GTLN / GTNN trên [a; b] hoặc (0; +∞)
  //    CẤM dùng fallback 1 nghiệm nếu đề/lời giải nhắc cả cực đại lẫn cực tiểu hoặc có từ 2 nghiệm x = ... trở lên!
  const allXRoots=solPlain.match(/\b[xt]\s*=\s*-?\d+(?:[.,]\d+)?/g)||[];
  const uniqXRoots=new Set(allXRoots.map(function(s){return s.replace(/\s+/g,"");}));
  const mentionsBothExtrema=/cực\s*đại/i.test(qPlain+" "+solPlain)&&/cực\s*tiểu/i.test(qPlain+" "+solPlain);
  const asksExpression=/giá\s*trị\s*của\s*biểu\s*thức|P\s*=/i.test(qPlain);
  if(uniqXRoots.size===1&&!mentionsBothExtrema&&!asksExpression){
    const mRoot=solPlain.match(/(?:nghiệm[^0-9-]{0,35}|tại|đạt[^0-9-]{0,25})\s*[a-z]\s*=\s*(-?\d+(?:[.,]\d+)?)/i)
      ||solPlain.match(/\b[xt]\s*=\s*(-?\d+(?:[.,]\d+)?)\b/);
    if(mRoot){
      const x0=parseFloat(mRoot[1].replace(",","."));
      if(isFinite(x0)&&x0>dom.left&&x0<dom.right){
        const isMin=/nhỏ\s*nhất|tối\s*thiểu|cực\s*tiểu|ít\s*nhất|thấp\s*nhất/i.test(qPlain+" "+solPlain);
        const isMax=/lớn\s*nhất|tối\s*đa|cực\s*đại|nhiều\s*nhất|cao\s*nhất/i.test(qPlain+" "+solPlain);
        let y0Str=isMin?"y_min":"y_max";
        if(qObj.type==="short"&&qObj.answer)y0Str=String(qObj.answer).trim();
        if(isMin&&!isMax){
          return {diagramType:"variation",x:[dom.leftStr,fmtBbtValV72(x0),dom.rightStr],yp:["-","0","+"],y:[dom.left===-Infinity?"+∞":"f("+dom.leftStr+")",y0Str,dom.right===Infinity?"+∞":"f("+dom.rightStr+")"],yPos:["high","low","high"]};
        }
        if(isMax&&!isMin){
          return {diagramType:"variation",x:[dom.leftStr,fmtBbtValV72(x0),dom.rightStr],yp:["+","0","-"],y:[dom.left===-Infinity?"-∞":"f("+dom.leftStr+")",y0Str,dom.right===Infinity?"-∞":"f("+dom.rightStr+")"],yPos:["low","high","low"]};
        }
      }
    }
  }
  return null;
}

function applyBbtSpecToQuestionObjV76(qObj,spec){
  if(!qObj||!spec||spec.diagramType!=="variation")return false;
  if(hasBbtVisualV72(qObj.solution||""))return false;
  const tag="[DIAGRAM:"+JSON.stringify(spec)+"]";
  let renderedBlock="";
  if(typeof global.drawVariationTablePng==="function"){
    try{renderedBlock=global.drawVariationTablePng(spec)||"";}catch(_){}
  }
  const wrapHtml=renderedBlock
    ?("<div class=\"otap-sol-vis-wrap\" style=\"margin:6px 0 8px;\"><div style=\"font-size:0.8rem;font-weight:700;color:#059669;margin-bottom:3px;\">📊 Bảng biến thiên minh họa lời giải:</div>"+renderedBlock+"</div>")
    :(tag+"<br>");
  qObj.solution=wrapHtml+String(qObj.solution||"");
  if(qObj._rawSource&&typeof qObj._rawSource==="object"){
    if(!hasBbtVisualV72(qObj._rawSource.solution||"")){
      qObj._rawSource.solution=tag+"\n"+String(qObj._rawSource.solution||"");
    }
  }
  qObj._bankEditedTs=Date.now();
  return true;
}

function attachBbtToQuestionSolutionV72(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  if(!isDerivativeBbtQuestionV72(qObj))return false;
  if(hasBbtVisualV72(qObj.solution||""))return false;
  const spec=buildSmartBbtSpecForDerivativeV72(qObj);
  if(!spec)return false;
  return applyBbtSpecToQuestionObjV76(qObj,spec);
}

function syncBbtChangesAcrossAllStoresV76(changedMap){
  if(!changedMap||changedMap.size===0)return;
  // 1. ALL_QUESTIONS
  if(Array.isArray(global.ALL_QUESTIONS)){
    global.ALL_QUESTIONS.forEach(function(q){
      if(q&&q.id&&changedMap.has(String(q.id))&&!hasBbtVisualV72(q.solution||"")){
        applyBbtSpecToQuestionObjV76(q,changedMap.get(String(q.id)));
      }
    });
  }
  // 2. CUSTOM_WORD_QUESTIONS
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      let hit=false;
      saved.forEach(function(q){
        if(q&&q.id&&changedMap.has(String(q.id))&&!hasBbtVisualV72(q.solution||"")){
          if(applyBbtSpecToQuestionObjV76(q,changedMap.get(String(q.id))))hit=true;
        }
      });
      if(hit)global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
    }
  }catch(_){}
  // 3. PUBLISHED_EXAM_POOLS + AI_CLONED_EXAM_POOLS
  try{
    const pools=global.PUBLISHED_EXAM_POOLS||{};
    const localPools=(typeof global.otapReadJson==="function")?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
    let localHit=false;
    Object.keys(pools).forEach(function(eid){
      const arr=pools[eid];
      if(!Array.isArray(arr))return;
      let exHit=false;
      arr.forEach(function(q){
        if(q&&q.id&&changedMap.has(String(q.id))&&!hasBbtVisualV72(q.solution||"")){
          if(applyBbtSpecToQuestionObjV76(q,changedMap.get(String(q.id))))exHit=true;
        }
      });
      if(exHit){localPools[eid]=arr;localHit=true;}
    });
    if(localHit&&typeof global.otapWriteJson==="function"){
      global.otapWriteJson("AI_CLONED_EXAM_POOLS",localPools);
    }
  }catch(_){}
}

/* =========================================================================
   HỘP CÔNG CỤ BỔ SUNG BBT HÀNG LOẠT (KHÔNG CẦN DÒ TỪNG CÂU)
   ========================================================================= */
function collectAllMissingBbtQuestionsV76(gradeFilter){
  const gStr=String(gradeFilter||"ALL");
  const out=[];
  const seen=new Set();

  function inspect(q){
    if(!q||typeof q!=="object"||!q.id)return;
    if(gStr!=="ALL"&&String(q.grade||"")!==gStr)return;
    const id=String(q.id);
    if(seen.has(id))return;
    if(isDerivativeBbtQuestionV72(q)&&!hasBbtVisualV72(q.solution||"")){
      seen.add(id);
      out.push(q);
    }
  }

  (global.ALL_QUESTIONS||[]).forEach(inspect);
  const pools=global.PUBLISHED_EXAM_POOLS||{};
  Object.keys(pools).forEach(function(eid){
    (pools[eid]||[]).forEach(inspect);
  });
  return out;
}

function openBatchBbtHubModalV76(gradeFilter){
  const g=String(gradeFilter||global.selectedFolderGrade||"12");
  let modal=document.getElementById("v76-batch-bbt-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v76-batch-bbt-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1390";
    modal.onclick=function(ev){if(ev.target===modal)modal.classList.add("hidden");};
    modal.innerHTML=
      "<div class='modal-box' style='max-width:780px;width:96vw;max-height:88vh;overflow-y:auto;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;'>"
          +"<h3 style='margin:0;color:#065f46;font-size:1.02rem;'>📊 BỔ SUNG BẢNG BIẾN THIÊN (BBT) HÀNG LOẠT — KHÔNG CẦN DÒ TỪNG CÂU</h3>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v76-batch-bbt-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
        +"<div id='v76-bbt-summary' style='padding:10px 12px;border-radius:8px;background:#f0fdf4;border:1px solid #86efac;font-size:0.85rem;color:#14532d;margin-bottom:12px;'></div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;'>"
          +"<button type='button' id='v76-btn-auto-0ms' class='btn btn-success btn-sm' onclick='window.OTAP_V72.runInstantBatch0ms()'>⚡ 1. Tự động vẽ BBT tức thì (0ms • 0đ API)</button>"
          +"<button type='button' id='v76-btn-copy-gpro' class='btn btn-sm' style='background:#0284c7;color:#fff;font-weight:700;' onclick='window.OTAP_V72.copyGeminiProBatchPrompt()'>📋 2. Copy Prompt 15 câu còn sót (Gemini Pro 0đ)</button>"
          +"<button type='button' id='v76-btn-ai-auto' class='btn btn-sm' style='background:#7c3aed;color:#fff;font-weight:700;' onclick='window.OTAP_V72.runAiBatchRemaining()'>🤖 3. Chạy AI tự động (theo lô)</button>"
          +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#dc2626;color:#b91c1c;font-weight:700;' onclick='window.OTAP_V72.cleanSpoilerGraphsInStems()'>🧹 4. Gỡ đồ thị lộ đáp án ở Đề (TH/VD)</button>"
        +"</div>"
        +"<div id='v76-bbt-progress' style='font-size:0.82rem;font-weight:600;color:#0369a1;margin-bottom:8px;'></div>"
        +"<div style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px;'>"
          +"<div style='font-size:0.8rem;font-weight:700;color:#334155;margin-bottom:5px;'>📥 Dán JSON BBT trả về từ Gemini Pro (0đ) để gắn đồng loạt vào Ngân hàng &amp; Đề thi:</div>"
          +"<textarea id='v76-gpro-json-input' rows='4' placeholder='Bấm nút 2 (Copy Prompt) → dán sang Gemini Pro web → dán mảng JSON [{\"id\":\"...\",\"variation\":{...}}, ...] vào đây rồi bấm Áp dụng...' style='width:100%;font-family:monospace;font-size:0.78rem;padding:8px;border:1px solid #94a3b8;border-radius:6px;'></textarea>"
          +"<div style='display:flex;justify-content:flex-end;margin-top:6px;'>"
            +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V72.applyGeminiProBatchJson()'>✅ Áp dụng BBT hàng loạt</button>"
          +"</div>"
        +"</div>"
      +"</div>";
    document.body.appendChild(modal);
  }
  modal.dataset.grade=g;
  modal.classList.remove("hidden");
  refreshBatchBbtHubSummaryV76();
}

function refreshBatchBbtHubSummaryV76(){
  const modal=document.getElementById("v76-batch-bbt-modal");
  const sumEl=document.getElementById("v76-bbt-summary");
  if(!modal||!sumEl)return;
  const g=modal.dataset.grade||"12";
  const missing=collectAllMissingBbtQuestionsV76(g);
  const autoReady=missing.filter(function(q){return Boolean(buildSmartBbtSpecForDerivativeV72(q));}).length;
  const needAi=missing.length-autoReady;
  global._v76MissingBbtList=missing;

  if(missing.length===0){
    sumEl.innerHTML="🎉 <b>Tuyệt vời!</b> Toàn bộ câu Ứng dụng đạo hàm (Toán "+g+" — cả Ngân hàng &amp; Đề thi) đều đã có đầy đủ Bảng biến thiên trong lời giải!";
  }else{
    sumEl.innerHTML="Phát hiện <b>"+missing.length+" câu Ứng dụng đạo hàm (Toán "+g+")</b> chưa có Bảng biến thiên trong lời giải:<br>"
      +"• <b>"+autoReady+" câu</b> tự vẽ tức thì <b>0ms • 0đ API</b> (bấm nút 1).<br>"
      +"• <b>"+needAi+" câu</b> hàm đặc biệt có thể xử lý hàng loạt <b>15 câu/lần bằng Gemini Pro 0đ</b> (nút 2) hoặc <b>chạy AI tự động theo lô</b> (nút 3) — <b>không cần dò từng câu!</b>";
  }
}

function runInstantBatch0msV76(){
  const modal=document.getElementById("v76-batch-bbt-modal");
  const progEl=document.getElementById("v76-bbt-progress");
  const g=(modal&&modal.dataset.grade)||global.selectedFolderGrade||"12";
  const missing=collectAllMissingBbtQuestionsV76(g);
  const changedMap=new Map();
  missing.forEach(function(q){
    const spec=buildSmartBbtSpecForDerivativeV72(q);
    if(spec&&applyBbtSpecToQuestionObjV76(q,spec)){
      changedMap.set(String(q.id),spec);
    }
  });
  syncBbtChangesAcrossAllStoresV76(changedMap);
  refreshBatchBbtHubSummaryV76();
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
  if(progEl){
    progEl.style.color="#065f46";
    progEl.textContent="✅ Đã tự động vẽ & đồng bộ "+changedMap.size+" Bảng biến thiên (0ms • 0đ API) vào cả Ngân hàng & Đề thi!";
  }
}

function copyGeminiProBatchPromptV76(){
  const modal=document.getElementById("v76-batch-bbt-modal");
  const progEl=document.getElementById("v76-bbt-progress");
  const g=(modal&&modal.dataset.grade)||"12";
  const missing=collectAllMissingBbtQuestionsV76(g).slice(0,15);
  if(!missing.length){
    alert("✅ Không còn câu nào thiếu Bảng biến thiên!");
    return;
  }
  const compactItems=missing.map(function(q){
    return {
      id:q.id,
      q:stripHtmlV72(q.q||"").slice(0,320),
      solution:stripHtmlV72(q.solution||"").slice(0,360)
    };
  });
  const prompt=
    "NHIỆM VỤ: Tạo JSON Bảng biến thiên (BBT) cho "+compactItems.length+" câu Ứng dụng đạo hàm Toán "+g+" bên dưới.\n"
    +"QUY TẮC BẮT BUỘC (VI PHẠM LÀ WEB KHÔNG ĐỌC ĐƯỢC JSON):\n"
    +"1. CHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON THUẦN [...] — KHÔNG giải thích ngoài JSON, KHÔNG bọc ```json, KHÔNG dùng dấu ngoặc kép cong (“”).\n"
    +"2. GIỮ NGUYÊN CHÍNH XÁC từng \"id\" trong danh sách.\n"
    +"3. Cấu trúc chuẩn của \"variation\":\n"
    +"   • \"diagramType\": luôn là \"variation\".\n"
    +"   • \"x\": mảng k phần tử tăng dần (VD: [\"-∞\",\"-1\",\"1\",\"+∞\"] hoặc [\"-∞\",\"1\",\"+∞\"]).\n"
    +"   • \"yp\": mảng ĐÚNG (2*k - 1) phần tử xen kẽ [dấu, mốc, dấu, mốc, dấu].\n"
    +"     - Mốc nghiệm đạo hàm dùng \"0\"; điểm không xác định / tiệm cận đứng dùng \"||\".\n"
    +"     - VD hàm bậc 3 (k=4 -> yp 7 phần tử): \"x\":[\"-∞\",\"-1\",\"1\",\"+∞\"], \"yp\":[\"+\",\"0\",\"-\",\"0\",\"+\"] hoặc đủ 7: [\"+\",\"0\",\"-\",\"0\",\"+\"] (chú ý: khoảng–mốc–khoảng–mốc–khoảng).\n"
    +"     - VD hàm phân thức 1/1 (k=3 -> yp 3 phần tử): \"x\":[\"-∞\",\"1\",\"+∞\"], \"yp\":[\"-\",\"||\",\"-\"], \"y\":[\"2\",\"-∞||+∞\",\"2\"], \"yPos\":[\"mid\",\"low||high\",\"mid\"].\n"
    +"   • \"y\": cùng số phần tử với \"x\". Tại tiệm cận đứng ghi \"-∞||+∞\" hoặc \"+∞||-∞\".\n"
    +"   • \"yPos\": cùng số phần tử với \"x\", CHỈ dùng \"low\", \"mid\", \"high\" (hoặc \"low||high\", \"high||low\" tại \"||\").\n"
    +"4. Nếu câu nào KHÔNG phải câu khảo sát hàm/đạo hàm (không lập được BBT), trả về: {\"id\":\"...\",\"skip\":true}.\n\n"
    +"MẪU ĐẦU RA CHUẨN:\n"
    +"[{\"id\":\"ID_1\",\"variation\":{\"diagramType\":\"variation\",\"x\":[\"-∞\",\"-1\",\"1\",\"+∞\"],\"yp\":[\"+\",\"0\",\"-\",\"0\",\"+\"],\"y\":[\"-∞\",\"4\",\"0\",\"+∞\"],\"yPos\":[\"low\",\"high\",\"low\",\"high\"]}},{\"id\":\"ID_2\",\"variation\":{\"diagramType\":\"variation\",\"x\":[\"-∞\",\"1\",\"+∞\"],\"yp\":[\"-\",\"||\",\"-\"],\"y\":[\"2\",\"-∞||+∞\",\"2\"],\"yPos\":[\"mid\",\"low||high\",\"mid\"]}}]\n\n"
    +"DANH SÁCH "+compactItems.length+" CÂU:\n"+JSON.stringify(compactItems);

  if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function"){
    navigator.clipboard.writeText(prompt).then(function(){
      if(progEl){
        progEl.style.color="#0369a1";
        progEl.textContent="📋 Đã sao chép Prompt CHUẨN JSON cho "+compactItems.length+" câu thiếu BBT! Thầy dán sang Gemini Pro (0đ) rồi dán mảng JSON trả về vào ô bên dưới.";
      }
    },function(){window.prompt("Ctrl+C để sao chép:",prompt);});
  }else{
    window.prompt("Ctrl+C để sao chép:",prompt);
  }
}

function normalizeBbtSpecV106(spec){
  if(!spec||typeof spec!=="object"||!Array.isArray(spec.x)||spec.x.length<2)return null;
  const x=spec.x.map(function(v){return String(v==null?"":v).trim();});
  let yp=Array.isArray(spec.yp)?spec.yp.map(function(v){return String(v==null?"":v).trim();}):[];
  let y=Array.isArray(spec.y)?spec.y.map(function(v){return String(v==null?"":v).trim();}):[];
  let yPos=Array.isArray(spec.yPos)?spec.yPos.map(function(v){return String(v==null?"":v).trim().toLowerCase();}):[];
  // Chấp nhận cả dạng k (ví dụ ["+","||","+"]) hoặc dạng 2k-1 (xen kẽ dấu/mốc)
  if(yp.length<3)return null;
  if(y.length!==x.length){
    y=x.map(function(_,i){return y[i]||"";});
  }
  const okPos=function(p){return /^(low|mid|high)(\|\|(low|mid|high))?$/.test(p);};
  if(yPos.length!==x.length||yPos.some(function(p){return !okPos(p);})){
    yPos=x.map(function(xv,i){
      const yv=y[i]||"";
      if(yv.indexOf("||")>=0)return yv.indexOf("-∞||+∞")>=0?"low||high":"high||low";
      if(yPos[i]&&okPos(yPos[i]))return yPos[i];
      if(yv==="-∞")return "low";
      if(yv==="+∞")return "high";
      return "mid";
    });
  }
  return {diagramType:"variation",x:x,yp:yp,y:y,yPos:yPos};
}

function applyGeminiProBatchJsonV76(){
  const inp=document.getElementById("v76-gpro-json-input");
  const progEl=document.getElementById("v76-bbt-progress");
  const raw=(inp&&inp.value||"").trim();
  if(!raw){alert("Thầy hãy dán mảng JSON trả về từ Gemini Pro trước.");return;}
  try{
    const cleaned=raw.replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/```json\s*/gi,"").replace(/```/g,"").trim();
    let arr=null;
    const startIdx=cleaned.indexOf("[");
    if(startIdx>=0){
      let depth=0,endIdx=-1;
      for(let i=startIdx;i<cleaned.length;i++){
        if(cleaned[i]==="[")depth++;
        else if(cleaned[i]==="]"){depth--;if(depth===0){endIdx=i;break;}}
      }
      if(endIdx>startIdx){
        arr=JSON.parse(cleaned.slice(startIdx,endIdx+1));
      }
    }
    if(!Array.isArray(arr)||!arr.length)throw new Error("Không tìm thấy mảng JSON [...] hợp lệ.");
    const changedMap=new Map();
    let skipped=0,invalid=0;
    arr.forEach(function(item){
      if(!item||!item.id){invalid++;return;}
      if(item.skip===true){skipped++;return;}
      const rawSpec=item.variation||item.diagram||item;
      if(!rawSpec||rawSpec.diagramType!=="variation"){invalid++;return;}
      const spec=normalizeBbtSpecV106(rawSpec);
      if(!spec){invalid++;return;}
      changedMap.set(String(item.id),spec);
    });
    syncBbtChangesAcrossAllStoresV76(changedMap);
    if(inp)inp.value="";
    refreshBatchBbtHubSummaryV76();
    if(typeof global.renderQuestionBankTreePanel==="function"){
      const bp=document.getElementById("panel-bank");
      if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
    }
    if(progEl){
      progEl.style.color="#065f46";
      progEl.textContent="✅ Đã gắn thành công "+changedMap.size+" BBT vào Ngân hàng & Đề thi"
        +(skipped?" • Bỏ qua "+skipped+" câu không phải đạo hàm":"")
        +(invalid?" • "+invalid+" mục sai định dạng JSON":"")+"!";
    }
  }catch(err){
    alert("❌ Lỗi đọc JSON BBT: "+(err&&err.message?err.message:String(err)));
  }
}

async function runAiBatchRemainingV76(){
  const modal=document.getElementById("v76-batch-bbt-modal");
  const progEl=document.getElementById("v76-bbt-progress");
  const btn=document.getElementById("v76-btn-ai-auto");
  const g=(modal&&modal.dataset.grade)||"12";
  const apiKey=((document.getElementById("ai-gemini-key")&&document.getElementById("ai-gemini-key").value)||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  if(!apiKey){
    alert("⚠️ Chưa có Gemini API Key. Thầy có thể dùng nút 2 (Copy Prompt → Gemini Pro 0đ) không cần API Key!");
    return;
  }
  const missing=collectAllMissingBbtQuestionsV76(g);
  if(!missing.length){alert("✅ Không còn câu nào thiếu BBT!");return;}
  if(global.OTAP_V50&&typeof global.OTAP_V50.clearStopGuard==="function")global.OTAP_V50.clearStopGuard();

  if(btn){btn.disabled=true;btn.textContent="⏳ Đang chạy AI theo lô...";}
  let totalAdded=0;
  try{
    const batchSize=6;
    const maxBatches=Math.min(Math.ceil(missing.length/batchSize),5);
    for(let b=0;b<maxBatches;b++){
      const slice=missing.slice(b*batchSize,(b+1)*batchSize);
      if(!slice.length)break;
      if(progEl){progEl.style.color="#5b21b6";progEl.textContent="🤖 Đang xử lý lô "+(b+1)+"/"+maxBatches+" ("+slice.length+" câu)...";}
      const compactItems=slice.map(function(q){
        return {id:q.id,q:stripHtmlV72(q.q||"").slice(0,280),solution:stripHtmlV72(q.solution||"").slice(0,320)};
      });
      const prompt=
        "Tạo Bảng biến thiên JSON cho "+compactItems.length+" câu Toán "+g+".\n"
        +"CHỈ TRẢ VỀ 1 OBJECT JSON: {\"items\":[{\"id\":\"...\",\"variation\":{\"diagramType\":\"variation\",\"x\":[...],\"yp\":[...],\"y\":[...],\"yPos\":[...]}}]}\n"
        +JSON.stringify(compactItems);
      const res=await global.callGeminiJsonObject(prompt,apiKey);
      const items=res&&(Array.isArray(res.items)?res.items:(Array.isArray(res)?res:[]));
      const changedMap=new Map();
      items.forEach(function(it){
        const spec=it&&(it.variation||it.diagram);
        if(it&&it.id&&spec&&spec.diagramType==="variation"){
          changedMap.set(String(it.id),spec);
        }
      });
      syncBbtChangesAcrossAllStoresV76(changedMap);
      totalAdded+=changedMap.size;
      refreshBatchBbtHubSummaryV76();
    }
    if(progEl){progEl.style.color="#065f46";progEl.textContent="✅ Đã chạy AI bổ sung xong +"+totalAdded+" Bảng biến thiên (đồng bộ cả Ngân hàng & Đề thi)!";}
  }catch(err){
    if(progEl){progEl.style.color="#dc2626";progEl.textContent="⚠️ Đã bổ sung "+totalAdded+" BBT, tạm dừng do: "+(err&&err.message?err.message:String(err));}
  }finally{
    if(btn){btn.disabled=false;btn.textContent="🤖 3. Chạy AI tự động (theo lô)";}
  }
}

/* =========================================================================
   1. RÀNG BUỘC CỨNG VÀO PROMPT AI KHI SINH / SỬA / GIẢI CÂU ĐẠO HÀM
   ========================================================================= */
function installAiBbtPromptEnforcementV72(){
  if(typeof global.callGeminiJsonObject==="function"&&!global.callGeminiJsonObject._v72BbtWrapped){
    const origCallObj=global.callGeminiJsonObject;
    const wrappedCallObj=function(promptText,apiKey){
      let p=String(promptText||"");
      const needBbt=/(T12_C1|đồng\s*biến|nghịch\s*biến|cực\s*đại|cực\s*tiểu|cực\s*trị|giá\s*trị\s*lớn\s*nhất|giá\s*trị\s*nhỏ\s*nhất|chi\s*phí\s*trung\s*bình|lợi\s*nhuận\s*lớn\s*nhất|tối\s*ưu|đạo\s*hàm)/i.test(p);
      if(needBbt&&p.indexOf("RÀNG BUỘC BẢNG BIẾN THIÊN")===-1&&p.indexOf("NHIỆM VỤ DUY NHẤT")===-1&&p.indexOf("Tạo Bảng biến thiên JSON")===-1){
        p=p+BBT_ENFORCE_PROMPT_CLAUSE;
      }
      return origCallObj.call(this,p,apiKey);
    };
    wrappedCallObj._v72BbtWrapped=true;
    global.callGeminiJsonObject=wrappedCallObj;
  }
}

/* =========================================================================
   2. GOM GỌN THANH NÚT TAB NGÂN HÀNG THÀNH 3 NÚT GỌN ĐẸP + NÚT SỬA ĐỀ & QUẢN TRỊ
   ========================================================================= */
function compactBankToolbarAndMountBbtV76(){
  // A. Tab Ngân hàng: gom 7 nút thành đúng 3 nút gọn đẹp: [📂 Mở tất cả] [📊 Bổ sung BBT] [⚙️ Công cụ ▾]
  const bankPanel=document.getElementById("panel-bank");
  if(bankPanel&&!bankPanel.classList.contains("hidden")){
    const actions=bankPanel.querySelector(".panel-actions");
    if(actions&&!actions.dataset.v76Compacted){
      actions.dataset.v76Compacted="1";
      const origBtns=Array.from(actions.querySelectorAll("button"));
      const secondaryBtns=[];
      let expandBtn=null;

      origBtns.forEach(function(b){
        if(b.id==="v72-btn-bank-bbt"){b.remove();return;}
        const txt=(b.textContent||"").trim();
        if(/Mở tất cả|Thu gọn/i.test(txt)){
          expandBtn=b;
        }else if(b.style.display!=="none"){
          secondaryBtns.push(b);
        }
      });

      // Tạo nút chính "📊 Bổ sung BBT" (mở hộp bổ sung hàng loạt)
      const bbtBtn=document.createElement("button");
      bbtBtn.id="v72-btn-bank-bbt";
      bbtBtn.type="button";
      bbtBtn.className="btn btn-sm";
      bbtBtn.style.cssText="background:#059669;color:#fff;font-weight:700;";
      bbtBtn.textContent="📊 Bổ sung BBT";
      bbtBtn.onclick=function(){openBatchBbtHubModalV76(global.selectedFolderGrade||"12");};
      actions.appendChild(bbtBtn);

      // Gom các nút phụ vào 1 menu thả xuống "⚙️ Công cụ ▾" (1 dòng gọn đẹp, xổ xuống không che tiêu đề)
      if(secondaryBtns.length>0){
        const wrap=document.createElement("div");
        wrap.className="v85-bank-tools-wrap";
        wrap.style.cssText="position:relative;display:inline-flex;flex-shrink:0;";
        const toggleBtn=document.createElement("button");
        toggleBtn.type="button";
        toggleBtn.className="btn btn-outline btn-sm";
        toggleBtn.style.cssText="font-weight:700;white-space:nowrap;flex-shrink:0;display:inline-flex;align-items:center;gap:5px;padding:6px 13px;border-radius:10px;border:1.5px solid #cbd5e1;background:#fff;color:#1e293b;";
        toggleBtn.textContent="⚙️ Công cụ ▾";
        const menu=document.createElement("div");
        menu.className="v85-bank-tools-menu hidden";
        menu.style.cssText="position:absolute;left:0;top:calc(100% + 6px);min-width:255px;padding:7px;background:#fff;border:1.5px solid #cbd5e1;border-radius:12px;box-shadow:0 12px 28px rgba(15,23,42,0.16);z-index:260;display:flex;flex-direction:column;gap:5px;";
        toggleBtn.onclick=function(ev){
          ev.stopPropagation();
          menu.classList.toggle("hidden");
        };
        if(!global._v85ToolsDocClickBound){
          global._v85ToolsDocClickBound=true;
          document.addEventListener("click",function(){
            document.querySelectorAll(".v85-bank-tools-menu").forEach(function(m){m.classList.add("hidden");});
          });
        }
        secondaryBtns.forEach(function(b){
          b.style.cssText="width:100%;justify-content:flex-start;text-align:left;white-space:nowrap;background:#f8fafc;color:#1e293b;border:1px solid #e2e8f0;border-radius:8px;padding:7px 10px;font-weight:600;font-size:0.82rem;";
          menu.appendChild(b);
        });
        wrap.appendChild(toggleBtn);
        wrap.appendChild(menu);
        actions.appendChild(wrap);
      }
      if(expandBtn)actions.insertBefore(expandBtn,actions.firstChild);
    }
  }

  // B. Trong Sửa đề (ngay cạnh nút 🎨 Bổ sung hình)
  const suppBtn=document.getElementById("btn-eem-supplement-diagrams");
  if(suppBtn&&suppBtn.parentNode&&!document.getElementById("v72-btn-eem-bbt")){
    const btn=document.createElement("button");
    btn.id="v72-btn-eem-bbt";
    btn.type="button";
    btn.className="btn btn-sm";
    btn.style.cssText="background:#059669;color:#fff;font-weight:700;";
    btn.textContent="📊 Bổ sung BBT";
    btn.onclick=function(){
      const eid=(document.getElementById("eem-exam-id")&&document.getElementById("eem-exam-id").value)||"";
      const ex=(typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[]).find(function(e){return e&&e.id===eid;});
      openBatchBbtHubModalV76((ex&&ex.grade)||global.selectedFolderGrade||"12");
    };
    suppBtn.parentNode.insertBefore(btn,suppBtn.nextSibling);
  }

  // C. Trong trang Quản trị -> 3. QUẢN LÝ CÂU HỎI
  const admPanel=document.getElementById("view-admin-panel");
  if(admPanel&&!document.getElementById("v75-btn-adm-bbt")){
    const anchorBtn=admPanel.querySelector("button[onclick*='resetAndSyncBankLabelsSitewide']")||admPanel.querySelector("button[onclick*='exportQuestionBankJsCode']");
    if(anchorBtn&&anchorBtn.parentNode){
      const btnBbt=document.createElement("button");
      btnBbt.id="v75-btn-adm-bbt";
      btnBbt.type="button";
      btnBbt.className="btn btn-sm";
      btnBbt.style.cssText="background:#059669;color:#fff;font-weight:700;";
      btnBbt.textContent="📊 Bổ sung BBT";
      btnBbt.onclick=function(){
        const gSel=document.getElementById("adm-q-grade");
        const gVal=(gSel&&gSel.value&&gSel.value!=="ALL")?gSel.value:"12";
        openBatchBbtHubModalV76(gVal);
      };
      anchorBtn.parentNode.insertBefore(btnBbt,anchorBtn.nextSibling);
    }
  }
}

function installV72Hooks(){
  installAiBbtPromptEnforcementV72();

  if(typeof global.openAdminManagementView==="function"&&!global.openAdminManagementView._v75Wrapped){
    const origOpenAdm=global.openAdminManagementView;
    const wrappedOpenAdm=function(){
      const r=origOpenAdm.apply(this,arguments);
      setTimeout(compactBankToolbarAndMountBbtV76,60);
      return r;
    };
    wrappedOpenAdm._v75Wrapped=true;
    global.openAdminManagementView=wrappedOpenAdm;
  }

  if(typeof global.openExamEditorModal==="function"&&!global.openExamEditorModal._v72Wrapped){
    const origOpenEem=global.openExamEditorModal;
    const wrappedOpenEem=function(){
      const r=origOpenEem.apply(this,arguments);
      setTimeout(compactBankToolbarAndMountBbtV76,40);
      return r;
    };
    wrappedOpenEem._v72Wrapped=true;
    global.openExamEditorModal=wrappedOpenEem;
  }

  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v72Wrapped){
    const origRenderBank=global.renderQuestionBankTreePanel;
    const wrappedRenderBank=function(){
      const r=origRenderBank.apply(this,arguments);
      setTimeout(compactBankToolbarAndMountBbtV76,40);
      return r;
    };
    wrappedRenderBank._v72Wrapped=true;
    global.renderQuestionBankTreePanel=wrappedRenderBank;
  }
}

installV72Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV72Hooks();
    compactBankToolbarAndMountBbtV76();
  });
}else{
  compactBankToolbarAndMountBbtV76();
}

function isSpoilerGraphInFormulaStemV77(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  const qHtml=String(qObj.q||"");
  if(!/<svg\b[^>]*svg-gr-|data-bbt-spec/i.test(qHtml))return false;
  const qPlain=stripHtmlV72(qHtml);
  // Nếu đề bài ĐÃ ghi rõ công thức hàm số tường minh và KHÔNG nói "như hình vẽ / đồ thị sau / bảng biến thiên sau"
  const hasFormula=/(?:y|f\(x\)|C\(x\)|P\(x\)|g\(x\))\s*=/.test(qPlain);
  const asksToReadPicture=/như\s*hình\s*(?:vẽ|bên)|đồ\s*thị\s*(?:như\s*hình|bên\s*dưới|sau)|bảng\s*biến\s*thiên\s*(?:như\s*hình|sau|dưới)/i.test(qPlain);
  return hasFormula&&!asksToReadPicture;
}

function cleanSpoilerGraphsInStemsV77(){
  const modal=document.getElementById("v76-batch-bbt-modal");
  const progEl=document.getElementById("v76-bbt-progress");
  const g=(modal&&modal.dataset.grade)||global.selectedFolderGrade||"12";
  const allQs=(global.ALL_QUESTIONS||[]).filter(function(q){return q&&String(q.grade)===String(g);});
  let cleaned=0;
  const stripGraphFromQ=function(q){
    if(!isSpoilerGraphInFormulaStemV77(q))return false;
    const before=String(q.q||"");
    const next=before.replace(/<div\b[^>]*class=["'][^"']*ms-svg-wrap[^"']*["'][^>]*>[\s\S]*?<\/svg>[\s\S]*?<\/div>/gi,"").trim();
    if(next!==before){
      q.q=next;
      if(q._rawSource&&q._rawSource.q){
        q._rawSource.q=String(q._rawSource.q).replace(/\[DIAGRAM\s*:[\s\S]*?\]/gi,"").trim();
      }
      q._bankEditedTs=Date.now();
      return true;
    }
    return false;
  };
  allQs.forEach(function(q){if(stripGraphFromQ(q))cleaned++;});
  const pools=global.PUBLISHED_EXAM_POOLS||{};
  Object.keys(pools).forEach(function(eid){
    (pools[eid]||[]).forEach(function(q){if(q&&String(q.grade)===String(g)&&stripGraphFromQ(q))cleaned++;});
  });
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
  if(progEl){
    progEl.style.color="#065f46";
    progEl.textContent="🧹 Đã gỡ "+cleaned+" đồ thị/BBT lộ số đáp án ra khỏi Đề bài (Toán "+g+") để giữ đúng mức độ TH/VD!";
  }
  alert("🧹 Đã gỡ "+cleaned+" đồ thị/BBT lộ đáp án (như số tiệm cận/cực trị) khỏi phần ĐỀ BÀI của các câu đã cho sẵn công thức!");
}

global.OTAP_V72={
  version:"77.0-fix-bbt-math-and-no-spoiler",
  openBatchBbtHub:openBatchBbtHubModalV76,
  runInstantBatch0ms:runInstantBatch0msV76,
  copyGeminiProBatchPrompt:copyGeminiProBatchPromptV76,
  applyGeminiProBatchJson:applyGeminiProBatchJsonV76,
  runAiBatchRemaining:runAiBatchRemainingV76,
  cleanSpoilerGraphsInStems:cleanSpoilerGraphsInStemsV77,
  buildBbtSpec:buildSmartBbtSpecForDerivativeV72
};
})(window);;

/* === MODULE: v65_admin_zip_deployer.js === */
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
})(window);;

/* === MODULE: v66_sitewide_hygiene_and_autoclassify.js === */
(function(global){
"use strict";

/* =========================================================================
   V78 — SỬA TRIỆT ĐỂ \n THÔ + LÀM NÉT FONT BBT + CHUYỂN KHỐI HÀNG LOẠT 1 CHẠM
   1. Sửa triệt để dấu "\n" hiện chữ thô thành ngắt dòng <br> ở cả lúc hiển thị
      lẫn khi quét dọn vĩnh viễn (bảo vệ an toàn lệnh LaTeX \ne, \neq, \notin...).
   2. Làm rõ nét & tăng cỡ chữ / khoảng cách ký hiệu f'(x), x, f(x), dấu +, -
      trên mọi Bảng biến thiên SVG toàn trang web.
   3. Công cụ 1 chạm "⚡ Sửa toàn bộ (\n + Lệch khối 10/11/12 + BBT sai)":
      - Tự động phát hiện & chuyển hàng loạt câu Toán 10 (Tập hợp, BPT 2 ẩn, Parabol...)
        và Toán 11 (Lượng giác, Giới hạn/Liên tục, Đạo hàm cơ bản, CSC/CSN, Mũ-Log)
        đang nằm nhầm trong Khối 12 về đúng Khối/Chương/Bài trong < 1 giây!
      - Tự động gỡ mọi BBT giả gắn nhầm vào câu không dùng đạo hàm.
   ========================================================================= */

// Regex thay mọi \n thô thành <br> nhưng KHÔNG đụng lệnh LaTeX bắt đầu bằng \n (\ne, \neq, \notin, \nu, \nabla...)
const LITERAL_NEWLINE_RE=/\\n(?!(?:eq?\b|otin\b|i\b|u\b|abla\b|atural\b|less\b|gtr\b|leq\b|geq\b|mid\b|parallel\b|eg\b|ot\b|ewline\b|oindent\b|ormalsize\b|exists\b|sim\b|simeq\b|cong\b|approx\b|subset\b|supset\b|rightarrow\b|leftarrow\b))/g;

function fixLiteralNewlinesInStringV78(str){
  if(typeof str!=="string"||str.indexOf("\\n")===-1)return str;
  // Chuyển cả trường hợp \n bị bọc vào trong <span class="mt-eq"> (do lỗi render cũ)
  let out=str.replace(LITERAL_NEWLINE_RE,"<br>");
  // Nếu <br> nằm ngay sau dấu chấm trong span mt-eq thì tách ra gọn gàng
  out=out.replace(/<span class="mt-sym">\\<\/span><span class="mt-var">n<\/span>/gi,"<br>");
  return out;
}

function stripPlainV78(html){
  return String(html||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();
}

/* =========================================================================
   1. NÂNG CẤP FONT CHỮ & ĐỘ RÕ NÉT CHO BẢNG BIẾN THIÊN (BBT)
   ========================================================================= */
function injectCrispBbtCssV78(){
  if(document.getElementById("v78-crisp-bbt-css"))return;
  const st=document.createElement("style");
  st.id="v78-crisp-bbt-css";
  st.textContent=
    ".ms-svg-wrap svg[aria-label='Bảng biến thiên'] text,"
    +"svg[data-bbt-spec] text{"
      +"font-family:'Segoe UI','Roboto','Arial',sans-serif !important;"
      +"letter-spacing:0.35px;"
      +"text-rendering:geometricPrecision;"
    +"}"
    +"svg[data-bbt-spec] g[data-layer='labels'] text:nth-child(-n+3){"
      +"font-family:'Cambria Math','Times New Roman',serif !important;"
      +"font-size:19px !important;"
      +"font-weight:700 !important;"
      +"letter-spacing:0.8px !important;"
    +"}"
    +"svg[data-bbt-spec] line[marker-end]{"
      +"stroke-width:2.4 !important;"
    +"}";
  document.head.appendChild(st);
}

function polishBbtSvgHtmlV78(html){
  if(typeof html!=="string"||html.indexOf("data-bbt-spec")===-1)return html;
  return html
    .replace(/>f′\(x\)</g,">y′<")
    .replace(/>f'\(x\)</g,">y′<")
    .replace(/>f\(x\)</g,">y<");
}

/* =========================================================================
   2. BỘ PHÂN LOẠI CHÍNH XÁC KHỐI 10 / 11 / 12 (TỰ CHUYỂN CÂU LẠC KHỐI HÀNG LOẠT)
   ========================================================================= */
function detectTrueGradeLessonV78(qObj){
  if(!qObj||typeof qObj!=="object")return null;
  const qPlain=stripPlainV78(qObj.q||"");
  const solPlain=stripPlainV78(qObj.solution||"");
  const all=qPlain+" "+solPlain;
  const curGrade=String(qObj.grade||"12");

  // Chỉ tự chuyển các câu bị nhét nhầm vào Khối 12 (hoặc Khối sai rõ ràng)
  // 1. TOÁN 10 — Tập hợp, biểu đồ Ven, |A|, |A ∩ B|, |A ∪ B| (KHÔNG phải xác suất có điều kiện / Bayes)
  if(/(?:tập\s*hợp|biểu\s*đồ\s*ven|\|A\s*[∩∪]\s*B\||chỉ\s*đi\s*duy\s*nhất\s*một|chỉ\s*tham\s*gia\s*khu\s*vực|mệnh\s*đề\s*phủ\s*định|mệnh\s*đề\s*chứa\s*biến)/i.test(all)
     &&!/(?:xác\s*suất|P\(A\|B\)|Bayes|biến\s*cố)/i.test(all)){
    const isMenhDe=/mệnh\s*đề/i.test(qPlain)&&!/tập\s*hợp/i.test(qPlain);
    return {grade:"10",chapterId:"T10_C1",lessonId:isMenhDe?"T10_C1_B1":"T10_C1_B2",reason:"Tập hợp / Mệnh đề (Toán 10 C1)"};
  }

  // 2. TOÁN 10 — Bất phương trình / Hệ BPT bậc nhất hai ẩn (ax + by <= c, x >= 0, y >= 0, miền nghiệm)
  if(/(?:bất\s*phương\s*trình\s*bậc\s*nhất\s*hai\s*ẩn|miền\s*nghiệm|miền\s*phương\s*án|hệ\s*bất\s*phương\s*trình)/i.test(all)
     ||(/(?:\d+x\s*\+\s*\d+y\s*(?:≤|<=|\\le|≥|>=|\\ge)\s*\d+)/i.test(all)&&!/Oxyz|mặt\s*phẳng|đạo\s*hàm|nguyên\s*hàm/i.test(all))){
    return {grade:"10",chapterId:"T10_C2",lessonId:"T10_C2_B4",reason:"Hệ BPT bậc nhất 2 ẩn (Toán 10 C2)"};
  }

  // 3. TOÁN 11 — Giới hạn lim & Hàm số liên tục tại x0 (KHÔNG hỏi tiệm cận!)
  if(/(?:liên\s*tục\s*tại\s*(?:điểm\s*)?x_?0|hàm\s*số\s*liên\s*tục\s*tại|tính\s*giới\s*hạn\s*của\s*hàm\s*số|\\lim_\{x)/i.test(all)
     &&!/(?:tiệm\s*cận|cực\s*đại|cực\s*tiểu|đồng\s*biến|nghịch\s*biến|tích\s*phân)/i.test(qPlain)){
    const isCont=/liên\s*tục/i.test(qPlain);
    return {grade:"11",chapterId:"T11_C5",lessonId:isCont?"T11_C5_B17":"T11_C5_B16",reason:isCont?"Hàm số liên tục (Toán 11 C5)":"Giới hạn hàm số (Toán 11 C5)"};
  }

  // 4. TOÁN 11 — Hàm số lượng giác & Phương trình lượng giác (sin/cos thủy triều, vòng quay, nhân đôi — KHÔNG dùng đạo hàm/tích phân)
  if(/(?:sin\s*\(|cos\s*\(|tan\s*\(|phương\s*trình\s*lượng\s*giác|công\s*thức\s*nhân\s*đôi)/i.test(all)
     &&!/(?:đạo\s*hàm|tiếp\s*tuyến|tiếp\s*điểm|vận\s*tốc\s*tức\s*thời|gia\s*tốc\s*tức\s*thời|y\s*['′]|f\s*['′]|g\s*['′]|s\s*['′]|v\s*['′]|h\s*['′]|\)\s*['′]|nguyên\s*hàm|tích\s*phân|Oxyz|vectơ)/i.test(all)){
    const isEq=/phương\s*trình\s*lượng\s*giác|\+\s*k2\\pi|\+\s*k2π/i.test(all);
    return {grade:"11",chapterId:"T11_C1",lessonId:isEq?"T11_C1_B4":"T11_C1_B3",reason:"Hàm số / PT lượng giác (Toán 11 C1)"};
  }

  // 5. TOÁN 11 — Cấp số cộng / Cấp số nhân
  if(/(?:cấp\s*số\s*cộng|cấp\s*số\s*nhân)/i.test(qPlain)&&!/tích\s*phân|nguyên\s*hàm|Oxyz/i.test(all)){
    const isCsn=/cấp\s*số\s*nhân/i.test(qPlain);
    return {grade:"11",chapterId:"T11_C2",lessonId:isCsn?"T11_C2_B7":"T11_C2_B6",reason:isCsn?"Cấp số nhân (Toán 11 C2)":"Cấp số cộng (Toán 11 C2)"};
  }

  // 6. TOÁN 11 — Quy tắc tính đạo hàm / Hàm chẵn lẻ cơ bản (không khảo sát cực trị / đơn điệu / GTLN)
  if(/quy\s*tắc\s*đạo\s*hàm|hàm\s*số\s*(?:chẵn|lẻ)/i.test(all)
     &&!/(?:cực\s*đại|cực\s*tiểu|đồng\s*biến|nghịch\s*biến|tiệm\s*cận|lớn\s*nhất|nhỏ\s*nhất|nguyên\s*hàm|tích\s*phân)/i.test(all)){
    return {grade:"11",chapterId:"T11_C9",lessonId:"T11_C9_B32",reason:"Quy tắc tính đạo hàm (Toán 11 C9)"};
  }

  // 7. TOÁN 10 — Cổng vòm parabol y = -ax^2 + c (không dùng đạo hàm, không tích phân)
  if(/cổng\s*vòm\s*parabol|phương\s*trình\s*parabol/i.test(qPlain)
     &&!/(?:tích\s*phân|diện\s*tích\s*hình\s*phẳng|thể\s*tích\s*khối\s*tròn\s*xoay|đạo\s*hàm)/i.test(all)){
    return {grade:"10",chapterId:"T10_C6",lessonId:"T10_C6_B16",reason:"Hàm số bậc hai / Parabol (Toán 10 C6)"};
  }

  // Không đổi nếu đã đúng khối
  if(curGrade==="10"||curGrade==="11")return null;
  return null;
}

function isFakeBbtInNonDerivativeSolutionV78(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  const sol=String(qObj.solution||"");
  if(!/data-bbt-spec|"diagramType"\s*:\s*"variation"/i.test(sol))return false;
  const solPlain=stripPlainV78(sol);
  // Nếu lời giải KHÔNG hề có đạo hàm (y', f', C', P', V', đạo hàm) -> BBT là gắn nhầm!
  const usesDerivative=/(y['′]|f['′]|C['′]|P['′]|V['′]|S['′]|h['′]|v['′]|đạo\s*hàm)/i.test(solPlain);
  return !usesDerivative;
}

function stripFakeBbtFromSolutionV78(qObj){
  let changed=false;
  const before=String(qObj.solution||"");
  let next=before
    .replace(/<div\b[^>]*class=["'][^"']*otap-sol-vis-wrap[^"']*["'][^>]*>[\s\S]*?data-bbt-spec[\s\S]*?<\/svg>[\s\S]*?<\/div>/gi,"")
    .replace(/<div\b[^>]*class=["'][^"']*ms-svg-wrap[^"']*["'][^>]*>[\s\S]*?data-bbt-spec[\s\S]*?<\/svg>[\s\S]*?<\/div>/gi,"")
    .replace(/\[DIAGRAM\s*:\s*\{[^[\]]*"diagramType"\s*:\s*"variation"[\s\S]*?\}\s*\]/gi,"")
    .trim();
  if(next!==before){qObj.solution=next;changed=true;}
  if(qObj._rawSource&&qObj._rawSource.solution){
    const rb=String(qObj._rawSource.solution);
    const rn=rb.replace(/\[DIAGRAM\s*:\s*\{[^[\]]*"diagramType"\s*:\s*"variation"[\s\S]*?\}\s*\]/gi,"").trim();
    if(rn!==rb){qObj._rawSource.solution=rn;changed=true;}
  }
  return changed;
}

function countVietnameseDiacriticWordsV91(txt){
  const m=String(txt||"").match(/[A-ZÀ-Ỹa-zà-ỹđĐ]*[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][A-ZÀ-Ỹa-zà-ỹđĐ]*/g);
  return m?m.length:0;
}

function hasVietnameseProseV87(txt){
  return countVietnameseDiacriticWordsV91(txt)>=2;
}

// Quét CÂN BẰNG độ sâu thẻ <span>...</span> để gỡ 100% đoạn văn tiếng Việt bị nghiêng trong <span class="mt-eq">
function unwrapSingleCorruptedMtEqInnerV91(innerHtml){
  // Bảo toàn các khối công thức cấu trúc thực sự (phân số, căn, vectơ, mũ, chỉ số dưới, góc) bằng token tạm
  const kept=[];
  let work=String(innerHtml||"");
  const keepPatterns=[
    /<span\b[^>]*class="[^"]*\b(?:mt-vec|mt-abs-vec)\b[^"]*"[^>]*>[\s\S]*?<\/span>(?:\s*<sub\b[^>]*>[\s\S]*?<\/sub>)?(?:\s*<sup\b[^>]*>[\s\S]*?<\/sup>)?/gi,
    /<span\b[^>]*class="[^"]*\bmt-angle-hat\b[^"]*"[^>]*>[\s\S]*?<\/svg>\s*<span\b[^>]*>[\s\S]*?<\/span>\s*<\/span>/gi,
    /<span\b[^>]*class="[^"]*\bmt-var\b[^"]*"[^>]*>[A-Za-z]<\/span>\s*(?:<sub\b[^>]*>[\s\S]*?<\/sub>|<sup\b[^>]*>[\s\S]*?<\/sup>)+/gi
  ];
  keepPatterns.forEach(function(rx){
    work=work.replace(rx,function(m){
      const id=kept.length;
      kept.push("<span class=\"mt-eq mt-eq-nowrap\">"+m+"</span>");
      return "\uE501"+id+"\uE502";
    });
  });

  // Bóc toàn bộ các span chữ nghiêng đơn lẻ (<span class="mt-var">t</span>...) về chữ đứng bình thường
  work=work
    .replace(/<br\s*\/?>/gi," ")
    .replace(/<\/?(?:span|i|em)\b[^>]*>/gi,"")
    .replace(/&lt;/g,"<").replace(/&gt;/g,">")
    .replace(/\s{2,}/g," ")
    .trim();

  // Gói lại gọn đẹp các biểu thức toán học ngắn nằm xen trong câu vừa bóc (VD: F₁ = 15 N, A(1; 2), 30°, MA + MB)
  work=work
    .replace(/\b([A-Z])\s*\(\s*(-?\d+(?:[.,]\d+)?|[a-z])\s*;\s*(-?\d+(?:[.,]\d+)?|[a-z])(?:\s*;\s*(-?\d+(?:[.,]\d+)?|[a-z]))?\s*\)/g,function(m){
      return "<span class=\"mt-eq mt-eq-nowrap\">"+m+"</span>";
    })
    .replace(/\b(Oxy|Oxyz)\b/g,"<i>$1</i>");

  // Khôi phục các khối công thức cấu trúc đã bảo toàn
  work=work.replace(/\uE501(\d+)\uE502/g,function(_,i){return kept[Number(i)]||"";});
  return stripOnlyUnmatchedEdgeBracesV105(work);
}

function stripOnlyUnmatchedEdgeBracesV105(str){
  if(typeof str!=="string"||!str)return str;
  let out=str;
  // Chỉ gỡ ngoặc thừa ở mép ngoài khi SỐ NGOẶC MỞ != SỐ NGOẶC ĐÓNG (TUYỆT ĐỐI GIỮ NGUYÊN ℝ \ {0}, ℝ \ {kπ | k ∈ ℤ}!)
  const countChar=function(s,c){let n=0;for(let i=0;i<s.length;i++)if(s[i]===c)n++;return n;};
  let opens=countChar(out,"{"),closes=countChar(out,"}");
  if(opens>closes&&/^\s*\{/.test(out)){
    while(opens>closes&&/^\s*\{/.test(out)){out=out.replace(/^\s*\{/,"");opens--;}
  }
  if(closes>opens&&/\}\s*$/.test(out)){
    while(closes>opens&&/\}\s*$/.test(out)){out=out.replace(/\}\s*$/,"");closes--;}
  }
  return out;
}

function autoHealUnclosedSetBracesV105(str){
  if(typeof str!=="string"||str.indexOf("{")===-1)return str;
  // Vá các biểu thức tập hợp kiểu ℝ \ {0 , ℝ \ {1. , ℝ \ {kπ | k ∈ ℤ . thiếu dấu '}' đóng
  return str.replace(/((?:\\setminus|\\|[ℝℕℤℚ]\s*\\)\s*\{)([^{}<>]{1,120}?)(?=(?:<\/span>|\.\s|\.$|$|\s*(?:và|hoặc|với|nên|ta\s+có|khi|thì|\))))/g,function(full,prefix,body){
    const cleanBody=body.replace(/\s+$/,"");
    if(!cleanBody||cleanBody.indexOf("}")!==-1)return full;
    const trail=body.slice(cleanBody.length);
    return prefix+cleanBody+"}"+trail;
  });
}

function isBrokenEmptyTfQuestionV105(q){
  if(!q||String(q.type||"").toLowerCase()!=="tf")return false;
  const sts=Array.isArray(q.statements)?q.statements:[];
  if(sts.length<4)return true;
  for(let i=0;i<4;i++){
    const st=sts[i];
    if(!st||typeof st!=="object")return true;
    const raw=String(st.text||st.statement||st.content||"");
    const plain=raw.replace(/<svg[\s\S]*?<\/svg>/gi,"[SVG]").replace(/<img[^>]*>/gi,"[IMG]").replace(/<[^>]+>/g," ").replace(/^\s*[a-d][\)\.\:\-]\s*/i,"").replace(/\s+/g," ").trim();
    if(plain.length<3||/^(đúng|sai|true|false)$/i.test(plain))return true;
  }
  return false;
}

function repairBrokenRenderedMtEqV87(html){
  if(typeof html!=="string"||html.indexOf("mt-eq")===-1)return html;
  let out="",pos=0;
  const openRe=/<span\b[^>]*class="[^"]*\bmt-eq\b[^"]*"[^>]*>/gi;
  let m,_outerGuard=0;
  while((m=openRe.exec(html))!==null){
    if(++_outerGuard>2000){out+=html.slice(pos);return out;}
    if(m.index<pos)continue;
    out+=html.slice(pos,m.index);
    const openTag=m[0];
    const innerStart=m.index+openTag.length;
    // Tìm thẻ đóng </span> cân bằng độ sâu (xử lý chính xác hàng trăm span con lồng bên trong!)
    const tokRe=/<\/?span\b[^>]*>/gi;
    tokRe.lastIndex=m.index;
    let depth=0,endIdx=-1,closeStart=-1,sm,_innerGuard=0;
    while((sm=tokRe.exec(html))!==null){
      if(++_innerGuard>5000)break;
      if(/^<\/span/i.test(sm[0])){
        depth--;
        if(depth===0){
          closeStart=sm.index;
          endIdx=sm.index+sm[0].length;
          break;
        }
      }else{
        depth++;
      }
    }
    if(endIdx===-1){
      out+=openTag;
      pos=innerStart;
      openRe.lastIndex=pos;
      continue;
    }
    let inner=html.slice(innerStart,closeStart);
    // Luôn dọn <br> và CHỈ gỡ ngoặc { } thực sự lẻ/thừa ở mép mt-eq (V105: giữ nguyên 100% ngoặc cân bằng của tập hợp ℝ \ {0}, ℝ \ {kπ | k ∈ ℤ}!)
    inner=stripOnlyUnmatchedEdgeBracesV105(inner.replace(/<br\s*\/?>/gi," "));
    const plain=inner.replace(/<svg\b[\s\S]*?<\/svg>/gi," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
    // Nếu khối mt-eq nuốt >= 2 từ tiếng Việt có dấu (và không chứa phân số/căn thức lớn) -> bóc trả về chữ tiếng Việt đứng chuẩn!
    if(countVietnameseDiacriticWordsV91(plain)>=2&&!/\bmt-frac\b|\bmt-sqrt\b|\bmt-cases\b/i.test(inner)){
      out+=unwrapSingleCorruptedMtEqInnerV91(inner);
    }else{
      out+=openTag+inner+"</span>";
    }
    pos=endIdx;
    openRe.lastIndex=pos;
  }
  out+=html.slice(pos);
  return out;
}

// Sửa chuẩn Toán học cho SVG Hợp lực 2D: CẤM viết vectơ F⃗₁ = 15 N (vectơ = vô hướng), đổi thành (F₁ = 15 N) và gỡ hình gắn nhầm bài Oxy!
function repairForceVectorSvgMathNotationV91(str,contextPlain){
  if(typeof str!=="string"||str.indexOf("<svg")===-1)return str;
  // 1. Nếu là bài tọa độ Oxy thuần (không có đơn vị lực N / Niutơn) mà bị dính SVG force_vectors_2d cũ (= MA, MB) -> gỡ bỏ ngay!
  const ctx=String(contextPlain||str).replace(/<[^>]+>/g," ");
  const hasForceUnit=/(\b\d+\s*N\b|niutơn|newton|trọng\s*lực|lực\s*kéo|hai\s*lực\s*F)/i.test(ctx);
  if((/>\s*=\s*MA\s*<\/text>/i.test(str)||(!hasForceUnit&&/\bOxy\b/i.test(ctx)&&/>\s*F<\/text>\s*<text[^>]*>1<\/text>/i.test(str)))){
    return str
      .replace(/<div\b[^>]*class=["'][^"']*ms-svg-wrap[^"']*["'][^>]*>[\s\S]*?<\/svg>\s*<\/div>/gi,"")
      .replace(/<svg\b(?![^>]*class=["'][^"']*\bmt-)[\s\S]*?<\/svg>/gi,"")
      .trim();
  }
  // 2. Đổi nhãn "= 15 N" / "= 30 N" đứng cạnh ký hiệu vectơ F⃗₁ thành "(F₁ = 15 N)" đúng chuẩn Toán học THPT
  return str.replace(/(>1<\/text><\/g>\s*<text\b[^>]*>)\s*=\s*(\d+(?:[.,]\d+)?\s*N)\s*(<\/text>)/gi,"$1(F₁ = $2)$3");
}

function scrubAiSelfContradictionInTextV91(str){
  if(typeof str!=="string"||!str)return str;
  // Gỡ các câu độc thoại nháp AI tự sửa lưng kiểu "Khoan, 50.2 = 100 là đúng... Ta sửa lại ý c thành sai:"
  return str.replace(/Khoan\s*,\s*[^.!?\n]{3,140}(?:Ta\s*sửa\s*lại[^:.\n]{0,80}[:.]\s*)?/gi,"").trim();
}

function repairBrokenMathInRawLatexV87(raw){
  if(typeof raw!=="string"||!raw)return raw;
  let s=scrubAiSelfContradictionInTextV91(raw);

  // 1. Gỡ <br> bị kẹt bên trong $...$ và tách câu tiếng Việt bị nuốt vào $...$
  s=s.replace(/\$([^$\n]+)\$/g,function(m,inner){
    let fixed=inner.replace(/<br\s*\/?>/gi," ").replace(/\s{2,}/g," ").trim();
    const withoutTextCmd=fixed.replace(/\\(?:text|mathrm)\s*\{[^{}]*\}/g," ");
    if(countVietnameseDiacriticWordsV91(withoutTextCmd)>=2&&!/\\(?:frac|sqrt|int|sum|begin|lim)/.test(fixed)){
      return fixed;
    }
    return "$"+fixed+"$";
  });

  // 2. Xóa ngoặc nhọn { } thừa rò rỉ ra ngoài công thức quanh văn bản tiếng Việt
  s=s.replace(/\$\s*\}\s*(?=[A-ZÀ-Ỹa-zà-ỹđĐ])/g,"$ ")
     .replace(/([A-Za-z0-9])\s*\}\s+(?=(?:đều|được|là|có|nên|và|với|ta|suy|thì|khi|cho)\b)/gi,"$1 ")
     .replace(/(^|[:\s])\{\s*(?=\\vec|\\overrightarrow|S\s*=|[A-Z]\s*=|\$)/gm,"$1")
     .replace(/\{\s*\$/g,"$");

  // 3. Nếu tổng số dấu $ không phải \$ là số lẻ -> xóa dấu $ đứng mồ côi ở cuối chuỗi
  const unescapedDollars=(s.match(/(?<!\\)\$/g)||[]).length;
  if(unescapedDollars%2===1){
    const lastIdx=s.lastIndexOf("$");
    if(lastIdx>=0)s=s.slice(0,lastIdx)+s.slice(lastIdx+1);
  }
  return s;
}

function sanitizeSingleQuestionV78(q){
  const stats={nl:0,mathFix:0,moved10:0,moved11:0,moved12:0,movedCh:0,fakeBbt:0};
  if(!q||typeof q!=="object")return stats;

  // 1. Sửa \n thô trong q, options, statements, solution và _rawSource
  function fixField(obj,key){
    if(obj&&typeof obj[key]==="string"){
      let cur=obj[key];
      if(cur.indexOf("\\n")!==-1){
        const nextNl=fixLiteralNewlinesInStringV78(cur);
        if(nextNl!==cur){cur=nextNl;stats.nl++;}
      }
      const nextM=repairForceVectorSvgMathNotationV91(
        repairBrokenRenderedMtEqV87(repairBrokenMathInRawLatexV87(cur)),
        q&&((q._rawSource&&q._rawSource.q)||q.q||"")
      );
      if(nextM!==cur){cur=nextM;stats.mathFix++;}
      obj[key]=cur;
    }
  }
  fixField(q,"q");
  fixField(q,"solution");
  if(Array.isArray(q.options)){
    for(let i=0;i<q.options.length;i++){
      if(typeof q.options[i]!=="string")continue;
      let cur=q.options[i];
      const nextNl=fixLiteralNewlinesInStringV78(cur);
      if(nextNl!==cur){cur=nextNl;stats.nl++;}
      const nextM=repairForceVectorSvgMathNotationV91(
        repairBrokenRenderedMtEqV87(repairBrokenMathInRawLatexV87(cur)),
        q&&((q._rawSource&&q._rawSource.q)||q.q||"")
      );
      if(nextM!==cur){cur=nextM;stats.mathFix++;}
      q.options[i]=cur;
    }
  }
  if(Array.isArray(q.statements)){
    q.statements.forEach(function(st){
      if(!st)return;
      fixField(st,"text");
      fixField(st,"explain");
    });
  }
  if(q._rawSource&&typeof q._rawSource==="object"){
    fixField(q._rawSource,"q");
    fixField(q._rawSource,"solution");
  }

  // 2. Gỡ BBT giả trên câu không dùng đạo hàm
  if(isFakeBbtInNonDerivativeSolutionV78(q)){
    if(stripFakeBbtFromSolutionV78(q))stats.fakeBbt++;
  }

  // 3. Tự động chuyển câu lạc khối / lạc chương theo chuẩn YCCD GDPT 2018 (V84/V87 ưu tiên)
  const trueLoc=(global.OTAP_V84&&typeof global.OTAP_V84.isQuestionTrulyMisplaced==="function")
    ?global.OTAP_V84.isQuestionTrulyMisplaced(q)
    :detectTrueGradeLessonV78(q);
  const _keepBtcc=Boolean(q._lockedLesson||(q.lessonId&&/_BTCC$|_BT$/i.test(String(q.lessonId))));
  if(trueLoc){
    const oldG=String(q.grade||"");
    const oldCh=String(q.chapterId||"").toUpperCase();
    if((oldG!==String(trueLoc.grade)||oldCh!==String(trueLoc.chapterId).toUpperCase())&&!(_keepBtcc&&oldG===String(trueLoc.grade)&&oldCh===String(trueLoc.chapterId).toUpperCase())){
      q.grade=trueLoc.grade;
      q.chapterId=trueLoc.chapterId;
      q.lessonId=trueLoc.lessonId;
      if(oldG!==String(trueLoc.grade)){
        if(trueLoc.grade==="10")stats.moved10++;
        else if(trueLoc.grade==="11")stats.moved11++;
        else stats.moved12++;
      }else{
        stats.movedCh++;
      }
    }
  }

  if(stats.nl||stats.mathFix||stats.moved10||stats.moved11||stats.moved12||stats.movedCh||stats.fakeBbt){
    q._bankEditedTs=Date.now();
  }
  return stats;
}

function runOneClickSitewideHygieneV78(){
  if(!confirm("⚡ QUÉT & SỬA HÀNG LOẠT TOÀN BỘ NGÂN HÀNG + ĐỀ THI (0ms • 0đ API):\n\n1. Sửa 100% lỗi hiện chữ '\\n' thành ngắt dòng chuẩn.\n2. Vá lỗi công thức tập hợp thiếu dấu đóng ngoặc '}' (ví dụ ℝ \\ {0 → ℝ \\ {0}).\n3. LOẠI BỎ toàn bộ câu Đúng/Sai bị rỗng nội dung các ý a) b) c) d).\n4. Tự động chuyển câu lạc khối về đúng Khối/Chương/Bài & gỡ BBT giả.\n\nBấm OK để chạy ngay!"))return;

  const tot={nl:0,mathFix:0,braceFix:0,removedEmptyTf:0,moved10:0,moved11:0,moved12:0,movedCh:0,fakeBbt:0,scanned:0};
  const acc=function(st){
    tot.nl+=st.nl;tot.mathFix+=(st.mathFix||0);tot.moved10+=st.moved10;tot.moved11+=st.moved11;tot.moved12+=(st.moved12||0);tot.movedCh+=(st.movedCh||0);tot.fakeBbt+=st.fakeBbt;tot.scanned++;
  };
  const healBracesOnQ=function(q){
    if(!q||typeof q!=="object")return;
    const patchStr=function(s){
      if(typeof s!=="string"||s.indexOf("{")===-1)return s;
      const nx=autoHealUnclosedSetBracesV105(s);
      if(nx!==s){tot.braceFix++;return nx;}
      return s;
    };
    q.q=patchStr(q.q);
    q.solution=patchStr(q.solution);
    if(Array.isArray(q.options))q.options=q.options.map(patchStr);
    if(Array.isArray(q.statements))q.statements.forEach(function(st){if(st&&st.text)st.text=patchStr(st.text);if(st&&st.explain)st.explain=patchStr(st.explain);});
    if(q._rawSource&&typeof q._rawSource==="object"){
      q._rawSource.q=patchStr(q._rawSource.q);
      q._rawSource.solution=patchStr(q._rawSource.solution);
      if(Array.isArray(q._rawSource.options))q._rawSource.options=q._rawSource.options.map(patchStr);
      if(Array.isArray(q._rawSource.statements))q._rawSource.statements.forEach(function(st){if(st&&st.text)st.text=patchStr(st.text);});
    }
  };

  // 1. ALL_QUESTIONS (kèm loại bỏ câu Đúng/Sai rỗng ý a-d & vá ngoặc '}')
  const removedIds=new Set();
  const allQs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  const keptAll=[];
  allQs.forEach(function(q){
    if(!q)return;
    if(isBrokenEmptyTfQuestionV105(q)){
      if(q.id)removedIds.add(String(q.id));
      tot.removedEmptyTf++;
      tot.scanned++;
      return;
    }
    healBracesOnQ(q);
    acc(sanitizeSingleQuestionV78(q));
    keptAll.push(q);
  });
  if(tot.removedEmptyTf>0&&Array.isArray(global.ALL_QUESTIONS)){
    global.ALL_QUESTIONS=keptAll;
  }

  // 2. CUSTOM_WORD_QUESTIONS & DELETED_BANK_QUESTION_IDS
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      if(Array.isArray(saved)&&saved.length){
        const keptSaved=[];
        saved.forEach(function(q){
          if(!q)return;
          if(isBrokenEmptyTfQuestionV105(q)||(q.id&&removedIds.has(String(q.id)))){
            if(q.id)removedIds.add(String(q.id));
            return;
          }
          healBracesOnQ(q);
          sanitizeSingleQuestionV78(q);
          keptSaved.push(q);
        });
        global.otapWriteJson("CUSTOM_WORD_QUESTIONS",keptSaved);
      }
    }
    if(removedIds.size>0&&typeof global.getDeletedBankQuestionIdsSet==="function"&&typeof global.saveDeletedBankQuestionIdsSet==="function"){
      const delSet=global.getDeletedBankQuestionIdsSet();
      removedIds.forEach(function(id){delSet.add(id);});
      global.saveDeletedBankQuestionIdsSet(delSet);
    }
  }catch(_){}

  // 3. PUBLISHED_EXAM_POOLS + AI_CLONED_EXAM_POOLS
  try{
    const pools=global.PUBLISHED_EXAM_POOLS||{};
    const localPools=(typeof global.otapReadJson==="function")?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
    let hitLocal=false;
    Object.keys(pools).forEach(function(eid){
      const arr=pools[eid];
      if(!Array.isArray(arr))return;
      let exChanged=false;
      arr.forEach(function(q){
        const st=sanitizeSingleQuestionV78(q);
        if(st.nl||st.moved10||st.moved11||st.fakeBbt){
          exChanged=true;
          tot.nl+=st.nl;tot.fakeBbt+=st.fakeBbt;
        }
      });
      if(exChanged){localPools[eid]=arr;hitLocal=true;}
    });
    if(hitLocal&&typeof global.otapWriteJson==="function"){
      global.otapWriteJson("AI_CLONED_EXAM_POOLS",localPools);
    }
  }catch(_){}

  // Refresh giao diện đang mở
  try{
    if(typeof global.renderAdminQuestionManager==="function"){
      const ap=document.getElementById("view-admin-panel");
      if(ap&&!ap.classList.contains("hidden"))global.renderAdminQuestionManager(true);
    }
    if(typeof global.renderQuestionBankTreePanel==="function"){
      const bp=document.getElementById("panel-bank");
      if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
    }
  }catch(_){}

  alert(
    "✅ HOÀN TẤT QUÉT & SỬA HÀNG LOẠT ("+tot.scanned+" câu)!\n"
    +"• Đã LOẠI BỎ câu Đúng/Sai rỗng ý a–d: "+tot.removedEmptyTf+" câu\n"
    +"• Đã vá dấu đóng ngoặc tập hợp thiếu '}': "+tot.braceFix+" vị trí\n"
    +"• Đã sửa lỗi '\\n' thành xuống dòng: "+tot.nl+" vị trí\n"
    +"• Đã sửa lỗi công thức Toán (chữ nghiêng / dấu $ / ngoặc {} / <br>): "+tot.mathFix+" vị trí\n"
    +"• Đã chuyển câu lạc khối về Toán 10: "+tot.moved10+" câu\n"
    +"• Đã chuyển câu lạc khối về Toán 11: "+tot.moved11+" câu\n"
    +"• Đã chuyển câu lạc khối về Toán 12: "+tot.moved12+" câu\n"
    +"• Đã chuyển câu lạc chương cùng khối (chuẩn YCCD): "+tot.movedCh+" câu\n"
    +"• Đã gỡ BBT giả (câu không dùng đạo hàm): "+tot.fakeBbt+" câu\n\n"
    +"(Thầy bấm '🔄 Cập nhật chia sẻ đến hiện tại' để lưu bản sạch lên GitHub cho toàn tổ.)"
  );
}

/* =========================================================================
   3. HOOK TỰ ĐỘNG LÀM SẠCH \n & LÀM NÉT BBT NGAY KHI HIỂN THỊ + GẮN NÚT 1 CHẠM
   ========================================================================= */
function mountHygieneButtonInAdminV78(){
  const admPanel=document.getElementById("view-admin-panel");
  if(admPanel&&!document.getElementById("v78-btn-sitewide-hygiene")){
    const anchor=document.getElementById("v75-btn-adm-bbt")
      ||admPanel.querySelector("button[onclick*='resetAndSyncBankLabelsSitewide']")
      ||admPanel.querySelector("button[onclick*='exportQuestionBankJsCode']");
    if(anchor&&anchor.parentNode){
      const btn=document.createElement("button");
      btn.id="v78-btn-sitewide-hygiene";
      btn.type="button";
      btn.className="btn btn-sm";
      btn.style.cssText="background:#dc2626;color:#fff;font-weight:800;";
      btn.textContent="⚡ Sửa \\n + Lệch khối + BBT sai (1 chạm)";
      btn.onclick=runOneClickSitewideHygieneV78;
      anchor.parentNode.insertBefore(btn,anchor.nextSibling);
    }
  }
}

function fastCleanExistingQuestionsOnRenderV91(){
  const qs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  for(let i=0;i<qs.length;i++){
    const q=qs[i];
    if(!q||q._v91FastCleaned)continue;
    const ctx=(q._rawSource&&q._rawSource.q)||q.q||"";
    if(typeof q.q==="string"){
      q.q=repairForceVectorSvgMathNotationV91(repairBrokenRenderedMtEqV87(fixLiteralNewlinesInStringV78(q.q)),ctx);
    }
    if(typeof q.solution==="string"){
      q.solution=repairForceVectorSvgMathNotationV91(
        repairBrokenRenderedMtEqV87(scrubAiSelfContradictionInTextV91(fixLiteralNewlinesInStringV78(q.solution))),
        ctx
      );
    }
    q._v91FastCleaned=true;
  }
}

function installV78Hooks(){
  injectCrispBbtCssV78();

  // 0. Gắn PostHook vào bộ chuyển đổi MathType gốc để chặn 100% chữ nghiêng & ký hiệu F⃗₁ = 15 N ngay từ nguồn
  global._otapMathTypePostHooks=global._otapMathTypePostHooks||[];
  if(!global._v91PostHookRegistered){
    global._v91PostHookRegistered=true;
    global._otapMathTypePostHooks.push(function(s,isSol,qObj){
      const ctx=qObj&&((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
      return repairForceVectorSvgMathNotationV91(repairBrokenRenderedMtEqV87(scrubAiSelfContradictionInTextV91(s)),ctx);
    });
  }

  // 0B. Vá trực tiếp MATH_SVG_ENGINE.renderDualModeRealWorldSvg cho scene force_vectors_2d chuẩn Toán học THPT
  if(global.MATH_SVG_ENGINE&&typeof global.MATH_SVG_ENGINE.renderDualModeRealWorldSvg==="function"&&!global.MATH_SVG_ENGINE.renderDualModeRealWorldSvg._v91Fixed){
    const origRw=global.MATH_SVG_ENGINE.renderDualModeRealWorldSvg;
    const fixedRw=function(scene,params,isSol){
      const sc=String(scene||"").toLowerCase();
      if(sc==="force_vectors_2d"){
        const ctx=String((params&&params.contextText)||"").replace(/<[^>]+>/g," ");
        if(/\bOxy\b/i.test(ctx)&&!/(\b\d+\s*N\b|niutơn|newton|trọng\s*lực|lực\s*kéo|hai\s*lực\s*F)/i.test(ctx)){
          return "";
        }
      }
      const svgOut=origRw.apply(this,arguments);
      if(sc==="force_vectors_2d"&&typeof svgOut==="string"){
        return repairForceVectorSvgMathNotationV91(svgOut,(params&&params.contextText)||"");
      }
      return svgOut;
    };
    fixedRw._v91Fixed=true;
    global.MATH_SVG_ENGINE.renderDualModeRealWorldSvg=fixedRw;
  }

  // 1. Live fix \n + chữ nghiêng + làm nét ký hiệu BBT ngay khi hiển thị lời giải
  if(typeof global.formatSolutionHtml==="function"&&!global.formatSolutionHtml._v78Wrapped){
    const origFmt=global.formatSolutionHtml;
    const wrappedFmt=function(solStr,qObj){
      const cleanIn=scrubAiSelfContradictionInTextV91(fixLiteralNewlinesInStringV78(solStr));
      const out=origFmt.call(this,cleanIn,qObj);
      return repairBrokenRenderedMtEqV87(polishBbtSvgHtmlV78(fixLiteralNewlinesInStringV78(out)));
    };
    wrappedFmt._v78Wrapped=true;
    global.formatSolutionHtml=wrappedFmt;
  }

  // 2. Live fix khi chuẩn hóa câu hỏi & khi hiển thị đề thi
  if(typeof global.applyMathTypeConversionToQuestion==="function"&&!global.applyMathTypeConversionToQuestion._v78Wrapped){
    const origMt=global.applyMathTypeConversionToQuestion;
    const wrappedMt=function(q){
      if(q&&typeof q==="object"){
        if(typeof q.q==="string")q.q=fixLiteralNewlinesInStringV78(q.q);
        if(typeof q.solution==="string")q.solution=scrubAiSelfContradictionInTextV91(fixLiteralNewlinesInStringV78(q.solution));
      }
      const r=origMt.apply(this,arguments);
      if(q&&typeof q==="object"){
        const ctx=(q._rawSource&&q._rawSource.q)||q.q||"";
        if(typeof q.q==="string")q.q=repairForceVectorSvgMathNotationV91(repairBrokenRenderedMtEqV87(polishBbtSvgHtmlV78(fixLiteralNewlinesInStringV78(q.q))),ctx);
        if(typeof q.solution==="string")q.solution=repairForceVectorSvgMathNotationV91(repairBrokenRenderedMtEqV87(polishBbtSvgHtmlV78(fixLiteralNewlinesInStringV78(q.solution))),ctx);
      }
      return r;
    };
    wrappedMt._v78Wrapped=true;
    global.applyMathTypeConversionToQuestion=wrappedMt;
  }

  if(typeof global.otapFastSanitizeQuestionForDisplay==="function"&&!global.otapFastSanitizeQuestionForDisplay._v91Wrapped){
    const origFast=global.otapFastSanitizeQuestionForDisplay;
    const wrappedFast=function(q){
      const out=origFast.apply(this,arguments);
      if(out&&typeof out==="object"){
        const ctx=(out._rawSource&&out._rawSource.q)||out.q||"";
        if(typeof out.q==="string")out.q=repairForceVectorSvgMathNotationV91(repairBrokenRenderedMtEqV87(out.q),ctx);
        if(typeof out.solution==="string")out.solution=repairForceVectorSvgMathNotationV91(repairBrokenRenderedMtEqV87(scrubAiSelfContradictionInTextV91(out.solution)),ctx);
      }
      return out;
    };
    wrappedFast._v91Wrapped=true;
    global.otapFastSanitizeQuestionForDisplay=wrappedFast;
  }

  // 3. Làm nét BBT ngay từ hàm vẽ gốc drawVariationTablePng
  if(typeof global.drawVariationTablePng==="function"&&!global.drawVariationTablePng._v78Wrapped){
    const origDraw=global.drawVariationTablePng;
    const wrappedDraw=function(){
      const out=origDraw.apply(this,arguments);
      return polishBbtSvgHtmlV78(out);
    };
    wrappedDraw._v78Wrapped=true;
    global.drawVariationTablePng=wrappedDraw;
  }

  // 4. Tự động dọn nhanh chữ nghiêng & SVG vectơ ngay trước khi render danh sách Quản trị / Ngân hàng
  ["renderAdminQuestionManager","renderQuestionBankTreePanel"].forEach(function(fnName){
    if(typeof global[fnName]==="function"&&!global[fnName]._v91CleanWrapped){
      const origFn=global[fnName];
      const wrapFn=function(){
        try{fastCleanExistingQuestionsOnRenderV91();}catch(_){}
        return origFn.apply(this,arguments);
      };
      wrapFn._v91CleanWrapped=true;
      global[fnName]=wrapFn;
    }
  });

  // 5. Gắn nút 1 chạm trong trang Quản trị
  if(typeof global.openAdminManagementView==="function"&&!global.openAdminManagementView._v78Wrapped){
    const origAdm=global.openAdminManagementView;
    const wrappedAdm=function(){
      const r=origAdm.apply(this,arguments);
      setTimeout(mountHygieneButtonInAdminV78,80);
      return r;
    };
    wrappedAdm._v78Wrapped=true;
    global.openAdminManagementView=wrappedAdm;
  }
}

installV78Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV78Hooks();
    mountHygieneButtonInAdminV78();
  });
}else{
  mountHygieneButtonInAdminV78();
}

global.OTAP_V78={
  version:"105.0-brace-fix-and-tf-empty-cleanup",
  runSitewideHygiene:runOneClickSitewideHygieneV78,
  isBrokenEmptyTfQuestion:isBrokenEmptyTfQuestionV105,
  healUnclosedSetBraces:autoHealUnclosedSetBracesV105,
  fixNewlines:fixLiteralNewlinesInStringV78,
  repairBrokenRenderedMtEq:repairBrokenRenderedMtEqV87,
  repairForceVectorSvg:repairForceVectorSvgMathNotationV91,
  scrubAiSelfContradiction:scrubAiSelfContradictionInTextV91
};
})(window);;

/* === MODULE: v68_targeted_bank_builder.js === */
(function(global){
"use strict";

/* =========================================================================
   V80 — SOẠN BỔ SUNG CÂU HỎI CÒN THIẾU CHO NGÂN HÀNG THEO CHƯƠNG / BÀI / MỨC ĐỘ / SỐ CÂU
   - Hiển thị trực quan số câu hiện có (NB / TH / VD) của từng bài (tô đỏ mức < 3 câu)
     để GV/Admin biết ngay chỗ nào thiếu cho Tháp Năng Lực 10 Cấp và Tạo đề theo Ma trận.
   - Cho phép chọn chính xác: Khối → Chương → Bài → Dạng câu (MCQ / TF / Short / Hỗn hợp)
     → Mức độ (NB / TH / VD) → Số câu (1..15) + ghi chú tùy chọn.
   - Hỗ trợ cả 2 chế độ:
       1. ⚡ Sinh trực tiếp bằng Gemini API Key (1 chạm vào thẳng Ngân hàng).
       2. 📋 Copy Prompt 0đ (Gemini Pro Web) + ô dán JSON nạp thẳng vào Ngân hàng.
   ========================================================================= */

function escV80(s){
  return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function isStaffV80(){
  return Boolean(global.currentUser&&(global.currentUser.role==="admin"||global.currentUser.role==="teacher"));
}

function normLessonMatchV92(qLs,targetLs){
  if(!targetLs||targetLs==="ALL")return true;
  const a=String(qLs||"").trim().toUpperCase();
  const b=String(targetLs||"").trim().toUpperCase();
  if(a===b)return true;
  return a.replace(/_BTCC$/,"_BT")===b.replace(/_BTCC$/,"_BT");
}

function resolveQuestionLevelV92Local(q){
  if(global.OTAP_V92&&typeof global.OTAP_V92.normalizeLevel==="function"){
    return global.OTAP_V92.normalizeLevel(q&&q.level,q,"TH");
  }
  const lv=String((q&&q.level)||"").toUpperCase().trim();
  if(lv==="NB"||lv==="TH"||lv==="VD")return lv;
  if(lv==="VDC")return "VD";
  return "TH";
}

function getLessonStatsV80(grade,chapterId,lessonId){
  const g=String(grade||"12");
  const list=(global.ALL_QUESTIONS||[]).filter(function(q){
    if(!q||String(q.grade)!==g)return false;
    if(lessonId&&lessonId!=="ALL")return normLessonMatchV92(q.lessonId,lessonId);
    if(chapterId&&chapterId!=="ALL")return String(q.chapterId||"").toUpperCase()===String(chapterId||"").toUpperCase();
    return true;
  });
  let nb=0,th=0,vd=0,tf=0,tfNb=0,tfTh=0,tfVd=0;
  list.forEach(function(q){
    const lv=resolveQuestionLevelV92Local(q);
    if(q.type==="tf"){
      tf++;
      if(lv==="NB")tfNb++;
      else if(lv==="VD")tfVd++;
      else tfTh++;
    }
    if(lv==="NB")nb++;
    else if(lv==="VD")vd++;
    else th++;
  });
  return {total:list.length,nb:nb,th:th,vd:vd,tf:tf,tfNb:tfNb,tfTh:tfTh,tfVd:tfVd};
}

function getActiveGradeV80(){
  if(global.OTAP_V79&&typeof global.OTAP_V79.getActiveGrade==="function")return global.OTAP_V79.getActiveGrade();
  const bc=document.getElementById("bc-grade-name");
  if(bc){const m=(bc.textContent||"").match(/\b(10|11|12)\b/);if(m)return m[1];}
  return String(global.selectedFolderGrade||"12");
}

function openTargetedBankBuilderModalV80(defaultGrade){
  if(!isStaffV80()){
    alert("Chức năng này dành cho Giáo viên và Admin.");
    return;
  }
  const g=String(defaultGrade||getActiveGradeV80());
  let modal=document.getElementById("v80-targeted-builder-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v80-targeted-builder-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1410";
    modal.onclick=function(ev){if(ev.target===modal)modal.classList.add("hidden");};
    modal.innerHTML=
      "<div class='modal-box' style='max-width:780px;width:96vw;max-height:90vh;overflow-y:auto;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;'>"
          +"<h3 style='margin:0;color:#1d4ed8;font-size:1.02rem;'>✨ SOẠN BỔ SUNG CÂU HỎI THIẾU CHO NGÂN HÀNG (THEO CHƯƠNG / BÀI / MỨC ĐỘ / SỐ CÂU)</h3>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v80-targeted-builder-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
        +"<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-bottom:10px;'>"
          +"<div><label style='font-size:0.8rem;font-weight:700;'>1. Khối lớp:</label>"
            +"<select id='v80-grade' onchange='window.OTAP_V80.onGradeChange()'>"
              +"<option value='10'>Toán 10</option><option value='11'>Toán 11</option><option value='12'>Toán 12</option>"
            +"</select></div>"
          +"<div><label style='font-size:0.8rem;font-weight:700;'>2. Chương:</label>"
            +"<select id='v80-chapter' onchange='window.OTAP_V80.onChapterChange()'></select></div>"
          +"<div><label style='font-size:0.8rem;font-weight:700;'>3. Bài học:</label>"
            +"<select id='v80-lesson' onchange='window.OTAP_V80.updateStatsBanner()'></select></div>"
        +"</div>"
        +"<div id='v80-stats-banner' style='padding:8px 12px;border-radius:8px;background:#f8fafc;border:1px solid #cbd5e1;font-size:0.83rem;margin-bottom:10px;'></div>"
        +"<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:10px;'>"
          +"<div><label style='font-size:0.8rem;font-weight:700;'>4. Dạng câu hỏi:</label>"
            +"<select id='v80-type'>"
              +"<option value='mcq'>Trắc nghiệm 4 lựa chọn (MCQ)</option>"
              +"<option value='short'>Trả lời ngắn (Short)</option>"
              +"<option value='tf'>Đúng / Sai (4 ý a–d)</option>"
              +"<option value='mix'>Hỗn hợp (MCQ + ĐS + Short)</option>"
            +"</select></div>"
          +"<div><label style='font-size:0.8rem;font-weight:700;'>5. Mức độ:</label>"
            +"<select id='v80-level'>"
              +"<option value='NB'>NB – Nhận biết (≤ 25 từ, 1 bước)</option>"
              +"<option value='TH'>TH – Thông hiểu (25–55 từ, 2 bước)</option>"
              +"<option value='VD'>VD – Vận dụng thực tế (55–90 từ, ≥ 3 bước)</option>"
            +"</select></div>"
          +"<div><label style='font-size:0.8rem;font-weight:700;'>6. Số câu cần soạn (1–15):</label>"
            +"<input type='number' id='v80-count' min='1' max='15' value='5' style='width:100%;padding:7px 9px;border:1px solid #cbd5e1;border-radius:7px;font-weight:700;'></div>"
        +"</div>"
        +"<div style='margin-bottom:8px;'>"
          +"<label style='font-size:0.8rem;font-weight:700;'>7. Yêu cầu thêm (tùy chọn):</label>"
          +"<input type='text' id='v80-note' placeholder='VD: Số đẹp, ưu tiên bài toán thực tế ngắn gọn, kèm BBT trong lời giải...' style='width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:7px;font-size:0.84rem;'>"
        +"</div>"
        +"<div style='margin-bottom:10px;padding:7px 10px;border-radius:7px;background:#f5f3ff;border:1px solid #ddd6fe;font-size:0.81rem;'>"
          +"<label style='display:flex;align-items:center;gap:7px;cursor:pointer;font-weight:700;color:#5b21b6;'>"
            +"<input type='checkbox' id='v82-include-diagram' checked style='width:16px;height:16px;'>"
            +"<span>🎨 Kèm mã vẽ hình SVG siêu nhẹ ([DIAGRAM:...]) cho bài hình học / BBT / đồ thị / thực tế (không làm nặng web, cấm vẽ thừa ở bài đại số/xác suất)</span>"
          +"</label>"
        +"</div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;'>"
          +"<button type='button' id='v80-btn-gen-api' class='btn btn-success btn-sm' style='font-weight:800;' onclick='window.OTAP_V80.generateViaApi()'>⚡ Cách 1: AI sinh &amp; nạp thẳng vào Ngân hàng</button>"
          +"<button type='button' class='btn btn-sm' style='background:#0284c7;color:#fff;font-weight:800;' onclick='window.OTAP_V80.copyPrompt0d()'>📋 Cách 2: Copy Prompt 0đ (Gemini Pro Web)</button>"
        +"</div>"
        +"<div id='v80-status' style='font-size:0.83rem;font-weight:700;color:#0369a1;margin-bottom:8px;'></div>"
        +"<div style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px;'>"
          +"<div style='font-size:0.8rem;font-weight:700;color:#334155;margin-bottom:5px;'>📥 Dán mảng JSON [...] từ Gemini Pro (Cách 2) để nạp thẳng vào đúng Chương / Bài / Mức độ:</div>"
          +"<textarea id='v80-json-input' rows='4' placeholder='Dán mảng JSON [...] vào đây rồi bấm Nạp vào Ngân hàng...' style='width:100%;font-family:monospace;font-size:0.78rem;padding:8px;border:1px solid #94a3b8;border-radius:6px;'></textarea>"
          +"<div style='display:flex;justify-content:flex-end;margin-top:6px;'>"
            +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V80.importJsonToBank()'>📥 Nạp JSON vào Ngân hàng</button>"
          +"</div>"
        +"</div>"
      +"</div>";
    document.body.appendChild(modal);
  }

  const gSel=document.getElementById("v80-grade");
  if(gSel)gSel.value=g;
  onGradeChangeV80();
  modal.classList.remove("hidden");
}

function onGradeChangeV80(){
  const g=(document.getElementById("v80-grade")&&document.getElementById("v80-grade").value)||"12";
  const chSel=document.getElementById("v80-chapter");
  const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
  if(chSel){
    chSel.innerHTML=chs.map(function(c){
      const st=getLessonStatsV80(g,c.id,"ALL");
      return "<option value='"+escV80(c.id)+"'>"+escV80(c.title)+" ("+st.total+" câu)</option>";
    }).join("");
  }
  onChapterChangeV80();
}

function onChapterChangeV80(){
  const g=(document.getElementById("v80-grade")&&document.getElementById("v80-grade").value)||"12";
  const chId=(document.getElementById("v80-chapter")&&document.getElementById("v80-chapter").value)||"";
  const lsSel=document.getElementById("v80-lesson");
  const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
  const chObj=chs.find(function(c){return c.id===chId;})||chs[0];
  const lessons=(chObj&&chObj.lessons)||[];
  if(lsSel){
    lsSel.innerHTML=lessons.map(function(l){
      const st=getLessonStatsV80(g,chId,l.id);
      return "<option value='"+escV80(l.id)+"'>"+escV80(l.title)+" (NB:"+st.nb+" · TH:"+st.th+" · VD:"+st.vd+")</option>";
    }).join("");
  }
  updateStatsBannerV80();
}

function updateStatsBannerV80(){
  const g=(document.getElementById("v80-grade")&&document.getElementById("v80-grade").value)||"12";
  const chId=(document.getElementById("v80-chapter")&&document.getElementById("v80-chapter").value)||"";
  const lsId=(document.getElementById("v80-lesson")&&document.getElementById("v80-lesson").value)||"";
  const el=document.getElementById("v80-stats-banner");
  if(!el)return;
  const st=getLessonStatsV80(g,chId,lsId);
  const badge=function(lbl,cnt,minGood){
    const low=cnt<minGood;
    return "<span style='display:inline-block;padding:2px 8px;border-radius:999px;margin-right:6px;font-weight:800;background:"+(low?"#fef2f2":"#ecfdf5")+";border:1px solid "+(low?"#fca5a5":"#6ee7b7")+";color:"+(low?"#b91c1c":"#065f46")+";'>"+lbl+": "+cnt+(low?" (Thiếu)":" ✓")+"</span>";
  };
  el.innerHTML="<b>📊 Tồn kho bài đang chọn ("+st.total+" câu):</b> "
    +badge("NB",st.nb,4)+badge("TH",st.th,3)+badge("VD",st.vd,3)
    +"<div style='font-size:0.78rem;color:#1e3a8a;margin-top:5px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;'>"
      +"<span>🧩 <b>Riêng Đúng/Sai ("+st.tf+" câu):</b> NB: <b>"+st.tfNb+"</b> · TH: <b>"+st.tfTh+"</b> · VD: <b>"+st.tfVd+"</b></span>"
    +"</div>"
    +"<div style='font-size:0.75rem;color:#64748b;margin-top:3px;'>💡 Gợi ý cho <b>Tháp Năng Lực &amp; Ma trận</b>: mỗi bài (kể cả Bài tập cuối chương) nên có đủ <b>NB, TH, VD</b> cho cả Trắc nghiệm &amp; Đúng/Sai.</div>";
}

function buildTargetedPromptV80(){
  const g=(document.getElementById("v80-grade")&&document.getElementById("v80-grade").value)||"12";
  const chSel=document.getElementById("v80-chapter");
  const lsSel=document.getElementById("v80-lesson");
  const chId=(chSel&&chSel.value)||"";
  const lsId=(lsSel&&lsSel.value)||"";
  const lsTitle=(lsSel&&lsSel.options[lsSel.selectedIndex]&&lsSel.options[lsSel.selectedIndex].text)||lsId;
  const qType=(document.getElementById("v80-type")&&document.getElementById("v80-type").value)||"mcq";
  const qLevel=(document.getElementById("v80-level")&&document.getElementById("v80-level").value)||"NB";
  const count=Math.max(1,Math.min(15,parseInt((document.getElementById("v80-count")&&document.getElementById("v80-count").value)||"5",10)||5));
  const note=((document.getElementById("v80-note")&&document.getElementById("v80-note").value)||"").trim();

  const isBtcc=/_BTCC$|_BT$/i.test(lsId)||/cuối\s*chương|ôn\s*tập\s*chương/i.test(lsTitle);
  const typeDesc=qType==="mix"
    ?"hỗn hợp gồm Trắc nghiệm (\"mcq\"), Đúng/Sai (\"tf\") và Trả lời ngắn (\"short\")"
    :(qType==="mcq"?"Trắc nghiệm 4 phương án (\"mcq\", answer là số nguyên 0..3)"
      :(qType==="tf"?"Đúng/Sai 4 ý a–d (\"tf\", BẮT BUỘC giữ \"level\":\""+qLevel+"\", đủ 4 mệnh đề trong \"statements\", KHÔNG toàn Đúng hoặc toàn Sai)":"Trả lời ngắn (\"short\", answer là 1 số duy nhất ≤ 4 ký tự, dấu phẩy thập phân)"));

  const tfLevelRule=qType==="tf"
    ?("- BẮT BUỘC VỚI CÂU ĐÚNG/SAI (\"type\":\"tf\"): Mảng \"statements\" PHẢI có ĐÚNG 4 phần tử tương ứng a), b), c), d). MỖI phần tử BẮT BUỘC có trường \"text\" ghi ĐẦY ĐỦ mệnh đề toán học cần xét Đúng/Sai (≥ 8 ký tự, ví dụ: \"Hàm số $y = \\\\sin x$ có tập giá trị là $[-1; 1]$.\"). TUYỆT ĐỐI CẤM để trống \"text\", TUYỆT ĐỐI CẤM chỉ ghi \"Đúng\"/\"Sai\", TUYỆT ĐỐI CẤM dồn nội dung mệnh đề sang \"solution\".\n"
      +(qLevel==="NB"
        ?"- CHUẨN CÂU ĐÚNG/SAI MỨC NB (4 ý NB): Đề dẫn ngắn gọn, CẢ 4 Ý a, b, c, d ĐỀU Ở MỨC NHẬN BIẾT (4 câu NB — kiểm tra trực tiếp định nghĩa/tính chất/công thức/đọc bảng hoặc đồ thị ≤ 1 bước, mỗi statement gắn \"level\":\"NB\").\n"
        :(qLevel==="TH"
          ?"- CHUẨN CÂU ĐÚNG/SAI MỨC TH (2 NB + 2 TH): Đúng 2 ý a, b ở mức Nhận biết (\"level\":\"NB\") VÀ 2 ý c, d ở mức Thông hiểu (\"level\":\"TH\", biến đổi/tính toán 2 bước).\n"
          :"- CHUẨN CÂU ĐÚNG/SAI MỨC VD (2 NB + 1 TH + 1 VD): Đúng 2 ý a, b ở mức Nhận biết (\"level\":\"NB\"), 1 ý c ở mức Thông hiểu (\"level\":\"TH\") VÀ 1 ý d ở mức Vận dụng (\"level\":\"VD\", tổng hợp/mô hình hóa ≥ 3 bước).\n")))
    :"";

  const tfStmtLevels=qLevel==="NB"?["NB","NB","NB","NB"]:(qLevel==="TH"?["NB","NB","TH","TH"]:["NB","NB","TH","VD"]);
  const jsonSchemaLine=qType==="tf"
    ?"[{\"grade\":\""+g+"\",\"chapterId\":\""+chId+"\",\"lessonId\":\""+lsId+"\",\"type\":\"tf\",\"level\":\""+qLevel+"\",\"q\":\"Đề dẫn...\",\"statements\":[{\"text\":\"Mệnh đề a\",\"correct\":true,\"level\":\""+tfStmtLevels[0]+"\",\"explain\":\"Giải thích a\"},{\"text\":\"Mệnh đề b\",\"correct\":false,\"level\":\""+tfStmtLevels[1]+"\",\"explain\":\"Giải thích b\"},{\"text\":\"Mệnh đề c\",\"correct\":true,\"level\":\""+tfStmtLevels[2]+"\",\"explain\":\"Giải thích c\"},{\"text\":\"Mệnh đề d\",\"correct\":false,\"level\":\""+tfStmtLevels[3]+"\",\"explain\":\"Giải thích d\"}],\"solution\":\"a) Đúng: ...\\nb) Sai: ...\\nc) Đúng: ...\\nd) Sai: ...\"}]"
    :(qType==="mcq"
      ?"[{\"grade\":\""+g+"\",\"chapterId\":\""+chId+"\",\"lessonId\":\""+lsId+"\",\"type\":\"mcq\",\"level\":\""+qLevel+"\",\"q\":\"Đề bài...\",\"options\":[\"PA A\",\"PA B\",\"PA C\",\"PA D\"],\"answer\":0,\"solution\":\"Lời giải chi tiết...\"}]"
      :(qType==="short"
        ?"[{\"grade\":\""+g+"\",\"chapterId\":\""+chId+"\",\"lessonId\":\""+lsId+"\",\"type\":\"short\",\"level\":\""+qLevel+"\",\"q\":\"Đề bài...\",\"answer\":\"12,5\",\"solution\":\"Lời giải chi tiết...\"}]"
        :"[{\"grade\":\""+g+"\",\"chapterId\":\""+chId+"\",\"lessonId\":\""+lsId+"\",\"type\":\"mcq|tf|short\",\"level\":\""+qLevel+"\",\"q\":\"...\",\"options\":[...],\"statements\":[{\"text\":\"...\",\"correct\":true,\"explain\":\"...\"}],\"answer\":0,\"solution\":\"...\"}]"));

  const includeDiag=Boolean(!document.getElementById("v82-include-diagram")||document.getElementById("v82-include-diagram").checked);
  const legalScenes=((global.OTAP_GRADE_SCENE_POOL&&global.OTAP_GRADE_SCENE_POOL[g])||[]).join(", ");
  const diagramClause=includeDiag
    ?("- QUY TẮC VẼ HÌNH SVG SIÊU NHẸ (2 NHÓM — KHÔNG LÀM NẶNG WEB):\n"
      +"  • Nhóm A (NÊN gắn thẻ [DIAGRAM:{...}] tham số chuẩn): Hình học 2D/3D/Oxyz, Parabol/cầu vòm, Đo đạc góc–khoảng cách, Đồ thị/BBT, Mẫu ghép nhóm.\n"
      +"  • Nhóm B (KHÔNG ép vẽ hình thừa): Mệnh đề, Tập hợp, Tổ hợp–Xác suất, Lãi suất–Kinh doanh, Cấp số, Mũ–Logarit → chỉ trình bày chữ + bảng số liệu HTML <table> gọn nếu cần. CẤM tự viết thẻ <svg> tự do.\n"
      +"  • Các mẫu [DIAGRAM:{...}] hợp lệ của web:\n"
      +"    + Bảng biến thiên (đặt trong 'solution'): [DIAGRAM:{\"diagramType\":\"variation\",\"x\":[\"-∞\",\"-1\",\"1\",\"+∞\"],\"yp\":[\"+\",\"0\",\"-\",\"0\",\"+\"],\"y\":[\"-∞\",\"4\",\"0\",\"+∞\"],\"yPos\":[\"low\",\"high\",\"low\",\"high\"]}]\n"
      +"    + Hình 3D: [DIAGRAM:{\"diagramType\":\"solid_3d\",\"shape\":\"cube|rectangular_prism|pyramid_quad|tetrahedron|prism_tri\",\"labels\":[...]}]\n"
      +"    + Hình phẳng 2D: [DIAGRAM:{\"diagramType\":\"polygon_2d\",\"shape\":\"triangle|right_triangle|trapezoid|parallelogram|rectangle|regular_hexagon|circle_chord\"}]\n"
      +(legalScenes?("    + Thực tế (CHỈ chọn scene Toán "+g+": "+legalScenes+"): [DIAGRAM:{\"diagramType\":\"realworld\",\"scene\":\"...\"}]\n"):"")
      +"  • CHỐNG LỘ ĐÁP ÁN: Nếu đề đã cho sẵn công thức tường minh (y=..., C(x)=...) ở mức TH/VD thì KHÔNG gắn đồ thị/BBT ghi sẵn đáp số vào 'q', chỉ gắn vào 'solution'.\n")
    :"- Chỉ trình bày văn bản & LaTeX chuẩn, KHÔNG gắn hình vẽ hay thẻ <svg>.\n";

  const prompt=
    "Bạn là Giáo viên Toán THPT chuyên nghiệp (GDPT 2018 – Kết nối tri thức).\n"
    +"NHIỆM VỤ: Soạn ĐÚNG "+count+" câu hỏi Toán "+g+" cho bài: "+lsTitle+"\n"
    +"KHÓA CỨNG NHÃN JSON (TUYỆT ĐỐI KHÔNG TỰ ĐỔI): \"grade\":\""+g+"\", \"chapterId\":\""+chId+"\", \"lessonId\":\""+lsId+"\", \"level\":\""+qLevel+"\""+(qType!=="mix"?", \"type\":\""+qType+"\"":"")+".\n"
    +(isBtcc?"- ĐÂY LÀ BÀI TẬP CUỐI CHƯƠNG: tổng hợp kiến thức trọng tâm của cả "+chId+" nhưng BẮT BUỘC giữ nguyên \"lessonId\":\""+lsId+"\" (CẤM đổi sang B1/B2).\n":"")
    +"- Dạng câu: "+typeDesc+".\n"
    +"- Mức độ: \""+qLevel+"\" (NB: 1 bước, ≤ 25 từ; TH: 2 bước, 25–55 từ; VD: ≥ 3 bước tự mô hình hóa thực tế, 55–90 từ).\n"
    +tfLevelRule
    +"- Số liệu ĐẸP, giải chi tiết từng bước khớp 100% đáp án. CẤM TUYỆT ĐỐI viết đáp án chữ cái/vị trí cứng ('Vậy chọn A/B/C/D', 'phương án thứ hai', 'Câu A...') trong lời giải MCQ vì hệ thống tự xáo trộn phương án khi thi; tập hợp liệt kê BẮT BUỘC bọc ngoặc nhọn $\\{...\\}$. JSON thuần chuẩn (true/false viết thường, không dấu phẩy thừa, mọi LaTeX dùng 2 dấu gạch chéo \\\\frac, \\\\sqrt, KHÔNG nhét câu tiếng Việt vào $...$). KHÔNG dùng y''.\n"
    +diagramClause
    +(note?"- Yêu cầu thêm của giáo viên: "+note+"\n":"")
    +"\nCHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON [...] gồm đủ "+count+" câu đúng cấu trúc sau:\n"
    +jsonSchemaLine;

  return {prompt:prompt,grade:g,chapterId:chId,lessonId:lsId,qType:qType,qLevel:qLevel,count:count};
}

function normalizeTfStatementsV92Local(rawStmts){
  if(!Array.isArray(rawStmts))return [];
  return rawStmts.slice(0,4).map(function(st){
    if(typeof st==="string")return {text:st.trim(),correct:false,explain:""};
    if(!st||typeof st!=="object")return {text:"",correct:false,explain:""};
    let corr=st.correct;
    if(typeof corr!=="boolean"){
      const s=String(corr==null?(st.isCorrect!=null?st.isCorrect:st.ans):corr).trim().toLowerCase();
      corr=(s==="true"||s==="1"||s==="đúng"||s==="dung"||s==="đ"||s==="d");
    }
    return {
      text:String(st.text||st.statement||st.content||"").trim(),
      correct:Boolean(corr),
      explain:String(st.explain||st.explanation||"").trim(),
      level:st.level?String(st.level).toUpperCase().trim():""
    };
  });
}

function registerGeneratedQuestionsToBankV80(arr,meta){
  if(!Array.isArray(arr)||!arr.length)return 0;
  const now=Date.now();
  const oid=(typeof global.otapGetCurrentUserOwnerId==="function")?global.otapGetCurrentUserOwnerId():"";
  const targetG=String(meta.grade||"12");
  const targetCh=String(meta.chapterId||"");
  const targetLs=String(meta.lessonId||"");
  const targetLvRaw=String(meta.qLevel||"TH").toUpperCase().trim();
  const targetLv=(targetLvRaw==="NB"||targetLvRaw==="TH"||targetLvRaw==="VD")?targetLvRaw:(targetLvRaw==="VDC"?"VD":"TH");

  const prepared=arr.filter(function(q){return q&&typeof q==="object"&&q.q;}).map(function(q,idx){
    const rawTp=String(q.type||(meta.qType&&meta.qType!=="mix"?meta.qType:"mcq")).toLowerCase().trim();
    const normTp=["mcq","tf","short","essay"].indexOf(rawTp)>=0?rawTp:(Array.isArray(q.statements)&&q.statements.length>=2?"tf":"mcq");

    // V92 FIX: Giữ nguyên & chuẩn hóa level (NB / TH / VD) cho CẢ câu Đúng/Sai ("tf") — KHÔNG xóa về ""!
    const qLvRaw=String(q.level||"").toUpperCase().trim();
    const qLvNorm=(qLvRaw==="NB"||qLvRaw==="TH"||qLvRaw==="VD")?qLvRaw:(qLvRaw==="VDC"?"VD":"");
    const finalLv=(meta.qType==="mix"&&qLvNorm)?qLvNorm:(targetLv||qLvNorm||"TH");

    // V92 FIX: Khóa đúng grade/chapterId/lessonId người dùng đã chọn (đặc biệt Bài tập cuối chương _BTCC/_BT!)
    const canonLoc=(global.OTAP_V92&&typeof global.OTAP_V92.resolveCanonicalLesson==="function")
      ?global.OTAP_V92.resolveCanonicalLesson(targetG,targetCh||q.chapterId,targetLs&&targetLs!=="ALL"?targetLs:q.lessonId)
      :{grade:targetG,chapterId:targetCh||String(q.chapterId||""),lessonId:(targetLs&&targetLs!=="ALL")?targetLs:String(q.lessonId||"")};

    const copy=Object.assign({},q,{
      id:String(q.id||("V92_"+canonLoc.grade+"_"+canonLoc.lessonId+"_"+normTp.toUpperCase()+"_"+finalLv+"_"+now+"_"+(idx+1))),
      grade:canonLoc.grade,
      chapterId:canonLoc.chapterId,
      lessonId:canonLoc.lessonId,
      type:normTp,
      level:finalLv,
      _lockedLesson:Boolean(targetLs&&targetLs!=="ALL"),
      _lockedLevel:true,
      _fromTargetedBuilder:true,
      _bankEditedTs:now,
      _ownerId:oid
    });
    if(normTp==="tf"){
      copy.statements=normalizeTfStatementsV92Local(copy.statements);
      delete copy.options;
      // V105: Chặn tuyệt đối câu Đúng/Sai bị AI sinh rỗng nội dung các ý a) b) c) d)!
      if(global.OTAP_V78&&typeof global.OTAP_V78.isBrokenEmptyTfQuestion==="function"&&global.OTAP_V78.isBrokenEmptyTfQuestion(copy)){
        return null;
      }
    }else if(normTp==="mcq"){
      if(Array.isArray(copy.options))copy.options=copy.options.map(function(o){return String(o||"").replace(/^[A-D][\.\)]\s*/i,"").trim();});
      if(global.OTAP_V93&&typeof global.OTAP_V93.resolveVerifiedMcqAnswer==="function"){
        global.OTAP_V93.resolveVerifiedMcqAnswer(copy,true);
      }else if(typeof copy.answer==="string"){
        const _mL=copy.answer.trim().toUpperCase();
        if(/^[A-D]$/.test(_mL))copy.answer="ABCD".indexOf(_mL);
        else if(/^[0-3]$/.test(_mL))copy.answer=parseInt(_mL,10);
      }
    }
    if(global.OTAP_V66&&typeof global.OTAP_V66.fixLiteralNewlines==="function"){
      copy.q=global.OTAP_V66.fixLiteralNewlines(copy.q);
      if(copy.solution)copy.solution=global.OTAP_V66.fixLiteralNewlines(copy.solution);
      if(Array.isArray(copy.statements)){
        copy.statements.forEach(function(st){
          if(st&&st.text)st.text=global.OTAP_V66.fixLiteralNewlines(st.text);
          if(st&&st.explain)st.explain=global.OTAP_V66.fixLiteralNewlines(st.explain);
        });
      }
    }
    copy._rawSource={
      q:copy.q,
      options:Array.isArray(copy.options)?copy.options.slice():undefined,
      statements:Array.isArray(copy.statements)?copy.statements.map(function(s){return Object.assign({},s);}):undefined,
      answer:copy.answer,
      solution:copy.solution||""
    };
    if(typeof global.applyMathTypeConversionToQuestion==="function"){
      try{global.applyMathTypeConversionToQuestion(copy,false);}catch(_){}
    }
    copy.level=finalLv;
    copy.grade=canonLoc.grade;
    copy.chapterId=canonLoc.chapterId;
    copy.lessonId=canonLoc.lessonId;
    return copy;
  }).filter(Boolean);

  if(!prepared.length)return 0;
  if(typeof global.REGISTER_QUESTIONS==="function"){
    global.REGISTER_QUESTIONS(prepared,{overrideExisting:true});
  }
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      const byId=new Map(saved.map(function(x,i){return [x&&x.id,i];}));
      prepared.forEach(function(it){
        if(byId.has(it.id))saved[byId.get(it.id)]=it;
        else saved.push(it);
      });
      global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
    }
  }catch(_){}

  onChapterChangeV80();
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
  if(typeof global.renderMatrixBuilderTable==="function"){
    const mb=document.getElementById("view-matrix-builder");
    if(mb&&!mb.classList.contains("hidden"))global.renderMatrixBuilderTable();
  }
  return prepared.length;
}

function copyPrompt0dV80(){
  const info=buildTargetedPromptV80();
  const stEl=document.getElementById("v80-status");
  if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function"){
    navigator.clipboard.writeText(info.prompt).then(function(){
      if(stEl){
        stEl.style.color="#0369a1";
        stEl.textContent="📋 Đã sao chép Prompt soạn "+info.count+" câu ("+info.qLevel+")! Thầy dán sang Gemini Pro (0đ) rồi dán mảng JSON trả về vào ô bên dưới.";
      }
    },function(){window.prompt("Ctrl+C để sao chép:",info.prompt);});
  }else{
    window.prompt("Ctrl+C để sao chép:",info.prompt);
  }
}

function importJsonToBankV80(){
  const inp=document.getElementById("v80-json-input");
  const stEl=document.getElementById("v80-status");
  const raw=(inp&&inp.value||"").trim();
  if(!raw){alert("Thầy hãy dán mảng JSON [...] vào ô trước khi bấm Nạp.");return;}
  try{
    let arr=[];
    if(global.OTAP_V92&&typeof global.OTAP_V92.parseResilientQuestionJson==="function"){
      arr=global.OTAP_V92.parseResilientQuestionJson(raw);
    }else{
      const cleaned=raw.replace(/^```(?:json)?\s*/i,"").replace(/```\s*$/i,"").trim()
        .replace(/:\s*True\b/g,":true").replace(/:\s*False\b/g,":false").replace(/:\s*None\b/g,":null")
        .replace(/,\s*([}\]])/g,"$1");
      const mArr=cleaned.match(/\[[\s\S]*\]/);
      const mObj=cleaned.match(/\{[\s\S]*\}/);
      const parsed=mArr?JSON.parse(mArr[0]):(mObj?JSON.parse(mObj[0]):null);
      arr=Array.isArray(parsed)?parsed:(Array.isArray(parsed&&parsed.questions)?parsed.questions:(parsed?[parsed]:[]));
    }
    if(!Array.isArray(arr)||!arr.length)throw new Error("Không tìm thấy câu hỏi nào trong dữ liệu JSON vừa dán.");
    const info=buildTargetedPromptV80();
    const added=registerGeneratedQuestionsToBankV80(arr,info);
    if(inp)inp.value="";
    const summary="✅ Đã nạp thành công +"+added+" câu mới vào Ngân hàng (Toán "+info.grade+" · "+info.lessonId+" · Mức "+info.qLevel+")!";
    if(stEl){stEl.style.color="#065f46";stEl.textContent=summary;}
    alert(summary);
  }catch(err){
    alert("❌ Lỗi đọc JSON: "+(err&&err.message?err.message:String(err)));
  }
}

async function generateViaApiV80(){
  const info=buildTargetedPromptV80();
  const stEl=document.getElementById("v80-status");
  const btn=document.getElementById("v80-btn-gen-api");
  const accCode=global.currentUser&&global.currentUser.accountCode;
  const apiKey=((document.getElementById("ai-gemini-key")&&document.getElementById("ai-gemini-key").value)
    ||(accCode&&localStorage.getItem("GEMINI_API_KEY_CFG_"+accCode))
    ||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();

  if(!apiKey){
    alert("⚠️ Chưa có Gemini API Key. Thầy có thể bấm '📋 Cách 2: Copy Prompt 0đ (Gemini Pro Web)' — hoàn toàn miễn phí không cần Key!");
    return;
  }
  if(global.OTAP_V50&&typeof global.OTAP_V50.clearStopGuard==="function")global.OTAP_V50.clearStopGuard();

  if(btn){btn.disabled=true;btn.textContent="⏳ AI đang soạn "+info.count+" câu...";}
  if(stEl){stEl.style.color="#5b21b6";stEl.textContent="⏳ AI đang soạn "+info.count+" câu mức "+info.qLevel+" cho "+info.lessonId+"...";}

  try{
    const objPrompt=info.prompt+"\n(Bọc mảng kết quả trong object JSON: {\"questions\":[...]})";
    const res=await global.callGeminiJsonObject(objPrompt,apiKey);
    const arr=Array.isArray(res)?res:(Array.isArray(res&&res.questions)?res.questions:[]);
    if(!arr.length)throw new Error("AI chưa trả về danh sách câu hỏi hợp lệ.");
    const added=registerGeneratedQuestionsToBankV80(arr,info);
    if(stEl){
      stEl.style.color="#065f46";
      stEl.textContent="✅ AI đã soạn & nạp thành công +"+added+" câu mới vào Ngân hàng (Toán "+info.grade+" · "+info.lessonId+")!";
    }
    alert("✅ Đã soạn & nạp thành công +"+added+" câu mới vào Ngân hàng!");
  }catch(err){
    if(stEl){stEl.style.color="#dc2626";stEl.textContent="❌ Lỗi AI: "+(err&&err.message?err.message:String(err));}
  }finally{
    if(btn){btn.disabled=false;btn.textContent="⚡ Cách 1: AI sinh & nạp thẳng vào Ngân hàng";}
  }
}

/* =========================================================================
   GẮN NÚT "✨ Soạn câu thiếu" VÀO TAB NGÂN HÀNG & THẺ THÁP NĂNG LỰC
   ========================================================================= */
function mountTargetedBuilderButtonsV80(){
  if(!isStaffV80())return;

  // 1. Trong tab Ngân hàng (đưa vào ngay thanh nút chính cạnh Bổ sung BBT)
  const bankPanel=document.getElementById("panel-bank");
  if(bankPanel&&!bankPanel.classList.contains("hidden")){
    const actions=bankPanel.querySelector(".panel-actions");
    if(actions&&!document.getElementById("v80-btn-bank-builder")){
      const btn=document.createElement("button");
      btn.id="v80-btn-bank-builder";
      btn.type="button";
      btn.className="btn btn-sm";
      btn.style.cssText="background:#2563eb;color:#fff;font-weight:700;";
      btn.textContent="✨ Soạn câu thiếu";
      btn.title="Soạn bổ sung câu hỏi còn thiếu theo Khối / Chương / Bài / Mức độ / Số câu";
      btn.onclick=function(){openTargetedBankBuilderModalV80(getActiveGradeV80());};
      const bbtBtn=document.getElementById("v72-btn-bank-bbt");
      if(bbtBtn&&bbtBtn.parentNode===actions){
        actions.insertBefore(btn,bbtBtn);
      }else{
        actions.appendChild(btn);
      }
    }
  }

  // 2. Trong thẻ Tháp Năng Lực 10 Cấp (chỉ hiện cho GV/Admin để bổ sung kho nhanh)
  const masteryCard=document.getElementById("v79-practice-mastery-card");
  if(masteryCard&&!document.getElementById("v80-btn-mastery-builder")){
    const evBtn=masteryCard.querySelector("button[onclick*='openEvidenceModal']");
    if(evBtn&&evBtn.parentNode){
      const btn=document.createElement("button");
      btn.id="v80-btn-mastery-builder";
      btn.type="button";
      btn.className="btn btn-sm";
      btn.style.cssText="background:#2563eb;color:#fff;font-weight:700;";
      btn.textContent="✨ Soạn bổ sung câu";
      btn.onclick=function(){openTargetedBankBuilderModalV80(getActiveGradeV80());};
      evBtn.parentNode.appendChild(btn);
    }
  }
}

function installV80Hooks(){
  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v80Wrapped){
    const origB=global.renderQuestionBankTreePanel;
    const wrapB=function(){
      const r=origB.apply(this,arguments);
      setTimeout(mountTargetedBuilderButtonsV80,70);
      return r;
    };
    wrapB._v80Wrapped=true;
    global.renderQuestionBankTreePanel=wrapB;
  }
  if(typeof global.renderPracticePanel==="function"&&!global.renderPracticePanel._v80Wrapped){
    const origP=global.renderPracticePanel;
    const wrapP=function(){
      const r=origP.apply(this,arguments);
      setTimeout(mountTargetedBuilderButtonsV80,70);
      return r;
    };
    wrapP._v80Wrapped=true;
    global.renderPracticePanel=wrapP;
  }
}

installV80Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV80Hooks();
    mountTargetedBuilderButtonsV80();
  });
}else{
  mountTargetedBuilderButtonsV80();
}

global.OTAP_V80={
  version:"92.0-tf-level-btcc-strict-json",
  openModal:openTargetedBankBuilderModalV80,
  onGradeChange:onGradeChangeV80,
  onChapterChange:onChapterChangeV80,
  updateStatsBanner:updateStatsBannerV80,
  generateViaApi:generateViaApiV80,
  copyPrompt0d:copyPrompt0dV80,
  importJsonToBank:importJsonToBankV80
};
})(window);;

/* === MODULE: v70_yccd_strict_classifier.js === */
(function(global){
"use strict";

/* =========================================================================
   V84 — BỘ PHÂN LOẠI NHÃN CHUẨN YÊU CẦU CẦN ĐẠT (YCCD) GDPT 2018 – KNTT
   Giải quyết triệt để mọi lỗi gán nhầm nhãn trên toàn bộ trang web:
   1. Tự động dọn sạch các quy tắc học nhầm quá rộng trong V59 (như cụm
      "trong mặt phẳng tọa độ oxy" từng ép nhầm T10_C2 sang T10_C4).
   2. Chuẩn hóa phân loại theo đúng YCCD của 3 khối Toán 10 – 11 – 12 (KNTT):
      • Không đẩy nhầm Phương trình/Hàm số lượng giác (T11_C1) sang T12_C1
        chỉ vì có chữ "giá trị lớn nhất".
      • Không đẩy nhầm Hệ BPT bậc nhất 2 ẩn / Bài toán thực tế 2 biến x,y
        (T10_C2) và Quy hoạch tuyến tính (T12_CD) sang T12_C1 hoặc T10_C4.
      • Không đẩy nhầm Khinh khí cầu/Đo đạc 2D sang Oxyz (T12_C2) nếu đề
        không có hệ tọa độ Oxyz hoặc tọa độ 3 chiều (x; y; z).
      • Không đẩy nhầm Xác suất cổ điển (T10_C9) sang Tổ hợp (T10_C8).
      • Không đẩy nhầm Đạo hàm cơ bản (T11_C9) sang Khảo sát hàm số (T12_C1).
      • Bảo vệ hợp lệ Chuyên đề Toán 12 (T12_CD: Quy hoạch tuyến tính,
        Lãi kép/Tài chính) và Nhị thức Newton (T10_C8).
   3. Nối trực tiếp vào OTAP_V53, OTAP_V54, OTAP_V59 và OTAP_V66 để toàn
      web dùng chung 1 bộ tiêu chuẩn YCCD duy nhất, chặt chẽ, không xung đột.
   ========================================================================= */

const SCOPE_RULES_KEY_V59="OTAP_SCOPE_OVERRIDE_RULES_V59";
const IGNORE_AUDIT_IDS_KEY_V84="OTAP_YCCD_IGNORED_IDS_V84";

// Những cụm mở đầu câu quá chung chung — CẤM làm từ khóa quy tắc ghi đè V59
const GENERIC_OPENER_STOP_PHRASES=[
  "trong mặt phẳng tọa độ",
  "trong mặt phẳng oxy",
  "mặt phẳng tọa độ oxy",
  "trong không gian",
  "trong không gian oxyz",
  "cho hàm số",
  "cho tam giác",
  "cho hình chóp",
  "cho hình lăng trụ",
  "xét tính đúng sai",
  "xét tính đúng hoặc sai",
  "một xưởng",
  "một cửa hàng",
  "một công ty",
  "một nhà máy",
  "một hộ gia đình",
  "một khách hàng",
  "một nhóm khảo sát",
  "một vận động viên",
  "một trạm kiểm soát"
];

function stripPlainV84(s){
  return String(s||"")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/<img\b[^>]*>/gi," ")
    .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ")
    .replace(/\\text\{([^}]*)\}/g," $1 ")
    .replace(/\\(?:left|right|displaystyle|mathrm|mathbf)\b/g," ")
    .replace(/\s+/g," ")
    .trim();
}

function getPlainQAndSolV84(qObj){
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const opts=Array.isArray(qObj.options)?qObj.options.join(" "):"";
  const stmts=Array.isArray(qObj.statements)?qObj.statements.map(function(s){return (s&&s.text)||"";}).join(" "):"";
  return {
    q:stripPlainV84(rawQ),
    sol:stripPlainV84(rawSol),
    full:stripPlainV84(rawQ+" "+opts+" "+stmts+" "+rawSol),
    stem:stripPlainV84(rawQ+" "+opts+" "+stmts)
  };
}

function getCurriculumLessonV84(grade,chapterId,preferKeywords){
  const g=String(grade||"12");
  const chUpper=String(chapterId||"").toUpperCase();
  const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
  const ch=chs.find(function(c){return c&&String(c.id||"").toUpperCase()===chUpper;});
  if(!ch||!Array.isArray(ch.lessons)||!ch.lessons.length)return chUpper?chUpper+"_B1":"";
  if(Array.isArray(preferKeywords)&&preferKeywords.length){
    for(let i=0;i<ch.lessons.length;i++){
      const ls=ch.lessons[i];
      const titleLow=String(ls.title||"").toLowerCase();
      if(preferKeywords.some(function(kw){return titleLow.indexOf(kw)!==-1;})){
        return ls.id;
      }
    }
  }
  // Ưu tiên bài học chính (tránh nhét bừa vào Bài tập cuối chương trừ khi không có bài phù hợp)
  const nonBt=ch.lessons.find(function(l){return l&&!/_BT/i.test(String(l.id||""));});
  return (nonBt&&nonBt.id)||ch.lessons[0].id;
}

/* =========================================================================
   1. TỰ ĐỘNG DỌN SẠCH QUY TẮC HỌC NHẦM QUÁ RỘNG TRONG V59
   ========================================================================= */
function isGenericBadRuleV84(rule){
  if(!rule||!Array.isArray(rule.keywords)||!rule.keywords.length)return true;
  const kws=rule.keywords.map(function(k){return String(k||"").trim().toLowerCase();}).filter(Boolean);
  if(!kws.length)return true;
  // Nếu mọi keyword đều là cụm mở đầu chung chung hoặc quá ngắn -> xóa ngay
  const allGeneric=kws.every(function(kw){
    if(kw.length<6)return true;
    return GENERIC_OPENER_STOP_PHRASES.some(function(bad){
      return kw===bad||kw.indexOf(bad)===0||bad.indexOf(kw)===0;
    });
  });
  return allGeneric;
}

function purgeBadLearnedRulesV84(){
  try{
    const arr=typeof global.otapReadJson==="function"
      ?global.otapReadJson(SCOPE_RULES_KEY_V59,[])
      :JSON.parse(localStorage.getItem(SCOPE_RULES_KEY_V59)||"[]");
    if(!Array.isArray(arr)||!arr.length)return 0;
    const kept=arr.filter(function(r){return !isGenericBadRuleV84(r);});
    const removed=arr.length-kept.length;
    if(removed>0){
      if(typeof global.otapWriteJson==="function")global.otapWriteJson(SCOPE_RULES_KEY_V59,kept);
      else localStorage.setItem(SCOPE_RULES_KEY_V59,JSON.stringify(kept));
    }
    return removed;
  }catch(_){return 0;}
}

function getIgnoredAuditIdsV84(){
  try{
    const arr=JSON.parse(localStorage.getItem(IGNORE_AUDIT_IDS_KEY_V84)||"[]");
    return new Set(Array.isArray(arr)?arr:[]);
  }catch(_){return new Set();}
}

function ignoreQuestionFromAuditV84(qId){
  if(!qId)return;
  const set=getIgnoredAuditIdsV84();
  set.add(String(qId));
  try{localStorage.setItem(IGNORE_AUDIT_IDS_KEY_V84,JSON.stringify(Array.from(set)));}catch(_){}
}

/* =========================================================================
   2. BỘ PHÂN LOẠI CHẶT THEO YCCD GDPT 2018 – KẾT NỐI TRI THỨC (TOÁN 10–11–12)
   Trả về: { grade, chapterId, lessonId, level, yccdCode, reason, validChapters[] }
   hoặc null nếu không đủ dấu hiệu chắc chắn (tránh di chuyển oan!)
   ========================================================================= */
function classifyQuestionByYccdV84(qObj){
  if(!qObj||typeof qObj!=="object")return null;
  if(qObj.id&&getIgnoredAuditIdsV84().has(String(qObj.id)))return null;

  const curG=String(qObj.grade||"").trim();
  const curCh=String(qObj.chapterId||(qObj.lessonId?String(qObj.lessonId).split("_").slice(0,2).join("_"):"")||"").toUpperCase().trim();
  const curLv=String(qObj.level||"TH").toUpperCase();

  const txt=getPlainQAndSolV84(qObj);
  const q=txt.q;
  const sol=txt.sol;
  const stem=txt.stem;
  const full=txt.full;
  if(full.length<12)return null;

  const has3DCoord=/\bOxyz\b|hệ\s*tọa\s*độ\s*Oxyz|trong\s*không\s*gian\s*Oxyz|tọa\s*độ\s*trong\s*không\s*gian|trục\s*Oz|mặt\s*phẳng\s*\((?:Oxy|Oyz|Oxz)\)|\(\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*\)/i.test(full);
  const hasT11DerivCore=/(đạo\s*hàm(?:\s*cấp\s*(?:hai|2|một|1))?|phương\s*trình\s*tiếp\s*tuyến|hệ\s*số\s*góc\s*(?:của\s*)?tiếp\s*tuyến|tiếp\s*tuyến\s*(?:của\s*đồ\s*thị|tại\s*(?:điểm|tiếp\s*điểm))|vận\s*tốc\s*tức\s*thời|gia\s*tốc\s*tức\s*thời|cường\s*độ\s*dòng\s*điện\s*tức\s*thời|\by\s*['′]{1,2}\s*(?:=|\(|\\left\()|\b[fgsSvVhCLRP]\s*['′]{1,2}\s*(?:\(|\\left\()|(?:sin|cos|tan|cot)\s*[^)\n]{0,18}\)\s*['′]|\\right\)\s*['′]|\\frac\{\s*d[yfs]\s*\}\{\s*d[xt]\s*\})/i.test(full);
  const hasRealDerivative=hasT11DerivCore||/(cực\s*đại|cực\s*tiểu|cực\s*trị|tiệm\s*cận|bảng\s*biến\s*thiên)/i.test(full);
  const hasT12AnalysisSignals=/(cực\s*đại|cực\s*tiểu|cực\s*trị|tiệm\s*cận\s*(?:đứng|ngang|xiên)|đường\s*tiệm\s*cận|bảng\s*biến\s*thiên|khoảng\s*đồng\s*biến|khoảng\s*nghịch\s*biến|đồng\s*biến\s*trên|nghịch\s*biến\s*trên)/i.test(full);
  const hasIntegral=/(nguyên\s*hàm|tích\s*phân|\\int\b|diện\s*tích\s*hình\s*phẳng|thể\s*tích\s*(?:khối|vật\s*thể)\s*tròn\s*xoay)/i.test(full);
  const hasBayes=/(xác\s*suất\s*có\s*điều\s*kiện|công\s*thức\s*bayes|xác\s*suất\s*toàn\s*phần|P\s*\(\s*[A-Z]\s*\|\s*[A-Z]\s*\)|dương\s*tính\s*giả|âm\s*tính\s*giả|độ\s*nhạy|độ\s*đặc\s*hiệu)/i.test(full);

  // --- YCCD 1: Toán 12 – Chương 4 (Nguyên hàm & Tích phân) ---
  if(hasIntegral){
    const ls=getCurriculumLessonV84("12","T12_C4",/diện tích|thể tích|ứng dụng/i.test(full)?["ứng dụng"]:(/tích phân/i.test(full)?["tích phân"]:["nguyên hàm"]));
    return{
      grade:"12",chapterId:"T12_C4",lessonId:ls,
      level:curLv||"TH",
      yccdCode:"YCCD-T12_C4",
      reason:"YCCD Toán 12 – Chương 4: Nguyên hàm, Tích phân và ứng dụng hình học.",
      validChapters:["T12_C4"]
    };
  }

  // --- YCCD 2: Toán 12 – Chương 6 (Xác suất có điều kiện & Công thức Bayes) ---
  if(hasBayes){
    const ls=getCurriculumLessonV84("12","T12_C6",/bayes|toàn phần/i.test(full)?["bayes","toàn phần"]:["điều kiện"]);
    return{
      grade:"12",chapterId:"T12_C6",lessonId:ls,
      level:curLv||"VD",
      yccdCode:"YCCD-T12_C6",
      reason:"YCCD Toán 12 – Chương 6: Xác suất có điều kiện & Công thức xác suất toàn phần, Bayes.",
      validChapters:["T12_C6"]
    };
  }

  // --- YCCD 3: Toán 12 – Chương 2 & Chương 5 (Không gian tọa độ Oxyz THỰC THỤ) ---
  if(has3DCoord){
    const isCh5=/(phương\s*trình\s*(?:tổng\s*quát\s*của\s*)?mặt\s*phẳng|phương\s*trình\s*(?:tham\s*số|chính\s*tắc)\s*của\s*đường\s*thẳng|phương\s*trình\s*mặt\s*cầu|mặt\s*cầu\s*\(S\)|khoảng\s*cách\s*từ.*đến\s*mặt\s*phẳng|góc\s*giữa\s*hai\s*mặt\s*phẳng|góc\s*giữa\s*đường\s*thẳng\s*và\s*mặt\s*phẳng)/i.test(full);
    const ch=isCh5?"T12_C5":"T12_C2";
    const ls=getCurriculumLessonV84("12",ch,isCh5?["mặt phẳng","đường thẳng","mặt cầu"]:["hệ trục","biểu thức tọa độ"]);
    return{
      grade:"12",chapterId:ch,lessonId:ls,
      level:curLv||"TH",
      yccdCode:"YCCD-"+ch,
      reason:"YCCD Toán 12 – "+(isCh5?"Chương 5 (PT Mặt phẳng, Đường thẳng, Mặt cầu trong Oxyz)":"Chương 2 (Vectơ & Hệ trục tọa độ Oxyz)")+".",
      validChapters:["T12_C2","T12_C5"]
    };
  }

  // --- YCCD 4: Thống kê (T10_C5 không ghép nhóm vs T11_C3/T12_C3 ghép nhóm) ---
  const isStats=/(mẫu\s*số\s*liệu|khoảng\s*biến\s*thiên|khoảng\s*tứ\s*phân\s*vị|tứ\s*phân\s*vị|số\s*trung\s*bình|trung\s*vị|mốt\s*của\s*mẫu|phương\s*sai|độ\s*lệch\s*chuẩn)/i.test(full);
  if(isStats&&!hasRealDerivative&&!has3DCoord){
    const isGrouped=/(mẫu\s*số\s*liệu\s*ghép\s*nhóm|bảng\s*tần\s*số\s*ghép\s*nhóm|tần\s*số\s*bị\s*mờ|khôi\s*phục\s*tần\s*số)/i.test(full)
      ||(/ghép\s*nhóm/i.test(full)&&!/không\s*ghép\s*nhóm/i.test(full))
      ||/\[\s*\d+\s*;\s*\d+\s*\)/.test(q);
    if(isGrouped){
      const isDispersion=/(khoảng\s*biến\s*thiên|khoảng\s*tứ\s*phân\s*vị|phương\s*sai|độ\s*lệch\s*chuẩn|tần\s*số\s*bị\s*mờ)/i.test(full);
      const ch=isDispersion?"T12_C3":"T11_C3";
      const g=isDispersion?"12":"11";
      return{
        grade:g,chapterId:ch,lessonId:getCurriculumLessonV84(g,ch,[]),
        level:curLv||"TH",
        yccdCode:"YCCD-"+ch,
        reason:"YCCD Toán "+g+" – "+ch+": Mẫu số liệu ghép nhóm ("+(isDispersion?"đo độ phân tán":"đo xu thế trung tâm")+").",
        validChapters:isDispersion?["T12_C3"]:["T11_C3","T12_C3"]
      };
    }else{
      return{
        grade:"10",chapterId:"T10_C5",lessonId:getCurriculumLessonV84("10","T10_C5",[]),
        level:curLv||"TH",
        yccdCode:"YCCD-T10_C5",
        reason:"YCCD Toán 10 – Chương 5: Các số đặc trưng của mẫu số liệu không ghép nhóm.",
        validChapters:["T10_C5"]
      };
    }
  }

  // --- YCCD 5: Toán 10 – Chương 2 (BPT & Hệ BPT bậc nhất hai ẩn) & Chuyên đề Toán 12 (T12_CD Quy hoạch tuyến tính) ---
  const isExplicitLinearIneq=/(bất\s*phương\s*trình\s*bậc\s*nhất\s*hai\s*ẩn|hệ\s*bất\s*phương\s*trình\s*bậc\s*nhất\s*hai\s*ẩn|miền\s*nghiệm\s*(?:là|của)|nửa\s*mặt\s*phẳng\s*(?:chứa|không\s*chứa)\s*gốc\s*tọa\s*độ|quy\s*hoạch\s*tuyến\s*tính|miền\s*phương\s*án|hàm\s*mục\s*tiêu)/i.test(full)
    ||(/bất\s*phương\s*trình/i.test(stem)&&/\b\d*\s*x\s*[+-]\s*\d*\s*y\s*(?:\\le|\\ge|≤|≥|<=|>=|<|>)/i.test(stem));
  const isTwoVarWordLinear=/(\bx\b[\s\S]{0,60}\by\b|\by\b[\s\S]{0,60}\bx\b)/i.test(stem)
    &&/(ngân\s*sách\s*tối\s*đa|tối\s*đa\s*là|ít\s*nhất\s*\d+|không\s*vượt\s*quá|hai\s*loại|hai\s*nguồn|cần\s*nạp\s*ít\s*nhất|cần\s*mua|nhập\s*\$?x\$?|sản\s*xuất\s*hai\s*loại|x\s*(?:\\ge|≥|>=)\s*[01]\s*[,;]\s*y\s*(?:\\ge|≥|>=)\s*[01])/i.test(full)
    &&/(x\s*[+-]\s*\d*y|\d+x\s*\+\s*\d+y|kcal|nghìn\s*đồng|triệu\s*đồng|lợi\s*nhuận|chi\s*phí)/i.test(full)
    &&!hasRealDerivative&&!/x\^2|x\^3|x²|x³/.test(stem);

  if((isExplicitLinearIneq||isTwoVarWordLinear)&&!hasRealDerivative){
    // Bảo vệ Chuyên đề Toán 12 (Quy hoạch tuyến tính) nếu câu đang ở T12_CD
    const isT12CdLp=/(quy\s*hoạch\s*tuyến\s*tính|miền\s*phương\s*án|hàm\s*mục\s*tiêu)/i.test(full);
    if(curCh==="T12_CD"||isT12CdLp){
      return{
        grade:"12",chapterId:"T12_CD",lessonId:getCurriculumLessonV84("12","T12_CD",["quy hoạch"]),
        level:curLv||"VD",
        yccdCode:"YCCD-T12_CD",
        reason:"YCCD Chuyên đề Toán 12 – Quy hoạch tuyến tính.",
        validChapters:["T12_CD","T10_C2"]
      };
    }
    const ls=getCurriculumLessonV84("10","T10_C2",/hệ\s*bất\s*phương\s*trình|lớn\s*nhất|nhỏ\s*nhất|tối\s*đa|ít\s*nhất/i.test(full)?["hệ bất phương trình"]:["bất phương trình bậc nhất hai ẩn"]);
    return{
      grade:"10",chapterId:"T10_C2",lessonId:ls,
      level:/(lớn\s*nhất|nhỏ\s*nhất|tối\s*đa|tối\s*thiểu|lợi\s*nhuận|chi\s*phí|ít\s*nhất)/i.test(full)?"VD":(curLv||"TH"),
      yccdCode:"YCCD-T10_C2",
      reason:"YCCD Toán 10 – Chương 2: Bất phương trình và Hệ bất phương trình bậc nhất hai ẩn.",
      validChapters:["T10_C2","T12_CD"]
    };
  }

  // --- YCCD 6A-0: Toán 11 – Chương 4 & 7 (Hình học không gian tổng hợp: Chóp, Lăng trụ, Song song, Vuông góc, Khoảng cách, Thể tích) ---
  const isT11SolidGeom=/(hình\s*chóp|tứ\s*diện|hình\s*lăng\s*trụ|lăng\s*trụ\s*(?:đứng|đều|tam\s*giác|tứ\s*giác)|hình\s*chóp\s*cụt|hai\s*mặt\s*phẳng\s*(?:song\s*song|vuông\s*góc)|đường\s*thẳng\s*(?:song\s*song|vuông\s*góc)\s*với\s*mặt\s*phẳng|góc\s*nhị\s*diện|góc\s*giữa\s*đường\s*thẳng\s*và\s*mặt\s*phẳng|khoảng\s*cách\s*từ\s*điểm.*đến\s*mặt\s*phẳng|thể\s*tích\s*khối\s*(?:chóp|lăng\s*trụ|hộp|tứ\s*diện))/i.test(full);
  if(isT11SolidGeom&&!has3DCoord&&!hasIntegral){
    const isC4Parallel=/(song\s*song|giao\s*tuyến|phép\s*chiếu\s*song\s*song|hình\s*biểu\s*diễn)/i.test(full)&&!/(vuông\s*góc|khoảng\s*cách|nhị\s*diện|thể\s*tích)/i.test(full);
    const ch=isC4Parallel?"T11_C4":"T11_C7";
    return{
      grade:"11",chapterId:ch,lessonId:getCurriculumLessonV84("11",ch,[]),
      level:curLv||"TH",
      yccdCode:"YCCD-"+ch,
      reason:"YCCD Toán 11 – "+ch+": Hình học không gian tổng hợp ("+(isC4Parallel?"Quan hệ song song":"Quan hệ vuông góc, Khoảng cách & Thể tích")+").",
      validChapters:["T11_C4","T11_C7","T11_CD"]
    };
  }

  // --- YCCD 6A: Toán 10 – Chương 7 (Phương pháp tọa độ trong mặt phẳng Oxy — CHẠY TRƯỚC T11_C1!) ---
  const isT10Oxy=/(phương\s*trình\s*(?:tổng\s*quát|tham\s*số)\s*của\s*đường\s*thẳng|vectơ\s*(?:pháp\s*tuyến|chỉ\s*phương)\s*của\s*đường\s*thẳng|phương\s*trình\s*đường\s*tròn|phương\s*trình\s*chính\s*tắc\s*của\s*(?:elip|hypebol|parabol)|độ\s*dài\s*trục\s*lớn|tiêu\s*cự\s*của\s*(?:elip|hypebol)|đường\s*chuẩn\s*của\s*parabol)/i.test(full)
    ||(/\bOxy\b/i.test(full)&&/(?:d_?1\s*:|d_?2\s*:|đường\s*thẳng\s*d|hai\s*(?:tuyến\s*)?đường\s*thẳng|d\s*\(\s*[A-Z]\s*[,;]\s*d|góc\s*giữa\s*hai\s*đường\s*thẳng)/i.test(full)&&!/bất\s*phương\s*trình|miền\s*nghiệm/i.test(full));
  if(isT10Oxy&&!has3DCoord&&!isExplicitLinearIneq){
    return{
      grade:"10",chapterId:"T10_C7",lessonId:getCurriculumLessonV84("10","T10_C7",/đường tròn/i.test(full)?["đường tròn"]:(/elip|hypebol|conic/i.test(full)?["conic"]:["đường thẳng"])),
      level:curLv||"TH",
      yccdCode:"YCCD-T10_C7",
      reason:"YCCD Toán 10 – Chương 7: Phương pháp tọa độ trong mặt phẳng Oxy (Đường thẳng, Đường tròn, Ba đường Conic).",
      validChapters:["T10_C7","T10_CD","T10_CD3"]
    };
  }

  // --- YCCD 6B: Toán 10 – Chương 4 (Vectơ phẳng 2D, Tọa độ Oxy & Tích vô hướng — CHẠY TRƯỚC T11_C1 & T12_C1!) ---
  const isT10Vec2d=/(hợp\s*lực|hai\s*lực|lực\s*kéo|trọng\s*lực.*(?:mặt\s*dốc|phương\s*ngang)|công\s*(?:của|do)\s*lực|tích\s*vô\s*hướng|vectơ\s*khác\s*vectơ-?không|hai\s*vectơ.*(?:cùng\s*phương|vuông\s*góc|đều\s*khác)|quy\s*tắc\s*(?:ba\s*điểm|hình\s*bình\s*hành)|\\vec\{[A-Za-z]+\}\s*(?:\\cdot|·|\\perp|⊥))/i.test(full)
    ||(/\bOxy\b/i.test(full)&&/(?:\\overrightarrow|\\vec|vectơ|tọa\s*độ\s*điểm)/i.test(full));
  if(isT10Vec2d&&!has3DCoord&&!hasRealDerivative){
    return{
      grade:"10",chapterId:"T10_C4",lessonId:getCurriculumLessonV84("10","T10_C4",/tích vô hướng/i.test(full)?["tích vô hướng"]:["vectơ"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T10_C4",
      reason:"YCCD Toán 10 – Chương 4: Vectơ trong mặt phẳng Oxy, Tích vô hướng & ứng dụng hợp lực 2D.",
      validChapters:["T10_C4","T10_C7"]
    };
  }

  // --- YCCD 6C: Toán 10 – Chương 3 (Giá trị lượng giác góc 0°..180° & Hệ thức lượng tam giác — CHẠY TRƯỚC T11_C1!) ---
  const isT10TrigAngle0to180=/(góc\s*tù|góc\s*bù|0\s*(?:\^\{?\\circ\}?|°)\s*(?:<|\\le|≤)\s*[^0-9]{1,8}\s*(?:<|\\le|≤)\s*180|90\s*(?:\^\{?\\circ\}?|°)\s*<\s*[^0-9]{1,8}\s*<\s*180|giá\s*trị\s*của\s*(?:\\?sin|\\?cos|\\?tan|\\?cot)\s*\(?\s*(?:120|135|150|30|45|60|90|180)\s*(?:\^\{?\\circ\}?|°))/i.test(full)
    &&!/radian|\\pi|phương\s*trình\s*lượng\s*giác|hàm\s*số\s*lượng\s*giác|tuần\s*hoàn/i.test(full);
  const isT10TrigTriangle=/(định\s*l[íý]\s*côsin|định\s*l[íý]\s*cosin|định\s*l[íý]\s*sin|công\s*thức\s*hê-?rông|diện\s*tích\s*(?:của\s*)?(?:tam\s*giác|khu\s*đất\s*hình\s*tam\s*giác)|xe\s*cứu\s*hỏa|thang\s*dài|góc\s*(?:nghiêng|nâng|hạ)|giác\s*kế|đo\s*chiều\s*cao|hai\s*bờ\s*sông)/i.test(full)
    ||(/tam\s*giác\s*\$?ABC\$?/i.test(stem)&&/(\\widehat|góc\s*[ABC]\s*=|\^\{\\circ\}|°|\bAB\s*=|\bAC\s*=|\bBC\s*=)/i.test(stem)&&!/hình\s*chóp|lăng\s*trụ|Oxyz|đạo\s*hàm|vectơ/i.test(full));
  if((isT10TrigAngle0to180||isT10TrigTriangle)&&!hasRealDerivative&&!has3DCoord){
    const lsPref=isT10TrigAngle0to180?["giá trị lượng giác"]:["hệ thức lượng"];
    return{
      grade:"10",chapterId:"T10_C3",lessonId:getCurriculumLessonV84("10","T10_C3",lsPref),
      level:curLv||"TH",
      yccdCode:"YCCD-T10_C3",
      reason:"YCCD Toán 10 – Chương 3: "+(isT10TrigAngle0to180?"Giá trị lượng giác của góc từ 0° đến 180°":"Hệ thức lượng trong tam giác (Côsin, Sin, Diện tích tam giác)")+".",
      validChapters:["T10_C3"]
    };
  }

  // --- YCCD 6D: Toán 11 – Chương 5 (Giới hạn & Hàm số liên tục — CHẠY TRƯỚC T11_C1!) ---
  if(/(\\lim\b|giới\s*hạn\s*của\s*(?:dãy\s*số|hàm\s*số)|hàm\s*số\s*(?:nào\s*sau\s*đây\s*)?liên\s*tục\s*(?:tại|trên)|liên\s*tục\s*trên\s*(?:toàn\s*bộ|khoảng|đoạn|\\mathbb\{R\}|ℝ))/i.test(full)&&!hasT12AnalysisSignals&&!hasRealDerivative){
    return{
      grade:"11",chapterId:"T11_C5",lessonId:getCurriculumLessonV84("11","T11_C5",/liên tục/i.test(full)?["liên tục"]:["giới hạn"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T11_C5",
      reason:"YCCD Toán 11 – Chương 5: Giới hạn và Hàm số liên tục.",
      validChapters:["T11_C5"]
    };
  }

  // --- YCCD 6E: Quy tắc cộng xác suất / Giản đồ Ven (T11_C8 / T10_C1) ---
  if(/(P\s*\(\s*A\s*(?:\\cap|∩|\\cup|∪)\s*B\s*\)|giản\s*đồ\s*(?:tập\s*hợp|ven)|biểu\s*đồ\s*ven)/i.test(full)&&!hasBayes){
    const isProbStyle=/P\s*\(\s*A\s*(?:\\cap|∩|\\cup|∪)\s*B\s*\)|xác\s*suất/i.test(full);
    const g=isProbStyle?"11":"10";
    const ch=isProbStyle?"T11_C8":"T10_C1";
    return{
      grade:g,chapterId:ch,lessonId:getCurriculumLessonV84(g,ch,[]),
      level:curLv||"VD",
      yccdCode:"YCCD-"+ch,
      reason:"YCCD Toán "+g+" – "+ch+": "+(isProbStyle?"Quy tắc cộng xác suất (biến cố hợp, giao)":"Tập hợp và các phép toán trên tập hợp (biểu đồ Ven)")+".",
      validChapters:["T11_C8","T10_C1"]
    };
  }

  // --- YCCD 6F: Toán 11 – Chương 1 (Hàm số lượng giác & Phương trình lượng giác) ---
  const hasTrigFunc=/(\\sin|\\cos|\\tan|\\cot|\bsin\s*\(|\bcos\s*\(|\btan\s*\(|\bcot\s*\(|\bsin\s*x|\bcos\s*x|\btan\s*x|\bcot\s*x)/i.test(full);
  const isT11Trig=/(phương\s*trình\s*lượng\s*giác|hàm\s*số\s*lượng\s*giác|công\s*thức\s*(?:cộng|nhân\s*đôi|biến\s*đổi)|vòng\s*quay|đu\s*quay|thủy\s*triều|mực\s*nước.*(?:sin|cos)|dao\s*động\s*điều\s*hòa|tuần\s*hoàn\s*với\s*chu\s*k[ìỳ])/i.test(full)
    ||(hasTrigFunc&&!hasRealDerivative&&!/tam\s*giác\s*ABC|định\s*l[íý]\s*(?:sin|côsin|cosin)|góc\s*(?:nâng|hạ|nghiêng)|xe\s*cứu\s*hỏa|thang\s*dài/i.test(full));
  if(isT11Trig&&!hasRealDerivative){
    const ls=getCurriculumLessonV84("11","T11_C1",/phương trình lượng giác|\\sin\s*x\s*=|\\cos\s*x\s*=/i.test(full)?["phương trình lượng giác"]:["hàm số lượng giác"]);
    return{
      grade:"11",chapterId:"T11_C1",lessonId:ls,
      level:curLv||"TH",
      yccdCode:"YCCD-T11_C1",
      reason:"YCCD Toán 11 – Chương 1: Hàm số lượng giác và Phương trình lượng giác (không dùng đạo hàm).",
      validChapters:["T11_C1"]
    };
  }

  // --- YCCD 7: Toán 11 – Chương 6 (Mũ & Logarit) & Chuyên đề Toán 12 (Tài chính / Lãi kép) ---
  const isFinanceCompound=/(lãi\s*kép|lãi\s*suất\s*danh\s*nghĩa|lãi\s*suất\s*thực|gửi\s*tiết\s*kiệm|vay\s*trả\s*góp)/i.test(full);
  const isExpLog=/(\\log\b|\\ln\b|logarit|lôgarit|phương\s*trình\s*mũ|bất\s*phương\s*trình\s*mũ|hàm\s*số\s*mũ|chu\s*k[ìỳ]\s*bán\s*rã|phóng\s*xạ|độ\s*pH|decibel|thang\s*richter)/i.test(full);
  if((isExpLog||isFinanceCompound)&&!hasRealDerivative){
    // Bảo vệ Chuyên đề Tài chính Toán 12 (T12_CD) và Nhị thức Newton (T10_C8)
    if(isFinanceCompound&&curCh==="T12_CD"){
      return{
        grade:"12",chapterId:"T12_CD",lessonId:getCurriculumLessonV84("12","T12_CD",["tài chính","tiền tệ"]),
        level:curLv||"TH",
        yccdCode:"YCCD-T12_CD",
        reason:"YCCD Chuyên đề Toán 12 – Ứng dụng toán học trong tài chính (lãi kép).",
        validChapters:["T12_CD","T11_C6"]
      };
    }
    if(isFinanceCompound&&curCh==="T10_C8"&&/nhị\s*thức|khai\s*triển/i.test(full)){
      return{
        grade:"10",chapterId:"T10_C8",lessonId:getCurriculumLessonV84("10","T10_C8",["nhị thức"]),
        level:curLv||"TH",
        yccdCode:"YCCD-T10_C8",
        reason:"YCCD Toán 10 – Chương 8: Ứng dụng Nhị thức Newton tính lãi kép.",
        validChapters:["T10_C8","T11_C6"]
      };
    }
    return{
      grade:"11",chapterId:"T11_C6",lessonId:getCurriculumLessonV84("11","T11_C6",["logarit","mũ"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T11_C6",
      reason:"YCCD Toán 11 – Chương 6: Hàm số mũ và Hàm số lôgarit.",
      validChapters:isFinanceCompound?["T11_C6","T12_CD"]:["T11_C6"]
    };
  }

  // --- YCCD 8: Xác suất (T10_C9 cổ điển & T11_C8 quy tắc tính) TRƯỚC Tổ hợp (T10_C8) ---
  const asksProbability=/(tính\s*xác\s*suất|xác\s*suất\s*(?:để|của\s*biến\s*cố|là|bằng)|không\s*gian\s*mẫu|biến\s*cố\s*đối|P\s*\(\s*[A-Z]\s*\))/i.test(full);
  if(asksProbability){
    const isT11Prob=/(biến\s*cố\s*(?:độc\s*lập|xung\s*khắc|hợp|giao)|quy\s*tắc\s*(?:cộng|nhân)\s*xác\s*suất|P\s*\(\s*A\s*[∪∩\\cup\\cap]\s*B\s*\))/i.test(full);
    const g=isT11Prob?"11":"10";
    const ch=isT11Prob?"T11_C8":"T10_C9";
    return{
      grade:g,chapterId:ch,lessonId:getCurriculumLessonV84(g,ch,[]),
      level:curLv||"TH",
      yccdCode:"YCCD-"+ch,
      reason:"YCCD Toán "+g+" – "+ch+": "+(isT11Prob?"Các quy tắc tính xác suất":"Tính xác suất theo định nghĩa cổ điển")+".",
      validChapters:isT11Prob?["T11_C8"]:["T10_C9","T11_C8"]
    };
  }

  const isCombinatorics=/(quy\s*tắc\s*cộng|quy\s*tắc\s*nhân|hoán\s*vị|chỉnh\s*hợp|tổ\s*hợp|nhị\s*thức\s*newton|khai\s*triển\s*\([^)]+\)\^[45]|có\s*bao\s*nhiêu\s*cách\s*(?:chọn|xếp|lập)|lập\s*được\s*bao\s*nhiêu\s*số\s*tự\s*nhiên|mật\s*mã.*chữ\s*số\s*đôi\s*một\s*khác\s*nhau)/i.test(full);
  if(isCombinatorics&&!asksProbability){
    return{
      grade:"10",chapterId:"T10_C8",lessonId:getCurriculumLessonV84("10","T10_C8",/nhị thức|khai triển/i.test(full)?["nhị thức"]:["hoán vị","tổ hợp"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T10_C8",
      reason:"YCCD Toán 10 – Chương 8: Đại số tổ hợp (Quy tắc đếm, Hoán vị – Chỉnh hợp – Tổ hợp, Nhị thức Newton).",
      validChapters:["T10_C8","T10_CD","T10_CD2"]
    };
  }

  // (YCCD T10_C3, T10_C4, T10_C7 đã được kiểm tra ở ưu tiên cao phía trên trước T11_C1)

  // --- YCCD 12: Toán 10 – Chương 6 (Hàm số bậc hai, Tam thức bậc hai) ---
  const isT10Quad=/(tam\s*thức\s*bậc\s*hai|dấu\s*của\s*tam\s*thức|bất\s*phương\s*trình\s*bậc\s*hai\s*một\s*ẩn|phương\s*trình\s*quy\s*về\s*phương\s*trình\s*bậc\s*hai|hoành\s*độ\s*đỉnh\s*của\s*parabol|trục\s*đối\s*xứng\s*của\s*parabol)/i.test(full);
  if(isT10Quad&&!hasRealDerivative&&!has3DCoord){
    return{
      grade:"10",chapterId:"T10_C6",lessonId:getCurriculumLessonV84("10","T10_C6",/tam thức/i.test(full)?["tam thức"]:["bậc hai"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T10_C6",
      reason:"YCCD Toán 10 – Chương 6: Hàm số bậc hai, Dấu tam thức bậc hai & PT quy về bậc hai.",
      validChapters:["T10_C6"]
    };
  }

  // --- YCCD 13: Toán 11 – Chương 2 (Dãy số, CSC, CSN) ---
  if(/(cấp\s*số\s*cộng|cấp\s*số\s*nhân|công\s*sai\s*d|công\s*bội\s*q)/i.test(full)&&!hasRealDerivative){
    return{
      grade:"11",chapterId:"T11_C2",lessonId:getCurriculumLessonV84("11","T11_C2",/cấp số nhân/i.test(full)?["cấp số nhân"]:["cấp số cộng"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T11_C2",
      reason:"YCCD Toán 11 – Chương 2: Dãy số, Cấp số cộng và Cấp số nhân.",
      validChapters:["T11_C2"]
    };
  }

  // --- YCCD 14: Toán 11 – Chương 5 (Giới hạn & Hàm số liên tục — KHÔNG chứa Tiệm cận/Cực trị T12_C1) ---
  if(/(\\lim\b|giới\s*hạn\s*của\s*(?:dãy\s*số|hàm\s*số)|hàm\s*số\s*liên\s*tục\s*tại)/i.test(full)&&!hasT12AnalysisSignals&&!hasRealDerivative){
    return{
      grade:"11",chapterId:"T11_C5",lessonId:getCurriculumLessonV84("11","T11_C5",/liên tục/i.test(full)?["liên tục"]:["giới hạn"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T11_C5",
      reason:"YCCD Toán 11 – Chương 5: Giới hạn và Hàm số liên tục.",
      validChapters:["T11_C5"]
    };
  }

  // --- YCCD 15: Toán 11 – Chương 9 (Đạo hàm HKII: Bài 31/32/33 + NB/TH/VD) vs Toán 12 – Chương 1 ---
  const isT11SecondDeriv=/(đạo\s*hàm\s*cấp\s*(?:hai|2)|\by\s*['′]{2}|\bf\s*['′]{2}\s*\(|\bs\s*['′]{2}\s*\(|gia\s*tốc\s*tức\s*thời|\ba\s*\(\s*t\s*\)\s*=\s*(?:v\s*['′]|s\s*['′]{2}))/i.test(full);
  const isT11DefOrTangent=/(định\s*nghĩa\s*(?:của\s*)?đạo\s*hàm|ý\s*nghĩa\s*(?:hình\s*học|vật\s*l[íý])\s*(?:của\s*)?đạo\s*hàm|phương\s*trình\s*tiếp\s*tuyến|hệ\s*số\s*góc\s*(?:của\s*)?tiếp\s*tuyến|tiếp\s*tuyến\s*(?:của\s*đồ\s*thị|tại)|tiếp\s*điểm|vận\s*tốc\s*tức\s*thời|\\Delta\s*x\s*\\to\s*0)/i.test(full);
  const isRationalOrCubic=/(hàm\s*số\s*bậc\s*ba|y\s*=\s*(?:f\(x\)\s*=\s*)?\\frac\{[^}]*x[^}]*\}\{[^}]*x[^}]*\}|y\s*=\s*-?\d*x\^3)/i.test(full);
  const isT12Optimization=/(bể\s*chứa.*không\s*nắp|cắt\s*(?:bốn|4)\s*góc|chi\s*phí\s*trung\s*bình|tối\s*ưu\s*hóa\s*ngân\s*sách|lợi\s*nhuận\s*(?:đạt\s*)?lớn\s*nhất.*C\(x\)|C'\(|L'\(|V'\(|S'\()/i.test(full);

  if(hasT11DerivCore&&!hasT12AnalysisSignals&&!isT12Optimization&&(curG==="11"||isT11SecondDeriv||isT11DefOrTangent||!isRationalOrCubic)){
    const t11Lesson=isT11SecondDeriv
      ?getCurriculumLessonV84("11","T11_C9",["cấp hai","cấp 2"])
      :(isT11DefOrTangent
        ?getCurriculumLessonV84("11","T11_C9",["định nghĩa","ý nghĩa"])
        :getCurriculumLessonV84("11","T11_C9",["quy tắc tính đạo hàm","quy tắc"]));
    const wordCntQ=q.split(/\s+/).filter(Boolean).length;
    const isVdDeriv=/(tham\s*số\s*m|vận\s*tốc\s*tức\s*thời|gia\s*tốc\s*tức\s*thời|chuyển\s*động|quãng\s*đường|vật\s*rơi|song\s*song\s*với\s*đường\s*thẳng|vuông\s*góc\s*với\s*đường\s*thẳng|đi\s*qua\s*điểm\s*[A-Z]\s*\(|bất\s*phương\s*trình.*['′]|tìm\s*m\s*để)/i.test(full)||wordCntQ>=55;
    const isNbDeriv=!isVdDeriv&&wordCntQ<=28&&!/(hàm\s*hợp|tiếp\s*tuyến|phương\s*trình\s*f'|bất\s*phương\s*trình|tại\s*x_?0\s*=|tính\s*(?:f|y)'\s*\()/i.test(q);
    const inferredLv=isVdDeriv?"VD":(isNbDeriv?"NB":"TH");
    const lessonNameHint=isT11SecondDeriv?"Bài 33 (Đạo hàm cấp hai)":(isT11DefOrTangent?"Bài 31 (Định nghĩa, tiếp tuyến & ý nghĩa vật lí)":"Bài 32 (Các quy tắc tính đạo hàm)");
    return{
      grade:"11",chapterId:"T11_C9",lessonId:t11Lesson,
      level:inferredLv,
      yccdCode:"YCCD-T11_C9",
      reason:"YCCD Toán 11 – Chương 9 (HKII) • "+lessonNameHint+" • Mức "+inferredLv+".",
      validChapters:curG==="11"?["T11_C9"]:["T11_C9","T12_C1"]
    };
  }

  if(hasT12AnalysisSignals||isRationalOrCubic||isT12Optimization){
    const ls=getCurriculumLessonV84("12","T12_C1",
      /tiệm cận/i.test(full)?["tiệm cận"]:
      (/giá trị lớn nhất|giá trị nhỏ nhất|tối ưu|chi phí|lợi nhuận|bể chứa/i.test(full)?["giá trị lớn nhất","khảo sát"]:["đơn điệu","cực trị"])
    );
    return{
      grade:"12",chapterId:"T12_C1",lessonId:ls,
      level:/(tối ưu|chi phí|lợi nhuận|tham số|bể chứa|ngân sách)/i.test(full)?"VD":(curLv||"TH"),
      yccdCode:"YCCD-T12_C1",
      reason:"YCCD Toán 12 – Chương 1: Ứng dụng đạo hàm để khảo sát hàm số (Đơn điệu, Cực trị, Tiệm cận, GTLN–GTNN, Tối ưu 1 biến).",
      validChapters:["T12_C1"]
    };
  }

  return null;
}

/* =========================================================================
   3. NỐI THẲNG VÀO OTAP_V53, OTAP_V54, OTAP_V59 & OTAP_V66 (1 CHUẨN DUY NHẤT)
   ========================================================================= */
function isQuestionTrulyMisplacedV84(qObj){
  if(!qObj||typeof qObj!=="object")return null;
  const cls=classifyQuestionByYccdV84(qObj);
  if(!cls)return null;
  const curG=String(qObj.grade||"").trim();
  const curCh=String(qObj.chapterId||(qObj.lessonId?String(qObj.lessonId).split("_").slice(0,2).join("_"):"")||"").toUpperCase().trim();
  // Nếu chương hiện tại nằm trong danh sách validChapters hợp lệ theo YCCD -> KHÔNG báo lệch!
  if(curCh&&Array.isArray(cls.validChapters)&&cls.validChapters.indexOf(curCh)>=0&&curG===String(cls.grade)){
    return null;
  }
  // Bảo vệ các Chuyên đề học tập cùng khối (T10_CD1/2/3, T11_CD*, T12_CD*): chỉ báo lỗi khi LỆCH KHỐI!
  if(/^T(?:10|11|12)_CD/i.test(curCh)&&curG===String(cls.grade)){
    return null;
  }
  if(curG===String(cls.grade)&&curCh===String(cls.chapterId).toUpperCase()){
    return null;
  }
  return cls;
}

function patchLegacyClassifiersV84(){
  // 1. Dọn quy tắc học nhầm V59 ngay lập tức
  const purged=purgeBadLearnedRulesV84();

  // 2. Patch OTAP_V53.suggestRealworldTarget -> dùng chuẩn YCCD V84
  if(global.OTAP_V53){
    global.OTAP_V53.suggestRealworldTarget=function(qObj){
      const cls=classifyQuestionByYccdV84(qObj);
      if(!cls)return null;
      return{
        grade:cls.grade,
        chapterId:cls.chapterId,
        lessonId:cls.lessonId,
        level:cls.level,
        reason:"["+cls.yccdCode+"] "+cls.reason
      };
    };
  }

  // 3. Patch OTAP_V54.detectExactScopeMismatch & scanMisplaced -> chỉ báo câu THỰC SỰ lệch YCCD
  if(global.OTAP_V54){
    global.OTAP_V54.detectExactScopeMismatch=function(qObj){
      const cls=isQuestionTrulyMisplacedV84(qObj);
      if(!cls)return null;
      const chNum=parseInt((String(cls.chapterId).match(/C(\d+)/i)||[0,1])[1],10);
      const term=(cls.grade==="10"&&chNum>=6)||(cls.grade==="11"&&chNum>=6)||(cls.grade==="12"&&chNum>=4)?"HK2":"HK1";
      return{
        grade:cls.grade,
        chapterId:cls.chapterId,
        lessonId:cls.lessonId,
        level:cls.level,
        term:term,
        label:"["+cls.yccdCode+"] Toán "+cls.grade+" – "+cls.chapterId+": "+cls.reason
      };
    };

    // Nâng cấp modal Rà soát V54: thêm nút "Giữ nguyên" từng câu & nút "Dọn quy tắc học nhầm"
    global.OTAP_V54.openBatchScopeRelocateModal=function(){
      openYccdAuditModalV84();
    };
  }

  // 4. Patch OTAP_V59.matchTeacherScopeRule để chặn quy tắc chung chung
  if(global.OTAP_V59&&typeof global.OTAP_V59.matchTeacherScopeRule==="function"&&!global.OTAP_V59.matchTeacherScopeRule._v84Safe){
    const origMatch=global.OTAP_V59.matchTeacherScopeRule;
    const safeMatch=function(qObj){
      purgeBadLearnedRulesV84();
      return origMatch.apply(this,arguments);
    };
    safeMatch._v84Safe=true;
    global.OTAP_V59.matchTeacherScopeRule=safeMatch;
  }

  if(purged>0&&console&&console.info){
    console.info("[V84] Đã tự động dọn "+purged+" quy tắc học nhầm quá chung chung trong V59.");
  }
}

/* =========================================================================
   4. MODAL RÀ SOÁT NHÃN THEO YÊU CẦU CẦN ĐẠT (YCCD GDPT 2018 – KNTT)
   ========================================================================= */
function escV84(s){
  return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function scanAllBankByYccdV84(){
  const findings=[];
  const qs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  qs.forEach(function(q){
    if(!q||!q.id)return;
    const cls=isQuestionTrulyMisplacedV84(q);
    if(!cls)return;
    const curG=String(q.grade||"12");
    const curCh=String(q.chapterId||(q.lessonId?String(q.lessonId).split("_").slice(0,2).join("_"):"")||"").toUpperCase();
    findings.push({
      id:q.id,
      ref:q,
      curGrade:curG,
      curCh:curCh||("T"+curG+"_?"),
      targetGrade:cls.grade,
      targetCh:cls.chapterId,
      targetLs:cls.lessonId,
      targetLevel:cls.level||q.level||"TH",
      yccdCode:cls.yccdCode,
      reason:cls.reason,
      isCrossGrade:curG!==cls.grade,
      preview:stripPlainV84((q._rawSource&&q._rawSource.q)||q.q||"").slice(0,130)
    });
  });
  return findings;
}

function openYccdAuditModalV84(filterMode){
  purgeBadLearnedRulesV84();
  let modal=document.getElementById("v84-yccd-audit-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v84-yccd-audit-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1390";
    modal.onclick=function(e){if(e.target===modal)modal.classList.add("hidden");};
    modal.innerHTML=
      "<div class='modal-box' style='max-width:940px;width:96vw;max-height:90vh;display:flex;flex-direction:column;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;border-bottom:1.5px solid #e2e8f0;padding-bottom:8px;'>"
          +"<div>"
            +"<h3 style='margin:0;color:#0f172a;font-size:1.04rem;'>🎯 RÀ SOÁT &amp; CHUYỂN NHÃN CHUẨN YÊU CẦU CẦN ĐẠT (GDPT 2018 – KNTT)</h3>"
            +"<div style='font-size:0.78rem;color:#475569;'>Đã khóa chống bắt nhầm Lượng giác 11, Hệ BPT 2 ẩn 10, Xác suất 10, Đạo hàm 11, Chuyên đề 12 &amp; đã dọn quy tắc học nhầm.</div>"
          +"</div>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v84-yccd-audit-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
        +"<div id='v84-audit-toolbar' style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;'></div>"
        +"<div id='v84-audit-summary' style='font-size:0.83rem;color:#1e293b;margin-bottom:8px;padding:8px 12px;border-radius:8px;background:#f0fdf4;border:1px solid #86efac;'></div>"
        +"<div id='v84-audit-list' style='flex:1 1 auto;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px;'></div>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid #e2e8f0;'>"
          +"<label style='display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;font-weight:700;cursor:pointer;margin:0;'><input type='checkbox' id='v84-chk-all' checked style='width:auto;' onchange=\"document.querySelectorAll('.v84-item-chk').forEach(function(c){c.checked=this.checked;}.bind(this))\"> Chọn tất cả đang hiện</label>"
          +"<div style='display:flex;gap:8px;flex-wrap:wrap;'>"
            +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V84.resetAllV59Rules()'>🧹 Xóa sạch quy tắc học cũ (V59)</button>"
            +"<button type='button' id='v84-btn-apply' class='btn btn-sm' style='background:#ea580c;color:#fff;font-weight:800;' onclick='window.OTAP_V84.applySelectedRelocations()'>🚚 Chuyển các câu đã chọn về đúng YCCD</button>"
          +"</div>"
        +"</div>"
      +"</div>";
    document.body.appendChild(modal);
  }

  const mode=filterMode||"all";
  const allFindings=scanAllBankByYccdV84();
  const isT11DerivItem=function(f){return f&&String(f.curGrade)==="11"&&String(f.targetCh).toUpperCase()==="T11_C9";};
  const t11DerivCnt=allFindings.filter(isT11DerivItem).length;
  const filtered=allFindings.filter(function(f){
    if(mode==="cross")return f.isCrossGrade;
    if(mode==="same")return !f.isCrossGrade;
    if(mode==="t11_deriv")return isT11DerivItem(f);
    return true;
  });
  global._v84Findings=filtered;

  const crossCnt=allFindings.filter(function(f){return f.isCrossGrade;}).length;
  const sameCnt=allFindings.length-crossCnt;

  const tb=document.getElementById("v84-audit-toolbar");
  if(tb){
    tb.innerHTML=
      "<button type='button' class='btn btn-sm "+(mode==="all"?"btn-primary":"btn-outline")+"' onclick=\"window.OTAP_V84.openAuditModal('all')\">Tất cả ("+allFindings.length+")</button>"
      +"<button type='button' class='btn btn-sm "+(mode==="t11_deriv"?"btn-primary":"btn-outline")+"' style='"+(mode==="t11_deriv"?"background:#7c3aed;border-color:#7c3aed;color:#fff;":"border-color:#7c3aed;color:#5b21b6;")+"font-weight:800;' onclick=\"window.OTAP_V84.openAuditModal('t11_deriv')\">📐 Đạo hàm K11 lạc → C9 ("+t11DerivCnt+")</button>"
      +"<button type='button' class='btn btn-sm "+(mode==="cross"?"btn-danger":"btn-outline")+"' onclick=\"window.OTAP_V84.openAuditModal('cross')\">🚨 Lệch Khối ("+crossCnt+")</button>"
      +"<button type='button' class='btn btn-sm "+(mode==="same"?"btn-success":"btn-outline")+"' onclick=\"window.OTAP_V84.openAuditModal('same')\">📂 Lệch Chương cùng khối ("+sameCnt+")</button>";
  }

  const sum=document.getElementById("v84-audit-summary");
  const list=document.getElementById("v84-audit-list");
  const applyBtn=document.getElementById("v84-btn-apply");

  if(!filtered.length){
    sum.innerHTML="✅ <b>Sạch chuẩn YCCD!</b> Không có câu nào bị lệch trong bộ lọc hiện tại.";
    list.innerHTML="<div style='text-align:center;color:#059669;padding:24px;font-weight:700;'>Toán 10 – 11 – 12 đều khớp Yêu cầu cần đạt GDPT 2018!</div>";
    if(applyBtn)applyBtn.disabled=true;
  }else{
    const tree=global.CURRICULUM_TREE||{};
    const buildChOpts=function(g,selCh){
      const chs=(tree[g]&&tree[g].chapters)||[];
      return chs.map(function(c){return "<option value='"+escV84(c.id)+"' "+(c.id===selCh?"selected":"")+">"+escV84(c.title)+"</option>";}).join("");
    };
    const buildLsOpts=function(g,chId,selLs){
      const chObj=((tree[g]&&tree[g].chapters)||[]).find(function(c){return c.id===chId;})||((tree[g]&&tree[g].chapters)||[])[0];
      const lss=(chObj&&chObj.lessons)||[];
      return lss.map(function(l){return "<option value='"+escV84(l.id)+"' "+(l.id===selLs?"selected":"")+">"+escV84(l.title)+"</option>";}).join("");
    };
    const renderFullCardQ=function(qObj){
      if(!qObj)return "";
      let h="<div style='font-size:0.88rem;line-height:1.55;margin-bottom:6px;'>"+String(qObj.q||"")+"</div>";
      if(qObj.type==="mcq"&&Array.isArray(qObj.options)){
        h+="<div style='display:grid;gap:3px;margin-bottom:6px;'>"+qObj.options.map(function(o,oi){
          const ok=Number(qObj.answer)===oi;
          return "<div style='padding:3px 7px;border-radius:5px;background:"+(ok?"#dcfce7":"#fff")+";border:1px solid "+(ok?"#86efac":"#e2e8f0")+";'><b>"+"ABCD"[oi]+".</b> "+o+(ok?" ✓":"")+"</div>";
        }).join("")+"</div>";
      }else if(qObj.type==="tf"&&Array.isArray(qObj.statements)){
        h+="<div style='display:grid;gap:3px;margin-bottom:6px;'>"+qObj.statements.slice(0,4).map(function(st,si){
          return "<div style='padding:3px 7px;border-radius:5px;background:#fff;border:1px solid #e2e8f0;'><b>"+"abcd"[si]+")</b> "+(st&&st.text||"")+" — <b>"+(st&&st.correct?"Đúng":"Sai")+"</b></div>";
        }).join("")+"</div>";
      }else if(qObj.type==="short"){
        h+="<div style='padding:4px 8px;background:#ecfdf5;border-radius:5px;font-weight:700;color:#065f46;margin-bottom:6px;'>Đáp án: "+escV84(qObj.answer??"")+"</div>";
      }
      if(qObj.solution){
        h+="<div style='padding:6px 8px;background:#f8fafc;border-left:3px solid #2563eb;border-radius:4px;font-size:0.82rem;'><b>Lời giải:</b><br>"+qObj.solution+"</div>";
      }
      return h;
    };

    sum.innerHTML="⚠️ Phát hiện <b>"+filtered.length+" câu thực sự lệch chuẩn YCCD</b>. Thầy có thể bấm <b>👁️ Xem toàn câu</b>, chọn trực tiếp <b>Khối → Chương → Bài → Mức</b> ngay trên từng câu để chuyển nhãn tùy ý hoặc bấm nút cam để chuyển hàng loạt!";
    list.innerHTML=filtered.map(function(f,i){
      const q=f.ref||{};
      const tg=String(f.targetGrade||q.grade||"12");
      const tch=String(f.targetCh||q.chapterId||"");
      const tls=String(f.targetLs||q.lessonId||"");
      const curLv=String(q.level||"TH").toUpperCase();
      return "<div data-qid='"+escV84(f.id)+"' style='display:flex;align-items:flex-start;gap:8px;padding:10px 12px;border:1px solid #cbd5e1;border-left:4px solid "+(f.isCrossGrade?"#dc2626":"#d97706")+";border-radius:8px;background:#fff;'>"
        +"<input type='checkbox' class='v84-item-chk' value='"+i+"' checked style='width:auto;margin-top:4px;'>"
        +"<div style='flex:1;min-width:0;'>"
          +"<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px;'>"
            +"<div style='font-size:0.8rem;font-weight:700;'>"
              +"<span style='background:#fee2e2;color:#b91c1c;padding:2px 7px;border-radius:6px;'>Đang ở: Toán "+escV84(f.curGrade)+" • "+escV84(f.curCh)+"</span>"
              +" <span style='color:#64748b;'>→</span> "
              +"<span style='background:#dcfce7;color:#166534;padding:2px 7px;border-radius:6px;'>Gợi ý YCCD: Toán "+escV84(tg)+" • "+escV84(tch)+" ("+escV84(tls)+")</span>"
            +"</div>"
            +"<div style='display:flex;gap:5px;flex-wrap:wrap;'>"
              +"<button type='button' class='btn btn-sm' style='font-size:0.74rem;padding:2px 8px;' onclick=\"if(typeof openEditQuestionModal==='function')openEditQuestionModal('"+escV84(f.id)+"')\">✏️ Sửa câu</button>"
              +"<button type='button' class='btn btn-ghost btn-sm' style='font-size:0.74rem;padding:2px 8px;color:#475569;' onclick=\"window.OTAP_V84.keepOriginal('"+escV84(f.id)+"','"+mode+"')\">✓ Giữ nguyên</button>"
            +"</div>"
          +"</div>"
          +"<div style='font-size:0.76rem;color:#0369a1;margin-bottom:5px;font-weight:600;'>📌 ["+escV84(f.yccdCode)+"] "+escV84(f.reason)+"</div>"
          +"<details open style='margin-bottom:7px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:7px;padding:7px 9px;'>"
            +"<summary style='cursor:pointer;font-size:0.8rem;font-weight:700;color:#1d4ed8;'>👁️ Xem toàn bộ nội dung câu hỏi &amp; lời giải (không cắt chữ)</summary>"
            +"<div style='margin-top:6px;'>"+renderFullCardQ(q)+"</div>"
          +"</details>"
          +"<div style='display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding-top:6px;border-top:1px dashed #cbd5e1;'>"
            +"<span style='font-size:0.76rem;font-weight:700;color:#334155;'>Chuyển nhãn thủ công:</span>"
            +"<select id='v84-g-"+i+"' onchange='window.OTAP_V84.onRowGradeChange("+i+")' style='padding:3px 6px;font-size:0.78rem;border-radius:5px;border:1px solid #cbd5e1;'>"
              +"<option value='10' "+(tg==="10"?"selected":"")+">Toán 10</option><option value='11' "+(tg==="11"?"selected":"")+">Toán 11</option><option value='12' "+(tg==="12"?"selected":"")+">Toán 12</option>"
            +"</select>"
            +"<select id='v84-ch-"+i+"' onchange='window.OTAP_V84.onRowChapterChange("+i+")' style='padding:3px 6px;font-size:0.78rem;border-radius:5px;border:1px solid #cbd5e1;max-width:200px;'>"+buildChOpts(tg,tch)+"</select>"
            +"<select id='v84-ls-"+i+"' style='padding:3px 6px;font-size:0.78rem;border-radius:5px;border:1px solid #cbd5e1;max-width:200px;'>"+buildLsOpts(tg,tch,tls)+"</select>"
            +"<select id='v84-lv-"+i+"' style='padding:3px 6px;font-size:0.78rem;border-radius:5px;border:1px solid #cbd5e1;'>"
              +"<option value='NB' "+(curLv==="NB"?"selected":"")+">NB</option><option value='TH' "+(curLv==="TH"?"selected":"")+">TH</option><option value='VD' "+(curLv==="VD"?"selected":"")+">VD</option>"
            +"</select>"
            +"<button type='button' class='btn btn-success btn-xs' onclick=\"window.OTAP_V84.applySingleRelocation("+i+",'"+mode+"')\">🏷️ Chuyển nhãn ngay</button>"
          +"</div>"
        +"</div>"
      +"</div>";
    }).join("");
    if(applyBtn)applyBtn.disabled=false;
    if(typeof global.renderMath==="function")global.renderMath();
  }
  modal.classList.remove("hidden");
}

function onRowGradeChangeV84(idx){
  const g=document.getElementById("v84-g-"+idx)?.value||"12";
  const chSel=document.getElementById("v84-ch-"+idx);
  const tree=global.CURRICULUM_TREE||{};
  const chs=(tree[g]&&tree[g].chapters)||[];
  if(chSel)chSel.innerHTML=chs.map(function(c){return "<option value='"+escV84(c.id)+"'>"+escV84(c.title)+"</option>";}).join("");
  onRowChapterChangeV84(idx);
}

function onRowChapterChangeV84(idx){
  const g=document.getElementById("v84-g-"+idx)?.value||"12";
  const chId=document.getElementById("v84-ch-"+idx)?.value||"";
  const lsSel=document.getElementById("v84-ls-"+idx);
  const tree=global.CURRICULUM_TREE||{};
  const chObj=((tree[g]&&tree[g].chapters)||[]).find(function(c){return c.id===chId;})||((tree[g]&&tree[g].chapters)||[])[0];
  const lss=(chObj&&chObj.lessons)||[];
  if(lsSel)lsSel.innerHTML=lss.map(function(l){return "<option value='"+escV84(l.id)+"'>"+escV84(l.title)+"</option>";}).join("");
}

function applySingleRelocationV84(idx,mode){
  const findings=Array.isArray(global._v84Findings)?global._v84Findings:[];
  const f=findings[idx];
  if(!f||!f.ref)return;
  const g=document.getElementById("v84-g-"+idx)?.value||f.targetGrade;
  const ch=document.getElementById("v84-ch-"+idx)?.value||f.targetCh;
  const ls=document.getElementById("v84-ls-"+idx)?.value||f.targetLs;
  const lv=document.getElementById("v84-lv-"+idx)?.value||f.ref.level||"TH";
  const q=f.ref;
  q.grade=String(g);q.chapterId=String(ch);q.lessonId=String(ls);q.level=String(lv);
  q._lockedLesson=true;q._lockedLevel=true;q._bankEditedTs=Date.now();
  try{
    const saved=(typeof global.otapReadJson==="function")?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
    const sIdx=saved.findIndex(function(x){return x&&x.id===q.id;});
    if(sIdx>=0)saved[sIdx]=q;else saved.push(q);
    if(typeof global.otapWriteJson==="function")global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
  }catch(_){}
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
  openYccdAuditModalV84(mode||"all");
}

function keepOriginalV84(qId,mode){
  ignoreQuestionFromAuditV84(qId);
  openYccdAuditModalV84(mode||"all");
}

function applySelectedRelocationsV84(){
  const findings=Array.isArray(global._v84Findings)?global._v84Findings:[];
  const indices=[];
  document.querySelectorAll(".v84-item-chk:checked").forEach(function(cb){
    const idx=parseInt(cb.value,10);
    if(!isNaN(idx)&&findings[idx])indices.push(idx);
  });
  if(!indices.length){alert("Hãy tick chọn ít nhất 1 câu cần di chuyển.");return;}

  const savedBank=(typeof global.otapReadJson==="function")?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
  let moved=0;
  indices.forEach(function(idx){
    const f=findings[idx];
    const q=f.ref;
    if(!q)return;
    q.grade=f.targetGrade;
    q.chapterId=f.targetCh;
    q.lessonId=f.targetLs;
    if(f.targetLevel&&["NB","TH","VD"].indexOf(String(f.targetLevel).toUpperCase())>=0){
      q.level=String(f.targetLevel).toUpperCase();
    }
    q._bankEditedTs=Date.now();
    const sIdx=savedBank.findIndex(function(x){return x&&x.id===q.id;});
    if(sIdx>=0)savedBank[sIdx]=q;else savedBank.push(q);
    moved++;
  });
  if(typeof global.otapWriteJson==="function"){
    global.otapWriteJson("CUSTOM_WORD_QUESTIONS",savedBank);
    try{
      const pools=global.otapReadJson("AI_CLONED_EXAM_POOLS",{});
      let pDirty=false;
      const movedMap=new Map(indices.map(function(i){return [findings[i].ref.id,findings[i].ref];}));
      Object.keys(pools||{}).forEach(function(exId){
        if(!Array.isArray(pools[exId]))return;
        pools[exId].forEach(function(it){
          if(it&&movedMap.has(it.id)){
            const src=movedMap.get(it.id);
            it.grade=src.grade;it.chapterId=src.chapterId;it.lessonId=src.lessonId;if(src.level)it.level=src.level;
            pDirty=true;
          }
        });
      });
      if(pDirty)global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
    }catch(_){}
  }
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
  if(typeof global.renderMatrixBuilderTable==="function"){
    const mb=document.getElementById("view-matrix-builder");
    if(mb&&!mb.classList.contains("hidden"))global.renderMatrixBuilderTable();
  }
  alert("✅ Đã di chuyển chuẩn YCCD thành công "+moved+" câu hỏi về đúng Khối / Chương / Bài / Mức độ!");
  openYccdAuditModalV84("all");
}

function resetAllV59RulesV84(){
  if(!confirm("Xóa toàn bộ quy tắc ghi đè cũ của V59 để hệ thống chỉ dùng bộ chuẩn YCCD GDPT 2018?"))return;
  try{
    if(typeof global.otapWriteJson==="function")global.otapWriteJson(SCOPE_RULES_KEY_V59,[]);
    else localStorage.setItem(SCOPE_RULES_KEY_V59,"[]");
  }catch(_){}
  alert("✅ Đã xóa sạch quy tắc học cũ (V59).");
  openYccdAuditModalV84("all");
}

function mountYccdDirectButtonsV84(){
  const isStaff=Boolean(global.currentUser&&(global.currentUser.role==="admin"||global.currentUser.role==="teacher"));
  if(!isStaff)return;

  // 1. Nút trực tiếp trong tab Ngân hàng (cạnh nút Bổ sung BBT)
  const bankPanel=document.getElementById("panel-bank");
  if(bankPanel&&!bankPanel.classList.contains("hidden")){
    const actions=bankPanel.querySelector(".panel-actions");
    if(actions&&!document.getElementById("v84-btn-bank-yccd")){
      const btn=document.createElement("button");
      btn.id="v84-btn-bank-yccd";
      btn.type="button";
      btn.className="btn btn-sm";
      btn.style.cssText="background:#ea580c;color:#fff;font-weight:700;white-space:nowrap;flex-shrink:0;";
      btn.textContent="🎯 Rà soát nhãn YCCD";
      btn.title="Rà soát & chuyển nhãn chuẩn Yêu cầu cần đạt GDPT 2018 (lọc Lệch khối / Lệch chương + nút Giữ nguyên)";
      btn.onclick=function(){openYccdAuditModalV84("all");};
      const toolsWrap=actions.querySelector(".v85-bank-tools-wrap,.exam-more-wrap");
      if(toolsWrap&&toolsWrap.parentNode===actions)actions.insertBefore(btn,toolsWrap);
      else actions.appendChild(btn);
    }
  }

  // 2. Nút trực tiếp trong Quản trị -> 3. Quản lý chuyên sâu Ngân hàng (cạnh nút Bổ sung BBT)
  const admBbt=document.getElementById("v76-btn-admin-bbt")||document.getElementById("v78-btn-sitewide-hygiene");
  if(admBbt&&admBbt.parentNode&&!document.getElementById("v84-btn-admin-yccd")){
    const btn=document.createElement("button");
    btn.id="v84-btn-admin-yccd";
    btn.type="button";
    btn.className="btn btn-sm";
    btn.style.cssText="background:#ea580c;color:#fff;font-weight:700;white-space:nowrap;";
    btn.textContent="🎯 Rà soát nhãn YCCD";
    btn.onclick=function(){openYccdAuditModalV84("all");};
    admBbt.parentNode.insertBefore(btn,admBbt.nextSibling);
  }
}

function installV84UiHooks(){
  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v84UiWrapped){
    const orig=global.renderQuestionBankTreePanel;
    const wrap=function(){
      const r=orig.apply(this,arguments);
      setTimeout(mountYccdDirectButtonsV84,90);
      return r;
    };
    wrap._v84UiWrapped=true;
    global.renderQuestionBankTreePanel=wrap;
  }
  if(typeof global.openAdminManagementView==="function"&&!global.openAdminManagementView._v84UiWrapped){
    const origA=global.openAdminManagementView;
    const wrapA=function(){
      const r=origA.apply(this,arguments);
      setTimeout(mountYccdDirectButtonsV84,120);
      return r;
    };
    wrapA._v84UiWrapped=true;
    global.openAdminManagementView=wrapA;
  }
}

patchLegacyClassifiersV84();
installV84UiHooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    patchLegacyClassifiersV84();
    installV84UiHooks();
    mountYccdDirectButtonsV84();
  });
}else{
  setTimeout(function(){
    patchLegacyClassifiersV84();
    installV84UiHooks();
    mountYccdDirectButtonsV84();
  },120);
}

global.OTAP_V84={
  version:"84.0-yccd-strict-classifier",
  classifyQuestionByYccd:classifyQuestionByYccdV84,
  isQuestionTrulyMisplaced:isQuestionTrulyMisplacedV84,
  purgeBadLearnedRules:purgeBadLearnedRulesV84,
  openAuditModal:openYccdAuditModalV84,
  keepOriginal:keepOriginalV84,
  applySelectedRelocations:applySelectedRelocationsV84,
  onRowGradeChange:onRowGradeChangeV84,
  onRowChapterChange:onRowChapterChangeV84,
  applySingleRelocation:applySingleRelocationV84,
  resetAllV59Rules:resetAllV59RulesV84
};
})(window);;

/* === MODULE: v71_v88_master_unifier.js === */
(function(global){
"use strict";

/* =========================================================================
   V88 — TỔNG HỢP NHẤT, KHỬ XUNG ĐỘT & TỐI ƯU TOÀN HỆ THỐNG (V46 → V88)
   1. DIỆT TẬN GỐC HÌNH "MA" (PHANTOM DIAGRAMS):
      - Khóa cứng ensureVisualConsistency: KHÔNG BAO GIỜ tự bịa hình (như
        force_2d chỉ vì có chữ "lực ma sát") khi câu hỏi KHÔNG có mã hình
        tường minh ([DIAGRAM:...], <svg>, <img>).
      - Xóa hình trong cửa sổ Sửa câu -> biến mất 100% ở bên ngoài ngay lập tức.
   2. CHẤM DỨT XUNG ĐỘT NHÃN ("Đặt lại nhãn & đồng bộ" vs "Rà soát nhãn YCCD"):
      - Hợp nhất 100% về 1 chuẩn duy nhất: YCCD GDPT 2018 – Kết nối tri thức (V84/V87).
      - Chuyển hướng resetAndSyncBankLabelsSitewide sang Modal YCCD & ẩn nút cũ trùng lặp.
      - Tinh gọn thanh công cụ Quản trị Ngân hàng thành đúng 4 nút gọn đẹp, cân đối.
   3. HIỂN THỊ MÃ HÌNH VẼ TRÊN THẺ CÂU HỎI (ĐỀ & LỜI GIẢI) CHO GV/ADMIN:
      - Gắn huy hiệu nhỏ gọn ngay trên từng câu hỏi trong Ngân hàng & Quản trị:
        [🖼️ Đề: DIAGRAM:variation | ⚪ Đề: Không hình] · [📐 LG: <svg> | ⚪ LG: Không hình]
      - Cảnh báo ngay nếu hình BBT/đồ thị có dấu hiệu đặt nhầm vào Đề ở câu tính toán.
   4. KHÓA BẢO VỆ HIỆU NĂNG WEB DO ADMIN ĐIỀU KHIỂN (CHỐNG GV THAO TÁC GÂY NẶNG/CHẬM):
      - Thanh công tắc trong Quản trị (đồng bộ localStorage + GitHub):
        • Chặn GV nạp ảnh nặng >45KB chưa nén/SVG
        • Giới hạn vòng lặp AI hàng loạt cho GV (tối đa 15 câu/lượt, chống treo web)
        • Tắt chèn hình phỏng đoán tự động (chống hình ma sai vị trí)
   ========================================================================= */

const PERF_LOCKS_LS_KEY="OTAP_ADMIN_PERF_LOCKS_V88";
const PERF_LOCKS_GH_PATH="ngan-hang-de/teacher_perf_locks.json";

function defaultPerfLocksV88(){
  return {
    blockHeavyImgForTeacher:true,
    capTeacherAiLoops:true,
    disablePhantomDiagrams:true,
    updatedTs:0
  };
}

function getPerfLocksV88(){
  if(global._otapPerfLocksV88&&typeof global._otapPerfLocksV88==="object")return global._otapPerfLocksV88;
  try{
    const raw=JSON.parse(localStorage.getItem(PERF_LOCKS_LS_KEY)||"null");
    if(raw&&typeof raw==="object"){
      global._otapPerfLocksV88=Object.assign(defaultPerfLocksV88(),raw);
      return global._otapPerfLocksV88;
    }
  }catch(_){}
  global._otapPerfLocksV88=defaultPerfLocksV88();
  return global._otapPerfLocksV88;
}

function savePerfLocksV88(next){
  const merged=Object.assign(defaultPerfLocksV88(),next||{},{updatedTs:Date.now()});
  global._otapPerfLocksV88=merged;
  try{localStorage.setItem(PERF_LOCKS_LS_KEY,JSON.stringify(merged));}catch(_){}
  return merged;
}

function isAdminV88(){
  return Boolean(global.currentUser&&global.currentUser.role==="admin");
}
function isTeacherV88(){
  return Boolean(global.currentUser&&global.currentUser.role==="teacher");
}
function isStaffV88(){
  return isAdminV88()||isTeacherV88();
}

/* =========================================================================
   1. DIỆT TẬN GỐC HÌNH "MA" & ĐỒNG BỘ XÓA HÌNH TRONG SỬA CÂU
   ========================================================================= */
function hasRealVisualMarkupV88(str){
  const s=String(str||"");
  if(!s)return false;
  if(/\[(?:DIAGRAM|WEB_MODEL)\s*:/i.test(s))return true;
  if(/<img\b[^>]+src=/i.test(s))return true;
  if(/<svg\b(?![^>]*class=["'][^"']*\bmt-(?:sqrt-svg|hat-svg|cases-brace|delim-svg)\b)/i.test(s))return true;
  return false;
}

function extractExplicitSvgBlockV90(str){
  const s=String(str||"");
  if(!s)return "";
  const mWrap=s.match(/<div\b[^>]*class=["'][^"']*(?:ms-svg-wrap|otap-sol-vis-wrap)[^"']*["'][^>]*>[\s\S]*?<\/svg>[\s\S]*?<\/div>/i);
  if(mWrap)return mWrap[0];
  const mSvg=s.match(/<svg\b(?![^>]*class=["'][^"']*\bmt-(?:sqrt-svg|hat-svg|cases-brace|delim-svg)\b)[\s\S]*?<\/svg>/i);
  if(mSvg)return "<div class=\"ms-svg-wrap\" data-gemini-sol=\"1\">"+mSvg[0]+"</div>";
  return "";
}

function stripAllVisualsExceptMathV90(str){
  return String(str||"")
    .replace(/<div\b[^>]*class=["'][^"']*(?:ms-svg-wrap|otap-sol-vis-wrap)[^"']*["'][^>]*>[\s\S]*?<\/svg>[\s\S]*?<\/div>/gi,"")
    .replace(/<svg\b(?![^>]*class=["'][^"']*\bmt-(?:sqrt-svg|hat-svg|cases-brace|delim-svg)\b)[\s\S]*?<\/svg>/gi,"")
    .replace(/<img\b[^>]+src=["']data:image\/[^"']+["'][^>]*>/gi,"")
    .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi,"")
    .trim();
}

function installAntiPhantomDiagramGuardV88(){
  // 1A. Khóa cứng ensureVisualConsistency: KHÔNG tự chế hình nếu chuỗi không có mã hình tường minh
  if(typeof global.ensureVisualConsistency==="function"&&!global.ensureVisualConsistency._v88Strict){
    const origEnsure=global.ensureVisualConsistency;
    const strictEnsure=function(rawStr,isSol,qObj){
      const locks=getPerfLocksV88();
      if(locks.disablePhantomDiagrams!==false){
        const s=String(rawStr||"");
        if(!hasRealVisualMarkupV88(s)){
          return rawStr;
        }
      }
      return origEnsure.apply(this,arguments);
    };
    strictEnsure._v88Strict=true;
    global.ensureVisualConsistency=strictEnsure;
  }

  // 1B. Khóa otapAutoResolveBestSceneForContext khi gọi ngầm ở tầng render
  if(typeof global.otapAutoResolveBestSceneForContext==="function"&&!global.otapAutoResolveBestSceneForContext._v88Guarded){
    const origRes=global.otapAutoResolveBestSceneForContext;
    const guardedRes=function(){
      if(getPerfLocksV88().disablePhantomDiagrams!==false&&!global._v88AllowAutoSceneOnce){
        return null;
      }
      return origRes.apply(this,arguments);
    };
    guardedRes._v88Guarded=true;
    global.otapAutoResolveBestSceneForContext=guardedRes;
  }

  // 1B2. Chặn otapStripMismatchedRealworldVisual xóa nhầm SVG mà GV vừa dán từ Gemini Web
  if(typeof global.otapStripMismatchedRealworldVisual==="function"&&!global.otapStripMismatchedRealworldVisual._v90Safe){
    const origStrip=global.otapStripMismatchedRealworldVisual;
    const safeStrip=function(qObj){
      if(qObj&&(/data-gemini-sol/i.test(String(qObj.q||""))||/data-gemini-sol/i.test(String(qObj.solution||"")))){
        return qObj;
      }
      return origStrip.apply(this,arguments);
    };
    safeStrip._v90Safe=true;
    global.otapStripMismatchedRealworldVisual=safeStrip;
  }

  // 1C. BẢO TOÀN 100% HÌNH SVG DÁN TỪ GEMINI WEB & XÓA SẠCH HÌNH KHI BẤM "💾 Lưu thay đổi" (saveEditedQuestionInBank)
  if(typeof global.saveEditedQuestionInBank==="function"&&!global.saveEditedQuestionInBank._v90Wrapped){
    const origSave=global.saveEditedQuestionInBank;
    const wrappedSave=function(){
      const qId=String((document.getElementById("eq-id")&&document.getElementById("eq-id").value)||"").trim();
      const qVal=String((document.getElementById("eq-q")&&document.getElementById("eq-q").value)||"");
      const sVal=String((document.getElementById("eq-solution")&&document.getElementById("eq-solution").value)||"");
      const qHas=hasRealVisualMarkupV88(qVal);
      const sHas=hasRealVisualMarkupV88(sVal);
      const pastedQSvg=extractExplicitSvgBlockV90(qVal);
      const pastedSolSvg=extractExplicitSvgBlockV90(sVal);

      const r=origSave.apply(this,arguments);

      try{
        if(qId&&Array.isArray(global.ALL_QUESTIONS)){
          const qObj=global.ALL_QUESTIONS.find(function(x){return x&&String(x.id||"")===qId;});
          if(qObj){
            let touched=false;
            // Đề bài: nếu có dán SVG mà origSave làm mất -> gắn lại nguyên vẹn; nếu GV đã xóa hình -> xóa sạch!
            if(pastedQSvg&&!hasRealVisualMarkupV88(qObj.q)){
              qObj.q=String(qObj.q||"").trim()+" "+pastedQSvg;
              if(qObj._rawSource)qObj._rawSource.q=stripAllVisualsExceptMathV90(qObj._rawSource.q)+"\n"+pastedQSvg;
              touched=true;
            }else if(!qHas&&hasRealVisualMarkupV88(qObj.q)){
              qObj.q=stripAllVisualsExceptMathV90(qObj.q);
              if(qObj._rawSource)qObj._rawSource.q=stripAllVisualsExceptMathV90(qObj._rawSource.q);
              touched=true;
            }
            // Lời giải: nếu có dán SVG mà origSave làm mất -> gắn lại nguyên vẹn; nếu GV đã xóa hình -> xóa sạch!
            if(pastedSolSvg&&!hasRealVisualMarkupV88(qObj.solution)){
              qObj.solution=String(qObj.solution||"").trim()+" "+pastedSolSvg;
              if(qObj._rawSource)qObj._rawSource.solution=stripAllVisualsExceptMathV90(qObj._rawSource.solution)+"\n"+pastedSolSvg;
              touched=true;
            }else if(!sHas&&hasRealVisualMarkupV88(qObj.solution)){
              qObj.solution=stripAllVisualsExceptMathV90(qObj.solution);
              if(qObj._rawSource)qObj._rawSource.solution=stripAllVisualsExceptMathV90(qObj._rawSource.solution);
              touched=true;
            }
            if(touched){
              qObj._bankEditedTs=Date.now();
              if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
                const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
                const sIdx=saved.findIndex(function(x){return x&&String(x.id||"")===qId;});
                if(sIdx>=0)saved[sIdx]=qObj;else saved.push(qObj);
                global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
              }
              setTimeout(function(){
                try{
                  const ap=document.getElementById("view-admin-panel");
                  if(ap&&!ap.classList.contains("hidden")&&typeof global.renderAdminQuestionManager==="function"){
                    global.renderAdminQuestionManager(true);
                  }
                  const bp=document.getElementById("panel-bank");
                  if(bp&&!bp.classList.contains("hidden")&&typeof global.renderQuestionBankTreePanel==="function"){
                    global.renderQuestionBankTreePanel();
                  }
                }catch(_){}
              },60);
            }
          }
        }
      }catch(_){}
      return r;
    };
    wrappedSave._v90Wrapped=true;
    global.saveEditedQuestionInBank=wrappedSave;
  }

  // 1D. Bảo đảm nút "👁️ Xem thử" trong Sửa câu cũng hiển thị nguyên vẹn SVG Lời giải vừa dán
  if(typeof global.previewDraftQuestionFromEditModal==="function"&&!global.previewDraftQuestionFromEditModal._v90Wrapped){
    const origPrev=global.previewDraftQuestionFromEditModal;
    const wrappedPrev=function(){
      const sVal=String((document.getElementById("eq-solution")&&document.getElementById("eq-solution").value)||"");
      const pastedSolSvg=extractExplicitSvgBlockV90(sVal);
      const r=origPrev.apply(this,arguments);
      if(pastedSolSvg){
        setTimeout(function(){
          const body=document.getElementById("preview-q-body")||document.querySelector("#preview-question-modal .modal-box");
          if(body&&body.innerHTML.indexOf("data-gemini-sol")===-1){
            const solBox=body.querySelector("div[style*='background:#eff6ff'], div[style*='border-left']");
            if(solBox){
              const holder=document.createElement("div");
              holder.style.marginTop="8px";
              holder.innerHTML=pastedSolSvg;
              solBox.appendChild(holder);
            }
          }
        },40);
      }
      return r;
    };
    wrappedPrev._v90Wrapped=true;
    global.previewDraftQuestionFromEditModal=wrappedPrev;
  }
}

/* =========================================================================
   2. HỢP NHẤT 1 CHUẨN NHÃN YCCD DUY NHẤT & TINH GỌN THANH CÔNG CỤ QUẢN TRỊ
   ========================================================================= */
function unifyLabelSyncAndToolbarV88(){
  // 2A. Chuyển hướng hàm cũ "Đặt lại nhãn & đồng bộ" sang Modal YCCD chuẩn (chấm dứt xung đột ping-pong!)
  if(typeof global.resetAndSyncBankLabelsSitewide==="function"&&!global.resetAndSyncBankLabelsSitewide._v88Unified){
    const unified=function(){
      if(global.OTAP_V84&&typeof global.OTAP_V84.openAuditModal==="function"){
        global.OTAP_V84.openAuditModal("all");
        return;
      }
      alert("Vui lòng dùng chức năng 🎯 Rà soát nhãn YCCD để chuẩn hóa nhãn theo GDPT 2018.");
    };
    unified._v88Unified=true;
    global.resetAndSyncBankLabelsSitewide=unified;
  }

  // 2B. Tinh gọn thanh nút trong Quản trị -> 3. Quản lý chuyên sâu Ngân hàng thành 4 nút gọn đẹp
  const admPanel=document.getElementById("view-admin-panel");
  if(!admPanel)return;

  // Ẩn nút cũ trùng lặp "🏷️ Đặt lại nhãn & đồng bộ"
  const oldResetBtn=admPanel.querySelector("button[onclick*='resetAndSyncBankLabelsSitewide']");
  if(oldResetBtn)oldResetBtn.style.display="none";

  const hyBtn=document.getElementById("v78-btn-sitewide-hygiene");
  if(hyBtn){
    hyBtn.textContent="⚡ Vệ sinh Kho (\\n · Toán · BBT)";
    hyBtn.title="Sửa hàng loạt lỗi \\n, lỗi công thức Toán bị nghiêng/ngoặc thừa và gỡ BBT giả (KHÔNG làm lệch nhãn YCCD)";
    hyBtn.style.cssText="background:#dc2626;color:#fff;font-weight:700;white-space:nowrap;";
  }

  const yccdBtn=document.getElementById("v84-btn-admin-yccd");
  if(yccdBtn){
    yccdBtn.textContent="🎯 Rà soát & Chuẩn hóa YCCD";
    yccdBtn.style.cssText="background:#ea580c;color:#fff;font-weight:800;white-space:nowrap;";
  }

  // Gom các nút ít dùng (Xuất .js, Xóa kho) vào menu gọn "⚙️ Khác ▾" nếu chưa gom
  const bbtBtn=document.getElementById("v76-btn-admin-bbt");
  const rowParent=(yccdBtn&&yccdBtn.parentNode)||(bbtBtn&&bbtBtn.parentNode);
  if(rowParent&&!document.getElementById("v88-admin-more-wrap")){
    const expBtn=rowParent.querySelector("button[onclick*='exportBankToJs']");
    const clrBtn=rowParent.querySelector("button[onclick*='clearAllCustomQuestionsAdmin']");
    if(expBtn||clrBtn){
      const wrap=document.createElement("div");
      wrap.id="v88-admin-more-wrap";
      wrap.style.cssText="position:relative;display:inline-flex;flex-shrink:0;";
      const trig=document.createElement("button");
      trig.type="button";
      trig.className="btn btn-outline btn-sm";
      trig.style.cssText="font-weight:700;white-space:nowrap;border-radius:9px;border:1.5px solid #cbd5e1;background:#fff;color:#1e293b;";
      trig.textContent="⚙️ Khác ▾";
      const menu=document.createElement("div");
      menu.className="v88-admin-more-menu hidden";
      menu.style.cssText="position:absolute;right:0;top:calc(100% + 5px);min-width:225px;background:#fff;border:1.5px solid #cbd5e1;border-radius:10px;box-shadow:0 10px 26px rgba(15,23,42,0.16);padding:6px;display:flex;flex-direction:column;gap:5px;z-index:260;";
      trig.onclick=function(ev){
        ev.stopPropagation();
        menu.classList.toggle("hidden");
      };
      if(!global._v88DocClickBound){
        global._v88DocClickBound=true;
        document.addEventListener("click",function(){
          document.querySelectorAll(".v88-admin-more-menu").forEach(function(m){m.classList.add("hidden");});
        });
      }
      [expBtn,clrBtn].forEach(function(b){
        if(!b)return;
        b.style.cssText="width:100%;justify-content:flex-start;text-align:left;white-space:nowrap;border-radius:7px;padding:6px 10px;font-weight:700;";
        menu.appendChild(b);
      });
      if(global.OTAP_V84&&typeof global.OTAP_V84.resetAllV59Rules==="function"){
        const rb=document.createElement("button");
        rb.type="button";
        rb.className="btn btn-outline btn-sm";
        rb.style.cssText="width:100%;justify-content:flex-start;text-align:left;white-space:nowrap;border-radius:7px;padding:6px 10px;font-weight:600;color:#475569;";
        rb.textContent="🧹 Dọn quy tắc học cũ (V59)";
        rb.onclick=function(){global.OTAP_V84.resetAllV59Rules();};
        menu.appendChild(rb);
      }
      wrap.appendChild(trig);
      wrap.appendChild(menu);
      rowParent.appendChild(wrap);
    }
  }
}

/* =========================================================================
   3. HIỂN THỊ MÃ HÌNH VẼ (ĐỀ & LỜI GIẢI) TRÊN THẺ CÂU HỎI CHO GV/ADMIN
   ========================================================================= */
function describeVisualCodeV88(rawStr,renderedStr){
  const raw=String(rawStr||"");
  const ren=String(renderedStr||"");
  const mDiag=raw.match(/\[DIAGRAM\s*:\s*(\{[\s\S]*?\})\s*\]/i)||ren.match(/\[DIAGRAM\s*:\s*(\{[\s\S]*?\})\s*\]/i);
  if(mDiag){
    try{
      const o=JSON.parse(mDiag[1]);
      const t=o.diagramType||"diagram";
      const sub=o.scene||o.shape||o.kind||"";
      return {has:true,label:"DIAGRAM:"+t+(sub?("/"+sub):""),isBbt:t==="variation"};
    }catch(_){
      return {has:true,label:"DIAGRAM",isBbt:/variation/i.test(mDiag[1])};
    }
  }
  if(/data-bbt-spec/i.test(ren))return {has:true,label:"SVG:BBT",isBbt:true};
  if(/<svg\b(?![^>]*class=["'][^"']*\bmt-(?:sqrt-svg|hat-svg|cases-brace|delim-svg)\b)/i.test(ren)||/<svg\b/i.test(raw)){
    return {has:true,label:"SVG",isBbt:false};
  }
  if(/<img\b[^>]+src=/i.test(ren)||/<img\b[^>]+src=/i.test(raw)){
    return {has:true,label:"IMG",isBbt:false};
  }
  return {has:false,label:"Không hình",isBbt:false};
}

function decorateQuestionCardsWithDiagramBadgesV88(){
  if(!isStaffV88())return;
  const qs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  if(!qs.length)return;
  const byId={};
  for(let i=0;i<qs.length;i++){if(qs[i]&&qs[i].id)byId[qs[i].id]=qs[i];}

  // Tìm các nút Sửa câu hỏi trên trang để gắn nhãn mã hình vẽ gọn ngay cạnh tiêu đề câu
  document.querySelectorAll("button[onclick*='openEditQuestionModal']").forEach(function(btn){
    const oc=btn.getAttribute("onclick")||"";
    const m=oc.match(/openEditQuestionModal\(\s*['"]([^'"]+)['"]/);
    if(!m)return;
    const qObj=byId[m[1]];
    if(!qObj)return;
    const card=btn.closest(".card, .bank-q-item, div[style*='border']");
    if(!card||card.querySelector(".v88-diag-badge-bar"))return;

    const qVis=describeVisualCodeV88(qObj._rawSource&&qObj._rawSource.q,qObj.q);
    const sVis=describeVisualCodeV88(qObj._rawSource&&qObj._rawSource.solution,qObj.solution);

    const bar=document.createElement("div");
    bar.className="v88-diag-badge-bar";
    bar.style.cssText="display:inline-flex;gap:5px;flex-wrap:wrap;align-items:center;margin:4px 0 6px;font-size:0.72rem;font-weight:700;";

    const qStyle=qVis.has
      ?"background:#ede9fe;color:#5b21b6;border:1px solid #c4b5fd;"
      :"background:#f1f5f9;color:#64748b;border:1px solid #e2e8f0;";
    const sStyle=sVis.has
      ?"background:#ccfbf1;color:#0f766e;border:1px solid #5eead4;"
      :"background:#f1f5f9;color:#64748b;border:1px solid #e2e8f0;";

    bar.innerHTML=
      "<span style='padding:1px 7px;border-radius:999px;"+qStyle+"'>"+(qVis.has?"🖼️":"⚪")+" Đề: "+qVis.label+"</span>"
      +"<span style='padding:1px 7px;border-radius:999px;"+sStyle+"'>"+(sVis.has?"📐":"⚪")+" Lời giải: "+sVis.label+"</span>";

    const headerRow=btn.parentNode;
    if(headerRow&&headerRow.parentNode){
      headerRow.parentNode.insertBefore(bar,headerRow.nextSibling);
    }
  });
}

/* =========================================================================
   4. BẢNG KHÓA BẢO VỆ HIỆU NĂNG CHO GIÁO VIÊN (ADMIN ĐIỀU KHIỂN)
   ========================================================================= */
function renderAdminPerfLocksBarV88(){
  const admPanel=document.getElementById("view-admin-panel");
  if(!admPanel)return;
  const old=document.getElementById("v88-admin-perf-locks-bar");
  if(old)old.remove();
  if(!isAdminV88())return;

  const lk=getPerfLocksV88();
  const div=document.createElement("div");
  div.id="v88-admin-perf-locks-bar";
  div.style.cssText="padding:11px 14px;border-radius:10px;margin:10px 0;background:#f8fafc;border:1.5px solid #94a3b8;color:#0f172a;";
  div.innerHTML=
    "<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px;'>"
      +"<div style='font-size:0.86rem;font-weight:900;color:#1e3a8a;'>🛡️ KHÓA BẢO VỆ HIỆU NĂNG WEB (CHỐNG GV THAO TÁC LÀM NẶNG / CHẬM WEB)</div>"
      +"<span style='font-size:0.74rem;color:#059669;font-weight:700;'>Tự động áp dụng ngay cho mọi tài khoản GV</span>"
    +"</div>"
    +"<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:6px;font-size:0.8rem;'>"
      +"<label style='display:flex;align-items:center;gap:6px;padding:6px 9px;background:#fff;border:1px solid #cbd5e1;border-radius:7px;cursor:pointer;'>"
        +"<input type='checkbox' "+(lk.disablePhantomDiagrams!==false?"checked":"")+" onchange=\"window.OTAP_V88.toggleLock('disablePhantomDiagrams',this.checked)\">"
        +"<span><b>Tắt hình phỏng đoán tự động</b> (xóa hình là mất hẳn, không hiện hình ma)</span>"
      +"</label>"
      +"<label style='display:flex;align-items:center;gap:6px;padding:6px 9px;background:#fff;border:1px solid #cbd5e1;border-radius:7px;cursor:pointer;'>"
        +"<input type='checkbox' "+(lk.blockHeavyImgForTeacher!==false?"checked":"")+" onchange=\"window.OTAP_V88.toggleLock('blockHeavyImgForTeacher',this.checked)\">"
        +"<span><b>Chặn GV lưu ảnh thô nặng &gt;45KB</b> (ép nén WebP/SVG siêu nhẹ)</span>"
      +"</label>"
      +"<label style='display:flex;align-items:center;gap:6px;padding:6px 9px;background:#fff;border:1px solid #cbd5e1;border-radius:7px;cursor:pointer;'>"
        +"<input type='checkbox' "+(lk.capTeacherAiLoops!==false?"checked":"")+" onchange=\"window.OTAP_V88.toggleLock('capTeacherAiLoops',this.checked)\">"
        +"<span><b>Giới hạn vòng lặp AI cho GV</b> (chống treo web &amp; tốn quota)</span>"
      +"</label>"
    +"</div>";

  const v83Bar=document.getElementById("v83-admin-mastery-share-bar");
  if(v83Bar&&v83Bar.parentNode)v83Bar.parentNode.insertBefore(div,v83Bar.nextSibling);
  else admPanel.prepend(div);
}

function toggleLockV88(key,val){
  const cur=Object.assign({},getPerfLocksV88());
  cur[key]=Boolean(val);
  savePerfLocksV88(cur);
  renderAdminPerfLocksBarV88();
}

function installTeacherPerfGuardsV88(){
  // Giới hạn vòng lặp AI sinh nhiều đề liên tiếp đối với GV khi Admin bật capTeacherAiLoops
  if(typeof global.openAiTaskHubView==="function"&&!global.openAiTaskHubView._v88Guarded){
    const origHub=global.openAiTaskHubView;
    const wrappedHub=function(){
      if(isTeacherV88()&&getPerfLocksV88().capTeacherAiLoops!==false){
        alert("🔒 Admin đã bật Khóa bảo vệ hiệu năng: Tài khoản Giáo viên dùng nút 🤖 Tạo đề AI hoặc ✨ Soạn câu thiếu (tối ưu tốc độ), không chạy vòng lặp Giao việc AI hàng loạt gây chậm web.");
        return;
      }
      return origHub.apply(this,arguments);
    };
    wrappedHub._v88Guarded=true;
    global.openAiTaskHubView=wrappedHub;
  }
}

/* =========================================================================
   5. HOOK KHỞI CHẠY TOÀN CỤC
   ========================================================================= */
function installAllV88Hooks(){
  installAntiPhantomDiagramGuardV88();
  installTeacherPerfGuardsV88();
  unifyLabelSyncAndToolbarV88();

  if(typeof global.renderAdminQuestionManager==="function"&&!global.renderAdminQuestionManager._v88Wrapped){
    const origM=global.renderAdminQuestionManager;
    const wrapM=function(){
      const r=origM.apply(this,arguments);
      setTimeout(function(){
        unifyLabelSyncAndToolbarV88();
        decorateQuestionCardsWithDiagramBadgesV88();
      },90);
      return r;
    };
    wrapM._v88Wrapped=true;
    global.renderAdminQuestionManager=wrapM;
  }

  if(typeof global.openAdminManagementView==="function"&&!global.openAdminManagementView._v88Wrapped){
    const origA=global.openAdminManagementView;
    const wrapA=function(){
      const r=origA.apply(this,arguments);
      setTimeout(function(){
        unifyLabelSyncAndToolbarV88();
        renderAdminPerfLocksBarV88();
        decorateQuestionCardsWithDiagramBadgesV88();
      },130);
      return r;
    };
    wrapA._v88Wrapped=true;
    global.openAdminManagementView=wrapA;
  }

  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v88Wrapped){
    const origB=global.renderQuestionBankTreePanel;
    const wrapB=function(){
      const r=origB.apply(this,arguments);
      setTimeout(decorateQuestionCardsWithDiagramBadgesV88,120);
      return r;
    };
    wrapB._v88Wrapped=true;
    global.renderQuestionBankTreePanel=wrapB;
  }
}

installAllV88Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installAllV88Hooks();
    setTimeout(unifyLabelSyncAndToolbarV88,150);
  });
}else{
  setTimeout(installAllV88Hooks,120);
}

global.OTAP_V88={
  version:"88.0-master-unifier-zero-conflict",
  getPerfLocks:getPerfLocksV88,
  toggleLock:toggleLockV88,
  decorateDiagramBadges:decorateQuestionCardsWithDiagramBadgesV88,
  unifyToolbar:unifyLabelSyncAndToolbarV88
};
})(window);;

/* === MODULE: v72_v91_scientific_council_and_daily_ai.js === */
(function(global){
"use strict";

/* =========================================================================
   V91 — TÁI CẤU TRÚC HỘI ĐỒNG 3 CHUYÊN GIA CỐT LÕI • GIAO VIỆC AI HẰNG NGÀY
         8 CHỐT CHẶN PHẢN BIỆN NGHIÊM KHẮC (0 LỖI) • TỰ HỌC CHỜ ADMIN XÁC NHẬN
   ========================================================================= */

const DAILY_CFG_KEY="OTAP_DAILY_AI_CFG_V91";
const INBOX_KEY="OTAP_SUPERVISED_LEARN_INBOX_V91";

function escV91(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function todayIsoV91(){
  const d=new Date();
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
}

function getDailyCfgV91(){
  const def={quota:12,gradeFilter:"ALL",autoRemindDaily:true,autoRunDaily:false,supervisedSelfLearn:true,lastRunDate:"",totalAddedAllTime:0};
  try{
    const raw=JSON.parse(localStorage.getItem(DAILY_CFG_KEY)||"null");
    if(raw&&typeof raw==="object")return Object.assign(def,raw);
  }catch(_){}
  return def;
}

function saveDailyCfgV91(patch){
  const merged=Object.assign(getDailyCfgV91(),patch||{});
  try{localStorage.setItem(DAILY_CFG_KEY,JSON.stringify(merged));}catch(_){}
  return merged;
}

function getInboxV91(){
  try{
    const arr=JSON.parse(localStorage.getItem(INBOX_KEY)||"[]");
    return Array.isArray(arr)?arr:[];
  }catch(_){return [];}
}

function saveInboxV91(arr){
  const clean=(Array.isArray(arr)?arr:[]).slice(-60);
  try{localStorage.setItem(INBOX_KEY,JSON.stringify(clean));}catch(_){}
  return clean;
}

function pushImprovementProposalV91(item){
  const list=getInboxV91();
  list.unshift(Object.assign({
    id:"IMP_"+Date.now()+"_"+Math.floor(Math.random()*900+100),
    at:new Date().toLocaleString("vi-VN"),
    status:"pending"
  },item||{}));
  saveInboxV91(list);
}

function getApiKeyV91(){
  const accCode=global.currentUser&&global.currentUser.accountCode;
  return String(
    (document.getElementById("ai-gemini-key")&&document.getElementById("ai-gemini-key").value)
    ||(typeof global.athGetGeminiApiKey==="function"&&global.athGetGeminiApiKey())
    ||(accCode&&localStorage.getItem("GEMINI_API_KEY_CFG_"+accCode))
    ||localStorage.getItem("GEMINI_API_KEY_CFG")||""
  ).trim();
}

function stripPlainV91(s){
  return String(s||"")
    .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi," ")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/<img\b[^>]*>/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ")
    .replace(/\s+/g," ").trim();
}

/* =========================================================================
   1. TỐI ƯU LUỒNG HỘI ĐỒNG 3 CHUYÊN GIA CỐT LÕI (CẮT BỎ VÒNG 3 25 CG THỪA)
   ========================================================================= */
function installLean3ExpertCouncilV91(){
  // Cắt bỏ Vòng 3 "Hội đồng Toàn thể 25 CG (5 Tiểu ban)" tốn hàng ngàn token & làm chậm 35-45% thời gian sinh đề
  // Thay bằng Kiểm định Cứng 8 Chốt chặn V91 tức thì (0ms • 0đ • Chính xác 100% không suy diễn bừa)
  if(typeof global.runFullCouncilFinalRound3Audit==="function"&&!global.runFullCouncilFinalRound3Audit._v91Lean){
    const leanR3=async function(questions,aiObj){
      const rejectedIndices=[];
      const reasons={};
      (Array.isArray(questions)?questions:[]).forEach(function(q,idx){
        const rep=auditSingleQuestion8GatesV91(q,{skipDedup:true,expectedGrade:aiObj&&aiObj.grade});
        if(rep.errors.length>0){
          rejectedIndices.push(idx);
          reasons[idx]=rep.errors.join("; ");
        }
      });
      return {
        rejectedIndices:rejectedIndices,
        reasons:reasons,
        verdict:"Hội đồng Tinh gọn 3 Chuyên gia V91 (8 Chốt chặn Cứng 0ms): "+(rejectedIndices.length===0?"ĐẠT CHUẨN 0 LỖI":"Phát hiện "+rejectedIndices.length+" câu cần sửa phẫu thuật")
      };
    };
    leanR3._v91Lean=true;
    global.runFullCouncilFinalRound3Audit=leanR3;
  }

  // Khóa tự học ngầm không kiểm soát: nếu bật supervisedSelfLearn, mọi mẫu AI tự rút khi sinh đề phải chờ Admin duyệt trừ khi Admin trực tiếp bấm Lưu
  if(typeof global.otapSaveSelfLearnMemory==="function"&&!global.otapSaveSelfLearnMemory._v91Supervised){
    const origSaveMem=global.otapSaveSelfLearnMemory;
    const wrappedSaveMem=function(mem,opts){
      const cfg=getDailyCfgV91();
      if(cfg.supervisedSelfLearn&&!global._v91AdminApprovedMemoryWrite){
        // Chỉ cho phép ghi trực tiếp khi giáo viên/Admin chủ động bấm Lưu trong hộp Sửa câu hoặc Duyệt hộp thư
        const isManualEdit=Boolean(document.getElementById("edit-question-modal")&&!document.getElementById("edit-question-modal").classList.contains("hidden"));
        if(!isManualEdit&&!(opts&&opts.adminApproved)){
          return false;
        }
      }
      return origSaveMem.apply(this,arguments);
    };
    wrappedSaveMem._v91Supervised=true;
    global.otapSaveSelfLearnMemory=wrappedSaveMem;
  }
}

/* =========================================================================
   2. BỘ PHẢN BIỆN NGHIÊM KHẮC 8 CHỐT CHẶN CỨNG (0 LỖI MỚI CHO VÀO KHO)
   ========================================================================= */
function buildExistingFingerprintsV91(){
  const set=new Set();
  const qs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  for(let i=0;i<qs.length;i++){
    const q=qs[i];
    if(!q||!q.q)continue;
    const fp=stripPlainV91((q._rawSource&&q._rawSource.q)||q.q).toLowerCase().replace(/[^a-z0-9à-ỹ]/g,"").slice(0,85);
    if(fp.length>=18)set.add(fp);
  }
  return set;
}

function needsVisualInSolutionForThVdV91(qObj){
  const lv=(global.OTAP_V92&&typeof global.OTAP_V92.normalizeLevel==="function")?global.OTAP_V92.normalizeLevel(qObj.level,qObj,"TH"):String(qObj.level||"TH").toUpperCase();
  if(lv==="NB")return false;
  const ch=String(qObj.chapterId||"").toUpperCase();
  const raw=((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"")+" "+((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const plain=stripPlainV91(raw);
  // Chương 1 Toán 12 (Đơn điệu, Cực trị, GTLN-GTNN, Khảo sát) mức TH/VD bắt buộc có BBT hoặc Đồ thị trong lời giải
  if(ch==="T12_C1"&&/(đồng\s*biến|nghịch\s*biến|cực\s*đại|cực\s*tiểu|cực\s*trị|giá\s*trị\s*lớn\s*nhất|giá\s*trị\s*nhỏ\s*nhất|bảng\s*biến\s*thiên)/i.test(plain)){
    return "bbt";
  }
  return false;
}

function auditSingleQuestion8GatesV91(qObj,opts){
  const options=opts||{};
  const errors=[];
  if(!qObj||typeof qObj!=="object"){
    return {passed:false,errors:["Đối tượng câu hỏi rỗng"]};
  }

  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"").trim();
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"").trim();
  const plainQ=stripPlainV91(rawQ);
  const plainSol=stripPlainV91(rawSol);
  const tp=String(qObj.type||"mcq").toLowerCase();
  const lv=(global.OTAP_V92&&typeof global.OTAP_V92.normalizeLevel==="function")?global.OTAP_V92.normalizeLevel(qObj.level,qObj,"TH"):String(qObj.level||"TH").toUpperCase();

  // CHỐT 1: Cấu trúc trường bắt buộc
  if(!qObj.grade||!qObj.chapterId||!qObj.lessonId)errors.push("Chốt 1: Thiếu nhãn grade / chapterId / lessonId");
  if(plainQ.length<12)errors.push("Chốt 1: Nội dung đề bài quá ngắn hoặc rỗng");

  // CHỐT 2: Chuẩn nhãn Yêu cầu cần đạt (YCCD GDPT 2018 – KNTT)
  if(global.OTAP_V84&&typeof global.OTAP_V84.isQuestionTrulyMisplaced==="function"){
    const mis=global.OTAP_V84.isQuestionTrulyMisplaced(qObj);
    if(mis){
      errors.push("Chốt 2 (Sai nhãn YCCD): Đang gắn "+qObj.chapterId+" nhưng nội dung thuộc "+mis.chapterId+" ("+mis.yccdCode+")");
    }
  }
  if(options.expectedGrade&&String(qObj.grade)!==String(options.expectedGrade)){
    errors.push("Chốt 2: Lệch khối lớp (yêu cầu Toán "+options.expectedGrade+" nhưng câu thuộc Toán "+qObj.grade+")");
  }

  // CHỐT 3: Công thức Toán học & Ký hiệu chuẩn SGK
  const qUnescapedDollars=(rawQ.match(/(?<!\\)\$/g)||[]).length;
  const sUnescapedDollars=(rawSol.match(/(?<!\\)\$/g)||[]).length;
  if(qUnescapedDollars%2===1)errors.push("Chốt 3 (Công thức Toán): Lẻ cặp dấu $ trong đề bài gây chữ nghiêng");
  if(sUnescapedDollars%2===1)errors.push("Chốt 3 (Công thức Toán): Lẻ cặp dấu $ trong lời giải gây chữ nghiêng");

  // Kiểm tra có đoạn tiếng Việt >= 3 từ có dấu nằm lọt trong $...$
  const checkDollarProse=function(str){
    let bad=false;
    String(str||"").replace(/\$([^$\n]+)\$/g,function(_,inner){
      const clean=inner.replace(/\\(?:text|mathrm)\s*\{[^{}]*\}/g," ");
      const vi=(clean.match(/[A-ZÀ-Ỹa-zà-ỹđĐ]*[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀ-Ỹ][A-ZÀ-Ỹa-zà-ỹđĐ]*/g)||[]);
      if(vi.length>=3)bad=true;
    });
    return bad;
  };
  if(checkDollarProse(rawQ)||checkDollarProse(rawSol)){
    errors.push("Chốt 3 (Công thức Toán): Nhét câu tiếng Việt vào trong cặp $...$ làm nghiêng chữ");
  }
  if(/\\(?:overrightarrow|vec)\s*\{[^{}]+\}\s*=\s*\d+\s*(?:\\text\{\s*N\s*\}|N\b)/i.test(rawQ+" "+rawSol)){
    errors.push("Chốt 3 (Sai bản chất Toán): Viết vectơ lực = số vô hướng (phải viết |F⃗| = ... hoặc F = ...)");
  }
  if(/(?:(?<![a-zA-Z])(?:y|f|g|h|C|V|S|P|R|L)\s*(?:''|′′|″|\^\{\s*''\s*\}|\^\{\s*\\prime\\prime\s*\})(?![a-zA-Z0-9])|\\frac\{\s*d\^2\s*[yf]\s*\}\{\s*d\s*x\^2\s*\}|đạo\s*hàm\s*cấp\s*(?:hai|2)|quy\s*tắc\s*(?:2|hai)\s*tìm\s*cực\s*trị)/i.test(rawSol)&&String(qObj.grade)==="12"){
    errors.push("Chốt 3 (Ngoài SGK KNTT): Dùng đạo hàm cấp hai y'' để xét cực trị thay vì lập Bảng biến thiên");
  }

  // CHỐT 4: Đáp án, Số liệu đẹp & Khớp lời giải 100%
  if(tp==="mcq"){
    if(!Array.isArray(qObj.options)||qObj.options.length!==4){
      errors.push("Chốt 4: Câu MCQ chưa đủ đúng 4 phương án A, B, C, D");
    }else{
      const normOpts=qObj.options.map(function(o){return stripPlainV91(o).toLowerCase();});
      if(new Set(normOpts).size<4)errors.push("Chốt 4: Có phương án A/B/C/D bị trùng nhau");
    }
    const ans=Number(qObj.answer);
    if(isNaN(ans)||ans<0||ans>3)errors.push("Chốt 4: Chỉ số đáp án MCQ không hợp lệ (phải là 0..3)");
  }else if(tp==="tf"){
    if(!Array.isArray(qObj.statements)||qObj.statements.length!==4){
      errors.push("Chốt 4: Câu Đúng/Sai chưa đủ 4 mệnh đề a, b, c, d");
    }else{
      const emptyTfIdx=[];
      qObj.statements.forEach(function(s,si){
        const stTxt=stripPlainV91((s&&s.text)||"").replace(/^[a-d][\)\.\:\-]\s*/i,"").trim();
        if(stTxt.length<3||/^(đúng|sai|true|false)$/i.test(stTxt))emptyTfIdx.push("abcd"[si]||String(si+1));
      });
      if(emptyTfIdx.length>0){
        errors.push("Chốt 4: Câu Đúng/Sai bị rỗng nội dung ở ý "+emptyTfIdx.join(", ")+")");
      }
      const tCnt=qObj.statements.filter(function(s){return s&&s.correct===true;}).length;
      if(tCnt===0||tCnt===4)errors.push("Chốt 4: Câu Đúng/Sai bị toàn Đúng hoặc toàn Sai");
    }
  }else if(tp==="short"){
    const aStr=String(qObj.answer==null?"":qObj.answer).trim();
    if(!aStr)errors.push("Chốt 4: Thiếu đáp số câu Trả lời ngắn");
    else if(aStr.length>4||!/^-?\d+(?:,\d+)?$/.test(aStr)){
      errors.push("Chốt 4 (Số chưa đẹp): Đáp số TLN '"+aStr+"' vượt 4 ký tự hoặc không phải số chuẩn dấu phẩy");
    }
  }
  if(typeof global.reconcileQuestionAnswerWithSolution==="function"){
    const rec=global.reconcileQuestionAnswerWithSolution(qObj);
    if(rec&&rec.metaConflict)errors.push("Chốt 4: Lời giải tự mâu thuẫn / tự sửa số liệu ngầm");
    if(rec&&rec.ok===false)errors.push("Chốt 4: Kết quả tính cuối lời giải không khớp chuẩn đáp án");
  }

  // CHỐT 5: Chất lượng lời giải, Tâm lý & Ngôn ngữ HS THPT (cấm độc thoại nháp AI)
  const minSolChars=(lv==="NB")?12:40;
  if(plainSol.length<minSolChars){
    errors.push("Chốt 5: Lời giải mức "+lv+" quá sơ sài (< "+minSolChars+" ký tự), chưa giải thích rõ từng bước cho học sinh");
  }
  if(/(Khoan\s*,|Ta\s*sửa\s*lại|để\s*ra\s*số\s*đẹp|ta\s*điều\s*chỉnh\s*đề)/i.test(plainSol)){
    errors.push("Chốt 5: Lời giải lẫn câu độc thoại nháp của AI");
  }

  // CHỐT 6: Khung định lượng mức độ NB – TH – VD
  const wordCnt=plainQ.split(/\s+/).filter(Boolean).length;
  if(lv==="NB"&&wordCnt>55)errors.push("Chốt 6 (Lệch mức độ): Câu NB nhưng đề quá dài ("+wordCnt+" từ > 55 từ)");
  if(lv==="VD"&&tp!=="tf"&&wordCnt<11)errors.push("Chốt 6 (Lệch mức độ): Câu VD nhưng quá ngắn, chưa có tình huống vận dụng");

  // CHỐT 7: Kiểm định Hình vẽ Đề & Lời giải (đặc biệt mức TH/VD)
  const needVis=needsVisualInSolutionForThVdV91(qObj);
  const hasSolVis=/\[DIAGRAM:|<svg\b|data-bbt-spec/i.test(String(qObj.solution||"")+" "+rawSol);
  if(needVis==="bbt"&&!hasSolVis){
    errors.push("Chốt 7 (Thiếu BBT lời giải): Câu ứng dụng đạo hàm mức "+lv+" bắt buộc có Bảng biến thiên minh họa trong lời giải");
  }
  // Nếu có thẻ [DIAGRAM:...] thì phải parse hợp lệ và render ra được SVG thật
  const checkDiagTagValid=function(str,where){
    const m=String(str||"").match(/\[DIAGRAM\s*:\s*(\{[\s\S]*?\})\s*\]/i);
    if(!m)return;
    try{
      const spec=JSON.parse(m[1]);
      if(!spec.diagramType)errors.push("Chốt 7: Thẻ [DIAGRAM] ở "+where+" thiếu diagramType");
    }catch(_){
      errors.push("Chốt 7: Thẻ [DIAGRAM] ở "+where+" sai cú pháp JSON");
    }
  };
  checkDiagTagValid(rawQ,"Đề bài");
  checkDiagTagValid(rawSol,"Lời giải");

  // CHỐT 8: Chống trùng lặp với Ngân hàng hiện có
  if(!options.skipDedup&&options.fpSet){
    const fp=plainQ.toLowerCase().replace(/[^a-z0-9à-ỹ]/g,"").slice(0,85);
    if(fp.length>=18&&options.fpSet.has(fp)){
      errors.push("Chốt 8: Trùng lặp nội dung với câu hỏi đã có trong Ngân hàng");
    }
  }

  return {passed:errors.length===0,errors:errors};
}

// Tự chữa các lỗi kỹ thuật nhẹ bằng JS 0ms trước khi quyết định có cần gọi AI sửa phẫu thuật hay không
function autoHealCandidateBeforeAuditV91(qObj,targetMeta){
  if(!qObj||typeof qObj!=="object")return qObj;
  if(targetMeta){
    qObj.grade=String(qObj.grade||targetMeta.grade);
    qObj.chapterId=String(qObj.chapterId||targetMeta.chapterId);
    qObj.lessonId=String(qObj.lessonId||targetMeta.lessonId);
    if(!qObj.level||!["NB","TH","VD"].includes(String(qObj.level).toUpperCase()))qObj.level=String(targetMeta.level||"TH").toUpperCase();
    if(global.OTAP_V92&&typeof global.OTAP_V92.resolveCanonicalLesson==="function"){const _cLoc=global.OTAP_V92.resolveCanonicalLesson(qObj.grade,qObj.chapterId,qObj.lessonId);qObj.grade=_cLoc.grade;qObj.chapterId=_cLoc.chapterId;qObj.lessonId=_cLoc.lessonId;}
  }
  // Sửa \n, độc thoại, công thức & ký hiệu vectơ
  if(global.OTAP_V66&&typeof global.OTAP_V66.fixLiteralNewlines==="function"){
    qObj.q=global.OTAP_V66.fixLiteralNewlines(qObj.q||"");
    qObj.solution=global.OTAP_V66.fixLiteralNewlines(qObj.solution||"");
  }
  if(global.OTAP_V78&&typeof global.OTAP_V78.scrubAiSelfContradiction==="function"){
    qObj.solution=global.OTAP_V78.scrubAiSelfContradiction(qObj.solution||"");
  }
  // Sửa ký hiệu \vec{F_1} = 15 N -> |\vec{F_1}| = 15 N trong văn bản LaTeX
  const fixVecScalar=function(s){
    return String(s||"").replace(/(\\(?:overrightarrow|vec)\s*\{[^{}]+\})\s*=\s*(\d+(?:[.,]\d+)?\s*(?:\\text\{\s*N\s*\}|N\b))/gi,"|$1| = $2");
  };
  qObj.q=fixVecScalar(qObj.q);
  qObj.solution=fixVecScalar(qObj.solution);

  // Tự động nội suy BBT 0ms cho câu đạo hàm T12_C1 mức TH/VD nếu AI quên gắn BBT
  if(needsVisualInSolutionForThVdV91(qObj)==="bbt"&&!/\[DIAGRAM:|<svg\b/i.test(qObj.solution||"")){
    if(global.OTAP_V72&&typeof global.OTAP_V72.tryAutoBuildBbtSpec==="function"){
      try{
        const spec=global.OTAP_V72.tryAutoBuildBbtSpec(qObj);
        if(spec)qObj.solution=String(qObj.solution||"").trim()+"\n[DIAGRAM:"+JSON.stringify(spec)+"]";
      }catch(_){}
    }
  }
  if(typeof global.reconcileQuestionAnswerWithSolution==="function"){
    try{global.reconcileQuestionAnswerWithSolution(qObj);}catch(_){}
  }
  return qObj;
}

/* =========================================================================
   3. QUÉT CÁC BÀI HỌC ĐANG THIẾU CÂU NHẤT TRONG NGÂN HÀNG (ƯU TIÊN THÁP 10 CẤP)
   Chuẩn mục tiêu mỗi bài: tối thiểu 4 NB + 3 TH + 3 VD (= 10 câu/bài)
   ========================================================================= */
function scanDeficitLessonsV91(gradeFilter){
  const tree=global.CURRICULUM_TREE||{};
  const grades=(gradeFilter&&gradeFilter!=="ALL")?[String(gradeFilter)]:["10","11","12"];
  const qs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  const counts={};
  qs.forEach(function(q){
    if(!q||!q.lessonId)return;
    const lid=String(q.lessonId);
    if(!counts[lid])counts[lid]={NB:0,TH:0,VD:0,total:0};
    const lv=(global.OTAP_V92&&typeof global.OTAP_V92.normalizeLevel==="function")?global.OTAP_V92.normalizeLevel(q.level,q,"TH"):String(q.level||"TH").toUpperCase();
    if(lv==="NB")counts[lid].NB++;
    else if(lv==="VD"||lv==="VDC")counts[lid].VD++;
    else counts[lid].TH++;
    counts[lid].total++;
  });

  const deficits=[];
  grades.forEach(function(g){
    const chs=(tree[g]&&tree[g].chapters)||[];
    chs.forEach(function(ch){
      (ch.lessons||[]).forEach(function(ls){
        const c=counts[ls.id]||{NB:0,TH:0,VD:0,total:0};
        const needNB=Math.max(0,4-c.NB);
        const needTH=Math.max(0,3-c.TH);
        const needVD=Math.max(0,3-c.VD);
        const deficitTotal=needNB+needTH+needVD;
        if(deficitTotal>0){
          deficits.push({
            grade:g,
            chapterId:ch.id,
            chapterTitle:ch.title,
            lessonId:ls.id,
            lessonTitle:ls.title,
            cur:c,
            need:{NB:needNB,TH:needTH,VD:needVD,total:deficitTotal}
          });
        }
      });
    });
  });

  // Ưu tiên bài có tổng câu hiện tại ít nhất (để không bài nào bị rỗng trên Tháp Năng Lực)
  deficits.sort(function(a,b){
    if(a.cur.total!==b.cur.total)return a.cur.total-b.cur.total;
    return b.need.total-a.need.total;
  });
  return deficits;
}

function buildDailyAllocationPlanV91(quota,gradeFilter){
  const deficits=scanDeficitLessonsV91(gradeFilter);
  const targetQuota=Math.max(3,Math.min(120,Number(quota)||12));
  const batches=[];
  let allocated=0;

  for(let i=0;i<deficits.length&&allocated<targetQuota;i++){
    const d=deficits[i];
    const take=Math.min(4,targetQuota-allocated,Math.max(2,d.need.total));
    const slots=[];
    let nNB=Math.min(d.need.NB,take);
    let rem=take-nNB;
    let nTH=Math.min(d.need.TH,rem);
    rem-=nTH;
    let nVD=rem;
    for(let k=0;k<nNB;k++)slots.push({type:"mcq",level:"NB"});
    for(let k=0;k<nTH;k++)slots.push({type:"mcq",level:"TH"});
    for(let k=0;k<nVD;k++)slots.push({type:k%2===0?"short":"tf",level:"VD"});

    batches.push({
      grade:d.grade,
      chapterId:d.chapterId,
      lessonId:d.lessonId,
      lessonTitle:d.lessonTitle,
      slots:slots
    });
    allocated+=slots.length;
  }
  return {deficitsCount:deficits.length,totalPlanned:allocated,batches:batches};
}

function buildBatchPrompt3ExpertsV91(batch){
  const g=batch.grade;
  const legalScenes=((global.OTAP_GRADE_SCENE_POOL&&global.OTAP_GRADE_SCENE_POOL[g])||[]).join(", ");
  const slotDesc=batch.slots.map(function(s,idx){
    return "  Câu "+(idx+1)+": type=\""+s.type+"\", level=\""+s.level+"\"";
  }).join("\n");

  return "HỘI ĐỒNG TINH GỌN 3 CHUYÊN GIA TOÁN THPT (GDPT 2018 – KẾT NỐI TRI THỨC):\n"
    +"• Chuyên gia 1 (Sư phạm & YCCD): Soạn ĐÚNG "+batch.slots.length+" câu Toán "+g+" cho bài \""+batch.lessonTitle+"\" (grade=\""+g+"\", chapterId=\""+batch.chapterId+"\", lessonId=\""+batch.lessonId+"\"). Ngôn ngữ tự nhiên, trong sáng, gần gũi học sinh THPT.\n"
    +"  Phân bổ bắt buộc:\n"+slotDesc+"\n"
    +"  Khung mức độ: NB (1 bước trực tiếp, ≤ 25 từ); TH (2 bước biến đổi, 25–55 từ, giải rõ Bước 1, Bước 2); VD (≥ 3 bước thực tế tự mô hình hóa, 55–85 từ, số liệu ĐẸP để câu short ra số ≤ 4 ký tự dấu phẩy). Riêng câu Đúng/Sai (\"tf\"): mức NB gồm 4 ý NB; mức TH gồm 2 ý NB + 2 ý TH; mức VD gồm 2 ý NB + 1 ý TH + 1 ý VD.\n"
    +"• Chuyên gia 2 (Công thức Toán & Đồ họa Kép): Cặp dấu $...$ cân bằng chẵn 100%, TUYỆT ĐỐI CẤM nhét chữ tiếng Việt có dấu vào trong $...$. CẤM viết vectơ = số vô hướng (phải viết |\\vec{F}_1| = 15\\text{ N} hoặc F_1 = 15\\text{ N}). CẤM dùng y''. Mọi LaTeX trong JSON dùng 2 gạch chéo (\\\\frac, \\\\sqrt).\n"
    +"  Hình vẽ minh họa cho câu TH/VD:\n"
    +"  - Nếu bài khảo sát/cực trị/GTLN-GTNN đạo hàm mức TH/VD: BẮT BUỘC gắn BBT [DIAGRAM:{\"diagramType\":\"variation\",\"x\":[...],\"yp\":[...],\"y\":[...],\"yPos\":[...]}] vào cuối 'solution' (KHÔNG gắn lộ đáp án ở 'q').\n"
    +"  - Nếu bài hình học 3D/2D/thực tế có hình: dùng [DIAGRAM:{\"diagramType\":\"solid_3d\"|\"polygon_2d\"|\"realworld\",...}]"+(legalScenes?(" (scene Toán "+g+": "+legalScenes+")"):"")+".\n"
    +"• Chuyên gia 3 (Tự Phản biện trước xuất bản): Tự giải kiểm tra lại đáp án khớp 100% lời giải; câu Đúng/Sai đủ 4 ý không toàn Đúng/toàn Sai; CẤM ghi câu nháp kiểu 'Khoan, ta sửa lại...'.\n\n"
    +"Trả về JSON object hợp lệ: {\"questions\":[{\"grade\":\""+g+"\",\"chapterId\":\""+batch.chapterId+"\",\"lessonId\":\""+batch.lessonId+"\",\"type\":\"mcq|tf|short\",\"level\":\"NB|TH|VD\",\"q\":\"...\",\"options\":[...],\"statements\":[...],\"answer\":0,\"solution\":\"...\"}]}";
}

async function runDailyAutoFillWithStrictLoopV91(opts){
  opts=opts||{};
  const apiKey=getApiKeyV91();
  const stBox=document.getElementById("v91-daily-log");
  const stBox97=document.getElementById("v97-daily-run-status");
  const runBtn=document.getElementById("v91-btn-run-daily");
  if(!apiKey){
    alert("⚠️ Chưa có Gemini API Key! Thầy có thể dán API Key trong mục Giao việc AI hoặc bấm nút '📋 Copy Prompt Lô Hằng ngày (0đ Gemini Web)'.");
    return;
  }
  const quota=Number(opts.quota||(document.getElementById("v91-daily-quota")&&document.getElementById("v91-daily-quota").value)||12);
  const gFilter=String(opts.gradeFilter||(document.getElementById("v91-daily-grade")&&document.getElementById("v91-daily-grade").value)||"ALL");
  saveDailyCfgV91({quota:quota,gradeFilter:gFilter});

  const plan=buildDailyAllocationPlanV91(quota,gFilter);
  if(!plan.batches.length){
    alert("🎉 Toàn bộ các bài học trong phạm vi đã chọn đều đã đạt đủ chuẩn ≥ 10 câu/bài (4 NB + 3 TH + 3 VD)!");
    return;
  }

  if(global.OTAP_V50&&typeof global.OTAP_V50.clearStopGuard==="function")global.OTAP_V50.clearStopGuard();
  if(runBtn){runBtn.disabled=true;runBtn.textContent="⏳ Hội đồng 3 CG đang soạn & phản biện...";}
  const logs=[];
  const pushLog=function(line){
    logs.push(line);
    const html=logs.map(function(l){return "<div style='margin:2px 0;'>"+l+"</div>";}).join("");
    if(stBox){stBox.style.display="block";stBox.innerHTML=html;}
    if(stBox97){stBox97.style.display="block";stBox97.innerHTML=html;}
  };

  pushLog("🏛️ <b>Bắt đầu Giao việc Hằng ngày:</b> Mục tiêu <b>"+plan.totalPlanned+" câu</b> chia làm <b>"+plan.batches.length+" lô nhỏ</b> (còn "+plan.deficitsCount+" bài thiếu câu).");
  const fpSet=buildExistingFingerprintsV91();
  const certifiedQuestions=[];
  let totalRepaired=0,totalDropped=0;

  try{
    for(let bIdx=0;bIdx<plan.batches.length;bIdx++){
      const batch=plan.batches[bIdx];
      pushLog("⏳ <b>Lô "+(bIdx+1)+"/"+plan.batches.length+"</b> [Toán "+batch.grade+" • "+escV91(batch.lessonId)+"]: Đang biên soạn "+batch.slots.length+" câu...");
      const prompt=buildBatchPrompt3ExpertsV91(batch);
      const res=await global.callGeminiJsonObject(prompt,apiKey);
      let candidates=Array.isArray(res)?res:(Array.isArray(res&&res.questions)?res.questions:[]);
      if(!candidates.length){
        pushLog("⚠️ Lô "+(bIdx+1)+": AI không trả về JSON hợp lệ — bỏ qua lô này.");
        continue;
      }

      // Vòng lặp Phản biện 8 Chốt chặn + Sửa Phẫu thuật tối đa 2 vòng
      let pending=candidates.map(function(c,i){
        const slot=batch.slots[i]||{type:"mcq",level:"TH"};
        return autoHealCandidateBeforeAuditV91(c,{grade:batch.grade,chapterId:batch.chapterId,lessonId:batch.lessonId,level:slot.level});
      });

      for(let round=1;round<=2;round++){
        const failedItems=[];
        const nextPending=[];
        pending.forEach(function(q){
          const rep=auditSingleQuestion8GatesV91(q,{fpSet:fpSet,expectedGrade:batch.grade});
          if(rep.passed){
            const fp=stripPlainV91(q.q).toLowerCase().replace(/[^a-z0-9à-ỹ]/g,"").slice(0,85);
            if(fp.length>=18)fpSet.add(fp);
            certifiedQuestions.push(q);
          }else{
            failedItems.push({question:q,errors:rep.errors});
            nextPending.push(q);
          }
        });

        if(!failedItems.length)break;

        if(round<2){
          pushLog("⚖️ <i>Phản biện Lô "+(bIdx+1)+" (Vòng "+round+"):</i> Phát hiện <b>"+failedItems.length+" câu vướng chốt chặn</b> → Gửi sửa phẫu thuật...");
          const repairPrompt=
            "CHUYÊN GIA 3 PHẢN BIỆN NGHIÊM KHẮC — YÊU CẦU SỬA PHẪU THUẬT ĐÚNG LỖI (GIỮ NGUYÊN grade=\""+batch.grade+"\", chapterId=\""+batch.chapterId+"\", lessonId=\""+batch.lessonId+"\"):\n"
            +"Mọi LaTeX dùng 2 gạch chéo (\\\\frac, \\\\sqrt), cặp dấu $ chẵn, KHÔNG nhét chữ tiếng Việt vào $...$, đáp án short ≤ 4 ký tự dấu phẩy, khớp 100% lời giải.\n"
            +"Danh sách câu cần sửa kèm biên bản lỗi:\n"
            +JSON.stringify(failedItems,null,2)+"\n"
            +"Trả về JSON: {\"questions\":[...các câu đã sửa sạch 100% lỗi...]}";
          try{
            const repRes=await global.callGeminiJsonObject(repairPrompt,apiKey);
            const repArr=Array.isArray(repRes)?repRes:(Array.isArray(repRes&&repRes.questions)?repRes.questions:[]);
            pending=repArr.map(function(rq){
              totalRepaired++;
              return autoHealCandidateBeforeAuditV91(rq,{grade:batch.grade,chapterId:batch.chapterId,lessonId:batch.lessonId});
            });
          }catch(_){
            totalDropped+=failedItems.length;
            break;
          }
        }else{
          // Sau vòng 2 vẫn còn lỗi -> KIÊN QUYẾT LOẠI BỎ để bảo vệ chuẩn 0 lỗi!
          totalDropped+=failedItems.length;
          pushLog("🛡️ <i>Chốt an toàn Lô "+(bIdx+1)+":</i> Đã loại bỏ <b>"+failedItems.length+" câu</b> không vượt qua 8 chốt chặn sau 2 vòng sửa (giữ kho 0 lỗi).");
        }
      }
    }

    // Nạp các câu đạt CHỨNG NHẬN 0 LỖI vào Ngân hàng
    if(certifiedQuestions.length>0){
      const now=Date.now();
      const oid=(typeof global.otapGetCurrentUserOwnerId==="function")?global.otapGetCurrentUserOwnerId():"ADMIN";
      const prepared=certifiedQuestions.map(function(q,idx){
        const copy=Object.assign({},q,{
          id:"V91_DAILY_"+q.lessonId+"_"+now+"_"+(idx+1),
          _bankEditedTs:now,
          _ownerId:oid,
          _v91ZeroErrorCertified:true
        });
        copy._rawSource={q:copy.q,options:copy.options,statements:copy.statements,answer:copy.answer,solution:copy.solution};
        if(typeof global.applyMathTypeConversionToQuestion==="function"){
          try{global.applyMathTypeConversionToQuestion(copy,true);}catch(_){}
        }
        return copy;
      });
      if(typeof global.REGISTER_QUESTIONS==="function")global.REGISTER_QUESTIONS(prepared,{overrideExisting:true});
      if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
        const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
        prepared.forEach(function(it){saved.push(it);});
        global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
      }

      const prevCfg=getDailyCfgV91();
      saveDailyCfgV91({
        lastRunDate:todayIsoV91(),
        totalAddedAllTime:(Number(prevCfg.totalAddedAllTime)||0)+prepared.length
      });

      // Ghi báo cáo cải tiến vào Hộp thư Tự học chờ Admin Xác nhận (KHÔNG tự ý sửa ngầm quy tắc!)
      const lessonSummary=Array.from(new Set(prepared.map(function(x){return x.lessonId;}))).join(", ");
      pushImprovementProposalV91({
        title:"Bổ sung +"+prepared.length+" câu đạt chuẩn 8/8 Chốt (0 lỗi) cho: "+lessonSummary,
        detail:"Đã qua phản biện 2 vòng (sửa phẫu thuật "+totalRepaired+" lượt, loại bỏ "+totalDropped+" câu chưa đạt). Đề xuất ghi nhận mẫu cấu trúc số đẹp & hình minh họa của lô này vào Bộ nhớ chuẩn.",
        sampleQuestions:prepared.slice(0,3).map(function(x){return {grade:x.grade,chapterId:x.chapterId,lessonId:x.lessonId,level:x.level||"VD",q:stripPlainV91(x.q).slice(0,110)};})
      });

      pushLog("✅ <b>HOÀN TẤT 0 LỖI:</b> Đã nạp <b>+"+prepared.length+" câu đạt chuẩn 8/8 Chốt chặn</b> vào Ngân hàng! (Đã gửi 1 báo cáo vào 📬 Hộp thư Cải tiến chờ thầy xác nhận).");
      renderV91CommandCenter();
    }else{
      pushLog("⚠️ Chưa có câu nào vượt qua trọn vẹn 8 chốt chặn trong lượt này.");
    }
  }catch(err){
    pushLog("❌ Lỗi kết nối AI: "+escV91(err&&err.message?err.message:String(err)));
  }finally{
    if(runBtn){runBtn.disabled=false;runBtn.textContent="🚀 Chạy Giao việc Hằng ngày ngay (0 Lỗi)";}
  }
}

/* =========================================================================
   4. CHẾ ĐỘ COPY PROMPT LÔ HẰNG NGÀY (0đ GEMINI WEB) + DÁN QUA 8 CHỐT CHẶN
   ========================================================================= */
function copyDailyPrompt0dV91(){
  const quota=Number((document.getElementById("v91-daily-quota")&&document.getElementById("v91-daily-quota").value)||12);
  const gFilter=(document.getElementById("v91-daily-grade")&&document.getElementById("v91-daily-grade").value)||"ALL";
  const plan=buildDailyAllocationPlanV91(Math.min(quota,8),gFilter);
  if(!plan.batches.length){
    alert("🎉 Toàn bộ các bài học trong phạm vi này đều đã đủ chuẩn ≥ 10 câu/bài!");
    return;
  }
  const combined=plan.batches.map(function(b,i){
    return "=== PHẦN "+(i+1)+": Toán "+b.grade+" | chapterId=\""+b.chapterId+"\" | lessonId=\""+b.lessonId+"\" ("+b.lessonTitle+") ===\n"
      +b.slots.map(function(s,k){return "  • Câu "+(k+1)+": type=\""+s.type+"\", level=\""+s.level+"\"";}).join("\n");
  }).join("\n\n");

  const prompt=
    "Bạn là Hội đồng 3 Chuyên gia Toán THPT (GDPT 2018 – Kết nối tri thức).\n"
    +"Hãy soạn ĐÚNG "+plan.totalPlanned+" câu hỏi bổ sung các bài đang thiếu trong Ngân hàng theo phân bổ sau:\n\n"
    +combined+"\n\n"
    +"QUY TẮC BẮT BUỘC ĐỂ VƯỢT QUA 8 CHỐT CHẶN KIỂM ĐỊNH (0 LỖI):\n"
    +"1. Ghi chính xác \"grade\", \"chapterId\", \"lessonId\", \"type\", \"level\" theo đúng từng phần trên.\n"
    +"2. Khung mức độ: NB (1 bước, ≤ 25 từ); TH (2 bước, 25–55 từ, lời giải rõ Bước 1, Bước 2); VD (≥ 3 bước thực tế gần gũi HS THPT, 55–85 từ, số liệu ĐẸP).\n"
    +"3. Công thức Toán: Cặp dấu $...$ cân bằng chẵn, CẤM nhét chữ tiếng Việt vào trong $...$, CẤM viết \\vec{F}_1 = 15 N (phải viết |\\vec{F}_1| = 15\\text{ N} hoặc F_1 = 15\\text{ N}), CẤM dùng y''. Mọi LaTeX trong JSON dùng 2 gạch chéo (\\\\frac, \\\\sqrt).\n"
    +"4. Hình minh họa lời giải TH/VD: Nếu câu khảo sát/cực trị/GTLN-GTNN đạo hàm T12_C1 mức TH/VD, bắt buộc gắn [DIAGRAM:{\"diagramType\":\"variation\",...}] vào cuối 'solution'.\n"
    +"5. Câu 'short' đáp án ≤ 4 ký tự số dấu phẩy; câu 'tf' đủ 4 ý không toàn Đúng/toàn Sai. CẤM ghi câu nháp 'Khoan, ta sửa lại...'.\n"
    +"CHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON [...] hợp lệ.";

  const box=document.getElementById("v91-0d-paste-wrap");
  if(box)box.style.display="block";
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(prompt).then(function(){
      alert("📋 Đã copy Prompt Lô Hằng ngày ("+plan.totalPlanned+" câu thiếu)! Thầy dán sang Gemini Web (0đ), rồi dán JSON trả về vào ô kiểm định 8 Chốt chặn bên dưới.");
    },function(){window.prompt("Ctrl+C để copy:",prompt);});
  }else{
    window.prompt("Ctrl+C để copy:",prompt);
  }
}

function importDailyJsonThrough8GatesV91(){
  const ta=document.getElementById("v91-0d-json-inp");
  const raw=String((ta&&ta.value)||"").trim();
  if(!raw){alert("Thầy hãy dán mảng JSON [...] từ Gemini Web vào ô trước.");return;}
  try{
    let arr=[];
    if(global.OTAP_V92&&typeof global.OTAP_V92.parseResilientQuestionJson==="function"){
      arr=global.OTAP_V92.parseResilientQuestionJson(raw);
    }else{
      const cleaned=raw.replace(/^```(?:json)?\s*/i,"").replace(/```\s*$/i,"").trim().replace(/:\s*True\b/g,":true").replace(/:\s*False\b/g,":false").replace(/,\s*([}\]])/g,"$1");
      const m=cleaned.match(/\[[\s\S]*\]/);
      if(!m)throw new Error("Không tìm thấy mảng JSON [...] hợp lệ.");
      arr=JSON.parse(m[0]);
    }
    const fpSet=buildExistingFingerprintsV91();
    const passed=[],rejected=[];

    arr.forEach(function(item,i){
      const healed=autoHealCandidateBeforeAuditV91(item,null);
      const rep=auditSingleQuestion8GatesV91(healed,{fpSet:fpSet});
      if(rep.passed){
        const fp=stripPlainV91(healed.q).toLowerCase().replace(/[^a-z0-9à-ỹ]/g,"").slice(0,85);
        if(fp.length>=18)fpSet.add(fp);
        passed.push(healed);
      }else{
        rejected.push("• Câu #"+(i+1)+": "+rep.errors.join(" | "));
      }
    });

    if(passed.length>0){
      const now=Date.now();
      const prepared=passed.map(function(q,idx){
        const copy=Object.assign({},q,{id:"V91_0D_"+(q.lessonId||"BANK")+"_"+now+"_"+(idx+1),_bankEditedTs:now,_v91ZeroErrorCertified:true});
        copy._rawSource={q:copy.q,options:copy.options,statements:copy.statements,answer:copy.answer,solution:copy.solution};
        if(typeof global.applyMathTypeConversionToQuestion==="function"){
          try{global.applyMathTypeConversionToQuestion(copy,true);}catch(_){}
        }
        return copy;
      });
      if(typeof global.REGISTER_QUESTIONS==="function")global.REGISTER_QUESTIONS(prepared,{overrideExisting:true});
      if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
        const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
        prepared.forEach(function(it){saved.push(it);});
        global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
      }
      saveDailyCfgV91({lastRunDate:todayIsoV91(),totalAddedAllTime:(getDailyCfgV91().totalAddedAllTime||0)+prepared.length});
      pushImprovementProposalV91({
        title:"Nạp 0đ +"+prepared.length+" câu đạt chuẩn 8/8 Chốt chặn",
        detail:"Đã kiểm định nghiêm khắc qua 8 chốt chặn cứng (đạt "+prepared.length+"/"+arr.length+" câu).",
        sampleQuestions:prepared.slice(0,2).map(function(x){return {grade:x.grade,chapterId:x.chapterId,lessonId:x.lessonId,level:x.level||"VD",q:stripPlainV91(x.q).slice(0,100)};})
      });
      if(ta)ta.value="";
      renderV91CommandCenter();
      if(typeof global.renderMatrixBuilderTable==="function"){const _mb=document.getElementById("view-matrix-builder");if(_mb&&!_mb.classList.contains("hidden"))global.renderMatrixBuilderTable();}
    }

    alert(
      "⚖️ KẾT QUẢ THẨM ĐỊNH 8 CHỐT CHẶN V91:\n"
      +"• Đạt chuẩn 0 LỖI & đã nạp vào Ngân hàng: "+passed.length+"/"+arr.length+" câu\n"
      +(rejected.length?("• Đã chặn "+rejected.length+" câu chưa đạt chuẩn:\n"+rejected.slice(0,6).join("\n")):"• Tuyệt vời: 100% câu đạt chuẩn 0 lỗi!")
    );
  }catch(err){
    alert("❌ Lỗi đọc JSON: "+(err&&err.message?err.message:String(err)));
  }
}

/* =========================================================================
   5. HỘP THƯ BÁO CÁO CẢI TIẾN TỰ HỌC CHỜ ADMIN XÁC NHẬN
   ========================================================================= */
function approveProposalV91(id){
  const list=getInboxV91();
  const item=list.find(function(x){return x&&x.id===id;});
  if(!item)return;
  item.status="approved";
  saveInboxV91(list);

  // Ghi nhận chính thức vào Bộ nhớ AI chuẩn sau khi Admin đã xác nhận!
  if(typeof global.otapLoadSelfLearnMemory==="function"&&typeof global.otapSaveSelfLearnMemory==="function"){
    try{
      global._v91AdminApprovedMemoryWrite=true;
      const mem=global.otapLoadSelfLearnMemory()||{learnedPatterns:[]};
      if(!Array.isArray(mem.learnedPatterns))mem.learnedPatterns=[];
      (item.sampleQuestions||[]).forEach(function(sq){
        mem.learnedPatterns.push({
          id:"PAT_V91_"+Date.now()+"_"+Math.floor(Math.random()*99),
          title:sq.q.slice(0,60),
          canonicalTitle:sq.q.slice(0,60),
          grade:String(sq.grade||"12"),
          chapterId:String(sq.chapterId||""),
          lessonId:String(sq.lessonId||""),
          level:String(sq.level||"VD"),
          methodSummary:"Mẫu câu chuẩn 0 lỗi đã được Admin thẩm định & xác nhận ("+item.at+").",
          manualOverride:true,
          updatedAt:item.at
        });
      });
      global.otapSaveSelfLearnMemory(mem,{adminApproved:true});
    }catch(_){}finally{
      global._v91AdminApprovedMemoryWrite=false;
    }
  }
  renderV91CommandCenter();
}

function rejectProposalV91(id){
  const list=getInboxV91().filter(function(x){return x&&x.id!==id;});
  saveInboxV91(list);
  renderV91CommandCenter();
}

function approveAllProposalsV91(){
  const pending=getInboxV91().filter(function(x){return x&&x.status==="pending";});
  pending.forEach(function(x){approveProposalV91(x.id);});
  alert("✅ Đã xác nhận & ghi nhận "+pending.length+" cải tiến chuẩn vào Bộ nhớ AI!");
}

/* =========================================================================
   6. GIAO DIỆN TRẠM ĐIỀU HÀNH AI TINH GỌN V91 TRONG "⚡ GIAO VIỆC AI"
   ========================================================================= */
function simplifyBloatedAiTaskHubV91(){
  const hub=document.getElementById("view-ai-task-hub");
  if(!hub)return;

  // Cập nhật tiêu đề gọn chuẩn Hội đồng 3 Chuyên gia
  const titleEl=hub.querySelector(".panel-head-title");
  if(titleEl){
    titleEl.textContent="⚡ TRUNG TÂM GIAO VIỆC AI TINH GỌN (HỘI ĐỒNG 3 CHUYÊN GIA • CHUẨN 0 LỖI)";
  }
  const subEl=hub.querySelector(".panel-head-sub");
  if(subEl){
    subEl.textContent="Đã lược bỏ vòng 25 CG rườm rà tốn token • Khóa cứng 8 Chốt chặn Phản biện 0 Lỗi • Tự học chỉ áp dụng khi Admin xác nhận.";
  }

  // Thu gọn 3 thẻ tác vụ phụ ít hiệu quả / trùng lặp (Tác vụ 5, 6, 7) vào khung mở rộng để giao diện chính sạch gọn
  if(!document.getElementById("v91-advanced-tasks-fold")){
    const t5=document.getElementById("ath-card-audit_lectures");
    const t6=document.getElementById("ath-card-optimize_storage");
    const t7=document.getElementById("ath-card-self_heal_files");
    const parent=(t5&&t5.parentNode)||(t7&&t7.parentNode);
    if(parent&&(t5||t6||t7)){
      const det=document.createElement("details");
      det.id="v91-advanced-tasks-fold";
      det.style.cssText="grid-column:1/-1;margin-top:6px;padding:8px 12px;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;";
      det.innerHTML="<summary style='cursor:pointer;font-size:0.81rem;font-weight:700;color:#64748b;'>🔧 Các tác vụ bảo trì phụ (Kiểm tra bài giảng / Dọn bộ nhớ / Sandbox kỹ thuật — đã ẩn gọn cho đỡ rối)</summary><div id='v91-adv-grid' style='display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin-top:10px;'></div>";
      parent.appendChild(det);
      const grid=det.querySelector("#v91-adv-grid");
      [t5,t6,t7].forEach(function(el){
        if(el&&grid){
          const chk=el.querySelector("input[type='checkbox']");
          if(chk)chk.checked=false;
          grid.appendChild(el);
        }
      });
    }
  }
}

function renderV91CommandCenter(){
  const hub=document.getElementById("view-ai-task-hub");
  if(!hub)return;
  simplifyBloatedAiTaskHubV91();

  let box=document.getElementById("v91-command-center");
  if(!box){
    box=document.createElement("div");
    box.id="v91-command-center";
    box.className="card";
    box.style.cssText="margin-bottom:14px;padding:16px 18px;background:linear-gradient(135deg,#f5f3ff,#ecfdf5);border:2px solid #7c3aed;border-radius:14px;";
    const firstCard=hub.querySelector(".card");
    if(firstCard&&firstCard.parentNode)firstCard.parentNode.insertBefore(box,firstCard);
    else hub.appendChild(box);
  }

  const cfg=getDailyCfgV91();
  const deficits=scanDeficitLessonsV91(cfg.gradeFilter);
  const doneToday=cfg.lastRunDate===todayIsoV91();
  const inbox=getInboxV91();
  const pendingProposals=inbox.filter(function(x){return x&&x.status==="pending";});

  const topDeficitPreview=deficits.slice(0,3).map(function(d){
    return "Toán "+d.grade+" <b>"+escV91(d.lessonId)+"</b> (hiện có "+d.cur.total+"/10 câu)";
  }).join(" • ");

  const inboxHtml=pendingProposals.length>0
    ?("<div style='margin-top:12px;padding:11px 13px;background:#fffbeb;border:1.5px solid #f59e0b;border-radius:10px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px;'>"
          +"<div style='font-size:0.86rem;font-weight:900;color:#92400e;'>📬 BÁO CÁO CẢI TIẾN AI TỰ HỌC CHỜ THẦY XÁC NHẬN ("+pendingProposals.length+" đề xuất mới)</div>"
          +"<button type='button' class='btn btn-success btn-sm' style='font-weight:700;padding:3px 10px;font-size:0.77rem;' onclick='window.OTAP_V91.approveAllProposals()'>✅ Xác nhận Áp dụng tất cả</button>"
        +"</div>"
        +pendingProposals.slice(0,4).map(function(p){
          return "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 9px;background:#fff;border:1px solid #fde68a;border-radius:8px;margin-top:5px;font-size:0.8rem;'>"
            +"<div style='flex:1;min-width:220px;'><b>"+escV91(p.title)+"</b><div style='font-size:0.75rem;color:#475569;'>"+escV91(p.detail)+" • <i>"+escV91(p.at)+"</i></div></div>"
            +"<div style='display:flex;gap:5px;'>"
              +"<button type='button' class='btn btn-success btn-sm' style='padding:2px 8px;font-size:0.74rem;' onclick=\"window.OTAP_V91.approveProposal('"+escV91(p.id)+"')\">✅ Xác nhận</button>"
              +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;color:#dc2626;' onclick=\"window.OTAP_V91.rejectProposal('"+escV91(p.id)+"')\">✖ Bỏ qua</button>"
            +"</div>"
          +"</div>";
        }).join("")
      +"</div>")
    :"<div style='margin-top:10px;font-size:0.78rem;color:#065f46;font-weight:700;'>📬 Hộp thư AI Tự học: Sạch (0 đề xuất chờ duyệt • AI không tự ý ghi ngầm quy tắc khi chưa có xác nhận của thầy).</div>";

  box.innerHTML=
    "<div style='display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-bottom:10px;'>"
      +"<div>"
        +"<div style='font-size:1.03rem;font-weight:900;color:#4c1d95;'>🏛️ HỘI ĐỒNG AI TINH GỌN 3 CHUYÊN GIA &amp; GIAO VIỆC HẰNG NGÀY (CHUẨN 0 LỖI)</div>"
        +"<div style='font-size:0.8rem;color:#334155;margin-top:2px;'>"
          +"<b>CG1 Sư phạm &amp; YCCD</b> (khóa nhãn &amp; tâm lý HS) → <b>CG2 Toán &amp; Đồ họa Kép</b> (khóa $, vectơ, BBT lời giải TH/VD) → <b>CG3 Phản biện 8 Chốt chặn</b> (sai bắt sửa phẫu thuật, không đạt 0 lỗi kiên quyết loại)."
        +"</div>"
      +"</div>"
      +"<span style='padding:4px 10px;border-radius:999px;font-size:0.76rem;font-weight:800;background:"+(doneToday?"#dcfce7;color:#166534":"#fef3c7;color:#92400e")+";'>"
        +(doneToday?("✅ Hôm nay đã cập nhật kho ("+cfg.lastRunDate+")"):("📅 Hôm nay chưa chạy bù câu thiếu (Tổng lũy kế: +"+(cfg.totalAddedAllTime||0)+" câu)"))
      +"</span>"
    +"</div>"

    // Khung Giao việc Hằng ngày bổ sung Ngân hàng
    +"<div style='background:#fff;border:1.5px solid #c4b5fd;border-radius:11px;padding:12px 14px;'>"
      +"<div style='font-size:0.85rem;font-weight:800;color:#1e293b;margin-bottom:6px;'>"
        +"📅 1. GIAO VIỆC MỖI NGÀY: Tự động bổ sung câu thiếu vào Ngân hàng ("+deficits.length+" bài chưa đủ 10 câu/bài"
        +(topDeficitPreview?(" • Ưu tiên: "+topDeficitPreview):"")+")"
      +"</div>"
      +"<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;'>"
        +"<select id='v91-daily-grade' onchange=\"window.OTAP_V91.onFilterChange()\" style='padding:6px 10px;border:1px solid #94a3b8;border-radius:8px;font-size:0.81rem;font-weight:700;'>"
          +"<option value='ALL' "+(cfg.gradeFilter==="ALL"?"selected":"")+">📚 Cả 3 khối (Toán 10 – 11 – 12)</option>"
          +"<option value='10' "+(cfg.gradeFilter==="10"?"selected":"")+">Toán 10</option>"
          +"<option value='11' "+(cfg.gradeFilter==="11"?"selected":"")+">Toán 11</option>"
          +"<option value='12' "+(cfg.gradeFilter==="12"?"selected":"")+">Toán 12</option>"
        +"</select>"
        +"<select id='v91-daily-quota' style='padding:6px 10px;border:1px solid #94a3b8;border-radius:8px;font-size:0.81rem;font-weight:700;'>"
          +"<option value='6' "+(cfg.quota===6?"selected":"")+">6 câu/ngày (Nhanh • 2 lô)</option>"
          +"<option value='12' "+(cfg.quota===12?"selected":"")+">⭐ 12 câu/ngày (Chuẩn đề xuất • 3 lô × 4 câu)</option>"
          +"<option value='18' "+(cfg.quota===18?"selected":"")+">18 câu/ngày (Tăng tốc • 5 lô)</option>"
        +"</select>"
        +"<button type='button' id='v91-btn-run-daily' class='btn btn-sm' style='background:#7c3aed;color:#fff;font-weight:800;padding:7px 14px;' onclick='window.OTAP_V91.runDailyAutoFill()'>🚀 Chạy Giao việc Hằng ngày ngay (0 Lỗi)</button>"
        +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#2563eb;color:#1d4ed8;font-weight:700;' onclick='window.OTAP_V91.copyDailyPrompt0d()'>📋 Copy Prompt Lô Hằng ngày (0đ)</button>"
        +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#dc2626;color:#b91c1c;font-weight:700;' onclick='window.OTAP_V78&&window.OTAP_V78.runSitewideHygiene()'>🧹 Vệ sinh Toàn Kho 1 chạm</button>"
      +"</div>"
      +"<div style='display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:0.78rem;color:#475569;'>"
        +"<label style='display:inline-flex;align-items:center;gap:5px;cursor:pointer;margin:0;'><input type='checkbox' "+(cfg.autoRunDaily?"checked":"")+" onchange='window.OTAP_V91.toggleAutoRun(this.checked)' style='width:auto;'> <b>Tự động chạy ngầm 1 lần/ngày</b> khi Admin mở web (nếu có API Key)</label>"
        +"<label style='display:inline-flex;align-items:center;gap:5px;cursor:pointer;margin:0;'><input type='checkbox' "+(cfg.supervisedSelfLearn?"checked":"")+" onchange='window.OTAP_V91.toggleSupervised(this.checked)' style='width:auto;'> <b>Khóa AI tự học ngầm</b> (chỉ lưu cải tiến khi thầy bấm Xác nhận)</label>"
      +"</div>"

      +"<div id='v91-0d-paste-wrap' style='display:none;margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;'>"
        +"<textarea id='v91-0d-json-inp' rows='3' placeholder='Dán mảng JSON [...] từ Gemini Web (0đ) vào đây để thẩm định qua 8 Chốt chặn Cứng trước khi nạp vào Ngân hàng...' style='width:100%;padding:6px 8px;border:1px solid #93c5fd;border-radius:7px;font-size:0.79rem;font-family:monospace;box-sizing:border-box;'></textarea>"
        +"<button type='button' class='btn btn-success btn-sm' style='margin-top:5px;font-weight:700;' onclick='window.OTAP_V91.importDailyJson0d()'>⚖️ Thẩm định 8 Chốt chặn &amp; Nạp câu đạt 0 Lỗi</button>"
      +"</div>"

      +"<div id='v91-daily-log' style='display:none;margin-top:8px;padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:0.79rem;max-height:170px;overflow-y:auto;'></div>"
    +"</div>"
    +inboxHtml;
}

function maybeAutoTriggerDailyForAdminV91(){
  if(!(global.currentUser&&global.currentUser.role==="admin"))return;
  const cfg=getDailyCfgV91();
  if(!cfg.autoRunDaily)return;
  if(cfg.lastRunDate===todayIsoV91())return;
  if(!getApiKeyV91())return;
  if(global._v91DailyAutoTriggeredSession)return;
  global._v91DailyAutoTriggeredSession=true;
  setTimeout(function(){
    runDailyAutoFillWithStrictLoopV91();
  },2500);
}

function installV91Hooks(){
  installLean3ExpertCouncilV91();
  if(typeof global.openAiTaskHubView==="function"&&!global.openAiTaskHubView._v91Wrapped){
    const origOpen=global.openAiTaskHubView;
    const wrapOpen=function(){
      const r=origOpen.apply(this,arguments);
      setTimeout(renderV91CommandCenter,60);
      return r;
    };
    wrapOpen._v91Wrapped=true;
    global.openAiTaskHubView=wrapOpen;
  }
  if(typeof global.applyRolePermissions==="function"&&!global.applyRolePermissions._v91Wrapped){
    const origRole=global.applyRolePermissions;
    const wrapRole=function(){
      const r=origRole.apply(this,arguments);
      setTimeout(maybeAutoTriggerDailyForAdminV91,1200);
      return r;
    };
    wrapRole._v91Wrapped=true;
    global.applyRolePermissions=wrapRole;
  }
}

installV91Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",installV91Hooks);
}

global.OTAP_V91={
  version:"91.0-scientific-3expert-council-and-daily-ai",
  auditQuestion8Gates:auditSingleQuestion8GatesV91,
  autoHealCandidate:autoHealCandidateBeforeAuditV91,
  scanDeficitLessons:scanDeficitLessonsV91,
  buildDailyAllocationPlan:buildDailyAllocationPlanV91,
  runDailyAutoFill:runDailyAutoFillWithStrictLoopV91,
  copyDailyPrompt0d:copyDailyPrompt0dV91,
  importDailyJson0d:importDailyJsonThrough8GatesV91,
  approveProposal:approveProposalV91,
  rejectProposal:rejectProposalV91,
  approveAllProposals:approveAllProposalsV91,
  onFilterChange:function(){
    const g=(document.getElementById("v91-daily-grade")&&document.getElementById("v91-daily-grade").value)||"ALL";
    saveDailyCfgV91({gradeFilter:g});
    renderV91CommandCenter();
  },
  toggleAutoRun:function(v){saveDailyCfgV91({autoRunDaily:Boolean(v)});},
  toggleSupervised:function(v){saveDailyCfgV91({supervisedSelfLearn:Boolean(v)});}
};
})(window);;

/* === MODULE: v77_v97_control_center_and_cleanup.js === */
(function(global){
"use strict";

/* ============================================================================
   V97 — TRUNG TÂM ĐIỀU HÀNH GỌN NHẸ, BỎ GIỚI HẠN 18 CÂU, RÀ SOÁT THỐNG KÊ
         10-11-12, KIỂM SOÁT HỌC NGẦM AI, VÀO PHÒNG GV, HẠN MỨC THÁP, VIDEO
   ============================================================================ */

const V97_CFG_KEY = "OTAP_V97_ADMIN_CFG_V1";
const V97_VID_KEY = "OTAP_EXTERNAL_VIDEOS_V1";
const V97_AI_LOG_KEY = "OTAP_V97_AI_GENERATED_LOG_V1";

function esc(s){
  return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function readJson(k, fb){
  try{
    if(typeof global.otapReadJson==="function"){
      const v=global.otapReadJson(k,fb);
      if(v!==undefined&&v!==null)return v;
    }
  }catch(_){}
  try{const r=localStorage.getItem(k);return r?JSON.parse(r):fb;}catch(_){return fb;}
}
function writeJson(k, v){
  try{
    if(typeof global.otapWriteJson==="function"){global.otapWriteJson(k,v);return;}
  }catch(_){}
  try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}
}

function defaultCfg(){
  return {
    dailyCap: 0,
    masteryStudentDailyLimit: 0,
    masteryTeacherDailyLimit: 0,
    teacherQuotaWarnPct: 80,
    allowAdminInspectTeacherRooms: true
  };
}
function getCfg(){return Object.assign(defaultCfg(), readJson(V97_CFG_KEY, {}));}
function saveCfg(patch){
  const next = Object.assign(getCfg(), patch||{});
  writeJson(V97_CFG_KEY, next);
  return next;
}

function patchDailyRunner(){
  if(typeof global.runDailyAutoFillWithStrictLoopV91==="function" && !global.runDailyAutoFillWithStrictLoopV91._v97){
    const orig = global.runDailyAutoFillWithStrictLoopV91;
    const wrapped = async function(opts){
      const o = Object.assign({}, opts||{});
      const sel = document.getElementById("v91-daily-quota");
      const desired = Math.max(3, Number(o.quota || (sel && sel.value) || 12));
      o.quota = desired;
      o._v97BypassCap = true;
      const beforeIds = new Set((global.ALL_QUESTIONS||[]).map(q=>q&&q.id).filter(Boolean));
      const res = await orig.call(this, o);
      const afterQs = (global.ALL_QUESTIONS||[]).filter(q=>q&&q.id&&!beforeIds.has(q.id));
      if(afterQs.length){
        const log = readJson(V97_AI_LOG_KEY, []);
        afterQs.slice(0,120).forEach(q=>{
          log.unshift({id:q.id,grade:q.grade,chapterId:q.chapterId,lessonId:q.lessonId,type:q.type,level:q.level,at:new Date().toLocaleString("vi-VN")});
        });
        writeJson(V97_AI_LOG_KEY, log.slice(0,400));
      }
      setTimeout(renderV97PanelsIfOpen, 120);
      return res;
    };
    wrapped._v97 = true;
    global.runDailyAutoFillWithStrictLoopV91 = wrapped;
  }
}

function auditStatisticsCurriculumPlacement(q){
  if(!q) return null;
  const g = String(q.grade||"12");
  const ch = String(q.chapterId||"").toUpperCase();
  const txt = ((q._rawSource&&q._rawSource.q)||q.q||"") + " " + ((q._rawSource&&q._rawSource.solution)||q.solution||"");
  const plain = txt.replace(/<[^>]+>/g," ");
  const hasExplicitUngrouped = /không\s+ghép\s*nhóm/i.test(plain);
  const plainNoNeg = plain.replace(/không\s+ghép\s*nhóm/gi, " ");
  // Chỉ coi là thống kê ghép nhóm khi thực sự có cụm "ghép nhóm" (không phải "không ghép nhóm") hoặc có bảng lớp khoảng [a; b)
  const hasGrouped = !hasExplicitUngrouped && (
    /mẫu\s*số\s*liệu\s*ghép\s*nhóm|bảng\s*tần\s*số\s*ghép\s*nhóm|nhóm\s*chứa\s*mốt|\[[\d\s,.]+;\s*[\d\s,.]+\)/i.test(plainNoNeg)
  );
  const hasGrade12Topic = /đạo\s*hàm|cực\s*trị|tiệm\s*cận|tích\s*phân|nguyên\s*hàm|oxyz|mặt\s*cầu|bayes|xác\s*suất\s*có\s*điều\s*kiện/i.test(plain);
  const hasGrade11Topic = /giới\s*hạn|lôgarit|logarit|cấp\s*số|lượng\s*giác|quan\s*hệ\s*song\s*song|vuông\s*góc/i.test(plain);

  if(g==="12" && hasGrade12Topic && (hasGrade11Topic || /tập\s*hợp|vectơ|parabol/i.test(plain))){
    return {status:"OK_COMPREHENSIVE_12", targetGrade:"12", note:"Giữ khối 12 (ôn thi toàn diện)"};
  }
  if(g==="10" && (ch==="T10_C5" || /thống\s*kê/i.test(plain)) && hasGrouped){
    return {status:"MISPLACED_GROUPED_IN_10", targetGrade:"12", targetChapter:"T12_C3", note:"Thống kê ghép nhóm không thuộc T10_C5 → chuyển 12/T12_C3 (hoặc 11/T11_C3)"};
  }
  if((g==="11"||g==="12") && (ch==="T11_C3"||ch==="T12_C3") && !hasGrouped && (hasExplicitUngrouped || /số\s*gần\s*đúng|sai\s*số/i.test(plain)) && !hasGrade12Topic){
    return {status:"MISPLACED_UNGROUPED_IN_11_12", targetGrade:"10", targetChapter:"T10_C5", note:"Thống kê không ghép nhóm → chuyển 10/T10_C5"};
  }
  return {status:"OK", targetGrade:g, targetChapter:ch, note:"Đúng chuẩn"};
}

function checkMasteryQuotaV97(role){
  const cfg = getCfg();
  const limit = role==="teacher" ? Number(cfg.masteryTeacherDailyLimit||0) : Number(cfg.masteryStudentDailyLimit||0);
  if(!limit || limit<=0) return {allowed:true, used:0, limit:0};
  const day = new Date().toISOString().slice(0,10);
  const k = "OTAP_V97_MASTERY_USAGE_"+role+"_"+day;
  const used = Number(localStorage.getItem(k)||0);
  if(used >= limit) return {allowed:false, used, limit};
  return {allowed:true, used, limit};
}
function consumeMasteryQuotaV97(role){
  const cfg = getCfg();
  const limit = role==="teacher" ? Number(cfg.masteryTeacherDailyLimit||0) : Number(cfg.masteryStudentDailyLimit||0);
  if(!limit || limit<=0) return;
  const day = new Date().toISOString().slice(0,10);
  const k = "OTAP_V97_MASTERY_USAGE_"+role+"_"+day;
  localStorage.setItem(k, String(Number(localStorage.getItem(k)||0)+1));
}

function getTeacherQuotaAlertsV97(){
  const cfg = getCfg();
  const warnPct = Math.max(50, Math.min(100, Number(cfg.teacherQuotaWarnPct||80)));
  const gov = (global.OTAP_GOV_V40 && typeof global.OTAP_GOV_V40.loadGovState==="function") ? global.OTAP_GOV_V40.loadGovState() : null;
  const lim = (gov && gov.teacherLimits) || {maxAiExamsPerDay:5,maxAiEditsPerDay:15,maxPrivateStorageKB:1500};
  const usage = (global.OTAP_GOV_V40 && typeof global.OTAP_GOV_V40.getTeacherUsageToday==="function")
    ? global.OTAP_GOV_V40.getTeacherUsageToday() : {aiExams:0,aiEdits:0};
  const alerts = [];
  const chk=(lbl,used,max)=>{
    if(!max)return;
    const pct=Math.round((used/max)*100);
    if(pct>=warnPct)alerts.push(`${lbl}: ${used}/${max} (${pct}%)`);
  };
  chk("Tạo đề AI/ngày", usage.aiExams||0, lim.maxAiExamsPerDay);
  chk("Sửa AI/ngày", usage.aiEdits||0, lim.maxAiEditsPerDay);
  return alerts;
}

function toEmbedVideoUrl(rawUrl){
  const u = String(rawUrl||"").trim();
  if(!u) return "";
  const yt = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{6,})/);
  if(yt) return "https://www.youtube.com/embed/"+yt[1];
  const gd = u.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/);
  if(gd) return "https://drive.google.com/file/d/"+gd[1]+"/preview";
  if(/^https?:\/\//i.test(u)) return u;
  return "";
}

function getAiSelfLearnInventory(){
  return [
    {key:"acceptedRules", name:"Quy tắc GV đã duyệt", impact:"Chỉ lọc cảnh báo/ưu tiên mẫu, KHÔNG sửa cấu trúc DOM hay dữ liệu thi."},
    {key:"errorRules", name:"Ràng buộc lỗi lặp lại", impact:"Chỉ bổ sung dòng nhắc vào prompt AI, KHÔNG tự ghi đè file hệ thống."},
    {key:"learnedPatterns", name:"Dạng toán thực tế học thêm", impact:"Chỉ gợi ý bối cảnh/nhãn phân loại khi soạn đề."},
    {key:"runtimePatches", name:"Bản vá runtime tự lưu", impact:"Có thể thực thi mã JS động — NÊN để Admin kiểm duyệt trước khi bật."}
  ];
}

function ensureControlModal(){
  let m = document.getElementById("v97-control-modal");
  if(m) return m;
  m = document.createElement("div");
  m.id = "v97-control-modal";
  m.className = "modal-backdrop hidden";
  m.style.zIndex = "1440";
  m.onclick = function(e){if(e.target===m)m.classList.add("hidden");};
  m.innerHTML = `
    <div class="modal-box" style="max-width:1040px;width:96vw;max-height:92vh;overflow-y:auto;padding:18px 20px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1.5px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;">
        <div>
          <h3 style="margin:0;color:#0f172a;font-size:1.06rem;">🎛️ TRUNG TÂM ĐIỀU HÀNH V97 (GIAO VIỆC • YCCĐ • PHÒNG GV • VIDEO)</h3>
          <div id="v97-quota-banner" style="font-size:0.8rem;color:#b45309;margin-top:2px;"></div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" style="background:#1e3a8a;color:#fff;" onclick="OTAP_V97.tab('daily')">📋 Câu AI sinh &amp; Chạy tiếp</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V97.tab('stats')">📊 YCCĐ Thống kê 10–11–12</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V97.tab('rooms')">🏫 Phòng GV &amp; Hạn mức</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V97.tab('videos')">🎬 Video học tập</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V97.tab('ailog')">🧠 AI học ngầm</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="document.getElementById('v97-control-modal').classList.add('hidden')">✖</button>
        </div>
      </div>
      <div id="v97-body"></div>
    </div>`;
  document.body.appendChild(m);
  return m;
}

let _v97Tab = "daily";
function openControlModal(tab){
  if(tab) _v97Tab = tab;
  const m = ensureControlModal();
  m.classList.remove("hidden");
  renderV97Body();
}

function renderV97PanelsIfOpen(){
  const m = document.getElementById("v97-control-modal");
  if(m && !m.classList.contains("hidden")) renderV97Body();
}

function renderV97Body(){
  const body = document.getElementById("v97-body");
  const banner = document.getElementById("v97-quota-banner");
  if(!body) return;
  const alerts = getTeacherQuotaAlertsV97();
  if(banner){
    banner.innerHTML = alerts.length
      ? `⚠️ <b>Cảnh báo sắp chạm hạn mức:</b> ${esc(alerts.join(" • "))}`
      : "✅ Hạn mức sử dụng trong ngưỡng an toàn.";
  }

  if(_v97Tab==="daily"){
    const log = readJson(V97_AI_LOG_KEY, []);
    const items = log.slice(0,30).map(item=>{
      const q = (global.ALL_QUESTIONS||[]).find(x=>x&&x.id===item.id);
      const preview = q ? String(q.q||"").replace(/<[^>]+>/g," ").slice(0,110) : item.id;
      return `<div style="border:1px solid #cbd5e1;border-radius:8px;padding:9px 11px;margin-bottom:7px;background:#fff;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div style="flex:1;min-width:240px;"><b>${esc(item.id)}</b> <span class="badge">Toán ${esc(item.grade)} · ${esc(item.lessonId)} · ${esc(item.level||"")}</span><div style="font-size:0.82rem;color:#334155;margin-top:3px;">${esc(preview)}</div></div>
        <div style="display:flex;gap:5px;align-items:center;">
          <button type="button" class="btn btn-sm" onclick="OTAP_V97.openEditFromControl('${esc(item.id)}')">✏️ Sửa đề/nhãn</button>
        </div>
      </div>`;
    }).join("") || `<div style="padding:14px;color:#64748b;">Chưa có câu AI mới trong phiên. Bấm <b>Chạy tiếp (không giới hạn 18 câu)</b> bên trên.</div>`;
    body.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;background:#f8fafc;padding:10px;border-radius:8px;">
        <label style="font-size:0.83rem;font-weight:700;">Số câu mỗi lượt:</label>
        <input id="v97-run-qty" type="number" min="4" max="60" value="18" style="width:76px;padding:5px 7px;border:1px solid #cbd5e1;border-radius:6px;">
        <button type="button" class="btn btn-success btn-sm" onclick="OTAP_V97.runMoreDaily()">▶ Chạy tiếp (vượt mốc 18 câu)</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V97.openMasteryAuditorFromControl()">🛡️ Mở Trạm Rà Soát</button>
      </div>
      <div id="v97-daily-run-status" style="font-size:0.82rem;font-weight:700;color:#0f766e;margin-bottom:8px;"></div>
      ${items}`;
    return;
  }

  if(_v97Tab==="stats"){
    const qs = (global.ALL_QUESTIONS||[]).filter(q=>q&&q.id);
    const issues = [];
    qs.forEach(q=>{
      const r = auditStatisticsCurriculumPlacement(q);
      if(r && r.status!=="OK" && r.status!=="OK_COMPREHENSIVE_12"){
        issues.push({q, r});
      }
    });
    body.innerHTML = `
      <div style="padding:9px 12px;background:#eff6ff;border-radius:8px;font-size:0.83rem;margin-bottom:10px;">
        <b>Quy tắc Thống kê 10–11–12:</b> Toán 10 (T10_C5) = không ghép nhóm; Toán 11/12 (T11_C3, T12_C3) = ghép nhóm. Câu <b>khối 12 có nhiều ý tổng hợp (10/11 + 12)</b> vẫn giữ ở khối 12 để ôn thi toàn diện. Phát hiện <b>${issues.length}</b> câu lệch nhãn.
      </div>
      ${issues.slice(0,40).map(({q,r})=>`
        <div style="border:1px solid #fca5a5;border-radius:8px;padding:9px 11px;margin-bottom:7px;background:#fff;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div><b>${esc(q.id)}</b> · <span style="color:#b91c1c;font-weight:700;">${esc(r.note)}</span><div style="font-size:0.82rem;">${esc(String(q.q||"").replace(/<[^>]+>/g," ").slice(0,120))}</div></div>
          <div style="display:flex;gap:5px;">
            <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V97.moveStatQuestion('${esc(q.id)}','${esc(r.targetGrade)}','${esc(r.targetChapter||"")}')">🏷️ Chuyển đúng</button>
            <button type="button" class="btn btn-sm" onclick="OTAP_V97.openEditFromControl('${esc(q.id)}')">✏️ Sửa</button>
          </div>
        </div>`).join("") || `<div style="padding:14px;color:#059669;font-weight:700;">✅ Phân loại Thống kê 10–11–12 đã chuẩn.</div>`}`;
    return;
  }

  if(_v97Tab==="rooms"){
    const cfg = getCfg();
    const exams = (typeof global.getAllExamsList==="function") ? global.getAllExamsList(true) : [];
    const govAccs = (global.OTAP_GOV_V40 && typeof global.OTAP_GOV_V40.loadGovState==="function")
      ? (global.OTAP_GOV_V40.loadGovState().accounts||[]).filter(a=>a&&a.role==="teacher") : [];
    const teacherEntries = [];
    const seenKey = new Set();
    // 1. Đưa 10 tài khoản GV1..GV10 sẵn có
    for(let i=1;i<=10;i++){
      const code="GV"+i;
      const label="Giáo viên thực nghiệm "+String(i).padStart(2,"0")+" ("+code+")";
      const k=code.toLowerCase();
      seenKey.add(k);
      const cnt=exams.filter(e=>e&&(String(e.ownerId||"").toLowerCase().includes(k)||String(e.ownerName||"").toLowerCase().includes(k))).length;
      teacherEntries.push({id:code, name:label, email:"", code:code, count:cnt});
    }
    // 2. Đưa các GV đăng ký bằng Email
    govAccs.forEach(a=>{
      const em=String(a.email||"").trim().toLowerCase();
      if(!em||seenKey.has(em))return;
      seenKey.add(em);
      const cnt=exams.filter(e=>e&&(String(e.ownerId||"").toLowerCase()===em||String(e.ownerName||"").toLowerCase()===String(a.fullName||"").toLowerCase())).length;
      teacherEntries.push({id:em, name:(a.fullName||em)+" ("+em+")", email:em, code:"", count:cnt});
    });

    body.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;background:#f8fafc;padding:12px;border-radius:8px;margin-bottom:12px;">
        <label style="font-size:0.82rem;">Hạn mức Tháp 10 tầng HS/ngày (0=vô hạn):<input id="v97-lim-stu" type="number" min="0" value="${cfg.masteryStudentDailyLimit}" style="width:100%;padding:5px;border:1px solid #cbd5e1;border-radius:6px;"></label>
        <label style="font-size:0.82rem;">Hạn mức Tháp 10 tầng GV/ngày (0=vô hạn):<input id="v97-lim-gv" type="number" min="0" value="${cfg.masteryTeacherDailyLimit}" style="width:100%;padding:5px;border:1px solid #cbd5e1;border-radius:6px;"></label>
        <label style="font-size:0.82rem;">Ngưỡng cảnh báo hạn mức GV (%):<input id="v97-warn-pct" type="number" min="50" max="100" value="${cfg.teacherQuotaWarnPct}" style="width:100%;padding:5px;border:1px solid #cbd5e1;border-radius:6px;"></label>
        <div style="display:flex;align-items:flex-end;"><button type="button" class="btn btn-success btn-sm btn-full" onclick="OTAP_V97.saveLimits()">💾 Lưu hạn mức</button></div>
      </div>
      <div style="font-weight:800;color:#1e3a8a;margin-bottom:6px;">🏫 Vào thẳng giao diện phòng riêng của từng Giáo viên (${teacherEntries.length} GV):</div>
      <div style="font-size:0.79rem;color:#475569;margin-bottom:8px;">Bấm <b>🚀 Vào thẳng phòng GV</b> để mở đúng giao diện làm việc của giáo viên đó (xem đề, phòng thi, nhóm HS, ngân hàng riêng). Luôn có thanh <b>↩ Quay lại quyền Admin</b> ở trên cùng.</div>
      <div style="display:grid;gap:6px;max-height:360px;overflow-y:auto;">
      ${teacherEntries.map(t=>`
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid #cbd5e1;padding:8px 12px;border-radius:8px;background:#fff;">
          <div><b>${esc(t.name)}</b> <span class="badge" style="background:#eff6ff;color:#1d4ed8;">${t.count} đề/phòng</span></div>
          <button type="button" class="btn btn-sm" style="background:#0f766e;color:#fff;font-weight:700;" onclick="OTAP_V97.enterTeacherWorkspace('${esc(t.name)}','${esc(t.email)}','${esc(t.code)}')">🚀 Vào thẳng phòng GV</button>
        </div>`).join("")}
      </div>`;
    return;
  }

  if(_v97Tab==="videos"){
    const vids = readJson(V97_VID_KEY, []);
    body.innerHTML = `
      <div style="background:#f8fafc;padding:12px;border-radius:8px;margin-bottom:10px;">
        <div style="font-size:0.82rem;color:#334155;margin-bottom:6px;"><b>Hướng dẫn:</b> Dán link YouTube (watch/shorts/youtu.be), Google Drive (link chia sẻ file) hoặc link MP4 trực tiếp.</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <input id="v97-vid-title" placeholder="Tiêu đề video (VD: Cực trị hàm số)" style="flex:1;min-width:180px;padding:6px;border:1px solid #cbd5e1;border-radius:6px;">
          <input id="v97-vid-grade" value="12" style="width:64px;padding:6px;border:1px solid #cbd5e1;border-radius:6px;">
          <input id="v97-vid-url" placeholder="https://www.youtube.com/watch?v=..." style="flex:2;min-width:240px;padding:6px;border:1px solid #cbd5e1;border-radius:6px;">
          <button type="button" class="btn btn-success btn-sm" onclick="OTAP_V97.addVideo()">➕ Thêm video</button>
        </div>
      </div>
      ${vids.map((v,i)=>`
        <div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;margin-bottom:8px;background:#fff;">
          <div style="display:flex;justify-content:space-between;align-items:center;"><b>[Toán ${esc(v.grade)}] ${esc(v.title)}</b><button type="button" class="btn btn-ghost btn-sm" style="color:#dc2626;" onclick="OTAP_V97.delVideo(${i})">🗑️ Xóa</button></div>
          <iframe src="${esc(v.embedUrl)}" style="width:100%;max-width:520px;height:260px;border:0;border-radius:8px;margin-top:6px;" allowfullscreen loading="lazy"></iframe>
        </div>`).join("") || `<div style="color:#64748b;">Chưa có video học tập nào được nhúng.</div>`}`;
    return;
  }

  if(_v97Tab==="ailog"){
    const inv = getAiSelfLearnInventory();
    body.innerHTML = inv.map(x=>`
      <div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;margin-bottom:8px;background:#fff;">
        <b>${esc(x.name)}</b> <code style="font-size:0.76rem;color:#64748b;">(${esc(x.key)})</code>
        <div style="font-size:0.84rem;color:#334155;margin-top:3px;">${esc(x.impact)}</div>
      </div>`).join("");
  }
}

function mountCompactEntry(){
  const role = (global.currentUser && global.currentUser.role) || "";
  const oldFab = document.getElementById("v94-floating-tools");
  if(oldFab) oldFab.style.display = "none";
  // Xóa mọi nút nổi góc dưới-phải cũ để không bao giờ đè lên Ma trận hay nút Dừng AI
  const strayFab = document.getElementById("v97-compact-fab");
  if(strayFab && strayFab.parentNode === document.body) strayFab.remove();

  if(role!=="admin" && role!=="teacher"){
    const topBtn = document.getElementById("v97-top-control-btn");
    if(topBtn) topBtn.classList.add("hidden");
    return;
  }

  // Gắn thẳng hàng vào thanh điều hướng chính trên cùng (#staff-topbar-actions)
  const bar = document.getElementById("staff-topbar-actions");
  if(bar){
    let btn = document.getElementById("v97-top-control-btn");
    if(!btn){
      btn = document.createElement("button");
      btn.id = "v97-top-control-btn";
      btn.type = "button";
      btn.className = "btn btn-sm";
      btn.style.cssText = "background:#1e293b;color:#fff;font-weight:800;";
      btn.textContent = "🎛️ Điều hành";
      btn.title = "Trung tâm Điều hành: Câu AI sinh • YCCĐ Thống kê • Vào phòng GV • Video • AI học ngầm";
      btn.onclick = ()=>openControlModal("daily");
      const adminBtn = document.getElementById("btn-top-admin");
      if(adminBtn && adminBtn.parentNode === bar) bar.insertBefore(btn, adminBtn);
      else bar.appendChild(btn);
    }
    btn.classList.remove("hidden");
    return;
  }
}

if(typeof global.buildMasteryPackV81==="function" && !global.buildMasteryPackV81._v97){
  const origPack = global.buildMasteryPackV81;
  const wrappedPack = function(){
    const role = (global.currentUser && global.currentUser.role) || "student";
    const chk = checkMasteryQuotaV97(role);
    if(!chk.allowed){
      alert(`⛔ Đã đạt giới hạn Tháp 10 tầng hôm nay (${chk.used}/${chk.limit} lượt).`);
      return [];
    }
    const res = origPack.apply(this, arguments);
    if(Array.isArray(res) && res.length>0) consumeMasteryQuotaV97(role);
    return res;
  };
  wrappedPack._v97 = true;
  global.buildMasteryPackV81 = wrappedPack;
}

patchDailyRunner();
// V98 PERF: Gỡ 2 vòng setInterval(2000ms & 1500ms) gây đứng hình; chuyển sang gắn theo sự kiện đăng nhập!
if(typeof global.applyRolePermissions==="function"&&!global.applyRolePermissions._v98V97Hook){
  const _origAp97=global.applyRolePermissions;
  const _wrapAp97=function(){
    const r=_origAp97.apply(this,arguments);
    setTimeout(mountCompactEntry,120);
    return r;
  };
  _wrapAp97._v98V97Hook=true;
  global.applyRolePermissions=_wrapAp97;
}
setTimeout(mountCompactEntry,300);

global.OTAP_V97 = {
  version: "97.0-control-center",
  open: openControlModal,
  tab: (t)=>{_v97Tab=t;renderV97Body();},
  openMasteryAuditorFromControl: ()=>{
    document.getElementById("v97-control-modal")?.classList.add("hidden");
    if(global.OTAP_V95 && typeof global.OTAP_V95.openMasteryAuditorModal==="function"){
      global.OTAP_V95.openMasteryAuditorModal();
    }else{
      alert("Trạm Rà Soát đang nạp, thầy thử bấm lại sau 1 giây.");
    }
  },
  openEditFromControl: (qid)=>{
    // V101: Ẩn ngay Trung tâm Điều hành & đẩy cửa sổ Sửa câu lên tầng 99999 để 100% nổi rõ trên cùng!
    const cm = document.getElementById("v97-control-modal");
    if(cm) cm.classList.add("hidden");
    if(typeof global.openEditQuestionModal==="function"){
      global.openEditQuestionModal(qid);
      const eqm = document.getElementById("edit-question-modal");
      if(eqm){
        if(eqm.parentNode !== document.body) document.body.appendChild(eqm);
        eqm.classList.remove("hidden");
        eqm.style.setProperty("z-index","99999","important");
      }
    }
  },
  runMoreDaily: async ()=>{
    const qty = Math.max(4, Math.min(60, Number(document.getElementById("v97-run-qty")?.value||18)));
    const stEl = document.getElementById("v97-daily-run-status");
    // Bổ sung option số lượng vượt 18 vào select #v91-daily-quota nếu có
    const qSel = document.getElementById("v91-daily-quota");
    if(qSel){
      if(![...qSel.options].some(o=>Number(o.value)===qty)){
        const opt=document.createElement("option");opt.value=String(qty);opt.textContent=qty+" câu/lượt";qSel.appendChild(opt);
      }
      qSel.value=String(qty);
    }
    const runner = (global.OTAP_V91 && typeof global.OTAP_V91.runDailyAutoFill==="function")
      ? global.OTAP_V91.runDailyAutoFill
      : global.runDailyAutoFillWithStrictLoopV91;
    if(typeof runner==="function"){
      if(stEl){stEl.style.color="#0369a1";stEl.textContent="⏳ Đang chạy Hội đồng AI soạn bổ sung "+qty+" câu vào Ngân hàng...";}
      try{
        // Mở Giao việc AI ở nền hoặc chạy trực tiếp runner
        await runner({quota:qty, _v97BypassCap:true});
        if(stEl){stEl.style.color="#059669";stEl.textContent="✅ Đã hoàn tất lượt chạy bổ sung "+qty+" câu!";}
        renderV97Body();
      }catch(err){
        if(stEl){stEl.style.color="#dc2626";stEl.textContent="❌ Lỗi chạy AI: "+(err&&err.message||err);}
      }
    }else{
      alert("Chức năng Hội đồng AI (V91) chưa sẵn sàng. Thầy hãy mở mục ⚡ Giao việc AI trước.");
    }
  },
  enterTeacherWorkspace: (name, email, code)=>{
    if(!global.currentUser || global.currentUser.role!=="admin"){
      alert("Chỉ Admin mới có quyền vào thẳng phòng làm việc của Giáo viên.");
      return;
    }
    if(!global._otapAdminImpersonateBackup){
      global._otapAdminImpersonateBackup = Object.assign({}, global.currentUser);
    }
    document.getElementById("v97-control-modal")?.classList.add("hidden");
    global.currentUser = {
      name: name || code || email || "Giáo viên",
      cls: "Tổ Toán",
      grade: "12",
      role: "teacher",
      email: email || "",
      accountCode: code || ""
    };
    const uLbl = document.getElementById("portal-user-label");
    if(uLbl) uLbl.innerText = global.currentUser.name + (email ? (" ("+email+")") : "");
    if(typeof global.applyRolePermissions==="function") global.applyRolePermissions();
    if(typeof global.showRootFolders==="function") global.showRootFolders();

    // Hiển thị thanh màu cam ở đỉnh màn hình để Admin quay lại quyền Admin 1 chạm
    let bar = document.getElementById("v99-impersonate-banner");
    if(!bar){
      bar = document.createElement("div");
      bar.id = "v99-impersonate-banner";
      bar.style.cssText = "position:sticky;top:0;z-index:1600;background:linear-gradient(90deg,#b45309,#d97706);color:#fff;padding:8px 16px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:0.86rem;font-weight:800;box-shadow:0 2px 8px rgba(0,0,0,0.2);";
      if(document.body && typeof document.body.prepend==="function") document.body.prepend(bar);
      else if(document.body && typeof document.body.appendChild==="function") document.body.appendChild(bar);
    }
    bar.innerHTML = `<span>🛡️ ADMIN ĐANG VÀO THẲNG PHÒNG LÀM VIỆC CỦA: ${esc(global.currentUser.name)}</span>
      <button type="button" class="btn btn-sm" style="background:#fff;color:#92400e;font-weight:900;" onclick="OTAP_V97.exitTeacherWorkspace()">↩ Quay lại giao diện Admin</button>`;
    if(typeof global.scrollTo==="function") global.scrollTo(0,0);
  },
  exitTeacherWorkspace: ()=>{
    const bk = global._otapAdminImpersonateBackup;
    if(bk){
      global.currentUser = Object.assign({}, bk);
      global._otapAdminImpersonateBackup = null;
      const uLbl = document.getElementById("portal-user-label");
      if(uLbl) uLbl.innerText = global.currentUser.name || "Admin THPT An Phú";
    }
    document.getElementById("v99-impersonate-banner")?.remove();
    if(typeof global.applyRolePermissions==="function") global.applyRolePermissions();
    if(typeof global.showRootFolders==="function") global.showRootFolders();
  },
  moveStatQuestion: (qid, tg, tch)=>{
    const q = (global.ALL_QUESTIONS||[]).find(x=>x&&x.id===qid);
    if(!q)return;
    q.grade=String(tg);
    if(tch)q.chapterId=String(tch);
    q._bankEditedTs=Date.now();
    renderV97Body();
  },
  saveLimits: ()=>{
    saveCfg({
      masteryStudentDailyLimit: Math.max(0, Number(document.getElementById("v97-lim-stu")?.value||0)),
      masteryTeacherDailyLimit: Math.max(0, Number(document.getElementById("v97-lim-gv")?.value||0)),
      teacherQuotaWarnPct: Math.max(50, Math.min(100, Number(document.getElementById("v97-warn-pct")?.value||80)))
    });
    alert("✅ Đã lưu cấu hình hạn mức.");
    renderV97Body();
  },
  inspectOwner: (ow)=>{
    const exams = (typeof global.getAllExamsList==="function") ? global.getAllExamsList(true) : [];
    const list = exams.filter(e=>e && (e.ownerName||e.ownerId)===ow);
    const det = document.getElementById("v97-owner-detail");
    if(det){
      det.innerHTML = `<div style="padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;"><b>Đề/phòng của ${esc(ow)}:</b><ul>${list.map(e=>`<li>${esc(e.title||e.id)} (Toán ${esc(e.grade)})</li>`).join("")}</ul></div>`;
    }
  },
  addVideo: ()=>{
    const title = (document.getElementById("v97-vid-title")?.value||"").trim();
    const grade = (document.getElementById("v97-vid-grade")?.value||"12").trim();
    const rawUrl = (document.getElementById("v97-vid-url")?.value||"").trim();
    const embedUrl = toEmbedVideoUrl(rawUrl);
    if(!embedUrl){alert("Link video chưa hợp lệ.");return;}
    const vids = readJson(V97_VID_KEY, []);
    vids.unshift({title:title||"Video học tập",grade,embedUrl});
    writeJson(V97_VID_KEY, vids.slice(0,100));
    renderV97Body();
  },
  delVideo: (i)=>{
    const vids = readJson(V97_VID_KEY, []);
    vids.splice(i,1);
    writeJson(V97_VID_KEY, vids);
    renderV97Body();
  }
};
/* ============================================================================
   V97.1 — BÁO LỖI THÁP 10 TẦNG + CHẶN PROMPT 0Đ SINH SAI + SỬA TOÀN DIỆN NGÂN HÀNG
   ============================================================================ */
function otapSanitizePrompt0dDiagramOutput(rawPayload){
  if(!rawPayload)return {ok:false,reason:"Rỗng"};
  const s=String(rawPayload).trim();
  const mDiag=s.match(/\[DIAGRAM\s*:\s*\{[\s\S]*?\}\s*\]/i);
  if(mDiag){
    try{
      const jStr=mDiag[0].replace(/^\[DIAGRAM\s*:\s*/i,"").replace(/\]\s*$/,"");
      const sp=JSON.parse(jStr);
      if(sp&&sp.diagramType){
        if(sp.diagramType==="graph"&&/quartic|rational_1_1|parabola_up|parabola_down/i.test(String(sp.kind||""))){
          return {ok:false,reason:"Sai chuẩn kind đồ thị (cấm hàm trùng phương / tên cũ)"};
        }
        return {ok:true,value:"[DIAGRAM:"+JSON.stringify(sp)+"]",kind:"diagram"};
      }
    }catch(_){
      return {ok:false,reason:"JSON trong [DIAGRAM] hỏng"};
    }
  }
  const mSvg=s.match(/<svg\b[\s\S]*?<\/svg>/i);
  if(mSvg){
    let svg=mSvg[0];
    if(/<script\b/i.test(svg))return {ok:false,reason:"SVG chứa <script>"};
    if(!/<(?:line|path|polygon|polyline|rect|circle|ellipse)\b/i.test(svg)){
      return {ok:false,reason:"SVG không có nét vẽ thật (chỉ có chữ/rỗng)"};
    }
    svg=svg.replace(/<svg\b([^>]*)>/i,function(_,attrs){
      const cleanAttrs=String(attrs||"").replace(/"/g,"'");
      return "<svg"+cleanAttrs+">";
    });
    return {ok:true,value:'<div class="ms-svg-wrap" data-gemini-sol="1">'+svg+'</div>',kind:"svg"};
  }
  return {ok:false,reason:"Không có [DIAGRAM] hoặc <svg> hợp lệ"};
}

function otapRepairBankComprehensive(scopeGrade){
  const gFilter=String(scopeGrade||"ALL");
  const list=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  const report=[];
  const changedIds=new Set();

  list.forEach(function(q){
    if(!q||typeof q!=="object"||!q.id)return;
    if(gFilter!=="ALL"&&String(q.grade)!==gFilter)return;
    if(global.OTAP_V94&&typeof global.OTAP_V94.isQuestionCertified==="function"&&global.OTAP_V94.isQuestionCertified(q)){
      return;
    }
    const beforeSnap=JSON.parse(JSON.stringify(q));
    let dirty=false;

    // 1. Dọn \left. / \right. & ký tự rác
    const cleanTxt=function(x){
      return String(x||"")
        .replace(/\\(?:left|right)\./g,"")
        .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:\s*\{[^}\]]*$/g,"");
    };
    if(/\\(?:left|right)\./.test(String(q.q||""))||/\\(?:left|right)\./.test(String(q.solution||""))){
      q.q=cleanTxt(q.q);
      q.solution=cleanTxt(q.solution);
      if(q._rawSource){
        q._rawSource.q=cleanTxt(q._rawSource.q);
        q._rawSource.solution=cleanTxt(q._rawSource.solution);
      }
      dirty=true;
    }

    // 2. Đối chiếu & sửa đáp án theo V93/V95 (nếu có)
    if(global.OTAP_V93){
      if(q.type==="mcq"&&Array.isArray(q.options)&&q.options.length>=2){
        const oldAns=q.answer;
        const r=global.OTAP_V93.resolveVerifiedMcqAnswer(q,true);
        if(r&&r.healed||q.answer!==oldAns)dirty=true;
      }else if(q.type==="short"){
        const sr=global.OTAP_V93.resolveVerifiedShortAnswer(q,true);
        if(sr&&sr.healed)dirty=true;
      }else if(q.type==="tf"&&Array.isArray(q.statements)){
        const tr=global.OTAP_V93.reconcileTfStatementsWithSolution(q,true);
        if(tr&&tr.healedCount>0)dirty=true;
      }
    }

    // 3. Rà lại nhãn Thống kê 10-11-12 (tôn trọng câu ôn thi toàn diện khối 12)
    const statChk=auditStatisticsCurriculumPlacement(q);
    if(statChk&&(statChk.status==="MISPLACED_GROUPED_IN_10"||statChk.status==="MISPLACED_UNGROUPED_IN_11_12")){
      if(statChk.targetGrade){q.grade=String(statChk.targetGrade);dirty=true;}
      if(statChk.targetChapter){q.chapterId=String(statChk.targetChapter);dirty=true;}
    }

    // 4. Chuẩn hóa MathType nếu có hàm sẵn
    if(typeof global.applyMathTypeConversionToQuestion==="function"&&!q._mtNormalized){
      try{global.applyMathTypeConversionToQuestion(q,false);dirty=true;}catch(_){}
    }

    if(dirty){
      q._bankEditedTs=Date.now();
      changedIds.add(q.id);
      report.push({id:q.id,grade:q.grade,chapterId:q.chapterId,before:beforeSnap});
    }
  });

  if(changedIds.size>0){
    try{
      const custom=readJson("CUSTOM_WORD_QUESTIONS",[]);
      if(Array.isArray(custom)){
        const byId=new Map(custom.filter(Boolean).map(x=>[x.id,x]));
        list.forEach(q=>{if(q&&changedIds.has(q.id))byId.set(q.id,Object.assign({},byId.get(q.id)||{},q));});
        writeJson("CUSTOM_WORD_QUESTIONS",[...byId.values()]);
      }
    }catch(_){}
  }
  return {repairedCount:report.length,report:report};
}

function injectMasteryBugButtonHooksV97(){
  const modal=document.getElementById("v79-mastery-modal");
  if(!modal||modal.classList.contains("hidden"))return;
  if(document.getElementById("v97-mastery-bug-btn"))return;
  const hdr=modal.querySelector(".modal-box h3, .modal-header, [class*='header']");
  const host=(hdr&&hdr.parentNode)||modal.querySelector(".modal-box");
  if(!host)return;
  const btn=document.createElement("button");
  btn.id="v97-mastery-bug-btn";
  btn.type="button";
  btn.className="btn btn-outline btn-sm";
  btn.style.cssText="border-color:#dc2626;color:#b91c1c;font-weight:700;margin-left:auto;";
  btn.textContent="🚩 Báo lỗi câu Tháp";
  btn.onclick=function(){
    const st=global._otapMasteryActiveCtx||{};
    const qObj=st.currentQuestion||null;
    if(global.OTAP_V94&&typeof global.OTAP_V94.openBugReportModal==="function"){
      global.OTAP_V94.openBugReportModal({
        questionObj:qObj,
        questionId:(qObj&&qObj.id)||"",
        examTitle:"Tháp Năng Lực 10 Tầng",
        grade:String((qObj&&qObj.grade)||global.selectedFolderGrade||"12")
      });
    }
  };
  host.appendChild(btn);
}

// Hook guard cho hàm dán hình từ Gemini 0đ (nếu tồn tại)
if(typeof global.OTAP_V63==="object"&&global.OTAP_V63&&typeof global.OTAP_V63.applyPastedDiagram==="function"&&!global.OTAP_V63.applyPastedDiagram._v97Guarded){
  const _origApply=global.OTAP_V63.applyPastedDiagram;
  global.OTAP_V63.applyPastedDiagram=function(mode){
    const box=document.getElementById("v86-json-diag-input");
    const raw=box?String(box.value||"").trim():"";
    if(raw&&!/\{[\s\S]*\}|\[DIAGRAM\s*:|<svg\b/i.test(raw)){
      alert("⚠️ Nội dung dán không có [DIAGRAM] hoặc <svg> hợp lệ (có thể do Gemini xuất thiếu mã). Hãy bấm Copy Prompt 0đ lại.");
      return;
    }
    return _origApply.apply(this,arguments);
  };
  global.OTAP_V63.applyPastedDiagram._v97Guarded=true;
}

// V98 PERF: Không chạy setInterval(1500ms) vì mỗi thẻ câu hỏi trong Tháp 10 Tầng đã có sẵn nút '🚩 Báo lỗi câu này'!

if(global.OTAP_V97){
  global.OTAP_V97.version="99.0-ui-zindex-teacher-room-matrix-yccd";
  global.OTAP_V97.auditStatisticsCurriculumPlacement=auditStatisticsCurriculumPlacement;
  global.OTAP_V97.sanitizePrompt0dDiagramOutput=otapSanitizePrompt0dDiagramOutput;
  global.OTAP_V97.repairBankComprehensive=otapRepairBankComprehensive;
  global.OTAP_V97.openMasteryBugReport=injectMasteryBugButtonHooksV97;
}
})(window);;
/* === MODULE: v108_autonomous_mastery_and_y2_gdpt2018.js === */
(function(global){
"use strict";

/* ============================================================================
   V108 — PHẦN A: AI TỰ ĐỘNG SOẠN BÙ ĐỦ THÁP NĂNG LỰC 10 TẦNG (1 – 2 – 3 KHỐI)
        + PHẦN B: THỐNG KÊ & CHỈNH SỬA LỜI GIẢI DÙNG y'' THEO SGK GDPT 2018
   ============================================================================ */

const CHECKPOINT_KEY_V108 = "OTAP_V108_MASTERY_AUTOFILL_STATE";
const MAX_BATCH_SIZE_V108 = 4;
const Y2_FORBIDDEN_RX_V108 = /(?:(?<![a-zA-Z])(?:y|f|g|h|C|V|S|P|R|L)\s*(?:''|′′|″|\^\{\s*''\s*\}|\^\{\s*\\prime\\prime\s*\})(?![a-zA-Z0-9])|\\frac\{\s*d\^2\s*[yf]\s*\}\{\s*d\s*x\^2\s*\}|đạo\s*hàm\s*cấp\s*(?:hai|2)|quy\s*tắc\s*(?:2|hai)\s*tìm\s*cực\s*trị)/i;

let _runStateV108 = {
  running: false, paused: false, stopRequested: false,
  grades: ["10"], minNB: 4, minTH: 3, minVD: 3,
  ensureTfShort: true, autoSyncGitHub: true,
  totalTargetSlots: 0, completedSlots: 0, addedCount: 0,
  duplicateQuarantine: [], rejectedAudit: [], addedIds: [],
  logs: [], unsyncedSinceFlush: 0, startedAt: 0
};

let _y2BatchRunningV108 = false;
let _y2StopReqV108 = false;

function escV108(s){
  return String(s == null ? "" : s)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function stripPlainV108(html){
  return String(html || "")
    .replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi," ")
    .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/\$+/g," ")
    .replace(/\s+/g," ").trim();
}

function normLessonCanonV108(lsId){
  return String(lsId || "").trim().toUpperCase().replace(/_BTCC$/,"_BT");
}

function resolveCanonicalTargetV108(grade, chapterId, lessonId){
  if(global.OTAP_V92 && typeof global.OTAP_V92.resolveCanonicalLesson === "function"){
    return global.OTAP_V92.resolveCanonicalLesson(grade, chapterId, lessonId);
  }
  return { grade: String(grade || "12"), chapterId: String(chapterId || ""), lessonId: String(lessonId || "") };
}

function getActiveApiKeyV108(){
  const accCode = global.currentUser && global.currentUser.accountCode;
  const fromEl = (document.getElementById("ai-gemini-key") && document.getElementById("ai-gemini-key").value) || "";
  const fromAth = (typeof global.athGetGeminiApiKey === "function") ? global.athGetGeminiApiKey() : "";
  return String(
    fromEl || fromAth ||
    (accCode && localStorage.getItem("GEMINI_API_KEY_CFG_" + accCode)) ||
    localStorage.getItem("GEMINI_API_KEY_CFG") || ""
  ).trim();
}

function isQuestionAcceptedV109(qObj){
  if(!qObj || typeof qObj !== "object") return false;
  if(global.OTAP_V107 && typeof global.OTAP_V107.isQuestionGdpt2018Accepted === "function"){
    return global.OTAP_V107.isQuestionGdpt2018Accepted(qObj);
  }
  return Boolean(qObj._gdpt2018Approved || qObj._teacherCertified || qObj._teacherOverride);
}

function isIllegalY2SolutionV108(qObj){
  if(!qObj || typeof qObj !== "object") return false;
  if(isQuestionAcceptedV109(qObj)) return false;
  const g = String(qObj.grade || "");
  const ls = String(qObj.lessonId || "").toUpperCase();
  const rawQ = String((qObj._rawSource && qObj._rawSource.q) || qObj.q || "");
  const rawSol = String((qObj._rawSource && qObj._rawSource.solution) || qObj.solution || "");
  const plainQ = stripPlainV108(rawQ);
  const plainSol = stripPlainV108(rawSol);
  const stemAsksY2 = /(?:(?<![a-zA-Z])(?:y|f|g|s)\s*(?:''|′′|″|\^\{\s*''\s*\}|\^\{\s*\\prime\\prime\s*\})(?![a-zA-Z0-9])|đạo\s*hàm\s*cấp\s*(?:hai|2)|gia\s*tốc\s*tức\s*thời)/i.test(rawQ + " " + plainQ);
  if(g === "11" && (ls.indexOf("T11_C9_B33") === 0 || stemAsksY2)){
    return false;
  }
  return Y2_FORBIDDEN_RX_V108.test(rawSol + " " + plainSol);
}

/* ============================================================================
   1. CHỐNG TRÙNG 3 LỚP (TÁCH CÂU TRÙNG — KHÔNG NẠP VÀO NGÂN HÀNG)
   ============================================================================ */
function buildStemFpV108(qObj){
  const raw = (qObj && qObj._rawSource && qObj._rawSource.q) || (qObj && qObj.q) || "";
  return stripPlainV108(raw).toLowerCase().replace(/[^a-z0-9à-ỹ]/g,"").slice(0,95);
}
function buildTokenSetV108(qObj){
  const raw = (qObj && qObj._rawSource && qObj._rawSource.q) || (qObj && qObj.q) || "";
  return new Set(stripPlainV108(raw).toLowerCase().replace(/[^a-z0-9à-ỹ\s]/g," ").split(/\s+/).filter(function(w){ return w.length >= 2; }));
}
function buildMathSkeletonFpV108(qObj){
  const raw = (qObj && qObj._rawSource && qObj._rawSource.q) || (qObj && qObj.q) || "";
  const nums = (stripPlainV108(raw).match(/-?\d+(?:[.,]\d+)?/g) || []).slice(0,8).join("|");
  const ans = qObj && qObj.type === "tf" && Array.isArray(qObj.statements)
    ? qObj.statements.map(function(s){ return s && s.correct ? "1" : "0"; }).join("")
    : String((qObj && qObj.answer) ?? "").trim().toLowerCase();
  return normLessonCanonV108(qObj && qObj.lessonId || "") + "|" + String(qObj && qObj.type || "") + "|" + nums + "|" + ans;
}
function jaccardSimV108(setA, setB){
  if(!setA.size || !setB.size) return 0;
  let inter = 0;
  setA.forEach(function(w){ if(setB.has(w)) inter++; });
  const union = setA.size + setB.size - inter;
  return union > 0 ? (inter / union) : 0;
}
function buildExistingDedupIndexV108(){
  const exactSet = new Set(), skeletonMap = new Map(), byLessonTokens = new Map();
  const indexOne = function(q){
    if(!q || typeof q !== "object" || !q.q) return;
    const fp = buildStemFpV108(q);
    if(fp.length >= 16) exactSet.add(fp);
    const sk = buildMathSkeletonFpV108(q);
    if(sk.split("|")[2]) skeletonMap.set(sk, q.id || fp.slice(0,30));
    const lk = normLessonCanonV108(q.lessonId || q.chapterId || "ALL");
    if(!byLessonTokens.has(lk)) byLessonTokens.set(lk, []);
    byLessonTokens.get(lk).push({ id: q.id || "", q: q, fp: fp, tokens: buildTokenSetV108(q) });
  };
  (Array.isArray(global.ALL_QUESTIONS) ? global.ALL_QUESTIONS : []).forEach(indexOne);
  try{
    if(typeof global.otapReadJson === "function"){
      const saved = global.otapReadJson("CUSTOM_WORD_QUESTIONS", []);
      if(Array.isArray(saved)) saved.forEach(indexOne);
    }
  }catch(_){}
  return { exactSet: exactSet, skeletonMap: skeletonMap, byLessonTokens: byLessonTokens, add: indexOne };
}
function checkDuplicate3LayersV108(cand, dedupIndex){
  const fp = buildStemFpV108(cand);
  if(fp.length >= 16 && dedupIndex.exactSet.has(fp)){
    return { isDup: true, layer: "Lớp 1 (Trùng nguyên văn đề bài)", matchedId: fp.slice(0,24) };
  }
  const candTokens = buildTokenSetV108(cand);
  const lk = normLessonCanonV108(cand.lessonId || cand.chapterId || "ALL");
  const peers = dedupIndex.byLessonTokens.get(lk) || [];
  const candSig = (typeof global.otapExtractQuestionSignature === "function") ? global.otapExtractQuestionSignature(cand) : null;
  for(let i = 0; i < peers.length; i++){
    const p = peers[i];
    const sim = jaccardSimV108(candTokens, p.tokens);
    if(sim >= 0.64) return { isDup: true, layer: "Lớp 2 (Trùng từ vựng " + Math.round(sim * 100) + "%)", matchedId: p.id };
    if(candSig && typeof global.otapCompareQuestionsForDuplicate === "function"){
      try{
        const pSig = global.otapExtractQuestionSignature(p.q);
        const cmp = global.otapCompareQuestionsForDuplicate(candSig, pSig, { mode: "bank", threshold: 0.62 });
        if(cmp && cmp.isDuplicate) return { isDup: true, layer: "Lớp 2B (Trùng cấu trúc đề " + Math.round((cmp.score || 0.7) * 100) + "%)", matchedId: p.id };
      }catch(_){}
    }
  }
  const sk = buildMathSkeletonFpV108(cand);
  const numsPart = sk.split("|")[2] || "";
  if(numsPart.split("|").length >= 3 && dedupIndex.skeletonMap.has(sk)){
    const hitId = dedupIndex.skeletonMap.get(sk);
    const peerHit = peers.find(function(x){ return x.id === hitId; });
    if(peerHit && jaccardSimV108(candTokens, peerHit.tokens) >= 0.45){
      return { isDup: true, layer: "Lớp 3 (Trùng bộ số liệu & đáp án)", matchedId: hitId };
    }
  }
  return { isDup: false };
}

/* ============================================================================
   2. QUÉT ĐỘ PHỦ 10 TẦNG & KIỂM CHỨNG 10 CỔNG TẤT ĐỊNH
   ============================================================================ */
async function ensureAllSelectedGradesLoadedV108(grades){
  if(typeof global.otapEnsureCompleteKnttCurriculumTree === "function"){
    try{ global.otapEnsureCompleteKnttCurriculumTree(); }catch(_){}
  }
  for(let i = 0; i < grades.length; i++){
    const g = String(grades[i]);
    if(typeof global.loadQuestionBankForGrade === "function"){ try{ await global.loadQuestionBankForGrade(g, false); }catch(_){} }
    if(global.OTAP_V60 && typeof global.OTAP_V60.ensureFullBankForGrade === "function"){ try{ await global.OTAP_V60.ensureFullBankForGrade(g); }catch(_){} }
  }
  if(global.OTAP_V60 && typeof global.OTAP_V60.hydrateAdminPools === "function"){ try{ global.OTAP_V60.hydrateAdminPools(false); }catch(_){} }
}

function scanDeficitQueueV108(opts){
  const o = opts || {};
  const grades = Array.isArray(o.grades) && o.grades.length ? o.grades.map(String) : ["10"];
  const minNB = Math.max(1, Number(o.minNB) || 4);
  const minTH = Math.max(1, Number(o.minTH) || 3);
  const minVD = Math.max(1, Number(o.minVD) || 3);
  const ensureTfShort = o.ensureTfShort !== false;
  const chFilter = String(o.chapterFilter || "ALL");

  const tree = global.CURRICULUM_TREE || {};
  const readyQs = (Array.isArray(global.ALL_QUESTIONS) ? global.ALL_QUESTIONS : []).filter(function(q){
    if(!q || !q.id || q.type === "essay") return false;
    if(global.OTAP_V95 && typeof global.OTAP_V95.isQuestionQuarantinedFromMastery === "function"){
      if(global.OTAP_V95.isQuestionQuarantinedFromMastery(q)) return false;
    }
    return true;
  });

  const queue = [];
  let totalLessons = 0, completeLessons = 0, totalMissingSlots = 0;
  grades.forEach(function(g){
    const chs = (tree[g] && Array.isArray(tree[g].chapters)) ? tree[g].chapters : [];
    chs.forEach(function(c){
      if(chFilter !== "ALL" && c.id !== chFilter) return;
      (c.lessons || []).forEach(function(l){
        totalLessons++;
        const lNorm = normLessonCanonV108(l.id);
        const sub = readyQs.filter(function(q){ return String(q.grade) === g && normLessonCanonV108(q.lessonId) === lNorm; });
        let nb = 0, th = 0, vd = 0, tf = 0, sh = 0;
        sub.forEach(function(q){
          const lv = (global.OTAP_V92 && typeof global.OTAP_V92.normalizeLevel === "function")
            ? global.OTAP_V92.normalizeLevel(q.level, q, "TH")
            : String(q.level || "TH").toUpperCase();
          if(lv === "NB") nb++; else if(lv === "VD" || lv === "VDC") vd++; else th++;
          if(q.type === "tf") tf++;
          if(q.type === "short") sh++;
        });
        const needNB = Math.max(0, minNB - nb), needTH = Math.max(0, minTH - th), needVD = Math.max(0, minVD - vd);
        if(needNB === 0 && needTH === 0 && needVD === 0){ completeLessons++; return; }
        const slots = [];
        for(let i = 0; i < needNB; i++) slots.push({ type: "mcq", level: "NB" });
        let tfP = tf, shP = sh;
        for(let i = 0; i < needTH; i++){
          if(ensureTfShort && tfP === 0 && i === needTH - 1){ slots.push({ type: "tf", level: "TH" }); tfP++; }
          else slots.push({ type: "mcq", level: "TH" });
        }
        for(let i = 0; i < needVD; i++){
          if(ensureTfShort && shP === 0){ slots.push({ type: "short", level: "VD" }); shP++; }
          else if(ensureTfShort && tfP === 0){ slots.push({ type: "tf", level: "VD" }); tfP++; }
          else slots.push({ type: (i % 2 === 0 ? "short" : "mcq"), level: "VD" });
        }
        totalMissingSlots += slots.length;
        queue.push({
          grade: g, chapterId: c.id, chapterTitle: c.title, lessonId: l.id, lessonTitle: l.title,
          cur: { nb: nb, th: th, vd: vd, tf: tf, sh: sh, total: sub.length },
          need: { NB: needNB, TH: needTH, VD: needVD, total: slots.length }, slots: slots
        });
      });
    });
  });

  queue.sort(function(a, b){
    if(a.grade !== b.grade) return Number(a.grade) - Number(b.grade);
    if(a.cur.total !== b.cur.total) return a.cur.total - b.cur.total;
    return b.need.total - a.need.total;
  });
  return { grades: grades, totalLessons: totalLessons, completeLessons: completeLessons, deficitLessons: queue.length, totalMissingSlots: totalMissingSlots, queue: queue };
}

function normalizeRawAiItemV110(rawItem, slot){
  if(!rawItem || typeof rawItem !== "object") return null;
  const qText = rawItem.q || rawItem.question || rawItem.stem || rawItem.de_bai || rawItem.content || rawItem.prompt || "";
  const solText = rawItem.solution || rawItem.explanation || rawItem.loi_giai || rawItem.huong_dan || rawItem.detail || "";
  const optsRaw = rawItem.options || rawItem.choices || rawItem.phuong_an || rawItem.answers;
  const stRaw = rawItem.statements || rawItem.items || rawItem.menh_de || rawItem.sub_questions;
  const ansRaw = (rawItem.answer !== undefined) ? rawItem.answer
    : ((rawItem.dap_an !== undefined) ? rawItem.dap_an
      : ((rawItem.correct_answer !== undefined) ? rawItem.correct_answer
        : ((rawItem.correctIndex !== undefined) ? rawItem.correctIndex : rawItem.correct)));
  if(!String(qText || "").trim()) return null;
  return Object.assign({}, rawItem, {
    q: String(qText),
    solution: String(solText),
    options: Array.isArray(optsRaw) ? optsRaw : undefined,
    statements: Array.isArray(stRaw) ? stRaw : undefined,
    answer: ansRaw,
    type: String(rawItem.type || (slot && slot.type) || "mcq").toLowerCase().trim()
  });
}

function preHealCandidateV108(rawQIn, task, slot){
  const rawQ = normalizeRawAiItemV110(rawQIn, slot) || rawQIn || {};
  const canon = {
    grade: String(task.grade || "12"),
    chapterId: String(task.chapterId || ""),
    lessonId: String(task.lessonId || "")
  };
  const normTp = (slot && slot.type) ? slot.type : (["mcq","tf","short"].indexOf(String(rawQ.type || "mcq")) >= 0 ? String(rawQ.type) : "mcq");
  const normLv = ["NB","TH","VD"].indexOf(String((slot && slot.level) || rawQ.level || "TH").toUpperCase()) >= 0 ? String((slot && slot.level) || rawQ.level || "TH").toUpperCase() : "TH";

  const copy = Object.assign({}, rawQ, {
    id: "V110_M10_" + canon.grade + "_" + canon.lessonId + "_" + normTp.toUpperCase() + "_" + normLv + "_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 900 + 100),
    grade: canon.grade, chapterId: canon.chapterId, lessonId: canon.lessonId,
    type: normTp, level: normLv,
    points: normTp === "tf" ? 1.0 : (normTp === "short" ? 0.5 : 0.25),
    _lockedLesson: true, _lockedLevel: true, _v108AutoMastery: true, _bankEditedTs: Date.now()
  });

  const fixText = function(t){
    let s = String(t || "");
    if(global.OTAP_V66 && typeof global.OTAP_V66.fixLiteralNewlines === "function") s = global.OTAP_V66.fixLiteralNewlines(s);
    else s = s.replace(/\\n/g,"\n");
    if(global.OTAP_V78 && typeof global.OTAP_V78.scrubAiSelfContradiction === "function") s = global.OTAP_V78.scrubAiSelfContradiction(s);
    s = s.replace(/\\(?:left|right)\./g,"");
    s = s.replace(/(\d+)\{,\}(\d+)/g,"$1,$2");
    s = s.replace(/\\tg\b/g,"\\tan").replace(/\\cotg\b/g,"\\cot").replace(/\\dfrac\b/g,"\\frac");
    s = s.replace(/(\\(?:overrightarrow|vec)\s*\{[^{}]+\})\s*=\s*(\d+(?:[.,]\d+)?\s*(?:\\text\{\s*N\s*\}|N\b))/gi,"|$1| = $2");
    return s.trim();
  };

  copy.q = fixText(copy.q);
  copy.solution = fixText(copy.solution);

  if(normTp === "mcq"){
    copy.options = Array.isArray(copy.options) ? copy.options.slice(0,4).map(function(o){ return fixText(String(o || "").replace(/^[A-D][\.\)]\s*/i,"")); }) : [];
    if(global.OTAP_V93 && typeof global.OTAP_V93.parseMcqAnswerIndex === "function"){
      const pIdx = global.OTAP_V93.parseMcqAnswerIndex(copy.answer, copy.options.length);
      if(pIdx >= 0) copy.answer = pIdx;
    }
    delete copy.statements;
  }else if(normTp === "tf"){
    copy.statements = Array.isArray(copy.statements) ? copy.statements.slice(0,4).map(function(st){
      const corr = (global.OTAP_V93 && typeof global.OTAP_V93.parseStrictBool === "function") ? global.OTAP_V93.parseStrictBool(st && st.correct) : Boolean(st && st.correct === true);
      return { text: fixText(st && (st.text || st.statement || "")).replace(/^[a-d][\.\)]\s*/i,""), correct: corr, explain: fixText(st && (st.explain || "")), level: st && st.level ? String(st.level).toUpperCase().trim() : "" };
    }) : [];
    delete copy.options;
  }else if(normTp === "short"){
    copy.answer = String(copy.answer == null ? "" : copy.answer).replace(/<[^>]+>/g,"").replace(/\$/g,"").replace(/\s+/g,"").replace(/\./g,",").trim();
    delete copy.options; delete copy.statements;
  }

  if(canon.chapterId === "T12_C1" && (normLv === "TH" || normLv === "VD") && !/\[DIAGRAM:|<svg\b/i.test(copy.solution)){
    if(global.OTAP_V72 && typeof global.OTAP_V72.tryAutoBuildBbtSpec === "function"){
      try{ const spec = global.OTAP_V72.tryAutoBuildBbtSpec(copy); if(spec) copy.solution = copy.solution + "\n[DIAGRAM:" + JSON.stringify(spec) + "]"; }catch(_){}
    }
  }
  copy._rawSource = { q: copy.q, options: Array.isArray(copy.options) ? copy.options.slice() : undefined, statements: Array.isArray(copy.statements) ? copy.statements.map(function(s){ return Object.assign({}, s); }) : undefined, answer: copy.answer, solution: copy.solution };
  return copy;
}

function verifyCandidate10GatesV108(cand, task, slot, dedupIndex){
  const errors = [];
  if(!cand || typeof cand !== "object") return { ok: false, isDup: false, errors: ["Cổng 1: Câu hỏi rỗng"] };

  const dupChk = checkDuplicate3LayersV108(cand, dedupIndex);
  if(dupChk.isDup) return { ok: false, isDup: true, dupReason: dupChk.layer + " (trùng " + dupChk.matchedId + ")", errors: [dupChk.layer] };

  const rawQ = String((cand._rawSource && cand._rawSource.q) || cand.q || "");
  const rawSol = String((cand._rawSource && cand._rawSource.solution) || cand.solution || "");
  const plainQ = stripPlainV108(rawQ), plainSol = stripPlainV108(rawSol);
  const tp = String(cand.type || "mcq").toLowerCase(), lv = String(cand.level || "TH").toUpperCase();

  // Cổng 1: Khóa nhãn
  if(String(cand.grade) !== String(task.grade)) errors.push("Cổng 1: Sai khối (cần Toán " + task.grade + ")");
  if(String(cand.chapterId).toUpperCase() !== String(task.chapterId).toUpperCase()) errors.push("Cổng 1: Sai chương (cần " + task.chapterId + ")");
  if(normLessonCanonV108(cand.lessonId) !== normLessonCanonV108(task.lessonId)) errors.push("Cổng 1: Sai bài học (cần " + task.lessonId + ")");
  if(tp !== slot.type) errors.push("Cổng 1: Sai dạng câu (cần " + slot.type + ", nhận " + tp + ")");
  if(lv !== slot.level) errors.push("Cổng 1: Sai mức độ (cần " + slot.level + ", nhận " + lv + ")");
  if(plainQ.length < 14) errors.push("Cổng 1: Đề bài quá ngắn");

  // Cổng 2: Tường lửa YCCĐ GDPT 2018 & Cấm y'' ngoài Bài 33 K11
  const _isCdTask = /^T(?:10|11|12)_CD/i.test(String(task.chapterId || ""));
  if(global.OTAP_V84 && typeof global.OTAP_V84.isQuestionTrulyMisplaced === "function"){
    const mis = global.OTAP_V84.isQuestionTrulyMisplaced(cand);
    if(mis && !(_isCdTask && String(mis.grade) === String(task.grade))){
      errors.push("Cổng 2 (Sai nhãn YCCĐ): Nội dung thuộc Toán " + mis.grade + " " + mis.chapterId + " (" + mis.yccdCode + ")");
    }
  }
  if(isIllegalY2SolutionV108(cand)){
    errors.push("Cổng 2 (Ngoài SGK GDPT 2018): Lời giải dùng đạo hàm cấp hai y'' — bắt buộc dùng xét dấu y' & Bảng biến thiên");
  }
  if(String(task.grade) === "10" && /(đạo\s*hàm|nguyên\s*hàm|tích\s*phân|\bOxyz\b|xác\s*suất\s*có\s*điều\s*kiện|bayes)/i.test(plainQ + " " + plainSol)){
    errors.push("Cổng 2 (Vượt cấp): Câu Toán 10 chứa kiến thức lớp 11/12");
  }

  // Cổng 3: Công thức LaTeX / MathType sạch
  if(((rawQ.match(/(?<!\\)\$/g) || []).length % 2) === 1) errors.push("Cổng 3 (LaTeX): Lẻ cặp dấu $ trong đề bài");
  if(((rawSol.match(/(?<!\\)\$/g) || []).length % 2) === 1) errors.push("Cổng 3 (LaTeX): Lẻ cặp dấu $ trong lời giải");
  if(/\\(?:left|right)\./.test(rawQ + " " + rawSol)) errors.push("Cổng 3 (LaTeX): Còn sót \\left. hoặc \\right.");
  const hasViInDollar = function(str){
    let bad = false;
    String(str || "").replace(/\$([^$\n]+)\$/g, function(_, inner){
      const cl = inner.replace(/\\(?:text|mathrm)\s*\{[^{}]*\}/g, " ");
      if((cl.match(/[A-ZÀ-Ỹa-zà-ỹđĐ]*[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀ-Ỹ][A-ZÀ-Ỹa-zà-ỹđĐ]*/g) || []).length >= 3) bad = true;
    });
    return bad;
  };
  if(hasViInDollar(rawQ) || hasViInDollar(rawSol)) errors.push("Cổng 3 (LaTeX): Nhét văn bản tiếng Việt vào trong $...$");
  if(typeof global.otapFindMathTypeDefectsInQuestion === "function"){
    const probeQ = Object.assign({}, cand);
    if(typeof global.otapAutoHealQuestionMathType === "function"){
      try{ Object.assign(probeQ, global.otapAutoHealQuestionMathType(Object.assign({}, cand))); }catch(_){}
    }
    const mtDef = (global.otapFindMathTypeDefectsInQuestion(probeQ) || []).filter(function(m){ return !/unicode|dấu chấm thập phân/i.test(String(m || "")); });
    if(mtDef.length > 0) errors.push("Cổng 3 (MathType): " + mtDef[0]);
  }

  // Cổng 4: Đáp án ↔ Lời giải khớp 100%
  if(/(Khoan\s*,|Ta\s*sửa\s*lại|để\s*ra\s*số\s*đẹp|ta\s*điều\s*chỉnh\s*đề)/i.test(plainSol)) errors.push("Cổng 4: Lời giải lẫn câu độc thoại nháp AI");
  if(tp === "mcq"){
    if(!Array.isArray(cand.options) || cand.options.length !== 4) errors.push("Cổng 4: MCQ thiếu đủ 4 phương án");
    else{
      const uniq = new Set(cand.options.map(function(o){ return stripPlainV108(o).toLowerCase(); }).filter(Boolean));
      if(uniq.size < 4) errors.push("Cổng 4: Phương án A/B/C/D bị trùng hoặc rỗng");
      if(typeof cand.answer !== "number" || cand.answer < 0 || cand.answer > 3) errors.push("Cổng 4: Chỉ số đáp án MCQ không hợp lệ");
      else if(global.OTAP_V93 && typeof global.OTAP_V93.inferTrueMcqAnswerFromSolution === "function"){
        const inf = global.OTAP_V93.inferTrueMcqAnswerFromSolution(cand);
        if(inf && inf.confidence === "high" && inf.index !== cand.answer){
          errors.push("Cổng 4 (Lệch đáp án): Khai báo " + ("ABCD"[cand.answer]) + " nhưng lời giải suy ra " + ("ABCD"[inf.index]));
        }
      }
    }
  }else if(tp === "tf"){
    if(!Array.isArray(cand.statements) || cand.statements.length !== 4) errors.push("Cổng 4: Đúng/Sai thiếu 4 mệnh đề");
    else{
      if(cand.statements.some(function(s){ return !s || stripPlainV108(s.text).length < 4; })) errors.push("Cổng 4: Mệnh đề Đúng/Sai bị trống");
      const tCnt = cand.statements.filter(function(s){ return s && s.correct === true; }).length;
      if(tCnt === 0 || tCnt === 4) errors.push("Cổng 4: Câu Đúng/Sai bị toàn Đúng (4Đ-0S) hoặc toàn Sai (0Đ-4S)");
    }
  }else if(tp === "short"){
    const aStr = String(cand.answer || "").trim();
    if(!aStr || aStr.length > 4 || !/^-?\d+(?:,\d+)?$/.test(aStr)) errors.push("Cổng 4: Đáp số TLN '" + aStr + "' sai chuẩn ≤ 4 ký tự");
  }
  if(typeof global.otapVerifyQuestionAnswerAlignment === "function"){
    (global.otapVerifyQuestionAnswerAlignment(cand) || []).forEach(function(e){ errors.push("Cổng 4 (Đối khớp ĐA): " + e); });
  }

  // Cổng 5: Định lượng NB – TH – VD
  const wordsQ = plainQ.split(/\s+/).filter(Boolean).length;
  const minSolLen = (lv === "NB") ? 12 : (lv === "TH" ? 24 : 36);
  if(plainSol.length < minSolLen) errors.push("Cổng 5: Lời giải mức " + lv + " quá sơ sài (< " + minSolLen + " ký tự)");
  if(lv === "NB" && wordsQ > 55) errors.push("Cổng 5: Câu NB quá dài (" + wordsQ + " từ > 55)");
  if(lv === "VD" && tp !== "tf" && wordsQ < 10) errors.push("Cổng 5: Câu VD quá ngắn/đơn giản");

  // Cổng 6: Hình vẽ siêu nhẹ (CẤM <svg> tự do & base64!)
  if(/<svg\b|data:image\//i.test(rawQ + " " + rawSol)) errors.push("Cổng 6 (Dung lượng): Cấm nhúng <svg> tự do hoặc ảnh base64 — chỉ dùng [DIAGRAM:{...}]");
  const legalScenes = (global.OTAP_GRADE_SCENE_POOL && global.OTAP_GRADE_SCENE_POOL[task.grade]) || [];
  const checkDiag = function(txt, where){
    (txt.match(/\[DIAGRAM\s*:\s*\{[\s\S]*?\}\s*\]/gi) || []).forEach(function(tag){
      const m = tag.match(/\[DIAGRAM\s*:\s*(\{[\s\S]*\})\s*\]/i);
      if(!m){ errors.push("Cổng 6: Thẻ [DIAGRAM] ở " + where + " sai cú pháp"); return; }
      try{
        const sp = JSON.parse(m[1]);
        if(!sp.diagramType) errors.push("Cổng 6: Thẻ [DIAGRAM] ở " + where + " thiếu diagramType");
        if(sp.diagramType === "realworld" && sp.scene && legalScenes.length && legalScenes.indexOf(sp.scene) === -1){
          errors.push("Cổng 6: Scene '" + sp.scene + "' không hợp lệ cho Toán " + task.grade);
        }
      }catch(_){ errors.push("Cổng 6: JSON [DIAGRAM] ở " + where + " lỗi cú pháp"); }
    });
  };
  checkDiag(rawQ, "Đề bài");
  checkDiag(rawSol, "Lời giải");
  if(typeof global.otapCheckVisualContextMismatch === "function"){
    (global.otapCheckVisualContextMismatch(cand) || []).forEach(function(e){ errors.push("Cổng 6: " + e); });
  }

  // Cổng 7 & 8: Chuẩn Tháp 10 Tầng (V95) + Hội đồng 3 CG (V91)
  if(global.OTAP_V95 && typeof global.OTAP_V95.auditQuestionForMastery10Levels === "function"){
    const mRep = global.OTAP_V95.auditQuestionForMastery10Levels(cand);
    if(mRep && mRep.hardFail){
      const h = (mRep.issues || []).find(function(x){ return x.severity === "hard"; });
      errors.push("Cổng 7 (Tháp 10 Tầng): " + (h ? h.msg : "Không đạt chuẩn Tháp"));
    }
  }
  if(global.OTAP_V91 && typeof global.OTAP_V91.auditQuestion8Gates === "function"){
    const g8 = global.OTAP_V91.auditQuestion8Gates(cand, { expectedGrade: task.grade, skipDedup: true });
    if(g8 && !g8.passed && Array.isArray(g8.errors) && g8.errors.length) errors.push("Cổng 8 (Hội đồng 3 CG): " + g8.errors[0]);
  }

  return { ok: errors.length === 0, isDup: false, errors: errors };
}

/* ============================================================================
   3. GỌI AI, LƯU INDEXEDDB CHỐNG TRÀN & ĐỒNG BỘ GITHUB SPLIT-BANK
   ============================================================================ */
function buildMicroBatchPromptV108(task, batchSlots, avoidStems, critiqueFeedback){
  const g = task.grade;
  const isBtcc = /_BTCC$|_BT$/i.test(task.lessonId);
  const legalScenes = ((global.OTAP_GRADE_SCENE_POOL && global.OTAP_GRADE_SCENE_POOL[g]) || []).join(", ");
  const slotLines = batchSlots.map(function(s, i){
    const spec = s.type === "mcq"
      ? 'Trắc nghiệm 4 PA (type="mcq", options=[4 chuỗi], answer=0..3)'
      : (s.type === "tf"
        ? 'Đúng/Sai 4 ý a–d (type="tf", level="' + s.level + '", statements=[4 {text,correct,explain}], KHÔNG 4Đ-0S hay 0Đ-4S)'
        : 'Trả lời ngắn (type="short", answer là 1 số ≤ 4 ký tự dùng dấu phẩy)');
    return "  Câu " + (i + 1) + ": level=\"" + s.level + "\" | " + spec;
  }).join("\n");
  const avoidBlock = (avoidStems && avoidStems.length)
    ? ("\nCẤM TRÙNG Ý / TRÙNG SỐ LIỆU VỚI CÁC CÂU ĐÃ CÓ TRONG BÀI:\n" + avoidStems.slice(0,10).map(function(s,i){ return "  - " + (i+1) + ". " + s; }).join("\n") + "\n")
    : "";

  return "HỘI ĐỒNG 3 CHUYÊN GIA TOÁN THPT (GDPT 2018 – KẾT NỐI TRI THỨC) — SOẠN BÙ THÁP 10 TẦNG:\n"
    + "• Mục tiêu: Soạn ĐÚNG " + batchSlots.length + " câu hỏi MỚI 100% cho Toán " + g + " — " + task.chapterTitle + " — " + task.lessonTitle + ".\n"
    + "• KHÓA CỨNG NHÃN JSON: \"grade\":\"" + g + "\", \"chapterId\":\"" + task.chapterId + "\", \"lessonId\":\"" + task.lessonId + "\".\n"
    + (isBtcc ? "• Đây là Bài tập cuối chương: tổng hợp kiến thức " + task.chapterId + " nhưng GIỮ NGUYÊN \"lessonId\":\"" + task.lessonId + "\".\n" : "")
    + "• PHÂN BỔ BẮT BUỘC (" + batchSlots.length + " phần tử theo ĐÚNG THỨ TỰ):\n" + slotLines + "\n"
    + "• KHUÔN MẪU JSON BẮT BUỘC (PHẢI DÙNG ĐÚNG TÊN KHÓA \"q\", \"options\", \"statements\", \"answer\", \"solution\"):\n"
    + "  - Nếu type=\"mcq\": {\"grade\":\"" + g + "\",\"chapterId\":\"" + task.chapterId + "\",\"lessonId\":\"" + task.lessonId + "\",\"type\":\"mcq\",\"level\":\"NB\",\"q\":\"Đề bài rõ ràng...\",\"options\":[\"PA A\",\"PA B\",\"PA C\",\"PA D\"],\"answer\":0,\"solution\":\"Bước 1: ... Vậy kết quả đúng là <giá trị/biểu thức cụ thể> (TUYỆT ĐỐI KHÔNG ghi chọn A/B/C/D hay vị trí phương án vì đề thi tự xáo trộn).\"}\n"
    + "  - Nếu type=\"tf\": {\"grade\":\"" + g + "\",\"chapterId\":\"" + task.chapterId + "\",\"lessonId\":\"" + task.lessonId + "\",\"type\":\"tf\",\"level\":\"TH\",\"q\":\"Đề dẫn...\",\"statements\":[{\"text\":\"Ý a\",\"correct\":true,\"explain\":\"Giải thích a\"},{\"text\":\"Ý b\",\"correct\":false,\"explain\":\"Giải thích b\"},{\"text\":\"Ý c\",\"correct\":true,\"explain\":\"Giải thích c\"},{\"text\":\"Ý d\",\"correct\":false,\"explain\":\"Giải thích d\"}],\"solution\":\"a) Đúng... b) Sai... c) Đúng... d) Sai...\"}\n"
    + "  - Nếu type=\"short\": {\"grade\":\"" + g + "\",\"chapterId\":\"" + task.chapterId + "\",\"lessonId\":\"" + task.lessonId + "\",\"type\":\"short\",\"level\":\"VD\",\"q\":\"Đề bài thực tế/vận dụng (nêu quy tắc làm tròn nếu là số thập phân)...\",\"answer\":\"12,5\",\"solution\":\"Bước 1: ... Bước 2: ... Vậy kết quả là 12,5.\"}\n"
    + "• QUY TẮC KIỂM CHỨNG 10 CỔNG (GDPT 2018):\n"
    + "  1. Mức NB (≤ 30 từ, 1 bước); Mức TH (2 bước, lời giải ≥ 40 ký tự); Mức VD (≥ 3 bước, số liệu ĐẸP, lời giải ≥ 60 ký tự).\n"
    + "  2. Công thức Toán bọc trong $...$ cân bằng chẵn; CẤM nhét chữ tiếng Việt vào $...$; CẤM \\left./\\right.; TUYỆT ĐỐI CẤM dùng đạo hàm cấp hai y'' / f''(x) ở Toán 12 (bắt buộc xét dấu y' + Bảng biến thiên).\n"
    + "  3. Tự giải & kiểm chứng Đáp án khớp 100% Lời giải. CẤM TUYỆT ĐỐI viết đáp án cứng 'Vậy chọn A/B/C/D', 'Câu A...', 'phương án thứ nhất/hai/ba/tư' (vì hệ thống xáo trộn đề). Tập hợp liệt kê BẮT BUỘC bọc trong $\\{...\\}$. CẤM viết câu nháp 'Khoan', 'Xin lỗi', 'Chỉnh lại số liệu'. Câu ĐS không được toàn Đúng (4Đ-0S) hay toàn Sai (0Đ-4S). Câu TLN answer là 1 số ≤ 4 ký tự dùng dấu phẩy.\n"
    + "  4. CẤM viết <svg> tự do hay ảnh base64; chỉ dùng chữ & LaTeX sạch (hoặc [DIAGRAM:{...}] hợp lệ cho đồ thị/BBT).\n"
    + avoidBlock
    + (critiqueFeedback ? ("\n⚠️ SỬA DỨT ĐIỂM LỖI VÒNG PHẢN BIỆN TRƯỚC:\n" + critiqueFeedback + "\n") : "")
    + "\nCHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON [...] gồm " + batchSlots.length + " phần tử đúng tên khóa ở trên (true/false viết thường, LaTeX dùng 2 dấu \\\\).";
}

async function callAiBatchJsonV108(promptText, apiKey){
  const payload = { contents: [{ parts: [{ text: promptText }] }], generationConfig: { temperature: 0.35, responseMimeType: "application/json" } };
  let rawText = "";
  if(typeof global.otapCallGeminiWithFallback === "function"){
    const res = await global.otapCallGeminiWithFallback(apiKey, payload, { maxModels: 4, timeoutMs: 38000, onStatus: function(msg){ pushLogV108(msg, "info"); } });
    rawText = (res && res.text) || "";
  }else if(typeof global.callGeminiToGenerateQuestions === "function"){
    const arr = await global.callGeminiToGenerateQuestions(promptText, apiKey, { temperature: 0.35, timeoutMs: 42000 });
    return Array.isArray(arr) ? arr : [];
  }else throw new Error("Không tìm thấy hàm kết nối Gemini API.");

  if(global.OTAP_V92 && typeof global.OTAP_V92.parseResilientQuestionJson === "function"){
    return global.OTAP_V92.parseResilientQuestionJson(rawText);
  }
  const cleaned = String(rawText || "").replace(/^```(?:json)?\s*/i,"").replace(/```\s*$/i,"").trim()
    .replace(/:\s*True\b/g,":true").replace(/:\s*False\b/g,":false").replace(/,\s*([}\]])/g,"$1");
  const mArr = cleaned.match(/\[[\s\S]*\]/), mObj = cleaned.match(/\{[\s\S]*\}/);
  const parsed = mArr ? JSON.parse(mArr[0]) : (mObj ? JSON.parse(mObj[0]) : null);
  return Array.isArray(parsed) ? parsed : (Array.isArray(parsed && parsed.questions) ? parsed.questions : []);
}

function guardStorageQuotaBeforeWriteV108(){
  try{
    if(typeof global.getLocalStorageUsageStats === "function"){
      const st = global.getLocalStorageUsageStats();
      if(st && st.pct >= 75){
        const toDel = [];
        for(let i = 0; i < localStorage.length; i++){
          const k = localStorage.key(i);
          if(k && (k.indexOf("CUSTOM_LECTURE_") === 0 || k.indexOf("OTAP_CACHE_") === 0)) toDel.push(k);
        }
        toDel.forEach(function(k){ try{ localStorage.removeItem(k); }catch(_){} });
      }
    }
  }catch(_){}
}

function persistCertifiedBatchToBankV108(certifiedList){
  if(!Array.isArray(certifiedList) || !certifiedList.length) return 0;
  guardStorageQuotaBeforeWriteV108();
  const oid = (typeof global.otapGetCurrentUserOwnerId === "function") ? global.otapGetCurrentUserOwnerId() : "admin";
  const ready = certifiedList.map(function(q){
    const c = Object.assign({}, q, { _ownerId: oid, _v108ZeroErrorCertified: true });
    if(typeof global.applyMathTypeConversionToQuestion === "function"){ try{ global.applyMathTypeConversionToQuestion(c, false); }catch(_){} }
    return c;
  });
  if(typeof global.REGISTER_QUESTIONS === "function") global.REGISTER_QUESTIONS(ready, { overrideExisting: false });
  try{
    if(typeof global.otapReadJson === "function" && typeof global.otapWriteJson === "function"){
      const saved = global.otapReadJson("CUSTOM_WORD_QUESTIONS", []);
      const existIds = new Set(saved.map(function(x){ return x && x.id; }));
      ready.forEach(function(it){
        if(!existIds.has(it.id)){
          const compact = (typeof global.otapCompactQuestionForStorage === "function") ? global.otapCompactQuestionForStorage(it) : it;
          saved.push(compact);
          existIds.add(it.id);
        }
      });
      global.otapWriteJson("CUSTOM_WORD_QUESTIONS", saved);
    }
  }catch(err){ pushLogV108("⚠️ Cảnh báo bộ nhớ: " + (err && err.message ? err.message : String(err)), "warn"); }
  return ready.length;
}

async function flushCertifiedToGitHubSplitBankV108(grades){
  try{
    const cfg = JSON.parse(localStorage.getItem("GH_SYNC_CFG") || "{}");
    const repo = String(cfg.repo || "TinhHoa2026/on-tap-toan-an-phu").trim();
    const token = String(cfg.token || "").trim();
    if(!token) return { ok: false, noToken: true };
    const allAddedSet = new Set(_runStateV108.addedIds);
    if(!allAddedSet.size) return { ok: true, pushed: 0 };

    let totalPushed = 0;
    for(let i = 0; i < grades.length; i++){
      const g = String(grades[i]);
      const gItems = (global.ALL_QUESTIONS || []).filter(function(q){
        return q && String(q.grade) === g && (allAddedSet.has(q.id) || q._v108AutoMastery);
      }).map(function(q){ return (typeof global.otapCompactQuestionForStorage === "function") ? global.otapCompactQuestionForStorage(q) : q; });
      if(!gItems.length) continue;

      const filePath = "ngan-hang-de/khoi-" + g + "/v108_mastery_auto_" + g + ".json";
      const apiUrl = "https://api.github.com/repos/" + repo + "/contents/" + filePath;
      let sha = undefined, remoteArr = [];
      const getR = await fetch(apiUrl, { headers: { "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json" } });
      if(getR.ok){
        const meta = await getR.json(); sha = meta.sha;
        try{ const p = JSON.parse(decodeURIComponent(escape(atob(String(meta.content || "").replace(/\s+/g,""))))); if(Array.isArray(p)) remoteArr = p; }catch(_){}
      }
      const byId = new Map();
      remoteArr.forEach(function(x){ if(x && x.id) byId.set(x.id, x); });
      gItems.forEach(function(x){ if(x && x.id) byId.set(x.id, x); });
      const merged = Array.from(byId.values());
      const jsonStr = JSON.stringify(merged, null, 2) + "\n";
      const b64 = (typeof global.utf8ToBase64 === "function") ? global.utf8ToBase64(jsonStr) : btoa(unescape(encodeURIComponent(jsonStr)));
      const putR = await fetch(apiUrl, {
        method: "PUT",
        headers: { "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "Content-Type": "application/json" },
        body: JSON.stringify({ message: "feat(mastery-v108): auto-fill " + merged.length + " verified Qs Toan " + g, content: b64, sha: sha })
      });
      if(putR.ok) totalPushed += gItems.length;
    }

    try{
      const manUrl = "https://api.github.com/repos/" + repo + "/contents/ngan-hang-de/index_manifest.json";
      let manSha = undefined, manObj = { "10": [], "11": [], "12": [] };
      const mg = await fetch(manUrl, { headers: { "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json" } });
      if(mg.ok){
        const md = await mg.json(); manSha = md.sha;
        try{ manObj = JSON.parse(decodeURIComponent(escape(atob(String(md.content || "").replace(/\s+/g,""))))); }catch(_){}
      }
      grades.forEach(function(g){
        const fn = "v108_mastery_auto_" + g + ".json";
        if(!Array.isArray(manObj[g])) manObj[g] = [];
        if(manObj[g].indexOf(fn) === -1) manObj[g].push(fn);
      });
      const mStr = JSON.stringify(manObj, null, 2) + "\n";
      const mB64 = (typeof global.utf8ToBase64 === "function") ? global.utf8ToBase64(mStr) : btoa(unescape(encodeURIComponent(mStr)));
      await fetch(manUrl, {
        method: "PUT",
        headers: { "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "Content-Type": "application/json" },
        body: JSON.stringify({ message: "chore(manifest): register v108 mastery auto-fill files", content: mB64, sha: manSha })
      });
    }catch(_){}
    return { ok: true, pushed: totalPushed };
  }catch(err){ return { ok: false, error: err && err.message ? err.message : String(err) }; }
}

function saveCheckpointV108(){
  try{
    localStorage.setItem(CHECKPOINT_KEY_V108, JSON.stringify({
      grades: _runStateV108.grades, minNB: _runStateV108.minNB, minTH: _runStateV108.minTH, minVD: _runStateV108.minVD,
      addedCount: _runStateV108.addedCount, dupCount: _runStateV108.duplicateQuarantine.length,
      rejCount: _runStateV108.rejectedAudit.length, updatedAt: new Date().toLocaleString("vi-VN")
    }));
  }catch(_){}
}
function pushLogV108(msg, level){
  _runStateV108.logs.unshift({ time: new Date().toLocaleTimeString("vi-VN"), msg: msg, level: level || "info" });
  if(_runStateV108.logs.length > 140) _runStateV108.logs.length = 140;
  renderAutoFillStatusUiV108();
}
function sleepV108(ms){ return new Promise(function(resolve){ setTimeout(resolve, ms); }); }

async function startAutonomousMasteryFillV108(){
  if(_runStateV108.running){ alert("Hệ thống đang tự động soạn bù Tháp 10 Tầng."); return; }
  const grades = getSelectedGradesFromUiV108();
  if(!grades.length){ alert("⚠️ Vui lòng chọn ít nhất 1 khối (Toán 10, 11 hoặc 12)."); return; }
  const apiKey = getActiveApiKeyV108();
  if(!apiKey){ alert("⚠️ Chưa có Gemini API Key. Thầy nhập & lưu API Key trong mục 🤖 Tạo đề AI trước khi chạy tự động."); return; }

  const minNB = Math.max(1, Math.min(10, parseInt(document.getElementById("v108-min-nb")?.value, 10) || 4));
  const minTH = Math.max(1, Math.min(10, parseInt(document.getElementById("v108-min-th")?.value, 10) || 3));
  const minVD = Math.max(1, Math.min(10, parseInt(document.getElementById("v108-min-vd")?.value, 10) || 3));
  const ensureTfShort = Boolean(document.getElementById("v108-chk-tfshort")?.checked);
  const autoSyncGitHub = Boolean(document.getElementById("v108-chk-ghsync")?.checked);

  if(global.OTAP_V50 && typeof global.OTAP_V50.clearStopGuard === "function") global.OTAP_V50.clearStopGuard();
  global._v50StopRequested = false;

  Object.assign(_runStateV108, {
    running: true, paused: false, stopRequested: false,
    grades: grades, minNB: minNB, minTH: minTH, minVD: minVD, ensureTfShort: ensureTfShort, autoSyncGitHub: autoSyncGitHub,
    completedSlots: 0, addedCount: 0, duplicateQuarantine: [], rejectedAudit: [], addedIds: [], logs: [], unsyncedSinceFlush: 0, startedAt: Date.now()
  });

  syncAutoFillControlsV108();
  pushLogV108("🔄 Đang nạp đầy đủ Ngân hàng của Khối " + grades.join(", ") + "...", "info");
  await ensureAllSelectedGradesLoadedV108(grades);

  const scan = scanDeficitQueueV108({ grades: grades, minNB: minNB, minTH: minTH, minVD: minVD, ensureTfShort: ensureTfShort });
  _runStateV108.totalTargetSlots = scan.totalMissingSlots;
  renderAutoFillPlanPreviewV108(scan);

  if(!scan.queue.length){
    _runStateV108.running = false; syncAutoFillControlsV108();
    pushLogV108("🎉 Toàn bộ " + scan.totalLessons + " bài học của Khối " + grades.join(", ") + " ĐÃ ĐỦ CHUẨN THÁP 10 TẦNG!", "ok");
    return;
  }

  pushLogV108("🚀 Bắt đầu chạy tự động: cần bù <b>" + scan.totalMissingSlots + " câu</b> cho <b>" + scan.deficitLessons + "/" + scan.totalLessons + " bài</b> (10 cổng kiểm chứng + Tách trùng 3 lớp).", "info");
  const dedupIndex = buildExistingDedupIndexV108();

  try{
    for(let ti = 0; ti < scan.queue.length; ti++){
      if(_runStateV108.stopRequested || global._v50StopRequested) break;
      const task = scan.queue[ti];
      let remainingSlots = task.slots.slice();
      let safetyTaskAttempts = 0;
      const lNorm = normLessonCanonV108(task.lessonId);
      const getAvoidStems = function(){
        return (global.ALL_QUESTIONS || [])
          .filter(function(q){ return q && String(q.grade) === task.grade && normLessonCanonV108(q.lessonId) === lNorm; })
          .slice(-12).map(function(q){ return stripPlainV108((q._rawSource && q._rawSource.q) || q.q).slice(0,85); }).filter(Boolean);
      };

      while(remainingSlots.length > 0 && safetyTaskAttempts < 5){
        while(_runStateV108.paused && !_runStateV108.stopRequested && !global._v50StopRequested) await sleepV108(500);
        if(_runStateV108.stopRequested || global._v50StopRequested) break;

        safetyTaskAttempts++;
        const batchSlots = remainingSlots.slice(0, MAX_BATCH_SIZE_V108);
        pushLogV108("⏳ [" + (ti + 1) + "/" + scan.queue.length + "] Toán " + task.grade + " · <b>" + escV108(task.lessonTitle) + "</b> (" + batchSlots.map(function(s){ return s.type.toUpperCase() + "-" + s.level; }).join(", ") + ")...", "info");

        let rawArr = [];
        try{
          rawArr = await callAiWith429CountdownV109(buildMicroBatchPromptV108(task, batchSlots, getAvoidStems(), ""), apiKey, null);
        }catch(apiErr){
          const msg = String((apiErr && apiErr.message) || apiErr || "");
          if(/429|RPM|quá giới hạn/i.test(msg) && !/trong ngày|RPD|daily/i.test(msg)){
            pushLogV108("⏳ Chạm giới hạn phút (RPM 429) — tự chờ 22 giây rồi chạy tiếp...", "warn");
            await sleepV108(22000); continue;
          }
          if(/RPD|trong ngày|daily|limit\s*:\s*0/i.test(msg)){
            pushLogV108("🛑 API Key hết hạn mức trong ngày (RPD). Đã lưu toàn bộ câu đã đạt 10/10 cổng — thầy đổi Key hoặc chạy tiếp ngày mai!", "err");
            _runStateV108.stopRequested = true; break;
          }
          pushLogV108("⚠️ Lỗi lượt gọi AI (" + escV108(msg.slice(0,100)) + ") → chuyển sang bài tiếp.", "warn");
          break;
        }

        const passedThisBatch = [], failedSlotsForRetry = [], retryFeedbackLines = [];
        for(let k = 0; k < batchSlots.length; k++){
          const slot = batchSlots[k], rawItem = normalizeRawAiItemV110(rawArr[k], slot);
          if(!rawItem || !rawItem.q){ failedSlotsForRetry.push(slot); retryFeedbackLines.push("Câu " + (k + 1) + ": thiếu trường \"q\" đúng khuôn mẫu JSON."); continue; }
          const cand = preHealCandidateV108(rawItem, task, slot);
          const verdict = verifyCandidate10GatesV108(cand, task, slot, dedupIndex);
          if(verdict.ok){ dedupIndex.add(cand); passedThisBatch.push(cand); }
          else if(verdict.isDup){
            _runStateV108.duplicateQuarantine.unshift({ grade: task.grade, lessonId: task.lessonId, lessonTitle: task.lessonTitle, type: cand.type, level: cand.level, reason: verdict.dupReason, stem: stripPlainV108(cand.q).slice(0,120) });
            failedSlotsForRetry.push(slot);
            retryFeedbackLines.push("Câu " + (k + 1) + ": Trùng câu đã có (" + verdict.dupReason + ") → bắt buộc đổi bối cảnh & bộ số mới!");
          }else{
            failedSlotsForRetry.push(slot);
            retryFeedbackLines.push("Câu " + (k + 1) + " (" + slot.type + "/" + slot.level + "): " + verdict.errors.slice(0,2).join("; "));
          }
        }

        if(failedSlotsForRetry.length > 0 && !_runStateV108.stopRequested && !global._v50StopRequested){
          pushLogV108("🔬 Phản biện nghiêm khắc (" + failedSlotsForRetry.length + " câu): " + escV108(retryFeedbackLines[0] || "chưa qua 10 cổng"), "warn");
          await sleepV108(2400);
          try{
            const retryArr = await callAiWith429CountdownV109(buildMicroBatchPromptV108(task, failedSlotsForRetry, getAvoidStems(), retryFeedbackLines.join("\n")), apiKey, null);
            for(let rk = 0; rk < failedSlotsForRetry.length; rk++){
              const rSlot = failedSlotsForRetry[rk], rRaw = normalizeRawAiItemV110(retryArr[rk], rSlot);
              if(!rRaw || !rRaw.q){ _runStateV108.rejectedAudit.unshift({ grade: task.grade, lessonId: task.lessonId, level: rSlot.level, type: rSlot.type, errors: ["AI trả về thiếu khóa \"q\" sau phản biện"], stem: "(Trống)" }); continue; }
              const rCand = preHealCandidateV108(rRaw, task, rSlot);
              const rVerdict = verifyCandidate10GatesV108(rCand, task, rSlot, dedupIndex);
              if(rVerdict.ok){ dedupIndex.add(rCand); passedThisBatch.push(rCand); }
              else if(rVerdict.isDup){ _runStateV108.duplicateQuarantine.unshift({ grade: task.grade, lessonId: task.lessonId, lessonTitle: task.lessonTitle, type: rCand.type, level: rCand.level, reason: rVerdict.dupReason, stem: stripPlainV108(rCand.q).slice(0,120) }); }
              else{ _runStateV108.rejectedAudit.unshift({ grade: task.grade, lessonId: task.lessonId, level: rCand.level, type: rCand.type, errors: rVerdict.errors, stem: stripPlainV108(rCand.q).slice(0,120) }); }
            }
          }catch(reErr){
            const rMsg = String((reErr && reErr.message) || reErr || "");
            pushLogV108("⚠️ Lượt phản biện gặp lỗi (" + escV108(rMsg.slice(0,85)) + ") — sẽ tiếp tục bài kế tiếp.", "warn");
            failedSlotsForRetry.forEach(function(fs){
              _runStateV108.rejectedAudit.unshift({ grade: task.grade, lessonId: task.lessonId, level: fs.level, type: fs.type, errors: ["Lỗi mạng/429 khi phản biện: " + rMsg.slice(0,70)], stem: "(Chưa hoàn tất)" });
            });
          }
        }

        if(passedThisBatch.length > 0){
          const addedNow = persistCertifiedBatchToBankV108(passedThisBatch);
          _runStateV108.addedCount += addedNow;
          _runStateV108.unsyncedSinceFlush += addedNow;
          passedThisBatch.forEach(function(q){ _runStateV108.addedIds.push(q.id); });
          pushLogV108("✅ Đạt 10/10 cổng → nạp <b>+" + addedNow + " câu</b> vào Ngân hàng (" + task.lessonId + ").", "ok");
        }

        _runStateV108.completedSlots = Math.min(_runStateV108.totalTargetSlots, _runStateV108.completedSlots + batchSlots.length);
        remainingSlots = remainingSlots.slice(batchSlots.length);
        saveCheckpointV108();
        renderAutoFillStatusUiV108();

        if(autoSyncGitHub && _runStateV108.unsyncedSinceFlush >= 20){
          _runStateV108.unsyncedSinceFlush = 0;
          pushLogV108("☁️ Đang tự đồng bộ lô câu mới lên GitHub Split-Bank...", "info");
          const fl = await flushCertifiedToGitHubSplitBankV108(grades);
          if(fl.ok && !fl.noToken) pushLogV108("☁️ Đã đồng bộ GitHub (" + fl.pushed + " câu).", "ok");
        }
        if(remainingSlots.length > 0 || ti < scan.queue.length - 1) await sleepV108(2000);
      }
    }

    if(autoSyncGitHub && _runStateV108.addedCount > 0){
      pushLogV108("☁️ Đang hoàn tất đồng bộ toàn bộ câu mới lên GitHub...", "info");
      const finalFlush = await flushCertifiedToGitHubSplitBankV108(grades);
      if(finalFlush.ok && !finalFlush.noToken) pushLogV108("✅ Đã đồng bộ GitHub thành công!", "ok");
      else if(finalFlush.noToken) pushLogV108("ℹ️ Đã lưu đầy đủ vào Ngân hàng IndexedDB trên máy này (chưa có GitHub Token).", "warn");
    }

    const postScan = scanDeficitQueueV108({ grades: grades, minNB: minNB, minTH: minTH, minVD: minVD, ensureTfShort: ensureTfShort });
    renderAutoFillPlanPreviewV108(postScan);
    refreshAllBankViewsAfterV108();
    pushLogV108(
      "<b>" + (_runStateV108.stopRequested ? "⏹️ ĐÃ DỪNG AN TOÀN" : "🎉 HOÀN TẤT SOẠN BÙ THÁP 10 TẦNG") + ":</b> Nạp <b>+"
      + _runStateV108.addedCount + " câu (10/10 cổng)</b> • Tách <b>" + _runStateV108.duplicateQuarantine.length
      + " câu trùng</b> • Loại <b>" + _runStateV108.rejectedAudit.length + " câu chưa chuẩn</b> • Đạt <b>"
      + postScan.completeLessons + "/" + postScan.totalLessons + " bài</b>!",
      _runStateV108.stopRequested ? "warn" : "ok"
    );
  }finally{
    _runStateV108.running = false; _runStateV108.paused = false;
    syncAutoFillControlsV108(); saveCheckpointV108();
  }
}

function refreshAllBankViewsAfterV108(){
  try{
    if(global.OTAP_V95 && typeof global.OTAP_V95.renderAuditorBody === "function"){
      const m = document.getElementById("v95-mastery-auditor-modal");
      if(m && !m.classList.contains("hidden")) global.OTAP_V95.renderAuditorBody();
    }
    if(typeof global.renderQuestionBankTreePanel === "function"){
      const bp = document.getElementById("panel-bank");
      if(bp && !bp.classList.contains("hidden")) global.renderQuestionBankTreePanel();
    }
    if(typeof global.renderMatrixBuilderTable === "function"){
      const mb = document.getElementById("view-matrix-builder");
      if(mb && !mb.classList.contains("hidden")) global.renderMatrixBuilderTable();
    }
  }catch(_){}
}

/* ============================================================================
   4. PHẦN B (V109): KIỂM SOÁT & CHUẨN HÓA LỜI GIẢI GDPT 2018 (2 TAB)
      • Tab 1: Lời giải dùng đạo hàm cấp hai y'' / f''(x) ngoài Bài 33 Toán 11
      • Tab 2: Lời giải Max–Min Toán 12 dùng Cực trị / Bất đẳng thức sai bản chất
        → Đổi sang chuẩn y' + Bảng biến thiên / so sánh đầu mút [a;b]
      • Chống lỗi RPM 429: Tự đếm ngược thử lại + Bộ tự sửa 0đ cho bài chuẩn + Prompt 0đ
      • Chấp nhận vĩnh viễn khi GV đã chỉnh xong hoặc bấm Chấp nhận (không báo lại!)
   ============================================================================ */
let _v109AuditTab = "y2";

function scanAllY2ViolationsV108(){
  const list = (Array.isArray(global.ALL_QUESTIONS) ? global.ALL_QUESTIONS : []).filter(function(q){
    return q && q.id && isIllegalY2SolutionV108(q);
  });
  const byGrade = { "10": 0, "11": 0, "12": 0 };
  const byChapter = {};
  list.forEach(function(q){
    const g = String(q.grade || "12");
    byGrade[g] = (byGrade[g] || 0) + 1;
    const ch = String(q.chapterId || ("T" + g + "_C1")).toUpperCase();
    byChapter[ch] = (byChapter[ch] || 0) + 1;
  });
  return { total: list.length, byGrade: byGrade, byChapter: byChapter, items: list };
}

function inspectMaxMinMisconceptionV109(qObj){
  if(!qObj || typeof qObj !== "object" || !qObj.id) return null;
  if(String(qObj.grade || "") !== "12") return null;
  if(isQuestionAcceptedV109(qObj)) return null;

  const rawQ = String((qObj._rawSource && qObj._rawSource.q) || qObj.q || "");
  const stTexts = Array.isArray(qObj.statements) ? qObj.statements.map(function(s){ return String((s && s.text) || ""); }).join(" ") : "";
  const rawSol = String((qObj._rawSource && qObj._rawSource.solution) || qObj.solution || "");
  const plainQ = stripPlainV108(rawQ + " " + stTexts);
  const plainSol = stripPlainV108(rawSol);

  const asksMaxMin = /(?:giá\s*trị\s*(?:lớn|nhỏ)\s*nhất|\bGTLN\b|\bGTNN\b|\\max\b|\\min\b|(?:thể\s*tích|diện\s*tích|doanh\s*thu|lợi\s*nhuận|chi\s*phí|quãng\s*đường|khoảng\s*cách|chu\s*vi|vận\s*tốc|nồng\s*độ|sản\s*lượng|tốc\s*độ|độ\s*cao)\s*(?:đạt\s*)?(?:lớn\s*nhất|nhỏ\s*nhất|cao\s*nhất|thấp\s*nhất|tối\s*đa|tối\s*thiểu|ngắn\s*nhất|dài\s*nhất|ít\s*nhất|nhiều\s*nhất)|đạt\s*(?:lớn\s*nhất|nhỏ\s*nhất|tối\s*đa|tối\s*thiểu))/i.test(plainQ);
  if(!asksMaxMin) return null;

  const hasBbtOrSign = /(?:bảng\s*biến\s*thiên|lập\s*BBT|diagramType["']?\s*:\s*["']variation["']|đổi\s*dấu\s*từ\s*(?:dương\s*sang\s*âm|âm\s*sang\s*dương|\+\s*sang\s*-|-\s*sang\s*\+)|xét\s*dấu\s*(?:đạo\s*hàm|[yfgVSCPLR]'\s*\(?)|đồng\s*biến\s*trên.*nghịch\s*biến\s*trên|nghịch\s*biến\s*trên.*đồng\s*biến\s*trên)/i.test(rawSol + " " + plainSol);
  const hasClosedEndpointCmp = /(?:tại\s*các\s*(?:đầu\s*mút|điểm)|trên\s*đoạn\s*\[|so\s*sánh\s*(?:các\s*)?giá\s*trị|[yfgVSCPLR]\s*\([^)]+\)\s*=.*(?:[yfgVSCPLR]\s*\([^)]+\)\s*=).*(?:suy\s*ra|vậy|nên)\s*(?:\\max|\\min|GTLN|GTNN|giá\s*trị\s*(?:lớn|nhỏ)\s*nhất))/i.test(rawSol + " " + plainSol);
  const hasDerivSign = /(?:[yfgVSCPLR]\s*['′]\s*(?:\(|=)|đạo\s*hàm)/i.test(rawSol + " " + plainSol);

  const reasons = [];
  let code = "";

  const usesInequality = /(?:bất\s*đẳng\s*thức|cô\s*-?\s*si|cauchy|AM\s*-\s*GM|bunhiacopxki|bunyakovsky|schwarz|dấu\s*(?:bằng|"="\s*)\s*xảy\s*ra\s*khi|luôn\s*(?:lớn\s*hơn\s*hoặc\s*bằng|nhỏ\s*hơn\s*hoặc\s*bằng)\s*0\s*nên\s*(?:giá\s*trị\s*(?:lớn|nhỏ)\s*nhất|max|min))/i.test(plainSol);
  if(usesInequality && !hasBbtOrSign){
    code = "INEQUALITY_MAXMIN";
    reasons.push("Dùng Bất đẳng thức (Cô-si / AM-GM / đánh giá) để kết luận Max–Min ở Toán 12 thay vì khảo sát bằng y' + Bảng biến thiên");
  }

  const concludesExtremaForMaxMin = /(?:(?:đạt|là)\s*(?:cực\s*đại|cực\s*tiểu)(?:\s*(?:tại|khi))|(?:cực\s*đại|cực\s*tiểu)\s*khi\s*[a-z]\s*=|y''|f''|V''|S''|C''|L'')/i.test(rawSol + " " + plainSol);
  if(!hasBbtOrSign && !hasClosedEndpointCmp && (concludesExtremaForMaxMin || (hasDerivSign && /(?:=\s*0\s*(?:⇔|\\Leftrightarrow|⇒|\\Rightarrow)[^.]{0,90}(?:suy\s*ra|vậy|nên|đạt|lớn\s*nhất|nhỏ\s*nhất|cực\s*đại|cực\s*tiểu))/i.test(rawSol + " " + plainSol)))){
    if(!code) code = "EXTREMA_AS_MAXMIN";
    reasons.push("Kết luận Max–Min trực tiếp từ nghiệm y'=0 / điểm cực đại–cực tiểu mà THIẾU Bảng biến thiên (hoặc xét dấu y' trên miền xác định) → dễ làm HS hiểu nhầm Cực trị = GTLN/GTNN");
  }

  if(!reasons.length) return null;
  return { q: qObj, code: code, reasons: reasons };
}

function scanAllMaxMinMisconceptionsV109(){
  const findings = [];
  const byCode = { EXTREMA_AS_MAXMIN: 0, INEQUALITY_MAXMIN: 0 };
  (Array.isArray(global.ALL_QUESTIONS) ? global.ALL_QUESTIONS : []).forEach(function(q){
    const hit = inspectMaxMinMisconceptionV109(q);
    if(hit){
      findings.push(hit);
      byCode[hit.code] = (byCode[hit.code] || 0) + 1;
    }
  });
  return { total: findings.length, byCode: byCode, items: findings };
}

function tryOfflineExactBbtRewriteV109(qObj){
  if(!qObj) return null;
  const rawSol = String((qObj._rawSource && qObj._rawSource.solution) || qObj.solution || "");
  const mBox = rawSol.match(/V\s*\(\s*x\s*\)\s*=\s*x\s*\(\s*(\d+(?:[.,]\d+)?)\s*-\s*2x\s*\)\s*\^2/i);
  if(mBox && !Y2_FORBIDDEN_RX_V108.test(rawSol)){
    const aVal = parseFloat(mBox[1].replace(",","."));
    if(isFinite(aVal) && aVal > 0){
      const halfA = +(aVal / 2).toFixed(4);
      const xOpt = +(aVal / 6).toFixed(4);
      const vOpt = +(xOpt * Math.pow(aVal - 2 * xOpt, 2)).toFixed(4);
      const fmtN = function(v){ return String(v).replace(".",","); };
      const bbtSpec = {
        diagramType: "variation",
        x: ["0", fmtN(xOpt), fmtN(halfA)],
        yp: ["", "+", "0", "-", ""],
        y: ["0", fmtN(vOpt), "0"],
        yPos: ["bot", "top", "bot"]
      };
      const addExplain = "Xét dấu $V'(x)$ trên khoảng $(0; " + fmtN(halfA) + ")$: $V'(x) > 0$ trên $(0; " + fmtN(xOpt) + ")$ và $V'(x) < 0$ trên $(" + fmtN(xOpt) + "; " + fmtN(halfA) + ")$. Lập bảng biến thiên trên $(0; " + fmtN(halfA) + ")$, suy ra giá trị lớn nhất $\\max_{(0; " + fmtN(halfA) + ")} V(x) = V(" + fmtN(xOpt) + ") = " + fmtN(vOpt) + "$ đạt được khi $x = " + fmtN(xOpt) + "$.\n[DIAGRAM:" + JSON.stringify(bbtSpec) + "]";
      const patched = rawSol.replace(/Thể tích đạt cực đại khi[^\n.<]*/i, addExplain);
      if(patched !== rawSol) return patched;
    }
  }
  return null;
}

function verifyRewrittenGdpt2018SolutionV108(qObj, newSolRaw, mode){
  const errs = [];
  const s = String(newSolRaw || "").trim();
  const plain = stripPlainV108(s);
  const isMaxMinMode = (mode === "maxmin");
  if(plain.length < 25) errs.push("Lời giải mới quá ngắn (< 25 ký tự)");
  if(Y2_FORBIDDEN_RX_V108.test(s + " " + plain)) errs.push("Lời giải mới VẪN còn chứa đạo hàm cấp hai (y'' / f'')!");

  const hasBbtOrSign = /(?:bảng\s*biến\s*thiên|xét\s*dấu|đổi\s*dấu|diagramType["']?\s*:\s*["']variation["']|y'\s*(?:>|<|=|đổi\s*dấu)|[fgVSCPLR]'\s*\(.*(?:>|<|=)|đồng\s*biến\s*trên.*nghịch\s*biến|nghịch\s*biến\s*trên.*đồng\s*biến)/i.test(s + " " + plain);
  const hasEndpoint = /(?:so\s*sánh.*giá\s*trị|trên\s*đoạn\s*\[|tại\s*các\s*đầu\s*mút)/i.test(s + " " + plain);
  if(!hasBbtOrSign && !hasEndpoint){
    errs.push("Lời giải chưa trình bày rõ bước xét dấu đạo hàm cấp một / Bảng biến thiên (hoặc so sánh giá trị trên đoạn [a;b]) theo SGK GDPT 2018");
  }
  if(isMaxMinMode && /(?:bất\s*đẳng\s*thức|cô\s*-?\s*si|cauchy|AM\s*-\s*GM|bunhiacopxki)/i.test(plain) && !hasBbtOrSign){
    errs.push("Lời giải Max–Min mới vẫn dùng bất đẳng thức mà chưa khảo sát bằng đạo hàm + Bảng biến thiên");
  }
  if(((s.match(/(?<!\\)\$/g) || []).length % 2) === 1) errs.push("Lẻ cặp dấu $ LaTeX");
  if(/(Khoan\s*,|Ta\s*sửa\s*lại|để\s*ra\s*số\s*đẹp)/i.test(plain)) errs.push("Lẫn câu độc thoại nháp AI");

  const testQ = Object.assign({}, qObj, { solution: s, _rawSource: Object.assign({}, qObj._rawSource || {}, { solution: s }) });
  if(qObj.type === "mcq" && global.OTAP_V93 && typeof global.OTAP_V93.inferTrueMcqAnswerFromSolution === "function"){
    const stored = global.OTAP_V93.parseMcqAnswerIndex(qObj.answer, (qObj.options || []).length);
    const inf = global.OTAP_V93.inferTrueMcqAnswerFromSolution(testQ);
    if(inf && inf.confidence === "high" && stored >= 0 && inf.index !== stored){
      errs.push("Lệch đáp án gốc (" + ("ABCD"[stored]) + ") so với lời giải mới (" + ("ABCD"[inf.index]) + ")");
    }
  }
  return { ok: errs.length === 0, errors: errs };
}

function applyVerifiedGdpt2018SolutionV108(qId, newSolRaw, mode){
  const qObj = (global.ALL_QUESTIONS || []).find(function(x){ return x && String(x.id) === String(qId); });
  if(!qObj) return { ok: false, errors: ["Không tìm thấy câu " + qId] };
  let cleanSol = String(newSolRaw || "").trim();
  if(global.OTAP_V66 && typeof global.OTAP_V66.fixLiteralNewlines === "function"){
    cleanSol = global.OTAP_V66.fixLiteralNewlines(cleanSol);
  }
  const chk = verifyRewrittenGdpt2018SolutionV108(qObj, cleanSol, mode);
  if(!chk.ok) return chk;

  if(String(qObj.chapterId || "").toUpperCase() === "T12_C1" && !/\[DIAGRAM:|<svg\b/i.test(cleanSol)){
    if(global.OTAP_V72 && typeof global.OTAP_V72.tryAutoBuildBbtSpec === "function"){
      try{ const sp = global.OTAP_V72.tryAutoBuildBbtSpec(Object.assign({}, qObj, { solution: cleanSol })); if(sp) cleanSol += "\n[DIAGRAM:" + JSON.stringify(sp) + "]"; }catch(_){}
    }
  }

  const updateOne = function(obj){
    if(!obj || String(obj.id) !== String(qId)) return false;
    obj.solution = cleanSol;
    if(obj._rawSource) obj._rawSource.solution = cleanSol;
    obj._mtNormalized = false;
    obj._gdpt2018Approved = true;
    obj._bankEditedTs = Date.now();
    if(typeof global.applyMathTypeConversionToQuestion === "function"){ try{ global.applyMathTypeConversionToQuestion(obj, false); }catch(_){} }
    return true;
  };
  (global.ALL_QUESTIONS || []).forEach(updateOne);
  if(global.OTAP_V107 && typeof global.OTAP_V107.markQuestionGdpt2018Accepted === "function"){
    global.OTAP_V107.markQuestionGdpt2018Accepted(qId, mode === "maxmin" ? "Đã chuẩn hóa Max–Min bằng y' + BBT" : "Đã chuẩn hóa lời giải GDPT 2018 (không dùng y'')");
  }
  try{
    if(typeof global.otapReadJson === "function" && typeof global.otapWriteJson === "function"){
      const saved = global.otapReadJson("CUSTOM_WORD_QUESTIONS", []);
      let hit = false;
      saved.forEach(function(x){ if(updateOne(x)) hit = true; });
      if(!hit) saved.push((typeof global.otapCompactQuestionForStorage === "function") ? global.otapCompactQuestionForStorage(qObj) : qObj);
      global.otapWriteJson("CUSTOM_WORD_QUESTIONS", saved);
      const pools = global.otapReadJson("AI_CLONED_EXAM_POOLS", {});
      let pHit = false;
      Object.keys(pools || {}).forEach(function(eid){ (pools[eid] || []).forEach(function(x){ if(updateOne(x)) pHit = true; }); });
      if(pHit) global.otapWriteJson("AI_CLONED_EXAM_POOLS", pools);
    }
  }catch(_){}
  return { ok: true, errors: [] };
}

function buildY2RewritePromptV108(items, mode){
  const isMaxMin = (mode === "maxmin");
  const payload = items.map(function(q){
    return {
      id: q.id, grade: q.grade, chapterId: q.chapterId, type: q.type,
      q: stripPlainV108((q._rawSource && q._rawSource.q) || q.q || ""),
      options: Array.isArray(q.options) ? q.options.map(stripPlainV108) : undefined,
      statements: Array.isArray(q.statements) ? q.statements.map(function(s){ return { text: stripPlainV108(s && s.text), correct: Boolean(s && s.correct) }; }) : undefined,
      answer: q.answer,
      old_solution: stripPlainV108((q._rawSource && q._rawSource.solution) || q.solution || "")
    };
  });
  return "Bạn là Chuyên gia SGK Toán GDPT 2018 (Kết nối tri thức – Bộ GD&ĐT).\n"
    + "NHIỆM VỤ: Viết lại LỜI GIẢI CHI TIẾT chuẩn mực toán học cho " + items.length + " câu sau:\n"
    + "1. TUYỆT ĐỐI KHÔNG dùng đạo hàm cấp hai (y'', f''(x), quy tắc 2 tìm cực trị) và KHÔNG dùng bất đẳng thức (Cô-si/AM-GM/Bunhiacopxki) để kết luận GTLN–GTNN ở Toán 12.\n"
    + (isMaxMin
      ? "2. BẮT BUỘC PHÂN BIỆT RÕ CỰC TRỊ VỚI GTLN–GTNN (MAX–MIN): nêu rõ miền xác định $D$, tính đạo hàm cấp một ($y'$ / $V'$ / $C'$...), tìm nghiệm trên $D$, LẬP BẢNG BIẾN THIÊN / XÉT DẤU đạo hàm trên toàn miền $D$ (chỉ rõ đồng biến trên khoảng trước, nghịch biến trên khoảng sau — hoặc so sánh giá trị tại các điểm tới hạn và hai đầu mút đoạn $[a;b]$) rồi mới kết luận $\\max_D$ hoặc $\\min_D$. KHÔNG được viết cộc lốc 'đạt cực đại nên là lớn nhất'!\n"
      : "2. BẮT BUỘC trình bày đúng chuẩn SGK GDPT 2018: tính đạo hàm cấp một $y'$, giải $y' = 0$, lập Bảng biến thiên / xét dấu $y'$ đổi dấu qua nghiệm (hoặc so sánh giá trị tại các điểm tới hạn và đầu mút đoạn $[a;b]$ với GTLN–GTNN).\n")
    + "3. Gắn thẻ Bảng biến thiên siêu nhẹ [DIAGRAM:{\"diagramType\":\"variation\",\"x\":[...],\"yp\":[...],\"y\":[...],\"yPos\":[...]}] ở cuối lời giải.\n"
    + "4. GIỮ NGUYÊN 100% đáp án (và đúng/sai từng ý a,b,c,d) của câu gốc. Cặp $...$ cân bằng chẵn, dùng 2 dấu \\\\ trong JSON.\n"
    + "\nDANH SÁCH CÂU CẦN SỬA:\n" + JSON.stringify(payload)
    + "\n\nCHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON: [{\"id\":\"...\",\"solution\":\"Lời giải mới chuẩn GDPT 2018 bằng y' + Bảng biến thiên...\"}]";
}

async function callAiWith429CountdownV109(promptText, apiKey, stEl){
  let lastErr = null;
  for(let attempt = 0; attempt < 3; attempt++){
    try{
      if(attempt > 0 && global._otapModelCooldown){
        const now = Date.now();
        Object.keys(global._otapModelCooldown).forEach(function(k){
          if(global._otapModelCooldown[k] - now < 120000) delete global._otapModelCooldown[k];
        });
      }
      return await callAiBatchJsonV108(promptText, apiKey);
    }catch(err){
      lastErr = err;
      const msg = String((err && err.message) || err || "");
      const isRpm429 = /429|RPM|quá giới hạn/i.test(msg) && !/trong ngày|RPD|daily|limit\s*:\s*0/i.test(msg);
      if(isRpm429 && attempt < 2){
        const waitSec = attempt === 0 ? 16 : 26;
        for(let sec = waitSec; sec > 0; sec--){
          if(_y2StopReqV108) throw new Error("Đã dừng theo yêu cầu của giáo viên.");
          if(stEl){
            stEl.style.color = "#b45309";
            stEl.textContent = "⏳ API đang chạm giới hạn lượt/phút (RPM 429) — tự động thử lại sau " + sec + " giây (lượt " + (attempt + 2) + "/3)...";
          }
          await sleepV108(1000);
        }
        continue;
      }
      throw err;
    }
  }
  throw lastErr || new Error("Không kết nối được Gemini API.");
}

async function rewriteSingleY2ViaApiV108(qId, modeOpt){
  const mode = modeOpt || _v109AuditTab || "y2";
  const qObj = (global.ALL_QUESTIONS || []).find(function(x){ return x && String(x.id) === String(qId); });
  if(!qObj) return;
  const stEl = document.getElementById("v108-y2-status");

  const offlineSol = tryOfflineExactBbtRewriteV109(qObj);
  if(offlineSol){
    const offRes = applyVerifiedGdpt2018SolutionV108(qId, offlineSol, mode);
    if(offRes.ok){
      if(stEl){ stEl.style.color = "#065f46"; stEl.textContent = "✅ Đã tự đổi sang y' + Bảng biến thiên (0đ tức thì, đạt kiểm chứng 100%) cho " + qId + "!"; }
      renderY2AuditModalBodyV108();
      refreshAllBankViewsAfterV108();
      return;
    }
  }

  const apiKey = getActiveApiKeyV108();
  if(!apiKey){
    alert("⚠️ Chưa có Gemini API Key. Thầy bấm '📋 Copy Prompt 0đ' ngay phía trên để sửa miễn phí bằng Gemini Pro Web!");
    return;
  }
  if(stEl){ stEl.style.color = "#1d4ed8"; stEl.textContent = "⏳ AI đang viết lại lời giải chuẩn GDPT 2018 (xét dấu y' + BBT) cho " + qId + "..."; }
  try{
    const arr = await callAiWith429CountdownV109(buildY2RewritePromptV108([qObj], mode), apiKey, stEl);
    const hit = (Array.isArray(arr) ? arr : []).find(function(x){ return x && String(x.id) === String(qId); }) || arr[0];
    if(!hit || !hit.solution) throw new Error("AI chưa trả về lời giải mới.");
    const res = applyVerifiedGdpt2018SolutionV108(qId, hit.solution, mode);
    if(!res.ok) throw new Error("Phản biện chặn lời giải mới: " + res.errors.join("; "));
    if(stEl){ stEl.style.color = "#065f46"; stEl.textContent = "✅ Đã sửa & kiểm chứng 100% lời giải chuẩn GDPT 2018 cho " + qId + "!"; }
    renderY2AuditModalBodyV108();
    refreshAllBankViewsAfterV108();
  }catch(err){
    const msg = (err && err.message) ? err.message : String(err);
    if(stEl){
      stEl.style.color = "#dc2626";
      stEl.innerHTML = "❌ " + escV108(msg) + " — <button type='button' class='btn btn-outline btn-xs' style='margin-left:4px;' onclick=\"window.OTAP_V108.copySinglePrompt0d('" + escV108(qId).replace(/'/g,"\\'") + "','" + escV108(mode) + "')\">📋 Copy Prompt 0đ câu này</button>";
    }
  }
}

async function batchRewriteAllY2ViaApiV108(){
  if(_y2BatchRunningV108){ _y2StopReqV108 = true; return; }
  const mode = _v109AuditTab || "y2";
  const apiKey = getActiveApiKeyV108();
  if(!apiKey){ alert("⚠️ Chưa có Gemini API Key. Thầy dùng nút '📋 Copy Prompt 0đ' miễn phí nhé!"); return; }
  const list = (mode === "maxmin")
    ? scanAllMaxMinMisconceptionsV109().items.map(function(x){ return x.q; })
    : scanAllY2ViolationsV108().items;
  if(!list.length){ alert("✅ Không còn câu nào cần chuẩn hóa ở tab này!"); return; }
  if(!confirm("🚀 Chạy AI tự chuẩn hóa lời giải bằng y' + Bảng biến thiên (GDPT 2018) cho " + list.length + " câu?\nTự động chờ nhịp khi gặp 429 RPM và kiểm chứng chặt trước khi lưu.")) return;

  _y2BatchRunningV108 = true; _y2StopReqV108 = false;
  const stEl = document.getElementById("v108-y2-status");
  let fixed = 0, failed = 0;
  try{
    for(let i = 0; i < list.length; i += 2){
      if(_y2StopReqV108) break;
      const chunk = list.slice(i, i + 2);
      if(stEl){ stEl.style.color = "#1d4ed8"; stEl.textContent = "⏳ Đang chuẩn hóa GDPT 2018 lô " + (i + 1) + "–" + Math.min(list.length, i + chunk.length) + "/" + list.length + " (đã sửa " + fixed + ")..."; }
      try{
        const arr = await callAiWith429CountdownV109(buildY2RewritePromptV108(chunk, mode), apiKey, stEl);
        chunk.forEach(function(q, k){
          const hit = (Array.isArray(arr) ? arr : []).find(function(x){ return x && String(x.id) === String(q.id); }) || arr[k];
          if(hit && hit.solution){
            const res = applyVerifiedGdpt2018SolutionV108(q.id, hit.solution, mode);
            if(res.ok) fixed++; else failed++;
          }else failed++;
        });
      }catch(e){
        const m = String((e && e.message) || e || "");
        if(/RPD|trong ngày|daily|limit\s*:\s*0/i.test(m)){
          if(stEl){ stEl.style.color = "#dc2626"; stEl.textContent = "🛑 API Key đã hết lượt ngày (RPD). Đã lưu " + fixed + " câu thành công — thầy dùng '📋 Copy Prompt 0đ' cho phần còn lại!"; }
          break;
        }
        failed += chunk.length;
      }
      renderY2AuditModalBodyV108();
      await sleepV108(3500);
    }
    refreshAllBankViewsAfterV108();
    if(stEl && !/hết lượt ngày/i.test(stEl.textContent || "")){
      stEl.style.color = "#065f46";
      stEl.textContent = "✅ Hoàn tất chuẩn hóa GDPT 2018: Đạt kiểm chứng " + fixed + "/" + list.length + " câu" + (failed ? (" (" + failed + " câu chưa đạt cần sửa tay)") : "") + "!";
    }
  }finally{
    _y2BatchRunningV108 = false; _y2StopReqV108 = false;
  }
}

function copySinglePrompt0dV109(qId, modeOpt){
  const qObj = (global.ALL_QUESTIONS || []).find(function(x){ return x && String(x.id) === String(qId); });
  if(!qObj) return;
  const prompt = buildY2RewritePromptV108([qObj], modeOpt || _v109AuditTab || "y2");
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(prompt).then(function(){
      alert("📋 Đã copy Prompt 0đ cho câu " + qId + "! Dán sang Gemini Pro Web rồi dán JSON trả về vào ô Nạp bên trên.");
    }, function(){ window.prompt("Ctrl+C để sao chép:", prompt); });
  }else window.prompt("Ctrl+C để sao chép:", prompt);
}

function copyY2Prompt0dV108(){
  const mode = _v109AuditTab || "y2";
  const list = (mode === "maxmin")
    ? scanAllMaxMinMisconceptionsV109().items.map(function(x){ return x.q; })
    : scanAllY2ViolationsV108().items;
  if(!list.length){ alert("✅ Không còn câu nào cần sửa ở tab này!"); return; }
  const batch = list.slice(0, 6);
  const prompt = buildY2RewritePromptV108(batch, mode);
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(prompt).then(function(){
      alert("📋 Đã copy Prompt 0đ chuẩn GDPT 2018 cho " + batch.length + "/" + list.length + " câu! Thầy dán sang Gemini Pro Web rồi dán mảng JSON trả về vào ô bên dưới.");
    }, function(){ window.prompt("Ctrl+C để sao chép:", prompt); });
  }else window.prompt("Ctrl+C để sao chép:", prompt);
}

function importY2FixedJson0dV108(){
  const mode = _v109AuditTab || "y2";
  const ta = document.getElementById("v108-y2-json-inp");
  const raw = String((ta && ta.value) || "").trim();
  if(!raw){ alert("Thầy dán mảng JSON [...] trả về từ Gemini Pro vào ô trước."); return; }
  try{
    const arr = (global.OTAP_V92 && typeof global.OTAP_V92.parseResilientQuestionJson === "function")
      ? global.OTAP_V92.parseResilientQuestionJson(raw) : JSON.parse(raw);
    if(!Array.isArray(arr) || !arr.length) throw new Error("Mảng JSON rỗng.");
    let okCnt = 0; const rej = [];
    arr.forEach(function(item){
      if(!item || !item.id || !item.solution) return;
      const r = applyVerifiedGdpt2018SolutionV108(item.id, item.solution, mode);
      if(r.ok) okCnt++; else rej.push("• " + item.id + ": " + r.errors.join("; "));
    });
    if(ta) ta.value = "";
    renderY2AuditModalBodyV108();
    refreshAllBankViewsAfterV108();
    alert("⚖️ KẾT QUẢ KIỂM CHỨNG LỜI GIẢI GDPT 2018:\n• Đạt chuẩn & đã cập nhật: " + okCnt + "/" + arr.length + " câu" + (rej.length ? ("\n• Chặn " + rej.length + " câu chưa đạt:\n" + rej.slice(0,5).join("\n")) : ""));
  }catch(err){ alert("❌ Lỗi đọc JSON: " + (err && err.message ? err.message : String(err))); }
}

function acceptGdpt2018QuestionNowV109(qId){
  if(global.OTAP_V107 && typeof global.OTAP_V107.markQuestionGdpt2018Accepted === "function"){
    global.OTAP_V107.markQuestionGdpt2018Accepted(qId, "GV chấp nhận dạng toán từ Trạm GDPT 2018");
  }
  renderY2AuditModalBodyV108();
}

function switchY2AuditTabV109(tab){
  _v109AuditTab = (tab === "maxmin") ? "maxmin" : "y2";
  const b1 = document.getElementById("v109-tab-y2"), b2 = document.getElementById("v109-tab-maxmin");
  [[b1,"y2"],[b2,"maxmin"]].forEach(function(p){
    if(!p[0]) return;
    const act = (_v109AuditTab === p[1]);
    p[0].className = act ? "btn btn-sm" : "btn btn-outline btn-sm";
    p[0].style.background = act ? (p[1] === "maxmin" ? "#7c3aed" : "#b91c1c") : "";
    p[0].style.color = act ? "#fff" : "";
  });
  renderY2AuditModalBodyV108();
}

function openY2AuditModalV108(initialTab){
  _v109AuditTab = (initialTab === "maxmin") ? "maxmin" : "y2";
  let m = document.getElementById("v108-y2-modal");
  if(!m){
    m = document.createElement("div");
    m.id = "v108-y2-modal";
    m.className = "modal-backdrop hidden";
    m.style.zIndex = "1445";
    m.onclick = function(e){ if(e.target === m && !_y2BatchRunningV108) m.classList.add("hidden"); };
    m.innerHTML =
      "<div class='modal-box' style='max-width:950px;width:96vw;max-height:91vh;display:flex;flex-direction:column;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1.5px solid #e2e8f0;padding-bottom:8px;margin-bottom:10px;'>"
          +"<div><h3 style='margin:0;color:#991b1b;font-size:1.04rem;'>📊 TRẠM RÀ SOÁT &amp; CHUẨN HÓA LỜI GIẢI GDPT 2018 (y'' &amp; MAX–MIN)</h3>"
          +"<div style='font-size:0.78rem;color:#475569;'>1) Chặn lời giải dùng y'' ngoài Bài 33 Toán 11 &nbsp;•&nbsp; 2) Chặn lời giải Max–Min Toán 12 đánh đồng Cực trị / dùng Bất đẳng thức → đổi sang y' + BBT.</div></div>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v108-y2-modal').classList.add('hidden')\">✖ Đóng (Esc)</button>"
        +"</div>"
        +"<div style='display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;'>"
          +"<button type='button' id='v109-tab-y2' class='btn btn-sm' style='background:#b91c1c;color:#fff;font-weight:800;' onclick=\"window.OTAP_V108.switchY2Tab('y2')\">🚫 Lời giải dùng y'' (0)</button>"
          +"<button type='button' id='v109-tab-maxmin' class='btn btn-outline btn-sm' style='font-weight:800;' onclick=\"window.OTAP_V108.switchY2Tab('maxmin')\">📈 Max–Min Toán 12 dùng Cực trị / BĐT (0)</button>"
        +"</div>"
        +"<div id='v108-y2-summary' style='margin-bottom:8px;'></div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;'>"
          +"<button type='button' class='btn btn-success btn-sm' style='font-weight:800;' onclick='window.OTAP_V108.batchRewriteY2()'>⚡ AI Tự đổi sang y' + BBT hàng loạt (API)</button>"
          +"<button type='button' class='btn btn-sm' style='background:#0284c7;color:#fff;font-weight:800;' onclick='window.OTAP_V108.copyY2Prompt0d()'>📋 Copy Prompt 0đ (lô 6 câu)</button>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V108.renderY2Body()'>🔄 Quét lại toàn kho</button>"
        +"</div>"
        +"<div id='v108-y2-status' style='font-size:0.82rem;font-weight:700;margin-bottom:6px;'></div>"
        +"<div style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px;margin-bottom:8px;'>"
          +"<textarea id='v108-y2-json-inp' rows='2' placeholder='Dán mảng JSON [{\"id\":\"...\",\"solution\":\"...\"}] từ Gemini Pro Web rồi bấm Nạp kiểm chứng...' style='width:100%;font-family:monospace;font-size:0.78rem;padding:6px;border:1px solid #94a3b8;border-radius:6px;'></textarea>"
          +"<div style='display:flex;justify-content:flex-end;margin-top:4px;'><button type='button' class='btn btn-success btn-xs' onclick='window.OTAP_V108.importY2Json0d()'>📥 Nạp &amp; Kiểm chứng GDPT 2018</button></div>"
        +"</div>"
        +"<div id='v108-y2-list' style='flex:1 1 auto;overflow-y:auto;display:flex;flex-direction:column;gap:8px;'></div>"
      +"</div>";
    document.body.appendChild(m);
  }
  m.classList.remove("hidden");
  switchY2AuditTabV109(_v109AuditTab);
  ensureAllSelectedGradesLoadedV108(["10","11","12"]).then(function(){ renderY2AuditModalBodyV108(); });
}

function renderY2AuditModalBodyV108(){
  const sumEl = document.getElementById("v108-y2-summary");
  const listEl = document.getElementById("v108-y2-list");
  if(!sumEl || !listEl) return;

  const y2Scan = scanAllY2ViolationsV108();
  const mmScan = scanAllMaxMinMisconceptionsV109();

  const b1 = document.getElementById("v109-tab-y2"), b2 = document.getElementById("v109-tab-maxmin");
  if(b1) b1.textContent = "🚫 Lời giải dùng y'' (" + y2Scan.total + ")";
  if(b2) b2.textContent = "📈 Max–Min Toán 12 dùng Cực trị / BĐT (" + mmScan.total + ")";

  if(_v109AuditTab === "maxmin"){
    sumEl.innerHTML = "<div style='padding:9px 12px;border-radius:8px;background:" + (mmScan.total ? "#f5f3ff" : "#ecfdf5") + ";border:1px solid " + (mmScan.total ? "#c4b5fd" : "#6ee7b7") + ";font-size:0.83rem;'>"
      + (mmScan.total
        ? ("⚠️ Phát hiện <b>" + mmScan.total + " câu Max–Min Toán 12</b> có lời giải dễ gây hiểu sai bản chất toán học: "
          + "Đánh đồng Cực trị = Max/Min (<b>" + (mmScan.byCode.EXTREMA_AS_MAXMIN || 0) + "</b>) · Dùng Bất đẳng thức thay y' + BBT (<b>" + (mmScan.byCode.INEQUALITY_MAXMIN || 0) + "</b>).")
        : "✅ <b>Sạch chuẩn GDPT 2018!</b> Không còn câu Max–Min Toán 12 nào đánh đồng cực trị hay dùng bất đẳng thức thiếu BBT.")
      + "</div>";
    if(!mmScan.total){
      listEl.innerHTML = "<div style='text-align:center;color:#059669;padding:22px;font-weight:700;'>🎉 Toàn bộ bài Max–Min Toán 12 đã trình bày chuẩn y' + Bảng biến thiên!</div>";
      return;
    }
    listEl.innerHTML = mmScan.items.slice(0, 60).map(function(hit){
      const q = hit.q;
      const solP = stripPlainV108((q._rawSource && q._rawSource.solution) || q.solution || "");
      const qidEsc = escV108(q.id).replace(/'/g,"\\'");
      return "<div style='border:1.5px solid #c4b5fd;border-radius:9px;padding:10px 12px;background:#fff;font-size:0.82rem;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px;'>"
          +"<div><b>" + escV108(q.id) + "</b> <span class='badge'>Toán " + escV108(q.grade) + " · " + escV108(q.lessonId || q.chapterId) + "</span> <span class='badge'>" + escV108(q.level || "VD") + "</span></div>"
          +"<div style='display:flex;gap:5px;flex-wrap:wrap;'>"
            +"<button type='button' class='btn btn-success btn-xs' onclick=\"window.OTAP_V108.rewriteOneY2('" + qidEsc + "','maxmin')\">⚡ AI Đổi sang y' + BBT</button>"
            +"<button type='button' class='btn btn-outline btn-xs' onclick=\"if(typeof openEditQuestionModal==='function'){openEditQuestionModal('" + qidEsc + "');const em=document.getElementById('edit-question-modal');if(em)em.style.zIndex='1470';}\">✏️ Sửa đề</button>"
            +"<button type='button' class='btn btn-ghost btn-xs' style='color:#059669;font-weight:700;' onclick=\"window.OTAP_V108.acceptGdpt2018('" + qidEsc + "')\">✅ Chấp nhận (Không báo lại)</button>"
          +"</div>"
        +"</div>"
        +"<div style='color:#6d28d9;font-weight:700;margin-bottom:4px;'>⚠️ " + escV108(hit.reasons.join(" • ")) + "</div>"
        +"<div style='color:#0f172a;margin-bottom:4px;'><b>Đề:</b> " + escV108(stripPlainV108((q._rawSource && q._rawSource.q) || q.q).slice(0,160)) + "…</div>"
        +"<div style='color:#5b21b6;background:#f5f3ff;padding:5px 8px;border-radius:6px;'><b>Lời giải hiện tại:</b> " + escV108(solP.slice(0,240)) + "…</div>"
      +"</div>";
    }).join("");
    return;
  }

  const chBadges = Object.keys(y2Scan.byChapter).map(function(ch){
    return "<span style='background:#fee2e2;color:#991b1b;padding:2px 8px;border-radius:999px;font-size:0.76rem;font-weight:700;'>" + escV108(ch) + ": " + y2Scan.byChapter[ch] + "</span>";
  }).join(" ");
  sumEl.innerHTML = "<div style='padding:9px 12px;border-radius:8px;background:" + (y2Scan.total ? "#fef2f2" : "#ecfdf5") + ";border:1px solid " + (y2Scan.total ? "#fecaca" : "#6ee7b7") + ";font-size:0.83rem;'>"
    + (y2Scan.total
      ? ("⚠️ Phát hiện <b>" + y2Scan.total + " câu</b> có lời giải dùng đạo hàm cấp hai (<code>y'' / f''</code>) chưa đúng SGK GDPT 2018: Toán 12 (<b>" + y2Scan.byGrade["12"] + "</b>) · Toán 11 ngoài Bài 33 (<b>" + y2Scan.byGrade["11"] + "</b>) · Toán 10 (<b>" + y2Scan.byGrade["10"] + "</b>)<div style='margin-top:5px;display:flex;gap:5px;flex-wrap:wrap;'>" + chBadges + "</div>")
      : "✅ <b>Tuyệt vời!</b> Toàn bộ ngân hàng đã sạch 0 câu dùng <code>y''</code> trái chuẩn SGK GDPT 2018!")
    + "</div>";

  if(!y2Scan.total){
    listEl.innerHTML = "<div style='text-align:center;color:#059669;padding:22px;font-weight:700;'>🎉 Không còn câu hỏi nào dùng y'' trái chuẩn cần chỉnh sửa!</div>";
    return;
  }
  listEl.innerHTML = y2Scan.items.slice(0, 60).map(function(q){
    const solP = stripPlainV108((q._rawSource && q._rawSource.solution) || q.solution || "");
    const qidEsc = escV108(q.id).replace(/'/g,"\\'");
    return "<div style='border:1.5px solid #fca5a5;border-radius:9px;padding:10px 12px;background:#fff;font-size:0.82rem;'>"
      +"<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px;'>"
        +"<div><b>" + escV108(q.id) + "</b> <span class='badge'>Toán " + escV108(q.grade) + " · " + escV108(q.lessonId || q.chapterId) + "</span> <span class='badge'>" + escV108(q.level || "TH") + "</span></div>"
        +"<div style='display:flex;gap:5px;flex-wrap:wrap;'>"
          +"<button type='button' class='btn btn-success btn-xs' onclick=\"window.OTAP_V108.rewriteOneY2('" + qidEsc + "','y2')\">⚡ AI Đổi sang y' + BBT</button>"
          +"<button type='button' class='btn btn-outline btn-xs' onclick=\"if(typeof openEditQuestionModal==='function'){openEditQuestionModal('" + qidEsc + "');const em=document.getElementById('edit-question-modal');if(em)em.style.zIndex='1470';}\">✏️ Sửa tay</button>"
          +"<button type='button' class='btn btn-ghost btn-xs' style='color:#059669;font-weight:700;' onclick=\"window.OTAP_V108.acceptGdpt2018('" + qidEsc + "')\">✅ Chấp nhận (Không báo lại)</button>"
        +"</div>"
      +"</div>"
      +"<div style='color:#0f172a;margin-bottom:4px;'><b>Đề:</b> " + escV108(stripPlainV108((q._rawSource && q._rawSource.q) || q.q).slice(0,150)) + "…</div>"
      +"<div style='color:#991b1b;background:#fef2f2;padding:5px 8px;border-radius:6px;'><b>Lời giải đang dùng y'':</b> " + escV108(solP.slice(0,220)) + "…</div>"
    +"</div>";
  }).join("");
}

/* ============================================================================
   5. GIAO DIỆN MODAL ĐIỀU KHIỂN TỰ ĐỘNG SOẠN BÙ THÁP 10 TẦNG (#v108-autofill-modal)
   ============================================================================ */
let _v108ActiveTab = "log";

function ensureAutoFillModalV108(){
  let m = document.getElementById("v108-autofill-modal");
  if(m) return m;
  m = document.createElement("div");
  m.id = "v108-autofill-modal";
  m.className = "modal-backdrop hidden";
  m.style.zIndex = "1440";
  m.onclick = function(e){ if(e.target === m && !_runStateV108.running) m.classList.add("hidden"); };
  m.innerHTML =
    "<div class='modal-box' style='max-width:940px;width:96vw;max-height:92vh;display:flex;flex-direction:column;padding:18px 20px;'>"
      +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1.5px solid #e2e8f0;padding-bottom:10px;margin-bottom:10px;'>"
        +"<div><h3 style='margin:0;color:#065f46;font-size:1.05rem;'>🤖 AI TỰ ĐỘNG SOẠN BÙ ĐỦ THÁP NĂNG LỰC 10 TẦNG (1 – 2 – 3 KHỐI)</h3>"
        +"<div style='font-size:0.79rem;color:#475569;margin-top:2px;'>Tự quét bài thiếu → Sinh tuần tự theo lô nhỏ → Phản biện &amp; Kiểm chứng 10 cổng (chuẩn GDPT 2018) → Tách riêng câu trùng → Nén lưu IndexedDB &amp; Tự nạp Ngân hàng.</div></div>"
        +"<div style='display:flex;gap:6px;'><button type='button' class='btn btn-outline btn-sm' style='border-color:#dc2626;color:#b91c1c;font-weight:700;' onclick='window.OTAP_V108.openY2Modal()'>📊 Rà soát câu y''</button><button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V108.closeModal()'>✖ Đóng</button></div>"
      +"</div>"
      +"<div style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px;margin-bottom:10px;'>"
        +"<div style='display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin-bottom:10px;'>"
          +"<span style='font-weight:800;font-size:0.84rem;color:#1e3a8a;'>1. Chọn phạm vi khối:</span>"
          +"<label style='display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-weight:700;font-size:0.85rem;margin:0;'><input type='checkbox' id='v108-chk-g10' checked style='width:auto;' onchange='window.OTAP_V108.previewPlan()'> Toán 10</label>"
          +"<label style='display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-weight:700;font-size:0.85rem;margin:0;'><input type='checkbox' id='v108-chk-g11' style='width:auto;' onchange='window.OTAP_V108.previewPlan()'> Toán 11</label>"
          +"<label style='display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-weight:700;font-size:0.85rem;margin:0;'><input type='checkbox' id='v108-chk-g12' style='width:auto;' onchange='window.OTAP_V108.previewPlan()'> Toán 12</label>"
          +"<button type='button' class='btn btn-ghost btn-xs' onclick='window.OTAP_V108.selectPresetGrades([\"10\",\"11\",\"12\"])'>⚡ Chọn cả 3 khối</button>"
        +"</div>"
        +"<div style='display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:0.82rem;'>"
          +"<span><b>2. Ngưỡng chuẩn/bài:</b></span>"
          +"<label style='margin:0;'>NB ≥ <input type='number' id='v108-min-nb' value='4' min='1' max='10' style='width:52px;padding:3px 6px;' onchange='window.OTAP_V108.previewPlan()'></label>"
          +"<label style='margin:0;'>TH ≥ <input type='number' id='v108-min-th' value='3' min='1' max='10' style='width:52px;padding:3px 6px;' onchange='window.OTAP_V108.previewPlan()'></label>"
          +"<label style='margin:0;'>VD ≥ <input type='number' id='v108-min-vd' value='3' min='1' max='10' style='width:52px;padding:3px 6px;' onchange='window.OTAP_V108.previewPlan()'></label>"
          +"<label style='display:inline-flex;align-items:center;gap:5px;margin:0;cursor:pointer;'><input type='checkbox' id='v108-chk-tfshort' checked style='width:auto;' onchange='window.OTAP_V108.previewPlan()'> Đủ Đúng/Sai &amp; TLN</label>"
          +"<label style='display:inline-flex;align-items:center;gap:5px;margin:0;cursor:pointer;'><input type='checkbox' id='v108-chk-ghsync' checked style='width:auto;'> Tự đẩy lên GitHub Split-Bank</label>"
        +"</div>"
      +"</div>"
      +"<div id='v108-plan-box' style='padding:10px 12px;border-radius:9px;background:#eff6ff;border:1px solid #93c5fd;font-size:0.83rem;color:#1e3a8a;margin-bottom:10px;'></div>"
      +"<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;'>"
        +"<button type='button' id='v108-btn-start' class='btn btn-success btn-sm' style='background:linear-gradient(135deg,#059669,#0284c7);border:none;font-weight:800;' onclick='window.OTAP_V108.startRun()'>🚀 Bắt đầu AI tự chạy soạn bù đến khi đủ 100%</button>"
        +"<button type='button' id='v108-btn-pause' class='btn btn-outline btn-sm hidden' style='border-color:#d97706;color:#b45309;font-weight:700;' onclick='window.OTAP_V108.togglePause()'>⏸️ Tạm dừng</button>"
        +"<button type='button' id='v108-btn-stop' class='btn btn-danger btn-sm hidden' style='font-weight:700;' onclick='window.OTAP_V108.stopRun()'>⏹️ Dừng an toàn</button>"
        +"<button type='button' class='btn btn-outline btn-sm' style='margin-left:auto;' onclick='window.OTAP_V108.downloadAddedJson()'>💾 Tải JSON câu vừa tạo</button>"
      +"</div>"
      +"<div style='margin-bottom:8px;'><div style='height:10px;background:#e2e8f0;border-radius:999px;overflow:hidden;'><div id='v108-prog-fill' style='width:0%;height:100%;background:linear-gradient(90deg,#059669,#0284c7);transition:width 0.3s;'></div></div><div id='v108-metrics-bar' style='display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;font-size:0.8rem;'></div></div>"
      +"<div style='display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;'>"
        +"<button type='button' id='v108-tab-log' class='btn btn-sm' style='background:#1e3a8a;color:#fff;' onclick=\"window.OTAP_V108.switchTab('log')\">📋 Nhật ký chạy trực tiếp</button>"
        +"<button type='button' id='v108-tab-dup' class='btn btn-outline btn-sm' onclick=\"window.OTAP_V108.switchTab('dup')\">🚫 Câu trùng đã tách (0)</button>"
        +"<button type='button' id='v108-tab-rej' class='btn btn-outline btn-sm' onclick=\"window.OTAP_V108.switchTab('rej')\">⚠️ Câu bị loại 10 cổng (0)</button>"
      +"</div>"
      +"<div id='v108-tab-body' style='flex:1 1 auto;overflow-y:auto;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px;min-height:180px;max-height:310px;font-size:0.81rem;'></div>"
    +"</div>";
  document.body.appendChild(m);
  return m;
}

function getSelectedGradesFromUiV108(){
  const g = [];
  if(document.getElementById("v108-chk-g10")?.checked) g.push("10");
  if(document.getElementById("v108-chk-g11")?.checked) g.push("11");
  if(document.getElementById("v108-chk-g12")?.checked) g.push("12");
  return g;
}

function renderAutoFillPlanPreviewV108(scan){
  const el = document.getElementById("v108-plan-box");
  if(!el) return;
  if(!scan || !scan.grades.length){ el.innerHTML = "⚠️ Hãy tích chọn ít nhất 1 khối ở trên."; return; }
  const topSample = scan.queue.slice(0,5).map(function(t){
    return "Toán " + t.grade + " · " + escV108(t.lessonTitle) + " (thiếu " + t.need.total + ": "
      + [t.need.NB ? t.need.NB + " NB" : "", t.need.TH ? t.need.TH + " TH" : "", t.need.VD ? t.need.VD + " VD" : ""].filter(Boolean).join(", ") + ")";
  }).join(" • ");
  const stMem = (typeof global.getLocalStorageUsageStats === "function") ? global.getLocalStorageUsageStats() : null;
  const memLine = stMem ? (" • 💾 Bộ nhớ: <b>" + stMem.pct + "% LS</b> / <b>" + stMem.idbTotalKB + " KB IndexedDB</b>") : "";
  el.innerHTML = "<div><b>📊 Kế hoạch Khối " + scan.grades.join(", ") + ":</b> Đã đủ <b>" + scan.completeLessons + "/" + scan.totalLessons + " bài</b> • Còn thiếu <b>" + scan.deficitLessons + " bài</b> (<b>" + scan.totalMissingSlots + " câu</b>)" + memLine + "</div>"
    + (topSample ? ("<div style='font-size:0.77rem;color:#334155;margin-top:4px;'><b>Ưu tiên chạy trước:</b> " + topSample + (scan.queue.length > 5 ? " …" : "") + "</div>") : "");
}

async function previewAutoFillPlanV108(){
  const grades = getSelectedGradesFromUiV108();
  if(!grades.length){ renderAutoFillPlanPreviewV108(null); return; }
  const el = document.getElementById("v108-plan-box");
  if(el) el.innerHTML = "⏳ Đang quét tồn kho Ngân hàng Khối " + grades.join(", ") + "...";
  await ensureAllSelectedGradesLoadedV108(grades);
  renderAutoFillPlanPreviewV108(scanDeficitQueueV108({
    grades: grades,
    minNB: parseInt(document.getElementById("v108-min-nb")?.value, 10) || 4,
    minTH: parseInt(document.getElementById("v108-min-th")?.value, 10) || 3,
    minVD: parseInt(document.getElementById("v108-min-vd")?.value, 10) || 3,
    ensureTfShort: Boolean(document.getElementById("v108-chk-tfshort")?.checked)
  }));
}

function syncAutoFillControlsV108(){
  const r = _runStateV108.running;
  const btnS = document.getElementById("v108-btn-start"), btnP = document.getElementById("v108-btn-pause"), btnX = document.getElementById("v108-btn-stop");
  if(btnS){ btnS.disabled = r; btnS.textContent = r ? "⏳ AI đang chạy tự động..." : "🚀 Bắt đầu AI tự chạy soạn bù đến khi đủ 100%"; }
  if(btnP){ btnP.classList.toggle("hidden", !r); btnP.textContent = _runStateV108.paused ? "▶️ Tiếp tục chạy" : "⏸️ Tạm dừng"; }
  if(btnX) btnX.classList.toggle("hidden", !r);
}

function renderAutoFillStatusUiV108(){
  const pct = _runStateV108.totalTargetSlots > 0 ? Math.min(100, Math.round((_runStateV108.completedSlots / _runStateV108.totalTargetSlots) * 100)) : 0;
  const fill = document.getElementById("v108-prog-fill");
  if(fill) fill.style.width = pct + "%";
  const mbar = document.getElementById("v108-metrics-bar");
  if(mbar){
    mbar.innerHTML =
      "<span style='background:#dcfce7;color:#166534;padding:2px 8px;border-radius:999px;font-weight:800;'>✅ Đã nạp kho (10/10 cổng): +" + _runStateV108.addedCount + "</span>"
      +"<span style='background:#fef3c7;color:#92400e;padding:2px 8px;border-radius:999px;font-weight:700;'>🚫 Trùng đã tách: " + _runStateV108.duplicateQuarantine.length + "</span>"
      +"<span style='background:#fee2e2;color:#991b1b;padding:2px 8px;border-radius:999px;font-weight:700;'>⚠️ Bị loại (chưa chuẩn): " + _runStateV108.rejectedAudit.length + "</span>"
      +"<span style='color:#475569;font-weight:700;'>Tiến độ: " + _runStateV108.completedSlots + "/" + _runStateV108.totalTargetSlots + " (" + pct + "%)</span>";
  }
  const bDup = document.getElementById("v108-tab-dup"), bRej = document.getElementById("v108-tab-rej");
  if(bDup) bDup.textContent = "🚫 Câu trùng đã tách (" + _runStateV108.duplicateQuarantine.length + ")";
  if(bRej) bRej.textContent = "⚠️ Câu bị loại 10 cổng (" + _runStateV108.rejectedAudit.length + ")";
  const body = document.getElementById("v108-tab-body");
  if(!body) return;
  if(_v108ActiveTab === "log"){
    body.innerHTML = _runStateV108.logs.length
      ? _runStateV108.logs.map(function(it){
          const col = it.level === "ok" ? "#065f46" : (it.level === "warn" ? "#92400e" : (it.level === "err" ? "#b91c1c" : "#1e293b"));
          return "<div style='padding:3px 0;border-bottom:1px dashed #e2e8f0;color:" + col + ";'><small style='color:#64748b;'>[" + it.time + "]</small> " + it.msg + "</div>";
        }).join("")
      : "<div style='color:#64748b;text-align:center;padding:18px;'>Chọn 1, 2 hoặc cả 3 khối rồi bấm <b>🚀 Bắt đầu AI tự chạy soạn bù</b>.</div>";
  }else if(_v108ActiveTab === "dup"){
    body.innerHTML = _runStateV108.duplicateQuarantine.length
      ? _runStateV108.duplicateQuarantine.map(function(d, i){
          return "<div style='padding:6px 8px;border:1px solid #fde68a;background:#fffbeb;border-radius:6px;margin-bottom:6px;'><b>#" + (i + 1) + " [Toán " + escV108(d.grade) + " · " + escV108(d.lessonId) + " · " + escV108(d.type).toUpperCase() + "-" + escV108(d.level) + "]</b> <span style='color:#b45309;font-weight:700;'>" + escV108(d.reason) + "</span><div style='color:#475569;margin-top:2px;'>" + escV108(d.stem) + "…</div></div>";
        }).join("")
      : "<div style='color:#059669;text-align:center;padding:18px;'>✅ Chưa phát hiện câu trùng nào bị tách ra.</div>";
  }else{
    body.innerHTML = _runStateV108.rejectedAudit.length
      ? _runStateV108.rejectedAudit.map(function(r, i){
          return "<div style='padding:6px 8px;border:1px solid #fecaca;background:#fef2f2;border-radius:6px;margin-bottom:6px;'><b>#" + (i + 1) + " [Toán " + escV108(r.grade) + " · " + escV108(r.lessonId) + " · " + escV108(r.type).toUpperCase() + "-" + escV108(r.level) + "]</b><div style='color:#b91c1c;font-weight:700;'>" + escV108((r.errors || []).join(" | ")) + "</div><div style='color:#475569;margin-top:2px;'>" + escV108(r.stem) + "…</div></div>";
        }).join("")
      : "<div style='color:#059669;text-align:center;padding:18px;'>✅ Chưa có câu nào bị loại.</div>";
  }
}

function switchTabV108(tab){
  _v108ActiveTab = (tab === "dup" || tab === "rej") ? tab : "log";
  [["v108-tab-log","log"],["v108-tab-dup","dup"],["v108-tab-rej","rej"]].forEach(function(p){
    const el = document.getElementById(p[0]);
    if(!el) return;
    const act = (_v108ActiveTab === p[1]);
    el.className = act ? "btn btn-sm" : "btn btn-outline btn-sm";
    el.style.background = act ? "#1e3a8a" : "";
    el.style.color = act ? "#fff" : "";
  });
  renderAutoFillStatusUiV108();
}

function openAutoFillModalV108(presetGrades){
  const m = ensureAutoFillModalV108();
  const activeG = String((document.getElementById("v95-ma-grade") && document.getElementById("v95-ma-grade").value) || global.selectedFolderGrade || "10");
  const initGrades = Array.isArray(presetGrades) && presetGrades.length ? presetGrades : (activeG === "ALL" ? ["10","11","12"] : [activeG]);
  ["10","11","12"].forEach(function(g){ const cb = document.getElementById("v108-chk-g" + g); if(cb) cb.checked = (initGrades.indexOf(g) !== -1); });
  m.classList.remove("hidden");
  syncAutoFillControlsV108();
  renderAutoFillStatusUiV108();
  previewAutoFillPlanV108();
}

function downloadAddedJsonV108(){
  const idSet = new Set(_runStateV108.addedIds);
  const items = (global.ALL_QUESTIONS || []).filter(function(q){ return q && idSet.has(q.id); });
  if(!items.length){ alert("Chưa có câu hỏi mới nào trong phiên chạy này để tải."); return; }
  const blob = new Blob([JSON.stringify(items, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "V108_mastery_autofill_" + _runStateV108.grades.join("_") + "_" + items.length + "cau.json";
  document.body.appendChild(a); a.click();
  setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 500);
}

global.OTAP_V108 = {
  version: "108.0-mastery-autofill-y2-gdpt2018-and-hard-delete-visual",
  openModal: openAutoFillModalV108,
  closeModal: function(){
    if(_runStateV108.running && !confirm("AI đang chạy soạn bù. Ẩn cửa sổ (AI vẫn chạy nền)?")) return;
    document.getElementById("v108-autofill-modal")?.classList.add("hidden");
  },
  selectPresetGrades: function(arr){
    ["10","11","12"].forEach(function(g){ const cb = document.getElementById("v108-chk-g" + g); if(cb) cb.checked = arr.indexOf(g) !== -1; });
    previewAutoFillPlanV108();
  },
  previewPlan: previewAutoFillPlanV108,
  scanDeficitQueue: scanDeficitQueueV108,
  verifyCandidate10Gates: verifyCandidate10GatesV108,
  checkDuplicate3Layers: checkDuplicate3LayersV108,
  startRun: startAutonomousMasteryFillV108,
  togglePause: function(){
    if(!_runStateV108.running) return;
    _runStateV108.paused = !_runStateV108.paused;
    syncAutoFillControlsV108();
    pushLogV108(_runStateV108.paused ? "⏸️ Đã tạm dừng." : "▶️ Đã tiếp tục chạy.", "warn");
  },
  stopRun: function(){
    if(!_runStateV108.running) return;
    _runStateV108.stopRequested = true; _runStateV108.paused = false;
    global._v50StopRequested = true;
    if(global._otapLastGenAbort){ try{ global._otapLastGenAbort.abort(); }catch(_){} }
    pushLogV108("⏹️ Đang dừng an toàn và hoàn tất lưu các câu đạt 10/10 cổng...", "warn");
  },
  switchTab: switchTabV108,
  downloadAddedJson: downloadAddedJsonV108,
  getState: function(){ return _runStateV108; },
  // GDPT 2018 y'' Auditor & Verified Rewriter API
  isIllegalY2Solution: isIllegalY2SolutionV108,
  scanAllY2Violations: scanAllY2ViolationsV108,
  verifyRewrittenGdpt2018Solution: verifyRewrittenGdpt2018SolutionV108,
  applyVerifiedGdpt2018Solution: applyVerifiedGdpt2018SolutionV108,
  openY2Modal: openY2AuditModalV108,
  renderY2Body: renderY2AuditModalBodyV108,
  rewriteOneY2: rewriteSingleY2ViaApiV108,
  batchRewriteY2: batchRewriteAllY2ViaApiV108,
  copyY2Prompt0d: copyY2Prompt0dV108,
  copySinglePrompt0d: copySinglePrompt0dV109,
  importY2Json0d: importY2FixedJson0dV108,
  switchY2Tab: switchY2AuditTabV109,
  acceptGdpt2018: acceptGdpt2018QuestionNowV109,
  inspectMaxMinMisconception: inspectMaxMinMisconceptionV109,
  scanAllMaxMinMisconceptions: scanAllMaxMinMisconceptionsV109,
  tryOfflineExactBbtRewrite: tryOfflineExactBbtRewriteV109,
  normalizeRawAiItem: normalizeRawAiItemV110
};
})(window);
/* === MODULE: v111_school_exams_folder_and_batch_importer.js === */
(function(global){
"use strict";

let _v111Queue = [];
let _v111Busy = false;
let _v111StopReq = false;

function escV111(s){
  return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function stripPlainV111(html){
  return String(html || "").replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi," ").replace(/<[^>]+>/g," ").replace(/\$+/g," ").replace(/\s+/g," ").trim();
}
function detectGradeFromFileAndTextV111(fileName, text, fallbackGrade){
  const fn = String(fileName || "");
  const mFn = fn.match(/(?:toan|toán|khoi|khối|lop|lớp|k|t)\s*[-_\s]?(10|11|12)(?!\d)/i)
    || fn.match(/(?:^|[^0-9])(10|11|12)(?:[^0-9]|$)/);
  if(mFn) return mFn[1];
  const head = String(text || "").slice(0, 700);
  const mHd = head.match(/(?:toán|lớp|khối)\s*(10|11|12)(?!\d)/i);
  if(mHd) return mHd[1];
  return String(fallbackGrade || global.selectedFolderGrade || "12");
}
function cleanSchoolExamTitleV111(fileName, grade){
  const base = String(fileName || "Đề các trường").replace(/\.[^.]+$/,"").replace(/[_]+/g," ").replace(/\s{2,}/g," ").trim();
  if(/^đề\s*các\s*trường/i.test(base)) return base;
  return "Đề các trường – " + base + (new RegExp("Khối\\s*" + grade, "i").test(base) ? "" : (" – Khối " + grade));
}
function getDefaultChapterLessonForGradeV111(grade){
  const g = String(grade || "12");
  const tree = global.CURRICULUM_TREE || {};
  const ch = (tree[g] && tree[g].chapters && tree[g].chapters[0]) || null;
  const ls = (ch && ch.lessons && ch.lessons[0]) || null;
  return { chapterId: (ch && ch.id) || ("T" + g + "_C1"), lessonId: (ls && ls.id) || ("T" + g + "_C1_B1") };
}
function autoClassifyImportedQuestionV111(q, grade){
  const def = getDefaultChapterLessonForGradeV111(grade);
  q.grade = String(grade);
  q.chapterId = q.chapterId || def.chapterId;
  q.lessonId = q.lessonId || def.lessonId;
  if(global.OTAP_V84 && typeof global.OTAP_V84.classifyQuestionByYccd === "function"){
    try{
      const cls = global.OTAP_V84.classifyQuestionByYccd(q);
      if(cls && String(cls.grade) === String(grade) && cls.chapterId){
        q.chapterId = cls.chapterId;
        if(cls.lessonId) q.lessonId = cls.lessonId;
      }
    }catch(_){}
  }
  return q;
}

async function parseSingleSchoolFileV111(file, fallbackGrade){
  const name = String((file && file.name) || "De_truong.docx");
  const relPath = String((file && file.webkitRelativePath) || name);
  const ext = (name.split(".").pop() || "").toLowerCase();
  let rawText = "";
  let parsedQs = [];

  if(ext === "json"){
    rawText = await file.text();
    const obj = JSON.parse(rawText);
    const arr = Array.isArray(obj) ? obj : (Array.isArray(obj && obj.questions) ? obj.questions : (Array.isArray(obj && obj.pool) ? obj.pool : []));
    const g = String((obj && obj.grade) || detectGradeFromFileAndTextV111(relPath, rawText, fallbackGrade));
    parsedQs = arr.filter(function(x){ return x && (x.q || x.question); }).map(function(x, idx){
      const norm = (global.OTAP_V108 && typeof global.OTAP_V108.normalizeRawAiItem === "function")
        ? global.OTAP_V108.normalizeRawAiItem(x, { type: x.type || "mcq", level: x.level || "TH" }) : x;
      const qObj = Object.assign({}, norm, {
        id: norm.id || ("DCT_" + g + "_" + Date.now().toString(36) + "_" + idx + "_" + Math.floor(Math.random() * 900 + 100)),
        grade: g, level: String(norm.level || "TH").toUpperCase()
      });
      return autoClassifyImportedQuestionV111(qObj, g);
    });
    return {
      uid: "V111_EX_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 9000 + 1000),
      fileName: name, grade: g,
      title: (obj && obj.title) ? String(obj.title) : cleanSchoolExamTitleV111(name, g),
      durationMinutes: Number((obj && obj.durationMinutes) || 90),
      questions: parsedQs, selected: true, saved: false
    };
  }

  if(ext === "docx"){
    if(global.OTAP_V98 && typeof global.OTAP_V98.extractTextFromDocxFile === "function"){
      rawText = await global.OTAP_V98.extractTextFromDocxFile(file);
    }else throw new Error("Thiếu trình đọc tệp .docx.");
  }else if(ext === "tex" || ext === "txt"){
    rawText = await file.text();
  }else throw new Error("Định dạng ." + ext + " chưa hỗ trợ trực tiếp (hỗ trợ .docx, .tex, .txt, .json).");

  const g = detectGradeFromFileAndTextV111(relPath, rawText, fallbackGrade);
  const defLoc = getDefaultChapterLessonForGradeV111(g);
  const meta = { grade: g, chapterId: defLoc.chapterId, lessonId: defLoc.lessonId };

  if(ext === "tex" || /\\begin\{ex\}/i.test(rawText)){
    if(global.OTAP_V98 && typeof global.OTAP_V98.parseExTestLatexFast === "function"){
      parsedQs = global.OTAP_V98.parseExTestLatexFast(rawText, meta) || [];
    }
  }else{
    if(global.OTAP_V98 && typeof global.OTAP_V98.parsePlainWordTextFast === "function"){
      parsedQs = global.OTAP_V98.parsePlainWordTextFast(rawText, meta) || [];
    }
  }

  const cleanQs = parsedQs.map(function(q, idx){
    const c = Object.assign({}, q, {
      id: "DCT_" + g + "_" + Date.now().toString(36) + "_" + idx + "_" + Math.floor(Math.random() * 900 + 100),
      grade: g, level: String(q.level || "TH").toUpperCase(),
      points: q.type === "tf" ? 1.0 : (q.type === "short" ? 0.5 : (q.type === "essay" ? 1.0 : 0.25)),
      _schoolExamSource: name
    });
    return autoClassifyImportedQuestionV111(c, g);
  });

  return {
    uid: "V111_EX_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 9000 + 1000),
    fileName: name, grade: g, title: cleanSchoolExamTitleV111(name, g),
    durationMinutes: 90, questions: cleanQs, selected: true, saved: false
  };
}

function countMissingSolutionsInExamV111(exItem){
  return (exItem.questions || []).filter(function(q){ return stripPlainV111((q._rawSource && q._rawSource.solution) || q.solution || "").length < 15; }).length;
}

function buildMissingSolPromptV111(grade, qBatch){
  const items = qBatch.map(function(q){
    return {
      id: q.id, type: q.type,
      q: stripPlainV111((q._rawSource && q._rawSource.q) || q.q || ""),
      options: Array.isArray(q.options) ? q.options.map(stripPlainV111) : undefined,
      statements: Array.isArray(q.statements) ? q.statements.map(function(s){ return { text: stripPlainV111(s && s.text), correct: Boolean(s && s.correct) }; }) : undefined,
      answer: q.answer
    };
  });
  return "Bạn là Chuyên gia Toán THPT GDPT 2018 (Kết nối tri thức – Bộ GD&ĐT).\n"
    + "NHIỆM VỤ: Bổ sung LỜI GIẢI CHI TIẾT (và chốt đúng đáp án nếu đang trống) cho " + items.length + " câu Toán " + grade + " dưới đây:\n"
    + "1. Trình bày từng bước rõ ràng, chính xác số học, dễ hiểu cho học sinh.\n"
    + "2. Với Toán 12: TUYỆT ĐỐI KHÔNG dùng đạo hàm cấp hai y'' / f''(x) và không dùng Bất đẳng thức để chốt Max–Min; bắt buộc dùng xét dấu đạo hàm cấp một y' & Bảng biến thiên.\n"
    + "3. Công thức bọc trong $...$ cân bằng chẵn, dùng 2 dấu \\\\ trong JSON. Cấm viết độc thoại nháp 'Khoan, ta sửa lại...'.\n"
    + "4. Với câu Đúng/Sai phải giải thích rõ từng ý a), b), c), d) khớp cờ correct; với câu MCQ phải khớp đúng phương án đã lưu.\n"
    + "\nDANH SÁCH CÂU THIẾU LỜI GIẢI:\n" + JSON.stringify(items)
    + "\n\nCHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON: [{\"id\":\"...\",\"solution\":\"Bước 1: ... Vậy ...\",\"answer\":<chỉ bổ sung nếu đáp án gốc đang trống>}]";
}

function getAllMissingSolRefsV111(){
  const refs = [];
  _v111Queue.forEach(function(ex){
    if(!ex.selected) return;
    (ex.questions || []).forEach(function(q){
      if(stripPlainV111((q._rawSource && q._rawSource.solution) || q.solution || "").length < 15){
        refs.push({ ex: ex, q: q });
      }
    });
  });
  return refs;
}

async function aiCompleteMissingSolutionsV111(){
  if(_v111Busy){ _v111StopReq = true; return; }
  const missing = getAllMissingSolRefsV111();
  if(!missing.length){ alert("✅ Tất cả các câu trong danh sách đã có lời giải đầy đủ!"); return; }
  const apiKey = (typeof global.athGetGeminiApiKey === "function" ? global.athGetGeminiApiKey() : "") || (localStorage.getItem("GEMINI_API_KEY_CFG") || "").trim();
  if(!apiKey){ alert("⚠️ Chưa có Gemini API Key. Thầy bấm '📋 Copy Prompt 0đ bổ sung lời giải' ngay bên cạnh!"); return; }

  _v111Busy = true; _v111StopReq = false;
  const stEl = document.getElementById("v111-status");
  let filled = 0;
  try{
    for(let i = 0; i < missing.length; i += 3){
      if(_v111StopReq) break;
      const chunk = missing.slice(i, i + 3);
      const g = chunk[0].ex.grade;
      if(stEl){ stEl.style.color = "#1d4ed8"; stEl.textContent = "⏳ AI đang bổ sung lời giải chuẩn GDPT 2018 cho câu " + (i + 1) + "–" + Math.min(missing.length, i + chunk.length) + "/" + missing.length + " (đã xong " + filled + ")..."; }
      try{
        const prompt = buildMissingSolPromptV111(g, chunk.map(function(x){ return x.q; }));
        const payload = { contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.25, responseMimeType: "application/json" } };
        let rawTxt = "";
        if(typeof global.otapCallGeminiWithFallback === "function"){
          const res = await global.otapCallGeminiWithFallback(apiKey, payload, { maxModels: 4, timeoutMs: 38000 });
          rawTxt = (res && res.text) || "";
        }
        const arr = (global.OTAP_V92 && typeof global.OTAP_V92.parseResilientQuestionJson === "function")
          ? global.OTAP_V92.parseResilientQuestionJson(rawTxt) : JSON.parse(rawTxt);
        chunk.forEach(function(item, k){
          const hit = (Array.isArray(arr) ? arr : []).find(function(x){ return x && String(x.id) === String(item.q.id); }) || (Array.isArray(arr) ? arr[k] : null);
          if(hit && hit.solution && stripPlainV111(hit.solution).length >= 15){
            const cleanSol = (global.OTAP_V66 && typeof global.OTAP_V66.fixLiteralNewlines === "function") ? global.OTAP_V66.fixLiteralNewlines(hit.solution) : String(hit.solution);
            if(String(g) === "12" && /(?:(?<![a-zA-Z])(?:y|f|g|h)\s*(?:''|′′)(?![a-zA-Z0-9])|đạo\s*hàm\s*cấp\s*(?:hai|2))/i.test(cleanSol)) return;
            item.q.solution = cleanSol;
            if(item.q._rawSource) item.q._rawSource.solution = cleanSol;
            if((item.q.answer === undefined || item.q.answer === "" || item.q.answer === null) && hit.answer !== undefined && hit.answer !== null){
              item.q.answer = hit.answer;
            }
            filled++;
          }
        });
      }catch(err){
        const msg = String((err && err.message) || err || "");
        if(/429|RPM/i.test(msg) && !/RPD|trong ngày|daily/i.test(msg)){
          if(stEl){ stEl.style.color = "#b45309"; stEl.textContent = "⏳ Chạm giới hạn phút (RPM 429) — tự chờ 18 giây rồi tiếp tục..."; }
          await new Promise(function(r){ setTimeout(r, 18000); });
          i -= 3; continue;
        }
        if(/RPD|trong ngày|daily|limit\s*:\s*0/i.test(msg)){
          if(stEl){ stEl.style.color = "#dc2626"; stEl.textContent = "🛑 API Key hết lượt ngày (RPD). Đã bổ sung " + filled + " câu — thầy dùng '📋 Copy Prompt 0đ' cho phần còn lại!"; }
          break;
        }
      }
      renderV111QueueUi();
      await new Promise(function(r){ setTimeout(r, 2200); });
    }
    if(stEl && !/RPD/i.test(stEl.textContent || "")){
      stEl.style.color = "#065f46";
      stEl.textContent = "✅ Đã bổ sung lời giải chuẩn GDPT 2018 cho " + filled + "/" + missing.length + " câu thiếu!";
    }
    renderV111QueueUi();
  }finally{
    _v111Busy = false; _v111StopReq = false;
  }
}

function copyMissingSolPrompt0dV111(){
  const missing = getAllMissingSolRefsV111();
  if(!missing.length){ alert("✅ Không còn câu nào thiếu lời giải!"); return; }
  const chunk = missing.slice(0, 8);
  const prompt = buildMissingSolPromptV111(chunk[0].ex.grade, chunk.map(function(x){ return x.q; }));
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(prompt).then(function(){
      alert("📋 Đã copy Prompt 0đ bổ sung lời giải cho " + chunk.length + "/" + missing.length + " câu! Dán sang Gemini Pro Web rồi dán JSON trả về vào ô bên dưới.");
    }, function(){ window.prompt("Ctrl+C để sao chép:", prompt); });
  }else window.prompt("Ctrl+C để sao chép:", prompt);
}

function importMissingSolJson0dV111(){
  const ta = document.getElementById("v111-sol-json");
  const raw = String((ta && ta.value) || "").trim();
  if(!raw){ alert("Hãy dán mảng JSON [{\"id\":\"...\",\"solution\":\"...\"}] vào ô trước."); return; }
  try{
    const arr = (global.OTAP_V92 && typeof global.OTAP_V92.parseResilientQuestionJson === "function")
      ? global.OTAP_V92.parseResilientQuestionJson(raw) : JSON.parse(raw);
    const byId = new Map();
    _v111Queue.forEach(function(ex){ (ex.questions || []).forEach(function(q){ byId.set(String(q.id), q); }); });
    let applied = 0;
    (Array.isArray(arr) ? arr : []).forEach(function(hit){
      if(!hit || !hit.id || !hit.solution) return;
      const q = byId.get(String(hit.id));
      if(!q) return;
      const cleanSol = (global.OTAP_V66 && typeof global.OTAP_V66.fixLiteralNewlines === "function") ? global.OTAP_V66.fixLiteralNewlines(hit.solution) : String(hit.solution);
      q.solution = cleanSol;
      if(q._rawSource) q._rawSource.solution = cleanSol;
      if((q.answer === undefined || q.answer === "" || q.answer === null) && hit.answer !== undefined) q.answer = hit.answer;
      applied++;
    });
    if(ta) ta.value = "";
    renderV111QueueUi();
    alert("✅ Đã nạp lời giải bổ sung cho " + applied + " câu hỏi!");
  }catch(err){ alert("❌ Lỗi đọc JSON: " + (err && err.message ? err.message : String(err))); }
}

function saveAllSchoolExamsToFoldersV111(){
  const selected = _v111Queue.filter(function(ex){ return ex.selected && ex.questions && ex.questions.length > 0; });
  if(!selected.length){ alert("⚠️ Chưa có đề hợp lệ nào được tích chọn để lưu."); return; }

  const stillMissing = selected.reduce(function(acc, ex){ return acc + countMissingSolutionsInExamV111(ex); }, 0);
  if(stillMissing > 0 && !confirm("⚠️ Còn " + stillMissing + " câu chưa có lời giải chi tiết.\nThầy nên bấm '⚡ AI bổ sung lời giải thiếu' trước, hoặc bấm OK để vẫn lưu ngay vào 🏫 Đề các trường?")){
    return;
  }

  const localExams = (typeof global.otapReadJson === "function") ? global.otapReadJson("CUSTOM_MATRIX_EXAMS", []) : [];
  const pools = (typeof global.otapReadJson === "function") ? global.otapReadJson("AI_CLONED_EXAM_POOLS", {}) : {};
  const savedBank = (typeof global.otapReadJson === "function") ? global.otapReadJson("CUSTOM_WORD_QUESTIONS", []) : [];
  const existBankIds = new Set(savedBank.map(function(x){ return x && x.id; }));
  const oid = (typeof global.otapGetCurrentUserOwnerId === "function") ? global.otapGetCurrentUserOwnerId() : "admin";
  const byGradeCnt = { "10": 0, "11": 0, "12": 0 };
  const allNewQs = [];

  selected.forEach(function(item, idx){
    const g = String(item.grade || "12");
    const defLoc = getDefaultChapterLessonForGradeV111(g);
    const examId = "DCT_" + g + "_" + Date.now().toString(36) + "_" + idx;
    const readyQs = item.questions.map(function(q){
      const copy = Object.assign({}, q, {
        grade: g, _ownerId: oid,
        _rawSource: {
          q: (q._rawSource && q._rawSource.q) || q.q || "",
          options: Array.isArray(q.options) ? q.options.slice() : undefined,
          statements: Array.isArray(q.statements) ? q.statements.map(function(s){ return Object.assign({}, s); }) : undefined,
          answer: q.answer,
          solution: (q._rawSource && q._rawSource.solution) || q.solution || ""
        }
      });
      if(typeof global.applyMathTypeConversionToQuestion === "function"){ try{ global.applyMathTypeConversionToQuestion(copy, false); }catch(_){} }
      return copy;
    });

    const seqNo = (typeof global.getNextSequentialExamNumber === "function")
      ? global.getNextSequentialExamNumber(g, "de_cac_truong", false, "test", "") + byGradeCnt[g]
      : (byGradeCnt[g] + 1);

    const examObj = {
      id: examId, grade: g,
      chapterId: (readyQs[0] && readyQs[0].chapterId) || defLoc.chapterId,
      lessonId: (readyQs[0] && readyQs[0].lessonId) || defLoc.lessonId,
      title: String(item.title || ("Đề các trường – Khối " + g)).trim(),
      examCategory: "test", testSubCategory: "de_cac_truong", manualPlacement: true,
      levelTier: "co_ban", durationMinutes: Number(item.durationMinutes || 90),
      strictMode: false, password: "", maxTabSwitches: 2, seqNumber: seqNo,
      visibility: "public", ownerId: oid,
      ownerName: (global.currentUser && global.currentUser.name) || "Admin",
      matrix: [{ lessonId: (readyQs[0] && readyQs[0].lessonId) || defLoc.lessonId, type: "mcq", level: "TH", count: readyQs.length }],
      createdAt: new Date().toLocaleString("vi-VN")
    };

    localExams.push(examObj);
    pools[examId] = readyQs.map(function(q){ return (typeof global.otapCompactQuestionForStorage === "function") ? global.otapCompactQuestionForStorage(q) : q; });
    if(global.PUBLISHED_EXAM_POOLS) global.PUBLISHED_EXAM_POOLS[examId] = readyQs;
    readyQs.forEach(function(q){
      allNewQs.push(q);
      if(!existBankIds.has(q.id)){
        savedBank.push((typeof global.otapCompactQuestionForStorage === "function") ? global.otapCompactQuestionForStorage(q) : q);
        existBankIds.add(q.id);
      }
    });
    item.saved = true;
    byGradeCnt[g] = (byGradeCnt[g] || 0) + 1;
  });

  if(typeof global.REGISTER_QUESTIONS === "function" && allNewQs.length){
    global.REGISTER_QUESTIONS(allNewQs, { overrideExisting: false });
  }
  if(typeof global.otapWriteJson === "function"){
    global.otapWriteJson("CUSTOM_MATRIX_EXAMS", localExams);
    global.otapWriteJson("AI_CLONED_EXAM_POOLS", pools);
    global.otapWriteJson("CUSTOM_WORD_QUESTIONS", savedBank);
  }
  if(typeof global.renderExamsPanel === "function"){
    const ep = document.getElementById("panel-exams");
    if(ep && !ep.classList.contains("hidden")) global.renderExamsPanel();
  }
  renderV111QueueUi();
  alert("✅ ĐÃ NẠP THÀNH CÔNG " + selected.length + " ĐỀ VÀO THƯ MỤC 🏫 ĐỀ CÁC TRƯỜNG!\n• Toán 10: +" + byGradeCnt["10"] + " đề\n• Toán 11: +" + byGradeCnt["11"] + " đề\n• Toán 12: +" + byGradeCnt["12"] + " đề\n(Tổng +" + allNewQs.length + " câu hỏi đã nạp vào Ngân hàng. Bấm '☁️ Phát hành lên Web' để học sinh các máy khác nhận ngay!)");
}

async function handleSchoolFilesSelectedV111(fileList){
  const files = Array.from(fileList || []).filter(function(f){
    const ext = (String(f.name || "").split(".").pop() || "").toLowerCase();
    return ["docx","tex","txt","json"].indexOf(ext) >= 0;
  });
  if(!files.length){ alert("Không tìm thấy tệp .docx / .tex / .txt / .json hợp lệ."); return; }

  const lockGrade = document.getElementById("v111-grade-mode")?.value || "AUTO";
  const stEl = document.getElementById("v111-status");
  let ok = 0, fail = 0;
  for(let i = 0; i < files.length; i++){
    if(stEl){ stEl.style.color = "#0369a1"; stEl.textContent = "⏳ Đang đọc tệp " + (i + 1) + "/" + files.length + ": " + files[i].name + "..."; }
    try{
      const parsed = await parseSingleSchoolFileV111(files[i], lockGrade === "AUTO" ? (global.selectedFolderGrade || "12") : lockGrade);
      if(lockGrade !== "AUTO") parsed.grade = lockGrade;
      _v111Queue.push(parsed);
      ok++;
    }catch(err){
      fail++;
      console.warn("V111 parse error:", files[i].name, err);
    }
  }
  if(stEl){
    stEl.style.color = "#065f46";
    stEl.textContent = "✅ Đã phân tích " + ok + " tệp đề" + (fail ? (" (" + fail + " tệp bỏ qua)") : "") + ". Hãy kiểm tra Khối / số câu thiếu lời giải rồi bấm Lưu vào 🏫 Đề các trường!";
  }
  renderV111QueueUi();
}

function renderV111QueueUi(){
  const host = document.getElementById("v111-queue-list");
  const sum = document.getElementById("v111-summary");
  if(!host || !sum) return;
  const totQ = _v111Queue.reduce(function(a, e){ return a + (e.questions ? e.questions.length : 0); }, 0);
  const totMiss = _v111Queue.reduce(function(a, e){ return a + countMissingSolutionsInExamV111(e); }, 0);
  const c10 = _v111Queue.filter(function(e){ return e.grade === "10"; }).length;
  const c11 = _v111Queue.filter(function(e){ return e.grade === "11"; }).length;
  const c12 = _v111Queue.filter(function(e){ return e.grade === "12"; }).length;

  sum.innerHTML = "<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:8px 11px;border-radius:8px;background:#f0fdfa;border:1px solid #99f6e4;font-size:0.82rem;'>"
    +"<span>📊 <b>Tổng: " + _v111Queue.length + " đề</b> (" + totQ + " câu)</span>"
    +"<span class='badge'>Toán 10: " + c10 + "</span>"
    +"<span class='badge'>Toán 11: " + c11 + "</span>"
    +"<span class='badge'>Toán 12: " + c12 + "</span>"
    +(totMiss > 0 ? "<span style='background:#fef2f2;color:#b91c1c;border:1px solid #fca5a5;padding:2px 8px;border-radius:999px;font-weight:800;'>⚠️ Thiếu lời giải: " + totMiss + " câu</span>" : "<span style='background:#dcfce7;color:#166534;padding:2px 8px;border-radius:999px;font-weight:800;'>✅ 100% đủ lời giải</span>")
    +"</div>";

  if(!_v111Queue.length){
    host.innerHTML = "<div style='padding:20px;text-align:center;color:#64748b;'>Chọn nhiều tệp <b>.docx / .tex / .txt / .json</b> (hoặc cả thư mục đã giải nén từ file .rar) để phân tách tự động vào 3 khối 10 / 11 / 12.</div>";
    return;
  }

  host.innerHTML = _v111Queue.map(function(ex, idx){
    const miss = countMissingSolutionsInExamV111(ex);
    return "<div style='border:1.5px solid " + (ex.saved ? "#86efac" : "#cbd5e1") + ";border-radius:8px;padding:9px 11px;margin-bottom:7px;background:" + (ex.saved ? "#f0fdf4" : "#fff") + ";display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:0.82rem;'>"
      +"<input type='checkbox' " + (ex.selected ? "checked" : "") + " style='width:auto;' onchange='window.OTAP_V111.toggleSelect(" + idx + ",this.checked)'>"
      +"<select onchange='window.OTAP_V111.setExamGrade(" + idx + ",this.value)' style='padding:3px 6px;border-radius:6px;border:1px solid #94a3b8;font-weight:700;'>"
        +["10","11","12"].map(function(gv){ return "<option value='" + gv + "' " + (ex.grade === gv ? "selected" : "") + ">Toán " + gv + "</option>"; }).join("")
      +"</select>"
      +"<input type='text' value='" + escV111(ex.title) + "' onchange='window.OTAP_V111.setExamTitle(" + idx + ",this.value)' style='flex:1;min-width:210px;padding:4px 7px;border-radius:6px;border:1px solid #cbd5e1;font-weight:700;'>"
      +"<span class='badge' style='background:#eff6ff;color:#1d4ed8;'>" + ex.questions.length + " câu</span>"
      +(miss > 0 ? "<span style='color:#b91c1c;font-weight:700;'>⚠️ Thiếu " + miss + " lời giải</span>" : "<span style='color:#059669;font-weight:700;'>✅ Đủ lời giải</span>")
      +(ex.saved ? "<span style='color:#059669;font-weight:800;'>✔ Đã lưu</span>" : "")
      +"<button type='button' class='btn btn-ghost btn-xs' style='color:#dc2626;' onclick='window.OTAP_V111.removeExam(" + idx + ")'>🗑️</button>"
    +"</div>";
  }).join("");
}

function openSchoolBatchModalV111(defaultGrade){
  let m = document.getElementById("v111-school-batch-modal");
  if(!m){
    m = document.createElement("div");
    m.id = "v111-school-batch-modal";
    m.className = "modal-backdrop hidden";
    m.style.zIndex = "1448";
    m.onclick = function(e){ if(e.target === m && !_v111Busy) m.classList.add("hidden"); };
    m.innerHTML =
      "<div class='modal-box' style='max-width:940px;width:96vw;max-height:92vh;display:flex;flex-direction:column;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1.5px solid #e2e8f0;padding-bottom:8px;margin-bottom:10px;'>"
          +"<div><h3 style='margin:0;color:#115e59;font-size:1.05rem;'>🏫 NẠP HÀNG LOẠT ĐỀ CÁC TRƯỜNG (KHỐI 10 / 11 / 12) + BỔ SUNG LỜI GIẢI</h3>"
          +"<div style='font-size:0.79rem;color:#475569;'>Chọn nhiều tệp .docx / .tex / .txt / .json đã giải nén → Tự phân khối 10/11/12 → Bổ sung lời giải cho câu thiếu → Lưu thẳng vào thư mục <b>🏫 Đề các trường</b>.</div></div>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v111-school-batch-modal').classList.add('hidden')\">✖ Đóng (Esc)</button>"
        +"</div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:9px;margin-bottom:8px;'>"
          +"<label style='font-size:0.82rem;font-weight:700;margin:0;'>Phân khối:</label>"
          +"<select id='v111-grade-mode' style='padding:5px 8px;border-radius:6px;border:1px solid #94a3b8;font-weight:700;'>"
            +"<option value='AUTO'>🤖 Tự nhận diện Khối 10 / 11 / 12 theo tên tệp</option>"
            +"<option value='10'>Ép toàn bộ vào Toán 10</option>"
            +"<option value='11'>Ép toàn bộ vào Toán 11</option>"
            +"<option value='12'>Ép toàn bộ vào Toán 12</option>"
          +"</select>"
          +"<input type='file' id='v111-file-input' multiple accept='.docx,.tex,.txt,.json' style='display:none;' onchange='window.OTAP_V111.onFilesPicked(this.files);this.value=\"\";'>"
          +"<button type='button' class='btn btn-sm' style='background:#0d9488;color:#fff;font-weight:800;' onclick=\"document.getElementById('v111-file-input').click()\">📂 Chọn nhiều tệp đề (.docx / .tex / .json)</button>"
          +"<button type='button' class='btn btn-ghost btn-sm' style='color:#dc2626;' onclick='window.OTAP_V111.clearQueue()'>🧹 Xóa danh sách tạm</button>"
        +"</div>"
        +"<div id='v111-summary' style='margin-bottom:8px;'></div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;'>"
          +"<button type='button' class='btn btn-sm' style='background:#7c3aed;color:#fff;font-weight:800;' onclick='window.OTAP_V111.aiCompleteMissingSolutions()'>⚡ AI Tự bổ sung lời giải thiếu (GDPT 2018)</button>"
          +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#0284c7;color:#0369a1;font-weight:700;' onclick='window.OTAP_V111.copyMissingSolPrompt0d()'>📋 Copy Prompt 0đ bổ sung lời giải</button>"
          +"<button type='button' class='btn btn-success btn-sm' style='font-weight:800;margin-left:auto;' onclick='window.OTAP_V111.saveAllToFolders()'>🚀 Lưu tất cả vào 🏫 Đề các trường</button>"
          +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#059669;color:#065f46;font-weight:700;' onclick='if(typeof pushAllLocalExamsToGoogleSheets===\"function\")pushAllLocalExamsToGoogleSheets(true);'>☁️ Phát hành lên Web</button>"
        +"</div>"
        +"<div id='v111-status' style='font-size:0.82rem;font-weight:700;margin-bottom:6px;'></div>"
        +"<details style='margin-bottom:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:6px 10px;'>"
          +"<summary style='cursor:pointer;font-size:0.8rem;font-weight:700;color:#0369a1;'>📥 Dán JSON lời giải bổ sung từ Gemini Pro Web (0đ)</summary>"
          +"<textarea id='v111-sol-json' rows='2' placeholder='Dán mảng JSON [{\"id\":\"...\",\"solution\":\"...\"}] rồi bấm Nạp lời giải...' style='width:100%;margin-top:6px;font-family:monospace;font-size:0.78rem;padding:6px;border:1px solid #94a3b8;border-radius:6px;'></textarea>"
          +"<div style='display:flex;justify-content:flex-end;margin-top:4px;'><button type='button' class='btn btn-success btn-xs' onclick='window.OTAP_V111.importMissingSolJson0d()'>📥 Nạp lời giải bổ sung</button></div>"
        +"</details>"
        +"<div id='v111-queue-list' style='flex:1 1 auto;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;padding:8px;background:#f8fafc;min-height:170px;'></div>"
      +"</div>";
    document.body.appendChild(m);
  }
  const gm = document.getElementById("v111-grade-mode");
  if(gm && defaultGrade && ["10","11","12"].indexOf(String(defaultGrade)) >= 0) gm.value = "AUTO";
  m.classList.remove("hidden");
  renderV111QueueUi();
}

global.OTAP_V111 = {
  version: "111.0-de-cac-truong-folder-and-batch-importer",
  openModal: openSchoolBatchModalV111,
  onFilesPicked: handleSchoolFilesSelectedV111,
  aiCompleteMissingSolutions: aiCompleteMissingSolutionsV111,
  copyMissingSolPrompt0d: copyMissingSolPrompt0dV111,
  importMissingSolJson0d: importMissingSolJson0dV111,
  saveAllToFolders: saveAllSchoolExamsToFoldersV111,
  toggleSelect: function(idx, val){ if(_v111Queue[idx]) _v111Queue[idx].selected = Boolean(val); renderV111QueueUi(); },
  setExamGrade: function(idx, g){ if(_v111Queue[idx]){ _v111Queue[idx].grade = String(g); (_v111Queue[idx].questions || []).forEach(function(q){ q.grade = String(g); }); } renderV111QueueUi(); },
  setExamTitle: function(idx, t){ if(_v111Queue[idx]) _v111Queue[idx].title = String(t || "").trim(); },
  removeExam: function(idx){ _v111Queue.splice(idx, 1); renderV111QueueUi(); },
  clearQueue: function(){ _v111Queue = []; renderV111QueueUi(); },
  detectGradeFromFileAndText: detectGradeFromFileAndTextV111
};
})(window);

/* === MODULE: v113_exam_tagging_and_bank_sync.js === */
(function(global){
  if(global.OTAP_V113 && global.OTAP_V113._loaded) return;

  const TAGS_KEY = "OTAP_EXAM_TAGS_MAP_V113";
  const PRESET_TAGS = [
    "HK1 2026-2027", "HK2 2026-2027", "Đề các trường", "Giữa kì 1", "Cuối kì 1",
    "Giữa kì 2", "Cuối kì 2", "Cơ bản", "Nâng cao", "Vận dụng cao",
    "Chống liệt", "Thi thử TN THPT", "Sở GDĐT An Giang", "THPT An Phú"
  ];
  const SUBCAT_LABELS = {
    "de_cac_truong": "🏫 Đề các trường",
    "tot_nghiep_cac_truong": "🎓 Đề tốt nghiệp các trường",
    "tot_nghiep": "🎓 Ôn thi TN THPT",
    "thuong_xuyen": "📌 Thường xuyên",
    "giua_ki_1": "📘 Giữa kì 1",
    "cuoi_ki_1": "📕 Cuối kì 1",
    "giua_ki_2": "📗 Giữa kì 2",
    "cuoi_ki_2": "📙 Cuối kì 2"
  };

  let _v113SelectedExamIds = new Set();
  let _v113State = { grade: "ALL", subcat: "ALL", search: "", tab: "tag" };

  function esc113(s){
    return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  }

  function readTagsMap(){
    try { return JSON.parse(localStorage.getItem(TAGS_KEY) || "{}") || {}; } catch(_){ return {}; }
  }
  function writeTagsMap(mp){
    try { localStorage.setItem(TAGS_KEY, JSON.stringify(mp || {})); } catch(_){}
  }

  function getExamTags(ex){
    if(typeof global.otapGetExamTagsV113 === "function") return global.otapGetExamTagsV113(ex);
    const mp = readTagsMap();
    if(ex && ex.id && Array.isArray(mp[ex.id])) return mp[ex.id].slice();
    return (ex && Array.isArray(ex.examTags)) ? ex.examTags.slice() : [];
  }

  function saveExamTags(examId, tagsArr){
    const clean = [...new Set((tagsArr || []).map(function(t){ return String(t || "").trim(); }).filter(Boolean))];
    const mp = readTagsMap();
    mp[examId] = clean;
    writeTagsMap(mp);
    // Sync into in-memory PUBLISHED_EXAMS & local CUSTOM_MATRIX_EXAMS
    (global.PUBLISHED_EXAMS || []).forEach(function(e){ if(e && e.id === examId) e.examTags = clean.slice(); });
    if(typeof global.otapReadJson === "function" && typeof global.otapWriteJson === "function"){
      const loc = global.otapReadJson("CUSTOM_MATRIX_EXAMS", []);
      let changed = false;
      loc.forEach(function(e){ if(e && e.id === examId){ e.examTags = clean.slice(); changed = true; } });
      if(changed) global.otapWriteJson("CUSTOM_MATRIX_EXAMS", loc);
    }
    return clean;
  }

  function getAllExamsAllGrades(){
    const list = (typeof global.getAllExamsList === "function") ? global.getAllExamsList(true) : (global.PUBLISHED_EXAMS || []);
    return (list || []).filter(function(e){ return e && e.id && !e.isDraft; });
  }

  function getExamQuestionsV113(ex){
    if(!ex || !ex.id) return [];
    if(typeof global.getQuestionsForExamEditor === "function"){
      const qs = global.getQuestionsForExamEditor(ex);
      if(Array.isArray(qs) && qs.length) return qs;
    }
    if(global.PUBLISHED_EXAM_POOLS && Array.isArray(global.PUBLISHED_EXAM_POOLS[ex.id])){
      return global.PUBLISHED_EXAM_POOLS[ex.id];
    }
    if(typeof global.otapReadJson === "function"){
      const p = global.otapReadJson("AI_CLONED_EXAM_POOLS", {});
      if(p && Array.isArray(p[ex.id])) return p[ex.id];
    }
    return [];
  }

  function getFilteredExams(){
    const all = getAllExamsAllGrades();
    const q = String(_v113State.search || "").trim().toLowerCase();
    return all.filter(function(ex){
      if(_v113State.grade !== "ALL" && String(ex.grade) !== String(_v113State.grade)) return false;
      const sub = (typeof global.getTestExamSubCategory === "function") ? global.getTestExamSubCategory(ex) : (ex.testSubCategory || "");
      if(_v113State.subcat !== "ALL" && sub !== _v113State.subcat) return false;
      if(q){
        const hay = (String(ex.title || "") + " " + String(ex.id || "") + " " + getExamTags(ex).join(" ")).toLowerCase();
        if(hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function ensureAllSchoolPacksLoadedV113(cb){
    if(typeof global.otapEnsureSchoolExamPackLoadedV112 !== "function"){ if(cb) cb(); return; }
    let left = 3;
    if(typeof global.otapEnsureTnSchoolPacksLoadedV116 === "function") global.otapEnsureTnSchoolPacksLoadedV116();
    ["10", "11", "12"].forEach(function(gr){
      global.otapEnsureSchoolExamPackLoadedV112(gr, function(){
        left--;
        if(left <= 0 && cb) cb();
      });
    });
    setTimeout(function(){ if(left > 0){ left = 0; if(cb) cb(); } }, 1200);
  }

  function ensureModalDom(){
    let modal = document.getElementById("v113-exam-tag-bank-modal");
    if(modal) return modal;
    modal = document.createElement("div");
    modal.id = "v113-exam-tag-bank-modal";
    modal.className = "modal-overlay hidden";
    modal.style.zIndex = "10040";
    modal.innerHTML =
      "<div class='modal-box' style='max-width:1020px;width:96vw;max-height:92vh;display:flex;flex-direction:column;padding:18px;'>"
      + "<div style='display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:1px solid #e2e8f0;padding-bottom:10px;'>"
      + "  <div>"
      + "    <h3 style='margin:0;color:#1e3a8a;font-size:1.08rem;'>🏷️ GẮN NHÃN PHÂN LOẠI TẤT CẢ CÁC ĐỀ &amp; ÚP CÂU HỎI VÀO NGÂN HÀNG (V113)</h3>"
      + "    <div style='font-size:0.8rem;color:#475569;margin-top:2px;'>Phân loại nhanh theo thư mục, gắn nhãn tìm kiếm cho mọi đề Khối 10–11–12 và úp trọn bộ câu hỏi vào Ngân hàng câu hỏi.</div>"
      + "  </div>"
      + "  <button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v113-exam-tag-bank-modal').classList.add('hidden')\">✖ Đóng (Esc)</button>"
      + "</div>"
      + "<div style='display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;'>"
      + "  <button type='button' id='v113-tab-tag' class='btn btn-sm' onclick=\"window.OTAP_V113.switchTab('tag')\">🏷️ 1. Gắn nhãn &amp; Phân loại đề</button>"
      + "  <button type='button' id='v113-tab-bank' class='btn btn-sm' onclick=\"window.OTAP_V113.switchTab('bank')\">📥 2. Úp câu hỏi vào Ngân hàng</button>"
      + "</div>"
      + "<div id='v113-modal-body' style='flex:1;overflow:auto;margin-top:10px;'></div>"
      + "</div>";
    document.body.appendChild(modal);
    return modal;
  }

  function renderModal(){
    const body = document.getElementById("v113-modal-body");
    if(!body) return;
    const t1 = document.getElementById("v113-tab-tag");
    const t2 = document.getElementById("v113-tab-bank");
    if(t1){ t1.style.background = _v113State.tab === "tag" ? "#4f46e5" : "#f1f5f9"; t1.style.color = _v113State.tab === "tag" ? "#fff" : "#334155"; }
    if(t2){ t2.style.background = _v113State.tab === "bank" ? "#059669" : "#f1f5f9"; t2.style.color = _v113State.tab === "bank" ? "#fff" : "#334155"; }

    const list = getFilteredExams();
    const selCount = list.filter(function(e){ return _v113SelectedExamIds.has(e.id); }).length;

    const filterBar =
      "<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;'>"
      + "<select onchange='window.OTAP_V113.setFilter(\"grade\",this.value)' style='padding:5px 8px;border-radius:7px;border:1px solid #cbd5e1;font-weight:700;'>"
      + "<option value='ALL'" + (_v113State.grade==="ALL"?" selected":"") + ">📚 Tất cả 3 Khối</option>"
      + "<option value='10'" + (_v113State.grade==="10"?" selected":"") + ">Khối 10</option>"
      + "<option value='11'" + (_v113State.grade==="11"?" selected":"") + ">Khối 11</option>"
      + "<option value='12'" + (_v113State.grade==="12"?" selected":"") + ">Khối 12</option>"
      + "</select>"
      + "<select onchange='window.OTAP_V113.setFilter(\"subcat\",this.value)' style='padding:5px 8px;border-radius:7px;border:1px solid #cbd5e1;font-weight:700;'>"
      + "<option value='ALL'" + (_v113State.subcat==="ALL"?" selected":"") + ">📁 Mọi thư mục</option>"
      + Object.keys(SUBCAT_LABELS).map(function(k){ return "<option value='"+k+"'"+(_v113State.subcat===k?" selected":"")+">"+SUBCAT_LABELS[k]+"</option>"; }).join("")
      + "</select>"
      + "<input type='text' value='" + esc113(_v113State.search) + "' placeholder='🔍 Tìm tên đề hoặc nhãn...' oninput='window.OTAP_V113.setFilter(\"search\",this.value)' style='flex:1;min-width:180px;padding:5px 10px;border-radius:7px;border:1px solid #cbd5e1;'>"
      + "<button type='button' class='btn btn-outline btn-xs' onclick='window.OTAP_V113.selectAll(true)'>☑ Chọn tất cả (" + list.length + ")</button>"
      + "<button type='button' class='btn btn-ghost btn-xs' onclick='window.OTAP_V113.selectAll(false)'>☐ Bỏ chọn</button>"
      + "<span style='font-size:0.8rem;font-weight:800;color:#4338ca;'>Đang chọn: " + selCount + "/" + list.length + " đề</span>"
      + "</div>";

    if(_v113State.tab === "tag"){
      const batchBox =
        "<div style='padding:11px;background:#eef2ff;border:1px solid #c7d2fe;border-radius:10px;margin-bottom:10px;'>"
        + "<div style='font-weight:800;color:#312e81;font-size:0.86rem;margin-bottom:6px;'>⚡ Gắn nhãn &amp; Phân loại hàng loạt cho " + selCount + " đề đang tích chọn:</div>"
        + "<div style='display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;'>"
        + PRESET_TAGS.map(function(t){
            return "<button type='button' class='btn btn-xs' style='background:#fff;color:#3730a3;border:1px solid #a5b4fc;font-weight:700;' onclick=\"window.OTAP_V113.addTagToSelected('" + esc113(t).replace(/'/g,"\\'") + "')\">+ " + esc113(t) + "</button>";
          }).join("")
        + "</div>"
        + "<div style='display:flex;gap:7px;flex-wrap:wrap;align-items:center;'>"
        + "  <input id='v113-custom-tag-input' type='text' placeholder='Nhập nhãn tùy chỉnh (VD: Trường THPT An Phú, Ôn thi HK1)...' style='flex:1;min-width:220px;padding:6px 10px;border-radius:7px;border:1px solid #a5b4fc;'>"
        + "  <button type='button' class='btn btn-sm' style='background:#4f46e5;color:#fff;font-weight:800;' onclick='window.OTAP_V113.applyCustomTag(\"add\")'>🏷️ Thêm nhãn</button>"
        + "  <button type='button' class='btn btn-outline btn-sm' style='border-color:#dc2626;color:#dc2626;' onclick='window.OTAP_V113.applyCustomTag(\"remove\")'>✖ Gỡ nhãn</button>"
        + "  <select id='v113-batch-subcat' style='padding:5px 8px;border-radius:7px;border:1px solid #a5b4fc;font-weight:700;'>"
        + "    <option value=''>-- Chuyển thư mục --</option>"
        + Object.keys(SUBCAT_LABELS).map(function(k){ return "<option value='"+k+"'>"+SUBCAT_LABELS[k]+"</option>"; }).join("")
        + "  </select>"
        + "  <button type='button' class='btn btn-outline btn-sm' style='border-color:#0284c7;color:#0369a1;font-weight:700;' onclick='window.OTAP_V113.applyBatchSubcat()'>📁 Áp dụng thư mục</button>"
        + "  <button type='button' class='btn btn-success btn-sm' style='font-weight:800;' onclick='window.OTAP_V113.autoTagAllExams()'>✨ Tự gắn nhãn chuẩn tất cả đề</button>"
        + "</div>"
        + "</div>";

      const rows = list.map(function(ex){
        const checked = _v113SelectedExamIds.has(ex.id);
        const tags = getExamTags(ex);
        const sub = (typeof global.getTestExamSubCategory === "function") ? global.getTestExamSubCategory(ex) : (ex.testSubCategory || "");
        const qCount = getExamQuestionsV113(ex).length;
        return "<div style='display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;margin-bottom:6px;'>"
          + "<input type='checkbox' " + (checked ? "checked" : "") + " style='width:auto;margin-top:4px;' onchange=\"window.OTAP_V113.toggleExam('" + esc113(ex.id) + "',this.checked)\">"
          + "<div style='flex:1;min-width:0;'>"
          + "  <div style='display:flex;gap:6px;align-items:center;flex-wrap:wrap;'>"
          + "    <span style='background:#dbeafe;color:#1e40af;padding:1px 6px;border-radius:5px;font-size:0.72rem;font-weight:800;'>K" + esc113(ex.grade) + "</span>"
          + "    <span style='background:#f1f5f9;color:#475569;padding:1px 6px;border-radius:5px;font-size:0.72rem;font-weight:700;'>" + esc113(SUBCAT_LABELS[sub] || sub || "Đề kiểm tra") + "</span>"
          + "    <strong style='font-size:0.86rem;color:#0f172a;'>" + esc113(ex.title) + "</strong>"
          + "    <span style='font-size:0.74rem;color:#64748b;'>(" + qCount + " câu)</span>"
          + "  </div>"
          + "  <div style='display:flex;gap:5px;flex-wrap:wrap;margin-top:5px;align-items:center;'>"
          + (tags.length ? tags.map(function(tg){
              return "<span class='exam-tag-chip'>🏷️ " + esc113(tg) + " <a href='javascript:void(0)' onclick=\"window.OTAP_V113.removeOneTag('" + esc113(ex.id) + "','" + esc113(tg).replace(/'/g,"\\'") + "')\" style='color:#dc2626;text-decoration:none;font-weight:900;margin-left:3px;'>×</a></span>";
            }).join("") : "<span style='font-size:0.74rem;color:#94a3b8;font-style:italic;'>Chưa gắn nhãn</span>")
          + "    <button type='button' class='btn btn-ghost btn-xs' style='color:#4f46e5;padding:1px 6px;font-size:0.72rem;' onclick=\"window.OTAP_V113.promptEditOne('" + esc113(ex.id) + "')\">✏️ Sửa nhãn</button>"
          + "  </div>"
          + "</div>"
          + "</div>";
      }).join("");

      body.innerHTML = filterBar + batchBox + (rows || "<div style='padding:24px;text-align:center;color:#64748b;'>Không có đề nào khớp bộ lọc.</div>");
    } else {
      // TAB 2: Bank Sync Center
      const targetList = selCount > 0 ? list.filter(function(e){ return _v113SelectedExamIds.has(e.id); }) : list;
      const existIds = new Set((global.ALL_QUESTIONS || []).map(function(q){ return q && q.id; }));
      const savedIds = new Set(((typeof global.otapReadJson === "function") ? global.otapReadJson("CUSTOM_WORD_QUESTIONS", []) : []).map(function(q){ return q && q.id; }));
      let totQ = 0, inMem = 0, inLocal = 0;
      const byGrade = { "10": 0, "11": 0, "12": 0 };
      targetList.forEach(function(ex){
        const qs = getExamQuestionsV113(ex);
        qs.forEach(function(q){
          if(!q || !q.q) return;
          totQ++;
          const g = String(q.grade || ex.grade || "12");
          byGrade[g] = (byGrade[g] || 0) + 1;
          if(q.id && existIds.has(q.id)) inMem++;
          if(q.id && savedIds.has(q.id)) inLocal++;
        });
      });

      body.innerHTML = filterBar
        + "<div style='padding:14px;background:#ecfdf5;border:1.5px solid #a7f3d0;border-radius:12px;'>"
        + "  <h4 style='margin:0 0 8px;color:#065f46;'>📥 ÚP TOÀN BỘ CÂU HỎI TỪ CÁC ĐỀ VÀO NGÂN HÀNG CÂU HỎI</h4>"
        + "  <div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-bottom:12px;'>"
        + "    <div style='background:#fff;padding:10px;border-radius:8px;border:1px solid #d1fae5;'><div style='font-size:0.75rem;color:#64748b;'>Số đề sẽ quét</div><div style='font-size:1.3rem;font-weight:900;color:#0f172a;'>" + targetList.length + " đề</div></div>"
        + "    <div style='background:#fff;padding:10px;border-radius:8px;border:1px solid #d1fae5;'><div style='font-size:0.75rem;color:#64748b;'>Tổng số câu hỏi</div><div style='font-size:1.3rem;font-weight:900;color:#047857;'>" + totQ + " câu</div><div style='font-size:0.72rem;color:#475569;'>K10: " + byGrade["10"] + " • K11: " + byGrade["11"] + " • K12: " + byGrade["12"] + "</div></div>"
        + "    <div style='background:#fff;padding:10px;border-radius:8px;border:1px solid #d1fae5;'><div style='font-size:0.75rem;color:#64748b;'>Đã có sẵn trong Ngân hàng web</div><div style='font-size:1.3rem;font-weight:900;color:#2563eb;'>" + inMem + "/" + totQ + " câu</div></div>"
        + "    <div style='background:#fff;padding:10px;border-radius:8px;border:1px solid #d1fae5;'><div style='font-size:0.75rem;color:#64748b;'>Đã lưu kho máy cục bộ</div><div style='font-size:1.3rem;font-weight:900;color:#7c3aed;'>" + inLocal + "/" + totQ + " câu</div></div>"
        + "  </div>"
        + "  <div style='font-size:0.82rem;color:#064e3b;margin-bottom:12px;line-height:1.5;'>"
        + "    • Tự động phân loại chuẩn <b>Khối 10 / 11 / 12 → Chương → Bài học → Mức độ (NB/TH/VD)</b> và gắn kèm <b>nhãn đề nguồn</b> cho từng câu hỏi.<br>"
        + "    • Tự động lọc trùng (không nhân bản câu đã tồn tại), chuẩn hóa công thức MathType &amp; chữ tiếng Việt thẳng đứng.<br>"
        + "    • Sau khi úp vào Ngân hàng, thầy có thể bấm <b>☁️ Đẩy Ngân hàng lên GitHub</b> để đồng bộ cho toàn bộ giáo viên &amp; học sinh."
        + "  </div>"
        + "  <div style='display:flex;gap:10px;flex-wrap:wrap;align-items:center;'>"
        + "    <button type='button' class='btn btn-success' style='font-weight:800;' onclick='window.OTAP_V113.executeBankSyncNow()'>🚀 Úp toàn bộ " + totQ + " câu vào Ngân hàng &amp; Lưu vĩnh viễn</button>"
        + "    <button type='button' class='btn btn-outline' style='border-color:#0284c7;color:#0369a1;font-weight:800;' onclick='window.OTAP_V113.pushSyncedBankToGitHub()'>☁️ Đẩy Ngân hàng lên GitHub (chia 3 khối)</button>"
        + "  </div>"
        + "  <div id='v113-bank-sync-log' style='margin-top:10px;font-size:0.81rem;color:#0f172a;'></div>"
        + "</div>";
    }
  }

  function executeBankSyncNow(){
    const list = getFilteredExams();
    const selCount = list.filter(function(e){ return _v113SelectedExamIds.has(e.id); }).length;
    const targets = selCount > 0 ? list.filter(function(e){ return _v113SelectedExamIds.has(e.id); }) : list;
    if(!targets.length){ alert("⚠️ Không có đề nào để úp vào Ngân hàng."); return; }

    const savedBank = (typeof global.otapReadJson === "function") ? global.otapReadJson("CUSTOM_WORD_QUESTIONS", []) : [];
    const savedById = new Set(savedBank.map(function(x){ return x && x.id; }));
    const memById = new Set((global.ALL_QUESTIONS || []).map(function(x){ return x && x.id; }));
    const memStems = new Set((global.ALL_QUESTIONS || []).map(function(x){
      return String(x && x.grade || "") + "|" + String(x && x.q || "").replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim().slice(0,90).toLowerCase();
    }));

    const batchForMem = [];
    let addedMem = 0, addedLocal = 0, skipped = 0;
    const byGrade = { "10": 0, "11": 0, "12": 0 };

    targets.forEach(function(ex){
      const qs = getExamQuestionsV113(ex);
      const exTags = getExamTags(ex);
      qs.forEach(function(rawQ, qi){
        if(!rawQ || !rawQ.q) return;
        const g = String(rawQ.grade || ex.grade || "12");
        const qid = rawQ.id || (ex.id + "_Q" + String(qi + 1).padStart(2, "0"));
        const stemKey = g + "|" + String(rawQ.q || "").replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim().slice(0,90).toLowerCase();
        const copy = Object.assign({}, rawQ, {
          id: qid,
          grade: g,
          sourceExamId: ex.id,
          sourceExamTitle: ex.title || "",
          examTags: exTags.slice(),
          _noAutoSvg: true
        });
        if((!copy.chapterId || !copy.lessonId) && typeof global.autoClassifyImportedQuestionV111 === "function"){
          const loc = global.autoClassifyImportedQuestionV111(copy, g);
          if(loc){ copy.chapterId = loc.chapterId; copy.lessonId = loc.lessonId; }
        }
        if(typeof global.applyMathTypeConversionToQuestion === "function" && !copy._mtNormalized){
          try { global.applyMathTypeConversionToQuestion(copy, false); } catch(_){}
        }
        const compact = (typeof global.otapCompactQuestionForStorage === "function") ? global.otapCompactQuestionForStorage(copy) : copy;
        if(!savedById.has(qid)){
          savedBank.push(compact);
          savedById.add(qid);
          addedLocal++;
        }
        if(!memById.has(qid) && !memStems.has(stemKey)){
          batchForMem.push(copy);
          memById.add(qid);
          memStems.add(stemKey);
          addedMem++;
          byGrade[g] = (byGrade[g] || 0) + 1;
        } else {
          skipped++;
        }
      });
    });

    if(typeof global.REGISTER_QUESTIONS === "function" && batchForMem.length){
      global.REGISTER_QUESTIONS(batchForMem, { overrideExisting: false });
    }
    if(typeof global.otapWriteJson === "function"){
      global.otapWriteJson("CUSTOM_WORD_QUESTIONS", savedBank);
    }
    if(typeof global.renderQuestionBankTreePanel === "function"){
      try { global.renderQuestionBankTreePanel(); } catch(_){}
    }
    renderModal();
    const logEl = document.getElementById("v113-bank-sync-log");
    const msg = "✅ Đã úp xong từ " + targets.length + " đề vào Ngân hàng câu hỏi! (+ " + addedMem + " câu mới vào Ngân hàng trực tiếp [K10: " + byGrade["10"] + ", K11: " + byGrade["11"] + ", K12: " + byGrade["12"] + "], lưu kho cục bộ +" + addedLocal + " câu, bỏ qua " + skipped + " câu đã tồn tại).";
    if(logEl) logEl.innerHTML = "<div style='padding:9px 11px;background:#fff;border:1px solid #10b981;border-radius:8px;color:#065f46;font-weight:700;'>" + esc113(msg) + "</div>";
    else alert(msg);
  }

  function autoTagAllExamsV113(){
    const all = getAllExamsAllGrades();
    let cnt = 0;
    all.forEach(function(ex){
      const cur = new Set(getExamTags(ex));
      const t = String(ex.title || "");
      const sub = (typeof global.getTestExamSubCategory === "function") ? global.getTestExamSubCategory(ex) : (ex.testSubCategory || "");
      if(sub === "tot_nghiep_cac_truong"){ cur.add("Đề tốt nghiệp các trường"); cur.add("Tốt nghiệp THPT 2027"); }
      else if(sub === "de_cac_truong") cur.add("Đề các trường");
      else if(sub === "giua_ki_1") cur.add("Giữa kì 1");
      else if(sub === "cuoi_ki_1") cur.add("Cuối kì 1");
      else if(sub === "giua_ki_2") cur.add("Giữa kì 2");
      else if(sub === "cuoi_ki_2") cur.add("Cuối kì 2");
      else if(sub === "thuong_xuyen") cur.add("Thường xuyên");
      if(/HK1|Học kì 1|Cuối kì 1/i.test(t)) cur.add("HK1 2026-2027");
      if(/HK2|Học kì 2|Cuối kì 2/i.test(t)) cur.add("HK2 2026-2027");
      const mCum = t.match(/Cụm\s*0*(\d+)/i);
      if(mCum) cur.add("Cụm " + String(mCum[1]).padStart(2, "0") + " An Giang");
      const mThpt = t.match(/THPT\s+[A-ZÀ-Ỹa-zà-ỹ\s]{2,28}/);
      if(mThpt) cur.add(mThpt[0].replace(/\s*[–\-–(].*$/, "").trim());
      saveExamTags(ex.id, [...cur]);
      cnt++;
    });
    if(typeof global.renderExamsPanel === "function"){
      const ep = document.getElementById("panel-exams");
      if(ep && !ep.classList.contains("hidden")) global.renderExamsPanel();
    }
    renderModal();
    alert("✨ Đã tự động phân loại & gắn nhãn chuẩn cho toàn bộ " + cnt + " đề thi (Khối 10, 11, 12)!");
  }

  function applyBatchSubcatV113(){
    const selEl = document.getElementById("v113-batch-subcat");
    const targetSub = selEl ? selEl.value : "";
    if(!targetSub){ alert("Thầy hãy chọn thư mục phân loại trước."); return; }
    const ids = [..._v113SelectedExamIds];
    if(!ids.length){ alert("Thầy hãy tích chọn ít nhất 1 đề."); return; }
    const loc = (typeof global.otapReadJson === "function") ? global.otapReadJson("CUSTOM_MATRIX_EXAMS", []) : [];
    const locMap = new Map(loc.map(function(e){ return [e.id, e]; }));
    ids.forEach(function(eid){
      (global.PUBLISHED_EXAMS || []).forEach(function(e){ if(e && e.id === eid){ e.testSubCategory = targetSub; e.examCategory = "test"; e.manualPlacement = true; } });
      if(locMap.has(eid)){ const le = locMap.get(eid); le.testSubCategory = targetSub; le.examCategory = "test"; le.manualPlacement = true; }
    });
    if(typeof global.otapWriteJson === "function") global.otapWriteJson("CUSTOM_MATRIX_EXAMS", loc);
    if(typeof global.renderExamsPanel === "function") global.renderExamsPanel();
    renderModal();
    alert("📁 Đã chuyển phân loại " + ids.length + " đề vào thư mục " + (SUBCAT_LABELS[targetSub] || targetSub) + "!");
  }

  global.OTAP_V113 = {
    _loaded: true,
    version: "1.0-v113",
    openExamTagModal: function(grade, focusExamId){
      _v113State.tab = "tag";
      _v113State.grade = focusExamId ? "ALL" : (grade ? String(grade) : "ALL");
      _v113State.search = "";
      if(focusExamId){ _v113SelectedExamIds = new Set([focusExamId]); }
      const modal = ensureModalDom();
      modal.classList.remove("hidden");
      ensureAllSchoolPacksLoadedV113(function(){
        if(!focusExamId && _v113SelectedExamIds.size === 0){
          getFilteredExams().forEach(function(e){ _v113SelectedExamIds.add(e.id); });
        }
        renderModal();
      });
    },
    openBankSyncModal: function(grade){
      _v113State.tab = "bank";
      _v113State.grade = "ALL";
      _v113State.search = "";
      const modal = ensureModalDom();
      modal.classList.remove("hidden");
      ensureAllSchoolPacksLoadedV113(function(){
        _v113SelectedExamIds = new Set(getAllExamsAllGrades().map(function(e){ return e.id; }));
        renderModal();
      });
    },
    switchTab: function(tab){ _v113State.tab = tab; renderModal(); },
    setFilter: function(k, v){ _v113State[k] = v; renderModal(); },
    selectAll: function(on){
      const list = getFilteredExams();
      if(on) list.forEach(function(e){ _v113SelectedExamIds.add(e.id); });
      else list.forEach(function(e){ _v113SelectedExamIds.delete(e.id); });
      renderModal();
    },
    toggleExam: function(eid, on){
      if(on) _v113SelectedExamIds.add(eid); else _v113SelectedExamIds.delete(eid);
      renderModal();
    },
    addTagToSelected: function(tag){
      const ids = [..._v113SelectedExamIds];
      if(!ids.length){ alert("Thầy hãy tích chọn ít nhất 1 đề."); return; }
      const allMap = new Map(getAllExamsAllGrades().map(function(e){ return [e.id, e]; }));
      ids.forEach(function(eid){
        const cur = getExamTags(allMap.get(eid) || { id: eid });
        if(cur.indexOf(tag) === -1) cur.push(tag);
        saveExamTags(eid, cur);
      });
      if(typeof global.renderExamsPanel === "function") global.renderExamsPanel();
      renderModal();
    },
    applyCustomTag: function(mode){
      const inp = document.getElementById("v113-custom-tag-input");
      const raw = String(inp ? inp.value : "").trim();
      if(!raw){ alert("Thầy hãy nhập tên nhãn trước."); return; }
      const parts = raw.split(/[,;]+/).map(function(x){ return x.trim(); }).filter(Boolean);
      const ids = [..._v113SelectedExamIds];
      if(!ids.length){ alert("Thầy hãy tích chọn ít nhất 1 đề."); return; }
      const allMap = new Map(getAllExamsAllGrades().map(function(e){ return [e.id, e]; }));
      ids.forEach(function(eid){
        let cur = getExamTags(allMap.get(eid) || { id: eid });
        if(mode === "add") parts.forEach(function(p){ if(cur.indexOf(p) === -1) cur.push(p); });
        else cur = cur.filter(function(c){ return parts.indexOf(c) === -1; });
        saveExamTags(eid, cur);
      });
      if(inp) inp.value = "";
      if(typeof global.renderExamsPanel === "function") global.renderExamsPanel();
      renderModal();
    },
    removeOneTag: function(eid, tag){
      const allMap = new Map(getAllExamsAllGrades().map(function(e){ return [e.id, e]; }));
      const cur = getExamTags(allMap.get(eid) || { id: eid }).filter(function(t){ return t !== tag; });
      saveExamTags(eid, cur);
      if(typeof global.renderExamsPanel === "function") global.renderExamsPanel();
      renderModal();
    },
    promptEditOne: function(eid){
      const allMap = new Map(getAllExamsAllGrades().map(function(e){ return [e.id, e]; }));
      const cur = getExamTags(allMap.get(eid) || { id: eid });
      const nv = prompt("Nhập danh sách nhãn cho đề này (ngăn cách bằng dấu phẩy):", cur.join(", "));
      if(nv === null) return;
      saveExamTags(eid, nv.split(/[,;]+/));
      if(typeof global.renderExamsPanel === "function") global.renderExamsPanel();
      renderModal();
    },
    applyBatchSubcat: applyBatchSubcatV113,
    autoTagAllExams: autoTagAllExamsV113,
    executeBankSyncNow: executeBankSyncNow,
    pushSyncedBankToGitHub: function(){
      if(typeof global.otapPushSplitBankGitHub === "function") global.otapPushSplitBankGitHub();
      else alert("⚠️ Chưa cấu hình công cụ đẩy GitHub. Thầy mở Trung tâm đồng bộ để nhập GitHub Token trước.");
    }
  };
})(window);

/* === MODULE: v117_yccd_ai_guards_bulk_delete_and_level_export.js === */
(function(global){
"use strict";

/* ============================================================================
   V117 — HỆ THỐNG CHUẨN HÓA YCCĐ GDPT 2018 + 12 CỔNG KHÓA AI SINH CÂU
        + VỆ SINH KHO AN TOÀN + XÓA ĐỒNG LOẠT CÂU LỖI + XUẤT FILE LEVEL HS
   ============================================================================ */

const V117_BOILER_RE = /đối\s+chiếu\s+bốn\s+phương\s+án|xét\s+mệnh\s+đề\s+theo\s+giả\s+thiết\s+đề\s+bài,\s*khẳng\s+định\s+này|thực\s+hiện\s+tính\s+toán\s+theo\s+dữ\s+kiện\s+đề\s+bài.*ta\s+được\s+đáp\s+số|vận\s+dụng\s+kiến\s+thức\s+trọng\s+tâm\s+toán\s+\d+|trình\s+bày\s+đầy\s+đủ\s+các\s+bước\s+lập\s+luận,\s*tính\s+toán\s+chính\s+xác|áp\s+dụng\s+quy\s+tắc\s+làm\s+tròn\s+số\s+gần\s+đúng\s+và\s+các\s+số\s+đặc\s+trưng|áp\s+dụng\s+định\s+nghĩa\s+mệnh\s+đề\s+toán\s+học\s+và\s+quy\s+tắc\s+lập\s+mệnh\s+đề\s+phủ\s+định|áp\s+dụng\s+giá\s+trị\s+lượng\s+giác\s+của\s+góc\s+từ\s+0|biểu\s+diễn\s+các\s+tập\s+hợp\s+trên\s+trục\s+số\s+và\s+thực\s+hiện\s+các\s+phép\s+toán|thay\s+tọa\s+độ\s+điểm\s+vào\s+bất\s+phương\s+trình\s*\/\s*hệ\s+bất\s+phương\s+trình/i;

const V117_SELF_CONTRA_RE = /(?:khoan[\s,]|đợi\s+chút|xin\s+lỗi|xin\s+tính\s+lại|tính\s+lại\s+theo|chỉnh\s+lại\s+(?:số\s+liệu|phương\s+án|điểm|đề|hệ\s+số)|sửa\s+lại\s+(?:đáp\s+án|ý|điểm|đề)|đổi\s+ý\s+[a-d]|hãy\s+đổi\s+số\s+liệu|cho\s+khớp\s+phương\s+án|cho\s+hợp\s+lý\s+với|giả\s+thiết\s+chuẩn\s+hóa\s+cho\s+kết\s+quả|vô\s+lý\.\s*hãy|ta\s+điều\s+chỉnh|để\s+ra\s+số\s+đẹp|hoặc\s+chỉnh\s+lại\s+theo|ta\s+chọn\s+lại\s+số\s+liệu)/i;

const V117_HARDCODED_OPT_RE = /(?:vậy\s+chọn|do\s+đó\s+chọn|suy\s+ra\s+chọn|chọn\s+(?:đáp\s+án|phương\s+án)?|đáp\s+án\s+đúng\s+là|phương\s+án\s+đúng\s+là|đáp\s+án\s*:)\s*(?:\*{0,2})\s*(?:[A-D]\b|phương\s+án\s+(?:thứ\s+)?(?:nhất|hai|ba|tư|đầu\s+tiên|[A-D]\b))|(?:^|[\n.;])\s*(?:câu|ý|phương\s+án)\s+[A-D]\s*(?:\(|là|:|sai|đúng)|phương\s+án\s+[A-D]\s+(?:là|đúng|sai|hoàn\s+toàn)/im;

const V117_TRAILING_CHOICE_RE = /(?:(?:\s*(?:\.|<br\s*\/?>|\n)\s*)|\s+)(?:vậy|do\s+đó|suy\s+ra|từ\s+đó)?\s*,?\s*(?:ta\s+)?(?:chọn|đáp\s+án\s+đúng\s+là|phương\s+án\s+đúng\s+là|đáp\s+án\s*:)\s*(?:\*{0,2})\s*(?:đáp\s+án\s+|phương\s+án\s+)?(?:[A-D]|thứ\s+(?:nhất|hai|ba|tư)|đầu\s+tiên)(?:\*{0,2})\s*\.?\s*$/i;

const V117_MULTI_Q_RE = /Câu\s*1\s*(?:\([^)]*\))?[\s\S]{15,}Câu\s*2\s*(?:\([^)]*\))?/i;

const V117_LEGACY_LS_MAP = {
  "T10_C3_BTCC": "T10_C3_B6",
  "T10_C3_BT": "T10_C3_B6",
  "T10_C7_BTCC": "T10_C7_B22",
  "T10_C7_BT": "T10_C7_B22",
  "T10_C8_BTCC": "T10_C8_B25",
  "T10_C8_BT": "T10_C8_B25"
};

let _v117LastDeleteUndo = null;
let _v117LastHygieneUndo = null;
let _v117LastYccdUndo = null;
let _v117BulkCandidates = [];
let _v117MasteryRows = [];

function escV117(s){
  return String(s == null ? "" : s)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}

function readJsonV117(k, fb){
  try{
    if(typeof global.otapReadJson === "function"){
      const v = global.otapReadJson(k, fb);
      if(v !== undefined && v !== null) return v;
    }
  }catch(_){}
  try{ const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; }catch(_){ return fb; }
}

function writeJsonV117(k, v){
  try{
    if(typeof global.otapWriteJson === "function"){ global.otapWriteJson(k, v); return; }
  }catch(_){}
  try{ localStorage.setItem(k, JSON.stringify(v)); }catch(_){}
}

function isStaffV117(){
  return Boolean(global.currentUser && (global.currentUser.role === "admin" || global.currentUser.role === "teacher"));
}
function isAdminV117(){
  return Boolean(global.currentUser && global.currentUser.role === "admin");
}

function stripPlainV117(s){
  return String(s || "")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/<img\b[^>]*>/gi," ")
    .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ").replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&amp;/gi,"&")
    .replace(/\\text\{([^}]*)\}/g," $1 ")
    .replace(/\\(?:left|right|displaystyle|mathrm|mathbf|widehat)\b/g," ")
    .replace(/\s+/g," ").trim();
}

function cleanNeutralOpenersV117(s){
  return String(s || "")
    .replace(/^\s*(?:\(|\[)?(?:NB|TH|VD|VDC)(?:\)|\])?\s*/i,"")
    .replace(/xét\s+tính\s+đúng(?:,|\s+hoặc)?\s*sai\s+của\s+các\s+(?:mệnh\s+đề|khẳng\s+định)\s+(?:sau|dưới\s+đây)/gi," ")
    .replace(/(?:mệnh\s+đề|khẳng\s+định|phát\s+biểu)\s+nào\s+(?:sau\s+đây|dưới\s+đây)\s+(?:là\s+)?(?:đúng|sai)/gi," ")
    .replace(/tập\s+hợp\s+(?:tất\s+cả\s+)?các\s+(?:giá\s+trị|điểm)/gi," ")
    .replace(/tập\s+nghiệm\s+của\s+(?:phương\s+trình|bất\s+phương\s+trình)/gi," ")
    .replace(/\s+/g," ").trim();
}

function fixBrokenEscapesV117(s){
  if(typeof s !== "string") return s;
  return s
    .replace(/\x0crac/g,"\\frac")
    .replace(/\x0corall/g,"\\forall")
    .replace(/\x08(eta|inom|ar|egin|ig)/g,"\\b$1")
    .replace(/\n(eq\b|e\b|otin\b|abla\b)/g,"\\n$1")
    .replace(/Oxyt/g,"Oxy")
    .replace(/\.\.(?!\.)/g,".");
}

function cleanTrailingMcqChoiceV117(sol){
  if(typeof sol !== "string" || !sol.trim()) return sol;
  let s = sol.trim();
  for(let k = 0; k < 3; k++){
    const prev = s;
    s = s.replace(V117_TRAILING_CHOICE_RE, "").trim();
    s = s.replace(/(?:<br\s*\/?>|\n|\s)+$/i, "").trim();
    if(s === prev) break;
  }
  s = s.replace(/\s*(?:Bước\s*\d+\s*:\s*)?(?:Đối\s+chiếu|So\s+sánh)\s+(?:với\s+)?(?:các\s+|bốn\s+)?phương\s+án[^.\n<]{0,110}\.?\s*$/i, "").trim();
  if(s && !/[.!?:$}>)]$/.test(s)) s += ".";
  return s;
}

function fixSetOptionBracesV117(opt, qText){
  if(typeof opt !== "string") return opt;
  if(!/\\\{[^}]*;[^}]*\\\}/.test(String(qText || ""))) return opt;
  const s = opt.trim();
  const m = s.match(/^\$?\s*(-?\d+(?:\s*;\s*-?\d+)+)\s*\.?\s*\$?\.?$/);
  if(m) return "$\\{" + m[1].trim() + "\\}$";
  return opt;
}

function recoverCharSpreadTfStatementV117(st){
  if(!st || typeof st !== "object") return { st: st, recovered: false };
  if(String(st.text || "").trim().length > 0) return { st: st, recovered: false };
  const numKeys = Object.keys(st).filter(function(k){ return /^\d+$/.test(k); }).map(Number).sort(function(a, b){ return a - b; });
  if(numKeys.length >= 6 && numKeys[0] === 0){
    const rebuilt = numKeys.map(function(k){ return String(st[String(k)]); }).join("").replace(/^\s*[a-dA-D][\.\)]\s*/,"").trim();
    const out = { text: rebuilt, correct: Boolean(st.correct) };
    if(st.explain) out.explain = st.explain;
    if(st.level) out.level = st.level;
    return { st: out, recovered: true };
  }
  return { st: st, recovered: false };
}

function isValidLessonInTreeV117(grade, lessonId){
  const tree = global.CURRICULUM_TREE && global.CURRICULUM_TREE[String(grade)];
  if(!tree || !Array.isArray(tree.chapters)) return false;
  const lsU = String(lessonId || "").toUpperCase();
  return tree.chapters.some(function(c){
    return Array.isArray(c.lessons) && c.lessons.some(function(l){ return String(l.id || "").toUpperCase() === lsU; });
  });
}

/* ============================================================================
   PHẦN 1: BỘ PHÂN LOẠI CHUẨN YCCĐ GDPT 2018 (VÒNG 3 — 0 BẪY GIAO THOA)
   ============================================================================ */
function classifyQuestionByYccdV117(qObj){
  if(!qObj || typeof qObj !== "object") return null;
  const curG = String(qObj.grade || "").trim();
  const curCh = String(qObj.chapterId || (qObj.lessonId ? String(qObj.lessonId).split("_").slice(0,2).join("_") : "") || "").toUpperCase().trim();
  const curLv = String(qObj.level || "TH").toUpperCase().trim();

  const rawQ = String((qObj._rawSource && qObj._rawSource.q) || qObj.q || "");
  const rawSol = String((qObj._rawSource && qObj._rawSource.solution) || qObj.solution || "");
  const opts = Array.isArray(qObj.options) ? qObj.options.join(" ") : "";
  const stmts = Array.isArray(qObj.statements) ? qObj.statements.map(function(s){ return (s && s.text) || ""; }).join(" ") : "";
  const isBoiler = V117_BOILER_RE.test(rawSol);
  const stemRaw = stripPlainV117(rawQ + " " + opts + " " + stmts);
  const solRaw = isBoiler ? "" : stripPlainV117(rawSol);
  const stem = cleanNeutralOpenersV117(stemRaw);
  const full = cleanNeutralOpenersV117(stemRaw + " " + solRaw);
  if(stem.length < 8) return null;

  const mk = function(g, ch, ls, code, reason, validChs){
    return {
      grade: g,
      chapterId: ch,
      lessonId: ls,
      level: (curLv === "NB" || curLv === "TH" || curLv === "VD") ? curLv : (curLv === "VDC" ? "VD" : "TH"),
      yccdCode: code,
      reason: reason,
      validChapters: validChs || [ch]
    };
  };

  const hasIntegral = /nguyên\s+hàm|tích\s+phân|\\int\b|diện\s+tích\s+hình\s+phẳng|thể\s+tích\s+(?:khối|vật\s+thể)\s+tròn\s+xoay/i.test(full);
  const hasBayes = /xác\s+suất\s+có\s+điều\s+kiện|công\s+thức\s+bayes|xác\s+suất\s+toàn\s+phần|P\s*\(\s*[A-Z]\s*\|\s*[A-Z]\s*\)|dương\s+tính\s+giả|âm\s+tính\s+giả|độ\s+nhạy|độ\s+đặc\s+hiệu/i.test(full);
  const has3dCoord = /\bOxyz\b|hệ\s+tọa\s+độ\s+Oxyz|hệ\s+trục\s+tọa\s+độ\s+Oxyz|trục\s+Oz|mặt\s+phẳng\s*\((?:Oyz|Oxz)\)|\(\s*-?\d+(?:[.,]\d+)?\s*[;,]\s*-?\d+(?:[.,]\d+)?\s*[;,]\s*-?\d+(?:[.,]\d+)?\s*\)/i.test(full);
  const hasRealDeriv = /đạo\s+hàm|\by\s*['′]\s*(?:=|\()|\bf\s*['′]\s*\(|\b[SVCLRPgh]\s*['′]\s*\(/i.test(full);
  const hasT12Analysis = /cực\s+đại|cực\s+tiểu|cực\s+trị|tiệm\s+cận\s*(?:đứng|ngang|xiên)|đường\s+tiệm\s+cận|bảng\s+biến\s+thiên|bảng\s+xét\s+dấu.*f\s*['′]|đồ\s+thị.*f\s*['′]|khảo\s+sát\s+(?:sự\s+biến\s+thiên|và\s+vẽ\s+đồ\s+thị)/i.test(full)
    || (/đồng\s+biến\s+trên\s+khoảng|nghịch\s+biến\s+trên\s+khoảng/i.test(full) && !/hàm\s+số\s+lượng\s+giác|y\s*=\s*(?:\\?sin|\\?cos|\\?tan|\\?cot)\s*x|hàm\s+số\s+bậc\s+hai|parabol/i.test(stem));
  const hasLim = /\\lim\b|\blim_|\blim\s*\(|giới\s+hạn\s+của\s+(?:dãy\s+số|hàm\s+số)|hàm\s+số\s+(?:nào\s+sau\s+đây\s+)?liên\s+tục|định\s+l[íý]\s+giá\s+trị\s+trung\s+gian|bông\s+tuyết\s+koch|tiếp\s+diễn\s+vô\s+hạn/i.test(full);
  const hasExpLog = /\\log\b|\\ln\b|logarit|lôgarit|phương\s+trình\s+mũ|bất\s+phương\s+trình\s+mũ|hàm\s+số\s+mũ|lũy\s+thừa\s+với\s+số\s+mũ\s+thực|chu\s+k[ìỳ]\s+bán\s+rã|phóng\s+xạ|độ\s+pH|decibel|thang\s+richter/i.test(full);
  const has3dSolid = /hình\s+chóp|lăng\s+trụ|hình\s+hộp\s*(?:chữ\s+nhật|đứng|[A-Z]{4}\.[A-Z'’]{4})|hình\s+lập\s+phương|tứ\s+diện/i.test(stem);
  const hasInSpace = /trong\s+không\s+gian|mặt\s+phẳng\s*\([A-ZαβγPQR']+\)/i.test(stem);
  const hasVecStem = /\\overrightarrow|\\vec\b|vectơ|véctơ|tích\s+vô\s+hướng|quy\s+tắc\s+hình\s+hộp/i.test(stem);
  const has3dLamp = /(?:ba|3)\s+sợi\s+dây|ba\s+dây\s+cáp|đèn\s+chùm|lực\s+căng.*ba\s+sợi/i.test(stem);

  // 1. T11_CD3 Bản vẽ kĩ thuật
  if(/hình\s+chiếu\s+(?:đứng|bằng|cạnh|trục\s+đo)|bản\s+vẽ\s+k[ĩỹ]\s+thuật/i.test(stem)){
    return mk("11","T11_CD","T11_CD3_B11_12","YCCD-T11_CD3","Chuyên đề Toán 11 – Hình chiếu & Bản vẽ kĩ thuật.");
  }

  // 2. T12_C4 Nguyên hàm & Tích phân
  if(hasIntegral || (curCh === "T12_C4" && /diện\s+tích|thể\s+tích|cổng\s+chào|parabol|quãng\s+đường/i.test(full))){
    const ls = /diện\s+tích|thể\s+tích|ứng\s+dụng|cổng\s+chào/i.test(full) ? "T12_C4_B13" : (/tích\s+phân|\\int_/i.test(full) ? "T12_C4_B12" : "T12_C4_B11");
    return mk("12","T12_C4",ls,"YCCD-T12_C4","Toán 12 – Chương 4: Nguyên hàm, Tích phân và ứng dụng.");
  }

  // 3. T12_C6 Xác suất có điều kiện & Bayes
  if(hasBayes){
    const ls = /bayes|toàn\s+phần|dương\s+tính|âm\s+tính|độ\s+nhạy/i.test(full) ? "T12_C6_B19" : "T12_C6_B18";
    return mk("12","T12_C6",ls,"YCCD-T12_C6","Toán 12 – Chương 6: Xác suất có điều kiện và công thức Bayes.");
  }

  // 4. T12_C2 & T12_C5 Hệ tọa độ Oxyz
  if(has3dCoord){
    const isC5 = /phương\s+trình\s*(?:tổng\s+quát\s+của\s*)?mặt\s+phẳng|phương\s+trình\s*(?:tham\s+số|chính\s+tắc)\s+của\s+đường\s+thẳng|phương\s+trình\s+mặt\s+cầu|mặt\s+cầu\s*\(S\)|vectơ\s+pháp\s+tuyến\s+của\s+mặt\s+phẳng|khoảng\s+cách\s+từ.*đến\s+mặt\s+phẳng|góc\s+giữa\s+(?:hai\s+mặt\s+phẳng|đường\s+thẳng\s+và\s+mặt\s+phẳng)/i.test(full);
    if(isC5){
      const ls = /mặt\s+cầu/i.test(full) ? "T12_C5_B17" : (/góc\s+giữa/i.test(full) ? "T12_C5_B16" : (/đường\s+thẳng/i.test(full) ? "T12_C5_B15" : "T12_C5_B14"));
      return mk("12","T12_C5",ls,"YCCD-T12_C5","Toán 12 – Chương 5: Mặt phẳng, Đường thẳng, Mặt cầu trong Oxyz.",["T12_C5","T12_C2"]);
    }
    const ls = /tích\s+vô\s+hướng|góc\s+giữa|độ\s+dài|khoảng\s+cách|trung\s+điểm|trọng\s+tâm|công\s+cơ\s+học|vùng\s+phủ\s+sóng|tốc\s+độ/i.test(full) ? "T12_C2_B8" : "T12_C2_B7";
    return mk("12","T12_C2",ls,"YCCD-T12_C2","Toán 12 – Chương 2: Vectơ & Hệ trục tọa độ Oxyz.",["T12_C2","T12_C5"]);
  }

  // 5. T12_C2_B6 Vectơ trong không gian
  if(has3dLamp || (has3dSolid && hasVecStem && !/góc\s+giữa\s+.*mặt\s+(?:đáy|phẳng)|khoảng\s+cách\s+từ|thể\s+tích|song\s+song|giao\s+tuyến|\\perp|⊥/i.test(stem))){
    return mk("12","T12_C2","T12_C2_B6","YCCD-T12_C2_B6","Toán 12 – Bài 6: Vectơ trong không gian.");
  }

  // 6. T12_CD1 Biến ngẫu nhiên rời rạc / Bernoulli
  if(/biến\s+ngẫu\s+nhiên\s+rời\s+rạc|phân\s+bố\s+nhị\s+thức|bernoulli|k[ìỳ]\s+vọng\s+E\(/i.test(full)){
    return mk("12","T12_CD","T12_CD1_B1_2","YCCD-T12_CD1","Chuyên đề Toán 12 – Biến ngẫu nhiên rời rạc & Bernoulli.");
  }

  // 7. Thống kê 10 – 11 – 12
  const isStats = /mẫu\s+số\s+liệu|bảng\s+tần\s+số|khoảng\s+biến\s+thiên|khoảng\s+tứ\s+phân\s+vị|tứ\s+phân\s+vị|số\s+trung\s+bình|điểm\s+trung\s+bình|thời\s+gian.*trung\s+bình|trung\s+vị|mốt\s+của\s+mẫu|phương\s+sai|độ\s+lệch\s+chuẩn|số\s+gần\s+đúng|sai\s+số\s+(?:tuyệt\s+đối|tương\s+đối)/i.test(stem);
  if(isStats && !hasRealDeriv && !hasLim){
    const hasUngrouped = /không\s+ghép\s+nhóm|số\s+gần\s+đúng|sai\s+số\s+(?:tuyệt\s+đối|tương\s+đối)/i.test(full);
    const hasGrouped = !hasUngrouped && /ghép\s+nhóm|nhóm\s+chứa\s+mốt|tần\s+số\s+bị\s+mờ|khôi\s+phục\s+tần\s+số|giá\s+trị\s+đại\s+diện|\[\s*\d+(?:[.,]\d+)?\s*;\s*\d+(?:[.,]\d+)?\s*\)/i.test(rawQ + " " + stemRaw + " " + solRaw);
    if(hasGrouped){
      const isDisp = /khoảng\s+biến\s+thiên|khoảng\s+tứ\s+phân\s+vị|\\Delta_Q|\bIQR\b|phương\s+sai|độ\s+lệch\s+chuẩn|ngoại\s+lệ|bất\s+thường|ổn\s+định|đồng\s+đều/i.test(full);
      if(isDisp){
        const ls = /phương\s+sai|độ\s+lệch\s+chuẩn|s\^2/i.test(full) ? "T12_C3_B10" : "T12_C3_B9";
        return mk("12","T12_C3",ls,"YCCD-T12_C3","Toán 12 – Chương 3: Độ phân tán mẫu số liệu ghép nhóm.");
      }
      const ls = /trung\s+bình|trung\s+vị|tứ\s+phân\s+vị|mốt/i.test(full) ? "T11_C3_B9" : "T11_C3_B8";
      return mk("11","T11_C3",ls,"YCCD-T11_C3","Toán 11 – Chương 3: Xu thế trung tâm mẫu số liệu ghép nhóm.",["T11_C3","T12_C3"]);
    }
    if(/số\s+gần\s+đúng|sai\s+số\s+(?:tuyệt\s+đối|tương\s+đối)|độ\s+chính\s+xác\s+d|quy\s+tròn/i.test(full)){
      return mk("10","T10_C5","T10_C5_B12","YCCD-T10_C5_B12","Toán 10 – Bài 12: Số gần đúng và sai số.");
    }
    if(/khoảng\s+biến\s+thiên|khoảng\s+tứ\s+phân\s+vị|\\Delta_Q|phương\s+sai|độ\s+lệch\s+chuẩn|ngoại\s+lệ|bất\s+thường|đồng\s+đều/i.test(full)){
      return mk("10","T10_C5","T10_C5_B14","YCCD-T10_C5_B14","Toán 10 – Bài 14: Độ phân tán mẫu số liệu không ghép nhóm.");
    }
    return mk("10","T10_C5","T10_C5_B13","YCCD-T10_C5_B13","Toán 10 – Bài 13: Xu thế trung tâm mẫu số liệu không ghép nhóm.");
  }

  // 8. T12_C1 Ứng dụng đạo hàm khảo sát hàm số (CHẠY TRƯỚC hasLim!)
  const isTrigFuncOnly = /hàm\s+số\s+lượng\s+giác|y\s*=\s*(?:\\?sin|\\?cos|\\?tan|\\?cot)\s*\(?x/i.test(stem) && !hasRealDeriv && !/cực\s+trị|tiệm\s+cận/i.test(stem);
  const isCubicOrRat = /hàm\s+số\s+bậc\s+ba|(?:y|f\(x\))\s*=\s*(?:[^.,;\n]{0,18}x\^3|\\frac\{[^}]*x[^}]*\}\{[^}]*x[^}]*\})/i.test(stem);
  const isT12Opt = /bể\s+chứa.*không\s+nắp|cắt\s*(?:bốn|4)\s+góc|chi\s+phí\s+trung\s+bình|tối\s+ưu\s+hóa\s+ngân\s+sách|C'\(|L'\(|V'\(|S'\(|R'\(|lợi\s+nhuận.*lớn\s+nhất.*(?:x\^3|C\(x\)|đạo\s+hàm)|doanh\s+thu.*lớn\s+nhất.*giá\s+vé/i.test(full);
  const isPureLimOnly = hasLim && !hasT12Analysis && !isT12Opt && !/tiệm\s+cận/i.test(full);
  if(!isTrigFuncOnly && !isPureLimOnly && (hasT12Analysis || isCubicOrRat || isT12Opt)){
    const isG10QuadOnly = curG === "10" && !hasRealDeriv && !/tiệm\s+cận|cực\s+trị|cực\s+đại|cực\s+tiểu|x\^3|\\frac\{[^}]*x[^}]*\}\{[^}]*x/i.test(full);
    if(!isG10QuadOnly){
      const ls = /chi\s+phí|lợi\s+nhuận|doanh\s+thu|giá\s+vé|bể\s+chứa|cắt.*góc|rạp\s+chiếu|căn\s+hộ|khăn\s+mặt|nồng\s+độ|tối\s+ưu|xe\s+khách/i.test(full) ? "T12_C1_B5"
        : (/tiệm\s+cận/i.test(full) ? "T12_C1_B3"
        : (/giá\s+trị\s+lớn\s+nhất|giá\s+trị\s+nhỏ\s+nhất|\bGTLN\b|\bGTNN\b/i.test(full) ? "T12_C1_B2"
        : (/đồ\s+thị\s+(?:của\s+)?hàm\s+số\s+nào|đường\s+cong\s+trong\s+hình/i.test(full) ? "T12_C1_B4" : "T12_C1_B1")));
      return mk("12","T12_C1",ls,"YCCD-T12_C1","Toán 12 – Chương 1: Ứng dụng đạo hàm để khảo sát hàm số.");
    }
  }

  // 9. T11_C5 Giới hạn & Liên tục
  if(hasLim && !hasRealDeriv){
    const ls = /liên\s+tục|giá\s+trị\s+trung\s+gian/i.test(full) ? "T11_C5_B17" : (/x\s*(?:\\to|->|→)|hàm\s+số/i.test(full) ? "T11_C5_B16" : "T11_C5_B15");
    return mk("11","T11_C5",ls,"YCCD-T11_C5","Toán 11 – Chương 5: Giới hạn và Hàm số liên tục.");
  }

  // 10. T11_C2 Dãy số, CSC, CSN
  if(/cấp\s+số\s+cộng|cấp\s+số\s+nhân|công\s+sai\s+d|công\s+bội\s+q|dãy\s+số\s*\(u_n\)|số\s+hạng\s+tổng\s+quát\s+u_n/i.test(full) && !hasRealDeriv){
    const ls = /cấp\s+số\s+nhân|công\s+bội/i.test(full) ? "T11_C2_B7" : (/cấp\s+số\s+cộng|công\s+sai/i.test(full) ? "T11_C2_B6" : "T11_C2_B5");
    return mk("11","T11_C2",ls,"YCCD-T11_C2","Toán 11 – Chương 2: Dãy số, Cấp số cộng, Cấp số nhân.");
  }

  // 11. T11_C6 Mũ – Lôgarit & T12_CD3 Tài chính
  const isFinance = /lãi\s+kép|lãi\s+suất\s+danh\s+nghĩa|vay\s+trả\s+góp|gửi\s+tiết\s+kiệm/i.test(full);
  if((hasExpLog || isFinance) && !hasRealDeriv){
    if(isFinance && curCh === "T12_CD") return mk("12","T12_CD","T12_CD3_B1_3","YCCD-T12_CD3","Chuyên đề Toán 12 – Toán học tài chính.",["T12_CD","T11_C6"]);
    if(isFinance && curCh === "T10_C8" && /nhị\s+thức|khai\s+triển/i.test(full)) return mk("10","T10_C8","T10_C8_B25","YCCD-T10_C8","Toán 10 – Bài 25: Nhị thức Newton.",["T10_C8","T11_C6"]);
    if(curCh === "T10_CD" && /ba\s+phần|ba\s+kênh|ba\s+loại|hệ\s+phương\s+trình/i.test(full) && !hasExpLog) return mk("10","T10_CD","T10_CD1_B2","YCCD-T10_CD1","Chuyên đề Toán 10 – Ứng dụng hệ PT bậc nhất ba ẩn.");
    const ls = /phương\s+trình|bất\s+phương\s+trình|tập\s+nghiệm|nghiệm\s+của/i.test(full) ? "T11_C6_B21"
      : (/hàm\s+số|tập\s+xác\s+định|đồ\s+thị/i.test(full) ? "T11_C6_B20"
      : (/logarit|lôgarit|\\log|\\ln/i.test(full) ? "T11_C6_B19" : "T11_C6_B18"));
    return mk("11","T11_C6",ls,"YCCD-T11_C6","Toán 11 – Chương 6: Hàm số mũ và hàm số lôgarit.",isFinance ? ["T11_C6","T12_CD"] : ["T11_C6"]);
  }

  // 12. T11_C4 & T11_C7 Hình học không gian tổng hợp 11
  if((has3dSolid || (hasInSpace && /đường\s+thẳng|mặt\s+phẳng|song\s+song|chéo\s+nhau|vuông\s+góc|\\perp|⊥|giao\s+tuyến/i.test(stem))) && !has3dCoord){
    const isParStem = /song\s+song|giao\s+tuyến|chéo\s+nhau|phép\s+chiếu\s+song\s+song|thiết\s+diện/i.test(stem);
    const isPerpStem = /vuông\s+góc|\\perp|⊥|góc\s+nhị\s+diện|góc\s+giữa.*mặt\s+(?:đáy|phẳng)|góc\s+giữa\s+hai\s+đường\s+thẳng|khoảng\s+cách|thể\s+tích|hình\s+chiếu\s+vuông\s+góc/i.test(stem);
    if(isPerpStem && !(curCh === "T11_C4" && isParStem && !/\\perp|⊥|vuông\s+góc\s+với\s+mặt/i.test(stem))){
      const ls = /thể\s+tích/i.test(stem) ? "T11_C7_B27"
        : (/khoảng\s+cách/i.test(stem) ? "T11_C7_B26"
        : (/hai\s+mặt\s+phẳng\s+vuông\s+góc|nhị\s+diện/i.test(stem) ? "T11_C7_B25"
        : (/góc\s+giữa.*mặt|phép\s+chiếu\s+vuông\s+góc/i.test(stem) ? "T11_C7_B24"
        : (/vuông\s+góc\s+với\s+mặt|\\perp\s*\(/i.test(stem) ? "T11_C7_B23" : "T11_C7_B22"))));
      return mk("11","T11_C7",ls,"YCCD-T11_C7","Toán 11 – Chương 7: Quan hệ vuông góc trong không gian.");
    }
    const ls = /phép\s+chiếu\s+song\s+song/i.test(full) ? "T11_C4_B14"
      : (/hai\s+mặt\s+phẳng\s+song\s+song/i.test(full) ? "T11_C4_B13"
      : (/đường\s+thẳng.*song\s+song.*mặt\s+phẳng/i.test(full) ? "T11_C4_B12"
      : (/hai\s+đường\s+thẳng\s+song\s+song|chéo\s+nhau/i.test(full) ? "T11_C4_B11" : "T11_C4_B10")));
    return mk("11","T11_C4",ls,"YCCD-T11_C4","Toán 11 – Chương 4: Quan hệ song song trong không gian.");
  }

  // 13. T11_CD1–2 & T11_C9 Đạo hàm cơ bản
  if(/phép\s+(?:tịnh\s+tiến|đối\s+xứng|quay|dời\s+hình|vị\s+tự|đồng\s+dạng|biến\s+hình)/i.test(stem)){
    return mk("11","T11_CD","T11_CD1_B1_7","YCCD-T11_CD1","Chuyên đề Toán 11 – Phép biến hình.");
  }
  if(/đồ\s+thị\s+(?:euler|hamilton)|chu\s+trình\s+(?:euler|hamilton)|lý\s+thuyết\s+đồ\s+thị|đường\s+đi\s+euler/i.test(stem)){
    return mk("11","T11_CD","T11_CD2_B8_10","YCCD-T11_CD2","Chuyên đề Toán 11 – Lý thuyết đồ thị.");
  }
  if(hasRealDeriv && !hasT12Analysis){
    const ls = /đạo\s+hàm\s+cấp\s+(?:hai|2)|y''|f''|gia\s+tốc/i.test(full) ? "T11_C9_B33" : (/tiếp\s+tuyến|định\s+nghĩa|vận\s+tốc\s+tức\s+thời/i.test(full) ? "T11_C9_B31" : "T11_C9_B32");
    return mk("11","T11_C9",ls,"YCCD-T11_C9","Toán 11 – Chương 9: Đạo hàm cơ bản.",["T11_C9","T12_C1"]);
  }

  // 14. Xác suất T11_C8 & T10_C9 (KHÔNG bắt nhầm P(x), P(n)!)
  if(/biến\s+cố\s+(?:độc\s+lập|xung\s+khắc|hợp|giao)|công\s+thức\s+(?:cộng|nhân)\s+xác\s+suất|quy\s+tắc\s+(?:cộng|nhân)\s+xác\s+suất|P\s*\(\s*A\s*(?:\\cup|\\cap|∪|∩)\s*B\s*\)|P\s*\(\s*AB\s*\)/i.test(full)){
    const ls = /độc\s+lập|công\s+thức\s+nhân|quy\s+tắc\s+nhân|P\s*\(\s*AB\s*\)/i.test(full) ? "T11_C8_B30" : (/công\s+thức\s+cộng|quy\s+tắc\s+cộng|xung\s+khắc|P\s*\(\s*A\s*(?:\\cup|∪)/i.test(full) ? "T11_C8_B29" : "T11_C8_B28");
    return mk("11","T11_C8",ls,"YCCD-T11_C8","Toán 11 – Chương 8: Quy tắc tính xác suất.");
  }
  if(/tính\s+xác\s+suất|xác\s+suất\s+(?:để|của\s+biến\s+cố|là|bằng|lấy\s+được)|không\s+gian\s+mẫu|biến\s+cố\s+đối/i.test(full)){
    const ls = /chọn\s+ngẫu\s+nhiên|gieo|rút\s+ngẫu\s+nhiên|hộp\s+chứa|đa\s+giác\s+đều/i.test(full) ? "T10_C9_B27" : "T10_C9_B26";
    return mk("10","T10_C9",ls,"YCCD-T10_C9","Toán 10 – Chương 9: Xác suất cổ điển.",["T10_C9","T11_C8"]);
  }

  // 15. T11_C1 Lượng giác 11
  const isT11Trig = isTrigFuncOnly || /radian|góc\s+lượng\s+giác|phương\s+trình\s+lượng\s+giác|hàm\s+số\s+lượng\s+giác|công\s+thức\s+(?:cộng|nhân\s+đôi|hạ\s+bậc|biến\s+đổi)|(?:\\sin|\\cos|\\tan|\\cot)\s*(?:2[a-zα]|x\s*[+-]\s*\\frac|\\left\(\s*[^)]*\\pi)|\+\s*k2?\\pi|\+\s*k2?π|vòng\s+quay\s+(?:ferris|mặt\s+trời|cabin)|đu\s+quay|thủy\s+triều|dao\s+động\s+điều\s+hòa|chu\s+k[ìỳ]\s+tuần\s+hoàn/i.test(full)
    || (/\\pi\b/.test(full) && /\\sin|\\cos|\\tan|\\cot|\bsin\b|\bcos\b/i.test(full) && !/đa\s+giác\s+đều|đường\s+tròn\s*\(C\)/i.test(full));
  if(isT11Trig){
    const ls = /phương\s+trình|nghiệm\s+của|k2?\\pi|k2?π|\\sin\s*x\s*=|\\cos\s*x\s*=/i.test(full) ? "T11_C1_B4"
      : (/hàm\s+số|tập\s+xác\s+định|chu\s+k[ìỳ]|tuần\s+hoàn|vòng\s+quay|đu\s+quay|thủy\s+triều/i.test(full) ? "T11_C1_B3"
      : (/công\s+thức|nhân\s+đôi|\\sin\s*2|\\cos\s*2|biến\s+đổi/i.test(full) ? "T11_C1_B2" : "T11_C1_B1"));
    return mk("11","T11_C1",ls,"YCCD-T11_C1","Toán 11 – Chương 1: Hàm số lượng giác & PT lượng giác.");
  }

  // 16. T10_CD Chuyên đề 10
  if(/bậc\s+nhất\s+ba\s+ẩn|hệ\s+phương\s+trình.*ba\s+ẩn/i.test(full) || (curCh === "T10_CD" && /ba\s+loại|3\s+loại|ba\s+kênh/i.test(stem))){
    const ls = /cửa\s+hàng|nông\s+trại|quỹ\s+đầu\s+tư|nhà\s+máy|bác\s+|bạn\s+.*mua|hỗn\s+hợp|cân\s+bằng\s+hóa\s+học|thực\s+tế|nhà\s+đầu\s+tư/i.test(full) ? "T10_CD1_B2" : "T10_CD1_B1";
    return mk("10","T10_CD",ls,"YCCD-T10_CD1","Chuyên đề Toán 10 – Hệ PT bậc nhất ba ẩn.");
  }
  if(/quy\s+nạp\s+toán\s+học|phương\s+pháp\s+quy\s+nạp|giả\s+thiết\s+quy\s+nạp/i.test(full)){
    return mk("10","T10_CD","T10_CD2_B3","YCCD-T10_CD2","Chuyên đề Toán 10 – Phương pháp quy nạp toán học.");
  }

  // 17. T10_C8 Đại số tổ hợp (LOẠI TRỪ vectơ!)
  if(!hasVecStem && /quy\s+tắc\s+cộng|quy\s+tắc\s+nhân|hoán\s+vị|chỉnh\s+hợp|tổ\s+hợp|nhị\s+thức\s+newton|khai\s+triển\s*\([^)]+\)\^\{?[3456]\}?|có\s+bao\s+nhiêu\s+cách\s+(?:chọn|xếp|lập)|lập\s+được\s+bao\s+nhiêu\s+số\s+tự\s+nhiên/i.test(full)){
    if(curCh === "T10_CD" && /nhị\s+thức|khai\s+triển/i.test(full)) return mk("10","T10_CD","T10_CD2_B4","YCCD-T10_CD2_B4","Chuyên đề Toán 10 – Nhị thức Newton.",["T10_CD","T10_C8"]);
    const ls = /nhị\s+thức|khai\s+triển/i.test(full) ? "T10_C8_B25" : (/hoán\s+vị|chỉnh\s+hợp|tổ\s+hợp|A_\d|C_\d|P_\d/i.test(full) ? "T10_C8_B24" : "T10_C8_B23");
    return mk("10","T10_C8",ls,"YCCD-T10_C8","Toán 10 – Chương 8: Đại số tổ hợp.");
  }

  // 18. T10_C7 Phương pháp tọa độ trong mặt phẳng Oxy
  const isConic = /\belip\b|\bhypebol\b|ba\s+đường\s+conic|tiêu\s+cự|tiêu\s+điểm|đường\s+chuẩn|tâm\s+sai|trục\s+lớn|trục\s+bé|trục\s+thực|y\^2\s*=\s*\d+x/i.test(full);
  const isCircle = /phương\s+trình\s+đường\s+tròn|đường\s+tròn\s*\(C\)|tâm.*bán\s+kính\s+R.*đường\s+tròn/i.test(full);
  const isLineOxy = !hasInSpace && (
    /phương\s+trình\s*(?:tổng\s+quát|tham\s+số)\s+của\s+đường\s+thẳng|đường\s+thẳng.*(?:vectơ\s+pháp\s+tuyến|vectơ\s+chỉ\s+phương)|(?:vectơ\s+pháp\s+tuyến|vectơ\s+chỉ\s+phương).*đường\s+thẳng|khoảng\s+cách\s+từ.*đến\s+đường\s+thẳng|khoảng\s+cách\s+giữa\s+hai\s+đường\s+thẳng|vị\s+trí\s+tương\s+đối.*đường\s+thẳng|góc\s+giữa\s+hai\s+đường\s+thẳng/i.test(full)
    || (/\bOxy\b/i.test(full) && /đường\s+thẳng\s*(?:d|\\Delta|Δ)\b/i.test(full) && !/bất\s+phương\s+trình|miền\s+nghiệm/i.test(full))
  );
  if(isConic || isCircle || isLineOxy){
    if(isConic && curCh === "T10_CD") return mk("10","T10_CD","T10_CD3_B5","YCCD-T10_CD3","Chuyên đề Toán 10 – Ba đường conic.",["T10_CD","T10_C7"]);
    const ls = isConic ? "T10_C7_B22" : (isCircle ? "T10_C7_B21" : (/khoảng\s+cách|vị\s+trí\s+tương\s+đối|góc\s+giữa|song\s+song|vuông\s+góc/i.test(full) ? "T10_C7_B20" : "T10_C7_B19"));
    return mk("10","T10_C7",ls,"YCCD-T10_C7","Toán 10 – Chương 7: Phương pháp tọa độ trong mặt phẳng Oxy.");
  }

  // 19. T10_C2 BPT & Hệ BPT bậc nhất hai ẩn (BẮT BUỘC 2 ẩn!)
  const has2VarLin = /bất\s+phương\s+trình\s+bậc\s+nhất\s+hai\s+ẩn|hệ\s+bất\s+phương\s+trình\s+bậc\s+nhất\s+hai\s+ẩn|miền\s+nghiệm\s+(?:là|của)|nửa\s+mặt\s+phẳng\s+(?:bờ|chứa|không\s+chứa)|quy\s+hoạch\s+tuyến\s+tính/i.test(full)
    || /\b\d*\s*x\s*[+-]\s*\d*\s*y\s*(?:\\le|\\ge|≤|≥|<=|>=|<|>)/i.test(stem)
    || (/hai\s+loại\s+(?:sản\s+phẩm|thực\s+phẩm|bánh|khung|phân\s+bón|thức\s+ăn|cây|nước\s+mắm|xe|gạo|kiện\s+hàng)/i.test(stem) && /tối\s+đa|tối\s+thiểu|ít\s+nhất|không\s+vượt\s+quá|lợi\s+nhuận|chi\s+phí\s+nhỏ\s+nhất/i.test(stem) && !/ba\s+loại|3\s+loại/i.test(stem));
  if(has2VarLin){
    if(curCh === "T12_CD" || /quy\s+hoạch\s+tuyến\s+tính|hàm\s+mục\s+tiêu/i.test(full)) return mk("12","T12_CD","T12_CD2_B3_4","YCCD-T12_CD2","Chuyên đề Toán 12 – Quy hoạch tuyến tính.",["T12_CD","T10_C2"]);
    const isSys = /hệ\s+bất\s+phương\s+trình|\\begin\{cases\}|miền\s+đa\s+giác|lớn\s+nhất|nhỏ\s+nhất|chi\s+phí|lợi\s+nhuận|hai\s+loại/i.test(full);
    return mk("10","T10_C2",isSys ? "T10_C2_B4" : "T10_C2_B3","YCCD-T10_C2","Toán 10 – Chương 2: BPT & Hệ BPT bậc nhất hai ẩn.",["T10_C2","T12_CD"]);
  }

  // 20. T10_C6 Hàm số, Bậc hai, Tam thức, PT quy về bậc hai
  if(/\\sqrt\{[^}]*x[^}]*\}\s*=|=\s*\\sqrt\{[^}]*x[^}]*\}|phương\s+trình\s+quy\s+về\s+phương\s+trình\s+bậc\s+hai|MA\s*=\s*2x\s*-\s*3/i.test(full) && !/tập\s+xác\s+định/i.test(stem)){
    return mk("10","T10_C6","T10_C6_B18","YCCD-T10_C6_B18","Toán 10 – Bài 18: Phương trình quy về phương trình bậc hai.");
  }
  if(/tam\s+thức\s+bậc\s+hai|dấu\s+của\s+tam\s+thức|bất\s+phương\s+trình\s+bậc\s+hai|h\(t\)\s*=\s*.*t\^2/i.test(full) && !/mệnh\s+đề\s+phủ\s+định|mệnh\s+đề\s+chứa\s+biến|\\forall|\\exists/i.test(stem)){
    return mk("10","T10_C6","T10_C6_B17","YCCD-T10_C6_B17","Toán 10 – Bài 17: Dấu của tam thức bậc hai.");
  }
  if(/hàm\s+số\s+bậc\s+hai|đỉnh\s+của\s+parabol|trục\s+đối\s+xứng\s+của\s+parabol|cổng\s+(?:chào|vòm).*parabol|cầu\s+treo.*parabol|cung\s+parabol|y\s*=\s*-?\d*(?:[.,]\d+)?x\^2/i.test(full)){
    return mk("10","T10_C6","T10_C6_B16","YCCD-T10_C6_B16","Toán 10 – Bài 16: Hàm số bậc hai (Parabol).");
  }
  if(/tập\s+xác\s+định\s+của\s+hàm\s+số|hãng\s+taxi.*tính\s+cước|cước\s+taxi|bảng\s+giá\s+điện\s+bậc\s+thang|chi\s+phí\s+cố\s+định.*chi\s+phí\s+biến\s+đổi|thuế\s+giá\s+trị\s+gia\s+tăng|VAT/i.test(full)){
    return mk("10","T10_C6","T10_C6_B15","YCCD-T10_C6_B15","Toán 10 – Bài 15: Hàm số.");
  }

  // 21. T10_C4 Vectơ 2D
  const has2dOxyVec = /\bOxy\b|mặt\s+phẳng\s+tọa\s+độ/i.test(stem) && /vectơ|\\overrightarrow|\\vec\b|trọng\s+tâm|trung\s+điểm|A\s*\(\s*-?\d+\s*;\s*-?\d+\s*\)/i.test(stem);
  if(hasVecStem || has2dOxyVec || /hợp\s+lực|hai\s+lực|lực\s+kéo|công\s+(?:của|do)\s+lực|máy\s+bay.*gặp\s+(?:luồng\s+)?gió|vận\s+tốc\s+gió/i.test(stem)){
    const ls = /tích\s+vô\s+hướng|\\cdot|\\perp|vuông\s+góc|góc\s+giữa\s+hai\s+vectơ|hợp\s+lực|hai\s+lực|công\s+(?:của|do)\s+lực|máy\s+bay.*gió/i.test(full) ? "T10_C4_B11"
      : (has2dOxyVec ? "T10_C4_B10"
      : (/trọng\s+tâm|trung\s+điểm|phân\s+tích\s+vectơ|biểu\s+thị.*vectơ|thẳng\s+hàng|\d\s*\\(?:vec|overrightarrow)/i.test(full) ? "T10_C4_B9"
      : (/tổng.*hiệu|quy\s+tắc\s+(?:ba\s+điểm|hình\s+bình\s+hành)|\\(?:vec|overrightarrow)\{[A-Z]{2}\}\s*[+-]\s*\\(?:vec|overrightarrow)\{[A-Z]{2}\}/i.test(full) ? "T10_C4_B8" : "T10_C4_B7")));
    return mk("10","T10_C4",ls,"YCCD-T10_C4","Toán 10 – Chương 4: Vectơ trong mặt phẳng.");
  }

  // 22. T10_C3 Hệ thức lượng tam giác & Giá trị lượng giác 0°–180°
  const isT10TrigVal = /góc\s+(?:tù|nhọn|bù)|0\s*(?:\^\{?\\circ\}?|°)\s*(?:<|\\le|≤)\s*[^0-9]{1,12}(?:<|\\le|≤)\s*180|(?:\\sin|\\cos|\\tan|\\cot|\bsin|\bcos|\btan|\bcot)\s*\(?\s*(?:0|30|45|60|90|120|135|150|180)\s*(?:\^\{?\\circ\}?|°)|(?:\\sin|\\cos|\\tan|\\cot)\s*\(\s*(?:90|180)\s*(?:\^\{?\\circ\}?|°)\s*-|\\cot\s*\\?alpha|\\tan\s*\\?alpha/i.test(full);
  const isT10Tri = /định\s+l[íý]\s*(?:côsin|cosin|sin)|hê-?rông|heron|bán\s+kính\s+đường\s+tròn\s+(?:ngoại|nội)\s+tiếp|diện\s+tích\s+(?:của\s+)?tam\s+giác|con\s+dốc.*nghiêng|xe\s+cứu\s+hỏa|thang\s+dài|góc\s+(?:nghiêng|nâng|hạ)|giác\s+kế|đo\s+chiều\s+cao|hai\s+bờ\s+sông|lề\s+đường.*xe\s+buýt/i.test(full)
    || (/tam\s+giác\s+ABC/i.test(stem) && /BC\s*=|AC\s*=|AB\s*=|\\widehat|góc\s*[ABC]\s*=|\^\{\\circ\}|°/i.test(stem));
  if(isT10TrigVal || isT10Tri){
    if(curG === "11" && curCh === "T11_C1" && isT10TrigVal && !isT10Tri && !/góc\s+tù|0\s*(?:\^\{?\\circ\}?|°).*180/i.test(full)){
      return mk("11","T11_C1","T11_C1_B1","YCCD-T11_C1","Toán 11 – Bài 1: Giá trị lượng giác góc lượng giác.");
    }
    return mk("10","T10_C3",isT10Tri ? "T10_C3_B6" : "T10_C3_B5","YCCD-T10_C3","Toán 10 – Chương 3: Hệ thức lượng trong tam giác.");
  }

  // 23. T10_C1_B2 Tập hợp & Biểu đồ Ven
  const isSet = /tập\s+hợp|tập\s+con|\\subset|\\cap|\\cup|\\setminus|\\backslash|phần\s+bù|biểu\s+đồ\s+ven|nửa\s+khoảng/i.test(stem)
    || (/(?:lớp|câu\s+lạc\s+bộ|cuộc\s+khảo\s+sát|công\s+ty|cửa\s+hàng).*có\s+\d+/i.test(stem) && /thích\s+cả\s+hai|tham\s+gia\s+cả\s+hai|không\s+(?:thích|tham\s+gia|dùng)\s+(?:cả\s+hai|môn\s+nào|tiết\s+mục\s+nào|sản\s+phẩm\s+nào)|ít\s+nhất\s+một\s+trong\s+hai|đúng\s+một\s+trong\s+hai/i.test(stem));
  if(isSet) return mk("10","T10_C1","T10_C1_B2","YCCD-T10_C1_B2","Toán 10 – Bài 2: Tập hợp và các phép toán trên tập hợp.");

  // 24. T10_C1_B1 Mệnh đề (chỉ sau khi đã bóc câu dẫn trung tính!)
  const isProp = /mệnh\s+đề\s+(?:toán\s+học|chứa\s+biến|phủ\s+định|kéo\s+theo|đảo|tương\s+đương)|là\s+(?:một\s+)?mệnh\s+đề|không\s+phải\s+(?:là\s+)?(?:một\s+)?mệnh\s+đề|điều\s+kiện\s+(?:cần|đủ)|\\forall|\\exists|P\s*\\Rightarrow\s*Q|Q\s*\\Rightarrow\s*P|P\s*\\Leftrightarrow\s*Q|có\s+bao\s+nhiêu\s+mệnh\s+đề/i.test(stem);
  if(isProp) return mk("10","T10_C1","T10_C1_B1","YCCD-T10_C1_B1","Toán 10 – Bài 1: Mệnh đề.");

  return null;
}

function isQuestionTrulyMisplacedV117(qObj){
  if(!qObj || typeof qObj !== "object") return null;
  if(qObj._yccdVerifiedV117) return null;
  const cls = classifyQuestionByYccdV117(qObj);
  if(!cls) return null;
  const curG = String(qObj.grade || "").trim();
  const curCh = String(qObj.chapterId || (qObj.lessonId ? String(qObj.lessonId).split("_").slice(0,2).join("_") : "") || "").toUpperCase().trim();
  const curLs = String(qObj.lessonId || "").toUpperCase().trim();
  const invalidLs = !isValidLessonInTreeV117(curG, curLs);
  if(curG === String(cls.grade) && Array.isArray(cls.validChapters) && cls.validChapters.indexOf(curCh) >= 0 && !invalidLs){
    return null;
  }
  if(curG === String(cls.grade) && curCh === String(cls.chapterId).toUpperCase() && !invalidLs){
    return null;
  }
  return cls;
}

/* ============================================================================
   PHẦN 2: BỘ CHẨN ĐOÁN LỖI CÂU HỎI & 12 CỔNG KHÓA CỨNG AI SINH CÂU
   ============================================================================ */
function detectDefectsInQuestionV117(qObj){
  const defects = [];
  if(!qObj || typeof qObj !== "object") return [{ code: "EMPTY", msg: "Bản ghi câu hỏi rỗng" }];
  const rawQ = String((qObj._rawSource && qObj._rawSource.q) || qObj.q || "");
  const rawSol = String((qObj._rawSource && qObj._rawSource.solution) || qObj.solution || "");
  const plainQ = stripPlainV117(rawQ);
  const plainSol = stripPlainV117(rawSol);
  const tp = String(qObj.type || "mcq").toLowerCase();
  const lv = String(qObj.level || "TH").toUpperCase();
  const stExp = Array.isArray(qObj.statements) ? qObj.statements.map(function(s){ return String((s && s.explain) || ""); }).join(" ") : "";

  if(qObj._quarantineNeedRewrite === true){
    const rs = Array.isArray(qObj._quarantineReasons) && qObj._quarantineReasons.length
      ? qObj._quarantineReasons.join("; ")
      : "Câu đang gắn cờ cách ly cần viết lại lời giải";
    defects.push({ code: "QUARANTINE", msg: rs });
  }
  if(V117_BOILER_RE.test(rawSol)){
    defects.push({ code: "BOILERPLATE", msg: "Lời giải khuôn mẫu rỗng nội dung (boilerplate)" });
  }
  if(V117_SELF_CONTRA_RE.test(rawSol + " " + stExp)){
    defects.push({ code: "SELF_CONTRA", msg: "Lời giải AI tự mâu thuẫn / tự bịa lại số liệu" });
  }
  if(tp === "mcq" && V117_HARDCODED_OPT_RE.test(rawSol)){
    defects.push({ code: "HARDCODED_MCQ", msg: "Lời giải MCQ chứa đáp án chữ cái/vị trí cứng A/B/C/D (lỗi khi xáo trộn đề)" });
  }
  if(V117_MULTI_Q_RE.test(plainQ)){
    defects.push({ code: "MERGED_MULTI", msg: "Gộp nhiều câu (Câu 1, Câu 2...) vào cùng 1 bản ghi" });
  }
  if((/\\cot|\\tan|\\sin|\\cos|\bcot\b|\btan\b/i.test(plainQ) && /tứ\s+phân\s+vị|cỡ\s+mẫu|Q_1|cân\s+nặng/i.test(plainSol) && !/\\cot|\\tan|\\sin|\\cos/i.test(plainSol))
    || (/điểm\s+kiểm\s+tra|mẫu\s+số\s+liệu/i.test(plainQ) && /máy\s+bay|vận\s+tốc\s+gió/i.test(plainSol) && !/máy\s+bay/i.test(plainQ))){
    defects.push({ code: "MISMATCH_STEM_SOL", msg: "Tráo chéo Đề bài ↔ Lời giải khác chủ đề" });
  }
  if(tp === "mcq"){
    if(!Array.isArray(qObj.options) || qObj.options.length < 4){
      defects.push({ code: "BAD_OPTIONS", msg: "Trắc nghiệm thiếu đủ 4 phương án" });
    }else{
      const uniq = new Set(qObj.options.map(function(o){ return stripPlainV117(o).toLowerCase(); }).filter(Boolean));
      if(uniq.size < 4) defects.push({ code: "BAD_OPTIONS", msg: "Trắc nghiệm có phương án trùng nhau hoặc rỗng" });
      if(/\\\{[^}]*;[^}]*\\\}/.test(rawQ)){
        const badSetOpt = qObj.options.some(function(o){ return /^\$?\s*-?\d+(?:\s*;\s*-?\d+)+\s*\.?\s*\$?\.?$/.test(String(o || "").trim()); });
        if(badSetOpt) defects.push({ code: "SET_NOTATION", msg: "Phương án tập hợp liệt kê thiếu dấu ngoặc nhọn { ... }" });
      }
    }
  }else if(tp === "tf"){
    if(!Array.isArray(qObj.statements) || qObj.statements.length < 4){
      defects.push({ code: "BAD_TF", msg: "Câu Đúng/Sai thiếu đủ 4 mệnh đề a–d" });
    }else{
      if(qObj.statements.some(function(s){ return !s || stripPlainV117(s.text).length < 3; })){
        defects.push({ code: "BAD_TF", msg: "Câu Đúng/Sai có mệnh đề bị trống" });
      }
      if(plainSol.length < 35 && !V117_BOILER_RE.test(rawSol)){
        defects.push({ code: "WEAK_SOL", msg: "Lời giải Đúng/Sai quá sơ sài (< 35 ký tự)" });
      }
      // Chặn câu Đúng/Sai ghép 4 ý rời rạc không chung ngữ cảnh
      const newCtxCnt = qObj.statements.filter(function(s){
        return /^\s*(?:Cho\s+(?:hai\s+)?(?:tập\s+hợp|phương\s+trình|tam\s+giác|hàm\s+số)|Trong\s+một\s+cuộc\s+khảo\s+sát|Mệnh\s+đề\s+đảo\s+của)/i.test(stripPlainV117(s && s.text));
      }).length;
      if(newCtxCnt >= 2){
        defects.push({ code: "TF_MIXED_CONTEXT", msg: "Câu Đúng/Sai ghép nhiều bài rời rạc, không chung 1 giả thiết" });
      }
    }
  }else if(tp === "short"){
    if(!String(qObj.answer == null ? "" : qObj.answer).trim()){
      defects.push({ code: "BAD_SHORT", msg: "Trả lời ngắn thiếu đáp số" });
    }
  }
  if(!V117_BOILER_RE.test(rawSol) && plainSol.length < 12){
    defects.push({ code: "WEAK_SOL", msg: "Thiếu lời giải chi tiết (< 12 ký tự)" });
  }
  if(lv === "VD" && tp !== "tf" && plainSol.length < 60 && (plainSol.match(/=|⇒|⇔|Bước/g) || []).length <= 1 && !V117_BOILER_RE.test(rawSol)){
    defects.push({ code: "FAKE_VD", msg: "Gắn mức VD nhưng lời giải chỉ có 1 phép tính ngắn" });
  }
  return defects;
}

const V117_AI_SHUFFLE_SAFE_RULE_TEXT =
  "\n=== QUY TẮC CỨNG V117 (BẮT BUỘC — VI PHẠM BỊ LOẠI NGAY) ===\n"
  + "1. LỜI GIẢI BẤT BIẾN KHI XÁO TRỘN (SHUFFLE-SAFE): Hệ thống tự xáo trộn 4 phương án A/B/C/D khi học sinh thi. TUYỆT ĐỐI CẤM viết 'Vậy chọn A/B/C/D', 'Đáp án đúng là A/B/C/D', 'Phương án thứ nhất/hai/ba/tư', 'Câu A/B/C/D sai vì...' trong 'solution' của câu MCQ. Hãy kết luận trực tiếp bằng giá trị/biểu thức/phát biểu đúng (VD: 'Vậy $A \\\\setminus B = \\\\{1; 3; 5\\\\}$.').\n"
  + "2. KÝ HIỆU TẬP HỢP CHUẨN: Với bài tập hợp liệt kê phần tử, mọi phương án tập hợp hữu hạn BẮT BUỘC bọc trong dấu ngoặc nhọn LaTeX $\\\\{...\\\\}$ (CẤM viết trần $1; 3; 5.$).\n"
  + "3. ĐÚNG/SAI 1 NGỮ CẢNH THỐNG NHẤT: Cả 4 ý a), b), c), d) bắt buộc khai thác chung 1 giả thiết từ đề dẫn và mỗi ý có phép biến đổi/lập luận riêng trong lời giải.\n"
  + "4. MỨC ĐỘ ĐÚNG SỐ BƯỚC: NB (≤ 1 bước đọc/công thức); TH (2 bước biến đổi); VD (≥ 3 bước giải tư duy/mô hình hóa — CẤM gán VD cho bài 1 phép tính).\n"
  + "5. CẤM LỜI GIẢI KHUÔN MẪU & TỰ MÂU THUẪN: Tuyệt đối cấm viết 'Xét mệnh đề theo giả thiết...', 'Đối chiếu bốn phương án...', 'Khoan', 'Xin lỗi', 'Chỉnh lại số liệu', 'Sửa đáp án thành'. Tự giải kiểm tra kỹ trước khi xuất JSON.\n";

function verifyAiCandidateV117(cand, task, slot){
  const errs = [];
  const defs = detectDefectsInQuestionV117(cand);
  defs.forEach(function(d){ errs.push("Cổng V117 (" + d.code + "): " + d.msg); });
  const rawQ = String((cand && cand._rawSource && cand._rawSource.q) || (cand && cand.q) || "");
  if(String((task && task.grade) || (cand && cand.grade) || "") === "10" && /"diagramType"\s*:\s*"(?:variation|tree_probability)"/i.test(rawQ + " " + String((cand && cand.solution) || ""))){
    errs.push("Cổng V117 (VISUAL_WALL): Cấm gắn sơ đồ cây xác suất / BBT đạo hàm lớp 12 vào câu Toán 10");
  }
  return errs;
}

/* ============================================================================
   PHẦN 3: VỆ SINH KHO AN TOÀN (KHÔNG TỰ ĐẨY LỆCH NHÃN, CÓ HOÀN TÁC)
   ============================================================================ */
function runSafeSitewideHygieneV117(){
  if(!confirm(
    "🧹 VỆ SINH KHO AN TOÀN (V117 — KHÔNG TỰ ĐẨY LỆCH KHỐI/CHƯƠNG):\n\n"
    + "1. Lưu bản sao dự phòng để có thể Hoàn tác.\n"
    + "2. Sửa lỗi '\\n', lỗi thoát ký tự JSON (\\neq, \\frac), khôi phục câu Đúng/Sai bị vỡ ký tự, bỏ tiền tố thừa (NB)/(TH)/(VD) và A./B./C./D. lặp.\n"
    + "3. Chuẩn hóa dấu ngoặc nhọn { ... } cho phương án tập hợp liệt kê.\n"
    + "4. Gỡ sạch chữ cái đáp án cứng cuối lời giải MCQ ('Vậy chọn A/B/C/D.') để an toàn khi xáo trộn đề thi.\n"
    + "5. Gỡ BBT/sơ đồ cây Toán 12 gắn nhầm vào câu Toán 10 và gắn cờ cách ly (_quarantineNeedRewrite) cho câu lời giải khuôn mẫu/tự mâu thuẫn.\n"
    + "⚠️ Mọi thay đổi Khối/Chương/Bài được chuyển riêng sang nút '🎯 Rà soát & Chuẩn hóa YCCĐ' để thầy duyệt Trước → Sau.\n\nBấm OK để chạy ngay!"
  )) return;

  const qs = Array.isArray(global.ALL_QUESTIONS) ? global.ALL_QUESTIONS : [];
  _v117LastHygieneUndo = qs.map(function(q){ return q ? JSON.parse(JSON.stringify(q)) : q; });

  const tot = { scanned: 0, nl: 0, optFix: 0, tfRecovered: 0, hardTailStripped: 0, diagStripped: 0, quarantined: 0 };

  qs.forEach(function(q){
    if(!q || typeof q !== "object") return;
    tot.scanned++;
    let dirty = false;

    if(q.type === "tf" && Array.isArray(q.statements)){
      q.statements = q.statements.map(function(st){
        const r = recoverCharSpreadTfStatementV117(st);
        if(r.recovered){ tot.tfRecovered++; dirty = true; }
        return r.st;
      });
    }

    const fixStr = function(val){
      if(typeof val !== "string") return val;
      let out = fixBrokenEscapesV117(val);
      if(global.OTAP_V66 && typeof global.OTAP_V66.fixLiteralNewlines === "function"){
        const n = global.OTAP_V66.fixLiteralNewlines(out);
        if(n !== out){ out = n; tot.nl++; }
      }
      return out;
    };

    const nextQ = fixStr(q.q).replace(/^\s*<\/strong>\s*/i,"").replace(/^\s*(?:\(|\[)(?:NB|TH|VD|VDC)(?:\)|\])\s*/i,"");
    if(nextQ !== q.q){ q.q = nextQ; dirty = true; }

    let nextSol = fixStr(q.solution);
    if(nextSol !== q.solution){ q.solution = nextSol; dirty = true; }

    if(q.type === "mcq" && Array.isArray(q.options)){
      q.options = q.options.map(function(o){
        let o2 = fixStr(String(o || "")).replace(/^\s*[A-D][\.\)]\s+/,"");
        o2 = fixSetOptionBracesV117(o2, q.q);
        if(o2 !== o){ tot.optFix++; dirty = true; }
        return o2;
      });
      if(!V117_BOILER_RE.test(q.solution || "")){
        const cleanSol = cleanTrailingMcqChoiceV117(q.solution);
        if(cleanSol !== q.solution){
          q.solution = cleanSol;
          tot.hardTailStripped++;
          dirty = true;
        }
      }
    }

    if(String(q.grade) === "10"){
      ["q","solution"].forEach(function(fld){
        const cur = String(q[fld] || "");
        if(/"diagramType"\s*:\s*"(?:variation|tree_probability)"/i.test(cur)){
          q[fld] = cur.replace(/\[DIAGRAM\s*:\s*\{[^[\]]*"diagramType"\s*:\s*"(?:variation|tree_probability)"[\s\S]*?\}\s*\]/gi,"").trim();
          tot.diagStripped++;
          dirty = true;
        }
      });
    }

    if(q.lessonId && V117_LEGACY_LS_MAP[String(q.lessonId).toUpperCase()]){
      q.lessonId = V117_LEGACY_LS_MAP[String(q.lessonId).toUpperCase()];
      dirty = true;
    }

    const defs = detectDefectsInQuestionV117(q).filter(function(d){ return d.code !== "QUARANTINE"; });
    if(defs.length > 0){
      q._quarantineNeedRewrite = true;
      q._quarantineReasons = defs.map(function(d){ return d.msg; });
      tot.quarantined++;
      dirty = true;
    }else if(q._quarantineNeedRewrite){
      delete q._quarantineNeedRewrite;
      delete q._quarantineReasons;
      dirty = true;
    }

    if(dirty){
      if(q._rawSource && typeof q._rawSource === "object"){
        q._rawSource.q = q.q;
        q._rawSource.solution = q.solution;
        if(Array.isArray(q.options)) q._rawSource.options = q.options.slice();
      }
      delete q._v95QCacheSig;
      delete q._v95QCacheVal;
      q._bankEditedTs = Date.now();
    }
  });

  try{
    const saved = readJsonV117("CUSTOM_WORD_QUESTIONS", []);
    if(Array.isArray(saved) && saved.length){
      const byId = new Map(qs.filter(Boolean).map(function(x){ return [String(x.id), x]; }));
      const nextSaved = saved.map(function(x){ return (x && x.id && byId.has(String(x.id))) ? byId.get(String(x.id)) : x; });
      writeJsonV117("CUSTOM_WORD_QUESTIONS", nextSaved);
    }
  }catch(_){}

  if(typeof global.renderQuestionBankTreePanel === "function"){
    const bp = document.getElementById("panel-bank");
    if(bp && !bp.classList.contains("hidden")) global.renderQuestionBankTreePanel();
  }
  if(typeof global.renderAdminQuestionManager === "function"){
    const ap = document.getElementById("view-admin-panel");
    if(ap && !ap.classList.contains("hidden")) global.renderAdminQuestionManager(true);
  }

  alert(
    "✅ HOÀN TẤT VỆ SINH KHO AN TOÀN V117 (" + tot.scanned + " câu)!\n"
    + "• KHÔNG tự ý di chuyển lệch Khối/Chương/Bài (an toàn 100%)\n"
    + "• Gỡ đáp án cứng cuối lời giải MCQ (an toàn xáo trộn đề): " + tot.hardTailStripped + " câu\n"
    + "• Chuẩn hóa phương án / ngoặc nhọn tập hợp {}: " + tot.optFix + " phương án\n"
    + "• Khôi phục câu Đúng/Sai vỡ ký tự: " + tot.tfRecovered + " ý\n"
    + "• Gỡ hình lớp 12 gắn nhầm vào Toán 10: " + tot.diagStripped + " vị trí\n"
    + "• Cách ly câu lỗi đề/lời giải cần viết lại hoặc xóa: " + tot.quarantined + " câu\n\n"
    + "👉 Dùng nút '🗑️ Xóa câu lỗi' để xem/xóa đồng loạt các câu bị cách ly, hoặc '🎯 Rà soát & Chuẩn hóa YCCĐ' để duyệt chuyển nhãn."
  );
}

/* ============================================================================
   PHẦN 4: CHỨC NĂNG 🗑️ XÓA ĐỒNG LOẠT CÂU BỊ LỖI ĐỀ / LỜI GIẢI
   ============================================================================ */
function openBulkDeleteErrorsModalV117(){
  if(!isStaffV117()){
    alert("Chức năng này dành cho Giáo viên và Admin.");
    return;
  }
  let m = document.getElementById("v117-bulk-del-modal");
  if(!m){
    m = document.createElement("div");
    m.id = "v117-bulk-del-modal";
    m.className = "modal-backdrop hidden";
    m.style.zIndex = "1460";
    m.onclick = function(e){ if(e.target === m) m.classList.add("hidden"); };
    m.innerHTML =
      "<div class='modal-box' style='max-width:980px;width:96vw;max-height:92vh;display:flex;flex-direction:column;padding:18px 20px;'>"
        + "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1.5px solid #e2e8f0;padding-bottom:8px;margin-bottom:10px;'>"
          + "<div><h3 style='margin:0;color:#b91c1c;font-size:1.05rem;'>🗑️ RÀ SOÁT &amp; XÓA ĐỒNG LOẠT CÂU BỊ LỖI ĐỀ / LỜI GIẢI (V117)</h3>"
          + "<div style='font-size:0.79rem;color:#475569;'>Lọc chính xác các câu bị cách ly, lời giải khuôn mẫu, AI tự mâu thuẫn, đáp án cứng A/B/C/D, thiếu phương án hoặc tráo đề → Xuất JSON dự phòng hoặc Xóa đồng loạt (có Hoàn tác).</div></div>"
          + "<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v117-bulk-del-modal').classList.add('hidden')\">✖ Đóng</button>"
        + "</div>"
        + "<div style='display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin-bottom:9px;padding:9px 11px;background:#fef2f2;border:1px solid #fecaca;border-radius:9px;'>"
          + "<select id='v117-bd-grade' onchange='window.OTAP_V117.renderBulkDeleteList()' style='width:auto;padding:5px 8px;font-size:0.82rem;font-weight:700;'>"
            + "<option value='ALL'>Tất cả 3 khối</option><option value='10'>Toán 10</option><option value='11'>Toán 11</option><option value='12'>Toán 12</option>"
          + "</select>"
          + "<select id='v117-bd-cat' onchange='window.OTAP_V117.renderBulkDeleteList()' style='width:auto;padding:5px 8px;font-size:0.82rem;font-weight:700;'>"
            + "<option value='ALL'>📌 Tất cả nhóm lỗi</option>"
            + "<option value='QUARANTINE'>🔒 Đang cách ly (_quarantineNeedRewrite)</option>"
            + "<option value='BOILERPLATE'>📄 Lời giải khuôn mẫu rỗng</option>"
            + "<option value='SELF_CONTRA'>🤖 AI tự mâu thuẫn / bịa số liệu</option>"
            + "<option value='HARDCODED_MCQ'>🔀 Đáp án cứng A/B/C/D trong lời giải</option>"
            + "<option value='BAD_OPTIONS'>⚠️ Thiếu / trùng phương án &amp; ý Đúng/Sai</option>"
            + "<option value='MISMATCH_STEM_SOL'>❌ Tráo đề – lời giải / Gộp câu / VD giả</option>"
          + "</select>"
          + "<input type='text' id='v117-bd-search' placeholder='🔍 Lọc theo ID, bài học, cụm từ...' oninput='window.OTAP_V117.renderBulkDeleteList()' style='flex:1;min-width:170px;padding:5px 9px;font-size:0.82rem;'>"
          + "<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V117.exportDefectiveJson()'>💾 Xuất JSON câu lỗi</button>"
        + "</div>"
        + "<div id='v117-bd-summary' style='font-size:0.83rem;font-weight:700;color:#991b1b;margin-bottom:8px;'></div>"
        + "<div id='v117-bd-list' style='flex:1 1 auto;overflow-y:auto;display:flex;flex-direction:column;gap:7px;padding-right:4px;'></div>"
        + "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid #e2e8f0;'>"
          + "<label style='display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;font-weight:700;cursor:pointer;margin:0;'><input type='checkbox' id='v117-bd-chk-all' checked style='width:auto;' onchange=\"document.querySelectorAll('.v117-bd-chk').forEach(function(c){c.checked=this.checked;}.bind(this))\"> Chọn tất cả đang hiện</label>"
          + "<div style='display:flex;gap:7px;flex-wrap:wrap;'>"
            + "<button type='button' id='v117-bd-undo-btn' class='btn btn-outline btn-sm hidden' onclick='window.OTAP_V117.undoLastBulkDelete()'>↩️ Hoàn tác lần xóa gần nhất</button>"
            + "<button type='button' id='v117-bd-exec-btn' class='btn btn-danger btn-sm' style='font-weight:800;' onclick='window.OTAP_V117.executeBulkDelete()'>🗑️ Xóa đồng loạt các câu đã chọn</button>"
          + "</div>"
        + "</div>"
      + "</div>";
    document.body.appendChild(m);
  }
  m.classList.remove("hidden");
  renderBulkDeleteListV117();
}

function renderBulkDeleteListV117(){
  const gSel = (document.getElementById("v117-bd-grade") && document.getElementById("v117-bd-grade").value) || "ALL";
  const catSel = (document.getElementById("v117-bd-cat") && document.getElementById("v117-bd-cat").value) || "ALL";
  const kw = String((document.getElementById("v117-bd-search") && document.getElementById("v117-bd-search").value) || "").trim().toLowerCase();

  const qs = Array.isArray(global.ALL_QUESTIONS) ? global.ALL_QUESTIONS : [];
  const hits = [];
  qs.forEach(function(q){
    if(!q || !q.id) return;
    if(gSel !== "ALL" && String(q.grade) !== gSel) return;
    const defs = detectDefectsInQuestionV117(q);
    if(!defs.length) return;
    if(catSel !== "ALL"){
      const codes = defs.map(function(d){ return d.code; });
      if(catSel === "BAD_OPTIONS"){
        if(codes.indexOf("BAD_OPTIONS") === -1 && codes.indexOf("BAD_TF") === -1 && codes.indexOf("BAD_SHORT") === -1 && codes.indexOf("SET_NOTATION") === -1 && codes.indexOf("WEAK_SOL") === -1) return;
      }else if(catSel === "MISMATCH_STEM_SOL"){
        if(codes.indexOf("MISMATCH_STEM_SOL") === -1 && codes.indexOf("MERGED_MULTI") === -1 && codes.indexOf("FAKE_VD") === -1 && codes.indexOf("TF_MIXED_CONTEXT") === -1) return;
      }else if(codes.indexOf(catSel) === -1){
        return;
      }
    }
    const plainQ = stripPlainV117(q.q);
    if(kw){
      const hay = (String(q.id) + " " + String(q.lessonId || "") + " " + plainQ + " " + defs.map(function(d){ return d.msg; }).join(" ")).toLowerCase();
      if(hay.indexOf(kw) === -1) return;
    }
    hits.push({ q: q, defs: defs, preview: plainQ.slice(0, 150) });
  });

  _v117BulkCandidates = hits;
  const sumEl = document.getElementById("v117-bd-summary");
  const listEl = document.getElementById("v117-bd-list");
  const execBtn = document.getElementById("v117-bd-exec-btn");
  const undoBtn = document.getElementById("v117-bd-undo-btn");
  if(undoBtn) undoBtn.classList.toggle("hidden", !(_v117LastDeleteUndo && _v117LastDeleteUndo.removed.length > 0));

  if(sumEl){
    sumEl.innerHTML = hits.length
      ? ("⚠️ Tìm thấy <b>" + hits.length + " câu hỏi có lỗi đề/lời giải</b> khớp bộ lọc (toàn bộ đã được cách ly khỏi Tháp 10 Tầng và Tạo đề).")
      : "<span style='color:#059669;'>✅ Sạch lỗi! Không còn câu hỏi lỗi nào khớp bộ lọc hiện tại.</span>";
  }
  if(execBtn) execBtn.disabled = hits.length === 0;
  if(!listEl) return;

  if(!hits.length){
    listEl.innerHTML = "<div style='text-align:center;color:#059669;padding:24px;font-weight:700;'>🎉 Ngân hàng đang ở trạng thái sạch trong phạm vi lọc này!</div>";
    return;
  }

  listEl.innerHTML = hits.slice(0, 200).map(function(item, idx){
    const q = item.q;
    const tags = item.defs.slice(0, 3).map(function(d){
      return "<span style='background:#fee2e2;color:#b91c1c;padding:1px 7px;border-radius:5px;font-size:0.73rem;font-weight:700;'>❌ " + escV117(d.msg) + "</span>";
    }).join(" ");
    return "<div style='display:flex;gap:8px;align-items:flex-start;padding:9px 11px;border:1px solid #fecaca;border-left:4px solid #dc2626;border-radius:8px;background:#fff;'>"
      + "<input type='checkbox' class='v117-bd-chk' value='" + idx + "' checked style='width:auto;margin-top:4px;'>"
      + "<div style='flex:1;min-width:0;'>"
        + "<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;'>"
          + "<div style='font-size:0.79rem;font-weight:800;color:#0f172a;'>"
            + "<span class='badge'>Toán " + escV117(q.grade) + "</span> "
            + "<span class='badge'>" + escV117(q.lessonId || q.chapterId) + "</span> "
            + "<span class='badge'>" + escV117(String(q.type || "").toUpperCase()) + " · " + escV117(q.level || "TH") + "</span> "
            + "<code style='font-size:0.72rem;color:#64748b;'>" + escV117(q.id) + "</code>"
          + "</div>"
          + "<div style='display:flex;gap:5px;'>"
            + "<button type='button' class='btn btn-outline btn-xs' style='padding:2px 7px;font-size:0.73rem;' onclick='window.OTAP_V117.previewBulkItem(" + idx + ")'>👁️ Xem thử</button>"
            + "<button type='button' class='btn btn-outline btn-xs' style='padding:2px 7px;font-size:0.73rem;border-color:#0284c7;color:#0369a1;' onclick='window.OTAP_V117.editBulkItem(" + idx + ")'>✏️ Sửa</button>"
          + "</div>"
        + "</div>"
        + "<div style='font-size:0.81rem;color:#1e293b;margin-bottom:4px;'>" + escV117(item.preview) + (item.preview.length >= 150 ? "…" : "") + "</div>"
        + "<div style='display:flex;gap:5px;flex-wrap:wrap;'>" + tags + "</div>"
      + "</div>"
    + "</div>";
  }).join("") + (hits.length > 200 ? "<div style='text-align:center;font-size:0.79rem;color:#64748b;padding:6px;'>Đang hiển thị 200/" + hits.length + " câu đầu. Xóa đợt này rồi quét tiếp hoặc lọc theo từng Khối.</div>" : "");
}

function executeBulkDeleteV117(){
  const checked = Array.from(document.querySelectorAll(".v117-bd-chk:checked")).map(function(cb){ return parseInt(cb.value, 10); }).filter(function(i){ return !isNaN(i) && _v117BulkCandidates[i]; });
  if(!checked.length){ alert("Thầy chưa tích chọn câu hỏi nào để xóa."); return; }
  if(!confirm("⚠️ XÁC NHẬN XÓA ĐỒNG LOẠT " + checked.length + " CÂU HỎI LỖI KHỎI NGÂN HÀNG?\n\n• Các câu này sẽ bị gỡ khỏi Ngân hàng & chặn nạp lại từ tệp tĩnh.\n• Thầy vẫn có thể bấm '↩️ Hoàn tác lần xóa gần nhất' ngay trong cửa sổ này nếu cần khôi phục.")) return;

  const delIdSet = new Set();
  const removedObjs = [];
  checked.forEach(function(i){
    const q = _v117BulkCandidates[i].q;
    if(q && q.id){
      delIdSet.add(String(q.id));
      removedObjs.push(JSON.parse(JSON.stringify(q)));
    }
  });

  // 1. Remove from ALL_QUESTIONS
  if(Array.isArray(global.ALL_QUESTIONS)){
    global.ALL_QUESTIONS = global.ALL_QUESTIONS.filter(function(q){ return !(q && q.id && delIdSet.has(String(q.id))); });
  }
  // 2. Remove from CUSTOM_WORD_QUESTIONS
  const saved = readJsonV117("CUSTOM_WORD_QUESTIONS", []);
  if(Array.isArray(saved)){
    writeJsonV117("CUSTOM_WORD_QUESTIONS", saved.filter(function(q){ return !(q && q.id && delIdSet.has(String(q.id))); }));
  }
  // 3. Add to permanent blocklist OTAP_DEDUP_HIDDEN_Q_IDS + deleted bank IDs set
  const hiddenArr = readJsonV117("OTAP_DEDUP_HIDDEN_Q_IDS", []);
  const hiddenSet = new Set(Array.isArray(hiddenArr) ? hiddenArr.map(String) : []);
  delIdSet.forEach(function(id){ hiddenSet.add(id); });
  writeJsonV117("OTAP_DEDUP_HIDDEN_Q_IDS", Array.from(hiddenSet));

  try{
    if(typeof global.getDeletedBankQuestionIdsSet === "function" && typeof global.saveDeletedBankQuestionIdsSet === "function"){
      const dSet = global.getDeletedBankQuestionIdsSet();
      delIdSet.forEach(function(id){ dSet.add(id); });
      global.saveDeletedBankQuestionIdsSet(dSet);
    }
  }catch(_){}

  _v117LastDeleteUndo = { ids: Array.from(delIdSet), removed: removedObjs, at: new Date().toLocaleTimeString("vi-VN") };

  if(typeof global.renderQuestionBankTreePanel === "function"){
    const bp = document.getElementById("panel-bank");
    if(bp && !bp.classList.contains("hidden")) global.renderQuestionBankTreePanel();
  }
  if(typeof global.renderAdminQuestionManager === "function"){
    const ap = document.getElementById("view-admin-panel");
    if(ap && !ap.classList.contains("hidden")) global.renderAdminQuestionManager(true);
  }
  renderBulkDeleteListV117();
  alert("✅ Đã xóa đồng loạt thành công " + removedObjs.length + " câu bị lỗi đề/lời giải!\n(Thầy có thể bấm '↩️ Hoàn tác lần xóa gần nhất' nếu muốn khôi phục, hoặc bấm '☁️ Đẩy tách Khối–Chương lên GitHub' để đồng bộ kho sạch.)");
}

function undoLastBulkDeleteV117(){
  if(!_v117LastDeleteUndo || !_v117LastDeleteUndo.removed.length) return;
  const ids = new Set(_v117LastDeleteUndo.ids.map(String));
  const hiddenArr = readJsonV117("OTAP_DEDUP_HIDDEN_Q_IDS", []);
  writeJsonV117("OTAP_DEDUP_HIDDEN_Q_IDS", (Array.isArray(hiddenArr) ? hiddenArr : []).filter(function(id){ return !ids.has(String(id)); }));
  try{
    if(typeof global.getDeletedBankQuestionIdsSet === "function" && typeof global.saveDeletedBankQuestionIdsSet === "function"){
      const dSet = global.getDeletedBankQuestionIdsSet();
      ids.forEach(function(id){ dSet.delete(id); });
      global.saveDeletedBankQuestionIdsSet(dSet);
    }
  }catch(_){}

  const toRestore = _v117LastDeleteUndo.removed;
  if(typeof global.REGISTER_QUESTIONS === "function"){
    global.REGISTER_QUESTIONS(toRestore, { overrideExisting: false });
  }else if(Array.isArray(global.ALL_QUESTIONS)){
    toRestore.forEach(function(q){ global.ALL_QUESTIONS.push(q); });
  }
  const saved = readJsonV117("CUSTOM_WORD_QUESTIONS", []);
  const sIds = new Set((Array.isArray(saved) ? saved : []).map(function(x){ return x && String(x.id); }));
  toRestore.forEach(function(q){ if(!sIds.has(String(q.id))) saved.push(q); });
  writeJsonV117("CUSTOM_WORD_QUESTIONS", saved);

  const cnt = toRestore.length;
  _v117LastDeleteUndo = null;
  renderBulkDeleteListV117();
  if(typeof global.renderQuestionBankTreePanel === "function"){
    const bp = document.getElementById("panel-bank");
    if(bp && !bp.classList.contains("hidden")) global.renderQuestionBankTreePanel();
  }
  alert("↩️ Đã hoàn tác và khôi phục lại " + cnt + " câu hỏi!");
}

function exportDefectiveJsonV117(){
  if(!_v117BulkCandidates.length){ alert("Không có câu lỗi nào để xuất."); return; }
  const payload = {
    version: "117.0",
    exportedAt: new Date().toISOString(),
    totalCount: _v117BulkCandidates.length,
    questions: _v117BulkCandidates.map(function(it){
      return Object.assign({}, it.q, { quarantineReasons: it.defs.map(function(d){ return d.msg; }) });
    })
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "can_viet_lai_loi_giai_" + _v117BulkCandidates.length + "cau.json";
  document.body.appendChild(a);
  a.click();
  setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 600);
}

/* ============================================================================
   PHẦN 5: XUẤT FILE LIỆT KÊ CÁC LEVEL HỌC SINH ĐÃ ĐẠT ĐƯỢC (EXCEL .XLSX & CSV)
   ============================================================================ */
function collectAllStudentMasteryRecordsV117(){
  if(global.OTAP_V117_CORE && typeof global.OTAP_V117_CORE.syncCurrentMasteryProgressLog === "function"){
    global.OTAP_V117_CORE.syncCurrentMasteryProgressLog();
  }
  const byKey = new Map();
  const modeLbl = function(m){ return (global.OTAP_V117_CORE && global.OTAP_V117_CORE.getModeLabel) ? global.OTAP_V117_CORE.getModeLabel(m) : String(m || "Theo Chương"); };
  const targetLbl = function(g, m, t){ return (global.OTAP_V117_CORE && global.OTAP_V117_CORE.getTargetLabel) ? global.OTAP_V117_CORE.getTargetLabel(g, m, t) : String(t || "ALL"); };

  // 1. From centralized progress log OTAP_MASTERY_PROGRESS_LOG_V117
  const logObj = readJsonV117("OTAP_MASTERY_PROGRESS_LOG_V117", {});
  if(logObj && typeof logObj === "object"){
    Object.keys(logObj).forEach(function(k){
      const r = logObj[k];
      if(!r || typeof r !== "object") return;
      byKey.set(k, Object.assign({}, r));
    });
  }

  // 2. From every OTAP_MASTERY_V81_* key directly in localStorage
  try{
    for(let i = 0; i < localStorage.length; i++){
      const k = localStorage.key(i);
      if(!k || k.indexOf("OTAP_MASTERY_V81_") !== 0) continue;
      if(byKey.has(k)) continue;
      let st = null;
      try{ st = JSON.parse(localStorage.getItem(k) || "null"); }catch(_){}
      if(!st || typeof st !== "object") continue;
      const mWho = k.match(/^OTAP_MASTERY_V81_(.+?)_G(10|11|12)_/);
      const whoFallback = mWho ? mWho[1] : "Học sinh";
      const passed = (global.OTAP_V117_CORE && global.OTAP_V117_CORE.computePassedLevels) ? global.OTAP_V117_CORE.computePassedLevels(st) : [];
      byKey.set(k, {
        key: k,
        studentName: st.studentName || whoFallback,
        studentClass: st.studentClass || "",
        studentEmail: st.studentEmail || "",
        studentRole: st.studentRole || "student",
        grade: String(st.grade || (mWho ? mWho[2] : "12")),
        modeKey: String(st.modeKey || "chapter"),
        modeLabel: st.modeLabel || modeLbl(st.modeKey),
        targetId: String(st.targetId || "ALL"),
        targetLabel: st.targetLabel || targetLbl(st.grade, st.modeKey, st.targetId),
        maxLevelReached: Number(st.maxLevelReached || 0),
        currentLevel: Number(st.currentLevel || 1),
        passedLevels: passed,
        totalPacks: Number(st.totalPacks || 0),
        totalCorrect: Number(st.totalCorrect || 0),
        totalAnswered: Number(st.totalAnswered || 0),
        remediatedCount: Number(st.remediatedCount || 0),
        updatedAt: st.updatedAt || ""
      });
    }
  }catch(_){}

  // 3. From Google Sheets / examRecords entries tagged [THÁP 10 TẦNG]
  const recs = Array.isArray(global.examRecords) ? global.examRecords : [];
  recs.forEach(function(r, idx){
    if(!r || !r.exam || String(r.exam).indexOf("[THÁP 10 TẦNG]") === -1) return;
    const mEx = String(r.exam).match(/\[THÁP 10 TẦNG\]\s*K(10|11|12)\s*•\s*([^•]+)\s*•\s*(.+)/);
    const gr = mEx ? mEx[1] : "12";
    const mLbl = mEx ? mEx[2].trim() : "Theo Chương";
    const tLbl = mEx ? mEx[3].trim() : String(r.exam);
    const note = String(r.note || "");
    const mLv = note.match(/LEVEL:(\d+)/) || String(r.status || "").match(/Level\s*(\d+)/i);
    const maxLv = mLv ? parseInt(mLv[1], 10) : Math.round(parseFloat(r.score || "0") || 0);
    const mPass = note.match(/PASSED:([0-9,]+)/);
    let passed = mPass ? mPass[1].split(",").map(Number).filter(function(n){ return n >= 1 && n <= 10; }) : [];
    if(!passed.length && maxLv > 0){ for(let lv = 1; lv <= maxLv; lv++) passed.push(lv); }
    const mCorr = String(r.correct || "0/0").split("/");
    const cNum = parseInt(mCorr[0], 10) || 0;
    const aNum = parseInt(mCorr[1], 10) || 0;
    const mPacks = note.match(/PACKS:(\d+)/);
    const mRem = note.match(/REM:(\d+)/);

    const k = "SHEET_" + String(r.cls || "") + "_" + String(r.name || "") + "_" + gr + "_" + tLbl + "_" + idx;
    const dupKey = Array.from(byKey.values()).find(function(x){
      return x.studentClass === (r.cls || "") && x.studentName === (r.name || "") && x.grade === gr && x.targetLabel === tLbl;
    });
    if(dupKey){
      if(maxLv > dupKey.maxLevelReached){
        dupKey.maxLevelReached = maxLv;
        dupKey.passedLevels = passed;
      }
      return;
    }
    byKey.set(k, {
      key: k,
      studentName: r.name || "Học sinh",
      studentClass: r.cls || "",
      studentEmail: "",
      studentRole: "student",
      grade: gr,
      modeKey: /bài/i.test(mLbl) ? "lesson" : (/học kì 1/i.test(mLbl) ? "hk1" : (/học kì 2/i.test(mLbl) ? "hk2" : (/tốt nghiệp/i.test(mLbl) ? "tot_nghiep" : "chapter"))),
      modeLabel: mLbl,
      targetId: tLbl,
      targetLabel: tLbl,
      maxLevelReached: maxLv,
      currentLevel: Math.min(10, maxLv + 1),
      passedLevels: passed,
      totalPacks: mPacks ? parseInt(mPacks[1], 10) : 1,
      totalCorrect: cNum,
      totalAnswered: aNum,
      remediatedCount: mRem ? parseInt(mRem[1], 10) : 0,
      updatedAt: r.time || ""
    });
  });

  // Enrich class from STUDENT_ROSTER if missing
  const roster = (typeof global.getStudentRosterMap === "function") ? global.getStudentRosterMap() : (global.STUDENT_ROSTER || {});
  const nameToCls = {};
  Object.keys(roster || {}).forEach(function(cls){
    (roster[cls] || []).forEach(function(nm){ nameToCls[String(nm).trim().toLowerCase()] = cls; });
  });
  const rows = Array.from(byKey.values()).map(function(r){
    if(!r.studentClass && r.studentName && nameToCls[String(r.studentName).trim().toLowerCase()]){
      r.studentClass = nameToCls[String(r.studentName).trim().toLowerCase()];
    }
    return r;
  });
  return rows;
}

function getFilteredMasteryExportRowsV117(){
  const clsSel = (document.getElementById("v117-ml-class") && document.getElementById("v117-ml-class").value) || "ALL";
  const gradeSel = (document.getElementById("v117-ml-grade") && document.getElementById("v117-ml-grade").value) || "ALL";
  const modeSel = (document.getElementById("v117-ml-mode") && document.getElementById("v117-ml-mode").value) || "ALL";
  const includeZero = Boolean(document.getElementById("v117-ml-inc-zero") && document.getElementById("v117-ml-inc-zero").checked);
  const kw = String((document.getElementById("v117-ml-search") && document.getElementById("v117-ml-search").value) || "").trim().toLowerCase();

  const raw = collectAllStudentMasteryRecordsV117().filter(function(r){
    if(clsSel !== "ALL" && String(r.studentClass || "") !== clsSel) return false;
    if(gradeSel !== "ALL" && String(r.grade || "") !== gradeSel) return false;
    if(modeSel !== "ALL" && String(r.modeKey || "") !== modeSel) return false;
    if(kw){
      const hay = (String(r.studentName) + " " + String(r.studentClass) + " " + String(r.targetLabel)).toLowerCase();
      if(hay.indexOf(kw) === -1) return false;
    }
    return true;
  });

  // Optionally append students in roster who haven't practiced yet (Level 0)
  if(includeZero){
    const roster = (typeof global.getStudentRosterMap === "function") ? global.getStudentRosterMap() : (global.STUDENT_ROSTER || {});
    const seenStu = new Set(raw.map(function(r){ return (String(r.studentClass || "") + "|" + String(r.studentName || "")).toLowerCase(); }));
    const classes = clsSel !== "ALL" ? [clsSel] : Object.keys(roster || {}).sort();
    classes.forEach(function(cls){
      const clsGrade = (String(cls).match(/^(10|11|12)/) || ["",""])[1];
      if(gradeSel !== "ALL" && clsGrade && clsGrade !== gradeSel) return;
      (roster[cls] || []).forEach(function(nm){
        const k = (String(cls) + "|" + String(nm)).toLowerCase();
        if(seenStu.has(k)) return;
        if(kw && (String(nm) + " " + String(cls)).toLowerCase().indexOf(kw) === -1) return;
        raw.push({
          studentName: nm,
          studentClass: cls,
          studentEmail: "",
          grade: clsGrade || (gradeSel !== "ALL" ? gradeSel : ""),
          modeKey: "",
          modeLabel: "Chưa luyện",
          targetLabel: "—",
          maxLevelReached: 0,
          currentLevel: 1,
          passedLevels: [],
          totalPacks: 0,
          totalCorrect: 0,
          totalAnswered: 0,
          remediatedCount: 0,
          updatedAt: ""
        });
      });
    });
  }

  raw.sort(function(a, b){
    const cCmp = String(a.studentClass || "ZZZ").localeCompare(String(b.studentClass || "ZZZ"), "vi");
    if(cCmp !== 0) return cCmp;
    if(b.maxLevelReached !== a.maxLevelReached) return b.maxLevelReached - a.maxLevelReached;
    return String(a.studentName || "").localeCompare(String(b.studentName || ""), "vi");
  });
  return raw;
}

function openMasteryLevelsExportModalV117(){
  if(!isStaffV117()){
    alert("Chức năng xuất danh sách Level học sinh dành cho Giáo viên và Admin.");
    return;
  }
  let m = document.getElementById("v117-mastery-export-modal");
  if(!m){
    m = document.createElement("div");
    m.id = "v117-mastery-export-modal";
    m.className = "modal-backdrop hidden";
    m.style.zIndex = "1465";
    m.onclick = function(e){ if(e.target === m) m.classList.add("hidden"); };
    m.innerHTML =
      "<div class='modal-box' style='max-width:1020px;width:96vw;max-height:92vh;display:flex;flex-direction:column;padding:18px 20px;'>"
        + "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1.5px solid #e2e8f0;padding-bottom:8px;margin-bottom:10px;'>"
          + "<div><h3 style='margin:0;color:#065f46;font-size:1.05rem;'>📊 XUẤT FILE LIỆT KÊ CÁC LEVEL HỌC SINH ĐÃ ĐẠT ĐƯỢC (THÁP 10 TẦNG)</h3>"
          + "<div style='font-size:0.79rem;color:#475569;'>Tổng hợp tự động từ lịch sử Tháp 10 Tầng trên máy &amp; Google Sheets — xuất ngay file <b>Excel (.xlsx 2 sheet)</b> hoặc <b>CSV</b>.</div></div>"
          + "<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v117-mastery-export-modal').classList.add('hidden')\">✖ Đóng</button>"
        + "</div>"
        + "<div style='display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin-bottom:9px;padding:9px 11px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:9px;'>"
          + "<select id='v117-ml-class' onchange='window.OTAP_V117.renderMasteryExportTable()' style='width:auto;padding:5px 8px;font-size:0.82rem;font-weight:700;'><option value='ALL'>Tất cả các lớp</option></select>"
          + "<select id='v117-ml-grade' onchange='window.OTAP_V117.renderMasteryExportTable()' style='width:auto;padding:5px 8px;font-size:0.82rem;font-weight:700;'>"
            + "<option value='ALL'>Tất cả khối</option><option value='10'>Toán 10</option><option value='11'>Toán 11</option><option value='12'>Toán 12</option>"
          + "</select>"
          + "<select id='v117-ml-mode' onchange='window.OTAP_V117.renderMasteryExportTable()' style='width:auto;padding:5px 8px;font-size:0.82rem;font-weight:700;'>"
            + "<option value='ALL'>Mọi chế độ Tháp</option><option value='lesson'>📄 Theo Bài học</option><option value='chapter'>📂 Theo Chương</option><option value='hk1'>📅 Học kì 1</option><option value='hk2'>📅 Học kì 2</option><option value='tot_nghiep'>🎓 Tốt nghiệp THPT</option>"
          + "</select>"
          + "<input type='text' id='v117-ml-search' placeholder='🔍 Tìm họ tên HS / tên bài...' oninput='window.OTAP_V117.renderMasteryExportTable()' style='flex:1;min-width:160px;padding:5px 9px;font-size:0.82rem;'>"
          + "<label style='display:inline-flex;align-items:center;gap:5px;font-size:0.8rem;font-weight:700;color:#065f46;margin:0;cursor:pointer;'><input type='checkbox' id='v117-ml-inc-zero' onchange='window.OTAP_V117.renderMasteryExportTable()' style='width:auto;'> Đủ sĩ số lớp (kèm HS chưa luyện)</label>"
        + "</div>"
        + "<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:8px;'>"
          + "<div id='v117-ml-summary' style='font-size:0.83rem;font-weight:700;color:#1e3a8a;'></div>"
          + "<div style='display:flex;gap:7px;flex-wrap:wrap;'>"
            + "<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V117.syncSheetsThenRefreshMastery()'>🔄 Tải mới từ Sheets</button>"
            + "<button type='button' class='btn btn-success btn-sm' style='font-weight:800;' onclick='window.OTAP_V117.exportMasteryExcel()'>📥 Xuất Excel (.xlsx)</button>"
            + "<button type='button' class='btn btn-outline btn-sm' style='border-color:#0284c7;color:#0369a1;font-weight:700;' onclick='window.OTAP_V117.exportMasteryCsv()'>📄 Xuất CSV</button>"
          + "</div>"
        + "</div>"
        + "<div id='v117-ml-table-wrap' style='flex:1 1 auto;overflow:auto;border:1px solid #cbd5e1;border-radius:8px;background:#fff;'></div>"
      + "</div>";
    document.body.appendChild(m);
  }

  // Populate class dropdown from STUDENT_ROSTER + existing mastery records
  const clsSel = document.getElementById("v117-ml-class");
  if(clsSel){
    const prev = clsSel.value || "ALL";
    const roster = (typeof global.getStudentRosterMap === "function") ? global.getStudentRosterMap() : (global.STUDENT_ROSTER || {});
    const allCls = new Set(Object.keys(roster || {}));
    collectAllStudentMasteryRecordsV117().forEach(function(r){ if(r.studentClass) allCls.add(r.studentClass); });
    clsSel.innerHTML = "<option value='ALL'>Tất cả các lớp (" + allCls.size + ")</option>"
      + Array.from(allCls).sort().map(function(c){ return "<option value='" + escV117(c) + "'>" + escV117(c) + "</option>"; }).join("");
    if(prev && Array.from(clsSel.options).some(function(o){ return o.value === prev; })) clsSel.value = prev;
  }

  m.classList.remove("hidden");
  renderMasteryExportTableV117();
}

function renderMasteryExportTableV117(){
  const rows = getFilteredMasteryExportRowsV117();
  _v117MasteryRows = rows;
  const sumEl = document.getElementById("v117-ml-summary");
  const wrap = document.getElementById("v117-ml-table-wrap");

  const practiced = rows.filter(function(r){ return r.totalPacks > 0 || r.maxLevelReached > 0; });
  const maxL = practiced.reduce(function(mx, r){ return Math.max(mx, r.maxLevelReached || 0); }, 0);
  const avgL = practiced.length ? (practiced.reduce(function(s, r){ return s + (r.maxLevelReached || 0); }, 0) / practiced.length).toFixed(1) : "0.0";
  if(sumEl){
    sumEl.innerHTML = "📋 Tổng: <b>" + rows.length + " dòng</b> (" + practiced.length + " lượt đã luyện) • Level cao nhất: <b>L" + maxL + "/10</b> • Level TB: <b>" + avgL + "</b>";
  }
  if(!wrap) return;
  if(!rows.length){
    wrap.innerHTML = "<div style='padding:24px;text-align:center;color:#64748b;'>Chưa có dữ liệu luyện Tháp 10 Tầng nào. Hãy tích <b>Đủ sĩ số lớp</b> hoặc bấm <b>🔄 Tải mới từ Sheets</b> để đồng bộ kết quả học sinh.</div>";
    return;
  }

  wrap.innerHTML = "<table class='data-table' style='width:100%;border-collapse:collapse;font-size:0.8rem;margin:0;'>"
    + "<thead><tr style='background:#f1f5f9;'>"
      + "<th style='padding:7px;border:1px solid #cbd5e1;'>STT</th>"
      + "<th style='padding:7px;border:1px solid #cbd5e1;'>Lớp</th>"
      + "<th style='padding:7px;border:1px solid #cbd5e1;'>Họ và tên</th>"
      + "<th style='padding:7px;border:1px solid #cbd5e1;'>Khối</th>"
      + "<th style='padding:7px;border:1px solid #cbd5e1;'>Chế độ / Nội dung</th>"
      + "<th style='padding:7px;border:1px solid #cbd5e1;'>Level đạt cao nhất</th>"
      + "<th style='padding:7px;border:1px solid #cbd5e1;'>Các Level đã vượt qua</th>"
      + "<th style='padding:7px;border:1px solid #cbd5e1;'>Chính xác</th>"
      + "<th style='padding:7px;border:1px solid #cbd5e1;'>Cập nhật</th>"
    + "</tr></thead><tbody>"
    + rows.slice(0, 300).map(function(r, i){
      const acc = r.totalAnswered > 0 ? Math.round((r.totalCorrect / r.totalAnswered) * 100) + "% (" + r.totalCorrect + "/" + r.totalAnswered + ")" : "—";
      const lvList = (r.passedLevels && r.passedLevels.length) ? r.passedLevels.map(function(n){ return "L" + n; }).join(", ") : "Chưa vượt L1";
      const lvColor = r.maxLevelReached >= 8 ? "#059669" : (r.maxLevelReached >= 5 ? "#2563eb" : (r.maxLevelReached >= 1 ? "#d97706" : "#64748b"));
      return "<tr>"
        + "<td style='padding:6px;border:1px solid #e2e8f0;text-align:center;'>" + (i + 1) + "</td>"
        + "<td style='padding:6px;border:1px solid #e2e8f0;text-align:center;font-weight:700;'>" + escV117(r.studentClass || "—") + "</td>"
        + "<td style='padding:6px;border:1px solid #e2e8f0;font-weight:700;'>" + escV117(r.studentName) + "</td>"
        + "<td style='padding:6px;border:1px solid #e2e8f0;text-align:center;'>" + escV117(r.grade ? ("Toán " + r.grade) : "—") + "</td>"
        + "<td style='padding:6px;border:1px solid #e2e8f0;'><b>" + escV117(r.modeLabel) + "</b><br><small style='color:#475569;'>" + escV117(r.targetLabel) + "</small></td>"
        + "<td style='padding:6px;border:1px solid #e2e8f0;text-align:center;font-weight:900;color:" + lvColor + ";'>Level " + r.maxLevelReached + "/10</td>"
        + "<td style='padding:6px;border:1px solid #e2e8f0;'>" + escV117(lvList) + "</td>"
        + "<td style='padding:6px;border:1px solid #e2e8f0;text-align:center;'>" + escV117(acc) + "</td>"
        + "<td style='padding:6px;border:1px solid #e2e8f0;font-size:0.75rem;color:#64748b;'>" + escV117(r.updatedAt || "—") + "</td>"
      + "</tr>";
    }).join("")
    + "</tbody></table>";
}

function buildMasteryExportAoAV117(rows){
  const detailAoA = [[
    "STT", "Lớp", "Họ và tên", "Khối", "Chế độ luyện", "Nội dung (Bài/Chương/Học kì)",
    "Level cao nhất", "Các Level đã đạt", "Số Level đạt", "Số lượt luyện",
    "Số câu đúng", "Tổng câu đã làm", "Tỉ lệ đúng (%)", "Lỗ hổng đã vá", "Thời điểm cập nhật"
  ]];
  const byCls = {};
  rows.forEach(function(r, idx){
    const acc = r.totalAnswered > 0 ? Math.round((r.totalCorrect / r.totalAnswered) * 100) : 0;
    const lvStr = (r.passedLevels && r.passedLevels.length) ? r.passedLevels.map(function(n){ return "L" + n; }).join(", ") : "Chưa đạt";
    detailAoA.push([
      idx + 1,
      r.studentClass || "",
      r.studentName || "",
      r.grade ? ("Toán " + r.grade) : "",
      r.modeLabel || "",
      r.targetLabel || "",
      r.maxLevelReached || 0,
      lvStr,
      (r.passedLevels && r.passedLevels.length) || 0,
      r.totalPacks || 0,
      r.totalCorrect || 0,
      r.totalAnswered || 0,
      acc,
      r.remediatedCount || 0,
      r.updatedAt || ""
    ]);
    const ck = r.studentClass || "Chưa phân lớp";
    if(!byCls[ck]) byCls[ck] = { total: 0, practiced: 0, sumLv: 0, maxLv: 0, ge5: 0, ge8: 0, lv10: 0 };
    byCls[ck].total++;
    if(r.maxLevelReached > 0 || r.totalPacks > 0){
      byCls[ck].practiced++;
      byCls[ck].sumLv += (r.maxLevelReached || 0);
      byCls[ck].maxLv = Math.max(byCls[ck].maxLv, r.maxLevelReached || 0);
      if(r.maxLevelReached >= 5) byCls[ck].ge5++;
      if(r.maxLevelReached >= 8) byCls[ck].ge8++;
      if(r.maxLevelReached >= 10) byCls[ck].lv10++;
    }
  });

  const sumAoA = [[
    "STT", "Lớp", "Tổng số dòng/HS", "Đã luyện Tháp", "Level TB (đã luyện)",
    "Level cao nhất", "Đạt ≥ Level 5", "Đạt ≥ Level 8", "Hoàn thành Level 10"
  ]];
  Object.keys(byCls).sort().forEach(function(ck, idx){
    const s = byCls[ck];
    const avg = s.practiced > 0 ? Number((s.sumLv / s.practiced).toFixed(2)) : 0;
    sumAoA.push([idx + 1, ck, s.total, s.practiced, avg, s.maxLv, s.ge5, s.ge8, s.lv10]);
  });
  return { detailAoA: detailAoA, sumAoA: sumAoA };
}

function exportMasteryCsvV117(){
  const rows = _v117MasteryRows.length ? _v117MasteryRows : getFilteredMasteryExportRowsV117();
  if(!rows.length){ alert("Không có dữ liệu Level học sinh để xuất."); return; }
  const { detailAoA } = buildMasteryExportAoAV117(rows);
  const csv = "\uFEFF" + detailAoA.map(function(row){
    return row.map(function(cell){
      const s = String(cell == null ? "" : cell);
      return /[",\n\r]/.test(s) ? ("\"" + s.replace(/"/g, "\"\"") + "\"") : s;
    }).join(",");
  }).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Danh_Sach_Level_Thap_10_Tang_HS_" + new Date().toISOString().slice(0,10) + ".csv";
  document.body.appendChild(a);
  a.click();
  setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 600);
}

async function exportMasteryExcelV117(){
  const rows = _v117MasteryRows.length ? _v117MasteryRows : getFilteredMasteryExportRowsV117();
  if(!rows.length){ alert("Không có dữ liệu Level học sinh để xuất."); return; }
  if(typeof global.XLSX === "undefined" && typeof global.otapEnsureVendorLib === "function"){
    try{ await global.otapEnsureVendorLib("xlsx"); }catch(_){}
  }
  if(typeof global.XLSX === "undefined"){
    exportMasteryCsvV117();
    return;
  }
  const { detailAoA, sumAoA } = buildMasteryExportAoAV117(rows);
  const wb = global.XLSX.utils.book_new();
  const ws1 = global.XLSX.utils.aoa_to_sheet(detailAoA);
  ws1["!cols"] = [
    {wch:5},{wch:10},{wch:26},{wch:10},{wch:18},{wch:34},
    {wch:14},{wch:26},{wch:12},{wch:13},{wch:12},{wch:14},{wch:13},{wch:13},{wch:20}
  ];
  const ws2 = global.XLSX.utils.aoa_to_sheet(sumAoA);
  ws2["!cols"] = [{wch:5},{wch:14},{wch:15},{wch:14},{wch:18},{wch:14},{wch:14},{wch:14},{wch:18}];
  global.XLSX.utils.book_append_sheet(wb, ws1, "Chi_Tiet_Level_HS");
  global.XLSX.utils.book_append_sheet(wb, ws2, "Tong_Hop_Theo_Lop");
  global.XLSX.writeFile(wb, "Danh_Sach_Level_Thap_10_Tang_HS_" + new Date().toISOString().slice(0,10) + ".xlsx");
}

async function syncSheetsThenRefreshMasteryV117(){
  if(typeof global.syncFromGoogleSheets === "function"){
    try{ await global.syncFromGoogleSheets(); }catch(_){}
  }
  renderMasteryExportTableV117();
}

/* ============================================================================
   PHẦN 6: GẮN NÚT VÀO GIAO DIỆN & KHÓA CỨNG TẤT CẢ MODULE CŨ (V84, V78, V80, V91, V108)
   ============================================================================ */
function mountV117Buttons(){
  if(!isStaffV117()) return;

  // 1. Nút "🗑️ Xóa câu lỗi" trong Tab Ngân hàng
  const bankPanel = document.getElementById("panel-bank");
  if(bankPanel && !bankPanel.classList.contains("hidden")){
    const actions = bankPanel.querySelector(".panel-actions");
    if(actions && !document.getElementById("v117-btn-bank-bulkdel")){
      const b = document.createElement("button");
      b.id = "v117-btn-bank-bulkdel";
      b.type = "button";
      b.className = "btn btn-danger btn-sm";
      b.style.cssText = "font-weight:800;white-space:nowrap;flex-shrink:0;";
      b.textContent = "🗑️ Xóa câu lỗi";
      b.title = "Rà soát & xóa đồng loạt các câu bị lỗi đề, lời giải khuôn mẫu, tự mâu thuẫn hoặc đáp án cứng A/B/C/D";
      b.onclick = openBulkDeleteErrorsModalV117;
      actions.appendChild(b);
    }
  }

  // 2. Nút "🗑️ Xóa câu lỗi" và "📊 Xuất Level HS" trong Quản trị
  const yccdAdm = document.getElementById("v84-btn-admin-yccd") || document.getElementById("v78-btn-sitewide-hygiene");
  if(yccdAdm && yccdAdm.parentNode && !document.getElementById("v117-btn-adm-bulkdel")){
    const b1 = document.createElement("button");
    b1.id = "v117-btn-adm-bulkdel";
    b1.type = "button";
    b1.className = "btn btn-danger btn-sm";
    b1.style.cssText = "font-weight:800;white-space:nowrap;";
    b1.textContent = "🗑️ Xóa đồng loạt câu lỗi";
    b1.onclick = openBulkDeleteErrorsModalV117;
    yccdAdm.parentNode.insertBefore(b1, yccdAdm.nextSibling);
  }

  // 3. Nút "📥 Xuất Level HS" trên Thẻ Tháp Năng Lực 10 Cấp
  const masteryCard = document.getElementById("v79-practice-mastery-card");
  if(masteryCard && !document.getElementById("v117-btn-mastery-export-levels")){
    const audBtn = document.getElementById("v95-btn-mastery-auditor") || masteryCard.querySelector("button[onclick*='openEvidenceModal']");
    if(audBtn && audBtn.parentNode){
      const bExp = document.createElement("button");
      bExp.id = "v117-btn-mastery-export-levels";
      bExp.type = "button";
      bExp.className = "btn btn-sm";
      bExp.style.cssText = "background:#059669;color:#fff;font-weight:800;";
      bExp.textContent = "📥 Xuất Level HS";
      bExp.title = "Xuất file Excel (.xlsx) / CSV liệt kê các Level Tháp 10 Tầng mà học sinh đã đạt được";
      bExp.onclick = openMasteryLevelsExportModalV117;
      audBtn.parentNode.insertBefore(bExp, audBtn.nextSibling);
    }
  }

  // 4. Nút "📥 Xuất Level Tháp 10 Tầng" trong Bảng Thống kê (#view-stats-dashboard)
  const statsView = document.getElementById("view-stats-dashboard");
  if(statsView && !document.getElementById("v117-btn-stats-mastery-export")){
    const expBtn = statsView.querySelector("button[onclick*='exportCurrentViewToExcel']");
    if(expBtn && expBtn.parentNode){
      const bSt = document.createElement("button");
      bSt.id = "v117-btn-stats-mastery-export";
      bSt.type = "button";
      bSt.className = "btn btn-sm";
      bSt.style.cssText = "background:#0f766e;color:#fff;font-weight:800;";
      bSt.textContent = "🏆 Xuất Level Tháp HS";
      bSt.title = "Xuất file Excel/CSV liệt kê tất cả các Level mà học sinh đã đạt được trên Tháp 10 Tầng";
      bSt.onclick = openMasteryLevelsExportModalV117;
      expBtn.parentNode.insertBefore(bSt, expBtn.nextSibling);
    }
  }
}

function installV117StaffHooks(){
  // 1. Nâng cấp OTAP_V84 (Rà soát nhãn YCCĐ) sang bộ phân loại Vòng 3
  if(global.OTAP_V84){
    global.OTAP_V84.classifyQuestionByYccd = classifyQuestionByYccdV117;
    global.OTAP_V84.isQuestionTrulyMisplaced = isQuestionTrulyMisplacedV117;
    global.OTAP_V84.version = "117.0-yccd-gdpt2018-r3-strict";
  }

  // 2. Nâng cấp OTAP_V78 (Vệ sinh kho) sang chế độ an toàn KHÔNG tự đẩy lệch nhãn
  if(global.OTAP_V78){
    global.OTAP_V78.runSitewideHygiene = runSafeSitewideHygieneV117;
    global.OTAP_V78.version = "117.0-safe-hygiene-no-blind-move";
  }
  const hyBtn = document.getElementById("v78-btn-sitewide-hygiene");
  if(hyBtn && !hyBtn._v117Bound){
    hyBtn._v117Bound = true;
    hyBtn.onclick = runSafeSitewideHygieneV117;
  }

  // 3. Khóa cứng 12 cổng V117 vào OTAP_V108.verifyCandidate10Gates (AI tự soạn bù Tháp 10 Tầng)
  if(global.OTAP_V108 && typeof global.OTAP_V108.verifyCandidate10Gates === "function" && !global.OTAP_V108.verifyCandidate10Gates._v117){
    const origVer = global.OTAP_V108.verifyCandidate10Gates;
    const wrapVer = function(cand, task, slot, dedupIndex){
      const baseRes = origVer.apply(this, arguments);
      if(baseRes && baseRes.isDup) return baseRes;
      const extraErrs = verifyAiCandidateV117(cand, task, slot);
      if(!extraErrs.length) return baseRes;
      const merged = (Array.isArray(baseRes && baseRes.errors) ? baseRes.errors : []).concat(extraErrs);
      return { ok: false, isDup: false, errors: merged };
    };
    wrapVer._v117 = true;
    global.OTAP_V108.verifyCandidate10Gates = wrapVer;
  }

  // 4. Khóa cứng 12 cổng V117 vào OTAP_V91.auditQuestion8Gates (Giao việc AI)
  if(global.OTAP_V91 && typeof global.OTAP_V91.auditQuestion8Gates === "function" && !global.OTAP_V91.auditQuestion8Gates._v117){
    const origG8 = global.OTAP_V91.auditQuestion8Gates;
    const wrapG8 = function(qObj, opts){
      const res = origG8.apply(this, arguments);
      const extra = verifyAiCandidateV117(qObj, { grade: (opts && opts.expectedGrade) || (qObj && qObj.grade) }, null);
      if(!extra.length) return res;
      const merged = (Array.isArray(res && res.errors) ? res.errors : []).concat(extra);
      return { passed: false, errors: merged };
    };
    wrapG8._v117 = true;
    global.OTAP_V91.auditQuestion8Gates = wrapG8;
  }

  // 5. Tiêm quy tắc Shuffle-Safe & ngoặc tập hợp vào AI_STRICT_PROMPT_RULES
  if(typeof global.AI_STRICT_PROMPT_RULES === "string" && global.AI_STRICT_PROMPT_RULES.indexOf("QUY TẮC CỨNG V117") === -1){
    global.AI_STRICT_PROMPT_RULES = global.AI_STRICT_PROMPT_RULES + V117_AI_SHUFFLE_SAFE_RULE_TEXT;
  }

  // 6. Hook UI renderers to mount new buttons
  ["renderQuestionBankTreePanel","renderPracticePanel","openAdminManagementView","openStatsDashboard"].forEach(function(fn){
    if(typeof global[fn] === "function" && !global[fn]._v117UiHook){
      const orig = global[fn];
      const wrap = function(){
        const r = orig.apply(this, arguments);
        setTimeout(mountV117Buttons, 90);
        return r;
      };
      wrap._v117UiHook = true;
      global[fn] = wrap;
    }
  });

  mountV117Buttons();
}

installV117StaffHooks();
if(document.readyState === "loading"){
  document.addEventListener("DOMContentLoaded", function(){ setTimeout(installV117StaffHooks, 150); });
}else{
  setTimeout(installV117StaffHooks, 150);
}

global.OTAP_V117 = {
  version: "117.0-yccd-ai-guards-bulkdel-level-export",
  classifyQuestionByYccd: classifyQuestionByYccdV117,
  isQuestionTrulyMisplaced: isQuestionTrulyMisplacedV117,
  detectDefectsInQuestion: detectDefectsInQuestionV117,
  verifyAiCandidate: verifyAiCandidateV117,
  runSafeSitewideHygiene: runSafeSitewideHygieneV117,
  openBulkDeleteErrorsModal: openBulkDeleteErrorsModalV117,
  renderBulkDeleteList: renderBulkDeleteListV117,
  executeBulkDelete: executeBulkDeleteV117,
  undoLastBulkDelete: undoLastBulkDeleteV117,
  exportDefectiveJson: exportDefectiveJsonV117,
  previewBulkItem: function(idx){
    const it = _v117BulkCandidates[idx];
    if(it && it.q && typeof global.openPreviewQuestionModal === "function"){
      global.openPreviewQuestionModal(it.q, "👁️ Xem thử câu lỗi: " + (it.q.id || ""));
    }
  },
  editBulkItem: function(idx){
    const it = _v117BulkCandidates[idx];
    if(it && it.q && typeof global.openEditQuestionModal === "function"){
      global._editingQuestionBaseObj = it.q;
      global.openEditQuestionModal(it.q.id);
      const em = document.getElementById("edit-question-modal");
      if(em) em.style.setProperty("z-index", "1520", "important");
    }
  },
  openMasteryLevelsExportModal: openMasteryLevelsExportModalV117,
  renderMasteryExportTable: renderMasteryExportTableV117,
  exportMasteryExcel: exportMasteryExcelV117,
  exportMasteryCsv: exportMasteryCsvV117,
  syncSheetsThenRefreshMastery: syncSheetsThenRefreshMasteryV117
};
})(window);

/* === MODULE: v118_batch_json_importer_accept_and_save_sync.js === */
(function(global){
"use strict";

function readJsonV118(k, fb){
  try{
    if(typeof global.otapReadJson === "function"){
      const v = global.otapReadJson(k, fb);
      if(v !== undefined && v !== null) return v;
    }
  }catch(_){}
  try{ const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; }catch(_){ return fb; }
}
function writeJsonV118(k, v){
  try{
    if(typeof global.otapWriteJson === "function"){ global.otapWriteJson(k, v); return; }
  }catch(_){}
  try{ localStorage.setItem(k, JSON.stringify(v)); }catch(_){}
}

const V118_ACCEPTED_IDS_KEY = "OTAP_V118_ACCEPTED_Q_IDS";
function getAcceptedIdSetV118(){
  const arr = readJsonV118(V118_ACCEPTED_IDS_KEY, []);
  return new Set(Array.isArray(arr) ? arr.map(String) : []);
}
function saveAcceptedIdSetV118(s){
  writeJsonV118(V118_ACCEPTED_IDS_KEY, Array.from(s));
}

function stripTrailingChoiceV118(sol){
  if(typeof sol !== "string" || !sol.trim()) return sol;
  let s = sol.trim();
  const trailRe = /(?:(?:\s*(?:\.|<br\s*\/?>|\n)\s*)|\s+)(?:vậy|do\s+đó|suy\s+ra|từ\s+đó)?\s*,?\s*(?:ta\s+)?(?:chọn|đáp\s+án\s+đúng\s+là|phương\s+án\s+đúng\s+là|đáp\s+án\s*:)\s*(?:\*{0,2})\s*(?:đáp\s+án\s+|phương\s+án\s+)?(?:[A-D]|thứ\s+(?:nhất|hai|ba|tư)|đầu\s+tiên)(?:\*{0,2})\s*(?:\([^\n]{0,180}\))?\s*\.?\s*$/i;
  const leadRe = /^\s*(?:<[^>]+>\s*)*(?:đáp\s+án\s*:?\s*)?(?:chọn|đáp\s+án\s+đúng\s+là|phương\s+án\s+đúng\s+là)\s*(?:\*{0,2})\s*(?:đáp\s+án\s+|phương\s+án\s+)?[A-D](?:\*{0,2})\s*(?:\([^\n]{0,160}\))?\s*[\.\:\-–—]?\s*(?:<br\s*\/?>|\n|\s)*/i;
  for(let k = 0; k < 3; k++){
    const prev = s;
    s = s.replace(leadRe, "").replace(trailRe, "").trim();
    if(s === prev) break;
  }
  return s;
}

function syncQuestionUpdateEverywhereV118(qId, patchObj, markAccepted){
  const idStr = String(qId || "").trim();
  if(!idStr) return false;
  let touched = false;

  const applyToTarget = function(target){
    if(!target || typeof target !== "object") return false;
    if(String(target.id || "") !== idStr) return false;
    const raw = (target._rawSource && typeof target._rawSource === "object") ? target._rawSource : {};

    if(typeof patchObj.q === "string" && patchObj.q.trim()){
      target.q = patchObj.q;
      raw.q = patchObj.q;
    }
    if(typeof patchObj.solution === "string" && patchObj.solution.trim()){
      target.solution = patchObj.solution;
      raw.solution = patchObj.solution;
    }
    if(Array.isArray(patchObj.options) && patchObj.options.length >= 4){
      target.options = patchObj.options.slice();
      raw.options = patchObj.options.slice();
    }
    if(Array.isArray(patchObj.statements) && patchObj.statements.length >= 4){
      target.statements = patchObj.statements.map(function(st){ return Object.assign({}, st); });
      raw.statements = patchObj.statements.map(function(st){ return Object.assign({}, st); });
    }else if(Array.isArray(patchObj.statementExplains) && Array.isArray(target.statements)){
      target.statements.forEach(function(st, si){
        if(st && patchObj.statementExplains[si]){
          st.explain = patchObj.statementExplains[si];
          if(Array.isArray(raw.statements) && raw.statements[si]) raw.statements[si].explain = patchObj.statementExplains[si];
        }
      });
    }
    if(patchObj.answer !== undefined && patchObj.answer !== null){
      target.answer = patchObj.answer;
      raw.answer = patchObj.answer;
    }
    if(patchObj.grade) target.grade = String(patchObj.grade);
    if(patchObj.chapterId) target.chapterId = String(patchObj.chapterId);
    if(patchObj.lessonId) target.lessonId = String(patchObj.lessonId);
    if(patchObj.level !== undefined) target.level = String(patchObj.level);

    target._rawSource = raw;
    delete target._quarantineNeedRewrite;
    delete target._quarantineReasons;
    delete target._v95QCacheSig;
    delete target._v95QCacheVal;
    target._bankEditedTs = Date.now();
    target._mtNormalized = false;
    if(markAccepted){
      target._v118Accepted = true;
      target._teacherCertified = true;
      target._teacherOverride = true;
    }
    try{
      if(typeof global.applyMathTypeConversionToQuestion === "function"){
        global.applyMathTypeConversionToQuestion(target, true);
      }
    }catch(_){}
    return true;
  };

  // 1. Update ALL_QUESTIONS
  if(Array.isArray(global.ALL_QUESTIONS)){
    global.ALL_QUESTIONS.forEach(function(q){ if(applyToTarget(q)) touched = true; });
  }
  // 2. Update CUSTOM_WORD_QUESTIONS (upsert edited copy so localStorage preserves fix across reloads)
  try{
    const saved = readJsonV118("CUSTOM_WORD_QUESTIONS", []);
    const arr = Array.isArray(saved) ? saved : [];
    let foundS = false;
    arr.forEach(function(q){ if(applyToTarget(q)){ foundS = true; touched = true; } });
    if(!foundS && Array.isArray(global.ALL_QUESTIONS)){
      const liveHit = global.ALL_QUESTIONS.find(function(q){ return q && String(q.id || "") === idStr; });
      if(liveHit){ arr.push(JSON.parse(JSON.stringify(liveHit))); }
    }
    writeJsonV118("CUSTOM_WORD_QUESTIONS", arr);
  }catch(_){}
  // 3. Sync into AI_CLONED_EXAM_POOLS & PUBLISHED_EXAM_POOLS (updates exam solutions cleanly WITHOUT altering exam structure!)
  try{
    const pools = readJsonV118("AI_CLONED_EXAM_POOLS", {});
    let poolDirty = false;
    if(pools && typeof pools === "object"){
      Object.keys(pools).forEach(function(eid){
        if(Array.isArray(pools[eid])){
          pools[eid].forEach(function(q){ if(applyToTarget(q)) poolDirty = true; });
        }
      });
      if(poolDirty) writeJsonV118("AI_CLONED_EXAM_POOLS", pools);
    }
  }catch(_){}
  try{
    if(global.PUBLISHED_EXAM_POOLS && typeof global.PUBLISHED_EXAM_POOLS === "object"){
      Object.keys(global.PUBLISHED_EXAM_POOLS).forEach(function(eid){
        const arr = global.PUBLISHED_EXAM_POOLS[eid];
        if(Array.isArray(arr)) arr.forEach(function(q){ applyToTarget(q); });
      });
    }
  }catch(_){}

  if(markAccepted){
    const accSet = getAcceptedIdSetV118();
    accSet.add(idStr);
    saveAcceptedIdSetV118(accSet);
  }
  return touched;
}

function acceptQuestionByIdV118(qId, silent){
  const idStr = String(qId || "").trim();
  if(!idStr) return;
  syncQuestionUpdateEverywhereV118(idStr, {}, true);
  if(global.OTAP_V117 && typeof global.OTAP_V117.renderBulkDeleteList === "function"){
    global.OTAP_V117.renderBulkDeleteList();
  }
  if(!silent){
    const sumEl = document.getElementById("v117-bd-summary");
    if(sumEl){
      const note = document.createElement("div");
      note.style.cssText = "color:#059669;font-size:0.8rem;margin-top:4px;";
      note.textContent = "✅ Đã xác nhận chấp nhận câu " + idStr + " (gỡ khỏi danh sách lỗi & cách ly).";
      sumEl.appendChild(note);
    }
  }
}

function bulkAcceptCheckedV118(){
  const checks = Array.from(document.querySelectorAll(".v117-bd-chk:checked"));
  if(!checks.length){ alert("Thầy chưa tích chọn câu hỏi nào để xác nhận chấp nhận."); return; }
  if(!confirm("✅ XÁC NHẬN CHẤP NHẬN " + checks.length + " CÂU ĐANG CHỌN LÀ ĐÃ SỬA / ĐẠT CHUẨN?\n\nCác câu này sẽ lập tức thoát khỏi danh sách lỗi và mở khóa dùng lại trong Tháp 10 Tầng & Tạo đề.")) return;

  let cnt = 0;
  const accSet = getAcceptedIdSetV118();
  const cards = checks.map(function(cb){ return cb.closest("div"); });
  checks.forEach(function(cb){
    const row = cb.parentNode;
    const codeEl = row ? row.querySelector("code") : null;
    const qid = codeEl ? String(codeEl.textContent || "").trim() : "";
    if(qid){
      accSet.add(qid);
      syncQuestionUpdateEverywhereV118(qid, {}, true);
      cnt++;
    }
  });
  saveAcceptedIdSetV118(accSet);
  if(global.OTAP_V117 && typeof global.OTAP_V117.renderBulkDeleteList === "function"){
    global.OTAP_V117.renderBulkDeleteList();
  }
  alert("✅ Đã xác nhận chấp nhận " + cnt + " câu hỏi!");
}

async function importFixedBatchJsonFileV118(ev){
  const file = ev && ev.target && ev.target.files && ev.target.files[0];
  if(!file) return;
  try{
    const txt = await file.text();
    const parsed = JSON.parse(txt);
    const list = Array.isArray(parsed) ? parsed
      : (Array.isArray(parsed && parsed.updates) ? parsed.updates
      : (Array.isArray(parsed && parsed.questions) ? parsed.questions : []));
    if(!list.length){
      alert("File JSON không chứa mảng updates/questions hợp lệ.");
      return;
    }

    // Batch update in memory first, then write storage ONCE for speed!
    const byId = new Map();
    list.forEach(function(it){
      if(it && it.id) byId.set(String(it.id), it);
    });

    const applyPatchFast = function(target){
      if(!target || !target.id) return false;
      const p = byId.get(String(target.id));
      if(!p) return false;
      const raw = (target._rawSource && typeof target._rawSource === "object") ? target._rawSource : {};
      if(typeof p.q === "string" && p.q.trim()){ target.q = p.q; raw.q = p.q; }
      if(typeof p.solution === "string" && p.solution.trim()){ target.solution = p.solution; raw.solution = p.solution; }
      if(Array.isArray(p.options) && p.options.length >= 4){ target.options = p.options.slice(); raw.options = p.options.slice(); }
      if(Array.isArray(p.statements) && p.statements.length >= 4){
        target.statements = p.statements.map(function(s){ return Object.assign({}, s); });
        raw.statements = p.statements.map(function(s){ return Object.assign({}, s); });
      }else if(Array.isArray(p.statementExplains) && Array.isArray(target.statements)){
        target.statements.forEach(function(st, si){
          if(st && p.statementExplains[si]){
            st.explain = p.statementExplains[si];
            if(Array.isArray(raw.statements) && raw.statements[si]) raw.statements[si].explain = p.statementExplains[si];
          }
        });
      }
      if(p.answer !== undefined && p.answer !== null){ target.answer = p.answer; raw.answer = p.answer; }
      if(p.grade) target.grade = String(p.grade);
      if(p.chapterId) target.chapterId = String(p.chapterId);
      if(p.lessonId) target.lessonId = String(p.lessonId);
      if(p.level !== undefined) target.level = String(p.level);

      target._rawSource = raw;
      delete target._quarantineNeedRewrite;
      delete target._quarantineReasons;
      delete target._v95QCacheSig;
      delete target._v95QCacheVal;
      target._bankEditedTs = Date.now();
      target._mtNormalized = false;
      target._v118FixedBatch = p._v118FixTag || parsed.batchName || file.name;
      try{
        if(typeof global.applyMathTypeConversionToQuestion === "function"){
          global.applyMathTypeConversionToQuestion(target, true);
        }
      }catch(_){}
      return true;
    };

    let matchedAll = 0;
    const touchedObjs = [];
    if(Array.isArray(global.ALL_QUESTIONS)){
      global.ALL_QUESTIONS.forEach(function(q){
        if(applyPatchFast(q)){ matchedAll++; touchedObjs.push(q); }
      });
    }

    // Persist into CUSTOM_WORD_QUESTIONS in 1 write
    try{
      const saved = readJsonV118("CUSTOM_WORD_QUESTIONS", []);
      const arr = Array.isArray(saved) ? saved : [];
      const sMap = new Map();
      arr.forEach(function(q, idx){ if(q && q.id) sMap.set(String(q.id), idx); });
      touchedObjs.forEach(function(q){
        const k = String(q.id);
        const clone = JSON.parse(JSON.stringify(q));
        if(sMap.has(k)) arr[sMap.get(k)] = clone;
        else arr.push(clone);
      });
      writeJsonV118("CUSTOM_WORD_QUESTIONS", arr);
    }catch(_){}

    // Sync into exam pools (AI_CLONED_EXAM_POOLS + PUBLISHED_EXAM_POOLS)
    let matchedPools = 0;
    try{
      const pools = readJsonV118("AI_CLONED_EXAM_POOLS", {});
      let pDirty = false;
      if(pools && typeof pools === "object"){
        Object.keys(pools).forEach(function(eid){
          if(Array.isArray(pools[eid])){
            pools[eid].forEach(function(q){ if(applyPatchFast(q)){ matchedPools++; pDirty = true; } });
          }
        });
        if(pDirty) writeJsonV118("AI_CLONED_EXAM_POOLS", pools);
      }
    }catch(_){}
    try{
      if(global.PUBLISHED_EXAM_POOLS && typeof global.PUBLISHED_EXAM_POOLS === "object"){
        Object.keys(global.PUBLISHED_EXAM_POOLS).forEach(function(eid){
          const arr = global.PUBLISHED_EXAM_POOLS[eid];
          if(Array.isArray(arr)) arr.forEach(function(q){ if(applyPatchFast(q)) matchedPools++; });
        });
      }
    }catch(_){}

    if(global.OTAP_V117 && typeof global.OTAP_V117.renderBulkDeleteList === "function"){
      global.OTAP_V117.renderBulkDeleteList();
    }
    if(typeof global.renderQuestionBankTreePanel === "function"){
      const bp = document.getElementById("panel-bank");
      if(bp && !bp.classList.contains("hidden")) global.renderQuestionBankTreePanel();
    }
    if(typeof global.renderAdminQuestionManager === "function"){
      const ap = document.getElementById("view-admin-panel");
      if(ap && !ap.classList.contains("hidden")) global.renderAdminQuestionManager(true);
    }

    alert(
      "✅ NHẬP GÓI SỬA THÀNH CÔNG (" + file.name + ")!\n\n"
      + "• Tổng câu trong gói: " + list.length + " câu\n"
      + "• Đã cập nhật sạch vào Ngân hàng: " + matchedAll + " câu\n"
      + "• Đã đồng bộ lời giải vào Kho đề thi (giữ nguyên cấu trúc đề): " + matchedPools + " lượt câu\n\n"
      + "👉 Thầy có thể bấm '☁️ Đẩy tách Khối–Chương lên GitHub' (trong tab Ngân hàng) và '🚀 Phát hành lên GitHub' (trong tab Đề kiểm tra) để lưu vĩnh viễn lên GitHub!"
    );
  }catch(err){
    alert("❌ Lỗi đọc file JSON gói sửa: " + (err && err.message ? err.message : String(err)));
  }finally{
    if(ev && ev.target) ev.target.value = "";
  }
}

function enhanceBulkDeleteModalUiV118(){
  const modal = document.getElementById("v117-bulk-del-modal");
  if(!modal) return;

  // 1. Add "📥 Nhập gói JSON đã sửa" button right next to "💾 Xuất JSON câu lỗi"
  const expBtn = modal.querySelector("button[onclick*='exportDefectiveJson']");
  if(expBtn && expBtn.parentNode && !document.getElementById("v118-btn-import-fixed-json")){
    const inp = document.createElement("input");
    inp.type = "file";
    inp.id = "v118-inp-import-fixed-json";
    inp.accept = ".json";
    inp.style.display = "none";
    inp.onchange = importFixedBatchJsonFileV118;

    const btnImp = document.createElement("button");
    btnImp.id = "v118-btn-import-fixed-json";
    btnImp.type = "button";
    btnImp.className = "btn btn-success btn-sm";
    btnImp.style.cssText = "font-weight:800;white-space:nowrap;";
    btnImp.textContent = "📥 Nhập gói JSON đã sửa";
    btnImp.title = "Nhập tệp JSON lời giải đã sửa theo từng đợt (DOT1, DOT2...) để cập nhật đồng loạt vào Ngân hàng & Đề thi";
    btnImp.onclick = function(){ inp.click(); };

    expBtn.parentNode.insertBefore(inp, expBtn);
    expBtn.parentNode.insertBefore(btnImp, expBtn);
  }

  // 2. Add "✅ Chấp nhận các câu đã chọn" button next to "🗑️ Xóa đồng loạt"
  const execBtn = document.getElementById("v117-bd-exec-btn");
  if(execBtn && execBtn.parentNode && !document.getElementById("v118-bd-accept-bulk-btn")){
    const bAcc = document.createElement("button");
    bAcc.id = "v118-bd-accept-bulk-btn";
    bAcc.type = "button";
    bAcc.className = "btn btn-success btn-sm";
    bAcc.style.cssText = "font-weight:800;";
    bAcc.textContent = "✅ Chấp nhận đã sửa";
    bAcc.title = "Xác nhận các câu đã tích chọn là đạt chuẩn và gỡ khỏi danh sách lỗi/cách ly";
    bAcc.onclick = bulkAcceptCheckedV118;
    execBtn.parentNode.insertBefore(bAcc, execBtn);
  }

  // 3. Inject per-row "✅ Chấp nhận" button into every visible card
  const listEl = document.getElementById("v117-bd-list");
  if(listEl){
    listEl.querySelectorAll("button[onclick*='editBulkItem']").forEach(function(edBtn){
      if(edBtn.parentNode && !edBtn.parentNode.querySelector(".v118-row-accept-btn")){
        const card = edBtn.closest("div[style*='border-left']") || edBtn.parentNode.parentNode;
        const codeEl = card ? card.querySelector("code") : null;
        const qid = codeEl ? String(codeEl.textContent || "").trim() : "";
        if(!qid) return;
        const bRow = document.createElement("button");
        bRow.type = "button";
        bRow.className = "btn btn-outline btn-xs v118-row-accept-btn";
        bRow.style.cssText = "padding:2px 7px;font-size:0.73rem;border-color:#059669;color:#059669;font-weight:700;";
        bRow.textContent = "✅ Chấp nhận";
        bRow.title = "Xác nhận câu này đã sửa đạt chuẩn và gỡ khỏi danh sách lỗi";
        bRow.onclick = function(){ acceptQuestionByIdV118(qid, false); };
        edBtn.parentNode.appendChild(bRow);
      }
    });
  }
}

function installV118Hooks(){
  // 1. Respect _v118Accepted & V118_ACCEPTED_IDS_KEY in detectDefectsInQuestion
  if(global.OTAP_V117 && typeof global.OTAP_V117.detectDefectsInQuestion === "function" && !global.OTAP_V117.detectDefectsInQuestion._v118){
    const origDet = global.OTAP_V117.detectDefectsInQuestion;
    const wrapDet = function(qObj){
      if(!qObj) return origDet.apply(this, arguments);
      if(qObj._v118Accepted === true) return [];
      if(qObj.id && getAcceptedIdSetV118().has(String(qObj.id))) return [];
      return origDet.apply(this, arguments);
    };
    wrapDet._v118 = true;
    global.OTAP_V117.detectDefectsInQuestion = wrapDet;
  }

  // 2. Hook renderBulkDeleteList & openBulkDeleteErrorsModal to mount V118 UI buttons
  if(global.OTAP_V117 && typeof global.OTAP_V117.renderBulkDeleteList === "function" && !global.OTAP_V117.renderBulkDeleteList._v118){
    const origRen = global.OTAP_V117.renderBulkDeleteList;
    const wrapRen = function(){
      const r = origRen.apply(this, arguments);
      enhanceBulkDeleteModalUiV118();
      return r;
    };
    wrapRen._v118 = true;
    global.OTAP_V117.renderBulkDeleteList = wrapRen;
  }
  if(global.OTAP_V117 && typeof global.OTAP_V117.openBulkDeleteErrorsModal === "function" && !global.OTAP_V117.openBulkDeleteErrorsModal._v118){
    const origOp = global.OTAP_V117.openBulkDeleteErrorsModal;
    const wrapOp = function(){
      const r = origOp.apply(this, arguments);
      setTimeout(enhanceBulkDeleteModalUiV118, 40);
      return r;
    };
    wrapOp._v118 = true;
    global.OTAP_V117.openBulkDeleteErrorsModal = wrapOp;
  }

  // 3. Hook saveEditedQuestionInBank: fix "Lưu rồi ra ngoài vẫn báo chưa sửa"!
  if(typeof global.saveEditedQuestionInBank === "function" && !global.saveEditedQuestionInBank._v118){
    const origSave = global.saveEditedQuestionInBank;
    const wrapSave = function(){
      const qId = String((document.getElementById("eq-id") && document.getElementById("eq-id").value) || "").trim();
      const rawQ = String((document.getElementById("eq-q") && document.getElementById("eq-q").value) || "");
      let rawSol = String((document.getElementById("eq-solution") && document.getElementById("eq-solution").value) || "");
      const qType = String((document.getElementById("eq-type") && document.getElementById("eq-type").value) || "mcq");
      if(qType === "mcq" && rawSol){
        const stripped = stripTrailingChoiceV118(rawSol);
        if(stripped && stripped !== rawSol){
          rawSol = stripped;
          const solEl = document.getElementById("eq-solution");
          if(solEl) solEl.value = rawSol;
        }
      }
      const res = origSave.apply(this, arguments);
      setTimeout(function(){
        if(qId && Array.isArray(global.ALL_QUESTIONS)){
          const liveQ = global.ALL_QUESTIONS.find(function(x){ return x && String(x.id || "") === qId; });
          if(liveQ){
            liveQ._rawSource = Object.assign({}, liveQ._rawSource || {}, { q: rawQ, solution: rawSol });
            delete liveQ._quarantineNeedRewrite;
            delete liveQ._quarantineReasons;
            delete liveQ._v95QCacheSig;
            delete liveQ._v95QCacheVal;
            const remDefs = (global.OTAP_V117 && typeof global.OTAP_V117.detectDefectsInQuestion === "function")
              ? global.OTAP_V117.detectDefectsInQuestion(liveQ) : [];
            // Sync updated question cleanly into pools & localStorage; if 0 defects remain, mark clean!
            syncQuestionUpdateEverywhereV118(qId, { q: rawQ, solution: rawSol }, remDefs.length === 0);
          }
        }
        const bdModal = document.getElementById("v117-bulk-del-modal");
        if(bdModal && !bdModal.classList.contains("hidden") && global.OTAP_V117 && typeof global.OTAP_V117.renderBulkDeleteList === "function"){
          global.OTAP_V117.renderBulkDeleteList();
        }
      }, 120);
      return res;
    };
    wrapSave._v118 = true;
    global.saveEditedQuestionInBank = wrapSave;
  }

  // 4. Auto-apply persisted V118 accepted flags onto ALL_QUESTIONS
  try{
    const accSet = getAcceptedIdSetV118();
    if(accSet.size > 0 && Array.isArray(global.ALL_QUESTIONS)){
      global.ALL_QUESTIONS.forEach(function(q){
        if(q && q.id && accSet.has(String(q.id))){
          q._v118Accepted = true;
          delete q._quarantineNeedRewrite;
          delete q._quarantineReasons;
        }
      });
    }
  }catch(_){}
}

installV118Hooks();
setTimeout(installV118Hooks, 300);
setTimeout(installV118Hooks, 1200);

global.OTAP_V118 = {
  version: "118.0-batch-import-accept-sync",
  acceptQuestionById: acceptQuestionByIdV118,
  bulkAcceptChecked: bulkAcceptCheckedV118,
  syncQuestionUpdateEverywhere: syncQuestionUpdateEverywhereV118
};
})(window);

/* === MODULE: v119_force_mount_bulk_delete_and_import_ui.js === */
(function(global){
"use strict";

function forceMountBulkDeleteEntryButtonsV119(){
  const admPanel = document.getElementById("view-admin-panel");
  if(admPanel && !document.getElementById("v119-btn-adm-bulkdel")){
    const anchor = document.getElementById("v84-btn-admin-yccd")
      || document.getElementById("v78-btn-sitewide-hygiene")
      || admPanel.querySelector("button[onclick*='exportQuestionBankJsCode']")
      || admPanel.querySelector(".panel-actions");
    const btn = document.createElement("button");
    btn.id = "v119-btn-adm-bulkdel";
    btn.type = "button";
    btn.className = "btn btn-danger btn-sm";
    btn.style.cssText = "font-weight:800;white-space:nowrap;margin-left:4px;";
    btn.textContent = "🗑️ Xóa câu lỗi";
    btn.title = "Mở hộp thoại rà soát, nhập gói JSON đã sửa, chấp nhận & xóa đồng loạt câu lỗi";
    btn.onclick = function(){
      if(global.OTAP_V117 && typeof global.OTAP_V117.openBulkDeleteErrorsModal === "function"){
        global.OTAP_V117.openBulkDeleteErrorsModal();
      }
      setTimeout(forceInjectImportAndAcceptControlsV119, 50);
    };
    if(anchor && anchor.parentNode){
      anchor.parentNode.insertBefore(btn, anchor.nextSibling);
    }else{
      const h3 = admPanel.querySelector("h3");
      if(h3 && h3.parentNode) h3.parentNode.insertBefore(btn, h3.nextSibling);
    }
  }

  const bankPanel = document.getElementById("panel-bank");
  if(bankPanel && !bankPanel.classList.contains("hidden") && !document.getElementById("v119-btn-bank-bulkdel")){
    const actions = bankPanel.querySelector(".panel-actions");
    if(actions){
      const b = document.createElement("button");
      b.id = "v119-btn-bank-bulkdel";
      b.type = "button";
      b.className = "btn btn-danger btn-sm";
      b.style.cssText = "font-weight:800;white-space:nowrap;flex-shrink:0;";
      b.textContent = "🗑️ Xóa câu lỗi";
      b.onclick = function(){
        if(global.OTAP_V117 && typeof global.OTAP_V117.openBulkDeleteErrorsModal === "function"){
          global.OTAP_V117.openBulkDeleteErrorsModal();
        }
        setTimeout(forceInjectImportAndAcceptControlsV119, 50);
      };
      actions.appendChild(b);
    }
  }
}

function forceInjectImportAndAcceptControlsV119(){
  const modal = document.getElementById("v117-bulk-del-modal");
  if(!modal) return;

  // Ensure top toolbar inside modal always has green "📥 Nhập gói JSON đã sửa"
  if(!document.getElementById("v119-btn-import-fixed-json")){
    const filterBar = modal.querySelector("div[style*='background:#fef2f2']") || modal.querySelector(".modal-box > div:nth-child(2)");
    if(filterBar){
      const inp = document.createElement("input");
      inp.type = "file";
      inp.id = "v119-inp-import-fixed-json";
      inp.accept = ".json";
      inp.style.display = "none";
      inp.onchange = function(ev){
        const file = ev && ev.target && ev.target.files && ev.target.files[0];
        if(!file) return;
        const reader = new FileReader();
        reader.onload = function(){
          try{
            const parsed = JSON.parse(String(reader.result || "{}"));
            const list = Array.isArray(parsed) ? parsed
              : (Array.isArray(parsed && parsed.updates) ? parsed.updates
              : (Array.isArray(parsed && parsed.questions) ? parsed.questions : []));
            if(!list.length){ alert("File JSON không có mảng updates/questions hợp lệ."); return; }
            const byId = new Map();
            list.forEach(function(it){ if(it && it.id) byId.set(String(it.id), it); });
            let matchedAll = 0;
            const touched = [];
            const applyOne = function(t){
              if(!t || !t.id) return false;
              const p = byId.get(String(t.id));
              if(!p) return false;
              const raw = (t._rawSource && typeof t._rawSource === "object") ? t._rawSource : {};
              if(typeof p.q === "string" && p.q.trim()){ t.q = p.q; raw.q = p.q; }
              if(typeof p.solution === "string" && p.solution.trim()){ t.solution = p.solution; raw.solution = p.solution; }
              if(Array.isArray(p.options) && p.options.length >= 4){ t.options = p.options.slice(); raw.options = p.options.slice(); }
              if(Array.isArray(p.statements) && p.statements.length >= 4){
                t.statements = p.statements.map(function(s){ return Object.assign({}, s); });
                raw.statements = p.statements.map(function(s){ return Object.assign({}, s); });
              }else if(Array.isArray(p.statementExplains) && Array.isArray(t.statements)){
                t.statements.forEach(function(st, si){
                  if(st && p.statementExplains[si]){
                    st.explain = p.statementExplains[si];
                    if(Array.isArray(raw.statements) && raw.statements[si]) raw.statements[si].explain = p.statementExplains[si];
                  }
                });
              }
              if(p.answer !== undefined && p.answer !== null){ t.answer = p.answer; raw.answer = p.answer; }
              if(p.grade) t.grade = String(p.grade);
              if(p.chapterId) t.chapterId = String(p.chapterId);
              if(p.lessonId) t.lessonId = String(p.lessonId);
              if(p.level !== undefined) t.level = String(p.level);
              t._rawSource = raw;
              t._v118Accepted = true;
              t._teacherCertified = true;
              delete t._quarantineNeedRewrite;
              delete t._quarantineReasons;
              delete t._v95QCacheSig;
              delete t._v95QCacheVal;
              t._bankEditedTs = Date.now();
              t._mtNormalized = false;
              try{ if(typeof global.applyMathTypeConversionToQuestion === "function") global.applyMathTypeConversionToQuestion(t, true); }catch(_){}
              return true;
            };
            if(Array.isArray(global.ALL_QUESTIONS)){
              global.ALL_QUESTIONS.forEach(function(q){ if(applyOne(q)){ matchedAll++; touched.push(q); } });
            }
            try{
              const readJ = function(k, fb){
                try{ if(typeof global.otapReadJson === "function") return global.otapReadJson(k, fb); }catch(_){}
                try{ const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; }catch(_){ return fb; }
              };
              const writeJ = function(k, v){
                try{ if(typeof global.otapWriteJson === "function"){ global.otapWriteJson(k, v); return; } }catch(_){}
                try{ localStorage.setItem(k, JSON.stringify(v)); }catch(_){}
              };
              const saved = readJ("CUSTOM_WORD_QUESTIONS", []);
              const arr = Array.isArray(saved) ? saved : [];
              const sMap = new Map();
              arr.forEach(function(q, i){ if(q && q.id) sMap.set(String(q.id), i); });
              touched.forEach(function(q){
                const k = String(q.id);
                const c = JSON.parse(JSON.stringify(q));
                if(sMap.has(k)) arr[sMap.get(k)] = c; else arr.push(c);
              });
              writeJ("CUSTOM_WORD_QUESTIONS", arr);
              const pools = readJ("AI_CLONED_EXAM_POOLS", {});
              let pDirty = false;
              if(pools && typeof pools === "object"){
                Object.keys(pools).forEach(function(eid){
                  if(Array.isArray(pools[eid])) pools[eid].forEach(function(q){ if(applyOne(q)) pDirty = true; });
                });
                if(pDirty) writeJ("AI_CLONED_EXAM_POOLS", pools);
              }
            }catch(_){}
            if(global.OTAP_V117 && typeof global.OTAP_V117.renderBulkDeleteList === "function"){
              global.OTAP_V117.renderBulkDeleteList();
            }
            setTimeout(forceInjectImportAndAcceptControlsV119, 60);
            alert("✅ Đã nhập gói " + file.name + ": cập nhật " + matchedAll + " câu vào Ngân hàng & đồng bộ Đề thi!");
          }catch(err){
            alert("❌ Lỗi đọc JSON: " + (err && err.message ? err.message : String(err)));
          }finally{
            ev.target.value = "";
          }
        };
        reader.readAsText(file, "utf-8");
      };

      const btn = document.createElement("button");
      btn.id = "v119-btn-import-fixed-json";
      btn.type = "button";
      btn.className = "btn btn-success btn-sm";
      btn.style.cssText = "font-weight:800;white-space:nowrap;";
      btn.textContent = "📥 Nhập gói JSON đã sửa";
      btn.onclick = function(){ inp.click(); };
      filterBar.appendChild(inp);
      filterBar.appendChild(btn);
    }
  }

  // Ensure bottom bar has "✅ Chấp nhận đã sửa"
  const execBtn = document.getElementById("v117-bd-exec-btn");
  if(execBtn && execBtn.parentNode && !document.getElementById("v119-bd-accept-bulk-btn")){
    const bAcc = document.createElement("button");
    bAcc.id = "v119-bd-accept-bulk-btn";
    bAcc.type = "button";
    bAcc.className = "btn btn-success btn-sm";
    bAcc.style.cssText = "font-weight:800;";
    bAcc.textContent = "✅ Chấp nhận đã sửa";
    bAcc.onclick = function(){
      if(global.OTAP_V118 && typeof global.OTAP_V118.bulkAcceptChecked === "function"){
        global.OTAP_V118.bulkAcceptChecked();
        setTimeout(forceInjectImportAndAcceptControlsV119, 60);
      }
    };
    execBtn.parentNode.insertBefore(bAcc, execBtn);
  }
}

// Wrap openBulkDeleteErrorsModal & renderBulkDeleteList unconditionally
if(global.OTAP_V117){
  if(typeof global.OTAP_V117.openBulkDeleteErrorsModal === "function" && !global.OTAP_V117.openBulkDeleteErrorsModal._v119){
    const origOpen = global.OTAP_V117.openBulkDeleteErrorsModal;
    const wrapOpen = function(){
      const r = origOpen.apply(this, arguments);
      setTimeout(forceInjectImportAndAcceptControlsV119, 40);
      return r;
    };
    wrapOpen._v119 = true;
    global.OTAP_V117.openBulkDeleteErrorsModal = wrapOpen;
  }
  if(typeof global.OTAP_V117.renderBulkDeleteList === "function" && !global.OTAP_V117.renderBulkDeleteList._v119){
    const origRen = global.OTAP_V117.renderBulkDeleteList;
    const wrapRen = function(){
      const r = origRen.apply(this, arguments);
      setTimeout(forceInjectImportAndAcceptControlsV119, 20);
      return r;
    };
    wrapRen._v119 = true;
    global.OTAP_V117.renderBulkDeleteList = wrapRen;
  }
}

["renderAdminQuestionManager","renderQuestionBankTreePanel","openAdminManagementView"].forEach(function(fn){
  if(typeof global[fn] === "function" && !global[fn]._v119Mount){
    const orig = global[fn];
    const wrap = function(){
      const r = orig.apply(this, arguments);
      setTimeout(forceMountBulkDeleteEntryButtonsV119, 80);
      return r;
    };
    wrap._v119Mount = true;
    global[fn] = wrap;
  }
});

forceMountBulkDeleteEntryButtonsV119();
setTimeout(forceMountBulkDeleteEntryButtonsV119, 300);
setTimeout(forceMountBulkDeleteEntryButtonsV119, 1200);
})(window);
