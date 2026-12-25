(function(global){
"use strict";
const STORE_KEY="OTAP_ESSAY_SUBMISSIONS_V27";
const IDB_NAME="OTAP_ESSAY_MEDIA_DB_V1";
const IDB_STORE="photos";
const SYMBOLS=["≤","≥","≠","∈","⊂","∩","∪","⇔","⇒","∞","√","±","π","()/()"];

function escH(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function fmtScore(n){const v=Math.round((Number(n)||0)*100)/100;return String(v).replace(".",",");}
function roundStep(val,step){const st=step||0.25;return Math.round((Number(val)||0)/st)*st;}

/* --- Lightweight IndexedDB for compressed paper photos (ZERO localStorage bloat!) --- */
let _idbPromise=null;
function openMediaDb(){
  if(_idbPromise)return _idbPromise;
  _idbPromise=new Promise((resolve)=>{
    try{
      if(typeof indexedDB==="undefined"){resolve(null);return;}
      const req=indexedDB.open(IDB_NAME,1);
      req.onupgradeneeded=(ev)=>{const db=ev.target.result;if(!db.objectStoreNames.contains(IDB_STORE))db.createObjectStore(IDB_STORE);};
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>resolve(null);
    }catch(_){resolve(null);}
  });
  return _idbPromise;
}
async function savePhotoIdb(photoId,dataUrl){
  if(!photoId||!dataUrl)return false;
  const db=await openMediaDb();
  if(!db)return false;
  return new Promise((resolve)=>{
    try{
      const tx=db.transaction(IDB_STORE,"readwrite");
      tx.objectStore(IDB_STORE).put(dataUrl,photoId);
      tx.oncomplete=()=>resolve(true);
      tx.onerror=()=>resolve(false);
    }catch(_){resolve(false);}
  });
}
async function getPhotoIdb(photoId){
  if(!photoId)return"";
  const db=await openMediaDb();
  if(!db)return"";
  return new Promise((resolve)=>{
    try{
      const tx=db.transaction(IDB_STORE,"readonly");
      const r=tx.objectStore(IDB_STORE).get(photoId);
      r.onsuccess=()=>resolve(r.result||"");
      r.onerror=()=>resolve("");
    }catch(_){resolve("");}
  });
}

function loadSubmissions(){
  try{
    const arr=typeof global.otapReadJson==="function"?global.otapReadJson(STORE_KEY,[]):JSON.parse(localStorage.getItem(STORE_KEY)||"[]");
    return Array.isArray(arr)?arr:[];
  }catch(_){return[];}
}
function saveSubmissions(list){
  const trimmed=(Array.isArray(list)?list:[]).slice(0,180).map(it=>{
    const c={...it};
    if(c.items)c.items=c.items.map(x=>{const nx={...x};delete nx._inlinePhotoData;return nx;});
    return c;
  });
  if(typeof global.otapWriteJson==="function")global.otapWriteJson(STORE_KEY,trimmed);
  else try{localStorage.setItem(STORE_KEY,JSON.stringify(trimmed));}catch(_){}
}

/* === V39 GENERAL ESSAY GUIDED-QUESTION & DETERMINISTIC VERIFICATION ENGINE (ALL 24 CHAPTERS 10–11–12) === */
const ESSAY_DOMAIN_RULES={
  // --- TOÁN 10 ---
  T10_C1_MENH_DE:{
    label:"Toán 10 – Chương 1: Mệnh đề & Phủ định",
    forbidden:/hệ\s*bất\s*phương\s*trình|đầu\s*mút|đạo\s*hàm|tích\s*phân|oxyz|tìm\s*giá\s*trị\s*tham\s*số|đỉnh\s*miền\s*nghiệm|đặt\s*ẩn.*tập\s*hợp/i,
    symbols:["∀","∃","⇒","⇔","<","≤",">","≥","≠","∈"],
    stepsByLevel:{
      NB:["Xác định mệnh đề gốc / phát biểu khẳng định và đối tượng biến trong đề bài.","Phát biểu chính xác mệnh đề phủ định (hoặc mệnh đề đảo / kéo theo) theo yêu cầu đề."],
      TH:["Xác định mệnh đề gốc, lượng từ / cụm từ khẳng định cần biến đổi từ giả thiết.","Phát biểu chính xác mệnh đề phủ định (hoặc kéo theo / tương đương) bằng ngôn ngữ chuẩn.","Xét tính đúng/sai và giải thích ngắn gọn hoặc nêu ví dụ minh họa."],
      VD:["Xác định mệnh đề gốc, đối tượng biến và cụm từ khẳng định trọng tâm cần phủ định.","Phát biểu chính xác mệnh đề phủ định bằng ngôn ngữ toán học chuẩn (chú ý đổi đúng quan hệ so sánh/lượng từ).","Đối chiếu tính đối lập đúng/sai giữa mệnh đề gốc và mệnh đề phủ định trên một trường hợp cụ thể.","Nêu rõ ý nghĩa thực tiễn hoặc kết luận áp dụng theo đúng yêu cầu của đề bài."]
    }
  },
  T10_C1_TAP_HOP:{
    label:"Toán 10 – Chương 1: Tập hợp & Phép toán tập hợp",
    forbidden:/đạo\s*hàm|tích\s*phân|oxyz|lượng\s*giác|xác\s*suất/i,
    symbols:["∈","∉","⊂","∩","∪","\\","∅","≤","≥","<",">","∞"],
    stepsByLevel:{
      NB:["Biểu diễn đúng các tập hợp / khoảng, đoạn đã cho từ giả thiết.","Thực hiện phép toán tập hợp (giao, hợp, hiệu, phần bù) và kết luận kết quả."],
      TH:["Biểu diễn các tập hợp đã cho trên trục số (hoặc liệt kê phần tử / biểu đồ Ven).","Thiết lập điều kiện tập hợp (giao, hợp, tập con) theo yêu cầu đề bài.","Giải điều kiện, đối chiếu dấu đầu mút (<, ≤) và kết luận."] ,
      VD:["Xác định các tập hợp và biểu diễn dữ kiện thực tiễn (hoặc khoảng/đoạn chứa tham số).","Thiết lập quan hệ tập hợp (giao, hợp, tập con hoặc công thức lực lượng biểu đồ Ven).","Biến đổi, giải điều kiện tham số (kiểm tra chặt dấu < và ≤ ở đầu mút) hoặc tính số phần tử.","Đối chiếu điều kiện bài toán và kết luận đáp số rõ ràng."]
    }
  },
  T10_C2_LP:{
    label:"Toán 10 – Chương 2: BPT & Hệ BPT bậc nhất hai ẩn",
    forbidden:/đạo\s*hàm|tích\s*phân|oxyz|mệnh\s*đề\s*phủ\s*định|lượng\s*giác/i,
    symbols:["≤","≥","<",">","=","+","−","×","(;)"],
    stepsByLevel:{
      NB:["Đặt ẩn x, y kèm điều kiện thực tế (x ≥ 0, y ≥ 0) từ giả thiết.","Viết bất phương trình / hệ bất phương trình bậc nhất hai ẩn biểu thị ràng buộc."],
      TH:["Đặt ẩn và điều kiện, lập hệ bất phương trình ràng buộc và biểu thức mục tiêu F(x; y).","Xác định miền nghiệm đa giác và tọa độ các đỉnh của miền nghiệm.","Tính giá trị F(x; y) tại các đỉnh và kết luận phương án tối ưu."],
      VD:["Gọi ẩn (x; y), nêu điều kiện và lập đầy đủ hệ bất phương trình ràng buộc từ đề bài.","Viết biểu thức hàm mục tiêu F(x; y) (lợi nhuận / chi phí / dinh dưỡng) cần tối ưu.","Xác định miền nghiệm và tính tọa độ các đỉnh của miền đa giác nghiệm.","Tính giá trị F(x; y) tại từng đỉnh, so sánh và kết luận phương án tối ưu thực tế."]
    }
  },
  T10_C3_TRIG:{
    label:"Toán 10 – Chương 3: Hệ thức lượng trong tam giác",
    forbidden:/đạo\s*hàm|tích\s*phân|oxyz|mệnh\s*đề\s*phủ\s*định|hệ\s*bất\s*phương\s*trình/i,
    symbols:["°","√","≈","=","≤","≥","sin","cos","tan"],
    stepsByLevel:{
      NB:["Tóm tắt các cạnh và góc đã biết của tam giác từ giả thiết.","Áp dụng trực tiếp định lí côsin / sin (hoặc công thức diện tích) để tính và kết luận."],
      TH:["Mô hình hóa giả thiết thành tam giác với đầy đủ cạnh, góc đã biết.","Chọn và áp dụng định lí côsin / định lí sin / công thức Heron để tính đại lượng trung gian.","Tính kết quả cuối cùng, làm tròn đúng quy tắc và kết luận."],
      VD:["Mô hình hóa tình huống đo đạc thực tế thành các tam giác và xác định góc/cạnh đã cho.","Áp dụng định lí sin hoặc định lí côsin tính cạnh/góc trung gian.","Tính khoảng cách / chiều cao / diện tích theo yêu cầu bài toán.","Kiểm tra tính hợp lí, làm tròn theo yêu cầu và kết luận kèm đơn vị."]
    }
  },
  T10_C4_VECTO:{
    label:"Toán 10 – Chương 4: Vectơ & Tích vô hướng Oxy",
    forbidden:/đạo\s*hàm|tích\s*phân|oxyz|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị/i,
    symbols:["→","⊥","∥","=","√","°","·","(;)"],
    stepsByLevel:{
      NB:["Xác định tọa độ các điểm / vectơ (hoặc biểu diễn vectơ) từ giả thiết.","Áp dụng quy tắc cộng/trừ vectơ hoặc công thức tích vô hướng để tính và kết luận."],
      TH:["Biểu diễn các vectơ liên quan theo hệ trục Oxy hoặc theo hai vectơ cơ sở.","Áp dụng quy tắc 3 điểm, quy tắc hình bình hành hoặc công thức tích vô hướng.","Tính độ dài / góc / hợp lực và kết luận theo yêu cầu đề."],
      VD:["Mô hình hóa dữ kiện (lực, vận tốc, vị trí) bằng các vectơ hoặc tọa độ trong Oxy.","Phân tích vectơ thành phần và thiết lập biểu thức tổng vectơ / tích vô hướng.","Tính độ lớn hợp lực, góc giữa hai vectơ hoặc công cơ học (A = F·d·cos α).","Kiểm tra đơn vị, làm tròn (nếu cần) và kết luận bài toán."]
    }
  },
  T10_C5_STAT:{
    label:"Toán 10 – Chương 5: Số đặc trưng mẫu không ghép nhóm",
    forbidden:/đạo\s*hàm|tích\s*phân|oxyz|mệnh\s*đề\s*phủ\s*định|hệ\s*bất\s*phương\s*trình/i,
    symbols:["x̄","Q₁","Q₂","Q₃","ΔQ","s²","s","≈","√"],
    stepsByLevel:{
      NB:["Sắp xếp mẫu số liệu theo thứ tự không giảm và xác định cỡ mẫu n.","Tính số đặc trưng yêu cầu (trung bình, trung vị, tứ phân vị hoặc khoảng biến thiên) và kết luận."],
      TH:["Sắp xếp mẫu số liệu và tính số trung bình / các tứ phân vị Q₁, Q₂, Q₃.","Tính khoảng tứ phân vị ΔQ hoặc phương sai s², độ lệch chuẩn s.","Nêu nhận xét ngắn gọn về mức độ phân tán / giá trị bất thường theo yêu cầu đề."],
      VD:["Sắp xếp số liệu, xác định cỡ mẫu n và tính các tứ phân vị Q₁, Q₃ (hoặc số trung bình x̄).","Tính khoảng tứ phân vị ΔQ = Q₃ − Q₁ hoặc phương sai s², độ lệch chuẩn s.","Kiểm tra ngưỡng giá trị ngoại lệ (Q₁ − 1,5ΔQ; Q₃ + 1,5ΔQ) hoặc so sánh hai mẫu số liệu.","Rút ra kết luận và nhận xét thực tiễn trả lời đúng câu hỏi đề bài."]
    }
  },
  T10_C6_QUAD:{
    label:"Toán 10 – Chương 6: Hàm số bậc hai, Tam thức & PT chứa căn",
    forbidden:/đạo\s*hàm|tích\s*phân|oxyz|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị/i,
    symbols:["≤","≥","<",">","≠","√","∈","∪","∞"],
    stepsByLevel:{
      NB:["Tìm tập xác định / điều kiện xác định (hoặc tọa độ đỉnh, trục đối xứng của parabol).","Giải trực tiếp hoặc lập bảng xét dấu tam thức bậc hai và kết luận."],
      TH:["Đặt điều kiện xác định (hoặc thiết lập hàm số bậc hai từ giả thiết thực tế).","Lập phương trình / xét dấu tam thức bậc hai / bình phương hai vế khử căn.","Giải tìm nghiệm hoặc giá trị lớn nhất/nhỏ nhất tại đỉnh parabol, đối chiếu điều kiện và kết luận."],
      VD:["Chọn hệ trục / đặt biến, nêu điều kiện và lập mô hình hàm bậc hai (hoặc bất phương trình bậc hai).","Tìm hệ số của parabol hoặc xét dấu tam thức bậc hai (Δ, nghiệm).","Giải tìm nghiệm / giá trị tối ưu và thử lại với điều kiện xác định.","Kết luận đầy đủ đáp số và ý nghĩa thực tế của bài toán."]
    }
  },
  T10_C7_OXY:{
    label:"Toán 10 – Chương 7: Phương pháp tọa độ trong mặt phẳng Oxy",
    forbidden:/đạo\s*hàm|tích\s*phân|oxyz|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị/i,
    symbols:["⊥","∥","=","√","≤","≥","(;)"],
    stepsByLevel:{
      NB:["Xác định vectơ pháp tuyến/chỉ phương (hoặc tâm và bán kính đường tròn / tiêu điểm conic).","Viết phương trình đường thẳng / đường tròn / conic theo công thức chuẩn và rút gọn."],
      TH:["Xác định yếu tố hình học (VTPT/VTCP, tâm I, bán kính R hoặc bán trục a, b).","Viết phương trình đường thẳng / đường tròn / conic tương ứng.","Tính khoảng cách, góc hoặc tìm tọa độ giao điểm và kết luận."],
      VD:["Gắn hệ trục tọa độ Oxy phù hợp và xác định tọa độ các điểm/đường từ đề bài.","Thiết lập phương trình đường thẳng, đường tròn hoặc đường conic (elip, hypebol, parabol).","Áp dụng công thức khoảng cách / tiếp tuyến / giao điểm để giải đại lượng cần tìm.","Đối chiếu điều kiện hình học thực tế và kết luận."]
    }
  },
  T10_C8_COMB:{
    label:"Toán 10 – Chương 8: Đại số tổ hợp & Nhị thức Newton",
    forbidden:/đạo\s*hàm|tích\s*phân|oxyz|mệnh\s*đề\s*phủ\s*định|hệ\s*bất\s*phương\s*trình/i,
    symbols:["!","C","A","P","=","+","×"],
    stepsByLevel:{
      NB:["Phân tích bài toán theo quy tắc cộng/nhân (hoặc công thức số hạng tổng quát khai triển Newton).","Tính số cách chọn / hệ số cần tìm và kết luận."],
      TH:["Chia trường hợp (hoặc phân bước chọn) rõ ràng, tránh đếm trùng hoặc bỏ sót.","Tính số phương án của từng trường hợp bằng hoán vị, chỉnh hợp, tổ hợp (hoặc tìm k trong Newton).","Tổng hợp kết quả theo quy tắc cộng/nhân và kết luận."],
      VD:["Phân tích ràng buộc đề bài, chọn chiến lược đếm trực tiếp (chia trường hợp) hoặc đếm phần bù.","Thiết lập biểu thức tổ hợp/chỉnh hợp (hoặc số hạng tổng quát $C_n^k a^{n-k} b^k$) cho từng bước.","Tính chính xác giá trị từng phần và tổng hợp kết quả.","Kiểm tra lại tránh đếm lặp và kết luận đáp số."]
    }
  },
  T10_C9_PROB:{
    label:"Toán 10 – Chương 9: Xác suất cổ điển",
    forbidden:/đạo\s*hàm|tích\s*phân|oxyz|mệnh\s*đề\s*phủ\s*định|đạo\s*hàm/i,
    symbols:["Ω","P(A)","n(Ω)","n(A)","C","=","()/()"],
    stepsByLevel:{
      NB:["Mô tả phép thử và tính số phần tử không gian mẫu n(Ω).","Tính số kết quả thuận lợi n(A) và xác suất P(A) = n(A)/n(Ω)."],
      TH:["Tính số phần tử của không gian mẫu n(Ω).","Gọi biến cố A (hoặc biến cố đối Ā) và tính số kết quả thuận lợi n(A).","Tính xác suất P(A) = n(A)/n(Ω), rút gọn phân số/làm tròn và kết luận."],
      VD:["Xác định phép thử ngẫu nhiên và tính chính xác số phần tử không gian mẫu n(Ω).","Gọi biến cố cần tính (hoặc biến cố đối) và chia các trường hợp thuận lợi rời nhau.","Tính tổng số kết quả thuận lợi n(A) bằng quy tắc đếm / tổ hợp.","Tính P(A) = n(A)/n(Ω) (hoặc 1 − P(Ā)), rút gọn và kết luận."]
    }
  },
  // --- TOÁN 11 ---
  T11_C1_TRIG:{
    label:"Toán 11 – Chương 1: Hàm số lượng giác & PT lượng giác",
    forbidden:/oxyz|tích\s*phân|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị/i,
    symbols:["π","rad","°","∈","ℤ","=","±","()/()"],
    stepsByLevel:{
      NB:["Đặt điều kiện xác định (nếu có) và đưa phương trình lượng giác về dạng cơ bản.","Viết họ nghiệm đúng chuẩn (k ∈ ℤ) và kết luận."],
      TH:["Đặt điều kiện và biến đổi bằng công thức lượng giác về phương trình cơ bản.","Giải tìm các họ nghiệm (k ∈ ℤ).","Tìm các nghiệm thuộc khoảng/đoạn yêu cầu (hoặc tính độ cao/thời điểm thực tế) và kết luận."],
      VD:["Thiết lập phương trình lượng giác từ hàm tuần hoàn thực tế (vòng quay, thủy triều, dao động) kèm điều kiện.","Biến đổi và giải tìm các họ nghiệm tổng quát (k ∈ ℤ).","Giải bất phương trình tìm các giá trị nguyên k thỏa miền thời gian/khoảng đề cho.","Đối chiếu điều kiện và kết luận đầy đủ các giá trị cần tìm."]
    }
  },
  T11_C2_SEQ:{
    label:"Toán 11 – Chương 2: Dãy số, CSC & CSN",
    forbidden:/oxyz|tích\s*phân|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị/i,
    symbols:["u₁","uₙ","Sₙ","d","q","=","∈","ℕ*"],
    stepsByLevel:{
      NB:["Xác định số hạng đầu u₁ và công sai d (hoặc công bội q).","Áp dụng công thức uₙ hoặc Sₙ để tính và kết luận."],
      TH:["Lập hệ phương trình tìm u₁ và công sai d (hoặc công bội q) từ giả thiết.","Viết công thức số hạng tổng quát uₙ hoặc tổng n số hạng đầu Sₙ.","Tính giá trị cần tìm (hoặc giải tìm n ∈ ℕ*) và kết luận."],
      VD:["Mô hình hóa quy luật tăng/giảm thực tế thành cấp số cộng hoặc cấp số nhân (chỉ rõ u₁, d hoặc q).","Thiết lập công thức số hạng thứ n hoặc tổng Sₙ theo yêu cầu bài toán.","Giải phương trình/bất phương trình tìm n (hoặc tính tổng hữu hạn/lùi vô hạn).","Đối chiếu điều kiện n nguyên dương và kết luận thực tiễn."]
    }
  },
  T11_C3_STAT:{
    label:"Toán 11 – Chương 3: Xu thế trung tâm mẫu ghép nhóm",
    forbidden:/oxyz|tích\s*phân|mệnh\s*đề\s*phủ\s*định|đạo\s*hàm/i,
    symbols:["x̄","Mₑ","Mₒ","Q₁","Q₃","≈","="],
    stepsByLevel:{
      NB:["Xác định cỡ mẫu n, độ dài nhóm và bảng giá trị đại diện cᵢ / tần số tích lũy.","Tính số trung bình x̄ (hoặc xác định nhóm chứa trung vị / mốt) và kết luận."],
      TH:["Tính cỡ mẫu n và bảng tần số tích lũy từng nhóm.","Xác định nhóm chứa trung vị Mₑ / tứ phân vị Q₁, Q₃ / mốt Mₒ.","Áp dụng công thức nội suy tuyến tính, làm tròn và kết luận."],
      VD:["Xác định cỡ mẫu n, giá trị đại diện cᵢ và lập dãy tần số tích lũy.","Xác định chính xác các nhóm chứa trung vị, tứ phân vị hoặc mốt theo công thức.","Tính giá trị ước lượng (x̄, Mₑ, Q₁, Q₃, Mₒ) bằng công thức nội suy.","So sánh / giải thích ý nghĩa thực tiễn của kết quả vừa tìm được."]
    }
  },
  T11_C4_SPACE_PAR:{
    label:"Toán 11 – Chương 4: Quan hệ song song trong không gian",
    forbidden:/đạo\s*hàm|tích\s*phân|tứ\s*phân\s*vị|mệnh\s*đề\s*phủ\s*định|hệ\s*bất\s*phương\s*trình/i,
    symbols:["∥","∩","⊂","∈","∉","⇒"],
    stepsByLevel:{
      NB:["Chỉ ra hai điểm chung phân biệt (hoặc cặp đường thẳng song song) thuộc hai mặt phẳng.","Kết luận giao tuyến hoặc quan hệ song song đúng định lí."],
      TH:["Xác định điểm chung thứ nhất và cặp đường song song (hoặc đường nằm trong mặt phẳng phụ).","Chứng minh quan hệ song song (đường // mặt hoặc mặt // mặt) theo đúng định lí.","Xác định giao điểm / thiết diện và kết luận hình học rõ ràng."],
      VD:["Phân tích hình chóp / lăng trụ, chọn mặt phẳng phụ phù hợp chứa đường thẳng cần xét.","Chứng minh quan hệ song song hoặc dựng các đoạn giao tuyến liên tiếp tạo thiết diện.","Nhận dạng hình dạng thiết diện và tính tỉ số đoạn thẳng (Thales) / diện tích (nếu hỏi).","Kiểm tra tính chặt chẽ các điều kiện thuộc mặt phẳng và kết luận."]
    }
  },
  T11_C5_LIM:{
    label:"Toán 11 – Chương 5: Giới hạn & Hàm số liên tục",
    forbidden:/oxyz|tích\s*phân|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị/i,
    symbols:["→","∞","+∞","−∞","=","≠","√","()/()"],
    stepsByLevel:{
      NB:["Nhận dạng giới hạn và thực hiện phép chia lũy thừa bậc cao nhất (hoặc thay trực tiếp).","Tính giá trị giới hạn và kết luận."],
      TH:["Nhận dạng vô định (0/0, ∞/∞, ∞−∞) và biến đổi khử vô định (phân tích nhân tử / nhân liên hợp).","Tính giới hạn trái, giới hạn phải tại x₀ và giá trị f(x₀) (nếu xét liên tục).","Thiết lập điều kiện liên tục (lim trái = lim phải = f(x₀)) để tìm tham số và kết luận."],
      VD:["Phân tích biểu thức giới hạn / hàm phân nhánh tại điểm chuyển tiếp x₀.","Khử dạng vô định bằng biến đổi đại số (nhân liên hợp, tách nhân tử, chia lũy thừa).","Tính chính xác giới hạn một bên / hai bên và đối chiếu với f(x₀).","Giải tìm tham số (hoặc giải thích ý nghĩa dài hạn) và kết luận."]
    }
  },
  T11_C6_EXPLOG:{
    label:"Toán 11 – Chương 6: Hàm số mũ & Lôgarit",
    forbidden:/oxyz|tích\s*phân|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị/i,
    symbols:["log","ln","e","≤","≥","<",">","∈","∞"],
    stepsByLevel:{
      NB:["Đặt điều kiện xác định của biểu thức lôgarit (biểu thức trong log > 0).","Đưa về cùng cơ số hoặc áp dụng định nghĩa lôgarit để giải và kết luận."],
      TH:["Đặt điều kiện xác định và đưa phương trình/bất phương trình về cùng cơ số (hoặc đặt ẩn phụ t > 0).","Giải tìm nghiệm (chú ý đổi chiều bất phương trình khi cơ số 0 < a < 1).","Đối chiếu điều kiện xác định và kết luận tập nghiệm."],
      VD:["Lập phương trình/bất phương trình mũ–lôgarit từ mô hình thực tế (lãi kép, bán rã, pH, cường độ âm) kèm điều kiện.","Biến đổi tương đương (lôgarit hóa hai vế hoặc đặt ẩn phụ t > 0).","Giải tìm giá trị ẩn số (chú ý dấu cơ số 0 < a < 1 khi giải BPT).","Đối chiếu điều kiện thực tế, làm tròn theo yêu cầu và kết luận."]
    }
  },
  T11_C7_SPACE_PERP:{
    label:"Toán 11 – Chương 7: Quan hệ vuông góc & Thể tích 3D",
    forbidden:/tích\s*phân|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị|hệ\s*bất\s*phương\s*trình/i,
    symbols:["⊥","∥","∠","°","√","=","()/()"],
    stepsByLevel:{
      NB:["Chỉ ra đường thẳng vuông góc với hai đường cắt nhau nằm trong mặt phẳng.","Suy ra quan hệ vuông góc (hoặc xác định đường cao khối chóp/lăng trụ) và tính thể tích."],
      TH:["Chứng minh quan hệ vuông góc (đường ⊥ mặt hoặc xác định hình chiếu vuông góc).","Xác định góc giữa đường và mặt / góc nhị diện / đoạn khoảng cách cần tính.","Tính chiều cao h, diện tích đáy S_đáy (hoặc góc, khoảng cách) bằng Pythagore/lượng giác và kết luận."],
      VD:["Phân tích giả thiết 3D, chứng minh chân đường cao hoặc mặt phẳng vuông góc làm cơ sở dựng hình.","Xác định chính xác góc nhị diện / khoảng cách từ điểm đến mặt / khoảng cách hai đường chéo nhau.","Tính các yếu tố độ dài, diện tích đáy S_đáy và chiều cao h trong các tam giác vuông.","Tính thể tích V (hoặc góc, khoảng cách cuối cùng), rút gọn và kết luận."]
    }
  },
  T11_C8_PROB:{
    label:"Toán 11 – Chương 8: Quy tắc tính xác suất",
    forbidden:/đạo\s*hàm|tích\s*phân|oxyz|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị/i,
    symbols:["P(A)","P(B)","∪","∩","=","+","×","−"],
    stepsByLevel:{
      NB:["Gọi tên các biến cố thành phần và xác định xác suất từng biến cố đã cho.","Áp dụng quy tắc cộng (xung khắc/hợp) hoặc quy tắc nhân (độc lập) để tính và kết luận."],
      TH:["Gọi các biến cố thành phần và chỉ rõ quan hệ xung khắc hoặc độc lập.","Biểu diễn biến cố cần tính (hoặc biến cố đối) qua phép hợp/giao các biến cố thành phần.","Tính xác suất bằng quy tắc cộng/nhân và kết luận."],
      VD:["Đặt tên các biến cố thành phần và xét tính độc lập/xung khắc theo bối cảnh bài toán.","Phân tích biến cố yêu cầu thành hợp các trường hợp xung khắc (hoặc dùng biến cố đối).","Áp dụng quy tắc nhân xác suất cho từng nhánh và quy tắc cộng để tổng hợp.","Tính kết quả chính xác, làm tròn (nếu đề yêu cầu) và kết luận."]
    }
  },
  T11_C9_DERIV:{
    label:"Toán 11 – Chương 9: Đạo hàm & Tiếp tuyến",
    forbidden:/oxyz|tích\s*phân|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị/i,
    symbols:["f'(x)","y'","=","+","−","√","()/()"],
    stepsByLevel:{
      NB:["Áp dụng công thức tính đạo hàm f'(x) (hoặc đạo hàm hàm hợp).","Tính giá trị f'(x₀) (hoặc hệ số góc tiếp tuyến) và kết luận."],
      TH:["Tính đạo hàm cấp một f'(x) (hoặc vận tốc v(t)=s'(t), gia tốc a(t)=v'(t)).","Xác định tiếp điểm (x₀; y₀) và hệ số góc k = f'(x₀) (hoặc giải f'(x)=k).","Viết phương trình tiếp tuyến y = f'(x₀)(x − x₀) + y₀ (hoặc tính kết quả) và kết luận."],
      VD:["Xác định hàm số / quy luật chuyển động và tính đạo hàm f'(x) (hoặc f''(x)).","Thiết lập điều kiện tiếp tuyến (song song, vuông góc, đi qua điểm) hoặc thời điểm vận tốc/gia tốc.","Giải tìm hoành độ tiếp điểm x₀ (hoặc thời điểm t₀) và tính hệ số góc / giá trị tương ứng.","Viết phương trình tiếp tuyến hoàn chỉnh (hoặc kết luận đại lượng vật lí) kèm đối chiếu điều kiện."]
    }
  },
  // --- TOÁN 12 ---
  T12_C1_CALC:{
    label:"Toán 12 – Chương 1: Ứng dụng đạo hàm khảo sát & Tối ưu",
    forbidden:/oxyz|tích\s*phân|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị|xác\s*suất/i,
    symbols:["f'(x)","≤","≥","<",">","∞","√","=","()/()"],
    stepsByLevel:{
      NB:["Tìm tập xác định và tính đạo hàm y' (hoặc tìm giới hạn xác định tiệm cận).","Giải y' = 0, lập bảng biến thiên (hoặc nêu phương trình tiệm cận) và kết luận."],
      TH:["Xác định miền xác định (đoạn [a; b] hoặc khoảng điều kiện) và lập hàm mục tiêu / tính f'(x).","Giải f'(x) = 0 tìm các điểm tới hạn thuộc miền đang xét.","Tính giá trị tại điểm dừng & hai đầu mút (hoặc lập bảng biến thiên) và kết luận."],
      VD:["Gọi ẩn kèm điều kiện thực tế và thiết lập biểu thức hàm mục tiêu f(x) (chi phí, lợi nhuận, thể tích, diện tích...).","Tính đạo hàm f'(x) và giải phương trình f'(x) = 0 chọn nghiệm thỏa miền xác định.","Lập bảng biến thiên (hoặc so sánh giá trị tại đầu mút và điểm dừng) khẳng định GTLN/GTNN.","Tính đáp số cuối cùng, kiểm tra đơn vị/làm tròn và kết luận trả lời câu hỏi thực tế."]
    }
  },
  T12_C2_OXYZ:{
    label:"Toán 12 – Chương 2: Vectơ & Hệ trục tọa độ Oxyz",
    forbidden:/tích\s*phân|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị|đạo\s*hàm|hệ\s*bất\s*phương\s*trình/i,
    symbols:["→","(;;)","=","√","⊥","·","°"],
    stepsByLevel:{
      NB:["Xác định tọa độ các điểm / vectơ trong hệ trục Oxyz từ giả thiết.","Áp dụng công thức tọa độ (tổng/hiệu, trung điểm, độ dài, tích vô hướng) để tính và kết luận."],
      TH:["Thiết lập tọa độ các điểm và tính các vectơ liên quan (AB⃗, OA⃗, F⃗...).","Áp dụng công thức độ dài, góc giữa hai vectơ, công cơ học hoặc cân bằng lực trọng tâm.","Tính kết quả chính xác và kết luận kèm đơn vị."],
      VD:["Gắn hệ trục tọa độ Oxyz (hoặc biểu diễn tọa độ điểm/vectơ/hình chiếu/điểm đối xứng) theo giả thiết.","Thiết lập điều kiện hình học–vật lí bằng tọa độ (cân bằng lực, cùng phương, cách đều, ngắn nhất).","Giải hệ phương trình tìm tọa độ điểm tối ưu M hoặc tính độ lớn lực/khoảng cách/tốc độ.","Đối chiếu điều kiện không gian và kết luận đáp số theo yêu cầu đề."]
    }
  },
  T12_C3_STAT:{
    label:"Toán 12 – Chương 3: Số đặc trưng đo mức độ phân tán ghép nhóm",
    forbidden:/oxyz|tích\s*phân|mệnh\s*đề\s*phủ\s*định|đạo\s*hàm/i,
    symbols:["x̄","Q₁","Q₃","ΔQ","s²","s","√","≈"],
    stepsByLevel:{
      NB:["Xác định cỡ mẫu n, độ dài nhóm và tính khoảng biến thiên R (hoặc bảng giá trị đại diện cᵢ).","Tính tứ phân vị hoặc phương sai theo công thức và kết luận."],
      TH:["Tính cỡ mẫu n, bảng tần số tích lũy (hoặc giá trị đại diện cᵢ và số trung bình x̄).","Tính Q₁, Q₃ rồi suy ra ΔQ = Q₃ − Q₁ (hoặc tính phương sai s² và độ lệch chuẩn s).","Làm tròn đúng yêu cầu và kết luận kèm đơn vị."],
      VD:["Xác định cỡ mẫu n, giá trị đại diện cᵢ và lập phương trình khôi phục tần số (nếu có dữ liệu bị mờ).","Tính các đại lượng trung gian (Q₁, Q₃ hoặc số trung bình x̄) theo công thức ghép nhóm.","Tính khoảng tứ phân vị ΔQ, phương sai s², độ lệch chuẩn s hoặc kiểm tra ngưỡng ngoại lệ.","So sánh mức độ phân tán / đưa ra kết luận thực tiễn đúng câu hỏi đề bài."]
    }
  },
  T12_C4_INT:{
    label:"Toán 12 – Chương 4: Nguyên hàm – Tích phân & Ứng dụng",
    forbidden:/oxyz|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị|hệ\s*bất\s*phương\s*trình/i,
    symbols:["∫","dx","π","=","√","−","+","()/()"],
    stepsByLevel:{
      NB:["Biến đổi biểu thức dưới dấu tích phân về các hàm cơ bản.","Tìm nguyên hàm F(x) và áp dụng công thức Newton–Leibniz tính kết quả."],
      TH:["Xác định hàm số và cận tích phân [a; b] (từ phương trình hoành độ giao điểm hoặc khoảng thời gian).","Thiết lập công thức tích phân diện tích S = ∫|f−g|dx, thể tích V = π∫f²dx hoặc quãng đường ∫v(t)dt.","Tính nguyên hàm, thay cận và kết luận."],
      VD:["Gắn hệ trục tọa độ (nếu bài thực tế hình học) hoặc tìm hàm vận tốc/lưu lượng và cận tích phân [a; b].","Viết đúng công thức tích phân cho diện tích hình phẳng, thể tích vật thể tròn xoay hoặc quãng đường.","Tính tích phân bằng nguyên hàm cơ bản / tách đoạn dấu (bỏ dấu giá trị tuyệt đối).","Tính giá trị cuối cùng, làm tròn theo yêu cầu và kết luận kèm đơn vị."]
    }
  },
  T12_C5_GEO3D:{
    label:"Toán 12 – Chương 5: Mặt phẳng, Đường thẳng & Mặt cầu Oxyz",
    forbidden:/tích\s*phân|mệnh\s*đề\s*phủ\s*định|tứ\s*phân\s*vị|đạo\s*hàm/i,
    symbols:["→","⊥","∥","=","√","(;;)","d(M,P)"],
    stepsByLevel:{
      NB:["Xác định điểm đi qua và vectơ pháp tuyến n⃗ / chỉ phương u⃗ (hoặc tâm I, bán kính R mặt cầu).","Viết phương trình mặt phẳng / đường thẳng / mặt cầu đúng dạng chuẩn và rút gọn."],
      TH:["Tìm vectơ pháp tuyến (tích có hướng) / chỉ phương hoặc tâm và bán kính từ giả thiết.","Viết phương trình mặt phẳng, đường thẳng hoặc mặt cầu tương ứng.","Tính khoảng cách, góc hoặc tọa độ giao điểm và kết luận."],
      VD:["Mô hình hóa giả thiết không gian Oxyz (vùng phủ sóng mặt cầu, quỹ đạo đường thẳng, mặt phẳng mái/sàn).","Tìm các yếu tố xác định (VTPT n⃗, VTCP u⃗, tâm I, bán kính R) và lập phương trình tương ứng.","Giải điều kiện giao điểm, tiếp xúc, góc hoặc khoảng cách (d(I, (P)), tham số t trên đường thẳng).","Đối chiếu điều kiện thực tế và kết luận đáp số."]
    }
  },
  T12_C6_BAYES:{
    label:"Toán 12 – Chương 6: Xác suất có điều kiện, Toàn phần & Bayes",
    forbidden:/oxyz|tích\s*phân|mệnh\s*đề\s*phủ\s*định|đạo\s*hàm|hệ\s*bất\s*phương\s*trình/i,
    symbols:["P(A|B)","P(A)","P(B)","∩","=","×","+","()/()"],
    stepsByLevel:{
      NB:["Gọi các biến cố A, B và ghi rõ các xác suất đã cho từ đề bài.","Áp dụng công thức P(A|B) = P(A∩B)/P(B) hoặc công thức nhân xác suất để tính."],
      TH:["Gọi hệ biến cố đầy đủ H₁, H₂ và biến cố A; tóm tắt P(Hᵢ), P(A|Hᵢ).","Áp dụng công thức xác suất toàn phần P(A) = P(H₁)P(A|H₁) + P(H₂)P(A|H₂).","Tính xác suất cần tìm (hoặc áp dụng Bayes P(Hᵢ|A)) và kết luận."],
      VD:["Gọi biến cố giả thuyết (H₁, H₂) và biến cố kết quả A, trích xuất đúng các xác suất thành phần (sơ đồ cây).","Tính xác suất toàn phần P(A) = Σ P(Hᵢ)·P(A|Hᵢ).","Áp dụng công thức Bayes P(Hᵢ|A) = [P(Hᵢ)·P(A|Hᵢ)] / P(A) theo đúng câu hỏi ngược của đề.","Tính kết quả chính xác, làm tròn đúng quy định và kết luận thực tiễn."]
    }
  }
};

function stripToPlain(html){
  return String(html||"")
    .replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>/gi," ")
    .replace(/<br\s*\/?>/gi,"\n").replace(/<\/(?:div|p|li|tr)>/gi,"\n")
    .replace(/<[^>]+>/g," ").replace(/\$/g," ")
    .replace(/\\(?:text|mathrm)\{\s*([^}]*)\s*\}/g," $1 ")
    .replace(/\s+/g," ").trim();
}

function resolveEssayDomainKey(qObj){
  const qPlain=stripToPlain((qObj&&qObj._rawSource&&qObj._rawSource.q)||(qObj&&qObj.q)||"");
  const solPlain=stripToPlain((qObj&&qObj._rawSource&&qObj._rawSource.solution)||(qObj&&qObj.solution)||"");
  const combo=(qPlain+" "+solPlain).toLowerCase();
  let ch=String((qObj&&qObj.chapterId)||"").toUpperCase().trim();
  if(!ch&&qObj&&qObj.lessonId){
    const m=String(qObj.lessonId).toUpperCase().match(/^(T(?:10|11|12)_C\d+)/);
    if(m)ch=m[1];
  }
  // 1) Explicit high-confidence content override (catches mis-tagged chapters too!)
  if(/(?:mệnh\s*đề\s*(?:chứa\s*biến|phủ\s*định|kéo\s*theo|đảo|tương\s*đương)|phát\s*biểu\s*mệnh\s*đề\s*phủ\s*định|phủ\s*định\s*của\s*[pq]\s*\(|điều\s*kiện\s*cần\s*và\s*đủ|với\s*mọi.*tồn\s*tại)/i.test(qPlain)){
    return"T10_C1_MENH_DE";
  }
  if(ch==="T10_C1"){
    if(/mệnh\s*đề|phủ\s*định|kéo\s*theo|đảo|tương\s*đương|\\forall|\\exists|∀|∃/i.test(qPlain)&&!/tập\s*hợp|biểu\s*đồ\s*ven|\\cap|\\cup|\\subset|∩|∪|⊂/i.test(qPlain)){
      return"T10_C1_MENH_DE";
    }
    return"T10_C1_TAP_HOP";
  }
  const directMap={
    T10_C2:"T10_C2_LP",T10_C3:"T10_C3_TRIG",T10_C4:"T10_C4_VECTO",T10_C5:"T10_C5_STAT",
    T10_C6:"T10_C6_QUAD",T10_C7:"T10_C7_OXY",T10_C8:"T10_C8_COMB",T10_C9:"T10_C9_PROB",
    T11_C1:"T11_C1_TRIG",T11_C2:"T11_C2_SEQ",T11_C3:"T11_C3_STAT",T11_C4:"T11_C4_SPACE_PAR",
    T11_C5:"T11_C5_LIM",T11_C6:"T11_C6_EXPLOG",T11_C7:"T11_C7_SPACE_PERP",T11_C8:"T11_C8_PROB",T11_C9:"T11_C9_DERIV",
    T12_C1:"T12_C1_CALC",T12_C2:"T12_C2_OXYZ",T12_C3:"T12_C3_STAT",T12_C4:"T12_C4_INT",T12_C5:"T12_C5_GEO3D",T12_C6:"T12_C6_BAYES"
  };
  if(ch&&directMap[ch])return directMap[ch];
  // 2) Infer from stem semantics if chapterId is missing
  if(/bayes|xác\s*suất\s*có\s*điều\s*kiện|xác\s*suất\s*toàn\s*phần/i.test(combo))return"T12_C6_BAYES";
  if(/mặt\s*cầu|phương\s*trình\s*mặt\s*phẳng|phương\s*trình\s*đường\s*thẳng.*oxyz/i.test(combo))return"T12_C5_GEO3D";
  if(/nguyên\s*hàm|tích\s*phân|thể\s*tích.*tròn\s*xoay|diện\s*tích\s*hình\s*phẳng/i.test(combo))return"T12_C4_INT";
  if(/oxyz|hệ\s*trục\s*tọa\s*độ\s*trong\s*không\s*gian/i.test(combo))return"T12_C2_OXYZ";
  if(/mẫu\s*số\s*liệu\s*ghép\s*nhóm|tứ\s*phân\s*vị.*nhóm|phương\s*sai.*ghép\s*nhóm/i.test(combo))return"T12_C3_STAT";
  if(/tiệm\s*cận|cực\s*đại|cực\s*tiểu|bảng\s*biến\s*thiên|đạo\s*hàm/i.test(combo))return"T12_C1_CALC";
  if(/lôgarit|\\log|\\ln|lãi\s*kép|bán\s*rã/i.test(combo))return"T11_C6_EXPLOG";
  if(/giới\s*hạn|\\lim|liên\s*tục\s*tại/i.test(combo))return"T11_C5_LIM";
  if(/cấp\s*số\s*cộng|cấp\s*số\s*nhân|dãy\s*số/i.test(combo))return"T11_C2_SEQ";
  if(/nhị\s*thức\s*newton|tổ\s*hợp|chỉnh\s*hợp|hoán\s*vị/i.test(combo))return"T10_C8_COMB";
  if(/không\s*gian\s*mẫu|biến\s*cố|xác\s*suất/i.test(combo))return"T10_C9_PROB";
  if(/hệ\s*bất\s*phương\s*trình\s*bậc\s*nhất\s*hai\s*ẩn|miền\s*nghiệm|xưởng\s*may.*lợi\s*nhuận/i.test(combo))return"T10_C2_LP";
  if(/tập\s*hợp|tập\s*con|biểu\s*đồ\s*ven|\\cap|\\cup|\\subset/i.test(combo))return"T10_C1_TAP_HOP";
  if(/parabol|tam\s*thức\s*bậc\s*hai|hàm\s*số\s*bậc\s*hai/i.test(combo))return"T10_C6_QUAD";
  if(/định\s*lí\s*côsin|định\s*lí\s*sin|giải\s*tam\s*giác/i.test(combo))return"T10_C3_TRIG";
  if(/vectơ|tích\s*vô\s*hướng|hợp\s*lực/i.test(combo))return"T10_C4_VECTO";
  if(/đường\s*tròn|elip|hypebol|tiêu\s*điểm|phương\s*trình\s*đường\s*thẳng/i.test(combo))return"T10_C7_OXY";
  return"T12_C1_CALC";
}

function extractDirectStemSubtasks(stemPlain){
  const s=String(stemPlain||"").trim();
  const tasks=[];
  // 1) Explicit lettered/numbered sub-parts: a) ... b) ...
  const partMatches=[...s.matchAll(/(?:^|\s)([a-d])[\.\)]\s+([^]+?)(?=(?:\s+[a-d][\.\)]\s+)|$)/gi)];
  if(partMatches.length>=2){
    partMatches.slice(0,4).forEach(m=>{
      const txt=String(m[2]||"").trim().replace(/[\s.;:]+$/,"");
      if(txt.length>=8)tasks.push(`${m[1].toLowerCase()}) ${txt.slice(0,130)}`);
    });
    return tasks;
  }
  // 2) Compound Vietnamese imperative requests directly from the last 1-2 sentences!
  const reqTail=s.split(/(?<=[.?!])\s+/).filter(sent=>/(?:hãy|tính|tìm|chứng\s*minh|phát\s*biểu|viết|lập|xác\s*định|giải|nêu|so\s*sánh|kiểm\s*tra|khôi\s*phục|hỏi)/i.test(sent)).slice(-2).join(" ");
  if(reqTail){
    const clauses=reqTail
      .replace(/^(?:hãy|em\s*hãy|học\s*sinh\s*hãy)\s+/i,"")
      .split(/\s+(?:và|rồi|sau\s*đó|từ\s*đó|đồng\s*thời)\s+(?=(?:nêu|tính|tìm|chứng\s*minh|phát\s*biểu|viết|lập|xác\s*định|giải|so\s*sánh|kiểm\s*tra|kết\s*luận|rút\s*ra|cho\s*biết|chỉ\s*ra))/i)
      .map(c=>c.replace(/^(?:hãy\s+)/i,"").replace(/[?.!]+$/,"").trim())
      .filter(c=>c.length>=10);
    if(clauses.length>=2)return clauses.slice(0,4);
  }
  return tasks;
}

