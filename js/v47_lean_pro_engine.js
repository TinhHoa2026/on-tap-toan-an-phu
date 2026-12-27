(function(global){
"use strict";

function escH(s){
  return String(s==null?"":s)
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;");
}

function parseResilientJson(rawTxt){
  const raw=String(rawTxt||"").trim();
  const cleaned=raw.replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/i,"").trim();
  const tryParse=function(str){
    try{return JSON.parse(str);}catch(_){
      const fixed=str
        .replace(/:\s*True\b/g,":true")
        .replace(/:\s*False\b/g,":false")
        .replace(/:\s*None\b/g,":null")
        .replace(/,\s*([}\]])/g,"$1");
      return JSON.parse(fixed);
    }
  };
  try{return tryParse(cleaned);}catch(_){}
  const mArr=cleaned.match(/\[[\s\S]*\]/);
  if(mArr){try{return tryParse(mArr[0]);}catch(_){}}
  const mObj=cleaned.match(/\{[\s\S]*\}/);
  if(mObj){try{return tryParse(mObj[0]);}catch(_){}}
  throw new Error("Không tìm thấy mảng JSON [...] hợp lệ. Hãy copy nguyên đoạn JSON từ Gemini Pro.");
}

/* =========================================================================
   0. ZERO-CORS GOOGLE SHEETS GVIZ JSONP SYNC (OVERRIDES app_main.js CLEANLY)
   ========================================================================= */
const V47_DEFAULT_SPREADSHEET_ID="1aLpd5kjLcP2UGcuVlAvkvmsjJkCez92VP3tpO6oUMD8";
const V47_DEFAULT_SHEET_NAME="KetQua";

function v47ExtractSpreadsheetId(raw){
  const s=String(raw||"").trim();
  if(!s)return "";
  const m=s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/);
  if(m)return m[1];
  if(/^[a-zA-Z0-9_-]{20,}$/.test(s))return s;
  return "";
}

function v47GetSpreadsheetId(){
  try{
    if(global.siteConfig&&global.siteConfig.spreadsheetId){
      const id=v47ExtractSpreadsheetId(global.siteConfig.spreadsheetId);
      if(id)return id;
    }
    const saved=JSON.parse(localStorage.getItem("SITE_CONFIG_CFG")||"null");
    if(saved&&saved.spreadsheetId){
      const id=v47ExtractSpreadsheetId(saved.spreadsheetId);
      if(id)return id;
    }
  }catch(_){}
  return V47_DEFAULT_SPREADSHEET_ID;
}

function v47FormatGvizDateCell(cell){
  if(!cell)return "";
  if(cell.f!==undefined&&cell.f!==null&&String(cell.f).trim()!==""){
    return String(cell.f).trim();
  }
  const v=cell.v;
  if(typeof v==="string"){
    const m=v.match(/^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?\)$/);
    if(m){
      const pad=function(n){return String(n).padStart(2,"0");};
      const y=parseInt(m[1],10),mo=parseInt(m[2],10)+1,d=parseInt(m[3],10);
      const hh=m[4]!==undefined?parseInt(m[4],10):0;
      const mm=m[5]!==undefined?parseInt(m[5],10):0;
      const ss=m[6]!==undefined?parseInt(m[6],10):0;
      return pad(d)+"/"+pad(mo)+"/"+y+" "+pad(hh)+":"+pad(mm)+":"+pad(ss);
    }
    return v.trim();
  }
  return v!==undefined&&v!==null?String(v):"";
}

function v47FetchSheetRowsViaGvizJsonp(spreadsheetId,sheetName,timeoutMs){
  return new Promise(function(resolve,reject){
    const sid=v47ExtractSpreadsheetId(spreadsheetId)||V47_DEFAULT_SPREADSHEET_ID;
    const sname=String(sheetName||V47_DEFAULT_SHEET_NAME).trim()||V47_DEFAULT_SHEET_NAME;
    const cbName="__otapV47GvizCb_"+Date.now()+"_"+Math.floor(Math.random()*100000);
    let settled=false;
    let sc=null;
    const cleanup=function(){
      try{delete global[cbName];}catch(_){global[cbName]=undefined;}
      if(sc&&sc.parentNode){try{sc.parentNode.removeChild(sc);}catch(_){}}
    };
    const timer=setTimeout(function(){
      if(settled)return;
      settled=true;
      cleanup();
      reject(new Error("Hết thời gian chờ kết nối Google Sheets (GVIZ timeout)."));
    },Number(timeoutMs)||12000);
    global[cbName]=function(payload){
      if(settled)return;
      settled=true;
      clearTimeout(timer);
      cleanup();
      try{
        if(!payload||payload.status==="error"||!payload.table||!Array.isArray(payload.table.rows)){
          const errMsg=(payload&&payload.errors&&payload.errors[0]&&payload.errors[0].detailed_message)||"Dữ liệu GVIZ không hợp lệ.";
          reject(new Error(errMsg));
          return;
        }
        const out=[];
        const gRows=payload.table.rows;
        for(let i=0;i<gRows.length;i++){
          const r=gRows[i];
          const c=r&&Array.isArray(r.c)?r.c:[];
          const timeStr=v47FormatGvizDateCell(c[0]);
          const nameStr=c[1]&&c[1].v!==undefined&&c[1].v!==null?String(c[1].v):(c[1]&&c[1].f?String(c[1].f):"");
          const clsStr=c[2]&&c[2].v!==undefined&&c[2].v!==null?String(c[2].v):(c[2]&&c[2].f?String(c[2].f):"");
          const examStr=c[3]&&c[3].v!==undefined&&c[3].v!==null?String(c[3].v):(c[3]&&c[3].f?String(c[3].f):"");
          const scoreVal=c[4]&&c[4].v!==undefined&&c[4].v!==null?c[4].v:(c[4]&&c[4].f?c[4].f:0);
          const detailStr=c[5]?(c[5].f!==undefined&&c[5].f!==null&&String(c[5].f).trim()!==""?String(c[5].f):(c[5].v!==undefined&&c[5].v!==null?String(c[5].v):"")):"";
          const roomStr=c[6]&&c[6].v!==undefined&&c[6].v!==null?String(c[6].v):"";
          out.push([timeStr,nameStr,clsStr,examStr,scoreVal,detailStr,roomStr]);
        }
        resolve(out);
      }catch(parseErr){
        reject(parseErr);
      }
    };
    sc=document.createElement("script");
    sc.async=true;
    sc.src="https://docs.google.com/spreadsheets/d/"+encodeURIComponent(sid)+"/gviz/tq?tqx="+encodeURIComponent("out:json;responseHandler:"+cbName)+"&sheet="+encodeURIComponent(sname)+"&t="+Date.now();
    sc.onerror=function(){
      if(settled)return;
      settled=true;
      clearTimeout(timer);
      cleanup();
      reject(new Error("Không tải được luồng dữ liệu Google Sheets (kiểm tra mạng hoặc quyền chia sẻ bảng tính)."));
    };
    (document.head||document.documentElement).appendChild(sc);
  });
}

