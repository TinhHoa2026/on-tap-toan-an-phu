(function(global){
"use strict";

/* =========================================================================
   V80 — SOẠN BỔ SUNG CÂU HỎI CÒN THIẾU CHO NGÂN HÀNG THEO CHƯƠNG / BÀI / MỨC ĐỘ / SỐ CÂU
   - Hiển thị trực quan số câu hiện có (NB / TH / VD) của từng bài (tô đỏ mức < 3 câu)
     để GV/Admin biết ngay chỗ nào thiếu cho Tháp Năng Lực 10 Cấp và Tạo đề theo Ma trận.
   - Cho phép chọn chính xác: Khối → Chương → Bài → Dạng câu (MCQ / TF / Short / Hỗn hợp)
     → Mức độ (NB / TH / VD) → Số câu (1..15) + ghi chú tùy chọn.
   - Hỗ trợ cả 2 chế độ:
       1. ⚡ Sinh trực tiếp bằng Gemini API Key (1 chạm vào thẳng Ngân hàng).
       2. 📋 Copy Prompt 0đ (Gemini Pro Web) + ô dán JSON nạp thẳng vào Ngân hàng.
   ========================================================================= */

function escV80(s){
  return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function isStaffV80(){
  return Boolean(global.currentUser&&(global.currentUser.role==="admin"||global.currentUser.role==="teacher"));
}

function normLessonMatchV92(qLs,targetLs){
  if(!targetLs||targetLs==="ALL")return true;
  const a=String(qLs||"").trim().toUpperCase();
  const b=String(targetLs||"").trim().toUpperCase();
  if(a===b)return true;
  return a.replace(/_BTCC$/,"_BT")===b.replace(/_BTCC$/,"_BT");
}

function resolveQuestionLevelV92Local(q){
  if(global.OTAP_V92&&typeof global.OTAP_V92.normalizeLevel==="function"){
    return global.OTAP_V92.normalizeLevel(q&&q.level,q,"TH");
  }
  const lv=String((q&&q.level)||"").toUpperCase().trim();
  if(lv==="NB"||lv==="TH"||lv==="VD")return lv;
  if(lv==="VDC")return "VD";
  return "TH";
}

function getLessonStatsV80(grade,chapterId,lessonId){
  const g=String(grade||"12");
  const list=(global.ALL_QUESTIONS||[]).filter(function(q){
    if(!q||String(q.grade)!==g)return false;
    if(lessonId&&lessonId!=="ALL")return normLessonMatchV92(q.lessonId,lessonId);
    if(chapterId&&chapterId!=="ALL")return String(q.chapterId||"").toUpperCase()===String(chapterId||"").toUpperCase();
    return true;
  });
  let nb=0,th=0,vd=0,tf=0,tfNb=0,tfTh=0,tfVd=0;
  list.forEach(function(q){
    const lv=resolveQuestionLevelV92Local(q);
    if(q.type==="tf"){
      tf++;
      if(lv==="NB")tfNb++;
      else if(lv==="VD")tfVd++;
      else tfTh++;
    }
    if(lv==="NB")nb++;
    else if(lv==="VD")vd++;
    else th++;
  });
  return {total:list.length,nb:nb,th:th,vd:vd,tf:tf,tfNb:tfNb,tfTh:tfTh,tfVd:tfVd};
}

function getActiveGradeV80(){
  if(global.OTAP_V79&&typeof global.OTAP_V79.getActiveGrade==="function")return global.OTAP_V79.getActiveGrade();
  const bc=document.getElementById("bc-grade-name");
  if(bc){const m=(bc.textContent||"").match(/\b(10|11|12)\b/);if(m)return m[1];}
  return String(global.selectedFolderGrade||"12");
}

function openTargetedBankBuilderModalV80(defaultGrade){
  if(!isStaffV80()){
    alert("Chức năng này dành cho Giáo viên và Admin.");
    return;
  }
  const g=String(defaultGrade||getActiveGradeV80());
  let modal=document.getElementById("v80-targeted-builder-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v80-targeted-builder-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1410";
    modal.onclick=function(ev){if(ev.target===modal)modal.classList.add("hidden");};
    modal.innerHTML=
      "<div class='modal-box' style='max-width:780px;width:96vw;max-height:90vh;overflow-y:auto;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;'>"
          +"<h3 style='margin:0;color:#1d4ed8;font-size:1.02rem;'>✨ SOẠN BỔ SUNG CÂU HỎI THIẾU CHO NGÂN HÀNG (THEO CHƯƠNG / BÀI / MỨC ĐỘ / SỐ CÂU)</h3>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v80-targeted-builder-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
        +"<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-bottom:10px;'>"
          +"<div><label style='font-size:0.8rem;font-weight:700;'>1. Khối lớp:</label>"
            +"<select id='v80-grade' onchange='window.OTAP_V80.onGradeChange()'>"
              +"<option value='10'>Toán 10</option><option value='11'>Toán 11</option><option value='12'>Toán 12</option>"
            +"</select></div>"
          +"<div><label style='font-size:0.8rem;font-weight:700;'>2. Chương:</label>"
            +"<select id='v80-chapter' onchange='window.OTAP_V80.onChapterChange()'></select></div>"
          +"<div><label style='font-size:0.8rem;font-weight:700;'>3. Bài học:</label>"
            +"<select id='v80-lesson' onchange='window.OTAP_V80.updateStatsBanner()'></select></div>"
        +"</div>"
        +"<div id='v80-stats-banner' style='padding:8px 12px;border-radius:8px;background:#f8fafc;border:1px solid #cbd5e1;font-size:0.83rem;margin-bottom:10px;'></div>"
        +"<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:10px;'>"
          +"<div><label style='font-size:0.8rem;font-weight:700;'>4. Dạng câu hỏi:</label>"
            +"<select id='v80-type'>"
              +"<option value='mcq'>Trắc nghiệm 4 lựa chọn (MCQ)</option>"
              +"<option value='short'>Trả lời ngắn (Short)</option>"
              +"<option value='tf'>Đúng / Sai (4 ý a–d)</option>"
              +"<option value='mix'>Hỗn hợp (MCQ + ĐS + Short)</option>"
            +"</select></div>"
          +"<div><label style='font-size:0.8rem;font-weight:700;'>5. Mức độ:</label>"
            +"<select id='v80-level'>"
              +"<option value='NB'>NB – Nhận biết (≤ 25 từ, 1 bước)</option>"
              +"<option value='TH'>TH – Thông hiểu (25–55 từ, 2 bước)</option>"
              +"<option value='VD'>VD – Vận dụng thực tế (55–90 từ, ≥ 3 bước)</option>"
            +"</select></div>"
          +"<div><label style='font-size:0.8rem;font-weight:700;'>6. Số câu cần soạn (1–15):</label>"
            +"<input type='number' id='v80-count' min='1' max='15' value='5' style='width:100%;padding:7px 9px;border:1px solid #cbd5e1;border-radius:7px;font-weight:700;'></div>"
        +"</div>"
        +"<div style='margin-bottom:8px;'>"
          +"<label style='font-size:0.8rem;font-weight:700;'>7. Yêu cầu thêm (tùy chọn):</label>"
          +"<input type='text' id='v80-note' placeholder='VD: Số đẹp, ưu tiên bài toán thực tế ngắn gọn, kèm BBT trong lời giải...' style='width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:7px;font-size:0.84rem;'>"
        +"</div>"
        +"<div style='margin-bottom:10px;padding:7px 10px;border-radius:7px;background:#f5f3ff;border:1px solid #ddd6fe;font-size:0.81rem;'>"
          +"<label style='display:flex;align-items:center;gap:7px;cursor:pointer;font-weight:700;color:#5b21b6;'>"
            +"<input type='checkbox' id='v82-include-diagram' checked style='width:16px;height:16px;'>"
            +"<span>🎨 Kèm mã vẽ hình SVG siêu nhẹ ([DIAGRAM:...]) cho bài hình học / BBT / đồ thị / thực tế (không làm nặng web, cấm vẽ thừa ở bài đại số/xác suất)</span>"
          +"</label>"
        +"</div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;'>"
          +"<button type='button' id='v80-btn-gen-api' class='btn btn-success btn-sm' style='font-weight:800;' onclick='window.OTAP_V80.generateViaApi()'>⚡ Cách 1: AI sinh &amp; nạp thẳng vào Ngân hàng</button>"
          +"<button type='button' class='btn btn-sm' style='background:#0284c7;color:#fff;font-weight:800;' onclick='window.OTAP_V80.copyPrompt0d()'>📋 Cách 2: Copy Prompt 0đ (Gemini Pro Web)</button>"
        +"</div>"
        +"<div id='v80-status' style='font-size:0.83rem;font-weight:700;color:#0369a1;margin-bottom:8px;'></div>"
        +"<div style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px;'>"
          +"<div style='font-size:0.8rem;font-weight:700;color:#334155;margin-bottom:5px;'>📥 Dán mảng JSON [...] từ Gemini Pro (Cách 2) để nạp thẳng vào đúng Chương / Bài / Mức độ:</div>"
          +"<textarea id='v80-json-input' rows='4' placeholder='Dán mảng JSON [...] vào đây rồi bấm Nạp vào Ngân hàng...' style='width:100%;font-family:monospace;font-size:0.78rem;padding:8px;border:1px solid #94a3b8;border-radius:6px;'></textarea>"
          +"<div style='display:flex;justify-content:flex-end;margin-top:6px;'>"
            +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V80.importJsonToBank()'>📥 Nạp JSON vào Ngân hàng</button>"
          +"</div>"
        +"</div>"
      +"</div>";
    document.body.appendChild(modal);
  }

  const gSel=document.getElementById("v80-grade");
  if(gSel)gSel.value=g;
  onGradeChangeV80();
  modal.classList.remove("hidden");
}

function onGradeChangeV80(){
  const g=(document.getElementById("v80-grade")&&document.getElementById("v80-grade").value)||"12";
  const chSel=document.getElementById("v80-chapter");
  const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
  if(chSel){
    chSel.innerHTML=chs.map(function(c){
      const st=getLessonStatsV80(g,c.id,"ALL");
      return "<option value='"+escV80(c.id)+"'>"+escV80(c.title)+" ("+st.total+" câu)</option>";
    }).join("");
  }
  onChapterChangeV80();
}

function onChapterChangeV80(){
  const g=(document.getElementById("v80-grade")&&document.getElementById("v80-grade").value)||"12";
  const chId=(document.getElementById("v80-chapter")&&document.getElementById("v80-chapter").value)||"";
  const lsSel=document.getElementById("v80-lesson");
  const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
  const chObj=chs.find(function(c){return c.id===chId;})||chs[0];
  const lessons=(chObj&&chObj.lessons)||[];
  if(lsSel){
    lsSel.innerHTML=lessons.map(function(l){
      const st=getLessonStatsV80(g,chId,l.id);
      return "<option value='"+escV80(l.id)+"'>"+escV80(l.title)+" (NB:"+st.nb+" · TH:"+st.th+" · VD:"+st.vd+")</option>";
    }).join("");
  }
  updateStatsBannerV80();
}

function updateStatsBannerV80(){
  const g=(document.getElementById("v80-grade")&&document.getElementById("v80-grade").value)||"12";
  const chId=(document.getElementById("v80-chapter")&&document.getElementById("v80-chapter").value)||"";
  const lsId=(document.getElementById("v80-lesson")&&document.getElementById("v80-lesson").value)||"";
  const el=document.getElementById("v80-stats-banner");
  if(!el)return;
  const st=getLessonStatsV80(g,chId,lsId);
  const badge=function(lbl,cnt,minGood){
    const low=cnt<minGood;
    return "<span style='display:inline-block;padding:2px 8px;border-radius:999px;margin-right:6px;font-weight:800;background:"+(low?"#fef2f2":"#ecfdf5")+";border:1px solid "+(low?"#fca5a5":"#6ee7b7")+";color:"+(low?"#b91c1c":"#065f46")+";'>"+lbl+": "+cnt+(low?" (Thiếu)":" ✓")+"</span>";
  };
  el.innerHTML="<b>📊 Tồn kho bài đang chọn ("+st.total+" câu):</b> "
    +badge("NB",st.nb,4)+badge("TH",st.th,3)+badge("VD",st.vd,3)
    +"<div style='font-size:0.78rem;color:#1e3a8a;margin-top:5px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;'>"
      +"<span>🧩 <b>Riêng Đúng/Sai ("+st.tf+" câu):</b> NB: <b>"+st.tfNb+"</b> · TH: <b>"+st.tfTh+"</b> · VD: <b>"+st.tfVd+"</b></span>"
      +"<button type='button' class='btn btn-outline btn-xs' style='padding:2px 8px;font-size:0.74rem;border-color:#2563eb;color:#1d4ed8;' onclick='window.OTAP_V92&&window.OTAP_V92.repairLegacyTfLevelsInBank(true)'>🔧 Chuẩn hóa mức ĐS cũ</button>"
    +"</div>"
    +"<div style='font-size:0.75rem;color:#64748b;margin-top:3px;'>💡 Gợi ý cho <b>Tháp Năng Lực &amp; Ma trận</b>: mỗi bài (kể cả Bài tập cuối chương) nên có đủ <b>NB, TH, VD</b> cho cả Trắc nghiệm &amp; Đúng/Sai.</div>";
}

function buildTargetedPromptV80(){
  const g=(document.getElementById("v80-grade")&&document.getElementById("v80-grade").value)||"12";
  const chSel=document.getElementById("v80-chapter");
  const lsSel=document.getElementById("v80-lesson");
  const chId=(chSel&&chSel.value)||"";
  const lsId=(lsSel&&lsSel.value)||"";
  const lsTitle=(lsSel&&lsSel.options[lsSel.selectedIndex]&&lsSel.options[lsSel.selectedIndex].text)||lsId;
  const qType=(document.getElementById("v80-type")&&document.getElementById("v80-type").value)||"mcq";
  const qLevel=(document.getElementById("v80-level")&&document.getElementById("v80-level").value)||"NB";
  const count=Math.max(1,Math.min(15,parseInt((document.getElementById("v80-count")&&document.getElementById("v80-count").value)||"5",10)||5));
  const note=((document.getElementById("v80-note")&&document.getElementById("v80-note").value)||"").trim();

  const isBtcc=/_BTCC$|_BT$/i.test(lsId)||/cuối\s*chương|ôn\s*tập\s*chương/i.test(lsTitle);
  const typeDesc=qType==="mix"
    ?"hỗn hợp gồm Trắc nghiệm (\"mcq\"), Đúng/Sai (\"tf\") và Trả lời ngắn (\"short\")"
    :(qType==="mcq"?"Trắc nghiệm 4 phương án (\"mcq\", answer là số nguyên 0..3)"
      :(qType==="tf"?"Đúng/Sai 4 ý a–d (\"tf\", BẮT BUỘC giữ \"level\":\""+qLevel+"\", đủ 4 mệnh đề trong \"statements\", KHÔNG toàn Đúng hoặc toàn Sai)":"Trả lời ngắn (\"short\", answer là 1 số duy nhất ≤ 4 ký tự, dấu phẩy thập phân)"));

  const tfLevelRule=qType==="tf"
    ?(qLevel==="NB"
      ?"- CHUẨN CÂU ĐÚNG/SAI MỨC NB (4 ý NB): Đề dẫn ngắn gọn, CẢ 4 Ý a, b, c, d ĐỀU Ở MỨC NHẬN BIẾT (4 câu NB — kiểm tra trực tiếp định nghĩa/tính chất/công thức/đọc bảng hoặc đồ thị ≤ 1 bước, mỗi statement gắn \"level\":\"NB\").\n"
      :(qLevel==="TH"
        ?"- CHUẨN CÂU ĐÚNG/SAI MỨC TH (2 NB + 2 TH): Đúng 2 ý a, b ở mức Nhận biết (\"level\":\"NB\") VÀ 2 ý c, d ở mức Thông hiểu (\"level\":\"TH\", biến đổi/tính toán 2 bước).\n"
        :"- CHUẨN CÂU ĐÚNG/SAI MỨC VD (2 NB + 1 TH + 1 VD): Đúng 2 ý a, b ở mức Nhận biết (\"level\":\"NB\"), 1 ý c ở mức Thông hiểu (\"level\":\"TH\") VÀ 1 ý d ở mức Vận dụng (\"level\":\"VD\", tổng hợp/mô hình hóa ≥ 3 bước).\n"))
    :"";

  const tfStmtLevels=qLevel==="NB"?["NB","NB","NB","NB"]:(qLevel==="TH"?["NB","NB","TH","TH"]:["NB","NB","TH","VD"]);
  const jsonSchemaLine=qType==="tf"
    ?"[{\"grade\":\""+g+"\",\"chapterId\":\""+chId+"\",\"lessonId\":\""+lsId+"\",\"type\":\"tf\",\"level\":\""+qLevel+"\",\"q\":\"Đề dẫn...\",\"statements\":[{\"text\":\"Mệnh đề a\",\"correct\":true,\"level\":\""+tfStmtLevels[0]+"\",\"explain\":\"Giải thích a\"},{\"text\":\"Mệnh đề b\",\"correct\":false,\"level\":\""+tfStmtLevels[1]+"\",\"explain\":\"Giải thích b\"},{\"text\":\"Mệnh đề c\",\"correct\":true,\"level\":\""+tfStmtLevels[2]+"\",\"explain\":\"Giải thích c\"},{\"text\":\"Mệnh đề d\",\"correct\":false,\"level\":\""+tfStmtLevels[3]+"\",\"explain\":\"Giải thích d\"}],\"solution\":\"a) Đúng: ...\\nb) Sai: ...\\nc) Đúng: ...\\nd) Sai: ...\"}]"
    :(qType==="mcq"
      ?"[{\"grade\":\""+g+"\",\"chapterId\":\""+chId+"\",\"lessonId\":\""+lsId+"\",\"type\":\"mcq\",\"level\":\""+qLevel+"\",\"q\":\"Đề bài...\",\"options\":[\"PA A\",\"PA B\",\"PA C\",\"PA D\"],\"answer\":0,\"solution\":\"Lời giải chi tiết...\"}]"
      :(qType==="short"
        ?"[{\"grade\":\""+g+"\",\"chapterId\":\""+chId+"\",\"lessonId\":\""+lsId+"\",\"type\":\"short\",\"level\":\""+qLevel+"\",\"q\":\"Đề bài...\",\"answer\":\"12,5\",\"solution\":\"Lời giải chi tiết...\"}]"
        :"[{\"grade\":\""+g+"\",\"chapterId\":\""+chId+"\",\"lessonId\":\""+lsId+"\",\"type\":\"mcq|tf|short\",\"level\":\""+qLevel+"\",\"q\":\"...\",\"options\":[...],\"statements\":[{\"text\":\"...\",\"correct\":true,\"explain\":\"...\"}],\"answer\":0,\"solution\":\"...\"}]"));

  const includeDiag=Boolean(!document.getElementById("v82-include-diagram")||document.getElementById("v82-include-diagram").checked);
  const legalScenes=((global.OTAP_GRADE_SCENE_POOL&&global.OTAP_GRADE_SCENE_POOL[g])||[]).join(", ");
  const diagramClause=includeDiag
    ?("- QUY TẮC VẼ HÌNH SVG SIÊU NHẸ (2 NHÓM — KHÔNG LÀM NẶNG WEB):\n"
      +"  • Nhóm A (NÊN gắn thẻ [DIAGRAM:{...}] tham số chuẩn): Hình học 2D/3D/Oxyz, Parabol/cầu vòm, Đo đạc góc–khoảng cách, Đồ thị/BBT, Mẫu ghép nhóm.\n"
      +"  • Nhóm B (KHÔNG ép vẽ hình thừa): Mệnh đề, Tập hợp, Tổ hợp–Xác suất, Lãi suất–Kinh doanh, Cấp số, Mũ–Logarit → chỉ trình bày chữ + bảng số liệu HTML <table> gọn nếu cần. CẤM tự viết thẻ <svg> tự do.\n"
      +"  • Các mẫu [DIAGRAM:{...}] hợp lệ của web:\n"
      +"    + Bảng biến thiên (đặt trong 'solution'): [DIAGRAM:{\"diagramType\":\"variation\",\"x\":[\"-∞\",\"-1\",\"1\",\"+∞\"],\"yp\":[\"+\",\"0\",\"-\",\"0\",\"+\"],\"y\":[\"-∞\",\"4\",\"0\",\"+∞\"],\"yPos\":[\"low\",\"high\",\"low\",\"high\"]}]\n"
      +"    + Hình 3D: [DIAGRAM:{\"diagramType\":\"solid_3d\",\"shape\":\"cube|rectangular_prism|pyramid_quad|tetrahedron|prism_tri\",\"labels\":[...]}]\n"
      +"    + Hình phẳng 2D: [DIAGRAM:{\"diagramType\":\"polygon_2d\",\"shape\":\"triangle|right_triangle|trapezoid|parallelogram|rectangle|regular_hexagon|circle_chord\"}]\n"
      +(legalScenes?("    + Thực tế (CHỈ chọn scene Toán "+g+": "+legalScenes+"): [DIAGRAM:{\"diagramType\":\"realworld\",\"scene\":\"...\"}]\n"):"")
      +"  • CHỐNG LỘ ĐÁP ÁN: Nếu đề đã cho sẵn công thức tường minh (y=..., C(x)=...) ở mức TH/VD thì KHÔNG gắn đồ thị/BBT ghi sẵn đáp số vào 'q', chỉ gắn vào 'solution'.\n")
    :"- Chỉ trình bày văn bản & LaTeX chuẩn, KHÔNG gắn hình vẽ hay thẻ <svg>.\n";

  const prompt=
    "Bạn là Giáo viên Toán THPT chuyên nghiệp (GDPT 2018 – Kết nối tri thức).\n"
    +"NHIỆM VỤ: Soạn ĐÚNG "+count+" câu hỏi Toán "+g+" cho bài: "+lsTitle+"\n"
    +"KHÓA CỨNG NHÃN JSON (TUYỆT ĐỐI KHÔNG TỰ ĐỔI): \"grade\":\""+g+"\", \"chapterId\":\""+chId+"\", \"lessonId\":\""+lsId+"\", \"level\":\""+qLevel+"\""+(qType!=="mix"?", \"type\":\""+qType+"\"":"")+".\n"
    +(isBtcc?"- ĐÂY LÀ BÀI TẬP CUỐI CHƯƠNG: tổng hợp kiến thức trọng tâm của cả "+chId+" nhưng BẮT BUỘC giữ nguyên \"lessonId\":\""+lsId+"\" (CẤM đổi sang B1/B2).\n":"")
    +"- Dạng câu: "+typeDesc+".\n"
    +"- Mức độ: \""+qLevel+"\" (NB: 1 bước, ≤ 25 từ; TH: 2 bước, 25–55 từ; VD: ≥ 3 bước tự mô hình hóa thực tế, 55–90 từ).\n"
    +tfLevelRule
    +"- Số liệu ĐẸP, giải chi tiết từng bước khớp 100% đáp án. JSON thuần chuẩn (true/false viết thường, không dấu phẩy thừa, mọi LaTeX dùng 2 dấu gạch chéo \\\\frac, \\\\sqrt, KHÔNG nhét câu tiếng Việt vào $...$). KHÔNG dùng y''.\n"
    +diagramClause
    +(note?"- Yêu cầu thêm của giáo viên: "+note+"\n":"")
    +"\nCHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON [...] gồm đủ "+count+" câu đúng cấu trúc sau:\n"
    +jsonSchemaLine;

  return {prompt:prompt,grade:g,chapterId:chId,lessonId:lsId,qType:qType,qLevel:qLevel,count:count};
}

function normalizeTfStatementsV92Local(rawStmts){
  if(!Array.isArray(rawStmts))return [];
  return rawStmts.slice(0,4).map(function(st){
    if(typeof st==="string")return {text:st.trim(),correct:false,explain:""};
    if(!st||typeof st!=="object")return {text:"",correct:false,explain:""};
    let corr=st.correct;
    if(typeof corr!=="boolean"){
      const s=String(corr==null?(st.isCorrect!=null?st.isCorrect:st.ans):corr).trim().toLowerCase();
      corr=(s==="true"||s==="1"||s==="đúng"||s==="dung"||s==="đ"||s==="d");
    }
    return {
      text:String(st.text||st.statement||st.content||"").trim(),
      correct:Boolean(corr),
      explain:String(st.explain||st.explanation||"").trim(),
      level:st.level?String(st.level).toUpperCase().trim():""
    };
  });
}

function registerGeneratedQuestionsToBankV80(arr,meta){
  if(!Array.isArray(arr)||!arr.length)return 0;
  const now=Date.now();
  const oid=(typeof global.otapGetCurrentUserOwnerId==="function")?global.otapGetCurrentUserOwnerId():"";
  const targetG=String(meta.grade||"12");
  const targetCh=String(meta.chapterId||"");
  const targetLs=String(meta.lessonId||"");
  const targetLvRaw=String(meta.qLevel||"TH").toUpperCase().trim();
  const targetLv=(targetLvRaw==="NB"||targetLvRaw==="TH"||targetLvRaw==="VD")?targetLvRaw:(targetLvRaw==="VDC"?"VD":"TH");

  const prepared=arr.filter(function(q){return q&&typeof q==="object"&&q.q;}).map(function(q,idx){
    const rawTp=String(q.type||(meta.qType&&meta.qType!=="mix"?meta.qType:"mcq")).toLowerCase().trim();
    const normTp=["mcq","tf","short","essay"].indexOf(rawTp)>=0?rawTp:(Array.isArray(q.statements)&&q.statements.length>=2?"tf":"mcq");

    // V92 FIX: Giữ nguyên & chuẩn hóa level (NB / TH / VD) cho CẢ câu Đúng/Sai ("tf") — KHÔNG xóa về ""!
    const qLvRaw=String(q.level||"").toUpperCase().trim();
    const qLvNorm=(qLvRaw==="NB"||qLvRaw==="TH"||qLvRaw==="VD")?qLvRaw:(qLvRaw==="VDC"?"VD":"");
    const finalLv=(meta.qType==="mix"&&qLvNorm)?qLvNorm:(targetLv||qLvNorm||"TH");

    // V92 FIX: Khóa đúng grade/chapterId/lessonId người dùng đã chọn (đặc biệt Bài tập cuối chương _BTCC/_BT!)
    const canonLoc=(global.OTAP_V92&&typeof global.OTAP_V92.resolveCanonicalLesson==="function")
      ?global.OTAP_V92.resolveCanonicalLesson(targetG,targetCh||q.chapterId,targetLs&&targetLs!=="ALL"?targetLs:q.lessonId)
      :{grade:targetG,chapterId:targetCh||String(q.chapterId||""),lessonId:(targetLs&&targetLs!=="ALL")?targetLs:String(q.lessonId||"")};

    const copy=Object.assign({},q,{
      id:String(q.id||("V92_"+canonLoc.grade+"_"+canonLoc.lessonId+"_"+normTp.toUpperCase()+"_"+finalLv+"_"+now+"_"+(idx+1))),
      grade:canonLoc.grade,
      chapterId:canonLoc.chapterId,
      lessonId:canonLoc.lessonId,
      type:normTp,
      level:finalLv,
      _lockedLesson:Boolean(targetLs&&targetLs!=="ALL"),
      _lockedLevel:true,
      _fromTargetedBuilder:true,
      _bankEditedTs:now,
      _ownerId:oid
    });
    if(normTp==="tf"){
      copy.statements=normalizeTfStatementsV92Local(copy.statements);
      delete copy.options;
    }else if(normTp==="mcq"){
      if(Array.isArray(copy.options))copy.options=copy.options.map(function(o){return String(o||"").replace(/^[A-D][\.\)]\s*/i,"").trim();});
      if(global.OTAP_V93&&typeof global.OTAP_V93.resolveVerifiedMcqAnswer==="function"){
        global.OTAP_V93.resolveVerifiedMcqAnswer(copy,true);
      }else if(typeof copy.answer==="string"){
        const _mL=copy.answer.trim().toUpperCase();
        if(/^[A-D]$/.test(_mL))copy.answer="ABCD".indexOf(_mL);
        else if(/^[0-3]$/.test(_mL))copy.answer=parseInt(_mL,10);
      }
    }
    if(global.OTAP_V66&&typeof global.OTAP_V66.fixLiteralNewlines==="function"){
      copy.q=global.OTAP_V66.fixLiteralNewlines(copy.q);
      if(copy.solution)copy.solution=global.OTAP_V66.fixLiteralNewlines(copy.solution);
      if(Array.isArray(copy.statements)){
        copy.statements.forEach(function(st){
          if(st&&st.text)st.text=global.OTAP_V66.fixLiteralNewlines(st.text);
          if(st&&st.explain)st.explain=global.OTAP_V66.fixLiteralNewlines(st.explain);
        });
      }
    }
    copy._rawSource={
      q:copy.q,
      options:Array.isArray(copy.options)?copy.options.slice():undefined,
      statements:Array.isArray(copy.statements)?copy.statements.map(function(s){return Object.assign({},s);}):undefined,
      answer:copy.answer,
      solution:copy.solution||""
    };
    if(typeof global.applyMathTypeConversionToQuestion==="function"){
      try{global.applyMathTypeConversionToQuestion(copy,false);}catch(_){}
    }
    copy.level=finalLv;
    copy.grade=canonLoc.grade;
    copy.chapterId=canonLoc.chapterId;
    copy.lessonId=canonLoc.lessonId;
    return copy;
  });

  if(!prepared.length)return 0;
  if(typeof global.REGISTER_QUESTIONS==="function"){
    global.REGISTER_QUESTIONS(prepared,{overrideExisting:true});
  }
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      const byId=new Map(saved.map(function(x,i){return [x&&x.id,i];}));
      prepared.forEach(function(it){
        if(byId.has(it.id))saved[byId.get(it.id)]=it;
        else saved.push(it);
      });
      global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
    }
  }catch(_){}

  onChapterChangeV80();
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
  if(typeof global.renderMatrixBuilderTable==="function"){
    const mb=document.getElementById("view-matrix-builder");
    if(mb&&!mb.classList.contains("hidden"))global.renderMatrixBuilderTable();
  }
  return prepared.length;
}

