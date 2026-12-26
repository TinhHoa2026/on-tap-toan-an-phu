(function(global){
"use strict";

let _pastedFigs=[]; // [{dataUrl, target:"q"|"sol", caption:"", svgHtml:"", kb:0}]
let _lastRawText="";
let _lastPdfFile=null;

function escH(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function setStatus(htmlMsg,isErr){
  const el=document.getElementById("eq-paste-status");
  if(!el)return;
  el.style.color=isErr?"#dc2626":"#0f766e";
  el.innerHTML=htmlMsg;
}

/* --- 1. Hex & Uint8Array helpers for RTF binary extraction --- */
function hexToUint8Array(hexStr){
  const clean=String(hexStr||"").replace(/[^0-9a-fA-F]/g,"");
  const len=Math.floor(clean.length/2);
  if(len<8)return null;
  const out=new Uint8Array(len);
  for(let i=0;i<len;i++){
    out[i]=parseInt(clean.slice(i*2,i*2+2),16);
  }
  return out;
}
function uint8ToBase64(bytes){
  let bin="";
  const chunk=0x8000;
  for(let i=0;i<bytes.length;i+=chunk){
    bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+chunk));
  }
  return btoa(bin);
}

/* --- 2. Balanced-Brace RTF Extractor (Word Clipboard: MathType objdata + Standalone PNG/JPEG pict) --- */
function extractAssetsFromWordRtf(rtfStr){
  const equations=[]; // decoded LaTeX strings in document order
  const figures=[];   // {mime, dataUrl} standalone PNG/JPEG figures in document order
  if(!rtfStr||typeof rtfStr!=="string"||rtfStr.length<40)return{equations,figures};

  const n=rtfStr.length;
  // Walk RTF groups with a lightweight stack tracking `object` & `result` scopes
  const stack=[];
  let i=0;
  const readGroupSlice=(startPos)=>{
    let d=0,j=startPos;
    while(j<n){
      const c=rtfStr[j];
      if(c==="\\"){j+=2;continue;}
      if(c==="{")d++;
      else if(c==="}"){d--;if(d===0)return{slice:rtfStr.slice(startPos,j+1),end:j+1};}
      j++;
    }
    return{slice:rtfStr.slice(startPos),end:n};
  };

  while(i<n){
    const ch=rtfStr[i];
    if(ch==="\\"){i+=2;continue;}
    if(ch==="{"){
      const head=rtfStr.slice(i+1,i+42);
      const isObj=/^\\object\b/.test(head);
      const isRes=/^\\result\b/.test(head);
      const isObjData=/^\\\*\\objdata\b/.test(head);
      const isPict=/^\\pict\b/.test(head);
      const inObject=stack.some(x=>x.isObj);
      const inResult=stack.some(x=>x.isRes);

      if(isObjData){
        const grp=readGroupSlice(i);
        const body=grp.slice.replace(/^\{\\\*\\objdata\b/,"").replace(/\}$/,"");
        const bytes=hexToUint8Array(body);
        let ltx="";
        if(bytes&&typeof global.otapDecodeMathTypeOleToLatex==="function"){
          ltx=global.otapDecodeMathTypeOleToLatex(bytes)||"";
        }
        equations.push(ltx);
        i=grp.end;
        continue;
      }
      if(isPict){
        const grp=readGroupSlice(i);
        const isPng=/\\pngblip\b/.test(grp.slice.slice(0,220));
        const isJpg=/\\jpegblip\b/.test(grp.slice.slice(0,220));
        // Ignore WMF/EMF previews & ignore equation preview pict inside {\object ... {\result ...}}
        if((isPng||isJpg)&&!(inObject&&inResult)){
          // Strip nested {\*\blipuid ...} and leading control words
          const noSub=grp.slice.slice(1,-1).replace(/\{[^{}]*\}/g," ");
          const hexStart=noSub.search(/(?:^|\s)[0-9a-fA-F]{16,}/);
          if(hexStart>=0){
            const bytes=hexToUint8Array(noSub.slice(hexStart));
            if(bytes&&bytes.length>120){
              const mime=isPng?"image/png":"image/jpeg";
              figures.push({mime,dataUrl:`data:${mime};base64,${uint8ToBase64(bytes)}`});
            }
          }
        }
        i=grp.end;
        continue;
      }
      stack.push({isObj,isRes});
      i++;
      continue;
    }
    if(ch==="}"){
      if(stack.length)stack.pop();
      i++;
      continue;
    }
    i++;
  }
  return{equations,figures};
}

/* --- 3. Clean & Normalize pasted text / MathType / LaTeX / Vietnamese units --- */
function cleanPastedMathText(raw){
  let s=String(raw||"").normalize("NFC")
    .replace(/\u00A0/g," ").replace(/[\u200B\u200C\u200D\uFEFF]/g,"")
    .replace(/\\\$/g,"$") // Fix escaped \$AH\$ -> $AH$ (from Câu 3.pdf!)
    .replace(/\\text\{\s*([^}]*)\s*\}/g," $1 ")
    .replace(/\\mathrm\{\s*([^}]*)\s*\}/g," $1 ")
    .replace(/(\d)\s*\{\s*,\s*\}\s*(\d)/g,"$1,$2")
    .replace(/(\d+),\s+(\d{1,3})\b/g,"$1,$2") // Fix split decimal "187, 5" -> "187,5"
    .replace(/\b(km|m|cm)\s*\/\s*min\b/gi,"$1/phút")
    .replace(/\b(km|m)\s*\/\s*hrs?\b/gi,"$1/giờ")
    .replace(/\\left\s*([\(\[\{|.])/g,"$1").replace(/\\right\s*([\)\]\}\|.])/g,"$1")
    .replace(/\\dfrac(?![a-zA-Z])/g,"\\frac").replace(/\\tfrac(?![a-zA-Z])/g,"\\frac")
    .replace(/\\leqslant(?![a-zA-Z])/g,"\\le").replace(/\\geqslant(?![a-zA-Z])/g,"\\ge")
    .replace(/\\neq(?![a-zA-Z])/g,"\\ne").replace(/\\tg(?![a-zA-Z])/g,"\\tan")
    .replace(/\\cotg(?![a-zA-Z])/g,"\\cot")
    .replace(/[−–—]/g,"-");
  // V36: Split mid-line section markers jammed onto 1 line when copying from PDF viewers / Word tables!
  s=s.replace(/([^\n])\s+((?:Đáp\s*án|Đáp\s*số|Lời\s*giải(?:\s*chi\s*tiết)?|Hướng\s*dẫn\s*giải)\s*[:.])/gi,"$1\n$2")
     .replace(/([^\n])\s+(Hình\s*\d+[a-zA-Z]?\s*[\.:]\s*)/gi,"$1\n$2")
     .replace(/([^\n])\s+(Bảng\s*biến\s*thiên\b)/gi,"$1\n$2");
  return s.replace(/[ \t]{2,}/g," ").trim();
}

