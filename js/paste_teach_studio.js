(function(global){
"use strict";

let _pastedImgDataUrl="";
let _generatedSvgHtml="";

function escH(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function setStatus(htmlMsg,isErr){
  const el=document.getElementById("eq-paste-status");
  if(!el)return;
  el.style.color=isErr?"#dc2626":"#0f766e";
  el.innerHTML=htmlMsg;
}

function cleanPastedMathText(raw){
  let s=String(raw||"").normalize("NFC")
    .replace(/\u00A0/g," ").replace(/[\u200B\u200C\u200D\uFEFF]/g,"")
    .replace(/\\text\{\s*([^}]*)\s*\}/g," $1 ")
    .replace(/\\mathrm\{\s*([^}]*)\s*\}/g," $1 ")
    .replace(/(\d)\s*\{\s*,\s*\}\s*(\d)/g,"$1,$2")
    .replace(/\b(km|m|cm)\s*\/\s*min\b/gi,"$1/phút")
    .replace(/\b(km|m)\s*\/\s*hrs?\b/gi,"$1/giờ")
    .replace(/\\left\s*([\(\[\{|.])/g,"$1").replace(/\\right\s*([\)\]\}\|.])/g,"$1")
    .replace(/\\dfrac(?![a-zA-Z])/g,"\\frac").replace(/\\tfrac(?![a-zA-Z])/g,"\\frac")
    .replace(/\\leqslant(?![a-zA-Z])/g,"\\le").replace(/\\geqslant(?![a-zA-Z])/g,"\\ge")
    .replace(/\\neq(?![a-zA-Z])/g,"\\ne").replace(/\\tg(?![a-zA-Z])/g,"\\tan")
    .replace(/\\cotg(?![a-zA-Z])/g,"\\cot")
    .replace(/[−–—]/g,"-");
  return s.replace(/[ \t]{2,}/g," ").trim();
}

function parsePastedQuestionText(rawText){
  const text=cleanPastedMathText(rawText);
  const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if(!lines.length)return null;
  let stemLines=[],options=[],statements=[],solutionLines=[];
  let mode="stem",explicitAns="",type="short",level="";

  const firstM=lines[0].match(/^(?:câu|bài)\s*\d+\s*[:.\)]?\s*(?:\[(NB|TH|VD|VDC|VDT)\]\s*)?/i);
  if(firstM){
    if(firstM[1]){
      const lv=firstM[1].toUpperCase();
      level=lv.startsWith("NB")?"NB":(lv.startsWith("TH")?"TH":"VD");
    }
    lines[0]=lines[0].slice(firstM[0].length).trim();
  }

  for(const rawLn of lines){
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

function applyParsedToEditModal(parsed,svgHtmlOpt){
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

  let finalQ=parsed.q||"";
  const svgToAttach=svgHtmlOpt||_generatedSvgHtml||"";
  if(svgToAttach&&!finalQ.includes("<svg")){
    finalQ=(finalQ?finalQ+"\n":"")+svgToAttach;
  }
  if(qEl&&finalQ)qEl.value=finalQ;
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
  if(ansEl&&parsed.answer!==undefined&&parsed.answer!=="")ansEl.value=String(parsed.answer);
  if(solEl&&parsed.solution)solEl.value=parsed.solution;
  const teachChk=document.getElementById("eq-teach-rw-exemplar");
  if(teachChk)teachChk.checked=true;
}

async function handlePasteEvent(ev){
  const cb=ev.clipboardData||global.clipboardData;
  if(!cb)return;
  const items=Array.from(cb.items||[]);
  const imgItem=items.find(it=>it.type&&it.type.startsWith("image/"));
  if(imgItem){
    ev.preventDefault();
    const file=imgItem.getAsFile();
    if(file)await loadImageFileForRedraw(file);
    return;
  }
  const htmlClip=cb.getData("text/html")||"";
  const mImg=htmlClip.match(/<img[^>]+src=["'](data:image\/[^"']+)["']/i);
  if(mImg){
    _pastedImgDataUrl=mImg[1];
    renderPastedImagePreview();
  }
}

async function loadImageFileForRedraw(file){
  if(!file)return;
  setStatus("⏳ Đang nạp & nén ảnh vừa dán...");
  const rawUrl=await new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=rej;fr.readAsDataURL(file);});
  _pastedImgDataUrl=(typeof global.compressImageDataUrl==="function")
    ?await global.compressImageDataUrl(rawUrl,920,0.78).catch(()=>rawUrl)
    :rawUrl;
  _generatedSvgHtml="";
  renderPastedImagePreview();
  setStatus("✔ Đã nhận ảnh! Bấm <b>🎨 Vẽ lại ảnh thành SVG</b> (nếu là hình minh họa) hoặc <b>📖 Đọc ảnh đề + Vẽ SVG</b> (nếu là ảnh chụp câu hỏi có công thức MathType).");
}

