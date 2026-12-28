(function(global){
"use strict";

/* =========================================================================
   V72 — RÀNG BUỘC BẢNG BIẾN THIÊN CHO CÂU ỨNG DỤNG ĐẠO HÀM & CÔNG CỤ BỔ SUNG BBT
   1. Ràng buộc AI sinh lời giải:
      - Tự động chèn luật thép vào mọi prompt gọi Gemini (sinh đề, AI sửa, AI giải):
        mọi câu Ứng dụng đạo hàm (T12_C1 / đơn điệu / cực trị / GTLN-GTNN / tối ưu)
        BẮT BUỘC phải có Bảng biến thiên [DIAGRAM:{"diagramType":"variation",...}]
        trong trường "solution" khớp 100% nghiệm đạo hàm, dấu y' và chiều mũi tên.
   2. Bộ tự dựng BBT thông minh 0ms (0đ API):
      - Hỗ trợ đầy đủ: bậc 3, bậc 4 trùng phương, bậc 2, phân thức 1/1, hàm tối ưu
        ax^2+bx+c+k/x, ax+b+k/x trên [a; b], và suy luận BBT từ miền khảo sát +
        điểm cực trị/GTLN-GTNN trong lời giải.
   3. Công cụ 1 chạm "📊 Bổ sung BBT thiếu":
      - Có ngay trong Sửa đề (bên cạnh nút 🎨 Bổ sung hình) và trên thanh công cụ
        tab Ngân hàng để quét & bổ sung BBT hàng loạt cho các câu còn thiếu.
   ========================================================================= */

const BBT_ENFORCE_PROMPT_CLAUSE=
  "\n[RÀNG BUỘC BẢNG BIẾN THIÊN (BBT) BẮT BUỘC — V72]: "
  +"Đối với MỌI câu thuộc Chương Ứng dụng đạo hàm (T12_C1) hoặc câu tìm khoảng đơn điệu, cực đại, cực tiểu, GTLN/GTNN, bài toán tối ưu (chi phí, lợi nhuận, doanh thu, diện tích, thể tích...): "
  +"trường \"solution\" BẮT BUỘC phải kèm đúng 1 thẻ Bảng biến thiên dạng "
  +"[DIAGRAM:{\"diagramType\":\"variation\",\"x\":[\"...\",...],\"yp\":[\"...\",...],\"y\":[\"...\",...],\"yPos\":[\"low\"|\"high\"|\"mid\",...]}] "
  +"khớp chính xác 100% miền xác định, nghiệm y'=0, dấu y' và chiều mũi tên tăng/giảm để học sinh dễ quan sát.\n";

function stripHtmlV72(s){
  return String(s||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();
}

function hasBbtVisualV72(htmlOrRaw){
  const s=String(htmlOrRaw||"");
  return /data-bbt-spec|"diagramType"\s*:\s*"variation"|Bảng biến thiên/i.test(s);
}

function isDerivativeBbtQuestionV72(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  const ch=String(qObj.chapterId||"").toUpperCase();
  const ls=String(qObj.lessonId||"").toUpperCase();
  const qPlain=stripHtmlV72(qObj.q||"");
  const solPlain=stripHtmlV72(qObj.solution||"");
  const combined=qPlain+" "+solPlain;

  // Bỏ qua câu thống kê / xác suất / hình học không liên quan đạo hàm
  if(/^(T12_C2|T12_C3|T12_C5|T12_C6|T10_C5|T10_C8|T10_C9)$/.test(ch))return false;
  if(/(tứ\s*phân\s*vị|mẫu\s*số\s*liệu|xác\s*suất|Oxyz|vectơ|phương\s*sai)/i.test(qPlain)&&ch!=="T12_C1")return false;

  const isC1=(ch==="T12_C1"||ls.indexOf("T12_C1")===0);
  const hasDerivKw=/(đồng\s*biến|nghịch\s*biến|đơn\s*điệu|cực\s*đại|cực\s*tiểu|cực\s*trị|giá\s*trị\s*lớn\s*nhất|giá\s*trị\s*nhỏ\s*nhất|lớn\s*nhất|nhỏ\s*nhất|tối\s*ưu|tối\s*đa|tối\s*thiểu|bảng\s*biến\s*thiên)/i.test(combined);
  const hasDerivSym=/(f['′]\s*\(|y['′]\s*=|C['′]\s*\(|P['′]\s*\(|V['′]\s*\(|S['′]\s*\(|đạo\s*hàm)/i.test(combined);

  if(isC1&&(hasDerivKw||hasDerivSym))return true;
  if(hasDerivKw&&hasDerivSym)return true;
  return false;
}

function fmtBbtValV72(v){
  if(!isFinite(v))return v>0?"+∞":"-∞";
  const r=Math.round(v*100)/100;
  if(Math.abs(r)<1e-9)return "0";
  if(Number.isInteger(r))return String(r);
  return String(r).replace(".",",");
}

function parsePolyCoeffV72(expr,deg){
  const s=String(expr||"").replace(/\s+/g,"").replace(/−/g,"-");
  if(deg===0){
    const noX=s.replace(/[+-]?\d*(?:[.,]\d+)?x(?:\^\d+)?/gi,"");
    const m=noX.match(/[+-]?\d+(?:[.,]\d+)?/);
    return m?parseFloat(m[0].replace(",",".")):0;
  }
  const re=deg===1
    ?new RegExp("([+-]?\\d*(?:[.,]\\d+)?)x(?!\\^)","i")
    :new RegExp("([+-]?\\d*(?:[.,]\\d+)?)x\\^"+deg,"i");
  const m=s.match(re);
  if(!m)return 0;
  const raw=m[1];
  if(raw===""||raw==="+")return 1;
  if(raw==="-")return -1;
  return parseFloat(raw.replace(",","."));
}

function extractDomainIntervalV72(text){
  const s=String(text||"").replace(/−/g,"-").replace(/,/g,".");
  // Tìm [a; b] hoặc (a; b)
  const mBr=s.match(/[\[\(]\s*(-?\d+(?:\.\d+)?)\s*;\s*(-?\d+(?:\.\d+)?)\s*[\]\)]/);
  if(mBr){
    const a=parseFloat(mBr[1]),b=parseFloat(mBr[2]);
    if(isFinite(a)&&isFinite(b)&&a<b)return {left:a,right:b,leftStr:fmtBbtValV72(a),rightStr:fmtBbtValV72(b)};
  }
  // Tìm a <= x <= b
  const mIneq=s.match(/(-?\d+(?:\.\d+)?)\s*(?:≤|<=|\\le)\s*[a-z]\s*(?:≤|<=|\\le)\s*(-?\d+(?:\.\d+)?)/i);
  if(mIneq){
    const a=parseFloat(mIneq[1]),b=parseFloat(mIneq[2]);
    if(isFinite(a)&&isFinite(b)&&a<b)return {left:a,right:b,leftStr:fmtBbtValV72(a),rightStr:fmtBbtValV72(b)};
  }
  if(/x\s*>\s*0|x\s*≥\s*0|x\s*\\ge\s*0|t\s*≥\s*0|t\s*>\s*0/i.test(s)){
    return {left:0,right:Infinity,leftStr:"0",rightStr:"+∞"};
  }
  return {left:-Infinity,right:Infinity,leftStr:"-∞",rightStr:"+∞"};
}

function buildSmartBbtSpecForDerivativeV72(qObj){
  const qPlain=stripHtmlV72(qObj.q||"");
  const solPlain=stripHtmlV72(qObj.solution||"");
  const cleanAll=(qPlain+" "+solPlain).replace(/\$|\\\(|\\\)/g,"").replace(/\\cdot/g,"*").replace(/−/g,"-");
  const dom=extractDomainIntervalV72(cleanAll);

  // 1. Thử phân thức bậc 1/1: y = \frac{ax+b}{cx+d}
  const mRat=cleanAll.match(/(?:y|f\(x\))\s*=\s*\\frac\{\s*([^}]+)\s*\}\{\s*([^}]+)\s*\}/i);
  if(mRat&&/x/i.test(mRat[2])&&!/x\^2/i.test(mRat[1])&&!/x\^2/i.test(mRat[2])){
    const a=parsePolyCoeffV72(mRat[1],1),b=parsePolyCoeffV72(mRat[1],0);
    const c=parsePolyCoeffV72(mRat[2],1),d=parsePolyCoeffV72(mRat[2],0);
    if(c!==0){
      const det=a*d-b*c;
      if(det!==0){
        const va=-d/c,ha=a/c,sgn=det>0?"+":"-";
        return {
          diagramType:"variation",
          x:["-∞",fmtBbtValV72(va),"+∞"],
          yp:[sgn,"||",sgn],
          y:det>0?[fmtBbtValV72(ha),"+∞||-∞",fmtBbtValV72(ha)]:[fmtBbtValV72(ha),"-∞||+∞",fmtBbtValV72(ha)],
          yPos:det>0?["mid","high||low","mid"]:["mid","low||high","mid"]
        };
      }
    }
  }

  // 2. Thử đa thức tường minh: bậc 3, bậc 4 trùng phương, bậc 2 (trên toàn R hoặc đoạn [L; R])
  const mPoly=cleanAll.match(/(?:y|f\(x\)|P\(x\)|R\(x\)|L\(x\)|V\(x\)|S\(x\))\s*=\s*([+-]?[0-9.,x\^\+\-\s]+)/i);
  if(mPoly){
    const expr=mPoly[1].trim();
    const a4=parsePolyCoeffV72(expr,4),a3=parsePolyCoeffV72(expr,3),a2=parsePolyCoeffV72(expr,2),a1=parsePolyCoeffV72(expr,1),a0=parsePolyCoeffV72(expr,0);
    const evalF=function(x){return a4*x*x*x*x+a3*x*x*x+a2*x*x+a1*x+a0;};
    const evalFp=function(x){return 4*a4*x*x*x+3*a3*x*x+2*a2*x+a1;};

    let roots=[];
    if(a4===0&&a3!==0){
      const A=3*a3,B=2*a2,C=a1,disc=B*B-4*A*C;
      if(disc>1e-9){
        roots=[(-B-Math.sqrt(disc))/(2*A),(-B+Math.sqrt(disc))/(2*A)].sort(function(u,v){return u-v;});
      }
    }else if(a4!==0&&a3===0&&a1===0){
      if(a4*a2<0){
        const r=Math.sqrt(-a2/(2*a4));
        roots=[-r,0,r];
      }else{
        roots=[0];
      }
    }else if(a4===0&&a3===0&&a2!==0){
      roots=[-a1/(2*a2)];
    }

    if(a4!==0||a3!==0||a2!==0){
      const inDomRoots=roots.filter(function(r){return r>dom.left+1e-6&&r<dom.right-1e-6;});
      const xNodes=[dom.left,...inDomRoots,dom.right];
      const xLabels=[dom.leftStr,...inDomRoots.map(fmtBbtValV72),dom.rightStr];
      const ypArr=[];
      for(let i=0;i<xNodes.length-1;i++){
        const L=xNodes[i],R=xNodes[i+1];
        let mid;
        if(!isFinite(L)&&!isFinite(R))mid=0;
        else if(!isFinite(L))mid=R-1;
        else if(!isFinite(R))mid=L+1;
        else mid=(L+R)/2;
        ypArr.push(evalFp(mid)>=0?"+":"-");
        if(i<xNodes.length-2)ypArr.push("0");
      }
      const yLabels=xNodes.map(function(xv){
        if(!isFinite(xv)){
          const lead=a4!==0?a4:(a3!==0?a3:a2);
          const deg=a4!==0?4:(a3!==0?3:2);
          const sgn=(xv<0&&deg%2===1)?-lead:lead;
          return sgn>0?"+∞":"-∞";
        }
        return fmtBbtValV72(evalF(xv));
      });
      // Xác định yPos (high/low) từ chiều dấu ypArr
      const yPos=[];
      for(let i=0;i<xNodes.length;i++){
        if(i===0){
          yPos.push(ypArr[0]==="+"?"low":"high");
        }else if(i===xNodes.length-1){
          yPos.push(ypArr[ypArr.length-1]==="+"?"high":"low");
        }else{
          const leftSgn=ypArr[(i-1)*2];
          const rightSgn=ypArr[i*2];
          if(leftSgn==="+"&&rightSgn==="-")yPos.push("high");
          else if(leftSgn==="-"&&rightSgn==="+")yPos.push("low");
          else yPos.push("mid");
        }
      }
      return {diagramType:"variation",x:xLabels,yp:ypArr,y:yLabels,yPos:yPos};
    }
  }

  // 3. Suy luận BBT chuẩn từ điểm cực trị x = x0 & bài toán GTLN / GTNN trong lời giải
  const mRoot=solPlain.match(/(?:nghiệm[^0-9-]{0,35}|tại|đạt[^0-9-]{0,25})\s*[a-z]\s*=\s*(-?\d+(?:[.,]\d+)?)/i)
    ||solPlain.match(/\b[xt]\s*=\s*(-?\d+(?:[.,]\d+)?)\b/);
  if(mRoot){
    const x0=parseFloat(mRoot[1].replace(",","."));
    if(isFinite(x0)&&x0>dom.left&&x0<dom.right){
      const isMin=/nhỏ\s*nhất|tối\s*thiểu|cực\s*tiểu|ít\s*nhất|thấp\s*nhất/i.test(qPlain+" "+solPlain);
      const isMax=/lớn\s*nhất|tối\s*đa|cực\s*đại|nhiều\s*nhất|cao\s*nhất/i.test(qPlain+" "+solPlain);
      // Lấy giá trị cực trị (từ đáp án nếu có)
      let y0Str=isMin?"y_min":"y_max";
      if(qObj.type==="short"&&qObj.answer){
        y0Str=String(qObj.answer).trim();
      }else{
        const mVal=solPlain.match(/=\s*(-?\d+(?:[.,]\d+)?)\s*(?:triệu|nghìn|đồng|m|cm|km|giờ|phút|\.)/i);
        if(mVal)y0Str=mVal[1];
      }
      if(isMin&&!isMax){
        return {
          diagramType:"variation",
          x:[dom.leftStr,fmtBbtValV72(x0),dom.rightStr],
          yp:["-","0","+"],
          y:[dom.left===-Infinity?"+∞":"f("+dom.leftStr+")",y0Str,dom.right===Infinity?"+∞":"f("+dom.rightStr+")"],
          yPos:["high","low","high"]
        };
      }
      if(isMax){
        return {
          diagramType:"variation",
          x:[dom.leftStr,fmtBbtValV72(x0),dom.rightStr],
          yp:["+","0","-"],
          y:[dom.left===-Infinity?"-∞":"f("+dom.leftStr+")",y0Str,dom.right===Infinity?"-∞":"f("+dom.rightStr+")"],
          yPos:["low","high","low"]
        };
      }
    }
  }
  return null;
}

function attachBbtToQuestionSolutionV72(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  if(!isDerivativeBbtQuestionV72(qObj))return false;
  if(hasBbtVisualV72(qObj.solution||""))return false;

  const spec=buildSmartBbtSpecForDerivativeV72(qObj);
  if(!spec)return false;

  const tag="[DIAGRAM:"+JSON.stringify(spec)+"]";
  let renderedBlock="";
  if(typeof global.drawVariationTablePng==="function"){
    try{renderedBlock=global.drawVariationTablePng(spec)||"";}catch(_){}
  }

  const wrapHtml=renderedBlock
    ?("<div class=\"otap-sol-vis-wrap\" style=\"margin:6px 0 8px;\"><div style=\"font-size:0.8rem;font-weight:700;color:#059669;margin-bottom:3px;\">📊 Bảng biến thiên minh họa lời giải:</div>"+renderedBlock+"</div>")
    :(tag+"<br>");

  qObj.solution=wrapHtml+String(qObj.solution||"");
  if(qObj._rawSource&&typeof qObj._rawSource==="object"){
    if(!hasBbtVisualV72(qObj._rawSource.solution||"")){
      qObj._rawSource.solution=tag+"\n"+String(qObj._rawSource.solution||"");
    }
  }
  qObj._bankEditedTs=Date.now();
  return true;
}

/* =========================================================================
   1. RÀNG BUỘC CỨNG VÀO PROMPT AI KHI SINH / SỬA / GIẢI CÂU ĐẠO HÀM
   ========================================================================= */
function installAiBbtPromptEnforcementV72(){
  if(typeof global.callGeminiJsonObject==="function"&&!global.callGeminiJsonObject._v72BbtWrapped){
    const origCallObj=global.callGeminiJsonObject;
    const wrappedCallObj=function(promptText,apiKey){
      let p=String(promptText||"");
      const needBbt=/(T12_C1|đồng\s*biến|nghịch\s*biến|cực\s*đại|cực\s*tiểu|cực\s*trị|giá\s*trị\s*lớn\s*nhất|giá\s*trị\s*nhỏ\s*nhất|chi\s*phí\s*trung\s*bình|lợi\s*nhuận\s*lớn\s*nhất|tối\s*ưu|đạo\s*hàm)/i.test(p);
      if(needBbt&&p.indexOf("RÀNG BUỘC BẢNG BIẾN THIÊN")===-1&&p.indexOf("NHIỆM VỤ DUY NHẤT")===-1){
        p=p+BBT_ENFORCE_PROMPT_CLAUSE;
      }
      return origCallObj.call(this,p,apiKey);
    };
    wrappedCallObj._v72BbtWrapped=true;
    global.callGeminiJsonObject=wrappedCallObj;
  }

  if(typeof global.callGeminiApi==="function"&&!global.callGeminiApi._v72BbtWrapped){
    const origCallApi=global.callGeminiApi;
    const wrappedCallApi=function(promptText){
      const args=Array.prototype.slice.call(arguments);
      let p=String(args[0]||"");
      const needBbt=/(T12_C1|đồng\s*biến|nghịch\s*biến|cực\s*đại|cực\s*tiểu|cực\s*trị|giá\s*trị\s*lớn\s*nhất|giá\s*trị\s*nhỏ\s*nhất|tối\s*ưu|đạo\s*hàm)/i.test(p);
      if(needBbt&&p.indexOf("RÀNG BUỘC BẢNG BIẾN THIÊN")===-1){
        args[0]=p+BBT_ENFORCE_PROMPT_CLAUSE;
      }
      return origCallApi.apply(this,args);
    };
    wrappedCallApi._v72BbtWrapped=true;
    global.callGeminiApi=wrappedCallApi;
  }
}

/* =========================================================================
   2. CÔNG CỤ 1 CHẠM: BỔ SUNG BBT THIẾU CHO ĐỀ THI & NGÂN HÀNG
   ========================================================================= */
function supplementMissingBbtInExamV72(examId){
  const eid=examId||(document.getElementById("eem-exam-id")&&document.getElementById("eem-exam-id").value)||"";
  if(!eid){alert("Không tìm thấy mã đề thi đang mở.");return;}
  const ex=(typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[]).find(function(e){return e&&e.id===eid;});
  if(!ex){alert("Không tìm thấy dữ liệu đề thi.");return;}
  const qs=typeof global.getQuestionsForExamEditor==="function"?global.getQuestionsForExamEditor(ex):[];
  if(!Array.isArray(qs)||!qs.length){alert("Đề thi này chưa có câu hỏi cố định.");return;}

  let added=0,missingNeedAi=0;
  const details=[];
  const updated=qs.map(function(q,idx){
    const copy=Object.assign({},q);
    if(isDerivativeBbtQuestionV72(copy)&&!hasBbtVisualV72(copy.solution||"")){
      if(attachBbtToQuestionSolutionV72(copy)){
        added++;
        details.push("• Câu "+(idx+1)+": đã bổ sung Bảng biến thiên trong lời giải");
      }else{
        missingNeedAi++;
        details.push("• Câu "+(idx+1)+": hàm đặc biệt (thầy bấm Sửa câu → 📐 Vẽ hình Lời giải)");
      }
    }
    return copy;
  });

  if(added>0){
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const pools=global.otapReadJson("AI_CLONED_EXAM_POOLS",{});
      pools[eid]=updated;
      global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
    }
    if(global.PUBLISHED_EXAM_POOLS&&Array.isArray(global.PUBLISHED_EXAM_POOLS[eid])){
      global.PUBLISHED_EXAM_POOLS[eid]=updated;
    }
    if(typeof global.openExamEditorModal==="function")global.openExamEditorModal(eid);
    alert("✅ Đã tự động bổ sung "+added+" Bảng biến thiên (BBT) vào lời giải các câu Ứng dụng đạo hàm!"
      +(missingNeedAi>0?"\n⚠️ Còn "+missingNeedAi+" câu hàm đặc biệt cần bấm 📐 Vẽ hình Lời giải trong Sửa câu.":"")
      +"\n\n"+details.slice(0,12).join("\n"));
  }else if(missingNeedAi>0){
    alert("⚠️ Có "+missingNeedAi+" câu Ứng dụng đạo hàm thiếu BBT nhưng hàm số dạng đặc biệt.\nThầy bấm vào từng câu → Sửa câu → chọn '📊 Bảng biến thiên / Đồ thị' → bấm '📐 Vẽ hình Lời giải' nhé!\n\n"+details.slice(0,10).join("\n"));
  }else{
    alert("✅ Tất cả các câu Ứng dụng đạo hàm trong đề này đều đã có Bảng biến thiên trong lời giải!");
  }
}

function supplementMissingBbtInBankV72(grade){
  const g=String(grade||global.selectedFolderGrade||"12");
  const allQs=Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[];
  const targets=allQs.filter(function(q){
    return q&&String(q.grade)===g&&isDerivativeBbtQuestionV72(q)&&!hasBbtVisualV72(q.solution||"");
  });
  if(!targets.length){
    alert("✅ Ngân hàng Toán "+g+": tất cả câu Ứng dụng đạo hàm đã có đầy đủ Bảng biến thiên!");
    return;
  }
  if(!confirm("📊 Tìm thấy "+targets.length+" câu Ứng dụng đạo hàm (Toán "+g+") chưa có Bảng biến thiên trong lời giải.\n\nBấm OK để tự động vẽ & bổ sung Bảng biến thiên chuẩn (0ms • 0đ API) vào lời giải ngay!"))return;

  let added=0;
  const changedIds=new Set();
  targets.forEach(function(q){
    if(attachBbtToQuestionSolutionV72(q)){
      added++;
      if(q.id)changedIds.add(String(q.id));
    }
  });

  if(added>0){
    try{
      if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
        const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
        const byId=new Map(allQs.map(function(x){return [String(x.id),x];}));
        let hit=false;
        for(let i=0;i<saved.length;i++){
          if(saved[i]&&changedIds.has(String(saved[i].id))){
            saved[i]=byId.get(String(saved[i].id));
            hit=true;
          }
        }
        if(hit)global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
      }
    }catch(_){}
    if(typeof global.renderQuestionBankTreePanel==="function")global.renderQuestionBankTreePanel();
  }
  alert("✅ Đã tự động bổ sung "+added+" / "+targets.length+" Bảng biến thiên vào lời giải Ngân hàng Toán "+g+"!"
    +(added<targets.length?("\nℹ️ Còn "+(targets.length-added)+" câu hàm đặc biệt thầy có thể bấm ✏️ Sửa → 📐 Vẽ hình Lời giải."):""));
}

/* =========================================================================
   3. GẮN NÚT "📊 Bổ sung BBT thiếu" VÀO SỬA ĐỀ & TAB NGÂN HÀNG
   ========================================================================= */
function mountBbtButtonsV72(){
  // 1. Trong Sửa đề (ngay cạnh nút 🎨 Bổ sung hình)
  const suppBtn=document.getElementById("btn-eem-supplement-diagrams");
  if(suppBtn&&suppBtn.parentNode&&!document.getElementById("v72-btn-eem-bbt")){
    const btn=document.createElement("button");
    btn.id="v72-btn-eem-bbt";
    btn.type="button";
    btn.className="btn btn-sm";
    btn.style.cssText="background:#059669;color:#fff;font-weight:700;";
    btn.textContent="📊 Bổ sung BBT";
    btn.title="Quét & tự động bổ sung Bảng biến thiên vào lời giải các câu Ứng dụng đạo hàm còn thiếu";
    btn.onclick=function(){supplementMissingBbtInExamV72();};
    suppBtn.parentNode.insertBefore(btn,suppBtn.nextSibling);
  }

  // 2. Trong tab Ngân hàng
  const bankPanel=document.getElementById("panel-bank");
  if(bankPanel&&!bankPanel.classList.contains("hidden")){
    const actions=bankPanel.querySelector(".panel-actions");
    if(actions&&!document.getElementById("v72-btn-bank-bbt")){
      const btn=document.createElement("button");
      btn.id="v72-btn-bank-bbt";
      btn.type="button";
      btn.className="btn btn-sm";
      btn.style.cssText="background:#059669;color:#fff;font-weight:700;";
      btn.textContent="📊 Bổ sung BBT thiếu";
      btn.title="Tự động vẽ & gắn Bảng biến thiên vào lời giải các câu Ứng dụng đạo hàm còn thiếu";
      btn.onclick=function(){supplementMissingBbtInBankV72(global.selectedFolderGrade||"12");};
      actions.appendChild(btn);
    }
  }

  // 3. Trong trang Quản trị -> mục 3. QUẢN LÝ CÂU HỎI (ngay cạnh nút Đặt lại nhãn & đồng bộ / Xuất .js)
  const admPanel=document.getElementById("view-admin-panel");
  if(admPanel&&!document.getElementById("v75-btn-adm-bbt")){
    const anchorBtn=admPanel.querySelector("button[onclick*='resetAndSyncBankLabelsSitewide']")||admPanel.querySelector("button[onclick*='exportQuestionBankJsCode']");
    if(anchorBtn&&anchorBtn.parentNode){
      const btnBbt=document.createElement("button");
      btnBbt.id="v75-btn-adm-bbt";
      btnBbt.type="button";
      btnBbt.className="btn btn-sm";
      btnBbt.style.cssText="background:#059669;color:#fff;font-weight:700;";
      btnBbt.textContent="📊 Bổ sung BBT thiếu";
      btnBbt.title="Quét & tự động bổ sung Bảng biến thiên cho các câu Ứng dụng đạo hàm còn thiếu";
      btnBbt.onclick=function(){
        const gSel=document.getElementById("adm-q-grade");
        const gVal=(gSel&&gSel.value&&gSel.value!=="ALL")?gSel.value:"12";
        supplementMissingBbtInBankV72(gVal);
      };
      anchorBtn.parentNode.insertBefore(btnBbt,anchorBtn.nextSibling);
    }
  }
}

function installV72Hooks(){
  installAiBbtPromptEnforcementV72();

  if(typeof global.openAdminManagementView==="function"&&!global.openAdminManagementView._v75Wrapped){
    const origOpenAdm=global.openAdminManagementView;
    const wrappedOpenAdm=function(){
      const r=origOpenAdm.apply(this,arguments);
      setTimeout(mountBbtButtonsV72,60);
      return r;
    };
    wrappedOpenAdm._v75Wrapped=true;
    global.openAdminManagementView=wrappedOpenAdm;
  }

  if(typeof global.openExamEditorModal==="function"&&!global.openExamEditorModal._v72Wrapped){
    const origOpenEem=global.openExamEditorModal;
    const wrappedOpenEem=function(){
      const r=origOpenEem.apply(this,arguments);
      setTimeout(mountBbtButtonsV72,40);
      return r;
    };
    wrappedOpenEem._v72Wrapped=true;
    global.openExamEditorModal=wrappedOpenEem;
  }

  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v72Wrapped){
    const origRenderBank=global.renderQuestionBankTreePanel;
    const wrappedRenderBank=function(){
      const r=origRenderBank.apply(this,arguments);
      setTimeout(mountBbtButtonsV72,30);
      return r;
    };
    wrappedRenderBank._v72Wrapped=true;
    global.renderQuestionBankTreePanel=wrappedRenderBank;
  }

  // Tự động nâng cấp nút 🎨 Bổ sung hình hiện có để đồng thời bổ sung BBT cho câu đạo hàm thiếu BBT
  if(typeof global.otapAuditAndSupplementMissingDiagrams==="function"&&!global.otapAuditAndSupplementMissingDiagrams._v72BbtWrapped){
    const origAudit=global.otapAuditAndSupplementMissingDiagrams;
    const wrappedAudit=async function(examId){
      const r=await origAudit.apply(this,arguments);
      try{
        if(examId&&global.PUBLISHED_EXAM_POOLS&&Array.isArray(global.PUBLISHED_EXAM_POOLS[examId])){
          const qs=global.PUBLISHED_EXAM_POOLS[examId];
          let bbtAdded=0;
          qs.forEach(function(q){
            if(attachBbtToQuestionSolutionV72(q))bbtAdded++;
          });
          if(bbtAdded>0&&typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
            const pools=global.otapReadJson("AI_CLONED_EXAM_POOLS",{});
            pools[examId]=qs;
            global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
          }
        }
      }catch(_){}
      return r;
    };
    wrappedAudit._v72BbtWrapped=true;
    global.otapAuditAndSupplementMissingDiagrams=wrappedAudit;
  }
}

installV72Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV72Hooks();
    mountBbtButtonsV72();
  });
}else{
  mountBbtButtonsV72();
}

global.OTAP_V72={
  version:"72.0-enforce-bbt-derivatives",
  supplementExamBbt:supplementMissingBbtInExamV72,
  supplementBankBbt:supplementMissingBbtInBankV72,
  buildBbtSpec:buildSmartBbtSpecForDerivativeV72
};
})(window);