/* --- 4. Merge HTML DOM + RTF Decoded Equations + Real Figures --- */
async function mergeWordHtmlWithRtfAssets(htmlStr,rtfAssets){
  const div=document.createElement("div");
  div.innerHTML=String(htmlStr||"").replace(/<!--\[if[\s\S]*?endif\]-->/gi,"");
  const eqs=Array.isArray(rtfAssets?.equations)?rtfAssets.equations:[];
  const rtfFigs=Array.isArray(rtfAssets?.figures)?rtfAssets.figures:[];
  const imgs=Array.from(div.querySelectorAll("img"));

  let eqCursor=0,figCursor=0;
  const collectedFigs=[];

  for(const img of imgs){
    const src=img.getAttribute("src")||"";
    const wAttr=parseFloat(img.getAttribute("width")||img.style?.width||"0")||0;
    const hAttr=parseFloat(img.getAttribute("height")||img.style?.height||"0")||0;
    const altLow=String(img.getAttribute("alt")||"").toLowerCase();
    const isDataPngJpg=/^data:image\/(?:png|jpeg|jpg|webp|gif)/i.test(src);
    const isLikelyInlineEq=(eqCursor<eqs.length)&&!isDataPngJpg&&(
      /equation|mathtype|ole/i.test(altLow)||
      (hAttr>0&&hAttr<=58)||
      (wAttr>0&&wAttr<=260&&hAttr<=72)||
      (imgs.length>rtfFigs.length&&figCursor>=rtfFigs.length)
    );

    if(isLikelyInlineEq){
      const ltx=eqs[eqCursor++];
      const span=document.createTextNode(ltx?` $${ltx}$ `:" ");
      img.replaceWith(span);
      continue;
    }

    // Real figure image
    let dUrl="";
    if(isDataPngJpg){
      dUrl=src;
    }else if(figCursor<rtfFigs.length){
      dUrl=rtfFigs[figCursor++].dataUrl;
    }
    if(dUrl){
      if(typeof global.compressImageDataUrl==="function"&&dUrl.length>14000){
        try{dUrl=await global.compressImageDataUrl(dUrl,720,0.72);}catch(_){}
      }
      const fIdx=collectedFigs.length;
      collectedFigs.push({
        dataUrl:dUrl,
        target:"auto",
        caption:"",
        svgHtml:"",
        kb:Math.round((dUrl.length*0.75)/1024)
      });
      img.replaceWith(document.createTextNode(`\n[[FIG_${fIdx}]]\n`));
    }else if(eqCursor<eqs.length){
      const ltx=eqs[eqCursor++];
      img.replaceWith(document.createTextNode(ltx?` $${ltx}$ `:" "));
    }else{
      img.remove();
    }
  }

  // Append any remaining standalone RTF figures that weren't matched to an <img>
  let extraTokens="";
  while(figCursor<rtfFigs.length){
    let dUrl=rtfFigs[figCursor++].dataUrl;
    if(typeof global.compressImageDataUrl==="function"&&dUrl.length>14000){
      try{dUrl=await global.compressImageDataUrl(dUrl,720,0.72);}catch(_){}
    }
    const fIdx=collectedFigs.length;
    collectedFigs.push({dataUrl:dUrl,target:"auto",caption:"",svgHtml:"",kb:Math.round((dUrl.length*0.75)/1024)});
    extraTokens+=`\n[[FIG_${fIdx}]]\n`;
  }

  // Extract clean text preserving line breaks across blocks
  div.querySelectorAll("br").forEach(br=>br.replaceWith("\n"));
  const blockTags=new Set(["P","DIV","LI","TR","H1","H2","H3","H4"]);
  let outText="";
  const walkText=(node)=>{
    if(!node)return;
    if(node.nodeType===3){outText+=node.nodeValue||"";return;}
    if(node.nodeType!==1)return;
    const tag=node.tagName;
    if(tag==="STYLE"||tag==="SCRIPT"||tag==="META"||tag==="LINK")return;
    const isBlk=blockTags.has(tag);
    if(isBlk&&outText&&!outText.endsWith("\n"))outText+="\n";
    Array.from(node.childNodes).forEach(walkText);
    if(isBlk&&!outText.endsWith("\n"))outText+="\n";
  };
  walkText(div);
  return{text:(outText+extraTokens).trim(),figs:collectedFigs,eqDecoded:eqs.filter(Boolean).length};
}

