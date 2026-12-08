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

  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;margin-bottom:16px;">
    <div style="background:#eff6ff;border:1.5px solid #93c5fd;border-radius:10px;padding:11px 13px;">
      <div style="font-weight:800;color:#1e3a8a;font-size:0.92rem;margin-bottom:6px;">1. Tính đơn điệu &amp; Cực trị</div>
      <div style="font-size:0.86rem;line-height:1.65;">
        • $y' \\ge 0$ trên $K$ (bằng $0$ tại hữu hạn điểm) $\\Rightarrow$ <b>đồng biến</b>.<br>
        • $y' \\le 0$ trên $K$ (bằng $0$ tại hữu hạn điểm) $\\Rightarrow$ <b>nghịch biến</b>.<br>
        • Đổi dấu $y'$ từ $+$ sang $-$ qua $x_0$ $\\Rightarrow$ <b>điểm cực đại</b> $x_0$.<br>
        • Đổi dấu $y'$ từ $-$ sang $+$ qua $x_0$ $\\Rightarrow$ <b>điểm cực tiểu</b> $x_0$.
      </div>
    </div>

    <div style="background:#ecfdf5;border:1.5px solid #6ee7b7;border-radius:10px;padding:11px 13px;">
      <div style="font-weight:800;color:#065f46;font-size:0.92rem;margin-bottom:6px;">2. GTLN – GTNN của hàm số</div>
      <div style="font-size:0.86rem;line-height:1.65;">
        • Hàm liên tục trên đoạn $[a; b]$ luôn tồn tại GTLN và GTNN.<br>
        • Tìm $x_i \\in (a; b)$ sao cho $f'(x_i) = 0$ hoặc $f'$ không xác định.<br>
        • So sánh $f(a)$, $f(b)$ và các $f(x_i)$ để kết luận $\\underset{[a;b]}{\\operatorname{max}} f(x)$, $\\underset{[a;b]}{\\operatorname{min}} f(x)$.
      </div>
    </div>

    <div style="background:#fffbeb;border:1.5px solid #fcd34d;border-radius:10px;padding:11px 13px;">
      <div style="font-weight:800;color:#92400e;font-size:0.92rem;margin-bottom:6px;">3. Các đường tiệm cận</div>
      <div style="font-size:0.86rem;line-height:1.65;">
        • <b>TCĐ:</b> $x = x_0$ khi $\\underset{x \\to x_0^+}{\\operatorname{lim}} y = \\pm\\infty$ hoặc $\\underset{x \\to x_0^-}{\\operatorname{lim}} y = \\pm\\infty$.<br>
        • <b>TCN:</b> $y = y_0$ khi $\\underset{x \\to +\\infty}{\\operatorname{lim}} y = y_0$ hoặc $\\underset{x \\to -\\infty}{\\operatorname{lim}} y = y_0$.<br>
        • <b>TCX:</b> $y = ax + b$ ($a \\neq 0$) khi $\\underset{x \\to \\pm\\infty}{\\operatorname{lim}} [y - (ax + b)] = 0$.
      </div>
    </div>

    <div style="background:#f5f3ff;border:1.5px solid #c4b5fd;border-radius:10px;padding:11px 13px;">
      <div style="font-weight:800;color:#5b21b6;font-size:0.92rem;margin-bottom:6px;">4. Khảo sát đồ thị &amp; Thực tế</div>
      <div style="font-size:0.86rem;line-height:1.65;">
        • <b>4 bước khảo sát:</b> TXĐ $\\to$ Sự biến thiên (đạo hàm, tiệm cận, BBT) $\\to$ Đồ thị $\\to$ Nhận xét.<br>
        • <b>Bài toán thực tế:</b> Đặt ẩn &amp; điều kiện $\\to$ Lập hàm $f(x)$ $\\to$ Tìm $\\underset{D}{\\operatorname{max}} f(x)$ / $\\underset{D}{\\operatorname{min}} f(x)$.
      </div>
    </div>
  </div>

  <div style="font-weight:800;color:#1e3a8a;margin-bottom:6px;">📊 Bảng đối chiếu khái niệm chuẩn SGK &amp; hình minh họa trực quan</div>
  <div style="overflow-x:auto;margin-bottom:14px;">
    <table style="width:100%;border-collapse:collapse;background:#ffffff;font-size:0.87rem;">
      <thead>
        <tr style="background:#eff6ff;color:#1e3a8a;">
          <th style="border:1px solid #cbd5e1;padding:8px 10px;text-align:left;width:24%;">Khái niệm &amp; Hình minh họa</th>
          <th style="border:1px solid #cbd5e1;padding:8px 10px;text-align:left;width:42%;">Kí hiệu &amp; quy tắc chuẩn SGK</th>
          <th style="border:1px solid #cbd5e1;padding:8px 10px;text-align:left;width:34%;">Lỗi thường gặp cần tránh</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;">
            <b>Tính đơn điệu</b><br>
            <svg viewBox="0 0 150 85" style="width:145px;height:auto;margin-top:6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
              <line x1="12" y1="72" x2="138" y2="72" stroke="#475569" stroke-width="1.1"/>
              <line x1="22" y1="78" x2="22" y2="10" stroke="#475569" stroke-width="1.1"/>
              <path d="M 32,64 Q 78,52 128,18" fill="none" stroke="#1d4ed8" stroke-width="2"/>
              <text x="128" y="83" font-family="Times New Roman, serif" font-size="11" font-style="italic">x</text>
              <text x="27" y="18" font-family="Times New Roman, serif" font-size="11" font-style="italic">y</text>
              <text x="82" y="34" font-family="Times New Roman, serif" font-size="10.5" fill="#1d4ed8">Đồng biến</text>
            </svg>
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.6;">
            Hàm số $y = f(x)$ đồng biến trên tập $K$ nếu $\\forall x_1, x_2 \\in K, x_1 &lt; x_2 \\Rightarrow f(x_1) &lt; f(x_2)$. Nếu $f'(x) &gt; 0$ trên $K$ thì hàm số đồng biến trên $K$; nếu $f'(x) &lt; 0$ trên $K$ thì hàm số nghịch biến trên $K$.
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.55;">
            Kết luận hàm số đồng biến trên hợp hai khoảng rời nhau như $(-\\infty; -1) \\cup (1; +\\infty)$ thay vì viết tách từng khoảng.
          </td>
        </tr>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;">
            <b>Điểm cực trị &amp; Giá trị cực trị</b><br>
            <svg viewBox="0 0 150 85" style="width:145px;height:auto;margin-top:6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
              <line x1="12" y1="68" x2="138" y2="68" stroke="#475569" stroke-width="1.1"/>
              <line x1="22" y1="78" x2="22" y2="10" stroke="#475569" stroke-width="1.1"/>
              <path d="M 28,62 Q 52,16 76,42 T 130,24" fill="none" stroke="#1d4ed8" stroke-width="2"/>
              <circle cx="52" cy="24" r="3.2" fill="#dc2626"/>
              <circle cx="76" cy="42" r="3.2" fill="#059669"/>
              <text x="40" y="16" font-family="Times New Roman, serif" font-size="10.5" font-weight="bold" fill="#dc2626">CĐ</text>
              <text x="72" y="56" font-family="Times New Roman, serif" font-size="10.5" font-weight="bold" fill="#059669">CT</text>
            </svg>
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.6;">
            Điểm cực trị của hàm số là $x_0$; giá trị cực trị (cực đại/cực tiểu) là $f(x_0)$. Điểm cực trị của đồ thị hàm số là điểm $M(x_0; f(x_0))$.
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.55;">
            Nhầm $x_0$ với $f(x_0)$ khi đề hỏi "giá trị cực tiểu", hoặc cho rằng $f'(x_0) = 0$ luôn có cực trị.
          </td>
        </tr>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;">
            <b>GTLN và GTNN</b><br>
            <svg viewBox="0 0 150 85" style="width:145px;height:auto;margin-top:6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
              <line x1="12" y1="72" x2="138" y2="72" stroke="#475569" stroke-width="1.1"/>
              <line x1="22" y1="78" x2="22" y2="10" stroke="#475569" stroke-width="1.1"/>
              <path d="M 38,56 Q 66,18 94,52 T 124,26" fill="none" stroke="#059669" stroke-width="2"/>
              <line x1="38" y1="10" x2="38" y2="76" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3,2"/>
              <line x1="124" y1="10" x2="124" y2="76" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3,2"/>
              <text x="34" y="83" font-family="Times New Roman, serif" font-size="10.5" font-style="italic">a</text>
              <text x="120" y="83" font-family="Times New Roman, serif" font-size="10.5" font-style="italic">b</text>
            </svg>
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.6;">
            $M = \\underset{x \\in D}{\\operatorname{max}} f(x)$ nếu $f(x) \\le M$ với mọi $x \\in D$ và tồn tại $x_0 \\in D$ sao cho $f(x_0) = M$. Tương tự cho $\\underset{x \\in D}{\\operatorname{min}} f(x)$.
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.55;">
            Quên kiểm tra điều kiện tồn tại $x_0 \\in D$ hoặc lấy giá trị $x_i$ nằm ngoài đoạn $[a; b]$.
          </td>
        </tr>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;">
            <b>Đường tiệm cận</b><br>
            <svg viewBox="0 0 150 85" style="width:145px;height:auto;margin-top:6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
              <line x1="12" y1="68" x2="138" y2="68" stroke="#475569" stroke-width="1.1"/>
              <line x1="24" y1="78" x2="24" y2="10" stroke="#475569" stroke-width="1.1"/>
              <line x1="84" y1="14" x2="84" y2="76" stroke="#dc2626" stroke-width="1.1" stroke-dasharray="3,2"/>
              <line x1="16" y1="36" x2="136" y2="36" stroke="#059669" stroke-width="1.1" stroke-dasharray="3,2"/>
              <path d="M 32,16 Q 60,32 78,34" fill="none" stroke="#1d4ed8" stroke-width="1.9"/>
              <path d="M 90,38 Q 110,42 132,74" fill="none" stroke="#1d4ed8" stroke-width="1.9"/>
            </svg>
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.6;">
            Với $y = \\frac{ax+b}{cx+d}$ ($c \\neq 0, ad - bc \\neq 0$): TCĐ là $x = -\\frac{d}{c}$, TCN là $y = \\frac{a}{c}$.
          </td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;vertical-align:top;line-height:1.55;">
            Kết luận nhầm nghiệm của mẫu là TCĐ khi tử cũng triệt tiêu cùng bậc hoặc giới hạn tiến tới hằng số hữu hạn.
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <div style="font-weight:800;color:#1e3a8a;margin-bottom:6px;">📈 Đồ thị minh họa trực quan hàm bậc ba $y = x^3 - 3x + 1$</div>
  <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;padding:12px;text-align:center;">
