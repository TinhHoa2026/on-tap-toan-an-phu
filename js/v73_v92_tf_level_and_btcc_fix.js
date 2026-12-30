(function(global){
"use strict";

/* =========================================================================
   V92 — CHUẨN HÓA TOÀN DIỆN MỨC ĐỘ CÂU ĐÚNG/SAI (NB – TH – VD), BẢO VỆ BÀI
   TẬP CUỐI CHƯƠNG (_BTCC/_BT) & ĐỒNG BỘ MA TRẬN – NGÂN HÀNG – NẠP JSON
   ========================================================================= */

function stripPlainV92(html){
  return String(html||"")
    .replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/\$+/g," ")
    .replace(/\s+/g," ").trim();
}

function isEndOfChapterIdV92(lsId){
  return /_(?:BTCC|BT|ONTAP|CUOICHUONG)$/i.test(String(lsId||"").trim());
}

function resolveCanonicalLessonV92(grade,chapterId,lessonId){
  const tree=global.CURRICULUM_TREE||{};
  let g=String(grade||"").trim();
  let ch=String(chapterId||"").trim();
  let ls=String(lessonId||"").trim();

  const mLs=ls.match(/^T(10|11|12)_C(\d+)/i);
  const mCh=ch.match(/^T(10|11|12)_C(\d+)/i);
  if(mLs){
    if(!g)g=mLs[1];
    if(!ch||!ch.toUpperCase().startsWith("T"+g+"_"))ch="T"+mLs[1]+"_C"+mLs[2];
  }else if(mCh&&!g){
    g=mCh[1];
  }
  if(!tree[g])g=tree["12"]?"12":(Object.keys(tree)[0]||"12");

  const chs=(tree[g]&&Array.isArray(tree[g].chapters))?tree[g].chapters:[];
  if(!chs.length)return {grade:g,chapterId:ch,lessonId:ls};

  let chObj=chs.find(function(c){return c&&String(c.id||"").toUpperCase()===ch.toUpperCase();});
  if(!chObj&&ls){
    chObj=chs.find(function(c){
      return c&&Array.isArray(c.lessons)&&c.lessons.some(function(l){
        if(!l||!l.id)return false;
        const a=String(l.id).toUpperCase(),b=ls.toUpperCase();
        return a===b||a.replace(/_BTCC$/,"_BT")===b.replace(/_BTCC$/,"_BT");
      });
    });
  }
  if(!chObj)chObj=chs[0];
  ch=chObj.id;

  const lessons=Array.isArray(chObj.lessons)?chObj.lessons:[];
  let lsObj=lessons.find(function(l){return l&&String(l.id||"").toUpperCase()===ls.toUpperCase();});
  if(!lsObj&&ls){
    const lsNorm=ls.toUpperCase().replace(/_BTCC$/,"_BT");
    lsObj=lessons.find(function(l){
      return l&&String(l.id||"").toUpperCase().replace(/_BTCC$/,"_BT")===lsNorm;
    });
  }
  if(!lsObj&&isEndOfChapterIdV92(ls)){
    lsObj=lessons.find(function(l){
      return l&&(isEndOfChapterIdV92(l.id)||/cuối\s*chương|ôn\s*tập\s*chương/i.test(String(l.title||"")));
    });
  }
  if(!lsObj&&lessons.length)lsObj=lessons[0];
  ls=lsObj?lsObj.id:ls;
  return {grade:g,chapterId:ch,lessonId:ls};
}

function inferTfLevelFromContentV92(qObj){
  if(!qObj||typeof qObj!=="object")return "TH";
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");

  const mTag=rawQ.match(/\[\s*(NB|TH|VD|VDC)\s*\]/i);
  if(mTag){
    const t=mTag[1].toUpperCase();
    return t==="VDC"?"VD":t;
  }

  if(Array.isArray(qObj.statements)&&qObj.statements.length>0){
    let cNb=0,cTh=0,cVd=0;
    qObj.statements.forEach(function(st){
      if(!st)return;
      let sl=String(st.level||"").toUpperCase().trim();
      if(!sl){
        const sm=String(st.text||"").match(/\[\s*(NB|TH|VD|VDC)\s*\]/i);
        if(sm)sl=sm[1].toUpperCase();
      }
      if(sl==="NB")cNb++;
      else if(sl==="TH")cTh++;
      else if(sl==="VD"||sl==="VDC")cVd++;
    });
    if(cNb+cTh+cVd>0){
      // Chuẩn quy tắc GV: NB = 4 ý NB; TH = 2 NB + 2 TH; VD = 2 NB + 1 TH + 1 VD
      if(cVd>=1)return "VD";
      if(cTh>=1)return "TH";
      return "NB";
    }
  }

  const plainQ=stripPlainV92(rawQ);
  const plainAll=(plainQ+" "+stripPlainV92(rawSol)).toLowerCase();
  if(/(?:tối\s*ưu|chi\s*phí\s*thấp\s*nhất|lợi\s*nhuận\s*lớn\s*nhất|doanh\s*thu\s*lớn\s*nhất|vùng\s*phủ\s*sóng|mô\s*hình\s*hóa|hải\s*đăng|flycam|khinh\s*khí\s*cầu|cù\s*lao|ngoại\s*lệ)/i.test(plainAll)){
    return "VD";
  }

  const words=plainQ.split(/\s+/).filter(Boolean).length;
  const solWords=stripPlainV92(rawSol).split(/\s+/).filter(Boolean).length;
  if(words<=24&&solWords<=45&&!/tham\s*số\s*m|biện\s*luận|tìm\s*giá\s*trị\s*lớn\s*nhất|nhỏ\s*nhất/i.test(plainAll)){
    return "NB";
  }
  return "TH";
}

function normalizeLevelV92(rawLevel,qObj,fallback){
  const s=String(rawLevel||"").toUpperCase().trim();
  if(s==="NB"||s==="TH"||s==="VD")return s;
  if(s==="VDC"||s==="VDT")return "VD";
  if(qObj&&String(qObj.type||"").toLowerCase()==="tf"){
    return inferTfLevelFromContentV92(qObj);
  }
  const fb=String(fallback||"TH").toUpperCase().trim();
  return (fb==="NB"||fb==="TH"||fb==="VD")?fb:"TH";
}

function parseResilientQuestionJsonV92(rawTxt){
  let s=String(rawTxt||"").trim()
    .replace(/^```(?:json)?\s*/i,"")
    .replace(/```\s*$/i,"").trim();
  const tryParse=function(txt){
    try{return JSON.parse(txt);}catch(_){
      const fixed=String(txt||"")
        .replace(/:\s*True\b/g,":true")
        .replace(/:\s*False\b/g,":false")
        .replace(/:\s*None\b/g,":null")
        .replace(/,\s*([}\]])/g,"$1");
      return JSON.parse(fixed);
    }
  };
  let parsed=null;
  const mArr=s.match(/\[[\s\S]*\]/);
  const mObj=s.match(/\{[\s\S]*\}/);
  if(mObj&&(!mArr||mObj.index<mArr.index)){
    try{parsed=tryParse(mObj[0]);}catch(_){if(mArr)parsed=tryParse(mArr[0]);else throw _;}
  }else if(mArr){
    parsed=tryParse(mArr[0]);
  }else if(mObj){
    parsed=tryParse(mObj[0]);
  }else{
    throw new Error("Không tìm thấy mảng JSON [...] hoặc object JSON {...} hợp lệ.");
  }
  if(Array.isArray(parsed))return parsed;
  if(parsed&&Array.isArray(parsed.questions))return parsed.questions;
  if(parsed&&typeof parsed==="object"&&parsed.q)return [parsed];
  return [];
}

