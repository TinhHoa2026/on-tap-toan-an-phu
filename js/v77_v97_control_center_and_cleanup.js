(function(global){
"use strict";

/* ============================================================================
   V97 — TRUNG TÂM ĐIỀU HÀNH GỌN NHẸ, BỎ GIỚI HẠN 18 CÂU, RÀ SOÁT THỐNG KÊ
         10-11-12, KIỂM SOÁT HỌC NGẦM AI, VÀO PHÒNG GV, HẠN MỨC THÁP, VIDEO
   ============================================================================ */

const V97_CFG_KEY = "OTAP_V97_ADMIN_CFG_V1";
const V97_VID_KEY = "OTAP_EXTERNAL_VIDEOS_V1";
const V97_AI_LOG_KEY = "OTAP_V97_AI_GENERATED_LOG_V1";

function esc(s){
  return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function readJson(k, fb){
  try{
    if(typeof global.otapReadJson==="function"){
      const v=global.otapReadJson(k,fb);
      if(v!==undefined&&v!==null)return v;
    }
  }catch(_){}
  try{const r=localStorage.getItem(k);return r?JSON.parse(r):fb;}catch(_){return fb;}
}
function writeJson(k, v){
  try{
    if(typeof global.otapWriteJson==="function"){global.otapWriteJson(k,v);return;}
  }catch(_){}
  try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}
}

function defaultCfg(){
  return {
    dailyCap: 0,
    masteryStudentDailyLimit: 0,
    masteryTeacherDailyLimit: 0,
    teacherQuotaWarnPct: 80,
    allowAdminInspectTeacherRooms: true
  };
}
function getCfg(){return Object.assign(defaultCfg(), readJson(V97_CFG_KEY, {}));}
function saveCfg(patch){
  const next = Object.assign(getCfg(), patch||{});
  writeJson(V97_CFG_KEY, next);
  return next;
}

function patchDailyRunner(){
  if(typeof global.runDailyAutoFillWithStrictLoopV91==="function" && !global.runDailyAutoFillWithStrictLoopV91._v97){
    const orig = global.runDailyAutoFillWithStrictLoopV91;
    const wrapped = async function(opts){
      const o = Object.assign({}, opts||{});
      const sel = document.getElementById("v91-daily-quota");
      const desired = Math.max(3, Number(o.quota || (sel && sel.value) || 12));
      o.quota = desired;
      o._v97BypassCap = true;
      const beforeIds = new Set((global.ALL_QUESTIONS||[]).map(q=>q&&q.id).filter(Boolean));
      const res = await orig.call(this, o);
      const afterQs = (global.ALL_QUESTIONS||[]).filter(q=>q&&q.id&&!beforeIds.has(q.id));
      if(afterQs.length){
        const log = readJson(V97_AI_LOG_KEY, []);
        afterQs.slice(0,120).forEach(q=>{
          log.unshift({id:q.id,grade:q.grade,chapterId:q.chapterId,lessonId:q.lessonId,type:q.type,level:q.level,at:new Date().toLocaleString("vi-VN")});
        });
        writeJson(V97_AI_LOG_KEY, log.slice(0,400));
      }
      setTimeout(renderV97PanelsIfOpen, 120);
      return res;
    };
    wrapped._v97 = true;
    global.runDailyAutoFillWithStrictLoopV91 = wrapped;
  }
}

function auditStatisticsCurriculumPlacement(q){
  if(!q) return null;
  const g = String(q.grade||"12");
  const ch = String(q.chapterId||"").toUpperCase();
  const txt = ((q._rawSource&&q._rawSource.q)||q.q||"") + " " + ((q._rawSource&&q._rawSource.solution)||q.solution||"");
  const plain = txt.replace(/<[^>]+>/g," ");
  const hasGrouped = /ghép\s*nhóm|khoảng\s*biến\s*thiên|khoảng\s*tứ\s*phân\s*vị|nhóm\s*chứa\s*mốt|\[[\d\s,]+;\s*[\d\s,]+\)/i.test(plain);
  const hasGrade12Topic = /đạo\s*hàm|cực\s*trị|tiệm\s*cận|tích\s*phân|nguyên\s*hàm|oxyz|mặt\s*cầu|bayes|xác\s*suất\s*có\s*điều\s*kiện/i.test(plain);
  const hasGrade11Topic = /giới\s*hạn|lôgarit|logarit|cấp\s*số|lượng\s*giác|quan\s*hệ\s*song\s*song|vuông\s*góc/i.test(plain);

  if(g==="12" && hasGrade12Topic && (hasGrade11Topic || /tập\s*hợp|vectơ|parabol/i.test(plain))){
    return {status:"OK_COMPREHENSIVE_12", targetGrade:"12", note:"Giữ khối 12 (ôn thi toàn diện)"};
  }
  if(g==="10" && (ch==="T10_C5" || /thống\s*kê/i.test(plain)) && hasGrouped){
    return {status:"MISPLACED_GROUPED_IN_10", targetGrade:"12", targetChapter:"T12_C3", note:"Thống kê ghép nhóm không thuộc T10_C5 → chuyển 12/T12_C3 (hoặc 11/T11_C3)"};
  }
  if((g==="11"||g==="12") && (ch==="T11_C3"||ch==="T12_C3") && !hasGrouped && /số\s*gần\s*đúng|sai\s*số|ngoại\s*lệ.*không\s*ghép/i.test(plain) && !hasGrade12Topic){
    return {status:"MISPLACED_UNGROUPED_IN_11_12", targetGrade:"10", targetChapter:"T10_C5", note:"Thống kê không ghép nhóm → chuyển 10/T10_C5"};
  }
  return {status:"OK", targetGrade:g, targetChapter:ch, note:"Đúng chuẩn"};
}

function checkMasteryQuotaV97(role){
  const cfg = getCfg();
  const limit = role==="teacher" ? Number(cfg.masteryTeacherDailyLimit||0) : Number(cfg.masteryStudentDailyLimit||0);
  if(!limit || limit<=0) return {allowed:true, used:0, limit:0};
  const day = new Date().toISOString().slice(0,10);
  const k = "OTAP_V97_MASTERY_USAGE_"+role+"_"+day;
  const used = Number(localStorage.getItem(k)||0);
  if(used >= limit) return {allowed:false, used, limit};
  return {allowed:true, used, limit};
}
function consumeMasteryQuotaV97(role){
  const cfg = getCfg();
  const limit = role==="teacher" ? Number(cfg.masteryTeacherDailyLimit||0) : Number(cfg.masteryStudentDailyLimit||0);
  if(!limit || limit<=0) return;
  const day = new Date().toISOString().slice(0,10);
  const k = "OTAP_V97_MASTERY_USAGE_"+role+"_"+day;
  localStorage.setItem(k, String(Number(localStorage.getItem(k)||0)+1));
}

function getTeacherQuotaAlertsV97(){
  const cfg = getCfg();
  const warnPct = Math.max(50, Math.min(100, Number(cfg.teacherQuotaWarnPct||80)));
  const gov = (global.OTAP_GOV_V40 && typeof global.OTAP_GOV_V40.loadGovState==="function") ? global.OTAP_GOV_V40.loadGovState() : null;
  const lim = (gov && gov.teacherLimits) || {maxAiExamsPerDay:5,maxAiEditsPerDay:15,maxPrivateStorageKB:1500};
  const usage = (global.OTAP_GOV_V40 && typeof global.OTAP_GOV_V40.getTeacherUsageToday==="function")
    ? global.OTAP_GOV_V40.getTeacherUsageToday() : {aiExams:0,aiEdits:0};
  const alerts = [];
  const chk=(lbl,used,max)=>{
    if(!max)return;
    const pct=Math.round((used/max)*100);
    if(pct>=warnPct)alerts.push(`${lbl}: ${used}/${max} (${pct}%)`);
  };
  chk("Tạo đề AI/ngày", usage.aiExams||0, lim.maxAiExamsPerDay);
  chk("Sửa AI/ngày", usage.aiEdits||0, lim.maxAiEditsPerDay);
  return alerts;
}

function toEmbedVideoUrl(rawUrl){
  const u = String(rawUrl||"").trim();
  if(!u) return "";
  const yt = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{6,})/);
  if(yt) return "https://www.youtube.com/embed/"+yt[1];
  const gd = u.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/);
  if(gd) return "https://drive.google.com/file/d/"+gd[1]+"/preview";
  if(/^https?:\/\//i.test(u)) return u;
  return "";
}

