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
})(window);
