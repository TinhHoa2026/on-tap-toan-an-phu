(function(global){
"use strict";

function escH(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function stripHtml(s){return String(s||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();}
function defaultPtsForType(t){return t==="tf"?1.0:(t==="essay"?1.0:(t==="short"?0.5:0.25));}

/* --- Fallback pure-JSZip DOCX reader (never outputs binary PK garbage even if Mammoth CDN fails) --- */
async function extractDocxBlocksViaJsZip(arrayBuffer){
  if(typeof global.JSZip==="undefined")throw new Error("Không tải được thư viện giải nén DOCX (JSZip). Kiểm tra kết nối mạng.");
  const zip=await global.JSZip.loadAsync(arrayBuffer);
  const docFile=zip.file("word/document.xml");
  if(!docFile)throw new Error("Tệp .docx không hợp lệ (thiếu word/document.xml).");
  const xmlStr=await docFile.async("string");
  const parser=new DOMParser();
  const xmlDoc=parser.parseFromString(xmlStr,"application/xml");
  const wNs="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const mNs="http://schemas.openxmlformats.org/officeDocument/2006/math";
  // Map rId -> image dataUrl if available
  const imgMap={};
  const relFile=zip.file("word/_rels/document.xml.rels");
  if(relFile){
    try{
      const relXml=parser.parseFromString(await relFile.async("string"),"application/xml");
      const rels=Array.from(relXml.getElementsByTagName("Relationship"));
      for(const r of rels){
        const tgt=r.getAttribute("Target")||"";
        const id=r.getAttribute("Id")||"";
        if(/media\//i.test(tgt)){
          const path=tgt.startsWith("word/")?tgt:("word/"+tgt.replace(/^\//,""));
          const mf=zip.file(path);
          if(mf){
            const ext=(path.split(".").pop()||"png").toLowerCase();
            if(["png","jpg","jpeg","gif","webp"].includes(ext)){
              const b64=await mf.async("base64");
              const mime=ext==="jpg"?"image/jpeg":`image/${ext}`;
              let dUrl=`data:${mime};base64,${b64}`;
              if(typeof global.compressImageDataUrl==="function"&&dUrl.length>35000){
                try{dUrl=await global.compressImageDataUrl(dUrl,780,0.72);}catch(_){}
              }
              imgMap[id]=dUrl;
            }
          }
        }
      }
    }catch(_){}
  }
  const paras=Array.from(xmlDoc.getElementsByTagNameNS(wNs,"p"));
  const blocks=[];
  paras.forEach(p=>{
    let html="";
    let plain="";
    const underlined=[];
    const walk=(node)=>{
      if(!node)return;
      const ln=node.localName||"";
      if(node.namespaceURI===mNs&&(ln==="oMath"||ln==="oMathPara")){
        const ltx=typeof global.ommlNodeToLatex==="function"?global.ommlNodeToLatex(node).trim():"";
        if(ltx){html+=` $${ltx}$ `;plain+=` $${ltx}$ `;}
        return;
      }
      if(node.namespaceURI===wNs&&ln==="r"){
        const rPr=node.getElementsByTagNameNS(wNs,"rPr")[0];
        const hasU=Boolean(rPr&&rPr.getElementsByTagNameNS(wNs,"u").length>0);
        const colEl=rPr?rPr.getElementsByTagNameNS(wNs,"color")[0]:null;
        const colVal=(colEl&&(colEl.getAttribute("w:val")||colEl.getAttribute("val")||"")).toUpperCase();
        const isRed=/^(?:FF0000|C00000|E00000|DC2626|EF4444|B91C1C|D00000)$/.test(colVal);
        let rTxt="";
        Array.from(node.childNodes).forEach(ch=>{
          const cln=ch.localName||"";
          if(cln==="t")rTxt+=ch.textContent||"";
          else if(cln==="tab")rTxt+="   ";
          else if(cln==="br")rTxt+="\n";
          else if(cln==="drawing"||cln==="pict"){
            const blips=ch.getElementsByTagName("*");
            for(let k=0;k<blips.length;k++){
              const emb=blips[k].getAttribute("r:embed")||blips[k].getAttribute("r:id")||"";
              if(emb&&imgMap[emb]){
                html+=`<img src="${imgMap[emb]}" style="max-width:340px;height:auto;border-radius:6px;">`;
              }
            }
          }
        });
        if(rTxt){
          plain+=rTxt;
          html+=hasU?`<u>${escH(rTxt)}</u>`:escH(rTxt);
          if(hasU||isRed){
            const tr=rTxt.trim();
            if(tr)underlined.push(tr);
            const mA=tr.match(/^([A-D])(?:[\.\)]|\b)/i);
            if(mA)underlined.push(mA[1].toUpperCase());
          }
        }
        return;
      }
      Array.from(node.childNodes).forEach(walk);
    };
    walk(p);
    const pPlain=plain.replace(/\s+/g," ").trim();
    const pHtml=html.trim();
    if(pPlain||pHtml.includes("<img")){
      blocks.push({html:pHtml,plain:pPlain,underlined});
    }
  });
  return blocks;
}

/* --- Split inline options on the same line (e.g., "A. 1   B. 2   C. 3   D. 4") --- */
function splitInlineMcqOptions(blk){
  const p=blk.plain||"";
  if(!/^[A-D][\.\)]\s*/.test(p))return[blk];
  const hits=[...p.matchAll(/(?:^|\s{2,}|\t)([A-D][\.\)]\s*)/g)];
  if(hits.length<=1)return[blk];
  // Split HTML cleanly at B., C., D. markers outside tags
  const htmlParts=blk.html.split(/(?=(?:<[^>]+>\s*)*\b[B-D][\.\)]\s)/);
  if(htmlParts.length>=2){
    return htmlParts.map(hp=>{
      const pl=stripHtml(hp);
      const uList=[];
      const mU=hp.match(/<u\b[^>]*>([\s\S]*?)<\/u>/gi)||[];
      mU.forEach(u=>{const t=stripHtml(u);if(t)uList.push(t);});
      return{html:hp.trim(),plain:pl,underlined:uList.length?uList:blk.underlined};
    }).filter(x=>x.plain||x.html.includes("<img"));
  }
  return[blk];
}

/* --- Parse end-of-file answer table (e.g., "BẢNG ĐÁP ÁN: 1A 2B 3C 4D" or "1.A 2.C") --- */
function extractAnswerKeyMap(blocks){
  const map={};
  const tailBlocks=blocks.slice(Math.max(0,blocks.length-25));
  const joined=tailBlocks.map(b=>b.plain).join("\n");
  if(!/(?:bảng\s*đáp\s*án|đáp\s*án\s*(?:phần|tham\s*khảo|trắc\s*nghiệm)|hướng\s*dẫn\s*chấm)/i.test(joined))return map;
  const rx=/\b(?:câu\s*)?(\d{1,2})\s*[\.\-:\s]?\s*([A-D])\b/gi;
  let m;while((m=rx.exec(joined))!==null){
    const num=parseInt(m[1],10);
    if(num>=1&&num<=60&&!map[num])map[num]=m[2].toUpperCase();
  }
  return map;
}

/* --- Main DOCX/TXT/XLSX Exam Parser --- */
async function handleFileUpload(ev){
  const file=ev?.target?.files?.[0];
  if(!file)return;
  const st=document.getElementById("mb-attach-status");
  const badge=document.getElementById("mb-attach-badge");
  const drawerBody=document.getElementById("mb-attach-body");
  if(drawerBody)drawerBody.classList.remove("hidden");
  if(st)st.innerText="⏳ Đang nạp thư viện đọc Word (JSZip + Mammoth) & giải mã MathType...";
  try{
    const lower=file.name.toLowerCase();
    let blocks=[];
    let imgCount=0;
    let latexCount=0;
    if(lower.endsWith(".docx")){
      const [okZip,okMam]=await Promise.all([
        typeof global.otapEnsureVendorLib==="function"?global.otapEnsureVendorLib("jszip"):Promise.resolve(typeof global.JSZip!=="undefined"),
        typeof global.otapEnsureVendorLib==="function"?global.otapEnsureVendorLib("mammoth"):Promise.resolve(typeof global.mammoth!=="undefined")
      ]);
      const rawBuf=await file.arrayBuffer();
      if(okMam&&typeof global.mammoth!=="undefined"){
        let procBuf=rawBuf;
        if(okZip&&typeof global.preprocessDocxWithInlineMath==="function"){
          const pre=await global.preprocessDocxWithInlineMath(rawBuf);
          if(pre&&pre.processedBuffer){procBuf=pre.processedBuffer;latexCount=pre.latexCount||0;}
        }
        const res=await global.mammoth.convertToHtml({arrayBuffer:procBuf});
        const tempDiv=document.createElement("div");
        tempDiv.innerHTML=res.value||"";
        const imgs=Array.from(tempDiv.querySelectorAll("img"));
        imgCount=imgs.length;
        if(imgs.length>0&&typeof global.compressImageDataUrl==="function"){
          if(st)st.innerText=`⏳ Đang tối ưu nén ${imgs.length} hình ảnh từ file Word...`;
          for(const imgEl of imgs){
            const src=imgEl.getAttribute("src")||"";
            if(src.startsWith("data:image/")&&src.length>32000){
              try{imgEl.setAttribute("src",await global.compressImageDataUrl(src,780,0.72));}catch(_){}
            }
            imgEl.style.maxWidth="340px";imgEl.style.height="auto";
          }
        }
        Array.from(tempDiv.children).forEach(el=>{
          const tag=el.tagName.toLowerCase();
          if(tag==="p"||tag==="div"||tag==="li"){
            const uList=[];
            el.querySelectorAll("u,strong,b").forEach(uEl=>{
              const ut=uEl.textContent.trim();
              if(uEl.tagName.toLowerCase()==="u"&&ut)uList.push(ut);
            });
            const pHtml=el.innerHTML.trim();
            const pPlain=el.textContent.replace(/\s+/g," ").trim();
            if(pPlain||pHtml.includes("<img")){
              splitInlineMcqOptions({html:pHtml,plain:pPlain,underlined:uList}).forEach(b=>blocks.push(b));
            }
          }else if(tag==="table"){
            const tPlain=el.textContent.replace(/\s+/g," ").trim();
            if(tPlain)blocks.push({html:el.outerHTML,plain:tPlain,underlined:[],isTable:true});
          }
        });
      }else if(okZip&&typeof global.JSZip!=="undefined"){
        if(st)st.innerText="⏳ Đang đọc trực tiếp cấu trúc XML + MathType từ file Word...";
        const rawBlocks=await extractDocxBlocksViaJsZip(rawBuf);
        rawBlocks.forEach(b=>splitInlineMcqOptions(b).forEach(x=>blocks.push(x)));
        imgCount=blocks.filter(b=>b.html.includes("<img")).length;
      }else{
        throw new Error("Không tải được thư viện đọc file Word (JSZip/Mammoth). Vui lòng kiểm tra mạng và thử lại.");
      }
    }else if(lower.endsWith(".doc")){
      throw new Error("Định dạng .doc cũ chưa hỗ trợ trực tiếp — thầy hãy mở trong Word chọn Save As -> .docx rồi tải lại nhé.");
    }else if(lower.endsWith(".xlsx")||lower.endsWith(".xls")){
      if(typeof global.otapEnsureVendorLib==="function")await global.otapEnsureVendorLib("xlsx");
      if(typeof global.XLSX==="undefined")throw new Error("Không tải được thư viện Excel (XLSX).");
      const wb=global.XLSX.read(await file.arrayBuffer(),{type:"array"});
      const csv=(wb.SheetNames||[]).slice(0,2).map(sn=>global.XLSX.utils.sheet_to_csv(wb.Sheets[sn])).join("\n");
      csv.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).forEach(l=>blocks.push({html:escH(l),plain:l,underlined:[]}));
    }else{
      const txt=(await file.text()).trim();
      txt.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).forEach(l=>blocks.push({html:escH(l),plain:l,underlined:[]}));
    }

    const g=String(document.getElementById("mb-grade")?.value||"12");
    const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
    const defCh=chs[0]?.id||`T${g}_C1`;
    const defLs=chs[0]?.lessons?.[0]?.id||`${defCh}_B1`;
    const answerKeyMap=extractAnswerKeyMap(blocks);

    const parsed=[];
    let curSectionType="mcq";
    let curQ=null;
    let mode="question";
    let qSeq=0;

    const finalizeQ=()=>{
      if(!curQ)return;
      if(curQ.solution){
        curQ.solution=String(curQ.solution).replace(/^(?:<[^>]+>\s*)*(?:lời\s*giải(?:\s*chi\s*tiết)?|hướng\s*dẫn\s*giải)\s*[:.]\s*(?:<\/[^>]+>\s*)*/i,"").trim();
      }
      if(curQ.type==="mcq"){
        if(curQ.options.length<2){
          if(curQ.shortAnswer){curQ.type="short";curQ.answer=curQ.shortAnswer;}
          else if(curQ.sectionHint==="short"){curQ.type="short";curQ.answer=curQ.shortAnswer||"";}
          else if(curQ.sectionHint==="essay"||/(chứng\s*minh|giải\s*phương\s*trình|tìm\s*tất\s*cả\s*các\s*giá\s*trị|vẽ\s*đồ\s*thị)/i.test(stripHtml(curQ.q))){curQ.type="essay";curQ.answer="";}
          else{curQ.type="essay";curQ.answer="";}
        }else{
          while(curQ.options.length<4)curQ.options.push("");
          curQ.options=curQ.options.slice(0,4);
          if(!curQ._hasExplicitAnswer&&answerKeyMap[curQ._origNum]){
            const kIdx="ABCD".indexOf(answerKeyMap[curQ._origNum]);
            if(kIdx>=0){curQ.answer=kIdx;curQ._hasExplicitAnswer=true;}
          }
        }
      }else if(curQ.type==="tf"){
        curQ.level="";
        for(let si=0;si<4;si++){
          if(!curQ.statements[si])curQ.statements[si]={text:"",correct:true,explain:""};
        }
        curQ.statements=curQ.statements.slice(0,4);
      }
      curQ.points=defaultPtsForType(curQ.type);
      const plainAll=stripHtml(curQ.q+" "+(curQ.options||[]).join(" ")+" "+(curQ.statements||[]).map(s=>s.text||"").join(" "));
      if(typeof global.inferLessonAndChapterFromContent==="function"){
        const inf=global.inferLessonAndChapterFromContent({q:plainAll,grade:g},g,false);
        if(inf&&inf.chapterId){curQ.chapterId=inf.chapterId;curQ.lessonId=inf.lessonId||curQ.lessonId;}
      }
      curQ._rawSource={q:curQ.q,options:Array.isArray(curQ.options)?[...curQ.options]:undefined,statements:Array.isArray(curQ.statements)?curQ.statements.map(s=>({...s})):undefined,answer:curQ.answer,solution:curQ.solution};
      curQ._mtNormalized=false;
      if(typeof global.applyMathTypeConversionToQuestion==="function"){
        global.applyMathTypeConversionToQuestion(curQ,true);
      }
      parsed.push(curQ);
      curQ=null;mode="question";
    };

    blocks.forEach(blk=>{
      const plain=blk.plain||"";
      const htmlChunk=blk.html||"";
      // Detect section headers
      if(/^phần\s*(?:i|1)\b/i.test(plain)||/trắc\s*nghiệm\s*(?:nhiều\s*phương\s*án|4\s*phương\s*án|khách\s*quan)/i.test(plain)){
        finalizeQ();curSectionType="mcq";return;
      }
      if(/^phần\s*(?:ii|2)\b/i.test(plain)||/trắc\s*nghiệm\s*đúng\s*[-–\/]?\s*sai/i.test(plain)){
        finalizeQ();curSectionType="tf";return;
      }
      if(/^phần\s*(?:iii|3)\b/i.test(plain)||/trả\s*lời\s*ngắn/i.test(plain)){
        finalizeQ();curSectionType="short";return;
      }
      if(/^phần\s*(?:iv|4)\b/i.test(plain)||/^(?:phần\s*)?tự\s*luận\b/i.test(plain)){
        finalizeQ();curSectionType="essay";return;
      }
      if(/^(?:bảng\s*đáp\s*án|hết|---+\s*hết)/i.test(plain)){
        finalizeQ();return;
      }
      const mStart=plain.match(/^(?:câu|bài)\s*(\d+)\s*(?:\[(NB|TH|VD|VDC|VDT)\]\s*)?[:.\)]\s*/i);
      if(mStart){
        finalizeQ();
        qSeq++;
        const origNum=parseInt(mStart[1],10)||qSeq;
        const explicitLvl=mStart[2]?(typeof global.detectLevelFromText==="function"?global.detectLevelFromText(`[${mStart[2]}]`,"TH"):"TH"):"TH";
        const qBody=htmlChunk.replace(/^(?:<[^>]+>\s*)*(?:câu|bài)\s*\d+\s*(?:\[(?:NB|TH|VD|VDC|VDT)\]\s*)?[:.\)]\s*(?:<\/[^>]+>\s*)*/i,"").trim();
        curQ={
          id:`WORD_EX_${g}_${Date.now()}_${qSeq}`,
          _origNum:origNum,
          sectionHint:curSectionType,
          grade:g,
          chapterId:defCh,
          lessonId:defLs,
          type:curSectionType,
          level:curSectionType==="tf"?"":explicitLvl,
          points:defaultPtsForType(curSectionType),
          q:qBody||escH(plain.slice(mStart[0].length)),
          options:[],
          statements:[],
          answer:curSectionType==="mcq"?0:"",
          shortAnswer:"",
          solution:"",
          _hasExplicitAnswer:false
        };
        mode="question";
        return;
      }
      if(!curQ)return;
      if(/^(?:lời\s*giải|hướng\s*dẫn\s*giải)\s*[:.]?/i.test(plain)){
        mode="solution";
        const after=htmlChunk.replace(/^(?:<[^>]+>\s*)*(?:lời\s*giải(?:\s*chi\s*tiết)?|hướng\s*dẫn\s*giải)\s*[:.]?\s*(?:<\/[^>]+>\s*)*/i,"").trim();
        if(after)curQ.solution+=(curQ.solution?"<br>":"")+after;
        return;
      }
      if(/^(?:đáp\s*án|đáp\s*số|chọn)\s*[:.]?/i.test(plain)&&mode!=="solution"){
        const ansTxt=plain.replace(/^(?:đáp\s*án|đáp\s*số|chọn)\s*[:.]?\s*/i,"").trim();
        if(/[a-d][\.\)]\s*(?:đúng|sai)/i.test(ansTxt)){
          curQ.type="tf";
          ansTxt.split(/[;\n,]+/).forEach(pt=>{
            const ms=pt.match(/([a-d])[\.\)]\s*(đúng|sai)/i);
            if(ms){
              const si="abcd".indexOf(ms[1].toLowerCase());
              if(!curQ.statements[si])curQ.statements[si]={text:"",correct:true,explain:""};
              curQ.statements[si].correct=ms[2].toLowerCase()==="đúng";
            }
          });
        }else if(/^[ĐS][\s\-–,;]+[ĐS][\s\-–,;]+[ĐS][\s\-–,;]+[ĐS]$/i.test(ansTxt)){
          curQ.type="tf";
          const flags=ansTxt.match(/[ĐS]/gi)||[];
          flags.slice(0,4).forEach((fl,si)=>{
            if(!curQ.statements[si])curQ.statements[si]={text:"",correct:true,explain:""};
            curQ.statements[si].correct=fl.toUpperCase()==="Đ";
          });
        }else if(/^[A-D]$/i.test(ansTxt)){
          curQ.type="mcq";curQ.answer="ABCD".indexOf(ansTxt.toUpperCase());curQ._hasExplicitAnswer=true;
        }else if(ansTxt){
          if(curQ.type!=="essay"){curQ.type="short";curQ.shortAnswer=ansTxt;curQ.answer=ansTxt;curQ._hasExplicitAnswer=true;}
        }
        return;
      }
      if(mode==="solution"){
        curQ.solution+=(curQ.solution?"<br>":"")+htmlChunk;
        return;
      }
      const isTfStmt=/^[a-d][\.\)]\s*/.test(plain);
      const isMcqOpt=!isTfStmt&&/^[A-D][\.\)]\s*/.test(plain);
      if(isMcqOpt&&(curQ.type==="mcq"||curQ.options.length>0)){
        curQ.type="mcq";
        const optLetter=plain[0].toUpperCase();
        const optIdx="ABCD".indexOf(optLetter);
        if(blk.underlined&&blk.underlined.some(u=>u.replace(/[\.\)\s]/g,"").toUpperCase()===optLetter)){
          curQ.answer=optIdx;curQ._hasExplicitAnswer=true;
        }
        const cleanOpt=htmlChunk.replace(/^(?:<[^>]+>\s*)*[A-D][\.\)]\s*(?:<\/[^>]+>\s*)*/i,"").trim();
        curQ.options.push(cleanOpt||escH(plain.replace(/^[A-D][\.\)]\s*/i,"")));
        mode="option";
      }else if(isTfStmt&&(curQ.type==="tf"||curQ.options.length===0)){
        curQ.type="tf";
        const si="abcd".indexOf(plain[0].toLowerCase());
        const cleanSt=htmlChunk.replace(/^(?:<[^>]+>\s*)*[a-d][\.\)]\s*(?:<\/[^>]+>\s*)*/i,"").trim();
        const stObj={text:cleanSt||escH(plain.replace(/^[a-d][\.\)]\s*/i,"")),correct:true,explain:""};
        if(si>=0&&si<4)curQ.statements[si]=stObj;else if(curQ.statements.length<4)curQ.statements.push(stObj);
      }else if(mode==="option"&&curQ.type==="mcq"&&curQ.options.length>0&&curQ.options.length<=4){
        curQ.options[curQ.options.length-1]+=" "+htmlChunk;
      }else{
        curQ.q+=(curQ.q?"<br>":"")+htmlChunk;
      }
    });
    finalizeQ();

    if(!parsed.length){
      throw new Error("Không tìm thấy câu hỏi nào có đầu mục 'Câu 1.' / 'Câu 1:' / 'Bài 1.' trong file Word.");
    }
    global._mbAttachedExamQuestions=parsed;
    global._mbAttachedFileName=file.name;
    if(badge)badge.innerText=`${parsed.length} câu`;
    if(st)st.innerText=`✔ Đọc thành công "${file.name}": ${parsed.length} câu hỏi (${imgCount} hình ảnh đã nén nhẹ${latexCount?`, ${latexCount} công thức MathType/OMML`:""}). Kiểm tra & gắn nhãn dạng câu bên dưới rồi bấm Tạo đề!`;
    renderList();
  }catch(err){
    if(st)st.innerHTML=`<span style="color:#dc2626;">❌ Lỗi đọc đề Word: ${escH(err.message||err)}</span>`;
  }
}