function extractStemEntities(stemPlain){
  const s=String(stemPlain||"");
  const mProp=s.match(/\b([PQRS])\s*\(\s*([a-z])\s*\)/);
  const mFn=s.match(/\b([fghCRLvT])\s*\(\s*([xt])\s*\)/);
  const mQuote=s.match(/[“"]([^”"]{6,75})[”"]/);
  return{
    propName:mProp?`${mProp[1]}(${mProp[2]})`:"",
    propVar:mProp?mProp[2]:"",
    fnName:mFn?`${mFn[1]}(${mFn[2]})`:"",
    quotedText:mQuote?mQuote[1].trim():""
  };
}

function allocatePointsExact(nSteps,maxPts){
  const n=Math.max(1,Math.min(4,nSteps));
  const total=Math.round((Number(maxPts)||1.0)*100)/100;
  if(n===1)return[total];
  if(n===2&&Math.abs(total-1.0)<0.01)return[0.5,0.5];
  if(n===3&&Math.abs(total-1.0)<0.01)return[0.25,0.5,0.25];
  if(n===4&&Math.abs(total-1.0)<0.01)return[0.25,0.25,0.25,0.25];
  const base=Math.floor((total/n)*4)/4||Math.round((total/n)*100)/100;
  const arr=Array(n).fill(base);
  const diff=Math.round((total-arr.reduce((a,b)=>a+b,0))*100)/100;
  arr[n-1]=Math.round((arr[n-1]+diff)*100)/100;
  return arr;
}

/* --- RULE 2: Deterministic 5-Layer Rubric Verification Gate (Zero Unverified Steps!) --- */
function verifyEssayRubricStrict(qObj,rubricList){
  const errs=[];
  const maxPts=Number(qObj&&qObj.points)||1.0;
  const domKey=resolveEssayDomainKey(qObj||{});
  const rule=ESSAY_DOMAIN_RULES[domKey]||ESSAY_DOMAIN_RULES.T12_C1_CALC;
  const ansClean=String((qObj&&qObj.answer)||"").replace(/<[^>]+>/g,"").replace(/\$/g,"").trim();
  if(!Array.isArray(rubricList)||rubricList.length===0){
    return{ok:false,domainKey:domKey,errors:["Thiếu biểu điểm tự luận"]};
  }
  let sumPts=0;
  const seenAsks=new Set();
  rubricList.forEach((rb,i)=>{
    const askTxt=String((rb&&(rb.ask||rb.hint||rb.desc))||"").trim();
    const p=Number(rb&&rb.pts)||0;
    sumPts+=p;
    if(askTxt.length<10)errs.push(`Ý ${i+1} quá ngắn hoặc trống`);
    const normA=askTxt.toLowerCase().replace(/\s+/g," ");
    if(seenAsks.has(normA))errs.push(`Ý ${i+1} bị trùng lặp nội dung`);
    seenAsks.add(normA);
    // Domain / Chapter Coherence Firewall (blocks T10_C1 Mệnh đề getting "hệ bất phương trình"!)
    if(rule.forbidden&&rule.forbidden.test(askTxt)){
      errs.push(`Ý ${i+1} sai chương/kiến thức (${rule.label}): "${askTxt.slice(0,60)}"`);
    }
    // Zero-Spoiler Gate: ask must not leak numeric/exact final answer
    if(ansClean&&ansClean.length>=2&&new RegExp(`(?:=|là|bằng)\\s*${ansClean.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}(?:\\b|$)`,"i").test(askTxt)){
      errs.push(`Ý ${i+1} làm lộ đáp án chuẩn (${ansClean})`);
    }
  });
  if(Math.abs(sumPts-maxPts)>0.02){
    errs.push(`Tổng điểm các ý (${sumPts.toFixed(2)}) khác điểm câu (${maxPts.toFixed(2)})`);
  }
  return{ok:errs.length===0,domainKey:domKey,domainLabel:rule.label,errors:errs};
}

function buildStemDrivenEssayRubric(qObj){
  const maxPts=Number(qObj&&qObj.points)||1.0;
  const lvl=String((qObj&&qObj.level)||"VD").toUpperCase().trim();
  const lvlKey=(lvl==="NB"||lvl==="TH")?lvl:"VD";
  const domKey=resolveEssayDomainKey(qObj||{});
  const rule=ESSAY_DOMAIN_RULES[domKey]||ESSAY_DOMAIN_RULES.T12_C1_CALC;
  const stemPlain=stripToPlain((qObj&&qObj._rawSource&&qObj._rawSource.q)||(qObj&&qObj.q)||"");
  const ent=extractStemEntities(stemPlain);
  const directTasks=extractDirectStemSubtasks(stemPlain);

  // Start from chapter+level pedagogical blueprint
  let asks=[...(rule.stepsByLevel[lvlKey]||rule.stepsByLevel.VD)];

  // Personalize steps directly with exact symbols & requests extracted from the student's question stem!
  if(domKey==="T10_C1_MENH_DE"){
    const pNm=ent.propName||"P(x)";
    const vNm=ent.propVar||"x";
    if(asks.length>=2){
      asks[0]=`Xác định mệnh đề gốc ${pNm}${ent.quotedText?` ("${ent.quotedText.slice(0,55)}")`:""}, biến ${vNm} và cụm từ khẳng định cần phủ định.`;
      asks[1]=`Phát biểu chính xác mệnh đề phủ định của ${pNm} bằng ngôn ngữ toán học chuẩn (đổi đúng quan hệ so sánh/lượng từ).`;
    }
    if(asks.length>=3){
      asks[2]=`Kiểm tra tính đối lập đúng/sai giữa ${pNm} và mệnh đề phủ định với một trường hợp cụ thể của ${vNm}.`;
    }
    if(asks.length>=4){
      const secondTask=directTasks.find(t=>/ý\s*nghĩa|thực\s*tiễn|ứng\s*dụng|nhận\s*xét|kết\s*luận/i.test(t));
      asks[3]=secondTask?`${secondTask.charAt(0).toUpperCase()+secondTask.slice(1)}.`:"Nêu ý nghĩa thực tiễn của mệnh đề phủ định theo đúng yêu cầu đề bài.";
    }
  }else if(directTasks.length>=2&&directTasks.length<=4){
    // If the question explicitly lists a), b), c) or 2+ distinct tasks, align asks directly to the stem's tasks!
    const isLettered=directTasks.every(t=>/^[a-d]\)\s/i.test(t));
    if(isLettered){
      asks=directTasks.map(t=>`Thực hiện yêu cầu ${t}.`);
    }else if(directTasks.length===2&&asks.length>=3){
      asks[1]=`Giải quyết yêu cầu 1 của đề: ${directTasks[0]}.`;
      asks[asks.length-1]=`Giải quyết yêu cầu cuối & kết luận: ${directTasks[1]}.`;
    }
  }
  if(ent.fnName&&domKey==="T12_C1_CALC"&&asks.length>=2){
    asks[1]=asks[1].replace(/f'\(x\)/g,`${ent.fnName.split("(")[0]}'(${ent.fnName.slice(-2,-1)})`);
  }

  const ptsArr=allocatePointsExact(asks.length,maxPts);
  return asks.map((aTxt,i)=>({
    id:`S${i+1}`,
    desc:aTxt,
    ask:aTxt,
    hint:aTxt,
    key:"",
    pts:ptsArr[i],
    _domainKey:domKey,
    _verifiedV39:true
  }));
}

function deriveVerifiedStepAskFromSolutionLine(descTxt,stepIdx,totalSteps,domKey){
  const d=String(descTxt||"").trim();
  const low=d.toLowerCase();
  const rule=ESSAY_DOMAIN_RULES[domKey]||ESSAY_DOMAIN_RULES.T12_C1_CALC;
  let key="";
  const mInt=d.match(/([\(\[]\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*[\)\]])\s*\.?$/);
  const mSub=d.match(/(\[[^\]]+\]\s*[⊂\\subset]+\s*[\(\[][^\)\]]+[\)\]])/);
  const mIneq=d.match(/(-?\d+(?:[.,]\d+)?\s*[<>≤≥]\s*[a-zA-Z]\s*[<>≤≥]\s*-?\d+(?:[.,]\d+)?|[a-zA-Z]\s*[<>≤≥=]\s*-?\d+(?:[.,]\d+)?)/);
  const mLastEq=d.match(/=\s*([^=;.,]{1,42})$/);
  if(mInt)key=mInt[1];
  else if(mSub)key=mSub[1];
  else if(mIneq)key=mIneq[1];
  else if(mLastEq)key=mLastEq[1].trim();

  // Domain-faithful non-spoiler prompt derivation
  let ask="";
  if(domKey==="T10_C1_MENH_DE"){
    if(/phủ\s*định|không\s*phải|nhỏ\s*hơn|dưới/i.test(low))ask="Phát biểu chính xác mệnh đề phủ định theo yêu cầu đề bài:";
    else if(/ý\s*nghĩa|thực\s*tiễn|đánh\s*giá|phân\s*loại/i.test(low))ask="Nêu ý nghĩa thực tiễn của mệnh đề phủ định đối với bối cảnh đề:";
    else ask=(rule.stepsByLevel.VD[stepIdx]||`Trình bày lập luận mệnh đề cho Ý ${stepIdx+1}:`);
  }else if(domKey==="T10_C1_TAP_HOP"){
    if(/∩|\\cap|giao/.test(low))ask="Xác định tập hợp giao của hai khoảng/đoạn đã cho:";
    else if(/∪|\\cup|hợp/.test(low))ask="Xác định tập hợp hợp của các tập hợp liên quan:";
    else if(/⊂|\\subset|tập\s*con|nằm\s*hoàn\s*toàn/.test(low))ask="Viết điều kiện tập con (bao hàm) giữa hai khoảng/đoạn:";
    else ask=(rule.stepsByLevel.VD[stepIdx]||`Trình bày bước giải tập hợp thứ ${stepIdx+1}:`);
  }else{
    ask=(rule.stepsByLevel.VD[stepIdx]||rule.stepsByLevel.VD[rule.stepsByLevel.VD.length-1]);
  }
  return{ask,key};
}

/* --- RULE 1: Automatic Verified Rubric Extractor (Never emits off-chapter fallback!) --- */
function extractEssayRubric(qObj){
  if(!qObj)return[];
  const maxPts=Number(qObj.points)||1.0;
  const domKey=resolveEssayDomainKey(qObj);

  // 1) Try saved qObj.rubric FIRST — but ONLY accept if it passes 5-layer verification!
  if(Array.isArray(qObj.rubric)&&qObj.rubric.length>0){
    const mapped=qObj.rubric.map((r,i)=>({
      id:`S${i+1}`,
      desc:String(r.desc||r.step||`Bước ${i+1}`).trim(),
      pts:Number(r.pts||r.points||0.25),
      ask:String(r.ask||r.hint||"").trim(),
      key:String(r.key||"").trim(),
      hint:String(r.hint||r.ask||"").trim(),
      _domainKey:domKey
    }));
    const chk=verifyEssayRubricStrict(qObj,mapped);
    if(chk.ok)return mapped;
  }

  // 2) Try explicit (0,25đ)/(0,5đ) rubric lines in solution — and verify alignment!
  const rawSol=String((qObj._rawSource&&qObj._rawSource.solution)||qObj.solution||"")
    .replace(/<br\s*\/?>/gi,"\n").replace(/<\/(?:div|p|li)>/gi,"\n").replace(/<[^>]+>/g," ").replace(/\$/g,"");
  const lines=rawSol.split(/\n+/).map(s=>s.trim()).filter(Boolean);
  const solSteps=[];
  const ptsRx=/\(\s*(\d+(?:[.,]\d+)?)\s*(?:đ|₫|d|điểm)?\s*\)/i;
  lines.forEach(ln=>{
    const m=ln.match(ptsRx);
    if(m){
      const pVal=parseFloat(m[1].replace(",","."));
      const desc=ln.replace(ptsRx,"").replace(/\s+/g," ").trim();
      const hasU=/đ|₫|d|điểm/i.test(m[0]);
      if(isFinite(pVal)&&pVal>=0.1&&pVal<=2.0&&(hasU||pVal===0.25||pVal===0.5||pVal===0.75||pVal===1)&&desc){
        solSteps.push({desc,pts:pVal});
      }
    }
  });
  if(solSteps.length>0){
    const builtFromSol=solSteps.map((st,i)=>{
      const ak=deriveVerifiedStepAskFromSolutionLine(st.desc,i,solSteps.length,domKey);
      return{id:`S${i+1}`,desc:st.desc,ask:ak.ask,hint:ak.ask,key:ak.key,pts:st.pts,_domainKey:domKey,_verifiedV39:true};
    });
    const chkSol=verifyEssayRubricStrict(qObj,builtFromSol);
    if(chkSol.ok)return builtFromSol;
  }

  // 3) Guaranteed Verified Stem-Driven + Chapter/Level-Aligned Rubric!
  return buildStemDrivenEssayRubric(qObj);
}

/* --- Student Online Workspace: Chapter-Aware Math Symbol Bar + Camera/Photo Upload --- */
function switchStudentMode(qIdx,mode){
  const isSteps=(mode==="steps");
  document.getElementById(`eg_step_wrap_${qIdx}`)?.classList.toggle("hidden",!isSteps);
  document.getElementById(`q_essay_${qIdx}`)?.classList.toggle("hidden",isSteps);
  document.getElementById(`eg_mtab_steps_${qIdx}`)?.classList.toggle("active",isSteps);
  document.getElementById(`eg_mtab_free_${qIdx}`)?.classList.toggle("active",!isSteps);
}
function toggleStepHint(qIdx,si){document.getElementById(`eg_hint_${qIdx}_${si}`)?.classList.toggle("hidden");}
function buildStudentEssayControlsHtml(qIdx,qObj){
  const domKey=resolveEssayDomainKey(qObj||{});
  const domRule=ESSAY_DOMAIN_RULES[domKey];
  const symList=(domRule&&Array.isArray(domRule.symbols)&&domRule.symbols.length)?domRule.symbols:SYMBOLS;
  const symBtns=symList.map(sym=>`<button type="button" class="eg-sym-btn" onclick="window.OTAP_ESSAY_GRADER.insertSym(${qIdx},'${escH(sym)}')">${escH(sym)}</button>`).join("");
  const rbs=extractEssayRubric(qObj||{points:1.0});
  const stepsHtml=rbs.map((rb,si)=>{
    const askTxt=(rb.ask&&rb.ask.trim())?rb.ask.trim():(rb.hint&&rb.hint.trim()?rb.hint.trim():rb.desc);
    return`<div class="eg-step-box"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;"><span style="font-size:0.82rem;font-weight:700;color:#1e3a8a;">Ý ${si+1} (${fmtScore(rb.pts)}đ): ${escH(askTxt)}</span></div><input type="text" id="q_essay_step_${qIdx}_${si}" data-step-id="${escH(rb.id)}" data-max-pts="${rb.pts}" onfocus="window._egActiveInputId=this.id" placeholder="Nhập câu trả lời ngắn gọn cho Ý ${si+1}..." style="width:100%;padding:6px 9px;font-size:0.86rem;border:1px solid #93c5fd;border-radius:6px;background:#fff;"></div>`;
  }).join("");
  setTimeout(()=>{const ta=document.getElementById(`q_essay_${qIdx}`);if(ta)ta.classList.add("hidden");},0);
  return`<div class="eg-student-tools"><div class="eg-mode-tabs"><button type="button" class="eg-mtab active" id="eg_mtab_steps_${qIdx}" onclick="window.OTAP_ESSAY_GRADER.switchStudentMode(${qIdx},'steps')">🧩 Trả lời theo từng ý thang điểm (${rbs.length} ý)</button><button type="button" class="eg-mtab" id="eg_mtab_free_${qIdx}" onclick="window.OTAP_ESSAY_GRADER.switchStudentMode(${qIdx},'free')">✍️ Gõ tự do / 📷 Chụp giấy</button></div><div id="eg_step_wrap_${qIdx}" style="display:grid;gap:6px;margin-top:4px;">${stepsHtml}</div><div class="eg-sym-bar" title="Chèn nhanh ký hiệu Toán học vào ô đang nhập">${symBtns}</div><div class="eg-photo-row"><label class="btn btn-outline btn-sm" style="margin:0;cursor:pointer;display:inline-flex;align-items:center;gap:5px;" onclick="window.OTAP_ESSAY_GRADER.grantCameraGrace()"><span>📷 Chụp / Tải ảnh bài giấy</span><input type="file" id="q_essay_img_${qIdx}" accept="image/*" capture="environment" style="display:none" onchange="window.OTAP_ESSAY_GRADER.handleStudentPhoto(${qIdx},event)"></label><span id="q_essay_img_status_${qIdx}" style="font-size:0.78rem;color:#475569;">Hoặc viết giấy rồi chụp (nén WebP ~60 KB/ảnh)</span></div><div id="q_essay_img_preview_${qIdx}" class="eg-photo-preview hidden"></div></div>`;
}
function insertSym(qIdx,sym){
  const activeId=global._egActiveInputId||"";
  const target=(activeId&&activeId.startsWith(`q_essay_step_${qIdx}_`)?document.getElementById(activeId):null)||document.getElementById(`q_essay_${qIdx}`)||document.getElementById(`q_essay_step_${qIdx}_0`);
  if(!target)return;
  const s=target.selectionStart??target.value.length,e=target.selectionEnd??target.value.length;
  const ins=sym==="()/()"?"()/()":sym;
  target.value=target.value.slice(0,s)+ins+target.value.slice(e);
  const nextPos=sym==="()/()"?s+1:s+ins.length;
  target.focus();
  if(target.setSelectionRange)target.setSelectionRange(nextPos,nextPos);
}
function normMathKey(s){
  return String(s||"").toLowerCase()
    .replace(/<[^>]+>/g,"").replace(/\$/g,"")
    .replace(/\\le\b|≤/g,"<=").replace(/\\ge\b|≥/g,">=").replace(/\\ne\b|≠/g,"!=")
    .replace(/\\subset\b|⊆|⊂/g,"⊂").replace(/\\cap\b/g,"∩").replace(/\\cup\b/g,"∪").replace(/\\in\b/g,"∈")
    .replace(/[−–—]/g,"-").replace(/,/g,".").replace(/\s+/g,"");
}
function isStepAnswerEquivalent(userStr,keyStr){
  const u=normMathKey(userStr),k=normMathKey(keyStr);
  if(!u||!k)return false;
  if(u===k)return true;
  const uRhs=u.includes("=")?u.split("=").pop():u;
  const kRhs=k.includes("=")?k.split("=").pop():k;
  if(uRhs&&kRhs&&uRhs===kRhs)return true;
  const un=parseFloat(uRhs),kn=parseFloat(kRhs);
  if(/^-?\d+(?:\.\d+)?$/.test(uRhs)&&/^-?\d+(?:\.\d+)?$/.test(kRhs)&&Math.abs(un-kn)<=0.01)return true;
  const mInt=(x)=>x.match(/([\(\[])(-?\d+(?:\.\d+)?);(-?\d+(?:\.\d+)?)([\)\]])/);
  const mIneq=(x)=>x.match(/(-?\d+(?:\.\d+)?)(<=|<)[a-z](<=|<)(-?\d+(?:\.\d+)?)/);
  const iu=mInt(u),ik=mIneq(k);
  if(iu&&ik){
    const lOk=(iu[1]==="("&&ik[2]==="<")||(iu[1]==="["&&ik[2]==="<=");
    const rOk=(iu[4]===")"&&ik[3]==="<")||(iu[4]==="]"&&ik[3]==="<=");
    if(lOk&&rOk&&parseFloat(iu[2])===parseFloat(ik[1])&&parseFloat(iu[3])===parseFloat(ik[4]))return true;
  }
  const iu2=mIneq(u),ik2=mInt(k);
  if(iu2&&ik2){
    const lOk=(ik2[1]==="("&&iu2[2]==="<")||(ik2[1]==="["&&iu2[2]==="<=");
    const rOk=(ik2[4]===")"&&iu2[3]==="<")||(ik2[4]==="]"&&iu2[3]==="<=");
    if(lOk&&rOk&&parseFloat(iu2[1])===parseFloat(ik2[2])&&parseFloat(iu2[4])===parseFloat(ik2[3]))return true;
  }
  return false;
}
function gradeOnlineStepsInstant(qObj,stepInputs){
  const rbs=extractEssayRubric(qObj||{points:1.0});
  let earned=0,autoGradedCount=0,pendingCount=0;
  const rows=rbs.map((rb,si)=>{
    const uVal=String((stepInputs&&stepInputs[si])||"").trim();
    const askTxt=rb.ask||rb.desc||`Ý ${si+1}`;
    let cls="option-label",badge="";
    if(!uVal){
      cls+=" wrong-opt";badge=`<b style="color:#dc2626;">+0/${fmtScore(rb.pts)}đ (Bỏ trống)</b>`;autoGradedCount++;
    }else if(rb.key){
      if(isStepAnswerEquivalent(uVal,rb.key)){
        earned+=rb.pts;cls+=" correct-opt";badge=`<b style="color:#059669;">✔ +${fmtScore(rb.pts)}đ</b>`;autoGradedCount++;
      }else{
        cls+=" wrong-opt";badge=`<b style="color:#dc2626;">✘ +0/${fmtScore(rb.pts)}đ</b> <span style="color:#475569;font-size:0.78rem;">(ĐA chuẩn: ${escH(rb.key)})</span>`;autoGradedCount++;
      }
    }else{
      pendingCount++;badge=`<b style="color:#b45309;">⏳ Chờ AI/GV chấm (${fmtScore(rb.pts)}đ)</b>`;
    }
    return`<div class="${cls}" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 10px;margin:4px 0;"><span><b>Ý ${si+1}:</b> ${escH(askTxt)} → <b>${escH(uVal||"(Trống)")}</b></span><span>${badge}</span></div>`;
  }).join("");
  earned=Math.min(Number(qObj?.points)||1.0,Math.round(earned*100)/100);
  return{earned,autoGradedCount,pendingCount,totalSteps:rbs.length,rowsHtml:rows};
}
function grantCameraGrace(){
  global._otapEssayCameraGraceUntil=Date.now()+45000;
}
async function compressEssayPhoto(file){
  const rawUrl=await new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=rej;fr.readAsDataURL(file);});
  if(typeof global.compressImageDataUrl==="function"){
    try{return await global.compressImageDataUrl(rawUrl,1100,0.65);}catch(_){}
  }
  return rawUrl;
}
async function handleStudentPhoto(qIdx,ev){
  const file=ev?.target?.files?.[0];
  if(!file)return;
  global._otapEssayCameraGraceUntil=Date.now()+15000;
  const stEl=document.getElementById(`q_essay_img_status_${qIdx}`);
  const pvEl=document.getElementById(`q_essay_img_preview_${qIdx}`);
  if(stEl)stEl.innerText="⏳ Đang nén ảnh tối ưu...";
  try{
    const compressed=await compressEssayPhoto(file);
    const kb=Math.round((compressed.length*0.75)/1024);
    global._otapActiveEssayPhotos=global._otapActiveEssayPhotos||{};
    global._otapActiveEssayPhotos[qIdx]=compressed;
    if(stEl)stEl.innerText=`✔ Đã đính kèm ảnh (${kb} KB)`;
    if(pvEl){
      pvEl.classList.remove("hidden");
      pvEl.innerHTML=`<img src="${compressed}" alt="Bài làm tự luận" style="max-width:220px;max-height:160px;border-radius:6px;border:1px solid #cbd5e1;"><button type="button" class="btn btn-danger btn-sm" style="padding:2px 8px;font-size:0.74rem;" onclick="window.OTAP_ESSAY_GRADER.removeStudentPhoto(${qIdx})">✖ Bỏ ảnh</button>`;
    }
  }catch(err){
    if(stEl)stEl.innerText="❌ Lỗi nén ảnh: "+(err.message||err);
  }
}
function removeStudentPhoto(qIdx){
  if(global._otapActiveEssayPhotos)delete global._otapActiveEssayPhotos[qIdx];
  const inp=document.getElementById(`q_essay_img_${qIdx}`);if(inp)inp.value="";
  const pv=document.getElementById(`q_essay_img_preview_${qIdx}`);if(pv){pv.innerHTML="";pv.classList.add("hidden");}
  const st=document.getElementById(`q_essay_img_status_${qIdx}`);if(st)st.innerText="Đã gỡ ảnh đính kèm.";
}

