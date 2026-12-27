(function(global){
"use strict";

/* =========================================================================
   V52 — KHÓA CHẶT MỨC ĐỘ NHẬN THỨC (NB/TH/VD) & KIỂM CHỨNG TOÁN HỌC CÂU THỰC TẾ
   Khắc phục triệt để 2 lỗi trọng yếu:
   1. Lỗi câu theo mức độ (NB / TH / VD):
      - Nhận diện đúng bài Thống kê ghép nhóm mức [VD] (khôi phục tần số bị mờ,
        hệ phương trình tìm ẩn a, b, so sánh ổn định 2 mẫu) — không hạ nhầm về [TH].
      - Không bắt buộc "hình vẽ chi tiết tô màu ở lời giải" đối với câu chỉ dùng bảng tần số.
      - Khóa cứng mức độ giáo viên đã chọn khi bấm "✨ AI tự sửa & bổ sung".
   2. Lỗi câu sinh theo dạng thực tế GV chọn (VD: "Khôi phục tần số bị mờ"):
      - Tự phát hiện & vá lỗi vỡ dấu $ (văn xuôi tiếng Việt lọt trong $...$).
      - Xóa sạch chú thích thử sai tự mâu thuẫn như "(Tính lại: s^2 = 122,25 ≈ 122,3)".
      - Tự giải & kiểm chứng 100% bằng JS hệ phương trình khôi phục tần số ẩn (a, b),
        tính chính xác trung bình, phương sai s^2, độ lệch chuẩn s, Q1/Q2/Q3/Δ_Q.
      - Bắt buộc đáp số Trả lời ngắn <= 4 ký tự; hậu kiểm & tự gọi AI sửa lại (tối đa 2 vòng)
        trước khi hiển thị "✅ Đạt chuẩn 0 lỗi".
   ========================================================================= */

function stripHtmlPlainV52(s){
  return String(s||"")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
    .replace(/<img\b[^>]*>/gi," ")
    .replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ")
    .replace(/\s+/g," ")
    .trim();
}

function extractFreqTableSpecsV52(rawQ){
  const specs=[];
  const str=String(rawQ||"");
  if(typeof global.otapExtractDiagramSpecsFromString==="function"){
    try{
      const arr=global.otapExtractDiagramSpecsFromString(str)||[];
      arr.forEach(function(sp){
        if(sp&&sp.diagramType==="freq_table")specs.push(sp);
      });
    }catch(_){}
  }
  if(specs.length===0){
    const re=/\[DIAGRAM\s*:\s*(\{[\s\S]*?"diagramType"\s*:\s*"freq_table"[\s\S]*?\})\]/gi;
    let m;
    while((m=re.exec(str))!==null){
      try{
        const obj=JSON.parse(m[1]);
        if(obj&&obj.diagramType==="freq_table")specs.push(obj);
      }catch(_){}
    }
  }
  return specs;
}

/* =========================================================================
   HELPER: NHẬN DIỆN CÂU THỐNG KÊ MỨC [VD] (KHÔI PHỤC TẦN SỐ BỊ MỜ / SO SÁNH ỔN ĐỊNH)
   ========================================================================= */
function isAdvancedStatsVdQuestionV52(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
  const plainQ=stripHtmlPlainV52(rawQ);
  const plainSol=stripHtmlPlainV52(rawSol);
  const combined=plainQ+" "+plainSol;

  const isStatsContext=/(mẫu số liệu|ghép nhóm|bảng tần số|phương sai|độ lệch chuẩn|tứ phân vị|khoảng biến thiên|trung vị|trung bình)/i.test(combined);
  if(!isStatsContext)return false;

  const ftSpecs=extractFreqTableSpecsV52(rawQ);
  const hasVarInSpec=ftSpecs.some(function(sp){
    return Array.isArray(sp.freqs)&&sp.freqs.some(function(v){
      return /^[a-zA-Z]$/.test(String(v||"").trim())||/[a-zA-Z]/.test(String(v||""));
    });
  });
  if(hasVarInSpec)return true;

  if(/<table\b/i.test(rawQ)&&/<td[^>]*>\s*(?:<[^>]+>\s*)*[abxymn]\s*(?:<\/[^>]+>\s*)*<\/td>/i.test(rawQ)){
    return true;
  }

  if(/(tần số bị mờ|khôi phục tần số|chưa biết.*tần số|tìm\s*(?:hai\s*)?tần số|hệ phương trình|gọi\s*\$?[abxy]\s*,\s*[abxy]\$?\s*lần lượt|so sánh.*ổn định|ổn định hơn|đồng đều hơn|rủi ro thấp hơn)/i.test(combined)){
    return true;
  }

  return false;
}

function isPureFreqTableVisualV52(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const hasFreqTableSpec=extractFreqTableSpecsV52(rawQ).length>0;
  const hasHtmlTable=/<table\b/i.test(rawQ);
  const hasNonTableSvg=/<svg\b/i.test(rawQ)&&!/bảng\s*tần\s*số|freq_table/i.test(rawQ);
  const hasRealworldNonTable=/\[(?:DIAGRAM|WEB_MODEL)\s*:\s*\{[^}]*"diagramType"\s*:\s*"(?:realworld|geometry|solid_3d|graph|variation|function)"/i.test(rawQ);
  return (hasFreqTableSpec||hasHtmlTable)&&!hasNonTableSvg&&!hasRealworldNonTable;
}

/* =========================================================================
   MODULE 1: VÁ LỖI VỠ DẤU $ (CHỮ TIẾNG VIỆT LỌT TRONG $...$) & XÓA NHÁP TỰ MÂU THUẪN
   ========================================================================= */
const VIET_PROSE_WORD_RE=/(?:[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]{1,})/;

function findBrokenVietnameseMathSpansV52(text){
  const s=String(text||"");
  if(!s||s.indexOf("$")===-1)return [];
  const cleaned=s.replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi," ");
  const bad=[];
  const re=/\$([^$\n]+)\$/g;
  let m;
  while((m=re.exec(cleaned))!==null){
    const inner=m[1];
    const withoutTextCmd=inner.replace(/\\(?:text|mathrm|textbf|operatorname)\s*\{[^{}]*\}/g,"");
    const words=withoutTextCmd.trim().split(/\s+/).filter(Boolean);
    const hasViet=VIET_PROSE_WORD_RE.test(withoutTextCmd);
    if(hasViet&&words.length>=3){
      bad.push(m[0].slice(0,80));
    }
  }
  return bad;
}

function healBrokenLatexTextV52(text){
  if(typeof text!=="string"||!text)return text;
  const placeholders=[];
  let work=text.replace(/\[(?:DIAGRAM|WEB_MODEL)\s*:[\s\S]*?\]/gi,function(match){
    const idx=placeholders.length;
    placeholders.push(match);
    return "__V52_TAG_"+idx+"__";
  });

  work=work.replace(/\$([^$\n]+)\$/g,function(full,inner){
    const withoutTextCmd=inner.replace(/\\(?:text|mathrm|textbf|operatorname)\s*\{[^{}]*\}/g,"");
    const words=withoutTextCmd.trim().split(/\s+/).filter(Boolean);
    if(VIET_PROSE_WORD_RE.test(withoutTextCmd)&&words.length>=3){
      const fixed=inner
        .replace(/\b([sQxyabmnf])\^(\d+)\b/g,"$$$1^$2$$")
        .replace(/\b([Qxyabmn])_(\d+)\b/g,"$$$1_$2$$");
      return fixed;
    }
    return full;
  });

  work=work.replace(/\s*\(\s*(?:Tính\s+lại|Kiểm\s+tra\s+lại|Sửa\s+lại|Hiệu\s+chỉnh)\s*:[^)\n]{2,120}\)/gi,"");

  work=work.replace(/__V52_TAG_(\d+)__/g,function(_,i){
    return placeholders[Number(i)]||"";
  });
  return work;
}

function healBrokenLatexInQuestionV52(qObj){
  if(!qObj||typeof qObj!=="object")return qObj;
  if(typeof qObj.q==="string")qObj.q=healBrokenLatexTextV52(qObj.q);
  if(typeof qObj.solution==="string")qObj.solution=healBrokenLatexTextV52(qObj.solution);
  if(Array.isArray(qObj.options)){
    qObj.options=qObj.options.map(function(o){return typeof o==="string"?healBrokenLatexTextV52(o):o;});
  }
  if(Array.isArray(qObj.statements)){
    qObj.statements=qObj.statements.map(function(st){
      return st&&typeof st.text==="string"?Object.assign({},st,{text:healBrokenLatexTextV52(st.text)}):st;
    });
  }
  if(qObj._rawSource&&typeof qObj._rawSource==="object"){
    if(typeof qObj._rawSource.q==="string")qObj._rawSource.q=healBrokenLatexTextV52(qObj._rawSource.q);
    if(typeof qObj._rawSource.solution==="string")qObj._rawSource.solution=healBrokenLatexTextV52(qObj._rawSource.solution);
  }
  return qObj;
}

/* =========================================================================
   MODULE 2: KIỂM CHỨNG TOÁN HỌC CHÍNH XÁC 100% BẰNG JS CHO BẢNG TẦN SỐ GHÉP NHÓM
   ========================================================================= */
function parseVnNumV52(s){
  if(typeof s==="number")return isFinite(s)?s:NaN;
  const cleaned=String(s||"").trim().replace(/,/g,".");
  if(!/^-?\d+(?:\.\d+)?$/.test(cleaned))return NaN;
  return parseFloat(cleaned);
}

function parseIntervalV52(str){
  const m=String(str||"").replace(/,/g,".").match(/\[\s*(-?\d+(?:\.\d+)?)\s*[;,-]\s*(-?\d+(?:\.\d+)?)\s*[\)\]]/);
  if(!m)return null;
  const lo=parseFloat(m[1]);
  const hi=parseFloat(m[2]);
  if(!isFinite(lo)||!isFinite(hi)||hi<=lo)return null;
  return{lo:lo,hi:hi,mid:(lo+hi)/2,width:hi-lo};
}

