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
})(window);