/* --- Capture Online Essay Submission & Optional Server-Side Apps Script Auto-Grade --- */
async function captureOnlineEssaySubmission(payload){
  const items=payload.items||[];
  if(!items.length)return null;
  const subId="ESS_"+Date.now()+"_"+Math.random().toString(36).slice(2,6);
  const storedItems=[];
  for(const it of items){
    let photoId="";
    if(it.photoDataUrl){
      photoId=`${subId}_Q${it.qIndex}`;
      await savePhotoIdb(photoId,it.photoDataUrl);
    }
    storedItems.push({
      qIndex:it.qIndex,
      qId:it.qId||"",
      qPreview:String(it.qPreview||"").slice(0,180),
      maxPts:Number(it.maxPts)||1.0,
      rubric:it.rubric||[],
      studentText:String(it.studentText||"").trim(),
      photoId,
      driveUrl:"",
      transcript:"",
      stepScores:(it.rubric||[]).map(r=>({id:r.id,desc:r.desc,maxPts:r.pts,earned:0,note:""})),
      earned:0,
      confidence:"pending",
      needsReview:true,
      comment:"Chờ chấm tự luận"
    });
  }
  const rec={
    id:subId,
    source:"online",
    examId:payload.examId||"",
    examTitle:payload.examTitle||"",
    studentName:payload.studentName||"",
    cls:payload.cls||"",
    submittedAt:new Date().toLocaleString("vi-VN"),
    objEarned:Number(payload.objEarned)||0,
    objMax:Number(payload.objMax)||0,
    essayMax:storedItems.reduce((a,x)=>a+x.maxPts,0),
    essayEarned:0,
    totalMax:(Number(payload.objMax)||0)+storedItems.reduce((a,x)=>a+x.maxPts,0),
    status:"PENDING", // PENDING | AI_GRADED | APPROVED
    items:storedItems
  };
  const all=loadSubmissions();
  all.unshift(rec);
  saveSubmissions(all);
  global._otapActiveEssayPhotos={};

  // Push to Google Apps Script if configured (saves photo to Drive + server-side Gemini API if teacher configured it)
  const sheetsUrl=(global.siteConfig&&global.siteConfig.sheetsUrl)||"";
  if(sheetsUrl){
    try{
      const cloudPayload={
        action:"submitEssay",
        subId:rec.id,
        name:rec.studentName,
        cls:rec.cls,
        examId:rec.examId,
        examTitle:rec.examTitle,
        objEarned:rec.objEarned,
        objMax:rec.objMax,
        essayMax:rec.essayMax,
        items:items.map(it=>({
          qIndex:it.qIndex,
          maxPts:it.maxPts,
          rubric:it.rubric,
          studentText:it.studentText||"",
          photoBase64:it.photoDataUrl||""
        }))
      };
      fetch(sheetsUrl,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(cloudPayload)}).catch(()=>{});
    }catch(_){}
  }
  return rec;
}