function renderPastedImagePreview(){
  const box=document.getElementById("eq-paste-img-preview");
  if(!box)return;
  if(!_pastedImgDataUrl&&!_generatedSvgHtml){box.classList.add("hidden");box.innerHTML="";return;}
  box.classList.remove("hidden");
  box.innerHTML=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;align-items:start;">
    ${_pastedImgDataUrl?`<div style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:6px;text-align:center;"><div style="font-size:0.73rem;font-weight:700;color:#475569;margin-bottom:4px;">📷 Ảnh gốc vừa dán</div><img src="${_pastedImgDataUrl}" style="max-width:100%;max-height:170px;border-radius:6px;"></div>`:""}
    ${_generatedSvgHtml?`<div style="background:#fff;border:1.5px solid #10b981;border-radius:8px;padding:6px;text-align:center;"><div style="font-size:0.73rem;font-weight:700;color:#059669;margin-bottom:4px;">✨ Hình SVG đã vẽ lại (siêu nhẹ ${Math.round(_generatedSvgHtml.length/1024*10)/10} KB)</div>${_generatedSvgHtml}</div>`:""}
  </div>`;
}

function validateAndWrapSvg(rawSvg){
  const m=String(rawSvg||"").match(/<svg\b[\s\S]*?<\/svg>/i);
  if(!m)return"";
  let svg=m[0].replace(/<script\b[\s\S]*?<\/script>/gi,"").replace(/\son[a-z]+\s*=\s*["'][^"']*["']/gi,"");
  if(!/viewBox\s*=/i.test(svg))svg=svg.replace(/<svg\b/i,'<svg viewBox="0 0 460 280"');
  if(!/xmlns\s*=/i.test(svg))svg=svg.replace(/<svg\b/i,'<svg xmlns="http://www.w3.org/2000/svg"');
  if(typeof DOMParser!=="undefined"){
    const doc=new DOMParser().parseFromString(svg,"image/svg+xml");
    if(doc.querySelector("parsererror"))return"";
  }
  return`<div class="ms-svg-wrap" style="margin:8px auto;text-align:center;">${svg}</div>`;
}

async function convertPastedImageWithAi(mode){
  const apiKey=(typeof global.athGetGeminiApiKey==="function"?global.athGetGeminiApiKey():"")||(document.getElementById("ai-gemini-key")?.value||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  if(!apiKey){setStatus("❌ Cần nhập Gemini API Key trước để AI vẽ lại ảnh bằng SVG hoặc đọc ảnh chụp công thức.",true);return;}
  if(!_pastedImgDataUrl){setStatus("❌ Chưa có ảnh nào được dán! Thầy bấm vào ô dán rồi nhấn Ctrl+V ảnh (hoặc chọn file ảnh).",true);return;}
  const mB=_pastedImgDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if(!mB){setStatus("❌ Định dạng ảnh không hợp lệ.",true);return;}

  const isFullOcr=(mode==="full_ocr");
  setStatus(isFullOcr?"⏳ AI đang đọc toàn bộ chữ + công thức MathType từ ảnh & vẽ lại hình minh họa bằng SVG...":"⏳ AI đang phân tích hình gốc & vẽ lại hình SVG sắc nét, chuẩn xác, dung lượng nhẹ...");
  const curStem=(document.getElementById("eq-paste-input")?.value||document.getElementById("eq-q")?.value||"").slice(0,400);

  const prompt=isFullOcr
    ?`Bạn là Chuyên gia Toán THPT & Đồ họa Vector SVG. Từ ảnh chụp bài toán đính kèm:
1) Đọc chính xác toàn bộ đề bài, công thức MathType (chuyển về LaTeX chuẩn đặt trong $...$, dùng dấu phẩy thập phân kiểu Việt Nam, đơn vị km/phút, m/s...), các phương án/ý (nếu có), đáp án và lời giải (nếu có trong ảnh).
2) Nếu trong ảnh có HÌNH VẼ MINH HỌA / ĐỒ THỊ / BẢNG BIẾN THIÊN / HÌNH HỌC 2D-3D: hãy VẼ LẠI ĐÚNG HÌNH ĐÓ thành 1 mã <svg viewBox="0 0 460 280" width="100%" xmlns="http://www.w3.org/2000/svg">...</svg> thật đẹp, sắc nét, chuẩn SGK Việt Nam, nhãn chữ tròn rõ có viền trắng paint-order="stroke" stroke="#fff" stroke-width="3.5", KHÔNG che hình, khớp 100% số liệu & ký hiệu trong ảnh gốc. Nếu ảnh không có hình minh họa thì để "svg":"" .
CHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON:
{"type":"mcq|tf|short|essay","level":"NB|TH|VD","q":"...","options":["...","...","...","..."],"statements":[{"text":"...","correct":true}],"answer":"...","solution":"...","svg":"<svg ...>...</svg>"}`
    :`Bạn là Chuyên gia Đồ họa Vector Toán học THPT. Hãy VẼ LẠI hình vẽ trong ảnh đính kèm thành mã SVG sắc nét, giống hệt bố cục, hình dạng, màu sắc hài hòa, ký hiệu đỉnh và các số liệu của ảnh gốc (bối cảnh bài toán: "${curStem}").
