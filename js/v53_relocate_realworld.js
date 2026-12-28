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

  // CHỈ coi là ứng dụng đạo hàm Toán 12 khi có dấu hiệu giải tích thực thụ (KHÔNG suy đoán mơ hồ từ chữ "tối ưu")
  const hasDerivative=(/(đạo\s*hàm|y'\s*=|f'\(|S'\(|V'\(|C'\(|L'\(|R'\(|P'\(|cực\s*đại|cực\s*tiểu|cực\s*trị|tiệm\s*cận|bảng\s*biến\s*thiên)/i.test(combined))
    ||(!isStatsContext&&!isLinearProgT10C2&&/(giá\s*trị\s*lớn\s*nhất|giá\s*trị\s*nhỏ\s*nhất)/i.test(combined)&&/(hàm\s*số|trên\s*đoạn|y\s*=|f\s*\(|đồ\s*thị)/i.test(combined));
  const hasIntegral=/(tích phân|nguyên hàm|\\int|diện tích hình phẳng|thể tích vật thể tròn xoay)/i.test(combined);
  const hasOxyz=/(Oxyz|tọa độ không gian|mặt phẳng\s*\([A-Z]\)|mặt cầu\s*\(S\)|vectơ.*\(\s*-?\d+\s*;\s*-?\d+\s*;\s*-?\d+\s*\)|đèn chùm|ba dây|3 dây|flycam|drone|khinh khí cầu|radar)/i.test(combined);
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

  // 2. Toán 10 - Chương 4: Vectơ 2D (hợp lực 2 lực F1, F2 trong mặt phẳng, kéo vật, thuyền qua sông)
  const isGrade10Vec2d=/(hợp lực|hai lực\s*F|lực kéo.*phương ngang|công của lực|tổng hợp lực.*2D|vận tốc dòng nước)/i.test(combined);
  if(isGrade10Vec2d&&!hasOxyz&&!hasDerivative){
    return{
      grade:"10",
      chapterId:"T10_C4",
      lessonId:findFirstLessonInChapterV53("10","T10_C4"),
      level:/(tìm góc|cân bằng|ba lực)/i.test(combined)?"VD":"TH",
      reason:"Bài toán hợp lực / vectơ phẳng 2D thuộc Toán 10 – Chương 4 (Vectơ)."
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

  // 9. Toán 12 - Chương 1: Ứng dụng đạo hàm
  if(hasDerivative){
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
    level:qObj.type==="tf"?"":String(targetLevel||"TH").toUpperCase(),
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
  if(eqLv&&draft.type!=="tf"){eqLv.value=tLv;}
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
})(window);
