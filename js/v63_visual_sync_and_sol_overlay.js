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
function renderPreservedVisualPreviewBoxesV70(){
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
        +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;color:#dc2626;' onclick=\"window.OTAP_V70.removePreservedVisual('"+kind+"')\">🗑️ Gỡ hình này</button>"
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
  version:"70.0-visual-sync-and-sol-overlay",
  removePreservedVisual:removePreservedVisualV70,
  enhanceSolutionSvg:enhanceSolutionSvgWithAuxLinesV70
};
})(window);
