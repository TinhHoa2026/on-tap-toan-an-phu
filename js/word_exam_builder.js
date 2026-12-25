(function(global){
"use strict";

function escH(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function stripHtml(s){return String(s||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();}
function defaultPtsForType(t){return t==="tf"?1.0:(t==="essay"?1.0:(t==="short"?0.5:0.25));}

/* --- Normalize Vietnamese/PDF/Word math OCR artifacts --- */
function cleanTextNoise(raw){
  return String(raw||"")
    .normalize("NFC")
    .replace(/\u00A0/g," ")
    .replace(/[\u200B\u200C\u200D\uFEFF]/g,"")
    .replace(/₫/g,"đ")
    .replace(/⊨/g,"=")
    .replace(/[−–—]/g,"-")
    .replace(/∘/g,"°")
    .replace(/⋅|·/g,"·")
    .replace(/\t+/g,"   ").replace(/\b(km|m|cm)\s*\/\s*min\b/gi,"$1/phút").replace(/\b(km|m)\s*\/\s*hrs?\b/gi,"$1/giờ");
}

function logSelfLearnNote(code,msg){
  try{
    if(typeof global.otapLoadSelfLearnMemory!=="function"||typeof global.otapSaveSelfLearnMemory!=="function")return;
    const mem=global.otapLoadSelfLearnMemory();
    mem.errorRules=mem.errorRules||[];
    const dir=String(msg||"").slice(0,180);
    if(dir&&!mem.errorRules.some(r=>r.directive===dir)){
      mem.errorRules.push({id:"IMP_"+Date.now().toString(36),code:code||"IMPORT_RULE",directive:dir,count:1,source:"word_pdf_import",updatedAt:new Date().toLocaleDateString("vi-VN")});
      global.otapSaveSelfLearnMemory(mem);
    }
  }catch(_){}
}

/* --- Unpack Mammoth/JSZip HTML <u> markers cleanly --- */
function convertUnderlineMarkersToTags(htmlStr){
  return String(htmlStr||"")
    .replace(/\uE302\s*\uE301/g,"")
    .replace(/\uE301([\s\S]*?)\uE302/g,"<u>$1</u>").replace(/\uE310MT\uE311/g,'<span class="mt-wmf-fallback">[Công thức MathType]</span>');
}

function extractUnderlinedTokensFromHtml(htmlStr){
  const out=[];
  const s=String(htmlStr||"");
  const rx=/<u\b[^>]*>([\s\S]*?)<\/u>/gi;
  let m;while((m=rx.exec(s))!==null){
    const t=stripHtml(m[1]).trim();
    if(t){
      out.push(t);
      const mLet=t.match(/^([A-Da-d])(?:[\.\)]|\b)/);
      if(mLet)out.push(mLet[1]);
    }
  }
  return out;
}

/* --- Helper: extract options from a <table> row/cell (Word 1x4 or 2x2 option tables!) --- */
function unpackTableElementToBlocks(tableEl){
  const rawTxt=cleanTextNoise(tableEl.textContent||"").trim();
  const rows=Array.from(tableEl.querySelectorAll("tr"));
  const cells=Array.from(tableEl.querySelectorAll("td,th"));
  const optCellCount=cells.filter(td=>/^\s*(?:[A-D][\.\)]|[a-d]\))\s*/.test(cleanTextNoise(td.textContent||""))).length;
  const isAnswerTable=/bảng\s*đáp\s*án|đáp\s*án\s*(?:phần|trắc\s*nghiệm)/i.test(rawTxt)||
    (rows.length===2&&cells.length>=6&&rows[0].querySelectorAll("td,th").length>=3&&/^[A-DĐS]$/.test(stripHtml(rows[1].textContent||"").split(/\s+/)[0]||""));
  if(optCellCount>=2){
    const out=[];
    cells.forEach(td=>{
      const h=convertUnderlineMarkersToTags(td.innerHTML||"").trim();
      const p=cleanTextNoise(stripHtml(h)).trim();
      if(p||h.includes("<img")){
        const u=extractUnderlinedTokensFromHtml(h);
        out.push({html:h,plain:p,underlined:u});
      }
    });
    return out;
  }
  if(isAnswerTable){
    const pairs=[];
    if(rows.length>=2){
      for(let ri=0;ri+1<rows.length;ri+=2){
        const r1=Array.from(rows[ri].querySelectorAll("td,th")).map(c=>stripHtml(c.textContent||"").trim());
        const r2=Array.from(rows[ri+1].querySelectorAll("td,th")).map(c=>stripHtml(c.textContent||"").trim());
        for(let ci=0;ci<Math.min(r1.length,r2.length);ci++){
          const k=r1[ci].replace(/\D/g,"");
          const v=r2[ci].trim();
          if(k&&v)pairs.push(`${k}.${v}`);
        }
      }
    }
    if(pairs.length>0)return[{html:escH("BẢNG ĐÁP ÁN: "+pairs.join(" ")),plain:"BẢNG ĐÁP ÁN: "+pairs.join(" "),underlined:[],isAnswerTable:true}];
  }
  const h=convertUnderlineMarkersToTags(tableEl.outerHTML||"");
  return rawTxt?[{html:h,plain:rawTxt,underlined:[],isTable:true}]:[];
}

/* --- Fallback pure-JSZip DOCX reader (preserves underlines, red answers, OMML, images & tables!) --- */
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
  const imgMap={};
  const relFile=zip.file("word/_rels/document.xml.rels");
  if(relFile){
    try{
      const relXml=parser.parseFromString(await relFile.async("string"),"application/xml");
      for(const r of Array.from(relXml.getElementsByTagName("Relationship"))){
        const tgt=r.getAttribute("Target")||"",id=r.getAttribute("Id")||"";
        if(/media\//i.test(tgt)){
          const path=tgt.startsWith("word/")?tgt:("word/"+tgt.replace(/^\//,""));
          const mf=zip.file(path);
          if(mf){
            const ext=(path.split(".").pop()||"png").toLowerCase();
            if(["png","jpg","jpeg","gif","webp"].includes(ext)){
              const b64=await mf.async("base64");
              let dUrl=`data:${ext==="jpg"?"image/jpeg":"image/"+ext};base64,${b64}`;
              if(typeof global.compressImageDataUrl==="function"&&dUrl.length>12000){
                try{dUrl=await global.compressImageDataUrl(dUrl,720,0.65);}catch(_){}
              }
              imgMap[id]=dUrl;
            }
          }
        }
      }
    }catch(_){}
  }
  const blocks=[];
  const parseP=(p)=>{
    let html="",plain="";
    const underlined=[];
    const walk=(node)=>{
      if(!node)return;
      const ln=node.localName||"";
      if(node.namespaceURI===mNs&&(ln==="oMath"||ln==="oMathPara")){
        const webMath=typeof global.ommlNodeToDirectWebHtml==="function"?global.ommlNodeToDirectWebHtml(node).trim():"";
        if(webMath){html+=` <span class="mt-eq">${webMath}</span> `;plain+=` ${stripHtml(webMath)} `;}else{const ltx=typeof global.ommlNodeToLatex==="function"?global.ommlNodeToLatex(node).trim():"";if(ltx){html+=` $${ltx}$ `;plain+=` $${ltx}$ `;}}
        return;
      }
      if(node.namespaceURI===wNs&&ln==="r"){
        const rPr=node.getElementsByTagNameNS(wNs,"rPr")[0];
        const uEl=rPr?rPr.getElementsByTagNameNS(wNs,"u")[0]:null;
        const uVal=uEl?(uEl.getAttribute("w:val")||uEl.getAttribute("val")||"single").toLowerCase():"none";
        const hasU=Boolean(uEl&&uVal!=="none");
        const colEl=rPr?rPr.getElementsByTagNameNS(wNs,"color")[0]:null;
        const colVal=(colEl&&(colEl.getAttribute("w:val")||colEl.getAttribute("val")||"")).toUpperCase();
        const isRed=/^(?:FF0000|C00000|E00000|DC2626|EF4444|B91C1C|D00000|FF1100)$/.test(colVal);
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
              if(emb&&imgMap[emb])html+=`<img src="${imgMap[emb]}" style="max-width:340px;height:auto;border-radius:6px;">`;
            }
          }
        });
        if(rTxt){
          plain+=rTxt;
          html+=(hasU||isRed)?`<u>${escH(rTxt)}</u>`:escH(rTxt);
          if(hasU||isRed){
            const tr=rTxt.trim();
            if(tr)underlined.push(tr);
            const mA=tr.match(/^([A-Da-d])(?:[\.\)]|\b)/);
            if(mA)underlined.push(mA[1]);
          }
        }
        return;
      }
      Array.from(node.childNodes).forEach(walk);
    };
    walk(p);
    const pPlain=cleanTextNoise(plain).replace(/\s+/g," ").trim();
    const pHtml=html.replace(/<\/u>\s*<u>/g,"").trim();
    if(pPlain||pHtml.includes("<img")){
      blocks.push({html:pHtml,plain:pPlain,underlined});
    }
  };
  const bodyEl=xmlDoc.getElementsByTagNameNS(wNs,"body")[0];
  if(bodyEl){
    Array.from(bodyEl.childNodes).forEach(child=>{
      const ln=child.localName||"";
      if(ln==="p")parseP(child);
      else if(ln==="tbl"){
        Array.from(child.getElementsByTagNameNS(wNs,"tc")).forEach(tc=>{
          Array.from(tc.getElementsByTagNameNS(wNs,"p")).forEach(parseP);
        });
      }
    });
  }else{
    Array.from(xmlDoc.getElementsByTagNameNS(wNs,"p")).forEach(parseP);
  }
  return blocks;
}