/* --- Change Type / Lesson / Level / Answer inline --- */
function changeType(idx,newType){
  const q=global._mbAttachedExamQuestions?.[idx];
  if(!q)return;
  q.type=newType;
  q.points=defaultPtsForType(newType);
  if(newType==="mcq"){
    if(!Array.isArray(q.options)||q.options.length<4){
      const base=Array.isArray(q.options)?q.options:[];
      q.options=[base[0]||"",base[1]||"",base[2]||"",base[3]||""];
    }
    if(typeof q.answer!=="number"||q.answer<0||q.answer>3)q.answer=0;
    if(!q.level)q.level="TH";
  }else if(newType==="tf"){
    q.level="";
    if(!Array.isArray(q.statements)||q.statements.length<4){
      const base=Array.isArray(q.statements)?q.statements:[];
      q.statements=[0,1,2,3].map(k=>base[k]||{text:`Mệnh đề ${"abcd"[k]})`,correct:k%2===0,explain:""});
    }
  }else if(newType==="short"){
    if(typeof q.answer==="number")q.answer="";
    if(!q.level)q.level="VD";
  }else if(newType==="essay"){
    q.answer="";
    if(!q.level)q.level="VD";
  }
  renderList();
}
function setLesson(idx,val){
  const q=global._mbAttachedExamQuestions?.[idx];
  if(!q||!val.includes("::"))return;
  const [ch,ls]=val.split("::");
  q.chapterId=ch;q.lessonId=ls;
}
function setLevel(idx,lvl){const q=global._mbAttachedExamQuestions?.[idx];if(q)q.level=lvl;}
function setPoints(idx,val){const q=global._mbAttachedExamQuestions?.[idx];if(q){const n=parseFloat(String(val).replace(",","."));if(isFinite(n)&&n>0)q.points=n;renderSummaryOnly();}}
function setMcqAns(idx,ansIdx){const q=global._mbAttachedExamQuestions?.[idx];if(q){q.answer=Number(ansIdx)||0;q._hasExplicitAnswer=true;}}
function setTfAns(idx,sIdx,val){const q=global._mbAttachedExamQuestions?.[idx];if(q&&q.statements&&q.statements[sIdx])q.statements[sIdx].correct=(val==="true");}
function setShortAns(idx,val){const q=global._mbAttachedExamQuestions?.[idx];if(q){q.answer=String(val||"").trim();q._hasExplicitAnswer=Boolean(q.answer);}}
function removeQuestion(idx){
  if(!Array.isArray(global._mbAttachedExamQuestions))return;
  global._mbAttachedExamQuestions.splice(idx,1);
  renderList();
}
function bulkApplyLesson(){
  const sel=document.getElementById("web-bulk-lesson");
  if(!sel||!sel.value||!sel.value.includes("::"))return;
  const [ch,ls]=sel.value.split("::");
  (global._mbAttachedExamQuestions||[]).forEach(q=>{q.chapterId=ch;q.lessonId=ls;});
  renderList();
}
function bulkApplyLevel(){
  const sel=document.getElementById("web-bulk-level");
  if(!sel||!sel.value)return;
  (global._mbAttachedExamQuestions||[]).forEach(q=>{if(q.type!=="tf")q.level=sel.value;});
  renderList();
}
function previewQuestion(idx){
  const q=global._mbAttachedExamQuestions?.[idx];
  if(q&&typeof global.openPreviewQuestionModal==="function"){
    global.openPreviewQuestionModal(q,`👁️ XEM THỬ CÂU ${idx+1} TỪ FILE WORD`);
  }
}
function editQuestion(idx){
  const q=global._mbAttachedExamQuestions?.[idx];
  if(q&&typeof global.openEditQuestionModal==="function"){
    global.openEditQuestionModal(q,{source:"word_exam_builder",qIndex:idx});
  }
}

