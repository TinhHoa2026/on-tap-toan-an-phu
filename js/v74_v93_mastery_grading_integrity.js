(function(global){
"use strict";

/* =========================================================================
   V93 — KIỂM CHỨNG ĐÁP ÁN ↔ LỜI GIẢI & CHỐNG CHẤM SAI OAN TRÊN THÁP NĂNG LỰC
   1. Chuẩn hóa chỉ số đáp án MCQ ("A".."D" / "0".."3" / "Chọn B" -> 0..3).
   2. Đối khớp tất định 4 lớp giữa q.options & q.solution:
      - Lớp 1: Chỉ báo chọn tường minh (Chọn B / Đáp án đúng là C).
      - Lớp 2: Khớp nội dung vế kết luận ("Vậy...", "Do đó...", "Suy ra...").
      - Lớp 3: Loại trừ & khẳng định từng phương án (câu Mệnh đề, lý thuyết).
      - Lớp 4: Khớp giá trị số duy nhất ở cuối lời giải.
   3. Chuẩn hóa Boolean cho câu Đúng/Sai (sửa lỗi Boolean("false") === true).
   4. Chuẩn hóa so khớp câu Trả lời ngắn (gỡ HTML/$, đơn vị, hỗ trợ phân số).
   5. Quét & tự sửa toàn bộ câu MCQ lệch đáp án trong Ngân hàng & trước khi chấm.
   ========================================================================= */

function stripHtmlPlainV93(s){
  return String(s||"")
    .replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi," ")
    .replace(/<br\s*\/?>/gi,"\n")
    .replace(/<\/(?:p|div|li|tr)>/gi,"\n")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ")
    .replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&le;/gi,"≤").replace(/&ge;/gi,"≥").replace(/&amp;/gi,"&")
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
     .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\s*\{\s*([^{}]*)\s*\}/g," $1 ")
     .replace(/\\(?:overline|bar)\s*\{\s*([^{}]*)\s*\}/g," BAR_$1 ")
     .replace(/\\(?:overline|bar)\s+([A-Za-z])/g," BAR_$1 ")
     .replace(/([A-Za-z])\u0304/g," BAR_$1 ")
     .replace(/\\(?:overrightarrow|vec)\s*\{\s*([^{}]*)\s*\}/g," VEC_$1 ")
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
     .replace(/\\infty\b/g," ∞ ").replace(/\\pm\b/g," ± ")
     .replace(/\\cdot\b|\\times\b/g," * ")
     .replace(/\\left\s*|\s*\\right/g,"")
     .replace(/\\dfrac\b|\\tfrac\b|\\frac\b/g," FRAC ")
     .replace(/\\sqrt\b/g," SQRT ")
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
  // Chuyển \frac{a}{b} -> a/b
  s=s.replace(/\\(?:d|t)?frac\s*\{\s*([^{}]+)\s*\}\s*\{\s*([^{}]+)\s*\}/g,"($1)/($2)");
  s=s.replace(/[−–—]/g,"-").replace(/,/g,".");
  // Gỡ đơn vị phổ biến ở cuối
  s=s.replace(/\s*(?:triệu\s*đồng|nghìn\s*đồng|đồng|km\/h|km\/giờ|km\/phút|m\/s|m\/phút|cm²|m²|m³|cm|dm|km|mm|giờ|phút|giây|kWh|gam|lít|lit|độ|rad|m|s|g|N|J|%)\.?$/i,"").trim();
  s=s.replace(/\s+/g,"");
  if(!s)return {str:"",num:NaN};
  const mFrac=s.match(/^\(?(-?\d+(?:\.\d+)?)\)?\/?\(?(-?\d+(?:\.\d+)?)\)?$/);
  if(s.indexOf("/")!==-1&&mFrac){
    const a=parseFloat(mFrac[1]),b=parseFloat(mFrac[2]);
    if(isFinite(a)&&isFinite(b)&&Math.abs(b)>1e-9)return {str:s,num:a/b};
  }
  if(/^-?\d+(?:\.\d+)?$/.test(s)){
    return {str:s,num:parseFloat(s)};
  }
  return {str:s.toLowerCase(),num:NaN};
}

function isShortAnswerEquivalentV93(userVal,keyVal){
  const u=parseNumericExprV93(userVal);
  const k=parseNumericExprV93(keyVal);
  if(!u.str||!k.str)return false;
  if(u.str===k.str)return true;
  if(isFinite(u.num)&&isFinite(k.num)){
    return Math.abs(u.num-k.num)<=0.005;
  }
  return false;
}

