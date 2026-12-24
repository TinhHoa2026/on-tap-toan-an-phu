(function(global){
"use strict";

function escH(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function defaultPts(t){return t==="tf"?1.0:(t==="essay"?1.0:(t==="short"?0.5:0.25));}

/* --- Balanced brace reader: safely handles nested \frac{...}{...} & \mathbb{R}\setminus\{1\} --- */
function readBraceArg(str,startIdx){
  let p=startIdx;
  while(p<str.length&&/\s/.test(str[p]))p++;
  if(p>=str.length||str[p]!=="{")return null;
  let depth=0,j=p;
  while(j<str.length){
    const ch=str[j];
    if(ch==="\\"){j+=2;continue;}
    if(ch==="{")depth++;
    else if(ch==="}"){
      depth--;
      if(depth===0)return{val:str.slice(p+1,j),nextPos:j+1};
    }
    j++;
  }
  return null;
}

function skipOptionalBrackets(str,startIdx){
  let p=startIdx;
  while(p<str.length&&/\s/.test(str[p]))p++;
  if(p<str.length&&str[p]==="["){
    let depth=0,j=p;
    while(j<str.length){
      if(str[j]==="\\"){j+=2;continue;}
      if(str[j]==="[")depth++;
      else if(str[j]==="]"){depth--;if(depth===0)return j+1;}
      j++;
    }
  }
  return startIdx;
}

function stripLatexCommentsKeepMeta(src){
  let gradeHint="",levelHint="";
  const lines=String(src||"").split(/\r?\n/);
  const cleanLines=[];
  for(const ln of lines){
    // Detect Vietnam ex_test ID tags like %[2D1B1-1] or %[NB] / %[TH] / %[VD]
    const mLvl=ln.match(/%[^\n]*\[(NB|TH|VD|VDC|VDT)\]/i);
    if(mLvl&&!levelHint){
      const c=mLvl[1].toUpperCase();
      levelHint=c.startsWith("NB")?"NB":(c.startsWith("TH")?"TH":"VD");
    }
    const mId=ln.match(/%[^\n]*\[([012])([DHCXT])(\d)([NYBHKVGC])(\d)/);
    if(mId){
      if(!gradeHint)gradeHint=mId[1]==="0"?"10":(mId[1]==="1"?"11":"12");
      if(!levelHint){
        const lvC=mId[4].toUpperCase();
        levelHint="NYB".includes(lvC)?"NB":("HK".includes(lvC)?"TH":"VD");
      }
    }
    // Strip unescaped % comments
    let out="",i=0;
    while(i<ln.length){
      if(ln[i]==="\\"&&i+1<ln.length){out+=ln[i]+ln[i+1];i+=2;continue;}
      if(ln[i]==="%")break;
      out+=ln[i++];
    }
    cleanLines.push(out);
  }
  return{text:cleanLines.join("\n"),gradeHint,levelHint};
}

function unwrapImmini(tex){
  let s=String(tex||"");
  for(let guard=0;guard<6;guard++){
    const m=s.match(/\\immini\b/);
    if(!m)break;
    const afterCmd=skipOptionalBrackets(s,m.index+m[0].length);
    const a1=readBraceArg(s,afterCmd);
    if(!a1)break;
    const a2=readBraceArg(s,a1.nextPos);
    const endPos=a2?a2.nextPos:a1.nextPos;
    const figNote=(a2&&a2.val.trim())?"\n[Hình vẽ minh họa từ mã LaTeX/TikZ]":"";
    s=s.slice(0,m.index)+a1.val.trim()+figNote+s.slice(endPos);
  }
  return s;
}

function cleanTexFragment(frag){
  return String(frag||"")
    .replace(/\\True\b\s*/g,"")
    .replace(/\\False\b\s*/g,"")
    .replace(/\\allowdisplaybreaks\b/g,"")
    .replace(/\\noindent\b/g,"")
    .replace(/\\textbf\{([^{}]+)\}/g,"<b>$1</b>")
    .replace(/\\textit\{([^{}]+)\}/g,"<i>$1</i>")
    .replace(/\\underline\{([^{}]+)\}/g,"<u>$1</u>")
    .replace(/\\begin\{center\}([\s\S]*?)\\end\{center\}/g,"$1")
    .replace(/\\begin\{itemize\}([\s\S]*?)\\end\{itemize\}/g,(_,b)=>b.replace(/\\item\b/g,"<br>• "))
    .replace(/\\begin\{enumerate\}([\s\S]*?)\\end\{enumerate\}/g,(_,b)=>b.replace(/\\item\b/g,"<br>- "))
    .replace(/\\\\\s*\n?/g,"<br>")
    .replace(/\n{2,}/g,"<br>")
    .replace(/\s{2,}/g," ")
    .trim();
}

function extractCommandWithBrace(str,cmdName){
  const rx=new RegExp("\\\\"+cmdName+"\\b");
  const m=rx.exec(str);
  if(!m)return null;
  const afterOpt=skipOptionalBrackets(str,m.index+m[0].length);
  const arg=readBraceArg(str,afterOpt);
  if(!arg)return null;
  return{
    val:arg.val,
    before:str.slice(0,m.index),
    after:str.slice(arg.nextPos)
  };
}

function extractChoiceArgs(str,cmdName){
  const rx=new RegExp("\\\\"+cmdName+"\\b");
  const m=rx.exec(str);
  if(!m)return null;
  let cur=skipOptionalBrackets(str,m.index+m[0].length);
  const args=[];
  for(let k=0;k<4;k++){
    const a=readBraceArg(str,cur);
    if(!a)break;
    args.push(a.val);
    cur=a.nextPos;
  }
  if(args.length<2)return null;
  return{
    args,
    before:str.slice(0,m.index),
    after:str.slice(cur)
  };
}

/* --- Main ex_test LaTeX Parser (supports all 4 parts: MCQ, TF, Short, Essay!) --- */
function parseExTestLatexToQuestions(rawTex,gradeFallback){
  const full=String(rawTex||"");
  const blocks=[];
  const envRx=/\\begin\{(?:ex|bt)\}([\s\S]*?)\\end\{(?:ex|bt)\}/gi;
  let m;
  while((m=envRx.exec(full))!==null){blocks.push(m[1]);}
  if(!blocks.length)return[];

  let g=String(gradeFallback||document.getElementById("mb-grade")?.value||"12");
  const firstMeta=stripLatexCommentsKeepMeta(blocks[0]);
  if(firstMeta.gradeHint)g=firstMeta.gradeHint;

  const chs=(global.CURRICULUM_TREE&&global.CURRICULUM_TREE[g]&&global.CURRICULUM_TREE[g].chapters)||[];
  const defCh=chs[0]?.id||`T${g}_C1`;
  const defLs=chs[0]?.lessons?.[0]?.id||`${defCh}_B1`;

  return blocks.map((rawBlock,idx)=>{
    const meta=stripLatexCommentsKeepMeta(rawBlock);
    let body=unwrapImmini(meta.text).trim();

    // Extract explicit [NB]/[TH]/[VD] in stem if present
    let lvl=meta.levelHint||"";
    const mInlineLv=body.match(/^\s*\[(NB|TH|VD|VDC|VDT)\]\s*/i);
    if(mInlineLv){
      const c=mInlineLv[1].toUpperCase();
      lvl=c.startsWith("NB")?"NB":(c.startsWith("TH")?"TH":"VD");
      body=body.slice(mInlineLv[0].length).trim();
    }

    // 1. Extract \loigiai{...}
    let solution="";
    const solHit=extractCommandWithBrace(body,"loigiai");
    if(solHit){
      solution=cleanTexFragment(solHit.val);
      body=(solHit.before+" "+solHit.after).trim();
    }

    // 2. Detect Part I (\choice), Part II (\choiceTF / \choiceTFt), Part III (\shortans), Part IV (Essay)
    let type="essay",options=[],statements=[],answer="",hasExplicitAns=false,rubric=undefined;

    const tfHit=extractChoiceArgs(body,"choiceTFt")||extractChoiceArgs(body,"choiceTF");
    const mcqHit=!tfHit?extractChoiceArgs(body,"choice"):null;
    const shHit=(!tfHit&&!mcqHit)?extractCommandWithBrace(body,"shortans"):null;

    if(tfHit){
      type="tf";
      body=(tfHit.before+" "+tfHit.after).trim();
      statements=tfHit.args.slice(0,4).map(arg=>{
        const isTrue=/\\True\b/.test(arg);
        const mSub=arg.match(/\[(NB|TH|VD|VDC|VDT)\]/i);
        const subLv=mSub?(mSub[1].toUpperCase().startsWith("NB")?"NB":(mSub[1].toUpperCase().startsWith("TH")?"TH":"VD")):"";
        const cleanSt=cleanTexFragment(arg.replace(/\[(NB|TH|VD|VDC|VDT)\]/gi,""));
        return{text:cleanSt,level:subLv,correct:isTrue,explain:""};
      });
      while(statements.length<4)statements.push({text:"",level:"",correct:false,explain:""});
      hasExplicitAns=true;
    }else if(mcqHit){
      type="mcq";
      body=(mcqHit.before+" "+mcqHit.after).trim();
      answer=0;
      options=mcqHit.args.slice(0,4).map((arg,ai)=>{
        if(/\\True\b/.test(arg)){answer=ai;hasExplicitAns=true;}
        return cleanTexFragment(arg);
      });
      while(options.length<4)options.push("");
    }else if(shHit){
      type="short";
      body=(shHit.before+" "+shHit.after).trim();
      answer=String(shHit.val||"").replace(/\$/g,"").replace(/\{\s*,\s*\}/g,",").replace(/\\,/g,"").trim();
      hasExplicitAns=Boolean(answer);
    }else{
      type="essay";
      if(global.OTAP_WORD_EXAM&&typeof global.OTAP_WORD_EXAM.extractEssayRubricFromSolution==="function"){
        rubric=global.OTAP_WORD_EXAM.extractEssayRubricFromSolution(solution,1.0);
      }
      hasExplicitAns=true;
    }

    const stemHtml=cleanTexFragment(body);
    const missingLv=type!=="tf"&&!lvl;
    const qObj={
      id:`TEX_${g}_${Date.now()}_${idx+1}`,
      grade:g,
      chapterId:defCh,
      lessonId:defLs,
      type,
      level:type==="tf"?"":(lvl||"TH"),
      _missingLevelTag:type==="tf"?statements.some(s=>!s.level):missingLv,
      _missingAnswer:!hasExplicitAns,
      points:defaultPts(type),
      q:stemHtml,
      options:type==="mcq"?options:undefined,
      statements:type==="tf"?statements:undefined,
      answer:type==="mcq"?answer:(type==="short"?answer:""),
      rubric:type==="essay"?rubric:undefined,
      solution,
      _hasExplicitAnswer:hasExplicitAns
    };
    if(typeof global.inferLessonAndChapterFromContent==="function"){
      const plainAll=(stemHtml+" "+(options||[]).join(" ")+" "+(statements||[]).map(s=>s.text).join(" ")).replace(/<[^>]+>/g," ");
      const inf=global.inferLessonAndChapterFromContent({q:plainAll,grade:g},g,false);
      if(inf&&inf.chapterId){qObj.chapterId=inf.chapterId;qObj.lessonId=inf.lessonId||qObj.lessonId;}
    }
    qObj._rawSource={q:qObj.q,options:qObj.options?[...qObj.options]:undefined,statements:qObj.statements?qObj.statements.map(s=>({...s})):undefined,answer:qObj.answer,solution:qObj.solution};
    qObj._mtNormalized=false;
    if(typeof global.applyMathTypeConversionToQuestion==="function"){
      global.applyMathTypeConversionToQuestion(qObj,true);
    }
    return qObj;
  });
}

/* --- Export any Exam or Attached Questions to clean ex_test LaTeX (.tex) --- */
function htmlToTexClean(htmlStr){
  return String(htmlStr||"")
    .replace(/<br\s*\/?>/gi,"\n")
    .replace(/<\/?(?:p|div)[^>]*>/gi,"\n")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi,"[Hình vẽ SVG]")
    .replace(/<img\b[^>]*>/gi,"[Hình ảnh]")
    .replace(/<[^>]+>/g,"")
    .replace(/&nbsp;/g," ")
    .replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&")
    .replace(/\n{3,}/g,"\n\n")
    .trim();
}
function buildExTestLatexFromQuestions(title,questions){
  const list=Array.isArray(questions)?questions:[];
  const header=`% === XUẤT TỪ CỔNG ÔN TẬP TOÁN AN PHÚ (V33 ex_test) ===\n% Đề: ${title||"Đề kiểm tra"}\n% Tổng số câu: ${list.length}\n\n`;
  const body=list.map((q,i)=>{
    const raw=(q&&q._rawSource)?{...q,...q._rawSource}:q;
    const lvTag=(q.type!=="tf"&&q.level)?`%[${q.level}]\n`:"";
    const stem=htmlToTexClean(raw.q||"");
    const sol=htmlToTexClean(raw.solution||"");
    let ansBlock="";
    if(q.type==="mcq"){
      const opts=Array.isArray(raw.options)?raw.options:["","","",""];
      ansBlock="\\choice\n"+opts.slice(0,4).map((o,oi)=>`  {${Number(q.answer)===oi?"\\True ":""}${htmlToTexClean(o)}}`).join("\n");
    }else if(q.type==="tf"){
      const sts=Array.isArray(raw.statements)?raw.statements:[];
      ansBlock="\\choiceTF\n"+sts.slice(0,4).map(st=>`  {${st.correct?"\\True ":""}${st.level?`[${st.level}] `:""}${htmlToTexClean(st.text||"")}}`).join("\n");
    }else if(q.type==="short"){
      ansBlock=`\\shortans{${htmlToTexClean(q.answer||"")}}`;
    }
    const solBlock=sol?`\n\\loigiai{\n${sol}\n}`:"";
    return`% Câu ${i+1}\n\\begin{ex}\n${lvTag}${stem}${ansBlock?"\n"+ansBlock:""}${solBlock}\n\\end{ex}\n`;
  }).join("\n");
  return header+body;
}
function exportExamToExTestTex(examIdOpt){
  let title="De_Toan_AnPhu_ex_test";
  let qs=[];
  if(examIdOpt){
    const ex=(typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[]).find(e=>e&&e.id===examIdOpt);
    if(ex){
      title=ex.title||ex.id;
      qs=typeof global.getQuestionsForExamEditor==="function"?global.getQuestionsForExamEditor(ex):[];
    }
  }else if(Array.isArray(global._mbAttachedExamQuestions)&&global._mbAttachedExamQuestions.length>0){
    title=(global._mbAttachedFileName||"De_Toan_AnPhu").replace(/\.[^.]+$/,"");
    qs=global._mbAttachedExamQuestions;
  }
  if(!qs.length){alert("Chưa có câu hỏi để xuất tệp .tex (ex_test).");return;}
  const texStr=buildExTestLatexFromQuestions(title,qs);
  const blob=new Blob([texStr],{type:"application/x-tex;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;
  a.download=title.replace(/[^A-Za-z0-9_-]+/g,"_").slice(0,48)+"_extest.tex";
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(url),1200);
}

/* --- Handle Paste or File Upload of .tex directly into Word/PDF/TeX Studio --- */
async function importExTestStringToStudio(rawTex,sourceLabel){
  const st=document.getElementById("mb-attach-status");
  const badge=document.getElementById("mb-attach-badge");
  const qs=parseExTestLatexToQuestions(rawTex);
  if(!qs.length){
    if(st)st.innerHTML=`<span style="color:#dc2626;">❌ Không tìm thấy khối <code>\\begin{ex}...\\end{ex}</code> trong mã LaTeX.</span>`;
    return 0;
  }
  const detectedG=String(qs[0].grade||"12");
  const gSel=document.getElementById("mb-grade");
  if(gSel&&gSel.value!==detectedG){gSel.value=detectedG;if(typeof global.renderMatrixBuilderTable==="function")global.renderMatrixBuilderTable();}
  global._mbAttachedExamQuestions=qs;
  global._mbAttachedFileName=sourceLabel||"ex_test.tex";
  if(badge)badge.innerText=`${qs.length} câu`;
  const cMcq=qs.filter(q=>q.type==="mcq").length,cTf=qs.filter(q=>q.type==="tf").length,cSh=qs.filter(q=>q.type==="short").length,cEs=qs.filter(q=>q.type==="essay").length;
  if(st)st.innerHTML=`✅ Đã đọc chuẩn <b>LaTeX ex_test</b> (${escH(sourceLabel||"dán trực tiếp")}): <b>${qs.length} câu</b> (TN:${cMcq} · Đ/S:${cTf} · TLN:${cSh} · TL:${cEs} · 0 ảnh WMF lỗi).`;
  if(typeof global.otapEnsureWordExamLoaded==="function"&&await global.otapEnsureWordExamLoaded()){
    global.OTAP_WORD_EXAM.renderList();
  }
  return qs.length;
}
function importPastedExTestFromBox(){
  const ta=document.getElementById("extex-paste-input");
  if(!ta||!ta.value.trim()){alert("Thầy dán mã LaTeX có chứa \\begin{ex}...\\end{ex} vào ô trước nhé.");return;}
  importExTestStringToStudio(ta.value,"Dan_LaTeX_ex_test.tex").then(cnt=>{
    if(cnt>0)document.getElementById("extex-paste-box")?.classList.add("hidden");
  });
}

/* --- ULTRA-FAST 0-API MULTI-CODE EXAM SHUFFLER (101, 102, 103, 104...) --- */
function seededShuffle(arr,seedRef){
  const a=[...arr];
  let s=seedRef>>>0;
  const nextRand=()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296;};
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(nextRand()*(i+1));
    const tmp=a[i];a[i]=a[j];a[j]=tmp;
  }
  return{arr:a,nextSeed:s};
}

function generateShuffledExamCodes(sourceExam,sourceQuestions,opts){
  const cfg={count:4,startCode:101,shuffleQuestions:true,shuffleMcqOpts:true,shuffleTfStmts:false,...(opts||{})};
  const count=Math.max(2,Math.min(24,parseInt(cfg.count,10)||4));
  const startCode=Math.max(100,parseInt(cfg.startCode,10)||101);
  const srcList=(sourceQuestions||[]).filter(Boolean);
  if(!srcList.length)return[];

  const secOrder=["mcq","tf","short","essay"];
  const results=[];
  const baseSeed=Date.now()>>>0;

  for(let ci=0;ci<count;ci++){
    const codeStr=String(startCode+ci);
    let seed=(baseSeed+Math.imul(ci+1,2654435761))>>>0;
    const outQs=[];

    secOrder.forEach(secType=>{
      let group=srcList.filter(q=>q.type===secType).map(q=>typeof global.athCloneQuestion==="function"?global.athCloneQuestion(q):JSON.parse(JSON.stringify(q)));
      if(cfg.shuffleQuestions&&group.length>1){
        const sh=seededShuffle(group,seed);group=sh.arr;seed=sh.nextSeed;
      }
      group.forEach(q=>{
        if(q.type==="mcq"&&cfg.shuffleMcqOpts&&Array.isArray(q.options)&&q.options.length>=2){
          const corrIdx=typeof q.answer==="number"?q.answer:0;
          const tagged=q.options.map((opt,oi)=>({opt,isCorr:oi===corrIdx}));
          const shO=seededShuffle(tagged,seed);seed=shO.nextSeed;
          q.options=shO.arr.map(x=>x.opt);
          q.answer=shO.arr.findIndex(x=>x.isCorr);
        }else if(q.type==="tf"&&cfg.shuffleTfStmts&&Array.isArray(q.statements)&&q.statements.length===4){
          const shT=seededShuffle(q.statements,seed);seed=shT.nextSeed;
          q.statements=shT.arr;
        }
        outQs.push(q);
      });
    });

    const newId=`SHUF_${sourceExam.grade||"12"}_${codeStr}_${Date.now().toString().slice(-4)}_${ci}`;
    const finalQs=outQs.map((q,qi)=>({...q,id:`${newId}_Q${qi+1}`}));
    const cleanBaseTitle=String(sourceExam.title||"Đề kiểm tra").replace(/\s*[–-]\s*Mã đề\s*\d+/gi,"").trim();
    const examObj={
      ...sourceExam,
      id:newId,
      title:`${cleanBaseTitle} – Mã đề ${codeStr}`,
      examCode:codeStr,
      isShuffledVariant:true,
      _updatedTs:Date.now()
    };
    const keyRow=finalQs.map((q,qi)=>{
      if(q.type==="mcq")return`${qi+1}.${"ABCD"[Number(q.answer)||0]||"A"}`;
      if(q.type==="tf")return`${qi+1}.${(q.statements||[]).map(s=>s&&s.correct?"Đ":"S").join("")}`;
      if(q.type==="short")return`${qi+1}.${String(q.answer||"?")}`;
      return`${qi+1}.TL`;
    });
    results.push({code:codeStr,examObj,questions:finalQs,answerKeys:keyRow});
  }
  return results;
}

function buildShuffleAnswerKeyTableHtml(variants){
  if(!variants.length)return"";
  const maxQ=Math.max(...variants.map(v=>v.answerKeys.length));
  const head=`<tr><th>Mã đề</th>${Array.from({length:maxQ},(_,i)=>`<th>C${i+1}</th>`).join("")}</tr>`;
  const rows=variants.map(v=>`<tr><td><b>${escH(v.code)}</b></td>${v.answerKeys.map(k=>`<td>${escH(k.replace(/^\d+\./,""))}</td>`).join("")}</tr>`).join("");
  return`<div style="overflow-x:auto;margin-top:8px;"><table class="data-table" style="font-size:0.76rem;"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
}

function populateShufflerSourceSelect(){
  const sel=document.getElementById("shuf-source-exam");
  if(!sel)return;
  const attached=Array.isArray(global._mbAttachedExamQuestions)?global._mbAttachedExamQuestions:[];
  const exams=typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[];
  const opts=[];
  if(attached.length>0){
    opts.push(`<option value="__ATTACHED__">📎 Đề vừa nạp ở trên (${attached.length} câu — ${escH(global._mbAttachedFileName||"Word/PDF/TeX")})</option>`);
  }
  exams.forEach(ex=>{
    const cnt=typeof global.getQuestionsForExamEditor==="function"?global.getQuestionsForExamEditor(ex).length:0;
    const tag=(typeof global.isExamInGvDraftArchive==="function"&&global.isExamInGvDraftArchive(ex))?"[🗂️ GV soạn] ":"";
    opts.push(`<option value="${escH(ex.id)}">${tag}[Khối ${ex.grade} • ${cnt} câu] ${escH(ex.title)}</option>`);
  });
  sel.innerHTML=opts.join("");
}

function runFastShuffleFromUI(){
  const srcId=document.getElementById("shuf-source-exam")?.value||"";
  const count=parseInt(document.getElementById("shuf-count")?.value,10)||4;
  const startCode=parseInt(document.getElementById("shuf-start-code")?.value,10)||101;
  const shufQ=Boolean(document.getElementById("shuf-opt-q")?.checked);
  const shufO=Boolean(document.getElementById("shuf-opt-o")?.checked);
  const shufTf=Boolean(document.getElementById("shuf-opt-tf")?.checked);
  const saveToDraft=document.getElementById("shuf-save-mode")?.value==="gv_draft";

  let sourceExam=null,sourceQs=[];
  if(srcId==="__ATTACHED__"){
    sourceQs=Array.isArray(global._mbAttachedExamQuestions)?global._mbAttachedExamQuestions:[];
    const g=String(document.getElementById("mb-grade")?.value||sourceQs[0]?.grade||"12");
    sourceExam={
      id:"SHUF_SRC_"+Date.now(),grade:g,
      title:(document.getElementById("mb-title")?.value||"Đề kiểm tra").trim(),
      durationMinutes:parseInt(document.getElementById("mb-duration")?.value,10)||45,
      strictMode:document.getElementById("mb-strict")?.value==="true",
      levelTier:document.getElementById("mb-level-tier")?.value||"co_ban",
      examCategory:"test"
    };
  }else{
    sourceExam=(typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[]).find(e=>e&&e.id===srcId);
    if(sourceExam&&typeof global.getQuestionsForExamEditor==="function"){
      sourceQs=global.getQuestionsForExamEditor(sourceExam,{persistIfBuilt:false});
    }
  }
  if(!sourceExam||!sourceQs.length){alert("Không tìm thấy câu hỏi của đề gốc để trộn.");return;}

  const t0=performance.now();
  const variants=generateShuffledExamCodes(sourceExam,sourceQs,{count,startCode,shuffleQuestions:shufQ,shuffleMcqOpts:shufO,shuffleTfStmts:shufTf});
  const ms=Math.max(1,Math.round(performance.now()-t0));
  if(!variants.length)return;

  // Persist all shuffled codes cleanly
  const localEx=global.otapReadJson("CUSTOM_MATRIX_EXAMS",[]);
  const pools=global.otapReadJson("AI_CLONED_EXAM_POOLS",{});
  const gvSet=typeof global.otapGetGvDraftExamIdsSet==="function"?global.otapGetGvDraftExamIdsSet():new Set();
  variants.forEach(v=>{
    v.examObj.isGvDraft=saveToDraft;
    v.examObj.teacherDraftOnly=saveToDraft;
    localEx.push(v.examObj);
    pools[v.examObj.id]=v.questions;
    if(saveToDraft)gvSet.add(v.examObj.id);
  });
  global.otapWriteJson("CUSTOM_MATRIX_EXAMS",localEx);
  global.otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
  if(saveToDraft)global.otapWriteJson("OTAP_GV_DRAFT_EXAM_IDS_V25",[...gvSet]);
  global._lastShuffledVariants=variants;

  const outEl=document.getElementById("shuf-result-box");
  if(outEl){
    outEl.classList.remove("hidden");
    outEl.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
      <span style="font-size:0.84rem;font-weight:800;color:#065f46;">⚡ Đã trộn siêu tốc ${variants.length} mã đề (${variants[0].code}–${variants[variants.length-1].code}, ${sourceQs.length} câu/đề) trong ${ms}ms (0đ API)!</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm" style="background:#7c3aed;color:#fff;" onclick="window.OTAP_EXTEST_STUDIO.pushLastShuffledToAntiCopyRoom()">🚪 Đẩy cả ${variants.length} mã đề vào 1 Phòng thi chống copy</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="window.OTAP_EXTEST_STUDIO.copyLastAnswerKeyTable()">📋 Chép bảng đáp án</button>
      </div>
    </div>${buildShuffleAnswerKeyTableHtml(variants)}`;
  }
}

function copyLastAnswerKeyTable(){
  const vs=global._lastShuffledVariants||[];
  if(!vs.length)return;
  const txt=vs.map(v=>`Mã đề ${v.code}: `+v.answerKeys.join(" | ")).join("\n");
  try{navigator.clipboard.writeText(txt);alert("✔ Đã sao chép Bảng đáp án tổng hợp của "+vs.length+" mã đề!");}catch(_){alert(txt);}
}

function pushLastShuffledToAntiCopyRoom(){
  const vs=global._lastShuffledVariants||[];
  if(!vs.length){alert("Chưa có bộ mã đề vừa trộn.");return;}
  if(typeof global.openExamRoomModal==="function")global.openExamRoomModal();
  global._ermMultiExamIds=vs.map(v=>v.examObj.id);
  if(typeof global.renderErmMultiExamChips==="function")global.renderErmMultiExamChips();
  const sm=document.getElementById("erm-staff-msg");
  if(sm){sm.style.color="#5b21b6";sm.innerHTML=`🎲 Đã nạp sẵn <b>${vs.length} mã đề trộn (${vs[0].code}–${vs[vs.length-1].code})</b> vào chung 1 phòng thi chống copy! Thầy kiểm tra Mã phòng/Mật khẩu rồi bấm <b>Lưu &amp; Mở phòng thi</b>.`;}
}

global.OTAP_EXTEST_STUDIO={
  version:"1.0-v33-extest-fast-shuffler",
  parseExTestLatexToQuestions,
  buildExTestLatexFromQuestions,
  exportExamToExTestTex,
  importExTestStringToStudio,
  importPastedExTestFromBox,
  generateShuffledExamCodes,
  populateShufflerSourceSelect,
  runFastShuffleFromUI,
  copyLastAnswerKeyTable,
  pushLastShuffledToAntiCopyRoom
};
})(window);
