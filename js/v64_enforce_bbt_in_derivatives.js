(function(global){
"use strict";

/* =========================================================================
   V76 — BỔ SUNG BBT HÀNG LOẠT SIÊU TỐC (KHÔNG PHẢI DÒ TỪNG CÂU) + GOM GỌN NÚT
   1. Ràng buộc CỨNG prompt AI sinh/sửa/giải câu Ứng dụng đạo hàm phải kèm BBT.
   2. Hộp công cụ "📊 Bổ sung BBT hàng loạt" (3 chế độ không cần dò từng câu):
      • Tầng 1 (0ms • 0đ API): 1 chạm tự vẽ & gắn BBT cho hàng trăm câu + đồng bộ
        sang cả Ngân hàng lẫn toàn bộ Đề thi.
      • Tầng 2 (0đ Gemini Pro Web): Copy Prompt 1 chạm cho lô 15 câu hàm đặc biệt
        còn sót → dán JSON trả về → áp dụng đồng loạt vào Ngân hàng & Đề thi.
      • Tầng 3 (Tự động bằng Gemini API): tự chạy theo lô 6 câu/lần cho đến hết.
   3. Gom gọn thanh công cụ tab Ngân hàng từ 7 nút dài thành đúng 3 nút gọn đẹp:
      [📂 Mở tất cả] [📊 Bổ sung BBT] [⚙️ Công cụ ▾]
   ========================================================================= */

const BBT_ENFORCE_PROMPT_CLAUSE=
  "\n[RÀNG BUỘC BẢNG BIẾN THIÊN & ĐỒ HỌA CHỐNG LỘ ĐÁP ÁN — V77]:\n"
  +"1. Đối với MỌI câu thuộc Chương Ứng dụng đạo hàm (T12_C1) hoặc câu tìm khoảng đơn điệu, cực trị, GTLN/GTNN, bài toán tối ưu: "
  +"trường \"solution\" BẮT BUỘC phải kèm đúng 1 thẻ Bảng biến thiên [DIAGRAM:{\"diagramType\":\"variation\",\"x\":[...],\"yp\":[...],\"y\":[...],\"yPos\":[...]}] khớp 100% nghiệm y'=0, dấu y' và chiều mũi tên.\n"
  +"2. TUYỆT ĐỐI KHÔNG dùng đạo hàm cấp 2 (y'') để kết luận cực trị — theo GDPT 2018 (Kết nối tri thức) luôn xét dấu y' qua Bảng biến thiên.\n"
  +"3. CHỐNG LỘ ĐÁP ÁN Ở ĐỀ BÀI: Nếu đề bài ĐÃ CHO SẴN công thức hàm số (VD: y = ..., C(x) = ...) và hỏi tìm tiệm cận / cực trị / GTLN-GTNN ở mức TH–VD thì KHÔNG vẽ đồ thị hay BBT ghi sẵn số tiệm cận/cực trị vào ĐỀ BÀI (tránh biến câu TH thành NB nhìn hình đọc đáp án); chỉ đặt BBT/đồ thị trong LỜI GIẢI.\n";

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
  const r=Math.round(v*1000)/1000;
  if(Math.abs(r)<1e-9)return "0";
  if(Number.isInteger(r))return String(r);
  // Ưu tiên hiển thị phân số gọn mẫu 2, 3, 4, 6 (VD: 19/3)
  const dens=[2,3,4,6];
  for(let i=0;i<dens.length;i++){
    const d=dens[i];
    const num=Math.round(r*d);
    if(Math.abs(r-num/d)<1e-3){
      return num+"/"+d;
    }
  }
  return String(Math.round(r*100)/100).replace(".",",");
}

function normalizeFractionsInPolyV77(rawStr){
  // Chuyển \frac{a}{b} hoặc HTML phân số thành số thập phân trước khi tách hệ số đa thức
  let s=String(rawStr||"")
    .replace(/\\frac\{\s*([+-]?\d+(?:[.,]\d+)?)\s*\}\{\s*([+-]?\d+(?:[.,]\d+)?)\s*\}/gi,function(_,n,d){
      const nv=parseFloat(n.replace(",",".")),dv=parseFloat(d.replace(",","."));
      return (isFinite(nv)&&isFinite(dv)&&dv!==0)?String(nv/dv):"0";
    })
    .replace(/([+-]?\d+)\s*\/\s*(\d+)(?=\s*x)/gi,function(_,n,d){
      const nv=parseFloat(n),dv=parseFloat(d);
      return (isFinite(nv)&&isFinite(dv)&&dv!==0)?String(nv/dv):"0";
    });
  return s;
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
  const mBr=s.match(/[\[\(]\s*(-?\d+(?:\.\d+)?)\s*;\s*(-?\d+(?:\.\d+)?)\s*[\]\)]/);
  if(mBr){
    const a=parseFloat(mBr[1]),b=parseFloat(mBr[2]);
    if(isFinite(a)&&isFinite(b)&&a<b)return {left:a,right:b,leftStr:fmtBbtValV72(a),rightStr:fmtBbtValV72(b)};
  }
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

  // 1. Phân thức bậc 1/1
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

  // 2. Đa thức bậc 3, bậc 4 trùng phương, bậc 2 (hỗ trợ cả hệ số phân số như \frac{1}{3}x^3!)
  const rawMathSource=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"")
    .replace(/<span[^>]*class="mt-frac"[^>]*><span>([\s\S]*?)<\/span><span>([\s\S]*?)<\/span><\/span>/gi,function(_,n,d){
      const nc=stripHtmlV72(n).replace(/\s+/g,""),dc=stripHtmlV72(d).replace(/\s+/g,"");
      return "\\frac{"+nc+"}{"+dc+"}";
    });
  const polyScanText=normalizeFractionsInPolyV77(
    stripHtmlV72(rawMathSource).replace(/\$|\\\(|\\\)/g,"").replace(/\\cdot/g,"*").replace(/−/g,"-")
  )+" "+normalizeFractionsInPolyV77(cleanAll);
  const mPoly=polyScanText.match(/(?:y|f\(x\)|P\(x\)|R\(x\)|L\(x\)|V\(x\)|S\(x\))\s*=\s*([+-]?[0-9.,x\^\+\-\s]+)/i);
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
      const yPos=[];
      for(let i=0;i<xNodes.length;i++){
        if(i===0)yPos.push(ypArr[0]==="+"?"low":"high");
        else if(i===xNodes.length-1)yPos.push(ypArr[ypArr.length-1]==="+"?"high":"low");
        else{
          const leftSgn=ypArr[(i-1)*2],rightSgn=ypArr[i*2];
          if(leftSgn==="+"&&rightSgn==="-")yPos.push("high");
          else if(leftSgn==="-"&&rightSgn==="+")yPos.push("low");
          else yPos.push("mid");
        }
      }
      return {diagramType:"variation",x:xLabels,yp:ypArr,y:yLabels,yPos:yPos};
    }
  }

  // 3. Suy luận BBT từ điểm cực trị DUY NHẤT cho bài tối ưu GTLN / GTNN trên [a; b] hoặc (0; +∞)
  //    CẤM dùng fallback 1 nghiệm nếu đề/lời giải nhắc cả cực đại lẫn cực tiểu hoặc có từ 2 nghiệm x = ... trở lên!
  const allXRoots=solPlain.match(/\b[xt]\s*=\s*-?\d+(?:[.,]\d+)?/g)||[];
  const uniqXRoots=new Set(allXRoots.map(function(s){return s.replace(/\s+/g,"");}));
  const mentionsBothExtrema=/cực\s*đại/i.test(qPlain+" "+solPlain)&&/cực\s*tiểu/i.test(qPlain+" "+solPlain);
  const asksExpression=/giá\s*trị\s*của\s*biểu\s*thức|P\s*=/i.test(qPlain);
  if(uniqXRoots.size===1&&!mentionsBothExtrema&&!asksExpression){
    const mRoot=solPlain.match(/(?:nghiệm[^0-9-]{0,35}|tại|đạt[^0-9-]{0,25})\s*[a-z]\s*=\s*(-?\d+(?:[.,]\d+)?)/i)
      ||solPlain.match(/\b[xt]\s*=\s*(-?\d+(?:[.,]\d+)?)\b/);
    if(mRoot){
      const x0=parseFloat(mRoot[1].replace(",","."));
      if(isFinite(x0)&&x0>dom.left&&x0<dom.right){
        const isMin=/nhỏ\s*nhất|tối\s*thiểu|cực\s*tiểu|ít\s*nhất|thấp\s*nhất/i.test(qPlain+" "+solPlain);
        const isMax=/lớn\s*nhất|tối\s*đa|cực\s*đại|nhiều\s*nhất|cao\s*nhất/i.test(qPlain+" "+solPlain);
        let y0Str=isMin?"y_min":"y_max";
        if(qObj.type==="short"&&qObj.answer)y0Str=String(qObj.answer).trim();
        if(isMin&&!isMax){
          return {diagramType:"variation",x:[dom.leftStr,fmtBbtValV72(x0),dom.rightStr],yp:["-","0","+"],y:[dom.left===-Infinity?"+∞":"f("+dom.leftStr+")",y0Str,dom.right===Infinity?"+∞":"f("+dom.rightStr+")"],yPos:["high","low","high"]};
        }
        if(isMax&&!isMin){
          return {diagramType:"variation",x:[dom.leftStr,fmtBbtValV72(x0),dom.rightStr],yp:["+","0","-"],y:[dom.left===-Infinity?"-∞":"f("+dom.leftStr+")",y0Str,dom.right===Infinity?"-∞":"f("+dom.rightStr+")"],yPos:["low","high","low"]};
        }
      }
    }
  }
  return null;
}