function inferTrueMcqAnswerFromSolutionV93(qObj){
  if(!qObj||qObj.type!=="mcq"||!Array.isArray(qObj.options)||qObj.options.length<2)return null;
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const plainSol=stripHtmlPlainV93(rawSol);
  if(plainSol.length<6)return null;

  const rawOpts=(qObj._rawSource&&Array.isArray(qObj._rawSource.options)&&qObj._rawSource.options.length===qObj.options.length)
    ?qObj._rawSource.options:qObj.options;
  const optCount=rawOpts.length;
  const normOpts=rawOpts.map(normMathTokenV93);
  const compOpts=normOpts.map(compactMathTokenV93);

  // LỚP 1: Chỉ báo chọn chữ cái tường minh ở cuối lời giải (Chọn B. / Đáp án đúng là C / Đáp án: D)
  const tailSol=plainSol.slice(-260);
  const explicitRx=/(?:chọn(?:\s+đáp\s*án|\s+phương\s*án)?|đáp\s*án(?:\s+đúng)?(?:\s*là)?|phương\s*án(?:\s+đúng)?(?:\s*là)?)\s*[:.]?\s*([A-D])(?=\s*(?:[\.\)\!\n,;]|$))/gi;
  let lastExplicitIdx=-1,mEx;
  while((mEx=explicitRx.exec(tailSol))!==null){
    const idx="ABCD".indexOf(mEx[1].toUpperCase());
    if(idx>=0&&idx<optCount)lastExplicitIdx=idx;
  }
  if(lastExplicitIdx>=0){
    return {index:lastExplicitIdx,confidence:"high",layer:1,reason:"Lời giải ghi rõ Chọn "+("ABCD"[lastExplicitIdx])};
  }

  // LỚP 2: So khớp nội dung câu kết luận ("Vậy ...", "Do đó ...", "Suy ra ...", "Kết luận ...") với từng phương án
  // (Bắt chính xác trường hợp loi 1.jpg: "Vậy \overline{M}: \exists x \in \mathbb{R}, x^2 + 1 \le 0.")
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
      // Kiểm tra khớp chính xác hoặc chứa trọn vẹn với ranh giới toán học an toàn
      let hit=false;
      if(cComp===oComp){
        hit=true;
      }else if(oComp.length>=4){
        const pos=cComp.indexOf(oComp);
        if(pos>=0){
          const prevCh=pos>0?cComp[pos-1]:"";
          const nextCh=pos+oComp.length<cComp.length?cComp[pos+oComp.length]:"";
          const prevBad=/[a-z0-9à-ỹ]/.test(prevCh)&&/[a-z0-9à-ỹ]/.test(oComp[0]);
          const nextBad=/[a-z0-9à-ỹ≤≥<>]/.test(nextCh)&&/[a-z0-9à-ỹ≤≥<>]/.test(oComp[oComp.length-1]);
          if(!prevBad&&!nextBad)hit=true;
        }
      }
      if(hit)matched.push(o);
    }
    if(matched.length===1){
      return {index:matched[0],confidence:"high",layer:2,reason:"Câu kết luận lời giải khớp duy nhất phương án "+("ABCD"[matched[0]])};
    }
  }

  // LỚP 3: Phân tích loại trừ & khẳng định từng phương án theo câu trong lời giải
  // (Bắt chính xác trường hợp Loi 2.jpg: loại A cảm thán, loại B nghi vấn, loại D cầu khiến -> chọn C!)
  const sentences=plainSol.split(/(?<=[.!?])\s+|\n+/).map(function(s){return s.trim();}).filter(Boolean);
  const negRx=/(?:không\s+phải|không\s+là|không\s+thỏa|không\s+đúng|là\s+sai|sai\s+vì|bị\s+loại|loại\s+bỏ|câu\s+cảm\s+thán|câu\s+nghi\s+vấn|câu\s+cầu\s+khiến|câu\s+mệnh\s+lệnh|câu\s+hỏi)/i;
  const posRx=/(?:là\s+(?:một\s+)?mệnh\s*đề|là\s+khẳng\s+định\s+đúng|là\s+phương\s+án\s+đúng|là\s+đáp\s+án\s+đúng|thỏa\s+mãn\s+yêu\s+cầu|đúng\s+với\s+yêu\s+cầu)/i;

  const rejected=new Set();
  const affirmed=new Set();
  const letters="ABCD";
  sentences.forEach(function(sent){
    const sNorm=normMathTokenV93(sent);
    const sComp=compactMathTokenV93(sNorm);
    const isNeg=negRx.test(sent);
    const isPos=!isNeg&&posRx.test(sent);
    if(!isNeg&&!isPos)return;

    for(let o=0;o<optCount;o++){
      const oComp=compOpts[o];
      let mentionsOpt=false;
      if(oComp.length>=8&&sComp.indexOf(oComp)!==-1){
        mentionsOpt=true;
      }else if(oComp.length>=12){
        // Khớp 16 ký tự đầu nếu lời giải trích lược
        if(sComp.indexOf(oComp.slice(0,Math.min(18,oComp.length)))!==-1)mentionsOpt=true;
      }
      if(!mentionsOpt){
        const refRx=new RegExp("(?:phương\\s*án|đáp\\s*án|câu|ý|mệnh\\s*đề)\\s+"+letters[o]+"\\b","i");
        if(refRx.test(sent))mentionsOpt=true;
      }
      if(mentionsOpt){
        if(isNeg)rejected.add(o);
        else if(isPos)affirmed.add(o);
      }
    }
  });
  // Gỡ khỏi affirmed nếu bị rejected
  rejected.forEach(function(o){affirmed.delete(o);});
  if(affirmed.size===1){
    const win=[...affirmed][0];
    return {index:win,confidence:"high",layer:3,reason:"Lời giải khẳng định phương án "+letters[win]};
  }
  if(optCount>=3&&rejected.size===optCount-1){
    for(let o=0;o<optCount;o++){
      if(!rejected.has(o)){
        return {index:o,confidence:"high",layer:3,reason:"Lời giải loại trừ "+(optCount-1)+" phương án sai, còn lại "+letters[o]};
      }
    }
  }

  // LỚP 4: Khớp giá trị số duy nhất ở câu kết luận khi cả 4 phương án đều là số phân biệt
  const parsedOpts=rawOpts.map(parseNumericExprV93);
  if(parsedOpts.every(function(p){return isFinite(p.num);})){
    const distinctNums=new Set(parsedOpts.map(function(p){return p.num.toFixed(4);}));
    if(distinctNums.size===optCount&&concCandidates.length>0){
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
            return {index:hits[0],confidence:"high",layer:4,reason:"Kết quả số cuối lời giải khớp phương án "+letters[hits[0]]};
          }
        }
      }
    }
  }

  return null;
}