/* --- Match handwritten student name/class against STUDENT_ROSTER --- */
function matchStudentInRoster(rawName,rawCls){
  const roster=global.STUDENT_ROSTER||{};
  const cleanCls=String(rawCls||"").toUpperCase().replace(/\s+/g,"");
  const norm=(s)=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ").trim();
  const targetN=norm(rawName);
  const clsKeys=Object.keys(roster);
  const searchClasses=cleanCls&&roster[cleanCls]?[cleanCls]:clsKeys;
  for(const ck of searchClasses){
    const hit=(roster[ck]||[]).find(nm=>norm(nm)===targetN||(targetN.length>=5&&norm(nm).includes(targetN)));
    if(hit)return{name:hit,cls:ck,matched:true};
  }
  return{name:rawName||"Chưa rõ tên",cls:cleanCls||"",matched:false};
}

/* --- Build Standardized 5-Rule Grading Prompt (used by BOTH Gemini Pro Mode A & Gemini API Mode B) --- */
function buildStandardGradingPrompt(submissionsToGrade){
  const payload=submissionsToGrade.map(sub=>({
    subId:sub.id,
    student:`${sub.studentName} (${sub.cls})`,
    exam:sub.examTitle,
    items:sub.items.map(it=>({
      qIndex:it.qIndex,
      maxPts:it.maxPts,
      question:it.qPreview,
      rubric:it.rubric,
      studentText:it.studentText||"(Xem ảnh bài giấy đính kèm)"
    }))
  }));
  return`Bạn là Giám khảo Tổ Toán THPT chấm bài TỰ LUẬN theo đúng 5 QUY TẮC CHUẨN:
1. Chấm chặt theo từng bước nguyên tử trong mảng rubric (0,25đ hoặc 0,5đ mỗi bước).
2. Chấm theo tương đương toán học (chấp nhận mọi cách giải hợp lệ khác lời giải mẫu, VD m ∈ (11;12] tương đương 11 < m ≤ 12).
3. Kiểm tra kỹ dấu biên (< vs ≤, ngoặc tròn vs ngoặc vuông) và điều kiện xác định.
4. Quy tắc kéo theo (ECF): sai bước trước nhưng đúng phương pháp bước sau thì đánh dấu needsReview:true và ghi chú rõ cho GV quyết định.
5. Với ảnh viết tay: BẮT BUỘC chép lại nguyên văn từng dòng vào "transcript" trước khi chấm; mỗi ý trừ điểm ghi nhận xét ≤ 20 từ; đánh giá confidence ("high"|"medium"|"low").

DỮ LIỆU BÀI LÀM CẦN CHẤM:
${JSON.stringify(payload,null,2)}

CHỈ TRẢ VỀ ĐÚNG 1 MẢNG JSON HỢP LỆ (không viết chữ thừa bên ngoài):
[{"subId":"...","detectedName":"","detectedClass":"","items":[{"qIndex":0,"transcript":"Chép lại bài làm HS","stepScores":[{"id":"S1","earned":0.25,"note":"Đúng"}],"earned":0.75,"confidence":"high","needsReview":false,"comment":"Nhận xét ngắn gọn"}]}]`;
}

