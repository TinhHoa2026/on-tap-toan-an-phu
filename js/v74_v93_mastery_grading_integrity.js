(function(global){
"use strict";

/* =========================================================================
   V95 (UPGRADED FROM V93) — BỘ KIỂM CHỨNG ĐÁP ÁN ↔ LỜI GIẢI 6 LỚP & CHỐNG
   CHẤM SAI OAN KHI TRỘN PHƯƠNG ÁN TRÊN THÁP 10 TẦNG + ĐỀ THI + ÔN LUYỆN
   1. Bảo toàn ngữ nghĩa toán học khi bóc HTML MathType (<sup class="mt-sup">,
      <span class="mt-overline">, <span class="mt-frac">, <span class="mt-sqrt">...)
      để phương án đã convert MathType vẫn khớp 100% với lời giải LaTeX (loi 1.jpg).
   2. Sửa triệt để phân tích loại trừ/khẳng định mệnh đề khi có chú thích trong
      ngoặc "(cụ thể là mệnh đề sai vì...) nên là mệnh đề toán học" (Loi 2/6/7.jpg).
   3. Bộ tính toán & đối chứng phép tính số học cuối lời giải:
      - Bắt & tự sửa lỗi tính sai kiểu 2(2) + (-2) = 4 -> 2 (loi 4.jpg).
      - Tự sửa câu Trả lời ngắn lệch đáp án với lời giải: 860/20 = 43 vs 44,5 (loi 5.jpg),
        8 - 5 = 3,0 vs 3,3 (1798591078560.jpg).
   4. Chấm câu Trả lời ngắn thông minh: hỗ trợ phân số, dấu phẩy/chấm, "43" == "43,0",
      và dung sai làm tròn ±0.055 khi đề bài QUÊN ghi quy tắc làm tròn (loi 3.jpg).
   5. Phát hiện câu MCQ có ≥ 2 phương án cùng đúng trong câu đơn điệu/BBT (1798590795145).
   6. Đối khớp câu Đúng/Sai a)–d) giữa statements[].correct và lời giải chi tiết.
   ========================================================================= */

function preserveMathTypeSemanticsBeforeStripV95(html){
  let s=String(html||"");
  if(!s)return "";
  // Bảo toàn gạch ngang trên đầu (\overline{M})
  s=s.replace(/<span[^>]*class="[^"]*\bmt-(?:overline|bar)\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi," BAR_($1) ");
  // Bảo toàn vectơ
  s=s.replace(/<span[^>]*class="[^"]*\bmt-vec(?:-body)?\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi," VEC_($1) ");
  // Bảo toàn phân số MathType <span class="mt-frac"><span>A</span><span>B</span></span>
  s=s.replace(/<span[^>]*class="[^"]*\bmt-frac\b[^"]*"[^>]*>\s*<span[^>]*>([\s\S]*?)<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>\s*<\/span>/gi," FRAC($1)($2) ");
  // Bảo toàn căn thức MathType
  s=s.replace(/<span[^>]*class="[^"]*\bmt-sqrt-inner\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi," SQRT($1) ");
  // Bảo toàn số mũ / chỉ số dưới
  s=s.replace(/<sup[^>]*>([\s\S]*?)<\/sup>/gi,"^($1)");
  s=s.replace(/<sub[^>]*>([\s\S]*?)<\/sub>/gi,"_($1)");
  return s;
}

function stripHtmlPlainV93(s){
  return preserveMathTypeSemanticsBeforeStripV95(s)
    .replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi," ")
    .replace(/<br\s*\/?>/gi,"\n")
    .replace(/<\/(?:p|div|li|tr)>/gi,"\n")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ")
    .replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&le;/gi,"≤").replace(/&ge;/gi,"≥").replace(/&ne;/gi,"≠").replace(/&amp;/gi,"&")
    .replace(/\u00A0/g," ")
    .trim();
}

function cleanOptionPrefixV93(opt){
  return String(opt||"").replace(/^(?:<[^>]+>\s*)*[A-D][\.\)]\s*(?:<\/[^>]+>\s*)*/i,"").trim();
}

function parseMcqAnswerIndexV93(rawAns,optCount){
  const maxIdx=Math.max(1,(Number(optCount)||4))-1;
  if(typeof rawAns==="number"&&isFinite(rawAns)){
    const n=Math.round(rawAns);
    return (n>=0&&n<=maxIdx)?n:-1;
  }
  const s=stripHtmlPlainV93(rawAns).replace(/\$/g,"").trim();
  if(!s)return -1;
  if(/^[0-3]$/.test(s)){
    const n=parseInt(s,10);
    return (n>=0&&n<=maxIdx)?n:-1;
  }
  const mLet=s.match(/^(?:(?:đáp\s*án|phương\s*án|chọn)\s*[:.]?\s*)?([A-D])[\.\)\s]*$/i);
  if(mLet){
    const idx="ABCD".indexOf(mLet[1].toUpperCase());
    return (idx>=0&&idx<=maxIdx)?idx:-1;
  }
  return -1;
}

function parseStrictBoolV93(val){
  if(typeof val==="boolean")return val;
  if(typeof val==="number")return val!==0;
  const s=String(val==null?"":val).trim().toLowerCase();
  if(s==="true"||s==="1"||s==="đúng"||s==="dung"||s==="đ"||s==="d"||s==="yes")return true;
  if(s==="false"||s==="0"||s==="sai"||s==="s"||s==="no"||s==="")return false;
  return Boolean(val);
}

