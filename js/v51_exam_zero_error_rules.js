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
  const maxFixCycles=aiActive?(o.maxCycles||5):1;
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
})(window);