function normalizeSingleQuestionV92(q,opts){
  if(!q||typeof q!=="object")return q;
  const o=opts||{};
  const tp=String(q.type||"mcq").toLowerCase().trim();
  q.type=["mcq","tf","short","essay"].indexOf(tp)>=0?tp:(Array.isArray(q.statements)&&q.statements.length>=2?"tf":"mcq");

  if(q.grade||q.chapterId||q.lessonId){
    const loc=resolveCanonicalLessonV92(q.grade,q.chapterId,q.lessonId);
    q.grade=loc.grade;
    q.chapterId=loc.chapterId;
    q.lessonId=loc.lessonId;
  }

  const curLv=String(q.level||"").toUpperCase().trim();
  if(curLv==="NB"||curLv==="TH"||curLv==="VD"){
    q.level=curLv;
  }else if(curLv==="VDC"||curLv==="VDT"){
    q.level="VD";
  }else if(o.inferEmpty!==false){
    q.level=normalizeLevelV92("",q,"TH");
  }
  return q;
}

function installCoreAppMainFixesV92(){
  // 1A. REGISTER_QUESTIONS: chuẩn hóa _BT/_BTCC + bảo toàn NB/TH/VD cho Đúng/Sai
  if(typeof global.REGISTER_QUESTIONS==="function"&&!global.REGISTER_QUESTIONS._v92Wrapped){
    const origReg=global.REGISTER_QUESTIONS;
    const wrappedReg=function(qArray,opts){
      if(Array.isArray(qArray)){
        qArray.forEach(function(q){
          if(q&&typeof q==="object")normalizeSingleQuestionV92(q,{inferEmpty:true});
        });
      }
      return origReg.call(this,qArray,opts);
    };
    wrappedReg._v92Wrapped=true;
    global.REGISTER_QUESTIONS=wrappedReg;
  }

  // 1B. otapResolveStrictQuestionLabel: GIỮ level Đúng/Sai & bảo vệ Bài tập cuối chương
  if(typeof global.otapResolveStrictQuestionLabel==="function"&&!global.otapResolveStrictQuestionLabel._v92Wrapped){
    const origResolve=global.otapResolveStrictQuestionLabel;
    const wrappedResolve=function(q,fallbackExamObj){
      const res=origResolve.apply(this,arguments);
      if(!res||!q)return res;
      if(String(res.type||q.type||"").toLowerCase()==="tf"){
        res.level=normalizeLevelV92(q.level||res.level,q,"TH");
      }
      const oldG=String(q.grade||"").trim();
      const oldCh=String(q.chapterId||"").toUpperCase().trim();
      const oldLs=String(q.lessonId||"").trim();
      if(oldLs&&(q._lockedLesson||isEndOfChapterIdV92(oldLs))){
        if((!oldG||oldG===String(res.grade))&&(!oldCh||oldCh===String(res.chapterId||"").toUpperCase())){
          const canon=resolveCanonicalLessonV92(res.grade,res.chapterId,oldLs);
          res.lessonId=canon.lessonId;
          res.chapterId=canon.chapterId;
        }
      }
      return res;
    };
    wrappedResolve._v92Wrapped=true;
    global.otapResolveStrictQuestionLabel=wrappedResolve;
  }

  // 1C. reclassifyQuestionBankForGrade: bảo toàn NB/TH/VD của Đúng/Sai & bảo toàn Bài tập cuối chương
  if(typeof global.reclassifyQuestionBankForGrade==="function"&&!global.reclassifyQuestionBankForGrade._v92Wrapped){
    const origReclass=global.reclassifyQuestionBankForGrade;
    const wrappedReclass=function(grade,silentMode){
      const snap=new Map();
      (global.ALL_QUESTIONS||[]).forEach(function(q){
        if(!q||!q.id)return;
        snap.set(q.id,{
          type:q.type,
          level:q.level,
          grade:q.grade,
          chapterId:q.chapterId,
          lessonId:q.lessonId,
          _lockedLesson:Boolean(q._lockedLesson),
          _lockedLevel:Boolean(q._lockedLevel)
        });
      });
      const ret=origReclass.apply(this,arguments);
      let restored=0;
      const restoreOne=function(q){
        if(!q||!q.id)return;
        const old=snap.get(q.id);
        if(!old)return;
        if(String(q.type||"").toLowerCase()==="tf"){
          const keepLv=normalizeLevelV92(old.level||q.level,q,"TH");
          if(q.level!==keepLv){q.level=keepLv;restored++;}
        }else if(old._lockedLevel&&old.level){
          q.level=old.level;
        }
        if(old.lessonId&&(old._lockedLesson||isEndOfChapterIdV92(old.lessonId))){
          if(String(q.grade)===String(old.grade)&&String(q.chapterId||"").toUpperCase()===String(old.chapterId||"").toUpperCase()){
            const cLoc=resolveCanonicalLessonV92(q.grade,q.chapterId,old.lessonId);
            if(q.lessonId!==cLoc.lessonId){q.lessonId=cLoc.lessonId;restored++;}
          }
        }
      };
      (global.ALL_QUESTIONS||[]).forEach(restoreOne);
      if(restored>0&&typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
        try{
          const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
          saved.forEach(restoreOne);
          global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
        }catch(_){}
      }
      return ret;
    };
    wrappedReclass._v92Wrapped=true;
    global.reclassifyQuestionBankForGrade=wrappedReclass;
  }

  // 1D. Cho phép chọn & lưu mức NB/TH/VD cho câu Đúng/Sai ngay trong hộp Sửa câu
  if(typeof global.toggleEditQuestionFieldsByType==="function"&&!global.toggleEditQuestionFieldsByType._v92Wrapped){
    const origT=global.toggleEditQuestionFieldsByType;
    const wrapT=function(){
      const r=origT.apply(this,arguments);
      const lvlEl=document.getElementById("eq-level");
      if(lvlEl){lvlEl.disabled=false;lvlEl.style.opacity="1";}
      return r;
    };
    wrapT._v92Wrapped=true;
    global.toggleEditQuestionFieldsByType=wrapT;
  }

  if(typeof global.openEditQuestionModal==="function"&&!global.openEditQuestionModal._v92Wrapped){
    const origOpenEdit=global.openEditQuestionModal;
    const wrapOpenEdit=function(qIdOrObj){
      const r=origOpenEdit.apply(this,arguments);
      try{
        const qId=String((document.getElementById("eq-id")&&document.getElementById("eq-id").value)||"").trim();
        const qObj=(qIdOrObj&&typeof qIdOrObj==="object")?qIdOrObj:((global.ALL_QUESTIONS||[]).find(function(x){return x&&String(x.id||"")===qId;})||global._editingQuestionBaseObj);
        const lvlEl=document.getElementById("eq-level");
        if(lvlEl&&qObj){
          lvlEl.disabled=false;
          lvlEl.value=normalizeLevelV92(qObj.level,qObj,"TH");
        }
      }catch(_){}
      return r;
    };
    wrapOpenEdit._v92Wrapped=true;
    global.openEditQuestionModal=wrapOpenEdit;
  }

  if(typeof global.saveEditedQuestionInBank==="function"&&!global.saveEditedQuestionInBank._v92Wrapped){
    const origSave=global.saveEditedQuestionInBank;
    const wrapSave=function(){
      const qId=String((document.getElementById("eq-id")&&document.getElementById("eq-id").value)||"").trim();
      const qType=String((document.getElementById("eq-type")&&document.getElementById("eq-type").value)||"mcq").toLowerCase();
      const chosenLvl=normalizeLevelV92(document.getElementById("eq-level")&&document.getElementById("eq-level").value,null,"TH");
      const chosenLs=String((document.getElementById("eq-lesson")&&document.getElementById("eq-lesson").value)||"").trim();

      const r=origSave.apply(this,arguments);

      try{
        if(qId&&qType==="tf"){
          const fixTarget=function(obj){
            if(!obj||String(obj.id||"")!==qId)return false;
            obj.level=chosenLvl;
            obj._lockedLevel=true;
            if(chosenLs){
              obj.lessonId=chosenLs;
              if(isEndOfChapterIdV92(chosenLs))obj._lockedLesson=true;
            }
            return true;
          };
          if(Array.isArray(global.ALL_QUESTIONS))global.ALL_QUESTIONS.forEach(fixTarget);
          if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
            const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
            let dirty=false;
            saved.forEach(function(item){if(fixTarget(item))dirty=true;});
            if(dirty)global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
            const pools=global.otapReadJson("AI_CLONED_EXAM_POOLS",{});
            let pDirty=false;
            Object.keys(pools||{}).forEach(function(exId){
              if(Array.isArray(pools[exId]))pools[exId].forEach(function(item){if(fixTarget(item))pDirty=true;});
            });
            if(pDirty)global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
          }
          if(typeof global.renderMatrixBuilderTable==="function"){
            const mb=document.getElementById("view-matrix-builder");
            if(mb&&!mb.classList.contains("hidden"))global.renderMatrixBuilderTable();
          }
          if(typeof global.renderQuestionBankTreePanel==="function"){
            const bp=document.getElementById("panel-bank");
            if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
          }
        }
      }catch(_){}
      return r;
    };
    wrapSave._v92Wrapped=true;
    global.saveEditedQuestionInBank=wrapSave;
  }

  // 1E. renderMatrixBuilderTable: chuẩn hóa trước khi đếm ô NB/TH/VD
  if(typeof global.renderMatrixBuilderTable==="function"&&!global.renderMatrixBuilderTable._v92Wrapped){
    const origMat=global.renderMatrixBuilderTable;
    const wrapMat=function(){
      if(Array.isArray(global.ALL_QUESTIONS)){
        global.ALL_QUESTIONS.forEach(function(q){
          if(q&&typeof q==="object"&&(!q.level||q.type==="tf"||isEndOfChapterIdV92(q.lessonId))){
            normalizeSingleQuestionV92(q,{inferEmpty:true});
          }
        });
      }
      return origMat.apply(this,arguments);
    };
    wrapMat._v92Wrapped=true;
    global.renderMatrixBuilderTable=wrapMat;
  }

  // 1F. renderQuestionBankTreePanel: hiển thị rõ ĐS: X (NB:..·TH:..·VD:..)
  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v92Wrapped){
    const origBank=global.renderQuestionBankTreePanel;
    const wrapBank=function(){
      if(Array.isArray(global.ALL_QUESTIONS)){
        global.ALL_QUESTIONS.forEach(function(q){
          if(q&&typeof q==="object"&&(q.type==="tf"||isEndOfChapterIdV92(q.lessonId))){
            normalizeSingleQuestionV92(q,{inferEmpty:true});
          }
        });
      }
      const r=origBank.apply(this,arguments);
      setTimeout(decorateBankTfLevelBadgesV92,60);
      return r;
    };
    wrapBank._v92Wrapped=true;
    global.renderQuestionBankTreePanel=wrapBank;
  }
}