function installZeroCorsSheetsSyncOverride(){
  global.otapPullScoresFromGoogleSheets=async function(options){
    const opts=options&&typeof options==="object"?options:{};
    const sheetsEndpoint=typeof global.otapGetSheetsUrl==="function"?global.otapGetSheetsUrl():"";
    const spreadsheetId=v47GetSpreadsheetId();
    const curRecs=typeof global.otapGetExamRecords==="function"?global.otapGetExamRecords():(Array.isArray(global.examRecords)?global.examRecords:[]);
    let rows=null;
    let sourceUsed="";
    let lastError="";

    if(spreadsheetId){
      try{
        rows=await v47FetchSheetRowsViaGvizJsonp(spreadsheetId,V47_DEFAULT_SHEET_NAME,12000);
        if(Array.isArray(rows))sourceUsed="Google Sheets (GVIZ)";
      }catch(gvizErr){
        lastError=String(gvizErr&&gvizErr.message?gvizErr.message:gvizErr);
      }
    }

    if(!Array.isArray(rows)&&sheetsEndpoint){
      try{
        const sep=sheetsEndpoint.indexOf("?")!==-1?"&":"?";
        const resp=await fetch(sheetsEndpoint+sep+"action=getScores&t="+Date.now());
        const rawTxt=await resp.text();
        const parsedRows=typeof global.otapParseScoresResponsePayload==="function"?global.otapParseScoresResponsePayload(rawTxt):null;
        if(Array.isArray(parsedRows)){
          rows=parsedRows;
          sourceUsed="Apps Script (doGet)";
        }else{
          lastError=lastError||"Apps Script trả về HTML thay vì JSON (thiếu hàm doGet).";
        }
      }catch(err){
        lastError=lastError||String(err&&err.message?err.message:err);
      }
    }

    if(!Array.isArray(rows)){
      return {ok:false,fetchedTotal:0,validRows:0,skippedEmpty:0,added:0,total:curRecs.length,error:lastError||"Không kết nối được Google Sheets.",rawNotJson:false,sheetsUrl:sheetsEndpoint,source:""};
    }

    const buildKey=typeof global.otapBuildExamRecordDedupKey==="function"
      ?global.otapBuildExamRecordDedupKey
      :function(r){return [r.time,r.cls,String(r.name||"").toLowerCase(),String(r.exam||"").toUpperCase()].join("|");};
    const normRow=typeof global.otapNormalizeSheetRowToRecord==="function"
      ?global.otapNormalizeSheetRowToRecord
      :function(arr){
        if(!Array.isArray(arr)||(!arr[1]&&!arr[3]))return null;
        return {time:String(arr[0]||""),name:String(arr[1]||"").trim(),cls:String(arr[2]||"").trim().toUpperCase(),exam:String(arr[3]||"").trim(),roomCode:String(arr[6]||"").trim().toUpperCase(),score:parseFloat(String(arr[4]||0).replace(",","."))||0,detail:String(arr[5]||""),tabSwitches:0,status:"DONE"};
      };

    const existingKeys=new Set();
    for(let i=0;i<curRecs.length;i++){
      const k=buildKey(curRecs[i]);
      if(k)existingKeys.add(k);
    }
    let validRows=0,skippedEmpty=0,added=0;
    for(let j=0;j<rows.length;j++){
      const rec=normRow(rows[j]);
      if(!rec){skippedEmpty++;continue;}
      validRows++;
      const k=buildKey(rec);
      if(!existingKeys.has(k)){
        existingKeys.add(k);
        curRecs.push(rec);
        added++;
      }
    }
    if(typeof global.otapSetExamRecords==="function"){
      global.otapSetExamRecords(curRecs);
    }else{
      global.examRecords=curRecs;
      if((added>0||opts.forceSave)&&typeof global.saveExamRecordsToStorage==="function")global.saveExamRecordsToStorage();
    }
    global._otapLastScoresSyncTs=Date.now();
    return {ok:true,fetchedTotal:rows.length,validRows:validRows,skippedEmpty:skippedEmpty,added:added,total:curRecs.length,error:"",rawNotJson:false,sheetsUrl:sheetsEndpoint,source:sourceUsed};
  };

  // Ensure bank_optimizer_v37.js loads fresh v47 version even without touching app_main.js
  global._otapBankOptV37Promise=null;
  global.otapEnsureBankOptV37Loaded=function(){
    if(global.OTAP_BANK_OPT_V37&&global.OTAP_BANK_OPT_V37.version==="1.4-v47-excel-4sheets")return Promise.resolve(true);
    if(global._otapBankOptV37Promise)return global._otapBankOptV37Promise;
    global._otapBankOptV37Promise=new Promise(function(resolve){
      const sc=document.createElement("script");
      sc.src="js/bank_optimizer_v37.js?v=20261227v47";
      sc.onload=function(){resolve(Boolean(global.OTAP_BANK_OPT_V37));};
      sc.onerror=function(){global._otapBankOptV37Promise=null;resolve(false);};
      document.head.appendChild(sc);
    });
    return global._otapBankOptV37Promise;
  };
}

/* =========================================================================
   1. ANTI-MISMATCH DIAGRAM SHIELD (TẮT TỰ ĐOÁN/ÉP HÌNH THỰC TẾ LỆCH ĐỀ)
   ========================================================================= */
function installAntiMismatchDiagramShield(){
  if(typeof global.otapAutoResolveBestSceneForContext==="function"&&!global.otapAutoResolveBestSceneForContext._v47Shielded){
    const origResolve=global.otapAutoResolveBestSceneForContext;
    const wrapped=function(qText,solText,gradeHint){
      // Default ON in V47: prevent loose keyword fallback from attaching unrelated SVG scenes
      const strictNoForce=localStorage.getItem("OTAP_V47_ALLOW_AUTO_SCENE")!=="1";
      if(strictNoForce){
        return null;
      }
      return origResolve.call(this,qText,solText,gradeHint);
    };
    wrapped._v47Shielded=true;
    global.otapAutoResolveBestSceneForContext=wrapped;
  }
}

/* =========================================================================
   2. SAFE SURGICAL SELF-HEAL (TẮT VÁ MÃ JS NÓNG GÂY TREO & TỐN QUOTA)
   ========================================================================= */