function applyBbtSpecToQuestionObjV76(qObj,spec){
  if(!qObj||!spec||spec.diagramType!=="variation")return false;
  if(hasBbtVisualV72(qObj.solution||""))return false;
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

function attachBbtToQuestionSolutionV72(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  if(!isDerivativeBbtQuestionV72(qObj))return false;
  if(hasBbtVisualV72(qObj.solution||""))return false;
  const spec=buildSmartBbtSpecForDerivativeV72(qObj);
  if(!spec)return false;
  return applyBbtSpecToQuestionObjV76(qObj,spec);
}

function syncBbtChangesAcrossAllStoresV76(changedMap){
  if(!changedMap||changedMap.size===0)return;
  // 1. ALL_QUESTIONS
  if(Array.isArray(global.ALL_QUESTIONS)){
    global.ALL_QUESTIONS.forEach(function(q){
      if(q&&q.id&&changedMap.has(String(q.id))&&!hasBbtVisualV72(q.solution||"")){
        applyBbtSpecToQuestionObjV76(q,changedMap.get(String(q.id)));
      }
    });
  }
  // 2. CUSTOM_WORD_QUESTIONS
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      let hit=false;
      saved.forEach(function(q){
        if(q&&q.id&&changedMap.has(String(q.id))&&!hasBbtVisualV72(q.solution||"")){
          if(applyBbtSpecToQuestionObjV76(q,changedMap.get(String(q.id))))hit=true;
        }
      });
      if(hit)global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
    }
  }catch(_){}
  // 3. PUBLISHED_EXAM_POOLS + AI_CLONED_EXAM_POOLS
  try{
    const pools=global.PUBLISHED_EXAM_POOLS||{};
    const localPools=(typeof global.otapReadJson==="function")?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
    let localHit=false;
    Object.keys(pools).forEach(function(eid){
      const arr=pools[eid];
      if(!Array.isArray(arr))return;
      let exHit=false;
      arr.forEach(function(q){
        if(q&&q.id&&changedMap.has(String(q.id))&&!hasBbtVisualV72(q.solution||"")){
          if(applyBbtSpecToQuestionObjV76(q,changedMap.get(String(q.id))))exHit=true;
        }
      });
      if(exHit){localPools[eid]=arr;localHit=true;}
    });
    if(localHit&&typeof global.otapWriteJson==="function"){
      global.otapWriteJson("AI_CLONED_EXAM_POOLS",localPools);
    }
  }catch(_){}
}