function computeGroupedQuantileV52(intervals,freqs,totalN,p){
  const target=p*totalN;
  let cum=0;
  for(let i=0;i<intervals.length;i++){
    const f=freqs[i];
    if(cum+f>=target&&f>0){
      return intervals[i].lo+((target-cum)/f)*intervals[i].width;
    }
    cum+=f;
  }
  return NaN;
}

function formatRoundedShortAnsV52(val,decimals){
  if(!isFinite(val))return "";
  const rounded=Number(val.toFixed(decimals));
  return String(rounded).replace(".",",");
}

function verifyGroupedFreqTableMathV52(qObj){
  const out={checked:false,ok:true,issues:[],computed:null,suggestedAnswer:null};
  if(!qObj||typeof qObj!=="object")return out;
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const plainQ=stripHtmlPlainV52(rawQ);
  const specs=extractFreqTableSpecsV52(rawQ);
  if(specs.length===0)return out;

  const sp=specs[0];
  if(!Array.isArray(sp.groups)||!Array.isArray(sp.freqs)||sp.groups.length<2||sp.groups.length!==sp.freqs.length){
    return out;
  }

  const intervals=sp.groups.map(parseIntervalV52);
  if(intervals.some(function(x){return !x;}))return out;

  const resolvedFreqs=[];
  const unknownIdx=[];
  for(let i=0;i<sp.freqs.length;i++){
    const v=parseVnNumV52(sp.freqs[i]);
    if(isFinite(v)&&v>=0){
      resolvedFreqs.push(v);
    }else{
      resolvedFreqs.push(NaN);
      unknownIdx.push(i);
    }
  }

  if(unknownIdx.length===1||unknownIdx.length===2){
    const mN=plainQ.match(/(?:cỡ\s*mẫu(?:\s*là|\s*n\s*=)?|tổng\s*số[^0-9]{0,25}(?:là|=)|của\s*\$?|gồm\s*\$?)\s*(\d{2,4})\b/i);
    const nTotal=mN?parseInt(mN[1],10):NaN;
    if(!isFinite(nTotal)||nTotal<=0)return out;

    let knownSum=0;
    let knownWeighted=0;
    for(let i=0;i<resolvedFreqs.length;i++){
      if(isFinite(resolvedFreqs[i])){
        knownSum+=resolvedFreqs[i];
        knownWeighted+=resolvedFreqs[i]*intervals[i].mid;
      }
    }

    if(unknownIdx.length===1){
      const aVal=nTotal-knownSum;
      if(aVal<=0||Math.abs(aVal-Math.round(aVal))>1e-6){
        out.checked=true;out.ok=false;
        out.issues.push("Tần số khôi phục không nguyên dương ("+aVal+")");
        return out;
      }
      resolvedFreqs[unknownIdx[0]]=Math.round(aVal);
    }else{
      const mMean=plainQ.match(/trung\s*bình[^0-9]{0,45}(?:là|bằng|=)\s*\$?\s*(\d+(?:[.,]\d+)?)/i);
      if(!mMean)return out;
      const meanGiven=parseVnNumV52(mMean[1]);
      if(!isFinite(meanGiven))return out;

      const i1=unknownIdx[0],i2=unknownIdx[1];
      const c1=intervals[i1].mid,c2=intervals[i2].mid;
      const rhs1=nTotal-knownSum;
      const rhs2=nTotal*meanGiven-knownWeighted;
      const det=c2-c1;
      if(Math.abs(det)<1e-9)return out;
      const aVal=(rhs1*c2-rhs2)/det;
      const bVal=(rhs2-c1*rhs1)/det;

      if(aVal<=0||bVal<=0||Math.abs(aVal-Math.round(aVal))>1e-4||Math.abs(bVal-Math.round(bVal))>1e-4){
        out.checked=true;out.ok=false;
        out.issues.push("Hệ khôi phục tần số bị mờ không có nghiệm nguyên dương (a="+aVal.toFixed(2)+", b="+bVal.toFixed(2)+")");
        return out;
      }
      resolvedFreqs[i1]=Math.round(aVal);
      resolvedFreqs[i2]=Math.round(bVal);
    }
  }else if(unknownIdx.length>2){
    return out;
  }

  const n=resolvedFreqs.reduce(function(s,v){return s+v;},0);
  if(n<=0)return out;
  const mean=resolvedFreqs.reduce(function(s,v,i){return s+v*intervals[i].mid;},0)/n;
  const variance=resolvedFreqs.reduce(function(s,v,i){
    const d=intervals[i].mid-mean;
    return s+v*d*d;
  },0)/n;
  const stdDev=Math.sqrt(variance);
  const rangeR=intervals[intervals.length-1].hi-intervals[0].lo;
  const q1=computeGroupedQuantileV52(intervals,resolvedFreqs,n,0.25);
  const q2=computeGroupedQuantileV52(intervals,resolvedFreqs,n,0.5);
  const q3=computeGroupedQuantileV52(intervals,resolvedFreqs,n,0.75);
  const iqr=q3-q1;

  out.checked=true;
  out.computed={
    n:n,
    freqs:resolvedFreqs,
    mean:mean,
    variance:variance,
    stdDev:stdDev,
    rangeR:rangeR,
    q1:q1,q2:q2,q3:q3,iqr:iqr
  };

  if(qObj.type!=="short")return out;
  const ansNum=parseVnNumV52(String(qObj.answer??"").replace(/<[^>]+>/g,""));
  if(!isFinite(ansNum))return out;

  const askTail=(plainQ.match(/(?:Tính|Tìm|Hỏi|Xác định)[^?.\n]{0,160}[?.\n]?$/i)||[plainQ])[0];
  let expectedVal=NaN;
  let metricLabel="";
  if(/độ\s*lệch\s*chuẩn/i.test(askTail)){
    expectedVal=stdDev;metricLabel="độ lệch chuẩn s";
  }else if(/phương\s*sai/i.test(askTail)){
    expectedVal=variance;metricLabel="phương sai s²";
  }else if(/khoảng\s*tứ\s*phân\s*vị|\bΔ_?Q\b|\bIQR\b/i.test(askTail)){
    expectedVal=iqr;metricLabel="khoảng tứ phân vị Δ_Q";
  }else if(/khoảng\s*biến\s*thiên/i.test(askTail)){
    expectedVal=rangeR;metricLabel="khoảng biến thiên R";
  }else if(/tứ\s*phân\s*vị\s*thứ\s*nhất|\bQ_?1\b/i.test(askTail)){
    expectedVal=q1;metricLabel="tứ phân vị thứ nhất Q₁";
  }else if(/tứ\s*phân\s*vị\s*thứ\s*ba|\bQ_?3\b/i.test(askTail)){
    expectedVal=q3;metricLabel="tứ phân vị thứ ba Q₃";
  }else if(/trung\s*vị|\bM_?e\b|\bQ_?2\b/i.test(askTail)){
    expectedVal=q2;metricLabel="trung vị Mₑ";
  }

  if(!isFinite(expectedVal))return out;

  let decimals=1;
  if(/hàng\s*đơn\s*vị|số\s*nguyên/i.test(plainQ))decimals=0;
  else if(/hàng\s*phần\s*trăm|2\s*chữ\s*số\s*thập\s*phân/i.test(plainQ))decimals=2;
  else if(/hàng\s*phần\s*mười|1\s*chữ\s*số\s*thập\s*phân/i.test(plainQ))decimals=1;
  else decimals=Math.abs(expectedVal-Math.round(expectedVal))<1e-6?0:1;

  let sug=formatRoundedShortAnsV52(expectedVal,decimals);
  if(sug.length>4&&decimals>0){
    const sug0=formatRoundedShortAnsV52(expectedVal,0);
    if(sug0.length<=4)sug=sug0;
  }
  out.suggestedAnswer=sug;

  const tol=decimals===0?0.55:(decimals===1?0.12:0.02);
  if(Math.abs(ansNum-expectedVal)>tol){
    out.ok=false;
    out.issues.push(
      "Sai đáp số tính toán bảng tần số ghép nhóm: "+metricLabel+" chính xác là "
      +formatRoundedShortAnsV52(expectedVal,2)+" (làm tròn: "+sug+"), nhưng đáp án đang ghi '"+String(qObj.answer).trim()+"'"
    );
  }
  return out;
}