/* --- 5. Smart Question Parser (separates Stem, Options/TF, Answer, Solution & Routes Figures!) --- */
function parsePastedQuestionText(rawText,figsList){
  const text=cleanPastedMathText(rawText);
  const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if(!lines.length)return null;
  let stemLines=[],options=[],statements=[],solutionLines=[];
  let mode="stem",explicitAns="",type="short",level="";
  const figs=Array.isArray(figsList)?figsList:_pastedFigs;

  const firstM=lines[0].match(/^(?:câu|bài)\s*\d+\s*[:.\)]?\s*(?:\[(NB|TH|VD|VDC|VDT)\]\s*)?/i);
  if(firstM){
    if(firstM[1]){
      const lv=firstM[1].toUpperCase();
      level=lv.startsWith("NB")?"NB":(lv.startsWith("TH")?"TH":"VD");
    }
    lines[0]=lines[0].slice(firstM[0].length).trim();
  }

  for(let li=0;li<lines.length;li++){
    const rawLn=lines[li];
    if(!rawLn)continue;
    if(/^(?:lời\s*giải|hướng\s*dẫn\s*giải)\s*[:.]?/i.test(rawLn)){
      mode="sol";
      const rest=rawLn.replace(/^(?:lời\s*giải(?:\s*chi\s*tiết)?|hướng\s*dẫn\s*giải)\s*[:.]?\s*/i,"").trim();
      if(rest)solutionLines.push(rest);
      continue;
    }
    if(/^(?:đáp\s*án|đáp\s*số|chọn)\s*[:.]?/i.test(rawLn)&&mode!=="sol"){
      explicitAns=rawLn.replace(/^(?:đáp\s*án|đáp\s*số|chọn)\s*[:.]?\s*/i,"").trim();
      continue;
    }
    // Check figure placeholder token & inspect adjacent caption line!
    const mFig=rawLn.match(/^\[\[FIG_(\d+)\]\]$/);
    if(mFig){
      const fi=parseInt(mFig[1],10);
      const fig=figs[fi];
      const nextLn=lines[li+1]||"";
      const isCap=/^hình\s*\d*[a-z]?[\.:]/i.test(nextLn);
      if(fig){
        if(isCap)fig.caption=nextLn;
        const capLow=(fig.caption||"").toLowerCase();
        if(/giả\s*thuy[ếệ]t|đề\s*bài|\b\d+a\b/.test(capLow))fig.target="q";
        else if(/lời\s*giải|mô\s*hình\s*hóa|tối\s*ưu|\b\d+b\b/.test(capLow))fig.target="sol";
        else fig.target=(mode==="sol"?"sol":"q");
      }
      if(fig&&fig.target==="q")stemLines.push(rawLn);
      else if(fig&&fig.target==="sol")solutionLines.push(rawLn);
      else(mode==="sol"?solutionLines:stemLines).push(rawLn);
      continue;
    }
    if(mode==="sol"){
      const mTfS=rawLn.match(/^([a-d])[\.\)]\s*(ĐÚNG|SAI)\b[:.\s]*(.*)/i);
      if(mTfS){
        const si="abcd".indexOf(mTfS[1].toLowerCase());
        if(statements[si])statements[si].correct=(mTfS[2].toUpperCase()==="ĐÚNG");
      }
      solutionLines.push(rawLn);
      continue;
    }
    if(/^[A-D][\.\)]\s*/.test(rawLn)){
      const parts=rawLn.split(/(?=(?:^|\s)[A-D][\.\)]\s)/).map(x=>x.trim()).filter(Boolean);
      parts.forEach(pt=>{
        const mO=pt.match(/^([A-D])[\.\)]\s*([\s\S]*)$/);
        if(mO)options.push(mO[2].trim());
      });
      continue;
    }
    if(/^[a-d][\.\)]\s*/.test(rawLn)){
      const mT=rawLn.match(/^([a-d])[\.\)]\s*(?:\[(NB|TH|VD|VDC|VDT)\]\s*)?([\s\S]*)$/i);
      if(mT){
        const si="abcd".indexOf(mT[1].toLowerCase());
        statements[si]={text:mT[3].trim(),correct:true,level:mT[2]?mT[2].toUpperCase():""};
      }
      continue;
    }
    stemLines.push(rawLn);
  }

  // Fallback routing if figures exist without tokens in text
  figs.forEach((fg,fi)=>{
    if(fg.target==="auto"){
      fg.target=(fi===0?"q":"sol");
    }
  });

  const solJoined=solutionLines.join("\n").trim();
  const qJoined=stemLines.join("\n").trim();
  if(statements.filter(Boolean).length>=2){
    type="tf";
    for(let i=0;i<4;i++)if(!statements[i])statements[i]={text:"",correct:false,level:""};
  }else if(options.length>=2){
    type="mcq";
    while(options.length<4)options.push("");
    if(/^[A-D]$/i.test(explicitAns))explicitAns=String("ABCD".indexOf(explicitAns.toUpperCase()));
    else if(!/^[0-3]$/.test(explicitAns))explicitAns="0";
  }else{
    const hasRubricPts=/\(\s*0[.,]25\s*(?:đ|₫|d|điểm)?\s*\)/i.test(solJoined);
    const looksEssay=hasRubricPts||/(chứng\s*minh|giải\s*phương\s*trình|tìm\s*tất\s*cả\s*các\s*giá\s*trị)/i.test(qJoined);
    type=looksEssay?"essay":"short";
    if(type==="short"&&!explicitAns&&solJoined){
      const mInf=solJoined.match(/(?:vậy|đáp\s*số|kết\s*quả)[^\d-]{0,25}(-?\d+(?:[.,]\d+)?)/i);
      if(mInf)explicitAns=mInf[1].replace(".",",");
    }
  }
  return{type,level:level||(type==="tf"?"":"VD"),q:qJoined,options,statements,answer:explicitAns,solution:solJoined};
}

function renderFigureTag(fig){
  if(!fig)return"";
  if(fig.svgHtml)return fig.svgHtml;
  if(fig.dataUrl)return`<div class="ms-fig-block" style="margin:6px auto;text-align:center;"><img src="${fig.dataUrl}" alt="${escH(fig.caption||"Hình minh họa")}" style="max-width:360px;height:auto;border-radius:8px;border:1px solid #e2e8f0;"></div>`;
  return"";
}

function applyParsedToEditModal(parsed){
  if(!parsed)return;
  const typeEl=document.getElementById("eq-type");
  const lvlEl=document.getElementById("eq-level");
  const ansEl=document.getElementById("eq-answer");
  const qEl=document.getElementById("eq-q");
  const optEl=document.getElementById("eq-options");
  const solEl=document.getElementById("eq-solution");

  if(typeEl&&parsed.type)typeEl.value=parsed.type;
  if(lvlEl&&parsed.level&&parsed.type!=="tf")lvlEl.value=parsed.level;
  if(typeof global.toggleEditQuestionFieldsByType==="function")global.toggleEditQuestionFieldsByType();

  // Replace [[FIG_k]] tokens with rendered SVG or compressed WebP <img>
  const usedFigs=new Set();
  const hydrateTokens=(str)=>String(str||"").replace(/\[\[FIG_(\d+)\]\]/g,(_,idxStr)=>{
    const fi=parseInt(idxStr,10);
    usedFigs.add(fi);
    return renderFigureTag(_pastedFigs[fi]);
  });

  let finalQ=hydrateTokens(parsed.q||"");
  let finalSol=hydrateTokens(parsed.solution||"");

  // Attach any unplaced figures to their routed target (q vs sol)
  _pastedFigs.forEach((fg,fi)=>{
    if(usedFigs.has(fi))return;
    const tag=renderFigureTag(fg);
    if(!tag)return;
    if(fg.target==="sol")finalSol=(tag+(finalSol?"\n"+finalSol:"")).trim();
    else finalQ=(finalQ?finalQ+"\n":"")+tag;
  });

  if(qEl&&finalQ)qEl.value=finalQ.trim();
  if(parsed.type==="mcq"&&optEl&&Array.isArray(parsed.options)){
    optEl.value=parsed.options.slice(0,4).join("\n");
  }
  if(parsed.type==="tf"&&Array.isArray(parsed.statements)){
    ["a","b","c","d"].forEach((ltr,i)=>{
      const st=parsed.statements[i]||{text:"",correct:true};
      const tEl=document.getElementById("eq-tf-"+ltr);
      const aEl=document.getElementById("eq-tf-"+ltr+"-ans");
      if(tEl)tEl.value=st.text||"";
      if(aEl)aEl.value=st.correct?"true":"false";
    });
  }
  if(ansEl)ansEl.value=(parsed.answer!==undefined)?String(parsed.answer):"";
  if(solEl)solEl.value=finalSol?finalSol.trim():"";
  const teachChk=document.getElementById("eq-teach-rw-exemplar");
  if(teachChk)teachChk.checked=true;
}