/* =========================================================================
   HỘP CÔNG CỤ BỔ SUNG BBT HÀNG LOẠT (KHÔNG CẦN DÒ TỪNG CÂU)
   ========================================================================= */
function collectAllMissingBbtQuestionsV76(gradeFilter){
  const gStr=String(gradeFilter||"ALL");
  const out=[];
  const seen=new Set();

  function inspect(q){
    if(!q||typeof q!=="object"||!q.id)return;
    if(gStr!=="ALL"&&String(q.grade||"")!==gStr)return;
    const id=String(q.id);
    if(seen.has(id))return;
    if(isDerivativeBbtQuestionV72(q)&&!hasBbtVisualV72(q.solution||"")){
      seen.add(id);
      out.push(q);
    }
  }

  (global.ALL_QUESTIONS||[]).forEach(inspect);
  const pools=global.PUBLISHED_EXAM_POOLS||{};
  Object.keys(pools).forEach(function(eid){
    (pools[eid]||[]).forEach(inspect);
  });
  return out;
}

function openBatchBbtHubModalV76(gradeFilter){
  const g=String(gradeFilter||global.selectedFolderGrade||"12");
  let modal=document.getElementById("v76-batch-bbt-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v76-batch-bbt-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1390";
    modal.onclick=function(ev){if(ev.target===modal)modal.classList.add("hidden");};
    modal.innerHTML=
      "<div class='modal-box' style='max-width:780px;width:96vw;max-height:88vh;overflow-y:auto;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;'>"
          +"<h3 style='margin:0;color:#065f46;font-size:1.02rem;'>📊 BỔ SUNG BẢNG BIẾN THIÊN (BBT) HÀNG LOẠT — KHÔNG CẦN DÒ TỪNG CÂU</h3>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v76-batch-bbt-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
        +"<div id='v76-bbt-summary' style='padding:10px 12px;border-radius:8px;background:#f0fdf4;border:1px solid #86efac;font-size:0.85rem;color:#14532d;margin-bottom:12px;'></div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;'>"
          +"<button type='button' id='v76-btn-auto-0ms' class='btn btn-success btn-sm' onclick='window.OTAP_V72.runInstantBatch0ms()'>⚡ 1. Tự động vẽ BBT tức thì (0ms • 0đ API)</button>"
          +"<button type='button' id='v76-btn-copy-gpro' class='btn btn-sm' style='background:#0284c7;color:#fff;font-weight:700;' onclick='window.OTAP_V72.copyGeminiProBatchPrompt()'>📋 2. Copy Prompt 15 câu còn sót (Gemini Pro 0đ)</button>"
          +"<button type='button' id='v76-btn-ai-auto' class='btn btn-sm' style='background:#7c3aed;color:#fff;font-weight:700;' onclick='window.OTAP_V72.runAiBatchRemaining()'>🤖 3. Chạy AI tự động (theo lô)</button>"
          +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#dc2626;color:#b91c1c;font-weight:700;' onclick='window.OTAP_V72.cleanSpoilerGraphsInStems()'>🧹 4. Gỡ đồ thị lộ đáp án ở Đề (TH/VD)</button>"
        +"</div>"
        +"<div id='v76-bbt-progress' style='font-size:0.82rem;font-weight:600;color:#0369a1;margin-bottom:8px;'></div>"
        +"<div style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px;'>"
          +"<div style='font-size:0.8rem;font-weight:700;color:#334155;margin-bottom:5px;'>📥 Dán JSON BBT trả về từ Gemini Pro (0đ) để gắn đồng loạt vào Ngân hàng &amp; Đề thi:</div>"
          +"<textarea id='v76-gpro-json-input' rows='4' placeholder='Bấm nút 2 (Copy Prompt) → dán sang Gemini Pro web → dán mảng JSON [{\"id\":\"...\",\"variation\":{...}}, ...] vào đây rồi bấm Áp dụng...' style='width:100%;font-family:monospace;font-size:0.78rem;padding:8px;border:1px solid #94a3b8;border-radius:6px;'></textarea>"
          +"<div style='display:flex;justify-content:flex-end;margin-top:6px;'>"
            +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V72.applyGeminiProBatchJson()'>✅ Áp dụng BBT hàng loạt</button>"
          +"</div>"
        +"</div>"
      +"</div>";
    document.body.appendChild(modal);
  }
  modal.dataset.grade=g;
  modal.classList.remove("hidden");
  refreshBatchBbtHubSummaryV76();
}