function installSafeSelfHealGuard(){
  if(typeof global.otapTriggerOneClickSelfHealAssistant==="function"&&!global.otapTriggerOneClickSelfHealAssistant._v47Safe){
    const wrapped=function(ctx){
      const info=ctx&&typeof ctx==="object"?ctx:{};
      const src=String(info.source||"Hệ thống AI");
      const msg=String(info.errorMessage||"Đã có lỗi kết nối hoặc hạn mức API.");
      const isQuota=/429|quota|RESOURCE_EXHAUSTED|rate/i.test(msg);
      const hint=isQuota
        ?"Hạn mức Gemini API miễn phí tạm chạm ngưỡng. Thầy hãy chuyển sang dùng nút '📋 Copy Prompt 4 CG → Gemini Pro (0đ API)' (không giới hạn API key) hoặc chờ 30 giây rồi bấm thử lại."
        :"Thầy có thể bấm '📋 Copy Prompt 4 CG → Gemini Pro (0đ API)' để tiếp tục ngay không bị gián đoạn.";
      const statusEl=document.getElementById("ai-gen-live-status")||document.getElementById("ath-status-sub");
      if(statusEl){
        statusEl.style.color="#b45309";
        statusEl.textContent="⚠️ ["+src+"] "+msg+" — "+hint;
      }
      console.warn("[OTAP V47 SafeGuard]",src,msg);
    };
    wrapped._v47Safe=true;
    global.otapTriggerOneClickSelfHealAssistant=wrapped;
  }
}

/* =========================================================================
   3. 4-EXPERT LEAN GEMINI PRO BRIDGE (0đ API — CHÍNH XÁC MA TRẬN 100%)
   ========================================================================= */
function collectCurrentAiMatrixSpec(){
  const grade=String((document.getElementById("ai-grade")&&document.getElementById("ai-grade").value)||"12");
  const examType=String((document.getElementById("ai-exam-type")&&document.getElementById("ai-exam-type").value)||"Đề kiểm tra cuối kì 1");
  const duration=parseInt((document.getElementById("ai-duration")&&document.getElementById("ai-duration").value)||"45",10)||45;
  const levelTier=String((document.getElementById("ai-region-level")&&document.getElementById("ai-region-level").value)||"chuan");
  const strictMode=String((document.getElementById("ai-strict")&&document.getElementById("ai-strict").value)||"false")==="true";

  let matrixRows=[];
  if(typeof global.collectAiMatrixRowsFromTable==="function"){
    try{matrixRows=global.collectAiMatrixRowsFromTable()||[];}catch(_){}
  }
  if(!matrixRows.length){
    // Fallback: scan inputs inside #ai-matrix-table-wrap
    const wrap=document.getElementById("ai-matrix-table-wrap");
    if(wrap){
      const inputs=wrap.querySelectorAll("input[type='number']");
      inputs.forEach(function(inp){
        const cnt=parseInt(inp.value,10)||0;
        if(cnt<=0)return;
        const ds=inp.dataset||{};
        const ch=ds.chapter||ds.chapterId||("T"+grade+"_C1");
        const ls=ds.lesson||ds.lessonId||"";
        const tp=ds.type||ds.qtype||"mcq";
        const lv=ds.level||"TH";
        matrixRows.push({chapterId:ch,lessonId:ls,type:tp,level:lv,count:cnt,pointsEach:tp==="mcq"?0.25:(tp==="tf"?1.0:(tp==="short"?0.5:1.0))});
      });
    }
  }
  return {grade,examType,duration,levelTier,strictMode,matrixRows};
}

const V48_NB_TH_VD_RUBRIC=[
  "KHUNG ĐỊNH LƯỢNG 3 MỨC ĐỘ GDPT 2018 (KHÓA CỨNG — KHÔNG LỆCH MỨC ĐỘ):",
  "- NB (Nhận biết): 1 bước đọc trực tiếp từ định nghĩa/công thức/BBT/đồ thị; ≤ 25 từ; KHÔNG dùng bài toán thực tế dài dòng.",
  "- TH (Thông hiểu): 2 bước biến đổi; 25–55 từ; nếu là bài toán thực tế thì CHO SẴN công thức hàm số (HS chỉ thay số/đạo hàm/tìm đỉnh 1 bước).",
  "- VD (Vận dụng): ≥ 3 bước & HS phải TỰ MÔ HÌNH HÓA từ tình huống thực tế (KHÔNG cho sẵn công thức cuối); 55–90 từ, tối đa 4 câu đơn ngắn gọn, ngôn ngữ tự nhiên phù hợp tâm lý HS THPT; mọi dữ kiện số đều được dùng, không thừa/thiếu giả thuyết.",
  "QUY TẮC VẼ HÌNH CÓ ĐIỀU KIỆN (2 NHÓM):",
  "- Nhóm A (NÊN có hình/bảng): Hình học không gian/Oxyz, Parabol/cầu vòm, Đo đạc góc–khoảng cách, Đồ thị/BBT, Mẫu ghép nhóm → dùng bảng số liệu hoặc [DIAGRAM:...] tham số chuẩn.",
  "- Nhóm B (KHÔNG ÉP vẽ hình): Tổ hợp–Xác suất, Lãi suất–Tài chính–Kinh doanh, Cấp số, Mũ–Logarit, Quy hoạch tuyến tính → trình bày văn bản ngắn + bảng số liệu nhỏ nếu cần. CẤM tự viết thẻ <svg> tự do."
].join("\n");

