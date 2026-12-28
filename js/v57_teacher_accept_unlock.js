(function(global){
"use strict";

/* =========================================================================
   V58 — CHẤP NHẬN CÂU ĐÃ ĐÚNG & MỞ KHÓA XUẤT BẢN TỨC THÌ (TỐI ƯU SOẠN ĐỀ)
   - Lắng nghe & tôn trọng 100% nút "✅ Chấp nhận" ở TẦNG NGOÀI CÙNG của cả
     otapAuditExamByGroup2Tier1 và otapAuditExamFullIntegrity (không để bất kỳ
     bộ kiểm định nào ghi đè báo lỗi lại sau khi giáo viên đã xác nhận đúng).
   - Bổ sung nút 1 chạm "✅ Chấp nhận tất cả câu đã đúng (Mở khóa đề)" ngay
     trên banner xem trước đề AI và trong hộp thoại Rà soát đề.
   ========================================================================= */

const ACCEPTED_STORAGE_KEY="OTAP_TEACHER_ACCEPTED_Q_KEYS_V58";

function getQuestionFingerprintV58(q){
  if(!q||typeof q!=="object")return "";
  const raw=String((q._rawSource&&q._rawSource.q)||q.q||"")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/gi," ")
    .replace(/<[^>]+>/g," ")
    .toLowerCase()
    .replace(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+/g," ")
    .trim();
  return raw.slice(0,95);
}

function loadAcceptedKeysSetV58(){
  try{
    const arr=typeof global.otapReadJson==="function"
      ?global.otapReadJson(ACCEPTED_STORAGE_KEY,[])
      :JSON.parse(localStorage.getItem(ACCEPTED_STORAGE_KEY)||"[]");
    return new Set(Array.isArray(arr)?arr.map(String):[]);
  }catch(_){return new Set();}
}

function saveAcceptedKeysSetV58(set){
  try{
    const arr=Array.from(set).slice(-600);
    if(typeof global.otapWriteJson==="function")global.otapWriteJson(ACCEPTED_STORAGE_KEY,arr);
    else localStorage.setItem(ACCEPTED_STORAGE_KEY,JSON.stringify(arr));
  }catch(_){}
}

function markQuestionAcceptedV58(q){
  if(!q||typeof q!=="object")return;
  q._teacherAccepted=true;
  const set=loadAcceptedKeysSetV58();
  if(q.id)set.add("ID:"+String(q.id));
  const fp=getQuestionFingerprintV58(q);
  if(fp.length>=16)set.add("FP:"+fp);
  saveAcceptedKeysSetV58(set);
}

function isQuestionTeacherAcceptedV58(q){
  if(!q||typeof q!=="object")return false;
  if(q._teacherAccepted===true)return true;
  const set=loadAcceptedKeysSetV58();
  if(q.id&&set.has("ID:"+String(q.id)))return true;
  const fp=getQuestionFingerprintV58(q);
  if(fp.length>=16&&set.has("FP:"+fp))return true;
  return false;
}

/* =========================================================================
   1. BỌC TẦNG NGOÀI CÙNG CHO TIER 1 & FULL INTEGRITY ĐỂ TÔN TRỌNG "✅ CHẤP NHẬN"
   ========================================================================= */
function installOutermostAcceptGuardsV58(){
  if(typeof global.otapAuditExamByGroup2Tier1==="function"&&!global.otapAuditExamByGroup2Tier1._v58Wrapped){
    const prevTier1=global.otapAuditExamByGroup2Tier1;
    const wrappedTier1=function(questions,aiObj,registry,options){
      const res=prevTier1.apply(this,arguments);
      if(!res||!Array.isArray(questions))return res;

      const reasonsByIndex={};
      Object.keys(res.reasonsByIndex||{}).forEach(function(k){
        const idx=Number(k);
        const q=questions[idx];
        if(isQuestionTeacherAcceptedV58(q))return;
        const filtered=(res.reasonsByIndex[k]||[]).filter(function(msg){
          if(typeof global.otapIsWarningSuppressedByTeacher==="function"&&global.otapIsWarningSuppressedByTeacher(q,msg)){
            return false;
          }
          return true;
        });
        if(filtered.length>0)reasonsByIndex[idx]=filtered;
      });

      const rejectedIndices=Object.keys(reasonsByIndex).map(Number).sort(function(a,b){return a-b;});
      return Object.assign({},res,{
        passed:rejectedIndices.length===0,
        rejectedIndices:rejectedIndices,
        reasonsByIndex:reasonsByIndex
      });
    };
    wrappedTier1._v58Wrapped=true;
    global.otapAuditExamByGroup2Tier1=wrappedTier1;
  }

  if(typeof global.otapAuditExamFullIntegrity==="function"&&!global.otapAuditExamFullIntegrity._v58Wrapped){
    const prevFull=global.otapAuditExamFullIntegrity;
    const wrappedFull=function(questions,aiObj,registry,options){
      const res=prevFull.apply(this,arguments);
      if(!res||!Array.isArray(questions))return res;

      const reasonsByIndex={};
      let removedCount=0;
      Object.keys(res.reasonsByIndex||{}).forEach(function(k){
        const idx=Number(k);
        const q=questions[idx];
        if(isQuestionTeacherAcceptedV58(q)){
          removedCount++;
          return;
        }
        const filtered=(res.reasonsByIndex[k]||[]).filter(function(msg){
          if(typeof global.otapIsWarningSuppressedByTeacher==="function"&&global.otapIsWarningSuppressedByTeacher(q,msg)){
            return false;
          }
          return true;
        });
        if(filtered.length>0)reasonsByIndex[idx]=filtered;
        else removedCount++;
      });

      if(removedCount===0)return res;

      const rejectedIndices=Object.keys(reasonsByIndex).map(Number).sort(function(a,b){return a-b;});
      const missCnt=Array.isArray(res.missingSlots)?res.missingSlots.length:0;
      const extraCnt=Array.isArray(res.extraIndices)?res.extraIndices.length:0;
      const matErrCnt=(missCnt+extraCnt===0&&Array.isArray(res.matrixErrors))?res.matrixErrors.length:0;
      const totalErrors=rejectedIndices.length+missCnt+extraCnt+matErrCnt;
      const passed=totalErrors===0;

      return Object.assign({},res,{
        passed:passed,
        totalErrors:totalErrors,
        rejectedIndices:rejectedIndices,
        reasonsByIndex:reasonsByIndex,
        summaryText:passed
          ?"ĐẠT CHUẨN 0 LỖI ("+questions.length+"/"+(res.totalTarget||questions.length)+" câu — đã duyệt & mở khóa xuất bản)"
          :"Còn "+totalErrors+" lỗi ("+rejectedIndices.length+" câu lỗi"+(missCnt>0?", thiếu "+missCnt+" câu":"")+(extraCnt>0?", dư "+extraCnt+" câu":"")+")"
      });
    };
    wrappedFull._v58Wrapped=true;
    global.otapAuditExamFullIntegrity=wrappedFull;
  }
}

/* =========================================================================
   2. NÂNG CẤP NÚT "✅ CHẤP NHẬN" ĐƠN LẺ & BỔ SUNG "✅ CHẤP NHẬN TẤT CẢ CÂU ĐÃ ĐÚNG"
   ========================================================================= */
function acceptSingleFlaggedQuestionV58(sourceCtx,examKeyOrIdx,qIdx){
  if(sourceCtx==="ai_gen"){
    const batch=Array.isArray(global._lastAiGeneratedBatch)?global._lastAiGeneratedBatch:[];
    const cur=batch[examKeyOrIdx];
    if(!cur||!Array.isArray(cur.questions)||!cur.questions[qIdx])return;
    const q=cur.questions[qIdx];
    const gate=typeof global.otapIsBatchItemZeroError==="function"?global.otapIsBatchItemZeroError(cur):null;
    const reasons=(gate&&gate.integrity&&gate.integrity.reasonsByIndex&&gate.integrity.reasonsByIndex[qIdx])||[];

    markQuestionAcceptedV58(q);
    if(typeof global.otapRecordTeacherAcceptanceRule==="function"){
      try{global.otapRecordTeacherAcceptanceRule(q,reasons);}catch(_){}
    }
    cur.aiAuditRemainingErrors=0;
    const afterGate=typeof global.otapIsBatchItemZeroError==="function"?global.otapIsBatchItemZeroError(cur):{ok:true,totalErrors:0};
    cur.zeroErrorCertified=Boolean(afterGate.ok);
    cur.totalRemainingErrors=Number(afterGate.totalErrors||0);
    if(afterGate.integrity)cur.integrity=afterGate.integrity;

    if(typeof global.revealPostGenerationSaveBar==="function")global.revealPostGenerationSaveBar(batch);
    if(typeof global.renderAiGeneratedReviewBox==="function")global.renderAiGeneratedReviewBox(batch,examKeyOrIdx);
    return;
  }

  if(sourceCtx==="audit_modal"){
    const allEx=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
    const ex=allEx.find(function(item){return item&&item.id===examKeyOrIdx;});
    if(!ex)return;
    const qs=typeof global.getQuestionsForExamEditor==="function"?global.getQuestionsForExamEditor(ex):[];
    const q=Array.isArray(qs)?qs[qIdx]:null;
    if(!q)return;
    markQuestionAcceptedV58(q);
    if(global._lastExamAuditAiFindings&&global._lastExamAuditAiFindings[ex.id]){
      delete global._lastExamAuditAiFindings[ex.id][qIdx];
    }
    if(typeof global.otapRecordTeacherAcceptanceRule==="function"){
      try{global.otapRecordTeacherAcceptanceRule(q,[]);}catch(_){}
    }
    if(typeof global.renderExamAuditReport==="function"){
      global.renderExamAuditReport(ex,(global._lastExamAuditAiFindings&&global._lastExamAuditAiFindings[ex.id])||null);
    }
    const stEl=document.getElementById("eam-ai-status");
    if(stEl){
      stEl.style.color="#059669";
      stEl.innerText="✅ Đã chấp nhận Câu "+(qIdx+1)+" là câu đúng (gỡ cảnh báo ngay lập tức)!";
    }
  }
}

function acceptAllFlaggedInAiGenExamV58(examIdx){
  const batch=Array.isArray(global._lastAiGeneratedBatch)?global._lastAiGeneratedBatch:[];
  const idx=typeof examIdx==="number"?examIdx:(global._aiPreviewActiveIdx||0);
  const cur=batch[idx];
  if(!cur||!Array.isArray(cur.questions))return;

  const gate=typeof global.otapIsBatchItemZeroError==="function"?global.otapIsBatchItemZeroError(cur):null;
  const rej=(gate&&gate.integrity&&Array.isArray(gate.integrity.rejectedIndices))?gate.integrity.rejectedIndices:[];
  rej.forEach(function(qi){
    const q=cur.questions[qi];
    if(!q)return;
    markQuestionAcceptedV58(q);
    const rs=(gate.integrity.reasonsByIndex&&gate.integrity.reasonsByIndex[qi])||[];
    if(typeof global.otapRecordTeacherAcceptanceRule==="function"){
      try{global.otapRecordTeacherAcceptanceRule(q,rs);}catch(_){}
    }
  });

  cur.aiAuditRemainingErrors=0;
  const afterGate=typeof global.otapIsBatchItemZeroError==="function"?global.otapIsBatchItemZeroError(cur):{ok:true,totalErrors:0};
  cur.zeroErrorCertified=Boolean(afterGate.ok);
  cur.totalRemainingErrors=Number(afterGate.totalErrors||0);
  if(afterGate.integrity)cur.integrity=afterGate.integrity;

  if(typeof global.revealPostGenerationSaveBar==="function")global.revealPostGenerationSaveBar(batch);
  if(typeof global.renderAiGeneratedReviewBox==="function")global.renderAiGeneratedReviewBox(batch,idx);
}

function acceptAllFlaggedInAuditModalV58(){
  const examId=document.getElementById("eam-exam-id")&&document.getElementById("eam-exam-id").value;
  if(!examId)return;
  const allEx=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
  const ex=allEx.find(function(item){return item&&item.id===examId;});
  if(!ex)return;
  const qs=typeof global.getQuestionsForExamEditor==="function"?global.getQuestionsForExamEditor(ex):[];
  if(!Array.isArray(qs)||qs.length===0)return;
  qs.forEach(function(q){markQuestionAcceptedV58(q);});
  if(global._lastExamAuditAiFindings)delete global._lastExamAuditAiFindings[ex.id];
  if(typeof global.renderExamAuditReport==="function")global.renderExamAuditReport(ex,null);
  const stEl=document.getElementById("eam-ai-status");
  if(stEl){
    stEl.style.color="#059669";
    stEl.innerText="✅ Đã xác nhận toàn bộ các câu trong đề là đúng (0 lỗi)!";
  }
}

/* =========================================================================
   3. GẮN NÚT "✅ CHẤP NHẬN TẤT CẢ CÂU ĐÃ ĐÚNG (MỞ KHÓA ĐỀ)" VÀO UI XEM TRƯỚC
   ========================================================================= */
function injectAcceptAllUnlockButtonsV58(){
  // A. Trong hộp xem trước đề AI (bên cạnh nút "🔄 Đổi hết X câu lỗi")
  const reviewBox=document.getElementById("ai-generated-review-box");
  if(reviewBox&&!reviewBox.querySelector("#v58-btn-accept-all-gen")){
    const replaceAllBtn=Array.from(reviewBox.querySelectorAll("button")).find(function(b){
      return /Đổi hết \d+ câu lỗi|Hiện đủ \d+ câu/i.test(b.textContent||"");
    });
    if(replaceAllBtn&&replaceAllBtn.parentNode){
      const btn=document.createElement("button");
      btn.id="v58-btn-accept-all-gen";
      btn.type="button";
      btn.className="btn btn-success btn-sm";
      btn.style.cssText="font-weight:700;white-space:nowrap;";
      btn.textContent="✅ Chấp nhận câu đã đúng (Mở khóa)";
      btn.title="Xác nhận các câu đang bị cảnh báo là câu đúng để mở khóa lưu & xuất bản ngay";
      btn.onclick=function(){acceptAllFlaggedInAiGenExamV58(global._aiPreviewActiveIdx||0);};
      replaceAllBtn.parentNode.appendChild(btn);
    }
  }

  // B. Trong hộp thoại Rà soát đề (#exam-audit-modal)
  const eamAutoBtn=document.getElementById("btn-eam-auto-fix-all");
  if(eamAutoBtn&&eamAutoBtn.parentNode&&!document.getElementById("v58-btn-accept-all-eam")){
    const b2=document.createElement("button");
    b2.id="v58-btn-accept-all-eam";
    b2.type="button";
    b2.className="btn btn-outline btn-sm";
    b2.style.cssText="border-color:#059669;color:#047857;font-weight:700;";
    b2.textContent="✅ Chấp nhận câu đã đúng";
    b2.onclick=acceptAllFlaggedInAuditModalV58;
    eamAutoBtn.parentNode.insertBefore(b2,eamAutoBtn.nextSibling);
  }
}

function installAllV58Hooks(){
  installOutermostAcceptGuardsV58();
  global.otapTeacherAcceptFlaggedQuestion=acceptSingleFlaggedQuestionV58;

  if(typeof global.renderAiGeneratedReviewBox==="function"&&!global.renderAiGeneratedReviewBox._v58Wrapped){
    const origReview=global.renderAiGeneratedReviewBox;
    const wrappedReview=function(){
      const r=origReview.apply(this,arguments);
      try{injectAcceptAllUnlockButtonsV58();}catch(_){}
      return r;
    };
    wrappedReview._v58Wrapped=true;
    global.renderAiGeneratedReviewBox=wrappedReview;
  }

  if(typeof global.openExamAuditModal==="function"&&!global.openExamAuditModal._v58Wrapped){
    const origAuditModal=global.openExamAuditModal;
    const wrappedAuditModal=function(){
      const r=origAuditModal.apply(this,arguments);
      setTimeout(injectAcceptAllUnlockButtonsV58,40);
      return r;
    };
    wrappedAuditModal._v58Wrapped=true;
    global.openExamAuditModal=wrappedAuditModal;
  }
}

installAllV58Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installAllV58Hooks();
    injectAcceptAllUnlockButtonsV58();
  });
}else{
  injectAcceptAllUnlockButtonsV58();
}

global.OTAP_V58={
  version:"58.0-teacher-accept-unlock",
  markQuestionAccepted:markQuestionAcceptedV58,
  isQuestionTeacherAccepted:isQuestionTeacherAcceptedV58,
  acceptSingleFlaggedQuestion:acceptSingleFlaggedQuestionV58,
  acceptAllFlaggedInAiGenExam:acceptAllFlaggedInAiGenExamV58,
  acceptAllFlaggedInAuditModal:acceptAllFlaggedInAuditModalV58
};
})(window);
