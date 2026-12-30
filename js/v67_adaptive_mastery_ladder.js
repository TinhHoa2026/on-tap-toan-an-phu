(function(global){
"use strict";

/* =========================================================================
   V81 — THÁP NĂNG LỰC 10 CẤP ĐỦ 3 KHỐI (10 – 11 – 12) & 4 CHẾ ĐỘ LUYỆN TẬP
   1. Sửa triệt để lỗi nhận sai Khối (đọc chính xác Toán 10 / 11 / 12 từ
      openGradeFolder & breadcrumb #bc-grade-name thay vì rơi về Khối 12).
   2. Hỗ trợ đủ 4 chế độ trên cùng Tháp Năng Lực 10 Cấp:
      • 📄 Theo Bài học (5 câu/level, đạt ≥ 4/5 lên cấp)
      • 📂 Theo Chương (5 câu/level, đạt ≥ 4/5 lên cấp)
      • 📅 Theo Học kì (HK1 / HK2 — chuẩn 3 dạng thức MCQ + ĐS + TLN,
        tăng dần từ 8 → 10 → 12 → 16 → 22 câu, chấm thang điểm Bộ GD&ĐT)
      • 🎓 Theo Tốt nghiệp THPT (tổng hợp 12 + liên thông 10/11, chuẩn 3
        dạng thức 8 → 12 → 16 → 18 → 22 câu, chấm thang điểm ĐS 10/25/50/100%)
   3. Vòng Vá Lỗ Hổng tự động rút câu cùng bài/dạng khi làm sai + Phiếu Minh chứng.
   ========================================================================= */

let _lastOpenedGradeV81="";
let _activeSession=null;
let _cooldownTimer=null;

const SEMESTER_CHAPTERS={
  "10":{
    hk1:["T10_C1","T10_C2","T10_C3","T10_C4","T10_C5"],
    hk2:["T10_C6","T10_C7","T10_C8","T10_C9"]
  },
  "11":{
    hk1:["T11_C1","T11_C2","T11_C3","T11_C4","T11_C5"],
    hk2:["T11_C6","T11_C7","T11_C8","T11_C9"]
  },
  "12":{
    hk1:["T12_C1","T12_C2","T12_C3"],
    hk2:["T12_C4","T12_C5","T12_C6"]
  }
};

// Công thức 10 Level cho chế độ Theo Bài / Theo Chương (gói 5 câu)
const UNIT_LEVELS=[
  {lv:1, title:"Khởi động nền tảng",  recipe:{NB:5,TH:0,VD:0}, minPass:4},
  {lv:2, title:"Nền tảng vững chắc",  recipe:{NB:4,TH:1,VD:0}, minPass:4},
  {lv:3, title:"Đọc hiểu sơ cấp",     recipe:{NB:3,TH:2,VD:0}, minPass:4},
  {lv:4, title:"Biến đổi cơ bản",     recipe:{NB:2,TH:3,VD:0}, minPass:4},
  {lv:5, title:"Liên kết kiến thức",  recipe:{NB:2,TH:2,VD:1}, minPass:4},
  {lv:6, title:"Xử lý chuẩn xác",     recipe:{NB:1,TH:3,VD:1}, minPass:4},
  {lv:7, title:"Vận dụng ổn định",    recipe:{NB:1,TH:2,VD:2}, minPass:4},
  {lv:8, title:"Vận dụng nâng cao",   recipe:{NB:1,TH:1,VD:3}, minPass:4},
  {lv:9, title:"Làm chủ chuyên đề",   recipe:{NB:2,TH:0,VD:3}, minPass:4},
  {lv:10,title:"Chốt chéo toàn diện", recipe:{NB:0,TH:1,VD:4}, minPass:4}
];

// Công thức 10 Level chuẩn 3 Dạng thức (MCQ + ĐS + TLN) cho Học kì & Tốt nghiệp
const EXAM3P_LEVELS=[
  {lv:1, title:"Khởi động 3 phần",     mcq:{NB:5,TH:1,VD:0}, tf:{NB:1,TH:0,VD:0}, short:{NB:1,TH:0,VD:0}, passScore:7.5, minShort:0},
  {lv:2, title:"Nền tảng 3 phần",      mcq:{NB:4,TH:2,VD:0}, tf:{NB:1,TH:0,VD:0}, short:{NB:0,TH:1,VD:0}, passScore:7.5, minShort:0},
  {lv:3, title:"Củng cố Học kì/TN",    mcq:{NB:3,TH:3,VD:0}, tf:{NB:1,TH:1,VD:0}, short:{NB:0,TH:2,VD:0}, passScore:7.5, minShort:1},
  {lv:4, title:"Thông hiểu chuẩn",     mcq:{NB:2,TH:3,VD:1}, tf:{NB:1,TH:1,VD:0}, short:{NB:0,TH:1,VD:1}, passScore:7.5, minShort:1},
  {lv:5, title:"Tăng tốc 12 câu",      mcq:{NB:3,TH:4,VD:1}, tf:{NB:0,TH:2,VD:0}, short:{NB:0,TH:1,VD:1}, passScore:8.0, minShort:1},
  {lv:6, title:"Vận dụng 12 câu",      mcq:{NB:2,TH:4,VD:2}, tf:{NB:0,TH:1,VD:1}, short:{NB:0,TH:0,VD:2}, passScore:8.0, minShort:1},
  {lv:7, title:"Mô phỏng 16 câu",      mcq:{NB:3,TH:5,VD:2}, tf:{NB:1,TH:1,VD:1}, short:{NB:0,TH:1,VD:2}, passScore:8.0, minShort:2},
  {lv:8, title:"Chuyên sâu 16 câu",    mcq:{NB:2,TH:5,VD:3}, tf:{NB:0,TH:2,VD:1}, short:{NB:0,TH:0,VD:3}, passScore:8.0, minShort:2},
  {lv:9, title:"Đề chuẩn 22 câu (A)",  mcq:{NB:4,TH:5,VD:3}, tf:{NB:1,TH:2,VD:1}, short:{NB:0,TH:2,VD:4}, passScore:8.0, minShort:4},
  {lv:10,title:"Chốt chéo 22 câu (B)", mcq:{NB:3,TH:5,VD:4}, tf:{NB:1,TH:1,VD:2}, short:{NB:0,TH:1,VD:5}, passScore:8.5, minShort:4}
];

function escV81(s){
  return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function getActiveGradeV81(){
  const bc=document.getElementById("bc-grade-name");
  if(bc){
    const m=(bc.textContent||"").match(/\b(10|11|12)\b/);
    if(m)return m[1];
  }
  if(_lastOpenedGradeV81)return _lastOpenedGradeV81;
  if(global.selectedFolderGrade)return String(global.selectedFolderGrade);
  return "12";
}

function getUserStorageKeyV81(grade,modeKey,targetId){
  const u=global.currentUser||{};
  const who=String(u.email||u.accountCode||u.name||"guest").trim().toLowerCase().replace(/[^a-z0-9_@.-]/g,"_");
  return "OTAP_MASTERY_V81_"+who+"_G"+String(grade||"12")+"_"+String(modeKey||"chapter")+"_"+String(targetId||"ALL");
}

function loadMasteryStateV81(grade,modeKey,targetId){
  const key=getUserStorageKeyV81(grade,modeKey,targetId);
  try{
    const raw=JSON.parse(localStorage.getItem(key)||"null");
    if(raw&&typeof raw==="object"){
      return Object.assign({
        grade:String(grade||"12"),
        modeKey:String(modeKey||"chapter"),
        targetId:String(targetId||"ALL"),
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
    modeKey:String(modeKey||"chapter"),
    targetId:String(targetId||"ALL"),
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

function saveMasteryStateV81(st){
  if(!st)return;
  st.attemptedIds=Array.isArray(st.attemptedIds)?st.attemptedIds.slice(-400):[];
  st.history=Array.isArray(st.history)?st.history.slice(-20):[];
  st.updatedAt=new Date().toLocaleString("vi-VN");
  try{localStorage.setItem(getUserStorageKeyV81(st.grade,st.modeKey,st.targetId),JSON.stringify(st));}catch(_){}
}

function normalizeLevelV81(q){
  const lv=String((q&&q.level)||"").toUpperCase().trim();
  if(lv==="NB"||lv==="TH"||lv==="VD")return lv;
  if(lv==="VDC")return "VD";
  if(q&&q.type==="tf"){const _tfl=String(q.level||"").toUpperCase().trim();return (_tfl==="NB"||_tfl==="TH"||_tfl==="VD")?_tfl:(_tfl==="VDC"?"VD":"TH");}
  if(q&&q.type==="short")return "VD";
  return "TH";
}

function getSafeMcqAnswerIdxV93(q){
  if(!q||!Array.isArray(q.options)||q.options.length<2)return -1;
  if(global.OTAP_V93&&typeof global.OTAP_V93.resolveVerifiedMcqAnswer==="function"){
    return global.OTAP_V93.resolveVerifiedMcqAnswer(q,true).index;
  }
  if(typeof q.answer==="number"&&isFinite(q.answer)&&q.answer>=0&&q.answer<q.options.length)return Math.round(q.answer);
  const s=String(q.answer==null?"":q.answer).trim().toUpperCase();
  if(/^[0-3]$/.test(s))return parseInt(s,10);
  if(/^[A-D]$/.test(s))return "ABCD".indexOf(s);
  return -1;
}

function getSafeBoolV93(v){
  if(global.OTAP_V93&&typeof global.OTAP_V93.parseStrictBool==="function")return global.OTAP_V93.parseStrictBool(v);
  if(typeof v==="boolean")return v;
  const s=String(v==null?"":v).trim().toLowerCase();
  return s==="true"||s==="1"||s==="đúng"||s==="dung"||s==="đ";
}

function isAutoGradableV81(q){
  if(!q||typeof q!=="object"||!q.id||!q.q)return false;
  if(global.OTAP_V95&&typeof global.OTAP_V95.isQuestionQuarantinedFromMastery==="function"){
    if(global.OTAP_V95.isQuestionQuarantinedFromMastery(q))return false;
  }
  if(q.type==="mcq"){
    if(!Array.isArray(q.options)||q.options.length<2)return false;
    return getSafeMcqAnswerIdxV93(q)>=0;
  }
  if(q.type==="tf")return Array.isArray(q.statements)&&q.statements.length>=4;
  if(q.type==="short"){
    if(global.OTAP_V93&&typeof global.OTAP_V93.resolveVerifiedShortAnswer==="function"){
      global.OTAP_V93.resolveVerifiedShortAnswer(q,true);
    }
    return String(q.answer==null?"":q.answer).trim().length>0;
  }
  return false;
}

/* V95: Đóng gói câu hỏi với bản đồ trộn phương án bất biến (optMap) để
   khi xáo trộn A/B/C/D cho học sinh thi KHÔNG BAO GIỜ lệch đáp án đúng! */
function prepareMasteryItemV95(q,shouldShuffleMcq){
  if(!q)return null;
  if(q.type==="mcq"&&Array.isArray(q.options)&&q.options.length>=2){
    const res=(global.OTAP_V93&&typeof global.OTAP_V93.resolveVerifiedMcqAnswer==="function")
      ?global.OTAP_V93.resolveVerifiedMcqAnswer(q,true)
      :{index:getSafeMcqAnswerIdxV93(q),multiCorrectIndices:[]};
    const rightOrigIdx=res.index>=0?res.index:0;
    const multiSet=new Set(Array.isArray(res.multiCorrectIndices)?res.multiCorrectIndices:[]);
    multiSet.add(rightOrigIdx);
    const baseMap=q.options.map(function(optTxt,oIdx){
      return {
        origIdx:oIdx,
        text:optTxt,
        isCorrect:multiSet.has(oIdx),
        isPrimaryCorrect:oIdx===rightOrigIdx
      };
    });
    const optMap=shouldShuffleMcq!==false?shuffleV81(baseMap):baseMap;
    return {q:q,section:"mcq",optMap:optMap,origCorrectIdx:rightOrigIdx};
  }
  if(q.type==="tf"&&Array.isArray(q.statements)){
    if(global.OTAP_V93&&typeof global.OTAP_V93.reconcileTfStatementsWithSolution==="function"){
      global.OTAP_V93.reconcileTfStatementsWithSolution(q,true);
    }
    return {q:q,section:"tf"};
  }
  if(q.type==="short"){
    if(global.OTAP_V93&&typeof global.OTAP_V93.resolveVerifiedShortAnswer==="function"){
      global.OTAP_V93.resolveVerifiedShortAnswer(q,true);
    }
    return {q:q,section:"short"};
  }
  return {q:q,section:q.type};
}

function shuffleV81(arr){
  const a=arr.slice();
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    const t=a[i];a[i]=a[j];a[j]=t;
  }
  return a;
}

function getLessonNameV81(grade,lessonId,chapterId){
  if(typeof global.otapGetLessonDisplayName==="function"){
    try{return global.otapGetLessonDisplayName(grade,lessonId,chapterId);}catch(_){}
  }
  return String(lessonId||chapterId||("Toán "+grade));
}

function isExam3PartModeV81(modeKey){
  return modeKey==="hk1"||modeKey==="hk2"||modeKey==="tot_nghiep";
}

function getModeDisplayLabelV81(grade,modeKey,targetId){
  if(modeKey==="hk1")return "Học kì 1 – Toán "+grade+" (3 dạng thức)";
  if(modeKey==="hk2")return "Học kì 2 – Toán "+grade+" (3 dạng thức)";
  if(modeKey==="tot_nghiep")return "Ôn Tốt nghiệp THPT (3 dạng thức)";
  if(modeKey==="lesson")return "Theo Bài: "+getLessonNameV81(grade,targetId,"");
  if(targetId&&targetId!=="ALL")return "Theo Chương: "+getLessonNameV81(grade,"",targetId);
  return "Toàn Khối "+grade;
}

/* =========================================================================
   1. BỘ RÚT CÂU HỎI CHO CẢ 4 CHẾ ĐỘ (THEO BÀI / CHƯƠNG / HỌC KÌ / TỐT NGHIỆP)
   ========================================================================= */
function getScopedPoolV81(grade,modeKey,targetId){
  const g=String(grade||"12");
  const all=(global.ALL_QUESTIONS||[]).filter(isAutoGradableV81);

  if(modeKey==="tot_nghiep"){
    // Tốt nghiệp THPT: ưu tiên toàn bộ Toán 12 + liên thông Toán 10/11
    return all;
  }
  const gradePool=all.filter(function(q){return String(q.grade)===g;});
  if(modeKey==="hk1"||modeKey==="hk2"){
    const allowed=(SEMESTER_CHAPTERS[g]&&SEMESTER_CHAPTERS[g][modeKey])||[];
    if(allowed.length){
      const set=new Set(allowed);
      const sub=gradePool.filter(function(q){return set.has(q.chapterId);});
      if(sub.length>=6)return sub;
    }
    return gradePool;
  }
  if(modeKey==="lesson"&&targetId&&targetId!=="ALL"){
    const sub=gradePool.filter(function(q){return q.lessonId===targetId;});
    return sub.length>0?sub:gradePool;
  }
  if(modeKey==="chapter"&&targetId&&targetId!=="ALL"){
    const sub=gradePool.filter(function(q){return q.chapterId===targetId;});
    return sub.length>0?sub:gradePool;
  }
  return gradePool;
}

function buildMasteryPackV81(grade,modeKey,targetId,levelNum,attemptedIds){
  const g=String(grade||"12");
  const seenSet=new Set(Array.isArray(attemptedIds)?attemptedIds:[]);
  const scopedPool=getScopedPoolV81(g,modeKey,targetId);
  const fallbackGradePool=(global.ALL_QUESTIONS||[]).filter(function(q){
    return isAutoGradableV81(q)&&(modeKey==="tot_nghiep"||String(q.grade)===g);
  });

  const picked=[];
  const pickedIds=new Set();

  function pickTyped(qType,targetLv,needCount){
    if(needCount<=0)return;
    const adjOrder=targetLv==="NB"?["TH","VD"]:(targetLv==="VD"?["TH","NB"]:["NB","VD"]);
    const isTn=(modeKey==="tot_nghiep");
    const tiers=[
      function(q){return (!isTn||String(q.grade)==="12")&&(!qType||q.type===qType)&&(!targetLv||normalizeLevelV81(q)===targetLv)&&!seenSet.has(q.id);},
      function(q){return (!qType||q.type===qType)&&(!targetLv||normalizeLevelV81(q)===targetLv)&&!seenSet.has(q.id);},
      function(q){return (!qType||q.type===qType)&&(!targetLv||normalizeLevelV81(q)===adjOrder[0])&&!seenSet.has(q.id);},
      function(q){return (!qType||q.type===qType)&&!seenSet.has(q.id);},
      function(q){return (!qType||q.type===qType);}
    ];
    let got=0;
    const poolsToTry=[scopedPool,fallbackGradePool];
    for(let pIdx=0;pIdx<poolsToTry.length&&got<needCount;pIdx++){
      const pool=poolsToTry[pIdx];
      for(let t=0;t<tiers.length&&got<needCount;t++){
        const cands=shuffleV81(pool.filter(function(q){return !pickedIds.has(q.id)&&tiers[t](q);}));
        for(let i=0;i<cands.length&&got<needCount;i++){
          const q=cands[i];
          pickedIds.add(q.id);
          picked.push(prepareMasteryItemV95(q,true));
          got++;
        }
      }
    }
  }

  if(isExam3PartModeV81(modeKey)){
    const meta=EXAM3P_LEVELS[Math.max(0,Math.min(9,(levelNum||1)-1))];
    // Phần I: Trắc nghiệm nhiều lựa chọn
    pickTyped("mcq","NB",meta.mcq.NB);
    pickTyped("mcq","TH",meta.mcq.TH);
    pickTyped("mcq","VD",meta.mcq.VD);
    // Phần II: Đúng / Sai (phân tầng chuẩn NB: 4 NB | TH: 2NB+2TH | VD: 2NB+1TH+1VD)
    if(typeof meta.tf==="object"&&meta.tf){
      pickTyped("tf","NB",meta.tf.NB||0);
      pickTyped("tf","TH",meta.tf.TH||0);
      pickTyped("tf","VD",meta.tf.VD||0);
    }else{
      pickTyped("tf","",Number(meta.tf)||1);
    }
    // Phần III: Trả lời ngắn
    pickTyped("short","NB",meta.short.NB);
    pickTyped("short","TH",meta.short.TH);
    pickTyped("short","VD",meta.short.VD);
    return {is3Part:true,meta:meta,items:picked};
  }else{
    const meta=UNIT_LEVELS[Math.max(0,Math.min(9,(levelNum||1)-1))];
    pickTyped("","NB",meta.recipe.NB);
    pickTyped("","TH",meta.recipe.TH);
    pickTyped("","VD",meta.recipe.VD);
    return {is3Part:false,meta:meta,items:picked};
  }
}

function findRemediationQuestionV81(wrongQ,excludeIdsSet){
  if(!wrongQ)return null;
  const g=String(wrongQ.grade||"12");
  const pool=(global.ALL_QUESTIONS||[]).filter(function(q){
    return q&&String(q.grade)===g&&isAutoGradableV81(q)&&!excludeIdsSet.has(q.id);
  });
  const targetLv=normalizeLevelV81(wrongQ);
  const tiers=[
    function(q){return q.lessonId===wrongQ.lessonId&&normalizeLevelV81(q)===targetLv&&q.type===wrongQ.type;},
    function(q){return q.lessonId===wrongQ.lessonId&&normalizeLevelV81(q)===targetLv;},
    function(q){return q.lessonId===wrongQ.lessonId;},
    function(q){return q.chapterId===wrongQ.chapterId&&normalizeLevelV81(q)===targetLv;},
    function(q){return q.chapterId===wrongQ.chapterId;}
  ];
  for(let t=0;t<tiers.length;t++){
    const cands=shuffleV81(pool.filter(tiers[t]));
    if(cands.length>0)return cands[0];
  }
  return null;
}

/* =========================================================================
   2. CHẤM ĐIỂM CHUẨN BỘ GD&ĐT (HỖ TRỢ ĐIỂM THÀNH PHẦN 10/25/50/100% CHO ĐS)
   ========================================================================= */
function normShortV81(val){
  return String(val||"").trim().replace(/\s+/g,"").replace(/,/g,".").toLowerCase();
}

function gradeSingleQuestionV81(itemOrQ,userAns){
  const item=(itemOrQ&&itemOrQ.q)?itemOrQ:{q:itemOrQ};
  const q=item.q;
  if(!q)return {fullCorrect:false,ratio:0,rightSub:0};
  if(q.type==="mcq"){
    const uIdx=(userAns!==null&&userAns!==undefined&&userAns!==""&&!isNaN(Number(userAns)))?Number(userAns):-1;
    if(Array.isArray(item.optMap)&&item.optMap.length>=2){
      const primaryDispIdx=item.optMap.findIndex(function(o){return o&&o.isPrimaryCorrect;});
      const verifiedDispIdx=primaryDispIdx>=0?primaryDispIdx:item.optMap.findIndex(function(o){return o&&o.isCorrect;});
      const ok=Boolean(uIdx>=0&&item.optMap[uIdx]&&item.optMap[uIdx].isCorrect);
      return {fullCorrect:ok,ratio:ok?1:0,verifiedAnsIdx:verifiedDispIdx>=0?verifiedDispIdx:0};
    }
    const rightIdx=getSafeMcqAnswerIdxV93(q);
    const ok=(uIdx>=0&&rightIdx>=0&&uIdx===rightIdx);
    return {fullCorrect:ok,ratio:ok?1:0,verifiedAnsIdx:rightIdx};
  }
  if(q.type==="short"){
    if(global.OTAP_V93&&typeof global.OTAP_V93.isShortAnswerEquivalent==="function"){
      const ok=global.OTAP_V93.isShortAnswerEquivalent(userAns,q.answer,q.q);
      return {fullCorrect:ok,ratio:ok?1:0};
    }
    const u=normShortV81(userAns),a=normShortV81(q.answer);
    if(!u||!a)return {fullCorrect:false,ratio:0};
    let ok=(u===a);
    if(!ok){
      const un=parseFloat(u),an=parseFloat(a);
      ok=isFinite(un)&&isFinite(an)&&Math.abs(un-an)<1e-3;
    }
    return {fullCorrect:ok,ratio:ok?1:0};
  }
  if(q.type==="tf"&&Array.isArray(q.statements)){
    if(!Array.isArray(userAns))return {fullCorrect:false,ratio:0,rightSub:0};
    let rightSub=0;
    for(let i=0;i<Math.min(4,q.statements.length);i++){
      const keyBool=getSafeBoolV93(q.statements[i]&&q.statements[i].correct);
      if(userAns[i]!==null&&userAns[i]!==undefined&&Boolean(userAns[i])===keyBool){
        rightSub++;
      }
    }
    // Quy chế TN THPT 2025-2026: 1 ý=10%, 2 ý=25%, 3 ý=50%, 4 ý=100%
    const ratioMap=[0,0.1,0.25,0.5,1.0];
    return {fullCorrect:rightSub===4,ratio:ratioMap[rightSub]||0,rightSub:rightSub};
  }
  return {fullCorrect:false,ratio:0,rightSub:0};
}

function computePackEvaluationV81(pack,gradedResults){
  if(!pack.is3Part){
    const rightCnt=gradedResults.filter(function(r){return r.fullCorrect;}).length;
    const passed=rightCnt>=pack.meta.minPass;
    const score10=pack.items.length?Math.round((rightCnt/pack.items.length)*100)/10:0;
    return {passed:passed,rightCnt:rightCnt,totalCnt:pack.items.length,score10:score10,shortRight:0,shortTotal:0};
  }
  // Chế độ 3 dạng thức: trọng số chuẩn Bộ GD&ĐT (MCQ: 0.25, ĐS: 1.0, Short: 0.5) quy đổi về thang 10
  let maxPts=0,gotPts=0,shortRight=0,shortTotal=0,rightCnt=0;
  pack.items.forEach(function(it,idx){
    const q=it.q;
    const gr=gradedResults[idx]||{fullCorrect:false,ratio:0};
    const w=(q.type==="tf")?1.0:(q.type==="short"?0.5:0.25);
    maxPts+=w;
    gotPts+=w*gr.ratio;
    if(gr.fullCorrect)rightCnt++;
    if(q.type==="short"){
      shortTotal++;
      if(gr.fullCorrect)shortRight++;
    }
  });
  const score10=maxPts>0?Math.round((gotPts/maxPts)*100)/10:0;
  const needShort=Math.min(shortTotal,pack.meta.minShort||0);
  const passed=(score10>=pack.meta.passScore)&&(shortRight>=needShort);
  return {
    passed:passed,
    rightCnt:rightCnt,
    totalCnt:pack.items.length,
    score10:score10,
    shortRight:shortRight,
    shortTotal:shortTotal,
    needShort:needShort
  };
}

/* =========================================================================
   3. GIAO DIỆN MODAL THÁP NĂNG LỰC (HỖ TRỢ ĐỦ 3 PHẦN + VÁ LỖ HỔNG + MINH CHỨNG)
   ========================================================================= */
function ensureModalV81(){
  let modal=document.getElementById("v79-mastery-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v79-mastery-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1400";
    modal.innerHTML=
      "<div class='modal-box' style='max-width:880px;width:96vw;max-height:90vh;overflow-y:auto;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;'>"
          +"<div id='v79-modal-header-title' style='font-size:1.02rem;font-weight:800;color:#0f766e;'>🏆 THÁP NĂNG LỰC 10 CẤP</div>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V79.closeModal()'>✖ Đóng</button>"
        +"</div>"
        +"<div id='v79-modal-body'></div>"
      +"</div>";
    document.body.appendChild(modal);
  }
  return modal;
}

function buildLadderBarHtmlV81(curLv,maxLv,is3Part){
  const list=is3Part?EXAM3P_LEVELS:UNIT_LEVELS;
  return "<div style='display:grid;grid-template-columns:repeat(10,1fr);gap:4px;margin:8px 0 12px;'>"
    +list.map(function(m){
      const passed=m.lv<=maxLv;
      const isCur=m.lv===curLv;
      const bg=passed?"#10b981":(isCur?"#2563eb":"#e2e8f0");
      const fg=(passed||isCur)?"#fff":"#475569";
      const border=isCur?"2px solid #1e3a8a":"1px solid transparent";
      return "<div title='Level "+m.lv+": "+m.title+"' style='text-align:center;padding:5px 2px;border-radius:6px;font-size:0.74rem;font-weight:800;background:"+bg+";color:"+fg+";border:"+border+";'>L"+m.lv+"</div>";
    }).join("")
    +"</div>";
}

function renderQuestionCardV81(itemOrQ,idx,prefixId,submitted,userAns,gr){
  const item=(itemOrQ&&itemOrQ.q)?itemOrQ:{q:itemOrQ};
  const q=item.q;
  const lv=normalizeLevelV81(q);
  const isOk=Boolean(gr&&gr.fullCorrect);
  const borderCol=submitted?(isOk?"#10b981":"#ef4444"):"#cbd5e1";
  const bgCol=submitted?(isOk?"#f0fdf4":"#fef2f2"):"#fff";
  let inputHtml="";
  let verifiedDispLetter="";

  if(q.type==="mcq"){
    const optList=Array.isArray(item.optMap)&&item.optMap.length>=2
      ?item.optMap
      :(q.options||[]).map(function(o,oi){return {origIdx:oi,text:o,isCorrect:oi===getSafeMcqAnswerIdxV93(q),isPrimaryCorrect:oi===getSafeMcqAnswerIdxV93(q)};});
    const verifiedAnsIdx=(gr&&typeof gr.verifiedAnsIdx==="number"&&gr.verifiedAnsIdx>=0)
      ?gr.verifiedAnsIdx
      :Math.max(0,optList.findIndex(function(o){return o&&o.isPrimaryCorrect;}));
    verifiedDispLetter="ABCD"[verifiedAnsIdx]||"A";

    inputHtml="<div style='display:grid;gap:6px;margin-top:8px;'>"
      +optList.map(function(optObj,oIdx){
        const rawOpt=optObj&&optObj.text!==undefined?optObj.text:optObj;
        const cleanOpt=(global.OTAP_V93&&typeof global.OTAP_V93.cleanOptionPrefix==="function")?global.OTAP_V93.cleanOptionPrefix(rawOpt):rawOpt;
        const isChecked=(userAns!==null&&userAns!==undefined&&userAns!==""&&Number(userAns)===oIdx);
        const checked=isChecked?"checked":"";
        const isRightOpt=submitted&&(Boolean(optObj&&optObj.isCorrect)||verifiedAnsIdx===oIdx);
        const optBg=isRightOpt?"#dcfce7":(submitted&&isChecked&&!isRightOpt?"#fee2e2":"#f8fafc");
        return "<label style='display:flex;align-items:flex-start;gap:8px;padding:7px 10px;border:1px solid #cbd5e1;border-radius:7px;background:"+optBg+";cursor:pointer;'>"
          +"<input type='radio' name='"+prefixId+"_q_"+idx+"' value='"+oIdx+"' "+checked+(submitted?" disabled":"")+">"
          +"<span><b>"+"ABCD"[oIdx]+".</b> "+cleanOpt+"</span>"
        +"</label>";
      }).join("")
      +"</div>";
  }else if(q.type==="tf"){
    inputHtml="<div style='display:grid;gap:6px;margin-top:8px;'>"
      +(q.statements||[]).slice(0,4).map(function(st,sIdx){
        const curVal=Array.isArray(userAns)?userAns[sIdx]:null;
        const stCorrectBool=getSafeBoolV93(st&&st.correct);
        const okMark=submitted?(curVal!==null&&curVal!==undefined&&Boolean(curVal)===stCorrectBool?" ✅":" ❌ (Đáp án: "+(stCorrectBool?"Đúng":"Sai")+")"):"";
        return "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;border:1px solid #cbd5e1;border-radius:7px;background:#f8fafc;'>"
          +"<div style='flex:1;min-width:220px;'><b>"+"abcd"[sIdx]+")</b> "+(st&&st.text||"")+okMark+"</div>"
          +"<div style='display:flex;gap:8px;font-weight:700;font-size:0.84rem;'>"
            +"<label style='cursor:pointer;'><input type='radio' name='"+prefixId+"_tf_"+idx+"_"+sIdx+"' value='true' "+(curVal===true?"checked":"")+(submitted?" disabled":"")+"> Đúng</label>"
            +"<label style='cursor:pointer;'><input type='radio' name='"+prefixId+"_tf_"+idx+"_"+sIdx+"' value='false' "+(curVal===false?"checked":"")+(submitted?" disabled":"")+"> Sai</label>"
          +"</div>"
        +"</div>";
      }).join("")
      +"</div>";
  }else{
    inputHtml="<div style='margin-top:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;'>"
      +"<input type='text' id='"+prefixId+"_short_"+idx+"' value='"+escV81(userAns||"")+"' placeholder='Nhập đáp số (VD: 12,5)...' "+(submitted?"disabled":"")+" style='max-width:220px;padding:7px 10px;border:1.5px solid #94a3b8;border-radius:7px;font-weight:700;'>"
      +(submitted?("<span style='font-weight:800;color:#059669;'>Đáp án chuẩn: "+escV81(q.answer)+"</span>"):"")
      +"</div>";
  }

  let solHtml="";
  if(submitted){
    let rawSol=typeof global.formatSolutionHtml==="function"?global.formatSolutionHtml(q.solution||"",q):(q.solution||"");
    // Đồng bộ hiển thị chữ cái chốt cuối lời giải (chỉ trên giao diện) theo đúng vị trí phương án đã xáo trộn trên màn hình học sinh
    if(q.type==="mcq"&&verifiedDispLetter){
      rawSol=String(rawSol||"").replace(/((?:vậy\s*)?(?:chọn(?:\s+đáp\s*án|\s+phương\s*án)?|đáp\s*án\s+đúng\s+là)\s*[:.]?\s*)[A-D](?=\s*(?:[\.\)\!<]|$))/gi,"$1"+verifiedDispLetter);
    }
    const rightSubNum=(q.type==="tf"&&gr&&typeof gr.rightSub==="number")?gr.rightSub:0;
    const tfNote=(q.type==="tf"&&gr)?(" — Đúng "+rightSubNum+"/4 ý ("+Math.round((gr.ratio||0)*100)+"% điểm)"):"";
    const dispKeyChip=(q.type==="mcq"&&verifiedDispLetter)
      ?(" <span style='display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;background:#dcfce7;color:#166534;font-size:0.76rem;'>Đáp án đúng: "+verifiedDispLetter+"</span>")
      :"";
    solHtml="<div style='margin-top:8px;padding:8px 10px;background:#fff;border-left:3px solid "+(isOk?"#10b981":"#ef4444")+";border-radius:6px;font-size:0.86rem;'>"
      +"<div style='font-weight:800;color:"+(isOk?"#065f46":"#b91c1c")+";margin-bottom:4px;'>"+(isOk?"✅ Chính xác hoàn toàn!":"❌ Chưa trọn vẹn"+tfNote+" — Hãy xem kỹ lời giải:")+dispKeyChip+"</div>"
      +(rawSol||"<i>Chưa có lời giải chi tiết.</i>")
      +"</div>";
  }

  const isStaff=Boolean(global.currentUser&&(global.currentUser.role==="admin"||global.currentUser.role==="teacher"));
  const bugBtn="<button type='button' class='btn btn-outline btn-xs' style='padding:2px 8px;font-size:0.74rem;border-color:#fca5a5;color:#b91c1c;background:#fff;' onclick=\"window.OTAP_V79.reportQuestionBug('"+prefixId+"',"+idx+")\" title='Báo cho Thầy/Cô nếu câu này lệch đáp án, thiếu làm tròn hoặc lỗi hiển thị'>🚩 Báo lỗi câu này</button>";
  const editBtn=(isStaff&&typeof global.openEditQuestionModal==="function")
    ?("<button type='button' class='btn btn-ghost btn-xs' style='padding:2px 7px;font-size:0.74rem;' onclick=\"openEditQuestionModal('"+escV81(q.id)+"')\">✏️ Sửa câu</button>")
    :"";

  return "<div style='padding:12px 14px;border:1.5px solid "+borderCol+";border-radius:10px;background:"+bgCol+";margin-bottom:10px;'>"
    +"<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;font-size:0.8rem;'>"
      +"<div><span class='badge' style='background:#eff6ff;color:#1d4ed8;'>Câu "+(idx+1)+"</span> <span class='badge'>"+lv+"</span> <span style='color:#64748b;'>"+escV81(getLessonNameV81(q.grade,q.lessonId,q.chapterId))+"</span></div>"
      +"<div style='display:flex;gap:5px;align-items:center;'>"+bugBtn+editBtn+"</div>"
    +"</div>"
    +"<div style='font-size:0.93rem;line-height:1.5;'>"+q.q+"</div>"
    +inputHtml
    +solHtml
  +"</div>";
}

function reportMasteryQuestionBugV95(prefixId,idx){
  if(!_activeSession||!global.OTAP_V94||typeof global.OTAP_V94.openBugReportModal!=="function")return;
  const s=_activeSession;
  let item=null,uAns=null,srcLbl="Tháp 10 Tầng";
  if(prefixId==="v79r"){
    const cur=s.remediationQueue[s.remIndex];
    if(!cur)return;
    item=cur.remItem||prepareMasteryItemV95(cur.remQ,false);
    uAns=s.remSubmitted?s.remUserAns:collectAnswersV81([item],"v79r")[0];
    srcLbl="Tháp 10 Tầng (Vòng Vá Lỗ Hổng)";
  }else{
    item=s.pack&&s.pack.items&&s.pack.items[idx];
    if(!item)return;
    uAns=s.submitted?s.userAnswers[idx]:collectAnswersV81(s.pack.items,"v79p")[idx];
    srcLbl="Tháp 10 Tầng (Level "+(s.pack.meta&&s.pack.meta.lv||1)+"/10)";
  }
  const q=item.q||item;
  const stripPlain=function(x){return String(x||"").replace(/<[^>]+>/g," ").replace(/\$/g,"").replace(/\s+/g," ").trim();};
  let uTxt="",kTxt="";
  if(q.type==="mcq"){
    const opts=Array.isArray(item.optMap)?item.optMap:(q.options||[]).map(function(o,oi){return {text:o,isCorrect:oi===getSafeMcqAnswerIdxV93(q)};});
    if(uAns!==null&&uAns!==undefined&&opts[uAns]){
      uTxt=("ABCD"[uAns]||uAns)+". "+stripPlain(opts[uAns].text).slice(0,60);
    }else uTxt="(Chưa chọn)";
    const kIdx=opts.findIndex(function(o){return o&&o.isCorrect;});
    if(kIdx>=0&&opts[kIdx])kTxt=("ABCD"[kIdx]||kIdx)+". "+stripPlain(opts[kIdx].text).slice(0,60);
  }else if(q.type==="tf"){
    const fmtTf=function(arr){return ["a","b","c","d"].map(function(l,i){const v=arr&&arr[i];return l+")"+(v===true?"Đ":(v===false?"S":"?"));}).join(" ");};
    uTxt=Array.isArray(uAns)?fmtTf(uAns):"(Chưa chọn)";
    kTxt=fmtTf((q.statements||[]).slice(0,4).map(function(st){return getSafeBoolV93(st&&st.correct);}));
  }else{
    uTxt=String(uAns||"(Trống)");
    kTxt=String(q.answer??"");
  }
  global.OTAP_V94.openBugReportModal({
    questionObj:q,
    questionId:q.id,
    grade:q.grade,
    sourceMode:srcLbl,
    userAnsText:uTxt,
    systemAnsText:kTxt
  });
}

function collectAnswersV81(items,prefixId){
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

function startMasterySessionV81(grade,modeKey,targetId){
  if(global.OTAP_V83&&typeof global.OTAP_V83.canCurrentUserAccessMastery==="function"){
    const acc=global.OTAP_V83.canCurrentUserAccessMastery();
    if(!acc.allowed){
      alert("🔒 "+acc.reason);
      return;
    }
  }
  const g=String(grade||getActiveGradeV81());
  const mk=String(modeKey||"chapter");
  const tid=String(targetId||"ALL");
  if(global.OTAP_V60&&typeof global.OTAP_V60.hydrateAdminPools==="function"){
    try{global.OTAP_V60.hydrateAdminPools(false);}catch(_){}
  }
  if(global.OTAP_V93&&typeof global.OTAP_V93.scanAndHealBankAnswers==="function"){
    try{global.OTAP_V93.scanAndHealBankAnswers(false);}catch(_){}
  }
  const st=loadMasteryStateV81(g,mk,tid);
  const pack=buildMasteryPackV81(g,mk,tid,st.currentLevel,st.attemptedIds);
  if(!pack.items.length){
    alert("⚠️ Ngân hàng Khối "+g+" chưa có đủ câu hỏi cho chế độ này. Thầy/cô hãy dùng nút ✨ Soạn bổ sung câu để nạp thêm!");
    return;
  }
  _activeSession={
    mode:"pack",
    state:st,
    pack:pack,
    submitted:false,
    userAnswers:[],
    graded:[],
    evalRes:null,
    remediationQueue:[],
    remIndex:0,
    remSubmitted:false,
    remUserAns:null,
    remGraded:null,
    remRetryCount:0
  };
  renderSessionV81();
}

function renderSessionV81(){
  if(!_activeSession)return;
  const modal=ensureModalV81();
  const body=document.getElementById("v79-modal-body");
  const titleEl=document.getElementById("v79-modal-header-title");
  const s=_activeSession;
  const st=s.state;
  const pack=s.pack;
  const meta=pack.meta;
  const modeLbl=getModeDisplayLabelV81(st.grade,st.modeKey,st.targetId);

  if(titleEl){
    titleEl.textContent="🏆 THÁP 10 CẤP ("+modeLbl+") — LEVEL "+meta.lv+"/10: "+meta.title;
  }

  let html=buildLadderBarHtmlV81(meta.lv,st.maxLevelReached,pack.is3Part);

  if(s.mode==="pack"){
    if(pack.is3Part){
      const mcqCnt=pack.items.filter(function(x){return x.q.type==="mcq";}).length;
      const tfCnt=pack.items.filter(function(x){return x.q.type==="tf";}).length;
      const shCnt=pack.items.filter(function(x){return x.q.type==="short";}).length;
      html+="<div style='padding:9px 12px;border-radius:8px;background:#eff6ff;border:1px solid #93c5fd;font-size:0.83rem;color:#1e3a8a;margin-bottom:10px;'>"
        +"🎓 <b>Quy chuẩn vượt Level "+meta.lv+"/10 (3 Dạng thức — "+pack.items.length+" câu):</b> "
        +"Phần I: <b>"+mcqCnt+" TN</b> • Phần II: <b>"+tfCnt+" Đúng/Sai</b> (chấm 10/25/50/100%) • Phần III: <b>"+shCnt+" Trả lời ngắn</b>.<br>"
        +"✅ <b>Điều kiện lên Level "+Math.min(10,meta.lv+1)+":</b> Đạt từ <b>"+meta.passScore.toFixed(1).replace(".",",")+"/10 điểm</b>"
        +(meta.minShort>0?(" VÀ Phần III (TLN) đúng tối thiểu <b>"+Math.min(shCnt,meta.minShort)+"/"+shCnt+" câu</b>"):"")
        +". Câu sai sẽ được luyện bù cùng dạng ngay sau khi nộp!"
        +"</div>";
    }else{
      html+="<div style='padding:8px 12px;border-radius:8px;background:#eff6ff;border:1px solid #93c5fd;font-size:0.83rem;color:#1e3a8a;margin-bottom:10px;'>"
        +"🎯 <b>Quy chuẩn vượt Level "+meta.lv+"/10:</b> Gói 5 câu (<b>"+meta.recipe.NB+" NB + "+meta.recipe.TH+" TH + "+meta.recipe.VD+" VD</b>) • Đạt từ <b>"+meta.minPass+"/"+pack.items.length+" câu đúng</b> để mở khóa Level "+Math.min(10,meta.lv+1)+"!"
        +"</div>";
    }

    // Nhóm hiển thị rõ 3 phần nếu là chế độ Học kì / Tốt nghiệp
    let lastSec="";
    pack.items.forEach(function(it,idx){
      if(pack.is3Part&&it.q.type!==lastSec){
        lastSec=it.q.type;
        const secTitle=lastSec==="mcq"?"PHẦN I. TRẮC NGHIỆM NHIỀU LỰA CHỌN":(lastSec==="tf"?"PHẦN II. TRẮC NGHIỆM ĐÚNG / SAI":"PHẦN III. TRẢ LỜI NGẮN");
        html+="<div style='margin:10px 0 6px;padding:6px 10px;border-radius:7px;background:#1e3a8a;color:#fff;font-size:0.82rem;font-weight:800;'>"+secTitle+"</div>";
      }
      html+=renderQuestionCardV81(it,idx,"v79p",s.submitted,s.userAnswers[idx],s.graded[idx]);
    });

    if(!s.submitted){
      html+="<div style='display:flex;justify-content:flex-end;gap:8px;margin-top:12px;'>"
        +"<button type='button' class='btn btn-success' style='font-weight:800;' onclick='window.OTAP_V79.submitPack()'>✅ Nộp bài &amp; Xét vượt Level "+meta.lv+"</button>"
        +"</div>";
    }else{
      const ev=s.evalRes;
      html+="<div style='padding:12px 14px;border-radius:10px;background:"+(ev.passed?"#ecfdf5":"#fffbeb")+";border:1.5px solid "+(ev.passed?"#34d399":"#fbbf24")+";margin-top:10px;'>"
        +"<div style='font-size:0.95rem;font-weight:800;color:"+(ev.passed?"#065f46":"#92400e")+";'>"
          +(ev.passed
            ?("🎉 VƯỢT CẤP THÀNH CÔNG! Điểm chuẩn: "+String(ev.score10).replace(".",",")+"/10 ("+ev.rightCnt+"/"+ev.totalCnt+" câu trọn vẹn) — ĐÃ MỞ KHÓA LEVEL "+st.currentLevel+"/10!")
            :("📌 Điểm chuẩn: "+String(ev.score10).replace(".",",")+"/10 ("+ev.rightCnt+"/"+ev.totalCnt+" câu trọn vẹn"+(pack.is3Part?(", TLN: "+ev.shortRight+"/"+ev.shortTotal):"")+"). Chưa đạt ngưỡng lên cấp — hãy xem lời giải & vá lỗ hổng cùng dạng!"))
        +"</div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;'>"
          +(s.remediationQueue.length>0
            ?("<button type='button' class='btn btn-sm' style='background:#d97706;color:#fff;font-weight:800;' onclick='window.OTAP_V79.startRemediation()'>🛠️ Luyện bù "+s.remediationQueue.length+" câu cùng dạng (Vá lỗ hổng)</button>")
            :"")
          +"<button type='button' id='v79-btn-next-pack' class='btn btn-success btn-sm' style='font-weight:800;' onclick='window.OTAP_V79.nextPack()'>"
            +(ev.passed?("🚀 Chinh phục Level "+st.currentLevel+"/10 tiếp theo"):"🔄 Làm gói mới ở Level "+st.currentLevel)
          +"</button>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V79.openEvidenceModal()'>📜 Xem Phiếu Minh chứng</button>"
        +"</div>"
      +"</div>";
    }
  }else if(s.mode==="remediation"){
    const curRem=s.remediationQueue[s.remIndex];
    if(!curRem){startMasterySessionV81(st.grade,st.modeKey,st.targetId);return;}
    if(!curRem.remItem)curRem.remItem=prepareMasteryItemV95(curRem.remQ,true);
    html+="<div style='padding:10px 12px;border-radius:8px;background:#fff7ed;border:1.5px solid #fb923c;font-size:0.84rem;color:#9a3412;margin-bottom:10px;'>"
      +"🛠️ <b>VÒNG VÁ LỖ HỔNG ("+(s.remIndex+1)+"/"+s.remediationQueue.length+"):</b> Luyện lại câu <b>cùng dạng</b> thuộc bài <b>"+escV81(getLessonNameV81(curRem.origQ.grade,curRem.origQ.lessonId,curRem.origQ.chapterId))+"</b>."
      +"</div>";
    html+=renderQuestionCardV81(curRem.remItem,0,"v79r",s.remSubmitted,s.remUserAns,s.remGraded);

    if(!s.remSubmitted){
      html+="<div style='display:flex;justify-content:flex-end;margin-top:10px;'><button type='button' class='btn btn-success' style='font-weight:800;' onclick='window.OTAP_V79.submitRemediation()'>✅ Kiểm tra câu vá lỗ hổng</button></div>";
    }else{
      const ok=Boolean(s.remGraded&&s.remGraded.fullCorrect);
      html+="<div style='display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:10px;'>"
        +"<div style='font-weight:800;color:"+(ok?"#065f46":"#b91c1c")+";'>"+(ok?"✅ Đã vá xong lỗ hổng kiến thức này!":"⚠️ Chưa chính xác — hãy đọc kỹ lời giải trên!")+"</div>"
        +"<div style='display:flex;gap:8px;'>"
          +(!ok&&s.remRetryCount<1?"<button type='button' class='btn btn-sm' style='background:#d97706;color:#fff;font-weight:700;' onclick='window.OTAP_V79.retryRemediation()'>🔄 Thử thêm 1 câu cùng dạng</button>":"")
          +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V79.nextRemediationOrPack()'>"
            +(s.remIndex+1<s.remediationQueue.length?"➡ Câu vá tiếp theo":("🚀 Tiếp tục Level "+st.currentLevel+"/10"))
          +"</button>"
        +"</div>"
      +"</div>";
    }
  }

  body.innerHTML=html;
  modal.classList.remove("hidden");
  if(typeof global.renderMath==="function")global.renderMath();
}

function submitPackV81(){
  if(!_activeSession||_activeSession.submitted)return;
  const s=_activeSession;
  const st=s.state;
  const answers=collectAnswersV81(s.pack.items,"v79p");
  let blankCnt=0;
  s.pack.items.forEach(function(it,i){
    const a=answers[i];
    if(it.q.type==="mcq"&&(a===null||a===undefined))blankCnt++;
    else if(it.q.type==="short"&&!String(a||"").trim())blankCnt++;
    else if(it.q.type==="tf"&&(!Array.isArray(a)||a.some(function(x){return x===null||x===undefined;})))blankCnt++;
  });
  if(blankCnt>0&&!confirm("Em còn "+blankCnt+"/"+s.pack.items.length+" câu chưa chọn đủ đáp án.\nEm có chắc muốn nộp bài ngay không?")){
    return;
  }
  const graded=s.pack.items.map(function(it,idx){return gradeSingleQuestionV81(it,answers[idx]);});
  const evalRes=computePackEvaluationV81(s.pack,graded);

  s.submitted=true;
  s.userAnswers=answers;
  s.graded=graded;
  s.evalRes=evalRes;

  st.totalPacks++;
  st.totalCorrect+=evalRes.rightCnt;
  st.totalAnswered+=evalRes.totalCnt;
  s.pack.items.forEach(function(it){
    if(it.q&&it.q.id&&st.attemptedIds.indexOf(it.q.id)===-1)st.attemptedIds.push(it.q.id);
  });
  if(evalRes.passed){
    st.maxLevelReached=Math.max(st.maxLevelReached,s.pack.meta.lv);
    st.currentLevel=Math.min(10,s.pack.meta.lv+1);
  }
  st.history.push({
    ts:new Date().toLocaleString("vi-VN"),
    lv:s.pack.meta.lv,
    right:evalRes.rightCnt,
    total:evalRes.totalCnt,
    score10:evalRes.score10,
    passed:evalRes.passed
  });
  saveMasteryStateV81(st);

  // Hàng chờ vá lỗ hổng (tối đa 3 câu đại diện cho các câu sai)
  const excludeSet=new Set(st.attemptedIds);
  const remQueue=[];
  s.pack.items.forEach(function(it,idx){
    if(!graded[idx].fullCorrect&&remQueue.length<3){
      const remQ=findRemediationQuestionV81(it.q,excludeSet);
      if(remQ){excludeSet.add(remQ.id);remQueue.push({origQ:it.q,remQ:remQ,remItem:prepareMasteryItemV95(remQ,true)});}
    }
  });
  s.remediationQueue=remQueue;

  renderSessionV81();
  mountMasteryBannerInPracticePanelV81();

  if(!evalRes.passed){
    const nextBtn=document.getElementById("v79-btn-next-pack");
    if(nextBtn){
      let sec=4;
      nextBtn.disabled=true;
      const origTxt=nextBtn.textContent;
      nextBtn.textContent="📖 Đọc lời giải ("+sec+"s)...";
      if(_cooldownTimer)clearInterval(_cooldownTimer);
      _cooldownTimer=setInterval(function(){
        sec--;
        if(sec<=0){clearInterval(_cooldownTimer);_cooldownTimer=null;nextBtn.disabled=false;nextBtn.textContent=origTxt;}
        else nextBtn.textContent="📖 Đọc lời giải ("+sec+"s)...";
      },1000);
    }
  }
}

function startRemediationV81(){
  if(!_activeSession||!_activeSession.remediationQueue.length)return;
  _activeSession.mode="remediation";
  _activeSession.remIndex=0;
  _activeSession.remSubmitted=false;
  _activeSession.remUserAns=null;
  _activeSession.remGraded=null;
  _activeSession.remRetryCount=0;
  renderSessionV81();
}

function submitRemediationV81(){
  if(!_activeSession||_activeSession.remSubmitted)return;
  const s=_activeSession;
  const cur=s.remediationQueue[s.remIndex];
  if(!cur)return;
  if(!cur.remItem)cur.remItem=prepareMasteryItemV95(cur.remQ,true);
  const ans=collectAnswersV81([cur.remItem],"v79r")[0];
  const rq=cur.remItem.q||cur.remQ;
  const isBlank=(rq.type==="mcq"&&(ans===null||ans===undefined))
    ||(rq.type==="short"&&!String(ans||"").trim())
    ||(rq.type==="tf"&&(!Array.isArray(ans)||ans.some(function(x){return x===null||x===undefined;})));
  if(isBlank&&!confirm("Em chưa chọn/nhập đủ đáp án cho câu vá lỗ hổng này.\nEm có chắc muốn nộp kiểm tra ngay không?")){
    return;
  }
  const gr=gradeSingleQuestionV81(cur.remItem,ans);
  s.remSubmitted=true;
  s.remUserAns=ans;
  s.remGraded=gr;
  if(rq.id&&s.state.attemptedIds.indexOf(rq.id)===-1)s.state.attemptedIds.push(rq.id);
  if(gr.fullCorrect)s.state.remediatedCount++;
  saveMasteryStateV81(s.state);
  renderSessionV81();
}

function retryRemediationV81(){
  if(!_activeSession)return;
  const s=_activeSession;
  const cur=s.remediationQueue[s.remIndex];
  if(!cur)return;
  const nextRem=findRemediationQuestionV81(cur.origQ,new Set(s.state.attemptedIds));
  if(nextRem){
    cur.remQ=nextRem;cur.remItem=prepareMasteryItemV95(nextRem,true);s.remSubmitted=false;s.remUserAns=null;s.remGraded=null;s.remRetryCount++;
    renderSessionV81();
  }else{
    nextRemediationOrPackV81();
  }
}

function nextRemediationOrPackV81(){
  if(!_activeSession)return;
  const s=_activeSession;
  if(s.remIndex+1<s.remediationQueue.length){
    s.remIndex++;s.remSubmitted=false;s.remUserAns=null;s.remGraded=null;s.remRetryCount=0;
    renderSessionV81();
  }else{
    startMasterySessionV81(s.state.grade,s.state.modeKey,s.state.targetId);
  }
}

function openEvidenceModalV81(grade,modeKey,targetId){
  const g=String(grade||(_activeSession&&_activeSession.state.grade)||getActiveGradeV81());
  const mk=String(modeKey||(_activeSession&&_activeSession.state.modeKey)||"chapter");
  const tid=String(targetId||(_activeSession&&_activeSession.state.targetId)||"ALL");
  const st=loadMasteryStateV81(g,mk,tid);
  const u=global.currentUser||{name:"Học sinh",cls:"—"};
  const is3P=isExam3PartModeV81(mk);
  const list=is3P?EXAM3P_LEVELS:UNIT_LEVELS;
  const lvInfo=st.maxLevelReached>0?list[st.maxLevelReached-1]:null;
  const accPct=st.totalAnswered>0?Math.round((st.totalCorrect/st.totalAnswered)*100):0;

  const modal=ensureModalV81();
  const titleEl=document.getElementById("v79-modal-header-title");
  const body=document.getElementById("v79-modal-body");
  if(titleEl)titleEl.textContent="📜 PHIẾU MINH CHỨNG NĂNG LỰC — "+getModeDisplayLabelV81(g,mk,tid);

  const histRows=(st.history||[]).slice().reverse().map(function(h,i){
    return "<tr>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;text-align:center;'>"+(i+1)+"</td>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;'>"+escV81(h.ts)+"</td>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;text-align:center;font-weight:700;'>Level "+h.lv+"</td>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;text-align:center;'>"+h.right+"/"+h.total+(h.score10!==undefined?(" ("+String(h.score10).replace(".",",")+"đ)"):"")+"</td>"
      +"<td style='padding:5px 8px;border:1px solid #cbd5e1;text-align:center;color:"+(h.passed?"#059669":"#d97706")+";font-weight:700;'>"+(h.passed?"✅ Vượt cấp":"🛠️ Cần vá")+"</td>"
    +"</tr>";
  }).join("");

  body.innerHTML=
    "<div style='padding:16px;border:2px solid #0f766e;border-radius:12px;background:#f0fdfa;'>"
      +"<div style='text-align:center;margin-bottom:10px;'>"
        +"<div style='font-size:0.82rem;font-weight:700;color:#0f766e;'>TRƯỜNG THPT AN PHÚ – TỔ TOÁN</div>"
        +"<div style='font-size:1.12rem;font-weight:900;color:#134e4a;'>PHIẾU MINH CHỨNG NĂNG LỰC — "+escV81(getModeDisplayLabelV81(g,mk,tid))+"</div>"
      +"</div>"
      +"<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-bottom:10px;font-size:0.85rem;'>"
        +"<div style='background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #99f6e4;'><b>Học sinh:</b> "+escV81(u.name||"Khách")+"<br><b>Lớp:</b> "+escV81(u.cls||"—")+"</div>"
        +"<div style='background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #99f6e4;'><b>Cấp độ đạt:</b> <span style='font-size:1.08rem;font-weight:900;color:#059669;'>Level "+st.maxLevelReached+"/10</span><br><small>"+(lvInfo?lvInfo.title:"Chưa vượt Level 1")+"</small></div>"
        +"<div style='background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #99f6e4;'><b>Số lượt luyện:</b> "+st.totalPacks+" lượt<br><b>Chính xác:</b> "+accPct+"% ("+st.totalCorrect+"/"+st.totalAnswered+")</div>"
        +"<div style='background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #99f6e4;'><b>Lỗ hổng đã vá:</b> <b style='color:#0284c7;'>"+st.remediatedCount+" kỹ năng</b><br><b>Quy đổi tham khảo:</b> "+st.maxLevelReached+",0/10</div>"
      +"</div>"
      +buildLadderBarHtmlV81(st.currentLevel,st.maxLevelReached,is3P)
      +(histRows
        ?("<table style='width:100%;border-collapse:collapse;font-size:0.82rem;background:#fff;margin-top:8px;'><thead><tr style='background:#ccfbf1;'><th style='padding:6px;border:1px solid #cbd5e1;'>#</th><th style='padding:6px;border:1px solid #cbd5e1;'>Thời gian</th><th style='padding:6px;border:1px solid #cbd5e1;'>Level</th><th style='padding:6px;border:1px solid #cbd5e1;'>Kết quả</th><th style='padding:6px;border:1px solid #cbd5e1;'>Trạng thái</th></tr></thead><tbody>"+histRows+"</tbody></table>")
        :"<div style='text-align:center;color:#64748b;font-size:0.84rem;padding:10px;'>Chưa có lượt luyện nào ở chế độ này.</div>")
    +"</div>"
    +"<div style='display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:12px;'>"
      +"<button type='button' class='btn btn-outline btn-sm' onclick='window.print()'>🖨️ In / Lưu PDF Minh chứng</button>"
      +"<button type='button' class='btn btn-success btn-sm' onclick=\"window.OTAP_V79.startSession('"+g+"','"+mk+"','"+tid+"')\">🚀 Luyện tiếp Level "+st.currentLevel+"</button>"
    +"</div>";
  modal.classList.remove("hidden");
}

function closeModalV81(){
  const m=document.getElementById("v79-mastery-modal");
  if(m)m.classList.add("hidden");
  if(_cooldownTimer){clearInterval(_cooldownTimer);_cooldownTimer=null;}
}

/* =========================================================================
   4. THẺ THÁP NĂNG LỰC TRONG TAB ÔN LUYỆN (ĐÚNG KHỐI 10/11/12 + 4 CHẾ ĐỘ)
   ========================================================================= */
function onBannerModeChangeV81(){
  const g=getActiveGradeV81();
  const modeSel=document.getElementById("v81-mode-sel");
  const targetSel=document.getElementById("v81-target-sel");
  const startBtn=document.getElementById("v81-btn-start-ladder");
  const ladderBox=document.getElementById("v81-banner-ladder");
  const subTxt=document.getElementById("v81-banner-sub");
  if(!modeSel||!targetSel)return;

  const mk=modeSel.value||"chapter";
  const chapters=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];

  if(mk==="chapter"){
    targetSel.style.display="";
    targetSel.innerHTML="<option value='ALL'>📚 Toàn Khối "+g+" (tất cả chương)</option>"
      +chapters.map(function(c){return "<option value='"+escV81(c.id)+"'>📂 "+escV81(c.title)+"</option>";}).join("");
  }else if(mk==="lesson"){
    targetSel.style.display="";
    let opts="";
    chapters.forEach(function(c){
      (c.lessons||[]).forEach(function(l){
        opts+="<option value='"+escV81(l.id)+"'>📄 "+escV81(c.title.split(".")[0])+" – "+escV81(l.title)+"</option>";
      });
    });
    targetSel.innerHTML=opts||"<option value='ALL'>Tất cả bài</option>";
  }else{
    targetSel.style.display="none";
    targetSel.innerHTML="<option value='ALL'>ALL</option>";
  }

  refreshBannerStateDisplayV81();
}

function refreshBannerStateDisplayV81(){
  const g=getActiveGradeV81();
  const modeSel=document.getElementById("v81-mode-sel");
  const targetSel=document.getElementById("v81-target-sel");
  const startBtn=document.getElementById("v81-btn-start-ladder");
  const ladderBox=document.getElementById("v81-banner-ladder");
  const subTxt=document.getElementById("v81-banner-sub");
  if(!modeSel)return;

  const mk=modeSel.value||"chapter";
  const tid=(targetSel&&targetSel.value)||"ALL";
  const st=loadMasteryStateV81(g,mk,tid);
  const is3P=isExam3PartModeV81(mk);

  if(startBtn)startBtn.textContent="🚀 Luyện Level "+st.currentLevel+"/10";
  if(ladderBox)ladderBox.innerHTML=buildLadderBarHtmlV81(st.currentLevel,st.maxLevelReached,is3P);
  if(subTxt){
    subTxt.innerHTML=is3P
      ?("Chế độ <b>3 Dạng thức (MCQ + Đúng/Sai + Trả lời ngắn)</b>: 8 → 12 → 16 → 22 câu chuẩn Bộ GD&amp;ĐT • Đạt <b>Level "+st.maxLevelReached+"/10</b> (đã vá <b>"+st.remediatedCount+"</b> lỗ hổng).")
      :("Gói <b>5 câu tăng dần NB → TH → VD</b> • Sai câu nào tự rút câu cùng dạng vá lỗ hổng • Đạt <b>Level "+st.maxLevelReached+"/10</b> (đã vá <b>"+st.remediatedCount+"</b> lỗ hổng).");
  }
}

function mountMasteryBannerInPracticePanelV81(){
  const panel=document.getElementById("panel-practice");
  if(!panel||panel.classList.contains("hidden"))return;
  const g=getActiveGradeV81();
  const old=document.getElementById("v79-practice-mastery-card");
  if(old)old.remove();

  const card=document.createElement("div");
  card.id="v79-practice-mastery-card";
  card.className="card";

  const access=(global.OTAP_V83&&typeof global.OTAP_V83.canCurrentUserAccessMastery==="function")
    ?global.OTAP_V83.canCurrentUserAccessMastery()
    :{allowed:true,reason:"",mode:"all"};

  if(!access.allowed&&global.OTAP_V83&&typeof global.OTAP_V83.renderLockedMasteryCardHtml==="function"){
    card.style.cssText="margin-bottom:12px;padding:14px 18px;background:#fef2f2;border:1.5px solid #fca5a5;";
    card.innerHTML=global.OTAP_V83.renderLockedMasteryCardHtml(g,access);
    panel.prepend(card);
    return;
  }

  card.style.cssText="margin-bottom:12px;padding:14px 18px;background:linear-gradient(135deg,#ecfdf5,#eff6ff);border:1.5px solid #34d399;";

  const tnOption=(g==="12")?"<option value='tot_nghiep'>🎓 Theo Tốt nghiệp THPT (3 dạng thức)</option>":"";
  const isAdm=Boolean(global.currentUser&&global.currentUser.role==="admin");
  const isStaff=Boolean(global.currentUser&&(global.currentUser.role==="admin"||global.currentUser.role==="teacher"));
  const shareBadge=(isAdm&&global.OTAP_V83&&typeof global.OTAP_V83.getShareSummaryBadge==="function")
    ?global.OTAP_V83.getShareSummaryBadge():null;
  const shareBadgeHtml=shareBadge
    ?("<span style='display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:800;background:"+shareBadge.bg+";border:1px solid "+shareBadge.bd+";color:"+shareBadge.fg+";'>"+escV81(shareBadge.txt)+"</span>")
    :"";
  const adminShareBtn=isAdm
    ?"<button type='button' class='btn btn-sm' style='background:#0f766e;color:#fff;font-weight:700;' onclick='window.OTAP_V83&&window.OTAP_V83.openMasteryShareModal()'>🔐 Chia sẻ Tháp</button>"
    :"";
  const staffGroupBtn=isStaff
    ?"<button type='button' class='btn btn-outline btn-sm' style='border-color:#0284c7;color:#0369a1;font-weight:700;' onclick='window.OTAP_V83&&window.OTAP_V83.openGroupsModal()'>👥 Nhóm HS</button>"
      +"<button type='button' id='v95-btn-mastery-auditor' class='btn btn-sm' style='background:#7c3aed;color:#fff;font-weight:800;' onclick='window.OTAP_V95&&window.OTAP_V95.openMasteryAuditorModal()'>🛡️ Rà soát câu Tháp</button>"
    :"";

  card.innerHTML=
    "<div style='display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;'>"
      +"<div style='flex:1;min-width:250px;'>"
        +"<div style='font-size:1rem;font-weight:900;color:#065f46;'>🏆 THÁP NĂNG LỰC 10 CẤP — TOÁN "+escV81(g)+" (LEVEL 1 → 10)"+shareBadgeHtml+"</div>"
        +"<div id='v81-banner-sub' style='font-size:0.82rem;color:#334155;margin-top:2px;'></div>"
      +"</div>"
      +"<div style='display:flex;gap:6px;flex-wrap:wrap;align-items:center;'>"
        +"<select id='v81-mode-sel' onchange='window.OTAP_V79.onModeChange()' style='max-width:210px;padding:5px 8px;border:1px solid #34d399;border-radius:7px;font-size:0.8rem;font-weight:700;background:#fff;'>"
          +"<option value='chapter'>📂 Theo Chương (Toán "+g+")</option>"
          +"<option value='lesson'>📄 Theo Bài học (Toán "+g+")</option>"
          +"<option value='hk1'>📅 Theo Học kì 1 (3 dạng thức)</option>"
          +"<option value='hk2'>📅 Theo Học kì 2 (3 dạng thức)</option>"
          +tnOption
        +"</select>"
        +"<select id='v81-target-sel' onchange='window.OTAP_V79.refreshBanner()' style='max-width:220px;padding:5px 8px;border:1px solid #93c5fd;border-radius:7px;font-size:0.8rem;font-weight:700;background:#fff;'></select>"
        +"<button type='button' id='v81-btn-start-ladder' class='btn btn-success btn-sm' style='font-weight:800;' onclick=\"window.OTAP_V79.startSession(window.OTAP_V79.getActiveGrade(), document.getElementById('v81-mode-sel').value, document.getElementById('v81-target-sel').value)\">🚀 Luyện Level 1/10</button>"
        +"<button type='button' class='btn btn-outline btn-sm' onclick=\"window.OTAP_V79.openEvidenceModal(window.OTAP_V79.getActiveGrade(), document.getElementById('v81-mode-sel').value, document.getElementById('v81-target-sel').value)\">📜 Phiếu Minh chứng</button>"
        +staffGroupBtn
        +adminShareBtn
      +"</div>"
    +"</div>"
    +"<div id='v81-banner-ladder'></div>";

  panel.prepend(card);
  onBannerModeChangeV81();
}

function installV81Hooks(){
  if(typeof global.openGradeFolder==="function"&&!global.openGradeFolder._v81GradeTracked){
    const origOpen=global.openGradeFolder;
    const wrapOpen=function(grade){
      _lastOpenedGradeV81=String(grade||"12");
      return origOpen.apply(this,arguments);
    };
    wrapOpen._v81GradeTracked=true;
    global.openGradeFolder=wrapOpen;
  }

  if(typeof global.renderPracticePanel==="function"&&!global.renderPracticePanel._v81Wrapped){
    const origPrac=global.renderPracticePanel;
    const wrapPrac=function(){
      const r=origPrac.apply(this,arguments);
      setTimeout(mountMasteryBannerInPracticePanelV81,30);
      return r;
    };
    wrapPrac._v81Wrapped=true;
    global.renderPracticePanel=wrapPrac;
  }
}

installV81Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV81Hooks();
    mountMasteryBannerInPracticePanelV81();
  });
}else{
  mountMasteryBannerInPracticePanelV81();
}

global.OTAP_V79={
  version:"93.0-mastery-ladder-verified-grading",
  getActiveGrade:getActiveGradeV81,
  onModeChange:onBannerModeChangeV81,
  refreshBanner:refreshBannerStateDisplayV81,
  remountBanner:mountMasteryBannerInPracticePanelV81,
  startSession:startMasterySessionV81,
  submitPack:submitPackV81,
  startRemediation:startRemediationV81,
  submitRemediation:submitRemediationV81,
  retryRemediation:retryRemediationV81,
  nextRemediationOrPack:nextRemediationOrPackV81,
  reportQuestionBug:reportMasteryQuestionBugV95,
  prepareMasteryItem:prepareMasteryItemV95,
  gradeSingleQuestion:gradeSingleQuestionV81,
  nextPack:function(){if(_activeSession)startMasterySessionV81(_activeSession.state.grade,_activeSession.state.modeKey,_activeSession.state.targetId);},
  openEvidenceModal:openEvidenceModalV81,
  closeModal:closeModalV81
};
})(window);