/* --- 6. Rich Clipboard Paste Handler (1-Click Word/HTML/RTF/Image Paste!) --- */
async function handlePasteEvent(ev){
  const cb=ev.clipboardData||global.clipboardData;
  if(!cb)return;
  const rtfData=cb.getData("text/rtf")||"";
  const htmlData=cb.getData("text/html")||"";
  const plainData=cb.getData("text/plain")||"";
  const items=Array.from(cb.items||[]);
  const imgItem=items.find(it=>it.type&&it.type.startsWith("image/"));

  // Case A: Direct screenshot / image paste (no text)
  if(imgItem&&!plainData.trim()&&!rtfData){
    ev.preventDefault();
    const f=imgItem.getAsFile();
    if(f)await loadAnyFile(f);
    return;
  }

  // Case B: Rich paste from Microsoft Word / Web (has RTF or HTML with images/MathType!)
  if(rtfData||(/<img\b/i.test(htmlData))){
    ev.preventDefault();
    setStatus("⏳ Đang giải mã trực tiếp công thức MathType & bóc ảnh Đề/Lời giải từ Clipboard...");
    const rtfAssets=extractAssetsFromWordRtf(rtfData);
    const merged=await mergeWordHtmlWithRtfAssets(htmlData||escH(plainData).replace(/\n/g,"<br>"),rtfAssets);
    _pastedFigs=merged.figs;
    _lastRawText=merged.text;
    const zone=document.getElementById("eq-paste-zone");
    if(zone)zone.textContent=merged.text.replace(/\[\[FIG_(\d+)\]\]/g,(_,k)=>`[Hình ${Number(k)+1}]`);
    renderFiguresPreview();
    const parsed=parsePastedQuestionText(merged.text,_pastedFigs);
    if(parsed&&parsed.q){
      applyParsedToEditModal(parsed);
      const figMsg=_pastedFigs.length?` + <b>${_pastedFigs.length} hình</b> (${_pastedFigs.reduce((a,f)=>a+(f.kb||0),0)} KB WebP)`:"";
      const eqMsg=merged.eqDecoded?` + <b>${merged.eqDecoded} công thức MathType</b>`:"";
      setStatus(`✅ Đã đọc trọn câu & điền sẵn Đề + Đáp án + Lời giải${eqMsg}${figMsg}! Bấm <b>🎨 Vẽ lại SVG</b> nếu muốn chuyển ảnh sang vector siêu nhẹ, rồi bấm <b>💾 Lưu thay đổi</b>.`);
    }else{
      setStatus("⚠️ Đã nạp dữ liệu từ Word — bấm <b>⚡ Thay câu ngay</b> để áp dụng.");
    }
    return;
  }

  // Case C: Plain text / LaTeX paste -> let zone receive text cleanly, then auto-store
  setTimeout(()=>{
    const zone=document.getElementById("eq-paste-zone");
    if(zone)_lastRawText=zone.innerText||zone.textContent||"";
  },20);
}

/* --- 7. Unified File Drop / Pick (.docx, .pdf, image/*) --- */
async function handleDropEvent(ev){
  ev.preventDefault();
  document.getElementById("eq-paste-zone")?.classList.remove("eq-drop-active");
  const file=ev.dataTransfer?.files?.[0];
  if(file)await loadAnyFile(file);
}

async function loadAnyFile(file){
  if(!file)return;
  const lower=file.name.toLowerCase();
  _lastPdfFile=null;
  if(lower.endsWith(".docx")){
    setStatus(`⏳ Đang giải mã file Word "${escH(file.name)}" (MathType MTEF v5 + OMML + Ảnh)...`);
    try{
      const [okZip,okMam]=await Promise.all([
        typeof global.otapEnsureVendorLib==="function"?global.otapEnsureVendorLib("jszip"):Promise.resolve(typeof global.JSZip!=="undefined"),
        typeof global.otapEnsureVendorLib==="function"?global.otapEnsureVendorLib("mammoth"):Promise.resolve(typeof global.mammoth!=="undefined")
      ]);
      if(!okMam||typeof global.mammoth==="undefined")throw new Error("Không tải được Mammoth đọc file Word.");
      let buf=await file.arrayBuffer();
      let eqCnt=0;
      if(okZip&&typeof global.preprocessDocxWithInlineMath==="function"){
        const pre=await global.preprocessDocxWithInlineMath(buf);
        if(pre&&pre.processedBuffer){buf=pre.processedBuffer;eqCnt=pre.latexCount||0;}
      }
      const res=await global.mammoth.convertToHtml({arrayBuffer:buf,includeEmbeddedStyleMap:false});
      const cleanHtml=String(res.value||"").replace(/\uE302\s*\uE301/g,"").replace(/\uE301([\s\S]*?)\uE302/g,"<u>$1</u>").replace(/\uE310MT\uE311/g,"[MathType]");
      const merged=await mergeWordHtmlWithRtfAssets(cleanHtml,{equations:[],figures:[]});
      _pastedFigs=merged.figs;
      _lastRawText=merged.text;
      const zone=document.getElementById("eq-paste-zone");
      if(zone)zone.textContent=merged.text.replace(/\[\[FIG_(\d+)\]\]/g,(_,k)=>`[Hình ${Number(k)+1}]`);
      renderFiguresPreview();
      const parsed=parsePastedQuestionText(merged.text,_pastedFigs);
      if(parsed&&parsed.q){
        applyParsedToEditModal(parsed);
        setStatus(`✅ Đã đọc trọn câu từ Word "${escH(file.name)}" (${eqCnt} công thức · ${_pastedFigs.length} hình WebP) và điền đủ Đề + Lời giải!`);
      }
    }catch(err){setStatus("❌ Lỗi đọc file Word: "+escH(err.message||err),true);}
    return;
  }
  if(lower.endsWith(".pdf")){
    _lastPdfFile=file;
    setStatus(`⏳ Đang nạp file PDF "${escH(file.name)}" để đọc trọn Đề + Công thức + 2 Hình vẽ...`);
    await processSingleQuestionPdfWithAi(file);
    return;
  }
  // Image file
  setStatus("⏳ Đang nạp & nén ảnh...");
  const rawUrl=await new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=rej;fr.readAsDataURL(file);});
  const comp=(typeof global.compressImageDataUrl==="function")?await global.compressImageDataUrl(rawUrl,920,0.78).catch(()=>rawUrl):rawUrl;
  _pastedFigs.push({dataUrl:comp,target:_pastedFigs.length===0?"q":"sol",caption:file.name,svgHtml:"",kb:Math.round((comp.length*0.75)/1024)});
  renderFiguresPreview();
  setStatus(`✔ Đã nạp ảnh (${_pastedFigs.length} hình). Bấm <b>⚡ Thay câu ngay</b> (để AI đọc cả đề + hình nếu là ảnh chụp đề) hoặc <b>🎨 Vẽ lại SVG</b>.`);
}