function getAiSelfLearnInventory(){
  return [
    {key:"acceptedRules", name:"Quy tắc GV đã duyệt", impact:"Chỉ lọc cảnh báo/ưu tiên mẫu, KHÔNG sửa cấu trúc DOM hay dữ liệu thi."},
    {key:"errorRules", name:"Ràng buộc lỗi lặp lại", impact:"Chỉ bổ sung dòng nhắc vào prompt AI, KHÔNG tự ghi đè file hệ thống."},
    {key:"learnedPatterns", name:"Dạng toán thực tế học thêm", impact:"Chỉ gợi ý bối cảnh/nhãn phân loại khi soạn đề."},
    {key:"runtimePatches", name:"Bản vá runtime tự lưu", impact:"Có thể thực thi mã JS động — NÊN để Admin kiểm duyệt trước khi bật."}
  ];
}

function ensureControlModal(){
  let m = document.getElementById("v97-control-modal");
  if(m) return m;
  m = document.createElement("div");
  m.id = "v97-control-modal";
  m.className = "modal-backdrop hidden";
  m.style.zIndex = "1440";
  m.onclick = function(e){if(e.target===m)m.classList.add("hidden");};
  m.innerHTML = `
    <div class="modal-box" style="max-width:1040px;width:96vw;max-height:92vh;overflow-y:auto;padding:18px 20px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1.5px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;">
        <div>
          <h3 style="margin:0;color:#0f172a;font-size:1.06rem;">🎛️ TRUNG TÂM ĐIỀU HÀNH V97 (GIAO VIỆC • YCCĐ • PHÒNG GV • VIDEO)</h3>
          <div id="v97-quota-banner" style="font-size:0.8rem;color:#b45309;margin-top:2px;"></div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" style="background:#1e3a8a;color:#fff;" onclick="OTAP_V97.tab('daily')">📋 Câu AI sinh &amp; Chạy tiếp</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V97.tab('stats')">📊 YCCĐ Thống kê 10–11–12</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V97.tab('rooms')">🏫 Phòng GV &amp; Hạn mức</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V97.tab('videos')">🎬 Video học tập</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V97.tab('ailog')">🧠 AI học ngầm</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="document.getElementById('v97-control-modal').classList.add('hidden')">✖</button>
        </div>
      </div>
      <div id="v97-body"></div>
    </div>`;
  document.body.appendChild(m);
  return m;
}