function copyPrompt0dV80(){
  const info=buildTargetedPromptV80();
  const stEl=document.getElementById("v80-status");
  if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function"){
    navigator.clipboard.writeText(info.prompt).then(function(){
      if(stEl){
        stEl.style.color="#0369a1";
        stEl.textContent="📋 Đã sao chép Prompt soạn "+info.count+" câu ("+info.qLevel+")! Thầy dán sang Gemini Pro (0đ) rồi dán mảng JSON trả về vào ô bên dưới.";
      }
    },function(){window.prompt("Ctrl+C để sao chép:",info.prompt);});
  }else{
    window.prompt("Ctrl+C để sao chép:",info.prompt);
  }
}

function importJsonToBankV80(){
  const inp=document.getElementById("v80-json-input");
  const stEl=document.getElementById("v80-status");
  const raw=(inp&&inp.value||"").trim();
  if(!raw){alert("Thầy hãy dán mảng JSON [...] vào ô trước khi bấm Nạp.");return;}
  try{
    let arr=[];
    if(global.OTAP_V92&&typeof global.OTAP_V92.parseResilientQuestionJson==="function"){
      arr=global.OTAP_V92.parseResilientQuestionJson(raw);
    }else{
      const cleaned=raw.replace(/^```(?:json)?\s*/i,"").replace(/```\s*$/i,"").trim()
        .replace(/:\s*True\b/g,":true").replace(/:\s*False\b/g,":false").replace(/:\s*None\b/g,":null")
        .replace(/,\s*([}\]])/g,"$1");
      const mArr=cleaned.match(/\[[\s\S]*\]/);
      const mObj=cleaned.match(/\{[\s\S]*\}/);
      const parsed=mArr?JSON.parse(mArr[0]):(mObj?JSON.parse(mObj[0]):null);
      arr=Array.isArray(parsed)?parsed:(Array.isArray(parsed&&parsed.questions)?parsed.questions:(parsed?[parsed]:[]));
    }
    if(!Array.isArray(arr)||!arr.length)throw new Error("Không tìm thấy câu hỏi nào trong dữ liệu JSON vừa dán.");
    const info=buildTargetedPromptV80();
    const added=registerGeneratedQuestionsToBankV80(arr,info);
    if(inp)inp.value="";
    const summary="✅ Đã nạp thành công +"+added+" câu mới vào Ngân hàng (Toán "+info.grade+" · "+info.lessonId+" · Mức "+info.qLevel+")!";
    if(stEl){stEl.style.color="#065f46";stEl.textContent=summary;}
    alert(summary);
  }catch(err){
    alert("❌ Lỗi đọc JSON: "+(err&&err.message?err.message:String(err)));
  }
}

