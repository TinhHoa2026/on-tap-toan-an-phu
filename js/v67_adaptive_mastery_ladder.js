(function(global){
"use strict";

/* =========================================================================
   V79 — THÁP NĂNG LỰC 10 CẤP (ADAPTIVE MASTERY LADDER — LEVEL 1 → LEVEL 10)
   - Học có kiểm soát – lấy minh chứng năng lực thay vì ép điểm:
     • 10 cấp độ tăng dần độ khó (gói 5 câu/lượt):
         L1: 5 NB                  | L6: 1 NB + 3 TH + 1 VD
         L2: 4 NB + 1 TH           | L7: 1 NB + 2 TH + 2 VD
         L3: 3 NB + 2 TH           | L8: 1 NB + 1 TH + 3 VD
         L4: 2 NB + 3 TH           | L9: 2 TH + 3 VD
         L5: 2 NB + 2 TH + 1 VD    | L10: 1 TH + 4 VD (Chốt chéo)
     • Ngưỡng thăng cấp (Mastery Gate): Đúng ≥ 4/5 câu để mở khóa cấp kế tiếp.
     • Vòng vá lỗ hổng (Remediation Loop): Sai câu nào tự động rút câu CÙNG BÀI /
       CÙNG DẠNG (tối đa 2 lượt/lỗ hổng) kèm lời giải chi tiết để HS nắm vững
       trước khi đi tiếp.
     • Chống cày mò: Khóa nút chuyển tiếp 4 giây khi làm sai để HS đọc lời giải.
     • Lưu trạng thái siêu nhẹ (~2 KB) + xuất Phiếu Minh chứng Năng lực (in PDF
       hoặc gửi kết quả về Google Sheets cho GV làm minh chứng SKKN).
   ========================================================================= */

const MASTERY_LEVELS=[
  {lv:1, title:"Khởi động nền tảng",      badge:"Cơ bản 1",   recipe:{NB:5,TH:0,VD:0}, minPass:4},
  {lv:2, title:"Nền tảng vững chắc",      badge:"Cơ bản 2",   recipe:{NB:4,TH:1,VD:0}, minPass:4},
  {lv:3, title:"Đọc hiểu sơ cấp",         badge:"Thông hiểu 1",recipe:{NB:3,TH:2,VD:0}, minPass:4},
  {lv:4, title:"Biến đổi cơ bản",         badge:"Thông hiểu 2",recipe:{NB:2,TH:3,VD:0}, minPass:4},
  {lv:5, title:"Liên kết kiến thức",      badge:"Vận dụng 1", recipe:{NB:2,TH:2,VD:1}, minPass:4},
  {lv:6, title:"Xử lý chuẩn xác",         badge:"Vận dụng 2", recipe:{NB:1,TH:3,VD:1}, minPass:4},
  {lv:7, title:"Vận dụng ổn định",        badge:"Vận dụng 3", recipe:{NB:1,TH:2,VD:2}, minPass:4},
  {lv:8, title:"Vận dụng nâng cao",       badge:"Nâng cao 1", recipe:{NB:1,TH:1,VD:3}, minPass:4},
  {lv:9, title:"Làm chủ chuyên đề",       badge:"Nâng cao 2", recipe:{NB:2,TH:0,VD:3}, minPass:4},
  {lv:10,title:"Chốt chéo toàn diện",     badge:"Master 10",  recipe:{NB:0,TH:1,VD:4}, minPass:4}
];

let _activeSession=null;
let _cooldownTimer=null;

function escV79(s){
  return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function getUserStorageKeyV79(grade,scopeChapter){
  const u=global.currentUser||{};
  const who=String(u.email||u.accountCode||u.name||"guest").trim().toLowerCase().replace(/[^a-z0-9_@.-]/g,"_");
  return "OTAP_MASTERY_V79_"+who+"_G"+String(grade||"12")+"_"+String(scopeChapter||"ALL");
}

function loadMasteryStateV79(grade,scopeChapter){
  const key=getUserStorageKeyV79(grade,scopeChapter);
  try{
    const raw=JSON.parse(localStorage.getItem(key)||"null");
    if(raw&&typeof raw==="object"){
      return Object.assign({
        grade:String(grade||"12"),
        scopeChapter:String(scopeChapter||"ALL"),
        currentLevel:1,
        maxLevelReached:0,
        totalPacks:0,
        totalCorrect:0,
        totalAnswered:0,
        remediatedCount:0,
        attemptedIds:[],
        history:[],
        updatedAt:""
      },raw);
    }
  }catch(_){}
  return {
    grade:String(grade||"12"),
    scopeChapter:String(scopeChapter||"ALL"),
    currentLevel:1,
    maxLevelReached:0,
    totalPacks:0,
    totalCorrect:0,
    totalAnswered:0,
    remediatedCount:0,
    attemptedIds:[],
    history:[],
    updatedAt:""
  };
}

function saveMasteryStateV79(st){
  if(!st)return;
  st.attemptedIds=Array.isArray(st.attemptedIds)?st.attemptedIds.slice(-300):[];
  st.history=Array.isArray(st.history)?st.history.slice(-20):[];
  st.updatedAt=new Date().toLocaleString("vi-VN");
  const key=getUserStorageKeyV79(st.grade,st.scopeChapter);
  try{localStorage.setItem(key,JSON.stringify(st));}catch(_){}
}

function normalizeQuestionLevelV79(q){
  const lv=String((q&&q.level)||"").toUpperCase().trim();
  if(lv==="NB"||lv==="TH"||lv==="VD")return lv;
  if(lv==="VDC")return "VD";
  if(q&&q.type==="tf")return "VD";
  if(q&&q.type==="short")return "VD";
  return "TH";
}

function isAutoGradableQuestionV79(q){
  if(!q||typeof q!=="object"||!q.id||!q.q)return false;
  if(q.type==="mcq")return Array.isArray(q.options)&&q.options.length>=2&&typeof q.answer==="number";
  if(q.type==="tf")return Array.isArray(q.statements)&&q.statements.length>=4;
  if(q.type==="short")return String(q.answer||"").trim().length>0;
  return false;
}

function shuffleArrV79(arr){
  const a=arr.slice();
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    const t=a[i];a[i]=a[j];a[j]=t;
  }
  return a;
}

function getLessonNameV79(grade,lessonId,chapterId){
  if(typeof global.otapGetLessonDisplayName==="function"){
    try{return global.otapGetLessonDisplayName(grade,lessonId,chapterId);}catch(_){}
  }
  return String(lessonId||chapterId||("Toán "+grade));
}

/* =========================================================================
   1. BỘ ĐIỀU PHỐI THÍCH ỨNG: RÚT GÓI 5 CÂU THEO LEVEL + RÚT CÂU BÙ CÙNG DẠNG
   ========================================================================= */
function buildNextMasteryPackV79(grade,scopeChapter,levelNum,attemptedIds){
  const g=String(grade||"12");
  const ch=String(scopeChapter||"ALL");
  const meta=MASTERY_LEVELS[Math.max(0,Math.min(9,(levelNum||1)-1))];
  const seenSet=new Set(Array.isArray(attemptedIds)?attemptedIds:[]);
  const allPool=(global.ALL_QUESTIONS||[]).filter(function(q){
    return q&&String(q.grade)===g&&isAutoGradableQuestionV79(q);
  });

  const picked=[];
  const pickedIds=new Set();

  function pickForLevel(targetLv,needCount){
    if(needCount<=0)return;
    // Thứ tự ưu tiên: (1) Đúng chương + đúng mức + chưa làm → (2) Cùng khối + đúng mức + chưa làm → (3) Lân cận mức + chưa làm → (4) Làm lại câu cũ
    const adjOrder=targetLv==="NB"?["TH","VD"]:(targetLv==="VD"?["TH","NB"]:["NB","VD"]);
    const tiers=[
      function(q){return (ch==="ALL"||q.chapterId===ch)&&normalizeQuestionLevelV79(q)===targetLv&&!seenSet.has(q.id);},
      function(q){return normalizeQuestionLevelV79(q)===targetLv&&!seenSet.has(q.id);},
      function(q){return (ch==="ALL"||q.chapterId===ch)&&normalizeQuestionLevelV79(q)===adjOrder[0]&&!seenSet.has(q.id);},
      function(q){return normalizeQuestionLevelV79(q)===adjOrder[0]&&!seenSet.has(q.id);},
      function(q){return (ch==="ALL"||q.chapterId===ch)&&normalizeQuestionLevelV79(q)===targetLv;},
      function(q){return true;}
    ];
    let got=0;
    for(let t=0;t<tiers.length&&got<needCount;t++){
      const cands=shuffleArrV79(allPool.filter(function(q){return !pickedIds.has(q.id)&&tiers[t](q);}));
      for(let i=0;i<cands.length&&got<needCount;i++){
        const q=cands[i];
        pickedIds.add(q.id);
        picked.push({
          q:q,
          fallbackNote:(t>=1&&(ch!=="ALL"&&q.chapterId!==ch))?"Mở rộng cùng khối":(t>=2&&normalizeQuestionLevelV79(q)!==targetLv?"Thay thế mức lân cận":"")
        });
        got++;
      }
    }
  }

  pickForLevel("NB",meta.recipe.NB);
  pickForLevel("TH",meta.recipe.TH);
  pickForLevel("VD",meta.recipe.VD);

  return {meta:meta,items:picked};
}

function findRemediationQuestionV79(wrongQ,excludeIdsSet){
  if(!wrongQ)return null;
  const g=String(wrongQ.grade||"12");
  const allPool=(global.ALL_QUESTIONS||[]).filter(function(q){
    return q&&String(q.grade)===g&&isAutoGradableQuestionV79(q)&&!excludeIdsSet.has(q.id);
  });
  const targetLv=normalizeQuestionLevelV79(wrongQ);
  const tiers=[
    function(q){return q.lessonId===wrongQ.lessonId&&normalizeQuestionLevelV79(q)===targetLv&&q.type===wrongQ.type;},
    function(q){return q.lessonId===wrongQ.lessonId&&normalizeQuestionLevelV79(q)===targetLv;},
    function(q){return q.lessonId===wrongQ.lessonId;},
    function(q){return q.chapterId===wrongQ.chapterId&&normalizeQuestionLevelV79(q)===targetLv;},
    function(q){return q.chapterId===wrongQ.chapterId;}
  ];
  for(let t=0;t<tiers.length;t++){
    const cands=shuffleArrV79(allPool.filter(tiers[t]));
    if(cands.length>0)return cands[0];
  }
  return null;
}

/* =========================================================================
   2. CHẤM ĐIỂM TỰ ĐỘNG (MCQ / ĐÚNG-SAI / TRẢ LỜI NGẮN)
   ========================================================================= */
function normalizeShortAnsV79(val){
  return String(val||"").trim().replace(/\s+/g,"").replace(/,/g,".").toLowerCase();
}

function checkQuestionAnswerV79(q,userAns){
  if(!q)return false;
  if(q.type==="mcq"){
    return userAns!==null&&userAns!==undefined&&Number(userAns)===Number(q.answer);
  }
  if(q.type==="short"){
    const u=normalizeShortAnsV79(userAns);
    const a=normalizeShortAnsV79(q.answer);
    if(!u||!a)return false;
    if(u===a)return true;
    const un=parseFloat(u),an=parseFloat(a);
    return isFinite(un)&&isFinite(an)&&Math.abs(un-an)<1e-3;
  }
  if(q.type==="tf"&&Array.isArray(q.statements)){
    if(!Array.isArray(userAns))return false;
    for(let i=0;i<Math.min(4,q.statements.length);i++){
      if(Boolean(userAns[i])!==Boolean(q.statements[i].correct))return false;
    }
    return true;
  }
  return false;
}

/* =========================================================================
   3. GIAO DIỆN MODAL THÁP NĂNG LỰC 10 CẤP (LÀM BÀI + VÁ LỖ HỔNG + MINH CHỨNG)
   ========================================================================= */
function ensureMasteryModalV79(){
  let modal=document.getElementById("v79-mastery-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v79-mastery-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1400";
    modal.innerHTML=
      "<div class='modal-box' style='max-width:860px;width:96vw;max-height:90vh;overflow-y:auto;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;'>"
          +"<div id='v79-modal-header-title' style='font-size:1.05rem;font-weight:800;color:#0f766e;'>🏆 THÁP NĂNG LỰC 10 CẤP</div>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V79.closeModal()'>✖ Đóng</button>"
        +"</div>"
        +"<div id='v79-modal-body'></div>"
      +"</div>";
    document.body.appendChild(modal);
  }
  return modal;
}

function buildLevelLadderBarHtmlV79(curLv,maxLv){
  return "<div style='display:grid;grid-template-columns:repeat(10,1fr);gap:4px;margin:8px 0 12px;'>"
    +MASTERY_LEVELS.map(function(m){
      const passed=m.lv<=maxLv;
      const isCur=m.lv===curLv;
      const bg=passed?"#10b981":(isCur?"#2563eb":"#e2e8f0");
      const fg=(passed||isCur)?"#fff":"#475569";
      const border=isCur?"2px solid #1e3a8a":"1px solid transparent";
      return "<div title='Level "+m.lv+": "+m.title+"' style='text-align:center;padding:5px 2px;border-radius:6px;font-size:0.74rem;font-weight:800;background:"+bg+";color:"+fg+";border:"+border+";'>L"+m.lv+"</div>";
    }).join("")
    +"</div>";
}

function renderQuestionCardHtmlV79(q,idx,prefixId,submitted,userAns,isCorrect){
  const lv=normalizeQuestionLevelV79(q);
  const borderCol=submitted?(isCorrect?"#10b981":"#ef4444"):"#cbd5e1";
  const bgCol=submitted?(isCorrect?"#f0fdf4":"#fef2f2"):"#fff";
  let inputHtml="";

  if(q.type==="mcq"){
    inputHtml="<div style='display:grid;gap:6px;margin-top:8px;'>"
      +(q.options||[]).map(function(opt,oIdx){
        const checked=(userAns!==null&&userAns!==undefined&&Number(userAns)===oIdx)?"checked":"";
        const isRightOpt=submitted&&Number(q.answer)===oIdx;
        const optBg=isRightOpt?"#dcfce7":(submitted&&checked&&!isRightOpt?"#fee2e2":"#f8fafc");
        return "<label style='display:flex;align-items:flex-start;gap:8px;padding:7px 10px;border:1px solid #cbd5e1;border-radius:7px;background:"+optBg+";cursor:pointer;'>"
          +"<input type='radio' name='"+prefixId+"_q_"+idx+"' value='"+oIdx+"' "+checked+(submitted?" disabled":"")+">"
          +"<span><b>"+"ABCD"[oIdx]+".</b> "+opt+"</span>"
        +"</label>";
      }).join("")
      +"</div>";
  }else if(q.type==="tf"){
    inputHtml="<div style='display:grid;gap:6px;margin-top:8px;'>"
      +(q.statements||[]).slice(0,4).map(function(st,sIdx){
        const curVal=Array.isArray(userAns)?userAns[sIdx]:null;
        const okMark=submitted?(Boolean(curVal)===Boolean(st.correct)?" ✅":" ❌ (Đáp án: "+(st.correct?"Đúng":"Sai")+")"):"";
        return "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border:1px solid #cbd5e1;border-radius:7px;background:#f8fafc;'>"
          +"<div style='flex:1;min-width:220px;'><b>"+"abcd"[sIdx]+")</b> "+st.text+okMark+"</div>"
          +"<div style='display:flex;gap:8px;font-weight:700;font-size:0.84rem;'>"
            +"<label style='cursor:pointer;'><input type='radio' name='"+prefixId+"_tf_"+idx+"_"+sIdx+"' value='true' "+(curVal===true?"checked":"")+(submitted?" disabled":"")+"> Đúng</label>"
            +"<label style='cursor:pointer;'><input type='radio' name='"+prefixId+"_tf_"+idx+"_"+sIdx+"' value='false' "+(curVal===false?"checked":"")+(submitted?" disabled":"")+"> Sai</label>"
          +"</div>"
        +"</div>";
      }).join("")
      +"</div>";
  }else{
    inputHtml="<div style='margin-top:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;'>"
      +"<input type='text' id='"+prefixId+"_short_"+idx+"' value='"+escV79(userAns||"")+"' placeholder='Nhập đáp số (VD: 12,5)...' "+(submitted?"disabled":"")+" style='max-width:220px;padding:7px 10px;border:1.5px solid #94a3b8;border-radius:7px;font-weight:700;'>"
      +(submitted?("<span style='font-weight:800;color:#059669;'>Đáp án chuẩn: "+escV79(q.answer)+"</span>"):"")
      +"</div>";
  }

  let solHtml="";
  if(submitted){
    const rawSol=typeof global.formatSolutionHtml==="function"?global.formatSolutionHtml(q.solution||"",q):(q.solution||"");
    solHtml="<div style='margin-top:8px;padding:8px 10px;background:#fff;border-left:3px solid "+(isCorrect?"#10b981":"#ef4444")+";border-radius:6px;font-size:0.86rem;'>"
      +"<div style='font-weight:800;color:"+(isCorrect?"#065f46":"#b91c1c")+";margin-bottom:4px;'>"+(isCorrect?"✅ Chính xác!":"❌ Chưa chính xác — Hãy xem kỹ lời giải:")+"</div>"
      +(rawSol||"<i>Chưa có lời giải chi tiết.</i>")
      +"</div>";
  }

  return "<div style='padding:12px 14px;border:1.5px solid "+borderCol+";border-radius:10px;background:"+bgCol+";margin-bottom:10px;'>"
    +"<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;font-size:0.8rem;'>"
      +"<div><span class='badge' style='background:#eff6ff;color:#1d4ed8;'>Câu "+(idx+1)+"</span> <span class='badge'>"+lv+"</span> <span style='color:#64748b;'>"+escV79(getLessonNameV79(q.grade,q.lessonId,q.chapterId))+"</span></div>"
    +"</div>"
    +"<div style='font-size:0.93rem;line-height:1.5;'>"+q.q+"</div>"
    +inputHtml
    +solHtml
  +"</div>";
}

function collectPackAnswersFromDomV79(items,prefixId){
  return items.map(function(item,idx){
    const q=item.q||item;
    if(q.type==="mcq"){
      const checked=document.querySelector("input[name='"+prefixId+"_q_"+idx+"']:checked");
      return checked?parseInt(checked.value,10):null;
    }
    if(q.type==="tf"){
      const arr=[];
      for(let s=0;s<4;s++){
        const ch=document.querySelector("input[name='"+prefixId+"_tf_"+idx+"_"+s+"']:checked");
        arr.push(ch?(ch.value==="true"):null);
      }
      return arr;
    }
    const inp=document.getElementById(prefixId+"_short_"+idx);
    return inp?inp.value.trim():"";
  });
}

function startMasterySessionV79(grade,scopeChapter){
  const g=String(grade||global.selectedFolderGrade||"12");
  const ch=String(scopeChapter||"ALL");
  // Đảm bảo kho dùng chung đã nạp
  if(global.OTAP_V60&&typeof global.OTAP_V60.hydrateAdminPools==="function"){
    try{global.OTAP_V60.hydrateAdminPools(false);}catch(_){}
  }
  const st=loadMasteryStateV79(g,ch);
  const pack=buildNextMasteryPackV79(g,ch,st.currentLevel,st.attemptedIds);
  if(!pack.items.length){
    alert("⚠️ Ngân hàng Khối "+g+" hiện chưa có đủ câu hỏi trắc nghiệm/ĐS/TLN cho phạm vi này.");
    return;
  }
  _activeSession={
    mode:"pack", // "pack" | "remediation"
    state:st,
    pack:pack,
    submitted:false,
    userAnswers:[],
    results:[],
    remediationQueue:[],
    remIndex:0,
    remSubmitted:false,
    remUserAns:null,
    remCorrect:false,
    remRetryCount:0
  };
  renderActiveMasterySessionV79();
}

function renderActiveMasterySessionV79(){
  if(!_activeSession)return;
  const modal=ensureMasteryModalV79();
  const body=document.getElementById("v79-modal-body");
  const titleEl=document.getElementById("v79-modal-header-title");
  const s=_activeSession;
  const st=s.state;
  const meta=s.pack.meta;

  if(titleEl){
    titleEl.textContent="🏆 THÁP NĂNG LỰC 10 CẤP — TOÁN "+st.grade+" (LEVEL "+meta.lv+"/10: "+meta.title+")";
  }

  let html=buildLevelLadderBarHtmlV79(meta.lv,st.maxLevelReached);

  if(s.mode==="pack"){
    html+="<div style='padding:8px 12px;border-radius:8px;background:#eff6ff;border:1px solid #93c5fd;font-size:0.83rem;color:#1e3a8a;margin-bottom:10px;'>"
      +"🎯 <b>Mục tiêu Level "+meta.lv+":</b> Cấu trúc <b>"+meta.recipe.NB+" NB + "+meta.recipe.TH+" TH + "+meta.recipe.VD+" VD</b> • Đạt từ <b>"+meta.minPass+"/"+s.pack.items.length+" câu đúng</b> để mở khóa <b>Level "+Math.min(10,meta.lv+1)+"</b>. Câu làm sai sẽ được luyện bù câu cùng dạng ngay sau khi nộp!"
      +"</div>";

    html+=s.pack.items.map(function(it,idx){
      return renderQuestionCardHtmlV79(it.q,idx,"v79p",s.submitted,s.userAnswers[idx],s.results[idx]);
    }).join("");

    if(!s.submitted){
      html+="<div style='display:flex;justify-content:flex-end;gap:8px;margin-top:12px;'>"
        +"<button type='button' class='btn btn-success' style='font-weight:800;' onclick='window.OTAP_V79.submitPack()'>✅ Nộp bài &amp; Kiểm tra Năng lực</button>"
        +"</div>";
    }else{
      const rightCnt=s.results.filter(Boolean).length;
      const totalCnt=s.pack.items.length;
      const passed=rightCnt>=meta.minPass;
      const wrongCount=totalCnt-rightCnt;

      html+="<div style='padding:12px 14px;border-radius:10px;background:"+(passed?"#ecfdf5":"#fffbeb")+";border:1.5px solid "+(passed?"#34d399":"#fbbf24")+";margin-top:10px;'>"
        +"<div style='font-size:0.96rem;font-weight:800;color:"+(passed?"#065f46":"#92400e")+";'>"
          +(passed
            ?("🎉 CHÚC MỪNG! Bạn đạt "+rightCnt+"/"+totalCnt+" câu — ĐÃ MỞ KHÓA LEVEL "+st.currentLevel+"/10 (Mức đạt cao nhất: Level "+st.maxLevelReached+"/10)!")
            :("📌 Bạn đạt "+rightCnt+"/"+totalCnt+" câu (cần ≥ "+meta.minPass+"/"+totalCnt+" để lên cấp). Đừng lo — hãy xem kỹ lời giải và luyện bù câu cùng dạng để nắm chắc kiến thức!"))
        +"</div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;'>"
          +(wrongCount>0&&s.remediationQueue.length>0
            ?("<button type='button' id='v79-btn-start-rem' class='btn btn-sm' style='background:#d97706;color:#fff;font-weight:800;' onclick='window.OTAP_V79.startRemediation()'>🛠️ Luyện bù "+s.remediationQueue.length+" câu cùng dạng (Vá lỗ hổng)</button>")
            :"")
          +"<button type='button' id='v79-btn-next-pack' class='btn btn-success btn-sm' style='font-weight:800;' onclick='window.OTAP_V79.nextPack()'>"
            +(passed?("🚀 Chinh phục Level "+st.currentLevel+"/10 tiếp theo"):"🔄 Làm gói mới ở Level "+st.currentLevel)
          +"</button>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V79.openEvidenceModal()'>📜 Xem Phiếu Minh chứng</button>"
        +"</div>"
      +"</div>";
    }
  }else if(s.mode==="remediation"){
    const curRem=s.remediationQueue[s.remIndex];
    if(!curRem){
      s.mode="pack";
      startMasterySessionV79(st.grade,st.scopeChapter);
      return;
    }
    html+="<div style='padding:10px 12px;border-radius:8px;background:#fff7ed;border:1.5px solid #fb923c;font-size:0.84rem;color:#9a3412;margin-bottom:10px;'>"
      +"🛠️ <b>VÒNG VÁ LỖ HỔNG ("+(s.remIndex+1)+"/"+s.remediationQueue.length+"):</b> Bạn vừa làm nhầm câu thuộc <b>"+escV79(getLessonNameV79(curRem.origQ.grade,curRem.origQ.lessonId,curRem.origQ.chapterId))+"</b>. Hãy làm câu <b>cùng dạng</b> dưới đây để khẳng định đã nắm vững kiến thức này!"
      +"</div>";

    html+=renderQuestionCardHtmlV79(curRem.remQ,0,"v79r",s.remSubmitted,s.remUserAns,s.remCorrect);

    if(!s.remSubmitted){
      html+="<div style='display:flex;justify-content:flex-end;gap:8px;margin-top:10px;'>"
        +"<button type='button' class='btn btn-success' style='font-weight:800;' onclick='window.OTAP_V79.submitRemediation()'>✅ Kiểm tra câu vá lỗ hổng</button>"
        +"</div>";
    }else{
      html+="<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:10px;'>"
        +"<div style='font-weight:800;color:"+(s.remCorrect?"#065f46":"#b91c1c")+";'>"
          +(s.remCorrect?"✅ Tuyệt vời! Bạn đã vá xong lỗ hổng kiến thức này!":"⚠️ Vẫn chưa chính xác — hãy đọc kỹ lời giải trên rồi thử thêm 1 câu cùng dạng nhé!")
        +"</div>"
        +"<div style='display:flex;gap:8px;'>"
          +(!s.remCorrect&&s.remRetryCount<1
            ?("<button type='button' class='btn btn-sm' style='background:#d97706;color:#fff;font-weight:700;' onclick='window.OTAP_V79.retryRemediation()'>🔄 Thử thêm 1 câu cùng dạng</button>")
            :"")
          +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V79.nextRemediationOrPack()'>"
            +(s.remIndex+1<s.remediationQueue.length?"➡ Sang câu vá tiếp theo":("🚀 Tiếp tục lên Level "+st.currentLevel+"/10"))
          +"</button>"
        +"</div>"
      +"</div>";
    }
  }

  body.innerHTML=html;
  modal.classList.remove("hidden");
  if(typeof global.renderMath==="function")global.renderMath();
}

function submitMasteryPackV79(){
  if(!_activeSession||_activeSession.submitted)return;
  const s=_activeSession;
  const st=s.state;
  const answers=collectPackAnswersFromDomV79(s.pack.items,"v79p");
  const results=s.pack.items.map(function(it,idx){return checkQuestionAnswerV79(it.q,answers[idx]);});
  const rightCnt=results.filter(Boolean).length;
  const passed=rightCnt>=s.pack.meta.minPass;

  s.submitted=true;
  s.userAnswers=answers;
  s.results=results;

  // Cập nhật thống kê & lịch sử minh chứng nhẹ
  st.totalPacks++;
  st.totalCorrect+=rightCnt;
  st.totalAnswered+=s.pack.items.length;
  s.pack.items.forEach(function(it){
    if(it.q&&it.q.id&&st.attemptedIds.indexOf(it.q.id)===-1)st.attemptedIds.push(it.q.id);
  });

  if(passed){
    st.maxLevelReached=Math.max(st.maxLevelReached,s.pack.meta.lv);
    st.currentLevel=Math.min(10,s.pack.meta.lv+1);
  }
  st.history.push({
    ts:new Date().toLocaleString("vi-VN"),
    lv:s.pack.meta.lv,
    right:rightCnt,
    total:s.pack.items.length,
    passed:passed
  });
  saveMasteryStateV79(st);

  // Xây dựng hàng chờ vá lỗ hổng cho các câu làm sai (tối đa 3 câu bù mỗi lượt)
  const excludeSet=new Set(st.attemptedIds);
  const remQueue=[];
  s.pack.items.forEach(function(it,idx){
    if(!results[idx]&&remQueue.length<3){
      const remQ=findRemediationQuestionV79(it.q,excludeSet);
      if(remQ){
        excludeSet.add(remQ.id);
        remQueue.push({origQ:it.q,remQ:remQ});
      }
    }
  });
  s.remediationQueue=remQueue;

  renderActiveMasterySessionV79();
  mountMasteryBannerInPracticePanelV79();

  // Chống cày mò: nếu chưa đạt thì khóa nút làm gói mới 4 giây để HS xem lời giải
  if(!passed){
    const nextBtn=document.getElementById("v79-btn-next-pack");
    if(nextBtn){
      let sec=4;
      nextBtn.disabled=true;
      const origTxt=nextBtn.textContent;
      nextBtn.textContent="📖 Hãy đọc lời giải ("+sec+"s)...";
      if(_cooldownTimer)clearInterval(_cooldownTimer);
      _cooldownTimer=setInterval(function(){
        sec--;
        if(sec<=0){
          clearInterval(_cooldownTimer);
          _cooldownTimer=null;
          nextBtn.disabled=false;
          nextBtn.textContent=origTxt;
        }else{
          nextBtn.textContent="📖 Hãy đọc lời giải ("+sec+"s)...";
        }
      },1000);
    }
  }
}

function startRemediationV79(){
  if(!_activeSession||!_activeSession.remediationQueue.length)return;
  _activeSession.mode="remediation";
  _activeSession.remIndex=0;
  _activeSession.remSubmitted=false;
  _activeSession.remUserAns=null;
  _activeSession.remCorrect=false;
  _activeSession.remRetryCount=0;
  renderActiveMasterySessionV79();
}

function submitRemediationV79(){
  if(!_activeSession||_activeSession.remSubmitted)return;
  const s=_activeSession;
  const cur=s.remediationQueue[s.remIndex];
  if(!cur)return;
  const ans=collectPackAnswersFromDomV79([cur.remQ],"v79r")[0];
  const ok=checkQuestionAnswerV79(cur.remQ,ans);
  s.remSubmitted=true;
  s.remUserAns=ans;
  s.remCorrect=ok;
  if(cur.remQ.id&&s.state.attemptedIds.indexOf(cur.remQ.id)===-1){
    s.state.attemptedIds.push(cur.remQ.id);
  }
  if(ok){
    s.state.remediatedCount++;
  }
  saveMasteryStateV79(s.state);
  renderActiveMasterySessionV79();
}

function retryRemediationV79(){
  if(!_activeSession)return;
  const s=_activeSession;
  const cur=s.remediationQueue[s.remIndex];
  if(!cur)return;
  const excludeSet=new Set(s.state.attemptedIds);
  const nextRem=findRemediationQuestionV79(cur.origQ,excludeSet);
  if(nextRem){
    cur.remQ=nextRem;
    s.remSubmitted=false;
    s.remUserAns=null;
    s.remCorrect=false;
    s.remRetryCount++;
    renderActiveMasterySessionV79();
  }else{
    nextRemediationOrPackV79();
  }
}

function nextRemediationOrPackV79(){
  if(!_activeSession)return;
  const s=_activeSession;
  if(s.remIndex+1<s.remediationQueue.length){
    s.remIndex++;
    s.remSubmitted=false;
    s.remUserAns=null;
    s.remCorrect=false;
    s.remRetryCount=0;
    renderActiveMasterySessionV79();
  }else{
    startMasterySessionV79(s.state.grade,s.state.scopeChapter);
  }
}

function nextMasteryPackV79(){
  if(!_activeSession)return;
  startMasterySessionV79(_activeSession.state.grade,_activeSession.state.scopeChapter);
}

/* =========================================================================
   4. PHIẾU MINH CHỨNG NĂNG LỰC (IN PDF / GỬI GOOGLE SHEETS CHO GV)
   ========================================================================= */
function openEvidenceModalV79(grade,scopeChapter){
  const g=String(grade||(_activeSession&&_activeSession.state.grade)||global.selectedFolderGrade||"12");
  const ch=String(scopeChapter||(_activeSession&&_activeSession.state.scopeChapter)||"ALL");
  const st=loadMasteryStateV79(g,ch);
  const u=global.currentUser||{name:"Học sinh",cls:"—"};
  const lvInfo=st.maxLevelReached>0?MASTERY_LEVELS[st.maxLevelReached-1]:null;
  const accPct=st.totalAnswered>0?Math.round((st.totalCorrect/st.totalAnswered)*100):0;

  const modal=ensureMasteryModalV79();
  const titleEl=document.getElementById("v79-modal-header-title");
  const body=document.getElementById("v79-modal-body");
  if(titleEl)titleEl.textContent="📜 HỒ SƠ MINH CHỨNG NĂNG LỰC HỌC TẬP (THÁP 10 CẤP)";

  const histRows=(st.history||[]).slice().reverse().map(function(h,i){
    return "<tr>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;text-align:center;'>"+(i+1)+"</td>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;'>"+escV79(h.ts)+"</td>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;text-align:center;font-weight:700;'>Level "+h.lv+"</td>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;text-align:center;'>"+h.right+"/"+h.total+"</td>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;text-align:center;color:"+(h.passed?"#059669":"#d97706")+";font-weight:700;'>"+(h.passed?"✅ Lên cấp":"🛠️ Cần vá")+"</td>"
    +"</tr>";
  }).join("");

  body.innerHTML=
    "<div id='v79-cert-print-area' style='padding:16px;border:2px solid #0f766e;border-radius:12px;background:#f0fdfa;'>"
      +"<div style='text-align:center;margin-bottom:10px;'>"
        +"<div style='font-size:0.82rem;font-weight:700;color:#0f766e;'>TRƯỜNG THPT AN PHÚ – TỔ TOÁN</div>"
        +"<div style='font-size:1.15rem;font-weight:900;color:#134e4a;margin:2px 0;'>PHIẾU MINH CHỨNG NĂNG LỰC TOÁN "+escV79(g)+"</div>"
      +"</div>"
      +"<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-bottom:10px;font-size:0.86rem;'>"
        +"<div style='background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #99f6e4;'><b>Học sinh:</b> "+escV79(u.name||"Khách")+"<br><b>Lớp:</b> "+escV79(u.cls||"—")+"</div>"
        +"<div style='background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #99f6e4;'><b>Cấp độ đạt được:</b> <span style='font-size:1.08rem;font-weight:900;color:#059669;'>Level "+st.maxLevelReached+"/10</span><br><small>"+(lvInfo?lvInfo.title:"Chưa hoàn thành Level 1")+"</small></div>"
        +"<div style='background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #99f6e4;'><b>Số lượt luyện:</b> "+st.totalPacks+" gói<br><b>Tỉ lệ chính xác:</b> "+accPct+"% ("+st.totalCorrect+"/"+st.totalAnswered+")</div>"
        +"<div style='background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #99f6e4;'><b>Lỗ hổng đã vá:</b> <b style='color:#0284c7;'>"+st.remediatedCount+" kỹ năng</b><br><b>Điểm quy đổi tham khảo:</b> "+st.maxLevelReached+",0/10</div>"
      +"</div>"
      +buildLevelLadderBarHtmlV79(st.currentLevel,st.maxLevelReached)
      +(histRows
        ?("<table style='width:100%;border-collapse:collapse;font-size:0.82rem;background:#fff;margin-top:8px;'>"
          +"<thead><tr style='background:#ccfbf1;'><th style='padding:6px;border:1px solid #cbd5e1;'>#</th><th style='padding:6px;border:1px solid #cbd5e1;'>Thời gian</th><th style='padding:6px;border:1px solid #cbd5e1;'>Cấp độ</th><th style='padding:6px;border:1px solid #cbd5e1;'>Kết quả</th><th style='padding:6px;border:1px solid #cbd5e1;'>Trạng thái</th></tr></thead>"
          +"<tbody>"+histRows+"</tbody></table>")
        :"<div style='text-align:center;color:#64748b;font-size:0.84rem;padding:10px;'>Chưa có lượt luyện nào. Hãy bấm Vào luyện để bắt đầu chinh phục Level 1!</div>")
    +"</div>"
    +"<div style='display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:12px;'>"
      +"<button type='button' class='btn btn-outline btn-sm' onclick='window.print()'>🖨️ In / Lưu PDF Minh chứng</button>"
      +"<button type='button' class='btn btn-success btn-sm' onclick=\"window.OTAP_V79.startSession('"+g+"','"+ch+"')\">🚀 Tiếp tục luyện Level "+st.currentLevel+"</button>"
    +"</div>";
  modal.classList.remove("hidden");
}

function closeMasteryModalV79(){
  const m=document.getElementById("v79-mastery-modal");
  if(m)m.classList.add("hidden");
  if(_cooldownTimer){clearInterval(_cooldownTimer);_cooldownTimer=null;}
}

/* =========================================================================
   5. GẮN THẺ "🏆 THÁP NĂNG LỰC 10 CẤP" VÀO ĐẦU TAB ÔN LUYỆN
   ========================================================================= */
function mountMasteryBannerInPracticePanelV79(){
  const panel=document.getElementById("panel-practice");
  if(!panel||panel.classList.contains("hidden"))return;
  const g=String(global.selectedFolderGrade||"12");
  const chapters=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
  const old=document.getElementById("v79-practice-mastery-card");
  if(old)old.remove();

  const st=loadMasteryStateV79(g,"ALL");
  const card=document.createElement("div");
  card.id="v79-practice-mastery-card";
  card.className="card";
  card.style.cssText="margin-bottom:12px;padding:14px 18px;background:linear-gradient(135deg,#ecfdf5,#eff6ff);border:1.5px solid #34d399;";

  const chOpts="<option value='ALL'>📚 Toàn bộ Khối "+g+" (tất cả chương)</option>"
    +chapters.map(function(c){return "<option value='"+escV79(c.id)+"'>📂 "+escV79(c.title)+"</option>";}).join("");

  card.innerHTML=
    "<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;'>"
      +"<div style='flex:1;min-width:260px;'>"
        +"<div style='font-size:1rem;font-weight:900;color:#065f46;'>🏆 THÁP NĂNG LỰC 10 CẤP — HỌC CÓ KIỂM SOÁT (LEVEL 1 → 10)</div>"
        +"<div style='font-size:0.82rem;color:#334155;margin-top:2px;'>Làm gói 5 câu tăng dần <b>NB → TH → VD</b> • Sai câu nào <b>tự rút câu cùng dạng</b> để vá lỗ hổng • Đạt <b>Level "+st.maxLevelReached+"/10</b> (đã vá <b>"+st.remediatedCount+"</b> lỗ hổng).</div>"
      +"</div>"
      +"<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;'>"
        +"<select id='v79-scope-ch-sel' style='max-width:230px;padding:5px 8px;border:1px solid #6ee7b7;border-radius:7px;font-size:0.81rem;font-weight:700;background:#fff;'>"+chOpts+"</select>"
        +"<button type='button' class='btn btn-success btn-sm' style='font-weight:800;' onclick=\"window.OTAP_V79.startSession('"+g+"', document.getElementById('v79-scope-ch-sel').value)\">🚀 Luyện Level "+st.currentLevel+"/10</button>"
        +"<button type='button' class='btn btn-outline btn-sm' onclick=\"window.OTAP_V79.openEvidenceModal('"+g+"', document.getElementById('v79-scope-ch-sel').value)\">📜 Phiếu Minh chứng</button>"
      +"</div>"
    +"</div>"
    +buildLevelLadderBarHtmlV79(st.currentLevel,st.maxLevelReached);

  panel.prepend(card);
}

function installV79Hooks(){
  if(typeof global.renderPracticePanel==="function"&&!global.renderPracticePanel._v79Wrapped){
    const origPrac=global.renderPracticePanel;
    const wrappedPrac=function(){
      const r=origPrac.apply(this,arguments);
      setTimeout(mountMasteryBannerInPracticePanelV79,30);
      return r;
    };
    wrappedPrac._v79Wrapped=true;
    global.renderPracticePanel=wrappedPrac;
  }
}

installV79Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV79Hooks();
    mountMasteryBannerInPracticePanelV79();
  });
}else{
  mountMasteryBannerInPracticePanelV79();
}

global.OTAP_V79={
  version:"79.0-adaptive-mastery-ladder",
  startSession:startMasterySessionV79,
  submitPack:submitMasteryPackV79,
  startRemediation:startRemediationV79,
  submitRemediation:submitRemediationV79,
  retryRemediation:retryRemediationV79,
  nextRemediationOrPack:nextRemediationOrPackV79,
  nextPack:nextMasteryPackV79,
  openEvidenceModal:openEvidenceModalV79,
  closeModal:closeMasteryModalV79
};
})(window);