function applyGradedJsonResults(jsonText){
  const m=String(jsonText||"").match(/\[[\s\S]*\]/);
  if(!m)throw new Error("Không tìm thấy mảng JSON [...] hợp lệ trong kết quả dán vào.");
  const arr=JSON.parse(m[0]);
  if(!Array.isArray(arr)||!arr.length)throw new Error("Mảng JSON rỗng.");
  const all=loadSubmissions();
  let updatedCnt=0;
  arr.forEach(res=>{
    const sub=all.find(s=>s.id===res.subId);
    if(!sub)return;
    if((!sub.studentName||sub.studentName.startsWith("Bài giấy #"))&&res.detectedName){
      const mt=matchStudentInRoster(res.detectedName,res.detectedClass||sub.cls);
      sub.studentName=mt.name;if(mt.cls)sub.cls=mt.cls;
    }
    let sumEssay=0;
    (res.items||[]).forEach(rIt=>{
      const target=sub.items.find(x=>Number(x.qIndex)===Number(rIt.qIndex))||sub.items[0];
      if(!target)return;
      if(rIt.transcript)target.transcript=String(rIt.transcript);
      if(Array.isArray(rIt.stepScores)&&rIt.stepScores.length>0){
        target.stepScores=target.rubric.map((rb,ri)=>{
          const hit=rIt.stepScores.find(s=>s.id===rb.id)||rIt.stepScores[ri]||{};
          const eVal=Math.max(0,Math.min(rb.pts,roundStep(hit.earned||0,0.25)));
          return{id:rb.id,desc:rb.desc,maxPts:rb.pts,earned:eVal,note:String(hit.note||"")};
        });
        target.earned=Math.min(target.maxPts,roundStep(target.stepScores.reduce((a,s)=>a+s.earned,0),0.25));
      }else{
        target.earned=Math.max(0,Math.min(target.maxPts,roundStep(rIt.earned||0,0.25)));
      }
      target.confidence=String(rIt.confidence||"medium").toLowerCase();
      target.needsReview=Boolean(rIt.needsReview||target.confidence!=="high");
      target.comment=String(rIt.comment||"Đã chấm bằng AI");
    });
    sumEssay=sub.items.reduce((a,x)=>a+(Number(x.earned)||0),0);
    sub.essayEarned=Math.round(sumEssay*100)/100;
    sub.status="AI_GRADED";
    updatedCnt++;
  });
  saveSubmissions(all);
  return updatedCnt;
}