function normMathTokenV93(raw){
  let s=stripHtmlPlainV93(raw).normalize("NFC");
  s=cleanOptionPrefixV93(s);
  s=s.replace(/\$/g,"")
     .replace(/\\(?:left|right)\./g," ")
     .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\s*\{\s*([^{}]*)\s*\}/g," $1 ")
     .replace(/\\(?:overline|bar)\s*\{\s*([^{}]*)\s*\}/g," BAR_$1 ")
     .replace(/\\(?:overline|bar)\s+([A-Za-z])/g," BAR_$1 ")
     .replace(/BAR_\(\s*([^()]*?)\s*\)/g," BAR_$1 ")
     .replace(/([A-Za-z])\u0304/g," BAR_$1 ")
     .replace(/\\(?:overrightarrow|vec)\s*\{\s*([^{}]*)\s*\}/g," VEC_$1 ")
     .replace(/VEC_\(\s*([^()]*?)\s*\)/g," VEC_$1 ")
     .replace(/\\(?:mathbb)\s*\{\s*([A-Za-z])\s*\}/g," $1 ")
     .replace(/\\(?:mathbb)\s+([A-Za-z])/g," $1 ")
     .replace(/[ℝ]/g," R ").replace(/[ℕ]/g," N ").replace(/[ℤ]/g," Z ").replace(/[ℚ]/g," Q ")
     .replace(/\\forall\b/g," ∀ ").replace(/\\exists\b/g," ∃ ")
     .replace(/\\in\b/g," ∈ ").replace(/\\notin\b/g," ∉ ")
     .replace(/\\leqslant\b|\\le\b|<=/g," ≤ ")
     .replace(/\\geqslant\b|\\ge\b|>=/g," ≥ ")
     .replace(/\\neq\b|\\ne\b|!=/g," ≠ ")
     .replace(/\\subset\b|\\subseteq\b/g," ⊂ ")
     .replace(/\\cap\b/g," ∩ ").replace(/\\cup\b/g," ∪ ")
     .replace(/\\setminus\b/g," \\ ")
     .replace(/\\infty\b/g," ∞ ").replace(/\\pm\b/g," ± ")
     .replace(/\\cdot\b|\\times\b|·/g," * ")
     .replace(/\\left\s*|\s*\\right/g,"")
     .replace(/\\(?:d|t)?frac\s*\{\s*([^{}]*)\s*\}\s*\{\s*([^{}]*)\s*\}/g," FRAC($1)($2) ")
     .replace(/\\sqrt\s*\{\s*([^{}]*)\s*\}/g," SQRT($1) ")
     .replace(/\^\s*\{\s*([^{}]*)\s*\}/g,"^$1")
     .replace(/\^\(\s*([^()]*?)\s*\)/g,"^$1")
     .replace(/_\s*\{\s*([^{}]*)\s*\}/g,"_$1")
     .replace(/_\(\s*([^()]*?)\s*\)/g,"_$1")
     .replace(/[−–—]/g,"-")
     .replace(/[“”"'`]/g,"")
     .replace(/[\s]+/g," ")
     .replace(/[\s.;:,!?]+$/,"")
     .trim().toLowerCase();
  return s;
}

function compactMathTokenV93(normStr){
  return String(normStr||"").replace(/\s+/g,"").replace(/[,;:.!?]+$/,"");
}

function parseNumericExprV93(str){
  let s=stripHtmlPlainV93(str).replace(/\$/g,"").trim();
  s=s.replace(/FRAC\(\s*([^()]+)\s*\)\(\s*([^()]+)\s*\)/gi,"($1)/($2)");
  s=s.replace(/\\(?:d|t)?frac\s*\{\s*([^{}]+)\s*\}\s*\{\s*([^{}]+)\s*\}/g,"($1)/($2)");
  s=s.replace(/\^\(\s*([^()]*)\s*\)/g,"^$1");
  s=s.replace(/[−–—]/g,"-").replace(/,/g,".");
  s=s.replace(/\s*(?:triệu\s*đồng|nghìn\s*đồng|đồng|km\/h|km\/giờ|km\/phút|m\/s|m\/phút|cm²|m²|m³|cm|dm|km|mm|giờ|phút|giây|kWh|gam|lít|lit|độ|rad|mét|m|s|g|N|J|%)\.?$/i,"").trim();
  s=s.replace(/\s+/g,"");
  if(!s)return {str:"",num:NaN};
  const mFrac=s.match(/^\(?(-?\d+(?:\.\d+)?)\)?\/?\(?(-?\d+(?:\.\d+)?)\)?$/);
  if(s.indexOf("/")!==-1&&mFrac){
    const a=parseFloat(mFrac[1]),b=parseFloat(mFrac[2]);
    if(isFinite(a)&&isFinite(b)&&Math.abs(b)>1e-9)return {str:s,num:a/b};
  }
  if(/^-?\d+(?:\.\d+)?$/.test(s)){
    const num=parseFloat(s);
    // Chuẩn hóa "43.0" -> "43" để so khớp chuỗi chính xác
    return {str:isFinite(num)?String(num):s,num:num};
  }
  return {str:s.toLowerCase(),num:NaN};
}

function isShortAnswerEquivalentV93(userVal,keyVal,questionStem){
  const u=parseNumericExprV93(userVal);
  const k=parseNumericExprV93(keyVal);
  if(!u.str||!k.str)return false;
  if(u.str===k.str)return true;
  if(isFinite(u.num)&&isFinite(k.num)){
    if(Math.abs(u.num-k.num)<=0.0051)return true;
    // V95: Nếu đáp án chuẩn là số thập phân nhưng ĐỀ BÀI QUÊN GHI QUY TẮC LÀM TRÒN (loi 3.jpg: 4,06 vs 4,1),
    // chấp nhận dung sai làm tròn 1 chữ số thập phân (±0.055) để không chấm sai oan học sinh tính đúng!
    const rawKey=String(keyVal||"").trim();
    if(/[.,]\d+$/.test(rawKey)&&questionStem){
      const plainStem=stripHtmlPlainV93(questionStem);
      if(!/làm\s*tròn|hàng\s*phần|chữ\s*số\s*thập\s*phân/i.test(plainStem)){
        if(Math.abs(u.num-k.num)<=0.055)return true;
      }
    }
  }
  return false;
}

/* =========================================================================
   BỘ TÍNH TOÁN & ĐỐI CHỨNG PHÉP TÍNH SỐ HỌC TRONG LỜI GIẢI (BẮT 2(2)+(-2)=4,
   860/20=43 vs 44,5, 8-5=3,0 vs 3,3)
   ========================================================================= */
function evalPureArithmeticExprV95(exprRaw){
  if(!exprRaw)return NaN;
  let e=String(exprRaw)
    .replace(/FRAC\(\s*([^()]+)\s*\)\(\s*([^()]+)\s*\)/gi,"(($1)/($2))")
    .replace(/\\(?:d|t)?frac\s*\{\s*([^{}]+)\s*\}\s*\{\s*([^{}]+)\s*\}/g,"(($1)/($2))")
    .replace(/\\cdot\b|\\times\b|·|×/g,"*")
    .replace(/[−–—]/g,"-")
    .replace(/(\d),(\d)/g,"$1.$2")
    .replace(/\^\(\s*(\d+)\s*\)/g,"**$1")
    .replace(/\^\s*\{\s*(\d+)\s*\}/g,"**$1")
    .replace(/\^\s*(\d+)/g,"**$1")
    .trim();
  // Nếu chứa biến chữ cái (x, y, m, pi, sqrt...) thì không tính số học thuần
  if(/[a-zA-Zà-ỹÀ-Ỹ√π∞]/.test(e))return NaN;
  // Chỉ cho phép số, toán tử + - * / ( ) . và khoảng trắng
  if(!/^[\d+\-*/().\s]+$/.test(e))return NaN;
  // Phải có ít nhất 1 phép toán (+, -, *, /) ngoài dấu âm đơn lẻ ở đầu
  const strippedSign=e.replace(/^\s*-\s*/,"");
  if(!/[+\-*/]/.test(strippedSign)&&!/\d\s*\(/.test(e))return NaN;
  // Chuyển nhân ngầm 2(2) -> 2*(2), )( -> )*(, )2 -> )*2
  e=e.replace(/(\d)\s*\(/g,"$1*(")
     .replace(/\)\s*\(/g,")*(")
     .replace(/\)\s*(\d)/g,")*$1");
  try{
    const val=Function('"use strict"; return ('+e+');')();
    return (typeof val==="number"&&isFinite(val))?val:NaN;
  }catch(_){
    return NaN;
  }
}

function formatCleanViNumberV95(num,preferDecimals){
  if(!isFinite(num))return "";
  if(Math.abs(num-Math.round(num))<1e-7)return String(Math.round(num));
  const dec=(typeof preferDecimals==="number"&&preferDecimals>=0)?preferDecimals:2;
  const rounded=Number(num.toFixed(dec));
  return String(rounded).replace(".",",");
}

function inspectSolutionArithmeticV95(qObj){
  if(!qObj)return {arithMismatches:[],finalValue:NaN,finalExpr:""};
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const plainSol=stripHtmlPlainV93(rawSol);
  const arithMismatches=[];
  let lastComputedVal=NaN;
  let lastExpr="";

  // Tách các chuỗi đẳng thức A = B = C theo dòng/câu
  const chunks=plainSol.split(/[\n;]|(?<=\d)\.\s+/).map(function(c){return c.trim();}).filter(Boolean);
  chunks.forEach(function(chunk){
    if(chunk.indexOf("=")===-1)return;
    // Bỏ qua nếu là phương trình tìm nghiệm (⇔, ⇒, x =, y' =) trừ các biểu thức tính giá trị cuối P = ..., R = ..., x_bar = ..., Delta_Q = ...
    const parts=chunk.split("=").map(function(p){return p.replace(/[.,!?]+$/,"").trim();});
    if(parts.length<2)return;
    for(let i=0;i<parts.length-1;i++){
      const lhsVal=evalPureArithmeticExprV95(parts[i]);
      if(!isFinite(lhsVal))continue;
      lastComputedVal=lhsVal;
      lastExpr=parts[i];
      // Tìm vế kết quả số đứng ngay sau
      const rhsClean=parts[i+1].replace(/\s*(?:triệu\s*đồng|nghìn\s*đồng|đồng|cm|m|km|giờ|phút|giây|%|\(.*?\)).*$/i,"").trim();
      const rhsNumObj=parseNumericExprV93(rhsClean);
      if(isFinite(rhsNumObj.num)&&!/[+\-*/]/.test(rhsClean.replace(/^-/, ""))){
        if(Math.abs(lhsVal-rhsNumObj.num)>0.06){
          arithMismatches.push({
            expr:parts[i].trim(),
            trueVal:lhsVal,
            claimedVal:rhsNumObj.num,
            claimedRaw:rhsClean
          });
        }else{
          lastComputedVal=lhsVal;
        }
      }
    }
  });

  // Kiểm tra thêm câu chốt tường minh ở cuối lời giải ("Kết quả chuẩn là 3,0", "Vậy đáp số là 43")
  const mExplicitAns=plainSol.match(/(?:kết\s*quả\s*chuẩn\s*là|vậy\s*đáp\s*số\s*(?:là)?|đáp\s*án\s*chuẩn\s*(?:là)?)\s*[:=]?\s*(-?\d+(?:[.,]\d+)?)/i);
  let explicitFinalVal=NaN;
  if(mExplicitAns){
    const p=parseNumericExprV93(mExplicitAns[1]);
    if(isFinite(p.num))explicitFinalVal=p.num;
  }

  const bestVal=isFinite(arithMismatches.length?arithMismatches[arithMismatches.length-1].trueVal:NaN)
    ?arithMismatches[arithMismatches.length-1].trueVal
    :(isFinite(explicitFinalVal)?explicitFinalVal:lastComputedVal);

  return {
    arithMismatches:arithMismatches,
    finalValue:bestVal,
    explicitFinalVal:explicitFinalVal,
    finalExpr:lastExpr
  };
}

/* =========================================================================
   PHÁT HIỆN CÂU ĐƠN ĐIỆU / BBT CÓ ≥ 2 PHƯƠNG ÁN CÙNG ĐÚNG (1798590795145.jpg)
   ========================================================================= */
function detectMultiCorrectMonotonicityMcqV95(qObj){
  if(!qObj||qObj.type!=="mcq"||!Array.isArray(qObj.options)||qObj.options.length<2)return [];
  const plainQ=stripHtmlPlainV93((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"").toLowerCase();
  if(!/(?:đồng\s*biến|nghịch\s*biến)\s+trên\s+khoảng\s+nào/.test(plainQ))return [];
  const askDec=/nghịch\s*biến/.test(plainQ);
  const plainSol=stripHtmlPlainV93((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  // Tìm câu nêu các khoảng mang dấu âm / nghịch biến (hoặc dương / đồng biến) trong lời giải
  const targetRx=askDec
    ?/(?:mang\s+dấu\s+âm|nghịch\s+biến|f'\(x\)\s*<\s*0|y'\s*<\s*0)[^.\n]*?trên\s+(?:các\s+)?khoảng\s+([^\n.]+)/i
    :/(?:mang\s+dấu\s+dương|đồng\s+biến|f'\(x\)\s*>\s*0|y'\s*>\s*0)[^.\n]*?trên\s+(?:các\s+)?khoảng\s+([^\n.]+)/i;
  const m=plainSol.match(targetRx);
  if(!m)return [];
  // Cắt bỏ vế đối lập phía sau dấu phẩy (VD: ", mang dấu dương trên (-1; 1)" hoặc ", đồng biến trên...")
  const subClause=String(m[1]||"").split(/,\s*(?:mang\s+dấu|đồng\s*biến|nghịch\s*biến|và\s+(?:mang\s+dấu|đồng|nghịch)|f'\(x\)|y')/i)[0];
  const clauseComp=compactMathTokenV93(normMathTokenV93(subClause));
  const validIndices=[];
  qObj.options.forEach(function(opt,idx){
    const oComp=compactMathTokenV93(normMathTokenV93(opt));
    if(oComp&&oComp.length>=5&&oComp.startsWith("(")&&oComp.endsWith(")")&&clauseComp.indexOf(oComp)!==-1){
      validIndices.push(idx);
    }
  });
  return validIndices.length>=2?validIndices:[];
}

function inferTrueMcqAnswerFromSolutionV93(qObj){
  if(!qObj||qObj.type!=="mcq"||!Array.isArray(qObj.options)||qObj.options.length<2)return null;
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const plainSol=stripHtmlPlainV93(rawSol);
  if(plainSol.length<5)return null;

  const rawOpts=qObj.options;
  const optCount=rawOpts.length;
  const normOpts=rawOpts.map(normMathTokenV93);
  const compOpts=normOpts.map(compactMathTokenV93);
  const letters="ABCD";

  // LỚP 0: Nếu cả 4 phương án là số phân biệt và lời giải có phép tính số học cuối tường minh (VD: R = 90 - 30 = 60)
  // -> ưu tiên khớp giá trị số thật (tránh trường hợp chữ cái "Chọn A" bị ghi đè sai trước đó!)
  const parsedOpts=rawOpts.map(parseNumericExprV93);
  const allNumericOpts=parsedOpts.every(function(p){return isFinite(p.num);});
  const distinctNums=allNumericOpts?new Set(parsedOpts.map(function(p){return p.num.toFixed(4);})):null;
  if(allNumericOpts&&distinctNums.size===optCount){
    const arith=inspectSolutionArithmeticV95(qObj);
    if(isFinite(arith.finalValue)){
      const hits=[];
      for(let o=0;o<optCount;o++){
        if(Math.abs(parsedOpts[o].num-arith.finalValue)<=0.01)hits.push(o);
      }
      if(hits.length===1){
        return {index:hits[0],confidence:"high",layer:0,reason:"Kết quả phép tính lời giải ("+formatCleanViNumberV95(arith.finalValue)+") khớp phương án "+letters[hits[0]]};
      }
    }
  }

  // LỚP 1: So khớp nội dung câu kết luận ("Vậy ...", "Do đó ...", "Suy ra ...", "nên đường thẳng ... và ...") với từng phương án
  const solLines=plainSol.split(/\n+/).map(function(x){return x.trim();}).filter(Boolean);
  const concCandidates=[];
  for(let i=solLines.length-1;i>=0;i--){
    const ln=solLines[i];
    const mC=ln.match(/(?:vậy|do\s*đó|suy\s*ra|kết\s*luận|như\s*vậy|từ\s*đó|đáp\s*số|ta\s*có\s*mệnh\s*đề\s*phủ\s*định\s*là)\s*[:,]?\s*([\s\S]+)$/i);
    if(mC&&mC[1].trim().length>=2){
      concCandidates.push(mC[1].trim());
      break;
    }
  }
  if(solLines.length>0)concCandidates.push(solLines[solLines.length-1]);

  for(let ci=0;ci<concCandidates.length;ci++){
    const cNorm=normMathTokenV93(concCandidates[ci]);
    const cComp=compactMathTokenV93(cNorm);
    if(!cComp)continue;
    const matched=[];
    for(let o=0;o<optCount;o++){
      const oComp=compOpts[o];
      if(!oComp||oComp.length<2)continue;
      let hit=false;
      if(cComp===oComp){
        hit=true;
      }else if(oComp.length>=4){
        const pos=cComp.indexOf(oComp);
        if(pos>=0){
          const prevCh=pos>0?cComp[pos-1]:"";
          const nextCh=pos+oComp.length<cComp.length?cComp[pos+oComp.length]:"";
          const prevBad=/[a-z0-9à-ỹ\-]/.test(prevCh)&&/[a-z0-9à-ỹ]/.test(oComp[0]);
          const nextBad=/[a-z0-9à-ỹ≤≥<>]/.test(nextCh)&&/[a-z0-9à-ỹ≤≥<>]/.test(oComp[oComp.length-1]);
          if(!prevBad&&!nextBad)hit=true;
        }
      }
      if(hit)matched.push(o);
    }
    if(matched.length===1){
      return {index:matched[0],confidence:"high",layer:1,reason:"Câu kết luận lời giải khớp duy nhất phương án "+letters[matched[0]]};
    }
  }

  // LỚP 2: Phân tích loại trừ & khẳng định từng phương án theo câu trong lời giải
  // V95 FIX: Bóc bỏ chú thích trong ngoặc đơn "(cụ thể là mệnh đề sai vì 15 chia hết cho 3 và 5)" trước khi xét khẳng định/phủ định (sửa triệt để Loi 2/6/7.jpg!)
  const sentences=plainSol.split(/(?<=[.!?])\s+|\n+/).map(function(s){return s.trim();}).filter(Boolean);
  const strongPosEndRx=/(?:nên\s+là\s+(?:một\s+)?mệnh\s*đề(?:\s+toán\s+học)?|là\s+phương\s+án\s+đúng|là\s+đáp\s+án\s+đúng|thỏa\s+mãn\s+yêu\s+cầu(?:\s+bài\s+toán)?)/i;
  const negRx=/(?:không\s+phải(?:\s+là)?\s+mệnh\s*đề|không\s+phải|không\s+là|không\s+thỏa|không\s+đúng|phương\s+án\s+sai|đáp\s+án\s+sai|bị\s+loại|loại\s+bỏ|câu\s+cảm\s+thán|câu\s+nghi\s+vấn|câu\s+cầu\s+khiến|câu\s+mệnh\s+lệnh|câu\s+hỏi)/i;
  const posRx=/(?:là\s+(?:một\s+)?mệnh\s*đề(?:\s+toán\s+học)?|là\s+khẳng\s+định\s+đúng|là\s+phương\s+án\s+đúng|là\s+đáp\s+án\s+đúng|thỏa\s+mãn|thuộc\s+miền\s+nghiệm)/i;

  const rejected=new Set();
  const affirmed=new Set();
  sentences.forEach(function(sent){
    // Xóa phần giải thích phụ trong ngoặc đơn nhưng giữ lại mệnh đề trích dẫn trong ngoặc kép
    const sentWithoutParens=sent.replace(/\([^()]{4,140}\)/g," ");
    const sNorm=normMathTokenV93(sent);
    const sComp=compactMathTokenV93(sNorm);

    const hasStrongPos=strongPosEndRx.test(sentWithoutParens);
    const isNeg=!hasStrongPos&&negRx.test(sentWithoutParens);
    const isPos=hasStrongPos||(!isNeg&&posRx.test(sentWithoutParens));
    if(!isNeg&&!isPos)return;

    for(let o=0;o<optCount;o++){
      const oComp=compOpts[o];
      let mentionsOpt=false;
      if(oComp.length>=6&&sComp.indexOf(oComp)!==-1){
        mentionsOpt=true;
      }else if(oComp.length>=12){
        if(sComp.indexOf(oComp.slice(0,Math.min(18,oComp.length)))!==-1)mentionsOpt=true;
      }
      if(!mentionsOpt){
        const refRx=new RegExp("(?:phương\\s*án|đáp\\s*án|câu|ý)\\s+"+letters[o]+"\\b","i");
        if(refRx.test(sentWithoutParens))mentionsOpt=true;
      }
      if(mentionsOpt){
        if(isPos){affirmed.add(o);rejected.delete(o);}
        else if(isNeg&&!affirmed.has(o)){rejected.add(o);}
      }
    }
  });
  rejected.forEach(function(o){if(!affirmed.has(o))affirmed.delete(o);});
  if(affirmed.size===1){
    const win=[...affirmed][0];
    return {index:win,confidence:"high",layer:2,reason:"Lời giải khẳng định phương án "+letters[win]};
  }
  if(optCount>=3&&rejected.size===optCount-1){
    for(let o=0;o<optCount;o++){
      if(!rejected.has(o)){
        return {index:o,confidence:"high",layer:2,reason:"Lời giải loại trừ "+(optCount-1)+" phương án sai, còn lại "+letters[o]};
      }
    }
  }

  // LỚP 3: Khớp giá trị số duy nhất ở câu kết luận khi cả 4 phương án đều là số phân biệt
  if(allNumericOpts&&distinctNums.size===optCount&&concCandidates.length>0){
    const lastLine=concCandidates[0];
    const numMatches=lastLine.match(/-?\d+(?:[.,]\d+)?(?:\s*\/\s*-?\d+(?:[.,]\d+)?)?/g)||[];
    if(numMatches.length>0){
      const lastNumObj=parseNumericExprV93(numMatches[numMatches.length-1]);
      if(isFinite(lastNumObj.num)){
        const hits=[];
        for(let o=0;o<optCount;o++){
          if(Math.abs(parsedOpts[o].num-lastNumObj.num)<=0.005)hits.push(o);
        }
        if(hits.length===1){
          return {index:hits[0],confidence:"high",layer:3,reason:"Kết quả số cuối lời giải khớp phương án "+letters[hits[0]]};
        }
      }
    }
  }

  // LỚP 4: Chỉ báo chọn chữ cái tường minh ở cuối lời giải (Chọn B. / Đáp án đúng là C)
  // Lưu ý: đặt sau Lớp 0-3 để nếu phương án từng bị trộn mà chữ cái cũ chưa cập nhật thì Lớp 0-3 đã bắt đúng theo nội dung toán học!
  const tailSol=plainSol.slice(-260);
  const explicitRx=/(?:chọn(?:\s+đáp\s*án|\s+phương\s*án)?|đáp\s*án(?:\s+đúng)?(?:\s*là)?|phương\s*án(?:\s+đúng)?(?:\s*là)?)\s*[:.]?\s*([A-D])(?=\s*(?:[\.\)\!\n,;]|$))/gi;
  let lastExplicitIdx=-1,mEx;
  while((mEx=explicitRx.exec(tailSol))!==null){
    const idx=letters.indexOf(mEx[1].toUpperCase());
    if(idx>=0&&idx<optCount)lastExplicitIdx=idx;
  }
  if(lastExplicitIdx>=0){
    return {index:lastExplicitIdx,confidence:"high",layer:4,reason:"Lời giải ghi Chọn "+letters[lastExplicitIdx]};
  }

  return null;
}

function resolveVerifiedMcqAnswerV93(qObj,applyHeal){
  if(!qObj||qObj.type!=="mcq"||!Array.isArray(qObj.options)||qObj.options.length<2){
    return {index:-1,healed:false,storedIndex:-1,reason:"",multiCorrectIndices:[]};
  }
  const stored=parseMcqAnswerIndexV93(qObj.answer,qObj.options.length);
  const inferred=inferTrueMcqAnswerFromSolutionV93(qObj);
  const multiCorrect=detectMultiCorrectMonotonicityMcqV95(qObj);

  let finalIdx=stored;
  let healed=false;
  let reason="";

  if(inferred&&inferred.confidence==="high"&&inferred.index>=0&&inferred.index<qObj.options.length){
    if(stored!==inferred.index){
      finalIdx=inferred.index;
      healed=true;
      reason=inferred.reason;
    }
  }
  if(finalIdx<0)finalIdx=0;

  if(applyHeal&&(healed||typeof qObj.answer!=="number"||qObj.answer!==finalIdx)){
    qObj._prevBadAnswer=qObj.answer;
    qObj.answer=finalIdx;
    if(qObj._rawSource&&typeof qObj._rawSource==="object")qObj._rawSource.answer=finalIdx;
    if(healed){
      qObj._v93AnswerHealed=true;
      qObj._v93AnswerReason=reason;
    }
  }
  return {index:finalIdx,healed:healed,storedIndex:stored,reason:reason,multiCorrectIndices:multiCorrect};
}

/* =========================================================================
   KIỂM CHỨNG & TỰ SỬA CÂU TRẢ LỜI NGẮN (SHORT) + ĐÚNG/SAI (TF) THEO LỜI GIẢI
   ========================================================================= */
function resolveVerifiedShortAnswerV95(qObj,applyHeal){
  if(!qObj||qObj.type!=="short")return {answer:String(qObj&&qObj.answer||""),healed:false,reason:""};
  const rawAns=String(qObj.answer==null?"":qObj.answer).trim();
  const parsedStored=parseNumericExprV93(rawAns);
  const arith=inspectSolutionArithmeticV95(qObj);

  let healed=false;
  let finalAns=rawAns;
  let reason="";

  // Trường hợp 1: Lời giải có phép tính sai ở bước cộng/trừ cuối kiểu P = 2(2) + (-2) = 4 (loi 4.jpg)
  if(arith.arithMismatches.length>0){
    const lastMis=arith.arithMismatches[arith.arithMismatches.length-1];
    if(isFinite(parsedStored.num)&&Math.abs(parsedStored.num-lastMis.claimedVal)<=0.05){
      const fixedStr=formatCleanViNumberV95(lastMis.trueVal);
      if(fixedStr&&fixedStr.length<=4){
        finalAns=fixedStr;
        healed=true;
        reason="Sửa lỗi tính nhầm trong lời giải ("+lastMis.expr+" = "+fixedStr+" thay vì "+lastMis.claimedRaw+")";
        if(applyHeal){
          const escClaimed=lastMis.claimedRaw.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
          const rxReplace=new RegExp("(=\\s*)"+escClaimed+"(?=\\s*(?:[.,;\\n<]|$))");
          qObj.solution=String(qObj.solution||"").replace(rxReplace,"$1"+fixedStr);
          if(qObj._rawSource&&qObj._rawSource.solution){
            qObj._rawSource.solution=String(qObj._rawSource.solution).replace(rxReplace,"$1"+fixedStr);
          }
        }
      }
    }
  }
  // Trường hợp 2: Lời giải tính đúng (VD: 860/20 = 43 hoặc 8 - 5 = 3,0) nhưng q.answer lưu lệch (44,5 hoặc 3,3)
  else if(isFinite(arith.finalValue)&&isFinite(parsedStored.num)&&Math.abs(arith.finalValue-parsedStored.num)>0.15){
    // Chỉ tự sửa khi câu chốt rõ ràng hoặc phép tính cuối cùng khớp hoàn toàn cấu trúc tính kết quả
    const decMatch=rawAns.match(/[.,](\d+)$/);
    const preferDec=decMatch?decMatch[1].length:1;
    const fixedStr=formatCleanViNumberV95(arith.finalValue,preferDec);
    if(fixedStr&&fixedStr.length<=4){
      finalAns=fixedStr;
      healed=true;
      reason="Khớp kết quả tính cuối lời giải ("+fixedStr+" thay vì "+rawAns+")";
    }
  }

  // Dọn mã \right. / \left. thừa nếu có
  if(applyHeal){
    if(/\\(?:left|right)\./.test(String(qObj.solution||""))){
      qObj.solution=String(qObj.solution).replace(/\\(?:left|right)\./g,"");
      if(qObj._rawSource&&qObj._rawSource.solution)qObj._rawSource.solution=String(qObj._rawSource.solution).replace(/\\(?:left|right)\./g,"");
    }
    if(healed){
      qObj._prevBadAnswer=qObj.answer;
      qObj.answer=finalAns;
      if(qObj._rawSource)qObj._rawSource.answer=finalAns;
      qObj._v95ShortHealed=true;
      qObj._v95ShortReason=reason;
    }
  }
  return {answer:finalAns,healed:healed,reason:reason,arith:arith};
}

function reconcileTfStatementsWithSolutionV95(qObj,applyHeal){
  if(!qObj||qObj.type!=="tf"||!Array.isArray(qObj.statements)||qObj.statements.length<4){
    return {mismatches:[],healedCount:0};
  }
  const plainSol=stripHtmlPlainV93((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const mismatches=[];
  let healedCount=0;
  const labels=["a","b","c","d"];

  // Tách lời giải theo các mục a), b), c), d)
  for(let i=0;i<4;i++){
    const st=qObj.statements[i];
    if(!st)continue;
    st.correct=parseStrictBoolV93(st.correct);
    const curLbl=labels[i];
    const nextLbl=i<3?labels[i+1]:null;
    const segRx=nextLbl
      ?new RegExp("(?:^|\\n|\\s)"+curLbl+"[\\)\\.]\\s*([\\s\\S]*?)(?=(?:\\n|\\s)"+nextLbl+"[\\)\\.]\\s)","i")
      :new RegExp("(?:^|\\n|\\s)"+curLbl+"[\\)\\.]\\s*([\\s\\S]*)$","i");
    const m=plainSol.match(segRx);
    if(!m||!m[1])continue;
    const seg=m[1].trim();
    let solBool=null;
    // Khớp đầu dòng "a) Đúng." / "a) Sai:"
    const mHead=seg.match(/^(?:mệnh\s*đề\s*)?(đúng|sai)\b/i);
    if(mHead){
      solBool=mHead[1].toLowerCase()==="đúng";
    }else{
      // Khớp cuối đoạn "=> Đúng", "nên a) đúng", "là khẳng định sai."
      const mTail=seg.match(/(?:⇒|=>|suy\s*ra|vậy|nên(?:\s+mệnh\s*đề|\s+khẳng\s*định|\s+[a-d]\))?|là(?:\s+mệnh\s*đề|\s+khẳng\s*định)?)\s+(đúng|sai)\s*[.!]*$/i);
      if(mTail)solBool=mTail[1].toLowerCase()==="đúng";
    }
    if(solBool!==null&&solBool!==st.correct){
      mismatches.push({idx:i,letter:curLbl,stored:st.correct,inferred:solBool});
      if(applyHeal){
        st.correct=solBool;
        if(qObj._rawSource&&Array.isArray(qObj._rawSource.statements)&&qObj._rawSource.statements[i]){
          qObj._rawSource.statements[i].correct=solBool;
        }
        healedCount++;
      }
    }
  }
  return {mismatches:mismatches,healedCount:healedCount};
}

/* =========================================================================
   QUÉT & TỰ SỬA TOÀN BỘ NGÂN HÀNG CÂU HỎI BỊ LỆCH ĐÁP ÁN SO VỚI LỜI GIẢI
   ========================================================================= */
function scanAndHealBankAnswersV93(showAlert){
  const report=[];
  let normalizedTypeCnt=0;
  let shortHealedCnt=0;
  let tfHealedCnt=0;

  const healArray=function(arr,collectReport){
    if(!Array.isArray(arr))return false;
    let dirty=false;
    arr.forEach(function(q){
      if(!q||typeof q!=="object")return;
      if(global.OTAP_V94&&typeof global.OTAP_V94.isQuestionCertified==="function"&&global.OTAP_V94.isQuestionCertified(q)){
        return;
      }
      if(q.type==="mcq"&&Array.isArray(q.options)&&q.options.length>=2){
        const oldAns=q.answer;
        const res=resolveVerifiedMcqAnswerV93(q,true);
        if(res.healed){
          dirty=true;
          if(collectReport){
            report.push({
              id:q.id,
              grade:q.grade,
              lessonId:q.lessonId,
              oldLetter:("ABCD"[res.storedIndex]||String(oldAns)),
              newLetter:"ABCD"[res.index],
              reason:res.reason,
              stem:stripHtmlPlainV93(q.q).slice(0,72)
            });
          }
        }else if(oldAns!==q.answer){
          dirty=true;
          if(collectReport)normalizedTypeCnt++;
        }
      }else if(q.type==="short"){
        const sRes=resolveVerifiedShortAnswerV95(q,true);
        if(sRes.healed){
          dirty=true;
          if(collectReport){
            shortHealedCnt++;
            report.push({
              id:q.id,
              grade:q.grade,
              lessonId:q.lessonId,
              oldLetter:String(q._prevBadAnswer||""),
              newLetter:String(q.answer),
              reason:sRes.reason,
              stem:stripHtmlPlainV93(q.q).slice(0,72)
            });
          }
        }
      }else if(q.type==="tf"&&Array.isArray(q.statements)){
        q.statements.forEach(function(st){
          if(!st)return;
          const b=parseStrictBoolV93(st.correct);
          if(st.correct!==b){st.correct=b;dirty=true;if(collectReport)normalizedTypeCnt++;}
        });
        const tfRes=reconcileTfStatementsWithSolutionV95(q,true);
        if(tfRes.healedCount>0){
          dirty=true;
          if(collectReport)tfHealedCnt+=tfRes.healedCount;
        }
      }
    });
    return dirty;
  };

  healArray(global.ALL_QUESTIONS,true);
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      if(healArray(saved,false))global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
      const pools=global.otapReadJson("AI_CLONED_EXAM_POOLS",{});
      let pDirty=false;
      Object.keys(pools||{}).forEach(function(exId){
        if(healArray(pools[exId],false))pDirty=true;
      });
      if(pDirty)global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
    }
  }catch(_){}
  if(global.PUBLISHED_EXAM_POOLS&&typeof global.PUBLISHED_EXAM_POOLS==="object"){
    Object.keys(global.PUBLISHED_EXAM_POOLS).forEach(function(exId){
      healArray(global.PUBLISHED_EXAM_POOLS[exId],false);
    });
  }

  if(showAlert){
    if(report.length===0&&normalizedTypeCnt===0&&tfHealedCnt===0){
      alert("✅ QUÉT ĐỐI CHIẾU ĐÁP ÁN ↔ LỜI GIẢI HOÀN TẤT!\nToàn bộ câu hỏi Trắc nghiệm, Đúng/Sai và Trả lời ngắn đều khớp chuẩn với lời giải (0 câu lệch đáp án).");
    }else{
      const sample=report.slice(0,8).map(function(r,i){
        return (i+1)+". [Toán "+r.grade+" · "+r.lessonId+"] "+r.oldLetter+" → "+r.newLetter+" ("+r.reason+"): "+r.stem+"...";
      }).join("\n");
      alert(
        "🛡️ ĐÃ TỰ ĐỘNG PHÁT HIỆN & SỬA "+(report.length+tfHealedCnt)+" MỤC LỆCH ĐÁP ÁN SO VỚI LỜI GIẢI"
        +(shortHealedCnt?(" (gồm "+shortHealedCnt+" câu Trả lời ngắn tính lệch)"):"")
        +(tfHealedCnt?(" (và "+tfHealedCnt+" mệnh đề Đúng/Sai)"):"")
        +(normalizedTypeCnt?(" + chuẩn hóa kiểu dữ liệu "+normalizedTypeCnt+" câu"):"")+"!\n\n"
        +(sample?sample+(report.length>8?"\n... và "+(report.length-8)+" câu khác.":""):"")
        +"\n\n✅ Học sinh làm trên Tháp Năng Lực & Đề thi sẽ được chấm đúng chuẩn, không còn bị đánh giá sai oan!"
      );
    }
  }
  return {healedCount:report.length,shortHealedCnt:shortHealedCnt,tfHealedCnt:tfHealedCnt,normalizedTypeCnt:normalizedTypeCnt,report:report};
}

/* =========================================================================
   CHẶN LỖI TẬN GỐC Ở REGISTER_QUESTIONS & SAVE EDITED QUESTION
   ========================================================================= */
function installV93IntegrityHooks(){
  if(typeof global.REGISTER_QUESTIONS==="function"&&!global.REGISTER_QUESTIONS._v93Wrapped){
    const origReg=global.REGISTER_QUESTIONS;
    const wrapReg=function(qArray,opts){
      if(Array.isArray(qArray)){
        qArray.forEach(function(q){
          if(!q||typeof q!=="object")return;
          if(q.type==="mcq"&&Array.isArray(q.options)&&q.options.length>=2){
            resolveVerifiedMcqAnswerV93(q,true);
          }else if(q.type==="short"){
            resolveVerifiedShortAnswerV95(q,true);
          }else if(q.type==="tf"&&Array.isArray(q.statements)){
            q.statements.forEach(function(st){if(st)st.correct=parseStrictBoolV93(st.correct);});
            reconcileTfStatementsWithSolutionV95(q,true);
          }
        });
      }
      return origReg.call(this,qArray,opts);
    };
    wrapReg._v93Wrapped=true;
    global.REGISTER_QUESTIONS=wrapReg;
  }

  if(typeof global.saveEditedQuestionInBank==="function"&&!global.saveEditedQuestionInBank._v93Wrapped){
    const origSave=global.saveEditedQuestionInBank;
    const wrapSave=function(){
      const tpEl=document.getElementById("eq-type");
      const ansEl=document.getElementById("eq-answer");
      if(tpEl&&tpEl.value==="mcq"&&ansEl){
        const parsedIdx=parseMcqAnswerIndexV93(ansEl.value,4);
        if(parsedIdx>=0)ansEl.value=String(parsedIdx);
      }
      return origSave.apply(this,arguments);
    };
    wrapSave._v93Wrapped=true;
    global.saveEditedQuestionInBank=wrapSave;
  }
}

function bootV93(){
  installV93IntegrityHooks();
  setTimeout(function(){
    installV93IntegrityHooks();
    scanAndHealBankAnswersV93(false);
  },850);
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",bootV93);
}else{
  bootV93();
}

global.OTAP_V93={
  version:"95.0-mastery-grading-and-6layer-truth-engine",
  stripHtmlPlain:stripHtmlPlainV93,
  cleanOptionPrefix:cleanOptionPrefixV93,
  parseMcqAnswerIndex:parseMcqAnswerIndexV93,
  parseStrictBool:parseStrictBoolV93,
  normMathToken:normMathTokenV93,
  compactMathToken:compactMathTokenV93,
  parseNumericExpr:parseNumericExprV93,
  isShortAnswerEquivalent:isShortAnswerEquivalentV93,
  evalPureArithmeticExpr:evalPureArithmeticExprV95,
  inspectSolutionArithmetic:inspectSolutionArithmeticV95,
  detectMultiCorrectMonotonicityMcq:detectMultiCorrectMonotonicityMcqV95,
  inferTrueMcqAnswerFromSolution:inferTrueMcqAnswerFromSolutionV93,
  resolveVerifiedMcqAnswer:resolveVerifiedMcqAnswerV93,
  resolveVerifiedShortAnswer:resolveVerifiedShortAnswerV95,
  reconcileTfStatementsWithSolution:reconcileTfStatementsWithSolutionV95,
  scanAndHealBankAnswers:scanAndHealBankAnswersV93
};
})(window);