/* =========================================================================
   MODULE 3: GHI ĐÈ inferCognitiveLevelFromSolution & WRAP otapAuditExamByGroup2Tier1
   ========================================================================= */
function installLevelAndAuditGuardsV52(){
  if(typeof global.inferCognitiveLevelFromSolution==="function"&&!global.inferCognitiveLevelFromSolution._v52Wrapped){
    const origInfer=global.inferCognitiveLevelFromSolution;
    const wrappedInfer=function(qObj){
      if(isAdvancedStatsVdQuestionV52(qObj))return "VD";
      return origInfer.apply(this,arguments);
    };
    wrappedInfer._v52Wrapped=true;
    global.inferCognitiveLevelFromSolution=wrappedInfer;
  }

  if(typeof global.otapAuditExamByGroup2Tier1==="function"&&!global.otapAuditExamByGroup2Tier1._v52Wrapped){
    const origTier1=global.otapAuditExamByGroup2Tier1;
    const wrappedTier1=function(questions,aiObj,registry,options){
      const res=origTier1.apply(this,arguments);
      if(!res||!Array.isArray(questions))return res;

      const reasonsByIndex={};
      Object.keys(res.reasonsByIndex||{}).forEach(function(k){
        reasonsByIndex[Number(k)]=(res.reasonsByIndex[k]||[]).slice();
      });

      questions.forEach(function(q,idx){
        if(!q)return;
        let arr=reasonsByIndex[idx]||[];
        const isAdvStats=isAdvancedStatsVdQuestionV52(q);
        const isPureTable=isPureFreqTableVisualV52(q);

        if(isAdvStats&&String(q.level||"").toUpperCase()==="VD"){
          arr=arr.filter(function(msg){
            return !/Sai mức độ nhận thức.*KHÔNG phải \[VD\]/i.test(msg)
              &&!/Sai mức độ nhận thức theo ma trận.*yêu cầu \[VD\] nhưng độ khó thực tế lời giải là \[TH\]/i.test(msg);
          });
        }

        if(isPureTable){
          arr=arr.filter(function(msg){
            return !/bắt buộc kèm hình vẽ chi tiết.*tô màu ở lời giải/i.test(msg);
          });
        }

        const rawQ=String((q._rawSource&&q._rawSource.q)||q.q||"");
        const rawSol=String((q._rawSource&&q._rawSource.solution)||q.solution||"");
        const badSpans=findBrokenVietnameseMathSpansV52(rawQ).concat(findBrokenVietnameseMathSpansV52(rawSol));
        if(badSpans.length>0){
          const msg="Lỗi dấu $ bọc chữ tiếng Việt (vỡ định dạng công thức): "+badSpans[0];
          if(arr.indexOf(msg)===-1)arr.push(msg);
        }

        const mathChk=verifyGroupedFreqTableMathV52(q);
        if(mathChk.checked&&!mathChk.ok){
          mathChk.issues.forEach(function(m){
            if(arr.indexOf(m)===-1)arr.push(m);
          });
        }

        if(arr.length>0)reasonsByIndex[idx]=arr;
        else delete reasonsByIndex[idx];
      });

      const nextRejected=Object.keys(reasonsByIndex).map(Number).sort(function(a,b){return a-b;});
      return Object.assign({},res,{
        passed:nextRejected.length===0,
        rejectedIndices:nextRejected,
        reasonsByIndex:reasonsByIndex
      });
    };
    wrappedTier1._v52Wrapped=true;
    global.otapAuditExamByGroup2Tier1=wrappedTier1;
  }
}