/* --- MODE B: Direct Gemini Vision API Auto-Grader (supports both online text & compressed paper images) --- */
async function gradeSubmissionsWithGeminiApi(targetIds){
  const apiKey=(typeof global.athGetGeminiApiKey==="function"?global.athGetGeminiApiKey():"")||(document.getElementById("ai-gemini-key")?.value||localStorage.getItem("GEMINI_API_KEY_CFG")||"").trim();
  if(!apiKey){alert("Chưa có Gemini API Key. Thầy có thể nhập API Key (Chế độ B) hoặc dùng nút '📦 Chép gói chấm Gemini Pro' (Chế độ A – 0đ API)!");return;}
  const all=loadSubmissions();
  const targets=all.filter(s=>targetIds?targetIds.includes(s.id):s.status==="PENDING");
  if(!targets.length){alert("Không có bài tự luận nào đang chờ chấm.");return;}
  const stEl=document.getElementById("eg-status-bar");
  const models=typeof global.otapDiscoverPriorityGeminiModels==="function"?await global.otapDiscoverPriorityGeminiModels(apiKey):["gemini-2.5-flash"];
  const model=models[0]||"gemini-2.5-flash";
  const url="https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent?key="+encodeURIComponent(apiKey);
  let okCount=0;
  for(let i=0;i<targets.length;i++){
    const sub=targets[i];
    if(stEl)stEl.innerText=`⏳ AI đang đọc & chấm bài ${i+1}/${targets.length}: ${sub.studentName} (${sub.cls})...`;
    const parts=[{text:buildStandardGradingPrompt([sub])}];
    for(const it of sub.items){
      if(it.photoId){
        const dUrl=await getPhotoIdb(it.photoId);
        const mB=dUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if(mB){
          parts.push({text:`Ảnh bài làm của Câu ${it.qIndex+1} (subId=${sub.id}):`});
          parts.push({inline_data:{mime_type:mB[1],data:mB[2]}});
        }
      }
    }
    try{
      const resp=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts}],generationConfig:{temperature:0.15,maxOutputTokens:4096}})});
      if(!resp.ok)continue;
      const data=await resp.json();
      const txt=data?.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("\n")||"";
      if(txt)okCount+=applyGradedJsonResults(txt);
    }catch(_){}
  }
  if(stEl)stEl.innerText=`✅ Đã chấm tự động xong ${okCount}/${targets.length} bài tự luận! Thầy rà nhanh các bài có cờ ⚠️ rồi bấm Chốt điểm.`;
  renderTeacherDashboard();
}