let _v97Tab = "daily";
function openControlModal(tab){
  if(tab) _v97Tab = tab;
  const m = ensureControlModal();
  m.classList.remove("hidden");
  renderV97Body();
}

function renderV97PanelsIfOpen(){
  const m = document.getElementById("v97-control-modal");
  if(m && !m.classList.contains("hidden")) renderV97Body();
}

function renderV97Body(){
  const body = document.getElementById("v97-body");
  const banner = document.getElementById("v97-quota-banner");
  if(!body) return;
  const alerts = getTeacherQuotaAlertsV97();
  if(banner){
    banner.innerHTML = alerts.length
      ? `⚠️ <b>Cảnh báo sắp chạm hạn mức:</b> ${esc(alerts.join(" • "))}`
      : "✅ Hạn mức sử dụng trong ngưỡng an toàn.";
  }

  if(_v97Tab==="daily"){
    const log = readJson(V97_AI_LOG_KEY, []);
    const items = log.slice(0,30).map(item=>{
      const q = (global.ALL_QUESTIONS||[]).find(x=>x&&x.id===item.id);
      const preview = q ? String(q.q||"").replace(/<[^>]+>/g," ").slice(0,110) : item.id;
      return `<div style="border:1px solid #cbd5e1;border-radius:8px;padding:9px 11px;margin-bottom:7px;background:#fff;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div style="flex:1;min-width:240px;"><b>${esc(item.id)}</b> <span class="badge">Toán ${esc(item.grade)} · ${esc(item.lessonId)} · ${esc(item.level||"")}</span><div style="font-size:0.82rem;color:#334155;margin-top:3px;">${esc(preview)}</div></div>
        <div style="display:flex;gap:5px;align-items:center;">
          <button type="button" class="btn btn-sm" onclick="if(typeof openEditQuestionModal==='function')openEditQuestionModal('${esc(item.id)}')">✏️ Sửa đề/nhãn</button>
        </div>
      </div>`;
    }).join("") || `<div style="padding:14px;color:#64748b;">Chưa có câu AI mới trong phiên. Bấm <b>Chạy tiếp (không giới hạn 18 câu)</b> bên trên.</div>`;
    body.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;background:#f8fafc;padding:10px;border-radius:8px;">
        <label style="font-size:0.83rem;font-weight:700;">Số câu mỗi lượt:</label>
        <input id="v97-run-qty" type="number" min="4" max="60" value="18" style="width:76px;padding:5px 7px;border:1px solid #cbd5e1;border-radius:6px;">
        <button type="button" class="btn btn-success btn-sm" onclick="OTAP_V97.runMoreDaily()">▶ Chạy tiếp (vượt mốc 18 câu)</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="if(global.OTAP_V95)global.OTAP_V95.openMasteryAuditorModal()">🛡️ Mở Trạm Rà Soát</button>
      </div>
      ${items}`;
    return;
  }

  if(_v97Tab==="stats"){
    const qs = (global.ALL_QUESTIONS||[]).filter(q=>q&&q.id);
    const issues = [];
    qs.forEach(q=>{
      const r = auditStatisticsCurriculumPlacement(q);
      if(r && r.status!=="OK" && r.status!=="OK_COMPREHENSIVE_12"){
        issues.push({q, r});
      }
    });
    body.innerHTML = `
      <div style="padding:9px 12px;background:#eff6ff;border-radius:8px;font-size:0.83rem;margin-bottom:10px;">
        <b>Quy tắc Thống kê 10–11–12:</b> Toán 10 (T10_C5) = không ghép nhóm; Toán 11/12 (T11_C3, T12_C3) = ghép nhóm. Câu <b>khối 12 có nhiều ý tổng hợp (10/11 + 12)</b> vẫn giữ ở khối 12 để ôn thi toàn diện. Phát hiện <b>${issues.length}</b> câu lệch nhãn.
      </div>
      ${issues.slice(0,40).map(({q,r})=>`
        <div style="border:1px solid #fca5a5;border-radius:8px;padding:9px 11px;margin-bottom:7px;background:#fff;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div><b>${esc(q.id)}</b> · <span style="color:#b91c1c;font-weight:700;">${esc(r.note)}</span><div style="font-size:0.82rem;">${esc(String(q.q||"").replace(/<[^>]+>/g," ").slice(0,120))}</div></div>
          <div style="display:flex;gap:5px;">
            <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V97.moveStatQuestion('${esc(q.id)}','${esc(r.targetGrade)}','${esc(r.targetChapter||"")}')">🏷️ Chuyển đúng</button>
            <button type="button" class="btn btn-sm" onclick="if(typeof openEditQuestionModal==='function')openEditQuestionModal('${esc(q.id)}')">✏️ Sửa</button>
          </div>
        </div>`).join("") || `<div style="padding:14px;color:#059669;font-weight:700;">✅ Phân loại Thống kê 10–11–12 đã chuẩn.</div>`}`;
    return;
  }

  if(_v97Tab==="rooms"){
    const cfg = getCfg();
    const exams = (typeof global.getAllExamsList==="function") ? global.getAllExamsList(true) : [];
    const owners = [...new Set(exams.map(e=>e && (e.ownerName||e.ownerId)).filter(Boolean))];
    body.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;background:#f8fafc;padding:12px;border-radius:8px;margin-bottom:12px;">
        <label style="font-size:0.82rem;">Hạn mức Tháp 10 tầng HS/ngày (0=vô hạn):<input id="v97-lim-stu" type="number" min="0" value="${cfg.masteryStudentDailyLimit}" style="width:100%;padding:5px;border:1px solid #cbd5e1;border-radius:6px;"></label>
        <label style="font-size:0.82rem;">Hạn mức Tháp 10 tầng GV/ngày (0=vô hạn):<input id="v97-lim-gv" type="number" min="0" value="${cfg.masteryTeacherDailyLimit}" style="width:100%;padding:5px;border:1px solid #cbd5e1;border-radius:6px;"></label>
        <label style="font-size:0.82rem;">Ngưỡng cảnh báo hạn mức GV (%):<input id="v97-warn-pct" type="number" min="50" max="100" value="${cfg.teacherQuotaWarnPct}" style="width:100%;padding:5px;border:1px solid #cbd5e1;border-radius:6px;"></label>
        <div style="display:flex;align-items:flex-end;"><button type="button" class="btn btn-success btn-sm btn-full" onclick="OTAP_V97.saveLimits()">💾 Lưu hạn mức</button></div>
      </div>
      <div style="font-weight:700;margin-bottom:6px;">🏫 Vào kiểm soát phòng/đề của từng GV (${owners.length} GV):</div>
      ${owners.map(ow=>{
        const cnt = exams.filter(e=>e && (e.ownerName||e.ownerId)===ow).length;
        return `<div style="display:flex;justify-content:space-between;align-items:center;border:1px solid #e2e8f0;padding:8px 11px;border-radius:8px;margin-bottom:6px;background:#fff;">
          <span><b>${esc(ow)}</b> — ${cnt} đề/phòng</span>
          <button type="button" class="btn btn-outline btn-sm" onclick="OTAP_V97.inspectOwner('${esc(ow)}')">👁️ Vào kiểm soát</button>
        </div>`;
      }).join("") || `<div style="color:#64748b;">Chưa có phòng riêng của GV.</div>`}
      <div id="v97-owner-detail" style="margin-top:10px;"></div>`;
    return;
  }

  if(_v97Tab==="videos"){
    const vids = readJson(V97_VID_KEY, []);
    body.innerHTML = `
      <div style="background:#f8fafc;padding:12px;border-radius:8px;margin-bottom:10px;">
        <div style="font-size:0.82rem;color:#334155;margin-bottom:6px;"><b>Hướng dẫn:</b> Dán link YouTube (watch/shorts/youtu.be), Google Drive (link chia sẻ file) hoặc link MP4 trực tiếp.</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <input id="v97-vid-title" placeholder="Tiêu đề video (VD: Cực trị hàm số)" style="flex:1;min-width:180px;padding:6px;border:1px solid #cbd5e1;border-radius:6px;">
          <input id="v97-vid-grade" value="12" style="width:64px;padding:6px;border:1px solid #cbd5e1;border-radius:6px;">
          <input id="v97-vid-url" placeholder="https://www.youtube.com/watch?v=..." style="flex:2;min-width:240px;padding:6px;border:1px solid #cbd5e1;border-radius:6px;">
          <button type="button" class="btn btn-success btn-sm" onclick="OTAP_V97.addVideo()">➕ Thêm video</button>
        </div>
      </div>
      ${vids.map((v,i)=>`
        <div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;margin-bottom:8px;background:#fff;">
          <div style="display:flex;justify-content:space-between;align-items:center;"><b>[Toán ${esc(v.grade)}] ${esc(v.title)}</b><button type="button" class="btn btn-ghost btn-sm" style="color:#dc2626;" onclick="OTAP_V97.delVideo(${i})">🗑️ Xóa</button></div>
          <iframe src="${esc(v.embedUrl)}" style="width:100%;max-width:520px;height:260px;border:0;border-radius:8px;margin-top:6px;" allowfullscreen loading="lazy"></iframe>
        </div>`).join("") || `<div style="color:#64748b;">Chưa có video học tập nào được nhúng.</div>`}`;
    return;
  }

  if(_v97Tab==="ailog"){
    const inv = getAiSelfLearnInventory();
    body.innerHTML = inv.map(x=>`
      <div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;margin-bottom:8px;background:#fff;">
        <b>${esc(x.name)}</b> <code style="font-size:0.76rem;color:#64748b;">(${esc(x.key)})</code>
        <div style="font-size:0.84rem;color:#334155;margin-top:3px;">${esc(x.impact)}</div>
      </div>`).join("");
  }
}