YÊU CẦU NGHIÊM NGẶT:
- Dùng đúng 1 thẻ <svg viewBox="0 0 460 280" width="100%" style="max-width:460px;height:auto;display:block;margin:6px auto;background:#fff;border-radius:10px;border:1px solid #e2e8f0" xmlns="http://www.w3.org/2000/svg">...</svg>.
- Nhãn chữ tiếng Việt có dấu chuẩn, font 'Be Vietnam Pro','KaTeX_Main',serif, thêm viền trắng paint-order="stroke" stroke="#ffffff" stroke-width="3.5" để không bao giờ che nét vẽ.
- CHỈ vẽ đúng dữ kiện có trong ảnh gốc, KHÔNG bịa thêm công thức hay lộ đáp án. Không dùng <script>.
CHỈ TRẢ VỀ MÃ <svg ...>...</svg> THUẦN (không bọc markdown thừa).`;

  try{
    const models=typeof global.otapDiscoverPriorityGeminiModels==="function"?await global.otapDiscoverPriorityGeminiModels(apiKey):["gemini-2.5-flash"];
    const url="https://generativelanguage.googleapis.com/v1beta/models/"+(models[0]||"gemini-2.5-flash")+":generateContent?key="+encodeURIComponent(apiKey);
    const resp=await fetch(url,{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({
        contents:[{parts:[{text:prompt},{inline_data:{mime_type:mB[1],data:mB[2]}}]}],
        generationConfig:{temperature:0.15,maxOutputTokens:8192}
      })
    });
    if(!resp.ok)throw new Error("HTTP "+resp.status);
    const data=await resp.json();
    const outTxt=data?.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("\n")||"";
    if(isFullOcr){
      const mJ=outTxt.match(/\{[\s\S]*\}/);
      if(!mJ)throw new Error("AI không trả về JSON hợp lệ.");
      const obj=JSON.parse(mJ[0]);
      const validSvg=obj.svg?validateAndWrapSvg(obj.svg):"";
      _generatedSvgHtml=validSvg;
      renderPastedImagePreview();
      applyParsedToEditModal({
        type:["mcq","tf","short","essay"].includes(obj.type)?obj.type:"short",
        level:["NB","TH","VD"].includes(String(obj.level||"").toUpperCase())?String(obj.level).toUpperCase():"VD",
        q:cleanPastedMathText(obj.q||""),
        options:Array.isArray(obj.options)?obj.options.map(cleanPastedMathText):[],
        statements:Array.isArray(obj.statements)?obj.statements.map(s=>({text:cleanPastedMathText(s.text||""),correct:Boolean(s.correct)})):[],
        answer:obj.answer!==undefined?String(obj.answer):"",
        solution:cleanPastedMathText(obj.solution||"")
      },validSvg);
      setStatus(`✅ Đã đọc xong toàn bộ câu hỏi từ ảnh${validSvg?" & vẽ lại hình bằng SVG siêu nhẹ":""}! Thầy kiểm lại nội dung bên dưới rồi bấm <b>💾 Lưu thay đổi</b>.`);
    }else{
      const validSvg=validateAndWrapSvg(outTxt);
      if(!validSvg)throw new Error("Mã SVG AI sinh ra chưa hợp lệ — thầy bấm thử lại lần nữa nhé.");
      _generatedSvgHtml=validSvg;
      renderPastedImagePreview();
      const qEl=document.getElementById("eq-q");
      if(qEl){
        const stripped=qEl.value.replace(/<div class="ms-svg-wrap[\s\S]*?<\/svg><\/div>|<svg\b[\s\S]*?<\/svg>/gi,"").trim();
        qEl.value=(stripped?stripped+"\n":"")+validSvg;
      }
      setStatus(`✅ Đã vẽ lại ảnh thành <b>SVG sắc nét (${Math.round(validSvg.length/1024*10)/10} KB)</b> và gắn sẵn vào câu hỏi! Kiểm tra hình bên phải rồi bấm <b>💾 Lưu thay đổi</b>.`);
    }
  }catch(err){
    setStatus("❌ Lỗi xử lý ảnh với AI: "+escH(err.message||err),true);
  }
}

function applyPastedTextNow(){
  const raw=document.getElementById("eq-paste-input")?.value||"";
  if(!raw.trim()){
    if(_pastedImgDataUrl){convertPastedImageWithAi("full_ocr");return;}
    setStatus("⚠️ Thầy hãy dán nội dung câu hỏi (hoặc Ctrl+V ảnh) vào ô trước nhé.",true);
    return;
  }
  const parsed=parsePastedQuestionText(raw);
  if(!parsed||!parsed.q){setStatus("❌ Không đọc được nội dung câu hỏi từ đoạn vừa dán.",true);return;}
  applyParsedToEditModal(parsed,_generatedSvgHtml);
  setStatus(`✅ Đã rã công thức & điền câu hỏi dạng <b>${parsed.type.toUpperCase()}</b> vào khung sửa bên dưới! Kiểm tra lại đáp án rồi bấm <b>💾 Lưu thay đổi</b> (AI sẽ tự học bài toán thực tế này).`);
}

function clearPasteBox(){
  _pastedImgDataUrl="";_generatedSvgHtml="";
  const ta=document.getElementById("eq-paste-input");if(ta)ta.value="";
  const fi=document.getElementById("eq-paste-img-file");if(fi)fi.value="";
  renderPastedImagePreview();
  setStatus("Dán chữ/MathType/LaTeX hoặc Ctrl+V ảnh đề từ Word/PDF/Web vào ô trên.");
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
    mem.learnedPatterns=mem.learnedPatterns.filter(p=>p&&p.title!==entry.title);
    mem.learnedPatterns.push(entry);
    if(mem.learnedPatterns.length>45)mem.learnedPatterns=mem.learnedPatterns.slice(-45);
    global.otapSaveSelfLearnMemory(mem);
    if(typeof global.otapHasSavedGitHubToken==="function"&&global.otapHasSavedGitHubToken()&&typeof global.otapPushSelfLearnKnowledgeToGitHub==="function"){
      global.otapPushSelfLearnKnowledgeToGitHub(true).catch(()=>{});
    }
    return true;
  }catch(_){return false;}
}

global.OTAP_PASTE_TEACH={
  version:"1.0-v34-paste-svg-teach-ai",
  cleanPastedMathText,
  parsePastedQuestionText,
  handlePasteEvent,
  loadImageFileForRedraw,
  convertPastedImageWithAi,
  applyPastedTextNow,
  clearPasteBox,
  validateAndWrapSvg,
  saveTeacherRealworldExemplar
};
})(window);