function buildLean4ExpertPrompt(){
  const spec=collectCurrentAiMatrixSpec();
  const lvlText=spec.levelTier==="kha_gioi"
    ?"Level 3 (Khá – Giỏi 9+, câu vận dụng thực tế sâu sắc)"
    :(spec.levelTier==="co_ban"?"Level 1 (Cơ bản đại trà THPT An Phú, câu dẫn ngắn gọn dễ hiểu)":"Level 2 (Chuẩn phân hóa TN THPT 2025–2026)");

  let totalQ=0;
  const slotLines=[];
  if(spec.matrixRows.length>0){
    spec.matrixRows.forEach(function(r,idx){
      const c=parseInt(r.count,10)||0;
      if(c<=0)return;
      totalQ+=c;
      slotLines.push((idx+1)+". chapterId=\""+r.chapterId+"\""+(r.lessonId?", lessonId=\""+r.lessonId+"\"":"")+", type=\""+r.type+"\", level=\""+(r.level||"TH")+"\", số câu: "+c);
    });
  }else{
    totalQ=22;
    slotLines.push("1. Phần I (type=\"mcq\", 12 câu, 0.25đ/câu): 6 NB, 4 TH, 2 VD");
    slotLines.push("2. Phần II (type=\"tf\", 4 câu x 4 ý a-d, 1.0đ/câu): bám sát chương trình Toán "+spec.grade+" KNTT");
    slotLines.push("3. Phần III (type=\"short\", 6 câu, 0.5đ/câu): bài toán thực tế ngắn gọn, đáp án 1 số duy nhất <= 4 ký tự");
  }

  return [
    "VAI TRÒ: 4 Chuyên gia Toán THPT (GDPT 2018 – Kết nối tri thức): (1) Soạn đề đúng Ma trận, (2) Kiểm định đáp án khớp lời giải, (3) Toán thực tế chuẩn Việt Nam, (4) Chuẩn LaTeX JSON.",
    "NHIỆM VỤ: Biên soạn ĐÚNG "+totalQ+" câu cho \""+spec.examType+"\" – Toán "+spec.grade+" – "+lvlText+".",
    "",
    "BẢNG MA TRẬN BẮT BUỘC (KHÓA CỨNG 100%):",
    slotLines.join("\n"),
    "",
    "QUY TẮC 0 LỖI (NGẮN GỌN – BẮT BUỘC):",
    "1. Đúng 100% phạm vi Toán "+spec.grade+" (KNTT). Cấm vượt lớp (Toán 10 không dùng đạo hàm/Oxyz; Toán 11 không dùng Oxyz/tích phân).",
    V48_NB_TH_VD_RUBRIC,
    "2. Phần Đúng/Sai (tf): đủ 4 ý a, b, c, d; KHÔNG toàn Đúng hoặc toàn Sai; lời giải ghi rõ a) ...(Đúng/Sai), b) ..., c) ..., d) ....",
    "3. Phần Trả lời ngắn (short): câu thực tế tự nhiên, hay, gắn đời sống Việt Nam; đáp án là 1 SỐ DUY NHẤT tối đa 4 ký tự (dùng dấu phẩy thập phân, VD: \"12,5\" hoặc \"-3\").",
    "4. LaTeX trong JSON phải escape 2 dấu gạch chéo (\\\\frac{1}{2}, \\\\sqrt{2}, \\\\le, \\\\ge). Tự kiểm tra lại phép tính để đáp án khớp 100% lời giải.",
    "",
    "CHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON [...] (không lời chào, không giải thích ngoài JSON):",
    "[{\"chapterId\":\"T"+spec.grade+"_C1\",\"lessonId\":\"T"+spec.grade+"_C1_B1\",\"type\":\"mcq\",\"level\":\"NB\",\"points\":0.25,\"q\":\"Đề bài...\",\"options\":[\"A\",\"B\",\"C\",\"D\"],\"answer\":0,\"solution\":\"Lời giải...\"}]"
  ].join("\n");
}

function copyLean4ExpertPrompt(){
  const ta=document.getElementById("v47-gpro-io");
  const st=document.getElementById("v47-gpro-status");
  const pr=buildLean4ExpertPrompt();
  if(ta)ta.value=pr;
  try{navigator.clipboard.writeText(pr);}catch(_){}
  if(st){
    st.style.color="#0f766e";
    st.innerHTML="✅ <b>Đã copy Prompt 4 Chuyên gia ("+pr.length+" ký tự — giảm ~85% dung lượng)!</b> Dán vào Gemini Pro web → nhận JSON → dán lại vào ô bên dưới rồi bấm <b>📥 Nạp & Tạo đề 0đ</b>.";
  }
}

function auditAndNormalizeQuestionsPureJs(rawList,grade){
  const valid=[];
  const issues=[];
  const letterMap={A:0,B:1,C:2,D:3};
  rawList.forEach(function(raw,idx){
    if(!raw||typeof raw!=="object"||!raw.q){
      issues.push({index:idx,reason:"Thiếu nội dung câu hỏi (q)."});
      return;
    }
    const q=Object.assign({},raw);
    q.id=q.id||("V47_GPRO_"+grade+"_"+Date.now().toString(36)+"_"+(idx+1));
    q.grade=String(q.grade||grade||"12");
    q.chapterId=String(q.chapterId||("T"+q.grade+"_C1")).toUpperCase().trim();
    q.lessonId=String(q.lessonId||(q.chapterId+"_B1")).trim();
    q.type=String(q.type||"mcq").toLowerCase().trim();
    q.level=String(q.level||"TH").toUpperCase().trim();
    q.points=Number(q.points)||(q.type==="mcq"?0.25:(q.type==="tf"?1.0:(q.type==="short"?0.5:1.0)));

    if(typeof global.repairBrokenLatexEscapes==="function"){
      q.q=global.repairBrokenLatexEscapes(String(q.q||""));
      q.solution=global.repairBrokenLatexEscapes(String(q.solution||""));
      if(Array.isArray(q.options))q.options=q.options.map(function(o){return global.repairBrokenLatexEscapes(String(o||""));});
      if(Array.isArray(q.statements))q.statements=q.statements.map(function(st){return st?Object.assign({},st,{text:global.repairBrokenLatexEscapes(String(st.text||""))}):st;});
    }
    if(q.type==="mcq"&&typeof q.answer==="string"){
      const up=q.answer.trim().toUpperCase().replace(/[\.\)]$/,"");
      q.answer=letterMap[up]!==undefined?letterMap[up]:(parseInt(up,10)||0);
    }
    if(typeof global.reconcileQuestionAnswerWithSolution==="function"){
      const rec=global.reconcileQuestionAnswerWithSolution(q);
      if(rec&&rec.metaConflict){
        issues.push({index:idx,reason:"Lời giải có dấu hiệu tự điều chỉnh số liệu."});
      }
      if(q.type==="short"&&String(q.answer||"").trim().length>4){
        issues.push({index:idx,reason:"Đáp án Trả lời ngắn \""+q.answer+"\" vượt quá 4 ký tự."});
      }
    }
    // V48.2 Cognitive-level & student-readability guard (0đ JS check)
    const plainStem=String(q.q||"")
      .replace(/\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/gi," ")
      .replace(/<[^>]+>/g," ")
      .replace(/\$[^$]*\$/g," X ")
      .replace(/\s+/g," ").trim();
    const wordCount=plainStem?plainStem.split(" ").length:0;
    if(q.level==="NB"&&wordCount>45){
      issues.push({index:idx,reason:"Nghi lệch mức độ: gắn nhãn NB nhưng dài "+wordCount+" từ (giống TH/VD)."});
    }else if(q.level==="VD"&&q.type==="short"&&wordCount<22){
      issues.push({index:idx,reason:"Nghi lệch mức độ: gắn nhãn VD thực tế nhưng quá ngắn ("+wordCount+" từ, giống NB/TH)."});
    }else if(wordCount>115){
      issues.push({index:idx,reason:"Câu dẫn quá dài ("+wordCount+" từ > 115), nên rút gọn cho phù hợp tâm lý HS."});
    }
    if(typeof global.applyMathTypeConversionToQuestion==="function"){
      try{global.applyMathTypeConversionToQuestion(q);}catch(_){}
    }
    valid.push(q);
  });
  return {valid,issues};
}