function mountCompactEntry(){
  if(document.getElementById("v97-compact-fab")) return;
  const role = (global.currentUser && global.currentUser.role) || "";
  if(role!=="admin" && role!=="teacher") return;
  const oldFab = document.getElementById("v94-floating-tools");
  if(oldFab) oldFab.style.display = "none";
  const btn = document.createElement("button");
  btn.id = "v97-compact-fab";
  btn.type = "button";
  btn.className = "btn btn-sm";
  btn.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:990;background:#0f172a;color:#fff;box-shadow:0 3px 10px rgba(0,0,0,0.22);";
  btn.textContent = "🎛️ Điều hành V97";
  btn.onclick = ()=>openControlModal("daily");
  document.body.appendChild(btn);
}

if(typeof global.buildMasteryPackV81==="function" && !global.buildMasteryPackV81._v97){
  const origPack = global.buildMasteryPackV81;
  const wrappedPack = function(){
    const role = (global.currentUser && global.currentUser.role) || "student";
    const chk = checkMasteryQuotaV97(role);
    if(!chk.allowed){
      alert(`⛔ Đã đạt giới hạn Tháp 10 tầng hôm nay (${chk.used}/${chk.limit} lượt).`);
      return [];
    }
    const res = origPack.apply(this, arguments);
    if(Array.isArray(res) && res.length>0) consumeMasteryQuotaV97(role);
    return res;
  };
  wrappedPack._v97 = true;
  global.buildMasteryPackV81 = wrappedPack;
}

