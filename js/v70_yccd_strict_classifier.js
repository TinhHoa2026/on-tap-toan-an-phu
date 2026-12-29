(function(global){
"use strict";

/* =========================================================================
   V84 — BỘ PHÂN LOẠI NHÃN CHUẨN YÊU CẦU CẦN ĐẠT (YCCD) GDPT 2018 – KNTT
   Giải quyết triệt để mọi lỗi gán nhầm nhãn trên toàn bộ trang web:
   1. Tự động dọn sạch các quy tắc học nhầm quá rộng trong V59 (như cụm
      "trong mặt phẳng tọa độ oxy" từng ép nhầm T10_C2 sang T10_C4).
   2. Chuẩn hóa phân loại theo đúng YCCD của 3 khối Toán 10 – 11 – 12 (KNTT):
      • Không đẩy nhầm Phương trình/Hàm số lượng giác (T11_C1) sang T12_C1
        chỉ vì có chữ "giá trị lớn nhất".
      • Không đẩy nhầm Hệ BPT bậc nhất 2 ẩn / Bài toán thực tế 2 biến x,y
        (T10_C2) và Quy hoạch tuyến tính (T12_CD) sang T12_C1 hoặc T10_C4.
      • Không đẩy nhầm Khinh khí cầu/Đo đạc 2D sang Oxyz (T12_C2) nếu đề
        không có hệ tọa độ Oxyz hoặc tọa độ 3 chiều (x; y; z).
      • Không đẩy nhầm Xác suất cổ điển (T10_C9) sang Tổ hợp (T10_C8).
      • Không đẩy nhầm Đạo hàm cơ bản (T11_C9) sang Khảo sát hàm số (T12_C1).
      • Bảo vệ hợp lệ Chuyên đề Toán 12 (T12_CD: Quy hoạch tuyến tính,
        Lãi kép/Tài chính) và Nhị thức Newton (T10_C8).
   3. Nối trực tiếp vào OTAP_V53, OTAP_V54, OTAP_V59 và OTAP_V66 để toàn
      web dùng chung 1 bộ tiêu chuẩn YCCD duy nhất, chặt chẽ, không xung đột.
   ========================================================================= */

const SCOPE_RULES_KEY_V59="OTAP_SCOPE_OVERRIDE_RULES_V59";
const IGNORE_AUDIT_IDS_KEY_V84="OTAP_YCCD_IGNORED_IDS_V84";

// Những cụm mở đầu câu quá chung chung — CẤM làm từ khóa quy tắc ghi đè V59
const GENERIC_OPENER_STOP_PHRASES=[
  "trong mặt phẳng tọa độ",
  "trong mặt phẳng oxy",
  "mặt phẳng tọa độ oxy",
  "trong không gian",
  "trong không gian oxyz",
  "cho hàm số",
  "cho tam giác",
  "cho hình chóp",
  "cho hình lăng trụ",
  "xét tính đúng sai",
  "xét tính đúng hoặc sai",
  "một xưởng",
  "một cửa hàng",
  "một công ty",
  "một nhà máy",
  "một hộ gia đình",
  "một khách hàng",
  "một nhóm khảo sát",
  "một vận động viên",
  "một trạm kiểm soát"
];

function stripPlainV84(s){
  return String(s||"")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/<img\b[^>]*>/gi," ")
    .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ")
    .replace(/\\text\{([^}]*)\}/g," $1 ")
    .replace(/\\(?:left|right|displaystyle|mathrm|mathbf)\b/g," ")
    .replace(/\s+/g," ")
    .trim();
}

function getPlainQAndSolV84(qObj){
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const opts=Array.isArray(qObj.options)?qObj.options.join(" "):"";
  const stmts=Array.isArray(qObj.statements)?qObj.statements.map(function(s){return (s&&s.text)||"";}).join(" "):"";
  return {
    q:stripPlainV84(rawQ),
    sol:stripPlainV84(rawSol),
    full:stripPlainV84(rawQ+" "+opts+" "+stmts+" "+rawSol),
    stem:stripPlainV84(rawQ+" "+opts+" "+stmts)
  };
}

function getCurriculumLessonV84(grade,chapterId,preferKeywords){
  const g=String(grade||"12");
  const chUpper=String(chapterId||"").toUpperCase();
  const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
  const ch=chs.find(function(c){return c&&String(c.id||"").toUpperCase()===chUpper;});
  if(!ch||!Array.isArray(ch.lessons)||!ch.lessons.length)return chUpper?chUpper+"_B1":"";
  if(Array.isArray(preferKeywords)&&preferKeywords.length){
    for(let i=0;i<ch.lessons.length;i++){
      const ls=ch.lessons[i];
      const titleLow=String(ls.title||"").toLowerCase();
      if(preferKeywords.some(function(kw){return titleLow.indexOf(kw)!==-1;})){
        return ls.id;
      }
    }
  }
  // Ưu tiên bài học chính (tránh nhét bừa vào Bài tập cuối chương trừ khi không có bài phù hợp)
  const nonBt=ch.lessons.find(function(l){return l&&!/_BT/i.test(String(l.id||""));});
  return (nonBt&&nonBt.id)||ch.lessons[0].id;
}

/* =========================================================================
   1. TỰ ĐỘNG DỌN SẠCH QUY TẮC HỌC NHẦM QUÁ RỘNG TRONG V59
   ========================================================================= */
function isGenericBadRuleV84(rule){
  if(!rule||!Array.isArray(rule.keywords)||!rule.keywords.length)return true;
  const kws=rule.keywords.map(function(k){return String(k||"").trim().toLowerCase();}).filter(Boolean);
  if(!kws.length)return true;
  // Nếu mọi keyword đều là cụm mở đầu chung chung hoặc quá ngắn -> xóa ngay
  const allGeneric=kws.every(function(kw){
    if(kw.length<6)return true;
    return GENERIC_OPENER_STOP_PHRASES.some(function(bad){
      return kw===bad||kw.indexOf(bad)===0||bad.indexOf(kw)===0;
    });
  });
  return allGeneric;
}

function purgeBadLearnedRulesV84(){
  try{
    const arr=typeof global.otapReadJson==="function"
      ?global.otapReadJson(SCOPE_RULES_KEY_V59,[])
      :JSON.parse(localStorage.getItem(SCOPE_RULES_KEY_V59)||"[]");
    if(!Array.isArray(arr)||!arr.length)return 0;
    const kept=arr.filter(function(r){return !isGenericBadRuleV84(r);});
    const removed=arr.length-kept.length;
    if(removed>0){
      if(typeof global.otapWriteJson==="function")global.otapWriteJson(SCOPE_RULES_KEY_V59,kept);
      else localStorage.setItem(SCOPE_RULES_KEY_V59,JSON.stringify(kept));
    }
    return removed;
  }catch(_){return 0;}
}

function getIgnoredAuditIdsV84(){
  try{
    const arr=JSON.parse(localStorage.getItem(IGNORE_AUDIT_IDS_KEY_V84)||"[]");
    return new Set(Array.isArray(arr)?arr:[]);
  }catch(_){return new Set();}
}

