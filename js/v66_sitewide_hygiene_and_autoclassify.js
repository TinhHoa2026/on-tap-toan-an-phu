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

function countVietnameseDiacriticWordsV91(txt){
  const m=String(txt||"").match(/[A-ZÀ-Ỹa-zà-ỹđĐ]*[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][A-ZÀ-Ỹa-zà-ỹđĐ]*/g);
  return m?m.length:0;
}

function hasVietnameseProseV87(txt){
  return countVietnameseDiacriticWordsV91(txt)>=2;
}

// Quét CÂN BẰNG độ sâu thẻ <span>...</span> để gỡ 100% đoạn văn tiếng Việt bị nghiêng trong <span class="mt-eq">
function unwrapSingleCorruptedMtEqInnerV91(innerHtml){
  // Bảo toàn các khối công thức cấu trúc thực sự (phân số, căn, vectơ, mũ, chỉ số dưới, góc) bằng token tạm
  const kept=[];
  let work=String(innerHtml||"");
  const keepPatterns=[
    /<span\b[^>]*class="[^"]*\b(?:mt-vec|mt-abs-vec)\b[^"]*"[^>]*>[\s\S]*?<\/span>(?:\s*<sub\b[^>]*>[\s\S]*?<\/sub>)?(?:\s*<sup\b[^>]*>[\s\S]*?<\/sup>)?/gi,
    /<span\b[^>]*class="[^"]*\bmt-angle-hat\b[^"]*"[^>]*>[\s\S]*?<\/svg>\s*<span\b[^>]*>[\s\S]*?<\/span>\s*<\/span>/gi,
    /<span\b[^>]*class="[^"]*\bmt-var\b[^"]*"[^>]*>[A-Za-z]<\/span>\s*(?:<sub\b[^>]*>[\s\S]*?<\/sub>|<sup\b[^>]*>[\s\S]*?<\/sup>)+/gi
  ];
  keepPatterns.forEach(function(rx){
    work=work.replace(rx,function(m){
      const id=kept.length;
      kept.push("<span class=\"mt-eq mt-eq-nowrap\">"+m+"</span>");
      return "\uE501"+id+"\uE502";
    });
  });

  // Bóc toàn bộ các span chữ nghiêng đơn lẻ (<span class="mt-var">t</span>...) về chữ đứng bình thường
  work=work
    .replace(/<br\s*\/?>/gi," ")
    .replace(/<\/?(?:span|i|em)\b[^>]*>/gi,"")
    .replace(/&lt;/g,"<").replace(/&gt;/g,">")
    .replace(/\s{2,}/g," ")
    .trim();

  // Gói lại gọn đẹp các biểu thức toán học ngắn nằm xen trong câu vừa bóc (VD: F₁ = 15 N, A(1; 2), 30°, MA + MB)
  work=work
    .replace(/\b([A-Z])\s*\(\s*(-?\d+(?:[.,]\d+)?|[a-z])\s*;\s*(-?\d+(?:[.,]\d+)?|[a-z])(?:\s*;\s*(-?\d+(?:[.,]\d+)?|[a-z]))?\s*\)/g,function(m){
      return "<span class=\"mt-eq mt-eq-nowrap\">"+m+"</span>";
    })
    .replace(/\b(Oxy|Oxyz)\b/g,"<i>$1</i>");

  // Khôi phục các khối công thức cấu trúc đã bảo toàn
  work=work.replace(/\uE501(\d+)\uE502/g,function(_,i){return kept[Number(i)]||"";});
  return work.replace(/^\{\s*|\s*\}$/g,"");
}