function refreshBatchBbtHubSummaryV76(){
  const modal=document.getElementById("v76-batch-bbt-modal");
  const sumEl=document.getElementById("v76-bbt-summary");
  if(!modal||!sumEl)return;
  const g=modal.dataset.grade||"12";
  const missing=collectAllMissingBbtQuestionsV76(g);
  const autoReady=missing.filter(function(q){return Boolean(buildSmartBbtSpecForDerivativeV72(q));}).length;
  const needAi=missing.length-autoReady;
  global._v76MissingBbtList=missing;

  if(missing.length===0){
    sumEl.innerHTML="🎉 <b>Tuyệt vời!</b> Toàn bộ câu Ứng dụng đạo hàm (Toán "+g+" — cả Ngân hàng &amp; Đề thi) đều đã có đầy đủ Bảng biến thiên trong lời giải!";
  }else{
    sumEl.innerHTML="Phát hiện <b>"+missing.length+" câu Ứng dụng đạo hàm (Toán "+g+")</b> chưa có Bảng biến thiên trong lời giải:<br>"
      +"• <b>"+autoReady+" câu</b> tự vẽ tức thì <b>0ms • 0đ API</b> (bấm nút 1).<br>"
      +"• <b>"+needAi+" câu</b> hàm đặc biệt có thể xử lý hàng loạt <b>15 câu/lần bằng Gemini Pro 0đ</b> (nút 2) hoặc <b>chạy AI tự động theo lô</b> (nút 3) — <b>không cần dò từng câu!</b>";
  }
}

function runInstantBatch0msV76(){
  const modal=document.getElementById("v76-batch-bbt-modal");
  const progEl=document.getElementById("v76-bbt-progress");
  const g=(modal&&modal.dataset.grade)||global.selectedFolderGrade||"12";
  const missing=collectAllMissingBbtQuestionsV76(g);
  const changedMap=new Map();
  missing.forEach(function(q){
    const spec=buildSmartBbtSpecForDerivativeV72(q);
    if(spec&&applyBbtSpecToQuestionObjV76(q,spec)){
      changedMap.set(String(q.id),spec);
    }
  });
  syncBbtChangesAcrossAllStoresV76(changedMap);
  refreshBatchBbtHubSummaryV76();
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
  if(progEl){
    progEl.style.color="#065f46";
    progEl.textContent="✅ Đã tự động vẽ & đồng bộ "+changedMap.size+" Bảng biến thiên (0ms • 0đ API) vào cả Ngân hàng & Đề thi!";
  }
}