function ignoreQuestionFromAuditV84(qId){
  if(!qId)return;
  const set=getIgnoredAuditIdsV84();
  set.add(String(qId));
  try{localStorage.setItem(IGNORE_AUDIT_IDS_KEY_V84,JSON.stringify(Array.from(set)));}catch(_){}
}

/* =========================================================================
   2. BỘ PHÂN LOẠI CHẶT THEO YCCD GDPT 2018 – KẾT NỐI TRI THỨC (TOÁN 10–11–12)
   Trả về: { grade, chapterId, lessonId, level, yccdCode, reason, validChapters[] }
   hoặc null nếu không đủ dấu hiệu chắc chắn (tránh di chuyển oan!)
   ========================================================================= */
function classifyQuestionByYccdV84(qObj){
  if(!qObj||typeof qObj!=="object")return null;
  if(qObj.id&&getIgnoredAuditIdsV84().has(String(qObj.id)))return null;

  const curG=String(qObj.grade||"").trim();
  const curCh=String(qObj.chapterId||(qObj.lessonId?String(qObj.lessonId).split("_").slice(0,2).join("_"):"")||"").toUpperCase().trim();
  const curLv=String(qObj.level||"TH").toUpperCase();

  const txt=getPlainQAndSolV84(qObj);
  const q=txt.q;
  const sol=txt.sol;
  const stem=txt.stem;
  const full=txt.full;
  if(full.length<12)return null;

  const has3DCoord=/\bOxyz\b|hệ\s*tọa\s*độ\s*Oxyz|trong\s*không\s*gian\s*Oxyz|tọa\s*độ\s*trong\s*không\s*gian|trục\s*Oz|mặt\s*phẳng\s*\((?:Oxy|Oyz|Oxz)\)|\(\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*\)/i.test(full);
  const hasRealDerivative=/(đạo\s*hàm|\by\s*['′]\s*=|\bf\s*['′]\s*\(|\b[SVCLRPgh]\s*['′]\s*\(|cực\s*đại|cực\s*tiểu|cực\s*trị|tiệm\s*cận|bảng\s*biến\s*thiên)/i.test(full);
  const hasT12AnalysisSignals=/(cực\s*đại|cực\s*tiểu|cực\s*trị|tiệm\s*cận\s*(?:đứng|ngang|xiên)|đường\s*tiệm\s*cận|bảng\s*biến\s*thiên|khoảng\s*đồng\s*biến|khoảng\s*nghịch\s*biến|đồng\s*biến\s*trên|nghịch\s*biến\s*trên)/i.test(full);
  const hasIntegral=/(nguyên\s*hàm|tích\s*phân|\\int\b|diện\s*tích\s*hình\s*phẳng|thể\s*tích\s*(?:khối|vật\s*thể)\s*tròn\s*xoay)/i.test(full);
  const hasBayes=/(xác\s*suất\s*có\s*điều\s*kiện|công\s*thức\s*bayes|xác\s*suất\s*toàn\s*phần|P\s*\(\s*[A-Z]\s*\|\s*[A-Z]\s*\)|dương\s*tính\s*giả|âm\s*tính\s*giả|độ\s*nhạy|độ\s*đặc\s*hiệu)/i.test(full);

  // --- YCCD 1: Toán 12 – Chương 4 (Nguyên hàm & Tích phân) ---
  if(hasIntegral){
    const ls=getCurriculumLessonV84("12","T12_C4",/diện tích|thể tích|ứng dụng/i.test(full)?["ứng dụng"]:(/tích phân/i.test(full)?["tích phân"]:["nguyên hàm"]));
    return{
      grade:"12",chapterId:"T12_C4",lessonId:ls,
      level:curLv||"TH",
      yccdCode:"YCCD-T12_C4",
      reason:"YCCD Toán 12 – Chương 4: Nguyên hàm, Tích phân và ứng dụng hình học.",
      validChapters:["T12_C4"]
    };
  }

  // --- YCCD 2: Toán 12 – Chương 6 (Xác suất có điều kiện & Công thức Bayes) ---
  if(hasBayes){
    const ls=getCurriculumLessonV84("12","T12_C6",/bayes|toàn phần/i.test(full)?["bayes","toàn phần"]:["điều kiện"]);
    return{
      grade:"12",chapterId:"T12_C6",lessonId:ls,
      level:curLv||"VD",
      yccdCode:"YCCD-T12_C6",
      reason:"YCCD Toán 12 – Chương 6: Xác suất có điều kiện & Công thức xác suất toàn phần, Bayes.",
      validChapters:["T12_C6"]
    };
  }

  // --- YCCD 3: Toán 12 – Chương 2 & Chương 5 (Không gian tọa độ Oxyz THỰC THỤ) ---
  if(has3DCoord){
    const isCh5=/(phương\s*trình\s*(?:tổng\s*quát\s*của\s*)?mặt\s*phẳng|phương\s*trình\s*(?:tham\s*số|chính\s*tắc)\s*của\s*đường\s*thẳng|phương\s*trình\s*mặt\s*cầu|mặt\s*cầu\s*\(S\)|khoảng\s*cách\s*từ.*đến\s*mặt\s*phẳng|góc\s*giữa\s*hai\s*mặt\s*phẳng|góc\s*giữa\s*đường\s*thẳng\s*và\s*mặt\s*phẳng)/i.test(full);
    const ch=isCh5?"T12_C5":"T12_C2";
    const ls=getCurriculumLessonV84("12",ch,isCh5?["mặt phẳng","đường thẳng","mặt cầu"]:["hệ trục","biểu thức tọa độ"]);
    return{
      grade:"12",chapterId:ch,lessonId:ls,
      level:curLv||"TH",
      yccdCode:"YCCD-"+ch,
      reason:"YCCD Toán 12 – "+(isCh5?"Chương 5 (PT Mặt phẳng, Đường thẳng, Mặt cầu trong Oxyz)":"Chương 2 (Vectơ & Hệ trục tọa độ Oxyz)")+".",
      validChapters:["T12_C2","T12_C5"]
    };
  }

  // --- YCCD 4: Thống kê (T10_C5 không ghép nhóm vs T11_C3/T12_C3 ghép nhóm) ---
  const isStats=/(mẫu\s*số\s*liệu|khoảng\s*biến\s*thiên|khoảng\s*tứ\s*phân\s*vị|tứ\s*phân\s*vị|số\s*trung\s*bình|trung\s*vị|mốt\s*của\s*mẫu|phương\s*sai|độ\s*lệch\s*chuẩn)/i.test(full);
  if(isStats&&!hasRealDerivative&&!has3DCoord){
    const isGrouped=/(mẫu\s*số\s*liệu\s*ghép\s*nhóm|bảng\s*tần\s*số\s*ghép\s*nhóm|tần\s*số\s*bị\s*mờ|khôi\s*phục\s*tần\s*số)/i.test(full)
      ||(/ghép\s*nhóm/i.test(full)&&!/không\s*ghép\s*nhóm/i.test(full))
      ||/\[\s*\d+\s*;\s*\d+\s*\)/.test(q);
    if(isGrouped){
      const isDispersion=/(khoảng\s*biến\s*thiên|khoảng\s*tứ\s*phân\s*vị|phương\s*sai|độ\s*lệch\s*chuẩn|tần\s*số\s*bị\s*mờ)/i.test(full);
      const ch=isDispersion?"T12_C3":"T11_C3";
      const g=isDispersion?"12":"11";
      return{
        grade:g,chapterId:ch,lessonId:getCurriculumLessonV84(g,ch,[]),
        level:curLv||"TH",
        yccdCode:"YCCD-"+ch,
        reason:"YCCD Toán "+g+" – "+ch+": Mẫu số liệu ghép nhóm ("+(isDispersion?"đo độ phân tán":"đo xu thế trung tâm")+").",
        validChapters:isDispersion?["T12_C3"]:["T11_C3","T12_C3"]
      };
    }else{
      return{
        grade:"10",chapterId:"T10_C5",lessonId:getCurriculumLessonV84("10","T10_C5",[]),
        level:curLv||"TH",
        yccdCode:"YCCD-T10_C5",
        reason:"YCCD Toán 10 – Chương 5: Các số đặc trưng của mẫu số liệu không ghép nhóm.",
        validChapters:["T10_C5"]
      };
    }
  }

  // --- YCCD 5: Toán 10 – Chương 2 (BPT & Hệ BPT bậc nhất hai ẩn) & Chuyên đề Toán 12 (T12_CD Quy hoạch tuyến tính) ---
  const isExplicitLinearIneq=/(bất\s*phương\s*trình\s*bậc\s*nhất\s*hai\s*ẩn|hệ\s*bất\s*phương\s*trình\s*bậc\s*nhất\s*hai\s*ẩn|miền\s*nghiệm\s*(?:là|của)|nửa\s*mặt\s*phẳng\s*(?:chứa|không\s*chứa)\s*gốc\s*tọa\s*độ|quy\s*hoạch\s*tuyến\s*tính|miền\s*phương\s*án|hàm\s*mục\s*tiêu)/i.test(full)
    ||(/bất\s*phương\s*trình/i.test(stem)&&/\b\d*\s*x\s*[+-]\s*\d*\s*y\s*(?:\\le|\\ge|≤|≥|<=|>=|<|>)/i.test(stem));
  const isTwoVarWordLinear=/(\bx\b[\s\S]{0,60}\by\b|\by\b[\s\S]{0,60}\bx\b)/i.test(stem)
    &&/(ngân\s*sách\s*tối\s*đa|tối\s*đa\s*là|ít\s*nhất\s*\d+|không\s*vượt\s*quá|hai\s*loại|hai\s*nguồn|cần\s*nạp\s*ít\s*nhất|cần\s*mua|nhập\s*\$?x\$?|sản\s*xuất\s*hai\s*loại|x\s*(?:\\ge|≥|>=)\s*[01]\s*[,;]\s*y\s*(?:\\ge|≥|>=)\s*[01])/i.test(full)
    &&/(x\s*[+-]\s*\d*y|\d+x\s*\+\s*\d+y|kcal|nghìn\s*đồng|triệu\s*đồng|lợi\s*nhuận|chi\s*phí)/i.test(full)
    &&!hasRealDerivative&&!/x\^2|x\^3|x²|x³/.test(stem);

  if((isExplicitLinearIneq||isTwoVarWordLinear)&&!hasRealDerivative){
    // Bảo vệ Chuyên đề Toán 12 (Quy hoạch tuyến tính) nếu câu đang ở T12_CD
    const isT12CdLp=/(quy\s*hoạch\s*tuyến\s*tính|miền\s*phương\s*án|hàm\s*mục\s*tiêu)/i.test(full);
    if(curCh==="T12_CD"||isT12CdLp){
      return{
        grade:"12",chapterId:"T12_CD",lessonId:getCurriculumLessonV84("12","T12_CD",["quy hoạch"]),
        level:curLv||"VD",
        yccdCode:"YCCD-T12_CD",
        reason:"YCCD Chuyên đề Toán 12 – Quy hoạch tuyến tính.",
        validChapters:["T12_CD","T10_C2"]
      };
    }
    const ls=getCurriculumLessonV84("10","T10_C2",/hệ\s*bất\s*phương\s*trình|lớn\s*nhất|nhỏ\s*nhất|tối\s*đa|ít\s*nhất/i.test(full)?["hệ bất phương trình"]:["bất phương trình bậc nhất hai ẩn"]);
    return{
      grade:"10",chapterId:"T10_C2",lessonId:ls,
      level:/(lớn\s*nhất|nhỏ\s*nhất|tối\s*đa|tối\s*thiểu|lợi\s*nhuận|chi\s*phí|ít\s*nhất)/i.test(full)?"VD":(curLv||"TH"),
      yccdCode:"YCCD-T10_C2",
      reason:"YCCD Toán 10 – Chương 2: Bất phương trình và Hệ bất phương trình bậc nhất hai ẩn.",
      validChapters:["T10_C2","T12_CD"]
    };
  }

  // --- YCCD 6A: Toán 10 – Chương 7 (Phương pháp tọa độ trong mặt phẳng Oxy — CHẠY TRƯỚC T11_C1!) ---
  const isT10Oxy=/(phương\s*trình\s*(?:tổng\s*quát|tham\s*số)\s*của\s*đường\s*thẳng|vectơ\s*(?:pháp\s*tuyến|chỉ\s*phương)\s*của\s*đường\s*thẳng|phương\s*trình\s*đường\s*tròn|phương\s*trình\s*chính\s*tắc\s*của\s*(?:elip|hypebol|parabol)|độ\s*dài\s*trục\s*lớn|tiêu\s*cự\s*của\s*(?:elip|hypebol)|đường\s*chuẩn\s*của\s*parabol)/i.test(full)
    ||(/\bOxy\b/i.test(full)&&/(?:d_?1\s*:|d_?2\s*:|đường\s*thẳng\s*d|hai\s*(?:tuyến\s*)?đường\s*thẳng|d\s*\(\s*[A-Z]\s*[,;]\s*d|góc\s*giữa\s*hai\s*đường\s*thẳng)/i.test(full)&&!/bất\s*phương\s*trình|miền\s*nghiệm/i.test(full));
  if(isT10Oxy&&!has3DCoord&&!isExplicitLinearIneq){
    return{
      grade:"10",chapterId:"T10_C7",lessonId:getCurriculumLessonV84("10","T10_C7",/đường tròn/i.test(full)?["đường tròn"]:(/elip|hypebol|conic/i.test(full)?["conic"]:["đường thẳng"])),
      level:curLv||"TH",
      yccdCode:"YCCD-T10_C7",
      reason:"YCCD Toán 10 – Chương 7: Phương pháp tọa độ trong mặt phẳng Oxy (Đường thẳng, Đường tròn, Ba đường Conic).",
      validChapters:["T10_C7"]
    };
  }

  // --- YCCD 6B: Toán 10 – Chương 4 (Vectơ phẳng 2D & Hợp lực — CHẠY TRƯỚC T11_C1 để tránh bị \cos kéo nhầm!) ---
  const isT10Vec2d=/(hợp\s*lực|hai\s*lực|lực\s*kéo|trọng\s*lực.*(?:mặt\s*dốc|phương\s*ngang)|công\s*(?:của|do)\s*lực|tích\s*vô\s*hướng|vectơ\s*khác\s*vectơ-?không|hai\s*vectơ.*(?:cùng\s*phương|vuông\s*góc|đều\s*khác)|quy\s*tắc\s*(?:ba\s*điểm|hình\s*bình\s*hành)|\\vec\{[A-Za-z]+\}\s*(?:\\cdot|·|\\perp|⊥))/i.test(full);
  if(isT10Vec2d&&!has3DCoord&&!hasRealDerivative){
    return{
      grade:"10",chapterId:"T10_C4",lessonId:getCurriculumLessonV84("10","T10_C4",/tích vô hướng/i.test(full)?["tích vô hướng"]:["vectơ"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T10_C4",
      reason:"YCCD Toán 10 – Chương 4: Vectơ trong mặt phẳng, Tích vô hướng & ứng dụng hợp lực 2D.",
      validChapters:["T10_C4"]
    };
  }

  // --- YCCD 6C: Toán 10 – Chương 3 (Giá trị lượng giác góc 0°..180° & Hệ thức lượng tam giác — CHẠY TRƯỚC T11_C1!) ---
  const isT10TrigAngle0to180=/(góc\s*tù|góc\s*bù|0\s*(?:\^\{?\\circ\}?|°)\s*(?:<|\\le|≤)\s*[^0-9]{1,8}\s*(?:<|\\le|≤)\s*180|90\s*(?:\^\{?\\circ\}?|°)\s*<\s*[^0-9]{1,8}\s*<\s*180|giá\s*trị\s*của\s*(?:\\?sin|\\?cos|\\?tan|\\?cot)\s*\(?\s*(?:120|135|150|30|45|60|90|180)\s*(?:\^\{?\\circ\}?|°))/i.test(full)
    &&!/radian|\\pi|phương\s*trình\s*lượng\s*giác|hàm\s*số\s*lượng\s*giác|tuần\s*hoàn/i.test(full);
  const isT10TrigTriangle=/(định\s*l[íý]\s*côsin|định\s*l[íý]\s*cosin|định\s*l[íý]\s*sin|công\s*thức\s*hê-?rông|diện\s*tích\s*(?:của\s*)?(?:tam\s*giác|khu\s*đất\s*hình\s*tam\s*giác)|xe\s*cứu\s*hỏa|thang\s*dài|góc\s*(?:nghiêng|nâng|hạ)|giác\s*kế|đo\s*chiều\s*cao|hai\s*bờ\s*sông)/i.test(full)
    ||(/tam\s*giác\s*\$?ABC\$?/i.test(stem)&&/(\\widehat|góc\s*[ABC]\s*=|\^\{\\circ\}|°|\bAB\s*=|\bAC\s*=|\bBC\s*=)/i.test(stem)&&!/hình\s*chóp|lăng\s*trụ|Oxyz|đạo\s*hàm|vectơ/i.test(full));
  if((isT10TrigAngle0to180||isT10TrigTriangle)&&!hasRealDerivative&&!has3DCoord){
    const lsPref=isT10TrigAngle0to180?["giá trị lượng giác"]:["hệ thức lượng"];
    return{
      grade:"10",chapterId:"T10_C3",lessonId:getCurriculumLessonV84("10","T10_C3",lsPref),
      level:curLv||"TH",
      yccdCode:"YCCD-T10_C3",
      reason:"YCCD Toán 10 – Chương 3: "+(isT10TrigAngle0to180?"Giá trị lượng giác của góc từ 0° đến 180°":"Hệ thức lượng trong tam giác (Côsin, Sin, Diện tích tam giác)")+".",
      validChapters:["T10_C3"]
    };
  }

  // --- YCCD 6D: Toán 11 – Chương 5 (Giới hạn & Hàm số liên tục — CHẠY TRƯỚC T11_C1!) ---
  if(/(\\lim\b|giới\s*hạn\s*của\s*(?:dãy\s*số|hàm\s*số)|hàm\s*số\s*(?:nào\s*sau\s*đây\s*)?liên\s*tục\s*(?:tại|trên)|liên\s*tục\s*trên\s*(?:toàn\s*bộ|khoảng|đoạn|\\mathbb\{R\}|ℝ))/i.test(full)&&!hasT12AnalysisSignals&&!hasRealDerivative){
    return{
      grade:"11",chapterId:"T11_C5",lessonId:getCurriculumLessonV84("11","T11_C5",/liên tục/i.test(full)?["liên tục"]:["giới hạn"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T11_C5",
      reason:"YCCD Toán 11 – Chương 5: Giới hạn và Hàm số liên tục.",
      validChapters:["T11_C5"]
    };
  }

  // --- YCCD 6E: Quy tắc cộng xác suất / Giản đồ Ven (T11_C8 / T10_C1) ---
  if(/(P\s*\(\s*A\s*(?:\\cap|∩|\\cup|∪)\s*B\s*\)|giản\s*đồ\s*(?:tập\s*hợp|ven)|biểu\s*đồ\s*ven)/i.test(full)&&!hasBayes){
    const isProbStyle=/P\s*\(\s*A\s*(?:\\cap|∩|\\cup|∪)\s*B\s*\)|xác\s*suất/i.test(full);
    const g=isProbStyle?"11":"10";
    const ch=isProbStyle?"T11_C8":"T10_C1";
    return{
      grade:g,chapterId:ch,lessonId:getCurriculumLessonV84(g,ch,[]),
      level:curLv||"VD",
      yccdCode:"YCCD-"+ch,
      reason:"YCCD Toán "+g+" – "+ch+": "+(isProbStyle?"Quy tắc cộng xác suất (biến cố hợp, giao)":"Tập hợp và các phép toán trên tập hợp (biểu đồ Ven)")+".",
      validChapters:["T11_C8","T10_C1"]
    };
  }

  // --- YCCD 6F: Toán 11 – Chương 1 (Hàm số lượng giác & Phương trình lượng giác) ---
  const hasTrigFunc=/(\\sin|\\cos|\\tan|\\cot|\bsin\s*\(|\bcos\s*\(|\btan\s*\(|\bcot\s*\(|\bsin\s*x|\bcos\s*x|\btan\s*x|\bcot\s*x)/i.test(full);
  const isT11Trig=/(phương\s*trình\s*lượng\s*giác|hàm\s*số\s*lượng\s*giác|công\s*thức\s*(?:cộng|nhân\s*đôi|biến\s*đổi)|vòng\s*quay|đu\s*quay|thủy\s*triều|mực\s*nước.*(?:sin|cos)|dao\s*động\s*điều\s*hòa|tuần\s*hoàn\s*với\s*chu\s*k[ìỳ])/i.test(full)
    ||(hasTrigFunc&&!hasRealDerivative&&!/tam\s*giác\s*ABC|định\s*l[íý]\s*(?:sin|côsin|cosin)|góc\s*(?:nâng|hạ|nghiêng)|xe\s*cứu\s*hỏa|thang\s*dài/i.test(full));
  if(isT11Trig&&!hasRealDerivative){
    const ls=getCurriculumLessonV84("11","T11_C1",/phương trình lượng giác|\\sin\s*x\s*=|\\cos\s*x\s*=/i.test(full)?["phương trình lượng giác"]:["hàm số lượng giác"]);
    return{
      grade:"11",chapterId:"T11_C1",lessonId:ls,
      level:curLv||"TH",
      yccdCode:"YCCD-T11_C1",
      reason:"YCCD Toán 11 – Chương 1: Hàm số lượng giác và Phương trình lượng giác (không dùng đạo hàm).",
      validChapters:["T11_C1"]
    };
  }

  // --- YCCD 7: Toán 11 – Chương 6 (Mũ & Logarit) & Chuyên đề Toán 12 (Tài chính / Lãi kép) ---
  const isFinanceCompound=/(lãi\s*kép|lãi\s*suất\s*danh\s*nghĩa|lãi\s*suất\s*thực|gửi\s*tiết\s*kiệm|vay\s*trả\s*góp)/i.test(full);
  const isExpLog=/(\\log\b|\\ln\b|logarit|lôgarit|phương\s*trình\s*mũ|bất\s*phương\s*trình\s*mũ|hàm\s*số\s*mũ|chu\s*k[ìỳ]\s*bán\s*rã|phóng\s*xạ|độ\s*pH|decibel|thang\s*richter)/i.test(full);
  if((isExpLog||isFinanceCompound)&&!hasRealDerivative){
    // Bảo vệ Chuyên đề Tài chính Toán 12 (T12_CD) và Nhị thức Newton (T10_C8)
    if(isFinanceCompound&&curCh==="T12_CD"){
      return{
        grade:"12",chapterId:"T12_CD",lessonId:getCurriculumLessonV84("12","T12_CD",["tài chính","tiền tệ"]),
        level:curLv||"TH",
        yccdCode:"YCCD-T12_CD",
        reason:"YCCD Chuyên đề Toán 12 – Ứng dụng toán học trong tài chính (lãi kép).",
        validChapters:["T12_CD","T11_C6"]
      };
    }
    if(isFinanceCompound&&curCh==="T10_C8"&&/nhị\s*thức|khai\s*triển/i.test(full)){
      return{
        grade:"10",chapterId:"T10_C8",lessonId:getCurriculumLessonV84("10","T10_C8",["nhị thức"]),
        level:curLv||"TH",
        yccdCode:"YCCD-T10_C8",
        reason:"YCCD Toán 10 – Chương 8: Ứng dụng Nhị thức Newton tính lãi kép.",
        validChapters:["T10_C8","T11_C6"]
      };
    }
    return{
      grade:"11",chapterId:"T11_C6",lessonId:getCurriculumLessonV84("11","T11_C6",["logarit","mũ"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T11_C6",
      reason:"YCCD Toán 11 – Chương 6: Hàm số mũ và Hàm số lôgarit.",
      validChapters:isFinanceCompound?["T11_C6","T12_CD"]:["T11_C6"]
    };
  }

  // --- YCCD 8: Xác suất (T10_C9 cổ điển & T11_C8 quy tắc tính) TRƯỚC Tổ hợp (T10_C8) ---
  const asksProbability=/(tính\s*xác\s*suất|xác\s*suất\s*(?:để|của\s*biến\s*cố|là|bằng)|không\s*gian\s*mẫu|biến\s*cố\s*đối|P\s*\(\s*[A-Z]\s*\))/i.test(full);
  if(asksProbability){
    const isT11Prob=/(biến\s*cố\s*(?:độc\s*lập|xung\s*khắc|hợp|giao)|quy\s*tắc\s*(?:cộng|nhân)\s*xác\s*suất|P\s*\(\s*A\s*[∪∩\\cup\\cap]\s*B\s*\))/i.test(full);
    const g=isT11Prob?"11":"10";
    const ch=isT11Prob?"T11_C8":"T10_C9";
    return{
      grade:g,chapterId:ch,lessonId:getCurriculumLessonV84(g,ch,[]),
      level:curLv||"TH",
      yccdCode:"YCCD-"+ch,
      reason:"YCCD Toán "+g+" – "+ch+": "+(isT11Prob?"Các quy tắc tính xác suất":"Tính xác suất theo định nghĩa cổ điển")+".",
      validChapters:isT11Prob?["T11_C8"]:["T10_C9","T11_C8"]
    };
  }

  const isCombinatorics=/(quy\s*tắc\s*cộng|quy\s*tắc\s*nhân|hoán\s*vị|chỉnh\s*hợp|tổ\s*hợp|nhị\s*thức\s*newton|khai\s*triển\s*\([^)]+\)\^[45]|có\s*bao\s*nhiêu\s*cách\s*(?:chọn|xếp|lập)|lập\s*được\s*bao\s*nhiêu\s*số\s*tự\s*nhiên|mật\s*mã.*chữ\s*số\s*đôi\s*một\s*khác\s*nhau)/i.test(full);
  if(isCombinatorics&&!asksProbability){
    return{
      grade:"10",chapterId:"T10_C8",lessonId:getCurriculumLessonV84("10","T10_C8",/nhị thức|khai triển/i.test(full)?["nhị thức"]:["hoán vị","tổ hợp"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T10_C8",
      reason:"YCCD Toán 10 – Chương 8: Đại số tổ hợp (Quy tắc đếm, Hoán vị – Chỉnh hợp – Tổ hợp, Nhị thức Newton).",
      validChapters:["T10_C8"]
    };
  }

  // (YCCD T10_C3, T10_C4, T10_C7 đã được kiểm tra ở ưu tiên cao phía trên trước T11_C1)

  // --- YCCD 12: Toán 10 – Chương 6 (Hàm số bậc hai, Tam thức bậc hai) ---
  const isT10Quad=/(tam\s*thức\s*bậc\s*hai|dấu\s*của\s*tam\s*thức|bất\s*phương\s*trình\s*bậc\s*hai\s*một\s*ẩn|phương\s*trình\s*quy\s*về\s*phương\s*trình\s*bậc\s*hai|hoành\s*độ\s*đỉnh\s*của\s*parabol|trục\s*đối\s*xứng\s*của\s*parabol)/i.test(full);
  if(isT10Quad&&!hasRealDerivative&&!has3DCoord){
    return{
      grade:"10",chapterId:"T10_C6",lessonId:getCurriculumLessonV84("10","T10_C6",/tam thức/i.test(full)?["tam thức"]:["bậc hai"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T10_C6",
      reason:"YCCD Toán 10 – Chương 6: Hàm số bậc hai, Dấu tam thức bậc hai & PT quy về bậc hai.",
      validChapters:["T10_C6"]
    };
  }

  // --- YCCD 13: Toán 11 – Chương 2 (Dãy số, CSC, CSN) ---
  if(/(cấp\s*số\s*cộng|cấp\s*số\s*nhân|công\s*sai\s*d|công\s*bội\s*q)/i.test(full)&&!hasRealDerivative){
    return{
      grade:"11",chapterId:"T11_C2",lessonId:getCurriculumLessonV84("11","T11_C2",/cấp số nhân/i.test(full)?["cấp số nhân"]:["cấp số cộng"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T11_C2",
      reason:"YCCD Toán 11 – Chương 2: Dãy số, Cấp số cộng và Cấp số nhân.",
      validChapters:["T11_C2"]
    };
  }

  // --- YCCD 14: Toán 11 – Chương 5 (Giới hạn & Hàm số liên tục — KHÔNG chứa Tiệm cận/Cực trị T12_C1) ---
  if(/(\\lim\b|giới\s*hạn\s*của\s*(?:dãy\s*số|hàm\s*số)|hàm\s*số\s*liên\s*tục\s*tại)/i.test(full)&&!hasT12AnalysisSignals&&!hasRealDerivative){
    return{
      grade:"11",chapterId:"T11_C5",lessonId:getCurriculumLessonV84("11","T11_C5",/liên tục/i.test(full)?["liên tục"]:["giới hạn"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T11_C5",
      reason:"YCCD Toán 11 – Chương 5: Giới hạn và Hàm số liên tục.",
      validChapters:["T11_C5"]
    };
  }

  // --- YCCD 15: Toán 11 – Chương 9 (Đạo hàm cơ bản) vs Toán 12 – Chương 1 (Khảo sát hàm số & Ứng dụng đạo hàm) ---
  const isRationalOrCubic=/(hàm\s*số\s*bậc\s*ba|y\s*=\s*(?:f\(x\)\s*=\s*)?\\frac\{[^}]*x[^}]*\}\{[^}]*x[^}]*\}|y\s*=\s*-?\d*x\^3)/i.test(full);
  const isT12Optimization=/(bể\s*chứa.*không\s*nắp|cắt\s*(?:bốn|4)\s*góc|chi\s*phí\s*trung\s*bình|tối\s*ưu\s*hóa\s*ngân\s*sách|lợi\s*nhuận\s*(?:đạt\s*)?lớn\s*nhất.*C\(x\)|C'\(|L'\(|V'\(|S'\()/i.test(full);

  if(hasT12AnalysisSignals||isRationalOrCubic||isT12Optimization){
    const ls=getCurriculumLessonV84("12","T12_C1",
      /tiệm cận/i.test(full)?["tiệm cận"]:
      (/giá trị lớn nhất|giá trị nhỏ nhất|tối ưu|chi phí|lợi nhuận|bể chứa/i.test(full)?["giá trị lớn nhất","khảo sát"]:["đơn điệu","cực trị"])
    );
    return{
      grade:"12",chapterId:"T12_C1",lessonId:ls,
      level:/(tối ưu|chi phí|lợi nhuận|tham số|bể chứa|ngân sách)/i.test(full)?"VD":(curLv||"TH"),
      yccdCode:"YCCD-T12_C1",
      reason:"YCCD Toán 12 – Chương 1: Ứng dụng đạo hàm để khảo sát hàm số (Đơn điệu, Cực trị, Tiệm cận, GTLN–GTNN, Tối ưu 1 biến).",
      validChapters:["T12_C1"]
    };
  }

  // Đạo hàm cơ bản Toán 11 (tính f'(x), quy tắc đạo hàm tích/thương/hợp, tiếp tuyến, vận tốc tức thời) — KHÔNG đẩy sang T12_C1!
  if(hasRealDerivative&&!hasT12AnalysisSignals){
    return{
      grade:"11",chapterId:"T11_C9",lessonId:getCurriculumLessonV84("11","T11_C9",["quy tắc tính đạo hàm","đạo hàm"]),
      level:curLv||"TH",
      yccdCode:"YCCD-T11_C9",
      reason:"YCCD Toán 11 – Chương 9: Đạo hàm cơ bản (quy tắc tính đạo hàm, tiếp tuyến, ý nghĩa vật lí).",
      validChapters:["T11_C9","T12_C1"]
    };
  }

  return null;
}

/* =========================================================================
   3. NỐI THẲNG VÀO OTAP_V53, OTAP_V54, OTAP_V59 & OTAP_V66 (1 CHUẨN DUY NHẤT)
   ========================================================================= */
function isQuestionTrulyMisplacedV84(qObj){
  if(!qObj||typeof qObj!=="object")return null;
  const cls=classifyQuestionByYccdV84(qObj);
  if(!cls)return null;
  const curG=String(qObj.grade||"").trim();
  const curCh=String(qObj.chapterId||(qObj.lessonId?String(qObj.lessonId).split("_").slice(0,2).join("_"):"")||"").toUpperCase().trim();
  // Nếu chương hiện tại nằm trong danh sách validChapters hợp lệ theo YCCD -> KHÔNG báo lệch!
  if(curCh&&Array.isArray(cls.validChapters)&&cls.validChapters.indexOf(curCh)>=0&&curG===String(cls.grade)){
    return null;
  }
  if(curG===String(cls.grade)&&curCh===String(cls.chapterId).toUpperCase()){
    return null;
  }
  return cls;
}

function patchLegacyClassifiersV84(){
  // 1. Dọn quy tắc học nhầm V59 ngay lập tức
  const purged=purgeBadLearnedRulesV84();

  // 2. Patch OTAP_V53.suggestRealworldTarget -> dùng chuẩn YCCD V84
  if(global.OTAP_V53){
    global.OTAP_V53.suggestRealworldTarget=function(qObj){
      const cls=classifyQuestionByYccdV84(qObj);
      if(!cls)return null;
      return{
        grade:cls.grade,
        chapterId:cls.chapterId,
        lessonId:cls.lessonId,
        level:cls.level,
        reason:"["+cls.yccdCode+"] "+cls.reason
      };
    };
  }

  // 3. Patch OTAP_V54.detectExactScopeMismatch & scanMisplaced -> chỉ báo câu THỰC SỰ lệch YCCD
  if(global.OTAP_V54){
    global.OTAP_V54.detectExactScopeMismatch=function(qObj){
      const cls=isQuestionTrulyMisplacedV84(qObj);
      if(!cls)return null;
      const chNum=parseInt((String(cls.chapterId).match(/C(\d+)/i)||[0,1])[1],10);
      const term=(cls.grade==="10"&&chNum>=6)||(cls.grade==="11"&&chNum>=6)||(cls.grade==="12"&&chNum>=4)?"HK2":"HK1";
      return{
        grade:cls.grade,
        chapterId:cls.chapterId,
        lessonId:cls.lessonId,
        level:cls.level,
        term:term,
        label:"["+cls.yccdCode+"] Toán "+cls.grade+" – "+cls.chapterId+": "+cls.reason
      };
    };

    // Nâng cấp modal Rà soát V54: thêm nút "Giữ nguyên" từng câu & nút "Dọn quy tắc học nhầm"
    global.OTAP_V54.openBatchScopeRelocateModal=function(){
      openYccdAuditModalV84();
    };
  }

  // 4. Patch OTAP_V59.matchTeacherScopeRule để chặn quy tắc chung chung
  if(global.OTAP_V59&&typeof global.OTAP_V59.matchTeacherScopeRule==="function"&&!global.OTAP_V59.matchTeacherScopeRule._v84Safe){
    const origMatch=global.OTAP_V59.matchTeacherScopeRule;
    const safeMatch=function(qObj){
      purgeBadLearnedRulesV84();
      return origMatch.apply(this,arguments);
    };
    safeMatch._v84Safe=true;
    global.OTAP_V59.matchTeacherScopeRule=safeMatch;
  }

  if(purged>0&&console&&console.info){
    console.info("[V84] Đã tự động dọn "+purged+" quy tắc học nhầm quá chung chung trong V59.");
  }
}

/* =========================================================================
   4. MODAL RÀ SOÁT NHÃN THEO YÊU CẦU CẦN ĐẠT (YCCD GDPT 2018 – KNTT)
   ========================================================================= */
function escV84(s){
  return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function scanAllBankByYccdV84(){
  const findings=[];
  const qs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  qs.forEach(function(q){
    if(!q||!q.id)return;
    const cls=isQuestionTrulyMisplacedV84(q);
    if(!cls)return;
    const curG=String(q.grade||"12");
    const curCh=String(q.chapterId||(q.lessonId?String(q.lessonId).split("_").slice(0,2).join("_"):"")||"").toUpperCase();
    findings.push({
      id:q.id,
      ref:q,
      curGrade:curG,
      curCh:curCh||("T"+curG+"_?"),
      targetGrade:cls.grade,
      targetCh:cls.chapterId,
      targetLs:cls.lessonId,
      targetLevel:cls.level||q.level||"TH",
      yccdCode:cls.yccdCode,
      reason:cls.reason,
      isCrossGrade:curG!==cls.grade,
      preview:stripPlainV84((q._rawSource&&q._rawSource.q)||q.q||"").slice(0,130)
    });
  });
  return findings;
}

function openYccdAuditModalV84(filterMode){
  purgeBadLearnedRulesV84();
  let modal=document.getElementById("v84-yccd-audit-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v84-yccd-audit-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1390";
    modal.onclick=function(e){if(e.target===modal)modal.classList.add("hidden");};
    modal.innerHTML=
      "<div class='modal-box' style='max-width:940px;width:96vw;max-height:90vh;display:flex;flex-direction:column;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;border-bottom:1.5px solid #e2e8f0;padding-bottom:8px;'>"
          +"<div>"
            +"<h3 style='margin:0;color:#0f172a;font-size:1.04rem;'>🎯 RÀ SOÁT &amp; CHUYỂN NHÃN CHUẨN YÊU CẦU CẦN ĐẠT (GDPT 2018 – KNTT)</h3>"
            +"<div style='font-size:0.78rem;color:#475569;'>Đã khóa chống bắt nhầm Lượng giác 11, Hệ BPT 2 ẩn 10, Xác suất 10, Đạo hàm 11, Chuyên đề 12 &amp; đã dọn quy tắc học nhầm.</div>"
          +"</div>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v84-yccd-audit-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
        +"<div id='v84-audit-toolbar' style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;'></div>"
        +"<div id='v84-audit-summary' style='font-size:0.83rem;color:#1e293b;margin-bottom:8px;padding:8px 12px;border-radius:8px;background:#f0fdf4;border:1px solid #86efac;'></div>"
        +"<div id='v84-audit-list' style='flex:1 1 auto;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px;'></div>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid #e2e8f0;'>"
          +"<label style='display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;font-weight:700;cursor:pointer;margin:0;'><input type='checkbox' id='v84-chk-all' checked style='width:auto;' onchange=\"document.querySelectorAll('.v84-item-chk').forEach(function(c){c.checked=this.checked;}.bind(this))\"> Chọn tất cả đang hiện</label>"
          +"<div style='display:flex;gap:8px;flex-wrap:wrap;'>"
            +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V84.resetAllV59Rules()'>🧹 Xóa sạch quy tắc học cũ (V59)</button>"
            +"<button type='button' id='v84-btn-apply' class='btn btn-sm' style='background:#ea580c;color:#fff;font-weight:800;' onclick='window.OTAP_V84.applySelectedRelocations()'>🚚 Chuyển các câu đã chọn về đúng YCCD</button>"
          +"</div>"
        +"</div>"
      +"</div>";
    document.body.appendChild(modal);
  }

  const mode=filterMode||"all";
  const allFindings=scanAllBankByYccdV84();
  const filtered=allFindings.filter(function(f){
    if(mode==="cross")return f.isCrossGrade;
    if(mode==="same")return !f.isCrossGrade;
    return true;
  });
  global._v84Findings=filtered;

  const crossCnt=allFindings.filter(function(f){return f.isCrossGrade;}).length;
  const sameCnt=allFindings.length-crossCnt;

  const tb=document.getElementById("v84-audit-toolbar");
  if(tb){
    tb.innerHTML=
      "<button type='button' class='btn btn-sm "+(mode==="all"?"btn-primary":"btn-outline")+"' onclick=\"window.OTAP_V84.openAuditModal('all')\">Tất cả ("+allFindings.length+")</button>"
      +"<button type='button' class='btn btn-sm "+(mode==="cross"?"btn-danger":"btn-outline")+"' onclick=\"window.OTAP_V84.openAuditModal('cross')\">🚨 Lệch Khối ("+crossCnt+")</button>"
      +"<button type='button' class='btn btn-sm "+(mode==="same"?"btn-success":"btn-outline")+"' onclick=\"window.OTAP_V84.openAuditModal('same')\">📂 Lệch Chương cùng khối ("+sameCnt+")</button>";
  }

  const sum=document.getElementById("v84-audit-summary");
  const list=document.getElementById("v84-audit-list");
  const applyBtn=document.getElementById("v84-btn-apply");

  if(!filtered.length){
    sum.innerHTML="✅ <b>Sạch chuẩn YCCD!</b> Không có câu nào bị lệch trong bộ lọc hiện tại.";
    list.innerHTML="<div style='text-align:center;color:#059669;padding:24px;font-weight:700;'>Toán 10 – 11 – 12 đều khớp Yêu cầu cần đạt GDPT 2018!</div>";
    if(applyBtn)applyBtn.disabled=true;
  }else{
    sum.innerHTML="⚠️ Phát hiện <b>"+filtered.length+" câu thực sự lệch chuẩn YCCD</b> (đã lọc bỏ toàn bộ lỗi bắt nhầm). Thầy xem nhanh và bấm nút cam để di chuyển sạch về đúng Khối/Chương/Bài!";
    list.innerHTML=filtered.map(function(f,i){
      return "<div style='display:flex;align-items:flex-start;gap:8px;padding:9px 11px;border:1px solid #e2e8f0;border-left:4px solid "+(f.isCrossGrade?"#dc2626":"#d97706")+";border-radius:8px;background:#fff;'>"
        +"<input type='checkbox' class='v84-item-chk' value='"+i+"' checked style='width:auto;margin-top:4px;'>"
        +"<div style='flex:1;min-width:0;'>"
          +"<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;'>"
            +"<div style='font-size:0.8rem;font-weight:700;'>"
              +"<span style='background:#fee2e2;color:#b91c1c;padding:2px 7px;border-radius:6px;'>Đang ở: Toán "+escV84(f.curGrade)+" • "+escV84(f.curCh)+"</span>"
              +" <span style='color:#64748b;'>→</span> "
              +"<span style='background:#dcfce7;color:#166534;padding:2px 7px;border-radius:6px;'>Đích YCCD: Toán "+escV84(f.targetGrade)+" • "+escV84(f.targetCh)+" ("+escV84(f.targetLs)+")</span>"
            +"</div>"
            +"<button type='button' class='btn btn-ghost btn-sm' style='font-size:0.72rem;padding:2px 7px;color:#475569;' onclick=\"window.OTAP_V84.keepOriginal('"+escV84(f.id)+"','"+mode+"')\">✓ Giữ nguyên</button>"
          +"</div>"
          +"<div style='font-size:0.81rem;color:#1e293b;line-height:1.38;'>"+escV84(f.preview)+"</div>"
          +"<div style='font-size:0.74rem;color:#0369a1;margin-top:2px;font-weight:600;'>📌 ["+escV84(f.yccdCode)+"] "+escV84(f.reason)+"</div>"
        +"</div>"
      +"</div>";
    }).join("");
    if(applyBtn)applyBtn.disabled=false;
  }
  modal.classList.remove("hidden");
}

function keepOriginalV84(qId,mode){
  ignoreQuestionFromAuditV84(qId);
  openYccdAuditModalV84(mode||"all");
}

function applySelectedRelocationsV84(){
  const findings=Array.isArray(global._v84Findings)?global._v84Findings:[];
  const indices=[];
  document.querySelectorAll(".v84-item-chk:checked").forEach(function(cb){
    const idx=parseInt(cb.value,10);
    if(!isNaN(idx)&&findings[idx])indices.push(idx);
  });
  if(!indices.length){alert("Hãy tick chọn ít nhất 1 câu cần di chuyển.");return;}

  const savedBank=(typeof global.otapReadJson==="function")?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
  let moved=0;
  indices.forEach(function(idx){
    const f=findings[idx];
    const q=f.ref;
    if(!q)return;
    q.grade=f.targetGrade;
    q.chapterId=f.targetCh;
    q.lessonId=f.targetLs;
    q._bankEditedTs=Date.now();
    const sIdx=savedBank.findIndex(function(x){return x&&x.id===q.id;});
    if(sIdx>=0)savedBank[sIdx]=q;else savedBank.push(q);
    moved++;
  });
  if(typeof global.otapWriteJson==="function"){
    global.otapWriteJson("CUSTOM_WORD_QUESTIONS",savedBank);
  }
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
  alert("✅ Đã di chuyển chuẩn YCCD thành công "+moved+" câu hỏi về đúng Khối / Chương / Bài!");
  openYccdAuditModalV84("all");
}

function resetAllV59RulesV84(){
  if(!confirm("Xóa toàn bộ quy tắc ghi đè cũ của V59 để hệ thống chỉ dùng bộ chuẩn YCCD GDPT 2018?"))return;
  try{
    if(typeof global.otapWriteJson==="function")global.otapWriteJson(SCOPE_RULES_KEY_V59,[]);
    else localStorage.setItem(SCOPE_RULES_KEY_V59,"[]");
  }catch(_){}
  alert("✅ Đã xóa sạch quy tắc học cũ (V59).");
  openYccdAuditModalV84("all");
}

function mountYccdDirectButtonsV84(){
  const isStaff=Boolean(global.currentUser&&(global.currentUser.role==="admin"||global.currentUser.role==="teacher"));
  if(!isStaff)return;

  // 1. Nút trực tiếp trong tab Ngân hàng (cạnh nút Bổ sung BBT)
  const bankPanel=document.getElementById("panel-bank");
  if(bankPanel&&!bankPanel.classList.contains("hidden")){
    const actions=bankPanel.querySelector(".panel-actions");
    if(actions&&!document.getElementById("v84-btn-bank-yccd")){
      const btn=document.createElement("button");
      btn.id="v84-btn-bank-yccd";
      btn.type="button";
      btn.className="btn btn-sm";
      btn.style.cssText="background:#ea580c;color:#fff;font-weight:700;white-space:nowrap;flex-shrink:0;";
      btn.textContent="🎯 Rà soát nhãn YCCD";
      btn.title="Rà soát & chuyển nhãn chuẩn Yêu cầu cần đạt GDPT 2018 (lọc Lệch khối / Lệch chương + nút Giữ nguyên)";
      btn.onclick=function(){openYccdAuditModalV84("all");};
      const toolsWrap=actions.querySelector(".v85-bank-tools-wrap,.exam-more-wrap");
      if(toolsWrap&&toolsWrap.parentNode===actions)actions.insertBefore(btn,toolsWrap);
      else actions.appendChild(btn);
    }
  }

  // 2. Nút trực tiếp trong Quản trị -> 3. Quản lý chuyên sâu Ngân hàng (cạnh nút Bổ sung BBT)
  const admBbt=document.getElementById("v76-btn-admin-bbt")||document.getElementById("v78-btn-sitewide-hygiene");
  if(admBbt&&admBbt.parentNode&&!document.getElementById("v84-btn-admin-yccd")){
    const btn=document.createElement("button");
    btn.id="v84-btn-admin-yccd";
    btn.type="button";
    btn.className="btn btn-sm";
    btn.style.cssText="background:#ea580c;color:#fff;font-weight:700;white-space:nowrap;";
    btn.textContent="🎯 Rà soát nhãn YCCD";
    btn.onclick=function(){openYccdAuditModalV84("all");};
    admBbt.parentNode.insertBefore(btn,admBbt.nextSibling);
  }
}

function installV84UiHooks(){
  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v84UiWrapped){
    const orig=global.renderQuestionBankTreePanel;
    const wrap=function(){
      const r=orig.apply(this,arguments);
      setTimeout(mountYccdDirectButtonsV84,90);
      return r;
    };
    wrap._v84UiWrapped=true;
    global.renderQuestionBankTreePanel=wrap;
  }
  if(typeof global.openAdminManagementView==="function"&&!global.openAdminManagementView._v84UiWrapped){
    const origA=global.openAdminManagementView;
    const wrapA=function(){
      const r=origA.apply(this,arguments);
      setTimeout(mountYccdDirectButtonsV84,120);
      return r;
    };
    wrapA._v84UiWrapped=true;
    global.openAdminManagementView=wrapA;
  }
}

patchLegacyClassifiersV84();
installV84UiHooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    patchLegacyClassifiersV84();
    installV84UiHooks();
    mountYccdDirectButtonsV84();
  });
}else{
  setTimeout(function(){
    patchLegacyClassifiersV84();
    installV84UiHooks();
    mountYccdDirectButtonsV84();
  },120);
}

global.OTAP_V84={
  version:"84.0-yccd-strict-classifier",
  classifyQuestionByYccd:classifyQuestionByYccdV84,
  isQuestionTrulyMisplaced:isQuestionTrulyMisplacedV84,
  purgeBadLearnedRules:purgeBadLearnedRulesV84,
  openAuditModal:openYccdAuditModalV84,
  keepOriginal:keepOriginalV84,
  applySelectedRelocations:applySelectedRelocationsV84,
  resetAllV59Rules:resetAllV59RulesV84
};
})(window);