/* =========================================================================
   MODULE 4: NÂNG CẤP TRIỆT ĐỂ aiAutoFixQuestionInEditModal (HẬU KIỂM + TỰ SỬA 0 LỖI)
   ========================================================================= */
function buildLevelDirectiveV52(level,qType){
  if(qType==="tf")return "Câu Đúng/Sai 4 ý: a) NB, b) NB, c) TH, d) VD (tính toán nhiều bước, không mô hình hóa thực tiễn dài dòng).";
  const lv=String(level||"TH").toUpperCase().trim();
  if(lv==="NB"){
    return "KHÓA CỨNG MỨC ĐỘ [NB - NHẬN BIẾT]: Chỉ 1 bước nhận diện trực tiếp công thức/đồ thị/BBT/bảng số liệu. CẤM bài toán thực tế nhiều bước, CẤM tham số m, CẤM lập hệ phương trình.";
  }
  if(lv==="VD"){
    return "KHÓA CỨNG MỨC ĐỘ [VD - VẬN DỤNG]: Bắt buộc >= 3 bước giải tư duy (bài toán thực tế tối ưu hóa, bài toán ngược khôi phục tần số bị mờ bằng hệ phương trình tìm a, b, hoặc bài toán tham số/mô hình thực tế). CẤM bài chỉ thay số 1-2 bước tầm thường.";
  }
  return "KHÓA CỨNG MỨC ĐỘ [TH - THÔNG HIỂU]: Đúng 2 bước biến đổi/tính toán trực tiếp theo công thức chuẩn SGK KNTT. Không quá dễ 1 bước như [NB] và không quá phức tạp nhiều ẩn/tối ưu như [VD].";
}

