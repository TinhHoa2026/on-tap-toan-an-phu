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
})(window);
