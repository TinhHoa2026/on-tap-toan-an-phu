(function(global){
"use strict";

/* =========================================================================
   V61 — KHÓA AN TOÀN CÁC CHỨC NĂNG ẢNH HƯỞNG HỆ THỐNG ĐỐI VỚI GIÁO VIÊN
   - Mục tiêu: Khi đăng nhập vai trò Giáo viên (GV1..GV10 / GV thường):
     • KHÓA CỨNG (ẩn nút + chặn hàm):
         - Xóa chuyên đề (deleteEntireChapterQuestions)
         - Xóa toàn bộ câu hỏi của bài (deleteLessonMaterialsByStaff)
         - Xóa câu hỏi dùng chung của Admin/Hệ thống trong Ngân hàng
         - Lọc xóa trùng hàng loạt (openBankDedupModal)
         - Xóa hết đề trong khối (deleteAllExamsInGradeByAdmin)
         - Xóa đề dùng chung của Admin (chỉ cho xóa đề riêng của chính GV)
         - Tối ưu / Dọn bộ nhớ hệ thống (openStorageManagerModal)
         - Xuất file .js nguồn GitHub / Nạp từ đề thủ công / Đẩy ghi đè GitHub
     • GIỮ NGUYÊN CÁC CHỨC NĂNG ĐÓNG GÓP & CẢI THIỆN WEB CHO GV:
         - Nạp câu hỏi mới từ file Word
         - Xem, Chỉnh sửa câu hỏi (✏️ Sửa, 🎨 Chỉ vẽ hình), Đổi nhãn, Rà soát nhãn,
           Quét & Chuyển câu lệch khối/chương
         - Tạo đề theo Ma trận từ Ngân hàng, Tạo đề AI, Mở phòng thi, Xuất Word, Xuất Excel
   - Vai trò Admin giữ nguyên 100% toàn quyền, không bị hạn chế bất kỳ nút nào.
   ========================================================================= */

function isTeacherOnlyV61(){
  return Boolean(global.currentUser&&global.currentUser.role==="teacher");
}

function getCurrentTeacherOwnerIdV61(){
  if(typeof global.otapGetCurrentUserOwnerId==="function"){
    try{return String(global.otapGetCurrentUserOwnerId()||"");}catch(_){}
  }
  const u=global.currentUser||{};
  return String(u.email||u.accountCode||u.name||"").trim().toLowerCase();
}

function isOwnedPrivateExamV61(examId){
  if(!examId)return false;
  const curOid=getCurrentTeacherOwnerIdV61();
  if(!curOid)return false;
  try{
    const list=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
    const ex=list.find(function(e){return e&&String(e.id)===String(examId);});
    if(!ex)return false;
    return ex.visibility==="private"&&String(ex.ownerId||"").toLowerCase()===curOid.toLowerCase();
  }catch(_){return false;}
}

function isOwnedPersonalBankQuestionV61(qId){
  if(!qId)return false;
  const curOid=getCurrentTeacherOwnerIdV61();
  if(!curOid)return false;
  try{
    const q=(global.ALL_QUESTIONS||[]).find(function(item){return item&&String(item.id)===String(qId);});
    if(!q)return false;
    if(q._sharedFromAdminBank)return false;
    return Boolean(q._ownerId&&String(q._ownerId).toLowerCase()===curOid.toLowerCase());
  }catch(_){return false;}
}

function blockTeacherActionV61(reason){
  alert("🔒 Chức năng này chỉ dành cho Admin nhằm bảo vệ dữ liệu chung của trang web.\n\n"+(reason||"Thầy/cô vẫn có thể nạp câu hỏi mới, chỉnh sửa/cải thiện câu hỏi, tạo đề và tổ chức phòng thi bình thường."));
}

/* =========================================================================
   1. CHẶN CÁC HÀM NGUY HIỂM / GHI ĐÈ HỆ THỐNG Ở TẦNG LOGIC
   ========================================================================= */
function lockAdminOnlyFunctionV61(fnName,reason){
  if(typeof global[fnName]!=="function"||global[fnName]._v61Locked)return;
  const orig=global[fnName];
  const wrapped=function(){
    if(isTeacherOnlyV61()){
      blockTeacherActionV61(reason);
      return;
    }
    return orig.apply(this,arguments);
  };
  wrapped._v61Locked=true;
  global[fnName]=wrapped;
}

function installFunctionGuardsV61(){
  lockAdminOnlyFunctionV61("deleteEntireChapterQuestions","Không thể xóa chuyên đề trong Ngân hàng dùng chung.");
  lockAdminOnlyFunctionV61("deleteLessonMaterialsByStaff","Không thể xóa hàng loạt câu hỏi của bài học.");
  lockAdminOnlyFunctionV61("deleteAllExamsInGradeByAdmin","Không thể xóa hàng loạt đề thi của khối.");
  lockAdminOnlyFunctionV61("clearAllCustomQuestionsAdmin","Không thể xóa toàn bộ Ngân hàng câu hỏi.");
  lockAdminOnlyFunctionV61("deleteQuestionByIdAdmin","Không thể xóa câu hỏi khỏi Ngân hàng dùng chung.");
  lockAdminOnlyFunctionV61("openBankDedupModal","Chức năng lọc xóa trùng hàng loạt chỉ dành cho Admin.");
  lockAdminOnlyFunctionV61("openStorageManagerModal","Chức năng dọn/xóa bộ nhớ hệ thống chỉ dành cho Admin.");
  lockAdminOnlyFunctionV61("resetAndSyncBankLabelsSitewide","Chức năng đặt lại toàn bộ nhãn hệ thống chỉ dành cho Admin.");
  lockAdminOnlyFunctionV61("publishExamsDirectlyToGitHub","Chỉ Admin mới được phát hành/ghi đè kho dữ liệu GitHub.");
  lockAdminOnlyFunctionV61("pushUpdatedLecturesToGitHub","Chỉ Admin mới được đẩy cập nhật bài giảng lên GitHub.");
  lockAdminOnlyFunctionV61("pushLectureAuditRulesToGitHub","Chỉ Admin mới được cập nhật quy tắc kiểm định lên GitHub.");

  // Chặn xóa từng câu hỏi thuộc Ngân hàng dùng chung của Admin (chỉ cho xóa câu do chính GV đó nạp)
  ["deleteSingleBankQuestion","deleteSingleBankQuestionFromAudit"].forEach(function(fnName){
    if(typeof global[fnName]==="function"&&!global[fnName]._v61Locked){
      const orig=global[fnName];
      const wrapped=function(qId){
        if(isTeacherOnlyV61()&&!isOwnedPersonalBankQuestionV61(qId)){
          blockTeacherActionV61("Thầy/cô không thể xóa câu hỏi thuộc Ngân hàng dùng chung. Hãy bấm ✏️ Sửa nếu muốn chỉnh sửa giúp câu hỏi chuẩn đẹp hơn!");
          return;
        }
        return orig.apply(this,arguments);
      };
      wrapped._v61Locked=true;
      global[fnName]=wrapped;
    }
  });

  // Chặn xóa đề dùng chung của Admin trong tab Ôn luyện / Đề kiểm tra (chỉ cho xóa đề riêng của chính GV)
  if(typeof global.deleteSingleExamByStaff==="function"&&!global.deleteSingleExamByStaff._v61Locked){
    const origDelEx=global.deleteSingleExamByStaff;
    const wrappedDelEx=function(examId){
      if(isTeacherOnlyV61()&&!isOwnedPrivateExamV61(examId)){
        blockTeacherActionV61("Thầy/cô chỉ có thể xóa đề thi riêng do chính mình tạo, không thể xóa đề dùng chung của hệ thống.");
        return;
      }
      return origDelEx.apply(this,arguments);
    };
    wrappedDelEx._v61Locked=true;
    global.deleteSingleExamByStaff=wrappedDelEx;
  }

  // Gắn _ownerId khi GV nạp câu hỏi mới từ file Word để phân biệt câu của chính GV
  if(typeof global.confirmAddWordQuestionsToBank==="function"&&!global.confirmAddWordQuestionsToBank._v61Wrapped){
    const origAddWord=global.confirmAddWordQuestionsToBank;
    const wrappedAddWord=function(){
      if(isTeacherOnlyV61()){
        const oid=getCurrentTeacherOwnerIdV61();
        try{
          const drafts=global.wordUploadDrafts||{};
          Object.keys(drafts).forEach(function(k){
            if(Array.isArray(drafts[k])){
              drafts[k].forEach(function(q){if(q&&!q._ownerId)q._ownerId=oid;});
            }
          });
        }catch(_){}
      }
      return origAddWord.apply(this,arguments);
    };
    wrappedAddWord._v61Wrapped=true;
    global.confirmAddWordQuestionsToBank=wrappedAddWord;
  }
}

/* =========================================================================
   2. ẨN CÁC NÚT NGUY HIỂM / QUẢN TRỊ TRÊN GIAO DIỆN ĐỐI VỚI VAI TRÒ GV
   ========================================================================= */
function sanitizeTeacherUiButtonsV61(){
  if(!isTeacherOnlyV61())return;

  // A. Tab Ngân hàng (#panel-bank)
  const bankPanel=document.getElementById("panel-bank");
  if(bankPanel){
    // Ẩn thanh quản trị bộ nhớ hệ thống
    bankPanel.querySelectorAll(".exam-sync-strip").forEach(function(strip){
      if(strip.innerHTML.indexOf("openStorageManagerModal")!==-1){
        strip.style.display="none";
      }
    });
    // Ẩn các nút xóa chuyên đề, lọc trùng, xuất .js, nạp từ đề
    bankPanel.querySelectorAll("button").forEach(function(btn){
      const oc=String(btn.getAttribute("onclick")||"");
      if(
        oc.indexOf("deleteEntireChapterQuestions")!==-1||
        oc.indexOf("openBankDedupModal")!==-1||
        oc.indexOf("downloadGradeQuestionBankJsFile")!==-1||
        oc.indexOf("otapSyncAllExamsIntoQuestionBank")!==-1||
        oc.indexOf("openStorageManagerModal")!==-1
      ){
        btn.style.display="none";
        return;
      }
      // Ẩn nút xóa từng câu nếu là câu dùng chung của Admin
      const mDel=oc.match(/deleteSingleBankQuestion\(\s*['"]([^'"]+)['"]/);
      if(mDel&&!isOwnedPersonalBankQuestionV61(mDel[1])){
        btn.style.display="none";
      }
    });
  }

  // B. Tab Ôn luyện (#panel-practice)
  const pracPanel=document.getElementById("panel-practice");
  if(pracPanel){
    pracPanel.querySelectorAll("button").forEach(function(btn){
      const oc=String(btn.getAttribute("onclick")||"");
      if(oc.indexOf("deleteLessonMaterialsByStaff")!==-1){
        btn.style.display="none";
        return;
      }
      if(oc.indexOf("deleteSingleExamByStaff")!==-1){
        const exId=btn.getAttribute("data-exam-id")||"";
        if(!isOwnedPrivateExamV61(exId)){
          btn.style.display="none";
        }
      }
    });
  }

  // C. Tab Đề kiểm tra (#panel-exams)
  const examsPanel=document.getElementById("panel-exams");
  if(examsPanel){
    examsPanel.querySelectorAll("button").forEach(function(btn){
      const oc=String(btn.getAttribute("onclick")||"");
      if(
        oc.indexOf("deleteAllExamsInGradeByAdmin")!==-1||
        oc.indexOf("publishExamsDirectlyToGitHub")!==-1
      ){
        btn.style.display="none";
      }
    });
  }

  // D. Tab Bài giảng (#panel-lectures)
  const lecPanel=document.getElementById("panel-lectures");
  if(lecPanel){
    lecPanel.querySelectorAll("button").forEach(function(btn){
      const oc=String(btn.getAttribute("onclick")||"");
      if(
        oc.indexOf("deleteLessonMaterialsByStaff")!==-1||
        oc.indexOf("pushUpdatedLecturesToGitHub")!==-1||
        oc.indexOf("pushLectureAuditRulesToGitHub")!==-1
      ){
        btn.style.display="none";
      }
    });
  }

  // E. Modal Rà soát nhãn (ẩn nút xóa câu khỏi ngân hàng đối với GV, giữ nút sửa/chuyển nhãn)
  const blamModal=document.getElementById("bank-label-audit-modal");
  if(blamModal){
    blamModal.querySelectorAll("button").forEach(function(btn){
      const oc=String(btn.getAttribute("onclick")||"");
      if(oc.indexOf("deleteSingleBankQuestionFromAudit")!==-1){
        btn.style.display="none";
      }
    });
  }
}

function wrapRenderersForTeacherSafeUiV61(){
  [
    "renderQuestionBankTreePanel",
    "renderPracticePanel",
    "renderExamsPanel",
    "renderLecturesTreePanel",
    "runBankLabelAuditScan",
    "applyRolePermissions"
  ].forEach(function(fnName){
    if(typeof global[fnName]==="function"&&!global[fnName]._v61UiWrapped){
      const orig=global[fnName];
      const wrapped=function(){
        const r=orig.apply(this,arguments);
        try{sanitizeTeacherUiButtonsV61();}catch(_){}
        return r;
      };
      wrapped._v61UiWrapped=true;
      global[fnName]=wrapped;
    }
  });
}

function initV61(){
  installFunctionGuardsV61();
  wrapRenderersForTeacherSafeUiV61();
  sanitizeTeacherUiButtonsV61();
}

initV61();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",initV61);
}
setTimeout(initV61,600);

global.OTAP_V61={
  version:"61.0-teacher-safe-guard",
  sanitizeUi:sanitizeTeacherUiButtonsV61
};
})(window);