function decorateBankTfLevelBadgesV92(){
  const bp=document.getElementById("panel-bank");
  if(!bp||bp.classList.contains("hidden"))return;
  const g=String(global.selectedFolderGrade||"12");
  const qs=(global.ALL_QUESTIONS||[]).filter(function(q){return q&&String(q.grade)===g&&q.type==="tf";});
  if(!qs.length)return;

  const tfMap={};
  qs.forEach(function(q){
    const lid=String(q.lessonId||"");
    if(!tfMap[lid])tfMap[lid]={NB:0,TH:0,VD:0,tot:0};
    const lv=normalizeLevelV92(q.level,q,"TH");
    tfMap[lid][lv]++;
    tfMap[lid].tot++;
  });

  bp.querySelectorAll("button[onclick*='toggleLessonQuestionDrawer']").forEach(function(btn){
    const m=String(btn.getAttribute("onclick")||"").match(/toggleLessonQuestionDrawer\s*\([^,]+,\s*['"]([^'"]+)['"]/);
    if(!m)return;
    const st=tfMap[m[1]];
    if(!st||!st.tot)return;
    const row=btn.closest(".lesson-item, .lesson-row, .bank-lesson-row, div");
    const scope=row&&row.parentNode?row.parentNode:row;
    if(!scope)return;
    scope.querySelectorAll(".q-badge").forEach(function(b){
      if(/^ĐS:\s*\d+$/.test((b.textContent||"").trim())){
        b.textContent="ĐS: "+st.tot+" (NB:"+st.NB+"·TH:"+st.TH+"·VD:"+st.VD+")";
        b.title="Phân bố mức độ câu Đúng/Sai trong bài này: NB="+st.NB+", TH="+st.TH+", VD="+st.VD;
      }
    });
  });
}

function repairLegacyTfLevelsInBankV92(showAlert){
  let fixedLvl=0,fixedBtcc=0,totalTf=0;
  const fixArr=function(arr,countStats){
    if(!Array.isArray(arr))return false;
    let dirty=false;
    arr.forEach(function(q){
      if(!q||typeof q!=="object")return;
      const oldLs=String(q.lessonId||"");
      const oldLv=String(q.level||"").toUpperCase().trim();
      const loc=resolveCanonicalLessonV92(q.grade,q.chapterId,q.lessonId);
      if(loc.lessonId&&loc.lessonId!==oldLs){
        q.grade=loc.grade;q.chapterId=loc.chapterId;q.lessonId=loc.lessonId;
        dirty=true;
        if(countStats)fixedBtcc++;
      }
      if(String(q.type||"").toLowerCase()==="tf"){
        if(countStats)totalTf++;
        if(oldLv!=="NB"&&oldLv!=="TH"&&oldLv!=="VD"){
          q.level=normalizeLevelV92(oldLv,q,"TH");
          dirty=true;
          if(countStats)fixedLvl++;
        }
      }
    });
    return dirty;
  };

  fixArr(global.ALL_QUESTIONS,true);
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      if(fixArr(saved,false))global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
    }
  }catch(_){}

  if(typeof global.renderMatrixBuilderTable==="function"){
    const mb=document.getElementById("view-matrix-builder");
    if(mb&&!mb.classList.contains("hidden"))global.renderMatrixBuilderTable();
  }
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
  if(global.OTAP_V80&&typeof global.OTAP_V80.onChapterChange==="function"){
    try{global.OTAP_V80.onChapterChange();}catch(_){}
  }

  if(showAlert){
    alert(
      "✅ ĐÃ CHUẨN HÓA MỨC ĐỘ ĐÚNG/SAI & BÀI TẬP CUỐI CHƯƠNG!\n"
      +"• Tổng câu Đúng/Sai trong kho: "+totalTf+" câu\n"
      +"• Đã khôi phục/phân loại mức NB–TH–VD cho: "+fixedLvl+" câu ĐS bị rỗng nhãn\n"
      +"• Đã đồng bộ mã Bài tập cuối chương (_BT ↔ _BTCC): "+fixedBtcc+" câu\n"
      +"(Thầy có thể bấm Sửa từng câu Đúng/Sai để đổi mức NB / TH / VD bất cứ lúc nào!)"
    );
  }
  return {totalTf:totalTf,fixedLvl:fixedLvl,fixedBtcc:fixedBtcc};
}

function bootV92(){
  installCoreAppMainFixesV92();
  setTimeout(function(){
    installCoreAppMainFixesV92();
    repairLegacyTfLevelsInBankV92(false);
  },700);
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",bootV92);
}else{
  bootV92();
}

global.OTAP_V92={
  version:"92.0-tf-level-btcc-and-json-builder-fix",
  resolveCanonicalLesson:resolveCanonicalLessonV92,
  isEndOfChapterId:isEndOfChapterIdV92,
  inferTfLevelFromContent:inferTfLevelFromContentV92,
  normalizeLevel:normalizeLevelV92,
  normalizeSingleQuestion:normalizeSingleQuestionV92,
  parseResilientQuestionJson:parseResilientQuestionJsonV92,
  repairLegacyTfLevelsInBank:repairLegacyTfLevelsInBankV92
};
})(window);
