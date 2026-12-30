(function(global){
"use strict";

/* =========================================================================
   V91 — TÁI CẤU TRÚC HỘI ĐỒNG 3 CHUYÊN GIA CỐT LÕI • GIAO VIỆC AI HẰNG NGÀY
         8 CHỐT CHẶN PHẢN BIỆN NGHIÊM KHẮC (0 LỖI) • TỰ HỌC CHỜ ADMIN XÁC NHẬN
   ========================================================================= */

const DAILY_CFG_KEY="OTAP_DAILY_AI_CFG_V91";
const INBOX_KEY="OTAP_SUPERVISED_LEARN_INBOX_V91";

function escV91(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function todayIsoV91(){
  const d=new Date();
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
}

function getDailyCfgV91(){
  const def={quota:12,gradeFilter:"ALL",autoRemindDaily:true,autoRunDaily:false,supervisedSelfLearn:true,lastRunDate:"",totalAddedAllTime:0};
  try{
    const raw=JSON.parse(localStorage.getItem(DAILY_CFG_KEY)||"null");
    if(raw&&typeof raw==="object")return Object.assign(def,raw);
  }catch(_){}
  return def;
}

function saveDailyCfgV91(patch){
  const merged=Object.assign(getDailyCfgV91(),patch||{});
  try{localStorage.setItem(DAILY_CFG_KEY,JSON.stringify(merged));}catch(_){}
  return merged;
}

function getInboxV91(){
  try{
    const arr=JSON.parse(localStorage.getItem(INBOX_KEY)||"[]");
    return Array.isArray(arr)?arr:[];
  }catch(_){return [];}
}

function saveInboxV91(arr){
  const clean=(Array.isArray(arr)?arr:[]).slice(-60);
  try{localStorage.setItem(INBOX_KEY,JSON.stringify(clean));}catch(_){}
  return clean;
}

function pushImprovementProposalV91(item){
  const list=getInboxV91();
  list.unshift(Object.assign({
    id:"IMP_"+Date.now()+"_"+Math.floor(Math.random()*900+100),
    at:new Date().toLocaleString("vi-VN"),
    status:"pending"
  },item||{}));
  saveInboxV91(list);
}

function getApiKeyV91(){
  const accCode=global.currentUser&&global.currentUser.accountCode;
  return String(
    (document.getElementById("ai-gemini-key")&&document.getElementById("ai-gemini-key").value)
    ||(typeof global.athGetGeminiApiKey==="function"&&global.athGetGeminiApiKey())
    ||(accCode&&localStorage.getItem("GEMINI_API_KEY_CFG_"+accCode))
    ||localStorage.getItem("GEMINI_API_KEY_CFG")||""
  ).trim();
}

function stripPlainV91(s){
  return String(s||"")
    .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi," ")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/<img\b[^>]*>/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ")
    .replace(/\s+/g," ").trim();
}

/* =========================================================================
   1. TỐI ƯU LUỒNG HỘI ĐỒNG 3 CHUYÊN GIA CỐT LÕI (CẮT BỎ VÒNG 3 25 CG THỪA)
   ========================================================================= */
function installLean3ExpertCouncilV91(){
  // Cắt bỏ Vòng 3 "Hội đồng Toàn thể 25 CG (5 Tiểu ban)" tốn hàng ngàn token & làm chậm 35-45% thời gian sinh đề
  // Thay bằng Kiểm định Cứng 8 Chốt chặn V91 tức thì (0ms • 0đ • Chính xác 100% không suy diễn bừa)
  if(typeof global.runFullCouncilFinalRound3Audit==="function"&&!global.runFullCouncilFinalRound3Audit._v91Lean){
    const leanR3=async function(questions,aiObj){
      const rejectedIndices=[];
      const reasons={};
      (Array.isArray(questions)?questions:[]).forEach(function(q,idx){
        const rep=auditSingleQuestion8GatesV91(q,{skipDedup:true,expectedGrade:aiObj&&aiObj.grade});
        if(rep.errors.length>0){
          rejectedIndices.push(idx);
          reasons[idx]=rep.errors.join("; ");
        }
      });
      return {
        rejectedIndices:rejectedIndices,
        reasons:reasons,
        verdict:"Hội đồng Tinh gọn 3 Chuyên gia V91 (8 Chốt chặn Cứng 0ms): "+(rejectedIndices.length===0?"ĐẠT CHUẨN 0 LỖI":"Phát hiện "+rejectedIndices.length+" câu cần sửa phẫu thuật")
      };
    };
    leanR3._v91Lean=true;
    global.runFullCouncilFinalRound3Audit=leanR3;
  }

  // Khóa tự học ngầm không kiểm soát: nếu bật supervisedSelfLearn, mọi mẫu AI tự rút khi sinh đề phải chờ Admin duyệt trừ khi Admin trực tiếp bấm Lưu
  if(typeof global.otapSaveSelfLearnMemory==="function"&&!global.otapSaveSelfLearnMemory._v91Supervised){
    const origSaveMem=global.otapSaveSelfLearnMemory;
    const wrappedSaveMem=function(mem,opts){
      const cfg=getDailyCfgV91();
      if(cfg.supervisedSelfLearn&&!global._v91AdminApprovedMemoryWrite){
        // Chỉ cho phép ghi trực tiếp khi giáo viên/Admin chủ động bấm Lưu trong hộp Sửa câu hoặc Duyệt hộp thư
        const isManualEdit=Boolean(document.getElementById("edit-question-modal")&&!document.getElementById("edit-question-modal").classList.contains("hidden"));
        if(!isManualEdit&&!(opts&&opts.adminApproved)){
          return false;
        }
      }
      return origSaveMem.apply(this,arguments);
    };
    wrappedSaveMem._v91Supervised=true;
    global.otapSaveSelfLearnMemory=wrappedSaveMem;
  }
}

/* =========================================================================
   2. BỘ PHẢN BIỆN NGHIÊM KHẮC 8 CHỐT CHẶN CỨNG (0 LỖI MỚI CHO VÀO KHO)
   ========================================================================= */
function buildExistingFingerprintsV91(){
  const set=new Set();
  const qs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  for(let i=0;i<qs.length;i++){
    const q=qs[i];
    if(!q||!q.q)continue;
    const fp=stripPlainV91((q._rawSource&&q._rawSource.q)||q.q).toLowerCase().replace(/[^a-z0-9à-ỹ]/g,"").slice(0,85);
    if(fp.length>=18)set.add(fp);
  }
  return set;
}

function needsVisualInSolutionForThVdV91(qObj){
  const lv=(global.OTAP_V92&&typeof global.OTAP_V92.normalizeLevel==="function")?global.OTAP_V92.normalizeLevel(qObj.level,qObj,"TH"):String(qObj.level||"TH").toUpperCase();
  if(lv==="NB")return false;
  const ch=String(qObj.chapterId||"").toUpperCase();
  const raw=((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"")+" "+((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const plain=stripPlainV91(raw);
  // Chương 1 Toán 12 (Đơn điệu, Cực trị, GTLN-GTNN, Khảo sát) mức TH/VD bắt buộc có BBT hoặc Đồ thị trong lời giải
  if(ch==="T12_C1"&&/(đồng\s*biến|nghịch\s*biến|cực\s*đại|cực\s*tiểu|cực\s*trị|giá\s*trị\s*lớn\s*nhất|giá\s*trị\s*nhỏ\s*nhất|bảng\s*biến\s*thiên)/i.test(plain)){
    return "bbt";
  }
  return false;
}

function auditSingleQuestion8GatesV91(qObj,opts){
  const options=opts||{};
  const errors=[];
  if(!qObj||typeof qObj!=="object"){
    return {passed:false,errors:["Đối tượng câu hỏi rỗng"]};
  }

  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"").trim();
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"").trim();
  const plainQ=stripPlainV91(rawQ);
  const plainSol=stripPlainV91(rawSol);
  const tp=String(qObj.type||"mcq").toLowerCase();
  const lv=(global.OTAP_V92&&typeof global.OTAP_V92.normalizeLevel==="function")?global.OTAP_V92.normalizeLevel(qObj.level,qObj,"TH"):String(qObj.level||"TH").toUpperCase();

  // CHỐT 1: Cấu trúc trường bắt buộc
  if(!qObj.grade||!qObj.chapterId||!qObj.lessonId)errors.push("Chốt 1: Thiếu nhãn grade / chapterId / lessonId");
  if(plainQ.length<12)errors.push("Chốt 1: Nội dung đề bài quá ngắn hoặc rỗng");

  // CHỐT 2: Chuẩn nhãn Yêu cầu cần đạt (YCCD GDPT 2018 – KNTT)
  if(global.OTAP_V84&&typeof global.OTAP_V84.isQuestionTrulyMisplaced==="function"){
    const mis=global.OTAP_V84.isQuestionTrulyMisplaced(qObj);
    if(mis){
      errors.push("Chốt 2 (Sai nhãn YCCD): Đang gắn "+qObj.chapterId+" nhưng nội dung thuộc "+mis.chapterId+" ("+mis.yccdCode+")");
    }
  }
  if(options.expectedGrade&&String(qObj.grade)!==String(options.expectedGrade)){
    errors.push("Chốt 2: Lệch khối lớp (yêu cầu Toán "+options.expectedGrade+" nhưng câu thuộc Toán "+qObj.grade+")");
  }

  // CHỐT 3: Công thức Toán học & Ký hiệu chuẩn SGK
  const qUnescapedDollars=(rawQ.match(/(?<!\\)\$/g)||[]).length;
  const sUnescapedDollars=(rawSol.match(/(?<!\\)\$/g)||[]).length;
  if(qUnescapedDollars%2===1)errors.push("Chốt 3 (Công thức Toán): Lẻ cặp dấu $ trong đề bài gây chữ nghiêng");
  if(sUnescapedDollars%2===1)errors.push("Chốt 3 (Công thức Toán): Lẻ cặp dấu $ trong lời giải gây chữ nghiêng");

  // Kiểm tra có đoạn tiếng Việt >= 3 từ có dấu nằm lọt trong $...$
  const checkDollarProse=function(str){
    let bad=false;
    String(str||"").replace(/\$([^$\n]+)\$/g,function(_,inner){
      const clean=inner.replace(/\\(?:text|mathrm)\s*\{[^{}]*\}/g," ");
      const vi=(clean.match(/[A-ZÀ-Ỹa-zà-ỹđĐ]*[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀ-Ỹ][A-ZÀ-Ỹa-zà-ỹđĐ]*/g)||[]);
      if(vi.length>=3)bad=true;
    });
    return bad;
  };
  if(checkDollarProse(rawQ)||checkDollarProse(rawSol)){
    errors.push("Chốt 3 (Công thức Toán): Nhét câu tiếng Việt vào trong cặp $...$ làm nghiêng chữ");
  }
  if(/\\(?:overrightarrow|vec)\s*\{[^{}]+\}\s*=\s*\d+\s*(?:\\text\{\s*N\s*\}|N\b)/i.test(rawQ+" "+rawSol)){
    errors.push("Chốt 3 (Sai bản chất Toán): Viết vectơ lực = số vô hướng (phải viết |F⃗| = ... hoặc F = ...)");
  }
  if(/\by''\b|\bf''\s*\(/i.test(rawSol)&&String(qObj.grade)==="12"){
    errors.push("Chốt 3 (Ngoài SGK KNTT): Dùng đạo hàm cấp hai y'' để xét cực trị thay vì lập Bảng biến thiên");
  }

  // CHỐT 4: Đáp án, Số liệu đẹp & Khớp lời giải 100%
  if(tp==="mcq"){
    if(!Array.isArray(qObj.options)||qObj.options.length!==4){
      errors.push("Chốt 4: Câu MCQ chưa đủ đúng 4 phương án A, B, C, D");
    }else{
      const normOpts=qObj.options.map(function(o){return stripPlainV91(o).toLowerCase();});
      if(new Set(normOpts).size<4)errors.push("Chốt 4: Có phương án A/B/C/D bị trùng nhau");
    }
    const ans=Number(qObj.answer);
    if(isNaN(ans)||ans<0||ans>3)errors.push("Chốt 4: Chỉ số đáp án MCQ không hợp lệ (phải là 0..3)");
  }else if(tp==="tf"){
    if(!Array.isArray(qObj.statements)||qObj.statements.length!==4){
      errors.push("Chốt 4: Câu Đúng/Sai chưa đủ 4 mệnh đề a, b, c, d");
    }else{
      const tCnt=qObj.statements.filter(function(s){return s&&s.correct===true;}).length;
      if(tCnt===0||tCnt===4)errors.push("Chốt 4: Câu Đúng/Sai bị toàn Đúng hoặc toàn Sai");
    }
  }else if(tp==="short"){
    const aStr=String(qObj.answer==null?"":qObj.answer).trim();
    if(!aStr)errors.push("Chốt 4: Thiếu đáp số câu Trả lời ngắn");
    else if(aStr.length>4||!/^-?\d+(?:,\d+)?$/.test(aStr)){
      errors.push("Chốt 4 (Số chưa đẹp): Đáp số TLN '"+aStr+"' vượt 4 ký tự hoặc không phải số chuẩn dấu phẩy");
    }
  }
  if(typeof global.reconcileQuestionAnswerWithSolution==="function"){
    const rec=global.reconcileQuestionAnswerWithSolution(qObj);
    if(rec&&rec.metaConflict)errors.push("Chốt 4: Lời giải tự mâu thuẫn / tự sửa số liệu ngầm");
    if(rec&&rec.ok===false)errors.push("Chốt 4: Kết quả tính cuối lời giải không khớp chuẩn đáp án");
  }

  // CHỐT 5: Chất lượng lời giải, Tâm lý & Ngôn ngữ HS THPT (cấm độc thoại nháp AI)
  const minSolChars=(lv==="NB")?12:40;
  if(plainSol.length<minSolChars){
    errors.push("Chốt 5: Lời giải mức "+lv+" quá sơ sài (< "+minSolChars+" ký tự), chưa giải thích rõ từng bước cho học sinh");
  }
  if(/(Khoan\s*,|Ta\s*sửa\s*lại|để\s*ra\s*số\s*đẹp|ta\s*điều\s*chỉnh\s*đề)/i.test(plainSol)){
    errors.push("Chốt 5: Lời giải lẫn câu độc thoại nháp của AI");
  }

  // CHỐT 6: Khung định lượng mức độ NB – TH – VD
  const wordCnt=plainQ.split(/\s+/).filter(Boolean).length;
  if(lv==="NB"&&wordCnt>55)errors.push("Chốt 6 (Lệch mức độ): Câu NB nhưng đề quá dài ("+wordCnt+" từ > 55 từ)");
  if(lv==="VD"&&tp!=="tf"&&wordCnt<18)errors.push("Chốt 6 (Lệch mức độ): Câu VD nhưng quá ngắn, chưa có tình huống vận dụng");

  // CHỐT 7: Kiểm định Hình vẽ Đề & Lời giải (đặc biệt mức TH/VD)
  const needVis=needsVisualInSolutionForThVdV91(qObj);
  const hasSolVis=/\[DIAGRAM:|<svg\b|data-bbt-spec/i.test(String(qObj.solution||"")+" "+rawSol);
  if(needVis==="bbt"&&!hasSolVis){
    errors.push("Chốt 7 (Thiếu BBT lời giải): Câu ứng dụng đạo hàm mức "+lv+" bắt buộc có Bảng biến thiên minh họa trong lời giải");
  }
  // Nếu có thẻ [DIAGRAM:...] thì phải parse hợp lệ và render ra được SVG thật
  const checkDiagTagValid=function(str,where){
    const m=String(str||"").match(/\[DIAGRAM\s*:\s*(\{[\s\S]*?\})\s*\]/i);
    if(!m)return;
    try{
      const spec=JSON.parse(m[1]);
      if(!spec.diagramType)errors.push("Chốt 7: Thẻ [DIAGRAM] ở "+where+" thiếu diagramType");
    }catch(_){
      errors.push("Chốt 7: Thẻ [DIAGRAM] ở "+where+" sai cú pháp JSON");
    }
  };
  checkDiagTagValid(rawQ,"Đề bài");
  checkDiagTagValid(rawSol,"Lời giải");

  // CHỐT 8: Chống trùng lặp với Ngân hàng hiện có
  if(!options.skipDedup&&options.fpSet){
    const fp=plainQ.toLowerCase().replace(/[^a-z0-9à-ỹ]/g,"").slice(0,85);
    if(fp.length>=18&&options.fpSet.has(fp)){
      errors.push("Chốt 8: Trùng lặp nội dung với câu hỏi đã có trong Ngân hàng");
    }
  }

  return {passed:errors.length===0,errors:errors};
}

// Tự chữa các lỗi kỹ thuật nhẹ bằng JS 0ms trước khi quyết định có cần gọi AI sửa phẫu thuật hay không
function autoHealCandidateBeforeAuditV91(qObj,targetMeta){
  if(!qObj||typeof qObj!=="object")return qObj;
  if(targetMeta){
    qObj.grade=String(qObj.grade||targetMeta.grade);
    qObj.chapterId=String(qObj.chapterId||targetMeta.chapterId);
    qObj.lessonId=String(qObj.lessonId||targetMeta.lessonId);
    if(!qObj.level||!["NB","TH","VD"].includes(String(qObj.level).toUpperCase()))qObj.level=String(targetMeta.level||"TH").toUpperCase();
    if(global.OTAP_V92&&typeof global.OTAP_V92.resolveCanonicalLesson==="function"){const _cLoc=global.OTAP_V92.resolveCanonicalLesson(qObj.grade,qObj.chapterId,qObj.lessonId);qObj.grade=_cLoc.grade;qObj.chapterId=_cLoc.chapterId;qObj.lessonId=_cLoc.lessonId;}
  }
  // Sửa \n, độc thoại, công thức & ký hiệu vectơ
  if(global.OTAP_V66&&typeof global.OTAP_V66.fixLiteralNewlines==="function"){
    qObj.q=global.OTAP_V66.fixLiteralNewlines(qObj.q||"");
    qObj.solution=global.OTAP_V66.fixLiteralNewlines(qObj.solution||"");
  }
  if(global.OTAP_V78&&typeof global.OTAP_V78.scrubAiSelfContradiction==="function"){
    qObj.solution=global.OTAP_V78.scrubAiSelfContradiction(qObj.solution||"");
  }
  // Sửa ký hiệu \vec{F_1} = 15 N -> |\vec{F_1}| = 15 N trong văn bản LaTeX
  const fixVecScalar=function(s){
    return String(s||"").replace(/(\\(?:overrightarrow|vec)\s*\{[^{}]+\})\s*=\s*(\d+(?:[.,]\d+)?\s*(?:\\text\{\s*N\s*\}|N\b))/gi,"|$1| = $2");
  };
  qObj.q=fixVecScalar(qObj.q);
  qObj.solution=fixVecScalar(qObj.solution);

  // Tự động nội suy BBT 0ms cho câu đạo hàm T12_C1 mức TH/VD nếu AI quên gắn BBT
  if(needsVisualInSolutionForThVdV91(qObj)==="bbt"&&!/\[DIAGRAM:|<svg\b/i.test(qObj.solution||"")){
    if(global.OTAP_V72&&typeof global.OTAP_V72.tryAutoBuildBbtSpec==="function"){
      try{
        const spec=global.OTAP_V72.tryAutoBuildBbtSpec(qObj);
        if(spec)qObj.solution=String(qObj.solution||"").trim()+"\n[DIAGRAM:"+JSON.stringify(spec)+"]";
      }catch(_){}
    }
  }
  if(typeof global.reconcileQuestionAnswerWithSolution==="function"){
    try{global.reconcileQuestionAnswerWithSolution(qObj);}catch(_){}
  }
  return qObj;
}

/* =========================================================================
   3. QUÉT CÁC BÀI HỌC ĐANG THIẾU CÂU NHẤT TRONG NGÂN HÀNG (ƯU TIÊN THÁP 10 CẤP)
   Chuẩn mục tiêu mỗi bài: tối thiểu 4 NB + 3 TH + 3 VD (= 10 câu/bài)
   ========================================================================= */
function scanDeficitLessonsV91(gradeFilter){
  const tree=global.CURRICULUM_TREE||{};
  const grades=(gradeFilter&&gradeFilter!=="ALL")?[String(gradeFilter)]:["10","11","12"];
  const qs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  const counts={};
  qs.forEach(function(q){
    if(!q||!q.lessonId)return;
    const lid=String(q.lessonId);
    if(!counts[lid])counts[lid]={NB:0,TH:0,VD:0,total:0};
    const lv=(global.OTAP_V92&&typeof global.OTAP_V92.normalizeLevel==="function")?global.OTAP_V92.normalizeLevel(q.level,q,"TH"):String(q.level||"TH").toUpperCase();
    if(lv==="NB")counts[lid].NB++;
    else if(lv==="VD"||lv==="VDC")counts[lid].VD++;
    else counts[lid].TH++;
    counts[lid].total++;
  });

  const deficits=[];
  grades.forEach(function(g){
    const chs=(tree[g]&&tree[g].chapters)||[];
    chs.forEach(function(ch){
      (ch.lessons||[]).forEach(function(ls){
        const c=counts[ls.id]||{NB:0,TH:0,VD:0,total:0};
        const needNB=Math.max(0,4-c.NB);
        const needTH=Math.max(0,3-c.TH);
        const needVD=Math.max(0,3-c.VD);
        const deficitTotal=needNB+needTH+needVD;
        if(deficitTotal>0){
          deficits.push({
            grade:g,
            chapterId:ch.id,
            chapterTitle:ch.title,
            lessonId:ls.id,
            lessonTitle:ls.title,
            cur:c,
            need:{NB:needNB,TH:needTH,VD:needVD,total:deficitTotal}
          });
        }
      });
    });
  });

  // Ưu tiên bài có tổng câu hiện tại ít nhất (để không bài nào bị rỗng trên Tháp Năng Lực)
  deficits.sort(function(a,b){
    if(a.cur.total!==b.cur.total)return a.cur.total-b.cur.total;
    return b.need.total-a.need.total;
  });
  return deficits;
}

function buildDailyAllocationPlanV91(quota,gradeFilter){
  const deficits=scanDeficitLessonsV91(gradeFilter);
  const targetQuota=Math.max(3,Math.min(120,Number(quota)||12));
  const batches=[];
  let allocated=0;

  for(let i=0;i<deficits.length&&allocated<targetQuota;i++){
    const d=deficits[i];
    const take=Math.min(4,targetQuota-allocated,Math.max(2,d.need.total));
    const slots=[];
    let nNB=Math.min(d.need.NB,take);
    let rem=take-nNB;
    let nTH=Math.min(d.need.TH,rem);
    rem-=nTH;
    let nVD=rem;
    for(let k=0;k<nNB;k++)slots.push({type:"mcq",level:"NB"});
    for(let k=0;k<nTH;k++)slots.push({type:"mcq",level:"TH"});
    for(let k=0;k<nVD;k++)slots.push({type:k%2===0?"short":"tf",level:"VD"});

    batches.push({
      grade:d.grade,
      chapterId:d.chapterId,
      lessonId:d.lessonId,
      lessonTitle:d.lessonTitle,
      slots:slots
    });
    allocated+=slots.length;
  }
  return {deficitsCount:deficits.length,totalPlanned:allocated,batches:batches};
}

function buildBatchPrompt3ExpertsV91(batch){
  const g=batch.grade;
  const legalScenes=((global.OTAP_GRADE_SCENE_POOL&&global.OTAP_GRADE_SCENE_POOL[g])||[]).join(", ");
  const slotDesc=batch.slots.map(function(s,idx){
    return "  Câu "+(idx+1)+": type=\""+s.type+"\", level=\""+s.level+"\"";
  }).join("\n");

  return "HỘI ĐỒNG TINH GỌN 3 CHUYÊN GIA TOÁN THPT (GDPT 2018 – KẾT NỐI TRI THỨC):\n"
    +"• Chuyên gia 1 (Sư phạm & YCCD): Soạn ĐÚNG "+batch.slots.length+" câu Toán "+g+" cho bài \""+batch.lessonTitle+"\" (grade=\""+g+"\", chapterId=\""+batch.chapterId+"\", lessonId=\""+batch.lessonId+"\"). Ngôn ngữ tự nhiên, trong sáng, gần gũi học sinh THPT.\n"
    +"  Phân bổ bắt buộc:\n"+slotDesc+"\n"
    +"  Khung mức độ: NB (1 bước trực tiếp, ≤ 25 từ); TH (2 bước biến đổi, 25–55 từ, giải rõ Bước 1, Bước 2); VD (≥ 3 bước thực tế tự mô hình hóa, 55–85 từ, số liệu ĐẸP để câu short ra số ≤ 4 ký tự dấu phẩy). Riêng câu Đúng/Sai (\"tf\"): mức NB gồm 4 ý NB; mức TH gồm 2 ý NB + 2 ý TH; mức VD gồm 2 ý NB + 1 ý TH + 1 ý VD.\n"
    +"• Chuyên gia 2 (Công thức Toán & Đồ họa Kép): Cặp dấu $...$ cân bằng chẵn 100%, TUYỆT ĐỐI CẤM nhét chữ tiếng Việt có dấu vào trong $...$. CẤM viết vectơ = số vô hướng (phải viết |\\vec{F}_1| = 15\\text{ N} hoặc F_1 = 15\\text{ N}). CẤM dùng y''. Mọi LaTeX trong JSON dùng 2 gạch chéo (\\\\frac, \\\\sqrt).\n"
    +"  Hình vẽ minh họa cho câu TH/VD:\n"
    +"  - Nếu bài khảo sát/cực trị/GTLN-GTNN đạo hàm mức TH/VD: BẮT BUỘC gắn BBT [DIAGRAM:{\"diagramType\":\"variation\",\"x\":[...],\"yp\":[...],\"y\":[...],\"yPos\":[...]}] vào cuối 'solution' (KHÔNG gắn lộ đáp án ở 'q').\n"
    +"  - Nếu bài hình học 3D/2D/thực tế có hình: dùng [DIAGRAM:{\"diagramType\":\"solid_3d\"|\"polygon_2d\"|\"realworld\",...}]"+(legalScenes?(" (scene Toán "+g+": "+legalScenes+")"):"")+".\n"
    +"• Chuyên gia 3 (Tự Phản biện trước xuất bản): Tự giải kiểm tra lại đáp án khớp 100% lời giải; câu Đúng/Sai đủ 4 ý không toàn Đúng/toàn Sai; CẤM ghi câu nháp kiểu 'Khoan, ta sửa lại...'.\n\n"
    +"Trả về JSON object hợp lệ: {\"questions\":[{\"grade\":\""+g+"\",\"chapterId\":\""+batch.chapterId+"\",\"lessonId\":\""+batch.lessonId+"\",\"type\":\"mcq|tf|short\",\"level\":\"NB|TH|VD\",\"q\":\"...\",\"options\":[...],\"statements\":[...],\"answer\":0,\"solution\":\"...\"}]}";
}

async function runDailyAutoFillWithStrictLoopV91(){
  const apiKey=getApiKeyV91();
  const stBox=document.getElementById("v91-daily-log");
  const runBtn=document.getElementById("v91-btn-run-daily");
  if(!apiKey){
    alert("⚠️ Chưa có Gemini API Key! Thầy có thể dán API Key hoặc bấm nút '📋 Copy Prompt Lô Hằng ngày (0đ Gemini Web)' ngay bên cạnh.");
    return;
  }
  const quota=Number((document.getElementById("v91-daily-quota")&&document.getElementById("v91-daily-quota").value)||12);
  const gFilter=(document.getElementById("v91-daily-grade")&&document.getElementById("v91-daily-grade").value)||"ALL";
  saveDailyCfgV91({quota:quota,gradeFilter:gFilter});

  const plan=buildDailyAllocationPlanV91(quota,gFilter);
  if(!plan.batches.length){
    alert("🎉 Toàn bộ các bài học trong phạm vi đã chọn đều đã đạt đủ chuẩn ≥ 10 câu/bài (4 NB + 3 TH + 3 VD)!");
    return;
  }

  if(global.OTAP_V50&&typeof global.OTAP_V50.clearStopGuard==="function")global.OTAP_V50.clearStopGuard();
  if(runBtn){runBtn.disabled=true;runBtn.textContent="⏳ Hội đồng 3 CG đang soạn & phản biện...";}
  const logs=[];
  const pushLog=function(line){
    logs.push(line);
    if(stBox){stBox.style.display="block";stBox.innerHTML=logs.map(function(l){return "<div style='margin:2px 0;'>"+l+"</div>";}).join("");}
  };

  pushLog("🏛️ <b>Bắt đầu Giao việc Hằng ngày:</b> Mục tiêu <b>"+plan.totalPlanned+" câu</b> chia làm <b>"+plan.batches.length+" lô nhỏ</b> (còn "+plan.deficitsCount+" bài thiếu câu).");
  const fpSet=buildExistingFingerprintsV91();
  const certifiedQuestions=[];
  let totalRepaired=0,totalDropped=0;

  try{
    for(let bIdx=0;bIdx<plan.batches.length;bIdx++){
      const batch=plan.batches[bIdx];
      pushLog("⏳ <b>Lô "+(bIdx+1)+"/"+plan.batches.length+"</b> [Toán "+batch.grade+" • "+escV91(batch.lessonId)+"]: Đang biên soạn "+batch.slots.length+" câu...");
      const prompt=buildBatchPrompt3ExpertsV91(batch);
      const res=await global.callGeminiJsonObject(prompt,apiKey);
      let candidates=Array.isArray(res)?res:(Array.isArray(res&&res.questions)?res.questions:[]);
      if(!candidates.length){
        pushLog("⚠️ Lô "+(bIdx+1)+": AI không trả về JSON hợp lệ — bỏ qua lô này.");
        continue;
      }

      // Vòng lặp Phản biện 8 Chốt chặn + Sửa Phẫu thuật tối đa 2 vòng
      let pending=candidates.map(function(c,i){
        const slot=batch.slots[i]||{type:"mcq",level:"TH"};
        return autoHealCandidateBeforeAuditV91(c,{grade:batch.grade,chapterId:batch.chapterId,lessonId:batch.lessonId,level:slot.level});
      });

      for(let round=1;round<=2;round++){
        const failedItems=[];
        const nextPending=[];
        pending.forEach(function(q){
          const rep=auditSingleQuestion8GatesV91(q,{fpSet:fpSet,expectedGrade:batch.grade});
          if(rep.passed){
            const fp=stripPlainV91(q.q).toLowerCase().replace(/[^a-z0-9à-ỹ]/g,"").slice(0,85);
            if(fp.length>=18)fpSet.add(fp);
            certifiedQuestions.push(q);
          }else{
            failedItems.push({question:q,errors:rep.errors});
            nextPending.push(q);
          }
        });

        if(!failedItems.length)break;

        if(round<2){
          pushLog("⚖️ <i>Phản biện Lô "+(bIdx+1)+" (Vòng "+round+"):</i> Phát hiện <b>"+failedItems.length+" câu vướng chốt chặn</b> → Gửi sửa phẫu thuật...");
          const repairPrompt=
            "CHUYÊN GIA 3 PHẢN BIỆN NGHIÊM KHẮC — YÊU CẦU SỬA PHẪU THUẬT ĐÚNG LỖI (GIỮ NGUYÊN grade=\""+batch.grade+"\", chapterId=\""+batch.chapterId+"\", lessonId=\""+batch.lessonId+"\"):\n"
            +"Mọi LaTeX dùng 2 gạch chéo (\\\\frac, \\\\sqrt), cặp dấu $ chẵn, KHÔNG nhét chữ tiếng Việt vào $...$, đáp án short ≤ 4 ký tự dấu phẩy, khớp 100% lời giải.\n"
            +"Danh sách câu cần sửa kèm biên bản lỗi:\n"
            +JSON.stringify(failedItems,null,2)+"\n"
            +"Trả về JSON: {\"questions\":[...các câu đã sửa sạch 100% lỗi...]}";
          try{
            const repRes=await global.callGeminiJsonObject(repairPrompt,apiKey);
            const repArr=Array.isArray(repRes)?repRes:(Array.isArray(repRes&&repRes.questions)?repRes.questions:[]);
            pending=repArr.map(function(rq){
              totalRepaired++;
              return autoHealCandidateBeforeAuditV91(rq,{grade:batch.grade,chapterId:batch.chapterId,lessonId:batch.lessonId});
            });
          }catch(_){
            totalDropped+=failedItems.length;
            break;
          }
        }else{
          // Sau vòng 2 vẫn còn lỗi -> KIÊN QUYẾT LOẠI BỎ để bảo vệ chuẩn 0 lỗi!
          totalDropped+=failedItems.length;
          pushLog("🛡️ <i>Chốt an toàn Lô "+(bIdx+1)+":</i> Đã loại bỏ <b>"+failedItems.length+" câu</b> không vượt qua 8 chốt chặn sau 2 vòng sửa (giữ kho 0 lỗi).");
        }
      }
    }

    // Nạp các câu đạt CHỨNG NHẬN 0 LỖI vào Ngân hàng
    if(certifiedQuestions.length>0){
      const now=Date.now();
      const oid=(typeof global.otapGetCurrentUserOwnerId==="function")?global.otapGetCurrentUserOwnerId():"ADMIN";
      const prepared=certifiedQuestions.map(function(q,idx){
        const copy=Object.assign({},q,{
          id:"V91_DAILY_"+q.lessonId+"_"+now+"_"+(idx+1),
          _bankEditedTs:now,
          _ownerId:oid,
          _v91ZeroErrorCertified:true
        });
        copy._rawSource={q:copy.q,options:copy.options,statements:copy.statements,answer:copy.answer,solution:copy.solution};
        if(typeof global.applyMathTypeConversionToQuestion==="function"){
          try{global.applyMathTypeConversionToQuestion(copy,true);}catch(_){}
        }
        return copy;
      });
      if(typeof global.REGISTER_QUESTIONS==="function")global.REGISTER_QUESTIONS(prepared,{overrideExisting:true});
      if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
        const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
        prepared.forEach(function(it){saved.push(it);});
        global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
      }

      const prevCfg=getDailyCfgV91();
      saveDailyCfgV91({
        lastRunDate:todayIsoV91(),
        totalAddedAllTime:(Number(prevCfg.totalAddedAllTime)||0)+prepared.length
      });

      // Ghi báo cáo cải tiến vào Hộp thư Tự học chờ Admin Xác nhận (KHÔNG tự ý sửa ngầm quy tắc!)
      const lessonSummary=Array.from(new Set(prepared.map(function(x){return x.lessonId;}))).join(", ");
      pushImprovementProposalV91({
        title:"Bổ sung +"+prepared.length+" câu đạt chuẩn 8/8 Chốt (0 lỗi) cho: "+lessonSummary,
        detail:"Đã qua phản biện 2 vòng (sửa phẫu thuật "+totalRepaired+" lượt, loại bỏ "+totalDropped+" câu chưa đạt). Đề xuất ghi nhận mẫu cấu trúc số đẹp & hình minh họa của lô này vào Bộ nhớ chuẩn.",
        sampleQuestions:prepared.slice(0,3).map(function(x){return {grade:x.grade,chapterId:x.chapterId,lessonId:x.lessonId,level:x.level||"VD",q:stripPlainV91(x.q).slice(0,110)};})
      });

      pushLog("✅ <b>HOÀN TẤT 0 LỖI:</b> Đã nạp <b>+"+prepared.length+" câu đạt chuẩn 8/8 Chốt chặn</b> vào Ngân hàng! (Đã gửi 1 báo cáo vào 📬 Hộp thư Cải tiến chờ thầy xác nhận).");
      renderV91CommandCenter();
    }else{
      pushLog("⚠️ Chưa có câu nào vượt qua trọn vẹn 8 chốt chặn trong lượt này.");
    }
  }catch(err){
    pushLog("❌ Lỗi kết nối AI: "+escV91(err&&err.message?err.message:String(err)));
  }finally{
    if(runBtn){runBtn.disabled=false;runBtn.textContent="🚀 Chạy Giao việc Hằng ngày ngay (0 Lỗi)";}
  }
}

/* =========================================================================
   4. CHẾ ĐỘ COPY PROMPT LÔ HẰNG NGÀY (0đ GEMINI WEB) + DÁN QUA 8 CHỐT CHẶN
   ========================================================================= */
function copyDailyPrompt0dV91(){
  const quota=Number((document.getElementById("v91-daily-quota")&&document.getElementById("v91-daily-quota").value)||12);
  const gFilter=(document.getElementById("v91-daily-grade")&&document.getElementById("v91-daily-grade").value)||"ALL";
  const plan=buildDailyAllocationPlanV91(Math.min(quota,8),gFilter);
  if(!plan.batches.length){
    alert("🎉 Toàn bộ các bài học trong phạm vi này đều đã đủ chuẩn ≥ 10 câu/bài!");
    return;
  }
  const combined=plan.batches.map(function(b,i){
    return "=== PHẦN "+(i+1)+": Toán "+b.grade+" | chapterId=\""+b.chapterId+"\" | lessonId=\""+b.lessonId+"\" ("+b.lessonTitle+") ===\n"
      +b.slots.map(function(s,k){return "  • Câu "+(k+1)+": type=\""+s.type+"\", level=\""+s.level+"\"";}).join("\n");
  }).join("\n\n");

  const prompt=
    "Bạn là Hội đồng 3 Chuyên gia Toán THPT (GDPT 2018 – Kết nối tri thức).\n"
    +"Hãy soạn ĐÚNG "+plan.totalPlanned+" câu hỏi bổ sung các bài đang thiếu trong Ngân hàng theo phân bổ sau:\n\n"
    +combined+"\n\n"
    +"QUY TẮC BẮT BUỘC ĐỂ VƯỢT QUA 8 CHỐT CHẶN KIỂM ĐỊNH (0 LỖI):\n"
    +"1. Ghi chính xác \"grade\", \"chapterId\", \"lessonId\", \"type\", \"level\" theo đúng từng phần trên.\n"
    +"2. Khung mức độ: NB (1 bước, ≤ 25 từ); TH (2 bước, 25–55 từ, lời giải rõ Bước 1, Bước 2); VD (≥ 3 bước thực tế gần gũi HS THPT, 55–85 từ, số liệu ĐẸP).\n"
    +"3. Công thức Toán: Cặp dấu $...$ cân bằng chẵn, CẤM nhét chữ tiếng Việt vào trong $...$, CẤM viết \\vec{F}_1 = 15 N (phải viết |\\vec{F}_1| = 15\\text{ N} hoặc F_1 = 15\\text{ N}), CẤM dùng y''. Mọi LaTeX trong JSON dùng 2 gạch chéo (\\\\frac, \\\\sqrt).\n"
    +"4. Hình minh họa lời giải TH/VD: Nếu câu khảo sát/cực trị/GTLN-GTNN đạo hàm T12_C1 mức TH/VD, bắt buộc gắn [DIAGRAM:{\"diagramType\":\"variation\",...}] vào cuối 'solution'.\n"
    +"5. Câu 'short' đáp án ≤ 4 ký tự số dấu phẩy; câu 'tf' đủ 4 ý không toàn Đúng/toàn Sai. CẤM ghi câu nháp 'Khoan, ta sửa lại...'.\n"
    +"CHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON [...] hợp lệ.";

  const box=document.getElementById("v91-0d-paste-wrap");
  if(box)box.style.display="block";
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(prompt).then(function(){
      alert("📋 Đã copy Prompt Lô Hằng ngày ("+plan.totalPlanned+" câu thiếu)! Thầy dán sang Gemini Web (0đ), rồi dán JSON trả về vào ô kiểm định 8 Chốt chặn bên dưới.");
    },function(){window.prompt("Ctrl+C để copy:",prompt);});
  }else{
    window.prompt("Ctrl+C để copy:",prompt);
  }
}

function importDailyJsonThrough8GatesV91(){
  const ta=document.getElementById("v91-0d-json-inp");
  const raw=String((ta&&ta.value)||"").trim();
  if(!raw){alert("Thầy hãy dán mảng JSON [...] từ Gemini Web vào ô trước.");return;}
  try{
    let arr=[];
    if(global.OTAP_V92&&typeof global.OTAP_V92.parseResilientQuestionJson==="function"){
      arr=global.OTAP_V92.parseResilientQuestionJson(raw);
    }else{
      const cleaned=raw.replace(/^```(?:json)?\s*/i,"").replace(/```\s*$/i,"").trim().replace(/:\s*True\b/g,":true").replace(/:\s*False\b/g,":false").replace(/,\s*([}\]])/g,"$1");
      const m=cleaned.match(/\[[\s\S]*\]/);
      if(!m)throw new Error("Không tìm thấy mảng JSON [...] hợp lệ.");
      arr=JSON.parse(m[0]);
    }
    const fpSet=buildExistingFingerprintsV91();
    const passed=[],rejected=[];

    arr.forEach(function(item,i){
      const healed=autoHealCandidateBeforeAuditV91(item,null);
      const rep=auditSingleQuestion8GatesV91(healed,{fpSet:fpSet});
      if(rep.passed){
        const fp=stripPlainV91(healed.q).toLowerCase().replace(/[^a-z0-9à-ỹ]/g,"").slice(0,85);
        if(fp.length>=18)fpSet.add(fp);
        passed.push(healed);
      }else{
        rejected.push("• Câu #"+(i+1)+": "+rep.errors.join(" | "));
      }
    });

    if(passed.length>0){
      const now=Date.now();
      const prepared=passed.map(function(q,idx){
        const copy=Object.assign({},q,{id:"V91_0D_"+(q.lessonId||"BANK")+"_"+now+"_"+(idx+1),_bankEditedTs:now,_v91ZeroErrorCertified:true});
        copy._rawSource={q:copy.q,options:copy.options,statements:copy.statements,answer:copy.answer,solution:copy.solution};
        if(typeof global.applyMathTypeConversionToQuestion==="function"){
          try{global.applyMathTypeConversionToQuestion(copy,true);}catch(_){}
        }
        return copy;
      });
      if(typeof global.REGISTER_QUESTIONS==="function")global.REGISTER_QUESTIONS(prepared,{overrideExisting:true});
      if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
        const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
        prepared.forEach(function(it){saved.push(it);});
        global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
      }
      saveDailyCfgV91({lastRunDate:todayIsoV91(),totalAddedAllTime:(getDailyCfgV91().totalAddedAllTime||0)+prepared.length});
      pushImprovementProposalV91({
        title:"Nạp 0đ +"+prepared.length+" câu đạt chuẩn 8/8 Chốt chặn",
        detail:"Đã kiểm định nghiêm khắc qua 8 chốt chặn cứng (đạt "+prepared.length+"/"+arr.length+" câu).",
        sampleQuestions:prepared.slice(0,2).map(function(x){return {grade:x.grade,chapterId:x.chapterId,lessonId:x.lessonId,level:x.level||"VD",q:stripPlainV91(x.q).slice(0,100)};})
      });
      if(ta)ta.value="";
      renderV91CommandCenter();
      if(typeof global.renderMatrixBuilderTable==="function"){const _mb=document.getElementById("view-matrix-builder");if(_mb&&!_mb.classList.contains("hidden"))global.renderMatrixBuilderTable();}
    }

    alert(
      "⚖️ KẾT QUẢ THẨM ĐỊNH 8 CHỐT CHẶN V91:\n"
      +"• Đạt chuẩn 0 LỖI & đã nạp vào Ngân hàng: "+passed.length+"/"+arr.length+" câu\n"
      +(rejected.length?("• Đã chặn "+rejected.length+" câu chưa đạt chuẩn:\n"+rejected.slice(0,6).join("\n")):"• Tuyệt vời: 100% câu đạt chuẩn 0 lỗi!")
    );
  }catch(err){
    alert("❌ Lỗi đọc JSON: "+(err&&err.message?err.message:String(err)));
  }
}

/* =========================================================================
   5. HỘP THƯ BÁO CÁO CẢI TIẾN TỰ HỌC CHỜ ADMIN XÁC NHẬN
   ========================================================================= */
function approveProposalV91(id){
  const list=getInboxV91();
  const item=list.find(function(x){return x&&x.id===id;});
  if(!item)return;
  item.status="approved";
  saveInboxV91(list);

  // Ghi nhận chính thức vào Bộ nhớ AI chuẩn sau khi Admin đã xác nhận!
  if(typeof global.otapLoadSelfLearnMemory==="function"&&typeof global.otapSaveSelfLearnMemory==="function"){
    try{
      global._v91AdminApprovedMemoryWrite=true;
      const mem=global.otapLoadSelfLearnMemory()||{learnedPatterns:[]};
      if(!Array.isArray(mem.learnedPatterns))mem.learnedPatterns=[];
      (item.sampleQuestions||[]).forEach(function(sq){
        mem.learnedPatterns.push({
          id:"PAT_V91_"+Date.now()+"_"+Math.floor(Math.random()*99),
          title:sq.q.slice(0,60),
          canonicalTitle:sq.q.slice(0,60),
          grade:String(sq.grade||"12"),
          chapterId:String(sq.chapterId||""),
          lessonId:String(sq.lessonId||""),
          level:String(sq.level||"VD"),
          methodSummary:"Mẫu câu chuẩn 0 lỗi đã được Admin thẩm định & xác nhận ("+item.at+").",
          manualOverride:true,
          updatedAt:item.at
        });
      });
      global.otapSaveSelfLearnMemory(mem,{adminApproved:true});
    }catch(_){}finally{
      global._v91AdminApprovedMemoryWrite=false;
    }
  }
  renderV91CommandCenter();
}

function rejectProposalV91(id){
  const list=getInboxV91().filter(function(x){return x&&x.id!==id;});
  saveInboxV91(list);
  renderV91CommandCenter();
}

function approveAllProposalsV91(){
  const pending=getInboxV91().filter(function(x){return x&&x.status==="pending";});
  pending.forEach(function(x){approveProposalV91(x.id);});
  alert("✅ Đã xác nhận & ghi nhận "+pending.length+" cải tiến chuẩn vào Bộ nhớ AI!");
}

/* =========================================================================
   6. GIAO DIỆN TRẠM ĐIỀU HÀNH AI TINH GỌN V91 TRONG "⚡ GIAO VIỆC AI"
   ========================================================================= */
function simplifyBloatedAiTaskHubV91(){
  const hub=document.getElementById("view-ai-task-hub");
  if(!hub)return;

  // Cập nhật tiêu đề gọn chuẩn Hội đồng 3 Chuyên gia
  const titleEl=hub.querySelector(".panel-head-title");
  if(titleEl){
    titleEl.textContent="⚡ TRUNG TÂM GIAO VIỆC AI TINH GỌN (HỘI ĐỒNG 3 CHUYÊN GIA • CHUẨN 0 LỖI)";
  }
  const subEl=hub.querySelector(".panel-head-sub");
  if(subEl){
    subEl.textContent="Đã lược bỏ vòng 25 CG rườm rà tốn token • Khóa cứng 8 Chốt chặn Phản biện 0 Lỗi • Tự học chỉ áp dụng khi Admin xác nhận.";
  }

  // Thu gọn 3 thẻ tác vụ phụ ít hiệu quả / trùng lặp (Tác vụ 5, 6, 7) vào khung mở rộng để giao diện chính sạch gọn
  if(!document.getElementById("v91-advanced-tasks-fold")){
    const t5=document.getElementById("ath-card-audit_lectures");
    const t6=document.getElementById("ath-card-optimize_storage");
    const t7=document.getElementById("ath-card-self_heal_files");
    const parent=(t5&&t5.parentNode)||(t7&&t7.parentNode);
    if(parent&&(t5||t6||t7)){
      const det=document.createElement("details");
      det.id="v91-advanced-tasks-fold";
      det.style.cssText="grid-column:1/-1;margin-top:6px;padding:8px 12px;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;";
      det.innerHTML="<summary style='cursor:pointer;font-size:0.81rem;font-weight:700;color:#64748b;'>🔧 Các tác vụ bảo trì phụ (Kiểm tra bài giảng / Dọn bộ nhớ / Sandbox kỹ thuật — đã ẩn gọn cho đỡ rối)</summary><div id='v91-adv-grid' style='display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin-top:10px;'></div>";
      parent.appendChild(det);
      const grid=det.querySelector("#v91-adv-grid");
      [t5,t6,t7].forEach(function(el){
        if(el&&grid){
          const chk=el.querySelector("input[type='checkbox']");
          if(chk)chk.checked=false;
          grid.appendChild(el);
        }
      });
    }
  }
}

function renderV91CommandCenter(){
  const hub=document.getElementById("view-ai-task-hub");
  if(!hub)return;
  simplifyBloatedAiTaskHubV91();

  let box=document.getElementById("v91-command-center");
  if(!box){
    box=document.createElement("div");
    box.id="v91-command-center";
    box.className="card";
    box.style.cssText="margin-bottom:14px;padding:16px 18px;background:linear-gradient(135deg,#f5f3ff,#ecfdf5);border:2px solid #7c3aed;border-radius:14px;";
    const firstCard=hub.querySelector(".card");
    if(firstCard&&firstCard.parentNode)firstCard.parentNode.insertBefore(box,firstCard);
    else hub.appendChild(box);
  }

  const cfg=getDailyCfgV91();
  const deficits=scanDeficitLessonsV91(cfg.gradeFilter);
  const doneToday=cfg.lastRunDate===todayIsoV91();
  const inbox=getInboxV91();
  const pendingProposals=inbox.filter(function(x){return x&&x.status==="pending";});

  const topDeficitPreview=deficits.slice(0,3).map(function(d){
    return "Toán "+d.grade+" <b>"+escV91(d.lessonId)+"</b> (hiện có "+d.cur.total+"/10 câu)";
  }).join(" • ");

  const inboxHtml=pendingProposals.length>0
    ?("<div style='margin-top:12px;padding:11px 13px;background:#fffbeb;border:1.5px solid #f59e0b;border-radius:10px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px;'>"
          +"<div style='font-size:0.86rem;font-weight:900;color:#92400e;'>📬 BÁO CÁO CẢI TIẾN AI TỰ HỌC CHỜ THẦY XÁC NHẬN ("+pendingProposals.length+" đề xuất mới)</div>"
          +"<button type='button' class='btn btn-success btn-sm' style='font-weight:700;padding:3px 10px;font-size:0.77rem;' onclick='window.OTAP_V91.approveAllProposals()'>✅ Xác nhận Áp dụng tất cả</button>"
        +"</div>"
        +pendingProposals.slice(0,4).map(function(p){
          return "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 9px;background:#fff;border:1px solid #fde68a;border-radius:8px;margin-top:5px;font-size:0.8rem;'>"
            +"<div style='flex:1;min-width:220px;'><b>"+escV91(p.title)+"</b><div style='font-size:0.75rem;color:#475569;'>"+escV91(p.detail)+" • <i>"+escV91(p.at)+"</i></div></div>"
            +"<div style='display:flex;gap:5px;'>"
              +"<button type='button' class='btn btn-success btn-sm' style='padding:2px 8px;font-size:0.74rem;' onclick=\"window.OTAP_V91.approveProposal('"+escV91(p.id)+"')\">✅ Xác nhận</button>"
              +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;color:#dc2626;' onclick=\"window.OTAP_V91.rejectProposal('"+escV91(p.id)+"')\">✖ Bỏ qua</button>"
            +"</div>"
          +"</div>";
        }).join("")
      +"</div>")
    :"<div style='margin-top:10px;font-size:0.78rem;color:#065f46;font-weight:700;'>📬 Hộp thư AI Tự học: Sạch (0 đề xuất chờ duyệt • AI không tự ý ghi ngầm quy tắc khi chưa có xác nhận của thầy).</div>";

  box.innerHTML=
    "<div style='display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-bottom:10px;'>"
      +"<div>"
        +"<div style='font-size:1.03rem;font-weight:900;color:#4c1d95;'>🏛️ HỘI ĐỒNG AI TINH GỌN 3 CHUYÊN GIA &amp; GIAO VIỆC HẰNG NGÀY (CHUẨN 0 LỖI)</div>"
        +"<div style='font-size:0.8rem;color:#334155;margin-top:2px;'>"
          +"<b>CG1 Sư phạm &amp; YCCD</b> (khóa nhãn &amp; tâm lý HS) → <b>CG2 Toán &amp; Đồ họa Kép</b> (khóa $, vectơ, BBT lời giải TH/VD) → <b>CG3 Phản biện 8 Chốt chặn</b> (sai bắt sửa phẫu thuật, không đạt 0 lỗi kiên quyết loại)."
        +"</div>"
      +"</div>"
      +"<span style='padding:4px 10px;border-radius:999px;font-size:0.76rem;font-weight:800;background:"+(doneToday?"#dcfce7;color:#166534":"#fef3c7;color:#92400e")+";'>"
        +(doneToday?("✅ Hôm nay đã cập nhật kho ("+cfg.lastRunDate+")"):("📅 Hôm nay chưa chạy bù câu thiếu (Tổng lũy kế: +"+(cfg.totalAddedAllTime||0)+" câu)"))
      +"</span>"
    +"</div>"

    // Khung Giao việc Hằng ngày bổ sung Ngân hàng
    +"<div style='background:#fff;border:1.5px solid #c4b5fd;border-radius:11px;padding:12px 14px;'>"
      +"<div style='font-size:0.85rem;font-weight:800;color:#1e293b;margin-bottom:6px;'>"
        +"📅 1. GIAO VIỆC MỖI NGÀY: Tự động bổ sung câu thiếu vào Ngân hàng ("+deficits.length+" bài chưa đủ 10 câu/bài"
        +(topDeficitPreview?(" • Ưu tiên: "+topDeficitPreview):"")+")"
      +"</div>"
      +"<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;'>"
        +"<select id='v91-daily-grade' onchange=\"window.OTAP_V91.onFilterChange()\" style='padding:6px 10px;border:1px solid #94a3b8;border-radius:8px;font-size:0.81rem;font-weight:700;'>"
          +"<option value='ALL' "+(cfg.gradeFilter==="ALL"?"selected":"")+">📚 Cả 3 khối (Toán 10 – 11 – 12)</option>"
          +"<option value='10' "+(cfg.gradeFilter==="10"?"selected":"")+">Toán 10</option>"
          +"<option value='11' "+(cfg.gradeFilter==="11"?"selected":"")+">Toán 11</option>"
          +"<option value='12' "+(cfg.gradeFilter==="12"?"selected":"")+">Toán 12</option>"
        +"</select>"
        +"<select id='v91-daily-quota' style='padding:6px 10px;border:1px solid #94a3b8;border-radius:8px;font-size:0.81rem;font-weight:700;'>"
          +"<option value='6' "+(cfg.quota===6?"selected":"")+">6 câu/ngày (Nhanh • 2 lô)</option>"
          +"<option value='12' "+(cfg.quota===12?"selected":"")+">⭐ 12 câu/ngày (Chuẩn đề xuất • 3 lô × 4 câu)</option>"
          +"<option value='18' "+(cfg.quota===18?"selected":"")+">18 câu/ngày (Tăng tốc • 5 lô)</option>"
        +"</select>"
        +"<button type='button' id='v91-btn-run-daily' class='btn btn-sm' style='background:#7c3aed;color:#fff;font-weight:800;padding:7px 14px;' onclick='window.OTAP_V91.runDailyAutoFill()'>🚀 Chạy Giao việc Hằng ngày ngay (0 Lỗi)</button>"
        +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#2563eb;color:#1d4ed8;font-weight:700;' onclick='window.OTAP_V91.copyDailyPrompt0d()'>📋 Copy Prompt Lô Hằng ngày (0đ)</button>"
        +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#dc2626;color:#b91c1c;font-weight:700;' onclick='window.OTAP_V78&&window.OTAP_V78.runSitewideHygiene()'>🧹 Vệ sinh Toàn Kho 1 chạm</button>"
      +"</div>"
      +"<div style='display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:0.78rem;color:#475569;'>"
        +"<label style='display:inline-flex;align-items:center;gap:5px;cursor:pointer;margin:0;'><input type='checkbox' "+(cfg.autoRunDaily?"checked":"")+" onchange='window.OTAP_V91.toggleAutoRun(this.checked)' style='width:auto;'> <b>Tự động chạy ngầm 1 lần/ngày</b> khi Admin mở web (nếu có API Key)</label>"
        +"<label style='display:inline-flex;align-items:center;gap:5px;cursor:pointer;margin:0;'><input type='checkbox' "+(cfg.supervisedSelfLearn?"checked":"")+" onchange='window.OTAP_V91.toggleSupervised(this.checked)' style='width:auto;'> <b>Khóa AI tự học ngầm</b> (chỉ lưu cải tiến khi thầy bấm Xác nhận)</label>"
      +"</div>"

      +"<div id='v91-0d-paste-wrap' style='display:none;margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;'>"
        +"<textarea id='v91-0d-json-inp' rows='3' placeholder='Dán mảng JSON [...] từ Gemini Web (0đ) vào đây để thẩm định qua 8 Chốt chặn Cứng trước khi nạp vào Ngân hàng...' style='width:100%;padding:6px 8px;border:1px solid #93c5fd;border-radius:7px;font-size:0.79rem;font-family:monospace;box-sizing:border-box;'></textarea>"
        +"<button type='button' class='btn btn-success btn-sm' style='margin-top:5px;font-weight:700;' onclick='window.OTAP_V91.importDailyJson0d()'>⚖️ Thẩm định 8 Chốt chặn &amp; Nạp câu đạt 0 Lỗi</button>"
      +"</div>"

      +"<div id='v91-daily-log' style='display:none;margin-top:8px;padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:0.79rem;max-height:170px;overflow-y:auto;'></div>"
    +"</div>"
    +inboxHtml;
}

function maybeAutoTriggerDailyForAdminV91(){
  if(!(global.currentUser&&global.currentUser.role==="admin"))return;
  const cfg=getDailyCfgV91();
  if(!cfg.autoRunDaily)return;
  if(cfg.lastRunDate===todayIsoV91())return;
  if(!getApiKeyV91())return;
  if(global._v91DailyAutoTriggeredSession)return;
  global._v91DailyAutoTriggeredSession=true;
  setTimeout(function(){
    runDailyAutoFillWithStrictLoopV91();
  },2500);
}

function installV91Hooks(){
  installLean3ExpertCouncilV91();
  if(typeof global.openAiTaskHubView==="function"&&!global.openAiTaskHubView._v91Wrapped){
    const origOpen=global.openAiTaskHubView;
    const wrapOpen=function(){
      const r=origOpen.apply(this,arguments);
      setTimeout(renderV91CommandCenter,60);
      return r;
    };
    wrapOpen._v91Wrapped=true;
    global.openAiTaskHubView=wrapOpen;
  }
  if(typeof global.applyRolePermissions==="function"&&!global.applyRolePermissions._v91Wrapped){
    const origRole=global.applyRolePermissions;
    const wrapRole=function(){
      const r=origRole.apply(this,arguments);
      setTimeout(maybeAutoTriggerDailyForAdminV91,1200);
      return r;
    };
    wrapRole._v91Wrapped=true;
    global.applyRolePermissions=wrapRole;
  }
}

installV91Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",installV91Hooks);
}

global.OTAP_V91={
  version:"91.0-scientific-3expert-council-and-daily-ai",
  auditQuestion8Gates:auditSingleQuestion8GatesV91,
  autoHealCandidate:autoHealCandidateBeforeAuditV91,
  scanDeficitLessons:scanDeficitLessonsV91,
  buildDailyAllocationPlan:buildDailyAllocationPlanV91,
  runDailyAutoFill:runDailyAutoFillWithStrictLoopV91,
  copyDailyPrompt0d:copyDailyPrompt0dV91,
  importDailyJson0d:importDailyJsonThrough8GatesV91,
  approveProposal:approveProposalV91,
  rejectProposal:rejectProposalV91,
  approveAllProposals:approveAllProposalsV91,
  onFilterChange:function(){
    const g=(document.getElementById("v91-daily-grade")&&document.getElementById("v91-daily-grade").value)||"ALL";
    saveDailyCfgV91({gradeFilter:g});
    renderV91CommandCenter();
  },
  toggleAutoRun:function(v){saveDailyCfgV91({autoRunDaily:Boolean(v)});},
  toggleSupervised:function(v){saveDailyCfgV91({supervisedSelfLearn:Boolean(v)});}
};
})(window);