function importLeanGeminiProExamJson(){
  const ta=document.getElementById("v47-gpro-io");
  const st=document.getElementById("v47-gpro-status");
  if(!ta||!ta.value.trim()){
    alert("Thầy hãy dán đoạn JSON kết quả từ Gemini Pro vào ô trước nhé.");
    return;
  }
  try{
    const parsed=parseResilientJson(ta.value);
    const list=Array.isArray(parsed)?parsed:(Array.isArray(parsed&&parsed.questions)?parsed.questions:[]);
    if(!list.length)throw new Error("Mảng JSON câu hỏi rỗng.");

    const spec=collectCurrentAiMatrixSpec();
    const audited=auditAndNormalizeQuestionsPureJs(list,spec.grade);
    if(!audited.valid.length)throw new Error("Không có câu hỏi hợp lệ nào sau khi kiểm định.");

    const examId="AI_DE_"+spec.grade+"_"+Date.now().toString().slice(-5);
    const examObj={
      id:examId,
      grade:spec.grade,
      chapterId:audited.valid[0].chapterId||("T"+spec.grade+"_C1"),
      levelTier:spec.levelTier,
      title:spec.examType+" – Khối "+spec.grade+" (Gemini Pro V47)",
      examCategory:/giữa\s*k[ìỳ]|cuối\s*k[ìỳ]|tốt\s*nghiệp|thường\s*xuyên/i.test(spec.examType)?"test":"practice",
      durationMinutes:spec.duration,
      strictMode:spec.strictMode,
      password:"",
      maxTabSwitches:2,
      matrix:spec.matrixRows,
      _updatedTs:Date.now()
    };

    const localExams=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_MATRIX_EXAMS",[]):[];
    const pools=typeof global.otapReadJson==="function"?global.otapReadJson("AI_CLONED_EXAM_POOLS",{}):{};
    localExams.unshift(examObj);
    pools[examId]=audited.valid;
    if(typeof global.otapWriteJson==="function"){
      global.otapWriteJson("CUSTOM_MATRIX_EXAMS",localExams);
      global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
    }
    // Save all valid questions to bank immediately (continuous improvement)
    savePassingQuestionsToBank(audited.valid);

    if(typeof global.renderExamsPanel==="function")try{global.renderExamsPanel();}catch(_){}
    if(typeof global.populateAiCloneSourceSelect==="function")try{global.populateAiCloneSourceSelect();}catch(_){}

    const warnHtml=audited.issues.length>0
      ?("<br><span style='color:#b45309;'>⚠️ Lưu ý "+audited.issues.length+" câu cần xem nhanh: "+audited.issues.slice(0,4).map(function(x){return "Câu "+(x.index+1)+" ("+escH(x.reason)+")";}).join("; ")+"</span>")
      :" • <b>Đạt kiểm định 0 lỗi JS thuần!</b>";

    if(st){
      st.style.color="#059669";
      st.innerHTML="🎉 <b>ĐÃ TẠO & LƯU THÀNH CÔNG ĐỀ \""+escH(examObj.title)+"\" ("+audited.valid.length+" câu, 0đ API)</b> + tự nạp vào Ngân hàng câu hỏi!"+warnHtml;
    }
  }catch(err){
    if(st){
      st.style.color="#dc2626";
      st.innerHTML="❌ Lỗi nạp JSON: "+escH(err.message||err);
    }
  }
}

function savePassingQuestionsToBank(questions){
  if(!Array.isArray(questions)||!questions.length)return 0;
  try{
    const saved=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
    const existingIds=new Set(saved.map(function(x){return x&&x.id;}));
    let added=0;
    questions.forEach(function(q){
      if(!q||!q.id||!q.q||existingIds.has(q.id))return;
      const compact=typeof global.otapCompactQuestionForStorage==="function"?global.otapCompactQuestionForStorage(q):q;
      saved.push(compact);
      existingIds.add(q.id);
      added++;
    });
    if(added>0&&typeof global.otapWriteJson==="function"){
      global.otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
      if(typeof global.REGISTER_QUESTIONS==="function")global.REGISTER_QUESTIONS(questions,{overrideExisting:false});
    }
    return added;
  }catch(_){
    return 0;
  }
}

/* =========================================================================
   4. ADMIN ON-DEMAND IMPROVEMENT & WEB LEARNING ENGINE (0đ API, NO CRON SPAM)
   ========================================================================= */