/* --- Render Summary & Clean Per-Question Tagging Cards --- */
function renderSummaryOnly(){
  const sumEl=document.getElementById("web-summary-bar");
  const list=global._mbAttachedExamQuestions||[];
  const badge=document.getElementById("mb-attach-badge");
  if(badge)badge.innerText=list.length?`${list.length} câu`:"Chưa đính kèm";
  if(!sumEl)return;
  const cMcq=list.filter(q=>q.type==="mcq").length;
  const cTf=list.filter(q=>q.type==="tf").length;
  const cSh=list.filter(q=>q.type==="short").length;
  const cEs=list.filter(q=>q.type==="essay").length;
  const totPts=Math.round(list.reduce((a,q)=>a+(Number(q.points)||defaultPtsForType(q.type)),0)*100)/100;
  sumEl.innerHTML=`📊 <b>Tổng ${list.length} câu</b> • TN: <b>${cMcq}</b> • Đúng/Sai: <b>${cTf}</b> • Trả lời ngắn: <b>${cSh}</b> • Tự luận: <b>${cEs}</b> • Tổng điểm gốc: <b style="color:#dc2626;">${totPts}đ</b>`;
}
function renderList(){
  const listEl=document.getElementById("mb-attach-list");
  if(!listEl)return;
  const list=global._mbAttachedExamQuestions||[];
  const g=String(document.getElementById("mb-grade")?.value||"12");
  const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
  const lsList=[];
  chs.forEach(c=>(c.lessons||[]).forEach(l=>lsList.push({val:`${c.id}::${l.id}`,label:`${c.title} – ${l.title}`})));
  // Sync grade & valid chapter/lesson when user switches #mb-grade
  const validVals=new Set(lsList.map(x=>x.val));
  const firstCh=chs[0]?.id||`T${g}_C1`,firstLs=chs[0]?.lessons?.[0]?.id||`${firstCh}_B1`;
  list.forEach(q=>{
    q.grade=g;
    if(!validVals.has(`${q.chapterId}::${q.lessonId}`)){q.chapterId=firstCh;q.lessonId=firstLs;}
  });
  if(!list.length){
    listEl.innerHTML="";
    renderSummaryOnly();
    return;
  }
  const bulkLsOpts=lsList.map(it=>`<option value="${escH(it.val)}">${escH(it.label)}</option>`).join("");
  const headerBar=`<div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;padding:7px 10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
    <div id="web-summary-bar" style="font-size:0.81rem;color:#0f766e;"></div>
    <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
      <select id="web-bulk-lesson" style="width:auto;max-width:190px;padding:3px 6px;font-size:0.75rem;">${bulkLsOpts}</select>
      <button type="button" class="btn btn-outline btn-sm" style="padding:2px 7px;font-size:0.74rem;" onclick="window.OTAP_WORD_EXAM.bulkApplyLesson()">Áp bài cả đề</button>
      <select id="web-bulk-level" style="width:auto;padding:3px 6px;font-size:0.75rem;"><option value="NB">NB</option><option value="TH" selected>TH</option><option value="VD">VD</option></select>
      <button type="button" class="btn btn-outline btn-sm" style="padding:2px 7px;font-size:0.74rem;" onclick="window.OTAP_WORD_EXAM.bulkApplyLevel()">Áp mức độ</button>
    </div>
  </div>`;
  const cards=list.map((q,i)=>{
    const curVal=`${q.chapterId}::${q.lessonId}`;
    const optsHtml=lsList.map(it=>`<option value="${escH(it.val)}" ${it.val===curVal?"selected":""}>${escH(it.label)}</option>`).join("");
    let ansCtrl="";
    if(q.type==="mcq"){
      const oList=(q.options||[]).slice(0,4);
      const ansSel=[0,1,2,3].map(k=>`<option value="${k}" ${Number(q.answer)===k?"selected":""}>Đáp án ${"ABCD"[k]}</option>`).join("");
      ansCtrl=`<div style="font-size:0.8rem;color:#334155;margin-top:4px;display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:3px;">${oList.map((o,k)=>`<div style="padding:2px 6px;border-radius:5px;background:${Number(q.answer)===k?"#dcfce7":"#f8fafc"};border:1px solid ${Number(q.answer)===k?"#86efac":"#e2e8f0"};"><b>${"ABCD"[k]}.</b> ${o||"<em style='color:#94a3b8'>(trống)</em>"}</div>`).join("")}</div>
      <div style="margin-top:4px;display:flex;gap:6px;align-items:center;"><span style="font-size:0.76rem;font-weight:700;color:#059669;">Đáp án đúng:</span><select onchange="window.OTAP_WORD_EXAM.setMcqAns(${i},this.value)" style="width:auto;padding:2px 6px;font-size:0.76rem;font-weight:700;color:#065f46;">${ansSel}</select></div>`;
    }else if(q.type==="tf"){
      const sts=(q.statements||[]).slice(0,4);
      ansCtrl=`<div style="margin-top:4px;display:grid;gap:3px;font-size:0.8rem;">${sts.map((st,si)=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:2px 6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:5px;"><span><b>${"abcd"[si]})</b> ${st.text||""}</span><select onchange="window.OTAP_WORD_EXAM.setTfAns(${i},${si},this.value)" style="width:auto;padding:1px 5px;font-size:0.75rem;font-weight:700;color:${st.correct?"#059669":"#dc2626"};"><option value="true" ${st.correct?"selected":""}>Đúng</option><option value="false" ${!st.correct?"selected":""}>Sai</option></select></div>`).join("")}</div>`;
    }else if(q.type==="short"){
      ansCtrl=`<div style="margin-top:4px;display:flex;gap:6px;align-items:center;"><span style="font-size:0.76rem;font-weight:700;color:#059669;">Đáp số ngắn:</span><input type="text" value="${escH(q.answer??"")}" placeholder="VD: 3,5" oninput="window.OTAP_WORD_EXAM.setShortAns(${i},this.value)" style="width:110px;padding:2px 7px;font-size:0.8rem;font-weight:700;"></div>`;
    }else{
      ansCtrl=`<div style="margin-top:4px;font-size:0.77rem;color:#7c3aed;font-weight:600;">✍️ Câu Tự luận — chấm theo biểu điểm từng bước (0,25đ) ở tab Chấm tự luận.</div>`;
    }
    return`<div class="web-q-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px;">
        <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
          <b style="color:#1e3a8a;font-size:0.84rem;">Câu ${i+1}</b>
          <select onchange="window.OTAP_WORD_EXAM.changeType(${i},this.value)" style="width:auto;padding:2px 6px;font-size:0.76rem;font-weight:700;border-color:#0284c7;color:#0369a1;">
            <option value="mcq" ${q.type==="mcq"?"selected":""}>Trắc nghiệm</option>
            <option value="tf" ${q.type==="tf"?"selected":""}>Đúng / Sai</option>
            <option value="short" ${q.type==="short"?"selected":""}>Trả lời ngắn</option>
            <option value="essay" ${q.type==="essay"?"selected":""}>Tự luận</option>
          </select>
          <select onchange="window.OTAP_WORD_EXAM.setLesson(${i},this.value)" style="width:auto;max-width:215px;padding:2px 5px;font-size:0.76rem;">${optsHtml}</select>
          ${q.type!=="tf"?`<select onchange="window.OTAP_WORD_EXAM.setLevel(${i},this.value)" style="width:auto;padding:2px 5px;font-size:0.76rem;"><option value="NB" ${q.level==="NB"?"selected":""}>NB</option><option value="TH" ${q.level==="TH"||!q.level?"selected":""}>TH</option><option value="VD" ${q.level==="VD"?"selected":""}>VD</option></select>`:`<span class="badge" style="background:#dcfce7;color:#166534;font-size:0.72rem;">4 ý Đ/S</span>`}
          <input type="number" step="0.25" min="0.25" max="10" value="${q.points||defaultPtsForType(q.type)}" onchange="window.OTAP_WORD_EXAM.setPoints(${i},this.value)" title="Điểm câu này" style="width:54px;padding:2px 4px;font-size:0.76rem;text-align:center;">
        </div>
        <div style="display:flex;gap:4px;">
          <button type="button" class="btn btn-outline btn-sm" style="padding:2px 7px;font-size:0.74rem;" onclick="window.OTAP_WORD_EXAM.previewQuestion(${i})">👁️ Xem</button>
          <button type="button" class="btn btn-outline btn-sm" style="padding:2px 7px;font-size:0.74rem;" onclick="window.OTAP_WORD_EXAM.editQuestion(${i})">✏️ Sửa</button>
          <button type="button" class="btn btn-danger btn-sm" style="padding:2px 7px;font-size:0.74rem;" onclick="window.OTAP_WORD_EXAM.removeQuestion(${i})">🗑️</button>
        </div>
      </div>
      <div style="font-size:0.86rem;color:#0f172a;line-height:1.48;">${q.q||""}</div>
      ${ansCtrl}
    </div>`;
  }).join("");
  listEl.innerHTML=headerBar+cards;
  renderSummaryOnly();
  if(typeof global.renderMath==="function")global.renderMath();
}

/* --- Build Standard Exam Object from Matrix UI Settings + Labeled Word Questions --- */
function buildExamFromWord(toGvDraft){
  const list=global._mbAttachedExamQuestions||[];
  if(!list.length){alert("Chưa có câu hỏi nào từ file Word. Thầy hãy chọn file .docx trước.");return null;}
  const pwEnabled=Boolean(document.getElementById("mb-pw-enable")?.checked);
  const password=pwEnabled?(document.getElementById("mb-password")?.value||"").trim():"";
  if(pwEnabled&&!password){alert("Thầy đang bật khóa mật khẩu — vui lòng nhập mật khẩu mở đề.");document.getElementById("mb-password")?.focus();return null;}
  const grade=String(document.getElementById("mb-grade")?.value||"12");
  const rawTitle=(document.getElementById("mb-title")?.value||"Đề kiểm tra cuối kì 1").trim();
  const durationMinutes=Math.max(5,parseInt(document.getElementById("mb-duration")?.value,10)||45);
  const strictMode=(document.getElementById("mb-strict")?.value==="true");
  const levelTier=typeof global.otapNormalizeExamLevelTier==="function"?global.otapNormalizeExamLevelTier(document.getElementById("mb-level-tier")?.value||"co_ban"):"co_ban";
  const ordered=typeof global.sortQuestionsEasyToHardBySection==="function"
    ?global.sortQuestionsEasyToHardBySection(list.map(q=>global.athCloneQuestion(q)),false)
    :list.map(q=>({...q}));
  const firstQ=ordered[0]||{};
  const newId=(toGvDraft?"DE_GV_WORD_":"DE_WORD_")+grade+"_"+Date.now();
  const finalQs=ordered.map((q,qi)=>({
    ...q,
    id:`${newId}_Q${qi+1}`,
    grade,
    points:Number(q.points)||defaultPtsForType(q.type)
  }));
  // Auto-generate matching matrix summary so exam auditing & editing work identically to native exams!
  const matMap=new Map();
  finalQs.forEach(q=>{
    const k=`${q.lessonId}|${q.type}|${q.type==="tf"?"TH":(q.level||"TH")}`;
    if(!matMap.has(k))matMap.set(k,{chapterId:q.chapterId,lessonId:q.lessonId,type:q.type,level:q.type==="tf"?"TH":(q.level||"TH"),count:0,pointsEach:q.points});
    matMap.get(k).count++;
  });
  const baseObj={
    id:newId,
    grade,
    chapterId:firstQ.chapterId||`T${grade}_C1`,
    lessonId:firstQ.lessonId||`T${grade}_C1_B1`,
    levelTier,
    title:rawTitle,
    durationMinutes,
    strictMode,
    password,
    maxTabSwitches:2,
    examCategory:"test",
    matrix:[...matMap.values()],
    sourceWordFile:global._mbAttachedFileName||"",
    isGvDraft:Boolean(toGvDraft),
    teacherDraftOnly:Boolean(toGvDraft),
    _updatedTs:Date.now()
  };
  baseObj.testSubCategory=typeof global.getTestExamSubCategory==="function"?global.getTestExamSubCategory(baseObj):"cuoi_ki_1";
  const nextNo=typeof global.getNextSequentialExamNumber==="function"?global.getNextSequentialExamNumber(grade,baseObj.testSubCategory,strictMode,"test",baseObj.lessonId):1;
  baseObj.seqNumber=nextNo;
  if(typeof global.otapBuildStandardExamTitle==="function"){
    baseObj.title=global.otapBuildStandardExamTitle(baseObj,nextNo);
  }
  return{examObj:baseObj,questions:finalQs};
}

function createAndSaveExamFromWord(toGvDraft){
  const built=buildExamFromWord(toGvDraft);
  if(!built)return;
  const {examObj,questions}=built;
  // 1. Save Exam Metadata & Fixed Pool
  const localEx=global.otapReadJson("CUSTOM_MATRIX_EXAMS",[]);
  localEx.push(examObj);
  global.otapWriteJson("CUSTOM_MATRIX_EXAMS",localEx);
  const pools=global.otapReadJson("AI_CLONED_EXAM_POOLS",{});
  pools[examObj.id]=questions;
  global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
  if(toGvDraft&&typeof global.otapGetGvDraftExamIdsSet==="function"){
    const gvSet=global.otapGetGvDraftExamIdsSet();gvSet.add(examObj.id);
    global.otapWriteJson("OTAP_GV_DRAFT_EXAM_IDS_V25",[...gvSet]);
  }
  // 2. Sync ALL labeled questions into Question Bank automatically!
  let bankRes={addedCount:0,skippedCount:0};
  if(typeof global.syncAiQuestionsToQuestionBank==="function"){
    bankRes=global.syncAiQuestionsToQuestionBank([{examObj,questions}])||bankRes;
  }
  // 3. Normalize, renumber & sync cloud following standard web workflow
  if(typeof global.otapNormalizeAndRenumberAllExams==="function"){
    global.otapNormalizeAndRenumberAllExams({silent:true,syncCloud:true});
  }
  if(typeof global.syncExamToGoogleSheets==="function")global.syncExamToGoogleSheets(examObj,questions);
  if(typeof global.renderExamsPanel==="function"){const ep=document.getElementById("panel-exams");if(ep&&!ep.classList.contains("hidden"))global.renderExamsPanel();}
  if(typeof global.renderQuestionBankTreePanel==="function"){const bp=document.getElementById("panel-bank");if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();}
  const whereTxt=toGvDraft?"thư mục 🗂️ Đề GV soạn (Ẩn HS)":"mục Đề kiểm tra đã chọn (Level đã chọn)";
  alert(`✅ ĐÃ TẠO ĐỀ TỪ FILE WORD THÀNH CÔNG!\n• Tên đề: ${examObj.title}\n• Số câu: ${questions.length} câu (đã gắn nhãn chuẩn)\n• Vị trí lưu: ${whereTxt}\n• Ngân hàng câu hỏi: Đã nạp mới ${bankRes.addedCount||0} câu (bỏ qua trùng ${bankRes.skippedCount||0} câu).`);
}

function previewRunWordExam(){
  const built=buildExamFromWord(false);
  if(!built)return;
  if(typeof global.beginExamSession==="function"){
    global.beginExamSession({...built.examObj,id:"PREVIEW_WORD_"+Date.now()},built.questions);
  }
}

function importOnlyToBank(){
  const list=global._mbAttachedExamQuestions||[];
  if(!list.length){alert("Chưa có câu hỏi đính kèm để nạp Ngân hàng.");return;}
  if(typeof global.syncAiQuestionsToQuestionBank==="function"){
    const r=global.syncAiQuestionsToQuestionBank(list)||{};
    alert(`✅ Đã gắn nhãn & nạp ${r.addedCount??list.length} câu vào Ngân hàng câu hỏi!`);
  }
}

function clearAttached(){
  global._mbAttachedExamQuestions=[];
  global._mbAttachedFileName="";
  const f=document.getElementById("mb-exam-file");if(f)f.value="";
  const b=document.getElementById("mb-attach-badge");if(b)b.innerText="Chưa đính kèm";
  const st=document.getElementById("mb-attach-status");if(st)st.innerText="Chọn file Word (.docx) đề kiểm tra — web tự đọc MathType, nén ảnh, tách 4 dạng câu hỏi để thầy gắn nhãn & tạo đề.";
  const l=document.getElementById("mb-attach-list");if(l)l.innerHTML="";
}

global.OTAP_WORD_EXAM={
  version:"1.0-v28-word-exam-studio",
  handleFileUpload,
  renderList,
  changeType,
  setLesson,
  setLevel,
  setPoints,
  setMcqAns,
  setTfAns,
  setShortAns,
  removeQuestion,
  bulkApplyLesson,
  bulkApplyLevel,
  previewQuestion,
  editQuestion,
  createAndSaveExamFromWord,
  previewRunWordExam,
  importOnlyToBank,
  clearAttached
};
})(window);