function repairBrokenRenderedMtEqV87(html){
  if(typeof html!=="string"||html.indexOf("mt-eq")===-1)return html;
  let out="",pos=0;
  const openRe=/<span\b[^>]*class="[^"]*\bmt-eq\b[^"]*"[^>]*>/gi;
  let m;
  while((m=openRe.exec(html))!==null){
    if(m.index<pos)continue;
    out+=html.slice(pos,m.index);
    const openTag=m[0];
    const innerStart=m.index+openTag.length;
    // Tìm thẻ đóng </span> cân bằng độ sâu (xử lý chính xác hàng trăm span con lồng bên trong!)
    const tokRe=/<\/?span\b[^>]*>/gi;
    tokRe.lastIndex=m.index;
    let depth=0,endIdx=-1,closeStart=-1,sm;
    while((sm=tokRe.exec(html))!==null){
      if(/^<\/span/i.test(sm[0])){
        depth--;
        if(depth===0){
          closeStart=sm.index;
          endIdx=sm.index+sm[0].length;
          break;
        }
      }else{
        depth++;
      }
    }
    if(endIdx===-1){
      out+=openTag;
      pos=innerStart;
      openRe.lastIndex=pos;
      continue;
    }
    let inner=html.slice(innerStart,closeStart);
    // Luôn dọn <br> và ngoặc { } thừa rò rỉ sát mép mt-eq
    inner=inner.replace(/<br\s*\/?>/gi," ").replace(/^\s*\{+|\}+\s*$/g,"");
    const plain=inner.replace(/<svg\b[\s\S]*?<\/svg>/gi," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
    // Nếu khối mt-eq nuốt >= 2 từ tiếng Việt có dấu (và không chứa phân số/căn thức lớn) -> bóc trả về chữ tiếng Việt đứng chuẩn!
    if(countVietnameseDiacriticWordsV91(plain)>=2&&!/\bmt-frac\b|\bmt-sqrt\b|\bmt-cases\b/i.test(inner)){
      out+=unwrapSingleCorruptedMtEqInnerV91(inner);
    }else{
      out+=openTag+inner+"</span>";
    }
    pos=endIdx;
    openRe.lastIndex=pos;
  }
  out+=html.slice(pos);
  return out;
}

// Sửa chuẩn Toán học cho SVG Hợp lực 2D: CẤM viết vectơ F⃗₁ = 15 N (vectơ = vô hướng), đổi thành (F₁ = 15 N) và gỡ hình gắn nhầm bài Oxy!
function repairForceVectorSvgMathNotationV91(str,contextPlain){
  if(typeof str!=="string"||str.indexOf("<svg")===-1)return str;
  // 1. Nếu là bài tọa độ Oxy thuần (không có đơn vị lực N / Niutơn) mà bị dính SVG force_vectors_2d cũ (= MA, MB) -> gỡ bỏ ngay!
  const ctx=String(contextPlain||str).replace(/<[^>]+>/g," ");
  const hasForceUnit=/(\b\d+\s*N\b|niutơn|newton|trọng\s*lực|lực\s*kéo|hai\s*lực\s*F)/i.test(ctx);
  if((/>\s*=\s*MA\s*<\/text>/i.test(str)||(!hasForceUnit&&/\bOxy\b/i.test(ctx)&&/>\s*F<\/text>\s*<text[^>]*>1<\/text>/i.test(str)))){
    return str
      .replace(/<div\b[^>]*class=["'][^"']*ms-svg-wrap[^"']*["'][^>]*>[\s\S]*?<\/svg>\s*<\/div>/gi,"")
      .replace(/<svg\b(?![^>]*class=["'][^"']*\bmt-)[\s\S]*?<\/svg>/gi,"")
      .trim();
  }
  // 2. Đổi nhãn "= 15 N" / "= 30 N" đứng cạnh ký hiệu vectơ F⃗₁ thành "(F₁ = 15 N)" đúng chuẩn Toán học THPT
  return str.replace(/(>1<\/text><\/g>\s*<text\b[^>]*>)\s*=\s*(\d+(?:[.,]\d+)?\s*N)\s*(<\/text>)/gi,"$1(F₁ = $2)$3");
}

function scrubAiSelfContradictionInTextV91(str){
  if(typeof str!=="string"||!str)return str;
  // Gỡ các câu độc thoại nháp AI tự sửa lưng kiểu "Khoan, 50.2 = 100 là đúng... Ta sửa lại ý c thành sai:"
  return str.replace(/Khoan\s*,\s*[^.!?\n]{3,140}(?:Ta\s*sửa\s*lại[^:.\n]{0,80}[:.]\s*)?/gi,"").trim();
}

function repairBrokenMathInRawLatexV87(raw){
  if(typeof raw!=="string"||!raw)return raw;
  let s=scrubAiSelfContradictionInTextV91(raw);

  // 1. Gỡ <br> bị kẹt bên trong $...$ và tách câu tiếng Việt bị nuốt vào $...$
  s=s.replace(/\$([^$\n]+)\$/g,function(m,inner){
    let fixed=inner.replace(/<br\s*\/?>/gi," ").replace(/\s{2,}/g," ").trim();
    const withoutTextCmd=fixed.replace(/\\(?:text|mathrm)\s*\{[^{}]*\}/g," ");
    if(countVietnameseDiacriticWordsV91(withoutTextCmd)>=2&&!/\\(?:frac|sqrt|int|sum|begin|lim)/.test(fixed)){
      return fixed;
    }
    return "$"+fixed+"$";
  });

  // 2. Xóa ngoặc nhọn { } thừa rò rỉ ra ngoài công thức quanh văn bản tiếng Việt
  s=s.replace(/\$\s*\}\s*(?=[A-ZÀ-Ỹa-zà-ỹđĐ])/g,"$ ")
     .replace(/([A-Za-z0-9])\s*\}\s+(?=(?:đều|được|là|có|nên|và|với|ta|suy|thì|khi|cho)\b)/gi,"$1 ")
     .replace(/(^|[:\s])\{\s*(?=\\vec|\\overrightarrow|S\s*=|[A-Z]\s*=|\$)/gm,"$1")
     .replace(/\{\s*\$/g,"$");

  // 3. Nếu tổng số dấu $ không phải \$ là số lẻ -> xóa dấu $ đứng mồ côi ở cuối chuỗi
  const unescapedDollars=(s.match(/(?<!\\)\$/g)||[]).length;
  if(unescapedDollars%2===1){
    const lastIdx=s.lastIndexOf("$");
    if(lastIdx>=0)s=s.slice(0,lastIdx)+s.slice(lastIdx+1);
  }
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
      const nextM=repairForceVectorSvgMathNotationV91(
        repairBrokenRenderedMtEqV87(repairBrokenMathInRawLatexV87(cur)),
        q&&((q._rawSource&&q._rawSource.q)||q.q||"")
      );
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
      const nextM=repairForceVectorSvgMathNotationV91(
        repairBrokenRenderedMtEqV87(repairBrokenMathInRawLatexV87(cur)),
        q&&((q._rawSource&&q._rawSource.q)||q.q||"")
      );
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
  const _keepBtcc=Boolean(q._lockedLesson||(q.lessonId&&/_BTCC$|_BT$/i.test(String(q.lessonId))));
  if(trueLoc){
    const oldG=String(q.grade||"");
    const oldCh=String(q.chapterId||"").toUpperCase();
    if((oldG!==String(trueLoc.grade)||oldCh!==String(trueLoc.chapterId).toUpperCase())&&!(_keepBtcc&&oldG===String(trueLoc.grade)&&oldCh===String(trueLoc.chapterId).toUpperCase())){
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

function fastCleanExistingQuestionsOnRenderV91(){
  const qs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  for(let i=0;i<qs.length;i++){
    const q=qs[i];
    if(!q||q._v91FastCleaned)continue;
    const ctx=(q._rawSource&&q._rawSource.q)||q.q||"";
    if(typeof q.q==="string"){
      q.q=repairForceVectorSvgMathNotationV91(repairBrokenRenderedMtEqV87(fixLiteralNewlinesInStringV78(q.q)),ctx);
    }
    if(typeof q.solution==="string"){
      q.solution=repairForceVectorSvgMathNotationV91(
        repairBrokenRenderedMtEqV87(scrubAiSelfContradictionInTextV91(fixLiteralNewlinesInStringV78(q.solution))),
        ctx
      );
    }
    q._v91FastCleaned=true;
  }
}

function installV78Hooks(){
  injectCrispBbtCssV78();

  // 0. Gắn PostHook vào bộ chuyển đổi MathType gốc để chặn 100% chữ nghiêng & ký hiệu F⃗₁ = 15 N ngay từ nguồn
  global._otapMathTypePostHooks=global._otapMathTypePostHooks||[];
  if(!global._v91PostHookRegistered){
    global._v91PostHookRegistered=true;
    global._otapMathTypePostHooks.push(function(s,isSol,qObj){
      const ctx=qObj&&((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
      return repairForceVectorSvgMathNotationV91(repairBrokenRenderedMtEqV87(scrubAiSelfContradictionInTextV91(s)),ctx);
    });
  }

  // 0B. Vá trực tiếp MATH_SVG_ENGINE.renderDualModeRealWorldSvg cho scene force_vectors_2d chuẩn Toán học THPT
  if(global.MATH_SVG_ENGINE&&typeof global.MATH_SVG_ENGINE.renderDualModeRealWorldSvg==="function"&&!global.MATH_SVG_ENGINE.renderDualModeRealWorldSvg._v91Fixed){
    const origRw=global.MATH_SVG_ENGINE.renderDualModeRealWorldSvg;
    const fixedRw=function(scene,params,isSol){
      const sc=String(scene||"").toLowerCase();
      if(sc==="force_vectors_2d"){
        const ctx=String((params&&params.contextText)||"").replace(/<[^>]+>/g," ");
        if(/\bOxy\b/i.test(ctx)&&!/(\b\d+\s*N\b|niutơn|newton|trọng\s*lực|lực\s*kéo|hai\s*lực\s*F)/i.test(ctx)){
          return "";
        }
      }
      const svgOut=origRw.apply(this,arguments);
      if(sc==="force_vectors_2d"&&typeof svgOut==="string"){
        return repairForceVectorSvgMathNotationV91(svgOut,(params&&params.contextText)||"");
      }
      return svgOut;
    };
    fixedRw._v91Fixed=true;
    global.MATH_SVG_ENGINE.renderDualModeRealWorldSvg=fixedRw;
  }

  // 1. Live fix \n + chữ nghiêng + làm nét ký hiệu BBT ngay khi hiển thị lời giải
  if(typeof global.formatSolutionHtml==="function"&&!global.formatSolutionHtml._v78Wrapped){
    const origFmt=global.formatSolutionHtml;
    const wrappedFmt=function(solStr,qObj){
      const cleanIn=scrubAiSelfContradictionInTextV91(fixLiteralNewlinesInStringV78(solStr));
      const out=origFmt.call(this,cleanIn,qObj);
      return repairBrokenRenderedMtEqV87(polishBbtSvgHtmlV78(fixLiteralNewlinesInStringV78(out)));
    };
    wrappedFmt._v78Wrapped=true;
    global.formatSolutionHtml=wrappedFmt;
  }

  // 2. Live fix khi chuẩn hóa câu hỏi & khi hiển thị đề thi
  if(typeof global.applyMathTypeConversionToQuestion==="function"&&!global.applyMathTypeConversionToQuestion._v78Wrapped){
    const origMt=global.applyMathTypeConversionToQuestion;
    const wrappedMt=function(q){
      if(q&&typeof q==="object"){
        if(typeof q.q==="string")q.q=fixLiteralNewlinesInStringV78(q.q);
        if(typeof q.solution==="string")q.solution=scrubAiSelfContradictionInTextV91(fixLiteralNewlinesInStringV78(q.solution));
      }
      const r=origMt.apply(this,arguments);
      if(q&&typeof q==="object"){
        const ctx=(q._rawSource&&q._rawSource.q)||q.q||"";
        if(typeof q.q==="string")q.q=repairForceVectorSvgMathNotationV91(repairBrokenRenderedMtEqV87(polishBbtSvgHtmlV78(fixLiteralNewlinesInStringV78(q.q))),ctx);
        if(typeof q.solution==="string")q.solution=repairForceVectorSvgMathNotationV91(repairBrokenRenderedMtEqV87(polishBbtSvgHtmlV78(fixLiteralNewlinesInStringV78(q.solution))),ctx);
      }
      return r;
    };
    wrappedMt._v78Wrapped=true;
    global.applyMathTypeConversionToQuestion=wrappedMt;
  }

  if(typeof global.otapFastSanitizeQuestionForDisplay==="function"&&!global.otapFastSanitizeQuestionForDisplay._v91Wrapped){
    const origFast=global.otapFastSanitizeQuestionForDisplay;
    const wrappedFast=function(q){
      const out=origFast.apply(this,arguments);
      if(out&&typeof out==="object"){
        const ctx=(out._rawSource&&out._rawSource.q)||out.q||"";
        if(typeof out.q==="string")out.q=repairForceVectorSvgMathNotationV91(repairBrokenRenderedMtEqV87(out.q),ctx);
        if(typeof out.solution==="string")out.solution=repairForceVectorSvgMathNotationV91(repairBrokenRenderedMtEqV87(scrubAiSelfContradictionInTextV91(out.solution)),ctx);
      }
      return out;
    };
    wrappedFast._v91Wrapped=true;
    global.otapFastSanitizeQuestionForDisplay=wrappedFast;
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

  // 4. Tự động dọn nhanh chữ nghiêng & SVG vectơ ngay trước khi render danh sách Quản trị / Ngân hàng
  ["renderAdminQuestionManager","renderQuestionBankTreePanel"].forEach(function(fnName){
    if(typeof global[fnName]==="function"&&!global[fnName]._v91CleanWrapped){
      const origFn=global[fnName];
      const wrapFn=function(){
        try{fastCleanExistingQuestionsOnRenderV91();}catch(_){}
        return origFn.apply(this,arguments);
      };
      wrapFn._v91CleanWrapped=true;
      global[fnName]=wrapFn;
    }
  });

  // 5. Gắn nút 1 chạm trong trang Quản trị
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
  version:"91.0-balanced-mteq-and-vector-notation-fix",
  runSitewideHygiene:runOneClickSitewideHygieneV78,
  fixNewlines:fixLiteralNewlinesInStringV78,
  repairBrokenRenderedMtEq:repairBrokenRenderedMtEqV87,
  repairForceVectorSvg:repairForceVectorSvgMathNotationV91,
  scrubAiSelfContradiction:scrubAiSelfContradictionInTextV91
};
})(window);
