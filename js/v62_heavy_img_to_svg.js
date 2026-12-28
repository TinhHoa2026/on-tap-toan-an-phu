(function(global){
"use strict";

/* =========================================================================
   V62 — TỰ ĐỘNG LỌC ẢNH NẶNG (>45KB) KHI ÚP WORD & ĐẨY VỀ SVG / SIÊU NHẸ
   1. Khi GV úp file Word có ảnh nặng:
      - Web CHẤP NHẬN bình thường, sau đó tự động lọc mọi ảnh nặng (>34KB):
        • Nếu nhận diện được hình học chuẩn (hình 3D, đồ thị, mô hình thực tế)
          và KHÔNG phải bảng số liệu → tự vẽ lại bằng thẻ [DIAGRAM:{...}] (SVG ~150 byte, nét 100%).
        • Với hình chụp bảng số liệu/hình đặc thù không thể suy từ chữ → tự nén
          thích ứng trên Canvas (nền trắng, WebP/JPEG) đảm bảo < 34KB siêu nhẹ, rõ nét.
   2. Trong bảng Quét lỗ hổng (mục "Ảnh nặng (>45KB): X câu"):
      - Gắn nút "🖼️ Lọc & Vẽ lại SVG ảnh nặng" + bấm thẳng vào thẻ vàng "Ảnh nặng"
        để xem danh sách câu ảnh nặng và xử lý 1 chạm về 0 câu ảnh nặng.
   ========================================================================= */

const HEAVY_THRESHOLD_CHARS=45000;
const TARGET_LIGHT_CHARS=34000;

function escHtmlV62(s){
  return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function getPlainTextV62(html){
  return String(html||"").replace(/<img[^>]*>/gi," ").replace(/<svg[\s\S]*?<\/svg>/gi," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
}

function findHeavyDataUrlsInHtmlV62(html,threshold){
  const lim=threshold||HEAVY_THRESHOLD_CHARS;
  const s=String(html||"");
  const out=[];
  const re=/src=["'](data:image\/[^"']+)["']/gi;
  let m;
  while((m=re.exec(s))!==null){
    if(m[1]&&m[1].length>=lim){
      out.push(m[1]);
    }
  }
  return out;
}

function isTableOrStatsQuestionV62(plainText){
  return /mẫu\s*số\s*liệu|bảng\s*(?:phân\s*bố|tần\s*số|thống\s*kê|số\s*liệu|biến\s*thiên)|ghép\s*nhóm|tứ\s*phân\s*vị|phương\s*sai|độ\s*lệch\s*chuẩn|nhóm\s*chứa\s*mốt/i.test(String(plainText||""));
}

function detectDeterministicSvgSpecV62(q){
  if(!q||typeof q!=="object")return null;
  const plainQ=getPlainTextV62(q.q||"");
  const plainSol=getPlainTextV62(q.solution||"");
  // Tuyệt đối không thay ảnh bảng số liệu / bảng biến thiên bằng hình học 3D/lực
  if(isTableOrStatsQuestionV62(plainQ))return null;

  // 1. Hình học không gian 3D chuẩn
  if(/hình\s*lập\s*phương/i.test(plainQ)){
    return {diagramType:"solid_3d",shape:"cube",labels:["A","B","C","D","A'","B'","C'","D'"]};
  }
  if(/hình\s*hộp\s*(?:chữ\s*nhật|ABCD\.A'B'C'D')/i.test(plainQ)){
    return {diagramType:"solid_3d",shape:"rectangular_prism",labels:["A","B","C","D","A'","B'","C'","D'"]};
  }
  if(/lăng\s*trụ\s*tam\s*giác|ABC\.A'B'C'/i.test(plainQ)){
    return {diagramType:"solid_3d",shape:"prism_tri",labels:["A","B","C","A'","B'","C'"]};
  }
  if(/hình\s*chóp\s*S\.ABCD/i.test(plainQ)){
    return {diagramType:"solid_3d",shape:"pyramid_quad",labels:["S","A","B","C","D"]};
  }
  if(/tứ\s*diện\s*(?:đều\s*)?(?:ABCD|S\.ABC)/i.test(plainQ)){
    return {diagramType:"solid_3d",shape:"tetrahedron",labels:/S\.ABC/i.test(plainQ)?["S","A","B","C"]:["A","B","C","D"]};
  }

  // 2. Mô hình thực tế / đo đạc / vectơ lực từ bộ giải cảnh có sẵn
  if(typeof global.otapAutoResolveBestSceneForContext==="function"){
    try{
      const best=global.otapAutoResolveBestSceneForContext(plainQ,plainSol,String(q.grade||"12"));
      if(best&&best.scene){
        const pClean={};
        if(best.params){
          ["f1Label","f2Label","angleDeg","cdLabel","acLabel","cables"].forEach(function(k){
            if(best.params[k]!==undefined&&best.params[k]!=="")pClean[k]=best.params[k];
          });
        }
        return Object.assign({diagramType:"realworld",scene:best.scene},pClean);
      }
    }catch(_){}
  }

  return null;
}

function compressDataUrlUnderLimitV62(dataUrl,maxChars){
  const limit=maxChars||TARGET_LIGHT_CHARS;
  if(!dataUrl||dataUrl.length<=limit)return Promise.resolve(dataUrl);

  return new Promise(function(resolve){
    const img=new Image();
    img.onload=function(){
      try{
        const origW=img.naturalWidth||img.width||640;
        const origH=img.naturalHeight||img.height||400;
        const steps=[
          {w:720,q:0.70,mime:"image/webp"},
          {w:620,q:0.60,mime:"image/webp"},
          {w:520,q:0.50,mime:"image/webp"},
          {w:440,q:0.42,mime:"image/webp"},
          {w:560,q:0.58,mime:"image/jpeg"},
          {w:460,q:0.46,mime:"image/jpeg"},
          {w:380,q:0.38,mime:"image/jpeg"},
          {w:320,q:0.32,mime:"image/jpeg"}
        ];
        let best=dataUrl;
        const canvas=document.createElement("canvas");
        const ctx=canvas.getContext("2d");

        for(let i=0;i<steps.length;i++){
          const st=steps[i];
          const scale=origW>st.w?(st.w/origW):1;
          const tw=Math.max(120,Math.round(origW*scale));
          const th=Math.max(80,Math.round(origH*scale));
          canvas.width=tw;
          canvas.height=th;
          ctx.fillStyle="#ffffff";
          ctx.fillRect(0,0,tw,th);
          ctx.drawImage(img,0,0,tw,th);
          let out="";
          try{out=canvas.toDataURL(st.mime,st.q);}catch(_){continue;}
          if(out&&out.length<best.length)best=out;
          if(best.length<=limit)break;
        }
        resolve(best);
      }catch(_){
        resolve(dataUrl);
      }
    };
    img.onerror=function(){resolve(dataUrl);};
    img.src=dataUrl;
  });
}

async function optimizeHeavyImagesInQuestionV62(q,opts){
  const o=opts||{};
  const threshold=o.threshold||TARGET_LIGHT_CHARS;
  const allowSvgReplace=o.allowSvgReplace!==false;
  if(!q||typeof q!=="object")return {changed:false,svgCount:0,compressedCount:0,savedBytes:0};

  let changed=false,svgCount=0,compressedCount=0,savedBytes=0;

  // 1. Kiểm tra xem phần đề bài có ảnh nặng và có thể chuyển sang SVG [DIAGRAM] không
  const qHeavy=findHeavyDataUrlsInHtmlV62(q.q,threshold);
  if(allowSvgReplace&&qHeavy.length>0){
    const svgSpec=detectDeterministicSvgSpecV62(q);
    if(svgSpec){
      let beforeLen=String(q.q||"").length;
      let nextQ=String(q.q||"");
      // Thay thế các thẻ <img src="data:image/..."> nặng trong đề bài bằng 1 thẻ [DIAGRAM:...] gọn nhẹ
      nextQ=nextQ.replace(/<img\b[^>]*src=["'](data:image\/[^"']+)["'][^>]*>/gi,function(full,src){
        return src.length>=threshold?"":full;
      }).trim();
      if(!/\[DIAGRAM\s*:/i.test(nextQ)){
        nextQ=(nextQ+" [DIAGRAM:"+JSON.stringify(svgSpec)+"]").trim();
      }
      q.q=nextQ;
      savedBytes+=Math.max(0,beforeLen-nextQ.length);
      svgCount++;
      changed=true;
    }
  }

  // 2. Nén siêu nhẹ (<34KB) mọi ảnh nặng còn lại trong q, solution, options, statements
  async function compressHtmlField(html){
    if(typeof html!=="string"||html.indexOf("data:image/")===-1)return html;
    const heavyList=findHeavyDataUrlsInHtmlV62(html,threshold);
    if(!heavyList.length)return html;
    let out=html;
    const seen=new Set();
    for(let i=0;i<heavyList.length;i++){
      const src=heavyList[i];
      if(seen.has(src))continue;
      seen.add(src);
      const light=await compressDataUrlUnderLimitV62(src,TARGET_LIGHT_CHARS);
      if(light&&light.length<src.length){
        out=out.split(src).join(light);
        savedBytes+=(src.length-light.length);
        compressedCount++;
        changed=true;
      }
    }
    return out;
  }

  q.q=await compressHtmlField(q.q);
  q.solution=await compressHtmlField(q.solution);
  if(Array.isArray(q.options)){
    for(let i=0;i<q.options.length;i++){
      q.options[i]=await compressHtmlField(q.options[i]);
    }
  }
  if(Array.isArray(q.statements)){
    for(let i=0;i<q.statements.length;i++){
      if(q.statements[i]){
        q.statements[i].text=await compressHtmlField(q.statements[i].text);
        if(q.statements[i].explain)q.statements[i].explain=await compressHtmlField(q.statements[i].explain);
      }
    }
  }

  if(changed){
    q._bankEditedTs=Date.now();
    q._mtNormalized=false;
    if(typeof global.applyMathTypeConversionToQuestion==="function"){
      try{global.applyMathTypeConversionToQuestion(q,false);}catch(_){}
    }
  }
  return {changed:changed,svgCount:svgCount,compressedCount:compressedCount,savedBytes:savedBytes};
}

/* =========================================================================
   PHẦN 1: TỰ ĐỘNG LỌC & VẼ LẠI SVG / NÉN SIÊU NHẸ NGAY KHI GV ÚP FILE WORD
   ========================================================================= */
function installWordUploadAutoSvgHookV62(){
  if(typeof global.handleWordFileUpload==="function"&&!global.handleWordFileUpload._v62Wrapped){
    const origUpload=global.handleWordFileUpload;
    const wrappedUpload=async function(event){
      await origUpload.apply(this,arguments);
      try{
        const lessonEl=document.getElementById("wu-lesson");
        const statusEl=document.getElementById("wu-status");
        const previewEl=document.getElementById("wu-preview-list");
        const draftKey=String(global.selectedFolderGrade||"12")+"_"+String((lessonEl&&lessonEl.value)||"");
        const list=(global.wordUploadDrafts&&global.wordUploadDrafts[draftKey])||[];
        if(!list.length)return;

        let totalSvg=0,totalComp=0,totalSaved=0;
        for(let i=0;i<list.length;i++){
          const res=await optimizeHeavyImagesInQuestionV62(list[i],{threshold:TARGET_LIGHT_CHARS,allowSvgReplace:true});
          totalSvg+=res.svgCount;
          totalComp+=res.compressedCount;
          totalSaved+=res.savedBytes;
        }

        if(totalSvg>0||totalComp>0){
          if(statusEl){
            const kbSaved=Math.round(totalSaved/1024);
            statusEl.innerHTML=statusEl.innerText
              +" <span style='display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;font-size:0.78rem;'>✨ Đã tự lọc ảnh nặng: "
              +(totalSvg>0?("vẽ lại "+totalSvg+" hình SVG chuẩn"):"")
              +(totalSvg>0&&totalComp>0?" + ":"")
              +(totalComp>0?("nén siêu nhẹ "+totalComp+" ảnh (<35KB)"):"")
              +" (giảm ~"+kbSaved+" KB)</span>";
          }
          // Cập nhật lại khung xem trước để GV thấy ngay hình SVG mới vẽ
          if(previewEl){
            previewEl.innerHTML=list.map(function(pq,idx){
              const typeLabel=pq.type==="tf"?"Đúng / Sai":(pq.type==="short"?"Trả lời ngắn":(pq.type==="essay"?"Tự luận":"Trắc nghiệm"));
              let extraHtml="";
              if(pq.type==="mcq"){
                extraHtml="<div style='font-size:0.88rem;color:var(--muted);margin-top:6px;'>Phương án: "+(pq.options||[]).join(" | ")+" <b>(Đáp án: "+("ABCD"[pq.answer]||"A")+")</b></div>";
              }else if(pq.type==="tf"){
                extraHtml="<ul style='margin:6px 0;padding-left:18px;font-size:0.88rem;'>"+(pq.statements||[]).map(function(st,sIdx){
                  return "<li><b>"+"abcd"[sIdx]+")</b> "+(st.level?"<b>["+st.level+"]</b> ":"")+st.text+" — <b>"+(st.correct?"Đúng":"Sai")+"</b></li>";
                }).join("")+"</ul>";
              }else if(pq.type==="short"){
                extraHtml="<div style='font-size:0.88rem;color:var(--success);margin-top:6px;'><b>Đáp án ngắn:</b> "+escHtmlV62(pq.answer)+"</div>";
              }
              const solHtml=typeof global.formatSolutionHtml==="function"?global.formatSolutionHtml(pq.solution,pq):(pq.solution||"");
              return "<div class='preview-q-item'><div>"+(pq.type==="tf"?"<span class='badge' style='background:#dcfce7;color:#166534;'>"+typeLabel+"</span>":"<span class='badge'>"+typeLabel+"</span>")+" <b>Câu "+(idx+1)+":</b> "+(pq.type!=="tf"&&pq.level?"<b>["+pq.level+"]</b> ":"")+pq.q+"</div>"+extraHtml+"<div class='solution-box'><b>Lời giải:</b> "+solHtml+"</div></div>";
            }).join("");
            if(typeof global.renderMath==="function")global.renderMath();
          }
        }
      }catch(_){}
    };
    wrappedUpload._v62Wrapped=true;
    global.handleWordFileUpload=wrappedUpload;
  }
}

/* =========================================================================
   PHẦN 2: QUÉT & XỬ LÝ 1 CHẠM CÁC CÂU "ẢNH NẶNG (>45KB)" ĐANG CÓ TRÊN WEB
   ========================================================================= */
function collectHeavyImageQuestionsV62(){
  const found=[];
  const seen=new Set();

  function inspectQ(q,sourceLabel,poolKey){
    if(!q||typeof q!=="object")return;
    const rawAll=String(q.q||"")+String(q.solution||"")+(Array.isArray(q.options)?q.options.join(""):"");
    const heavies=findHeavyDataUrlsInHtmlV62(rawAll,HEAVY_THRESHOLD_CHARS);
    if(!heavies.length)return;
    const qid=String(q.id||("NOID_"+found.length));
    if(seen.has(qid))return;
    seen.add(qid);
    const maxLen=heavies.reduce(function(m,s){return Math.max(m,s.length);},0);
    const svgSpec=detectDeterministicSvgSpecV62(q);
    found.push({
      id:qid,
      q:q,
      grade:String(q.grade||"?"),
      lessonId:String(q.lessonId||q.chapterId||""),
      sourceLabel:sourceLabel,
      poolKey:poolKey||"",
      maxKb:Math.round(maxLen/1024),
      previewSrc:heavies[0],
      svgSpec:svgSpec
    });
  }

  (global.ALL_QUESTIONS||[]).forEach(function(q){inspectQ(q,"Ngân hàng","");});
  const pools=global.PUBLISHED_EXAM_POOLS||{};
  Object.keys(pools).forEach(function(exId){
    (pools[exId]||[]).forEach(function(q){inspectQ(q,"Đề "+exId,exId);});
  });
  return found;
}

function syncUpdatedQuestionAcrossStoresV62(qObj){
  if(!qObj||!qObj.id)return;
  const qid=String(qObj.id);
  // 1. ALL_QUESTIONS
  if(Array.isArray(global.ALL_QUESTIONS)){
    for(let i=0;i<global.ALL_QUESTIONS.length;i++){
      if(global.ALL_QUESTIONS[i]&&String(global.ALL_QUESTIONS[i].id)===qid){
        global.ALL_QUESTIONS[i]=qObj;
      }
    }
  }
  // 2. CUSTOM_WORD_QUESTIONS
  try{
    if(typeof global.otapReadJson==="function"&&typeof global.otapWriteJson==="function"){
      const saved=global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]);
      let hit=false;
      for(let i=0;i<saved.length;i++){
        if(saved[i]&&String(saved[i].id)===qid){saved[i]=qObj;hit=true;}
      }
      if(hit)global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
    }
  }catch(_){}
  // 3. PUBLISHED_EXAM_POOLS
  try{
    const pools=global.PUBLISHED_EXAM_POOLS||{};
    Object.keys(pools).forEach(function(k){
      const arr=pools[k];
      if(!Array.isArray(arr))return;
      for(let i=0;i<arr.length;i++){
        if(arr[i]&&String(arr[i].id)===qid)arr[i]=qObj;
      }
    });
  }catch(_){}
}

function openHeavyImageOptimizerModalV62(){
  let modal=document.getElementById("v62-heavy-img-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v62-heavy-img-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1380";
    modal.onclick=function(ev){if(ev.target===modal)modal.classList.add("hidden");};
    modal.innerHTML=
      "<div class='modal-box' style='max-width:860px;width:96vw;max-height:88vh;overflow-y:auto;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;'>"
          +"<h3 style='margin:0;color:#b45309;font-size:1.02rem;'>🖼️ XỬ LÝ ẢNH NẶNG (&gt;45KB) → VẼ LẠI SVG / NÉN SIÊU NHẸ</h3>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v62-heavy-img-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
        +"<div id='v62-heavy-summary' style='font-size:0.84rem;color:#334155;margin-bottom:10px;'></div>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;'>"
          +"<button type='button' id='v62-btn-fix-all' class='btn btn-success btn-sm' onclick='window.OTAP_V62.optimizeAllHeavyQuestions()'>⚡ Tự động xử lý tất cả (Vẽ lại SVG + Nén &lt;35KB)</button>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick='window.OTAP_V62.refreshModalList()'>🔄 Quét lại</button>"
        +"</div>"
        +"<div id='v62-heavy-list' style='display:grid;gap:8px;'></div>"
      +"</div>";
    document.body.appendChild(modal);
  }
  modal.classList.remove("hidden");
  refreshHeavyImageModalListV62();
}

function refreshHeavyImageModalListV62(){
  const sumEl=document.getElementById("v62-heavy-summary");
  const listEl=document.getElementById("v62-heavy-list");
  const fixAllBtn=document.getElementById("v62-btn-fix-all");
  const items=collectHeavyImageQuestionsV62();
  global._v62HeavyItems=items;

  if(fixAllBtn)fixAllBtn.style.display=items.length>0?"":"none";
  if(sumEl){
    sumEl.innerHTML=items.length>0
      ?("Phát hiện <b>"+items.length+" câu</b> có ảnh nhúng nặng (&gt;45KB). Bấm <b>⚡ Tự động xử lý tất cả</b> để tự vẽ lại SVG chuẩn cho hình học và nén siêu nhẹ (&lt;35KB) cho bảng số liệu/hình chụp.")
      :"<span style='color:#059669;font-weight:700;'>✅ Tuyệt vời! Không còn câu nào bị ảnh nặng (&gt;45KB) trên toàn hệ thống.</span>";
  }
  if(!listEl)return;
  if(!items.length){
    listEl.innerHTML="<div style='padding:14px;text-align:center;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:8px;color:#065f46;font-weight:700;'>🎉 0 câu ảnh nặng — Web đang ở trạng thái siêu nhẹ!</div>";
    return;
  }

  listEl.innerHTML=items.map(function(it,idx){
    const plainPreview=getPlainTextV62(it.q.q||"").slice(0,130);
    const planBadge=it.svgSpec
      ?"<span style='padding:2px 7px;border-radius:999px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;font-size:0.74rem;font-weight:700;'>🎨 Tự vẽ lại SVG chuẩn (~150 byte)</span>"
      :"<span style='padding:2px 7px;border-radius:999px;background:#eff6ff;border:1px solid #93c5fd;color:#1d4ed8;font-size:0.74rem;font-weight:700;'>🗜️ Nén siêu nhẹ &lt;35KB (giữ nguyên bảng/hình)</span>";
    return "<div style='display:flex;gap:10px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:10px;'>"
      +"<div style='display:flex;gap:10px;align-items:flex-start;flex:1;min-width:260px;'>"
        +"<img src='"+it.previewSrc+"' alt='preview' style='width:86px;height:64px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;flex-shrink:0;'>"
        +"<div style='font-size:0.82rem;line-height:1.4;'>"
          +"<div><b>#"+(idx+1)+" [Toán "+escHtmlV62(it.grade)+" · "+escHtmlV62(it.lessonId)+"]</b> <span style='color:#b45309;font-weight:800;'>"+it.maxKb+" KB</span> · <span style='color:#64748b;'>"+escHtmlV62(it.sourceLabel)+"</span></div>"
          +"<div style='color:#334155;margin:3px 0;'>"+escHtmlV62(plainPreview)+"...</div>"
          +"<div>"+planBadge+"</div>"
        +"</div>"
      +"</div>"
      +"<div style='display:flex;gap:6px;flex-wrap:wrap;align-items:center;'>"
        +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V62.optimizeSingleHeavy("+idx+")'>⚡ Tối ưu câu này</button>"
        +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v62-heavy-img-modal').classList.add('hidden');openEditQuestionModal('"+escHtmlV62(it.id)+"')\">✏️ Sửa / Vẽ SVG</button>"
      +"</div>"
    +"</div>";
  }).join("");
}

async function optimizeSingleHeavyByIndexV62(idx){
  const items=global._v62HeavyItems||[];
  const it=items[idx];
  if(!it||!it.q)return;
  const res=await optimizeHeavyImagesInQuestionV62(it.q,{threshold:TARGET_LIGHT_CHARS,allowSvgReplace:true});
  syncUpdatedQuestionAcrossStoresV62(it.q);
  refreshHeavyImageModalListV62();
  if(global.OTAP_V47&&typeof global.OTAP_V47.runSiteAudit==="function"){
    try{global.OTAP_V47.runSiteAudit();}catch(_){}
  }
  if(res.changed){
    const kb=Math.round(res.savedBytes/1024);
    const sumEl=document.getElementById("v62-heavy-summary");
    if(sumEl)sumEl.innerHTML="✅ Đã tối ưu câu <b>"+escHtmlV62(it.id)+"</b> ("+(res.svgCount>0?"vẽ lại SVG chuẩn":"nén siêu nhẹ <35KB")+", giảm <b>~"+kb+" KB</b>)!";
  }
}

async function optimizeAllHeavyQuestionsV62(){
  const items=collectHeavyImageQuestionsV62();
  if(!items.length){
    refreshHeavyImageModalListV62();
    return;
  }
  const btn=document.getElementById("v62-btn-fix-all");
  if(btn){btn.disabled=true;btn.textContent="⏳ Đang tối ưu "+items.length+" câu ảnh nặng...";}

  let totalSvg=0,totalComp=0,totalSaved=0;
  for(let i=0;i<items.length;i++){
    const res=await optimizeHeavyImagesInQuestionV62(items[i].q,{threshold:TARGET_LIGHT_CHARS,allowSvgReplace:true});
    syncUpdatedQuestionAcrossStoresV62(items[i].q);
    totalSvg+=res.svgCount;
    totalComp+=res.compressedCount;
    totalSaved+=res.savedBytes;
  }

  if(btn){btn.disabled=false;btn.textContent="⚡ Tự động xử lý tất cả (Vẽ lại SVG + Nén <35KB)";}
  refreshHeavyImageModalListV62();
  if(global.OTAP_V47&&typeof global.OTAP_V47.runSiteAudit==="function"){
    try{global.OTAP_V47.runSiteAudit();}catch(_){}
  }
  alert("✅ ĐÃ XỬ LÝ XONG "+items.length+" CÂU ẢNH NẶNG!\n• Đã vẽ lại SVG chuẩn: "+totalSvg+" câu\n• Đã nén siêu nhẹ (<35KB): "+totalComp+" ảnh\n• Tổng dung lượng tiết kiệm: ~"+Math.round(totalSaved/1024)+" KB\n\n(Nếu đây là câu trong Đề đã phát hành, thầy nhớ bấm đồng bộ GitHub để lưu bản siêu nhẹ lên web.)");
}

function decorateHeavyImageCardInWorkbenchV62(){
  try{
    // 1. Gắn nút "🖼️ Tối ưu ảnh nặng → SVG" ngay cạnh nút "🔧 Tự sửa lỗi LaTeX (1 chạm)"
    const topBar=document.getElementById("v47-top-action-msg")&&document.getElementById("v47-top-action-msg").previousElementSibling;
    if(topBar&&!document.getElementById("v62-btn-open-heavy-opt")){
      const btn=document.createElement("button");
      btn.id="v62-btn-open-heavy-opt";
      btn.type="button";
      btn.className="btn btn-outline btn-sm";
      btn.style.cssText="border-color:#d97706;color:#b45309;font-weight:700;";
      btn.textContent="🖼️ Lọc ảnh nặng → SVG";
      btn.onclick=openHeavyImageOptimizerModalV62;
      topBar.appendChild(btn);
    }

    // 2. Làm cho thẻ vàng "Ảnh nặng (>45KB)" bấm vào mở ngay hộp thoại xử lý
    const box=document.getElementById("v47-audit-results-box");
    if(box){
      box.querySelectorAll("div").forEach(function(div){
        if(div.children.length===2&&div.firstElementChild&&/Ảnh nặng \(>45KB\)/i.test(div.firstElementChild.textContent||"")){
          if(!div.dataset.v62Bound){
            div.dataset.v62Bound="1";
            div.style.cursor="pointer";
            div.title="Bấm để xem & chuyển ảnh nặng sang SVG / nén siêu nhẹ (<35KB)";
            div.onclick=openHeavyImageOptimizerModalV62;
          }
        }
      });
    }
  }catch(_){}
}

function initV62(){
  installWordUploadAutoSvgHookV62();
  if(global.OTAP_V47&&typeof global.OTAP_V47.runSiteAudit==="function"&&!global.OTAP_V47.runSiteAudit._v62Wrapped){
    const origAudit=global.OTAP_V47.runSiteAudit;
    const wrappedAudit=function(){
      const r=origAudit.apply(this,arguments);
      setTimeout(decorateHeavyImageCardInWorkbenchV62,60);
      return r;
    };
    wrappedAudit._v62Wrapped=true;
    global.OTAP_V47.runSiteAudit=wrappedAudit;
  }
  decorateHeavyImageCardInWorkbenchV62();
}

initV62();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",initV62);
}
setTimeout(initV62,900);

global.OTAP_V62={
  version:"62.0-heavy-img-to-svg",
  openHeavyOptimizerModal:openHeavyImageOptimizerModalV62,
  refreshModalList:refreshHeavyImageModalListV62,
  optimizeSingleHeavy:optimizeSingleHeavyByIndexV62,
  optimizeAllHeavyQuestions:optimizeAllHeavyQuestionsV62,
  optimizeQuestionImages:optimizeHeavyImagesInQuestionV62
};
})(window);
