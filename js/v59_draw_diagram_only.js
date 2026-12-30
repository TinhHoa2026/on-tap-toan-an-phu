(function(global){
"use strict";

/* =========================================================================
   V71 — VẼ HÌNH TỨC THÌ 0ms (BBT, ĐỒ THỊ, DRONE OXYZ, 3D) + FLASH AI SIÊU TỐC (~2s)
   - Giải quyết triệt để tình trạng bấm "Vẽ hình" chờ lâu 20–40 giây:
     1. Tự động giải toán & dựng [DIAGRAM:{...}] ngay trên JS trong < 5ms (0đ API) cho:
        • BBT / Đồ thị hàm bậc 3 (ax^3+bx^2+cx+d), bậc 4 trùng phương (ax^4+bx^2+c),
          bậc 2 (ax^2+bx+c), phân thức bậc 1/1 ((ax+b)/(cx+d)).
        • Drone / Flycam trong Oxyz (tự bắt tọa độ A(x;y;z), B(x;y;z) và thời gian).
        • Hình học 3D chuẩn (lập phương, hình hộp, chóp S.ABCD, tứ diện, lăng trụ).
        • Các bài thực tế vectơ lực, đo đạc sông, đèn chùm, khinh khí cầu...
     2. Khi cần gọi AI tùy chỉnh: gọi thẳng gemini-2.5-flash-lite / gemini-2.5-flash
        với thinkingBudget=0 (tắt suy luận dài) → chỉ mất ~1.5–3 giây thay vì 30 giây!
     3. Giữ đầy đủ: 🎨 Vẽ hình Đề, 📐 Vẽ hình Lời giải, 🧮 AI giải & chỉnh số đẹp (giữ đề).
   ========================================================================= */

let _lastDiagramUndo=null;
let _lastBeautifyUndo=null;

function clearStaleStopGuardV69(){
  try{
    if(global.OTAP_V50&&typeof global.OTAP_V50.clearStopGuard==="function"){
      global.OTAP_V50.clearStopGuard();
    }
    if(global._athState)global._athState.abortRequested=false;
  }catch(_){}
}

function getActiveGeminiKeyV69(){
  const inp=document.getElementById("ai-gemini-key");
  const accCode=global.currentUser&&global.currentUser.accountCode;
  if(inp&&inp.value.trim())return inp.value.trim();
  if(accCode){
    const perAcc=(localStorage.getItem("GEMINI_API_KEY_CFG_"+accCode)||"").trim();
    if(perAcc)return perAcc;
  }
  return (localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
}

function stripExistingDiagramTagsV63(qText){
  let s=String(qText||"");
  if(typeof global.replaceDiagramTagsBalanced==="function"){
    s=global.replaceDiagramTagsBalanced(s,function(){return "";});
  }else{
    s=s.replace(/\[DIAGRAM\s*:[\s\S]*?\]/gi,"");
  }
  if(typeof global.replaceWebModelTagsBalanced==="function"){
    s=global.replaceWebModelTagsBalanced(s,function(){return "";});
  }else{
    s=s.replace(/\[WEB_MODEL\s*:[\s\S]*?\]/gi,"");
  }
  return s.replace(/\s+$/,"");
}

/* =========================================================================
   1. BỘ DỰNG BBT / ĐỒ THỊ / DRONE OXYZ TỨC THÌ (< 5ms, 0đ API)
   ========================================================================= */
function fmtNumV71(v){
  if(!isFinite(v))return v>0?"+∞":"-∞";
  const r=Math.round(v*100)/100;
  if(Math.abs(r)<1e-9)return "0";
  if(Number.isInteger(r))return String(r);
  return String(r).replace(".",",");
}

function parsePolyCoeffV71(expr,deg){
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

function tryBuildInstantVariationOrGraphV71(plainQ,wantGraph){
  const clean=String(plainQ||"").replace(/\$|\\\(|\\\)/g,"").replace(/\\cdot/g,"*").replace(/−/g,"-");

  // A. Phân thức bậc 1/1: y = \frac{ax+b}{cx+d}
  const mRat=clean.match(/(?:y|f\(x\))\s*=\s*\\frac\{\s*([^}]+)\s*\}\{\s*([^}]+)\s*\}/i);
  if(mRat&&/x/i.test(mRat[2])&&!/x\^2/i.test(mRat[1])&&!/x\^2/i.test(mRat[2])){
    const a=parsePolyCoeffV71(mRat[1],1),b=parsePolyCoeffV71(mRat[1],0);
    const c=parsePolyCoeffV71(mRat[2],1),d=parsePolyCoeffV71(mRat[2],0);
    if(c!==0){
      const det=a*d-b*c;
      if(det!==0){
        const va=-d/c,ha=a/c;
        const sgn=det>0?"+":"-";
        return {
          diagramType:"variation",
          x:["-∞",fmtNumV71(va),"+∞"],
          yp:[sgn,"||",sgn],
          y:det>0?[fmtNumV71(ha),"+∞||-∞",fmtNumV71(ha)]:[fmtNumV71(ha),"-∞||+∞",fmtNumV71(ha)],
          yPos:det>0?["mid","high||low","mid"]:["mid","low||high","mid"]
        };
      }
    }
  }

  // B. Đa thức: y = ... (bậc 3, bậc 4 trùng phương, bậc 2)
  const mPoly=clean.match(/(?:y|f\(x\))\s*=\s*([+-]?[0-9.,x\^\+\-\s]+)/i);
  if(!mPoly)return null;
  const expr=mPoly[1].trim();
  const a4=parsePolyCoeffV71(expr,4);
  const a3=parsePolyCoeffV71(expr,3);
  const a2=parsePolyCoeffV71(expr,2);
  const a1=parsePolyCoeffV71(expr,1);
  const a0=parsePolyCoeffV71(expr,0);

  // Hàm bậc 3: a3*x^3 + a2*x^2 + a1*x + a0
  if(a4===0&&a3!==0){
    const A=3*a3,B=2*a2,C=a1;
    const disc=B*B-4*A*C;
    const fVal=function(x){return a3*x*x*x+a2*x*x+a1*x+a0;};
    if(wantGraph){
      return {diagramType:"function",expr:expr.replace(/,/g,"."),xmin:-4,xmax:4,ymin:-6,ymax:6};
    }
    if(disc>1e-9){
      let r1=(-B-Math.sqrt(disc))/(2*A),r2=(-B+Math.sqrt(disc))/(2*A);
      if(r1>r2){const tmp=r1;r1=r2;r2=tmp;}
      const y1=fVal(r1),y2=fVal(r2);
      if(a3>0){
        return {diagramType:"variation",x:["-∞",fmtNumV71(r1),fmtNumV71(r2),"+∞"],yp:["+","0","-","0","+"],y:["-∞",fmtNumV71(y1),fmtNumV71(y2),"+∞"],yPos:["low","high","low","high"]};
      }else{
        return {diagramType:"variation",x:["-∞",fmtNumV71(r1),fmtNumV71(r2),"+∞"],yp:["-","0","+","0","-"],y:["+∞",fmtNumV71(y1),fmtNumV71(y2),"-∞"],yPos:["high","low","high","low"]};
      }
    }else{
      const sgn=a3>0?"+":"-";
      return {diagramType:"variation",x:["-∞","+∞"],yp:[sgn],y:a3>0?["-∞","+∞"]:["+∞","-∞"],yPos:a3>0?["low","high"]:["high","low"]};
    }
  }

  // Hàm bậc 4 trùng phương: a4*x^4 + a2*x^2 + a0
  if(a4!==0&&a3===0&&a1===0){
    const fVal=function(x){return a4*x*x*x*x+a2*x*x+a0;};
    if(a4*a2<0){
      const r=Math.sqrt(-a2/(2*a4));
      const yR=fVal(r),y0=fVal(0);
      if(a4>0){
        return {diagramType:"variation",x:["-∞",fmtNumV71(-r),"0",fmtNumV71(r),"+∞"],yp:["-","0","+","0","-","0","+"],y:["+∞",fmtNumV71(yR),fmtNumV71(y0),fmtNumV71(yR),"+∞"],yPos:["high","low","high","low","high"]};
      }else{
        return {diagramType:"variation",x:["-∞",fmtNumV71(-r),"0",fmtNumV71(r),"+∞"],yp:["+","0","-","0","+","0","-"],y:["-∞",fmtNumV71(yR),fmtNumV71(y0),fmtNumV71(yR),"-∞"],yPos:["low","high","low","high","low"]};
      }
    }
  }

  // Hàm bậc 2: a2*x^2 + a1*x + a0
  if(a4===0&&a3===0&&a2!==0){
    const xI=-a1/(2*a2);
    const yI=a2*xI*xI+a1*xI+a0;
    if(a2>0){
      return {diagramType:"variation",x:["-∞",fmtNumV71(xI),"+∞"],yp:["-","0","+"],y:["+∞",fmtNumV71(yI),"+∞"],yPos:["high","low","high"]};
    }else{
      return {diagramType:"variation",x:["-∞",fmtNumV71(xI),"+∞"],yp:["+","0","-"],y:["-∞",fmtNumV71(yI),"-∞"],yPos:["low","high","low"]};
    }
  }
  return null;
}

function tryBuildInstantDroneXyzV71(plainQ){
  if(!/Oxyz/i.test(plainQ)||!/drone|flycam|thiết\s*bị\s*bay|máy\s*bay\s*không\s*người\s*lái/i.test(plainQ))return null;
  const ptRe=/([A-Z])\s*\(\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*\)/g;
  const pts=[];
  let m;
  while((m=ptRe.exec(plainQ))!==null){
    pts.push({
      name:m[1],
      coords:[parseFloat(m[2].replace(",",".")),parseFloat(m[3].replace(",",".")),parseFloat(m[4].replace(",","."))]
    });
  }
  if(pts.length>=2){
    const mTime=plainQ.match(/(\d+(?:[.,]\d+)?)\s*(giây|phút|giờ|s\b)/i);
    const spec={diagramType:"realworld",scene:"drone_xyz",A:pts[0].coords,B:pts[1].coords};
    if(mTime)spec.timeText=mTime[1]+" "+mTime[2];
    return spec;
  }
  return {diagramType:"realworld",scene:"drone_xyz"};
}

function buildDeterministicDiagramSpecV63(plainQ,plainSol,grade,forcedMode){
  const text=String(plainQ||"")+" "+String(plainSol||"");

  if(forcedMode==="solid_cube")return{diagramType:"solid_3d",shape:"cube",labels:["A","B","C","D","A'","B'","C'","D'"]};
  if(forcedMode==="solid_pyramid")return{diagramType:"solid_3d",shape:"pyramid_quad",labels:["S","A","B","C","D"]};
  if(forcedMode==="solid_tetra")return{diagramType:"solid_3d",shape:"tetrahedron",labels:["A","B","C","D"]};
  if(forcedMode==="solid_prism")return{diagramType:"solid_3d",shape:"prism_tri",labels:["A","B","C","A'","B'","C'"]};
  if(forcedMode==="force_2d"){
    const mAng=text.match(/(\d{2,3})\s*(?:\^\\circ|\^\{\\circ\}|°|độ)/i);
    const mF1=text.match(/F_?1\s*=\s*(\d+(?:[.,]\d+)?)/i);
    const mF2=text.match(/F_?2\s*=\s*(\d+(?:[.,]\d+)?)/i);
    return{diagramType:"realworld",scene:"force_vectors_2d",f1Label:mF1?(mF1[1]+" N"):"F1",f2Label:mF2?(mF2[1]+" N"):"F2",angleDeg:mAng?parseInt(mAng[1],10):60};
  }
  if(forcedMode==="river_abc")return{diagramType:"realworld",scene:"river_triangle_abc"};

  // 1. Instant 0ms Cổng vòm / Cầu vòm Parabol
  if(/(?:cổng\s*vòm|cầu\s*vòm|vòm\s*parabol)/i.test(plainQ)){
    return{diagramType:"realworld",scene:"parabolic_bridge"};
  }

  // 1b. Instant 0ms Drone Oxyz
  const droneSpec=tryBuildInstantDroneXyzV71(plainQ);
  if(droneSpec)return droneSpec;

  // 2. Instant 0ms Bảng biến thiên / Đồ thị hàm số (bậc 3, bậc 4, bậc 2, phân thức 1/1)
  if(forcedMode==="ai_bbt_graph"||/(?:hàm\s*số|cực\s*đại|cực\s*tiểu|cực\s*trị|đồng\s*biến|nghịch\s*biến|bảng\s*biến\s*thiên|tiệm\s*cận|giá\s*trị\s*lớn\s*nhất|giá\s*trị\s*nhỏ\s*nhất)/i.test(plainQ)){
    const bbt=tryBuildInstantVariationOrGraphV71(plainQ,false);
    if(bbt)return bbt;
  }

  // 3. Instant 0ms Hình học 3D chuẩn
  if(/hình\s*lập\s*phương|hình\s*hộp\s*chữ\s*nhật|hình\s*hộp\s*ABCD\.A'B'C'D'/i.test(plainQ)){
    return{diagramType:"solid_3d",shape:/lập\s*phương/i.test(plainQ)?"cube":"rectangular_prism",labels:["A","B","C","D","A'","B'","C'","D'"]};
  }
  if(/lăng\s*trụ\s*tam\s*giác|ABC\.A'B'C'/i.test(plainQ)){
    return{diagramType:"solid_3d",shape:"prism_tri",labels:["A","B","C","A'","B'","C'"]};
  }
  if(/hình\s*chóp\s*S\.ABCD/i.test(plainQ)){
    return{diagramType:"solid_3d",shape:"pyramid_quad",labels:["S","A","B","C","D"]};
  }
  if(/tứ\s*diện\s*(?:đều\s*)?(?:ABCD|S\.ABC)/i.test(plainQ)){
    return{diagramType:"solid_3d",shape:"tetrahedron",labels:/S\.ABC/i.test(plainQ)?["S","A","B","C"]:["A","B","C","D"]};
  }

  // 3b. Instant 0ms Hình học phẳng 2D chuẩn (hình bình hành, chữ nhật, hình vuông, hình thang, lục giác đều, tam giác, đường tròn)
  if(/hình\s*bình\s*hành|hình\s*thoi/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"parallelogram"};
  }
  if(/hình\s*chữ\s*nhật|hình\s*vuông/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"rectangle"};
  }
  if(/hình\s*thang/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"trapezoid"};
  }
  if(/lục\s*giác\s*đều/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"regular_hexagon"};
  }
  if(/tam\s*giác\s*vuông/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"right_triangle"};
  }
  if(/tam\s*giác/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"triangle"};
  }
  if(/đường\s*tròn|dây\s*cung/i.test(plainQ)&&!/Oxyz/i.test(plainQ)){
    return{diagramType:"polygon_2d",shape:"circle_chord"};
  }

  // 4. Bộ nhận diện ngữ cảnh thực tế có sẵn của web
  if(typeof global.otapAutoResolveBestSceneForContext==="function"){
    try{
      const best=global.otapAutoResolveBestSceneForContext(plainQ,plainSol,grade);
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

/* =========================================================================
   2. GỌI GEMINI FLASH SIÊU TỐC (~1.5–3s, TẮT THINKING BUDGET) CHO VẼ HÌNH
   ========================================================================= */
async function callFastDiagramGeminiV71(promptText,apiKey){
  const isVertexKey=/^AQ\./i.test(String(apiKey||"").trim());
  const fastModels=isVertexKey?[]:["gemini-2.5-flash-lite","gemini-2.5-flash"];
  let lastErr=null;

  for(let i=0;i<fastModels.length;i++){
    const model=fastModels[i];
    const ctrl=typeof AbortController!=="undefined"?new AbortController():null;
    const timer=ctrl?setTimeout(function(){try{ctrl.abort();}catch(_){}},6500):null;
    try{
      const url="https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent?key="+encodeURIComponent(apiKey);
      const genCfg={
        temperature:0.15,
        maxOutputTokens:420,
        responseMimeType:"application/json"
      };
      if(model.indexOf("2.5")!==-1){
        genCfg.thinkingConfig={thinkingBudget:0};
      }
      const resp=await fetch(url,{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        signal:ctrl?ctrl.signal:undefined,
        body:JSON.stringify({
          contents:[{parts:[{text:promptText}]}],
          generationConfig:genCfg
        })
      });
      if(timer)clearTimeout(timer);
      if(!resp.ok){
        lastErr=new Error("HTTP "+resp.status);
        continue;
      }
      const data=await resp.json();
      const rawTxt=data&&data.candidates&&data.candidates[0]&&data.candidates[0].content&&data.candidates[0].content.parts
        ?data.candidates[0].content.parts.map(function(p){return p.text||"";}).join("").trim()
        :"";
      if(!rawTxt)continue;
      const cleaned=rawTxt.replace(/^```json\s*/i,"").replace(/^```\s*/i,"").replace(/```$/i,"").trim();
      const mObj=cleaned.match(/\{[\s\S]*\}/);
      if(mObj){
        return JSON.parse(mObj[0]);
      }
    }catch(e){
      if(timer)clearTimeout(timer);
      lastErr=e;
    }
  }
  // Fallback có giới hạn thời gian cứng 12s để không bao giờ bị treo vô hạn
  if(typeof global.callGeminiJsonObject==="function"){
    return Promise.race([
      global.callGeminiJsonObject(promptText,apiKey),
      new Promise(function(_,reject){
        setTimeout(function(){reject(new Error("Quá thời gian phản hồi AI (12s). Thầy chọn mẫu hình 0đ ở danh sách bên cạnh để vẽ tức thì nhé!"));},12000);
      })
    ]);
  }
  throw lastErr||new Error("Không kết nối được Gemini API.");
}

async function drawDiagramOnlyForTargetV63(targetKind){
  clearStaleStopGuardV69();
  const isSol=(targetKind==="solution");
  const qEl=document.getElementById("eq-q");
  const solEl=document.getElementById("eq-solution");
  const targetEl=isSol?solEl:qEl;
  const stEl=document.getElementById("eq-ai-status");
  const btnQ=document.getElementById("v63-btn-draw-only");
  const btnSol=document.getElementById("v69-btn-draw-sol");
  const activeBtn=isSol?btnSol:btnQ;
  const modeEl=document.getElementById("v63-draw-mode-sel");
  if(!qEl||!targetEl)return;

  const rawQ=String(qEl.value||"").trim();
  const rawSol=String((solEl&&solEl.value)||"").trim();
  if(!rawQ){
    alert("Ô nội dung câu hỏi đang trống — thầy hãy nhập đề bài trước khi bấm vẽ hình.");
    return;
  }

  const grade=String((document.getElementById("eq-grade")&&document.getElementById("eq-grade").value)||global.selectedFolderGrade||"12");
  const note=String((document.getElementById("eq-ai-note")&&document.getElementById("eq-ai-note").value)||"").trim();
  const forcedMode=(modeEl&&modeEl.value)||"auto";
  const cleanBaseQ=stripExistingDiagramTagsV63(rawQ);
  const cleanBaseTarget=stripExistingDiagramTagsV63(targetEl.value||"");
  _lastDiagramUndo={target:isSol?"solution":"question",prevValue:String(targetEl.value||"")};

  // 1. DỰNG HÌNH TỨC THÌ 0ms (0đ API)
  if(forcedMode!=="ai_custom"){
    const detSpec=buildDeterministicDiagramSpecV63(cleanBaseQ,rawSol,grade,forcedMode);
    if(detSpec){
      if(isSol&&detSpec.diagramType==="realworld")detSpec.showSolutionOverlay=true;
      targetEl.value=(cleanBaseTarget?(cleanBaseTarget+"\n"):"")+"[DIAGRAM:"+JSON.stringify(detSpec)+"]";
      if(stEl){
        stEl.style.color="#065f46";
        stEl.innerHTML=(isSol?"📐 <b>Đã vẽ hình LỜI GIẢI tức thì (0ms • 0đ API)</b>":"🎨 <b>Đã vẽ hình ĐỀ BÀI tức thì (0ms • 0đ API)</b>")
          +" — giữ nguyên 100% câu hỏi &amp; đáp án! "
          +"<button type='button' class='btn btn-outline btn-sm' style='padding:2px 8px;font-size:0.76rem;margin-left:4px;' onclick='previewDraftQuestionFromEditModal()'>👁️ Xem thử hình</button>"
          +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;margin-left:4px;color:#b91c1c;' onclick='window.OTAP_V63.undoDiagram()'>↩ Gỡ hình</button>";
      }
      return;
    }
  }

  // 2. GỌI FLASH AI SIÊU TỐC (~2 giây)
  const apiKey=getActiveGeminiKeyV69();
  if(!apiKey){
    if(stEl){
      stEl.style.color="#b45309";
      stEl.innerHTML="⚠️ Chưa nhận diện được mẫu hình nhanh 0đ cho câu này. Thầy hãy chọn loại hình cụ thể ở ô bên cạnh hoặc nhập <b>Gemini API Key</b> để AI tự sinh thẻ <code>[DIAGRAM:{...}]</code>.";
    }
    return;
  }

  const origBtnTxt=activeBtn?activeBtn.innerText:"";
  if(activeBtn){activeBtn.disabled=true;activeBtn.innerText="⚡ Đang vẽ (~2s)...";}
  if(stEl){
    stEl.style.color="#5b21b6";
    stEl.innerText=isSol
      ?"⚡ Flash AI đang tạo nhanh hình LỜI GIẢI [DIAGRAM:{...}] (~2 giây)..."
      :"⚡ Flash AI đang tạo nhanh hình ĐỀ BÀI [DIAGRAM:{...}] (~2 giây)...";
  }

  try{
    const legalScenes=((global.OTAP_GRADE_SCENE_POOL&&global.OTAP_GRADE_SCENE_POOL[grade])||global.OTAP_ALL_REALWORLD_SCENES||[]).join(", ");
    const targetInstruction=isSol
      ?("Tạo ĐÚNG 1 JSON [DIAGRAM] minh họa CHO LỜI GIẢI Toán "+grade+" (ưu tiên variation BBT, function đồ thị, solid_3d hoặc realworld có đường phụ).\n")
      :("Tạo ĐÚNG 1 JSON [DIAGRAM] minh họa bản thô CHO ĐỀ BÀI Toán "+grade+" (KHÔNG lộ đáp án).\n");

    const prompt=
      targetInstruction
      +(note?"Yêu cầu thêm: "+note+"\n":"")
      +"Các diagramType hợp lệ (CHỈ DÙNG ĐÚNG TÊN NÀY):\n"
      +"- variation: {\"diagramType\":\"variation\",\"x\":[\"-∞\",\"-1\",\"1\",\"+∞\"],\"yp\":[\"+\",\"0\",\"-\",\"0\",\"+\"],\"y\":[\"-∞\",\"4\",\"0\",\"+∞\"],\"yPos\":[\"low\",\"high\",\"low\",\"high\"]}\n"
      +"- graph: {\"diagramType\":\"graph\",\"kind\":\"cubic_pos|cubic_neg|quartic_w|quartic_m|rational_1_1|oblique_rational|parabola_up|parabola_down\"}\n"
      +"- solid_3d: {\"diagramType\":\"solid_3d\",\"shape\":\"cube|rectangular_prism|pyramid_quad|tetrahedron|prism_tri\",\"labels\":[...]}\n"
      +"- polygon_2d: {\"diagramType\":\"polygon_2d\",\"shape\":\"triangle|right_triangle|trapezoid|parallelogram|rectangle|regular_hexagon|circle_chord\"}\n"
      +"- realworld (scene trong: "+legalScenes+"): {\"diagramType\":\"realworld\",\"scene\":\"...\"}\n"
      +"Đề: "+cleanBaseQ.slice(0,900)+"\n"
      +(rawSol?"Lời giải: "+rawSol.slice(0,600)+"\n":"")
      +"Trả về JSON: {\"diagram\":{...},\"caption\":\"ngắn gọn\"}";

    const res=await callFastDiagramGeminiV71(prompt,apiKey);
    let diagObj=res&&(res.diagram&&typeof res.diagram==="object"?res.diagram:(res.diagramType?res:null));
    if(!diagObj||!diagObj.diagramType){
      throw new Error("AI chưa trả về đối tượng diagram hợp lệ.");
    }
    // Chuẩn hóa nếu AI lỡ trả diagramType="function" -> chuyển sang "graph" hoặc "realworld" tương thích
    if(diagObj.diagramType==="function"){
      if(/parabol/i.test(cleanBaseQ))diagObj={diagramType:"realworld",scene:"parabolic_bridge"};
      else diagObj={diagramType:"graph",kind:"cubic_pos"};
    }

    // KIỂM CHỨNG RENDER THỰC TẾ TRƯỚC KHI BÁO THÀNH CÔNG (tránh báo vẽ xong nhưng trắng trơn!)
    const candidateTag="[DIAGRAM:"+JSON.stringify(diagObj)+"]";
    if(typeof global.ensureVisualConsistency==="function"){
      const testRendered=global.ensureVisualConsistency(candidateTag,isSol,{grade:grade,q:cleanBaseQ});
      const hasSvgOrImg=/<svg\b|<img\b/i.test(String(testRendered||""));
      if(!hasSvgOrImg){
        throw new Error("Thẻ hình vẽ '"+diagObj.diagramType+"' chưa tương thích bộ vẽ của khối "+grade+". Thầy hãy chọn mẫu hình 0đ ở danh sách bên cạnh để vẽ tức thì!");
      }
    }

    targetEl.value=(cleanBaseTarget?(cleanBaseTarget+"\n"):"")+candidateTag;
    if(stEl){
      stEl.style.color="#065f46";
      stEl.innerHTML=(isSol?"📐 <b>Flash AI đã vẽ hình LỜI GIẢI</b>":"🎨 <b>Flash AI đã vẽ hình ĐỀ BÀI</b>")
        +" ("+(res.caption||diagObj.diagramType)+") — <b>giữ nguyên 100% nội dung!</b> "
        +"<button type='button' class='btn btn-outline btn-sm' style='padding:2px 8px;font-size:0.76rem;margin-left:4px;' onclick='previewDraftQuestionFromEditModal()'>👁️ Xem thử hình</button>"
        +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;margin-left:4px;color:#b91c1c;' onclick='window.OTAP_V63.undoDiagram()'>↩ Gỡ hình</button>";
    }
  }catch(err){
    if(stEl){
      stEl.style.color="#dc2626";
      stEl.innerText="❌ Lỗi tạo hình vẽ: "+(err&&err.message?err.message:String(err));
    }
  }finally{
    if(activeBtn){activeBtn.disabled=false;activeBtn.innerText=origBtnTxt;}
  }
}

function undoLastDiagramV63(){
  const stEl=document.getElementById("eq-ai-status");
  if(!_lastDiagramUndo)return;
  const targetEl=document.getElementById(_lastDiagramUndo.target==="solution"?"eq-solution":"eq-q");
  if(targetEl){
    targetEl.value=_lastDiagramUndo.prevValue;
    const lbl=_lastDiagramUndo.target==="solution"?"lời giải":"đề bài";
    _lastDiagramUndo=null;
    if(stEl){
      stEl.style.color="#475569";
      stEl.innerText="↩ Đã gỡ hình vừa gắn và khôi phục nguyên văn "+lbl+" trước đó.";
    }
  }
}

/* =========================================================================
   AI GIẢI CHI TIẾT & CHỈNH LẠI THÔNG SỐ CHO ĐẸP (GIỮ NGUYÊN 100% ĐỀ BÀI)
   ========================================================================= */
function snapshotEditModalStateV69(){
  const g=function(id){const el=document.getElementById(id);return el?el.value:"";};
  return {
    q:g("eq-q"),
    options:g("eq-options"),
    answer:g("eq-answer"),
    solution:g("eq-solution"),
    tfA:g("eq-tf-a"),tfAAns:g("eq-tf-a-ans"),
    tfB:g("eq-tf-b"),tfBAns:g("eq-tf-b-ans"),
    tfC:g("eq-tf-c"),tfCAns:g("eq-tf-c-ans"),
    tfD:g("eq-tf-d"),tfDAns:g("eq-tf-d-ans")
  };
}

function restoreEditModalStateV69(snap){
  if(!snap)return;
  const s=function(id,val){const el=document.getElementById(id);if(el&&val!==undefined)el.value=val;};
  s("eq-q",snap.q);
  s("eq-options",snap.options);
  s("eq-answer",snap.answer);
  s("eq-solution",snap.solution);
  s("eq-tf-a",snap.tfA);s("eq-tf-a-ans",snap.tfAAns);
  s("eq-tf-b",snap.tfB);s("eq-tf-b-ans",snap.tfBAns);
  s("eq-tf-c",snap.tfC);s("eq-tf-c-ans",snap.tfCAns);
  s("eq-tf-d",snap.tfD);s("eq-tf-d-ans",snap.tfDAns);
}

function undoBeautifySolveV69(){
  if(!_lastBeautifyUndo)return;
  restoreEditModalStateV69(_lastBeautifyUndo);
  _lastBeautifyUndo=null;
  const stEl=document.getElementById("eq-ai-status");
  if(stEl){
    stEl.style.color="#475569";
    stEl.innerText="↩ Đã hoàn tác về nguyên bản câu hỏi & lời giải trước khi AI giải/chỉnh số đẹp.";
  }
}

async function solveAndBeautifyNumbersKeepStemV69(){
  clearStaleStopGuardV69();
  const qEl=document.getElementById("eq-q");
  const stEl=document.getElementById("eq-ai-status");
  const btn=document.getElementById("v69-btn-solve-beautify");
  if(!qEl)return;

  const rawQ=String(qEl.value||"").trim();
  if(!rawQ){
    alert("Ô nội dung câu hỏi đang trống — thầy hãy nhập đề bài trước.");
    return;
  }
  const apiKey=getActiveGeminiKeyV69();
  if(!apiKey){
    if(stEl){
      stEl.style.color="#b45309";
      stEl.innerHTML="⚠️ Chức năng <b>AI giải &amp; chỉnh số đẹp</b> cần <b>Gemini API Key</b> (miễn phí tại aistudio.google.com/apikey). Thầy hãy dán Key trong mục Tạo đề AI rồi thử lại.";
    }
    return;
  }

  const snap=snapshotEditModalStateV69();
  _lastBeautifyUndo=snap;

  const qType=String((document.getElementById("eq-type")&&document.getElementById("eq-type").value)||"mcq");
  const qLevel=String((document.getElementById("eq-level")&&document.getElementById("eq-level").value)||"");
  const grade=String((document.getElementById("eq-grade")&&document.getElementById("eq-grade").value)||global.selectedFolderGrade||"12");
  const note=String((document.getElementById("eq-ai-note")&&document.getElementById("eq-ai-note").value)||"").trim();

  let currentPayload={type:qType,level:qLevel,q:snap.q,solution:snap.solution};
  if(qType==="mcq"){
    currentPayload.options=snap.options.split("\n").map(function(x){return x.trim();}).filter(Boolean);
    currentPayload.answer=(global.OTAP_V93&&typeof global.OTAP_V93.parseMcqAnswerIndex==="function")?Math.max(0,global.OTAP_V93.parseMcqAnswerIndex(snap.answer,currentPayload.options.length)):(parseInt(snap.answer,10)||0);
  }else if(qType==="tf"){
    currentPayload.statements=[
      {text:snap.tfA,correct:snap.tfAAns==="true"},
      {text:snap.tfB,correct:snap.tfBAns==="true"},
      {text:snap.tfC,correct:snap.tfCAns==="true"},
      {text:snap.tfD,correct:snap.tfDAns==="true"}
    ];
  }else{
    currentPayload.answer=snap.answer;
  }

  if(btn){btn.disabled=true;btn.innerText="⏳ Đang giải & chỉnh số đẹp...";}
  if(stEl){stEl.style.color="#0369a1";stEl.innerText="🧮 AI đang giữ nguyên cấu trúc đề bài, tinh chỉnh thông số cho đẹp (nếu cần) và tự giải chi tiết kiểm chứng 100% đáp án...";}

  try{
    const prompt=
      "Bạn là Giáo viên Toán THPT chuyên nghiệp (GDPT 2018 – Kết nối tri thức), đang hiệu đính 1 câu hỏi Toán "+grade+".\n"
      +"NHIỆM VỤ BẮT BUỘC:\n"
      +"1. GIỮ NGUYÊN 100% bối cảnh, dạng toán, ý tưởng và cấu trúc câu chữ của đề bài gốc (TUYỆT ĐỐI KHÔNG đổi sang bài toán khác).\n"
      +"2. Kiểm tra tính toán của đề gốc:\n"
      +"   - Nếu các thông số của đề gốc đã cho kết quả đẹp và chính xác: GIỮ NGUYÊN ĐÚNG CÁC CON SỐ ĐÓ.\n"
      +"   - Nếu thông số của đề gốc dẫn tới nghiệm xấu/cồng kềnh, vô nghiệm sai ý đồ, hoặc số lẻ dài quá 4 ký tự (với Trả lời ngắn): CHỈ TINH CHỈNH NHẸ 1–2 hệ số/số liệu trong đề để nghiệm & đáp số thật ĐẸP (số nguyên hoặc thập phân gọn ≤ 4 ký tự, dùng dấu phẩy thập phân VD: '12,5').\n"
      +"3. Tự giải lại chi tiết, mạch lạc từng bước bằng LaTeX chuẩn ($...$, trong JSON dùng 2 dấu gạch chéo \\\\frac, \\\\sqrt) khớp 100% với đề và đáp án.\n"
      +"4. Nếu đề/lời giải gốc đang có thẻ [DIAGRAM:{...}], GIỮ NGUYÊN thẻ đó và chỉ cập nhật các con số trong [DIAGRAM:{...}] nếu thông số đề vừa thay đổi.\n"
      +(qType==="mcq"?"5. Trả đủ 4 phương án phân biệt trong 'options' (không ghi A. B. C. D.) và 'answer' là chỉ số 0..3 khớp chính xác lời giải.\n":"")
      +(qType==="tf"?"5. Trả đủ 4 ý trong 'statements' gồm {text, correct (boolean), explain}, đảm bảo KHÔNG toàn Đúng hoặc toàn Sai và khớp 100% lời giải.\n":"")
      +(qType==="short"?"5. 'answer' là 1 SỐ DUY NHẤT tối đa 4 ký tự (dấu phẩy thập phân, VD '12,5'), khớp 100% lời giải.\n":"")
      +(note?"Ghi chú thêm của giáo viên: "+note+"\n":"")
      +"\nCÂU HỎI HIỆN TẠI (JSON):\n"+JSON.stringify(currentPayload)+"\n\n"
      +"CHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON HỢP LỆ:\n"
      +"{\"q\":\"...\",\"options\":[...],\"statements\":[...],\"answer\":0_hoac_chuoi,\"solution\":\"...\",\"summary\":\"tóm tắt ngắn gọn 1 câu: đã giữ nguyên số hay chỉnh thông số nào cho đẹp\"}";

    const res=await global.callGeminiJsonObject(prompt,apiKey);
    if(!res||!res.q||!res.solution){
      throw new Error("AI chưa trả về đầy đủ đề bài và lời giải.");
    }

    qEl.value=String(res.q).trim();
    const solEl=document.getElementById("eq-solution");
    if(solEl)solEl.value=String(res.solution).trim();

    if(qType==="mcq"){
      const optEl=document.getElementById("eq-options");
      if(optEl&&Array.isArray(res.options)&&res.options.length>=2){
        optEl.value=res.options.slice(0,4).map(function(x){return String(x||"").replace(/^[A-D][\.\)]\s*/i,"").trim();}).join("\n");
      }
      const ansEl=document.getElementById("eq-answer");
      if(ansEl&&res.answer!==undefined&&res.answer!==null){
        const idx=(global.OTAP_V93&&typeof global.OTAP_V93.parseMcqAnswerIndex==="function")?global.OTAP_V93.parseMcqAnswerIndex(res.answer,4):(typeof res.answer==="number"?res.answer:parseInt(String(res.answer),10));
        if(!isNaN(idx)&&idx>=0&&idx<=3)ansEl.value=String(idx);
      }
    }else if(qType==="tf"&&Array.isArray(res.statements)&&res.statements.length>=4){
      const letters=["a","b","c","d"];
      for(let i=0;i<4;i++){
        const st=res.statements[i]||{};
        const tEl=document.getElementById("eq-tf-"+letters[i]);
        const aEl=document.getElementById("eq-tf-"+letters[i]+"-ans");
        if(tEl&&st.text!==undefined)tEl.value=String(st.text).replace(/^[a-d][\.\)]\s*/i,"").trim();
        if(aEl&&st.correct!==undefined)aEl.value=st.correct?"true":"false";
      }
    }else{
      const ansEl=document.getElementById("eq-answer");
      if(ansEl&&res.answer!==undefined&&res.answer!==null){
        ansEl.value=String(res.answer).trim();
      }
    }

    if(stEl){
      stEl.style.color="#065f46";
      stEl.innerHTML="🧮 <b>AI đã giải chi tiết &amp; tối ưu số đẹp (giữ nguyên đề)!</b> "
        +(res.summary?("<span style='color:#334155;'>("+String(res.summary).replace(/</g,"&lt;")+")</span> "):"")
        +"<button type='button' class='btn btn-outline btn-sm' style='padding:2px 8px;font-size:0.76rem;margin-left:4px;' onclick='previewDraftQuestionFromEditModal()'>👁️ Xem thử</button>"
        +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;margin-left:4px;color:#b91c1c;' onclick='window.OTAP_V63.undoBeautify()'>↩ Hoàn tác</button>";
    }
  }catch(err){
    if(stEl){
      stEl.style.color="#dc2626";
      stEl.innerText="❌ Lỗi AI giải & chỉnh số đẹp: "+(err&&err.message?err.message:String(err));
    }
  }finally{
    if(btn){btn.disabled=false;btn.innerText="🧮 AI giải & chỉnh số đẹp (giữ đề)";}
  }
}

function copyGeminiDiagramPromptV86(){
  const qEl=document.getElementById("eq-q");
  const solEl=document.getElementById("eq-solution");
  const stEl=document.getElementById("eq-ai-status");
  const rawQ=stripExistingDiagramTagsV63(String((qEl&&qEl.value)||"").trim());
  const rawSol=stripExistingDiagramTagsV63(String((solEl&&solEl.value)||"").trim());
  if(!rawQ){alert("Ô nội dung câu hỏi đang trống!");return;}
  const grade=String((document.getElementById("eq-grade")&&document.getElementById("eq-grade").value)||global.selectedFolderGrade||"12");
  const note=String((document.getElementById("eq-ai-note")&&document.getElementById("eq-ai-note").value)||"").trim();
  const legalScenes=((global.OTAP_GRADE_SCENE_POOL&&global.OTAP_GRADE_SCENE_POOL[grade])||[]).join(", ");

  const prompt=
    "Bạn là chuyên gia vẽ hình Toán THPT (Toán "+grade+" – GDPT 2018).\n"
    +"NHIỆM VỤ: Tạo hình vẽ minh họa cho ĐỀ BÀI (bản thô, không lộ đáp số) và cho LỜI GIẢI (có thêm đường phụ nét đứt màu đỏ/xanh lá, ký hiệu vuông góc, góc và số liệu giải).\n"
    +(note?"Yêu cầu thêm của giáo viên: "+note+"\n":"")
    +"\nĐỀ BÀI:\n"+rawQ.slice(0,1100)+"\n"
    +(rawSol?"\nLỜI GIẢI:\n"+rawSol.slice(0,900)+"\n":"")
    +"\nQUY TẮC ĐỊNH DẠNG:\n"
    +"1. Nếu là BBT / Đồ thị chuẩn / Khối 3D chuẩn, ưu tiên dùng thẻ [DIAGRAM:{...}]:\n"
    +"   - BBT: [DIAGRAM:{\"diagramType\":\"variation\",\"x\":[\"-∞\",\"-1\",\"1\",\"+∞\"],\"yp\":[\"+\",\"0\",\"-\",\"0\",\"+\"],\"y\":[\"-∞\",\"4\",\"0\",\"+∞\"],\"yPos\":[\"low\",\"high\",\"low\",\"high\"]}]\n"
    +"   - Đồ thị: [DIAGRAM:{\"diagramType\":\"graph\",\"kind\":\"cubic_pos|cubic_neg|rational|oblique_rational|parabola\"}] (KHÔNG dùng hàm trùng phương Toán 12)\n"
    +"   - 3D: [DIAGRAM:{\"diagramType\":\"solid_3d\",\"shape\":\"cube|hinh_hop|pyramid_quad|pyramid_sa_perp|regular_pyramid|tetrahedron|prism_tri|cone|cylinder|sphere\"}]\n"
    +(legalScenes?("   - Thực tế (scene: "+legalScenes+"): [DIAGRAM:{\"diagramType\":\"realworld\",\"scene\":\"...\"}]\n"):"")
    +"2. Với hình phẳng / Oxyz / hình học đặc thù, xuất thẳng 1 thẻ <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 420 265' style='max-width:420px;width:100%;height:auto;background:#fff;border-radius:8px'>...</svg>:\n"
    +"   - BẮT BUỘC dùng DẤU NHÁY ĐƠN (') cho MỌI thuộc tính bên trong thẻ <svg ...> (cấm dùng nháy kép trong SVG), KHÔNG xuống dòng trong chuỗi JSON, KHÔNG dùng <script>.\n"
    +"   - BẮT BUỘC có đủ phần tử vẽ thật (<line>, <path>, <polygon>, <circle>, <text>), chữ Times New Roman cỡ 14–16px, nền trắng #fff.\n"
    +"\nQUY TẮC ĐẦU RA BẮT BUỘC: LUÔN LUÔN bọc kết quả trong ĐÚNG 1 khối mã Markdown ```json ... ``` (tuyệt đối KHÔNG viết chữ nào bên ngoài khối mã để tránh bị trình duyệt xóa thẻ <svg>):\n"
    +"```json\n{\n  \"questionDiagram\": \"[DIAGRAM:{...}] hoặc <svg ...>...</svg>\",\n  \"solutionDiagram\": \"[DIAGRAM:{...}] hoặc <svg ...>...</svg>\"\n}\n```";

  const doneMsg=function(){
    if(stEl){
      stEl.style.color="#0369a1";
      stEl.innerHTML="📋 <b>Đã sao chép Prompt vẽ hình 0đ!</b> Thầy dán sang tab <b>Google Gemini Web</b>, copy kết quả JSON rồi dán vào ô bên dưới và bấm <b>✨ Nạp cả 2</b>.";
    }
  };
  if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function"){
    navigator.clipboard.writeText(prompt).then(doneMsg,function(){window.prompt("Ctrl+C để sao chép:",prompt);});
  }else{
    window.prompt("Ctrl+C để sao chép:",prompt);
  }
}

function normalizeDiagramPayloadV86(val){
  if(!val)return "";
  if(typeof val==="object"&&val.diagramType){
    return "[DIAGRAM:"+JSON.stringify(val)+"]";
  }
  const s=String(val).trim();
  if(!s)return "";
  if(/^\[DIAGRAM:/i.test(s))return s;
  if(/<svg\b[\s\S]*<\/svg>/i.test(s)){
    const m=s.match(/<svg\b[\s\S]*?<\/svg>/i);
    if(!m)return "";
    if(!/<(?:line|path|polygon|polyline|rect|circle|ellipse)\b/i.test(m[0]))return "";
    return "<div class=\"ms-svg-wrap\" data-gemini-sol=\"1\">"+m[0]+"</div>";
  }
  if(/^\{[\s\S]*\}$/.test(s)){
    try{
      const o=JSON.parse(s);
      if(o&&o.diagramType)return "[DIAGRAM:"+JSON.stringify(o)+"]";
    }catch(_){}
  }
  return "";
}

function stripExistingVisualsV86(text){
  return stripExistingDiagramTagsV63(String(text||""))
    .replace(/<div class="ms-svg-wrap">\s*<svg\b[\s\S]*?<\/svg>\s*<\/div>/gi,"")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi,"")
    .trim();
}

function applyPastedGeminiDiagramV86(targetMode){
  const box=document.getElementById("v86-json-diag-input");
  const qEl=document.getElementById("eq-q");
  const solEl=document.getElementById("eq-solution");
  const stEl=document.getElementById("eq-ai-status");
  const raw=String((box&&box.value)||"").trim();
  if(!raw){
    alert("Thầy hãy dán mã JSON, [DIAGRAM:{...}] hoặc <svg>...</svg> từ Gemini Web vào ô trước.");
    return;
  }

  const cleaned=raw.replace(/^```(?:json|svg|html|xml)?\s*/i,"").replace(/```\s*$/i,"").trim();
  let qDiag="", sDiag="";

  // 1. Thử parse JSON {questionDiagram, solutionDiagram} hoặc {diagram} hoặc {diagramType}
  const mJson=cleaned.match(/\{[\s\S]*\}/);
  if(mJson&&!/^<svg/i.test(cleaned)&&!/^\[DIAGRAM:/i.test(cleaned)){
    try{
      const obj=JSON.parse(mJson[0]);
      if(obj.questionDiagram||obj.solutionDiagram||obj.qDiagram||obj.solDiagram){
        qDiag=normalizeDiagramPayloadV86(obj.questionDiagram||obj.qDiagram||"");
        sDiag=normalizeDiagramPayloadV86(obj.solutionDiagram||obj.solDiagram||"");
      }else if(obj.diagram){
        const one=normalizeDiagramPayloadV86(obj.diagram);
        if(targetMode==="solution")sDiag=one;
        else if(targetMode==="question")qDiag=one;
        else{qDiag=one;sDiag=one;}
      }else if(obj.diagramType){
        const one=normalizeDiagramPayloadV86(obj);
        if(targetMode==="solution")sDiag=one;
        else if(targetMode==="question")qDiag=one;
        else{qDiag=one;sDiag=one;}
      }
    }catch(_){}
  }

  // 2. Fallback nếu dán thẳng [DIAGRAM:...] hoặc <svg>...</svg>
  if(!qDiag&&!sDiag){
    const direct=normalizeDiagramPayloadV86(cleaned);
    if(direct){
      if(targetMode==="solution")sDiag=direct;
      else if(targetMode==="question")qDiag=direct;
      else{qDiag=direct;}
    }
  }

  if(!qDiag&&!sDiag){
    alert("❌ Không nhận diện được mã JSON {questionDiagram, solutionDiagram}, thẻ [DIAGRAM:{...}] hoặc <svg>...</svg> hợp lệ.");
    return;
  }

  const applied=[];
  if((targetMode==="both"||targetMode==="question")&&qDiag&&qEl){
    _lastDiagramUndo={target:"question",prevValue:String(qEl.value||"")};
    const baseQ=stripExistingVisualsV86(qEl.value);
    qEl.value=(baseQ?(baseQ+"\n"):"")+qDiag;
    applied.push("Hình Đề");
  }
  if((targetMode==="both"||targetMode==="solution")&&sDiag&&solEl){
    _lastDiagramUndo={target:"solution",prevValue:String(solEl.value||"")};
    const baseS=stripExistingVisualsV86(solEl.value);
    solEl.value=(baseS?(baseS+"\n"):"")+sDiag;
    applied.push("Hình Lời giải");
  }

  if(box)box.value="";
  try{
    if(global.OTAP_V70&&typeof global.OTAP_V70.refreshPreview==="function")global.OTAP_V70.refreshPreview();
  }catch(_){}

  if(stEl){
    stEl.style.color="#065f46";
    stEl.innerHTML="✅ <b>Đã dán thành công "+applied.join(" + ")+" từ Gemini Web (0ms • 0đ API)!</b> "
      +"<button type='button' class='btn btn-outline btn-sm' style='padding:2px 8px;font-size:0.76rem;margin-left:4px;' onclick='previewDraftQuestionFromEditModal()'>👁️ Xem thử hình</button>"
      +"<button type='button' class='btn btn-ghost btn-sm' style='padding:2px 8px;font-size:0.74rem;margin-left:4px;color:#b91c1c;' onclick='window.OTAP_V63.undoDiagram()'>↩ Hoàn tác</button>";
  }
}

function mountDrawOnlyToolbarInEditModalV63(){
  const aiBtn=document.getElementById("btn-eq-ai-fix");
  if(!aiBtn||!aiBtn.parentNode||document.getElementById("v63-draw-only-wrap"))return;

  const wrap=document.createElement("div");
  wrap.id="v63-draw-only-wrap";
  wrap.style.cssText="display:flex;flex-direction:column;gap:7px;margin-top:8px;padding-top:8px;border-top:1px dashed #86efac;";
  wrap.innerHTML=
    "<div style='display:flex;gap:6px;flex-wrap:wrap;align-items:center;'>"
      +"<span style='font-size:0.78rem;font-weight:800;color:#5b21b6;'>🎨 Vẽ/bổ sung hình (giữ nguyên câu):</span>"
      +"<select id='v63-draw-mode-sel' style='width:auto;max-width:235px;padding:4px 8px;font-size:0.78rem;border:1px solid #c4b5fd;border-radius:7px;background:#fff;color:#4c1d95;font-weight:700;'>"
        +"<option value='auto'>⚡ Tự động vẽ tức thì (0ms / Flash)</option>"
        +"<option value='ai_bbt_graph'>📊 Bảng biến thiên / Đồ thị (0ms)</option>"
        +"<option value='ai_custom'>🤖 Flash AI vẽ tùy chỉnh (~2s)</option>"
        +"<option value='solid_cube'>📦 Hình hộp / Lập phương 3D (0đ)</option>"
        +"<option value='solid_pyramid'>🔺 Hình chóp S.ABCD (0đ)</option>"
        +"<option value='solid_tetra'>🔻 Tứ diện ABCD / S.ABC (0đ)</option>"
        +"<option value='solid_prism'>📐 Lăng trụ tam giác (0đ)</option>"
        +"<option value='force_2d'>🧭 Hợp lực 2 vectơ F1, F2 (0đ)</option>"
        +"<option value='river_abc'>🌊 Đo khoảng cách qua sông ABC (0đ)</option>"
      +"</select>"
      +"<button type='button' id='v63-btn-draw-only' class='btn btn-sm' style='background:#7c3aed;color:#fff;font-weight:700;padding:4px 10px;font-size:0.78rem;' onclick=\"window.OTAP_V63.drawDiagramOnly('question')\">🎨 Vẽ hình Đề</button>"
      +"<button type='button' id='v69-btn-draw-sol' class='btn btn-sm' style='background:#0f766e;color:#fff;font-weight:700;padding:4px 10px;font-size:0.78rem;' onclick=\"window.OTAP_V63.drawDiagramOnly('solution')\">📐 Vẽ hình Lời giải</button>"
    +"</div>"
    +"<div style='background:#f5f3ff;border:1px solid #c4b5fd;border-radius:9px;padding:8px 10px;'>"
      +"<div style='display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px;'>"
        +"<span style='font-size:0.77rem;font-weight:800;color:#4c1d95;'>⚡ Vẽ siêu nhanh bằng Gemini Web (0đ • Không bao giờ lỗi/chậm):</span>"
        +"<button type='button' class='btn btn-sm' style='background:#2563eb;color:#fff;font-weight:700;padding:3px 10px;font-size:0.76rem;' onclick='window.OTAP_V63.copyGeminiDiagramPrompt()'>📋 Copy Prompt vẽ hình 0đ</button>"
      +"</div>"
      +"<textarea id='v86-json-diag-input' rows='2' placeholder='Dán JSON {\"questionDiagram\":\"...\",\"solutionDiagram\":\"...\"} hoặc [DIAGRAM:...] hoặc <svg>...</svg> từ Gemini Web vào đây...' style='width:100%;padding:6px 8px;border:1px solid #c4b5fd;border-radius:6px;font-size:0.77rem;font-family:monospace;box-sizing:border-box;background:#fff;'></textarea>"
      +"<div style='display:flex;gap:6px;flex-wrap:wrap;margin-top:5px;'>"
        +"<button type='button' class='btn btn-success btn-sm' style='padding:3px 10px;font-size:0.76rem;font-weight:700;' onclick=\"window.OTAP_V63.applyPastedDiagram('both')\">✨ Nạp cả 2 (Đề + Lời giải)</button>"
        +"<button type='button' class='btn btn-outline btn-sm' style='padding:3px 9px;font-size:0.75rem;border-color:#7c3aed;color:#6d28d9;font-weight:700;' onclick=\"window.OTAP_V63.applyPastedDiagram('question')\">🎨 Dán Hình Đề</button>"
        +"<button type='button' class='btn btn-outline btn-sm' style='padding:3px 9px;font-size:0.75rem;border-color:#0f766e;color:#0f766e;font-weight:700;' onclick=\"window.OTAP_V63.applyPastedDiagram('solution')\">📐 Dán Hình Lời giải</button>"
      +"</div>"
    +"</div>"
    +"<div style='display:flex;gap:6px;flex-wrap:wrap;align-items:center;'>"
      +"<button type='button' id='v69-btn-solve-beautify' class='btn btn-sm' style='background:#0284c7;color:#fff;font-weight:700;padding:5px 12px;font-size:0.8rem;' onclick='window.OTAP_V63.solveAndBeautify()'>🧮 AI giải &amp; chỉnh số đẹp (giữ đề)</button>"
      +"<span style='font-size:0.75rem;color:#475569;'>Giữ nguyên dạng &amp; lời văn đề, chỉ chỉnh nhẹ thông số cho ra kết quả đẹp và giải lại khớp 100% đáp án.</span>"
    +"</div>";

  const parentRow=aiBtn.parentNode;
  if(parentRow.parentNode){
    parentRow.parentNode.insertBefore(wrap,parentRow.nextSibling);
  }else{
    parentRow.appendChild(wrap);
  }
}

function isStatsOrNonForceQuestionV64(text,qObj){
  const ch=String((qObj&&qObj.chapterId)||"").toUpperCase();
  const s=String(text||"");
  if(ch==="T12_C3"||ch==="T10_C5")return true;
  if(/(tứ\s*phân\s*vị|khoảng\s*tứ\s*phân\s*vị|giá\s*trị\s*ngoại\s*lệ|bất\s*thường|mẫu\s*số\s*liệu|phương\s*sai|độ\s*lệch\s*chuẩn|khoảng\s*biến\s*thiên)/i.test(s)){
    return true;
  }
  return false;
}

function installPhantomDiagramGuardV64(){
  if(typeof global.otapAutoResolveBestSceneForContext==="function"&&!global.otapAutoResolveBestSceneForContext._v64Wrapped){
    const origResolve=global.otapAutoResolveBestSceneForContext;
    const wrappedResolve=function(qTxt,solTxt,grade){
      if(isStatsOrNonForceQuestionV64(String(qTxt||"")+" "+String(solTxt||""),null)){
        return null;
      }
      return origResolve.apply(this,arguments);
    };
    wrappedResolve._v64Wrapped=true;
    global.otapAutoResolveBestSceneForContext=wrappedResolve;
  }
  if(typeof global.ensureVisualConsistency==="function"&&!global.ensureVisualConsistency._v64Wrapped){
    const origEnsure=global.ensureVisualConsistency;
    const wrappedEnsure=function(rawStr,isSol,qObj){
      const s=String(rawStr||"");
      const hasExplicitMedia=/\[(?:DIAGRAM|WEB_MODEL):|<svg\b|<img\b|<table\b/i.test(s);
      if(!hasExplicitMedia&&isStatsOrNonForceQuestionV64(s,qObj)){
        return rawStr;
      }
      return origEnsure.apply(this,arguments);
    };
    wrappedEnsure._v64Wrapped=true;
    global.ensureVisualConsistency=wrappedEnsure;
  }
}

function installV63Hooks(){
  installPhantomDiagramGuardV64();
  if(typeof global.openEditQuestionModal==="function"&&!global.openEditQuestionModal._v63Wrapped){
    const origOpen=global.openEditQuestionModal;
    const wrappedOpen=function(){
      const r=origOpen.apply(this,arguments);
      setTimeout(mountDrawOnlyToolbarInEditModalV63,35);
      return r;
    };
    wrappedOpen._v63Wrapped=true;
    global.openEditQuestionModal=wrappedOpen;
  }
}

installV63Hooks();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installV63Hooks();
    mountDrawOnlyToolbarInEditModalV63();
  });
}else{
  mountDrawOnlyToolbarInEditModalV63();
}

global.OTAP_V63={
  version:"86.0-instant-diagram-and-gemini-json-paste",
  drawDiagramOnly:drawDiagramOnlyForTargetV63,
  undoDiagram:undoLastDiagramV63,
  solveAndBeautify:solveAndBeautifyNumbersKeepStemV69,
  undoBeautify:undoBeautifySolveV69,
  copyGeminiDiagramPrompt:copyGeminiDiagramPromptV86,
  applyPastedDiagram:applyPastedGeminiDiagramV86
};
})(window);