async function processSingleQuestionPdfWithAi(file){
  const apiKey=(typeof global.athGetGeminiApiKey==="function"?global.athGetGeminiApiKey():"")||(document.getElementById("ai-gemini-key")?.value||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  try{
    if(typeof global.otapEnsureVendorLib==="function")await global.otapEnsureVendorLib("pdfjs");
    if(!global.pdfjsLib)throw new Error("Không tải được PDF.js.");
    const ab=await file.arrayBuffer();
    let pdf=null;
    try{pdf=await global.pdfjsLib.getDocument({data:new Uint8Array(ab.slice(0)),isEvalSupported:false}).promise;}
    catch(_){if(global.pdfjsLib.GlobalWorkerOptions)global.pdfjsLib.GlobalWorkerOptions.workerSrc="";pdf=await global.pdfjsLib.getDocument({data:new Uint8Array(ab.slice(0)),disableWorker:true,isEvalSupported:false}).promise;}
    const maxP=Math.min(pdf.numPages||1,2);
    const pageUrls=[];
    let localPdfText="";
    for(let pn=1;pn<=maxP;pn++){
      const page=await pdf.getPage(pn);
      try{const tc=await page.getTextContent();localPdfText+=(tc.items||[]).map(it=>it.str||"").join(" ")+"\n";}catch(_){}
      const vp=page.getViewport({scale:1.25});
      const cv=document.createElement("canvas");
      cv.width=Math.max(1,Math.round(vp.width));cv.height=Math.max(1,Math.round(vp.height));
      await page.render({canvasContext:cv.getContext("2d"),viewport:vp}).promise;
      let dUrl=cv.toDataURL("image/webp",0.68);
      if(!dUrl||!dUrl.startsWith("data:image/webp"))dUrl=cv.toDataURL("image/jpeg",0.72);
      pageUrls.push(dUrl);
    }
    _pastedFigs=pageUrls.map((u,idx)=>({dataUrl:u,target:idx===0?"q":"sol",caption:`Trang ${idx+1} PDF`,svgHtml:"",kb:Math.round((u.length*0.75)/1024)}));
    renderFiguresPreview();
    if(!apiKey){
      if(localPdfText.trim()){const z=document.getElementById("eq-paste-zone");if(z)z.textContent=cleanPastedMathText(localPdfText);}
      openGproFallbackBox();
      setStatus("⚠️ Chưa có Gemini API Key — đã nạp sẵn ảnh trang PDF + chữ thô. Bấm <b>📦 Gemini Pro (0đ)</b> để chép lệnh sang Gemini Pro web!",true);
      return;
    }
    setStatus(`⏳ AI đang đọc trọn câu từ PDF (${maxP} trang, tự xoay vòng model tránh 429) &amp; vẽ SVG...`);
    const parts=[{text:getSingleQuestionExtractionPrompt()}];
    pageUrls.forEach(u=>{const m=u.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);if(m)parts.push({inline_data:{mime_type:m[1],data:m[2]}});});
    let outTxt="";
    try{
      if(typeof global.otapCallGeminiWithFallback==="function"){
        const callRes=await global.otapCallGeminiWithFallback(apiKey,{contents:[{parts}],generationConfig:{temperature:0.15,maxOutputTokens:8192}},{onStatus:(m)=>setStatus(m)});
        outTxt=callRes.text||"";
      }else{
        throw new Error("Thiếu bộ gọi xoay vòng model (otapCallGeminiWithFallback).");
      }
    }catch(apiErr){
      if(localPdfText.trim()){
        const z=document.getElementById("eq-paste-zone");if(z)z.textContent=cleanPastedMathText(localPdfText);
        const parsedLoc=parsePastedQuestionText(localPdfText,_pastedFigs);
        if(parsedLoc&&parsedLoc.q)applyParsedToEditModal(parsedLoc);
      }
      openGproFallbackBox();
      setStatus(`⚠️ <b>API Key hiện đang chạm giới hạn (${escH(apiErr.message||"HTTP 429")})</b>! Đã nạp sẵn trang PDF &amp; mở ô <b>📦 Gemini Pro (0đ API)</b> bên dưới — thầy chép lệnh, thả file PDF này vào cửa sổ Gemini Pro web rồi dán JSON trả về để hoàn tất 100%!`,true);
      return;
    }
    const mJ=outTxt.match(/\{[\s\S]*\}/);
    if(!mJ)throw new Error("AI không trả về JSON hợp lệ.");
    const obj=JSON.parse(mJ[0]);
    _pastedFigs=[];
    const sQ=obj.svg_q?validateAndWrapSvg(obj.svg_q):"";
    const sSol=obj.svg_sol?validateAndWrapSvg(obj.svg_sol):"";
    if(sQ)_pastedFigs.push({dataUrl:"",target:"q",caption:"Hình đề bài (SVG)",svgHtml:sQ,kb:Math.round(sQ.length/102.4)/10});
    if(sSol)_pastedFigs.push({dataUrl:"",target:"sol",caption:"Hình lời giải (SVG)",svgHtml:sSol,kb:Math.round(sSol.length/102.4)/10});
    renderFiguresPreview();
    applyParsedToEditModal({
      type:["mcq","tf","short","essay"].includes(obj.type)?obj.type:"short",
      level:["NB","TH","VD"].includes(String(obj.level||"").toUpperCase())?String(obj.level).toUpperCase():"VD",
      q:cleanPastedMathText(obj.q||""),
      options:Array.isArray(obj.options)?obj.options.map(cleanPastedMathText):[],
      statements:Array.isArray(obj.statements)?obj.statements.map(s=>({text:cleanPastedMathText(s.text||""),correct:Boolean(s.correct)})):[],
      answer:obj.answer!==undefined?String(obj.answer):"",
      solution:cleanPastedMathText(obj.solution||"")
    });
    const zone=document.getElementById("eq-paste-zone");
    if(zone)zone.textContent=`[Đã nạp xong từ PDF: ${file.name}]`;
    setStatus(`✅ Đã đọc trọn câu từ PDF "${escH(file.name)}" (${_pastedFigs.length} hình vẽ SVG) và điền đủ Đề + Đáp án + Lời giải!`);
  }catch(err){
    setStatus("❌ Lỗi đọc PDF: "+escH(err.message||err),true);
  }
}