/* --- Tier-1 PDF.js Reader: Text sorted by (page, y, x) + Vector Underline Detection! --- */
function matMul(m1,m2){
  return[
    m1[0]*m2[0]+m1[2]*m2[1],
    m1[1]*m2[0]+m1[3]*m2[1],
    m1[0]*m2[2]+m1[2]*m2[3],
    m1[1]*m2[2]+m1[3]*m2[3],
    m1[0]*m2[4]+m1[2]*m2[5]+m1[4],
    m1[1]*m2[4]+m1[3]*m2[5]+m1[5]
  ];
}
async function extractPdfUnderlines(page,pdfjsLib){
  const ulSegs=[];
  try{
    const OPS=pdfjsLib.OPS||{};
    const opList=await page.getOperatorList();
    let ctm=[1,0,0,1,0,0];
    const stack=[];
    const addRect=(x,y,w,h)=>{
      const p1=[ctm[0]*x+ctm[2]*y+ctm[4],ctm[1]*x+ctm[3]*y+ctm[5]];
      const p2=[ctm[0]*(x+w)+ctm[2]*(y+h)+ctm[4],ctm[1]*(x+w)+ctm[3]*(y+h)+ctm[5]];
      const x0=Math.min(p1[0],p2[0]),x1=Math.max(p1[0],p2[0]);
      const y0=Math.min(p1[1],p2[1]),y1=Math.max(p1[1],p2[1]);
      const rw=x1-x0,rh=y1-y0;
      if(rh<=3.2&&rw>=4.5&&rw<=240){ulSegs.push({x0,x1,y:(y0+y1)/2});}
    };
    const fnArr=opList.fnArray||[],argArr=opList.argsArray||[];
    for(let i=0;i<fnArr.length;i++){
      const fn=fnArr[i],args=argArr[i];
      if(fn===OPS.save)stack.push([...ctm]);
      else if(fn===OPS.restore&&stack.length)ctm=stack.pop();
      else if(fn===OPS.transform&&args&&args.length===6)ctm=matMul(ctm,args);
      else if(fn===OPS.rectangle&&args&&args.length===4)addRect(args[0],args[1],args[2],args[3]);
      else if(fn===OPS.constructPath&&args&&Array.isArray(args[0])&&Array.isArray(args[1])){
        const ops=args[0],vals=args[1];let vi=0,lx=0,ly=0;
        for(let oi=0;oi<ops.length;oi++){
          const op=ops[oi];
          if(op===OPS.rectangle){addRect(vals[vi],vals[vi+1],vals[vi+2],vals[vi+3]);vi+=4;}
          else if(op===OPS.moveTo){lx=vals[vi];ly=vals[vi+1];vi+=2;}
          else if(op===OPS.lineTo){
            const nx=vals[vi],ny=vals[vi+1];vi+=2;
            const p1=[ctm[0]*lx+ctm[2]*ly+ctm[4],ctm[1]*lx+ctm[3]*ly+ctm[5]];
            const p2=[ctm[0]*nx+ctm[2]*ny+ctm[4],ctm[1]*nx+ctm[3]*ny+ctm[5]];
            const x0=Math.min(p1[0],p2[0]),x1=Math.max(p1[0],p2[0]);
            const dy=Math.abs(p2[1]-p1[1]),dx=x1-x0;
            if(dy<=1.5&&dx>=4.5&&dx<=240)ulSegs.push({x0,x1,y:(p1[1]+p2[1])/2});
            lx=nx;ly=ny;
          }
          else if(op===OPS.curveTo)vi+=6;
          else if(op===OPS.curveTo2||op===OPS.curveTo3)vi+=4;
        }
      }
    }
  }catch(_){}
  return ulSegs;
}

async function openPdfDocReliable(rawBuf){
  const pdfjsLib=global.pdfjsLib;
  if(!pdfjsLib)throw new Error("Chưa tải được thư viện đọc PDF (PDF.js).");
  try{
    return await pdfjsLib.getDocument({data:new Uint8Array(rawBuf.slice(0)),isEvalSupported:false}).promise;
  }catch(_workerErr){
    if(pdfjsLib.GlobalWorkerOptions)pdfjsLib.GlobalWorkerOptions.workerSrc="";
    return await pdfjsLib.getDocument({data:new Uint8Array(rawBuf.slice(0)),disableWorker:true,isEvalSupported:false}).promise;
  }
}
async function extractPdfBlocksViaPdfJs(rawBuf,statusEl){
  const pdfjsLib=global.pdfjsLib;
  if(!pdfjsLib)throw new Error("Chưa tải được thư viện đọc PDF (PDF.js).");
  const pdf=await openPdfDocReliable(rawBuf);
  global._mbLastPdfDoc=pdf;
  const numPages=pdf.numPages||0;
  const blocks=[];
  let totalChars=0;
  let mathGlitchCount=0;
  for(let pn=1;pn<=numPages;pn++){
    if(statusEl)statusEl.innerText=`⏳ Đang đọc PDF trang ${pn}/${numPages} (nhận diện chữ + gạch chân đáp án)...`;
    const page=await pdf.getPage(pn);
    const ulSegs=await extractPdfUnderlines(page,pdfjsLib);
    const tc=await page.getTextContent();
    const items=(tc.items||[]).filter(it=>it&&typeof it.str==="string"&&it.str.length>0);
    const lines=[];
    items.forEach(it=>{
      const tr=it.transform||[1,0,0,1,0,0];
      const x=tr[4],y=tr[5];
      const w=Math.max(1,it.width||it.str.length*4);
      const h=Math.max(6,it.height||Math.abs(tr[3])||10);
      let ln=lines.find(l=>Math.abs(l.y-y)<=4.8);
      if(!ln){ln={y,items:[]};lines.push(ln);}
      ln.items.push({str:it.str,x,xEnd:x+w,w,y,h});
    });
    lines.sort((a,b)=>b.y-a.y);
    lines.forEach(ln=>{
      ln.items.sort((a,b)=>a.x-b.x);
      let html="",plain="";
      const underlined=[];
      for(let k=0;k<ln.items.length;k++){
        const it=ln.items[k];
        if(k>0){
          const gap=it.x-ln.items[k-1].xEnd;
          if(gap>18){html+="   ";plain+="   ";}
          else if(gap>1.8&&!plain.endsWith(" ")&&!it.str.startsWith(" ")){html+=" ";plain+=" ";}
        }
        const cleaned=cleanTextNoise(it.str);
        const isUl=ulSegs.some(u=>u.y>=it.y-5.5&&u.y<=it.y+2.0&&Math.min(u.x1,it.xEnd)-Math.max(u.x0,it.x)>=Math.min(4.0,(u.x1-u.x0)*0.35));
        if(isUl&&cleaned.trim()){
          html+=`<u>${escH(cleaned)}</u>`;
          const tr=cleaned.trim();
          underlined.push(tr);
          const mL=tr.match(/^([A-Da-d])(?:[\.\)]|\b)/);
          if(mL)underlined.push(mL[1]);
        }else{
          html+=escH(cleaned);
        }
        plain+=cleaned;
      }
      const pPlain=plain.replace(/\s+/g," ").trim();
      const pHtml=html.replace(/<\/u>\s*<u>/g,"").trim();
      if(pPlain){
        totalChars+=pPlain.length;
        if(/[]/.test(itJoin(ln.items))||/⊨/.test(plain))mathGlitchCount++;
        blocks.push({html:pHtml,plain:pPlain,underlined});
      }
    });
  }
  const avgChars=numPages>0?totalChars/numPages:0;
  return{blocks,numPages,totalChars,avgChars,isScanned:avgChars<65,hasMathGlitches:mathGlitchCount>=2};
}
function itJoin(arr){return(arr||[]).map(x=>x.str||"").join("");}

/* --- Tier-2 PDF AI Vision Reader (for scanned PDFs or scrambled MathType symbols!) --- */
async function readPdfWithGeminiVision(rawFileOpt){
  const apiKey=(typeof global.athGetGeminiApiKey==="function"?global.athGetGeminiApiKey():"")||(document.getElementById("ai-gemini-key")?.value||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  if(!apiKey){alert("Thầy vui lòng nhập & lưu Gemini API Key trong mục 🤖 Tạo đề AI trước khi dùng Đọc PDF bằng AI Vision.");return;}
  const st=document.getElementById("mb-attach-status");
  const file=rawFileOpt||global._mbLastPdfFile||document.getElementById("mb-exam-file")?.files?.[0];
  if(!file||!/\.pdf$/i.test(file.name)){alert("Vui lòng chọn 1 file PDF đề kiểm tra trước.");return;}
  if(st)st.innerText="⏳ Đang chuyển các trang PDF sang ảnh WebP siêu nhẹ để AI Vision đọc chính xác công thức & gạch chân...";
  try{
    if(typeof global.otapEnsureVendorLib==="function")await global.otapEnsureVendorLib("pdfjs");
    const pdf=global._mbLastPdfDoc||await openPdfDocReliable(await file.arrayBuffer());
    const maxPages=Math.min(pdf.numPages||1,10);
    const parts=[{text:`Hãy đọc TOÀN BỘ đề thi Toán THPT từ các ảnh trang PDF đính kèm theo đúng QUY TẮC 4 PHẦN:
- PHẦN I (mcq): phương án A, B, C, D. Phương án có GẠCH CHÂN là đáp án đúng (answer: 0..3). Thiếu nhãn thì level:"" và missingLevel:true.
- PHẦN II (tf): 4 ý a), b), c), d). Ý có GẠCH CHÂN là ĐÚNG (correct:true), không gạch chân là SAI (correct:false); đối chiếu thêm lời giải "a) ĐÚNG/SAI". Giữ nhãn riêng từng ý [NB]/[TH]/[VD] vào statements[i].level.
- PHẦN III (short): tìm đáp số cuối cùng trong lời giải (VD: "Vậy a = 25" -> answer:"25").
- PHẦN IV (essay): tách từng bước (0,25đ) vào rubric:[{desc:"...",pts:0.25}] (4 ý × 0,25đ = 1đ).
- Giữ nguyên mọi công thức trong $...$ (dùng LaTeX chuẩn \\frac, \\sqrt, \\mathbb{N}, \\cap, \\cup, \\subset, \\begin{cases}...\\end{cases}).
CHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON:
[{"type":"mcq|tf|short|essay","level":"NB|TH|VD|","q":"...","options":["...","...","...","..."],"statements":[{"text":"...","level":"NB","correct":true,"explain":""}],"answer":0,"rubric":[{"desc":"...","pts":0.25}],"solution":"..."}]`}];
    for(let pn=1;pn<=maxPages;pn++){
      const page=await pdf.getPage(pn);
      const vp=page.getViewport({scale:1.35});
      const cv=document.createElement("canvas");
      cv.width=Math.max(1,Math.round(vp.width));cv.height=Math.max(1,Math.round(vp.height));
      await page.render({canvasContext:cv.getContext("2d"),viewport:vp}).promise;
      let dUrl=cv.toDataURL("image/webp",0.68);
      if(!dUrl||!dUrl.startsWith("data:image/webp"))dUrl=cv.toDataURL("image/jpeg",0.72);
      const mB=dUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if(mB)parts.push({inline_data:{mime_type:mB[1],data:mB[2]}});
    }
    const models=typeof global.otapDiscoverPriorityGeminiModels==="function"?await global.otapDiscoverPriorityGeminiModels(apiKey):["gemini-2.5-flash"];
    const url="https://generativelanguage.googleapis.com/v1beta/models/"+(models[0]||"gemini-2.5-flash")+":generateContent?key="+encodeURIComponent(apiKey);
    if(st)st.innerText=`⏳ AI Vision đang nhận dạng ${maxPages} trang PDF (công thức LaTeX, gạch chân, bảng biểu điểm)...`;
    const resp=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts}],generationConfig:{temperature:0.1,maxOutputTokens:8192}})});
    if(!resp.ok)throw new Error(`HTTP ${resp.status}`);
    const data=await resp.json();
    const rawTxt=data?.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("\n")||"";
    const mArr=rawTxt.match(/\[[\s\S]*\]/);
    if(!mArr)throw new Error("AI không trả về mảng JSON câu hỏi hợp lệ.");
    const items=JSON.parse(mArr[0]);
    const g=String(document.getElementById("mb-grade")?.value||"12");
    const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
    const defCh=chs[0]?.id||`T${g}_C1`,defLs=chs[0]?.lessons?.[0]?.id||`${defCh}_B1`;
    const parsed=items.map((it,i)=>{
      const t=["mcq","tf","short","essay"].includes(it.type)?it.type:"mcq";
      const missingLv=t!=="tf"&&!["NB","TH","VD"].includes(String(it.level||"").toUpperCase());
      const qObj={
        id:`PDF_AI_${g}_${Date.now()}_${i+1}`,grade:g,chapterId:defCh,lessonId:defLs,
        type:t,level:t==="tf"?"":(missingLv?"TH":String(it.level).toUpperCase()),
        _missingLevelTag:missingLv,
        _missingAnswer:t==="mcq"?(typeof it.answer!=="number"):(t==="short"?!String(it.answer??"").trim():false),
        points:defaultPtsForType(t),
        q:String(it.q||""),
        options:t==="mcq"?(Array.isArray(it.options)?it.options.slice(0,4):["","","",""]):[],
        statements:t==="tf"?(Array.isArray(it.statements)?it.statements.slice(0,4):[]):[],
        answer:t==="mcq"?(Number(it.answer)||0):String(it.answer??""),
        rubric:t==="essay"&&Array.isArray(it.rubric)?it.rubric:undefined,
        solution:String(it.solution||""),
        _hasExplicitAnswer:true
      };
      if(typeof global.inferLessonAndChapterFromContent==="function"){
        const inf=global.inferLessonAndChapterFromContent({q:stripHtml(qObj.q),grade:g},g,false);
        if(inf&&inf.chapterId){qObj.chapterId=inf.chapterId;qObj.lessonId=inf.lessonId||qObj.lessonId;}
      }
      if(typeof global.applyMathTypeConversionToQuestion==="function")global.applyMathTypeConversionToQuestion(qObj,true);
      return qObj;
    });
    global._mbAttachedExamQuestions=parsed;
    global._mbAttachedFileName=file.name;
    if(st)st.innerText=`✅ AI Vision đã đọc chuẩn xác ${parsed.length} câu hỏi từ "${file.name}" (${maxPages} trang PDF, giữ nguyên công thức & gạch chân)!`;
    renderList();
  }catch(err){
    if(st)st.innerHTML=`<span style="color:#dc2626;">❌ Lỗi AI Vision PDF: ${escH(err.message||err)}</span>`;
  }
}