function copyGeminiProBatchPromptV76(){
  const modal=document.getElementById("v76-batch-bbt-modal");
  const progEl=document.getElementById("v76-bbt-progress");
  const g=(modal&&modal.dataset.grade)||"12";
  const missing=collectAllMissingBbtQuestionsV76(g).slice(0,15);
  if(!missing.length){
    alert("✅ Không còn câu nào thiếu Bảng biến thiên!");
    return;
  }
  const compactItems=missing.map(function(q){
    return {
      id:q.id,
      q:stripHtmlV72(q.q||"").slice(0,320),
      solution:stripHtmlV72(q.solution||"").slice(0,360)
    };
  });
  const prompt=
    "NHIỆM VỤ BỔ SUNG BẢNG BIẾN THIÊN (BBT) HÀNG LOẠT CHO "+compactItems.length+" CÂU TOÁN "+g+":\n"
    +"Với mỗi câu bên dưới, hãy tạo đúng 1 đối tượng JSON Bảng biến thiên khớp 100% miền xác định, nghiệm y'=0, dấu y' và chiều mũi tên tăng/giảm.\n"
    +"CHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON HỢP LỆ:\n"
    +"[{\"id\":\"...\",\"variation\":{\"diagramType\":\"variation\",\"x\":[\"-∞\",\"-1\",\"1\",\"+∞\"],\"yp\":[\"+\",\"0\",\"-\",\"0\",\"+\"],\"y\":[\"-∞\",\"4\",\"0\",\"+∞\"],\"yPos\":[\"low\",\"high\",\"low\",\"high\"]}}, ...]\n\n"
    +"DANH SÁCH CÂU:\n"+JSON.stringify(compactItems);

  if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function"){
    navigator.clipboard.writeText(prompt).then(function(){
      if(progEl){
        progEl.style.color="#0369a1";
        progEl.textContent="📋 Đã sao chép Prompt cho "+compactItems.length+" câu thiếu BBT! Thầy dán sang Gemini Pro (0đ) rồi dán mảng JSON trả về vào ô bên dưới.";
      }
    },function(){prompt("Ctrl+C để sao chép:",prompt);});
  }else{
    window.prompt("Ctrl+C để sao chép:",prompt);
  }
}

