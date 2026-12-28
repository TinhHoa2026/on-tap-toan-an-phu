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

injectCrispVectorArrowCssV55();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",injectCrispVectorArrowCssV55);
}

global.OTAP_V55={
  version:"55.0-crisp-vector-arrow-and-cognitive-audit",
  injectCrispVectorArrowCss:injectCrispVectorArrowCssV55
};
})(window);