/* --- LUỒNG 2: Paper Batch Upload (GV nạp ảnh bài giấy cả lớp) --- */
async function handleTeacherPaperBatchUpload(ev){
  const files=Array.from(ev?.target?.files||[]);
  if(!files.length)return;
  const exSel=document.getElementById("eg-paper-exam-sel");
  const exId=exSel?.value||"";
  const exObj=(typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[]).find(e=>e&&e.id===exId);
  const qs=exObj&&typeof global.getQuestionsForExamEditor==="function"?global.getQuestionsForExamEditor(exObj):[];
  const essayQs=qs.map((q,qi)=>({q,qi})).filter(x=>x.q&&x.q.type==="essay");
  const activeEssays=essayQs.length>0?essayQs:[{q:{id:"PAPER_Q1",q:"Câu tự luận bài kiểm tra giấy",points:2.0,solution:""},qi:0}];
  const stEl=document.getElementById("eg-status-bar");
  if(stEl)stEl.innerText=`⏳ Đang nén ${files.length} ảnh bài giấy...`;
  const all=loadSubmissions();
  for(let fi=0;fi<files.length;fi++){
    const f=files[fi];
    const comp=await compressEssayPhoto(f);
    const subId="PAP_"+Date.now()+"_"+fi;
    const pId=`${subId}_Q0`;
    await savePhotoIdb(pId,comp);
    const items=activeEssays.map(({q,qi},k)=>({
      qIndex:qi,qId:q.id||"",qPreview:typeof global.otapStripHtmlKeepMathText==="function"?global.otapStripHtmlKeepMathText(q.q||"").slice(0,180):String(q.q||"").slice(0,180),
      maxPts:Number(q.points)||1.0,rubric:extractEssayRubric(q),studentText:"",photoId:k===0?pId:"",driveUrl:"",transcript:"",
      stepScores:extractEssayRubric(q).map(r=>({id:r.id,desc:r.desc,maxPts:r.pts,earned:0,note:""})),
      earned:0,confidence:"pending",needsReview:true,comment:"Ảnh bài giấy chờ chấm"
    }));
    all.unshift({
      id:subId,source:"paper",examId:exObj?exObj.id:"PAPER_EXAM",examTitle:exObj?exObj.title:"Bài kiểm tra giấy",
      studentName:`Bài giấy #${fi+1} (${f.name.replace(/\.[^.]+$/,"").slice(0,22)})`,cls:"",
      submittedAt:new Date().toLocaleString("vi-VN"),objEarned:0,objMax:0,
      essayMax:items.reduce((a,x)=>a+x.maxPts,0),essayEarned:0,totalMax:items.reduce((a,x)=>a+x.maxPts,0),
      status:"PENDING",items
    });
  }
  saveSubmissions(all);
  if(ev&&ev.target)ev.target.value="";
  if(stEl)stEl.innerText=`✔ Đã nạp ${files.length} ảnh bài giấy (đã nén ~100KB/ảnh). Bấm Chấm AI hoặc Chép gói Gemini Pro!`;
  renderTeacherDashboard();
}

/* --- Teacher Step Adjust, Finalize & Sync to examRecords / Excel / Sheets --- */
function adjustStepScore(subId,qIndex,stepIdx,delta){
  const all=loadSubmissions();
  const sub=all.find(s=>s.id===subId);if(!sub)return;
  const it=sub.items.find(x=>Number(x.qIndex)===Number(qIndex));if(!it||!it.stepScores[stepIdx])return;
  const st=it.stepScores[stepIdx];
  st.earned=Math.max(0,Math.min(st.maxPts,roundStep((Number(st.earned)||0)+delta,0.25)));
  it.earned=Math.min(it.maxPts,roundStep(it.stepScores.reduce((a,x)=>a+(Number(x.earned)||0),0),0.25));
  sub.essayEarned=Math.round(sub.items.reduce((a,x)=>a+(Number(x.earned)||0),0)*100)/100;
  saveSubmissions(all);
  renderTeacherDashboard();
}
function approveAndSyncSubmission(subId){
  const all=loadSubmissions();
  const sub=all.find(s=>s.id===subId);if(!sub)return;
  const nameInp=document.getElementById(`eg-stu-name-${subId}`);
  const clsInp=document.getElementById(`eg-stu-cls-${subId}`);
  if(nameInp&&nameInp.value.trim())sub.studentName=nameInp.value.trim();
  if(clsInp&&clsInp.value.trim())sub.cls=clsInp.value.trim().toUpperCase();
  sub.status="APPROVED";
  sub.items.forEach(it=>{it.needsReview=false;});
  saveSubmissions(all);
  const totalPts=(Number(sub.objEarned)||0)+(Number(sub.essayEarned)||0);
  const score10=sub.totalMax>0?Number(((totalPts/sub.totalMax)*10).toFixed(2)):Number(totalPts.toFixed(2));
  if(Array.isArray(global.examRecords)){
    const exIdx=global.examRecords.findIndex(r=>r&&r.exam===sub.examId&&r.name===sub.studentName&&(!sub.cls||r.cls===sub.cls));
    const detailStr=`TN:${fmtScore(sub.objEarned)}đ + TL:${fmtScore(sub.essayEarned)}đ (${sub.source==="paper"?"Giấy":"Online"})`;
    if(exIdx>=0){global.examRecords[exIdx].score=score10;global.examRecords[exIdx].detail=detailStr;global.examRecords[exIdx].status="DONE";}
    else{global.examRecords.push({time:sub.submittedAt,name:sub.studentName,cls:sub.cls||"Chưa gán lớp",exam:sub.examId,score:score10,detail:detailStr,tabSwitches:0,status:"DONE"});}
    if(typeof global.saveExamRecordsToStorage==="function")global.saveExamRecordsToStorage();
  }
  const sheetsUrl=(global.siteConfig&&global.siteConfig.sheetsUrl)||"";
  if(sheetsUrl){
    fetch(sheetsUrl,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action:"saveEssayGrade",subId:sub.id,name:sub.studentName,cls:sub.cls,exam:sub.examId,score:score10,essayEarned:sub.essayEarned,detail:`TN:${fmtScore(sub.objEarned)} + TL:${fmtScore(sub.essayEarned)}`})}).catch(()=>{});
  }
  const stEl=document.getElementById("eg-status-bar");
  if(stEl)stEl.innerText=`✅ Đã chốt điểm ${score10}đ cho ${sub.studentName} (${sub.cls||"?"}) và cập nhật Bảng điểm / Excel!`;
  renderTeacherDashboard();
}
function deleteSubmission(subId){
  if(!confirm("Xóa bài tự luận này khỏi danh sách chấm?"))return;
  saveSubmissions(loadSubmissions().filter(s=>s.id!==subId));
  renderTeacherDashboard();
}