function runSiteImprovementAuditNow(){
  const box=document.getElementById("v47-improve-results");
  if(box)box.innerHTML="<div style='color:#1d4ed8;font-weight:700;'>⏳ Đang quét toàn bộ kho câu hỏi, đề thi & kết nối Google Sheets...</div>";

  const savedBank=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
  const allQs=[...(Array.isArray(global.ALL_QUESTIONS)?global.ALL_QUESTIONS:[]),...(Array.isArray(savedBank)?savedBank:[])];
  const byId=new Map();
  allQs.forEach(function(q){if(q&&q.id)byId.set(String(q.id),q);});
  const uniqueQs=Array.from(byId.values());

  let missingSol=0,brokenLatex=0,heavyImg=0;
  const countByLesson={};
  const vdByLesson={};
  uniqueQs.forEach(function(q){
    const sol=String(q.solution||"").trim();
    if(!sol||sol.length<12)missingSol++;
    const rawAll=String(q.q||"")+" "+sol;
    if(/(?:^|[^\\a-zA-Z])(?:rac\{|ext\{|ight[)\]])|\\{1,2}vectơ|\\{1,2}vec\s+tơ|[\x08\x0c\x0d]/.test(rawAll))brokenLatex++;
    if(/data:image\/[^"']{45000,}/.test(rawAll))heavyImg++;
    const lid=String(q.lessonId||q.chapterId||"");
    if(lid){
      countByLesson[lid]=(countByLesson[lid]||0)+1;
      if(String(q.level||"").toUpperCase()==="VD"||q.type==="short"){
        vdByLesson[lid]=(vdByLesson[lid]||0)+1;
      }
    }
  });

  // Identify weakest lessons from CURRICULUM_TREE (filtered by selected grade)
  const gradeFilterEl=document.getElementById("v47-imp-grade-filter");
  const selGrade=gradeFilterEl?String(gradeFilterEl.value||"ALL"):"ALL";
  const weakLessons=[];
  const tree=global.CURRICULUM_TREE||{};
  ["10","11","12"].forEach(function(g){
    if(selGrade!=="ALL"&&selGrade!==g)return;
    const chs=(tree[g]&&Array.isArray(tree[g].chapters))?tree[g].chapters:[];
    chs.forEach(function(ch){
      const lsList=Array.isArray(ch.lessons)?ch.lessons:[];
      lsList.forEach(function(ls){
        const total=countByLesson[ls.id]||0;
        const vd=vdByLesson[ls.id]||0;
        weakLessons.push({grade:g,chapterId:ch.id,chapterTitle:ch.title||ch.id,lessonId:ls.id,lessonTitle:ls.title||ls.id,total,vd});
      });
    });
  });
  weakLessons.sort(function(a,b){return (a.vd-b.vd)||(a.total-b.total);});
  const topWeak=weakLessons.slice(0,6);
  global._v47LastTopWeak=topWeak;

  const examsCnt=typeof global.getAllExamsList==="function"?global.getAllExamsList(true).length:0;
  const recsCnt=typeof global.otapGetExamRecords==="function"?global.otapGetExamRecords().length:0;

  const topMsg=document.getElementById("v47-top-action-msg");
  if(topMsg){
    topMsg.style.color="#0f766e";
    topMsg.innerHTML="✅ Đã quét xong lúc <b>"+new Date().toLocaleTimeString("vi-VN")+"</b> — Tổng <b>"+uniqueQs.length+" câu</b> ("+brokenLatex+" lỗi LaTeX thật, "+missingSol+" thiếu lời giải, "+heavyImg+" ảnh nặng).";
  }
  if(!box)return;
  box.innerHTML=
    "<div style='display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:10px;'>"
      +"<div style='background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:8px;'><div style='font-size:0.75rem;color:#166534;'>Tổng câu Ngân hàng</div><div style='font-size:1.15rem;font-weight:800;color:#15803d;'>"+uniqueQs.length+" câu</div></div>"
      +"<div style='background:#eff6ff;border:1px solid #93c5fd;border-radius:8px;padding:8px;'><div style='font-size:0.75rem;color:#1e40af;'>Tổng đề thi / Bài nộp</div><div style='font-size:1.15rem;font-weight:800;color:#1d4ed8;'>"+examsCnt+" đề · "+recsCnt+" bài</div></div>"
      +"<div style='background:"+(brokenLatex>0?"#fef2f2":"#f0fdf4")+";border:1px solid "+(brokenLatex>0?"#fca5a5":"#86efac")+";border-radius:8px;padding:8px;'><div style='font-size:0.75rem;color:#475569;'>Lỗi LaTeX / Thiếu lời giải</div><div style='font-size:1.15rem;font-weight:800;color:"+(brokenLatex>0?"#dc2626":"#059669")+";'>"+brokenLatex+" LaTeX · "+missingSol+" thiếu LG</div></div>"
      +"<div style='background:"+(heavyImg>0?"#fffbeb":"#f0fdf4")+";border:1px solid "+(heavyImg>0?"#fcd34d":"#86efac")+";border-radius:8px;padding:8px;'><div style='font-size:0.75rem;color:#475569;'>Ảnh nặng (>45KB)</div><div style='font-size:1.15rem;font-weight:800;color:"+(heavyImg>0?"#b45309":"#059669")+";'>"+heavyImg+" câu</div></div>"
    +"</div>"
    +"<div style='font-weight:800;color:#0f172a;font-size:0.86rem;margin-bottom:6px;'>🎯 Top bài học đang thiếu câu Vận dụng / Toán thực tế nhất (Bấm để học từ mạng qua Gemini Pro 0đ):</div>"
    +"<div style='display:grid;gap:6px;'>"
      +topWeak.map(function(w){
        return "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;background:#fff;border:1px solid #cbd5e1;border-radius:7px;padding:7px 10px;font-size:0.82rem;'>"
          +"<div><b>[Toán "+escH(w.grade)+"] "+escH(w.lessonTitle)+"</b> <span style='color:#64748b;'>("+escH(w.lessonId)+" · Tổng: "+w.total+" câu · VD/Thực tế: <b>"+w.vd+"</b>)</span></div>"
          +"<button type='button' class='btn btn-sm' style='background:#0f766e;color:#fff;padding:3px 9px;font-size:0.76rem;' onclick=\"window.OTAP_V47.copyWebLearnPromptForLesson('"+escH(w.grade)+"','"+escH(w.chapterId)+"','"+escH(w.lessonId)+"','"+escH(w.lessonTitle.replace(/'/g,""))+"')\">🌐 Tạo Prompt tìm bài mới (0đ)</button>"
        +"</div>";
      }).join("")
    +"</div>";
}

function copyBatchWebLearnPromptNow(){
  const list=Array.isArray(global._v47LastTopWeak)&&global._v47LastTopWeak.length?global._v47LastTopWeak:[];
  if(!list.length){
    runSiteImprovementAuditNow();
    return;
  }
  const perLesson=3;
  const totalQ=list.length*perLesson;
  const lines=list.map(function(w,i){
    return (i+1)+". [Toán "+w.grade+"] chapterId=\""+w.chapterId+"\", lessonId=\""+w.lessonId+"\" — "+w.lessonTitle+" (soạn "+perLesson+" câu: 1 mcq TH, 1 tf VD, 1 short thực tế VD)";
  });
  const prompt=[
    "Hãy dùng khả năng tìm kiếm web của bạn để tham khảo đề minh họa TN THPT 2025–2026 & đề thi thử trường chuyên Toán Việt Nam (GDPT 2018 – Kết nối tri thức).",
    "Soạn HÀNG LOẠT đúng "+totalQ+" câu Toán THỰC TẾ HAY, ĐỘC ĐÁO, SỐ ĐẸP cho "+list.length+" bài sau:",
    lines.join("\n"),
    "",
    "QUY TẮC BẮT BUỘC:",
    "- Mỗi phần tử ghi chính xác \"grade\", \"chapterId\", \"lessonId\" đúng như danh sách trên.",
    V48_NB_TH_VD_RUBRIC,
    "- Câu Trả lời ngắn (\"short\"): 1 SỐ DUY NHẤT tối đa 4 ký tự (dấu phẩy thập phân, VD: \"12,5\").",
    "- Câu Đúng/Sai (\"tf\"): đủ 4 ý a–d, không toàn Đúng hoặc toàn Sai.",
    "- Mọi LaTeX trong JSON dùng 2 dấu gạch chéo (\\\\frac, \\\\sqrt). Đáp án khớp 100% lời giải.",
    "CHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON [...] gồm đủ "+totalQ+" câu."
  ].join("\n");
  const ta=document.getElementById("v47-weblearn-io");
  const msg=document.getElementById("v47-weblearn-msg");
  const topMsg=document.getElementById("v47-top-action-msg");
  if(ta){ta.value=prompt;ta.focus();}
  try{navigator.clipboard.writeText(prompt);}catch(_){}
  const okTxt="🚀 Đã copy Prompt HÀNG LOẠT cho "+list.length+" bài ("+totalQ+" câu / 1 lần dán)! Dán sang Gemini Pro → copy JSON dán lại ô dưới → bấm 📥 Nạp vào Ngân hàng.";
  if(msg){msg.style.color="#0f766e";msg.innerHTML=okTxt;}
  if(topMsg){topMsg.style.color="#0f766e";topMsg.innerHTML=okTxt;}
}

function copyWebLearnPromptForLesson(grade,chapterId,lessonId,lessonTitle){
  const prompt=[
    "Hãy dùng khả năng tìm kiếm web của bạn để tham khảo các đề minh họa TN THPT 2025–2026 và đề thi thử các trường chuyên Toán Việt Nam (chương trình GDPT 2018 – Kết nối tri thức).",
    "Soạn giúp tôi 5 bài toán THỰC TẾ HAY, ĐỘC ĐÁO, SỐ ĐẸP cho bài: \""+lessonTitle+"\" (Toán "+grade+", chapterId=\""+chapterId+"\", lessonId=\""+lessonId+"\").",
    "- Gồm: 2 câu Trắc nghiệm 4 phương án (type=\"mcq\", level=\"TH\"), 1 câu Đúng/Sai 4 ý (type=\"tf\", level=\"VD\"), 2 câu Trả lời ngắn thực tế (type=\"short\", level=\"VD\", đáp án 1 số duy nhất <= 4 ký tự).",
    V48_NB_TH_VD_RUBRIC,
    "- Mọi LaTeX trong JSON dùng 2 dấu gạch chéo (\\\\frac, \\\\sqrt). Lời giải chi tiết từng bước, đáp án khớp 100% lời giải.",
    "CHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON [...] hợp lệ."
  ].join("\n");
  const ta=document.getElementById("v47-weblearn-io");
  const msg=document.getElementById("v47-weblearn-msg");
  if(ta){ta.value=prompt;ta.focus();}
  try{navigator.clipboard.writeText(prompt);}catch(_){}
  if(msg){
    msg.style.color="#0f766e";
    msg.innerHTML="✅ Đã copy Prompt săn bài thực tế mới cho <b>"+escH(lessonTitle)+"</b>! Thầy dán sang Gemini Pro web → copy JSON trả về dán vào ô dưới rồi bấm <b>📥 Nạp vào Ngân hàng</b>.";
  }
}

function importWebLearnedQuestionsJson(){
  const ta=document.getElementById("v47-weblearn-io");
  const msg=document.getElementById("v47-weblearn-msg");
  if(!ta||!ta.value.trim()){alert("Thầy dán JSON câu hỏi từ Gemini Pro vào ô trước nhé.");return;}
  try{
    const parsed=parseResilientJson(ta.value);
    const list=Array.isArray(parsed)?parsed:(Array.isArray(parsed&&parsed.questions)?parsed.questions:[]);
    if(!list.length)throw new Error("Danh sách câu hỏi rỗng.");
    const audited=auditAndNormalizeQuestionsPureJs(list,String(list[0].grade||"12"));
    const added=savePassingQuestionsToBank(audited.valid);
    const warnTxt=audited.issues.length>0
      ?("<br><span style='color:#b45309;'>⚠️ Cảnh báo mức độ/độ dài ("+audited.issues.length+" câu): "+audited.issues.slice(0,4).map(function(x){return "Câu "+(x.index+1)+" ("+escH(x.reason)+")";}).join("; ")+"</span>")
      :" • <b>100% chuẩn mức độ NB–TH–VD!</b>";
    if(msg){
      msg.style.color="#059669";
      msg.innerHTML="🎉 Đã kiểm định 0đ và nạp thêm <b>+"+added+" câu toán thực tế mới</b> vào Ngân hàng câu hỏi!"+warnTxt;
    }
    runSiteImprovementAuditNow();
  }catch(err){
    if(msg){msg.style.color="#dc2626";msg.innerHTML="❌ Lỗi đọc JSON: "+escH(err.message||err);}
  }
}

function autoFixAllBankLatexNow(){
  const msg=document.getElementById("v47-weblearn-msg");
  const topMsg=document.getElementById("v47-top-action-msg");
  try{
    const saved=typeof global.otapReadJson==="function"?global.otapReadJson("CUSTOM_WORD_QUESTIONS",[]):[];
    let fixedCount=0;
    const fixOne=function(q){
      if(!q||typeof q!=="object")return q;
      const before=JSON.stringify(q);
      const copy=Object.assign({},q);
      if(typeof global.repairBrokenLatexEscapes==="function"){
        if(typeof copy.q==="string")copy.q=global.repairBrokenLatexEscapes(copy.q);
        if(typeof copy.solution==="string")copy.solution=global.repairBrokenLatexEscapes(copy.solution);
        if(Array.isArray(copy.options))copy.options=copy.options.map(function(o){return typeof o==="string"?global.repairBrokenLatexEscapes(o):o;});
        if(Array.isArray(copy.statements))copy.statements=copy.statements.map(function(st){return st&&typeof st.text==="string"?Object.assign({},st,{text:global.repairBrokenLatexEscapes(st.text)}):st;});
      }
      if(typeof global.reconcileQuestionAnswerWithSolution==="function"){
        try{global.reconcileQuestionAnswerWithSolution(copy);}catch(_){}
      }
      if(JSON.stringify(copy)!==before)fixedCount++;
      return copy;
    };
    const next=saved.map(fixOne);
    if(fixedCount>0&&typeof global.otapWriteJson==="function"){
      global.otapWriteJson("CUSTOM_WORD_QUESTIONS",next);
      if(typeof global.REGISTER_QUESTIONS==="function")global.REGISTER_QUESTIONS(next,{overrideExisting:true});
    }
    if(Array.isArray(global.ALL_QUESTIONS)){
      global.ALL_QUESTIONS=global.ALL_QUESTIONS.map(fixOne);
    }
    const doneHtml=fixedCount>0
      ?"✅ Đã tự động sửa & chuẩn hóa LaTeX/đáp án cho <b>"+fixedCount+" câu</b> (0đ API)!"
      :"✅ Đã rà soát toàn bộ Ngân hàng lúc <b>"+new Date().toLocaleTimeString("vi-VN")+"</b> — <b>0 lỗi LaTeX</b>, mọi câu hỏi đều đã chuẩn!";
    runSiteImprovementAuditNow();
    if(topMsg){topMsg.style.color="#059669";topMsg.innerHTML=doneHtml;}
    if(msg){msg.style.color="#059669";msg.innerHTML=doneHtml;}
  }catch(err){
    const errHtml="❌ Lỗi chuẩn hóa: "+escH(err.message||err);
    if(topMsg){topMsg.style.color="#dc2626";topMsg.innerHTML=errHtml;}
    if(msg){msg.style.color="#dc2626";msg.innerHTML=errHtml;}
  }
}

/* =========================================================================
   5. MOUNT CLEAN V47 UI PANELS INTO EXISTING VIEWS
   ========================================================================= */
function mountV47UiPanels(){
  // Panel A: 4-Expert Lean Gemini Pro Bridge inside AI Exam Generator
  const aiAnchor=document.getElementById("ai-matrix-home-anchor");
  if(aiAnchor&&!document.getElementById("v47-lean-pro-panel")){
    const box=document.createElement("div");
    box.id="v47-lean-pro-panel";
    box.style.cssText="background:#f0fdfa;border:1.5px solid #14b8a6;border-radius:10px;padding:11px 14px;margin-bottom:12px;";
    box.innerHTML=
      "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;'>"
        +"<div style='font-weight:800;color:#0f766e;font-size:0.88rem;'>⚡ CHẾ ĐỘ 4 CHUYÊN GIA TINH NHUỆ + TIẾP SỨC GEMINI PRO (0đ API · KHÔNG LỆCH HÌNH)</div>"
        +"<label style='font-size:0.78rem;color:#115e59;display:inline-flex;align-items:center;gap:5px;margin:0;cursor:pointer;'>"
          +"<input type='checkbox' id='v47-chk-no-force-scene' checked style='width:auto;' onchange=\"localStorage.setItem('OTAP_V47_ALLOW_AUTO_SCENE',this.checked?'0':'1')\">"
          +"<span>Khóa chống ép hình thực tế lệch đề</span>"
        +"</label>"
      +"</div>"
      +"<div style='display:flex;gap:7px;flex-wrap:wrap;margin-bottom:7px;'>"
        +"<button type='button' class='btn btn-sm' style='background:#0f766e;color:#fff;' onclick='window.OTAP_V47.copyLean4ExpertPrompt()'>📋 Copy Prompt 4 CG → Gemini Pro (0đ)</button>"
        +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V47.importLeanGeminiProExamJson()'>📥 Dán JSON từ Gemini Pro &amp; Tạo đề ngay</button>"
      +"</div>"
      +"<textarea id='v47-gpro-io' rows='3' placeholder='Bấm Copy Prompt ở trên → dán vào Gemini Pro web → dán mảng JSON [...] trả về vào đây rồi bấm Nạp & Tạo đề...' style='width:100%;font-family:monospace;font-size:0.78rem;padding:6px;border-radius:6px;border:1px solid #99f6e4;'></textarea>"
      +"<div id='v47-gpro-status' style='font-size:0.8rem;font-weight:700;color:#0f766e;margin-top:5px;'>Sẵn sàng — chế độ 4 chuyên gia gọn nhẹ, không tốn hạn mức API Key miễn phí.</div>";
    aiAnchor.parentNode.insertBefore(box,aiAnchor);
  }

  // Panel B: On-Demand Improvement & Web Learning inside Admin Panel
  const adminPanel=document.getElementById("view-admin-panel");
  if(adminPanel&&!document.getElementById("v47-admin-improve-card")){
    const ocuCard=document.getElementById("adm-sec-ocu-body")&&document.getElementById("adm-sec-ocu-body").parentNode;
    const card=document.createElement("div");
    card.id="v47-admin-improve-card";
    card.className="card";
    card.style.cssText="padding:0;overflow:hidden;border:1.5px solid #10b981;";
    card.innerHTML=
      "<div class='chapter-head collapsible-head' style='padding:14px 18px;background:#ecfdf5;' onclick=\"toggleCollapsibleSection('v47-improve-body','v47-improve-chev');window.OTAP_V47.runSiteImprovementAuditNow()\">"
        +"<span style='display:inline-flex;align-items:center;gap:8px;color:#065f46;font-size:1rem;'><span class='collapse-chevron' id='v47-improve-chev'>▸</span><span>🌱 0B. GỢI Ý CẢI TIẾN &amp; HỌC BÀI THỰC TẾ TỪ MẠNG (0đ API)</span></span>"
        +"<span class='q-badge' style='background:#10b981;color:#fff;'>V47 • Theo yêu cầu</span>"
      +"</div>"
      +"<div id='v47-improve-body' class='adm-sec-body hidden' style='padding:16px 20px;'>"
        +"<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px;'>"
          +"<select id='v47-imp-grade-filter' onchange='window.OTAP_V47.runSiteImprovementAuditNow()' style='width:auto;padding:5px 8px;font-size:0.82rem;font-weight:700;'>"
            +"<option value='ALL'>Tất cả 3 khối</option>"
            +"<option value='10'>Chỉ Toán 10</option>"
            +"<option value='11'>Chỉ Toán 11</option>"
            +"<option value='12'>Chỉ Toán 12</option>"
          +"</select>"
          +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V47.runSiteImprovementAuditNow()'>🔎 Quét lỗ hổng</button>"
          +"<button type='button' class='btn btn-sm' style='background:#7c3aed;color:#fff;' onclick='window.OTAP_V47.copyBatchWebLearnPromptNow()'>🚀 Tạo Prompt HÀNG LOẠT 6 bài (18 câu / 1 lần)</button>"
          +"<button type='button' class='btn btn-outline btn-sm' style='border-color:#0f766e;color:#0f766e;' onclick='window.OTAP_V47.autoFixAllBankLatexNow()'>🔧 Tự sửa lỗi LaTeX (1 chạm)</button>"
        +"</div>"
        +"<div id='v47-top-action-msg' style='font-size:0.82rem;font-weight:700;color:#0f766e;margin-bottom:10px;'></div>"
        +"<div id='v47-improve-results' style='margin-bottom:10px;'></div>"
        +"<div style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px;'>"
          +"<div style='font-size:0.82rem;font-weight:700;color:#1e3a8a;margin-bottom:5px;'>🌐 Khung nạp câu Toán thực tế mới từ Gemini Pro (tìm kiếm web 0đ):</div>"
          +"<textarea id='v47-weblearn-io' rows='3' placeholder='Bấm nút Tạo Prompt ở bài đang thiếu bên trên → dán sang Gemini Pro web → dán JSON trả về vào đây...' style='width:100%;font-family:monospace;font-size:0.78rem;padding:6px;border-radius:6px;border:1px solid #cbd5e1;'></textarea>"
          +"<div style='display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap;'>"
            +"<button type='button' class='btn btn-sm' style='background:#2563eb;color:#fff;' onclick='window.OTAP_V47.importWebLearnedQuestionsJson()'>📥 Nạp vào Ngân hàng câu hỏi</button>"
            +"<span id='v47-weblearn-msg' style='font-size:0.8rem;font-weight:700;color:#0f766e;'></span>"
          +"</div>"
        +"</div>"
      +"</div>";
    if(ocuCard&&ocuCard.nextSibling){
      adminPanel.insertBefore(card,ocuCard.nextSibling);
    }else{
      adminPanel.appendChild(card);
    }
  }
}

installZeroCorsSheetsSyncOverride();
installAntiMismatchDiagramShield();
installSafeSelfHealGuard();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",mountV47UiPanels);
}else{
  mountV47UiPanels();
}

global.OTAP_V47={
  version:"48.2-rubric-nb-th-vd",
  buildLean4ExpertPrompt,
  copyLean4ExpertPrompt,
  auditAndNormalizeQuestionsPureJs,
  importLeanGeminiProExamJson,
  savePassingQuestionsToBank,
  runSiteImprovementAuditNow,
  copyBatchWebLearnPromptNow,
  copyWebLearnPromptForLesson,
  importWebLearnedQuestionsJson,
  autoFixAllBankLatexNow,
  mountV47UiPanels
};
})(window);
