window.LECTURE_LIBRARY = [
    {
        "id": "BG_T12_C1_TONG_QUAN",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Sơ đồ tư duy & Bảng trực quan Chương 1: Ứng dụng đạo hàm",
        "summary": "Sơ đồ tư duy phân nhánh trực quan, bảng đối chiếu kèm hình minh họa chuẩn SGK (GDPT 2018) và đồ thị hàm bậc ba.",
        "contentHTML": `
<div style="font-family:'Be Vietnam Pro','Segoe UI',sans-serif;color:#0f172a;">
  <div style="background:linear-gradient(135deg,#1e3a8a,#2563eb);color:#fff;padding:12px 16px;border-radius:10px;margin-bottom:14px;">
    <div style="font-weight:800;font-size:1rem;">🧠 SƠ ĐỒ TƯ DUY CHƯƠNG 1: ỨNG DỤNG ĐẠO HÀM ĐỂ KHẢO SÁT HÀM SỐ</div>
    <div style="font-size:0.84rem;opacity:0.92;margin-top:2px;">Chuẩn SGK Toán 12 (CT GDPT 2018 – Kết nối tri thức với cuộc sống)</div>
  </div>

  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(265px,1fr));gap:10px;margin-bottom:16px;">
    <div style="background:#eff6ff;border:1.5px solid #93c5fd;border-radius:10px;padding:11px 13px;">
      <div style="font-weight:800;color:#1e3a8a;font-size:0.92rem;margin-bottom:6px;">1. Tính đơn điệu &amp; Cực trị</div>
      <div style="font-size:0.86rem;line-height:1.75;">
        • <span style="white-space:nowrap;">$y' \ge 0$</span> trên $K$ (bằng $0$ tại hữu hạn điểm) <span style="white-space:nowrap;">$\Rightarrow$</span> <b>đồng biến</b>.<br>
        • <span style="white-space:nowrap;">$y' \le 0$</span> trên $K$ (bằng $0$ tại hữu hạn điểm) <span style="white-space:nowrap;">$\Rightarrow$</span> <b>nghịch biến</b>.<br>
        • Đổi dấu $y'$ từ $+$ sang $-$ qua $x_0$ <span style="white-space:nowrap;">$\Rightarrow$</span> <b>điểm cực đại</b> $x_0$.<br>
        • Đổi dấu $y'$ từ $-$ sang $+$ qua $x_0$ <span style="white-space:nowrap;">$\Rightarrow$</span> <b>điểm cực tiểu</b> $x_0$.
      </div>
    </div>

    <div style="background:#ecfdf5;border:1.5px solid #6ee7b7;border-radius:10px;padding:11px 13px;">
      <div style="font-weight:800;color:#065f46;font-size:0.92rem;margin-bottom:6px;">2. GTLN – GTNN của hàm số</div>
      <div style="font-size:0.86rem;line-height:1.75;">
        • Hàm liên tục trên <span style="white-space:nowrap;">$[a; b]$</span> luôn tồn tại GTLN và GTNN.<br>
        • Tìm <span style="white-space:nowrap;">$x_i \in (a; b)$</span> sao cho <span style="white-space:nowrap;">$f'(x_i) = 0$</span> hoặc $f'$ không xác định.<br>
        • So sánh $f(a)$, $f(b)$ và các $f(x_i)$ để kết luận <span style="white-space:nowrap;">$\underset{[a;b]}{\operatorname{max}} f(x)$</span>, <span style="white-space:nowrap;">$\underset{[a;b]}{\operatorname{min}} f(x)$</span>.
      </div>
    </div>

    <div style="background:#fffbeb;border:1.5px solid #fcd34d;border-radius:10px;padding:11px 13px;">
      <div style="font-weight:800;color:#92400e;font-size:0.92rem;margin-bottom:6px;">3. Các đường tiệm cận</div>
      <div style="font-size:0.86rem;line-height:1.75;">
        • <b>TCĐ:</b> <span style="white-space:nowrap;">$x = x_0$</span> khi <span style="white-space:nowrap;">$\underset{x \to x_0^+}{\operatorname{lim}} y = \pm\infty$</span> hoặc <span style="white-space:nowrap;">$\underset{x \to x_0^-}{\operatorname{lim}} y = \pm\infty$</span>.<br>
        • <b>TCN:</b> <span style="white-space:nowrap;">$y = y_0$</span> khi <span style="white-space:nowrap;">$\underset{x \to +\infty}{\operatorname{lim}} y = y_0$</span> hoặc <span style="white-space:nowrap;">$\underset{x \to -\infty}{\operatorname{lim}} y = y_0$</span>.<br>
        • <b>TCX:</b> <span style="white-space:nowrap;">$y = ax + b$ ($a \neq 0$)</span> khi <span style="white-space:nowrap;">$\underset{x \to \pm\infty}{\operatorname{lim}} [y - (ax + b)] = 0$</span>.
      </div>
    </div>

    <div style="background:#f5f3ff;border:1.5px solid #c4b5fd;border-radius:10px;padding:11px 13px;">
      <div style="font-weight:800;color:#5b21b6;font-size:0.92rem;margin-bottom:6px;">4. Khảo sát đồ thị &amp; Thực tế</div>
      <div style="font-size:0.86rem;line-height:1.75;">
        • <b>4 bước khảo sát:</b> TXĐ <span style="white-space:nowrap;">$\to$</span> Sự biến thiên <span style="white-space:nowrap;">$\to$</span> Đồ thị <span style="white-space:nowrap;">$\to$</span> Nhận xét.<br>
        • <b>Bài toán thực tế:</b> Đặt ẩn &amp; điều kiện <span style="white-space:nowrap;">$\to$</span> Lập $f(x)$ <span style="white-space:nowrap;">$\to$</span> Tìm <span style="white-space:nowrap;">$\underset{D}{\operatorname{max}} f(x)$</span>, <span style="white-space:nowrap;">$\underset{D}{\operatorname{min}} f(x)$</span>.
      </div>
    </div>
  </div>

  <div style="font-weight:800;color:#1e3a8a;margin-bottom:6px;">📊 Bảng đối chiếu khái niệm chuẩn SGK &amp; hình minh họa trực quan</div>
  <div style="overflow-x:auto;margin-bottom:14px;">
    <table style="width:100%;border-collapse:collapse;background:#ffffff;font-size:0.87rem;">
      <thead>
        <tr style="background:#eff6ff;color:#1e3a8a;">
          <th style="border:1px solid #cbd5e1;padding:8px 10px;text-align:left;width:27%;">Khái niệm &amp; Hình minh họa</th>
          <th style="border:1px solid #cbd5e1;padding:8px 10px;text-align:left;width:40%;">Kí hiệu &amp; quy tắc chuẩn SGK</th>
          <th style="border:1px solid #cbd5e1;padding:8px 10px;text-align:left;width:33%;">Lỗi thường gặp cần tránh</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;">
            <b>Tính đơn điệu (Đồng biến &amp; Nghịch biến)</b><br>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
              <svg viewBox="0 0 110 76" style="width:105px;height:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
                <line x1="10" y1="64" x2="102" y2="64" stroke="#475569" stroke-width="1.1"/>
                <line x1="18" y1="70" x2="18" y2="8" stroke="#475569" stroke-width="1.1"/>
                <path d="M 26,56 Q 60,46 94,16" fill="none" stroke="#1d4ed8" stroke-width="2"/>
                <text x="58" y="24" text-anchor="middle" font-family="Times New Roman, serif" font-size="10" font-weight="bold" fill="#1d4ed8">Đồng biến</text>
              </svg>
              <svg viewBox="0 0 110 76" style="width:105px;height:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
                <line x1="10" y1="64" x2="102" y2="64" stroke="#475569" stroke-width="1.1"/>
                <line x1="18" y1="70" x2="18" y2="8" stroke="#475569" stroke-width="1.1"/>
                <path d="M 26,16 Q 60,26 94,56" fill="none" stroke="#dc2626" stroke-width="2"/>
                <text x="64" y="24" text-anchor="middle" font-family="Times New Roman, serif" font-size="10" font-weight="bold" fill="#dc2626">Nghịch biến</text>
              </svg>
            </div>
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.65;">
            Hàm số $y = f(x)$ đồng biến trên tập $K$ nếu <span style="white-space:nowrap;">$\forall x_1, x_2 \in K, x_1 &lt; x_2 \Rightarrow f(x_1) &lt; f(x_2)$</span>. Nếu <span style="white-space:nowrap;">$f'(x) &gt; 0$</span> trên $K$ thì đồng biến; nếu <span style="white-space:nowrap;">$f'(x) &lt; 0$</span> trên $K$ thì nghịch biến.
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.6;">
            Kết luận hàm số đồng biến trên hợp hai khoảng rời nhau như <span style="white-space:nowrap;">$(-\infty; -1) \cup (1; +\infty)$</span> thay vì viết tách từng khoảng.
          </td>
        </tr>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;">
            <b>Điểm cực trị &amp; Giá trị cực trị</b><br>
            <svg viewBox="0 0 180 86" style="width:175px;height:auto;margin-top:6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
              <line x1="12" y1="68" x2="168" y2="68" stroke="#475569" stroke-width="1.1"/>
              <line x1="24" y1="78" x2="24" y2="10" stroke="#475569" stroke-width="1.1"/>
              <path d="M 32,64 C 46,20 56,18 66,18 C 78,18 88,62 102,62 C 112,62 122,22 158,14" fill="none" stroke="#1d4ed8" stroke-width="2.1"/>
              <circle cx="66" cy="18" r="3.4" fill="#dc2626"/>
              <circle cx="102" cy="62" r="3.4" fill="#059669"/>
              <text x="66" y="12" text-anchor="middle" font-family="Times New Roman, serif" font-size="10.5" font-weight="bold" fill="#dc2626">CĐ</text>
              <text x="106" y="77" font-family="Times New Roman, serif" font-size="10.5" font-weight="bold" fill="#059669">CT</text>
            </svg>
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.65;">
            Điểm cực trị của hàm số là $x_0$; giá trị cực trị (cực đại/cực tiểu) là $f(x_0)$. Điểm cực trị của đồ thị hàm số là <span style="white-space:nowrap;">$M(x_0; f(x_0))$</span>.
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.6;">
            Nhầm $x_0$ với $f(x_0)$ khi đề hỏi "giá trị cực tiểu", hoặc cho rằng <span style="white-space:nowrap;">$f'(x_0) = 0$</span> luôn có cực trị.
          </td>
        </tr>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;">
            <b>GTLN và GTNN trên đoạn</b><br>
            <svg viewBox="0 0 180 86" style="width:175px;height:auto;margin-top:6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
              <line x1="12" y1="70" x2="168" y2="70" stroke="#475569" stroke-width="1.1"/>
              <line x1="24" y1="78" x2="24" y2="10" stroke="#475569" stroke-width="1.1"/>
              <line x1="44" y1="12" x2="44" y2="74" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3,2"/>
              <line x1="146" y1="12" x2="146" y2="74" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3,2"/>
              <path d="M 44,54 C 66,18 82,18 96,58 C 110,58 126,22 146,22" fill="none" stroke="#059669" stroke-width="2.1"/>
              <circle cx="74" cy="18" r="3.4" fill="#dc2626"/>
              <text x="74" y="12" text-anchor="middle" font-family="Times New Roman, serif" font-size="10" font-weight="bold" fill="#dc2626">Max</text>
              <circle cx="96" cy="58" r="3.4" fill="#1d4ed8"/>
              <text x="96" y="68" text-anchor="middle" font-family="Times New Roman, serif" font-size="10" font-weight="bold" fill="#1d4ed8">Min</text>
              <text x="44" y="83" text-anchor="middle" font-family="Times New Roman, serif" font-size="10.5" font-style="italic">a</text>
              <text x="146" y="83" text-anchor="middle" font-family="Times New Roman, serif" font-size="10.5" font-style="italic">b</text>
            </svg>
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.65;">
            <span style="white-space:nowrap;">$M = \underset{x \in D}{\operatorname{max}} f(x)$</span> khi <span style="white-space:nowrap;">$f(x) \le M$</span> trên $D$ và tồn tại <span style="white-space:nowrap;">$x_0 \in D$</span> sao cho <span style="white-space:nowrap;">$f(x_0) = M$</span>. Tương tự cho <span style="white-space:nowrap;">$\underset{x \in D}{\operatorname{min}} f(x)$</span>.
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.6;">
            Quên kiểm tra điều kiện tồn tại <span style="white-space:nowrap;">$x_0 \in D$</span> hoặc lấy giá trị $x_i$ nằm ngoài đoạn $[a; b]$.
          </td>
        </tr>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;">
            <b>Đường tiệm cận (Đứng, Ngang, Xiên)</b><br>
            <svg viewBox="0 0 180 86" style="width:175px;height:auto;margin-top:6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
              <line x1="12" y1="68" x2="168" y2="68" stroke="#475569" stroke-width="1.1"/>
              <line x1="24" y1="78" x2="24" y2="10" stroke="#475569" stroke-width="1.1"/>
              <line x1="94" y1="12" x2="94" y2="76" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3,2"/>
              <line x1="16" y1="36" x2="164" y2="36" stroke="#059669" stroke-width="1.2" stroke-dasharray="3,2"/>
              <line x1="36" y1="74" x2="156" y2="14" stroke="#7c3aed" stroke-width="1.1" stroke-dasharray="2,2"/>
              <path d="M 30,16 Q 64,31 88,33" fill="none" stroke="#1d4ed8" stroke-width="1.9"/>
              <path d="M 100,39 Q 124,42 154,72" fill="none" stroke="#1d4ed8" stroke-width="1.9"/>
              <text x="98" y="21" font-family="Times New Roman, serif" font-size="9.5" fill="#dc2626">TCĐ</text>
              <text x="128" y="33" font-family="Times New Roman, serif" font-size="9.5" fill="#059669">TCN</text>
              <text x="134" y="56" font-family="Times New Roman, serif" font-size="9.5" fill="#7c3aed">TCX</text>
            </svg>
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.65;">
            Với <span style="white-space:nowrap;">$y = \frac{ax+b}{cx+d}$</span> <span style="white-space:nowrap;">($c \neq 0, ad - bc \neq 0$)</span>: TCĐ <span style="white-space:nowrap;">$x = -\frac{d}{c}$</span>, TCN <span style="white-space:nowrap;">$y = \frac{a}{c}$</span>.
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.6;">
            Kết luận nhầm nghiệm của mẫu là TCĐ khi tử cũng triệt tiêu cùng bậc hoặc giới hạn tiến tới hằng số hữu hạn.
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <div style="font-weight:800;color:#1e3a8a;margin-bottom:6px;">📈 Đồ thị minh họa trực quan hàm bậc ba $y = x^3 - 3x + 1$ (đối xứng qua tâm $I(0; 1)$)</div>
  <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;padding:12px;text-align:center;">
<svg viewBox="0 0 480 280" style="max-width:460px;width:100%;height:auto;display:inline-block;background:#fff;border-radius:8px;">
  <line x1="64" y1="158.4" x2="446" y2="158.4" stroke="#475569" stroke-width="1.4"/>
  <polygon points="446,158.4 438,154.4 438,162.4" fill="#475569"/>
  <line x1="254.0" y1="252" x2="254.0" y2="20" stroke="#475569" stroke-width="1.4"/>
  <polygon points="254.0,20 250.0,28 258.0,28" fill="#475569"/>
  <text x="438" y="174.4" font-family="Times New Roman, serif" font-size="14" font-style="italic" fill="#0f172a">x</text>
  <text x="264.0" y="28" font-family="Times New Roman, serif" font-size="14" font-style="italic" fill="#0f172a">y</text>
  <text x="239.0" y="173.4" font-family="Times New Roman, serif" font-size="14" font-style="italic" fill="#0f172a">O</text>
  <line x1="163.5" y1="85.1" x2="163.5" y2="158.4" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4,3"/>
  <line x1="163.5" y1="85.1" x2="254.0" y2="85.1" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4,3"/>
  <line x1="344.5" y1="182.9" x2="344.5" y2="158.4" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4,3"/>
  <line x1="344.5" y1="182.9" x2="254.0" y2="182.9" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4,3"/>
  <path d="M 64.0,218.2 Q 66.8,211.0 69.6,204.0 Q 75.3,190.5 80.9,177.9 Q 86.5,166.1 92.2,155.1 Q 97.8,144.8 103.5,135.4 Q 109.1,126.7 114.8,118.8 Q 120.4,111.7 126.1,105.4 Q 131.7,99.8 137.4,95.0 Q 143.0,91.0 148.7,87.9 Q 154.3,85.7 160.0,85.1 Q 165.6,85.4 171.3,86.7 Q 176.9,88.8 182.6,91.5 Q 188.2,94.8 193.9,98.6 Q 199.5,102.7 205.2,107.1 Q 210.8,111.6 216.5,116.2 Q 222.1,120.8 227.7,125.2 Q 233.4,129.4 239.0,133.2 Q 244.7,136.5 250.3,139.2 Q 256.0,141.4 261.6,143.1 Q 267.3,144.6 272.9,146.1 Q 278.6,147.8 284.2,149.8 Q 289.9,152.3 295.5,155.4 Q 301.2,159.1 306.8,163.3 Q 312.5,168.0 318.1,173.0 Q 323.8,178.1 329.4,182.9 Q 335.1,187.1 340.7,189.7 Q 346.4,191.5 352.0,192.4 Q 357.7,192.3 363.3,191.2 Q 369.0,189.2 374.6,186.2 Q 380.3,182.4 385.9,177.8 Q 391.6,172.5 397.2,166.5 Q 402.9,159.9 408.5,152.8 Q 414.2,145.3 419.8,137.4 Q 425.4,129.2 431.1,120.8 L 444.0,101.2" fill="none" stroke="#1d4ed8" stroke-width="2.5" stroke-linejoin="round"/>
  <circle cx="163.5" cy="85.1" r="4.2" fill="#dc2626"/>
  <text x="115.5" y="77.1" font-family="Times New Roman, serif" font-size="13" font-weight="bold" fill="#dc2626">CĐ(-1; 3)</text>
  <circle cx="344.5" cy="182.9" r="4.2" fill="#059669"/>
  <text x="352.5" y="197.9" font-family="Times New Roman, serif" font-size="13" font-weight="bold" fill="#059669">CT(1; -1)</text>
  <circle cx="254.0" cy="134.0" r="3.2" fill="#7c3aed"/>
  <text x="261.0" y="129.0" font-family="Times New Roman, serif" font-size="12" font-weight="bold" fill="#7c3aed">I(0; 1)</text>
  <text x="156.5" y="173.4" font-family="Times New Roman, serif" font-size="12.5" fill="#334155">-1</text>
  <text x="341.5" y="173.4" font-family="Times New Roman, serif" font-size="12.5" fill="#334155">1</text>
  <text x="241.0" y="89.1" font-family="Times New Roman, serif" font-size="12.5" fill="#334155">3</text>
  <text x="235.0" y="186.9" font-family="Times New Roman, serif" font-size="12.5" fill="#334155">-1</text>
</svg>
    <div style="font-size:0.84rem;color:#475569;margin-top:6px;">Hàm số đồng biến trên <span style="white-space:nowrap;">$(-\infty; -1)$</span> và <span style="white-space:nowrap;">$(1; +\infty)$</span>, nghịch biến trên <span style="white-space:nowrap;">$(-1; 1)$</span>, tâm đối xứng <span style="white-space:nowrap;">$I(0; 1)$</span>.</div>
  </div>
</div>
`
    },
    {
        "id": "BG_T12_C1_B1",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Bài 1. Tính đơn điệu và cực trị của hàm số",
        "summary": "Sơ đồ quy trình, bảng biến thiên chuẩn trình bày và ví dụ minh họa SGK.",
        "contentHTML": `
<div style="font-family:'Be Vietnam Pro','Segoe UI',sans-serif;color:#0f172a;">
  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:0.86rem;">
    <span style="background:#1d4ed8;color:#fff;padding:3px 9px;border-radius:6px;font-weight:700;">Bài 1</span>
    <span>Tìm TXĐ &amp; tính $y'$</span>
    <span><span style="white-space:nowrap;">$\to$</span></span>
    <span>Lập bảng biến thiên</span>
    <span><span style="white-space:nowrap;">$\to$</span></span>
    <span>Kết luận đơn điệu &amp; cực trị</span>
  </div>

  <ul style="line-height:1.65;">
    <li><b>Tính đơn điệu:</b> Cho hàm số $y = f(x)$ có đạo hàm trên tập $K$. Nếu <span style="white-space:nowrap;">$f'(x) &gt; 0$</span> với mọi <span style="white-space:nowrap;">$x \in K$</span> thì hàm số <b>đồng biến</b> trên $K$; nếu <span style="white-space:nowrap;">$f'(x) &lt; 0$</span> với mọi <span style="white-space:nowrap;">$x \in K$</span> thì hàm số <b>nghịch biến</b> trên $K$.</li>
    <li><b>Cực trị:</b> Nếu $f'(x)$ đổi dấu từ dương sang âm khi $x$ đi qua $x_0$ (từ trái sang phải) thì $x_0$ là <b>điểm cực đại</b>; nếu đổi dấu từ âm sang dương qua $x_0$ thì $x_0$ là <b>điểm cực tiểu</b>.</li>
  </ul>

  <div style="font-weight:700;color:#1e3a8a;margin:10px 0 6px;">Ví dụ: Xét sự biến thiên và cực trị của hàm số $y = x^3 - 3x + 1$</div>
  <p style="margin:0 0 8px;font-size:0.9rem;">Tập xác định: <span style="white-space:nowrap;">$\mathbb{R}$</span>. Ta có <span style="white-space:nowrap;">$y' = 3x^2 - 3$</span>; <span style="white-space:nowrap;">$y' = 0 \Leftrightarrow x = -1$</span> hoặc <span style="white-space:nowrap;">$x = 1$</span>.</p>

  <div style="overflow-x:auto;margin-bottom:10px;text-align:center;">
<svg viewBox="0 0 600 176" style="max-width:600px;width:100%;height:auto;display:inline-block;background:#fff;border-radius:6px;">
  <rect x="6" y="6" width="588" height="164" fill="#ffffff" stroke="#1e293b" stroke-width="1.4"/>
  <rect x="6" y="6" width="74" height="164" fill="#f1f5f9" stroke="#1e293b" stroke-width="1.2"/>
  <line x1="6" y1="42" x2="594" y2="42" stroke="#1e293b" stroke-width="1.2"/>
  <line x1="6" y1="76" x2="594" y2="76" stroke="#1e293b" stroke-width="1.2"/>
  <text x="43" y="28" text-anchor="middle" font-family="Times New Roman, serif" font-size="16" font-style="italic" font-weight="bold" fill="#0f172a">x</text>
  <text x="43" y="63" text-anchor="middle" font-family="Times New Roman, serif" font-size="16" font-style="italic" font-weight="bold" fill="#0f172a">y'</text>
  <text x="43" y="126" text-anchor="middle" font-family="Times New Roman, serif" font-size="16" font-style="italic" font-weight="bold" fill="#0f172a">y</text>
  <text x="118" y="28" text-anchor="middle" font-family="Times New Roman, serif" font-size="15" fill="#0f172a">-∞</text>
  <text x="262" y="28" text-anchor="middle" font-family="Times New Roman, serif" font-size="15" font-weight="bold" fill="#0f172a">-1</text>
  <text x="414" y="28" text-anchor="middle" font-family="Times New Roman, serif" font-size="15" font-weight="bold" fill="#0f172a">1</text>
  <text x="556" y="28" text-anchor="middle" font-family="Times New Roman, serif" font-size="15" fill="#0f172a">+∞</text>
  <text x="190" y="64" text-anchor="middle" font-family="Times New Roman, serif" font-size="16" font-weight="bold" fill="#059669">+</text>
  <text x="262" y="64" text-anchor="middle" font-family="Times New Roman, serif" font-size="15" font-weight="bold" fill="#0f172a">0</text>
  <text x="338" y="64" text-anchor="middle" font-family="Times New Roman, serif" font-size="16" font-weight="bold" fill="#dc2626">–</text>
  <text x="414" y="64" text-anchor="middle" font-family="Times New Roman, serif" font-size="15" font-weight="bold" fill="#0f172a">0</text>
  <text x="485" y="64" text-anchor="middle" font-family="Times New Roman, serif" font-size="16" font-weight="bold" fill="#059669">+</text>
  <text x="118" y="158" text-anchor="middle" font-family="Times New Roman, serif" font-size="15" fill="#0f172a">-∞</text>
  <text x="262" y="96" text-anchor="middle" font-family="Times New Roman, serif" font-size="15" font-weight="bold" fill="#0f172a">3</text>
  <text x="414" y="158" text-anchor="middle" font-family="Times New Roman, serif" font-size="15" font-weight="bold" fill="#0f172a">-1</text>
  <text x="556" y="96" text-anchor="middle" font-family="Times New Roman, serif" font-size="15" fill="#0f172a">+∞</text>
  <line x1="138" y1="150" x2="240" y2="96" stroke="#1d4ed8" stroke-width="1.6"/>
  <polygon points="240,96 231,96 235,103" fill="#1d4ed8"/>
  <line x1="282" y1="96" x2="392" y2="150" stroke="#dc2626" stroke-width="1.6"/>
  <polygon points="392,150 387,142 383,149" fill="#dc2626"/>
  <line x1="434" y1="150" x2="534" y2="96" stroke="#1d4ed8" stroke-width="1.6"/>
  <polygon points="534,96 525,96 529,103" fill="#1d4ed8"/>
</svg>
  </div>
  <p style="margin:0;font-size:0.9rem;"><b>Kết luận:</b> Hàm số đồng biến trên các khoảng <span style="white-space:nowrap;">$(-\infty; -1)$</span> và <span style="white-space:nowrap;">$(1; +\infty)$</span>; nghịch biến trên khoảng <span style="white-space:nowrap;">$(-1; 1)$</span>. Hàm số đạt cực đại tại <span style="white-space:nowrap;">$x = -1$</span> với <span style="white-space:nowrap;">$y_{\text{CĐ}} = 3$</span> và đạt cực tiểu tại <span style="white-space:nowrap;">$x = 1$</span> với <span style="white-space:nowrap;">$y_{\text{CT}} = -1$</span>.</p>
</div>
`
    },
    {
        "id": "BG_T12_C1_B2",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Bài 2. Giá trị lớn nhất và giá trị nhỏ nhất của hàm số",
        "summary": "Sơ đồ quy trình, kí hiệu chuẩn dưới max/min và ví dụ minh họa trên đoạn.",
        "contentHTML": `
<div style="font-family:'Be Vietnam Pro','Segoe UI',sans-serif;color:#0f172a;">
  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:0.86rem;">
    <span style="background:#059669;color:#fff;padding:3px 9px;border-radius:6px;font-weight:700;">Bài 2</span>
    <span>Tìm <span style="white-space:nowrap;">$x_i \in (a; b)$</span> làm <span style="white-space:nowrap;">$f'(x_i) = 0$</span> hoặc không xác định</span>
    <span><span style="white-space:nowrap;">$\to$</span></span>
    <span>Tính <span style="white-space:nowrap;">$f(a), f(b), f(x_i)$</span></span>
    <span><span style="white-space:nowrap;">$\to$</span></span>
    <span>Chọn <span style="white-space:nowrap;">$\underset{[a;b]}{\operatorname{max}} f(x)$</span>, <span style="white-space:nowrap;">$\underset{[a;b]}{\operatorname{min}} f(x)$</span></span>
  </div>

  <ul style="line-height:1.65;">
    <li><b>Định lí:</b> Mọi hàm số liên tục trên đoạn $[a; b]$ đều có giá trị lớn nhất và giá trị nhỏ nhất trên đoạn đó.</li>
    <li><b>Ví dụ:</b> Tìm giá trị lớn nhất và giá trị nhỏ nhất của hàm số <span style="white-space:nowrap;">$f(x) = x^2 - 2x + 3$</span> trên đoạn <span style="white-space:nowrap;">$[-1; 2]$</span>.<br>
    Ta có <span style="white-space:nowrap;">$f'(x) = 2x - 2$</span>; <span style="white-space:nowrap;">$f'(x) = 0 \Leftrightarrow x = 1 \in (-1; 2)$</span>.<br>
    Tính các giá trị: <span style="white-space:nowrap;">$f(-1) = 6$</span>, <span style="white-space:nowrap;">$f(1) = 2$</span>, <span style="white-space:nowrap;">$f(2) = 3$</span>.<br>
    Vậy <span style="white-space:nowrap;">$\underset{[-1;2]}{\operatorname{max}} f(x) = 6$</span> (tại $x = -1$) và <span style="white-space:nowrap;">$\underset{[-1;2]}{\operatorname{min}} f(x) = 2$</span> (tại $x = 1$).</li>
  </ul>
</div>
`
    },
    {
        "id": "BG_T12_C1_B3",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Bài 3. Đường tiệm cận của đồ thị hàm số",
        "summary": "Sơ đồ 3 đường tiệm cận, ví dụ cụ thể cho từng dạng hàm số SGK và hình vẽ trực quan.",
        "contentHTML": `
<div style="font-family:'Be Vietnam Pro','Segoe UI',sans-serif;color:#0f172a;">
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin-bottom:12px;font-size:0.86rem;">
    <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:9px 11px;line-height:1.7;">
      <b>Tiệm cận đứng:</b> <span style="white-space:nowrap;">$x = x_0$</span> khi <span style="white-space:nowrap;">$\underset{x \to x_0^+}{\operatorname{lim}} y = \pm\infty$</span> hoặc <span style="white-space:nowrap;">$\underset{x \to x_0^-}{\operatorname{lim}} y = \pm\infty$</span>.
    </div>
    <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:8px;padding:9px 11px;line-height:1.7;">
      <b>Tiệm cận ngang:</b> <span style="white-space:nowrap;">$y = y_0$</span> khi <span style="white-space:nowrap;">$\underset{x \to +\infty}{\operatorname{lim}} y = y_0$</span> hoặc <span style="white-space:nowrap;">$\underset{x \to -\infty}{\operatorname{lim}} y = y_0$</span>.
    </div>
    <div style="background:#f5f3ff;border:1px solid #c4b5fd;border-radius:8px;padding:9px 11px;line-height:1.7;">
      <b>Tiệm cận xiên:</b> <span style="white-space:nowrap;">$y = ax + b$ ($a \neq 0$)</span> khi <span style="white-space:nowrap;">$\underset{x \to \pm\infty}{\operatorname{lim}} [y - (ax + b)] = 0$</span>.
    </div>
  </div>

  <ul style="line-height:1.75;margin-bottom:12px;">
    <li><b>Ví dụ 1 (Hàm nhất biến <span style="white-space:nowrap;">$\frac{2x-1}{x-1}$</span>):</b> Có tiệm cận đứng <span style="white-space:nowrap;">$x = 1$</span> (vì <span style="white-space:nowrap;">$\underset{x \to 1^+}{\operatorname{lim}} y = +\infty$</span>) và tiệm cận ngang <span style="white-space:nowrap;">$y = 2$</span> (vì <span style="white-space:nowrap;">$\underset{x \to \pm\infty}{\operatorname{lim}} y = 2$</span>).</li>
    <li><b>Ví dụ 2 (Hàm phân thức <span style="white-space:nowrap;">$\frac{x^2 - 2x + 3}{x - 1}$</span> = <span style="white-space:nowrap;">$(x - 1) + \frac{2}{x - 1}$</span>):</b> Có tiệm cận đứng <span style="white-space:nowrap;">$x = 1$</span> và tiệm cận xiên <span style="white-space:nowrap;">$y = x - 1$</span> (vì <span style="white-space:nowrap;">$\underset{x \to \pm\infty}{\operatorname{lim}} [y - (x - 1)] = 0$</span>).</li>
  </ul>

  <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;padding:10px;text-align:center;">
<svg viewBox="0 0 676 218" style="max-width:676px;width:100%;height:auto;display:inline-block;background:#fff;border-radius:8px;">
  <rect x="10" y="8" width="320" height="202" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
  <text x="170" y="24" text-anchor="middle" font-family="Times New Roman, serif" font-size="13" font-weight="bold" fill="#1e3a8a">TCĐ &amp; TCN: y = (2x - 1)/(x - 1)</text>
  <line x1="22" y1="132" x2="316" y2="132" stroke="#475569" stroke-width="1.2"/>
  <polygon points="316,132 309,128.5 309,135.5" fill="#475569"/>
  <line x1="120" y1="186" x2="120" y2="34" stroke="#475569" stroke-width="1.2"/>
  <polygon points="120,34 116.5,41 123.5,41" fill="#475569"/>
  <line x1="148" y1="34" x2="148" y2="186" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4,3"/>
  <line x1="22" y1="80" x2="316" y2="80" stroke="#059669" stroke-width="1.4" stroke-dasharray="4,3"/>
  <path d="M 58.4,104.2 L 66.9,106.2 L 75.3,108.3 L 83.8,110.7 L 92.2,113.4 L 100.7,116.5 L 109.1,120.2 L 117.6,124.7 L 126.1,130.4 L 134.5,138.2 L 143.0,151.1 L 145.5,157.8 L 148.0,171.6" fill="none" stroke="#1d4ed8" stroke-width="2.3"/>
  <path d="M 148.0,21.6 L 150.5,35.4 L 153.0,42.1 L 161.4,55.0 L 169.9,62.8 L 178.4,68.5 L 186.8,73.0 L 195.3,76.7 L 203.7,79.8 L 212.2,82.5 L 220.6,84.9 L 229.1,87.0 L 237.6,89.0" fill="none" stroke="#1d4ed8" stroke-width="2.3"/>
  <text x="153" y="46" font-family="Times New Roman, serif" font-size="12" font-weight="bold" fill="#dc2626">TCĐ: x = 1</text>
  <text x="228" y="75" font-family="Times New Roman, serif" font-size="12" font-weight="bold" fill="#059669">TCN: y = 2</text>
  <text x="107" y="146" font-family="Times New Roman, serif" font-size="12" font-style="italic" fill="#0f172a">O</text>
  <text x="170" y="202" text-anchor="middle" font-family="Times New Roman, serif" font-size="12" fill="#334155">Tiệm cận đứng x = 1 và tiệm cận ngang y = 2</text>
  <rect x="346" y="8" width="320" height="202" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
  <text x="506" y="24" text-anchor="middle" font-family="Times New Roman, serif" font-size="13" font-weight="bold" fill="#1e3a8a">TCĐ &amp; TCX: y = (x² - 2x + 3)/(x - 1)</text>
  <line x1="358" y1="124" x2="652" y2="124" stroke="#475569" stroke-width="1.2"/>
  <polygon points="652,124 645,120.5 645,127.5" fill="#475569"/>
  <line x1="465" y1="186" x2="465" y2="34" stroke="#475569" stroke-width="1.2"/>
  <polygon points="465,34 461.5,41 468.5,41" fill="#475569"/>
  <line x1="489" y1="34" x2="489" y2="186" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4,3"/>
  <line x1="429.0" y1="179.0" x2="573.0" y2="47.0" stroke="#7c3aed" stroke-width="1.4" stroke-dasharray="4,3"/>
  <path d="M 426.6,158.9 L 432.6,156.2 L 438.7,153.7 L 444.7,151.6 L 450.8,149.8 L 456.9,148.6 L 462.9,148.0 L 469.0,148.4 L 475.0,150.4 L 481.1,155.7 L 487.1,173.4" fill="none" stroke="#1d4ed8" stroke-width="2.3"/>
  <path d="M 491.0,44.0 L 497.0,55.2 L 503.1,60.4 L 509.1,64.2 L 515.2,67.3 L 521.3,70.1 L 527.3,72.6 L 533.4,75.0 L 539.4,77.2 L 545.5,79.4 L 551.6,81.5 L 557.6,83.5 L 563.7,85.6" fill="none" stroke="#1d4ed8" stroke-width="2.3"/>
  <text x="494" y="46" font-family="Times New Roman, serif" font-size="12" font-weight="bold" fill="#dc2626">TCĐ: x = 1</text>
  <text x="562" y="68" font-family="Times New Roman, serif" font-size="12" font-weight="bold" fill="#7c3aed">TCX: y = x - 1</text>
  <text x="452" y="138" font-family="Times New Roman, serif" font-size="12" font-style="italic" fill="#0f172a">O</text>
  <text x="506" y="202" text-anchor="middle" font-family="Times New Roman, serif" font-size="12" fill="#334155">Tiệm cận đứng x = 1 và tiệm cận xiên y = x - 1</text>
</svg>
  </div>
</div>
`
    },
    {
        "id": "BG_T12_C1_B4_B5",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Bài 4 & Bài 5. Khảo sát đồ thị và Ứng dụng thực tế",
        "summary": "Sơ đồ quy trình, ví dụ khảo sát đồ thị, ví dụ bài toán thực tế và hình minh họa.",
        "contentHTML": `
<div style="font-family:'Be Vietnam Pro','Segoe UI',sans-serif;color:#0f172a;">
  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#f5f3ff;border:1px solid #c4b5fd;border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:0.86rem;">
    <span style="background:#6d28d9;color:#fff;padding:3px 9px;border-radius:6px;font-weight:700;">Quy trình</span>
    <span>1. Tập xác định</span>
    <span><span style="white-space:nowrap;">$\to$</span></span>
    <span>2. Đạo hàm, tiệm cận &amp; bảng biến thiên</span>
    <span><span style="white-space:nowrap;">$\to$</span></span>
    <span>3. Vẽ đồ thị</span>
    <span><span style="white-space:nowrap;">$\to$</span></span>
    <span>4. Ứng dụng thực tế</span>
  </div>

  <ul style="line-height:1.75;">
    <li><b>Khảo sát &amp; vẽ đồ thị (Bài 4):</b> Tìm tập xác định, xét chiều biến thiên và cực trị qua đạo hàm, tìm đường tiệm cận (nếu có), lập bảng biến thiên rồi vẽ đồ thị đi qua các điểm đặc biệt.<br>
    <i>Ví dụ:</i> Với hàm số <span style="white-space:nowrap;">$y = x^3 - 3x + 1$</span> có tâm đối xứng <span style="white-space:nowrap;">$I(0; 1)$</span>, cực đại <span style="white-space:nowrap;">$(-1; 3)$</span> và cực tiểu <span style="white-space:nowrap;">$(1; -1)$</span> như đồ thị ở phần tổng quan.</li>
    <li><b>Ứng dụng thực tế (Bài 5):</b> Chọn biến số phù hợp kèm điều kiện thực tế <span style="white-space:nowrap;">$\to$</span> lập hàm số biểu diễn đại lượng cần tìm <span style="white-space:nowrap;">$\to$</span> tìm <span style="white-space:nowrap;">$\underset{D}{\operatorname{max}} f(x)$</span>, <span style="white-space:nowrap;">$\underset{D}{\operatorname{min}} f(x)$</span> trên miền hợp lệ.<br>
    <i>Ví dụ:</i> Một tấm bìa hình vuông cạnh <span style="white-space:nowrap;">$12\text{ cm}$</span> cắt 4 góc mỗi góc hình vuông cạnh <span style="white-space:nowrap;">$x\text{ cm}$</span> <span style="white-space:nowrap;">($0 &lt; x &lt; 6$)</span> gấp thành hộp không nắp có thể tích <span style="white-space:nowrap;">$V(x) = x(12 - 2x)^2$</span> (<span style="white-space:nowrap;">$\text{cm}^3$</span>). Khảo sát $V(x)$ trên $(0; 6)$ ta tìm được thể tích lớn nhất khi <span style="white-space:nowrap;">$x = 2\text{ cm}$</span> với <span style="white-space:nowrap;">$\underset{(0;6)}{\operatorname{max}} V(x) = 128\text{ cm}^3$</span>.</li>
  </ul>
</div>
`
    }
];
