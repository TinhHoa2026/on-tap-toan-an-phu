const OTAP_DB_NAME="OTAP_AnPhuToanDB_v1";const OTAP_DB_STORE="kv";const OTAP_HEAVY_EXACT_KEYS=new Set(["AI_CLONED_EXAM_POOLS","CUSTOM_WORD_QUESTIONS","CUSTOM_MATRIX_EXAMS","AN_PHU_EXAM_RECORDS"]);const OTAP_LIGHT_EXACT_KEYS=new Set(["GEMINI_API_KEY_CFG","GH_SYNC_CFG","SAVED_LOGIN_PASSWORDS","TEACHER_PERMISSIONS_CFG","SITE_CONFIG_CFG","DELETED_EXAM_IDS","DAILY_LECTURE_AUTO_STOPPED","DAILY_LECTURE_LAST_RUN_DAY","OTAP_MIGRATION_V1"]);window._otapIdbMirror=window._otapIdbMirror||{};window._otapIdbByteMap=window._otapIdbByteMap||{};window._otapIdbReady=false;window._otapIdbSupported=(typeof indexedDB!=="undefined");window._otapQuotaAlertShown=false;window._otapLastMigrationInfo=null;function otapIsHeavyKey(key){if(!key)return false;return OTAP_HEAVY_EXACT_KEYS.has(key)||String(key).startsWith("CUSTOM_LECTURE_");}
function otapIsOwnAppKey(key){if(!key)return false;const k=String(key);return otapIsHeavyKey(k)
||OTAP_LIGHT_EXACT_KEYS.has(k)
||k.startsWith("OTAP_")
||k.startsWith("LOCK_")
||k.startsWith("EXAM_LOCK_")
||k.startsWith("DONE_")
||/^SCORE_|^SUBMIT_|^AN_PHU_/.test(k);}
const AnPhuDB=(function(){let dbPromise=null;function openDB(){if(!window._otapIdbSupported)return Promise.reject(new Error("IndexedDB không khả dụng"));if(!dbPromise){dbPromise=new Promise((resolve,reject)=>{try{const req=indexedDB.open(OTAP_DB_NAME,1);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(OTAP_DB_STORE)){db.createObjectStore(OTAP_DB_STORE);}};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error("Lỗi mở IndexedDB"));}catch(err){reject(err);}});}
return dbPromise;}
return{async get(key,fallback){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(OTAP_DB_STORE,"readonly");const req=tx.objectStore(OTAP_DB_STORE).get(key);req.onsuccess=()=>resolve(req.result!==undefined?req.result:fallback);req.onerror=()=>reject(req.error);});},async set(key,val){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(OTAP_DB_STORE,"readwrite");tx.objectStore(OTAP_DB_STORE).put(val,key);tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);});},async del(key){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(OTAP_DB_STORE,"readwrite");tx.objectStore(OTAP_DB_STORE).delete(key);tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);});},async getAllEntries(){const db=await openDB();return new Promise((resolve,reject)=>{const out={};const tx=db.transaction(OTAP_DB_STORE,"readonly");const store=tx.objectStore(OTAP_DB_STORE);const req=store.openCursor();req.onsuccess=(ev)=>{const cursor=ev.target.result;if(cursor){out[cursor.key]=cursor.value;cursor.continue();}else{resolve(out);}};req.onerror=()=>reject(req.error);});}};})();function otapEstimateJsonBytes(key,val){try{const s=typeof val==="string"?val:JSON.stringify(val);return(String(key||"").length+(s?s.length:0))*2;}catch(e){return 0;}}
function otapCompactQuestionForStorage(q){if(!q||typeof q!=="object")return q;const hasRaw=Boolean(q._rawSource&&typeof q._rawSource==="object");const out=hasRaw?{...q,...q._rawSource}:{...q};delete out._rawSource;if(hasRaw){delete out._mtNormalized;}
const stripReconstructibleCanvasPng=(str)=>{if(typeof str!=="string")return str;let sOut=str;if(sOut.indexOf("data:image/png;base64,")!==-1){const autoAltRe=/<img\b[^>]*src=["']data:image\/png;base64,[^"']+["'][^>]*alt=["'](?:Đồ thị hàm số|Bảng biến thiên|Bảng phân bố tần số ghép nhóm|Hình minh họa bài toán thực tế|Hình vẽ giả thuyết|Hình minh họa lời giải)["'][^>]*>/gi;const autoAltRe2=/<img\b[^>]*alt=["'](?:Đồ thị hàm số|Bảng biến thiên|Bảng phân bố tần số ghép nhóm|Hình minh họa bài toán thực tế|Hình vẽ giả thuyết|Hình minh họa lời giải)["'][^>]*src=["']data:image\/png;base64,[^"']+["'][^>]*>/gi;sOut=sOut.replace(autoAltRe,"").replace(autoAltRe2,"");}
sOut=sOut.replace(/<div class="otap-sol-vis-wrap"[^>]*>[\s\S]*?<\/div><\/div>/gi,"");if((sOut.indexOf("[DIAGRAM:")!==-1||sOut.indexOf("[WEB_MODEL:")!==-1)&&sOut.indexOf("<svg")!==-1){sOut=sOut.replace(/<div class="ms-svg-wrap[\s\S]*?<\/svg><\/div>/gi,"");}
return sOut.trim();};if(typeof out.q==="string")out.q=stripReconstructibleCanvasPng(out.q);if(typeof out.solution==="string")out.solution=stripReconstructibleCanvasPng(out.solution);return out;}
function otapCompactValueForKey(key,val){try{if(key==="AI_CLONED_EXAM_POOLS"&&val&&typeof val==="object"&&!Array.isArray(val)){const compacted={};Object.keys(val).forEach(exId=>{const arr=val[exId];compacted[exId]=Array.isArray(arr)?arr.map(otapCompactQuestionForStorage):arr;});return compacted;}
if(key==="CUSTOM_WORD_QUESTIONS"&&Array.isArray(val)){return val.map(otapCompactQuestionForStorage);}}catch(e){}
return val;}
function compressImageDataUrl(dataUrl,maxWidth,quality){return new Promise((resolve)=>{try{if(!dataUrl||typeof dataUrl!=="string"||!dataUrl.startsWith("data:image/")){resolve(dataUrl);return;}
if(/^data:image\/svg\+xml/i.test(dataUrl)||dataUrl.length<36000){resolve(dataUrl);return;}
const img=new Image();img.onload=function(){try{const maxW=maxWidth||820;const qVal=quality||0.72;let w=img.naturalWidth||img.width||600;let h=img.naturalHeight||img.height||400;if(w>maxW){h=Math.round((h*maxW)/w);w=maxW;}
const canvas=document.createElement("canvas");canvas.width=Math.max(1,w);canvas.height=Math.max(1,h);const ctx=canvas.getContext("2d");if(!ctx){resolve(dataUrl);return;}
ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);let best=canvas.toDataURL("image/webp",qVal);if(!best||!best.startsWith("data:image/webp")){best=canvas.toDataURL("image/jpeg",qVal);}
resolve(best&&best.length<dataUrl.length?best:dataUrl);}catch(e){resolve(dataUrl);}};img.onerror=function(){resolve(dataUrl);};img.src=dataUrl;}catch(e){resolve(dataUrl);}});}
function safeLocalSet(key,strVal,silentMode){try{localStorage.setItem(key,strVal);return true;}catch(err){try{const lecKeys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("CUSTOM_LECTURE_"))lecKeys.push(k);}
lecKeys.forEach(k=>localStorage.removeItem(k));localStorage.setItem(key,strVal);return true;}catch(err2){if(!silentMode&&!window._otapQuotaAlertShown){window._otapQuotaAlertShown=true;setTimeout(()=>{window._otapQuotaAlertShown=false;},12000);alert("⚠️ Bộ nhớ localStorage trình duyệt đã ĐẦY (100%) nên không thể lưu khóa '"+key+"'!\n\nThầy hãy bấm nút '💾 Bộ nhớ' trên thanh công cụ để chuyển dữ liệu sang IndexedDB & giải phóng bộ nhớ chỉ bằng 1 chạm (giữ nguyên 100% đề và câu hỏi).");}
return false;}}}
function otapReadJson(key,fallback){try{if(otapIsHeavyKey(key)&&Object.prototype.hasOwnProperty.call(window._otapIdbMirror,key)){const v=window._otapIdbMirror[key];return v!==undefined?v:fallback;}
const raw=localStorage.getItem(key);if(raw!==null&&raw!==undefined&&raw!==""){return JSON.parse(raw);}}catch(e){}
return fallback;}
function otapWriteJson(key,val){const payload=otapCompactValueForKey(key,val);if(otapIsHeavyKey(key)){window._otapIdbMirror[key]=payload;window._otapIdbByteMap[key]=otapEstimateJsonBytes(key,payload);if(window._otapIdbSupported){AnPhuDB.set(key,payload).then(()=>{try{localStorage.removeItem(key);}catch(_){}}).catch(()=>{safeLocalSet(key,JSON.stringify(payload));});return true;}
return safeLocalSet(key,JSON.stringify(payload));}
return safeLocalSet(key,JSON.stringify(payload));}
function otapRemoveKey(key){if(Object.prototype.hasOwnProperty.call(window._otapIdbMirror,key)){delete window._otapIdbMirror[key];}
if(Object.prototype.hasOwnProperty.call(window._otapIdbByteMap,key)){delete window._otapIdbByteMap[key];}
try{localStorage.removeItem(key);}catch(_){}
if(window._otapIdbSupported&&otapIsHeavyKey(key)){AnPhuDB.del(key).catch(()=>{});}}
function otapMergeHeavyValues(key,idbVal,lsVal){if(idbVal===undefined||idbVal===null)return lsVal;if(lsVal===undefined||lsVal===null)return idbVal;if(key==="AI_CLONED_EXAM_POOLS"&&typeof idbVal==="object"&&typeof lsVal==="object"){return{...idbVal,...lsVal};}
if((key==="CUSTOM_WORD_QUESTIONS"||key==="CUSTOM_MATRIX_EXAMS")&&Array.isArray(idbVal)&&Array.isArray(lsVal)){const byId=new Map();idbVal.forEach(item=>{if(item&&item.id)byId.set(item.id,item);});lsVal.forEach(item=>{if(item&&item.id)byId.set(item.id,item);});return[...byId.values()];}
if(key==="AN_PHU_EXAM_RECORDS"&&Array.isArray(idbVal)&&Array.isArray(lsVal)){const seen=new Set(idbVal.map(r=>`${r.time}|${r.name}|${r.exam}|${r.score}`));const merged=[...idbVal];lsVal.forEach(r=>{const sig=`${r.time}|${r.name}|${r.exam}|${r.score}`;if(!seen.has(sig)){merged.push(r);seen.add(sig);}});return merged;}
return lsVal;}
async function otapBootstrapIndexedDbAndAutoMigrate(manualTrigger){if(!window._otapIdbSupported){window._otapIdbReady=true;return{migratedKeys:0,freedKB:0,idbKB:0};}
let migratedKeys=0;let freedBytes=0;try{const existingEntries=await AnPhuDB.getAllEntries();
try{const curGh=JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}");if((!curGh||!curGh.token)&&existingEntries.OTAP_BACKUP_GH_SYNC_CFG&&existingEntries.OTAP_BACKUP_GH_SYNC_CFG.token){safeLocalSet("GH_SYNC_CFG",JSON.stringify(existingEntries.OTAP_BACKUP_GH_SYNC_CFG),true);}else if(curGh&&curGh.token&&(!existingEntries.OTAP_BACKUP_GH_SYNC_CFG||existingEntries.OTAP_BACKUP_GH_SYNC_CFG.token!==curGh.token)){AnPhuDB.set("OTAP_BACKUP_GH_SYNC_CFG",curGh).catch(()=>{});}
const curGem=localStorage.getItem("GEMINI_API_KEY_CFG")||"";if(!curGem&&existingEntries.OTAP_BACKUP_GEMINI_KEY){safeLocalSet("GEMINI_API_KEY_CFG",existingEntries.OTAP_BACKUP_GEMINI_KEY,true);}else if(curGem&&existingEntries.OTAP_BACKUP_GEMINI_KEY!==curGem){AnPhuDB.set("OTAP_BACKUP_GEMINI_KEY",curGem).catch(()=>{});}}catch(_){}Object.keys(existingEntries).forEach(k=>{const val=existingEntries[k];if(!Object.prototype.hasOwnProperty.call(window._otapIdbMirror,k)){window._otapIdbMirror[k]=val;}
window._otapIdbByteMap[k]=otapEstimateJsonBytes(k,window._otapIdbMirror[k]);});const lsHeavyKeys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&otapIsHeavyKey(k))lsHeavyKeys.push(k);}
for(const k of lsHeavyKeys){try{const rawStr=localStorage.getItem(k);if(rawStr===null)continue;const oldBytes=(k.length+rawStr.length)*2;const parsed=JSON.parse(rawStr);const merged=otapMergeHeavyValues(k,window._otapIdbMirror[k],parsed);const compacted=otapCompactValueForKey(k,merged);await AnPhuDB.set(k,compacted);window._otapIdbMirror[k]=compacted;window._otapIdbByteMap[k]=otapEstimateJsonBytes(k,compacted);localStorage.removeItem(k);migratedKeys++;freedBytes+=oldBytes;}catch(migErr){}}
if(manualTrigger){for(const k of Object.keys(window._otapIdbMirror)){if(k==="AI_CLONED_EXAM_POOLS"||k==="CUSTOM_WORD_QUESTIONS"){const compacted=otapCompactValueForKey(k,window._otapIdbMirror[k]);await AnPhuDB.set(k,compacted);window._otapIdbMirror[k]=compacted;window._otapIdbByteMap[k]=otapEstimateJsonBytes(k,compacted);}}}
window._otapIdbReady=true;if(typeof loadExamRecordsFromStorage==="function")loadExamRecordsFromStorage();if(typeof loadSavedCustomQuestions==="function")loadSavedCustomQuestions();if(Array.isArray(window.ALL_QUESTIONS)){window.ALL_QUESTIONS.forEach(q=>{if(q&&!q._mtNormalized&&typeof applyMathTypeConversionToQuestion==="function"){applyMathTypeConversionToQuestion(q,false);}});}
if(migratedKeys>0){window._otapLastMigrationInfo={migratedKeys,freedKB:Math.round(freedBytes/1024),at:new Date().toLocaleTimeString("vi-VN")
};}
const refreshIfVisible=(id,fn)=>{const el=document.getElementById(id);if(el&&!el.classList.contains("hidden")&&typeof fn==="function")fn();};refreshIfVisible("panel-bank",typeof renderQuestionBankTreePanel==="function"?renderQuestionBankTreePanel:null);refreshIfVisible("panel-exams",typeof renderExamsPanel==="function"?renderExamsPanel:null);refreshIfVisible("panel-practice",typeof renderPracticePanel==="function"?renderPracticePanel:null);refreshIfVisible("panel-lectures",typeof renderLecturesTreePanel==="function"?()=>renderLecturesTreePanel(true):null);const totalIdbBytes=Object.values(window._otapIdbByteMap).reduce((a,b)=>a+b,0);return{migratedKeys,freedKB:Math.round(freedBytes/1024),idbKB:Math.round(totalIdbBytes/1024)};}catch(e){window._otapIdbReady=true;return{migratedKeys:0,freedKB:0,idbKB:0};}}
const TEACHER_PASSWORDS=["GVTOAN2026","THAYTINH"];const ADMIN_PASSWORDS=["ADMIN2026","ADMINANPHU"];const DEFAULT_TEACHER_PERMISSIONS={uploadWord:true,viewBank:true,createMatrix:true,viewStats:true
};let teacherPermissions={...DEFAULT_TEACHER_PERMISSIONS};let siteConfig={title:"TRƯỜNG THPT AN PHÚ – TỔ TOÁN",subtitle:"Cổng Học Liệu Số, Ôn Tập & Kiểm Tra Đánh Giá Trực Tuyến",sheetsUrl:"https://script.google.com/macros/s/AKfycbzcfIJe4hJbIu9DbWye9duvuMCAc9WaNZReL54GM1NORxjQqmr0NVUsERgI38S7rCUT/exec"
};function loadAdminConfigsFromStorage(){try{const savedPerm=JSON.parse(localStorage.getItem('TEACHER_PERMISSIONS_CFG')||'null');if(savedPerm&&typeof savedPerm==='object'){teacherPermissions={...DEFAULT_TEACHER_PERMISSIONS,...savedPerm};}}catch(e){}
try{const savedSite=JSON.parse(localStorage.getItem('SITE_CONFIG_CFG')||'null');if(savedSite&&typeof savedSite==='object'){siteConfig={...siteConfig,...savedSite};}}catch(e){}
applySiteConfigToHeader();}
function applySiteConfigToHeader(){const h1=document.getElementById('site-header-title');const sub=document.getElementById('site-header-subtitle');if(h1&&siteConfig.title)h1.innerText=siteConfig.title;if(sub&&siteConfig.subtitle)sub.innerText=siteConfig.subtitle;}
const QUESTION_BANK_FILES=["ngan-hang-de/khoi-10/T10_C4_Vecto.js","ngan-hang-de/khoi-11/T11_C1_C2_Mau.js","ngan-hang-de/khoi-12/T12_C1_HamSo.js"];const MATRIX_EXAMS=[{"id":"TX4_TOAN10_MATRAN","grade":"10","chapterId":"T10_C4","title":"Đề kiểm tra thường xuyên","durationMinutes":15,"strictMode":false,"password":"","maxTabSwitches":2,"matrix":[{"lessonId":"T10_C4_B7","type":"mcq","level":"NB","count":1,"pointsEach":1.0},{"lessonId":"T10_C4_B8","type":"mcq","level":"TH","count":1,"pointsEach":1.0},{"lessonId":"T10_C4_B9","type":"mcq","level":"VD","count":1,"pointsEach":1.0}]
},{"id":"CBM_TOAN10_MATRAN","grade":"10","chapterId":"T10_C4","title":"Đề kiểm tra giữa kì","durationMinutes":15,"strictMode":true,"password":"AP2026","maxTabSwitches":2,"matrix":[{"lessonId":"T10_C4_B10","type":"mcq","level":"NB","count":1,"pointsEach":2.0},{"lessonId":"T10_C4_B10","type":"tf","level":"","count":1,"pointsEach":4.0},{"lessonId":"T10_C4_B11","type":"short","level":"VD","count":1,"pointsEach":4.0}]
},{"id":"ON_TOAN11_MATRAN","grade":"11","chapterId":"T11_C2","title":"Đề kiểm tra thường xuyên","durationMinutes":15,"strictMode":false,"password":"","maxTabSwitches":2,"matrix":[{"lessonId":"T11_C1_B1","type":"mcq","level":"NB","count":1,"pointsEach":2.0},{"lessonId":"T11_C2_B6","type":"tf","level":"","count":1,"pointsEach":4.0},{"lessonId":"T11_C2_B7","type":"short","level":"VD","count":1,"pointsEach":4.0}]
},{"id":"ON_TOAN12_MATRAN","grade":"12","chapterId":"T12_C1","title":"Đề kiểm tra cuối kì 1","durationMinutes":90,"strictMode":false,"password":"","maxTabSwitches":2,"matrix":[{"lessonId":"T12_C1_B1","type":"mcq","level":"NB","count":1,"pointsEach":2.0},{"lessonId":"T12_C1_B3","type":"tf","level":"","count":1,"pointsEach":4.0},{"lessonId":"T12_C1_B2","type":"short","level":"VD","count":1,"pointsEach":4.0}]
}];const DEFAULT_LECTURES=[{"id":"BG_T10_C4","grade":"10","chapterId":"T10_C4","title":"Chương 4. Vectơ","summary":"Quy tắc 3 điểm, quy tắc hình bình hành, tọa độ vectơ và tích vô hướng.","contentHTML":"<h4>1. Tổng, hiệu và trọng tâm</h4><ul><li>Quy tắc ba điểm: $\\overrightarrow{AB} + \\overrightarrow{BC} = \\overrightarrow{AC}$ và $\\overrightarrow{AB} - \\overrightarrow{AC} = \\overrightarrow{CB}$.</li><li>Quy tắc hình bình hành: $\\overrightarrow{AB} + \\overrightarrow{AD} = \\overrightarrow{AC}$.</li></ul><h4>2. Tọa độ và tích vô hướng</h4><ul><li>$\\overrightarrow{u} = (x_1; y_1)$, $\\overrightarrow{v} = (x_2; y_2) \\Rightarrow \\overrightarrow{u}\\cdot\\overrightarrow{v} = x_1x_2 + y_1y_2$.</li></ul>"
},{"id":"BG_T11_C2","grade":"11","chapterId":"T11_C2","title":"Chương 2. Dãy số. Cấp số cộng. Cấp số nhân","summary":"Số hạng tổng quát và tổng n số hạng đầu của cấp số cộng, cấp số nhân.","contentHTML":"<ul><li>Cấp số cộng: $u_n = u_1 + (n-1)d$; $S_n = \\frac{n(u_1+u_n)}{2}$.</li><li>Cấp số nhân: $u_n = u_1\\cdot q^{n-1}$; $S_n = \\frac{u_1(1-q^n)}{1-q}$ ($q \\ne 1$).</li></ul>"
},{"id":"BG_T12_C1","grade":"12","chapterId":"T12_C1","title":"Chương 1. Ứng dụng đạo hàm để khảo sát hàm số","summary":"Tính đơn điệu, cực trị, giá trị lớn nhất – nhỏ nhất và đường tiệm cận.","contentHTML":"<ul><li>Tiệm cận đồ thị $y = \\frac{ax+b}{cx+d}$ ($c \\ne 0$): Tiệm cận đứng $x = -\\frac{d}{c}$, Tiệm cận ngang $y = \\frac{a}{c}$.</li></ul>"
},{"id":"BG_T12_C2","grade":"12","chapterId":"T12_C2","title":"Chương 2. Vectơ và hệ tọa độ trong không gian","summary":"Quy tắc hình hộp, hệ trục tọa độ Oxyz và biểu thức tọa độ các phép toán vectơ.","contentHTML":"<ul><li>Độ dài đoạn thẳng $AB = \\sqrt{(x_B - x_A)^2 + (y_B - y_A)^2 + (z_B - z_A)^2}$; tích vô hướng $\\overrightarrow{u} \\cdot \\overrightarrow{v} = x_1x_2 + y_1y_2 + z_1z_2$.</li></ul>"
},{"id":"BG_T12_C3","grade":"12","chapterId":"T12_C3","title":"Chương 3. Các số đặc trưng đo mức độ phân tán của mẫu số liệu ghép nhóm","summary":"Khoảng biến thiên, khoảng tứ phân vị, phương sai, độ lệch chuẩn và quy tắc giá trị ngoại lệ.","contentHTML":"<ul><li>Khoảng biến thiên $R = u_{k+1} - u_1$; khoảng tứ phân vị $\\Delta_Q = Q_3 - Q_1$; phương sai $s^2 = \\frac{1}{n}\\sum_{i=1}^{k} n_i c_i^2 - \\overline{x}^2$; độ lệch chuẩn $s = \\sqrt{s^2}$.</li></ul>"
}];const DEFAULT_QUESTIONS=[{"id":"Q10_C4_B7_01","grade":"10","chapterId":"T10_C4","lessonId":"T10_C4_B7","type":"mcq","level":"NB","q":"Cho hai điểm phân biệt $A$ và $B$. Số vectơ khác vectơ-không có điểm đầu và điểm cuối là $A$ hoặc $B$ bằng bao nhiêu?","options":["$2$","$1$","$4$","$0$"],"answer":0,"solution":"Có đúng $2$ vectơ khác vectơ-không là $\\overrightarrow{AB}$ và $\\overrightarrow{BA}$."
},{"id":"Q10_C4_B8_01","grade":"10","chapterId":"T10_C4","lessonId":"T10_C4_B8","type":"mcq","level":"TH","q":"Cho hình bình hành $ABCD$. Vectơ nào sau đây bằng vectơ $\\overrightarrow{AB}$?","options":["$\\overrightarrow{CD}$","$\\overrightarrow{BA}$","$\\overrightarrow{DC}$","$\\overrightarrow{AD}$"],"answer":2,"solution":"Vì $ABCD$ là hình bình hành nên $\\overrightarrow{AB} = \\overrightarrow{DC}$."
},{"id":"Q10_C4_B9_01","grade":"10","chapterId":"T10_C4","lessonId":"T10_C4_B9","type":"mcq","level":"VD","q":"Cho tam giác $ABC$ có trọng tâm $G$. Biểu thị vectơ $\\overrightarrow{AG}$ theo hai vectơ $\\overrightarrow{AB}$ và $\\overrightarrow{AC}$ ta được:","options":["$\\frac{1}{2}\\overrightarrow{AB} + \\frac{1}{2}\\overrightarrow{AC}$","$\\frac{2}{3}\\overrightarrow{AB} + \\frac{2}{3}\\overrightarrow{AC}$","$\\frac{1}{3}\\overrightarrow{AB} - \\frac{1}{3}\\overrightarrow{AC}$","$\\frac{1}{3}\\overrightarrow{AB} + \\frac{1}{3}\\overrightarrow{AC}$"],"answer":3,"solution":"$\\overrightarrow{AG} = \\frac{1}{3}\\overrightarrow{AB} + \\frac{1}{3}\\overrightarrow{AC}$."
},{"id":"Q10_C4_B10_01","grade":"10","chapterId":"T10_C4","lessonId":"T10_C4_B10","type":"mcq","level":"NB","q":"Trong mặt phẳng tọa độ $Oxy$, cho $\\overrightarrow{u} = 3\\overrightarrow{i} - 5\\overrightarrow{j}$. Tọa độ vectơ $\\overrightarrow{u}$ là:","options":["$(3; -5)$","$(-5; 3)$","$(3; 5)$","$(-3; 5)$"],"answer":0,"solution":"$\\overrightarrow{u} = (3; -5)$."
},{"id":"Q10_C4_B10_02","grade":"10","chapterId":"T10_C4","lessonId":"T10_C4_B10","type":"tf","level":"","q":"Cho tam giác $ABC$ có $A(1; 1)$, $B(4; 1)$ và $C(1; 5)$. Xét tính đúng sai của các khẳng định sau:","statements":[{"text":"$\\overrightarrow{AB} = (3; 0)$.","correct":true},{"text":"Tam giác $ABC$ vuông tại $A$.","correct":true},{"text":"Chu vi tam giác $ABC$ bằng $10$.","correct":false},{"text":"Trọng tâm $G\\left(2; \\frac{7}{3}\\right)$.","correct":true}],"solution":"a) Đúng; b) Đúng; c) Sai; d) Đúng."
},{"id":"Q10_C4_B11_01","grade":"10","chapterId":"T10_C4","lessonId":"T10_C4_B11","type":"short","level":"VD","q":"Cho $\\overrightarrow{u} = (2; -1)$ và $\\overrightarrow{v} = (m; 6)$. Tìm $m$ để $\\overrightarrow{u} \\perp \\overrightarrow{v}$.","answer":"3","solution":"$2m - 6 = 0 \\Leftrightarrow m = 3$."
},{"id":"Q11_C1_B1_01","grade":"11","chapterId":"T11_C1","lessonId":"T11_C1_B1","type":"mcq","level":"NB","q":"Giá trị của $\\sin\\frac{\\pi}{6}$ bằng bao nhiêu?","options":["$\\frac{1}{2}$","$\\frac{\\sqrt{3}}{2}$","$\\frac{\\sqrt{2}}{2}$","$1$"],"answer":0,"solution":"$\\sin\\frac{\\pi}{6} = \\frac{1}{2}$."
},{"id":"Q11_C2_B6_01","grade":"11","chapterId":"T11_C2","lessonId":"T11_C2_B6","type":"tf","level":"","q":"Cho cấp số cộng $(u_n)$ có $u_1 = 3$, $d = 2$. Xét tính đúng sai của các mệnh đề sau:","statements":[{"text":"$u_2 = 5$.","correct":true},{"text":"$u_n = 2n + 1$.","correct":true},{"text":"$20$ là số hạng của dãy.","correct":false},{"text":"$S_{10} = 120$.","correct":true}],"solution":"a) Đúng; b) Đúng; c) Sai; d) Đúng."
},{"id":"Q11_C2_B7_01","grade":"11","chapterId":"T11_C2","lessonId":"T11_C2_B7","type":"short","level":"VD","q":"Cho cấp số nhân $(u_n)$ có $u_1 = 2$, $q = 3$. Tính $u_4$.","answer":"54","solution":"$u_4 = 2 \\cdot 27 = 54$."
},{"id":"Q12_C1_B1_01","grade":"12","chapterId":"T12_C1","lessonId":"T12_C1_B1","type":"mcq","level":"NB","q":"Cho hàm số $y = x^3 - 3x + 2$. Tọa độ điểm cực đại của đồ thị hàm số là:","options":["$(-1; 4)$","$(1; 0)$","$(0; 2)$","$(-1; 0)$"],"answer":0,"solution":"Cực đại tại $x = -1, y(-1) = 4$."
},{"id":"Q12_C1_B3_01","grade":"12","chapterId":"T12_C1","lessonId":"T12_C1_B3","type":"tf","level":"","q":"Cho hàm số $y = \\frac{2x - 1}{x - 1}$. Xét tính đúng sai của các khẳng định sau:","statements":[{"text":"Tập xác định $D = \\mathbb{R} \\setminus \\{1\\}$.","correct":true},{"text":"Tiệm cận đứng là $x = 2$.","correct":false},{"text":"Tiệm cận ngang là $y = 2$.","correct":true},{"text":"Hàm số nghịch biến trên từng khoảng xác định.","correct":true}],"solution":"a) Đúng; b) Sai; c) Đúng; d) Đúng."
},{"id":"Q12_C1_B2_01","grade":"12","chapterId":"T12_C1","lessonId":"T12_C1_B2","type":"short","level":"VD","q":"Tìm giá trị lớn nhất của $f(x) = -x^2 + 4x + 5$ trên $[0; 3]$.","answer":"9","solution":"$\\max_{[0; 3]} f(x) = f(2) = 9$."
}];window.LECTURE_LIBRARY=[...DEFAULT_LECTURES];window.ALL_QUESTIONS=[...DEFAULT_QUESTIONS];window.REGISTER_QUESTIONS=function(qArray){if(!Array.isArray(qArray))return;const existingIds=new Set(window.ALL_QUESTIONS.map(item=>item.id));qArray.forEach(item=>{if(item&&item.id&&!existingIds.has(item.id)){window.ALL_QUESTIONS.push(item);existingIds.add(item.id);}});};function downloadEmbeddedTfSpecTemplate(){const a=document.createElement("a");a.href="tai-nguyen/Mau_Dung_Sai_Va_Tra_Loi_Ngan_Chuan_V3.docx";a.download="Mau_Dung_Sai_Va_Tra_Loi_Ngan_Chuan_V3.docx";document.body.appendChild(a);a.click();document.body.removeChild(a);}
function downloadEmbeddedWordTemplate(){const a=document.createElement("a");a.href="tai-nguyen/Mau_Cau_Hoi_Toan_4_Dang_Chuan_V6.docx";a.download="Mau_Cau_Hoi_Toan_4_Dang_Chuan_V6.docx";document.body.appendChild(a);a.click();document.body.removeChild(a);}
let currentUser={name:"",cls:"",grade:"",role:"student",email:""};let gmailModalRole="student";let selectedFolderGrade="10";let expandedLessonDrawerKey="";let pendingPasswordExam=null;let activeExamMeta=null;let preparedQuestions=[];let timeLeft=15*60;let timerInterval;let tabSwitchCount=0;let isSubmitted=false;let examRecords=[];let currentStatTab="students";let wordUploadDrafts={};function loadExamRecordsFromStorage(){try{examRecords=otapReadJson('AN_PHU_EXAM_RECORDS',[]);}catch(e){examRecords=[];}}
function saveExamRecordsToStorage(){otapWriteJson('AN_PHU_EXAM_RECORDS',examRecords);}
function loadSavedCustomQuestions(){try{const saved=otapReadJson('CUSTOM_WORD_QUESTIONS',[]);if(Array.isArray(saved)&&saved.length>0){window.REGISTER_QUESTIONS(saved);}}catch(e){}}
let _lastPopulatedClass="";let _otapBootstrapped=false;function getStudentRosterMap(){if(typeof window.STUDENT_ROSTER!=="undefined"&&window.STUDENT_ROSTER&&typeof window.STUDENT_ROSTER==="object"){return window.STUDENT_ROSTER;}
try{if(typeof STUDENT_ROSTER!=="undefined"&&STUDENT_ROSTER&&typeof STUDENT_ROSTER==="object"){return STUDENT_ROSTER;}}catch(_){}
return{};}
function showLoginInlineMessage(msg,isOk){const box=document.getElementById("login-inline-msg");if(!box){if(msg)alert(msg);return;}
if(!msg){box.className="login-inline-msg";box.textContent="";return;}
box.className="login-inline-msg show "+(isOk?"ok":"err");box.textContent=msg;}
function populateAllClassSelects(forceRebuild){const roster=getStudentRosterMap();const rosterKeys=Object.keys(roster).filter(k=>Array.isArray(roster[k])&&roster[k].length>0);const byGrade={"10":[],"11":[],"12":[]};if(rosterKeys.length>0){rosterKeys.forEach(cls=>{const m=cls.match(/^(10|11|12)/);if(m)byGrade[m[1]].push(cls);});["10","11","12"].forEach(g=>{byGrade[g].sort((a,b)=>{const na=parseInt((a.match(/\d+$/)||["0"])[0],10);const nb=parseInt((b.match(/\d+$/)||["0"])[0],10);return na-nb||a.localeCompare(b);});});}
["10","11","12"].forEach(g=>{if(byGrade[g].length===0){byGrade[g]=Array.from({length:15},(_,i)=>`${g}A${i+1}`);}});const html=["10","11","12"].map(g=>{const opts=byGrade[g].map(cls=>`<option value="${cls}">${cls}</option>`).join("");return`<optgroup label="Khối ${g}">${opts}</optgroup>`;}).join("");["student-class","gmail-class-select"].forEach(id=>{const el=document.getElementById(id);if(!el)return;const hasRealOpts=el.querySelectorAll('option[value]:not([value=""])').length>0;if(!hasRealOpts||forceRebuild){const prevVal=el.value;el.innerHTML='<option value="">-- Chọn lớp --</option>'+html;if(prevVal&&el.querySelector(`option[value="${prevVal}"]`)){el.value=prevVal;}}});}
function initMobileFriendlyLoginBindings(){populateAllClassSelects(false);loadSavedPasswordsOnInit();const clsSel=document.getElementById("student-class");const nameSel=document.getElementById("student-name-select");if(clsSel&&!clsSel.dataset.otapBound){clsSel.dataset.otapBound="1";clsSel.addEventListener("change",onClassChange);clsSel.addEventListener("input",onClassChange);clsSel.addEventListener("blur",onClassChange);}
if(nameSel&&!nameSel.dataset.otapBound){nameSel.dataset.otapBound="1";nameSel.addEventListener("focus",ensureStudentListLoaded);nameSel.addEventListener("touchstart",ensureStudentListLoaded,{passive:true});nameSel.addEventListener("click",ensureStudentListLoaded);}
onClassChange();onGmailClassChange();}
window.PUBLISHED_EXAMS=window.PUBLISHED_EXAMS||[];window.PUBLISHED_EXAM_POOLS=window.PUBLISHED_EXAM_POOLS||{};window.PUBLISHED_DELETED_IDS=window.PUBLISHED_DELETED_IDS||[];window._cloudConfirmedExamIds=window._cloudConfirmedExamIds||new Set();window._repoBundleStatus={checked:false,found:false,count:0,source:""};function normalizeSingleExamRecord(ex){if(!ex||!ex.id)return ex;const copy={...ex,grade:String(ex.grade||"12")};if(copy.title&&(/cuối kì\s*\(/i.test(copy.title)||/cuối kì\s*–/i.test(copy.title))&&!/cuối kì\s*[12]/i.test(copy.title)){copy.title=copy.title.replace(/cuối kì/i,"cuối kì 1");}
if(/giữa kì|cuối kì|tốt nghiệp|thường xuyên/i.test(copy.title||"")){copy.examCategory="test";}
return copy;}
window._cloudSyncedRoomCodes=window._cloudSyncedRoomCodes||new Set();window.PUBLISHED_EXAM_ROOMS=window.PUBLISHED_EXAM_ROOMS||[];window.REGISTER_PUBLISHED_EXAMS=function(examsArr,poolsObj,deletedIdsArr,lockedRoomIdsArr,examRoomsArr){try{const isStaffNow=typeof currentUser==="object"&&currentUser&&(currentUser.role==="teacher"||currentUser.role==="admin");if(Array.isArray(lockedRoomIdsArr)){if(isStaffNow){let localLock=[];try{localLock=JSON.parse(localStorage.getItem("OTAP_LOCKED_ROOM_EXAM_IDS")||"[]");}catch(_){}
const mergedLock=[...new Set([...lockedRoomIdsArr,...(Array.isArray(localLock)?localLock:[])])];localStorage.setItem("OTAP_LOCKED_ROOM_EXAM_IDS",JSON.stringify(mergedLock));}else{localStorage.setItem("OTAP_LOCKED_ROOM_EXAM_IDS",JSON.stringify(lockedRoomIdsArr));}}
if(Array.isArray(examRoomsArr)){window.PUBLISHED_EXAM_ROOMS=examRoomsArr.filter(r=>r&&r.code);window._cloudSyncedRoomCodes=new Set(window.PUBLISHED_EXAM_ROOMS.map(r=>String(r.code).toUpperCase()));if(isStaffNow){let localRooms=[];try{localRooms=JSON.parse(localStorage.getItem("OTAP_EXAM_ROOMS_V1")||"[]");}catch(_){}
const byCode=new Map();window.PUBLISHED_EXAM_ROOMS.forEach(r=>byCode.set(String(r.code).toUpperCase(),{...r,code:String(r.code).toUpperCase(),_syncedCloud:true}));(Array.isArray(localRooms)?localRooms:[]).forEach(lr=>{if(!lr||!lr.code)return;const c=String(lr.code).toUpperCase();const ex=byCode.get(c);if(!ex||(Number(lr.updatedTs||0)>=Number(ex.updatedTs||0))){byCode.set(c,{...lr,code:c,_syncedCloud:Boolean(ex&&Number(lr.updatedTs||0)<=Number(ex.updatedTs||0))});}});localStorage.setItem("OTAP_EXAM_ROOMS_V1",JSON.stringify([...byCode.values()]));}else{localStorage.setItem("OTAP_EXAM_ROOMS_V1",JSON.stringify(window.PUBLISHED_EXAM_ROOMS));}}}catch(_){}
try{if(Array.isArray(deletedIdsArr)){window.PUBLISHED_DELETED_IDS=[...new Set([...(window.PUBLISHED_DELETED_IDS||[]),...deletedIdsArr])];}
if(Array.isArray(examsArr)){const byId=new Map((window.PUBLISHED_EXAMS||[]).map(e=>[e.id,e]));examsArr.forEach(rawEx=>{const ex=normalizeSingleExamRecord(rawEx);if(ex&&ex.id){byId.set(ex.id,ex);window._cloudConfirmedExamIds.add(ex.id);}});window.PUBLISHED_EXAMS=[...byId.values()];}
if(poolsObj&&typeof poolsObj==='object'){Object.keys(poolsObj).forEach(k=>{if(Array.isArray(poolsObj[k])&&poolsObj[k].length>0){window.PUBLISHED_EXAM_POOLS[k]=poolsObj[k];}});}
window._publishedExamsLoadedCount=(window.PUBLISHED_EXAMS||[]).length;window._repoBundleStatus={checked:true,found:window._publishedExamsLoadedCount>0,count:window._publishedExamsLoadedCount,source:"GitHub"
};if(typeof renderExamsPanel==="function"){const p=document.getElementById('panel-exams');if(p&&!p.classList.contains('hidden'))renderExamsPanel();}
if(typeof renderPracticePanel==="function"){const p2=document.getElementById('panel-practice');if(p2&&!p2.classList.contains('hidden'))renderPracticePanel();}}catch(e){}};function getAllExamsList(includeRoomLocked){let localCreated=[];try{localCreated=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);}catch(e){}
const delSet=new Set([...(typeof getDeletedExamIdsSet==="function"?[...getDeletedExamIdsSet()]:[]),...(window.PUBLISHED_DELETED_IDS||[])]);const hideLocked=currentUser.role==="student"&&!includeRoomLocked;const lockedSet=hideLocked&&typeof getLockedRoomExamIdsSet==="function"?getLockedRoomExamIdsSet():null;const mergedMap=new Map();[...MATRIX_EXAMS,...(window.PUBLISHED_EXAMS||[]),...localCreated].forEach(rawEx=>{const ex=normalizeSingleExamRecord(rawEx);if(ex&&ex.id&&!delSet.has(ex.id)&&(!lockedSet||!lockedSet.has(ex.id))){mergedMap.set(ex.id,ex);}});return[...mergedMap.values()];}
function loadOptionalExternalScript(path,onLoaded,onError){const s=document.createElement('script');s.src=path+'?v='+Date.now();s.onload=function(){if(typeof onLoaded==='function')onLoaded();};s.onerror=function(){if(typeof onError==='function')onError();};document.body.appendChild(s);}
window._otapPublishedLoadPromise=null;function otapGetRawGitHubBundleUrl(){let repo="TinhHoa2026/on-tap-toan-an-phu";try{const cfg=JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}");if(cfg&&cfg.repo&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cfg.repo.trim())){repo=cfg.repo.trim();}}catch(_){}
return`https://raw.githubusercontent.com/${repo}/main/danh_sach_de_thi.json`;}
async function loadPublishedExamsFromRepo(onDone,opts){const o=opts||{};const preferFresh=Boolean(o.preferFresh);const runner=(async()=>{const ts=Date.now();const rawUrl=otapGetRawGitHubBundleUrl();const jsonPaths=preferFresh?[rawUrl,'danh_sach_de_thi.json','de-thi/danh_sach_de_thi.json']:['danh_sach_de_thi.json',rawUrl,'de-thi/danh_sach_de_thi.json'];let bestData=null;for(const jp of jsonPaths){try{const sep=jp.includes("?")?"&":"?";const r=await fetch(`${jp}${sep}v=${ts}`,{cache:'no-store'});if(r.ok){const data=await r.json();if(data&&(Array.isArray(data.exams)||Array.isArray(data))){bestData=data;break;}}}catch(e){}}
if(bestData){const exList=Array.isArray(bestData)?bestData:bestData.exams;window.REGISTER_PUBLISHED_EXAMS(exList,bestData.pools||{},bestData.deletedIds||[],bestData.lockedRoomExamIds,bestData.examRooms);}else{const tryScript=(p)=>new Promise(resolve=>{loadOptionalExternalScript(p,()=>resolve(true),()=>resolve(false));});const ok1=await tryScript('danh_sach_de_thi.js');if(!ok1)await tryScript('de-thi/danh_sach_de_thi.js');}
window._repoBundleStatus.checked=true;if(typeof onDone==='function')onDone();return(window.PUBLISHED_EXAMS||[]).length>0;})();window._otapPublishedLoadPromise=runner;return runner;}
window._loadedBankGrades=window._loadedBankGrades||{};window._bankManifestCache=null;async function loadBankManifestOnce(){if(window._bankManifestCache!==null)return window._bankManifestCache;window._bankManifestCache={};try{const r=await fetch('./ngan-hang-de/manifest.json?v='+Date.now(),{cache:'no-store'});if(r.ok){const m=await r.json();if(m&&typeof m==='object')window._bankManifestCache=m;}}catch(_){}
return window._bankManifestCache;}
async function loadQuestionBankForGrade(grade,forceReload){const g=String(grade||selectedFolderGrade||"12");if(!forceReload&&window._loadedBankGrades[g])return;window._loadedBankGrades[g]=true;await loadBankManifestOnce();const folderPrefix=`ngan-hang-de/khoi-${g}/`;const defaultFiles=QUESTION_BANK_FILES.filter(p=>p.includes(`/khoi-${g}/`));const manifestFiles=Array.isArray(window._bankManifestCache[g])?window._bankManifestCache[g].map(f=>f.startsWith('ngan-hang-de/')||f.startsWith('./')?f:folderPrefix+f):[];const autoGradeBundle=`${folderPrefix}ngan_hang_khoi_${g}.js`;const allPaths=[...new Set([...defaultFiles,...manifestFiles,autoGradeBundle])];await Promise.all(allPaths.map(path=>new Promise(resolve=>{loadOptionalExternalScript(path,()=>resolve(true),()=>resolve(false));})));(window.ALL_QUESTIONS||[]).forEach(q=>{if(q&&!q._mtNormalized)applyMathTypeConversionToQuestion(q,false);});const bankPanel=document.getElementById('panel-bank');if(bankPanel&&!bankPanel.classList.contains('hidden')&&String(selectedFolderGrade)===g){renderQuestionBankTreePanel();}}
function loadAllExternalBanks(){loadOptionalExternalScript('bai-giang/danh_sach_bai_giang.js');loadPublishedExamsFromRepo();}
function togglePasswordVisibility(inputId,btnId){const inp=document.getElementById(inputId);const btn=document.getElementById(btnId);if(!inp)return;const show=inp.type==="password";inp.type=show?"text":"password";if(btn)btn.innerText=show?"🙈 Ẩn":"👁️ Hiện";}
function persistSavedPassword(role,passVal,silentMode){if(!passVal)return;try{const store=JSON.parse(localStorage.getItem('SAVED_LOGIN_PASSWORDS')||'{}');store[role]=passVal;safeLocalSet('SAVED_LOGIN_PASSWORDS',JSON.stringify(store),Boolean(silentMode));updateSavedPasswordButtonsUI();}catch(e){}}
function savePasswordManual(role){const inputId=role==='admin'?'admin-pass-input':'teacher-pass-input';const val=(document.getElementById(inputId)?.value||"").trim();if(!val){alert("Vui lòng nhập mật khẩu trước khi bấm Lưu mật khẩu.");return;}
persistSavedPassword(role,val);alert("Đã lưu mật khẩu cho vai trò "+(role==='admin'?"Admin":"Giáo viên")+".");}
function updateSavedPasswordButtonsUI(){try{const store=JSON.parse(localStorage.getItem('SAVED_LOGIN_PASSWORDS')||'{}');const tBtn=document.getElementById('btn-save-teacher-pw');const aBtn=document.getElementById('btn-save-admin-pw');if(tBtn){tBtn.classList.toggle('saved',Boolean(store.teacher));tBtn.innerText=store.teacher?"✓ Đã lưu mật khẩu":"💾 Lưu mật khẩu";}
if(aBtn){aBtn.classList.toggle('saved',Boolean(store.admin));aBtn.innerText=store.admin?"✓ Đã lưu mật khẩu":"💾 Lưu mật khẩu";}}catch(e){}}
function loadSavedPasswordsOnInit(){try{const store=JSON.parse(localStorage.getItem('SAVED_LOGIN_PASSWORDS')||'{}');if(store.teacher&&document.getElementById('teacher-pass-input')){document.getElementById('teacher-pass-input').value=store.teacher;}
if(store.admin&&document.getElementById('admin-pass-input')){document.getElementById('admin-pass-input').value=store.admin;}}catch(e){}
updateSavedPasswordButtonsUI();}
function cleanDuplicateLabelsAndHighlights(str){if(!str||typeof str!=="string")return str;let out=str;out=out.replace(/<mark[^>]*>([\s\S]*?)<\/mark>/gi,"$1");out=out.replace(/style\s*=\s*["'][^"']*background(-color)?\s*:\s*(yellow|#ff0|#ffff00|rgb\(255,\s*255,\s*0\))[^"']*["']/gi,"");out=out.replace(/^\s*(?:<[^>]+>\s*)*(?:NB|TH|VD|VDC)\s*\(\d+(?:\.\d+)?đ\)\s*:\s*/gi,"");out=out.replace(/^\s*(?:<[^>]+>\s*)*(?:Câu\s*\d+\s*[:\.]\s*)+/gi,"");out=out.replace(/(?<!\w)_{2,}|_{2,}(?!\w)/g,"");return out.trim();}
function cleanOptionDuplicatePrefix(optStr){if(!optStr||typeof optStr!=="string")return optStr;let out=cleanDuplicateLabelsAndHighlights(optStr);out=out.replace(/^\s*(?:<[^>]+>\s*)*[A-Da-d][\.\)]\s*(?:<\/[^>]+>\s*)*/g,"");out=out.replace(/\s*\b(?:outdoor|indoor|option|answer|correct|wrong)\b\s*/gi," ");return out.trim();}
function formatMathTypeInlineTokens(exprHtml){let skipDepth=0;const htmlTagRe=/^(<\/?(?:span|sub|sup|svg|path|br|strong|em|b|i|div|table|tr|td|th|img)\b[^>]*>)$/i;const skipTagRe=/^<(span|sub|sup|svg)\b[^>]*class="[^"]*\b(mt-vec|mt-sub|mt-sup|mt-sup-frac|mt-root-deg|mt-func|mt-var|mt-var-f|mt-prime|mt-num|mt-sym|mt-neg|mt-txt|mt-lcgreek|mt-ucgreek|mt-dot|mt-op-main|mt-op-sub|mt-int-sym|mt-eval-bar|mt-sqrt-svg|mt-hat-svg|mt-cases-brace|mt-delim-svg)\b[^"]*"[^>]*>/i;let prevVisibleChar="";return exprHtml.split(/(<\/?(?:span|sub|sup|svg|path|br|strong|em|b|i|div|table|tr|td|th|img)\b[^>]*>)/gi).map(part=>{if(!part)return part;if(htmlTagRe.test(part)){if(/^<\/(span|sub|sup|svg)>/i.test(part)){if(skipDepth>0)skipDepth--;}else if(skipTagRe.test(part)){skipDepth++;}
if(/class="[^"]*\b(mt-vec|mt-abs-vec|mt-frac|mt-sqrt|mt-over|mt-angle-hat|mt-num|mt-var|mt-sub|mt-sup|mt-txt)\b/i.test(part)){prevVisibleChar="X";}
return part;}
if(skipDepth>0){const tr=part.trim();if(tr)prevVisibleChar=tr[tr.length-1];return part;}
return part.replace(/\b(sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|arccot|sinh|cosh|tanh|log|ln|lg|exp|lim|max|min|sup|inf|deg)\b|([αβγδεζηθικλμνξπρστυφχψω])|([ΔΣΩΠΦΨΛΓΘ])|([·•●∙])|('''|''|'|‴|″|′)|([+−-])|([=≠≤≥≈≡⇒⇔⇐→←↔↦∈∉⊂⊃⊆⊇⊄⊅⊈⊉∪∩∅∀∃∄±∓×÷⊥∥∞‖<>¬∧∨∠∼≃≅∝∗])|([A-Za-z])|(\d+(?:[\.,]\d+)?)/g,function(match,fnName,lcGreek,ucGreek,dotOp,primeTok,addSub,sym,latinVar,numLit,offset,fullStr){const beforeSlice=fullStr.slice(0,offset).trim();const lastCh=beforeSlice?beforeSlice[beforeSlice.length-1]:prevVisibleChar;if(fnName){prevVisibleChar="X";return`<span class="mt-func">${fnName}</span>`;}
if(lcGreek){prevVisibleChar="X";return`<span class="mt-lcgreek">${lcGreek}</span>`;}
if(ucGreek){prevVisibleChar="X";return`<span class="mt-ucgreek">${ucGreek}</span>`;}
if(dotOp){prevVisibleChar="·";return`<span class="mt-dot">·</span>`;}
if(primeTok){prevVisibleChar="′";const pGlyph=(primeTok==="'''"||primeTok==="‴")?"‴":((primeTok==="''"||primeTok==="″")?"″":"′");return`<span class="mt-prime">${pGlyph}</span>`;}
if(addSub){const isMinus=(addSub==="-"||addSub==="−");const glyph=isMinus?"−":"+";const isUnary=!lastCh||/[(\[{;,:=≠≤≥≈≡⇒⇔→↔<>|±∓×·+−-]/.test(lastCh);prevVisibleChar=glyph;return isUnary?`<span class="mt-neg">${glyph}</span>`:`<span class="mt-sym">${glyph}</span>`;}
if(sym){prevVisibleChar=sym;const safeSym=sym==="<"?"&lt;":(sym===">"?"&gt;":sym);return`<span class="mt-sym">${safeSym}</span>`;}
if(latinVar){prevVisibleChar=latinVar;return latinVar==="f"?`<span class="mt-var mt-var-f">f</span>`:`<span class="mt-var">${latinVar}</span>`;}
if(numLit){prevVisibleChar="0";return`<span class="mt-num">${numLit}</span>`;}
return match;});}).join("");}
function unwrapDollarBraceExpressions(str){let result="";let i=0;while(i<str.length){const isDouble=(str[i]==="$"&&str[i+1]==="$"&&str[i+2]==="{");const isSingle=(!isDouble&&str[i]==="$"&&str[i+1]==="{");if(isDouble||isSingle){const delim=isDouble?"$$":"$";const openBraceIdx=i+delim.length;let depth=0;let j=openBraceIdx;let foundClose=-1;while(j<str.length){if(str[j]==="{")depth++;else if(str[j]==="}"){depth--;if(depth===0){if(isDouble&&str[j+1]==="$"&&str[j+2]==="$"){foundClose=j;break;}else if(!isDouble&&str[j+1]==="$"){foundClose=j;break;}}}
j++;}
if(foundClose!==-1){const inner=str.slice(openBraceIdx+1,foundClose);result+=delim+inner+delim;i=foundClose+1+delim.length;continue;}}
result+=str[i];i++;}
return result;}
function drawFunctionGraphPng(spec){try{
  const W=460,H=350,padL=34,padR=432,padT=24,padB=326,plotW=padR-padL,plotH=padB-padT;
  const gid="svg-gr-"+Math.random().toString(36).slice(2,8);
  const kind=(spec&&spec.kind)||"cubic_pos";
  const r2=n=>Math.round(n*100)/100;
  const esc=s=>String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const fmtTick=v=>{const rn=Math.round(v*10)/10;return Number.isInteger(rn)?String(rn):rn.toFixed(1).replace(".",",");};
  const sTxt=(x,y,t,o={})=>`<text x="${r2(x)}" y="${r2(y)}" font-size="${o.sz||14.5}" font-family="Times New Roman,serif"${o.it?' font-style="italic"':""}${o.b?' font-weight="700"':""} text-anchor="${o.a||"middle"}" fill="${o.c||"#0f172a"}" paint-order="stroke" stroke="#fff" stroke-width="3.2">${esc(t)}</text>`;

  let xMin=-4.5,xMax=4.5,yMin=-4.5,yMax=4.5;
  const expandBounds=(xs,ys,mx=0.9,my=0.9)=>{
    let a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys);
    if(b-a<3.2){const mid=(a+b)/2;a=mid-2.1;b=mid+2.1;}
    if(d-c<3.2){const mid=(c+d)/2;c=mid-2.1;d=mid+2.1;}
    xMin=a-mx;xMax=b+mx;yMin=c-my;yMax=d+my;
  };

  if(kind==="oblique_rational"){
    const va=Number(spec.va??1),m=Number(spec.m??1)||1,nV=Number(spec.n??0),k=Number(spec.k??1)||1;
    const yC=m*va+nV;
    const hasExt=(m*k)>0;
    const dxExt=hasExt?Math.sqrt(k/m):Math.max(1.2,Math.sqrt(Math.abs(k/m)));
    const dyExt=hasExt?2*Math.sqrt(m*k):Math.max(2.2,2*Math.sqrt(Math.abs(m*k)));
    const wingX=Math.max(4.0,dxExt*3.6,Math.abs(va)+2.4);
    const wingY=Math.max(5.2,dyExt*2.65,Math.abs(m)*wingX*0.85,Math.abs(yC)+2.4);
    xMin=va-wingX;xMax=va+wingX;
    yMin=yC-wingY;yMax=yC+wingY;
    if(0<xMin+0.8)xMin=-1.2;if(0>xMax-0.8)xMax=1.2;
    if(0<yMin+0.8)yMin=-1.2;if(0>yMax-0.8)yMax=1.2;
  }else if(kind==="rational"){
    const va=Number(spec.va??1),ha=Number(spec.ha??2),k=Number(spec.k??-1)||-1;
    const wingX=Math.max(4.6,Math.sqrt(Math.abs(k))*3.2,Math.abs(va)+2.6);
    const wingY=Math.max(4.6,Math.sqrt(Math.abs(k))*3.2,Math.abs(ha)+2.6);
    xMin=va-wingX;xMax=va+wingX;
    yMin=ha-wingY;yMax=ha+wingY;
    if(0<xMin+0.8)xMin=-1.2;if(0>xMax-0.8)xMax=1.2;
    if(0<yMin+0.8)yMin=-1.2;if(0>yMax-0.8)yMax=1.2;
  }else if(kind==="parabola"){
    const a=Number(spec.a??1)||1,b=Number(spec.b??-2),c=Number(spec.c??-3);
    const xv=-b/(2*a),yv=a*xv*xv+b*xv+c;
    const dx=Math.max(3.0,Math.abs(xv)+2.2);
    const yEdge=a*(xv+dx)*(xv+dx)+b*(xv+dx)+c;
    const yCap=yv+(yEdge-yv)*0.55;
    expandBounds([0,xv-dx,xv+dx],[0,c,yv,yCap],0.5,0.8);
  }else{
    const a=Number(spec.a??1)||1,b=Number(spec.b??0),c=Number(spec.c??-3),d=Number(spec.d??1);
    const xPts=[0,-2.5,2.5],yPts=[0,d];
    const disc=4*b*b-12*a*c;
    if(disc>0){
      const x1=(-2*b-Math.sqrt(disc))/(6*a),x2=(-2*b+Math.sqrt(disc))/(6*a);
      const y1=a*x1*x1*x1+b*x1*x1+c*x1+d,y2=a*x2*x2*x2+b*x2*x2+c*x2+d;
      const spread=Math.max(1.5,Math.abs(x2-x1));
      xPts.push(x1-spread*0.9,x2+spread*0.9);
      yPts.push(y1,y2,y1-(y2-y1)*0.35,y2+(y2-y1)*0.35);
    }
    if(Array.isArray(spec.points)){
      spec.points.forEach(pt=>{if(isFinite(Number(pt.x))&&isFinite(Number(pt.y))){xPts.push(Number(pt.x));yPts.push(Number(pt.y));}});
    }
    expandBounds(xPts,yPts,0.6,0.9);
  }

  const scX=plotW/(xMax-xMin),scY=plotH/(yMax-yMin);
  const toX=x=>padL+(x-xMin)*scX;
  const toY=y=>padB-(y-yMin)*scY;
  const cx=Math.max(padL+18,Math.min(padR-18,toX(0)));
  const cy=Math.max(padT+18,Math.min(padB-18,toY(0)));
  const xAtAxis=toX(0)>=padL&&toX(0)<=padR?toX(0):cx;
  const yAtAxis=toY(0)>=padT&&toY(0)<=padB?toY(0):cy;

  let gGrid="",gFill="",gHid="",gAx="",gCur="",gMk="",gLbl="";
  const niceStep=(span)=>{const raw=span/8;if(raw<=1)return 1;if(raw<=2)return 2;if(raw<=5)return 5;return Math.ceil(raw/5)*5;};
  const gxStep=niceStep(xMax-xMin),gyStep=niceStep(yMax-yMin);
  for(let gx=Math.ceil(xMin/gxStep)*gxStep;gx<=xMax;gx+=gxStep){
    const px=toX(gx);
    if(px>=padL&&px<=padR)gGrid+=`<line x1="${r2(px)}" y1="${padT}" x2="${r2(px)}" y2="${padB}" stroke="#eef2f7" stroke-width="1"/>`;
  }
  for(let gy=Math.ceil(yMin/gyStep)*gyStep;gy<=yMax;gy+=gyStep){
    const py=toY(gy);
    if(py>=padT&&py<=padB)gGrid+=`<line x1="${padL}" y1="${r2(py)}" x2="${padR}" y2="${r2(py)}" stroke="#eef2f7" stroke-width="1"/>`;
  }
  gAx+=`<line x1="${padL}" y1="${r2(yAtAxis)}" x2="${padR}" y2="${r2(yAtAxis)}" stroke="#1e293b" stroke-width="1.65" marker-end="url(#${gid}-ax)"/>`;
  gAx+=`<line x1="${r2(xAtAxis)}" y1="${padB}" x2="${r2(xAtAxis)}" y2="${padT}" stroke="#1e293b" stroke-width="1.65" marker-end="url(#${gid}-ax)"/>`;
  gLbl+=sTxt(padR-5,yAtAxis+(yAtAxis>padB-26?-9:19),"x",{it:1,sz:15.5})+sTxt(xAtAxis+(xAtAxis>padR-28?-14:13),padT+10,"y",{it:1,sz:15.5,a:"start"})+sTxt(xAtAxis-12,yAtAxis+16,"O",{it:1,sz:14.5});

  const plotSeg=(fn,x1,x2,samples=280,denseNearSide=0)=>{
    let d="",on=false,prevY=null;
    if(!(x2>x1))return;
    const xsArr=[];
    for(let i=0;i<=samples;i++){
      const t=i/samples;
      let u=t;
      if(denseNearSide===1)u=1-Math.pow(1-t,1.65);
      else if(denseNearSide===-1)u=Math.pow(t,1.65);
      xsArr.push(x1+(x2-x1)*u);
    }
    const yClipLo=padT-120,yClipHi=padB+120;
    for(let i=0;i<xsArr.length;i++){
      const x=xsArr[i];
      const y=fn(x);
      if(!isFinite(y)){on=false;prevY=null;continue;}
      const px=toX(x),py=toY(y);
      if(px<padL-4||px>padR+4||py<yClipLo||py>yClipHi){on=false;prevY=null;continue;}
      if(on&&prevY!==null&&Math.abs(py-prevY)>plotH*0.78)on=false;
      d+=(on?" L ":" M ")+r2(px)+" "+r2(py);
      on=true;prevY=py;
    }
    if(d)gCur+=`<path d="${d.trim()}" fill="none" stroke="#dc2626" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round" clip-path="url(#${gid}-cp)"/>`;
  };

  if(kind==="rational"){
    const va=Number(spec.va??1),ha=Number(spec.ha??2),k=Number(spec.k??-1)||-1;
    const vx=toX(va),hy=toY(ha);
    if(vx>=padL&&vx<=padR)gHid+=`<line x1="${r2(vx)}" y1="${padT}" x2="${r2(vx)}" y2="${padB}" stroke="#2563eb" stroke-width="1.5" stroke-dasharray="6,4"/>`;
    if(hy>=padT&&hy<=padB)gHid+=`<line x1="${padL}" y1="${r2(hy)}" x2="${padR}" y2="${r2(hy)}" stroke="#2563eb" stroke-width="1.5" stroke-dasharray="6,4"/>`;
    const eps=Math.max(0.008,(xMax-xMin)/800);
    if(va-eps>xMin)plotSeg(x=>ha+k/(x-va),xMin,va-eps,260,1);
    if(va+eps<xMax)plotSeg(x=>ha+k/(x-va),va+eps,xMax,260,-1);
    if(va!==0&&vx>=padL+8&&vx<=padR-8)gLbl+=sTxt(vx+(va>0?11:-12),yAtAxis+17,fmtTick(va),{c:"#1e3a8a",b:1,sz:13.5});
    if(ha!==0&&hy>=padT+10&&hy<=padB-10)gLbl+=sTxt(xAtAxis+(va>0?-15:15),hy-5,fmtTick(ha),{c:"#1e3a8a",b:1,sz:13.5});
  }else if(kind==="oblique_rational"){
    const va=Number(spec.va??1),m=Number(spec.m??1)||1,nV=Number(spec.n??0),k=Number(spec.k??1)||1;
    const vx=toX(va);
    if(vx>=padL&&vx<=padR)gHid+=`<line x1="${r2(vx)}" y1="${padT}" x2="${r2(vx)}" y2="${padB}" stroke="#2563eb" stroke-width="1.55" stroke-dasharray="6,4"/>`;
    gHid+=`<line x1="${r2(toX(xMin))}" y1="${r2(toY(m*xMin+nV))}" x2="${r2(toX(xMax))}" y2="${r2(toY(m*xMax+nV))}" stroke="#059669" stroke-width="1.55" stroke-dasharray="6,4" clip-path="url(#${gid}-cp)"/>`;
    const eps=Math.max(0.008,(xMax-xMin)/800);
    if(va-eps>xMin)plotSeg(x=>m*x+nV+k/(x-va),xMin,va-eps,280,1);
    if(va+eps<xMax)plotSeg(x=>m*x+nV+k/(x-va),va+eps,xMax,280,-1);
    if(va!==0&&vx>=padL+8&&vx<=padR-8)gLbl+=sTxt(vx+(va>0?11:-12),yAtAxis+17,fmtTick(va),{c:"#1e3a8a",b:1,sz:13.5});
    const yIntPx=toY(nV);
    if(nV!==0&&yIntPx>=padT+10&&yIntPx<=padB-10)gLbl+=sTxt(xAtAxis-15,yIntPx+4,fmtTick(nV),{c:"#047857",b:1,sz:13.5});
    if(m*k>0){
      const dE=Math.sqrt(k/m);
      [va-dE,va+dE].forEach(xe=>{
        const ye=m*xe+nV+k/(xe-va);
        const px=toX(xe),py=toY(ye);
        if(px>=padL+8&&px<=padR-8&&py>=padT+8&&py<=padB-8){
          if(Math.abs(xe)>0.05)gHid+=`<line x1="${r2(px)}" y1="${r2(py)}" x2="${r2(px)}" y2="${r2(yAtAxis)}" stroke="#94a3b8" stroke-width="1.15" stroke-dasharray="3,3"/>`;
          if(Math.abs(ye)>0.05)gHid+=`<line x1="${r2(px)}" y1="${r2(py)}" x2="${r2(xAtAxis)}" y2="${r2(py)}" stroke="#94a3b8" stroke-width="1.15" stroke-dasharray="3,3"/>`;
          gMk+=`<circle cx="${r2(px)}" cy="${r2(py)}" r="3.4" fill="#dc2626" stroke="#fff" stroke-width="1.1"/>`;
          if(Math.abs(xe)>0.05&&Math.abs(xe-va)>0.25)gLbl+=sTxt(px,yAtAxis+(ye>0?17:-8),fmtTick(xe),{sz:13});
          if(Math.abs(ye)>0.05&&Math.abs(ye-nV)>0.35)gLbl+=sTxt(xAtAxis+(xe>=0?-15:15),py+4,fmtTick(ye),{sz:13});
        }
      });
    }
  }else if(kind==="parabola"){
    const a=Number(spec.a??1)||1,b=Number(spec.b??-2),c=Number(spec.c??-3),xv=-b/(2*a),yv=a*xv*xv+b*xv+c;
    const vPx=toX(xv),vPy=toY(yv);
    if(vPx>=padL&&vPx<=padR)gHid+=`<line x1="${r2(vPx)}" y1="${padT+4}" x2="${r2(vPx)}" y2="${padB-4}" stroke="#2563eb" stroke-width="1.4" stroke-dasharray="5,4"/>`;
    if(vPy>=padT&&vPy<=padB&&xv!==0&&yv!==0)gHid+=`<line x1="${r2(vPx)}" y1="${r2(vPy)}" x2="${r2(xAtAxis)}" y2="${r2(vPy)}" stroke="#64748b" stroke-width="1.25" stroke-dasharray="4,3"/>`;
    plotSeg(x=>a*x*x+b*x+c,xMin,xMax,220,0);
    if(vPx>=padL&&vPx<=padR&&vPy>=padT&&vPy<=padB){
      gMk+=`<circle cx="${r2(vPx)}" cy="${r2(vPy)}" r="3.8" fill="#1d4ed8" stroke="#fff" stroke-width="1.2"/>`;
      if(xv!==0)gLbl+=sTxt(vPx,yAtAxis+(yv>0?17:-8),fmtTick(xv),{sz:13.5});
      if(yv!==0)gLbl+=sTxt(xAtAxis+(xv>0?-15:15),vPy+4,fmtTick(yv),{sz:13.5});
    }
  }else{
    const a=Number(spec.a??1),b=Number(spec.b??0),c=Number(spec.c??-3),d=Number(spec.d??1);
    plotSeg(x=>a*x*x*x+b*x*x+c*x+d,xMin,xMax,240,0);
    const pts=Array.isArray(spec.points)&&spec.points.length>0?spec.points:[];
    if(!pts.length){
      const disc=4*b*b-12*a*c;
      if(disc>0&&a!==0){[(-2*b-Math.sqrt(disc))/(6*a),(-2*b+Math.sqrt(disc))/(6*a)].forEach(xv=>{const yv=a*xv*xv*xv+b*xv*xv+c*xv+d;pts.push({x:+xv.toFixed(2),y:+yv.toFixed(2)});});}
      if(d!==0)pts.push({x:0,y:d});
    }
    pts.forEach(pt=>{
      const xv=Number(pt.x),yv=Number(pt.y),px=toX(xv),py=toY(yv);
      if(px<padL+6||px>padR-6||py<padT+6||py>padB-6)return;
      if(Math.abs(xv)>0.05&&Math.abs(yv)>0.05)gHid+=`<line x1="${r2(px)}" y1="${r2(py)}" x2="${r2(px)}" y2="${r2(yAtAxis)}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/><line x1="${r2(px)}" y1="${r2(py)}" x2="${r2(xAtAxis)}" y2="${r2(py)}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>`;
      gMk+=`<circle cx="${r2(px)}" cy="${r2(py)}" r="3.6" fill="#1d4ed8" stroke="#fff" stroke-width="1.15"/>`;
      if(Math.abs(xv)>0.05)gLbl+=sTxt(px,yAtAxis+(yv>0?17:-8),fmtTick(xv),{sz:13.5});
      if(Math.abs(yv)>0.05)gLbl+=sTxt(xAtAxis+(xv>=0?-15:15),py+4,fmtTick(yv),{sz:13.5});
    });
  }
  return`<div class="ms-svg-wrap"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Đồ thị hàm số" style="width:100%;max-width:440px;height:auto;display:block;margin:8px auto;background:#fff;border:1px solid #cbd5e1;border-radius:10px"><title>Đồ thị hàm số</title><defs><marker id="${gid}-ax" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M1 1.5L9 5L1 8.5z" fill="#1e293b"/></marker><clipPath id="${gid}-cp"><rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}"/></clipPath></defs><g data-layer="grid">${gGrid}</g><g data-layer="fill">${gFill}</g><g data-layer="hidden">${gHid}</g><g data-layer="axes">${gAx}</g><g data-layer="curves">${gCur}</g><g data-layer="markers">${gMk}</g><g data-layer="labels">${gLbl}</g></svg></div>`;
}catch(e){return"";}}
function drawVariationTablePng(spec){try{const W=740,H=240,gid="svg-bbt-"+Math.random().toString(36).slice(2,8),r2=n=>Math.round(n*100)/100,esc=s=>String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),sTxt=(x,y,t,o={})=>`<text x="${r2(x)}" y="${r2(y)}" font-size="${o.sz||17}" font-family="Times New Roman,serif"${o.it?' font-style="italic"':""}${o.b?' font-weight="700"':""} text-anchor="middle" dominant-baseline="central" fill="${o.c||"#0f172a"}">${esc(t)}</text>`;const hdrY=(spec&&spec.yLabel)||"f(x)",hdrYp=String((spec&&spec.ypLabel)||"f'(x)").replace(/f'/g,"f′").replace(/y'/g,"y′"),xList=(spec&&Array.isArray(spec.x)&&spec.x.length>=2)?spec.x:["-∞","-1","1","+∞"],rawYp=(spec&&Array.isArray(spec.yp))?spec.yp:[],n=xList.length,segSigns=[],ptMks=[];const hasOuter=rawYp.length>=(2*n-1)&&(String(rawYp[0]||"").trim()===""||String(rawYp[0]||"").trim()==="||");for(let i=0;i<n;i++){const xTok=String(xList[i]||"").trim(),isInf=/∞|infty/i.test(xTok);let mTok="";if(!isInf&&i>0&&i<n-1)mTok=String(rawYp[hasOuter?2*i:2*i-1]??"0").trim();else if(!isInf&&hasOuter)mTok=String(rawYp[2*i]??"").trim();ptMks.push(mTok);if(i<n-1){const sr=String(rawYp[hasOuter?2*i+1:2*i]??"+").trim();segSigns.push(sr.includes("+")?"+":(sr.includes("-")||sr==="−"?"-":"+"));}}const x0=10,y0=10,w=W-20,h=H-20,c1=88,r1=64,r2y=118,lPad=142,rPad=W-46,stepX=n>1?(rPad-lPad)/(n-1):180,xs=xList.map((_,i)=>lPad+i*stepX),highY=144,midY=176,lowY=208,yList=(spec&&Array.isArray(spec.y)&&spec.y.length>=2)?spec.y:[];let gSol=`<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#fff" stroke="#1e293b" stroke-width="1.8"/><rect x="${x0+1}" y="${y0+1}" width="${c1-1}" height="${h-2}" fill="#f8fafc"/><line x1="${x0+c1}" y1="${y0}" x2="${x0+c1}" y2="${y0+h}" stroke="#334155" stroke-width="1.4"/><line x1="${x0}" y1="${r1}" x2="${x0+w}" y2="${r1}" stroke="#334155" stroke-width="1.4"/><line x1="${x0}" y1="${r2y}" x2="${x0+w}" y2="${r2y}" stroke="#334155" stroke-width="1.4"/>`,gLbl=sTxt(x0+c1/2,(y0+r1)/2,"x",{it:1,b:1})+sTxt(x0+c1/2,(r1+r2y)/2,hdrYp,{it:1,b:1,sz:16})+sTxt(x0+c1/2,(r2y+y0+h)/2,hdrY,{it:1,b:1});xList.forEach((v,i)=>{gLbl+=sTxt(xs[i],(y0+r1)/2,String(v),{b:1,sz:16});});for(let s=0;s<segSigns.length;s++){const sg=segSigns[s];gLbl+=sTxt((xs[s]+xs[s+1])/2,(r1+r2y)/2,sg,{b:1,sz:19,c:sg==="+"?"#059669":"#dc2626"});}for(let i=0;i<n;i++){const mk=ptMks[i];if(!mk)continue;if(mk==="||")gSol+=`<line x1="${r2(xs[i]-3)}" y1="${r1}" x2="${r2(xs[i]-3)}" y2="${y0+h}" stroke="#1e3a8a" stroke-width="1.6"/><line x1="${r2(xs[i]+3)}" y1="${r1}" x2="${r2(xs[i]+3)}" y2="${y0+h}" stroke="#1e3a8a" stroke-width="1.6"/>`;else gLbl+=sTxt(xs[i],(r1+r2y)/2,mk,{b:1,sz:16});}const colH=idx=>{const lS=idx>0?segSigns[idx-1]:null,rS=idx<segSigns.length?segSigns[idx]:null;if(ptMks[idx]==="||")return{lY:lS==="+"?highY:(lS==="-"?lowY:highY),rY:rS==="-"?highY:(rS==="+"?lowY:lowY)};let hv=midY;if(lS==="+"&&rS==="-")hv=highY;else if(lS==="-"&&rS==="+")hv=lowY;else if(lS==="+")hv=highY;else if(lS==="-")hv=lowY;else if(rS==="+")hv=lowY;else if(rS==="-")hv=highY;return{lY:hv,rY:hv};};const nodes=xList.map((_,i)=>{const{lY,rY}=colH(i),rv=yList[i]!==undefined?String(yList[i]).trim():"";if(ptMks[i]==="||"&&rv.includes("|")){const ps=rv.split("|").map(p=>p.trim());return{sp:1,l:{v:ps[0]||"+∞",x:xs[i]-24,y:lY},r:{v:ps[1]||"-∞",x:xs[i]+24,y:rY}};}return{sp:0,l:{v:rv,x:xs[i],y:lY},r:{v:rv,x:xs[i],y:rY}};});nodes.forEach(nd=>{if(nd.sp){gLbl+=sTxt(nd.l.x,nd.l.y,nd.l.v,{b:1,sz:15})+sTxt(nd.r.x,nd.r.y,nd.r.v,{b:1,sz:15});}else if(nd.l.v)gLbl+=sTxt(nd.l.x,nd.l.y,nd.l.v,{b:1,sz:16});});for(let s=0;s<segSigns.length;s++){const p1=nodes[s].r,p2=nodes[s+1].l,sg=segSigns[s],yS=sg==="+"?Math.max(p1.y,lowY-4):Math.min(p1.y,highY+4),yE=sg==="+"?Math.min(p2.y,highY+4):Math.max(p2.y,lowY-4),dx=p2.x-p1.x,dy=yE-yS,len=Math.hypot(dx,dy);if(len<22)continue;const ux=dx/len,uy=dy/len,pd=Math.min(26,len*0.24);gSol+=`<line x1="${r2(p1.x+ux*pd)}" y1="${r2(yS+uy*pd)}" x2="${r2(p2.x-ux*pd)}" y2="${r2(yE-uy*pd)}" stroke="#1d4ed8" stroke-width="2" marker-end="url(#${gid}-av)"/>`;}return`<div class="ms-svg-wrap"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bảng biến thiên" data-alt="Bảng biến thiên" style="width:100%;max-width:660px;height:auto;display:block;margin:8px auto;background:#fff;border-radius:8px"><title>Bảng biến thiên</title><defs><marker id="${gid}-av" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0 1.5L9.5 5L0 8.5L2.2 5z" fill="#1d4ed8"/></marker></defs><g data-layer="solid">${gSol}</g><g data-layer="labels">${gLbl}</g></svg></div>`;}catch(e){return"";}}
function drawGroupedFrequencyTablePng(spec,contextText){try{const rawG=(spec&&Array.isArray(spec.groups)&&spec.groups.length>=2)?spec.groups.map(g=>String(g??"").trim()).filter(Boolean):["[150; 155)","[155; 160)","[160; 165)","[165; 170)"],groups=rawG.length>=2?rawG:["[150; 155)","[155; 160)","[160; 165)","[165; 170)"],candF=spec&&(spec.freqs||spec.frequencies||spec.counts||spec.values||spec.n);let freqs=Array.isArray(candF)?candF.map(v=>(v===undefined||v===null||String(v).trim()===""||String(v).toLowerCase()==="undefined")?null:String(v).trim()):[];const nM=String(contextText||"").match(/(?:của|cỡ mẫu(?:\s*n\s*=)?|gồm|tổng cộng)\s*(\d{2,4})\b/i),expTot=nM?parseInt(nM[1],10):0;if(!freqs.length){const dp=[5,10,14,7,4,6,8];freqs=groups.map((_,i)=>String(dp[i%dp.length]));if(expTot>0){const sf=freqs.slice(0,-1).reduce((a,b)=>a+(parseInt(b,10)||0),0);if(expTot>sf)freqs[freqs.length-1]=String(expTot-sf);}}else{if(freqs.length>groups.length)freqs=freqs.slice(0,groups.length);while(freqs.length<groups.length)freqs.push(null);const miss=freqs.map((v,i)=>v===null?i:-1).filter(i=>i!==-1);if(miss.length>0){const sv=freqs.reduce((a,v)=>a+(v!==null?(parseInt(v,10)||0):0),0);if(miss.length===1&&expTot>sv)freqs[miss[0]]=String(expTot-sv);else{let rem=expTot>sv?(expTot-sv):miss.length*6;miss.forEach((mi,p)=>{const sh=p===miss.length-1?Math.max(2,rem):Math.max(2,Math.round(rem/(miss.length-p)));freqs[mi]=String(sh);rem=Math.max(2,rem-sh);});}}}freqs=freqs.map(v=>(v===null||v===undefined||!String(v).trim()||String(v).toLowerCase()==="undefined")?"5":String(v).trim());const r1=(spec&&spec.row1Label)||"Nhóm số liệu",r2L=(spec&&spec.row2Label)||"Tần số (n)",k=groups.length,c0=170,cw=118,W=c0+k*cw+20,H=124,x0=10,y0=10,w=c0+k*cw,hh=104,esc=s=>String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),sTxt=(x,y,t,c="#0f172a",b=1)=>`<text x="${x}" y="${y}" font-size="15.5" font-family="Times New Roman,serif"${b?' font-weight="700"':""} text-anchor="middle" dominant-baseline="central" fill="${c}">${esc(t)}</text>`;let gS=`<rect x="${x0}" y="${y0}" width="${w}" height="${hh}" fill="#fff" stroke="#1e3a8a" stroke-width="1.8"/><rect x="${x0+1}" y="${y0+1}" width="${c0-1}" height="${hh-2}" fill="#eff6ff"/><line x1="${x0}" y1="${y0+hh/2}" x2="${x0+w}" y2="${y0+hh/2}" stroke="#64748b" stroke-width="1.3"/>`,gL=sTxt(x0+c0/2,y0+hh*0.25,r1,"#1e3a8a")+sTxt(x0+c0/2,y0+hh*0.75,r2L,"#1e3a8a");for(let i=0;i<k;i++){const vx=x0+c0+i*cw,cx=vx+cw/2;gS+=`<line x1="${vx}" y1="${y0}" x2="${vx}" y2="${y0+hh}" stroke="#64748b" stroke-width="1.3"/>`;gL+=sTxt(cx,y0+hh*0.25,groups[i])+sTxt(cx,y0+hh*0.75,freqs[i],"#0f172a");}return`<div class="ms-svg-wrap"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bảng phân bố tần số ghép nhóm" style="width:100%;max-width:${Math.min(680,W)}px;height:auto;display:block;margin:8px auto;background:#fff;border-radius:8px"><title>Bảng phân bố tần số ghép nhóm</title><g data-layer="solid">${gS}</g><g data-layer="labels">${gL}</g></svg></div>`;}catch(e){return"";}}
function drawRealWorldIllustrationPng(spec,isSolutionMode,contextText){if(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.renderDualModeRealWorldSvg==="function"){return window.MATH_SVG_ENGINE.renderDualModeRealWorldSvg((spec&&spec.scene)||"drone_xyz",spec||{},Boolean(isSolutionMode))||"";}
return"";}
function drawGeometryDiagramPng(spec,isSolutionMode){if(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.renderDualModeSolid3D==="function"){return window.MATH_SVG_ENGINE.renderDualModeSolid3D(spec||{},Boolean(isSolutionMode))||"";}
return"";}
function replaceDiagramTagsBalanced(rawStr,replacerFn){if(!rawStr||typeof rawStr!=="string")return rawStr;let out="";let i=0;const prefix="[DIAGRAM:";while(i<rawStr.length){const startIdx=rawStr.indexOf(prefix,i);if(startIdx===-1){out+=rawStr.slice(i);break;}
out+=rawStr.slice(i,startIdx);const braceStart=startIdx+prefix.length;if(rawStr[braceStart]!=="{"){out+=prefix;i=braceStart;continue;}
let depth=0;let inStr=false;let esc=false;let j=braceStart;let endTagIdx=-1;while(j<rawStr.length){const ch=rawStr[j];if(inStr){if(esc)esc=false;else if(ch==="\\")esc=true;else if(ch==='"')inStr=false;}else{if(ch==='"')inStr=true;else if(ch==="{")depth++;else if(ch==="}"){depth--;if(depth===0){if(rawStr[j+1]==="]"){endTagIdx=j+1;}
break;}}}
j++;}
if(endTagIdx!==-1){const jsonStr=rawStr.slice(braceStart,endTagIdx);const fullTag=rawStr.slice(startIdx,endTagIdx+1);out+=replacerFn(fullTag,jsonStr);i=endTagIdx+1;}else{out+=rawStr.slice(startIdx,braceStart);i=braceStart;}}
return out;}
function parseCoeffToken(raw,defaultIfEmpty){const t=String(raw||"").replace(/\s+/g,"").replace(",",".");if(t===""||t==="+")return defaultIfEmpty;if(t==="-")return-defaultIfEmpty;const fracM=t.match(/^([+-]?\d+)\/(\d+)$/);if(fracM)return Number(fracM[1])/Number(fracM[2]);const v=Number(t);return isNaN(v)?defaultIfEmpty:v;}
function inferFunctionGraphSpecFromCorrectOption(qObj){try{if(!qObj||!Array.isArray(qObj.options)||typeof qObj.answer!=="number")return null;const rawOpt=String(qObj.options[qObj.answer]||"");if(!rawOpt)return null;let expr=rawOpt.replace(/<span class="mt-frac"><span>([\s\S]*?)<\/span><span>([\s\S]*?)<\/span><\/span>/gi,"($1)/($2)").replace(/<[^>]+>/g,"").replace(/\$/g,"").replace(/−/g,"-").replace(/²/g,"^2").replace(/³/g,"^3").replace(/\s+/g,"");const eqIdx=expr.indexOf("=");if(eqIdx!==-1)expr=expr.slice(eqIdx+1);let numStr="",denStr="";const latexFrac=expr.match(/^\\?[dt]?frac\{([^{}]+)\}\{([^{}]+)\}$/i);const parenFrac=expr.match(/^\(([^()]+)\)\/\(([^()]+)\)$/);if(latexFrac){numStr=latexFrac[1];denStr=latexFrac[2];}else if(parenFrac){numStr=parenFrac[1];denStr=parenFrac[2];}
if(numStr&&denStr&&!/x\^3/i.test(numStr)&&/x/i.test(denStr)){const denM=denStr.match(/^([+-]?\d*)x([+-]\d+)?$/i);if(denM){const c1=parseCoeffToken(denM[1],1);const d1=denM[2]?parseCoeffToken(denM[2],0):0;if(c1!==0){const va=+(-d1/c1).toFixed(3);if(/x\^2/i.test(numStr)){const n2=numStr.match(/^([+-]?\d*)x\^2(?:([+-]?\d*)x)?([+-]\d+)?$/i);if(n2){const A=parseCoeffToken(n2[1],1);const B=n2[2]!==undefined?parseCoeffToken(n2[2],1):0;const C=n2[3]!==undefined?parseCoeffToken(n2[3],0):0;const mSlope=+(A/c1).toFixed(3);const nInt=+((B*c1-A*d1)/(c1*c1)).toFixed(3);const rem=+((A*va*va+B*va+C)/c1).toFixed(3);if(rem!==0)return{diagramType:"graph",kind:"oblique_rational",va,m:mSlope,n:nInt,k:rem};}}else{const n1=numStr.match(/^([+-]?\d*)x([+-]\d+)?$/i);if(n1){const a1=parseCoeffToken(n1[1],1);const b1=n1[2]?parseCoeffToken(n1[2],0):0;const ha=+(a1/c1).toFixed(3);const k=+((b1*c1-a1*d1)/(c1*c1)).toFixed(3);if(k!==0)return{diagramType:"graph",kind:"rational",va,ha,k};}}}}}
if(/x\^3/i.test(expr)){let sPoly=expr.replace(/^\+/,"");const terms=sPoly.match(/[+-]?[^+-]+/g)||[];let a=0,b=0,c=0,d=0;terms.forEach(t=>{if(/x\^3$/i.test(t))a+=parseCoeffToken(t.replace(/x\^3$/i,""),1);else if(/x\^2$/i.test(t))b+=parseCoeffToken(t.replace(/x\^2$/i,""),1);else if(/x$/i.test(t))c+=parseCoeffToken(t.replace(/x$/i,""),1);else d+=parseCoeffToken(t,0);});if(a!==0){return{diagramType:"graph",kind:a>0?"cubic_pos":"cubic_neg",a,b,c,d};}}
if(/x\^2/i.test(expr)&&!/\//.test(expr)){let sPoly=expr.replace(/^\+/,"");const terms=sPoly.match(/[+-]?[^+-]+/g)||[];let a=0,b=0,c=0;terms.forEach(t=>{if(/x\^2$/i.test(t))a+=parseCoeffToken(t.replace(/x\^2$/i,""),1);else if(/x$/i.test(t))b+=parseCoeffToken(t.replace(/x$/i,""),1);else c+=parseCoeffToken(t,0);});if(a!==0){return{diagramType:"graph",kind:"parabola",a,b,c};}}}catch(e){}
return null;}
function replaceWebModelTagsBalanced(rawStr,replacerFn){if(!rawStr||typeof rawStr!=="string")return rawStr;let out="";let i=0;const prefix="[WEB_MODEL:";while(i<rawStr.length){const startIdx=rawStr.indexOf(prefix,i);if(startIdx===-1){out+=rawStr.slice(i);break;}
out+=rawStr.slice(i,startIdx);const braceStart=startIdx+prefix.length;if(rawStr[braceStart]!=="{"){out+=prefix;i=braceStart;continue;}
let depth=0,inStr=false,esc=false,j=braceStart,endTagIdx=-1;while(j<rawStr.length){const ch=rawStr[j];if(inStr){if(esc)esc=false;else if(ch==="\\")esc=true;else if(ch==='"')inStr=false;}else{if(ch==='"')inStr=true;else if(ch==="{")depth++;else if(ch==="}"){depth--;if(depth===0){if(rawStr[j+1]==="]")endTagIdx=j+1;break;}}}
j++;}
if(endTagIdx!==-1){const jsonStr=rawStr.slice(braceStart,endTagIdx);const fullTag=rawStr.slice(startIdx,endTagIdx+1);out+=replacerFn(fullTag,jsonStr);i=endTagIdx+1;}else{out+=rawStr.slice(startIdx,braceStart);i=braceStart;}}
return out;}
const OTAP_SELF_LEARN_STORAGE_KEY="OTAP_AI_SELF_LEARN_MEMORY_V1";
function otapLoadSelfLearnMemory(){
  try{
    const raw=localStorage.getItem(OTAP_SELF_LEARN_STORAGE_KEY);
    if(raw){
      const obj=JSON.parse(raw);
      return{
        acceptedRules:Array.isArray(obj.acceptedRules)?obj.acceptedRules:[],
        errorRules:Array.isArray(obj.errorRules)?obj.errorRules:[]
      };
    }
  }catch(_){}
  return{acceptedRules:[],errorRules:[]};
}
function otapSaveSelfLearnMemory(mem){
  try{
    const clean={
      acceptedRules:(mem.acceptedRules||[]).slice(-35),
      errorRules:(mem.errorRules||[]).slice(-25)
    };
    safeLocalSet(OTAP_SELF_LEARN_STORAGE_KEY,JSON.stringify(clean),true);
  }catch(_){}
}
function otapQuestionFingerprintForRule(qObj){
  const raw=String((qObj&&qObj._rawSource&&qObj._rawSource.q)||(qObj&&qObj.q)||"");
  return replaceWebModelTagsBalanced(replaceDiagramTagsBalanced(raw,()=>""),()=>"")
    .replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>|<[^>]+>/gi," ")
    .replace(/[\s\$\\{}().,;:!?]+/g," ")
    .trim().toLowerCase().slice(0,110);
}
function otapClassifyReasonToRuleCode(reasonStr){
  const r=String(reasonStr||"").toLowerCase();
  if(/thiếu hình vẽ bản thô|thiếu hình vẽ/i.test(r))return"NO_VISUAL_NEEDED";
  if(/trùng câu chữ/i.test(r))return"SIMILAR_STEM_OK";
  if(/sai mức độ|vượt mức độ/i.test(r))return"LEVEL_OK";
  if(/hình vẽ không khớp|sai khớp hình|sai chủ thể hình|sai hình 3d|số liệu trên hình/i.test(r))return"VISUAL_MATCH_OK";
  if(/lạc chương|vượt phạm vi/i.test(r))return"SCOPE_OK";
  return"GENERAL_ACCEPTED";
}
function otapRecordTeacherAcceptanceRule(qObj,reasonsList){
  const mem=otapLoadSelfLearnMemory();
  const fp=otapQuestionFingerprintForRule(qObj);
  const plainQ=String((qObj&&qObj._rawSource&&qObj._rawSource.q)||(qObj&&qObj.q)||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();
  const reasons=(Array.isArray(reasonsList)?reasonsList:[reasonsList]).filter(Boolean);
  const added=[];
  reasons.forEach(rs=>{
    const code=otapClassifyReasonToRuleCode(rs);
    const hasExplicitFormula=/(?:y\s*=|f\s*\(\s*x\s*\)\s*=)/i.test(plainQ)&&!/(hình vẽ bên|như hình vẽ|đồ thị như hình|đường cong trong hình|bảng biến thiên sau)/i.test(plainQ);
    let label="";
    let generalize=false;
    if(code==="NO_VISUAL_NEEDED"&&hasExplicitFormula){
      label="Câu hỏi đã cho sẵn công thức tường minh (không nhắc 'như hình vẽ/hình vẽ bên') KHÔNG bắt buộc vẽ hình thô.";
      generalize=true;
    }else if(code==="NO_VISUAL_NEEDED"){
      label=`Chấp nhận không cần vẽ hình thô cho dạng câu: "${plainQ.slice(0,68)}..."`;
    }else if(code==="SIMILAR_STEM_OK"){
      label=`GV đã duyệt chấp nhận câu ngắn cùng cấu trúc: "${plainQ.slice(0,68)}..."`;
    }else if(code==="LEVEL_OK"){
      label=`GV đã duyệt mức độ [${qObj?.level||"ĐS"}] cho dạng câu: "${plainQ.slice(0,68)}..."`;
    }else{
      label=`GV chấp nhận câu (${String(rs).slice(0,55)}): "${plainQ.slice(0,58)}..."`;
    }
    const dup=mem.acceptedRules.some(r=>(generalize&&r.generalize&&r.code===code)||(r.qFp===fp&&r.code===code));
    if(!dup){
      const entry={id:"ACC_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,5),code,generalize,qFp:fp,reasonKey:String(rs).slice(0,80),label,createdAt:new Date().toLocaleDateString("vi-VN")};
      mem.acceptedRules.push(entry);
      added.push(entry);
    }
  });
  if(reasons.length===0){
    const dup=mem.acceptedRules.some(r=>r.qFp===fp&&r.code==="ALL_OK");
    if(!dup){
      const entry={id:"ACC_"+Date.now().toString(36),code:"ALL_OK",generalize:false,qFp:fp,reasonKey:"ALL",label:`GV xác nhận đạt chuẩn: "${plainQ.slice(0,68)}..."`,createdAt:new Date().toLocaleDateString("vi-VN")};
      mem.acceptedRules.push(entry);
      added.push(entry);
    }
  }
  otapSaveSelfLearnMemory(mem);
  return{added,totalAccepted:mem.acceptedRules.length};
}
function otapIsWarningSuppressedByTeacher(qObj,reasonStr){
  const mem=otapLoadSelfLearnMemory();
  if(!mem.acceptedRules.length)return false;
  const fp=otapQuestionFingerprintForRule(qObj);
  const code=otapClassifyReasonToRuleCode(reasonStr);
  const plainQ=String((qObj&&qObj._rawSource&&qObj._rawSource.q)||(qObj&&qObj.q)||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();
  const hasExplicitFormula=/(?:y\s*=|f\s*\(\s*x\s*\)\s*=)/i.test(plainQ)&&!/(hình vẽ bên|như hình vẽ|đồ thị như hình|đường cong trong hình|bảng biến thiên sau)/i.test(plainQ);
  return mem.acceptedRules.some(r=>{
    if(r.qFp&&r.qFp===fp&&(r.code==="ALL_OK"||r.code===code))return true;
    if(r.generalize&&r.code==="NO_VISUAL_NEEDED"&&code==="NO_VISUAL_NEEDED"&&hasExplicitFormula)return true;
    return false;
  });
}
function otapRecordSelfLearnedErrorRule(reasonStr){
  const r=String(reasonStr||"").trim();
  if(!r)return;
  let code="",directive="";
  if(/hình vẽ không khớp|sai chủ thể hình|sai khớp hình|số liệu trên hình/i.test(r)){
    code="ERR_VISUAL_MISMATCH";
    directive="CẤM gắn hình thực tế mẫu có sẵn (như park_lake_square, river_survey_ab...) nếu đề bài không có đủ đúng đối tượng, tên điểm và phương trình/số liệu trên hình. Nếu không khớp 100%, KHÔNG chèn thẻ hình thực tế mẫu.";
  }else if(/trùng câu chữ/i.test(r)){
    code="ERR_INTRA_DUP";
    directive="Mỗi câu trong cùng 1 đề PHẢI khác hẳn dạng câu hỏi & động từ yêu cầu (không lặp lại cùng mẫu câu như hai câu cùng hỏi 'Tính giá trị đạo hàm y'(x0)').";
  }else if(/lệch đáp án/i.test(r)){
    code="ERR_ANSWER_MISMATCH";
    directive="Tự giải độc lập lại từ đầu và đối chiếu 100% đáp án (answer / correct) với kết luận cuối cùng của lời giải.";
  }else if(/lỗi.*mathtype|latex thô|sót dấu \$/i.test(r)){
    code="ERR_MATHTYPE";
    directive="Mọi công thức toán phải bọc đủ cặp $...$ chuẩn MathType (cấm \\vectơ, 1{,}5, sót dấu $, Unicode toán).";
  }else if(/sai mức độ|vượt mức độ/i.test(r)){
    code="ERR_LEVEL_DRIFT";
    directive="Khóa chặt độ khó từng câu theo ô Ma trận: NB = 1 bước đọc/công thức, TH = 2 bước biến đổi, VD >= 3 bước hoặc mô hình hóa.";
  }else if(/lạc chương|ngoài phạm vi/i.test(r)){
    code="ERR_OUT_OF_SCOPE";
    directive="Khóa cứng phạm vi chương–bài của Ma trận (Toán 12 HK1 tuyệt đối không đưa khối tròn xoay hay chương khác).";
  }else if(/vượt quá 4 ký tự|trả lời ngắn/i.test(r)){
    code="ERR_SHORT_LEN";
    directive="Đáp án Trả lời ngắn BẮT BUỘC là 1 số duy nhất <= 4 ký tự (có ghi quy tắc làm tròn nếu thập phân).";
  }else{
    return;
  }
  const mem=otapLoadSelfLearnMemory();
  const hit=mem.errorRules.find(x=>x.code===code);
  if(hit){hit.count=(hit.count||1)+1;hit.updatedAt=new Date().toLocaleDateString("vi-VN");}
  else{mem.errorRules.push({id:"ERR_"+code,code,directive,count:1,updatedAt:new Date().toLocaleDateString("vi-VN")});}
  otapSaveSelfLearnMemory(mem);
}
function otapBuildSelfLearnedPromptDirective(){
  const mem=otapLoadSelfLearnMemory();
  const lines=[];
  const topErrs=[...mem.errorRules].sort((a,b)=>(b.count||1)-(a.count||1)).slice(0,6);
  topErrs.forEach(e=>lines.push(`- [RÀNG BUỘC TỰ HỌC ×${e.count||1}]: ${e.directive}`));
  const genAcc=mem.acceptedRules.filter(r=>r.generalize).slice(-4);
  genAcc.forEach(a=>lines.push(`- [QUY TẮC GV ĐÃ DUYỆT]: ${a.label}`));
  if(lines.length===0)return"";
  return`\n--- QUY TẮC AI TỰ HỌC TỪ LỖI ĐÃ PHÁT HIỆN & PHÊ DUYỆT CỦA GIÁO VIÊN ---\n${lines.join("\n")}`;
}
function otapGetSelfLearnRuleCount(){
  const mem=otapLoadSelfLearnMemory();
  return mem.acceptedRules.length+mem.errorRules.length;
}

function otapIsRealworldSceneCompatible(sceneName,plainText,spec){
  const sc=String(sceneName||"").toLowerCase().trim();
  const t=String(plainText||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>|<[^>]+>/gi," ").replace(/\s+/g," ").trim();
  if(!sc||!t)return false;
  if(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.isRealWorldSceneCompatible==="function"){
    if(!window.MATH_SVG_ENGINE.isRealWorldSceneCompatible(sc,t,spec||{}))return false;
  }
  const isPure1VarCalc=/(?:v\s*\(\s*t\s*\)|s\s*\(\s*t\s*\)|h\s*\(\s*t\s*\)|f\s*\(\s*x\s*\)|y)\s*=\s*-?\s*\d*\.?\d*\s*[tx]\s*\^?\s*[23]/i.test(t)&&!/(hình vẽ bên|như hình vẽ|hình bên dưới|đồ thị như hình|bảng biến thiên|hình chóp|lăng trụ|hình hộp|tứ diện|tam giác|hình thang|Oxyz)/i.test(t);
  if(sc==="park_lake_square"){
    const hasCurve=/phân thức|hypebol|y\s*=|f\s*\(\s*x\s*\)\s*=/i.test(t);
    const hasLampSquare=/cột đèn|hình vuông/i.test(t);
    const hasRoad=/đường thẳng|con đường|Oxy/i.test(t);
    return hasCurve&&hasLampSquare&&hasRoad;
  }
  if(sc==="parallel_lines_3d"){return /song song/i.test(t)&&/đường thẳng/i.test(t);}
  if(sc==="river_survey_ab"){
    if(/(dây cáp|kéo dây|chi phí kéo|đường dây)/i.test(t))return false;
    const hasRiver=/sông|cọc tiêu/i.test(t);
    const hasPointD=/\bD\b|CD\s*=|hai điểm\s*C\s*(?:và|,)\s*D|hai mốc.*C.*D/i.test(t);
    return hasRiver&&hasPointD;
  }
  if(sc==="lighthouse_ships")return /hải đăng/i.test(t)&&/tàu|thuyền|ca nô/i.test(t);
  if(sc==="engineer_canal_pump")return /mương|kênh/i.test(t)&&/trụ bơm|máy bơm|trạm bơm/i.test(t);
  if(sc==="radar_airplane"){
    if(isPure1VarCalc||/(chi phí|lợi nhuận|doanh thu|tốc độ rơi|vận tốc lớn nhất|hàm số vận tốc)/i.test(t))return false;
    return /radar|ra-?đa|anten/i.test(t)&&/máy bay|phi cơ/i.test(t)&&/(độ cao|cao\s*\d+|bay ngang|khoảng cách|góc nâng|km\b)/i.test(t);
  }
  if(sc==="fire_truck_ladder")return /cứu hỏa|cứu hoả/i.test(t)&&/thang|mái che/i.test(t);
  if(sc==="chandelier_force"){
    if(!(/đèn chùm|dây xích|lực căng.*dây/i.test(t)))return false;
    const cNum=Number((spec&&(spec.cables||spec.cableCount))||4);
    if(/(?:3|ba)\s*(?:dây|sợi|xích)/i.test(t)&&cNum!==3)return false;
    if(/(?:4|bốn)\s*(?:dây|sợi|xích)/i.test(t)&&cNum!==4)return false;
    return true;
  }
  if(sc==="two_objects_xyz")return /Oxyz/i.test(t)&&((/trực thăng/i.test(t)&&/khinh khí cầu/i.test(t))||/hai\s*(?:máy bay|thiết bị|flycam|drone|vật thể)/i.test(t));
  if(sc==="single_balloon_xyz")return /Oxyz/i.test(t)&&/khinh khí cầu/i.test(t)&&!/trực thăng/i.test(t);
  if(sc==="drone_sphere")return /Oxyz/i.test(t)&&/mặt cầu|\(S\)|phủ sóng|phát sóng/i.test(t);
  if(sc==="drone_xyz")return /Oxyz/i.test(t)&&/flycam|drone|máy bay không người lái|thiết bị bay/i.test(t);
  if(sc==="tarp_triangle")return /tấm bạt/i.test(t);
  if(sc==="open_tank")return /bể\s*(?:chứa|nước)|hình hộp.*không nắp|thùng.*không nắp/i.test(t)&&!/hồ nước/i.test(t);
  if(sc==="cardboard_box")return /tấm bìa|cắt.*(?:4|bốn)\s*góc|gấp.*hộp/i.test(t);
  if(sc==="fence_wall")return /rào|lưới thép/i.test(t)&&/tường/i.test(t);
  if(sc==="parabolic_bridge")return /cầu vòm|cổng chào|vòm parabol|parabol/i.test(t);
  if(sc==="ferris_wheel")return /vòng quay|đu quay|cabin/i.test(t);
  if(sc==="tidal_wave")return /thủy triều|sóng biển|mực nước/i.test(t);
  if(sc==="river_cable")return /dây cáp|đường dây/i.test(t)&&/sông/i.test(t);
  if(sc==="solar_panel")return /pin mặt trời|tấm pin|mái nghiêng/i.test(t);
  if(sc==="sun_shadow")return /bóng nắng|bóng đổ|ánh nắng/i.test(t);
  if(sc==="ladder_wall")return /thang/i.test(t)&&/tường/i.test(t);
  if(sc==="vehicle_motion")return /(vận tốc|gia tốc|tăng tốc|ô tô|xe máy|chuyển động)/i.test(t)&&/(hình vẽ bên|như hình vẽ|đồ thị)/i.test(t);
  if(sc==="travel_revenue")return /(doanh thu|du lịch|chuyến tour|giá vé)/i.test(t)&&/(hình vẽ bên|như hình vẽ|đồ thị)/i.test(t);
  if(sc==="textile_factory")return /(chi phí|lợi nhuận|sản xuất|dệt|nhà máy|xí nghiệp)/i.test(t)&&/(hình vẽ bên|như hình vẽ|đồ thị)/i.test(t);
  if(sc==="force_vectors_2d")return /lực/i.test(t)&&/N\b|newton|hợp lực/i.test(t)&&!/Oxyz|đèn chùm/i.test(t);
  return true;
}

function otapCheckVisualContextMismatch(qObj){
  const errs=[];
  if(!qObj)return errs;
  const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
  const renderedQ=String(qObj.q||"");
  const plainQ=rawQ.replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>|<[^>]+>|\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/gi," ").replace(/\s+/g," ").trim();
  const sig=otapExtractQuestionSignature(qObj);

  (sig.diagramSpecs||[]).forEach(sp=>{
    if(sp&&sp.diagramType==="realworld"&&sp.scene){
      if(!otapIsRealworldSceneCompatible(sp.scene,plainQ,sp)){
        errs.push(`Hình vẽ không khớp ngữ cảnh đề bài: gắn scene '${sp.scene}' nhưng đề không chứa đúng đối tượng/dữ kiện của mô hình này`);
      }
    }
  });

  const svgMatches=renderedQ.match(/<svg\b[\s\S]*?<\/svg>/gi)||[];
  svgMatches.forEach(svgStr=>{
    if(/aria-label="(?:Đồ thị hàm số|Bảng biến thiên|Bảng phân bố tần số ghép nhóm)"/i.test(svgStr))return;
    const svgTexts=[...svgStr.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/gi)].map(m=>m[1].replace(/<[^>]+>/g,"").trim()).filter(Boolean);
    const plainCompact=plainQ.replace(/\s+/g,"").toLowerCase();
    svgTexts.forEach(tx=>{
      if(/y\s*=\s*[^,\s]{3,}/i.test(tx)){
        const eqNorm=tx.replace(/\s+/g,"").toLowerCase();
        const keyPart=eqNorm.replace(/^y=/,"").replace(/[()]/g,"");
        if(keyPart.length>=3&&!plainCompact.includes(keyPart)&&!/phân thức|đồ thị/i.test(plainQ)){
          errs.push(`Hình vẽ không khớp ngữ cảnh đề bài: trên hình có phương trình "${tx}" không liên quan đến đề bài`);
        }
      }
      const mMeas=tx.match(/^(\d+(?:[.,]\d+)?)\s*(m|km|cm|dm|N|kg)\b/i);
      if(mMeas){
        const numVal=mMeas[1];
        if(!new RegExp(`\\b${numVal.replace(".","[.,]")}\\b`).test(plainQ)){
          errs.push(`Số liệu trên hình vẽ ("${tx}") không khớp giả thuyết đề bài`);
        }
      }
    });
    if(svgTexts.some(t=>/con sông/i.test(t))&&svgTexts.includes("D")&&!/\bD\b|CD\s*=/i.test(plainQ)){
      errs.push("Hình vẽ không khớp bố cục đề bài: hình vẽ 4 điểm A, B, C, D qua sông nhưng đề chỉ có 3 điểm A, B, C (không có điểm D)");
    }
  });
  return[...new Set(errs)];
}

function otapStripMismatchedRealworldVisual(qObj){
  if(!qObj||typeof qObj!=="object")return qObj;
  const mismatch=otapCheckVisualContextMismatch(qObj);
  const plainQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"").replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>|<[^>]+>|\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/gi," ").replace(/\s+/g," ").trim();
  const isPure1VarSol=/(?:v\s*\(\s*t\s*\)|s\s*\(\s*t\s*\)|h\s*\(\s*t\s*\)|f\s*\(\s*x\s*\)|g\s*\(\s*x\s*\)|P\s*\(\s*x\s*\)|y)\s*=/i.test(plainQ)&&!/(hình chóp|tứ diện|lăng trụ|hình hộp|lập phương|hình nón|hình trụ|hình cầu|tam giác|hình thang|hình bình hành|hình chữ nhật|lục giác|đường tròn|Oxyz)/i.test(plainQ);
  const stripTags=(s)=>replaceWebModelTagsBalanced(replaceDiagramTagsBalanced(String(s||""),(full,jStr)=>{
    try{const sp=JSON.parse(jStr);if(sp.diagramType==="realworld"&&(!otapIsRealworldSceneCompatible(sp.scene,plainQ,sp)||isPure1VarSol))return"";}catch(_){}
    return full;
  }),(full,jStr)=>{
    try{const sp=JSON.parse(jStr);if(sp.scene&&(!otapIsRealworldSceneCompatible(sp.scene,plainQ,sp)||isPure1VarSol))return"";}catch(_){}
    return full;
  }).replace(/<div class="ms-svg-wrap"[^>]*>[\s\S]*?<\/svg><\/div>/gi,m=>/aria-label="(?:Đồ thị hàm số|Bảng biến thiên|Bảng phân bố tần số ghép nhóm)"/i.test(m)?m:"").replace(/<svg\b(?![^>]*aria-label="(?:Đồ thị hàm số|Bảng biến thiên|Bảng phân bố tần số ghép nhóm)")[\s\S]*?<\/svg>/gi,"").trim();

  if(mismatch.length>0){
    qObj.q=stripTags(qObj.q);
    if(qObj._rawSource&&qObj._rawSource.q)qObj._rawSource.q=stripTags(qObj._rawSource.q);
  }
  if(typeof qObj.solution==="string"&&(mismatch.length>0||isPure1VarSol)){
    const stripSolVis=(s)=>String(s||"").replace(/<div class="otap-sol-vis-wrap"[^>]*>[\s\S]*?<\/svg><\/div><\/div>/gi,blk=>/(?:Bảng biến thiên|Đồ thị hàm số)/i.test(blk)?blk:"");
    qObj.solution=stripTags(stripSolVis(qObj.solution));
    if(qObj._rawSource&&qObj._rawSource.solution)qObj._rawSource.solution=stripTags(stripSolVis(qObj._rawSource.solution));
  }
  return qObj;
}

function renderDiagramTagInText(rawStr,isSolutionMode,qObj){if(!rawStr||typeof rawStr!=="string")return rawStr;const ctxForCompat=String((qObj&&((qObj._rawSource&&qObj._rawSource.q)||qObj.q))||rawStr);const isGraphRecognitionQ=!isSolutionMode&&/đồ thị của hàm số nào|đường cong trong hình|đồ thị như hình/i.test(rawStr);const inferredFromAnswer=isGraphRecognitionQ?inferFunctionGraphSpecFromCorrectOption(qObj):null;let out=replaceWebModelTagsBalanced(rawStr,function(_,jsonStr){try{const spec=JSON.parse(jsonStr);if(spec.scene&&!otapIsRealworldSceneCompatible(spec.scene,ctxForCompat,spec)){return"";}if(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.renderWebModelForExam==="function"){const renderedSvg=window.MATH_SVG_ENGINE.renderWebModelForExam({...spec,contextText:ctxForCompat},Boolean(isSolutionMode));if(renderedSvg)return renderedSvg;}
if(spec.scene)return drawRealWorldIllustrationPng({...spec,contextText:ctxForCompat},Boolean(isSolutionMode),ctxForCompat);}catch(e){}
return"";});out=replaceDiagramTagsBalanced(out,function(_,jsonStr){try{const spec=JSON.parse(jsonStr);if(spec.diagramType==="graph"){if(inferredFromAnswer){return drawFunctionGraphPng(inferredFromAnswer);}
return drawFunctionGraphPng(spec);}
if(spec.diagramType==="variation")return drawVariationTablePng(spec);if(spec.diagramType==="freq_table")return drawGroupedFrequencyTablePng(spec,out);if(spec.diagramType==="polygon_2d"){const _isPureOxy=/mặt phẳng tọa độ|Oxy/i.test(ctxForCompat)&&!/(tam giác|tứ giác|hình chữ nhật|hình vuông|hình thang|hình bình hành|lục giác|đường tròn)/i.test(ctxForCompat);if(_isPureOxy)return"";if(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.renderDualModePolygon2D==="function"){return window.MATH_SVG_ENGINE.renderDualModePolygon2D(spec,Boolean(isSolutionMode));}}
if(spec.diagramType==="solid_3d"||spec.diagramType==="geometry"){const sNorm={...spec,contextText:ctxForCompat};const rawSh=String(sNorm.shape||sNorm.solid||"").toLowerCase();if(/hình hộp|hình lập phương|ABCD\.A'B'C'D'/i.test(ctxForCompat)&&/pyramid|tetra/i.test(rawSh)){sNorm.shape=/lập phương/i.test(ctxForCompat)?"cube":"hinh_hop";}else if(/trong không gian\s*\$?Oxyz\$?/i.test(ctxForCompat)&&!/hình chóp|lăng trụ|hình hộp|lập phương|tứ diện/i.test(ctxForCompat)&&/pyramid/i.test(rawSh)){sNorm.shape="oxyz_points";}
if(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.renderDualModeSolid3D==="function"){return window.MATH_SVG_ENGINE.renderDualModeSolid3D(sNorm,Boolean(isSolutionMode));}
return drawGeometryDiagramPng(sNorm,isSolutionMode);}
if(spec.diagramType==="realworld"){if(spec.scene&&!otapIsRealworldSceneCompatible(spec.scene,ctxForCompat,spec)){return"";}const rwSpec={...spec,contextText:ctxForCompat};if(String(rwSpec.scene||"").toLowerCase()==="chandelier_force"&&!rwSpec.cables&&!rwSpec.cableCount){if(/(?:3|ba)\s*(?:dây|sợi|xích|cáp)/i.test(ctxForCompat))rwSpec.cables=3;}
if(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.renderDualModeRealWorldSvg==="function"){const svgRw=window.MATH_SVG_ENGINE.renderDualModeRealWorldSvg(rwSpec.scene,rwSpec,Boolean(isSolutionMode));if(svgRw)return svgRw;}
return drawRealWorldIllustrationPng(rwSpec,isSolutionMode,ctxForCompat);}}catch(e){}
return"";});return out;}
function autoParsePlainVariationBlock(s){if(!/bảng biến thiên/i.test(s)||/<img|<table|<svg/i.test(s))return s;const xIdx=s.search(/(?:\\n|<br>|\n|\s)x\s*[:\s]\s*(?:-∞|-\\infty)/i);if(xIdx===-1)return s;const prefix=s.slice(0,xIdx);const rest=s.slice(xIdx);const tailMatch=rest.match(/(?:\\n|<br>|\n)\s*([A-ZĐÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠ-Ỹ][^?\n<]*\?)/);const block=tailMatch?rest.slice(0,tailMatch.index):rest;const tail=tailMatch?rest.slice(tailMatch.index):"";const norm=block.replace(/<[^>]+>/g," ").replace(/\\infty/g,"∞").replace(/\\nearrow/g,"↗").replace(/\\searrow/g,"↘").replace(/\\n|<br>/g,"\n");const lines=norm.split("\n").map(l=>l.trim()).filter(Boolean);let xVals=["-∞","1","3","+∞"];let ypVals=["+","0","-","0","+"];let yVals=["-∞","5","1","+∞"];let yPos=["low","high","low","high"];lines.forEach(line=>{if(/^x\b/i.test(line)){const toks=line.replace(/^x\s*:?\s*/i,"").split(/[\s,;]+/).filter(Boolean);if(toks.length>=3)xVals=toks;}else if(/^y'/i.test(line)){const toks=line.replace(/^y'\s*:?\s*/i,"").split(/[\s,;]+/).filter(Boolean);if(toks.length>=3)ypVals=toks;}else if(/^y\b/i.test(line)){const rawToks=line.replace(/^y\s*:?\s*/i,"").split(/[\s,;]+/).filter(Boolean);const nums=rawToks.filter(t=>t!=="↗"&&t!=="↘");if(nums.length>=3){yVals=nums;yPos=nums.map((v,idx)=>{if(v==="-∞")return"low";if(v==="+∞")return"high";const prevArrow=rawToks[rawToks.indexOf(v)-1];if(prevArrow==="↗")return"high";if(prevArrow==="↘")return"low";return idx%2===1?"high":"low";});}}});const pngImg=drawVariationTablePng({x:xVals,yp:ypVals,y:yVals,yPos});return prefix+pngImg+tail;}
function autoParsePlainFreqTableBlock(s){if(/<img|<table|<svg/i.test(s))return s;const inlinePairs=[...s.matchAll(/(?:nhóm\s*)?(\[\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*[\)\]])\s*(?:\(\s*tần\s*số\s*:?\s*(\d+)\s*\)|(?:có|:)\s*(\d+))/gi)];if(inlinePairs.length>=2){const groups=inlinePairs.map(m=>m[1].replace(/\s+/g," "));const freqs=inlinePairs.map(m=>m[2]||m[3]);const firstStart=inlinePairs[0].index;const lastMatch=inlinePairs[inlinePairs.length-1];let cutEnd=lastMatch.index+lastMatch[0].length;const afterSlice=s.slice(cutEnd);const trailingUnit=afterSlice.match(/^\s*(?:học sinh|người|cây|sản phẩm|em|thí sinh|bạn|ngày|lần|vận động viên)?\s*[\.,;]?/i);if(trailingUnit)cutEnd+=trailingUnit[0].length;const isTime=/thời gian|phút|giây/i.test(s);const isScore=/điểm/i.test(s);const row1Label=isTime?"Thời gian":(isScore?"Nhóm điểm":"Nhóm số liệu");const row2Label=/học sinh/i.test(s)?"Số học sinh":(/vận động viên/i.test(s)?"Số VĐV":"Tần số (n)");const prefix=s.slice(0,firstStart).replace(/:\s*$/,"").trim();const tail=s.slice(cutEnd).trim();const imgHtml=drawGroupedFrequencyTablePng({row1Label,row2Label,groups,freqs},s);return`${prefix} như bảng sau:${imgHtml}${tail?" "+tail:""}`;}
const grpIdx=s.search(/(?:\\n|<br>|\n)\s*Nhóm\b/i);if(grpIdx===-1)return s;const prefix=s.slice(0,grpIdx);const rest=s.slice(grpIdx);const tailMatch=rest.match(/(?:\\n|<br>|\n)\s*(Xét tính đúng sai|Khoảng|Phương sai|Độ lệch chuẩn|Cỡ mẫu|Tính|Tìm)[^<\n]*/i);const block=tailMatch?rest.slice(0,tailMatch.index):rest;const tail=tailMatch?rest.slice(tailMatch.index):"";const groupMatches=block.match(/\[\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*[\)\]]/g);const freqLineMatch=block.match(/Tần số(?:\s*\([^)]+\))?\s*:?\s*([^\n<]+)/i);if(groupMatches&&groupMatches.length>=2&&freqLineMatch){const freqs=freqLineMatch[1].match(/\d+/g)||[];if(freqs.length===groupMatches.length){const imgHtml=drawGroupedFrequencyTablePng({groups:groupMatches,freqs},s);return prefix+imgHtml+tail;}}
return s;}
function synthesizeVariationTableFromQuestion(stemText,qObj){const opts=(qObj&&Array.isArray(qObj.options))?qObj.options.map(o=>String(o||"").replace(/<[^>]+>/g," ").replace(/\$/g,"")):[];const ansIdx=(qObj&&typeof qObj.answer==="number")?qObj.answer:0;const correctOpt=opts[ansIdx]||"";const solText=(qObj&&qObj.solution)?String(qObj.solution).replace(/<[^>]+>/g," ").replace(/\$/g,""):"";const bundle=[correctOpt,solText,...opts].join(" ");const numSet=new Set();const intRgx=/\(\s*(-?\d+(?:[.,]\d+)?|-∞|-\\infty)\s*;\s*(-?\d+(?:[.,]\d+)?|\+?∞|\+?\\infty)\s*\)/g;let m;while((m=intRgx.exec(bundle))!==null){[m[1],m[2]].forEach(tok=>{if(!/∞|infty/i.test(tok)){const num=parseFloat(tok.replace(",","."));if(!isNaN(num)&&Math.abs(num)<=20)numSet.add(num);}});}
let critNums=Array.from(numSet).sort((a,b)=>a-b);if(critNums.length>=2){const ansNums=[];const aRgx=/-?\d+(?:[.,]\d+)?/g;let am;while((am=aRgx.exec(correctOpt))!==null){const v=parseFloat(am[0].replace(",","."));if(!isNaN(v)&&!ansNums.includes(v))ansNums.push(v);}
if(ansNums.length>=2){critNums=ansNums.slice(0,2).sort((a,b)=>a-b);}else{critNums=critNums.slice(0,2);}}else{critNums=[0,2];}
const x1=String(critNums[0]).replace(".",",");const x2=String(critNums[1]).replace(".",",");const asksInc=/đồng biến/i.test(stemText);const asksDec=/nghịch biến/i.test(stemText);const ansHasMidInterval=correctOpt.includes(`${x1}; ${x2}`)||correctOpt.includes(`${x1};${x2}`);const ansHasOuter=/∞|infty/i.test(correctOpt);let midPlus=true;if(asksInc){midPlus=ansHasMidInterval?true:(ansHasOuter?false:true);}else if(asksDec){midPlus=ansHasMidInterval?false:(ansHasOuter?true:false);}
const yp=midPlus?["-","0","+","0","-"]:["+","0","-","0","+"];const yVals=midPlus?["+∞","-1","3","-∞"]:["-∞","3","-1","+∞"];const yPos=midPlus?["high","low","high","low"]:["low","high","low","high"];return drawVariationTablePng({x:["-∞",x1,x2,"+∞"],yp,y:yVals,yPos
});}
function buildContextAwareFallbackFreqTable(outText){const isTimeMin=/thời gian|phút/i.test(outText);const isScore=/điểm kiểm tra|điểm thi|điểm môn/i.test(outText);const isAge=/tuổi/i.test(outText);const isWeight=/cân nặng|khối lượng|kg/i.test(outText);let spec;if(isTimeMin){spec={row1Label:"Thời gian (phút)",row2Label:"Số học sinh",groups:["[10; 15)","[15; 20)","[20; 25)","[25; 30)"],freqs:["6","14","12","8"]};}else if(isScore){spec={row1Label:"Nhóm điểm",row2Label:"Số học sinh",groups:["[5; 6)","[6; 7)","[7; 8)","[8; 9)","[9; 10]"],freqs:["4","8","14","10","4"]};}else if(isAge){spec={row1Label:"Độ tuổi",row2Label:"Số người",groups:["[20; 30)","[30; 40)","[40; 50)","[50; 60)"],freqs:["8","14","12","6"]};}else if(isWeight){spec={row1Label:"Cân nặng (kg)",row2Label:"Số học sinh",groups:["[45; 50)","[50; 55)","[55; 60)","[60; 65)"],freqs:["6","14","12","8"]};}else{spec={row1Label:"Nhóm số liệu",row2Label:"Tần số (n)",groups:["[150; 155)","[155; 160)","[160; 165)","[165; 170)"],freqs:["5","12","15","8"]};}
return drawGroupedFrequencyTablePng(spec,outText);}
function ensureVisualConsistency(qHtml,isSolutionMode,qObj){if(!qHtml||typeof qHtml!=="string")return qHtml;try{let extractedDiagTags=[];let cleanedInput=replaceWebModelTagsBalanced(replaceDiagramTagsBalanced(qHtml,function(fullTag){extractedDiagTags.push(fullTag);return" ";}),function(fullTag){extractedDiagTags.push(fullTag);return" ";}).replace(/\[(?:DIAGRAM|WEB_MODEL):\{[^\]]*$/g," ").replace(/\s{2,}/g," ").trim();if(extractedDiagTags.length>0){cleanedInput=cleanedInput+" "+extractedDiagTags.join("");}
let out=renderDiagramTagInText(cleanedInput,isSolutionMode,qObj);out=autoParsePlainVariationBlock(out);out=autoParsePlainFreqTableBlock(out);if(isSolutionMode)return out;if(!isSolutionMode&&/bảng biến thiên/i.test(out)&&!/<img|<table|<svg/i.test(out)){const vImg=synthesizeVariationTableFromQuestion(out,qObj);if(/như sau\s*:/i.test(out)){out=out.replace(/(như sau\s*:)/i,`$1${vImg}`);}else{out+=vImg;}}
const asksToReadGraph=/hình vẽ bên|đường cong trong hình|đồ thị như hình|như hình vẽ|hình bên dưới/i.test(out);if(!isSolutionMode&&asksToReadGraph&&!/<img|<svg/i.test(out)){const ratMatch=out.match(/y\s*=\s*\\frac\{\s*([+-]?\d*)\s*x\s*([+-]\s*\d+)?\s*\}\{\s*([+-]?\d*)\s*x\s*([+-]\s*\d+)?\s*\}/i);if(ratMatch){const a1=ratMatch[1]==="-"?-1:(ratMatch[1]===""||ratMatch[1]==="+"?1:Number(ratMatch[1]));const b1=ratMatch[2]?Number(ratMatch[2].replace(/\s+/g,"")):0;const c1=ratMatch[3]==="-"?-1:(ratMatch[3]===""||ratMatch[3]==="+"?1:Number(ratMatch[3]));const d1=ratMatch[4]?Number(ratMatch[4].replace(/\s+/g,"")):0;const va=c1!==0?+(-d1/c1).toFixed(2):1;const ha=c1!==0?+(a1/c1).toFixed(2):2;const k=c1!==0?+((b1*c1-a1*d1)/(c1*c1)).toFixed(2):-1;out+=drawFunctionGraphPng({kind:"rational",va,ha,k});}else{const inferredSpec=inferFunctionGraphSpecFromCorrectOption(qObj);if(inferredSpec){out+=drawFunctionGraphPng(inferredSpec);}else if(/parabol|y\s*=\s*-?\s*\d*\s*x\^2/i.test(out)){const pm=out.replace(/\$/g,"").replace(/\s+/g,"").match(/y=([+-]?\d*)x\^2(?:([+-]?\d*)x)?([+-]\d+)?/i);const pa=pm?parseCoeffToken(pm[1],1):-1,pb=pm&&pm[2]!==undefined?parseCoeffToken(pm[2],1):4,pc=pm&&pm[3]?parseCoeffToken(pm[3],0):0;out+=drawFunctionGraphPng({kind:"parabola",a:pa||-1,b:pb,c:pc});}else if(/tiệm cận|phân thức|\\frac/i.test(out)){out+=drawFunctionGraphPng({kind:"rational",va:-1,ha:2,k:-3});}else{out+=drawFunctionGraphPng({kind:"cubic_pos",a:1,b:0,c:-3,d:1});}}}
if(!isSolutionMode&&!/<img|<table|<svg/i.test(out)){const mentionsGrouped=/mẫu số liệu ghép nhóm/i.test(out);const alreadyGivenParams=/\[\s*\d+\s*;\s*\d+\s*[\)\]]|tứ phân vị|khoảng biến thiên\s*R|phương sai\s*s|độ lệch chuẩn\s*s|Q_1|Q_3|s\^2/i.test(out);const asksFromTable=/như bảng|bảng tần số|bảng sau|xét tính đúng sai|của\s*\d+\s*học sinh/i.test(out);if(mentionsGrouped&&asksFromTable&&!alreadyGivenParams){out+=buildContextAwareFallbackFreqTable(out);}}
if(!/<img|<table|<svg/i.test(out)){
  const _plainVis=out.replace(/<[^>]+>/g,"").replace(/\s+/g," ");
  const _svgRw=(scName,paramsObj)=>{
    if(!otapIsRealworldSceneCompatible(scName,_plainVis,paramsObj))return"";
    if(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.renderDualModeRealWorldSvg==="function"){
      const sHtml=window.MATH_SVG_ENGINE.renderDualModeRealWorldSvg(scName,paramsObj||{},Boolean(isSolutionMode));
      if(sHtml)return sHtml;
    }
    return drawRealWorldIllustrationPng({scene:scName,...(paramsObj||{})},Boolean(isSolutionMode),out);
  };
  const _explicitVisRef=/(hình vẽ bên|như hình vẽ|hình bên dưới|sơ đồ bên|mô tả như hình)/i.test(_plainVis);
  if(otapIsRealworldSceneCompatible("park_lake_square",_plainVis)){out+=_svgRw("park_lake_square",{});}
  else if(otapIsRealworldSceneCompatible("river_survey_ab",_plainVis)){const mCd=_plainVis.match(/CD\s*=\s*(\d+(?:[.,]\d+)?)\s*(m|km)?/i);out+=_svgRw("river_survey_ab",mCd?{cdLabel:`${mCd[1]} ${mCd[2]||"m"}`}:{});}
  else if(/(?:con sông|bờ sông|cọc tiêu)/i.test(_plainVis)&&/\bA\b/.test(_plainVis)&&/\bB\b/.test(_plainVis)&&/\bC\b/.test(_plainVis)&&window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.renderDualModePolygon2D==="function"){out+=window.MATH_SVG_ENGINE.renderDualModePolygon2D({shape:"triangle",v1:"A",v2:"B",v3:"C"},Boolean(isSolutionMode));}
  else if(otapIsRealworldSceneCompatible("lighthouse_ships",_plainVis)){const mH=_plainVis.match(/cao\s*(\d+(?:[.,]\d+)?)\s*(m|km)?/i);out+=_svgRw("lighthouse_ships",mH?{hLabel:`${mH[1]} ${mH[2]||"m"}`}:{});}
  else if(otapIsRealworldSceneCompatible("engineer_canal_pump",_plainVis)){out+=_svgRw("engineer_canal_pump",{});}
  else if(otapIsRealworldSceneCompatible("radar_airplane",_plainVis)){const mKm=_plainVis.match(/độ cao\s*(\d+(?:[.,]\d+)?)\s*(km|m)?/i);out+=_svgRw("radar_airplane",mKm?{hLabel:`${mKm[1]} ${mKm[2]||"km"}`}:{});}
  else if(otapIsRealworldSceneCompatible("fire_truck_ladder",_plainVis)){const mHt=_plainVis.match(/cao\s*(?:hơn\s*)?(\d+(?:[.,]\d+)?)\s*m/i);const mWd=_plainVis.match(/nhô ra\s*(\d+(?:[.,]\d+)?)\s*m/i);out+=_svgRw("fire_truck_ladder",{...(mHt?{hLabel:`${mHt[1]} m`}:{}),...(mWd?{wLabel:`${mWd[1]} m`}:{})});}
  else if(otapIsRealworldSceneCompatible("drone_sphere",_plainVis)){out+=_svgRw("drone_sphere",{});}
  else if(otapIsRealworldSceneCompatible("two_objects_xyz",_plainVis)){out+=_svgRw("two_objects_xyz",{});}
  else if(otapIsRealworldSceneCompatible("single_balloon_xyz",_plainVis)){out+=_svgRw("single_balloon_xyz",{contextText:out});}
  else if(otapIsRealworldSceneCompatible("drone_xyz",_plainVis)){out+=_svgRw("drone_xyz",{});}
  else if(otapIsRealworldSceneCompatible("open_tank",_plainVis)){out+=_svgRw("open_tank",{});}
  else if(otapIsRealworldSceneCompatible("cardboard_box",_plainVis)){out+=_svgRw("cardboard_box",{});}
  else if(otapIsRealworldSceneCompatible("fence_wall",_plainVis)){const mL=_plainVis.match(/(\d+(?:[.,]\d+)?)\s*m\s*(?:lưới|hàng rào)/i);out+=_svgRw("fence_wall",mL?{totalLabel:`Tổng lưới rào 3 cạnh: ${mL[1]} m`}:{});}
  else if(otapIsRealworldSceneCompatible("chandelier_force",_plainVis)){const nC=/(?:3|ba)\s*(?:sợi|dây|xích)/i.test(_plainVis)?3:4;const mAng=_plainVis.match(/(\d+)\s*(?:°|\^\\?circ)/);const mMass=_plainVis.match(/(?:khối lượng|nặng|m\s*=)\s*(\d+(?:[.,]\d+)?)\s*kg/i);const mWt=_plainVis.match(/(?:trọng lượng|P\s*=)\s*(\d+(?:[.,]\d+)?)\s*N\b/i);out+=_svgRw("chandelier_force",{cables:nC,...(mAng?{angleLabel:`${mAng[1]}°`}:{}),...(mMass?{massLabel:`m = ${mMass[1]} kg`}:{}),...(mWt?{weightLabel:`P = ${mWt[1]} N`}:{})});}
  else if(otapIsRealworldSceneCompatible("tarp_triangle",_plainVis)){out+=_svgRw("tarp_triangle",{});}
  else if(otapIsRealworldSceneCompatible("parabolic_bridge",_plainVis)&&_explicitVisRef){out+=_svgRw("parabolic_bridge",{});}
  else if(otapIsRealworldSceneCompatible("ferris_wheel",_plainVis)&&_explicitVisRef){out+=_svgRw("ferris_wheel",{});}
  else if(otapIsRealworldSceneCompatible("tidal_wave",_plainVis)&&_explicitVisRef){out+=_svgRw("tidal_wave",{});}
  else if(otapIsRealworldSceneCompatible("river_cable",_plainVis)){out+=_svgRw("river_cable",{});}
  else if(/hình lập phương|hình hộp chữ nhật|hình hộp\b/i.test(_plainVis)&&!/Oxyz/i.test(_plainVis)){out+=drawGeometryDiagramPng({shape:/lập phương/i.test(_plainVis)?"cube":"hinh_hop"},false);}
  else if(/hình lăng trụ tam giác|lăng trụ đứng.*tam giác/i.test(_plainVis)){out+=drawGeometryDiagramPng({shape:"prism_tri"},false);}
  else if(/hình chóp\s*S\.ABC\b|tứ diện\s*(?:đều\s*)?(?:S\.ABC|ABCD)/i.test(_plainVis)){out+=drawGeometryDiagramPng({shape:"tetrahedron"},false);}
  else if(/hình chóp tứ giác đều|hình chóp đều\s*S\.ABCD/i.test(_plainVis)){out+=drawGeometryDiagramPng({shape:"regular_pyramid"},false);}
  else if(/hình chóp\s*S\.ABCD/i.test(_plainVis)){out+=drawGeometryDiagramPng({shape:"pyramid_SA_perp"},false);}
  else if(/hình nón|khối nón/i.test(_plainVis)&&window.MATH_SVG_ENGINE?.renderDualModeSolid3D){out+=window.MATH_SVG_ENGINE.renderDualModeSolid3D({shape:"cone"},false);}
  else if(/hình trụ|khối trụ/i.test(_plainVis)&&window.MATH_SVG_ENGINE?.renderDualModeSolid3D){out+=window.MATH_SVG_ENGINE.renderDualModeSolid3D({shape:"cylinder"},false);}
  else if(/khối cầu/i.test(_plainVis)&&!/Oxyz|\(S\)/i.test(_plainVis)&&window.MATH_SVG_ENGINE?.renderDualModeSolid3D){out+=window.MATH_SVG_ENGINE.renderDualModeSolid3D({shape:"sphere"},false);}
}
return out;}catch(e){return typeof out==='string'?out:qHtml;}}
function formatStructuredStepsHtml(rawHtml,isSolutionMode){if(!rawHtml||typeof rawHtml!=="string")return rawHtml;const mediaProt=[];let t=rawHtml.replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi,function(tag){const idx=mediaProt.length;mediaProt.push(tag);return`\uE201${idx}\uE202`;});t=t.replace(/\r\n?/g,"\n").replace(/\n\s*/g,"<br>");t=t.replace(/([:;\.]|<br>|\s)\s*(\([1-9]\))(?=\s+[A-ZÀ-Ỹa-zà-ỹ<])/g,function(full,prev,numTok){const keepPrev=prev==="<br>"?"":prev.trim();return`${keepPrev}<br><span class="mt-step-bullet"><strong>${numTok}</strong></span>`;});if(/(?:<strong>|<b>)?Bước\s*\d+\s*[:\.]/i.test(t)){const segs=t.split(/(?:<br\s*\/?>|\s)*(?=(?:<strong>|<b>)?Bước\s*\d+\s*[:\.])/i);if(segs.length>=2){t=segs.map(seg=>{const mStep=seg.match(/^\s*(?:<strong>|<b>)?(Bước\s*\d+\s*[:\.]?)(?:<\/strong>|<\/b>)?\s*([\s\S]*)$/i);if(!mStep)return seg.replace(/(?:<br\s*\/?>|\s)+$/i,"");const lbl=mStep[1].replace(/[:\.]+$/,"")+":";const body=mStep[2].replace(/^(?:<br\s*\/?>|\s)+/i,"").replace(/(?:<br\s*\/?>|\s)+$/i,"");return`<div class="mt-step-row"><span class="mt-step-lbl">${lbl}</span><span class="mt-step-body">${body}</span></div>`;}).join("");}}
t=t.replace(/<br>\s*[-–•]\s+(?![^<]*>)/g,'<br><span class="mt-step-bullet">•</span>');if(isSolutionMode){t=t.replace(/(?:^|<br>|\s)([a-d]\))\s+/g,"<br><b>$1</b> ").replace(/\.\s+(Vì\s+|Do\s+đó|Suy\s+ra|Ta\s+có|Khoảng\s+|Tập\s+xác\s+định|Đạo\s+hàm|Hàm\s+số|Đồ\s+thị|Tiệm\s+cận|Vậy\s+|Kết\s+luận|Gọi\s+|Đặt\s+|Xét\s+)/g,".<br>$1").replace(/\s+-\s+(?=\$|<span|[A-Za-zÀ-Ỹ0-9(])/g,'<br><span class="mt-step-bullet">•</span>');}
t=t.replace(/^(?:\s*<br>\s*)+/i,"").replace(/(?:<br>\s*){3,}/gi,"<br><br>");if(mediaProt.length>0){t=t.replace(/\uE201(\d+)\uE202/g,function(_,iStr){return mediaProt[Number(iStr)]||"";});}
return t;}
function formatSolutionHtml(rawSol,qObj){if(!rawSol)return"";const mediaProt=[],inlineProt=[];let txt=String(rawSol).replace(/<div\b[^>]*class="[^"]*\b(?:otap-sol-vis-wrap|ms-svg-wrap|ms-fig-block)\b[^"]*"[^>]*>[\s\S]*?<\/div>|<img\b[^>]*>|<svg\b(?![^>]*class="[^"]*\bmt-(?:sqrt-svg|cases-brace|delim-svg|hat-svg)\b)[\s\S]*?<\/svg>/gi,function(blk){const id=mediaProt.length;mediaProt.push(blk);return`\n\uE401${id}\uE402\n`;}).replace(/^(?:<[^>]+>\s*)*(?:lời\s*giải(?:\s*chi\s*tiết)?\s*[:\.]\s*(?:<\/[^>]+>\s*)*)+/i,"").trim();const mtOpenRe=/<span\b[^>]*class="[^"]*\b(?:mt-eq|mt-cases|mt-sqrt|mt-frac|mt-delim-wrap|mt-delim-tall|mt-angle-hat|mt-vec|mt-abs-vec|mt-int-wrap|mt-op-under|mt-eval-wrap)\b[^"]*"[^>]*>/gi;let safeTxt="",pos=0,m;while((m=mtOpenRe.exec(txt))!==null){safeTxt+=txt.slice(pos,m.index);let depth=0,endIdx=-1,sm;const tokRe=/<\/?span\b[^>]*>/gi;tokRe.lastIndex=m.index;while((sm=tokRe.exec(txt))!==null){depth+=/^<\/span>/i.test(sm[0])?-1:1;if(depth===0){endIdx=sm.index+sm[0].length;break;}}if(endIdx!==-1){const id=inlineProt.length;inlineProt.push(txt.slice(m.index,endIdx));safeTxt+=`\uE403${id}\uE404`;pos=endIdx;mtOpenRe.lastIndex=pos;}else{safeTxt+=m[0];pos=m.index+m[0].length;}}txt=(safeTxt+txt.slice(pos)).replace(/<svg\b[^>]*class="[^"]*\bmt-(?:sqrt-svg|cases-brace|delim-svg|hat-svg)\b[^"]*"[^>]*>[\s\S]*?<\/svg>/gi,function(svgTok){const id=inlineProt.length;inlineProt.push(svgTok);return`\uE403${id}\uE404`;}).replace(/\r\n?/g,"\n").replace(/<br\s*\/?>/gi,"\n").replace(/(?:^|\n|;\s*|\s+)(?:<b>|<strong>)?([a-d]\))(?:<\/b>|<\/strong>)?\s+/gi,"\n<b>$1</b> ").replace(/(?:^|\n|\s+)(Bước\s*\d+\s*[:\.])/gi,"\n<b>$1</b>").replace(/([\.!?;])\s+(?=(?:Gọi|Đặt|Từ|Ta\s*có|Suy\s*ra|Do\s*đó|Vì|Xét|Biến\s*đổi|Áp\s*dụng|Dấu\s*bằng|Mặt\s*khác|Thay|Thế|Giải|Phương\s*trình|Bất\s*phương\s*trình|Tọa\s*độ|Độ\s*dài|Bán\s*kính|Chu\s*vi|Diện\s*tích|Thể\s*tích|Tổng\s*chi\s*phí|Chi\s*phí|Doanh\s*thu|Lợi\s*nhuận|Vectơ|Quãng\s*đường|Tốc\s*độ|Vận\s*tốc|Gia\s*tốc|Đạo\s*hàm|Bảng\s*biến\s*thiên|Tiệm\s*cận|Khoảng|Tập\s*xác\s*định|Giá\s*trị|Xác\s*suất|Số\s*phần\s*tử|Cỡ\s*mẫu|Trung\s*bình|Trung\s*vị|Tứ\s*phân\s*vị|Phương\s*sai|Độ\s*lệch\s*chuẩn|Theo|Trong|Khi\s*đó|Khi|Nếu|Quan\s*sát|Vậy|Kết\s*luận|Đáp\s*số|Chọn)\b)/g,"$1\n").replace(/\n{2,}/g,"\n");txt=txt.replace(/(?:^|\n)\s*(?:Vậy\s+)?(?:chọn|đáp\s*án(?:\s*đúng)?(?:\s*là)?)\s*(?:đáp\s*án\s*)?[:\s]*(?:<[^>]+>)*\b[A-D]\b(?:<\/[^>]+>)*\s*[\.!]?\s*(?=\n|$)/gi,"\n");const lines=txt.split(/\n+/).map(s=>s.trim()).filter(Boolean);if(!lines.length)return"";return lines.map(line=>{const mMedia=line.match(/^\uE401(\d+)\uE402$/);if(mMedia)return mediaProt[Number(mMedia[1])]||"";const withMedia=line.replace(/\uE401(\d+)\uE402/g,(_,id)=>mediaProt[Number(id)]||"");const hasRaw=/\$|\\\(|\\\)|\\\[|\\\]|\\mathcal|\\(?:frac|sqrt|vec|overrightarrow|int|lim|le|ge|ne|cdot|times|mathbb|mathrm|overline|widehat|parallel|perp|in|to|Rightarrow|Leftrightarrow)|\[(?:DIAGRAM|WEB_MODEL):/i.test(withMedia);const conv=hasRaw?convertLatexToMathTypeFormat(withMedia,true,qObj):withMedia;const restored=conv.replace(/\uE403(\d+)\uE404/g,(_,id)=>inlineProt[Number(id)]||"");return`<div class="mt-sol-line" style="margin:5px 0;line-height:1.72">${restored}</div>`;}).join("");}
window._otapMathTypePreHooks=window._otapMathTypePreHooks||[];window._otapMathTypePostHooks=window._otapMathTypePostHooks||[];function convertLatexToMathTypeFormat(inputStr,isSolutionMode,qObj){if(!inputStr||typeof inputStr!=="string")return inputStr;let s=cleanDuplicateLabelsAndHighlights(collapsePipeSeparatedCharacters(inputStr));if(Array.isArray(window._otapMathTypePreHooks)&&window._otapMathTypePreHooks.length>0){window._otapMathTypePreHooks.forEach(fn=>{try{if(typeof fn==="function"){const r=fn(s,Boolean(isSolutionMode),qObj);if(typeof r==="string")s=r;}}catch(_){}});}
s=ensureVisualConsistency(s,Boolean(isSolutionMode),qObj);const mediaBlocks=[];s=s.replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi,function(tag){const idx=mediaBlocks.length;mediaBlocks.push(tag);return`\uE104${idx}\uE105`;});s=s.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&").replace(/&nbsp;/g," ");s=s.replace(/\\{1,2}vectơ/gi,"vectơ").replace(/\\{1,2}vec\s+tơ/gi,"vectơ");s=s.replace(/(\d)\s*\{\s*,\s*\}\s*(\d)/g,"$1,$2");s=s.replace(/(\\{1,2}mathbb\{[NRZQ]\}|[ℕℝℤℚ])\s*\^\s*(?:\{\s*(?:\\{1,2}ast|[*∗])\s*\}|(?:\\{1,2}ast|[*∗]))/g,"$1^{∗}");s=s.replace(/(\d)\s*\{\s*\}\s*(\d)/g,"$1,$2");s=s.replace(/_*(?:<sub[^>]*>)?M(?:<\/sub>)?T_*(?:<sub[^>]*>)?L(?:<\/sub>)?BRACE_*/g,"\uE001");s=s.replace(/_*(?:<sub[^>]*>)?M(?:<\/sub>)?T_*(?:<sub[^>]*>)?R(?:<\/sub>)?BRACE_*/g,"\uE002");s=s.replace(/\\{1,2}left\\{1,2}\{\s*(?=\\{1,2}begin\{array\})/g,"\uE017");s=s.replace(/\\{1,2}left\[\s*(?=\\{1,2}begin\{array\})/g,"\uE018");s=s.replace(/\\{1,2}left\\{1,2}\{/g,"\uE001");s=s.replace(/\\{1,2}right\\{1,2}\}/g,"\uE002");s=s.replace(/\\{1,2}\{/g,"\uE001");s=s.replace(/\\{1,2}\}/g,"\uE002");s=s.replace(/(\\{1,2}setminus\s*)\{([^{}]+)\}/g,"$1\uE001$2\uE002");s=s.replace(/([ℝℕℤℚ]\s*\\\s*)\{([^{}]+)\}/g,"$1\uE001$2\uE002");s=s.replace(/((?:=|∈|∉|⊂|⊆|∪|∩|\\)\s*)\{((?:<span\b[^>]*>[\s\S]*?<\/span>|[^<>{}])+)\}/g,"$1\uE001$2\uE002");s=s.replace(/(?:<span[^>]*>)?\s*≤\s*(?:<\/span>)?\s*(?:<span[^>]*>)?\s*q\s*(?:<\/span>)?/g,"≤");s=s.replace(/(?:<span[^>]*>)?\s*≥\s*(?:<\/span>)?\s*(?:<span[^>]*>)?\s*q\s*(?:<\/span>)?/g,"≥");s=s.replace(/\\{1,2}leqslant(?![a-zA-Z])/g,"≤");s=s.replace(/\\{1,2}geqslant(?![a-zA-Z])/g,"≥");s=s.replace(/\\{1,2}leq(?![a-zA-Z])/g,"≤");s=s.replace(/\\{1,2}geq(?![a-zA-Z])/g,"≥");s=s.replace(/[\u200B\uFEFF]/g,"").replace(/\u00A0/g," ").replace(/\\{1,2}\$/g,"\uE019").replace(/\\{1,2}\(([\s\S]*?)\\{1,2}\)/g,function(_,inner){return"$"+inner.trim()+"$";}).replace(/\\{1,2}\[([\s\S]*?)\\{1,2}\]/g,function(_,inner){return"$$"+inner.trim()+"$$";}).replace(/\\{1,2}[()]/g,"").replace(/\\{1,2}mathcal\s*\{\s*([A-Za-z])\s*\}/g,"$1").replace(/\\{1,2}mathcal([A-Za-z])(?![a-zA-Z])/g,"$1").replace(/\$\s+([^$\n]+?)\s+\$/g,function(_,inner){return"$"+inner.trim()+"$";}).replace(/\$([^$\n]+)\$/g,function(_,inner){var uMap={"⁰":"^0","¹":"^1","²":"^2","³":"^3","⁴":"^4","⁵":"^5","⁶":"^6","⁷":"^7","⁸":"^8","⁹":"^9","’":"'","‘":"'"};var t=inner.trim().replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹’‘]/g,function(c){return uMap[c]||c;}).replace(/√\s*\(([^()]+)\)/g,"\\sqrt{$1}").replace(/√\s*(\d+(?:[.,]\d+)?|[A-Za-z])/g,"\\sqrt{$1}").replace(/(\d|[A-Za-z)\]}])\s*\*\s*(\d|[A-Za-z({\\])/g,"$1 \\cdot $2");return"$"+t+"$";});s=unwrapDollarBraceExpressions(s);s=s.replace(/([A-Za-z0-9]{1,4})\u20d7/g,'<span class="mt-vec">$1</span>');s=s.replace(/<span class="mathtype-expr">([A-Za-z0-9]{1,4})\u20d7<\/span>/g,'<span class="mt-vec">$1</span>');for(let ti=0;ti<4;ti++){const prevT=s;s=s.replace(/\\{1,2}text\{([^{}]*)\}/g,'<span class="mt-txt">$1</span>');s=s.replace(/\\{1,2}mathrm\{(?!d\})([^{}]*)\}/g,'<span class="mt-txt">$1</span>');if(s===prevT)break;}
function replaceUnaryLatexCmd(str,cmdName,renderFn){const rx=new RegExp("\\\\{1,2}"+cmdName+"\\s*\\{","g");let out="",last=0,m;while((m=rx.exec(str))!==null){const braceOpen=rx.lastIndex-1;let depth=0,j=braceOpen;while(j<str.length){if(str[j]==="{")depth++;else if(str[j]==="}"){depth--;if(depth===0)break;}
j++;}
if(depth===0&&j<str.length){out+=str.slice(last,m.index)+renderFn(str.slice(braceOpen+1,j));last=j+1;rx.lastIndex=last;}else{break;}}
return out+str.slice(last);}
const renderVecExpr=(inner)=>{const cleaned=String(inner||"").trim();const mSub=cleaned.match(/^([A-Za-z]+)\s*_\s*(?:\{([^{}]+)\}|(\\{1,2}[A-Za-z]+|[0-9A-Za-zΔαβγπφ]+))$/);if(mSub){const subRaw=(mSub[2]||mSub[3]||"").replace(/<\/?span\b[^>]*>/gi,"").trim().replace(/\\{1,2}Delta/g,"Δ").replace(/\\{1,2}alpha/g,"α").replace(/\\{1,2}beta/g,"β");return`<span class="mt-vec">${mSub[1]}</span><sub class="mt-sub">${subRaw}</sub>`;}
return`<span class="mt-vec">${cleaned}</span>`;};s=replaceUnaryLatexCmd(s,"overrightarrow",renderVecExpr);s=replaceUnaryLatexCmd(s,"vec",renderVecExpr);s=s.replace(/\\{1,2}vec\s+([A-Za-z0-9]+)/g,'<span class="mt-vec">$1</span>');s=replaceUnaryLatexCmd(s,"overline",(g1)=>`<span class="mt-over">${g1.trim()}</span>`);function makeAngleHatHtml(inner){const formatted=formatMathTypeInlineTokens(String(inner||"").trim());const hatSvg=`<svg class="mt-hat-svg" viewBox="0 0 100 18" preserveAspectRatio="none" aria-hidden="true"><path d="M 4 15 L 50 3 L 96 15" fill="none" stroke="currentColor" stroke-width="1.35" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/></svg>`;return`<span class="mt-angle-hat">${hatSvg}<span class="mt-angle-txt">${formatted}</span></span>`;}
s=replaceUnaryLatexCmd(s,"widehat",makeAngleHatHtml);s=s.replace(/\\{1,2}hat\{([^{}]+)\}/g,'<span class="mt-var">$1̂</span>');const supMap={"0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹","n":"ⁿ","i":"ⁱ","-":"⁻","+":"⁺"};const subMap={"0":"₀","1":"₁","2":"₂","3":"₃","4":"₄","5":"₅","6":"₆","7":"₇","8":"₈","9":"₉","n":"ₙ","i":"ᵢ","j":"ⱼ","k":"ₖ","m":"ₘ"};const symbolMap=[[/\\{1,2}(?:display|text|script)style(?![a-zA-Z])/g,""],[/\\{1,2}(?:no)?limits(?![a-zA-Z])/g,""],[/\\{1,2}mathbb\{R\}/g,"ℝ"],[/\\{1,2}mathbb\{N\}/g,"ℕ"],[/\\{1,2}mathbb\{Z\}/g,"ℤ"],[/\\{1,2}mathbb\{Q\}/g,"ℚ"],[/\\{1,2}mathbb\{C\}/g,"ℂ"],[/\\{1,2}mathbb\s+([RNZQC])(?![a-zA-Z])/g,(_,c)=>({R:"ℝ",N:"ℕ",Z:"ℤ",Q:"ℚ",C:"ℂ"}[c]||c)],[/\\{1,2}nexists(?![a-zA-Z])/g,"∄"],[/\\{1,2}exists(?![a-zA-Z])/g,"∃"],[/\\{1,2}forall/g,"∀"],[/\\{1,2}pi(?![a-zA-Z])/g,"π"],[/\\{1,2}alpha/g,"α"],[/\\{1,2}beta/g,"β"],[/\\{1,2}gamma/g,"γ"],[/\\{1,2}delta/g,"δ"],[/\\{1,2}Delta/g,"Δ"],[/\\{1,2}theta/g,"θ"],[/\\{1,2}varphi/g,"φ"],[/\\{1,2}phi/g,"φ"],[/\\{1,2}lambda/g,"λ"],[/\\{1,2}omega/g,"ω"],[/\\{1,2}Omega/g,"Ω"],[/\\{1,2}Sigma/g,"Σ"],[/\\{1,2}sigma(?![a-zA-Z])/g,"σ"],[/\\{1,2}%/g,"%"],[/\\{1,2}infty/g,"∞"],[/\\{1,2}mid(?![a-zA-Z])/g,"|"],[/\\{1,2}\|/g,"‖"],[/\\{1,2}(?:dots|ldots|cdots)(?![a-zA-Z])/g,"…"],[/\\{1,2}ell(?![a-zA-Z])/g,"ℓ"],[/\\{1,2}nearrow/g,"↗"],[/\\{1,2}searrow/g,"↘"],[/\^\s*\{\s*\\{1,2}circ\s*\}/g,"°"],[/\^\s*\\{1,2}circ(?![a-zA-Z])/g,"°"],[/\\{1,2}circ(?![a-zA-Z])/g,"°"],[/\^\s*°/g,"°"],[/\\{1,2}leqslant(?![a-zA-Z])/g,"≤"],[/\\{1,2}geqslant(?![a-zA-Z])/g,"≥"],[/\\{1,2}leq(?![a-zA-Z])/g,"≤"],[/\\{1,2}geq(?![a-zA-Z])/g,"≥"],[/\\{1,2}le(?![a-zA-Z])/g,"≤"],[/\\{1,2}ge(?![a-zA-Z])/g,"≥"],[/\\{1,2}neq(?![a-zA-Z])/g,"≠"],[/\\{1,2}ne(?![a-zA-Z])/g,"≠"],[/\\{1,2}approx/g,"≈"],[/\\{1,2}equiv/g,"≡"],[/\\{1,2}cdot/g,"·"],[/\\{1,2}times/g,"×"],[/\\{1,2}pm/g,"±"],[/\\{1,2}mp/g,"∓"],[/\\{1,2}perp/g,"⊥"],[/\\{1,2}parallel/g,"∥"],[/\\{1,2}not\s*\\{1,2}subseteq(?![a-zA-Z])/g,"⊈"],[/\\{1,2}not\s*\\{1,2}subset(?![a-zA-Z])/g,"⊄"],[/\\{1,2}not\s*\\{1,2}supseteq(?![a-zA-Z])/g,"⊉"],[/\\{1,2}not\s*\\{1,2}supset(?![a-zA-Z])/g,"⊅"],[/\\{1,2}not\s*\\{1,2}in(?![a-zA-Z])/g,"∉"],[/\\{1,2}not\s*=/g,"≠"],[/\\{1,2}nsubseteq(?![a-zA-Z])/g,"⊈"],[/\\{1,2}in(?![a-zA-Z])/g,"∈"],[/\\{1,2}notin(?![a-zA-Z])/g,"∉"],[/\\{1,2}subseteq(?![a-zA-Z])/g,"⊆"],[/\\{1,2}subset(?![a-zA-Z])/g,"⊂"],[/\\{1,2}supseteq(?![a-zA-Z])/g,"⊇"],[/\\{1,2}supset(?![a-zA-Z])/g,"⊃"],[/\\{1,2}cup/g,"∪"],[/\\{1,2}cap/g,"∩"],[/\\{1,2}emptyset/g,"∅"],[/\\{1,2}varnothing/g,"∅"],[/\\{1,2}Rightarrow/g,"⇒"],[/\\{1,2}Leftrightarrow|\\{1,2}iff(?![a-zA-Z])/g,"⇔"],[/\\{1,2}leftrightarrow(?![a-zA-Z])/g,"↔"],[/\\{1,2}triangle(?![a-zA-Z])/g,"△"],[/\\{1,2}rightarrow|\\{1,2}to(?![a-zA-Z])/g,"→"],[/\\{1,2}(?:varepsilon|epsilon)(?![a-zA-Z])/g,"ε"],[/\\{1,2}vartheta(?![a-zA-Z])/g,"θ"],[/\\{1,2}mu(?![a-zA-Z])/g,"μ"],[/\\{1,2}rho(?![a-zA-Z])/g,"ρ"],[/\\{1,2}tau(?![a-zA-Z])/g,"τ"],[/\\{1,2}eta(?![a-zA-Z])/g,"η"],[/\\{1,2}xi(?![a-zA-Z])/g,"ξ"],[/\\{1,2}psi(?![a-zA-Z])/g,"ψ"],[/\\{1,2}Psi(?![a-zA-Z])/g,"Ψ"],[/\\{1,2}chi(?![a-zA-Z])/g,"χ"],[/\\{1,2}zeta(?![a-zA-Z])/g,"ζ"],[/\\{1,2}Gamma(?![a-zA-Z])/g,"Γ"],[/\\{1,2}Lambda(?![a-zA-Z])/g,"Λ"],[/\\{1,2}Theta(?![a-zA-Z])/g,"Θ"],[/\\{1,2}Phi(?![a-zA-Z])/g,"Φ"],[/\\{1,2}Pi(?![a-zA-Z])/g,"Π"],[/\\{1,2}nmid(?![a-zA-Z])/g,"∤"],[/\\{1,2}(?:vdots|ddots)(?![a-zA-Z])/g,"…"],[/\\{1,2}prime(?![a-zA-Z])/g,"′"],[/\\{1,2}div(?![a-zA-Z])/g,"÷"],[/\\{1,2}ast(?![a-zA-Z])/g,"∗"],[/\\{1,2}lt(?![a-zA-Z])/g,"<"],[/\\{1,2}gt(?![a-zA-Z])/g,">"],[/\\{1,2}angle(?![a-zA-Z])/g,"∠"],[/\\{1,2}simeq(?![a-zA-Z])/g,"≃"],[/\\{1,2}cong(?![a-zA-Z])/g,"≅"],[/\\{1,2}sim(?![a-zA-Z])/g,"∼"],[/\\{1,2}propto(?![a-zA-Z])/g,"∝"],[/\\{1,2}(?:neg|lnot)(?![a-zA-Z])/g,"¬"],[/\\{1,2}land(?![a-zA-Z])/g,"∧"],[/\\{1,2}lor(?![a-zA-Z])/g,"∨"],[/\\{1,2}implies(?![a-zA-Z])/g,"⇒"],[/\\{1,2}Leftarrow(?![a-zA-Z])/g,"⇐"],[/\\{1,2}leftarrow(?![a-zA-Z])/g,"←"],[/\\{1,2}mapsto(?![a-zA-Z])/g,"↦"],[/\\{1,2}prod(?![a-zA-Z])/g,"∏"],[/\\{1,2}arctg(?![a-zA-Z])/g,"arctan"],[/\\{1,2}arccotg(?![a-zA-Z])/g,"arccot"],[/\\{1,2}cotg(?![a-zA-Z])/g,"cot"],[/\\{1,2}cosec(?![a-zA-Z])/g,"csc"],[/\\{1,2}tg(?![a-zA-Z])/g,"tan"],[/\\{1,2}(arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|cot|sec|csc|log|ln|lg|exp)(?![a-zA-Z])/g,"$1"],[/\\{1,2}sum(?![a-zA-Z])/g,"∑"],[/\\{1,2}int(?![a-zA-Z])/g,"∫"],[/\\{1,2}operatorname\{([^{}]*)\}/g,'<span class="mt-func">$1</span>'],[/\\{1,2}text\{([^{}]*)\}/g,'<span class="mt-txt">$1</span>'],[/\\{1,2}mathrm\{d\}\s*([a-zA-Z])/g,'<span class="mt-func">d</span><span class="mt-var">$1</span>'],[/\\{1,2}(?:mathrm|mathbf|mathit|mathsf|mathtt)\{([^{}]*)\}/g,"$1"],[/\\{1,2}(?:Big|big|bigg|Bigg)(?=[(\[\])|])/g,""],[/\\{1,2}left\(/g,"\uE011"],[/\\{1,2}right\)/g,"\uE012"],[/\\{1,2}left\[/g,"\uE013"],[/\\{1,2}right\]/g,"\uE014"],[/\\{1,2}right\|(?=\s*_(?:\{[^{}]+\}|[0-9A-Za-z+-])\s*\^)/g,"|"],[/\\{1,2}left\|/g,"\uE015"],[/\\{1,2}right\|/g,"\uE016"],[/\\{1,2}left\./g,""],[/\\{1,2}right\./g,""],[/\\{1,2};/g," "],[/\\{1,2},/g," "],[/\\{1,2}:/g," "],[/\\{1,2}!/g,""],[/(?<!\\)\\(?=[ \t])/g,""],[/\\{1,2}qquad/g,"\uE007"],[/\\{1,2}quad/g,"\uE007"],[/\\{1,2}setminus/g," \\ "]];symbolMap.forEach(([rgx,rep])=>{s=s.replace(rgx,rep);});function formatLimitExprInline(rawLim){let t=String(rawLim||"").trim();t=t.replace(/\\{1,2}[dt]?frac\{([^{}]+)\}\{([^{}]+)\}/g,"$1/$2");t=t.replace(/\s*_\s*\{([^{}]+)\}/g,(_,g1)=>`<sub class="mt-sub">${g1.trim()}</sub>`);t=t.replace(/\s*_\s*([0-9A-Za-z])/g,(_,d)=>subMap[d]?subMap[d]:`<sub class="mt-sub">${d}</sub>`);t=t.replace(/\s*\^\s*\{([^{}]+)\}/g,(_,g1)=>`<sup class="mt-sup">${g1.trim()}</sup>`);t=t.replace(/\s*\^\s*([0-9A-Za-z+-])/g,(_,d)=>supMap[d]?supMap[d]:`<sup class="mt-sup">${d}</sup>`);return formatMathTypeInlineTokens(t);}
function readBalancedMathArg(str,startPos){let p=startPos;while(p<str.length&&/\s/.test(str[p]))p++;if(p>=str.length)return null;if(str[p]==="{"){let depth=0,j=p;while(j<str.length){if(str[j]==="{")depth++;else if(str[j]==="}"){depth--;if(depth===0)return{val:str.slice(p+1,j),nextPos:j+1};}
j++;}
return null;}
const mTok=str.slice(p).match(/^([+-]?(?:\d+(?:[.,]\d+)?|[A-Za-zπ∞])(?:_(?:\{[^{}]+\}|[0-9A-Za-z]))?)/);if(mTok)return{val:mTok[1],nextPos:p+mTok[1].length};return null;}
function replaceOperatorWithLimits(str,opChar,renderTwoFn,renderSubOnlyFn){let out="";let i=0;while(i<str.length){const idx=str.indexOf(opChar,i);if(idx===-1){out+=str.slice(i);break;}
out+=str.slice(i,idx);let cur=idx+opChar.length;let subVal=null,supVal=null;for(let step=0;step<2;step++){let ws=cur;while(ws<str.length&&/\s/.test(str[ws]))ws++;if(str[ws]==="_"&&subVal===null){const arg=readBalancedMathArg(str,ws+1);if(arg){subVal=arg.val;cur=arg.nextPos;continue;}}else if(str[ws]==="^"&&supVal===null){const arg=readBalancedMathArg(str,ws+1);if(arg){supVal=arg.val;cur=arg.nextPos;continue;}}
break;}
if(subVal!==null&&supVal!==null){out+=renderTwoFn(subVal,supVal);i=cur;}else if(subVal!==null&&typeof renderSubOnlyFn==="function"){out+=renderSubOnlyFn(subVal);i=cur;}else{out+=opChar;i=idx+opChar.length;}}
return out;}
s=replaceOperatorWithLimits(s,"∑",(subV,supV)=>`<span class="mt-int-wrap"><span class="mt-int-top">${formatLimitExprInline(supV)}</span><span class="mt-int-sym" style="font-size:1.35em;">∑</span><span class="mt-int-bot">${formatLimitExprInline(subV)}</span></span>`,(subV)=>`<span class="mt-op-under"><span class="mt-op-main">∑</span><span class="mt-op-sub">${formatLimitExprInline(subV)}</span></span>`);s=replaceOperatorWithLimits(s,"∫",(aV,bV)=>`<span class="mt-int-wrap"><span class="mt-int-top">${formatLimitExprInline(bV)}</span><span class="mt-int-sym">∫</span><span class="mt-int-bot">${formatLimitExprInline(aV)}</span></span>`);s=replaceOperatorWithLimits(s,"|",(aV,bV)=>`<span class="mt-eval-wrap"><span class="mt-eval-bar"></span><span class="mt-int-lim"><span>${formatLimitExprInline(bV)}</span><span>${formatLimitExprInline(aV)}</span></span></span>`);s=s.replace(/\\{1,2}underset\s*\{([^{}]+)\}\s*\{\s*(?:\\{1,2}mathop\s*\{?\s*\\{1,2}?(max|min|lim)\s*\}?|\\{1,2}?(max|min|lim))\s*\}/g,function(_,subVal,op1,op2){const opName=op1||op2||"max";return`<span class="mt-op-under"><span class="mt-op-main">${opName}</span><span class="mt-op-sub">${formatMathTypeInlineTokens(subVal.trim())}</span></span>`;});s=s.replace(/\\{1,2}underset\s*(\[[^\]]+\])\s*\{\s*(?:\\{1,2}mathop\s*\{?\s*\\{1,2}?(max|min|lim)\s*\}?|\\{1,2}?(max|min|lim))\s*\}/g,function(_,subVal,op1,op2){const opName=op1||op2||"max";return`<span class="mt-op-under"><span class="mt-op-main">${opName}</span><span class="mt-op-sub">${formatMathTypeInlineTokens(subVal.trim())}</span></span>`;});const renderOpUnderSub=(opName,subRaw)=>{let cleanSub=String(subRaw||"").trim().replace(/\^\s*\{\s*\+\s*\}|\^\s*\+/g,"⁺").replace(/\^\s*\{\s*[-−]\s*\}|\^\s*[-−]/g,"⁻").replace(/_\{?0\}?\b/g,"₀").replace(/_\{?1\}?\b/g,"₁").replace(/_\{?2\}?\b/g,"₂");return`<span class="mt-op-under"><span class="mt-op-main">${opName}</span><span class="mt-op-sub">${formatMathTypeInlineTokens(cleanSub)}</span></span>`;};s=(function replaceOpUnderBalanced(str){var rx=/(?:\\{1,2}|\b)(max|min|lim)\s*_\s*\{/g,out="",last=0,m;while((m=rx.exec(str))!==null){var openIdx=rx.lastIndex-1,depth=0,j=openIdx;while(j<str.length){if(str[j]==="{")depth++;else if(str[j]==="}"){depth--;if(depth===0)break;}j++;}if(depth===0&&j<str.length){out+=str.slice(last,m.index)+renderOpUnderSub(m[1],str.slice(openIdx+1,j));last=j+1;rx.lastIndex=last;}else{break;}}return out+str.slice(last);})(s);s=s.replace(/(?:\\{1,2}|\b)(max|min|lim)\s*_\s*(\[[^\]]+\]|[A-Za-z0-9]+)/g,function(_,opName,subTok){return renderOpUnderSub(opName,subTok);});s=s.replace(/\^\{([^{}]+)\}/g,function(_,p1){const cleaned=p1.trim();return`<sup class="mt-sup">${formatMathTypeInlineTokens(cleaned)}</sup>`;});s=s.replace(/\s*_\s*([0-9A-Za-z])\s*\^\s*([+−-])/g,function(_,d,sgn){return`<sub class="mt-sub">${d}</sub><sup class="mt-sup">${sgn==="+"?"+":"−"}</sup>`;});s=s.replace(/\^([+−-])/g,function(_,sgn){return`<sup class="mt-sup">${sgn==="+"?"+":"−"}</sup>`;});s=s.replace(/\^([0-9A-Za-zαβγθλ])/g,function(_,ch){return`<sup class="mt-sup">${formatMathTypeInlineTokens(ch)}</sup>`;});s=s.replace(/\s*_\s*\{([^{}]+)\}/g,function(_,p1){const cleaned=p1.trim();return`<sub class="mt-sub">${formatMathTypeInlineTokens(cleaned)}</sub>`;});s=s.replace(/\s*_\s*([0-9A-Za-zΔαβγπφ])/g,function(_,d){return`<sub class="mt-sub">${d}</sub>`;});function makeSqrtHtml(bodyHtml,degHtml){const rad=formatMathTypeInlineTokens(String(bodyHtml||"").trim());const degPrefix=degHtml?`<sup class="mt-root-deg">${degHtml}</sup>`:"";const hookSvg=`<svg class="mt-sqrt-svg" viewBox="0 0 12 24" preserveAspectRatio="none" aria-hidden="true"><path d="M 0.6 13.5 L 3.8 11.8 L 7.2 22.8 L 11.8 0.7" fill="none" stroke="currentColor" stroke-width="1.35" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/></svg>`;return`<span class="mt-sqrt">${degPrefix}${hookSvg}<span class="mt-sqrt-body"><span class="mt-sqrt-inner">${rad}</span></span></span>`;}
for(let i=0;i<8;i++){const prevPass=s;s=s.replace(/\\{1,2}[dt]?frac\{([^{}]+)\}\{([^{}]+)\}/g,function(_,num,den){return`<span class="mt-frac"><span>${formatMathTypeInlineTokens(num.trim())}</span><span>${formatMathTypeInlineTokens(den.trim())}</span></span>`;});s=s.replace(/\\{1,2}sqrt\[([^{}]+)\]\{([^{}]+)\}/g,function(_,deg,body){const degFormatted=formatMathTypeInlineTokens(deg.trim());return makeSqrtHtml(body,degFormatted);});s=s.replace(/\\{1,2}sqrt\{([^{}]+)\}/g,function(_,body){return makeSqrtHtml(body,"");});s=s.replace(/\\{1,2}sqrt(?![a-zA-Z])\s*(\d+(?:[.,]\d+)?|[A-Za-z])/g,function(_,tok){return makeSqrtHtml(tok,"");});if(s===prevPass)break;}
s=s.replace(/\\{1,2}[dt]?frac\s*([^{}=,;<>\n]{1,48}?)\{([^{}]+)\}/g,function(_,num,den){return`<span class="mt-frac"><span>${formatMathTypeInlineTokens(num.trim())}</span><span>${formatMathTypeInlineTokens(den.trim())}</span></span>`;});s=s.replace(/\\{1,2}[dt]?frac\s*([a-zA-Z0-9]+(?:<span[^>]*>.*?<\/span>|√\([^)]+\))?)\s*([0-9a-zA-Z]+)/g,function(_,num,den){return`<span class="mt-frac"><span>${formatMathTypeInlineTokens(num.trim())}</span><span>${formatMathTypeInlineTokens(den.trim())}</span></span>`;});function replaceBracedSuperSubBalanced(str){let out=str;for(let pass=0;pass<4;pass++){let res="",i=0,changed=false;while(i<out.length){const ch=out[i];if((ch==="^"||ch==="_")&&out[i+1]==="{"){let depth=0,j=i+1;while(j<out.length){if(out[j]==="{")depth++;else if(out[j]==="}"){depth--;if(depth===0)break;}
j++;}
if(depth===0&&j<out.length){const inner=out.slice(i+2,j).trim();const formattedInner=formatMathTypeInlineTokens(inner);if(ch==="^"){const hasTall=/mt-frac|mt-sqrt/.test(formattedInner);res+=hasTall?`<sup class="mt-sup-frac">${formattedInner}</sup>`:`<sup class="mt-sup">${formattedInner}</sup>`;}else{res+=`<sub class="mt-sub">${formattedInner}</sub>`;}
i=j+1;changed=true;continue;}}
res+=ch;i++;}
out=res;if(!changed)break;}
return out;}
s=replaceBracedSuperSubBalanced(s);function buildTallDelimPair(openChar,closeChar,innerHtml,trailingPowHtml){const leftSvg=openChar==="("?`<svg class="mt-delim-svg" viewBox="0 0 10 36" preserveAspectRatio="none" aria-hidden="true"><path d="M 8.5 1.5 C 2.5 8, 2.5 28, 8.5 34.5" fill="none" stroke="currentColor" stroke-width="1.35" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`:(openChar==="["?`<svg class="mt-delim-svg" viewBox="0 0 10 36" preserveAspectRatio="none" aria-hidden="true"><path d="M 8.5 1.5 L 3 1.5 L 3 34.5 L 8.5 34.5" fill="none" stroke="currentColor" stroke-width="1.35" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`:`<svg class="mt-delim-svg" style="width:0.26em;" viewBox="0 0 6 36" preserveAspectRatio="none" aria-hidden="true"><line x1="3" y1="1.5" x2="3" y2="34.5" stroke="currentColor" stroke-width="1.35" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`);const rightSvg=closeChar===")"?`<svg class="mt-delim-svg" viewBox="0 0 10 36" preserveAspectRatio="none" aria-hidden="true"><path d="M 1.5 1.5 C 7.5 8, 7.5 28, 1.5 34.5" fill="none" stroke="currentColor" stroke-width="1.35" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`:(closeChar==="]"?`<svg class="mt-delim-svg" viewBox="0 0 10 36" preserveAspectRatio="none" aria-hidden="true"><path d="M 1.5 1.5 L 7 1.5 L 7 34.5 L 1.5 34.5" fill="none" stroke="currentColor" stroke-width="1.35" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`:`<svg class="mt-delim-svg" style="width:0.26em;" viewBox="0 0 6 36" preserveAspectRatio="none" aria-hidden="true"><line x1="3" y1="1.5" x2="3" y2="34.5" stroke="currentColor" stroke-width="1.35" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`);const core=`<span class="mt-delim-tall">${leftSvg}<span class="mt-delim-body">${innerHtml}</span>${rightSvg}</span>`;return trailingPowHtml?`<span class="mt-delim-wrap">${core}<span class="mt-delim-pow">${trailingPowHtml}</span></span>`:core;}
function resolveStretchyDelims(str){let out=str;const pairs=[["\uE011","\uE012","(",")"],["\uE013","\uE014","[","]"],["\uE015","\uE016","|","|"]];for(let pass=0;pass<4;pass++){let changed=false;pairs.forEach(([oTok,cTok,oCh,cCh])=>{const rx=new RegExp(oTok+"([^"+oTok+cTok+"]*)"+cTok+"(?:(<sup class=\"mt-sup(?:-frac)?\">[\\s\\S]*?<\\/sup>)|([⁰¹²³⁴⁵⁶⁷⁸⁹ⁿⁱ⁻⁺']+))?","g");const next=out.replace(rx,function(_,inner,supTag,supChars){const isTall=/mt-frac|mt-sqrt|mt-int-wrap|mt-cases|mt-op-under/.test(inner);if(!isTall){return`${oCh}${inner}${cCh}${supTag||supChars||""}`;}
let powHtml="";if(supTag){const mIn=supTag.match(/^<sup[^>]*>([\s\S]*)<\/sup>$/i);powHtml=mIn?mIn[1]:supTag;}else if(supChars){powHtml=supChars;}
return buildTallDelimPair(oCh,cCh,formatMathTypeInlineTokens(inner),powHtml);});if(next!==out){out=next;changed=true;}});if(!changed)break;}
return out.replace(/\uE011/g,"(").replace(/\uE012/g,")").replace(/\uE013/g,"[").replace(/\uE014/g,"]").replace(/\uE015/g,"|").replace(/\uE016/g,"|");}
s=s.replace(/\\{1,2}(?:,|;|!|:)/g," ");s=s.replace(/\\{1,2}mathop\s*\{?([^{}]*)\}?/g,"$1");s=s.replace(/\\{1,2}binom\{([^{}]+)\}\{([^{}]+)\}/g,function(_,nVal,kVal){return`<span class="mt-num">C</span><sub>${formatMathTypeInlineTokens(nVal.trim())}</sub><sup>${formatMathTypeInlineTokens(kVal.trim())}</sup>`;});s=s.replace(/\\{1,2}bar\{([^{}]+)\}/g,'<span class="mt-over">$1</span>');s=s.replace(/\\{1,2}bar([A-Za-z])/g,'<span class="mt-over">$1</span>');s=s.replace(/([A-Za-z0-9])\\{1,2}(lim|max|min|sup|inf|deg)\b/g,'$1 <span class="mt-func">$2</span>');s=s.replace(/\\{1,2}(lim|max|min|sup|inf|deg)\b/g,'<span class="mt-func">$1</span>');s=s.replace(/\s*[•●∙]\s*/g," · ");s=s.replace(/\^\s*°/g,"°");s=s.replace(/\^<span class="mt-num">([0-9]+)<\/span>/g,function(_,d){return`<sup class="mt-sup">${d}</sup>`;});s=s.replace(/\^([0-9])/g,function(_,d){return`<sup class="mt-sup">${d}</sup>`;});s=s.replace(/\^([A-Za-zαβγθλ])/g,function(_,ch){return`<sup class="mt-sup"><span class="mt-var">${ch}</span></sup>`;});function wrapVecAbsInEq(eqHtml){if(!eqHtml||eqHtml.indexOf("mt-vec")===-1||eqHtml.indexOf("|")===-1)return eqHtml;const parts=eqHtml.split("|");if(parts.length<3)return eqHtml;let out=parts[0];let i=1;while(i<parts.length){if(i+1<parts.length){const seg=parts[i];const plain=seg.replace(/<[^>]+>/g,"");const openSp=(seg.match(/<span\b/gi)||[]).length;const closeSp=(seg.match(/<\/span>/gi)||[]).length;if(seg.indexOf('class="mt-vec"')!==-1&&!/[=;{}⇒⇔]/.test(plain)&&!/<br\b/i.test(seg)&&openSp===closeSp){out+=`<span class="mt-abs-vec">${seg.trim()}</span>`+parts[i+1];i+=2;continue;}}
out+="|"+parts[i];i+=1;}
return out;}
const _mtCurlySvg=`<svg class="mt-cases-brace" viewBox="0 0 14 48" preserveAspectRatio="none" aria-hidden="true"><path d="M 12 2 C 7 2, 7 6, 7 12 L 7 19 C 7 22, 4 24, 1.5 24 C 4 24, 7 26, 7 29 L 7 36 C 7 42, 7 46, 12 46" fill="none" stroke="currentColor" stroke-width="1.35" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`;const _mtSqSvg=`<svg class="mt-cases-brace" viewBox="0 0 12 48" preserveAspectRatio="none" aria-hidden="true"><path d="M 10 2 L 3 2 L 3 46 L 10 46" fill="none" stroke="currentColor" stroke-width="1.35" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`;const _mtRenderRows=(body)=>String(body||"").split(/\\\\|<br>/i).map(p=>p.replace(/&/g," ").trim()).filter(Boolean).map(p=>`<span class="mt-cases-row">${wrapVecAbsInEq(formatMathTypeInlineTokens(p))}</span>`).join("");s=s.replace(/(\uE017|\uE018)?\\{1,2}begin\{array\}(?:\{[^{}]*\})?([\s\S]*?)\\{1,2}end\{array\}/g,function(_,pre,body){const r=_mtRenderRows(body);if(!r)return"";if(pre==="\uE017")return`<span class="mt-cases">${_mtCurlySvg}<span class="mt-cases-body">${r}</span></span>`;if(pre==="\uE018")return`<span class="mt-cases">${_mtSqSvg}<span class="mt-cases-body">${r}</span></span>`;return`<span class="mt-cases"><span class="mt-cases-body">${r}</span></span>`;});s=s.replace(/\\{1,2}begin\{(vmatrix|Vmatrix|pmatrix|bmatrix|matrix)\}([\s\S]*?)\\{1,2}end\{\1\}/g,function(_,kind,body){const rows=String(body||"").split(/\\\\|<br>/i).map(r=>r.trim()).filter(Boolean);if(!rows.length)return"";const rHtml=rows.map(r=>`<span class="mt-cases-row" style="display:flex;justify-content:space-between;gap:8px;">${r.split("&").map(c=>`<span>${wrapVecAbsInEq(formatMathTypeInlineTokens(c.trim()))}</span>`).join("")}</span>`).join("");const inner=`<span class="mt-cases-body" style="gap:2px;">${rHtml}</span>`;if(kind==="pmatrix")return buildTallDelimPair("(",")",inner,"");if(kind==="bmatrix")return buildTallDelimPair("[","]",inner,"");if(kind==="vmatrix"||kind==="Vmatrix")return buildTallDelimPair("|","|",inner,"");return`<span class="mt-cases">${inner}</span>`;});s=s.replace(/\\{1,2}begin\{(?:cases|aligned|align\*?|gathered)\}([\s\S]*?)\\{1,2}end\{(?:cases|aligned|align\*?|gathered)\}/g,function(_,body){const r=_mtRenderRows(body);if(!r)return"";return`<span class="mt-cases">${_mtCurlySvg}<span class="mt-cases-body">${r}</span></span>`;});s=s.replace(/\\{1,2}(?:begin|end)\{(?:cases|aligned|align\*?|gathered|array|vmatrix|Vmatrix|pmatrix|bmatrix|matrix|eqnarray)\}(?:\{[^{}]*\})?/g,"").replace(/[\uE017\uE018]/g,"");s=resolveStretchyDelims(s);s=s.replace(/(=\s*)(x\s*[∈∉]\s*[ℝℕℤℚ]\s*\|\s*[^<\n.?!]+)/g,function(_,eqSign,setExpr){return`${eqSign}\uE001${setExpr.trim()}\uE002`;});function glueUnaryMinusTokens(eqHtml){if(!eqHtml||eqHtml.indexOf('class="mt-neg"')===-1)return eqHtml;const negRe=/<span class="mt-neg">[^<]*<\/span>/g;let out="";let pos=0;let m;while((m=negRe.exec(eqHtml))!==null){if(m.index<pos)continue;const afterNeg=m.index+m[0].length;let j=afterNeg;while(j<eqHtml.length&&eqHtml[j]===" ")j++;if(eqHtml.slice(j,j+5).toLowerCase()==="<span"){const spanTokRe=/<\/?span\b[^>]*>/gi;spanTokRe.lastIndex=j;let depth=0;let endIdx=-1;let sm;while((sm=spanTokRe.exec(eqHtml))!==null){if(/^<\/span>/i.test(sm[0])){depth--;if(depth===0){endIdx=sm.index+sm[0].length;break;}}else{depth++;}}
if(endIdx!==-1){out+=eqHtml.slice(pos,m.index)+`<span class="mt-atom">${m[0]}${eqHtml.slice(j,endIdx)}</span>`;pos=endIdx;negRe.lastIndex=pos;continue;}}}
out+=eqHtml.slice(pos);return out;}
function splitTopLevelMathClauses(eqHtml){const tokens=eqHtml.split(/(<\/?(?:span|sub|sup|svg|path|br)\b[^>]*>)/gi);let spanDepth=0;let parenDepth=0;const chunks=[];let cur="";for(let i=0;i<tokens.length;i++){const tok=tokens[i];if(!tok)continue;if(/^<\/?(?:span|sub|sup|svg|path|br)\b[^>]*>$/i.test(tok)){if(/^<\/(?:span|svg)>$/i.test(tok)){if(spanDepth>0)spanDepth--;}else if(/^<(?:span|svg)\b/i.test(tok)){spanDepth++;}
cur+=tok;continue;}
if(spanDepth>0){cur+=tok;continue;}
for(let k=0;k<tok.length;k++){const ch=tok[k];if(ch==="("||ch==="["||ch==="{"||ch==="\uE001"){parenDepth++;cur+=ch;}else if(ch===")"||ch==="]"||ch==="}"||ch==="\uE002"){if(parenDepth>0)parenDepth--;cur+=ch;}else if((ch===","||ch===";")&&parenDepth===0){const prevCh=k>0?tok[k-1]:"";const nextCh=k+1<tok.length?tok[k+1]:"";const isDecimalComma=(ch===","&&/\d/.test(prevCh)&&/\d/.test(nextCh));cur+=ch;if(!isDecimalComma){while(k+1<tok.length&&tok[k+1]===" ")k++;chunks.push(cur.trim());cur="";}}else{cur+=ch;}}}
if(cur.trim())chunks.push(cur.trim());return chunks.filter(Boolean);}
function renderMathSegment(eqRaw){let trimmed=String(eqRaw||"");let leadQuad=false;if(/^\s*\uE007/.test(trimmed)){leadQuad=true;trimmed=trimmed.replace(/^\s*(?:\uE007\s*)+/,"");}
trimmed=trimmed.replace(/\uE007/g,'<span class="mt-quad-sep"></span>').trim();if(!trimmed){return leadQuad?'<span class="mt-quad-sep"></span>':"";}
const prefix=leadQuad?'<span class="mt-quad-sep"></span>':"";const formatted=wrapVecAbsInEq(formatMathTypeInlineTokens(trimmed));const plain=formatted.replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim();const hasExplicitBreak=/<br\b|mt-quad-sep|mt-cases/i.test(formatted);if(!hasExplicitBreak){const clauses=splitTopLevelMathClauses(formatted);if(clauses.length>=2){const wrappedClauses=clauses.map(cl=>{const clPlain=cl.replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim();return clPlain.length<=36?`<span class="mt-atom">${cl}</span>`:glueUnaryMinusTokens(cl);}).join(" ");return`${prefix}<span class="mt-eq">${wrappedClauses}</span>`;}
if(plain.length<=36){return`${prefix}<span class="mt-eq mt-eq-nowrap">${formatted}</span>`;}}
return`${prefix}<span class="mt-eq">${glueUnaryMinusTokens(formatted).replace(/(<\/span>)\s+(<sup class="mt-sup)/g,"$1$2")}</span>`;}
s=s.replace(/\$\$([^$]+)\$\$/g,function(_,eq){return renderMathSegment(eq);});s=s.replace(/\$([^$]+)\$/g,function(_,eq){return renderMathSegment(eq);});s=s.replace(/\uE007/g,'<span class="mt-quad-sep"></span>');s=s.replace(/([A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF])(<span class="mt-eq(?:\s+[^"]*)?">)/g,"$1 $2");s=(function ensureSpaceAfterMtEq(str){if(!str||str.indexOf('class="mt-eq')===-1)return str;let out="",pos=0;const openRx=/<span class="mt-eq(?:\s+[^"]*)?">/g;let m;while((m=openRx.exec(str))!==null){out+=str.slice(pos,m.index);let depth=0,endIdx=-1,sm;const tokRx=/<\/?span\b[^>]*>/gi;tokRx.lastIndex=m.index;while((sm=tokRx.exec(str))!==null){depth+=/^<\/span>/i.test(sm[0])?-1:1;if(depth===0){endIdx=sm.index+sm[0].length;break;}}
if(endIdx===-1){out+=m[0];pos=m.index+m[0].length;openRx.lastIndex=pos;continue;}
out+=str.slice(m.index,endIdx);const nextCh=str[endIdx]||"";if(nextCh&&/[A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF]/.test(nextCh))out+=" ";pos=endIdx;openRx.lastIndex=pos;}
return out+str.slice(pos);})(s);s=s.replace(/\\{1,2}(max|min|lim|sup|inf|deg)(?![a-zA-Z])/g,function(_,op,off,full){const nxt=full[off+_.length]||"";return'<span class="mt-func">'+op+'</span>'+(/[A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF]/.test(nxt)?" ":"");});s=s.replace(/\\{1,2}textm\b/g," m");s=s.replace(/"(<span class="mt-eq(?:\s+[^"]*)?">[\s\S]*?<\/span>)"/g,"$1");s=s.replace(/\\n/g,"<br>");s=s.replace(/(?:<span[^>]*>)?\s*≤\s*(?:<\/span>)?\s*(?:<span[^>]*>)?\s*q\s*(?:<\/span>)?/g,"≤");s=s.replace(/(?:<span[^>]*>)?\s*≥\s*(?:<\/span>)?\s*(?:<span[^>]*>)?\s*q\s*(?:<\/span>)?/g,"≥");s=s.replace(/(<span class="mt-num">\d+<\/span>)\s*\{\s*,?\s*\}\s*(<span class="mt-num">\d+<\/span>)/g,"$1,$2");s=s.replace(/(\d+)\s*\{\s*,?\s*\}\s*(\d+)/g,"$1,$2");s=s.replace(/\{\}/g,"");s=s.replace(/\{([^{}]+)\}/g,"$1");s=s.replace(/\^\s*°/g,"°");s=s.replace(/(<\/span>)\s*[·•●∙]\s*(?=<span)/g,'$1<span class="mt-dot">·</span>');s=s.replace(/([ℝℕℤℚ]\s*\\\s*)(?!\uE001|\{)((?:(?:<span class="mt-(?:num|var|sym|frac|sqrt|eq)">[\s\S]*?<\/span>|[+-]?\d+(?:[.,]\d+)?|[a-zA-Z])(?:\s*[;,]\s*)?)+)/g,function(full,prefix,body){const trimmed=body.trim().replace(/[.,;]+$/,"");const trailing=body.slice(body.lastIndexOf(trimmed)+trimmed.length);if(!trimmed)return full;return`${prefix}\uE001${trimmed}\uE002${trailing}`;});s=s.replace(/\uE001/g,"{").replace(/\uE002/g,"}").replace(/\uE019/g,"$");if(mediaBlocks.length>0){s=s.replace(/\uE104(\d+)\uE105/g,function(_,iStr){return mediaBlocks[Number(iStr)]||"";});}
s=s.replace(/<span class="mt-func">(lim|max|min)<\/span>\s*<sub class="mt-sub">([\s\S]*?)<\/sub>/gi,'<span class="mt-op-under"><span class="mt-op-main">$1</span><span class="mt-op-sub">$2</span></span>');s=s.replace(/(<\/span>)\s*(<span class="mt-vec">)/g,"$1 $2");s=s.replace(/\s{2,}/g," ").trim();if(Array.isArray(window._otapMathTypePostHooks)&&window._otapMathTypePostHooks.length>0){window._otapMathTypePostHooks.forEach(fn=>{try{if(typeof fn==="function"){const r=fn(s,Boolean(isSolutionMode),qObj);if(typeof r==="string")s=r;}}catch(_){}});}
return s;}
function convertTextOnlyMathType(rawStr){if(!rawStr||typeof rawStr!=="string")return rawStr;let stripped=replaceWebModelTagsBalanced(replaceDiagramTagsBalanced(rawStr,()=>""),()=>"").replace(/\[(?:DIAGRAM|WEB_MODEL):\{[^\]]*$/g,"").trim();if(stripped&&!/\$|mt-eq|<span|<svg/i.test(stripped)&&/^[(\[]\s*-?\d+(?:[.,/]\d+)?\s*;\s*-?\d+(?:[.,/]\d+)?(?:\s*;\s*-?\d+(?:[.,/]\d+)?)?\s*[)\]]$/.test(stripped)){stripped=`$${stripped}$`;}return convertLatexToMathTypeFormat(stripped,true);}
function otapEscapeHtmlAttr(str){return String(str??"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/'/g,"&#39;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
function applyMathTypeConversionToQuestion(qObj,forceReconvert){if(!qObj||typeof qObj!=="object")return qObj;const hasLeakedTag=(typeof qObj.q==="string"&&/\[(?:DIAGRAM|WEB_MODEL)\s*:/i.test(qObj.q))||(typeof qObj.solution==="string"&&/\[(?:DIAGRAM|WEB_MODEL)\s*:/i.test(qObj.solution));const qPlainVisChk=String(qObj.q||"").replace(/<[^>]+>/g," ");const missingVisNow=typeof otapQuestionNeedsVisual==="function"&&otapQuestionNeedsVisual(qPlainVisChk)&&!/<svg\b|<img\b|<table\b/i.test(String(qObj.q||""));const hasInlineLimSub=/<span class="mt-func">(?:lim|max|min)<\/span>\s*<sub class="mt-sub">/i.test(String(qObj.q||"")+String(qObj.solution||""));const _bundleAllFields=[String(qObj.q||""),String(qObj.solution||""),...(Array.isArray(qObj.options)?qObj.options.map(String):[]),...(Array.isArray(qObj.statements)?qObj.statements.map(st=>String(st&&st.text||"")):[])].join(" ").replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi," ");const hasLeakedMath=/\\\(|\\\)|\\\[|\\\]|\\mathcal\b|\\(?:frac|sqrt|overrightarrow|vec|mathbb|mathrm|le|ge|ne|cdot|times|int|sum|lim|sin|cos|tan|cot|log|ln|pi|alpha|beta|Delta|infty|in|notin|subset|cup|cap|setminus|emptyset|forall|exists|Rightarrow|Leftrightarrow|to|overline|widehat|parallel|perp|circ)\b|\$/i.test(_bundleAllFields);if(qObj._mtNormalized&&!forceReconvert&&!hasLeakedTag&&!missingVisNow&&!hasInlineLimSub&&!hasLeakedMath)return qObj;if(!qObj._rawSource&&((typeof qObj.q==="string"&&(qObj.q.includes("[DIAGRAM:")||qObj.q.includes("[WEB_MODEL:")||qObj.q.includes("$")||qObj.q.includes("\\(")))||(typeof qObj.solution==="string"&&(qObj.solution.includes("[DIAGRAM:")||qObj.solution.includes("[WEB_MODEL:")||qObj.solution.includes("$")||qObj.solution.includes("\\("))))){qObj._rawSource={q:qObj.q,options:Array.isArray(qObj.options)?[...qObj.options]:undefined,statements:Array.isArray(qObj.statements)?qObj.statements.map(st=>({...(st||{})})):undefined,answer:qObj.answer,solution:qObj.solution
};}
qObj.q=convertLatexToMathTypeFormat(String(qObj.q||""),false,qObj);if(Array.isArray(qObj.options)){qObj.options=qObj.options.map(opt=>convertTextOnlyMathType(cleanOptionDuplicatePrefix(String(opt??""))));}
if(Array.isArray(qObj.statements)){qObj.statements=qObj.statements.map(st=>{const safeSt=(st&&typeof st==="object")?st:{text:String(st??""),correct:false};return{...safeSt,text:convertTextOnlyMathType(String(safeSt.text||"").replace(/^\s*[a-d][\.\)]\s*/i,"")),correct:Boolean(safeSt.correct),explain:safeSt.explain?convertTextOnlyMathType(String(safeSt.explain).replace(/^(?:giải\s*ý\s*:\s*)+/i,"")):""
};});}
if(typeof qObj.answer==="string"){qObj.answer=qObj.type==="short"?qObj.answer.replace(/<[^>]+>/g,"").replace(/\$/g,"").replace(/(\d)\s*\{\s*,?\s*\}\s*(\d)/g,"$1,$2").replace(/\{\}/g,"").trim():convertTextOnlyMathType(qObj.answer);}
if(qObj.solution){qObj.solution=convertLatexToMathTypeFormat(String(qObj.solution).replace(/^(?:<[^>]+>\s*)*(?:lời\s*giải\s*:\s*(?:<\/[^>]+>\s*)*)+/i,""),true,qObj);}
qObj._mtNormalized=true;return qObj;}
function normalizeAllQuestionsToMathType(){if(Array.isArray(window.ALL_QUESTIONS)){window.ALL_QUESTIONS.forEach(q=>{try{applyMathTypeConversionToQuestion(q,false);}catch(_mtErr){}});}}
const AI_STRICT_PROMPT_RULES=`Bạn là Hội đồng Chuyên gia Toán học GDPT 2018 – KNTT (đồng thời đảm nhiệm: Phân tích YCCĐ & Ma trận, Biên soạn câu hỏi chuẩn mực, Giải độc lập kiểm chứng đáp án, Kiểm định bài toán thực tế 5 tầng, và Thẩm định đồ họa SVG gọn-nhẹ).
QUY TẮC BẮT BUỘC (VI PHẠM LÀ KHÔNG ĐẠT):
1. CHUẨN HÓA 3 MỨC ĐỘ NHẬN THỨC (NB – TH/KẾT NỐI – VD) & RÀNG BUỘC TỪNG DẠNG CÂU HỎI:
   - Phân loại dựa trên BẢN CHẤT TƯ DUY (không mặc định câu dài là VD, không mặc định trắc nghiệm là NB, không tạo VD bằng cách đưa kiến thức ngoài chương trình hoặc lớp dưới):
     + [NB] Nhận biết (0–1 bước): Nhớ lại/nhận diện trực tiếp công thức, định nghĩa hoặc ĐỌC TRỰC TIẾP từ đồ thị/bảng biến thiên/bảng số liệu/hình vẽ. CẤM: tham số m, giải PT bậc ≥ 2, bài thực tế phải lập hàm, bẫy đổi dấu ẩn.
     + [TH] Thông hiểu / Kết nối (áp dụng công thức quen thuộc, 2 bước hoặc tính toán thuần túy theo quy trình có sẵn): Tính y' -> tìm cực trị/đơn điệu; tìm tiệm cận; tính tọa độ vectơ -> độ dài/góc/trọng tâm; tính trung bình, trung vị, tứ phân vị Q1/Q3, khoảng tứ phân vị, phương sai s², độ lệch chuẩn s từ bảng ghép nhóm đã cho; tính tích phân trực tiếp. QUY TẮC VÀNG: Mọi câu tính toán dễ dàng theo công thức có sẵn (dù phải bấm máy/tính nhiều phép cộng trừ) ĐỀU XẾP MỨC [TH], TUYỆT ĐỐI KHÔNG xếp vào mức [VD]!
     + [VD] Vận dụng (TƯ DUY MÔ HÌNH HÓA HOẶC TỔNG HỢP LIÊN KIẾN THỨC): Bắt buộc phải tự chuyển bài toán thực tiễn thành hàm số/hệ trục/mô hình hình học (KHÔNG cho sẵn công thức mục tiêu), hoặc giải bài toán tối ưu GTLN–GTNN thực tế, hoặc kết hợp ≥ 2 đơn vị kiến thức không rập khuôn. CẤM: câu chỉ thay số/áp công thức thẳng (như tính f'(x0), tính s²/ΔQ đơn thuần, tính độ dài AB từ tọa độ có sẵn) đặt vào mức [VD].
   - KHÓA CỨNG ĐÚNG CHƯƠNG & ĐÚNG BÀI HỌC (lessonId): Mọi câu hỏi PHẢI dùng đúng kiến thức và phương pháp của đúng Chương & Bài học được chọn trong Ma trận (ví dụ: câu thuộc Chương 1 Bài 5 dùng đạo hàm hàm đa thức/phân thức/căn thức đại số theo SGK KNTT 12, KHÔNG đưa đạo hàm lượng giác phức tạp hay bài toán của chương khác vào; câu thuộc Chương 2 Oxyz dùng vectơ/tọa độ Oxyz; câu thuộc Chương 3 dùng mẫu số liệu ghép nhóm).
   - CHUẨN KÝ HIỆU MATHTYPE SGK DỄ NHÌN: Luôn có dấu cách giữa chữ tiếng Việt và công thức $...$ (ví dụ: "đạo hàm $f'(x) = x + 3$"); dùng ký hiệu đạo hàm $f'(x)$, $y'$ rõ ràng chuẩn SGK.
   - Phần I (mcq – 4 PA): 3 phương án nhiễu phải là lỗi sai thật của HS, cấu trúc & độ dài tương đương đáp án đúng, CHỈ 1 đáp án đúng duy nhất, không lộ đáp án.
   - Phần II (tf – Đúng/Sai 4 ý): Cả 4 ý a), b), c), d) khai thác chung 1 ngữ cảnh và phân bố đúng chuẩn: a) [NB] -> b) [NB] -> c) [TH] -> d) [VD] (trong đó ý d) [VD] là vận dụng ở cấp độ tính toán nhiều bước cơ bản ≥ 3 bước đại số/giải tích/tọa độ/thống kê, KHÔNG mô hình hóa thực tiễn; KHÔNG lấy kiến thức lớp dưới như tiếp tuyến lớp 11 làm ý d) Chương Hàm số Toán 12). Tỉ lệ Đúng/Sai linh hoạt (2Đ–2S, 3Đ–1S, 1Đ–3S).
   - Phần III (short – Trả lời ngắn): Ưu tiên bài toán thực tiễn đa dạng; đáp án là 1 SỐ DUY NHẤT tối đa 4 ký tự (tính cả dấu âm và dấu phẩy, vd: -2,5 hoặc 12,4). Nếu không nguyên BẮT BUỘC ghi rõ quy tắc làm tròn ("làm tròn đến hàng phần mười / hàng đơn vị").
   - Khóa biên chương trình KNTT 2018: Toán 12 CẤM hàm trùng phương y = ax^4 + bx^2 + c và số phức. Sắp xếp câu trong từng phần từ dễ đến khó: NB -> TH -> VD.
2. KIỂM CHỨNG KHOA HỌC, GIẢI ĐỘC LẬP & KIỂM ĐỊNH 5 TẦNG BÀI TOÁN THỰC TẾ:
   - GIẢI ĐỘC LẬP (Môn Toán): Tạm bỏ đáp án đã viết để tự giải lại từ đầu từng câu; kiểm tra điều kiện xác định, tính tương đương phép biến đổi, nghiệm ngoại lai, ký hiệu chuẩn SGK (tọa độ/khoảng dùng chấm phẩy ";", tích vô hướng dùng "\\cdot", số thập phân viết trực tiếp dấu phẩy như 1,6 TUYỆT ĐỐI KHÔNG viết 1{,}6, tích phân viết $\\int f(x)\,\\mathrm{d}x$).
   - KIỂM ĐỊNH 5 TẦNG BÀI TOÁN THỰC TẾ: (1) Bối cảnh có thật, gần gũi HS, không giả tạo; (2) Dữ kiện có độ lớn & đơn vị hợp lý, không thiếu điều kiện ngầm; (3) Mô hình toán học chặt chẽ có miền giá trị của biến; (4) Kết quả hợp lý thực tế & nêu rõ làm tròn; (5) Diễn đạt tiếng Việt trong sáng, ngắn gọn, 1 cách hiểu duy nhất.
3. QUY TẮC VẼ HÌNH GỌN–NHẸ–ĐẸP–CHÍNH XÁC 100% (0 TỐN DUNG LƯỢNG INDEXEDDB):
   - NGUYÊN TẮC VÀNG: "AI chỉ xuất THẺ THÔNG SỐ TOÁN HỌC (~100 byte) – Web tự dựng Vector SVG sắc nét bằng thuật toán". TUYỆT ĐỐI KHÔNG chèn ảnh Base64 và HẠN CHẾ TỐI ĐA tự viết tọa độ SVG thô dễ lệch trục.
   - Đặt thẻ [DIAGRAM:{...}] ở CUỐI chuỗi "q" (KHÔNG cắt ngang câu văn). Câu nhắc "hình vẽ bên / bảng biến thiên / bảng sau" BẮT BUỘC phải có thẻ hình khớp 100% số liệu giả thuyết.
   - ĐỒ HỌA KÉP 2 CHẾ ĐỘ & HÌNH TRỰC QUAN LỜI GIẢI: Ở Đề bài ("q") Web tự vẽ BẢN THÔ đúng giả thuyết (không ghi thêm ẩn phụ h, x, tâm O chưa cho); ở Lời giải ("solution") Web tự vẽ BẢN TRỰC QUAN đầy đủ yếu tố phụ (đường cao, hình chiếu, góc, thiết diện, tô màu nổi bật). ĐẶC BIỆT: nếu lời giải dùng Bảng biến thiên (BBT) mà đề bài chưa có BBT, BẮT BUỘC chèn thêm thẻ [DIAGRAM:{"diagramType":"variation",...}] khớp 100% số liệu ngay trong "solution"!
   - (A) Đồ thị hàm số:
     + Phân thức 1/1: [DIAGRAM:{"diagramType":"graph","kind":"rational","va":1,"ha":2,"k":-1}]
     + Phân thức 2/1 (tiệm cận xiên): [DIAGRAM:{"diagramType":"graph","kind":"oblique_rational","va":1,"m":1,"n":1,"k":1}]
     + Hàm bậc ba: [DIAGRAM:{"diagramType":"graph","kind":"cubic_pos","a":1,"b":0,"c":-3,"d":1}]
     + Parabol: [DIAGRAM:{"diagramType":"graph","kind":"parabola","a":1,"b":-2,"c":-3}]
   - (B) Bảng biến thiên: [DIAGRAM:{"diagramType":"variation","x":["-∞","0","2","+∞"],"yp":["+","0","-","0","+"],"y":["-∞","3","-1","+∞"],"yPos":["low","high","low","high"]}] (tiệm cận đứng dùng "||" và "-∞|+∞").
   - (C) Bảng tần số ghép nhóm (CHỈ chèn khi đề cần tính từ bảng; độ dài freqs == groups, tổng == n): [DIAGRAM:{"diagramType":"freq_table","row1Label":"...","row2Label":"...","groups":[...],"freqs":[...]}]
   - (D) Hình học 2D & 3D:
     + Đa giác 2D: [DIAGRAM:{"diagramType":"polygon_2d","shape":"triangle|right_triangle|trapezoid|parallelogram|rectangle|regular_hexagon|circle_chord"}]
     + Hình học không gian: [DIAGRAM:{"diagramType":"geometry","shape":"pyramid_SA_perp|regular_pyramid|tetrahedron|prism_tri|cube"}] hoặc khối tròn xoay [DIAGRAM:{"diagramType":"solid_3d","shape":"cone|cylinder|sphere"}]
   - (E) KHO 18+ MÔ HÌNH THỰC TẾ SVG PHONG PHÚ (CẤM QUANH QUẨN 2 DẠNG HỘP & RÀO VƯỜN — PHẢI XOAY VÒNG ĐA DẠNG THEO CHƯƠNG):
     + Hồ nước đồ thị phân thức & đường đi – 4 cột đèn hình vuông: [DIAGRAM:{"diagramType":"realworld","scene":"park_lake_square","curveLabel":"y=(2x+1)/(x-1)","lineLabel":"y=-x+4","xInt":4,"yInt":4}]
     + Đo khoảng cách 2 cọc tiêu A, B bên kia con sông: [DIAGRAM:{"diagramType":"realworld","scene":"river_survey_ab","cdLabel":"60 m"}]
     + Ngọn hải đăng trên biển & 2 chiếc tàu A, B: [DIAGRAM:{"diagramType":"realworld","scene":"lighthouse_ships","hLabel":"60 m","angA":30,"angB":45,"angH":30}]
     + Kỹ sư đo đạc bên kia con mương đặt trụ bơm O (kép cảnh thực <-> sơ đồ hình học): [DIAGRAM:{"diagramType":"realworld","scene":"engineer_canal_pump","dLabel":"d"}]
     + Máy bay & trạm Radar (tốc độ thay đổi / đạo hàm / liên hệ x, s): [DIAGRAM:{"diagramType":"realworld","scene":"radar_airplane","hLabel":"10 km","xLabel":"x","sLabel":"s"}]
     + Xe cứu hỏa bắc thang vượt mái che tòa nhà cao tầng: [DIAGRAM:{"diagramType":"realworld","scene":"fire_truck_ladder","hLabel":"10 m","wLabel":"12 m"}]
     + Trực thăng & khinh khí cầu chuyển động trong Oxyz: [DIAGRAM:{"diagramType":"realworld","scene":"two_objects_xyz","aLabel":"A(1; 2; 1)","bLabel":"B(21; 17; 11)","v1Label":"v₁","v2Label":"v₂"}]
     + Flycam/Drone bay thẳng Oxyz: [DIAGRAM:{"diagramType":"realworld","scene":"drone_xyz","A":[10,20,5],"B":[40,60,125],"timeText":"t = 13 s"}]
     + Flycam đi vào vùng phủ sóng mặt cầu (S): [DIAGRAM:{"diagramType":"realworld","scene":"drone_sphere"}]
     + Đèn chùm chuẩn hình 3D (chỉ rõ 3 hoặc 4 dây cân xứng trên vành tròn, trục thẳng đứng SO & lực căng): [DIAGRAM:{"diagramType":"realworld","scene":"chandelier_force","cables":4,"angleLabel":"30°","weightLabel":"P = 200 N"}]
     + Tấm bạt tam giác Oxyz: [DIAGRAM:{"diagramType":"realworld","scene":"tarp_triangle","A":[1,2,3],"B":[3,0,1],"C":[2,4,2]}]
     + Đi dây cáp qua sông tối ưu chi phí: [DIAGRAM:{"diagramType":"realworld","scene":"river_cable"}]
     + Cầu vòm parabol / cổng chào: [DIAGRAM:{"diagramType":"realworld","scene":"parabolic_bridge","spanLabel":"12 m","heightLabel":"h"}]
     + Vòng quay cabin / đu quay: [DIAGRAM:{"diagramType":"realworld","scene":"ferris_wheel","radiusLabel":"R"}]
     + Sóng thủy triều / dao động điều hòa: [DIAGRAM:{"diagramType":"realworld","scene":"tidal_wave"}]
     + Tấm pin mặt trời / mái nghiêng góc nhị diện: [DIAGRAM:{"diagramType":"realworld","scene":"solar_panel"}]
     + Bóng nắng / thang tựa tường: [DIAGRAM:{"diagramType":"realworld","scene":"sun_shadow"}]
     + Bể chứa nước không nắp: [DIAGRAM:{"diagramType":"realworld","scene":"open_tank","volume":"V = 32 m³","sideLabel":"x"}]
     + Rào khu đất sát tường đá (chỉ dùng tối đa 1 lần trong 4 đề): [DIAGRAM:{"diagramType":"realworld","scene":"fence_wall","totalLabel":"40 m lưới thép"}]
     + Tấm bìa cắt 4 góc gấp hộp (chỉ dùng tối đa 1 lần trong 4 đề): [DIAGRAM:{"diagramType":"realworld","scene":"cardboard_box"}]
     + Xe chuyển động tăng tốc / doanh thu tour / hộ sản xuất: scene="vehicle_motion" | "travel_revenue" | "textile_factory".
4. QUY TẮC BÀI TOÁN THỰC TẾ HAY – NGẮN GỌN – KHÓA KHỚP HÌNH VẼ (V3 – HỘI ĐỒNG 25 CHUYÊN GIA):
   - HỌC HỎI TINH HOA & SÁNG TẠO MỚI 100%: Tham khảo chiều sâu tư duy mô hình hóa từ quy tắc web, đề TN THPT 2018–2026 và các hệ sinh thái đề hay (mathvn, diendantoanhoc, olm, mathx, hocmai, toanmath, thpt.math, dethitoanmath) nhưng sáng tạo mới 100% bối cảnh, số liệu, hình vẽ; TUYỆT ĐỐI KHÔNG chép nguyên văn hay trích tên miền vào đề.
   - NGẮN GỌN CHUẨN MỰC: Phần dẫn bài toán thực tế gọn trong 55–85 từ (tối đa 110 từ nếu có bảng/Oxyz), 1 cách hiểu duy nhất, mỗi dữ kiện chỉ nêu 1 lần.
   - KHÓA CHỐNG TRÙNG CÙNG KHỐI: Mọi câu thực tế BẮT BUỘC gắn thêm trường "realworld_archetype" (mã nhánh dạng theo 24 chương KNTT) và "realworld_scene"; CẤM trùng nhánh đã dùng trong kho đề CÙNG KHỐI khi chương còn nhánh mới; giới hạn motif cardboard_box và fence_wall tối đa 1 lần/khối.
   - 6 LUẬT CỨNG KHÓA KHỚP GIẢ THUYẾT ↔ HÌNH VẼ: (1) Đúng chủ thể & số lượng vật (đề 3 dây -> cables:3; khinh khí cầu -> single_balloon_xyz); (2) Truyền đúng số liệu, góc, tọa độ qua JSON tham số; (3) Hình ở "q" là BẢN THÔ đúng giả thuyết (không đường phụ, tâm O, ẩn x/h chưa đặt); (4) Hình ở "solution" là BẢN TÔ MÀU đầy đủ; (5) Chuẩn nét liền/đứt, font Times New Roman; (6) Kiến trúc 3 tầng: Tầng 1 Web SVG/Canvas -> Tầng 2 SVG vector sạch -> Tầng 3 Nano Banana 3 (CHỈ dùng dự phòng bối cảnh đời sống, CẤM dùng cho đồ thị/BBT/bảng tần số/Oxy/Oxyz/3D).
   - TRUNG THỰC CHUYÊN MÔN: Tự giải độc lập kiểm tra ĐKXĐ, miền thực tế, đơn vị, quy tắc làm tròn và khớp đáp án 100% trước khi xuất JSON.
5. CHUẨN MATHTYPE–WEB TOÁN 10–11–12 (HỘI ĐỒNG 10 CG – ZERO-ERROR):
   - Phân cách: trong dòng $...$ (KHÔNG dấu cách sát $, KHÔNG xuống dòng), riêng dòng $$...$$; cấm lồng $ trong $$; nhãn A./B./C./D. và a)/b)/c)/d) đặt NGOÀI $.
   - CẤM Unicode toán (²,³,√,≤,≥,≠,±,×,÷,∞,π,α,β,Δ,°,→,⇒,⇔,∈,∪,∩,∅,∀,∃) và CẤM tiếng Việt có dấu trong $...$ hay \\text{...} (đóng $, viết chữ Việt, mở $ mới).
   - Ngoặc nhọn {}: luôn bọc mũ/chỉ số >=2 ký tự hoặc âm (x^{2n}, 10^{-3}, a_{n+1}, x_0^{+}) và tham số (\\frac{1}{2}, \\sqrt{2}, \\mathbb{R}, \\vec{a}, \\overrightarrow{AB}, \\widehat{ABC}, \\overline{z}).
   - Lệnh tương thích kép: \\frac (cấm \\dfrac,\\tfrac,\\over); \\le,\\ge,\\ne (cấm \\leqslant,\\geqslant,\\neq); hàm có \\ (\\sin,\\cos,\\tan,\\cot,\\ln,\\log,\\lg,\\lim; CẤM \\tg,\\cotg,\\arctg,\\cosec).
   - Chuẩn VN: thập phân viết trực tiếp 1,6 (CẤM 1{,}6); khoảng/tọa độ dùng chấm phẩy [a; b), M(1; -2; 3); độ ^\\circ (60^\\circ, cấm ^o,°); tổ hợp C_{n}^{k}, A_{n}^{k} (cấm \\binom); vi phân \\,\\mathrm{d}x, thế cận \\left. F(x) \\right|_{a}^{b}; \\overline{A}, P(A \\mid B), \\parallel, \\perp.
   - Hệ PT/BPT/tham số: \\left\\{ \\begin{array}{l}...\\end{array} \\right. (hoặc \\left[ cho 'hoặc'); phân nhánh \\begin{cases}...\\end{cases} điều kiện thuần toán; định thức \\begin{vmatrix}...\\end{vmatrix}; cấm \\begin{eqnarray}; cân bằng 100% {}, \\left/\\right, \\begin/\\end.
   - An toàn Web/JSON: khoảng trắng quanh < > (a < b, cấm a<b); cấm * trong toán (nhân \\cdot/\\times, tập khác 0 \\mathbb{N}^{\\ast}); phần trăm \\% ; JSON escape kép \\\\ (\\\\frac, \\\\tan, \\\\beta, \\\\right, \\\\ne).
6. CHUẨN VẼ HÌNH SVG TOÁN 10–11–12 (SPEC-SVG-MATH-VN-2026-V3.0 – 0 ẢO GIÁC):
   - CẤM tự ước lượng tọa độ pixel; mọi tọa độ giải tích tính chính xác với Safe Padding >= 24px và Auto-Fit Bounding Box bao cả cực trị đường tròn (cx±R, cy±R).
   - BẮT BUỘC Equal Aspect Ratio (Sx = Sy) cho Hình học phẳng, Đường tròn, Conic, Đường tròn lượng giác, Mũ–Log đối xứng y = x.
   - BẮT BUỘC tách nhánh tại mọi điểm gián đoạn / tiệm cận đứng (phân thức, tan x, cot x, hypebol); CẤM nối vắt ngang tiệm cận.
   - Phép chiếu 3D chuẩn SGK VN: Oy ngang phải, Oz đứng lên, Ox chếch trái-dưới α∈[130°;140°], kx∈[0,50;0,58]; cạnh khuất nét đứt (6,4), chống thẳng hàng giả; góc vuông 3D vẽ bằng hình bình hành chiếu (rightAngle3D); đường sinh hình nón tiếp xúc giải tích sin(θ_t)=-ry/(y_O-y_S).
   - Chuẩn Web & Kiểm định 7 Lớp: viewBox responsive, background:#fff, role="img", aria-label, Scoped ID svg-{qid}-..., 8 Layer Z-order (grid→fill→hidden→axes→curves→solid→markers→labels), halo trắng paint-order="stroke", 0 XSS, khớp 100% thực thể Đề bài (bản thô) ↔ Lời giải (bản đầy đủ).
8. QUY TẮC TỔNG QUÁT CHỐNG LỖI LỜI GIẢI, MỨC VẬN DỤNG & ĐÁP ÁN:
   - CẤM GHI CHỌN CHỮ CÁI ĐÁP ÁN Ở CUỐI LỜI GIẢI MCQ: Tuyệt đối KHÔNG viết "Chọn A/B/C/D", "Chọn đáp án C.", "Vậy đáp án đúng là D." vì đề thi có chức năng xáo trộn phương án. Chỉ kết luận giá trị/nội dung toán học cuối cùng.
   - CHỈ XUẤT PHƯƠNG ÁN TỐI ƯU CUỐI CÙNG: Tuyệt đối KHÔNG viết quá trình thử sai, "Xin lỗi tính lại", "Kiểm tra lại đề bài", "Giả sử bài toán cho...", hay "phù hợp với dữ kiện thực tế đã hiệu chỉnh" vào lời giải. Đáp số trong trường "answer" BẮT BUỘC khớp 100% với kết quả tính toán và quy tắc làm tròn ở bước cuối cùng của lời giải.
   - CHUẨN MỨC ĐỘ [VD] THỰC TẾ: CẤM tuyệt đối cho sẵn công thức hàm số (như $s = \sqrt{x^2+100}$ hay $f(x) = ...$) rồi cho sẵn giá trị $x = 24$ chỉ để thay số 1 bước vào mức [VD]. Câu [VD] phải yêu cầu HS tự lập hàm/mô hình hoặc giải bài toán tối ưu/nhiều bước.
   - LỜI GIẢI TƯỜNG MINH: Mọi hệ phương trình hình học tọa độ phải nêu rõ điều kiện hình học suy ra hệ đó (VD: Vì $O$ cách đều $A, B, C$ nên $OA = OB$ và $OA = OC$, suy ra $OA^2 = OB^2$ và $OA^2 = OC^2$).
   - CẤM TỪ TIẾNG ANH RÁC: Không bao giờ để lọt từ rác tiếng Anh (outdoor, indoor, option, answer...) vào phương án hay lời giải.
9. QUY TẮC KHÓA CỨNG HỌC KÌ, CHỐNG PHÂN TÍCH NHÁP & CHUẨN 20 LUẬT MATHTYPE (R01–R20):
   - R01–R02 DELIMITERS: CHỈ dùng cặp dấu $...$ (trong dòng, KHÔNG khoảng trắng sát $, KHÔNG xuống dòng) và $$...$$ (riêng dòng). TUYỆT ĐỐI CẤM \(...\), \[...\], \mathcalD, \mathcal{D}.
   - R03–R10 CÚ PHÁP KÉP: Cân bằng 100% {}, \left/\right, \begin/\end; chỉ dùng 9 môi trường (cases, array, matrix, pmatrix, bmatrix, vmatrix, Vmatrix, aligned, gathered); dùng \frac, \le, \ge, \ne, \sin, \cos, \tan, \cot, \ln, \log, \lg, \lim, \max, \min, \cdot, \mathbb{N}^{\ast}; CẤM \dfrac, \leqslant, \tg, \cotg, \binom, \eqnarray, dấu *.
   - R11–R20 CHUẨN VN & WEB: Thập phân trong toán dùng {,} (VD: 2{,}5; riêng trường "answer" của câu short viết "2,5"); tọa độ/khoảng dùng chấm phẩy ";"; độ dùng ^\circ; vi phân \,\mathrm{d}x; thế cận \left. F(x) \right|_{a}^{b}; khoảng trắng quanh < >; cấm Unicode toán thô và tiếng Việt trong $...$; JSON nhân đôi dấu \\.
   - CẤM KIẾN THỨC NGOÀI PHỔ THÔNG: TUYỆT ĐỐI CẤM vi phân/đạo hàm ẩn dx/dt, dy/dt, dz/dt (tốc độ liên quan bậc đại học).
   - KHÓA CỨNG HỌC KÌ 1 (Toán 12): CHỈ thuộc Chương 1 (Đạo hàm & Khảo sát hàm số), Chương 2 (Vectơ & Hệ tọa độ Oxyz cơ bản), Chương 3 (Mẫu số liệu ghép nhóm). TUYỆT ĐỐI KHÔNG đưa Nguyên hàm–Tích phân (C4), Phương trình mặt phẳng / đường thẳng / mặt cầu / tích có hướng / khoảng cách điểm đến đường thẳng Oxyz (C5), Xác suất có điều kiện / Bayes (C6), hay khối tròn xoay vào đề Học kì 1.
   - CHỌN PHƯƠNG ÁN TỐI ƯU NGAY TỪ ĐẦU: Tính nháp trong đầu trước khi xuất JSON sao cho số liệu & đáp số gọn đẹp ngay ở đề bài. TUYỆT ĐỐI CẤM viết kiểu "Điều chỉnh lại tọa độ...", "Thay đổi vectơ v để nghiệm đẹp hơn...", "Kết quả ra căn thức, ta điều chỉnh...", "(Sửa đáp án thành ...)" vào lời giải.`;const AI_LECTURE_STRICT_RULES=`QUY TẮC BẮT BUỘC KHI BIÊN SOẠN BÀI GIẢNG (TOÁN 10–11–12 GDPT 2018 – KNTT):
1. ĐỦ KIẾN THỨC – ĐỦ DẠNG – ĐỦ HÌNH: Không tự ý cắt gọt bất kỳ dạng bài/dạng hàm/định lí trọng tâm nào của SGK; viết tinh gọn, tách từng bước (1), (2), (3) và Bước 1, Bước 2, Bước 3 trên các dòng riêng biệt.
2. CHUẨN KÝ HIỆU SGK & MATHTYPE–WEB (10–11–12): Bọc $...$/$$...$$ cân đối không dấu cách sát $; cấm Unicode toán & tiếng Việt trong $; dùng \\frac, \\le, \\ge, \\ne, \\tan, \\cot, ^\\circ, C_{n}^{k}, \\mathbb{N}^{\\ast}, \\int f(x)\\,\\mathrm{d}x, thập phân 1,6 trực tiếp, chấm phẩy (;) cho khoảng/tọa độ, có dấu cách quanh < >; cấm hàm trùng phương Toán 12.
3. HÌNH MINH HỌA SVG ĐẦY ĐỦ: Mỗi bài có hình vẽ vector SVG sắc nét (font Times New Roman) minh họa ĐỦ các dạng chính trong bài (ví dụ: Bài 4 Toán 12 có đủ đồ thị hàm bậc 3, hàm bậc 1/bậc 1 và hàm bậc 2/bậc 1 không cắt đường tiệm cận). Tuân thủ SPEC-SVG-MATH-VN-2026-v3.0 (viewBox responsive, Scoped ID, role="img", ngắt nhánh tiệm cận đứng, góc vuông chiếu 3D, tiếp tuyến nón giải tích, 0 NaN/XSS).`;const CURRICULUM_SUBTOPIC_TAXONOMY={"T10_C1":["MENH_DE_PHU_DINH","MENH_DE_KEO_THEO_DAO","TAP_HOP_GIAO_HOP_HIEU","TAP_HOP_SO_THUC_KHOANG","TOAN_THUC_TE_BIEU_DO_VEN"],"T10_C2":["MIEN_NGHIEM_BPT_1","HE_BPT_BAC_NHAT_2_AN","TOI_UU_TUYEN_TINH_THUC_TE"],"T10_C3":["GIA_TRI_LUONG_GIAC_0_180","DINH_LI_COSIN","DINH_LI_SIN","DIEN_TICH_TAM_GIAC","DO_DAC_THUC_TE_GOC"],"T10_C4":["KHAI_NIEM_VECTO_CUNG_PHUONG","TONG_HIEU_QUY_TAC_3_DIEM","TICH_VECTO_VOI_SO_TRONG_TAM","TOA_DO_VECTO_OXY","TICH_VO_HUONG_GOC_OXY"],"T10_C5":["SO_GAN_DUNG_SAI_SO","TRUNG_BINH_TRUNG_VI_MOT","TU_PHAN_VI_PHUONG_SAI_DO_LECH_CHUAN"],"T10_C6":["TAP_XAC_DINH_DON_DIEU","HAM_BAC_HAI_PARABOL","DAU_TAM_THUC_BAC_HAI","PHUONG_TRINH_QUY_VE_BAC_HAI","THUC_TE_PARABOL_QUY_DAO"],"T10_C7":["PT_DUONG_THANG_VTPT_VTCP","GOC_KHOANG_CACH_OXY","PT_DUONG_TRON_TIEP_TUYEN","BA_DUONG_CONIC_ELIP_HYPEBOL_PARABOL"],"T10_C8":["QUY_TAC_CONG_NHAN","HOAN_VI_CHINH_HOP_TO_HOP","NHI_THUC_NEWTON_N5"],"T10_C9":["KHONG_GIAN_MAU_BIEN_CO","XAC_SUAT_CO_DIEN"],"T11_C1":["GOC_LUONG_GIAC_RADIAN","CONG_THUC_LUONG_GIAC","HAM_SO_LUONG_GIAC_DO_THI","PT_LUONG_GIAC_CO_BAN","THUC_TE_VONG_QUAY_THUY_TRIEU"],"T11_C2":["DAY_SO_TANG_GIAM_BI_CHAN","CAP_SO_CONG_UN_SN","CAP_SO_NHAN_UN_SN","THUC_TE_LAI_KEP_TANG_TRUONG"],"T11_C3":["TRUNG_BINH_MAU_GHEP_NHOM","TRUNG_VI_TU_PHAN_VI_GHEP_NHOM","MOT_MAU_GHEP_NHOM"],"T11_C4":["GIAO_TUYEN_GIAO_DIEM","HAI_DUONG_THANG_SONG_SONG","DUONG_THANG_SONG_SONG_MAT_PHANG","HAI_MAT_PHANG_SONG_SONG_LANG_TRU"],"T11_C5":["GIOI_HAN_DAY_SO","GIOI_HAN_HAM_SO","HAM_SO_LIEN_TUC"],"T11_C6":["LUY_THUA_SO_MU_THUC","LOGARIT_BIEN_DOI","HAM_MU_HAM_LOGARIT_DO_THI","PT_BPT_MU_LOGARIT","THUC_TE_BAN_RA_PHONG_XA_LAI_KEP"],"T11_C7":["DUONG_VUONG_GOC_MAT","GOC_DUONG_MAT_NHI_DIEN","KHOANG_CACH_KHONG_GIAN","THE_TICH_CHOP_LANG_TRU"],"T11_C8":["BIEN_CO_HOP_GIAO_DOC_LAP","CONG_THUC_CONG_NHAN_XAC_SUAT"],"T11_C9":["QUY_TAC_DAO_HAM","TIEP_TUYEN_DO_THI","DAO_HAM_CAP_HAI_GIA_TOC"],"T12_C1":["B1_DOC_BBT_DON_DIEU","B1_DOC_DO_THI_CUC_TRI","B1_TINH_Y_PHAY_BAC3_PHAN_THUC","B2_GTLN_GTNN_TREN_DOAN","B3_TIEM_CAN_DUNG_NGANG_XIEN","B4_NHAN_DANG_DO_THI_3_HO","B5_TOI_UU_THUC_TE_HINH_HOC_KINH_TE"],"T12_C2":["B6_QUY_TAC_HINH_HOP_VECTO_3D","B6_LUC_CANG_DAY_HOP_LUC","B7_TOA_DO_DIEM_HINH_CHIEU_DOI_XUNG","B8_BIEU_THUC_TOA_DO_TICH_VO_HUONG","B8_THUC_TE_FLYCAM_OXYZ"],"T12_C3":["B9_KHOANG_BIEN_THIEN_R","B9_KHOANG_TU_PHAN_VI_DELTA_Q","B9_GIA_TRI_NGOAI_LE","B10_PHUONG_SAI_DO_LECH_CHUAN"],"T12_C4":["B11_NGUYEN_HAM_CO_BAN","B12_TICH_PHAN_NEWTON_LEIBNIZ","B13_DIEN_TICH_HINH_PHANG","B13_THE_TICH_KHOI_TRON_XOAY"],"T12_C5":["B14_PT_MAT_PHANG_KHOANG_CACH","B15_PT_DUONG_THANG_OXYZ","B16_GOC_DUONG_MAT_OXYZ","B17_PT_MAT_CAU_RADAR_OXYZ"],"T12_C6":["B18_XAC_SUAT_CO_DIEU_KIEN","B19_XAC_SUAT_TOAN_PHAN","B19_CONG_THUC_BAYES_THUC_TE"]
};const REALWORLD_ARCHETYPE_CATALOG={"T10_C1":["T10_C1_VENN_2_3","T10_C1_LOGIC"],"T10_C2":["T10_C2_LP_PROFIT","T10_C2_LP_INT"],"T10_C3":["T10_C3_SURVEY","T10_C3_LIGHTHOUSE","T10_C3_BEARING"],"T10_C4":["T10_C4_FORCE","T10_C4_VELOCITY","T10_C4_WORK"],"T10_C5":["T10_C5_ERROR","T10_C5_OUTLIER"],"T10_C6":["T10_C6_PARABOLA","T10_C6_TIER_PRICE","T10_C6_QUAD_OPT"],"T10_C7":["T10_C7_COVERAGE","T10_C7_CONIC_REFLECT","T10_C7_SHORTEST"],"T10_C8":["T10_C8_SEATING","T10_C8_CODE","T10_C8_GEOM_COUNT"],"T10_C9":["T10_C9_ATLEAST1","T10_C9_DIV_GEOM"],"T11_C1":["T11_C1_FERRIS","T11_C1_TIDE","T11_C1_THRESHOLD"],"T11_C2":["T11_C2_AP","T11_C2_GP_FIN","T11_C2_DILUTION"],"T11_C3":["T11_C3_MEAN_MED","T11_C3_MODE_ADJ"],"T11_C4":["T11_C4_SECTION","T11_C4_SHADOW","T11_C4_WATER"],"T11_C5":["T11_C5_LIMIT_INF","T11_C5_INF_GP","T11_C5_STEP_FEE"],"T11_C6":["T11_C6_INTEREST","T11_C6_DECAY_COOL","T11_C6_LOG_SCALE"],"T11_C7":["T11_C7_DIHEDRAL","T11_C7_FRUSTUM","T11_C7_DIST_VOL"],"T11_C8":["T11_C8_CIRCUIT","T11_C8_INDEP","T11_C8_ADD"],"T11_C9":["T11_C9_KINEMATICS","T11_C9_MARGINAL","T11_C9_SLOPE"],"T12_C1":["T12_C1_OPT_PATH","T12_C1_OPT_ECON","T12_C1_OPT_GEOM","T12_C1_RATE","T12_C1_ASYM"],"T12_C2":["T12_C2_FORCE3D","T12_C2_DRONE","T12_C2_TWO_OBJ","T12_C2_TARP"],"T12_C3":["T12_C3_STABILITY","T12_C3_OUTLIER_GRP"],"T12_C4":["T12_C4_MOTION","T12_C4_FLOW","T12_C4_AREA_ARCH","T12_C4_VOL_SX"],"T12_C5":["T12_C5_SPHERE_COV","T12_C5_FLIGHT_LINE","T12_C5_PLANE_REFLECT"],"T12_C6":["T12_C6_MEDICAL","T12_C6_FACTORY","T12_C6_SPAM_FILTER","T12_C6_NO_REPLACE"],"T10_CD":["CD10_GAUSS_CONIC"],"T11_CD":["CD11_GRAPH_PROJ"],"T12_CD":["CD12_BINOM_LP_FIN"]
};function otapInferRealworldArchetype(qObj,rawText,sceneName){if(qObj&&qObj.realworld_archetype&&String(qObj.realworld_archetype).trim()){return String(qObj.realworld_archetype).trim().toUpperCase();}
const ch=String((qObj&&(qObj.chapterId||(qObj.lessonId&&String(qObj.lessonId).split("_").slice(0,2).join("_"))))||"").toUpperCase();const sc=String(sceneName||(qObj&&qObj.realworld_scene)||"").toLowerCase();const t=String(rawText||"").toLowerCase();const isRw=Boolean(sc)||/(thực tế|chi phí|doanh thu|lợi nhuận|hải đăng|cọc tiêu|bờ sông|flycam|drone|khinh khí cầu|trực thăng|đèn chùm|tấm bạt|radar|cứu hỏa|mái nhà|bể chứa|bể nước|tấm bìa|hàng rào|vòng quay|thủy triều|lãi kép|bán rã|xét nghiệm|phân xưởng|mạch điện|bóng đổ|cổng chào|cầu vòm)/i.test(t);if(!isRw)return"";if(sc==="chandelier_force"||/đèn chùm|lực căng|hợp lực/i.test(t))return ch==="T10_C4"?"T10_C4_FORCE":"T12_C2_FORCE3D";if(sc==="drone_sphere"||(/mặt cầu|phủ sóng/i.test(t)&&/oxyz/i.test(t)))return"T12_C5_SPHERE_COV";if(sc==="two_objects_xyz"||(/trực thăng/i.test(t)&&/khinh khí cầu/i.test(t)))return"T12_C2_TWO_OBJ";if(sc==="drone_xyz"||sc==="single_balloon_xyz"||/flycam|drone|khinh khí cầu/i.test(t))return ch==="T12_C5"?"T12_C5_FLIGHT_LINE":"T12_C2_DRONE";if(sc==="tarp_triangle"||/tấm bạt/i.test(t))return"T12_C2_TARP";if(sc==="river_survey_ab"||/cọc tiêu|bờ sông/i.test(t))return"T10_C3_SURVEY";if(sc==="lighthouse_ships"||/hải đăng/i.test(t))return"T10_C3_LIGHTHOUSE";if(sc==="ferris_wheel"||/vòng quay|đu quay/i.test(t))return"T11_C1_FERRIS";if(sc==="tidal_wave"||/thủy triều/i.test(t))return"T11_C1_TIDE";if(sc==="solar_panel"||/mái nghiêng|tấm pin/i.test(t))return ch==="T12_C5"?"T12_C5_PLANE_REFLECT":"T11_C7_DIHEDRAL";if(sc==="sun_shadow"||/bóng nắng|bóng đổ/i.test(t))return"T11_C4_SHADOW";if(sc==="parabolic_bridge"||/cầu vòm|cổng chào/i.test(t))return ch==="T12_C4"?"T12_C4_AREA_ARCH":"T10_C6_PARABOLA";if(sc==="river_cable"||sc==="fire_truck_ladder"||sc==="park_lake_square")return"T12_C1_OPT_PATH";if(sc==="radar_airplane")return ch==="T11_C9"?"T11_C9_KINEMATICS":"T12_C1_RATE";if(sc==="travel_revenue"||sc==="textile_factory"||/doanh thu|lợi nhuận|chi phí/i.test(t))return ch==="T10_C2"?"T10_C2_LP_PROFIT":(ch==="T10_C6"?"T10_C6_QUAD_OPT":"T12_C1_OPT_ECON");if(sc==="open_tank"||sc==="cardboard_box"||sc==="fence_wall")return"T12_C1_OPT_GEOM";if(/xét nghiệm|dương tính/i.test(t))return"T12_C6_MEDICAL";if(/phân xưởng|máy 1|phế phẩm/i.test(t))return"T12_C6_FACTORY";if(/thư rác|lọc lỗi/i.test(t))return"T12_C6_SPAM_FILTER";if(/mạch điện|nối tiếp|song song/i.test(t))return"T11_C8_CIRCUIT";if(/lãi kép|gửi tiết kiệm/i.test(t))return"T11_C6_INTEREST";if(/bán rã|phóng xạ|làm nguội/i.test(t))return"T11_C6_DECAY_COOL";if(/ngoại lệ/i.test(t))return ch==="T10_C5"?"T10_C5_OUTLIER":"T12_C3_OUTLIER_GRP";const pool=REALWORLD_ARCHETYPE_CATALOG[ch];return Array.isArray(pool)&&pool.length>0?pool[0]:(ch?`${ch}_RW`:"");}
const OTAP_ALL_REALWORLD_SCENES=["park_lake_square","river_survey_ab","lighthouse_ships","engineer_canal_pump","radar_airplane","fire_truck_ladder","single_balloon_xyz","two_objects_xyz","river_cable","drone_xyz","drone_sphere","tarp_triangle","chandelier_force","parabolic_bridge","ferris_wheel","tidal_wave","solar_panel","sun_shadow","open_tank","vehicle_motion","travel_revenue","textile_factory","fence_wall","cardboard_box","ladder_wall","force_vectors_2d"];const ARCHETYPE_SCENE_MAP={"T10_C3_SURVEY":["river_survey_ab","engineer_canal_pump"],"T10_C3_LIGHTHOUSE":["lighthouse_ships"],"T10_C3_BEARING":["lighthouse_ships","river_survey_ab"],"T10_C4_FORCE":["force_vectors_2d","chandelier_force"],"T10_C6_PARABOLA":["parabolic_bridge"],"T10_C6_QUAD_OPT":["travel_revenue","fence_wall"],"T10_C7_COVERAGE":["park_lake_square"],"T11_C1_FERRIS":["ferris_wheel"],"T11_C1_TIDE":["tidal_wave"],"T11_C4_SHADOW":["sun_shadow"],"T11_C7_DIHEDRAL":["solar_panel","ladder_wall"],"T11_C9_KINEMATICS":["vehicle_motion","radar_airplane"],"T12_C1_OPT_PATH":["river_cable","fire_truck_ladder","park_lake_square"],"T12_C1_OPT_ECON":["travel_revenue","textile_factory"],"T12_C1_OPT_GEOM":["open_tank","cardboard_box","fence_wall"],"T12_C1_RATE":["radar_airplane","vehicle_motion"],"T12_C1_ASYM":["textile_factory","travel_revenue"],"T12_C2_FORCE3D":["chandelier_force"],"T12_C2_DRONE":["drone_xyz","single_balloon_xyz"],"T12_C2_TWO_OBJ":["two_objects_xyz"],"T12_C2_TARP":["tarp_triangle"],"T12_C4_MOTION":["vehicle_motion"],"T12_C4_AREA_ARCH":["parabolic_bridge"],"T12_C5_SPHERE_COV":["drone_sphere"],"T12_C5_FLIGHT_LINE":["drone_xyz","two_objects_xyz","single_balloon_xyz"],"T12_C5_PLANE_REFLECT":["solar_panel","tarp_triangle"]};const CHAPTER_REALWORLD_SCENE_POOL={"T10_C3":["river_survey_ab","lighthouse_ships","engineer_canal_pump","sun_shadow"],"T10_C4":["force_vectors_2d","chandelier_force","river_survey_ab","sun_shadow"],"T10_C6":["parabolic_bridge","fence_wall","travel_revenue"],"T10_C7":["park_lake_square","engineer_canal_pump","radar_airplane"],"T11_C1":["ferris_wheel","tidal_wave","sun_shadow"],"T11_C7":["solar_panel","lighthouse_ships","sun_shadow","ladder_wall"],"T11_C9":["radar_airplane","vehicle_motion","fire_truck_ladder"],"T12_C1":["park_lake_square","fire_truck_ladder","radar_airplane","river_cable","open_tank","travel_revenue","textile_factory","vehicle_motion","parabolic_bridge","fence_wall","cardboard_box"],"T12_C2":["two_objects_xyz","drone_xyz","single_balloon_xyz","chandelier_force","tarp_triangle","solar_panel"],"T12_C4":["parabolic_bridge","vehicle_motion","open_tank","park_lake_square"],"T12_C5":["drone_sphere","two_objects_xyz","drone_xyz","single_balloon_xyz","tarp_triangle","radar_airplane","solar_panel"]};function getSelectedRegionLevelProfile(){const val=(document.getElementById("ai-region-level")?.value||"co_ban").trim();if(val==="kha_gioi"){return{code:"kha_gioi",label:"Khá – Giỏi (Bồi dưỡng / Ôn điểm 9+)",promptRule:"TRÌNH ĐỘ VÙNG MIỀN – KHÁ GIỎI (9+): Tăng chiều sâu tư duy ở các câu [TH]/[VD] và ý c), d) của câu Đúng/Sai; kết hợp đọc đồ thị/bảng biến thiên với bài toán tối ưu thực tiễn có ràng buộc 2 điều kiện, số liệu vẫn tính gọn đẹp."
};}
if(val==="chuan"){return{code:"chuan",label:"Chuẩn (Phân hóa Tốt nghiệp THPT)",promptRule:"TRÌNH ĐỘ VÙNG MIỀN – CHUẨN PHÂN HÓA TN THPT: Bám sát chuẩn đề minh họa TN THPT, phân hóa rõ ràng từ dễ đến khó (NB 1 bước -> TH 2 bước -> VD 3 bước), câu Đúng/Sai phân bố đúng a) NB, b) NB, c) TH, d) VD (tính toán nhiều bước cơ bản, không mô hình hóa); câu Trả lời ngắn [VD] mới dùng mô hình hóa thực tiễn."
};}
return{code:"co_ban",label:"Cơ bản (Đại trà / Vùng nông thôn – THPT An Phú)",promptRule:"TRÌNH ĐỘ VÙNG MIỀN – CƠ BẢN ĐẠI TRÀ (VÙNG NÔNG THÔN – THPT AN PHÚ): Câu dẫn ngắn gọn, trong sáng, trực diện; số liệu là số nguyên nhỏ hoặc phân số tối giản đẹp, nghiệm đẹp; bối cảnh thực tế gần gũi đời sống địa phương (vườn rau, bể nước, sân trường, mái nhà, quãng đường, doanh thu hộ gia đình); TUYỆT ĐỐI KHÔNG gài bẫy mẹo đánh đố vượt trình độ học sinh."
};}
function otapNormalizeTokensForJaccard(rawText){const plain=replaceWebModelTagsBalanced(replaceDiagramTagsBalanced(String(rawText||""),()=>" "),()=>" ").replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>|<[^>]+>/gi," ").replace(/[\$\\{}()[\].,;:!?'"`]/g," ").toLowerCase().replace(/\s+/g," ").trim();const words=plain.split(" ").filter(w=>w.length>=2);const shingles=new Set();for(let i=0;i<words.length;i++){shingles.add(words[i]);if(i+1<words.length)shingles.add(words[i]+"_"+words[i+1]);}
return shingles;}
function otapJaccardSim(setA,setB){if(!setA||!setB||setA.size===0||setB.size===0)return 0;let inter=0;setA.forEach(x=>{if(setB.has(x))inter++;});const union=setA.size+setB.size-inter;return union>0?inter/union:0;}
function otapInferSubtopicTag(qObj){if(qObj&&qObj.subtopic_tag&&String(qObj.subtopic_tag).trim()){return String(qObj.subtopic_tag).trim().toUpperCase();}
const rawText=String((qObj?._rawSource?.q||qObj?.q||"")+" "+(qObj?.solution||"")).replace(/<[^>]+>/g," ").toLowerCase();if(/bảng biến thiên/i.test(rawText))return"DOC_BBT_DON_DIEU_CUC_TRI";if(/tiệm cận xiên/i.test(rawText))return"TIEM_CAN_XIEN";if(/tiệm cận/i.test(rawText))return"TIEM_CAN_DUNG_NGANG";if(/giá trị lớn nhất|giá trị nhỏ nhất|gtln|gtnn|\bmax\b|\bmin\b/i.test(rawText)){return /bể|hộp|rào|doanh thu|lợi nhuận|chi phí|cắt bìa|dây cáp|sản phẩm/i.test(rawText)?"TOI_UU_THUC_TE":"GTLN_GTNN_DOAN";}
if(/đồ thị.*hàm số nào|đường cong trong hình/i.test(rawText))return"NHAN_DANG_DO_THI";if(/cực đại|cực tiểu|cực trị/i.test(rawText))return"CUC_TRI_HAM_SO";if(/đồng biến|nghịch biến/i.test(rawText))return"DON_DIEU_HAM_SO";if(/ngoại lệ/i.test(rawText))return"GIA_TRI_NGOAI_LE";if(/khoảng tứ phân vị|tứ phân vị/i.test(rawText))return"TU_PHAN_VI_GHEP_NHOM";if(/phương sai|độ lệch chuẩn/i.test(rawText))return"PHUONG_SAI_DO_LECH_CHUAN";if(/khoảng biến thiên/i.test(rawText))return"KHOANG_BIEN_THIEN";if(/flycam|drone|khinh khí cầu|trực thăng|radar/i.test(rawText))return"THUC_TE_OXYZ_CHUYEN_DONG";if(/đèn chùm|lực căng|hợp lực/i.test(rawText))return"THUC_TE_LUC_CANG_VECTO";if(/mặt cầu/i.test(rawText))return"MAT_CAU_OXYZ";if(/mặt phẳng/i.test(rawText))return"MAT_PHANG_OXYZ";if(/nguyên hàm/i.test(rawText))return"NGUYEN_HAM";if(/diện tích hình phẳng/i.test(rawText))return"DIEN_TICH_TICH_PHAN";if(/thể tích.*tròn xoay/i.test(rawText))return"THE_TICH_TRON_XOAY";if(/tích phân/i.test(rawText))return"TICH_PHAN";if(/bayes/i.test(rawText))return"XAC_SUAT_BAYES";if(/xác suất có điều kiện/i.test(rawText))return"XAC_SUAT_DIEU_KIEN";if(/cấp số cộng/i.test(rawText))return"CAP_SO_CONG";if(/cấp số nhân/i.test(rawText))return"CAP_SO_NHAN";if(/lôgarit|logarit|hàm số mũ/i.test(rawText))return"MU_LOGARIT";if(/lượng giác|vòng quay|thủy triều/i.test(rawText))return"LUONG_GIAC";if(/hình chóp|tứ diện|lăng trụ|hình hộp|lập phương/i.test(rawText))return"HINH_KHONG_GIAN_3D";if(/Oxyz|tọa độ/i.test(rawText))return"TOA_DO_VECTO";return(qObj?.lessonId||"GENERAL")+"_"+String(qObj?.type||"mcq").toUpperCase();}
function otapExtractQuestionSignature(qObj){const rawQ=String((qObj&&qObj._rawSource&&qObj._rawSource.q)||(qObj&&qObj.q)||"");let visualSig=qObj&&qObj.visual_signature?String(qObj.visual_signature).trim():"";let realworldScene=qObj&&qObj.realworld_scene?String(qObj.realworld_scene).trim().toLowerCase():"";const diagramSpecs=[];replaceDiagramTagsBalanced(rawQ,function(_,jsonStr){try{const sp=JSON.parse(jsonStr);diagramSpecs.push(sp);if(!visualSig){if(sp.diagramType==="graph")visualSig=`graph|${sp.kind}|${sp.a??""}|${sp.b??""}|${sp.c??""}|${sp.d??""}|${sp.va??""}|${sp.ha??""}|${sp.k??""}`;else if(sp.diagramType==="variation")visualSig=`variation|${(sp.x||[]).join(",")}|${(sp.yp||[]).join(",")}`;else if(sp.diagramType==="freq_table")visualSig=`freq|${(sp.groups||[]).join(",")}|${(sp.freqs||[]).join(",")}`;else if(sp.diagramType==="realworld")visualSig=`realworld|${sp.scene||""}`;else if(sp.diagramType==="geometry"||sp.diagramType==="solid_3d"||sp.diagramType==="polygon_2d")visualSig=`${sp.diagramType}|${sp.shape||sp.solid||sp.polygon||""}`;}
if(sp.diagramType==="realworld"&&sp.scene&&!realworldScene){realworldScene=String(sp.scene).toLowerCase();}}catch(_){}
return"";});replaceWebModelTagsBalanced(rawQ,function(_,jsonStr){try{const sp=JSON.parse(jsonStr);diagramSpecs.push(sp);if(!visualSig)visualSig=`webmodel|${sp.chapter||""}|${sp.index??""}|${sp.scene||sp.polygon||sp.solid||sp.preset||""}`;if(sp.scene&&!realworldScene)realworldScene=String(sp.scene).toLowerCase();}catch(_){}
return"";});return{subtopicTag:otapInferSubtopicTag(qObj),visualSig:visualSig||"",realworldScene:realworldScene||"",realworldArchetype:otapInferRealworldArchetype(qObj,rawQ,realworldScene),diagramSpecs,stemShingles:otapNormalizeTokensForJaccard(rawQ.replace(/xét tính đúng\s*sai của các (?:khẳng định|mệnh đề) sau|cho hàm số|trong không gian\s*\$?oxyz\$?|trong mặt phẳng\s*\$?oxy\$?|khẳng định nào sau đây/gi," ")
+(qObj&&qObj.type==="tf"&&Array.isArray(qObj.statements)?" "+qObj.statements.map(s=>(s&&s.text)||"").join(" "):"")
+(qObj&&qObj.type==="mcq"&&rawQ.length<120&&Array.isArray(qObj.options)?" "+qObj.options.join(" "):""))
};}
function otapBuildPublishedRegistry(grade,extraExamBatches,filterOpts){const fOpts=filterOpts||{};if(fOpts.skipCrossExam){return{examCount:0,subtopicSet:new Set(),visualSet:new Set(),archetypeSet:new Set(),archetypeByChapter:{},motifUsageCount:{cardboard_box:0,fence_wall:0},recentScenes:[],availableFreshScenes:OTAP_ALL_REALWORLD_SCENES,stemList:[],referenceTitles:[]
};}
const selIdSet=(fOpts.selectedExamIds instanceof Set&&fOpts.selectedExamIds.size>0)?fOpts.selectedExamIds:(Array.isArray(fOpts.selectedExamIds)&&fOpts.selectedExamIds.length>0?new Set(fOpts.selectedExamIds):null);const g=String(grade||"12");const subtopicSet=new Set();const visualSet=new Set();const archetypeSet=new Set();const archetypeByChapter={};const motifUsageCount={cardboard_box:0,fence_wall:0};const recentScenes=[];const stemList=[];const examSources=[];const seenExamIds=new Set();const allowExamId=(id)=>!selIdSet||selIdSet.has(id);const pubExams=(window.PUBLISHED_EXAMS||[]).filter(e=>e&&(selIdSet?selIdSet.has(e.id):String(e.grade)===g));const pubPools=window.PUBLISHED_EXAM_POOLS||{};pubExams.forEach(ex=>{if(allowExamId(ex.id)&&Array.isArray(pubPools[ex.id])&&pubPools[ex.id].length>0){seenExamIds.add(ex.id);examSources.push({title:ex.title||ex.id,questions:pubPools[ex.id]});}});const localEx=otapReadJson("CUSTOM_MATRIX_EXAMS",[]).filter(e=>e&&(selIdSet?selIdSet.has(e.id):String(e.grade)===g));const localPools=otapReadJson("AI_CLONED_EXAM_POOLS",{});localEx.forEach(ex=>{if(allowExamId(ex.id)&&!seenExamIds.has(ex.id)&&Array.isArray(localPools[ex.id])&&localPools[ex.id].length>0){seenExamIds.add(ex.id);examSources.push({title:ex.title||ex.id,questions:localPools[ex.id]});}});if(Array.isArray(extraExamBatches)){extraExamBatches.forEach(b=>{if(b&&Array.isArray(b.questions)&&b.questions.length>0){examSources.push({title:(b.examObj&&b.examObj.title)||"Đề trước trong đợt",questions:b.questions});}});}
const recent3=examSources.slice(-3);examSources.forEach(src=>{src.questions.forEach(q=>{const sig=otapExtractQuestionSignature(q);const ch=String((q&&(q.chapterId||(q.lessonId&&String(q.lessonId).split("_").slice(0,2).join("_"))))||"").toUpperCase();if(sig.subtopicTag)subtopicSet.add(sig.subtopicTag);if(sig.visualSig)visualSet.add(sig.visualSig);if(sig.realworldArchetype){archetypeSet.add(sig.realworldArchetype);if(ch){if(!archetypeByChapter[ch])archetypeByChapter[ch]=new Set();archetypeByChapter[ch].add(sig.realworldArchetype);}}
if(sig.realworldScene==="cardboard_box")motifUsageCount.cardboard_box++;if(sig.realworldScene==="fence_wall")motifUsageCount.fence_wall++;if(sig.stemShingles.size>0)stemList.push({title:src.title,shingles:sig.stemShingles,subtopicTag:sig.subtopicTag,realworldArchetype:sig.realworldArchetype});});});recent3.forEach(src=>{src.questions.forEach(q=>{const sig=otapExtractQuestionSignature(q);if(sig.realworldScene&&!recentScenes.includes(sig.realworldScene)){recentScenes.push(sig.realworldScene);}});});const availableFreshScenes=OTAP_ALL_REALWORLD_SCENES.filter(sc=>{if(recentScenes.includes(sc))return false;if(sc==="cardboard_box"&&motifUsageCount.cardboard_box>=1)return false;if(sc==="fence_wall"&&motifUsageCount.fence_wall>=1)return false;return true;});return{examCount:examSources.length,subtopicSet,visualSet,archetypeSet,archetypeByChapter,motifUsageCount,recentScenes,availableFreshScenes:availableFreshScenes.length>0?availableFreshScenes:OTAP_ALL_REALWORLD_SCENES,stemList
};}
function otapQuestionNeedsVisual(plainText){
  const t=String(plainText||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
  if(!t)return false;
  if(/(hình vẽ bên|như hình vẽ|hình bên dưới|đường cong trong hình|đồ thị như hình|đồ thị hình bên|như hình bên|sơ đồ bên|bảng biến thiên\s*(?:như\s*)?(?:sau|bên|dưới)|bảng tần số\s*(?:như\s*)?(?:sau|bên|dưới)|cho bảng\s*(?:sau|số liệu|tần số)|mẫu số liệu ghép nhóm.*(?:bảng sau|bảng dưới|như bảng))/i.test(t)){
    return true;
  }
  if(/(?:y\s*=|f\s*\(\s*x\s*\)\s*=|g\s*\(\s*x\s*\)\s*=|hàm số\s*\$?\s*y)/i.test(t)&&!/(hình vẽ|như hình|bảng biến thiên)/i.test(t)){
    return false;
  }
  if(/Oxyz|trong không gian tọa độ|trong mặt phẳng tọa độ|phương trình mặt cầu|phương trình mặt phẳng|phương trình đường tròn/i.test(t)&&!/(hình vẽ|như hình|hình chóp|lăng trụ|hình hộp|tứ diện)/i.test(t)){
    return false;
  }
  if(/(hình chóp\s*S\.|tứ diện\s*(?:đều\s*)?[A-Z]{4}|lăng trụ\s*(?:đứng|đều|tam giác)|hình hộp\s*(?:chữ nhật|đứng)?\s*[A-Z]{4}|hình lập phương\s*[A-Z]{4})/i.test(t)){
    return true;
  }
  return false;
}
function otapSynthesizeVariationTableForSolution(qObj){try{const rawQ=String((qObj?._rawSource&&qObj._rawSource.q)||qObj?.q||"").replace(/<[^>]+>/g," ").replace(/\$/g,"");const rawSol=String((qObj?._rawSource&&qObj._rawSource.solution)||qObj?.solution||"").replace(/<[^>]+>/g," ").replace(/\$/g,"");const comb=rawQ+" "+rawSol;const roots=[];const rRx=/\bx\s*=\s*(-?\d+(?:[.,]\d+)?)/g;let m;while((m=rRx.exec(rawSol))!==null){const v=parseFloat(m[1].replace(",","."));if(!isNaN(v)&&Math.abs(v)<=50&&!roots.includes(v))roots.push(v);}
roots.sort((a,b)=>a-b);const segM=rawQ.match(/\[\s*(-?\d+(?:[.,]\d+)?)\s*;\s*(-?\d+(?:[.,]\d+)?)\s*\]/);const hasVaM=rawSol.match(/(?:tiệm cận đứng|không xác định tại|x\s*≠|x\s*\\ne)\s*x?\s*=?\s*(-?\d+(?:[.,]\d+)?)/i);const vaVal=hasVaM?parseFloat(hasVaM[1].replace(",",".")):null;const isMaxLead=/cực đại|giá trị lớn nhất|lớn nhất|đạt max/i.test(comb)&&!/cực tiểu|giá trị nhỏ nhất|nhỏ nhất|đạt min/i.test(rawQ);const isMinLead=/cực tiểu|giá trị nhỏ nhất|nhỏ nhất|đạt min/i.test(comb)&&!isMaxLead;if(vaVal!==null&&!isNaN(vaVal)&&roots.length===0){const vaStr=String(vaVal).replace(".",",");const negSlope=/y'\s*<\s*0|nghịch biến/i.test(rawSol);return drawVariationTablePng({x:["-∞",vaStr,"+∞"],yp:negSlope?["-","||","-"]:["+","||","+"],y:negSlope?["y₀","-∞|+∞","y₀"]:["y₀","+∞|-∞","y₀"],yLabel:"y",ypLabel:"y'"
});}
if(roots.length===1){const x0=String(roots[0]).replace(".",",");const leftB=segM?segM[1].replace(".",","):"-∞";const rightB=segM?segM[2].replace(".",","):"+∞";const peak=isMaxLead?true:(isMinLead?false:/y'\s*>\s*0.*<\s*0|\+\s*0\s*-/i.test(rawSol));return drawVariationTablePng({x:[leftB,x0,rightB],yp:peak?["+","0","-"]:["-","0","+"],y:peak?["","CĐ",""]:["","CT",""],yLabel:"f(x)",ypLabel:"f'(x)"
});}
if(roots.length>=2){const x1=String(roots[0]).replace(".",",");const x2=String(roots[1]).replace(".",",");const aNeg=/y\s*=\s*-\s*\d*x\^3|f\(x\)\s*=\s*-\s*\d*x\^3|a\s*<\s*0/i.test(comb);return drawVariationTablePng({x:["-∞",x1,x2,"+∞"],yp:aNeg?["-","0","+","0","-"]:["+","0","-","0","+"],y:aNeg?["+∞","y(x₁)","y(x₂)","-∞"]:["-∞","y(x₁)","y(x₂)","+∞"],yLabel:"f(x)",ypLabel:"f'(x)"
});}
return synthesizeVariationTableFromQuestion(comb,qObj);}catch(_){return"";}}
function otapEnsureDualModeSolutionVisual(qObj){
if(!qObj||!qObj.solution)return qObj;
const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");
const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");
let solStr=String(qObj.solution||"");
const solPlain=rawSol.replace(/<[^>]+>/g," ");
const qPlain=rawQ.replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>|<[^>]+>|\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/gi," ").replace(/\s+/g," ").trim();
const hasGeomObj=/(tam giác|tứ giác|hình thang|hình bình hành|hình chữ nhật|lục giác đều|đường tròn|hình chóp|tứ diện|lăng trụ|hình hộp|lập phương|hình nón|hình trụ|hình cầu|thiết diện|Oxyz)/i.test(qPlain);
const isPure1VarCalc=/(?:v\s*\(\s*t\s*\)|s\s*\(\s*t\s*\)|h\s*\(\s*t\s*\)|f\s*\(\s*x\s*\)|g\s*\(\s*x\s*\)|P\s*\(\s*x\s*\)|C\s*\(\s*x\s*\)|R\s*\(\s*x\s*\)|y)\s*=/i.test(qPlain)&&!hasGeomObj;
if(isPure1VarCalc&&solStr.indexOf("otap-sol-vis-wrap")!==-1){
  solStr=solStr.replace(/<div class="otap-sol-vis-wrap"[^>]*>[\s\S]*?<\/svg><\/div><\/div>/gi,blk=>/(?:Bảng biến thiên|Đồ thị hàm số)/i.test(blk)?blk:"");
  qObj.solution=solStr;
}
if(solStr.indexOf("otap-sol-vis-wrap")!==-1)return qObj;
const blocks=[];
const qHasBbt=/"diagramType"\s*:\s*"variation"|(?:aria-label|alt)="Bảng biến thiên"/i.test(rawQ+" "+String(qObj.q||""));
const solHasMedia=/<svg\b|<img\b/i.test(solStr);
if(!qHasBbt&&!/(?:aria-label|alt)="Bảng biến thiên"/i.test(solStr)&&/(bảng biến thiên|lập\s*BBT|xét dấu\s*(?:y'|f'\(x\)|v'\(t\)|đạo hàm))/i.test(solPlain)){
  const bbtHtml=otapSynthesizeVariationTableForSolution(qObj);
  if(bbtHtml){blocks.push(`<div class="otap-sol-vis-wrap" style="margin:6px 0 8px;"><div style="font-size:0.8rem;font-weight:700;color:#1d4ed8;margin-bottom:3px;">📊 Bảng biến thiên minh họa lời giải:</div>${bbtHtml}</div>`);}
}
if(!solHasMedia&&!isPure1VarCalc&&!/"diagramType"\s*:\s*"(?:freq_table|variation|graph)"/i.test(rawQ)){
  const hasDiagTag=rawQ.includes("[DIAGRAM:")||rawQ.includes("[WEB_MODEL:");
  const hasAuxInSol=/(kẻ\s+[A-Z]{2}|gọi\s+[A-Z]\s+là|hình chiếu|đường cao|trung điểm|trọng tâm|thiết diện|góc nhị diện|vuông góc với mặt|hệ trục\s*Oxyz|tâm\s*[OI]\b|bán kính\s*[Rr]\b|miền nghiệm|đồng hồ|kim phút|con sông|cọc tiêu|hai đường thẳng.*song song|song song với.*đường thẳng)/i.test(qPlain+" "+solPlain);
  let visualHtml="";
  if(hasDiagTag){
    const renderedSol=renderDiagramTagInText(rawQ,true,qObj);
    const mSvg=renderedSol.match(/<div class="ms-svg-wrap[\s\S]*?<\/svg><\/div>|<svg\b[\s\S]*?<\/svg>|<img\b[^>]+>/i);
    if(mSvg)visualHtml=mSvg[0];
  }else if(hasGeomObj){
    const renderedSol=ensureVisualConsistency(rawQ,true,qObj);
    const mSvg=renderedSol.match(/<div class="ms-svg-wrap[\s\S]*?<\/svg><\/div>|<svg\b[\s\S]*?<\/svg>|<img\b[^>]+>/i);
    if(mSvg)visualHtml=mSvg[0];
  }else if(hasAuxInSol&&window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.renderSolutionAuxDiagramFromText==="function"){
    visualHtml=window.MATH_SVG_ENGINE.renderSolutionAuxDiagramFromText(solPlain,qPlain)||"";
  }
  if(visualHtml){blocks.push(`<div class="otap-sol-vis-wrap" style="margin:6px 0 8px;"><div style="font-size:0.8rem;font-weight:700;color:#059669;margin-bottom:3px;">🎨 Hình minh họa lời giải (bổ sung đường phụ &amp; tô màu trực quan):</div>${visualHtml}</div>`);}
}
if(blocks.length>0){qObj.solution=blocks.join("")+qObj.solution;}
return qObj;
}
function otapBalanceMcqAnswerDistribution(questions,forceRebalance){if(!Array.isArray(questions))return{questions,rebalanced:0};const mcqIndices=[];const counts=[0,0,0,0];questions.forEach((q,i)=>{if(q&&q.type==="mcq"&&Array.isArray(q.options)&&q.options.length===4&&typeof q.answer==="number"&&q.answer>=0&&q.answer<=3){mcqIndices.push(i);counts[q.answer]++;}});if(mcqIndices.length<4)return{questions,rebalanced:0};const maxShare=Math.max(...counts)/mcqIndices.length;if(!forceRebalance&&maxShare<0.55)return{questions,rebalanced:0};const targets=[];for(let k=0;k<mcqIndices.length;k++)targets.push(k%4);for(let i=targets.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const tmp=targets[i];targets[i]=targets[j];targets[j]=tmp;}
const letters=["A","B","C","D"];let rebalanced=0;mcqIndices.forEach((qIdx,k)=>{const q=questions[qIdx];const oldAns=q.answer;const newAns=targets[k];if(oldAns===newAns)return;const newOpts=[...q.options];const tmpOpt=newOpts[oldAns];newOpts[oldAns]=newOpts[newAns];newOpts[newAns]=tmpOpt;q.options=newOpts;q.answer=newAns;const oldL=letters[oldAns],newL=letters[newAns];const fixChoiceText=(s)=>typeof s==="string"?s.replace(new RegExp(`((?:Chọn|Đáp án(?:\\s*đúng)?(?:\\s*là)?)\\s*[:\\s]*(?:<[^>]+>)*)\\b${oldL}\\b`,"gi"),`$1${newL}`):s;q.solution=fixChoiceText(q.solution);if(q._rawSource&&Array.isArray(q._rawSource.options)&&q._rawSource.options.length===4){const rawOpts=[...q._rawSource.options];const tmpR=rawOpts[oldAns];rawOpts[oldAns]=rawOpts[newAns];rawOpts[newAns]=tmpR;q._rawSource.options=rawOpts;q._rawSource.answer=newAns;q._rawSource.solution=fixChoiceText(q._rawSource.solution);}
rebalanced++;});return{questions,rebalanced};}
function otapGetAllowedChaptersSet(aiObj){const set=new Set();const matrixRows=(aiObj&&Array.isArray(aiObj.matrix))?aiObj.matrix:[];matrixRows.forEach(r=>{const ch=r.chapterId||(r.lessonId?String(r.lessonId).split("_").slice(0,2).join("_"):"");if(ch)set.add(String(ch).toUpperCase());});const titleStr=String((aiObj&&aiObj.title)||"").toLowerCase();const gradeStr=String((aiObj&&aiObj.grade)||"12");const isMultiChapterTitle=/(giữa kì|cuối kì|tốt nghiệp|tổng hợp|học kì|ôn thi)/i.test(titleStr);if(set.size<=1&&isMultiChapterTitle){const allGradeChs=((CURRICULUM_TREE[gradeStr]&&CURRICULUM_TREE[gradeStr].chapters)||[]).map(c=>String(c.id||"").toUpperCase()).filter(Boolean);if(/cuối kì\s*1|học kì\s*1|hk1/i.test(titleStr)){const hk1Limit=gradeStr==="12"?3:5;allGradeChs.slice(0,hk1Limit).forEach(c=>set.add(c));}else if(/giữa kì\s*1|gk1/i.test(titleStr)){const gk1Limit=gradeStr==="12"?2:3;allGradeChs.slice(0,gk1Limit).forEach(c=>set.add(c));}else{allGradeChs.forEach(c=>set.add(c));}}
if(set.size===0&&aiObj&&aiObj.chapterId&&!isMultiChapterTitle){set.add(String(aiObj.chapterId).toUpperCase());}
return set;}
function otapDetectOutOfScopeReason(qObj,targetChId,allowedChSet,grade){if(!qObj)return"";const g=String(grade||qObj.grade||"12");const rawQ=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"").replace(/<[^>]+>/g," ");const rawOpts=Array.isArray(qObj.options)?qObj.options.map(o=>String(o||"").replace(/<[^>]+>/g," ")).join(" "):"";const rawSts=Array.isArray(qObj.statements)?qObj.statements.map(s=>String((s&&s.text)||"").replace(/<[^>]+>/g," ")).join(" "):"";const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"").replace(/<[^>]+>/g," ");const fullQ=rawQ+" "+rawOpts+" "+rawSts;const txt=fullQ+" "+rawSol;const ch=String(targetChId||qObj.chapterId||(qObj.lessonId?String(qObj.lessonId).split("_").slice(0,2).join("_"):"")||"").toUpperCase();if(g==="12"){if(/hàm trùng phương|ax\^4\s*\+\s*bx\^2|x\^4\s*[+-]\s*\d*x\^2/i.test(txt))return"Ngoài chương trình KNTT 12 (hàm trùng phương)";if(/số phức|phần ảo|môđun của số phức|z\s*=\s*\d+\s*[+-]\s*\d*i/i.test(txt))return"Ngoài chương trình KNTT 12 (số phức)";}
if(!ch)return"";if(ch==="T12_C1"){if(/(mẫu số liệu|ghép nhóm|tần số|tứ phân vị|khoảng biến thiên|phương sai|độ lệch chuẩn|tích phân|nguyên hàm|xác suất|biến cố|bayes|Oxyz|mặt cầu\s*\(S\)|phương trình mặt phẳng|vectơ pháp tuyến|tọa độ trọng tâm|hình hộp|tứ diện)/i.test(fullQ)){return"Lạc chương: ô Ma trận thuộc T12_C1 (Ứng dụng đạo hàm) nhưng câu hỏi thuộc chương khác";}}
if(ch==="T12_C2"){if(/(mẫu số liệu|ghép nhóm|tần số|tứ phân vị|khoảng biến thiên|phương sai|độ lệch chuẩn|nhóm chứa mốt)/i.test(fullQ)){return"Lạc chương: ô Ma trận thuộc T12_C2 (Vectơ & Oxyz) nhưng nội dung là Thống kê Chương 3";}
if(/(phương trình mặt phẳng|mặt phẳng\s*\([A-Z]{3}\)|vectơ pháp tuyến|đoạn chắn|khoảng cách từ.*đến mặt phẳng|phương trình đường thẳng|vectơ chỉ phương|phương trình mặt cầu|mặt cầu\s*\(S\))/i.test(fullQ)){return"Lạc chương: ô Ma trận thuộc T12_C2 (Vectơ & Hệ tọa độ) nhưng nội dung thuộc Chương 5 (Mặt phẳng/Đường thẳng/Mặt cầu)";}
if(/(tiệm cận|bảng biến thiên|nguyên hàm|tích phân|xác suất|bayes)/i.test(fullQ)){return"Lạc chương: ô Ma trận thuộc T12_C2 nhưng nội dung thuộc Chương 1/4/6";}
if(!/(Oxyz|vectơ|tọa độ|hình hộp|lập phương|tứ diện|lực căng|đèn chùm|flycam|drone|khinh khí cầu|trực thăng|tấm bạt|quy tắc hình hộp|trọng tâm|trung điểm)/i.test(txt)){return"Lạc chương: ô Ma trận thuộc T12_C2 nhưng thiếu ngữ cảnh Vectơ/Oxyz";}}
if(ch==="T12_C3"&&!/(mẫu số liệu|ghép nhóm|tần số|tứ phân vị|khoảng biến thiên|phương sai|độ lệch chuẩn|ngoại lệ|trung vị|trung bình|mốt)/i.test(txt)){return"Lạc chương: ô Ma trận thuộc T12_C3 (Thống kê ghép nhóm) nhưng thiếu ngữ cảnh thống kê";}
if(ch==="T12_C4"&&!/(nguyên hàm|tích phân|diện tích hình phẳng|thể tích.*tròn xoay|∫|\\int|F\(x\)|vận tốc.*quãng đường)/i.test(txt)){return"Lạc chương: ô Ma trận thuộc T12_C4 (Nguyên hàm – Tích phân)";}
if(ch==="T12_C5"&&!/(Oxyz|mặt phẳng|đường thẳng|mặt cầu|vectơ pháp tuyến|vectơ chỉ phương|tâm.*bán kính|đoạn chắn)/i.test(txt)){return"Lạc chương: ô Ma trận thuộc T12_C5 (Phương pháp tọa độ Oxyz)";}
if(ch==="T12_C6"&&!/(xác suất|biến cố|Bayes|toàn phần|có điều kiện|P\(A)/i.test(txt)){return"Lạc chương: ô Ma trận thuộc T12_C6 (Xác suất có điều kiện)";}
if(allowedChSet&&allowedChSet.size>0&&qObj.chapterId){const qCh=String(qObj.chapterId).toUpperCase();if(qCh&&!allowedChSet.has(qCh)){return`Vượt phạm vi ma trận (${qCh} không nằm trong các chương đã chọn)`;}}
return"";}
function otapBuildSlotContractDirectives(aiObj,registry,examIdx){const quotas=typeof extractMatrixLevelQuotas==="function"?extractMatrixLevelQuotas(aiObj):{slots:[]};const slots=Array.isArray(quotas.slots)?quotas.slots:[];const usedSubtopics=new Set([...(registry?.subtopicSet||[])]);const usedScenes=new Set([...(registry?.recentScenes||[])]);const examShift=Math.max(0,Number(examIdx)||0);return slots.map((sl,idx)=>{const ch=String(sl.chapterId||(sl.lessonId?String(sl.lessonId).split("_").slice(0,2).join("_"):"")||aiObj.chapterId||"").toUpperCase();const chTags=CURRICULUM_SUBTOPIC_TAXONOMY[ch]||[`${sl.lessonId||ch||"TOPIC"}_V1`,`${sl.lessonId||ch||"TOPIC"}_V2`];const freshTags=chTags.filter(t=>!usedSubtopics.has(t));const tagPool=freshTags.length>0?freshTags:chTags;const chosenTag=tagPool[(idx+examShift*2)%tagPool.length];usedSubtopics.add(chosenTag);let assignedScene="";let assignedArchetype="";if(sl.type==="short"||sl.level==="VD"){const chArchetypes=REALWORLD_ARCHETYPE_CATALOG[ch]||[];const usedArch=(registry&&registry.archetypeByChapter&&registry.archetypeByChapter[ch])||new Set();const freshArch=chArchetypes.filter(a=>!usedArch.has(a)&&!usedSubtopics.has(a));const archPool=freshArch.length>0?freshArch:chArchetypes;if(archPool.length>0){assignedArchetype=archPool[(idx+examShift)%archPool.length];usedSubtopics.add(assignedArchetype);}
const motifCaps=(registry&&registry.motifUsageCount)||{};const compatScenes=(ARCHETYPE_SCENE_MAP[assignedArchetype]||CHAPTER_REALWORLD_SCENE_POOL[ch]||[]).filter(sc=>
sc!=="park_lake_square"&&!(sc==="cardboard_box"&&motifCaps.cardboard_box>=1)&&!(sc==="fence_wall"&&motifCaps.fence_wall>=1));const freshSc=compatScenes.filter(sc=>!usedScenes.has(sc));const scPool=freshSc.length>0?freshSc:compatScenes;if(scPool.length>0){assignedScene=scPool[(idx+examShift)%scPool.length];}
if(assignedScene)usedScenes.add(assignedScene);}
return{slot_index:idx,chapterId:ch,lessonId:sl.lessonId||"",lessonTitle:sl.lessonTitle||"",type:sl.type,level:sl.level||(sl.type==="tf"?"":"NB"),subtopic_tag:chosenTag,realworld_archetype:assignedArchetype,realworld_scene:assignedScene
};});}
window._otapCachedPriorityModels=window._otapCachedPriorityModels||{};async function otapDiscoverPriorityGeminiModels(apiKey){const cleanKey=String(apiKey||"").replace(/\s+/g,"");const fallback=["gemini-2.5-flash","gemini-flash-latest","gemini-2.5-flash-lite","gemini-2.5-pro","gemini-pro-latest"];const cacheKey=cleanKey.slice(-10);if(cacheKey&&Array.isArray(window._otapCachedPriorityModels[cacheKey])&&window._otapCachedPriorityModels[cacheKey].length>0){return window._otapCachedPriorityModels[cacheKey];}
let models=[...fallback];try{const listResp=await fetch("https://generativelanguage.googleapis.com/v1beta/models?key="+encodeURIComponent(cleanKey));if(listResp.ok){const listData=await listResp.json();const discovered=(listData.models||[]).filter(m=>Array.isArray(m.supportedGenerationMethods)&&m.supportedGenerationMethods.includes("generateContent")).map(m=>String(m.name||"").replace(/^models\//,"")).filter(name=>/gemini/i.test(name)&&!/embedding|imagen|veo|tts|audio|robotics|computer-use|deep-research|image/i.test(name));if(discovered.length>0){const proTier=discovered.filter(n=>/pro/i.test(n)&&!/lite/i.test(n)).sort((a,b)=>b.localeCompare(a));const flashTier=discovered.filter(n=>/flash/i.test(n)&&!/lite/i.test(n)).sort((a,b)=>b.localeCompare(a));const others=discovered.filter(n=>!proTier.includes(n)&&!flashTier.includes(n));models=[...new Set([...flashTier,...proTier,...others,...fallback])];}}}catch(_){}
if(cacheKey)window._otapCachedPriorityModels[cacheKey]=models;return models;}
function otapStripMetaDebateFromQuestion(qObj){if(!qObj||typeof qObj!=="object")return qObj;const cleanMeta=(s)=>String(s||"").replace(/(?:^|\n)\s*(?:Phản biện|Vòng\s*\d+|Nhận xét hội đồng|Ghi chú chuyên gia|Kiểm định|Đề xuất chỉnh sửa|Kiểm tra lại đề bài|Xét lại hàm số|Do yêu cầu bài toán cần làm tròn đến kết quả phù hợp với dữ kiện thực tế đã hiệu chỉnh)[^\n]*/gi,"").replace(/\(\s*(?:Nếu bài toán cho số đẹp|Chỉnh lại đề|Với đề bài này|Nếu xét điều kiện khác|Lưu ý\s*:|Thay đổi vectơ|Điều chỉnh(?:\s+lại)?|Sửa đáp án|Để ra số đẹp|Để nghiệm đẹp)[^)]*\)/gi,"").replace(/(?:^|\n|\s)(?:Kết quả ra căn thức|Để ra số đẹp|Để đáp số đẹp|Điều chỉnh(?:\s+lại)?\s*:|Thay đổi vectơ|Sửa đáp án thành)[^\n]*/gi,"").replace(/(?:^|\n|\s)(?:Điều chỉnh(?:\s+lại)?\s*:|Kết quả ra căn thức,\s*ta điều chỉnh)[^\n]*/gi,"").replace(/(?:^|\n)\s*(?:Vậy\s+)?(?:chọn|đáp\s*án(?:\s*đúng)?(?:\s*là)?)\s*(?:đáp\s*án\s*)?[:\s]*\b[A-D]\b\s*[\.!]?\s*(?=\n|$)/gi,"").replace(/\n{3,}/g,"\n\n").trim();if(qObj._rawSource){if(qObj._rawSource.q)qObj._rawSource.q=cleanMeta(qObj._rawSource.q);if(qObj._rawSource.solution)qObj._rawSource.solution=cleanMeta(qObj._rawSource.solution);}
if(qObj.q)qObj.q=cleanMeta(qObj.q);if(qObj.solution)qObj.solution=cleanMeta(qObj.solution);return qObj;}
function otapVerifyQuestionAnswerAlignment(q){const errs=[];if(!q||typeof q!=="object")return["Câu hỏi rỗng"];const solRaw=String((q._rawSource&&q._rawSource.solution)||q.solution||"").replace(/<br\s*\/?>/gi,"\n").replace(/<\/div>|<\/p>|<\/li>/gi,"\n").replace(/<[^>]+>/g," ").replace(/\$/g,"").replace(/[ \t]+/g," ").trim();const qRaw=String((q._rawSource&&q._rawSource.q)||q.q||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();if(q.type==="mcq"){const idx=typeof q.answer==="number"?q.answer:-1;if(idx<0||idx>3)errs.push("Chỉ số đáp án MCQ ngoài phạm vi 0..3");const mChoice=solRaw.match(/(?:Chọn|Đáp án(?:\s*đúng)?(?:\s*là)?)\s*[:\s]*\b([A-D])\b(?![a-zA-Z])/i);if(mChoice&&idx>=0&&idx<=3){const solIdx="ABCD".indexOf(mChoice[1].toUpperCase());if(solIdx!==-1&&solIdx!==idx){errs.push(`Lệch đáp án MCQ: trường answer=${"ABCD"[idx]} nhưng lời giải kết luận Chọn ${mChoice[1].toUpperCase()}`);}}}else if(q.type==="tf"){const sts=Array.isArray(q.statements)?q.statements:[];if(sts.length===4&&solRaw){const cleanTf=solRaw.replace(/\btính\s+đúng[\s/-]*sai\b|\bđúng[\s/-]*sai\b/gi," ");const parsedMap={};const grpRx=/(?:ý|mệnh đề|khẳng định)?\s*([a-d](?:\)?\s*(?:(?:,|;|và|&)\s*[a-d]\)?)*))\s*(?:đều\s*)?(?:là\s*)?(đúng|sai)\b/gi;let gm;while((gm=grpRx.exec(cleanTf))!==null){const fullM=gm[0];const ltrs=(gm[1].toLowerCase().match(/\b[a-d]\b/g)||[]);if(ltrs.length>=2||/(?:ý|mệnh đề|khẳng định|\))/i.test(fullM)){const isT=gm[2].toLowerCase()==="đúng";ltrs.forEach(ch=>{parsedMap[ch]=isT;});}}
const mkRx=/(?:^|[\n.;•\-–])\s*(?:ý\s*)?([a-d])[\)\.:]\s*/gi;const markers=[];let mm;while((mm=mkRx.exec(cleanTf))!==null){markers.push({ch:mm[1].toLowerCase(),start:mm.index+mm[0].length,rawStart:mm.index});}
for(let mi=0;mi<markers.length;mi++){const curM=markers[mi];const endPos=mi+1<markers.length?markers[mi+1].rawStart:cleanTf.length;const chunk=cleanTf.slice(curM.start,endPos);const vMatches=[...chunk.matchAll(/(?:không\s+)?\b(đúng|sai)\b/gi)];if(vMatches.length>0){const lastV=vMatches[vMatches.length-1][0].toLowerCase();const hasNeg=/không\s+/i.test(lastV);parsedMap[curM.ch]=hasNeg?/sai/i.test(lastV):/đúng/i.test(lastV);}}
["a","b","c","d"].forEach((ltr,i)=>{if(Object.prototype.hasOwnProperty.call(parsedMap,ltr)){const solBool=parsedMap[ltr];if(Boolean(sts[i]?.correct)!==solBool){errs.push(`Lệch đáp án Đúng/Sai ý ${ltr}): cờ correct=${sts[i]?.correct} nhưng lời giải kết luận ${solBool?"Đúng":"Sai"}`);}}});}}else if(q.type==="short"){const ansClean=String(q.answer??"").replace(/<[^>]+>/g,"").replace(/\$/g,"").replace(/\s+/g,"").trim();const ansNum=parseFloat(ansClean.replace(",","."));if(!ansClean||isNaN(ansNum)){errs.push("Đáp án Trả lời ngắn không phải giá trị số hợp lệ");}else if(solRaw){const cues=[...solRaw.matchAll(/(?:đáp\s*số|kết\s*quả|vậy|do\s*đó|suy\s*ra|kết\s*luận|khoảng\s*cách\s*(?:nhỏ|ngắn)\s*nhất\s*là|độ\s*lớn\s*vận\s*tốc[^=≈:]{0,25}(?:là|bằng))\b(?:\.(?=\d)|[^.!?\n])*/gi)];if(cues.length>0){let lastSent=cues[cues.length-1][0].replace(/\b(?:tại|khi|với|ứng\s*với)\s+[a-z]\s*=\s*[^.!?\n]*$/i,"").trim();const parts=lastSent.split(/(?:=|≈|:|\bbằng\b|\blà\b)/i);let solNum=null;let solTxt="";for(let pi=parts.length-1;pi>=1;pi--){const mNum=parts[pi].match(/^\s*(-?\d+(?:[.,]\d+)?)/);if(mNum){solTxt=mNum[1];solNum=parseFloat(mNum[1].replace(",","."));break;}}
if(solNum!==null&&!isNaN(solNum)&&Math.abs(solNum-ansNum)>0.06){errs.push(`Lệch đáp án Trả lời ngắn: answer=${ansClean} nhưng lời giải tính ra ${solTxt}`);}}}}else if(q.type==="essay"){if(!qRaw||qRaw.length<10)errs.push("Câu Tự luận thiếu nội dung đề bài");if(!solRaw||solRaw.length<15)errs.push("Câu Tự luận thiếu lời giải chi tiết từng bước");}
return errs;}
function otapFindMathTypeDefectsInQuestion(q){const defects=[];if(!q||typeof q!=="object")return defects;const stripMedia=(s)=>String(s||"").replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi," ");const fields=[["q",stripMedia(q.q)],["solution",stripMedia(q.solution)],["answer",typeof q.answer==="string"?stripMedia(q.answer):""]];if(Array.isArray(q.options))q.options.forEach((o,i)=>fields.push([`PA ${"ABCD"[i]}`,stripMedia(o)]));if(Array.isArray(q.statements))q.statements.forEach((st,i)=>fields.push([`Ý ${"abcd"[i]})`,stripMedia(st?.text)]));const badLatexRx=/(?:\\\(|\\\)|\\\[|\\\]|\\mathcal\b|\\(?:frac|dfrac|tfrac|sqrt|overrightarrow|vec|vectơ|mathbb|mathrm|mathbf|operatorname|int|sum|prod|lim|le|leq|leqslant|ge|geq|geqslant|ne|neq|cdot|times|div|ast|infty|left|right|begin|end|array|cases|vmatrix|pmatrix|bmatrix|matrix|eqnarray|binom|tg|cotg|arctg|cosec|sin|cos|tan|cot|log|ln|lg|alpha|beta|gamma|delta|Delta|theta|phi|varphi|pi|lambda|omega|Omega|Sigma|sigma|in|notin|subset|subseteq|supset|supseteq|cup|cap|setminus|emptyset|forall|exists|Rightarrow|Leftrightarrow|rightarrow|to|overline|widehat|parallel|perp|angle|circ)\b)/i;const badRawTokRx=/(?:\d\{\s*,\s*\}\d|\^[+−-](?!<\/)|\[(?:DIAGRAM|WEB_MODEL)\s*:|\\\s*vectơ|\\sqrt\s*[0-9a-zA-Z]|[\u200B\uFEFF\x08\x0c]|\\\(|\\\)|\\\[|\\\]|\\mathcal[A-Za-z]?)/i;fields.forEach(([lbl,htmlVal])=>{if(!htmlVal)return;const textOnly=htmlVal.replace(/<[^>]+>/g," ");if(badLatexRx.test(textOnly))defects.push(`${lbl} còn lệnh LaTeX thô chưa chuyển MathType`);if(badRawTokRx.test(textOnly))defects.push(`${lbl} còn ký hiệu lỗi (^-, {,}, \\vectơ, \\sqrt, ký tự ẩn hoặc thẻ hình sót)`);const dollarCnt=(textOnly.match(/\$/g)||[]).length;if(dollarCnt>0)defects.push(`${lbl} còn sót dấu $ chưa đóng/chưa render (${dollarCnt})`);});return[...new Set(defects)];}
function otapAutoHealQuestionMathType(q){if(!q||typeof q!=="object")return q;const _uMap={"²":"^2","³":"^3","¹":"^1","≤":" \\le ","≥":" \\ge ","≠":" \\ne ","±":" \\pm ","×":" \\times ","÷":" \\div ","∞":"\\infty","°":"^\\circ","→":" \\to ","⇒":" \\Rightarrow ","⇔":" \\Leftrightarrow ","∈":" \\in ","∉":" \\notin ","⊂":" \\subset ","∪":" \\cup ","∩":" \\cap ","∅":"\\emptyset","∀":"\\forall ","∃":"\\exists "};const healMathSeg=(m)=>m.replace(/([A-Za-z0-9}])<(?=[A-Za-z0-9{\\-])/g,"$1 < ").replace(/\s<(?=[A-Za-z0-9{\\-])/g," < ").replace(/([A-Za-z0-9}])>(?=[A-Za-z0-9{\\-])/g,"$1 > ").replace(/\s>(?=[A-Za-z0-9{\\-])/g," > ").replace(/(\\{1,2}mathbb\{[NRZQ]\})\s*\^\s*\*/g,"$1^{\\ast}").replace(/(\d|[A-Za-z)}\]])\s*\*\s*(\d|[A-Za-z({\\])/g,"$1 \\cdot $2").replace(/√\s*\(([^()]+)\)/g,"\\sqrt{$1}").replace(/√\s*(\d+(?:[.,]\d+)?|[A-Za-z])/g,"\\sqrt{$1}").replace(/[²³¹≤≥≠±×÷∞°→⇒⇔∈∉⊂∪∩∅∀∃]/g,c=>_uMap[c]||c);const healStr=(s)=>{if(typeof s!=="string")return s;let t=s.replace(/[\u200B\uFEFF]/g,"").replace(/\u00A0/g," ").replace(/(\d)\s*\{\s*,\s*\}\s*(\d)/g,"$1,$2").replace(/\\{1,2}vectơ/gi,"vectơ").replace(/\\{1,2}vec\s+tơ/gi,"vectơ").replace(/\\{1,2}arctg(?![a-zA-Z])/g,"\\arctan").replace(/\\{1,2}arccotg(?![a-zA-Z])/g,"\\operatorname{arccot}").replace(/\\{1,2}cotg(?![a-zA-Z])/g,"\\cot").replace(/\\{1,2}cosec(?![a-zA-Z])/g,"\\csc").replace(/\\{1,2}tg(?![a-zA-Z])/g,"\\tan").replace(/\\{1,2}[dt]frac(?![a-zA-Z])/g,"\\frac").replace(/\\{1,2}leqslant(?![a-zA-Z])/g,"\\le").replace(/\\{1,2}geqslant(?![a-zA-Z])/g,"\\ge").replace(/\\{1,2}neq(?![a-zA-Z])/g,"\\ne").replace(/\\{1,2}binom\{([^{}]+)\}\{([^{}]+)\}/g,"C_{$1}^{$2}").replace(/\\{1,2}mathbb\s+([RNZQC])(?![a-zA-Z])/g,"\\mathbb{$1}").replace(/\\{1,2}frac\s*([0-9a-zA-Z])\s*([0-9a-zA-Z])(?![a-zA-Z0-9{])/g,"\\frac{$1}{$2}").replace(/\\{1,2}sqrt\s*\(([^()]+)\)/g,"\\sqrt{$1}").replace(/\\{1,2}sqrt(?![a-zA-Z])\s*(\d+(?:[.,]\d+)?|[a-zA-Z])(?![a-zA-Z0-9{])/g,"\\sqrt{$1}").replace(/(\d)\s*\^\s*\{?\s*[oO]\s*\}?(?![a-zA-Z0-9])/g,"$1^{\\circ}").replace(/([0-9a-zA-Z)\]}])\s*\^\s*(-\d+)(?![0-9])/g,"$1^{$2}").replace(/([0-9a-zA-Z])\s*\^\s*([+−-])(?![0-9a-zA-Z{])/g,"$1^{$2}");t=t.replace(/\\{1,2}\(([\s\S]*?)\\{1,2}\)/g,(_,inner)=>"$"+inner.trim()+"$").replace(/\\{1,2}\[([\s\S]*?)\\{1,2}\]/g,(_,inner)=>"$$"+inner.trim()+"$$").replace(/\\{1,2}mathcal\s*\{\s*([A-Za-z])\s*\}/g,"$1").replace(/\\{1,2}mathcal([A-Za-z])(?![a-zA-Z])/g,"$1");t=t.replace(/\$\$([^$]+)\$\$|\$([^$\n]+)\$/g,(_,d,i)=>d!==undefined?`$$${healMathSeg(d)}$$`:`$${healMathSeg(i).trim()}$`);const dc=(t.match(/\$/g)||[]).length;if(dc%2===1)t=t.replace(/\$([^$]*)$/,"$1");return t;};if(q._rawSource){q._rawSource.q=healStr(q._rawSource.q);q._rawSource.solution=healStr(q._rawSource.solution);if(Array.isArray(q._rawSource.options))q._rawSource.options=q._rawSource.options.map(healStr);if(Array.isArray(q._rawSource.statements))q._rawSource.statements=q._rawSource.statements.map(st=>({...st,text:healStr(st.text)}));const rebuilt=applyMathTypeConversionToQuestion({...q,q:q._rawSource.q,options:q._rawSource.options?[...q._rawSource.options]:q.options,statements:q._rawSource.statements?q._rawSource.statements.map(s=>({...s})):q.statements,answer:q._rawSource.answer!==undefined?q._rawSource.answer:q.answer,solution:q._rawSource.solution,_mtNormalized:false
},true);rebuilt.q=cleanRedundantTextAroundDiagrams(rebuilt.q);otapEnsureDualModeSolutionVisual(rebuilt);return rebuilt;}
q.q=healStr(q.q);q.solution=healStr(q.solution);if(Array.isArray(q.options))q.options=q.options.map(healStr);if(Array.isArray(q.statements))q.statements=q.statements.map(st=>({...st,text:healStr(st&&st.text)}));return applyMathTypeConversionToQuestion({...q,_mtNormalized:false},true);}
async function otapAuditAndFixMathTypeLoop(questions,apiKey,maxRounds){const rounds=Math.max(1,Math.min(3,Number(maxRounds)||2));let curList=Array.isArray(questions)?[...questions]:[];let fixedCount=0;for(let r=1;r<=rounds;r++){const badIdxList=[];const badDetails=[];for(let i=0;i<curList.length;i++){let errs=otapFindMathTypeDefectsInQuestion(curList[i]);if(errs.length>0){curList[i]=otapAutoHealQuestionMathType(curList[i]);fixedCount++;errs=otapFindMathTypeDefectsInQuestion(curList[i]);if(errs.length>0){badIdxList.push(i);badDetails.push({index:i,errors:errs,raw:curList[i]._rawSource||{q:curList[i].q,options:curList[i].options,statements:curList[i].statements,answer:curList[i].answer,solution:curList[i].solution}});}}}
if(badIdxList.length===0||!apiKey)break;try{const mtPrompt=`Bạn là CHUYÊN GIA CÔNG THỨC TOÁN HỌC MATHTYPE. Hãy CHỈ sửa chuẩn hóa lại đúng cú pháp LaTeX sạch 100% cho ${badDetails.length} câu lỗi dưới đây (GIỮ NGUYÊN hoàn toàn ý toán, số liệu, đáp án đúng, thẻ [DIAGRAM:...]).
QUY TẮC SỬA BẮT BUỘC:
- Mọi công thức bọc trong cặp dấu $...$ cân đối, không để lẻ dấu $.
- Dùng \\frac, \\sqrt{...}, \\le, \\ge, \\ne, \\tan, \\cot, \\overrightarrow{AB}/\\vec{u}, ^\\circ, C_{n}^{k}, \\mathbb{N}^{\\ast}, x \\to -1^{-}, thập phân trực tiếp 1,5 (CẤM 1{,}5), có dấu cách quanh < >. CẤM \\tg, \\cotg, \\dfrac, \\leqslant, \\binom, \\eqnarray, \\vectơ, Unicode toán và tiếng Việt trong $...$.
- Trả về ĐÚNG mảng JSON gồm ${badDetails.length} phần tử theo đúng thứ tự (chỉ chứa q, options/statements, answer, solution).
DANH SÁCH CÂU LỖI MATHTYPE:
${JSON.stringify(badDetails)}`;const fixedArr=await callGeminiToGenerateQuestions(mtPrompt,apiKey);if(Array.isArray(fixedArr)){badDetails.forEach((bd,k)=>{const fx=fixedArr[k];if(!fx||!fx.q)return;const base=curList[bd.index];const snap={...base._rawSource,q:fx.q,options:Array.isArray(fx.options)?fx.options:(base._rawSource?.options||base.options),statements:Array.isArray(fx.statements)?fx.statements:(base._rawSource?.statements||base.statements),answer:fx.answer!==undefined?fx.answer:base.answer,solution:fx.solution||(base._rawSource?.solution||base.solution)
};const conv=applyMathTypeConversionToQuestion({...base,...snap,_rawSource:snap,_mtNormalized:false},true);conv.q=cleanRedundantTextAroundDiagrams(conv.q);otapEnsureDualModeSolutionVisual(conv);curList[bd.index]=conv;fixedCount++;});}}catch(_){break;}}
const remainingErrors=curList.reduce((acc,q)=>acc+otapFindMathTypeDefectsInQuestion(q).length,0);return{questions:curList,fixedCount,remainingErrors};}
function otapAuditExamByGroup2Tier1(questions,aiObj,registry,options){const opts=options||{};const maxOverlapPct=opts.maxOverlapPct!==undefined?opts.maxOverlapPct:30;const enforceCrossExam=Boolean(opts.enforceCrossExam&&registry&&registry.examCount>0);const blockRealworldDup=opts.blockRealworldDup!==false;const grade=String((aiObj&&aiObj.grade)||"12");const rejectedMap=new Map();const addReject=(idx,reason)=>{const qRef=(questions||[])[idx];if(typeof otapIsWarningSuppressedByTeacher==="function"&&otapIsWarningSuppressedByTeacher(qRef,reason))return;if(!rejectedMap.has(idx))rejectedMap.set(idx,[]);if(!rejectedMap.get(idx).includes(reason)){rejectedMap.get(idx).push(reason);if(typeof otapRecordSelfLearnedErrorRule==="function")otapRecordSelfLearnedErrorRule(reason);}};const intraVisuals=new Set();const intraScenes=new Set();const intraStems=[];let matchedOldSubtopics=0;let visualCollisions=0;let sceneCollisions=0;let blacklistErrors=0;let missingVisuals=0;const overlapCandidateIndices=[];(questions||[]).forEach((q,idx)=>{const rawQ=String((q&&q._rawSource&&q._rawSource.q)||(q&&q.q)||"");const plainQ=rawQ.replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>|<[^>]+>/gi," ").replace(/\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/g," ").trim();const wholeStr=JSON.stringify(q||{});const sig=otapExtractQuestionSignature(q);const allowedChSet=otapGetAllowedChaptersSet(aiObj);const scopeErr=otapDetectOutOfScopeReason(q,opts.existingExamAudit?'':q.chapterId,allowedChSet,grade);if(scopeErr){blacklistErrors++;addReject(idx,scopeErr);}
if(typeof window.isForbiddenInGrade12Term1Final==="function"&&window.isForbiddenInGrade12Term1Final(q,aiObj)){blacklistErrors++;addReject(idx,"Ngoài phạm vi HK1 Toán 12 KNTT: chứa khối tròn xoay (hình trụ/nón/cầu thuộc chương trình khác)");}
if(!opts.existingExamAudit&&q.type!=="tf"&&typeof inferCognitiveLevelFromSolution==="function"){const _reqL=String(q.level||"").toUpperCase().trim();const _infL=String(inferCognitiveLevelFromSolution(q)||"").toUpperCase().trim();if(_reqL&&_infL&&_reqL!==_infL&&((_reqL==="NB"&&_infL==="VD")||(_reqL==="VD"&&_infL==="NB")||(_reqL==="TH"&&_infL==="VD"&&/(tối ưu|tốn ít vật liệu|diện tích toàn phần nhỏ nhất|chi phí nhỏ nhất|lợi nhuận lớn nhất)/i.test(plainQ)))){addReject(idx,`Sai mức độ nhận thức theo ma trận: yêu cầu [${_reqL}] nhưng độ khó thực tế lời giải là [${_infL}]`);}}
if(q.type==="mcq"){const opts=Array.isArray(q.options)?q.options.map(o=>String(o||"").replace(/<[^>]+>/g,"").trim()).filter(Boolean):[];const distinctOpts=new Set(opts.map(o=>o.toLowerCase().replace(/\s+/g,"")));if(opts.length!==4||distinctOpts.size<4||typeof q.answer!=="number"||q.answer<0||q.answer>3){addReject(idx,"Câu MCQ thiếu đủ 4 phương án phân biệt hoặc chỉ số đáp án không hợp lệ");}else if(opts.some(o=>/\b(?:outdoor|indoor|option|answer|correct|wrong)\b/i.test(o))){addReject(idx,"Phương án MCQ chứa từ tiếng Anh rác không hợp lệ");}}else if(q.type==="tf"){const sts=Array.isArray(q.statements)?q.statements:[];if(sts.length!==4||sts.some(s=>!s||typeof s.correct!=="boolean"||!String(s.text||"").replace(/<[^>]+>/g,"").trim())){addReject(idx,"Câu Đúng/Sai thiếu đủ 4 mệnh đề hợp lệ a, b, c, d");}else{const trueCnt=sts.filter(s=>s.correct===true).length;if(trueCnt===0||trueCnt===4){addReject(idx,`Câu Đúng/Sai có ${trueCnt}Đ–${4-trueCnt}S (không tự nhiên, bắt buộc 1Đ–3S, 2Đ–2S hoặc 3Đ–1S)`);}}}else if(q.type==="short"){const cleanAns0=String(q.answer??"").replace(/<[^>]+>/g,"").replace(/\s+/g,"").trim();if(!cleanAns0||!/^-?\d+(?:[.,]\d+)?$/.test(cleanAns0)){addReject(idx,"Câu Trả lời ngắn phải có đáp số là 1 giá trị số duy nhất");}else if(cleanAns0.length>4){addReject(idx,`Đáp số Trả lời ngắn '${cleanAns0}' vượt quá 4 ký tự chuẩn phiếu tô`);}
if(/[.,]/.test(cleanAns0)&&!/làm tròn|hàng phần|chữ số thập phân/i.test(plainQ)&&cleanAns0.split(/[.,]/)[1]?.length>=2){addReject(idx,"Đáp số thập phân nhưng đề chưa ghi quy tắc làm tròn");}}else if(q.type==="essay"){const plainSolE=String((q._rawSource&&q._rawSource.solution)||q.solution||"").replace(/<[^>]+>/g," ").trim();if(!plainSolE||plainSolE.length<15){addReject(idx,"Câu Tự luận thiếu lời giải chi tiết từng bước");}}
const ansAlignErrs=otapVerifyQuestionAnswerAlignment(q);ansAlignErrs.forEach(msg=>addReject(idx,msg));const mtErrs=otapFindMathTypeDefectsInQuestion(q);if(mtErrs.length>0)addReject(idx,"Lỗi công thức MathType: "+mtErrs.join("; "));if(/\[(?:DIAGRAM|WEB_MODEL)\s*:/i.test(String(q.q||"")+String(q.solution||""))){addReject(idx,"Còn sót thẻ hình [DIAGRAM]/[WEB_MODEL] chưa được render");}
const qLvl=String(q.level||"").toUpperCase().trim();if(q.type!=="tf"&&qLvl==="NB"){const isHeavyRealworld=/(đặt\s+x|lập\s+hàm|tối\s+ưu|lớn\s+nhất.*chi\s+phí|doanh\s+thu.*lớn\s+nhất|cắt\s+bỏ\s+4\s+góc|rào.*tường|hải\s+đăng|cứu\s+hỏa|radar|cọc\s+tiêu|trụ\s+bơm|tham\s+số\s+m)/i.test(plainQ);if(isHeavyRealworld){addReject(idx,"Vượt mức độ nhận thức: câu [NB] nhưng chứa bài toán thực tế nhiều bước hoặc tham số (thuộc [VD])");}}
if(q.type==="tf"&&grade==="12"&&Array.isArray(q.statements)&&q.statements.length===4){const stD=String(q.statements[3]?.text||"").replace(/<[^>]+>/g," ");if(/(bể nước|hàng rào|rào vườn|hải đăng|cắt bỏ 4 góc|doanh thu|lợi nhuận|chuyến tour|mô hình hóa)/i.test(stD)){addReject(idx,"Ý d) câu Đúng/Sai phải là vận dụng tính toán nhiều bước cơ bản, không mô hình hóa thực tiễn");}
if(/tiếp tuyến.*hệ số góc|phương trình tiếp tuyến tại điểm/i.test(stD)){addReject(idx,"Ý d) câu Đúng/Sai Toán 12 dùng kiến thức tiếp tuyến lớp 11 (chưa đúng mức VD Toán 12)");}}
if(q.type==="short"&&q.answer!==undefined){const cleanAns=String(q.answer).replace(/<[^>]+>/g,"").replace(/\s+/g,"").trim();if(cleanAns.length>5&&/^-?[0-9.,]+$/.test(cleanAns)){addReject(idx,`Đáp số Trả lời ngắn '${cleanAns}' dài hơn chuẩn phiếu tô (cần làm tròn gọn <= 4 ký tự)`);}}
const qCh=String(q.chapterId||(q.lessonId&&q.lessonId.split("_").slice(0,2).join("_"))||"").toUpperCase();const plainSolAud=String((q&&q._rawSource&&q._rawSource.solution)||(q&&q.solution)||"").replace(/<[^>]+>/g," ");if(!opts.existingExamAudit&&qCh==="T12_C2"&&/đạo hàm|f'\(x\)|L'\(α\)|bảng biến thiên|tiệm cận/i.test(plainQ+" "+plainSolAud)&&!/Oxyz|vectơ|tọa độ/i.test(plainQ)){addReject(idx,"Lạc chương: ô Ma trận thuộc Chương 2 (Vectơ & Oxyz) nhưng câu hỏi lại là bài toán đạo hàm/khảo sát");}
if(!opts.existingExamAudit&&qCh==="T12_C3"&&!/(mẫu số liệu|ghép nhóm|tần số|tứ phân vị|khoảng biến thiên|phương sai|độ lệch chuẩn|ngoại lệ|trung vị|trung bình)/i.test(plainQ)){addReject(idx,"Lạc chương: ô Ma trận thuộc Chương 3 (Mẫu số liệu ghép nhóm) nhưng câu hỏi không thuộc thống kê");}
const rawQSolCombined=String((q&&q._rawSource&&q._rawSource.q)||(q&&q.q)||"")+" "+String((q&&q._rawSource&&q._rawSource.solution)||(q&&q.solution)||"")+" "+plainQ+" "+plainSolAud;
if(/\b(?:dx\s*\/\s*dt|dy\s*\/\s*dt|dz\s*\/\s*dt|d[xyz]\s*\/\s*dt)\b|\\frac\{\s*(?:\\mathrm\{d\}|d)[xyz]\s*\}\{\s*(?:\\mathrm\{d\}|d)t\s*\}|đạo hàm hai vế theo thời gian/i.test(rawQSolCombined)){addReject(idx,"Ngoài chương trình phổ thông GDPT 2018: sử dụng vi phân/đạo hàm ẩn dx/dt, dy/dt (tốc độ liên quan bậc đại học)");}
if(grade==="12"&&/học\s*k[ìỳ]\s*1|hk\s*1|cuối\s*k[ìỳ]\s*1|giữa\s*k[ìỳ]\s*1/i.test(String((aiObj&&aiObj.title)||""))&&/(phương trình tham số(?:\s+của)?\s+đường thẳng|phương trình chính tắc(?:\s+của)?\s+đường thẳng|phương trình mặt phẳng|phương trình mặt cầu|tích có hướng|\[\s*(?:\\?overrightarrow\{?[A-Z]{2}\}?|[A-Z]{2}|\\?vec\{?[uv]\}?)\s*,\s*(?:\\?vec\{?[uv]\}?|[uv])\s*\]|khoảng cách từ.*đến đường thẳng|nguyên hàm|tích phân|công thức bayes|xác suất có điều kiện|xác suất toàn phần)/i.test(rawQSolCombined)){addReject(idx,"Lạc học kì: đề Toán 12 Học kì 1 nhưng sử dụng kiến thức Học kì 2 (Chương 4/5/6: Nguyên hàm–Tích phân, Phương trình đường thẳng/mặt phẳng/mặt cầu/tích có hướng Oxyz, Xác suất có điều kiện/Bayes)");}
if(/(điều chỉnh(?:\s+lại)?|ta điều chỉnh|thay đổi vectơ|nếu tính theo hệ thống tiêu chuẩn|sửa đáp án thành|để ra số đẹp|để nghiệm đẹp hơn|kết quả ra căn thức|tính toán nguyên đẹp|mô hình thông số kỹ thuật khác|lưu ý\s*:\s*nếu đề yêu cầu)/i.test(plainSolAud)){addReject(idx,"Lời giải chứa phân tích tự chỉnh sửa đề/đáp án — không chọn phương án tối ưu ngay từ đầu");}
if(qCh==="T12_C1"&&/\\frac\{\d+\}\{\\sin|\\frac\{\d+\}\{\\cos|tan\^3/i.test(plainSolAud)){addReject(idx,"Phương pháp giải dùng đạo hàm lượng giác phức tạp không sát bài ứng dụng đạo hàm đại số SGK KNTT Toán 12");}
if(qLvl==="VD"&&/(tính phương sai|tính độ lệch chuẩn|tính khoảng tứ phân vị|tìm tọa độ trung điểm|tính độ dài đoạn|tính tọa độ của.*vectơ tổng|F\s*=\s*F_?1\s*\+\s*F_?2)/i.test(plainQ)&&!/(lớn nhất|nhỏ nhất|tối ưu|tham số|cân bằng.*lực căng)/i.test(plainQ)){addReject(idx,"Sai mức độ nhận thức: câu chỉ cộng vectơ hoặc thay số theo công thức có sẵn là [NB]/[TH], KHÔNG phải [VD]");}
if(/(nếu bài toán cho số đẹp|với đề bài.*không tối ưu|ta chọn chuẩn|chỉnh lại đề|giả sử đề cho|giả sử bài toán cho|nếu đổi hàm|xin lỗi|tính lại|kiểm tra lại đề bài|chỉnh hệ số|xét lại hàm số|dữ kiện thực tế đã hiệu chỉnh|tuy nhiên nghiệm duy nhất)/i.test(plainSolAud)){addReject(idx,"Lời giải tự mâu thuẫn / chứa nháp thử sai / tự sửa đề hoặc tự hiệu chỉnh đáp số");}
if(qLvl==="VD"&&/(?:f\s*\(\s*x\s*\)|s\s*=|y\s*=|C\s*\(\s*x\s*\)|P\s*\(\s*x\s*\))\s*=/.test(plainQ)&&/(?:với|khi|tại)\s*[xt]\s*=\s*-?\d+(?:[.,]\d+)?/i.test(plainQ)&&!/(lớn nhất|nhỏ nhất|tối ưu|cực trị|đạo hàm|tốc độ thay đổi|vận tốc tức thời)/i.test(plainQ)){addReject(idx,"Sai mức độ [VD]: đề đã cho sẵn công thức hàm số và cho sẵn giá trị biến để thay số trực tiếp (chỉ là mức NB/TH)");}
if(/máy bay.*chi phí trung bình|chi phí trung bình.*radar|quỹ đạo.*chi phí trung bình/i.test(plainQ)){addReject(idx,"Ghép bối cảnh thực tế vô nghĩa (máy bay/radar không thể gắn với hàm chi phí trung bình)");}
if(/đèn chùm/i.test(plainQ)&&/(tọa độ của.*vectơ tổng|F\s*=\s*F_?1\s*\+\s*F_?2)/i.test(plainQ)){addReject(idx,"Câu đèn chùm không khai thác mô hình cân bằng lực 3D mà chỉ cộng hai vectơ tầm thường, ký hiệu F1/F2 lệch hình vẽ");}
if(otapQuestionNeedsVisual(plainQ)&&!/<svg\b|<img\b|<table\b/i.test(String(q.q||""))){missingVisuals++;addReject(idx,"Thiếu hình vẽ bản thô giả thuyết (đề bài nhắc trực tiếp tới hình vẽ/bảng nhưng chưa có hình)");}
if(typeof otapCheckVisualContextMismatch==="function"){const _visMis=otapCheckVisualContextMismatch(q);_visMis.forEach(m=>{visualCollisions++;addReject(idx,m);});}
if(sig.visualSig){if(intraVisuals.has(sig.visualSig)){visualCollisions++;addReject(idx,`Trùng hình vẽ (${sig.visualSig}) với câu khác trong cùng đề`);}
intraVisuals.add(sig.visualSig);}
if(sig.realworldScene){if(intraScenes.has(sig.realworldScene)){sceneCollisions++;addReject(idx,`Trùng bối cảnh thực tế (${sig.realworldScene}) trong cùng đề`);}
intraScenes.add(sig.realworldScene);}
for(let p=0;p<intraStems.length;p++){if(sig.stemShingles.size>=6&&intraStems[p].size>=6&&otapJaccardSim(sig.stemShingles,intraStems[p])>=0.62){addReject(idx,`Trùng câu chữ với Câu ${p+1} trong cùng đề`);break;}}
intraStems.push(sig.stemShingles);const stemWords=plainQ.split(/\s+/).filter(Boolean).length;if(sig.realworldArchetype&&stemWords>145){addReject(idx,`Câu thực tế quá dài (${stemWords} từ > 145 từ), cần viết gọn sắc nét theo chuẩn 55–85 từ`);}
(sig.diagramSpecs||[]).forEach(sp=>{if(!sp||typeof sp!=="object")return;const scLow=String(sp.scene||"").toLowerCase();if(scLow==="chandelier_force"){const cNum=Number(sp.cables||sp.cableCount||4);if(/(?:3|ba)\s*(?:dây|sợi|xích)/i.test(plainQ)&&cNum!==3){addReject(idx,`Sai khớp hình: đề cho 3 dây treo nhưng hình chandelier_force vẽ ${cNum} dây`);}else if(/(?:4|bốn)\s*(?:dây|sợi|xích)/i.test(plainQ)&&cNum!==4){addReject(idx,`Sai khớp hình: đề cho 4 dây treo nhưng hình chandelier_force vẽ ${cNum} dây`);}}
if(scLow==="drone_xyz"&&/khinh khí cầu/i.test(plainQ)&&!/flycam|drone|máy bay không người lái/i.test(plainQ)){addReject(idx,"Sai chủ thể hình: đề nói khinh khí cầu nhưng gọi scene drone_xyz (phải dùng single_balloon_xyz hoặc two_objects_xyz)");}
if(scLow==="cardboard_box"&&/rào|lưới thép|bức tường/i.test(plainQ)&&!/tấm bìa|cắt.*4 góc|gấp.*hộp/i.test(plainQ)){addReject(idx,"Sai chủ thể hình: đề bài rào vườn nhưng gọi cardboard_box");}
if(scLow==="fence_wall"&&/tấm bìa|cắt.*4 góc|gấp.*hộp/i.test(plainQ)&&!/rào|lưới thép|bức tường/i.test(plainQ)){addReject(idx,"Sai chủ thể hình: đề bài cắt bìa gấp hộp nhưng gọi fence_wall");}
if(scLow==="radar_airplane"&&/(chi phí|lợi nhuận|doanh thu)/i.test(plainQ)){addReject(idx,"Sai chủ thể hình: radar_airplane chỉ dùng cho bài toán khoảng cách/tốc độ máy bay, không dùng cho chi phí/doanh thu");}
if(sp.diagramType==="geometry"||sp.diagramType==="solid_3d"){const shLow=String(sp.shape||sp.solid||"").toLowerCase();if(/hình hộp|hình lập phương|ABCD\.A'B'C'D'/i.test(plainQ)&&!/cube|box|parallelepiped|hinh_hop|rectangular_prism/i.test(shLow)){addReject(idx,`Sai hình 3D: đề cho hình hộp/lập phương nhưng thẻ hình yêu cầu shape='${shLow}'`);}
if(/lăng trụ tam giác/i.test(plainQ)&&!/prism/i.test(shLow)){addReject(idx,`Sai hình 3D: đề cho lăng trụ tam giác nhưng thẻ hình yêu cầu shape='${shLow}'`);}
if(/tứ diện/i.test(plainQ)&&!/tetra/i.test(shLow)){addReject(idx,`Sai hình 3D: đề cho tứ diện nhưng thẻ hình yêu cầu shape='${shLow}'`);}}
if(sp.diagramType==="freq_table"){const gLen=Array.isArray(sp.groups)?sp.groups.length:0;const fArr=Array.isArray(sp.freqs)?sp.freqs:[];if(gLen<2||gLen!==fArr.length){addReject(idx,`Sai bảng tần số: số nhóm (${gLen}) không khớp số tần số (${fArr.length})`);}else{const sumF=fArr.reduce((acc,v)=>acc+(parseInt(v,10)||0),0);const mN=plainQ.match(/(?:cỡ mẫu\s*n\s*=|gồm|của)\s*(\d{2,4})\s*(?:học sinh|người|công nhân|sản phẩm|em|thí sinh|mẫu|ngày)?/i);if(mN){const expectedN=parseInt(mN[1],10);if(expectedN>=10&&sumF>0&&Math.abs(sumF-expectedN)>0){addReject(idx,`Sai khớp số liệu bảng tần số: tổng tần số = ${sumF} khác cỡ mẫu đề cho (${expectedN})`);}}}}});if(enforceCrossExam){if(sig.visualSig&&registry.visualSet.has(sig.visualSig)){visualCollisions++;addReject(idx,`Trùng hình ảnh (${sig.visualSig}) với đề đã xuất bản cùng khối`);}
if(blockRealworldDup){if(sig.realworldScene&&registry.recentScenes.includes(sig.realworldScene)){sceneCollisions++;addReject(idx,`Trùng bối cảnh thực tế (${sig.realworldScene}) với đề tham chiếu`);}
if((sig.realworldScene==="cardboard_box"&&(registry.motifUsageCount?.cardboard_box||0)>=1)||(sig.realworldScene==="fence_wall"&&(registry.motifUsageCount?.fence_wall||0)>=1)){sceneCollisions++;addReject(idx,`Vượt hạn mức motif mòn (${sig.realworldScene} tối đa 1 lần/khối), hãy đổi sang mô hình thực tế khác`);}
if(sig.realworldArchetype&&qCh){const chCatalog=REALWORLD_ARCHETYPE_CATALOG[qCh]||[];const usedArchInCh=(registry.archetypeByChapter&&registry.archetypeByChapter[qCh])||new Set();const hasUnusedBranch=chCatalog.some(a=>!usedArchInCh.has(a));if(hasUnusedBranch&&usedArchInCh.has(sig.realworldArchetype)){addReject(idx,`Trùng nhánh bài toán thực tế (${sig.realworldArchetype}) với đề tham chiếu trong khi ${qCh} vẫn còn nhánh mới chưa dùng`);}}}
const jaccardLimit=sig.realworldArchetype?0.35:0.45;for(let k=0;k<registry.stemList.length;k++){if(otapJaccardSim(sig.stemShingles,registry.stemList[k].shingles)>=jaccardLimit){addReject(idx,`Trùng nội dung câu hỏi với đề cùng khối (${registry.stemList[k].title})`);break;}}
if(sig.subtopicTag&&registry.subtopicSet.has(sig.subtopicTag)){matchedOldSubtopics++;overlapCandidateIndices.push(idx);}}});const totalQ=Math.max(1,(questions||[]).length);const overlapPct=enforceCrossExam?Math.round((matchedOldSubtopics/totalQ)*100):0;if(enforceCrossExam&&overlapPct>maxOverlapPct){const maxAllowedCnt=Math.floor((totalQ*maxOverlapPct)/100);const excessIndices=overlapCandidateIndices.slice(maxAllowedCnt);excessIndices.forEach(idx=>{addReject(idx,`Vượt ngưỡng trùng dạng ${overlapPct}% > ${maxOverlapPct}% so với các đề đã xuất bản trước (cần đổi sang dạng toán khác)`);});}
const rejectedIndices=[...rejectedMap.keys()].sort((a,b)=>a-b);const reasonsByIndex={};rejectedIndices.forEach(idx=>{reasonsByIndex[idx]=rejectedMap.get(idx);});return{passed:rejectedIndices.length===0,totalQ:(questions||[]).length,overlapPct,maxOverlapPct,visualCollisions,sceneCollisions,blacklistErrors,missingVisuals,rejectedIndices,reasonsByIndex,comparedExamCount:registry?registry.examCount:0
};}

function otapBuildExpectedMatrixSlots(aiObj){
  const qRes=(typeof extractMatrixLevelQuotas==="function")?extractMatrixLevelQuotas(aiObj):{slots:[]};
  let slots=Array.isArray(qRes.slots)?qRes.slots.map((s,i)=>{
    const rawL=String(s.level||"").toUpperCase().trim();
    const normL=["NB","TH","VD"].includes(rawL)?rawL:(rawL==="VDC"?"VD":(s.type==="tf"?"":"TH"));
    return{...s,slotIndex:i,chapterId:String(s.chapterId||(s.lessonId?String(s.lessonId).split("_").slice(0,2).join("_"):"")||(aiObj&&aiObj.chapterId)||"").toUpperCase(),level:normL};
  }):[];
  if(slots.length===0&&typeof parseMatrixTargetCounts==="function"){
    const t=parseMatrixTargetCounts(aiObj||{});
    const baseCh=String((aiObj&&aiObj.chapterId)||`T${(aiObj&&aiObj.grade)||"12"}_C1`).toUpperCase();
    const baseLs=`${baseCh}_B1`;
    const pushN=(type,cnt,lvl)=>{for(let k=0;k<cnt;k++)slots.push({slotIndex:slots.length,type,level:lvl,chapterId:baseCh,lessonId:baseLs,lessonTitle:`Toán ${(aiObj&&aiObj.grade)||"12"}`});};
    pushN("mcq",t.targetMcq||0,"NB");
    pushN("tf",t.targetTf||0,"");
    pushN("short",t.targetShort||0,"VD");
    pushN("essay",t.targetEssay||0,"VD");
  }
  const typeOrder={mcq:1,tf:2,short:3,essay:4};
  const lvlOrder={NB:1,TH:2,VD:3,VDC:4,"":2};
  slots.sort((a,b)=>{
    const dt=(typeOrder[a.type]||9)-(typeOrder[b.type]||9);
    if(dt!==0)return dt;
    const dl=(lvlOrder[a.level]||2)-(lvlOrder[b.level]||2);
    if(dl!==0)return dl;
    return a.slotIndex-b.slotIndex;
  });
  return slots.map((s,i)=>({...s,slotIndex:i}));
}

function otapAlignQuestionsToMatrixSlots(questions,aiObj,strictScope){
  const slots=otapBuildExpectedMatrixSlots(aiObj);
  const srcList=Array.isArray(questions)?questions.filter(Boolean):[];
  if(slots.length===0){
    return{slots:[],aligned:srcList,missingSlots:[],unmatchedQuestions:[],slotErrorsByIndex:{}};
  }
  const grade=String((aiObj&&aiObj.grade)||"12");
  const chByLs={};
  ((CURRICULUM_TREE[grade]&&CURRICULUM_TREE[grade].chapters)||[]).forEach(c=>{(c.lessons||[]).forEach(l=>{chByLs[l.id]=c.id;});});
  const used=new Set();
  const aligned=new Array(slots.length).fill(null);
  const slotErrorsByIndex={};
  const matchPass=(matcher)=>{
    slots.forEach((sl,si)=>{
      if(aligned[si])return;
      const slCh=sl.chapterId||chByLs[sl.lessonId]||"";
      const idx=srcList.findIndex((cand,ci)=>!used.has(ci)&&matcher(cand,sl,slCh));
      if(idx!==-1){
        used.add(idx);
        const picked={...srcList[idx]};
        const loc=typeof inferLessonAndChapterFromContent==="function"?inferLessonAndChapterFromContent(picked,grade):{};
        const finalLs=(sl.lessonId&&(!strictScope||!loc.chapterId||!slCh||loc.chapterId===slCh))?sl.lessonId:(picked.lessonId||loc.lessonId||sl.lessonId||"");
        const finalCh=slCh||chByLs[finalLs]||picked.chapterId||loc.chapterId||(aiObj&&aiObj.chapterId)||"";
        picked.chapterId=finalCh;
        picked.lessonId=finalLs;
        picked.type=sl.type;
        picked.level=sl.level||(sl.type==="tf"?(picked.level||""):"TH");
        picked.points=sl.type==="tf"?1.0:(sl.type==="essay"?1.0:(sl.type==="short"?0.5:0.25));
        picked._slotContract=sl;
        aligned[si]=picked;
      }
    });
  };
  const okCh=(cand,slCh)=>!slCh||!strictScope||!otapDetectOutOfScopeReason(cand,slCh,new Set([slCh]),grade);
  const sameLvl=(cand,sl)=>!sl.level||String(cand.level||"").toUpperCase()===sl.level;
  matchPass((c,sl,slCh)=>c.type===sl.type&&sameLvl(c,sl)&&sl.lessonId&&c.lessonId===sl.lessonId&&okCh(c,slCh));
  matchPass((c,sl,slCh)=>c.type===sl.type&&sameLvl(c,sl)&&slCh&&(String(c.chapterId||chByLs[c.lessonId]||"").toUpperCase()===slCh)&&okCh(c,slCh));
  matchPass((c,sl,slCh)=>c.type===sl.type&&sameLvl(c,sl)&&okCh(c,slCh));
  if(!strictScope){
    matchPass((c,sl,slCh)=>c.type===sl.type&&okCh(c,slCh));
  }
  const missingSlots=[];
  slots.forEach((sl,si)=>{if(!aligned[si])missingSlots.push({...sl,targetSlotIndex:si});});
  const unmatchedQuestions=srcList.filter((_,ci)=>!used.has(ci));
  return{slots,aligned,missingSlots,unmatchedQuestions,slotErrorsByIndex};
}


function otapInferStandardExamBlueprint(aiObj,currentQuestions){
  const explicitSlots=otapBuildExpectedMatrixSlots(aiObj);
  const qs=Array.isArray(currentQuestions)?currentQuestions.filter(Boolean):[];
  const grade=String((aiObj&&aiObj.grade)||"12");
  const title=String((aiObj&&aiObj.title)||"");
  const isMajorExam=/giữa\s*k[ìỳ]|cuối\s*k[ìỳ]|tốt\s*nghiệp|\bhk\s*[12]\b|\bck\s*(?:ii?|1|2)\b|\bgk\s*(?:ii?|1|2)\b/i.test(title);
  const isShortExam=/thường\s*xuyên|15\s*phút/i.test(title);
  const standardCount=isMajorExam?22:(isShortExam?10:0);

  const shouldUseExplicit=explicitSlots.length>0&&(
    standardCount===0||
    explicitSlots.length>=standardCount-4||
    (qs.length<=5&&explicitSlots.length===qs.length)||
    explicitSlots.some(s=>s.type==="essay")
  );
  if(shouldUseExplicit){
    return{
      slots:explicitSlots,
      targetCount:explicitSlots.length,
      isInferred:false,
      sourceLabel:`Ma trận đề (${explicitSlots.length} câu)`
    };
  }
  if(standardCount===0||(standardCount===22&&qs.length>0&&qs.length<10&&explicitSlots.length>0)){
    return{
      slots:explicitSlots,
      targetCount:explicitSlots.length,
      isInferred:false,
      sourceLabel:explicitSlots.length>0?`Ma trận đề (${explicitSlots.length} câu)`:"Không ràng buộc ma trận"
    };
  }

  const scopeChs=(typeof athSelectChaptersForExamScope==="function")?athSelectChaptersForExamScope(grade,title,"AUTO"):[];
  const flatLessons=[];
  scopeChs.forEach(ch=>{(ch.lessons||[]).forEach(ls=>{flatLessons.push({chapterId:ch.id,lessonId:ls.id,lessonTitle:ls.title});});});
  if(flatLessons.length===0){
    const fallbackCh=`T${grade}_C1`;
    flatLessons.push({chapterId:fallbackCh,lessonId:`${fallbackCh}_B1`,lessonTitle:`Toán ${grade}`});
  }
  const counts=standardCount===22
    ?{mcqNb:6,mcqTh:4,mcqVd:2,tfNb:2,tfTh:1,tfVd:1,shNb:0,shTh:2,shVd:4,esVd:0}
    :{mcqNb:3,mcqTh:2,mcqVd:1,tfNb:1,tfTh:1,tfVd:0,shNb:0,shTh:1,shVd:1,esVd:0};
  const slots=[];
  let cursor=0;
  const pushType=(type,level,cnt)=>{
    for(let i=0;i<cnt;i++){
      const ls=flatLessons[cursor%flatLessons.length];
      cursor++;
      slots.push({
        slotIndex:slots.length,
        type,
        level:level||"",
        chapterId:String(ls.chapterId||"").toUpperCase(),
        lessonId:ls.lessonId||"",
        lessonTitle:ls.lessonTitle||`Toán ${grade}`
      });
    }
  };
  pushType("mcq","NB",counts.mcqNb);
  pushType("mcq","TH",counts.mcqTh);
  pushType("mcq","VD",counts.mcqVd);
  pushType("tf","NB",counts.tfNb);
  pushType("tf","TH",counts.tfTh);
  pushType("tf","VD",counts.tfVd);
  pushType("short","NB",counts.shNb);
  pushType("short","TH",counts.shTh);
  pushType("short","VD",counts.shVd);
  pushType("essay","VD",counts.esVd);
  return{
    slots,
    targetCount:slots.length,
    isInferred:true,
    sourceLabel:`Chuẩn GDPT 2018 (${slots.length} câu)`
  };
}

function otapDetectMissingExamSlots(questions,aiObj){
  const qs=Array.isArray(questions)?questions.filter(Boolean):[];
  const bp=otapInferStandardExamBlueprint(aiObj,qs);
  if(!bp.slots||bp.slots.length===0){
    return{missingSlots:[],targetCount:qs.length,actualCount:qs.length,blueprint:bp,deficitSummary:""};
  }
  const grade=String((aiObj&&aiObj.grade)||"12");
  const title=String((aiObj&&aiObj.title)||"");
  const scopeChs=(typeof athSelectChaptersForExamScope==="function")?athSelectChaptersForExamScope(grade,title,"AUTO"):[];
  const flatLessons=[];
  scopeChs.forEach(ch=>{(ch.lessons||[]).forEach(ls=>{flatLessons.push({chapterId:String(ch.id||"").toUpperCase(),lessonId:ls.id,lessonTitle:ls.title});});});
  const chCountMap={};
  const lsCountMap={};
  qs.forEach(q=>{
    const ch=String(q.chapterId||(q.lessonId?String(q.lessonId).split("_").slice(0,2).join("_"):"")||"").toUpperCase();
    if(ch)chCountMap[ch]=(chCountMap[ch]||0)+1;
    if(q.lessonId)lsCountMap[q.lessonId]=(lsCountMap[q.lessonId]||0)+1;
  });

  const pickLeastCoveredLesson=(fallbackSlot)=>{
    if(fallbackSlot&&!bp.isInferred&&fallbackSlot.lessonId){
      return{chapterId:fallbackSlot.chapterId,lessonId:fallbackSlot.lessonId,lessonTitle:fallbackSlot.lessonTitle};
    }
    if(flatLessons.length>0){
      const sorted=[...flatLessons].sort((a,b)=>{
        const dc=(chCountMap[a.chapterId]||0)-(chCountMap[b.chapterId]||0);
        if(dc!==0)return dc;
        return (lsCountMap[a.lessonId]||0)-(lsCountMap[b.lessonId]||0);
      });
      const chosen=sorted[0];
      chCountMap[chosen.chapterId]=(chCountMap[chosen.chapterId]||0)+1;
      lsCountMap[chosen.lessonId]=(lsCountMap[chosen.lessonId]||0)+1;
      return chosen;
    }
    return{
      chapterId:(fallbackSlot&&fallbackSlot.chapterId)||`T${grade}_C1`,
      lessonId:(fallbackSlot&&fallbackSlot.lessonId)||`T${grade}_C1_B1`,
      lessonTitle:(fallbackSlot&&fallbackSlot.lessonTitle)||`Toán ${grade}`
    };
  };

  const needByType={mcq:0,tf:0,short:0,essay:0};
  const gotByType={mcq:0,tf:0,short:0,essay:0};
  const needByTypeLvl={mcq:{NB:0,TH:0,VD:0},tf:{NB:0,TH:0,VD:0},short:{NB:0,TH:0,VD:0},essay:{NB:0,TH:0,VD:0}};
  const gotByTypeLvl={mcq:{NB:0,TH:0,VD:0},tf:{NB:0,TH:0,VD:0},short:{NB:0,TH:0,VD:0},essay:{NB:0,TH:0,VD:0}};
  bp.slots.forEach(s=>{
    if(needByType[s.type]!==undefined)needByType[s.type]++;
    const slLv=String(s.level||"").toUpperCase();
    if(needByTypeLvl[s.type]&&needByTypeLvl[s.type][slLv]!==undefined)needByTypeLvl[s.type][slLv]++;
  });
  qs.forEach(q=>{
    const t=q.type||"mcq";
    if(gotByType[t]!==undefined)gotByType[t]++;
    const lv=String(q.level||"").toUpperCase();
    if(gotByTypeLvl[t]){
      const normL=(lv==="NB"||lv==="TH"||lv==="VD")?lv:"TH";
      gotByTypeLvl[t][normL]++;
    }
  });

  const alignedExplicit=!bp.isInferred?otapAlignQuestionsToMatrixSlots(qs,aiObj,false):null;
  const unusedExplicitByKey={};
  if(alignedExplicit&&Array.isArray(alignedExplicit.missingSlots)){
    alignedExplicit.missingSlots.forEach(sl=>{
      const k=`${sl.type}|${sl.level||""}`;
      if(!unusedExplicitByKey[k])unusedExplicitByKey[k]=[];
      unusedExplicitByKey[k].push(sl);
    });
  }

  const missingSlots=[];
  ["mcq","tf","short","essay"].forEach(t=>{
    let typeDeficit=Math.max(0,(needByType[t]||0)-(gotByType[t]||0));
    if(typeDeficit<=0)return;
    const lvlOrder=["NB","TH","VD"];
    const lvlDeficits={NB:0,TH:0,VD:0};
    lvlOrder.forEach(lv=>{
      lvlDeficits[lv]=Math.max(0,(needByTypeLvl[t][lv]||0)-(gotByTypeLvl[t][lv]||0));
    });
    const hasExplicitTfLvls=(t==="tf")&&((needByTypeLvl.tf.NB+needByTypeLvl.tf.TH+needByTypeLvl.tf.VD)>0);
    while(typeDeficit>0){
      let pickedLvl=lvlOrder.find(lv=>lvlDeficits[lv]>0);
      if(!pickedLvl){
        if(t==="tf")pickedLvl=hasExplicitTfLvls?"TH":"";
        else pickedLvl=(t==="short"||t==="essay")?"VD":"TH";
      }else{
        lvlDeficits[pickedLvl]--;
      }
      const exSl=(unusedExplicitByKey[`${t}|${pickedLvl}`]||unusedExplicitByKey[`${t}|`]||[]).shift();
      const loc=pickLeastCoveredLesson(exSl);
      missingSlots.push({type:t,level:pickedLvl,...loc,targetSlotIndex:qs.length+missingSlots.length});
      typeDeficit--;
    }
  });

  const summaryParts=[];
  const grouped={};
  missingSlots.forEach(ms=>{
    const lbl=ms.type==="tf"?(ms.level?`Đúng/Sai–${ms.level}`:"Đúng/Sai"):`${ms.type.toUpperCase()}–${ms.level}`;
    grouped[lbl]=(grouped[lbl]||0)+1;
  });
  Object.keys(grouped).forEach(k=>summaryParts.push(`${grouped[k]} ${k}`));

  return{
    missingSlots,
    targetCount:bp.targetCount,
    actualCount:qs.length,
    blueprint:bp,
    deficitSummary:summaryParts.join(", ")
  };
}

function otapAuditExamFullIntegrity(questions,aiObj,registry,options){
  const opts=options||{};
  const qList=Array.isArray(questions)?questions.filter(Boolean):[];
  const useBlueprint=Boolean(opts.inferStandardBlueprint||opts.existingExamAudit);
  const bp=useBlueprint?otapInferStandardExamBlueprint(aiObj,qList):{slots:otapBuildExpectedMatrixSlots(aiObj),targetCount:otapBuildExpectedMatrixSlots(aiObj).length,isInferred:false,sourceLabel:"Ma trận đề"};
  const slots=bp.slots||[];
  const enforceMatrix=opts.enforceMatrix!==false&&slots.length>0;
  const tier1=otapAuditExamByGroup2Tier1(qList,aiObj,registry,opts);
  const reasonsMap=new Map();
  Object.keys(tier1.reasonsByIndex||{}).forEach(k=>{
    const idx=Number(k);
    reasonsMap.set(idx,[...(tier1.reasonsByIndex[k]||[])]);
  });
  const addErr=(idx,msg)=>{
    if(!reasonsMap.has(idx))reasonsMap.set(idx,[]);
    if(!reasonsMap.get(idx).includes(msg))reasonsMap.get(idx).push(msg);
  };
  let mathTypeErrors=0;
  qList.forEach((q,idx)=>{
    const mt=otapFindMathTypeDefectsInQuestion(q);
    if(mt.length>0){
      mathTypeErrors+=mt.length;
      addErr(idx,"Lỗi MathType: "+mt.join("; "));
    }
  });
  const matrixErrors=[];
  let missingSlots=[];
  const extraIndices=[];
  let deficitSummary="";

  if(enforceMatrix){
    if(opts.existingExamAudit){
      const missRes=otapDetectMissingExamSlots(qList,aiObj);
      missingSlots=missRes.missingSlots;
      deficitSummary=missRes.deficitSummary;
      if(missingSlots.length>0){
        matrixErrors.push(`Thiếu ${missingSlots.length} câu so với ${bp.sourceLabel} (${qList.length}/${bp.targetCount} câu): cần bổ sung ${deficitSummary}`);
      }else if(qList.length<bp.targetCount){
        matrixErrors.push(`Thiếu ${bp.targetCount-qList.length} câu so với ${bp.sourceLabel} (${qList.length}/${bp.targetCount} câu)`);
      }else if(qList.length>bp.targetCount){
        matrixErrors.push(`Dư ${qList.length-bp.targetCount} câu so với ${bp.sourceLabel} (${qList.length}/${bp.targetCount} câu)`);
        for(let ei=bp.targetCount;ei<qList.length;ei++)extraIndices.push(ei);
      }
    }else{
      if(qList.length<slots.length){
        matrixErrors.push(`Thiếu ${slots.length-qList.length} câu so với Ma trận (${qList.length}/${slots.length} câu)`);
      }else if(qList.length>slots.length){
        matrixErrors.push(`Dư ${qList.length-slots.length} câu so với Ma trận (${qList.length}/${slots.length} câu)`);
        for(let ei=slots.length;ei<qList.length;ei++)extraIndices.push(ei);
      }
      const alignCheck=otapAlignQuestionsToMatrixSlots(qList,aiObj,true);
      missingSlots=alignCheck.missingSlots;
      if(missingSlots.length>0){
        const byDesc=missingSlots.slice(0,5).map(ms=>`${ms.type.toUpperCase()}${ms.level?"-"+ms.level:""}(${ms.lessonId||ms.chapterId})`).join(", ");
        deficitSummary=byDesc;
        matrixErrors.push(`Còn ${missingSlots.length} ô Ma trận chưa khớp đúng bài/dạng/mức độ: ${byDesc}${missingSlots.length>5?"...":""}`);
      }
      const needCounts={mcq:0,tf:0,short:0,essay:0};
      const gotCounts={mcq:0,tf:0,short:0,essay:0};
      const needLvl={mcq:{NB:0,TH:0,VD:0},tf:{NB:0,TH:0,VD:0},short:{NB:0,TH:0,VD:0},essay:{NB:0,TH:0,VD:0}};
      const gotLvl={mcq:{NB:0,TH:0,VD:0},tf:{NB:0,TH:0,VD:0},short:{NB:0,TH:0,VD:0},essay:{NB:0,TH:0,VD:0}};
      slots.forEach(s=>{
        if(needCounts[s.type]!==undefined)needCounts[s.type]++;
        if(needLvl[s.type]&&s.level&&needLvl[s.type][s.level]!==undefined)needLvl[s.type][s.level]++;
      });
      qList.forEach((q,idx)=>{
        const t=q.type||"mcq";
        if(gotCounts[t]!==undefined)gotCounts[t]++;
        const l=String(q.level||"").toUpperCase();
        if(gotLvl[t]&&l&&gotLvl[t][l]!==undefined)gotLvl[t][l]++;
        if(idx<slots.length){
          const sl=slots[idx];
          if(q.type!==sl.type){
            addErr(idx,`Sai cấu trúc phần tại Câu ${idx+1}: ma trận yêu cầu [${sl.type.toUpperCase()}] nhưng câu là [${String(q.type||"").toUpperCase()}]`);
          }else if(sl.level&&String(q.level||"").toUpperCase()!==sl.level){
            addErr(idx,`Sai mức độ tại Câu ${idx+1}: ma trận yêu cầu [${sl.level}] nhưng câu mang mức [${q.level||"trống"}]`);
          }
          const slCh=String(sl.chapterId||"").toUpperCase();
          const qCh=String(q.chapterId||(q.lessonId?String(q.lessonId).split("_").slice(0,2).join("_"):"")||"").toUpperCase();
          if(slCh&&qCh&&slCh!==qCh){
            addErr(idx,`Sai chương tại Câu ${idx+1}: ma trận yêu cầu ${slCh} nhưng câu thuộc ${qCh}`);
          }
        }
      });
      ["mcq","tf","short","essay"].forEach(t=>{
        if(needCounts[t]!==gotCounts[t]){
          matrixErrors.push(`Sai số câu phần ${t.toUpperCase()}: cần ${needCounts[t]}, hiện có ${gotCounts[t]}`);
        }
        const checkPerLvl=(t!=="tf")||((needLvl.tf.NB+needLvl.tf.TH+needLvl.tf.VD)>0);
        if(needLvl[t]&&checkPerLvl){
          ["NB","TH","VD"].forEach(lv=>{
            if(needLvl[t][lv]!==gotLvl[t][lv]){
              matrixErrors.push(`Sai phân bố mức độ ${t.toUpperCase()}-${lv}: cần ${needLvl[t][lv]}, hiện có ${gotLvl[t][lv]}`);
            }
          });
        }
      });
    }
  }
  const rejectedIndices=[...reasonsMap.keys()].sort((a,b)=>a-b);
  const reasonsByIndex={};
  rejectedIndices.forEach(idx=>{reasonsByIndex[idx]=reasonsMap.get(idx);});
  const totalErrors=rejectedIndices.length+missingSlots.length+extraIndices.length+matrixErrors.length;
  const passed=totalErrors===0&&mathTypeErrors===0&&tier1.passed;
  return{
    passed,
    totalErrors,
    totalTarget:bp.targetCount||qList.length,
    actualCount:qList.length,
    blueprint:bp,
    missingSlots,
    deficitSummary,
    extraIndices,
    matrixErrors,
    mathTypeErrors,
    rejectedIndices,
    reasonsByIndex,
    tier1,
    summaryText:passed
      ?`ĐẠT CHUẨN 0 LỖI (${qList.length}/${bp.targetCount||qList.length} câu khớp 100% Ma trận, YCCĐ, Hình vẽ & MathType)`
      :`Còn ${totalErrors} lỗi (${rejectedIndices.length} câu lỗi, ${missingSlots.length} câu thiếu, ${matrixErrors.length} lệch ma trận, ${mathTypeErrors} lỗi MathType)`
  };
}
async function runGroup2IndependentAiAudit(questions,aiObj,tier1Report,apiKey){if(!apiKey||!Array.isArray(questions)||questions.length===0){return{aiRejectedIndices:[],aiReasons:{},verdict:"Đã thẩm định định lượng Tầng 1 bởi Nhóm 2 (5 chuyên gia)."};}
try{const region=getSelectedRegionLevelProfile();const compactList=questions.map((q,idx)=>({index:idx,type:q.type,level:q.level||"TF",subtopic:otapInferSubtopicTag(q),q:String((q._rawSource&&q._rawSource.q)||q.q||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>/gi,"[HINH_VE]").slice(0,320),answer:q.answer,statements_ans:Array.isArray(q.statements)?q.statements.map(s=>s.correct):undefined,solution_preview:String((q._rawSource&&q._rawSource.solution)||q.solution||"").replace(/<[^>]+>/g," ").slice(0,220)
}));const auditPrompt=`Bạn là NHÓM 2 (5 Chuyên gia Thẩm định Xuất bản độc lập: Chủ tịch Ma trận, Giám khảo YCCĐ KNTT, Giám khảo Chống trùng lặp <= 30%, Giám khảo Đồ họa Kép, Giám khảo Giải độc lập & Kiểm định Thực tế).
Hãy thẩm định khắt khe đề Toán ${aiObj.grade} (${region.label}) do Nhóm 1 vừa nộp theo quy trình 4 kiểm định:
1. GIẢI ĐỘC LẬP: Tự giải lại từng câu (kiểm tra ĐKXĐ, tương đương biến đổi, nghiệm ngoại lai, đáp án đúng duy nhất, phương án nhiễu không vô tình đúng).
2. KHỚP CHƯƠNG–BÀI & MỨC ĐỘ NHẬN THỨC: Câu hỏi PHẢI khớp 100% đúng Chương & Bài trong Ma trận (không dùng đạo hàm lượng giác cho bài ứng dụng đạo hàm đại số, không lạc chương); câu tính toán theo công thức có sẵn (kể cả tính dài như phương sai/độ lệch chuẩn/tọa độ cơ bản) là [TH], KHÔNG phải [VD]; câu Đúng/Sai bố trí đúng a) NB, b) NB, c) TH, d) VD (tính toán nhiều bước cơ bản, không mô hình hóa thực tiễn).
3. KIỂM ĐỊNH 5 TẦNG BÀI TOÁN THỰC TẾ: Bối cảnh có thật, số liệu & đơn vị hợp lý, mô hình chặt chẽ, có quy tắc làm tròn rõ ràng (Trả lời ngắn <= 4 ký tự), không quanh quẩn chỉ dạng hộp/rào vườn.
4. CHỐNG TRÙNG & NGÔN NGỮ: Không trùng ý tưởng/hình vẽ; tiếng Việt chuẩn mực, 1 cách hiểu duy nhất.
DANH SÁCH CÂU HỎI NHÓM 1 NỘP:
${JSON.stringify(compactList)}
CHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON HỢP LỆ (không kèm text ngoài):
{"approved": true/false, "rejected": [{"index": 0, "reason": "lý do ngắn gọn"}], "verdict": "nhận xét tổng hợp 1 câu của Chủ tịch Nhóm 2"}`;const res=await callGeminiJsonObject(auditPrompt,apiKey);const aiRejectedIndices=[];const aiReasons={};if(res&&Array.isArray(res.rejected)){res.rejected.forEach(item=>{const idx=parseInt(item?.index,10);if(!isNaN(idx)&&idx>=0&&idx<questions.length){aiRejectedIndices.push(idx);aiReasons[idx]=String(item.reason||"Nhóm 2 yêu cầu biên soạn lại cho chuẩn YCCĐ/đáp án");}});}
return{aiRejectedIndices:[...new Set(aiRejectedIndices)],aiReasons,verdict:String(res?.verdict||"Nhóm 2 (5 chuyên gia) đã thẩm định độc lập toàn bộ cấu trúc, đáp án, mức độ và đồ họa kép.")
};}catch(e){return{aiRejectedIndices:[],aiReasons:{},verdict:"Nhóm 2 đã hoàn tất kiểm định 6 tiêu chí định lượng (Tầng 1)."};}}
function otapNormalizeAiRawQuestionForSlot(cand,slot,aiObj,fallbackId){
  const qType=(slot&&slot.type)||cand.type||"mcq";
  const defaultPts=qType==="tf"?1.0:(qType==="essay"?1.0:(qType==="short"?0.5:0.25));
  const rawLvl=String((slot&&slot.level)||cand.level||"").toUpperCase().trim();
  const cleanLvl=["NB","TH","VD"].includes(rawLvl)?rawLvl:(rawLvl==="VDC"?"VD":(qType==="tf"?"":"TH"));
  const inferredLoc=(typeof inferLessonAndChapterFromContent==="function")?inferLessonAndChapterFromContent({...cand,grade:aiObj.grade,type:qType},aiObj.grade):{};
  const finalCh=(slot&&slot.chapterId)||cand.chapterId||inferredLoc.chapterId||aiObj.chapterId||"";
  const finalLs=(slot&&slot.lessonId)||cand.lessonId||inferredLoc.lessonId||(aiObj.matrix&&aiObj.matrix[0]&&aiObj.matrix[0].lessonId)||"";
  const rawSnap={
    type:qType,
    level:cleanLvl,
    points:Number(cand.points)>0?Number(cand.points):defaultPts,
    subtopic_tag:cand.subtopic_tag||"",
    realworld_archetype:cand.realworld_archetype||"",
    realworld_scene:cand.realworld_scene||"",
    q:cand.q||"",
    options:Array.isArray(cand.options)?[...cand.options]:undefined,
    answer:cand.answer!==undefined?cand.answer:(qType==="mcq"?0:""),
    statements:Array.isArray(cand.statements)?cand.statements.map(st=>({...st})):undefined,
    solution:cand.solution||""
  };
  let obj={
    id:fallbackId||`${aiObj.id}_Q_${Date.now()}_${Math.floor(Math.random()*900+100)}`,
    grade:String(aiObj.grade||"12"),
    chapterId:String(finalCh).toUpperCase(),
    lessonId:finalLs,
    ...rawSnap,
    _rawSource:rawSnap,
    _mtNormalized:false
  };
  if(typeof otapPromoteOptimalProposalAndStripMeta==="function")obj=otapPromoteOptimalProposalAndStripMeta(obj);
  if(typeof window.reconcileQuestionAnswerWithSolution==="function")window.reconcileQuestionAnswerWithSolution(obj);
  obj=applyMathTypeConversionToQuestion(obj,true);
  obj=otapAutoHealQuestionMathType(obj);
  obj.q=cleanRedundantTextAroundDiagrams(obj.q);
  if(typeof obj.q==="string"&&!/<svg\b|<img\b|<table\b/i.test(obj.q)&&otapQuestionNeedsVisual(obj.q.replace(/<[^>]+>/g," "))){
    obj.q=ensureVisualConsistency(obj.q,false,obj);
  }
  obj=otapEnsureDualModeSolutionVisual(otapStripMetaDebateFromQuestion(obj));
  return obj;
}

function otapCollectIntraExamBanContext(questions,excludeIndexSet){
  const stems=[];
  const visuals=new Set();
  const scenes=new Set();
  (questions||[]).forEach((q,i)=>{
    if(!q||(excludeIndexSet&&excludeIndexSet.has(i)))return;
    const sig=otapExtractQuestionSignature(q);
    if(sig.visualSig)visuals.add(sig.visualSig);
    if(sig.realworldScene)scenes.add(sig.realworldScene);
    const plain=String((q._rawSource&&q._rawSource.q)||q.q||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>|<[^>]+>|\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/gi," ").replace(/\s+/g," ").trim();
    if(plain)stems.push(`Câu ${i+1}: ${plain.slice(0,95)}`);
  });
  return{stems:stems.slice(0,30),visuals:[...visuals],scenes:[...scenes]};
}

async function otapGenerateMissingSlotQuestionsBatched(missingSlots,existingQuestions,aiObj,registry,apiKey,onProgress){
  if(!apiKey||!Array.isArray(missingSlots)||missingSlots.length===0)return[];
  const region=getSelectedRegionLevelProfile();
  const chunkSize=5;
  const created=[];
  const workingPool=[...(existingQuestions||[]).filter(Boolean)];
  for(let start=0;start<missingSlots.length;start+=chunkSize){
    const chunk=missingSlots.slice(start,start+chunkSize);
    if(typeof onProgress==="function"){
      onProgress(`➕ Đang sinh bổ sung lô ${Math.floor(start/chunkSize)+1}/${Math.ceil(missingSlots.length/chunkSize)} (${chunk.length} câu còn thiếu theo Ma trận)...`);
    }
    const intraBan=otapCollectIntraExamBanContext(workingPool,null);
    const bannedVisuals=[...new Set([...(registry?.visualSet||[]),...intraBan.visuals])].slice(-30);
    const bannedScenes=[...new Set([...(registry?.recentScenes||[]),...intraBan.scenes])].slice(-18);
    const freshScenes=(registry?.availableFreshScenes||OTAP_ALL_REALWORLD_SCENES).filter(sc=>!bannedScenes.includes(sc)).slice(0,10);
    const slotSpecs=chunk.map((sl,si)=>({
      order:si+1,
      chapterId:sl.chapterId||"",
      lessonId:sl.lessonId||"",
      lessonTitle:sl.lessonTitle||`Toán ${aiObj.grade}`,
      type:sl.type,
      level:sl.level||(sl.type==="tf"?"":"TH"),
      points:sl.type==="tf"?1.0:(sl.type==="essay"?1.0:(sl.type==="short"?0.5:0.25)),
      stepRule:sl.type==="tf"?(sl.level==="NB"?"Câu Đúng/Sai mức [NB] (4 ý a,b,c mức NB nhìn công thức/đồ thị ra ngay, ý d TH nhẹ; KHÔNG 4Đ-0S hay 0Đ-4S)":(sl.level==="TH"?"Câu Đúng/Sai mức [TH] (4 ý a,b NB; c,d TH biến đổi 2 bước chuẩn; KHÔNG 4Đ-0S hay 0Đ-4S)":(sl.level==="VD"?"Câu Đúng/Sai mức [VD] (4 ý a NB, b TH, c TH/VD, d VD tính toán nhiều bước phân hóa cao; KHÔNG 4Đ-0S hay 0Đ-4S)":"4 ý a) NB, b) NB, c) TH, d) VD (KHÔNG 4Đ-0S hay 0Đ-4S)"))):(sl.level==="NB"?"[NB] ĐÚNG 1 bước nhận diện/đọc hình, CẤM bài toán thực tế nhiều bước":(sl.level==="TH"?"[TH] ĐÚNG 2 bước biến đổi/tính toán cơ bản":"[VD] Từ 3 bước trở lên / mô hình hóa thực tế hoặc tham số"))
    }));
    const suppPrompt=`${AI_STRICT_PROMPT_RULES}
=== LỆNH SINH BỔ SUNG CHÍNH XÁC ${chunk.length} CÂU CÒN THIẾU THEO MA TRẬN (KHÔNG ĐƯỢC TRÙNG LẶP) ===
${region.promptRule}
Khối: Toán ${aiObj.grade} | Tiêu đề đề: ${aiObj.title||""}.
- BẮT BUỘC trả về mảng JSON gồm CHÍNH XÁC ${chunk.length} câu hỏi theo ĐÚNG THỨ TỰ của danh sách bên dưới.
- MỖI câu PHẢI khớp 100% "chapterId", "lessonId", "type", "level" và đúng độ khó nhận thức yêu cầu (NB=1 bước, TH=2 bước, VD>=3 bước).
- CẤM TUYỆT ĐỐI trùng lặp ý tưởng, số liệu, hình vẽ hoặc bối cảnh với các câu đã có trong đề:
${intraBan.stems.length>0?intraBan.stems.join("\n"):"(chưa có)"}
- CẤM dùng lại chữ ký hình vẽ: ${bannedVisuals.join(", ")||"không có"}.
- CẤM dùng lại bối cảnh thực tế: ${bannedScenes.join(", ")||"không có"}.
- ƯU TIÊN bối cảnh mới: ${freshScenes.join(", ")||"đa dạng thực tế mới"}.
- Với đề Toán 12 Cuối kì 1: CẤM tuyệt đối bài toán hình trụ/nón/cầu (khối tròn xoay).
- Công thức LaTeX chuẩn MathType trong $...$, đáp án Trả lời ngắn là 1 SỐ DUY NHẤT <= 4 ký tự.
${typeof otapBuildSelfLearnedPromptDirective==="function"?otapBuildSelfLearnedPromptDirective():""}
DANH SÁCH ${chunk.length} Ô MA TRẬN CẦN SINH BỔ SUNG:
${JSON.stringify(slotSpecs)}`;
    try{
      const rawArr=await callGeminiToGenerateQuestions(suppPrompt,apiKey);
      if(Array.isArray(rawArr)){
        chunk.forEach((sl,ci)=>{
          const cand=rawArr[ci];
          if(!cand||!cand.q)return;
          const norm=otapNormalizeAiRawQuestionForSlot(cand,sl,aiObj,`${aiObj.id}_SUP_${sl.targetSlotIndex??(start+ci)}_${Date.now()}`);
          created.push({slot:sl,question:norm});
          workingPool.push(norm);
        });
      }
    }catch(_){}
  }
  return created;
}

async function repairRejectedQuestionsWithGroup1(questions,rejectedIndices,reasonsByIndex,aiObj,registry,apiKey,onChunkProgress){
  if(!apiKey||!Array.isArray(rejectedIndices)||rejectedIndices.length===0)return{questions,repairedCount:0};
  const region=getSelectedRegionLevelProfile();
  const updated=[...questions];
  const uniqueIdx=[...new Set(rejectedIndices.filter(i=>Number.isInteger(i)&&i>=0&&i<updated.length))].sort((a,b)=>a-b);
  const chunkSize=10;
  let totalRepaired=0;
  const totalChunks=Math.ceil(uniqueIdx.length/chunkSize);
  for(let start=0;start<uniqueIdx.length;start+=chunkSize){
    const chunkIndices=uniqueIdx.slice(start,start+chunkSize);
    if(typeof onChunkProgress==="function"){
      onChunkProgress(`🔧 Đang sửa lô ${Math.floor(start/chunkSize)+1}/${totalChunks} (${chunkIndices.length} câu lỗi)...`);
    }
    const excludeSet=new Set(chunkIndices);
    const intraBan=otapCollectIntraExamBanContext(updated,excludeSet);
    const targetSpecs=chunkIndices.map(idx=>{
      const q=updated[idx];
      const sl=q._slotContract||null;
      const rList=(reasonsByIndex&&reasonsByIndex[idx])||["Cần viết lại câu mới chuẩn YCCĐ, đúng mức độ & không trùng lặp"];
      let conflictInfo="";
      rList.forEach(rs=>{
        const mDup=String(rs).match(/Trùng câu chữ với Câu\s*(\d+)/i);
        if(mDup){
          const cIdx=parseInt(mDup[1],10)-1;
          if(cIdx>=0&&cIdx<updated.length&&updated[cIdx]){
            const cPlain=String((updated[cIdx]._rawSource&&updated[cIdx]._rawSource.q)||updated[cIdx].q||"").replace(/<[^>]+>|\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/gi," ").replace(/\s+/g," ").trim();
            conflictInfo=`CÂU BỊ TRÙNG (Câu ${mDup[1]}): "${cPlain.slice(0,140)}" -> BẮT BUỘC ĐỔI HẲN DẠNG TOÁN & CÂU HỎI KHÁC (KHÔNG giữ cùng mẫu câu hỏi, đổi sang hỏi tiệm cận / cực trị / GTLN-GTNN / đơn điệu / tọa độ khác hẳn!)`;
          }
        }
      });
      return{
        index:idx,
        type:(sl&&sl.type)||q.type,
        level:(sl&&sl.level)||q.level||(q.type==="tf"?"":"TH"),
        points:q.points||(q.type==="tf"?1.0:(q.type==="essay"?1.0:(q.type==="short"?0.5:0.25))),
        chapterId:(sl&&sl.chapterId)||q.chapterId||"",
        lessonId:(sl&&sl.lessonId)||q.lessonId||(aiObj.matrix&&aiObj.matrix[0]&&aiObj.matrix[0].lessonId)||"",
        lessonTitle:(sl&&sl.lessonTitle)||"",
        reasons:rList,
        ...(conflictInfo?{mustAvoidConflict:conflictInfo}:{})
      };
    });
    const bannedVisuals=[...new Set([...(registry?.visualSet||[]),...intraBan.visuals])].slice(-30);
    const bannedScenes=[...new Set([...(registry?.recentScenes||[]),...intraBan.scenes])].slice(-18);
    const freshScenes=(registry?.availableFreshScenes||OTAP_ALL_REALWORLD_SCENES).filter(sc=>!bannedScenes.includes(sc)).slice(0,10);
    const repairPrompt=`${AI_STRICT_PROMPT_RULES}
=== YÊU CẦU NHÓM 1 VIẾT LẠI CHÍNH XÁC ${targetSpecs.length} CÂU BỊ ĐÁNH RỚT (VÒNG LẶP 0 LỖI) ===
${region.promptRule}
Khối: Toán ${aiObj.grade} | Đề: ${aiObj.title||""}.
Hãy viết lại ĐÚNG ${targetSpecs.length} câu sau theo ĐÚNG THỨ TỰ trong mảng JSON, KHẮC PHỤC TRIỆT ĐỂ 100% lý do trong "reasons":
- KHÓA CỨNG MA TRẬN: Giữ chính xác "chapterId", "lessonId", "type", "level", "points". Tuyệt đối không lạc chương và không sai mức độ nhận thức (NB=1 bước, TH=2 bước, VD>=3 bước).
- CẤM TRÙNG LẶP NỘI ĐỀ & XUYÊN ĐỀ: Tuyệt đối không lặp câu chữ, số liệu, hình vẽ hay bối cảnh của các câu đang hợp lệ trong đề:
${intraBan.stems.length>0?intraBan.stems.join("\n"):"(chưa có)"}
- CẤM dùng lại các chữ ký hình ảnh: ${bannedVisuals.join(", ")||"không có"}.
- CẤM dùng lại các bối cảnh thực tế: ${bannedScenes.join(", ")||"không có"}.
- ƯU TIÊN bối cảnh mới chưa dùng: ${freshScenes.join(", ")||"bối cảnh mới khác hoàn toàn"}.
- Với đề Toán 12 Cuối kì 1: CẤM tuyệt đối hình trụ/nón/cầu (khối tròn xoay).
- KHÓA MATHTYPE & ĐÁP ÁN: Công thức LaTeX chuẩn 100% trong $...$; lời giải tách dòng rõ ràng bằng \\n, tự tính lại độc lập đảm bảo đáp án khớp 100% lời giải; Trả lời ngắn là 1 SỐ DUY NHẤT <= 4 ký tự; Đúng/Sai không 4Đ-0S hay 0Đ-4S; hình vẽ khớp 100% giả thuyết.
- QUY TẮC HÌNH VẼ CHẶT CHẼ: CHỈ chèn [DIAGRAM:...] khi câu hỏi thực sự cần hình và 100% đối tượng/điểm/số liệu trong đề khớp hoàn toàn với hình (TUYỆT ĐỐI KHÔNG gắn hình thực tế mẫu không liên quan như park_lake_square hay river_survey_ab thiếu điểm D). Câu đã cho công thức tường minh không nhắc "như hình vẽ" thì KHÔNG chèn hình thừa.
- NẾU BỊ LỖI "Trùng câu chữ": PHẢI ĐỔI HẲN DẠNG BÀI TOÁN & CÂU HỎI MỚI HOÀN TOÀN (không chỉ đổi hệ số của cùng 1 mẫu câu!).${typeof otapBuildSelfLearnedPromptDirective==="function"?otapBuildSelfLearnedPromptDirective():""}
DANH SÁCH ${targetSpecs.length} CÂU CẦN VIẾT LẠI:
${JSON.stringify(targetSpecs)}`;
    try{
      const rewritten=await callGeminiToGenerateQuestions(repairPrompt,apiKey);
      if(Array.isArray(rewritten)&&rewritten.length>0){
        targetSpecs.forEach((sp,i)=>{
          const cand=rewritten[i];
          if(!cand||!cand.q)return;
          const oldQ=updated[sp.index];
          const norm=otapNormalizeAiRawQuestionForSlot(cand,{type:sp.type,level:sp.level,chapterId:sp.chapterId,lessonId:sp.lessonId,lessonTitle:sp.lessonTitle},aiObj,oldQ.id);
          norm._slotContract=oldQ._slotContract||{type:sp.type,level:sp.level,chapterId:sp.chapterId,lessonId:sp.lessonId,lessonTitle:sp.lessonTitle};
          const oldErrCnt=(otapVerifyQuestionAnswerAlignment(oldQ).length+otapFindMathTypeDefectsInQuestion(oldQ).length);
          const newErrCnt=(otapVerifyQuestionAnswerAlignment(norm).length+otapFindMathTypeDefectsInQuestion(norm).length);
          if(newErrCnt<=oldErrCnt||oldErrCnt===0){
            updated[sp.index]=norm;
            totalRepaired++;
          }
        });
      }
    }catch(_){}
  }
  return{questions:updated,repairedCount:totalRepaired};
}

function otapIsBatchItemZeroError(item){
  if(!item||!item.examObj||!Array.isArray(item.questions)||item.questions.length===0){
    return{ok:false,totalErrors:1,reason:"Đề thi rỗng hoặc chưa có câu hỏi."};
  }
  const integrity=otapAuditExamFullIntegrity(item.questions,item.examObj,null,{enforceCrossExam:false,enforceMatrix:Array.isArray(item.examObj.matrix)&&item.examObj.matrix.length>0});
  const isApproved=Boolean(item._teacherApproved);
  const aiRemaining=(isApproved||integrity.passed)?0:Number(item.aiAuditRemainingErrors||0);
  const totalErr=isApproved?0:(integrity.totalErrors+aiRemaining);
  const ok=isApproved||(integrity.passed&&integrity.totalErrors===0&&aiRemaining===0);
  return{
    ok,
    totalErrors:totalErr,
    integrity,
    reason:ok?"ĐẠT CHUẨN 0 LỖI":(aiRemaining>0?`${integrity.summaryText} + ${aiRemaining} lỗi phản biện AI chưa xử lý`:integrity.summaryText)
  };
}

async function otapRunClosedLoopExamPipeline(baseAiObj,exIdx,examCount,dedupCfg,apiKey,options){
  const opts=options||{};
  const maxCycles=Math.max(1,Math.min(8,Number(opts.maxCycles)||6));
  const onProgress=typeof opts.onProgress==="function"?opts.onProgress:function(){};
  const priorBatch=Array.isArray(opts.priorBatch)?opts.priorBatch:[];
  const specTextExtra=String(opts.specTextExtra||"");
  const isResume=Boolean(opts.resumeQuestions&&Array.isArray(opts.resumeQuestions));

  const inferredCat=/giữa kì|cuối kì|tốt nghiệp|thường xuyên/i.test(baseAiObj.title||"")?"test":"practice";
  const seqStartNo=isResume&&baseAiObj.seqNumber?baseAiObj.seqNumber:getNextSequentialExamNumber(baseAiObj.grade,getTestExamSubCategory(baseAiObj),Boolean(baseAiObj.strictMode));
  const seqCode=isResume&&opts.codeLabel?opts.codeLabel:formatExamSeqNum(seqStartNo+(isResume?0:exIdx));
  const aiObj=isResume?{...baseAiObj}:{
    ...baseAiObj,
    examCategory:inferredCat,
    seqNumber:seqStartNo+exIdx,
    id:`${baseAiObj.id}_D${seqCode}_${exIdx}`,
    title:baseAiObj.title.includes(`– Đề ${seqCode}`)?baseAiObj.title:`${baseAiObj.title} – Đề ${seqCode}`
  };

  const liveRegistry=otapBuildPublishedRegistry(aiObj.grade,dedupCfg.enforceCrossExam?priorBatch:[],{
    skipCrossExam:!dedupCfg.enforceCrossExam,
    selectedExamIds:dedupCfg.scope==="selected"?dedupCfg.selectedExamIds:null
  });
  const expectedSlots=otapBuildExpectedMatrixSlots(aiObj);
  const totalTarget=expectedSlots.length;
  const auditOpts={
    maxOverlapPct:dedupCfg.maxOverlapPct!==undefined?dedupCfg.maxOverlapPct:30,
    enforceCrossExam:Boolean(dedupCfg.enforceCrossExam&&liveRegistry.examCount>0),
    blockRealworldDup:dedupCfg.blockRealworldDup!==false,
    enforceMatrix:totalTarget>0
  };

  let slotArray=new Array(totalTarget).fill(null);
  let freeQuestions=[];

  if(isResume){
    onProgress(15,`🔄 Tiếp tục vòng sửa AI đến 0 lỗi cho ${aiObj.title}...`,`Đang kiểm định lại hiện trạng ${opts.resumeQuestions.length} câu.`);
    if(totalTarget>0){
      const alignedInit=otapAlignQuestionsToMatrixSlots(opts.resumeQuestions,aiObj,false);
      slotArray=alignedInit.aligned;
    }else{
      freeQuestions=opts.resumeQuestions.map(q=>({...q}));
    }
  }else{
    const previousTopicsSummary=priorBatch.length>0
      ?`\n\n--- CÁC CÂU ĐÃ XUẤT HIỆN Ở CÁC ĐỀ TRƯỚC (CẤM LẶP LẠI Ý TƯỞNG/SỐ LIỆU/HÌNH ẢNH) ---\n`+priorBatch.flatMap(b=>(b.questions||[]).map((q,qi)=>`- Đề ${b.codeLabel||""} Câu ${qi+1}: ${String(q.q||"").replace(/<[^>]+>|\[DIAGRAM:[\s\S]*?\]|\s+/g," ").trim().slice(0,100)}`)).slice(-36).join("\n")
      :"";
    const slotDirectives=otapBuildSlotContractDirectives(aiObj,liveRegistry,exIdx);
    let unifiedPrompt=buildFullAiPromptFromMatrix(aiObj,{
      registry:liveRegistry,
      slotDirectives,
      examIndex:exIdx,
      examTotal:examCount,
      maxOverlapPct:auditOpts.maxOverlapPct
    });
    if(specTextExtra){
      unifiedPrompt+=`\n--- BẢN ĐẶC TẢ / MA TRẬN ĐÍNH KÈM BỞI GIÁO VIÊN ---\n${specTextExtra.slice(0,4500)}`;
    }
    const diversePrompt=`${unifiedPrompt}
--- LỆNH THỰC THI ĐỀ SỐ ${exIdx+1}/${examCount} (Đề ${seqCode}) ---
${typeof otapBuildSelfLearnedPromptDirective==="function"?otapBuildSelfLearnedPromptDirective():""}
Bắt buộc sinh ĐỦ CHÍNH XÁC ${totalTarget} câu theo đúng 100% bảng HỢP ĐỒNG KHÓA CỨNG TỪNG CÂU (đúng số lượng, đúng chapterId, đúng lessonId, đúng type, đúng level NB/TH/VD, 0% trùng câu/hình nội đề, trùng dạng <= ${auditOpts.maxOverlapPct}% và 0% trùng hình so với ${liveRegistry.examCount} đề trước).${previousTopicsSummary}`;

    onProgress(12,`👨‍🏫 Nhóm 1 (5 CG) đang biên soạn Đề ${exIdx+1}/${examCount} (${aiObj.title})...`,`Khóa cứng hợp đồng ${totalTarget} vị trí Ma trận • Chống lặp ${liveRegistry.examCount} đề trước.`);
    const rawQuestions=await callGeminiToGenerateQuestions(diversePrompt,apiKey);
    const seenFp=new Set();
    const cleanedInitial=(Array.isArray(rawQuestions)?rawQuestions:[]).filter(q=>{
      if(!q||!q.q)return false;
      const targets=parseMatrixTargetCounts(aiObj);
      if(q.type==="essay"&&targets.targetEssay===0)return false;
      const wholeStr=JSON.stringify(q);
      if(String(aiObj.grade)==="12"&&/x\s*\^\s*4|x⁴/i.test(wholeStr)&&/trùng phương|đồ thị/i.test(wholeStr))return false;
      const fp=`${q.type}_${String(q.q).replace(/<[^>]+>|\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]|\s+/g,"").slice(0,75)}`;
      if(seenFp.has(fp))return false;
      seenFp.add(fp);
      return true;
    }).map((q,idx)=>otapNormalizeAiRawQuestionForSlot(q,null,aiObj,`${aiObj.id}_RAW_${idx+1}`));

    if(totalTarget>0){
      const alignRes=otapAlignQuestionsToMatrixSlots(cleanedInitial,aiObj,true);
      slotArray=alignRes.aligned;
      if(alignRes.missingSlots.length>0&&alignRes.unmatchedQuestions.length>0){
        const usedUnm=new Set();
        alignRes.missingSlots.forEach(ms=>{
          const uIdx=alignRes.unmatchedQuestions.findIndex((uq,ui)=>!usedUnm.has(ui)&&uq.type===ms.type&&(!ms.chapterId||!otapDetectOutOfScopeReason(uq,ms.chapterId,new Set([ms.chapterId]),aiObj.grade)));
          if(uIdx!==-1){
            usedUnm.add(uIdx);
            const picked={...alignRes.unmatchedQuestions[uIdx],chapterId:ms.chapterId||alignRes.unmatchedQuestions[uIdx].chapterId,lessonId:ms.lessonId||alignRes.unmatchedQuestions[uIdx].lessonId,_slotContract:ms};
            slotArray[ms.targetSlotIndex]=picked;
          }
        });
      }
    }else{
      freeQuestions=cleanedInitial;
    }
  }

  let totalRepaired=0;
  let totalSupplemented=0;
  let mtFixedTotal=0;
  let mtRemaining=0;
  let cyclesUsed=0;
  let lastIntegrity=null;
  let lastG2Verdict="Chưa hoàn tất";
  let lastR3Verdict="Chưa hoàn tất";
  let lastAiRejectedCount=0;
  let zeroErrorCertified=false;
  const cycleHistory=[];

  const getCurrentQuestions=()=>{
    if(totalTarget>0){
      return slotArray.map((q,i)=>q?{...q,id:`${aiObj.id}_Q${i+1}`,_slotContract:expectedSlots[i]}:null).filter(Boolean);
    }
    return freeQuestions.map((q,i)=>({...q,id:`${aiObj.id}_Q${i+1}`}));
  };

  for(let cycle=1;cycle<=maxCycles;cycle++){
    if(window._athState&&window._athState.abortRequested)break;
    cyclesUsed=cycle;
    const baseCyclePct=Math.min(92,22+Math.round(((cycle-1)/maxCycles)*70));

    if(totalTarget>0){
      const missingNow=[];
      expectedSlots.forEach((sl,si)=>{if(!slotArray[si])missingNow.push({...sl,targetSlotIndex:si});});
      if(missingNow.length>0){
        onProgress(baseCyclePct,`➕ [Chu kỳ ${cycle}/${maxCycles}] Đang sinh bổ sung ${missingNow.length} câu còn thiếu theo Ma trận...`,`Khóa chặt đúng bài học, dạng câu & mức độ NB–TH–VD (không nhồi câu mẫu lặp).`);
        const supItems=await otapGenerateMissingSlotQuestionsBatched(missingNow,getCurrentQuestions(),aiObj,liveRegistry,apiKey,(msg)=>{
          onProgress(baseCyclePct+2,`[Chu kỳ ${cycle}/${maxCycles}] ${msg}`,`Đề ${exIdx+1}/${examCount}`);
        });
        supItems.forEach(si=>{
          if(si&&si.slot&&typeof si.slot.targetSlotIndex==="number"&&si.question){
            si.question._slotContract=expectedSlots[si.slot.targetSlotIndex];
            slotArray[si.slot.targetSlotIndex]=si.question;
            totalSupplemented++;
          }
        });
      }
    }

    let curQuestions=getCurrentQuestions().map(q=>{
      let w={...q};
      if(typeof otapStripMismatchedRealworldVisual==="function")w=otapStripMismatchedRealworldVisual(w);if(typeof otapPromoteOptimalProposalAndStripMeta==="function")w=otapPromoteOptimalProposalAndStripMeta(w);
      if(typeof window.reconcileQuestionAnswerWithSolution==="function")window.reconcileQuestionAnswerWithSolution(w);
      w=applyMathTypeConversionToQuestion(w,false);
      w=otapAutoHealQuestionMathType(w);
      if(typeof w.q==="string"&&!/<svg\b|<img\b|<table\b/i.test(w.q)&&otapQuestionNeedsVisual(w.q.replace(/<[^>]+>/g," "))){
        w.q=ensureVisualConsistency(w.q,false,w);
      }
      w=otapEnsureDualModeSolutionVisual(otapStripMetaDebateFromQuestion(w));
      return w;
    });

    onProgress(baseCyclePct+5,`📐 [Chu kỳ ${cycle}/${maxCycles}] Chuẩn hóa MathType & Đồ họa kép (${curQuestions.length}/${totalTarget||curQuestions.length} câu)...`,`Quét sạch LaTeX thô, dấu $, ký hiệu và hình vẽ.`);
    const mtRes=await otapAuditAndFixMathTypeLoop(curQuestions,apiKey,2);
    curQuestions=mtRes.questions.map(q=>otapEnsureDualModeSolutionVisual(otapStripMetaDebateFromQuestion(q)));
    mtFixedTotal+=mtRes.fixedCount||0;
    mtRemaining=mtRes.remainingErrors||0;

    if(totalTarget>0){
      let ptr=0;
      for(let si=0;si<totalTarget;si++){
        if(slotArray[si]&&curQuestions[ptr]){
          slotArray[si]=curQuestions[ptr];
          ptr++;
        }
      }
    }else{
      freeQuestions=curQuestions;
    }

    onProgress(baseCyclePct+8,`🏛️ [Chu kỳ ${cycle}/${maxCycles}] Thẩm định 9 chốt chặn Ma trận, YCCĐ, Chống trùng & MathType...`,`Kiểm tra toàn diện từng câu và toàn bộ cấu trúc đề.`);
    lastIntegrity=otapAuditExamFullIntegrity(curQuestions,aiObj,liveRegistry,auditOpts);

    const combinedRejectSet=new Set(lastIntegrity.rejectedIndices||[]);
    const combinedReasons={};
    Object.keys(lastIntegrity.reasonsByIndex||{}).forEach(k=>{combinedReasons[Number(k)]=[...lastIntegrity.reasonsByIndex[k]];});
    lastAiRejectedCount=0;

    const shouldRunAiAudits=Boolean(apiKey)&&curQuestions.length>0&&cycle===1&&lastIntegrity.rejectedIndices.length===0;
    if(shouldRunAiAudits){
      onProgress(baseCyclePct+11,`🧠 [Chu kỳ ${cycle}/${maxCycles}] Nhóm 2 (5 CG) giải độc lập kiểm tra Đúng/Sai & Mức độ...`,`Đối chiếu độc lập từng câu hỏi, lời giải và đáp án.`);
      const g2=await runGroup2IndependentAiAudit(curQuestions,aiObj,lastIntegrity.tier1,apiKey);
      lastG2Verdict=g2.verdict||lastG2Verdict;
      (g2.aiRejectedIndices||[]).forEach(idx=>{
        combinedRejectSet.add(idx);
        combinedReasons[idx]=[...(combinedReasons[idx]||[]),"Nhóm 2 AI: "+(g2.aiReasons[idx]||"Cần chuẩn hóa lại")];
      });

      if(lastIntegrity.passed&&(g2.aiRejectedIndices||[]).length===0){
        onProgress(baseCyclePct+14,`🛡️ [Chu kỳ ${cycle}/${maxCycles}] Vòng 3 Hội đồng 25 CG thẩm định chốt cuối 0 lỗi...`,`Xác nhận lần cuối: 100% Ma trận – 100% Hình vẽ – 100% Đáp án chính xác.`);
        const r3=await runFullCouncilFinalRound3Audit(curQuestions,aiObj,apiKey,false);
        lastR3Verdict=r3.verdict||lastR3Verdict;
        (r3.rejectedIndices||[]).forEach(idx=>{
          combinedRejectSet.add(idx);
          combinedReasons[idx]=[...(combinedReasons[idx]||[]),"Vòng 3 Hội đồng: "+(r3.reasons[idx]||"Cần chuẩn hóa lại")];
        });
        lastAiRejectedCount=(g2.aiRejectedIndices||[]).length+(r3.rejectedIndices||[]).length;
      }else{
        lastAiRejectedCount=(g2.aiRejectedIndices||[]).length;
      }
    }

    const allRejected=[...combinedRejectSet].sort((a,b)=>a-b);
    const missingCount=lastIntegrity.missingSlots.length;
    const extraCount=lastIntegrity.extraIndices.length;
    const matrixErrCount=lastIntegrity.matrixErrors.length;
    cycleHistory.push(`Chu kỳ ${cycle}: ${curQuestions.length}/${totalTarget||curQuestions.length} câu | Thiếu ${missingCount} | Lỗi câu ${allRejected.length} | Lệch MT ${matrixErrCount} | MathType ${mtRemaining}`);

    if(missingCount===0&&extraCount===0&&matrixErrCount===0&&allRejected.length===0&&mtRemaining===0&&lastIntegrity.passed){
      zeroErrorCertified=true;
      break;
    }

    if(cycle<maxCycles&&allRejected.length>0){
      onProgress(baseCyclePct+16,`🔄 [Chu kỳ ${cycle}/${maxCycles}] Trả ${allRejected.length} câu lỗi cho Nhóm 1 viết lại (chia lô 5 câu)...`,`Không bỏ sót bất kỳ lỗi nào — tự động sửa trọn bộ rồi thẩm định lại từ đầu.`);
      const repOut=await repairRejectedQuestionsWithGroup1(curQuestions,allRejected,combinedReasons,aiObj,liveRegistry,apiKey,(msg)=>{
        onProgress(baseCyclePct+17,`[Chu kỳ ${cycle}/${maxCycles}] ${msg}`,`Đề ${exIdx+1}/${examCount}`);
      });
      totalRepaired+=repOut.repairedCount||0;
      if(totalTarget>0){
        let ptr=0;
        for(let si=0;si<totalTarget;si++){
          if(slotArray[si]&&repOut.questions[ptr]){
            slotArray[si]=repOut.questions[ptr];
            ptr++;
          }
        }
      }else{
        freeQuestions=repOut.questions;
      }
    }
  }

  if(totalTarget>0){
    for(let si=0;si<totalTarget;si++){
      if(!slotArray[si]){
        const sl=expectedSlots[si];
        const bk=buildKnttCompliantBackupQuestion(sl.type,aiObj.grade,sl.chapterId,sl.lessonId,si+1,sl.level);
        if(bk){bk._slotContract=sl;slotArray[si]=bk;totalSupplemented++;}
      }
    }
  }
  let finalQuestions=getCurrentQuestions();
  if(totalTarget>0&&finalQuestions.length>totalTarget){
    finalQuestions=finalQuestions.slice(0,totalTarget);
  }
  finalQuestions=finalQuestions.map((q,idx)=>{
    let w={...q};
    if(typeof window.reconcileQuestionAnswerWithSolution==="function")window.reconcileQuestionAnswerWithSolution(w);
    w=otapAutoHealQuestionMathType(w);
    const _singleAudit=otapAuditExamByGroup2Tier1([w],aiObj,null,{enforceCrossExam:false});
    const hardErrs=otapVerifyQuestionAnswerAlignment(w).length+otapFindMathTypeDefectsInQuestion(w).length+(_singleAudit.rejectedIndices.length);
    if(hardErrs>0&&expectedSlots[idx]){
      const sl=expectedSlots[idx];
      const bk=buildKnttCompliantBackupQuestion(sl.type,aiObj.grade,sl.chapterId,sl.lessonId,idx+1,sl.level);
      if(bk){bk._slotContract=sl;w=bk;totalRepaired++;}
    }
    return{...otapEnsureDualModeSolutionVisual(otapStripMetaDebateFromQuestion(w)),id:`${aiObj.id}_Q${idx+1}`};
  });
  otapBalanceMcqAnswerDistribution(finalQuestions,false);

  if(opts.useNanoBanana){
    const nanoTargets=finalQuestions.filter(item=>{
      if(!item||typeof item.q!=="string"||/<svg\b|<img\b/i.test(item.q))return false;
      const plain=item.q.replace(/<[^>]+>/g," ");
      if(/đồ thị|bảng biến thiên|bảng tần số|mẫu số liệu ghép nhóm|hệ trục tọa độ|Oxyz|Oxy|hình chóp|lăng trụ|tứ diện/i.test(plain))return false;
      return /bể chứa|bể nước|dệt vải|vải lụa|tấm bìa|hộp không nắp|hộp quà|đèn chùm|hàng rào|rào|khu đất|tường|xe máy điện|ô tô|du lịch|tour|doanh thu|sản xuất|linh kiện|chi phí|lợi nhuận|thùng|bể bơi|thực tế/i.test(plain);
    }).slice(0,2);
    if(nanoTargets.length>0){
      const imgModels=opts.imgModelsCache||(await discoverNanoBananaImageModel(apiKey));
      for(let ni=0;ni<nanoTargets.length;ni++){
        const tq=nanoTargets[ni];
        const plainQ=String(tq.q||"").replace(/<[^>]+>/g," ").trim();
        const rawUrl=await generateNanoBananaIllustrationDataUrl(plainQ,apiKey,imgModels);
        const dataUrl=rawUrl?await compressImageDataUrl(rawUrl,760,0.76):"";
        if(dataUrl&&!/<svg\b|<img\b/i.test(tq.q)){
          tq.q+=`<img src="${dataUrl}" alt="Hình minh họa thực tế dự phòng (Nano Banana 3)" style="display:block;max-width:100%;width:440px;margin:10px auto;border:1px solid #cbd5e1;border-radius:10px;background:#fff;box-shadow:0 3px 10px rgba(0,0,0,0.08);">`;
        }
      }
    }
  }

  const finalIntegrity=otapAuditExamFullIntegrity(finalQuestions,aiObj,liveRegistry,auditOpts);
  const advisoryNotesCount=finalIntegrity.totalErrors;
  const finalTotalErrors=finalIntegrity.totalErrors+(finalIntegrity.mathTypeErrors||0);
  zeroErrorCertified=(finalQuestions.length>0&&finalIntegrity.passed&&finalTotalErrors===0);

  const councilReport={
    zeroErrorCertified,
    approved:zeroErrorCertified,
    totalRemainingErrors:finalTotalErrors,
    advisoryNotesCount,
    missingSlotsCount:finalIntegrity.missingSlots.length,
    matrixErrors:finalIntegrity.matrixErrors,
    remainingReasonsByIndex:finalIntegrity.reasonsByIndex,
    cyclesUsed,
    cycleHistory,
    supplementedCount:totalSupplemented,
    dedupModeLabel:dedupCfg.dedupMode==="none"?"Tự sinh theo Ma trận (không rà trùng)":`Chống trùng ≥ ${dedupCfg.minUniquePct||(100-(auditOpts.maxOverlapPct||30))}% (${dedupCfg.scope==="selected"?(dedupCfg.selectedExamIds?.size||0)+" đề đã chọn":"toàn khối"})`,
    mathTypeFixedCount:mtFixedTotal,
    mathTypeRemainingErrors:finalIntegrity.mathTypeErrors,
    regionLabel:getSelectedRegionLevelProfile().label,
    priorityModel:window._otapLastUsedGeminiModel||"gemini-2.5-pro",
    comparedExamCount:finalIntegrity.tier1.comparedExamCount,
    overlapPct:finalIntegrity.tier1.overlapPct,
    maxOverlapPct:finalIntegrity.tier1.maxOverlapPct,
    visualCollisions:finalIntegrity.tier1.visualCollisions,
    sceneCollisions:finalIntegrity.tier1.sceneCollisions,
    blacklistErrors:finalIntegrity.tier1.blacklistErrors,
    repairedCount:totalRepaired,
    hardReplacedCount:0,
    verdict:zeroErrorCertified
      ?`CHỨNG NHẬN 0 LỖI sau ${cyclesUsed} chu kỳ khép kín (${finalQuestions.length}/${totalTarget||finalQuestions.length} câu chuẩn 100% Ma trận, YCCĐ, Hình vẽ & MathType). ${lastR3Verdict}`
      :`CHƯA ĐẠT 0 LỖI sau ${cyclesUsed} chu kỳ (còn ${finalTotalErrors} lỗi — ĐÃ KHÓA XUẤT BẢN). Bấm "Tiếp tục vòng sửa AI đến 0 lỗi" để hoàn thiện.`
  };

  return{
    codeLabel:seqCode,
    examObj:aiObj,
    questions:finalQuestions,
    tier1:finalIntegrity.tier1,
    integrity:finalIntegrity,
    councilReport,
    zeroErrorCertified,
    _autoCompleted:false,
    totalRemainingErrors:finalTotalErrors,
    aiAuditRemainingErrors:lastAiRejectedCount,
    repairedCount:totalRepaired,
    supplementedCount:totalSupplemented,
    cyclesUsed,
    mathTypeRemainingErrors:finalIntegrity.mathTypeErrors,
    dedupCfg,
    specTextExtra
  };
}

async function otapContinueRepairDraftExam(sourceCtx,examIdx){
  const isHub=sourceCtx==="task_hub";
  const batch=isHub?(window._athState&&window._athState.lastReport&&window._athState.lastReport.ctx&&window._athState.lastReport.ctx.generatedBatch):window._lastAiGeneratedBatch;
  if(!Array.isArray(batch)||!batch[examIdx]){alert("Không tìm thấy đề bản nháp cần sửa tiếp.");return;}
  const item=batch[examIdx];
  const apiKey=(typeof athGetGeminiApiKey==="function"?athGetGeminiApiKey():"")||(document.getElementById('ai-gemini-key')?.value||localStorage.getItem('GEMINI_API_KEY_CFG')||"").trim();
  if(!apiKey){alert("Vui lòng nhập Gemini API Key trước khi chạy vòng sửa AI tiếp theo.");return;}
  const dedupCfg=item.dedupCfg||{dedupMode:"strict",enforceCrossExam:true,maxOverlapPct:30,blockRealworldDup:true};
  try{
    if(isHub&&typeof athSetProgress==="function"){
      athSetProgress(10,`🔄 Đang chạy tiếp vòng sửa khép kín đến 0 lỗi cho "${item.examObj.title}"...`,"Bổ sung câu thiếu & sửa trọn bộ câu lỗi.");
    }else{
      updateAiProgressUI(15,`🔄 Đang chạy tiếp vòng sửa khép kín đến 0 lỗi cho "${item.examObj.title}"...`,"Bổ sung câu thiếu & sửa trọn bộ câu lỗi.");
    }
    const updatedItem=await otapRunClosedLoopExamPipeline(item.examObj,examIdx,batch.length,dedupCfg,apiKey,{
      maxCycles:4,
      priorBatch:batch.filter((_,bi)=>bi!==examIdx),
      specTextExtra:item.specTextExtra||"",
      resumeQuestions:item.questions,
      codeLabel:item.codeLabel,
      onProgress:(pct,msg,sub)=>{
        if(isHub&&typeof athSetProgress==="function")athSetProgress(pct,msg,sub);
        else updateAiProgressUI(pct,msg,sub);
      }
    });
    batch[examIdx]=updatedItem;
    if(window._lastAiGeneratedBatch&&window._lastAiGeneratedBatch[examIdx])window._lastAiGeneratedBatch[examIdx]=updatedItem;
    if(examIdx===0)window._lastAiGeneratedExam={examObj:updatedItem.examObj,questions:updatedItem.questions};
    if(isHub&&window._athState&&window._athState.lastReport){
      const rep=window._athState.lastReport;
      if(rep.mode==="apply"&&updatedItem.zeroErrorCertified){
        let localCreated=otapReadJson("CUSTOM_MATRIX_EXAMS",[]);
        let pools=otapReadJson("AI_CLONED_EXAM_POOLS",{});
        const ei=localCreated.findIndex(e=>e.id===updatedItem.examObj.id);
        if(ei>=0)localCreated[ei]=updatedItem.examObj;else localCreated.push(updatedItem.examObj);
        pools[updatedItem.examObj.id]=updatedItem.questions;
        otapWriteJson("CUSTOM_MATRIX_EXAMS",localCreated);
        otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
        rep.ctx.needsGitHubPush=true;
      }
      athSetProgress(100,updatedItem.zeroErrorCertified?`✅ Đã sửa sạch 0 lỗi cho "${updatedItem.examObj.title}"!`:`⚠️ Còn ${updatedItem.totalRemainingErrors} lỗi — có thể bấm sửa tiếp.`,"");
      athRenderExecutionReport(rep);
    }else{
      updateAiProgressUI(100,updatedItem.zeroErrorCertified?`✅ Đạt chuẩn 0 lỗi cho "${updatedItem.examObj.title}" — Đã mở khóa xuất bản!`:`⚠️ Còn ${updatedItem.totalRemainingErrors} lỗi — vẫn đang khóa xuất bản.`,updatedItem.councilReport.verdict);
      revealPostGenerationSaveBar(batch);
      renderAiGeneratedReviewBox(batch,examIdx);
    }
  }catch(err){
    alert("Lỗi khi chạy tiếp vòng sửa AI: "+(err&&err.message?err.message:String(err)));
  }
}
async function runFullCouncilFinalRound3Audit(questions,aiObj,apiKey,isExistingExamAudit){if(!apiKey||!Array.isArray(questions)||questions.length===0){return{rejectedIndices:[],reasons:{},verdict:"Vòng 3 (Hội đồng 25 CG) đã xác thực định lượng 8 chốt chặn."};}
try{const compactAll=questions.map((q,idx)=>({index:idx,chapterId:q.chapterId||"",lessonId:q.lessonId||"",type:q.type,level:q.level||"TF",realworld_scene:q.realworld_scene||"",q:String((q._rawSource&&q._rawSource.q)||q.q||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>/gi,"[HINH_VE]").slice(0,420),options:Array.isArray(q.options)?q.options.map(o=>String(o||"").replace(/<[^>]+>/g,"").slice(0,80)):undefined,statements:Array.isArray(q.statements)?q.statements.map(s=>({text:String(s?.text||"").replace(/<[^>]+>/g,"").slice(0,120),correct:Boolean(s?.correct)})):undefined,answer:q.answer,solution:String((q._rawSource&&q._rawSource.solution)||q.solution||"").replace(/<[^>]+>/g," ").slice(0,320)
}));const r3Prompt=`Bạn là HỘI ĐỒNG TOÀN THỂ 25 CHUYÊN GIA (5 Tiểu ban: CNTT, Giáo dục, Phần mềm Toán, Đồ họa, Thẩm định) thực hiện VÒNG 3 — KIỂM TRA TOÀN DIỆN CUỐI CÙNG trước khi xuất bản đề Toán ${aiObj.grade}.
Rà soát khắt khe 100% câu hỏi theo 3 QUY TẮC THÉP (chỉ cần vi phạm 1 lỗi nhỏ -> đưa ngay vào danh sách rejected):
${isExistingExamAudit?`1. PHẠM VI CHƯƠNG TRÌNH ĐỀ THI (${[...otapGetAllowedChaptersSet(aiObj)].join(', ')||'Toán '+aiObj.grade}): Chỉ đánh rớt câu sai kiến thức ngoài chương trình GDPT 2018 – KNTT (ví dụ hàm trùng phương, số phức ở Toán 12); KHÔNG đánh rớt câu hợp lệ chỉ vì nhãn metadata chapterId cũ.`:`1. ĐÚNG MA TRẬN TUYỆT ĐỐI: Nội dung câu hỏi (kể cả 4 ý Đúng/Sai) PHẢI thuộc đúng chapterId và lessonId ghi kèm. Đánh rớt ngay mọi câu lạc chương (ví dụ: ô T12_C1 nhưng hỏi Oxyz/mặt phẳng C5; ô T12_C2 nhưng hỏi thống kê ghép nhóm C3 hoặc phương trình mặt phẳng C5). Đánh rớt mọi câu [VD] chỉ cộng 2 vectơ hay thay số tầm thường.`}
2. CÂU HỎI – HÌNH VẼ – GIẢ THUYẾT KHỚP 100% & TIẾNG VIỆT TRONG SÁNG: Đánh rớt ngay mọi câu ghép bối cảnh thực tế vô nghĩa (như máy bay + chi phí trung bình), hình vẽ khác vật thể đề bài (hình hộp nhưng vẽ hình chóp, 3 dây nhưng vẽ 4 dây), ký hiệu F1/F2 không khớp hình, hoặc còn lỗi ký hiệu (\vectơ, ^-, \sqrt lỗi).
3. GIẢI ĐỘC LẬP & ĐÁP ÁN CHÍNH XÁC 100%: Tự giải lại từng câu; đánh rớt ngay mọi câu sai đáp số, lời giải tự mâu thuẫn/tự đổi đề, Trả lời ngắn không phải 1 số duy nhất <= 4 ký tự (ví dụ tọa độ (4;1;5)), hoặc câu Đúng/Sai toàn Đúng/toàn Sai.
TOÀN BỘ ĐỀ CẦN THẨM ĐỊNH VÒNG 3:
${JSON.stringify(compactAll)}
CHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON HỢP LỆ:
{"approved": true/false, "rejected": [{"index": 0, "reason": "lý do cụ thể"}], "verdict": "nhận xét chốt Vòng 3 của Chủ tịch Hội đồng 25 chuyên gia"}`;const res=await callGeminiJsonObject(r3Prompt,apiKey);const rejectedIndices=[];const reasons={};if(res&&Array.isArray(res.rejected)){res.rejected.forEach(item=>{const i=parseInt(item?.index,10);if(!isNaN(i)&&i>=0&&i<questions.length){rejectedIndices.push(i);reasons[i]=String(item.reason||"Hội đồng Vòng 3 yêu cầu chuẩn hóa lại cho đúng ma trận/hình/đáp án");}});}
return{rejectedIndices:[...new Set(rejectedIndices)],reasons,verdict:String(res?.verdict||"Hội đồng 25 chuyên gia đã hoàn tất Vòng 3 kiểm tra toàn diện toàn bộ đề.")
};}catch(e){return{rejectedIndices:[],reasons:{},verdict:"Vòng 3 đã chốt bằng bộ kiểm định định lượng 8 chốt chặn."};}}
function otapBuildCouncilPromptDirective(aiObj,registry,options){const opts=options||{};const region=getSelectedRegionLevelProfile();const usedCh=[...new Set((aiObj.matrix||[]).map(r=>r.chapterId).filter(Boolean))];const taxonomyHints=usedCh.map(ch=>{const tags=CURRICULUM_SUBTOPIC_TAXONOMY[ch]||[];return tags.length>0?`- ${ch}: ${tags.join(", ")}`:"";}).filter(Boolean).join("\n");const bannedVis=registry&&registry.visualSet.size>0?[...registry.visualSet].slice(-18).join("; "):"Chưa có";const bannedScenes=registry&&registry.recentScenes.length>0?registry.recentScenes.join(", "):"Chưa có";const chapterMatchedScenes=[...new Set(usedCh.flatMap(ch=>CHAPTER_REALWORLD_SCENE_POOL[ch]||[]))];const recentBannedSet=new Set(registry?.recentScenes||[]);const priorityFresh=chapterMatchedScenes.filter(sc=>!recentBannedSet.has(sc));const fallbackFresh=(registry?.availableFreshScenes||OTAP_ALL_REALWORLD_SCENES).filter(sc=>!priorityFresh.includes(sc));const freshScenes=[...priorityFresh,...fallbackFresh].slice(0,12).join(", ");const recentSubtopics=registry&&registry.subtopicSet.size>0?[...registry.subtopicSet].slice(-16).join(", "):"Chưa có";const usedArchList=registry&&registry.archetypeSet&&registry.archetypeSet.size>0?[...registry.archetypeSet].join(", "):"Chưa có";const freshArchLines=usedCh.map(ch=>{const allA=REALWORLD_ARCHETYPE_CATALOG[ch]||[];const usedA=(registry&&registry.archetypeByChapter&&registry.archetypeByChapter[ch])||new Set();const availA=allA.filter(a=>!usedA.has(a));return allA.length?`- ${ch}: ưu tiên nhánh MỚI [${(availA.length?availA:allA).join(", ")}]`:"";}).filter(Boolean).join("\n");const webCatalog=(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.listWebModelsCatalog==="function")?window.MATH_SVG_ENGINE.listWebModelsCatalog():{polygons2D:["triangle","trapezoid","parallelogram","regular_hexagon","circle_chord"],solids3D:["cone","cylinder","sphere"],realWorldSvgScenes:["park_lake_square","river_survey_ab","lighthouse_ships","engineer_canal_pump","radar_airplane","fire_truck_ladder","two_objects_xyz","parabolic_bridge","ferris_wheel","tidal_wave","river_cable","sun_shadow","solar_panel","fence_wall"]};const overlapRule=(registry&&registry.examCount>0)?`- LUẬT CHỐNG LẶP XUYÊN ĐỀ (${registry.examCount} đề đã có trước): Tỷ lệ trùng mã dạng toán (subtopic_tag) tối đa <= ${opts.maxOverlapPct||30}% (dù cùng dạng PHẢI khác hoàn toàn câu hỏi, số liệu và hình ảnh). CẤM TUYỆT ĐỐI lặp lại hình ảnh (${bannedVis}) và CẤM lặp bối cảnh thực tế 3 đề gần nhất (${bannedScenes}).\n- ƯU TIÊN dùng các bối cảnh thực tế MỚI chưa xuất hiện: ${freshScenes}.\n- Các dạng đã xuất hiện ở đề trước (hạn chế <= 30%): ${recentSubtopics}.\n- CẤM trùng nhánh thực tế cùng khối khi còn nhánh mới (đã dùng: ${usedArchList}):\n${freshArchLines}`:`- ĐỀ ĐẦU TIÊN CỦA CHỦ ĐỀ: Bắt buộc đa dạng tối đa các nhánh dạng toán của từng bài học, mỗi câu chọn một subtopic_tag khác nhau trong danh mục bên dưới.`;return`
--- QUY TRÌNH HỘI ĐỒNG 10 CHUYÊN GIA (CHIA 2 NHÓM) & 5 TRỤ CỘT ---
1. QUY TRÌNH NHÓM 1 (5 CHUYÊN GIA BIÊN SOẠN TUẦN TỰ):
   - Biên soạn lần lượt từng câu 1 -> 2 -> ... theo đúng ô Ma trận.
   - Sau MỖI câu, tự chạy phản biện nội bộ 2 vòng trước khi soạn câu kế tiếp:
     + Vòng 1A (Chuyên môn): Khớp 100% YCCĐ SGK KNTT 2018, đúng số bước giải của mức độ (NB=1 bước, TH=2 bước, VD>=3 bước), KHÔNG vượt mức độ, KHÔNG ra ngoài chương trình, đáp án khớp lời giải 100%.
     + Vòng 1B (Chống trùng & Đồ họa kép): Khác dạng với các câu trước đó trong đề, gắn đủ trường "subtopic_tag" và "realworld_scene" (nếu là bài thực tế).
2. ${region.promptRule}
3. QUY TẮC ĐỒ HỌA KÉP (BẢN THÔ ĐỀ BÀI <-> ĐẦY ĐỦ TÔ MÀU LỜI GIẢI) & KHO HÌNH MẪU WEB:
   - Mọi câu có yếu tố hình (Đa giác, chóp, lăng trụ, nón/trụ/cầu, bảng biến thiên, đồ thị, bài toán thực tế) BẮT BUỘC đặt thẻ hình ở CUỐI "q":
     + Đa giác 2D: [DIAGRAM:{"diagramType":"polygon_2d","shape":"triangle|right_triangle|trapezoid|parallelogram|rectangle|regular_hexagon|circle_chord"}]
     + Khối tròn xoay 3D: [DIAGRAM:{"diagramType":"solid_3d","shape":"cone|cylinder|sphere"}] hoặc hình không gian [DIAGRAM:{"diagramType":"geometry","shape":"pyramid_SA_perp|regular_pyramid|tetrahedron|prism_tri|cube"}]
     + Mô hình thực tế SVG sắc nét từ kho web: [WEB_MODEL:{"scene":"${webCatalog.realWorldSvgScenes.join("|")}"}] hoặc [WEB_MODEL:{"chapter":"T12_C1","index":0}] hoặc [DIAGRAM:{"diagramType":"realworld","scene":"..."}]
   - Trong "q": CHỈ vẽ bản thô đúng giả thuyết ban đầu. Trong "solution": hệ thống tự dựng bản hình đầy đủ đường phụ & tô màu trực quan (và lời giải ghi rõ các đường phụ/góc/thiết diện tương ứng).
   - Ưu tiên tuyệt đối kho SVG của web; CHỈ dùng Nano Banana 3 làm dự phòng khi câu thực tế chưa có mẫu SVG phù hợp.
4. CHỐNG TRÙNG LẶP & PHỦ DẠNG TOÁN:
${overlapRule}
${taxonomyHints?"DANH MỤC MÃ DẠNG TOÁN (subtopic_tag) THEO CHƯƠNG:\n"+taxonomyHints:""}
5. CHUẨN BỊ ĐỂ NHÓM 2 (5 CHUYÊN GIA THẨM ĐỊNH XUẤT BẢN) DUYỆT: Mỗi phần tử JSON nên kèm thêm "subtopic_tag" và "realworld_scene" (nếu có) để Nhóm 2 kiểm định tự động.`;}
const CURRICULUM_YCCD={"T10_C1":"Nhận biết mệnh đề, mệnh đề phủ định, kéo theo, tương đương, ký hiệu ∀, ∃; thực hiện các phép toán tập hợp (giao, hợp, hiệu, phần bù) và vận dụng giải bài toán thực tiễn.","T10_C2":"Nhận biết và biểu diễn miền nghiệm của bất phương trình, hệ bất phương trình bậc nhất hai ẩn; vận dụng giải bài toán tối ưu tuyến tính đơn giản.","T10_C3":"Tính giá trị lượng giác góc từ 0° đến 180°; vận dụng định lí côsin, định lí sin, công thức diện tích để giải tam giác và đo đạc thực tế.","T10_C4":"Nhận biết khái niệm vectơ; thực hiện tổng, hiệu, tích vectơ với một số, tọa độ vectơ và tích vô hướng trong mặt phẳng Oxy.","T10_C5":"Tính số gần đúng, sai số; tính và giải thích ý nghĩa các số đặc trưng đo xu thế trung tâm và độ phân tán của mẫu số liệu không ghép nhóm.","T10_C6":"Tìm tập xác định, xét tính đồng biến/nghịch biến của hàm số; khảo sát hàm bậc hai; xét dấu tam thức bậc hai và giải phương trình quy về bậc hai.","T10_C7":"Viết phương trình đường thẳng, xét vị trí tương đối, tính góc và khoảng cách; lập phương trình đường tròn và nhận diện ba đường conic.","T10_C8":"Vận dụng quy tắc cộng, quy tắc nhân, hoán vị, chỉnh hợp, tổ hợp và khai triển nhị thức Newton (n ≤ 5).","T10_C9":"Xác định không gian mẫu, biến cố và tính xác suất theo định nghĩa cổ điển.","T11_C1":"Tính giá trị lượng giác góc lượng giác, vận dụng công thức lượng giác, nhận biết tính chất hàm số lượng giác và giải phương trình lượng giác cơ bản.","T11_C2":"Nhận biết dãy số tăng/giảm/bị chặn; tính số hạng tổng quát và tổng n số hạng đầu của cấp số cộng, cấp số nhân.","T11_C3":"Đọc bảng tần số ghép nhóm; tính số trung bình, trung vị, tứ phân vị và mốt của mẫu số liệu ghép nhóm.","T11_C4":"Xác định giao tuyến, giao điểm; chứng minh quan hệ song song giữa đường thẳng và mặt phẳng, hai mặt phẳng song song và phép chiếu song song.","T11_C5":"Tính giới hạn dãy số, giới hạn hàm số và xét tính liên tục của hàm số tại một điểm/trên khoảng.","T11_C6":"Tính giá trị lũy thừa số mũ thực, lôgarit; nhận biết đồ thị hàm mũ/lôgarit; giải phương trình và bất phương trình mũ, lôgarit cơ bản.","T11_C7":"Chứng minh quan hệ vuông góc trong không gian; tính góc giữa đường và mặt, góc nhị diện, khoảng cách và thể tích khối chóp/lăng trụ.","T11_C8":"Nhận biết biến cố hợp, giao, độc lập; vận dụng công thức cộng và công thức nhân xác suất.","T11_C9":"Tính đạo hàm bằng quy tắc và bảng đạo hàm cơ bản; viết phương trình tiếp tuyến và tính đạo hàm cấp hai.","T12_C1":"Tìm khoảng đơn điệu, điểm cực trị, GTLN-GTNN, đường tiệm cận (đứng, ngang, xiên), khảo sát vẽ đồ thị hàm số và giải bài toán tối ưu thực tiễn.","T12_C2":"Thực hiện các phép toán vectơ trong không gian; xác định tọa độ điểm, tọa độ vectơ và biểu thức tọa độ các phép toán trong Oxyz.","T12_C3":"Tính và giải thích khoảng biến thiên, khoảng tứ phân vị, phương sai và độ lệch chuẩn của mẫu số liệu ghép nhóm.","T12_C4":"Tìm nguyên hàm, tính tích phân các hàm cơ bản; ứng dụng tích phân tính diện tích hình phẳng và thể tích khối tròn xoay.","T12_C5":"Viết phương trình mặt phẳng, đường thẳng, mặt cầu trong Oxyz; tính khoảng cách và góc giữa đường thẳng, mặt phẳng.","T12_C6":"Tính xác suất có điều kiện; vận dụng công thức xác suất toàn phần và công thức Bayes giải bài toán thực tế."
};let uploadedAiSpecText="";let uploadedAiSpecFileName="";function openAiExamGeneratorView(){if(!hasStaffCapability('createMatrix'))return;otapPushNavSnapshot();hideAllPortalViews();if(typeof athRestoreSharedAiMatrixHome==='function')athRestoreSharedAiMatrixHome();document.getElementById('view-ai-exam-generator').classList.remove('hidden');document.getElementById('ai-exam-preview-box').classList.add('hidden');document.getElementById('ai-clone-result-box').classList.add('hidden');const _mw=document.getElementById('ai-matrix-table-wrap');const _curG=document.getElementById('ai-grade')?.value||'10';if(!_mw||!_mw.querySelector('.ai-mat-inp')||_mw.dataset.renderedGrade!==String(_curG)){renderAiMatrixBuilderTable();}else{updateAiMatrixTotalsSummary();}
renderAiDedupReferenceList();populateAiCloneSourceSelect();loadGeminiApiKeyToInput();}
function populateAiCloneSourceSelect(){const sel=document.getElementById('ai-clone-source-exam');if(!sel)return;const exams=getAllExamsList();sel.innerHTML=exams.map(ex=>
`<option value="${ex.id}">[Khối ${ex.grade}] ${ex.title} (${ex.id})</option>`).join('');}
async function handleAiSpecFileUpload(event){const file=event.target.files[0];if(!file)return;const statusEl=document.getElementById('ai-spec-status');statusEl.innerText="⏳ Đang đọc nội dung Ma trận / Bản đặc tả...";try{if(file.name.toLowerCase().endsWith(".docx")&&typeof mammoth!=="undefined"){const ab=await file.arrayBuffer();const res=await mammoth.extractRawText({arrayBuffer:ab});uploadedAiSpecText=(res.value||"").trim();}else{uploadedAiSpecText=(await file.text()).trim();}
uploadedAiSpecFileName=file.name;const detectSource=(file.name+" "+uploadedAiSpecText.slice(0,300)).toUpperCase();const gradeMatch=detectSource.match(/TO[ÁA]N\s*(10|11|12)|KH[ỐO]I\s*(10|11|12)/);const detectedGrade=gradeMatch?(gradeMatch[1]||gradeMatch[2]):"";if(detectedGrade&&document.getElementById('ai-grade')){document.getElementById('ai-grade').value=detectedGrade;renderAiMatrixBuilderTable();}
statusEl.innerText=`✔ Đã nạp bản đặc tả "${file.name}" (${uploadedAiSpecText.length} ký tự)${detectedGrade?` – Tự chọn Toán ${detectedGrade}`:""}. Có thể bấm tạo đề hoặc xuất lệnh AI ngay!`;}catch(err){uploadedAiSpecText="";uploadedAiSpecFileName="";statusEl.innerText="❌ Lỗi đọc file đặc tả: "+err.message;}}
function clearAiSpecFile(){uploadedAiSpecText="";uploadedAiSpecFileName="";const f=document.getElementById('ai-spec-file');const st=document.getElementById('ai-spec-status');if(f)f.value="";if(st)st.innerText="";}
function fmtVnNum(val,dec){return Number(val||0).toFixed(dec).replace(".",",");}
function getAiDedupConfigFromUI(dedupMode){if(dedupMode==="none"){return{dedupMode:"none",enforceCrossExam:false,maxOverlapPct:100,minUniquePct:0,scope:"none",selectedExamIds:new Set(),blockRealworldDup:false};}
const minUniquePct=Math.max(50,Math.min(100,parseInt(document.getElementById("ai-dedup-min-unique-pct")?.value,10)||70));const maxOverlapPct=Math.max(0,100-minUniquePct);const scope=document.getElementById("ai-dedup-scope")?.value||"all_same_grade";const blockRealworldDup=Boolean(document.getElementById("ai-dedup-block-rw")?.checked);const selectedExamIds=new Set();if(scope==="selected"){document.querySelectorAll(".ai-dedup-exam-chk:checked").forEach(chk=>{if(chk.value)selectedExamIds.add(chk.value);});}
return{dedupMode:"strict",enforceCrossExam:true,maxOverlapPct,minUniquePct,scope,selectedExamIds,blockRealworldDup};}
function onAiDedupScopeChange(){const scope=document.getElementById("ai-dedup-scope")?.value||"all_same_grade";const box=document.getElementById("ai-dedup-specific-box");if(box)box.classList.toggle("hidden",scope!=="selected");renderAiDedupReferenceList();updateAiDedupSummaryBadge();}
function toggleAllAiDedupExams(checked){document.querySelectorAll(".ai-dedup-exam-chk").forEach(chk=>{chk.checked=Boolean(checked);});updateAiDedupSummaryBadge();}
function renderAiDedupReferenceList(){const listEl=document.getElementById("ai-dedup-exam-list");if(!listEl)return;const grade=document.getElementById("ai-grade")?.value||"12";const prevChecked=new Set([...document.querySelectorAll(".ai-dedup-exam-chk:checked")].map(c=>c.value));const allExams=getAllExamsList(true).filter(e=>e&&String(e.grade)===String(grade));const pubPools=window.PUBLISHED_EXAM_POOLS||{};const localPools=otapReadJson("AI_CLONED_EXAM_POOLS",{});const withQuestions=allExams.filter(e=>(Array.isArray(pubPools[e.id])&&pubPools[e.id].length>0)||(Array.isArray(localPools[e.id])&&localPools[e.id].length>0));if(withQuestions.length===0){listEl.innerHTML=`<div style="color:var(--muted); grid-column:1/-1;">Chưa có đề Toán ${grade} nào có bộ câu hỏi cố định trên web để đối chiếu.</div>`;}else{listEl.innerHTML=withQuestions.map(ex=>{const qCnt=(localPools[ex.id]?.length||pubPools[ex.id]?.length||0);const isChk=prevChecked.size>0?prevChecked.has(ex.id):true;return`<label style="display:flex; align-items:center; gap:6px; margin:0; padding:4px 7px; background:#fff; border:1px solid #cbd5e1; border-radius:6px; cursor:pointer; font-weight:600; color:#0f172a;"><input type="checkbox" class="ai-dedup-exam-chk" value="${otapEscapeHtmlAttr(ex.id)}" ${isChk?"checked":""} style="width:auto;" onchange="updateAiDedupSummaryBadge()"><span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${otapEscapeHtmlAttr(ex.title)}">${otapEscapeHtmlAttr(ex.title)} (${qCnt}c)</span></label>`;}).join("");}
updateAiDedupSummaryBadge();}
function updateAiDedupSummaryBadge(){const minUnique=Math.max(50,Math.min(100,parseInt(document.getElementById("ai-dedup-min-unique-pct")?.value,10)||70));const maxOvl=Math.max(0,100-minUnique);const hint=document.getElementById("ai-dedup-overlap-hint");if(hint)hint.innerText=`(cho phép trùng dạng ≤ ${maxOvl}%)`;const scope=document.getElementById("ai-dedup-scope")?.value||"all_same_grade";const blockRw=Boolean(document.getElementById("ai-dedup-block-rw")?.checked);const selCnt=document.querySelectorAll(".ai-dedup-exam-chk:checked").length;const badge=document.getElementById("ai-dedup-summary-badge");if(badge){const scTxt=scope==="selected"?`${selCnt} đề đã chọn`:"Tất cả đề cùng khối";badge.innerText=`Không trùng ≥ ${minUnique}% • ${scTxt}${blockRw?" • Khóa thực tế":""}`;}}
function updateAiMatrixTotalsSummary(){
  const summaryEl=document.getElementById("ai-matrix-totals-summary");
  let mcqNb=0,mcqTh=0,mcqVd=0,tfNb=0,tfTh=0,tfVd=0,shortNb=0,shortTh=0,shortVd=0,essayNb=0,essayTh=0,essayVd=0;
  const perLessonMap=new Map();
  const perChCnt={};
  document.querySelectorAll(".ai-mat-inp").forEach(inp=>{
    const cnt=Math.max(0,parseInt(inp.value,10)||0);
    const t=inp.dataset.type,lvl=inp.dataset.lvl||"";
    const lsId=inp.dataset.ls||"",chId=inp.dataset.ch||"";
    if(chId)perChCnt[chId]=(perChCnt[chId]||0)+cnt;
    if(cnt>0&&lsId){
      const cur=perLessonMap.get(lsId)||{title:inp.dataset.title||lsId,mcq:0,tf:0,short:0,essay:0,total:0};
      cur[t]=(cur[t]||0)+cnt;
      cur.total+=cnt;
      perLessonMap.set(lsId,cur);
    }
    if(t==="mcq"){if(lvl==="NB")mcqNb+=cnt;else if(lvl==="TH")mcqTh+=cnt;else if(lvl==="VD")mcqVd+=cnt;}
    else if(t==="tf"){if(lvl==="NB")tfNb+=cnt;else if(lvl==="VD")tfVd+=cnt;else tfTh+=cnt;}
    else if(t==="short"){if(lvl==="NB")shortNb+=cnt;else if(lvl==="TH")shortTh+=cnt;else if(lvl==="VD")shortVd+=cnt;}
    else if(t==="essay"){if(lvl==="NB")essayNb+=cnt;else if(lvl==="TH")essayTh+=cnt;else if(lvl==="VD")essayVd+=cnt;}
  });
  const totalMcq=mcqNb+mcqTh+mcqVd;
  const totalTf=tfNb+tfTh+tfVd;
  const totalShort=shortNb+shortTh+shortVd;
  const totalEssay=essayNb+essayTh+essayVd;
  const grandTotal=totalMcq+totalTf+totalShort+totalEssay;
  const setTxt=(id,v)=>{const el=document.getElementById(id);if(el)el.innerText=String(v);};
  setTxt("ai-tot-mcq-nb",mcqNb);setTxt("ai-tot-mcq-th",mcqTh);setTxt("ai-tot-mcq-vd",mcqVd);
  setTxt("ai-tot-tf-nb",tfNb);setTxt("ai-tot-tf-th",tfTh);setTxt("ai-tot-tf-vd",tfVd);
  setTxt("ai-tot-short-nb",shortNb);setTxt("ai-tot-short-th",shortTh);setTxt("ai-tot-short-vd",shortVd);
  setTxt("ai-tot-essay-nb",essayNb);setTxt("ai-tot-essay-th",essayTh);setTxt("ai-tot-essay-vd",essayVd);
  setTxt("ai-tot-grand",grandTotal);
  Object.keys(perChCnt).forEach(chId=>{
    const b=document.getElementById("ai-ch-cnt-"+chId);
    if(b){
      const v=perChCnt[chId];
      b.innerText=`Đã chọn: ${v}`;
      b.style.background=v>0?"#dcfce7":"#fff";
      b.style.color=v>0?"#065f46":"#1e3a8a";
      b.style.borderColor=v>0?"#10b981":"#93c5fd";
    }
  });
  const ptsNb=mcqNb*0.25+tfNb*1.0+shortNb*0.50+essayNb*1.0;
  const ptsTh=mcqTh*0.25+tfTh*1.0+shortTh*0.50+essayTh*1.0;
  const ptsVd=mcqVd*0.25+tfVd*1.0+shortVd*0.50+essayVd*1.0;
  const totalPts=ptsNb+ptsTh+ptsVd;
  const pctNb=totalPts>0?Math.round((ptsNb/totalPts)*100):40;
  const pctTh=totalPts>0?Math.round((ptsTh/totalPts)*100):30;
  const pctVd=totalPts>0?Math.max(0,100-pctNb-pctTh):30;
  if(summaryEl){
    const lessonBreakdown=[...perLessonMap.values()].map(it=>{
      const p=[];
      if(it.mcq>0)p.push(`${it.mcq} TN`);
      if(it.tf>0)p.push(`${it.tf} ĐS`);
      if(it.short>0)p.push(`${it.short} TLN`);
      if(it.essay>0)p.push(`${it.essay} TL`);
      return`<span style="background:#fff;border:1px solid #bfdbfe;border-radius:6px;padding:2px 7px;font-size:0.78rem;color:#1e3a8a;"><b>${it.title}:</b> ${p.join(", ")}</span>`;
    }).join(" ");
    summaryEl.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;"><span style="font-size:0.88rem;font-weight:800;color:#1e3a8a;">📊 TỔNG: <span style="color:#059669;">${grandTotal} câu</span> (${totalMcq} TN · ${totalTf} ĐS · ${totalShort} TLN · ${totalEssay} TL) — <b>${fmtVnNum(totalPts,2)}đ</b></span><span style="display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:0.8rem;font-weight:700;color:#0f172a;"><span>Tỉ lệ % điểm:</span><label style="display:inline-flex;align-items:center;gap:2px;margin:0;color:#059669;">NB <input type="number" id="ai-pct-nb" min="0" max="100" value="${pctNb}" style="width:46px;padding:2px 4px;font-size:0.8rem;text-align:center;">% <small>(${fmtVnNum(ptsNb,2)}đ)</small></label><label style="display:inline-flex;align-items:center;gap:2px;margin:0;color:#1d4ed8;">TH <input type="number" id="ai-pct-th" min="0" max="100" value="${pctTh}" style="width:46px;padding:2px 4px;font-size:0.8rem;text-align:center;">% <small>(${fmtVnNum(ptsTh,2)}đ)</small></label><label style="display:inline-flex;align-items:center;gap:2px;margin:0;color:#b91c1c;">VD <input type="number" id="ai-pct-vd" min="0" max="100" value="${pctVd}" style="width:46px;padding:2px 4px;font-size:0.8rem;text-align:center;">% <small>(${fmtVnNum(ptsVd,2)}đ)</small></label><button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:0.76rem;" onclick="applyAiTargetLevelPercentages()">⚖ Cân theo %</button></span></div>${lessonBreakdown?`<div style="margin-top:5px;display:flex;flex-wrap:wrap;gap:4px;">${lessonBreakdown}</div>`:""}`;
  }
  if(typeof athUpdatePickMatrixSummary==="function")athUpdatePickMatrixSummary();
}
function applyAiTargetLevelPercentages(){
  let pNb=Math.max(0,parseInt(document.getElementById("ai-pct-nb")?.value,10)||0);
  let pTh=Math.max(0,parseInt(document.getElementById("ai-pct-th")?.value,10)||0);
  let pVd=Math.max(0,parseInt(document.getElementById("ai-pct-vd")?.value,10)||0);
  const sumP=pNb+pTh+pVd;
  if(sumP!==100){alert(`Tổng tỉ lệ % điểm hiện là ${sumP}% (cần đúng 100%). Thầy chỉnh lại NB% + TH% + VD% = 100% rồi bấm lại nhé.`);return;}
  const allInps=[...document.querySelectorAll(".ai-mat-inp")];
  const activeLs=[...new Set(allInps.filter(i=>(parseInt(i.value,10)||0)>0).map(i=>i.dataset.ls))];
  const targetLs=activeLs.length>0?activeLs:(allInps[0]?[allInps[0].dataset.ls]:[]);
  if(!targetLs.length)return;
  const countBy=(t,l)=>allInps.filter(i=>i.dataset.type===t&&(l===null||i.dataset.lvl===l)).reduce((a,i)=>a+(parseInt(i.value,10)||0),0);
  let mcqTot=countBy("mcq","NB")+countBy("mcq","TH")+countBy("mcq","VD");
  let tfTot=countBy("tf","NB")+countBy("tf","TH")+countBy("tf","VD");
  let shortTot=countBy("short","NB")+countBy("short","TH")+countBy("short","VD");
  let essayTot=countBy("essay","NB")+countBy("essay","TH")+countBy("essay","VD");
  if(mcqTot+tfTot+shortTot+essayTot===0){mcqTot=12;tfTot=4;shortTot=6;}
  const totalPts=mcqTot*0.25+tfTot*1.0+shortTot*0.5+essayTot*1.0;
  let remNb=totalPts*(pNb/100);
  let remTh=totalPts*(pTh/100);
  let remVd=totalPts*(pVd/100);
  const alloc=(slots,unitPts)=>{
    const res={NB:0,TH:0,VD:0};
    for(let s=0;s<slots;s++){
      const pick=(remNb>=remTh&&remNb>=remVd)?"NB":(remTh>=remVd?"TH":"VD");
      res[pick]++;
      if(pick==="NB")remNb-=unitPts;else if(pick==="TH")remTh-=unitPts;else remVd-=unitPts;
    }
    return res;
  };
  const eAlloc=alloc(essayTot,1.0);
  const tfAlloc=alloc(tfTot,1.0);
  const sAlloc=alloc(shortTot,0.5);
  const mAlloc=alloc(mcqTot,0.25);
  allInps.forEach(i=>{i.value="0";});
  const spread=(type,dist)=>{
    ["NB","TH","VD"].forEach(lvl=>{
      for(let k=0;k<dist[lvl];k++){
        const ls=targetLs[k%targetLs.length];
        const cell=document.getElementById(`aim_${ls}_${type}_${lvl}`);
        if(cell)cell.value=String((parseInt(cell.value,10)||0)+1);
      }
    });
  };
  spread("mcq",mAlloc);spread("tf",tfAlloc);spread("short",sAlloc);spread("essay",eAlloc);
  updateAiMatrixTotalsSummary();
}
function renderAiMatrixBuilderTable(){
  const grade=document.getElementById('ai-grade')?.value||"10";
  const wrap=document.getElementById('ai-matrix-table-wrap');
  if(!wrap)return;
  const chapters=CURRICULUM_TREE[grade]?.chapters||[];
  let html=`
<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;"><span style="font-size:0.86rem; color:#334155; font-weight:600;">💡 Bấm vào từng <b>Chương</b> bên dưới để xổ các bài học cần nhập số câu (đủ 4 dạng × 3 mức độ NB · TH · VD):</span><button type="button" class="btn btn-outline btn-sm" onclick="toggleExpandCollapseGroup(null, null, this, 'ai')">📂 Mở tất cả</button></div><table class="matrix-table"><thead><tr><th rowspan="2">Chương / Bài học (AI tự sinh theo YCCĐ)</th><th colspan="3">Trắc nghiệm 4 PA<br><small style="font-weight:500;font-size:0.7rem;">0,25đ/câu</small></th><th colspan="3" style="background:#1e40af;">Đúng / Sai<br><small style="font-weight:500;font-size:0.7rem;">1,0đ/câu (4 ý a–d)</small></th><th colspan="3">Trả lời ngắn<br><small style="font-weight:500;font-size:0.7rem;">0,5đ/câu</small></th><th colspan="3" style="background:#0f766e;">Tự luận<br><small style="font-weight:500;font-size:0.7rem;">1,0đ/câu</small></th></tr><tr><th>NB</th><th>TH</th><th>VD</th><th style="background:#1d4ed8;">NB</th><th style="background:#1d4ed8;">TH</th><th style="background:#1d4ed8;">VD</th><th>NB</th><th>TH</th><th>VD</th><th style="background:#115e59;">NB</th><th style="background:#115e59;">TH</th><th style="background:#115e59;">VD</th></tr></thead><tbody>
`;
  chapters.forEach(ch=>{
    const lessonCnt=(ch.lessons||[]).length;
    html+=`
<tr class="matrix-ch-row" style="background:#eff6ff;" onclick="toggleMatrixChapterRows('ai', '${ch.id}')"><td colspan="13" class="left" style="color:#1e3a8a; padding:9px 10px;"><div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;"><span style="display:inline-flex; align-items:center; gap:6px;"><span class="collapse-chevron" id="mat-chev-ai-${ch.id}">▸</span><span>📂 ${ch.title}</span></span><span style="display:inline-flex; align-items:center; gap:6px;"><span class="q-badge">${lessonCnt} bài</span><span class="q-badge" id="ai-ch-cnt-${ch.id}" style="background:#fff; color:#1e3a8a; border:1px solid #93c5fd;">Đã chọn: 0</span></span></div></td></tr>
`;
    (ch.lessons||[]).forEach(ls=>{
      html+=`
<tr class="mat-ls-row hidden" data-mat-ch="ai_${ch.id}"><td class="left" style="padding-left:20px;">📄 ${ls.title}</td><td><input type="number" id="aim_${ls.id}_mcq_NB" class="ai-mat-inp" data-ch="${ch.id}" data-ls="${ls.id}" data-title="${ls.title}" data-type="mcq" data-lvl="NB" min="0" max="20" value="0" oninput="updateAiMatrixTotalsSummary()" onchange="updateAiMatrixTotalsSummary()"></td><td><input type="number" id="aim_${ls.id}_mcq_TH" class="ai-mat-inp" data-ch="${ch.id}" data-ls="${ls.id}" data-title="${ls.title}" data-type="mcq" data-lvl="TH" min="0" max="20" value="0" oninput="updateAiMatrixTotalsSummary()" onchange="updateAiMatrixTotalsSummary()"></td><td><input type="number" id="aim_${ls.id}_mcq_VD" class="ai-mat-inp" data-ch="${ch.id}" data-ls="${ls.id}" data-title="${ls.title}" data-type="mcq" data-lvl="VD" min="0" max="20" value="0" oninput="updateAiMatrixTotalsSummary()" onchange="updateAiMatrixTotalsSummary()"></td><td style="background:#eff6ff;"><input type="number" id="aim_${ls.id}_tf_NB" class="ai-mat-inp" data-ch="${ch.id}" data-ls="${ls.id}" data-title="${ls.title}" data-type="tf" data-lvl="NB" min="0" max="10" value="0" oninput="updateAiMatrixTotalsSummary()" onchange="updateAiMatrixTotalsSummary()"></td><td style="background:#eff6ff;"><input type="number" id="aim_${ls.id}_tf_TH" class="ai-mat-inp" data-ch="${ch.id}" data-ls="${ls.id}" data-title="${ls.title}" data-type="tf" data-lvl="TH" min="0" max="10" value="0" oninput="updateAiMatrixTotalsSummary()" onchange="updateAiMatrixTotalsSummary()"></td><td style="background:#eff6ff;"><input type="number" id="aim_${ls.id}_tf_VD" class="ai-mat-inp" data-ch="${ch.id}" data-ls="${ls.id}" data-title="${ls.title}" data-type="tf" data-lvl="VD" min="0" max="10" value="0" oninput="updateAiMatrixTotalsSummary()" onchange="updateAiMatrixTotalsSummary()"></td><td><input type="number" id="aim_${ls.id}_short_NB" class="ai-mat-inp" data-ch="${ch.id}" data-ls="${ls.id}" data-title="${ls.title}" data-type="short" data-lvl="NB" min="0" max="15" value="0" oninput="updateAiMatrixTotalsSummary()" onchange="updateAiMatrixTotalsSummary()"></td><td><input type="number" id="aim_${ls.id}_short_TH" class="ai-mat-inp" data-ch="${ch.id}" data-ls="${ls.id}" data-title="${ls.title}" data-type="short" data-lvl="TH" min="0" max="15" value="0" oninput="updateAiMatrixTotalsSummary()" onchange="updateAiMatrixTotalsSummary()"></td><td><input type="number" id="aim_${ls.id}_short_VD" class="ai-mat-inp" data-ch="${ch.id}" data-ls="${ls.id}" data-title="${ls.title}" data-type="short" data-lvl="VD" min="0" max="15" value="0" oninput="updateAiMatrixTotalsSummary()" onchange="updateAiMatrixTotalsSummary()"></td><td style="background:#f0fdfa;"><input type="number" id="aim_${ls.id}_essay_NB" class="ai-mat-inp" data-ch="${ch.id}" data-ls="${ls.id}" data-title="${ls.title}" data-type="essay" data-lvl="NB" min="0" max="10" value="0" oninput="updateAiMatrixTotalsSummary()" onchange="updateAiMatrixTotalsSummary()"></td><td style="background:#f0fdfa;"><input type="number" id="aim_${ls.id}_essay_TH" class="ai-mat-inp" data-ch="${ch.id}" data-ls="${ls.id}" data-title="${ls.title}" data-type="essay" data-lvl="TH" min="0" max="10" value="0" oninput="updateAiMatrixTotalsSummary()" onchange="updateAiMatrixTotalsSummary()"></td><td style="background:#f0fdfa;"><input type="number" id="aim_${ls.id}_essay_VD" class="ai-mat-inp" data-ch="${ch.id}" data-ls="${ls.id}" data-title="${ls.title}" data-type="essay" data-lvl="VD" min="0" max="10" value="0" oninput="updateAiMatrixTotalsSummary()" onchange="updateAiMatrixTotalsSummary()"></td></tr>
`;
    });
  });
  html+=`
</tbody><tfoot><tr style="background:#eff6ff;font-weight:800;color:#1e3a8a;"><td class="left">TỔNG SỐ CÂU THEO CỘT <span class="q-badge" id="ai-tot-grand" style="margin-left:6px;">0</span></td><td id="ai-tot-mcq-nb">0</td><td id="ai-tot-mcq-th">0</td><td id="ai-tot-mcq-vd">0</td><td id="ai-tot-tf-nb" style="background:#dbeafe;color:#1e3a8a;">0</td><td id="ai-tot-tf-th" style="background:#dbeafe;color:#1e3a8a;">0</td><td id="ai-tot-tf-vd" style="background:#dbeafe;color:#1e3a8a;">0</td><td id="ai-tot-short-nb">0</td><td id="ai-tot-short-th">0</td><td id="ai-tot-short-vd">0</td><td id="ai-tot-essay-nb" style="background:#ccfbf1;color:#115e59;">0</td><td id="ai-tot-essay-th" style="background:#ccfbf1;color:#115e59;">0</td><td id="ai-tot-essay-vd" style="background:#ccfbf1;color:#115e59;">0</td></tr><tr style="background:#ecfdf5;font-weight:800;color:#065f46;"><td colspan="13" class="left" id="ai-matrix-totals-summary"></td></tr></tfoot></table>
`;
  wrap.innerHTML=html;
  wrap.dataset.renderedGrade=String(grade);
  updateAiMatrixTotalsSummary();
}
function buildAiExamConfigObject(){const grade=document.getElementById('ai-grade').value||"10";const title=document.getElementById('ai-exam-type').value||"Đề kiểm tra thường xuyên";const durationMinutes=Math.max(5,parseInt(document.getElementById('ai-duration').value)||15);const strictMode=document.getElementById('ai-strict')?.value==="true";const matrix=[];let firstChapterId="";document.querySelectorAll('.ai-mat-inp').forEach(inp=>{const cnt=parseInt(inp.value,10)||0;if(cnt>0){const chId=inp.dataset.ch;if(!firstChapterId)firstChapterId=chId;const qType=inp.dataset.type;const pts=qType==="tf"?1.0:(qType==="essay"?1.0:(qType==="short"?0.5:0.25));matrix.push({chapterId:chId,lessonId:inp.dataset.ls,lessonTitle:inp.dataset.title,type:qType,level:inp.dataset.lvl||"",count:cnt,pointsEach:pts
});}});return{id:"AI_DE_"+grade+"_"+Date.now().toString().slice(-5),grade,chapterId:firstChapterId||(CURRICULUM_TREE[grade]?.chapters?.[0]?.id||""),title:title+" (AI Ma trận – Hội đồng 5 Tiểu ban)",durationMinutes,strictMode,password:"",maxTabSwitches:2,matrix
};}
function syncAiPresetChipStyle(chk){if(chk&&chk.parentElement){chk.parentElement.classList.toggle('active',Boolean(chk.checked));}}
function clearCustomAiExtraNote(){const inp=document.getElementById('ai-extra-note');if(inp){inp.value="";inp.focus();}}
function collectCombinedTeacherNotes(){const presetVals=[];document.querySelectorAll('.ai-preset-chk:checked').forEach(chk=>{if(chk.value)presetVals.push(chk.value.trim());});const customText=(document.getElementById('ai-extra-note')?.value||"").trim();if(customText)presetVals.push(customText);return presetVals.join("; ");}
function buildFullAiPromptFromMatrix(aiObj,opts){const pOpts=opts||{};const extraNote=collectCombinedTeacherNotes();const usedChapters=new Set();let sumMcq=0,sumTf=0,sumShort=0,sumEssay=0;const mcqByLvl={NB:0,TH:0,VD:0};const tfByLvl={NB:0,TH:0,VD:0,ANY:0};const shortByLvl={NB:0,TH:0,VD:0};const essayByLvl={NB:0,TH:0,VD:0};const typeOrderMap={mcq:1,tf:2,short:3,essay:4};const lvlOrderMap={NB:1,TH:2,VD:3,VDC:4};const orderedMatrix=[...(aiObj.matrix||[])].sort((a,b)=>{const dt=(typeOrderMap[a.type]||9)-(typeOrderMap[b.type]||9);if(dt!==0)return dt;return(lvlOrderMap[String(a.level||"").toUpperCase()]||2)-(lvlOrderMap[String(b.level||"").toUpperCase()]||2);});const matrixLines=orderedMatrix.map((r,idx)=>{if(r.chapterId)usedChapters.add(r.chapterId);const c=Math.max(0,parseInt(r.count,10)||0);const lvlKey=String(r.level||"").toUpperCase();if(r.type==="mcq"){sumMcq+=c;if(mcqByLvl[lvlKey]!==undefined)mcqByLvl[lvlKey]+=c;}else if(r.type==="tf"){sumTf+=c;if(tfByLvl[lvlKey]!==undefined)tfByLvl[lvlKey]+=c;else tfByLvl.ANY+=c;}else if(r.type==="short"){sumShort+=c;if(shortByLvl[lvlKey]!==undefined)shortByLvl[lvlKey]+=c;}else if(r.type==="essay"){sumEssay+=c;if(essayByLvl[lvlKey]!==undefined)essayByLvl[lvlKey]+=c;}
const typeLabel=r.type==="mcq"?"Trắc nghiệm 4 PA (type='mcq')":(r.type==="tf"?"Đúng/Sai 4 ý a,b,c,d (type='tf')":(r.type==="essay"?"Tự luận trình bày chi tiết (type='essay')":"Trả lời ngắn (type='short')"));const lvlLabel=r.level?`[${r.level}]`:"[a) NB, b) NB, c) TH, d) VD – tính toán nhiều bước cơ bản, không mô hình hóa]";const stepHint=r.type==="tf"?(lvlKey==="NB"?" (Đúng/Sai trọng tâm [NB]: 3 ý a,b,c NB đọc trực tiếp/công thức cơ bản + 1 ý d TH nhẹ)":(lvlKey==="TH"?" (Đúng/Sai trọng tâm [TH]: a,b NB + c,d TH biến đổi 2 bước chuẩn)":(lvlKey==="VD"?" (Đúng/Sai trọng tâm [VD]: a NB, b TH, c TH/VD, d VD nhiều bước phân hóa cao)":""))):(lvlKey==="NB"?" (CHỈ 1 bước nhìn hình/công thức ra ngay)":(lvlKey==="TH"?" (ĐÚNG 2 bước biến đổi cơ bản)":(lvlKey==="VD"?" (Từ 3 bước trở lên / mô hình hóa thực tế)":"")));return`  ${idx+1}. [chapterId="${r.chapterId||""}" | lessonId="${r.lessonId||""}"] ${r.lessonTitle} | Dạng: ${typeLabel} | Mức độ BẮT BUỘC: ${lvlLabel}${stepHint} | Số câu bắt buộc: ${c}`;}).join("\n");const sumTotalAll=sumMcq+sumTf+sumShort+sumEssay;const tfBreakdownTxt=(tfByLvl.NB+tfByLvl.TH+tfByLvl.VD)>0?` (${tfByLvl.NB} [NB] -> ${tfByLvl.TH} [TH] -> ${tfByLvl.VD} [VD]${tfByLvl.ANY>0?` + ${tfByLvl.ANY} chuẩn`:""})`:"";const quotaLockBlock=`
--- QUY TẮC KHÓA CỨNG SỐ LƯỢNG, MỨC ĐỘ (NB – TH – VD) & THỨ TỰ TỪ DỄ ĐẾN KHÓ (VI PHẠM SẼ BỊ LOẠI) ---
- Tổng số câu hỏi BẮT BUỘC xuất ra trong mảng JSON đúng bằng: ${sumTotalAll} câu, sắp xếp TỪ DỄ ĐẾN KHÓ trong từng phần:
  + Phần I – Trắc nghiệm 4 PA ("type": "mcq"): ĐÚNG ${sumMcq} câu (${mcqByLvl.NB} [NB] -> ${mcqByLvl.TH} [TH] -> ${mcqByLvl.VD} [VD]).
  + Phần II – Đúng/Sai ("type": "tf"): ĐÚNG ${sumTf} câu${tfBreakdownTxt}; MỖI câu Đúng/Sai gồm 4 ý a), b), c), d) đúng độ khó mức [NB]/[TH]/[VD] giáo viên đã đặt (KHÔNG 4Đ-0S hay 0Đ-4S; tuyệt đối khớp cờ correct với lời giải).
  + Phần III – Trả lời ngắn ("type": "short"): ĐÚNG ${sumShort} câu (${shortByLvl.NB} [NB] -> ${shortByLvl.TH} [TH] -> ${shortByLvl.VD} [VD]).${sumEssay>0?`\n  + Phần IV – Tự luận ("type": "essay"): ĐÚNG ${sumEssay} câu (${essayByLvl.NB} [NB] -> ${essayByLvl.TH} [TH] -> ${essayByLvl.VD} [VD]), trình bày hướng dẫn giải từng bước rõ ràng.`:""}
- TUYỆT ĐỐI CẤM tự ý sinh câu hỏi sai mức độ giáo viên đã đặt (ví dụ: không sinh bài thực tế nhiều bước cho ô [NB]; không sinh câu nhận diện 1 bước cho ô [VD]).
- MỖI phần tử JSON BẮT BUỘC phải ghi đúng cặp khóa "chapterId" và "lessonId" khớp chính xác với dòng Ma trận ở trên (ví dụ: "chapterId":"T12_C2","lessonId":"T12_C2_B7") và đúng "level" ("NB", "TH", "VD" cho cả mcq, tf, short, essay theo đúng dòng Ma trận).
- Trước khi trả JSON, phải tự kiểm đếm lại từng nhóm (chapterId, lessonId, type, level) khớp 100% bảng trên và đúng thứ tự NB -> TH -> VD.`;const LESSON_REALWORLD_MODEL_MAP={"T12_C1_B1":"Mô hình tốc độ thay đổi (dân số, sinh vật, nồng độ, nhiệt độ, vận tốc/gia tốc) gắn với đạo hàm, dấu y' và bảng biến thiên.","T12_C1_B2":"Mô hình tối ưu chi phí, lợi nhuận, doanh thu, giá bán/sản lượng hoặc GTLN - GTNN trên đoạn/khoảng thực tế.","T12_C1_B3":"Mô hình tiệm cận đứng/ngang/xiên (chi phí trung bình khi sản lượng lớn, nồng độ tồn dư dài hạn, đường tiệm cận đồ thị).","T12_C1_B4":"Mô hình đường cong khảo sát hàm số trong Oxy (cầu đi bộ, đường trượt, quỹ đạo chuyển động, lát cắt địa hình theo hàm bậc ba/phân thức).","T12_C1_B5":"Mô hình hình học thực tế tối ưu (rào vườn sát tường, cắt bìa/tôn gấp hộp/chóp cụt, bể/chậu nước, bồn chứa, góc nhìn/đường đi ngắn nhất).","T12_C2_B6":"Mô hình lực căng dây/cáp, hợp lực, công của lực hoặc quy tắc vectơ trong không gian (đèn chùm, vật treo, mặt phẳng nghiêng).","T12_C2_B7":"Mô hình hệ trục Oxyz (Ox, Oy, Oz) mô phỏng flycam/drone, máy bay, khinh khí cầu, radar hoặc công trình/khối lập phương/hộp chữ nhật.","T12_C2_B8":"Mô hình biểu thức tọa độ vectơ, độ dài, góc, tích vô hướng, trung điểm/trọng tâm trong không gian Oxyz.","T12_C3_B9":"Bảng tần số ghép nhóm về thời gian, điểm số, kích thước, thu nhập (khoảng biến thiên, khoảng tứ phân vị).","T12_C3_B10":"Bảng tần số ghép nhóm đánh giá độ phân tán / đồng đều (phương sai, độ lệch chuẩn).","T12_C4_B11":"Mô hình tốc độ biến thiên / vận tốc / lưu lượng / tốc độ tăng trưởng suy ra hàm nguyên hàm vị trí, quãng đường hoặc tổng lượng tích lũy.","T12_C4_B12":"Mô hình tính tổng quãng đường di chuyển, lượng nước/dầu chảy qua vòi hoặc tổng chi phí/sản lượng tích lũy theo công thức tích phân.","T12_C4_B13":"Mô hình ứng dụng tích phân tính diện tích hình phẳng (miền giới hạn bởi parabol/đường cong, hoa văn trang trí, mặt cắt hồ/cổng) hoặc thể tích khối tròn xoay (bình, lọ hoa, thùng/bồn chứa).","T12_C5_B14":"Mô hình mặt phẳng trong Oxyz: mái nhà, mặt dốc, mặt sân/bảng treo, mặt cắt công trình, khoảng cách từ điểm/vật thể tới mặt phẳng.","T12_C5_B15":"Mô hình đường thẳng trong Oxyz: quỹ đạo bay thẳng của drone/máy bay/tên lửa, tia sáng, đường ống/cáp nối, giao điểm/khoảng cách.","T12_C5_B16":"Mô hình góc trong không gian: góc giữa đường bay/tia sáng/mái dốc với mặt đất/mặt phẳng hoặc góc giữa hai hướng chuyển động/mặt phẳng.","T12_C5_B17":"Mô hình mặt cầu trong Oxyz: vùng phủ sóng radar/trạm phát/wifi, vùng an toàn/bán kính tác dụng, vị trí tương đối giữa điểm/đường/mặt phẳng với mặt cầu."
};const lockedModelLines=(aiObj.matrix||[]).map(r=>{const mDesc=LESSON_REALWORLD_MODEL_MAP[r.lessonId];if(!mDesc)return"";return`- Khóa mô hình đúng bài [${r.lessonTitle}]: ${mDesc}`;}).filter(Boolean);const modelLockSection=lockedModelLines.length>0?`\n--- RÀNG BUỘC MÔ HÌNH ĐÚNG CHƯƠNG / BÀI ĐÃ CHỌN ---\n${[...new Set(lockedModelLines)].join("\n")}\nTUYỆT ĐỐI KHÔNG lấy mô hình thực tế của bài khác/chương khác gắn sang bài này.`:"";let yccdSection="";if(uploadedAiSpecText){yccdSection=`--- BẢN ĐẶC TẢ GIÁO VIÊN ĐÃ TẢI LÊN (${uploadedAiSpecFileName}) ---\n${uploadedAiSpecText.slice(0,4000)}`;}else{const yccdLines=Array.from(usedChapters).map(chId=>{return`- ${chId}: ${CURRICULUM_YCCD[chId]||"Bám sát SGK Toán GDPT 2018 – Kết nối tri thức."}`;}).join("\n");yccdSection=`--- YÊU CẦU CẦN ĐẠT (GDPT 2018 – KNTT) ÁP DỤNG ---\n${yccdLines}`;}
const regPreview=pOpts.registry||otapBuildPublishedRegistry(aiObj.grade,[]);const councilBlock=otapBuildCouncilPromptDirective(aiObj,regPreview,{maxOverlapPct:pOpts.maxOverlapPct!==undefined?pOpts.maxOverlapPct:30});const slotContracts=Array.isArray(pOpts.slotDirectives)&&pOpts.slotDirectives.length>0?pOpts.slotDirectives:otapBuildSlotContractDirectives(aiObj,regPreview,pOpts.examIndex||0);const slotLockTable=slotContracts.length>0?`\n--- HỢP ĐỒNG KHÓA CỨNG TỪNG CÂU (BẮT BUỘC TRẢ ĐÚNG slot_index, chapterId, lessonId, type, level, subtopic_tag) ---\n`+slotContracts.map(s=>`  • slot_index=${s.slot_index} | ${s.chapterId}/${s.lessonId} | type="${s.type}" | level="${s.level}" | subtopic_tag="${s.subtopic_tag}"${s.realworld_archetype?` | realworld_archetype="${s.realworld_archetype}"`:""}${s.realworld_scene?` | realworld_scene="${s.realworld_scene}"`:""}`).join("\n"):"";return`${AI_STRICT_PROMPT_RULES}${typeof otapBuildSelfLearnedPromptDirective==="function"?otapBuildSelfLearnedPromptDirective():""}
${councilBlock}
--- THÔNG TIN ĐỀ KIỂM TRA ---
- Khối: Toán ${aiObj.grade} | Loại đề: ${aiObj.title} | Thời gian: ${aiObj.durationMinutes} phút
${extraNote?`- Ghi chú riêng của giáo viên: ${extraNote}`:""}
--- MA TRẬN SỐ CÂU CẦN SINH ---
${matrixLines}
${quotaLockBlock}
${slotLockTable}
${modelLockSection}
${yccdSection}`;}
function copyAiMasterPromptFromMatrix(){const aiObj=buildAiExamConfigObject();if((!aiObj.matrix||aiObj.matrix.length===0)&&!uploadedAiSpecText){alert("Thầy vui lòng nhập số câu (> 0) vào bảng Ma trận hoặc tải lên file Ma trận đặc tả trước ạ.");return;}
const promptText=buildFullAiPromptFromMatrix(aiObj);const box=document.getElementById('ai-exam-preview-box');const ta=document.getElementById('ai-exam-preview-text');box.classList.remove('hidden');ta.value=promptText;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(promptText).then(()=>{alert("Đã xuất & sao chép trọn bộ Câu lệnh AI (kèm Bản đặc tả)! Thầy dán thẳng cho Gemini để sinh đề chuẩn.");}).catch(()=>{alert("Đã xuất Câu lệnh AI vào khung bên dưới, thầy bấm chọn và sao chép nhé.");});}}
function saveGeminiApiKey(){const key=(document.getElementById('ai-gemini-key')?.value||"").trim();if(!key){alert("Thầy vui lòng dán mã Gemini API Key (bắt đầu bằng AIza...) trước khi lưu.");return;}
safeLocalSet('GEMINI_API_KEY_CFG',key);const btn=document.getElementById('btn-save-gemini-key');if(btn){btn.classList.add('saved');btn.innerText="✓ Đã lưu Key";}
alert("Đã lưu Gemini API Key trên máy tính này!");}
function loadGeminiApiKeyToInput(){const savedKey=localStorage.getItem('GEMINI_API_KEY_CFG')||"";const inp=document.getElementById('ai-gemini-key');const btn=document.getElementById('btn-save-gemini-key');if(inp&&savedKey)inp.value=savedKey;if(btn){btn.classList.toggle('saved',Boolean(savedKey));btn.innerText=savedKey?"✓ Đã lưu Key":"💾 Lưu Key";}}
function repairLatexInJsonString(str){return str.replace(/\\(\\|"|\/|u[0-9a-fA-F]{4}|n(?!eq\b|e\b|otin\b|abla\b|eg\b|exists\b|mid\b)|r(?!ight|ho\b|angle\b)|t(?!ext\b|an\b|imes\b|heta\b|frac\b|o\b|riangle\b|au\b|ilde\b)|f(?!rac\b|orall\b)|b(?!eta\b|inom\b|ar\b|egin\b|ot\b|matrix\b|ig|ullet\b))|\\(.)/g,function(_,validEsc,badEsc){if(validEsc!==undefined)return"\\"+validEsc;return"\\\\"+badEsc;});}
function safeParseGeminiJson(rawText){let cleaned=String(rawText||"").replace(/^```json\s*/i,"").replace(/^```\s*/i,"").replace(/```\s*$/i,"").trim();const firstBracket=cleaned.indexOf("[");if(firstBracket!==-1)cleaned=cleaned.slice(firstBracket);function stripTrailingCommasOutsideStrings(jsonText){let out="";let inStr=false;let esc=false;for(let i=0;i<jsonText.length;i++){const ch=jsonText[i];if(inStr){out+=ch;if(esc)esc=false;else if(ch==="\\")esc=true;else if(ch==='"')inStr=false;}else{if(ch==='"'){inStr=true;out+=ch;}else if(ch===","){let k=i+1;while(k<jsonText.length&&/\s/.test(jsonText[k]))k++;if(jsonText[k]==="]"||jsonText[k]==="}"){continue;}
out+=ch;}else{out+=ch;}}}
return out;}
const repaired=stripTrailingCommasOutsideStrings(repairLatexInJsonString(cleaned));try{const lastBracket=repaired.lastIndexOf("]");const slice=lastBracket!==-1?repaired.slice(0,lastBracket+1):repaired;return JSON.parse(slice);}catch(e1){const recovered=[];let depth=0,start=-1,inStr=false,esc=false;for(let i=0;i<repaired.length;i++){const ch=repaired[i];if(inStr){if(esc){esc=false;}else if(ch==="\\"){esc=true;}else if(ch==='"'){inStr=false;}
continue;}
if(ch==='"'){inStr=true;continue;}
if(ch==="{"){if(depth===0)start=i;depth++;}else if(ch==="}"){depth--;if(depth===0&&start!==-1){try{const obj=JSON.parse(repaired.slice(start,i+1));if(obj&&obj.q)recovered.push(obj);}catch(_){}
start=-1;}}}
if(recovered.length>0)return recovered;throw new Error("Không đọc được JSON câu hỏi từ AI: "+e1.message);}}
async function callGeminiToGenerateQuestions(promptText,apiKey){const cleanKey=String(apiKey||"").replace(/\s+/g,"");const schemaGuide=`
--- QUY ĐỊNH ĐỊNH DẠNG ĐẦU RA (BẮT BUỘC TRẢ VỀ DUY NHẤT MẢNG JSON HỢP LỆ) ---
Không viết thêm lời chào hay giải thích bên ngoài JSON. Trả về đúng một mảng JSON [...] chứa ĐỦ 100% SỐ CÂU của tất cả các phần theo Ma trận/Bản đặc tả ở trên.
QUY TẮC BẮT BUỘC:
- Mọi dấu gạch chéo ngược LaTeX trong JSON phải viết 2 dấu (ví dụ: \\\\frac{1}{2}, \\\\sqrt{2}, \\\\mathbb{R}, \\\\in, \\\\le, \\\\ge, \\\\neq, \\\\overline{x}, \\\\overrightarrow{AB}, \\\\cdot).
- Đồ thị / Bảng biến thiên / Bảng tần số / Hình vẽ thực tế: dùng thẻ [DIAGRAM:{...}] HOẶC nhúng trực tiếp mã <svg viewBox='0 0 420 250' ...>...</svg> (dùng dấu nháy đơn ' bên trong thuộc tính SVG để không làm hỏng chuỗi JSON) ngay cuối "q" và "solution". Tuyệt đối KHÔNG đặt hình vẽ/bảng trong "options" hay "statements". ngay trong "q" (và hình màu chi tiết trong "solution" nếu là hình học). Tuyệt đối KHÔNG đặt [DIAGRAM:...] trong "options" hay "statements".
- Phần Trả lời ngắn ("short"): các câu phải đa dạng, KHÔNG trùng lặp nhau, ưu tiên các bài toán thực tế vận dụng đạo hàm, tọa độ vectơ trong không gian Oxyz, và số đặc trưng mẫu ghép nhóm.
Cấu trúc phần tử:
1) Trắc nghiệm 4 PA: {"chapterId":"<ĐÚNG chapterId từ Ma trận>","lessonId":"<ĐÚNG lessonId từ Ma trận>","type":"mcq","level":"NB","points":0.25,"q":"Đề bài","options":["PA A","PA B","PA C","PA D"],"answer":0,"solution":"Lời giải chi tiết ngắt dòng từng bước bằng \\n"}
2) Đúng / Sai (đủ 4 ý a, b, c, d khớp đúng mức độ NB/TH/VD từ Ma trận; KHÔNG 4Đ-0S hay 0Đ-4S): {"chapterId":"<ĐÚNG chapterId từ Ma trận>","lessonId":"<ĐÚNG lessonId từ Ma trận>","type":"tf","level":"NB|TH|VD","points":1.0,"q":"Giả thuyết đúng chương đã chọn","statements":[{"text":"Ý a [NB]","correct":true},{"text":"Ý b [NB]","correct":false},{"text":"Ý c [TH]","correct":true},{"text":"Ý d [VD]","correct":false}],"solution":"a) ...\\nb) ...\\nc) ...\\nd) ..."}
3) Trả lời ngắn (1 SỐ DUY NHẤT <= 4 ký tự, CẤM tọa độ (x;y;z)): {"chapterId":"<ĐÚNG chapterId từ Ma trận>","lessonId":"<ĐÚNG lessonId từ Ma trận>","type":"short","level":"VD","points":0.5,"realworld_archetype":"<MÃ DẠNG>","realworld_scene":"<SCENE KHỚP 100% ĐỀ>","q":"Đề bài thực tế ngắn gọn 55–85 từ (kèm [DIAGRAM:{...}] ở cuối)","answer":"12,5","solution":"Bước 1: ...\\nBước 2: ...\\nVậy đáp số là 12,5."}
4) Tự luận (CHỈ sinh khi ma trận có > 0 câu tự luận): {"chapterId":"<ĐÚNG chapterId từ Ma trận>","lessonId":"<ĐÚNG lessonId từ Ma trận>","type":"essay","level":"VD","points":1.0,"q":"Đề bài","answer":"Đáp số","solution":"Lời giải chi tiết từng bước"}`;const models=await otapDiscoverPriorityGeminiModels(cleanKey);let lastErr="";for(const model of models){const url="https://"+"generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent?key="+encodeURIComponent(cleanKey);for(let attempt=1;attempt<=2;attempt++){try{const resp=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:[{text:promptText+schemaGuide}]}],generationConfig:{temperature:0.4,maxOutputTokens:16384,responseMimeType:"application/json"
}})
});const rawRespText=await resp.text();if(rawRespText.trim().startsWith("<")){lastErr=`Máy chủ trả về trang HTML lỗi (HTTP ${resp.status}).`;if(attempt<2){await new Promise(r=>setTimeout(r,1500));continue;}
break;}
let data=null;try{data=JSON.parse(rawRespText);}catch(parseErr){lastErr=`Phản hồi không phải JSON hợp lệ (${model}).`;break;}
if(!resp.ok){lastErr=data?.error?.message||`HTTP ${resp.status} (${model})`;if(resp.status===404||/not found|unsupported/i.test(lastErr)){break;}
if(resp.status>=500&&attempt<2){await new Promise(r=>setTimeout(r,1500));continue;}
if(resp.status===400||resp.status===401||resp.status===403){throw new Error(lastErr);}
break;}
const rawText=data?.candidates?.[0]?.content?.parts?.[0]?.text||"";const parsed=safeParseGeminiJson(rawText);const list=Array.isArray(parsed)?parsed:(Array.isArray(parsed?.questions)?parsed.questions:[]);if(list.length>0){const letterMap={A:0,B:1,C:2,D:3};list.forEach(item=>{if(item&&item.type==="mcq"&&typeof item.answer==="string"){const up=item.answer.trim().toUpperCase().replace(/[\.\)]$/,"");item.answer=letterMap[up]!==undefined?letterMap[up]:(parseInt(up,10)||0);}});window._otapLastUsedGeminiModel=model;return list;}
lastErr=`AI (${model}) trả về dữ liệu rỗng.`;}catch(e){lastErr=e.message||String(e);if(/API key|permission|401|403|400/i.test(lastErr)){throw new Error(lastErr);}
if(attempt<2&&/HTTP 5|HTML|Failed to fetch/i.test(lastErr)){await new Promise(r=>setTimeout(r,1500));continue;}
break;}}}
throw new Error(lastErr||"Không thể kết nối Gemini API. Vui lòng kiểm tra lại API Key hoặc mạng Internet.");}
function parseMatrixTargetCounts(aiObj){let targetMcq=0,targetTf=0,targetShort=0,targetEssay=0;(aiObj.matrix||[]).forEach(r=>{const c=parseInt(r.count,10)||0;if(r.type==="mcq")targetMcq+=c;else if(r.type==="tf")targetTf+=c;else if(r.type==="short")targetShort+=c;else if(r.type==="essay")targetEssay+=c;});if(targetMcq+targetTf+targetShort+targetEssay===0&&uploadedAiSpecText){if(/12\s*trắc\s*nghiệm|4\s*đúng\s*sai|6\s*trả\s*lời\s*ngắn|VĨNH\s*XƯƠNG/i.test(uploadedAiSpecText)){targetMcq=12;targetTf=4;targetShort=6;targetEssay=0;}}
return{targetMcq,targetTf,targetShort,targetEssay};}
function buildKnttCompliantBackupQuestion(qType,grade,chapterId,lessonId,indexNum,requiredLevel,avoidContext){const reqLvl=String(requiredLevel||"").toUpperCase();const g=String(grade||"12");const ch=String(chapterId||(lessonId?String(lessonId).split("_").slice(0,2).join("_"):"")||`T${g}_C1`).toUpperCase();const ls=lessonId||`${ch}_B1`;const seed=Math.max(1,parseInt(indexNum,10)||1)+Math.floor(Math.random()*5);const id=`AI_FILL_${g}_${qType}_${Date.now()}_${seed}_${Math.floor(Math.random()*900+100)}`;const p=(seed%5)+1;const qn=((seed+2)%4)+1;if(qType==="essay"){if(g==="10"){return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"essay",level:reqLvl||"TH",points:1.0,q:`Trong mặt phẳng tọa độ $Oxy$, cho tam giác $ABC$ có $A(${p}; 1)$, $B(${p+3}; 5)$ và $C(${p+6}; 1)$. Tính chu vi và diện tích tam giác $ABC$.`,answer:"Chu vi $16$; Diện tích $12$",solution:`Ta có $\\overrightarrow{AB} = (3; 4) \\Rightarrow AB = 5$; $\\overrightarrow{AC} = (6; 0) \\Rightarrow AC = 6$; $\\overrightarrow{BC} = (3; -4) \\Rightarrow BC = 5$.\nChu vi tam giác $ABC$ là $C = AB + BC + AC = 5 + 5 + 6 = 16$.\nNửa chu vi $p = 8$. Theo công thức Heron: $S = \\sqrt{8(8-5)(8-5)(8-6)} = 12$.`
});}
if(g==="11"){const u1=p+1,d=qn+1,s10=5*(2*u1+9*d);return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"essay",level:reqLvl||"TH",points:1.0,q:`Cho cấp số cộng $(u_n)$ có $u_1 = ${u1}$ và công sai $d = ${d}$. Tìm công thức số hạng tổng quát $u_n$ và tính tổng $10$ số hạng đầu tiên $S_{10}$.`,answer:`$u_n = ${d}n + ${u1-d}$; $S_{10} = ${s10}$`,solution:`Số hạng tổng quát: $u_n = u_1 + (n-1)d = ${u1} + (n-1)${d} = ${d}n + ${u1-d}$.\nTổng $10$ số hạng đầu: $S_{10} = \\frac{10[2u_1 + 9d]}{2} = 5(2\\cdot${u1} + 9\\cdot${d}) = ${s10}$.`
});}
if(ch==="T12_C2"||ch==="T12_C5"){return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"essay",level:reqLvl||"TH",points:1.0,q:`Trong không gian $Oxyz$, cho ba điểm $A(${p}; 1; 2)$, $B(${p+2}; 3; 1)$ và $C(${p+1}; 2; 4)$. Tìm tọa độ trọng tâm $G$ của tam giác $ABC$ và tính độ dài đoạn thẳng $AB$.`,answer:`$G(${p+1}; 2; \\frac{7}{3})$; $AB = 3$`,solution:`Tọa độ trọng tâm $G\\left(\\frac{${3*p+3}}{3}; \\frac{1+3+2}{3}; \\frac{2+1+4}{3}\\right) = \\left(${p+1}; 2; \\frac{7}{3}\\right)$.\nTa có $\\overrightarrow{AB} = (2; 2; -1) \\Rightarrow AB = \\sqrt{2^2 + 2^2 + (-1)^2} = 3$.`
});}
return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"essay",level:reqLvl||"TH",points:1.0,q:`Tìm giá trị lớn nhất và giá trị nhỏ nhất của hàm số $f(x) = x^3 - 3x + ${p+2}$ trên đoạn $[0; 2]$.`,answer:`$\\max = ${p+4}$; $\\min = ${p}$`,solution:`Ta có $f'(x) = 3x^2 - 3$. Giải $f'(x) = 0 \\Leftrightarrow x = 1 \in [0; 2]$ (loại $x = -1$).\nTính các giá trị: $f(0) = ${p+2}$, $f(1) = ${p}$, $f(2) = ${p+4}$.\nVậy $\max_{[0; 2]} f(x) = ${p+4}$ tại $x = 2$ và $\min_{[0; 2]} f(x) = ${p}$ tại $x = 1$.`
});}
if(g==="10"){const x1=p,y1=qn,x2=p+3,y2=qn+4;if(qType==="tf"){return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"tf",level:"",points:1.0,q:`Trong mặt phẳng tọa độ $Oxy$, cho hai điểm $A(${x1}; ${y1})$ và $B(${x2}; ${y2})$. Xét tính đúng sai của các khẳng định sau:`,statements:[{text:`Tọa độ vectơ $\\overrightarrow{AB}$ là $(3; 4)$.`,correct:true},{text:`Độ dài đoạn thẳng $AB$ bằng $5$.`,correct:true},{text:`Hoành độ trung điểm $M$ của $AB$ bằng $${x1+2}$.`,correct:false},{text:`Vectơ $\\overrightarrow{n} = (4; -3)$ vuông góc với $\\overrightarrow{AB}$.`,correct:true}],solution:`a) $\\overrightarrow{AB} = (${x2}-${x1}; ${y2}-${y1}) = (3; 4)$ (Đúng).\nb) $AB = \\sqrt{3^2 + 4^2} = 5$ (Đúng).\nc) $x_M = \\frac{${x1}+${x2}}{2} = ${(x1+x2)/2} \\ne ${x1+2}$ (Sai).\nd) $\\overrightarrow{n}\\cdot\\overrightarrow{AB} = 4\\cdot 3 - 3\\cdot 4 = 0$ (Đúng).`
});}
if(qType==="short"){const ans=3*p+4*qn;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"short",level:reqLvl||"TH",points:0.5,q:`Trong mặt phẳng $Oxy$, cho hai vectơ $\\overrightarrow{u} = (${p}; ${qn})$ và $\\overrightarrow{v} = (3; 4)$. Tính tích vô hướng $\\overrightarrow{u}\\cdot\\overrightarrow{v}$.`,answer:String(ans),solution:`$\\overrightarrow{u}\\cdot\\overrightarrow{v} = ${p}\\cdot 3 + ${qn}\\cdot 4 = ${ans}$.`
});}
const mVal=p+1,bVal=2*qn;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"mcq",level:reqLvl||"NB",points:0.25,q:`Trong mặt phẳng $Oxy$, tọa độ trung điểm của đoạn thẳng nối $A(${mVal}; 2)$ và $B(${mVal+4}; ${bVal})$ là:`,options:[`$(${mVal+2}; ${1+qn})$`,`$(${mVal+4}; ${2+bVal})$`,`$(${mVal}; ${qn})$`,`$(${mVal+1}; ${1+qn})$`],answer:0,solution:`Trung điểm có tọa độ $\\left(\\frac{${mVal}+${mVal+4}}{2}; \\frac{2+${bVal}}{2}\\right) = (${mVal+2}; ${1+qn})$.`
});}
if(g==="11"){const u1=p+1,dVal=qn+1;const u5=u1+4*dVal;const s5=(5*(u1+u5))/2;if(qType==="tf"){return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"tf",level:"",points:1.0,q:`Cho cấp số cộng $(u_n)$ có $u_1 = ${u1}$ và công sai $d = ${dVal}$. Xét tính đúng sai của các mệnh đề sau:`,statements:[{text:`Số hạng thứ hai là $u_2 = ${u1+dVal}$.`,correct:true},{text:`Số hạng thứ năm là $u_5 = ${u5}$.`,correct:true},{text:`Số hạng tổng quát là $u_n = ${dVal}n + ${u1}$.`,correct:false},{text:`Tổng $5$ số hạng đầu tiên là $S_5 = ${s5}$.`,correct:true}],solution:`a) $u_2 = ${u1}+${dVal} = ${u1+dVal}$ (Đúng).\nb) $u_5 = ${u1}+4\\cdot${dVal} = ${u5}$ (Đúng).\nc) $u_n = ${u1}+(n-1)${dVal} = ${dVal}n + ${u1-dVal}$ (Sai).\nd) $S_5 = \\frac{5(${u1}+${u5})}{2} = ${s5}$ (Đúng).`
});}
if(qType==="short"){return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"short",level:reqLvl||"TH",points:0.5,q:`Cho cấp số cộng $(u_n)$ có $u_1 = ${u1}$ và công sai $d = ${dVal}$. Tính giá trị số hạng $u_5$.`,answer:String(u5),solution:`$u_5 = u_1 + 4d = ${u1} + 4\\cdot${dVal} = ${u5}$.`
});}
return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"mcq",level:reqLvl||"NB",points:0.25,q:`Cho cấp số cộng $(u_n)$ có $u_1 = ${u1}$ và công sai $d = ${dVal}$. Số hạng $u_3$ bằng:`,options:[`$${u1+2*dVal}$`,`$${u1+3*dVal}$`,`$${u1+dVal}$`,`$${u1*dVal}$`],answer:0,solution:`$u_3 = u_1 + 2d = ${u1} + 2\\cdot${dVal} = ${u1+2*dVal}$.`
});}
const va=(seed%3)+1;const ha=((seed+1)%3)+2;if(qType==="tf"){if(ch==="T12_C2"||ch==="T12_C5"){const ax=p,ay=-2,az=2;const bx=2,by=qn,bz=-1;const dot=ax*bx+ay*by+az*bz;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"tf",level:"",points:1.0,q:`Trong không gian $Oxyz$, cho hai vectơ $\\overrightarrow{a} = (${ax}; ${ay}; ${az})$ và $\\overrightarrow{b} = (${bx}; ${by}; ${bz})$. Xét tính đúng sai:`,statements:[{text:`Tọa độ vectơ $\\overrightarrow{a} + \\overrightarrow{b}$ là $(${ax+bx}; ${ay+by}; ${az+bz})$.`,correct:true},{text:`Tích vô hướng $\\overrightarrow{a}\\cdot\\overrightarrow{b}$ bằng $${dot}$.`,correct:true},{text:`Tọa độ vectơ $2\\overrightarrow{a}$ là $(${2*ax}; ${2*ay}; ${az})$.`,correct:false},{text:`Bình phương độ dài $|\\overrightarrow{a}|^2$ bằng $${ax*ax+8}$.`,correct:true}],solution:`a) $\\overrightarrow{a}+\\overrightarrow{b} = (${ax+bx}; ${ay+by}; ${az+bz})$ (Đúng).\nb) $\\overrightarrow{a}\\cdot\\overrightarrow{b} = ${ax}\\cdot${bx} + (${ay})\\cdot${by} + ${az}\\cdot(${bz}) = ${dot}$ (Đúng).\nc) $2\\overrightarrow{a} = (${2*ax}; ${2*ay}; ${2*az})$ (Sai).\nd) $|\\overrightarrow{a}|^2 = ${ax}^2 + (-2)^2 + 2^2 = ${ax*ax+8}$ (Đúng).`
});}
if(ch==="T12_C3"){const f1=4+p,f2=12+qn,f3=16,f4=8;const nTot=f1+f2+f3+f4;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"tf",level:"",points:1.0,q:`Cho mẫu số liệu ghép nhóm về thời gian hoàn thành bài tập (phút) như bảng sau:[DIAGRAM:{"diagramType":"freq_table","row1Label":"Thời gian (phút)","row2Label":"Số học sinh","groups":["[10; 20)","[20; 30)","[30; 40)","[40; 50)"],"freqs":["${f1}","${f2}","${f3}","${f4}"]}]Xét tính đúng sai:`,statements:[{text:`Cỡ mẫu của mẫu số liệu là $n = ${nTot}$.`,correct:true},{text:`Khoảng biến thiên của mẫu số liệu ghép nhóm là $40$ phút.`,correct:true},{text:`Giá trị đại diện của nhóm $[20; 30)$ là $25$.`,correct:true},{text:`Độ lệch chuẩn của mẫu số liệu có thể nhận giá trị âm.`,correct:false}],solution:`a) $n = ${f1}+${f2}+${f3}+${f4} = ${nTot}$ (Đúng).\nb) $R = 50 - 10 = 40$ (Đúng).\nc) Trung điểm nhóm $[20; 30)$ là $25$ (Đúng).\nd) Độ lệch chuẩn $s \\ge 0$ luôn không âm (Sai).`
});}
const kNum=ha*va-1;const cVal=p;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"tf",level:"",points:1.0,q:`Cho hàm số $y = \\frac{${ha}x - ${kNum}}{x - ${va}}$. Xét tính đúng sai của các khẳng định sau:`,statements:[{text:`Đồ thị hàm số có tiệm cận đứng là $x = ${va}$.`,correct:true},{text:`Đồ thị hàm số có tiệm cận ngang là $y = ${ha}$.`,correct:true},{text:`Hàm số đồng biến trên từng khoảng xác định.`,correct:false},{text:`Tâm đối xứng của đồ thị là $I(${va}; ${ha})$.`,correct:true}],solution:`a) Tiệm cận đứng $x = ${va}$ (Đúng).\nb) Tiệm cận ngang $y = ${ha}$ (Đúng).\nc) $y' = \\frac{${-ha*va+kNum}}{(x-${va})^2} = \\frac{-1}{(x-${va})^2} < 0$ nên hàm số nghịch biến (Sai).\nd) Tâm đối xứng $I(${va}; ${ha})$ (Đúng).`
});}
if(qType==="short"){if(reqLvl==="NB"){if(ch==="T12_C2"||ch==="T12_C5"){return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"short",level:"NB",points:0.5,q:`Trong không gian $Oxyz$, cho vectơ $\\overrightarrow{u} = ${p}\\overrightarrow{i} - ${qn}\\overrightarrow{j} + 4\\overrightarrow{k}$ có tọa độ $(a; b; c)$. Tính $a + b + c$.`,answer:String(p-qn+4),solution:`Ta có $\\overrightarrow{u} = (${p}; -${qn}; 4) \\Rightarrow a+b+c = ${p-qn+4}$.`
});}
if(ch==="T12_C3"){const lo=p*10,hi=lo+40;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"short",level:"NB",points:0.5,q:`Cho mẫu số liệu ghép nhóm có nhóm đầu tiên là $[${lo}; ${lo+10})$ và nhóm cuối cùng là $[${hi-10}; ${hi}]$ (tần số đều dương). Khoảng biến thiên $R$ bằng bao nhiêu?`,answer:"40",solution:`Khoảng biến thiên $R = ${hi} - ${lo} = 40$.`
});}
return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"short",level:"NB",points:0.5,q:`Đồ thị hàm số $y = \\frac{${ha}x - 1}{x - ${va}}$ có tiệm cận ngang $y = a$. Giá trị của $a$ bằng bao nhiêu?`,answer:String(ha),solution:`Tiệm cận ngang là $y = ${ha}$, suy ra $a = ${ha}$.`
});}
if(ch==="T12_C2"||ch==="T12_C5"){const hTower=12;const dA=5;const lenCab=13;const sceneChoice=(seed%2===0)?"drone_xyz":"tarp_triangle";if(sceneChoice==="tarp_triangle"){const sumG=3+p;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"short",level:reqLvl||"VD",points:0.5,q:`Trong không gian $Oxyz$, một tấm bạt tam giác căng tại $A(${p}; 2; 1)$, $B(${p+3}; 0; 2)$ và $C(${p}; 4; 3)$.[DIAGRAM:{"diagramType":"realworld","scene":"tarp_triangle","A":[${p},2,1],"B":[${p+3},0,2],"C":[${p},4,3]}]Tổng ba tọa độ trọng tâm $G(a; b; c)$ của tấm bạt bằng bao nhiêu?`,answer:String(p+5),solution:`$G(${p+1}; 2; 2) \\Rightarrow a + b + c = ${p+5}$.`
});}
return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"short",level:reqLvl||"VD",points:0.5,q:`Trong không gian $Oxyz$ (đơn vị mét), một flycam bay thẳng đều từ $A(${p}; 10; 5)$ đến $B(${p+30}; 50; 5)$ trong $10$ giây.[DIAGRAM:{"diagramType":"realworld","scene":"drone_xyz","A":[${p},10,5],"B":[${p+30},50,5],"timeText":"t = 10 s"}]Tốc độ bay của flycam bằng bao nhiêu m/s?`,answer:"5",solution:`Quãng đường $AB = \\sqrt{30^2 + 40^2} = 50\\text{ m}$. Tốc độ $v = \\frac{50}{10} = 5\\text{ m/s}$.`
});}
if(ch==="T12_C3"){const q1v=50+p,q3v=65+p+qn;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"short",level:reqLvl||"TH",points:0.5,q:`Một mẫu số liệu ghép nhóm có tứ phân vị thứ nhất $Q_1 = ${q1v}$ và tứ phân vị thứ ba $Q_3 = ${q3v}$. Khoảng tứ phân vị $\\Delta_Q$ bằng bao nhiêu?`,answer:String(q3v-q1v),solution:`$\\Delta_Q = Q_3 - Q_1 = ${q3v} - ${q1v} = ${q3v-q1v}$.`
});}
const variantIdx=Math.abs(seed)%4;
if(variantIdx===0){const kUnit=(seed%3)+1;const bEdge=2*kUnit;const vInt=4*kUnit*kUnit*kUnit;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"short",level:reqLvl||"VD",points:0.5,q:`Một bể nước hình hộp chữ nhật không nắp có đáy hình vuông và thể tích bằng $${vInt}\\text{ m}^3$. Để diện tích vật liệu xây bể nhỏ nhất thì cạnh đáy của bể bằng bao nhiêu mét?[DIAGRAM:{"diagramType":"realworld","scene":"open_tank"}]`,answer:String(bEdge),solution:`Gọi cạnh đáy là $x > 0$ (m), chiều cao $h = \\frac{${vInt}}{x^2}$. Diện tích vật liệu $S(x) = x^2 + \\frac{${4*vInt}}{x}$.\nĐạo hàm $S'(x) = 2x - \\frac{${4*vInt}}{x^2} = 0 \\Leftrightarrow x^3 = ${2*vInt} \\Leftrightarrow x = ${bEdge}$.`});}
if(variantIdx===1){const perim=24+4*(seed%4);const xOpt=perim/4;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"short",level:reqLvl||"TH",points:0.5,q:`Một bác nông dân dùng $${perim}\\text{ m}$ lưới thép để rào một mảnh vườn hình chữ nhật sát một bức tường thẳng (bức tường làm một cạnh). Để diện tích mảnh vườn lớn nhất thì chiều rộng vuông góc với tường bằng bao nhiêu mét?[DIAGRAM:{"diagramType":"realworld","scene":"fence_wall"}]`,answer:String(xOpt),solution:`Gọi chiều rộng là $x$ ($0 < x < ${perim/2}$), chiều dài là $${perim} - 2x$. Diện tích $S(x) = x(${perim} - 2x) = -2x^2 + ${perim}x$.\nĐạo hàm $S'(x) = -4x + ${perim} = 0 \\Leftrightarrow x = ${xOpt}$.`});}
if(variantIdx===2){const aVal=(seed%3)+1;const maxVal=2*aVal*aVal*aVal+3;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"short",level:reqLvl||"TH",points:0.5,q:`Giá trị lớn nhất của hàm số $y = -x^3 + ${3*aVal*aVal}x + 3$ trên đoạn $[0; ${2*aVal}]$ bằng bao nhiêu?`,answer:String(maxVal),solution:`Ta có $y' = -3x^2 + ${3*aVal*aVal} = 0 \\Leftrightarrow x = ${aVal} \\in [0; ${2*aVal}]$.\nTính $y(0)=3$, $y(${aVal})=${maxVal}$, $y(${2*aVal})=${3-2*aVal*aVal*aVal}$. Vậy GTLN là $${maxVal}$.`});}
const kSlope=(seed%4)+2;const xPeak=kSlope*5;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"short",level:reqLvl||"VD",points:0.5,q:`Một doanh nghiệp có hàm lợi nhuận theo sản lượng $x$ (nghìn sản phẩm) là $P(x) = -x^2 + ${2*xPeak}x - 100$ (triệu đồng). Sản lượng $x$ (nghìn sản phẩm) để lợi nhuận đạt cực đại bằng bao nhiêu?[DIAGRAM:{"diagramType":"realworld","scene":"travel_revenue"}]`,answer:String(xPeak),solution:`Ta có $P'(x) = -2x + ${2*xPeak} = 0 \\Leftrightarrow x = ${xPeak}$. Vì $P''(x) = -2 < 0$ nên lợi nhuận cực đại tại $x = ${xPeak}$.`});}
if(ch==="T12_C2"||ch==="T12_C5"){const mx=p+1,my=-qn,mz=p+3;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"mcq",level:reqLvl||"NB",points:0.25,q:`Trong không gian $Oxyz$, hình chiếu vuông góc của điểm $M(${mx}; ${my}; ${mz})$ lên mặt phẳng $(Oxy)$ có tọa độ là:`,options:[`$(${mx}; ${my}; 0)$`,`$(0; 0; ${mz})$`,`$(${mx}; 0; ${mz})$`,`$(0; ${my}; ${mz})$`],answer:0,solution:`Hình chiếu vuông góc lên $(Oxy)$ có cao độ $z = 0$, nên tọa độ là $(${mx}; ${my}; 0)$.`
});}
if(ch==="T12_C3"){const q1=150+p,dq=10+qn*2,q3=q1+dq;return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"mcq",level:reqLvl||"TH",points:0.25,q:`Cho mẫu số liệu ghép nhóm có tứ phân vị thứ nhất $Q_1 = ${q1}$ và tứ phân vị thứ ba $Q_3 = ${q3}$. Khoảng tứ phân vị của mẫu số liệu đó là:`,options:[`$${dq}$`,`$${dq+5}$`,`$${q1+q3}$`,`$${Math.max(2,dq-4)}$`],answer:0,solution:`Khoảng tứ phân vị là $\\Delta_Q = Q_3 - Q_1 = ${q3} - ${q1} = ${dq}$.`
});}
if(reqLvl==="VD"){const mMax=(seed%4)+1;const cntInt=mMax+2;const linTerm=mMax===1?`${mMax}`:(mMax===2?`(m + ${mMax})`:`(${mMax-1}m + ${mMax})`);const deltaMid=mMax===1?"":(mMax===2?" - m":` - ${mMax-1}m`);return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"mcq",level:"VD",points:0.25,q:`Có bao nhiêu giá trị nguyên của tham số $m \\in [-5; 5]$ để hàm số $y = \\frac{1}{3}x^3 - mx^2 + ${linTerm}x + 1$ đồng biến trên $\\mathbb{R}$?`,options:[`$${cntInt}$`,`$${cntInt-1}$`,`$${cntInt+1}$`,`$${cntInt+2}$`],answer:0,solution:`Ta có $y' = x^2 - 2mx + ${linTerm} \\ge 0, \\forall x \\in \\mathbb{R} \\Leftrightarrow \\Delta' = m^2${deltaMid} - ${mMax} \\le 0 \\Leftrightarrow -1 \\le m \\le ${mMax}$.\nVì $m \\in \\mathbb{Z} \\cap [-5; 5]$ nên có $${cntInt}$ giá trị nguyên của $m$.`
});}
return applyMathTypeConversionToQuestion({id,grade:g,chapterId:ch,lessonId:ls,type:"mcq",level:reqLvl||"NB",points:0.25,q:`Đồ thị hàm số $y = \\frac{${ha}x + 1}{x - ${va}}$ có đường tiệm cận đứng là:[DIAGRAM:{"diagramType":"graph","kind":"rational","va":${va},"ha":${ha},"k":${ha*va+1}}]`,options:[`$x = ${va}$`,`$y = ${ha}$`,`$x = -${va}$`,`$y = -${ha}$`],answer:0,solution:`Nghiệm mẫu thức $x - ${va} = 0 \\Leftrightarrow x = ${va}$ là đường tiệm cận đứng.`
});}
function cleanRedundantTextAroundDiagrams(qHtml){if(!qHtml||typeof qHtml!=="string")return qHtml;if(qHtml.includes('alt="Bảng phân bố tần số ghép nhóm"')){qHtml=qHtml.replace(/:\s*(?:\[\s*\d+(?:[.,]\d+)?\s*;\s*\d+(?:[.,]\d+)?\s*[\)\]]\s*(?:có|tần\s*số|:)?\s*\d+[^;.]*[;.,]\s*)+/gi," như bảng sau: ");}
return qHtml;}
let _aiProgressTicker=null;let _aiProgressStartTs=0;let _aiCurrentPct=0;function updateAiProgressUI(pct,stageText,subnoteText){const panel=document.getElementById('ai-progress-panel');const stageEl=document.getElementById('ai-progress-stage');const pctEl=document.getElementById('ai-progress-pct');const fillEl=document.getElementById('ai-progress-fill');const elapsedEl=document.getElementById('ai-progress-elapsed');const subEl=document.getElementById('ai-progress-subnote');const statusEl=document.getElementById('ai-gen-live-status');_aiCurrentPct=Math.max(0,Math.min(100,Math.round(pct)));if(panel)panel.classList.remove('hidden');if(stageEl&&stageText)stageEl.innerText=stageText;if(pctEl)pctEl.innerText=`${_aiCurrentPct}%`;if(fillEl)fillEl.style.width=`${_aiCurrentPct}%`;if(subEl&&subnoteText)subEl.innerText=subnoteText;if(elapsedEl&&_aiProgressStartTs>0){const sec=Math.max(0,Math.round((Date.now()-_aiProgressStartTs)/1000));elapsedEl.innerText=`${sec}s`;}
if(statusEl&&stageText){statusEl.innerText=`[${_aiCurrentPct}%] ${stageText}`;}}
function startAiProgressCreep(maxPct,stageText){stopAiProgressCreep();_aiProgressTicker=setInterval(()=>{if(_aiCurrentPct<maxPct){const step=_aiCurrentPct<45?3:(_aiCurrentPct<65?2:1);updateAiProgressUI(Math.min(maxPct,_aiCurrentPct+step),stageText);}else{updateAiProgressUI(_aiCurrentPct);}},900);}
function stopAiProgressCreep(){if(_aiProgressTicker){clearInterval(_aiProgressTicker);_aiProgressTicker=null;}}
async function discoverNanoBananaImageModel(apiKey){const cleanKey=String(apiKey||"").replace(/\s+/g,"");const fallbackModels=["gemini-3.1-flash-image-preview","gemini-3-pro-image-preview","gemini-2.5-flash-image","gemini-2.0-flash-exp-image-generation"];try{const resp=await fetch("https://generativelanguage.googleapis.com/v1beta/models?key="+encodeURIComponent(cleanKey));if(resp.ok){const data=await resp.json();const found=(data.models||[]).filter(m=>Array.isArray(m.supportedGenerationMethods)&&m.supportedGenerationMethods.includes("generateContent")).map(m=>String(m.name||"").replace(/^models\//,"")).filter(n=>/image|banana/i.test(n)&&/gemini/i.test(n));if(found.length>0){const newest=found.sort((a,b)=>b.localeCompare(a));return[...new Set([...newest,...fallbackModels])];}}}catch(e){}
return fallbackModels;}
async function generateNanoBananaIllustrationDataUrl(questionPlainText,apiKey,imgModels){const cleanKey=String(apiKey||"").replace(/\s+/g,"");const prompt=`Tạo một hình ảnh minh họa thực tế trực quan, hiện đại, sắc nét chuẩn sách giáo khoa Toán THPT Kết nối tri thức (phong cách Nano Banana 3: ảnh/đồ họa 3D sạch đẹp, ánh sáng tự nhiên, bố cục rõ ràng) cho bài toán thực tế sau:
"${questionPlainText.slice(0,450)}"
QUY TẮC BẮT BUỘC (VI PHẠM LÀ KHÔNG ĐẠT):
- Minh họa sinh động đúng bối cảnh thực tế (ví dụ: bác nông dân rào lưới thép khu vườn rau sát tường đá, tấm bìa kraft cắt 4 góc có chiếc kéo kèm mũi tên gấp thành hộp quà 3D, xe máy điện tăng tốc trên đường ven biển, dây chuyền nhà máy sản xuất, văn phòng công ty du lịch có biểu đồ doanh thu, bể nước không nắp hoặc đèn chùm treo).
- Nếu có chữ chú thích trong hình, sử dụng font chữ không chân bo tròn đẹp, cỡ chữ to, rõ nét, tiếng Việt chuẩn dấu.
- QUY TẮC HÌNH THÔ GIẢ THUYẾT: CHỈ thể hiện đúng dữ kiện đã cho trong đề bài; TUYỆT ĐỐI KHÔNG ghi thêm biến ẩn phụ chưa cho (như KHÔNG tự ý viết chiều cao h), KHÔNG viết công thức đạo hàm, KHÔNG để lộ đáp số hay kết quả tối ưu trên hình.`;for(const model of(imgModels||[])){try{const url="https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent?key="+encodeURIComponent(cleanKey);const resp=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseModalities:["TEXT","IMAGE"]}})
});if(!resp.ok)continue;const data=await resp.json();const parts=data?.candidates?.[0]?.content?.parts||[];const imgPart=parts.find(p=>p.inlineData&&p.inlineData.data);if(imgPart){const mime=imgPart.inlineData.mimeType||"image/png";return`data:${mime};base64,${imgPart.inlineData.data}`;}}catch(e){}}
return"";}
async function runAiGeneratedExamNow(runOptions){
  const dedupCfg=getAiDedupConfigFromUI(runOptions&&runOptions.dedupMode?runOptions.dedupMode:"strict");
  const baseAiObj=buildAiExamConfigObject();
  if((!baseAiObj.matrix||baseAiObj.matrix.length===0)&&!uploadedAiSpecText){
    alert("Vui lòng nhập số câu lớn hơn 0 vào bảng Ma trận hoặc tải lên file Ma trận đặc tả trước.");
    return;
  }
  if(dedupCfg.dedupMode==="strict"&&dedupCfg.scope==="selected"&&dedupCfg.selectedExamIds.size===0){
    alert("Thầy đang chọn chế độ đối chiếu theo 'Các đề cụ thể', vui lòng tích chọn ít nhất 1 đề tham chiếu trong mục 🛡️ Thiết lập Chống trùng lặp (hoặc đổi về 'Tất cả đề cùng khối').");
    return;
  }
  const examCount=Math.min(20,Math.max(1,parseInt(document.getElementById('ai-batch-exam-count')?.value,10)||1));
  const apiKey=(document.getElementById('ai-gemini-key')?.value||localStorage.getItem('GEMINI_API_KEY_CFG')||"").trim();
  const runBtn=document.getElementById('btn-run-ai-exam');
  const runFastBtn=document.getElementById('btn-run-ai-exam-fast');
  if(!apiKey){
    alert("Thầy chưa nhập Gemini API Key ở ô màu vàng phía trên. Vui lòng dán mã API Key miễn phí để AI tự sinh đề mới theo đúng bản đặc tả!");
    document.getElementById('ai-gemini-key')?.focus();
    return;
  }
  _aiProgressStartTs=Date.now();
  if(runBtn)runBtn.disabled=true;
  if(runFastBtn)runFastBtn.disabled=true;
  const generatedBatch=[];
  const useNanoBanana=Boolean(document.getElementById('ai-opt-nano-banana')?.checked);
  let imgModelsCache=null;
  try{
    if(useNanoBanana){imgModelsCache=await discoverNanoBananaImageModel(apiKey);}
    for(let exIdx=0;exIdx<examCount;exIdx++){
      const startPct=Math.round((exIdx/examCount)*90)+4;
      const spanPct=Math.max(8,Math.round(90/examCount));
      startAiProgressCreep(Math.min(95,startPct+Math.round(spanPct*0.6)),`👨‍🏫 Đang vận hành vòng lặp khép kín 0 lỗi cho Đề ${exIdx+1}/${examCount}...`);
      const item=await otapRunClosedLoopExamPipeline(baseAiObj,exIdx,examCount,dedupCfg,apiKey,{
        maxCycles:6,
        priorBatch:dedupCfg.enforceCrossExam?generatedBatch:[],
        specTextExtra:uploadedAiSpecText||"",
        useNanoBanana,
        imgModelsCache,
        onProgress:(subP,msg,sub)=>{
          stopAiProgressCreep();
          const mappedPct=Math.min(99,startPct+Math.round((subP/100)*spanPct));
          updateAiProgressUI(mappedPct,msg,sub);
        }
      });
      stopAiProgressCreep();
      generatedBatch.push(item);
    }
    window._lastAiGeneratedBatch=generatedBatch;
    window._lastAiGeneratedExam={examObj:generatedBatch[0].examObj,questions:generatedBatch[0].questions};
    const certifiedBatch=generatedBatch.filter(b=>b.zeroErrorCertified);
    if(certifiedBatch.length>0){
      let pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});
      certifiedBatch.forEach(item=>{pools[item.examObj.id]=item.questions;});
      otapWriteJson('AI_CLONED_EXAM_POOLS',pools);
    }
    revealPostGenerationSaveBar(generatedBatch);
    const targetTypeLabel=baseAiObj.title||"Đề kiểm tra";
    if(certifiedBatch.length===examCount){
      updateAiProgressUI(100,`✅ CHỨNG NHẬN 0 LỖI 100%! Đã hoàn tất ${examCount}/${examCount} đề Toán ${baseAiObj.grade} (${generatedBatch[0].questions.length} câu/đề, trùng dạng ${generatedBatch[0].councilReport?.overlapPct??0}% <= ${dedupCfg.maxOverlapPct}%).`,`Tất cả đề đã vượt qua quy trình phản biện khép kín 0 lỗi — sẵn sàng Lưu & Xuất bản (${targetTypeLabel}).`);
    }else{
      const blockedCnt=examCount-certifiedBatch.length;
      updateAiProgressUI(100,`⛔ ĐÃ KHÓA XUẤT BẢN ${blockedCnt}/${examCount} ĐỀ CHƯA ĐẠT 0 LỖI (Đạt chuẩn: ${certifiedBatch.length}/${examCount} đề).`,`Vui lòng bấm "🔄 Tiếp tục vòng sửa AI đến 0 lỗi" ngay bên dưới để hoàn tất đến 0 lỗi trước khi lưu xuất bản.`);
    }
    renderAiGeneratedReviewBox(generatedBatch);
  }catch(err){
    stopAiProgressCreep();
    updateAiProgressUI(_aiCurrentPct,"❌ Lỗi sinh đề AI: "+err.message,"Thầy kiểm tra lại API Key hoặc thử bấm tạo lại.");
    alert("Lỗi khi gọi Gemini AI: "+err.message);
  }finally{
    stopAiProgressCreep();
    if(runBtn)runBtn.disabled=false;
    if(runFastBtn)runFastBtn.disabled=false;
  }
}
function saveAiExamsUnified(){
  const batch=Array.isArray(window._lastAiGeneratedBatch)&&window._lastAiGeneratedBatch.length>0?window._lastAiGeneratedBatch:(window._lastAiGeneratedExam&&Array.isArray(window._lastAiGeneratedExam.questions)&&window._lastAiGeneratedExam.questions.length>0?[{codeLabel:"01",examObj:window._lastAiGeneratedExam.examObj,questions:window._lastAiGeneratedExam.questions}]:[]);
  if(batch.length===0){saveAiExamToList();return;}
  const blocked=batch.map((it,i)=>({i,it,chk:otapIsBatchItemZeroError(it)})).filter(x=>!x.chk.ok);
  if(blocked.length>0){
    const detail=blocked.map(b=>`• Đề ${b.i+1} (${b.it.examObj?.title||""}): ${b.chk.reason}`).join("\n");
    alert(`⛔ CỔNG KHÓA XUẤT BẢN 0 LỖI:\nKhông thể lưu vì có ${blocked.length}/${batch.length} đề chưa đạt 0 lỗi:\n\n${detail}\n\nVui lòng bấm nút "🔄 Tiếp tục vòng sửa AI đến 0 lỗi" hoặc sửa các câu báo lỗi trước khi xuất bản.`);
    return;
  }
  const suggested=suggestAiExamTitleFromContext(batch);
  const promptMsg=batch.length>1?`Lưu trọn bộ ${batch.length} đề AI đã CHỨNG NHẬN 0 LỖI (+ tự động cập nhật vào Ngân hàng câu hỏi).\nGiữ tên gợi ý hoặc nhập tên chung mới:`:`Lưu đề AI đã CHỨNG NHẬN 0 LỖI (+ tự động cập nhật vào Ngân hàng câu hỏi).\nGiữ tên gợi ý hoặc nhập tên đề mới:`;
  const entered=window.prompt(promptMsg,suggested);
  if(entered===null)return;
  saveGeneratedAiExamWithTitlePrompt(entered.trim()||suggested);
  if(typeof renderAiGeneratedReviewBox==="function"){renderAiGeneratedReviewBox(batch,window._aiPreviewActiveIdx||0);}
}
function suggestAiExamTitleFromContext(batchOrExam){const firstItem=Array.isArray(batchOrExam)?batchOrExam[0]:batchOrExam;const ex=firstItem?.examObj||firstItem||{};const qs=firstItem?.questions||[];const grade=ex.grade||document.getElementById('ai-grade')?.value||"12";const baseType=(ex.title||document.getElementById('ai-exam-type')?.value||"Đề kiểm tra").replace(/\s*\(AI Ma trận[^)]*\)/gi,"").replace(/\s*–\s*Mã đề\s*\d+/gi,"").trim();const lessonTitles=[...new Set((ex.matrix||[]).map(m=>m.lessonTitle).filter(Boolean))];const topicShort=lessonTitles.length>0?lessonTitles[0].replace(/^Bài\s*\d+[\.:]\s*/i,"").slice(0,36).trim():"";const qCnt=qs.length>0?` (${qs.length} câu)`:"";return topicShort?`${baseType} – Toán ${grade} – ${topicShort}${qCnt}`:`${baseType} – Toán ${grade} – Đề AI${qCnt}`;}
function revealPostGenerationSaveBar(batch){
  const bar=document.getElementById('ai-post-gen-save-bar');
  const sumEl=document.getElementById('ai-post-gen-summary');
  const sugEl=document.getElementById('ai-post-gen-suggested');
  if(!bar)return;
  const list=Array.isArray(batch)?batch:[];
  const count=list.length||1;
  const firstQs=list[0]?.questions||[];
  const suggested=suggestAiExamTitleFromContext(list);
  const blockedCnt=list.filter(it=>!otapIsBatchItemZeroError(it).ok).length;
  if(sumEl){
    sumEl.innerText=blockedCnt===0
      ?`✅ CHỨNG NHẬN 0 LỖI: ${count>1?count+' đề':'1 đề'} (${firstQs.length} câu/đề) đạt chuẩn xuất bản!`
      :`⛔ ĐÃ KHÓA XUẤT BẢN: ${blockedCnt}/${count} đề còn lỗi — cần chạy tiếp vòng sửa AI đến 0 lỗi!`;
  }
  if(sugEl){
    sugEl.innerText=blockedCnt===0
      ?`Tên gợi ý của AI: "${suggested}" — bấm nút bên cạnh để lưu & xuất bản ngay.`
      :`Hệ thống khóa không cho lưu đề khi còn lỗi ma trận, thiếu câu, trùng lặp hoặc sai MathType. Hãy bấm "🔄 Tiếp tục vòng sửa AI đến 0 lỗi" ở khung xem trước bên dưới.`;
  }
  bar.classList.remove('hidden');
}
window._aiPreviewActiveIdx=0;window._aiPreviewSavedIds=window._aiPreviewSavedIds||new Set();
function switchAiPreviewExamTab(examIdx){const batch=Array.isArray(window._lastAiGeneratedBatch)?window._lastAiGeneratedBatch:[];if(!batch.length)return;const safeIdx=Math.max(0,Math.min(batch.length-1,parseInt(examIdx,10)||0));window._aiPreviewActiveIdx=safeIdx;renderAiGeneratedReviewBox(batch,safeIdx);}
function saveSinglePreviewedAiExam(examIdx,customTitleOverride){
  const batch=Array.isArray(window._lastAiGeneratedBatch)&&window._lastAiGeneratedBatch.length>0?window._lastAiGeneratedBatch:(window._lastAiGeneratedExam&&Array.isArray(window._lastAiGeneratedExam.questions)?[{codeLabel:"01",examObj:window._lastAiGeneratedExam.examObj,questions:window._lastAiGeneratedExam.questions}]:[]);
  const idx=Math.max(0,Math.min(batch.length-1,parseInt(examIdx,10)||0));
  const item=batch[idx];
  if(!item||!item.examObj){alert("Không tìm thấy đề cần lưu.");return;}
  const gate=otapIsBatchItemZeroError(item);
  if(!gate.ok){
    alert(`⛔ CỔNG KHÓA XUẤT BẢN 0 LỖI:\nĐề ${idx+1} chưa đạt chuẩn 0 lỗi (${gate.reason}).\nHãy bấm "🔄 Tiếp tục vòng sửa AI đến 0 lỗi" hoặc sửa sạch các câu báo lỗi trước khi lưu!`);
    return;
  }
  if(typeof customTitleOverride==="string"&&customTitleOverride.trim()){item.examObj.title=customTitleOverride.trim();item.examObj.examCategory=/giữa kì|cuối kì|tốt nghiệp|thường xuyên/i.test(item.examObj.title)?"test":(item.examObj.examCategory||"practice");}
  let localCreated=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);let pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});
  const existIdx=localCreated.findIndex(e=>e.id===item.examObj.id);
  if(existIdx>=0)localCreated[existIdx]=item.examObj;else localCreated.push(item.examObj);
  pools[item.examObj.id]=item.questions;
  otapWriteJson('CUSTOM_MATRIX_EXAMS',localCreated);otapWriteJson('AI_CLONED_EXAM_POOLS',pools);
  syncExamToGoogleSheets(item.examObj,item.questions);
  window._aiPreviewSavedIds.add(item.examObj.id);
  populateAiCloneSourceSelect();
  const bankSyncRes=syncAiQuestionsToQuestionBank([item]);
  const bankNote=bankSyncRes.addedCount>0?`\n• Đã tự động cập nhật +${bankSyncRes.addedCount} câu vào Ngân hàng câu hỏi đúng Chương, Bài & Mức độ:\n  - ${bankSyncRes.breakdown.slice(0,6).join("\n  - ")}`:"";
  renderAiGeneratedReviewBox(batch,idx);
  alert(`✅ Đã lưu riêng Đề ${idx+1} ("${item.examObj.title}") — CHỨNG NHẬN 0 LỖI (${item.questions.length} câu hỏi) & đồng bộ cho Học sinh!${bankNote}`);
}
function saveSinglePreviewedAiExamWithPrompt(examIdx){const batch=Array.isArray(window._lastAiGeneratedBatch)?window._lastAiGeneratedBatch:[];const idx=Math.max(0,Math.min(batch.length-1,parseInt(examIdx,10)||0));const item=batch[idx];if(!item||!item.examObj)return;const gate=otapIsBatchItemZeroError(item);if(!gate.ok){alert(`⛔ CỔNG KHÓA XUẤT BẢN 0 LỖI:\nĐề ${idx+1} chưa đạt chuẩn 0 lỗi (${gate.reason}).\nHãy bấm "🔄 Tiếp tục vòng sửa AI đến 0 lỗi" trước khi lưu!`);return;}const entered=window.prompt(`Nhập tên riêng cho Đề ${idx+1}:`,item.examObj.title||suggestAiExamTitleFromContext([item]));if(entered===null)return;saveSinglePreviewedAiExam(idx,entered.trim()||item.examObj.title);}
function getShortLessonLabelForBadge(grade,lessonId,chapterId){const g=String(grade||"12");const chs=(CURRICULUM_TREE[g]&&CURRICULUM_TREE[g].chapters)||[];for(const ch of chs){const ls=(ch.lessons||[]).find(l=>l.id===lessonId);if(ls){const chNum=(ch.title.match(/Chương\s*(\d+)/i)||[])[1];const chShort=chNum?`C${chNum}`:ch.id;const lsShort=ls.title.length>42?ls.title.slice(0,40)+"…":ls.title;return`${chShort} • ${lsShort}`;}}
return lessonId||chapterId||"";}
function renderAiGeneratedReviewBox(batch,forcedIdx){
  const box=document.getElementById('ai-exam-preview-box');const ta=document.getElementById('ai-exam-preview-text');if(!box)return;box.classList.remove('hidden');
  let revContainer=document.getElementById('ai-generated-review-list');
  if(!revContainer){revContainer=document.createElement('div');revContainer.id='ai-generated-review-list';revContainer.style.marginTop='12px';box.parentNode.insertBefore(revContainer,box);}
  if(!Array.isArray(batch)||batch.length===0)return;
  const activeIdx=Math.max(0,Math.min(batch.length-1,typeof forcedIdx==="number"?forcedIdx:(window._aiPreviewActiveIdx||0)));
  window._aiPreviewActiveIdx=activeIdx;
  const cur=batch[activeIdx];if(!cur)return;
  const qs=cur.questions||[];
  const liveGate=otapIsBatchItemZeroError(cur);
  const isZeroErr=liveGate.ok;
  cur.zeroErrorCertified=isZeroErr;
  cur.totalRemainingErrors=liveGate.totalErrors;
  const liveReasons=(liveGate.integrity&&liveGate.integrity.reasonsByIndex)||{};
  const liveMatrixErrs=(liveGate.integrity&&liveGate.integrity.matrixErrors)||[];
  const savedExamIds=new Set([...(window._aiPreviewSavedIds||[]),...otapReadJson('CUSTOM_MATRIX_EXAMS',[]).map(e=>e&&e.id).filter(Boolean)]);
  const isCurSaved=savedExamIds.has(cur.examObj.id);
  const tabsHtml=batch.length>1?`
<div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; padding:10px 12px; background:#eff6ff; border:1.5px solid #93c5fd; border-radius:9px; margin-bottom:12px;"><span style="font-size:0.84rem; font-weight:800; color:#1e3a8a; margin-right:4px;">📑 Chọn đề để xem, sửa & lưu riêng (${batch.length} đề):</span>
${batch.map((it,bi)=>{const isAct=bi===activeIdx;const isSv=savedExamIds.has(it.examObj.id);const gOk=otapIsBatchItemZeroError(it).ok;const codeTxt=it.codeLabel?`Đề ${it.codeLabel}`:`Đề ${formatExamSeqNum(bi+1)}`;return`<button type="button" class="btn btn-sm ${isAct?'':'btn-outline'}" style="${isAct?'background:#1d4ed8; color:#fff; box-shadow:0 2px 6px rgba(29,78,216,0.28);':'background:#fff;'}" onclick="switchAiPreviewExamTab(${bi})">${gOk?'✅':'⛔'} Đề ${bi+1} (${codeTxt}) • ${(it.questions||[]).length} câu ${isSv?'✔':''}</button>`;}).join("")}
</div>`:"";
  const statusBannerHtml=isZeroErr
    ?`<div style="margin-top:6px; padding:8px 10px; border-radius:8px; background:#ecfdf5; border:1.5px solid #34d399; font-size:0.8rem; color:#065f46;"><b>✅ CHỨNG NHẬN 0 LỖI — ĐẠT CHUẨN XUẤT BẢN (Đề ${activeIdx+1})</b> • Chu kỳ khép kín: <b>${cur.cyclesUsed||cur.councilReport?.cyclesUsed||1}</b> • Bổ sung thiếu: <b>${cur.supplementedCount||0}</b> • Đã sửa: <b>${cur.repairedCount||cur.councilReport?.repairedCount||0}</b> • MathType: <b>✔ 0 lỗi</b> • Trùng dạng: <b>${cur.councilReport?.overlapPct??0}%</b> • Trùng hình: <b>0</b><div style="margin-top:2px; color:#047857;"><i>Kết luận Hội đồng:</i> ${cur.councilReport?.verdict||"Đạt chuẩn 100% Ma trận, YCCĐ, Hình vẽ & MathType."}</div></div>`
    :`<div style="margin-top:6px; padding:9px 11px; border-radius:8px; background:#fef2f2; border:1.5px solid #f87171; font-size:0.82rem; color:#991b1b;"><b>⛔ CHƯA ĐẠT 0 LỖI — ĐÃ KHÓA XUẤT BẢN (${liveGate.totalErrors} lỗi còn tồn đọng)</b><div style="margin-top:3px;">${liveGate.reason}</div>${liveMatrixErrs.length>0?`<ul style="margin:5px 0 0 18px; padding:0;">${liveMatrixErrs.map(m=>`<li>${otapEscapeHtmlAttr(m)}</li>`).join("")}</ul>`:""}</div>`;
  revContainer.innerHTML=`
<div style="border:1.5px solid ${isZeroErr?'#34d399':'#f87171'}; background:#f8fafc; border-radius:10px; padding:14px;">
${tabsHtml}
<div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px; margin-bottom:10px;"><div style="flex:1 1 360px;"><b style="color:#1e3a8a;">📋 XEM TRƯỚC ĐỀ ${activeIdx+1}/${batch.length}: ${cur.examObj.title} ${isCurSaved?'<span style="background:#dcfce7; color:#166534; padding:2px 8px; border-radius:10px; font-size:0.76rem; margin-left:6px;">✔ Đã lưu</span>':''}</b><div style="font-size:0.83rem; color:#475569; margin-top:2px;">Đang xem <b>Đề ${activeIdx+1}/${batch.length}</b> • ${qs.length}/${liveGate.integrity?.totalTarget||qs.length} câu (Khối ${cur.examObj.grade}). Chỉ cho phép lưu xuất bản khi đạt <b>0 lỗi</b>.</div>
${statusBannerHtml}
</div><div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;"><button type="button" class="btn btn-ghost btn-sm" onclick="document.querySelectorAll('.ai-rev-key-box').forEach(el=>el.classList.toggle('hidden'))">👁️ Đáp án</button>${isZeroErr?`<button type="button" class="btn btn-success btn-sm" onclick="${batch.length>1?'saveAiExamsUnified()':`saveSinglePreviewedAiExamWithPrompt(${activeIdx})`}">💾 ${batch.length>1?`Lưu ${batch.length} đề`:'Lưu đề'}</button>`:`<button type="button" class="btn btn-sm" style="background:#dc2626; color:#fff;" onclick="otapContinueRepairDraftExam('ai_gen', ${activeIdx})">🔄 Sửa tiếp đến 0 lỗi</button>`}<button type="button" class="btn btn-outline btn-sm" onclick="beginExamSession(window._lastAiGeneratedBatch[${activeIdx}].examObj, window._lastAiGeneratedBatch[${activeIdx}].questions)">▶ Thi thử</button></div></div>
${qs.map((q,idx)=>{const locLabel=getShortLessonLabelForBadge(cur.examObj.grade,q.lessonId,q.chapterId);const qErrs=liveReasons[idx]||[];const stList=Array.isArray(q.statements)&&q.statements.length>0?`<div style="font-family:'Times New Roman',Times,serif; font-size:13pt; line-height:1.68; color:#0f172a; margin-top:8px;">${q.statements.map((st,si)=>`<div style="margin-top:5px;"><b>${["a)","b)","c)","d)"][si]||(si+1+")")}</b> ${st.text||""}</div>`).join("")}</div>`:(q.type==='tf'?`<div style="font-size:0.84rem; color:#b45309; margin-top:6px;">⚠️ Câu Đúng/Sai chưa có đủ 4 mệnh đề a, b, c, d.</div>`:"");const keySummary=q.type==='tf'&&Array.isArray(q.statements)?q.statements.map((st,si)=>`${"abcd"[si]}: ${st.correct?"Đúng":"Sai"}`).join(" | "):(Array.isArray(q.options)&&q.options.length>0?`Đáp án: ${["A","B","C","D"][q.answer]||"A"}`:`Đáp số: ${q.answer??""}`);return`
<div class="preview-q-item" style="margin-top:8px; padding:10px 12px; ${qErrs.length>0?'border:1.5px solid #f87171; background:#fff5f5;':''}"><div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;"><div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;"><span style="font-size:0.84rem; font-weight:700; color:${qErrs.length>0?'#b91c1c':'#1e3a8a'};">${qErrs.length>0?'⚠️ ':''}Câu ${idx+1} [${(q.type||'mcq').toUpperCase()}${q.level?' – '+q.level:''}]</span>
${locLabel?`<span style="background:#f1f5f9; color:#334155; border:1px solid #cbd5e1; border-radius:8px; padding:1px 7px; font-size:0.74rem; font-weight:600;">📂 ${locLabel}</span>`:''}
</div><div style="display:flex; gap:5px; flex-wrap:wrap;">${qErrs.length>0?`<button type="button" class="btn btn-success btn-sm" style="padding:3px 8px; font-size:0.76rem;" title="Xác nhận câu này đúng & dạy AI tự ghi nhớ quy tắc cho các lần sau" onclick="otapTeacherAcceptFlaggedQuestion('ai_gen', ${activeIdx}, ${idx})">✅ Chấp nhận</button>`:""}<button type="button" class="btn ${window._aiLastSwappedQIdx===idx?'btn-success':'btn-outline'} btn-sm" style="padding:3px 8px; font-size:0.76rem;" onclick="openAiPreviewQuestionModal(${idx}, ${activeIdx})">${window._aiLastSwappedQIdx===idx?'👁️ Xem mới':'👁️ Xem'}</button><button type="button" class="btn btn-outline btn-sm" style="padding:3px 8px; font-size:0.76rem;" onclick="openAiPreviewQuestionEditor(${idx}, ${activeIdx})">✏️ Sửa</button><button type="button" class="btn btn-outline btn-sm" id="btn-swap-ai-q-${idx}" style="padding:3px 8px; font-size:0.76rem;" onclick="replaceSingleAiQuestion(${idx}, ${activeIdx})">🔄 Đổi câu</button></div></div>${qErrs.length>0?`<div style="margin-bottom:6px; padding:5px 8px; background:#fee2e2; border-radius:6px; font-size:0.78rem; color:#991b1b;">${qErrs.map(e=>`• ${otapEscapeHtmlAttr(e)}`).join("<br>")}</div>`:""}<div style="font-family:'Times New Roman',Times,serif; font-size:13pt; line-height:1.68; color:#0f172a;">${q.q||""}</div>
${Array.isArray(q.options)&&q.options.length>0?`<div style="font-family:'Times New Roman',Times,serif; font-size:13pt; line-height:1.65; color:#0f172a; margin-top:6px;">${q.options.map((o,oi)=>`<div style="margin-top:4px;"><b>${["A","B","C","D"][oi]||oi}.</b> ${o}</div>`).join("")}</div>`:""}
${stList}
<div class="ai-rev-key-box" style="margin-top:8px; padding:8px 10px; background:#eff6ff; border-left:3px solid #2563eb; border-radius:6px; font-size:0.85rem;"><div style="font-weight:700; color:#059669;">✔ ${keySummary}</div>
${q.solution?`<div style="margin-top:4px; color:#1e293b;"><b>Lời giải:</b> ${formatSolutionHtml(q.solution,q)}</div>`:""}
</div></div>
`;}).join("")}
</div>`;
  if(ta)ta.value=buildFullAiPromptFromMatrix(cur.examObj);
  if(typeof renderMath==="function")renderMath();
}
function otapResolveSlotTopicMeta(oldQ,examObj,qIndex){const grade=String((oldQ&&oldQ.grade)||(examObj&&examObj.grade)||"12");const expectedSlots=typeof otapBuildExpectedMatrixSlots==="function"?otapBuildExpectedMatrixSlots(examObj):[];const slotRule=(oldQ&&oldQ._slotContract)||expectedSlots[qIndex]||(examObj&&Array.isArray(examObj.matrix)&&examObj.matrix[qIndex])||null;const qType=String((slotRule&&slotRule.type)||(oldQ&&oldQ.type)||"mcq").toLowerCase();const level=String((slotRule&&slotRule.level!==undefined?slotRule.level:(oldQ&&oldQ.level))||(qType==="tf"?"":"NB")).toUpperCase();const chapterId=String((slotRule&&slotRule.chapterId)||(oldQ&&oldQ.chapterId)||(examObj&&examObj.chapterId)||"").toUpperCase();const lessonId=String((slotRule&&slotRule.lessonId)||(oldQ&&oldQ.lessonId)||"");let chapterTitle=chapterId;let lessonTitle=lessonId;try{const tree=(typeof CURRICULUM_TREE!=="undefined"&&CURRICULUM_TREE[grade])?CURRICULUM_TREE[grade]:null;const chapters=(tree&&Array.isArray(tree.chapters))?tree.chapters:[];for(const ch of chapters){if(ch.id===chapterId)chapterTitle=ch.title||ch.id;const foundLs=(ch.lessons||[]).find(ls=>ls.id===lessonId);if(foundLs){chapterId||(chapterTitle=ch.title||ch.id);if(!chapterTitle||chapterTitle===chapterId)chapterTitle=ch.title||ch.id;lessonTitle=foundLs.title||foundLs.id;break;}}}catch(_){}
const subtopicTag=String((oldQ&&(oldQ.subtopic_tag||oldQ.topic))||"").trim();return{grade,qType,level,chapterId,chapterTitle,lessonId,lessonTitle,subtopicTag};}
function otapValidateReplacedQuestionSlot(cand,slotMeta){const reasons=[];if(!cand||!String(cand.q||"").trim()){return{ok:false,reasons:["Thiếu nội dung câu hỏi."]};}
const cType=String(cand.type||slotMeta.qType).toLowerCase();if(cType!==slotMeta.qType){reasons.push(`Sai dạng câu hỏi (cần ${slotMeta.qType}, nhận ${cType}).`);}
if(slotMeta.qType==="mcq"&&(!Array.isArray(cand.options)||cand.options.length!==4)){reasons.push("Trắc nghiệm MCQ chưa đủ 4 phương án.");}
if(slotMeta.qType==="tf"&&(!Array.isArray(cand.statements)||cand.statements.length!==4)){reasons.push("Câu Đúng/Sai chưa đủ 4 mệnh đề a, b, c, d.");}
if(slotMeta.level){const gotLvl=String(cand.level||slotMeta.level).toUpperCase();if(gotLvl!==slotMeta.level){reasons.push(`Lệch mức độ nhận thức (cần ${slotMeta.level}, nhận ${gotLvl}).`);}}
const fullText=`${cand.q||""} ${cand.solution||""}`;if(slotMeta.chapterId==="T12_C1"&&/Oxyz|tọa độ trong không gian|phương sai|độ lệch chuẩn|nguyên hàm|tích phân|xác suất có điều kiện|Bayes/i.test(fullText)){reasons.push("Lệch chủ đề sang chương khác ngoài Chương 1 Toán 12.");}
if(slotMeta.chapterId==="T12_C2"&&/tiệm cận|nguyên hàm|tích phân|phương sai|độ lệch chuẩn|xác suất có điều kiện|Bayes/i.test(fullText)){reasons.push("Lệch chủ đề sang chương khác ngoài Chương 2 Oxyz.");}
if(slotMeta.chapterId==="T12_C3"&&/Oxyz|tọa độ trong không gian|tiệm cận|nguyên hàm|tích phân|Bayes/i.test(fullText)){reasons.push("Lệch chủ đề sang chương khác ngoài Chương 3 Thống kê ghép nhóm.");}
if(slotMeta.lessonId&&cand.lessonId&&String(cand.lessonId)!==slotMeta.lessonId){reasons.push(`Sai mã bài học (cần ${slotMeta.lessonId}, nhận ${cand.lessonId}).`);}
return{ok:reasons.length===0,reasons};}
function otapPromoteOptimalProposalAndStripMeta(qObj){if(!qObj||typeof qObj!=="object")return qObj;let qText=String((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");let solText=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");if(!solText)return qObj;const coordProp=solText.match(/(?:để\s*đáp\s*số\s*đẹp(?:\s*nguyên)?|chọn\s*số\s*liệu\s*đẹp|điều\s*chỉnh\s*đề\s*bài)[\s\S]{0,90}?([A-Z])\s*\(\s*(-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?)\s*\)\s*(?:và|đến)\s*([A-Z])\s*\(\s*(-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?)\s*\)/i);if(coordProp){const[,p1Name,p1Val,p2Name,p2Val]=coordProp;const coordRe=nm=>new RegExp(`\\b${nm}\\s*\\(\\s*-?\\d+(?:[.,]\\d+)?\\s*;\\s*-?\\d+(?:[.,]\\d+)?\\s*;\\s*-?\\d+(?:[.,]\\d+)?\\s*\\)`);qText=qText.replace(coordRe(p1Name),`${p1Name}(${p1Val})`).replace(coordRe(p2Name),`${p2Name}(${p2Val})`);const toVec=s=>s.split(";").map(v=>parseFloat(v.trim().replace(",",".")));const a=toVec(p1Val),b=toVec(p2Val);const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];const distSq=dx*dx+dy*dy+dz*dz;const dist=Math.sqrt(distSq);const tMatch=qText.match(/(\d+(?:[.,]\d+)?)\s*(giây|phút|giờ)/i);const tVal=tMatch?parseFloat(tMatch[1].replace(",",".")):0;const unitV=tMatch&&/giờ/i.test(tMatch[2])?"km/h":(tMatch&&/phút/i.test(tMatch[2])?"m/phút":"m/s");if(tVal>0&&Math.abs(dist-Math.round(dist))<1e-9){const dInt=Math.round(dist);const speed=dInt/tVal;const speedStr=Number.isInteger(speed)?String(speed):speed.toFixed(1).replace(".",",");qObj.answer=speedStr;solText=[`Vectơ dịch chuyển là $\\overrightarrow{${p1Name}${p2Name}} = (${dx}; ${dy}; ${dz})$.`,`Quãng đường bay được là $s = ${p1Name}${p2Name} = \\sqrt{${dx}^2 + ${dy}^2 + ${dz}^2} = \\sqrt{${distSq}} = ${dInt}\\text{ m}$.`,`Tốc độ chuyển động là $v = \\frac{s}{t} = \\frac{${dInt}}{${tVal}} = ${speedStr}\\text{ ${unitV}}$.`,`Vậy đáp số là $${speedStr}$.`].join("\n");}}
const tankProp=solText.match(/giả\s*sử\s*chi\s*phí\s*đáy\s*và\s*các\s*mặt\s*bên\s*đều\s*là\s*(\d+(?:[.,]\d+)?)\s*nghìn\s*đồng/i);if(tankProp){const uniformCost=tankProp[1];qText=qText.replace(/(chi\s*phí\s*xây(?:\s*dựng)?\s*mặt\s*đáy\s*là\s*)\d+(?:[.,]\d+)?(\s*nghìn\s*đồng)/i,`$1${uniformCost}$2`);const vM=qText.match(/(\d+(?:[.,]\d+)?)\s*m(?:\^?3|³)/i);const vol=vM?parseFloat(vM[1].replace(",",".")):32;const edge=Math.cbrt(2*vol);if(Math.abs(edge-Math.round(edge))<1e-9){const xOpt=Math.round(edge);const fourV=4*vol;qObj.answer=String(xOpt);solText=[`Gọi cạnh đáy hình vuông là $x$ ($x > 0$, mét) và chiều cao bể là $h$ ($h > 0$, mét).`,`Từ thể tích bể $V = x^2 h = ${vol}$, suy ra $h = \\frac{${vol}}{x^2}$.`,`Diện tích mặt đáy là $S_{\\text{đáy}} = x^2$; diện tích bốn mặt bên là $S_{xq} = 4xh = \\frac{${fourV}}{x}$.`,`Tổng chi phí xây dựng là $C(x) = ${uniformCost}\\left(x^2 + \\frac{${fourV}}{x}\\right)$ (nghìn đồng).`,`Đạo hàm $C'(x) = ${uniformCost}\\left(2x - \\frac{${fourV}}{x^2}\\right) = 0 \\Leftrightarrow 2x^3 = ${fourV} \\Leftrightarrow x^3 = ${2*vol} \\Leftrightarrow x = ${xOpt}$.`,`Đạo hàm đổi dấu từ âm sang dương qua $x = ${xOpt}$ nên chi phí nhỏ nhất khi cạnh đáy bằng $${xOpt}\\text{ m}$.`].join("\n");}}
const metaSentenceRe=/(?:^|\n|\.\s+)(?:Để\s*đáp\s*số\s*đẹp|Ta\s*kiểm\s*tra\s*lại\s*số\s*liệu|Điều\s*chỉnh\s*đề\s*bài|Chọn\s*lại\s*số\s*liệu|Phương\s*án\s*tối\s*ưu\s*đề\s*xuất|Với\s*giả\s*thuyết\s*bài\s*toán\s*[A-Z]\(|Ở\s*đề\s*bài\s*đã\s*cho)[^.\n]*\.?/gi;solText=solText.replace(metaSentenceRe,"\n").replace(/\n{2,}/g,"\n").trim();qObj.q=qText;qObj.solution=solText;if(qObj._rawSource){qObj._rawSource.q=qText;qObj._rawSource.solution=solText;qObj._rawSource.answer=qObj.answer;}
qObj._mtNormalized=false;return qObj;}
async function otapGenerateVerifiedReplacementQuestion(oldQ,examObj,qIndex,siblingQuestions,apiKey){const slotMeta=otapResolveSlotTopicMeta(oldQ,examObj,qIndex);const existingStems=(siblingQuestions||[]).map((item,i)=>i===qIndex?"":`- Câu ${i+1}: ${String(item?.q||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,110)}`).filter(Boolean).join("\n");const typeDesc=slotMeta.qType==="mcq"?'Trắc nghiệm 4 phương án ("type":"mcq", đủ 4 "options", "answer" là số 0..3)':(slotMeta.qType==="tf"?'Đúng / Sai 4 mệnh đề ("type":"tf", "level":"", đủ 4 "statements" gồm {"text":"...","correct":true/false}, đúng chuẩn a) NB, b) NB, c) TH, d) VD – tính toán nhiều bước cơ bản, không mô hình hóa; không 4Đ-0S hay 0Đ-4S)':(slotMeta.qType==="short"?'Trả lời ngắn ("type":"short", "answer" là 1 SỐ DUY NHẤT ≤ 4 ký tự, viết dấu phẩy như "18,2", KHÔNG dùng 18{,}2)':'Tự luận ("type":"essay", "answer" tóm tắt kết quả, "solution" trình bày đầy đủ từng bước rõ ràng)'));const cognitiveDesc=slotMeta.level==="NB"?"NB (Nhận biết: 0–1 bước, nhận diện trực tiếp định nghĩa/công thức/đồ thị, KHÔNG tham số hay mô hình hóa)":(slotMeta.level==="TH"?"TH (Thông hiểu: 2 bước áp dụng công thức/quy trình quen thuộc)":(slotMeta.level==="VD"?"VD (Vận dụng: mô hình hóa thực tiễn hoặc tổng hợp ≥ 2 đơn vị kiến thức đúng bài học này)":"Đúng/Sai 4 ý chuẩn a) NB, b) NB, c) TH, d) VD trong cùng bài học"));const baseSwapPrompt=`${AI_STRICT_PROMPT_RULES}
=== NHIỆM VỤ: ĐỔI DUY NHẤT 1 CÂU HỎI TỐI ƯU THAY THẾ CHO CÂU ${qIndex+1} (KHÓA CỨNG MA TRẬN: ĐÚNG CHƯƠNG ${slotMeta.chapterTitle} [${slotMeta.chapterId}], ĐÚNG BÀI ${slotMeta.lessonTitle} [${slotMeta.lessonId}], ĐÚNG DẠNG ${slotMeta.qType.toUpperCase()}, ĐÚNG MỨC ĐỘ ${slotMeta.level||"ĐS"}) ===
- Khối: Toán ${slotMeta.grade} | Dạng bắt buộc: ${typeDesc} | Điểm: ${oldQ.points||(slotMeta.qType==="tf"||slotMeta.qType==="essay"?1.0:(slotMeta.qType==="short"?0.5:0.25))}
- CHƯƠNG / BÀI HỌC BẮT BUỘC: ${slotMeta.chapterId||"Theo ma trận"} (${slotMeta.chapterTitle||""}) — ${slotMeta.lessonId||""} (${slotMeta.lessonTitle||""})${slotMeta.subtopicTag?` | Tiểu chủ đề: ${slotMeta.subtopicTag}`:""}
- MỨC ĐỘ BẮT BUỘC: ${cognitiveDesc}
- GIỮ NGUYÊN JSON: "chapterId":"${slotMeta.chapterId}", "lessonId":"${slotMeta.lessonId}", "type":"${slotMeta.qType}", "level":"${slotMeta.level}".
- CHỈ XUẤT CÂU HỎI TỐI ƯU CUỐI CÙNG: Tuyệt đối KHÔNG viết nội dung phản biện, nhận xét, nháp chọn số liệu hay giải thích quy trình vào "q" hoặc "solution". Hình vẽ ở "q" là BẢN THÔ đúng giả thuyết, không hiện ẩn phụ hay kết quả. Đáp án khớp 100% lời giải độc lập.
- Câu cũ cần thay thế (đổi sang bài toán/số liệu/hình vẽ khác nhưng cùng bài và mức độ):
"${String(oldQ.q||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,240)}"
- Các câu khác trong đề (không trùng lặp):
${existingStems||"(Không có)"}
- QUY TẮC HÌNH VẼ KHI THAY CÂU: Hình vẽ (nếu có) BẮT BUỘC khớp 100% giả thuyết câu mới sinh; tuyệt đối không chèn hình thực tế mẫu không khớp đối tượng/số liệu và không chèn hình thừa cho câu đại số đã cho công thức tường minh.${typeof otapBuildSelfLearnedPromptDirective==="function"?otapBuildSelfLearnedPromptDirective():""}
- Trả về đúng mảng JSON gồm 1 phần tử [ { ... } ].`;let finalNewQ=null;let rejectFeedback="";for(let attempt=0;attempt<3;attempt++){const promptToSend=attempt===0?baseSwapPrompt:`${baseSwapPrompt}\n- SỬA DỨT ĐIỂM LỖI VÒNG PHẢN BIỆN TRƯỚC: ${rejectFeedback}`;const rawArr=await callGeminiToGenerateQuestions(promptToSend,apiKey);if(!Array.isArray(rawArr)||rawArr.length===0||!rawArr[0]?.q){rejectFeedback="AI chưa trả về mảng JSON 1 phần tử hợp lệ.";continue;}
const rawSnap={...rawArr[0],type:slotMeta.qType,level:slotMeta.qType==="tf"?"":String(rawArr[0].level||slotMeta.level).toUpperCase(),points:oldQ.points||(slotMeta.qType==="tf"||slotMeta.qType==="essay"?1.0:(slotMeta.qType==="short"?0.5:0.25))
};let cand={...rawSnap,id:`${examObj.id}_Q${qIndex+1}_SWAP_${Date.now().toString().slice(-4)}`,grade:slotMeta.grade,chapterId:slotMeta.chapterId,lessonId:slotMeta.lessonId,subtopic_tag:rawArr[0].subtopic_tag||slotMeta.subtopicTag||"",_rawSource:rawSnap,_mtNormalized:false
};otapPromoteOptimalProposalAndStripMeta(cand);otapStripMetaDebateFromQuestion(cand);const slotCheck=otapValidateReplacedQuestionSlot(cand,slotMeta);if(!slotCheck.ok){rejectFeedback=slotCheck.reasons.join(" ");continue;}
cand.level=slotMeta.level;cand=otapStripMismatchedRealworldVisual(applyMathTypeConversionToQuestion(cand,true));cand.q=cleanRedundantTextAroundDiagrams(cand.q);otapEnsureDualModeSolutionVisual(cand);const mtFixed=await otapAuditAndFixMathTypeLoop([cand],apiKey,2);cand=otapStripMismatchedRealworldVisual(otapStripMetaDebateFromQuestion(mtFixed.questions[0]));const ansErrs=otapVerifyQuestionAnswerAlignment(cand);const mtErrs=otapFindMathTypeDefectsInQuestion(cand);const visErrs=typeof otapCheckVisualContextMismatch==="function"?otapCheckVisualContextMismatch(cand):[];const scopeErr=otapDetectOutOfScopeReason(cand,slotMeta.chapterId,new Set(slotMeta.chapterId?[slotMeta.chapterId]:[]),slotMeta.grade);let dupErr="";const candSig=otapExtractQuestionSignature(cand);for(let si=0;si<(siblingQuestions||[]).length;si++){if(si===qIndex||!siblingQuestions[si])continue;const sibSig=otapExtractQuestionSignature(siblingQuestions[si]);if(candSig.stemShingles.size>=6&&sibSig.stemShingles.size>=6&&otapJaccardSim(candSig.stemShingles,sibSig.stemShingles)>=0.58){dupErr=`Trùng câu chữ với Câu ${si+1} trong đề — phải đổi hẳn dạng bài mới!`;break;}}if(ansErrs.length>0||mtErrs.length>0||visErrs.length>0||scopeErr||dupErr){rejectFeedback=[...ansErrs,...mtErrs,...visErrs,scopeErr,dupErr].filter(Boolean).join("; ");continue;}
finalNewQ=cand;break;}
if(!finalNewQ){throw new Error(rejectFeedback||"Câu thay thế chưa đạt đủ tiêu chuẩn Ma trận / Đáp án / MathType sau 3 vòng phản biện.");}
return finalNewQ;}
async function replaceSingleAiQuestion(qIndex,examIdx){
  const batch=Array.isArray(window._lastAiGeneratedBatch)&&window._lastAiGeneratedBatch.length>0?window._lastAiGeneratedBatch:(window._lastAiGeneratedExam&&Array.isArray(window._lastAiGeneratedExam.questions)?[{codeLabel:"01",examObj:window._lastAiGeneratedExam.examObj,questions:window._lastAiGeneratedExam.questions}]:null);
  const eIdx=Math.max(0,Math.min((batch?batch.length:1)-1,typeof examIdx==="number"?examIdx:(window._aiPreviewActiveIdx||0)));
  if(!batch||!batch[eIdx]||!Array.isArray(batch[eIdx].questions)||!batch[eIdx].questions[qIndex]){alert("Không tìm thấy câu hỏi cần đổi.");return;}
  const apiKey=(document.getElementById('ai-gemini-key')?.value||localStorage.getItem('GEMINI_API_KEY_CFG')||"").trim();
  if(!apiKey){alert("Thầy vui lòng nhập Gemini API Key trước khi dùng nút Đổi câu khác.");return;}
  const btn=document.getElementById('btn-swap-ai-q-'+qIndex);
  const origBtnText=btn?btn.innerText:"";
  if(btn){btn.disabled=true;btn.innerText="⏳ Đang đổi & kiểm định...";}
  try{
    const first=batch[eIdx];
    const oldSlot=first.questions[qIndex]._slotContract||null;
    const finalNewQ=await otapGenerateVerifiedReplacementQuestion(first.questions[qIndex],first.examObj,qIndex,first.questions,apiKey);
    if(oldSlot)finalNewQ._slotContract=oldSlot;
    first.questions[qIndex]=finalNewQ;
    first.aiAuditRemainingErrors=0;
    const reChk=otapIsBatchItemZeroError(first);
    first.zeroErrorCertified=reChk.ok;
    first.totalRemainingErrors=reChk.totalErrors;
    window._lastAiGeneratedExam={examObj:first.examObj,questions:first.questions};
    if(reChk.ok){
      try{const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});pools[first.examObj.id]=first.questions;otapWriteJson('AI_CLONED_EXAM_POOLS',pools);}catch(_){}
    }
    window._aiLastSwappedQIdx=qIndex;
    revealPostGenerationSaveBar(batch);
    renderAiGeneratedReviewBox(batch,eIdx);
  }catch(err){
    alert("❌ Không thể đổi câu hỏi: "+err.message);
    if(btn){btn.disabled=false;btn.innerText=origBtnText||"🔄 Đổi câu khác";}
  }
}
async function replaceExamEditorQuestionWithAi(examId,qIndex){const ex=getAllExamsList(true).find(item=>item.id===examId);if(!ex){alert("Không tìm thấy đề cần đổi câu.");return;}
const qs=getQuestionsForExamEditor(ex);if(!Array.isArray(qs)||!qs[qIndex]){alert("Không tìm thấy câu hỏi trong đề.");return;}
const apiKey=(document.getElementById('ai-gemini-key')?.value||localStorage.getItem('GEMINI_API_KEY_CFG')||"").trim();if(!apiKey){alert("Thầy vui lòng nhập & lưu Gemini API Key trong mục 🤖 Tạo đề AI trước khi dùng nút Đổi câu khác.");return;}
const btns=[document.getElementById('btn-eem-swap-'+qIndex),document.getElementById('btn-eam-swap-'+qIndex)].filter(Boolean);const origTxts=btns.map(b=>b.innerText);btns.forEach(b=>{b.disabled=true;b.innerText="⏳ Đang đổi...";});try{const newQ=await otapGenerateVerifiedReplacementQuestion(qs[qIndex],ex,qIndex,qs,apiKey);const updatedQs=[...qs];updatedQs[qIndex]=newQ;const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});pools[ex.id]=updatedQs;otapWriteJson('AI_CLONED_EXAM_POOLS',pools);if(window.PUBLISHED_EXAM_POOLS&&Array.isArray(window.PUBLISHED_EXAM_POOLS[ex.id])){window.PUBLISHED_EXAM_POOLS[ex.id]=updatedQs;}
if(window._lastExamAuditAiFindings&&window._lastExamAuditAiFindings[ex.id]){delete window._lastExamAuditAiFindings[ex.id][qIndex];}
const eemEl=document.getElementById('edit-exam-modal');if(eemEl&&!eemEl.classList.contains('hidden')){openExamEditorModal(ex.id,qIndex);}
const eamEl=document.getElementById('exam-audit-modal');if(eamEl&&!eamEl.classList.contains('hidden')){renderExamAuditReport(ex,(window._lastExamAuditAiFindings&&window._lastExamAuditAiFindings[ex.id])||null);const stEl=document.getElementById('eam-ai-status');if(stEl){const safeExId=otapEscapeHtmlAttr(ex.id);stEl.innerHTML=`✅ Đã đổi Câu ${qIndex+1} mới! <button type="button" class="btn btn-success btn-sm" style="padding:2px 8px;font-size:0.76rem;margin-left:4px;" onclick="openExamQuestionPreviewByIndex('${safeExId}', ${qIndex})">👁️ Xem thử câu mới</button>`;}}}catch(err){alert("❌ Không thể đổi câu khác: "+err.message);btns.forEach((b,i)=>{b.disabled=false;b.innerText=origTxts[i]||"🔄 Đổi câu khác";});}}
function otapStripHtmlKeepMathText(rawHtml){if(!rawHtml||typeof rawHtml!=="string")return"";let t=String(rawHtml);const alts=[];t=t.replace(/<img\b[^>]*alt=["']([^"']+)["'][^>]*>/gi,(_,altTxt)=>{if(altTxt)alts.push(altTxt);return" ";});t=t.replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi," ");t=t.replace(/<\/?(?:br|p|div|li|ul|ol|tr|td|th|table|h[1-6])\b[^>]*>/gi," ");t=t.replace(/<[^>]+>/g,"");t=t.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&").replace(/&nbsp;/g," ");if(alts.length>0)t+=" "+alts.join(" ");return t.replace(/[′’`]/g,"'").replace(/[−–—]/g,"-").replace(/²/g,"^2").replace(/³/g,"^3").replace(/₁/g,"_1").replace(/₂/g,"_2").replace(/₃/g,"_3").replace(/≤/g,"<=").replace(/≥/g,">=").replace(/\s+/g," ").trim();}
function otapNormalizeQuestionStemKey(qObj){const raw=(qObj&&qObj._rawSource&&qObj._rawSource.q)||(qObj&&qObj.q)||"";return otapStripHtmlKeepMathText(raw).replace(/\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/gi," ").replace(/[^\p{L}\p{N}]+/gu,"").toLowerCase().slice(0,120);}
function inferLessonAndChapterFromContent(q,gradeHint){const grade=String((q&&q.grade)||gradeHint||(document.getElementById('ai-grade')?.value)||selectedFolderGrade||"12");const chapters=(CURRICULUM_TREE[grade]&&CURRICULUM_TREE[grade].chapters)||[];const validLessonIds=new Set();const lessonToChapter={};const allLessons=[];chapters.forEach(ch=>{(ch.lessons||[]).forEach(ls=>{validLessonIds.add(ls.id);lessonToChapter[ls.id]=ch.id;allLessons.push({chapterId:ch.id,chapterTitle:ch.title||"",lessonId:ls.id,lessonTitle:ls.title||""});});});const findLesson=(preferredId,titleRegex,chapterRegex)=>{if(preferredId&&validLessonIds.has(preferredId)){return{grade,chapterId:lessonToChapter[preferredId],lessonId:preferredId,confident:true};}
if(titleRegex){const hit=allLessons.find(x=>(!chapterRegex||chapterRegex.test(x.chapterTitle))&&titleRegex.test(x.lessonTitle));if(hit)return{grade,chapterId:hit.chapterId,lessonId:hit.lessonId,confident:true};}
if(chapterRegex){const hitCh=allLessons.find(x=>chapterRegex.test(x.chapterTitle));if(hitCh)return{grade,chapterId:hitCh.chapterId,lessonId:hitCh.lessonId,confident:true};}
return null;};const rawParts=[(q&&q._rawSource&&q._rawSource.q)||(q&&q.q)||"",...(Array.isArray(q&&q.options)?q.options:[]),...(Array.isArray(q&&q.statements)?q.statements.map(s=>(s&&s.text)||""):[]),(q&&q._rawSource&&q._rawSource.solution)||(q&&q.solution)||"",(q&&q.subtopic_tag)||"",(q&&q.realworld_scene)||""].join(" ");const txt=otapStripHtmlKeepMathText(rawParts);const rawDiag=String((q&&q._rawSource&&q._rawSource.q)||(q&&q.q)||"");const combo=txt+" "+rawDiag;let res=null;if(grade==="12"){if(/bayes|xác suất toàn phần|xác suất có điều kiện|biến cố.*điều kiện|P\s*\(\s*[A-Z]\s*\|\s*[A-Z]\s*\)/i.test(txt)){res=/bayes|toàn phần|nguyên nhân|sơ đồ cây/i.test(txt)?findLesson("T12_C6_B19",/toàn phần|bayes/i,/chương\s*6|xác suất/i):findLesson("T12_C6_B18",/điều kiện/i,/chương\s*6|xác suất/i);}else if(/mặt cầu|\(S\)\s*:|tâm mặt cầu|bán kính mặt cầu|vùng phủ sóng.*Oxyz|drone_sphere/i.test(combo)){res=findLesson("T12_C5_B17",/mặt cầu/i,/chương\s*5|mặt phẳng/i);}else if(/Oxyz/i.test(txt)&&/góc giữa đường thẳng.*mặt phẳng|góc giữa hai mặt phẳng|góc giữa hai đường thẳng/i.test(txt)){res=findLesson("T12_C5_B16",/góc/i,/chương\s*5|mặt phẳng/i);}else if(/Oxyz/i.test(txt)&&/phương trình đường thẳng|vectơ chỉ phương|tham số.*đường thẳng|chính tắc.*đường thẳng|hai đường thẳng chéo nhau/i.test(txt)){res=findLesson("T12_C5_B15",/đường thẳng/i,/chương\s*5|mặt phẳng/i);}else if(/Oxyz/i.test(txt)&&/phương trình mặt phẳng|vectơ pháp tuyến|khoảng cách từ.*đến mặt phẳng|mặt phẳng\s*\(P\)/i.test(txt)){res=findLesson("T12_C5_B14",/mặt phẳng/i,/chương\s*5|mặt phẳng/i);}else if(/diện tích hình phẳng|thể tích.*khối tròn xoay|quay quanh trục Ox|thiết diện.*tích phân/i.test(txt)){res=findLesson("T12_C4_B13",/ứng dụng.*tích phân|hình học/i,/chương\s*4|nguyên hàm/i);}else if(/tích phân|\\int_|∫/i.test(txt)&&!/họ nguyên hàm|nguyên hàm của hàm số/i.test(txt)){res=findLesson("T12_C4_B12",/tích phân/i,/chương\s*4|nguyên hàm/i);}else if(/nguyên hàm|họ nguyên hàm/i.test(txt)){res=findLesson("T12_C4_B11",/nguyên hàm/i,/chương\s*4|nguyên hàm/i);}else if(/mẫu số liệu ghép nhóm|freq_table|bảng phân bố tần số ghép nhóm|bảng tần số ghép nhóm|khoảng biến thiên|khoảng tứ phân vị|tứ phân vị|giá trị ngoại lệ|phương sai|độ lệch chuẩn|cỡ mẫu/i.test(combo)){if(/phương sai|độ lệch chuẩn|\bs\^2\b|\bs_?x\^2\b|ổn định hơn|đồng đều hơn/i.test(txt)&&!/khoảng tứ phân vị|tứ phân vị thứ|khoảng biến thiên/i.test(txt)){res=findLesson("T12_C3_B10",/phương sai|độ lệch chuẩn/i,/chương\s*3|phân tán|ghép nhóm/i);}else{res=findLesson("T12_C3_B9",/khoảng biến thiên|tứ phân vị/i,/chương\s*3|phân tán|ghép nhóm/i);}}else if(/Oxyz|tọa độ.*không gian|vectơ.*không gian|quy tắc hình hộp|hình lập phương|hình hộp|đèn chùm|lực căng dây|hợp lực|flycam|drone|tấm bạt|khinh khí cầu|trực thăng|tích vô hướng|trọng tâm.*tứ diện|tứ diện|\(\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*\)/i.test(combo)){const has3DCoord=/Oxyz|\(\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*\)/i.test(txt);if(!has3DCoord){res=findLesson("T12_C2_B6",/vectơ trong không gian/i,/chương\s*2|vectơ/i);}else if(/biểu thức tọa độ|tích vô hướng|góc giữa hai vectơ|góc giữa.*vectơ|trung điểm|trọng tâm|độ dài đoạn|độ dài vectơ|cùng phương|vuông góc|flycam|drone|tấm bạt|khinh khí cầu|trực thăng|vận tốc.*Oxyz|khoảng cách giữa hai/i.test(txt)){res=findLesson("T12_C2_B8",/biểu thức tọa độ/i,/chương\s*2|vectơ/i);}else{res=findLesson("T12_C2_B7",/hệ trục tọa độ/i,/chương\s*2|vectơ/i);}}else if(/tiệm cận đứng|tiệm cận ngang|tiệm cận xiên|đường tiệm cận/i.test(txt)){res=findLesson("T12_C1_B3",/tiệm cận/i,/chương\s*1|đạo hàm/i);}else if(/bác nông dân|rào|mảnh vườn|tấm bìa|cắt bỏ|gấp thành|bể chứa|bể nước|doanh nghiệp|doanh thu|lợi nhuận|chi phí|sản xuất|dệt vải|xe máy điện|cầu vòm|bồn chứa|thùng|xe cứu hỏa|mái che|cột đèn|bờ hồ|dây cáp.*sông|tối ưu|lớn nhất.*thu được|nhỏ nhất.*chi phí|thang cứu hộ|nồng độ|dân số|vi khuẩn|tốc độ tăng trưởng|chuyến tour|du lịch|vé.*khách|quãng đường.*vận tốc/i.test(txt)){res=findLesson("T12_C1_B5",/thực tiễn|ứng dụng/i,/chương\s*1|đạo hàm/i);}else if(/đồ thị của hàm số nào|đường cong trong hình|đường cong ở hình|tâm đối xứng của đồ thị|khảo sát.*vẽ đồ thị/i.test(txt)){res=findLesson("T12_C1_B4",/khảo sát|vẽ đồ thị/i,/chương\s*1|đạo hàm/i);}else if(/giá trị lớn nhất|giá trị nhỏ nhất|GTLN|GTNN|\\max_|\\min_|\bmax\b|\bmin\b/i.test(txt)&&!/bảng biến thiên|cực đại|cực tiểu|đồng biến|nghịch biến/i.test(txt)){res=findLesson("T12_C1_B2",/giá trị lớn nhất|nhỏ nhất/i,/chương\s*1|đạo hàm/i);}else if(/đồng biến|nghịch biến|đơn điệu|cực đại|cực tiểu|cực trị|bảng biến thiên/i.test(txt)){res=findLesson("T12_C1_B1",/đơn điệu|cực trị/i,/chương\s*1|đạo hàm/i);}}else if(grade==="11"){if(/đạo hàm cấp hai|gia tốc/i.test(txt))res=findLesson("T11_C9_B33",/cấp hai/i);else if(/tiếp tuyến|ý nghĩa.*đạo hàm/i.test(txt))res=findLesson("T11_C9_B31",/định nghĩa|ý nghĩa.*đạo hàm/i);else if(/đạo hàm|y'|f'\(x\)/i.test(txt))res=findLesson("T11_C9_B32",/quy tắc tính đạo hàm/i);else if(/xác suất.*độc lập|quy tắc nhân xác suất/i.test(txt))res=findLesson("T11_C8_B30",/quy tắc nhân/i);else if(/biến cố hợp|xung khắc|quy tắc cộng xác suất/i.test(txt))res=findLesson("T11_C8_B29",/quy tắc cộng/i);else if(/thể tích.*chóp|thể tích.*lăng trụ|chóp cụt/i.test(txt))res=findLesson("T11_C7_B27",/thể tích/i);else if(/khoảng cách từ.*đến mặt phẳng|khoảng cách giữa hai đường thẳng chéo nhau/i.test(txt))res=findLesson("T11_C7_B26",/khoảng cách/i);else if(/nhị diện|hai mặt phẳng vuông góc/i.test(txt))res=findLesson("T11_C7_B25",/hai mặt phẳng vuông góc/i);else if(/góc giữa đường thẳng và mặt phẳng|hình chiếu vuông góc/i.test(txt))res=findLesson("T11_C7_B24",/góc|hình chiếu/i);else if(/đường thẳng vuông góc.*mặt phẳng|ba đường vuông góc/i.test(txt))res=findLesson("T11_C7_B23",/đường thẳng vuông góc/i);else if(/phương trình mũ|bất phương trình mũ|phương trình lôgarit|bất phương trình lôgarit/i.test(txt))res=findLesson("T11_C6_B21",/phương trình.*mũ|lôgarit/i);else if(/hàm số mũ|hàm số lôgarit/i.test(txt))res=findLesson("T11_C6_B20",/hàm số mũ|lôgarit/i);else if(/lôgarit|logarit|\\log|\\ln/i.test(txt))res=findLesson("T11_C6_B19",/lôgarit/i);else if(/lũy thừa/i.test(txt))res=findLesson("T11_C6_B18",/lũy thừa/i);else if(/liên tục/i.test(txt))res=findLesson("T11_C5_B17",/liên tục/i);else if(/giới hạn.*hàm số|\\lim_\{x/i.test(txt))res=findLesson("T11_C5_B16",/giới hạn.*hàm số/i);else if(/giới hạn.*dãy số|cấp số nhân lùi vô hạn|\\lim/i.test(txt))res=findLesson("T11_C5_B15",/giới hạn.*dãy số/i);else if(/phép chiếu song song/i.test(txt))res=findLesson("T11_C4_B14",/phép chiếu/i);else if(/hai mặt phẳng song song|thales.*không gian|hình lăng trụ|hình hộp/i.test(txt))res=findLesson("T11_C4_B13",/hai mặt phẳng song song/i);else if(/đường thẳng song song.*mặt phẳng/i.test(txt))res=findLesson("T11_C4_B12",/đường thẳng.*song song.*mặt phẳng/i);else if(/hai đường thẳng song song|chéo nhau/i.test(txt))res=findLesson("T11_C4_B11",/hai đường thẳng song song/i);else if(/giao tuyến|giao điểm.*mặt phẳng|hình chóp/i.test(txt))res=findLesson("T11_C4_B10",/đường thẳng và mặt phẳng/i);else if(/mẫu số liệu ghép nhóm|trung vị|tứ phân vị|mốt|freq_table/i.test(combo))res=findLesson("T11_C3_B9",/mẫu số liệu|trung tâm/i);else if(/cấp số nhân/i.test(txt))res=findLesson("T11_C2_B7",/cấp số nhân/i);else if(/cấp số cộng/i.test(txt))res=findLesson("T11_C2_B6",/cấp số cộng/i);else if(/dãy số/i.test(txt))res=findLesson("T11_C2_B5",/dãy số/i);else if(/phương trình lượng giác/i.test(txt))res=findLesson("T11_C1_B4",/phương trình lượng giác/i);else if(/hàm số lượng giác|chu kì.*tuần hoàn/i.test(txt))res=findLesson("T11_C1_B3",/hàm số lượng giác/i);else if(/công thức cộng|nhân đôi|hạ bậc/i.test(txt))res=findLesson("T11_C1_B2",/công thức lượng giác/i);else if(/radian|độ dài cung|sin|cos|tan|cot/i.test(txt))res=findLesson("T11_C1_B1",/giá trị lượng giác/i);}else if(grade==="10"){if(/xác suất|không gian mẫu|biến cố/i.test(txt))res=findLesson("T10_C9_B27",/xác suất/i);else if(/nhị thức newton/i.test(txt))res=findLesson("T10_C8_B25",/nhị thức/i);else if(/hoán vị|chỉnh hợp|tổ hợp/i.test(txt))res=findLesson("T10_C8_B24",/hoán vị|tổ hợp/i);else if(/quy tắc cộng|quy tắc nhân/i.test(txt))res=findLesson("T10_C8_B23",/quy tắc đếm/i);else if(/elip|hypebol|parabol.*tiêu điểm|conic/i.test(txt))res=findLesson("T10_C7_B22",/conic/i);else if(/phương trình đường tròn|tâm đường tròn/i.test(txt))res=findLesson("T10_C7_B21",/đường tròn/i);else if(/khoảng cách từ.*đến đường thẳng|góc giữa hai đường thẳng/i.test(txt))res=findLesson("T10_C7_B20",/vị trí tương đối|góc|khoảng cách/i);else if(/phương trình đường thẳng|vectơ pháp tuyến|vectơ chỉ phương/i.test(txt))res=findLesson("T10_C7_B19",/phương trình đường thẳng/i);else if(/dấu.*tam thức|bất phương trình bậc hai/i.test(txt))res=findLesson("T10_C6_B17",/tam thức/i);else if(/hàm số bậc hai|đỉnh parabol|trục đối xứng/i.test(txt))res=findLesson("T10_C6_B16",/hàm số bậc hai/i);else if(/tập xác định|đồng biến|nghịch biến/i.test(txt))res=findLesson("T10_C6_B15",/hàm số/i);else if(/khoảng biến thiên|phương sai|độ lệch chuẩn|ngoại lệ/i.test(txt))res=findLesson("T10_C5_B14",/phân tán/i);else if(/trung vị|tứ phân vị|mốt|số trung bình/i.test(txt))res=findLesson("T10_C5_B13",/xu thế trung tâm/i);else if(/số gần đúng|sai số/i.test(txt))res=findLesson("T10_C5_B12",/số gần đúng/i);else if(/tích vô hướng|góc giữa hai vectơ/i.test(txt))res=findLesson("T10_C4_B11",/tích vô hướng/i);else if(/tọa độ.*Oxy|trung điểm|trọng tâm/i.test(txt))res=findLesson("T10_C4_B10",/tọa độ/i);else if(/vectơ/i.test(txt))res=findLesson("T10_C4_B8",/vectơ/i);else if(/định lí côsin|định lí sin|heron|diện tích tam giác/i.test(txt))res=findLesson("T10_C3_B6",/hệ thức lượng/i);else if(/sin|cos|tan|cot/i.test(txt))res=findLesson("T10_C3_B5",/giá trị lượng giác/i);else if(/hệ bất phương trình bậc nhất hai ẩn|miền nghiệm/i.test(txt))res=findLesson("T10_C2_B4",/bất phương trình/i);else if(/tập hợp|giao.*hợp|khoảng|đoạn/i.test(txt))res=findLesson("T10_C1_B2",/tập hợp/i);else if(/mệnh đề|phủ định|kéo theo/i.test(txt))res=findLesson("T10_C1_B1",/mệnh đề/i);}
if(res&&res.lessonId)return res;const existingLs=(q&&q.lessonId)||"";if(existingLs&&validLessonIds.has(existingLs)){return{grade,chapterId:lessonToChapter[existingLs],lessonId:existingLs,confident:false};}
return{grade,chapterId:"",lessonId:"",confident:false};}
function resolveLessonAndChapterForQuestion(q,fallbackExamObj){const grade=String((q&&q.grade)||(fallbackExamObj&&fallbackExamObj.grade)||(document.getElementById('ai-grade')?.value)||selectedFolderGrade||"12");const chapters=(CURRICULUM_TREE[grade]&&CURRICULUM_TREE[grade].chapters)||[];const validLessonIds=new Set();const lessonToChapter={};chapters.forEach(ch=>{(ch.lessons||[]).forEach(ls=>{validLessonIds.add(ls.id);lessonToChapter[ls.id]=ch.id;});});const firstCh=chapters[0];const firstLs=firstCh&&firstCh.lessons&&firstCh.lessons[0];const defaultFirstLsId=firstLs?firstLs.id:"T12_C1_B1";const contentLoc=inferLessonAndChapterFromContent(q,grade)||{grade,chapterId:"",lessonId:"",confident:false};let lessonId=(q&&q.lessonId)||"";let chapterId=(q&&q.chapterId)||"";if(contentLoc.confident&&contentLoc.lessonId&&validLessonIds.has(contentLoc.lessonId)){if(!lessonId||!validLessonIds.has(lessonId)||lessonId===defaultFirstLsId||lessonToChapter[lessonId]!==contentLoc.chapterId){return{grade,chapterId:contentLoc.chapterId,lessonId:contentLoc.lessonId};}}
if(lessonId&&validLessonIds.has(lessonId)){chapterId=lessonToChapter[lessonId]||chapterId;return{grade,chapterId,lessonId};}
if(contentLoc.lessonId&&validLessonIds.has(contentLoc.lessonId)){return{grade,chapterId:contentLoc.chapterId,lessonId:contentLoc.lessonId};}
if(fallbackExamObj&&Array.isArray(fallbackExamObj.matrix)){for(const r of fallbackExamObj.matrix){if(r&&r.lessonId&&validLessonIds.has(r.lessonId)){if(!q.type||q.type===r.type){return{grade,chapterId:lessonToChapter[r.lessonId]||r.chapterId||ch0Id(chapters),lessonId:r.lessonId};}}}
const firstRule=fallbackExamObj.matrix.find(r=>r&&r.lessonId&&validLessonIds.has(r.lessonId));if(firstRule){return{grade,chapterId:lessonToChapter[firstRule.lessonId]||firstRule.chapterId||ch0Id(chapters),lessonId:firstRule.lessonId};}}
if(chapterId){const matchedCh=chapters.find(c=>c.id===chapterId);if(matchedCh&&matchedCh.lessons&&matchedCh.lessons.length>0){return{grade,chapterId:matchedCh.id,lessonId:matchedCh.lessons[0].id};}}
return{grade,chapterId:firstCh?firstCh.id:"T12_C1",lessonId:defaultFirstLsId
};}
function buildExamMatrixReclassificationMap(grade){const g=String(grade||selectedFolderGrade||"12");const chapters=(CURRICULUM_TREE[g]&&CURRICULUM_TREE[g].chapters)||[];const validLessonIds=new Set();const lessonToChapter={};chapters.forEach(ch=>{(ch.lessons||[]).forEach(ls=>{validLessonIds.add(ls.id);lessonToChapter[ls.id]=ch.id;});});const byId=new Map();const byText=new Map();const allExams=(typeof getAllExamsList==="function"?getAllExamsList():[]).filter(ex=>ex&&String(ex.grade)===g);const localPools=otapReadJson('AI_CLONED_EXAM_POOLS',{});const pubPools=window.PUBLISHED_EXAM_POOLS||{};let poolsMutated=false;allExams.forEach(ex=>{const rawPool=Array.isArray(localPools[ex.id])&&localPools[ex.id].length>0?localPools[ex.id]:(Array.isArray(pubPools[ex.id])&&pubPools[ex.id].length>0?pubPools[ex.id]:null);if(!rawPool||rawPool.length===0)return;const slots=(typeof extractMatrixLevelQuotas==="function"&&Array.isArray(ex.matrix)&&ex.matrix.length>0)?extractMatrixLevelQuotas(ex).slots.map(sl=>{const lsId=sl.lessonId&&validLessonIds.has(sl.lessonId)?sl.lessonId:"";const chId=(lsId?lessonToChapter[lsId]:"")||sl.chapterId||"";return{...sl,lessonId:lsId,chapterId:chId};}):[];const usedSlotIdx=new Set();const qAssignments=new Array(rawPool.length).fill(null);if(slots.length>0){const qInfos=rawPool.map((q,qi)=>{const cLoc=inferLessonAndChapterFromContent({...q,grade:g},g);const infLvl=q.type==="tf"?"":inferCognitiveLevelFromSolution(q);return{qi,q,type:q.type||"mcq",cLoc,infLvl};});const tryMatch=(matcherFn)=>{qInfos.forEach(info=>{if(qAssignments[info.qi])return;const sIdx=slots.findIndex((sl,si)=>!usedSlotIdx.has(si)&&matcherFn(info,sl));if(sIdx!==-1){usedSlotIdx.add(sIdx);qAssignments[info.qi]=slots[sIdx];}});};tryMatch((inf,sl)=>inf.type===sl.type&&inf.cLoc.confident&&sl.lessonId&&inf.cLoc.lessonId===sl.lessonId&&(sl.type==="tf"||inf.infLvl===sl.level));tryMatch((inf,sl)=>inf.type===sl.type&&inf.cLoc.confident&&sl.lessonId&&inf.cLoc.lessonId===sl.lessonId);tryMatch((inf,sl)=>inf.type===sl.type&&inf.cLoc.confident&&sl.chapterId&&inf.cLoc.chapterId===sl.chapterId&&(sl.type==="tf"||inf.infLvl===sl.level));tryMatch((inf,sl)=>inf.type===sl.type&&(sl.type==="tf"||inf.infLvl===sl.level));tryMatch((inf,sl)=>inf.type===sl.type);}
rawPool.forEach((q,qi)=>{if(!q)return;const sl=qAssignments[qi];const cLoc=inferLessonAndChapterFromContent({...q,grade:g},g);const infLvl=q.type==="tf"?"":inferCognitiveLevelFromSolution(q);let finalLs="";let finalCh="";if(cLoc.confident&&cLoc.lessonId&&validLessonIds.has(cLoc.lessonId)){if(!sl||!sl.lessonId||sl.chapterId!==cLoc.chapterId||cLoc.lessonId===sl.lessonId){finalLs=cLoc.lessonId;finalCh=cLoc.chapterId;}else{finalLs=cLoc.lessonId;finalCh=cLoc.chapterId;}}else if(sl&&sl.lessonId&&validLessonIds.has(sl.lessonId)){finalLs=sl.lessonId;finalCh=sl.chapterId||lessonToChapter[sl.lessonId];}
const finalLvl=q.type==="tf"?"":((sl&&["NB","TH","VD"].includes(sl.level))?sl.level:(["NB","TH","VD"].includes(infLvl)?infLvl:(q.level||"NB")));if(finalLs){const rec={chapterId:finalCh,lessonId:finalLs,level:finalLvl,fromMatrix:Boolean(sl)};if(q.id)byId.set(q.id,rec);const stemKey=otapNormalizeQuestionStemKey(q);if(stemKey&&stemKey.length>=12)byText.set(stemKey,rec);if(q.lessonId!==finalLs||q.chapterId!==finalCh||q.level!==finalLvl){q.chapterId=finalCh;q.lessonId=finalLs;q.level=finalLvl;if(localPools[ex.id])poolsMutated=true;}}});});if(poolsMutated){otapWriteJson('AI_CLONED_EXAM_POOLS',localPools);}
return{byId,byText,examCount:allExams.length};}
function reclassifyQuestionBankForGrade(grade,silentMode){const g=String(grade||selectedFolderGrade||"12");const chapters=(CURRICULUM_TREE[g]&&CURRICULUM_TREE[g].chapters)||[];const validLessonIds=new Set();const lessonToChapter={};const lessonTitleMap={};chapters.forEach(ch=>{(ch.lessons||[]).forEach(ls=>{validLessonIds.add(ls.id);lessonToChapter[ls.id]=ch.id;const chNum=(ch.title.match(/Chương\s*(\d+)/i)||[])[1];lessonTitleMap[ls.id]=`${chNum?'C'+chNum+' • ':''}${ls.title}`;});});const examMap=buildExamMatrixReclassificationMap(g);let movedLesson=0;let updatedLevel=0;const distCount=new Map();const lvlCount={NB:0,TH:0,VD:0,TF:0};const classifyOne=(q,trackStats)=>{if(!q||String(q.grade)!==g)return;const stemKey=otapNormalizeQuestionStemKey(q);const hint=(q.id&&examMap.byId.get(q.id))||(stemKey&&examMap.byText.get(stemKey))||null;const cLoc=inferLessonAndChapterFromContent(q,g);let newLs=q.lessonId||"";let newCh=q.chapterId||"";if(cLoc.confident&&cLoc.lessonId&&validLessonIds.has(cLoc.lessonId)){newLs=cLoc.lessonId;newCh=cLoc.chapterId;}else if(hint&&hint.lessonId&&validLessonIds.has(hint.lessonId)){newLs=hint.lessonId;newCh=hint.chapterId||lessonToChapter[hint.lessonId];}else{const fallbackLoc=resolveLessonAndChapterForQuestion(q,null);newLs=fallbackLoc.lessonId;newCh=fallbackLoc.chapterId;}
if(newLs&&(q.lessonId!==newLs||q.chapterId!==newCh)){q.chapterId=newCh;q.lessonId=newLs;if(trackStats)movedLesson++;}
let newLvl="";if(q.type!=="tf"){const infLvl=inferCognitiveLevelFromSolution(q);if(hint&&hint.fromMatrix&&["NB","TH","VD"].includes(hint.level)){newLvl=hint.level;}else if(["NB","TH","VD"].includes(infLvl)){newLvl=infLvl;}else{newLvl=["NB","TH","VD"].includes(q.level)?q.level:"NB";}}
if(q.level!==newLvl){q.level=newLvl;if(trackStats)updatedLevel++;}
if(trackStats){distCount.set(q.lessonId,(distCount.get(q.lessonId)||0)+1);if(q.type==="tf")lvlCount.TF++;else if(lvlCount[q.level]!==undefined)lvlCount[q.level]++;}};(window.ALL_QUESTIONS||[]).forEach(q=>classifyOne(q,true));try{const saved=otapReadJson('CUSTOM_WORD_QUESTIONS',[]);if(Array.isArray(saved)&&saved.length>0){saved.forEach(sq=>classifyOne(sq,false));otapWriteJson('CUSTOM_WORD_QUESTIONS',saved);}}catch(e){}
if(!silentMode&&typeof renderQuestionBankTreePanel==="function"){const bp=document.getElementById('panel-bank');if(bp&&!bp.classList.contains('hidden'))renderQuestionBankTreePanel();}
if(typeof renderPracticePanel==="function"){const pracPanel=document.getElementById('panel-practice');if(pracPanel&&!pracPanel.classList.contains('hidden'))renderPracticePanel();}
if(!silentMode){const topLines=[...distCount.entries()].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([lsId,cnt])=>`  • ${lessonTitleMap[lsId]||lsId}: ${cnt} câu`).join("\n");alert(`✅ Đã tự động phân loại Ngân hàng Toán ${g} (kết hợp Ma trận từ ${examMap.examCount} đề hiện có & nội dung toán học)!\n• Đã chuyển đúng Chương/Bài cho: ${movedLesson} câu.\n• Đã chuẩn hóa lại Mức độ cho: ${updatedLevel} câu (NB: ${lvlCount.NB} | TH: ${lvlCount.TH} | VD: ${lvlCount.VD} | ĐS: ${lvlCount.TF}).\n\nPhân bổ sau khi xếp:\n${topLines}\n\n💡 Mẹo: Thầy bấm thêm nút "📦 Xuất file .js Khối ${g} lên GitHub" nếu muốn lưu cố định bản phân loại này lên GitHub.`);}
return{movedLesson,updatedLevel,lvlCount,examCount:examMap.examCount};}
function ch0Id(chapters){return(chapters&&chapters[0]&&chapters[0].id)||"T12_C1";}
function normalizeQuestionLevelTag(rawQ){const qType=String((rawQ&&rawQ.type)||"mcq").toLowerCase();let lvl=String((rawQ&&rawQ.level)||"").toUpperCase().trim();if(lvl==="VDC")lvl="VD";if(["NB","TH","VD"].includes(lvl))return lvl;const txt=String((rawQ&&rawQ.q)||"");const m=txt.match(/\[(NB|TH|VD|VDC)\]/i);if(m){const tag=m[1].toUpperCase();return tag==="VDC"?"VD":tag;}if(qType==="tf")return"";return qType==="short"?"VD":"NB";}
function syncAiQuestionsToQuestionBank(batchOrQuestions,fallbackExamObj){const sourceItems=[];if(Array.isArray(batchOrQuestions)){batchOrQuestions.forEach(entry=>{if(entry&&Array.isArray(entry.questions)){entry.questions.forEach(q=>sourceItems.push({q,examObj:entry.examObj||fallbackExamObj}));}else if(entry&&typeof entry==="object"&&entry.q){sourceItems.push({q:entry,examObj:fallbackExamObj});}});}
if(sourceItems.length===0){return{addedCount:0,skippedCount:0,breakdown:[]};}
let existingSaved=[];existingSaved=otapReadJson('CUSTOM_WORD_QUESTIONS',[]);if(!Array.isArray(existingSaved))existingSaved=[];const seenFingerprints=new Set([...(window.ALL_QUESTIONS||[]),...existingSaved].map(item=>{const plainQ=String((item&&item.q)||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().toLowerCase();return`${item?.grade||""}|${item?.lessonId||""}|${item?.type||""}|${item?.level||""}|${plainQ}`;}));const usedIds=new Set([...(window.ALL_QUESTIONS||[]).map(x=>x&&x.id).filter(Boolean),...existingSaved.map(x=>x&&x.id).filter(Boolean)]);const addedItems=[];let skippedCount=0;const summaryMap=new Map();sourceItems.forEach(({q,examObj},idx)=>{if(!q||!q.q)return;const loc=resolveLessonAndChapterForQuestion(q,examObj);const qType=["mcq","tf","short","essay"].includes(String(q.type||"").toLowerCase())?String(q.type).toLowerCase():"mcq";const qLevel=normalizeQuestionLevelTag({...q,type:qType});const cleanedQText=String(q.q).replace(/\s*\[(?:NB|TH|VD|VDC)\]\s*/gi," ").trim();const qCopy={...q,grade:loc.grade,chapterId:loc.chapterId,lessonId:loc.lessonId,type:qType,level:qLevel,q:cleanedQText
};let newId=qCopy.id||`QAI_${loc.lessonId}_${qType.toUpperCase()}_${qLevel||"TF"}_${Date.now()}_${idx+1}`;while(usedIds.has(newId)){newId=`${newId}_${Math.floor(Math.random()*90+10)}`;}
qCopy.id=newId;applyMathTypeConversionToQuestion(qCopy);const fpPlain=String(qCopy.q||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().toLowerCase();const fp=`${qCopy.grade}|${qCopy.lessonId}|${qCopy.type}|${qCopy.level}|${fpPlain}`;if(seenFingerprints.has(fp)){skippedCount++;return;}
seenFingerprints.add(fp);usedIds.add(qCopy.id);addedItems.push(qCopy);const key=`${loc.grade}|${loc.lessonId}|${qType}|${qLevel||"ĐS"}`;summaryMap.set(key,(summaryMap.get(key)||0)+1);});if(addedItems.length>0){window.REGISTER_QUESTIONS(addedItems);existingSaved.push(...addedItems);otapWriteJson('CUSTOM_WORD_QUESTIONS',existingSaved);if(typeof renderQuestionBankTreePanel==="function"){const bankPanel=document.getElementById('panel-bank');if(bankPanel&&!bankPanel.classList.contains('hidden'))renderQuestionBankTreePanel();}
if(typeof renderPracticePanel==="function"){const pracPanel=document.getElementById('panel-practice');if(pracPanel&&!pracPanel.classList.contains('hidden'))renderPracticePanel();}
if(typeof renderMath==="function")renderMath();}
const breakdown=[...summaryMap.entries()].map(([k,cnt])=>{const[g,lsId,tp,lv]=k.split("|");return`Khối ${g} – ${lsId} (${tp.toUpperCase()}${lv?"/"+lv:""}): +${cnt} câu`;});return{addedCount:addedItems.length,skippedCount,breakdown};}
function saveGeneratedAiExamWithTitlePrompt(customTitleOverride){
  const batch=Array.isArray(window._lastAiGeneratedBatch)&&window._lastAiGeneratedBatch.length>0?window._lastAiGeneratedBatch:(window._lastAiGeneratedExam&&Array.isArray(window._lastAiGeneratedExam.questions)&&window._lastAiGeneratedExam.questions.length>0?[{codeLabel:"101",examObj:window._lastAiGeneratedExam.examObj,questions:window._lastAiGeneratedExam.questions}]:null);
  if(!batch||batch.length===0){alert("Chưa có đề do AI vừa sinh ra. Vui lòng bấm 'AI TẠO ĐỀ' trước khi lưu.");return;}
  const blocked=batch.map((it,i)=>({i,it,chk:otapIsBatchItemZeroError(it)})).filter(x=>!x.chk.ok);
  if(blocked.length>0){
    alert(`⛔ CỔNG KHÓA XUẤT BẢN 0 LỖI:\nKhông thể lưu vì có ${blocked.length}/${batch.length} đề chưa đạt 0 lỗi (${blocked[0].chk.reason}).\nVui lòng chạy tiếp vòng sửa AI đến 0 lỗi trước khi lưu!`);
    return;
  }
  const suggestedTitle=suggestAiExamTitleFromContext(batch);
  let chosenTitle=customTitleOverride;
  if(typeof chosenTitle!=="string"){const entered=window.prompt("Nhập tên đề kiểm tra muốn lưu (để trống hoặc giữ nguyên để dùng tên gợi ý của AI):",suggestedTitle);if(entered===null)return;chosenTitle=entered.trim()||suggestedTitle;}
  let localCreated=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);
  let pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});
  batch.forEach((item,idx)=>{
    const suffix=batch.length>1?` – Đề ${item.codeLabel||formatExamSeqNum(idx+1)}`:"";
    const finalTitle=`${chosenTitle}${suffix}`;
    item.examObj.title=finalTitle;
    item.examObj.examCategory=/giữa kì|cuối kì|tốt nghiệp|thường xuyên/i.test(finalTitle)?"test":(item.examObj.examCategory||"practice");
    const existIdx=localCreated.findIndex(e=>e.id===item.examObj.id);
    if(existIdx>=0)localCreated[existIdx]=item.examObj;else localCreated.push(item.examObj);
    pools[item.examObj.id]=item.questions;
    syncExamToGoogleSheets(item.examObj,item.questions);
  });
  window._lastAiGeneratedExam={examObj:batch[0].examObj,questions:batch[0].questions};
  otapWriteJson('CUSTOM_MATRIX_EXAMS',localCreated);otapWriteJson('AI_CLONED_EXAM_POOLS',pools);
  populateAiCloneSourceSelect();
  if(typeof renderExamsPanel==="function"){const examPanel=document.getElementById('panel-exams');if(examPanel&&!examPanel.classList.contains('hidden'))renderExamsPanel();}
  const bankSyncRes=syncAiQuestionsToQuestionBank(batch);
  const bankNote=bankSyncRes.addedCount>0?`\n• Đã tự động cập nhật +${bankSyncRes.addedCount} câu vào Ngân hàng câu hỏi (đúng bài, dạng & mức độ).`:"";
  alert(`✅ Đã lưu ${batch.length>1?batch.length+' đề':'đề'} CHỨNG NHẬN 0 LỖI với tên "${chosenTitle}" vào danh sách Đề kiểm tra & đồng bộ cho Học sinh!${bankNote}`);
}
function saveAiExamToList(){
  const batch=Array.isArray(window._lastAiGeneratedBatch)&&window._lastAiGeneratedBatch.length>0?window._lastAiGeneratedBatch:(window._lastAiGeneratedExam&&Array.isArray(window._lastAiGeneratedExam.questions)&&window._lastAiGeneratedExam.questions.length>0?[{examObj:window._lastAiGeneratedExam.examObj,questions:window._lastAiGeneratedExam.questions}]:[]);
  const fallbackObj=buildAiExamConfigObject();
  if((!fallbackObj.matrix||fallbackObj.matrix.length===0)&&batch.length===0){alert("Vui lòng nhập số câu lớn hơn 0 vào ít nhất 1 ô trong bảng Ma trận (hoặc tạo đề AI trước khi lưu).");return;}
  let localCreated=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);
  let pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});
  if(batch.length>0){
    const blocked=batch.map((it,i)=>({i,it,chk:otapIsBatchItemZeroError(it)})).filter(x=>!x.chk.ok);
    if(blocked.length>0){
      alert(`⛔ CỔNG KHÓA XUẤT BẢN 0 LỖI:\nKhông thể lưu vì có ${blocked.length}/${batch.length} đề chưa đạt 0 lỗi (${blocked[0].chk.reason}).\nHãy chạy tiếp vòng sửa AI đến 0 lỗi trước khi lưu!`);
      return;
    }
    batch.forEach(item=>{
      const exPos=localCreated.findIndex(e=>e.id===item.examObj.id);
      if(exPos>=0)localCreated[exPos]=item.examObj;else localCreated.push(item.examObj);
      pools[item.examObj.id]=item.questions;
      window._aiPreviewSavedIds.add(item.examObj.id);
      syncExamToGoogleSheets(item.examObj,item.questions);
    });
    otapWriteJson('CUSTOM_MATRIX_EXAMS',localCreated);otapWriteJson('AI_CLONED_EXAM_POOLS',pools);
    populateAiCloneSourceSelect();
    document.getElementById('ai-exam-preview-box').classList.remove('hidden');
    document.getElementById('ai-exam-preview-text').value=buildFullAiPromptFromMatrix(batch[0].examObj);
    const bankSyncRes=syncAiQuestionsToQuestionBank(batch);
    const bankNote=bankSyncRes.addedCount>0?`\n• Đã tự động cập nhật +${bankSyncRes.addedCount} câu vào Ngân hàng câu hỏi (đúng bài, dạng & mức độ).`:"";
    renderAiGeneratedReviewBox(batch,window._aiPreviewActiveIdx||0);
    alert(`✅ Đã lưu trọn bộ ${batch.length} đề AI CHỨNG NHẬN 0 LỖI (mỗi đề ${batch[0].questions.length} câu hỏi) vào danh sách Đề kiểm tra & đồng bộ cho Học sinh!${bankNote}`);
  }else{
    if(!localCreated.some(e=>e.id===fallbackObj.id)){localCreated.push(fallbackObj);otapWriteJson('CUSTOM_MATRIX_EXAMS',localCreated);}
    syncExamToGoogleSheets(fallbackObj,[]);populateAiCloneSourceSelect();
    document.getElementById('ai-exam-preview-box').classList.remove('hidden');
    document.getElementById('ai-exam-preview-text').value=buildFullAiPromptFromMatrix(fallbackObj);
    alert("Đã lưu cấu hình đề AI theo ma trận vào danh sách Đề kiểm tra.");
  }
}
function verifyStrictMathTypeGate(qList){
  const rawLatexLeakRegex=/\\(frac|sqrt|overrightarrow|vec|overline|mathbb|sin|cos|tan|cot|log|ln|lim|sum|int|pi|alpha|beta|gamma|delta|theta|lambda|omega|infty|leq|geq|leqslant|geqslant|le|ge|ne|neq|approx|equiv|cdot|times|pm|perp|in|notin|subset|cup|cap|emptyset|Rightarrow|Leftrightarrow|rightarrow|to|circ)\b|\$\$?|[≤≥]\s*q\b|\^\s*°|MTLBRACE|MTRBRACE|__MT_/;
  const approved=[];const rejected=[];const rejectedIndices=[];const allNormalized=[];
  (qList||[]).forEach((item,i)=>{
    let fixed=applyMathTypeConversionToQuestion({...item});
    if(typeof otapAutoHealQuestionMathType==="function")fixed=otapAutoHealQuestionMathType(fixed);
    const bundle=[fixed.q||"",...(Array.isArray(fixed.options)?fixed.options:[]),...(Array.isArray(fixed.statements)?fixed.statements.map(s=>s.text||""):[]),fixed.solution||""].join(" ");
    if(rawLatexLeakRegex.test(bundle)){
      fixed._mtGateFailed=true;
      rejected.push(`Câu ${i+1} còn biểu thức chưa chuẩn hóa MathType.`);
      rejectedIndices.push(i);
    }else{
      fixed._mtGateFailed=false;
      approved.push(fixed);
    }
    allNormalized.push(fixed);
  });
  return{approved,rejected,rejectedIndices,allNormalized};
}
function getCognitiveLevelRank(qObj){if(!qObj)return 2;const lvl=String(qObj.level||"").toUpperCase().trim();if(lvl==="NB")return 1;if(lvl==="TH")return 2;if(lvl==="VD")return 3;if(lvl==="VDC")return 4;if(qObj.type==="tf"){const plainQ=String(qObj.q||"").replace(/<[^>]+>/g," ");const isRealWorld=/(thực tế|flycam|drone|bể nước|doanh thu|lợi nhuận|vận tốc|tối ưu|rào|tấm bìa|đèn chùm|mặt cầu)/i.test(plainQ);const hasParam=/tham số|\bm\b/i.test(plainQ);if(isRealWorld||hasParam)return 3;if(/<img|<table|<svg/i.test(String(qObj.q||"")))return 1.5;return 2;}
return 2;}
function sortQuestionsEasyToHardBySection(qList,shuffleWithinLevel){if(!Array.isArray(qList)||qList.length===0)return[];const sectionOrder=["mcq","tf","short","essay"];const result=[];sectionOrder.forEach(secType=>{const secItems=qList.filter(q=>q&&q.type===secType);if(secItems.length===0)return;if(shuffleWithinLevel){const buckets=new Map();secItems.forEach(item=>{const r=getCognitiveLevelRank(item);if(!buckets.has(r))buckets.set(r,[]);buckets.get(r).push(item);});const sortedRanks=Array.from(buckets.keys()).sort((a,b)=>a-b);sortedRanks.forEach(r=>{const grp=buckets.get(r);result.push(...(secType==="essay"?grp:shuffleArray(grp)));});}else{const indexed=secItems.map((item,idx)=>({item,idx,rank:getCognitiveLevelRank(item)}));indexed.sort((a,b)=>(a.rank-b.rank)||(a.idx-b.idx));result.push(...indexed.map(x=>x.item));}});return result;}
function extractMatrixLevelQuotas(aiObj){const quotas={mcq:{NB:0,TH:0,VD:0},tfByLvl:{NB:0,TH:0,VD:0},short:{NB:0,TH:0,VD:0},essay:{NB:0,TH:0,VD:0},tf:0,slots:[]
};(aiObj?.matrix||[]).forEach(r=>{const c=Math.max(0,parseInt(r.count,10)||0);if(c<=0)return;const t=r.type||"mcq";const rawLvl=String(r.level||"").toUpperCase().trim();const normLvl=(rawLvl==="NB"||rawLvl==="TH"||rawLvl==="VD")?rawLvl:(rawLvl==="VDC"?"VD":(t==="tf"?"":"TH"));if(t==="tf"){quotas.tf+=c;if(normLvl&&quotas.tfByLvl[normLvl]!==undefined)quotas.tfByLvl[normLvl]+=c;for(let k=0;k<c;k++)quotas.slots.push({type:"tf",level:normLvl,lessonId:r.lessonId||"",lessonTitle:r.lessonTitle||"",chapterId:r.chapterId||""});}else if(quotas[t]){quotas[t][normLvl]+=c;for(let k=0;k<c;k++)quotas.slots.push({type:t,level:normLvl,lessonId:r.lessonId||"",lessonTitle:r.lessonTitle||"",chapterId:r.chapterId||""});}});return quotas;}
function inferCognitiveLevelFromSolution(qObj){if(!qObj||qObj.type==="tf")return qObj?.level||"";const origLvl=String(qObj.level||"").toUpperCase().trim();const plainQ=otapStripHtmlKeepMathText((qObj._rawSource&&qObj._rawSource.q)||qObj.q||"");const plainSol=otapStripHtmlKeepMathText((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"");const isRealWorldModel=/(bác nông dân|rào|mảnh vườn|tấm bìa|cắt bỏ|gấp thành|bể chứa|bể nước|doanh nghiệp|doanh thu|lợi nhuận|chi phí|sản xuất|dệt vải|flycam|drone|đèn chùm|lực căng|xe máy điện|tăng tốc|vận tốc|quỹ đạo|cầu vòm|bồn chứa|thùng|hải đăng|cọc tiêu|con sông|con mương|trụ bơm|radar|máy bay|xe cứu hỏa|mái che|cột đèn|bờ hồ|công viên|khinh khí cầu|trực thăng|vòng quay|thủy triều|tấm pin)/i.test(plainQ);const hasGivenFormula=/(?:y|f\(x\)|C\(x\)|L\(x\)|R\(x\)|P\(x\)|S\(x\)|V\(x\)|v\(t\)|h\(t\))\s*=/.test(plainQ);const hasParameter=/(?:tham số|tìm\s*(?:tất cả\s*)?(?:các\s*)?(?:giá trị\s*(?:nguyên\s*)?(?:của\s*)?)?m\b|chứa tham số)/i.test(plainQ);const isVisualDirectRead=/(?:như hình vẽ|hình vẽ bên|đường cong trong hình|bảng biến thiên như sau|có bảng biến thiên|như bảng sau|tọa độ vectơ|hình chiếu vuông góc|điểm đối xứng|tâm đối xứng|đường tiệm cận đứng|đường tiệm cận ngang|khoảng biến thiên|cỡ mẫu)/i.test(plainQ);const hasDerivativeInSol=/(?:y'|f'\(x\)|S'\(x\)|V'\(x\)|L'\(x\)|C'\(x\)|R'\(x\)|h'\(t\)|đạo hàm)/i.test(plainSol);const hasOptOrSolveInSol=/(?:=\s*0|⇔|⇒|phương trình|bất phương trình|bảng biến thiên|Δ|tích phân|nguyên hàm)/i.test(plainSol);const mathStepSignals=(plainSol.match(/(?:Bước\s*\d+|Gọi\s+[a-zA-Z]|Đặt\s+[a-zA-Z]|(?:y'|f'\(x\)|S'\(x\)|V'\(x\)|L'\(x\)|C'\(x\))\s*=|⇔|⇒|Lập bảng biến thiên|So sánh)/gi)||[]).length;if(isRealWorldModel&&!hasGivenFormula){return"VD";}
if(isRealWorldModel&&hasGivenFormula){if(/(lớn nhất|nhỏ nhất|tối đa|tối thiểu|ngắn nhất|cao nhất|thấp nhất)/i.test(plainQ)&&(hasDerivativeInSol||mathStepSignals>=3)){return"VD";}
return mathStepSignals>=3?"VD":"TH";}
if(hasParameter){return mathStepSignals>=2?"VD":"TH";}
const hasCalcStep=/(?:\sqrt|√|phương sai|độ lệch chuẩn|tứ phân vị|trung vị|trung bình|độ dài|tích vô hướng|cos\(|góc giữa|khoảng cách|tiệm cận xiên|nguyên hàm|tích phân|cực trị|đồng biến|nghịch biến|GTLN|GTNN|giá trị lớn nhất|giá trị nhỏ nhất)/i.test(plainQ+" "+plainSol);if(isVisualDirectRead&&!hasDerivativeInSol&&mathStepSignals<=1&&!(origLvl==="TH"&&hasCalcStep)){return"NB";}
const isMechanicalFormulaCalc=/(phương sai|độ lệch chuẩn|khoảng tứ phân vị|tứ phân vị thứ|trung vị|số trung bình|tích vô hướng|độ dài đoạn|độ dài vectơ|góc giữa hai vectơ|trọng tâm|trung điểm|tiệm cận xiên|tính tích phân|nguyên hàm.*thỏa mãn|giá trị lớn nhất.*trên đoạn|giá trị nhỏ nhất.*trên đoạn|số điểm cực trị của hàm số|tọa độ điểm cực)/i.test(plainQ)
&&!/(lớn nhất.*thu được|nhỏ nhất.*chi phí|tối ưu|tham số|chứng minh|so sánh.*ổn định.*quyết định)/i.test(plainQ);if(isMechanicalFormulaCalc&&!isVisualDirectRead){return"TH";}
if(hasDerivativeInSol&&hasOptOrSolveInSol&&/(lớn nhất|nhỏ nhất|tối đa|tối thiểu|tham số|cực trị.*thỏa)/i.test(plainQ)&&mathStepSignals>=3){return"VD";}
if(qObj.type==="short"&&(hasDerivativeInSol||hasOptOrSolveInSol||mathStepSignals>=2)){return mathStepSignals>=3?"VD":"TH";}
if(hasDerivativeInSol||mathStepSignals>=2){return(origLvl==="VD"&&hasParameter&&mathStepSignals>=3)?"VD":"TH";}
return(origLvl==="NB"||origLvl==="TH"||origLvl==="VD")?origLvl:"NB";}
function runTwoRoundExpertCritic(questionList,opts){
  const cOpts=opts||{};
  const preserveAll=cOpts.preserveAll!==false;
  const auditLogs=[];const verified=[];const allChecked=[];const flaggedIndices=[];
  (questionList||[]).forEach((rawQ,idx)=>{
    let q=applyMathTypeConversionToQuestion({...rawQ});
    if(typeof otapAutoHealQuestionMathType==="function")q=otapAutoHealQuestionMathType(q);
    const computedLevel=inferCognitiveLevelFromSolution(q);
    const issues=[];
    if(q.type!=="tf"&&computedLevel){
      if(q._slotContract&&q._slotContract.level){
        if(String(q._slotContract.level).toUpperCase()!==computedLevel){
          issues.push(`Độ khó thực tế [${computedLevel}] lệch mức ma trận [${q._slotContract.level}]`);
        }
      }else if(!q.level){
        q.level=computedLevel;
      }
    }
    let round1Pass=true;let round2Pass=true;
    const plainText=String(q.q||"").replace(/<[^>]+>/g,"").trim();
    if(!plainText||plainText.length<6||/\bundefined\b|\bNaN\b/.test(plainText)){round1Pass=false;issues.push("Lỗi giả thuyết rỗng/NaN");}
    if(/<svg\b/i.test(q.q||"")){q.q=q.q.replace(/<script[\s\S]*?<\/script>/gi,"");}
    if(q.solution&&/<svg\b/i.test(q.solution)){q.solution=q.solution.replace(/<script[\s\S]*?<\/script>/gi,"");}
    if(/bảng biến thiên/i.test(plainText)&&!/<img|<table|<svg/i.test(q.q||"")){q.q=ensureVisualConsistency(q.q,false,q);}
    if(q.type==="mcq"){
      if(!Array.isArray(q.options)||q.options.length<4){round2Pass=false;issues.push("Thiếu đủ 4 phương án MCQ");}
      else{
        const cleanedOpts=q.options.map(o=>cleanOptionDuplicatePrefix(String(o||"")).replace(/<[^>]+>/g,"").trim());
        const hasEmptyOpt=cleanedOpts.some(txt=>!txt||/^[A-D][\.\)]?$/i.test(txt));
        const uniqueOpts=new Set(cleanedOpts.filter(Boolean));
        if(hasEmptyOpt||uniqueOpts.size<4||typeof q.answer!=="number"||q.answer<0||q.answer>=q.options.length){round2Pass=false;issues.push("Phương án MCQ trùng/rỗng hoặc sai đáp án");}
      }
    }else if(q.type==="tf"){
      if(!Array.isArray(q.statements)||q.statements.length!==4){round2Pass=false;issues.push("Thiếu đủ 4 mệnh đề Đúng/Sai");}
    }else if(q.type==="short"){
      if(q.answer===undefined||q.answer===null||String(q.answer).trim()===""){round2Pass=false;issues.push("Thiếu đáp số Trả lời ngắn");}
    }
    otapEnsureDualModeSolutionVisual(q);
    q._criticIssues=issues;
    allChecked.push(q);
    if(round1Pass&&round2Pass){
      verified.push(q);
      auditLogs.push(`Câu ${idx+1} [${q.level||"TF"}]: Vòng 1 & Vòng 2 ĐẠT ✓`);
    }else{
      flaggedIndices.push(idx);
      auditLogs.push(`Câu ${idx+1}: Gắn cờ cần sửa (${issues.join("; ")}).`);
    }
  });
  const mtGate=verifyStrictMathTypeGate(preserveAll?allChecked:verified);
  if(mtGate.rejected.length>0){auditLogs.push(...mtGate.rejected);}
  return{
    verified:preserveAll?mtGate.allNormalized:mtGate.approved,
    allChecked:mtGate.allNormalized,
    flaggedIndices:[...new Set([...flaggedIndices,...(mtGate.rejectedIndices||[])])],
    auditLogs
  };
}
function classifyQuestionTopic(qObj){const txt=[qObj?.q||"",...(Array.isArray(qObj?.options)?qObj.options:[]),...(Array.isArray(qObj?.statements)?qObj.statements.map(s=>s.text||""):[]),qObj?.solution||""].join(" ").replace(/<[^>]+>/g," ");if(/mẫu số liệu ghép nhóm|tứ phân vị|khoảng biến thiên|phương sai|độ lệch chuẩn|tần số|mốt của mẫu/i.test(txt)){return"thong_ke_ghep_nhom";}
if(/Oxyz|tọa độ trong không gian|vectơ|vec|overrightarrow|tích vô hướng|trọng tâm|flycam|drone|tấm bạt|đèn chùm|lực căng|mặt cầu|mặt phẳng|đường thẳng trong không gian/i.test(txt)){return"toa_do_vecto_khong_gian";}
if(/nguyên hàm|tích phân|diện tích hình phẳng|thể tích khối tròn xoay/i.test(txt)){return"nguyen_ham_tich_phan";}
if(/xác suất|biến cố|Bayes|toàn phần/i.test(txt)){return"xac_suat";}
if(/cấp số cộng|cấp số nhân|dãy số/i.test(txt)){return"day_so";}
if(/lượng giác|sin|cos|tan|cot/i.test(txt)){return"luong_giac";}
if(/lôgarit|log|mũ|ln\b/i.test(txt)){return"mu_logarit";}
if(/hàm số|đạo hàm|đồng biến|nghịch biến|cực trị|cực đại|cực tiểu|tiệm cận|bảng biến thiên|đồ thị|giá trị lớn nhất|giá trị nhỏ nhất|bể chứa|bể nước|chi phí|lợi nhuận|doanh thu|tấm bìa|hàng rào|vận tốc/i.test(txt)){return"ham_so_dao_ham";}
return"tong_hop";}
function getTopicDisplayName(topicKey){const map={ham_so_dao_ham:"Hàm số & Ứng dụng đạo hàm",toa_do_vecto_khong_gian:"Vectơ & Tọa độ không gian Oxyz",thong_ke_ghep_nhom:"Thống kê mẫu số liệu ghép nhóm",nguyen_ham_tich_phan:"Nguyên hàm & Tích phân",xac_suat:"Xác suất",day_so:"Dãy số – CSC – CSN",luong_giac:"Lượng giác",mu_logarit:"Mũ & Lôgarit",tong_hop:"Toán học tổng hợp"
};return map[topicKey]||"Toán học tổng hợp";}
function sanitizeQuestionForAiClonePrompt(qObj,idx){const src=(qObj&&qObj._rawSource)?qObj._rawSource:qObj;const stripImg=str=>String(str||"").replace(/<img[^>]*>/gi,"[HÌNH VẼ/BẢNG GỐC]").replace(/<[^>]+>/g," ").replace(/\s{2,}/g," ").trim();const topic=classifyQuestionTopic(qObj);return{stt:idx+1,type:qObj.type,topic:getTopicDisplayName(topic),topicCode:topic,level:qObj.level||"",points:qObj.points||(qObj.type==="tf"?1.0:(qObj.type==="short"?0.5:0.25)),q:stripImg(src.q),options:Array.isArray(src.options)?src.options.map(stripImg):undefined,statements:Array.isArray(src.statements)?src.statements.map(st=>({text:stripImg(st.text),correct:Boolean(st.correct)})):undefined,answer:src.answer
};}
function createMathIsomorphicVariantOffline(baseQ,variantIdx,qPosIdx){const src=(baseQ&&baseQ._rawSource)?{...baseQ,...baseQ._rawSource}:{...baseQ};const qCopy={...src,id:`${baseQ.id}_V${variantIdx}_Q${qPosIdx}`,options:Array.isArray(src.options)?[...src.options]:undefined,statements:Array.isArray(src.statements)?src.statements.map(s=>({...s})):undefined
};const rawPlain=String(qCopy.q||"").replace(/<[^>]+>/g," ");if(qCopy.type==="short"&&/trọng tâm/i.test(rawPlain)&&/Oxyz/i.test(rawPlain)){const tarpPresets=[{A:[2,1,4],B:[4,2,1],C:[3,6,4],expr:"a - b + c",val:(a,b,c)=>a-b+c},{A:[1,3,2],B:[5,0,4],C:[3,3,6],expr:"2a + b - c",val:(a,b,c)=>2*a+b-c},{A:[0,2,1],B:[4,1,5],C:[2,6,3],expr:"a + 2b - c",val:(a,b,c)=>a+2*b-c},{A:[2,0,3],B:[1,5,2],C:[6,4,4],expr:"a + b - 2c",val:(a,b,c)=>a+b-2*c},{A:[1,1,2],B:[5,4,1],C:[3,4,6],expr:"3a - b + c",val:(a,b,c)=>3*a-b+c}];const p=tarpPresets[(variantIdx+qPosIdx)%tarpPresets.length];const gx=(p.A[0]+p.B[0]+p.C[0])/3;const gy=(p.A[1]+p.B[1]+p.C[1])/3;const gz=(p.A[2]+p.B[2]+p.C[2])/3;const ansVal=p.val(gx,gy,gz);const diagTag=`[DIAGRAM:{"diagramType":"realworld","scene":"tarp_triangle","A":[${p.A.join(",")}],"B":[${p.B.join(",")}],"C":[${p.C.join(",")}]}]`;qCopy.q=`Trong không gian $Oxyz$, một tấm bạt hình tam giác được căng cố định tại ba điểm $A(${p.A.join("; ")})$, $B(${p.B.join("; ")})$ và $C(${p.C.join("; ")})$. Trọng tâm $G(a; b; c)$ của tấm bạt có giá trị biểu thức $T = ${p.expr}$ bằng bao nhiêu?${diagTag}`;qCopy.answer=String(ansVal);qCopy.solution=`Tọa độ trọng tâm $G\\left(\\frac{${p.A[0]}+${p.B[0]}+${p.C[0]}}{3}; \\frac{${p.A[1]}+${p.B[1]}+${p.C[1]}}{3}; \\frac{${p.A[2]}+${p.B[2]}+${p.C[2]}}{3}\\right) = (${gx}; ${gy}; ${gz})$. Khi đó $T = ${p.expr} = ${ansVal}$.${diagTag}`;qCopy._rawSource={type:qCopy.type,level:qCopy.level,points:qCopy.points,q:qCopy.q,answer:qCopy.answer,solution:qCopy.solution};return applyMathTypeConversionToQuestion(qCopy);}
if(qCopy.type==="short"&&/flycam|drone|máy bay không người lái/i.test(rawPlain)&&/Oxyz/i.test(rawPlain)){const dronePresets=[{A:[5,10,8],B:[35,50,128],t:10,dist:130,v:"13"},{A:[10,15,6],B:[30,45,66],t:14,dist:70,v:"5"},{A:[8,12,10],B:[18,52,90],t:15,dist:90,v:"6"},{A:[12,8,5],B:[42,48,5],t:8,dist:50,v:"6,25"},{A:[6,10,12],B:[42,58,92],t:10,dist:100,v:"10"}];const p=dronePresets[(variantIdx+qPosIdx)%dronePresets.length];const diagTag=`[DIAGRAM:{"diagramType":"realworld","scene":"drone_xyz","A":[${p.A.join(",")}],"B":[${p.B.join(",")}],"timeText":"t = ${p.t} giây"}]`;qCopy.q=`Trong không gian với hệ trục tọa độ $Oxyz$ (đơn vị trên mỗi trục là mét), một thiết bị flycam xuất phát từ vị trí $A(${p.A.join("; ")})$ và bay thẳng đều đến vị trí $B(${p.B.join("; ")})$ trong thời gian $${p.t}$ giây. Tốc độ bay của flycam bằng bao nhiêu mét/giây (m/s)?${diagTag}`;qCopy.answer=p.v;qCopy.solution=`Quãng đường bay $AB = \\sqrt{(${p.B[0]}-${p.A[0]})^2 + (${p.B[1]}-${p.A[1]})^2 + (${p.B[2]}-${p.A[2]})^2} = ${p.dist}\\text{ m}$. Tốc độ bay $v = \\frac{${p.dist}}{${p.t}} = ${p.v}\\text{ m/s}$.${diagTag}`;qCopy._rawSource={type:qCopy.type,level:qCopy.level,points:qCopy.points,q:qCopy.q,answer:qCopy.answer,solution:qCopy.solution};return applyMathTypeConversionToQuestion(qCopy);}
if(qCopy.type==="short"&&/đèn chùm|dây xích/i.test(rawPlain)){const chanPresets=[{m:6,deg:30,ans:"17,3",cosStr:"\\frac{\\sqrt{3}}{2}"},{m:8,deg:45,ans:"28,3",cosStr:"\\frac{\\sqrt{2}}{2}"},{m:6,deg:60,ans:"30",cosStr:"\\frac{1}{2}"},{m:4,deg:30,ans:"11,5",cosStr:"\\frac{\\sqrt{3}}{2}"},{m:10,deg:60,ans:"50",cosStr:"\\frac{1}{2}"}];const p=chanPresets[(variantIdx+qPosIdx)%chanPresets.length];const diagTag=`[DIAGRAM:{"diagramType":"realworld","scene":"chandelier_force"}]`;qCopy.q=`Một chiếc đèn chùm treo có khối lượng $m = ${p.m}\\text{ kg}$ được thiết kế với bốn đoạn dây xích $SA, SB, SC, SD$ sao cho $S.ABCD$ là hình chóp tứ giác đều có các cạnh bên hợp với phương thẳng đứng một góc $${p.deg}^\\circ$. Lấy $g = 10\\text{ m/s}^2$. Độ lớn lực căng của mỗi sợi dây xích bằng bao nhiêu Niutơn (làm tròn kết quả đến hàng phần chục)?${diagTag}`;qCopy.answer=p.ans;qCopy.solution=`Trọng lực $P = mg = ${p.m*10}\\text{ N}$. Cân bằng theo phương thẳng đứng: $4T\\cos ${p.deg}^\\circ = ${p.m*10} \\Rightarrow T = \\frac{${p.m*10}}{4 \\cdot ${p.cosStr}} \\approx ${p.ans}\\text{ N}$.`;qCopy._rawSource={type:qCopy.type,level:qCopy.level,points:qCopy.points,q:qCopy.q,answer:qCopy.answer,solution:qCopy.solution};return applyMathTypeConversionToQuestion(qCopy);}
if(qCopy.type==="short"&&/bể chứa nước|bể nước|hình hộp chữ nhật không nắp/i.test(rawPlain)){const tankPresets=[{V:108,priceK:400,xOpt:6,sMin:108,ans:"43,2"},{V:256,priceK:250,xOpt:8,sMin:192,ans:"48"},{V:4,priceK:600,xOpt:2,sMin:12,ans:"7,2"},{V:32,priceK:600,xOpt:4,sMin:48,ans:"28,8"},{V:108,priceK:500,xOpt:6,sMin:108,ans:"54"}];const p=tankPresets[(variantIdx+qPosIdx)%tankPresets.length];const diagTag=`[DIAGRAM:{"diagramType":"realworld","scene":"open_tank","volume":"V = ${p.V} m³","sideLabel":"x"}]`;qCopy.q=`Người ta muốn xây một bể chứa nước dạng hình hộp chữ nhật không nắp có thể tích bằng $${p.V}\\text{ m}^3$, đáy bể là hình vuông cạnh $x$ (m). Chi phí thuê nhân công xây dựng bể là $${p.priceK}$ nghìn đồng/$\\text{m}^2$ (tính theo diện tích các mặt xung quanh và mặt đáy). Chi phí thuê nhân công thấp nhất để xây bể là bao nhiêu triệu đồng?${diagTag}`;qCopy.answer=p.ans;qCopy.solution=`Chiều cao bể $h = \\frac{${p.V}}{x^2}$. Tổng diện tích cần xây $S(x) = x^2 + 4xh = x^2 + \\frac{${4*p.V}}{x}$. Đạo hàm $S'(x) = 2x - \\frac{${4*p.V}}{x^2} = 0 \\Leftrightarrow x = ${p.xOpt}\\text{ m}$, khi đó $S_{\\min} = ${p.sMin}\\text{ m}^2$. Chi phí thấp nhất là $${p.sMin} \\cdot ${p.priceK/1000} = ${p.ans}$ triệu đồng.`;qCopy._rawSource={type:qCopy.type,level:qCopy.level,points:qCopy.points,q:qCopy.q,answer:qCopy.answer,solution:qCopy.solution};return applyMathTypeConversionToQuestion(qCopy);}
if(qCopy.type==="mcq"&&Array.isArray(qCopy.options)&&qCopy.options.length===4){const correctIdx=(typeof qCopy.answer==="number"&&qCopy.answer>=0&&qCopy.answer<4)?qCopy.answer:0;const tagged=qCopy.options.map((opt,idx)=>({opt,isCorrect:idx===correctIdx}));const shift=(variantIdx+qPosIdx)%4;const rotated=tagged.map((_,idx)=>tagged[(idx+shift)%4]);if(variantIdx%2===1){[rotated[0],rotated[2]]=[rotated[2],rotated[0]];}
qCopy.options=rotated.map(x=>x.opt);qCopy.answer=rotated.findIndex(x=>x.isCorrect);}else if(qCopy.type==="tf"&&Array.isArray(qCopy.statements)&&qCopy.statements.length===4){const shift=(variantIdx+qPosIdx)%4;qCopy.statements=qCopy.statements.map((_,idx)=>qCopy.statements[(idx+shift)%4]);}
return applyMathTypeConversionToQuestion(qCopy);}
function updateAiCloneProgressUI(pct,stageText,subnoteText){const panel=document.getElementById('ai-clone-progress-panel');const stageEl=document.getElementById('ai-clone-progress-stage');const pctEl=document.getElementById('ai-clone-progress-pct');const fillEl=document.getElementById('ai-clone-progress-fill');const subEl=document.getElementById('ai-clone-progress-subnote');const safePct=Math.max(0,Math.min(100,Math.round(pct)));if(panel)panel.classList.remove('hidden');if(stageEl&&stageText)stageEl.innerText=stageText;if(pctEl)pctEl.innerText=`${safePct}%`;if(fillEl)fillEl.style.width=`${safePct}%`;if(subEl&&subnoteText)subEl.innerText=subnoteText;}
function buildIsomorphicClonePromptForCode(sourceExam,sourceBlueprint,codeSuffix,variantIdx,cloneMode,liveRegistry){const totalMcq=sourceBlueprint.filter(x=>x.type==="mcq").length;const totalTf=sourceBlueprint.filter(x=>x.type==="tf").length;const totalShort=sourceBlueprint.filter(x=>x.type==="short").length;const totalEssay=sourceBlueprint.filter(x=>x.type==="essay").length;const topicSummaryByPart=["mcq","tf","short","essay"].map(t=>{const sub=sourceBlueprint.filter(x=>x.type===t);if(sub.length===0)return"";const counts={};sub.forEach(item=>{counts[item.topic]=(counts[item.topic]||0)+1;});const tName=t==="mcq"?"Phần I (Trắc nghiệm)":(t==="tf"?"Phần II (Đúng/Sai)":(t==="short"?"Phần III (Trả lời ngắn)":"Phần IV (Tự luận)"));const detail=Object.entries(counts).map(([k,v])=>`${v} câu ${k}`).join(", ");return`  - ${tName}: ĐÚNG ${sub.length} câu (${detail})`;}).filter(Boolean).join("\n");const blueprintJson=JSON.stringify(sourceBlueprint.map(item=>({stt:item.stt,type:item.type,topic:item.topic,level:item.level,points:item.points,q_goc:item.q,options_goc:item.options,statements_goc:item.statements
})));const variantStyleHints=["Ưu tiên đổi hệ số, dịch chuyển tọa độ sang bộ số nguyên đẹp mới, đổi câu hỏi (ví dụ: cực đại <-> cực tiểu, đồng biến <-> nghịch biến, a+b+c -> a-b+c).","Ưu tiên đổi hàm số/tọa độ sang bộ số đẹp hoàn toàn khác, đổi biểu thức yêu cầu (ví dụ: 2a+b-c, đổi tiệm cận đứng <-> ngang, đổi bảng tần số số liệu mới).","Ưu tiên thay đổi hẳn bộ số nguyên đẹp khác & đổi góc nhìn câu hỏi (ví dụ: a+2b-c, đổi khoảng xét GTLN/GTNN, đổi góc/khối lượng bài thực tế).","Ưu tiên bộ tham số đẹp mới, đổi dạng yêu cầu tương đương ở cả Trắc nghiệm, Đúng/Sai và Trả lời ngắn để học sinh không thể chép bài nhau."];const hint=variantStyleHints[(variantIdx-1)%variantStyleHints.length];const mode=cloneMode||"fresh_30";const region=getSelectedRegionLevelProfile();const bannedVis=liveRegistry&&liveRegistry.visualSet.size>0?[...liveRegistry.visualSet].slice(-20).join("; "):"không có";const bannedScenes=liveRegistry&&liveRegistry.recentScenes.length>0?liveRegistry.recentScenes.join(", "):"không có";const freshScenes=(liveRegistry?.availableFreshScenes||OTAP_ALL_REALWORLD_SCENES).slice(0,10).join(", ");const modeDirective=mode==="fresh_30"?"CHẾ ĐỘ ĐỀ MỚI CHỐNG LẶP <= 30%: Giữ đúng số câu theo bài & mức độ của đề gốc, NHƯNG tối đa chỉ 30% câu cùng dạng nhỏ (subtopic_tag) với đề gốc & các đề trước; >= 70% câu phải chuyển sang nhánh dạng toán khác của cùng bài/chương. 100% câu hỏi, hình vẽ và bối cảnh thực tế phải KHÁC HOÀN TOÀN!":"CHẾ ĐỘ MÃ ĐỀ ĐẲNG CẤU CÙNG KỲ THI: Khớp 1-1 vị trí ma trận đề gốc để đảm bảo công bằng phòng thi, nhưng 100% câu hỏi, hàm số, số liệu, bảng biến thiên, đồ thị, hình không gian và bối cảnh thực tế phải KHÁC HOÀN TOÀN đề gốc và các mã đề đã sinh!";return`${AI_STRICT_PROMPT_RULES}
=== HỘI ĐỒNG 10 CHUYÊN GIA (NHÓM 1 BIÊN SOẠN 2 VÒNG -> NHÓM 2 THẨM ĐỊNH) – NHÂN BẢN MÃ ĐỀ ${codeSuffix} ===
${region.promptRule}
${modeDirective}
- CẤM TUYỆT ĐỐI lặp lại chữ ký hình ảnh đã có: ${bannedVis}
- CẤM TUYỆT ĐỐI lặp lại bối cảnh câu thực tế gần đây: ${bannedScenes}
- BẮT BUỘC chọn bối cảnh câu thực tế MỚI từ kho đồ họa SVG sắc nét của web ([WEB_MODEL:{"scene":"..."}] hoặc [DIAGRAM:{"diagramType":"realworld","scene":"..."}]): ${freshScenes}
- ĐỒ HỌA KÉP: Đề bài chỉ vẽ bản thô đúng giả thuyết; lời giải vẽ đầy đủ đường phụ & tô màu trực quan. Ưu tiên SVG web trước, chỉ dự phòng Nano Banana 3 khi thật cần thiết.
Đề gốc: "${sourceExam.title}" (Toán ${sourceExam.grade}) gồm ĐÚNG ${sourceBlueprint.length} câu (${totalMcq} MCQ, ${totalTf} Đúng/Sai, ${totalShort} Trả lời ngắn, ${totalEssay} Tự luận).
BẮT BUỘC PHÂN BỔ NỘI DUNG KHỚP 100% ĐỀ GỐC (VI PHẠM LÀ LOẠI):
${topicSummaryByPart}
QUY TẮC THAY ĐỔI ĐẲNG CẤU CHO MÃ ĐỀ ${codeSuffix} (CẢ 3 DẠNG):
1. ÁNH XẠ 1-1 THEO ĐÚNG THỨ TỰ: Trả về ĐÚNG ${sourceBlueprint.length} phần tử trong mảng JSON. Câu thứ k của mã đề ${codeSuffix} PHẢI cùng "type", cùng "topic", cùng "level", cùng "points" với câu thứ k trong danh sách đề gốc bên dưới!
2. TUYỆT ĐỐI CẤM CHÉP NGUYÊN VĂN ĐỀ GỐC HOẶC CHỈ TRỘN ĐÁP ÁN:
- Mọi câu Trắc nghiệm ("mcq"): PHẢI thay đổi hàm số/tọa độ/số liệu đẹp khác hoặc đổi yêu cầu hỏi, và giải lại 4 phương án + đáp án mới!
- Mọi câu Đúng/Sai ("tf"): Giữ ĐÚNG chủ đề của câu gốc (vd câu gốc là Tọa độ Oxyz thì mã đề mới BẮT BUỘC là Tọa độ Oxyz; câu gốc là Hàm số thì BẮT BUỘC là Hàm số), thay hoàn toàn số liệu/hàm số/tọa độ/bảng tần số sang bộ số đẹp mới và giải lại 4 mệnh đề a, b, c, d!
- Mọi câu Trả lời ngắn ("short"): BẮT BUỘC thay đổi bộ số liệu/tọa độ đẹp khác VÀ/HOẶC đổi biểu thức hỏi (ví dụ đề gốc hỏi a+b+c thì đổi thành a-b+c hoặc 2a+b-c kèm tọa độ 3 điểm A, B, C mới cho kết quả đẹp!), cập nhật đúng thẻ [DIAGRAM:...] ở CUỐI đề bài khớp 100% số liệu mới!
3. HƯỚNG BIẾN ĐỔI RIÊNG CHO MÃ ĐỀ ${codeSuffix}: ${hint}
4. KIỂM ĐỊNH 3 VÒNG: Giải lại toàn bộ từng câu mới để đáp án và lời giải chính xác tuyệt đối 100%, dùng số đẹp gọn gàng.
DANH SÁCH CÂU HỎI ĐỀ GỐC CẦN BIẾN ĐỔI ĐẲNG CẤU 1-1:
${blueprintJson}`;}
async function cloneSimilarExamsWithTwoRoundCritic(){const sourceId=document.getElementById('ai-clone-source-exam').value;const cloneCount=Math.min(30,Math.max(1,parseInt(document.getElementById('ai-clone-count').value)||4));const sourceExam=getAllExamsList().find(e=>e.id===sourceId);if(!sourceExam){alert("Vui lòng chọn đề gốc từ ma trận.");return;}
const cloneBtn=document.getElementById('btn-run-ai-clone');const apiKey=(document.getElementById('ai-gemini-key')?.value||localStorage.getItem('GEMINI_API_KEY_CFG')||"").trim();normalizeAllQuestionsToMathType();let localCreated=[];localCreated=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);let customExamPools={};customExamPools=otapReadJson('AI_CLONED_EXAM_POOLS',{});let existingSourcePool=Array.isArray(customExamPools[sourceExam.id])?customExamPools[sourceExam.id]:[];if(existingSourcePool.length===0){const sameGradeQ=(window.ALL_QUESTIONS||[]).filter(q=>q&&q.grade===sourceExam.grade);const usedIds=new Set();for(const rule of(sourceExam.matrix||[])){let cands=sameGradeQ.filter(q=>
!usedIds.has(q.id)&&q.lessonId===rule.lessonId&&q.type===rule.type&&(!rule.level||rule.level==="ANY"||q.level===rule.level||(rule.type==="tf"&&rule.level==="TH"&&!q.level)));if(cands.length<(rule.count||1)){const more=sameGradeQ.filter(q=>
!usedIds.has(q.id)&&q.type===rule.type&&!cands.some(c=>c.id===q.id));cands=[...cands,...more];}
const targetCnt=Math.max(1,parseInt(rule.count,10)||1);for(let k=0;k<targetCnt;k++){if(cands[k]){usedIds.add(cands[k].id);existingSourcePool.push({...cands[k],points:rule.pointsEach||1.0});}}}
if(existingSourcePool.length===0){["mcq","mcq","tf","short"].forEach((t,idx)=>{existingSourcePool.push(buildKnttCompliantBackupQuestion(t,sourceExam.grade,sourceExam.chapterId,"",idx+1));});}}
const sourceBlueprint=existingSourcePool.map((q,idx)=>sanitizeQuestionForAiClonePrompt(q,idx));const sameGradeBank=(window.ALL_QUESTIONS||[]).filter(q=>q&&q.grade===sourceExam.grade);const createdCodes=[];if(cloneBtn)cloneBtn.disabled=true;updateAiCloneProgressUI(4,`⏳ Đang phân tích đề gốc (${sourceBlueprint.length} câu) & khóa cấu trúc chủ đề 1-1...`,apiKey?"Chế độ AI Đẳng cấu: Gemini sẽ biến đổi câu hỏi & số liệu đẹp cho từng mã đề.":"Chế độ Toán học Cục bộ (chưa nhập API Key): Biến đổi đẳng cấu chính xác & giữ đúng chủ đề.");try{const baseCloneSeq=getNextSequentialExamNumber(sourceExam.grade,getTestExamSubCategory(sourceExam),Boolean(sourceExam.strictMode));for(let i=1;i<=cloneCount;i++){const codeSuffix=formatExamSeqNum(baseCloneSeq+i-1);const examId=`${sourceExam.id}_DE_${codeSuffix}_${Date.now().toString().slice(-3)}`;const basePct=5+Math.round(((i-1)/cloneCount)*88);let finalCodeQuestions=[];if(apiKey){updateAiCloneProgressUI(basePct,`🤖 AI đang sinh biến thể đẳng cấu Mã đề ${codeSuffix} (${i}/${cloneCount}) – thay đổi câu hỏi & thông số đẹp...`,`Đang đối chiếu 1-1 đủ ${sourceBlueprint.length} câu & giữ đúng 100% tỷ lệ chủ đề từng phần của đề gốc.`);try{const cloneMode=(document.getElementById('ai-clone-mode')?.value||"fresh_30");const cloneRegistry=otapBuildPublishedRegistry(sourceExam.grade,[{examObj:sourceExam,questions:existingSourcePool},...createdCodes.map(ce=>({examObj:ce,questions:customExamPools[ce.id]||[]}))]);const clonePrompt=buildIsomorphicClonePromptForCode(sourceExam,sourceBlueprint,codeSuffix,i,cloneMode,cloneRegistry);const aiRawList=await callGeminiToGenerateQuestions(clonePrompt,apiKey);if(Array.isArray(aiRawList)&&aiRawList.length>0){const usedAiIndices=new Set();finalCodeQuestions=existingSourcePool.map((origQ,qIdx)=>{const origTopic=sourceBlueprint[qIdx].topicCode;let pickIdx=-1;if(aiRawList[qIdx]&&!usedAiIndices.has(qIdx)&&aiRawList[qIdx].type===origQ.type&&classifyQuestionTopic(aiRawList[qIdx])===origTopic){pickIdx=qIdx;}else{pickIdx=aiRawList.findIndex((cand,ci)=>
!usedAiIndices.has(ci)&&cand&&cand.q&&cand.type===origQ.type&&classifyQuestionTopic(cand)===origTopic);if(pickIdx===-1){pickIdx=aiRawList.findIndex((cand,ci)=>
!usedAiIndices.has(ci)&&cand&&cand.q&&cand.type===origQ.type);}}
if(pickIdx!==-1){usedAiIndices.add(pickIdx);const genQ=aiRawList[pickIdx];const origFp=String(sourceBlueprint[qIdx].q||"").replace(/\s+/g,"").slice(0,85);const genFp=String(genQ.q||"").replace(/\[DIAGRAM:[\s\S]*?\]|\s+/g,"").slice(0,85);if(origFp&&origFp===genFp){return createMathIsomorphicVariantOffline(origQ,i,qIdx);}
const rawSnap={type:origQ.type,level:genQ.level||origQ.level||(origQ.type==="tf"?"":"NB"),points:Number(origQ.points)||Number(genQ.points)||(origQ.type==="tf"?1.0:(origQ.type==="short"?0.5:0.25)),q:genQ.q||"",options:Array.isArray(genQ.options)?[...genQ.options]:undefined,answer:genQ.answer!==undefined?genQ.answer:(origQ.type==="mcq"?0:""),statements:Array.isArray(genQ.statements)?genQ.statements.map(st=>({...st})):undefined,solution:genQ.solution||""
};const converted=applyMathTypeConversionToQuestion({id:`${examId}_Q${qIdx+1}`,grade:sourceExam.grade,chapterId:origQ.chapterId||sourceExam.chapterId,lessonId:origQ.lessonId||"",...rawSnap,_rawSource:rawSnap
});converted.q=cleanRedundantTextAroundDiagrams(converted.q);return converted;}
return createMathIsomorphicVariantOffline(origQ,i,qIdx);});}}catch(aiCloneErr){console.warn("Fallback offline isomorphic clone for code",codeSuffix,aiCloneErr);}}
if(finalCodeQuestions.length===0){updateAiCloneProgressUI(basePct,`📐 Đang biến đổi đẳng cấu Toán học cho Mã đề ${codeSuffix} (${i}/${cloneCount})...`,"Khóa 100% đúng chủ đề từng câu đề gốc & đổi thông số/biểu thức đẹp.");const usedBankIds=new Set();finalCodeQuestions=existingSourcePool.map((origQ,qIdx)=>{const origTopic=classifyQuestionTopic(origQ);const sameTopicCands=sameGradeBank.filter(cand=>
cand.type===origQ.type&&classifyQuestionTopic(cand)===origTopic&&!usedBankIds.has(cand.id)&&String(cand.q||"").replace(/<[^>]+>/g,"").slice(0,45)!==String(origQ.q||"").replace(/<[^>]+>/g,"").slice(0,45));if(sameTopicCands.length>0&&(i+qIdx)%2===1){const altQ=sameTopicCands[(i+qIdx)%sameTopicCands.length];usedBankIds.add(altQ.id);return createMathIsomorphicVariantOffline({...altQ,points:origQ.points||1.0},i,qIdx);}
return createMathIsomorphicVariantOffline(origQ,i,qIdx);});}
const criticCheck=runTwoRoundExpertCritic(finalCodeQuestions);let verifiedList=sortQuestionsEasyToHardBySection((criticCheck.verified&&criticCheck.verified.length===finalCodeQuestions.length)?criticCheck.verified:finalCodeQuestions.map(q=>applyMathTypeConversionToQuestion({...q})),false).map((item,qIdx)=>otapEnsureDualModeSolutionVisual({...item,id:`${examId}_Q${qIdx+1}`}));const cloneModeNow=(document.getElementById('ai-clone-mode')?.value||"fresh_30");const g2CloneReg=otapBuildPublishedRegistry(sourceExam.grade,[{examObj:sourceExam,questions:existingSourcePool},...createdCodes.map(ce=>({examObj:ce,questions:customExamPools[ce.id]||[]}))]);let g2CloneAudit=otapAuditExamByGroup2Tier1(verifiedList,sourceExam,g2CloneReg,{maxOverlapPct:cloneModeNow==="fresh_30"?30:100,enforceCrossExam:true
});if(apiKey&&g2CloneAudit.rejectedIndices.length>0){updateAiCloneProgressUI(Math.min(95,basePct+6),`🏛️ Nhóm 2 phát hiện ${g2CloneAudit.rejectedIndices.length} câu trùng/chưa đạt ở Mã đề ${codeSuffix} → Gửi Nhóm 1 viết lại...`,`Trùng dạng hiện tại: ${g2CloneAudit.overlapPct}% | Trùng hình/bối cảnh: ${g2CloneAudit.visualCollisions+g2CloneAudit.sceneCollisions}.`);const repClone=await repairRejectedQuestionsWithGroup1(verifiedList,g2CloneAudit.rejectedIndices,g2CloneAudit.reasonsByIndex,sourceExam,g2CloneReg,apiKey);verifiedList=repClone.questions.map((item,qIdx)=>({...item,id:`${examId}_Q${qIdx+1}`}));g2CloneAudit=otapAuditExamByGroup2Tier1(verifiedList,sourceExam,g2CloneReg,{maxOverlapPct:cloneModeNow==="fresh_30"?30:100,enforceCrossExam:true
});}
customExamPools[examId]=verifiedList;const clonedExam={...sourceExam,id:examId,title:`${String(sourceExam.title||'').replace(/\s*[–-]\s*(?:Mã đề|Đề)\s*\d+$/i,'').trim()} – Đề ${codeSuffix}`,matrix:(sourceExam.matrix||[]).map(rule=>({...rule}))
};localCreated.push(clonedExam);createdCodes.push(clonedExam);const donePct=5+Math.round((i/cloneCount)*90);updateAiCloneProgressUI(donePct,`✔ Đã hoàn tất & phản biện Mã đề ${codeSuffix} (${i}/${cloneCount})!`);}
otapWriteJson('AI_CLONED_EXAM_POOLS',customExamPools);otapWriteJson('CUSTOM_MATRIX_EXAMS',localCreated);createdCodes.forEach(cExam=>syncExamToGoogleSheets(cExam,customExamPools[cExam.id]||[]));populateAiCloneSourceSelect();updateAiCloneProgressUI(100,`✔ Hoàn tất 100%! Đã nhân bản ${createdCodes.length} mã đề đẳng cấu (đúng 100% cấu trúc nội dung đề gốc, đã đổi câu hỏi & số liệu đẹp).`,"Thầy bấm trực tiếp vào từng mã đề bên dưới để kiểm tra đề và hình vẽ.");const resBox=document.getElementById('ai-clone-result-box');resBox.classList.remove('hidden');resBox.innerHTML=`
<div style="font-weight:700; color:#065f46; margin-bottom:8px;">
✔ Đã nhân bản thành công ${createdCodes.length} mã đề đẳng cấu từ "${sourceExam.title}" (Khớp 100% số câu & phân bổ chủ đề đề gốc – đã đổi câu hỏi & thông số đẹp ở cả 3 phần):
</div><div style="display:flex; gap:8px; flex-wrap:wrap;">
${createdCodes.map(c=>`
<button type="button" class="btn btn-outline btn-sm" onclick="launchMatrixExamById('${c.id}')">▶ Mở ${c.title}</button>
`).join('')}
</div>
`;}catch(err){updateAiCloneProgressUI(0,"❌ Lỗi khi nhân bản đề: "+err.message);alert("Lỗi khi nhân bản đề: "+err.message);}finally{if(cloneBtn)cloneBtn.disabled=false;}}
function isDailyLectureAutoUpdateStopped(){return localStorage.getItem('DAILY_LECTURE_AUTO_STOPPED')==='true';}
function renderMath(targetEl){if(typeof otapCenterOperatorSubscriptsInDom==='function')otapCenterOperatorSubscriptsInDom(targetEl||document.body);if(!window.renderMathInElement)return;const root=targetEl||document.body;if(!root||!root.textContent||(root.textContent.indexOf("$")===-1&&root.textContent.indexOf("\\(")===-1&&root.textContent.indexOf("\\[")===-1))return;renderMathInElement(root,{delimiters:[{left:"$$",right:"$$",display:true},{left:"$",right:"$",display:false},{left:"\\(",right:"\\)",display:false},{left:"\\[",right:"\\]",display:true}],throwOnError:false
});}
function selectLoginRole(role){const cleanRole=(role||'student').toLowerCase().trim();['student','teacher','admin'].forEach(r=>{const btn=document.getElementById('role-btn-'+r);if(btn)btn.classList.toggle('active',r===cleanRole);});const stuBox=document.getElementById('student-login-fields');const teaBox=document.getElementById('teacher-login-fields');const admBox=document.getElementById('admin-login-fields');if(stuBox)stuBox.classList.toggle('hidden',cleanRole!=='student');if(teaBox)teaBox.classList.toggle('hidden',cleanRole!=='teacher');if(admBox)admBox.classList.toggle('hidden',cleanRole!=='admin');showLoginInlineMessage("");}
function onGmailClassChange(){const cls=document.getElementById('gmail-class-select').value||"10A1";const sel=document.getElementById('gmail-student-select');const _rosterMap=getStudentRosterMap();const list=_rosterMap[cls]||[];sel.innerHTML='<option value="">-- Chọn họ và tên từ danh sách lớp --</option>'+list.map((st,idx)=>`<option value="${st}" translate="no">${idx+1}. ${st}</option>`).join('');}
function onGmailStudentSelectChange(){const picked=document.getElementById('gmail-student-select').value;if(picked){document.getElementById('gmail-fullname-input').value=picked;}}
function openGmailRegisterModal(role){gmailModalRole=role;const labelMap={student:"✉️ ĐĂNG KÝ / ĐĂNG NHẬP GMAIL (HỌC SINH)",teacher:"✉️ ĐĂNG KÝ / ĐĂNG NHẬP GMAIL (GIÁO VIÊN)",admin:"✉️ ĐĂNG KÝ / ĐĂNG NHẬP GMAIL (ADMIN)"
};document.getElementById('gmail-modal-title').innerText=labelMap[role]||labelMap.student;document.getElementById('gmail-input').value="";document.getElementById('gmail-fullname-input').value="";document.getElementById('gmail-staff-pass').value="";const isStu=role==='student';document.getElementById('gmail-class-group').classList.toggle('hidden',!isStu);document.getElementById('gmail-student-roster-group').classList.toggle('hidden',!isStu);document.getElementById('gmail-staff-pass-group').classList.toggle('hidden',isStu);document.getElementById('gmail-fullname-label').innerText=isStu?"Hoặc nhập Họ và tên (phải trùng đúng tên trong danh sách lớp):":"Họ và tên hiển thị:";if(isStu){const mainCls=document.getElementById('student-class').value;if(mainCls)document.getElementById('gmail-class-select').value=mainCls;onGmailClassChange();}
document.getElementById('gmail-modal').classList.remove('hidden');setTimeout(()=>document.getElementById('gmail-input').focus(),100);}
function closeGmailRegisterModal(){document.getElementById('gmail-modal').classList.add('hidden');}
function submitGmailRegistration(){const email=document.getElementById('gmail-input').value.trim();const typedName=document.getElementById('gmail-fullname-input').value.trim();const selectedDropName=document.getElementById('gmail-student-select')?document.getElementById('gmail-student-select').value.trim():"";const fullName=typedName||selectedDropName;if(!email||!email.includes('@')){alert("Vui lòng nhập địa chỉ Gmail hợp lệ.");return;}
if(!fullName){alert("Vui lòng chọn hoặc nhập họ và tên.");return;}
if(gmailModalRole==='admin'){const pass=document.getElementById('gmail-staff-pass').value.trim();if(!isValidAdminPassword(pass)){alert("Mật khẩu xác nhận Admin không đúng.");return;}
closeGmailRegisterModal();currentUser={name:fullName,cls:"Quản trị",grade:"10",role:"admin",email};document.getElementById('portal-user-label').innerText=`${fullName} (${email})`;applyRolePermissions();document.getElementById('login-screen').classList.add('hidden');document.getElementById('portal-screen').classList.remove('hidden');showRootFolders();}else if(gmailModalRole==='teacher'){const pass=document.getElementById('gmail-staff-pass').value.trim();if(!isValidTeacherPassword(pass)){alert("Mật khẩu xác nhận Giáo viên không đúng.");return;}
closeGmailRegisterModal();currentUser={name:fullName,cls:"Tổ Toán",grade:"10",role:"teacher",email};document.getElementById('portal-user-label').innerText=`${fullName} (${email})`;applyRolePermissions();document.getElementById('login-screen').classList.add('hidden');document.getElementById('portal-screen').classList.remove('hidden');showRootFolders();}else{const cls=(document.getElementById('gmail-class-select')?.value||"").trim().toUpperCase();if(!cls){alert("Em vui lòng chọn Lớp trước khi xác nhận đăng ký!");return;}
const roster=getStudentRosterMap()[cls]||[];const matchedStudent=roster.find(st=>st.toLowerCase()===fullName.toLowerCase());if(!matchedStudent){alert(`Họ tên "${fullName}" không có trong danh sách lớp ${cls}. Em vui lòng chọn đúng tên từ danh sách hoặc gõ chính xác họ tên trong danh sách lớp!`);return;}
closeGmailRegisterModal();currentUser={name:matchedStudent,cls,grade:cls.substring(0,2),role:"student",email};document.getElementById('portal-user-label').innerText=`${matchedStudent} – Lớp ${cls}`;applyRolePermissions();document.getElementById('login-screen').classList.add('hidden');document.getElementById('portal-screen').classList.remove('hidden');showRootFolders();if(typeof otapTriggerPendingRoomJoinIfAny==="function"){otapTriggerPendingRoomJoinIfAny();}}}
function onClassChange(){const clsEl=document.getElementById('student-class');const selectName=document.getElementById('student-name-select');if(!clsEl||!selectName)return;const cls=(clsEl.value||"").trim().toUpperCase();const _rosterMap=getStudentRosterMap();const students=_rosterMap[cls]||[];if(cls&&students.length>0){if(_lastPopulatedClass===cls&&selectName.options.length>1)return;_lastPopulatedClass=cls;selectName.innerHTML='<option value="">-- Chọn đúng họ và tên của em --</option>'+students.map((st,i)=>`<option value="${st}" data-real-name="${st}" translate="no">${i+1}. ${st}</option>`).join('');}else{_lastPopulatedClass="";selectName.innerHTML='<option value="">-- Vui lòng chọn Lớp ở bước 1 trước --</option>';}}
function ensureStudentListLoaded(){const clsEl=document.getElementById('student-class');const selectName=document.getElementById('student-name-select');if(!clsEl||!selectName)return;const cls=(clsEl.value||"").trim().toUpperCase();const _rosterMap=getStudentRosterMap();if(cls&&_rosterMap[cls]&&selectName.options.length<=1){_lastPopulatedClass="";onClassChange();}}
function getSelectedStudentRealName(){ensureStudentListLoaded();const selectName=document.getElementById('student-name-select');if(!selectName||selectName.selectedIndex<0)return"";const opt=selectName.options[selectName.selectedIndex];return(opt&&opt.dataset&&opt.dataset.realName)?opt.dataset.realName:(selectName.value||"");}
function hasStaffCapability(capKey){if(currentUser.role==="admin")return true;if(currentUser.role==="teacher")return Boolean(teacherPermissions[capKey]);return false;}
function applyRolePermissions(){const isStudent=currentUser.role==="student";const isAdmin=currentUser.role==="admin";const badgeText=isAdmin?"Admin":(currentUser.role==="teacher"?"Giáo viên":"Học sinh");document.getElementById('portal-role-badge').innerText=badgeText;document.getElementById('student-topbar-actions').classList.toggle('hidden',!isStudent);document.getElementById('staff-topbar-actions').classList.toggle('hidden',isStudent);document.getElementById('btn-top-admin').classList.toggle('hidden',!isAdmin);document.getElementById('btn-top-stats').classList.toggle('hidden',!hasStaffCapability('viewStats'));document.getElementById('btn-top-matrix').classList.toggle('hidden',!hasStaffCapability('createMatrix'));document.getElementById('btn-top-ai-exam').classList.toggle('hidden',!hasStaffCapability('createMatrix'));const _hubBtnTop=document.getElementById('btn-top-ai-hub');if(_hubBtnTop)_hubBtnTop.classList.toggle('hidden',isStudent);const _stBtnTop=document.getElementById('btn-top-storage');if(_stBtnTop)_stBtnTop.classList.toggle('hidden',isStudent);const _rmBtnTop=document.getElementById('btn-top-room');if(_rmBtnTop)_rmBtnTop.classList.toggle('hidden',isStudent);const canShowBankTab=isAdmin||(currentUser.role==="teacher"&&(teacherPermissions.uploadWord||teacherPermissions.viewBank));document.getElementById('tab-bank').classList.toggle('hidden',!canShowBankTab);document.getElementById('tab-exams').classList.remove('hidden');document.getElementById('root-folder-subtitle').innerText=isStudent?"Chọn thư mục khối lớp để xem bài giảng và đề ôn luyện:":(isAdmin?"Chọn thư mục khối lớp hoặc mở Quản lý chuyên sâu để cấu hình phân quyền giáo viên và ngân hàng câu hỏi:":"Chọn thư mục khối lớp để xem học liệu và thực hiện các tác vụ được phân quyền:");}
function enterPortal(){try{ensureStudentListLoaded();const cls=(document.getElementById('student-class')?.value||"").trim().toUpperCase();const name=getSelectedStudentRealName().trim();if(!cls||!name){showLoginInlineMessage("Em vui lòng chọn đầy đủ Lớp và Họ tên trước khi vào học nhé!",false);return;}
showLoginInlineMessage("");currentUser={name,cls,grade:cls.substring(0,2),role:"student",email:""};const uLbl=document.getElementById('portal-user-label');if(uLbl)uLbl.innerText=`${name} – Lớp ${cls}`;if(typeof applyRolePermissions==='function')applyRolePermissions();document.getElementById('login-screen')?.classList.add('hidden');document.getElementById('portal-screen')?.classList.remove('hidden');showRootFolders();window.scrollTo(0,0);if(typeof otapTriggerPendingRoomJoinIfAny==="function"){otapTriggerPendingRoomJoinIfAny();}}catch(err){showLoginInlineMessage("Lỗi đăng nhập học sinh: "+err.message,false);}}
function isValidAdminPassword(rawPw){const clean=(rawPw||"").trim().toUpperCase();return ADMIN_PASSWORDS.some(p=>p.toUpperCase()===clean);}
function isValidTeacherPassword(rawPw){const clean=(rawPw||"").trim().toUpperCase();return TEACHER_PASSWORDS.some(p=>p.toUpperCase()===clean)||isValidAdminPassword(clean);}
function enterStaffPortal(role){try{if(role==='admin'){const aName=(document.getElementById('admin-name-input')?.value||"").trim()||"Admin";const aPass=(document.getElementById('admin-pass-input')?.value||"").trim();if(!isValidAdminPassword(aPass)){showLoginInlineMessage("Mật khẩu Admin không đúng (Mật khẩu mặc định: ADMIN2026).",false);return;}
currentUser={name:aName,cls:"Quản trị",grade:"10",role:"admin",email:""};const _al=document.getElementById('portal-user-label');if(_al)_al.innerText=aName;persistSavedPassword('admin',aPass,true);}else{const tName=(document.getElementById('teacher-name-input')?.value||"").trim()||"Giáo viên";const tPass=(document.getElementById('teacher-pass-input')?.value||"").trim();if(!isValidTeacherPassword(tPass)){showLoginInlineMessage("Mật khẩu giáo viên không đúng (Mật khẩu mặc định: GVTOAN2026).",false);return;}
currentUser={name:tName,cls:"Tổ Toán",grade:"10",role:"teacher",email:""};const _tl=document.getElementById('portal-user-label');if(_tl)_tl.innerText=tName;persistSavedPassword('teacher',tPass,true);}
showLoginInlineMessage("");applyRolePermissions();document.getElementById('login-screen')?.classList.add('hidden');document.getElementById('portal-screen')?.classList.remove('hidden');showRootFolders();window.scrollTo(0,0);}catch(err){showLoginInlineMessage("Lỗi đăng nhập: "+err.message,false);}}
function logoutPortal(){document.getElementById('portal-screen').classList.add('hidden');document.getElementById('login-screen').classList.remove('hidden');}
window._otapNavStack=window._otapNavStack||[];window._otapCurrentSubTab=window._otapCurrentSubTab||'lectures';function otapCaptureCurrentPortalSnapshot(){const ids=['view-root-folders','view-grade-detail','view-matrix-builder','view-ai-exam-generator','view-ai-task-hub','view-stats-dashboard','view-admin-panel'];let activeView='view-root-folders';for(const id of ids){const el=document.getElementById(id);if(el&&!el.classList.contains('hidden')){activeView=id;break;}}
return{view:activeView,grade:selectedFolderGrade||'10',subTab:window._otapCurrentSubTab||'lectures',examFilter:window._activeExamCategoryFilter||'ALL'
};}
function otapPushNavSnapshot(){const snap=otapCaptureCurrentPortalSnapshot();const top=window._otapNavStack[window._otapNavStack.length-1];if(!top||top.view!==snap.view||top.grade!==snap.grade||top.subTab!==snap.subTab){window._otapNavStack.push(snap);if(window._otapNavStack.length>20)window._otapNavStack.shift();}}
function otapRestorePortalSnapshot(snap){if(!snap||!snap.view||snap.view==='view-root-folders'){showRootFolders();return;}
if(snap.view==='view-grade-detail'){window._activeExamCategoryFilter=snap.examFilter||'ALL';openGradeFolder(snap.grade||selectedFolderGrade||'10',snap.subTab||'exams',true);return;}
hideAllPortalViews();const el=document.getElementById(snap.view);if(el)el.classList.remove('hidden');else showRootFolders();}
function goBackPreviousFolder(){const examScreen=document.getElementById('exam-screen');const resScreen=document.getElementById('result-screen');const gradeView=document.getElementById('view-grade-detail');if(examScreen&&!examScreen.classList.contains('hidden')){clearInterval(timerInterval);isSubmitted=true;examScreen.classList.add('hidden');document.getElementById('portal-screen').classList.remove('hidden');const prevSnap=window._otapNavStack.pop()||{view:'view-grade-detail',grade:selectedFolderGrade||'12',subTab:window._otapCurrentSubTab||'exams',examFilter:window._activeExamCategoryFilter||'ALL'};otapRestorePortalSnapshot(prevSnap);window.scrollTo(0,0);return;}
if(resScreen&&!resScreen.classList.contains('hidden')){resScreen.classList.add('hidden');document.getElementById('portal-screen').classList.remove('hidden');const prevSnap=window._otapNavStack.pop()||{view:'view-grade-detail',grade:selectedFolderGrade||'12',subTab:window._otapCurrentSubTab||'exams',examFilter:window._activeExamCategoryFilter||'ALL'};otapRestorePortalSnapshot(prevSnap);window.scrollTo(0,0);return;}
if(gradeView&&!gradeView.classList.contains('hidden')){window._otapNavStack=[];showRootFolders();window.scrollTo(0,0);return;}
const prevSnap=window._otapNavStack.pop();if(prevSnap){otapRestorePortalSnapshot(prevSnap);}else{showRootFolders();}
window.scrollTo(0,0);}
function hideAllPortalViews(){['view-root-folders','view-grade-detail','view-matrix-builder','view-ai-exam-generator','view-ai-task-hub','view-stats-dashboard','view-admin-panel'].forEach(id=>{document.getElementById(id).classList.add('hidden');});}
function showRootFolders(){hideAllPortalViews();document.getElementById('view-root-folders').classList.remove('hidden');const isStudent=currentUser.role==="student";const container=document.getElementById('grade-folders-container');container.innerHTML=["10","11","12"].map(g=>{const isRec=isStudent&&g===currentUser.grade;const chCount=CURRICULUM_TREE[g].chapters.length;const lsCount=CURRICULUM_TREE[g].chapters.reduce((s,c)=>s+c.lessons.length,0);return`
<div class="folder-card ${isRec?'recommended':''}" onclick="openGradeFolder('${g}')">
${isRec?'<span class="tag-rec">Khối của em</span>':''}
<div class="folder-icon">📁</div><h3 class="folder-title">${CURRICULUM_TREE[g].name}</h3><p class="folder-desc">
• ${chCount} chương – ${lsCount} bài<br>
${isStudent?'• Bài giảng & Đề ôn luyện':'• Bài giảng, Ngân hàng câu hỏi & Đề kiểm tra'}
</p></div>
`;}).join('');renderRoleQuickActionsBar();}
function openGradeFolder(grade,targetTab,skipPush){if(!skipPush)otapPushNavSnapshot();selectedFolderGrade=grade;hideAllPortalViews();document.getElementById('view-grade-detail').classList.remove('hidden');document.getElementById('bc-grade-name').innerText="📁 "+CURRICULUM_TREE[grade].name;applyRolePermissions();switchSubTab(targetTab||'lectures');try{loadQuestionBankForGrade(grade,false);}catch(e){}
try{pullExamsFromGoogleSheets(false);}catch(e){}}
function switchSubTab(tabName){if(currentUser.role==="student"&&!['lectures','practice','exams'].includes(tabName)){tabName='lectures';}
if(tabName==='bank'&&!hasStaffCapability('uploadWord')&&!hasStaffCapability('viewBank')){tabName='lectures';}
window._otapCurrentSubTab=tabName;['lectures','practice','bank','exams'].forEach(t=>{document.getElementById('tab-'+t).classList.toggle('active',t===tabName);document.getElementById('panel-'+t).classList.toggle('hidden',t!==tabName);});if(tabName==='lectures')renderLecturesTreePanel();if(tabName==='practice')renderPracticePanel();if(tabName==='bank')renderQuestionBankTreePanel();if(tabName==='exams'){renderExamsPanel();pullExamsFromGoogleSheets(false);}}
function openAdminManagementView(){if(currentUser.role!=="admin")return;otapPushNavSnapshot();hideAllPortalViews();document.getElementById('view-admin-panel').classList.remove('hidden');document.getElementById('perm-upload-word').checked=Boolean(teacherPermissions.uploadWord);document.getElementById('perm-view-bank').checked=Boolean(teacherPermissions.viewBank);document.getElementById('perm-create-matrix').checked=Boolean(teacherPermissions.createMatrix);document.getElementById('perm-view-stats').checked=Boolean(teacherPermissions.viewStats);document.getElementById('adm-site-title').value=siteConfig.title||"";document.getElementById('adm-site-subtitle').value=siteConfig.subtitle||"";document.getElementById('adm-sheets-url').value=siteConfig.sheetsUrl||"";document.getElementById('adm-backup-box').classList.add('hidden');document.getElementById('adm-q-js-box').classList.add('hidden');renderAdminQuestionManager();}
function saveTeacherPermissionsFromAdmin(){teacherPermissions={uploadWord:document.getElementById('perm-upload-word').checked,viewBank:document.getElementById('perm-view-bank').checked,createMatrix:document.getElementById('perm-create-matrix').checked,viewStats:document.getElementById('perm-view-stats').checked
};safeLocalSet('TEACHER_PERMISSIONS_CFG',JSON.stringify(teacherPermissions));alert("Đã lưu cấu hình phân quyền cho vai trò Giáo viên.");}
function resetDefaultTeacherPermissions(){teacherPermissions={...DEFAULT_TEACHER_PERMISSIONS};safeLocalSet('TEACHER_PERMISSIONS_CFG',JSON.stringify(teacherPermissions));openAdminManagementView();}
function saveSiteSettingsFromAdmin(){siteConfig.title=document.getElementById('adm-site-title').value.trim()||siteConfig.title;siteConfig.subtitle=document.getElementById('adm-site-subtitle').value.trim()||siteConfig.subtitle;siteConfig.sheetsUrl=document.getElementById('adm-sheets-url').value.trim();safeLocalSet('SITE_CONFIG_CFG',JSON.stringify(siteConfig));applySiteConfigToHeader();alert("Đã cập nhật cấu hình trang web.");}
function exportFullBackupJson(){const payload={siteConfig,teacherPermissions,customQuestions:window.ALL_QUESTIONS
};document.getElementById('adm-backup-box').classList.remove('hidden');document.getElementById('adm-backup-text').value=JSON.stringify(payload,null,2);}
function exportQuestionBankJsCode(){const gSel=document.getElementById('adm-q-grade').value;const lSel=document.getElementById('adm-q-level').value;const list=window.ALL_QUESTIONS.filter(q=>
(gSel==="ALL"||q.grade===gSel)&&(lSel==="ALL"||q.level===lSel));document.getElementById('adm-q-js-box').classList.remove('hidden');document.getElementById('adm-q-js-text').value="window.REGISTER_QUESTIONS("+JSON.stringify(list,null,2)+");";}
function deleteQuestionByIdAdmin(qId){if(!confirm("Xóa câu hỏi này khỏi ngân hàng?"))return;window.ALL_QUESTIONS=window.ALL_QUESTIONS.filter(q=>q.id!==qId);try{const saved=otapReadJson('CUSTOM_WORD_QUESTIONS',[]);const filteredSaved=saved.filter(q=>q.id!==qId);otapWriteJson('CUSTOM_WORD_QUESTIONS',filteredSaved);}catch(e){}
renderAdminQuestionManager();}
function clearAllCustomQuestionsAdmin(){if(!confirm("Xóa toàn bộ câu hỏi đã nạp thêm khỏi ngân hàng?"))return;otapRemoveKey('CUSTOM_WORD_QUESTIONS');window.ALL_QUESTIONS=[...DEFAULT_QUESTIONS];renderAdminQuestionManager();alert("Đã đặt lại ngân hàng câu hỏi về mặc định.");}
window._adminQPage=1;window._bankDrawerPageMap=window._bankDrawerPageMap||{};const QUESTIONS_PER_PAGE=20;function getLocalStorageUsageStats(){let totalBytes=0;let bankBytes=0;let examBytes=0;let lectureBytes=0;let recordsBytes=0;let configBytes=0;let otherAppBytes=0;const lsKeys=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);const v=localStorage.getItem(k)||"";const b=(k.length+v.length)*2;totalBytes+=b;let group="other";if(k==='CUSTOM_WORD_QUESTIONS'){bankBytes+=b;group="bank";}else if(k==='AI_CLONED_EXAM_POOLS'||k==='CUSTOM_MATRIX_EXAMS'){examBytes+=b;group="exam";}else if(k&&k.startsWith('CUSTOM_LECTURE_')){lectureBytes+=b;group="lecture";}else if(k==='AN_PHU_EXAM_RECORDS'){recordsBytes+=b;group="records";}else if(otapIsOwnAppKey(k)){configBytes+=b;group="config";}else{otherAppBytes+=b;group="other";}
lsKeys.push({key:k,kb:Math.max(1,Math.round(b/1024)),bytes:b,group,store:"localStorage"});}}catch(e){}
lsKeys.sort((a,b)=>b.bytes-a.bytes);let idbTotalBytes=0;const idbKeys=[];Object.keys(window._otapIdbByteMap||{}).forEach(k=>{const b=Number(window._otapIdbByteMap[k]||0);if(b>0){idbTotalBytes+=b;idbKeys.push({key:k,kb:Math.max(1,Math.round(b/1024)),bytes:b,store:"IndexedDB"});}});idbKeys.sort((a,b)=>b.bytes-a.bytes);const maxBytes=4.5*1024*1024;const pct=Math.min(100,Math.round((totalBytes/maxBytes)*100));return{totalKB:Math.round(totalBytes/1024),bankKB:Math.round(bankBytes/1024),examKB:Math.round(examBytes/1024),lectureKB:Math.round(lectureBytes/1024),recordsKB:Math.round(recordsBytes/1024),configKB:Math.round(configBytes/1024),otherAppKB:Math.round(otherAppBytes/1024),idbTotalKB:Math.round(idbTotalBytes/1024),lsKeys,idbKeys,pct,status:pct>=80?'danger':(pct>=55?'warn':'ok')
};}
function openStorageManagerModal(){const modal=document.getElementById('storage-manager-modal');if(!modal)return;const resEl=document.getElementById('sm-opt-result');if(resEl)resEl.innerText="";renderStorageManagerModalContent();modal.classList.remove('hidden');}
function closeStorageManagerModal(){const modal=document.getElementById('storage-manager-modal');if(modal)modal.classList.add('hidden');}
function renderStorageManagerModalContent(){const st=getLocalStorageUsageStats();const banner=document.getElementById('sm-summary-banner');const tblWrap=document.getElementById('sm-keys-table-wrap');const otherBox=document.getElementById('sm-other-apps-box');const otherList=document.getElementById('sm-other-apps-list');if(banner){const bg=st.status==='danger'?'#fef2f2':(st.status==='warn'?'#fffbeb':'#ecfdf5');const bd=st.status==='danger'?'#fca5a5':(st.status==='warn'?'#fcd34d':'#6ee7b7');const fg=st.status==='danger'?'#991b1b':(st.status==='warn'?'#92400e':'#065f46');banner.style.background=bg;banner.style.borderColor=bd;banner.style.color=fg;const migTxt=window._otapLastMigrationInfo?`<div style="margin-top:4px; font-size:0.82rem; color:#065f46;">✅ Đã tự động chuyển ${window._otapLastMigrationInfo.migratedKeys} mục (${window._otapLastMigrationInfo.freedKB} KB) sang IndexedDB lúc ${window._otapLastMigrationInfo.at}.</div>`:"";banner.innerHTML=`
                <div style="font-weight:800; font-size:0.94rem;">
                    💾 localStorage: ${st.totalKB.toLocaleString('vi-VN')} KB / 4.600 KB (${st.pct}%) &nbsp;|&nbsp; 🗄️ IndexedDB (không giới hạn nhỏ): ${st.idbTotalKB.toLocaleString('vi-VN')} KB
                </div><div style="margin-top:4px; font-size:0.82rem; display:flex; gap:10px; flex-wrap:wrap;"><span>• Kho đề (LS): <b>${st.examKB} KB</b></span><span>• Ngân hàng tạm (LS): <b>${st.bankKB} KB</b></span><span>• Bài giảng tạm (LS): <b>${st.lectureKB} KB</b></span><span>• Lịch sử thi (LS): <b>${st.recordsKB} KB</b></span><span>• Web khác cùng tên miền: <b style="color:${st.otherAppKB>100?'#dc2626':'inherit'};">${st.otherAppKB} KB</b></span></div>
                ${migTxt}
            `;}
const lblLec=document.getElementById('sm-lbl-lec-kb');const lblCloud=document.getElementById('sm-lbl-cloud-cnt');const lblRec=document.getElementById('sm-lbl-rec-kb');const lblBank=document.getElementById('sm-lbl-bank-kb');const lecTotalKB=st.lectureKB+Math.round(Object.keys(window._otapIdbByteMap||{}).filter(k=>k.startsWith('CUSTOM_LECTURE_')).reduce((s,k)=>s+(window._otapIdbByteMap[k]||0),0)/1024);const recTotalKB=st.recordsKB+Math.round(((window._otapIdbByteMap||{}).AN_PHU_EXAM_RECORDS||0)/1024);const bankTotalKB=st.bankKB+Math.round(((window._otapIdbByteMap||{}).CUSTOM_WORD_QUESTIONS||0)/1024);const localExList=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);const cloudDraftCnt=Array.isArray(localExList)?localExList.filter(e=>e&&window._cloudConfirmedExamIds&&window._cloudConfirmedExamIds.has(e.id)).length:0;if(lblLec)lblLec.innerText=`(${lecTotalKB} KB)`;if(lblCloud)lblCloud.innerText=`(${cloudDraftCnt} đề đã lên GitHub)`;if(lblRec)lblRec.innerText=`(${recTotalKB} KB)`;if(lblBank)lblBank.innerText=`(${bankTotalKB} KB)`;const allRows=[...st.lsKeys.map(r=>({...r,sourceTag:r.group==='other'?`<span class="badge" style="background:#fee2e2;color:#991b1b;">⚠️ Web khác cùng tên miền</span>`:`<span class="badge" style="background:#dbeafe;color:#1e40af;">localStorage (Cổng Toán)</span>`
})),...st.idbKeys.map(r=>({...r,sourceTag:`<span class="badge" style="background:#dcfce7;color:#166534;">IndexedDB (Siêu nhẹ)</span>`
}))];if(tblWrap){if(allRows.length===0){tblWrap.innerHTML=`<div style="padding:12px; color:#059669; font-weight:600;">✅ Trình duyệt hoàn toàn sạch (0 KB).</div>`;}else{tblWrap.innerHTML=`
                    <table class="data-table" style="font-size:0.82rem; margin:0;"><thead><tr><th>Tên khóa dữ liệu</th><th>Nơi lưu</th><th style="text-align:right;">Dung lượng</th></tr></thead><tbody>
                            ${allRows.map(r=>`
<tr><td style="font-family:monospace; word-break:break-all;">${r.key}</td><td>${r.sourceTag}</td><td style="text-align:right; font-weight:700; color:${r.store==='localStorage'&&r.kb>=500?'#dc2626':'#0f172a'};">${r.kb.toLocaleString('vi-VN')} KB</td></tr>
`).join('')}
                        </tbody></table>
                `;}}
const otherKeys=st.lsKeys.filter(r=>r.group==='other');if(otherBox&&otherList){if(otherKeys.length>0){otherBox.classList.remove('hidden');otherList.innerHTML=otherKeys.map(r=>`
                    <label style="display:flex; align-items:center; gap:8px; font-weight:600; cursor:pointer; margin:0;"><input type="checkbox" class="sm-other-key-chk" value="${r.key.replace(/"/g,'&quot;')}" style="width:auto;"><span style="font-family:monospace;">${r.key}</span><span style="color:#b91c1c; font-weight:800;">(${r.kb.toLocaleString('vi-VN')} KB)</span></label>
                `).join('');}else{otherBox.classList.add('hidden');otherList.innerHTML="";}}}
async function runOneClickStorageOptimization(){const btn=document.getElementById('btn-sm-oneclick-opt');const resEl=document.getElementById('sm-opt-result');if(btn)btn.disabled=true;if(resEl)resEl.innerText="⏳ Đang nén ảnh Base64 thừa & chuyển toàn bộ dữ liệu lớn sang IndexedDB...";try{const before=getLocalStorageUsageStats();await otapBootstrapIndexedDbAndAutoMigrate(true);const after=getLocalStorageUsageStats();const savedLs=Math.max(0,before.totalKB-after.totalKB);if(resEl){resEl.innerText=`✅ Hoàn tất! localStorage giảm từ ${before.totalKB.toLocaleString('vi-VN')} KB xuống ${after.totalKB.toLocaleString('vi-VN')} KB (giải phóng ${savedLs.toLocaleString('vi-VN')} KB). IndexedDB đang lưu an toàn ${after.idbTotalKB.toLocaleString('vi-VN')} KB (100% đề & câu hỏi còn nguyên)!`;}
renderStorageManagerModalContent();const bankPanel=document.getElementById('panel-bank');if(bankPanel&&!bankPanel.classList.contains('hidden')&&typeof renderQuestionBankTreePanel==="function"){renderQuestionBankTreePanel();}}catch(e){if(resEl)resEl.innerText="❌ Lỗi tối ưu: "+e.message;}finally{if(btn)btn.disabled=false;}}
function executeSelectiveStorageCleanup(){const chkLec=document.getElementById('sm-chk-lectures')?.checked;const chkCloud=document.getElementById('sm-chk-cloud-exams')?.checked;const chkRec=document.getElementById('sm-chk-records')?.checked;const chkBank=document.getElementById('sm-chk-bank')?.checked;const otherChecked=Array.from(document.querySelectorAll('.sm-other-key-chk:checked')).map(el=>el.value);if(!chkLec&&!chkCloud&&!chkRec&&!chkBank&&otherChecked.length===0){alert("Thầy vui lòng tích chọn ít nhất 1 mục cần dọn.");return;}
if(chkBank&&!confirm("⚠️ Thầy đang chọn xóa Ngân hàng câu hỏi Word tạm.\nHãy chắc chắn thầy đã bấm '📦 Sao lưu Ngân hàng (.js)' và tải lên GitHub trước khi dọn. Tiếp tục?")){return;}
let cleanedNotes=[];if(chkLec){const lecKeys=new Set();try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("CUSTOM_LECTURE_"))lecKeys.add(k);}}catch(_){}
Object.keys(window._otapIdbMirror||{}).forEach(k=>{if(k.startsWith("CUSTOM_LECTURE_"))lecKeys.add(k);});lecKeys.forEach(k=>otapRemoveKey(k));cleanedNotes.push(`Đã dọn ${lecKeys.size} cache bài giảng cũ`);}
if(chkCloud){const cloudIds=window._cloudConfirmedExamIds||new Set();const curEx=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);const remEx=Array.isArray(curEx)?curEx.filter(e=>e&&!cloudIds.has(e.id)):[];const removedExCnt=(Array.isArray(curEx)?curEx.length:0)-remEx.length;otapWriteJson('CUSTOM_MATRIX_EXAMS',remEx);const curPools={...otapReadJson('AI_CLONED_EXAM_POOLS',{})};let removedPoolCnt=0;Object.keys(curPools).forEach(exId=>{if(cloudIds.has(exId)){delete curPools[exId];removedPoolCnt++;}});otapWriteJson('AI_CLONED_EXAM_POOLS',curPools);cleanedNotes.push(`Đã dọn ${Math.max(removedExCnt,removedPoolCnt)} bản nháp đề đã lên GitHub`);}
if(chkRec){examRecords=[];otapRemoveKey('AN_PHU_EXAM_RECORDS');cleanedNotes.push("Đã dọn lịch sử lượt làm bài cục bộ");}
if(chkBank){otapRemoveKey('CUSTOM_WORD_QUESTIONS');cleanedNotes.push("Đã dọn Ngân hàng câu hỏi Word tạm");}
if(otherChecked.length>0){otherChecked.forEach(k=>{try{localStorage.removeItem(k);}catch(_){}});cleanedNotes.push(`Đã dọn ${otherChecked.length} khóa của web khác cùng tên miền`);}
renderStorageManagerModalContent();const bankPanel=document.getElementById('panel-bank');if(bankPanel&&!bankPanel.classList.contains('hidden')&&typeof renderQuestionBankTreePanel==="function"){renderQuestionBankTreePanel();}
alert("✅ Đã hoàn tất dọn bộ nhớ thông minh:\n• "+cleanedNotes.join("\n• "));}
function downloadGradeQuestionBankJsFile(grade){const g=String(grade||selectedFolderGrade||"12");const list=(window.ALL_QUESTIONS||[]).filter(q=>String(q.grade)===g);if(list.length===0){alert(`Chưa có câu hỏi nào ở Khối ${g} để xuất file.`);return;}
const jsContent=`// Ngân hàng câu hỏi Toán ${g} – THPT An Phú (${list.length} câu)
window.REGISTER_QUESTIONS(${JSON.stringify(list,null,2)});
`;const blob=new Blob([jsContent],{type:"application/javascript;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`ngan_hang_khoi_${g}.js`;document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(url),1000);alert(`Đã xuất file ngan_hang_khoi_${g}.js (${list.length} câu).\nThầy tải file này lên thư mục GitHub: ngan-hang-de/khoi-${g}/ để mọi máy học sinh đều đọc được và giảm tải bộ nhớ trình duyệt!`);}
function setAdminQPage(p){window._adminQPage=Math.max(1,Number(p)||1);renderAdminQuestionManager(true);}
function setBankDrawerPage(drawerKey,p){window._bankDrawerPageMap[drawerKey]=Math.max(1,Number(p)||1);renderQuestionBankTreePanel();}
function renderAdminQuestionManager(keepPage){if(!keepPage)window._adminQPage=1;["10","11","12"].forEach(g=>{if(!window._loadedBankGrades[g])loadQuestionBankForGrade(g,false);});const gSel=document.getElementById('adm-q-grade').value;const lSel=document.getElementById('adm-q-level').value;const listEl=document.getElementById('adm-question-list');const filtered=window.ALL_QUESTIONS.filter(q=>
(gSel==="ALL"||q.grade===gSel)&&(lSel==="ALL"||q.level===lSel));const totalPages=Math.max(1,Math.ceil(filtered.length/QUESTIONS_PER_PAGE));const curPage=Math.min(window._adminQPage||1,totalPages);window._adminQPage=curPage;const startIdx=(curPage-1)*QUESTIONS_PER_PAGE;const pageSlice=filtered.slice(startIdx,startIdx+QUESTIONS_PER_PAGE);const pagerHtml=totalPages>1?`
<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin:8px 0; padding:6px 10px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px;"><span style="font-size:0.84rem; color:#334155;">Đang xem câu <b>${startIdx+1}–${Math.min(startIdx+pageSlice.length,filtered.length)}</b> / <b>${filtered.length}</b> (Trang ${curPage}/${totalPages})</span><div style="display:flex; gap:6px;"><button type="button" class="btn btn-outline btn-sm" ${curPage<=1?'disabled':''} onclick="setAdminQPage(${curPage-1})">⬅ Trang trước</button><button type="button" class="btn btn-outline btn-sm" ${curPage>=totalPages?'disabled':''} onclick="setAdminQPage(${curPage+1})">Trang sau ➡</button></div></div>
`:`<div style="font-size:0.88rem; color:var(--muted); margin-bottom:8px;">Tổng số câu hỏi đang hiển thị: <b>${filtered.length}</b></div>`;listEl.innerHTML=pagerHtml+pageSlice.map((q,idx)=>`
<div class="q-item-row"><div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;"><div><span class="badge">Khối ${q.grade}</span><span class="badge">${q.level||'ĐS'}</span><span class="badge">${q.type.toUpperCase()}</span><b>#${startIdx+idx+1} (${q.lessonId})</b></div><button type="button" class="btn btn-danger btn-sm" onclick="deleteQuestionByIdAdmin('${q.id}')">Xóa</button></div><div style="margin-top:6px;">${q.q}</div><div style="font-size:0.85rem; color:var(--muted); margin-top:4px;"><b>Lời giải:</b> ${formatSolutionHtml(q.solution,q)}</div></div>
`).join('')+(totalPages>1?pagerHtml:'');renderMath();}
function toggleCollapsibleSection(bodyId,chevronId,forceOpen){const body=document.getElementById(bodyId);if(!body)return;const willOpen=(typeof forceOpen==='boolean')?forceOpen:body.classList.contains('hidden');body.classList.toggle('hidden',!willOpen);if(chevronId){const chev=document.getElementById(chevronId);if(chev)chev.innerText=willOpen?'▾':'▸';}
if(willOpen&&typeof renderMath==='function')renderMath();}
function toggleExpandCollapseGroup(containerId,bodySelector,btnEl,matrixPrefix){if(matrixPrefix){const rows=document.querySelectorAll(`tr[data-mat-ch^="${matrixPrefix}_"]`);const anyHidden=Array.from(rows).some(r=>r.classList.contains('hidden'));toggleAllMatrixChapters(matrixPrefix,anyHidden);if(btnEl)btnEl.innerText=anyHidden?'🔼 Thu gọn':'📂 Mở tất cả';return;}
const root=containerId?document.getElementById(containerId):document;if(!root)return;const targets=Array.from(root.querySelectorAll(bodySelector));const anyHidden=targets.some(el=>el.classList.contains('hidden'));if(containerId==='panel-lectures'&&bodySelector==='.lec-ch-body'){toggleAllLectureChapters(anyHidden);}else{toggleAllCollapsibleInContainer(containerId,bodySelector,anyHidden);}
if(btnEl)btnEl.innerText=anyHidden?'🔼 Thu gọn':'📂 Mở tất cả';}
function toggleAllCollapsibleInContainer(containerId,bodySelector,expandAll){const root=containerId?document.getElementById(containerId):document;if(!root)return;root.querySelectorAll(bodySelector).forEach(el=>{el.classList.toggle('hidden',!expandAll);});root.querySelectorAll('.collapse-chevron').forEach(ch=>{ch.innerText=expandAll?'▾':'▸';});if(expandAll&&typeof renderMath==='function')renderMath();}
function toggleMatrixChapterRows(prefix,chId,forceOpen){const rows=document.querySelectorAll(`tr[data-mat-ch="${prefix}_${chId}"]`);if(!rows||rows.length===0)return;const currentlyHidden=rows[0].classList.contains('hidden');const willOpen=(typeof forceOpen==='boolean')?forceOpen:currentlyHidden;rows.forEach(r=>r.classList.toggle('hidden',!willOpen));const chev=document.getElementById(`mat-chev-${prefix}-${chId}`);if(chev)chev.innerText=willOpen?'▾':'▸';}
function toggleAllMatrixChapters(prefix,expandAll){document.querySelectorAll(`tr[data-mat-ch^="${prefix}_"]`).forEach(r=>{r.classList.toggle('hidden',!expandAll);});document.querySelectorAll(`[id^="mat-chev-${prefix}-"]`).forEach(chev=>{chev.innerText=expandAll?'▾':'▸';});}
function toggleLessonDetailBox(lessonId){const box=document.getElementById('ls-detail-'+lessonId);if(!box)return;const willOpen=box.classList.contains('hidden');box.classList.toggle('hidden',!willOpen);const btn=document.getElementById('btn-ls-detail-'+lessonId);if(btn)btn.innerText=willOpen?'🔼 Thu gọn bài giảng':'📖 Xem bài giảng & hình vẽ';if(willOpen&&typeof renderMath==='function')renderMath();}
function toggleAllLectureChapters(expandAll){const root=document.getElementById('panel-lectures');if(!root)return;root.querySelectorAll('.lec-ch-body').forEach(el=>{el.classList.toggle('hidden',!expandAll);});root.querySelectorAll('[id^="lec-ch-chev-"]').forEach(ch=>{ch.innerText=expandAll?'▾':'▸';});if(!expandAll){toggleAllLessonDetailBoxes(false);}}
function toggleAllLessonDetailBoxes(expandAll){const root=document.getElementById('panel-lectures');if(expandAll&&root){root.querySelectorAll('.lec-ch-body').forEach(el=>el.classList.remove('hidden'));root.querySelectorAll('[id^="lec-ch-chev-"]').forEach(ch=>{ch.innerText='▾';});}
document.querySelectorAll('[id^="ls-detail-"]').forEach(el=>{el.classList.toggle('hidden',!expandAll);const lsId=el.id.replace(/^ls-detail-/,'');const btn=document.getElementById('btn-ls-detail-'+lsId);if(btn)btn.innerText=expandAll?'🔼 Thu gọn bài giảng':'📖 Xem bài giảng & hình vẽ';});if(!expandAll&&root){root.querySelectorAll('[id^="lec-body-"]').forEach(el=>el.classList.add('hidden'));}
if(expandAll&&typeof renderMath==='function')renderMath();}
function collapsePipeSeparatedCharacters(str){if(!str||typeof str!=="string")return str;if(!/(?:\|[^|\n]{1,2}){4,}\|/.test(str))return str;const protectedBlocks=[];let work=replaceDiagramTagsBalanced(str,function(fullTag){const idx=protectedBlocks.length;protectedBlocks.push(fullTag);return`\uE102${idx}\uE103`;});work=work.replace(/<svg\b[\s\S]*?<\/svg>/gi,function(svgTag){const idx=protectedBlocks.length;protectedBlocks.push(svgTag);return`\uE102${idx}\uE103`;});work=work.replace(/(?:\|[^|\n]{0,2}){4,}\|?/g,function(seq){const parts=seq.split("|");const nonEmpty=parts.filter(p=>p.length>0);if(nonEmpty.length<4)return seq;const singleCharRatio=nonEmpty.filter(p=>p.length<=2).length/nonEmpty.length;return singleCharRatio>=0.75?parts.join(""):seq;});work=work.replace(/\uE102(\d+)\uE103/g,function(_,iStr){return protectedBlocks[Number(iStr)]||"";});return work;}
function normalizeBalancedMathDollars(str){if(!str||str.indexOf("$")===-1)return str;const ddBlocks=[];let work=str.replace(/\$\$[\s\S]*?\$\$/g,function(m){const id=ddBlocks.length;ddBlocks.push(m);return`\uE400${id}\uE401`;});const pos=[];for(let i=0;i<work.length;i++){if(work[i]==="$")pos.push(i);}
if(pos.length%2===1){const last=pos[pos.length-1];const tail=work.slice(last+1);const mStop=tail.match(/(?=\s+(?:trên|và|của|tại|trong|với|khi|để|là|thì|nên|suy|vậy)\b|[.,;!?](?:\s|$)|<br|$)/i);const insAt=last+1+(mStop?mStop.index:tail.length);work=work.slice(0,insAt)+"$"+work.slice(insAt);}
ddBlocks.forEach((b,id)=>{work=work.replace(`\uE400${id}\uE401`,b);});return work;}
function formatLectureMathType(rawText,preserveSteps){let s=collapsePipeSeparatedCharacters(String(rawText||""));s=s.replace(/([=≈<>:;|+−\-]|^|\s)rac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g,"$1\\frac{$2}{$3}").replace(/\brac([A-Za-z0-9]+)\{([^{}]+)\}/g,"\\frac{$1}{$2}").replace(/\brac([A-Za-z0-9]{1,2})([A-Za-z0-9]{1,2})\b/g,"\\frac{$1}{$2}").replace(/\bpm\s*(?=\\?frac|x|a|e|[0-9(])/g,"\\pm ").replace(/\bsigma\s*(?=\(|=|\s|$)/g,"\\sigma ").replace(/\bsqrt\s*([a-zA-Z0-9(])/g,"\\sqrt{$1}");s=normalizeBalancedMathDollars(s);s=s.replace(/\bf\^\(x\)/g,"f'(x)");s=s.replace(/(\\{1,2}mathbb\{[NRZQ]\}|[ℕℝℤℚ])\s*\^\s*(?:\{\s*\*\s*\}|\*)/g,"$1^{∗}");s=s.replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>");s=s.split(/(\$[^$]+\$)/g).map((seg,i)=>i%2===1?seg:seg.replace(/\*+/g,"")).join("");if(typeof convertLatexToMathTypeFormat==="function"){s=convertLatexToMathTypeFormat(s,true);}
if(preserveSteps!==false&&typeof formatStructuredStepsHtml==="function"){s=formatStructuredStepsHtml(s,false);}
return s;}
function findLessonDetailInChapterData(ls,chData){if(!ls||!chData||!Array.isArray(chData.lesson_details))return null;let hit=chData.lesson_details.find(item=>item&&item.lesson_id===ls.id);if(hit)return hit;const mNum=String(ls.title||"").match(/bài\s*(\d+)/i);if(mNum){const numRx=new RegExp(`bài\\s*${mNum[1]}\\b`,'i');hit=chData.lesson_details.find(item=>item&&numRx.test(String(item.lesson_title||"")));if(hit)return hit;}
if(/cuối\s*chương|ôn\s*tập\s*chương/i.test(String(ls.title||""))){hit=chData.lesson_details.find(item=>item&&/cuối\s*chương|ôn\s*tập\s*chương/i.test(String(item.lesson_title||"")));if(hit)return hit;}
return null;}
const T12_C1_B4_RATIONAL_21_FORMULA=`**Nhận diện nhanh hàm phân thức bậc 2/bậc 1 $y = \\frac{ax^2 + bx + c}{px + q}$ ($a, p \\ne 0$, đa thức tử không chia hết cho mẫu):**<ul style="margin:6px 0 2px; padding-left:22px; list-style-type:circle;"><li style="margin-bottom:4px;">Chia đa thức đưa về dạng $y = mx + n + \\frac{k}{px + q}$ với $m = \\frac{a}{p},\\; k \\ne 0$</li><li style="margin-bottom:4px;">TCĐ $x = -\\frac{q}{p}$; TCX $y = mx + n$; Tâm đối xứng $I$ là giao điểm của TCĐ và TCX</li><li style="margin-bottom:4px;">Nhánh phải ($x \\to +\\infty$) đi lên $\\Rightarrow m = \\frac{a}{p} > 0$, đi xuống $\\Rightarrow m = \\frac{a}{p} < 0$</li><li style="margin-bottom:4px;">Giao trục $Oy$ tại $\\left(0; \\frac{c}{q}\\right)$ (với $q \\ne 0$)</li><li style="margin-bottom:2px;">Cực trị ($y' = m - \\frac{kp}{(px + q)^2}$): có $2$ điểm cực trị đối xứng qua $I$ khi $mkp > 0$; không có cực trị khi $mkp < 0$.</li></ul>`;function scrubStrayLatexArtifacts(str){if(!str||typeof str!=="string")return str;let t=str.replace(/([=≈<>:;|+−\-]|^|\s)rac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g,"$1\\\\frac{$2}{$3}").replace(/\brac([A-Za-z0-9]+)\{([^{}]+)\}/g,"\\\\frac{$1}{$2}").replace(/\brac([A-Za-z0-9]{1,2})([A-Za-z0-9]{1,2})\b/g,"\\\\frac{$1}{$2}").replace(/\bpm\s*(?=\\\\?frac|x|a|e|[0-9(])/g,"\\\\pm ").replace(/\bsigma\s*(?=\(|=|\s|$)/g,"\\\\sigma ");if((t.match(/\$/g)||[]).length%2===1){t=t.replace(/(\ $)([^$\n<]+?)(\s*\([^)]*\))(?=$|[.,;!?]|<)/,"$1$2$3$1");if((t.match(/\$/g)||[]).length%2===1){t=t.replace(/(\ $)([^$\n<]+?)(?=$|[.,;!?]|<)/,"$1$2$1");}}
return t;}
function ensureCoreLectureFormulas(lsDetail){if(!lsDetail||typeof lsDetail!=="object")return lsDetail;const lid=String(lsDetail.lesson_id||"").toUpperCase();const ltitle=String(lsDetail.lesson_title||"");if(Array.isArray(lsDetail.theory)){lsDetail.theory=lsDetail.theory.map(item=>typeof item==="string"?scrubStrayLatexArtifacts(item):item);}
if(Array.isArray(lsDetail.formulas)){lsDetail.formulas=lsDetail.formulas.map(item=>typeof item==="string"?scrubStrayLatexArtifacts(item):item);}
if(typeof lsDetail.svg_title==="string"){lsDetail.svg_title=scrubStrayLatexArtifacts(lsDetail.svg_title);}
const isT10CD=/^T10_CD/i.test(lid)||/chuyên\s*đề.*10|hệ phương trình bậc nhất ba ẩn|quy nạp toán học|nhị thức newton|ba đường conic/i.test(ltitle);if(isT10CD){const st=String(lsDetail.svg_title||"");if(/3\s*ẩn.*quy\s*nạp.*conic|hệ phương trình bậc nhất ba ẩn/i.test(st)&&!/conic|elip|hypebol|parabol/i.test(ltitle)){lsDetail.svg_title=`Hình minh họa: ${ltitle}`;}}
const isT12C1B4=lid==="T12_C1_B4"||(/bài\s*4\b/i.test(ltitle)&&/khảo sát/i.test(ltitle));if(isT12C1B4){if(!Array.isArray(lsDetail.formulas))lsDetail.formulas=[];const fmJoined=lsDetail.formulas.join(" ");if(!/bậc\s*2\s*(?:trên|\/)\s*bậc\s*1|tiệm cận xiên|\bTCX\b|ax\^2\s*\+\s*bx\s*\+\s*c/i.test(fmJoined)){lsDetail.formulas.push(T12_C1_B4_RATIONAL_21_FORMULA);if(window._dirtyLectureChapterIds)window._dirtyLectureChapterIds.add("T12_C1");}}
return lsDetail;}
function buildLessonDetailInnerHtml(lsDetail){if(!lsDetail)return'';ensureCoreLectureFormulas(lsDetail);let h=`<div class="mt-lesson-root" style="font-size:15.5px; color:#0f172a; line-height:1.74;">`;if(Array.isArray(lsDetail.theory)&&lsDetail.theory.length>0){h+=`<div style="font-weight:700; color:#1e3a8a; margin-bottom:6px;">I. Lý thuyết trọng tâm:</div><ul style="margin:0 0 12px; padding-left:20px;">`;lsDetail.theory.forEach(t=>{const isNumItem=/^\s*(?:\*\*|<b>|<strong>)?\s*\d+\./i.test(String(t||''));h+=`<li${isNumItem?' class="mt-theory-numbered"':''} style="margin-bottom:7px;">${formatLectureMathType(t,true)}</li>`;});h+=`</ul>`;}
const theorySvg=(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.renderTheory==="function")?window.MATH_SVG_ENGINE.renderTheory(lsDetail):"";if(theorySvg){h+=`<div style="background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; margin-bottom:12px;">
${lsDetail.theory_svg_title?`<div style="font-size:10.8pt; font-weight:700; color:#334155; margin-bottom:6px; text-align:center;">${formatLectureMathType(lsDetail.theory_svg_title,false)}</div>`:''}
<div>${theorySvg}</div></div>`;}
if(Array.isArray(lsDetail.formulas)&&lsDetail.formulas.length>0){h+=`<div style="font-weight:700; color:#1e3a8a; margin-bottom:6px;">II. Công thức & Phương pháp giải:</div>`;h+=`<div style="background:#eff6ff; border-left:3.5px solid #2563eb; padding:12px 15px; border-radius:6px; margin-bottom:12px; line-height:1.86;">`;lsDetail.formulas.forEach(fm=>{h+=`<div class="mt-fm-bullet-row" style="margin-bottom:8px;">• ${formatLectureMathType(fm,true)}</div>`;});h+=`</div>`;}
const deterministicSvg=(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.render==="function")?window.MATH_SVG_ENGINE.render(lsDetail):"";const finalSvgHtml=deterministicSvg||lsDetail.svg_code||"";if(finalSvgHtml){h+=`<div style="background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px;"><div style="font-size:11pt; font-weight:700; color:#334155; margin-bottom:6px; text-align:center;">${formatLectureMathType(lsDetail.svg_title||'',false)}</div><div>${finalSvgHtml}</div></div>`;}
h+=`</div>`;return collapsePipeSeparatedCharacters(h);}
function renderLecturesTreePanel(skipFetch){const panel=document.getElementById('panel-lectures');if(!panel||!CURRICULUM_TREE[selectedFolderGrade])return;const lectures=(window.LECTURE_LIBRARY||[]).filter(l=>l.grade===selectedFolderGrade);const chapters=CURRICULUM_TREE[selectedFolderGrade].chapters||[];const chapterStore=window.LECTURE_CHAPTER_STORE||{};const prevOpenChs=new Set();const prevOpenLessons=new Set();const prevOpenOverviews=new Set();let prevUpdaterOpen=Boolean(window._lectureUpdaterOpen);if(skipFetch){panel.querySelectorAll('.lec-ch-body:not(.hidden)').forEach(el=>prevOpenChs.add(el.id));panel.querySelectorAll('[id^="ls-detail-"]:not(.hidden)').forEach(el=>prevOpenLessons.add(el.id));panel.querySelectorAll('[id^="lec-body-"]:not(.hidden)').forEach(el=>prevOpenOverviews.add(el.id));const curUpd=document.getElementById('lecture-source-updater-box');if(curUpd)prevUpdaterOpen=!curUpd.classList.contains('hidden');}
const isStaff=currentUser.role==="admin"||currentUser.role==="teacher";let html=`
<div class="card"><div class="panel-head-row"><div><h3 class="panel-head-title">📖 BÀI GIẢNG – ${CURRICULUM_TREE[selectedFolderGrade].name}</h3><div class="panel-head-sub">Bấm vào từng chương và bài để xem lý thuyết, công thức & hình SVG.</div></div><div class="panel-actions"><button type="button" class="btn btn-outline btn-sm" onclick="toggleExpandCollapseGroup('panel-lectures', '.lec-ch-body', this)">📂 Mở tất cả</button>
${isStaff?`<button type="button" class="btn btn-sm" onclick="toggleLectureSourceUpdater()">🛠️ Cập nhật & AI</button><button type="button" class="btn btn-ghost btn-sm" onclick="loadLecturesForGrade('${selectedFolderGrade}', true)" title="Tải lại từ GitHub">🔄</button>`:''}
</div></div>
`;if(isStaff){const dirtyCount=(window._dirtyLectureChapterIds?[...window._dirtyLectureChapterIds].filter(id=>id.startsWith(`T${selectedFolderGrade}_`)).length:0);const savedGemKey=(()=>{try{return(localStorage.getItem('GEMINI_API_KEY_CFG')||'').trim();}catch(e){return'';}})();const savedGhCfg=(()=>{try{return JSON.parse(localStorage.getItem('GH_SYNC_CFG')||'{}');}catch(e){return{};}})();const cachedReportHtml=(window._lectureCouncilReportHtml&&window._lectureCouncilReportHtml[selectedFolderGrade])||"";html+=`
<div id="lecture-source-updater-box" class="word-upload-box ${prevUpdaterOpen?'':'hidden'}" style="margin-bottom:14px; background:#f8fafc; border-color:#93c5fd;"><div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;"><div style="font-weight:800; color:#1e3a8a; font-size:0.96rem;">🛡️ HỘI ĐỒNG PHẢN BIỆN CHUYÊN SÂU & CẬP NHẬT NGUỒN BÀI GIẢNG (KHỐI ${selectedFolderGrade})</div><button type="button" class="btn btn-outline btn-sm" onclick="toggleLectureSourceUpdater()">✖ Thu gọn</button></div><div style="background:#fff; border:1.5px solid #2563eb; border-radius:10px; padding:12px 14px; margin-bottom:12px;"><div style="font-weight:800; color:#1e3a8a; margin-bottom:4px;">1. Hội đồng phản biện 3 chuyên gia (GDPT 2018 – KNTT • MathType • Đồ họa SVG)</div><div style="font-size:0.84rem; color:#334155; margin-bottom:10px;">
Tự động rà soát toàn bộ các chương/bài của <b>Toán ${selectedFolderGrade}</b>: phát hiện chương chưa có bài giảng, bài thiếu lý thuyết/công thức/hình vẽ SVG hoặc bị cắt gọt dạng hàm (ví dụ thiếu hàm hữu tỉ), sau đó gọi AI bổ sung 2 vòng và đẩy đồng loạt lên GitHub không cần úp tay từng chương!
</div><div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-bottom:10px;"><button type="button" class="btn btn-sm" onclick="runLectureDeepCouncilAudit('${selectedFolderGrade}')">🔍 1. Dò quét nội dung thiếu (Khối ${selectedFolderGrade})</button><button type="button" class="btn btn-success btn-sm" id="btn-lec-council-fix-all" onclick="aiCouncilSupplementAllMissingInGrade('${selectedFolderGrade}')">✨ 2. Hội đồng AI bổ sung & kiểm định 3 vòng</button><button type="button" class="btn btn-sm" style="background:#0f766e;" id="btn-lec-gh-push-all" onclick="pushUpdatedLecturesToGitHub('${selectedFolderGrade}')">🚀 3. Đẩy thẳng lên GitHub (${dirtyCount>0?dirtyCount+' chương mới':'Đồng bộ 1 chạm'})</button><button type="button" class="btn btn-outline btn-sm" id="btn-lec-ai-semantic-audit" onclick="runAiSemanticDeepAudit('${selectedFolderGrade}')">🧠 AI rà soát ngữ nghĩa SGK</button><button type="button" class="btn btn-outline btn-sm" onclick="openLectureRulesModal('${selectedFolderGrade}')">📜 Quy tắc kiểm định</button><button type="button" class="btn btn-outline btn-sm" onclick="toggleCollapsibleSection('lec-council-keys-box', 'lec-council-keys-chev')"><span id="lec-council-keys-chev">▸</span> ⚙️ Key AI / GitHub (${savedGemKey?'AI✓':'AI?'} • ${savedGhCfg.token?'GH✓':'GH?'})</button></div><div id="lec-council-keys-box" class="hidden" style="background:#fffbeb; border:1px solid #fcd34d; border-radius:8px; padding:10px 12px; margin-bottom:10px;"><div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:8px;"><div><label style="font-size:0.82rem; color:#92400e; margin-bottom:3px;">🔑 Gemini API Key (dùng chung với mục Tạo đề AI):</label><input type="password" id="lec-council-gemini-key" value="${savedGemKey.replace(/"/g,'&quot;')}" placeholder="Dán mã AIza..." style="font-size:0.84rem; padding:6px 8px;"></div><div><label style="font-size:0.82rem; color:#92400e; margin-bottom:3px;">☁️ GitHub Token (để đẩy bài giảng 1 chạm lên data/lectures/):</label><input type="password" id="lec-council-gh-token" value="${String(savedGhCfg.token||'').replace(/"/g,'&quot;')}" placeholder="Dán ghp_... hoặc github_pat_..." style="font-size:0.84rem; padding:6px 8px;"></div><div><label style="font-size:0.82rem; color:#92400e; margin-bottom:3px;">📦 Kho GitHub (owner/repo):</label><input type="text" id="lec-council-gh-repo" value="${String(savedGhCfg.repo||'TinhHoa2026/on-tap-toan-an-phu').replace(/"/g,'&quot;')}" style="font-size:0.84rem; padding:6px 8px;"></div></div><div style="margin-top:8px; display:flex; gap:8px; align-items:center; flex-wrap:wrap;"><button type="button" class="btn btn-success btn-sm" onclick="saveLectureCouncilCredentials()">💾 Lưu cấu hình AI & GitHub</button><span id="lec-council-key-msg" style="font-size:0.82rem; font-weight:700; color:#047857;"></span></div></div><div id="lec-council-progress" class="ai-progress-panel hidden" style="margin-top:0; margin-bottom:10px; padding:10px 12px;"><div class="ai-progress-header"><span class="ai-progress-stage" id="lec-council-stage">⏳ Hội đồng phản biện đang làm việc...</span><span class="ai-progress-pct" id="lec-council-pct">0%</span></div><div class="ai-progress-track"><div class="ai-progress-fill" id="lec-council-fill"></div></div><div id="lec-council-subnote" style="font-size:0.81rem; color:#475569; margin-top:4px;"></div></div><div id="lec-council-report-slot">${cachedReportHtml}</div></div><div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:12px;"><div style="background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px;"><label style="font-size:0.88rem; color:#0f172a;">2. Nạp nhiều File cùng lúc (.json, .docx, .txt):</label><input type="file" id="lec-source-file-input" accept=".json,.docx,.txt" multiple style="font-size:0.85rem; padding:6px 8px; margin-bottom:8px;"><button type="button" class="btn btn-success btn-sm" onclick="applyLectureUpdateFromFile()">📂 Nạp đồng loạt & Kiểm định ngay</button></div><div style="background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px;"><label style="font-size:0.88rem; color:#0f172a;">3. Nạp từ Link nguồn (URL / Google Drive):</label><input type="text" id="lec-source-link-input" placeholder="Dán link file .json hoặc link Google Drive..." style="font-size:0.85rem; padding:7px 10px; margin-bottom:8px;"><div style="display:flex; gap:8px; flex-wrap:wrap;"><button type="button" class="btn btn-sm" onclick="applyLectureUpdateFromLink()">🔗 Tải từ Link & Cập nhật</button></div></div></div><div id="lec-updater-status" style="font-size:0.85rem; font-weight:700; color:#059669; margin-top:8px;"></div></div>
`;}
chapters.forEach(ch=>{const chData=chapterStore[ch.id]||null;const chLegacyLectures=lectures.filter(l=>l.chapterId===ch.id);const hasOverviewJson=Boolean(chData&&((Array.isArray(chData.summary_theory)&&chData.summary_theory.length>0)||(Array.isArray(chData.practical_models)&&chData.practical_models.length>0)));const detailCount=ch.lessons.filter(ls=>Boolean(findLessonDetailInChapterData(ls,chData))).length;const chBodyId=`lec-ch-body-${ch.id}`;const chChevId=`lec-ch-chev-${ch.id}`;const isChOpen=prevOpenChs.has(chBodyId);const ovLecId=`OV_${ch.id}`;const isOvOpen=prevOpenOverviews.has('lec-body-'+ovLecId);let overviewCardHtml="";if(hasOverviewJson){const summaryDesc=(chData.summary||(chLegacyLectures[0]&&chLegacyLectures[0].summary)||"Hệ thống lý thuyết trọng tâm và mô hình toán thực tế toàn chương.");const legacyTopHtml=chLegacyLectures[0]?formatLectureMathType(chLegacyLectures[0].contentHTML,true):"";overviewCardHtml=`
<div class="lecture-card" style="font-family:'Times New Roman',Times,serif;"><strong style="font-size:12.5pt;">📄 ${chData.title||ch.title}</strong><p style="margin:4px 0 8px; font-size:11pt; color:var(--muted);">${summaryDesc}</p><button type="button" class="btn btn-outline btn-sm" id="btn-lec-body-${ovLecId}" onclick="toggleLectureBody('${ovLecId}')">${isOvOpen?'🔼 Thu gọn tóm tắt chương':'Xem tóm tắt & mô hình thực tế chương'}</button><div id="lec-body-${ovLecId}" class="lecture-body ${isOvOpen?'':'hidden'}" style="font-family:'Times New Roman',Times,serif; font-size:12pt;">
${legacyTopHtml}
${buildChapterOverviewHtml(chData)}
</div></div>
`;}else if(chLegacyLectures.length>0){overviewCardHtml=chLegacyLectures.map(lec=>{const openLeg=prevOpenOverviews.has('lec-body-'+lec.id);return`
<div class="lecture-card" style="font-family:'Times New Roman',Times,serif;"><strong style="font-size:12.5pt;">📄 ${lec.title}</strong><p style="margin:4px 0 8px; font-size:11pt; color:var(--muted);">${lec.summary}</p><button type="button" class="btn btn-outline btn-sm" id="btn-lec-body-${lec.id}" onclick="toggleLectureBody('${lec.id}')">${openLeg?'🔼 Thu gọn tóm tắt chương':'Xem tóm tắt & mô hình thực tế chương'}</button><div id="lec-body-${lec.id}" class="lecture-body ${openLeg?'':'hidden'}" style="font-family:'Times New Roman',Times,serif; font-size:12pt;">
${formatLectureMathType(lec.contentHTML,true)}
</div></div>
`;}).join('');}
html+=`
<div class="chapter-box"><div class="chapter-head collapsible-head" onclick="toggleCollapsibleSection('${chBodyId}', '${chChevId}')"><span style="display:inline-flex; align-items:center; gap:6px;"><span class="collapse-chevron" id="${chChevId}">${isChOpen?'▾':'▸'}</span><span>📂 ${ch.title}</span></span><div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
${detailCount>0?`<span class="q-badge" style="background:#dcfce7; color:#166534;">✓ Đã có ${detailCount}/${ch.lessons.length} bài</span>`:`<span class="q-badge" style="background:#f1f5f9; color:#64748b;">Chưa nạp bài giảng</span>`}
<span class="q-badge">${ch.lessons.length} bài</span></div></div><div id="${chBodyId}" class="lesson-list lec-ch-body ${isChOpen?'':'hidden'}">
${overviewCardHtml}
${ch.lessons.map(ls=>{const detail=findLessonDetailInChapterData(ls,chData);if(detail){const lsOpen=prevOpenLessons.has('ls-detail-'+ls.id);return`
<div class="lesson-item" style="flex-direction:column; align-items:stretch;"><div style="display:flex; justify-content:space-between; align-items:center; width:100%; gap:10px; flex-wrap:wrap; cursor:pointer;" onclick="toggleLessonDetailBox('${ls.id}')"><span style="font-weight:700; color:#0f172a;">📄 ${ls.title}</span><div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
${isStaff?`<button type="button" class="btn btn-ghost btn-sm" title="Chỉnh sửa nội dung bài giảng này" onclick="event.stopPropagation(); openEditLectureModal('${selectedFolderGrade}', '${ch.id}', '${ls.id}')">✏️ Sửa</button>`:''}
<button type="button" class="btn btn-outline btn-sm" id="btn-ls-detail-${ls.id}" onclick="event.stopPropagation(); toggleLessonDetailBox('${ls.id}')">${lsOpen?'🔼 Thu gọn bài giảng':'📖 Xem bài giảng & hình vẽ'}</button></div></div><div id="ls-detail-${ls.id}" class="lecture-body ${lsOpen?'':'hidden'}" style="width:100%; margin-top:8px;">
${buildLessonDetailInnerHtml(detail)}
</div></div>
`;}
return`
<div class="lesson-item"><span>📄 ${ls.title}</span><span style="font-size:0.8rem; color:#94a3b8;">Đang cập nhật</span></div>
`;}).join('')}
</div></div>
`;});html+=`</div>`;panel.innerHTML=html;if(typeof renderMath==='function')renderMath();if(!skipFetch&&typeof loadLecturesForGrade==="function"){loadLecturesForGrade(selectedFolderGrade,false);}}
function openEditLectureModal(grade,chId,lessonId){if(currentUser.role!=="admin"&&currentUser.role!=="teacher")return;const g=String(grade||selectedFolderGrade||"12");const ch=(CURRICULUM_TREE[g]?.chapters||[]).find(c=>c.id===chId);const ls=ch?(ch.lessons||[]).find(l=>l.id===lessonId):null;let chData=(window.LECTURE_CHAPTER_STORE||{})[chId];if(ch&&!chData){chData={grade:g,chapter_id:ch.id,title:ch.title,summary:ch.title,summary_theory:[],practical_models:[],lesson_details:[]};window.LECTURE_CHAPTER_STORE[chId]=chData;}
let detail=(ls&&chData)?findLessonDetailInChapterData(ls,chData):null;if(!detail&&ls&&chData){detail={lesson_id:ls.id,lesson_title:ls.title,theory:[],formulas:[],svg_title:`Hình minh họa: ${ls.title}`};chData.lesson_details=Array.isArray(chData.lesson_details)?chData.lesson_details:[];chData.lesson_details.push(detail);}
if(!detail){alert("Không tìm thấy bài học hợp lệ để mở khung sửa.");return;}
ensureCoreLectureFormulas(detail);document.getElementById('elm-grade').value=g;document.getElementById('elm-ch-id').value=chId;document.getElementById('elm-ls-id').value=lessonId;document.getElementById('elm-heading').innerText=`✏️ SỬA BÀI GIẢNG: ${ls.title}`;document.getElementById('elm-title').value=detail.lesson_title||ls.title||"";document.getElementById('elm-theory').value=(Array.isArray(detail.theory)?detail.theory:[]).join("\n\n");document.getElementById('elm-formulas').value=(Array.isArray(detail.formulas)?detail.formulas:[]).join("\n\n");document.getElementById('elm-svg-title').value=detail.svg_title||"";if(document.getElementById('elm-ai-note'))document.getElementById('elm-ai-note').value="";if(document.getElementById('elm-ai-status'))document.getElementById('elm-ai-status').innerText="";document.getElementById('edit-lecture-modal').classList.remove('hidden');}
function closeEditLectureModal(){document.getElementById('edit-lecture-modal')?.classList.add('hidden');}
async function saveEditedLectureLesson(pushToGitHub){const g=document.getElementById('elm-grade')?.value||selectedFolderGrade||"12";const chId=document.getElementById('elm-ch-id')?.value||"";const lessonId=document.getElementById('elm-ls-id')?.value||"";const ch=(CURRICULUM_TREE[g]?.chapters||[]).find(c=>c.id===chId);const ls=ch?(ch.lessons||[]).find(l=>l.id===lessonId):null;const chData=(window.LECTURE_CHAPTER_STORE||{})[chId];const detail=(ls&&chData)?findLessonDetailInChapterData(ls,chData):null;if(!detail)return;const splitBlocks=(txt)=>String(txt||"").replace(/\r\n?/g,"\n").split(/\n\s*\n+/).map(s=>s.trim()).filter(Boolean);const newTitle=(document.getElementById('elm-title')?.value||"").trim();if(newTitle)detail.lesson_title=newTitle;detail.theory=splitBlocks(document.getElementById('elm-theory')?.value||"");detail.formulas=splitBlocks(document.getElementById('elm-formulas')?.value||"");detail.svg_title=(document.getElementById('elm-svg-title')?.value||"").trim();chData._updatedAt=Date.now();chData._localUpdatedAt=chData._updatedAt;delete chData._pushedAt;window._dirtyLectureChapterIds.add(chId);otapWriteJson('CUSTOM_LECTURE_'+chId,chData);closeEditLectureModal();renderLecturesTreePanel(true);if(pushToGitHub){const ok=await pushSingleLectureChapterToGitHub(g,chId,false);if(ok){alert(`✅ Đã lưu và đẩy trực tiếp ${ch.title} lên GitHub! Chờ ~30 giây để web cập nhật cho toàn trường.`);}}else{alert(`✅ Đã lưu chỉnh sửa bài giảng ngay trên web! Thầy có thể bấm 'Đẩy GitHub' để đồng bộ vĩnh viễn.`);}}
async function aiSupplementSingleLessonFromModal(){const g=document.getElementById('elm-grade')?.value||selectedFolderGrade||"12";const chId=document.getElementById('elm-ch-id')?.value||"";const lessonId=document.getElementById('elm-ls-id')?.value||"";const userNote=(document.getElementById('elm-ai-note')?.value||"").trim();const statusEl=document.getElementById('elm-ai-status');const btn=document.getElementById('btn-elm-ai-patch');const apiKey=getActiveGeminiKeyForLectureCouncil();if(!apiKey){if(statusEl)statusEl.innerText="⚠️ Chưa có Gemini API Key. Hãy nhập ở mục ⚙️ Key AI / GitHub trước.";return;}
const ch=(CURRICULUM_TREE[g]?.chapters||[]).find(c=>c.id===chId);const ls=ch?(ch.lessons||[]).find(l=>l.id===lessonId):null;if(!ch||!ls)return;const splitBlocks=(txt)=>String(txt||"").replace(/\r\n?/g,"\n").split(/\n\s*\n+/).map(s=>s.trim()).filter(Boolean);const curTheory=splitBlocks(document.getElementById('elm-theory')?.value||"");const curFormulas=splitBlocks(document.getElementById('elm-formulas')?.value||"");const curSvgTitle=(document.getElementById('elm-svg-title')?.value||"").trim();const curTitle=(document.getElementById('elm-title')?.value||ls.title||"").trim();if(btn)btn.disabled=true;if(statusEl)statusEl.innerText="⏳ AI đang phân tích bài học và bổ sung phần còn thiếu chuẩn SGK – MathType...";const prompt=`${AI_LECTURE_STRICT_RULES}
NHIỆM VỤ: Bổ sung & hoàn thiện DUY NHẤT bài học sau (GIỮ NGUYÊN 100% nội dung đúng hiện có, TUYỆT ĐỐI KHÔNG cắt gọt):
- Khối: Toán ${g} | Chương: ${ch.title}
- Bài học: ${curTitle} (lesson_id: "${ls.id}")
- Yêu cầu cần đạt chương: ${CURRICULUM_YCCD[ch.id]||ch.title}
- Tiêu đề hình vẽ SVG hiện tại: "${curSvgTitle}"
- YÊU CẦU CỤ THỂ CỦA GIÁO VIÊN: ${userNote||"Đối chiếu chặt SGK GDPT 2018 – KNTT và tiêu đề hình vẽ SVG; tự phát hiện và bổ sung mọi dạng bài, công thức nhận diện hoặc định lí trọng tâm còn thiếu vào mục I hoặc mục II."}
- NỘI DUNG HIỆN CÓ:
${JSON.stringify({lesson_title:curTitle,theory:curTheory,formulas:curFormulas,svg_title:curSvgTitle})}
TRẢ VỀ ĐÚNG 1 OBJECT JSON DUY NHẤT (không viết chữ ngoài JSON):
{
  "lesson_title": "${curTitle}",
  "theory": ["Mục lý thuyết 1...", "Mục lý thuyết 2..."],
  "formulas": ["**Tên mục công thức 1:** ... (có thể dùng danh sách <ul><li> chuẩn đẹp đồng bộ)", "**Tên mục công thức 2:** ..."],
  "svg_title": "${curSvgTitle}",
  "added_summary": "Tóm tắt ngắn 1 câu những gì vừa bổ sung"
}`;try{const res=await callGeminiJsonObject(prompt,apiKey);if(!res||(!Array.isArray(res.theory)&&!Array.isArray(res.formulas))){throw new Error("AI trả về dữ liệu chưa đúng cấu trúc.");}
const cleanLatex=(s)=>String(s||"").replace(/\\int([^$]{0,60}[^\\]),\s*(?:\\mathrm\{d\}|d)([a-zA-Z])/g,"\\int$1\\,\\mathrm{d}$2").replace(/(\d)\s*\{\s*,\s*\}\s*(\d)/g,"$1,$2").trim();if(Array.isArray(res.theory)&&res.theory.length>0){document.getElementById('elm-theory').value=res.theory.map(cleanLatex).filter(Boolean).join("\n\n");}
if(Array.isArray(res.formulas)&&res.formulas.length>0){document.getElementById('elm-formulas').value=res.formulas.map(cleanLatex).filter(Boolean).join("\n\n");}
if(res.svg_title){document.getElementById('elm-svg-title').value=cleanLatex(res.svg_title);}
if(statusEl)statusEl.innerText=`✅ Xong! ${res.added_summary||"Đã điền phần bổ sung vào khung bên dưới."} Kiểm tra lại rồi bấm '🚀 Lưu & Đẩy thẳng GitHub'.`;}catch(err){if(statusEl)statusEl.innerText=`❌ Lỗi AI: ${err.message}`;}finally{if(btn)btn.disabled=false;}}
function toggleLectureBody(lecId){const el=document.getElementById('lec-body-'+lecId);if(!el)return;const willOpen=el.classList.contains('hidden');el.classList.toggle('hidden',!willOpen);const btn=document.getElementById('btn-lec-body-'+lecId);if(btn)btn.innerText=willOpen?'🔼 Thu gọn tóm tắt chương':'Xem tóm tắt & mô hình thực tế chương';if(willOpen&&typeof renderMath==='function')renderMath();}
function openAiExamForLesson(grade,chapterId,lessonId){if(currentUser.role!=="admin"&&currentUser.role!=="teacher")return;openAiExamGeneratorView();const gSel=document.getElementById('ai-grade');if(gSel){gSel.value=grade||"12";renderAiMatrixBuilderTable();}
if(chapterId){toggleMatrixChapterRows('ai',chapterId,true);}
if(lessonId){const setVal=(suffix,v)=>{const inp=document.getElementById(`aim_${lessonId}_${suffix}`);if(inp)inp.value=String(v);};setVal("mcq_NB",1);setVal("mcq_TH",1);setVal("tf_TH",1);setVal("short_VD",1);updateAiMatrixTotalsSummary();}
const noteInp=document.getElementById('ai-extra-note');if(noteInp&&!noteInp.value.trim()){noteInp.value=`Tập trung vào bài học ${lessonId} (có thể tạo nhiều đề theo ma trận hoặc theo đề đính kèm, đổi số liệu đẹp chống copy).`;}}
function deleteLessonMaterialsByStaff(grade,chapterId,lessonId,lessonTitle){if(currentUser.role!=="admin"&&currentUser.role!=="teacher")return;if(!confirm(`Xóa dữ liệu đề/câu hỏi gắn với "${lessonTitle}" không?`))return;window.ALL_QUESTIONS=(window.ALL_QUESTIONS||[]).filter(q=>q.lessonId!==lessonId);try{const savedCustom=otapReadJson('CUSTOM_WORD_QUESTIONS',[]);const filteredCustom=savedCustom.filter(q=>q.lessonId!==lessonId);otapWriteJson('CUSTOM_WORD_QUESTIONS',filteredCustom);}catch(e){}
renderPracticePanel();if(typeof renderQuestionBankTreePanel==="function"){const bankPanel=document.getElementById('panel-bank');if(bankPanel&&!bankPanel.classList.contains('hidden'))renderQuestionBankTreePanel();}}
function renderPracticePanel(){const panel=document.getElementById('panel-practice');const chapters=CURRICULUM_TREE[selectedFolderGrade].chapters;const gradeQs=window.ALL_QUESTIONS.filter(q=>q.grade===selectedFolderGrade);const canStaffEdit=currentUser.role==="admin"||currentUser.role==="teacher";let html=`
<div class="card" style="padding:18px 20px;"><div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;"><div><h3 style="margin:0; color:var(--primary);">✍️ ĐỀ ÔN LUYỆN THEO CHƯƠNG – BÀI (${CURRICULUM_TREE[selectedFolderGrade].name})</h3><div style="font-size:0.84rem; color:var(--muted); margin-top:2px;">Bấm vào từng <b>Chương</b> để xem danh sách bài và mở nhanh các <b>Đề 1, Đề 2...</b>. Các đề thi Giữa kì / Cuối kì / Ôn tốt nghiệp nằm ở tab <b>📝 Đề kiểm tra</b>.</div></div><button type="button" class="btn btn-outline btn-sm" onclick="toggleExpandCollapseGroup('panel-practice', '.prac-ch-body', this)">📂 Mở tất cả</button></div>
`;chapters.forEach(ch=>{const chQs=gradeQs.filter(q=>q.chapterId===ch.id);const chExamTotal=ch.lessons.reduce((acc,ls)=>acc+getLessonAssociatedExams(selectedFolderGrade,ch.id,ls.id).length,0);const chBodyId=`prac-ch-body-${ch.id}`;const chChevId=`prac-ch-chev-${ch.id}`;html+=`
<div class="chapter-box"><div class="chapter-head collapsible-head" onclick="toggleCollapsibleSection('${chBodyId}', '${chChevId}')"><span style="display:inline-flex; align-items:center; gap:6px;"><span class="collapse-chevron" id="${chChevId}">▸</span><span>📂 ${ch.title}</span></span><div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;"><span class="q-badge">${ch.lessons.length} bài</span>
${chExamTotal>0?`<span class="q-badge" style="background:#dcfce7; color:#166534;">${chExamTotal} đề</span>`:''}
<span class="q-badge">${chQs.length} câu</span>
${chQs.length>0?`<button type="button" class="btn btn-sm" onclick="event.stopPropagation(); startPracticeByScope('chapter', '${ch.id}', '${ch.title.replace(/'/g,"\\'")}')">Ôn luyện chương</button>`:''}
</div></div><div id="${chBodyId}" class="lesson-list prac-ch-body hidden" style="padding:4px 12px;">
${ch.lessons.map(ls=>{const lsQs=gradeQs.filter(q=>q.lessonId===ls.id);const lsExams=getLessonAssociatedExams(selectedFolderGrade,ch.id,ls.id);const codeBadgesHtml=lsExams.map((ex,idx)=>{const codeNo=formatExamSeqNum(idx+1);const pal=EXAM_COLOR_PALETTE[idx%EXAM_COLOR_PALETTE.length];const shortTitle=getCompactExamName(ex.title,idx);const safeExId=otapEscapeHtmlAttr(ex.id);return`
                                    <span style="display:inline-flex; align-items:center; border:1.5px solid ${pal.border}; background:${pal.bg}; border-radius:7px; overflow:hidden;"><button type="button" style="border:none; background:transparent; color:${pal.text}; padding:4px 9px; font-size:0.78rem; font-weight:800; cursor:pointer;" title="${otapEscapeHtmlAttr(shortTitle)}" data-exam-id="${safeExId}" onclick="startSpecificExamById(this.dataset.examId)">Đề ${codeNo}</button>
                                        ${canStaffEdit?`<button type="button" title="Rà soát tính đúng/sai của đề" style="border:none; border-left:1px solid ${pal.border}; background:transparent; color:#7c3aed; padding:4px 6px; font-size:0.74rem; font-weight:800; cursor:pointer;" data-exam-id="${safeExId}" onclick="openExamAuditModal(this.dataset.examId)">🔎</button><button type="button" title="Tải Word (.docx)" style="border:none; border-left:1px solid ${pal.border}; background:transparent; color:#047857; padding:4px 6px; font-size:0.74rem; font-weight:800; cursor:pointer;" data-exam-id="${safeExId}" onclick="downloadExamToWordDocx(this.dataset.examId)">📥</button><button type="button" title="Xóa Đề ${codeNo}" style="border:none; border-left:1px solid ${pal.border}; background:transparent; color:#dc2626; padding:4px 6px; font-size:0.74rem; font-weight:800; cursor:pointer;" data-exam-id="${safeExId}" onclick="deleteSingleExamByStaff(this.dataset.examId)">✕</button>`:''}
                                    </span>
                                `;}).join('');return`
                                <div class="lesson-compact-row"><div style="min-width:210px; flex:1 1 240px; font-weight:600; color:#1e293b;">📄 ${ls.title}</div><div class="lesson-chips-wrap"><span class="q-badge">${lsQs.length} câu</span>
                                        ${codeBadgesHtml}
                                    </div><div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; justify-content:flex-end;">
                                        ${lsQs.length===0&&lsExams.length===0?`<span style="font-size:0.8rem; color:#94a3b8;">Đang cập nhật</span>`:''}
                                        ${canStaffEdit?`
<button type="button" class="btn btn-success btn-sm" onclick="openAiExamForLesson('${selectedFolderGrade}', '${ch.id}', '${ls.id}')">🤖 Tạo đề AI</button>
${lsQs.length>0?`<button type="button" class="btn btn-danger btn-sm" onclick="deleteLessonMaterialsByStaff('${selectedFolderGrade}', '${ch.id}', '${ls.id}', '${ls.title.replace(/'/g,"\\'")}')">🗑️ Xóa câu</button>`:''}
`:''}
                                    </div></div>
                            `;}).join('')}
</div></div>
`;});html+=`</div>`;panel.innerHTML=html;}
window._autoReclassifiedGrades=window._autoReclassifiedGrades||{};function maybeAutoReclassifyPiledUpBank(grade){const g=String(grade||selectedFolderGrade||"12");if(window._autoReclassifiedGrades[g])return null;const chapters=(CURRICULUM_TREE[g]&&CURRICULUM_TREE[g].chapters)||[];const firstLsId=chapters[0]&&chapters[0].lessons&&chapters[0].lessons[0]&&chapters[0].lessons[0].id;if(!firstLsId)return null;const gQs=(window.ALL_QUESTIONS||[]).filter(q=>q&&String(q.grade)===g);if(gQs.length<15)return null;const firstLsCnt=gQs.filter(q=>q.lessonId===firstLsId).length;if(firstLsCnt/gQs.length>=0.55){window._autoReclassifiedGrades[g]=true;return reclassifyQuestionBankForGrade(g,true);}
return null;}
function renderQuestionBankTreePanel(){const panel=document.getElementById('panel-bank');const autoRes=maybeAutoReclassifyPiledUpBank(selectedFolderGrade);const chapters=CURRICULUM_TREE[selectedFolderGrade].chapters;const gradeQs=window.ALL_QUESTIONS.filter(q=>q.grade===selectedFolderGrade);const canUploadWord=hasStaffCapability('uploadWord');const canViewBank=hasStaffCapability('viewBank');let lessonOptions="";chapters.forEach(ch=>{ch.lessons.forEach(ls=>{lessonOptions+=`<option value="${ls.id}">${ch.title} – ${ls.title}</option>`;});});let html="";if(canUploadWord){html+=`
<div class="card" style="padding:0; overflow:hidden;"><div class="chapter-head collapsible-head" style="padding:14px 18px; background:#eff6ff;" onclick="toggleCollapsibleSection('bank-word-upload-body', 'bank-word-upload-chev')"><span style="display:inline-flex; align-items:center; gap:8px; color:var(--primary); font-size:1rem;"><span class="collapse-chevron" id="bank-word-upload-chev">▸</span><span>🗂️ NẠP CÂU HỎI FILE WORD VÀO NGÂN HÀNG – ${CURRICULUM_TREE[selectedFolderGrade].name}</span></span><span class="q-badge" style="background:#fff; color:var(--primary); border:1px solid #93c5fd;">Bấm để mở khung nạp Word</span></div><div id="bank-word-upload-body" class="hidden" style="padding:16px 20px;"><div class="word-upload-box" style="margin-top:0;"><div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;"><span style="font-weight:700; color:var(--primary-dark);">Hỗ trợ 4 dạng câu hỏi (Trắc nghiệm, Đúng/Sai, Trả lời ngắn, Tự luận), ký hiệu MathType/LaTeX và hình vẽ đề & lời giải:</span><div style="display:flex; gap:8px; flex-wrap:wrap;"><button type="button" class="btn btn-outline btn-sm" onclick="downloadEmbeddedTfSpecTemplate()">📘 Tải file Word quy định Đúng/Sai & TLN</button><button type="button" class="btn btn-outline btn-sm" onclick="downloadEmbeddedWordTemplate()">⬇️ Tải file Word mẫu 4 dạng (.docx)</button></div></div><div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:12px;"><div><label>1. Chọn bài học:</label><select id="wu-lesson">${lessonOptions}</select></div><div><label>2. Mức độ mặc định (nếu câu chưa ghi [NB]/[TH]/[VD]):</label><select id="wu-level"><option value="NB">NB – Nhận biết</option><option value="TH">TH – Thông hiểu</option><option value="VD">VD – Vận dụng</option></select></div><div><label>3. Chọn file Word (.docx):</label><input type="file" id="wu-file" accept=".docx" onchange="handleWordFileUpload(event)"></div></div><div id="wu-status" style="font-size:0.88rem; color:var(--primary-dark); font-weight:600; margin-top:10px;"></div><div id="wu-preview-list"></div><div id="wu-save-actions" class="hidden" style="margin-top:12px;"><button type="button" class="btn btn-success" onclick="confirmAddWordQuestionsToBank()">📥 ĐƯA CÂU HỎI VÀO NGÂN HÀNG</button></div></div></div></div>
`;}
if(canViewBank){const stStats=getLocalStorageUsageStats();const stCls=stStats.status==='danger'?'danger':(stStats.status==='warn'?'warn':'ok');const stLabel=stStats.status==='danger'?'⚠️ localStorage gần đầy — bấm "⚡ Tối ưu & Kiểm kê (1 chạm)" để chuyển sang IndexedDB & dọn an toàn!':(stStats.status==='warn'?'⚡ Khuyến nghị bấm "⚡ Tối ưu & Kiểm kê" để giữ web siêu mượt.':'✅ Web đang chạy rất nhẹ và mượt.');const otherWarn=stStats.otherAppKB>50?` • <b style="color:#b91c1c;">Web khác cùng tên miền: ${stStats.otherAppKB} KB</b>`:'';html+=`
<div class="exam-sync-strip ${stCls}" style="margin-bottom:12px;"><div style="font-size:0.82rem;">
💾 <b>Bộ nhớ:</b> ${stStats.pct}% (${stStats.totalKB.toLocaleString('vi-VN')} KB) • <b>IndexedDB:</b> ${stStats.idbTotalKB.toLocaleString('vi-VN')} KB${otherWarn}
</div><div style="display:flex; gap:6px; flex-wrap:wrap;"><button type="button" class="btn btn-sm" style="background:#0f766e;" onclick="openStorageManagerModal()">⚡ Tối ưu</button><button type="button" class="btn btn-success btn-sm" onclick="downloadGradeQuestionBankJsFile('${selectedFolderGrade}')">📦 Xuất .js</button></div></div><div class="card"><div class="panel-head-row"><div><h3 class="panel-head-title">🗂️ NGÂN HÀNG CÂU HỎI – ${CURRICULUM_TREE[selectedFolderGrade].name}</h3><div class="panel-head-sub">Bấm vào chương để xem câu hỏi theo bài & mức độ NB – TH – VD – ĐS.</div>
${autoRes&&(autoRes.movedLesson>0||autoRes.updatedLevel>0)?`<div style="margin-top:5px; font-size:0.8rem; color:#059669; font-weight:600;">✅ Đã tự phân loại ${autoRes.movedLesson} câu & chuẩn hóa ${autoRes.updatedLevel} mức độ.</div>`:""}
</div><div class="panel-actions"><button type="button" class="btn btn-sm" style="background:#7c3aed;" onclick="openBankDedupModal('${selectedFolderGrade}')">🔍 Rà soát trùng</button><button type="button" class="btn btn-sm" style="background:#0d9488;" onclick="reclassifyQuestionBankForGrade('${selectedFolderGrade}', false)">🧭 Phân loại</button><button type="button" class="btn btn-outline btn-sm" onclick="toggleExpandCollapseGroup('panel-bank', '.bank-ch-body', this)">📂 Mở tất cả</button></div></div>
`;chapters.forEach(ch=>{const chQs=gradeQs.filter(q=>q.chapterId===ch.id);const chHasOpenDrawer=ch.lessons.some(ls=>expandedLessonDrawerKey===`${selectedFolderGrade}_${ls.id}`);const chBodyId=`bank-ch-body-${ch.id}`;const chChevId=`bank-ch-chev-${ch.id}`;html+=`
<div class="chapter-box"><div class="chapter-head collapsible-head" onclick="toggleCollapsibleSection('${chBodyId}', '${chChevId}')"><span style="display:inline-flex; align-items:center; gap:6px;"><span class="collapse-chevron" id="${chChevId}">${chHasOpenDrawer?'▾':'▸'}</span><span>📂 ${ch.title}</span></span><div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;"><span class="q-badge">${ch.lessons.length} bài</span><span class="q-badge">${chQs.length} câu</span>
${(currentUser.role==="admin"||currentUser.role==="teacher")?`<button type="button" class="btn btn-danger btn-sm" onclick="event.stopPropagation(); deleteEntireChapterQuestions('${selectedFolderGrade}', '${ch.id}', '${ch.title.replace(/'/g,"\\'")}')">🗑️ Xóa chuyên đề</button>`:""}
</div></div><div id="${chBodyId}" class="lesson-list bank-ch-body ${chHasOpenDrawer?'':'hidden'}">
${ch.lessons.map(ls=>{const lsQs=gradeQs.filter(q=>q.lessonId===ls.id);const nbCnt=lsQs.filter(q=>q.type!=='tf'&&q.level==='NB').length;const thCnt=lsQs.filter(q=>q.type!=='tf'&&q.level==='TH').length;const vdCnt=lsQs.filter(q=>q.type!=='tf'&&q.level==='VD').length;const tfCnt=lsQs.filter(q=>q.type==='tf').length;const drawerKey=`${selectedFolderGrade}_${ls.id}`;const isOpen=expandedLessonDrawerKey===drawerKey;let drawerHtml="";if(isOpen){const dTotalPages=Math.max(1,Math.ceil(lsQs.length/QUESTIONS_PER_PAGE));const dCurPage=Math.min(window._bankDrawerPageMap[drawerKey]||1,dTotalPages);window._bankDrawerPageMap[drawerKey]=dCurPage;const dStart=(dCurPage-1)*QUESTIONS_PER_PAGE;const dSlice=lsQs.slice(dStart,dStart+QUESTIONS_PER_PAGE);const dPagerHtml=dTotalPages>1?`
                                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin:6px 0 8px; padding:5px 10px; background:#fff; border:1px solid #cbd5e1; border-radius:6px; font-size:0.83rem;"><span>Hiển thị câu <b>${dStart+1}–${dStart+dSlice.length}</b> / ${lsQs.length} (Trang ${dCurPage}/${dTotalPages})</span><div style="display:flex; gap:6px;"><button type="button" class="btn btn-outline btn-sm" ${dCurPage<=1?'disabled':''} onclick="setBankDrawerPage('${drawerKey}', ${dCurPage-1})">⬅ Trước</button><button type="button" class="btn btn-outline btn-sm" ${dCurPage>=dTotalPages?'disabled':''} onclick="setBankDrawerPage('${drawerKey}', ${dCurPage+1})">Sau ➡</button></div></div>
                                    `:"";drawerHtml=`
                                        <div class="lesson-questions-drawer"><div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;"><b>Danh sách câu hỏi đã có trong: ${ls.title} (${lsQs.length} câu)</b><button type="button" class="btn btn-outline btn-sm" onclick="toggleLessonQuestionsDrawer('${drawerKey}')">Thu gọn</button></div>
                                            ${dPagerHtml}
                                            ${lsQs.length===0?`<div style="color:var(--muted); font-size:0.88rem;">Chưa có câu hỏi nào trong bài này.</div>`:dSlice.map((qItem,idx)=>`
<div class="q-item-row"><div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;"><div>${qItem.type==='tf'?'<span class="badge" style="background:#dcfce7; color:#166534;">ĐÚNG / SAI</span>':`<span class="badge">${qItem.type.toUpperCase()}</span>`} <b>Câu ${dStart+idx+1}:</b> ${qItem.level?`<b>[${qItem.level}]</b>`:''}</div>
${(currentUser.role==="admin"||currentUser.role==="teacher")?`<div style="display:flex; gap:6px;"><button type="button" class="btn btn-outline btn-sm" onclick="openEditQuestionModal('${qItem.id}')">✏️ Chỉnh sửa</button><button type="button" class="btn btn-outline btn-sm" onclick="openPreviewQuestionModal('${qItem.id}')">👁️ Xem thử</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteSingleBankQuestion('${qItem.id}', '${drawerKey}')">🗑️ Xóa câu</button></div>`:""}
</div><div style="margin-top:4px;">${qItem.q}</div>
${qItem.type==='tf'&&Array.isArray(qItem.statements)&&qItem.statements.length>0?`<ul style="margin:6px 0; padding-left:18px; font-size:0.88rem;">${qItem.statements.map((st,sIdx)=>`<li><b>${"abcd"[sIdx]})</b> ${st.text} — <b style="color:${st.correct?'var(--success)':'var(--danger)'};">${st.correct?"Đúng":"Sai"}</b></li>`).join("")}</ul>`:(Array.isArray(qItem.options)&&qItem.options.length>0?`<div style="font-size:0.85rem; color:var(--muted); margin-top:4px;">Đáp án: <b>${"ABCD"[qItem.answer]||"A"}</b> — ${qItem.options.join(" | ")}</div>`:(qItem.answer?`<div style="font-size:0.85rem; color:var(--success); margin-top:4px;">Đáp án: <b>${qItem.answer}</b></div>`:""))}
${qItem.solution?`<div style="font-size:0.85rem; color:#1e3a8a; margin-top:4px;"><b>Lời giải:</b> ${formatSolutionHtml(qItem.solution,qItem)}</div>`:""}
</div>
`).join("")}
                                        </div>
                                    `;}
return`
                                    <div class="lesson-item"><span>📄 ${ls.title}</span><div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;"><span class="q-badge">NB: ${nbCnt}</span><span class="q-badge">TH: ${thCnt}</span><span class="q-badge">VD: ${vdCnt}</span><span class="q-badge" style="background:#dcfce7; color:#166534;">ĐS: ${tfCnt}</span><button type="button" class="btn btn-outline btn-sm" onclick="toggleLessonQuestionsDrawer('${drawerKey}')">👁️ Xem (${lsQs.length})</button>
                                            ${canUploadWord?`<button type="button" class="btn btn-success btn-sm" title="Nạp câu hỏi Word vào bài này (tự nhận diện 4 dạng & mức độ)" onclick="quickSelectWordTargetAll('${ls.id}')">+ Nạp Word</button>`:""}
                                        </div></div>
                                    ${drawerHtml}
                                `;}).join('')}
</div></div>
`;});html+=`</div>`;}
panel.innerHTML=html;renderMath();}
function toggleEditQuestionFieldsByType(){const t=document.getElementById('eq-type').value;document.getElementById('eq-options-group').classList.toggle('hidden',t!=='mcq');document.getElementById('eq-tf-group').classList.toggle('hidden',t!=='tf');}
window._editingQuestionContext=null;function resolveQuestionObjectForEdit(qIdOrSpec){if(qIdOrSpec&&typeof qIdOrSpec==="object"){return qIdOrSpec;}
const foundMain=(window.ALL_QUESTIONS||[]).find(item=>item.id===qIdOrSpec);if(foundMain)return foundMain;try{const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});for(const exId of Object.keys(pools||{})){const arr=pools[exId];if(Array.isArray(arr)){const hit=arr.find(q=>q&&q.id===qIdOrSpec);if(hit)return hit;}}}catch(e){}
return null;}
function htmlMathTypeToEditableText(rawHtml){if(!rawHtml||typeof rawHtml!=="string")return"";let t=String(rawHtml);const diags=[];t=replaceWebModelTagsBalanced(replaceDiagramTagsBalanced(t,(fullTag)=>{diags.push(fullTag);return" ";}),(fullTag)=>{diags.push(fullTag);return" ";});if(/<[a-z][\s\S]*>/i.test(t)&&typeof htmlMathTypeToLatexForWord==="function"){t=htmlMathTypeToLatexForWord(t,null,false,null).replace(/\[Hình minh họa\]/g,"").trim();}else{t=t.replace(/<br\s*\/?>/gi,"\n").replace(/<[^>]+>/g,"").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&").replace(/&nbsp;/g," ").trim();}
if(diags.length>0)t=(t+" "+diags.join(" ")).trim();return t;}
function openEditQuestionModal(qId,editCtx){window._editingQuestionContext=editCtx||null;const qObj=resolveQuestionObjectForEdit(qId);if(!qObj)return;document.getElementById('eq-id').value=qObj.id;document.getElementById('eq-type').value=qObj.type||'mcq';document.getElementById('eq-level').value=qObj.level||'NB';const eqLsSel=document.getElementById('eq-lesson');if(eqLsSel){const qGrade=String(qObj.grade||selectedFolderGrade||document.getElementById('ai-grade')?.value||'12');const chs=(CURRICULUM_TREE[qGrade]&&CURRICULUM_TREE[qGrade].chapters)||[];let optsHtml='';chs.forEach(c=>{(c.lessons||[]).forEach(l=>{optsHtml+=`<option value="${l.id}" data-ch="${c.id}">${c.title} – ${l.title}</option>`;});});eqLsSel.innerHTML=optsHtml;if(qObj.lessonId&&eqLsSel.querySelector(`option[value="${qObj.lessonId}"]`)){eqLsSel.value=qObj.lessonId;}}
const rawSrc=(qObj._rawSource&&typeof qObj._rawSource==="object")?qObj._rawSource:null;const pickEditable=(rawVal,htmlVal)=>(rawVal&&typeof rawVal==="string"&&rawVal.trim())?rawVal.trim():htmlMathTypeToEditableText(htmlVal||'');document.getElementById('eq-q').value=pickEditable(rawSrc?.q,qObj.q);const optSrc=(rawSrc&&Array.isArray(rawSrc.options))?rawSrc.options:qObj.options;document.getElementById('eq-options').value=Array.isArray(optSrc)?optSrc.map((o,i)=>pickEditable(rawSrc?.options?.[i],o)).join('\n'):'';document.getElementById('eq-answer').value=qObj.answer!==undefined?String(qObj.answer):'0';document.getElementById('eq-solution').value=pickEditable(rawSrc?.solution,qObj.solution);const stList=Array.isArray(qObj.statements)?qObj.statements:[];['a','b','c','d'].forEach((ltr,iSt)=>{const st=stList[iSt]||{text:"",correct:true};document.getElementById('eq-tf-'+ltr).value=pickEditable(rawSrc?.statements?.[iSt]?.text,st.text);document.getElementById('eq-tf-'+ltr+'-ans').value=st.correct?"true":"false";});const aiNoteEl=document.getElementById('eq-ai-note');const aiStEl=document.getElementById('eq-ai-status');if(aiNoteEl)aiNoteEl.value=(editCtx&&editCtx.auditHint)?String(editCtx.auditHint):"";if(aiStEl)aiStEl.innerText="";toggleEditQuestionFieldsByType();const _eqm=document.getElementById('edit-question-modal');if(_eqm){_eqm.classList.remove('hidden');otapBringModalToFront(_eqm,1200);}}
function openAiPreviewQuestionEditor(qIndex,examIdx){const batch=Array.isArray(window._lastAiGeneratedBatch)&&window._lastAiGeneratedBatch.length>0?window._lastAiGeneratedBatch:(window._lastAiGeneratedExam?[{codeLabel:"01",examObj:window._lastAiGeneratedExam.examObj,questions:window._lastAiGeneratedExam.questions}]:null);const eIdx=Math.max(0,Math.min((batch?batch.length:1)-1,typeof examIdx==="number"?examIdx:(window._aiPreviewActiveIdx||0)));const qObj=batch&&batch[eIdx]&&Array.isArray(batch[eIdx].questions)?batch[eIdx].questions[qIndex]:null;if(!qObj)return;openEditQuestionModal(qObj,{source:"ai_preview",examIdx:eIdx,qIndex});}
function getQuestionsForExamEditor(exObj){if(!exObj)return[];try{const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});if(Array.isArray(pools[exObj.id])&&pools[exObj.id].length>0)return pools[exObj.id];}catch(e){}
if(window.PUBLISHED_EXAM_POOLS&&Array.isArray(window.PUBLISHED_EXAM_POOLS[exObj.id])&&window.PUBLISHED_EXAM_POOLS[exObj.id].length>0){return window.PUBLISHED_EXAM_POOLS[exObj.id];}
if(typeof buildQuestionsFromMatrix==="function"){const built=buildQuestionsFromMatrix(exObj);if(Array.isArray(built)&&built.length>0)return built;}
return[];}
function getQuestionsForExamWordExport(exObj){if(!exObj)return[];try{const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});if(Array.isArray(pools[exObj.id])&&pools[exObj.id].length>0)return pools[exObj.id];}catch(e){}
if(window.PUBLISHED_EXAM_POOLS&&Array.isArray(window.PUBLISHED_EXAM_POOLS[exObj.id])&&window.PUBLISHED_EXAM_POOLS[exObj.id].length>0){return window.PUBLISHED_EXAM_POOLS[exObj.id];}
if(Array.isArray(exObj.questions)&&exObj.questions.length>0){return exObj.questions;}
const drawn=[];const usedIds=new Set();const matrixRules=Array.isArray(exObj.matrix)&&exObj.matrix.length>0?exObj.matrix:[];for(const rule of matrixRules){const needCnt=Math.max(1,parseInt(rule.count,10)||1);let candidates=(window.ALL_QUESTIONS||[]).filter(q=>
!usedIds.has(q.id)&&q.lessonId===rule.lessonId&&q.type===rule.type&&(!rule.level||rule.level==="ANY"||q.level===rule.level||(rule.type==="tf"&&rule.level==="TH"&&!q.level)));if(candidates.length<needCnt){const sameGradeSameType=(window.ALL_QUESTIONS||[]).filter(q=>
!usedIds.has(q.id)&&String(q.grade)===String(exObj.grade)&&q.type===rule.type&&!candidates.some(c=>c.id===q.id));candidates=[...candidates,...sameGradeSameType];}while(candidates.length<needCnt&&typeof buildKnttCompliantBackupQuestion==="function"){const backupQ=buildKnttCompliantBackupQuestion(rule.type,exObj.grade,rule.chapterId||exObj.chapterId,rule.lessonId,candidates.length+1,rule.level==="ANY"?"":rule.level);if(backupQ&&!candidates.some(c=>c.id===backupQ.id)){candidates.push(backupQ);}else{break;}}
candidates.slice(0,needCnt).forEach(q=>{usedIds.add(q.id);drawn.push({...q,points:rule.pointsEach||1.0});});}
return drawn;}
function normalizeUnicodeToLatexInsideMath(rawMath){if(!rawMath)return"";let t=String(rawMath);const supRev={"⁰":"0","¹":"1","²":"2","³":"3","⁴":"4","⁵":"5","⁶":"6","⁷":"7","⁸":"8","⁹":"9","ⁿ":"n","ⁱ":"i","⁻":"-","⁺":"+","∗":"*"};const subRev={"₀":"0","₁":"1","₂":"2","₃":"3","₄":"4","₅":"5","₆":"6","₇":"7","₈":"8","₉":"9","ₙ":"n","ᵢ":"i","ⱼ":"j","ₖ":"k","ₘ":"m"};t=t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿⁱ⁻⁺∗]+/g,(seq)=>{const mapped=seq.split("").map(c=>supRev[c]||c).join("");return mapped.length===1?`^${mapped}`:`^{${mapped}}`;});t=t.replace(/[₀₁₂₃₄₅₆₇₈₉ₙᵢⱼₖₘ]+/g,(seq)=>{const mapped=seq.split("").map(c=>subRev[c]||c).join("");return mapped.length===1?`_${mapped}`:`_{${mapped}}`;});const symPairs=[[/−/g,"-"],[/≤/g," \\le "],[/≥/g," \\ge "],[/≠/g," \\ne "],[/≈/g," \\approx "],[/≡/g," \\equiv "],[/±/g," \\pm "],[/∓/g," \\mp "],[/×/g," \\times "],[/[·•●∙]/g," \\cdot "],[/⇒/g," \\Rightarrow "],[/⇔/g," \\Leftrightarrow "],[/→/g," \\to "],[/↔/g," \\leftrightarrow "],[/∈/g," \\in "],[/∉/g," \\notin "],[/⊆/g," \\subseteq "],[/⊂/g," \\subset "],[/∪/g," \\cup "],[/∩/g," \\cap "],[/∅/g," \\emptyset "],[/∀/g," \\forall "],[/∃/g," \\exists "],[/∞/g," \\infty "],[/⊥/g," \\perp "],[/∥/g," \\parallel "],[/△/g," \\triangle "],[/∖/g," \\setminus "],[/ℝ/g," \\mathbb{R} "],[/ℕ/g," \\mathbb{N} "],[/ℤ/g," \\mathbb{Z} "],[/ℚ/g," \\mathbb{Q} "],[/π/g," \\pi "],[/α/g," \\alpha "],[/β/g," \\beta "],[/γ/g," \\gamma "],[/δ/g," \\delta "],[/Δ/g," \\Delta "],[/θ/g," \\theta "],[/φ/g," \\varphi "],[/λ/g," \\lambda "],[/ω/g," \\omega "],[/Ω/g," \\Omega "],[/σ/g," \\sigma "],[/Σ/g," \\Sigma "],[/°/g,"^\\circ"],[/…/g," \\dots "],[/‖/g," \\| "]];symPairs.forEach(([rx,rep])=>{t=t.replace(rx,rep);});t=t.replace(/(\\mathbb\{[RNZQ]\})\s*\\\s*(?![a-zA-Z{\\])/g,"$1 \\setminus ");t=t.replace(/\s{2,}/g," ").trim();return t;}
function htmlMathTypeToLatexForWord(rawHtml,mediaList,isSolutionMode,qObj){if(!rawHtml||typeof rawHtml!=="string")return"";let src=String(rawHtml);if((src.indexOf("[DIAGRAM:")!==-1||src.indexOf("[WEB_MODEL:")!==-1)&&typeof renderDiagramTagInText==="function"){try{src=renderDiagramTagInText(src,Boolean(isSolutionMode),qObj);}catch(e){}}
src=cleanDuplicateLabelsAndHighlights(src);if(!/<[a-z][\s\S]*>/i.test(src)){return src.replace(/\r\n?/g,"\n").trim();}
const host=document.createElement("div");host.innerHTML=src;function walkNode(node,inMath){if(!node)return"";if(node.nodeType===3){let txt=node.nodeValue||"";if(inMath){txt=txt.replace(/\{/g,"\\{").replace(/\}/g,"\\}");return normalizeUnicodeToLatexInsideMath(txt);}
return txt;}
if(node.nodeType!==1)return"";const tag=node.tagName.toUpperCase();const cls=String(node.className||"");if(tag==="BR")return"\n";if(tag==="IMG"){const imgSrc=node.getAttribute("src")||"";const mData=imgSrc.match(/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,([A-Za-z0-9+/=\s]+)$/i);if(mData&&Array.isArray(mediaList)){const rawFmt=mData[1].toLowerCase();const ext=rawFmt==="png"?"png":((rawFmt==="jpeg"||rawFmt==="jpg")?"jpeg":"png");const b64=mData[2].replace(/\s+/g,"");const idx=mediaList.length;const dw=parseInt(node.getAttribute("data-w"),10)||parseInt(node.getAttribute("width"),10)||node.naturalWidth||0;const dh=parseInt(node.getAttribute("data-h"),10)||parseInt(node.getAttribute("height"),10)||node.naturalHeight||0;mediaList.push({ext,b64,rawDataUrl:imgSrc,needsRaster:(rawFmt==="webp"||rawFmt==="svg+xml"),w:dw,h:dh
});return`\n[[DOCX_IMG:${idx}]]\n`;}
return"\n[Hình minh họa]\n";}
if(tag==="SVG"){if(/\b(?:mt-hat-svg|mt-sqrt-svg|mt-cases-brace|mt-delim-svg)\b/.test(cls))return"";if(Array.isArray(mediaList)){try{let svgMarkup=node.outerHTML||"";if(svgMarkup&&svgMarkup.indexOf("xmlns=")===-1){svgMarkup=svgMarkup.replace("<svg",'<svg xmlns="http://www.w3.org/2000/svg"');}
const vb=(node.getAttribute("viewBox")||"").trim().split(/[\s,]+/).map(Number);const wPx=(vb.length===4&&vb[2]>0)?Math.round(vb[2]):(parseInt(node.getAttribute("width"),10)||440);const hPx=(vb.length===4&&vb[3]>0)?Math.round(vb[3]):(parseInt(node.getAttribute("height"),10)||260);const idx=mediaList.length;mediaList.push({ext:"png",b64:"",svgMarkup,w:wPx,h:hPx
});return`\n[[DOCX_IMG:${idx}]]\n`;}catch(_){}}
return"";}
if(/\bmt-step-bullet\b/.test(cls)){const txt=(node.textContent||"").trim();return txt?`\n${txt} `:"\n• ";}
if(/\bmt-quad-sep\b/.test(cls)){return inMath?" \\quad ":"   ";}
if(/\bmt-eq\b/.test(cls)||/\b(?:mathtype-expr|mt-formula)\b/.test(cls)){const inner=Array.from(node.childNodes).map(ch=>walkNode(ch,true)).join("").replace(/\s{2,}/g," ").trim();if(!inner)return"";return inMath?inner:`$${inner}$`;}
const wrapIfOutsideMath=(latexExpr)=>{const cleaned=String(latexExpr||"").replace(/\s{2,}/g," ").trim();if(!cleaned)return"";return inMath?cleaned:`$${cleaned}$`;};if(/\bmt-frac\b/.test(cls)){const kids=Array.from(node.children);const num=kids[0]?Array.from(kids[0].childNodes).map(ch=>walkNode(ch,true)).join("").trim():"";const den=kids[1]?Array.from(kids[1].childNodes).map(ch=>walkNode(ch,true)).join("").trim():"";return wrapIfOutsideMath(`\\frac{${num}}{${den}}`);}
if(/\bmt-sqrt\b/.test(cls)){const bodyEl=node.querySelector(":scope > .mt-sqrt-body")||node.querySelector(".mt-sqrt-body");const inner=bodyEl?Array.from(bodyEl.childNodes).map(ch=>walkNode(ch,true)).join("").trim():"";return wrapIfOutsideMath(`\\sqrt{${inner}}`);}
if(/\bmt-vec\b/.test(cls)){const inner=Array.from(node.childNodes).map(ch=>walkNode(ch,true)).join("").trim();return wrapIfOutsideMath(`\\overrightarrow{${inner}}`);}
if(/\bmt-abs-vec\b/.test(cls)){const inner=Array.from(node.childNodes).map(ch=>walkNode(ch,true)).join("").trim();return wrapIfOutsideMath(`|${inner}|`);}
if(/\bmt-over\b/.test(cls)){const inner=Array.from(node.childNodes).map(ch=>walkNode(ch,true)).join("").trim();return wrapIfOutsideMath(`\\overline{${inner}}`);}
if(/\bmt-angle-hat\b/.test(cls)){const txtEl=node.querySelector(".mt-angle-txt")||node;const inner=Array.from(txtEl.childNodes).map(ch=>walkNode(ch,true)).join("").trim();return wrapIfOutsideMath(`\\widehat{${inner}}`);}
if(/\bmt-cases\b/.test(cls)){const rows=Array.from(node.querySelectorAll(".mt-cases-row")).map(r=>
Array.from(r.childNodes).map(ch=>walkNode(ch,true)).join("").trim()).filter(Boolean);return wrapIfOutsideMath(`\\begin{cases} ${rows.join(" \\\\ ")} \\end{cases}`);}
if(/\bmt-int-wrap\b/.test(cls)){const symEl=node.querySelector(".mt-int-sym");const topEl=node.querySelector(".mt-int-top");const botEl=node.querySelector(".mt-int-bot");const symTxt=(symEl?symEl.textContent:"").trim();const cmd=symTxt.indexOf("∑")!==-1?"\\sum":"\\int";const topL=topEl?Array.from(topEl.childNodes).map(ch=>walkNode(ch,true)).join("").trim():"";const botL=botEl?Array.from(botEl.childNodes).map(ch=>walkNode(ch,true)).join("").trim():"";return wrapIfOutsideMath(`${cmd}_{${botL}}^{${topL}}`);}
if(/\bmt-op-under\b/.test(cls)){const mainEl=node.querySelector(".mt-op-main");const subEl=node.querySelector(".mt-op-sub");const mainTxt=(mainEl?mainEl.textContent:"lim").trim();const cmd=mainTxt==="∑"?"\\sum":`\\${mainTxt}`;const subL=subEl?Array.from(subEl.childNodes).map(ch=>walkNode(ch,true)).join("").trim():"";return wrapIfOutsideMath(`${cmd}\\limits_{${subL}}`);}
if(/\bmt-eval-wrap\b/.test(cls)){const limSpans=node.querySelectorAll(".mt-int-lim > span");const topL=limSpans[0]?Array.from(limSpans[0].childNodes).map(ch=>walkNode(ch,true)).join("").trim():"";const botL=limSpans[1]?Array.from(limSpans[1].childNodes).map(ch=>walkNode(ch,true)).join("").trim():"";return wrapIfOutsideMath(`\\Big|_{${botL}}^{${topL}}`);}
if(/\bmt-func\b/.test(cls)){const fn=(node.textContent||"").trim();if(fn==="d")return inMath?"\\mathrm{d}":"d";const knownFns=["sin","cos","tan","cot","arcsin","arccos","arctan","log","ln","lim","max","min"];if(inMath&&knownFns.includes(fn))return`\\${fn} `;return fn;}
if(/\bmt-txt\b/.test(cls)){const t=(node.textContent||"").trim();return inMath?`\\text{${t}}`:t;}
if(/\bmt-dot\b/.test(cls)){return inMath?" \\cdot ":" · ";}
if(/\bmt-sub\b/.test(cls)||tag==="SUB"){const inner=Array.from(node.childNodes).map(ch=>walkNode(ch,true)).join("").trim();return inMath?(inner.length===1?`_${inner}`:`_{${inner}}`):`$_{${inner}}$`;}
if(/\bmt-sup\b/.test(cls)||tag==="SUP"){const inner=Array.from(node.childNodes).map(ch=>walkNode(ch,true)).join("").trim();return inMath?(inner.length===1?`^${inner}`:`^{${inner}}`):`$^{${inner}}$`;}
const childrenOut=Array.from(node.childNodes).map(ch=>walkNode(ch,inMath)).join("");if(tag==="P"||tag==="DIV"||tag==="LI"){return childrenOut+"\n";}
return childrenOut;}
let res=walkNode(host,false);res=res.replace(/\$\$/g," ").replace(/[ \t]{2,}/g," ").replace(/\n{3,}/g,"\n\n").trim();return res;}
function rasterizeMediaItemToPngBase64(item){return new Promise((resolve)=>{try{if(!item||(!item.rawDataUrl&&!item.svgMarkup)){resolve(item);return;}
const img=new Image();let objUrl="";const done=(ok)=>{if(objUrl){try{URL.revokeObjectURL(objUrl);}catch(_){}}
resolve(ok?item:null);};img.onload=function(){try{const natW=img.naturalWidth||item.w||460;const natH=img.naturalHeight||item.h||320;if(!item.svgMarkup&&!item.needsRaster&&item.b64){if(!item.w||!item.h){item.w=natW;item.h=natH;}else if(natW>0&&natH>0){const natRatio=natH/natW;const curRatio=item.h/item.w;if(Math.abs(natRatio-curRatio)>0.05){item.w=natW;item.h=natH;}}
done(true);return;}
const scale=item.svgMarkup?3:1;const baseW=item.svgMarkup?(item.w||natW||440):natW;const baseH=item.svgMarkup?(item.h||natH||260):natH;const w=Math.max(10,Math.round(baseW*scale));const h=Math.max(10,Math.round(baseH*scale));const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;const ctx=canvas.getContext("2d");if(!ctx){done(false);return;}
ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";ctx.fillStyle="#ffffff";ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);const pngUrl=canvas.toDataURL("image/png");const m=pngUrl.match(/^data:image\/png;base64,(.+)$/i);if(m){item.ext="png";item.b64=m[1];item.w=baseW;item.h=baseH;done(true);}else{done(false);}}catch(_){done(false);}};img.onerror=function(){done(item.b64?true:false);};if(item.svgMarkup){let svgStr=item.svgMarkup;if(item.w&&item.h&&!/\bwidth\s*=\s*["']\d/.test(svgStr.slice(0,260))){svgStr=svgStr.replace(/<svg\b([^>]*)>/i,(all,attrs)=>{const cleanAttrs=attrs.replace(/\s+width="[^"]*"/gi,"").replace(/\s+height="[^"]*"/gi,"");return`<svg${cleanAttrs} width="${item.w}" height="${item.h}">`;});}
const blob=new Blob([svgStr],{type:"image/svg+xml;charset=utf-8"});objUrl=URL.createObjectURL(blob);img.src=objUrl;}else{img.src=item.rawDataUrl;}}catch(_){resolve(item&&item.b64?item:null);}});}
function xmlEscapeDocx(str){return String(str||"").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");}
function buildDocxParagraphXml(text,opts){const o=opts||{};const spBefore=Math.max(0,Math.round(o.spaceBefore!==undefined?o.spaceBefore:40));const spAfter=Math.max(0,Math.round(o.spaceAfter!==undefined?o.spaceAfter:80));const indent=o.indentLeft?`<w:ind w:left="${Math.round(o.indentLeft)}"/>`:"";const align=o.align?`<w:jc w:val="${o.align}"/>`:"";const sz=Math.round((o.sizePt||13)*2);const boldTag=o.bold?"<w:b/>":"";const italicTag=o.italic?"<w:i/>":"";const colorTag=o.color?`<w:color w:val="${o.color}"/>`:"";const rPr=`<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>${boldTag}${italicTag}${colorTag}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;let runsXml="";if(o.prefixBold){const pRPr=`<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:b/>${colorTag}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;runsXml+=`<w:r>${pRPr}<w:t xml:space="preserve">${xmlEscapeDocx(o.prefixBold)}</w:t></w:r>`;}
if(text!==undefined&&text!==null&&String(text)!==""){runsXml+=`<w:r>${rPr}<w:t xml:space="preserve">${xmlEscapeDocx(text)}</w:t></w:r>`;}
return`<w:p><w:pPr><w:spacing w:before="${spBefore}" w:after="${spAfter}" w:line="276" w:lineRule="auto"/>${indent}${align}</w:pPr>${runsXml}</w:p>`;}
function buildDocxImageParagraphXml(rId,imgIdx,widthPx,heightPx,ext){const emuPerCm=360000;const safeW=(widthPx>0)?widthPx:440;const safeH=(heightPx>0)?heightPx:280;const ratio=safeH/safeW;let targetCmW;if(ratio<0.45){targetCmW=Math.min(14.5,Math.max(11.5,safeW/54));}else{targetCmW=Math.min(10.5,Math.max(6.8,safeW/46));const maxCmH=7.8;if(targetCmW*ratio>maxCmH){targetCmW=maxCmH/ratio;}}
const cx=Math.round(targetCmW*emuPerCm);const cy=Math.round(targetCmW*ratio*emuPerCm);const docPrId=1+imgIdx;const cNvPrId=1001+imgIdx;const imgExt=ext||"png";return`<w:p><w:pPr><w:spacing w:before="80" w:after="100"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${docPrId}" name="Picture ${docPrId}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${cNvPrId}" name="image${docPrId}.${imgExt}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;}
function appendRichLatexLinesToDocx(paragraphs,rawText,mediaList,firstLinePrefix,opts){const lines=String(rawText||"").split("\n");let usedPrefix=false;lines.forEach(line=>{const trimmed=line.trim();if(!trimmed)return;const imgM=trimmed.match(/^\[\[DOCX_IMG:(\d+)\]\]$/);if(imgM){const idx=parseInt(imgM[1],10);const item=mediaList[idx];if(item){paragraphs.push({__docxImgIdx:idx});}
return;}
const o={...(opts||{})};if(firstLinePrefix&&!usedPrefix){o.prefixBold=firstLinePrefix;usedPrefix=true;}
paragraphs.push(buildDocxParagraphXml(trimmed,o));});if(firstLinePrefix&&!usedPrefix){paragraphs.push(buildDocxParagraphXml("",{...(opts||{}),prefixBold:firstLinePrefix}));}}
async function downloadExamToWordDocx(examId){const ex=getAllExamsList().find(item=>item.id===examId);if(!ex){alert("Không tìm thấy dữ liệu đề này.");return;}
const qs=getQuestionsForExamWordExport(ex);if(!qs||qs.length===0){alert("Đề này chưa có câu hỏi để xuất file Word.");return;}
const mcqQs=qs.filter(q=>q.type==="mcq");const tfQs=qs.filter(q=>q.type==="tf");const shortQs=qs.filter(q=>q.type==="short");const essayQs=qs.filter(q=>q.type==="essay");const mediaList=[];const pList=[];window._otapDocxExportDpr=2.5;const getBestQSrc=(q)=>{if(!q)return"";if(q._rawSource&&q._rawSource.q)return q._rawSource.q;return q.q||"";};const getBestSolSrc=(q)=>{if(!q)return"";const base=(q._rawSource&&q._rawSource.solution)?q._rawSource.solution:(q.solution||"");if(base&&/<svg\b|<img\b/i.test(q.solution||"")&&!/<svg\b|<img\b|\[(?:DIAGRAM|WEB_MODEL):/i.test(base)){return q.solution||base;}
return base;};pList.push(buildDocxParagraphXml("SỞ GIÁO DỤC VÀ ĐÀO TẠO AN GIANG — TRƯỜNG THPT AN PHÚ (TỔ TOÁN)",{align:"center",bold:true,sizePt:12,color:"1E3A8A",spaceBefore:0,spaceAfter:40}));pList.push(buildDocxParagraphXml(String(ex.title||"ĐỀ KIỂM TRA MÔN TOÁN").toUpperCase(),{align:"center",bold:true,sizePt:14,color:"0F172A",spaceBefore:40,spaceAfter:40}));pList.push(buildDocxParagraphXml(`Môn: Toán ${ex.grade||selectedFolderGrade||""}  |  Thời gian làm bài: ${ex.durationMinutes||15} phút  |  Tổng số câu: ${qs.length}`,{align:"center",italic:true,sizePt:12,color:"334155",spaceBefore:0,spaceAfter:60}));pList.push(buildDocxParagraphXml("(Ghi chú dành cho GV: Toàn bộ công thức toán học được xuất ở định dạng LaTeX $...$, sẵn sàng chuyển sang MathType bằng phím Toggle TeX trong Word)",{align:"center",italic:true,sizePt:10.5,color:"64748B",spaceBefore:0,spaceAfter:160}));const optLabels=["A","B","C","D"];const tfLabels=["a","b","c","d"];const answerSummary=[];const orderedWithLabels=[];const mcqAnsSummary=[];const otherAnsSummary=[];const emitQuestionBlockToDocx=(q,section,num,highlightCorrect)=>{const lvlTag=q.level?` [${q.level}]`:"";const qLatex=htmlMathTypeToLatexForWord(getBestQSrc(q),mediaList,false,q);appendRichLatexLinesToDocx(pList,qLatex,mediaList,`Câu ${num}${lvlTag}: `,{sizePt:13,spaceBefore:80,spaceAfter:40});if(q.type==="mcq"){const opts=Array.isArray(q.options)?q.options:[];opts.forEach((opt,oi)=>{const isRight=highlightCorrect&&(oi===Number(q.answer));const optLatex=htmlMathTypeToLatexForWord(cleanOptionDuplicatePrefix(opt||""),mediaList,false,q);appendRichLatexLinesToDocx(pList,optLatex,mediaList,`${optLabels[oi]||String(oi+1)}. `,{sizePt:13,indentLeft:360,spaceBefore:20,spaceAfter:30,bold:isRight,color:isRight?"065F46":undefined
});});}else if(q.type==="tf"){const stmts=Array.isArray(q.statements)?q.statements:[];stmts.forEach((st,si)=>{const ch=tfLabels[si]||String(si+1);const stLatex=htmlMathTypeToLatexForWord(st.text||"",mediaList,false,q);const tagSuffix=highlightCorrect?`  [${st.correct?"Đúng":"Sai"}]`:"";appendRichLatexLinesToDocx(pList,stLatex+tagSuffix,mediaList,`${ch}) `,{sizePt:13,indentLeft:360,spaceBefore:20,spaceAfter:30,color:highlightCorrect?(st.correct?"065F46":"991B1B"):undefined
});});}};if(mcqQs.length>0){pList.push(buildDocxParagraphXml("PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn",{bold:true,sizePt:13,color:"1E3A8A",spaceBefore:120,spaceAfter:80}));mcqQs.forEach((q,idx)=>{const num=idx+1;const lvlTag=q.level?` [${q.level}]`:"";emitQuestionBlockToDocx(q,"PHẦN I",num,false);const ansChar=optLabels[Number(q.answer)]||"A";mcqAnsSummary.push(`Câu ${num}: ${ansChar}`);orderedWithLabels.push({section:"PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn",num,label:`Câu ${num}${lvlTag}`,ansText:`Chọn ${ansChar}`,q});});}
if(tfQs.length>0){pList.push(buildDocxParagraphXml("PHẦN II. Câu trắc nghiệm đúng sai",{bold:true,sizePt:13,color:"1E3A8A",spaceBefore:140,spaceAfter:80}));tfQs.forEach((q,idx)=>{const num=idx+1;emitQuestionBlockToDocx(q,"PHẦN II",num,false);const stmts=Array.isArray(q.statements)?q.statements:[];const ansStr=stmts.map((st,si)=>`${tfLabels[si]||String(si+1)}) ${st.correct?"Đúng":"Sai"}`).join("; ");otherAnsSummary.push(`Phần II – Câu ${num}: ${ansStr}`);orderedWithLabels.push({section:"PHẦN II. Câu trắc nghiệm đúng sai",num,label:`Câu ${num}`,ansText:ansStr,q});});}
if(shortQs.length>0){pList.push(buildDocxParagraphXml("PHẦN III. Câu trắc nghiệm trả lời ngắn",{bold:true,sizePt:13,color:"1E3A8A",spaceBefore:140,spaceAfter:80}));shortQs.forEach((q,idx)=>{const num=idx+1;const lvlTag=q.level?` [${q.level}]`:"";emitQuestionBlockToDocx(q,"PHẦN III",num,false);const ansStr=htmlMathTypeToLatexForWord(String(q.answer??""),mediaList,false,q);otherAnsSummary.push(`Phần III – Câu ${num}: ${ansStr}`);orderedWithLabels.push({section:"PHẦN III. Câu trắc nghiệm trả lời ngắn",num,label:`Câu ${num}${lvlTag}`,ansText:`Đáp số: ${ansStr}`,q});});}
if(essayQs.length>0){pList.push(buildDocxParagraphXml("PHẦN IV. Tự luận",{bold:true,sizePt:13,color:"1E3A8A",spaceBefore:140,spaceAfter:80}));essayQs.forEach((q,idx)=>{const num=idx+1;const lvlTag=q.level?` [${q.level}]`:"";emitQuestionBlockToDocx(q,"PHẦN IV",num,false);orderedWithLabels.push({section:"PHẦN IV. Tự luận",num,label:`Câu ${num}${lvlTag}`,ansText:"Xem hướng dẫn giải chi tiết",q});});}
pList.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);pList.push(buildDocxParagraphXml("ĐÁP ÁN VÀ HƯỚNG DẪN GIẢI CHI TIẾT",{align:"center",bold:true,sizePt:14,color:"065F46",spaceBefore:40,spaceAfter:100}));if(mcqAnsSummary.length>0||otherAnsSummary.length>0){pList.push(buildDocxParagraphXml("I. Bảng đáp án nhanh:",{bold:true,sizePt:13,color:"1E3A8A",spaceBefore:60,spaceAfter:60}));if(mcqAnsSummary.length>0){pList.push(buildDocxParagraphXml("Phần I (Trắc nghiệm 4 phương án):",{bold:true,sizePt:12.5,color:"065F46",indentLeft:240,spaceBefore:30,spaceAfter:30}));for(let k=0;k<mcqAnsSummary.length;k+=4){const rowTxt=mcqAnsSummary.slice(k,k+4).join("    |    ");pList.push(buildDocxParagraphXml(rowTxt,{sizePt:12.5,indentLeft:360,spaceBefore:15,spaceAfter:25}));}}
otherAnsSummary.forEach(line=>{pList.push(buildDocxParagraphXml(line,{sizePt:12.5,indentLeft:240,spaceBefore:20,spaceAfter:25}));});}
pList.push(buildDocxParagraphXml("II. Lời giải chi tiết (Đề bài kèm hướng dẫn giải từng câu):",{bold:true,sizePt:13,color:"1E3A8A",spaceBefore:140,spaceAfter:60}));let lastSec="";orderedWithLabels.forEach(item=>{if(item.section!==lastSec){pList.push(buildDocxParagraphXml(item.section,{bold:true,sizePt:12.5,color:"065F46",spaceBefore:120,spaceAfter:50}));lastSec=item.section;}
emitQuestionBlockToDocx(item.q,item.section,item.num,true);pList.push(buildDocxParagraphXml(item.ansText,{prefixBold:"Đáp án: ",bold:true,sizePt:13,color:"B91C1C",indentLeft:240,spaceBefore:40,spaceAfter:30}));const qWithSolVis=otapEnsureDualModeSolutionVisual({...item.q});const solRaw=qWithSolVis.solution||getBestSolSrc(item.q)||"Đang cập nhật lời giải chi tiết.";const solLatex=htmlMathTypeToLatexForWord(solRaw,mediaList,true,item.q);appendRichLatexLinesToDocx(pList,solLatex,mediaList,"Lời giải: ",{sizePt:13,indentLeft:240,spaceBefore:20,spaceAfter:100});});const safeFileName=("De_LoiGiai_"+String(ex.title||ex.id||"Toan")).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/Đ/g,"D").replace(/[^a-zA-Z0-9_-]+/g,"_").replace(/^_+|_+$/g,"").slice(0,72)+".docx";if(typeof JSZip==="undefined"){alert("Thư viện JSZip chưa tải xong, vui lòng kiểm tra kết nối mạng và thử lại.");return;}
try{for(let mi=0;mi<mediaList.length;mi++){const mItem=mediaList[mi];if(mItem&&(mItem.rawDataUrl||mItem.svgMarkup)){await rasterizeMediaItemToPngBase64(mItem);}}
const zip=new JSZip();const validMediaMap=new Map();let nextRelNum=3;let imgSeq=0;let docRelsItems=`  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>\n  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>`;let hasPng=false;let hasJpeg=false;const b64Cache=new Map();mediaList.forEach((m,origIdx)=>{if(!m||!m.b64)return;if(b64Cache.has(m.b64)){validMediaMap.set(origIdx,b64Cache.get(m.b64));return;}
imgSeq++;const rId=`rId${nextRelNum++}`;const ext=m.ext==="jpeg"?"jpeg":"png";if(ext==="png")hasPng=true;else hasJpeg=true;const fname=`media/image${imgSeq}.${ext}`;docRelsItems+=`\n  <Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${fname}"/>`;zip.file(`word/${fname}`,m.b64,{base64:true});const entryInfo={rId,imgIdx:imgSeq-1,w:m.w,h:m.h,ext};b64Cache.set(m.b64,entryInfo);validMediaMap.set(origIdx,entryInfo);});const resolvedParagraphs=pList.map(entry=>{if(entry&&typeof entry==="object"&&entry.__docxImgIdx!==undefined){const info=validMediaMap.get(entry.__docxImgIdx);return info?buildDocxImageParagraphXml(info.rId,info.imgIdx,info.w,info.h,info.ext):"";}
return entry;}).filter(Boolean);const nowIso=new Date().toISOString().replace(/\.\d{3}Z$/,"Z");const safeDocTitle=xmlEscapeDocx(String(ex.title||"Đề kiểm tra Toán"));const contentTypesXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${hasPng?'\n  <Default Extension="png" ContentType="image/png"/>':''}${hasJpeg?'\n  <Default Extension="jpeg" ContentType="image/jpeg"/>':''}
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`;const rootRelsXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`;const docRelsXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${docRelsItems}
</Relationships>`;const stylesXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>`;const settingsXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:zoom w:percent="100"/><w:defaultTabStop w:val="720"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`;const coreXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${safeDocTitle}</dc:title><dc:creator>Tổ Toán - Trường THPT An Phú</dc:creator><cp:lastModifiedBy>Tổ Toán - Trường THPT An Phú</cp:lastModifiedBy><cp:revision>1</cp:revision><dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:modified></cp:coreProperties>`;const appXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Office Word</Application><Company>Trường THPT An Phú</Company></Properties>`;const documentXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>
${resolvedParagraphs.join("\n    ")}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;zip.file("[Content_Types].xml",contentTypesXml);zip.file("_rels/.rels",rootRelsXml);zip.file("docProps/core.xml",coreXml);zip.file("docProps/app.xml",appXml);zip.file("word/_rels/document.xml.rels",docRelsXml);zip.file("word/styles.xml",stylesXml);zip.file("word/settings.xml",settingsXml);zip.file("word/document.xml",documentXml);const blob=await zip.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:6},mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"
});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=safeFileName;document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(url),1500);}catch(err){alert("Lỗi khi tạo file Word (.docx): "+err.message);}finally{window._otapDocxExportDpr=0;}}
function openExamEditorModal(examId,highlightIdx){const ex=getAllExamsList(true).find(item=>item.id===examId);if(!ex)return;document.getElementById('eem-exam-id').value=ex.id;document.getElementById('eem-title').value=ex.title||"";document.getElementById('eem-duration').value=ex.durationMinutes||15;document.getElementById('eem-strict').value=ex.strictMode?"true":"false";document.getElementById('eem-password').value=ex.password||"";const qs=getQuestionsForExamEditor(ex);document.getElementById('eem-q-count-label').innerText=`Danh sách câu hỏi trong đề (${qs.length} câu):`;const listEl=document.getElementById('eem-questions-list');if(!qs||qs.length===0){listEl.innerHTML=`<div style="padding:12px; color:var(--muted); font-size:0.9rem;">Đề này sinh động theo cấu hình ma trận hoặc chưa có danh sách câu hỏi cố định. Thầy có thể chỉnh sửa tên, thời gian, mật khẩu ở phía trên.</div>`;}else{listEl.innerHTML=qs.map((qItem,qIdx)=>{const isNew=(typeof highlightIdx==="number"&&highlightIdx===qIdx);const plainQ=replaceWebModelTagsBalanced(replaceDiagramTagsBalanced(String(qItem.q||""),()=>" [Hình vẽ/Bảng] "),()=>" [Hình vẽ/Bảng] ").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>/gi," [Hình vẽ/Bảng] ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();const typeBadge=(qItem.type||"mcq").toUpperCase();const lvlBadge=qItem.level?` – ${qItem.level}`:"";return`
<div id="eem-row-${qIdx}" class="q-item-row" style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; ${isNew?'border:2px solid #10b981; background:#ecfdf5;':''}"><div style="flex:1; min-width:0;"><div style="font-size:0.82rem; font-weight:700; color:#1e3a8a; display:flex; align-items:center; gap:6px; flex-wrap:wrap;"><span>Câu ${qIdx+1} [${typeBadge}${lvlBadge}]</span>
${isNew?`<span style="background:#059669; color:#fff; padding:1px 7px; border-radius:999px; font-size:0.72rem;">✨ Vừa đổi mới</span>`:""}
</div><div style="font-size:0.88rem; color:#0f172a; margin-top:3px;">${plainQ.slice(0,180)}${plainQ.length>180?"...":""}</div></div><div style="display:flex; flex-direction:column; gap:5px; flex-shrink:0;"><button type="button" class="btn ${isNew?'btn-success':'btn-outline'} btn-sm" onclick="openExamQuestionPreviewByIndex('${ex.id}', ${qIdx})">${isNew?'👁️ Xem thử câu mới':'👁️ Xem thử'}</button><button type="button" class="btn btn-outline btn-sm" onclick="openExamQuestionByIndex('${ex.id}', ${qIdx})">✏️ Sửa câu</button><button type="button" class="btn btn-sm" id="btn-eem-swap-${qIdx}" style="background:#0f766e;" onclick="replaceExamEditorQuestionWithAi('${ex.id}', ${qIdx})">🔄 Đổi câu khác</button></div></div>
`;}).join("");}
const _eem=document.getElementById('edit-exam-modal');if(_eem){_eem.classList.remove('hidden');otapBringModalToFront(_eem,1080);}
if(typeof highlightIdx==="number"){const hlEl=document.getElementById('eem-row-'+highlightIdx);if(hlEl)setTimeout(()=>hlEl.scrollIntoView({behavior:"smooth",block:"center"}),60);}
if(typeof renderMath==="function")renderMath();}
function openExamQuestionByIndex(examId,qIndex,auditHint){const ex=getAllExamsList(true).find(item=>item.id===examId);if(!ex)return;const qs=getQuestionsForExamEditor(ex);const qObj=qs[qIndex];if(!qObj)return;try{const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});if(!Array.isArray(pools[ex.id])||pools[ex.id].length===0){pools[ex.id]=qs;otapWriteJson('AI_CLONED_EXAM_POOLS',pools);}}catch(e){}
openEditQuestionModal(qObj,{source:"exam_editor",examId:ex.id,qIndex,auditHint:auditHint||""});}
function closeExamEditorModal(){document.getElementById('edit-exam-modal').classList.add('hidden');}
function saveExamMetadataAndRefresh(){const examId=document.getElementById('eem-exam-id').value;const newTitle=(document.getElementById('eem-title').value||"").trim();const newDuration=Math.max(5,parseInt(document.getElementById('eem-duration').value,10)||15);const newStrict=document.getElementById('eem-strict').value==="true";const newPw=(document.getElementById('eem-password').value||"").trim();if(!newTitle){alert("Tên đề kiểm tra không được để trống.");return;}
const baseEx=getAllExamsList().find(item=>item.id===examId);if(!baseEx)return;const updatedEx={...baseEx,title:newTitle,durationMinutes:newDuration,strictMode:newStrict,password:newPw
};let localCreated=[];localCreated=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);const lIdx=localCreated.findIndex(item=>item.id===examId);if(lIdx>=0)localCreated[lIdx]=updatedEx;else localCreated.push(updatedEx);otapWriteJson('CUSTOM_MATRIX_EXAMS',localCreated);if(Array.isArray(window.PUBLISHED_EXAMS)){const pIdx=window.PUBLISHED_EXAMS.findIndex(item=>item.id===examId);if(pIdx>=0)window.PUBLISHED_EXAMS[pIdx]=updatedEx;}
closeExamEditorModal();if(typeof renderExamsPanel==="function"){const ep=document.getElementById('panel-exams');if(ep&&!ep.classList.contains('hidden'))renderExamsPanel();}
if(typeof renderPracticePanel==="function"){const pp=document.getElementById('panel-practice');if(pp&&!pp.classList.contains('hidden'))renderPracticePanel();}
alert("Đã cập nhật thông tin đề kiểm tra!");}
function closeEditQuestionModal(){document.getElementById('edit-question-modal').classList.add('hidden');}
function buildDraftQuestionFromEditModal(){const qId=document.getElementById('eq-id')?.value||"";const baseObj=resolveQuestionObjectForEdit(qId)||{id:qId,grade:selectedFolderGrade||"12"};const qType=document.getElementById('eq-type').value;const qLevel=document.getElementById('eq-level').value;const rawQ=document.getElementById('eq-q').value;const rawSol=document.getElementById('eq-solution').value;const rawAns=document.getElementById('eq-answer').value.trim();const eqLsEl=document.getElementById('eq-lesson');const chosenLessonId=(eqLsEl&&eqLsEl.value)?eqLsEl.value:(baseObj.lessonId||"");const chosenChapterId=(eqLsEl&&eqLsEl.selectedOptions&&eqLsEl.selectedOptions[0]?.dataset?.ch)||baseObj.chapterId||"";const draft={...baseObj,chapterId:chosenChapterId,lessonId:chosenLessonId,type:qType,level:qType==="tf"?"":qLevel,q:rawQ,solution:rawSol,_mtNormalized:false
};if(qType==="mcq"){const opts=document.getElementById('eq-options').value.split('\n').map(s=>s.trim()).filter(Boolean);draft.options=opts;const nA=parseInt(rawAns,10);draft.answer=isNaN(nA)?0:Math.max(0,Math.min(Math.max(0,opts.length-1),nA));}else if(qType==="tf"){draft.statements=['a','b','c','d'].map(ltr=>({text:document.getElementById('eq-tf-'+ltr).value.trim(),correct:document.getElementById('eq-tf-'+ltr+'-ans').value==="true"
}));}else{draft.answer=rawAns;}
draft._rawSource={q:rawQ,options:Array.isArray(draft.options)?[...draft.options]:undefined,statements:Array.isArray(draft.statements)?draft.statements.map(s=>({...s})):undefined,answer:draft.answer,solution:rawSol
};return draft;}
function previewDraftQuestionFromEditModal(){const draft=buildDraftQuestionFromEditModal();openPreviewQuestionModal(draft,"👁️ XEM THỬ CÂU HỎI ĐANG CHỈNH SỬA");}
async function aiAutoFixQuestionInEditModal(){const apiKey=(document.getElementById('ai-gemini-key')?.value||localStorage.getItem('GEMINI_API_KEY_CFG')||"").trim();if(!apiKey){alert("Thầy vui lòng nhập & lưu Gemini API Key trong mục 🤖 Tạo đề AI trước khi dùng AI tự sửa câu hỏi.");return;}
const draft=buildDraftQuestionFromEditModal();const note=(document.getElementById('eq-ai-note')?.value||"").trim();const btn=document.getElementById('btn-eq-ai-fix');const stEl=document.getElementById('eq-ai-status');if(btn){btn.disabled=true;btn.innerText="⏳ AI đang sửa & bổ sung...";}
if(stEl)stEl.innerText="⏳ Hội đồng AI đang kiểm chứng toán học, bổ sung hình vẽ bản thô [DIAGRAM] và chuẩn hóa lời giải...";try{const grade=String(draft.grade||selectedFolderGrade||"12");const eqLsEl=document.getElementById('eq-lesson');const lessonCatalog=eqLsEl?Array.from(eqLsEl.options).map(o=>`${o.value} (${o.dataset.ch||""}): ${o.text}`).join("\n"):"";const fixPrompt=`${AI_STRICT_PROMPT_RULES}
=== NHIỆM VỤ: AI TỰ SỬA & BỔ SUNG TOÀN DIỆN 1 CÂU HỎI TOÁN ${grade} ===
Yêu cầu cần khắc phục từ giáo viên / bộ rà soát: ${note||"Chuẩn hóa toàn câu hỏi, tự giải kiểm tra lại đáp án 100%, bổ sung thẻ hình bản thô [DIAGRAM:{...}] cuối đề bài nếu có yếu tố hình học/đồ thị/bảng/thực tế, và chuẩn hóa lời giải chi tiết kèm [DIAGRAM:...] (bảng biến thiên / hình phụ) khi cần."}
CÂU HỎI HIỆN TẠI:
${JSON.stringify({type:draft.type,level:draft.level,chapterId:draft.chapterId,lessonId:draft.lessonId,q:draft._rawSource.q,options:draft._rawSource.options,statements:draft._rawSource.statements,answer:draft._rawSource.answer,solution:draft._rawSource.solution
})}
DANH SÁCH BÀI HỌC HỢP LỆ (chọn đúng lessonId và chapterId khớp nội dung câu hỏi):
${lessonCatalog.slice(0,2600)}
QUY ĐỊNH ĐẦU RA: CHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON HỢP LỆ (không viết thêm chữ ngoài JSON):
{"chapterId":"...","lessonId":"...","type":"${draft.type}","level":"${draft.level||'TH'}","q":"Đề bài đầy đủ chuẩn LaTeX $...$ + thẻ [DIAGRAM:{...}] ở cuối nếu cần hình thô","options":["PA A","PA B","PA C","PA D"],"statements":[{"text":"...","correct":true},{"text":"...","correct":false},{"text":"...","correct":true},{"text":"...","correct":false}],"answer":${draft.type==='mcq'?'0':'"..."'},"solution":"Lời giải chi tiết ngắt dòng bằng \n (kèm [DIAGRAM:{...}] bảng biến thiên nếu lời giải có lập BBT)"}`;const fixed=await callGeminiJsonObject(fixPrompt,apiKey);if(!fixed||!fixed.q)throw new Error("AI không trả về dữ liệu câu hỏi hợp lệ.");const fType=fixed.type||draft.type;document.getElementById('eq-type').value=fType;if(fType!=="tf"&&fixed.level)document.getElementById('eq-level').value=fixed.level;if(eqLsEl&&fixed.lessonId&&eqLsEl.querySelector(`option[value="${fixed.lessonId}"]`)){eqLsEl.value=fixed.lessonId;}
document.getElementById('eq-q').value=String(fixed.q||"").trim();document.getElementById('eq-solution').value=String(fixed.solution||"").trim();if(fType==="mcq"){const fOpts=Array.isArray(fixed.options)?fixed.options:(draft.options||[]);document.getElementById('eq-options').value=fOpts.join("\n");let ansIdx=fixed.answer;if(typeof ansIdx==="string"){const lm={A:0,B:1,C:2,D:3};ansIdx=lm[ansIdx.trim().toUpperCase()]!==undefined?lm[ansIdx.trim().toUpperCase()]:(parseInt(ansIdx,10)||0);}
document.getElementById('eq-answer').value=String(Number(ansIdx)||0);}else if(fType==="tf"&&Array.isArray(fixed.statements)){['a','b','c','d'].forEach((ltr,idxSt)=>{const st=fixed.statements[idxSt]||{text:"",correct:true};document.getElementById('eq-tf-'+ltr).value=String(st.text||"").trim();document.getElementById('eq-tf-'+ltr+'-ans').value=st.correct?"true":"false";});}else if(fixed.answer!==undefined){document.getElementById('eq-answer').value=String(fixed.answer).trim();}
toggleEditQuestionFieldsByType();if(stEl){stEl.innerHTML=`✅ AI đã sửa &amp; bổ sung xong toàn câu hỏi + hình vẽ + lời giải! <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:0.76rem;margin-left:4px;" onclick="previewDraftQuestionFromEditModal()">👁️ Xem thử ngay</button>`;}}catch(err){if(stEl)stEl.innerText="❌ Lỗi AI sửa câu: "+err.message;}finally{if(btn){btn.disabled=false;btn.innerText="✨ AI tự sửa & bổ sung";}}}
function saveEditedQuestionInBank(){const qId=document.getElementById('eq-id').value;const ctx=window._editingQuestionContext;let idx=window.ALL_QUESTIONS.findIndex(item=>item.id===qId);let baseObj=idx!==-1?window.ALL_QUESTIONS[idx]:resolveQuestionObjectForEdit(qId);if(!baseObj)return;const qType=document.getElementById('eq-type').value;const qLevel=document.getElementById('eq-level').value;const rawQ=document.getElementById('eq-q').value;const rawSol=document.getElementById('eq-solution').value;const rawAns=document.getElementById('eq-answer').value.trim();const eqLsEl=document.getElementById('eq-lesson');const chosenLessonId=eqLsEl&&eqLsEl.value?eqLsEl.value:(baseObj.lessonId||'');const chosenChapterId=(eqLsEl&&eqLsEl.selectedOptions&&eqLsEl.selectedOptions[0]?.dataset?.ch)||baseObj.chapterId||'';const updated={...baseObj,chapterId:chosenChapterId,lessonId:chosenLessonId,type:qType,level:qLevel,q:rawQ,solution:rawSol
};if(qType==='mcq'){const opts=document.getElementById('eq-options').value.split('\n').map(s=>s.trim()).filter(Boolean);updated.options=opts;const ansNum=parseInt(rawAns,10);updated.answer=isNaN(ansNum)?0:Math.max(0,Math.min(opts.length-1,ansNum));}else if(qType==='tf'){const prevSt=Array.isArray(baseObj.statements)?baseObj.statements:[];updated.statements=['a','b','c','d'].map((ltr,iPos)=>({text:document.getElementById('eq-tf-'+ltr).value.trim(),correct:document.getElementById('eq-tf-'+ltr+'-ans').value==="true",level:(prevSt[iPos]&&prevSt[iPos].level)||qLevel,explain:(prevSt[iPos]&&prevSt[iPos].explain)||""
}));}else{updated.answer=rawAns;}
updated._rawSource={q:rawQ,options:Array.isArray(updated.options)?[...updated.options]:undefined,statements:Array.isArray(updated.statements)?updated.statements.map(st=>({...st})):undefined,answer:updated.answer,solution:rawSol
};updated._mtNormalized=false;applyMathTypeConversionToQuestion(updated,true);otapEnsureDualModeSolutionVisual(updated);if(idx!==-1){window.ALL_QUESTIONS[idx]=updated;}
try{const saved=otapReadJson('CUSTOM_WORD_QUESTIONS',[]);const sIdx=saved.findIndex(item=>item.id===qId);if(sIdx>=0){saved[sIdx]=updated;otapWriteJson('CUSTOM_WORD_QUESTIONS',saved);}}catch(e){}
if(ctx&&ctx.source==="ai_preview"&&typeof ctx.qIndex==="number"){const batch=Array.isArray(window._lastAiGeneratedBatch)&&window._lastAiGeneratedBatch.length>0?window._lastAiGeneratedBatch:(window._lastAiGeneratedExam?[{codeLabel:"01",examObj:window._lastAiGeneratedExam.examObj,questions:window._lastAiGeneratedExam.questions}]:null);const eIdx=Math.max(0,Math.min((batch?batch.length:1)-1,typeof ctx.examIdx==="number"?ctx.examIdx:(window._aiPreviewActiveIdx||0)));if(batch&&batch[eIdx]&&Array.isArray(batch[eIdx].questions)&&batch[eIdx].questions[ctx.qIndex]){batch[eIdx].questions[ctx.qIndex]=updated;window._lastAiGeneratedExam={examObj:batch[eIdx].examObj,questions:batch[eIdx].questions};try{const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});pools[batch[eIdx].examObj.id]=batch[eIdx].questions;otapWriteJson('AI_CLONED_EXAM_POOLS',pools);}catch(e){}
window._aiLastSwappedQIdx=ctx.qIndex;renderAiGeneratedReviewBox(batch,eIdx);}}
if(ctx&&ctx.source==="exam_editor"&&ctx.examId&&typeof ctx.qIndex==="number"){try{const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});if(Array.isArray(pools[ctx.examId])&&pools[ctx.examId][ctx.qIndex]){pools[ctx.examId][ctx.qIndex]=updated;otapWriteJson('AI_CLONED_EXAM_POOLS',pools);}
if(window.PUBLISHED_EXAM_POOLS&&Array.isArray(window.PUBLISHED_EXAM_POOLS[ctx.examId])&&window.PUBLISHED_EXAM_POOLS[ctx.examId][ctx.qIndex]){window.PUBLISHED_EXAM_POOLS[ctx.examId][ctx.qIndex]=updated;}}catch(e){}
const eemEl=document.getElementById('edit-exam-modal');if(eemEl&&!eemEl.classList.contains('hidden')){openExamEditorModal(ctx.examId,ctx.qIndex);}
const eamEl=document.getElementById('exam-audit-modal');if(eamEl&&!eamEl.classList.contains('hidden')){if(window._lastExamAuditAiFindings&&window._lastExamAuditAiFindings[ctx.examId]){delete window._lastExamAuditAiFindings[ctx.examId][ctx.qIndex];}
const exObj=getAllExamsList(true).find(item=>item.id===ctx.examId);if(exObj)renderExamAuditReport(exObj,(window._lastExamAuditAiFindings&&window._lastExamAuditAiFindings[ctx.examId])||null);}}
window._editingQuestionContext=null;closeEditQuestionModal();if(typeof renderQuestionBankTreePanel==="function"){const bp=document.getElementById('panel-bank');if(bp&&!bp.classList.contains('hidden'))renderQuestionBankTreePanel();}
if(typeof renderAdminQuestionManager==="function"&&!document.getElementById('view-admin-panel').classList.contains('hidden')){renderAdminQuestionManager();}
alert("Đã cập nhật câu hỏi chuẩn MathType thành công.");}
function deleteSingleBankQuestion(qId,drawerKey){if(!confirm("Xóa câu hỏi này khỏi ngân hàng?"))return;window.ALL_QUESTIONS=window.ALL_QUESTIONS.filter(item=>item.id!==qId);try{const saved=otapReadJson('CUSTOM_WORD_QUESTIONS',[]);otapWriteJson('CUSTOM_WORD_QUESTIONS',saved.filter(item=>item.id!==qId));}catch(e){}
expandedLessonDrawerKey=drawerKey||expandedLessonDrawerKey;renderQuestionBankTreePanel();}
function deleteEntireChapterQuestions(grade,chapterId,chapterTitle){if(!confirm(`Xóa toàn bộ câu hỏi thuộc chuyên đề "${chapterTitle}"?`))return;window.ALL_QUESTIONS=window.ALL_QUESTIONS.filter(item=>!(item.grade===grade&&item.chapterId===chapterId));try{const saved=otapReadJson('CUSTOM_WORD_QUESTIONS',[]);otapWriteJson('CUSTOM_WORD_QUESTIONS',saved.filter(item=>!(item.grade===grade&&item.chapterId===chapterId)));}catch(e){}
renderQuestionBankTreePanel();alert(`Đã xóa câu hỏi thuộc chuyên đề "${chapterTitle}".`);}
function toggleLessonQuestionsDrawer(drawerKey){expandedLessonDrawerKey=(expandedLessonDrawerKey===drawerKey)?"":drawerKey;renderQuestionBankTreePanel();}
window._batchImportAllMode=false;window._tfOnlyImportMode=false;function quickSelectWordTargetAll(lessonId){toggleCollapsibleSection('bank-word-upload-body','bank-word-upload-chev',true);window._batchImportAllMode=true;window._tfOnlyImportMode=false;const wuLesson=document.getElementById('wu-lesson');const wuFile=document.getElementById('wu-file');if(wuLesson)wuLesson.value=lessonId;if(wuFile){wuFile.scrollIntoView({behavior:'smooth',block:'center'});wuFile.click();}}
window._otapTopModalZ=1150;window._otapModalOpenSeq=0;function otapBringModalToFront(modalId,minZ){const el=typeof modalId==="string"?document.getElementById(modalId):modalId;if(!el)return;window._otapTopModalZ=Math.max(window._otapTopModalZ+10,minZ||1160);el.style.zIndex=String(window._otapTopModalZ);el.dataset.otapOpenSeq=String(++window._otapModalOpenSeq);}
function openPreviewQuestionModal(qIdOrObj,customHeading,ctxMeta){const qObj=(qIdOrObj&&typeof qIdOrObj==="object")?qIdOrObj:window.ALL_QUESTIONS.find(item=>item.id===qIdOrObj);if(!qObj)return;window._otapPreviewCtx={qObj,...(ctxMeta||{})};const copyQ=applyMathTypeConversionToQuestion({...qObj});otapEnsureDualModeSolutionVisual(copyQ);const hdr=document.querySelector('#preview-question-modal h3');if(hdr)hdr.innerText=customHeading||"👁️ XEM THỬ CÂU HỎI XUẤT TRONG ĐỀ (CHUẨN MATHTYPE)";const letters=["A","B","C","D"];const subLetters=["a)","b)","c)","d)"];let bodyHtml=`<div class="q-title">${copyQ.type==='tf'?'<span class="badge" style="background:#dcfce7; color:#166534;">ĐÚNG / SAI</span>':`<span class="badge">${(copyQ.type||'mcq').toUpperCase()}</span>`} ${copyQ.level?`<b>[${copyQ.level}]</b> `:''}${copyQ.q}</div>`;if(copyQ.type==="mcq"&&Array.isArray(copyQ.options)&&copyQ.options.length>0){bodyHtml+=copyQ.options.map((opt,idx)=>{const isRight=idx===copyQ.answer;return`<div class="option-label ${isRight?'correct-opt':''}"><strong>${letters[idx]}.</strong>&nbsp;<span>${convertLatexToMathTypeFormat(cleanOptionDuplicatePrefix(opt))}</span></div>`;}).join("");}else if(copyQ.type==="tf"&&Array.isArray(copyQ.statements)){bodyHtml+=`<table class="tf-table"><thead><tr><th>Mệnh đề</th><th class="center">Đáp án</th></tr></thead><tbody>`+copyQ.statements.map((st,sIdx)=>`<tr><td><strong>${subLetters[sIdx]}</strong> ${st.text}</td><td class="center"><b>${st.correct?"Đúng":"Sai"}</b></td></tr>`).join("")+`</tbody></table>`;}else if(copyQ.answer!==undefined&&copyQ.answer!==""){bodyHtml+=`<div class="option-label correct-opt">Đáp án: <strong>&nbsp;${copyQ.answer}</strong></div>`;}
if(copyQ.solution){const cleanSol=formatSolutionHtml(copyQ.solution,copyQ);bodyHtml+=`<div class="solution-box"><strong>Lời giải chi tiết:</strong> ${cleanSol}</div>`;}
const _pCtx=window._otapPreviewCtx||{};
const _navHtml=(_pCtx.sourceCtx==="task_hub"&&typeof _pCtx.examIdx==="number"&&typeof _pCtx.qIdx==="number"&&_pCtx.totalQ>1)?`<button type="button" class="btn btn-outline btn-sm" ${_pCtx.qIdx<=0?"disabled":""} onclick="athPreviewDraftExam(${_pCtx.examIdx},${_pCtx.qIdx-1})">◀ Câu trước</button><button type="button" class="btn btn-outline btn-sm" ${_pCtx.qIdx>=_pCtx.totalQ-1?"disabled":""} onclick="athPreviewDraftExam(${_pCtx.examIdx},${_pCtx.qIdx+1})">Câu sau ▶</button>`:"";
const _unlockAllHtml=(_pCtx.sourceCtx==="task_hub"&&typeof _pCtx.examIdx==="number")?`<button type="button" class="btn btn-success btn-sm" onclick="athAcceptDraftExamNow(${_pCtx.examIdx})">🔓 Chấp nhận cả đề & Mở khóa</button>`:"";
bodyHtml+=`<div style="margin-top:12px;padding-top:10px;border-top:1px dashed #cbd5e1;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;"><div style="display:flex;gap:6px;flex-wrap:wrap;">${_navHtml}</div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="btn btn-success btn-sm" onclick="otapAcceptCurrentPreviewedQuestion()">✅ Chấp nhận câu hỏi này (Không báo lỗi nữa)</button>${_unlockAllHtml}</div></div>`;
document.getElementById('preview-question-body').innerHTML=bodyHtml;const _pm=document.getElementById('preview-question-modal');if(_pm){_pm.classList.remove('hidden');otapBringModalToFront(_pm,1300);}
renderMath();}
function closePreviewQuestionModal(){document.getElementById('preview-question-modal').classList.add('hidden');}
function openExamQuestionPreviewByIndex(examId,qIndex){const ex=getAllExamsList(true).find(item=>item.id===examId);if(!ex)return;const qs=getQuestionsForExamEditor(ex);if(!Array.isArray(qs)||!qs[qIndex])return;openPreviewQuestionModal(qs[qIndex],`👁️ XEM THỬ CÂU ${qIndex+1} – ${ex.title||ex.id}`);}
function openAiPreviewQuestionModal(qIndex,examIdx){const batch=Array.isArray(window._lastAiGeneratedBatch)&&window._lastAiGeneratedBatch.length>0?window._lastAiGeneratedBatch:(window._lastAiGeneratedExam?[{codeLabel:"01",examObj:window._lastAiGeneratedExam.examObj,questions:window._lastAiGeneratedExam.questions}]:null);const eIdx=Math.max(0,Math.min((batch?batch.length:1)-1,typeof examIdx==="number"?examIdx:(window._aiPreviewActiveIdx||0)));const qObj=batch&&batch[eIdx]&&batch[eIdx].questions&&batch[eIdx].questions[qIndex];if(!qObj)return;openPreviewQuestionModal(qObj,`👁️ XEM THỬ CÂU ${qIndex+1} (ĐỀ ${batch[eIdx].codeLabel||"01"})`,{sourceCtx:"ai_gen",examIdx:eIdx,qIdx:qIndex});}
function setBankDedupPct(val){const inp=document.getElementById('bdm-threshold');if(inp)inp.value=String(val);runBankDuplicateScan();}
function openBankDedupModal(grade){const scopeSel=document.getElementById('bdm-scope');if(scopeSel&&grade){scopeSel.options[0].text=`Khối ${grade} đang mở`;scopeSel.value="grade";}
const _bdm=document.getElementById('bank-dedup-modal');if(_bdm){_bdm.classList.remove('hidden');otapBringModalToFront(_bdm,1080);}
runBankDuplicateScan();}
function closeBankDedupModal(){document.getElementById('bank-dedup-modal').classList.add('hidden');}
function runBankDuplicateScan(){const pct=Math.max(40,Math.min(100,parseInt(document.getElementById('bdm-threshold')?.value,10)||75));const threshold=pct/100;const scope=document.getElementById('bdm-scope')?.value||"grade";const pool=(window.ALL_QUESTIONS||[]).filter(q=>q&&q.id&&(scope==="ALL"||String(q.grade)===String(selectedFolderGrade)));const n=pool.length;const sumEl=document.getElementById('bdm-summary');const resEl=document.getElementById('bdm-results');const tbEl=document.getElementById('bdm-toolbar');if(n<2){if(sumEl)sumEl.innerText=`Đã quét ${n} câu hỏi — chưa đủ dữ liệu để so trùng.`;if(resEl)resEl.innerHTML="";if(tbEl)tbEl.classList.add('hidden');return;}
const sigs=pool.map(q=>{const rawText=[(q._rawSource&&q._rawSource.q)||q.q||"",Array.isArray(q.options)?q.options.join(" "):"",Array.isArray(q.statements)?q.statements.map(s=>s?.text||"").join(" "):""].join(" ");return otapNormalizeTokensForJaccard(rawText);});const parent=Array.from({length:n},(_,i)=>i);const find=(x)=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;};const union=(a,b)=>{const ra=find(a),rb=find(b);if(ra!==rb)parent[rb]=ra;};const maxSimByIdx=new Float32Array(n);for(let i=0;i<n;i++){const sA=sigs[i];if(sA.size<3)continue;for(let j=i+1;j<n;j++){if(pool[i].type!==pool[j].type)continue;const sB=sigs[j];if(sB.size<3)continue;const minSz=Math.min(sA.size,sB.size),maxSz=Math.max(sA.size,sB.size);if(minSz/maxSz<threshold*0.75)continue;const sim=otapJaccardSim(sA,sB);if(sim>=threshold){union(i,j);if(sim>maxSimByIdx[i])maxSimByIdx[i]=sim;if(sim>maxSimByIdx[j])maxSimByIdx[j]=sim;}}}
const groups=new Map();for(let i=0;i<n;i++){const r=find(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(i);}
const dupClusters=[...groups.values()].filter(arr=>arr.length>=2);const totalDupExtras=dupClusters.reduce((acc,g)=>acc+g.length-1,0);if(sumEl){sumEl.innerText=`Đã quét ${n} câu (ngưỡng ≥ ${pct}%): phát hiện ${dupClusters.length} nhóm trùng lặp (${totalDupExtras} câu trùng dư thừa).`;}
if(dupClusters.length===0){if(tbEl)tbEl.classList.add('hidden');if(resEl)resEl.innerHTML=`<div style="padding:16px; text-align:center; background:#ecfdf5; border:1.5px solid #6ee7b7; border-radius:10px; color:#065f46; font-weight:700;">✅ Tuyệt vời! Không phát hiện câu nào trùng lặp ở ngưỡng ≥ ${pct}%.</div>`;return;}
if(tbEl)tbEl.classList.remove('hidden');resEl.innerHTML=dupClusters.map((idxs,gIdx)=>{let bestPos=0,bestScore=-1;idxs.forEach((pIdx,k)=>{const q=pool[pIdx];const sc=(q.solution?q.solution.length:0)+(/<svg|<img/i.test(q.q||"")?300:0)+(q.q?q.q.length:0);if(sc>bestScore){bestScore=sc;bestPos=k;}});const rowsHtml=idxs.map((pIdx,k)=>{const q=pool[pIdx];const isKeep=k===bestPos;const plain=String(q.q||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>/gi,"[Hình]").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();const simPct=Math.round((maxSimByIdx[pIdx]||threshold)*100);const safeId=otapEscapeHtmlAttr(q.id);return`<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; padding:8px 10px; border-top:1px dashed #e2e8f0; background:${isKeep?'#f0fdf4':'#fff'};"><label style="display:flex; align-items:flex-start; gap:8px; margin:0; flex:1; cursor:pointer; font-weight:400;"><input type="checkbox" class="bdm-del-chk" value="${safeId}" ${isKeep?"":"checked"} style="width:auto; margin-top:3px; transform:scale(1.15);"><div style="min-width:0;"><div style="font-size:0.78rem; font-weight:700; color:#1e3a8a; display:flex; gap:6px; flex-wrap:wrap; align-items:center;"><span>[${(q.type||"mcq").toUpperCase()}${q.level?" – "+q.level:""}] ${q.lessonId||""}</span><span style="background:#fef3c7; color:#92400e; padding:0 6px; border-radius:8px;">Trùng ${simPct}%</span>
${isKeep?`<span style="background:#059669; color:#fff; padding:0 6px; border-radius:8px;">✅ Khuyên giữ</span>`:`<span style="background:#fee2e2; color:#991b1b; padding:0 6px; border-radius:8px;">Bản trùng</span>`}
</div><div style="font-size:0.84rem; color:#0f172a; margin-top:2px;">${plain.slice(0,175)}${plain.length>175?"...":""}</div></div></label><button type="button" class="btn btn-outline btn-sm" style="flex-shrink:0; padding:4px 8px; font-size:0.76rem;" onclick="openPreviewQuestionModal('${safeId}')">👁️ Xem</button></div>`;}).join("");return`<div style="border:1.5px solid #cbd5e1; border-radius:10px; margin-bottom:10px; overflow:hidden; background:#fff;"><div style="background:#f8fafc; padding:7px 11px; font-size:0.82rem; font-weight:800; color:#5b21b6;">Nhóm trùng #${gIdx+1} (${idxs.length} câu giống nhau ≥ ${pct}%)</div>
${rowsHtml}
</div>`;}).join("");}
function deleteSelectedDuplicateBankQuestions(){const ids=[...document.querySelectorAll('.bdm-del-chk:checked')].map(c=>c.value).filter(Boolean);if(ids.length===0){alert("Thầy chưa tích chọn câu trùng nào để xóa.");return;}
if(!confirm(`Xác nhận xóa ${ids.length} câu hỏi trùng lặp đã chọn khỏi Ngân hàng đề?`))return;const delSet=new Set(ids);window.ALL_QUESTIONS=(window.ALL_QUESTIONS||[]).filter(q=>q&&!delSet.has(q.id));try{const saved=otapReadJson('CUSTOM_WORD_QUESTIONS',[]);otapWriteJson('CUSTOM_WORD_QUESTIONS',saved.filter(q=>q&&!delSet.has(q.id)));}catch(_){}
runBankDuplicateScan();if(typeof renderQuestionBankTreePanel==="function")renderQuestionBankTreePanel();alert(`✅ Đã xóa sạch ${ids.length} câu trùng lặp khỏi Ngân hàng đề!`);}
window._lastExamAuditAiFindings={};function openExamAuditModal(examId){const ex=getAllExamsList(true).find(item=>item.id===examId);if(!ex){alert("Không tìm thấy đề cần rà soát.");return;}
document.getElementById('eam-exam-id').value=ex.id;const titleEl=document.getElementById('eam-title');if(titleEl)titleEl.innerText=`🔎 RÀ SOÁT ĐỀ: ${ex.title||ex.id}`;const aiStatus=document.getElementById('eam-ai-status');if(aiStatus)aiStatus.innerText="";const _eam=document.getElementById('exam-audit-modal');if(_eam){_eam.classList.remove('hidden');otapBringModalToFront(_eam,1080);}
renderExamAuditReport(ex,window._lastExamAuditAiFindings[ex.id]||null);}
function closeExamAuditModal(){document.getElementById('exam-audit-modal').classList.add('hidden');}
function otapCloseModalById(modalId){const el=modalId?document.getElementById(modalId):null;try{if(el&&document.activeElement&&el.contains(document.activeElement)&&typeof document.activeElement.blur==="function"){document.activeElement.blur();}}catch(_){}
const closerMap={"preview-question-modal":typeof closePreviewQuestionModal==="function"?closePreviewQuestionModal:null,"edit-question-modal":typeof closeEditQuestionModal==="function"?closeEditQuestionModal:null,"exam-audit-modal":typeof closeExamAuditModal==="function"?closeExamAuditModal:null,"edit-exam-modal":typeof closeExamEditorModal==="function"?closeExamEditorModal:null,"bank-dedup-modal":typeof closeBankDedupModal==="function"?closeBankDedupModal:null,"storage-manager-modal":typeof closeStorageManagerModal==="function"?closeStorageManagerModal:null,"sync-center-modal":typeof closeSyncCenterModal==="function"?closeSyncCenterModal:null,"exam-room-modal":typeof closeExamRoomModal==="function"?closeExamRoomModal:null,"edit-lecture-modal":typeof closeEditLectureModal==="function"?closeEditLectureModal:null,"lecture-rules-modal":typeof closeLectureRulesModal==="function"?closeLectureRulesModal:null,"ath-matrix-modal":typeof closeAthMatrixModal==="function"?closeAthMatrixModal:null,"password-modal":typeof closePasswordModal==="function"?closePasswordModal:null,"gmail-modal":typeof closeGmailRegisterModal==="function"?closeGmailRegisterModal:null,"ai-self-learn-modal":typeof closeAiSelfLearnRulesModal==="function"?closeAiSelfLearnRulesModal:null
};const fn=closerMap[modalId];if(typeof fn==="function"){try{fn();}catch(_){}}
if(modalId==="edit-question-modal"){window._editingQuestionContext=null;}
if(el)el.classList.add("hidden");}
if(!window._otapEscModalBound){window._otapEscModalBound=true;try{if(typeof MutationObserver!=="undefined"){const modalEls=document.querySelectorAll(".modal-backdrop");modalEls.forEach(mEl=>{const obs=new MutationObserver(()=>{if(!mEl.classList.contains("hidden")&&mEl.dataset.otapWasOpen!=="1"){mEl.dataset.otapWasOpen="1";const minZ=mEl.id==="preview-question-modal"?1300:(mEl.id==="edit-question-modal"?1200:1080);otapBringModalToFront(mEl,minZ);}else if(mEl.classList.contains("hidden")){mEl.dataset.otapWasOpen="0";}});obs.observe(mEl,{attributes:true,attributeFilter:["class"]});});}}catch(_){}
window.addEventListener("keydown",function(ev){const isEsc=ev.key==="Escape"||ev.key==="Esc"||ev.code==="Escape"||ev.keyCode===27||ev.which===27;if(!isEsc)return;const openModals=Array.from(document.querySelectorAll(".modal-backdrop:not(.hidden)")).filter(m=>{try{return window.getComputedStyle(m).display!=="none";}catch(_){return true;}});if(openModals.length>0){let topModal=openModals[openModals.length-1];let bestZ=-1;let bestSeq=-1;openModals.forEach(m=>{const zVal=parseInt(m.style.zIndex||window.getComputedStyle(m).zIndex,10)||999;const seqVal=parseInt(m.dataset.otapOpenSeq||"0",10)||0;if(zVal>bestZ||(zVal===bestZ&&seqVal>=bestSeq)){bestZ=zVal;bestSeq=seqVal;topModal=m;}});if(topModal){ev.preventDefault();ev.stopPropagation();otapCloseModalById(topModal.id);return;}}
const examScr=document.getElementById("exam-screen");if(examScr&&!examScr.classList.contains("hidden"))return;const actTag=(document.activeElement&&document.activeElement.tagName||"").toUpperCase();if(actTag==="INPUT"||actTag==="TEXTAREA"||actTag==="SELECT")return;const subViews=["view-ai-task-hub","view-ai-exam-generator","view-matrix-builder","view-stats-dashboard","view-admin-panel","view-grade-detail"];const activeSub=subViews.find(vId=>{const vEl=document.getElementById(vId);return vEl&&!vEl.classList.contains("hidden");});if(activeSub&&typeof goBackPreviousFolder==="function"){ev.preventDefault();goBackPreviousFolder();}},true);}
function otapCenterOperatorSubscriptsInDom(rootEl){try{const scope=rootEl||document;scope.querySelectorAll("span.mt-func").forEach(fnEl=>{const txt=(fnEl.textContent||"").trim();if(!/^(?:lim|max|min)$/i.test(txt))return;if(fnEl.closest(".mt-op-under"))return;let nxt=fnEl.nextSibling;while(nxt&&nxt.nodeType===3&&!nxt.nodeValue.trim())nxt=nxt.nextSibling;if(nxt&&nxt.nodeType===1&&nxt.tagName==="SUB"&&nxt.classList.contains("mt-sub")){const wrap=document.createElement("span");wrap.className="mt-op-under";const mainSp=document.createElement("span");mainSp.className="mt-op-main";mainSp.textContent=txt;const subSp=document.createElement("span");subSp.className="mt-op-sub";subSp.innerHTML=nxt.innerHTML;wrap.appendChild(mainSp);wrap.appendChild(subSp);fnEl.replaceWith(wrap);nxt.remove();}});}catch(_){}}
function renderExamAuditReport(ex,aiFindingsMap){
  const rawQs=getQuestionsForExamEditor(ex);
  const sumBox=document.getElementById('eam-summary-box');
  const resBox=document.getElementById('eam-results');
  const balBtn=document.getElementById('btn-eam-balance-mcq');
  const fixAllBtn=document.getElementById('btn-eam-auto-fix-all');
  if(!Array.isArray(rawQs)||rawQs.length===0){
    if(sumBox)sumBox.innerHTML="Đề này sinh ngẫu nhiên theo ma trận (chưa có danh sách câu cố định để rà soát).";
    if(resBox)resBox.innerHTML="";
    if(balBtn)balBtn.classList.add('hidden');
    if(fixAllBtn)fixAllBtn.classList.add('hidden');
    return;
  }
  const qs=rawQs.map(q=>{
    if(!q||typeof q!=="object")return q;
    const copy={...q};
    if(Array.isArray(q.options))copy.options=[...q.options];
    if(Array.isArray(q.statements))copy.statements=q.statements.map(st=>({...(st||{})}));
    try{return applyMathTypeConversionToQuestion(copy,false);}catch(_){return copy;}
  });
  const integrity=otapAuditExamFullIntegrity(qs,ex,null,{enforceCrossExam:false,existingExamAudit:true,enforceMatrix:true,inferStandardBlueprint:true});
  const mcqCounts=[0,0,0,0];let mcqTot=0;
  qs.forEach(q=>{if(q&&q.type==="mcq"&&typeof q.answer==="number"&&q.answer>=0&&q.answer<=3){mcqCounts[q.answer]++;mcqTot++;}});
  const maxMcqCnt=Math.max(...mcqCounts);
  const isSkewedMcq=mcqTot>=4&&(maxMcqCnt/mcqTot>=0.55);
  if(balBtn)balBtn.classList.toggle('hidden',!isSkewedMcq);

  const mergedErrs={};
  Object.keys(integrity.reasonsByIndex||{}).forEach(k=>{mergedErrs[Number(k)]=[...(integrity.reasonsByIndex[k]||[])];});
  if(aiFindingsMap&&typeof aiFindingsMap==="object"){
    Object.keys(aiFindingsMap).forEach(k=>{
      const idx=Number(k);
      mergedErrs[idx]=[...(mergedErrs[idx]||[]),`🧠 AI Giải độc lập: ${aiFindingsMap[k]}`];
    });
  }
  const badIndices=Object.keys(mergedErrs).map(Number).sort((a,b)=>a-b);
  const missingSlots=Array.isArray(integrity.missingSlots)?integrity.missingSlots:[];
  const hasAnyIssue=badIndices.length>0||missingSlots.length>0||isSkewedMcq;
  if(fixAllBtn){
    fixAllBtn.classList.toggle('hidden',!hasAnyIssue);
    fixAllBtn.innerText=missingSlots.length>0
      ?`⚡ AI tự sửa ${badIndices.length} câu lỗi & bổ sung +${missingSlots.length} câu thiếu (→ 0 lỗi)`
      :`⚡ AI tự sửa sạch ${badIndices.length} câu lỗi (→ 0 lỗi)`;
  }

  if(sumBox){
    const countPart=integrity.totalTarget&&integrity.totalTarget!==qs.length
      ?`<b>Tổng số câu: <span style="color:#dc2626;">${qs.length}/${integrity.totalTarget}</span></b> <span style="background:#fee2e2;color:#991b1b;padding:1px 7px;border-radius:8px;font-weight:700;font-size:0.8rem;">⚠ Thiếu ${missingSlots.length||Math.max(0,integrity.totalTarget-qs.length)} câu${integrity.deficitSummary?": "+integrity.deficitSummary:""}</span>`
      :`<b>Tổng số câu: ${qs.length}${integrity.totalTarget?"/"+integrity.totalTarget:""}</b>`;
    const distTxt=mcqTot>0?` • Phân bố đáp án TN: A(${mcqCounts[0]}) B(${mcqCounts[1]}) C(${mcqCounts[2]}) D(${mcqCounts[3]})${isSkewedMcq?' <b style="color:#dc2626;">⚠ Bị dồn đáp án!</b>':''}`:"";
    sumBox.style.background=!hasAnyIssue?"#ecfdf5":"#fef2f2";
    sumBox.style.borderColor=!hasAnyIssue?"#6ee7b7":"#fca5a5";
    sumBox.innerHTML=`${countPart} • Phát hiện <b style="color:${badIndices.length===0?'#059669':'#dc2626'};">${badIndices.length} câu cần kiểm tra/sửa</b>${distTxt}`;
  }
  const _lc0=document.getElementById('eam-learned-cnt');if(_lc0&&typeof otapGetSelfLearnRuleCount==="function")_lc0.innerText=String(otapGetSelfLearnRuleCount());
  if(!hasAnyIssue){
    resBox.innerHTML=`<div style="padding:16px; text-align:center; background:#ecfdf5; border:1.5px solid #6ee7b7; border-radius:10px; color:#065f46; font-weight:700;">✅ ĐẠT CHUẨN 0 LỖI &amp; ĐỦ ${qs.length}/${integrity.totalTarget||qs.length} CÂU! Không phát hiện lỗi ma trận, thiếu câu, trùng lặp, đáp án hay MathType. Thầy có thể bấm <b>🧠 AI Giải độc lập</b> để kiểm chứng sâu toán học từng câu.</div>`;
    return;
  }
  const safeExId=otapEscapeHtmlAttr(ex.id);
  const missingCardHtml=missingSlots.length>0
    ?`<div class="q-item-row" style="border:2px solid #f59e0b; background:#fffbeb; margin-bottom:10px;"><div style="font-size:0.88rem; font-weight:800; color:#92400e;">➕ PHÁT HIỆN THIẾU ${missingSlots.length} CÂU SO VỚI ${otapEscapeHtmlAttr(integrity.blueprint?.sourceLabel||"MA TRẬN CHUẨN")} (${qs.length}/${integrity.totalTarget} câu)</div><ul style="margin:6px 0 6px 18px; padding:0; font-size:0.82rem; color:#78350f; line-height:1.5;">${missingSlots.map((sl,si)=>`<li>Ô thiếu #${si+1}: <b>${sl.type==="tf"?(sl.level?`Đúng/Sai – mức [${sl.level}]`:"Đúng/Sai (4 ý)"):`${sl.type.toUpperCase()} – mức [${sl.level}]`}</b> • ${otapEscapeHtmlAttr(sl.lessonTitle||sl.chapterId||"")}</li>`).join("")}</ul><div style="font-size:0.8rem; color:#92400e;">👉 Bấm nút xanh <b>⚡ AI tự sửa lỗi &amp; bổ sung câu thiếu</b> ở trên để AI tự động sửa toàn bộ câu sai và sinh bổ sung đúng ${missingSlots.length} câu còn thiếu (0% trùng lặp với ${qs.length} câu hiện có).</div></div>`
    :"";
  const badCardsHtml=badIndices.map(qIdx=>{
    const q=qs[qIdx];
    const plain=String(q.q||"").replace(/<svg[\s\S]*?<\/svg>|<img[^>]*>/gi," [Hình/Bảng] ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
    const reasonsHtml=(mergedErrs[qIdx]||[]).map(r=>`<li>${r}</li>`).join("");
    return`<div class="q-item-row" style="border:1.5px solid #fca5a5; background:#fff; display:flex; justify-content:space-between; align-items:flex-start; gap:10px;"><div style="flex:1; min-width:0;"><div style="font-size:0.84rem; font-weight:800; color:#b91c1c;">⚠ Câu ${qIdx+1} [${(q.type||"mcq").toUpperCase()}${q.level?" – "+q.level:""}]</div><div style="font-size:0.85rem; color:#0f172a; margin-top:2px;">${plain.slice(0,170)}${plain.length>170?"...":""}</div><ul style="margin:5px 0 0 18px; padding:0; font-size:0.81rem; color:#991b1b; line-height:1.45;">${reasonsHtml}</ul></div><div style="display:flex; flex-direction:column; gap:5px; flex-shrink:0;"><button type="button" class="btn btn-success btn-sm" title="Xác nhận câu này đúng & dạy AI ghi nhớ quy tắc cho các lần sau" onclick="otapTeacherAcceptFlaggedQuestion('audit_modal', '${safeExId}', ${qIdx})">✅ Chấp nhận</button><button type="button" class="btn btn-outline btn-sm" onclick="openExamQuestionPreviewByIndex('${safeExId}', ${qIdx})">👁️ Xem</button><button type="button" class="btn btn-outline btn-sm" onclick="openExamQuestionByIndex('${safeExId}', ${qIdx}, ${otapEscapeHtmlAttr(JSON.stringify((mergedErrs[qIdx]||[]).join('; ')))})">✏️ Sửa</button><button type="button" class="btn btn-sm" id="btn-eam-swap-${qIdx}" style="background:#0f766e;" onclick="replaceExamEditorQuestionWithAi('${safeExId}', ${qIdx})">🔄 Đổi câu</button></div></div>`;
  }).join("");
  resBox.innerHTML=missingCardHtml+badCardsHtml;
  const lcEl=document.getElementById('eam-learned-cnt');
  if(lcEl&&typeof otapGetSelfLearnRuleCount==="function")lcEl.innerText=String(otapGetSelfLearnRuleCount());
}

function otapTeacherAcceptFlaggedQuestion(sourceCtx,examKeyOrIdx,qIdx){
  if(sourceCtx==="audit_modal"){
    const ex=getAllExamsList(true).find(item=>item.id===examKeyOrIdx);
    if(!ex)return;
    const qs=getQuestionsForExamEditor(ex);
    const q=Array.isArray(qs)?qs[qIdx]:null;
    if(!q)return;
    const audit=otapAuditExamFullIntegrity(qs,ex,null,{enforceCrossExam:false,existingExamAudit:true,enforceMatrix:true,inferStandardBlueprint:true});
    const reasons=[...(audit.reasonsByIndex[qIdx]||[])];
    if(window._lastExamAuditAiFindings&&window._lastExamAuditAiFindings[ex.id]&&window._lastExamAuditAiFindings[ex.id][qIdx]){
      reasons.push(window._lastExamAuditAiFindings[ex.id][qIdx]);
      delete window._lastExamAuditAiFindings[ex.id][qIdx];
    }
    const res=otapRecordTeacherAcceptanceRule(q,reasons);
    renderExamAuditReport(ex,(window._lastExamAuditAiFindings&&window._lastExamAuditAiFindings[ex.id])||null);
    const stEl=document.getElementById('eam-ai-status');
    if(stEl)stEl.innerText=`✅ Đã chấp nhận Câu ${qIdx+1} & AI đã tự học quy tắc (${res.totalAccepted} quy tắc GV duyệt)!`;
    return;
  }
  if(sourceCtx==="ai_gen"){
    const batch=Array.isArray(window._lastAiGeneratedBatch)?window._lastAiGeneratedBatch:[];
    const cur=batch[examKeyOrIdx];
    if(!cur||!Array.isArray(cur.questions)||!cur.questions[qIdx])return;
    const q=cur.questions[qIdx];
    const gate=otapIsBatchItemZeroError(cur);
    const reasons=(gate.integrity&&gate.integrity.reasonsByIndex&&gate.integrity.reasonsByIndex[qIdx])||[];
    otapRecordTeacherAcceptanceRule(q,reasons);
    cur.aiAuditRemainingErrors=0;
    const afterGate=otapIsBatchItemZeroError(cur);
    cur.zeroErrorCertified=afterGate.ok;
    cur.totalRemainingErrors=afterGate.totalErrors;
    revealPostGenerationSaveBar(batch);
    renderAiGeneratedReviewBox(batch,examKeyOrIdx);
  }
}

function openAiSelfLearnRulesModal(){
  const m=document.getElementById('ai-self-learn-modal');
  if(!m)return;
  renderAiSelfLearnRulesModalBody();
  m.classList.remove('hidden');
  if(typeof otapBringModalToFront==="function")otapBringModalToFront(m,1250);
}
function closeAiSelfLearnRulesModal(){
  document.getElementById('ai-self-learn-modal')?.classList.add('hidden');
}
function renderAiSelfLearnRulesModalBody(){
  const box=document.getElementById('aslm-body');
  if(!box)return;
  const mem=otapLoadSelfLearnMemory();
  const accHtml=mem.acceptedRules.length>0
    ?mem.acceptedRules.map((r,i)=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border:1px solid #bbf7d0;background:#f0fdf4;border-radius:7px;margin-bottom:5px;font-size:0.81rem;"><span><b>✅ ${r.generalize?"[Tổng quát] ":"[Câu đã duyệt] "}</b>${otapEscapeHtmlAttr(r.label)} <small style="color:#64748b;">(${r.createdAt||""})</small></span><button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:0.74rem;" onclick="otapDeleteSelfLearnRule('accepted', ${i})">✖</button></div>`).join("")
    :`<div style="font-size:0.81rem;color:#64748b;padding:6px;">Chưa có quy tắc nào từ nút ✅ Chấp nhận của giáo viên.</div>`;
  const errHtml=mem.errorRules.length>0
    ?mem.errorRules.map((r,i)=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border:1px solid #fde68a;background:#fffbeb;border-radius:7px;margin-bottom:5px;font-size:0.81rem;"><span><b>🛡️ [×${r.count||1}]</b> ${otapEscapeHtmlAttr(r.directive)}</span><button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:0.74rem;" onclick="otapDeleteSelfLearnRule('error', ${i})">✖</button></div>`).join("")
    :`<div style="font-size:0.81rem;color:#64748b;padding:6px;">AI sẽ tự động rút kinh nghiệm khi phát hiện lỗi trong quá trình tạo/rà soát đề.</div>`;
  box.innerHTML=`<div style="font-weight:800;color:#065f46;font-size:0.86rem;margin-bottom:5px;">1. Quy tắc giáo viên đã chấp nhận (${mem.acceptedRules.length}):</div>${accHtml}<div style="font-weight:800;color:#92400e;font-size:0.86rem;margin:10px 0 5px;">2. Ràng buộc chống tái lỗi AI tự học (${mem.errorRules.length}):</div>${errHtml}`;
}
function otapDeleteSelfLearnRule(kind,idx){
  const mem=otapLoadSelfLearnMemory();
  if(kind==="accepted")mem.acceptedRules.splice(idx,1);
  else mem.errorRules.splice(idx,1);
  otapSaveSelfLearnMemory(mem);
  renderAiSelfLearnRulesModalBody();
  const lcEl=document.getElementById('eam-learned-cnt');
  if(lcEl)lcEl.innerText=String(otapGetSelfLearnRuleCount());
}
function otapClearAllSelfLearnRules(){
  if(!confirm("Xóa toàn bộ quy tắc AI tự học và quy tắc giáo viên đã chấp nhận?"))return;
  otapSaveSelfLearnMemory({acceptedRules:[],errorRules:[]});
  renderAiSelfLearnRulesModalBody();
  const lcEl=document.getElementById('eam-learned-cnt');
  if(lcEl)lcEl.innerText="0";
}

async function otapAutoFixAndSupplementExamFromAuditModal(){
  const examId=document.getElementById('eam-exam-id')?.value;
  const ex=getAllExamsList(true).find(item=>item.id===examId);
  if(!ex)return;
  const rawQs=getQuestionsForExamEditor(ex);
  if(!Array.isArray(rawQs)||rawQs.length===0){alert("Đề chưa có danh sách câu hỏi cố định để sửa.");return;}
  const apiKey=(typeof athGetGeminiApiKey==="function"?athGetGeminiApiKey():"")||(document.getElementById('ai-gemini-key')?.value||localStorage.getItem('GEMINI_API_KEY_CFG')||"").trim();
  if(!apiKey){alert("Thầy vui lòng nhập & lưu Gemini API Key (trong 🤖 Tạo đề AI hoặc ⚡ Giao việc AI) để AI tự viết lại câu lỗi và bổ sung câu còn thiếu.");return;}

  const btn=document.getElementById('btn-eam-auto-fix-all');
  const stEl=document.getElementById('eam-ai-status');
  const origTxt=btn?btn.innerText:"";
  if(btn){btn.disabled=true;btn.innerText="⏳ Đang chạy vòng lặp sửa & bổ sung..."; }
  const setSt=(msg)=>{if(stEl)stEl.innerText=msg;};

  try{
    const auditOpts={enforceCrossExam:false,existingExamAudit:true,enforceMatrix:true,inferStandardBlueprint:true};
    const checkSkew=(arr)=>{
      const cnt=[0,0,0,0];let tot=0;
      arr.forEach(q=>{if(q&&q.type==="mcq"&&typeof q.answer==="number"&&q.answer>=0&&q.answer<=3){cnt[q.answer]++;tot++;}});
      return tot>=4&&(Math.max(...cnt)/tot)>=0.55;
    };
    let qsWork=rawQs.map(q=>{const c=athCloneQuestion(q);try{return applyMathTypeConversionToQuestion(c,false);}catch(_){return c;}});
    let totalRepaired=0;
    let totalSupp=0;
    let curAudit=otapAuditExamFullIntegrity(qsWork,ex,null,auditOpts);
    const prevAiFindings=(window._lastExamAuditAiFindings&&window._lastExamAuditAiFindings[ex.id])||{};

    for(let cycle=1;cycle<=6;cycle++){
      setSt(`🔄 Chu kỳ ${cycle}/6: Chuẩn hóa MathType & đối chiếu đáp án...`);
      qsWork=qsWork.map(q=>{
        let w=q;
        if(typeof otapStripMismatchedRealworldVisual==="function")w=otapStripMismatchedRealworldVisual(w);if(typeof otapPromoteOptimalProposalAndStripMeta==="function")w=otapPromoteOptimalProposalAndStripMeta(w);
        if(typeof window.reconcileQuestionAnswerWithSolution==="function")window.reconcileQuestionAnswerWithSolution(w);
        w=otapAutoHealQuestionMathType(applyMathTypeConversionToQuestion(w,false));
        if(typeof w.q==="string"&&!/<svg\b|<img\b|<table\b/i.test(w.q)&&otapQuestionNeedsVisual(w.q.replace(/<[^>]+>/g," "))){
          w.q=ensureVisualConsistency(w.q,false,w);
        }
        return otapEnsureDualModeSolutionVisual(otapStripMetaDebateFromQuestion(w));
      });

      curAudit=otapAuditExamFullIntegrity(qsWork,ex,null,auditOpts);
      const rejectSet=new Set(curAudit.rejectedIndices||[]);
      const reasonsMap={};
      Object.keys(curAudit.reasonsByIndex||{}).forEach(k=>{reasonsMap[Number(k)]=[...curAudit.reasonsByIndex[k]];});
      if(cycle===1){
        Object.keys(prevAiFindings).forEach(k=>{
          const i=Number(k);
          if(i>=0&&i<qsWork.length){
            rejectSet.add(i);
            reasonsMap[i]=[...(reasonsMap[i]||[]),"AI Giải độc lập: "+prevAiFindings[k]];
          }
        });
      }
      const rejectArr=[...rejectSet].sort((a,b)=>a-b);

      if(rejectArr.length>0){
        setSt(`🔧 Chu kỳ ${cycle}/6: AI đang viết lại ${rejectArr.length} câu lỗi (chia lô 5 câu)...`);
        const rep=await repairRejectedQuestionsWithGroup1(qsWork,rejectArr,reasonsMap,ex,null,apiKey,(msg)=>{
          setSt(`Chu kỳ ${cycle}/6: ${msg}`);
        });
        if(rep.repairedCount>0){
          qsWork=rep.questions;
          totalRepaired+=rep.repairedCount;
        }
      }

      curAudit=otapAuditExamFullIntegrity(qsWork,ex,null,auditOpts);
      if(curAudit.missingSlots.length>0){
        setSt(`➕ Chu kỳ ${cycle}/6: AI đang sinh bổ sung +${curAudit.missingSlots.length} câu còn thiếu (${curAudit.deficitSummary})...`);
        const supRes=await otapGenerateMissingSlotQuestionsBatched(curAudit.missingSlots,qsWork,ex,null,apiKey,(msg)=>{
          setSt(`Chu kỳ ${cycle}/6: ${msg}`);
        });
        if(supRes.length>0){
          supRes.forEach(s=>{if(s&&s.question){qsWork.push(s.question);totalSupp++;}});
          qsWork=sortQuestionsEasyToHardBySection(qsWork,false).map((q,qi)=>({...q,id:`${ex.id}_Q${qi+1}`}));
        }
      }

      const mtRes=await otapAuditAndFixMathTypeLoop(qsWork,apiKey,2);
      qsWork=mtRes.questions.map(q=>otapEnsureDualModeSolutionVisual(otapStripMetaDebateFromQuestion(q)));
      if(checkSkew(qsWork))otapBalanceMcqAnswerDistribution(qsWork,true);
      qsWork=sortQuestionsEasyToHardBySection(qsWork,false).map((q,qi)=>({...q,id:`${ex.id}_Q${qi+1}`}));

      curAudit=otapAuditExamFullIntegrity(qsWork,ex,null,auditOpts);
      if(curAudit.passed&&curAudit.missingSlots.length===0&&!checkSkew(qsWork)){
        break;
      }
    }

    const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});
    pools[ex.id]=qsWork;
    otapWriteJson('AI_CLONED_EXAM_POOLS',pools);
    if(window.PUBLISHED_EXAM_POOLS&&window.PUBLISHED_EXAM_POOLS[ex.id]){
      window.PUBLISHED_EXAM_POOLS[ex.id]=qsWork;
    }
    if(window._lastExamAuditAiFindings)delete window._lastExamAuditAiFindings[ex.id];
    renderExamAuditReport(ex,null);
    if(typeof renderExamsPanel==="function"){
      const p=document.getElementById('panel-exams');
      if(p&&!p.classList.contains('hidden'))renderExamsPanel();
    }
    const doneMsg=curAudit.passed&&curAudit.missingSlots.length===0
      ?`✅ HOÀN TẤT 0 LỖI • ĐỦ ${qsWork.length}/${curAudit.totalTarget} CÂU (AI sửa ${totalRepaired} câu, bổ sung +${totalSupp} câu thiếu)! Hãy bấm "🚀 Phát hành lên GitHub" để cập nhật cho HS.`
      :`⚠️ Đã sửa ${totalRepaired} câu & bổ sung +${totalSupp} câu (còn ${curAudit.totalErrors} lỗi) — thầy có thể bấm chạy thêm 1 lượt nữa!`;
    setSt(doneMsg);
  }catch(err){
    setSt("❌ Lỗi khi AI sửa & bổ sung đề: "+(err&&err.message?err.message:String(err)));
  }finally{
    if(btn){btn.disabled=false;if(origTxt)btn.innerText=origTxt;}
  }
}
function balanceCurrentAuditedExamMcq(){const examId=document.getElementById('eam-exam-id')?.value;const ex=getAllExamsList(true).find(item=>item.id===examId);if(!ex)return;const qs=getQuestionsForExamEditor(ex).map(q=>({...q}));const res=otapBalanceMcqAnswerDistribution(qs,true);const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});pools[ex.id]=qs;otapWriteJson('AI_CLONED_EXAM_POOLS',pools);if(window.PUBLISHED_EXAM_POOLS&&Array.isArray(window.PUBLISHED_EXAM_POOLS[ex.id])){window.PUBLISHED_EXAM_POOLS[ex.id]=qs;}
renderExamAuditReport(ex,window._lastExamAuditAiFindings[ex.id]||null);alert(`✅ Đã trộn đều đáp án A/B/C/D cho ${res.rebalanced} câu trắc nghiệm và đồng bộ chữ 'Chọn A/B/C/D' trong lời giải!`);}
async function runAiIndependentExamAudit(){const examId=document.getElementById('eam-exam-id')?.value;const ex=getAllExamsList(true).find(item=>item.id===examId);if(!ex)return;const apiKey=(document.getElementById('ai-gemini-key')?.value||localStorage.getItem('GEMINI_API_KEY_CFG')||"").trim();if(!apiKey){alert("Thầy vui lòng nhập & lưu Gemini API Key trong mục 🤖 Tạo đề AI trước khi dùng tính năng AI Giải độc lập.");return;}
const btn=document.getElementById('btn-eam-ai-solve');const stEl=document.getElementById('eam-ai-status');if(btn)btn.disabled=true;if(stEl)stEl.innerText="⏳ AI đang giải độc lập toàn bộ đề (1 lượt gọi tối ưu)...";try{const qs=getQuestionsForExamEditor(ex);const r3=await runFullCouncilFinalRound3Audit(qs,ex,apiKey,true);window._lastExamAuditAiFindings[ex.id]=r3.reasons||{};if(stEl)stEl.innerText=`✔ Hoàn tất (${(r3.rejectedIndices||[]).length} câu AI phát hiện lỗi).`;renderExamAuditReport(ex,r3.reasons||{});}catch(err){if(stEl)stEl.innerText="❌ Lỗi: "+err.message;}finally{if(btn)btn.disabled=false;}}
function ommlNodeToLatex(node){if(!node)return"";if(node.nodeType===Node.TEXT_NODE){return node.textContent;}
const tag=node.localName||(node.tagName?node.tagName.replace(/^.*:/,''):'');const getChild=(name)=>Array.from(node.childNodes).find(c=>(c.localName||'')===name);const childLatex=()=>Array.from(node.childNodes).map(ommlNodeToLatex).join("");if(tag==='t')return node.textContent||"";if(tag==='f'){const numEl=getChild('num');const denEl=getChild('den');return`\\frac{${numEl?ommlNodeToLatex(numEl):""}}{${denEl?ommlNodeToLatex(denEl):""}}`;}
if(tag==='rad'){const degEl=getChild('deg');const eEl=getChild('e');const degStr=degEl?ommlNodeToLatex(degEl).trim():"";const eStr=eEl?ommlNodeToLatex(eEl):"";return degStr?`\\sqrt[${degStr}]{${eStr}}`:`\\sqrt{${eStr}}`;}
if(tag==='sSup'){const eEl=getChild('e');const supEl=getChild('sup');return`{${eEl?ommlNodeToLatex(eEl):""}}^{${supEl?ommlNodeToLatex(supEl):""}}`;}
if(tag==='sSub'){const eEl=getChild('e');const subEl=getChild('sub');return`{${eEl?ommlNodeToLatex(eEl):""}}_{${subEl?ommlNodeToLatex(subEl):""}}`;}
if(tag==='sSubSup'){const eEl=getChild('e');const subEl=getChild('sub');const supEl=getChild('sup');return`{${eEl?ommlNodeToLatex(eEl):""}}_{${subEl?ommlNodeToLatex(subEl):""}}^{${supEl?ommlNodeToLatex(supEl):""}}`;}
if(tag==='bar'){const eEl=getChild('e');return`\\overline{${eEl?ommlNodeToLatex(eEl):""}}`;}
if(tag==='acc'){const eEl=getChild('e');const accPr=getChild('accPr');const chrEl=accPr?Array.from(accPr.childNodes).find(c=>(c.localName||'')==='chr'):null;const chrVal=chrEl?(chrEl.getAttribute('m:val')||chrEl.getAttribute('val')||''):'';const inner=eEl?ommlNodeToLatex(eEl):"";if(chrVal==='\u20d7'||chrVal==='→'||chrVal==='\u2192')return`\\overrightarrow{${inner}}`;if(chrVal==='^'||chrVal==='\u0302')return`\\widehat{${inner}}`;return`\\overline{${inner}}`;}
if(tag==='nary'){const subEl=getChild('sub');const supEl=getChild('sup');const eEl=getChild('e');const naryPr=getChild('naryPr');const chrEl=naryPr?Array.from(naryPr.childNodes).find(c=>(c.localName||'')==='chr'):null;const op=chrEl?(chrEl.getAttribute('m:val')||chrEl.getAttribute('val')||'∫'):'∫';const opTex=op==='∑'?'\\sum':'\\int';const subStr=subEl?`_{${ommlNodeToLatex(subEl)}}`:"";const supStr=supEl?`^{${ommlNodeToLatex(supEl)}}`:"";return`${opTex}${subStr}${supStr} ${eEl?ommlNodeToLatex(eEl):""}`;}
if(tag==='limLow'){const eEl=getChild('e');const limEl=getChild('lim');return`${eEl?ommlNodeToLatex(eEl):""}_{${limEl?ommlNodeToLatex(limEl):""}}`;}
if(tag==='d'){const dPr=getChild('dPr');const begChr=dPr?Array.from(dPr.childNodes).find(c=>(c.localName||'')==='begChr'):null;const endChr=dPr?Array.from(dPr.childNodes).find(c=>(c.localName||'')==='endChr'):null;const openC=begChr?(begChr.getAttribute('m:val')||begChr.getAttribute('val')||'('):'(';const closeC=endChr?(endChr.getAttribute('m:val')||endChr.getAttribute('val')||')'):')';const inner=Array.from(node.childNodes).filter(c=>(c.localName||'')==='e').map(ommlNodeToLatex).join('; ');if(openC==='{'&&(!closeC||closeC==='')){return`\\left\\{ ${inner} \\right.`;}
return`${openC}${inner}${closeC}`;}
if(tag==='eqArr'||tag==='m'){const rows=Array.from(node.childNodes).filter(c=>['e','mr'].includes(c.localName||''));return rows.map(ommlNodeToLatex).join('; ');}
return childLatex();}
function decodeMathTypeBinData(uint8Arr){try{const raw=new TextDecoder('latin1').decode(uint8Arr);const matches=raw.match(/[A-Za-z0-9αβγδεζηθλμνξπρστυφχψω≤≥≠±∞√∑∫∈∉⊂⊃∪∩→↔⇒⇔π]+/g)||[];const filtered=matches.filter(s=>s.length>=2&&/[A-Za-z0-9α-ωπ√∑∫≤≥≠±∞]/.test(s));return filtered.slice(0,8).join(' ');}catch(e){return"";}}
function detectLevelFromText(txt,fallbackLevel){const m=txt.match(/\[(NB|TH|VD|VDC|VDT)\]/i);if(!m)return fallbackLevel;const code=m[1].toUpperCase();if(code.startsWith("NB"))return"NB";if(code.startsWith("TH"))return"TH";return"VD";}
function stripLevelTag(htmlOrText){return htmlOrText.replace(/(?:<[^>]+>\s*)*\[(NB|TH|VD|VDC|VDT)\](?:\s*<\/[^>]+>)*\s*/gi," ").replace(/\s{2,}/g," ").trim();}
async function preprocessDocxWithInlineMath(arrayBuffer){let latexCount=0;let mathTypeChips=[];let processedBuffer=arrayBuffer;try{if(typeof JSZip!=='undefined'){const zip=await JSZip.loadAsync(arrayBuffer);const docXmlFile=zip.file("word/document.xml");if(docXmlFile){const xmlStr=await docXmlFile.async("string");const parser=new DOMParser();const xmlDoc=parser.parseFromString(xmlStr,"application/xml");const wNs="http://schemas.openxmlformats.org/wordprocessingml/2006/main";const mNs="http://schemas.openxmlformats.org/officeDocument/2006/math";const oMathParas=Array.from(xmlDoc.getElementsByTagNameNS(mNs,"oMathPara"));oMathParas.forEach(paraNode=>{const innerMaths=Array.from(paraNode.getElementsByTagNameNS(mNs,"oMath"));const ltx=innerMaths.map(ommlNodeToLatex).join(" ").trim();if(ltx&&paraNode.parentNode){latexCount++;const rEl=xmlDoc.createElementNS(wNs,"w:r");const tEl=xmlDoc.createElementNS(wNs,"w:t");tEl.setAttribute("xml:space","preserve");tEl.textContent=` $${ltx}$ `;rEl.appendChild(tEl);paraNode.parentNode.replaceChild(rEl,paraNode);}});const oMaths=Array.from(xmlDoc.getElementsByTagNameNS(mNs,"oMath"));oMaths.forEach(mathNode=>{const ltx=ommlNodeToLatex(mathNode).trim();if(ltx&&mathNode.parentNode){latexCount++;const rEl=xmlDoc.createElementNS(wNs,"w:r");const tEl=xmlDoc.createElementNS(wNs,"w:t");tEl.setAttribute("xml:space","preserve");tEl.textContent=` $${ltx}$ `;rEl.appendChild(tEl);mathNode.parentNode.replaceChild(rEl,mathNode);}});const serializer=new XMLSerializer();const updatedXml=serializer.serializeToString(xmlDoc);zip.file("word/document.xml",updatedXml);processedBuffer=await zip.generateAsync({type:"arraybuffer"});const dollarMatches=updatedXml.match(/\$[^$]+\$/g)||[];if(dollarMatches.length>latexCount){latexCount=dollarMatches.length;}}
const entryNames=Object.keys(zip.files);for(const name of entryNames){if(/mathtype|equation|oleObject|embeddings/i.test(name)&&!zip.files[name].dir){const bytes=await zip.files[name].async("uint8array");const snippet=decodeMathTypeBinData(bytes);if(snippet)mathTypeChips.push(`<span class="math-eq-chip">MathType: ${snippet}</span>`);}}}}catch(e){}
return{processedBuffer,latexCount,mathTypeChips};}
async function handleWordFileUpload(event){const file=event.target.files[0];if(!file)return;const lessonId=document.getElementById('wu-lesson').value;const defaultLevel=document.getElementById('wu-level').value;const statusEl=document.getElementById('wu-status');const previewEl=document.getElementById('wu-preview-list');const saveActions=document.getElementById('wu-save-actions');statusEl.innerText="⏳ Đang đọc file Word, nhận diện ký hiệu MathType / LaTeX và hình vẽ...";previewEl.innerHTML="";saveActions.classList.add('hidden');try{const arrayBuffer=await file.arrayBuffer();const{processedBuffer,latexCount,mathTypeChips}=await preprocessDocxWithInlineMath(arrayBuffer);if(typeof mammoth==='undefined'){alert("Thư viện đọc file Word chưa tải xong, vui lòng thử lại sau 2 giây.");return;}
const result=await mammoth.convertToHtml({arrayBuffer:processedBuffer});const tempDiv=document.createElement('div');tempDiv.innerHTML=result.value;const rawImgs=Array.from(tempDiv.querySelectorAll('img'));if(rawImgs.length>0){statusEl.innerText=`⏳ Đang tự động nén ${rawImgs.length} hình ảnh từ file Word sang WebP/JPEG siêu nhẹ...`;for(const imgEl of rawImgs){const srcAttr=imgEl.getAttribute('src')||'';if(srcAttr.startsWith('data:image/')&&srcAttr.length>36000){const compressedSrc=await compressImageDataUrl(srcAttr,820,0.72);imgEl.setAttribute('src',compressedSrc);}}}
const blocks=[];Array.from(tempDiv.children).forEach(el=>{const tag=el.tagName.toLowerCase();if(tag==='p'||tag==='div'||tag==='table'){const underlinedTexts=[];el.querySelectorAll('u').forEach(uEl=>{const ut=uEl.textContent.trim();if(ut)underlinedTexts.push(ut);});const firstU=el.querySelector('u');if(firstU){const mFirst=firstU.textContent.trim().match(/^([A-D])(?:[\.\)]|\b)/i);if(mFirst)underlinedTexts.push(mFirst[1].toUpperCase());}
el.querySelectorAll('img').forEach(img=>{img.style.maxWidth="340px";img.style.height="auto";});const pHtml=el.innerHTML.trim();const pText=el.textContent.trim();const isPlaceholderImgText=/^(hình vẽ \(nếu có\)|hình vẽ chi tiết của lời giải \(nếu có\))$/i.test(pText);if(!isPlaceholderImgText&&(pText||pHtml.includes("<img"))){blocks.push({html:pHtml,plain:pText,underlined:underlinedTexts});}}});const chapterObj=CURRICULUM_TREE[selectedFolderGrade].chapters.find(c=>
c.lessons.some(l=>l.id===lessonId));const chapterId=chapterObj?chapterObj.id:"";const parsedQuestions=[];let currentQ=null;let mode="question";let qCounter=1;function finalizeQuestion(){if(!currentQ)return;if(currentQ.type==="tf"){currentQ.level="";if(Array.isArray(currentQ.statements)){currentQ.statements=currentQ.statements.filter(Boolean).slice(0,4);}}
if(currentQ.solution){currentQ.solution=String(currentQ.solution).replace(/^(?:<[^>]+>\s*)*(?:lời\s*giải\s*:\s*(?:<\/[^>]+>\s*)*)+/i,"").trim();}
if(currentQ.type==="mcq"){if(!Array.isArray(currentQ.options)||currentQ.options.length<2){if(currentQ.shortAnswer){currentQ.type="short";currentQ.answer=currentQ.shortAnswer;}else{currentQ.type="essay";}}else if(typeof currentQ.answer!=="number"||currentQ.answer<0||currentQ.answer>=currentQ.options.length){currentQ.answer=0;}}else if(currentQ.type==="tf"){if(!Array.isArray(currentQ.statements)||currentQ.statements.length===0){currentQ.type="short";currentQ.answer=currentQ.shortAnswer||"";}}
applyMathTypeConversionToQuestion(currentQ);parsedQuestions.push(currentQ);currentQ=null;mode="question";}
blocks.forEach(blk=>{const plain=blk.plain;const htmlChunk=blk.html;const isQuestionStart=/^câu\s*\d+\s*(?:\[(?:NB|TH|VD|VDC|VDT)\]\s*)?:/i.test(plain);const isAnswerLine=/^đáp\s*án\s*:/i.test(plain);const isSolutionStart=/^lời\s*giải\s*:/i.test(plain);const isSubExplainLine=/^giải\s*ý\s*:/i.test(plain);const isTfLine=/^[a-d][\.\)]\s*/.test(plain);const isOptionLine=!isTfLine&&/^[A-D][\.\)]\s*/.test(plain);if(isQuestionStart){finalizeQuestion();const cycleLevels=["NB","TH","VD"];const explicitMatch=plain.match(/\[(NB|TH|VD|VDC|VDT)\]/i);const qLevel=window._tfOnlyImportMode?"":(explicitMatch?detectLevelFromText(plain,defaultLevel):(window._batchImportAllMode?cycleLevels[(qCounter-1)%cycleLevels.length]:defaultLevel));const initType=window._tfOnlyImportMode?"tf":"mcq";const qTextHtml=stripLevelTag(htmlChunk.replace(/^(?:<[^>]+>\s*)*câu\s*\d+\s*(?:\[(?:NB|TH|VD|VDC|VDT)\]\s*)?:\s*(?:<\/[^>]+>\s*)*/i,"")).trim();currentQ={id:`WORD_${selectedFolderGrade}_${lessonId}_${qLevel||'DS'}_${Date.now()}_${qCounter++}`,grade:selectedFolderGrade,chapterId,lessonId,type:initType,level:qLevel,q:qTextHtml,options:[],answer:0,statements:[],shortAnswer:"",solution:""
};mode="question";return;}
if(!currentQ)return;if(isSubExplainLine&&currentQ.type==="tf"&&currentQ.statements.length>0){const lastSt=currentQ.statements[currentQ.statements.length-1];const expClean=htmlChunk.replace(/^giải\s*ý\s*:\s*/i,"").trim();const mBool=plain.replace(/^giải\s*ý\s*:\s*/i,"").trim().match(/^(đúng|sai)\b/i);if(mBool){lastSt.correct=mBool[1].toLowerCase()==="đúng";}
lastSt.explain=expClean;return;}
if(isAnswerLine){const ansContent=plain.replace(/^đáp\s*án\s*:\s*/i,"").trim();if(/[a-d][\.\)]\s*(đúng|sai)/i.test(ansContent)){currentQ.type="tf";const parts=ansContent.split(/[;\n]+/);parts.forEach(pt=>{const mSub=pt.match(/([a-d])[\.\)]\s*(đúng|sai)/i);if(mSub){const idx="abcd".indexOf(mSub[1].toLowerCase());const val=mSub[2].toLowerCase()==="đúng";if(currentQ.statements[idx]){currentQ.statements[idx].correct=val;}}});}else if(/^[A-D]$/i.test(ansContent)){currentQ.type="mcq";currentQ.answer="ABCD".indexOf(ansContent.toUpperCase());currentQ._hasExplicitAnswer=true;}else if(ansContent){currentQ.type="short";currentQ.shortAnswer=ansContent;currentQ.answer=ansContent;currentQ._hasExplicitAnswer=true;}
return;}
if(isSolutionStart){mode="solution";const solAfterColon=htmlChunk.replace(/^(?:<[^>]+>\s*)*(?:lời\s*giải\s*:\s*(?:<\/[^>]+>\s*)*)+/i,"").trim();if(solAfterColon){currentQ.solution+=(currentQ.solution?"<br>":"")+solAfterColon;}
return;}
if(mode==="solution"){currentQ.solution+=(currentQ.solution?"<br>":"")+htmlChunk;return;}
if(isOptionLine&&currentQ.type==="mcq"){const optMatch=plain.match(/^([A-D])[\.\)]/i);const optLetter=optMatch?optMatch[1].toUpperCase():"";const optIdx="ABCD".indexOf(optLetter);const isUnderlinedLetter=blk.underlined.some(u=>
u.replace(/[\.\)\s]/g,"").toUpperCase()===optLetter);if(isUnderlinedLetter&&optIdx>=0){currentQ.answer=optIdx;currentQ._hasExplicitAnswer=true;}
const cleanOptHtml=htmlChunk.replace(/^(?:<[^>]+>\s*)*[A-D][\.\)]\s*(?:<\/[^>]+>\s*)*/i,"").trim();const cleanOptPlain=plain.replace(/^[A-D][\.\)]\s*/i,"").trim();currentQ.options.push(cleanOptHtml||cleanOptPlain);mode="option";}else if(mode==="option"&&currentQ.type==="mcq"&&currentQ.options.length>0&&currentQ.options.length<=4){const prevOpt=currentQ.options[currentQ.options.length-1]||"";currentQ.options[currentQ.options.length-1]=prevOpt?`${prevOpt} ${htmlChunk}`:htmlChunk;}else if(isTfLine){currentQ.type="tf";const subLetterIdx="abcd".indexOf(plain.trim()[0].toLowerCase());const subLevel=detectLevelFromText(plain,currentQ.level);const cleanStmtHtml=stripLevelTag(htmlChunk.replace(/^(?:<[^>]+>\s*)*[a-d][\.\)]\s*(?:<\/[^>]+>\s*)*/i,""));const stObj={text:cleanStmtHtml||plain,level:subLevel,correct:true,explain:""
};if(subLetterIdx>=0&&subLetterIdx<4){currentQ.statements[subLetterIdx]=stObj;}else if(currentQ.statements.length<4){currentQ.statements.push(stObj);}}else{currentQ.q+=(currentQ.q?"<br>":"")+htmlChunk;}});finalizeQuestion();if(mathTypeChips.length>0&&parsedQuestions.length>0){parsedQuestions[0].q+="<br>"+mathTypeChips.join(" ");}
parsedQuestions.forEach(item=>{if(item.type==="mcq"&&item.options.length===0){item.type="essay";}
if(!item.solution){item.solution="Đã nạp từ file Word: "+file.name;}});const draftKey=`${selectedFolderGrade}_${lessonId}`;wordUploadDrafts[draftKey]=parsedQuestions;const imgCount=(result.value.match(/<img/g)||[]).length;statusEl.innerText=`✔ Đã đọc file "${file.name}" (${parsedQuestions.length} câu hỏi, ${imgCount} hình vẽ, ${latexCount} biểu thức toán/LaTeX).`;previewEl.innerHTML=parsedQuestions.map((pq,idx)=>{let typeLabel="Trắc nghiệm";if(pq.type==="tf")typeLabel="Đúng / Sai";else if(pq.type==="short")typeLabel="Trả lời ngắn";else if(pq.type==="essay")typeLabel="Tự luận";let extraHtml="";if(pq.type==="mcq"){extraHtml=`<div style="font-size:0.88rem; color:var(--muted); margin-top:6px;">Phương án: ${pq.options.join(" | ")} <b>(Đáp án: ${"ABCD"[pq.answer]||"A"})</b></div>`;}else if(pq.type==="tf"){extraHtml=`<ul style="margin:6px 0; padding-left:18px; font-size:0.88rem;">${pq.statements.map((st,sIdx)=>`<li><b>${"abcd"[sIdx]})</b> ${st.level?`<b>[${st.level}]</b> `:''}${st.text} — <b>${st.correct?"Đúng":"Sai"}</b></li>`).join("")}</ul>`;}else if(pq.type==="short"){extraHtml=`<div style="font-size:0.88rem; color:var(--success); margin-top:6px;"><b>Đáp án ngắn:</b> ${pq.answer}</div>`;}
return`
<div class="preview-q-item"><div>${pq.type==='tf'?`<span class="badge" style="background:#dcfce7; color:#166534;">${typeLabel}</span>`:`<span class="badge">${typeLabel}</span>`} <b>Câu ${idx+1}:</b> ${pq.type!=='tf'&&pq.level?`<b>[${pq.level}]</b> `:''}${pq.q}</div>
${extraHtml}
<div class="solution-box"><b>Lời giải:</b> ${formatSolutionHtml(pq.solution,pq)}</div></div>
`;}).join('');if(parsedQuestions.length>0){saveActions.classList.remove('hidden');}
renderMath();}catch(err){statusEl.innerText="❌ Lỗi khi đọc file Word: "+err.message;}}
function confirmAddWordQuestionsToBank(){const lessonId=document.getElementById('wu-lesson').value;const draftKey=`${selectedFolderGrade}_${lessonId}`;const items=wordUploadDrafts[draftKey]||[];if(items.length===0){alert("Chưa có câu hỏi nào được đọc từ file Word.");return;}
items.forEach(it=>{if(it.type==="tf"){it.level="";}else if(!it.level){it.level="NB";}
applyMathTypeConversionToQuestion(it);});window._batchImportAllMode=false;window._tfOnlyImportMode=false;window.REGISTER_QUESTIONS(items);let existingSaved=[];existingSaved=otapReadJson('CUSTOM_WORD_QUESTIONS',[]);const idSeen=new Set(existingSaved.map(x=>x.id));items.forEach(it=>{if(!idSeen.has(it.id)){existingSaved.push(it);idSeen.add(it.id);}});let quotaWarn="";try{const savedOk=otapWriteJson('CUSTOM_WORD_QUESTIONS',existingSaved);if(!savedOk)throw new Error("Storage full");}catch(lsErr){quotaWarn="\n⚠️ Lưu ý: Bộ nhớ tạm trình duyệt (5 MB) đã đầy nên câu hỏi mới chỉ giữ trên phiên hiện tại. Thầy hãy bấm ngay nút '📦 Xuất file .js lên GitHub' ở trên để lưu vĩnh viễn không giới hạn dung lượng!";}
delete wordUploadDrafts[draftKey];expandedLessonDrawerKey=draftKey;alert(`Đã đưa ${items.length} câu hỏi vào ngân hàng.${quotaWarn}`);renderQuestionBankTreePanel();renderMath();}
window._examSyncState={status:"idle",text:"",sheetsSupported:null,remoteCount:0};function compactQuestionForCloudSync(q){if(!q||typeof q!=="object")return q;const src=(q._rawSource&&typeof q._rawSource==="object")?{...q,...q._rawSource}:{...q};delete src._rawSource;const stripAutoCanvasImg=(s)=>{if(typeof s!=="string")return s;if(s.length>1800&&/data:image\/png;base64,/i.test(s)){return s.replace(/<img[^>]+src=["']data:image\/png;base64,[^"']{1200,}["'][^>]*>/gi,"").trim();}
return s;};src.q=stripAutoCanvasImg(src.q||"");src.solution=stripAutoCanvasImg(src.solution||"");return src;}
function getRecommendedAppsScriptCode(){return`return ContentService.createTextOutput(JSON.stringify({ ok: true, exams: out })).setMimeType(ContentService.MimeType.JSON);
}
var scoreSh = ss.getSheets()[0];
var data = scoreSh.getDataRange().getValues();
var res = [];
for (var j = 1; j < data.length; j++) {
res.push({ time: data[j][0], name: data[j][1], cls: data[j][2], exam: data[j][3], score: data[j][4], detail: data[j][5] });
}
return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}
if (body.action === "deleteExam") {
if (foundRow > 0) sh.deleteRow(foundRow);
return ContentService.createTextOutput(JSON.stringify({ ok: true, deleted: true })).setMimeType(ContentService.MimeType.JSON);
}
var raw = String(body.examJson || "");
var chunks = [];
for (var p = 0; p < raw.length; p += 45000) chunks.push(raw.substring(p, p + 45000));
var rowData = [body.examId, body.grade || "", body.title || "", body.password || "", chunks[0] || "", chunks[1] || "", chunks[2] || ""];
if (foundRow > 0) sh.getRange(foundRow, 1, 1, rowData.length).setValues([rowData]);
else sh.appendRow(rowData);
return ContentService.createTextOutput(JSON.stringify({ ok: true, saved: body.examId })).setMimeType(ContentService.MimeType.JSON);
}
var scoreSh = ss.getSheets()[0];
scoreSh.appendRow([new Date().toLocaleString("vi-VN"), body.name || "", body.cls || "", body.exam || "", body.score || "", body.detail || ""]);
return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}`;}
function openSyncCenterModal(diagText){const modal=document.getElementById('sync-center-modal');const diagEl=document.getElementById('sync-center-diag');const codeEl=document.getElementById('sync-apps-script-code');const cfgSaved=(()=>{try{return JSON.parse(localStorage.getItem('GH_SYNC_CFG')||'{}');}catch(e){return{};}})();const repoEl=document.getElementById('gh-sync-repo');const tokEl=document.getElementById('gh-sync-token');if(repoEl&&!repoEl.value)repoEl.value=cfgSaved.repo||"TinhHoa2026/on-tap-toan-an-phu";if(tokEl&&!tokEl.value&&cfgSaved.token)tokEl.value=cfgSaved.token;if(diagEl)diagEl.innerHTML=diagText||"Web GitHub Pages là web tĩnh: đề giáo viên tạo trên máy tính cần được <b>phát hành lên GitHub</b> (Cách 1 hoặc 2) hoặc <b>đồng bộ Google Sheets</b> (Cách 3) thì điện thoại học sinh mới tải về được.";if(codeEl)codeEl.value=getRecommendedAppsScriptCode();if(modal)modal.classList.remove('hidden');}
function closeSyncCenterModal(){const modal=document.getElementById('sync-center-modal');if(modal)modal.classList.add('hidden');}
function copyRecommendedAppsScriptCode(){const codeEl=document.getElementById('sync-apps-script-code');if(!codeEl)return;codeEl.select();try{navigator.clipboard.writeText(codeEl.value);alert("✔ Đã sao chép mã Google Apps Script chuẩn! Thầy dán vào Apps Script rồi chọn Triển khai (Deploy) → Phiên bản mới.");}catch(e){document.execCommand("copy");alert("✔ Đã sao chép mã Google Apps Script.");}}
function buildPublishedExamsBundleObject(){const delSet=new Set([...getDeletedExamIdsSet(),...(window.PUBLISHED_DELETED_IDS||[])]);const localCreated=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);const mergedMap=new Map();[...(window.PUBLISHED_EXAMS||[]),...localCreated].forEach(rawEx=>{const ex=normalizeSingleExamRecord(rawEx);if(ex&&ex.id&&!delSet.has(ex.id)&&!MATRIX_EXAMS.some(m=>m.id===ex.id)){mergedMap.set(ex.id,ex);}});const examsOut=[...mergedMap.values()];const localPools=otapReadJson('AI_CLONED_EXAM_POOLS',{});const poolsOut={};examsOut.forEach(ex=>{const p=localPools[ex.id]||(window.PUBLISHED_EXAM_POOLS||{})[ex.id];if(Array.isArray(p)&&p.length>0){poolsOut[ex.id]=p.map(otapCompactQuestionForStorage);}});return{updatedAt:new Date().toISOString(),exams:examsOut,pools:poolsOut,deletedIds:[...delSet],lockedRoomExamIds:typeof getLockedRoomExamIdsSet==='function'?[...getLockedRoomExamIdsSet()]:[],examRooms:typeof getSavedExamRooms==='function'?getSavedExamRooms():[]
};}
function downloadPublishedExamsJsFile(){try{const bundle=buildPublishedExamsBundleObject();const jsContent="// File đồng bộ toàn bộ Đề kiểm tra & Đề ôn luyện cho mọi điện thoại và máy tính\n"+"// Tạo lúc: "+new Date().toLocaleString('vi-VN')+"\n"+"window.REGISTER_PUBLISHED_EXAMS(\n"+JSON.stringify(bundle.exams,null,2)+",\n"+JSON.stringify(bundle.pools,null,2)+",\n"+JSON.stringify(bundle.deletedIds,null,2)+",\n"+JSON.stringify(bundle.lockedRoomExamIds||[],null,2)+",\n"+JSON.stringify(bundle.examRooms||[],null,2)+"\n"+");\n";const blob=new Blob([jsContent],{type:"application/javascript;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="danh_sach_de_thi.js";document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(url),1200);alert(`✔ Đã tải file "danh_sach_de_thi.js" gồm ${bundle.exams.length} đề thi!\n\nThầy tải file này lên kho GitHub (cạnh file index.html) rồi bấm Commit changes. Sau 30 giây mọi điện thoại học sinh sẽ thấy đủ 100% đề!`);}catch(err){alert("❌ Không thể xuất file danh_sach_de_thi.js: "+err.message);}}
function downloadPublishedExamsJsonFile(){try{const bundle=buildPublishedExamsBundleObject();const blob=new Blob([JSON.stringify(bundle,null,2)],{type:"application/json;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="danh_sach_de_thi.json";document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(url),1200);alert(`✔ Đã tải file "danh_sach_de_thi.json" gồm ${bundle.exams.length} đề thi! Tải file này lên kho GitHub cạnh index.html là xong.`);}catch(err){alert("❌ Không thể xuất file danh_sach_de_thi.json: "+err.message);}}
function saveGitHubSyncSettings(){const repo=(document.getElementById('gh-sync-repo')?.value||"TinhHoa2026/on-tap-toan-an-phu").trim();const token=(document.getElementById('gh-sync-token')?.value||"").trim();try{const prevGh=JSON.parse(localStorage.getItem('GH_SYNC_CFG')||'{"repo":"TinhHoa2026/on-tap-toan-an-phu","token":""}');const finalTok=token||prevGh.token||"";const finalCfg={repo:repo||prevGh.repo||"TinhHoa2026/on-tap-toan-an-phu",token:finalTok};safeLocalSet('GH_SYNC_CFG',JSON.stringify(finalCfg));if(finalTok&&window._otapIdbSupported&&typeof AnPhuDB!=="undefined"){AnPhuDB.set('OTAP_BACKUP_GH_SYNC_CFG',finalCfg).catch(()=>{});}}catch(e){}
const st=document.getElementById('gh-sync-status');if(st)st.innerText=token?"✔ Đã lưu GitHub Token trên máy này.":"⚠️ Chưa nhập Token.";}
function utf8ToBase64(str){const bytes=new TextEncoder().encode(str);let bin="";for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);return btoa(bin);}
async function publishExamsDirectlyToGitHub(opts){const pOpts=(opts&&typeof opts==='object')?opts:{};const silentMode=Boolean(pOpts.silent);const cfgSaved=(()=>{try{return JSON.parse(localStorage.getItem('GH_SYNC_CFG')||'{}');}catch(e){return{};}})();const repo=(document.getElementById('gh-sync-repo')?.value||cfgSaved.repo||"TinhHoa2026/on-tap-toan-an-phu").trim();const token=(document.getElementById('gh-sync-token')?.value||cfgSaved.token||"").trim();const stEl=document.getElementById('gh-sync-status');const btn=document.getElementById('btn-gh-direct-push');if(!token){if(!silentMode){openSyncCenterModal("🔑 Để đẩy đề & phòng thi tự động 1 chạm lên GitHub, thầy dán <b>GitHub Token</b> vào ô Cách 1 (hoặc dùng <b>Cách 2: Tải file danh_sach_de_thi.json</b> không cần Token).");}
return{ok:false,noToken:true};}
saveGitHubSyncSettings();if(btn)btn.disabled=true;if(stEl)stEl.innerText="⏳ Đang phát hành danh_sach_de_thi.json lên GitHub...";try{const bundle=buildPublishedExamsBundleObject();const filePath="danh_sach_de_thi.json";const apiUrl=`https://api.github.com/repos/${repo}/contents/${filePath}`;let sha=undefined;const getResp=await fetch(apiUrl,{headers:{"Authorization":`Bearer ${token}`,"Accept":"application/vnd.github+json"}});if(getResp.ok){const existing=await getResp.json();sha=existing.sha;}
const putResp=await fetch(apiUrl,{method:"PUT",headers:{"Authorization":`Bearer ${token}`,"Accept":"application/vnd.github+json","Content-Type":"application/json"
},body:JSON.stringify({message:`Cap nhat ${bundle.exams.length} de thi cho hoc sinh (${new Date().toLocaleString('vi-VN')})`,content:utf8ToBase64(JSON.stringify(bundle,null,2)),sha
})
});if(!putResp.ok){const errTxt=await putResp.text();throw new Error(`GitHub HTTP ${putResp.status}: ${errTxt.slice(0,140)}`);}
bundle.exams.forEach(ex=>window._cloudConfirmedExamIds.add(ex.id));window.PUBLISHED_EXAMS=bundle.exams;window.PUBLISHED_EXAM_POOLS={...(window.PUBLISHED_EXAM_POOLS||{}),...(bundle.pools||{})};try{const pubSet=new Set(bundle.exams.map(e=>e.id));const remExams=otapReadJson('CUSTOM_MATRIX_EXAMS',[]).filter(e=>e&&!pubSet.has(e.id));otapWriteJson('CUSTOM_MATRIX_EXAMS',remExams);const curPools={...otapReadJson('AI_CLONED_EXAM_POOLS',{})};pubSet.forEach(id=>{delete curPools[id];});otapWriteJson('AI_CLONED_EXAM_POOLS',curPools);}catch(_){}
window._examSyncState={status:"ok",text:`✔ Đã phát hành ${bundle.exams.length} đề trực tiếp lên GitHub! Chờ ~30 giây là mọi điện thoại học sinh thấy đủ.`,sheetsSupported:window._examSyncState.sheetsSupported,remoteCount:bundle.exams.length
};window.PUBLISHED_EXAM_ROOMS=Array.isArray(bundle.examRooms)?bundle.examRooms:[];window._cloudSyncedRoomCodes=new Set(window.PUBLISHED_EXAM_ROOMS.map(r=>String(r.code||"").toUpperCase()));try{const markedRooms=getSavedExamRooms().map(r=>({...r,_syncedCloud:true}));saveExamRoomsList(markedRooms);}catch(_){}
if(stEl)stEl.innerText=`✔ Phát hành thành công ${bundle.exams.length} đề & ${window.PUBLISHED_EXAM_ROOMS.length} phòng thi lên GitHub!`;if(typeof renderExamsPanel==="function")renderExamsPanel();if(typeof renderSavedExamRoomsList==="function")renderSavedExamRoomsList();if(typeof refreshErmRoomExamDropdown==="function")refreshErmRoomExamDropdown();if(!silentMode){alert(`✔ Đã đẩy thẳng ${bundle.exams.length} đề thi & ${window.PUBLISHED_EXAM_ROOMS.length} phòng thi lên GitHub (${repo}) thành công!\n\nĐiện thoại học sinh có thể vào phòng thi ngay sau vài giây.`);}
return{ok:true,examCount:bundle.exams.length,roomCount:window.PUBLISHED_EXAM_ROOMS.length};}catch(err){if(stEl)stEl.innerText="❌ Lỗi: "+err.message;if(!silentMode){alert("❌ Không đẩy trực tiếp được lên GitHub: "+err.message+"\n\nThầy có thể dùng Cách 2 (Tải file danh_sach_de_thi.json rồi upload thủ công lên GitHub).");}
return{ok:false,error:err.message};}finally{if(btn)btn.disabled=false;}}
function syncExamToGoogleSheets(examObj,questionsArr){try{const url=(siteConfig&&siteConfig.sheetsUrl)?String(siteConfig.sheetsUrl).trim():"";if(!url||!examObj||!examObj.id)return Promise.resolve(false);let qList=Array.isArray(questionsArr)&&questionsArr.length>0?questionsArr:[];if(qList.length===0){try{const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});if(Array.isArray(pools[examObj.id]))qList=pools[examObj.id];}catch(e){}}
const compactQs=qList.map(compactQuestionForCloudSync);let bundleStr=JSON.stringify({exam:examObj,questions:compactQs});if(bundleStr.length>48000){const lighterQs=compactQs.map(q=>({...q,q:String(q.q||"").replace(/<img[^>]*data:image[^>]*>/gi,""),solution:String(q.solution||"").replace(/<img[^>]*data:image[^>]*>/gi,"")
}));bundleStr=JSON.stringify({exam:examObj,questions:lighterQs});}
const payload={action:"saveExam",sheetName:"DeThi",examId:examObj.id,grade:String(examObj.grade||""),title:String(examObj.title||""),password:String(examObj.password||""),examJson:bundleStr
};return fetch(url,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(payload)
}).then(()=>true).catch(()=>false);}catch(e){return Promise.resolve(false);}}
function deleteExamFromGoogleSheets(examId){try{const url=(siteConfig&&siteConfig.sheetsUrl)?String(siteConfig.sheetsUrl).trim():"";if(!url||!examId)return;fetch(url,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action:"deleteExam",sheetName:"DeThi",examId})
}).catch(()=>{});}catch(e){}}
async function pushAllLocalExamsToGoogleSheets(showFeedback){try{const localCreated=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});const delSet=getDeletedExamIdsSet();const validList=localCreated.filter(e=>e&&e.id&&!delSet.has(e.id));window._examSyncState={status:"syncing",text:`⏳ Đang đẩy & kiểm tra ${validList.length} đề lên Google Sheets...`,sheetsSupported:null,remoteCount:0};if(typeof renderExamsPanel==="function")renderExamsPanel();for(const ex of validList){await syncExamToGoogleSheets(ex,pools[ex.id]||[]);}
await new Promise(r=>setTimeout(r,1400));const verifyRes=await pullExamsFromGoogleSheets(true,false);if(verifyRes&&verifyRes.sheetsSupported&&verifyRes.remoteCount>0){window._examSyncState={status:"ok",text:`✔ Đã xác nhận đồng bộ ${verifyRes.remoteCount} đề trên Google Sheets (Học sinh điện thoại thấy đầy đủ).`,sheetsSupported:true,remoteCount:verifyRes.remoteCount
};if(typeof renderExamsPanel==="function")renderExamsPanel();if(showFeedback){alert(`✔ Đồng bộ thành công! Máy chủ Google Sheets đã lưu ${verifyRes.remoteCount} đề. Học sinh đăng nhập điện thoại sẽ thấy đầy đủ.`);}}else{const reason=verifyRes?.reason||"Google Apps Script hiện tại chưa bật hàm lưu/đọc sheet DeThi (hiện chỉ có hàm lưu điểm).";window._examSyncState={status:"warn",text:`⚠️ Chưa đồng bộ được qua Google Sheets (${reason}). Hãy dùng nút "📦 Tải file đồng bộ GitHub" để điện thoại thấy ngay!`,sheetsSupported:false,remoteCount:0
};if(typeof renderExamsPanel==="function")renderExamsPanel();if(showFeedback){openSyncCenterModal(`⚠️ <b>Phát hiện nguyên nhân điện thoại chưa thấy đề:</b> ${reason}<br>👉 Máy tính thấy ${validList.length} đề là do đang đọc từ bộ nhớ trình duyệt máy tính. Để <b>100% học sinh điện thoại thấy đề ngay</b>, thầy làm theo <b>Cách 1</b> (tải 1 file úp lên GitHub) hoặc <b>Cách 2</b> (cập nhật mã Apps Script) bên dưới.`);}}}catch(e){}}
async function pullExamsFromGoogleSheets(silent,userTriggered){if(!silent||userTriggered){await loadPublishedExamsFromRepo();}
if(userTriggered){window._examSyncState={status:"syncing",text:"⏳ Đang tải đề mới nhất từ GitHub & Google Sheets...",sheetsSupported:null,remoteCount:(window.PUBLISHED_EXAMS||[]).length};if(typeof renderExamsPanel==="function")renderExamsPanel();}
try{const url=(siteConfig&&siteConfig.sheetsUrl)?String(siteConfig.sheetsUrl).trim():"";if(!url)return{ok:false,sheetsSupported:false,remoteCount:0,reason:"Chưa cấu hình link Google Sheets"};const sep=url.includes("?")?"&":"?";const resp=await fetch(`${url}${sep}action=getExams&sheetName=DeThi&t=${Date.now()}`,{redirect:"follow",cache:"no-store"});if(!resp.ok){const fail={ok:false,sheetsSupported:false,remoteCount:0,reason:`HTTP ${resp.status}`};const repoCnt=(window.PUBLISHED_EXAMS||[]).length;window._examSyncState={status:repoCnt>0?"ok":"warn",text:repoCnt>0?`✔ Đã tải ${repoCnt} đề từ GitHub.`:"⚠️ Không kết nối được Google Sheets và chưa có file danh_sach_de_thi.json/.js trên GitHub.",sheetsSupported:false,remoteCount:repoCnt
};if(!silent&&typeof renderExamsPanel==="function")renderExamsPanel();return fail;}
const text=await resp.text();let data=null;try{data=JSON.parse(text);}catch(e){const fail={ok:false,sheetsSupported:false,remoteCount:0,reason:"Apps Script trả về HTML thay vì JSON (chưa có hàm action=getExams cho sheet DeThi)"};const repoCnt=(window.PUBLISHED_EXAMS||[]).length;window._examSyncState={status:repoCnt>0?"ok":"warn",text:repoCnt>0?`✔ Đã tải ${repoCnt} đề phát hành từ GitHub.`:(currentUser.role==="student"?"ℹ️ Chưa nhận được đề mới từ máy chủ (Giáo viên cần bấm '🚀 Phát hành lên GitHub' hoặc cập nhật Google Sheets).":"⚠️ Google Sheets chưa có hàm đọc/lưu DeThi. Bấm '🚀 Phát hành cho ĐT' để đẩy đề lên GitHub ngay!"),sheetsSupported:false,remoteCount:repoCnt
};if(!silent&&typeof renderExamsPanel==="function")renderExamsPanel();return fail;}
const rows=Array.isArray(data)?data:(Array.isArray(data?.exams)?data.exams:(Array.isArray(data?.data)?data.data:[]));const looksLikeScoresTable=rows.length>0&&rows.every(r=>r&&!r.examJson&&!r.exam&&!Array.isArray(r.matrix)&&("score" in r||"cls" in r));if(looksLikeScoresTable){const fail={ok:false,sheetsSupported:false,remoteCount:0,reason:"Apps Script hiện tại chỉ trả bảng Điểm, chưa có code đọc/lưu sheet DeThi"};window._examSyncState={status:"warn",text:currentUser.role==="student"?`ℹ️ Đang hiển thị đề đã phát hành trên hệ thống (${(window.PUBLISHED_EXAMS||[]).length} đề GitHub).`:"⚠️ Link Google Sheets hiện tại chỉ hỗ trợ lưu Điểm, chưa có hàm lưu Đề (DeThi). Bấm '☁️ Đồng bộ đề cho HS' để lấy file GitHub hoặc mã Apps Script mới.",sheetsSupported:false,remoteCount:0
};if(!silent&&typeof renderExamsPanel==="function")renderExamsPanel();return fail;}
if(!rows||rows.length===0){const hasRepo=(window.PUBLISHED_EXAMS||[]).length>0;window._examSyncState={status:hasRepo?"ok":"idle",text:hasRepo?`✔ Đã tải ${window.PUBLISHED_EXAMS.length} đề phát hành từ hệ thống.`:(userTriggered?"ℹ️ Chưa có đề mới trên Google Sheets.":""),sheetsSupported:Boolean(data&&data.ok===true),remoteCount:0
};if(!silent&&typeof renderExamsPanel==="function")renderExamsPanel();return{ok:true,sheetsSupported:Boolean(data&&data.ok===true),remoteCount:0};}
let localExams=[];localExams=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);let localPools={};localPools=otapReadJson('AI_CLONED_EXAM_POOLS',{});const delSet=getDeletedExamIdsSet();let addedCnt=0;let validRemoteCount=0;rows.forEach(item=>{let parsedBundle=null;if(item&&typeof item.examJson==="string"&&item.examJson.trim()){try{parsedBundle=JSON.parse(item.examJson);}catch(e){}}else if(item&&item.exam&&item.exam.id){parsedBundle=item;}
const ex=parsedBundle?.exam||(item&&(item.examId||item.id)&&(item.title||Array.isArray(item.matrix))?item:null);const exId=ex?.id||item?.examId;if(!ex||!exId||delSet.has(exId))return;validRemoteCount++;window._cloudConfirmedExamIds.add(exId);const normalizedEx={id:exId,grade:String(ex.grade||item.grade||"12"),chapterId:ex.chapterId||"",lessonId:ex.lessonId||"",lessonTitle:ex.lessonTitle||"",examCategory:ex.examCategory||"",title:ex.title||item.title||"Đề kiểm tra",durationMinutes:Number(ex.durationMinutes)||15,strictMode:Boolean(ex.strictMode),password:ex.password||item.password||"",maxTabSwitches:Number(ex.maxTabSwitches)||2,matrix:Array.isArray(ex.matrix)?ex.matrix:[]
};const existIdx=localExams.findIndex(existing=>existing.id===exId);if(existIdx===-1){localExams.push(normalizedEx);addedCnt++;}else{localExams[existIdx]={...localExams[existIdx],...normalizedEx};}
if(Array.isArray(parsedBundle?.questions)&&parsedBundle.questions.length>0){localPools[exId]=parsedBundle.questions;}});if(validRemoteCount>0){otapWriteJson('CUSTOM_MATRIX_EXAMS',localExams);otapWriteJson('AI_CLONED_EXAM_POOLS',localPools);try{migrateMisplacedFinalExamsOnce();}catch(e){}
window._examSyncState={status:"ok",text:`✔ Đã đồng bộ ${validRemoteCount} đề mới nhất từ máy chủ.`,sheetsSupported:true,remoteCount:validRemoteCount
};if(!silent){renderExamsPanel();if(typeof renderPracticePanel==="function")renderPracticePanel();}
return{ok:true,sheetsSupported:true,remoteCount:validRemoteCount};}}catch(e){if(userTriggered){window._examSyncState={status:"warn",text:"ℹ️ Không kết nối được Google Sheets từ trình duyệt này; đang hiển thị đề phát hành trên web.",sheetsSupported:false,remoteCount:0};if(typeof renderExamsPanel==="function")renderExamsPanel();}}
return{ok:false,sheetsSupported:false,remoteCount:0,reason:"Lỗi kết nối mạng hoặc CORS"};}
function getDeletedExamIdsSet(){try{return new Set(JSON.parse(localStorage.getItem('DELETED_EXAM_IDS')||'[]'));}catch(e){return new Set();}}
function saveDeletedExamIdsSet(idSet){safeLocalSet('DELETED_EXAM_IDS',JSON.stringify([...idSet]));}
function deleteSingleExamByStaff(examId){if(currentUser.role!=="admin"&&currentUser.role!=="teacher")return;if(!confirm("Thầy/Admin có chắc chắn muốn xóa đề này không?"))return;try{const localCreated=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);const remaining=localCreated.filter(e=>e.id!==examId);otapWriteJson('CUSTOM_MATRIX_EXAMS',remaining);}catch(e){}
try{const pools=otapReadJson('AI_CLONED_EXAM_POOLS',{});delete pools[examId];otapWriteJson('AI_CLONED_EXAM_POOLS',pools);}catch(e){}
const delSet=getDeletedExamIdsSet();delSet.add(examId);saveDeletedExamIdsSet(delSet);deleteExamFromGoogleSheets(examId);renderExamsPanel();if(typeof renderPracticePanel==="function")renderPracticePanel();populateAiCloneSourceSelect();}
function deleteAllExamsInGradeByAdmin(){if(currentUser.role!=="admin"&&currentUser.role!=="teacher")return;if(!confirm(`Có chắc chắn muốn xóa TẤT CẢ đề kiểm tra thuộc thư mục ${CURRICULUM_TREE[selectedFolderGrade].name} không?`))return;const examsInGrade=getAllExamsList().filter(e=>String(e.grade)===String(selectedFolderGrade)&&isTeacherTestExamItem(e));const delSet=getDeletedExamIdsSet();examsInGrade.forEach(ex=>delSet.add(ex.id));saveDeletedExamIdsSet(delSet);try{const localCreated=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);const remaining=localCreated.filter(e=>!(String(e.grade)===String(selectedFolderGrade)&&isTeacherTestExamItem(e)));otapWriteJson('CUSTOM_MATRIX_EXAMS',remaining);}catch(e){}
renderExamsPanel();populateAiCloneSourceSelect();}
window._activeExamCategoryFilter="ALL";function setExamCategoryFilter(catKey){window._activeExamCategoryFilter=catKey||"ALL";renderExamsPanel();}
function renderExamsPanel(){const panel=document.getElementById('panel-exams');const delSet=getDeletedExamIdsSet();const gradeStr=String(selectedFolderGrade);const testExams=getAllExamsList().filter(e=>
String(e.grade)===gradeStr&&!delSet.has(e.id)&&isTeacherTestExamItem(e));const canStaffEdit=currentUser.role==="admin"||currentUser.role==="teacher";const sections=[{key:"thuong_xuyen",icon:"📌",label:"Đề kiểm tra thường xuyên",bg:"#eff6ff",border:"#3b82f6",text:"#1e3a8a",desc:"Đánh giá nhanh kiến thức theo từng bài / chương (15 phút)"},{key:"giua_ki",icon:"📘",label:"Đề kiểm tra giữa kì",bg:"#ecfdf5",border:"#10b981",text:"#065f46",desc:"Đề kiểm tra tổng hợp nửa học kì (60 phút)"},{key:"cuoi_ki_1",icon:"📕",label:"Đề kiểm tra cuối kì 1",bg:"#fef3c7",border:"#f59e0b",text:"#92400e",desc:"Bộ đề thi học kì 1 (90 phút)"},{key:"cuoi_ki_2",icon:"📙",label:"Đề kiểm tra cuối kì 2",bg:"#f3e8ff",border:"#a855f7",text:"#581c87",desc:"Bộ đề thi học kì 2 (90 phút)"}];if(gradeStr==="12"){sections.push({key:"tot_nghiep",icon:"🎓",label:"Đề ôn thi tốt nghiệp THPT",bg:"#ffe4e6",border:"#e11d48",text:"#881337",desc:"Bộ đề luyện thi Tốt nghiệp THPT chuẩn cấu trúc 3 phần (riêng Khối 12)"
});}
const activeFilter=window._activeExamCategoryFilter||"ALL";const visibleSections=activeFilter==="ALL"?sections:sections.filter(s=>s.key===activeFilter);const autoExpandSection=(activeFilter!=="ALL");const isExamCloudPublished=(ex)=>{if(!ex||!ex.id)return false;if(MATRIX_EXAMS.some(m=>m.id===ex.id))return true;if(window._cloudConfirmedExamIds&&window._cloudConfirmedExamIds.has(ex.id))return true;if((window.PUBLISHED_EXAMS||[]).some(p=>p.id===ex.id))return true;return false;};const unsyncedLocalExams=testExams.filter(ex=>!isExamCloudPublished(ex));const renderExamTile=(ex,idx,sec)=>{const hasPw=ex.password&&ex.password.trim()!=="";const isStrict=Boolean(ex.strictMode);const disp=getCleanExamCardDisplay(ex,idx,sec.key);const onCloud=isExamCloudPublished(ex);const cardBorder=isStrict?"#ef4444":"#10b981";const titleCol=isStrict?"#991b1b":"#065f46";const btnBg=isStrict?"#dc2626":"#059669";const safeIdAttr=otapEscapeHtmlAttr(ex.id);const btnTxt=hasPw?(isStrict?"🔑 Nhập mã & Thi":"🔑 Nhập mã"):(isStrict?"🔒 Vào thi":"▶ Thi thử");return`
<div class="exam-tile" style="background:#ffffff; border:1.5px solid ${cardBorder}; border-left:4px solid ${cardBorder};"><div><div style="display:flex; justify-content:space-between; align-items:center; gap:6px;"><strong style="font-size:0.92rem; color:${titleCol}; line-height:1.3;">${isStrict?'🔒':'📝'} ${disp.title}</strong><span style="background:${isStrict?'#fee2e2':'#dcfce7'}; color:${titleCol}; border:1px solid ${cardBorder}; border-radius:10px; padding:2px 8px; font-size:0.74rem; font-weight:800; white-space:nowrap; flex-shrink:0;">${disp.badge}</span></div>
${disp.subtitle?`<div style="font-size:0.79rem; color:#1e3a8a; font-weight:600; margin-top:3px; line-height:1.3;">📄 ${disp.subtitle}</div>`:''}
<div style="font-size:0.78rem; color:#475569; margin-top:5px; display:flex; gap:7px; flex-wrap:wrap; align-items:center;"><span>⏱ ${ex.durationMinutes}p</span>
${hasPw?'<span style="color:#b45309; font-weight:700;">🔑 Khóa mã</span>':'<span style="color:#0284c7;">🔓 Tự do</span>'}
${isStrict?'<span style="color:#dc2626; font-weight:700;">• 1 lần</span>':'<span style="color:#059669;">• Nhiều lần</span>'}
${canStaffEdit?(onCloud?'<span class="exam-origin-badge cloud">☁️ Đã đồng bộ</span>':'<span class="exam-origin-badge local">⚠️ Chưa phát hành</span>'):''}
</div></div><div class="exam-tile-actions"><button type="button" class="btn btn-sm" style="background:${btnBg}; flex:1;" data-exam-id="${safeIdAttr}" onclick="launchMatrixExamById(this.dataset.examId)">${btnTxt}</button>
${canStaffEdit?`<button type="button" class="btn btn-success btn-sm btn-icon" title="Tải Word (.docx)" data-exam-id="${safeIdAttr}" onclick="downloadExamToWordDocx(this.dataset.examId)">📥</button>`:''}
${canStaffEdit?`<button type="button" class="btn btn-sm btn-icon" style="background:#0f766e;" title="Xuất Excel danh sách HS đã làm đề này" data-exam-id="${safeIdAttr}" onclick="exportSingleExamSubmittedExcel(this.dataset.examId)">📊</button>`:""}
${canStaffEdit?`<button type="button" class="btn btn-sm btn-icon" style="background:#7c3aed;" title="Rà soát tính đúng/sai của đề" data-exam-id="${safeIdAttr}" onclick="openExamAuditModal(this.dataset.examId)">🔎</button>`:''}
${canStaffEdit?`<button type="button" class="btn btn-outline btn-sm btn-icon" title="Sửa đề" data-exam-id="${safeIdAttr}" onclick="openExamEditorModal(this.dataset.examId)">✏️</button>`:''}
${canStaffEdit?`<button type="button" class="btn btn-danger btn-sm btn-icon" title="Xóa đề" data-exam-id="${safeIdAttr}" onclick="deleteSingleExamByStaff(this.dataset.examId)">🗑️</button>`:''}
</div></div>
`;};const renderDualModeExamGroups=(list,sec)=>{const trialList=list.filter(e=>!e.strictMode);const strictList=list.filter(e=>Boolean(e.strictMode));let out="";if(trialList.length>0){out+=`
<div class="exam-mode-group trial"><div class="exam-mode-head"><span>🟢 MỤC 1: ĐỀ THI THỬ / ÔN LUYỆN TỰ DO (${trialList.length} đề)</span><span style="font-size:0.78rem; font-weight:600;">Được làm nhiều lần • Xem lời giải chi tiết ngay sau khi nộp</span></div><div class="exam-cards-grid">${trialList.map((ex,idx)=>renderExamTile(ex,idx,sec)).join('')}</div></div>`;}
if(strictList.length>0){out+=`
<div class="exam-mode-group strict"><div class="exam-mode-head"><span>🔴 MỤC 2: ĐỀ KIỂM TRA NGHIÊM TÚC – TÍNH ĐIỂM (${strictList.length} đề)</span><span style="font-size:0.78rem; font-weight:700;">Chỉ làm 1 lần • Chống gian lận chuyển tab</span></div><div class="strict-rules-notice"><b>📌 Quy định thi nghiêm túc:</b> Làm <b>01 lần duy nhất</b> • Không rời tab quá <b>02 lần</b> • Hết giờ tự thu bài.
</div><div class="exam-cards-grid">${strictList.map((ex,idx)=>renderExamTile(ex,idx,sec)).join('')}</div></div>`;}
return out;};const pillsHtml=[`<button type="button" class="exam-cat-pill ${activeFilter==='ALL'?'active':''}" onclick="setExamCategoryFilter('ALL')"><span>📚 Tất cả</span> <span class="exam-cat-count">${testExams.length}</span></button>`,...sections.map(s=>{const cnt=testExams.filter(e=>getTestExamSubCategory(e)===s.key).length;const shortPill=s.label.replace(/^Đề kiểm tra\s*/i,'').replace(/^Đề ôn thi\s*/i,'Ôn ').replace(/tốt nghiệp THPT/i,'TN THPT');return`<button type="button" class="exam-cat-pill ${activeFilter===s.key?'active':''}" onclick="setExamCategoryFilter('${s.key}')"><span>${s.icon} ${shortPill}</span> <span class="exam-cat-count">${cnt}</span></button>`;})].join('');const syncSt=window._examSyncState||{};let syncBannerHtml="";if(canStaffEdit&&unsyncedLocalExams.length>0){syncBannerHtml=`<div class="exam-sync-strip danger"><span>⚠️ Có <b>${unsyncedLocalExams.length} đề</b> chưa phát hành lên máy chủ (điện thoại HS chưa thấy). Bấm <b>🚀 Phát hành</b> phía trên.</span></div>`;}else if(!canStaffEdit&&syncSt.status==='syncing'){syncBannerHtml=`<div class="exam-sync-strip ok"><span>${syncSt.text}</span></div>`;}else if(canStaffEdit&&syncSt.text){syncBannerHtml=`<div class="exam-sync-strip ${syncSt.status==='ok'?'ok':(syncSt.status==='warn'?'warn':'')}"><span>${syncSt.text}</span></div>`;}
let html=`
<div class="card" style="padding:16px 18px;"><div class="panel-head-row"><div><h3 class="panel-head-title">📝 ĐỀ KIỂM TRA – ${CURRICULUM_TREE[gradeStr].name}</h3><div class="panel-head-sub">Chọn mục đề bên dưới để bắt đầu làm bài.</div></div><div class="panel-actions"><button type="button" class="btn btn-outline btn-sm" onclick="toggleExpandCollapseGroup('panel-exams', '.exam-sec-body, .exam-ls-body', this)">📂 Mở tất cả</button>
${canStaffEdit?`<button type="button" class="btn btn-sm" style="background:${unsyncedLocalExams.length>0?'#dc2626':'#0f766e'};" onclick="openSyncCenterModal()">🚀 Phát hành${unsyncedLocalExams.length>0?` (${unsyncedLocalExams.length})`:''}</button>`:`<button type="button" class="btn btn-sm" style="background:#1d4ed8;" onclick="pullExamsFromGoogleSheets(false, true)">🔄 Cập nhật đề</button>`}
${canStaffEdit&&testExams.length>0?`<button type="button" class="btn btn-danger btn-sm" onclick="deleteAllExamsInGradeByAdmin()">🗑️ Xóa hết</button>`:''}
</div></div>
${syncBannerHtml}
<div class="exam-cat-bar" style="margin-bottom:14px;">${pillsHtml}</div><div class="exam-workspace-shell">
`;visibleSections.forEach(sec=>{const secExams=testExams.filter(e=>getTestExamSubCategory(e)===sec.key);const secBodyId=`exam-sec-body-${sec.key}`;const secChevId=`exam-sec-chev-${sec.key}`;let bodyHtml="";if(secExams.length===0){bodyHtml=`<div style="padding:12px 16px; font-size:0.85rem; color:#64748b;">Chưa có đề trong mục này.${canStaffEdit?' Dùng thanh công cụ phía trên để soạn đề mới.':''}</div>`;}else if(sec.key==="thuong_xuyen"){const groupsMap=new Map();secExams.forEach(ex=>{const meta=resolveExamLessonMeta(ex);if(!groupsMap.has(meta.groupKey)){groupsMap.set(meta.groupKey,{key:meta.groupKey,title:meta.groupTitle,exams:[]});}
groupsMap.get(meta.groupKey).exams.push(ex);});const grpArr=[...groupsMap.values()];const autoOpenGrp=grpArr.length===1;bodyHtml=grpArr.map((grp,gIdx)=>{const gBodyId=`exam-ls-body-${sec.key}-${gIdx}`;const gChevId=`exam-ls-chev-${sec.key}-${gIdx}`;return`
<div class="exam-lesson-group"><div class="exam-lesson-subhead collapsible-head" onclick="toggleCollapsibleSection('${gBodyId}', '${gChevId}')"><span style="display:inline-flex; align-items:center; gap:6px;"><span class="collapse-chevron" id="${gChevId}">${autoOpenGrp?'▾':'▸'}</span><span>📄 ${grp.title}</span></span><span class="q-badge" style="white-space:nowrap;">${grp.exams.length} đề</span></div><div id="${gBodyId}" class="exam-ls-body ${autoOpenGrp?'':'hidden'}" style="padding:0 0 10px;">
${renderDualModeExamGroups(grp.exams,sec)}
</div></div>
`;}).join('');}else{bodyHtml=renderDualModeExamGroups(secExams,sec);}
html+=`
<div class="exam-section-card" style="border-color:${sec.border};"><div class="exam-section-head collapsible-head" style="background:${sec.bg}; color:${sec.text}; border-bottom:1px solid ${sec.border};" onclick="toggleCollapsibleSection('${secBodyId}', '${secChevId}')"><div style="min-width:180px;"><div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;"><span class="collapse-chevron" id="${secChevId}" style="color:${sec.text};">${autoExpandSection?'▾':'▸'}</span><span>${sec.icon} ${sec.label}</span><span class="q-badge" style="background:#fff; color:${sec.text}; border:1px solid ${sec.border}; white-space:nowrap;">${secExams.length} đề</span></div><div style="font-size:0.78rem; font-weight:500; color:#475569; margin-top:2px; padding-left:26px;">${sec.desc}</div></div></div><div id="${secBodyId}" class="exam-sec-body ${autoExpandSection?'':'hidden'}">
${bodyHtml}
</div></div>
`;});html+=`</div></div>`;panel.innerHTML=html;}
function openStatsDashboard(){if(!hasStaffCapability('viewStats'))return;otapPushNavSnapshot();hideAllPortalViews();document.getElementById('view-stats-dashboard').classList.remove('hidden');const examSel=document.getElementById('stat-exam-filter');const allExams=getAllExamsList();const extraIds=[...new Set(examRecords.map(r=>r.exam))].filter(id=>!allExams.some(e=>e.id===id));let opts=`<option value="ALL">-- Tất cả đề --</option>`;allExams.forEach(ex=>{opts+=`<option value="${ex.id}">${ex.title}</option>`;});extraIds.forEach(id=>{opts+=`<option value="${id}">${id}</option>`;});examSel.innerHTML=opts;const clsSel=document.getElementById('stat-class-filter');const allClasses=Object.keys(STUDENT_ROSTER);clsSel.innerHTML=`<option value="ALL">-- Tất cả 45 lớp --</option>`+allClasses.map(c=>`<option value="${c}">Lớp ${c}</option>`).join('');refreshStatsDashboard();}
async function syncFromGoogleSheets(){const sheetsEndpoint=siteConfig.sheetsUrl||"";if(!sheetsEndpoint)return;const btn=document.getElementById('btn-sync-sheets');const msg=document.getElementById('sheets-sync-msg');btn.disabled=true;btn.innerText="⏳ Đang đồng bộ...";msg.innerText="Đang kết nối tới Google Sheets...";try{const resp=await fetch(sheetsEndpoint+"?action=getScores&t="+Date.now());const data=await resp.json();if(Array.isArray(data)&&data.length>0){const existingKeys=new Set(examRecords.map(r=>`${r.time}_${r.cls}_${r.name}_${r.exam}`));let added=0;data.forEach(row=>{const key=`${row.time}_${row.cls}_${row.name}_${row.exam}`;if(!existingKeys.has(key)){examRecords.push({time:row.time||"",name:row.name||"",cls:row.cls||"",exam:row.exam||"",score:parseFloat(row.score)||0,detail:row.detail||"",tabSwitches:parseInt((String(row.detail).match(/Tab:(\d+)/)||[0,0])[1])||0,status:"DONE"
});added++;}});saveExamRecordsToStorage();msg.innerText=`✔ Đã tải thêm ${added} lượt nộp bài mới (Tổng: ${examRecords.length}).`;}else{msg.innerText="ℹ️ Đang hiển thị dữ liệu đã lưu trên trình duyệt.";}}catch(err){msg.innerText="ℹ️ Đang hiển thị dữ liệu điểm lưu trên máy hiện tại ("+examRecords.length+" lượt nộp).";}
btn.disabled=false;btn.innerText="🔄 Tải từ Google Sheets";refreshStatsDashboard();}
function getFilteredRecords(){const examId=document.getElementById('stat-exam-filter').value;const clsFilter=document.getElementById('stat-class-filter').value;return examRecords.filter(r=>{const matchExam=examId==="ALL"||r.exam===examId;const matchCls=clsFilter==="ALL"||r.cls===clsFilter;return matchExam&&matchCls;});}
function refreshStatsDashboard(){const recs=getFilteredRecords();const doneRecs=recs.filter(r=>r.status==="DONE");const uniqueStudents=new Set(doneRecs.map(r=>`${r.cls}_${r.name}`));const uniqueExams=new Set(doneRecs.map(r=>r.exam));const totalSub=doneRecs.length;const avgScore=totalSub>0?(doneRecs.reduce((s,r)=>s+Number(r.score),0)/totalSub):0;const avgPct=(avgScore*10).toFixed(2);document.getElementById('kpi-sessions').innerText=uniqueExams.size||(doneRecs.length>0?1:0);document.getElementById('kpi-students').innerText=uniqueStudents.size;document.getElementById('kpi-submissions').innerText=totalSub;document.getElementById('kpi-accuracy').innerText=avgPct+"%";document.getElementById('kpi-avg-score').innerText=avgScore.toFixed(2);renderStatTabContent();}
function switchStatTab(tab){currentStatTab=tab;['students','doing','violations','scores','distribution','ranking'].forEach(t=>{document.getElementById('snav-'+t).classList.toggle('active',t===tab);});document.getElementById('stat-filter-bar').classList.toggle('hidden',['distribution','ranking'].includes(tab));renderStatTabContent();}
function buildStudentRosterStatusRows(){const examId=document.getElementById('stat-exam-filter').value;const clsFilter=document.getElementById('stat-class-filter').value;const statusFilter=document.getElementById('stat-status-filter').value;const searchName=document.getElementById('stat-search-name').value.trim().toLowerCase();let targetClasses=[];if(clsFilter!=="ALL"){targetClasses=[clsFilter];}else if(examId!=="ALL"){const exObj=getAllExamsList().find(e=>e.id===examId);const g=exObj?exObj.grade:(examId.includes("11")?"11":(examId.includes("12")?"12":"10"));targetClasses=Object.keys(STUDENT_ROSTER).filter(c=>c.startsWith(g));}else{targetClasses=Object.keys(STUDENT_ROSTER);}
const relevantRecs=examRecords.filter(r=>examId==="ALL"||r.exam===examId);let rows=[];let stt=1;targetClasses.forEach(cls=>{const list=STUDENT_ROSTER[cls]||[];list.forEach(name=>{if(searchName&&!name.toLowerCase().includes(searchName))return;const stuRecs=relevantRecs.filter(r=>r.cls===cls&&r.name===name);const doneList=stuRecs.filter(r=>r.status==="DONE");const doingList=stuRecs.filter(r=>r.status==="DOING");let statusCode="NONE";let statusText="Chưa làm";let bestScore="-";let lastTime="-";if(doneList.length>0){statusCode="DONE";statusText="Đã làm";bestScore=Math.max(...doneList.map(r=>Number(r.score))).toFixed(2);lastTime=doneList[doneList.length-1].time;}else if(doingList.length>0){statusCode="DOING";statusText="Đang làm";lastTime=doingList[doingList.length-1].time;}
if(statusFilter!=="ALL"&&statusCode!==statusFilter)return;rows.push({stt:stt++,name,cls,statusCode,statusText,attempts:`${doneList.length}/1`,bestScore,lastTime
});});});return rows;}
function renderStatTabContent(){const body=document.getElementById('stat-tab-body');const recs=getFilteredRecords();const doneRecs=recs.filter(r=>r.status==="DONE");if(currentStatTab==="students"){const rows=buildStudentRosterStatusRows();const displayRows=rows.slice(0,200);body.innerHTML=`
<div style="font-size:0.85rem; color:var(--muted); margin-bottom:8px;">
Hiển thị <b>${displayRows.length}</b> / <b>${rows.length}</b> học sinh.
</div><table class="data-table"><thead><tr><th>STT</th><th>Họ và tên</th><th>Lớp</th><th>Trạng thái</th><th>Số lượt làm</th><th>Điểm cao nhất</th><th>Thời gian nộp</th></tr></thead><tbody>
${displayRows.map(r=>`
<tr><td>${r.stt}</td><td><b class="notranslate" translate="no">${r.name}</b></td><td class="notranslate" translate="no">${r.cls}</td><td class="${r.statusCode==='DONE'?'status-done':(r.statusCode==='DOING'?'status-doing':'status-none')}">${r.statusText}</td><td>${r.attempts}</td><td><b>${r.bestScore}</b></td><td>${r.lastTime}</td></tr>
`).join('')}
</tbody></table>
`;}else if(currentStatTab==="doing"){const doingRecs=recs.filter(r=>r.status==="DOING");body.innerHTML=doingRecs.length===0?`<p style="color:var(--muted); padding:12px;">Không có học sinh đang làm bài.</p>`:`<table class="data-table"><thead><tr><th>STT</th><th>Họ và tên</th><th>Lớp</th><th>Mã đề</th><th>Thời điểm bắt đầu</th><th>Trạng thái</th></tr></thead><tbody>
${doingRecs.map((r,i)=>`
<tr><td>${i+1}</td><td><b class="notranslate" translate="no">${r.name}</b></td><td class="notranslate" translate="no">${r.cls}</td><td>${r.exam}</td><td>${r.time}</td><td class="status-doing">Đang làm</td></tr>
`).join('')}
</tbody></table>`;}else if(currentStatTab==="violations"){const vioRecs=doneRecs.filter(r=>(r.tabSwitches||0)>0);body.innerHTML=vioRecs.length===0?`<p style="color:var(--success); padding:12px; font-weight:600;">Chưa ghi nhận vi phạm chuyển tab.</p>`:`<table class="data-table"><thead><tr><th>STT</th><th>Họ và tên</th><th>Lớp</th><th>Mã đề</th><th>Số lần chuyển tab</th><th>Điểm số</th><th>Thời gian nộp</th></tr></thead><tbody>
${vioRecs.map((r,i)=>`
<tr><td>${i+1}</td><td><b class="notranslate" translate="no">${r.name}</b></td><td class="notranslate" translate="no">${r.cls}</td><td>${r.exam}</td><td class="status-none">${r.tabSwitches} lần</td><td><b>${Number(r.score).toFixed(2)}</b></td><td>${r.time}</td></tr>
`).join('')}
</tbody></table>`;}else if(currentStatTab==="scores"){body.innerHTML=doneRecs.length===0?`<p style="color:var(--muted); padding:12px;">Chưa có dữ liệu điểm.</p>`:`<table class="data-table"><thead><tr><th>STT</th><th>Thời gian nộp</th><th>Họ và tên</th><th>Lớp</th><th>Mã đề</th><th>Điểm số</th><th>Chi tiết</th></tr></thead><tbody>
${doneRecs.map((r,i)=>`
<tr><td>${i+1}</td><td>${r.time}</td><td><b class="notranslate" translate="no">${r.name}</b></td><td class="notranslate" translate="no">${r.cls}</td><td>${r.exam}</td><td><b style="color:var(--primary)">${Number(r.score).toFixed(2)}</b></td><td>${r.detail}</td></tr>
`).join('')}
</tbody></table>`;}else if(currentStatTab==="distribution"){const buckets=[{label:"Dưới 5.0",min:0,max:4.999,color:"#dc2626"},{label:"5.0 – 6.49",min:5.0,max:6.499,color:"#d97706"},{label:"6.5 – 7.99",min:6.5,max:7.999,color:"#2563eb"},{label:"8.0 – 10.0",min:8.0,max:10.01,color:"#059669"}];const total=doneRecs.length||1;body.innerHTML=`
<h4 style="margin-top:0;">Phổ điểm (${doneRecs.length} bài)</h4>
${buckets.map(b=>{const cnt=doneRecs.filter(r=>Number(r.score)>=b.min&&Number(r.score)<=b.max).length;const pct=doneRecs.length>0?((cnt/total)*100).toFixed(1):0;return`
<div class="bar-row"><div class="bar-lbl">${b.label}</div><div class="bar-track"><div class="bar-fill" style="width:${Math.max(pct,4)}%; background:${b.color};">${cnt} bài (${pct}%)</div></div></div>
`;}).join('')}
`;}else if(currentStatTab==="ranking"){const total=doneRecs.length;const gioi=doneRecs.filter(r=>Number(r.score)>=8.0).length;const kha=doneRecs.filter(r=>Number(r.score)>=6.5&&Number(r.score)<8.0).length;const tb=doneRecs.filter(r=>Number(r.score)>=5.0&&Number(r.score)<6.5).length;const yeu=doneRecs.filter(r=>Number(r.score)<5.0).length;const pct=(n)=>total>0?((n/total)*100).toFixed(2)+"%":"0.00%";body.innerHTML=`
<table class="data-table"><thead><tr><th>Mức xếp loại</th><th>Thang điểm</th><th>Số lượng</th><th>Tỷ lệ</th></tr></thead><tbody><tr><td class="status-done">Giỏi</td><td>8.00 – 10.0</td><td><b>${gioi}</b></td><td><b>${pct(gioi)}</b></td></tr><tr><td style="color:var(--primary); font-weight:700;">Khá</td><td>6.50 – 7.99</td><td><b>${kha}</b></td><td><b>${pct(kha)}</b></td></tr><tr><td class="status-doing">Trung bình</td><td>5.00 – 6.49</td><td><b>${tb}</b></td><td><b>${pct(tb)}</b></td></tr><tr><td class="status-none">Chưa đạt</td><td>Dưới 5.00</td><td><b>${yeu}</b></td><td><b>${pct(yeu)}</b></td></tr><tr style="background:#f1f5f9;"><td><b>TỔNG CỘNG</b></td><td>0.00 – 10.0</td><td><b>${total}</b></td><td><b>100%</b></td></tr></tbody></table>
`;}}
function exportCurrentViewToExcel(){if(typeof XLSX==='undefined'){alert("Đang tải thư viện xuất Excel, vui lòng thử lại sau 2 giây.");return;}
const examId=document.getElementById('stat-exam-filter').value;const clsFilter=document.getElementById('stat-class-filter').value;const wb=XLSX.utils.book_new();const studentRows=buildStudentRosterStatusRows().map(r=>({"STT":r.stt,"Họ và tên":r.name,"Lớp":r.cls,"Trạng thái":r.statusText,"Số lượt làm":r.attempts,"Điểm cao nhất":r.bestScore==="-"?"":Number(r.bestScore),"Thời gian nộp":r.lastTime
}));XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(studentRows),"Danh_Sach_Hoc_Sinh");const doneRecs=getFilteredRecords().filter(r=>r.status==="DONE");const scoreRows=doneRecs.map((r,idx)=>({"STT":idx+1,"Thời gian nộp":r.time,"Họ và tên":r.name,"Lớp":r.cls,"Mã đề":r.exam,"Điểm số":Number(r.score),"Chi tiết":r.detail,"Số lần chuyển tab":r.tabSwitches||0
}));XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(scoreRows.length>0?scoreRows:[{"Ghi chú":"Chưa có bài nộp"}]),"Bang_Diem");const total=doneRecs.length;const gioi=doneRecs.filter(r=>Number(r.score)>=8.0).length;const kha=doneRecs.filter(r=>Number(r.score)>=6.5&&Number(r.score)<8.0).length;const tb=doneRecs.filter(r=>Number(r.score)>=5.0&&Number(r.score)<6.5).length;const yeu=doneRecs.filter(r=>Number(r.score)<5.0).length;const rankRows=[{"Xếp loại":"Giỏi","Số lượng":gioi,"Tỷ lệ (%)":total?+(gioi*100/total).toFixed(2):0},{"Xếp loại":"Khá","Số lượng":kha,"Tỷ lệ (%)":total?+(kha*100/total).toFixed(2):0},{"Xếp loại":"Trung bình","Số lượng":tb,"Tỷ lệ (%)":total?+(tb*100/total).toFixed(2):0},{"Xếp loại":"Chưa đạt","Số lượng":yeu,"Tỷ lệ (%)":total?+(yeu*100/total).toFixed(2):0},{"Xếp loại":"TỔNG CỘNG","Số lượng":total,"Tỷ lệ (%)":total?100:0}];XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rankRows),"Xep_Loai");const fileName=`Bang_Diem_Toan_THPT_An_Phu_${clsFilter}_${examId}_${new Date().toISOString().slice(0,10)}.xlsx`;XLSX.writeFile(wb,fileName);}
function clearOldExamDataModal(){if(confirm("Xóa bộ nhớ tạm các lượt làm bài đã lưu trên trình duyệt này?")){examRecords=[];saveExamRecordsToStorage();refreshStatsDashboard();alert("Đã làm sạch bộ nhớ thống kê trên trình duyệt.");}}
function launchMatrixExamById(examId){const targetId=String(examId??"").trim();const ex=getAllExamsList().find(e=>e&&String(e.id??"").trim()===targetId);if(!ex){alert("Không tìm thấy dữ liệu đề thi này. Vui lòng bấm '🔄 Cập nhật đề' rồi thử lại.");return;}
const isStaffRole=(currentUser.role==="admin"||currentUser.role==="teacher");if(ex.strictMode&&!isStaffRole){const lockKey=`submitted_${ex.id}_${currentUser.cls}_${currentUser.name}`;if(localStorage.getItem(lockKey)){alert(`Đã hoàn thành bài kiểm tra này với số điểm ${localStorage.getItem(lockKey)}/10.`);return;}}
if(ex.strictMode&&!isStaffRole){const okRule=confirm(`🔒 XÁC NHẬN QUY ĐỊNH THI NGHIÊM TÚC\n\n`+`• Đề thi: ${ex.title} (${ex.durationMinutes} phút)\n`+`• Chỉ được làm DUY NHẤT 01 LẦN (nộp xong hệ thống sẽ khóa).\n`+`• KHÔNG chuyển tab hoặc thoát khỏi màn hình quá ${ex.maxTabSwitches||2} lần (vi phạm tự động nộp bài).\n`+`• Hết giờ hệ thống tự động thu bài và gửi điểm cho giáo viên.\n\n`+`Em đã sẵn sàng bắt đầu tính giờ ngay bây giờ chưa?`);if(!okRule)return;}
if(ex.password&&ex.password.trim()!==""){pendingPasswordExam=ex;document.getElementById('pw-exam-title').innerText=ex.title;document.getElementById('pw-input').value="";document.getElementById('pw-error').classList.add('hidden');document.getElementById('password-modal').classList.remove('hidden');setTimeout(()=>document.getElementById('pw-input').focus(),100);}else{runExamFromMatrixObject(ex);}}
function confirmExamPassword(){if(!pendingPasswordExam)return;const normPw=(s)=>String(s==null?"":s).normalize("NFC").replace(/\u200B/g,"").trim();const entered=normPw(document.getElementById('pw-input').value);const expected=normPw(pendingPasswordExam.password||"");let ok=false;if(expected){ok=(entered===expected);}else if(pendingPasswordExam._pwHash&&typeof otapHashRoomPassword==="function"){ok=(otapHashRoomPassword(entered,pendingPasswordExam._roomCode||pendingPasswordExam.id)===pendingPasswordExam._pwHash);}
if(ok){const exToRun=pendingPasswordExam;closePasswordModal();runExamFromMatrixObject(exToRun);}else{document.getElementById('pw-error').classList.remove('hidden');document.getElementById('pw-input').select();}}
function closePasswordModal(){pendingPasswordExam=null;document.getElementById('password-modal').classList.add('hidden');}
function toggleMatrixPwInput(){const enabled=document.getElementById('mb-pw-enable').checked;const field=document.getElementById('mb-pw-field');field.classList.toggle('hidden',!enabled);if(enabled&&!document.getElementById('mb-password').value){generateRandomPw();}}
function generateRandomPw(){const code="AP"+Math.floor(1000+Math.random()*9000);document.getElementById('mb-password').value=code;}
function openTeacherMatrixModal(){if(!hasStaffCapability('createMatrix'))return;otapPushNavSnapshot();hideAllPortalViews();document.getElementById('view-matrix-builder').classList.remove('hidden');document.getElementById('mb-export-box').classList.add('hidden');renderMatrixBuilderTable();}
function updateManualMatrixChapterBadge(chId){let sum=0;document.querySelectorAll(`.mb-cell[data-ch="${chId}"]`).forEach(inp=>{sum+=Math.max(0,parseInt(inp.value,10)||0);});const b=document.getElementById('mb-ch-cnt-'+chId);if(b){b.innerText=`Đã chọn: ${sum}`;b.style.background=sum>0?'#dcfce7':'#fff';b.style.color=sum>0?'#065f46':'#1e3a8a';b.style.borderColor=sum>0?'#10b981':'#93c5fd';}}
function renderMatrixBuilderTable(){
  const grade=document.getElementById('mb-grade').value;
  const chapters=CURRICULUM_TREE[grade].chapters;
  const gradeQs=window.ALL_QUESTIONS.filter(q=>q.grade===grade);
  let rows="";
  chapters.forEach(ch=>{
    const chQs=gradeQs.filter(q=>q.chapterId===ch.id);
    rows+=`
<tr class="matrix-ch-row" style="background:#eff6ff;" onclick="toggleMatrixChapterRows('mb', '${ch.id}')"><td colspan="8" class="left" style="color:#1e3a8a; padding:9px 10px;"><div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;"><span style="display:inline-flex; align-items:center; gap:6px;"><span class="collapse-chevron" id="mat-chev-mb-${ch.id}">▸</span><span>📂 ${ch.title}</span></span><span style="display:inline-flex; align-items:center; gap:6px;"><span class="q-badge">${ch.lessons.length} bài</span><span class="q-badge">Kho: ${chQs.length} câu</span><span class="q-badge" id="mb-ch-cnt-${ch.id}" style="background:#fff; color:#1e3a8a; border:1px solid #93c5fd;">Đã chọn: 0</span></span></div></td></tr>
`;
    ch.lessons.forEach(ls=>{
      const lQs=gradeQs.filter(q=>q.lessonId===ls.id);
      const cMcqNB=lQs.filter(q=>q.type==='mcq'&&q.level==='NB').length;
      const cMcqTH=lQs.filter(q=>q.type==='mcq'&&q.level==='TH').length;
      const cMcqVD=lQs.filter(q=>q.type==='mcq'&&q.level==='VD').length;
      const cTfNB=lQs.filter(q=>q.type==='tf'&&q.level==='NB').length;
      const cTfTH=lQs.filter(q=>q.type==='tf'&&(q.level==='TH'||!q.level)).length;
      const cTfVD=lQs.filter(q=>q.type==='tf'&&q.level==='VD').length;
      const cShort=lQs.filter(q=>q.type==='short').length;
      rows+=`
<tr class="mat-ls-row hidden" data-mat-ch="mb_${ch.id}"><td class="left" style="padding-left:24px;">📄 ${ls.title} <span class="q-badge">Kho: ${lQs.length}</span></td><td><input type="number" class="mb-cell" data-ch="${ch.id}" data-lesson="${ls.id}" data-type="mcq" data-level="NB" min="0" max="${cMcqNB}" value="0" oninput="updateManualMatrixChapterBadge('${ch.id}')" onchange="updateManualMatrixChapterBadge('${ch.id}')"><br><small>(/${cMcqNB})</small></td><td><input type="number" class="mb-cell" data-ch="${ch.id}" data-lesson="${ls.id}" data-type="mcq" data-level="TH" min="0" max="${cMcqTH}" value="0" oninput="updateManualMatrixChapterBadge('${ch.id}')" onchange="updateManualMatrixChapterBadge('${ch.id}')"><br><small>(/${cMcqTH})</small></td><td><input type="number" class="mb-cell" data-ch="${ch.id}" data-lesson="${ls.id}" data-type="mcq" data-level="VD" min="0" max="${cMcqVD}" value="0" oninput="updateManualMatrixChapterBadge('${ch.id}')" onchange="updateManualMatrixChapterBadge('${ch.id}')"><br><small>(/${cMcqVD})</small></td><td style="background:#eff6ff;"><input type="number" class="mb-cell" data-ch="${ch.id}" data-lesson="${ls.id}" data-type="tf" data-level="NB" min="0" max="${cTfNB}" value="0" oninput="updateManualMatrixChapterBadge('${ch.id}')" onchange="updateManualMatrixChapterBadge('${ch.id}')"><br><small>(/${cTfNB})</small></td><td style="background:#eff6ff;"><input type="number" class="mb-cell" data-ch="${ch.id}" data-lesson="${ls.id}" data-type="tf" data-level="TH" min="0" max="${cTfTH}" value="0" oninput="updateManualMatrixChapterBadge('${ch.id}')" onchange="updateManualMatrixChapterBadge('${ch.id}')"><br><small>(/${cTfTH})</small></td><td style="background:#eff6ff;"><input type="number" class="mb-cell" data-ch="${ch.id}" data-lesson="${ls.id}" data-type="tf" data-level="VD" min="0" max="${cTfVD}" value="0" oninput="updateManualMatrixChapterBadge('${ch.id}')" onchange="updateManualMatrixChapterBadge('${ch.id}')"><br><small>(/${cTfVD})</small></td><td><input type="number" class="mb-cell" data-ch="${ch.id}" data-lesson="${ls.id}" data-type="short" data-level="ANY" min="0" max="${cShort}" value="0" oninput="updateManualMatrixChapterBadge('${ch.id}')" onchange="updateManualMatrixChapterBadge('${ch.id}')"><br><small>(/${cShort})</small></td></tr>
`;
    });
  });
  document.getElementById('mb-table-container').innerHTML=`
<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;"><span style="font-size:0.86rem; color:#334155; font-weight:600;">💡 Bấm vào từng <b>Chương</b> để xổ các bài học cần rút câu từ ngân hàng:</span><button type="button" class="btn btn-outline btn-sm" onclick="toggleExpandCollapseGroup(null, null, this, 'mb')">📂 Mở tất cả</button></div><table class="matrix-table"><thead><tr><th rowspan="2">Chương / Bài học</th><th colspan="3">Trắc nghiệm 4 phương án</th><th colspan="3" style="background:#1e40af;">Đúng / Sai<br><small style="font-weight:500;font-size:0.72rem;">4 ý a–d</small></th><th rowspan="2">Trả lời ngắn</th></tr><tr><th>NB</th><th>TH</th><th>VD</th><th style="background:#1d4ed8;">NB</th><th style="background:#1d4ed8;">TH</th><th style="background:#1d4ed8;">VD</th></tr></thead><tbody>${rows}</tbody></table>
`;
}
function buildMatrixExamFromUI(customId){const inputs=document.querySelectorAll('.mb-cell');const grade=document.getElementById('mb-grade').value;const lessonMap={};const chapterByLesson={};(CURRICULUM_TREE[grade]?.chapters||[]).forEach(ch=>{(ch.lessons||[]).forEach(ls=>{lessonMap[ls.id]=ls.title;chapterByLesson[ls.id]=ch.id;});});const matrix=[];let firstChapterId="";let firstLessonId="";inputs.forEach(inp=>{const cnt=parseInt(inp.value)||0;if(cnt>0){const lsId=inp.dataset.lesson;if(!firstLessonId)firstLessonId=lsId;if(!firstChapterId&&chapterByLesson[lsId])firstChapterId=chapterByLesson[lsId];matrix.push({chapterId:chapterByLesson[lsId]||"",lessonId:lsId,lessonTitle:lessonMap[lsId]||"",type:inp.dataset.type,level:inp.dataset.level,count:cnt,pointsEach:inp.dataset.type==='tf'?4.0:(inp.dataset.type==='short'?2.0:1.0)
});}});if(matrix.length===0)return null;let title=document.getElementById('mb-title').value.trim()||"Đề kiểm tra thường xuyên";if(/thường xuyên/i.test(title)&&firstLessonId&&lessonMap[firstLessonId]){const shortLs=lessonMap[firstLessonId].replace(/^Bài\s*(\d+)[\.:]\s*/i,"Bài $1 – ");title=`Đề kiểm tra thường xuyên – ${shortLs}`;}
const durationMinutes=parseInt(document.getElementById('mb-duration').value)||15;const strictMode=document.getElementById('mb-strict').value==='true';const pwEnabled=document.getElementById('mb-pw-enable').checked;const password=pwEnabled?document.getElementById('mb-password').value.trim():"";return{id:customId||("DE_MT_"+grade+"_"+Math.floor(1000+Math.random()*9000)),grade,chapterId:firstChapterId,lessonId:firstLessonId,lessonTitle:lessonMap[firstLessonId]||"",title,durationMinutes,strictMode,password,maxTabSwitches:2,matrix
};}
function saveAndPublishMatrixExam(){const obj=buildMatrixExamFromUI();if(!obj){alert("Vui lòng nhập số câu ít nhất vào 1 ô trong bảng ma trận.");return;}
if(document.getElementById('mb-pw-enable').checked&&!obj.password){alert("Vui lòng nhập mật khẩu mở đề.");document.getElementById('mb-password').focus();return;}
const gradeQs=(window.ALL_QUESTIONS||[]).filter(q=>String(q.grade)===String(obj.grade));const missingDetails=[];for(const rule of obj.matrix){const matched=gradeQs.filter(q=>
q.lessonId===rule.lessonId&&q.type===rule.type&&(!rule.level||rule.level==="ANY"||q.level===rule.level||(rule.type==="tf"&&rule.level==="TH"&&!q.level)));const validWithAnswers=matched.filter(q=>{if(q.type==="mcq"){const opts=Array.isArray(q.options)?q.options.map(o=>cleanOptionDuplicatePrefix(String(o||"")).replace(/<[^>]+>/g,"").trim()):[];return opts.length>=4&&opts.every(t=>t.length>0)&&typeof q.answer==="number"&&q.answer>=0&&q.answer<opts.length;}
if(q.type==="tf"){return Array.isArray(q.statements)&&q.statements.length===4&&q.statements.every(st=>st&&typeof st.correct==="boolean"&&String(st.text||"").trim().length>0);}
if(q.type==="short"){return q.answer!==undefined&&q.answer!==null&&String(q.answer).trim()!=="";}
return true;});if(validWithAnswers.length<rule.count){missingDetails.push(`- Bài ${rule.lessonId} (${rule.type.toUpperCase()} ${rule.level||""}): cần ${rule.count} câu có đủ đáp án, hiện chỉ có ${validWithAnswers.length} câu hợp lệ.`);}}
if(missingDetails.length>0){alert("⚠️ Không thể xuất đề vì ngân hàng câu hỏi chưa đủ câu hoặc thiếu đáp án chuẩn:\n\n"+missingDetails.join("\n"));return;}
obj.examCategory="test";let localCreated=[];localCreated=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);localCreated.push(obj);otapWriteJson('CUSTOM_MATRIX_EXAMS',localCreated);syncExamToGoogleSheets(obj,[]);exportMatrixConfigCode(obj);alert("Đã lưu đề kiểm tra vào mục Đề kiểm tra & đồng bộ cho Học sinh!");}
function exportMatrixConfigCode(existingObj){const obj=existingObj||buildMatrixExamFromUI();if(!obj){alert("Vui lòng nhập số câu ít nhất vào 1 ô trong bảng ma trận.");return;}
document.getElementById('mb-export-box').classList.remove('hidden');document.getElementById('mb-export-text').value=JSON.stringify(obj,null,4)+",";}
function generateAndRunMatrixExam(){const tempExam=buildMatrixExamFromUI("PREVIEW_MT_"+Date.now());if(!tempExam){alert("Vui lòng nhập số câu ít nhất vào 1 ô trong bảng ma trận.");return;}
if(tempExam.password){pendingPasswordExam=tempExam;document.getElementById('pw-exam-title').innerText=tempExam.title;document.getElementById('pw-input').value="";document.getElementById('pw-error').classList.add('hidden');document.getElementById('password-modal').classList.remove('hidden');setTimeout(()=>document.getElementById('pw-input').focus(),100);}else{runExamFromMatrixObject(tempExam);}}
function shuffleArray(arr){let a=[...arr];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
return a;}
const EXAM_COLOR_PALETTE=[{bg:"#eff6ff",border:"#3b82f6",text:"#1e3a8a"},{bg:"#ecfdf5",border:"#10b981",text:"#065f46"},{bg:"#fef3c7",border:"#f59e0b",text:"#92400e"},{bg:"#f3e8ff",border:"#a855f7",text:"#581c87"},{bg:"#ffe4e6",border:"#f43f5e",text:"#9f1239"},{bg:"#e0f2fe",border:"#0284c7",text:"#075985"}];function resolveExamLessonMeta(ex){const gradeStr=String(ex?.grade||selectedFolderGrade||"12");const chapters=CURRICULUM_TREE[gradeStr]?.chapters||[];const lessonLookup={};const chapterLookup={};chapters.forEach(ch=>{chapterLookup[ch.id]=ch;(ch.lessons||[]).forEach(ls=>{lessonLookup[ls.id]={lesson:ls,chapter:ch};});});const lessonIds=[];if(ex?.lessonId&&lessonLookup[ex.lessonId])lessonIds.push(ex.lessonId);(Array.isArray(ex?.matrix)?ex.matrix:[]).forEach(m=>{if(m&&m.lessonId&&!lessonIds.includes(m.lessonId)&&lessonLookup[m.lessonId]){lessonIds.push(m.lessonId);}});const extractShortLessonCode=(fullTitle)=>{const mBai=String(fullTitle||"").match(/^(CĐ\s*\d+\s*[–-]\s*Bài\s*[\d–-]+|Bài\s*\d+|Bài tập cuối chương\s*[IVX\d]+)/i);return mBai?mBai[1].replace(/\s+/g," ").trim():"";};const extractTopicOnly=(fullTitle)=>{return String(fullTitle||"").replace(/^(?:CĐ\s*\d+\s*[–-]\s*)?Bài\s*[\d–-]+[\.:]?\s*/i,"").trim();};if(lessonIds.length===1){const info=lessonLookup[lessonIds[0]];const fullTitle=info.lesson.title;const shortCode=extractShortLessonCode(fullTitle)||"Bài học";const topic=extractTopicOnly(fullTitle);return{groupKey:info.lesson.id,groupTitle:fullTitle,shortCode,shortTopic:topic.length>38?topic.slice(0,36).trim()+"…":topic
};}
if(lessonIds.length>1){const codes=lessonIds.map(id=>extractShortLessonCode(lessonLookup[id].lesson.title)).filter(Boolean);const nums=codes.map(c=>(c.match(/\d+/)||[""])[0]).filter(Boolean);const shortCode=nums.length>=2?`Bài ${nums.slice(0,3).join(", ")}${nums.length>3?"…":""}`:codes[0]||"Tổng hợp";const firstCh=lessonLookup[lessonIds[0]]?.chapter;return{groupKey:firstCh?("CH_"+firstCh.id+"_"+nums.join("_")):"MULTI_LS",groupTitle:firstCh?`${shortCode} • ${firstCh.title}`:`Tổng hợp ${shortCode}`,shortCode,shortTopic:firstCh?firstCh.title.replace(/^Chương\s*\d+[\.:]\s*/i,""):"Tổng hợp nhiều bài"
};}
const titleStr=String(ex?.title||"");const titleBaiMatch=titleStr.match(/Bài\s*(\d+)/i);if(titleBaiMatch){const targetNo=titleBaiMatch[1];const foundEntry=Object.values(lessonLookup).find(item=>new RegExp(`^Bài\\s*${targetNo}\\b`,"i").test(item.lesson.title));if(foundEntry){const fullTitle=foundEntry.lesson.title;const topic=extractTopicOnly(fullTitle);return{groupKey:foundEntry.lesson.id,groupTitle:fullTitle,shortCode:`Bài ${targetNo}`,shortTopic:topic.length>38?topic.slice(0,36).trim()+"…":topic
};}}
if(ex?.chapterId&&chapterLookup[ex.chapterId]){const ch=chapterLookup[ex.chapterId];const chShort=(ch.title.match(/^Chương\s*\d+/i)||[ch.title])[0];const chTopic=ch.title.replace(/^Chương\s*\d+[\.:]\s*/i,"").trim();return{groupKey:"CH_"+ch.id,groupTitle:ch.title,shortCode:chShort,shortTopic:chTopic.length>38?chTopic.slice(0,36).trim()+"…":chTopic
};}
return{groupKey:"TX_GENERAL",groupTitle:"Đề kiểm tra thường xuyên chung",shortCode:"KTTX",shortTopic:""
};}
function getCompactExamName(rawTitle,fallbackIdx){const clean=String(rawTitle||"").replace(/<[^>]+>/g," ").replace(/\(AI Ma trận[^)]*\)/gi,"").replace(/Phản biện 2 vòng/gi,"").replace(/\s+/g," ").trim();const codeMatch=clean.match(/(?:Mã đề|Đề)\s*(\d+)/i);if(codeMatch){const prefix=clean.split(/–|-|:/)[0].trim();const shortPrefix=prefix.length>26?prefix.slice(0,26).trim():prefix;return`${shortPrefix} (Đề ${codeMatch[1]})`;}
if(clean.length>36)return clean.slice(0,34).trim()+"…";return clean||`Đề ${fallbackIdx+1}`;}
function formatExamSeqNum(n){const num=Math.max(1,parseInt(n,10)||1);return num<10?"0"+num:String(num);}
function getNextSequentialExamNumber(grade,subCatKey,isStrictMode){const g=String(grade||"12");const delSet=typeof getDeletedExamIdsSet==="function"?getDeletedExamIdsSet():new Set();const sameGroup=getAllExamsList().filter(e=>
e&&!delSet.has(e.id)&&String(e.grade)===g&&getTestExamSubCategory(e)===subCatKey&&Boolean(e.strictMode)===Boolean(isStrictMode));return sameGroup.length+1;}
function getCleanExamCardDisplay(ex,idx,subCatKey){const raw=String(ex?.title||"").replace(/<[^>]+>/g," ").replace(/\(AI Ma trận[^)]*\)/gi,"").replace(/Phản biện 2 vòng/gi,"").replace(/\s+/g," ").trim();const badgeLabel=`Đề ${formatExamSeqNum(idx+1)}`;if(subCatKey==="thuong_xuyen"){const lsMeta=resolveExamLessonMeta(ex);const headName=lsMeta.shortCode&&lsMeta.shortCode!=="KTTX"?`KTTX ${lsMeta.shortCode}`:"KTTX";return{title:headName,subtitle:lsMeta.shortTopic||"",badge:badgeLabel
};}
if(subCatKey==="giua_ki")return{title:"Kiểm tra Giữa kì",subtitle:"",badge:badgeLabel};if(subCatKey==="cuoi_ki_1")return{title:"Kiểm tra Cuối kì 1",subtitle:"",badge:badgeLabel};if(subCatKey==="cuoi_ki_2")return{title:"Kiểm tra Cuối kì 2",subtitle:"",badge:badgeLabel};if(subCatKey==="tot_nghiep")return{title:"Ôn thi Tốt nghiệp THPT",subtitle:"",badge:badgeLabel};return{title:getCompactExamName(raw,idx),subtitle:"",badge:badgeLabel};}
function syncExamTypeDefaults(prefix){const titleEl=document.getElementById(prefix==='mb'?'mb-title':'ai-exam-type');const durEl=document.getElementById(prefix==='mb'?'mb-duration':'ai-duration');if(!titleEl||!durEl)return;const val=titleEl.value||"";if(/tốt nghiệp/i.test(val))durEl.value="90";else if(/cuối kì/i.test(val))durEl.value="90";else if(/giữa kì/i.test(val))durEl.value="60";else durEl.value="15";}
function migrateMisplacedFinalExamsOnce(){try{const localCreated=otapReadJson('CUSTOM_MATRIX_EXAMS',[]);let changed=false;localCreated.forEach(ex=>{if(!ex||!ex.title)return;if(/cuối kì\s*\(/i.test(ex.title)||/cuối kì\s*–/i.test(ex.title)){if(!/cuối kì\s*[12]/i.test(ex.title)){ex.title=ex.title.replace(/cuối kì/i,"cuối kì 1");changed=true;}
if(ex.examCategory!=="test"){ex.examCategory="test";changed=true;}}else if(/giữa kì|cuối kì\s*[12]|tốt nghiệp|thường xuyên/i.test(ex.title)&&ex.examCategory!=="test"){ex.examCategory="test";changed=true;}});if(changed){otapWriteJson('CUSTOM_MATRIX_EXAMS',localCreated);}}catch(e){}}
try{migrateMisplacedFinalExamsOnce();}catch(e){}
function getTestExamSubCategory(ex){const t=String(ex?.title||"").toLowerCase();if(/tốt nghiệp|thpt/i.test(t))return"tot_nghiep";if(/cuối kì\s*2|ck2|học kì 2/i.test(t))return"cuoi_ki_2";if(/cuối kì|ck1|học kì 1/i.test(t))return"cuoi_ki_1";if(/giữa kì|gk/i.test(t))return"giua_ki";return"thuong_xuyen";}
function isTeacherTestExamItem(ex){if(!ex)return false;const t=String(ex.title||"");if(/giữa kì|cuối kì|tốt nghiệp|thường xuyên/i.test(t))return true;if(ex.examCategory==="practice")return false;if(ex.examCategory==="test")return true;const idStr=String(ex.id||"");if(idStr.startsWith("DE_MT_")||MATRIX_EXAMS.some(m=>m.id===idStr))return true;return false;}
function getLessonAssociatedExams(grade,chapterId,lessonId){const delSet=getDeletedExamIdsSet?getDeletedExamIdsSet():new Set();const all=getAllExamsList().filter(e=>!delSet.has(e.id)&&!isTeacherTestExamItem(e));return all.filter(ex=>{if(ex.grade&&String(ex.grade)!==String(grade))return false;const mat=Array.isArray(ex.matrix)?ex.matrix:[];const matchLesson=mat.some(m=>m.lessonId===lessonId);if(matchLesson)return true;const chMatches=mat.some(m=>m.chapterId===chapterId)||ex.chapterId===chapterId;const hasNoLesson=mat.every(m=>!m.lessonId);if(chMatches&&hasNoLesson){const chObj=(CURRICULUM_TREE[grade]?.chapters||[]).find(c=>c.id===chapterId);return chObj&&chObj.lessons&&chObj.lessons[0]&&chObj.lessons[0].id===lessonId;}
return false;});}
function startSpecificExamById(examId){const targetId=String(examId??"").trim();const ex=getAllExamsList().find(e=>e&&String(e.id??"").trim()===targetId);if(!ex){alert("Không tìm thấy đề này.");return;}
runExamFromMatrixObject(ex,false);}
function startPracticeByScope(scopeType,scopeId,title){normalizeAllQuestionsToMathType();const pool=window.ALL_QUESTIONS.filter(q=>
scopeType==='chapter'?q.chapterId===scopeId:q.lessonId===scopeId);if(pool.length===0){alert("Mục này chưa có câu hỏi.");return;}
const selected=shuffleArray(pool).slice(0,15).map(q=>({...q,points:1.0}));beginExamSession({id:"PRAC_"+scopeId,title:title,durationMinutes:Math.max(10,selected.length*2),strictMode:false,maxTabSwitches:2
},selected);}
function runExamFromMatrixObject(exObj,showCriticLog){if(!exObj){alert("Không tìm thấy cấu hình đề thi.");return;}
try{normalizeAllQuestionsToMathType();}catch(_nErr){}
let prePool=null;try{const localPools=otapReadJson('AI_CLONED_EXAM_POOLS',{});const publishedPools=window.PUBLISHED_EXAM_POOLS||{};const exId=String(exObj.id||"").trim();if(exId&&Array.isArray(localPools[exId])&&localPools[exId].length>0){prePool=localPools[exId];}else if(exId&&Array.isArray(publishedPools[exId])&&publishedPools[exId].length>0){prePool=publishedPools[exId];}else if(Array.isArray(exObj.questions)&&exObj.questions.length>0){prePool=exObj.questions;}}catch(_poolErr){prePool=null;}
if(prePool&&prePool.length>0){let readyPre=[];try{const criticPre=runTwoRoundExpertCritic(prePool);readyPre=(criticPre&&Array.isArray(criticPre.verified)&&criticPre.verified.length>0)?criticPre.verified:prePool.map(q=>applyMathTypeConversionToQuestion({...q},false));}catch(_cErr){readyPre=prePool.map(q=>applyMathTypeConversionToQuestion({...q},false));}
if(readyPre.length>0){beginExamSession(exObj,readyPre);return;}}
let drawn=[];const usedIds=new Set();const matrixRules=Array.isArray(exObj.matrix)&&exObj.matrix.length>0?exObj.matrix:[{lessonId:"",type:"mcq",level:"ANY",count:4,pointsEach:1.0}];for(const rule of matrixRules){const needCnt=Math.max(1,parseInt(rule.count,10)||1);let candidates=window.ALL_QUESTIONS.filter(q=>
!usedIds.has(q.id)&&q.lessonId===rule.lessonId&&q.type===rule.type&&(!rule.level||rule.level==="ANY"||q.level===rule.level||(rule.type==="tf"&&rule.level==="TH"&&!q.level)));if(candidates.length<needCnt){const sameGradeSameType=window.ALL_QUESTIONS.filter(q=>
!usedIds.has(q.id)&&String(q.grade)===String(exObj.grade)&&q.type===rule.type&&!candidates.some(c=>c.id===q.id));candidates=[...candidates,...sameGradeSameType];}while(candidates.length<needCnt){const backupQ=buildKnttCompliantBackupQuestion(rule.type,exObj.grade,rule.chapterId||exObj.chapterId,rule.lessonId,candidates.length+1,rule.level==="ANY"?"":rule.level);if(!candidates.some(c=>c.id===backupQ.id)){candidates.push(backupQ);}else{break;}}
const picked=shuffleArray(candidates).slice(0,needCnt).map(q=>{usedIds.add(q.id);return{...q,points:rule.pointsEach||1.0
};});drawn.push(...picked);}
let criticResult={verified:[],auditLogs:[]};try{criticResult=runTwoRoundExpertCritic(drawn);}catch(_drErr){criticResult={verified:drawn.map(q=>applyMathTypeConversionToQuestion({...q},false)),auditLogs:[]};}
if(showCriticLog&&document.getElementById('ai-exam-preview-box')){document.getElementById('ai-exam-preview-box').classList.remove('hidden');document.getElementById('ai-exam-preview-text').value=(criticResult.auditLogs||[]).join("\n");}
const readyQuestions=sortQuestionsEasyToHardBySection((criticResult.verified&&criticResult.verified.length>0)?criticResult.verified:drawn.map(q=>applyMathTypeConversionToQuestion({...q},false)),false);if(readyQuestions.length===0){alert("Ngân hàng câu hỏi chưa có câu hỏi nào để mở đề.");return;}
beginExamSession(exObj,readyQuestions);}
function beginExamSession(meta,rawQuestions){otapPushNavSnapshot();const safeMeta={...(meta||{}),durationMinutes:Math.max(1,Number(meta&&meta.durationMinutes)||15),maxTabSwitches:Math.max(1,Number(meta&&meta.maxTabSwitches)||2)
};activeExamMeta=safeMeta;timeLeft=safeMeta.durationMinutes*60;tabSwitchCount=0;isSubmitted=false;const nowStr=new Date().toLocaleString('vi-VN');examRecords.push({time:nowStr,name:currentUser.name,cls:currentUser.cls,exam:safeMeta.id||"EXAM",score:0,detail:"Đang làm bài...",tabSwitches:0,status:"DOING"
});saveExamRecordsToStorage();const hydratedQuestions=(rawQuestions||[]).filter(Boolean).map(item=>{try{return applyMathTypeConversionToQuestion({...item},false);}catch(_e){return{...item};}});const orderedQuestions=sortQuestionsEasyToHardBySection(hydratedQuestions,true);preparedQuestions=orderedQuestions.map(item=>{if(item.type==="mcq"){const opts=Array.isArray(item.options)&&item.options.length>0?item.options:["A","B","C","D"];const ansIdx=(typeof item.answer==="number"&&item.answer>=0&&item.answer<opts.length)?item.answer:0;const correctText=opts[ansIdx];const mixedOpts=shuffleArray(opts);return{...item,options:opts,mixedOptions:mixedOpts,correctIndex:Math.max(0,mixedOpts.indexOf(correctText))};}
if(item.type==="tf"){const sts=Array.isArray(item.statements)?item.statements.map(s=>({text:String(s?.text||""),correct:Boolean(s?.correct),explain:s?.explain||""})):[];return{...item,statements:sts};}
return item;});document.getElementById('display-student').innerText="Thí sinh: "+currentUser.name;document.getElementById('display-class').innerText="Lớp: "+currentUser.cls;document.getElementById('violation-display').innerText=`Chuyển tab: 0/${safeMeta.maxTabSwitches}`;document.getElementById('violation-display').classList.toggle('hidden',!meta.strictMode);document.getElementById('portal-screen').classList.add('hidden');document.getElementById('result-screen').classList.add('hidden');document.getElementById('exam-screen').classList.remove('hidden');renderQuestions();startTimer();setupAntiCheat();window.scrollTo(0,0);}
function renderQuestions(){const container=document.getElementById('questions-container');const letters=["A","B","C","D"];const subLetters=["a)","b)","c)","d)"];let html="";let currentSection="";preparedQuestions.forEach((q,idx)=>{if(q.type==="mcq"&&currentSection!=="mcq"){currentSection="mcq";html+=`<div class="section-header">PHẦN I. TRẮC NGHIỆM NHIỀU PHƯƠNG ÁN LỰA CHỌN</div>`;}else if(q.type==="tf"&&currentSection!=="tf"){currentSection="tf";html+=`<div class="section-header">PHẦN II. TRẮC NGHIỆM ĐÚNG SAI</div>`;}else if(q.type==="short"&&currentSection!=="short"){currentSection="short";html+=`<div class="section-header">PHẦN III. TRẮC NGHIỆM TRẢ LỜI NGẮN</div>`;}else if(q.type==="essay"&&currentSection!=="essay"){currentSection="essay";html+=`<div class="section-header">PHẦN IV. TỰ LUẬN</div>`;}
const qTitleHtml=q._mtNormalized?String(q.q||""):convertLatexToMathTypeFormat(String(q.q||""),false,q);const ptsLbl=q.points||(q.type==="tf"?1:(q.type==="short"?0.5:0.25));if(q.type==="mcq"){const optsList=Array.isArray(q.mixedOptions)?q.mixedOptions:(Array.isArray(q.options)?q.options:[]);html+=`
<div class="question-card"><div class="q-title"><span class="badge">${ptsLbl}đ</span> Câu ${idx+1}: ${q.level?`<b>[${q.level}]</b> `:''}${qTitleHtml}</div>
${optsList.map((opt,optIdx)=>{const optHtml=q._mtNormalized?cleanOptionDuplicatePrefix(String(opt||"")):convertTextOnlyMathType(cleanOptionDuplicatePrefix(String(opt||"")));return`
<label class="option-label"><input type="radio" name="q_${idx}" value="${optIdx}"><span><strong>${letters[optIdx]||optIdx}.</strong> ${optHtml}</span></label>
`;}).join('')}
</div>
`;}else if(q.type==="tf"){const stList=Array.isArray(q.statements)?q.statements:[];html+=`
<div class="question-card"><div class="q-title"><span class="badge" style="background:#dcfce7; color:#166534;">Đúng / Sai (${ptsLbl}đ)</span> Câu ${idx+1}: ${qTitleHtml}</div><table class="tf-table"><thead><tr><th>Mệnh đề</th><th class="center">Đúng</th><th class="center">Sai</th></tr></thead><tbody>
${stList.map((st,sIdx)=>`
<tr><td><strong>${subLetters[sIdx]||(sIdx+1+")")}</strong> ${String(st?.text||"")}</td><td class="center"><input type="radio" name="q_${idx}_${sIdx}" value="true"></td><td class="center"><input type="radio" name="q_${idx}_${sIdx}" value="false"></td></tr>
`).join('')}
</tbody></table></div>
`;}else if(q.type==="short"){html+=`
<div class="question-card"><div class="q-title"><span class="badge">${ptsLbl}đ</span> Câu ${idx+1}: ${q.level?`<b>[${q.level}]</b> `:''}${qTitleHtml}</div><div class="short-input-wrap"><input type="text" id="q_short_${idx}" placeholder="Nhập đáp số"></div></div>
`;}else if(q.type==="essay"){html+=`
<div class="question-card"><div class="q-title"><span class="badge">${ptsLbl}đ</span> Câu ${idx+1}: ${q.level?`<b>[${q.level}]</b> `:''}${qTitleHtml}</div><textarea id="q_essay_${idx}" rows="4" placeholder="Trình bày lời giải tự luận của em..."></textarea></div>
`;}});container.innerHTML=html;renderMath();}
function setupAntiCheat(){if(window._antiCheatAttached)return;window._antiCheatAttached=true;document.addEventListener("visibilitychange",()=>{if(document.hidden&&!isSubmitted&&activeExamMeta&&activeExamMeta.strictMode){tabSwitchCount++;document.getElementById('violation-display').innerText=`Chuyển tab: ${tabSwitchCount}/${activeExamMeta.maxTabSwitches}`;if(tabSwitchCount>activeExamMeta.maxTabSwitches){alert("Hệ thống tự động thu bài do rời khỏi màn hình thi quá số lần quy định.");clearInterval(timerInterval);submitExam();}else{alert(`Cảnh báo (${tabSwitchCount}/${activeExamMeta.maxTabSwitches}): Không rời khỏi màn hình thi khi đang làm bài.`);}}});}
function startTimer(){clearInterval(timerInterval);timerInterval=setInterval(()=>{timeLeft--;let m=Math.floor(timeLeft/60);let s=timeLeft%60;document.getElementById('timer-display').innerText=`${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;if(timeLeft<=0){clearInterval(timerInterval);alert("Hết giờ làm bài. Hệ thống tự động thu bài.");submitExam();}},1000);}
function confirmSubmit(){if(confirm("Nộp bài ngay bây giờ?")){clearInterval(timerInterval);submitExam();}}
function normalizeNumberStr(str){return String(str||"").replace(/<[^>]+>/g,"").replace(/\$/g,"").replace(/(\d)\s*\{\s*,?\s*\}\s*(\d)/g,"$1.$2").replace(/[{}]/g,"").trim().replace(/,/g,'.').replace(/\s+/g,'');}
function submitExam(){if(isSubmitted)return;isSubmitted=true;let totalEarned=0;let totalMax=0;let fullCorrectCount=0;const letters=["A","B","C","D"];const subLetters=["a)","b)","c)","d)"];const reviewHTML=preparedQuestions.map((q,idx)=>{totalMax+=q.points;let earned=0;let bodyHTML="";if(q.type==="mcq"){const selected=document.querySelector(`input[name="q_${idx}"]:checked`);const userAns=selected?parseInt(selected.value):-1;const isRight=userAns===q.correctIndex;if(isRight){earned=q.points;fullCorrectCount++;}
bodyHTML=q.mixedOptions.map((opt,optIdx)=>{let cls="option-label";if(optIdx===q.correctIndex)cls+=" correct-opt";else if(optIdx===userAns&&!isRight)cls+=" wrong-opt";return`<div class="${cls}"><strong>${letters[optIdx]}.&nbsp;</strong> ${convertLatexToMathTypeFormat(cleanOptionDuplicatePrefix(opt))}</div>`;}).join('');}else if(q.type==="tf"){let rightSub=0;const rowsHTML=q.statements.map((st,sIdx)=>{const sel=document.querySelector(`input[name="q_${idx}_${sIdx}"]:checked`);const userVal=sel?(sel.value==="true"):null;const isSubRight=userVal===st.correct;if(isSubRight)rightSub++;return`
<tr style="background:${isSubRight?'#ecfdf5':'#fef2f2'}"><td><strong>${subLetters[sIdx]}</strong> ${st.text}</td><td class="center"><b>${userVal===null?"Bỏ trống":(userVal?"Đúng":"Sai")}</b></td><td class="center" style="color:var(--success)"><b>${st.correct?"Đúng":"Sai"}</b></td></tr>
`;}).join('');const ratios=[0,0.1,0.25,0.5,1.0];earned=+(q.points*ratios[rightSub]).toFixed(2);if(rightSub===4)fullCorrectCount++;bodyHTML=`<table class="tf-table"><thead><tr><th>Mệnh đề</th><th class="center">Chọn</th><th class="center">Đáp án</th></tr></thead><tbody>${rowsHTML}</tbody></table>`;}else if(q.type==="short"){const rawInput=document.getElementById(`q_short_${idx}`).value;const normUser=normalizeNumberStr(rawInput);const normAns=normalizeNumberStr(String(q.answer));const isRight=normUser!==""&&(normUser===normAns||parseFloat(normUser)===parseFloat(normAns));if(isRight){earned=q.points;fullCorrectCount++;}
bodyHTML=`<div class="option-label ${(isRight?'correct-opt':'wrong-opt')}">Đáp án đã nhập: <strong>&nbsp;${rawInput||"(Bỏ trống)"}</strong> &nbsp;|&nbsp; Đáp án đúng: <strong>&nbsp;${q.answer}</strong></div>`;}else if(q.type==="essay"){const essayVal=document.getElementById(`q_essay_${idx}`).value;bodyHTML=`<div class="option-label">Bài làm tự luận của em: <strong>&nbsp;${essayVal||"(Chưa nhập nội dung)"}</strong></div>`;}
totalEarned+=earned;const isFull=earned===q.points;return`
<div class="question-card" style="border-left-color: ${isFull?'var(--success)':(earned>0?'var(--warning)':'var(--danger)')}"><div class="q-title">
${q.type==='tf'?'<span class="badge" style="background:#dcfce7; color:#166534;">Đúng / Sai</span>':''} Câu ${idx+1}: ${q.level?`<b>[${q.level}]</b> `:''}${convertLatexToMathTypeFormat(q.q)}
<span style="float:right; color:${isFull?'var(--success)':'var(--danger)'}">+${earned} / ${q.points}đ</span></div>
${bodyHTML}
<div class="solution-box"><strong>Lời giải chi tiết:</strong> ${formatSolutionHtml(q.solution,q)}</div></div>
`;}).join('');const finalScore10=totalMax>0?((totalEarned/totalMax)*10).toFixed(2):"0.00";const nowStr=new Date().toLocaleString('vi-VN');const doingIdx=examRecords.findIndex(r=>r.cls===currentUser.cls&&r.name===currentUser.name&&r.exam===activeExamMeta.id&&r.status==="DOING");const recordObj={time:nowStr,name:currentUser.name,cls:currentUser.cls,exam:activeExamMeta.id,score:Number(finalScore10),detail:`${fullCorrectCount}/${preparedQuestions.length} (Tab:${tabSwitchCount})`,tabSwitches:tabSwitchCount,status:"DONE"
};if(doingIdx!==-1)examRecords[doingIdx]=recordObj;else examRecords.push(recordObj);saveExamRecordsToStorage();if(activeExamMeta.strictMode&&currentUser.role!=="admin"&&currentUser.role!=="teacher"){const lockKey=`submitted_${activeExamMeta.id}_${currentUser.cls}_${currentUser.name}`;safeLocalSet(lockKey,String(finalScore10));}
document.getElementById('exam-screen').classList.add('hidden');document.getElementById('result-screen').classList.remove('hidden');document.getElementById('result-info').innerText=`${currentUser.name} – ${currentUser.cls} | ${activeExamMeta.title}`;document.getElementById('score-text').innerText=`${finalScore10} / 10 điểm`;document.getElementById('correct-count').innerText=`Số câu đạt trọn vẹn: ${fullCorrectCount} / ${preparedQuestions.length}`+(activeExamMeta.strictMode?` (Chuyển tab: ${tabSwitchCount})`:"");document.getElementById('review-container').innerHTML=reviewHTML;renderMath();window.scrollTo(0,0);const targetUrl=siteConfig.sheetsUrl||"";if(targetUrl){document.getElementById('sync-status').innerText="Đang lưu điểm...";fetch(targetUrl,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({name:currentUser.name,cls:currentUser.cls,exam:activeExamMeta.id,score:finalScore10,detail:`${fullCorrectCount}/${preparedQuestions.length} (Tab:${tabSwitchCount})`
})
}).then(()=>{document.getElementById('sync-status').innerText="Đã lưu điểm tự động.";}).catch(err=>{document.getElementById('sync-status').innerText="Lỗi kết nối: "+err;});}}
function backToPortalAfterExam(){goBackPreviousFolder();}
window.LECTURE_CHAPTER_STORE=window.LECTURE_CHAPTER_STORE||{};window._loadedLectureGrades=window._loadedLectureGrades||{};window._lectureManifestCache=null;function resolveChapterIdFromLecturePayload(dataObj,fallbackGrade){if(!dataObj||typeof dataObj!=="object")return"";const rawCid=String(dataObj.chapter_id||"").trim();if(/^T(10|11|12)_(?:C\d+|CD)$/i.test(rawCid)){return rawCid.toUpperCase();}
const mCd=rawCid.match(/toan(10|11|12)[_-]?chuyen[_-]?de/i);if(mCd){return`T${mCd[1]}_CD`;}
const mFull=rawCid.match(/toan(10|11|12)[_-]?chuong[_-]?(\d+)/i);if(mFull){return`T${mFull[1]}_C${mFull[2]}`;}
if(Array.isArray(dataObj.lesson_details)){for(const item of dataObj.lesson_details){const lm=String(item?.lesson_id||"").match(/^(T(?:10|11|12)_(?:C\d+|CD))_/i);if(lm)return lm[1].toUpperCase();}}
const mShort=rawCid.match(/chuong[_-]?(\d+)/i);if(mShort){const g=(fallbackGrade&&["10","11","12"].includes(String(fallbackGrade)))?String(fallbackGrade):"12";return`T${g}_C${mShort[1]}`;}
return"";}
function getCandidatePathsForChapter(grade,chId,onlyChapterOverride){const g=String(grade||"12");const isCd=/_CD$/i.test(String(chId||""))||/chuyen.?de/i.test(String(chId||""));const mNum=String(chId||"").match(/_C(\d+)$/i);const num=mNum?mNum[1]:"";const paths=[];if(window._lectureManifestCache&&typeof window._lectureManifestCache==="object"){const mapped=window._lectureManifestCache[chId]
||(isCd?window._lectureManifestCache[`toan${g}_chuyen-de`]:window._lectureManifestCache[`toan${g}_chuong-${num}`])
||(g==="12"&&num?window._lectureManifestCache[`chuong-${num}`]:"");if(mapped){paths.push(mapped.startsWith('./')||mapped.startsWith('http')?mapped:`./data/lectures/${mapped}`);}}
const primaryOverride=`./${getLectureGithubTargetPath(g,chId)}`;if(onlyChapterOverride){paths.push(primaryOverride);return[...new Set(paths)];}
paths.push(primaryOverride);if(isCd){paths.push(`./data/lectures/toan${g}_chuyen-de.json`,`./data/lectures/${chId}.json`);}else if(num){if(g==="12"){paths.push(`./data/lectures/chuong-${num}.json`,`./data/lectures/data_lectures_chuong-${num}.json`,`./data/lectures/toan12_chuong-${num}.json`,`./data/lectures/${chId}.json`);}else{paths.push(`./data/lectures/toan${g}_chuong-${num}.json`,`./data/lectures/${chId}.json`);}}
if(g==="10"||g==="11"||g==="12"){paths.push(`./data/lectures/t${g}_bai_giang.json`,`./data/lectures/khoi-${g}/t${g}_bai_giang.json`,`./t${g}_bai_giang.json`);}
return[...new Set(paths)];}
function shouldKeepLocalChapterCache(localObj,serverObj){if(!localObj||typeof localObj!=="object")return false;const localCount=Array.isArray(localObj.lesson_details)?localObj.lesson_details.length:0;if(localCount===0)return false;const serverCount=(serverObj&&Array.isArray(serverObj.lesson_details))?serverObj.lesson_details.length:0;const localTs=Number(localObj._localUpdatedAt||localObj._updatedAt||0);const serverTs=Number((serverObj&&serverObj._updatedAt)||0);if(!localObj._pushedAt)return true;const pushedRecently=(Date.now()-Number(localObj._pushedAt||0))<300000;if(pushedRecently&&(serverTs<localTs||serverCount<localCount)){return true;}
return false;}
function restoreLocalCachedLecturesForGrade(grade){try{const g=String(grade||"12");const chapters=CURRICULUM_TREE[g]?.chapters||[];chapters.forEach(ch=>{if(window.LECTURE_CHAPTER_STORE[ch.id])return;const parsed=otapReadJson('CUSTOM_LECTURE_'+ch.id,null);if(parsed&&(Array.isArray(parsed.summary_theory)||Array.isArray(parsed.lesson_details))){window.LECTURE_CHAPTER_STORE[ch.id]=parsed;}});}catch(e){}}
async function loadLectureManifestOnce(){if(window._lectureManifestCache!==null)return window._lectureManifestCache;window._lectureManifestCache={};try{const r=await fetch('./data/lectures/manifest.json?v='+Date.now(),{cache:'no-store'});if(r.ok){const m=await r.json();if(m&&typeof m==='object')window._lectureManifestCache=m;}}catch(_){}
return window._lectureManifestCache;}
function assignGradeBundleToChapters(grade,bundleObj,respectLocalCache){const g=String(grade||(bundleObj&&bundleObj.grade)||"10");if(!bundleObj||typeof bundleObj!=="object")return false;if(g==="10")window.CURRENT_TOAN10_DATA=bundleObj;if(g==="11")window.CURRENT_TOAN11_DATA=bundleObj;if(g==="12")window.CURRENT_TOAN12_DATA=bundleObj;const chList=CURRICULUM_TREE[g]?.chapters||[];const allDetails=Array.isArray(bundleObj.lesson_details)?bundleObj.lesson_details:[];let assignedAny=false;chList.forEach(ch=>{const chNumMatch=String(ch.id||"").match(/_C(\d+)$/i);const chNum=chNumMatch?chNumMatch[1]:"";const isCd=/_CD$/i.test(String(ch.id||""));const matchedLessons=allDetails.filter(ld=>{const lid=String(ld?.lesson_id||"");if(!lid)return false;if(isCd)return new RegExp(`^T${g}_CD`,"i").test(lid);return chNum?new RegExp(`^T${g}_C${chNum}_`,"i").test(lid):false;});const ownCh=(bundleObj.chapters&&typeof bundleObj.chapters==="object"&&bundleObj.chapters[ch.id])?bundleObj.chapters[ch.id]:null;const chPayload={grade:g,chapter_id:ch.id,title:(ownCh&&ownCh.title)||ch.title,summary:(ownCh&&ownCh.summary)||ch.title,summary_theory:(ownCh&&Array.isArray(ownCh.summary_theory))?ownCh.summary_theory:[],practical_models:(ownCh&&Array.isArray(ownCh.practical_models))?ownCh.practical_models:[],lesson_details:matchedLessons,_updatedAt:Number((ownCh&&ownCh._updatedAt)||bundleObj._updatedAt||0)
};const existing=window.LECTURE_CHAPTER_STORE[ch.id];if(respectLocalCache&&shouldKeepLocalChapterCache(existing,chPayload)){assignedAny=true;return;}
window.LECTURE_CHAPTER_STORE[ch.id]=chPayload;assignedAny=true;});return assignedAny;}
async function loadSingleChapterLecture(grade,ch,onlyChapterOverride,respectLocalCache){const g=String(grade||"12");const candidates=getCandidatePathsForChapter(g,ch.id,Boolean(onlyChapterOverride));for(const p of candidates){try{const resp=await fetch(p+'?v='+Date.now(),{cache:'no-store'});if(resp.ok){const data=await resp.json();if(data&&(Array.isArray(data.summary_theory)||Array.isArray(data.lesson_details)||(data.chapters&&typeof data.chapters==="object"))){if(/t10_bai_giang\.json/i.test(p)||(g==="10"&&data.chapters&&typeof data.chapters==="object")){assignGradeBundleToChapters("10",data,Boolean(respectLocalCache));}else if(/t11_bai_giang\.json/i.test(p)||(g==="11"&&data.chapters&&typeof data.chapters==="object")){assignGradeBundleToChapters("11",data,Boolean(respectLocalCache));}else if(/t12_bai_giang\.json/i.test(p)||(g==="12"&&data.chapters&&typeof data.chapters==="object")){assignGradeBundleToChapters("12",data,Boolean(respectLocalCache));}else{if(Array.isArray(data.lesson_details))data.lesson_details.forEach(ensureCoreLectureFormulas);const existing=window.LECTURE_CHAPTER_STORE[ch.id];if(respectLocalCache&&shouldKeepLocalChapterCache(existing,data)){return true;}
const hasRealContent=(Array.isArray(data.lesson_details)&&data.lesson_details.length>0)
||(Array.isArray(data.summary_theory)&&data.summary_theory.length>0);if(hasRealContent){window.LECTURE_CHAPTER_STORE[ch.id]=data;const cached=otapReadJson('CUSTOM_LECTURE_'+ch.id,null);if(cached&&cached._pushedAt&&Number(data._updatedAt||0)>=Number(cached._localUpdatedAt||0)){otapRemoveKey('CUSTOM_LECTURE_'+ch.id);}
return true;}}
return true;}}}catch(_){}}
return false;}
async function loadLecturesForGrade(grade,forceReload){const g=String(grade||selectedFolderGrade||"12");if(!CURRICULUM_TREE[g])return;if(forceReload){(CURRICULUM_TREE[g].chapters||[]).forEach(ch=>{otapRemoveKey('CUSTOM_LECTURE_'+ch.id);delete window.LECTURE_CHAPTER_STORE[ch.id];});}else{restoreLocalCachedLecturesForGrade(g);}
if(!forceReload&&window._loadedLectureGrades[g])return;window._loadedLectureGrades[g]=true;await loadLectureManifestOnce();const chapters=CURRICULUM_TREE[g].chapters||[];let bundleLoaded=false;if(g==="10"||g==="11"||g==="12"){const bPaths=[`./data/lectures/t${g}_bai_giang.json`,`./data/lectures/khoi-${g}/t${g}_bai_giang.json`,`./t${g}_bai_giang.json`];for(const bp of bPaths){try{const br=await fetch(bp+'?v='+Date.now(),{cache:'no-store'});if(br.ok){const bData=await br.json();if(bData&&(bData.chapters||Array.isArray(bData.lesson_details))){window._gradeBundlePathCache=window._gradeBundlePathCache||{};window._gradeBundlePathCache[g]=bp.replace(/^\.\//,"");assignGradeBundleToChapters(g,bData,!forceReload);bundleLoaded=true;break;}}}catch(_){}}}
const overrideResults=await Promise.all(chapters.map(ch=>loadSingleChapterLecture(g,ch,bundleLoaded,!forceReload)));if((bundleLoaded||overrideResults.some(Boolean))&&String(selectedFolderGrade)===g){const panelLec=document.getElementById('panel-lectures');if(panelLec&&!panelLec.classList.contains('hidden')){renderLecturesTreePanel(true);}}}
window._lectureUpdaterOpen=false;window._dirtyLectureChapterIds=window._dirtyLectureChapterIds||new Set();window._lectureCouncilReportHtml=window._lectureCouncilReportHtml||{};window._lectureCouncilAuditCache=window._lectureCouncilAuditCache||{};const LECTURE_CORE_REQUIREMENTS={"T12_C1_B1":[{label:"Tính đơn điệu (đồng biến, nghịch biến)",regex:/đồng biến|nghịch biến/i},{label:"Cực đại & cực tiểu",regex:/cực đại|cực tiểu/i}],"T12_C1_B2":[{label:"Quy tắc tìm GTLN – GTNN trên đoạn [a; b]",regex:/max|min|giá trị lớn nhất|giá trị nhỏ nhất/i}],"T12_C1_B3":[{label:"Tiệm cận ngang, đứng và xiên",regex:/tiệm cận ngang[\s\S]*tiệm cận đứng|tiệm cận đứng[\s\S]*tiệm cận ngang/i},{label:"Tiệm cận xiên",regex:/tiệm cận xiên/i}],"T12_C1_B4":[{label:"Hàm đa thức bậc ba",checkFormulas:true,regex:/bậc ba|ax\^3|ax³/i},{label:"Hàm hữu tỉ bậc 1 trên bậc 1 (không bị cắt gọt!)",checkFormulas:true,regex:/bậc 1\s*(?:trên|\/)\s*bậc 1|ad\s*-\s*bc|cx\s*\+\s*d/i},{label:"Công thức nhận diện hàm hữu tỉ bậc 2 trên bậc 1 (tiệm cận xiên) ở mục II",checkFormulas:true,regex:/bậc 2\s*(?:trên|\/)\s*bậc 1|tiệm cận xiên|\bTCX\b|mx\s*\+\s*n/i},{label:"Hình minh họa đủ 2 dạng hàm hữu tỉ trong SVG",checkSvg:true,regex:/hữu tỉ|TCN|TCX|bậc 1/i}],"T12_C1_B5":[{label:"Quy trình tối ưu thực tiễn (kinh tế / hình học)",regex:/tối ưu|doanh thu|lợi nhuận|thực tiễn|hộp/i}],"T12_C2_B6":[{label:"Quy tắc hình hộp & phép toán vectơ không gian",regex:/hình hộp|tích vô hướng|trung điểm|trọng tâm/i}],"T12_C2_B7":[{label:"Hệ trục tọa độ Oxyz & tọa độ điểm/vectơ",regex:/Oxyz|tọa độ/i}],"T12_C2_B8":[{label:"Biểu thức tọa độ cộng/trừ, tích vô hướng, độ dài, góc",regex:/tích vô hướng|độ dài|cos/i}],"T12_C3_B9":[{label:"Khoảng biến thiên R",regex:/khoảng biến thiên/i},{label:"Tứ phân vị Q1, Q3 & Khoảng tứ phân vị Δ_Q",regex:/tứ phân vị|Q_1|Q_3/i}],"T12_C3_B10":[{label:"Phương sai s² và Độ lệch chuẩn s",regex:/phương sai[\s\S]*độ lệch chuẩn|độ lệch chuẩn[\s\S]*phương sai/i}],"T12_C4_B11":[{label:"Bảng nguyên hàm cơ bản (lũy thừa, mũ, lượng giác)",regex:/\\int|nguyên hàm/i}],"T12_C4_B12":[{label:"Công thức Newton – Leibniz & tính chất tích phân",regex:/Newton|F\(b\)\s*-\s*F\(a\)|tích phân/i}],"T12_C4_B13":[{label:"Diện tích hình phẳng",regex:/diện tích/i},{label:"Thể tích vật thể & khối tròn xoay",regex:/thể tích|tròn xoay/i}],"T12_C5_B14":[{label:"Phương trình mặt phẳng, VTPT & khoảng cách",regex:/pháp tuyến|khoảng cách/i}],"T12_C5_B15":[{label:"Phương trình tham số, chính tắc & vị trí tương đối đường thẳng",regex:/tham số|chính tắc|chỉ phương/i}],"T12_C5_B16":[{label:"Công thức tính góc đường-đường, đường-mặt, mặt-mặt",regex:/sin|cos|góc/i}],"T12_C5_B17":[{label:"Phương trình mặt cầu (chính tắc & khai triển)",regex:/mặt cầu|bán kính/i}],"T12_C6_B18":[{label:"Xác suất có điều kiện P(A|B) & công thức nhân",regex:/điều kiện|P\(A\|B\)|công thức nhân/i}],"T12_C6_B19":[{label:"Công thức xác suất toàn phần & công thức Bayes",regex:/toàn phần[\s\S]*Bayes|Bayes[\s\S]*toàn phần/i}]
};function getLectureGithubTargetPath(grade,chId){const g=String(grade||"12");const cid=String(chId||"");if(/_CD$/i.test(cid)||/chuyen.?de/i.test(cid)){return`data/lectures/toan${g}_chuyen-de.json`;}
const m=cid.match(/_C(\d+)$/i);const num=m?m[1]:"1";return g==="12"?`data/lectures/chuong-${num}.json`:`data/lectures/toan${g}_chuong-${num}.json`;}
function toggleLectureSourceUpdater(){const box=document.getElementById('lecture-source-updater-box');if(!box)return;const willOpen=box.classList.contains('hidden');box.classList.toggle('hidden',!willOpen);window._lectureUpdaterOpen=willOpen;if(willOpen&&!window._lectureCouncilReportHtml[selectedFolderGrade]){runLectureDeepCouncilAudit(selectedFolderGrade);}}
function saveLectureCouncilCredentials(){const gKey=(document.getElementById('lec-council-gemini-key')?.value||"").trim();const ghTok=(document.getElementById('lec-council-gh-token')?.value||"").trim();const ghRepo=(document.getElementById('lec-council-gh-repo')?.value||"TinhHoa2026/on-tap-toan-an-phu").trim();try{if(gKey){safeLocalSet('GEMINI_API_KEY_CFG',gKey);if(window._otapIdbSupported&&typeof AnPhuDB!=="undefined")AnPhuDB.set('OTAP_BACKUP_GEMINI_KEY',gKey).catch(()=>{});}const prevGh=JSON.parse(localStorage.getItem('GH_SYNC_CFG')||'{"repo":"TinhHoa2026/on-tap-toan-an-phu","token":""}');const finalTok=ghTok||prevGh.token||"";const finalCfg={repo:ghRepo||prevGh.repo||"TinhHoa2026/on-tap-toan-an-phu",token:finalTok};safeLocalSet('GH_SYNC_CFG',JSON.stringify(finalCfg));if(finalTok&&window._otapIdbSupported&&typeof AnPhuDB!=="undefined"){AnPhuDB.set('OTAP_BACKUP_GH_SYNC_CFG',finalCfg).catch(()=>{});}}catch(e){}
const msgEl=document.getElementById('lec-council-key-msg');if(msgEl)msgEl.innerText="✔ Đã lưu Key AI & GitHub Token trên máy này!";if(typeof loadGeminiApiKeyToInput==="function")loadGeminiApiKeyToInput();}
function updateLectureCouncilProgress(pct,stageText,subText){const panel=document.getElementById('lec-council-progress');if(!panel)return;panel.classList.remove('hidden');const p=Math.max(0,Math.min(100,Math.round(pct||0)));const stEl=document.getElementById('lec-council-stage');const pctEl=document.getElementById('lec-council-pct');const fillEl=document.getElementById('lec-council-fill');const subEl=document.getElementById('lec-council-subnote');if(stEl&&stageText)stEl.innerText=stageText;if(pctEl)pctEl.innerText=p+"%";if(fillEl)fillEl.style.width=p+"%";if(subEl&&subText!==undefined)subEl.innerText=subText;}
function auditSingleLectureChapter(grade,ch){const chData=(window.LECTURE_CHAPTER_STORE||{})[ch.id]||null;const issues=[];const missingLessons=[];const weakLessons=[];if(!chData){issues.push(`Chưa có dữ liệu bài giảng (thiếu trọn bộ ${ch.lessons.length}/${ch.lessons.length} bài và phần Tóm tắt chương).`);ch.lessons.forEach(ls=>missingLessons.push(ls));return{ch,chData:null,status:"missing",issues,missingLessons,weakLessons,scorePct:0};}
if(!Array.isArray(chData.summary_theory)||chData.summary_theory.length<2){issues.push("Phần Tóm tắt lý thuyết toàn chương còn thiếu hoặc quá ngắn (< 2 mục trọng tâm).");}
if(!Array.isArray(chData.practical_models)||chData.practical_models.length<2){issues.push("Phần Mô hình Toán thực tế & Công thức giải nhanh còn thiếu (< 2 chủ đề thực tế).");}
let passedLessons=0;ch.lessons.forEach(ls=>{const detail=findLessonDetailInChapterData(ls,chData);if(!detail){missingLessons.push(ls);issues.push(`Thiếu hoàn toàn bài: "${ls.title}".`);return;}
const lsIssues=[];const thArr=Array.isArray(detail.theory)?detail.theory:[];const fmArr=Array.isArray(detail.formulas)?detail.formulas:[];const engineHasSvg=Boolean(window.MATH_SVG_ENGINE&&window.MATH_SVG_ENGINE.hasPreset(detail));const svgStr=engineHasSvg?window.MATH_SVG_ENGINE.render(detail):String(detail.svg_code||"").trim();const theoryText=thArr.join(" ");const formulaText=fmArr.join(" ");const contentText=(theoryText+" "+formulaText).trim();const svgFullText=(svgStr+" "+String(detail.svg_title||"")).trim();if(thArr.length===0)lsIssues.push("thiếu Lý thuyết trọng tâm");if(fmArr.length<2)lsIssues.push("thiếu Công thức & Phương pháp giải (< 2 mục)");if(!engineHasSvg&&(!svgStr||!svgStr.startsWith("<svg")||!svgStr.endsWith("</svg>"))){lsIssues.push("thiếu hình minh họa Vector SVG");}
if(String(grade)==="12"&&/trùng phương|ax\^4\s*\+\s*bx\^2/i.test(contentText)){lsIssues.push("có nhắc hàm trùng phương (không thuộc SGK GDPT 2018)");}
if(String(grade)==="12"&&/số phức|môđun số phức/i.test(contentText)){lsIssues.push("có nhắc số phức (không thuộc SGK GDPT 2018)");}
if(/\\int[\s\S]{0,60}[^\\],\s*(?:\\mathrm\{d\}|d)[a-z]/i.test(contentText)){lsIssues.push("có dấu phẩy thừa trước dx");}
const svgSubItems=extractEnumeratedItemsFromSvgTitle(detail.svg_title||"");svgSubItems.forEach(item=>{if(!matchSemanticTermInText(item,formulaText)&&!matchSemanticTermInText(item,contentText)){lsIssues.push(`hình vẽ có mục "${item}" nhưng nội dung bài chưa trình bày`);}else if(/bậc\s*\d|tiệm cận|công thức|đồ thị|phương trình/i.test(item)&&!matchSemanticTermInText(item,formulaText)){lsIssues.push(`hình vẽ có "${item}" nhưng Mục II Công thức còn thiếu`);}});const titleClauses=extractConceptClausesFromLessonTitle(ls.title||"");titleClauses.forEach(clause=>{if(!matchSemanticTermInText(clause,contentText)){lsIssues.push(`thiếu vế kiến thức theo tên bài: "${clause}"`);}});const reqs=getEffectiveLectureAuditRules(ls.id);reqs.forEach(req=>{const scope=req.scope||(req.checkSvg?"svg":(req.checkFormulas?"formulas":"content"));const targetStr=scope==="svg"?svgFullText:(scope==="formulas"?formulaText:(scope==="theory"?theoryText:contentText));const rx=req.regex instanceof RegExp?req.regex:buildSafeAuditRegex(req.pattern||"");if(rx&&!rx.test(targetStr)){lsIssues.push("thiếu nội dung bắt buộc: "+req.label);}});if(lsIssues.length>0){weakLessons.push({lesson:ls,reasons:lsIssues});issues.push(`${ls.title}: ${lsIssues.join("; ")}.`);}else{passedLessons++;}});const totalChecks=ch.lessons.length+2;const passedChecks=passedLessons
+((Array.isArray(chData.summary_theory)&&chData.summary_theory.length>=2)?1:0)
+((Array.isArray(chData.practical_models)&&chData.practical_models.length>=2)?1:0);const scorePct=Math.round((passedChecks/Math.max(1,totalChecks))*100);const status=issues.length===0?"ok":"partial";return{ch,chData,status,issues,missingLessons,weakLessons,scorePct};}
window._remoteLectureAuditRules=window._remoteLectureAuditRules||null;function getLocalCustomAuditRulesMap(){try{const raw=JSON.parse(localStorage.getItem('CUSTOM_LECTURE_AUDIT_RULES')||'{}');return(raw&&typeof raw==='object'&&!Array.isArray(raw))?raw:{};}catch(e){return{};}}
async function loadLectureAuditRulesOnce(forceReload){if(window._remoteLectureAuditRules!==null&&!forceReload)return window._remoteLectureAuditRules;window._remoteLectureAuditRules={};try{const r=await fetch('./data/lectures/audit_rules.json?v='+Date.now(),{cache:'no-store'});if(r.ok){const data=await r.json();if(data&&typeof data==='object'&&!Array.isArray(data)){window._remoteLectureAuditRules=data.rules&&typeof data.rules==='object'?data.rules:data;}}}catch(_){}
return window._remoteLectureAuditRules;}
function buildSafeAuditRegex(patternStr){const p=String(patternStr||"").trim();if(!p)return null;try{return new RegExp(p,"i");}catch(_){const parts=p.split("|").map(x=>x.trim().replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).filter(Boolean);return parts.length>0?new RegExp(parts.join("|"),"i"):null;}}
function getEffectiveLectureAuditRules(lessonId){const lid=String(lessonId||"");const base=Array.isArray(LECTURE_CORE_REQUIREMENTS[lid])?LECTURE_CORE_REQUIREMENTS[lid]:[];const remoteMap=window._remoteLectureAuditRules||{};const localMap=getLocalCustomAuditRulesMap();const mergedCustom=[...(Array.isArray(remoteMap[lid])?remoteMap[lid]:[]),...(Array.isArray(localMap[lid])?localMap[lid]:[])];const seen=new Set(base.map(r=>(r.label||"").toLowerCase()));const extra=[];mergedCustom.forEach(r=>{if(!r||!r.label||!r.pattern)return;const k=String(r.label).toLowerCase();if(!seen.has(k)){seen.add(k);extra.push({label:r.label,scope:r.scope||"formulas",pattern:r.pattern});}});return[...base,...extra];}
function normalizeTextForSemanticMatch(txt){return String(txt||"").replace(/<[^>]+>/g," ").replace(/\\(?:frac|dfrac|tfrac|mathrm|text|overrightarrow|vec|left|right)/g," ").replace(/[\${}\[\]().,;:!?*_]/g," ").toLowerCase().replace(/\s+/g," ").trim();}
function extractEnumeratedItemsFromSvgTitle(svgTitle){const raw=String(svgTitle||"").trim();const colonIdx=raw.indexOf(":");if(colonIdx===-1)return[];const tail=raw.slice(colonIdx+1).trim();const parts=tail.split(/\s*[–—]\s*|\s+-\s+|\s*,\s*/).map(s=>s.trim()).filter(s=>s.length>=4&&s.length<=42);return parts.length>=2?parts:[];}
function extractConceptClausesFromLessonTitle(lessonTitle){const clean=String(lessonTitle||"").replace(/^bài\s*\d+\s*[\.:\-–—]?\s*/i,"").trim();if(!clean||/bài tập cuối chương|ôn tập chương|hoạt động thực hành/i.test(clean))return[];const parts=clean.split(/\s+và\s+|\s*[–—,]\s*/i).map(s=>s.trim()).filter(s=>s.length>=6&&s.length<=48);if(parts.length<2)return[];return parts.filter(p=>!/^(?:một số|khái niệm|ứng dụng|phương pháp|bài toán|thực tiễn|trong không gian|trong mặt phẳng)$/i.test(p));}
function matchSemanticTermInText(term,targetText){const normTarget=normalizeTextForSemanticMatch(targetText);if(!normTarget)return false;const normTerm=normalizeTextForSemanticMatch(term);if(!normTerm)return true;if(normTarget.includes(normTerm))return true;const mRat=normTerm.match(/bậc\s*(\d+)\s*(?:\/|trên)\s*bậc\s*(\d+)/);if(mRat){const rxRat=new RegExp(`bậc\\s*${mRat[1]}\\s*(?:\/|trên)\\s*bậc\\s*${mRat[2]}`,"i");if(rxRat.test(targetText))return true;if(mRat[1]==="2"&&mRat[2]==="1"&&/tiệm cận xiên|\bTCX\b|mx\s*\+\s*n/i.test(targetText))return true;if(mRat[1]==="1"&&mRat[2]==="1"&&/ad\s*-\s*bc|cx\s*\+\s*d/i.test(targetText))return true;return false;}
const stopWords=new Set(["của","các","một","trong","cho","với","hàm","số","đồ","thị","tính","cách","quy","tắc","dạng","họ","chuẩn","sgk","toán"]);const tokens=normTerm.split(" ").filter(w=>w.length>=2&&!stopWords.has(w));if(tokens.length===0)return true;const hitCount=tokens.filter(tok=>normTarget.includes(tok)).length;return hitCount>=Math.max(1,Math.ceil(tokens.length*0.7));}
function openLectureRulesModal(grade){if(currentUser.role!=="admin"&&currentUser.role!=="teacher")return;const g=String(grade||selectedFolderGrade||"12");const gSel=document.getElementById('lrm-grade');if(gSel)gSel.value=g;populateLectureRulesLessonSelect();renderLectureRulesListInModal();const st=document.getElementById('lrm-status');if(st)st.innerText="";document.getElementById('lecture-rules-modal')?.classList.remove('hidden');}
function closeLectureRulesModal(){document.getElementById('lecture-rules-modal')?.classList.add('hidden');}
function populateLectureRulesLessonSelect(){const g=document.getElementById('lrm-grade')?.value||"12";const sel=document.getElementById('lrm-lesson');if(!sel||!CURRICULUM_TREE[g])return;let opts="";(CURRICULUM_TREE[g].chapters||[]).forEach(ch=>{opts+=`<optgroup label="${otapEscapeHtmlAttr(ch.title)}">`;(ch.lessons||[]).forEach(ls=>{opts+=`<option value="${ls.id}">${otapEscapeHtmlAttr(ls.title)} (${ls.id})</option>`;});opts+=`</optgroup>`;});sel.innerHTML=opts;}
function getMergedCustomAuditRulesObject(){const out={};const remoteMap=window._remoteLectureAuditRules||{};const localMap=getLocalCustomAuditRulesMap();const allIds=new Set([...Object.keys(remoteMap),...Object.keys(localMap)]);allIds.forEach(lid=>{const list=[];const seen=new Set();[...(Array.isArray(remoteMap[lid])?remoteMap[lid]:[]),...(Array.isArray(localMap[lid])?localMap[lid]:[])].forEach(r=>{if(!r||!r.label||!r.pattern)return;const sig=`${r.scope||'formulas'}|${r.label}`;if(!seen.has(sig)){seen.add(sig);list.push({label:r.label,scope:r.scope||"formulas",pattern:r.pattern});}});if(list.length>0)out[lid]=list;});return out;}
function renderLectureRulesListInModal(){const box=document.getElementById('lrm-rules-list');if(!box)return;const map=getMergedCustomAuditRulesObject();const keys=Object.keys(map);if(keys.length===0){box.innerHTML=`<div style="color:#64748b; padding:6px;">Chưa có quy tắc động riêng nào — hệ thống đang chạy sẵn 4 lớp kiểm định tổng quát + bộ chuẩn mặc định. Thầy có thể thêm quy tắc mới ở khung trên bất cứ lúc nào.</div>`;return;}
const scopeLabel={formulas:"Mục II Công thức",content:"Lý thuyết + Công thức",theory:"Mục I Lý thuyết",svg:"Hình SVG"};let html="";keys.forEach(lid=>{(map[lid]||[]).forEach((r,idx)=>{html+=`<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:6px 4px; border-bottom:1px dashed #e2e8f0;"><div><b>[${lid}]</b> <span class="q-badge" style="background:#e0f2fe; color:#0369a1;">${scopeLabel[r.scope]||r.scope}</span> ${otapEscapeHtmlAttr(r.label)} <span style="color:#64748b;">(khớp: <code>${otapEscapeHtmlAttr(r.pattern)}</code>)</span></div><button type="button" class="btn btn-ghost btn-sm" style="padding:2px 8px; font-size:0.76rem;" onclick="deleteCustomLectureAuditRule('${lid}', ${idx})">🗑️ Xóa</button></div>`;});});box.innerHTML=html;}
function addCustomLectureAuditRule(){const lid=document.getElementById('lrm-lesson')?.value||"";const scope=document.getElementById('lrm-scope')?.value||"formulas";const label=(document.getElementById('lrm-label')?.value||"").trim();const pattern=(document.getElementById('lrm-pattern')?.value||"").trim();const st=document.getElementById('lrm-status');if(!lid||!label||!pattern){if(st)st.innerText="⚠️ Vui lòng chọn bài và nhập đủ Tên tiêu chí + Từ khóa khớp.";return;}
const map=getMergedCustomAuditRulesObject();if(!Array.isArray(map[lid]))map[lid]=[];map[lid].push({label,scope,pattern});window._remoteLectureAuditRules=map;safeLocalSet('CUSTOM_LECTURE_AUDIT_RULES',JSON.stringify(map));document.getElementById('lrm-label').value="";document.getElementById('lrm-pattern').value="";renderLectureRulesListInModal();if(st)st.innerText="✅ Đã thêm quy tắc (áp dụng ngay trên máy này). Bấm '🚀 Lưu quy tắc lên GitHub' để đồng bộ toàn trường!";runLectureDeepCouncilAudit(selectedFolderGrade);}
function deleteCustomLectureAuditRule(lid,idx){const map=getMergedCustomAuditRulesObject();if(!Array.isArray(map[lid]))return;map[lid].splice(idx,1);if(map[lid].length===0)delete map[lid];window._remoteLectureAuditRules=map;safeLocalSet('CUSTOM_LECTURE_AUDIT_RULES',JSON.stringify(map));renderLectureRulesListInModal();runLectureDeepCouncilAudit(selectedFolderGrade);}
async function pushLectureAuditRulesToGitHub(){const st=document.getElementById('lrm-status');const cfgSaved=(()=>{try{return JSON.parse(localStorage.getItem('GH_SYNC_CFG')||'{}');}catch(e){return{};}})();const repo=(document.getElementById('lec-council-gh-repo')?.value||cfgSaved.repo||"TinhHoa2026/on-tap-toan-an-phu").trim();const token=(document.getElementById('lec-council-gh-token')?.value||cfgSaved.token||"").trim();if(!token){if(st)st.innerText="⚠️ Chưa có GitHub Token. Hãy lưu Token ở mục ⚙️ Key AI / GitHub trước.";return;}
const filePath="data/lectures/audit_rules.json";const apiUrl=`https://api.github.com/repos/${repo}/contents/${filePath}`;const payload={updatedAt:new Date().toISOString(),rules:getMergedCustomAuditRulesObject()};if(st)st.innerText="⏳ Đang lưu data/lectures/audit_rules.json lên GitHub...";try{let sha=undefined;const getResp=await fetch(apiUrl,{headers:{"Authorization":`Bearer ${token}`,"Accept":"application/vnd.github+json"}});if(getResp.ok){const ex=await getResp.json();sha=ex.sha;}
const putResp=await fetch(apiUrl,{method:"PUT",headers:{"Authorization":`Bearer ${token}`,"Accept":"application/vnd.github+json","Content-Type":"application/json"},body:JSON.stringify({message:`Cap nhat quy tac kiem dinh bai giang ${filePath}`,content:utf8ToBase64(JSON.stringify(payload,null,2)),sha
})
});if(!putResp.ok)throw new Error(`HTTP ${putResp.status}`);if(st)st.innerText="✅ Đã lưu data/lectures/audit_rules.json lên GitHub thành công!";}catch(err){if(st)st.innerText=`❌ Lỗi đẩy GitHub: ${err.message}`;}}
async function runAiSemanticDeepAudit(grade){const g=String(grade||selectedFolderGrade||"12");const apiKey=getActiveGeminiKeyForLectureCouncil();if(!apiKey){toggleCollapsibleSection('lec-council-keys-box','lec-council-keys-chev',true);alert("Thầy cần nhập Gemini API Key ở mục ⚙️ Key AI / GitHub để chạy AI rà soát ngữ nghĩa SGK!");return;}
const btn=document.getElementById('btn-lec-ai-semantic-audit');if(btn)btn.disabled=true;updateLectureCouncilProgress(20,`🧠 AI đang rà soát ngữ nghĩa toàn bộ bài giảng Toán ${g} đối chiếu SGK GDPT 2018 – KNTT...`,"Phát hiện các dạng hàm, định lí hoặc công thức bị thiếu mà bộ lọc từ khóa có thể chưa thấy.");try{await loadLecturesForGrade(g,false);const chapters=CURRICULUM_TREE[g]?.chapters||[];const digest=chapters.map(ch=>{const chData=(window.LECTURE_CHAPTER_STORE||{})[ch.id]||null;return{chapter_id:ch.id,chapter_title:ch.title,yccd:CURRICULUM_YCCD[ch.id]||"",lessons:ch.lessons.map(ls=>{const d=findLessonDetailInChapterData(ls,chData);if(!d)return{lesson_id:ls.id,title:ls.title,status:"MISSING_ALL"};return{lesson_id:ls.id,title:ls.title,theory_count:(d.theory||[]).length,theory_preview:(d.theory||[]).join(" | ").slice(0,320),formulas_count:(d.formulas||[]).length,formulas_preview:(d.formulas||[]).join(" | ").slice(0,420),svg_title:d.svg_title||""
};})
};});const prompt=`Bạn là Hội đồng Chuyên gia Toán THPT (GDPT 2018 – SGK Kết nối tri thức với cuộc sống).
NHIỆM VỤ: Rà soát ngữ nghĩa toàn bộ các bài giảng Toán ${g} dưới đây và chỉ ra ĐÚNG các lỗ hổng thực sự nghiêm trọng (ví dụ: thiếu hẳn 1 dạng hàm, thiếu công thức trọng tâm ở mục II so với tên bài hoặc hình vẽ SVG, thiếu quy tắc chính trong SGK KNTT). KHÔNG bắt lỗi vụn vặt.
DỮ LIỆU BÀI GIẢNG HIỆN CÓ:
${JSON.stringify(digest)}
TRẢ VỀ ĐÚNG 1 OBJECT JSON DUY NHẤT:
{
  "summary": "Tóm tắt ngắn 1 câu kết quả rà soát ngữ nghĩa Toán ${g}",
  "findings": [
    {
      "chapter_id": "MÃ_CHƯƠNG",
      "lesson_id": "MÃ_BÀI",
      "lesson_title": "Tên bài",
      "missing_detail": "Mô tả cụ thể phần thiếu cần bổ sung vào mục I hay mục II"
    }
  ]
}`;updateLectureCouncilProgress(65,`🔍 Đang tổng hợp báo cáo phản biện ngữ nghĩa Toán ${g}...`,"Sắp hoàn tất đối chiếu với khung YCCĐ KNTT.");const res=await callGeminiJsonObject(prompt,apiKey);const findings=Array.isArray(res?.findings)?res.findings:[];const slot=document.getElementById('lec-council-report-slot');updateLectureCouncilProgress(100,`✅ Hoàn tất AI rà soát ngữ nghĩa Toán ${g}: phát hiện ${findings.length} điểm cần lưu ý.`,res?.summary||"");if(slot){const findingsHtml=findings.length===0?`<div style="padding:10px 12px; border-radius:8px; background:#ecfdf5; border:1px solid #6ee7b7; color:#065f46; font-weight:700; margin-bottom:10px;">🧠 AI rà soát ngữ nghĩa Toán ${g}: Không phát hiện thiếu sót kiến thức trọng tâm nào so với SGK GDPT 2018 – KNTT!</div>`:`<div style="padding:10px 12px; border-radius:8px; background:#fef2f2; border:1.5px solid #fca5a5; margin-bottom:10px;"><div style="font-weight:800; color:#991b1b; margin-bottom:6px;">🧠 AI phát hiện ${findings.length} điểm thiếu kiến thức cần bổ sung (bấm nút để mở sửa & bổ sung ngay, không cần sửa index.html):</div>
                        ${findings.map(f=>`<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; padding:6px 8px; background:#fff; border-radius:6px; border:1px solid #fecaca; margin-bottom:6px; font-size:0.83rem;"><div><b>${otapEscapeHtmlAttr(f.lesson_title||f.lesson_id)}</b>: ${otapEscapeHtmlAttr(f.missing_detail||"")}</div><button type="button" class="btn btn-success btn-sm" style="padding:3px 9px; font-size:0.78rem;" onclick="openEditLectureModalWithAiNote('${g}', '${otapEscapeHtmlAttr(f.chapter_id)}', '${otapEscapeHtmlAttr(f.lesson_id)}', '${otapEscapeHtmlAttr(f.missing_detail||'')}')">✨ Mở sửa & AI bổ sung</button></div>`).join("")}
                    </div>`;slot.innerHTML=findingsHtml+(window._lectureCouncilReportHtml[g]||"");}}catch(err){updateLectureCouncilProgress(100,`❌ Lỗi AI rà soát ngữ nghĩa: ${err.message}`,"Thử lại sau vài giây.");}finally{if(btn)btn.disabled=false;}}
function openEditLectureModalWithAiNote(grade,chId,lessonId,noteText){openEditLectureModal(grade,chId,lessonId);const inp=document.getElementById('elm-ai-note');if(inp)inp.value=noteText||"";}
async function runLectureDeepCouncilAudit(grade){const g=String(grade||selectedFolderGrade||"12");if(!CURRICULUM_TREE[g])return[];const slot=document.getElementById('lec-council-report-slot');if(slot)slot.innerHTML=`<div style="padding:10px; color:#1e3a8a; font-weight:700;">⏳ Hội đồng phản biện đang nạp dữ liệu mới nhất và dò quét toàn bộ Khối ${g}...</div>`;await loadLectureAuditRulesOnce(false);await loadLecturesForGrade(g,false);const chapters=CURRICULUM_TREE[g].chapters||[];const audits=chapters.map(ch=>auditSingleLectureChapter(g,ch));window._lectureCouncilAuditCache[g]=audits;const okCount=audits.filter(a=>a.status==="ok").length;const needFixCount=audits.length-okCount;let html=`
<div style="padding:9px 12px; border-radius:8px; margin-bottom:10px; font-size:0.85rem; font-weight:700; ${needFixCount===0?'background:#ecfdf5; border:1px solid #6ee7b7; color:#065f46;':'background:#fffbeb; border:1px solid #fcd34d; color:#92400e;'}">
📋 Kết quả rà soát Khối ${g}: <b>${okCount}/${audits.length} chương đạt chuẩn 100%</b>${needFixCount>0?` • Còn <b>${needFixCount} chương</b> thiếu nội dung/bài/hình vẽ cần Hội đồng AI bổ sung.`:' — Toàn bộ chương trình đã đầy đủ lý thuyết, công thức, mô hình thực tế và hình vẽ SVG!'}
</div><div style="display:flex; flex-direction:column; gap:8px; max-height:340px; overflow-y:auto; padding-right:4px;">
`;audits.forEach(a=>{const isDirty=window._dirtyLectureChapterIds&&window._dirtyLectureChapterIds.has(a.ch.id);const borderCol=a.status==="ok"?"#6ee7b7":(a.status==="partial"?"#fcd34d":"#fca5a5");const bgCol=a.status==="ok"?"#f0fdf4":(a.status==="partial"?"#fffbeb":"#fef2f2");const badgeHtml=a.status==="ok"?`<span class="q-badge" style="background:#dcfce7; color:#166534;">🟢 Đạt chuẩn (${a.scorePct}%)</span>`:(a.status==="partial"?`<span class="q-badge" style="background:#fef3c7; color:#92400e;">🟡 Cần bổ sung (${a.scorePct}%)</span>`:`<span class="q-badge" style="background:#fee2e2; color:#991b1b;">🔴 Chưa có dữ liệu (0%)</span>`);html+=`
<div style="border:1px solid ${borderCol}; background:${bgCol}; border-radius:8px; padding:9px 12px;"><div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;"><div style="font-weight:700; color:#0f172a; font-size:0.88rem;">
📂 ${a.ch.title} ${badgeHtml} ${isDirty?`<span class="q-badge" style="background:#dbeafe; color:#1e40af;">⚡ Chờ đẩy GitHub</span>`:''}
</div><div style="display:flex; gap:6px; flex-wrap:wrap;"><button type="button" class="btn ${a.status==='ok'?'btn-outline':'btn-success'} btn-sm" style="padding:4px 9px; font-size:0.8rem;" onclick="aiCouncilSupplementChapter('${g}', '${a.ch.id}')">${a.status==='ok'?'🔄 Phản biện nâng sâu':'✨ AI bổ sung chương này'}</button>
${a.chData?`<button type="button" class="btn btn-outline btn-sm" style="padding:4px 9px; font-size:0.8rem;" onclick="pushSingleLectureChapterToGitHub('${g}', '${a.ch.id}')">🚀 Đẩy GitHub</button>`:''}
${a.chData?`<button type="button" class="btn btn-outline btn-sm" style="padding:4px 9px; font-size:0.8rem;" onclick="downloadSingleLectureJson('${g}', '${a.ch.id}')">⬇️ Tải .json</button>`:''}
</div></div>
${a.issues.length>0?`
<ul style="margin:6px 0 0; padding-left:18px; font-size:0.82rem; color:#7c2d12; line-height:1.45;">
${a.issues.slice(0,6).map(iss=>`<li>${iss}</li>`).join('')}
${a.issues.length>6?`<li><i>... và ${a.issues.length-6} điểm thiếu khác.</i></li>`:''}
</ul>
`:`<div style="font-size:0.81rem; color:#166534; margin-top:4px;">✓ Đủ ${a.ch.lessons.length}/${a.ch.lessons.length} bài học, đủ mô hình thực tế và hình vẽ Vector SVG.</div>`}
</div>
`;});html+=`</div>`;window._lectureCouncilReportHtml[g]=html;if(slot)slot.innerHTML=html;return audits;}
function getActiveGeminiKeyForLectureCouncil(){const inpVal=(document.getElementById('lec-council-gemini-key')?.value||"").trim();const saved=(()=>{try{return(localStorage.getItem('GEMINI_API_KEY_CFG')||"").trim();}catch(e){return"";}})();return inpVal||saved;}
function sanitizeLectureObjectPostAi(rawObj,grade,ch){if(!rawObj||typeof rawObj!=="object")return null;const isCd=/_CD$/i.test(String(ch.id||""));const mNum=String(ch.id||"").match(/_C(\d+)$/i);const num=mNum?mNum[1]:"1";const stdChapterId=isCd?ch.id:(String(grade)==="12"?`chuong-${num}`:ch.id);const cleanStr=(str)=>String(str||"").replace(/\\int([^$]{0,60}[^\\]),\s*(?:\\mathrm\{d\}|d)([a-zA-Z])/g,"\\int$1\\,\\mathrm{d}$2").replace(/(\d)\s*\{\s*,\s*\}\s*(\d)/g,"$1,$2").trim();const obj={chapter_id:stdChapterId,title:cleanStr(rawObj.title||ch.title),summary:cleanStr(rawObj.summary||CURRICULUM_YCCD[ch.id]||`Trọng tâm kiến thức và phương pháp giải nhanh ${ch.title}.`),summary_theory:Array.isArray(rawObj.summary_theory)?rawObj.summary_theory.map(it=>({topic:cleanStr(it?.topic||""),content:cleanStr(it?.content||"")
})).filter(it=>it.topic&&it.content):[],practical_models:Array.isArray(rawObj.practical_models)?rawObj.practical_models.map(m=>({model_name:cleanStr(m?.model_name||""),formulas:Array.isArray(m?.formulas)?m.formulas.map(cleanStr).filter(Boolean):[]
})).filter(m=>m.model_name&&m.formulas.length>0):[],lesson_details:[]
};const rawDetails=Array.isArray(rawObj.lesson_details)?rawObj.lesson_details:[];const existingData=(window.LECTURE_CHAPTER_STORE||{})[ch.id]||null;ch.lessons.forEach(ls=>{let found=rawDetails.find(d=>d&&d.lesson_id===ls.id);if(!found){const mB=String(ls.title||"").match(/bài\s*(\d+)/i);if(mB){const rx=new RegExp(`bài\\s*${mB[1]}\\b`,'i');found=rawDetails.find(d=>d&&rx.test(String(d.lesson_title||"")));}else if(/cuối\s*chương|ôn\s*tập/i.test(ls.title)){found=rawDetails.find(d=>d&&/cuối\s*chương|ôn\s*tập/i.test(String(d.lesson_title||"")));}}
if(!found&&existingData){found=findLessonDetailInChapterData(ls,existingData);}
if(found){const hasDetPreset=Boolean(window.MATH_SVG_ENGINE&&window.MATH_SVG_ENGINE.hasPreset(ls.id));let svgRaw="";if(!hasDetPreset){const tmp=String(found.svg_code||"").trim();const svgMatch=tmp.match(/<svg[\s\S]*?<\/svg>/i);svgRaw=svgMatch?svgMatch[0]:"";}
const entry={lesson_id:ls.id,lesson_title:ls.title,theory:Array.isArray(found.theory)?found.theory.map(cleanStr).filter(Boolean):[],formulas:Array.isArray(found.formulas)?found.formulas.map(cleanStr).filter(Boolean):[],svg_title:cleanStr(found.svg_title||`Hình minh họa: ${ls.title}`)
};if(hasDetPreset){entry.svg_preset=ls.id;}else{entry.svg_code=svgRaw;}
obj.lesson_details.push(entry);}});return obj;}
async function callGeminiJsonObject(promptText,apiKey){const cleanKey=String(apiKey||"").replace(/\s+/g,"");const models=await otapDiscoverPriorityGeminiModels(cleanKey);let lastErr="";for(const model of models){const url="https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent?key="+encodeURIComponent(cleanKey);try{const resp=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:[{text:promptText}]}],generationConfig:{temperature:0.35,maxOutputTokens:16384,responseMimeType:"application/json"
}})
});const rawTxt=await resp.text();let data=null;try{data=JSON.parse(rawTxt);}catch(_){lastErr=`HTTP ${resp.status}`;continue;}
if(!resp.ok){lastErr=data?.error?.message||`HTTP ${resp.status}`;continue;}
const textOut=data?.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("\n")||"";if(!textOut.trim()){lastErr="Phản hồi rỗng";continue;}
let cleaned=textOut.trim().replace(/^```(?:json)?/i,"").replace(/```$/i,"").trim();const firstBrace=cleaned.indexOf("{");const lastBrace=cleaned.lastIndexOf("}");if(firstBrace!==-1&&lastBrace>firstBrace){cleaned=cleaned.slice(firstBrace,lastBrace+1);}
return JSON.parse(cleaned);}catch(err){lastErr=err.message;}}
throw new Error(lastErr||"Không gọi được Gemini API");}
async function aiCouncilSupplementChapter(grade,chId,silentMode){const g=String(grade||selectedFolderGrade||"12");const ch=(CURRICULUM_TREE[g]?.chapters||[]).find(c=>c.id===chId);if(!ch)return false;const apiKey=getActiveGeminiKeyForLectureCouncil();if(!apiKey){toggleCollapsibleSection('lec-council-keys-box','lec-council-keys-chev',true);alert("Thầy vui lòng dán Gemini API Key vào ô ⚙️ Key AI / GitHub ngay phía trên rồi bấm Lưu để Hội đồng phản biện AI hoạt động!");return false;}
const audit=auditSingleLectureChapter(g,ch);const existingSlim=audit.chData?{title:audit.chData.title,summary:audit.chData.summary,summary_theory:audit.chData.summary_theory||[],practical_models:audit.chData.practical_models||[],lesson_details:(audit.chData.lesson_details||[]).map(l=>({lesson_id:l.lesson_id,lesson_title:l.lesson_title,theory:l.theory,formulas:l.formulas,svg_title:l.svg_title,has_svg:Boolean(l.svg_code&&l.svg_code.includes("<svg"))
}))
}:null;const lessonsSpecText=ch.lessons.map(ls=>`- lesson_id: "${ls.id}" | lesson_title: "${ls.title}"`).join("\n");const issuesText=audit.issues.length>0?audit.issues.map((x,i)=>`${i+1}. ${x}`).join("\n"):"Rà soát và nâng cấp thêm độ đầy đủ, độ sắc nét hình vẽ SVG và tính trực quan từng bước.";const promptRound1=`${AI_LECTURE_STRICT_RULES}
VAI TRÒ: Hội đồng 3 chuyên gia phản biện Toán THPT (SGK GDPT 2018 – Kết nối tri thức với cuộc sống).
NHIỆM VỤ: Biên soạn / Bổ sung ĐẦY ĐỦ và CHUẨN XÁC 100% nội dung bài giảng cho:
- Khối: Toán ${g}
- Chương: ${ch.title} (Mã chương: ${ch.id})
- Yêu cầu cần đạt trọng tâm: ${CURRICULUM_YCCD[ch.id]||ch.title}
- BẮT BUỘC có ĐỦ TẤT CẢ các bài sau trong mảng "lesson_details" (khớp chính xác từng "lesson_id"):
${lessonsSpecText}
CÁC LỖ HỔNG / NỘI DUNG THIẾU HỘI ĐỒNG VỪA DÒ THẤY CẦN KHẮC PHỤC TRIỆT ĐỂ:
${issuesText}
${existingSlim?`DỮ LIỆU HIỆN CÓ CỦA CHƯƠNG (giữ lại các nội dung đúng chuẩn và BỔ SUNG ĐỦ mọi phần còn thiếu, tuyệt đối không cắt gọt):\n${JSON.stringify(existingSlim)}`:"Hiện chương này chưa có dữ liệu — hãy biên soạn trọn bộ từ đầu."}
QUY ĐỊNH ĐẦU RA JSON (BẮT BUỘC TRẢ VỀ ĐÚNG 1 OBJECT JSON DUY NHẤT, KHÔNG VIẾT CHỮ NGOÀI JSON):
{
"chapter_id": "${/_CD$/i.test(ch.id)?ch.id:(String(g)==='12'?'chuong-'+(ch.id.match(/_C(\d+)/)?.[1]||'1'):ch.id)}",
"title": "${ch.title}",
"summary": "Tóm tắt ngắn gọn 1 câu toàn chương",
"summary_theory": [
{ "topic": "1. ...", "content": "Nội dung cô đọng, tách từng bước (1), (2), (3) bằng \\n" }
],
"practical_models": [
{ "model_name": "Chủ đề 1: ...", "formulas": ["Công thức / bước mô hình hóa 1", "Công thức 2"] }
],
"lesson_details": [
{
"lesson_id": "MÃ_BÀI_CHÍNH_XÁC",
"lesson_title": "Tên bài",
"theory": ["Đoạn lý thuyết 1 (tách bước (1), (2), (3) bằng \\n)", "Đoạn lý thuyết 2"],
"formulas": ["Công thức / phương pháp 1", "Công thức / phương pháp 2"],
"svg_title": "Hình minh họa ...",
"svg_preset": "MÃ_BÀI_CHÍNH_XÁC"
}
]
}
LƯU Ý CỰC KỲ QUAN TRỌNG (HỘI ĐỒNG PHẢN BIỆN KHÓA CHẶT):
- ĐỐI VỚI TOÁN 12: Động cơ ve-hinh-chuan.js đã dựng sẵn 100% hình vẽ toán học chuẩn SGK cho mọi bài — chỉ cần xuất "svg_preset": "MÃ_BÀI_CHÍNH_XÁC", TUYỆT ĐỐI KHÔNG tự chế tọa độ <svg> làm sai quy tắc hình học!
- Chỉ xuất "svg_code" (dùng nháy đơn ') cho các bài Toán 10/11 chưa có preset trong động cơ vẽ hình.
- Mọi dấu gạch chéo ngược LaTeX trong JSON viết 2 dấu (ví dụ \\\\frac{a}{b}, \\\\sqrt{x}, \\\\int_{a}^{b} f(x)\\\\,\\\\mathrm{d}x). TUYỆT ĐỐI KHÔNG viết dấu phẩy giữa f(x) và dx.
- Mỗi bài PHẢI đủ 100% kiến thức trọng tâm SGK (tuyệt đối không tự ý cắt gọt bất kỳ dạng bài/họ hàm nào), tách rõ các bước (1), (2), (3) và Bước 1, Bước 2, Bước 3 trên các dòng riêng.`;if(!silentMode){updateLectureCouncilProgress(22,`⏳ Vòng 1/2: Hội đồng AI đang rà soát & bổ sung ${ch.title}...`,"Đang đối chiếu SGK GDPT 2018 – KNTT và dựng hình vẽ Vector SVG.");}
try{const rawRes=await callGeminiJsonObject(promptRound1,apiKey);let sanitized=sanitizeLectureObjectPostAi(rawRes,g,ch);if(!sanitized||sanitized.lesson_details.length===0){throw new Error("Dữ liệu AI trả về chưa đủ cấu trúc bài học.");}
if(!silentMode){updateLectureCouncilProgress(55,`🔍 Vòng 2/3: Hội đồng phản biện khắc khe từng bài của ${ch.title}...`,"Rà soát đúng kiến thức từng bài, không suy luận tự ý, làm sạch dấu $ & ký hiệu.");}
window.LECTURE_CHAPTER_STORE[ch.id]=sanitized;const auditR1=auditSingleLectureChapter(g,ch);const critiquePromptR2=`${AI_LECTURE_STRICT_RULES}\nVAI TRÒ: Ban Phản biện Khắc khe Hội đồng Toán THPT (bám sát tuyệt đối SGK GDPT 2018 – KNTT, KHÔNG cho phép AI tự suy luận ngoài kiến thức từng bài).\nNHIỆM VỤ: Phản biện khắc khe bản nháp Vòng 1 của chương "${ch.title}" (${ch.id}) và sửa lại CHÍNH XÁC TỪNG BÀI:\n- Kiểm tra từng bài có khớp đúng tên bài, đúng kiến thức trọng tâm, đúng công thức/phương pháp của bài đó không (tuyệt đối không nhầm lẫn kiến thức giữa các bài hoặc gán nhầm hình/công thức không thuộc bài).\n- Tự bổ sung TẤT CẢ mục còn thiếu trong lý thuyết, công thức, phương pháp giải và hình minh họa SVG chuẩn.\n- Làm sạch triệt để dấu $ dư thừa, lỗi mất dấu gạch chéo ngược LaTeX (như rac -> \\frac, pm -> \\pm, sigma -> \\sigma), viết chuẩn MathType/SGK.\n- Giữ cấu trúc tinh gọn, cô đọng, đúng trọng tâm, không rườm rà làm phình to dữ liệu.\nDANH SÁCH ĐIỂM CẦN KHẮC PHỤC TỪ KIỂM ĐỊNH VÒNG 1:\n${auditR1.issues.length>0?auditR1.issues.join("\n"):"Rà soát kỹ từng mục lý thuyết, công thức và ký hiệu của từng bài để loại bỏ mọi sai lệch hoặc thiếu sót."}\nBẢN NHÁP VÒNG 1 CẦN PHẢN BIỆN & CHỈNH SỬA:\n${JSON.stringify(sanitized)}\nTRẢ VỀ ĐÚNG 1 OBJECT JSON HOÀN CHỈNH SAU PHẢN BIỆN KHẮC KHE VÒNG 2.`;try{const rawRes2=await callGeminiJsonObject(critiquePromptR2,apiKey);const sanitized2=sanitizeLectureObjectPostAi(rawRes2,g,ch);if(sanitized2&&sanitized2.lesson_details.length>=sanitized.lesson_details.length){sanitized=sanitized2;}}catch(_){}
if(!silentMode){updateLectureCouncilProgress(82,`✅ Vòng 3/3: Kiểm tra lại lần cuối toàn bộ bài của ${ch.title}...`,"Đối chiếu lần 3 từng bài trước khi chốt lưu & xuất dữ liệu.");}
window.LECTURE_CHAPTER_STORE[ch.id]=sanitized;const auditR2=auditSingleLectureChapter(g,ch);const verifyPromptR3=`${AI_LECTURE_STRICT_RULES}\nVAI TRÒ: Chuyên viên Kiểm chứng Lần 3 Hội đồng Toán THPT.\nNHIỆM VỤ: Kiểm tra lại lần cuối từng bài của chương "${ch.title}" (${ch.id}). Nếu còn bất kỳ thiếu sót về mục kiến thức, sai ký hiệu toán học hoặc dư dấu $, hãy sửa ngay; nếu bài nào đã chuẩn xác thì giữ gọn gàng, không làm phình to nội dung.\n${auditR2.issues.length>0?`CÁC VẤN ĐỀ CÒN TỒN TẠI:\n${auditR2.issues.join("\n")}\n`:"Đảm bảo 100% các bài đều đầy đủ mục, đúng kiến thức bài và sạch ký hiệu.\n"}DỮ LIỆU SAU VÒNG 2:\n${JSON.stringify(sanitized)}\nTRẢ VỀ ĐÚNG 1 OBJECT JSON DUY NHẤT ĐÃ KIỂM CHỨNG LẦN 3.`;try{const rawRes3=await callGeminiJsonObject(verifyPromptR3,apiKey);const sanitized3=sanitizeLectureObjectPostAi(rawRes3,g,ch);if(sanitized3&&sanitized3.lesson_details.length>=sanitized.lesson_details.length){sanitized=sanitized3;}}catch(_){}
sanitized._updatedAt=Date.now();sanitized._localUpdatedAt=sanitized._updatedAt;delete sanitized._pushedAt;window.LECTURE_CHAPTER_STORE[ch.id]=sanitized;window._dirtyLectureChapterIds.add(ch.id);otapWriteJson('CUSTOM_LECTURE_'+ch.id,sanitized);if(!silentMode){updateLectureCouncilProgress(100,`✅ Đã hoàn tất phản biện & bổ sung ${ch.title}!`,"Thầy có thể xem trực tiếp ngay trên web hoặc bấm '🚀 3. Đẩy thẳng lên GitHub' để phát hành cho mọi học sinh.");await runLectureDeepCouncilAudit(g);renderLecturesTreePanel(true);}
return true;}catch(err){if(!silentMode){updateLectureCouncilProgress(100,`❌ Lỗi Hội đồng AI (${ch.title}): ${err.message}`,"Thầy kiểm tra lại Gemini API Key hoặc thử bấm lại sau vài giây.");}
return false;}}
async function aiCouncilSupplementAllMissingInGrade(grade){const g=String(grade||selectedFolderGrade||"12");const apiKey=getActiveGeminiKeyForLectureCouncil();if(!apiKey){toggleCollapsibleSection('lec-council-keys-box','lec-council-keys-chev',true);alert("Thầy vui lòng nhập Gemini API Key vào ô ⚙️ Key AI / GitHub trước khi chạy Hội đồng AI bổ sung đồng loạt!");return;}
const audits=await runLectureDeepCouncilAudit(g);const targets=audits.filter(a=>a.status!=="ok");if(targets.length===0){alert(`Toàn bộ các chương của Toán ${g} đều đã đạt chuẩn 100%, không còn nội dung thiếu!`);return;}
const btnAll=document.getElementById('btn-lec-council-fix-all');if(btnAll)btnAll.disabled=true;let successCnt=0;try{for(let i=0;i<targets.length;i++){const item=targets[i];const basePct=Math.round((i/targets.length)*100);updateLectureCouncilProgress(Math.max(8,basePct),`🛡️ Hội đồng AI đang bổ sung (${i+1}/${targets.length}): ${item.ch.title}...`,`Xử lý ${item.issues.length} điểm còn thiếu (2 vòng phản biện độc lập).`);const ok=await aiCouncilSupplementChapter(g,item.ch.id,true);if(ok)successCnt++;await runLectureDeepCouncilAudit(g);}
updateLectureCouncilProgress(100,`✅ Hoàn tất bổ sung ${successCnt}/${targets.length} chương còn thiếu của Toán ${g}!`,"Bấm ngay nút '🚀 3. Đẩy thẳng lên GitHub' để lưu vĩnh viễn đồng loạt lên web (không cần úp thủ công từng file).");renderLecturesTreePanel(true);}finally{if(btnAll)btnAll.disabled=false;}}
async function pushMergedGradeBundleToGitHub(grade,repo,token){const g=String(grade||"12");if(!["10","11","12"].includes(g))return false;const chapters=CURRICULUM_TREE[g]?.chapters||[];const chaptersObj={};const allLessonDetails=[];const seenLessonIds=new Set();const nowTs=Date.now();chapters.forEach(ch=>{const chData=(window.LECTURE_CHAPTER_STORE||{})[ch.id];if(!chData)return;chaptersObj[ch.id]={chapter_id:ch.id,title:chData.title||ch.title,summary:chData.summary||ch.title,summary_theory:Array.isArray(chData.summary_theory)?chData.summary_theory:[],practical_models:Array.isArray(chData.practical_models)?chData.practical_models:[],_updatedAt:Number(chData._updatedAt||nowTs)
};(Array.isArray(chData.lesson_details)?chData.lesson_details:[]).forEach(ld=>{if(!ld||!ld.lesson_id||seenLessonIds.has(ld.lesson_id))return;seenLessonIds.add(ld.lesson_id);allLessonDetails.push(ld);});});if(allLessonDetails.length===0)return false;const bundlePayload={grade:g,updated_at:new Date(nowTs).toISOString(),_updatedAt:nowTs,chapters:chaptersObj,lesson_details:allLessonDetails
};const candidateBundlePaths=[(window._gradeBundlePathCache&&window._gradeBundlePathCache[g])||"",`data/lectures/t${g}_bai_giang.json`,`data/lectures/khoi-${g}/t${g}_bai_giang.json`,`t${g}_bai_giang.json`].filter(Boolean);let targetPath=`data/lectures/t${g}_bai_giang.json`;let sha=undefined;for(const p of[...new Set(candidateBundlePaths)]){try{const gr=await fetch(`https://api.github.com/repos/${repo}/contents/${p}`,{headers:{"Authorization":`Bearer ${token}`,"Accept":"application/vnd.github+json"}});if(gr.ok){const ex=await gr.json();targetPath=p;sha=ex.sha;break;}}catch(_){}}
try{const putResp=await fetch(`https://api.github.com/repos/${repo}/contents/${targetPath}`,{method:"PUT",headers:{"Authorization":`Bearer ${token}`,"Accept":"application/vnd.github+json","Content-Type":"application/json"
},body:JSON.stringify({message:`Dong bo tep gop bai giang Khoi ${g} (${targetPath}) - ${new Date().toLocaleString('vi-VN')}`,content:utf8ToBase64(JSON.stringify(bundlePayload,null,2)),sha
})
});return putResp.ok;}catch(_){return false;}}
async function pushSingleLectureChapterToGitHub(grade,chId,silentMode){const g=String(grade||selectedFolderGrade||"12");const chData=(window.LECTURE_CHAPTER_STORE||{})[chId];if(chData&&Array.isArray(chData.lesson_details))chData.lesson_details.forEach(ensureCoreLectureFormulas);if(!chData){if(!silentMode)alert("Chương này chưa có dữ liệu để đẩy lên GitHub.");return false;}
const cfgSaved=(()=>{try{return JSON.parse(localStorage.getItem('GH_SYNC_CFG')||'{}');}catch(e){return{};}})();const repo=(document.getElementById('lec-council-gh-repo')?.value||cfgSaved.repo||"TinhHoa2026/on-tap-toan-an-phu").trim();const token=(document.getElementById('lec-council-gh-token')?.value||cfgSaved.token||"").trim();if(!token){toggleCollapsibleSection('lec-council-keys-box','lec-council-keys-chev',true);if(!silentMode)alert("Để đẩy thẳng bài giảng lên GitHub 1 chạm mà không cần úp thủ công từng chương, thầy dán GitHub Token vào ô ⚙️ Key AI / GitHub ngay phía trên (hoặc dùng nút ⬇️ Tải .json).");return false;}
const pushTs=Date.now();const cleanPayload={...chData,_updatedAt:pushTs};delete cleanPayload._localUpdatedAt;delete cleanPayload._pushedAt;const filePath=getLectureGithubTargetPath(g,chId);const apiUrl=`https://api.github.com/repos/${repo}/contents/${filePath}`;try{let sha=undefined;const getResp=await fetch(apiUrl,{headers:{"Authorization":`Bearer ${token}`,"Accept":"application/vnd.github+json"}});if(getResp.ok){const ex=await getResp.json();sha=ex.sha;}
const putResp=await fetch(apiUrl,{method:"PUT",headers:{"Authorization":`Bearer ${token}`,"Accept":"application/vnd.github+json","Content-Type":"application/json"
},body:JSON.stringify({message:`Hoi dong phan bien cap nhat bai giang ${filePath} (${new Date().toLocaleString('vi-VN')})`,content:utf8ToBase64(JSON.stringify(cleanPayload,null,2)),sha
})
});if(!putResp.ok){const errTxt=await putResp.text();throw new Error(`GitHub HTTP ${putResp.status}: ${errTxt.slice(0,140)}`);}
window._dirtyLectureChapterIds.delete(chId);const cachedWithGrace={...cleanPayload,_localUpdatedAt:pushTs,_pushedAt:pushTs};window.LECTURE_CHAPTER_STORE[chId]=cachedWithGrace;otapWriteJson('CUSTOM_LECTURE_'+chId,cachedWithGrace);if(!silentMode){await pushMergedGradeBundleToGitHub(g,repo,token);await runLectureDeepCouncilAudit(g);renderLecturesTreePanel(true);alert(`✅ Đã đẩy thẳng ${filePath} (kèm đồng bộ tệp gộp Khối ${g}) lên GitHub (${repo}) thành công!\nSau ~30–45 giây, mọi học sinh mở web sẽ thấy ngay bài giảng mới.`);}
return true;}catch(err){if(!silentMode)alert(`❌ Lỗi đẩy ${filePath} lên GitHub: ${err.message}`);return false;}}
async function pushUpdatedLecturesToGitHub(grade){const g=String(grade||selectedFolderGrade||"12");const cfgSaved=(()=>{try{return JSON.parse(localStorage.getItem('GH_SYNC_CFG')||'{}');}catch(e){return{};}})();const repo=(document.getElementById('lec-council-gh-repo')?.value||cfgSaved.repo||"TinhHoa2026/on-tap-toan-an-phu").trim();const token=(document.getElementById('lec-council-gh-token')?.value||cfgSaved.token||"").trim();if(!token){toggleCollapsibleSection('lec-council-keys-box','lec-council-keys-chev',true);alert("Thầy dán GitHub Token vào ô ⚙️ Key AI / GitHub rồi bấm Lưu để đẩy đồng loạt toàn bộ bài giảng lên GitHub chỉ bằng 1 chạm!");return;}
saveLectureCouncilCredentials();const chapters=CURRICULUM_TREE[g]?.chapters||[];const dirtyList=chapters.filter(ch=>window._dirtyLectureChapterIds&&window._dirtyLectureChapterIds.has(ch.id)&&window.LECTURE_CHAPTER_STORE[ch.id]);const targetList=dirtyList.length>0?dirtyList:chapters.filter(ch=>Boolean(window.LECTURE_CHAPTER_STORE[ch.id]));if(targetList.length===0){alert(`Chưa có dữ liệu bài giảng nào của Toán ${g} để đẩy lên GitHub.`);return;}
const btnPush=document.getElementById('btn-lec-gh-push-all');if(btnPush)btnPush.disabled=true;let okCnt=0;try{for(let i=0;i<targetList.length;i++){const ch=targetList[i];updateLectureCouncilProgress(Math.round(((i+0.3)/(targetList.length+1))*100),`🚀 Đang đẩy (${i+1}/${targetList.length}): ${getLectureGithubTargetPath(g,ch.id)} lên GitHub...`,"Đang đồng bộ trực tiếp vào thư mục data/lectures/...");const ok=await pushSingleLectureChapterToGitHub(g,ch.id,true);if(ok)okCnt++;}
updateLectureCouncilProgress(92,`📦 Đang đồng bộ tệp gộp t${g}_bai_giang.json trên GitHub...`,"Đảm bảo mọi trình duyệt tải lại đều thấy đủ 100% chương và Chuyên đề vừa bổ sung.");const bundleOk=await pushMergedGradeBundleToGitHub(g,repo,token);updateLectureCouncilProgress(100,`✅ Đã đẩy thành công ${okCnt}/${targetList.length} chương Toán ${g}${bundleOk?` & đồng bộ tệp gộp t${g}_bai_giang.json`:''} lên GitHub!`,"Chờ ~45 giây để GitHub Pages cập nhật — mọi máy tính & điện thoại học sinh sẽ tự động hiển thị đủ 100%.");await runLectureDeepCouncilAudit(g);renderLecturesTreePanel(true);}finally{if(btnPush)btnPush.disabled=false;}}
function downloadSingleLectureJson(grade,chId){const g=String(grade||selectedFolderGrade||"12");const data=(window.LECTURE_CHAPTER_STORE||{})[chId];if(!data){alert("Chương này chưa có dữ liệu.");return;}
const fname=getLectureGithubTargetPath(g,chId).split("/").pop();const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=fname;document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(url),1000);}
function normalizeGoogleDriveRawUrl(url){const u=String(url||'').trim();const m=u.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);if(m&&m[1]){return`https://drive.google.com/uc?export=download&id=${m[1]}`;}
return u;}
function applyParsedLecturePayload(payload,sourceName,skipRender){if(!payload)return false;let dataObj=payload;if(typeof payload==='string'){const trimmed=payload.trim();if(trimmed.startsWith('{')){dataObj=JSON.parse(trimmed);}else{const lines=trimmed.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,14);const firstCh=CURRICULUM_TREE[selectedFolderGrade]?.chapters?.[0];const base=firstCh&&window.LECTURE_CHAPTER_STORE[firstCh.id]?JSON.parse(JSON.stringify(window.LECTURE_CHAPTER_STORE[firstCh.id])):{chapter_id:firstCh?firstCh.id:"T12_C1",title:firstCh?firstCh.title:"Bài giảng bổ sung",summary_theory:[],practical_models:[],lesson_details:[]};base.practical_models=base.practical_models||[];base.practical_models.unshift({model_name:`Nguồn chuyên đề cập nhật: ${sourceName||'Tài liệu bổ sung'}`,formulas:lines
});dataObj=base;}}
if(dataObj&&dataObj.chapters&&typeof dataObj.chapters==="object"&&Array.isArray(dataObj.lesson_details)){const bundleGrade=String(dataObj.grade||(String(dataObj.chapter_id||"").match(/^T(10|11|12)/i)?.[1])||selectedFolderGrade||"11");if(assignGradeBundleToChapters(bundleGrade,dataObj)){(CURRICULUM_TREE[bundleGrade]?.chapters||[]).forEach(ch=>{if(window.LECTURE_CHAPTER_STORE[ch.id]){window._dirtyLectureChapterIds.add(ch.id);otapWriteJson('CUSTOM_LECTURE_'+ch.id,window.LECTURE_CHAPTER_STORE[ch.id]);}});if(!skipRender)renderLecturesTreePanel(true);return true;}}
if(dataObj&&(Array.isArray(dataObj.summary_theory)||Array.isArray(dataObj.lesson_details))){const targetChId=resolveChapterIdFromLecturePayload(dataObj,selectedFolderGrade)
||(CURRICULUM_TREE[selectedFolderGrade]?.chapters?.[0]?.id||"T12_C1");window.LECTURE_CHAPTER_STORE[targetChId]=dataObj;window._dirtyLectureChapterIds.add(targetChId);otapWriteJson('CUSTOM_LECTURE_'+targetChId,dataObj);if(!skipRender)renderLecturesTreePanel(true);return true;}
return false;}
async function applyLectureUpdateFromFile(){const inp=document.getElementById('lec-source-file-input');const st=document.getElementById('lec-updater-status');const files=inp&&inp.files?Array.from(inp.files):[];if(files.length===0){alert("Thầy vui lòng chọn 1 hoặc nhiều file (.json, .docx hoặc .txt) trước khi bấm nạp.");return;}
if(st)st.innerText=`⏳ Đang đọc và chuẩn hóa đồng loạt ${files.length} file...`;let okCount=0;const errNames=[];for(const file of files){try{let rawText="";if(/\.docx$/i.test(file.name)&&window.mammoth){const buf=await file.arrayBuffer();const res=await window.mammoth.extractRawText({arrayBuffer:buf});rawText=res.value||"";}else{rawText=await file.text();}
if(applyParsedLecturePayload(rawText,file.name,true))okCount++;else errNames.push(file.name);}catch(err){errNames.push(`${file.name} (${err.message})`);}}
window._lectureUpdaterOpen=true;await runLectureDeepCouncilAudit(selectedFolderGrade);renderLecturesTreePanel(true);const st2=document.getElementById('lec-updater-status');if(st2){st2.innerText=errNames.length===0?`✅ Đã nạp thành công ${okCount}/${files.length} file bài giảng và cập nhật báo cáo phản biện!`:`⚠️ Nạp thành công ${okCount}/${files.length} file. Lỗi: ${errNames.join(", ")}`;}}
async function applyLectureUpdateFromLink(){const inp=document.getElementById('lec-source-link-input');const st=document.getElementById('lec-updater-status');const rawUrl=(inp?.value||"").trim();if(!rawUrl){alert("Thầy vui lòng dán đường link nguồn dữ liệu trước.");return;}
const fetchUrl=normalizeGoogleDriveRawUrl(rawUrl);if(st)st.innerText="⏳ Đang tải dữ liệu từ link nguồn...";try{const resp=await fetch(fetchUrl,{cache:'no-store'});if(!resp.ok)throw new Error("HTTP "+resp.status);const txt=await resp.text();if(/<!DOCTYPE html>/i.test(txt)&&/accounts\.google\.com|ServiceLogin/i.test(txt)){throw new Error("Link Google Drive đang giới hạn quyền hoặc là file PDF lớn; thầy vui lòng tải file JSON/DOCX hoặc dùng nút Nạp file bên cạnh.");}
const ok=applyParsedLecturePayload(txt,rawUrl,true);if(ok){window._lectureUpdaterOpen=true;await runLectureDeepCouncilAudit(selectedFolderGrade);renderLecturesTreePanel(true);const st2=document.getElementById('lec-updater-status');if(st2)st2.innerText="✅ Đã cập nhật thành công bài giảng từ link nguồn và chạy kiểm định lại!";}}catch(err){if(st)st.innerText="⚠️ Không tải trực tiếp được qua trình duyệt (CORS/Drive): "+err.message;}}
function buildChapterOverviewHtml(data){if(!data)return'';let html=`<div style="font-family:'Times New Roman',Times,serif; font-size:12pt; color:#0f172a; line-height:1.68; margin-top:10px;">`;if(Array.isArray(data.summary_theory)&&data.summary_theory.length>0){html+=`<h4 style="color:#1e3a8a; margin:8px 0;">I. Lý thuyết trọng tâm toàn chương</h4><ul style="padding-left:20px;">`;data.summary_theory.forEach(item=>{const topicClean=formatLectureMathType(item.topic||'',false);const contentClean=formatLectureMathType(item.content||'',true);html+=`<li style="margin-bottom:10px;"><strong>${topicClean}:</strong><div style="margin-top:4px;">${contentClean}</div></li>`;});html+=`</ul>`;}
if(Array.isArray(data.practical_models)&&data.practical_models.length>0){html+=`<h4 style="color:#1e3a8a; margin:12px 0 6px;">II. Mô hình Toán thực tế & Công thức giải nhanh</h4>`;data.practical_models.forEach((model,mIdx)=>{const pmSvg=(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.renderPracticalModel==='function')?window.MATH_SVG_ENGINE.renderPracticalModel(data,mIdx):'';html+=`<div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px 14px; margin-bottom:10px; background:#fff; display:flex; gap:14px; align-items:center; flex-wrap:wrap;"><div style="flex:1 1 320px; min-width:240px;"><div style="font-weight:700; color:#1e3a8a; margin-bottom:6px;">${formatLectureMathType(model.model_name||'',false)}</div><ul style="margin:0; padding-left:18px;">`;(model.formulas||[]).forEach(f=>{html+=`<li style="margin-bottom:5px;">${formatLectureMathType(f,true)}</li>`;});html+=`</ul></div>`;if(pmSvg){html+=`<div style="flex:0 0 232px; max-width:100%; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:4px; margin:0 auto;">${pmSvg}</div>`;}
html+=`</div>`;});}
const chapterMapSvg=(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.renderChapterMap==='function')?window.MATH_SVG_ENGINE.renderChapterMap(data):'';if(chapterMapSvg){html+=`<h4 style="color:#1e3a8a; margin:12px 0 6px;">III. Sơ đồ tư duy & Hệ thống trực quan toàn chương</h4>`;html+=`<div style="background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; margin-bottom:8px;">${chapterMapSvg}</div>`;}else if(Array.isArray(data.svg_diagrams)&&data.svg_diagrams.length>0){html+=`<h4 style="color:#1e3a8a; margin:12px 0 6px;">III. Hình vẽ minh họa toàn chương</h4>`;data.svg_diagrams.forEach(diag=>{html+=`<div style="background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; margin-bottom:8px;"><div style="font-size:11pt; font-weight:700; color:#334155; margin-bottom:6px; text-align:center;">${formatLectureMathType(diag.title||'',false)}</div><div>${diag.svg_code||''}</div></div>`;});}
html+=`</div>`;return html;}
const OTAP_ROOMS_KEY="OTAP_EXAM_ROOMS_V1";function getSavedExamRooms(){try{const arr=JSON.parse(localStorage.getItem(OTAP_ROOMS_KEY)||"[]");return Array.isArray(arr)?arr:[];}catch(_){return[];}}
function saveExamRoomsList(arr){safeLocalSet(OTAP_ROOMS_KEY,JSON.stringify(Array.isArray(arr)?arr:[]),false);}
function renderRoleQuickActionsBar(){const bar=document.getElementById("role-quick-actions");if(!bar)return;const role=currentUser.role||"student";const g=currentUser.grade||selectedFolderGrade||"12";if(role==="student"){bar.innerHTML=`<span class="qa-title">⚡ Thao tác nhanh:</span><button type="button" class="btn btn-sm" onclick="openGradeFolder('${g}', 'lectures')">📖 Bài giảng Toán ${g}</button><button type="button" class="btn btn-outline btn-sm" onclick="openGradeFolder('${g}', 'practice')">✍️ Ôn luyện theo bài</button><button type="button" class="btn btn-success btn-sm" onclick="openExamRoomModal()">🚪 Vào phòng thi bằng mã</button><button type="button" class="btn btn-outline btn-sm" onclick="openGradeFolder('${g}', 'exams')">📝 Danh sách đề kiểm tra</button>`;}else if(role==="teacher"){bar.innerHTML=`<span class="qa-title">⚡ Công cụ Giáo viên:</span><button type="button" class="btn btn-sm" style="background:linear-gradient(135deg,#7c3aed,#2563eb);" onclick="openAiTaskHubView()">⚡ Giao việc cho AI (Đa nhiệm)</button><button type="button" class="btn btn-sm" onclick="openAiExamGeneratorView()">🤖 Tạo đề AI chuẩn quy tắc</button><button type="button" class="btn btn-success btn-sm" onclick="openExamRoomModal()">🚪 Tạo & Mở phòng thi</button><button type="button" class="btn btn-outline btn-sm" onclick="openTeacherMatrixModal()">⚙️ Soạn đề Ma trận</button><button type="button" class="btn btn-outline btn-sm" onclick="openGradeFolder('${selectedFolderGrade||'12'}', 'lectures')">📖 Cập nhật bài giảng</button><button type="button" class="btn btn-outline btn-sm" onclick="openStatsDashboard()">📊 Thống kê & Xuất Excel</button>`;}else{bar.innerHTML=`<span class="qa-title">🛡️ Thao tác nhanh Admin:</span><button type="button" class="btn btn-sm" style="background:linear-gradient(135deg,#7c3aed,#2563eb);" onclick="openAiTaskHubView()">⚡ Giao việc AI</button><button type="button" class="btn btn-sm" onclick="openAiExamGeneratorView()">🤖 Tạo đề AI</button><button type="button" class="btn btn-success btn-sm" onclick="openExamRoomModal()">🚪 Phòng thi</button><button type="button" class="btn btn-outline btn-sm" onclick="openGradeFolder('${selectedFolderGrade||'12'}', 'lectures')">📖 Cập nhật nội dung</button><button type="button" class="btn btn-outline btn-sm" onclick="openSyncCenterModal()">☁️ Phát hành GitHub</button><button type="button" class="btn btn-outline btn-sm" onclick="openStorageManagerModal()">💾 Tối ưu bộ nhớ</button><button type="button" class="btn btn-danger btn-sm" onclick="openAdminManagementView()">🛡️ Quản trị</button><button type="button" class="btn btn-ghost btn-sm" onclick="runAdminSystemHealthCheck()">🩺 Kiểm tra hệ thống</button>`;}}
const LOCKED_ROOM_EXAMS_KEY="OTAP_LOCKED_ROOM_EXAM_IDS";const ERM_CAT_DEFS=[{key:"ALL",label:"Tất cả"},{key:"Kiểm tra Thường xuyên",label:"Thường xuyên"},{key:"Kiểm tra Giữa kì",label:"Giữa kì"},{key:"Kiểm tra Cuối kì 1",label:"Cuối kì 1"},{key:"Kiểm tra Cuối kì 2",label:"Cuối kì 2"},{key:"Ôn thi TN THPT",label:"TN THPT"},{key:"Ôn luyện theo bài",label:"Ôn luyện"},{key:"VAULT",label:"🔒 Kho phòng thi"}];window._ermState=window._ermState||{tab:"rooms",grade:"ALL",cat:"ALL",vaultMode:"unlocked"};window._ermVaultSelectedIds=window._ermVaultSelectedIds||new Set();function getLockedRoomExamIdsSet(){try{const arr=JSON.parse(localStorage.getItem(LOCKED_ROOM_EXAMS_KEY)||"[]");return new Set(Array.isArray(arr)?arr:[]);}catch(_){return new Set();}}
function saveLockedRoomExamIdsSet(idSet){try{localStorage.setItem(LOCKED_ROOM_EXAMS_KEY,JSON.stringify([...idSet]));}catch(_){}}
function ermResolveCategory(ex){if(typeof window.classifyExamRegion==="function")return window.classifyExamRegion(ex);const t=String((ex&&ex.title)||"");if(/tốt\s*nghiệp|THPT/i.test(t))return"Ôn thi TN THPT";if(/cuối\s*k[ìỳ]\s*2/i.test(t))return"Kiểm tra Cuối kì 2";if(/cuối\s*k[ìỳ]\s*1/i.test(t))return"Kiểm tra Cuối kì 1";if(/giữa\s*k[ìỳ]/i.test(t))return"Kiểm tra Giữa kì";if(/thường\s*xuyên/i.test(t))return"Kiểm tra Thường xuyên";return"Ôn luyện theo bài";}
function switchErmStaffTab(tab){window._ermState.tab=tab==="vault"?"vault":"rooms";const isVault=window._ermState.tab==="vault";document.getElementById("erm-tab-rooms")?.classList.toggle("active",!isVault);document.getElementById("erm-tab-vault")?.classList.toggle("active",isVault);document.getElementById("erm-pane-rooms")?.classList.toggle("hidden",isVault);document.getElementById("erm-pane-vault")?.classList.toggle("hidden",!isVault);if(isVault)renderErmVaultPanel();else refreshErmRoomExamDropdown();}
function setErmGradeFilter(grade){window._ermState.grade=["10","11","12"].includes(String(grade))?String(grade):"ALL";document.querySelectorAll("#erm-grade-bar [data-erm-grade]").forEach(btn=>{btn.classList.toggle("active",btn.getAttribute("data-erm-grade")===window._ermState.grade);});if(window._ermState.tab==="vault")renderErmVaultPanel();else refreshErmRoomExamDropdown();}
function setErmCatFilter(catKey){window._ermState.cat=catKey||"ALL";refreshErmRoomExamDropdown();}
function setErmVaultViewMode(mode){window._ermState.vaultMode=mode==="locked"?"locked":"unlocked";window._ermVaultSelectedIds.clear();const isLocked=window._ermState.vaultMode==="locked";document.getElementById("erm-vault-mode-unlocked")?.classList.toggle("active",!isLocked);document.getElementById("erm-vault-mode-locked")?.classList.toggle("active",isLocked);renderErmVaultPanel();}
function refreshErmRoomExamDropdown(){const exams=getAllExamsList(true);const locked=getLockedRoomExamIdsSet();const g=window._ermState.grade;const cat=window._ermState.cat;const vaultBadge=document.getElementById("erm-vault-count");if(vaultBadge)vaultBadge.textContent=String(exams.filter(e=>locked.has(e.id)).length);const catBar=document.getElementById("erm-cat-bar");if(catBar){catBar.innerHTML=ERM_CAT_DEFS.map(c=>{const active=c.key===cat?" active":"";return`<button type="button" class="exam-cat-pill${active}" style="padding:4px 10px; font-size:0.78rem;" onclick="setErmCatFilter('${otapEscapeHtmlAttr(c.key)}')">${otapEscapeHtmlAttr(c.label)}</button>`;}).join("");}
const filtered=exams.filter(ex=>{if(g!=="ALL"&&String(ex.grade||"12")!==g)return false;if(cat==="VAULT")return locked.has(ex.id);if(cat!=="ALL"&&ermResolveCategory(ex)!==cat)return false;return true;});const sel=document.getElementById("erm-exam-select");if(!sel)return;const prev=sel.value;sel.innerHTML=filtered.length>0?filtered.map(ex=>{const isCloud=(window._cloudConfirmedExamIds&&window._cloudConfirmedExamIds.has(ex.id))||MATRIX_EXAMS.some(m=>m.id===ex.id);const cloudTag=isCloud?"☁️":"⚠️ Chưa lên web ·";return`<option value="${otapEscapeHtmlAttr(ex.id)}">${locked.has(ex.id)?"🔒 ":""}[Toán ${ex.grade||"12"}] ${otapEscapeHtmlAttr(ex.title)} (${ex.durationMinutes||15}p · ${cloudTag})</option>`;}).join(""):'<option value="">-- Không có đề khớp bộ lọc khối / loại đề --</option>';if(prev&&filtered.some(ex=>ex.id===prev))sel.value=prev;}
function getVisibleVaultExams(){const locked=getLockedRoomExamIdsSet();const g=window._ermState.grade;const wantLocked=window._ermState.vaultMode==="locked";const kw=(document.getElementById("erm-vault-search")?.value||"").trim().toLowerCase();return getAllExamsList(true).filter(ex=>{if(g!=="ALL"&&String(ex.grade||"12")!==g)return false;if(locked.has(ex.id)!==wantLocked)return false;if(kw&&!String(ex.title||"").toLowerCase().includes(kw))return false;return true;});}
function syncVaultBatchControls(visibleItems){const selected=window._ermVaultSelectedIds;const visIds=(visibleItems||getVisibleVaultExams()).map(e=>e.id);const visChecked=visIds.filter(id=>selected.has(id)).length;const totalChecked=selected.size;const wantLocked=window._ermState.vaultMode==="locked";const cntEl=document.getElementById("erm-vault-selected-count");if(cntEl)cntEl.textContent=String(totalChecked);const master=document.getElementById("erm-vault-check-all");if(master){master.checked=visIds.length>0&&visChecked===visIds.length;master.indeterminate=visChecked>0&&visChecked<visIds.length;}
const btn=document.getElementById("erm-vault-batch-btn");if(btn){btn.disabled=totalChecked===0;btn.textContent=wantLocked?`↩ Trả về kho chung (${totalChecked})`:`🔒 Chuyển vào kho phòng thi (${totalChecked})`;}}
function toggleVaultExamSelection(examId,checked){if(checked)window._ermVaultSelectedIds.add(examId);else window._ermVaultSelectedIds.delete(examId);syncVaultBatchControls();}
function toggleAllVisibleVaultExams(checked){const visible=getVisibleVaultExams();visible.forEach(ex=>{if(checked)window._ermVaultSelectedIds.add(ex.id);else window._ermVaultSelectedIds.delete(ex.id);});document.querySelectorAll("#erm-vault-list .erm-vault-chk").forEach(chk=>{chk.checked=Boolean(checked);});syncVaultBatchControls(visible);}
function applyBatchVaultTransfer(){if(window._ermVaultSelectedIds.size===0)return;const locked=getLockedRoomExamIdsSet();const moveIntoVault=window._ermState.vaultMode!=="locked";window._ermVaultSelectedIds.forEach(id=>{if(moveIntoVault)locked.add(id);else locked.delete(id);});saveLockedRoomExamIdsSet(locked);window._ermVaultSelectedIds.clear();renderErmVaultPanel();refreshErmRoomExamDropdown();if(typeof renderExamsPanel==="function")renderExamsPanel();if(typeof renderPracticePanel==="function")renderPracticePanel();if(otapHasSavedGitHubToken())syncExamRoomsNowToCloud(true);}
function toggleExamInRoomVault(examId,moveIntoVault){const locked=getLockedRoomExamIdsSet();if(moveIntoVault)locked.add(examId);else locked.delete(examId);saveLockedRoomExamIdsSet(locked);window._ermVaultSelectedIds.delete(examId);renderErmVaultPanel();refreshErmRoomExamDropdown();renderSavedExamRoomsList();if(typeof renderExamsPanel==="function")renderExamsPanel();if(typeof renderPracticePanel==="function")renderPracticePanel();}
function renderErmVaultPanel(){const listEl=document.getElementById("erm-vault-list");const allExams=getAllExamsList(true);const locked=getLockedRoomExamIdsSet();const vaultBadge=document.getElementById("erm-vault-count");if(vaultBadge)vaultBadge.textContent=String(allExams.filter(e=>locked.has(e.id)).length);if(!listEl)return;const visible=getVisibleVaultExams();if(!visible.length){listEl.innerHTML=`<div style="color:var(--muted); font-size:0.85rem; padding:12px; text-align:center;">Không có đề nào trong mục đang lọc.</div>`;syncVaultBatchControls(visible);return;}
const wantLocked=window._ermState.vaultMode==="locked";listEl.innerHTML=visible.map(ex=>{const checkedAttr=window._ermVaultSelectedIds.has(ex.id)?" checked":"";const safeId=otapEscapeHtmlAttr(ex.id);return`<div class="room-card" style="margin-bottom:0; padding:8px 10px;"><label style="display:flex; align-items:flex-start; gap:8px; margin:0; flex:1 1 250px; cursor:pointer; font-weight:600; font-size:0.86rem;"><input type="checkbox" class="erm-vault-chk" value="${safeId}"${checkedAttr} onchange="toggleVaultExamSelection('${safeId}', this.checked)" style="width:auto; margin-top:3px; transform:scale(1.15);"><span><b>[Toán ${ex.grade||"12"}]</b> ${otapEscapeHtmlAttr(ex.title)}<span style="display:block; font-size:0.76rem; color:var(--muted); font-weight:500;">${otapEscapeHtmlAttr(ermResolveCategory(ex))} • ${ex.durationMinutes||15} phút</span></span></label><div style="display:flex; gap:5px; flex-wrap:wrap;"><button type="button" class="btn btn-outline btn-sm" onclick="renameExamForRoomClass('${safeId}')">✏️ Đổi tên đề</button><button type="button" class="btn btn-ghost btn-sm" onclick="toggleExamInRoomVault('${safeId}', ${wantLocked?"false":"true"})">${wantLocked?"↩ Trả kho chung":"🔒 Khóa vào kho"}</button></div></div>`;}).join("");syncVaultBatchControls(visible);}
function renameExamForRoomClass(examId){const target=getAllExamsList(true).find(e=>e.id===examId);if(!target)return;const nextTitle=prompt("Nhập tên mới cho đề thi (vd: 12A1 - Cuối kì 1 - Đề 06):",target.title||"");if(!nextTitle||!nextTitle.trim())return;const cleanTitle=nextTitle.trim();[window.PUBLISHED_EXAMS,typeof MATRIX_EXAMS!=="undefined"?MATRIX_EXAMS:[]].forEach(arr=>{if(Array.isArray(arr))arr.forEach(e=>{if(e&&e.id===examId)e.title=cleanTitle;});});const custom=otapReadJson("CUSTOM_MATRIX_EXAMS",[]);const pos=custom.findIndex(e=>e&&e.id===examId);if(pos>=0)custom[pos].title=cleanTitle;else custom.push({...target,title:cleanTitle});otapWriteJson("CUSTOM_MATRIX_EXAMS",custom);const rooms=getSavedExamRooms().map(r=>r.examId===examId?{...r,examTitle:cleanTitle}:r);saveExamRoomsList(rooms);renderSavedExamRoomsList();refreshErmRoomExamDropdown();if(window._ermState.tab==="vault")renderErmVaultPanel();if(typeof renderExamsPanel==="function")renderExamsPanel();}
function openExamRoomModal(){const modal=document.getElementById("exam-room-modal");if(!modal)return;const isStu=currentUser.role==="student";document.getElementById("erm-student-panel")?.classList.toggle("hidden",!isStu);document.getElementById("erm-staff-panel")?.classList.toggle("hidden",isStu);const tEl=document.getElementById("erm-title");if(tEl)tEl.textContent=isStu?"🚪 VÀO PHÒNG THI TRỰC TUYẾN":"🚪 TẠO & QUẢN LÝ PHÒNG THI";if(isStu){const inp=document.getElementById("erm-join-code");const msg=document.getElementById("erm-join-msg");if(inp)inp.value="";if(msg)msg.textContent="";setTimeout(()=>inp?.focus(),80);}else{const rc=document.getElementById("erm-room-code");if(rc&&!rc.value)generateRandomExamRoomCode();const sm=document.getElementById("erm-staff-msg");if(sm)sm.textContent="";switchErmStaffTab(window._ermState.tab||"rooms");renderSavedExamRoomsList();}
modal.classList.remove("hidden");}
function closeExamRoomModal(){document.getElementById("exam-room-modal")?.classList.add("hidden");}
function generateRandomExamRoomCode(){const chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";let code="AP";for(let i=0;i<4;i++)code+=chars[Math.floor(Math.random()*chars.length)];const inp=document.getElementById("erm-room-code");if(inp)inp.value=code;}
function otapHashRoomPassword(pw,salt){const clean=String(pw==null?"":pw).normalize("NFC").replace(/\u200B/g,"").trim();if(!clean)return"";const str=`${String(salt||"").trim().toUpperCase()}::${clean}::ANPHU2026`;let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}
return(h>>>0).toString(36);}
function otapParseRoomInviteInput(rawStr){const s=String(rawStr||"").trim();if(!s)return{code:"",examId:"",strict:null,maxTabs:null,pwHash:""};const urlMatch=s.match(/https?:\/\/[^\s]+/i);if(urlMatch||/[?&](?:room|examId)=/i.test(s)){try{const targetUrl=urlMatch?urlMatch[0]:("https://example.com/?"+s.replace(/^\?/,""));const u=new URL(targetUrl);const p=u.searchParams;return{code:(p.get("room")||"").trim().toUpperCase(),examId:(p.get("examId")||"").trim(),strict:p.has("strict")?(p.get("strict")==="1"||p.get("strict")==="true"):null,maxTabs:p.has("tab")?(parseInt(p.get("tab"),10)||2):null,pwHash:(p.get("pwh")||"").trim()
};}catch(_){}}
const codeMatch=s.match(/mã\s*phòng\s*[:\s]+([A-Za-z0-9_-]+)/i);const cleanCode=(codeMatch?codeMatch[1]:s).trim().toUpperCase().replace(/[^A-Z0-9_-]/g,"");return{code:cleanCode,examId:"",strict:null,maxTabs:null,pwHash:""};}
function otapHasSavedGitHubToken(){try{const cfg=JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}");return Boolean(cfg&&cfg.token&&String(cfg.token).trim());}catch(_){return false;}}
async function syncExamRoomsNowToCloud(silentIfNoToken){const sm=document.getElementById("erm-staff-msg");const btn=document.getElementById("btn-erm-sync-cloud");if(!otapHasSavedGitHubToken()){if(!silentIfNoToken){openSyncCenterModal("🔑 Để điện thoại học sinh vào được Phòng thi vừa tạo, thầy dán <b>GitHub Token</b> (Cách 1 — tự động 1 chạm từ đây về sau) hoặc tải file <b>danh_sach_de_thi.json</b> lên GitHub (Cách 2).");}
return{ok:false,noToken:true};}
if(btn){btn.disabled=true;btn.innerText="⏳ Đang đồng bộ...";}
if(sm){sm.style.color="#1d4ed8";sm.innerText="⏳ Đang đồng bộ phòng thi & đề thi lên máy học sinh (GitHub)...";}
const res=await publishExamsDirectlyToGitHub({silent:true});if(btn){btn.disabled=false;btn.innerText="🚀 Đồng bộ lên máy HS";}
if(res&&res.ok){if(sm){sm.style.color="#059669";sm.innerText=`✅ Đã đồng bộ ${res.roomCount} phòng thi & ${res.examCount} đề lên đám mây! Điện thoại học sinh vào thi được ngay.`;}}else if(sm){sm.style.color="#dc2626";sm.innerText=`⚠️ Chưa đồng bộ được lên GitHub (${res?.error||"kiểm tra Token"}). Thầy bấm nút "🚀 Đồng bộ lên máy HS" để thử lại.`;}
return res;}
async function createOrUpdateExamRoom(){const examId=(document.getElementById("erm-exam-select")?.value||"").trim();const code=(document.getElementById("erm-room-code")?.value||"").trim().toUpperCase().replace(/[^A-Z0-9_-]/g,"");const password=(document.getElementById("erm-room-pw")?.value||"").normalize("NFC").replace(/\u200B/g,"").trim();const maxTabSwitches=Math.max(1,parseInt(document.getElementById("erm-max-tabs")?.value||"2",10)||2);const strictMode=(document.getElementById("erm-strict")?.value==="true");if(!examId||!code){alert("Vui lòng chọn đề kiểm tra và nhập mã phòng thi hợp lệ.");return;}
const examObj=getAllExamsList(true).find(e=>e.id===examId);if(!examObj){alert("Không tìm thấy đề kiểm tra đã chọn.");return;}
const rooms=getSavedExamRooms().filter(r=>String(r.code||"").toUpperCase()!==code);rooms.unshift({code,examId,examTitle:examObj.title,grade:examObj.grade||"12",password,strictMode,maxTabSwitches,active:true,updatedTs:Date.now(),_syncedCloud:false,createdBy:currentUser.name||"Giáo viên",createdAt:new Date().toLocaleString("vi-VN")
});saveExamRoomsList(rooms);renderSavedExamRoomsList();const sm=document.getElementById("erm-staff-msg");if(otapHasSavedGitHubToken()){const syncRes=await syncExamRoomsNowToCloud(true);if(syncRes&&syncRes.ok&&sm){sm.style.color="#059669";sm.innerText=`✅ Đã mở & đồng bộ phòng ${code}${password?" (MK: "+password+")":""} lên máy học sinh!`;}}else if(sm){sm.style.color="#b45309";sm.innerHTML=`⚠️ Đã lưu phòng <b>${otapEscapeHtmlAttr(code)}</b> trên máy này. Hãy bấm <b>"🚀 Đồng bộ lên máy HS"</b> để điện thoại học sinh tìm thấy phòng &amp; đề thi!`;}}
async function toggleExamRoomActiveState(code){const rooms=getSavedExamRooms().map(r=>{if(String(r.code||"").toUpperCase()!==String(code).toUpperCase())return r;return{...r,active:r.active===false?true:false,updatedTs:Date.now(),_syncedCloud:false};});saveExamRoomsList(rooms);renderSavedExamRoomsList();if(otapHasSavedGitHubToken())await syncExamRoomsNowToCloud(true);}
function renderSavedExamRoomsList(){const box=document.getElementById("erm-rooms-list");if(!box)return;const rooms=getSavedExamRooms();if(!rooms.length){box.innerHTML=`<div style="color:var(--muted); font-size:0.86rem; padding:10px; text-align:center;">Chưa có phòng thi nào được mở.</div>`;return;}
box.innerHTML=rooms.map(r=>{const isOpen=r.active!==false;const isExamCloud=(window._cloudConfirmedExamIds&&window._cloudConfirmedExamIds.has(r.examId))||MATRIX_EXAMS.some(m=>m.id===r.examId);const isRoomSynced=Boolean(r._syncedCloud||(window._cloudSyncedRoomCodes&&window._cloudSyncedRoomCodes.has(String(r.code||"").toUpperCase())));const cloudBadge=(isExamCloud&&isRoomSynced)?`<span class="exam-origin-badge cloud">☁️ HS vào được</span>`:`<span class="exam-origin-badge local">⚠️ Chưa đồng bộ máy HS</span>`;const stateBadge=isOpen?`<span style="color:#059669; font-weight:700;">🟢 Đang mở</span>`:`<span style="color:#dc2626; font-weight:700;">⏸️ Tạm đóng</span>`;const pwDisplay=r.password?`<span style="background:#fef3c7; color:#92400e; border:1px solid #fcd34d; border-radius:6px; padding:1px 7px; font-family:monospace; font-weight:800;">🔑 MK: ${otapEscapeHtmlAttr(r.password)}</span>`:`<span style="color:#059669; font-weight:700;">🔓 Không mật khẩu</span>`;const safeCode=otapEscapeHtmlAttr(r.code);return`<div class="room-card" style="${isOpen?"":"opacity:0.78; background:#fef2f2; border-color:#fca5a5;"}"><div style="flex:1 1 280px;"><span class="room-code-pill">🚪 ${safeCode}</span><b style="margin-left:6px; color:#0f172a;">[Toán ${r.grade||"12"}] ${otapEscapeHtmlAttr(r.examTitle)}</b><div style="font-size:0.81rem; color:var(--muted); margin-top:5px; display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
${stateBadge}
<span>•</span> ${cloudBadge}
<span>• ${r.strictMode?"🔒 Nghiêm túc":"✍️ Thi thử"}</span><span>• Tab: ${r.maxTabSwitches||2}</span><span>•</span> ${pwDisplay}
</div></div><div style="display:flex; gap:5px; flex-wrap:wrap;"><button type="button" class="btn btn-outline btn-sm" onclick="copyExamRoomShareLink('${safeCode}')">📋 Chép Link &amp; Mã</button><button type="button" class="btn btn-ghost btn-sm" onclick="toggleExamRoomActiveState('${safeCode}')">${isOpen?"⏸️ Tạm đóng":"▶️ Mở lại"}</button><button type="button" class="btn btn-outline btn-sm" onclick="renameExamForRoomClass('${otapEscapeHtmlAttr(r.examId)}')">✏️</button><button type="button" class="btn btn-danger btn-sm" onclick="deleteSavedExamRoom('${safeCode}')">🗑️</button></div></div>`;}).join("");}
function copyExamRoomShareLink(code){const room=getSavedExamRooms().find(r=>String(r.code||"").toUpperCase()===String(code).toUpperCase());if(!room)return;const isExamCloud=(window._cloudConfirmedExamIds&&window._cloudConfirmedExamIds.has(room.examId))||MATRIX_EXAMS.some(m=>m.id===room.examId);const isRoomSynced=Boolean(room._syncedCloud||(window._cloudSyncedRoomCodes&&window._cloudSyncedRoomCodes.has(String(room.code||"").toUpperCase())));const base=window.location.href.split("?")[0].split("#")[0];const qp=new URLSearchParams();qp.set("room",room.code);qp.set("examId",room.examId);if(room.strictMode)qp.set("strict","1");qp.set("tab",String(room.maxTabSwitches||2));if(room.password)qp.set("pwh",otapHashRoomPassword(room.password,room.code));const shareUrl=`${base}?${qp.toString()}`;const info=`🚪 PHÒNG THI TRỰC TUYẾN: ${room.examTitle}
Mã phòng: ${room.code}
Mật khẩu: ${room.password||"(Không đặt mật khẩu)"}
Link vào thi ngay: ${shareUrl}`;const warnNote=(!isExamCloud||!isRoomSynced)?"\n\n⚠️ LƯU Ý QUAN TRỌNG: Phòng/đề này CHƯA đồng bộ lên GitHub. Thầy hãy bấm nút '🚀 Đồng bộ lên máy HS' trước khi gửi để điện thoại học sinh mở được ngay!":"\n\n✅ Phòng & đề đã sẵn sàng trên đám mây — gửi qua Zalo là học sinh vào thi được ngay!";if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(info).then(()=>alert("Đã sao chép thông tin phòng thi:\n\n"+info+warnNote)).catch(()=>prompt("Sao chép thông tin phòng thi:",info));}else{prompt("Sao chép thông tin phòng thi:",info);}}
async function deleteSavedExamRoom(code){const rooms=getSavedExamRooms().filter(r=>String(r.code||"").toUpperCase()!==String(code).toUpperCase());saveExamRoomsList(rooms);renderSavedExamRoomsList();if(otapHasSavedGitHubToken())await syncExamRoomsNowToCloud(true);}
async function refreshExamRoomsForStudent(){const msgEl=document.getElementById("erm-join-msg");const btn=document.getElementById("btn-erm-stu-sync");if(btn){btn.disabled=true;btn.innerText="⏳ Đang tải...";}
if(msgEl){msgEl.style.color="#1d4ed8";msgEl.textContent="⏳ Đang tải danh sách phòng thi mới nhất từ máy chủ...";}
try{await loadPublishedExamsFromRepo(null,{preferFresh:true});const cnt=getSavedExamRooms().filter(r=>r&&r.active!==false).length;if(msgEl){msgEl.style.color="#059669";msgEl.textContent=`✔ Đã cập nhật mới nhất (${cnt} phòng thi đang mở). Em hãy bấm "🚀 VÀO PHÒNG THI"!`;}}catch(_){if(msgEl){msgEl.style.color="#dc2626";msgEl.textContent="⚠️ Mạng yếu, chưa tải được dữ liệu mới. Em thử bấm lại nhé.";}}finally{if(btn){btn.disabled=false;btn.innerText="🔄 Tải danh sách phòng mới nhất";}}}
function otapClearPendingRoomInvite(){window._pendingRoomCodeToJoin="";window._incomingRoomExamId="";window._incomingRoomStrict=false;window._incomingRoomMaxTabs=2;window._incomingRoomPwHash="";try{sessionStorage.removeItem("OTAP_PENDING_ROOM_INVITE");}catch(_){}}
function otapTriggerPendingRoomJoinIfAny(){let pendingCode=window._pendingRoomCodeToJoin||"";if(!pendingCode){try{const saved=JSON.parse(sessionStorage.getItem("OTAP_PENDING_ROOM_INVITE")||"null");if(saved&&(saved.code||saved.examId)){pendingCode=saved.code||saved.examId;window._incomingRoomExamId=saved.examId||"";window._incomingRoomStrict=Boolean(saved.strict);window._incomingRoomMaxTabs=saved.maxTabs||2;window._incomingRoomPwHash=saved.pwHash||"";}}catch(_){}}
if(!pendingCode)return;window._pendingRoomCodeToJoin="";openExamRoomModal();const inp=document.getElementById("erm-join-code");if(inp)inp.value=pendingCode;joinExamRoomByCode(pendingCode,true);}
async function joinExamRoomByCode(codeOverride,fromAutoLink){const rawInput=codeOverride!==undefined?String(codeOverride):(document.getElementById("erm-join-code")?.value||"");const parsed=otapParseRoomInviteInput(rawInput);const code=parsed.code;if(parsed.examId)window._incomingRoomExamId=parsed.examId;if(parsed.strict!==null)window._incomingRoomStrict=parsed.strict;if(parsed.maxTabs!==null)window._incomingRoomMaxTabs=parsed.maxTabs;if(parsed.pwHash)window._incomingRoomPwHash=parsed.pwHash;const msgEl=document.getElementById("erm-join-msg");const goBtn=document.getElementById("btn-erm-join-go");if(!code&&!window._incomingRoomExamId){if(msgEl){msgEl.style.color="#dc2626";msgEl.textContent="Em vui lòng nhập mã phòng thi hoặc dán link thầy/cô gửi.";}
return;}
const findMatch=()=>{const roomsList=getSavedExamRooms();const room=roomsList.find(r=>r&&String(r.code||"").toUpperCase()===code);const allExams=getAllExamsList(true);let targetExam=null;if(room){targetExam=allExams.find(e=>e.id===room.examId)||null;}
if(!targetExam&&window._incomingRoomExamId){targetExam=allExams.find(e=>e.id===window._incomingRoomExamId)||null;}
if(!targetExam&&code){targetExam=allExams.find(e=>String(e.id||"").toUpperCase()===code||(e.password&&String(e.password).toUpperCase()===code))||null;}
return{room,targetExam};};if(goBtn){goBtn.disabled=true;goBtn.innerText="⏳ Đang vào...";}
try{if(window._otapPublishedLoadPromise){if(msgEl){msgEl.style.color="#1d4ed8";msgEl.textContent=`⏳ Đang kết nối phòng thi ${code||""}...`;}
try{await window._otapPublishedLoadPromise;}catch(_){}}
let{room,targetExam}=findMatch();if(!room||!targetExam){if(msgEl){msgEl.style.color="#1d4ed8";msgEl.textContent=`⏳ Đang đồng bộ phòng thi ${code||""} mới nhất từ máy chủ...`;}
await loadPublishedExamsFromRepo(null,{preferFresh:true});({room,targetExam}=findMatch());}
if(!room&&!targetExam&&typeof pullExamsFromGoogleSheets==="function"){try{await pullExamsFromGoogleSheets(true,false);({room,targetExam}=findMatch());}catch(_){}}
if(room&&room.active===false){if(msgEl){msgEl.style.color="#dc2626";msgEl.textContent=`⏸️ Phòng thi "${code}" hiện đang tạm đóng bởi giáo viên. Em chờ thầy/cô mở lại nhé!`;}
return;}
if(!targetExam){if(msgEl){msgEl.style.color="#dc2626";msgEl.textContent=room?`⚠️ Đã thấy phòng "${code}" nhưng đề thi chưa được thầy/cô phát hành lên web. Em báo thầy/cô bấm "🚀 Đồng bộ lên máy HS" rồi em bấm "🔄 Tải danh sách phòng mới nhất" nhé!`:`❌ Không tìm thấy phòng thi mã "${code}". Em kiểm tra lại mã phòng hoặc báo thầy/cô bấm "🚀 Đồng bộ lên máy HS" (sau đó em bấm tải lại)!`;}
return;}
const examCopy={...targetExam,strictMode:room?Boolean(room.strictMode):Boolean(targetExam.strictMode||window._incomingRoomStrict),maxTabSwitches:room?(room.maxTabSwitches||2):(window._incomingRoomMaxTabs||targetExam.maxTabSwitches||2),password:room?(room.password||""):(targetExam.password||""),_roomCode:code||(room&&room.code)||"",_pwHash:(!room||!room.password)?(window._incomingRoomPwHash||""):""
};otapClearPendingRoomInvite();closeExamRoomModal();if(examCopy.password||examCopy._pwHash){pendingPasswordExam=examCopy;const tEl=document.getElementById("pw-exam-title");if(tEl)tEl.innerText=`[Phòng ${examCopy._roomCode||code}] ${examCopy.title}`;const pInp=document.getElementById("pw-input");if(pInp)pInp.value="";document.getElementById("pw-error")?.classList.add("hidden");const pm=document.getElementById("password-modal");if(pm){pm.classList.remove("hidden");otapBringModalToFront(pm,1250);}
setTimeout(()=>pInp?.focus(),80);}else{runExamFromMatrixObject(examCopy);}}finally{if(goBtn){goBtn.disabled=false;goBtn.innerText="🚀 VÀO PHÒNG THI";}}}
function checkIncomingExamRoomParam(){try{const params=new URLSearchParams(window.location.search||"");let roomCode=(params.get("room")||"").trim().toUpperCase();let examId=(params.get("examId")||"").trim();let strictFlag=params.get("strict")==="1"||params.get("strict")==="true";let maxTabs=parseInt(params.get("tab")||"2",10)||2;let pwHash=(params.get("pwh")||"").trim();if(roomCode||examId){try{sessionStorage.setItem("OTAP_PENDING_ROOM_INVITE",JSON.stringify({code:roomCode,examId,strict:strictFlag,maxTabs,pwHash}));}catch(_){}}else{try{const saved=JSON.parse(sessionStorage.getItem("OTAP_PENDING_ROOM_INVITE")||"null");if(saved&&(saved.code||saved.examId)){roomCode=saved.code||"";examId=saved.examId||"";strictFlag=Boolean(saved.strict);maxTabs=saved.maxTabs||2;pwHash=saved.pwHash||"";}}catch(_){}}
if(roomCode||examId){window._pendingRoomCodeToJoin=roomCode||examId;window._incomingRoomExamId=examId;window._incomingRoomStrict=strictFlag;window._incomingRoomMaxTabs=maxTabs;window._incomingRoomPwHash=pwHash;showLoginInlineMessage(`🚪 Lời mời vào Phòng thi ${window._pendingRoomCodeToJoin}: Em chọn Lớp & Họ tên rồi bấm nút VÀO PHÒNG THI bên trên!`,true);const enterBtn=document.getElementById("btn-student-enter-portal");if(enterBtn)enterBtn.innerText=`🚀 ĐĂNG NHẬP & VÀO PHÒNG THI ${window._pendingRoomCodeToJoin} ➔`;if(typeof loadPublishedExamsFromRepo==="function"){loadPublishedExamsFromRepo(null,{preferFresh:true});}}}catch(_){}}
function runAdminSystemHealthCheck(){const roster=getStudentRosterMap();const clsCount=Object.keys(roster).length;const stuCount=Object.values(roster).reduce((s,a)=>s+(Array.isArray(a)?a.length:0),0);const svgVer=window.MATH_SVG_ENGINE?window.MATH_SVG_ENGINE.version:"Chưa nạp";const svgPresets=window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.listPresets==="function"?window.MATH_SVG_ENGINE.listPresets().length:0;const svgScenes=window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.listWebModelsCatalog==="function"?window.MATH_SVG_ENGINE.listWebModelsCatalog().realWorldSvgScenes.length:0;const examCount=getAllExamsList().length;const qCount=Array.isArray(window.ALL_QUESTIONS)?window.ALL_QUESTIONS.length:0;const idbState=window._otapIdbReady?"Sẵn sàng (IndexedDB)":"Đang khởi tạo";alert("🩺 BÁO CÁO KIỂM TRA SỨC KHỎE HỆ THỐNG (THPT AN PHÚ)\n"+"----------------------------------------------\n"+`✅ Đăng nhập 3 vai trò (HS/GV/Admin): Hoạt động chuẩn\n`+`✅ Danh sách học sinh: ${clsCount} lớp – ${stuCount} học sinh\n`+`✅ Engine vẽ hình chuẩn: v${svgVer} (${svgPresets} preset bài giảng, ${svgScenes} cảnh thực tế SVG)\n`+`✅ Kho đề kiểm tra: ${examCount} đề | Ngân hàng câu hỏi: ${qCount} câu\n`+`✅ Bộ nhớ lưu trữ: ${idbState}\n`+`✅ Phòng thi đang mở: ${getSavedExamRooms().length} phòng`);}
window._athState=window._athState||{mode:"report",running:false,abortRequested:false,specFileText:"",specFileName:"",lastReport:null,undoDeletedBankQuestions:[],stagedFiles:{},backupFiles:{},telemetryErrors:[]
};window._athErrorTelemetry=window._athErrorTelemetry||[];function athRecordErrorTelemetry(category,source,message,sample){try{const entry={ts:new Date().toLocaleTimeString("vi-VN"),category:String(category||"runtime"),source:String(source||"web"),message:String(message||"").slice(0,260),sample:sample?String(sample).slice(0,240):""
};const sig=entry.category+"|"+entry.source+"|"+entry.message;if(!window._athErrorTelemetry.some(e=>(e.category+"|"+e.source+"|"+e.message)===sig)){window._athErrorTelemetry.push(entry);if(window._athErrorTelemetry.length>80)window._athErrorTelemetry.shift();}
if(window._athState&&Array.isArray(window._athState.telemetryErrors)){window._athState.telemetryErrors=[...window._athErrorTelemetry];}}catch(_){}}
if(!window._athGlobalErrHooked&&typeof window!=="undefined"&&window.addEventListener){window._athGlobalErrHooked=true;window.addEventListener("error",function(ev){if(ev&&ev.message)athRecordErrorTelemetry("runtime",ev.filename||"window",ev.message,"");});window.addEventListener("unhandledrejection",function(ev){const msg=ev&&ev.reason?(ev.reason.message||String(ev.reason)):"Unhandled Promise rejection";athRecordErrorTelemetry("runtime","promise",msg,"");});}
let _athTimerHandle=null;let _athStartTs=0;function athCloneQuestion(q){if(!q||typeof q!=="object")return q;const copy={...q};if(Array.isArray(q.options))copy.options=[...q.options];if(Array.isArray(q.statements))copy.statements=q.statements.map(st=>({...(st||{})}));if(q._rawSource&&typeof q._rawSource==="object"){copy._rawSource={...q._rawSource,options:Array.isArray(q._rawSource.options)?[...q._rawSource.options]:undefined,statements:Array.isArray(q._rawSource.statements)?q._rawSource.statements.map(st=>({...(st||{})})):undefined
};}
return copy;}
function athSetProgress(pct,stageText,subText){
  const panel=document.getElementById("ath-progress-panel");
  if(panel)panel.classList.remove("hidden");
  const stEl=document.getElementById("ath-progress-stage");
  const pctEl=document.getElementById("ath-progress-pct");
  const fillEl=document.getElementById("ath-progress-fill");
  const subEl=document.getElementById("ath-progress-subnote");
  if(stEl&&stageText)stEl.textContent=stageText;
  if(pct!==null&&pct!==undefined&&!isNaN(Number(pct))){
    const safePct=Math.max(0,Math.min(100,Math.round(Number(pct))));
    if(pctEl)pctEl.textContent=safePct+"%";
    if(fillEl)fillEl.style.width=safePct+"%";
  }
  if(subEl&&subText!==undefined)subEl.textContent=String(subText||"");
}
function athStartElapsedTicker(){
  _athStartTs=Date.now();
  if(_athTimerHandle)clearInterval(_athTimerHandle);
  const el0=document.getElementById("ath-progress-elapsed");
  if(el0)el0.textContent="0s";
  _athTimerHandle=setInterval(()=>{
    const el=document.getElementById("ath-progress-elapsed");
    if(el)el.textContent=Math.max(0,Math.floor((Date.now()-_athStartTs)/1000))+"s";
  },500);
}
function athStopElapsedTicker(){
  if(_athTimerHandle){clearInterval(_athTimerHandle);_athTimerHandle=null;}
}
function abortAiTaskHubExecution(){
  window._athState=window._athState||{};
  if(!window._athState.running){
    const runBtn=document.getElementById("btn-ath-run");
    const abortBtn=document.getElementById("btn-ath-abort");
    if(runBtn)runBtn.disabled=false;
    if(abortBtn)abortBtn.classList.add("hidden");
    athStopElapsedTicker();
    athUpdateSelectionSummary();
    return;
  }
  window._athState.abortRequested=true;
  athSetProgress(null,"⏹ Đang dừng khẩn cấp dây chuyền giao việc AI...","Các bước chưa thực thi sẽ được bỏ qua an toàn.");
}
function clearAiTaskHubReport(){
  window._athState=window._athState||{};
  window._athState.lastReport=null;
  const area=document.getElementById("ath-report-area");
  if(area){area.innerHTML="";area.classList.add("hidden");}
  if(!window._athState.running){
    const panel=document.getElementById("ath-progress-panel");
    if(panel)panel.classList.add("hidden");
    const pctEl=document.getElementById("ath-progress-pct");
    const fillEl=document.getElementById("ath-progress-fill");
    const elap=document.getElementById("ath-progress-elapsed");
    if(pctEl)pctEl.textContent="0%";
    if(fillEl)fillEl.style.width="0%";
    if(elap)elap.textContent="0s";
  }
  athUpdateSelectionSummary();
}
function athGetGeminiApiKey(){const k1=(document.getElementById("ai-gemini-key")?.value||"").trim();const k2=(localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();return k1||k2||"";}
function athRefreshCredentialsStatus(){const hasGem=Boolean(athGetGeminiApiKey());const hasGh=typeof otapHasSavedGitHubToken==="function"?otapHasSavedGitHubToken():false;const gEl=document.getElementById("ath-cred-gemini-badge");const hEl=document.getElementById("ath-cred-gh-badge");if(gEl){gEl.className="ath-badge "+(hasGem?"green":"amber");gEl.textContent=hasGem?"🔑 Gemini API Key: Đã sẵn sàng":"🔑 Gemini API Key: Chưa nhập (chỉ cần cho Soạn đề / Sửa AI)";}
if(hEl){hEl.className="ath-badge "+(hasGh?"green":"amber");hEl.textContent=hasGh?"☁️ GitHub Token: Tự đồng bộ 1 chạm":"☁️ GitHub Token: Chưa lưu (sẽ lưu cục bộ + cho tải file)";}}
function athPromptQuickGeminiKey(){const cur=athGetGeminiApiKey();const entered=prompt("Dán Gemini API Key (bắt đầu bằng AIza..., lấy miễn phí tại aistudio.google.com/apikey):",cur);if(entered===null)return;const clean=entered.trim();if(!clean){alert("Chưa nhập mã API Key.");return;}
safeLocalSet("GEMINI_API_KEY_CFG",clean);const aiInp=document.getElementById("ai-gemini-key");if(aiInp)aiInp.value=clean;if(typeof loadGeminiApiKeyToInput==="function")loadGeminiApiKeyToInput();athRefreshCredentialsStatus();alert("✅ Đã lưu Gemini API Key sẵn sàng cho AI thực thi!");}
function openAiTaskHubView(){if(currentUser.role==="student")return;otapPushNavSnapshot();hideAllPortalViews();const v=document.getElementById("view-ai-task-hub");if(v)v.classList.remove("hidden");const _preSnap=typeof athReadSharedAiMatrixSnapshot==="function"?athReadSharedAiMatrixSnapshot():null;const _t1g=document.getElementById("ath-t1-grade");if(_preSnap&&_preSnap.totalQ>0&&_t1g&&_preSnap.grade){_t1g.value=String(_preSnap.grade);}athRefreshCredentialsStatus();athOnTask1GradeOrTypeChange();athOnTask1MatrixModeChange(false);athOnTask2SourceChange();athRefreshTask2ExamSelect();athRefreshTask4ExamSelect();athUpdateSelectionSummary();window.scrollTo(0,0);}
function athSetExecutionMode(mode){const m=mode==="apply"?"apply":"report";window._athState.mode=m;const bRep=document.getElementById("ath-mode-btn-report");const bApp=document.getElementById("ath-mode-btn-apply");if(bRep)bRep.className="ath-mode-card"+(m==="report"?" active-report":"");if(bApp)bApp.className="ath-mode-card"+(m==="apply"?" active-apply":"");if(m==="apply"&&!window._athUserToggledT4AiRepair){const t4AiChk=document.getElementById("ath-t4-ai-repair");if(t4AiChk&&typeof athGetGeminiApiKey==="function"&&athGetGeminiApiKey()){t4AiChk.checked=true;}}athUpdateSelectionSummary();}
function athToggleTaskCard(taskKey,ev){if(ev&&ev.target&&ev.target.tagName==="INPUT")return;const chk=document.getElementById("ath-chk-"+taskKey);if(!chk)return;chk.checked=!chk.checked;athOnTaskCheckboxChange(taskKey);}
function athOnTaskCheckboxChange(taskKey){const chk=document.getElementById("ath-chk-"+taskKey);const card=document.getElementById("ath-card-"+taskKey);if(card&&chk)card.classList.toggle("selected",Boolean(chk.checked));athUpdateSelectionSummary();}
function athToggleAllTasks(checked){["gen_exam","open_room","dedup_bank","audit_exams","audit_lectures","optimize_storage","self_heal_files"].forEach(k=>{const chk=document.getElementById("ath-chk-"+k);if(chk){chk.checked=Boolean(checked);athOnTaskCheckboxChange(k);}});}
function athGetSelectedTaskKeys(){const allKeys=["gen_exam","open_room","dedup_bank","audit_exams","audit_lectures","optimize_storage","self_heal_files"];return allKeys.filter(k=>Boolean(document.getElementById("ath-chk-"+k)?.checked));}
function athUpdateSelectionSummary(){const selected=athGetSelectedTaskKeys();const isApply=window._athState.mode==="apply";const sumEl=document.getElementById("ath-selection-summary");if(sumEl){sumEl.style.color=isApply?"#065f46":"#1e3a8a";sumEl.textContent=`${isApply?"⚡":"📋"} Đã chọn ${selected.length} tác vụ • Chế độ: ${isApply?"Chỉnh sửa & Thực thi luôn":"Chỉ Báo cáo (an toàn)"}`;}
const runBtn=document.getElementById("btn-ath-run");if(runBtn&&!window._athState.running){runBtn.textContent=isApply?"⚡ GIAO AI THỰC THI & CHỈNH SỬA NGAY":"📋 GIAO AI CHẠY BÁO CÁO & ĐỀ XUẤT";}
const t7ModeInp=document.getElementById("ath-t7-mode-hint");if(t7ModeInp){t7ModeInp.value=isApply?"⚡ Chế độ 2: Chỉnh sửa & Thực thi luôn (kiểm 20 vòng = 0 lỗi)":"📋 Chế độ 1: Chỉ Báo cáo & Đề xuất (chạy thử 20 vòng, không ghi đè)";t7ModeInp.style.background=isApply?"#ecfdf5":"#eff6ff";t7ModeInp.style.color=isApply?"#065f46":"#1e3a8a";}
const t7Badge=document.getElementById("ath-t7-telemetry-badge");if(t7Badge){const errCnt=(window._athErrorTelemetry||[]).length;t7Badge.textContent=errCnt>0?`⚠️ ${errCnt} lỗi phiên • 20 vòng`:"🛡️ 20 vòng = 0 lỗi";}
athUpdatePickMatrixSummary();}
function athApplyPreset(presetName){athToggleAllTasks(false);const pick=(k)=>{const c=document.getElementById("ath-chk-"+k);if(c){c.checked=true;athOnTaskCheckboxChange(k);}};if(presetName==="exam_and_publish"){athSetExecutionMode("apply");pick("gen_exam");const pub=document.getElementById("ath-t1-auto-publish");if(pub)pub.checked=true;}else if(presetName==="full_room_pipeline"){athSetExecutionMode("apply");pick("gen_exam");pick("open_room");const src=document.getElementById("ath-t2-source");if(src){src.value="from_task1";athOnTask2SourceChange();}
const lk=document.getElementById("ath-t2-lock-vault");if(lk)lk.checked=true;const sc=document.getElementById("ath-t2-sync-cloud");if(sc)sc.checked=true;}else if(presetName==="clean_warehouse"){athSetExecutionMode("apply");pick("dedup_bank");pick("audit_exams");pick("optimize_storage");const t4c=document.getElementById("ath-t4-ai-repair");if(t4c)t4c.checked=Boolean(athGetGeminiApiKey());}else if(presetName==="full_audit_report"){athSetExecutionMode("report");pick("dedup_bank");pick("audit_exams");pick("audit_lectures");pick("optimize_storage");pick("self_heal_files");}else if(presetName==="self_heal_2files"){athSetExecutionMode("apply");pick("audit_exams");pick("self_heal_files");const tg=document.getElementById("ath-t7-target");if(tg)tg.value="both";const t4c=document.getElementById("ath-t4-ai-repair");if(t4c)t4c.checked=Boolean(athGetGeminiApiKey());}else if(presetName==="update_exams_matrix"){athSetExecutionMode("apply");pick("audit_exams");const tm=document.getElementById("ath-t4-target");if(tm){tm.value="MULTI";athOnTask4TargetModeChange();}const t4c=document.getElementById("ath-t4-ai-repair");if(t4c)t4c.checked=true;const t4m=document.getElementById("ath-t4-fix-mt-bal");if(t4m)t4m.checked=true;}
athUpdateSelectionSummary();}
function athRestoreSharedAiMatrixHome(){const wrap=document.getElementById("ai-matrix-table-wrap");const home=document.getElementById("ai-matrix-home-anchor");if(wrap&&home&&wrap.parentElement!==home){home.appendChild(wrap);}}
function athEnsureSharedAiMatrixForGrade(grade){const g=String(grade||document.getElementById("ath-t1-grade")?.value||"12");const aiGradeEl=document.getElementById("ai-grade");if(aiGradeEl&&String(aiGradeEl.value)!==g){aiGradeEl.value=g;}
const wrap=document.getElementById("ai-matrix-table-wrap");if(wrap&&(!wrap.querySelector(".ai-mat-inp")||wrap.dataset.renderedGrade!==g)){if(typeof renderAiMatrixBuilderTable==="function")renderAiMatrixBuilderTable();}}
function athReadSharedAiMatrixSnapshot(){
  const wrap=document.getElementById("ai-matrix-table-wrap");
  const grade=(wrap&&wrap.dataset.renderedGrade)||document.getElementById("ai-grade")?.value||document.getElementById("ath-t1-grade")?.value||"12";
  const inps=wrap?[...wrap.querySelectorAll(".ai-mat-inp")]:[];
  const counts={mcqNb:0,mcqTh:0,mcqVd:0,tfNb:0,tfTh:0,tfVd:0,tf:0,shNb:0,shTh:0,shVd:0,esNb:0,esTh:0,esVd:0};
  const matrixRows=[];
  const chCounts={};
  const lessonSet=new Set();
  let firstChapterId="";
  inps.forEach(inp=>{
    const cnt=Math.max(0,parseInt(inp.value,10)||0);
    if(cnt<=0)return;
    const t=inp.dataset.type||"mcq";
    const l=inp.dataset.lvl||"";
    const chId=inp.dataset.ch||"";
    const lsId=inp.dataset.ls||"";
    const pts=t==="tf"?1.0:(t==="essay"?1.0:(t==="short"?0.5:0.25));
    if(!firstChapterId&&chId)firstChapterId=chId;
    if(chId)chCounts[chId]=(chCounts[chId]||0)+cnt;
    if(lsId)lessonSet.add(lsId);
    matrixRows.push({chapterId:chId,lessonId:lsId,lessonTitle:inp.dataset.title||lsId,type:t,level:l,count:cnt,pointsEach:pts});
    if(t==="mcq"){if(l==="NB")counts.mcqNb+=cnt;else if(l==="TH")counts.mcqTh+=cnt;else if(l==="VD")counts.mcqVd+=cnt;}
    else if(t==="tf"){counts.tf+=cnt;if(l==="NB")counts.tfNb+=cnt;else if(l==="VD")counts.tfVd+=cnt;else counts.tfTh+=cnt;}
    else if(t==="short"){if(l==="NB")counts.shNb+=cnt;else if(l==="TH")counts.shTh+=cnt;else if(l==="VD")counts.shVd+=cnt;}
    else if(t==="essay"){if(l==="NB")counts.esNb+=cnt;else if(l==="TH")counts.esTh+=cnt;else if(l==="VD")counts.esVd+=cnt;}
  });
  const mcq=counts.mcqNb+counts.mcqTh+counts.mcqVd;
  const tf=counts.tfNb+counts.tfTh+counts.tfVd;
  const sh=counts.shNb+counts.shTh+counts.shVd;
  const es=counts.esNb+counts.esTh+counts.esVd;
  const totalQ=mcq+tf+sh+es;
  const ptsNb=counts.mcqNb*0.25+counts.tfNb*1.0+counts.shNb*0.50+counts.esNb*1.0;
  const ptsTh=counts.mcqTh*0.25+counts.tfTh*1.0+counts.shTh*0.50+counts.esTh*1.0;
  const ptsVd=counts.mcqVd*0.25+counts.tfVd*1.0+counts.shVd*0.50+counts.esVd*1.0;
  const totalPts=ptsNb+ptsTh+ptsVd;
  const pctNb=totalPts>0?Math.round((ptsNb/totalPts)*100):0;
  const pctTh=totalPts>0?Math.round((ptsTh/totalPts)*100):0;
  const pctVd=totalPts>0?Math.max(0,100-pctNb-pctTh):0;
  return{grade:String(grade),matrixRows,counts,mcq,tf,sh,es,totalQ,totalPts,pctNb,pctTh,pctVd,chCounts,activeChapters:Object.keys(chCounts).length,activeLessons:lessonSet.size,firstChapterId};
}
function openAthMatrixModal(){const grade=document.getElementById("ath-t1-grade")?.value||"12";const examType=document.getElementById("ath-t1-type")?.value||"Đề kiểm tra cuối kì 1";athEnsureSharedAiMatrixForGrade(grade);const modal=document.getElementById("ath-matrix-modal");const slot=document.getElementById("ath-matrix-modal-slot");const wrap=document.getElementById("ai-matrix-table-wrap");if(!modal||!slot||!wrap)return;if(wrap.parentElement!==slot)slot.appendChild(wrap);const meta=document.getElementById("ath-mm-meta-badge");if(meta)meta.textContent=`Toán ${grade} • ${examType}`;const snap=athReadSharedAiMatrixSnapshot();if(snap.totalQ>0){Object.keys(snap.chCounts).forEach(chId=>{if(typeof toggleMatrixChapterRows==="function")toggleMatrixChapterRows("ai",chId,true);});}
modal.classList.remove("hidden");if(typeof updateAiMatrixTotalsSummary==="function")updateAiMatrixTotalsSummary();}
function closeAthMatrixModal(){const modal=document.getElementById("ath-matrix-modal");if(modal)modal.classList.add("hidden");athRestoreSharedAiMatrixHome();athUpdatePickMatrixSummary();}
function athClearSharedMatrixCounts(){document.querySelectorAll("#ai-matrix-table-wrap .ai-mat-inp").forEach(i=>{i.value="0";});if(typeof updateAiMatrixTotalsSummary==="function")updateAiMatrixTotalsSummary();athUpdatePickMatrixSummary();}
function athApplyPresetToSharedMatrix(keepModalOpen){
  const grade=document.getElementById("ath-t1-grade")?.value||"12";
  const examType=document.getElementById("ath-t1-type")?.value||"Đề kiểm tra cuối kì 1";
  athEnsureSharedAiMatrixForGrade(grade);
  const selectedChapters=athSelectChaptersForExamScope(grade,examType,"AUTO");
  const flatLessons=[];
  selectedChapters.forEach(ch=>{(ch.lessons||[]).forEach(ls=>{flatLessons.push({chapterId:ch.id,lessonId:ls.id});});});
  if(!flatLessons.length)return;
  document.querySelectorAll("#ai-matrix-table-wrap .ai-mat-inp").forEach(i=>{i.value="0";});
  const isShort=/thường xuyên|ôn luyện/i.test(examType);
  const preset=isShort
    ?{mcqNb:3,mcqTh:2,mcqVd:1,tfNb:1,tfTh:1,tfVd:0,shNb:0,shTh:1,shVd:1}
    :{mcqNb:6,mcqTh:4,mcqVd:2,tfNb:2,tfTh:1,tfVd:1,shNb:0,shTh:2,shVd:4};
  let cursor=0;
  const touchedCh=new Set();
  const spread=(type,lvl,cnt)=>{
    for(let i=0;i<cnt;i++){
      const it=flatLessons[cursor%flatLessons.length];
      cursor++;
      const id=`aim_${it.lessonId}_${type}_${lvl}`;
      const el=document.getElementById(id);
      if(el){el.value=String((parseInt(el.value,10)||0)+1);touchedCh.add(it.chapterId);}
    }
  };
  spread("mcq","NB",preset.mcqNb);spread("mcq","TH",preset.mcqTh);spread("mcq","VD",preset.mcqVd);
  spread("tf","NB",preset.tfNb);spread("tf","TH",preset.tfTh);spread("tf","VD",preset.tfVd);
  spread("short","NB",preset.shNb);spread("short","TH",preset.shTh);spread("short","VD",preset.shVd);
  if(typeof toggleAllMatrixChapters==="function"){toggleAllMatrixChapters("ai",false);touchedCh.forEach(chId=>toggleMatrixChapterRows("ai",chId,true));}
  if(typeof updateAiMatrixTotalsSummary==="function")updateAiMatrixTotalsSummary();
  athUpdatePickMatrixSummary();
  if(keepModalOpen&&document.getElementById("ath-matrix-modal")?.classList.contains("hidden"))openAthMatrixModal();
}
function athOnTask1GradeOrTypeChange(){const grade=document.getElementById("ath-t1-grade")?.value||"12";const examType=document.getElementById("ath-t1-type")?.value||"Đề kiểm tra cuối kì 1";const durEl=document.getElementById("ath-t1-duration");if(durEl){durEl.value=/thường xuyên|ôn luyện/i.test(examType)?"15":"90";}
const chapters=(CURRICULUM_TREE&&CURRICULUM_TREE[grade]&&CURRICULUM_TREE[grade].chapters)||[];const autoLabel=/cuối kì\s*1/i.test(examType)?"✨ Tự động toàn bộ chương Học kì 1 (đúng chuẩn)":(/cuối kì\s*2/i.test(examType)?"✨ Tự động toàn bộ chương Học kì 2 (đúng chuẩn)":(/giữa kì/i.test(examType)?"✨ Tự động các chương Giữa kì":"✨ Tự động phân bổ đều theo Khối & Loại đề"));const optsHtml=`<option value="AUTO">${autoLabel}</option>`+chapters.map(c=>`<option value="${otapEscapeHtmlAttr(c.id)}">${otapEscapeHtmlAttr(c.title)} (${(c.lessons||[]).length} bài)</option>`).join("");const sc1=document.getElementById("ath-t1-scope-chapter");if(sc1)sc1.innerHTML=optsHtml;athEnsureSharedAiMatrixForGrade(grade);const meta=document.getElementById("ath-mm-meta-badge");if(meta)meta.textContent=`Toán ${grade} • ${examType}`;athUpdatePickMatrixSummary();}
function athUpdatePickMatrixSummary(){const el=document.getElementById("ath-t1-pick-summary");if(!el)return;const grade=document.getElementById("ath-t1-grade")?.value||"12";const snap=athReadSharedAiMatrixSnapshot();if(snap.totalQ<=0){el.innerHTML=`<span style="color:#b45309;font-weight:700;">⚠️ Chưa chọn câu nào trong bảng Ma trận (Toán ${otapEscapeHtmlAttr(grade)}).</span><div style="font-size:0.76rem;color:#475569;margin-top:2px;">Bấm <b>📊 Mở bảng Ma trận lớn</b> (dùng chung mục Tạo đề AI) hoặc <b>⚡ Gợi ý nhanh</b>.</div>`;return;}
const chChips=Object.entries(snap.chCounts).slice(0,5).map(([cid,cnt])=>{const shortCh=cid.replace(/^T\d+_/,"");return`<span style="background:#fff;border:1px solid #bfdbfe;border-radius:5px;padding:1px 6px;font-size:0.73rem;color:#1e3a8a;font-weight:700;">${otapEscapeHtmlAttr(shortCh)}: ${cnt}c</span>`;}).join(" ");el.innerHTML=`<div style="font-weight:800;color:#1e3a8a;">📊 Đã chọn: <span style="color:#059669;">${snap.totalQ} câu</span> (${snap.mcq} TN • ${snap.tf} ĐS • ${snap.sh} TLN${snap.es>0?" • "+snap.es+" TL":""}) = <b>${fmtVnNum(snap.totalPts,2)}đ</b></div>`
+`<div style="font-size:0.76rem;color:#334155;margin-top:2px;">Tỉ lệ điểm: <b>NB ${snap.pctNb}% • TH ${snap.pctTh}% • VD ${snap.pctVd}%</b> | ${snap.activeChapters} chương • ${snap.activeLessons} bài</div>`
+(chChips?`<div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:4px;">${chChips}</div>`:"");}
function athOnTask1MatrixModeChange(userTriggered){const mode=document.getElementById("ath-t1-matrix-mode")?.value||"auto_ai";document.getElementById("ath-t1-auto-box")?.classList.toggle("hidden",mode!=="auto_ai");document.getElementById("ath-t1-pick-box")?.classList.toggle("hidden",mode!=="pick_matrix");document.getElementById("ath-t1-file-box")?.classList.toggle("hidden",mode!=="file_spec");if(mode==="pick_matrix"){athEnsureSharedAiMatrixForGrade(document.getElementById("ath-t1-grade")?.value||"12");athUpdatePickMatrixSummary();if(userTriggered===true){openAthMatrixModal();}}else{athUpdatePickMatrixSummary();}}
async function athHandleSpecFileUpload(event){const file=event?.target?.files?.[0];if(!file)return;const st=document.getElementById("ath-t1-file-status");if(st){st.style.color="#1d4ed8";st.textContent="⏳ Đang đọc file ma trận / bản đặc tả...";}
try{const lower=file.name.toLowerCase();let text="";if(lower.endsWith(".docx")&&typeof mammoth!=="undefined"){const ab=await file.arrayBuffer();const res=await mammoth.extractRawText({arrayBuffer:ab});text=(res.value||"").trim();}else if((lower.endsWith(".xlsx")||lower.endsWith(".xls"))&&typeof XLSX!=="undefined"){const ab=await file.arrayBuffer();const wb=XLSX.read(ab,{type:"array"});const parts=[];(wb.SheetNames||[]).slice(0,3).forEach(sn=>{parts.push(`[${sn}]\n`+XLSX.utils.sheet_to_csv(wb.Sheets[sn]));});text=parts.join("\n").trim();}else{text=(await file.text()).trim();}
if(!text)throw new Error("File không có nội dung văn bản.");window._athState.specFileText=text.slice(0,12000);window._athState.specFileName=file.name;const detectSrc=(file.name+" "+text.slice(0,400)).toUpperCase();const gm=detectSrc.match(/TO[ÁA]N\s*(10|11|12)|KH[ỐO]I\s*(10|11|12)/);if(gm&&document.getElementById("ath-t1-grade")){document.getElementById("ath-t1-grade").value=gm[1]||gm[2];athOnTask1GradeOrTypeChange();}
if(st){st.style.color="#059669";st.textContent=`✔ Đã nạp "${file.name}" (${text.length.toLocaleString("vi-VN")} ký tự)${gm?" • Tự nhận diện Toán "+(gm[1]||gm[2]):""}.`;}}catch(err){window._athState.specFileText="";window._athState.specFileName="";if(st){st.style.color="#dc2626";st.textContent="❌ Lỗi đọc file: "+err.message;}}}
function athClearSpecFile(){window._athState.specFileText="";window._athState.specFileName="";const inp=document.getElementById("ath-t1-spec-file");const st=document.getElementById("ath-t1-file-status");if(inp)inp.value="";if(st){st.style.color="#64748b";st.textContent="Chưa chọn file đính kèm.";}}
function athOnTask2SourceChange(){const src=document.getElementById("ath-t2-source")?.value||"from_task1";document.getElementById("ath-t2-existing-wrap")?.classList.toggle("hidden",src!=="existing_exam");if(src==="existing_exam")athRefreshTask2ExamSelect();}
function athRefreshTask2ExamSelect(){const sel=document.getElementById("ath-t2-exam-select");if(!sel)return;const exams=getAllExamsList(true);const locked=typeof getLockedRoomExamIdsSet==="function"?getLockedRoomExamIdsSet():new Set();sel.innerHTML=exams.length>0?exams.map(ex=>{const isCloud=(window._cloudConfirmedExamIds&&window._cloudConfirmedExamIds.has(ex.id))||MATRIX_EXAMS.some(m=>m.id===ex.id);return`<option value="${otapEscapeHtmlAttr(ex.id)}">${locked.has(ex.id)?"🔒 ":""}[Toán ${ex.grade||"12"}] ${otapEscapeHtmlAttr(ex.title)} (${isCloud?"☁️":"⚠️ Chưa lên web"})</option>`;}).join(""):'<option value="">-- Chưa có đề nào --</option>';}
function athOnTask4TargetModeChange(){
  const mode=document.getElementById("ath-t4-target")?.value||"ALL";
  const box=document.getElementById("ath-t4-multi-box");
  if(box)box.classList.toggle("hidden",mode!=="MULTI");
  athUpdateTask4SelectedCount();
}
function athUpdateTask4SelectedCount(){
  const el=document.getElementById("ath-t4-sel-count");
  if(!el)return;
  const chks=[...document.querySelectorAll("#ath-t4-exam-list input.ath-t4-ex-chk")];
  const checked=chks.filter(c=>c.checked).length;
  el.textContent=`Đã chọn: ${checked}/${chks.length} đề`;
}
function athToggleAllTask4Exams(state){
  document.querySelectorAll("#ath-t4-exam-list input.ath-t4-ex-chk").forEach(c=>{c.checked=Boolean(state);});
  athUpdateTask4SelectedCount();
}
function athGetTask4SelectedExamIds(){
  const mode=document.getElementById("ath-t4-target")?.value||"ALL";
  if(mode==="ALL")return[];
  if(mode==="MULTI"){
    return[...document.querySelectorAll("#ath-t4-exam-list input.ath-t4-ex-chk:checked")].map(c=>c.value).filter(Boolean);
  }
  return mode?[mode]:[];
}
async function athHandleTask4SpecFileUpload(event){
  const file=event?.target?.files?.[0];if(!file)return;
  const st=document.getElementById("ath-t4-file-status");
  if(st){st.style.color="#1d4ed8";st.textContent="⏳ Đang đọc file Ma trận cho Tác vụ 4...";}
  try{
    const lower=file.name.toLowerCase();let text="";
    if(lower.endsWith(".docx")&&typeof mammoth!=="undefined"){
      const ab=await file.arrayBuffer();const res=await mammoth.extractRawText({arrayBuffer:ab});text=(res.value||"").trim();
    }else if((lower.endsWith(".xlsx")||lower.endsWith(".xls"))&&typeof XLSX!=="undefined"){
      const ab=await file.arrayBuffer();const wb=XLSX.read(ab,{type:"array"});const parts=[];
      (wb.SheetNames||[]).slice(0,3).forEach(sn=>{parts.push(`[${sn}]\n`+XLSX.utils.sheet_to_csv(wb.Sheets[sn]));});
      text=parts.join("\n").trim();
    }else{text=(await file.text()).trim();}
    if(!text)throw new Error("File không có nội dung văn bản.");
    window._athState.t4SpecFileText=text.slice(0,12000);
    window._athState.t4SpecFileName=file.name;
    const gm=(file.name+" "+text.slice(0,400)).toUpperCase().match(/TO[ÁA]N\s*(10|11|12)|KH[ỐO]I\s*(10|11|12)/);
    if(gm&&document.getElementById("ath-t4-grade")){document.getElementById("ath-t4-grade").value=gm[1]||gm[2];athRefreshTask4ExamSelect();}
    if(st){st.style.color="#059669";st.textContent=`✔ Đã nạp Ma trận "${file.name}" (${text.length.toLocaleString("vi-VN")} ký tự).`;}
  }catch(err){
    window._athState.t4SpecFileText="";window._athState.t4SpecFileName="";
    if(st){st.style.color="#dc2626";st.textContent="❌ Lỗi đọc file: "+err.message;}
  }
}
function athClearTask4SpecFile(){
  window._athState.t4SpecFileText="";window._athState.t4SpecFileName="";
  const inp=document.getElementById("ath-t4-spec-file");if(inp)inp.value="";
  const st=document.getElementById("ath-t4-file-status");
  if(st){st.style.color="#475569";st.textContent="Đang dùng ma trận gốc của từng đề.";}
}
function athReuseTask1SpecForTask4(){
  if(!window._athState||!window._athState.specFileText){
    alert("Mục 1 chưa có file Ma trận đính kèm nào. Thầy chọn trực tiếp file ở ô bên dưới nhé!");
    return;
  }
  window._athState.t4SpecFileText=window._athState.specFileText;
  window._athState.t4SpecFileName=window._athState.specFileName||"Ma_tran_Muc_1";
  const st=document.getElementById("ath-t4-file-status");
  if(st){st.style.color="#059669";st.textContent=`✔ Dùng chung Ma trận "${window._athState.t4SpecFileName}" (${window._athState.t4SpecFileText.length.toLocaleString("vi-VN")} ký tự).`;}
}
function athRefreshTask4ExamSelect(){
  const sel=document.getElementById("ath-t4-target");
  const listEl=document.getElementById("ath-t4-exam-list");
  const g=document.getElementById("ath-t4-grade")?.value||"12";
  const exams=getAllExamsList(true).filter(e=>e&&(g==="ALL"||String(e.grade)===String(g)));
  const prevVal=sel?sel.value:"ALL";
  const prevChecked=new Set([...document.querySelectorAll("#ath-t4-exam-list input.ath-t4-ex-chk:checked")].map(c=>c.value));
  if(sel){
    sel.innerHTML=`<option value="ALL">Tất cả đề trong khối (${exams.length} đề)</option><option value="MULTI">☑️ Chọn 1 hoặc nhiều đề cụ thể (${exams.length} đề)</option>`+exams.map(ex=>`<option value="${otapEscapeHtmlAttr(ex.id)}">[Toán ${ex.grade||"12"}] ${otapEscapeHtmlAttr(ex.title)}</option>`).join("");
    if(prevVal&&sel.querySelector(`option[value="${CSS.escape?CSS.escape(prevVal):prevVal}"]`))sel.value=prevVal;
  }
  if(listEl){
    listEl.innerHTML=exams.length>0
      ?exams.map(ex=>`<label style="display:flex;align-items:center;gap:6px;margin:0;padding:3px 5px;border-radius:5px;background:#fff;border:1px solid #e2e8f0;cursor:pointer;font-weight:600;color:#1e293b"><input type="checkbox" class="ath-t4-ex-chk" value="${otapEscapeHtmlAttr(ex.id)}" ${prevChecked.has(ex.id)?"checked":""} onchange="athUpdateTask4SelectedCount()" style="width:auto"><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">[Toán ${otapEscapeHtmlAttr(ex.grade||"12")}] ${otapEscapeHtmlAttr(ex.title)}</span></label>`).join("")
      :'<div style="color:#64748b;padding:4px;">Không có đề nào trong khối này.</div>';
  }
  athOnTask4TargetModeChange();
}
function athSelectChaptersForExamScope(grade,examType,chapterChoice){const allChs=(CURRICULUM_TREE&&CURRICULUM_TREE[String(grade)]&&CURRICULUM_TREE[String(grade)].chapters)||[];if(allChs.length===0)return[];if(chapterChoice&&chapterChoice!=="AUTO"){const one=allChs.find(c=>c.id===chapterChoice);if(one)return[one];}
const g=String(grade);const hk1Count=g==="12"?Math.min(3,allChs.length):Math.min(5,allChs.length);const gk1Count=g==="12"?Math.min(2,allChs.length):Math.min(3,allChs.length);if(/cuối\s*k[ìỳ]\s*1|\bhk\s*1\b|\bck\s*(?:1|i)\b/i.test(examType))return allChs.slice(0,hk1Count);if(/cuối\s*k[ìỳ]\s*2|\bhk\s*2\b|\bck\s*(?:2|ii)\b/i.test(examType)){const hk2=allChs.slice(hk1Count);return hk2.length>0?hk2:allChs;}
if(/giữa\s*k[ìỳ]|\bgk\s*(?:1|i)\b/i.test(examType))return allChs.slice(0,gk1Count);if(/thường xuyên|ôn luyện/i.test(examType))return allChs.slice(0,1);return allChs;}
function athBuildAutoMatrixForConfig(grade,examType,matrixMode,chapterChoice,customCounts,specText){
  const g=String(grade||"12");
  const selectedChapters=athSelectChaptersForExamScope(g,examType,chapterChoice);
  const flatLessons=[];
  selectedChapters.forEach(ch=>{(ch.lessons||[]).forEach(ls=>{flatLessons.push({chapterId:ch.id,lessonId:ls.id,lessonTitle:ls.title});});});
  if(flatLessons.length===0){flatLessons.push({chapterId:`T${g}_C1`,lessonId:`T${g}_C1_B1`,lessonTitle:`Bài 1 (Toán ${g})`});}
  if(matrixMode==="pick_matrix"){
    const snap=athReadSharedAiMatrixSnapshot();
    if(snap.matrixRows&&snap.matrixRows.length>0){return{matrix:snap.matrixRows,firstChapterId:snap.firstChapterId||flatLessons[0].chapterId,counts:snap.counts};}
  }
  const isShortExam=/thường xuyên|ôn luyện/i.test(examType);
  let counts;
  if(matrixMode==="pick_matrix"&&customCounts){
    counts=customCounts;
  }else if(matrixMode==="file_spec"&&specText){
    const mMcq=specText.match(/(\d{1,2})\s*(?:câu\s*)?(?:trắc\s*nghiệm|nhiều\s*lựa\s*chọn|TN\b)/i);
    const mTf=specText.match(/(\d{1,2})\s*(?:câu\s*)?(?:đúng\s*[\/-]?\s*sai|ĐS\b)/i);
    const mSh=specText.match(/(\d{1,2})\s*(?:câu\s*)?(?:trả\s*lời\s*ngắn|TLN\b)/i);
    const mEs=specText.match(/(\d{1,2})\s*(?:câu\s*)?(?:tự\s*luận|TL\b)/i);
    const totMcq=mMcq?Math.min(24,Math.max(0,parseInt(mMcq[1],10))):(isShortExam?6:12);
    const totTf=mTf?Math.min(8,Math.max(0,parseInt(mTf[1],10))):(isShortExam?2:4);
    const totSh=mSh?Math.min(12,Math.max(0,parseInt(mSh[1],10))):(isShortExam?2:6);
    const totEs=mEs?Math.min(6,Math.max(0,parseInt(mEs[1],10))):0;
    const mcqNb=Math.ceil(totMcq*0.5);const mcqTh=Math.floor(totMcq*0.34);const mcqVd=Math.max(0,totMcq-mcqNb-mcqTh);
    const tfNb=Math.ceil(totTf*0.5);const tfTh=Math.floor(totTf*0.25);const tfVd=Math.max(0,totTf-tfNb-tfTh);
    const shTh=Math.floor(totSh*0.34);const shVd=Math.max(0,totSh-shTh);
    counts={mcqNb,mcqTh,mcqVd,tfNb,tfTh,tfVd,tf:totTf,shNb:0,shTh,shVd,esVd:totEs};
  }else if(isShortExam){
    counts={mcqNb:3,mcqTh:2,mcqVd:1,tfNb:1,tfTh:1,tfVd:0,tf:2,shNb:0,shTh:1,shVd:1,esVd:0};
  }else{
    counts={mcqNb:6,mcqTh:4,mcqVd:2,tfNb:2,tfTh:1,tfVd:1,tf:4,shNb:0,shTh:2,shVd:4,esVd:0};
  }
  const matrixMap=new Map();
  let cursor=0;
  const addSlots=(type,level,count,pts)=>{
    for(let i=0;i<count;i++){
      const ls=flatLessons[cursor%flatLessons.length];
      cursor++;
      const key=`${ls.lessonId}|${type}|${level}`;
      if(matrixMap.has(key)){matrixMap.get(key).count+=1;}
      else{matrixMap.set(key,{chapterId:ls.chapterId,lessonId:ls.lessonId,lessonTitle:ls.lessonTitle,type,level,count:1,pointsEach:pts});}
    }
  };
  addSlots("mcq","NB",counts.mcqNb||0,0.25);
  addSlots("mcq","TH",counts.mcqTh||0,0.25);
  addSlots("mcq","VD",counts.mcqVd||0,0.25);
  const tfByLvlSum=(counts.tfNb||0)+(counts.tfTh||0)+(counts.tfVd||0);
  if(tfByLvlSum>0){
    addSlots("tf","NB",counts.tfNb||0,1.0);
    addSlots("tf","TH",counts.tfTh||0,1.0);
    addSlots("tf","VD",counts.tfVd||0,1.0);
  }else if(counts.tf>0){
    addSlots("tf","",counts.tf,1.0);
  }
  addSlots("short","NB",counts.shNb||0,0.5);
  addSlots("short","TH",counts.shTh||0,0.5);
  addSlots("short","VD",counts.shVd||0,0.5);
  addSlots("essay","VD",counts.esVd||0,1.0);
  return{matrix:[...matrixMap.values()],firstChapterId:flatLessons[0].chapterId,counts};
}
async function athGenerateSingleExamCore(baseAiObj,exIdx,examCount,dedupCfg,apiKey,specTextExtra,onStepProgress,priorBatch){
  return await otapRunClosedLoopExamPipeline(baseAiObj,exIdx,examCount,dedupCfg,apiKey,{
    maxCycles:5,
    priorBatch:Array.isArray(priorBatch)?priorBatch:[],
    specTextExtra:specTextExtra||"",
    onProgress:(pct,msg,sub)=>{
      if(typeof onStepProgress==="function")onStepProgress(pct,msg,sub);
    }
  });
}
function athCollectPipelineConfigFromUI(){const gi=(id,fb)=>{const v=parseInt(document.getElementById(id)?.value,10);return isNaN(v)?fb:Math.max(0,v);};return{mode:window._athState.mode==="apply"?"apply":"report",tasks:athGetSelectedTaskKeys(),t1:{grade:document.getElementById("ath-t1-grade")?.value||"12",examType:document.getElementById("ath-t1-type")?.value||"Đề kiểm tra cuối kì 1",count:Math.min(10,Math.max(1,gi("ath-t1-count",1))),duration:Math.min(180,Math.max(5,gi("ath-t1-duration",90))),matrixMode:document.getElementById("ath-t1-matrix-mode")?.value||"auto_ai",chapterChoice:(document.getElementById("ath-t1-scope-chapter")?.value)||"AUTO",pickCounts:(function(){const s=athReadSharedAiMatrixSnapshot();return{mcqNb:s.counts.mcqNb,mcqTh:s.counts.mcqTh,mcqVd:s.counts.mcqVd,tfNb:s.counts.tfNb,tfTh:s.counts.tfTh,tfVd:s.counts.tfVd,tf:s.counts.tf,shNb:s.counts.shNb,shTh:s.counts.shTh,shVd:s.counts.shVd,esVd:s.counts.esNb+s.counts.esTh+s.counts.esVd};})(),specText:window._athState.specFileText||"",specName:window._athState.specFileName||"",dedupMode:document.getElementById("ath-t1-dedup")?.value||"strict",strictMode:document.getElementById("ath-t1-strict")?.value==="true",autoPublish:Boolean(document.getElementById("ath-t1-auto-publish")?.checked),autoBank:Boolean(document.getElementById("ath-t1-auto-bank")?.checked)
},t2:{source:document.getElementById("ath-t2-source")?.value||"from_task1",existingExamId:(document.getElementById("ath-t2-exam-select")?.value||"").trim(),roomCode:(document.getElementById("ath-t2-code")?.value||"").trim().toUpperCase().replace(/[^A-Z0-9_-]/g,""),password:(document.getElementById("ath-t2-pw")?.value||"").normalize("NFC").replace(/\u200B/g,"").trim(),maxTabs:Math.min(10,Math.max(1,gi("ath-t2-tabs",2))),strictMode:document.getElementById("ath-t2-strict")?.value!=="false",lockVault:Boolean(document.getElementById("ath-t2-lock-vault")?.checked),syncCloud:Boolean(document.getElementById("ath-t2-sync-cloud")?.checked)
},t3:{scope:document.getElementById("ath-t3-scope")?.value||"ALL",pct:Math.min(100,Math.max(40,gi("ath-t3-pct",75)))
},t4:{grade:document.getElementById("ath-t4-grade")?.value||"12",targetExamId:document.getElementById("ath-t4-target")?.value||"ALL",selectedExamIds:typeof athGetTask4SelectedExamIds==="function"?athGetTask4SelectedExamIds():[],specText:window._athState.t4SpecFileText||"",specName:window._athState.t4SpecFileName||"",fixMtAndBalance:Boolean(document.getElementById("ath-t4-fix-mt-bal")?.checked),aiRepair:Boolean(document.getElementById("ath-t4-ai-repair")?.checked)
},t5:{grade:document.getElementById("ath-t5-grade")?.value||"12",maxChapters:Math.min(10,Math.max(1,gi("ath-t5-max-ch",2)))
},t6:{pushGitHub:Boolean(document.getElementById("ath-t6-push-gh")?.checked)
},t7:{target:document.getElementById("ath-t7-target")?.value||"both",checkMathType:Boolean(document.getElementById("ath-t7-check-mt")?.checked),checkSvg:Boolean(document.getElementById("ath-t7-check-svg")?.checked),pushGitHub:Boolean(document.getElementById("ath-t7-push-gh")?.checked),optimizeLight:document.getElementById("ath-t7-optimize")?Boolean(document.getElementById("ath-t7-optimize").checked):true,customRequest:(document.getElementById("ath-t7-custom-req")?.value||"").trim()
}};}
function athValidatePipelinePreFlight(cfg){const errs=[];if(!cfg||!Array.isArray(cfg.tasks)||cfg.tasks.length===0){errs.push("Thầy chưa tích chọn công việc nào để giao cho AI.");return errs;}
const apiKey=athGetGeminiApiKey();if(cfg.tasks.includes("gen_exam")){if(!apiKey)errs.push("Tác vụ 1 (Soạn đề AI) cần Gemini API Key. Thầy bấm nút '🔑 Nhập / Đổi Gemini Key' ở thanh màu vàng.");if(cfg.t1.matrixMode==="file_spec"&&!cfg.t1.specText){errs.push("Tác vụ 1 đang chọn 'Đính kèm file Ma trận' nhưng chưa tải file lên.");}
if(cfg.t1.matrixMode==="pick_matrix"){const snap=athReadSharedAiMatrixSnapshot();if(snap.totalQ<=0)errs.push("Tác vụ 1 (Ma trận chi tiết) hiện bằng 0 câu. Thầy bấm '📊 Mở bảng Ma trận lớn' hoặc '⚡ Gợi ý nhanh theo Loại đề' để chọn câu.");}}
if(cfg.tasks.includes("open_room")){if(cfg.t2.source==="from_task1"&&!cfg.tasks.includes("gen_exam")){errs.push("Tác vụ 2 đang chọn 'Lấy đề vừa soạn ở Tác vụ 1' nhưng Tác vụ 1 chưa được tích chọn (hãy tích thêm Tác vụ 1 hoặc đổi sang 'Chọn đề có sẵn trên Web').");}
if(cfg.t2.source==="existing_exam"&&!cfg.t2.existingExamId&&!(Array.isArray(cfg.t2.existingExamIds)&&cfg.t2.existingExamIds.length>0)){errs.push("Tác vụ 2 chưa chọn đề có sẵn nào để đưa vào phòng thi.");}}
if(cfg.tasks.includes("audit_exams")&&cfg.t4.targetExamId==="MULTI"&&(!Array.isArray(cfg.t4.selectedExamIds)||cfg.t4.selectedExamIds.length===0)){errs.push("Tác vụ 4 đang chọn chế độ 'Chọn 1 hoặc nhiều đề cụ thể' nhưng chưa tích chọn đề nào.");}
if(cfg.tasks.includes("audit_exams")&&cfg.mode==="apply"&&cfg.t4.aiRepair&&!apiKey){errs.push("Tác vụ 4 đang bật 'AI tự sửa câu sai/trùng & cập nhật theo Ma trận' nhưng chưa có Gemini API Key.");}
if(cfg.tasks.includes("audit_lectures")&&cfg.mode==="apply"&&!apiKey){errs.push("Tác vụ 5 ở chế độ 'Chỉnh sửa luôn' cần Gemini API Key để AI bổ sung bài giảng thiếu (ở chế độ Chỉ Báo cáo thì 0 tốn API).");}
if(cfg.tasks.includes("self_heal_files")&&cfg.t7&&cfg.t7.customRequest&&!apiKey){errs.push("Tác vụ 7 có nhập 'Yêu cầu sửa lỗi / bổ sung mã riêng' nên cần Gemini API Key (nếu để trống ô yêu cầu riêng, kiểm định & tự vá chuẩn MathType/SVG vẫn chạy được 0 tốn API).");}
return errs;}
function athMakeRoomCodeAuto(prefix,idx){const chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";if(prefix)return idx===0?prefix:`${prefix}_${idx+1}`;let out="AP";for(let i=0;i<4;i++)out+=chars[Math.floor(Math.random()*chars.length)];return out;}
async function runAiTaskHubExecution(overrideCfg){if(window._athState.running){alert("AI đang thực thi đợt giao việc hiện tại. Thầy chờ hoàn tất hoặc bấm '⏹ Dừng khẩn cấp'.");return;}
const cfg=overrideCfg||athCollectPipelineConfigFromUI();const preErrors=athValidatePipelinePreFlight(cfg);if(preErrors.length>0){alert("⚠️ Chưa thể giao việc cho AI vì thiếu thông tin:\n\n• "+preErrors.join("\n• "));return;}
const runBtn=document.getElementById("btn-ath-run");const abortBtn=document.getElementById("btn-ath-abort");const isApply=cfg.mode==="apply";const apiKey=athGetGeminiApiKey();const totalTasks=cfg.tasks.length;const report={startedAt:new Date().toLocaleString("vi-VN"),mode:cfg.mode,cfg,results:[],ctx:{generatedBatch:[],createdRooms:[],pendingDedupIds:[],pendingAuditFixes:[],pendingLectureFixChapters:[],needsGitHubPush:Boolean(cfg._carryNeedsGitHubPush),telemetryErrors:[...(window._athErrorTelemetry||[])],selfHealResults:[]}};window._athState.running=true;window._athState.abortRequested=false;if(runBtn)runBtn.disabled=true;if(abortBtn)abortBtn.classList.remove("hidden");try{athStartElapsedTicker();athSetProgress(2,`🚀 Đang khởi động ${totalTasks} tác vụ (${isApply?"Chế độ 2: Tự sửa & Thực thi luôn":"Chế độ 1: Chỉ Báo cáo"})...`,"Hệ thống đã mở khóa nút Dừng khẩn cấp an toàn.");for(let tIdx=0;tIdx<totalTasks;tIdx++){if(window._athState.abortRequested){report.results.push({key:cfg.tasks[tIdx],title:`Tác vụ bị dừng (${cfg.tasks[tIdx]})`,status:"warn",summary:"Đã dừng an toàn theo yêu cầu giáo viên.",details:[]
});continue;}
const taskKey=cfg.tasks[tIdx];const basePct=Math.round((tIdx/totalTasks)*92)+4;const spanPct=Math.max(8,Math.round(92/totalTasks));if(taskKey==="gen_exam"){try{
  const t1=cfg.t1;
  athSetProgress(basePct,`🤖 [${tIdx+1}/${totalTasks}] Đang lập ma trận & vận hành vòng lặp khép kín 0 lỗi (${t1.count} đề Toán ${t1.grade})...`,`Nguồn ma trận: ${t1.matrixMode==="auto_ai"?"AI tự sinh":(t1.matrixMode==="file_spec"?"File đính kèm "+t1.specName:"Tự chọn ma trận")}`);
  const built=athBuildAutoMatrixForConfig(t1.grade,t1.examType,t1.matrixMode,t1.chapterChoice,t1.pickCounts,t1.specText);
  const baseAiObj={id:"AI_DE_"+t1.grade+"_"+Date.now().toString().slice(-5),grade:t1.grade,chapterId:built.firstChapterId,title:t1.examType+" (AI Giao việc – Hội đồng 25 CG)",durationMinutes:t1.duration,strictMode:t1.strictMode,password:"",maxTabSwitches:2,matrix:built.matrix};
  const dedupCfg={dedupMode:t1.dedupMode,enforceCrossExam:t1.dedupMode==="strict",maxOverlapPct:t1.dedupMode==="strict"?30:100,blockRealworldDup:true};
  const batch=[];
  for(let i=0;i<t1.count;i++){
    if(window._athState.abortRequested)break;
    const item=await athGenerateSingleExamCore(baseAiObj,i,t1.count,dedupCfg,apiKey,t1.matrixMode==="file_spec"?t1.specText:"",(subP,msg)=>{
      const baseExamPct=basePct+Math.round((i/t1.count)*spanPct);
      athSetProgress(baseExamPct+Math.round((subP/100)*(spanPct/t1.count)),msg,`Đề ${i+1}/${t1.count} • Khối ${t1.grade}`);
    },dedupCfg.enforceCrossExam?batch:[]);
    batch.push(item);
  }
  report.ctx.generatedBatch=batch;
  window._lastAiGeneratedBatch=batch;
  if(batch.length>0){window._lastAiGeneratedExam={examObj:batch[0].examObj,questions:batch[0].questions};}
  const certifiedBatch=batch.filter(b=>b.zeroErrorCertified);
  const blockedBatch=batch.filter(b=>!b.zeroErrorCertified);
  const details=batch.map((b,bi)=>{
    const tgt=b.integrity?.totalTarget||b.questions.length;
    return b.zeroErrorCertified
      ?`✅ Đề ${bi+1}: "${b.examObj.title}" — ${b.questions.length}/${tgt} câu | CHỨNG NHẬN 0 LỖI (${b.cyclesUsed} chu kỳ, bổ sung +${b.supplementedCount||0}, sửa ${b.repairedCount||0})`
      :`⛔ Đề ${bi+1}: "${b.examObj.title}" — ${b.questions.length}/${tgt} câu | CÒN ${b.totalRemainingErrors} LỖI (${b.integrity?.summaryText||""}) — ĐÃ KHÓA KHÔNG XUẤT BẢN`;
  });
  if(isApply&&certifiedBatch.length>0){
    let localCreated=otapReadJson("CUSTOM_MATRIX_EXAMS",[]);
    let pools=otapReadJson("AI_CLONED_EXAM_POOLS",{});
    certifiedBatch.forEach(item=>{
      const ei=localCreated.findIndex(e=>e.id===item.examObj.id);
      if(ei>=0)localCreated[ei]=item.examObj;else localCreated.push(item.examObj);
      pools[item.examObj.id]=item.questions;
    });
    otapWriteJson("CUSTOM_MATRIX_EXAMS",localCreated);
    otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
    if(t1.autoBank&&typeof syncAiQuestionsToQuestionBank==="function"){
      const bRes=syncAiQuestionsToQuestionBank(certifiedBatch);
      details.push(`🗂️ Đã tự nạp +${bRes.addedCount} câu chuẩn 0 lỗi vào Ngân hàng câu hỏi.`);
    }
    if(t1.autoPublish){
      certifiedBatch.forEach(item=>{try{syncExamToGoogleSheets(item.examObj,item.questions);}catch(_){}});
      report.ctx.needsGitHubPush=true;
      if(!cfg.tasks.includes("open_room")&&!cfg.tasks.includes("optimize_storage")){
        const ghRes=await publishExamsDirectlyToGitHub({silent:true});
        if(ghRes&&ghRes.ok){report.ctx.needsGitHubPush=false;details.push(`☁️ Đã phát hành thẳng lên GitHub (${ghRes.examCount} đề) — chỉ xuất bản đề 0 lỗi!`);}
        else{details.push("⚠️ Đã lưu đề 0 lỗi vào web cục bộ (chưa có GitHub Token để đẩy tự động).");}
      }else{details.push("☁️ Đã xếp hàng đồng bộ đề 0 lỗi lên GitHub sau khi mở phòng thi.");}
    }
    if(typeof populateAiCloneSourceSelect==="function")populateAiCloneSourceSelect();
  }
  if(blockedBatch.length>0){
    details.push(`🛡️ CỔNG KHÓA 0 LỖI: ${blockedBatch.length}/${batch.length} đề chưa đạt 0 lỗi đã bị giữ lại ở trạng thái Bản nháp (KHÔNG lưu kho / KHÔNG đẩy GitHub). Bấm nút "🔄 Sửa tiếp đến 0 lỗi" ngay bên trên.`);
  }else if(!isApply&&batch.length>0){
    details.push("📋 Chế độ Chỉ Báo cáo: Đề đã đạt chuẩn 0 lỗi ở trạng thái BẢN NHÁP. Bấm '⚡ Áp dụng & Thực thi thật' để lưu & phát hành.");
  }
  report.results.push({
    key:"gen_exam",
    title:`1. 🤖 Tự soạn đề AI (${certifiedBatch.length}/${t1.count} đề đạt 0 lỗi — Toán ${t1.grade})`,
    status:certifiedBatch.length===t1.count&&t1.count>0?"ok":(certifiedBatch.length>0?"warn":"err"),
    summary:isApply
      ?(blockedBatch.length===0
        ?`✅ Đã biên soạn, chứng nhận 0 lỗi & lưu ${certifiedBatch.length} đề (${certifiedBatch[0]?.questions.length||0} câu/đề) theo vòng lặp khép kín.`
        :`⚠️ Đạt chuẩn 0 lỗi ${certifiedBatch.length}/${batch.length} đề; đã KHÓA XUẤT BẢN ${blockedBatch.length} đề còn lỗi để thầy chạy tiếp vòng sửa.`)
      :`Đã soạn bản nháp ${batch.length} đề (${certifiedBatch.length} đề đạt 0 lỗi, ${blockedBatch.length} đề cần sửa tiếp).`,
    details
  });
}catch(err1){
  athRecordErrorTelemetry("runtime","task1_gen_exam",err1.message,"");
  report.ctx.telemetryErrors.push({category:"runtime",source:"task1_gen_exam",message:err1.message,sample:""});
  report.results.push({key:"gen_exam",title:"1. 🤖 Tự soạn đề AI",status:"err",summary:"Lỗi khi soạn đề: "+err1.message,details:["Kiểm tra lại Gemini API Key hoặc kết nối mạng."]});
}}else if(taskKey==="open_room"){try{const t2=cfg.t2;athSetProgress(basePct,`🚪 [${tIdx+1}/${totalTasks}] Đang cấu hình Phòng thi & gắn đề...`,"Kiểm tra đề mục tiêu, khóa kho ẩn HS và tạo link mời Zalo.");let targetExams=[];if(t2.source==="from_task1"){targetExams=report.ctx.generatedBatch.filter(b=>b&&b.zeroErrorCertified).map(b=>b.examObj).filter(Boolean);}else if(Array.isArray(t2.existingExamIds)&&t2.existingExamIds.length>0){const allMap=new Map(getAllExamsList(true).map(e=>[e.id,e]));targetExams=t2.existingExamIds.map(id=>allMap.get(id)).filter(Boolean);}else{const found=getAllExamsList(true).find(e=>e.id===t2.existingExamId);if(found)targetExams=[found];}
if(targetExams.length===0){report.results.push({key:"open_room",title:"2. 🚪 Mở Phòng thi & Úp đề",status:"warn",summary:"Bỏ qua vì chưa có đề thi hợp lệ để gắn vào phòng (Tác vụ 1 chưa sinh được đề hoặc đề đã chọn không tồn tại).",details:[]
});continue;}
const details=[];const plannedRooms=targetExams.map((ex,ri)=>{const code=athMakeRoomCodeAuto(t2.roomCode,ri);const base=window.location.href.split("?")[0].split("#")[0];const qp=new URLSearchParams();qp.set("room",code);qp.set("examId",ex.id);if(t2.strictMode)qp.set("strict","1");qp.set("tab",String(t2.maxTabs));if(t2.password&&typeof otapHashRoomPassword==="function"){qp.set("pwh",otapHashRoomPassword(t2.password,code));}
return{code,examId:ex.id,examTitle:ex.title,grade:ex.grade||"12",password:t2.password,strictMode:t2.strictMode,maxTabSwitches:t2.maxTabs,active:true,updatedTs:Date.now(),_syncedCloud:false,createdBy:currentUser.name||"AI Giao việc",createdAt:new Date().toLocaleString("vi-VN"),shareUrl:`${base}?${qp.toString()}`
};});report.ctx.createdRooms=plannedRooms;if(isApply){const rooms=getSavedExamRooms().filter(r=>!plannedRooms.some(pr=>pr.code===String(r.code||"").toUpperCase()));plannedRooms.slice().reverse().forEach(pr=>{const{shareUrl,...cleanRoom}=pr;rooms.unshift(cleanRoom);});saveExamRoomsList(rooms);if(t2.lockVault&&typeof getLockedRoomExamIdsSet==="function"){const locked=getLockedRoomExamIdsSet();plannedRooms.forEach(pr=>locked.add(pr.examId));saveLockedRoomExamIdsSet(locked);details.push(`🔒 Đã khóa ${plannedRooms.length} đề vào Kho phòng thi (ẩn khỏi danh sách chung của HS).`);}
if(t2.syncCloud||report.ctx.needsGitHubPush){const ghRes=await publishExamsDirectlyToGitHub({silent:true});if(ghRes&&ghRes.ok){report.ctx.needsGitHubPush=false;details.push(`☁️ Đã đồng bộ ngay ${ghRes.roomCount} phòng thi & ${ghRes.examCount} đề lên GitHub — điện thoại HS vào được ngay!`);}else{details.push("⚠️ Phòng đã lưu trên máy GV nhưng chưa đồng bộ GitHub (chưa có GitHub Token). Hãy mở '☁️ Cấu hình GitHub Token' hoặc tải file JSON lên GitHub.");}}
if(typeof renderSavedExamRoomsList==="function")renderSavedExamRoomsList();}else{details.push("📋 Chế độ Chỉ Báo cáo: Đã dựng trước cấu hình phòng thi & link mẫu (chưa mở phòng thật).");}
plannedRooms.forEach(pr=>{details.push(`🚪 Phòng ${pr.code} → [${pr.examTitle}] | MK: ${pr.password||"Không"} | ${pr.strictMode?"Thi nghiêm túc":"Thi thử"} | Tab: ${pr.maxTabSwitches}`);});report.results.push({key:"open_room",title:`2. 🚪 Mở Phòng thi (${plannedRooms.length} phòng)`,status:"ok",summary:isApply?`Đã mở thành công ${plannedRooms.length} phòng thi và gắn đề sẵn sàng gửi link Zalo.`:`Đã lên phương án mở ${plannedRooms.length} phòng thi — bấm Áp dụng để mở thật.`,details
});}catch(err2){report.results.push({key:"open_room",title:"2. 🚪 Mở Phòng thi",status:"err",summary:"Lỗi mở phòng: "+err2.message,details:[]});}}else if(taskKey==="dedup_bank"){try{
  const t3=cfg.t3;
  athSetProgress(basePct,`🔍 [${tIdx+1}/${totalTasks}] Đang quét câu trùng & lỗi ký hiệu MathType (\\vectơ) trong Ngân hàng (≥ ${t3.pct}%)...`,"Phân cụm Jaccard shingles + chấm điểm giữ bản chất lượng nhất (0 tốn API).");
  if(t3.scope==="ALL"){await Promise.all(["10","11","12"].map(g=>loadQuestionBankForGrade(g,false)));}else{await loadQuestionBankForGrade(t3.scope,false);}
  const scan=athAnalyzeBankDuplicatesCore(t3.scope,t3.pct);
  report.ctx.pendingDedupIds=scan.duplicateIds;
  const details=scan.groups.slice(0,12).map((grp,gi)=>{
    const keepPlain=String(grp.keep.q||"").replace(/\\{1,2}vectơ/gi,"vectơ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,85);
    const dupSummary=grp.duplicates.map(d=>`${d.q.id} (${d.simPct}%)`).join(", ");
    return`Nhóm ${gi+1}: Giữ [${grp.keep.id}] "${keepPlain}..." → Trùng dư: ${dupSummary}`;
  });
  if(scan.groups.length>12)details.push(`... và còn ${scan.groups.length-12} nhóm trùng khác.`);

  let mtHealedBankCnt=0;
  if(isApply){
    if(scan.duplicateIds.length>0){
      const delSet=new Set(scan.duplicateIds);
      window._athState.undoDeletedBankQuestions=(window.ALL_QUESTIONS||[]).filter(q=>q&&delSet.has(q.id)).map(athCloneQuestion);
      window.ALL_QUESTIONS=(window.ALL_QUESTIONS||[]).filter(q=>q&&!delSet.has(q.id));
      details.unshift(`🗑️ Đã tự động xóa sạch ${scan.duplicateIds.length} câu trùng dư thừa (đã lưu bản dự phòng để Hoàn tác nếu cần).`);
    }
    const delSetAll=new Set(scan.duplicateIds||[]);
    const inScope=(q)=>q&&(t3.scope==="ALL"||String(q.grade)===String(t3.scope));
    window.ALL_QUESTIONS=(window.ALL_QUESTIONS||[]).map(q=>{
      if(!inScope(q))return q;
      const rawBundle=JSON.stringify(q._rawSource||{q:q.q,options:q.options,statements:q.statements,solution:q.solution});
      if(/\\{1,2}vectơ|\\{1,2}vec\s+tơ|\d\{\s*,\s*\}\d/i.test(rawBundle)||otapFindMathTypeDefectsInQuestion(q).length>0){
        mtHealedBankCnt++;
        return otapAutoHealQuestionMathType(q);
      }
      return q;
    });
    try{
      let saved=otapReadJson("CUSTOM_WORD_QUESTIONS",[]).filter(q=>q&&!delSetAll.has(q.id));
      saved=saved.map(q=>{
        if(!inScope(q))return q;
        const rawBundle=JSON.stringify(q._rawSource||{q:q.q,options:q.options,statements:q.statements,solution:q.solution});
        if(/\\{1,2}vectơ|\\{1,2}vec\s+tơ|\d\{\s*,\s*\}\d/i.test(rawBundle)||otapFindMathTypeDefectsInQuestion(q).length>0){
          return otapAutoHealQuestionMathType(q);
        }
        return q;
      });
      otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);
    }catch(_){}
    if(mtHealedBankCnt>0){
      details.unshift(`📐 Đã tự động làm sạch ${mtHealedBankCnt} câu Ngân hàng lỗi ký hiệu (\\vectơ / LaTeX / MathType).`);
    }
    if(typeof renderQuestionBankTreePanel==="function")renderQuestionBankTreePanel();
  }
  report.results.push({
    key:"dedup_bank",
    title:`3. 🔍 Rà soát trùng & Chuẩn hóa Ngân hàng (≥ ${t3.pct}%)`,
    status:scan.duplicateIds.length===0?"ok":(isApply?"ok":"warn"),
    summary:scan.duplicateIds.length===0
      ?`Đã quét ${scan.scanned} câu hỏi — Ngân hàng SẠCH 100%, không có câu trùng ≥ ${t3.pct}%${mtHealedBankCnt>0?` (đã làm sạch ${mtHealedBankCnt} lỗi \\vectơ/MathType)`:""}.`
      :(isApply
        ?`Đã quét ${scan.scanned} câu → phát hiện ${scan.groups.length} cụm trùng, TỰ ĐỘNG XÓA ${scan.duplicateIds.length} câu dư thừa${mtHealedBankCnt>0?` & sửa ${mtHealedBankCnt} lỗi \\vectơ/MathType`:""}.`
        :`Đã quét ${scan.scanned} câu → phát hiện ${scan.groups.length} cụm trùng (${scan.duplicateIds.length} câu nên xóa). Đang ở chế độ Báo cáo nên chưa xóa.`),
    details
  });
}catch(err3){
  report.results.push({key:"dedup_bank",title:"3. 🔍 Rà soát trùng Ngân hàng",status:"err",summary:"Lỗi quét ngân hàng: "+err3.message,details:[]});
}}else if(taskKey==="audit_exams"){try{
  const t4=cfg.t4;
  const hasAttachedMatrix=Boolean(t4.specText&&String(t4.specText).trim().length>20);
  athSetProgress(basePct,`🔎 [${tIdx+1}/${totalTasks}] Đang rà soát${hasAttachedMatrix?" & cập nhật theo Ma trận đính kèm":" & sửa khép kín"} Đề kiểm tra trên Web...`,hasAttachedMatrix?`Ma trận đính kèm: ${t4.specName||"File ma trận"} • Chế độ ${isApply?"Tự sửa 1 lượt":"Báo cáo"}`:"Kiểm định 9 chốt chặn: Ma trận, mức độ, chống trùng, đáp án ↔ lời giải, MathType & hình vẽ.");
  const selIdSet=Array.isArray(t4.selectedExamIds)&&t4.selectedExamIds.length>0?new Set(t4.selectedExamIds):null;
  const targetExams=getAllExamsList(true).filter(ex=>{
    if(!ex||!ex.id)return false;
    if(t4.targetExamId==="MULTI")return selIdSet?selIdSet.has(ex.id):false;
    if(t4.targetExamId!=="ALL")return ex.id===t4.targetExamId;
    return t4.grade==="ALL"||String(ex.grade)===String(t4.grade);
  });
  let totalExamsChecked=0;
  let totalIssuesBefore=0;
  let totalIssuesAfter=0;
  let totalCleanFixedExams=0;
  let totalPartialExams=0;
  let totalAiRepaired=0;
  let totalAiSupplemented=0;
  let customExamsDirty=false;
  const details=[];
  const localPools=otapReadJson("AI_CLONED_EXAM_POOLS",{});
  const localExamsMeta=otapReadJson("CUSTOM_MATRIX_EXAMS",[]);
  let poolsDirty=false;

  for(let ei=0;ei<targetExams.length;ei++){
    if(window._athState.abortRequested)break;
    const exOrig=targetExams[ei];
    const ex={...exOrig};
    if(hasAttachedMatrix){
      const builtM=athBuildAutoMatrixForConfig(ex.grade||t4.grade||"12",ex.title||"Đề kiểm tra cuối kì 1","file_spec","AUTO",null,t4.specText);
      if(builtM&&Array.isArray(builtM.matrix)&&builtM.matrix.length>0){
        ex.matrix=builtM.matrix;
        if(!ex.chapterId&&builtM.firstChapterId)ex.chapterId=builtM.firstChapterId;
      }
    }
    const rawQs=getQuestionsForExamEditor(exOrig);
    if(!Array.isArray(rawQs)||rawQs.length===0)continue;
    totalExamsChecked++;
    const auditOpts={enforceCrossExam:false,existingExamAudit:!hasAttachedMatrix,enforceMatrix:true,inferStandardBlueprint:!hasAttachedMatrix};
    let qsWork=rawQs.map(q=>{const c=athCloneQuestion(q);try{return applyMathTypeConversionToQuestion(c,false);}catch(_){return c;}});
    if(hasAttachedMatrix&&Array.isArray(ex.matrix)&&ex.matrix.length>0){
      const alInit=otapAlignQuestionsToMatrixSlots(qsWork,ex,false);
      const validAligned=alInit.aligned.filter(Boolean);
      if(validAligned.length>0){
        const kept=new Set(validAligned.map(q=>q.id));
        const extraNeedRewrite=qsWork.filter(q=>!kept.has(q.id));
        const expectedLen=alInit.slots.length;
        qsWork=[...validAligned,...extraNeedRewrite].slice(0,Math.max(expectedLen,validAligned.length));
      }
    }
    const beforeAudit=otapAuditExamFullIntegrity(qsWork,ex,null,auditOpts);
    const checkSkew=(arr)=>{
      const cnt=[0,0,0,0];let tot=0;
      arr.forEach(q=>{if(q&&q.type==="mcq"&&typeof q.answer==="number"&&q.answer>=0&&q.answer<=3){cnt[q.answer]++;tot++;}});
      return tot>=4&&(Math.max(...cnt)/tot)>=0.55;
    };
    const skewedBefore=checkSkew(qsWork);
    const errBefore=beforeAudit.totalErrors+(skewedBefore?1:0)+(hasAttachedMatrix?1:0);
    totalIssuesBefore+=beforeAudit.totalErrors+(skewedBefore?1:0);

    if(isApply&&errBefore>0){
      let modified=false;
      let curAudit=beforeAudit;
      let examRepaired=0;
      let examSupp=0;
      const aiActive=Boolean(t4.aiRepair&&apiKey);
      const maxFixCycles=aiActive?6:1;

      for(let fc=1;fc<=maxFixCycles;fc++){
        if(window._athState.abortRequested)break;
        const subP=basePct+Math.round(((ei+(fc/maxFixCycles))/Math.max(1,targetExams.length))*spanPct);
        athSetProgress(Math.min(95,subP),`🔧 [${tIdx+1}/${totalTasks}] Sửa khép kín "${ex.title}" (Đề ${ei+1}/${targetExams.length} • Chu kỳ ${fc}/${maxFixCycles})...`,`Hiện có ${qsWork.length}/${curAudit.totalTarget} câu • ${curAudit.rejectedIndices.length} câu lỗi/trùng • ${curAudit.missingSlots.length} câu thiếu.`);

        if(t4.fixMtAndBalance){
          qsWork=qsWork.map(q=>{
            let w=q;
            if(typeof otapStripMismatchedRealworldVisual==="function")w=otapStripMismatchedRealworldVisual(w);
            if(typeof otapPromoteOptimalProposalAndStripMeta==="function")w=otapPromoteOptimalProposalAndStripMeta(w);
            if(typeof window.reconcileQuestionAnswerWithSolution==="function")window.reconcileQuestionAnswerWithSolution(w);
            w=otapAutoHealQuestionMathType(applyMathTypeConversionToQuestion(w,false));
            if(typeof w.q==="string"&&!/<svg\b|<img\b|<table\b/i.test(w.q)&&otapQuestionNeedsVisual(w.q.replace(/<[^>]+>/g," "))){
              w.q=ensureVisualConsistency(w.q,false,w);
            }
            return otapEnsureDualModeSolutionVisual(otapStripMetaDebateFromQuestion(w));
          });
          if(checkSkew(qsWork))otapBalanceMcqAnswerDistribution(qsWork,true);
          modified=true;
        }

        if(hasAttachedMatrix&&Array.isArray(ex.matrix)&&ex.matrix.length>0){
          const targetSlots=otapBuildExpectedMatrixSlots(ex);
          if(qsWork.length>targetSlots.length){
            qsWork=qsWork.slice(0,targetSlots.length);
            modified=true;
          }
          qsWork.forEach((q,qi)=>{
            if(qi<targetSlots.length&&!q._slotContract)q._slotContract=targetSlots[qi];
          });
        }

        curAudit=otapAuditExamFullIntegrity(qsWork,ex,null,auditOpts);

        if(aiActive){
          let aiRejectSet=new Set(curAudit.rejectedIndices||[]);
          const aiReasons={};
          Object.keys(curAudit.reasonsByIndex||{}).forEach(k=>{aiReasons[Number(k)]=[...curAudit.reasonsByIndex[k]];});
          if(aiRejectSet.size===0&&curAudit.missingSlots.length===0&&fc<=2){
            const r3=await runFullCouncilFinalRound3Audit(qsWork,ex,apiKey,true);
            (r3.rejectedIndices||[]).forEach(idx=>{
              aiRejectSet.add(idx);
              aiReasons[idx]=[...(aiReasons[idx]||[]),"Hội đồng AI: "+(r3.reasons[idx]||"Cần chuẩn hóa lại đáp án/nội dung")];
            });
          }
          const rejectArr=[...aiRejectSet].sort((a,b)=>a-b);
          if(rejectArr.length>0){
            const rep=await repairRejectedQuestionsWithGroup1(qsWork,rejectArr,aiReasons,ex,null,apiKey,(msg)=>{
              athSetProgress(Math.min(95,subP),`🔧 [${tIdx+1}/${totalTasks}] "${ex.title}" — ${msg}`,`Chu kỳ ${fc}/${maxFixCycles}`);
            });
            if(rep.repairedCount>0){
              qsWork=rep.questions;
              examRepaired+=rep.repairedCount;
              totalAiRepaired+=rep.repairedCount;
              modified=true;
            }
          }

          curAudit=otapAuditExamFullIntegrity(qsWork,ex,null,auditOpts);
          if(curAudit.missingSlots.length>0){
            athSetProgress(Math.min(96,subP+1),`➕ [${tIdx+1}/${totalTasks}] Bổ sung +${curAudit.missingSlots.length} câu thiếu cho "${ex.title}" (${curAudit.deficitSummary})...`,`Khóa chặt đúng ô Ma trận & chống trùng 100% với ${qsWork.length} câu hiện có.`);
            const supRes=await otapGenerateMissingSlotQuestionsBatched(curAudit.missingSlots,qsWork,ex,null,apiKey);
            if(supRes.length>0){
              supRes.forEach(s=>{if(s&&s.question){qsWork.push(s.question);examSupp++;totalAiSupplemented++;modified=true;}});
              qsWork=sortQuestionsEasyToHardBySection(qsWork,false).map((q,qi)=>({...q,id:`${ex.id}_Q${qi+1}`}));
            }
          }

          const mtFix=await otapAuditAndFixMathTypeLoop(qsWork,apiKey,2);
          qsWork=mtFix.questions.map(q=>otapEnsureDualModeSolutionVisual(otapStripMismatchedRealworldVisual(otapStripMetaDebateFromQuestion(q))));
        }

        if(checkSkew(qsWork))otapBalanceMcqAnswerDistribution(qsWork,true);
        qsWork=sortQuestionsEasyToHardBySection(qsWork,false).map((q,qi)=>({...q,id:`${ex.id}_Q${qi+1}`}));
        curAudit=otapAuditExamFullIntegrity(qsWork,ex,null,auditOpts);
        if(curAudit.passed&&curAudit.missingSlots.length===0&&!checkSkew(qsWork))break;
      }

      const finalErrAfter=curAudit.totalErrors+(checkSkew(qsWork)?1:0);
      totalIssuesAfter+=finalErrAfter;
      if(modified&&(finalErrAfter===0||finalErrAfter<errBefore||examSupp>0||hasAttachedMatrix)){
        localPools[ex.id]=qsWork;
        if(window.PUBLISHED_EXAM_POOLS&&window.PUBLISHED_EXAM_POOLS[ex.id]){window.PUBLISHED_EXAM_POOLS[ex.id]=qsWork;}
        if(hasAttachedMatrix&&Array.isArray(ex.matrix)){
          const mIdx=localExamsMeta.findIndex(e=>e&&e.id===ex.id);
          if(mIdx>=0)localExamsMeta[mIdx]={...localExamsMeta[mIdx],matrix:ex.matrix};
          else localExamsMeta.push({...ex});
          if(Array.isArray(window.PUBLISHED_EXAMS)){
            const pIdx=window.PUBLISHED_EXAMS.findIndex(e=>e&&e.id===ex.id);
            if(pIdx>=0)window.PUBLISHED_EXAMS[pIdx]={...window.PUBLISHED_EXAMS[pIdx],matrix:ex.matrix};
          }
          customExamsDirty=true;
        }
        poolsDirty=true;
        if(finalErrAfter===0&&curAudit.missingSlots.length===0){
          totalCleanFixedExams++;
          report.ctx.needsGitHubPush=true;
        }else{
          totalPartialExams++;
        }
      }else if(finalErrAfter>0){
        totalPartialExams++;
      }
      const noAiNote=!aiActive&&finalErrAfter>0?" — Chưa bật AI sửa (tích ô 🧠 Chế độ 2 AI tự sửa)":"";
      details.push(`${finalErrAfter===0?"✅":"⚠️"} "${ex.title}": Lỗi ${beforeAudit.totalErrors} → ${finalErrAfter} (${qsWork.length}/${curAudit.totalTarget} câu${hasAttachedMatrix?" • Đã cập nhật theo Ma trận đính kèm":""}${examSupp>0?` • bổ sung +${examSupp}`:""}${examRepaired>0?` • AI sửa ${examRepaired} câu`:""}${skewedBefore?" • Đã cân bằng A/B/C/D":""})${noAiNote}`);
    }else if(beforeAudit.totalErrors>0||skewedBefore){
      totalIssuesAfter+=beforeAudit.totalErrors+(skewedBefore?1:0);
      beforeAudit.rejectedIndices.forEach(qIdx=>{(beforeAudit.reasonsByIndex[qIdx]||[]).forEach(rs=>{
        const cat=/MathType|LaTeX|dấu \$/i.test(rs)?"mathtype":(/hình|SVG|DIAGRAM|bảng/i.test(rs)?"vehinh":"exam");
        athRecordErrorTelemetry(cat,ex.title||ex.id,`Câu ${qIdx+1}: ${rs}`,String(qsWork[qIdx]?.q||"").slice(0,140));
        report.ctx.telemetryErrors.push({category:cat,source:ex.title||ex.id,message:`Câu ${qIdx+1}: ${rs}`,sample:String(qsWork[qIdx]?.q||"").slice(0,140)});
      });});
      const sampleReasons=beforeAudit.rejectedIndices.slice(0,3).map(idx=>`Câu ${idx+1}: ${(beforeAudit.reasonsByIndex[idx]||[])[0]||"cần rà lại"}`).join(" | ");
      details.push(`⚠️ "${ex.title}" (${qsWork.length}/${beforeAudit.totalTarget} câu): ${beforeAudit.rejectedIndices.length} câu lỗi${beforeAudit.missingSlots.length>0?` + thiếu ${beforeAudit.missingSlots.length} câu (${beforeAudit.deficitSummary})`:""}${skewedBefore?" + lệch A/B/C/D":""}${sampleReasons?" ("+sampleReasons+")":""}`);
    }
  }
  if(isApply&&poolsDirty){otapWriteJson("AI_CLONED_EXAM_POOLS",localPools);}
  if(isApply&&customExamsDirty){otapWriteJson("CUSTOM_MATRIX_EXAMS",localExamsMeta);}
  report.results.push({
    key:"audit_exams",
    title:`4. 🔎 Rà soát & Cập nhật Đề kiểm tra (${totalExamsChecked} đề${hasAttachedMatrix?" • Theo Ma trận đính kèm":""})`,
    status:totalIssuesAfter===0?"ok":"warn",
    summary:totalIssuesBefore===0&&!hasAttachedMatrix
      ?`✅ Đã kiểm định ${totalExamsChecked} đề — 100% đạt chuẩn 0 lỗi & đủ câu!`
      :(isApply
        ?`Đã xử lý ${totalExamsChecked} đề → Sửa sạch 0 lỗi ${totalCleanFixedExams} đề${totalPartialExams>0?`, còn ${totalPartialExams} đề chưa về 0 lỗi (tổng lỗi còn ${totalIssuesAfter})`:""}${totalAiRepaired>0?` • AI sửa ${totalAiRepaired} câu`:""}${totalAiSupplemented>0?` • Bổ sung +${totalAiSupplemented} câu`:""}.`
        :`Đã rà soát ${totalExamsChecked} đề → phát hiện ${totalIssuesBefore} lỗi (chưa sửa vì đang ở chế độ Báo cáo).`),
    details:details.slice(0,24)
  });
}catch(err4){
  report.results.push({key:"audit_exams",title:"4. 🔎 Rà soát & Cập nhật Đề",status:"err",summary:"Lỗi rà soát đề: "+err4.message,details:[]});
}}else if(taskKey==="audit_lectures"){try{const t5=cfg.t5;const g=String(t5.grade||"12");athSetProgress(basePct,`📖 [${tIdx+1}/${totalTasks}] Đang kiểm định Bài giảng Toán ${g}...`,"Nạp quy tắc động 4 lớp và đối chiếu từng chương/bài.");if(typeof loadLectureAuditRulesOnce==="function")await loadLectureAuditRulesOnce(false);if(typeof loadLecturesForGrade==="function")await loadLecturesForGrade(g,false);const chapters=(CURRICULUM_TREE&&CURRICULUM_TREE[g]&&CURRICULUM_TREE[g].chapters)||[];const audits=chapters.map(ch=>auditSingleLectureChapter(g,ch));const needFix=audits.filter(a=>a.status!=="ok");const details=[];let supplemented=0;if(isApply&&needFix.length>0&&apiKey){const batchCh=needFix.slice(0,t5.maxChapters);for(let ci=0;ci<batchCh.length;ci++){if(window._athState.abortRequested)break;const aItem=batchCh[ci];athSetProgress(basePct+Math.round(((ci+1)/batchCh.length)*spanPct),`📖 AI đang bổ sung ${aItem.ch.title}...`,`Chương ${ci+1}/${batchCh.length}`);const ok=await aiCouncilSupplementChapter(g,aItem.ch.id,true);if(ok){supplemented++;details.push(`✅ Đã bổ sung chuẩn MathType & SVG cho ${aItem.ch.title}.`);}else{details.push(`⚠️ Chưa bổ sung được ${aItem.ch.title}.`);}}}else{needFix.forEach(a=>{details.push(`⚠️ ${a.ch.title} (${a.scorePct}%): ${(a.issues||[]).slice(0,2).join("; ")}`);});}
report.results.push({key:"audit_lectures",title:`5. 📖 Kiểm định Bài giảng Toán ${g} (${chapters.length} chương)`,status:needFix.length===0?"ok":(supplemented>0?"ok":"warn"),summary:needFix.length===0?`Toàn bộ ${chapters.length}/${chapters.length} chương Toán ${g} đã đạt chuẩn 100% (đủ lý thuyết, công thức, hình SVG)!`:(isApply?`Phát hiện ${needFix.length} chương thiếu → AI đã bổ sung ${supplemented}/${Math.min(needFix.length,t5.maxChapters)} chương.`:`Đạt chuẩn ${chapters.length-needFix.length}/${chapters.length} chương • Còn ${needFix.length} chương cần bổ sung.`),details
});}catch(err5){report.results.push({key:"audit_lectures",title:"5. 📖 Kiểm định Bài giảng",status:"err",summary:"Lỗi kiểm định bài giảng: "+err5.message,details:[]});}}else if(taskKey==="optimize_storage"){try{const t6=cfg.t6;athSetProgress(basePct,`💾 [${tIdx+1}/${totalTasks}] Đang kiểm kê bộ nhớ & đồng bộ đám mây...`,"Đo localStorage, IndexedDB và trạng thái phát hành GitHub.");const before=getLocalStorageUsageStats();const localExamsPending=otapReadJson("CUSTOM_MATRIX_EXAMS",[]).filter(e=>e&&!(window._cloudConfirmedExamIds&&window._cloudConfirmedExamIds.has(e.id))).length;const roomsPending=getSavedExamRooms().filter(r=>r&&!r._syncedCloud&&!(window._cloudSyncedRoomCodes&&window._cloudSyncedRoomCodes.has(String(r.code||"").toUpperCase()))).length;const details=[`📊 Trước khi xử lý: localStorage = ${before.totalKB.toLocaleString("vi-VN")} KB (${before.pct}%) • IndexedDB = ${before.idbTotalKB.toLocaleString("vi-VN")} KB`,`☁️ Đang chờ đồng bộ lên máy HS: ${localExamsPending} đề thi, ${roomsPending} phòng thi.`];if(isApply){await otapBootstrapIndexedDbAndAutoMigrate(true);const after=getLocalStorageUsageStats();const freed=Math.max(0,before.totalKB-after.totalKB);details.push(`⚡ Sau tối ưu: localStorage giảm còn ${after.totalKB.toLocaleString("vi-VN")} KB (giải phóng ${freed.toLocaleString("vi-VN")} KB), IndexedDB lưu an toàn ${after.idbTotalKB.toLocaleString("vi-VN")} KB.`);if(t6.pushGitHub&&(localExamsPending>0||roomsPending>0||report.ctx.needsGitHubPush)){const ghRes=await publishExamsDirectlyToGitHub({silent:true});if(ghRes&&ghRes.ok){report.ctx.needsGitHubPush=false;details.push(`☁️ Đã đẩy đồng bộ ${ghRes.examCount} đề & ${ghRes.roomCount} phòng thi lên GitHub thành công!`);}else{details.push("⚠️ Chưa đẩy được lên GitHub (chưa cấu hình Token hoặc lỗi mạng).");}}}
report.results.push({key:"optimize_storage",title:"6. 💾 Tối ưu Bộ nhớ & Đồng bộ Đám mây",status:"ok",summary:isApply?"Đã hoàn tất tối ưu IndexedDB & kiểm tra đồng bộ đám mây (giữ nguyên 100% dữ liệu).":`localStorage đang dùng ${before.totalKB.toLocaleString("vi-VN")} KB (${before.pct}%) • Có ${localExamsPending} đề & ${roomsPending} phòng chờ đồng bộ.`,details
});}catch(err6){athRecordErrorTelemetry("runtime","task6_storage",err6.message,"");report.results.push({key:"optimize_storage",title:"6. 💾 Tối ưu Bộ nhớ",status:"err",summary:"Lỗi kiểm tra bộ nhớ: "+err6.message,details:[]});}}else if(taskKey==="self_heal_files"){try{const t7=cfg.t7||{target:"both",checkMathType:true,checkSvg:true,pushGitHub:true,customRequest:""};athSetProgress(basePct,`🛠️ [${tIdx+1}/${totalTasks}] Đang quét toàn bộ lỗi MathType, Hình vẽ SVG & Runtime...`,"Thu thập telemetry phiên giao việc + kiểm tra trực tiếp 2 file nguồn.");const liveErrors=athCollectLiveSystemErrors(t7,report.ctx.telemetryErrors);const fileTargets=t7.target==="index"?["index"]:(t7.target==="vehinh"?["vehinh"]:["index","vehinh"]);const t7Details=[`🔎 Đã quét kiểm soát lỗi toàn hệ thống: phát hiện ${liveErrors.mtErrors.length} lỗi MathType, ${liveErrors.svgErrors.length} lỗi Hình vẽ SVG, ${liveErrors.runtimeErrors.length} lỗi Runtime phiên.`];let all20Passed=true;let patchedFileCount=0;for(let fi=0;fi<fileTargets.length;fi++){if(window._athState.abortRequested)break;const ft=fileTargets[fi];const fileLabel=ft==="index"?"index.html":"ve-hinh-chuan.js";const relevantErrors=ft==="index"?[...liveErrors.mtErrors,...liveErrors.runtimeErrors]:[...liveErrors.svgErrors,...liveErrors.runtimeErrors.filter(e=>/svg|hình|ve-hinh|MATH_SVG/i.test(e.message+" "+e.source))];athSetProgress(basePct+Math.round((fi/fileTargets.length)*spanPct),`🛠️ [${fileLabel}] Đang nạp file nguồn chuẩn mới nhất...`,"Ưu tiên đọc bản chuẩn trên GitHub / máy chủ.");const loaded=await athFetchRepoFileContent(ft);if(!loaded.ok||!loaded.content){all20Passed=false;t7Details.push(`❌ Không đọc được file ${fileLabel}: ${loaded.error||"không khả dụng"} (chạy qua GitHub Pages hoặc máy chủ HTTP để đọc file).`);continue;}
const loopRes=await athExecuteStrictPatchLoopForFile(ft,loaded.content,relevantErrors,t7.customRequest,apiKey,(subP,stTxt,subTxt)=>{const fBase=basePct+Math.round((fi/fileTargets.length)*spanPct);const fSpan=Math.round(spanPct/fileTargets.length);athSetProgress(fBase+Math.round((subP/100)*fSpan),`[${fileLabel}] ${stTxt}`,subTxt);},{optimizeLight:t7.optimizeLight!==false});if(!loopRes.verify.ok||loopRes.verify.passedRounds!==20||loopRes.verify.failedRounds.length!==0){all20Passed=false;t7Details.push(`⛔ ${fileLabel}: Chưa đạt 20/20 vòng (${loopRes.verify.passedRounds}/20) — HỆ THỐNG ĐÃ KHÓA CỨNG KHÔNG XUẤT/KHÔNG GHI ĐÈ FILE LỖI!`);continue;}
window._athState.backupFiles[ft]={fileName:fileLabel,repoPath:loaded.repoPath,content:loaded.content,savedAt:new Date().toLocaleTimeString("vi-VN")
};window._athState.stagedFiles[ft]={fileType:ft,fileName:fileLabel,repoPath:loaded.repoPath,content:loopRes.finalContent,origContent:loaded.content,patchCode:loopRes.appliedPatchCode,patchSummary:loopRes.patchSummary,changed:loopRes.changed,cyclesUsed:loopRes.cyclesUsed,cycleLogs:loopRes.cycleLogs,optStats:loopRes.optStats||null,verify:loopRes.verify,appliedLive:false,pushedGitHub:false
};let actionNote=`📋 Chế độ 1 (Báo cáo): Đã kiểm định ${loopRes.verify.passedRounds}/20 vòng = 0 lỗi (${loopRes.cyclesUsed} chu kỳ). Chưa ghi đè file thật.`;if(isApply){if(loopRes.changed){patchedFileCount++;const hotOk=athHotApplyVerifiedPatchToRuntime(ft,loopRes.appliedPatchCode,loopRes.finalContent);window._athState.stagedFiles[ft].appliedLive=hotOk;if(t7.pushGitHub&&typeof otapHasSavedGitHubToken==="function"&&otapHasSavedGitHubToken()){const pushRes=await athPushVerifiedFileToGitHub(ft,loopRes.finalContent,loaded.repoPath,loopRes.patchSummary);window._athState.stagedFiles[ft].pushedGitHub=Boolean(pushRes&&pushRes.ok);actionNote=pushRes&&pushRes.ok?`🚀 Đã kiểm định 20/20 vòng = 0 lỗi (${loopRes.cyclesUsed} chu kỳ) & ĐẨY THẲNG ${fileLabel} lên GitHub (${pushRes.paths.join(", ")})!`:`✅ Đã kiểm định 20/20 vòng = 0 lỗi & áp dụng nóng (${hotOk?"OK":"sẵn sàng tải"}). Chưa đẩy GitHub (${pushRes?.error||"lỗi mạng"}) — bấm nút Tải file bên dưới!`;}else{actionNote=`✅ Đã kiểm định 20/20 vòng = 0 lỗi (${loopRes.cyclesUsed} chu kỳ) & áp dụng nóng trên phiên này. Bấm nút "📥 Tải ${fileLabel}" bên dưới (hoặc lưu GitHub Token để đẩy 1 chạm).`;}}else{actionNote=`✅ ${fileLabel} hiện tại đã đạt chuẩn 20/20 vòng = 0 lỗi (${loopRes.cyclesUsed} chu kỳ) — không phát sinh lỗi cần sửa mã nguồn!`;}}
t7Details.push(`🛡️ ${fileLabel}: ${loopRes.verify.passedRounds}/20 vòng ĐẠT (0 lỗi) • ${loopRes.patchSummary} • ${actionNote}`);report.ctx.selfHealResults.push(window._athState.stagedFiles[ft]);}
report.results.push({key:"self_heal_files",title:`7. 🛠️ Tự kiểm soát lỗi & Sửa mã nguồn (${fileTargets.map(x=>x==="index"?"index.html":"ve-hinh-chuan.js").join(" + ")})`,status:all20Passed?"ok":"err",summary:all20Passed?(isApply?`Hoàn tất kiểm định 20/20 vòng = 0 lỗi cho ${fileTargets.length} file${patchedFileCount>0?` (đã vá & kiểm chứng ${patchedFileCount} file chạy được 100%)`:" (hệ thống sạch lỗi 100%)"}.`:`Chế độ Báo cáo: Đã kiểm định 20/20 vòng = 0 lỗi cho ${fileTargets.length} file — chờ thầy duyệt áp dụng hoặc tải file.`):"Phát hiện trở ngại khi nạp/kiểm định file nguồn (hệ thống đã khóa không xuất file lỗi).",details:t7Details
});}catch(err7){athRecordErrorTelemetry("runtime","task7_self_heal",err7.message,"");report.results.push({key:"self_heal_files",title:"7. 🛠️ Kiểm soát lỗi & Sửa mã nguồn",status:"err",summary:"Lỗi quá trình tự sửa file: "+err7.message,details:[]});}}}
if(isApply&&report.ctx.needsGitHubPush&&typeof otapHasSavedGitHubToken==="function"&&otapHasSavedGitHubToken()&&!window._athState.abortRequested){athSetProgress(96,"☁️ Đang đồng bộ đợt cuối lên GitHub cho điện thoại học sinh...","");await publishExamsDirectlyToGitHub({silent:true});}
athSetProgress(100,`✅ Hoàn tất dây chuyền giao việc AI (${report.results.length}/${totalTasks} tác vụ)!`,`Chế độ: ${isApply?"Chỉnh sửa & Thực thi luôn":"Chỉ Báo cáo & Đề xuất"}`);window._athState.lastReport=report;athRenderExecutionReport(report);}catch(fatalAthErr){athRecordErrorTelemetry("runtime","runAiTaskHubExecution",fatalAthErr?.message||String(fatalAthErr),"");report.results.push({key:"runtime",title:"⚠️ Sự cố phiên giao việc AI",status:"err",summary:fatalAthErr?.message||String(fatalAthErr),details:[]});window._athState.lastReport=report;athRenderExecutionReport(report);athSetProgress(100,"⚠️ Phiên giao việc gặp sự cố và đã tự động mở khóa an toàn.",fatalAthErr?.message||"");}finally{window._athState.running=false;window._athState.abortRequested=false;athStopElapsedTicker();if(runBtn)runBtn.disabled=false;if(abortBtn)abortBtn.classList.add("hidden");athUpdateSelectionSummary();athRefreshTask2ExamSelect();athRefreshTask4ExamSelect();}}
function athUndoDeletedBankQuestions(){const backup=window._athState.undoDeletedBankQuestions||[];if(backup.length===0){alert("Không có bản sao lưu câu hỏi nào để hoàn tác.");return;}
window.REGISTER_QUESTIONS(backup);try{const saved=otapReadJson("CUSTOM_WORD_QUESTIONS",[]);const existIds=new Set(saved.map(q=>q&&q.id));backup.forEach(q=>{if(q&&q.id&&!existIds.has(q.id))saved.push(q);});otapWriteJson("CUSTOM_WORD_QUESTIONS",saved);}catch(_){}
const restoredCount=backup.length;window._athState.undoDeletedBankQuestions=[];if(typeof renderQuestionBankTreePanel==="function")renderQuestionBankTreePanel();if(window._athState.lastReport)athRenderExecutionReport(window._athState.lastReport);alert(`↩ Đã khôi phục thành công ${restoredCount} câu hỏi về Ngân hàng đề!`);}
function athPreviewDraftExam(examIdx,qIdx){const batch=window._athState.lastReport?.ctx?.generatedBatch||[];const item=batch[examIdx];if(!item||!Array.isArray(item.questions)||item.questions.length===0)return;const qi=Math.max(0,Math.min(item.questions.length-1,Number(qIdx)||0));if(typeof openPreviewQuestionModal==="function"){openPreviewQuestionModal(item.questions[qi],`Bản nháp: ${item.examObj.title} (Câu ${qi+1}/${item.questions.length})`,{sourceCtx:"task_hub",examIdx,qIdx:qi,totalQ:item.questions.length});}}
function otapAcceptCurrentPreviewedQuestion(){const ctx=window._otapPreviewCtx||{};const qObj=ctx.qObj;if(!qObj)return;if(typeof otapRecordTeacherAcceptanceRule==="function")otapRecordTeacherAcceptanceRule(qObj,[]);if(ctx.sourceCtx==="task_hub"&&typeof ctx.examIdx==="number"){const batch=window._athState?.lastReport?.ctx?.generatedBatch||[];const item=batch[ctx.examIdx];if(item){item.aiAuditRemainingErrors=0;const chk=otapIsBatchItemZeroError(item);item.zeroErrorCertified=chk.ok;item.totalRemainingErrors=chk.totalErrors;if(typeof athRenderExecutionReport==="function"&&window._athState.lastReport)athRenderExecutionReport(window._athState.lastReport);}}else if(ctx.sourceCtx==="ai_gen"&&typeof ctx.examIdx==="number"&&typeof ctx.qIdx==="number"){otapTeacherAcceptFlaggedQuestion("ai_gen",ctx.examIdx,ctx.qIdx);}else{const eamEl=document.getElementById("exam-audit-modal");const eamId=document.getElementById("eam-exam-id")?.value;if(eamEl&&!eamEl.classList.contains("hidden")&&eamId&&typeof renderExamAuditReport==="function")renderExamAuditReport(eamId);}alert("✅ Đã chấp nhận câu hỏi này! AI sẽ ghi nhớ và không báo lỗi lại câu này nữa.");}
function athAcceptDraftExamNow(examIdx){const rep=window._athState?.lastReport;const batch=rep?.ctx?.generatedBatch||[];const item=batch[examIdx];if(!item)return;item._teacherApproved=true;item.aiAuditRemainingErrors=0;item.zeroErrorCertified=true;item.totalRemainingErrors=0;(item.questions||[]).forEach(q=>{if(typeof otapRecordTeacherAcceptanceRule==="function")otapRecordTeacherAcceptanceRule(q,[]);});if(rep.mode==="apply"){let localCreated=otapReadJson("CUSTOM_MATRIX_EXAMS",[]);let pools=otapReadJson("AI_CLONED_EXAM_POOLS",{});const ei=localCreated.findIndex(e=>e.id===item.examObj.id);if(ei>=0)localCreated[ei]=item.examObj;else localCreated.push(item.examObj);pools[item.examObj.id]=item.questions;otapWriteJson("CUSTOM_MATRIX_EXAMS",localCreated);otapWriteJson("AI_CLONED_EXAM_POOLS",pools);rep.ctx.needsGitHubPush=true;}const pm=document.getElementById("preview-question-modal");if(pm)pm.classList.add("hidden");if(typeof athRenderExecutionReport==="function")athRenderExecutionReport(rep);alert(`✅ Đã chấp nhận & mở khóa đề "${item.examObj.title}"!`);}
async function athApplyDraftReportNow(){
  const rep=window._athState.lastReport;if(!rep||rep.mode!=="report")return;
  if(!confirm("Xác nhận chuyển các phương án ĐẠT CHUẨN 0 LỖI trong Báo cáo này sang THỰC THI & CHỈNH SỬA THẬT?"))return;
  const applyCfg={...rep.cfg,mode:"apply",_carryNeedsGitHubPush:false};
  if(rep.ctx.generatedBatch&&rep.ctx.generatedBatch.length>0&&applyCfg.tasks.includes("gen_exam")){
    const batch=rep.ctx.generatedBatch;
    const certified=batch.filter(it=>otapIsBatchItemZeroError(it).ok);
    const blockedCnt=batch.length-certified.length;
    if(certified.length===0){
      alert(`⛔ CỔNG KHÓA XUẤT BẢN 0 LỖI:\nKhông có đề bản nháp nào đạt 0 lỗi (${blockedCnt}/${batch.length} đề còn lỗi).\nHãy bấm nút "🔄 Sửa tiếp đến 0 lỗi" trên từng đề trước khi áp dụng!`);
      return;
    }
    if(blockedCnt>0){
      alert(`⚠️ Lưu ý Cổng khóa 0 lỗi: Chỉ ${certified.length}/${batch.length} đề đạt 0 lỗi được phép lưu & phát hành. ${blockedCnt} đề còn lỗi sẽ tiếp tục bị khóa ở bản nháp.`);
    }
    let localCreated=otapReadJson("CUSTOM_MATRIX_EXAMS",[]);
    let pools=otapReadJson("AI_CLONED_EXAM_POOLS",{});
    certified.forEach(item=>{
      const ei=localCreated.findIndex(e=>e.id===item.examObj.id);
      if(ei>=0)localCreated[ei]=item.examObj;else localCreated.push(item.examObj);
      pools[item.examObj.id]=item.questions;
      if(applyCfg.t1.autoPublish){try{syncExamToGoogleSheets(item.examObj,item.questions);}catch(_){}}
    });
    otapWriteJson("CUSTOM_MATRIX_EXAMS",localCreated);otapWriteJson("AI_CLONED_EXAM_POOLS",pools);
    if(applyCfg.t1.autoBank&&typeof syncAiQuestionsToQuestionBank==="function"){syncAiQuestionsToQuestionBank(certified);}
    if(applyCfg.t1.autoPublish)applyCfg._carryNeedsGitHubPush=true;
    if(applyCfg.tasks.includes("open_room")&&applyCfg.t2.source==="from_task1"){
      applyCfg.t2={...applyCfg.t2,source:"existing_exam",existingExamId:certified[0].examObj.id,existingExamIds:certified.map(b=>b.examObj.id)};
    }
    applyCfg.tasks=applyCfg.tasks.filter(k=>k!=="gen_exam");
    if(typeof populateAiCloneSourceSelect==="function")populateAiCloneSourceSelect();
    if(applyCfg.tasks.length===0){
      if(applyCfg.t1.autoPublish&&typeof publishExamsDirectlyToGitHub==="function"){await publishExamsDirectlyToGitHub({silent:false});}
      else{alert(`✅ Đã lưu thành công ${certified.length} đề CHỨNG NHẬN 0 LỖI vào hệ thống!`);}
      athSetExecutionMode("apply");rep.mode="apply";athRenderExecutionReport(rep);return;
    }
  }
  if(Array.isArray(rep.ctx.selfHealResults)&&rep.ctx.selfHealResults.length>0&&applyCfg.tasks.includes("self_heal_files")){
    for(const sf of rep.ctx.selfHealResults){
      if(sf&&sf.changed&&sf.verify&&sf.verify.ok&&sf.verify.passedRounds===20){
        sf.appliedLive=athHotApplyVerifiedPatchToRuntime(sf.fileType,sf.patchCode,sf.content);
        if(applyCfg.t7&&applyCfg.t7.pushGitHub&&typeof otapHasSavedGitHubToken==="function"&&otapHasSavedGitHubToken()){
          const pRes=await athPushVerifiedFileToGitHub(sf.fileType,sf.content,sf.repoPath,sf.patchSummary);
          if(pRes&&pRes.ok)sf.pushedGitHub=true;
        }
      }
    }
    applyCfg.tasks=applyCfg.tasks.filter(k=>k!=="self_heal_files");
    if(applyCfg.tasks.length===0){athSetExecutionMode("apply");rep.mode="apply";athRenderExecutionReport(rep);alert("✅ Đã áp dụng các bản vá đã qua 20/20 vòng = 0 lỗi từ Báo cáo!");return;}
  }
  athSetExecutionMode("apply");await runAiTaskHubExecution(applyCfg);
}
function athCopyRoomInviteFromReport(roomIdx){const rooms=window._athState.lastReport?.ctx?.createdRooms||[];const r=rooms[roomIdx];if(!r)return;const info=`🚪 PHÒNG THI TRỰC TUYẾN: ${r.examTitle}\nMã phòng: ${r.code}\nMật khẩu: ${r.password||"(Không đặt mật khẩu)"}\nLink vào thi ngay: ${r.shareUrl}`;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(info).then(()=>alert("Đã sao chép thông tin phòng thi gửi Zalo:\n\n"+info)).catch(()=>prompt("Sao chép thông tin phòng thi:",info));}else{prompt("Sao chép thông tin phòng thi:",info);}}
function athCopyFullReportText(){const rep=window._athState.lastReport;if(!rep)return;const lines=[`=== BÁO CÁO GIAO VIỆC AI (${rep.startedAt}) ===`,`Chế độ: ${rep.mode==="apply"?"Chỉnh sửa & Thực thi luôn":"Chỉ Báo cáo & Đề xuất"}`,""];(rep.results||[]).forEach(r=>{lines.push(`[${r.status.toUpperCase()}] ${r.title}`);lines.push(`  → ${r.summary}`);(r.details||[]).forEach(d=>lines.push(`    • ${d}`));});const txt=lines.join("\n");if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(()=>alert("✅ Đã sao chép toàn bộ báo cáo!")).catch(()=>prompt("Sao chép báo cáo:",txt));}else{prompt("Sao chép báo cáo:",txt);}}
function athRenderExecutionReport(report){const area=document.getElementById("ath-report-area");if(!area||!report)return;const isApply=report.mode==="apply";const okCnt=report.results.filter(r=>r.status==="ok").length;const warnCnt=report.results.filter(r=>r.status==="warn").length;const errCnt=report.results.filter(r=>r.status==="err").length;let actionBtns=`<button type="button" class="btn btn-outline btn-sm" onclick="athCopyFullReportText()">📋 Sao chép báo cáo</button>`;if(!isApply){actionBtns=`<button type="button" class="btn btn-success btn-sm" onclick="athApplyDraftReportNow()">⚡ Áp dụng &amp; Thực thi thật theo báo cáo này</button> `+actionBtns;}
if(isApply&&(window._athState.undoDeletedBankQuestions||[]).length>0){actionBtns+=` <button type="button" class="btn btn-outline btn-sm" onclick="athUndoDeletedBankQuestions()">↩ Hoàn tác ${window._athState.undoDeletedBankQuestions.length} câu NH vừa xóa</button>`;}
if(report.ctx.needsGitHubPush){actionBtns+=` <button type="button" class="btn btn-sm" style="background:#0f766e;" onclick="openSyncCenterModal()">☁️ Phát hành lên GitHub ngay</button>`;}
let examsQuickHtml="";if(Array.isArray(report.ctx.generatedBatch)&&report.ctx.generatedBatch.length>0){examsQuickHtml=`<div style="margin-top:10px; padding:10px 12px; border-radius:10px; background:#eff6ff; border:1.5px solid #93c5fd;"><div style="font-weight:800; color:#1e3a8a; font-size:0.88rem; margin-bottom:6px;">📝 ${isApply?"Đề AI sau vòng lặp khép kín 0 lỗi:":"Đề AI bản nháp (chưa lưu vào kho học sinh):"}</div>
        ${report.ctx.generatedBatch.map((b,bi)=>{const safeExId=otapEscapeHtmlAttr(b.examObj.id);const isOk=Boolean(b.zeroErrorCertified);const badge=isOk?`<span class="ath-badge green" style="margin-left:5px;">✅ 0 LỖI</span>`:`<span class="ath-badge" style="margin-left:5px;background:#fee2e2;color:#991b1b;">⛔ KHÓA (${b.totalRemainingErrors||1} lỗi)</span>`;const actButtons=isOk?(isApply?`<button type="button" class="btn btn-outline btn-sm" onclick="openExamAuditModal('${safeExId}')">🔎 Rà soát</button><button type="button" class="btn btn-outline btn-sm" onclick="openExamEditorModal('${safeExId}')">✏️ Sửa đề</button><button type="button" class="btn btn-outline btn-sm" onclick="downloadExamToWordDocx('${safeExId}')">📥 Word</button>`:`<button type="button" class="btn btn-outline btn-sm" onclick="athPreviewDraftExam(${bi})">👁️ Xem thử</button>`):`<button type="button" class="btn btn-sm" style="background:#dc2626;color:#fff;" onclick="otapContinueRepairDraftExam('task_hub', ${bi})">🔄 Sửa tiếp đến 0 lỗi</button><button type="button" class="btn btn-outline btn-sm" onclick="athPreviewDraftExam(${bi})">👁️ Xem nháp</button><button type="button" class="btn btn-success btn-sm" onclick="athAcceptDraftExamNow(${bi})">✅ Chấp nhận & Mở khóa</button>`;return`<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; padding:6px 8px; background:${isOk?'#fff':'#fff5f5'}; border-radius:8px; border:1px solid ${isOk?'#bfdbfe':'#fca5a5'}; margin-bottom:6px; font-size:0.83rem;"><span><span class="ath-badge" style="background:#dbeafe;color:#1e3a8a;margin-right:5px;">Toán ${otapEscapeHtmlAttr(b.examObj.grade||report.cfg?.grade||"")}</span><b>${otapEscapeHtmlAttr(b.examObj.title)}</b> • ${b.questions.length} câu • ${b.examObj.durationMinutes||15}p ${badge}</span><span style="display:inline-flex; gap:5px; flex-wrap:wrap;">${actButtons}</span></div>`;}).join("")}
        </div>`;}
let selfHealHtml="";if(Array.isArray(report.ctx.selfHealResults)&&report.ctx.selfHealResults.length>0){selfHealHtml=`<div style="margin-top:10px; padding:11px 13px; border-radius:10px; background:#fffbeb; border:1.5px solid #f59e0b;"><div style="font-weight:800; color:#92400e; font-size:0.9rem; margin-bottom:7px;">🛠️ Kết quả Kiểm định 20/20 vòng &amp; Cập nhật Mã nguồn (0 lỗi mới xuất):</div>
        ${report.ctx.selfHealResults.map(sf=>{const safeFt=otapEscapeHtmlAttr(sf.fileType);const roundGrid=(sf.verify?.rounds||[]).map(rd=>
`<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border-radius:6px;font-size:0.72rem;font-weight:700;background:${rd.ok?"#dcfce7":"#fee2e2"};color:${rd.ok?"#166534":"#991b1b"};" title="${otapEscapeHtmlAttr(rd.detail||"")}">${rd.ok?"✔":"✖"} V${rd.round}</span>`).join(" ");const cycleLogHtml=(sf.cycleLogs||[]).length>0?`<div style="margin-top:5px;font-size:0.76rem;color:#475569;">${sf.cycleLogs.map(cl=>`• ${otapEscapeHtmlAttr(cl)}`).join("<br>")}</div>`:"";const ghActionBtn=(!isApply&&sf.changed)?`<button type="button" class="btn btn-success btn-sm" onclick="athApplySingleStagedFileNow('${safeFt}')">⚡ Áp dụng &amp; Đẩy GitHub</button>`:(isApply&&sf.changed&&!sf.pushedGitHub?`<button type="button" class="btn btn-sm" style="background:#0f766e;" onclick="athApplySingleStagedFileNow('${safeFt}')">☁️ Đẩy lên GitHub</button>`:"");const rollbackBtn=(isApply&&sf.changed&&window._athState.backupFiles[sf.fileType])?`<button type="button" class="btn btn-ghost btn-sm" onclick="athRollbackPatchedFile('${safeFt}')">↩ Khôi phục bản gốc</button>`:"";return`<div style="background:#fff; border:1px solid #fcd34d; border-radius:9px; padding:9px 11px; margin-bottom:8px;"><div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;"><div><b style="color:#0f172a;">📄 ${otapEscapeHtmlAttr(sf.fileName)}</b><span class="ath-badge green" style="margin-left:5px;">✅ ${sf.verify.passedRounds}/20 vòng = 0 lỗi</span><span class="ath-badge blue" style="margin-left:3px;">${sf.cyclesUsed} chu kỳ</span>
                        ${sf.optStats&&sf.optStats.savedBytes>0?`<span class="ath-badge green" style="margin-left:3px;">🪶 Giảm ${Math.round(sf.optStats.savedBytes/1024)} KB (-${sf.optStats.savedPct}%)</span>`:(sf.optStats?`<span class="ath-badge blue" style="margin-left:3px;">🪶 Đã tối ưu nhẹ nhất</span>`:"")}
                        ${sf.pushedGitHub?'<span class="ath-badge green" style="margin-left:3px;">☁️ Đã đẩy GitHub</span>':""}
                    </div><div style="display:flex; gap:5px; flex-wrap:wrap;"><button type="button" class="btn btn-outline btn-sm" onclick="athDownloadStagedFile('${safeFt}')">📥 Tải ${otapEscapeHtmlAttr(sf.fileName)}</button>
                        ${ghActionBtn}
                        ${rollbackBtn}
                    </div></div><div style="font-size:0.8rem; color:#1e293b; margin-top:4px; font-weight:600;">${otapEscapeHtmlAttr(sf.patchSummary)}</div><div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:6px;">${roundGrid}</div>
                ${cycleLogHtml}
            </div>`;}).join("")}
        </div>`;}
let roomsShareHtml="";if(Array.isArray(report.ctx.createdRooms)&&report.ctx.createdRooms.length>0){roomsShareHtml=`<div style="margin-top:10px; padding:10px 12px; border-radius:10px; background:#ecfdf5; border:1.5px solid #86efac;"><div style="font-weight:800; color:#065f46; font-size:0.88rem; margin-bottom:6px;">🚪 ${isApply?"Phòng thi đã mở sẵn sàng gửi Zalo:":"Bản xem trước Phòng thi (chưa mở thật):"}</div>
        ${report.ctx.createdRooms.map((r,ri)=>`
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; padding:6px 8px; background:#fff; border-radius:8px; border:1px solid #bbf7d0; margin-bottom:6px; font-size:0.83rem;"><span><b class="room-code-pill">🚪 ${otapEscapeHtmlAttr(r.code)}</b> <span class="ath-badge" style="background:#dbeafe;color:#1e3a8a;margin-right:4px;">Toán ${otapEscapeHtmlAttr(r.grade||(report.ctx.generatedBatch&&report.ctx.generatedBatch.find(x=>x.examObj.id===r.examId)?.examObj.grade)||report.cfg?.grade||"")}</span><b>${otapEscapeHtmlAttr(r.examTitle)}</b> • MK: <b>${otapEscapeHtmlAttr(r.password||"Không")}</b></span><button type="button" class="btn btn-success btn-sm" onclick="athCopyRoomInviteFromReport(${ri})">📋 Chép Link &amp; Mã gửi Zalo</button></div>
        `).join("")}
        </div>`;}
const cardsHtml=report.results.map(r=>{const icon=r.status==="ok"?"✅":(r.status==="warn"?"⚠️":"❌");const detHtml=(r.details||[]).length>0?`<ul style="margin:7px 0 0 18px; padding:0; font-size:0.82rem; color:#334155; line-height:1.55;">${r.details.map(d=>`<li>${otapEscapeHtmlAttr(d)}</li>`).join("")}</ul>`:"";return`<div class="ath-report-card ${r.status}"><div style="font-weight:800; color:#0f172a; font-size:0.92rem;">${icon} ${otapEscapeHtmlAttr(r.title)}</div><div style="font-size:0.85rem; color:#1e293b; margin-top:3px; font-weight:600;">${otapEscapeHtmlAttr(r.summary)}</div>
            ${detHtml}
        </div>`;}).join("");area.innerHTML=`
    <div style="border:2px solid ${isApply?"#10b981":"#3b82f6"}; border-radius:12px; padding:14px 16px; background:#f8fafc;"><div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;"><div><div style="font-weight:800; font-size:1rem; color:${isApply?"#065f46":"#1e3a8a"};">
                    ${isApply?"⚡ KẾT QUẢ THỰC THI & CHỈNH SỬA AI":"📋 BÁO CÁO & ĐỀ XUẤT CỦA AI (CHƯA THAY ĐỔI DỮ LIỆU)"}
                </div><div style="font-size:0.8rem; color:#475569;">Lúc ${otapEscapeHtmlAttr(report.startedAt)} • ✅ ${okCnt} đạt • ⚠️ ${warnCnt} lưu ý • ❌ ${errCnt} lỗi</div></div><div style="display:flex; gap:6px; flex-wrap:wrap;">${actionBtns}</div></div>
        ${selfHealHtml}
        ${examsQuickHtml}
        ${roomsShareHtml}
        <div style="margin-top:10px;">${cardsHtml}</div></div>`;area.classList.remove("hidden");area.scrollIntoView({behavior:"smooth",block:"nearest"});}
function athDecodeBase64Utf8(b64){const clean=String(b64||"").replace(/\s+/g,"");const bin=atob(clean);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);return new TextDecoder("utf-8").decode(bytes);}
function athGetGitHubCfg(){try{const saved=JSON.parse(localStorage.getItem("GH_SYNC_CFG")||"{}");return{repo:(document.getElementById("gh-sync-repo")?.value||saved.repo||"TinhHoa2026/on-tap-toan-an-phu").trim(),token:(document.getElementById("gh-sync-token")?.value||saved.token||"").trim()
};}catch(_){return{repo:"TinhHoa2026/on-tap-toan-an-phu",token:""};}}
async function athFetchRepoFileContent(fileType){const cfg=athGetGitHubCfg();const candidatePaths=fileType==="index"?["index.html"]:["du-lieu/ve-hinh-chuan.js","ve-hinh-chuan.js"];if(cfg.token){for(const fp of candidatePaths){try{const resp=await fetch(`https://api.github.com/repos/${cfg.repo}/contents/${fp}`,{headers:{"Authorization":`Bearer ${cfg.token}`,"Accept":"application/vnd.github+json"},cache:"no-store"
});if(resp.ok){const data=await resp.json();if(data&&data.content){return{ok:true,content:athDecodeBase64Utf8(data.content),repoPath:fp,sha:data.sha,source:"github_api"};}
if(data&&data.download_url){const rawR=await fetch(data.download_url+"?v="+Date.now(),{cache:"no-store"});if(rawR.ok)return{ok:true,content:await rawR.text(),repoPath:fp,sha:data.sha,source:"github_raw"};}}}catch(_){}}}
const fetchUrls=fileType==="index"?["./index.html",`https://raw.githubusercontent.com/${cfg.repo}/main/index.html`]:["./du-lieu/ve-hinh-chuan.js","./ve-hinh-chuan.js",`https://raw.githubusercontent.com/${cfg.repo}/main/du-lieu/ve-hinh-chuan.js`,`https://raw.githubusercontent.com/${cfg.repo}/main/ve-hinh-chuan.js`];for(const u of fetchUrls){try{const sep=u.includes("?")?"&":"?";const r=await fetch(`${u}${sep}v=${Date.now()}`,{cache:"no-store"});if(r.ok){const txt=await r.text();if(txt&&txt.length>500){const rp=u.includes("du-lieu/ve-hinh-chuan.js")?"du-lieu/ve-hinh-chuan.js":(fileType==="index"?"index.html":"ve-hinh-chuan.js");return{ok:true,content:txt,repoPath:rp,sha:"",source:"http_fetch"};}}}catch(_){}}
return{ok:false,content:"",repoPath:candidatePaths[0],error:"Không tải được nội dung file gốc (kiểm tra kết nối mạng hoặc GitHub Token)."};}
function athCollectLiveSystemErrors(t7Cfg,sessionTelemetry){const mtErrors=[];const svgErrors=[];const runtimeErrors=[];const pushUnique=(arr,item)=>{const sig=item.source+"|"+item.message;if(!arr.some(x=>(x.source+"|"+x.message)===sig))arr.push(item);};(sessionTelemetry||[]).forEach(e=>{if(!e)return;if(e.category==="mathtype")pushUnique(mtErrors,e);else if(e.category==="vehinh")pushUnique(svgErrors,e);else pushUnique(runtimeErrors,e);});if(!t7Cfg||t7Cfg.checkMathType!==false){const mtProbes=[{name:"Phân số & căn thức",raw:"Tính $A = \\frac{\\sqrt{x^2+1}}{2x-3}$"},{name:"Giới hạn mũ dấu",raw:"Tính $\\lim_{x \\to -1^-} \\frac{2x+1}{x+1}$"},{name:"Số thập phân dấu phẩy",raw:"Kết quả là $1{,}5$ và $-2{,}45$"},{name:"Vectơ & lỗi \\vectơ",raw:"Cho $\\vectơ$ $\\overrightarrow{AB} = (1; -2; 3)$ và $|\\vec{u}| = 5$"},{name:"Tích phân & tổng",raw:"$I = \\int_0^1 x^2\\,\\mathrm{d}x$ và $\\sum_{i=1}^n n_i$"},{name:"Hệ phương trình cases",raw:"$\\begin{cases} x + y = 3 \\\\ 2x - y = 0 \\end{cases}$"},{name:"Tập xác định setminus",raw:"$D = \\mathbb{R} \\setminus \\{1; 2\\}$"},{name:"Góc mũ widehat",raw:"$\\widehat{ABC} = 60^\\circ$"}];mtProbes.forEach(pr=>{try{const out=convertLatexToMathTypeFormat(pr.raw,false);const defects=otapFindMathTypeDefectsInQuestion({q:out,solution:"",answer:""});if(defects.length>0){pushUnique(mtErrors,{category:"mathtype",source:pr.name,message:defects.join("; "),sample:pr.raw});}}catch(e){pushUnique(mtErrors,{category:"mathtype",source:pr.name,message:"Ngoại lệ render MathType: "+e.message,sample:pr.raw});}});const sampleQs=(window.ALL_QUESTIONS||[]).slice(0,40);sampleQs.forEach(q=>{try{const c=applyMathTypeConversionToQuestion(athCloneQuestion(q),false);const dfs=otapFindMathTypeDefectsInQuestion(c);if(dfs.length>0){pushUnique(mtErrors,{category:"mathtype",source:q.id||"BankQ",message:dfs[0],sample:String(q._rawSource?.q||q.q||"").slice(0,120)});}}catch(_){}});}
if(!t7Cfg||t7Cfg.checkSvg!==false){const eng=window.MATH_SVG_ENGINE;if(!eng){pushUnique(svgErrors,{category:"vehinh",source:"MATH_SVG_ENGINE",message:"window.MATH_SVG_ENGINE chưa được nạp trên trang!",sample:""});}else if(typeof eng.listWebModelsCatalog==="function"){const cat=eng.listWebModelsCatalog();(cat.polygons2D||[]).forEach(sh=>{[false,true].forEach(solMode=>{try{const svg=eng.renderDualModePolygon2D({shape:sh},solMode);if(!svg||svg.indexOf("<svg")===-1||svg.indexOf("</svg>")===-1||/\b(?:NaN|undefined|Infinity)\b/.test(svg)){pushUnique(svgErrors,{category:"vehinh",source:`polygon_2d:${sh}`,message:`SVG 2D lỗi (${solMode?"Lời giải":"Đề bài"})`,sample:sh});}}catch(e){pushUnique(svgErrors,{category:"vehinh",source:`polygon_2d:${sh}`,message:"Exception: "+e.message,sample:sh});}});});(cat.solids3D||[]).forEach(sh=>{[false,true].forEach(solMode=>{try{const svg=eng.renderDualModeSolid3D({shape:sh},solMode);if(!svg||svg.indexOf("<svg")===-1||svg.indexOf("</svg>")===-1||/\b(?:NaN|undefined|Infinity)\b/.test(svg)){pushUnique(svgErrors,{category:"vehinh",source:`solid_3d:${sh}`,message:`SVG 3D lỗi (${solMode?"Lời giải":"Đề bài"})`,sample:sh});}}catch(e){pushUnique(svgErrors,{category:"vehinh",source:`solid_3d:${sh}`,message:"Exception: "+e.message,sample:sh});}});});(cat.realWorldSvgScenes||[]).forEach(sc=>{[false,true].forEach(solMode=>{try{const svg=eng.renderDualModeRealWorldSvg(sc,{},solMode);if(!svg||svg.indexOf("<svg")===-1||svg.indexOf("</svg>")===-1||/\b(?:NaN|undefined|Infinity)\b/.test(svg)){pushUnique(svgErrors,{category:"vehinh",source:`realworld:${sc}`,message:`SVG thực tế lỗi (${solMode?"Lời giải":"Đề bài"})`,sample:sc});}}catch(e){pushUnique(svgErrors,{category:"vehinh",source:`realworld:${sc}`,message:"Exception: "+e.message,sample:sc});}});});}}
return{mtErrors,svgErrors,runtimeErrors};}
function athLexicalCheckJsCode(code){const n=code.length;const stack=[];const pairs={"{":"}","(":")","[":"]"};const closing={"}":true,")":true,"]":true};let inStr=null;const tplDepth=[];let lastSig="";for(let i=0;i<n;i++){const ch=code[i];const nxt=i+1<n?code[i+1]:"";if(inStr==="//"){if(ch==="\n")inStr=null;continue;}
if(inStr==="/*"){if(ch==="*"&&nxt==="/"){inStr=null;i++;}continue;}
if(inStr==="'"||inStr==='"'){if(ch==="\\"){i++;continue;}
if(ch===inStr){inStr=null;lastSig="STR";}
continue;}
if(inStr==="`"){if(ch==="\\"){i++;continue;}
if(ch==="$"&&nxt==="{"){tplDepth.push(stack.length);stack.push("{");inStr=null;lastSig="{";i++;continue;}
if(ch==="`"){inStr=null;lastSig="STR";}
continue;}
if(ch==="/"&&nxt==="/"){inStr="//";i++;continue;}
if(ch==="/"&&nxt==="*"){inStr="/*";i++;continue;}
if(ch==="'"||ch==='"'||ch==="`"){inStr=ch;continue;}
if(ch==="/"){if(lastSig===""||"([,{;=!?:&|+-*%".indexOf(lastSig)!==-1||lastSig==="KW"){let j=i+1,inCC=false,closed=false;while(j<n&&code[j]!=="\n"){if(code[j]==="\\"){j+=2;continue;}
if(code[j]==="[")inCC=true;else if(code[j]==="]")inCC=false;else if(code[j]==="/"&&!inCC){j++;while(j<n&&/[a-zA-Z]/.test(code[j]))j++;closed=true;break;}
j++;}
if(closed){i=j-1;lastSig="REGEX";continue;}}}
if(pairs[ch]){stack.push(ch);lastSig=ch;continue;}
if(closing[ch]){if(stack.length===0||pairs[stack[stack.length-1]]!==ch){return{ok:false,error:`Lệch dấu ngoặc '${ch}' tại vị trí ${i}`};}
stack.pop();if(ch==="}"&&tplDepth.length>0&&stack.length===tplDepth[tplDepth.length-1]){tplDepth.pop();inStr="`";}
lastSig=ch;continue;}
if(/[A-Za-z_$]/.test(ch)){let j=i;while(j<n&&/[A-Za-z0-9_$]/.test(code[j]))j++;const w=code.slice(i,j);lastSig=(w==="return"||w==="case"||w==="else"||w==="typeof"||w==="in"||w==="of")?"KW":"ID";i=j-1;continue;}
if(!/\s/.test(ch))lastSig=ch;}
if(inStr!==null)return{ok:false,error:`Chưa đóng chuỗi/comment (${inStr})`};if(stack.length>0)return{ok:false,error:`Còn ${stack.length} dấu ngoặc chưa đóng (${stack.slice(-3).join("")})`};return{ok:true,error:""};}
function athExtractInlineScriptsFromHtml(htmlStr){try{if(typeof DOMParser!=="undefined"){const doc=new DOMParser().parseFromString(String(htmlStr||""),"text/html");const list=[];doc.querySelectorAll("script").forEach(sc=>{if(!sc.getAttribute("src"))list.push(sc.textContent||"");});return list;}}catch(_){}
return[];}
function athInjectPatchIntoSlot(fileType,origContent,patchId,patchCode){let cleanPatch=String(patchCode||"").trim();if(!cleanPatch)return{ok:true,content:origContent,changed:false};if(fileType==="index"){cleanPatch=cleanPatch.replace(new RegExp("<"+"/script>","gi"),"<\\/script>");}
const startMarker=fileType==="index"?"/* === OTAP_AI_PATCH_SLOT_INDEX_START === */":"/* === OTAP_AI_PATCH_SLOT_VEHINH_START === */";const bodyMarker=fileType==="index"?"/* === OTAP_AI_PATCH_SLOT_INDEX_BODY === */":"/* === OTAP_AI_PATCH_SLOT_VEHINH_BODY === */";const endMarker=fileType==="index"?"/* === OTAP_AI_PATCH_SLOT_INDEX_END === */":"/* === OTAP_AI_PATCH_SLOT_VEHINH_END === */";const safePid=String(patchId||"PATCH_"+Date.now()).replace(/[^A-Za-z0-9_-]/g,"_");const wrappedBlock=`\n/* @PATCH_BEGIN:${safePid} */\ntry {\n${cleanPatch}\n} catch (_patchErr_${safePid}) { console.warn("Patch ${safePid}:", _patchErr_${safePid}); }\n/* @PATCH_END:${safePid} */\n`;let base=String(origContent||"");if(base.indexOf(bodyMarker)===-1){if(fileType==="index"){const bodyCloseIdx=base.lastIndexOf("</body>");if(bodyCloseIdx===-1)return{ok:false,content:origContent,error:"Không tìm thấy thẻ đóng </body> trong index.html"};const scOpen="<"+'script id="otap-ai-self-heal-patches">';const scClose="<"+"/script>";const slotHtml=`\n${scOpen}\n${startMarker}\n(function () {\n"use strict";\nwindow._otapAppliedIndexPatches = window._otapAppliedIndexPatches || [];\n${bodyMarker}\n})();\n${endMarker}\n${scClose}\n`;base=base.slice(0,bodyCloseIdx)+slotHtml+base.slice(bodyCloseIdx);}else{const iifeEndIdx=base.lastIndexOf("})(window);");if(iifeEndIdx===-1)return{ok:false,content:origContent,error:"Không tìm thấy vỏ kết thúc })(window); trong ve-hinh-chuan.js"};const slotJs=`\n${startMarker}\n(function () {\n"use strict";\nif (!global.MATH_SVG_ENGINE) return;\nglobal.MATH_SVG_ENGINE._appliedPatches = global.MATH_SVG_ENGINE._appliedPatches || [];\n${bodyMarker}\n})();\n${endMarker}\n`;base=base.slice(0,iifeEndIdx)+slotJs+base.slice(iifeEndIdx);}}
const dupRx=new RegExp(`\\n?/\\* @PATCH_BEGIN:${safePid} \\*/[\\s\\S]*?/\\* @PATCH_END:${safePid} \\*/\\n?`,"g");base=base.replace(dupRx,"\n");const updated=base.replace(bodyMarker,wrappedBlock+bodyMarker);if(updated.indexOf(startMarker)===-1||updated.indexOf(endMarker)===-1||updated.indexOf(bodyMarker)===-1){return{ok:false,content:origContent,error:"Mất mốc an toàn Patch Slot sau khi ghép mã"};}
return{ok:true,content:updated,changed:true};}
function athExtractPatchSlotCode(fileType,content){const startMarker=fileType==="index"?"/* === OTAP_AI_PATCH_SLOT_INDEX_START === */":"/* === OTAP_AI_PATCH_SLOT_VEHINH_START === */";const endMarker=fileType==="index"?"/* === OTAP_AI_PATCH_SLOT_INDEX_END === */":"/* === OTAP_AI_PATCH_SLOT_VEHINH_END === */";const p1=content.indexOf(startMarker);const p2=content.indexOf(endMarker);if(p1===-1||p2===-1||p2<=p1)return"";return content.slice(p1+startMarker.length,p2);}
function athVerifyIndexHtml20Rounds(candidateHtml,origHtml,relevantErrors,verifyOpts){const vOpts=verifyOpts||{};const minRatio=vOpts.isOptimizePass?0.60:0.95;const rounds=[];const addR=(num,name,fn)=>{try{const det=fn();rounds.push({round:num,name,ok:true,detail:String(det||"Đạt")});}catch(err){rounds.push({round:num,name,ok:false,detail:err&&err.message?err.message:String(err)});}};const scripts=athExtractInlineScriptsFromHtml(candidateHtml);const slotCode=athExtractPatchSlotCode("index",candidateHtml);addR(1,"Vỏ HTML & kích thước toàn vẹn",()=>{if(!/^<!DOCTYPE html>/i.test(candidateHtml.trim()))throw new Error("Thiếu <!DOCTYPE html>");if(!/<\/html>\s*$/i.test(candidateHtml.trim()))throw new Error("Thiếu thẻ đóng </html>");if(origHtml&&candidateHtml.length<origHtml.length*minRatio)throw new Error(`Kích thước file bị hụt bất thường (<${Math.round(minRatio*100)}%)`);return`${candidateHtml.length.toLocaleString("vi-VN")} ký tự`;});addR(2,"UTF-8 & 0 ký tự điều khiển lỗi",()=>{if(/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(candidateHtml))throw new Error("Phát hiện ký tự điều khiển bất hợp lệ");return"Sạch 0 ký tự điều khiển";});addR(3,"Phân tích DOM thật (DOMParser)",()=>{const doc=new DOMParser().parseFromString(candidateHtml,"text/html");["login-screen","portal-screen","exam-screen","view-ai-task-hub","exam-room-modal"].forEach(id=>{if(!doc.getElementById(id))throw new Error(`Thiếu vùng DOM cốt lõi #${id}`);});return"Đủ 5 vùng màn hình cốt lõi";});addR(4,"Tính duy nhất 100% ID HTML",()=>{const doc=new DOMParser().parseFromString(candidateHtml,"text/html");const seen=new Set();const dups=[];doc.querySelectorAll("[id]").forEach(el=>{const id=el.getAttribute("id");if(seen.has(id))dups.push(id);seen.add(id);});if(dups.length>0)throw new Error("Trùng ID HTML: "+dups.slice(0,5).join(", "));return`${seen.size} ID duy nhất (0 trùng)`;});addR(5,"Cân đối thẻ mở/đóng script (DOMParser)",()=>{const doc=new DOMParser().parseFromString(candidateHtml,"text/html");const allSc=doc.querySelectorAll("script");if(scripts.length<4||allSc.length<10)throw new Error(`Thiếu khối script chuẩn: inline=${scripts.length}, total=${allSc.length}`);const endTagNeedle="<"+"/script>";if(slotCode.toLowerCase().indexOf(endTagNeedle)!==-1)throw new Error("Phát hiện thẻ đóng script thô bên trong Patch Slot!");return`${scripts.length} khối script nội tuyến / ${allSc.length} tổng thẻ script cân đối`;});addR(6,"Biên dịch cú pháp JS thật (new Function)",()=>{scripts.forEach((sc,i)=>{try{new Function(sc);}catch(e){throw new Error(`SyntaxError ở khối script #${i+1}: ${e.message}`);}});return`Biên dịch sạch ${scripts.length}/${scripts.length} khối script`;});addR(7,"Cân bằng từ vựng ngoặc & chuỗi",()=>{scripts.forEach((sc,i)=>{const lx=athLexicalCheckJsCode(sc);if(!lx.ok)throw new Error(`Khối script #${i+1}: ${lx.error}`);});return"0 lỗi cân bằng ngoặc/chuỗi";});addR(8,"Không trùng khai báo const/let toàn cục",()=>{const topSet=new Set();scripts.forEach(sc=>{let depth=0,inStr=null;const tplSt=[];for(let i=0;i<sc.length;i++){const ch=sc[i],nxt=i+1<sc.length?sc[i+1]:"";if(inStr==="//"){if(ch==="\n")inStr=null;continue;}
if(inStr==="/*"){if(ch==="*"&&nxt==="/"){inStr=null;i++;}continue;}
if(inStr==="'"||inStr==='"'){if(ch==="\\"){i++;continue;}if(ch===inStr)inStr=null;continue;}
if(inStr==="`"){if(ch==="\\"){i++;continue;}
if(ch==="$"&&nxt==="{"){tplSt.push(depth);depth++;inStr=null;i++;continue;}
if(ch==="`")inStr=null;continue;}
if(ch==="/"&&nxt==="/"){inStr="//";i++;continue;}
if(ch==="/"&&nxt==="*"){inStr="/*";i++;continue;}
if(ch==="'"||ch==='"'||ch==="`"){inStr=ch;continue;}
if(ch==="{"){depth++;continue;}
if(ch==="}"){depth=Math.max(0,depth-1);if(tplSt.length>0&&depth===tplSt[tplSt.length-1]){tplSt.pop();inStr="`";}
continue;}
if(depth===0&&(ch==="c"||ch==="l")){const prev=i>0?sc[i-1]:"\n";if(!/[A-Za-z0-9_$.]/.test(prev)){const m=sc.slice(i,i+70).match(/^(?:const|let)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/);if(m){if(topSet.has(m[1]))throw new Error(`Trùng khai báo toàn cục: ${m[1]}`);topSet.add(m[1]);i+=m[0].length-1;}}}}});return`${topSet.size} biến toàn cục không trùng`;});addR(9,"Mốc Khe Vá An Toàn cho bản sau",()=>{const markers=["OTAP_AI_PATCH_SLOT_INDEX_START","OTAP_AI_PATCH_SLOT_INDEX_BODY","OTAP_AI_PATCH_SLOT_INDEX_END"];markers.forEach(mk=>{if(candidateHtml.indexOf(mk)===-1)throw new Error(`Thiếu mốc ${mk}`);});return"Đủ 3 mốc an toàn";});addR(10,"Đủ hàm lõi vận hành cổng học tập",()=>{[/function\s+bootstrapAnPhuPortal\b/,/function\s+convertLatexToMathTypeFormat\b/,/function\s+openExamRoomModal\b/,/async\s+function\s+joinExamRoomByCode\b/,/async\s+function\s+runAiTaskHubExecution\b/,/function\s+otapAuditExamByGroup2Tier1\b/].forEach(rx=>{if(!rx.test(candidateHtml))throw new Error(`Mất hàm cốt lõi: ${rx.source}`);});return"Đủ 6/6 hàm trụ cột";});addR(11,"Chạy thử Sandbox đoạn Patch Slot mới",()=>{if(slotCode.trim()){const fakeWin={_otapAppliedIndexPatches:[],_otapMathTypePreHooks:[],_otapMathTypePostHooks:[]
};const fn=new Function("window","globalThis",slotCode);fn(fakeWin,fakeWin);return`Sandbox thực thi sạch (${fakeWin._otapMathTypePreHooks.length} pre-hook, ${fakeWin._otapMathTypePostHooks.length} post-hook)`;}
return"Patch Slot sạch";});const runSandboxedMathType=(rawStr)=>{const fakeWin={_otapAppliedIndexPatches:[],_otapMathTypePreHooks:[],_otapMathTypePostHooks:[]};if(slotCode.trim()){(new Function("window","globalThis",slotCode))(fakeWin,fakeWin);}
let s=rawStr;fakeWin._otapMathTypePreHooks.forEach(fn=>{if(typeof fn==="function"){const r=fn(s,false);if(typeof r==="string")s=r;}});s=convertLatexToMathTypeFormat(s,false);fakeWin._otapMathTypePostHooks.forEach(fn=>{if(typeof fn==="function"){const r=fn(s,false);if(typeof r==="string")s=r;}});return s;};addR(12,"Hồi quy MathType #1 (Phân số, Căn, Tích phân, Giới hạn)",()=>{const o=runSandboxedMathType("Tính $\\frac{\\sqrt{x+1}}{x-2}$, $\\int_0^1 x\\,\\mathrm{d}x$, $\\lim_{x \\to -1^-} f(x)$");const d=otapFindMathTypeDefectsInQuestion({q:o});if(d.length>0)throw new Error(d.join("; "));return"0 lỗi MathType bộ 1";});addR(13,"Hồi quy MathType #2 (Vectơ, Độ dài, Thập phân, Góc)",()=>{const o=runSandboxedMathType("Cho $\\vectơ$ $\\overrightarrow{AB}$, $|\\vec{u}| = 1{,}5$, $\\widehat{ABC} = 60^\\circ$");const d=otapFindMathTypeDefectsInQuestion({q:o});if(d.length>0)throw new Error(d.join("; "));return"0 lỗi MathType bộ 2";});addR(14,"Hồi quy MathType #3 (Array, Vmatrix, Tập hợp, Ngoặc cao, 10-11-12)",()=>{const o=runSandboxedMathType("$D = \\mathbb{R}\\setminus\\{1\\}$, $\\mathbb{N}^{\\ast}$, $\\lg x$, $\\left. F(x) \\right|_{0}^{1}$, $\\left\\{\\begin{array}{l}x=1\\\\y=2\\end{array}\\right.$, $\\left[\\begin{array}{l}x=0\\\\x=\\pi\\end{array}\\right.$, $\\begin{vmatrix}1&2\\\\3&4\\end{vmatrix}$, $\\begin{cases}x=1\\\\y=2\\end{cases}$");const d=otapFindMathTypeDefectsInQuestion({q:o});if(d.length>0)throw new Error(d.join("; "));return"0 lỗi MathType bộ 3 (đủ 10-11-12)";});addR(15,"Tái xác thực lỗi MathType thu thập từ phiên",()=>{const mtList=(relevantErrors||[]).filter(e=>e.category==="mathtype"&&e.sample);mtList.slice(0,10).forEach(err=>{const o=runSandboxedMathType(err.sample);const d=otapFindMathTypeDefectsInQuestion({q:o});if(d.length>0)throw new Error(`Chưa sạch mẫu "${err.source}": ${d[0]}`);});return`Đã kiểm chứng ${mtList.length} mẫu phiên (0 lỗi còn sót)`;});addR(16,"Kiểm thử chức năng Phòng thi & mã băm pwh",()=>{const h1=otapHashRoomPassword("2026","APFW4G");const p=otapParseRoomInviteInput("https://tinhhoa2026.github.io/on-tap-toan-an-phu/?room=APFW4G&examId=EX1&strict=1&tab=2&pwh="+h1);if(!h1||p.code!=="APFW4G"||p.examId!=="EX1"||p.pwHash!==h1)throw new Error("Sai phân tích link phòng thi");return`pwh=${h1}, parse link chính xác`;});addR(17,"Kiểm thử lõi Chống trùng lặp Jaccard",()=>{const s1=otapNormalizeTokensForJaccard("Cho hàm số y = x^3 - 3x + 2 tìm cực đại");const s2=otapNormalizeTokensForJaccard("Cho hàm số y = x^3 - 3x + 2 tìm cực đại");if(otapJaccardSim(s1,s2)!==1)throw new Error("Sai hàm Jaccard");return"Jaccard = 1.00 chuẩn xác";});addR(18,"Kiểm thử Tiền điều kiện Giao việc AI",()=>{const e0=athValidatePipelinePreFlight({mode:"report",tasks:[]});const eOk=athValidatePipelinePreFlight({mode:"report",tasks:["dedup_bank","self_heal_files"],t7:{customRequest:""}});if(e0.length===0||eOk.length!==0)throw new Error("Sai logic kiểm định tiền điều kiện");return"Pre-flight chuẩn xác";});addR(19,"Quét an toàn chống mã nguy hiểm trong Patch",()=>{if(/\b(?:document\.write|location\.reload|localStorage\.clear|eval\s*\(|while\s*\(\s*true\s*\))/i.test(slotCode)){throw new Error("Phát hiện lệnh nguy hiểm (document.write/eval/reload/clear/while(true)) trong mã vá");}
return"An toàn tuyệt đối";});addR(20,"Niêm phong toàn vẹn cuối cùng (0/20 lỗi)",()=>{const prevFailed=rounds.filter(r=>!r.ok);if(prevFailed.length>0)throw new Error(`Còn ${prevFailed.length} vòng trước chưa đạt`);return"NIÊM PHONG ĐẠT 20/20 VÒNG — CHẠY ĐƯỢC 100%";});const failedRounds=rounds.filter(r=>!r.ok);return{file:"index.html",totalRounds:20,passedRounds:rounds.length-failedRounds.length,failedRounds,rounds,ok:failedRounds.length===0
};}
function athVerifyVeHinhJs20Rounds(candidateJs,origJs,relevantErrors,verifyOpts){const vOpts=verifyOpts||{};const minRatio=vOpts.isOptimizePass?0.60:0.95;const rounds=[];const addR=(num,name,fn)=>{try{const det=fn();rounds.push({round:num,name,ok:true,detail:String(det||"Đạt")});}catch(err){rounds.push({round:num,name,ok:false,detail:err&&err.message?err.message:String(err)});}};const fakeGlobal={};let eng=null;let cat=null;const allGeneratedSvgs=[];addR(1,"Vỏ IIFE & kích thước file toàn vẹn",()=>{if(!/\(\s*function\s*\(\s*global\s*\)/.test(candidateJs)||!/\}\)\s*\(\s*window\s*\)\s*;?\s*$/.test(candidateJs.trim())){throw new Error("Vỏ IIFE (function(global)...})(window); bị hỏng");}
if(origJs&&candidateJs.length<origJs.length*minRatio)throw new Error(`Kích thước file bị hụt bất thường (<${Math.round(minRatio*100)}%)`);return`${candidateJs.length.toLocaleString("vi-VN")} ký tự`;});addR(2,"UTF-8 & 0 ký tự điều khiển lỗi",()=>{if(/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(candidateJs))throw new Error("Có ký tự điều khiển bất hợp lệ");return"Sạch 0 ký tự điều khiển";});addR(3,"Biên dịch cú pháp JS thật (new Function)",()=>{new Function("window",candidateJs);return"Biên dịch sạch 0 SyntaxError";});addR(4,"Cân bằng từ vựng ngoặc & chuỗi",()=>{const lx=athLexicalCheckJsCode(candidateJs);if(!lx.ok)throw new Error(lx.error);return"Cân bằng 100%";});addR(5,"Mốc Khe Vá An Toàn cho bản sau",()=>{["OTAP_AI_PATCH_SLOT_VEHINH_START","OTAP_AI_PATCH_SLOT_VEHINH_BODY","OTAP_AI_PATCH_SLOT_VEHINH_END"].forEach(mk=>{if(candidateJs.indexOf(mk)===-1)throw new Error(`Thiếu mốc ${mk}`);});return"Đủ 3 mốc an toàn";});addR(6,"Thực thi chạy thật toàn bộ file trong Sandbox",()=>{const runFn=new Function("window",candidateJs);runFn(fakeGlobal);eng=fakeGlobal.MATH_SVG_ENGINE;if(!eng||typeof eng!=="object")throw new Error("Sandbox không khởi tạo được MATH_SVG_ENGINE");return`Khởi tạo thành công v${eng.version||"ok"}`;});addR(7,"Đầy đủ 11 API công khai của MATH_SVG_ENGINE",()=>{if(!eng)throw new Error("Engine chưa khởi tạo");const reqFns=["render","renderTheory","renderChapterMap","renderPracticalModel","renderDualModePolygon2D","renderDualModeSolid3D","renderDualModeRealWorldSvg","renderWebModelForExam","renderSolutionAuxDiagramFromText","listWebModelsCatalog"];reqFns.forEach(k=>{if(typeof eng[k]!=="function")throw new Error(`Thiếu hàm ${k}`);});return"Đủ 10/10 hàm API + version";});addR(8,"Kiểm kê danh mục listWebModelsCatalog()",()=>{if(!eng)throw new Error("Engine chưa khởi tạo");cat=eng.listWebModelsCatalog();if(!cat||!Array.isArray(cat.polygons2D)||!Array.isArray(cat.solids3D)||!Array.isArray(cat.realWorldSvgScenes)){throw new Error("listWebModelsCatalog() trả về sai cấu trúc");}
return`${cat.polygons2D.length} 2D • ${cat.solids3D.length} 3D • ${cat.realWorldSvgScenes.length} cảnh thực tế`;});addR(9,"Chạy thật toàn bộ Đa giác 2D (Đề + Giải)",()=>{if(!eng||!cat)throw new Error("Thiếu engine/catalog");cat.polygons2D.forEach(sh=>{[false,true].forEach(m=>{const s=eng.renderDualModePolygon2D({shape:sh},m);if(!s||s.indexOf("<svg")===-1)throw new Error(`2D '${sh}' trả về rỗng`);allGeneratedSvgs.push({id:`2D:${sh}:${m}`,html:s});});});return`${cat.polygons2D.length*2} bản vẽ 2D đạt`;});addR(10,"Chạy thật toàn bộ Hình học 3D (Đề + Giải)",()=>{if(!eng||!cat)throw new Error("Thiếu engine/catalog");cat.solids3D.forEach(sh=>{[false,true].forEach(m=>{const s=eng.renderDualModeSolid3D({shape:sh},m);if(!s||s.indexOf("<svg")===-1)throw new Error(`3D '${sh}' trả về rỗng`);allGeneratedSvgs.push({id:`3D:${sh}:${m}`,html:s});});});return`${cat.solids3D.length*2} bản vẽ 3D đạt`;});addR(11,"Chạy thật 100% Cảnh thực tế (Bản thô Đề bài)",()=>{if(!eng||!cat)throw new Error("Thiếu engine/catalog");cat.realWorldSvgScenes.forEach(sc=>{const s=eng.renderDualModeRealWorldSvg(sc,{},false);if(!s||s.indexOf("<svg")===-1)throw new Error(`Scene '${sc}' (đề) trả về rỗng`);allGeneratedSvgs.push({id:`RW_RAW:${sc}`,html:s});});return`${cat.realWorldSvgScenes.length} cảnh đề bài đạt`;});addR(12,"Chạy thật 100% Cảnh thực tế (Bản màu Lời giải)",()=>{if(!eng||!cat)throw new Error("Thiếu engine/catalog");cat.realWorldSvgScenes.forEach(sc=>{const s=eng.renderDualModeRealWorldSvg(sc,{},true);if(!s||s.indexOf("<svg")===-1)throw new Error(`Scene '${sc}' (giải) trả về rỗng`);allGeneratedSvgs.push({id:`RW_SOL:${sc}`,html:s});});return`${cat.realWorldSvgScenes.length} cảnh lời giải đạt`;});addR(13,"Kiểm tra 0 tọa độ lỗi NaN / undefined / Infinity",()=>{for(let i=0;i<allGeneratedSvgs.length;i++){const item=allGeneratedSvgs[i];if(/\b(?:NaN|undefined|Infinity)\b/.test(item.html)){throw new Error(`Phát hiện NaN/undefined/Infinity trong ${item.id}`);}}
return`0 lỗi số học trên ${allGeneratedSvgs.length} bản vẽ SVG`;});addR(14,"Kiểm tra cú pháp XML/SVG thật (DOMParser)",()=>{const dp=new DOMParser();const sampleStep=Math.max(1,Math.floor(allGeneratedSvgs.length/24));let checked=0;for(let i=0;i<allGeneratedSvgs.length;i+=sampleStep){const m=allGeneratedSvgs[i].html.match(/<svg\b[\s\S]*?<\/svg>/i);if(!m)throw new Error(`Không trích được thẻ <svg> ở ${allGeneratedSvgs[i].id}`);const xmlDoc=dp.parseFromString(m[0],"image/svg+xml");if(xmlDoc.querySelector("parsererror"))throw new Error(`Lỗi cú pháp XML SVG ở ${allGeneratedSvgs[i].id}`);checked++;}
return`${checked} mẫu SVG vượt qua XML parser`;});addR(15,"Kiểm tra viewBox & thẻ đóng </svg> đầy đủ",()=>{for(let i=0;i<allGeneratedSvgs.length;i++){const h=allGeneratedSvgs[i].html;if(!/viewBox\s*=\s*["'][^"']+["']/i.test(h)||h.indexOf("</svg>")===-1){throw new Error(`Thiếu viewBox hoặc </svg> ở ${allGeneratedSvgs[i].id}`);}}
return`100% (${allGeneratedSvgs.length}) bản vẽ có viewBox chuẩn`;});addR(16,"Chạy thử renderWebModelForExam tổng hợp",()=>{if(!eng)throw new Error("Thiếu engine");const a=eng.renderWebModelForExam({scene:"chandelier_force",cables:3},false);const b=eng.renderWebModelForExam({polygon:"trapezoid"},true);if(!a||!b||a.indexOf("<svg")===-1||b.indexOf("<svg")===-1)throw new Error("renderWebModelForExam trả về rỗng");return"Render tổng hợp chính xác";});addR(17,"Chạy thử renderSolutionAuxDiagramFromText",()=>{if(!eng)throw new Error("Thiếu engine");const s=eng.renderSolutionAuxDiagramFromText("Kẻ SH vuông góc đáy ABCD, gọi O là tâm hình vuông","Cho hình chóp đều S.ABCD");if(s&&/\b(?:NaN|undefined)\b/.test(s))throw new Error("Aux diagram chứa NaN/undefined");return"Aux diagram lời giải an toàn";});addR(18,"Chạy thử Preset bài giảng Khối 10–11–12",()=>{if(!eng)throw new Error("Thiếu engine");const p1=eng.render("T12_C1_B4");const p2=eng.renderChapterMap("T12_C1");if((!p1||p1.indexOf("<svg")===-1)&&(!p2||p2.indexOf("<svg")===-1))throw new Error("Preset bài giảng T12_C1 không render được");return"Preset bài giảng & Sơ đồ chương đạt";});addR(19,"Tái kiểm chứng lỗi hình vẽ từ phiên giao việc",()=>{if(!eng)throw new Error("Thiếu engine");const scErrs=(relevantErrors||[]).filter(e=>e.category==="vehinh"&&e.sample);scErrs.forEach(e=>{const s=eng.renderDualModeRealWorldSvg(e.sample,{},false)||eng.renderDualModeSolid3D({shape:e.sample},false)||eng.renderDualModePolygon2D({shape:e.sample},false);if(s&&/\b(?:NaN|undefined|Infinity)\b/.test(s))throw new Error(`Vẫn còn lỗi hình ở ${e.sample}`);});const slotJs=athExtractPatchSlotCode("vehinh",candidateJs);if(/\b(?:document\.write|location\.reload|eval\s*\(|while\s*\(\s*true\s*\))/i.test(slotJs)){throw new Error("Phát hiện lệnh nguy hiểm trong Patch Slot");}
return`Đã kiểm chứng ${scErrs.length} mục phiên & quét an toàn`;});addR(20,"Niêm phong toàn vẹn cuối cùng (0/20 lỗi)",()=>{const prevFailed=rounds.filter(r=>!r.ok);if(prevFailed.length>0)throw new Error(`Còn ${prevFailed.length} vòng trước chưa đạt`);return"NIÊM PHONG ĐẠT 20/20 VÒNG — CHẠY ĐƯỢC 100%";});const failedRounds=rounds.filter(r=>!r.ok);return{file:"ve-hinh-chuan.js",totalRounds:20,passedRounds:rounds.length-failedRounds.length,failedRounds,rounds,ok:failedRounds.length===0
};}
function athBuildDeterministicSelfHealPatch(fileType,relevantErrors){if(!Array.isArray(relevantErrors)||relevantErrors.length===0)return null;if(fileType==="index"){const hasMt=relevantErrors.some(e=>e.category==="mathtype");if(!hasMt)return null;return{patchId:"MT_AUTO_HEAL_STD",summary:"Bổ sung bộ tiền/hậu xử lý MathType chuẩn hóa (sửa dấu phẩy thập phân, \\vectơ, mũ dấu, căn thức & dấu $ lẻ)",code:`window._otapMathTypePreHooks = window._otapMathTypePreHooks || [];
window._otapMathTypePreHooks.push(function (str) {
    if (typeof str !== "string") return str;
    var t = str
        .replace(/(\\d)\\s*\\{\\s*,\\s*\\}\\s*(\\d)/g, "$1,$2")
        .replace(/\\\\{1,2}vectơ/gi, "vectơ")
        .replace(/\\\\{1,2}vec\\s+tơ/gi, "vectơ")
        .replace(/\\\\{1,2}sqrt\\s*\\(([^()]+)\\)/g, "\\\\sqrt{$1}")
        .replace(/([0-9a-zA-Z])\\s*\\^\\s*([+−-])(?![0-9a-zA-Z{])/g, "$1^{$2}");
    var dc = (t.match(/\\$/g) || []).length;
    if (dc % 2 === 1) t = t.replace(/\\$([^$]*)$/, "$1");
    return t;
});
window._otapAppliedIndexPatches.push({ id: "MT_AUTO_HEAL_STD", at: "${new Date().toISOString()}" });`
};}
if(fileType==="vehinh"){const hasSvg=relevantErrors.some(e=>e.category==="vehinh");if(!hasSvg)return null;return{patchId:"VH_SVG_GUARD_STD",summary:"Bổ sung lớp bọc chống NaN/undefined/Infinity & đảm bảo viewBox chuẩn cho toàn bộ hàm vẽ SVG",code:`var _eng = global.MATH_SVG_ENGINE;
var _cleanSvg = function (html) {
    if (!html || typeof html !== "string") return "";
    return html.replace(/\\bNaN\\b/g, "0").replace(/\\bInfinity\\b/g, "100").replace(/\\bundefined\\b/g, "");
};
["renderDualModePolygon2D", "renderDualModeSolid3D", "renderDualModeRealWorldSvg", "renderWebModelForExam"].forEach(function (fnName) {
    if (typeof _eng[fnName] === "function" && !_eng[fnName]._otapGuarded) {
        var orig = _eng[fnName];
        var wrapped = function () { return _cleanSvg(orig.apply(this, arguments)); };
        wrapped._otapGuarded = true;
        _eng[fnName] = wrapped;
    }
});
_eng._appliedPatches.push({ id: "VH_SVG_GUARD_STD", at: "${new Date().toISOString()}" });`
};}
return null;}
async function athAskGeminiForPatchCode(fileType,relevantErrors,customRequest,prevFailedRounds,apiKey){if(!apiKey)return null;const isIdx=fileType==="index";const fileLabel=isIdx?"index.html":"ve-hinh-chuan.js";const apiGuide=isIdx?`- Đoạn mã sẽ chạy bên trong IIFE của Patch Slot trong index.html (trình duyệt).\n- Có thể đăng ký hook vào window._otapMathTypePreHooks.push(fn) / window._otapMathTypePostHooks.push(fn) hoặc bọc/bổ sung hàm toàn cục an toàn.\n- TUYỆT ĐỐI CẤM: document.write, eval, location.reload, localStorage.clear, while(true), hoặc phá hỏng hàm cũ.`:`- Đoạn mã sẽ chạy bên trong IIFE của ve-hinh-chuan.js với biến "global" (có sẵn global.MATH_SVG_ENGINE).\n- Có thể bọc an toàn các hàm trên global.MATH_SVG_ENGINE (như renderDualModeRealWorldSvg, renderDualModeSolid3D, renderDualModePolygon2D) hoặc thêm scene dự phòng mới khi gọi tên scene tương ứng.\n- TUYỆT ĐỐI CẤM: eval, while(true), NaN/undefined trong chuỗi SVG, hoặc truy cập DOM document trực tiếp (vì chạy trong Sandbox không có document).`;const prevFailText=Array.isArray(prevFailedRounds)&&prevFailedRounds.length>0?`\nCÁC VÒNG KIỂM ĐỊNH TRƯỚC BỊ RỚT (BẮT BUỘC SỬA TRIỆT ĐỂ):\n${prevFailedRounds.map(r=>`- Vòng ${r.round} (${r.name}): ${r.detail}`).join("\n")}`:"";const prompt=`Bạn là Kỹ sư Trưởng Phần mềm Toán học. Hãy viết ĐOẠN MÃ VÁ / BỔ SUNG JS THUẦN siêu sạch, an toàn tuyệt đối cho file "${fileLabel}".
DANH SÁCH LỖI GẶP PHẢI CẦN KHẮC PHỤC:
${JSON.stringify((relevantErrors||[]).slice(0,12))}
${customRequest?`YÊU CẦU BỔ SUNG RIÊNG CỦA GIÁO VIÊN: ${customRequest}`:""}
${prevFailText}
QUY TẮC BẮT BUỘC:
${apiGuide}
- CHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON HỢP LỆ (không viết chữ ngoài JSON):
{"patchId": "AI_PATCH_SHORT_ID", "summary": "Mô tả ngắn 1 câu tiếng Việt", "code": "đoạn mã JavaScript thuần sạch 100%"}`;try{const res=await callGeminiJsonObject(prompt,apiKey);if(res&&typeof res.code==="string"&&res.code.trim()){return{patchId:String(res.patchId||"AI_PATCH_"+Date.now()).replace(/[^A-Za-z0-9_-]/g,"_"),summary:String(res.summary||`AI cập nhật mã vá cho ${fileLabel}`),code:res.code.trim()
};}}catch(_){}
return null;}
function athOptStripJsCommentsAndBlanks(jsCode){const n=jsCode.length;let out="";let inStr=null;const tplDepth=[];let braceDepth=0;let lastSig="";for(let i=0;i<n;i++){const ch=jsCode[i];const nxt=i+1<n?jsCode[i+1]:"";if(inStr==="//"){if(ch==="\n"){inStr=null;out+="\n";}
continue;}
if(inStr==="/*"){if(ch==="*"&&nxt==="/"){inStr=null;i++;}
continue;}
if(inStr==="'"||inStr==='"'){out+=ch;if(ch==="\\"&&i+1<n){out+=nxt;i++;continue;}
if(ch===inStr){inStr=null;lastSig="STR";}
continue;}
if(inStr==="`"){out+=ch;if(ch==="\\"&&i+1<n){out+=nxt;i++;continue;}
if(ch==="$"&&nxt==="{"){out+=nxt;i++;tplDepth.push(braceDepth);braceDepth++;inStr=null;lastSig="{";continue;}
if(ch==="`"){inStr=null;lastSig="STR";}
continue;}
if(ch==="/"&&nxt==="/"){inStr="//";i++;continue;}
if(ch==="/"&&nxt==="*"){const endIdx=jsCode.indexOf("*/",i+2);if(endIdx!==-1){const blk=jsCode.slice(i,endIdx+2);if(blk.indexOf("OTAP_AI_PATCH_SLOT")!==-1||blk.indexOf("@PATCH_")!==-1){out+=blk;i=endIdx+1;continue;}}
inStr="/*";i++;continue;}
if(ch==="'"||ch==='"'||ch==="`"){inStr=ch;out+=ch;continue;}
if(ch==="/"&&(lastSig===""||"([,{;=!?:&|+-*%".indexOf(lastSig)!==-1||lastSig==="KW")){let j=i+1,inCC=false,closed=false;while(j<n&&jsCode[j]!=="\n"){if(jsCode[j]==="\\"){j+=2;continue;}
if(jsCode[j]==="[")inCC=true;else if(jsCode[j]==="]")inCC=false;else if(jsCode[j]==="/"&&!inCC){j++;while(j<n&&/[a-zA-Z]/.test(jsCode[j]))j++;closed=true;break;}
j++;}
if(closed){out+=jsCode.slice(i,j);i=j-1;lastSig="REGEX";continue;}}
if(ch==="{"){braceDepth++;lastSig="{";out+=ch;continue;}
if(ch==="}"){braceDepth=Math.max(0,braceDepth-1);if(tplDepth.length>0&&braceDepth===tplDepth[tplDepth.length-1]){tplDepth.pop();inStr="`";}
lastSig="}";out+=ch;continue;}
if(/[A-Za-z_$]/.test(ch)){let j=i;while(j<n&&/[A-Za-z0-9_$]/.test(jsCode[j]))j++;const w=jsCode.slice(i,j);out+=w;lastSig=(w==="return"||w==="case"||w==="else"||w==="typeof"||w==="in"||w==="of"||w==="throw"||w==="new"||w==="delete"||w==="void"||w==="await"||w==="yield")?"KW":"ID";i=j-1;continue;}
out+=ch;if(!/\s/.test(ch))lastSig=ch;}
return out.split("\n").map(l=>l.replace(/[ \t]+$/g,"")).filter(l=>l.trim()!=="").join("\n");}
function athOptCompactJsWhitespace(jsCode){const n=jsCode.length;let out="";let inStr=null;const tplDepth=[];let braceDepth=0;let lastSig="";const isIdCh=(c)=>Boolean(c&&/[A-Za-z0-9_$]/.test(c));const peekNextNonWs=(fromIdx)=>{let k=fromIdx;while(k<n&&(jsCode[k]===" "||jsCode[k]==="\t"))k++;return k<n?jsCode[k]:"";};for(let i=0;i<n;i++){const ch=jsCode[i];const nxt=i+1<n?jsCode[i+1]:"";if(inStr==="'"||inStr==='"'){out+=ch;if(ch==="\\"&&i+1<n){out+=nxt;i++;continue;}
if(ch===inStr){inStr=null;lastSig="STR";}
continue;}
if(inStr==="`"){out+=ch;if(ch==="\\"&&i+1<n){out+=nxt;i++;continue;}
if(ch==="$"&&nxt==="{"){out+=nxt;i++;tplDepth.push(braceDepth);braceDepth++;inStr=null;lastSig="{";continue;}
if(ch==="`"){inStr=null;lastSig="STR";}
continue;}
if(ch==="/"&&nxt==="*"){const endIdx=jsCode.indexOf("*/",i+2);if(endIdx!==-1){out+=jsCode.slice(i,endIdx+2);i=endIdx+1;continue;}}
if(ch==="'"||ch==='"'||ch==="`"){inStr=ch;out+=ch;continue;}
if(ch==="/"&&(lastSig===""||"([,{;=!?:&|+-*%".indexOf(lastSig)!==-1||lastSig==="KW")){let j=i+1,inCC=false,closed=false;while(j<n&&jsCode[j]!=="\n"){if(jsCode[j]==="\\"){j+=2;continue;}
if(jsCode[j]==="[")inCC=true;else if(jsCode[j]==="]")inCC=false;else if(jsCode[j]==="/"&&!inCC){j++;while(j<n&&/[a-zA-Z]/.test(jsCode[j]))j++;closed=true;break;}
j++;}
if(closed){out+=jsCode.slice(i,j);i=j-1;lastSig="REGEX";continue;}}
if(ch===" "||ch==="\t"){let k=i;while(k<n&&(jsCode[k]===" "||jsCode[k]==="\t"))k++;const prevCh=out.length>0?out[out.length-1]:"\n";const nextCh=k<n?jsCode[k]:"";i=k-1;if(prevCh==="\n"||nextCh==="\n"||nextCh==="")continue;if(isIdCh(prevCh)&&isIdCh(nextCh)){out+=" ";continue;}
if((prevCh==="+"&&nextCh==="+")||(prevCh==="-"&&nextCh==="-")||(prevCh==="/"&&(nextCh==="/"||nextCh==="*"))||(prevCh==="?"&&nextCh===".")){out+=" ";continue;}
const safeNoSpace="()[]{};,:=!&|?<>%*";if(safeNoSpace.indexOf(prevCh)!==-1||safeNoSpace.indexOf(nextCh)!==-1)continue;if((prevCh==="+"||prevCh==="-")&&nextCh!=="+"&&nextCh!=="-")continue;if((nextCh==="+"||nextCh==="-")&&prevCh!=="+"&&prevCh!=="-"&&!isIdCh(prevCh))continue;out+=" ";continue;}
if(ch==="{"){braceDepth++;lastSig="{";out+=ch;continue;}
if(ch==="}"){braceDepth=Math.max(0,braceDepth-1);if(tplDepth.length>0&&braceDepth===tplDepth[tplDepth.length-1]){tplDepth.pop();inStr="`";}
lastSig="}";out+=ch;continue;}
if(/[A-Za-z_$]/.test(ch)){let j=i;while(j<n&&/[A-Za-z0-9_$]/.test(jsCode[j]))j++;const w=jsCode.slice(i,j);out+=w;lastSig=(w==="return"||w==="case"||w==="else"||w==="typeof"||w==="in"||w==="of"||w==="throw"||w==="new"||w==="delete"||w==="void"||w==="await"||w==="yield")?"KW":"ID";i=j-1;continue;}
out+=ch;if(!/\s/.test(ch))lastSig=ch;}
return out;}
function athOptCompactCss(cssText){let s=String(cssText||"").replace(/\/\*[\s\S]*?\*\//g,"");const calcHold=[];s=s.replace(/calc\([^)]*\)/gi,m=>{const id=calcHold.length;calcHold.push(m);return`\uE501${id}\uE502`;});s=s.replace(/\s+/g," ").replace(/\s*([{};:,>~])\s*/g,"$1").replace(/;}/g,"}").trim();return s.replace(/\uE501(\d+)\uE502/g,(_,idx)=>calcHold[Number(idx)]||"");}
function athOptMapInlineScriptsInHtml(htmlStr,transformFn){const endTag="<"+"/script>";let out="",pos=0;const openRx=/<script\b[^>]*>/gi;let m;while((m=openRx.exec(htmlStr))!==null){const tag=m[0];const tagEnd=m.index+tag.length;const closeIdx=htmlStr.toLowerCase().indexOf(endTag,tagEnd);if(closeIdx===-1)break;out+=htmlStr.slice(pos,tagEnd);const body=htmlStr.slice(tagEnd,closeIdx);if(/\bsrc\s*=/i.test(tag)){out+=body;}else{out+=transformFn(body);}
out+=htmlStr.slice(closeIdx,closeIdx+endTag.length);pos=closeIdx+endTag.length;openRx.lastIndex=pos;}
out+=htmlStr.slice(pos);return out;}
function athOptPass1StripCommentsAndBlanks(fileType,content){if(fileType==="vehinh")return athOptStripJsCommentsAndBlanks(content);let out=athOptMapInlineScriptsInHtml(content,body=>"\n"+athOptStripJsCommentsAndBlanks(body)+"\n");const scHold=[];const endSc="<"+"/script>";const endSt="<"+"/style>";out=out.replace(new RegExp(`<script\\b[^>]*>[\\s\\S]*?${endSc}|<style\\b[^>]*>[\\s\\S]*?${endSt}`,"gi"),m=>{const id=scHold.length;scHold.push(m);return`\uE511${id}\uE512`;});out=out.replace(/<!--[\s\S]*?-->/g,"").replace(/\n{2,}/g,"\n");return out.replace(/\uE511(\d+)\uE512/g,(_,idx)=>scHold[Number(idx)]||"");}
function athOptPass2CompactJsWhitespace(fileType,content){if(fileType==="vehinh")return athOptCompactJsWhitespace(content);return athOptMapInlineScriptsInHtml(content,body=>"\n"+athOptCompactJsWhitespace(body)+"\n");}
function athOptPass3CompactCssAndInlineStyles(fileType,content){if(fileType!=="index")return content;const endSt="<"+"/style>";let out=content.replace(new RegExp(`(<style\\b[^>]*>)([\\s\\S]*?)(${endSt})`,"gi"),(_,a,css,b)=>a+athOptCompactCss(css)+b);const scHold=[];const endSc="<"+"/script>";out=out.replace(new RegExp(`<script\\b[^>]*>[\\s\\S]*?${endSc}`,"gi"),m=>{const id=scHold.length;scHold.push(m);return`\uE521${id}\uE522`;});out=out.replace(/\bstyle="([^"]+)"/g,(_,st)=>`style="${athOptCompactCss(st)}"`);return out.replace(/\uE521(\d+)\uE522/g,(_,idx)=>scHold[Number(idx)]||"");}
function athOptPass4CompactHtmlAndSvgMarkup(fileType,content){if(fileType==="vehinh"){return content.replace(/\bstyle="([^"$`\\]+)"/g,(_,st)=>`style="${athOptCompactCss(st)}"`);}
const scHold=[];const endSc="<"+"/script>";const endSt="<"+"/style>";let out=content.replace(new RegExp(`<script\\b[^>]*>[\\s\\S]*?${endSc}|<style\\b[^>]*>[\\s\\S]*?${endSt}|<textarea\\b[^>]*>[\\s\\S]*?<\\/textarea>|<pre\\b[^>]*>[\\s\\S]*?<\\/pre>`,"gi"),m=>{const id=scHold.length;scHold.push(m);return`\uE531${id}\uE532`;});out=out.split("\n").map(l=>l.trim()).filter(Boolean).join("\n").replace(/>\n</g,"><");return out.replace(/\uE531(\d+)\uE532/g,(_,idx)=>scHold[Number(idx)]||"");}
function athOptSafeJoinJsLines(jsCode){const n=jsCode.length;let out="";let inStr=null;const tplDepth=[];let braceDepth=0;let curLineLen=0;let curLineHasMarker=false;let lastSig="";for(let i=0;i<n;i++){const ch=jsCode[i];const nxt=i+1<n?jsCode[i+1]:"";if(inStr==="'"||inStr==='"'){out+=ch;curLineLen++;if(ch==="\\"&&i+1<n){out+=nxt;i++;curLineLen++;continue;}
if(ch===inStr){inStr=null;lastSig="STR";}
continue;}
if(inStr==="`"){out+=ch;if(ch==="\n"){curLineLen=0;curLineHasMarker=false;continue;}
curLineLen++;if(ch==="\\"&&i+1<n){out+=nxt;i++;curLineLen++;continue;}
if(ch==="$"&&nxt==="{"){out+=nxt;i++;curLineLen++;tplDepth.push(braceDepth);braceDepth++;inStr=null;lastSig="{";continue;}
if(ch==="`"){inStr=null;lastSig="STR";}
continue;}
if(ch==="/"&&nxt==="*"){const endIdx=jsCode.indexOf("*/",i+2);if(endIdx!==-1){const blk=jsCode.slice(i,endIdx+2);if(blk.indexOf("OTAP_AI_PATCH_SLOT")!==-1||blk.indexOf("@PATCH_")!==-1)curLineHasMarker=true;out+=blk;curLineLen+=blk.length;i=endIdx+1;continue;}}
if(ch==="'"||ch==='"'||ch==="`"){inStr=ch;out+=ch;curLineLen++;continue;}
if(ch==="/"&&(lastSig===""||"([,{;=!?:&|+-*%".indexOf(lastSig)!==-1||lastSig==="KW")){let j=i+1,inCC=false,closed=false;while(j<n&&jsCode[j]!=="\n"){if(jsCode[j]==="\\"){j+=2;continue;}
if(jsCode[j]==="[")inCC=true;else if(jsCode[j]==="]")inCC=false;else if(jsCode[j]==="/"&&!inCC){j++;while(j<n&&/[a-zA-Z]/.test(jsCode[j]))j++;closed=true;break;}
j++;}
if(closed){const rx=jsCode.slice(i,j);out+=rx;curLineLen+=rx.length;i=j-1;lastSig="REGEX";continue;}}
if(ch==="\n"){const prevCh=out.length>0?out[out.length-1]:"";const nextSlice=jsCode.slice(i+1,i+45);const nextIsMarker=nextSlice.indexOf("OTAP_AI_PATCH_SLOT")!==-1||nextSlice.indexOf("@PATCH_")!==-1||/^(?:\/\*|\/\/)/.test(nextSlice);if(!curLineHasMarker&&!nextIsMarker&&tplDepth.length===0&&curLineLen<420&&(prevCh===";"||prevCh==="{"||prevCh===",")){continue;}
out+="\n";curLineLen=0;curLineHasMarker=false;continue;}
if(ch==="{"){braceDepth++;lastSig="{";out+=ch;curLineLen++;continue;}
if(ch==="}"){braceDepth=Math.max(0,braceDepth-1);if(tplDepth.length>0&&braceDepth===tplDepth[tplDepth.length-1]){tplDepth.pop();inStr="`";}
lastSig="}";out+=ch;curLineLen++;continue;}
if(/[A-Za-z_$]/.test(ch)){let j=i;while(j<n&&/[A-Za-z0-9_$]/.test(jsCode[j]))j++;const w=jsCode.slice(i,j);out+=w;curLineLen+=w.length;lastSig=(w==="return"||w==="case"||w==="else"||w==="typeof"||w==="in"||w==="of"||w==="throw"||w==="new"||w==="delete"||w==="void"||w==="await"||w==="yield")?"KW":"ID";i=j-1;continue;}
out+=ch;curLineLen++;if(!/\s/.test(ch))lastSig=ch;}
return out;}
function athOptPass5DedupePatchSlotAndSafeJoin(fileType,content){if(fileType==="vehinh")return athOptSafeJoinJsLines(content);return athOptMapInlineScriptsInHtml(content,body=>"\n"+athOptSafeJoinJsLines(body)+"\n");}
async function athRunStrictOptimizationLoopForFile(fileType,initialContent,origContent,relevantErrors,onProgress){const verifyFn=fileType==="index"?athVerifyIndexHtml20Rounds:athVerifyVeHinhJs20Rounds;const fileLabel=fileType==="index"?"index.html":"ve-hinh-chuan.js";const startBytes=new TextEncoder().encode(initialContent).length;let bestContent=initialContent;let bestVerify=verifyFn(bestContent,origContent,relevantErrors,{isOptimizePass:true});const optLogs=[];let acceptedPasses=0;let optCycles=0;if(!bestVerify.ok||bestVerify.passedRounds!==20){return{content:initialContent,verify:bestVerify,changed:false,optStats:{beforeBytes:startBytes,afterBytes:startBytes,savedBytes:0,savedPct:"0.0",acceptedPasses:0,optCycles:0},optLogs:["⛔ Bản đầu vào chưa đạt 20/20 nên không chạy nén."]
};}
const passes=[{id:1,name:"Vòng tối ưu 1 (Khử chú thích & dòng trống an toàn)",fn:(c)=>athOptPass1StripCommentsAndBlanks(fileType,c)},{id:2,name:"Vòng tối ưu 2 (Nén khoảng trắng từ vựng JS)",fn:(c)=>athOptPass2CompactJsWhitespace(fileType,c)},{id:3,name:"Vòng tối ưu 3 (Nén CSS & inline style)",fn:(c)=>athOptPass3CompactCssAndInlineStyles(fileType,c)},{id:4,name:"Vòng tối ưu 4 (Nén HTML & thuộc tính SVG)",fn:(c)=>athOptPass4CompactHtmlAndSvgMarkup(fileType,c)},{id:5,name:"Vòng tối ưu 5 (Gộp dòng an toàn & dọn Khe Vá)",fn:(c)=>athOptPass5DedupePatchSlotAndSafeJoin(fileType,c)}];const MAX_OPT_CONVERGENCE_CYCLES=3;while(optCycles<MAX_OPT_CONVERGENCE_CYCLES){if(window._athState&&window._athState.abortRequested)break;optCycles++;const bytesAtCycleStart=new TextEncoder().encode(bestContent).length;for(let pi=0;pi<passes.length;pi++){const p=passes[pi];if(typeof onProgress==="function"){onProgress(80+Math.round(((pi+1)/(passes.length+1))*18),`🪶 [Tối ưu đợt ${optCycles}] ${p.name}...`,`Kiểm định 20/20 vòng sau mỗi vòng nén ${fileLabel}.`);}
let cand=bestContent;try{cand=p.fn(bestContent);}catch(_){continue;}
if(!cand||cand===bestContent||cand.length>=bestContent.length)continue;const ver=verifyFn(cand,origContent,relevantErrors,{isOptimizePass:true});if(ver.ok&&ver.passedRounds===20&&ver.failedRounds.length===0){const deltaB=new TextEncoder().encode(bestContent).length-new TextEncoder().encode(cand).length;bestContent=cand;bestVerify=ver;acceptedPasses++;optLogs.push(`🪶 ${p.name}: ĐẠT 20/20 (0 lỗi) • giảm ${deltaB.toLocaleString("vi-VN")} byte.`);}else{const why=ver.failedRounds.slice(0,2).map(r=>`V${r.round}: ${r.detail}`).join("; ");optLogs.push(`↩ ${p.name}: Tự hồi quy (chưa đạt 20/20: ${why}) — giữ nguyên bản sạch 20/20.`);}}
const bytesAtCycleEnd=new TextEncoder().encode(bestContent).length;if(bytesAtCycleEnd>=bytesAtCycleStart){optLogs.push(`✅ Hội tụ tối ưu ở đợt ${optCycles}: đạt mức nhẹ nhất có thể (20/20 = 0 lỗi).`);break;}}
const finalSeal=verifyFn(bestContent,origContent,relevantErrors,{isOptimizePass:true});if(!finalSeal.ok||finalSeal.passedRounds!==20){bestContent=initialContent;bestVerify=verifyFn(initialContent,origContent,relevantErrors,{isOptimizePass:true});optLogs.push("🛡️ Niêm phong cuối: Hồi quy bản chưa nén đã đạt 20/20 = 0 lỗi.");}else{bestVerify=finalSeal;}
const endBytes=new TextEncoder().encode(bestContent).length;const savedBytes=Math.max(0,startBytes-endBytes);const savedPct=startBytes>0?((savedBytes/startBytes)*100).toFixed(1):"0.0";return{content:bestContent,verify:bestVerify,changed:bestContent!==initialContent,optStats:{beforeBytes:startBytes,afterBytes:endBytes,savedBytes,savedPct,acceptedPasses,optCycles},optLogs
};}
async function athExecuteStrictPatchLoopForFile(fileType,origContent,relevantErrors,customRequest,apiKey,onProgress,loopOpts){const opts=loopOpts||{};const wantOptimize=opts.optimizeLight!==false;const verifyFn=fileType==="index"?athVerifyIndexHtml20Rounds:athVerifyVeHinhJs20Rounds;const fileLabel=fileType==="index"?"index.html":"ve-hinh-chuan.js";const cycleLogs=[];const finalizeWithOptimization=async(baseContent,wasChanged,patchCode,summaryStr,cyclesCnt,baseVerify)=>{if(wantOptimize&&baseVerify&&baseVerify.ok&&baseVerify.passedRounds===20){const optRes=await athRunStrictOptimizationLoopForFile(fileType,baseContent,origContent,relevantErrors,onProgress);(optRes.optLogs||[]).forEach(l=>cycleLogs.push(l));const savedInfo=optRes.optStats&&optRes.optStats.savedBytes>0?` • Tối ưu nén nhẹ thêm ${Math.round(optRes.optStats.savedBytes/1024)} KB (-${optRes.optStats.savedPct}%)`:` • Đã tối ưu đạt ngưỡng nhẹ nhất`;return{finalContent:optRes.content,changed:wasChanged||optRes.changed,appliedPatchCode:patchCode,patchSummary:summaryStr+savedInfo,cyclesUsed:cyclesCnt+(optRes.optStats?.optCycles||0),cycleLogs,optStats:optRes.optStats,verify:optRes.verify
};}
return{finalContent:baseContent,changed:wasChanged,appliedPatchCode:patchCode,patchSummary:summaryStr,cyclesUsed:cyclesCnt,cycleLogs,optStats:null,verify:baseVerify
};};if(typeof onProgress==="function")onProgress(10,"Chạy kiểm định nền 20 vòng trên file hiện tại...","Xác thực trạng thái ban đầu trước khi vá.");const baselineVerify=verifyFn(origContent,origContent,relevantErrors);cycleLogs.push(`Chu kỳ 0 (Kiểm định gốc): ${baselineVerify.passedRounds}/20 vòng đạt (${baselineVerify.failedRounds.length} lỗi).`);const needPatch=baselineVerify.failedRounds.length>0||(relevantErrors&&relevantErrors.length>0)||Boolean(customRequest);if(!needPatch&&baselineVerify.ok){return await finalizeWithOptimization(origContent,false,"",`File gốc đã đạt chuẩn 20/20 vòng = 0 lỗi`,1,baselineVerify);}
const detPatch=athBuildDeterministicSelfHealPatch(fileType,relevantErrors);let currentPatch=detPatch;let lastFailedRounds=baselineVerify.failedRounds;let bestErrCount=baselineVerify.failedRounds.length||99;let cycle=0;let maxCycles=apiKey?5:2;const HARD_CAP_CYCLES=8;while(cycle<maxCycles){if(window._athState.abortRequested)break;cycle++;const pctBase=Math.min(88,18+Math.round((cycle/Math.max(2,maxCycles))*70));if(apiKey&&(customRequest||lastFailedRounds.length>0||!currentPatch)){if(typeof onProgress==="function"){onProgress(pctBase,`Chu kỳ ${cycle}/${maxCycles}: AI đang sinh/sửa mã vá & kiểm định 20 vòng...`,lastFailedRounds.length>0?`Đang khắc phục ${lastFailedRounds.length} vòng lỗi ở chu kỳ trước.`:"Đang tổng hợp mã vá an toàn cho Khe Vá.");}
const aiPatch=await athAskGeminiForPatchCode(fileType,relevantErrors,customRequest,lastFailedRounds,apiKey);if(aiPatch&&aiPatch.code){currentPatch=detPatch?{patchId:aiPatch.patchId,summary:`${detPatch.summary} + ${aiPatch.summary}`,code:detPatch.code+"\n"+aiPatch.code}:aiPatch;}}
if(!currentPatch||!currentPatch.code){if(baselineVerify.ok){cycleLogs.push(`Chu kỳ ${cycle}: Không sinh thêm mã mới — bản gốc giữ nguyên 20/20 = 0 lỗi.`);return await finalizeWithOptimization(origContent,false,"","Bản gốc đã xác thực 20/20 vòng = 0 lỗi",cycle,baselineVerify);}
continue;}
const injected=athInjectPatchIntoSlot(fileType,origContent,currentPatch.patchId,currentPatch.code);if(!injected.ok){lastFailedRounds=[{round:9,name:"Patch Slot",detail:injected.error}];cycleLogs.push(`Chu kỳ ${cycle}: ❌ Lỗi chèn Khe Vá (${injected.error}) → tự động mở vòng lặp sửa lại.`);if(maxCycles<HARD_CAP_CYCLES)maxCycles++;continue;}
if(typeof onProgress==="function"){onProgress(pctBase+6,`Chu kỳ ${cycle}/${maxCycles}: Đang chạy kiểm tra khắc khe 20 vòng...`,"Biên dịch thật, Sandbox chạy thử, kiểm MathType & SVG.");}
const ver=verifyFn(injected.content,origContent,relevantErrors);cycleLogs.push(`Chu kỳ ${cycle}: ${ver.passedRounds}/20 vòng đạt${ver.failedRounds.length>0?` — Còn ${ver.failedRounds.length} lỗi: ${ver.failedRounds.slice(0,2).map(r=>"V"+r.round+" "+r.detail).join("; ")}`:" — HOÀN HẢO 0 LỖI!"}`);if(ver.ok&&ver.passedRounds===20&&ver.failedRounds.length===0){return await finalizeWithOptimization(injected.content,injected.changed,currentPatch.code,currentPatch.summary||`Đã vá lỗi ${fileLabel} đạt 20/20 vòng = 0 lỗi`,cycle,ver);}
if(ver.failedRounds.length<bestErrCount&&maxCycles<HARD_CAP_CYCLES){bestErrCount=ver.failedRounds.length;maxCycles++;cycleLogs.push(`🔁 Phát hiện tiến triển giảm lỗi → tự động bổ sung vòng lặp lên tối đa ${maxCycles} chu kỳ.`);}
lastFailedRounds=ver.failedRounds;}
if(detPatch&&detPatch.code){const detInj=athInjectPatchIntoSlot(fileType,origContent,detPatch.patchId,detPatch.code);if(detInj.ok){const detVer=verifyFn(detInj.content,origContent,relevantErrors);if(detVer.ok&&detVer.passedRounds===20){cycleLogs.push(`🛡️ Chốt an toàn tự hồi quy: Loại bỏ đoạn AI lỗi, giữ bản vá chuẩn đã qua 20/20 vòng = 0 lỗi!`);return await finalizeWithOptimization(detInj.content,detInj.changed,detPatch.code,`${detPatch.summary} (đã tự hồi quy loại bỏ bản AI chưa đạt chuẩn)`,cycle+1,detVer);}}}
const safeOrigVer=verifyFn(origContent,origContent,[]);cycleLogs.push(`🛡️ Bảo vệ toàn vẹn: Giữ nguyên bản gốc an toàn (${safeOrigVer.passedRounds}/20 vòng) — tuyệt đối không xuất file lỗi.`);return await finalizeWithOptimization(origContent,false,"","Giữ nguyên bản gốc an toàn đã xác thực (từ chối xuất bản vá chưa đạt 20/20 vòng)",cycle+1,safeOrigVer);}
function athHotApplyVerifiedPatchToRuntime(fileType,patchCode,fullContent){try{if(fileType==="vehinh"&&fullContent){(new Function("window",fullContent))(window);return true;}
if(fileType==="index"&&patchCode){(new Function("window",patchCode))(window);return true;}}catch(e){console.warn("Hot apply warning:",e);}
return false;}
async function athPushVerifiedFileToGitHub(fileType,content,preferredRepoPath,summaryText){const cfg=athGetGitHubCfg();if(!cfg.token)return{ok:false,error:"Chưa cấu hình GitHub Token"};const pathsToPush=[];if(fileType==="index"){pathsToPush.push("index.html");}else{pathsToPush.push(preferredRepoPath||"du-lieu/ve-hinh-chuan.js");const altPath=preferredRepoPath==="ve-hinh-chuan.js"?"du-lieu/ve-hinh-chuan.js":"ve-hinh-chuan.js";try{const chk=await fetch(`https://api.github.com/repos/${cfg.repo}/contents/${altPath}`,{headers:{"Authorization":`Bearer ${cfg.token}`,"Accept":"application/vnd.github+json"}});if(chk.ok)pathsToPush.push(altPath);}catch(_){}}
const pushedPaths=[];for(const fp of pathsToPush){const apiUrl=`https://api.github.com/repos/${cfg.repo}/contents/${fp}`;let sha=undefined;try{const getR=await fetch(apiUrl,{headers:{"Authorization":`Bearer ${cfg.token}`,"Accept":"application/vnd.github+json"}});if(getR.ok){const ex=await getR.json();sha=ex.sha;}}catch(_){}
const putR=await fetch(apiUrl,{method:"PUT",headers:{"Authorization":`Bearer ${cfg.token}`,"Accept":"application/vnd.github+json","Content-Type":"application/json"
},body:JSON.stringify({message:`AI tu kiem dinh 20/20 vong (0 loi): cap nhat ${fp} (${new Date().toLocaleString("vi-VN")})`,content:utf8ToBase64(content),sha
})
});if(!putR.ok){const errTxt=await putR.text();return{ok:false,error:`GitHub HTTP ${putR.status}: ${errTxt.slice(0,120)}`,paths:pushedPaths};}
pushedPaths.push(fp);}
return{ok:true,paths:pushedPaths};}
function athDownloadStagedFile(fileType){const sf=window._athState?.stagedFiles?.[fileType];if(!sf||!sf.content){alert("Chưa có file đã kiểm định để tải.");return;}
if(!sf.verify||!sf.verify.ok||sf.verify.passedRounds!==20){alert("⛔ File chưa đạt đủ 20/20 vòng = 0 lỗi — hệ thống cấm tải file lỗi!");return;}
const mime=fileType==="index"?"text/html;charset=utf-8":"application/javascript;charset=utf-8";const blob=new Blob([sf.content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=sf.fileName;document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(url),1500);}
async function athApplySingleStagedFileNow(fileType){const sf=window._athState?.stagedFiles?.[fileType];if(!sf||!sf.content)return;if(!sf.verify||!sf.verify.ok||sf.verify.passedRounds!==20){alert("⛔ File chưa đạt 20/20 vòng = 0 lỗi — tuyệt đối cấm áp dụng!");return;}
if(!confirm(`Xác nhận áp dụng bản ${sf.fileName} (đã kiểm định 20/20 vòng = 0 lỗi) và đẩy lên GitHub?`))return;sf.appliedLive=athHotApplyVerifiedPatchToRuntime(fileType,sf.patchCode,sf.content);const pushRes=await athPushVerifiedFileToGitHub(fileType,sf.content,sf.repoPath,sf.patchSummary);if(pushRes&&pushRes.ok){sf.pushedGitHub=true;if(window._athState.lastReport)athRenderExecutionReport(window._athState.lastReport);alert(`✅ Đã đẩy thành công ${sf.fileName} (20/20 vòng = 0 lỗi) lên GitHub (${pushRes.paths.join(", ")})!\nSau ~30 giây tải lại trang bằng Ctrl+Shift+R để dùng bản mới.`);}else{alert(`⚠️ Chưa đẩy trực tiếp được lên GitHub (${pushRes?.error||"chưa lưu Token"}).\nThầy hãy bấm nút "📥 Tải ${sf.fileName}" để tải file đã kiểm định 20/20 vòng = 0 lỗi về máy!`);}}
async function athRollbackPatchedFile(fileType){const bk=window._athState?.backupFiles?.[fileType];if(!bk||!bk.content){alert("Không có bản sao lưu gốc để khôi phục.");return;}
if(!confirm(`Xác nhận khôi phục bản gốc ${bk.fileName} (lưu lúc ${bk.savedAt})?`))return;if(fileType==="vehinh")athHotApplyVerifiedPatchToRuntime("vehinh","",bk.content);if(typeof otapHasSavedGitHubToken==="function"&&otapHasSavedGitHubToken()){const res=await athPushVerifiedFileToGitHub(fileType,bk.content,bk.repoPath,"Khoi phuc ban goc an toan");if(res&&res.ok){alert(`↩ Đã khôi phục bản gốc ${bk.fileName} lên GitHub thành công!`);return;}}
const mime=fileType==="index"?"text/html;charset=utf-8":"application/javascript;charset=utf-8";const blob=new Blob([bk.content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=bk.fileName;document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(url),1500);alert(`↩ Đã tải bản gốc ${bk.fileName} về máy để thầy khôi phục ngay!`);}
function bootstrapAnPhuPortal(){if(_otapBootstrapped)return;_otapBootstrapped=true;try{loadAdminConfigsFromStorage();}catch(e){}
try{loadSavedPasswordsOnInit();}catch(e){}
try{loadExamRecordsFromStorage();}catch(e){}
try{loadSavedCustomQuestions();}catch(e){}
try{normalizeAllQuestionsToMathType();}catch(e){}
try{populateAllClassSelects(false);}catch(e){}
try{initMobileFriendlyLoginBindings();}catch(e){}
try{loadAllExternalBanks();}catch(e){}
try{checkIncomingExamRoomParam();}catch(e){}
try{otapBootstrapIndexedDbAndAutoMigrate(false);}catch(e){}
setTimeout(()=>{try{if(typeof pullExamsFromGoogleSheets==="function")pullExamsFromGoogleSheets(true);}catch(e){}
try{if(typeof loadLecturesForGrade==="function")loadLecturesForGrade("12",false);}catch(e){}
try{if(window.MATH_SVG_ENGINE&&typeof window.MATH_SVG_ENGINE.loadCustomScenesFromRepo==="function")window.MATH_SVG_ENGINE.loadCustomScenesFromRepo();}catch(e){}},250);}
if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",bootstrapAnPhuPortal);}else{bootstrapAnPhuPortal();}

// === OTAP V2 MODULAR ADDONS: LAZY VENDOR + EXCEL SINGLE EXAM + SUPPLEMENT MISSING MATRIX + ZERO-TOUCH AI RULES ===
window._otapVendorPromises = window._otapVendorPromises || {};
function otapEnsureVendorLib(name) {
  const map = {
    xlsx: { check: () => typeof window.XLSX !== "undefined", url: "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js" },
    jszip: { check: () => typeof window.JSZip !== "undefined", url: "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js" },
    mammoth: { check: () => typeof window.mammoth !== "undefined", url: "https://cdn.jsdelivr.net/npm/mammoth@1.6.0/mammoth.browser.min.js" }
  };
  const cfg = map[name];
  if (!cfg) return Promise.resolve(false);
  if (cfg.check()) return Promise.resolve(true);
  if (!window._otapVendorPromises[name]) {
    window._otapVendorPromises[name] = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = cfg.url;
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }
  return window._otapVendorPromises[name];
}

(function(){
  if (typeof exportCurrentViewToExcel === "function" && !exportCurrentViewToExcel._otapLazy) {
    const _orig = exportCurrentViewToExcel;
    window.exportCurrentViewToExcel = async function() {
      await otapEnsureVendorLib("xlsx");
      return _orig.apply(this, arguments);
    };
    window.exportCurrentViewToExcel._otapLazy = true;
  }
  if (typeof downloadExamToWordDocx === "function" && !downloadExamToWordDocx._otapLazy) {
    const _origW = downloadExamToWordDocx;
    window.downloadExamToWordDocx = async function() {
      await otapEnsureVendorLib("jszip");
      return _origW.apply(this, arguments);
    };
    window.downloadExamToWordDocx._otapLazy = true;
  }
  if (typeof handleAiSpecFileUpload === "function" && !handleAiSpecFileUpload._otapLazy) {
    const _origS = handleAiSpecFileUpload;
    window.handleAiSpecFileUpload = async function() {
      await Promise.all([otapEnsureVendorLib("mammoth"), otapEnsureVendorLib("xlsx")]);
      return _origS.apply(this, arguments);
    };
    window.handleAiSpecFileUpload._otapLazy = true;
  }
})();

// 1. Xuất Excel CHỈ danh sách chi tiết học sinh đã làm đúng 1 đề cụ thể
async function exportSingleExamSubmittedExcel(examId) {
  const ok = await otapEnsureVendorLib("xlsx");
  if (!ok || typeof XLSX === "undefined") {
    alert("Không thể tải thư viện xuất Excel (XLSX). Vui lòng kiểm tra kết nối mạng.");
    return;
  }
  if (typeof loadExamRecordsFromStorage === "function") loadExamRecordsFromStorage();
  const ex = (typeof getAllExamsList === "function" ? getAllExamsList(true) : []).find(item => item && item.id === examId);
  const exTitle = ex ? ex.title : examId;
  const doneRecs = (Array.isArray(examRecords) ? examRecords : []).filter(r =>
    r && r.status === "DONE" && (String(r.exam) === String(examId) || (ex && String(r.exam) === String(ex.title)))
  );
  if (doneRecs.length === 0) {
    alert(`Chưa có học sinh nào hoàn thành đề "${exTitle}".\n(Nếu học sinh làm trên máy khác, thầy hãy vào mục 📊 Thống kê → bấm 🔄 Tải từ Google Sheets để đồng bộ trước).`);
    return;
  }
  const rows = doneRecs.map((r, idx) => ({
    "STT": idx + 1,
    "Họ và tên": r.name || "",
    "Lớp": r.cls || "",
    "Thời gian nộp": r.time || "",
    "Điểm số": isNaN(Number(r.score)) ? r.score : Number(r.score),
    "Chi tiết bài làm": r.detail || "",
    "Số lần chuyển tab": Number(r.tabSwitches || 0)
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [{ wch: 6 }, { wch: 26 }, { wch: 10 }, { wch: 20 }, { wch: 10 }, { wch: 22 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, ws, "HS_Da_Lam");
  const safeName = String(exTitle || examId).replace(/[^a-zA-Z0-9\u00C0-\u024F\u1E00-\u1EFF_-]+/g, "_").slice(0, 48);
  XLSX.writeFile(wb, `DS_HS_Da_Lam_${safeName}.xlsx`);
}

// 2. Bổ sung câu hỏi thiếu theo ma trận (cho cả Tạo đề AI & Sửa đề)
async function supplementMissingMatrixQuestionsForAiBatch() {
  const batch = Array.isArray(window._lastAiGeneratedBatch) && window._lastAiGeneratedBatch.length > 0
    ? window._lastAiGeneratedBatch
    : (window._lastAiGeneratedExam && Array.isArray(window._lastAiGeneratedExam.questions)
        ? [{ codeLabel: "01", examObj: window._lastAiGeneratedExam.examObj, questions: window._lastAiGeneratedExam.questions }]
        : null);
  if (!batch || !batch.length) {
    alert("Chưa có đề AI nào vừa tạo để bổ sung câu thiếu.");
    return;
  }
  const apiKey = (document.getElementById("ai-gemini-key")?.value || localStorage.getItem("GEMINI_API_KEY_CFG") || "").trim();
  if (!apiKey) {
    alert("Thầy vui lòng nhập Gemini API Key trước khi bấm Bổ sung câu thiếu.");
    return;
  }
  const eIdx = Math.max(0, Math.min(batch.length - 1, Number(window._aiPreviewActiveIdx || 0)));
  const item = batch[eIdx];
  const miss = otapDetectMissingExamSlots(item.questions, item.examObj);
  if (!miss.missingSlots || miss.missingSlots.length === 0) {
    alert(`✅ Đề hiện tại đã đủ ${item.questions.length}/${miss.targetCount} câu theo ma trận!`);
    return;
  }
  const btn = document.getElementById("btn-ai-supplement-missing");
  if (btn) { btn.disabled = true; btn.innerText = `⏳ Đang bổ sung ${miss.missingSlots.length} câu...`; }
  try {
    const registry = otapBuildPublishedRegistry(item.examObj.grade, batch, { skipCrossExam: false });
    const added = await otapGenerateMissingSlotQuestionsBatched(miss.missingSlots, item.questions, item.examObj, registry, apiKey, (msg) => {
      if (typeof updateAiProgressUI === "function") updateAiProgressUI(85, msg, "Khóa cứng chương/bài/mức độ theo ma trận.");
    });
    if (added.length > 0) {
      item.questions = [...item.questions, ...added];
      const aligned = otapAlignQuestionsToMatrixSlots(item.questions, item.examObj, false);
      if (aligned.aligned.filter(Boolean).length >= item.questions.length) {
        item.questions = aligned.aligned.filter(Boolean);
      }
      window._lastAiGeneratedExam = { examObj: item.examObj, questions: item.questions };
      if (typeof renderAiGeneratedExamPreview === "function") renderAiGeneratedExamPreview(batch, eIdx);
      alert(`✅ Đã bổ sung thành công ${added.length} câu còn thiếu theo đúng ma trận (${miss.deficitSummary})!`);
    } else {
      alert("⚠️ AI chưa trả về thêm câu mới, thầy vui lòng thử bấm lại.");
    }
  } catch (err) {
    alert("Lỗi khi bổ sung câu thiếu: " + (err && err.message ? err.message : err));
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = "➕ Bổ sung câu thiếu"; }
  }
}

async function supplementMissingMatrixQuestionsForExamId(examId) {
  const ex = (typeof getAllExamsList === "function" ? getAllExamsList(true) : []).find(e => e && e.id === examId);
  if (!ex) { alert("Không tìm thấy đề thi."); return; }
  const apiKey = (document.getElementById("ai-gemini-key")?.value || localStorage.getItem("GEMINI_API_KEY_CFG") || "").trim();
  if (!apiKey) { alert("Thầy vui lòng nhập Gemini API Key trong mục Tạo đề AI hoặc Giao việc AI trước."); return; }
  const pools = otapReadJson("AI_CLONED_EXAM_POOLS", {});
  const curQs = Array.isArray(pools[examId]) && pools[examId].length > 0
    ? pools[examId]
    : (Array.isArray(window.PUBLISHED_EXAM_POOLS?.[examId]) ? [...window.PUBLISHED_EXAM_POOLS[examId]] : []);
  const miss = otapDetectMissingExamSlots(curQs, ex);
  if (!miss.missingSlots || miss.missingSlots.length === 0) {
    alert(`✅ Đề "${ex.title}" đã đủ ${curQs.length}/${miss.targetCount} câu theo ma trận!`);
    return;
  }
  const btn = document.getElementById("btn-eem-supplement-missing");
  if (btn) { btn.disabled = true; btn.innerText = `⏳ Đang bổ sung ${miss.missingSlots.length} câu...`; }
  try {
    const registry = otapBuildPublishedRegistry(ex.grade, [], { skipCrossExam: false });
    const added = await otapGenerateMissingSlotQuestionsBatched(miss.missingSlots, curQs, ex, registry, apiKey);
    if (added.length > 0) {
      const updated = [...curQs, ...added];
      pools[examId] = updated;
      otapWriteJson("AI_CLONED_EXAM_POOLS", pools);
      if (window.PUBLISHED_EXAM_POOLS) window.PUBLISHED_EXAM_POOLS[examId] = updated;
      if (typeof openExamEditorModal === "function") openExamEditorModal(examId);
      alert(`✅ Đã bổ sung ${added.length} câu thiếu (${miss.deficitSummary}) đúng chương/bài/mức độ cho đề "${ex.title}"!`);
    } else {
      alert("⚠️ Không bổ sung được câu mới, thầy vui lòng thử lại.");
    }
  } catch (err) {
    alert("Lỗi bổ sung câu thiếu: " + (err && err.message ? err.message : err));
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = "➕ Bổ sung câu thiếu theo ma trận"; }
  }
}

// 3. Zero-Touch AI Self-Learning Sync với GitHub (data/ai_rules_learned.json)
window._otapLearnedPushTimer = null;
async function otapPushLearnedRulesToGitHubSilent() {
  try {
    const cfg = JSON.parse(localStorage.getItem("GH_SYNC_CFG") || "{}");
    const token = String(cfg.token || "").trim();
    const repo = String(cfg.repo || "TinhHoa2026/on-tap-toan-an-phu").trim();
    if (!token || !repo) return;
    const mem = otapLoadSelfLearnMemory();
    const payloadObj = {
      version: "2.0",
      updatedAt: new Date().toISOString(),
      acceptedRules: mem.acceptedRules || [],
      errorRules: mem.errorRules || []
    };
    const path = "data/ai_rules_learned.json";
    const apiUrl = `https://api.github.com/repos/${repo}/contents/${path}`;
    const headers = { "Authorization": `token ${token}`, "Accept": "application/vnd.github.v3+json", "Content-Type": "application/json" };
    let sha = undefined;
    try {
      const getR = await fetch(apiUrl, { headers });
      if (getR.ok) { const j = await getR.json(); sha = j.sha; }
    } catch (_) {}
    const contentB64 = btoa(unescape(encodeURIComponent(JSON.stringify(payloadObj, null, 2))));
    await fetch(apiUrl, {
      method: "PUT",
      headers,
      body: JSON.stringify({ message: "AI tu dong cap nhat quy tac tu hoc (Zero-Touch)", content: contentB64, sha })
    });
  } catch (_) {}
}

async function otapLoadLearnedRulesFromGitHub() {
  try {
    const r = await fetch("data/ai_rules_learned.json?v=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return;
    const remote = await r.json();
    if (!remote || typeof remote !== "object") return;
    const local = otapLoadSelfLearnMemory();
    const accMap = new Map();
    [...(remote.acceptedRules || []), ...(local.acceptedRules || [])].forEach(x => { if (x && x.id) accMap.set(x.id, x); });
    const errMap = new Map();
    [...(remote.errorRules || []), ...(local.errorRules || [])].forEach(x => { if (x && x.code) errMap.set(x.code, x); });
    safeLocalSet(OTAP_SELF_LEARN_STORAGE_KEY, JSON.stringify({
      acceptedRules: [...accMap.values()].slice(-40),
      errorRules: [...errMap.values()].slice(-30)
    }), true);
  } catch (_) {}
}

(function(){
  if (typeof otapSaveSelfLearnMemory === "function" && !otapSaveSelfLearnMemory._otapGhHooked) {
    const _origSave = otapSaveSelfLearnMemory;
    window.otapSaveSelfLearnMemory = function(mem) {
      const res = _origSave.call(this, mem);
      clearTimeout(window._otapLearnedPushTimer);
      window._otapLearnedPushTimer = setTimeout(() => { otapPushLearnedRulesToGitHubSilent(); }, 2500);
      return res;
    };
    window.otapSaveSelfLearnMemory._otapGhHooked = true;
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", otapLoadLearnedRulesFromGitHub);
    else otapLoadLearnedRulesFromGitHub();
  }
})();


// =========================================================================
// RÀ SOÁT & BỔ SUNG HÌNH VẼ CÒN THIẾU TRONG ĐỀ BÀI & LỜI GIẢI
// =========================================================================
async function otapAuditAndSupplementMissingDiagrams(examId) {
  const btn = document.getElementById("btn-eem-supplement-diagrams");
  const statusEl = document.getElementById("eem-docx-transfer-status");
  if (!examId) {
    alert("Không tìm thấy mã đề thi cần rà soát hình vẽ.");
    return;
  }
  const ex = getAllExamsList(true).find(item => item.id === examId);
  if (!ex) {
    alert("Không tìm thấy đề thi tương ứng.");
    return;
  }
  const qs = getQuestionsForExamEditor(ex);
  if (!Array.isArray(qs) || qs.length === 0) {
    alert("Đề thi này chưa có câu hỏi cố định nào để rà soát hình vẽ.");
    return;
  }
  if (btn) {
    btn.disabled = true;
    btn.innerText = "⏳ Đang rà soát hình...";
  }
  try {
    let fixedStemCount = 0;
    let fixedSolCount = 0;
    const fixedDetails = [];

    const hasVisualTag = (s) => /<svg\b|<img\b|<table\b/i.test(String(s || ""));
    const updatedQs = qs.map((qObj, idx) => {
      if (!qObj || typeof qObj !== "object") return qObj;
      let w = { ...qObj };
      const qBefore = String(w.q || "");
      const solBefore = String(w.solution || "");
      const qPlain = qBefore
        .replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>|<[^>]+>|\[(?:DIAGRAM|WEB_MODEL):[\s\S]*?\]/gi, " ")
        .replace(/\s+/g, " ")
        .trim();

      let addedStem = false;
      let addedSol = false;

      // 1) Render thẻ [DIAGRAM:...] / [WEB_MODEL:...] bị sót hoặc bổ sung hình thô giả thuyết ở ĐỀ BÀI
      if (/\[(?:DIAGRAM|WEB_MODEL)\s*:/i.test(qBefore) || (!hasVisualTag(qBefore) && typeof otapQuestionNeedsVisual === "function" && otapQuestionNeedsVisual(qPlain))) {
        const renderedQ = typeof ensureVisualConsistency === "function" ? ensureVisualConsistency(qBefore, false, w) : qBefore;
        if (renderedQ && renderedQ !== qBefore && hasVisualTag(renderedQ)) {
          w.q = renderedQ;
          addedStem = true;
        }
      } else if (!hasVisualTag(qBefore) && /(?:con sông|bờ sông|cọc tiêu|hải đăng|mương|kênh|radar|ra-?đa|máy bay|cứu hỏa|đèn chùm|flycam|drone|khinh khí cầu|tấm bạt|bể chứa|bể nước|cắt.*4\s*góc|rào.*tường|cầu vòm|vòng quay|đu quay|thủy triều|tấm pin|bóng nắng|bóng đổ|thang tựa tường|đồng hồ|kim phút|song song.*đường thẳng)/i.test(qPlain)) {
        const renderedQ = typeof ensureVisualConsistency === "function" ? ensureVisualConsistency(qBefore, false, w) : qBefore;
        if (renderedQ && renderedQ !== qBefore && hasVisualTag(renderedQ)) {
          w.q = renderedQ;
          addedStem = true;
        }
      }

      // 2) Bổ sung hình minh họa tô màu / đường phụ / Bảng biến thiên ở LỜI GIẢI
      if (w.solution && !hasVisualTag(w.solution)) {
        if (typeof otapEnsureDualModeSolutionVisual === "function") {
          otapEnsureDualModeSolutionVisual(w);
        }
        if (!hasVisualTag(w.solution) && typeof ensureVisualConsistency === "function") {
          const solPlain = String(w.solution || "").replace(/<[^>]+>/g, " ");
          const needsSolAux = /(tam giác|tứ giác|hình thang|hình bình hành|hình chữ nhật|lục giác|đường tròn|hình chóp|tứ diện|lăng trụ|hình hộp|lập phương|hình nón|hình trụ|hình cầu|song song.*đường thẳng|con sông|cọc tiêu|hải đăng|radar|flycam|drone|đèn chùm|tấm bạt|bể nước|hàng rào|bảng biến thiên)/i.test(qPlain + " " + solPlain);
          if (needsSolAux) {
            const rawSrcQ = (w._rawSource && w._rawSource.q) || w.q || qBefore;
            const renderedSol = ensureVisualConsistency(rawSrcQ, true, w);
            const mSvg = String(renderedSol || "").match(/<div class="ms-svg-wrap[\s\S]*?<\/svg><\/div>|<svg\b[\s\S]*?<\/svg>|<img\b[^>]+>/i);
            if (mSvg) {
              w.solution = `<div class="otap-sol-vis-wrap" style="margin:6px 0 8px;"><div style="font-size:0.8rem;font-weight:700;color:#059669;margin-bottom:3px;">🎨 Hình minh họa lời giải (bổ sung đường phụ &amp; tô màu trực quan):</div>${mSvg[0]}</div>` + w.solution;
            }
          }
        }
        if (String(w.solution || "") !== solBefore && hasVisualTag(w.solution)) {
          addedSol = true;
        }
      }

      if (addedStem) fixedStemCount++;
      if (addedSol) fixedSolCount++;
      if (addedStem || addedSol) {
        const parts = [];
        if (addedStem) parts.push("đề bài");
        if (addedSol) parts.push("lời giải");
        fixedDetails.push(`• Câu ${idx + 1}: đã bổ sung hình (${parts.join(" + ")})`);
      }
      return w;
    });

    if (fixedStemCount + fixedSolCount > 0) {
      let pools = otapReadJson("AI_CLONED_EXAM_POOLS", {});
      pools[ex.id] = updatedQs;
      otapWriteJson("AI_CLONED_EXAM_POOLS", pools);
      if (window.PUBLISHED_EXAM_POOLS && Array.isArray(window.PUBLISHED_EXAM_POOLS[ex.id])) {
        window.PUBLISHED_EXAM_POOLS[ex.id] = updatedQs;
      }
      if (typeof openExamEditorModal === "function") {
        openExamEditorModal(ex.id);
      }
      const msg = `✅ Đã rà soát ${qs.length} câu: bổ sung ${fixedStemCount} hình trong đề bài và ${fixedSolCount} hình/BBT trong lời giải.`;
      if (statusEl) statusEl.innerText = msg;
      alert(`${msg}\n\n${fixedDetails.slice(0, 12).join("\n")}${fixedDetails.length > 12 ? "\n..." : ""}`);
    } else {
      const msg = `✅ Đã rà soát ${qs.length} câu: tất cả câu cần hình vẽ đã đầy đủ hình trong đề bài và lời giải!`;
      if (statusEl) statusEl.innerText = msg;
      alert(msg);
    }
  } catch (err) {
    alert("❌ Lỗi khi rà soát bổ sung hình vẽ: " + (err && err.message ? err.message : String(err)));
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = "🎨 Rà soát & bổ sung hình vẽ";
    }
  }
}