<svg viewBox="0 0 460 280" style="max-width:460px;width:100%;height:auto;display:inline-block;background:#fff;border-radius:8px;">
  <line x1="56" y1="157.4" x2="432" y2="157.4" stroke="#475569" stroke-width="1.4"/>
  <polygon points="432,157.4 424,153.4 424,161.4" fill="#475569"/>
  <line x1="243.0" y1="252" x2="243.0" y2="20" stroke="#475569" stroke-width="1.4"/>
  <polygon points="243.0,20 239.0,28 247.0,28" fill="#475569"/>
  <text x="424" y="173.4" font-family="Times New Roman, serif" font-size="14" font-style="italic" fill="#0f172a">x</text>
  <text x="253.0" y="28" font-family="Times New Roman, serif" font-size="14" font-style="italic" fill="#0f172a">y</text>
  <text x="228.0" y="172.4" font-family="Times New Roman, serif" font-size="14" font-style="italic" fill="#0f172a">O</text>
  <line x1="156.0" y1="86.0" x2="156.0" y2="157.4" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4,3"/>
  <line x1="156.0" y1="86.0" x2="243.0" y2="86.0" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4,3"/>
  <line x1="330.0" y1="181.3" x2="330.0" y2="157.4" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4,3"/>
  <line x1="330.0" y1="181.3" x2="243.0" y2="181.3" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4,3"/>
  <path d="M 56.0,216.7 L 58.3,209.9 L 60.7,203.3 L 63.0,196.9 L 65.3,190.7 L 67.7,184.7 L 70.0,178.9 L 72.4,173.3 L 74.7,167.9 L 77.0,162.8 L 79.4,157.8 L 81.7,153.0 L 84.1,148.4 L 86.4,144.0 L 88.7,139.8 L 91.1,135.8 L 93.4,131.9 L 95.7,128.2 L 98.1,124.7 L 100.4,121.4 L 102.8,118.3 L 105.1,115.3 L 107.4,112.4 L 109.8,109.8 L 112.1,107.3 L 114.4,104.9 L 116.8,102.7 L 119.1,100.7 L 121.5,98.7 L 123.8,97.0 L 126.1,95.4 L 128.5,93.9 L 130.8,92.6 L 133.1,91.3 L 135.5,90.3 L 137.8,89.3 L 140.2,88.5 L 142.5,87.8 L 144.8,87.2 L 147.2,86.7 L 149.5,86.4 L 151.8,86.1 L 154.2,86.0 L 156.5,86.0 L 158.8,86.0 L 161.2,86.2 L 163.5,86.5 L 165.9,86.8 L 168.2,87.3 L 170.5,87.8 L 172.9,88.5 L 175.2,89.2 L 177.6,90.0 L 179.9,90.8 L 182.2,91.8 L 184.6,92.8 L 186.9,93.9 L 189.2,95.1 L 191.6,96.3 L 193.9,97.6 L 196.2,98.9 L 198.6,100.3 L 200.9,101.7 L 203.3,103.2 L 205.6,104.8 L 207.9,106.4 L 210.3,108.0 L 212.6,109.7 L 214.9,111.4 L 217.3,113.1 L 219.6,114.9 L 222.0,116.7 L 224.3,118.5 L 226.6,120.3 L 229.0,122.2 L 231.3,124.1 L 233.7,126.0 L 236.0,127.9 L 238.3,129.8 L 240.7,131.7 L 243.0,133.6 L 245.3,135.5 L 247.7,137.5 L 250.0,139.4 L 252.3,141.3 L 254.7,143.2 L 257.0,145.0 L 259.4,146.9 L 261.7,148.8 L 264.0,150.6 L 266.4,152.4 L 268.7,154.1 L 271.1,155.9 L 273.4,157.6 L 275.7,159.2 L 278.1,160.9 L 280.4,162.5 L 282.7,164.0 L 285.1,165.5 L 287.4,166.9 L 289.8,168.3 L 292.1,169.7 L 294.4,171.0 L 296.8,172.2 L 299.1,173.3 L 301.4,174.4 L 303.8,175.4 L 306.1,176.4 L 308.5,177.3 L 310.8,178.1 L 313.1,178.8 L 315.5,179.4 L 317.8,179.9 L 320.1,180.4 L 322.5,180.8 L 324.8,181.0 L 327.2,181.2 L 329.5,181.3 L 331.8,181.2 L 334.2,181.1 L 336.5,180.9 L 338.8,180.5 L 341.2,180.0 L 343.5,179.5 L 345.9,178.8 L 348.2,177.9 L 350.5,177.0 L 352.9,175.9 L 355.2,174.7 L 357.5,173.3 L 359.9,171.9 L 362.2,170.2 L 364.6,168.5 L 366.9,166.6 L 369.2,164.5 L 371.6,162.3 L 373.9,160.0 L 376.2,157.5 L 378.6,154.8 L 380.9,152.0 L 383.2,149.0 L 385.6,145.8 L 387.9,142.5 L 390.3,139.0 L 392.6,135.3 L 394.9,131.5 L 397.3,127.4 L 399.6,123.2 L 401.9,118.8 L 404.3,114.2 L 406.6,109.4 L 409.0,104.5 L 411.3,99.3 L 413.6,93.9 L 416.0,88.4 L 418.3,82.6 L 420.6,76.6 L 423.0,70.4 L 425.3,64.0 L 427.7,57.3 L 430.0,50.5" fill="none" stroke="#1d4ed8" stroke-width="2.4" stroke-linejoin="round"/>
  <circle cx="156.0" cy="86.0" r="4.2" fill="#dc2626"/>
  <text x="112.0" y="78.0" font-family="Times New Roman, serif" font-size="13" font-weight="bold" fill="#dc2626">CĐ(-1; 3)</text>
  <circle cx="330.0" cy="181.3" r="4.2" fill="#059669"/>
  <text x="338.0" y="196.3" font-family="Times New Roman, serif" font-size="13" font-weight="bold" fill="#059669">CT(1; -1)</text>
  <text x="149.0" y="172.4" font-family="Times New Roman, serif" font-size="12.5" fill="#334155">-1</text>
  <text x="327.0" y="172.4" font-family="Times New Roman, serif" font-size="12.5" fill="#334155">1</text>
  <text x="230.0" y="90.0" font-family="Times New Roman, serif" font-size="12.5" fill="#334155">3</text>
  <text x="224.0" y="185.3" font-family="Times New Roman, serif" font-size="12.5" fill="#334155">-1</text>
  <text x="230.0" y="137.6" font-family="Times New Roman, serif" font-size="12.5" fill="#334155">1</text>
