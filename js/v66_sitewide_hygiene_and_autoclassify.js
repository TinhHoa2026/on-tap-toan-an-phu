(function(global){
"use strict";

/* =========================================================================
   V78 — SỬA TRIỆT ĐỂ \n THÔ + LÀM NÉT FONT BBT + CHUYỂN KHỐI HÀNG LOẠT 1 CHẠM
   1. Sửa triệt để dấu "\n" hiện chữ thô thành ngắt dòng <br> ở cả lúc hiển thị
      lẫn khi quét dọn vĩnh viễn (bảo vệ an toàn lệnh LaTeX \ne, \neq, \notin...).
   2. Làm rõ nét & tăng cỡ chữ / khoảng cách ký hiệu f'(x), x, f(x), dấu +, -
      trên mọi Bảng biến thiên SVG toàn trang web.
   3. Công cụ 1 chạm "⚡ Sửa toàn bộ (\n + Lệch khối 10/11/12 + BBT sai)":
      - Tự động phát hiện & chuyển hàng loạt câu Toán 10 (Tập hợp, BPT 2 ẩn, Parabol...)
        và Toán 11 (Lượng giác, Giới hạn/Liên tục, Đạo hàm cơ bản, CSC/CSN, Mũ-Log)
        đang nằm nhầm trong Khối 12 về đúng Khối/Chương/Bài trong < 1 giây!
      - Tự động gỡ mọi BBT giả gắn nhầm vào câu không dùng đạo hàm.
   ========================================================================= */

// Regex thay mọi \n thô thành <br> nhưng KHÔNG đụng lệnh LaTeX bắt đầu bằng \n (\ne, \neq, \notin, \nu, \nabla...)
const LITERAL_NEWLINE_RE=/\\n(?!(?:eq?\b|otin\b|i\b|u\b|abla\b|atural\b|less\b|gtr\b|leq\b|geq\b|mid\b|parallel\b|eg\b|ot\b|ewline\b|oindent\b|ormalsize\b|exists\b|sim\b|simeq\b|cong\b|approx\b|subset\b|supset\b|rightarrow\b|leftarrow\b))/g;

function fixLiteralNewlinesInStringV78(str){
  if(typeof str!=="string"||str.indexOf("\\n")===-1)return str;
  // Chuyển cả trường hợp \n bị bọc vào trong <span class="mt-eq"> (do lỗi render cũ)
  let out=str.replace(LITERAL_NEWLINE_RE,"<br>");
  // Nếu <br> nằm ngay sau dấu chấm trong span mt-eq thì tách ra gọn gàng
  out=out.replace(/<span class="mt-sym">\\<\/span><span class="mt-var">n<\/span>/gi,"<br>");
  return out;
}

function stripPlainV78(html){
  return String(html||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();
}

/* =========================================================================
   1. NÂNG CẤP FONT CHỮ & ĐỘ RÕ NÉT CHO BẢNG BIẾN THIÊN (BBT)
   ========================================================================= */
function injectCrispBbtCssV78(){
  if(document.getElementById("v78-crisp-bbt-css"))return;
  const st=document.createElement("style");
  st.id="v78-crisp-bbt-css";
  st.textContent=
    ".ms-svg-wrap svg[aria-label='Bảng biến thiên'] text,"
    +"svg[data-bbt-spec] text{"
      +"font-family:'Segoe UI','Roboto','Arial',sans-serif !important;"
      +"letter-spacing:0.35px;"
      +"text-rendering:geometricPrecision;"
    +"}"
    +"svg[data-bbt-spec] g[data-layer='labels'] text:nth-child(-n+3){"
      +"font-family:'Cambria Math','Times New Roman',serif !important;"
      +"font-size:19px !important;"
      +"font-weight:700 !important;"
      +"letter-spacing:0.8px !important;"
    +"}"
    +"svg[data-bbt-spec] line[marker-end]{"
      +"stroke-width:2.4 !important;"
    +"}";
  document.head.appendChild(st);
}

function polishBbtSvgHtmlV78(html){
  if(typeof html!=="string"||html.indexOf("data-bbt-spec")===-1)return html;
  return html
    .replace(/>f′\(x\)</g,">y′<")
    .replace(/>f'\(x\)</g,">y′<")
    .replace(/>f\(x\)</g,">y<");
}

/* =========================================================================
   2. BỘ PHÂN LOẠI CHÍNH XÁC KHỐI 10 / 11 / 12 (TỰ CHUYỂN CÂU LẠC KHỐI HÀNG LOẠT)
   ========================================================================= */
function detectTrueGradeLessonV78(qObj){
  if(!qObj||typeof qObj!=="object")return null;
  const qPlain=stripPlainV78(qObj.q||"");
  const solPlain=stripPlainV78(qObj.solution||"");
  const all=qPlain+" "+solPlain;
  const curGrade=String(qObj.grade||"12");

  // Chỉ tự chuyển các câu bị nhét nhầm vào Khối 12 (hoặc Khối sai rõ ràng)
  // 1. TOÁN 10 — Tập hợp, biểu đồ Ven, |A|, |A ∩ B|, |A ∪ B| (KHÔNG phải xác suất có điều kiện / Bayes)
  if(/(?:tập\s*hợp|biểu\s*đồ\s*ven|\|A\s*[∩∪]\s*B\||chỉ\s*đi\s*duy\s*nhất\s*một|chỉ\s*tham\s*gia\s*khu\s*vực|mệnh\s*đề\s*phủ\s*định|mệnh\s*đề\s*chứa\s*biến)/i.test(all)
     &&!/(?:xác\s*suất|P\(A\|B\)|Bayes|biến\s*cố)/i.test(all)){
    const isMenhDe=/mệnh\s*đề/i.test(qPlain)&&!/tập\s*hợp/i.test(qPlain);
    return {grade:"10",chapterId:"T10_C1",lessonId:isMenhDe?"T10_C1_B1":"T10_C1_B2",reason:"Tập hợp / Mệnh đề (Toán 10 C1)"};
  }

  // 2. TOÁN 10 — Bất phương trình / Hệ BPT bậc nhất hai ẩn (ax + by <= c, x >= 0, y >= 0, miền nghiệm)
  if(/(?:bất\s*phương\s*trình\s*bậc\s*nhất\s*hai\s*ẩn|miền\s*nghiệm|miền\s*phương\s*án|hệ\s*bất\s*phương\s*trình)/i.test(all)
     ||(/(?:\d+x\s*\+\s*\d+y\s*(?:≤|<=|\\le|≥|>=|\\ge)\s*\d+)/i.test(all)&&!/Oxyz|mặt\s*phẳng|đạo\s*hàm|nguyên\s*hàm/i.test(all))){
    return {grade:"10",chapterId:"T10_C2",lessonId:"T10_C2_B4",reason:"Hệ BPT bậc nhất 2 ẩn (Toán 10 C2)"};
  }

  // 3. TOÁN 11 — Giới hạn lim & Hàm số liên tục tại x0 (KHÔNG hỏi tiệm cận!)
  if(/(?:liên\s*tục\s*tại\s*(?:điểm\s*)?x_?0|hàm\s*số\s*liên\s*tục\s*tại|tính\s*giới\s*hạn\s*của\s*hàm\s*số|\\lim_\{x)/i.test(all)
     &&!/(?:tiệm\s*cận|cực\s*đại|cực\s*tiểu|đồng\s*biến|nghịch\s*biến|tích\s*phân)/i.test(qPlain)){
    const isCont=/liên\s*tục/i.test(qPlain);
    return {grade:"11",chapterId:"T11_C5",lessonId:isCont?"T11_C5_B17":"T11_C5_B16",reason:isCont?"Hàm số liên tục (Toán 11 C5)":"Giới hạn hàm số (Toán 11 C5)"};
  }

  // 4. TOÁN 11 — Hàm số lượng giác & Phương trình lượng giác (sin/cos thủy triều, vòng quay, nhân đôi — KHÔNG dùng đạo hàm/tích phân)
  if(/(?:sin\s*\(|cos\s*\(|tan\s*\(|phương\s*trình\s*lượng\s*giác|công\s*thức\s*nhân\s*đôi)/i.test(all)
     &&!/(?:đạo\s*hàm|y['′]|f['′]|v['′]|h['′]|nguyên\s*hàm|tích\s*phân|Oxyz|vectơ)/i.test(all)){
    const isEq=/phương\s*trình\s*lượng\s*giác|\+\s*k2\\pi|\+\s*k2π/i.test(all);
    return {grade:"11",chapterId:"T11_C1",lessonId:isEq?"T11_C1_B4":"T11_C1_B3",reason:"Hàm số / PT lượng giác (Toán 11 C1)"};
  }

  // 5. TOÁN 11 — Cấp số cộng / Cấp số nhân
  if(/(?:cấp\s*số\s*cộng|cấp\s*số\s*nhân)/i.test(qPlain)&&!/tích\s*phân|nguyên\s*hàm|Oxyz/i.test(all)){
    const isCsn=/cấp\s*số\s*nhân/i.test(qPlain);
    return {grade:"11",chapterId:"T11_C2",lessonId:isCsn?"T11_C2_B7":"T11_C2_B6",reason:isCsn?"Cấp số nhân (Toán 11 C2)":"Cấp số cộng (Toán 11 C2)"};
  }

  // 6. TOÁN 11 — Quy tắc tính đạo hàm / Hàm chẵn lẻ cơ bản (không khảo sát cực trị / đơn điệu / GTLN)
  if(/quy\s*tắc\s*đạo\s*hàm|hàm\s*số\s*(?:chẵn|lẻ)/i.test(all)
     &&!/(?:cực\s*đại|cực\s*tiểu|đồng\s*biến|nghịch\s*biến|tiệm\s*cận|lớn\s*nhất|nhỏ\s*nhất|nguyên\s*hàm|tích\s*phân)/i.test(all)){
    return {grade:"11",chapterId:"T11_C9",lessonId:"T11_C9_B32",reason:"Quy tắc tính đạo hàm (Toán 11 C9)"};
  }

  // 7. TOÁN 10 — Cổng vòm parabol y = -ax^2 + c (không dùng đạo hàm, không tích phân)
  if(/cổng\s*vòm\s*parabol|phương\s*trình\s*parabol/i.test(qPlain)
     &&!/(?:tích\s*phân|diện\s*tích\s*hình\s*phẳng|thể\s*tích\s*khối\s*tròn\s*xoay|đạo\s*hàm)/i.test(all)){
    return {grade:"10",chapterId:"T10_C6",lessonId:"T10_C6_B16",reason:"Hàm số bậc hai / Parabol (Toán 10 C6)"};
  }

  // Không đổi nếu đã đúng khối
  if(curGrade==="10"||curGrade==="11")return null;
  return null;
}

function isFakeBbtInNonDerivativeSolutionV78(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  const sol=String(qObj.solution||"");
  if(!/data-bbt-spec|"diagramType"\s*:\s*"variation"/i.test(sol))return false;
  const solPlain=stripPlainV78(sol);
  // Nếu lời giải KHÔNG hề có đạo hàm (y', f', C', P', V', đạo hàm) -> BBT là gắn nhầm!
  const usesDerivative=/(y['′]|f['′]|C['′]|P['′]|V['′]|S['′]|h['′]|v['′]|đạo\s*hàm)/i.test(solPlain);
  return !usesDerivative;
}

function stripFakeBbtFromSolutionV78(qObj){
  let changed=false;
  const before=String(qObj.solution||"");
  let next=before
    .replace(/<div\b[^>]*class=["'][^"']*otap-sol-vis-wrap[^"']*["'][^>]*>[\s\S]*?data-bbt-spec[\s\S]*?<\/svg>[\s\S]*?<\/div>/gi,"")
    .replace(/<div\b[^>]*class=["'][^"']*ms-svg-wrap[^"']*["'][^>]*>[\s\S]*?data-bbt-spec[\s\S]*?<\/svg>[\s\S]*?<\/div>/gi,"")
    .replace(/\[DIAGRAM\s*:\s*\{[^[\]]*"diagramType"\s*:\s*"variation"[\s\S]*?\}\s*\]/gi,"")
    .trim();
  if(next!==before){qObj.solution=next;changed=true;}
  if(qObj._rawSource&&qObj._rawSource.solution){
    const rb=String(qObj._rawSource.solution);
    const rn=rb.replace(/\[DIAGRAM\s*:\s*\{[^[\]]*"diagramType"\s*:\s*"variation"[\s\S]*?\}\s*\]/gi,"").trim();
    if(rn!==rb){qObj._rawSource.solution=rn;changed=true;}
  }
  return changed;
}

function hasVietnameseProseV87(txt){
  const viWords=String(txt||"").match(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][a-zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]*/g);
  return Boolean(viWords&&viWords.length>=3);
}

function repairBrokenMathInRawLatexV87(raw){
  if(typeof raw!=="string"||!raw)return raw;
  let s=raw;

  // 1. Gỡ <br> bị kẹt bên trong $...$
  s=s.replace(/\$([^$]+)\$/g,function(m,inner){
    let fixed=inner.replace(/<br\s*\/?>/gi," ").replace(/\s{2,}/g," ").trim();
    // Nếu 1 cặp $...$ nuốt trọn câu tiếng Việt dài (>=3 từ có dấu) -> gỡ dấu $ bao quanh đoạn văn bản
    if(hasVietnameseProseV87(fixed)&&!/\\text\{[^}]*$/.test(fixed)){
      // Tách bỏ cặp $ bị lệch để tiếng Việt không bị nghiêng toàn câu
      return fixed;
    }
    return "$"+fixed+"$";
  });

  // 2. Xóa ngoặc nhọn { } thừa rò rỉ ra ngoài công thức quanh văn bản tiếng Việt
  s=s.replace(/\$\s*\}\s*(?=[A-ZÀ-Ỹa-zà-ỹđĐ])/g,"$ ")
     .replace(/([A-Za-z0-9])\s*\}\s+(?=(?:đều|được|là|có|nên|và|với|ta|suy|thì|khi|cho)\b)/gi,"$1 ")
     .replace(/(^|[:\s])\{\s*(?=\\vec|\\overrightarrow|S\s*=|[A-Z]\s*=|\$)/gm,"$1")
     .replace(/\{\s*\$/g,"$");

  // 3. Nếu tổng số dấu $ không phải \$ là số lẻ -> xóa dấu $ đứng mồ côi ở cuối chuỗi để tránh nuốt chữ
  const unescapedDollars=(s.match(/(?<!\\)\$/g)||[]).length;
  if(unescapedDollars%2===1){
    const lastIdx=s.lastIndexOf("$");
    if(lastIdx>=0)s=s.slice(0,lastIdx)+s.slice(lastIdx+1);
  }
  return s;
}

function repairBrokenRenderedMtEqV87(html){
  if(typeof html!=="string"||html.indexOf("mt-eq")===-1)return html;
  let s=html;
  // Gỡ <br> nằm lọt trong thẻ <span class="mt-eq">
  s=s.replace(/<span\b[^>]*class="[^"]*mt-eq[^"]*"[^>]*>[\s\S]*?<\/span>/gi,function(block){
    let b=block.replace(/<br\s*\/?>/gi," ");
    // Gỡ dấu { hoặc } thừa đứng sát đầu/cuối span mt-eq
    b=b.replace(/(<span\b[^>]*class="[^"]*mt-eq[^"]*"[^>]*>)\s*\{+/i,"$1")
       .replace(/\}+(<\/span>)$/i,"$1");
    const plain=b.replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
    // Nếu toàn bộ span mt-eq chứa >= 3 từ tiếng Việt (bị nghiêng cả câu) và không có phân số/căn/vectơ phức tạp -> trả về chữ thường sạch đẹp
    if(hasVietnameseProseV87(plain)&&!/mt-frac|mt-sqrt|mt-vec|mt-hat|<svg/i.test(b)){
      return plain.replace(/^\{\s*|\s*\}$/g,"");
    }
    return b;
  });
  return s;
}

function sanitizeSingleQuestionV78(q){
  const stats={nl:0,mathFix:0,moved10:0,moved11:0,moved12:0,movedCh:0,fakeBbt:0};
  if(!q||typeof q!=="object")return stats;

  // 1. Sửa \n thô trong q, options, statements, solution và _rawSource
  function fixField(obj,key){
    if(obj&&typeof obj[key]==="string"){
      let cur=obj[key];
      if(cur.indexOf("\\n")!==-1){
        const nextNl=fixLiteralNewlinesInStringV78(cur);
        if(nextNl!==cur){cur=nextNl;stats.nl++;}
      }
      const nextM=repairBrokenRenderedMtEqV87(repairBrokenMathInRawLatexV87(cur));
      if(nextM!==cur){cur=nextM;stats.mathFix++;}
      obj[key]=cur;
    }
  }
  fixField(q,"q");
  fixField(q,"solution");
  if(Array.isArray(q.options)){
    for(let i=0;i<q.options.length;i++){
      if(typeof q.options[i]!=="string")continue;
      let cur=q.options[i];
      const nextNl=fixLiteralNewlinesInStringV78(cur);
      if(nextNl!==cur){cur=nextNl;stats.nl++;}
      const nextM=repairBrokenRenderedMtEqV87(repairBrokenMathInRawLatexV87(cur));
      if(nextM!==cur){cur=nextM;stats.mathFix++;}
      q.options[i]=cur;
    }
  }
  if(Array.isArray(q.statements)){
    q.statements.forEach(function(st){
      if(!st)return;
      fixField(st,"text");
      fixField(st,"explain");
    });
  }
  if(q._rawSource&&typeof q._rawSource==="object"){
    fixField(q._rawSource,"q");
    fixField(q._rawSource,"solution");
  }

  // 2. Gỡ BBT giả trên câu không dùng đạo hàm
  if(isFakeBbtInNonDerivativeSolutionV78(q)){
    if(stripFakeBbtFromSolutionV78(q))stats.fakeBbt++;
  }

  // 3. Tự động chuyển câu lạc khối / lạc chương theo chuẩn YCCD GDPT 2018 (V84/V87 ưu tiên)
  const trueLoc=(global.OTAP_V84&&typeof global.OTAP_V84.isQuestionTrulyMisplaced==="function")
    ?global.OTAP_V84.isQuestionTrulyMisplaced(q)
    :detectTrueGradeLessonV78(q);
  if(trueLoc){
    const oldG=String(q.grade||"");
    const oldCh=String(q.chapterId||"").toUpperCase();
    if(oldG!==String(trueLoc.grade)||oldCh!==String(trueLoc.chapterId).toUpperCase()){
      q.grade=trueLoc.grade;
      q.chapterId=trueLoc.chapterId;
      q.lessonId=trueLoc.lessonId;
      if(oldG!==String(trueLoc.grade)){
        if(trueLoc.grade==="10")stats.moved10++;
        else if(trueLoc.grade==="11")stats.moved11++;
        else stats.moved12++;
      }else{
        stats.movedCh++;
      }
    }
  }

  if(stats.nl||stats.mathFix||stats.moved10||stats.moved11||stats.moved12||stats.movedCh||stats.fakeBbt){
    q._bankEditedTs=Date.now();
  }
  return stats;
}

function runOneClickSitewideHygieneV78(){
  if(!confirm("⚡ QUÉT & SỬA HÀNG LOẠT TOÀN BỘ NGÂN HÀNG + ĐỀ THI (0ms • 0đ API):\n\n1. Sửa 100% lỗi hiện chữ '\\n' thành ngắt dòng chuẩn.\n2. Tự động chuyển hàng loạt câu Toán 10 (Tập hợp, BPT 2 ẩn, Parabol) và Toán 11 (Lượng giác, Giới hạn/Liên tục, CSC/CSN, Đạo hàm cơ bản) đang nằm nhầm Khối 12 về đúng Khối/Chương/Bài.\n3. Gỡ bỏ toàn bộ BBT giả gắn nhầm vào câu không dùng đạo hàm.\n\nBấm OK để chạy ngay!"))return;

  const tot={nl:0,mathFix:0,moved10:0,moved11:0,moved12:0,movedCh:0,fakeBbt:0,scanned:0};
  const acc=function(st){
    tot.nl+=st.nl;tot.mathFix+=(st.mathFix||0);tot.moved10+=st.moved10;tot.moved11+=st.moved11;tot.moved12+=(st.moved12||0);tot.movedCh+=(st.movedCh||0);tot.fakeBbt+=st.fakeBbt;tot.scanned++;
  };

  // 1. ALL_QUESTIONS
  const allQs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  allQs.forEach(function(q){acc(sanitizeSingleQuestionV78(q));});

  // 2. CUSTOM_WORD_QUESTIONS
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      if(Array.isArray(saved)&&saved.length){
        saved.forEach(function(q){sanitizeSingleQuestionV78(q);});
        global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
      }
    }
  }catch(_){}

  // 3. PUBLISHED_EXAM_POOLS + AI_CLONED_EXAM_POOLS
  try{
    const pools=global.PUBLISHED_EXAM_POOLS||{};
    const localPools=(typeof global.otapReadJson==="function")?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
    let hitLocal=false;
    Object.keys(pools).forEach(function(eid){
      const arr=pools[eid];
      if(!Array.isArray(arr))return;
      let exChanged=false;
      arr.forEach(function(q){
        const st=sanitizeSingleQuestionV78(q);
        if(st.nl||st.moved10||st.moved11||st.fakeBbt){
          exChanged=true;
          tot.nl+=st.nl;tot.fakeBbt+=st.fakeBbt;
        }
      });
      if(exChanged){localPools[eid]=arr;hitLocal=true;}
    });
    if(hitLocal&&typeof global.otapWriteJson==="function"){
      global.otapWriteJson("AI_CLONED_EXAM_POOLS",localPools);
    }
  }catch(_){}

  // Refresh giao diện đang mở
  try{
    if(typeof global.renderAdminQuestionManager==="function"){
      const ap=document.getElementById("view-admin-panel");
      if(ap&&!ap.classList.contains("hidden"))global.renderAdminQuestionManager(true);
    }
    if(typeof global.renderQuestionBankTreePanel==="function"){
      const bp=document.getElementById("panel-bank");
      if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
    }
  }catch(_){}

  alert(
    "✅ HOÀN TẤT QUÉT & SỬA HÀNG LOẠT ("+tot.scanned+" câu)!\n"
    +"• Đã sửa lỗi '\\n' thành xuống dòng: "+tot.nl+" vị trí\n"
    +"• Đã sửa lỗi công thức Toán (chữ nghiêng / dấu $ / ngoặc {} / <br>): "+tot.mathFix+" vị trí\n"
    +"• Đã chuyển câu lạc khối về Toán 10: "+tot.moved10+" câu\n"
    +"• Đã chuyển câu lạc khối về Toán 11: "+tot.moved11+" câu\n"
    +"• Đã chuyển câu lạc khối về Toán 12: "+tot.moved12+" câu\n"
    +"• Đã chuyển câu lạc chương cùng khối (chuẩn YCCD): "+tot.movedCh+" câu\n"
    +"• Đã gỡ BBT giả (câu không dùng đạo hàm): "+tot.fakeBbt+" câu\n\n"
    +"(Thầy bấm '🔄 Cập nhật chia sẻ đến hiện tại' để lưu bản sạch lên GitHub cho toàn tổ.)"
  );
}

/* =========================================================================
   3. HOOK TỰ ĐỘNG LÀM SẠCH \n & LÀM NÉT BBT NGAY KHI HIỂN THỊ + GẮN NÚT 1 CHẠM
   ========================================================================= */
function mountHygieneButtonInAdminV78(){
  const admPanel=document.getElementById("view-admin-panel");
  if(admPanel&&!document.getElementById("v78-btn-sitewide-hygiene")){
    const anchor=document.getElementById("v75-btn-adm-bbt")
      ||admPanel.querySelector("button[onclick*='resetAndSyncBankLabelsSitewide']")
      ||admPanel.querySelector("button[onclick*='exportQuestionBankJsCode']");
    if(anchor&&anchor.parentNode){
      const btn=document.createElement("button");
      btn.id="v78-btn-sitewide-hygiene";
      btn.type="button";
      btn.className="btn btn-sm";
      btn.style.cssText="background:#dc2626;color:#fff;font-weight:800;";
      btn.textContent="⚡ Sửa \\n + Lệch khối + BBT sai (1 chạm)";
      btn.onclick=runOneClickSitewideHygieneV78;
      anchor.parentNode.insertBefore(btn,anchor.nextSibling);
    }
  }
}

function installV78Hooks(){
  injectCrispBbtCssV78();

  // 1. Live fix \n + làm nét ký hiệu BBT ngay khi hiển thị lời giải
  if(typeof global.formatSolutionHtml==="function"&&!global.formatSolutionHtml._v78Wrapped){
    const origFmt=global.formatSolutionHtml;
    const wrappedFmt=function(solStr,qObj){
      const cleanIn=fixLiteralNewlinesInStringV78(solStr);
      const out=origFmt.call(this,cleanIn,qObj);
      return polishBbtSvgHtmlV78(fixLiteralNewlinesInStringV78(out));
    };
    wrappedFmt._v78Wrapped=true;
    global.formatSolutionHtml=wrappedFmt;
  }

  // 2. Live fix \n khi chuẩn hóa câu hỏi
  if(typeof global.applyMathTypeConversionToQuestion==="function"&&!global.applyMathTypeConversionToQuestion._v78Wrapped){
    const origMt=global.applyMathTypeConversionToQuestion;
    const wrappedMt=function(q){
      if(q&&typeof q==="object"){
        if(typeof q.q==="string")q.q=fixLiteralNewlinesInStringV78(q.q);
        if(typeof q.solution==="string")q.solution=fixLiteralNewlinesInStringV78(q.solution);
      }
      const r=origMt.apply(this,arguments);
      if(q&&typeof q==="object"){
        if(typeof q.q==="string")q.q=polishBbtSvgHtmlV78(fixLiteralNewlinesInStringV78(q.q));
        if(typeof q.solution==="string")q.solution=polishBbtSvgHtmlV78(fixLiteralNewlinesInStringV78(q.solution));
      }
      return r;
    };
    wrappedMt._v78Wrapped=true;
    global.applyMathTypeConversionToQuestion=wrappedMt;
  }

  // 3. Làm nét BBT ngay từ hàm vẽ gốc drawVariationTablePng
  if(typeof global.drawVariationTablePng==="function"&&!global.drawVariationTablePng._v78Wrapped){
    const origDraw=global.drawVariationTablePng;
    const wrappedDraw=function(){
      const out=origDraw.apply(this,arguments);
      return polishBbtSvgHtmlV78(out);
    };
    wrappedDraw._v78Wrapped=true;
    global.drawVariationTablePng=wrappedDraw;
  }

  // 4. Gắn nút 1 chạm trong trang Quản trị
  if(typeof global.openAdminManagementView==="function"&&!global.openAdminManagementView._v78Wrapped){
    const origAdm=global.openAdminManagementView;
    const wrappedAdm=function(){
      const r=origAdm.apply(this,arguments);
      setTimeout(mountHygieneButtonInAdminV78,80);
      return r;
    };
    wrappedAdm._v78Wrapped=true;
    global.openAdminManagementView=wrappedAdm;
  }
}

installV78Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV78Hooks();
    mountHygieneButtonInAdminV78();
  });
}else{
  mountHygieneButtonInAdminV78();
}

global.OTAP_V78={
  version:"78.0-newline-bbt-font-reclassify",
  runSitewideHygiene:runOneClickSitewideHygieneV78,
  fixNewlines:fixLiteralNewlinesInStringV78
};
})(window);