patchDailyRunner();
setInterval(mountCompactEntry, 2000);

global.OTAP_V97 = {
  version: "97.0-control-center",
  open: openControlModal,
  tab: (t)=>{_v97Tab=t;renderV97Body();},
  runMoreDaily: async ()=>{
    const qty = Math.max(4, Number(document.getElementById("v97-run-qty")?.value||18));
    if(typeof global.runDailyAutoFillWithStrictLoopV91==="function"){
      await global.runDailyAutoFillWithStrictLoopV91({quota:qty, _v97BypassCap:true});
    }
  },
  moveStatQuestion: (qid, tg, tch)=>{
    const q = (global.ALL_QUESTIONS||[]).find(x=>x&&x.id===qid);
    if(!q)return;
    q.grade=String(tg);
    if(tch)q.chapterId=String(tch);
    q._bankEditedTs=Date.now();
    renderV97Body();
  },
  saveLimits: ()=>{
    saveCfg({
      masteryStudentDailyLimit: Math.max(0, Number(document.getElementById("v97-lim-stu")?.value||0)),
      masteryTeacherDailyLimit: Math.max(0, Number(document.getElementById("v97-lim-gv")?.value||0)),
      teacherQuotaWarnPct: Math.max(50, Math.min(100, Number(document.getElementById("v97-warn-pct")?.value||80)))
    });
    alert("✅ Đã lưu cấu hình hạn mức.");
    renderV97Body();
  },
  inspectOwner: (ow)=>{
    const exams = (typeof global.getAllExamsList==="function") ? global.getAllExamsList(true) : [];
    const list = exams.filter(e=>e && (e.ownerName||e.ownerId)===ow);
    const det = document.getElementById("v97-owner-detail");
    if(det){
      det.innerHTML = `<div style="padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;"><b>Đề/phòng của ${esc(ow)}:</b><ul>${list.map(e=>`<li>${esc(e.title||e.id)} (Toán ${esc(e.grade)})</li>`).join("")}</ul></div>`;
    }
  },
  addVideo: ()=>{
    const title = (document.getElementById("v97-vid-title")?.value||"").trim();
    const grade = (document.getElementById("v97-vid-grade")?.value||"12").trim();
    const rawUrl = (document.getElementById("v97-vid-url")?.value||"").trim();
    const embedUrl = toEmbedVideoUrl(rawUrl);
    if(!embedUrl){alert("Link video chưa hợp lệ.");return;}
    const vids = readJson(V97_VID_KEY, []);
    vids.unshift({title:title||"Video học tập",grade,embedUrl});
    writeJson(V97_VID_KEY, vids.slice(0,100));
    renderV97Body();
  },
  delVideo: (i)=>{
    const vids = readJson(V97_VID_KEY, []);
    vids.splice(i,1);
    writeJson(V97_VID_KEY, vids);
    renderV97Body();
  }
};
/* ============================================================================
   V97.1 — BÁO LỖI THÁP 10 TẦNG + CHẶN PROMPT 0Đ SINH SAI + SỬA TOÀN DIỆN NGÂN HÀNG
   ============================================================================ */