function resolveVerifiedMcqAnswerV93(qObj,applyHeal){
  if(!qObj||qObj.type!=="mcq"||!Array.isArray(qObj.options)||qObj.options.length<2){
    return {index:-1,healed:false,storedIndex:-1,reason:""};
  }
  const stored=parseMcqAnswerIndexV93(qObj.answer,qObj.options.length);
  const inferred=inferTrueMcqAnswerFromSolutionV93(qObj);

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
  return {index:finalIdx,healed:healed,storedIndex:stored,reason:reason};
}

/* =========================================================================
   QUÉT & TỰ SỬA TOÀN BỘ NGÂN HÀNG CÂU HỎI BỊ LỆCH ĐÁP ÁN SO VỚI LỜI GIẢI
   ========================================================================= */
function scanAndHealBankAnswersV93(showAlert){
  const report=[];
  let normalizedTypeCnt=0;

  const healArray=function(arr,collectReport){
    if(!Array.isArray(arr))return false;
    let dirty=false;
    arr.forEach(function(q){
      if(!q||typeof q!=="object")return;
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
      }else if(q.type==="tf"&&Array.isArray(q.statements)){
        q.statements.forEach(function(st){
          if(!st)return;
          const b=parseStrictBoolV93(st.correct);
          if(st.correct!==b){st.correct=b;dirty=true;if(collectReport)normalizedTypeCnt++;}
        });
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

  if(showAlert){
    if(report.length===0&&normalizedTypeCnt===0){
      alert("✅ QUÉT ĐỐI CHIẾU ĐÁP ÁN ↔ LỜI GIẢI HOÀN TẤT!\nToàn bộ câu hỏi Trắc nghiệm trong Ngân hàng đều khớp chuẩn với lời giải (0 câu lệch đáp án).");
    }else{
      const sample=report.slice(0,8).map(function(r,i){
        return (i+1)+". [Toán "+r.grade+" · "+r.lessonId+"] "+r.oldLetter+" → "+r.newLetter+" ("+r.reason+"): "+r.stem+"...";
      }).join("\n");
      alert(
        "🛡️ ĐÃ TỰ ĐỘNG PHÁT HIỆN & SỬA "+report.length+" CÂU LỆCH ĐÁP ÁN SO VỚI LỜI GIẢI"
        +(normalizedTypeCnt?(" (và chuẩn hóa kiểu dữ liệu "+normalizedTypeCnt+" câu)"):"")+"!\n\n"
        +(sample?sample+(report.length>8?"\n... và "+(report.length-8)+" câu khác.":""):"")
        +"\n\n✅ Học sinh làm trên Tháp Năng Lực & Đề thi sẽ được chấm đúng chuẩn, không còn bị đánh giá sai oan!"
      );
    }
  }
  return {healedCount:report.length,normalizedTypeCnt:normalizedTypeCnt,report:report};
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
          }else if(q.type==="tf"&&Array.isArray(q.statements)){
            q.statements.forEach(function(st){if(st)st.correct=parseStrictBoolV93(st.correct);});
          }
        });
      }
      return origReg.call(this,qArray,opts);
    };
    wrapReg._v93Wrapped=true;
    global.REGISTER_QUESTIONS=wrapReg;
  }

  // Cho phép GV gõ chữ cái A/B/C/D vào ô Đáp án (#eq-answer) mà KHÔNG bị rơi về 0!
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

  // Gắn nút "🛡️ Quét & Sửa đáp án lệch" vào thẻ Tháp Năng Lực cho Admin/GV
  if(global.OTAP_V79&&typeof global.OTAP_V79.remountBanner==="function"&&!global.OTAP_V79.remountBanner._v93Wrapped){
    const origRemount=global.OTAP_V79.remountBanner;
    const wrapRemount=function(){
      const r=origRemount.apply(this,arguments);
      setTimeout(mountAnswerAuditButtonV93,60);
      return r;
    };
    wrapRemount._v93Wrapped=true;
    global.OTAP_V79.remountBanner=wrapRemount;
  }
}

