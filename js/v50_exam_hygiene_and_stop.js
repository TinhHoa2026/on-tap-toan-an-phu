(function(global){
"use strict";

function escH(s){
  return String(s==null?"":s)
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;");
}

/* =========================================================================
   1. GLOBAL SITE-WIDE "⏹ DỪNG SINH ĐỀ NGAY" (ABORT CONTROLLER CHO TOÀN WEB)
   ========================================================================= */
let _activeAiCalls=0;
let _activeControllers=new Set();
let _stopGuardUntil=0;

function ensureFloatingStopBar(){
  let bar=document.getElementById("v50-global-stop-bar");
  if(bar)return bar;
  bar=document.createElement("div");
  bar.id="v50-global-stop-bar";
  bar.style.cssText="position:fixed;bottom:20px;right:74px;z-index:99999;display:none;align-items:center;gap:8px;background:#7f1d1d;color:#fff;padding:8px 13px;border-radius:999px;box-shadow:0 8px 24px rgba(127,29,29,0.4);border:2px solid #fca5a5;font-family:inherit;font-size:0.84rem;font-weight:700;";
  bar.innerHTML=
    "<span id='v50-stop-label'>⏳ AI đang sinh đề...</span>"
    +"<button type='button' id='v50-btn-stop-now' style='background:#dc2626;color:#fff;border:1.5px solid #fff;border-radius:999px;padding:4px 12px;font-weight:800;font-size:0.82rem;cursor:pointer;' onclick='window.OTAP_V50.stopAllAiGenerationNow()'>⏹ Dừng sinh đề ngay</button>";
  (document.body||document.documentElement).appendChild(bar);
  return bar;
}

function updateFloatingStopBar(){
  const bar=ensureFloatingStopBar();
  if(_activeAiCalls>0){
    bar.style.display="flex";
    const lbl=document.getElementById("v50-stop-label");
    if(lbl)lbl.textContent="⏳ AI đang chạy ("+_activeAiCalls+")...";
  }else{
    bar.style.display="none";
  }
}

function stopAllAiGenerationNow(){
  _stopGuardUntil=Date.now()+9000;
  if(global._athState&&typeof global._athState==="object"){
    global._athState.abortRequested=true;
  }
  _activeControllers.forEach(function(ctrl){
    try{ctrl.abort();}catch(_){}
  });
  _activeControllers.clear();
  _activeAiCalls=0;
  updateFloatingStopBar();

  if(typeof global.updateAiProgressUI==="function"){
    try{
      global.updateAiProgressUI(0,"⏹ Đã dừng sinh đề theo yêu cầu của giáo viên.","Thầy có thể chỉnh lại ma trận hoặc bấm sinh đề mới bất cứ lúc nào.");
    }catch(_){}
  }
  const st=document.getElementById("ai-gen-live-status");
  if(st){st.style.color="#dc2626";st.textContent="⏹ Đã dừng tiến trình sinh đề AI.";}
}

function installGlobalAiFetchInterceptor(){
  if(typeof global.fetch!=="function"||global.fetch._v50AbortWrapped)return;
  const origFetch=global.fetch.bind(global);
  const wrappedFetch=function(input,init){
    const urlStr=typeof input==="string"?input:(input&&input.url?String(input.url):"");
    const isGeminiApi=urlStr.indexOf("generativelanguage.googleapis.com")!==-1;
    if(!isGeminiApi){
      return origFetch(input,init);
    }
    if(Date.now()<_stopGuardUntil){
      return Promise.reject(new Error("⏹ Đã dừng sinh đề theo yêu cầu của giáo viên."));
    }
    const ctrl=typeof AbortController!=="undefined"?new AbortController():null;
    const nextInit=Object.assign({},init||{});
    if(ctrl){
      nextInit.signal=ctrl.signal;
      _activeControllers.add(ctrl);
    }
    _activeAiCalls++;
    updateFloatingStopBar();
    return origFetch(input,nextInit).then(function(resp){
      if(ctrl)_activeControllers.delete(ctrl);
      _activeAiCalls=Math.max(0,_activeAiCalls-1);
      updateFloatingStopBar();
      return resp;
    },function(err){
      if(ctrl)_activeControllers.delete(ctrl);
      _activeAiCalls=Math.max(0,_activeAiCalls-1);
      updateFloatingStopBar();
      if((err&&err.name==="AbortError")||Date.now()<_stopGuardUntil){
        throw new Error("⏹ Đã dừng sinh đề theo yêu cầu của giáo viên.");
      }
      throw err;
    });
  };
  wrappedFetch._v50AbortWrapped=true;
  global.fetch=wrappedFetch;

  // Reset stop guard immediately when teacher intentionally clicks any Generate button
  document.addEventListener("click",function(ev){
    const btn=ev&&ev.target&&ev.target.closest?ev.target.closest("button"):null;
    if(!btn||btn.id==="v50-btn-stop-now")return;
    const txt=(btn.textContent||"").toLowerCase();
    if(/tạo đề ai|sinh đề tương tự|giao ai chạy|bổ sung thiếu|nhân bản/.test(txt)){
      _stopGuardUntil=0;
    }
  },true);
}

/* =========================================================================
   2. SHORT COMPACT EXAM LABEL + SYNCED RENAMING + ORPHAN EXAM CLEANER
   ========================================================================= */
function getShortLevelTag(ex){
  const raw=String((ex&&(ex.levelTier||ex.region))||"").toLowerCase();
  if(/kha_gioi|level\s*3|l3|9\+/.test(raw))return "L3";
  if(/chuan|level\s*2|l2|tn\s*thpt/.test(raw))return "L2";
  return "L1";
}

function getShortExamTypeTag(ex){
  const t=String((ex&&ex.title)||"");
  if(/tốt\s*nghiệp|tn\s*thpt/i.test(t))return "TN THPT";
  if(/cuối\s*k[ìỳ]\s*2|\bhk\s*2\b/i.test(t))return "CK2";
  if(/cuối\s*k[ìỳ]\s*1|\bhk\s*1\b/i.test(t))return "CK1";
  if(/giữa\s*k[ìỳ]/i.test(t))return "GK";
  if(/thường\s*xuyên/i.test(t))return "TX";
  if(/ôn\s*luyện|theo\s*bài/i.test(t))return "Ôn bài";
  return "Đề KT";
}

function getFullTypeBase(ex){
  const t=String((ex&&ex.title)||"");
  if(/tốt\s*nghiệp|tn\s*thpt/i.test(t))return "Đề ôn thi tốt nghiệp THPT";
  if(/cuối\s*k[ìỳ]\s*2|\bhk\s*2\b/i.test(t))return "Đề kiểm tra cuối kì 2";
  if(/cuối\s*k[ìỳ]\s*1|\bhk\s*1\b/i.test(t))return "Đề kiểm tra cuối kì 1";
  if(/giữa\s*k[ìỳ]/i.test(t))return "Đề kiểm tra giữa kì";
  if(/thường\s*xuyên/i.test(t))return "Đề kiểm tra thường xuyên";
  if(/ôn\s*luyện|theo\s*bài/i.test(t))return "Đề ôn luyện theo bài";
  return "Đề kiểm tra";
}

function getShortIdSuffix(id){
  const s=String(id||"").trim();
  if(!s)return "";
  const parts=s.split("_").filter(Boolean);
  if(parts.length>=2)return parts.slice(-2).join("_").slice(-10);
  return s.slice(-8);
}

function getExamQuestionCount(ex,pools){
  if(!ex||!ex.id)return 0;
  if(pools&&Array.isArray(pools[ex.id])&&pools[ex.id].length>0)return pools[ex.id].length;
  if(Array.isArray(ex.questions)&&ex.questions.length>0)return ex.questions.length;
  if(Array.isArray(ex.matrix)&&ex.matrix.length>0){
    return ex.matrix.reduce(function(sum,r){return sum+(parseInt(r&&r.count,10)||0);},0);
  }
  return 0;
}

function formatCompactExamLabel(ex,pools){
  const lv=getShortLevelTag(ex);
  const tp=getShortExamTypeTag(ex);
  const g=String((ex&&ex.grade)||"12");
  const mNum=String((ex&&ex.title)||"").match(/Đề\s*(\d+)/i);
  const numStr=mNum?("Đề "+mNum[1].padStart(2,"0")):"";
  const qCnt=getExamQuestionCount(ex,pools);
  const sid=getShortIdSuffix(ex&&ex.id);
  return lv+" · "+tp+" K"+g+(numStr?" · "+numStr:"")+" (#"+sid+(qCnt>0?" · "+qCnt+"c":"")+")";
}

function cleanAndSyncAllExamNamesNow(opts){
  const o=opts&&typeof opts==="object"?opts:{};
  const delSet=typeof global.getDeletedExamIdsSet==="function"?global.getDeletedExamIdsSet():new Set();
  const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
  const localExams=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_MATRIX_EXAMS",[]):[];
  const pubExams=Array.isArray(global.PUBLISHED_EXAMS)?global.PUBLISHED_EXAMS:[];

  // Merge active visible exams (dedupe by ID, drop deleted and 0-question orphan exams)
  const byId=new Map();
  const ingest=function(arr,isLocal){
    (Array.isArray(arr)?arr:[]).forEach(function(e){
      if(!e||!e.id||delSet.has(e.id))return;
      const prev=byId.get(e.id);
      if(!prev||isLocal||Number(e._updatedTs||0)>Number(prev._updatedTs||0)){
        byId.set(e.id,Object.assign({},prev||{},e));
      }
    });
  };
  ingest(pubExams,false);
  ingest(localExams,true);

  let removedOrphans=0;
  const activeList=[];
  const validIds=new Set();
  byId.forEach(function(ex){
    const qCnt=getExamQuestionCount(ex,pools);
    const isBuiltIn=/^(?:DEMO_|TX\d+_|GK\d+_|CK\d+_)/i.test(String(ex.id));
    if(qCnt===0&&!isBuiltIn){
      removedOrphans++;
      delSet.add(ex.id);
      delete pools[ex.id];
      return;
    }
    activeList.push(ex);
    validIds.add(ex.id);
  });

  // Clean orphan entries in pools not belonging to any active exam
  Object.keys(pools).forEach(function(pid){
    if(!validIds.has(pid)){
      delete pools[pid];
      removedOrphans++;
    }
  });

  // Group by (grade | fullTypeBase | levelTag) and assign guaranteed-unique sequential numbers 01, 02, 03...
  const groups={};
  activeList.forEach(function(ex){
    const g=String(ex.grade||"12");
    const base=getFullTypeBase(ex);
    const lv=getShortLevelTag(ex);
    const gk=g+"|"+base+"|"+lv;
    if(!groups[gk])groups[gk]=[];
    groups[gk].push(ex);
  });

  let renamedCount=0;
  const titleById=new Map();
  Object.keys(groups).forEach(function(gk){
    const arr=groups[gk];
    arr.sort(function(a,b){
      const na=parseInt((String(a.title||"").match(/Đề\s*(\d+)/i)||[0,9999])[1],10);
      const nb=parseInt((String(b.title||"").match(/Đề\s*(\d+)/i)||[0,9999])[1],10);
      if(na!==nb)return na-nb;
      return String(a.id).localeCompare(String(b.id));
    });
    arr.forEach(function(ex,idx){
      const g=String(ex.grade||"12");
      const base=getFullTypeBase(ex);
      const num=String(idx+1).padStart(2,"0");
      const newTitle=base+" – Khối "+g+" – Đề "+num;
      if(ex.title!==newTitle){
        ex.title=newTitle;
        ex.seqNumber=idx+1;
        ex._updatedTs=Date.now();
        renamedCount++;
      }
      titleById.set(ex.id,ex.title);
    });
  });

  // Persist synchronized exams, pools, deleted set, and update room titles
  const nextLocal=localExams
    .filter(function(e){return e&&e.id&&validIds.has(e.id);})
    .map(function(e){return Object.assign({},e,{title:titleById.get(e.id)||e.title});});
  if(typeof global.otapWriteJson==="function"){
    global.otapWriteJson("CUSTOM_MATRIX_EXAMS",nextLocal);
    global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
  }
  if(typeof global.saveDeletedExamIdsSet==="function"){
    global.saveDeletedExamIdsSet(delSet);
  }
  if(Array.isArray(global.PUBLISHED_EXAMS)){
    global.PUBLISHED_EXAMS=global.PUBLISHED_EXAMS
      .filter(function(e){return e&&e.id&&validIds.has(e.id);})
      .map(function(e){return Object.assign({},e,{title:titleById.get(e.id)||e.title});});
  }
  if(typeof global.getSavedExamRooms==="function"&&typeof global.saveExamRoomsList==="function"){
    const rooms=global.getSavedExamRooms().map(function(r){
      if(r&&r.examId&&titleById.has(r.examId)){
        return Object.assign({},r,{examTitle:titleById.get(r.examId)});
      }
      return r;
    });
    global.saveExamRoomsList(rooms);
  }

  if(typeof global.renderExamsPanel==="function")try{global.renderExamsPanel();}catch(_){}
  if(typeof global.renderSavedExamRoomsList==="function")try{global.renderSavedExamRoomsList();}catch(_){}
  if(typeof global.populateAiCloneSourceSelect==="function")try{global.populateAiCloneSourceSelect();}catch(_){}
  refreshCompactTask4ExamList();

  if(!o.silent){
    alert("✅ ĐÃ CHUẨN HÓA & ĐỒNG BỘ TÊN ĐỀ THÀNH CÔNG!\n\n• Đặt lại tên không trùng: "+renamedCount+" đề\n• Đã xóa đề thừa / đề rỗng không hiển thị: "+removedOrphans+" mục\n• Tổng đề sạch đang hoạt động: "+activeList.length+" đề\n\n👉 Nhớ bấm '🚀 Phát hành lên GitHub' nếu muốn đồng bộ danh sách tên mới cho điện thoại học sinh.");
  }
  return {activeCount:activeList.length,renamedCount,removedOrphans};
}

/* =========================================================================
   3. CLEAN, COMPACT TASK-4 EXAM PICKER (NO DUPLICATES, NO CLIPPED TEXT)
   ========================================================================= */
function refreshCompactTask4ExamList(){
  const listBox=document.getElementById("ath-t4-exam-list");
  const singleSel=document.getElementById("ath-t4-single-exam");
  if(!listBox&&!singleSel)return;

  const gradeVal=String((document.getElementById("ath-t4-grade")&&document.getElementById("ath-t4-grade").value)||"ALL");
  const levelVal=String((document.getElementById("ath-t4-level")&&document.getElementById("ath-t4-level").value)||"ALL").toLowerCase();
  const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
  const delSet=typeof global.getDeletedExamIdsSet==="function"?global.getDeletedExamIdsSet():new Set();

  // Only show real active exams visible to teacher/admin (deduped by ID, non-empty)
  const rawExams=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
  const seenIds=new Set();
  const filtered=rawExams.filter(function(ex){
    if(!ex||!ex.id||delSet.has(ex.id)||seenIds.has(ex.id))return false;
    seenIds.add(ex.id);
    if(gradeVal!=="ALL"&&String(ex.grade)!==gradeVal)return false;
    if(levelVal!=="ALL"){
      const exLv=String(ex.levelTier||"co_ban").toLowerCase();
      if(exLv!==levelVal)return false;
    }
    return true;
  });

  if(singleSel){
    singleSel.innerHTML="<option value=''>-- Chọn 1 đề --</option>"+filtered.map(function(ex){
      return "<option value='"+escH(ex.id)+"'>"+escH(formatCompactExamLabel(ex,pools))+"</option>";
    }).join("");
  }

  if(listBox){
    listBox.style.overflowX="hidden";
    listBox.innerHTML=filtered.length===0
      ?"<div style='color:#64748b;font-size:0.8rem;padding:8px;text-align:center;'>Không có đề nào khớp bộ lọc.</div>"
      :filtered.map(function(ex){
        const compact=formatCompactExamLabel(ex,pools);
        return "<label style='display:flex;align-items:center;gap:6px;padding:4px 6px;border-bottom:1px dashed #e2e8f0;font-size:0.79rem;cursor:pointer;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' title='"+escH(ex.title+" ("+ex.id+")")+"'>"
          +"<input type='checkbox' class='ath-t4-ex-chk' value='"+escH(ex.id)+"' onchange='if(typeof athUpdateTask4SelectedCount===\"function\")athUpdateTask4SelectedCount()' style='width:auto;flex:0 0 auto;'>"
          +"<span style='overflow:hidden;text-overflow:ellipsis;font-weight:600;color:#0f172a;'>"+escH(compact)+"</span>"
        +"</label>";
      }).join("");
    if(typeof global.athUpdateTask4SelectedCount==="function")global.athUpdateTask4SelectedCount();
  }

  // Inject 1-click "🧹 Chuẩn hóa tên & Xóa đề thừa" button next to Tất cả / Bỏ chọn
  const selCountEl=document.getElementById("ath-t4-sel-count");
  if(selCountEl&&selCountEl.parentNode&&!document.getElementById("v50-btn-clean-names")){
    const btn=document.createElement("button");
    btn.id="v50-btn-clean-names";
    btn.type="button";
    btn.className="btn btn-outline btn-xs";
    btn.style.cssText="border-color:#dc2626;color:#b91c1c;font-weight:700;padding:2px 7px;font-size:0.74rem;";
    btn.textContent="🧹 Chuẩn hóa tên & Xóa đề thừa";
    btn.onclick=function(){cleanAndSyncAllExamNamesNow({silent:false});};
    selCountEl.parentNode.appendChild(btn);
  }
}

function wrapTask4Picker(){
  if(typeof global.athRefreshTask4ExamSelect==="function"&&!global.athRefreshTask4ExamSelect._v50Wrapped){
    const origFn=global.athRefreshTask4ExamSelect;
    const wrapped=function(){
      try{origFn.apply(this,arguments);}catch(_){}
      refreshCompactTask4ExamList();
    };
    wrapped._v50Wrapped=true;
    global.athRefreshTask4ExamSelect=wrapped;
  }
  if(typeof global.otapNormalizeAndRenumberAllExams==="function"&&!global.otapNormalizeAndRenumberAllExams._v50Wrapped){
    const wrappedNorm=async function(opts){
      return cleanAndSyncAllExamNamesNow(opts);
    };
    wrappedNorm._v50Wrapped=true;
    global.otapNormalizeAndRenumberAllExams=wrappedNorm;
  }
}

installGlobalAiFetchInterceptor();
wrapTask4Picker();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    ensureFloatingStopBar();
    wrapTask4Picker();
    refreshCompactTask4ExamList();
  });
}else{
  ensureFloatingStopBar();
  refreshCompactTask4ExamList();
}

global.OTAP_V50={
  version:"50.1-exam-hygiene-global-stop",
  stopAllAiGenerationNow,
  clearStopGuard:function(){_stopGuardUntil=0;if(global._athState)global._athState.abortRequested=false;},
  cleanAndSyncAllExamNamesNow,
  refreshCompactTask4ExamList,
  formatCompactExamLabel
};
})(window);
