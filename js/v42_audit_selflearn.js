/* === V42 PRO: DEEP EXAM AUDIT (5 LAYERS) + STRICT AI SELF-LEARN CURRICULUM & ARCHETYPE CONSOLIDATION === */
(function(global){
  "use strict";

  /* --------------------------------------------------------------------------
   * 1. CHUẨN HÓA KHỐI / CHƯƠNG / BÀI & CHỐNG TRÙNG THEO DẠNG (AI SELF-LEARN)
   * -------------------------------------------------------------------------- */
  function getCanonicalTree(){
    if(typeof global.OTAP_KNTT_CANONICAL_CHAPTERS==="object"&&global.OTAP_KNTT_CANONICAL_CHAPTERS){
      return global.OTAP_KNTT_CANONICAL_CHAPTERS;
    }
    const out={"10":[],"11":[],"12":[]};
    if(typeof global.CURRICULUM_TREE==="object"&&global.CURRICULUM_TREE){
      ["10","11","12"].forEach(g=>{
        out[g]=(global.CURRICULUM_TREE[g]&&Array.isArray(global.CURRICULUM_TREE[g].chapters))?global.CURRICULUM_TREE[g].chapters:[];
      });
    }
    return out;
  }

  function stripVN(str){
    return String(str||"")
      .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
      .replace(/đ/g,"d").replace(/Đ/g,"D")
      .toLowerCase();
  }

  const CURRICULUM_CLASSIFIER_RULES=[
    /* --- TOÁN 12 --- */
    {grade:"12",ch:"T12_C1",ls:"T12_C1_B3",rx:/tiem can|tiệm cận|chi phi trung binh|chi phí trung bình/i,w:8},
    {grade:"12",ch:"T12_C1",ls:"T12_C1_B1",rx:/don dieu|đơn điệu|dong bien|đồng biến|nghich bien|nghịch biến|cuc tri|cực trị|cuc dai|cực đại|cuc tieu|cực tiểu|bang bien thien|bảng biến thiên/i,w:6},
    {grade:"12",ch:"T12_C1",ls:"T12_C1_B2",rx:/gtln|gtnn|gia tri lon nhat|giá trị lớn nhất|gia tri nho nhat|giá trị nhỏ nhất|van toc cuc dai|vận tốc.*cực đại/i,w:6},
    {grade:"12",ch:"T12_C1",ls:"T12_C1_B5",rx:/toi uu|tối ưu|cap quang|cáp quang|loi nhuan|lợi nhuận|doanh thu|be nuoc|bể nước|cat bo 4 goc|cắt bỏ 4 góc|hang rao|hàng rào|ung dung dao ham.*thuc tien|ứng dụng đạo hàm.*thực tiễn/i,w:7},
    {grade:"12",ch:"T12_C2",ls:"T12_C2_B6",rx:/can bang.*3 day|cân bằng.*3 dây|ba luc|ba lực|3 day cap|3 dây cáp|he 3 luc|hệ 3 lực|luc cang.*day|lực căng.*dây|den san khau|đèn sân khấu|den treo|đèn treo|den chum|đèn chùm|trong tam.*khong gian|vecto trong khong gian|vectơ trong không gian/i,w:10},
    {grade:"12",ch:"T12_C2",ls:"T12_C2_B7",rx:/\boxyz\b|he truc toa do.*khong gian|hệ trục tọa độ.*không gian|flycam|khinh khi cau|khinh khí cầu|phan xa.*oxy|phản xạ.*oxy|diem.*thuoc mat phang \(oxy\)|điểm.*thuộc mặt phẳng \(oxy\)|hinh chieu.*oxy/i,w:9},
    {grade:"12",ch:"T12_C2",ls:"T12_C2_B8",rx:/cong co hoc|công cơ học|tich vo huong.*oxyz|tích vô hướng.*oxyz|bieu thuc toa do.*vecto.*khong gian|khoang cach.*oxyz|goc giua hai vecto.*oxyz/i,w:9},
    {grade:"12",ch:"T12_C3",ls:"T12_C3_B9",rx:/khoang tu phan vi|khoảng tứ phân vị|\biqr\b|khoang bien thien|khoảng biến thiên|gia tri bat thuong|giá trị bất thường|ngoai le|ngoại lệ|tu phan vi.*ghep nhom|tứ phân vị.*ghép nhóm/i,w:10},
    {grade:"12",ch:"T12_C3",ls:"T12_C3_B10",rx:/phuong sai.*ghep nhom|phương sai.*ghép nhóm|do lech chuan.*ghep nhom|độ lệch chuẩn.*ghép nhóm|khoi phuc.*tan so|khôi phục.*tần số|gop hai mau|gộp hai mẫu|gop hai nhom|gộp hai nhóm|phuong sai|phương sai|do lech chuan|độ lệch chuẩn/i,w:9},
    {grade:"12",ch:"T12_C4",ls:"T12_C4_B11",rx:/nguyen ham|nguyên hàm/i,w:10},
    {grade:"12",ch:"T12_C4",ls:"T12_C4_B12",rx:/tich phan|tích phân/i,w:10},
    {grade:"12",ch:"T12_C4",ls:"T12_C4_B13",rx:/dien tich hinh phang|diện tích hình phẳng|the tich vat the tron xoay|thể tích vật thể tròn xoay|ung dung tich phan|ứng dụng tích phân/i,w:10},
    {grade:"12",ch:"T12_C5",ls:"T12_C5_B14",rx:/phuong trinh mat phang|phương trình mặt phẳng|vecto phap tuyen|vectơ pháp tuyến|\bvtpt\b/i,w:10},
    {grade:"12",ch:"T12_C5",ls:"T12_C5_B15",rx:/phuong trinh duong thang.*khong gian|phương trình đường thẳng.*không gian|vecto chi phuong.*oxyz|đường thẳng.*oxyz/i,w:10},
    {grade:"12",ch:"T12_C5",ls:"T12_C5_B17",rx:/phuong trinh mat cau|phương trình mặt cầu|mat cau.*oxyz|mặt cầu.*oxyz/i,w:10},
    {grade:"12",ch:"T12_C6",ls:"T12_C6_B18",rx:/xac suat co dieu kien|xác suất có điều kiện/i,w:10},
    {grade:"12",ch:"T12_C6",ls:"T12_C6_B19",rx:/cong thuc bayes|công thức bayes|xac suat toan phan|xác suất toàn phần/i,w:10},

    /* --- TOÁN 11 --- */
    {grade:"11",ch:"T11_C1",ls:"T11_C1_B4",rx:/phuong trinh luong giac|phương trình lượng giác|ham so luong giac|hàm số lượng giác|cong thuc luong giac|công thức lượng giác|goc luong giac|góc lượng giác|sin\s*x|cos\s*x|tan\s*x/i,w:9},
    {grade:"11",ch:"T11_C2",ls:"T11_C2_B6",rx:/cap so cong|cấp số cộng|cap so nhan|cấp số nhân|day so|dãy số/i,w:9},
    {grade:"11",ch:"T11_C3",ls:"T11_C3_B9",rx:/xu the trung tam.*ghep nhom|xu thế trung tâm.*ghép nhóm|so trung vi.*ghep nhom|số trung vị.*ghép nhóm|mot cua mau.*ghep nhom|mốt của mẫu.*ghép nhóm/i,w:9},
    {grade:"11",ch:"T11_C4",ls:"T11_C4_B12",rx:/song song trong khong gian|hai duong thang cheo nhau|hai đường thẳng chéo nhau|duong thang song song mat phang|hai mat phang song song|phep chieu song song|thiết diện song song/i,w:9},
    {grade:"11",ch:"T11_C5",ls:"T11_C5_B16",rx:/gioi han day so|giới hạn dãy số|gioi han ham so|giới hạn hàm số|ham so lien tuc|hàm số liên tục|\blim\b/i,w:9},
    {grade:"11",ch:"T11_C6",ls:"T11_C6_B21",rx:/logarit|lôgarit|ham so mu|hàm số mũ|phuong trinh mu|phương trình mũ|bat phuong trinh mu|bất phương trình mũ|luy thua.*so mu thuc|lũy thừa.*số mũ thực|lai kep|lãi kép/i,w:10},
    {grade:"11",ch:"T11_C7",ls:"T11_C7_B26",rx:/vuong goc trong khong gian|vuông góc trong không gian|goc nhi dien|góc nhị diện|khoang cach trong khong gian|hinh chop.*vuong goc|hình chóp.*vuông góc|lang tru dung|lăng trụ đứng|the tich khoi chop|thể tích khối chóp/i,w:9},
    {grade:"11",ch:"T11_C8",ls:"T11_C8_B29",rx:/bien co hop|biến cố hợp|bien co giao|biến cố giao|bien co doc lap|biến cố độc lập|cong thuc cong xac suat|công thức cộng xác suất|cong thuc nhan xac suat|công thức nhân xác suất/i,w:9},
    {grade:"11",ch:"T11_C9",ls:"T11_C9_B32",rx:/phuong trinh tiep tuyen|phương trình tiếp tuyến|quy tac tinh dao ham|quy tắc tính đạo hàm|dao ham cap hai|đạo hàm cấp hai/i,w:8},

    /* --- TOÁN 10 --- */
    {grade:"10",ch:"T10_C1",ls:"T10_C1_B1",rx:/menh de|mệnh đề|tap hop|tập hợp|hop.*giao.*hieu|hợp.*giao.*hiệu|bieu do ven|biểu đồ ven/i,w:10},
    {grade:"10",ch:"T10_C2",ls:"T10_C2_B4",rx:/bat phuong trinh bac nhat hai an|bất phương trình bậc nhất hai ẩn|he bat phuong trinh bac nhat hai an|hệ bất phương trình bậc nhất hai ẩn|mien nghiem|miền nghiệm|quy hoach tuyen tinh|quy hoạch tuyến tính/i,w:10},
    {grade:"10",ch:"T10_C3",ls:"T10_C3_B6",rx:/he thuc luong trong tam giac|hệ thức lượng trong tam giác|dinh li cosin|định lí côsin|dinh li sin|định lí sin|cong thuc heron|công thức hê-rông|goc tu 0.*180/i,w:10},
    {grade:"10",ch:"T10_C4",ls:"T10_C4_B10",rx:/vecto trong mat phang|vectơ trong mặt phẳng|tong va hieu.*vecto|tổng và hiệu.*vectơ|hai luc dong quy|hai lực đồng quy|tich vo huong.*oxy|tích vô hướng.*oxy/i,w:8},
    {grade:"10",ch:"T10_C5",ls:"T10_C5_B13",rx:/khong ghep nhom|không ghép nhóm|so gan dung|số gần đúng|sai so tuyet doi|sai số tuyệt đối/i,w:10},
    {grade:"10",ch:"T10_C6",ls:"T10_C6_B16",rx:/ham so bac hai|hàm số bậc hai|parabol|tam thuc bac hai|tam thức bậc hai|bat phuong trinh bac hai|bất phương trình bậc hai|cong chao parabol|cổng chào parabol/i,w:10},
    {grade:"10",ch:"T10_C7",ls:"T10_C7_B19",rx:/phuong trinh duong thang.*oxy|phương trình đường thẳng.*oxy|phuong trinh duong tron|phương trình đường tròn|elip|hypebol|ba duong conic|ba đường conic|toa do trong mat phang|tọa độ trong mặt phẳng|\boxy\b/i,w:9},
    {grade:"10",ch:"T10_C8",ls:"T10_C8_B24",rx:/quy tac dem|quy tắc đếm|hoan vi|hoán vị|chinh hop|chỉnh hợp|to hop|tổ hợp|nhi thuc newton|nhị thức newton/i,w:10},
    {grade:"10",ch:"T10_C9",ls:"T10_C9_B26",rx:/xac suat.*co dien|xác suất.*cổ điển|khong gian mau|không gian mẫu/i,w:9}
  ];

  const ARCHETYPE_TEMPLATES=[
    /* Toán 12 - C1 */
    {key:"T12_C1_CHI_PHI_TRUNG_BINH_TCX",grade:"12",ch:"T12_C1",ls:"T12_C1_B3",
      rx:/chi phi trung binh|chi phí trung bình|tiem can xien.*chi phi|tiệm cận xiên/i,
      title:"Chi phí trung bình & đường tiệm cận (đứng/ngang/xiên) thực tiễn"},
    {key:"T12_C1_VAN_TOC_GIA_TOC_CUC_TRI",grade:"12",ch:"T12_C1",ls:"T12_C1_B2",
      rx:/van toc.*cuc dai|vận tốc.*cực đại|van toc tuc thoi|vận tốc tức thời|quang duong.*dao ham/i,
      title:"Vận tốc tức thời, gia tốc & cực trị chuyển động bằng đạo hàm"},
    {key:"T12_C1_TOI_UU_DUONG_DI_CHI_PHI",grade:"12",ch:"T12_C1",ls:"T12_C1_B5",
      rx:/toi uu.*chi phi|tối ưu.*chi phí|cap quang|cáp quang|keo duong day|kéo đường dây|thoi gian di chuyen ngan nhat|bờ sông/i,
      title:"Tối ưu chi phí / thời gian kéo tuyến đường qua 2 môi trường"},
    {key:"T12_C1_TOI_UU_HINH_HOC_THE_TICH",grade:"12",ch:"T12_C1",ls:"T12_C1_B5",
      rx:/be kinh|bể kính|be nuoc|bể nước|cat bo 4 goc|cắt bỏ 4 góc|the tich lon nhat|thể tích lớn nhất|dien tich.*nho nhat|hang rao|hàng rào/i,
      title:"Tối ưu diện tích / thể tích hình học thực tiễn bằng đạo hàm"},
    {key:"T12_C1_DON_DIEU_CUC_TRI_BBT",grade:"12",ch:"T12_C1",ls:"T12_C1_B1",
      rx:/bang bien thien|bảng biến thiên|tinh don dieu|tính đơn điệu|cuc tri cua ham so|cực trị của hàm số/i,
      title:"Nhận diện tính đơn điệu & cực trị từ bảng biến thiên / đồ thị"},

    /* Toán 12 - C2 */
    {key:"T12_C2_CAN_BANG_3_LUC_DAY_CAP",grade:"12",ch:"T12_C2",ls:"T12_C2_B6",
      rx:/can bang.*3|cân bằng.*3|3 day cap|3 dây cáp|ba luc|ba lực|den treo|đèn treo|den san khau|đèn sân khấu|luc cang.*day|lực căng.*dây|hop luc.*treo/i,
      title:"Tổng hợp lực & cân bằng hệ 3 dây cáp treo vật trong không gian"},
    {key:"T12_C2_CHUYEN_DONG_OXYZ_PHU_SONG",grade:"12",ch:"T12_C2",ls:"T12_C2_B8",
      rx:/flycam|may bay|máy bay|chuyen dong thang deu.*oxyz|chuyển động thẳng đều.*oxyz|hinh chieu.*vung phu song|vùng phủ sóng/i,
      title:"Chuyển động thẳng đều, hình chiếu & vùng phủ sóng trong Oxyz"},
    {key:"T12_C2_PHAN_XA_DOI_XUNG_OXY",grade:"12",ch:"T12_C2",ls:"T12_C2_B7",
      rx:/phan xa|phản xạ|tia laser|guong phang|gương phẳng|tong khoang cach ngan nhat.*oxy|đối xứng.*oxy/i,
      title:"Tối ưu tổng khoảng cách & phản xạ gương phẳng qua mặt phẳng tọa độ Oxyz"},
    {key:"T12_C2_KHOANG_CACH_TRUNG_DIEM_GOC_OXYZ",grade:"12",ch:"T12_C2",ls:"T12_C2_B8",
      rx:/khinh khi cau|khinh khí cầu|khoang cach.*trung diem.*goc|khoảng cách.*trung điểm.*góc|hai vat the.*oxyz/i,
      title:"Khoảng cách, trung điểm & góc giữa hai vectơ/vật thể trong Oxyz"},
    {key:"T12_C2_CONG_CO_HOC_OXYZ",grade:"12",ch:"T12_C2",ls:"T12_C2_B8",
      rx:/cong co hoc|công cơ học|nang kien hang|nâng kiện hàng|luc khong doi.*oxyz|lực không đổi/i,
      title:"Tính công cơ học của lực không đổi trong không gian Oxyz (W = F·AB)"},
    {key:"T12_C2_DIEM_CACH_DEU_OXY",grade:"12",ch:"T12_C2",ls:"T12_C2_B7",
      rx:/cach deu 3|cách đều 3|tam duong tron ngoai tiep.*oxy|thuoc mat phang \(oxy\).*cach deu/i,
      title:"Tìm điểm thuộc mặt phẳng tọa độ (Oxy) cách đều các điểm cho trước"},
    {key:"T12_C2_TOA_DO_KHONG_GIAN_THUC_TE",grade:"12",ch:"T12_C2",ls:"T12_C2_B7",
      rx:/nha xuong|nhà xưởng|mai nha|mái nhà|he truc.*oxyz|hệ trục.*oxyz|gan he truc|gắn hệ trục/i,
      title:"Gắn hệ trục tọa độ Oxyz giải bài toán hình học không gian thực tế"},

    /* Toán 12 - C3 */
    {key:"T12_C3_IQR_NGOAI_LE_GHEP_NHOM",grade:"12",ch:"T12_C3",ls:"T12_C3_B9",
      rx:/khoang tu phan vi|khoảng tứ phân vị|\biqr\b|gia tri bat thuong|giá trị bất thường|ngoai le|ngoại lệ|khoang bien thien/i,
      title:"Khoảng biến thiên, khoảng tứ phân vị (IQR) & phát hiện giá trị bất thường mẫu ghép nhóm"},
    {key:"T12_C3_KHOI_PHUC_TAN_SO_PHUONG_SAI",grade:"12",ch:"T12_C3",ls:"T12_C3_B10",
      rx:/khoi phuc.*tan so|khôi phục.*tần số|tan so mo|tần số mờ|tan so bi mo|tần số bị mờ/i,
      title:"Khôi phục tần số bị mờ từ trung bình/tứ phân vị & tính phương sai mẫu ghép nhóm"},
    {key:"T12_C3_PHUONG_SAI_DO_LECH_CHUAN_GHEP_NHOM",grade:"12",ch:"T12_C3",ls:"T12_C3_B10",
      rx:/phuong sai|phương sai|do lech chuan|độ lệch chuẩn|gop hai nhom|gộp hai nhóm/i,
      title:"Số trung bình, phương sai & độ lệch chuẩn mẫu số liệu ghép nhóm (đơn & gộp mẫu)"},

    /* Toán 10 & 11 common realworld archetypes */
    {key:"T10_C2_TOI_UU_HE_BPT_2_AN",grade:"10",ch:"T10_C2",ls:"T10_C2_B4",
      rx:/he bat phuong trinh.*hai an|hệ bất phương trình.*hai ẩn|mien nghiem.*lon nhat|quy hoach tuyen tinh/i,
      title:"Bài toán tối ưu tuyến tính bằng hệ bất phương trình bậc nhất hai ẩn"},
    {key:"T10_C3_DO_KHOANG_CACH_CHIEU_CAO_TAM_GIAC",grade:"10",ch:"T10_C3",ls:"T10_C3_B6",
      rx:/he thuc luong|hệ thức lượng|dinh li sin|dinh li cosin|do chieu cao|đo chiều cao|do khoang cach.*bo song/i,
      title:"Ứng dụng định lí sin, côsin đo khoảng cách & chiều cao thực tế"},
    {key:"T10_C6_PARABOL_THUC_TIEN",grade:"10",ch:"T10_C6",ls:"T10_C6_B16",
      rx:/parabol|cong chao|cổng chào|ham so bac hai.*thuc te|quỹ đạo ném/i,
      title:"Ứng dụng đồ thị hàm số bậc hai (Parabol) trong thực tiễn"},
    {key:"T11_C1_DAO_DONG_LUONG_GIAC",grade:"11",ch:"T11_C1",ls:"T11_C1_B3",
      rx:/dao dong dieu hoa|dao động điều hòa|guong quay|bánh xe.*lượng giác|thuy trieu|thủy triều|ham so luong giac/i,
      title:"Mô hình hóa hiện tượng tuần hoàn bằng hàm số & phương trình lượng giác"},
    {key:"T11_C2_CSC_CSN_THUC_TE",grade:"11",ch:"T11_C2",ls:"T11_C2_B6",
      rx:/cap so cong|cấp số cộng|cap so nhan|cấp số nhân/i,
      title:"Ứng dụng cấp số cộng & cấp số nhân giải bài toán tăng trưởng thực tế"},
    {key:"T11_C6_MU_LOGARIT_TANG_TRUONG",grade:"11",ch:"T11_C6",ls:"T11_C6_B21",
      rx:/lai kep|lãi kép|tang truong dan so|phân rã|ban ra|decibel|độ pH|richter|logarit|lôgarit|ham so mu|hàm số mũ/i,
      title:"Bài toán lãi kép, tăng trưởng & suy giảm mũ – lôgarit"}
  ];

  function findChapterAndLessonMeta(grade, chapterId, lessonId){
    const tree=getCanonicalTree();
    const g=String(grade||"").trim();
    const chs=tree[g]||[];
    const chObj=chs.find(c=>c.id===chapterId)||null;
    let lsObj=null;
    if(chObj&&Array.isArray(chObj.lessons)){
      lsObj=chObj.lessons.find(l=>l.id===lessonId)||chObj.lessons[0]||null;
    }
    return{chObj,lsObj};
  }

  function otapClassifyPatternCurriculum(rawPat, opts){
    const p=rawPat&&typeof rawPat==="object"?{...rawPat}:{};
    const o=opts||{};
    const tree=getCanonicalTree();
    const allText=[
      p.canonicalTitle, p.title, p.subtopic_tag, p.sceneKey,
      Array.isArray(p.sceneKeys)?p.sceneKeys.join(" "):"",
      p.methodSummary, p.sampleStemLatex, p.exemplarStem
    ].filter(Boolean).join(" | ");

    let chHint=String(o.chapterId||p.chapterId||"").toUpperCase().trim();
    let lsHint=String(o.lessonId||p.lessonId||"").toUpperCase().trim();
    let gHint=String(o.grade||p.grade||"").trim();
    const mChGrade=chHint.match(/^T(10|11|12)_C(\d+)/);
    if(!gHint&&mChGrade)gHint=mChGrade[1];

    let bestRule=null, bestScore=0;
    CURRICULUM_CLASSIFIER_RULES.forEach(rule=>{
      if(rule.rx.test(allText)){
        let score=rule.w;
        if(gHint&&rule.grade===gHint)score+=1.5;
        if(score>bestScore){bestScore=score;bestRule=rule;}
      }
    });

    const isValidChapter=(g, cid)=>Array.isArray(tree[g])&&tree[g].some(c=>c.id===cid);
    const isValidLesson=(g, cid, lid)=>{
      const ch=(tree[g]||[]).find(c=>c.id===cid);
      return Boolean(ch&&Array.isArray(ch.lessons)&&ch.lessons.some(l=>l.id===lid));
    };

    let finalGrade=gHint;
    let finalCh=chHint;
    let finalLs=lsHint;

    if(o.forceManual&&finalGrade&&isValidChapter(finalGrade,finalCh)){
      if(!isValidLesson(finalGrade,finalCh,finalLs)){
        const meta=findChapterAndLessonMeta(finalGrade,finalCh,"");
        finalLs=meta.lsObj?meta.lsObj.id:"";
      }
    }else if(bestRule&&bestScore>=8){
      const chMismatch=!isValidChapter(finalGrade,finalCh)||(bestRule.ch!==finalCh);
      if(chMismatch){
        if(!o.explicitGrade||bestRule.grade===String(o.explicitGrade)||bestScore>=9){
          finalGrade=bestRule.grade;
          finalCh=bestRule.ch;
          finalLs=bestRule.ls;
        }
      }
    }

    if(!["10","11","12"].includes(finalGrade)){
      finalGrade=(o.explicitGrade&&["10","11","12"].includes(String(o.explicitGrade)))
        ?String(o.explicitGrade)
        :(bestRule?bestRule.grade:"12");
    }
    if(!isValidChapter(finalGrade,finalCh)){
      if(bestRule&&bestRule.grade===finalGrade){
        finalCh=bestRule.ch;
        finalLs=bestRule.ls;
      }else{
        finalCh=(tree[finalGrade]&&tree[finalGrade][0]&&tree[finalGrade][0].id)||`T${finalGrade}_C1`;
      }
    }
    if(!isValidLesson(finalGrade,finalCh,finalLs)){
      const mB=String(p.subtopic_tag||"").match(/\bB(\d{1,2})\b/i);
      const chObj=(tree[finalGrade]||[]).find(c=>c.id===finalCh);
      if(mB&&chObj&&Array.isArray(chObj.lessons)){
        const bNum=parseInt(mB[1],10);
        const foundLs=chObj.lessons.find(l=>l.n===bNum||l.id===`${finalCh}_B${bNum}`);
        if(foundLs)finalLs=foundLs.id;
      }
      if(!isValidLesson(finalGrade,finalCh,finalLs)&&bestRule&&bestRule.ch===finalCh){
        finalLs=bestRule.ls;
      }
      if(!isValidLesson(finalGrade,finalCh,finalLs)&&chObj&&Array.isArray(chObj.lessons)&&chObj.lessons.length){
        finalLs=chObj.lessons[0].id;
      }
    }

    const meta=findChapterAndLessonMeta(finalGrade,finalCh,finalLs);
    return{
      grade:finalGrade,
      chapterId:finalCh,
      lessonId:finalLs,
      chapterTitle:meta.chObj?meta.chObj.title:finalCh,
      lessonTitle:meta.lsObj?meta.lsObj.title:finalLs
    };
  }

  function cleanContextFromTitle(rawTitle){
    let t=String(rawTitle||"").trim();
    t=t.replace(/^Dạng\s+GV\s+chuẩn\s+hóa\s*\([^)]*\)\s*:\s*/i,"");
    t=t.replace(/\s*\((?:CLB|nhóm|lớp|học sinh|xe mô hình|trọng tâm|mẫu|\d+\s*(?:hộ|hs|học sinh|bóng|pin))[^)]*\)/gi,"").trim();
    if(t.length>110)t=t.slice(0,107).trim()+"...";
    return t||"Dạng toán đặc trưng";
  }

  function extractMathKeywords(str){
    const stop=new Set(["cua","trong","mot","hai","ba","cac","cho","tinh","tim","bai","toan","dang","theo","voi","khi","tai","tu","den","va","hay","hoac","la","co","duoc","tren","duoi","sau","truoc","nhu","hinh","ve","svg","level","chuan","hoa","gv","clb","hoc","sinh","ho","nha","xuong","den","xe","mo","pin","cam","bien","dien","nang","dap","san","khau","so","tay","ky","yeu","khoi","nghiep","chuong","lop","mau"]);
    const toks=stripVN(str).replace(/[^a-z0-9]+/g," ").trim().split(/\s+/).filter(w=>w.length>=2&&!stop.has(w)&&!/^\d+$/.test(w));
    return new Set(toks);
  }

  function jaccardSim(setA, setB){
    if(!setA.size||!setB.size)return 0;
    let inter=0;
    setA.forEach(w=>{if(setB.has(w))inter++;});
    const union=setA.size+setB.size-inter;
    return union>0?inter/union:0;
  }

  function otapExtractPatternArchetype(rawPat, curriculumInfo){
    const p=rawPat||{};
    const curr=curriculumInfo||otapClassifyPatternCurriculum(p);
    const combined=[p.canonicalTitle,p.title,p.subtopic_tag,p.sceneKey,p.methodSummary].filter(Boolean).join(" | ");
    for(let i=0;i<ARCHETYPE_TEMPLATES.length;i++){
      const tpl=ARCHETYPE_TEMPLATES[i];
      if(tpl.grade===curr.grade&&tpl.ch===curr.chapterId&&tpl.rx.test(combined)){
        return{
          archetypeKey:tpl.key,
          canonicalTitle:tpl.title,
          suggestedLessonId:tpl.ls||curr.lessonId
        };
      }
    }
    for(let i=0;i<ARCHETYPE_TEMPLATES.length;i++){
      const tpl=ARCHETYPE_TEMPLATES[i];
      if(tpl.rx.test(combined)&&(tpl.grade===curr.grade)){
        return{
          archetypeKey:tpl.key,
          canonicalTitle:tpl.title,
          suggestedLessonId:tpl.ls||curr.lessonId,
          overrideChapterId:tpl.ch
        };
      }
    }
    const cleanT=cleanContextFromTitle(p.canonicalTitle||p.title||p.subtopic_tag||"Dạng toán mới");
    const kws=[...extractMathKeywords(cleanT)].sort().slice(0,6).join("_").toUpperCase();
    const key=`${curr.chapterId}__${kws||"CUSTOM"}`;
    return{
      archetypeKey:key,
      canonicalTitle:cleanT,
      suggestedLessonId:curr.lessonId
    };
  }

  function normalizeSingleLearnedPattern(rawPat, opts){
    const p=rawPat&&typeof rawPat==="object"?{...rawPat}:{};
    const curr=otapClassifyPatternCurriculum(p, opts);
    const arch=otapExtractPatternArchetype(p, curr);
    let finalCh=curr.chapterId;
    let finalLs=curr.lessonId;
    if(arch.overrideChapterId&&!(opts&&opts.forceManual)){
      finalCh=arch.overrideChapterId;
      finalLs=arch.suggestedLessonId||finalLs;
    }else if(arch.suggestedLessonId&&!p.lessonId&&!(opts&&opts.forceManual)){
      finalLs=arch.suggestedLessonId;
    }
    const meta=findChapterAndLessonMeta(curr.grade, finalCh, finalLs);
    const sceneSet=new Set();
    if(p.sceneKey&&String(p.sceneKey).trim())sceneSet.add(String(p.sceneKey).trim());
    if(Array.isArray(p.sceneKeys)){
      p.sceneKeys.forEach(sk=>{if(sk&&String(sk).trim())sceneSet.add(String(sk).trim());});
    }
    const scenes=[...sceneSet];
    return{
      ...p,
      id:p.id||`PAT_${finalCh}_${Date.now().toString(36)}`,
      grade:curr.grade,
      chapterId:finalCh,
      lessonId:meta.lsObj?meta.lsObj.id:finalLs,
      chapterTitle:meta.chObj?meta.chObj.title:finalCh,
      lessonTitle:meta.lsObj?meta.lsObj.title:(finalLs||""),
      archetypeKey:arch.archetypeKey,
      canonicalTitle:arch.canonicalTitle,
      title:arch.canonicalTitle,
      sceneKey:scenes[0]||"",
      sceneKeys:scenes,
      mergedCount:Math.max(1,Number(p.mergedCount)||1),
      levelTier:typeof global.otapNormalizeExamLevelTier==="function"?global.otapNormalizeExamLevelTier(p.levelTier||"chuan"):(p.levelTier||"chuan")
    };
  }

  function isSameArchetype(normA, normB){
    if(!normA||!normB)return false;
    if(normA.grade!==normB.grade||normA.chapterId!==normB.chapterId)return false;
    if(normA.archetypeKey&&normB.archetypeKey&&normA.archetypeKey===normB.archetypeKey)return true;
    const kwA=extractMathKeywords((normA.canonicalTitle||normA.title)+" "+(normA.subtopic_tag||""));
    const kwB=extractMathKeywords((normB.canonicalTitle||normB.title)+" "+(normB.subtopic_tag||""));
    if(kwA.size>=3&&kwB.size>=3&&jaccardSim(kwA,kwB)>=0.62)return true;
    return false;
  }

  function mergePatternIntoExisting(existing, incoming){
    const sceneSet=new Set([...(existing.sceneKeys||[]),existing.sceneKey,...(incoming.sceneKeys||[]),incoming.sceneKey].filter(Boolean));
    const prevSceneCount=(existing.sceneKeys||[]).length||(existing.sceneKey?1:0);
    existing.sceneKeys=[...sceneSet];
    existing.sceneKey=existing.sceneKeys[0]||"";
    existing.mergedCount=(Number(existing.mergedCount)||1)+(Number(incoming.mergedCount)||1);
    if((!existing.methodSummary||existing.methodSummary.length<20)&&incoming.methodSummary){
      existing.methodSummary=incoming.methodSummary;
    }
    if((!existing.sampleStemLatex||existing.sampleStemLatex.length<20)&&incoming.sampleStemLatex){
      existing.sampleStemLatex=incoming.sampleStemLatex;
    }
    if((!existing.commonTraps||existing.commonTraps.length<10)&&incoming.commonTraps){
      existing.commonTraps=incoming.commonTraps;
    }
    existing.updatedAt=new Date().toLocaleDateString("vi-VN");
    return{addedNewSvg:existing.sceneKeys.length>prevSceneCount};
  }

  function otapUpsertLearnedPattern(mem, rawPat, opts){
    if(!mem||typeof mem!=="object")return{status:"invalid"};
    mem.learnedPatterns=Array.isArray(mem.learnedPatterns)?mem.learnedPatterns:[];
    const norm=normalizeSingleLearnedPattern(rawPat, opts);
    const idx=mem.learnedPatterns.findIndex(item=>{
      if(!item)return false;
      const exNorm=item.archetypeKey?item:normalizeSingleLearnedPattern(item);
      return isSameArchetype(exNorm, norm);
    });
    if(idx>=0){
      const existing=normalizeSingleLearnedPattern(mem.learnedPatterns[idx]);
      const mInfo=mergePatternIntoExisting(existing, norm);
      mem.learnedPatterns[idx]=existing;
      return{
        status:"duplicate_skipped",
        pattern:existing,
        addedNewSvg:mInfo.addedNewSvg,
        message:`Đã có dạng đặc trưng "${existing.canonicalTitle}" tại Toán ${existing.grade} (${existing.chapterId}) → KHÔNG tiếp nhận trùng dạng${mInfo.addedNewSvg?" (chỉ gom thêm hình SVG mới vào dạng sẵn có)":""}.`
      };
    }
    mem.learnedPatterns.push(norm);
    return{
      status:"added",
      pattern:norm,
      message:`Đã bổ sung dạng toán mới "${norm.canonicalTitle}" vào Toán ${norm.grade} → ${norm.chapterId}${norm.lessonId?" → "+norm.lessonId:""}.`
    };
  }

  function otapAuditAndConsolidateLearnedPatterns(options){
    const o=options||{};
    const mem=o.mem||(typeof global.otapLoadSelfLearnMemory==="function"?global.otapLoadSelfLearnMemory():{acceptedRules:[],errorRules:[],learnedPatterns:[]});
    const rawList=Array.isArray(mem.learnedPatterns)?mem.learnedPatterns:[];
    const beforeCount=rawList.length;
    let fixedCurriculumCount=0;
    let mergedDupCount=0;
    const consolidated=[];

    rawList.forEach(raw=>{
      if(!raw||typeof raw!=="object")return;
      const oldG=String(raw.grade||"").trim();
      const oldCh=String(raw.chapterId||"").toUpperCase().trim();
      const oldLs=String(raw.lessonId||"").toUpperCase().trim();
      const norm=normalizeSingleLearnedPattern(raw);
      if(norm.grade!==oldG||norm.chapterId!==oldCh||norm.lessonId!==oldLs){
        fixedCurriculumCount++;
      }
      const matchIdx=consolidated.findIndex(ex=>isSameArchetype(ex, norm));
      if(matchIdx>=0){
        mergePatternIntoExisting(consolidated[matchIdx], norm);
        mergedDupCount++;
      }else{
        consolidated.push(norm);
      }
    });

    const chNum=s=>{const m=String(s||"").match(/_C(\d+)/i);return m?parseInt(m[1],10):99;};
    const lsNum=s=>{const m=String(s||"").match(/_B(\d+)/i);return m?parseInt(m[1],10):99;};
    consolidated.sort((a,b)=>{
      const dg=(parseInt(a.grade,10)||99)-(parseInt(b.grade,10)||99);
      if(dg!==0)return dg;
      const dc=chNum(a.chapterId)-chNum(b.chapterId);
      if(dc!==0)return dc;
      const dl=lsNum(a.lessonId)-lsNum(b.lessonId);
      if(dl!==0)return dl;
      return String(a.canonicalTitle||"").localeCompare(String(b.canonicalTitle||""),"vi");
    });

    mem.learnedPatterns=consolidated;
    if(!o.skipSave&&typeof global.otapSaveSelfLearnMemory==="function"){
      global.otapSaveSelfLearnMemory(mem);
    }
    if(typeof global.otapInjectLearnedPatternsIntoTaxonomy==="function"){
      global.otapInjectLearnedPatternsIntoTaxonomy(consolidated);
    }
    const res={beforeCount,afterCount:consolidated.length,fixedCurriculumCount,mergedDupCount,patterns:consolidated};
    if(!o.silent&&typeof global.renderAiSelfLearnRulesModalBody==="function"){
      global.renderAiSelfLearnRulesModalBody();
      const lcEl=document.getElementById("eam-learned-cnt");
      if(lcEl&&typeof global.otapGetSelfLearnRuleCount==="function")lcEl.innerText=String(global.otapGetSelfLearnRuleCount());
      alert(`🧹 Hoàn tất Rà soát & Gom gọn Bộ nhớ AI tự học!\n• Tổng mục trước khi rà soát: ${beforeCount}\n• Đã chuẩn hóa lại Khối / Chương / Bài: ${fixedCurriculumCount} mục\n• Đã gom gọn trùng dạng: ${mergedDupCount} mục trùng\n• Còn lại: ${consolidated.length} dạng đặc trưng chung (phân rõ Toán 10 – 11 – 12).`);
    }
    return res;
  }

  /* --------------------------------------------------------------------------
   * 2. GIAO DIỆN QUY TẮC AI TỰ HỌC PHÂN TẦNG KHỐI → CHƯƠNG → BÀI (DỄ NHÌN)
   * -------------------------------------------------------------------------- */
  global._aslmUiState=global._aslmUiState||{gradeFilter:"ALL",search:"",editingIdx:-1};

  function escHtml(s){
    return typeof global.otapEscapeHtmlAttr==="function"
      ?global.otapEscapeHtmlAttr(s)
      :String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  }

  function otapRenderSelfLearnModalV42(){
    const box=document.getElementById("aslm-body");
    if(!box||typeof global.otapLoadSelfLearnMemory!=="function")return;
    const mem=global.otapLoadSelfLearnMemory();
    const rawPats=Array.isArray(mem.learnedPatterns)?mem.learnedPatterns:[];
    const pats=rawPats.map((p,origIdx)=>({norm:normalizeSingleLearnedPattern(p),origIdx,raw:p}));

    const st=global._aslmUiState;
    const cntByG={"10":0,"11":0,"12":0};
    pats.forEach(item=>{if(cntByG[item.norm.grade]!==undefined)cntByG[item.norm.grade]++;});

    const qSearch=stripVN(st.search||"").trim();
    const filtered=pats.filter(item=>{
      if(st.gradeFilter!=="ALL"&&item.norm.grade!==st.gradeFilter)return false;
      if(qSearch){
        const hay=stripVN([item.norm.canonicalTitle,item.norm.chapterId,item.norm.chapterTitle,item.norm.lessonId,item.norm.lessonTitle,(item.norm.sceneKeys||[]).join(" ")].join(" "));
        if(!hay.includes(qSearch))return false;
      }
      return true;
    });

    const byGrade={"10":{},"11":{},"12":{}};
    filtered.forEach(item=>{
      const g=item.norm.grade||"12";
      if(!byGrade[g])byGrade[g]={};
      const ch=item.norm.chapterId||`T${g}_C1`;
      if(!byGrade[g][ch])byGrade[g][ch]={chId:ch,chTitle:item.norm.chapterTitle||ch,items:[]};
      byGrade[g][ch].items.push(item);
    });

    const tree=getCanonicalTree();
    const lvShort=lt=>typeof global.otapGetLevelTierMeta==="function"?global.otapGetLevelTierMeta(lt).short:"Level 2";

    const buildInlineEditor=(item)=>{
      const gNow=item.norm.grade||"12";
      const chs=tree[gNow]||[];
      const chObj=chs.find(c=>c.id===item.norm.chapterId)||chs[0];
      const lss=(chObj&&chObj.lessons)||[];
      return `<div class="aslm-edit-inline" id="aslm-edit-row-${item.origIdx}">
        <div style="font-weight:700;color:#1e3a8a;font-size:0.78rem;margin-bottom:5px;">✏️ Điều chỉnh Khối / Chương / Bài / Tên dạng đặc trưng:</div>
        <div style="display:grid;grid-template-columns:100px 1fr 1fr;gap:6px;margin-bottom:6px;">
          <select id="aslm-ed-g-${item.origIdx}" onchange="otapAslmEditGradeChanged(${item.origIdx})" style="font-size:0.78rem;padding:4px 6px;">
            <option value="10" ${gNow==="10"?"selected":""}>Toán 10</option>
            <option value="11" ${gNow==="11"?"selected":""}>Toán 11</option>
            <option value="12" ${gNow==="12"?"selected":""}>Toán 12</option>
          </select>
          <select id="aslm-ed-ch-${item.origIdx}" onchange="otapAslmEditChapterChanged(${item.origIdx})" style="font-size:0.78rem;padding:4px 6px;">
            ${chs.map(c=>`<option value="${escHtml(c.id)}" ${c.id===item.norm.chapterId?"selected":""}>${escHtml(c.id)} – ${escHtml(c.title)}</option>`).join("")}
          </select>
          <select id="aslm-ed-ls-${item.origIdx}" style="font-size:0.78rem;padding:4px 6px;">
            ${lss.map(l=>`<option value="${escHtml(l.id)}" ${l.id===item.norm.lessonId?"selected":""}>${escHtml(l.title)}</option>`).join("")}
          </select>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          <input type="text" id="aslm-ed-title-${item.origIdx}" value="${escHtml(item.norm.canonicalTitle)}" style="flex:1;font-size:0.79rem;padding:4px 8px;" placeholder="Tên dạng đặc trưng chung...">
          <button type="button" class="btn btn-success btn-sm" style="padding:4px 10px;font-size:0.76rem;" onclick="otapAslmSavePatternEdit(${item.origIdx})">💾 Lưu</button>
          <button type="button" class="btn btn-outline btn-sm" style="padding:4px 8px;font-size:0.76rem;" onclick="otapAslmToggleEdit(-1)">Hủy</button>
        </div>
      </div>`;
    };

    const gradeColors={"10":"#0369a1","11":"#7c3aed","12":"#1e3a8a"};
    const gradeBgs={"10":"#e0f2fe","11":"#f3e8ff","12":"#dbeafe"};
    let groupedHtml="";
    ["10","11","12"].forEach(g=>{
      const chMap=byGrade[g]||{};
      const chKeys=Object.keys(chMap).sort((a,b)=>{
        const na=parseInt((a.match(/_C(\d+)/)||[])[1]||"99",10);
        const nb=parseInt((b.match(/_C(\d+)/)||[])[1]||"99",10);
        return na-nb;
      });
      if(!chKeys.length)return;
      const gTotal=chKeys.reduce((acc,k)=>acc+chMap[k].items.length,0);
      groupedHtml+=`<div class="aslm-grade-block">
        <div class="aslm-grade-hdr" style="background:${gradeBgs[g]};color:${gradeColors[g]};">
          <span>📚 TOÁN ${g}</span>
          <span class="aslm-count-pill" style="background:${gradeColors[g]};color:#fff;">${gTotal} dạng đặc trưng • ${chKeys.length} chương</span>
        </div>
        ${chKeys.map(ck=>{
          const grp=chMap[ck];
          return `<details class="aslm-ch-group" open>
            <summary class="aslm-ch-sum">
              <span><b>${escHtml(grp.chId)}</b> — ${escHtml(grp.chTitle)}</span>
              <span class="aslm-ch-cnt">${grp.items.length} dạng</span>
            </summary>
            <div class="aslm-ch-list">
              ${grp.items.map(item=>{
                const n=item.norm;
                const svgs=(n.sceneKeys||[]).filter(Boolean);
                const svgChips=svgs.length
                  ?svgs.map(sk=>`<span class="aslm-svg-chip">SVG: ${escHtml(sk)}</span>`).join("")
                  :"";
                const mergedBadge=n.mergedCount>1?`<span class="aslm-merged-chip" title="Đã gom từ ${n.mergedCount} bài cùng dạng">🔗 Đã gom ×${n.mergedCount}</span>`:"";
                const lsChip=n.lessonTitle?`<span class="aslm-ls-chip">${escHtml(n.lessonTitle)}</span>`:"";
                const isEditing=st.editingIdx===item.origIdx;
                return `<div class="aslm-pat-card">
                  <div class="aslm-pat-main">
                    <div class="aslm-pat-title">${escHtml(n.canonicalTitle)}</div>
                    <div class="aslm-pat-meta">
                      ${lsChip}
                      <span class="aslm-lv-chip">${escHtml(lvShort(n.levelTier))}</span>
                      ${mergedBadge}
                      ${svgChips}
                    </div>
                  </div>
                  <div class="aslm-pat-actions">
                    <button type="button" class="btn btn-outline btn-sm" style="padding:2px 7px;font-size:0.73rem;" title="Đổi Khối / Chương / Bài" onclick="otapAslmToggleEdit(${isEditing?-1:item.origIdx})">✏️</button>
                    <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:0.74rem;color:#dc2626;" title="Xóa dạng này" onclick="otapDeleteSelfLearnRule('pattern',${item.origIdx})">✖</button>
                  </div>
                </div>${isEditing?buildInlineEditor(item):""}`;
              }).join("")}
            </div>
          </details>`;
        }).join("")}
      </div>`;
    });

    if(!groupedHtml){
      groupedHtml=`<div style="font-size:0.82rem;color:#64748b;padding:12px;text-align:center;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;">Không có dạng toán nào khớp bộ lọc hiện tại${st.gradeFilter!=="ALL"?" (Toán "+st.gradeFilter+")":""}. Bấm <b>🖼️ Học dạng toán & hình từ ảnh</b> để bổ sung dạng mới.</div>`;
    }

    const toolbarHtml=`<div class="aslm-toolbar">
      <div class="aslm-tabs">
        <button type="button" class="aslm-tab ${st.gradeFilter==="ALL"?"active":""}" onclick="otapAslmSetGradeFilter('ALL')">Tất cả (${pats.length})</button>
        <button type="button" class="aslm-tab ${st.gradeFilter==="10"?"active":""}" onclick="otapAslmSetGradeFilter('10')">Toán 10 (${cntByG["10"]})</button>
        <button type="button" class="aslm-tab ${st.gradeFilter==="11"?"active":""}" onclick="otapAslmSetGradeFilter('11')">Toán 11 (${cntByG["11"]})</button>
        <button type="button" class="aslm-tab ${st.gradeFilter==="12"?"active":""}" onclick="otapAslmSetGradeFilter('12')">Toán 12 (${cntByG["12"]})</button>
      </div>
      <div class="aslm-tools-row">
        <input type="text" id="aslm-search-inp" value="${escHtml(st.search||"")}" placeholder="🔍 Lọc nhanh dạng toán, chương, bài, SVG..." oninput="otapAslmSetSearch(this.value)" style="flex:1;min-width:180px;font-size:0.8rem;padding:5px 9px;border:1px solid #cbd5e1;border-radius:7px;">
        <button type="button" class="btn btn-sm" style="background:#0284c7;color:#fff;white-space:nowrap;" onclick="otapAuditAndConsolidateLearnedPatterns({silent:false})">🧹 Rà soát &amp; Gom gọn dạng trùng</button>
      </div>
    </div>`;

    const accHtml=(mem.acceptedRules||[]).length>0
      ?(mem.acceptedRules||[]).map((r,i)=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 8px;border:1px solid #bbf7d0;background:#f0fdf4;border-radius:7px;margin-bottom:4px;font-size:0.8rem;"><span><b>✅ ${r.generalize?"[Tổng quát] ":"[Câu đã duyệt] "}</b>${escHtml(r.label||r.directive||"")} <small style="color:#64748b;">(${escHtml(r.createdAt||"")})</small></span><button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:0.74rem;" onclick="otapDeleteSelfLearnRule('accepted',${i})">✖</button></div>`).join("")
      :`<div style="font-size:0.8rem;color:#64748b;padding:6px;">Chưa có quy tắc nào từ nút ✅ Chấp nhận của giáo viên.</div>`;
    const errHtml=(mem.errorRules||[]).length>0
      ?(mem.errorRules||[]).map((r,i)=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 8px;border:1px solid #fde68a;background:#fffbeb;border-radius:7px;margin-bottom:4px;font-size:0.8rem;"><span><b>🛡️ [×${r.count||1}]</b> ${escHtml(r.directive||"")}</span><button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:0.74rem;" onclick="otapDeleteSelfLearnRule('error',${i})">✖</button></div>`).join("")
      :`<div style="font-size:0.8rem;color:#64748b;padding:6px;">AI sẽ tự động rút kinh nghiệm khi phát hiện lỗi.</div>`;
    const patchHtml=(mem.runtimePatches||[]).length>0
      ?(mem.runtimePatches||[]).map((rp,i)=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 8px;border:1px solid #bfdbfe;background:#eff6ff;border-radius:7px;margin-bottom:4px;font-size:0.8rem;"><span><b>🛠️ [Bản vá nóng]</b> ${escHtml(rp.summary||rp.id)} <small style="color:#64748b;">(${escHtml(rp.createdAt||"")})</small></span><button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:0.74rem;" onclick="otapDeleteSelfLearnRule('patch',${i})">✖</button></div>`).join("")
      :`<div style="font-size:0.8rem;color:#64748b;padding:6px;">Chưa có bản vá runtime bổ sung.</div>`;

    box.innerHTML=`
      <div style="font-weight:800;color:#5b21b6;font-size:0.88rem;margin-bottom:6px;">1. Kho Dạng toán đặc trưng &amp; Hình vẽ SVG đã học (phân theo Khối → Chương → Bài):</div>
      ${toolbarHtml}
      <div class="aslm-grouped-wrap">${groupedHtml}</div>
      <details class="aslm-sec-details" style="margin-top:10px;">
        <summary style="font-weight:800;color:#065f46;font-size:0.84rem;cursor:pointer;padding:6px 8px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:7px;">2. Quy tắc giáo viên đã chấp nhận (${(mem.acceptedRules||[]).length})</summary>
        <div style="padding-top:6px;">${accHtml}</div>
      </details>
      <details class="aslm-sec-details" style="margin-top:7px;">
        <summary style="font-weight:800;color:#92400e;font-size:0.84rem;cursor:pointer;padding:6px 8px;background:#fffbeb;border:1px solid #fde68a;border-radius:7px;">3. Ràng buộc chống tái lỗi AI tự học (${(mem.errorRules||[]).length})</summary>
        <div style="padding-top:6px;">${errHtml}</div>
      </details>
      <details class="aslm-sec-details" style="margin-top:7px;">
        <summary style="font-weight:800;color:#1e3a8a;font-size:0.84rem;cursor:pointer;padding:6px 8px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:7px;">4. Bản vá tự động đã áp dụng (${(mem.runtimePatches||[]).length})</summary>
        <div style="padding-top:6px;">${patchHtml}</div>
      </details>
    `;
  }

  function otapAslmSetGradeFilter(g){global._aslmUiState.gradeFilter=g;global._aslmUiState.editingIdx=-1;otapRenderSelfLearnModalV42();}
  function otapAslmSetSearch(val){
    global._aslmUiState.search=String(val||"");
    otapRenderSelfLearnModalV42();
    const inp=document.getElementById("aslm-search-inp");
    if(inp){inp.focus();inp.setSelectionRange(inp.value.length,inp.value.length);}
  }
  function otapAslmToggleEdit(idx){global._aslmUiState.editingIdx=idx;otapRenderSelfLearnModalV42();}
  function otapAslmEditGradeChanged(idx){
    const g=document.getElementById("aslm-ed-g-"+idx)?.value||"12";
    const chSel=document.getElementById("aslm-ed-ch-"+idx);
    const tree=getCanonicalTree();
    const chs=tree[g]||[];
    if(chSel){
      chSel.innerHTML=chs.map(c=>`<option value="${escHtml(c.id)}">${escHtml(c.id)} – ${escHtml(c.title)}</option>`).join("");
    }
    otapAslmEditChapterChanged(idx);
  }
  function otapAslmEditChapterChanged(idx){
    const g=document.getElementById("aslm-ed-g-"+idx)?.value||"12";
    const chId=document.getElementById("aslm-ed-ch-"+idx)?.value||"";
    const lsSel=document.getElementById("aslm-ed-ls-"+idx);
    const tree=getCanonicalTree();
    const chObj=(tree[g]||[]).find(c=>c.id===chId);
    const lss=(chObj&&chObj.lessons)||[];
    if(lsSel){
      lsSel.innerHTML=lss.map(l=>`<option value="${escHtml(l.id)}">${escHtml(l.title)}</option>`).join("");
    }
  }
  function otapAslmSavePatternEdit(idx){
    const mem=global.otapLoadSelfLearnMemory();
    if(!mem||!Array.isArray(mem.learnedPatterns)||!mem.learnedPatterns[idx])return;
    const g=document.getElementById("aslm-ed-g-"+idx)?.value||"12";
    const ch=document.getElementById("aslm-ed-ch-"+idx)?.value||`T${g}_C1`;
    const ls=document.getElementById("aslm-ed-ls-"+idx)?.value||"";
    const title=(document.getElementById("aslm-ed-title-"+idx)?.value||"").trim();
    const updated=normalizeSingleLearnedPattern({
      ...mem.learnedPatterns[idx],
      grade:g,chapterId:ch,lessonId:ls,
      canonicalTitle:title||mem.learnedPatterns[idx].canonicalTitle,
      title:title||mem.learnedPatterns[idx].title
    },{grade:g,chapterId:ch,lessonId:ls,forceManual:true});
    if(title){updated.canonicalTitle=title;updated.title=title;}
    mem.learnedPatterns[idx]=updated;
    global.otapSaveSelfLearnMemory(mem);
    if(typeof global.otapInjectLearnedPatternsIntoTaxonomy==="function")global.otapInjectLearnedPatternsIntoTaxonomy([updated]);
    global._aslmUiState.editingIdx=-1;
    otapRenderSelfLearnModalV42();
  }

  function populateAiVisionLessonSelect(){
    const g=document.getElementById("avl-grade")?.value||"12";
    const chId=document.getElementById("avl-chapter")?.value||"ALL";
    const lsSel=document.getElementById("avl-lesson");
    if(!lsSel)return;
    const tree=getCanonicalTree();
    const chObj=(tree[g]||[]).find(c=>c.id===chId);
    const lss=(chObj&&chObj.lessons)||[];
    if(!chObj||chId==="ALL"){
      lsSel.innerHTML=`<option value="AUTO">✨ Tự động nhận diện đúng Bài</option>`;
    }else{
      lsSel.innerHTML=`<option value="AUTO">✨ Tự động nhận diện trong ${escHtml(chObj.id)}</option>`+lss.map(l=>`<option value="${escHtml(l.id)}">${escHtml(l.title)}</option>`).join("");
    }
  }

  /* --------------------------------------------------------------------------
   * 3. BỘ KIỂM ĐỊNH TOÁN HỌC CHẶT CHẼ 5 TẦNG (CHỐNG LỆCH BBT, SAI LÀM TRÒN, TỰ MÂU THUẪN)
   * -------------------------------------------------------------------------- */
  function stripHtmlClean(s){
    return String(s||"")
      .replace(/<svg\b[\s\S]*?<\/svg>/gi," ")
      .replace(/<br\s*\/?>/gi,"\n")
      .replace(/<\/div>|<\/p>|<\/li>/gi,"\n")
      .replace(/<[^>]+>/g," ")
      .replace(/&minus;|−|–/g,"-")
      .replace(/&infin;/gi,"∞")
      .replace(/&nbsp;/gi," ")
      .replace(/\$/g,"")
      .replace(/[ \t]+/g," ")
      .trim();
  }

  function parseMathNumber(tok){
    let s=String(tok||"").replace(/&minus;|−|–/g,"-").replace(/\s+/g,"").replace(/,/g,".");
    if(/^-?∞$|^-?\\infty$/i.test(s))return s.startsWith("-")?-Infinity:Infinity;
    if(/^\+?∞$|^\+?\\infty$/i.test(s))return Infinity;
    const mFrac=s.match(/^([+-]?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
    if(mFrac){const d=parseFloat(mFrac[2]);return d!==0?parseFloat(mFrac[1])/d:NaN;}
    const mLatexFrac=s.match(/^([+-]?)\\?[dt]?frac\{([+-]?\d+(?:\.\d+)?)\}\{(\d+(?:\.\d+)?)\}$/);
    if(mLatexFrac){const sg=mLatexFrac[1]==="-"?-1:1;const d=parseFloat(mLatexFrac[3]);return d!==0?sg*parseFloat(mLatexFrac[2])/d:NaN;}
    const v=parseFloat(s);
    return isNaN(v)?NaN:v;
  }

  function parseVariationTableFromQuestion(q){
    const sources=[
      String((q&&q._rawSource&&q._rawSource.q)||""),
      String((q&&q.q)||"")
    ].join("\n");

    const mDiag=sources.match(/\[DIAGRAM\s*:\s*(\{[\s\S]*?"diagramType"\s*:\s*"variation"[\s\S]*?\})\s*\]/i);
    if(mDiag){
      try{
        const spec=JSON.parse(mDiag[1]);
        const rawX=Array.isArray(spec.x)?spec.x:[];
        const rawYp=Array.isArray(spec.yp)?spec.yp:[];
        const xNodes=rawX.map(v=>String(v??"").trim()).filter(v=>v&&v!=="+"&&v!=="-");
        const n=xNodes.length;
        if(n>=2){
          const isBar=s=>/^(?:\|\||‖|\/\/|kxd|không\s*xđ|undef|none)$/i.test(String(s||"").trim());
          const hasOuter=rawYp.length>=(2*n-1)&&(String(rawYp[0]||"").trim()===""||isBar(rawYp[0]));
          const segSigns=[];
          const ptMks=[];
          for(let i=0;i<n;i++){
            const isInf=/∞|infty/i.test(xNodes[i]);
            let mk="";
            if(!isInf&&i>0&&i<n-1){
              const rm=String(rawYp[hasOuter?2*i:2*i-1]??"0").trim();
              mk=isBar(rm)?"||":(rm||"0");
            }
            ptMks.push(mk);
            if(i<n-1){
              const sr=String(rawYp[hasOuter?2*i+1:2*i]??"").trim();
              segSigns.push(sr.includes("+")?"+":((sr.includes("-")||sr.includes("−"))?"-":""));
            }
          }
          if(segSigns.every(s=>s==="+"||s==="-")){
            return{xNodes,xVals:xNodes.map(parseMathNumber),segSigns,ptMks,source:"diagram_json"};
          }
        }
      }catch(_){}
    }

    const mData=sources.match(/data-bbt-spec="([^"]+)"/i);
    if(mData){
      try{
        const spec=JSON.parse(mData[1].replace(/&quot;/g,'"').replace(/&amp;/g,"&"));
        if(Array.isArray(spec.x)&&Array.isArray(spec.yp)&&spec.x.length>=2&&spec.yp.length===spec.x.length-1){
          return{xNodes:spec.x,xVals:spec.x.map(parseMathNumber),segSigns:spec.yp,ptMks:spec.mk||[],source:"svg_data_attr"};
        }
      }catch(_){}
    }

    const mSvg=sources.match(/<svg\b[^>]*(?:Bảng biến thiên|variation)[^>]*>[\s\S]*?<\/svg>/i);
    if(mSvg){
      const svg=mSvg[0];
      const textItems=[];
      const rxTxt=/<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
      let tm;
      while((tm=rxTxt.exec(svg))!==null){
        const attrs=tm[1];
        const mx=attrs.match(/\bx="([^"]+)"/i);
        const my=attrs.match(/\by="([^"]+)"/i);
        const txt=tm[2].replace(/<[^>]+>/g,"").replace(/&minus;|−|–/g,"-").replace(/&infin;/gi,"∞").trim();
        if(mx&&my&&txt){
          textItems.push({x:parseFloat(mx[1]),y:parseFloat(my[1]),txt});
        }
      }
      const xRow=textItems.filter(t=>t.x>105&&t.y>=18&&t.y<=60).sort((a,b)=>a.x-b.x);
      const ypRow=textItems.filter(t=>t.x>105&&t.y>=68&&t.y<=114).sort((a,b)=>a.x-b.x);
      if(xRow.length>=2&&ypRow.length>=1){
        const xNodes=xRow.map(t=>t.txt);
        const xVals=xNodes.map(parseMathNumber);
        const segSigns=[];
        for(let i=0;i<xRow.length-1;i++){
          const xL=xRow[i].x, xR=xRow[i+1].x;
          const midSign=ypRow.find(t=>t.x>xL+8&&t.x<xR-8&&(t.txt==="+"||t.txt==="-"));
          segSigns.push(midSign?midSign.txt:"");
        }
        if(segSigns.length===xNodes.length-1&&segSigns.every(s=>s==="+"||s==="-")){
          return{xNodes,xVals,segSigns,ptMks:[],source:"svg_coords"};
        }
      }
    }
    return null;
  }

  function parseIntervalFromText(txt){
    const s=String(txt||"").replace(/&minus;|−|–/g,"-").replace(/&infin;|\\infty/gi,"∞").replace(/\\left|\\right/g,"");
    const m=s.match(/[\(\[]\s*(-?\s*(?:∞|\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?))\s*[;,]\s*(\+?\s*(?:∞|-?\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?))\s*[\)\]]/);
    if(!m)return null;
    const a=parseMathNumber(m[1].replace(/\s+/g,""));
    const b=parseMathNumber(m[2].replace(/\s+/g,""));
    if(isNaN(a)||isNaN(b)||a>=b)return null;
    return{a,b,raw:`(${m[1].trim()}; ${m[2].trim()})`};
  }

  function evaluateMonotonicityOnInterval(bbt, interval, wantDir){
    if(!bbt||!interval||!Array.isArray(bbt.xVals))return null;
    const xs=bbt.xVals, sg=bbt.segSigns, mks=bbt.ptMks||[];
    if(xs.some(v=>isNaN(v)))return null;
    let covered=false;
    for(let i=0;i<sg.length;i++){
      const sL=xs[i], sR=xs[i+1];
      const ovL=Math.max(interval.a, sL);
      const ovR=Math.min(interval.b, sR);
      if(ovR>ovL+1e-9){
        covered=true;
        if(sg[i]!==wantDir)return false;
        if(i<sg.length-1&&sR>interval.a+1e-9&&sR<interval.b-1e-9&&mks[i+1]==="||"){
          return false;
        }
      }
    }
    return covered?true:null;
  }

  function auditVariationTableAlignment(q){
    const errs=[];
    const bbt=parseVariationTableFromQuestion(q);
    if(!bbt)return errs;
    const qPlain=stripHtmlClean((q._rawSource&&q._rawSource.q)||q.q||"");
    const solPlain=stripHtmlClean((q._rawSource&&q._rawSource.solution)||q.solution||"");

    if(q.type==="mcq"&&Array.isArray(q.options)&&q.options.length===4&&/(đơn điệu|đồng biến|nghịch biến|khẳng định nào.*đúng|mệnh đề nào.*đúng)/i.test(qPlain)){
      const askFalse=/(khẳng định nào.*sai|mệnh đề nào.*sai|phát biểu nào.*sai)/i.test(qPlain);
      const evals=q.options.map(opt=>{
        const op=stripHtmlClean(opt);
        const isInc=/đồng\s*biến/i.test(op);
        const isDec=/nghịch\s*biến/i.test(op);
        if(isInc===isDec)return null;
        const iv=parseIntervalFromText(op);
        if(!iv)return null;
        if(/\bvà\b/i.test(op)&&(op.match(/[\(\[][^)\]]+[\)\]]/g)||[]).length>=2)return null;
        const truth=evaluateMonotonicityOnInterval(bbt, iv, isInc?"+":"-");
        return{truth,isInc,iv,op};
      });

      const ansIdx=typeof q.answer==="number"?q.answer:-1;
      if(ansIdx>=0&&ansIdx<4&&evals[ansIdx]!==null&&evals[ansIdx].truth!==null){
        const expectedVal=askFalse?false:true;
        if(evals[ansIdx].truth!==expectedVal){
          const trueAlts=evals.map((ev,i)=>ev&&ev.truth===expectedVal?"ABCD"[i]:null).filter(Boolean);
          errs.push(`LỖI NGHIÊM TRỌNG BBT ↔ ĐÁP ÁN: Đáp án lưu là ${"ABCD"[ansIdx]} ("${evals[ansIdx].op.slice(0,55)}") nhưng Bảng biến thiên cho dấu f'(x) ngược lại trên ${evals[ansIdx].iv.raw}${trueAlts.length?` (phương án đúng theo BBT là ${trueAlts.join("/")})`:""}`);
        }
      }
      if(evals.every(ev=>ev!==null&&ev.truth!==null)){
        const expectedVal=askFalse?false:true;
        const matched=evals.map((ev,i)=>ev.truth===expectedVal?"ABCD"[i]:null).filter(Boolean);
        if(matched.length===0){
          errs.push("LỖI BBT: Không có phương án nào trong A/B/C/D khớp với dấu f'(x) trên Bảng biến thiên");
        }else if(matched.length>1){
          errs.push(`LỖI BBT: Có tới ${matched.length} phương án (${matched.join(", ")}) cùng thỏa mãn Bảng biến thiên`);
        }
      }
    }

    if(solPlain){
      const rx1=/trên\s*(?:các\s*)?khoảng\s*([\(\[][^)\]]+[\)\]])[^.\n]{0,45}?(?:(?:y'|f'\(x\)|đạo hàm)\s*([<>])\s*0|(đồng\s*biến|nghịch\s*biến))/gi;
      const rx2=/(đồng\s*biến|nghịch\s*biến)\s*trên\s*(?:các\s*)?khoảng\s*([\(\[][^)\]]+[\)\]])/gi;
      const checks=[];
      let m;
      while((m=rx1.exec(solPlain))!==null){
        const iv=parseIntervalFromText(m[1]);
        const dir=m[2]?(m[2]===">"?"+":"-"):(/đồng/i.test(m[3])?"+":"-");
        if(iv)checks.push({iv,dir,snippet:m[0].slice(0,60)});
      }
      while((m=rx2.exec(solPlain))!==null){
        const iv=parseIntervalFromText(m[2]);
        const dir=/đồng/i.test(m[1])?"+":"-";
        if(iv)checks.push({iv,dir,snippet:m[0].slice(0,60)});
      }
      for(let ci=0;ci<checks.length;ci++){
        const c=checks[ci];
        const ok=evaluateMonotonicityOnInterval(bbt, c.iv, c.dir);
        if(ok===false){
          errs.push(`LỖI NGHIÊM TRỌNG BBT ↔ LỜI GIẢI: Lời giải viết "${c.snippet}" nhưng trên Bảng biến thiên dấu f'(x) ngược lại trên ${c.iv.raw}`);
          break;
        }
      }
    }
    return errs;
  }

  function auditSelfContradictionAndMetaExcuse(q){
    const errs=[];
    const solPlain=stripHtmlClean((q._rawSource&&q._rawSource.solution)||q.solution||"");
    if(!solPlain)return errs;
    const patterns=[
      /hoặc\s+tính\s+theo\s+dữ\s+liệu\s+chuẩn/i,
      /để\s+kết\s+quả\s+đúng\s+với\s+yêu\s+cầu\s+bài\s+toán\s+là/i,
      /nếu\s+chọn\s+(?:lực|số\s*liệu|giá\s*trị)\s+(?:nhỏ|lớn)\s+hơn/i,
      /hiệu\s+chỉnh\s+(?:lại\s+)?(?:số\s*liệu|đề\s*bài|đáp\s*án)/i,
      /lệch\s+(?:nhẹ|chút)?\s*so\s+với\s+đáp\s*án/i,
      /theo\s+đáp\s*án\s+(?:của\s+đề|chuẩn\s+đã\s+chốt)\s+là/i,
      /tạm\s+(?:lấy|chọn)\s+đáp\s*án/i,
      /\(\s*hoặc\s+(?:làm\s+tròn\s+)?(?:thành|là)\s*-?\d+/i
    ];
    for(let i=0;i<patterns.length;i++){
      const m=solPlain.match(patterns[i]);
      if(m){
        errs.push(`LỖI NGHIÊM TRỌNG LỜI GIẢI TỰ MÂU THUẪN: Chứa chú thích ép đáp án ("${m[0]}")`);
        break;
      }
    }
    return errs;
  }

  function detectRoundingDigits(text){
    const s=stripVN(text);
    if(/lam tron.*hang don vi|lam tron den so nguyen|lam tron thanh so nguyen|lam tron den hang don vi/.test(s))return 0;
    if(/lam tron.*phan muoi|chu so thap phan thu nhat|1 chu so thap phan|hang phan chuc/.test(s))return 1;
    if(/lam tron.*phan tram|chu so thap phan thu hai|2 chu so thap phan/.test(s))return 2;
    if(/lam tron.*phan nghin|chu so thap phan thu ba|3 chu so thap phan/.test(s))return 3;
    return null;
  }

  function roundHalfUp(val, digits){
    const factor=Math.pow(10, digits||0);
    return (val>=0?Math.floor(val*factor+0.5+1e-12):Math.ceil(val*factor-0.5-1e-12))/factor;
  }

  function auditShortAnswerRoundingAndFormula(q){
    const errs=[];
    if(!q||q.type!=="short")return errs;
    const qPlain=stripHtmlClean((q._rawSource&&q._rawSource.q)||q.q||"");
    const solPlain=stripHtmlClean((q._rawSource&&q._rawSource.solution)||q.solution||"");
    const ansClean=String(q.answer??"").replace(/<[^>]+>/g,"").replace(/\$/g,"").replace(/\s+/g,"").trim();
    const ansNum=parseFloat(ansClean.replace(",","."));
    if(isNaN(ansNum))return errs;

    const solNoParen=solPlain.replace(/\([^()]{15,}\)/g," ").replace(/[ \t]+/g," ");
    const rDigits=detectRoundingDigits(qPlain+" "+solNoParen);

    const concMatches=[...solNoParen.matchAll(/(?:vậy|do\s*đó|suy\s*ra|đáp\s*số|kết\s*quả|kết\s*luận)[^.\n]*/gi)];
    if(concMatches.length>0){
      const lastConc=concMatches[concMatches.length-1][0];
      const mVal=lastConc.match(/(?:bằng|là|≈|=|:|đạt)\s*(-?\d+(?:[.,]\d+)?)/i);
      if(mVal){
        const concNum=parseFloat(mVal[1].replace(",","."));
        const expected=rDigits!==null&&/\d[.,]\d/.test(mVal[1])?roundHalfUp(concNum,rDigits):concNum;
        if(!isNaN(expected)&&Math.abs(expected-ansNum)>0.06){
          errs.push(`LỖI NGHIÊM TRỌNG ĐÁP ÁN ↔ LỜI GIẢI: Lời giải kết luận ${mVal[1]}${expected!==concNum?` (làm tròn = ${expected})`:""} nhưng đáp án lưu là ${ansClean}`);
        }
      }
    }

    if(rDigits!==null&&solNoParen){
      const eqDecs=[...solNoParen.matchAll(/(?:=|≈)\s*(-?\d+[.,]\d+)\s*(?:\([a-zA-Z°%µμ/]+\)|[a-zA-Z°%]+)?/g)];
      if(eqDecs.length>0){
        const lastDecStr=eqDecs[eqDecs.length-1][1];
        const rawDec=parseFloat(lastDecStr.replace(",","."));
        if(!isNaN(rawDec)){
          const expectedRounded=roundHalfUp(rawDec, rDigits);
          if(Math.abs(expectedRounded-ansNum)>0.06&&Math.abs(rawDec-ansNum)<Math.max(5,Math.abs(rawDec)*0.25)){
            const dupAlready=errs.some(e=>e.includes("LỖI NGHIÊM TRỌNG ĐÁP ÁN"));
            if(!dupAlready){
              errs.push(`LỖI NGHIÊM TRỌNG LÀM TRÒN: Kết quả tính là ${lastDecStr}, làm tròn ${rDigits===0?"đến hàng đơn vị":`đến ${rDigits} chữ số thập phân`} phải là ${expectedRounded} (đáp án đang lưu là ${ansClean})`);
            }
          }
        }
      }
    }

    if(/công\s*cơ\s*học/i.test(qPlain)&&/oxyz|không\s*gian/i.test(qPlain)){
      const mA=qPlain.match(/\bA\s*\(\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*\)/);
      const mB=qPlain.match(/\bB\s*\(\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*\)/);
      const mF=qPlain.match(/F\s*=\s*\(\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*\)/i);
      if(mA&&mB&&mF){
        const ax=parseFloat(mA[1].replace(",",".")), ay=parseFloat(mA[2].replace(",",".")), az=parseFloat(mA[3].replace(",","."));
        const bx=parseFloat(mB[1].replace(",",".")), by=parseFloat(mB[2].replace(",",".")), bz=parseFloat(mB[3].replace(",","."));
        const fx=parseFloat(mF[1].replace(",",".")), fy=parseFloat(mF[2].replace(",",".")), fz=parseFloat(mF[3].replace(",","."));
        let w=(bx-ax)*fx+(by-ay)*fy+(bz-az)*fz;
        const wantKj=/kilôjun|kilojun|\bkj\b/i.test(qPlain);
        if(wantKj)w=w/1000;
        const expected=rDigits!==null?roundHalfUp(w,rDigits):w;
        if(Math.abs(expected-ansNum)>0.06){
          errs.push(`LỖI TÍNH TOÁN ĐỘC LẬP (W = F·AB): Tính trực tiếp ra ${wantKj?w+" kJ":w+" J"}${rDigits!==null?` → làm tròn = ${expected}`:""} nhưng đáp án hệ thống lưu là ${ansClean}`);
        }
      }
    }
    return errs;
  }

  function otapVerifyDeepMathAndVisualIntegrity(q, opts){
    const o=opts||{};
    const errs=[];
    if(!q||typeof q!=="object")return errs;
    if(o.checkBbt!==false){
      errs.push(...auditVariationTableAlignment(q));
    }
    if(o.checkMath!==false){
      errs.push(...auditSelfContradictionAndMetaExcuse(q));
      errs.push(...auditShortAnswerRoundingAndFormula(q));
    }
    return errs;
  }

  function otapTryDeterministicSafeRepair(q){
    if(!q||typeof q!=="object")return{fixed:false,notes:[]};
    const notes=[];
    let fixed=false;
    const solRaw=String((q._rawSource&&q._rawSource.solution)||q.solution||"");
    const excuseRx=/\s*\(\s*(?:hoặc\s+tính\s+theo\s+dữ\s+liệu\s+chuẩn|để\s+kết\s+quả\s+đúng\s+với|nếu\s+chọn\s+(?:lực|số\s*liệu)|hiệu\s+chỉnh\s+số\s*liệu)[^)]*\)/gi;
    if(excuseRx.test(solRaw)){
      const cleanedSol=solRaw.replace(excuseRx,"");
      q.solution=cleanedSol;
      if(q._rawSource&&typeof q._rawSource.solution==="string")q._rawSource.solution=cleanedSol;
      fixed=true;
      notes.push("Đã xóa chú thích tự mâu thuẫn ép đáp án trong lời giải");
    }
    if(q.type==="short"){
      const qPlain=stripHtmlClean((q._rawSource&&q._rawSource.q)||q.q||"");
      const rDigits=detectRoundingDigits(qPlain+" "+stripHtmlClean(q.solution||""));
      if(/công\s*cơ\s*học/i.test(qPlain)&&/oxyz|không\s*gian/i.test(qPlain)){
        const mA=qPlain.match(/\bA\s*\(\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*\)/);
        const mB=qPlain.match(/\bB\s*\(\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*\)/);
        const mF=qPlain.match(/F\s*=\s*\(\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*\)/i);
        if(mA&&mB&&mF){
          let w=(parseFloat(mB[1].replace(",","."))-parseFloat(mA[1].replace(",",".")))*parseFloat(mF[1].replace(",","."))
               +(parseFloat(mB[2].replace(",","."))-parseFloat(mA[2].replace(",",".")))*parseFloat(mF[2].replace(",","."))
               +(parseFloat(mB[3].replace(",","."))-parseFloat(mA[3].replace(",",".")))*parseFloat(mF[3].replace(",","."));
          if(/kilôjun|kilojun|\bkj\b/i.test(qPlain))w/=1000;
          const expected=rDigits!==null?roundHalfUp(w,rDigits):w;
          const ansNum=parseFloat(String(q.answer??"").replace(",","."));
          if(!isNaN(expected)&&Math.abs(expected-ansNum)>0.06){
            q.answer=String(expected).replace(".",",");
            if(q._rawSource)q._rawSource.answer=q.answer;
            fixed=true;
            notes.push(`Đã đồng bộ đáp số chuẩn ${q.answer} theo tính toán trực tiếp`);
          }
        }
      }
    }
    return{fixed,notes};
  }

  async function otapBlindAiSolveBatchCheck(questions, examMeta, apiKey, onProgress){
    const findings={};
    if(!apiKey||!Array.isArray(questions)||!questions.length)return findings;
    if(typeof global.callGeminiJsonWithFallback!=="function")return findings;
    const chunkSize=6;
    for(let start=0;start<questions.length;start+=chunkSize){
      const chunk=questions.slice(start,start+chunkSize);
      if(typeof onProgress==="function"){
        onProgress(`🧠 AI đang tự giải độc lập câu ${start+1}–${Math.min(questions.length,start+chunkSize)}/${questions.length} của "${examMeta.title||examMeta.id}"...`);
      }
      const payload=chunk.map((q,ci)=>{
        const bbt=parseVariationTableFromQuestion(q);
        return{
          qIndex:start+ci,
          type:q.type,
          level:q.level||"",
          q:stripHtmlClean((q._rawSource&&q._rawSource.q)||q.q||"").slice(0,520),
          bbtData:bbt?{x:bbt.xNodes,fPrimeSigns:bbt.segSigns}:null,
          options:Array.isArray(q.options)?q.options.map((o,oi)=>`${"ABCD"[oi]}. ${stripHtmlClean(o).slice(0,110)}`):undefined,
          statements:Array.isArray(q.statements)?q.statements.map((s,si)=>({id:"abcd"[si],text:stripHtmlClean(s?.text||"").slice(0,140),storedCorrect:Boolean(s?.correct)})):undefined,
          storedAnswer:q.type==="mcq"?("ABCD"[Number(q.answer)]||String(q.answer)):q.answer,
          storedSolution:stripHtmlClean((q._rawSource&&q._rawSource.solution)||q.solution||"").slice(0,420)
        };
      });
      const prompt=`Bạn là HỘI ĐỒNG CHUYÊN GIA TOÁN THPT (GIẢI ĐỘC LẬP CHỐNG LỖI NGHIÊM TRỌNG).
Với MỖI câu hỏi Toán ${examMeta.grade||""} dưới đây, hãy TỰ GIẢI ĐỘC LẬP TỪ ĐẦU rồi đối chiếu với storedAnswer và storedSolution:
1. Nếu có bbtData (dấu f'(x) trên từng khoảng), KIỂM TRA BẮT BUỘC dấu f'(x) phải khớp chiều đơn điệu, cực trị, phương án đúng và lời giải (tuyệt đối bắt lỗi BBT một đằng, đáp án/lời giải một nẻo).
2. Với Trả lời ngắn (short): tự tính từng phép toán, kiểm tra đổi đơn vị (J↔kJ, m↔cm, phút↔giờ) và QUY TẮC LÀM TRÒN (VD 14,8 làm tròn hàng đơn vị phải = 15, KHÔNG được = 14).
3. Bắt ngay lời giải tự mâu thuẫn hoặc tự thêm ngoặc biện minh ép kết quả.
4. Với MCQ: kiểm tra có đúng DUY NHẤT 1 phương án đúng hay không và có khớp storedAnswer không.
5. Với Đúng/Sai: tự xác định Đúng/Sai từng ý a,b,c,d độc lập rồi so với storedCorrect.

CHỈ trả về JSON đúng dạng:
{"flagged":[{"qIndex":0,"severity":"critical","independentAnswer":"A hoặc 15 hoặc a:Đ,b:S,c:Đ,d:S","reason":"Mô tả cực ngắn gọn lỗi sai cụ thể"}]}
(Nếu câu nào ĐÚNG 100%, KHÔNG đưa vào mảng flagged).

DANH SÁCH CÂU HỎI:
${JSON.stringify(payload)}`;
      try{
        const rawRes=await global.callGeminiJsonWithFallback(apiKey,prompt,0.05);
        const flagged=Array.isArray(rawRes&&rawRes.flagged)?rawRes.flagged:[];
        flagged.forEach(f=>{
          const qi=Number(f&&f.qIndex);
          if(!isNaN(qi)&&qi>=0&&qi<questions.length&&f.reason){
            if(!findings[qi])findings[qi]=[];
            findings[qi].push(`Hội đồng AI giải độc lập: ${String(f.reason).trim()}${f.independentAnswer?` [Đáp án độc lập: ${String(f.independentAnswer).trim()}]`:""}`);
          }
        });
      }catch(_){}
    }
    return findings;
  }

  global.OTAP_V42={
    version:"42.0",
    classifyPatternCurriculum:otapClassifyPatternCurriculum,
    extractPatternArchetype:otapExtractPatternArchetype,
    normalizeSingleLearnedPattern:normalizeSingleLearnedPattern,
    upsertLearnedPattern:otapUpsertLearnedPattern,
    auditAndConsolidateLearnedPatterns:otapAuditAndConsolidateLearnedPatterns,
    parseVariationTableFromQuestion:parseVariationTableFromQuestion,
    verifyDeepMathAndVisualIntegrity:otapVerifyDeepMathAndVisualIntegrity,
    tryDeterministicSafeRepair:otapTryDeterministicSafeRepair,
    blindAiSolveBatchCheck:otapBlindAiSolveBatchCheck
  };
  global.otapClassifyPatternCurriculum=otapClassifyPatternCurriculum;
  global.otapExtractPatternArchetype=otapExtractPatternArchetype;
  global.otapUpsertLearnedPattern=otapUpsertLearnedPattern;
  global.otapAuditAndConsolidateLearnedPatterns=otapAuditAndConsolidateLearnedPatterns;
  global.otapRenderSelfLearnModalV42=otapRenderSelfLearnModalV42;
  global.otapAslmSetGradeFilter=otapAslmSetGradeFilter;
  global.otapAslmSetSearch=otapAslmSetSearch;
  global.otapAslmToggleEdit=otapAslmToggleEdit;
  global.otapAslmEditGradeChanged=otapAslmEditGradeChanged;
  global.otapAslmEditChapterChanged=otapAslmEditChapterChanged;
  global.otapAslmSavePatternEdit=otapAslmSavePatternEdit;
  global.populateAiVisionLessonSelect=populateAiVisionLessonSelect;
  global.otapVerifyDeepMathAndVisualIntegrity=otapVerifyDeepMathAndVisualIntegrity;
  global.otapTryDeterministicSafeRepair=otapTryDeterministicSafeRepair;
  global.otapBlindAiSolveBatchCheck=otapBlindAiSolveBatchCheck;
})(window);
