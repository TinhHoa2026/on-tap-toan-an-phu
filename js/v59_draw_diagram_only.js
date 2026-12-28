(function(global){
"use strict";

/* =========================================================================
   V63 — CHỈ VẼ / BỔ SUNG HÌNH VẼ CHO CÂU HỎI ĐANG CÓ (GIỮ NGUYÊN 100% CÂU)
   - Gắn nút "🎨 Chỉ vẽ hình" ngay cạnh nút "✨ AI sửa" trong hộp thoại Sửa câu.
   - TUYỆT ĐỐI KHÔNG sửa đề bài, KHÔNG đổi phương án A/B/C/D, KHÔNG đổi đáp án
     hay lời giải — chỉ tạo đúng thẻ [DIAGRAM:{...}] khớp nội dung câu đang có
     và gắn gọn vào cuối đề (có nút 👁️ Xem thử ngay & ↩ Gỡ hình vừa gắn).
   ========================================================================= */

let _lastBeforeDiagramQ=null;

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

function buildDeterministicDiagramSpecV63(plainQ,plainSol,grade,forcedMode){
  const text=String(plainQ||"")+" "+String(plainSol||"");

  if(forcedMode==="solid_cube"){
    return{diagramType:"solid_3d",shape:"cube",labels:["A","B","C","D","A'","B'","C'","D'"]};
  }
  if(forcedMode==="solid_pyramid"){
    return{diagramType:"solid_3d",shape:"pyramid_quad",labels:["S","A","B","C","D"]};
  }
  if(forcedMode==="solid_tetra"){
    return{diagramType:"solid_3d",shape:"tetrahedron",labels:["A","B","C","D"]};
  }
  if(forcedMode==="solid_prism"){
    return{diagramType:"solid_3d",shape:"prism_tri",labels:["A","B","C","A'","B'","C'"]};
  }
  if(forcedMode==="force_2d"){
    const mAng=text.match(/(\d{2,3})\s*(?:\^\\circ|\^\{\\circ\}|°|độ)/i);
    const mF1=text.match(/F_?1\s*=\s*(\d+(?:[.,]\d+)?)/i);
    const mF2=text.match(/F_?2\s*=\s*(\d+(?:[.,]\d+)?)/i);
    return{
      diagramType:"realworld",
      scene:"force_vectors_2d",
      f1Label:mF1?(mF1[1]+" N"):"F1",
      f2Label:mF2?(mF2[1]+" N"):"F2",
      angleDeg:mAng?parseInt(mAng[1],10):60
    };
  }
  if(forcedMode==="river_abc"){
    return{diagramType:"realworld",scene:"river_triangle_abc"};
  }

  // Chế độ AUTO không tốn API: ưu tiên kiểm tra hình học 3D & ngữ cảnh thực tế chuẩn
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

async function drawDiagramOnlyForCurrentQuestionV63(){
  const qEl=document.getElementById("eq-q");
  const solEl=document.getElementById("eq-solution");
  const stEl=document.getElementById("eq-ai-status");
  const btn=document.getElementById("v63-btn-draw-only");
  const modeEl=document.getElementById("v63-draw-mode-sel");
  if(!qEl)return;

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
  _lastBeforeDiagramQ=rawQ;

  // 1. Nếu thầy chọn mẫu nhanh 0đ hoặc nhận diện tất định khớp 100% (trừ chế độ buộc dùng AI)
  if(forcedMode!=="ai_custom"){
    const detSpec=buildDeterministicDiagramSpecV63(cleanBaseQ,rawSol,grade,forcedMode);
    if(detSpec){
      qEl.value=cleanBaseQ+" [DIAGRAM:"+JSON.stringify(detSpec)+"]";
      if(stEl){
        stEl.style.color="#065f46";
        stEl.innerHTML="🎨 <b>Đã vẽ &amp; gắn hình chuẩn (0đ API)</b> — giữ nguyên 100% câu hỏi, đáp án &amp; lời giải! "
          +"<button type='button' class='btn btn-outline btn-sm' style='padding:2px 8px;font-size:0.76rem;margin-left:4px;' onclick='previewDraftQuestionFromEditModal()'>👁️ Xem thử hình</button>"
          +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;margin-left:4px;color:#b91c1c;' onclick='window.OTAP_V63.undoDiagram()'>↩ Gỡ hình</button>";
      }
      return;
    }
  }

  // 2. Dùng AI CHỈ ĐỂ SINH ĐÚNG 1 THẺ [DIAGRAM:{...}] (KHÔNG ĐỘNG VÀO CHỮ ĐỀ BÀI / ĐÁP ÁN / LỜI GIẢI)
  const apiKey=((document.getElementById("ai-gemini-key")&&document.getElementById("ai-gemini-key").value)||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  if(!apiKey){
    if(stEl){
      stEl.style.color="#b45309";
      stEl.innerHTML="⚠️ Chưa nhận diện được mẫu hình nhanh 0đ cho câu này. Thầy hãy chọn loại hình cụ thể ở ô bên cạnh hoặc nhập <b>Gemini API Key</b> để AI tự sinh thẻ <code>[DIAGRAM:{...}]</code> khớp số liệu câu hỏi.";
    }
    return;
  }

  if(btn){btn.disabled=true;btn.innerText="⏳ Đang vẽ hình...";}
  if(stEl){stEl.style.color="#5b21b6";stEl.innerText="🎨 AI đang đọc số liệu câu hỏi và chỉ tạo thẻ hình vẽ [DIAGRAM:{...}] (giữ nguyên 100% chữ đề bài)...";}

  try{
    const legalScenes=((global.OTAP_GRADE_SCENE_POOL&&global.OTAP_GRADE_SCENE_POOL[grade])||global.OTAP_ALL_REALWORLD_SCENES||[]).join(", ");
    const prompt=
      "Bạn là Chuyên gia Đồ họa Toán học THPT Việt Nam (GDPT 2018).\n"
      +"NHIỆM VỤ DUY NHẤT: Từ câu hỏi Toán "+grade+" dưới đây, hãy tạo ĐÚNG 1 đối tượng JSON tham số hình vẽ [DIAGRAM:{...}] minh họa bản thô giả thuyết (KHÔNG lộ đáp án).\n"
      +"TUYỆT ĐỐI KHÔNG viết lại đề bài, KHÔNG sửa đáp án hay lời giải.\n"
      +(note?"Ghi chú thêm của giáo viên về hình vẽ: "+note+"\n":"")
      +"CÁC LOẠI diagramType HỢP LỆ:\n"
      +"1. Bảng biến thiên: {\"diagramType\":\"variation\",\"x\":[\"-∞\",\"-1\",\"1\",\"+∞\"],\"yp\":[\"+\",\"0\",\"-\",\"0\",\"+\"],\"y\":[\"-∞\",\"4\",\"0\",\"+∞\"]}\n"
      +"2. Đồ thị hàm số: {\"diagramType\":\"function\",\"expr\":\"x^3-3*x+2\",\"xmin\":-3,\"xmax\":3,\"ymin\":-3,\"ymax\":5}\n"
      +"3. Bảng tần số ghép nhóm: {\"diagramType\":\"freq_table\",\"headerLeft\":\"...\",\"headerRight\":\"...\",\"groups\":[\"[..; ..)\",...],\"freqs\":[...]}\n"
      +"4. Hình học không gian 3D: {\"diagramType\":\"solid_3d\",\"shape\":\"cube|rectangular_prism|pyramid_quad|tetrahedron|prism_tri\",\"labels\":[...]}\n"
      +"5. Bài toán thực tế (CHỈ chọn scene trong danh sách hợp lệ Toán "+grade+"): "+legalScenes+"\n"
      +"   VD: {\"diagramType\":\"realworld\",\"scene\":\"...\"}\n\n"
      +"ĐỀ BÀI HIỆN TẠI:\n"+cleanBaseQ.slice(0,1200)+"\n"
      +(rawSol?"LỜI GIẢI THAM KHẢO SỐ LIỆU:\n"+rawSol.slice(0,900)+"\n":"")
      +"\nCHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON HỢP LỆ:\n"
      +"{\"diagram\":{...},\"caption\":\"mô tả ngắn 1 câu về hình vừa vẽ\"}";

    const res=await global.callGeminiJsonObject(prompt,apiKey);
    const diagObj=res&&(res.diagram&&typeof res.diagram==="object"?res.diagram:(res.diagramType?res:null));
    if(!diagObj||!diagObj.diagramType){
      throw new Error("AI chưa trả về đối tượng diagram hợp lệ.");
    }

    qEl.value=cleanBaseQ+" [DIAGRAM:"+JSON.stringify(diagObj)+"]";
    if(stEl){
      stEl.style.color="#065f46";
      stEl.innerHTML="🎨 <b>AI đã bổ sung hình vẽ chuẩn</b> ("+(res.caption||diagObj.diagramType)+") — <b>giữ nguyên 100% nội dung câu hỏi &amp; đáp án!</b> "
        +"<button type='button' class='btn btn-outline btn-sm' style='padding:2px 8px;font-size:0.76rem;margin-left:4px;' onclick='previewDraftQuestionFromEditModal()'>👁️ Xem thử hình</button>"
        +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;margin-left:4px;color:#b91c1c;' onclick='window.OTAP_V63.undoDiagram()'>↩ Gỡ hình</button>";
    }
  }catch(err){
    if(stEl){
      stEl.style.color="#dc2626";
      stEl.innerText="❌ Lỗi tạo hình vẽ: "+(err&&err.message?err.message:String(err));
    }
  }finally{
    if(btn){btn.disabled=false;btn.innerText="🎨 Chỉ vẽ hình";}
  }
}

function undoLastDiagramV63(){
  const qEl=document.getElementById("eq-q");
  const stEl=document.getElementById("eq-ai-status");
  if(qEl&&_lastBeforeDiagramQ!==null){
    qEl.value=_lastBeforeDiagramQ;
    _lastBeforeDiagramQ=null;
    if(stEl){
      stEl.style.color="#475569";
      stEl.innerText="↩ Đã gỡ hình vừa gắn và khôi phục nguyên văn câu hỏi trước đó.";
    }
  }
}

function mountDrawOnlyToolbarInEditModalV63(){
  const aiBtn=document.getElementById("btn-eq-ai-fix");
  if(!aiBtn||!aiBtn.parentNode||document.getElementById("v63-draw-only-wrap"))return;

  const wrap=document.createElement("div");
  wrap.id="v63-draw-only-wrap";
  wrap.style.cssText="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:7px;padding-top:7px;border-top:1px dashed #86efac;";
  wrap.innerHTML=
    "<span style='font-size:0.78rem;font-weight:800;color:#5b21b6;'>🎨 Chỉ vẽ/bổ sung hình (giữ nguyên câu):</span>"
    +"<select id='v63-draw-mode-sel' style='width:auto;max-width:240px;padding:4px 8px;font-size:0.78rem;border:1px solid #c4b5fd;border-radius:7px;background:#fff;color:#4c1d95;font-weight:700;'>"
      +"<option value='auto'>✨ Tự động vẽ khớp đề bài</option>"
      +"<option value='ai_custom'>🤖 Dùng AI vẽ hình tùy chỉnh theo đề</option>"
      +"<option value='solid_cube'>📦 Hình hộp / Lập phương 3D (0đ)</option>"
      +"<option value='solid_pyramid'>🔺 Hình chóp S.ABCD (0đ)</option>"
      +"<option value='solid_tetra'>🔻 Tứ diện ABCD / S.ABC (0đ)</option>"
      +"<option value='solid_prism'>📐 Lăng trụ tam giác (0đ)</option>"
      +"<option value='force_2d'>🧭 Hợp lực 2 vectơ F1, F2 (0đ)</option>"
      +"<option value='river_abc'>🌊 Đo khoảng cách qua sông ABC (0đ)</option>"
    +"</select>"
    +"<button type='button' id='v63-btn-draw-only' class='btn btn-sm' style='background:#7c3aed;color:#fff;font-weight:700;padding:4px 11px;font-size:0.79rem;' onclick='window.OTAP_V63.drawDiagramOnly()'>🎨 Chỉ vẽ hình</button>";

  const parentRow=aiBtn.parentNode;
  if(parentRow.parentNode){
    parentRow.parentNode.insertBefore(wrap,parentRow.nextSibling);
  }else{
    parentRow.appendChild(wrap);
  }
}

function installV63Hooks(){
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
  version:"63.0-draw-diagram-only",
  drawDiagramOnly:drawDiagramOnlyForCurrentQuestionV63,
  undoDiagram:undoLastDiagramV63
};
})(window);