/* --- MODE A: Copy Gemini Pro Batch Prompt & Import JSON --- */
function copyGeminiProBatchPrompt(){
  const all=loadSubmissions();
  const pending=all.filter(s=>s.status!=="APPROVED");
  if(!pending.length){alert("Không có bài tự luận nào cần chấm.");return;}
  const promptTxt=buildStandardGradingPrompt(pending.slice(0,15));
  const box=document.getElementById("eg-geminipro-box");
  const ta=document.getElementById("eg-geminipro-io");
  if(box)box.classList.remove("hidden");
  if(ta){ta.value=promptTxt;ta.select();}
  try{navigator.clipboard.writeText(promptTxt);}catch(_){}
  const stEl=document.getElementById("eg-status-bar");
  if(stEl)stEl.innerText=`📋 Đã chép gói chấm (${Math.min(15,pending.length)} bài) kèm biểu điểm 0,25đ! Dán sang Gemini Pro (kèm ảnh giấy nếu có) rồi dán JSON kết quả vào ô dưới.`;
}
function importGeminiProJsonFromBox(){
  const ta=document.getElementById("eg-geminipro-io");
  if(!ta||!ta.value.trim()){alert("Thầy hãy dán đoạn JSON kết quả chấm từ Gemini Pro vào ô trước.");return;}
  try{
    const cnt=applyGradedJsonResults(ta.value);
    alert(`✅ Đã nhập điểm & nhận xét tự luận cho ${cnt} học sinh từ Gemini Pro!`);
    document.getElementById("eg-geminipro-box")?.classList.add("hidden");
    renderTeacherDashboard();
  }catch(err){alert("❌ Lỗi đọc JSON: "+(err.message||err));}
}

/* --- Teacher Tab UI inside #view-stats-dashboard --- */
let _filterReviewOnly=false;
function toggleReviewOnlyFilter(checked){_filterReviewOnly=Boolean(checked);renderTeacherDashboard();}
async function renderTeacherDashboard(){
  const host=document.getElementById("stat-tab-body");
  if(!host)return;
  const all=loadSubmissions();
  const exams=(typeof global.getAllExamsList==="function"?global.getAllExamsList(true):[]);
  const visible=_filterReviewOnly?all.filter(s=>s.status!=="APPROVED"&&s.items.some(it=>it.needsReview)):all;
  const needReviewCnt=all.filter(s=>s.status!=="APPROVED"&&s.items.some(it=>it.needsReview)).length;
  const exOpts=exams.slice(0,40).map(e=>`<option value="${escH(e.id)}">[Khối ${e.grade}] ${escH(e.title||e.id)}</option>`).join("");
  let html=`<div class="eg-panel-bar">
    <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:8px;">
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-sm" style="background:#7c3aed;color:#fff;" onclick="window.OTAP_ESSAY_GRADER.copyGeminiProBatchPrompt()">📦 Chép gói chấm Gemini Pro (0đ)</button>
        <button type="button" class="btn btn-sm" style="background:#0f766e;color:#fff;" onclick="window.OTAP_ESSAY_GRADER.gradeSubmissionsWithGeminiApi()">🤖 AI Chấm tự động (API)</button>
        <select id="eg-paper-exam-sel" style="width:auto;max-width:210px;padding:5px 8px;font-size:0.8rem;"><option value="">-- Đề cho bài giấy --</option>${exOpts}</select>
        <label class="btn btn-outline btn-sm" style="margin:0;cursor:pointer;">📷 Nạp ảnh bài giấy cả lớp<input type="file" accept="image/*" multiple style="display:none" onchange="window.OTAP_ESSAY_GRADER.handleTeacherPaperBatchUpload(event)"></label>
      </div>
      <label style="display:inline-flex;align-items:center;gap:5px;margin:0;font-size:0.81rem;font-weight:700;color:#b45309;cursor:pointer;"><input type="checkbox" ${_filterReviewOnly?"checked":""} onchange="window.OTAP_ESSAY_GRADER.toggleReviewOnlyFilter(this.checked)" style="width:auto;"><span>⚠️ Chỉ hiện cần duyệt (${needReviewCnt})</span></label>
    </div>
    <div id="eg-status-bar" style="font-size:0.82rem;font-weight:700;color:#0f766e;margin-bottom:6px;">Tổng: ${all.length} bài tự luận (${all.filter(s=>s.status==="APPROVED").length} đã chốt • ${needReviewCnt} cần GV xem).</div>
    <div id="eg-geminipro-box" class="hidden" style="background:#f5f3ff;border:1.5px solid #c4b5fd;border-radius:9px;padding:10px;margin-bottom:10px;">
      <div style="font-size:0.8rem;font-weight:700;color:#5b21b6;margin-bottom:4px;">📋 Bước 1: Chép nội dung bên dưới dán sang Gemini Pro • Bước 2: Dán mảng JSON Gemini Pro trả về vào chính ô này rồi bấm Nhập điểm:</div>
      <textarea id="eg-geminipro-io" rows="5" style="width:100%;font-family:monospace;font-size:0.78rem;padding:7px;border-radius:6px;border:1px solid #cbd5e1;"></textarea>
      <div style="display:flex;gap:6px;margin-top:6px;"><button type="button" class="btn btn-success btn-sm" onclick="window.OTAP_ESSAY_GRADER.importGeminiProJsonFromBox()">📥 Nhập JSON điểm từ Gemini Pro</button><button type="button" class="btn btn-ghost btn-sm" onclick="document.getElementById('eg-geminipro-box').classList.add('hidden')">Đóng</button></div>
    </div>
  </div>`;
  if(!visible.length){
    html+=`<div style="padding:18px;text-align:center;background:#f8fafc;border:1.5px dashed #cbd5e1;border-radius:10px;color:#64748b;font-size:0.88rem;">Chưa có bài tự luận nào trong bộ lọc này. Học sinh nộp câu tự luận Online hoặc thầy bấm <b>📷 Nạp ảnh bài giấy cả lớp</b> ở trên để bắt đầu chấm.</div>`;
    host.innerHTML=html;
    return;
  }
  const photoJobs=[];
  html+=visible.map(sub=>{
    const stBadge=sub.status==="APPROVED"?`<span class="badge" style="background:#dcfce7;color:#166534;">✅ Đã chốt</span>`:(sub.status==="AI_GRADED"?`<span class="badge" style="background:#fef3c7;color:#92400e;">🤖 AI đã chấm</span>`:`<span class="badge" style="background:#e2e8f0;color:#334155;">⏳ Chờ chấm</span>`);
    const totalPts=(Number(sub.objEarned)||0)+(Number(sub.essayEarned)||0);
    const sc10=sub.totalMax>0?((totalPts/sub.totalMax)*10).toFixed(2):totalPts.toFixed(2);
    const itemsHtml=sub.items.map(it=>{
      const imgSlotId=`eg-img-slot-${sub.id}-${it.qIndex}`;
      if(it.photoId)photoJobs.push({slotId:imgSlotId,photoId:it.photoId});
      const stepsHtml=(it.stepScores||[]).map((st,si)=>`<div class="eg-step-row"><span style="flex:1;"><b>${escH(st.id)}:</b> ${escH(st.desc)} ${st.note?`<em style="color:#475569;">(${escH(st.note)})</em>`:""}</span><span style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;"><button type="button" class="eg-mini-btn" onclick="window.OTAP_ESSAY_GRADER.adjustStepScore('${escH(sub.id)}',${it.qIndex},${si},-0.25)">−</button><b style="min-width:52px;text-align:center;color:#1e3a8a;">${fmtScore(st.earned)}/${fmtScore(st.maxPts)}đ</b><button type="button" class="eg-mini-btn" onclick="window.OTAP_ESSAY_GRADER.adjustStepScore('${escH(sub.id)}',${it.qIndex},${si},0.25)">+</button></span></div>`).join("");
      return`<div class="eg-split-grid">
        <div class="eg-col-left">
          <div style="font-size:0.78rem;font-weight:800;color:#1e3a8a;margin-bottom:4px;">Câu ${it.qIndex+1} (${fmtScore(it.maxPts)}đ) ${it.needsReview?'<span style="color:#dc2626;">⚠️ Cần GV xem</span>':""}</div>
          ${it.photoId?`<div id="${imgSlotId}" style="margin-bottom:6px;font-size:0.76rem;color:#64748b;">⏳ Đang tải ảnh bài giấy...</div>`:""}
          ${it.studentText?`<div style="background:#f8fafc;border:1px solid #e2e8f0;padding:7px 9px;border-radius:6px;font-size:0.83rem;white-space:pre-wrap;">${escH(it.studentText)}</div>`:""}
        </div>
        <div class="eg-col-right">
          ${it.transcript?`<div style="background:#eff6ff;border-left:3px solid #2563eb;padding:5px 8px;border-radius:4px;font-size:0.78rem;margin-bottom:6px;"><b>📝 AI đọc từ bài làm:</b> ${escH(it.transcript)}</div>`:""}
          <div style="display:grid;gap:4px;">${stepsHtml}</div>
          <div style="margin-top:6px;font-size:0.79rem;color:#059669;font-weight:700;">Điểm câu: ${fmtScore(it.earned)} / ${fmtScore(it.maxPts)}đ • ${escH(it.comment||"")}</div>
        </div>
      </div>`;
    }).join("");
    return`<div class="q-item-row" style="padding:10px 12px;margin-bottom:10px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          ${stBadge}<span class="badge">${sub.source==="paper"?"📄 Giấy":"💻 Online"}</span>
          <input type="text" id="eg-stu-name-${escH(sub.id)}" value="${escH(sub.studentName)}" style="width:165px;padding:3px 7px;font-size:0.82rem;font-weight:700;">
          <input type="text" id="eg-stu-cls-${escH(sub.id)}" value="${escH(sub.cls)}" placeholder="Lớp (VD 10A1)" style="width:76px;padding:3px 6px;font-size:0.82rem;">
          <span style="font-size:0.8rem;color:#475569;">${escH(sub.examTitle)} • Tổng quy đổi: <b style="color:#dc2626;">${sc10}đ</b></span>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" onclick="window.OTAP_ESSAY_GRADER.gradeSubmissionsWithGeminiApi(['${escH(sub.id)}'])">🤖 Chấm bài này</button>
          <button type="button" class="btn btn-success btn-sm" onclick="window.OTAP_ESSAY_GRADER.approveAndSyncSubmission('${escH(sub.id)}')">✅ Chốt điểm</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="window.OTAP_ESSAY_GRADER.deleteSubmission('${escH(sub.id)}')">🗑️</button>
        </div>
      </div>
      ${itemsHtml}
    </div>`;
  }).join("");
  host.innerHTML=html;
  for(const job of photoJobs){
    const dUrl=await getPhotoIdb(job.photoId);
    const el=document.getElementById(job.slotId);
    if(el&&dUrl)el.innerHTML=`<img src="${dUrl}" alt="Ảnh bài làm" style="width:100%;max-width:360px;border-radius:7px;border:1px solid #cbd5e1;cursor:zoom-in;" onclick="window.open(this.src,'_blank')">`;
    else if(el)el.innerText="(Ảnh lưu trên Drive hoặc phiên khác)";
  }
}

global.OTAP_ESSAY_GRADER={
  version:"5.0-v39-general-24ch-verified-essay-engine",
  ESSAY_DOMAIN_RULES,
  resolveEssayDomainKey,
  extractDirectStemSubtasks,
  verifyEssayRubricStrict,
  buildStemDrivenEssayRubric,
  extractEssayRubric,
  switchStudentMode,
  toggleStepHint,
  buildStudentEssayControlsHtml,
  insertSym,
  gradeOnlineStepsInstant,
  isStepAnswerEquivalent,
  grantCameraGrace,
  handleStudentPhoto,
  removeStudentPhoto,
  captureOnlineEssaySubmission,
  buildStandardGradingPrompt,
  applyGradedJsonResults,
  gradeSubmissionsWithGeminiApi,
  handleTeacherPaperBatchUpload,
  adjustStepScore,
  approveAndSyncSubmission,
  deleteSubmission,
  copyGeminiProBatchPrompt,
  importGeminiProJsonFromBox,
  toggleReviewOnlyFilter,
  renderTeacherDashboard,
  loadSubmissions
};
})(window);