/* --- 8. Dual Figure Preview & SVG Redraw --- */
function toggleFigTarget(fi){
  if(!_pastedFigs[fi])return;
  _pastedFigs[fi].target=(_pastedFigs[fi].target==="sol"?"q":"sol");
  renderFiguresPreview();
}
function removeFig(fi){
  _pastedFigs.splice(fi,1);
  renderFiguresPreview();
}
function renderFiguresPreview(){
  const box=document.getElementById("eq-paste-img-preview");
  if(!box)return;
  if(!_pastedFigs.length){box.classList.add("hidden");box.innerHTML="";return;}
  box.classList.remove("hidden");
  box.innerHTML=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:7px;">${_pastedFigs.map((fg,fi)=>{
    const isSol=fg.target==="sol";
    return`<div style="background:#fff;border:1.5px solid ${fg.svgHtml?"#10b981":"#cbd5e1"};border-radius:8px;padding:6px;text-align:center;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;margin-bottom:4px;font-size:0.72rem;">
        <button type="button" class="btn btn-xs" style="background:${isSol?"#ede9fe":"#dbeafe"};color:${isSol?"#5b21b6":"#1e3a8a"};border:none;" onclick="window.OTAP_PASTE_TEACH.toggleFigTarget(${fi})" title="Bấm để chuyển giữa Đề bài và Lời giải">${isSol?"📘 Ảnh Lời giải":"📗 Ảnh Đề bài"} ⇄</button>
        <span style="color:#64748b;">${fg.svgHtml?"✨ SVG":"📷 WebP"} (${fg.kb||0} KB)</span>
        <button type="button" style="border:none;background:transparent;color:#dc2626;cursor:pointer;font-weight:800;" onclick="window.OTAP_PASTE_TEACH.removeFig(${fi})">✕</button>
      </div>
      ${fg.svgHtml?fg.svgHtml:`<img src="${fg.dataUrl}" style="max-width:100%;max-height:135px;border-radius:5px;">`}
    </div>`;
  }).join("")}</div>`;
}

function validateAndWrapSvg(rawSvg){
  const m=String(rawSvg||"").match(/<svg\b[\s\S]*?<\/svg>/i);
  if(!m)return"";
  let svg=m[0].replace(/<script\b[\s\S]*?<\/script>/gi,"").replace(/\son[a-z]+\s*=\s*["'][^"']*["']/gi,"");
  if(!/viewBox\s*=/i.test(svg))svg=svg.replace(/<svg\b/i,'<svg viewBox="0 0 460 260"');
  if(!/xmlns\s*=/i.test(svg))svg=svg.replace(/<svg\b/i,'<svg xmlns="http://www.w3.org/2000/svg"');
  if(typeof DOMParser!=="undefined"){
    const doc=new DOMParser().parseFromString(svg,"image/svg+xml");
    if(doc.querySelector("parsererror"))return"";
  }
  return`<div class="ms-svg-wrap" style="margin:8px auto;text-align:center;">${svg}</div>`;
}

async function convertPastedImageWithAi(mode){
  const apiKey=(typeof global.athGetGeminiApiKey==="function"?global.athGetGeminiApiKey():"")||(document.getElementById("ai-gemini-key")?.value||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  if(!apiKey){setStatus("❌ Cần nhập Gemini API Key để AI vẽ lại ảnh thành SVG hoặc đọc ảnh chụp đề.",true);return;}
  const targets=_pastedFigs.filter(f=>f&&f.dataUrl);
  if(!targets.length){setStatus("❌ Chưa có ảnh nào để vẽ lại! Thầy dán (Ctrl+V) từ Word hoặc chọn ảnh trước nhé.",true);return;}

  if(mode==="full_ocr"){
    const imgParts=[{text:getSingleQuestionExtractionPrompt()}];
    targets.slice(0,3).forEach(fg=>{const mB=fg.dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);if(mB)imgParts.push({inline_data:{mime_type:mB[1],data:mB[2]}});});
    setStatus(`⏳ AI đang đọc trọn câu từ ${Math.min(3,targets.length)} ảnh (tự xoay vòng model tránh 429) &amp; vẽ SVG...`);
    try{
      const callRes=await global.otapCallGeminiWithFallback(apiKey,{contents:[{parts:imgParts}],generationConfig:{temperature:0.15,maxOutputTokens:8192}},{onStatus:(m)=>setStatus(m)});
      const outTxt=callRes.text||"";
      const mJ=outTxt.match(/\{[\s\S]*\}/);
      if(!mJ)throw new Error("AI không trả về JSON hợp lệ.");
      const obj=JSON.parse(mJ[0]);
      const validSvgQ=(obj.svg_q||obj.svg)?validateAndWrapSvg(obj.svg_q||obj.svg):"";
      const validSvgSol=obj.svg_sol?validateAndWrapSvg(obj.svg_sol):"";
      if(validSvgQ&&targets[0]){targets[0].svgHtml=validSvgQ;targets[0].kb=Math.round(validSvgQ.length/102.4)/10;targets[0].target="q";}
      if(validSvgSol){if(targets[1]){targets[1].svgHtml=validSvgSol;targets[1].kb=Math.round(validSvgSol.length/102.4)/10;targets[1].target="sol";}else{_pastedFigs.push({dataUrl:"",target:"sol",caption:"Hình lời giải (SVG)",svgHtml:validSvgSol,kb:Math.round(validSvgSol.length/102.4)/10});}}
      const validSvg=validSvgQ||validSvgSol;
      renderFiguresPreview();
      applyParsedToEditModal({
        type:["mcq","tf","short","essay"].includes(obj.type)?obj.type:"short",
        level:["NB","TH","VD"].includes(String(obj.level||"").toUpperCase())?String(obj.level).toUpperCase():"VD",
        q:cleanPastedMathText(obj.q||""),
        options:Array.isArray(obj.options)?obj.options.map(cleanPastedMathText):[],
        statements:Array.isArray(obj.statements)?obj.statements.map(s=>({text:cleanPastedMathText(s.text||""),correct:Boolean(s.correct)})):[],
        answer:obj.answer!==undefined?String(obj.answer):"",
        solution:cleanPastedMathText(obj.solution||"")
      });
      setStatus(`✅ Đã đọc trọn câu từ ảnh${validSvg?" & vẽ lại hình bằng SVG siêu nhẹ":""}!`);
    }catch(err){openGproFallbackBox();setStatus(`⚠️ <b>API chạm giới hạn (${escH(err.message||err)})</b> — đã mở ô <b>📦 Gemini Pro (0đ API)</b> bên dưới để thầy dán ảnh sang Gemini Pro web &amp; nạp JSON về!`,true);}
    return;
  }

  // Redraw EVERY pasted figure (e.g., Hình 3a -> Đề bài & Hình 3b -> Lời giải) into crisp SVG!
  let okCount=0;
  for(let k=0;k<targets.length;k++){
    const fg=targets[k];
    const mB=fg.dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if(!mB)continue;
    const isSol=fg.target==="sol";
    setStatus(`⏳ AI đang vẽ lại hình ${k+1}/${targets.length} (${isSol?"Lời giải":"Đề bài"}) sang SVG sắc nét...`);
    const prompt=`VẼ LẠI ĐÚNG hình vẽ toán học trong ảnh thành mã SVG sắc nét, chuẩn SGK Việt Nam (${isSol?"Hình LỜI GIẢI: giữ đầy đủ chú thích, đường phụ, tô màu như ảnh gốc":"Hình ĐỀ BÀI: giữ đúng giả thuyết như ảnh gốc, không thêm đáp số"}).