</svg>
    <div style="font-size:0.84rem;color:#475569;margin-top:6px;">Hàm số đồng biến trên $(-\\infty; -1)$ và $(1; +\\infty)$, nghịch biến trên $(-1; 1)$, tâm đối xứng $I(0; 1)$.</div>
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
    <span>$\\to$</span>
    <span>Lập bảng biến thiên</span>
    <span>$\\to$</span>
    <span>Kết luận đơn điệu &amp; cực trị</span>
  </div>

  <ul style="line-height:1.65;">
    <li><b>Tính đơn điệu:</b> Cho hàm số $y = f(x)$ có đạo hàm trên tập $K$. Nếu $f'(x) &gt; 0$ với mọi $x \\in K$ thì hàm số <b>đồng biến</b> trên $K$; nếu $f'(x) &lt; 0$ với mọi $x \\in K$ thì hàm số <b>nghịch biến</b> trên $K$.</li>
    <li><b>Cực trị:</b> Nếu $f'(x)$ đổi dấu từ dương sang âm khi $x$ đi qua $x_0$ (từ trái sang phải) thì $x_0$ là <b>điểm cực đại</b>; nếu đổi dấu từ âm sang dương qua $x_0$ thì $x_0$ là <b>điểm cực tiểu</b>.</li>
  </ul>

  <div style="font-weight:700;color:#1e3a8a;margin:10px 0 6px;">Ví dụ: Xét sự biến thiên và cực trị của hàm số $y = x^3 - 3x + 1$</div>
  <p style="margin:0 0 8px;font-size:0.9rem;">Tập xác định: $\\mathbb{R}$. Ta có $y' = 3x^2 - 3$; $y' = 0 \\Leftrightarrow x = -1$ hoặc $x = 1$.</p>

  <div style="overflow-x:auto;margin-bottom:10px;">
    <table style="width:100%;border-collapse:collapse;background:#ffffff;text-align:center;font-family:'Times New Roman',Times,serif;font-size:1.02rem;border:1.5px solid #334155;">
      <thead>
        <tr style="background:#f8fafc;">
          <th style="border:1px solid #475569;padding:8px 10px;width:14%;font-style:italic;">x</th>
          <th style="border:1px solid #475569;padding:8px 10px;">$-\\infty$</th>
          <th style="border:1px solid #475569;padding:8px 10px;"></th>
          <th style="border:1px solid #475569;padding:8px 10px;">$-1$</th>
          <th style="border:1px solid #475569;padding:8px 10px;"></th>
          <th style="border:1px solid #475569;padding:8px 10px;">$1$</th>
          <th style="border:1px solid #475569;padding:8px 10px;"></th>
          <th style="border:1px solid #475569;padding:8px 10px;">$+\\infty$</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="border:1px solid #475569;padding:8px 10px;font-weight:bold;font-style:italic;">y'</td>
          <td style="border:1px solid #475569;padding:8px 10px;"></td>
          <td style="border:1px solid #475569;padding:8px 10px;color:#059669;font-weight:bold;">$+$</td>
          <td style="border:1px solid #475569;padding:8px 10px;font-weight:bold;">$0$</td>
          <td style="border:1px solid #475569;padding:8px 10px;color:#dc2626;font-weight:bold;">$-$</td>
          <td style="border:1px solid #475569;padding:8px 10px;font-weight:bold;">$0$</td>
          <td style="border:1px solid #475569;padding:8px 10px;color:#059669;font-weight:bold;">$+$</td>
          <td style="border:1px solid #475569;padding:8px 10px;"></td>
        </tr>
        <tr style="height:86px;">
          <td style="border:1px solid #475569;padding:8px 10px;font-weight:bold;font-style:italic;">y</td>
          <td style="border:1px solid #475569;padding:8px 10px;vertical-align:bottom;">$-\\infty$</td>
          <td style="border:1px solid #475569;padding:8px 10px;vertical-align:middle;color:#1d4ed8;font-size:1.3rem;">$\\nearrow$</td>
          <td style="border:1px solid #475569;padding:8px 10px;vertical-align:top;font-weight:bold;">$3$</td>
          <td style="border:1px solid #475569;padding:8px 10px;vertical-align:middle;color:#dc2626;font-size:1.3rem;">$\\searrow$</td>
          <td style="border:1px solid #475569;padding:8px 10px;vertical-align:bottom;font-weight:bold;">$-1$</td>
          <td style="border:1px solid #475569;padding:8px 10px;vertical-align:middle;color:#1d4ed8;font-size:1.3rem;">$\\nearrow$</td>
          <td style="border:1px solid #475569;padding:8px 10px;vertical-align:top;">$+\\infty$</td>
        </tr>
      </tbody>
    </table>
  </div>
  <p style="margin:0;font-size:0.9rem;"><b>Kết luận:</b> Hàm số đồng biến trên các khoảng $(-\\infty; -1)$ và $(1; +\\infty)$; nghịch biến trên khoảng $(-1; 1)$. Hàm số đạt cực đại tại $x = -1$ với $y_{\\text{CĐ}} = 3$ và đạt cực tiểu tại $x = 1$ với $y_{\\text{CT}} = -1$.</p>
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
    <span>Tìm $x_i \\in (a; b)$ làm $f'(x_i) = 0$ hoặc không xác định</span>
    <span>$\\to$</span>
    <span>Tính $f(a), f(b), f(x_i)$</span>
    <span>$\\to$</span>
    <span>Chọn $\\underset{[a;b]}{\\operatorname{max}} f(x)$, $\\underset{[a;b]}{\\operatorname{min}} f(x)$</span>
  </div>

  <ul style="line-height:1.65;">
    <li><b>Định lí:</b> Mọi hàm số liên tục trên đoạn $[a; b]$ đều có giá trị lớn nhất và giá trị nhỏ nhất trên đoạn đó.</li>
    <li><b>Ví dụ:</b> Tìm giá trị lớn nhất và giá trị nhỏ nhất của hàm số $f(x) = x^2 - 2x + 3$ trên đoạn $[-1; 2]$.<br>
    Ta có $f'(x) = 2x - 2$; $f'(x) = 0 \\Leftrightarrow x = 1 \\in (-1; 2)$.<br>
    Tính các giá trị: $f(-1) = 6$, $f(1) = 2$, $f(2) = 3$.<br>
    Vậy $\\underset{[-1;2]}{\\operatorname{max}} f(x) = 6$ (tại $x = -1$) và $\\underset{[-1;2]}{\\operatorname{min}} f(x) = 2$ (tại $x = 1$).</li>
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
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-bottom:12px;font-size:0.86rem;">
    <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:9px 11px;">
      <b>Tiệm cận đứng:</b> $x = x_0$ khi $\\underset{x \\to x_0^+}{\\operatorname{lim}} y = \\pm\\infty$ hoặc $\\underset{x \\to x_0^-}{\\operatorname{lim}} y = \\pm\\infty$.
    </div>
    <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:8px;padding:9px 11px;">
      <b>Tiệm cận ngang:</b> $y = y_0$ khi $\\underset{x \\to +\\infty}{\\operatorname{lim}} y = y_0$ hoặc $\\underset{x \\to -\\infty}{\\operatorname{lim}} y = y_0$.
    </div>
    <div style="background:#f5f3ff;border:1px solid #c4b5fd;border-radius:8px;padding:9px 11px;">
      <b>Tiệm cận xiên:</b> $y = ax + b$ ($a \\neq 0$) khi $\\underset{x \\to \\pm\\infty}{\\operatorname{lim}} [y - (ax + b)] = 0$.
    </div>
  </div>

  <ul style="line-height:1.65;margin-bottom:12px;">
    <li><b>Dạng 1 (Hàm phân thức $y = \\frac{2x+1}{x-2}$):</b> Có tiệm cận đứng $x = 2$ (vì $\\underset{x \\to 2^+}{\\operatorname{lim}} y = +\\infty$) và tiệm cận ngang $y = 2$ (vì $\\underset{x \\to \\pm\\infty}{\\operatorname{lim}} y = 2$).</li>
    <li><b>Dạng 2 (Hàm phân thức $y = \\frac{x+1}{x^2+1}$):</b> Có tiệm cận ngang $y = 0$ (vì $\\underset{x \\to \\pm\\infty}{\\operatorname{lim}} y = 0$); mẫu $x^2 + 1 &gt; 0$ nên không có tiệm cận đứng.</li>
    <li><b>Dạng 3 (Hàm phân thức $y = \\frac{x^2 - 2x + 3}{x - 1} = (x - 1) + \\frac{2}{x - 1}$):</b> Có tiệm cận đứng $x = 1$ và tiệm cận xiên $y = x - 1$ (vì $\\underset{x \\to \\pm\\infty}{\\operatorname{lim}} [y - (x - 1)] = 0$).</li>
  </ul>

  <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;padding:10px;text-align:center;">