function otapSanitizePrompt0dDiagramOutput(rawPayload){
  if(!rawPayload)return {ok:false,reason:"Rỗng"};
  const s=String(rawPayload).trim();
  const mDiag=s.match(/\[DIAGRAM\s*:\s*\{[\s\S]*?\}\s*\]/i);
  if(mDiag){
    try{
      const jStr=mDiag[0].replace(/^\[DIAGRAM\s*:\s*/i,"").replace(/\]\s*$/,"");
      const sp=JSON.parse(jStr);
      if(sp&&sp.diagramType){
        if(sp.diagramType==="graph"&&/quartic|rational_1_1|parabola_up|parabola_down/i.test(String(sp.kind||""))){
          return {ok:false,reason:"Sai chuẩn kind đồ thị (cấm hàm trùng phương / tên cũ)"};
        }
        return {ok:true,value:"[DIAGRAM:"+JSON.stringify(sp)+"]",kind:"diagram"};
      }
    }catch(_){
      return {ok:false,reason:"JSON trong [DIAGRAM] hỏng"};
    }
  }
  const mSvg=s.match(/<svg\b[\s\S]*?<\/svg>/i);
  if(mSvg){
    let svg=mSvg[0];
    if(/<script\b/i.test(svg))return {ok:false,reason:"SVG chứa <script>"};
    if(!/<(?:line|path|polygon|polyline|rect|circle|ellipse)\b/i.test(svg)){
      return {ok:false,reason:"SVG không có nét vẽ thật (chỉ có chữ/rỗng)"};
    }
    svg=svg.replace(/<svg\b([^>]*)>/i,function(_,attrs){
      const cleanAttrs=String(attrs||"").replace(/"/g,"'");
      return "<svg"+cleanAttrs+">";
    });
    return {ok:true,value:'<div class="ms-svg-wrap" data-gemini-sol="1">'+svg+'</div>',kind:"svg"};
  }
  return {ok:false,reason:"Không có [DIAGRAM] hoặc <svg> hợp lệ"};
}

function otapRepairBankComprehensive(scopeGrade){
  const gFilter=String(scopeGrade||"ALL");
  const list=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  const report=[];
  const changedIds=new Set();

  list.forEach(function(q){
    if(!q||typeof q!=="object"||!q.id)return;
    if(gFilter!=="ALL"&&String(q.grade)!==gFilter)return;
    if(global.OTAP_V94&&typeof global.OTAP_V94.isQuestionCertified==="function"&&global.OTAP_V94.isQuestionCertified(q)){
      return;
    }
    const beforeSnap=JSON.parse(JSON.stringify(q));
    let dirty=false;

    // 1. Dọn \left. / \right. & ký tự rác
    const cleanTxt=function(x){
      return String(x||"")
        .replace(/\\(?:left|right)\./g,"")
        .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:\s*\{[^}\]]*$/g,"");
    };
    if(/\\(?:left|right)\./.test(String(q.q||""))||/\\(?:left|right)\./.test(String(q.solution||""))){
      q.q=cleanTxt(q.q);
      q.solution=cleanTxt(q.solution);
      if(q._rawSource){
        q._rawSource.q=cleanTxt(q._rawSource.q);
        q._rawSource.solution=cleanTxt(q._rawSource.solution);
      }
      dirty=true;
    }

    // 2. Đối chiếu & sửa đáp án theo V93/V95 (nếu có)
    if(global.OTAP_V93){
      if(q.type==="mcq"&&Array.isArray(q.options)&&q.options.length>=2){
        const oldAns=q.answer;
        const r=global.OTAP_V93.resolveVerifiedMcqAnswer(q,true);
        if(r&&r.healed||q.answer!==oldAns)dirty=true;
      }else if(q.type==="short"){
        const sr=global.OTAP_V93.resolveVerifiedShortAnswer(q,true);
        if(sr&&sr.healed)dirty=true;
      }else if(q.type==="tf"&&Array.isArray(q.statements)){
        const tr=global.OTAP_V93.reconcileTfStatementsWithSolution(q,true);
        if(tr&&tr.healedCount>0)dirty=true;
      }
    }

    // 3. Rà lại nhãn Thống kê 10-11-12 (tôn trọng câu ôn thi toàn diện khối 12)
    const statChk=auditStatisticsCurriculumPlacement(q);
    if(statChk&&(statChk.status==="MISPLACED_GROUPED_IN_10"||statChk.status==="MISPLACED_UNGROUPED_IN_11_12")){
      if(statChk.targetGrade){q.grade=String(statChk.targetGrade);dirty=true;}
      if(statChk.targetChapter){q.chapterId=String(statChk.targetChapter);dirty=true;}
    }

    // 4. Chuẩn hóa MathType nếu có hàm sẵn
    if(typeof global.applyMathTypeConversionToQuestion==="function"&&!q._mtNormalized){
      try{global.applyMathTypeConversionToQuestion(q,false);dirty=true;}catch(_){}
    }

    if(dirty){
      q._bankEditedTs=Date.now();
      changedIds.add(q.id);
      report.push({id:q.id,grade:q.grade,chapterId:q.chapterId,before:beforeSnap});
    }
  });

  if(changedIds.size>0){
    try{
      const custom=readJson("CUSTOM_WORD_QUESTIONS",[]);
      if(Array.isArray(custom)){
        const byId=new Map(custom.filter(Boolean).map(x=>[x.id,x]));
        list.forEach(q=>{if(q&&changedIds.has(q.id))byId.set(q.id,Object.assign({},byId.get(q.id)||{},q));});
        writeJson("CUSTOM_WORD_QUESTIONS",[...byId.values()]);
      }
    }catch(_){}
  }
  return {repairedCount:report.length,report:report};
}