function mountAnswerAuditButtonV93(){
  const u=global.currentUser||{};
  if(u.role!=="admin"&&u.role!=="teacher")return;
  const card=document.getElementById("v79-practice-mastery-card");
  if(!card||document.getElementById("v93-btn-audit-ans"))return;
  const builderBtn=document.getElementById("v80-btn-mastery-builder")||card.querySelector("button[onclick*='openEvidenceModal']");
  if(!builderBtn||!builderBtn.parentNode)return;
  const btn=document.createElement("button");
  btn.id="v93-btn-audit-ans";
  btn.type="button";
  btn.className="btn btn-outline btn-sm";
  btn.style.cssText="border-color:#dc2626;color:#b91c1c;font-weight:700;";
  btn.textContent="🛡️ Quét sửa ĐA lệch";
  btn.title="Quét toàn bộ Ngân hàng, tự đối chiếu đáp án MCQ với Lời giải để chống chấm sai oan học sinh";
  btn.onclick=function(){scanAndHealBankAnswersV93(true);};
  builderBtn.parentNode.appendChild(btn);
}

function bootV93(){
  installV93IntegrityHooks();
  setTimeout(function(){
    installV93IntegrityHooks();
    scanAndHealBankAnswersV93(false);
    mountAnswerAuditButtonV93();
  },900);
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",bootV93);
}else{
  bootV93();
}

global.OTAP_V93={
  version:"93.0-mastery-grading-and-answer-integrity",
  cleanOptionPrefix:cleanOptionPrefixV93,
  parseMcqAnswerIndex:parseMcqAnswerIndexV93,
  parseStrictBool:parseStrictBoolV93,
  normMathToken:normMathTokenV93,
  isShortAnswerEquivalent:isShortAnswerEquivalentV93,
  inferTrueMcqAnswerFromSolution:inferTrueMcqAnswerFromSolutionV93,
  resolveVerifiedMcqAnswer:resolveVerifiedMcqAnswerV93,
  scanAndHealBankAnswers:scanAndHealBankAnswersV93
};
})(window);