<svg viewBox="0 0 690 220" style="max-width:690px;width:100%;height:auto;display:inline-block;background:#fff;border-radius:8px;">
  <rect x="12" y="10" width="212" height="200" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
  <text x="118" y="25" text-anchor="middle" font-family="Times New Roman, serif" font-size="12.5" font-weight="bold" fill="#1e3a8a">1. TCN &amp; TCĐ: y = (2x+1)/(x-2)</text>
  <line x1="22" y1="118" x2="214" y2="118" stroke="#475569" stroke-width="1.2"/>
  <line x1="105" y1="186" x2="105" y2="34" stroke="#475569" stroke-width="1.2"/>
  <line x1="152" y1="34" x2="152" y2="186" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="4,3"/>
  <line x1="22" y1="82" x2="214" y2="82" stroke="#059669" stroke-width="1.2" stroke-dasharray="4,3"/>
  <path d="M 62.7,105.7 L 64.6,106.2 L 66.6,106.8 L 68.5,107.3 L 70.5,108.0 L 72.4,108.6 L 74.4,109.3 L 76.3,110.0 L 78.3,110.7 L 80.2,111.5 L 82.2,112.3 L 84.1,113.2 L 86.1,114.1 L 88.0,115.1 L 90.0,116.1 L 91.9,117.2 L 93.9,118.4 L 95.8,119.7 L 97.8,121.0 L 99.7,122.5 L 101.7,124.0 L 103.6,125.7 L 105.6,127.6 L 107.5,129.6 L 109.5,131.7 L 111.4,134.1 L 113.4,136.8 L 115.3,139.7 L 117.3,142.9 L 119.2,146.5 L 121.2,150.6 L 123.1,155.3 L 125.1,160.6 L 127.0,166.7 L 129.0,173.9 L 130.9,182.4" fill="none" stroke="#1d4ed8" stroke-width="2.2"/>
  <path d="M 188.7,24.3 L 190.6,27.2 L 192.6,29.9 L 194.5,32.3 L 196.5,34.4 L 198.4,36.4 L 200.4,38.3 L 202.3,40.0 L 204.3,41.5 L 206.2,43.0 L 208.2,44.3 L 210.1,45.6 L 212.1,46.8" fill="none" stroke="#1d4ed8" stroke-width="2.2"/>
  <text x="155" y="45" font-family="Times New Roman, serif" font-size="11.5" font-weight="bold" fill="#dc2626">x = 2</text>
  <text x="166" y="78" font-family="Times New Roman, serif" font-size="11.5" font-weight="bold" fill="#059669">y = 2</text>
  <text x="118" y="203" text-anchor="middle" font-family="Times New Roman, serif" font-size="11.5" fill="#334155">TCĐ: x = 2; TCN: y = 2</text>
  <rect x="236" y="10" width="212" height="200" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
  <text x="342" y="25" text-anchor="middle" font-family="Times New Roman, serif" font-size="12.5" font-weight="bold" fill="#1e3a8a">2. TCN: y = (x+1)/(x²+1)</text>
  <line x1="244" y1="112" x2="438" y2="112" stroke="#059669" stroke-width="1.5" stroke-dasharray="4,3"/>
  <line x1="342" y1="186" x2="342" y2="34" stroke="#475569" stroke-width="1.2"/>
  <path d="M 258.0,124.0 L 259.9,124.2 L 261.8,124.3 L 263.7,124.5 L 265.6,124.7 L 267.4,124.8 L 269.3,125.0 L 271.2,125.1 L 273.1,125.3 L 275.0,125.5 L 276.9,125.6 L 278.8,125.8 L 280.7,125.9 L 282.5,126.0 L 284.4,126.2 L 286.3,126.3 L 288.2,126.4 L 290.1,126.4 L 292.0,126.5 L 293.9,126.5 L 295.8,126.5 L 297.6,126.4 L 299.5,126.3 L 301.4,126.1 L 303.3,125.8 L 305.2,125.4 L 307.1,124.9 L 309.0,124.2 L 310.9,123.4 L 312.7,122.3 L 314.6,121.0 L 316.5,119.3 L 318.4,117.3 L 320.3,114.7 L 322.2,111.7 L 324.1,108.0 L 326.0,103.6 L 327.8,98.4 L 329.7,92.3 L 331.6,85.5 L 333.5,77.9 L 335.4,69.7 L 337.3,61.3 L 339.2,53.1 L 341.1,45.5 L 342.9,38.9 L 358.0,35.2 L 359.9,38.4 L 361.8,41.7 L 363.7,45.0 L 365.6,48.2 L 367.5,51.3 L 369.4,54.3 L 371.3,57.1 L 373.1,59.7 L 375.0,62.2 L 376.9,64.5 L 378.8,66.7 L 380.7,68.7 L 382.6,70.6 L 384.5,72.3 L 386.4,73.9 L 388.2,75.5 L 390.1,76.9 L 392.0,78.2 L 393.9,79.5 L 395.8,80.6 L 397.7,81.7 L 399.6,82.8 L 401.5,83.7 L 403.3,84.6 L 405.2,85.5 L 407.1,86.3 L 409.0,87.1 L 410.9,87.8 L 412.8,88.5 L 414.7,89.2 L 416.6,89.8 L 418.4,90.4 L 420.3,90.9 L 422.2,91.5 L 424.1,92.0 L 426.0,92.5" fill="none" stroke="#1d4ed8" stroke-width="2.2"/>
  <text x="394" y="107" font-family="Times New Roman, serif" font-size="11.5" font-weight="bold" fill="#059669">y = 0 (TCN)</text>
  <text x="342" y="203" text-anchor="middle" font-family="Times New Roman, serif" font-size="11.5" fill="#334155">TCN: y = 0; Không có TCĐ</text>
  <rect x="460" y="10" width="212" height="200" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
  <text x="566" y="25" text-anchor="middle" font-family="Times New Roman, serif" font-size="12.5" font-weight="bold" fill="#1e3a8a">3. TCX &amp; TCĐ: y = (x²-2x+3)/(x-1)</text>
  <line x1="468" y1="118" x2="664" y2="118" stroke="#475569" stroke-width="1.2"/>
  <line x1="548" y1="186" x2="548" y2="34" stroke="#475569" stroke-width="1.2"/>
  <line x1="572.0" y1="34" x2="572.0" y2="186" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="4,3"/>
  <line x1="485" y1="184" x2="652" y2="36" stroke="#7c3aed" stroke-width="1.3" stroke-dasharray="4,3"/>
  <path d="M 520.2,185.9 L 521.7,185.1 L 523.3,184.3 L 524.9,183.6 L 526.4,182.9 L 528.0,182.3 L 529.6,181.8 L 531.2,181.3 L 532.7,180.9 L 534.3,180.6 L 535.9,180.3 L 537.4,180.2 L 539.0,180.2 L 540.6,180.4 L 542.1,180.7 L 543.7,181.3 L 545.3,182.0 L 546.8,183.0 L 548.4,184.4" fill="none" stroke="#1d4ed8" stroke-width="2.2"/>
  <path d="M 587.1,34.2 L 588.6,39.0 L 590.0,42.9 L 591.5,46.0 L 593.0,48.4 L 594.4,50.4 L 595.9,51.9 L 597.4,53.1 L 598.8,54.1 L 600.3,54.7 L 601.8,55.2 L 603.2,55.6 L 604.7,55.7 L 606.2,55.8 L 607.7,55.7 L 609.1,55.5 L 610.6,55.3 L 612.1,54.9 L 613.5,54.5 L 615.0,54.0 L 616.5,53.5 L 617.9,52.9 L 619.4,52.3 L 620.9,51.6 L 622.4,50.9 L 623.8,50.1 L 625.3,49.3 L 626.8,48.5 L 628.2,47.7 L 629.7,46.8 L 631.2,45.9 L 632.6,45.0 L 634.1,44.1 L 635.6,43.1 L 637.0,42.1 L 638.5,41.2 L 640.0,40.1 L 641.5,39.1 L 642.9,38.1 L 644.4,37.1 L 645.9,36.0 L 647.3,34.9" fill="none" stroke="#1d4ed8" stroke-width="2.2"/>
  <text x="576.0" y="46" font-family="Times New Roman, serif" font-size="11.5" font-weight="bold" fill="#dc2626">x = 1</text>
  <text x="614" y="60" font-family="Times New Roman, serif" font-size="11.5" font-weight="bold" fill="#7c3aed">y = x - 1</text>
  <text x="566" y="203" text-anchor="middle" font-family="Times New Roman, serif" font-size="11.5" fill="#334155">TCĐ: x = 1; TCX: y = x - 1</text>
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
        "summary": "Sơ đồ quy trình khảo sát sự biến thiên, vẽ đồ thị và giải toán tối ưu thực tiễn.",
        "contentHTML": `
<div style="font-family:'Be Vietnam Pro','Segoe UI',sans-serif;color:#0f172a;">
  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#f5f3ff;border:1px solid #c4b5fd;border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:0.86rem;">
    <span style="background:#6d28d9;color:#fff;padding:3px 9px;border-radius:6px;font-weight:700;">Quy trình</span>
    <span>1. Tập xác định</span>
    <span>$\\to$</span>
    <span>2. Đạo hàm, tiệm cận &amp; bảng biến thiên</span>
    <span>$\\to$</span>
    <span>3. Vẽ đồ thị</span>
    <span>$\\to$</span>
    <span>4. Ứng dụng thực tế</span>
  </div>

  <ul style="line-height:1.65;">
    <li><b>Khảo sát &amp; vẽ đồ thị:</b> Xác định tập xác định, xét chiều biến thiên và cực trị qua đạo hàm, tìm các đường tiệm cận (nếu có), lập bảng biến thiên rồi vẽ đồ thị đi qua các điểm đặc biệt.</li>
    <li><b>Ứng dụng thực tế (Bài 5):</b> Chọn biến số phù hợp kèm điều kiện thực tế $\\to$ lập hàm số biểu diễn đại lượng cần tìm (diện tích, thể tích, chi phí, lợi nhuận...) $\\to$ khảo sát / tìm $\\underset{D}{\\operatorname{max}} f(x)$, $\\underset{D}{\\operatorname{min}} f(x)$ trên miền hợp lệ.</li>
  </ul>
</div>
`
    }
];