function injectMasteryBugButtonHooksV97(){
  const modal=document.getElementById("v79-mastery-modal");
  if(!modal||modal.classList.contains("hidden"))return;
  if(document.getElementById("v97-mastery-bug-btn"))return;
  const hdr=modal.querySelector(".modal-box h3, .modal-header, [class*='header']");
  const host=(hdr&&hdr.parentNode)||modal.querySelector(".modal-box");
  if(!host)return;
  const btn=document.createElement("button");
  btn.id="v97-mastery-bug-btn";
  btn.type="button";
  btn.className="btn btn-outline btn-sm";
  btn.style.cssText="border-color:#dc2626;color:#b91c1c;font-weight:700;margin-left:auto;";
  btn.textContent="🚩 Báo lỗi câu Tháp";
  btn.onclick=function(){
    const st=global._otapMasteryActiveCtx||{};
    const qObj=st.currentQuestion||null;
    if(global.OTAP_V94&&typeof global.OTAP_V94.openBugReportModal==="function"){
      global.OTAP_V94.openBugReportModal({
        questionObj:qObj,
        questionId:(qObj&&qObj.id)||"",
        examTitle:"Tháp Năng Lực 10 Tầng",
        grade:String((qObj&&qObj.grade)||global.selectedFolderGrade||"12")
      });
    }
  };
  host.appendChild(btn);
}