/* --- FIXED V29: Split inline MCQ options strictly at boundary BEFORE inline tags + [B-D][.)] (ZERO <u> split or leak!) --- */
function splitInlineMcqOptions(blk){
  const p=cleanTextNoise(blk.plain||"");
  if(!/^[A-D][\.\)]\s*/.test(p))return[blk];
  const optCount=(p.match(/(?:^|\s)[A-D][\.\)]\s/g)||[]).length;
  if(optCount<=1)return[blk];
  const sep="\uE305";
  const rawHtml=String(blk.html||"").replace(/&nbsp;/g," ");
  const boundaryRx=/((?:\s+|<\/(?:u|b|strong|em|i|span)>\s*)+)((?:<(?:u|b|strong|span)\b[^>]*>\s*){0,3}[B-D][\.\)](?=\s|$|<))/g;
  const marked=rawHtml.replace(boundaryRx,(full,lead,tok,offset)=>{
    const beforePlain=cleanTextNoise(stripHtml(rawHtml.slice(0,offset)));
    if(/(?:điểm|đỉnh|góc|tâm|cạnh|mặt|câu|ý|mục|hình|tập|đoạn|tia|đường|phần|đáp|bảng)\s*$/i.test(beforePlain)){
      return full;
    }
    return lead+sep+tok;
  });
  const htmlParts=marked.split(sep).map(x=>x.trim()).filter(Boolean);
  if(htmlParts.length>=2){
    return htmlParts.map(hp=>{
      const pl=cleanTextNoise(stripHtml(hp)).trim();
      const uLocal=extractUnderlinedTokensFromHtml(hp);
      return{html:hp,plain:pl,underlined:uLocal};
    }).filter(x=>x.plain||x.html.includes("<img"));
  }
  return[blk];
}

/* --- Parse end-of-file answer table --- */
function extractAnswerKeyMap(blocks){
  const map={};
  const tailBlocks=blocks.slice(Math.max(0,blocks.length-28));
  const joined=tailBlocks.map(b=>b.plain).join("\n");
  if(!/(?:bảng\s*đáp\s*án|đáp\s*án\s*(?:phần|tham\s*khảo|trắc\s*nghiệm)|hướng\s*dẫn\s*chấm)/i.test(joined))return map;
  const rx=/\b(?:câu\s*)?(\d{1,2})\s*[\.\-:\s]?\s*([A-D])\b/gi;
  let m;while((m=rx.exec(joined))!==null){
    const num=parseInt(m[1],10);
    if(num>=1&&num<=60&&!map[num])map[num]=m[2].toUpperCase();
  }
  return map;
}

/* --- Extract short answer from end of Lời giải (e.g. "Vậy a = 25") --- */
function inferShortAnswerFromSolution(solHtml){
  const plain=cleanTextNoise(stripHtml(solHtml)).replace(/\$/g," ").trim();
  if(!plain)return"";
  const patterns=[
    /(?:đáp\s*số|đáp\s*án|kết\s*quả)\s*[:=]?\s*(-?\d+(?:[.,]\d+)?)/i,
    /vậy\s+(?:giá\s*trị\s+(?:của\s+)?[a-zA-Z]\s*(?:là|bằng|=)\s*|[a-zA-Z]\s*=\s*)?(-?\d+(?:[.,]\d+)?)\b/i,
    /=\s*(-?\d+(?:[.,]\d+)?)\s*(?:\([^)]{0,20}\))?\s*\.?\s*$/
  ];
  for(const rx of patterns){
    const m=plain.match(rx);
    if(m&&m[1]!==undefined)return m[1].replace(".",",");
  }
  return"";
}