Yêu cầu: đúng 1 thẻ <svg viewBox="0 0 460 260" width="100%" style="max-width:460px;height:auto;display:block;margin:6px auto;background:#fff;border-radius:10px;border:1px solid #e2e8f0" xmlns="http://www.w3.org/2000/svg">...</svg>, chữ tiếng Việt rõ có viền trắng paint-order="stroke" stroke="#fff" stroke-width="3.5", không <script>. CHỈ TRẢ VỀ <svg ...>...</svg>.`;
    try{
      const callRes=await global.otapCallGeminiWithFallback(apiKey,{contents:[{parts:[{text:prompt},{inline_data:{mime_type:mB[1],data:mB[2]}}]}],generationConfig:{temperature:0.12,maxOutputTokens:8192}},{onStatus:(m)=>setStatus(m)});
      const outTxt=callRes.text||"";
      const validSvg=validateAndWrapSvg(outTxt);
      if(validSvg){
        fg.svgHtml=validSvg;
        fg.kb=Math.round(validSvg.length/102.4)/10;
        okCount++;
      }
    }catch(_){}
  }
  renderFiguresPreview();
  if(okCount>0){
    // Replace embedded <img> in #eq-q and #eq-solution with the newly drawn SVGs!
    const parsed=parsePastedQuestionText(_lastRawText||document.getElementById("eq-paste-zone")?.innerText||"",_pastedFigs);
    if(parsed&&parsed.q){
      applyParsedToEditModal(parsed);
    }else{
      const qEl=document.getElementById("eq-q");
      const solEl=document.getElementById("eq-solution");
      const qSvg=_pastedFigs.filter(f=>f.target!=="sol"&&f.svgHtml).map(f=>f.svgHtml).join("\n");
      const sSvg=_pastedFigs.filter(f=>f.target==="sol"&&f.svgHtml).map(f=>f.svgHtml).join("\n");
      if(qEl&&qSvg)qEl.value=qEl.value.replace(/<div class="ms-(?:svg-wrap|fig-block)[\s\S]*?<\/div>|<svg\b[\s\S]*?<\/svg>/gi,"").trim()+"\n"+qSvg;
      if(solEl&&sSvg)solEl.value=sSvg+"\n"+solEl.value.replace(/<div class="ms-(?:svg-wrap|fig-block)[\s\S]*?<\/div>|<svg\b[\s\S]*?<\/svg>/gi,"").trim();
    }
    setStatus(`✅ Đã vẽ lại <b>${okCount}/${targets.length} hình</b> thành SVG sắc nét & gắn đúng vào Đề bài / Lời giải! Bấm <b>💾 Lưu thay đổi</b>.`);
  }else{
    setStatus("❌ Chưa vẽ lại được SVG — thầy kiểm tra Gemini Key và thử bấm lại nhé.",true);
  }
}

/* --- 9. Smart Unified Action Button: "⚡ Thay câu ngay" --- */
function applyPastedTextNow(){
  const zone=document.getElementById("eq-paste-zone");
  const zoneTxt=zone?(zone.innerText||zone.textContent||"").trim():"";
  const raw=(zoneTxt&&zoneTxt.length>=15&&!/^\[Đã nạp xong/i.test(zoneTxt))?(_lastRawText&&_lastRawText.includes("[[FIG_")?_lastRawText:zoneTxt):(_lastRawText||zoneTxt);
  if(!raw.trim()){
    if(_pastedFigs.some(f=>f.dataUrl)){convertPastedImageWithAi("full_ocr");return;}
    if(_lastPdfFile){processSingleQuestionPdfWithAi(_lastPdfFile);return;}
    setStatus("⚠️ Thầy hãy dán (Ctrl+V) câu hỏi từ Word, chụp ảnh, hoặc thả file Word/PDF vào khung trên trước nhé.",true);
    return;
  }
  const parsed=parsePastedQuestionText(raw,_pastedFigs);
  if(!parsed||!parsed.q){setStatus("❌ Không đọc được nội dung câu hỏi từ đoạn vừa dán.",true);return;}
  applyParsedToEditModal(parsed);
  const lostMath=/(?:sau\s+giây|công\s*thức\s*\(|tại\s*thời\s*điểm\s*là|với\s+mọi\s+và\s*\(|\bvới\s*\.)/i.test(parsed.q+" "+parsed.solution);
  if(lostMath){
    setStatus(`⚠️ Đã tách đủ <b>Đề + Đáp án (${escH(parsed.answer||"?")}) + Lời giải</b>, nhưng trình xem PDF đã làm mất công thức khi copy chữ! Bấm <b>📦 Gemini Pro (0đ)</b> để lấy 100% công thức &amp; hình SVG không tốn API.`,true);
    openGproFallbackBox();
  }else{
    setStatus(`✅ Đã chuyển chuẩn web (<b>${parsed.type.toUpperCase()}</b>${_pastedFigs.length?` · ${_pastedFigs.length} hình`:""}) & điền đủ Đề + Đáp án + Lời giải!`);
  }
}

function clearPasteBox(){
  _pastedFigs=[];_lastRawText="";_lastPdfFile=null;
  const zone=document.getElementById("eq-paste-zone");if(zone)zone.innerHTML="";
  const fi=document.getElementById("eq-paste-img-file");if(fi)fi.value="";
  renderFiguresPreview();
  setStatus("Ctrl+V trọn câu từ Word (chữ + MathType + hình) hoặc kéo thả file Word/PDF/Ảnh vào khung trên.");
}

function saveTeacherRealworldExemplar(qObj,noteLabel){
  try{
    if(!qObj||!qObj.q)return false;
    if(typeof global.otapLoadSelfLearnMemory!=="function"||typeof global.otapSaveSelfLearnMemory!=="function")return false;
    const mem=global.otapLoadSelfLearnMemory();
    mem.learnedPatterns=Array.isArray(mem.learnedPatterns)?mem.learnedPatterns:[];
    const cleanStem=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"")
      .replace(/<svg\b[\s\S]*?<\/svg>/gi,"[Hình SVG chuẩn]")
      .replace(/<img\b[^>]*>/gi,"[Hình vẽ]")
      .replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
    if(cleanStem.length<25)return false;
    const cleanSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"")
      .replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>|<[^>]+>/gi," ").replace(/\s+/g," ").trim().slice(0,220);
    const hasSvg=/<svg\b/i.test(String(qObj.q||""));
    const titleShort=cleanStem.slice(0,115)+(cleanStem.length>115?"...":"");
    const entry={
      id:"RW_EX_"+Date.now().toString(36),
      source:"teacher_pasted_realworld",
      grade:String(qObj.grade||"12"),
      chapterId:String(qObj.chapterId||""),
      lessonId:String(qObj.lessonId||""),
      type:String(qObj.type||"short"),
      level:String(qObj.level||"VD"),
      subtopic_tag:noteLabel||"REALWORLD_TEACHER_CURATED",
      title:titleShort,
      exemplarStem:cleanStem.slice(0,320),
      methodSummary:cleanSol||"Bài toán thực tế ngôn ngữ Việt tự nhiên, gần gũi tâm lý học sinh, số liệu đẹp.",
      hasCustomSvg:hasSvg,
      updatedAt:new Date().toLocaleDateString("vi-VN")
    };
    if(typeof global.otapUpsertLearnedPattern==="function"){
      global.otapUpsertLearnedPattern(mem,entry,{explicitGrade:entry.grade,chapterId:entry.chapterId,lessonId:entry.lessonId});
    }else{
      mem.learnedPatterns=mem.learnedPatterns.filter(p=>p&&p.title!==entry.title);
      mem.learnedPatterns.push(entry);
    }
    if(mem.learnedPatterns.length>60)mem.learnedPatterns=mem.learnedPatterns.slice(-60);
    global.otapSaveSelfLearnMemory(mem);
    if(typeof global.otapHasSavedGitHubToken==="function"&&global.otapHasSavedGitHubToken()&&typeof global.otapPushSelfLearnKnowledgeToGitHub==="function"){
      global.otapPushSelfLearnKnowledgeToGitHub(true).catch(()=>{});
    }
    return true;
  }catch(_){return false;}
}

function getSingleQuestionExtractionPrompt(){
  return`Đọc TRỌN VẸN 1 câu hỏi Toán THPT (gồm Đề bài, Phương án/Ý, Đáp án, Lời giải chi tiết) từ tài liệu/ảnh đính kèm:
