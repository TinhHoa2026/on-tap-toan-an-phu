(function(global){
"use strict";

/* ============================================================================
   V94 — TỔNG HỢP 4 NÂNG CẤP TRỌNG TÂM (KHÔNG LÀM NẶNG index.html)
   1. Xem toàn câu (Full MathType + Bảng/Hình + Đáp án + Lời giải) & Chuyển nhãn
      tại chỗ (Khối -> Chương -> Bài -> Mức độ) trong hộp thoại Rà soát YCCĐ.
   2. Chuyên gia giải & kiểm định lại toàn bộ ngân hàng theo Bài/Chương/Khối:
      - Lớp 1 (0đ API): Tính toán số học (bắt lỗi 4+(-2)=4, lệch phân số 860/20),
        bắt thiếu cụm "làm tròn" cho câu short thập phân, dọn \left. / \right. thừa.
      - Lớp 2 (AI Blind-Solve): Giải độc lập đề bài (ẩn đáp án cũ) theo lô 5 câu.
   3. Hộp thư Học sinh báo câu lỗi (trong lúc làm bài & khi xem lại lời giải):
      - Cho phép báo lỗi nhanh (để trống mô tả) hoặc chọn nhóm lỗi + ghi chú.
      - Giao diện GV xem lỗi có đủ: Xem toàn câu, Dán nhãn tại chỗ, Sửa đề & Chốt.
   4. Khóa "Đã xác nhận đúng" (Teacher Certified Lock):
      - Mọi câu GV đã xác nhận đúng nhãn / đúng chất lượng sẽ được gắn cờ
        _teacherCertified = true và lưu ID vào OTAP_TEACHER_CERTIFIED_IDS_V94.
      - Các chức năng rà soát YCCĐ, kiểm định toán học, sửa tự động sẽ BỎ QUA
        hoàn toàn các câu đã xác nhận để tiết kiệm thời gian.
   ============================================================================ */

const CERT_STORE_KEY = "OTAP_TEACHER_CERTIFIED_IDS_V94";
const BUG_STORE_KEY  = "OTAP_QUESTION_BUG_REPORTS_V94";
const AUDIT_LOG_KEY  = "OTAP_EXPERT_AUDIT_CACHE_V94";

let _activeBugCtx = null;

function escH(s){
  return String(s ?? "")
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;");
}

function readJsonStore(key, fallback){
  try{
    if(typeof global.otapReadJson === "function"){
      const v = global.otapReadJson(key, fallback);
      if(v !== undefined && v !== null) return v;
    }
  }catch(_){}
  try{
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  }catch(_){
    return fallback;
  }
}

function writeJsonStore(key, val){
  try{
    if(typeof global.otapWriteJson === "function"){
      global.otapWriteJson(key, val);
      return;
    }
  }catch(_){}
  try{
    localStorage.setItem(key, JSON.stringify(val));
  }catch(_){}
}

/* ============================================================================
   PHẦN 1: QUẢN LÝ KHÓA "ĐÃ XÁC NHẬN ĐÚNG" (BỎ QUA KHI CHỈNH SỬA / RÀ SOÁT)
   ============================================================================ */
function getCertifiedMap(){
  const obj = readJsonStore(CERT_STORE_KEY, {});
  return (obj && typeof obj === "object" && !Array.isArray(obj)) ? obj : {};
}
function saveCertifiedMap(mapObj){
  writeJsonStore(CERT_STORE_KEY, mapObj);
}
function isQuestionCertified(qOrId){
  const qid = (typeof qOrId === "object" && qOrId) ? qOrId.id : qOrId;
  if(!qid) return false;
  if(typeof qOrId === "object" && qOrId && qOrId._teacherCertified) return true;
  const map = getCertifiedMap();
  return Boolean(map[String(qid)]);
}
function setQuestionCertified(qOrId, flag, metaReason){
  const qid = (typeof qOrId === "object" && qOrId) ? qOrId.id : qOrId;
  if(!qid) return false;
  const map = getCertifiedMap();
  if(flag){
    map[String(qid)] = {
      at: new Date().toLocaleString("vi-VN"),
      reason: String(metaReason || "GV xác nhận đúng nhãn & chất lượng")
    };
  }else{
    delete map[String(qid)];
  }
  saveCertifiedMap(map);
  if(Array.isArray(global.ALL_QUESTIONS)){
    const hit = global.ALL_QUESTIONS.find(x => x && x.id === qid);
    if(hit){
      hit._teacherCertified = Boolean(flag);
      hit._teacherOverride = Boolean(flag);
      hit._bankEditedTs = Date.now();
    }
  }
  return Boolean(flag);
}
function countCertified(){
  return Object.keys(getCertifiedMap()).length;
}

/* ============================================================================
   PHẦN 2: HELPER ĐỒNG BỘ DỮ LIỆU CÂU HỎI & DỰNG FULL PREVIEW
   ============================================================================ */
function getTree(){
  return (typeof global.CURRICULUM_TREE !== "undefined" && global.CURRICULUM_TREE) ? global.CURRICULUM_TREE : {};
}
function findQuestionById(qid, examId, qIdx){
  if(qid && Array.isArray(global.ALL_QUESTIONS)){
    const hit = global.ALL_QUESTIONS.find(q => q && String(q.id) === String(qid));
    if(hit) return hit;
  }
  const custom = readJsonStore("CUSTOM_WORD_QUESTIONS", []);
  if(qid && Array.isArray(custom)){
    const hit2 = custom.find(q => q && String(q.id) === String(qid));
    if(hit2) return hit2;
  }
  if(examId){
    const localPools = readJsonStore("AI_CLONED_EXAM_POOLS", {});
    const arr = (Array.isArray(localPools[examId]) && localPools[examId].length)
      ? localPools[examId]
      : (global.PUBLISHED_EXAM_POOLS && global.PUBLISHED_EXAM_POOLS[examId]) || [];
    if(qid){
      const h = arr.find(q => q && String(q.id) === String(qid));
      if(h) return h;
    }
    if(typeof qIdx === "number" && qIdx >= 0 && arr[qIdx]) return arr[qIdx];
  }
  return null;
}

function persistQuestionUpdate(updatedQ, examId, qIdx){
  if(!updatedQ || !updatedQ.id) return;
  updatedQ._bankEditedTs = Date.now();
  if(Array.isArray(global.ALL_QUESTIONS)){
    const i = global.ALL_QUESTIONS.findIndex(q => q && q.id === updatedQ.id);
    if(i !== -1) global.ALL_QUESTIONS[i] = { ...global.ALL_QUESTIONS[i], ...updatedQ };
  }
  try{
    const custom = readJsonStore("CUSTOM_WORD_QUESTIONS", []);
    if(Array.isArray(custom)){
      const ci = custom.findIndex(q => q && q.id === updatedQ.id);
      if(ci !== -1){
        custom[ci] = { ...custom[ci], ...updatedQ };
      }else{
        custom.push({ ...updatedQ });
      }
      writeJsonStore("CUSTOM_WORD_QUESTIONS", custom);
    }
  }catch(_){}
  if(examId){
    try{
      const pools = readJsonStore("AI_CLONED_EXAM_POOLS", {});
      if(Array.isArray(pools[examId])){
        pools[examId] = pools[examId].map((q, idx) =>
          ((q && q.id === updatedQ.id) || idx === qIdx) ? { ...q, ...updatedQ } : q
        );
        writeJsonStore("AI_CLONED_EXAM_POOLS", pools);
      }
    }catch(_){}
    if(global.PUBLISHED_EXAM_POOLS && Array.isArray(global.PUBLISHED_EXAM_POOLS[examId])){
      global.PUBLISHED_EXAM_POOLS[examId] = global.PUBLISHED_EXAM_POOLS[examId].map((q, idx) =>
        ((q && q.id === updatedQ.id) || idx === qIdx) ? { ...q, ...updatedQ } : q
      );
    }
  }
}

function renderFullQuestionHtml(qObj){
  if(!qObj) return "<em>Không có dữ liệu câu hỏi.</em>";
  const qCopy = { ...qObj };
  let stem = String(qCopy.q || "");
  if(typeof global.convertLatexToMathTypeFormat === "function" && /\$/i.test(stem)){
    try{ stem = global.convertLatexToMathTypeFormat(stem, false, qCopy); }catch(_){}
  }
  let body = `<div style="font-size:0.94rem;line-height:1.65;color:#0f172a;margin-bottom:8px;">${stem}</div>`;
  otapReconcileMcqAnswerAndSolution(qCopy);
if(qCopy.type === "mcq" && Array.isArray(qCopy.options)){
    body += `<div style="display:grid;gap:4px;margin-bottom:8px;">` +
      qCopy.options.map((op, i) => {
        const isAns = Number(qCopy.answer) === i;
        return `<div style="padding:4px 8px;border-radius:6px;background:${isAns ? "#dcfce7" : "#f8fafc"};border:1px solid ${isAns ? "#86efac" : "#e2e8f0"};"><b>${"ABCD"[i]}.</b> ${op}${isAns ? ' <span style="color:#15803d;font-weight:800;">✓</span>' : ""}</div>`;
      }).join("") + `</div>`;
  }else if(qCopy.type === "tf" && Array.isArray(qCopy.statements)){
    body += `<div style="display:grid;gap:4px;margin-bottom:8px;">` +
      qCopy.statements.map((st, i) => {
        const isT = Boolean(st && st.correct);
        return `<div style="padding:4px 8px;border-radius:6px;background:#f8fafc;border:1px solid #e2e8f0;"><b>${"abcd"[i]})</b> ${st && st.text ? st.text : ""} — <b style="color:${isT ? "#059669" : "#dc2626"};">${isT ? "Đúng" : "Sai"}</b></div>`;
      }).join("") + `</div>`;
  }else if(qCopy.type === "short"){
    body += `<div style="margin-bottom:8px;padding:5px 9px;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:6px;font-weight:700;color:#065f46;">Đáp án chuẩn: ${escH(qCopy.answer ?? "")}</div>`;
  }
  if(qCopy.solution){
    let sol = String(qCopy.solution || "").replace(/\\right\./g,"").replace(/\\left\./g,"");
    body += `<div style="padding:8px 10px;background:#f8fafc;border-left:3px solid #2563eb;border-radius:4px;font-size:0.88rem;line-height:1.6;"><b>Lời giải:</b><br>${sol}</div>`;
  }
  return body;
}

/* ============================================================================
   PHẦN 3: BỘ KIỂM ĐỊNH TOÁN HỌC 0Đ (JS) + CHUYÊN GIA GIẢI LẠI THEO BÀI/CHƯƠNG/KHỐI
   ============================================================================ */
function cleanOrphanLatex(str){
  return String(str || "")
    .replace(/\\right\./g, "")
    .replace(/\\left\./g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}


function otapReconcileMcqAnswerAndSolution(qObj){
  if(!qObj || typeof qObj !== "object") return qObj;
  // V95 FIX: TUYỆT ĐỐI KHÔNG lấy qObj.answer=0 mặc định để ghi đè ngược chữ cái đúng trong lời giải!
  // Luôn dùng bộ đối chứng 6 lớp OTAP_V93 để sửa qObj.answer THEO lời giải toán học trước.
  if(qObj.type === "mcq" && Array.isArray(qObj.options) && qObj.options.length >= 2){
    if(global.OTAP_V93 && typeof global.OTAP_V93.resolveVerifiedMcqAnswer === "function"){
      global.OTAP_V93.resolveVerifiedMcqAnswer(qObj, true);
    }else if(typeof qObj.answer === "string"){
      const s = qObj.answer.trim().toUpperCase();
      if(/^[0-3]$/.test(s)) qObj.answer = parseInt(s, 10);
      else if(/^[A-D]$/.test(s)) qObj.answer = "ABCD".indexOf(s);
    }
  }else if(qObj.type === "short" && global.OTAP_V93 && typeof global.OTAP_V93.resolveVerifiedShortAnswer === "function"){
    global.OTAP_V93.resolveVerifiedShortAnswer(qObj, true);
  }else if(qObj.type === "tf" && global.OTAP_V93 && typeof global.OTAP_V93.reconcileTfStatementsWithSolution === "function"){
    global.OTAP_V93.reconcileTfStatementsWithSolution(qObj, true);
  }
  return qObj;
}

function quickMathAuditQuestion(q){
  const issues = [];
  if(!q || typeof q !== "object") return issues;
  if(isQuestionCertified(q)) return []; // BỎ QUA câu GV đã xác nhận đúng

  const rawQ = String((q._rawSource && q._rawSource.q) || q.q || "");
  const rawSol = String((q._rawSource && q._rawSource.solution) || q.solution || "");
  const plainQ = rawQ.replace(/<svg[\s\S]*?<\/svg>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();
  const plainSol = rawSol.replace(/<svg[\s\S]*?<\/svg>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();

  // 1. Lỗi \right. / \left. thừa (loi 4.jpg)
  if(/\\(?:left|right)\./.test(rawSol) || /\\(?:left|right)\./.test(rawQ)){
    issues.push({ code:"LATEX_ORPHAN", msg:"Còn sót mã LaTeX thừa (\\right. hoặc \\left.)." });
  }

  // 2. Thiếu yêu cầu làm tròn cho câu trả lời ngắn có số thập phân (loi 3.jpg)
  if(q.type === "short"){
    const ansStr = String(q.answer ?? "").replace(/<[^>]+>/g,"").replace(/\$/g,"").trim();
    if(/[.,]\d+/.test(ansStr) && !/làm tròn|hàng phần|chữ số thập phân/i.test(plainQ)){
      issues.push({ code:"MISSING_ROUNDING", msg:`Đáp án (${ansStr}) là số thập phân nhưng đề chưa ghi quy tắc làm tròn.` });
    }
  }

  // 3. Bắt lỗi cộng/trừ cơ bản sai kiểu 4 + (-2) = 4 (loi 4.jpg)
  const addParenRe = /(-?\d+(?:\.\d+)?)\s*\+\s*\(\s*(-?\d+(?:\.\d+)?)\s*\)\s*=\s*(-?\d+(?:\.\d+)?)/g;
  let m;
  while((m = addParenRe.exec(plainSol)) !== null){
    const a = parseFloat(m[1]), b = parseFloat(m[2]), claimed = parseFloat(m[3]);
    if(isFinite(a) && isFinite(b) && isFinite(claimed) && Math.abs((a + b) - claimed) > 1e-6){
      issues.push({ code:"WRONG_ARITH", msg:`Tính sai trong lời giải: ${a} + (${b}) = ${a + b} nhưng ghi ${claimed}.` });
    }
  }

  // 4. Bắt lỗi lệch giữa phép chia cuối \frac{860}{20} / 860/20 với q.answer (loi 5.jpg)
  if(q.type === "short"){
    const ansNum = parseFloat(String(q.answer ?? "").replace(",","."));
    const divMatches = [...plainSol.matchAll(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:[.,]\d+)?)/g)];
    if(divMatches.length > 0 && isFinite(ansNum)){
      const last = divMatches[divMatches.length - 1];
      const realVal = parseFloat(last[1]) / parseFloat(last[2]);
      if(isFinite(realVal) && Math.abs(realVal - ansNum) > 0.15){
        issues.push({ code:"ANSWER_MISMATCH", msg:`Nghi lệch đáp án: ${last[1]}/${last[2]} = ${Math.round(realVal*100)/100} nhưng Đáp án chuẩn ghi ${q.answer}.` });
      }
    }
  }
  return issues;
}

function ensureExpertModal(){
  if(document.getElementById("v94-expert-modal")) return;
  const wrap = document.createElement("div");
  wrap.id = "v94-expert-modal";
  wrap.className = "modal-backdrop hidden";
  wrap.style.zIndex = "1220";
  wrap.innerHTML = `
    <div class="modal-box" style="max-width:1020px;width:96%;max-height:92vh;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <h3 style="margin:0;color:#1e3a8a;">🧠 CHUYÊN GIA GIẢI &amp; KIỂM ĐỊNH NGÂN HÀNG (V94)</h3>
        <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('v94-expert-modal').classList.add('hidden')">✖ Đóng</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:10px;margin-bottom:10px;">
        <div>
          <label style="font-size:0.78rem;font-weight:700;">Khối:</label>
          <select id="v94-exp-grade" onchange="OTAP_V94.syncExpertChapters()" style="width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1;">
            <option value="12">Toán 12</option>
            <option value="11">Toán 11</option>
            <option value="10">Toán 10</option>
            <option value="ALL">Tất cả khối</option>
          </select>
        </div>
        <div>
          <label style="font-size:0.78rem;font-weight:700;">Chương:</label>
          <select id="v94-exp-ch" onchange="OTAP_V94.syncExpertLessons()" style="width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1;"><option value="ALL">Tất cả chương</option></select>
        </div>
        <div>
          <label style="font-size:0.78rem;font-weight:700;">Bài học:</label>
          <select id="v94-exp-ls" style="width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1;"><option value="ALL">Tất cả bài</option></select>
        </div>
        <div style="display:flex;align-items:flex-end;gap:6px;">
          <button type="button" class="btn btn-sm btn-full" style="background:#0f766e;color:#fff;" onclick="OTAP_V94.runQuickMathScan()">⚡ Quét lỗi toán học (0đ)</button>
        </div>
        <div style="display:flex;align-items:flex-end;gap:6px;">
          <button type="button" class="btn btn-sm btn-full" style="background:#7c3aed;color:#fff;" onclick="OTAP_V94.runAiBlindSolveBatch()">🧠 AI Giải độc lập (lô 5 câu)</button>
        </div>
      </div>
      <div id="v94-exp-status" style="font-size:0.84rem;font-weight:700;color:#0f766e;margin-bottom:8px;">
        🔒 Đã khóa bảo vệ <b id="v94-cert-cnt">${countCertified()}</b> câu GV xác nhận đúng (tự động bỏ qua khi quét/sửa).
      </div>
      <div id="v94-exp-results"></div>
    </div>`;
  document.body.appendChild(wrap);
}

function syncExpertChapters(){
  const g = document.getElementById("v94-exp-grade")?.value || "12";
  const chSel = document.getElementById("v94-exp-ch");
  if(!chSel) return;
  const tree = getTree();
  const chs = g === "ALL" ? [] : ((tree[g] && tree[g].chapters) || []);
  chSel.innerHTML = `<option value="ALL">Tất cả chương</option>` + chs.map(c => `<option value="${escH(c.id)}">${escH(c.title)}</option>`).join("");
  syncExpertLessons();
}

function syncExpertLessons(){
  const g = document.getElementById("v94-exp-grade")?.value || "12";
  const chId = document.getElementById("v94-exp-ch")?.value || "ALL";
  const lsSel = document.getElementById("v94-exp-ls");
  if(!lsSel) return;
  const tree = getTree();
  const chObj = chId === "ALL" ? null : ((tree[g] && tree[g].chapters) || []).find(c => c.id === chId);
  const lessons = (chObj && chObj.lessons) || [];
  lsSel.innerHTML = `<option value="ALL">Tất cả bài</option>` + lessons.map(l => `<option value="${escH(l.id)}">${escH(l.title)}</option>`).join("");
}

function getFilteredBankQuestions(){
  const g = document.getElementById("v94-exp-grade")?.value || "12";
  const chId = document.getElementById("v94-exp-ch")?.value || "ALL";
  const lsId = document.getElementById("v94-exp-ls")?.value || "ALL";
  return (global.ALL_QUESTIONS || []).filter(q => {
    if(!q || !q.id) return false;
    if(g !== "ALL" && String(q.grade) !== g) return false;
    if(chId !== "ALL" && String(q.chapterId) !== chId) return false;
    if(lsId !== "ALL" && String(q.lessonId) !== lsId) return false;
    return true;
  });
}

function renderExpertResults(rows, titleMsg){
  const host = document.getElementById("v94-exp-results");
  const st = document.getElementById("v94-exp-status");
  if(st) st.innerHTML = `${titleMsg} • 🔒 Đang bỏ qua <b>${countCertified()}</b> câu GV đã xác nhận đúng.`;
  if(!host) return;
  if(!rows.length){
    host.innerHTML = `<div style="padding:18px;text-align:center;color:#059669;font-weight:700;background:#ecfdf5;border-radius:8px;">✅ Không phát hiện câu nghi lỗi nào trong phạm vi đã chọn!</div>`;
    return;
  }
  host.innerHTML = rows.map(r => {
    const q = r.q;
    const issHtml = (r.issues || []).map(it => `<span style="display:inline-block;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;border-radius:999px;padding:2px 8px;font-size:0.76rem;font-weight:700;margin:2px 4px 2px 0;">⚠️ ${escH(it.msg)}</span>`).join("");
    const aiBlock = r.aiResult ? `
      <div style="margin-top:8px;padding:8px 10px;background:#f5f3ff;border:1px solid #c4b5fd;border-radius:8px;font-size:0.86rem;">
        <b style="color:#5b21b6;">🧠 Chuyên gia AI giải độc lập:</b> Đáp án đề xuất: <b style="color:#dc2626;">${escH(r.aiResult.answer)}</b>
        ${r.aiResult.note ? `<div style="color:#475569;font-size:0.8rem;margin-top:3px;">${escH(r.aiResult.note)}</div>` : ""}
        <div style="margin-top:4px;font-size:0.84rem;">${escH(r.aiResult.solution || "").slice(0,380)}</div>
      </div>` : "";
    return `
      <div style="border:1.5px solid #cbd5e1;border-radius:10px;padding:12px;margin-bottom:10px;background:#fff;">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <div>
            <b>${escH(q.id)}</b>
            <span style="font-size:0.8rem;color:#475569;">• Toán ${escH(q.grade)} · ${escH(q.chapterId)} · ${escH(q.lessonId)} · [${escH(q.level || "ĐS")}]</span>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V94.cleanLatexOnOne('${escH(q.id)}')">🧹 Dọn \\right.</button>
            <button type="button" class="btn btn-sm" onclick="OTAP_V94.openEditorFor('${escH(q.id)}')">✏️ Sửa đề</button>
            <button type="button" class="btn btn-success btn-sm" onclick="OTAP_V94.certifyAndSkip('${escH(q.id)}')">🔒 Xác nhận đúng (Bỏ qua sau này)</button>
          </div>
        </div>
        <div style="margin-bottom:6px;">${issHtml}</div>
        <details>
          <summary style="cursor:pointer;font-size:0.84rem;font-weight:700;color:#1d4ed8;">👁️ Xem toàn câu (Đề + Đáp án + Lời giải)</summary>
          <div style="margin-top:8px;">${renderFullQuestionHtml(q)}</div>
        </details>
        ${aiBlock}
      </div>`;
  }).join("");
  if(typeof global.renderMath === "function") global.renderMath();
}

function runQuickMathScan(){
  const pool = getFilteredBankQuestions();
  const skipped = pool.filter(q => isQuestionCertified(q)).length;
  const flagged = [];
  pool.forEach(q => {
    if(isQuestionCertified(q)) return;
    const iss = quickMathAuditQuestion(q);
    if(iss.length > 0) flagged.push({ q, issues: iss });
  });
  renderExpertResults(flagged, `⚡ Đã quét ${pool.length - skipped} câu (bỏ qua ${skipped} câu đã xác nhận) → Phát hiện <b>${flagged.length}</b> câu nghi lỗi toán học / làm tròn / LaTeX`);
}

async function runAiBlindSolveBatch(){
  const apiKey = (typeof global.athGetGeminiApiKey === "function" ? global.athGetGeminiApiKey() : "") ||
    (localStorage.getItem("GEMINI_API_KEY_CFG") || "").trim();
  if(!apiKey){
    alert("Chưa có Gemini API Key. Thầy có thể dùng nút '⚡ Quét lỗi toán học (0đ)' trước hoặc cấu hình API Key trong mục AI.");
    return;
  }
  const pool = getFilteredBankQuestions().filter(q => !isQuestionCertified(q));
  const batch = pool.slice(0, 5);
  if(!batch.length){ alert("Không còn câu nào chưa xác nhận trong phạm vi đã chọn."); return; }
  const st = document.getElementById("v94-exp-status");
  if(st) st.innerHTML = `⏳ Chuyên gia AI đang giải độc lập ${batch.length} câu (ẩn đáp án cũ để tránh ảo giác)...`;
  const blindItems = batch.map(q => ({
    id: q.id,
    type: q.type,
    q: String((q._rawSource && q._rawSource.q) || q.q || "").replace(/<svg[\s\S]*?<\/svg>/gi,"[HINH_VE]").replace(/<[^>]+>/g," ").trim(),
    options: Array.isArray(q.options) ? q.options.map(o => String(o||"").replace(/<[^>]+>/g," ").trim()) : undefined,
    statements: Array.isArray(q.statements) ? q.statements.map(s => String((s&&s.text)||"").replace(/<[^>]+>/g," ").trim()) : undefined
  }));
  const prompt = `Bạn là Chuyên gia Toán THPT GDPT 2018 – KNTT. Hãy GIẢI ĐỘC LẬP từng câu sau (tính toán thật kỹ số học, kiểm tra yêu cầu làm tròn).
QUY TẮC CHỐNG XUNG ĐỘT KHI TRỘN ĐÁP ÁN: KHÔNG gắn cố định chữ cái A/B/C/D theo thứ tự sinh nháp; khi nêu đáp án/điểm/giá trị đúng trong lời giải phải khớp đúng phương án thực tế (vd: M(1; 0) thì lấy đúng chỉ số/nội dung phương án chứa M(1; 0)). Chỉ trả về JSON mảng: [{"id":"...","answer":"kết quả","solution":"lời giải ngắn gọn chính xác","note":"cảnh báo nếu thiếu yêu cầu làm tròn"}]
DANH SÁCH:
${JSON.stringify(blindItems)}`;
  try{
    const res = await global.otapCallGeminiWithFallback(apiKey, {
      contents:[{ parts:[{ text: prompt }] }],
      generationConfig:{ temperature: 0.1 }
    });
    const m = String(res.text || "").match(/\[[\s\S]*\]/);
    if(!m) throw new Error("AI không trả về JSON mảng hợp lệ.");
    const arr = JSON.parse(m[0]);
    const normCmpVal = (s) => String(s ?? "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\$/g, "")
      .replace(/^[A-Da-d][\.\)\s]+/, "")
      .replace(/\s+/g, "")
      .replace(",", ".")
      .toLowerCase()
      .trim();

    const rows = batch.map(q => {
      const aiR = arr.find(x => x && x.id === q.id) || null;
      const iss = quickMathAuditQuestion(q);
      if(aiR && aiR.answer !== undefined && aiR.answer !== null){
        const aiRaw = String(aiR.answer).trim();
        const aiNorm = normCmpVal(aiRaw);
        let isMatch = false;

        if(q.type === "mcq" && Array.isArray(q.options) && q.options.length > 0){
          const ansIdx = Number(q.answer);
          const ansLetter = ["A","B","C","D"][ansIdx] || "";
          const ansOptText = q.options[ansIdx] !== undefined ? String(q.options[ansIdx]) : "";
          const ansOptNorm = normCmpVal(ansOptText);
          // Khớp theo chỉ số 0..3, theo chữ cái A..D, hoặc theo nội dung phương án (vd: 0 -> "2")
          if(aiNorm === String(ansIdx) || aiRaw.toUpperCase() === ansLetter || (ansOptNorm && aiNorm === ansOptNorm)){
            isMatch = true;
          }
          if(!isMatch){
            iss.push({
              code:"AI_DIFF",
              msg:`Lệch chuyên gia AI: Ngân hàng chọn ${ansLetter || ansIdx} (${ansOptText.replace(/<[^>]+>/g,"").replace(/\$/g,"").trim()}) vs AI giải '${aiRaw}'`
            });
          }
        }else if(q.type === "tf" && Array.isArray(q.statements)){
          const bankTf = q.statements.map(s => (s && s.correct) ? "D" : "S").join("");
          const aiTf = aiRaw.toUpperCase().replace(/[^ĐDSFTRUEFALSE]/g, "").replace(/Đ/g,"D").replace(/TRUE/g,"D").replace(/FALSE/g,"S").replace(/F/g,"S");
          if(normCmpVal(aiRaw) === normCmpVal(q.answer) || (aiTf && aiTf === bankTf)){
            isMatch = true;
          }
          if(!isMatch){
            iss.push({ code:"AI_DIFF", msg:`Lệch chuyên gia AI (Đúng/Sai): Ngân hàng ghi '${bankTf}' vs AI giải '${aiRaw}'` });
          }
        }else{
          const bankNorm = normCmpVal(q.answer);
          const aiNum = parseFloat(aiNorm);
          const bankNum = parseFloat(bankNorm);
          if(aiNorm === bankNorm || (isFinite(aiNum) && isFinite(bankNum) && Math.abs(aiNum - bankNum) <= 0.01)){
            isMatch = true;
          }
          if(!isMatch){
            iss.push({ code:"AI_DIFF", msg:`Lệch chuyên gia AI: Ngân hàng ghi '${q.answer}' vs AI giải '${aiRaw}'` });
          }
        }
      }
      return { q, issues: iss, aiResult: aiR };
    });
    renderExpertResults(rows, `🧠 Chuyên gia AI đã giải độc lập xong ${rows.length} câu`);
  }catch(err){
    if(st) st.innerHTML = `<span style="color:#dc2626;">❌ Lỗi gọi AI: ${escH(err.message || err)}</span>`;
  }
}

function cleanLatexOnOne(qid){
  const q = findQuestionById(qid);
  if(!q) return;
  q.q = cleanOrphanLatex(q.q);
  q.solution = cleanOrphanLatex(q.solution);
  if(q._rawSource){
    q._rawSource.q = cleanOrphanLatex(q._rawSource.q);
    q._rawSource.solution = cleanOrphanLatex(q._rawSource.solution);
  }
  persistQuestionUpdate(q);
  runQuickMathScan();
}

function certifyAndSkip(qid){
  setQuestionCertified(qid, true, "GV xác nhận từ Chuyên gia kiểm định V94");
  runQuickMathScan();
}

function openEditorFor(qid, examId, qIdx, bugReportId){
  const q = findQuestionById(qid, examId, qIdx);
  if(q && typeof global.openEditQuestionModal === "function"){
    global._editingQuestionContext = {
      source: bugReportId ? "bug_inbox" : "v94_expert",
      reportId: bugReportId || "",
      examId: examId || "",
      qIndex: typeof qIdx === "number" ? qIdx : -1
    };
    global.openEditQuestionModal(q.id);
  }else{
    alert("Không tìm thấy câu hỏi gốc trong bộ nhớ hiện tại.");
  }
}

function openExpertAuditModal(){
  ensureExpertModal();
  document.getElementById("v94-expert-modal").classList.remove("hidden");
  syncExpertChapters();
  runQuickMathScan();
}

/* ============================================================================
   PHẦN 4: HỘP THƯ HỌC SINH BÁO CÂU LỖI (BÁO NHANH HOẶC GHI NỘI DUNG)
   ============================================================================ */
function readBugReports(){
  const v = readJsonStore(BUG_STORE_KEY, []);
  return Array.isArray(v) ? v : [];
}
function writeBugReports(list){
  writeJsonStore(BUG_STORE_KEY, (Array.isArray(list) ? list : []).slice(-500));
}

function ensureBugModals(){
  if(!document.getElementById("v94-bug-send-modal")){
    const d = document.createElement("div");
    d.id = "v94-bug-send-modal";
    d.className = "modal-backdrop hidden";
    d.style.zIndex = "1240";
    d.innerHTML = `
      <div class="modal-box" style="max-width:520px;width:95%;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 style="margin:0;color:#b91c1c;font-size:1.05rem;">🚩 Báo câu hỏi bị lỗi</h3>
          <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('v94-bug-send-modal').classList.add('hidden')">✖</button>
        </div>
        <div id="v94-bs-summary" style="font-size:0.84rem;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;margin-bottom:10px;max-height:130px;overflow:auto;"></div>
        <label style="display:block;font-size:0.83rem;font-weight:700;margin-bottom:4px;">Nhóm lỗi gặp phải:</label>
        <select id="v94-bs-reason" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid #cbd5e1;margin-bottom:8px;">
          <option value="Em làm đúng nhưng web chấm sai (lệch/xáo trộn đáp án)">Em làm đúng nhưng web chấm sai (lệch / xáo trộn đáp án)</option>
          <option value="Lệch đáp án / lời giải tính sai">Đáp án chuẩn không khớp lời giải / tính sai</option>
          <option value="Thiếu yêu cầu làm tròn">Đề thiếu quy tắc làm tròn số thập phân</option>
          <option value="Lỗi công thức / thiếu hình vẽ">Lỗi hiển thị công thức toán / thiếu hoặc sai hình vẽ</option>
          <option value="Có 2 đáp án đúng hoặc đề sai dữ kiện">Câu hỏi có 2 đáp án đúng hoặc sai dữ kiện</option>
          <option value="Báo nhanh (GV kiểm tra lại)">Khác — Báo nhanh nhờ Thầy/Cô kiểm tra lại</option>
        </select>
        <label style="display:block;font-size:0.83rem;font-weight:700;margin-bottom:4px;">Ghi chú nội dung lỗi (có thể để trống):</label>
        <textarea id="v94-bs-note" rows="3" placeholder="Ví dụ: Em tính ra 43,0 nhưng đáp án là 44,5..." style="width:100%;padding:7px 9px;border-radius:6px;border:1px solid #cbd5e1;margin-bottom:10px;"></textarea>
        <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V94.submitBugReport(true)">⚡ Báo lỗi nhanh</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="OTAP_V94.submitBugReport(false)">🚩 Gửi báo lỗi</button>
        </div>
      </div>`;
    document.body.appendChild(d);
  }
  if(!document.getElementById("v94-bug-inbox-modal")){
    const d2 = document.createElement("div");
    d2.id = "v94-bug-inbox-modal";
    d2.className = "modal-backdrop hidden";
    d2.style.zIndex = "1210";
    d2.innerHTML = `
      <div class="modal-box" style="max-width:980px;width:96%;max-height:92vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <h3 style="margin:0;color:#1e3a8a;">📋 Hộp thư câu hỏi học sinh báo lỗi (Đồng bộ Điện thoại &amp; PC)</h3>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-success btn-sm" onclick="window.OTAP_V95&&window.OTAP_V95.syncCloudBugsAndAccounts(true)">🔄 Tải báo lỗi mới từ Điện thoại HS</button>
            <select id="v94-bi-status" onchange="OTAP_V94.renderBugInbox()" style="padding:5px 8px;border-radius:6px;border:1px solid #cbd5e1;">
              <option value="OPEN">Chờ xử lý</option>
              <option value="ALL">Tất cả</option>
              <option value="FIXED">Đã sửa</option>
              <option value="IGNORED">Bỏ qua</option>
            </select>
            <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('v94-bug-inbox-modal').classList.add('hidden')">✖ Đóng</button>
          </div>
        </div>
        <div id="v94-bi-list"></div>
      </div>`;
    document.body.appendChild(d2);
  }
}

function openBugReportModal(ctx){
  ensureBugModals();
  const c = ctx || {};
  const qObj = c.questionObj ||
    (Array.isArray(global.preparedQuestions) && typeof c.qIndex === "number" ? global.preparedQuestions[c.qIndex] : null) ||
    findQuestionById(c.questionId, c.examId, c.qIndex) || {};
  const plain = String(qObj.q || "").replace(/<svg[\s\S]*?<\/svg>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();
  _activeBugCtx = {
    questionId: qObj.id || c.questionId || ("Q_" + Date.now()),
    examId: c.examId || (global.activeExamMeta && global.activeExamMeta.id) || "",
    examTitle: c.examTitle || (global.activeExamMeta && global.activeExamMeta.title) || "",
    sourceMode: c.sourceMode || "",
    userAnsText: c.userAnsText || "",
    systemAnsText: c.systemAnsText || "",
    stemPreview: plain.slice(0, 180),
    qIndex: typeof c.qIndex === "number" ? c.qIndex : -1,
    grade: String(qObj.grade || c.grade || global.selectedFolderGrade || "12"),
    chapterId: qObj.chapterId || "",
    lessonId: qObj.lessonId || "",
    snapshot: { q: qObj.q || "", type: qObj.type || "mcq", level: qObj.level || "", options: qObj.options || [], statements: qObj.statements || [], answer: qObj.answer, solution: qObj.solution || "" }
  };
  let ansCmpHtml = "";
  if(_activeBugCtx.userAnsText || _activeBugCtx.systemAnsText){
    ansCmpHtml = `<div style="margin-top:6px;padding:5px 8px;border-radius:6px;background:#fff7ed;border:1px solid #fed7aa;font-size:0.8rem;color:#9a3412;">`
      + `📝 <b>Bài chọn/nhập của em:</b> ${escH(_activeBugCtx.userAnsText || "(Chưa chọn)")}`
      + (_activeBugCtx.systemAnsText ? ` &nbsp;|&nbsp; 🎯 <b>Web đang chấm:</b> ${escH(_activeBugCtx.systemAnsText)}` : "")
      + `</div>`;
  }
  document.getElementById("v94-bs-summary").innerHTML =
    `<div><span style="background:#fee2e2;color:#b91c1c;padding:1px 6px;border-radius:4px;font-weight:700;font-size:0.76rem;">${escH(_activeBugCtx.sourceMode || _activeBugCtx.examTitle || "Câu hỏi")}</span> <b>${escH(_activeBugCtx.questionId)}</b> — ${escH(plain.slice(0,220))}</div>` + ansCmpHtml;
  document.getElementById("v94-bs-note").value = "";
  document.getElementById("v94-bug-send-modal").classList.remove("hidden");
}

function submitBugReport(isQuick){
  if(!_activeBugCtx) return;
  const user = (typeof global.currentUser === "object" && global.currentUser) ? global.currentUser : {};
  const reason = isQuick ? "Em làm đúng nhưng web chấm sai (Báo nhanh)" : (document.getElementById("v94-bs-reason")?.value || "Báo nhanh");
  const note = isQuick ? "" : String(document.getElementById("v94-bs-note")?.value || "").trim();
  const reportObj = {
    id: "BUG_" + Date.now() + "_" + Math.random().toString(36).slice(2,5),
    createdAt: new Date().toLocaleString("vi-VN"),
    updatedTs: Date.now(),
    status: "OPEN",
    reporterName: user.name || "Học sinh",
    reporterClass: user.cls || "",
    reporterEmail: user.email || "",
    reason,
    note,
    ..._activeBugCtx
  };
  const list = readBugReports();
  list.unshift(reportObj);
  writeBugReports(list);
  // V95: Đẩy báo lỗi từ điện thoại HS thẳng lên Google Sheets để Admin/GV trên máy khác nhận được ngay!
  if(global.OTAP_V95 && typeof global.OTAP_V95.postBugReportToCloud === "function"){
    try{ global.OTAP_V95.postBugReportToCloud(reportObj); }catch(_){}
  }
  document.getElementById("v94-bug-send-modal").classList.add("hidden");
  _activeBugCtx = null;
  refreshFloatingBugCounterV95();
  alert("✔ Đã gửi báo lỗi câu hỏi về hộp thư của Thầy/Cô! Cảm ơn em đã phản hồi để hệ thống chính xác hơn.");
}

function refreshFloatingBugCounterV95(){
  const openCnt = readBugReports().filter(r => r && r.status === "OPEN").length;
  const btn1 = document.querySelector("#v94-floating-tools button[onclick*='openBugInboxModal']");
  if(btn1) btn1.innerHTML = `🚩 Lỗi HS báo (${openCnt})`;
  const btn2 = document.getElementById("v95-top-bug-btn");
  if(btn2) btn2.innerHTML = `🚩 Lỗi HS báo (${openCnt})`;
  const btn3 = document.getElementById("v95-mastery-bug-btn");
  if(btn3) btn3.innerHTML = `🚩 Lỗi HS báo (${openCnt})`;
}

function openBugInboxModal(){
  ensureBugModals();
  document.getElementById("v94-bug-inbox-modal").classList.remove("hidden");
  renderBugInbox();
  if(global.OTAP_V95 && typeof global.OTAP_V95.syncCloudBugsAndAccounts === "function"){
    global.OTAP_V95.syncCloudBugsAndAccounts(false).then(() => {
      renderBugInbox();
      refreshFloatingBugCounterV95();
    }).catch(() => {});
  }
}

function renderBugInbox(){
  const host = document.getElementById("v94-bi-list");
  if(!host) return;
  const stFilter = document.getElementById("v94-bi-status")?.value || "OPEN";
  const list = readBugReports().filter(r => stFilter === "ALL" || r.status === stFilter);
  if(!list.length){
    host.innerHTML = `<div style="padding:18px;text-align:center;color:#64748b;">Chưa có báo lỗi nào ở mục này.</div>`;
    return;
  }
  const tree = getTree();
  host.innerHTML = list.map(r => {
    const q = findQuestionById(r.questionId, r.examId, r.qIndex) || r.snapshot || { id: r.questionId };
    const g = String(q.grade || r.grade || "12");
    const chs = (tree[g] && tree[g].chapters) || [];
    const curCh = q.chapterId || r.chapterId || (chs[0] && chs[0].id) || "";
    const chObj = chs.find(c => c.id === curCh) || chs[0];
    const lss = (chObj && chObj.lessons) || [];
    const curLs = q.lessonId || r.lessonId || (lss[0] && lss[0].id) || "";
    const chOpts = chs.map(c => `<option value="${escH(c.id)}" ${c.id === curCh ? "selected" : ""}>${escH(c.title)}</option>`).join("");
    const lsOpts = lss.map(l => `<option value="${escH(l.id)}" ${l.id === curLs ? "selected" : ""}>${escH(l.title)}</option>`).join("");
    return `
      <div style="border:1.5px solid #cbd5e1;border-radius:10px;padding:12px;margin-bottom:10px;background:#fff;">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <div>
            <b>${escH(r.questionId)}</b>
            ${r.sourceMode ? `<span style="background:#dbeafe;color:#1d4ed8;padding:1px 7px;border-radius:999px;font-size:0.73rem;font-weight:800;">${escH(r.sourceMode)}</span>` : ""}
            <span style="font-size:0.8rem;color:#475569;">• ${escH(r.reporterName)} (${escH(r.reporterClass || "HS")}) • ${escH(r.createdAt)}</span>
          </div>
          <span style="font-size:0.78rem;font-weight:700;color:#b91c1c;">${escH(r.reason)}</span>
        </div>
        ${(r.userAnsText || r.systemAnsText) ? `<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:6px;padding:5px 9px;font-size:0.82rem;color:#9a3412;margin-bottom:6px;">📝 <b>HS chọn/nhập:</b> ${escH(r.userAnsText || "(Trống)")} &nbsp;|&nbsp; 🎯 <b>Web chấm lúc báo:</b> ${escH(r.systemAnsText || "—")}</div>` : ""}
        ${r.note ? `<div style="background:#fef2f2;border-left:3px solid #dc2626;padding:6px 9px;font-size:0.85rem;margin-bottom:6px;">💬 HS ghi chú: ${escH(r.note)}</div>` : ""}
        <details open style="margin-bottom:8px;">
          <summary style="cursor:pointer;font-size:0.82rem;font-weight:700;color:#1e3a8a;">👁️ Xem toàn câu</summary>
          <div style="margin-top:6px;">${renderFullQuestionHtml(q)}</div>
        </details>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <select id="v94-bch-${escH(r.id)}" onchange="OTAP_V94.syncBugLessons('${escH(r.id)}','${escH(g)}')" style="padding:4px 6px;border-radius:6px;border:1px solid #cbd5e1;max-width:220px;">${chOpts}</select>
          <select id="v94-bls-${escH(r.id)}" style="padding:4px 6px;border-radius:6px;border:1px solid #cbd5e1;max-width:220px;">${lsOpts}</select>
          <select id="v94-blv-${escH(r.id)}" style="padding:4px 6px;border-radius:6px;border:1px solid #cbd5e1;">
            ${["NB","TH","VD",""].map(lv => `<option value="${lv}" ${(q.level||"")===lv?"selected":""}>${lv||"ĐS"}</option>`).join("")}
          </select>
          <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V94.saveBugLabel('${escH(r.id)}','${escH(g)}')">🏷️ Lưu nhãn</button>
          <button type="button" class="btn btn-sm" onclick="OTAP_V94.openEditorFor('${escH(r.questionId)}','${escH(r.examId)}',${r.qIndex},'${escH(r.id)}')">✏️ Sửa đề</button>
          <button type="button" class="btn btn-success btn-sm" onclick="OTAP_V94.certifyBugQuestion('${escH(r.id)}')">🔒 Xác nhận đúng</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="OTAP_V94.setBugStatus('${escH(r.id)}','FIXED')">✔ Đã sửa</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="OTAP_V94.setBugStatus('${escH(r.id)}','IGNORED')">Bỏ qua</button>
        </div>
      </div>`;
  }).join("");
  if(typeof global.renderMath === "function") global.renderMath();
}

function syncBugLessons(reportId, grade){
  const tree = getTree();
  const chId = document.getElementById("v94-bch-" + reportId)?.value;
  const lsSel = document.getElementById("v94-bls-" + reportId);
  if(!lsSel) return;
  const chObj = ((tree[grade] && tree[grade].chapters) || []).find(c => c.id === chId);
  const lss = (chObj && chObj.lessons) || [];
  lsSel.innerHTML = lss.map(l => `<option value="${escH(l.id)}">${escH(l.title)}</option>`).join("");
}

function saveBugLabel(reportId, grade){
  const list = readBugReports();
  const r = list.find(x => x.id === reportId);
  if(!r) return;
  const chId = document.getElementById("v94-bch-" + reportId)?.value || r.chapterId;
  const lsId = document.getElementById("v94-bls-" + reportId)?.value || r.lessonId;
  const lv   = document.getElementById("v94-blv-" + reportId)?.value ?? "";
  const base = findQuestionById(r.questionId, r.examId, r.qIndex) || { id: r.questionId, grade };
  persistQuestionUpdate({ ...base, grade: String(grade), chapterId: chId, lessonId: lsId, level: lv }, r.examId, r.qIndex);
  r.chapterId = chId;
  r.lessonId = lsId;
  r.status = "FIXED";
  writeBugReports(list);
  renderBugInbox();
}

function certifyBugQuestion(reportId){
  const list = readBugReports();
  const r = list.find(x => x.id === reportId);
  if(!r) return;
  setQuestionCertified(r.questionId, true, "GV xác nhận từ hộp thư báo lỗi");
  r.status = "FIXED";
  writeBugReports(list);
  renderBugInbox();
}

function setBugStatus(reportId, status){
  const list = readBugReports();
  const r = list.find(x => x.id === reportId);
  if(!r) return;
  r.status = status;
  r.updatedTs = Date.now();
  writeBugReports(list);
  if(global.OTAP_V95 && typeof global.OTAP_V95.postBugStatusToCloud === "function"){
    try{ global.OTAP_V95.postBugStatusToCloud(r.id, status); }catch(_){}
  }
  refreshFloatingBugCounterV95();
  renderBugInbox();
}

/* ============================================================================
   PHẦN 5: TỰ ĐỘNG NÂNG CẤP MODAL YCCĐ V70 (XEM TOÀN CÂU + CHUYỂN NHÃN + KHÓA)
   ============================================================================ */
function enhanceYccdModalInDom(){
  const modal = document.getElementById("otap-yccd-audit-modal") ||
    [...document.querySelectorAll(".modal-backdrop:not(.hidden)")].find(m => /RÀ SOÁT & CHUYỂN NHÃN/i.test(m.textContent || ""));
  if(!modal) return;
  const tree = getTree();
  const cards = modal.querySelectorAll("[data-qid], .yccd-audit-row");
  cards.forEach(card => {
    if(card.dataset.v94Enhanced) return;
    card.dataset.v94Enhanced = "1";
    const qid = card.getAttribute("data-qid") || "";
    const q = qid ? findQuestionById(qid) : null;
    if(!q) return;
    const bar = document.createElement("div");
    bar.style.cssText = "margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;display:flex;gap:6px;flex-wrap:wrap;align-items:center;";
    const g = String(q.grade || "12");
    const chs = (tree[g] && tree[g].chapters) || [];
    const curCh = q.chapterId || (chs[0] && chs[0].id) || "";
    const chObj = chs.find(c => c.id === curCh) || chs[0];
    const lss = (chObj && chObj.lessons) || [];
    bar.innerHTML = `
      <details style="width:100%;">
        <summary style="cursor:pointer;font-size:0.8rem;font-weight:700;color:#1d4ed8;">👁️ Xem toàn câu (không cắt cụt)</summary>
        <div style="margin-top:6px;padding:8px;background:#f8fafc;border-radius:8px;">${renderFullQuestionHtml(q)}</div>
      </details>
      <select class="v94-ym-ch" style="padding:3px 6px;font-size:0.78rem;border-radius:5px;border:1px solid #cbd5e1;max-width:190px;">
        ${chs.map(c => `<option value="${escH(c.id)}" ${c.id===curCh?"selected":""}>${escH(c.title)}</option>`).join("")}
      </select>
      <select class="v94-ym-ls" style="padding:3px 6px;font-size:0.78rem;border-radius:5px;border:1px solid #cbd5e1;max-width:190px;">
        ${lss.map(l => `<option value="${escH(l.id)}" ${l.id===q.lessonId?"selected":""}>${escH(l.title)}</option>`).join("")}
      </select>
      <button type="button" class="btn btn-outline btn-sm v94-ym-save">💾 Lưu nhãn</button>
      <button type="button" class="btn btn-success btn-sm v94-ym-cert">${isQuestionCertified(q) ? "🔒 Đã khóa đúng" : "🔒 Xác nhận đúng"}</button>
    `;
    bar.querySelector(".v94-ym-save").onclick = () => {
      const nCh = bar.querySelector(".v94-ym-ch").value;
      const nLs = bar.querySelector(".v94-ym-ls").value;
      persistQuestionUpdate({ ...q, chapterId: nCh, lessonId: nLs });
      bar.querySelector(".v94-ym-save").textContent = "✔ Đã lưu nhãn";
    };
    bar.querySelector(".v94-ym-cert").onclick = () => {
      setQuestionCertified(q.id, true, "GV xác nhận đúng nhãn từ YCCĐ");
      bar.querySelector(".v94-ym-cert").textContent = "🔒 Đã khóa đúng";
    };
    card.appendChild(bar);
  });
}

/* ============================================================================
   PHẦN 6: GẮN 2 NÚT GỌN TRÊN THANH CÔNG CỤ NGÂN HÀNG (GV/ADMIN) & BỎ QUA TOÀN CỤC
   ============================================================================ */
function injectToolbarButtons(){
  if(document.getElementById("v94-floating-tools")) return;
  const box = document.createElement("div");
  box.id = "v94-floating-tools";
  box.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:980;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;";
  const openCnt = readBugReports().filter(r => r.status === "OPEN").length;
  box.innerHTML = `
    <button type="button" class="btn btn-sm" style="background:#1e3a8a;color:#fff;box-shadow:0 3px 10px rgba(0,0,0,0.18);" onclick="OTAP_V94.openExpertAuditModal()">🧠 Chuyên gia kiểm định</button>
    <button type="button" class="btn btn-sm" style="background:#b91c1c;color:#fff;box-shadow:0 3px 10px rgba(0,0,0,0.18);" onclick="OTAP_V94.openBugInboxModal()">🚩 Lỗi HS báo (${openCnt})</button>
  `;
  const userRole = (global.currentUser && global.currentUser.role) || "";
  if(userRole === "teacher" || userRole === "admin"){
    document.body.appendChild(box);
  }
}

/* Hook bỏ qua câu đã xác nhận trong các hàm kiểm định sẵn có */
if(typeof global.otapIsWarningSuppressedByTeacher === "function"){
  const _origSup = global.otapIsWarningSuppressedByTeacher;
  global.otapIsWarningSuppressedByTeacher = function(qObj, reasonStr){
    if(isQuestionCertified(qObj)) return true;
    return _origSup.apply(this, arguments);
  };
}


if (typeof global.otapReconcileMcqAnswerAndSolution !== "function") {
  global.otapReconcileMcqAnswerAndSolution = otapReconcileMcqAnswerAndSolution;
}
// Tự động đồng bộ đáp án & chữ cái lời giải khi nạp/hiển thị câu MCQ từ JSON
if (typeof global.applyMathTypeConversionToQuestion === "function" && !global._v94_2_mtHooked) {
  global._v94_2_mtHooked = true;
  const _origMt = global.applyMathTypeConversionToQuestion;
  global.applyMathTypeConversionToQuestion = function(qObj, forceReconvert) {
    const res = _origMt.apply(this, arguments);
    return otapReconcileMcqAnswerAndSolution(res);
  };
}

global.OTAP_V94 = {
  version: "1.0-v94",
  isQuestionCertified,
  setQuestionCertified,
  countCertified,
  quickMathAuditQuestion,
  cleanOrphanLatex,
  openExpertAuditModal,
  syncExpertChapters,
  syncExpertLessons,
  runQuickMathScan,
  runAiBlindSolveBatch,
  cleanLatexOnOne,
  certifyAndSkip,
  openEditorFor,
  openBugReportModal,
  submitBugReport,
  openBugInboxModal,
  renderBugInbox,
  readBugReports,
  writeBugReports,
  refreshFloatingBugCounter: refreshFloatingBugCounterV95,
  syncBugLessons,
  saveBugLabel,
  certifyBugQuestion,
  setBugStatus,
  enhanceYccdModalInDom,
  injectToolbarButtons
};

// Theo dõi khi GV mở hộp thoại YCCĐ hoặc chuyển tab
setInterval(() => {
  try{
    const role = (global.currentUser && global.currentUser.role) || "";
    const existing = document.getElementById("v94-floating-tools");
    if((role === "teacher" || role === "admin") && !existing){
      injectToolbarButtons();
    }else if(existing && role !== "teacher" && role !== "admin"){
      existing.remove();
    }
    enhanceYccdModalInDom();
  }catch(_){}
}, 1800);

})(window);