/* --- Extract atomic 0,25đ rubric steps from Essay Lời giải --- */
function deriveStepAskAndKey(descTxt,stepIdx,totalSteps){
  const d=String(descTxt||"").trim();
  const low=d.toLowerCase();
  let key="";
  const mLastEq=d.match(/=\s*([^=;.,]{1,42})$/);
  const mIneq=d.match(/(-?\d+(?:[.,]\d+)?\s*[<>≤≥]\s*[a-zA-Z]\s*[<>≤≥]\s*-?\d+(?:[.,]\d+)?|[a-zA-Z]\s*[<>≤≥=]\s*-?\d+(?:[.,]\d+)?)/);
  const mSub=d.match(/(\[[^\]]+\]\s*[⊂\\subset]+\s*[\(\[][^\)\]]+[\)\]])/);
  const mInt=d.match(/([\(\[]\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*[\)\]])\s*\.?$/);
  if(mInt)key=mInt[1];
  else if(mSub)key=mSub[1];
  else if(mIneq)key=mIneq[1];
  else if(mLastEq)key=mLastEq[1].trim();
  let ask="";
  if(/∩|\\cap|giao/.test(low))ask="Tìm tập hợp giao của hai khoảng/đoạn đã cho:";
  else if(/∪|\\cup|hợp/.test(low))ask="Tìm tập hợp hợp của hai khoảng/đoạn đã cho:";
  else if(/⊂|\\subset|tập\s*con|nằm\s*hoàn\s*toàn/.test(low))ask="Viết điều kiện tập con (bao hàm) giữa hai khoảng/đoạn:";
  else if(/hệ|bất\s*phương\s*trình|begin\{cases\}/.test(low)&&stepIdx<totalSteps-1)ask="Lập hệ bất phương trình / phương trình tương đương (chú ý dấu < và ≤):";
  else if(/đạo\s*hàm|v'\(|f'\(|y'/.test(low))ask="Tính đạo hàm và tìm điểm tới hạn (nghiệm của đạo hàm bằng 0):";
  else if(/thể\s*tích|diện\s*tích|hàm\s*(?:lợi\s*nhuận|doanh\s*thu|chi\s*phí)/.test(low))ask="Thiết lập công thức hàm mục tiêu theo biến đã đặt:";
  else if(/tứ\s*phân\s*vị|q_?1|q_?3|trung\s*bình|phương\s*sai/.test(low))ask="Tính các số đặc trưng trung gian (nhóm chứa tứ phân vị / giá trị đại diện):";
  else if(/tọa\s*độ|vectơ|vận\s*tốc|quãng\s*đường/.test(low))ask="Tìm vectơ / tọa độ trung gian theo dữ kiện bài toán:";
  else if(stepIdx===totalSteps-1||/vậy|kết\s*luận|suy\s*ra|đáp\s*số/.test(low))ask="Giải hoàn chỉnh và kết luận đáp số cuối cùng:";
  else if(stepIdx===0)ask="Bước 1 — Xác định điều kiện / gọi ẩn / tính đại lượng mở đầu:";
  else if(stepIdx===1)ask="Bước 2 — Thiết lập biểu thức / phương trình / quan hệ toán học:";
  else ask=`Bước ${stepIdx+1} — Biến đổi và tính kết quả trung gian:`;
  return{ask,key};
}
function extractEssayRubricFromSolution(solHtml,maxPts,qObjOpt){
  if(qObjOpt&&global.OTAP_ESSAY_GRADER&&typeof global.OTAP_ESSAY_GRADER.extractEssayRubric==="function"){
    const vRb=global.OTAP_ESSAY_GRADER.extractEssayRubric({...qObjOpt,solution:solHtml||qObjOpt.solution||"",points:maxPts||qObjOpt.points||1.0});
    if(Array.isArray(vRb)&&vRb.length>0)return vRb;
  }
  const raw=cleanTextNoise(String(solHtml||""))
    .replace(/<br\s*\/?>/gi,"\n").replace(/<\/(?:div|p|li)>/gi,"\n").replace(/<[^>]+>/g," ").replace(/\$/g," ");
  const lines=raw.split(/\n+/).map(x=>x.trim()).filter(x=>x.length>2);
  const ptsRx=/\(\s*(\d+(?:[.,]\d+)?)\s*(?:đ|₫|d|điểm)?\s*\)\s*\.?\s*$/i;
  const rawSteps=[];
  lines.forEach(ln=>{
    const m=ln.match(ptsRx);
    if(m){
      const pVal=parseFloat(m[1].replace(",","."));
      const hasUnit=/đ|₫|d|điểm/i.test(m[0]);
      if(isFinite(pVal)&&pVal>=0.1&&pVal<=2.0&&(hasUnit||pVal===0.25||pVal===0.5||pVal===0.75||pVal===1)){
        const desc=ln.replace(ptsRx,"").replace(/\s+/g," ").trim();
        rawSteps.push({desc:desc||`Bước ${rawSteps.length+1}`,pts:pVal});
      }
    }
  });
  if(rawSteps.length===0&&lines.length>=2){
    const tot=Number(maxPts)||1.0;
    const nGrp=Math.min(4,lines.length);
    const per=Math.round((tot/nGrp)*100)/100;
    for(let k=0;k<nGrp;k++){
      const sI=Math.floor((k*lines.length)/nGrp);
      const eI=Math.floor(((k+1)*lines.length)/nGrp);
      const grpTxt=lines.slice(sI,Math.max(sI+1,eI)).join(" ").slice(0,150);
      rawSteps.push({desc:grpTxt,pts:per});
    }
  }
  if(rawSteps.length>0){
    return rawSteps.map((rs,i)=>{
      const ak=deriveStepAskAndKey(rs.desc,i,rawSteps.length);
      return{id:`S${i+1}`,desc:rs.desc,ask:ak.ask,key:ak.key,hint:ak.ask,pts:rs.pts};
    });
  }
  const tot=Number(maxPts)||1.0;
  if(qObjOpt&&global.OTAP_ESSAY_GRADER&&typeof global.OTAP_ESSAY_GRADER.buildStemDrivenEssayRubric==="function"){
    return global.OTAP_ESSAY_GRADER.buildStemDrivenEssayRubric({...qObjOpt,points:tot});
  }
  const qPlain=stripHtml((qObjOpt&&qObjOpt.q)||"");
  if(/mệnh\s*đề|phủ\s*định|kéo\s*theo|lượng\s*từ/i.test(qPlain)){
    const per=Math.round((tot/4)*100)/100;
    return[
      {id:"S1",desc:"Xác định mệnh đề gốc và cụm từ cần phủ định",ask:"Xác định mệnh đề gốc, đối tượng biến và cụm từ khẳng định cần phủ định:",key:"",hint:"",pts:per},
      {id:"S2",desc:"Phát biểu mệnh đề phủ định chuẩn",ask:"Phát biểu chính xác mệnh đề phủ định bằng ngôn ngữ toán học chuẩn:",key:"",hint:"",pts:per},
      {id:"S3",desc:"Kiểm tra tính đúng/sai đối lập",ask:"Kiểm tra tính đối lập đúng/sai giữa hai mệnh đề trên một trường hợp cụ thể:",key:"",hint:"",pts:per},
      {id:"S4",desc:"Nêu ý nghĩa thực tiễn & kết luận",ask:"Nêu ý nghĩa thực tiễn của mệnh đề phủ định theo đúng yêu cầu đề bài:",key:"",hint:"",pts:per}
    ];
  }
  const nSteps=4,per=Math.round((tot/nSteps)*100)/100;
  return[
    {id:"S1",desc:"Bước 1: Tóm tắt giả thiết & điều kiện",ask:"Bước 1 — Xác định các dữ kiện, ký hiệu và điều kiện ban đầu từ đề bài:",key:"",hint:"",pts:per},
    {id:"S2",desc:"Bước 2: Áp dụng định lí / lập mô hình đúng chương",ask:"Bước 2 — Thiết lập biểu thức, công thức hoặc quan hệ toán học đúng trọng tâm bài học:",key:"",hint:"",pts:per},
    {id:"S3",desc:"Bước 3: Trình bày biến đổi & tính toán chính xác",ask:"Bước 3 — Thực hiện các bước biến đổi và tính toán đại lượng yêu cầu:",key:"",hint:"",pts:per},
    {id:"S4",desc:"Bước 4: Đối chiếu điều kiện & kết luận",ask:"Bước 4 — Đối chiếu điều kiện bài toán và kết luận rõ ràng theo câu hỏi đề:",key:"",hint:"",pts:per}
  ];
}
async function aiGenerateGuidedStepsFromSolution(qIdx){
  const q=global._mbAttachedExamQuestions?.[qIdx];
  if(!q)return;
  const apiKey=(typeof global.athGetGeminiApiKey==="function"?global.athGetGeminiApiKey():"")||(document.getElementById("ai-gemini-key")?.value||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  if(!apiKey){alert("Thầy nhập Gemini API Key để AI tự soạn câu hỏi từng bước + đáp án ngắn từ lời giải (hiện web đã tự tách sẵn 0đ bên dưới).");return;}
  const prompt=`Từ đề bài và lời giải Tự luận Toán ${q.grade||""} (${q.chapterId||""}, mức ${q.level||"VD"}) sau, hãy xây dựng bộ câu hỏi dẫn dắt từng ý (tổng đúng ${q.points||1}đ) BÁM SÁT 100% ĐỀ BÀI & ĐÚNG CHƯƠNG/BÀI:
- KHÔNG BAO GIỜ dùng khuôn mẫu chung chung sai chương (VD: bài Mệnh đề phủ định CẤM hỏi về hệ bất phương trình / tìm nghiệm / đạo hàm!).
- Mức NB: 2 ý (0,5đ/ý); mức TH: 3 ý (0,25-0,5-0,25đ); mức VD: 3-4 ý (tổng đúng ${q.points||1}đ).
- Mỗi ý gồm: "ask" (câu hỏi dẫn dắt ngắn, rõ, KHÔNG lộ đáp án), "key" (đáp án ngắn chuẩn nếu chấm tự động được, để "" nếu là câu tự diễn đạt), "desc" (ý trong lời giải mẫu), "pts" (số điểm).
ĐỀ BÀI: ${stripHtml(q.q)}
LỜI GIẢI: ${stripHtml(q.solution)}
CHỈ TRẢ VỀ MẢNG JSON THUẦN (true/false viết thường): [{"id":"S1","ask":"...","key":"...","desc":"...","pts":0.25}]`;
  try{
    const models=typeof global.otapDiscoverPriorityGeminiModels==="function"?await global.otapDiscoverPriorityGeminiModels(apiKey):["gemini-2.5-flash"];
    const url="https://generativelanguage.googleapis.com/v1beta/models/"+(models[0]||"gemini-2.5-flash")+":generateContent?key="+encodeURIComponent(apiKey);
    const resp=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0.15,maxOutputTokens:2048}})});
    if(!resp.ok)throw new Error("HTTP "+resp.status);
    const data=await resp.json();
    const raw=data?.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("\n")||"";
    const m=raw.match(/\[[\s\S]*\]/);
    if(!m)throw new Error("AI không trả về mảng JSON hợp lệ.");
    const arr=JSON.parse(m[0]);
    if(Array.isArray(arr)&&arr.length>0){
      const cand=arr.map((r,i)=>({id:`S${i+1}`,ask:String(r.ask||"").trim(),key:String(r.key||"").trim(),desc:String(r.desc||"").trim(),hint:String(r.ask||"").trim(),pts:Number(r.pts)||0.25}));
      if(global.OTAP_ESSAY_GRADER&&typeof global.OTAP_ESSAY_GRADER.verifyEssayRubricStrict==="function"){
        const chk=global.OTAP_ESSAY_GRADER.verifyEssayRubricStrict(q,cand);
        if(!chk.ok){
          alert("⚠️ AI trả về ý hỏi chưa khớp chương/thang điểm:\n• "+chk.errors.join("\n• ")+"\n→ Hệ thống tự chuyển sang bộ ý chuẩn kiểm chứng theo đúng chương & đề bài!");
          q.rubric=global.OTAP_ESSAY_GRADER.buildStemDrivenEssayRubric(q);
          renderList();
          return;
        }
      }
      q.rubric=cand;
      q.points=Math.round(q.rubric.reduce((a,r)=>a+r.pts,0)*100)/100;
      renderList();
    }
  }catch(err){alert("❌ Lỗi AI tách bước hỏi: "+(err.message||err));}
}