1) Chuyển mọi công thức toán sang LaTeX chuẩn trong $...$ (dấu phẩy thập phân kiểu Việt Nam, đơn vị km/phút, m/s).
2) Nếu có HÌNH ĐỀ BÀI (bản thô giả thuyết) -> vẽ lại thành mã SVG chuẩn SGK vào "svg_q" (viewBox="0 0 460 260", nhãn chữ tròn có viền trắng paint-order="stroke" stroke="#fff" stroke-width="3.5", không lộ ẩn phụ hay đáp số).
3) Nếu có HÌNH LỜI GIẢI (mô hình hóa, tô màu, bảng biến thiên) -> vẽ lại thành mã SVG vào "svg_sol".
CHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON:
{"type":"mcq|tf|short|essay","level":"NB|TH|VD","q":"...","options":[],"statements":[],"answer":"...","solution":"...","svg_q":"<svg ...></svg>","svg_sol":"<svg ...></svg>"}`;
}
function openGproFallbackBox(){
  const box=document.getElementById("eq-gpro-box");
  const ta=document.getElementById("eq-gpro-io");
  if(box)box.classList.remove("hidden");
  if(ta&&!ta.value.trim())ta.value=getSingleQuestionExtractionPrompt();
}
function copyGeminiProPromptForPaste(){
  openGproFallbackBox();
  const pr=getSingleQuestionExtractionPrompt();
  const ta=document.getElementById("eq-gpro-io");
  if(ta){ta.value=pr;ta.select();}
  try{navigator.clipboard.writeText(pr);}catch(_){}
  setStatus("📋 <b>Đã chép lệnh!</b> Mở cửa sổ <b>Gemini Pro</b> web của thầy → dán lệnh + kéo thả file PDF/ảnh → chép đoạn JSON Gemini Pro trả về dán ngược lại ô bên dưới rồi bấm <b>📥 Nạp JSON</b>.");
}
function importGeminiProJsonForPaste(){
  const ta=document.getElementById("eq-gpro-io");
  if(!ta||!ta.value.trim()){alert("Thầy dán đoạn JSON kết quả từ Gemini Pro web vào ô trước nhé.");return;}
  try{
    const m=ta.value.match(/\{[\s\S]*\}/);
    if(!m)throw new Error("Không tìm thấy object JSON {...} hợp lệ.");
    const obj=JSON.parse(m[0]);
    _pastedFigs=[];
    const sQ=(obj.svg_q||obj.svg)?validateAndWrapSvg(obj.svg_q||obj.svg):"";
    const sSol=obj.svg_sol?validateAndWrapSvg(obj.svg_sol):"";
    if(sQ)_pastedFigs.push({dataUrl:"",target:"q",caption:"Hình đề bài (SVG)",svgHtml:sQ,kb:Math.round(sQ.length/102.4)/10});
    if(sSol)_pastedFigs.push({dataUrl:"",target:"sol",caption:"Hình lời giải (SVG)",svgHtml:sSol,kb:Math.round(sSol.length/102.4)/10});
    renderFiguresPreview();
    applyParsedToEditModal({
      type:["mcq","tf","short","essay"].includes(obj.type)?obj.type:"short",
      level:["NB","TH","VD"].includes(String(obj.level||"").toUpperCase())?String(obj.level).toUpperCase():"VD",
      q:cleanPastedMathText(obj.q||""),
      options:Array.isArray(obj.options)?obj.options.map(cleanPastedMathText):[],
      statements:Array.isArray(obj.statements)?obj.statements.map(s=>({text:cleanPastedMathText(s.text||""),correct:Boolean(s.correct)})):[],
      answer:obj.answer!==undefined?String(obj.answer):"",
      solution:cleanPastedMathText(obj.solution||"")
    });
    document.getElementById("eq-gpro-box")?.classList.add("hidden");
    setStatus(`✅ Đã nhập trọn câu từ Gemini Pro web (0đ API · ${_pastedFigs.length} hình SVG)! Kiểm tra rồi bấm <b>💾 Lưu thay đổi</b>.`);
  }catch(err){setStatus("❌ Lỗi đọc JSON từ Gemini Pro: "+escH(err.message||err),true);}
}
global.OTAP_PASTE_TEACH={
  copyGeminiProPromptForPaste,
  importGeminiProJsonForPaste,
  openGproFallbackBox,
  version:"3.0-v36-429-rotate-gpro-midline",
  extractAssetsFromWordRtf,
  cleanPastedMathText,
  parsePastedQuestionText,
  handlePasteEvent,
  handleDropEvent,
  loadAnyFile,
  convertPastedImageWithAi,
  applyPastedTextNow,
  clearPasteBox,
  toggleFigTarget,
  removeFig,
  validateAndWrapSvg,
  saveTeacherRealworldExemplar
};
})(window);