// Hook guard cho hàm dán hình từ Gemini 0đ (nếu tồn tại)
if(typeof global.OTAP_V63==="object"&&global.OTAP_V63&&typeof global.OTAP_V63.applyPastedDiagram==="function"&&!global.OTAP_V63.applyPastedDiagram._v97Guarded){
  const _origApply=global.OTAP_V63.applyPastedDiagram;
  global.OTAP_V63.applyPastedDiagram=function(mode){
    const box=document.getElementById("v86-json-diag-input");
    const raw=box?String(box.value||"").trim():"";
    if(raw&&!/\{[\s\S]*\}|\[DIAGRAM\s*:|<svg\b/i.test(raw)){
      alert("⚠️ Nội dung dán không có [DIAGRAM] hoặc <svg> hợp lệ (có thể do Gemini xuất thiếu mã). Hãy bấm Copy Prompt 0đ lại.");
      return;
    }
    return _origApply.apply(this,arguments);
  };
  global.OTAP_V63.applyPastedDiagram._v97Guarded=true;
}

setInterval(injectMasteryBugButtonHooksV97, 1500);

if(global.OTAP_V97){
  global.OTAP_V97.version="97.1-full-control-and-guard";
  global.OTAP_V97.sanitizePrompt0dDiagramOutput=otapSanitizePrompt0dDiagramOutput;
  global.OTAP_V97.repairBankComprehensive=otapRepairBankComprehensive;
  global.OTAP_V97.openMasteryBugReport=injectMasteryBugButtonHooksV97;
}
})(window);