/* --- Main Unified Upload Entry (.docx, .pdf, .xlsx, .txt) --- */
async function handleFileUpload(ev){
  const file=ev?.target?.files?.[0];
  if(!file)return;
  const st=document.getElementById("mb-attach-status");
  const badge=document.getElementById("mb-attach-badge");
  const drawerBody=document.getElementById("mb-attach-body");
  if(drawerBody)drawerBody.classList.remove("hidden");
  const lower=file.name.toLowerCase();
  if(lower.endsWith(".pdf"))global._mbLastPdfFile=file;
  const aiBtn=document.getElementById("btn-mb-ai-pdf");
  if(aiBtn)aiBtn.classList.toggle("hidden",!lower.endsWith(".pdf"));

  if(st)st.innerText=`⏳ Đang nạp bộ đọc ${lower.endsWith(".pdf")?"PDF":"Word"} & giải mã công thức / gạch chân đáp án...`;
  try{
    let blocks=[];
    let imgCount=0,latexCount=0,oleDecoded=0,oleFailed=0;global._mbLastImportStats=null;
    let pdfWarn="";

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
          if(pre&&pre.processedBuffer){procBuf=pre.processedBuffer;latexCount=pre.latexCount||0;oleDecoded=pre.oleDecodedCount||0;oleFailed=pre.oleFailedCount||0;}
        }
        const res=await global.mammoth.convertToHtml({arrayBuffer:procBuf,includeEmbeddedStyleMap:false});
        const tempDiv=document.createElement("div");
        tempDiv.innerHTML=convertUnderlineMarkersToTags(res.value||"");
        const imgs=Array.from(tempDiv.querySelectorAll("img"));
        let realImgCount=0,realImgBytes=0,wmfDroppedCount=0;
        if(imgs.length>0){
          if(st)st.innerText=`⏳ Đang lọc ảnh WMF lỗi & nén ảnh hình vẽ thật sang WebP siêu nhẹ...`;
          for(const imgEl of imgs){
            const src=imgEl.getAttribute("src")||"";
            if(/^data:image\/(?:x-wmf|wmf|x-emf|emf|tiff)/i.test(src)||!src.startsWith("data:image/")){
              wmfDroppedCount++;
              const sp=document.createElement("span");
              sp.className="mt-wmf-fallback";
              sp.textContent="[Công thức MathType]";
              imgEl.replaceWith(sp);
              continue;
            }
            realImgCount++;
            if(typeof global.compressImageDataUrl==="function"&&src.length>12000){
              try{imgEl.setAttribute("src",await global.compressImageDataUrl(src,640,0.68));}catch(_){}
            }
            realImgBytes+=Math.round(((imgEl.getAttribute("src")||"").length)*0.75);
            imgEl.style.maxWidth="340px";imgEl.style.height="auto";
          }
        }
        imgCount=realImgCount;
        global._mbLastImportStats={realImgCount,realImgKB:Math.round(realImgBytes/1024),wmfDroppedCount,oleDecodedCount:oleDecoded,oleFailedCount:oleFailed};
        Array.from(tempDiv.children).forEach(el=>{
          const tag=el.tagName.toLowerCase();
          if(tag==="table"){
            unpackTableElementToBlocks(el).forEach(b=>splitInlineMcqOptions(b).forEach(x=>blocks.push(x)));
          }else if(tag==="p"||tag==="div"||tag==="li"){
            const pHtml=convertUnderlineMarkersToTags(el.innerHTML||"").trim();
            const pPlain=cleanTextNoise(el.textContent||"").replace(/\s+/g," ").trim();
            const uList=extractUnderlinedTokensFromHtml(pHtml);
            if(pPlain||pHtml.includes("<img")){
              splitInlineMcqOptions({html:pHtml,plain:pPlain,underlined:uList}).forEach(b=>blocks.push(b));
            }
          }
        });
      }else if(okZip&&typeof global.JSZip!=="undefined"){
        const rawBlocks=await extractDocxBlocksViaJsZip(rawBuf);
        rawBlocks.forEach(b=>splitInlineMcqOptions(b).forEach(x=>blocks.push(x)));
        imgCount=blocks.filter(b=>b.html.includes("<img")).length;
      }else{
        throw new Error("Không tải được thư viện đọc Word (JSZip/Mammoth). Kiểm tra kết nối mạng.");
      }
    }else if(lower.endsWith(".pdf")){
      const okPdf=typeof global.otapEnsureVendorLib==="function"?await global.otapEnsureVendorLib("pdfjs"):Boolean(global.pdfjsLib);
      if(!okPdf||!global.pdfjsLib)throw new Error("Không tải được thư viện đọc PDF (PDF.js). Kiểm tra mạng hoặc thử bản .docx.");
      const pdfRes=await extractPdfBlocksViaPdfJs(await file.arrayBuffer(),st);
      if(pdfRes.isScanned){
        if(st)st.innerHTML=`⚠️ File PDF "${escH(file.name)}" là <b>bản quét ảnh</b> (${pdfRes.numPages} trang, không có lớp chữ). Thầy bấm nút <b>🤖 Đọc PDF bằng AI</b> phía trên để AI đọc chính xác toàn bộ câu hỏi, công thức &amp; gạch chân!`;
        logSelfLearnNote("PDF_SCANNED_FALLBACK",`PDF ảnh "${file.name}" chuyển hướng sang Gemini Vision`);
        return;
      }
      pdfRes.blocks.forEach(b=>splitInlineMcqOptions(b).forEach(x=>blocks.push(x)));
      if(pdfRes.hasMathGlitches){
        pdfWarn=" • ⚠️ PDF chứa công thức MathType font đặc biệt — nếu thấy công thức lệch, bấm nút <b>🤖 Đọc PDF bằng AI</b> để đọc chuẩn 100%!";
      }
    }else if(lower.endsWith(".tex")){
      const okTex=typeof global.otapEnsureExTestStudioLoaded==="function"?await global.otapEnsureExTestStudioLoaded():Boolean(global.OTAP_EXTEST_STUDIO);
      if(!okTex||!global.OTAP_EXTEST_STUDIO)throw new Error("Không tải được mô-đun đọc LaTeX ex_test (js/extest_studio.js).");
      await global.OTAP_EXTEST_STUDIO.importExTestStringToStudio(await file.text(),file.name);
      return;
    }else if(lower.endsWith(".doc")){
      throw new Error("Định dạng .doc cũ chưa hỗ trợ — mở trong Word chọn Save As -> .docx rồi tải lại.");
    }else if(lower.endsWith(".xlsx")||lower.endsWith(".xls")){
      if(typeof global.otapEnsureVendorLib==="function")await global.otapEnsureVendorLib("xlsx");
      if(typeof global.XLSX==="undefined")throw new Error("Không tải được thư viện Excel (XLSX).");
      const wb=global.XLSX.read(await file.arrayBuffer(),{type:"array"});
      (wb.SheetNames||[]).slice(0,2).map(sn=>global.XLSX.utils.sheet_to_csv(wb.Sheets[sn])).join("\n").split(/\r?\n/).map(l=>cleanTextNoise(l).trim()).filter(Boolean).forEach(l=>blocks.push({html:escH(l),plain:l,underlined:[]}));
    }else{
      cleanTextNoise(await file.text()).split(/\r?\n/).map(l=>l.trim()).filter(Boolean).forEach(l=>blocks.push({html:escH(l),plain:l,underlined:[]}));
    }

    let g=String(document.getElementById("mb-grade")?.value||"12");
    const sampleHead=(file.name+" "+blocks.slice(0,45).map(b=>b.plain).join(" ")).toUpperCase();
    const mG=file.name.match(/(?:to[aá]n|kh[oố]i|l[oớ]p|grade)[\s_-]*(10|11|12)(?![0-9])|(?:^|[^0-9])(10|11|12)[_-](?:cki|ck1|ck2|gk|hk)/i);
    let autoG=mG?(mG[1]||mG[2]):"";
    if(!autoG){
      if(/OXYZ|TIỆM CẬN XIÊN|NGUYÊN HÀM|TÍCH PHÂN|KHOẢNG TỨ PHÂN VỊ.*GHÉP NHÓM|TỌA ĐỘ.*\(\s*-?\d+\s*;\s*-?\d+\s*;\s*-?\d+\s*\)/.test(sampleHead))autoG="12";
      else if(/CẤP SỐ CỘNG|CẤP SỐ NHÂN|GIỚI HẠN DÃY SỐ|ĐẠO HÀM.*LỚP 11|LÔGARIT.*LỚP 11/.test(sampleHead))autoG="11";
    }
    if(autoG&&autoG!==g){
      g=autoG;
      const gSel=document.getElementById("mb-grade");
      if(gSel){gSel.value=g;if(typeof global.renderMatrixBuilderTable==="function")global.renderMatrixBuilderTable();}
    }
    const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
    const defCh=chs[0]?.id||`T${g}_C1`,defLs=chs[0]?.lessons?.[0]?.id||`${defCh}_B1`;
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
          else if(curQ.sectionHint==="short"){curQ.type="short";curQ.answer=inferShortAnswerFromSolution(curQ.solution);curQ._hasExplicitAnswer=Boolean(curQ.answer);}
          else{
            const qPl=stripHtml(curQ.q);
            const hasStepPts=/\(\s*0[.,]25\s*(?:đ|₫|d|điểm)?\s*\)/i.test(curQ.solution||"");
            const looksShort=!hasStepPts&&/(làm\s*tròn\s*đến\s*hàng\s*phần|bằng\s*bao\s*nhiêu|tính\s*giá\s*trị\s*biểu\s*thức|tính\s*khoảng\s*tứ\s*phân\s*vị|tính\s*phương\s*sai|tìm\s*[a-z]\s*\(?(?:dm|cm|m|km)?\)?\s*để)/i.test(qPl);
            if(looksShort){curQ.type="short";curQ.answer=inferShortAnswerFromSolution(curQ.solution);curQ._hasExplicitAnswer=Boolean(curQ.answer);}
            else{curQ.type="essay";curQ.answer="";}
          }
        }else{
          while(curQ.options.length<4)curQ.options.push("");
          curQ.options=curQ.options.slice(0,4);
          if(!curQ._hasExplicitAnswer&&answerKeyMap[curQ._origNum]){
            const kIdx="ABCD".indexOf(answerKeyMap[curQ._origNum]);
            if(kIdx>=0){curQ.answer=kIdx;curQ._hasExplicitAnswer=true;}
          }
          curQ._missingAnswer=!curQ._hasExplicitAnswer;
        }
      }else if(curQ.type==="tf"){
        curQ.level="";
        curQ._missingLevelTag=false;
        const anyUl=curQ._tfUlFlags&&curQ._tfUlFlags.some(Boolean);
        for(let si=0;si<4;si++){
          if(!curQ.statements[si])curQ.statements[si]={text:"",level:"",correct:true,explain:""};
          if(anyUl&&!curQ.statements[si]._explicitFromSol){
            curQ.statements[si].correct=Boolean(curQ._tfUlFlags[si]);
          }
          if(!curQ.statements[si].level)curQ._missingLevelTag=true;
        }
        curQ.statements=curQ.statements.slice(0,4);
        curQ._missingAnswer=!(anyUl||curQ.statements.some(s=>s._explicitFromSol));
      }else if(curQ.type==="short"){
        if(!curQ.answer&&curQ.solution){
          const inferred=inferShortAnswerFromSolution(curQ.solution);
          if(inferred){curQ.answer=inferred;curQ._hasExplicitAnswer=true;}
        }
        curQ._missingAnswer=!String(curQ.answer??"").trim();
      }else if(curQ.type==="essay"){
        curQ.rubric=extractEssayRubricFromSolution(curQ.solution,curQ.points||1.0,curQ);
        if(curQ.rubric.length>0){
          const sumR=Math.round(curQ.rubric.reduce((a,r)=>a+r.pts,0)*100)/100;
          if(sumR>0)curQ.points=sumR;
        }
        curQ._missingAnswer=false;
      }
      curQ.points=curQ.type==="essay"?(curQ.points||1.0):defaultPtsForType(curQ.type);
      const plainAll=stripHtml(curQ.q+" "+(curQ.options||[]).join(" ")+" "+(curQ.statements||[]).map(s=>s.text||"").join(" "));
      if(typeof global.inferLessonAndChapterFromContent==="function"){
        const inf=global.inferLessonAndChapterFromContent({q:plainAll,grade:g},g,false);
        if(inf&&inf.chapterId){curQ.chapterId=inf.chapterId;curQ.lessonId=inf.lessonId||curQ.lessonId;}
      }
      curQ._rawSource={q:curQ.q,options:Array.isArray(curQ.options)?[...curQ.options]:undefined,statements:Array.isArray(curQ.statements)?curQ.statements.map(s=>({...s})):undefined,answer:curQ.answer,solution:curQ.solution};
      curQ._mtNormalized=false;
      if(typeof global.applyMathTypeConversionToQuestion==="function")global.applyMathTypeConversionToQuestion(curQ,true);
      parsed.push(curQ);
      curQ=null;mode="question";
    };

    blocks.forEach(blk=>{
      const plain=cleanTextNoise(blk.plain||"").trim();
      const htmlChunk=blk.html||"";
      if(!plain&&!htmlChunk.includes("<img"))return;
      if(/^(?:thí\s*sinh\s*trả\s*lời|trong\s*mỗi\s*ý\s*a\)|mỗi\s*câu\s*hỏi\s*thí\s*sinh\s*chỉ\s*chọn)/i.test(plain))return;

      if(/^phần\s*(?:i|1)\s*[\.:]?\s*(?:trắc\s*nghiệm|$)/i.test(plain)&&!/đúng\s*[-–\/]?\s*sai/i.test(plain)){
        finalizeQ();curSectionType="mcq";return;
      }
      if(/^phần\s*(?:ii|2)\s*[\.:]?\s*/i.test(plain)||/^trắc\s*nghiệm\s*đúng\s*[-–\/]?\s*sai/i.test(plain)){
        finalizeQ();curSectionType="tf";return;
      }
      if(/^(?:phần\s*(?:iii|3)|iii\s*[\.:\-–])\b/i.test(plain)||/(?:câu\s*hỏi\s*)?trả\s*lời\s*ngắn/i.test(plain)){
        finalizeQ();curSectionType="short";return;
      }
      if(/^phần\s*(?:iv|4)\s*[\.:]?\s*/i.test(plain)||/^(?:phần\s*)?tự\s*luận\b/i.test(plain)){
        finalizeQ();curSectionType="essay";return;
      }
      if(/^(?:bảng\s*đáp\s*án|hết\s*$|---+\s*hết|\*\s*tối\s*ưu)/i.test(plain)){
        finalizeQ();return;
      }

      const mStart=plain.match(/^(?:câu|bài)\s*(\d+)\s*[:.\)]\s*(?:\[(NB|TH|VD|VDC|VDT)\]\s*)?/i)||plain.match(/^(?:câu|bài)\s*(\d+)\s*\[(NB|TH|VD|VDC|VDT)\]\s*[:.\)]?\s*/i);
      if(mStart){
        finalizeQ();qSeq++;
        const origNum=parseInt(mStart[1],10)||qSeq;
        const hasTag=Boolean(mStart[2]);
        const lvl=hasTag?(typeof global.detectLevelFromText==="function"?global.detectLevelFromText(`[${mStart[2]}]`,"TH"):"TH"):"TH";
        const qBody=htmlChunk.replace(/^(?:<[^>]+>\s*)*(?:câu|bài)\s*\d+\s*[:.\)]?\s*(?:\[(?:NB|TH|VD|VDC|VDT)\]\s*)?[:.\)]?\s*(?:<\/[^>]+>\s*)*/i,"").trim();
        curQ={
          id:`IMP_${g}_${Date.now()}_${qSeq}`,
          _origNum:origNum,
          sectionHint:curSectionType,
          grade:g,chapterId:defCh,lessonId:defLs,
          type:curSectionType,
          level:curSectionType==="tf"?"":lvl,
          _missingLevelTag:curSectionType!=="tf"&&!hasTag,
          _missingAnswer:true,
          _tfUlFlags:[false,false,false,false],
          points:defaultPtsForType(curSectionType),
          q:qBody||escH(plain.slice(mStart[0].length)),
          options:[],statements:[],answer:curSectionType==="mcq"?0:"",shortAnswer:"",solution:"",_hasExplicitAnswer:false
        };
        mode="question";return;
      }
      if(!curQ)return;

      if(/^(?:lời\s*giải|hướng\s*dẫn\s*giải)\s*[:.]?/i.test(plain)){
        mode="solution";
        const after=htmlChunk.replace(/^(?:<[^>]+>\s*)*(?:lời\s*giải(?:\s*chi\s*tiết)?|hướng\s*dẫn\s*giải)\s*[:.]?\s*(?:<\/[^>]+>\s*)*/i,"").trim();
        if(after)curQ.solution+=(curQ.solution?"<br>":"")+after;
        return;
      }

      const mTfSol=plain.match(/^([a-d])[\.\)]\s*(ĐÚNG|SAI)\b[:.\s]*(.*)/i);
      if(mTfSol&&curQ.type==="tf"){
        const si="abcd".indexOf(mTfSol[1].toLowerCase());
        const isTrue=mTfSol[2].toUpperCase()==="ĐÚNG";
        if(!curQ.statements[si])curQ.statements[si]={text:"",level:"",correct:isTrue,explain:""};
        curQ.statements[si].correct=isTrue;
        curQ.statements[si]._explicitFromSol=true;
        if(mTfSol[3])curQ.statements[si].explain=mTfSol[3].trim();
        if(mode==="solution")curQ.solution+=(curQ.solution?"<br>":"")+htmlChunk;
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
              if(!curQ.statements[si])curQ.statements[si]={text:"",level:"",correct:true,explain:""};
              curQ.statements[si].correct=ms[2].toLowerCase()==="đúng";
              curQ.statements[si]._explicitFromSol=true;
            }
          });
        }else if(/^[ĐS][\s\-–,;]+[ĐS][\s\-–,;]+[ĐS][\s\-–,;]+[ĐS]$/i.test(ansTxt)){
          curQ.type="tf";
          (ansTxt.match(/[ĐS]/gi)||[]).slice(0,4).forEach((fl,si)=>{
            if(!curQ.statements[si])curQ.statements[si]={text:"",level:"",correct:true,explain:""};
            curQ.statements[si].correct=fl.toUpperCase()==="Đ";
            curQ.statements[si]._explicitFromSol=true;
          });
        }else if(/^[A-D]$/i.test(ansTxt)){
          curQ.type="mcq";curQ.answer="ABCD".indexOf(ansTxt.toUpperCase());curQ._hasExplicitAnswer=true;
        }else if(ansTxt&&curQ.type!=="essay"){
          curQ.type="short";curQ.shortAnswer=ansTxt;curQ.answer=ansTxt;curQ._hasExplicitAnswer=true;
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
        const hasUlLetter=(blk.underlined||[]).some(u=>u.replace(/[\.\)\s]/g,"").toUpperCase()===optLetter);
        const hasUlBody=/<u\b[^>]*>[\s\S]*?<\/u>/i.test(htmlChunk);
        if(hasUlLetter||hasUlBody){curQ.answer=optIdx;curQ._hasExplicitAnswer=true;}
        const cleanOpt=htmlChunk.replace(/^(?:<[^>]+>\s*)*[A-D][\.\)]\s*(?:<\/[^>]+>\s*)*/i,"").replace(/<\/?u\b[^>]*>/gi,"").trim();
        curQ.options.push(cleanOpt||escH(plain.replace(/^[A-D][\.\)]\s*/i,"")));
        mode="option";
      }else if(isTfStmt&&(curQ.type==="tf"||curQ.options.length===0)){
        curQ.type="tf";
        const si="abcd".indexOf(plain[0].toLowerCase());
        const mSubLv=plain.match(/^[a-d][\.\)]\s*\[(NB|TH|VD|VDC|VDT)\]/i);
        const subLv=mSubLv?(typeof global.detectLevelFromText==="function"?global.detectLevelFromText(`[${mSubLv[1]}]`,"TH"):"TH"):"";
        const hasUlSt=(blk.underlined||[]).some(u=>u.replace(/[\.\)\s]/g,"").toLowerCase()===plain[0].toLowerCase())||/^(?:<(?!u\b)[^>]+>\s*)*<u\b[^>]*>\s*(?:<[^>]+>\s*)*[a-d][\.\)]?/i.test(htmlChunk);
        if(si>=0&&si<4&&hasUlSt)curQ._tfUlFlags[si]=true;
        const cleanSt=htmlChunk
          .replace(/^(?:<[^>]+>\s*)*[a-d][\.\)]\s*(?:<\/[^>]+>\s*)*/i,"")
          .replace(/^(?:<[^>]+>\s*)*\[(?:NB|TH|VD|VDC|VDT)\]\s*(?:<\/[^>]+>\s*)*/i,"")
          .replace(/<\/?u\b[^>]*>/gi,"").trim();
        const stObj={text:cleanSt||escH(plain.replace(/^[a-d][\.\)]\s*(?:\[(?:NB|TH|VD|VDC|VDT)\]\s*)?/i,"")),level:subLv,correct:true,explain:""};
        if(si>=0&&si<4)curQ.statements[si]=stObj;else if(curQ.statements.length<4)curQ.statements.push(stObj);
      }else if(mode==="option"&&curQ.type==="mcq"&&curQ.options.length>0&&curQ.options.length<=4){
        curQ.options[curQ.options.length-1]+=" "+htmlChunk;
      }else{
        curQ.q+=(curQ.q?"<br>":"")+htmlChunk;
      }
    });
    finalizeQ();

    if(!parsed.length){
      throw new Error("Không tìm thấy câu hỏi dạng 'Câu 1:' / 'Câu 1.' / 'Bài 1.' trong file. Nếu là PDF scan/bị mã hóa, thầy bấm nút 🤖 Đọc PDF bằng AI.");
    }
    global._mbAttachedExamQuestions=parsed;
    global._mbAttachedFileName=file.name;
    const missLvCnt=parsed.filter(q=>q._missingLevelTag).length;
    const missAnsCnt=parsed.filter(q=>q._missingAnswer).length;
    if(badge)badge.innerText=`${parsed.length} câu`;
    const warnParts=[];
    if(missLvCnt>0)warnParts.push(`⚠️ ${missLvCnt} câu thiếu nhãn [NB/TH/VD]`);
    if(missAnsCnt>0)warnParts.push(`⚠️ ${missAnsCnt} câu chưa rõ đáp án`);
    const stInfo=global._mbLastImportStats||{realImgCount:imgCount,realImgKB:0,wmfDroppedCount:0,oleDecodedCount:oleDecoded,oleFailedCount:oleFailed};
    const mediaMsg=`Toán ${g} · ${stInfo.realImgCount} hình vẽ thật (${stInfo.realImgKB} KB WebP)${latexCount?` · ${latexCount} công thức đã giải mã`:""}`;
    const wmfTip=(stInfo.wmfDroppedCount>0||stInfo.oleFailedCount>0)?`<div style="margin-top:4px;padding:5px 8px;background:#fffbeb;border:1px solid #fcd34d;border-radius:6px;color:#92400e;font-size:0.77rem;">💡 Phát hiện ${stInfo.wmfDroppedCount+stInfo.oleFailedCount} công thức MathType cũ dạng ảnh WMF không hiển thị trên trình duyệt (đã tự dọn sạch để không nặng web). <b>Mẹo chuẩn 100% trong 3 giây:</b> Mở file trên Word → tab <b>MathType → Toggle TeX</b> → Lưu → Úp lại file này lên web sẽ đọc nét 100% mọi công thức và siêu nhẹ!</div>`:"";
    const kbWarn=stInfo.realImgKB>600?` · <b style="color:#dc2626;">⚠️ Tổng ảnh hơi lớn (${stInfo.realImgKB} KB)</b>`:"";
    if(st)st.innerHTML=`✔ Đã nhận diện <b>${parsed.length} câu</b> từ "${escH(file.name)}" (${mediaMsg}${kbWarn}). ${warnParts.length?`<b style="color:#b45309;">${warnParts.join(" · ")}</b>`:`<span style="color:#059669;">Đủ nhãn &amp; đáp án!</span>`}${pdfWarn}${wmfTip}`;
    if(missLvCnt>0||missAnsCnt>0)logSelfLearnNote("IMPORT_MISSING_META",`File "${file.name}": nhắc GV bổ sung (${warnParts.join(", ")})`);
    renderList();
  }catch(err){
    if(st)st.innerHTML=`<span style="color:#dc2626;">❌ Lỗi đọc đề: ${escH(err.message||err)}</span>`;
    logSelfLearnNote("IMPORT_ERROR",String(err.message||err));
  }
}

