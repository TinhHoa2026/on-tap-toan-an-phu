(function(global){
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
})(window);