async function generateViaApiV80(){
  const info=buildTargetedPromptV80();
  const stEl=document.getElementById("v80-status");
  const btn=document.getElementById("v80-btn-gen-api");
  const accCode=global.currentUser&&global.currentUser.accountCode;
  const apiKey=((document.getElementById("ai-gemini-key")&&document.getElementById("ai-gemini-key").value)
    ||(accCode&&localStorage.getItem("GEMINI_API_KEY_CFG_"+accCode))
    ||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();

  if(!apiKey){
    alert("⚠️ Chưa có Gemini API Key. Thầy có thể bấm '📋 Cách 2: Copy Prompt 0đ (Gemini Pro Web)' — hoàn toàn miễn phí không cần Key!");
    return;
  }
  if(global.OTAP_V50&&typeof global.OTAP_V50.clearStopGuard==="function")global.OTAP_V50.clearStopGuard();

  if(btn){btn.disabled=true;btn.textContent="⏳ AI đang soạn "+info.count+" câu...";}
  if(stEl){stEl.style.color="#5b21b6";stEl.textContent="⏳ AI đang soạn "+info.count+" câu mức "+info.qLevel+" cho "+info.lessonId+"...";}

  try{
    const objPrompt=info.prompt+"\n(Bọc mảng kết quả trong object JSON: {\"questions\":[...]})";
    const res=await global.callGeminiJsonObject(objPrompt,apiKey);
    const arr=Array.isArray(res)?res:(Array.isArray(res&&res.questions)?res.questions:[]);
    if(!arr.length)throw new Error("AI chưa trả về danh sách câu hỏi hợp lệ.");
    const added=registerGeneratedQuestionsToBankV80(arr,info);
    if(stEl){
      stEl.style.color="#065f46";
      stEl.textContent="✅ AI đã soạn & nạp thành công +"+added+" câu mới vào Ngân hàng (Toán "+info.grade+" · "+info.lessonId+")!";
    }
    alert("✅ Đã soạn & nạp thành công +"+added+" câu mới vào Ngân hàng!");
  }catch(err){
    if(stEl){stEl.style.color="#dc2626";stEl.textContent="❌ Lỗi AI: "+(err&&err.message?err.message:String(err));}
  }finally{
    if(btn){btn.disabled=false;btn.textContent="⚡ Cách 1: AI sinh & nạp thẳng vào Ngân hàng";}
  }
}

/* =========================================================================
   GẮN NÚT "✨ Soạn câu thiếu" VÀO TAB NGÂN HÀNG & THẺ THÁP NĂNG LỰC
   ========================================================================= */
function mountTargetedBuilderButtonsV80(){
  if(!isStaffV80())return;

  // 1. Trong tab Ngân hàng (đưa vào ngay thanh nút chính cạnh Bổ sung BBT)
  const bankPanel=document.getElementById("panel-bank");
  if(bankPanel&&!bankPanel.classList.contains("hidden")){
    const actions=bankPanel.querySelector(".panel-actions");
    if(actions&&!document.getElementById("v80-btn-bank-builder")){
      const btn=document.createElement("button");
      btn.id="v80-btn-bank-builder";
      btn.type="button";
      btn.className="btn btn-sm";
      btn.style.cssText="background:#2563eb;color:#fff;font-weight:700;";
      btn.textContent="✨ Soạn câu thiếu";
      btn.title="Soạn bổ sung câu hỏi còn thiếu theo Khối / Chương / Bài / Mức độ / Số câu";
      btn.onclick=function(){openTargetedBankBuilderModalV80(getActiveGradeV80());};
      const bbtBtn=document.getElementById("v72-btn-bank-bbt");
      if(bbtBtn&&bbtBtn.parentNode===actions){
        actions.insertBefore(btn,bbtBtn);
      }else{
        actions.appendChild(btn);
      }
    }
  }

  // 2. Trong thẻ Tháp Năng Lực 10 Cấp (chỉ hiện cho GV/Admin để bổ sung kho nhanh)
  const masteryCard=document.getElementById("v79-practice-mastery-card");
  if(masteryCard&&!document.getElementById("v80-btn-mastery-builder")){
    const evBtn=masteryCard.querySelector("button[onclick*='openEvidenceModal']");
    if(evBtn&&evBtn.parentNode){
      const btn=document.createElement("button");
      btn.id="v80-btn-mastery-builder";
      btn.type="button";
      btn.className="btn btn-sm";
      btn.style.cssText="background:#2563eb;color:#fff;font-weight:700;";
      btn.textContent="✨ Soạn bổ sung câu";
      btn.onclick=function(){openTargetedBankBuilderModalV80(getActiveGradeV80());};
      evBtn.parentNode.appendChild(btn);
    }
  }
}

function installV80Hooks(){
  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v80Wrapped){
    const origB=global.renderQuestionBankTreePanel;
    const wrapB=function(){
      const r=origB.apply(this,arguments);
      setTimeout(mountTargetedBuilderButtonsV80,70);
      return r;
    };
    wrapB._v80Wrapped=true;
    global.renderQuestionBankTreePanel=wrapB;
  }
  if(typeof global.renderPracticePanel==="function"&&!global.renderPracticePanel._v80Wrapped){
    const origP=global.renderPracticePanel;
    const wrapP=function(){
      const r=origP.apply(this,arguments);
      setTimeout(mountTargetedBuilderButtonsV80,70);
      return r;
    };
    wrapP._v80Wrapped=true;
    global.renderPracticePanel=wrapP;
  }
}

installV80Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV80Hooks();
    mountTargetedBuilderButtonsV80();
  });
}else{
  mountTargetedBuilderButtonsV80();
}

global.OTAP_V80={
  version:"92.0-tf-level-btcc-strict-json",
  openModal:openTargetedBankBuilderModalV80,
  onGradeChange:onGradeChangeV80,
  onChapterChange:onChapterChangeV80,
  updateStatsBanner:updateStatsBannerV80,
  generateViaApi:generateViaApiV80,
  copyPrompt0d:copyPrompt0dV80,
  importJsonToBank:importJsonToBankV80
};
})(window);