/* --- Inline Editing Handlers (with AI Self-Learning Log!) --- */
function changeType(idx,newType){
  const q=global._mbAttachedExamQuestions?.[idx];if(!q)return;
  logSelfLearnNote("TYPE_CORRECT",`GV đổi Câu ${idx+1} từ ${q.type} sang ${newType}`);
  q.type=newType;q.points=defaultPtsForType(newType);
  if(newType==="mcq"){
    if(!Array.isArray(q.options)||q.options.length<4){const b=Array.isArray(q.options)?q.options:[];q.options=[b[0]||"",b[1]||"",b[2]||"",b[3]||""];}
    if(typeof q.answer!=="number"||q.answer<0||q.answer>3)q.answer=0;
    if(!q.level)q.level="TH";
  }else if(newType==="tf"){
    q.level="";q._missingLevelTag=false;
    if(!Array.isArray(q.statements)||q.statements.length<4){const b=Array.isArray(q.statements)?q.statements:[];q.statements=[0,1,2,3].map(k=>b[k]||{text:`Mệnh đề ${"abcd"[k]})`,level:"TH",correct:k%2===0,explain:""});}
  }else if(newType==="short"){if(typeof q.answer==="number")q.answer="";if(!q.level)q.level="VD";}
  else if(newType==="essay"){q.answer="";if(!q.level)q.level="VD";q.rubric=extractEssayRubricFromSolution(q.solution,q.points,q);}
  renderList();
}
function setLesson(idx,val){const q=global._mbAttachedExamQuestions?.[idx];if(!q||!val.includes("::"))return;const [ch,ls]=val.split("::");q.chapterId=ch;q.lessonId=ls;}
function setLevel(idx,lvl){const q=global._mbAttachedExamQuestions?.[idx];if(q){q.level=lvl;q._missingLevelTag=false;renderSummaryOnly();}}
function setPoints(idx,val){const q=global._mbAttachedExamQuestions?.[idx];if(q){const n=parseFloat(String(val).replace(",","."));if(isFinite(n)&&n>0)q.points=n;renderSummaryOnly();}}
function setMcqAns(idx,ansIdx){const q=global._mbAttachedExamQuestions?.[idx];if(q){q.answer=Number(ansIdx)||0;q._hasExplicitAnswer=true;q._missingAnswer=false;renderSummaryOnly();}}
function setTfAns(idx,sIdx,val){const q=global._mbAttachedExamQuestions?.[idx];if(q&&q.statements&&q.statements[sIdx]){q.statements[sIdx].correct=(val==="true");q._missingAnswer=false;renderSummaryOnly();}}
function setTfSubLevel(idx,sIdx,lv){const q=global._mbAttachedExamQuestions?.[idx];if(q&&q.statements&&q.statements[sIdx]){q.statements[sIdx].level=lv;q._missingLevelTag=q.statements.some(s=>!s.level);renderSummaryOnly();}}
function setShortAns(idx,val){const q=global._mbAttachedExamQuestions?.[idx];if(q){q.answer=String(val||"").trim();q._hasExplicitAnswer=Boolean(q.answer);q._missingAnswer=!q.answer;renderSummaryOnly();}}
function removeQuestion(idx){if(Array.isArray(global._mbAttachedExamQuestions)){global._mbAttachedExamQuestions.splice(idx,1);renderList();}}
function setRubricField(qIdx,rIdx,field,val){const q=global._mbAttachedExamQuestions?.[qIdx];if(!q||!Array.isArray(q.rubric)||!q.rubric[rIdx])return;if(field==="pts"){const n=parseFloat(String(val).replace(",","."));if(isFinite(n)&&n>0){q.rubric[rIdx].pts=n;q.points=Math.round(q.rubric.reduce((a,r)=>a+(Number(r.pts)||0),0)*100)/100;renderSummaryOnly();}}else{q.rubric[rIdx][field]=String(val||"").trim();}}
function addRubricStep(qIdx){const q=global._mbAttachedExamQuestions?.[qIdx];if(!q)return;q.rubric=Array.isArray(q.rubric)?q.rubric:[];q.rubric.push({id:`S${q.rubric.length+1}`,desc:`Bước ${q.rubric.length+1}`,hint:"",pts:0.25});q.points=Math.round(q.rubric.reduce((a,r)=>a+(Number(r.pts)||0),0)*100)/100;renderList();}
function delRubricStep(qIdx,rIdx){const q=global._mbAttachedExamQuestions?.[qIdx];if(!q||!Array.isArray(q.rubric)||q.rubric.length<=1)return;q.rubric.splice(rIdx,1);q.rubric.forEach((r,k)=>{r.id=`S${k+1}`;});q.points=Math.round(q.rubric.reduce((a,r)=>a+(Number(r.pts)||0),0)*100)/100;renderList();}
function bulkApplyLesson(){const sel=document.getElementById("web-bulk-lesson");if(!sel||!sel.value.includes("::"))return;const [ch,ls]=sel.value.split("::");(global._mbAttachedExamQuestions||[]).forEach(q=>{q.chapterId=ch;q.lessonId=ls;});renderList();}
function bulkApplyLevel(){const sel=document.getElementById("web-bulk-level");if(!sel||!sel.value)return;(global._mbAttachedExamQuestions||[]).forEach(q=>{if(q.type!=="tf"){q.level=sel.value;q._missingLevelTag=false;}else if(Array.isArray(q.statements)){q.statements.forEach(s=>{if(!s.level)s.level=sel.value;});q._missingLevelTag=false;}});renderList();}
function previewQuestion(idx){const q=global._mbAttachedExamQuestions?.[idx];if(q&&typeof global.openPreviewQuestionModal==="function")global.openPreviewQuestionModal(q,`👁️ XEM THỬ CÂU ${idx+1}`);}
function editQuestion(idx){const q=global._mbAttachedExamQuestions?.[idx];if(q&&typeof global.openEditQuestionModal==="function")global.openEditQuestionModal(q,{source:"word_exam_builder",qIndex:idx});}