async function aiAutoFixQuestionInEditModalV52(){
  const apiKey=((document.getElementById("ai-gemini-key")&&document.getElementById("ai-gemini-key").value)||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  if(!apiKey){
    alert("Thầy vui lòng nhập & lưu Gemini API Key trong mục 🤖 Tạo đề AI trước khi dùng AI tự sửa câu hỏi.");
    return;
  }
  if(typeof global.otapEnforceTeacherQuotaSync==="function"&&!global.otapEnforceTeacherQuotaSync("ai_edit",1))return;
  if(typeof global.otapRecordTeacherQuotaUsageSync==="function")global.otapRecordTeacherQuotaUsageSync("ai_edit",1);

  const draft=typeof global.buildDraftQuestionFromEditModal==="function"?global.buildDraftQuestionFromEditModal():null;
  if(!draft)return;
  const note=((document.getElementById("eq-ai-note")&&document.getElementById("eq-ai-note").value)||"").trim();
  const btn=document.getElementById("btn-eq-ai-fix");
  const stEl=document.getElementById("eq-ai-status");
  if(btn){btn.disabled=true;btn.innerText="⏳ AI đang sinh & kiểm chứng 0 lỗi...";}
  if(stEl)stEl.innerText="⏳ Hội đồng AI (V52) đang biên soạn, tự kiểm chứng phép tính bằng JS và khóa chặt mức độ...";

  try{
    const ctx=global._editingQuestionContext;
    const baseRef=global._editingQuestionBaseObj||draft;
    const grade=String(baseRef.grade||draft.grade||global.selectedFolderGrade||(document.getElementById("ai-grade")&&document.getElementById("ai-grade").value)||"12");
    const eqLsEl=document.getElementById("eq-lesson");
    const lockedLevel=(baseRef&&baseRef._slotContract&&baseRef._slotContract.level)
      ?String(baseRef._slotContract.level).toUpperCase()
      :String(draft.level||(document.getElementById("eq-level")&&document.getElementById("eq-level").value)||"TH").toUpperCase();

    let allowedChIds=new Set();
    let lockedSlotCh="";
    let lockedSlotLs="";
    let parentExamObj={grade:grade,title:"Đề kiểm tra Toán "+grade};
    if(ctx&&ctx.source==="ai_preview"){
      const batch=Array.isArray(global._lastAiGeneratedBatch)?global._lastAiGeneratedBatch:[];
      const eIdx=typeof ctx.examIdx==="number"?ctx.examIdx:(global._aiPreviewActiveIdx||0);
      const exObj=batch[eIdx]&&batch[eIdx].examObj;
      if(exObj){
        parentExamObj=exObj;
        if(Array.isArray(exObj.matrix)){
          exObj.matrix.forEach(function(m){if(m&&m.chapterId)allowedChIds.add(String(m.chapterId).toUpperCase());});
        }
      }
      const sl=baseRef&&baseRef._slotContract;
      if(sl){lockedSlotCh=String(sl.chapterId||"");lockedSlotLs=String(sl.lessonId||"");}
    }

    const allOpts=eqLsEl?Array.from(eqLsEl.options):[];
    const filteredOpts=allowedChIds.size>0?allOpts.filter(function(o){return allowedChIds.has(String(o.dataset.ch||"").toUpperCase());}):allOpts;
    const lessonCatalog=(filteredOpts.length>0?filteredOpts:allOpts).map(function(o){return o.value+" ("+(o.dataset.ch||"")+"): "+o.text;}).join("\n");
    const gradeWall=typeof global.otapBuildGradeFirewallDirective==="function"?global.otapBuildGradeFirewallDirective(grade):"";
    const legalScenesStr=((global.OTAP_GRADE_SCENE_POOL&&global.OTAP_GRADE_SCENE_POOL[grade])||global.OTAP_ALL_REALWORLD_SCENES||[]).join(", ");
    const slBlock=typeof global.otapBuildSelfLearnedPromptDirective==="function"?global.otapBuildSelfLearnedPromptDirective(lockedSlotCh||draft.chapterId||""):"";
    const levelDirective=buildLevelDirectiveV52(lockedLevel,draft.type);

    const isFreqRestoreReq=/khôi phục tần số|tần số bị mờ|mẫu số liệu ghép nhóm|bảng tần số/i.test(note+" "+(draft.chapterId||""));
    const statsExtraRule=isFreqRestoreReq
      ?"\n- QUY TẮC CỨNG CHO BÀI KHÔI PHỤC TẦN SỐ BỊ MỜ (T12_C3):\n"
        +"  + Cuối q BẮT BUỘC có đúng 1 thẻ [DIAGRAM:{\"diagramType\":\"freq_table\",\"headerLeft\":\"...\",\"headerRight\":\"...\",\"groups\":[\"[..; ..)\",...],\"freqs\":[10,\"a\",\"b\",20]}] với 2 tần số ẩn \"a\", \"b\" nguyên dương.\n"
        +"  + Tự chọn trước nghiệm nguyên dương đẹp (ví dụ a, b chia hết cho 5), tính chính xác trung bình x̄ từ a, b, rồi TÍNH LẠI TỪNG SỐ HẠNG phương sai s^2 / độ lệch chuẩn s / tứ phân vị cho chính xác 100%.\n"
        +"  + Đáp số cuối cùng cho Trả lời ngắn BẮT BUỘC <= 4 KÝ TỰ (ví dụ \"82,8\" hoặc \"14,5\" hoặc \"9,1\", TUYỆT ĐỐI KHÔNG ra 5 ký tự như \"122,3\"!). Nếu s^2 >= 100 thì chọn số liệu nhỏ hơn hoặc hỏi độ lệch chuẩn s hoặc làm tròn hàng đơn vị để <= 4 ký tự.\n"
        +"  + KHÔNG chèn thêm thẻ [DIAGRAM] vào solution."
      :"";

    const shortRule=draft.type==="short"
      ?"\n- QUY TẮC CỨNG TRẢ LỜI NGẮN: Đáp số PHẢI là 1 số duy nhất dài <= 4 KÝ TỰ (tính cả dấu '-' và dấu ','; VD: '82,8', '19,5', '-3,2'). Nếu đáp số thập phân, đề PHẢI ghi rõ quy tắc làm tròn (VD: 'làm tròn kết quả đến hàng phần mười')."
      :"";

    const lockLine=(lockedSlotCh||lockedSlotLs)
      ?"\n- KHÓA CỨNG Ô MA TRẬN: Bắt buộc giữ đúng chapterId=\""+lockedSlotCh+"\", lessonId=\""+lockedSlotLs+"\"."
      :"";

    let feedbackExtra="";
    let bestCand=null;
    let bestIssues=["Chưa nhận được kết quả từ AI"];

    for(let attempt=1;attempt<=3;attempt++){
      if(attempt>1&&stEl){
        stEl.innerText="🔄 Vòng kiểm chứng "+attempt+"/3: Đang yêu cầu AI sửa triệt để lỗi ("+bestIssues[0]+")...";
      }

      const fixPrompt=(global.AI_STRICT_PROMPT_RULES||"")+gradeWall+slBlock
        +"\n=== NHIỆM VỤ: AI TỰ SỬA & BỔ SUNG CHUẨN 0 LỖI — TOÁN "+grade+" ==="
        +"\nYêu cầu giáo viên: "+(note||"Chuẩn hóa câu hỏi khớp 100% chương trình Toán "+grade+", đúng chương/bài, đúng mức độ, đúng đáp số, đầy đủ hình/bảng và lời giải sạch.")
        +"\n- "+levelDirective
        +lockLine+shortRule+statsExtraRule
        +"\n- QUY TẮC CỨNG LATEX & LỜI GIẢI:"
        +"\n  + TUYỆT ĐỐI KHÔNG bọc chữ tiếng Việt bên trong dấu $...$ (chỉ bọc công thức toán như $100$, $31,5$, $s^2$, $[10; 20)$)."
        +"\n  + TUYỆT ĐỐI CẤM viết nháp tự chỉnh sửa/mâu thuẫn trong lời giải như '(Tính lại: ...)', 'ta điều chỉnh', 'kiểm tra lại đề', 'sửa đáp án thành'."
        +"\n  + KHÓA MÔ HÌNH HÌNH VẼ TOÁN "+grade+": "+legalScenesStr+"."
        +(feedbackExtra?"\n\n⚠️ LỖI PHÁT HIỆN Ở LƯỢT TRƯỚC (BẮT BUỘC SỬA SẠCH 100%):\n"+feedbackExtra:"")
        +"\nCÂU HỎI HIỆN TẠI:\n"+JSON.stringify({grade:grade,type:draft.type,level:lockedLevel,chapterId:draft.chapterId,lessonId:draft.lessonId,q:draft._rawSource.q,options:draft._rawSource.options,statements:draft._rawSource.statements,answer:draft._rawSource.answer,solution:draft._rawSource.solution})
        +"\nDANH SÁCH BÀI HỌC HỢP LỆ:\n"+lessonCatalog.slice(0,2400)
        +"\nCHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON HỢP LỆ:\n"
        +"{\"chapterId\":\"...\",\"lessonId\":\"...\",\"type\":\""+draft.type+"\",\"level\":\""+(draft.type==="tf"?"":lockedLevel)+"\",\"q\":\"...\",\"options\":[\"A\",\"B\",\"C\",\"D\"],\"statements\":[{\"text\":\"...\",\"correct\":true},{\"text\":\"...\",\"correct\":false},{\"text\":\"...\",\"correct\":true},{\"text\":\"...\",\"correct\":false}],\"answer\":"+(draft.type==="mcq"?"0":"\"...\"")+",\"solution\":\"...\"}";

      const fixed=await global.callGeminiJsonObject(fixPrompt,apiKey);
      if(!fixed||!fixed.q)continue;

      const fType=draft.type||fixed.type||"mcq";
      let cleanQ=healBrokenLatexTextV52(String(fixed.q||"").trim());
      let cleanSol=healBrokenLatexTextV52(String(fixed.solution||"").trim());

      if(extractFreqTableSpecsV52(cleanQ).length===0&&typeof global.otapAutoResolveBestSceneForContext==="function"){
        const autoBest=global.otapAutoResolveBestSceneForContext(cleanQ,cleanSol,grade);
        const qSpecs=typeof global.otapExtractDiagramSpecsFromString==="function"?global.otapExtractDiagramSpecsFromString(cleanQ):[];
        const qHasBad=qSpecs.some(function(sp){return sp&&sp.scene&&typeof global.otapIsRealworldSceneCompatible==="function"&&!global.otapIsRealworldSceneCompatible(sp.scene,cleanQ,sp,grade);});
        if(autoBest&&autoBest.scene&&(qHasBad||qSpecs.length===0)&&typeof global.replaceDiagramTagsBalanced==="function"){
          cleanQ=global.replaceWebModelTagsBalanced(global.replaceDiagramTagsBalanced(cleanQ,function(){return "";}),function(){return "";}).trim();
          const pClean={};
          if(autoBest.params){["f1Label","f2Label","angleDeg","cdLabel","acLabel"].forEach(function(k){if(autoBest.params[k]!==undefined&&autoBest.params[k]!=="")pClean[k]=autoBest.params[k];});}
          cleanQ+=" [DIAGRAM:"+JSON.stringify(Object.assign({diagramType:"realworld",scene:autoBest.scene},pClean))+"]";
        }
      }

      const cand={
        id:draft.id||"EDIT_TMP",
        grade:grade,
        chapterId:lockedSlotCh||fixed.chapterId||draft.chapterId||"",
        lessonId:lockedSlotLs||fixed.lessonId||draft.lessonId||"",
        type:fType,
        level:fType==="tf"?"":lockedLevel,
        q:cleanQ,
        solution:cleanSol,
        options:fType==="mcq"?(Array.isArray(fixed.options)?fixed.options.map(healBrokenLatexTextV52):(draft.options||[])):undefined,
        statements:fType==="tf"?(Array.isArray(fixed.statements)?fixed.statements.map(function(st){return{text:healBrokenLatexTextV52(String(st&&st.text||"").trim()),correct:Boolean(st&&st.correct)};}):(draft.statements||[])):undefined,
        answer:fixed.answer!==undefined?fixed.answer:draft.answer
      };
      if(fType==="mcq"&&typeof cand.answer==="string"){
        const lm={A:0,B:1,C:2,D:3};
        cand.answer=lm[cand.answer.trim().toUpperCase()]!==undefined?lm[cand.answer.trim().toUpperCase()]:(parseInt(cand.answer,10)||0);
      }else if(fType==="short"){
        cand.answer=String(cand.answer??"").replace(/<[^>]+>/g,"").replace(/\s+/g,"").trim();
      }
      cand._rawSource={q:cand.q,options:cand.options,statements:cand.statements,answer:cand.answer,solution:cand.solution};

      const mathChk=verifyGroupedFreqTableMathV52(cand);
      if(mathChk.checked&&!mathChk.ok&&mathChk.suggestedAnswer&&mathChk.suggestedAnswer.length<=4){
        cand._v52SuggestedAnswer=mathChk.suggestedAnswer;
      }

      const issues=[];
      if(fType==="short"){
        const aStr=String(cand.answer||"").trim();
        if(!aStr||!/^-?\d+(?:[.,]\d+)?$/.test(aStr))issues.push("Đáp số Trả lời ngắn phải là 1 giá trị số duy nhất.");
        else if(aStr.length>4)issues.push("Đáp số '"+aStr+"' dài "+aStr.length+" ký tự (> 4 ký tự chuẩn phiếu tô — cần đổi số liệu nhỏ hơn hoặc làm tròn gọn <= 4 ký tự).");
      }
      if(mathChk.checked&&!mathChk.ok){
        mathChk.issues.forEach(function(m){issues.push(m);});
      }
      const badLat=findBrokenVietnameseMathSpansV52(cand.q).concat(findBrokenVietnameseMathSpansV52(cand.solution));
      if(badLat.length>0)issues.push("Còn văn xuôi tiếng Việt nằm trong dấu $...$: "+badLat[0]);

      if(typeof global.otapAuditExamByGroup2Tier1==="function"){
        let probe=Object.assign({},cand);
        if(typeof global.applyMathTypeConversionToQuestion==="function"){
          try{probe=global.applyMathTypeConversionToQuestion(probe,true);}catch(_){}
        }
        const t1=global.otapAuditExamByGroup2Tier1([probe],parentExamObj,null,{enforceCrossExam:false,existingExamAudit:false});
        const t1Reasons=(t1&&t1.reasonsByIndex&&t1.reasonsByIndex[0])||[];
        t1Reasons.forEach(function(r){
          if(issues.indexOf(r)===-1)issues.push(r);
        });
      }

      if(!bestCand||issues.length<bestIssues.length){
        bestCand=cand;
        bestIssues=issues;
      }
      if(issues.length===0)break;

      feedbackExtra=issues.map(function(it,i){return (i+1)+". "+it;}).join("\n")
        +(cand._v52SuggestedAnswer?"\n→ Đáp số tính chính xác của bảng hiện tại là '"+cand._v52SuggestedAnswer+"'. Hãy sửa lời giải và đáp án khớp chính xác 100% con số này (hoặc đổi bộ số liệu mới đẹp hơn để đáp số <= 4 ký tự)!":"");
    }

    if(!bestCand)throw new Error("AI không trả về dữ liệu câu hỏi hợp lệ.");

    document.getElementById("eq-type").value=bestCand.type;
    if(bestCand.type!=="tf")document.getElementById("eq-level").value=lockedLevel;
    const chosenLs=lockedSlotLs||bestCand.lessonId;
    if(eqLsEl&&chosenLs&&eqLsEl.querySelector("option[value=\""+chosenLs+"\"]")){
      eqLsEl.value=chosenLs;
    }else if(eqLsEl&&bestCand.lessonId&&eqLsEl.querySelector("option[value=\""+bestCand.lessonId+"\"]")){
      eqLsEl.value=bestCand.lessonId;
    }

    document.getElementById("eq-q").value=bestCand.q;
    document.getElementById("eq-solution").value=bestCand.solution;
    if(bestCand.type==="mcq"){
      document.getElementById("eq-options").value=(bestCand.options||[]).join("\n");
      document.getElementById("eq-answer").value=String(Number(bestCand.answer)||0);
    }else if(bestCand.type==="tf"&&Array.isArray(bestCand.statements)){
      ["a","b","c","d"].forEach(function(ltr,idxSt){
        const st=bestCand.statements[idxSt]||{text:"",correct:true};
        document.getElementById("eq-tf-"+ltr).value=String(st.text||"").trim();
        document.getElementById("eq-tf-"+ltr+"-ans").value=st.correct?"true":"false";
      });
    }else{
      document.getElementById("eq-answer").value=String(bestCand.answer??"").trim();
    }
    if(typeof global.toggleEditQuestionFieldsByType==="function")global.toggleEditQuestionFieldsByType();

    if(stEl){
      if(bestIssues.length===0){
        stEl.style.color="#065f46";
        stEl.innerHTML="✅ <b>ĐẠT CHUẨN 0 LỖI (V52)</b> — Đúng mức độ ["+lockedLevel+"], đúng phép tính, sạch LaTeX & đáp số gọn! Bấm <b>💾 Lưu thay đổi</b> để lưu ngay. <button type=\"button\" class=\"btn btn-outline btn-sm\" style=\"padding:2px 8px;font-size:0.76rem;margin-left:4px;\" onclick=\"previewDraftQuestionFromEditModal()\">👁️ Xem thử ngay</button>";
      }else{
        stEl.style.color="#b45309";
        stEl.innerHTML="⚠️ AI đã tạo bản tốt nhất nhưng còn "+bestIssues.length+" lưu ý: <i>"+bestIssues[0]+"</i> — Thầy bấm 👁️ Xem thử hoặc bấm ✨ AI tự sửa lại lần nữa. <button type=\"button\" class=\"btn btn-outline btn-sm\" style=\"padding:2px 8px;font-size:0.76rem;margin-left:4px;\" onclick=\"previewDraftQuestionFromEditModal()\">👁️ Xem thử ngay</button>";
      }
    }
  }catch(err){
    if(stEl){stEl.style.color="#dc2626";stEl.innerText="❌ Lỗi AI sửa câu: "+(err&&err.message?err.message:String(err));}
  }finally{
    if(btn){btn.disabled=false;btn.innerText="✨ AI tự sửa & bổ sung";}
  }
}

/* =========================================================================
   CÀI ĐẶT HOOK V52
   ========================================================================= */
function installAllV52Hooks(){
  installLevelAndAuditGuardsV52();
  global.aiAutoFixQuestionInEditModal=aiAutoFixQuestionInEditModalV52;

  if(typeof global.otapTryDeterministicSafeRepair==="function"&&!global.otapTryDeterministicSafeRepair._v52Wrapped){
    const origDet=global.otapTryDeterministicSafeRepair;
    const wrappedDet=function(qObj){
      const r=origDet.apply(this,arguments);
      healBrokenLatexInQuestionV52(qObj);
      const mathChk=verifyGroupedFreqTableMathV52(qObj);
      if(mathChk.checked&&!mathChk.ok&&mathChk.suggestedAnswer&&mathChk.suggestedAnswer.length<=4&&qObj.type==="short"){
        qObj.answer=mathChk.suggestedAnswer;
        if(qObj._rawSource)qObj._rawSource.answer=mathChk.suggestedAnswer;
      }
      return r;
    };
    wrappedDet._v52Wrapped=true;
    global.otapTryDeterministicSafeRepair=wrappedDet;
  }
}

installAllV52Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",installAllV52Hooks);
}

global.OTAP_V52={
  version:"52.0-level-and-realworld-guard",
  isAdvancedStatsVdQuestion:isAdvancedStatsVdQuestionV52,
  isPureFreqTableVisual:isPureFreqTableVisualV52,
  findBrokenVietnameseMathSpans:findBrokenVietnameseMathSpansV52,
  healBrokenLatexText:healBrokenLatexTextV52,
  healBrokenLatexInQuestion:healBrokenLatexInQuestionV52,
  verifyGroupedFreqTableMath:verifyGroupedFreqTableMathV52,
  aiAutoFixQuestionInEditModal:aiAutoFixQuestionInEditModalV52
};
})(window);