function applyGeminiProBatchJsonV76(){
  const inp=document.getElementById("v76-gpro-json-input");
  const progEl=document.getElementById("v76-bbt-progress");
  const raw=(inp&&inp.value||"").trim();
  if(!raw){alert("Thầy hãy dán mảng JSON trả về từ Gemini Pro trước.");return;}
  try{
    const cleaned=raw.replace(/^```json\s*/i,"").replace(/^```\s*/i,"").replace(/```$/i,"").trim();
    const mArr=cleaned.match(/\[[\s\S]*\]/);
    if(!mArr)throw new Error("Không tìm thấy mảng JSON [...] hợp lệ.");
    const arr=JSON.parse(mArr[0]);
    if(!Array.isArray(arr)||!arr.length)throw new Error("Mảng JSON trống.");
    const changedMap=new Map();
    arr.forEach(function(item){
      if(!item||!item.id)return;
      const spec=item.variation||item.diagram||item;
      if(spec&&spec.diagramType==="variation"&&Array.isArray(spec.x)&&Array.isArray(spec.yp)){
        changedMap.set(String(item.id),spec);
      }
    });
    syncBbtChangesAcrossAllStoresV76(changedMap);
    if(inp)inp.value="";
    refreshBatchBbtHubSummaryV76();
    if(progEl){
      progEl.style.color="#065f46";
      progEl.textContent="✅ Đã gắn thành công "+changedMap.size+" Bảng biến thiên vào cả Ngân hàng & toàn bộ Đề thi!";
    }
  }catch(err){
    alert("❌ Lỗi đọc JSON BBT: "+(err&&err.message?err.message:String(err)));
  }
}

async function runAiBatchRemainingV76(){
  const modal=document.getElementById("v76-batch-bbt-modal");
  const progEl=document.getElementById("v76-bbt-progress");
  const btn=document.getElementById("v76-btn-ai-auto");
  const g=(modal&&modal.dataset.grade)||"12";
  const apiKey=((document.getElementById("ai-gemini-key")&&document.getElementById("ai-gemini-key").value)||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  if(!apiKey){
    alert("⚠️ Chưa có Gemini API Key. Thầy có thể dùng nút 2 (Copy Prompt → Gemini Pro 0đ) không cần API Key!");
    return;
  }
  const missing=collectAllMissingBbtQuestionsV76(g);
  if(!missing.length){alert("✅ Không còn câu nào thiếu BBT!");return;}
  if(global.OTAP_V50&&typeof global.OTAP_V50.clearStopGuard==="function")global.OTAP_V50.clearStopGuard();

  if(btn){btn.disabled=true;btn.textContent="⏳ Đang chạy AI theo lô...";}
  let totalAdded=0;
  try{
    const batchSize=6;
    const maxBatches=Math.min(Math.ceil(missing.length/batchSize),5);
    for(let b=0;b<maxBatches;b++){
      const slice=missing.slice(b*batchSize,(b+1)*batchSize);
      if(!slice.length)break;
      if(progEl){progEl.style.color="#5b21b6";progEl.textContent="🤖 Đang xử lý lô "+(b+1)+"/"+maxBatches+" ("+slice.length+" câu)...";}
      const compactItems=slice.map(function(q){
        return {id:q.id,q:stripHtmlV72(q.q||"").slice(0,280),solution:stripHtmlV72(q.solution||"").slice(0,320)};
      });
      const prompt=
        "Tạo Bảng biến thiên JSON cho "+compactItems.length+" câu Toán "+g+".\n"
        +"CHỈ TRẢ VỀ 1 OBJECT JSON: {\"items\":[{\"id\":\"...\",\"variation\":{\"diagramType\":\"variation\",\"x\":[...],\"yp\":[...],\"y\":[...],\"yPos\":[...]}}]}\n"
        +JSON.stringify(compactItems);
      const res=await global.callGeminiJsonObject(prompt,apiKey);
      const items=res&&(Array.isArray(res.items)?res.items:(Array.isArray(res)?res:[]));
      const changedMap=new Map();
      items.forEach(function(it){
        const spec=it&&(it.variation||it.diagram);
        if(it&&it.id&&spec&&spec.diagramType==="variation"){
          changedMap.set(String(it.id),spec);
        }
      });
      syncBbtChangesAcrossAllStoresV76(changedMap);
      totalAdded+=changedMap.size;
      refreshBatchBbtHubSummaryV76();
    }
    if(progEl){progEl.style.color="#065f46";progEl.textContent="✅ Đã chạy AI bổ sung xong +"+totalAdded+" Bảng biến thiên (đồng bộ cả Ngân hàng & Đề thi)!";}
  }catch(err){
    if(progEl){progEl.style.color="#dc2626";progEl.textContent="⚠️ Đã bổ sung "+totalAdded+" BBT, tạm dừng do: "+(err&&err.message?err.message:String(err));}
  }finally{
    if(btn){btn.disabled=false;btn.textContent="🤖 3. Chạy AI tự động (theo lô)";}
  }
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
      if(needBbt&&p.indexOf("RÀNG BUỘC BẢNG BIẾN THIÊN")===-1&&p.indexOf("NHIỆM VỤ DUY NHẤT")===-1&&p.indexOf("Tạo Bảng biến thiên JSON")===-1){
        p=p+BBT_ENFORCE_PROMPT_CLAUSE;
      }
      return origCallObj.call(this,p,apiKey);
    };
    wrappedCallObj._v72BbtWrapped=true;
    global.callGeminiJsonObject=wrappedCallObj;
  }
}

/* =========================================================================
   2. GOM GỌN THANH NÚT TAB NGÂN HÀNG THÀNH 3 NÚT GỌN ĐẸP + NÚT SỬA ĐỀ & QUẢN TRỊ
   ========================================================================= */
function compactBankToolbarAndMountBbtV76(){
  // A. Tab Ngân hàng: gom 7 nút thành đúng 3 nút gọn đẹp: [📂 Mở tất cả] [📊 Bổ sung BBT] [⚙️ Công cụ ▾]
  const bankPanel=document.getElementById("panel-bank");
  if(bankPanel&&!bankPanel.classList.contains("hidden")){
    const actions=bankPanel.querySelector(".panel-actions");
    if(actions&&!actions.dataset.v76Compacted){
      actions.dataset.v76Compacted="1";
      const origBtns=Array.from(actions.querySelectorAll("button"));
      const secondaryBtns=[];
      let expandBtn=null;

      origBtns.forEach(function(b){
        if(b.id==="v72-btn-bank-bbt"){b.remove();return;}
        const txt=(b.textContent||"").trim();
        if(/Mở tất cả|Thu gọn/i.test(txt)){
          expandBtn=b;
        }else if(b.style.display!=="none"){
          secondaryBtns.push(b);
        }
      });

      // Tạo nút chính "📊 Bổ sung BBT" (mở hộp bổ sung hàng loạt)
      const bbtBtn=document.createElement("button");
      bbtBtn.id="v72-btn-bank-bbt";
      bbtBtn.type="button";
      bbtBtn.className="btn btn-sm";
      bbtBtn.style.cssText="background:#059669;color:#fff;font-weight:700;";
      bbtBtn.textContent="📊 Bổ sung BBT";
      bbtBtn.onclick=function(){openBatchBbtHubModalV76(global.selectedFolderGrade||"12");};
      actions.appendChild(bbtBtn);

      // Gom các nút phụ vào 1 menu thả xuống "⚙️ Công cụ ▾" (1 dòng gọn đẹp, xổ xuống không che tiêu đề)
      if(secondaryBtns.length>0){
        const wrap=document.createElement("div");
        wrap.className="v85-bank-tools-wrap";
        wrap.style.cssText="position:relative;display:inline-flex;flex-shrink:0;";
        const toggleBtn=document.createElement("button");
        toggleBtn.type="button";
        toggleBtn.className="btn btn-outline btn-sm";
        toggleBtn.style.cssText="font-weight:700;white-space:nowrap;flex-shrink:0;display:inline-flex;align-items:center;gap:5px;padding:6px 13px;border-radius:10px;border:1.5px solid #cbd5e1;background:#fff;color:#1e293b;";
        toggleBtn.textContent="⚙️ Công cụ ▾";
        const menu=document.createElement("div");
        menu.className="v85-bank-tools-menu hidden";
        menu.style.cssText="position:absolute;left:0;top:calc(100% + 6px);min-width:255px;padding:7px;background:#fff;border:1.5px solid #cbd5e1;border-radius:12px;box-shadow:0 12px 28px rgba(15,23,42,0.16);z-index:260;display:flex;flex-direction:column;gap:5px;";
        toggleBtn.onclick=function(ev){
          ev.stopPropagation();
          menu.classList.toggle("hidden");
        };
        if(!global._v85ToolsDocClickBound){
          global._v85ToolsDocClickBound=true;
          document.addEventListener("click",function(){
            document.querySelectorAll(".v85-bank-tools-menu").forEach(function(m){m.classList.add("hidden");});
          });
        }
        secondaryBtns.forEach(function(b){
          b.style.cssText="width:100%;justify-content:flex-start;text-align:left;white-space:nowrap;background:#f8fafc;color:#1e293b;border:1px solid #e2e8f0;border-radius:8px;padding:7px 10px;font-weight:600;font-size:0.82rem;";
          menu.appendChild(b);
        });
        wrap.appendChild(toggleBtn);
        wrap.appendChild(menu);
        actions.appendChild(wrap);
      }
      if(expandBtn)actions.insertBefore(expandBtn,actions.firstChild);
    }
  }

  // B. Trong Sửa đề (ngay cạnh nút 🎨 Bổ sung hình)
  const suppBtn=document.getElementById("btn-eem-supplement-diagrams");
  if(suppBtn&&suppBtn.parentNode&&!document.getElementById("v72-btn-eem-bbt")){
    const btn=document.createElement("button");
    btn.id="v72-btn-eem-bbt";
    btn.type="button";
    btn.className="btn btn-sm";
    btn.style.cssText="background:#059669;color:#fff;font-weight:700;";
    btn.textContent="📊 Bổ sung BBT";
    btn.onclick=function(){
      const eid=(document.getElementById("eem-exam-id")&&document.getElementById("eem-exam-id").value)||"";
      const ex=(typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[]).find(function(e){return e&&e.id===eid;});
      openBatchBbtHubModalV76((ex&&ex.grade)||global.selectedFolderGrade||"12");
    };
    suppBtn.parentNode.insertBefore(btn,suppBtn.nextSibling);
  }

  // C. Trong trang Quản trị -> 3. QUẢN LÝ CÂU HỎI
  const admPanel=document.getElementById("view-admin-panel");
  if(admPanel&&!document.getElementById("v75-btn-adm-bbt")){
    const anchorBtn=admPanel.querySelector("button[onclick*='resetAndSyncBankLabelsSitewide']")||admPanel.querySelector("button[onclick*='exportQuestionBankJsCode']");
    if(anchorBtn&&anchorBtn.parentNode){
      const btnBbt=document.createElement("button");
      btnBbt.id="v75-btn-adm-bbt";
      btnBbt.type="button";
      btnBbt.className="btn btn-sm";
      btnBbt.style.cssText="background:#059669;color:#fff;font-weight:700;";
      btnBbt.textContent="📊 Bổ sung BBT";
      btnBbt.onclick=function(){
        const gSel=document.getElementById("adm-q-grade");
        const gVal=(gSel&&gSel.value&&gSel.value!=="ALL")?gSel.value:"12";
        openBatchBbtHubModalV76(gVal);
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
      setTimeout(compactBankToolbarAndMountBbtV76,60);
      return r;
    };
    wrappedOpenAdm._v75Wrapped=true;
    global.openAdminManagementView=wrappedOpenAdm;
  }

  if(typeof global.openExamEditorModal==="function"&&!global.openExamEditorModal._v72Wrapped){
    const origOpenEem=global.openExamEditorModal;
    const wrappedOpenEem=function(){
      const r=origOpenEem.apply(this,arguments);
      setTimeout(compactBankToolbarAndMountBbtV76,40);
      return r;
    };
    wrappedOpenEem._v72Wrapped=true;
    global.openExamEditorModal=wrappedOpenEem;
  }

  if(typeof global.renderQuestionBankTreePanel==="function"&&!global.renderQuestionBankTreePanel._v72Wrapped){
    const origRenderBank=global.renderQuestionBankTreePanel;
    const wrappedRenderBank=function(){
      const r=origRenderBank.apply(this,arguments);
      setTimeout(compactBankToolbarAndMountBbtV76,40);
      return r;
    };
    wrappedRenderBank._v72Wrapped=true;
    global.renderQuestionBankTreePanel=wrappedRenderBank;
  }
}

installV72Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV72Hooks();
    compactBankToolbarAndMountBbtV76();
  });
}else{
  compactBankToolbarAndMountBbtV76();
}

function isSpoilerGraphInFormulaStemV77(qObj){
  if(!qObj||typeof qObj!=="object")return false;
  const qHtml=String(qObj.q||"");
  if(!/<svg\b[^>]*svg-gr-|data-bbt-spec/i.test(qHtml))return false;
  const qPlain=stripHtmlV72(qHtml);
  // Nếu đề bài ĐÃ ghi rõ công thức hàm số tường minh và KHÔNG nói "như hình vẽ / đồ thị sau / bảng biến thiên sau"
  const hasFormula=/(?:y|f\(x\)|C\(x\)|P\(x\)|g\(x\))\s*=/.test(qPlain);
  const asksToReadPicture=/như\s*hình\s*(?:vẽ|bên)|đồ\s*thị\s*(?:như\s*hình|bên\s*dưới|sau)|bảng\s*biến\s*thiên\s*(?:như\s*hình|sau|dưới)/i.test(qPlain);
  return hasFormula&&!asksToReadPicture;
}

function cleanSpoilerGraphsInStemsV77(){
  const modal=document.getElementById("v76-batch-bbt-modal");
  const progEl=document.getElementById("v76-bbt-progress");
  const g=(modal&&modal.dataset.grade)||global.selectedFolderGrade||"12";
  const allQs=(global.ALL_QUESTIONS||[]).filter(function(q){return q&&String(q.grade)===String(g);});
  let cleaned=0;
  const stripGraphFromQ=function(q){
    if(!isSpoilerGraphInFormulaStemV77(q))return false;
    const before=String(q.q||"");
    const next=before.replace(/<div\b[^>]*class=["'][^"']*ms-svg-wrap[^"']*["'][^>]*>[\s\S]*?<\/svg>[\s\S]*?<\/div>/gi,"").trim();
    if(next!==before){
      q.q=next;
      if(q._rawSource&&q._rawSource.q){
        q._rawSource.q=String(q._rawSource.q).replace(/\[DIAGRAM\s*:[\s\S]*?\]/gi,"").trim();
      }
      q._bankEditedTs=Date.now();
      return true;
    }
    return false;
  };
  allQs.forEach(function(q){if(stripGraphFromQ(q))cleaned++;});
  const pools=global.PUBLISHED_EXAM_POOLS||{};
  Object.keys(pools).forEach(function(eid){
    (pools[eid]||[]).forEach(function(q){if(q&&String(q.grade)===String(g)&&stripGraphFromQ(q))cleaned++;});
  });
  if(typeof global.renderQuestionBankTreePanel==="function"){
    const bp=document.getElementById("panel-bank");
    if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();
  }
  if(progEl){
    progEl.style.color="#065f46";
    progEl.textContent="🧹 Đã gỡ "+cleaned+" đồ thị/BBT lộ số đáp án ra khỏi Đề bài (Toán "+g+") để giữ đúng mức độ TH/VD!";
  }
  alert("🧹 Đã gỡ "+cleaned+" đồ thị/BBT lộ đáp án (như số tiệm cận/cực trị) khỏi phần ĐỀ BÀI của các câu đã cho sẵn công thức!");
}

global.OTAP_V72={
  version:"77.0-fix-bbt-math-and-no-spoiler",
  openBatchBbtHub:openBatchBbtHubModalV76,
  runInstantBatch0ms:runInstantBatch0msV76,
  copyGeminiProBatchPrompt:copyGeminiProBatchPromptV76,
  applyGeminiProBatchJson:applyGeminiProBatchJsonV76,
  runAiBatchRemaining:runAiBatchRemainingV76,
  cleanSpoilerGraphsInStems:cleanSpoilerGraphsInStemsV77,
  buildBbtSpec:buildSmartBbtSpecForDerivativeV72
};
})(window);