/* --- Render Summary & Clean 4-Part Tagging Cards --- */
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
  const missLv=list.filter(q=>q._missingLevelTag).length;
  const missAns=list.filter(q=>q._missingAnswer).length;
  const totPts=Math.round(list.reduce((a,q)=>a+(Number(q.points)||defaultPtsForType(q.type)),0)*100)/100;
  sumEl.innerHTML=`📊 <b>${list.length} câu</b> · TN:<b>${cMcq}</b> · Đ/S:<b>${cTf}</b> · TLN:<b>${cSh}</b> · TL:<b>${cEs}</b> · Tổng: <b style="color:#dc2626;">${totPts}đ</b>${(missLv||missAns)?` · <span style="color:#b45309;font-weight:700;">⚠️ Thiếu ${missLv?missLv+" nhãn ":""}${missAns?missAns+" ĐA":""}</span>`:""}`;
}

function renderList(){
  const listEl=document.getElementById("mb-attach-list");
  if(!listEl)return;
  const list=global._mbAttachedExamQuestions||[];
  const g=String(document.getElementById("mb-grade")?.value||"12");
  const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
  const lsList=[];
  chs.forEach(c=>(c.lessons||[]).forEach(l=>lsList.push({val:`${c.id}::${l.id}`,label:`${c.title} – ${l.title}`})));
  const validVals=new Set(lsList.map(x=>x.val));
  const firstCh=chs[0]?.id||`T${g}_C1`,firstLs=chs[0]?.lessons?.[0]?.id||`${firstCh}_B1`;
  list.forEach(q=>{q.grade=g;if(!validVals.has(`${q.chapterId}::${q.lessonId}`)){q.chapterId=firstCh;q.lessonId=firstLs;}});
  if(!list.length){listEl.innerHTML="";renderSummaryOnly();return;}
  const bulkLsOpts=lsList.map(it=>`<option value="${escH(it.val)}">${escH(it.label)}</option>`).join("");
  const headerBar=`<div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;padding:7px 10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
    <div id="web-summary-bar" style="font-size:0.8rem;color:#0f766e;"></div>
    <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
      <select id="web-bulk-lesson" style="width:auto;max-width:185px;padding:3px 6px;font-size:0.75rem;">${bulkLsOpts}</select>
      <button type="button" class="btn btn-outline btn-sm" style="padding:2px 7px;font-size:0.74rem;" onclick="window.OTAP_WORD_EXAM.bulkApplyLesson()">Áp bài cả đề</button>
      <select id="web-bulk-level" style="width:auto;padding:3px 6px;font-size:0.75rem;"><option value="NB">NB</option><option value="TH" selected>TH</option><option value="VD">VD</option></select>
      <button type="button" class="btn btn-outline btn-sm" style="padding:2px 7px;font-size:0.74rem;" onclick="window.OTAP_WORD_EXAM.bulkApplyLevel()">Áp mức độ</button>
    </div>
  </div>`;
  const cards=list.map((q,i)=>{
    const curVal=`${q.chapterId}::${q.lessonId}`;
    const optsHtml=lsList.map(it=>`<option value="${escH(it.val)}" ${it.val===curVal?"selected":""}>${escH(it.label)}</option>`).join("");
    const warnTags=(q._missingLevelTag?`<span class="web-warn-pill">⚠️ Thiếu nhãn</span>`:"")+(q._missingAnswer?`<span class="web-warn-pill">⚠️ Chưa rõ ĐA</span>`:"");
    let ansCtrl="";
    if(q.type==="mcq"){
      const oList=(q.options||[]).slice(0,4);
      const ansSel=[0,1,2,3].map(k=>`<option value="${k}" ${Number(q.answer)===k?"selected":""}>Đáp án ${"ABCD"[k]}</option>`).join("");
      ansCtrl=`<div style="font-size:0.8rem;color:#334155;margin-top:4px;display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:3px;">${oList.map((o,k)=>`<div style="padding:2px 6px;border-radius:5px;background:${Number(q.answer)===k?"#dcfce7":"#f8fafc"};border:1px solid ${Number(q.answer)===k?"#86efac":"#e2e8f0"};"><b>${"ABCD"[k]}.</b> ${o||"<em style='color:#94a3b8'>(trống)</em>"}</div>`).join("")}</div>
      <div style="margin-top:4px;display:flex;gap:6px;align-items:center;"><span style="font-size:0.76rem;font-weight:700;color:#059669;">Đáp án đúng:</span><select onchange="window.OTAP_WORD_EXAM.setMcqAns(${i},this.value)" style="width:auto;padding:2px 6px;font-size:0.76rem;font-weight:700;color:#065f46;">${ansSel}</select></div>`;
    }else if(q.type==="tf"){
      const sts=(q.statements||[]).slice(0,4);
      ansCtrl=`<div style="margin-top:4px;display:grid;gap:3px;font-size:0.8rem;">${sts.map((st,si)=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:5px;padding:2px 6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:5px;"><span style="flex:1;"><b>${"abcd"[si]})</b> ${st.text||""}</span><select onchange="window.OTAP_WORD_EXAM.setTfSubLevel(${i},${si},this.value)" style="width:auto;padding:1px 4px;font-size:0.72rem;border-color:${st.level?"#cbd5e1":"#f59e0b"};"><option value="" ${!st.level?"selected":""}>?</option><option value="NB" ${st.level==="NB"?"selected":""}>NB</option><option value="TH" ${st.level==="TH"?"selected":""}>TH</option><option value="VD" ${st.level==="VD"?"selected":""}>VD</option></select><select onchange="window.OTAP_WORD_EXAM.setTfAns(${i},${si},this.value)" style="width:auto;padding:1px 5px;font-size:0.75rem;font-weight:700;color:${st.correct?"#059669":"#dc2626"};"><option value="true" ${st.correct?"selected":""}>Đúng</option><option value="false" ${!st.correct?"selected":""}>Sai</option></select></div>`).join("")}</div>`;
    }else if(q.type==="short"){
      ansCtrl=`<div style="margin-top:4px;display:flex;gap:6px;align-items:center;"><span style="font-size:0.76rem;font-weight:700;color:#059669;">Đáp số ngắn:</span><input type="text" value="${escH(q.answer??"")}" placeholder="VD: 25" oninput="window.OTAP_WORD_EXAM.setShortAns(${i},this.value)" style="width:110px;padding:2px 7px;font-size:0.8rem;font-weight:700;"></div>`;
    }else{
      if(!Array.isArray(q.rubric)||!q.rubric.length)q.rubric=extractEssayRubricFromSolution(q.solution,q.points||1.0,q);
      const rbs=q.rubric;
      ansCtrl=`<div class="web-rubric-box"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;"><b style="font-size:0.77rem;color:#5b21b6;">🧩 Hỏi từ lời giải theo thang điểm (${rbs.length} ý — Web tự chấm nhanh từng ý):</b><div style="display:flex;gap:4px;"><button type="button" class="btn btn-outline btn-sm" style="padding:1px 7px;font-size:0.72rem;border-color:#7c3aed;color:#5b21b6;" onclick="window.OTAP_WORD_EXAM.aiGenerateGuidedStepsFromSolution(${i})">✨ AI tạo câu hỏi từ lời giải</button><button type="button" class="btn btn-ghost btn-sm" style="padding:1px 7px;font-size:0.72rem;" onclick="window.OTAP_WORD_EXAM.addRubricStep(${i})">➕ Thêm ý</button></div></div>${rbs.map((r,ri)=>`<div class="web-rubric-row"><b style="color:#5b21b6;min-width:24px;">${escH(r.id||("S"+(ri+1)))}</b><input type="text" value="${escH(r.ask||r.hint||r.desc||"")}" placeholder="Câu hỏi dẫn dắt HS (không lộ ĐA)..." oninput="window.OTAP_WORD_EXAM.setRubricField(${i},${ri},'ask',this.value)" style="flex:2 1 200px;padding:2px 6px;font-size:0.76rem;"><input type="text" value="${escH(r.key||"")}" placeholder="ĐA chuẩn tự chấm (VD: (10;14])" oninput="window.OTAP_WORD_EXAM.setRubricField(${i},${ri},'key',this.value)" style="flex:1 1 125px;padding:2px 6px;font-size:0.75rem;border-color:#10b981;color:#065f46;font-weight:700;"><input type="number" step="0.25" min="0.25" max="5" value="${r.pts||0.25}" onchange="window.OTAP_WORD_EXAM.setRubricField(${i},${ri},'pts',this.value)" style="width:52px;padding:2px 4px;font-size:0.75rem;text-align:center;"><button type="button" class="btn btn-ghost btn-sm" style="padding:1px 5px;font-size:0.72rem;color:#dc2626;" onclick="window.OTAP_WORD_EXAM.delRubricStep(${i},${ri})">✕</button></div>`).join("")}</div>`;
    }
    return`<div class="web-q-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px;">
        <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
          <b style="color:#1e3a8a;font-size:0.84rem;">Câu ${i+1}</b>${warnTags}
          <select onchange="window.OTAP_WORD_EXAM.changeType(${i},this.value)" style="width:auto;padding:2px 6px;font-size:0.76rem;font-weight:700;border-color:#0284c7;color:#0369a1;">
            <option value="mcq" ${q.type==="mcq"?"selected":""}>Trắc nghiệm</option>
            <option value="tf" ${q.type==="tf"?"selected":""}>Đúng / Sai</option>
            <option value="short" ${q.type==="short"?"selected":""}>Trả lời ngắn</option>
            <option value="essay" ${q.type==="essay"?"selected":""}>Tự luận</option>
          </select>
          <select onchange="window.OTAP_WORD_EXAM.setLesson(${i},this.value)" style="width:auto;max-width:205px;padding:2px 5px;font-size:0.76rem;">${optsHtml}</select>
          ${q.type!=="tf"?`<select onchange="window.OTAP_WORD_EXAM.setLevel(${i},this.value)" style="width:auto;padding:2px 5px;font-size:0.76rem;border-color:${q._missingLevelTag?"#f59e0b":"#cbd5e1"};"><option value="NB" ${q.level==="NB"?"selected":""}>NB</option><option value="TH" ${q.level==="TH"||!q.level?"selected":""}>TH</option><option value="VD" ${q.level==="VD"?"selected":""}>VD</option></select>`:`<span class="badge" style="background:#dcfce7;color:#166534;font-size:0.72rem;">4 ý Đ/S</span>`}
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

/* --- Build, Save & Preview Standard Exam Object --- */
function buildExamFromWord(toGvDraft){
  const list=global._mbAttachedExamQuestions||[];
  if(!list.length){alert("Chưa có câu hỏi nào từ file Word/PDF. Thầy hãy chọn file trước.");return null;}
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
  const newId=(toGvDraft?"DE_GV_IMP_":"DE_IMP_")+grade+"_"+Date.now();
  const finalQs=ordered.map((q,qi)=>({...q,id:`${newId}_Q${qi+1}`,grade,points:Number(q.points)||defaultPtsForType(q.type)}));
  const matMap=new Map();
  finalQs.forEach(q=>{
    const k=`${q.lessonId}|${q.type}|${q.type==="tf"?"TH":(q.level||"TH")}`;
    if(!matMap.has(k))matMap.set(k,{chapterId:q.chapterId,lessonId:q.lessonId,type:q.type,level:q.type==="tf"?"TH":(q.level||"TH"),count:0,pointsEach:q.points});
    matMap.get(k).count++;
  });
  const baseObj={
    id:newId,grade,chapterId:firstQ.chapterId||`T${grade}_C1`,lessonId:firstQ.lessonId||`T${grade}_C1_B1`,
    levelTier,title:rawTitle,durationMinutes,strictMode,password,maxTabSwitches:2,examCategory:"test",
    matrix:[...matMap.values()],sourceWordFile:global._mbAttachedFileName||"",
    isGvDraft:Boolean(toGvDraft),teacherDraftOnly:Boolean(toGvDraft),_updatedTs:Date.now()
  };
  baseObj.testSubCategory=typeof global.getTestExamSubCategory==="function"?global.getTestExamSubCategory(baseObj):"cuoi_ki_1";
  const nextNo=typeof global.getNextSequentialExamNumber==="function"?global.getNextSequentialExamNumber(grade,baseObj.testSubCategory,strictMode,"test",baseObj.lessonId):1;
  baseObj.seqNumber=nextNo;
  if(typeof global.otapBuildStandardExamTitle==="function")baseObj.title=global.otapBuildStandardExamTitle(baseObj,nextNo);
  return{examObj:baseObj,questions:finalQs};
}

function createAndSaveExamFromWord(toGvDraft){
  const list=global._mbAttachedExamQuestions||[];
  const missCnt=list.filter(q=>q._missingLevelTag||q._missingAnswer).length;
  if(missCnt>0&&!confirm(`⚠️ Còn ${missCnt} câu chưa đủ nhãn [NB/TH/VD] hoặc chưa rõ đáp án. Thầy vẫn muốn tiếp tục lưu đề & nạp Ngân hàng không?`))return;
  const built=buildExamFromWord(toGvDraft);
  if(!built)return;
  const {examObj,questions}=built;
  const localEx=global.otapReadJson("CUSTOM_MATRIX_EXAMS",[]);localEx.push(examObj);global.otapWriteJson("CUSTOM_MATRIX_EXAMS",localEx);
  const pools=global.otapReadJson("AI_CLONED_EXAM_POOLS",{});pools[examObj.id]=questions;global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
  if(toGvDraft&&typeof global.otapGetGvDraftExamIdsSet==="function"){
    const gvSet=global.otapGetGvDraftExamIdsSet();gvSet.add(examObj.id);global.otapWriteJson("OTAP_GV_DRAFT_EXAM_IDS_V25",[...gvSet]);
  }
  let bankRes={addedCount:0,skippedCount:0};
  if(typeof global.syncAiQuestionsToQuestionBank==="function")bankRes=global.syncAiQuestionsToQuestionBank([{examObj,questions}])||bankRes;
  if(typeof global.otapNormalizeAndRenumberAllExams==="function")global.otapNormalizeAndRenumberAllExams({silent:true,syncCloud:true});
  if(typeof global.syncExamToGoogleSheets==="function")global.syncExamToGoogleSheets(examObj,questions);
  if(typeof global.renderExamsPanel==="function"){const ep=document.getElementById("panel-exams");if(ep&&!ep.classList.contains("hidden"))global.renderExamsPanel();}
  if(typeof global.renderQuestionBankTreePanel==="function"){const bp=document.getElementById("panel-bank");if(bp&&!bp.classList.contains("hidden"))global.renderQuestionBankTreePanel();}
  alert(`✅ ĐÃ TẠO ĐỀ THÀNH CÔNG!\n• Tên đề: ${examObj.title}\n• Số câu: ${questions.length} câu (đã gắn nhãn 4 phần)\n• Lưu tại: ${toGvDraft?"🗂️ Đề GV soạn (Ẩn HS)":"Mục Đề kiểm tra đã chọn"}\n• Ngân hàng: +${bankRes.addedCount||0} câu mới (bỏ qua trùng ${bankRes.skippedCount||0}).`);
}

function previewRunWordExam(){const b=buildExamFromWord(false);if(b&&typeof global.beginExamSession==="function")global.beginExamSession({...b.examObj,id:"PREVIEW_IMP_"+Date.now()},b.questions);}
function importOnlyToBank(){
  const list=global._mbAttachedExamQuestions||[];
  if(!list.length){alert("Chưa có câu hỏi đính kèm để nạp Ngân hàng.");return;}
  if(typeof global.syncAiQuestionsToQuestionBank==="function"){const r=global.syncAiQuestionsToQuestionBank(list)||{};alert(`✅ Đã gắn nhãn & nạp ${r.addedCount??list.length} câu vào Ngân hàng!`);}
}
function clearAttached(){
  global._mbAttachedExamQuestions=[];global._mbAttachedFileName="";global._mbLastPdfFile=null;global._mbLastPdfDoc=null;
  const f=document.getElementById("mb-exam-file");if(f)f.value="";
  const b=document.getElementById("mb-attach-badge");if(b)b.innerText="Chưa đính kèm";
  const a=document.getElementById("btn-mb-ai-pdf");if(a)a.classList.add("hidden");
  const st=document.getElementById("mb-attach-status");if(st)st.innerText="Chọn file Word (.docx) hoặc PDF (.pdf) — web tự đọc MathType, nhận diện gạch chân đáp án, nén ảnh WebP & tách đủ 4 phần.";
  const l=document.getElementById("mb-attach-list");if(l)l.innerHTML="";
}

global.OTAP_WORD_EXAM={
  version:"3.9-v39-verified-chapter-essay",
  handleFileUpload,readPdfWithGeminiVision,splitInlineMcqOptions,renderList,changeType,setLesson,setLevel,setPoints,
  setMcqAns,setTfAns,setTfSubLevel,setShortAns,removeQuestion,setRubricField,addRubricStep,delRubricStep,aiGenerateGuidedStepsFromSolution,bulkApplyLesson,bulkApplyLevel,
  previewQuestion,editQuestion,createAndSaveExamFromWord,previewRunWordExam,importOnlyToBank,clearAttached,
  extractEssayRubricFromSolution,inferShortAnswerFromSolution,cleanTextNoise
};
})(window);
