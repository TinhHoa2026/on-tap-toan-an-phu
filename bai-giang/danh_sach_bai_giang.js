window.LECTURE_LIBRARY = [
    {
        "id": "BG_T12_C1_TONG_QUAN",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Sơ đồ tư duy & Bảng trực quan Chương 1: Ứng dụng đạo hàm",
        "summary": "Sơ đồ tư duy phân nhánh trực quan, bảng chuẩn SGK (GDPT 2018), bảng biến thiên và đồ thị minh họa.",
        "contentHTML": `
<div style="font-family:'Be Vietnam Pro','Segoe UI',sans-serif;color:#0f172a;">
  <div style="background:linear-gradient(135deg,#1e3a8a,#2563eb);color:#fff;padding:12px 16px;border-radius:10px;margin-bottom:14px;">
    <div style="font-weight:800;font-size:1rem;">🧠 SƠ ĐỒ TƯ DUY CHƯƠNG 1: ỨNG DỤNG ĐẠO HÀM ĐỂ KHẢO SÁT HÀM SỐ</div>
    <div style="font-size:0.84rem;opacity:0.92;margin-top:2px;">Chuẩn SGK Toán 12 (CT GDPT 2018 – Kết nối tri thức với cuộc sống)</div>
  </div>

  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;margin-bottom:16px;">
    <div style="background:#eff6ff;border:1.5px solid #93c5fd;border-radius:10px;padding:11px 13px;">
      <div style="font-weight:800;color:#1e3a8a;font-size:0.92rem;margin-bottom:6px;">1. Tính đơn điệu &amp; Cực trị</div>
      <div style="font-size:0.86rem;line-height:1.55;">
        • $y' \\ge 0$ trên $K$ (bằng $0$ tại hữu hạn điểm) $\\Rightarrow$ <b>đồng biến</b>.<br>
        • $y' \\le 0$ trên $K$ (bằng $0$ tại hữu hạn điểm) $\\Rightarrow$ <b>nghịch biến</b>.<br>
        • Đổi dấu $y'$ từ $+$ sang $-$ qua $x_0$ $\\Rightarrow$ <b>điểm cực đại</b> $x_0$.<br>
        • Đổi dấu $y'$ từ $-$ sang $+$ qua $x_0$ $\\Rightarrow$ <b>điểm cực tiểu</b> $x_0$.
      </div>
    </div>

    <div style="background:#ecfdf5;border:1.5px solid #6ee7b7;border-radius:10px;padding:11px 13px;">
      <div style="font-weight:800;color:#065f46;font-size:0.92rem;margin-bottom:6px;">2. GTLN – GTNN của hàm số</div>
      <div style="font-size:0.86rem;line-height:1.55;">
        • Hàm liên tục trên đoạn $[a; b]$ luôn có GTLN và GTNN.<br>
        • Tìm $x_i \\in (a; b)$ để $f'(x_i) = 0$ hoặc $f'$ không xác định.<br>
        • So sánh $f(a)$, $f(b)$ và các $f(x_i)$ để kết luận $\\max_{[a;b]} f$, $\\min_{[a;b]} f$.
      </div>
    </div>

    <div style="background:#fffbeb;border:1.5px solid #fcd34d;border-radius:10px;padding:11px 13px;">
      <div style="font-weight:800;color:#92400e;font-size:0.92rem;margin-bottom:6px;">3. Các đường tiệm cận</div>
      <div style="font-size:0.86rem;line-height:1.55;">
        • <b>TCĐ:</b> $x = x_0$ khi $\\lim_{x \\to x_0^+} y = \\pm\\infty$ hoặc $\\lim_{x \\to x_0^-} y = \\pm\\infty$.<br>
        • <b>TCN:</b> $y = y_0$ khi $\\lim_{x \\to +\\infty} y = y_0$ hoặc $\\lim_{x \\to -\\infty} y = y_0$.<br>
        • <b>TCX:</b> $y = ax + b$ ($a \\neq 0$) khi $\\lim_{x \\to \\pm\\infty} [y - (ax + b)] = 0$.
      </div>
    </div>

    <div style="background:#f5f3ff;border:1.5px solid #c4b5fd;border-radius:10px;padding:11px 13px;">
      <div style="font-weight:800;color:#5b21b6;font-size:0.92rem;margin-bottom:6px;">4. Khảo sát đồ thị &amp; Thực tế</div>
      <div style="font-size:0.86rem;line-height:1.55;">
        • <b>4 bước khảo sát:</b> TXĐ $\\to$ Sự biến thiên (đạo hàm, tiệm cận, BBT) $\\to$ Đồ thị $\\to$ Nhận xét.<br>
        • <b>Bài toán thực tế:</b> Đặt ẩn &amp; điều kiện $\\to$ Lập hàm $f(x)$ $\\to$ Tìm max/min.
      </div>
    </div>
  </div>

  <div style="font-weight:800;color:#1e3a8a;margin-bottom:6px;">📊 Bảng đối chiếu khái niệm chuẩn SGK &amp; lỗi thường gặp</div>
  <div style="overflow-x:auto;margin-bottom:14px;">
    <table style="width:100%;border-collapse:collapse;background:#ffffff;font-size:0.88rem;">
      <thead>
        <tr style="background:#eff6ff;color:#1e3a8a;">
          <th style="border:1px solid #cbd5e1;padding:8px 10px;text-align:left;">Khái niệm / Nội dung</th>
          <th style="border:1px solid #cbd5e1;padding:8px 10px;text-align:left;">Kí hiệu &amp; quy tắc chuẩn SGK</th>
          <th style="border:1px solid #cbd5e1;padding:8px 10px;text-align:left;">Lỗi thường gặp cần tránh</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;"><b>Điểm cực trị &amp; Giá trị cực trị</b></td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;">Điểm cực trị của hàm số là $x_0$; giá trị cực trị (cực đại/cực tiểu) là $f(x_0)$. Điểm cực trị của đồ thị là $M(x_0; f(x_0))$.</td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;">Nhầm $x_0$ với $f(x_0)$ khi đề hỏi "giá trị cực tiểu", hoặc cho rằng $f'(x_0) = 0$ luôn có cực trị.</td>
        </tr>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;"><b>GTLN và GTNN</b></td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;">$M = \\max_{x \\in D} f(x)$ nếu $f(x) \\le M$ với mọi $x \\in D$ và tồn tại $x_0 \\in D$ sao cho $f(x_0) = M$. Tương tự cho $\\min_{x \\in D} f(x)$.</td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;">Quên kiểm tra điều kiện tồn tại $x_0 \\in D$ hoặc lấy giá trị $x_i$ nằm ngoài đoạn $[a; b]$.</td>
        </tr>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;"><b>Đường tiệm cận</b></td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;">Với $y = \\frac{ax+b}{cx+d}$ ($c \\neq 0, ad - bc \\neq 0$): TCĐ là $x = -\\frac{d}{c}$, TCN là $y = \\frac{a}{c}$.</td>
          <td style="border:1px solid #cbd5e1;padding:8px 10px;">Kết luận nhầm nghiệm của mẫu là TCĐ khi tử cũng triệt tiêu cùng bậc hoặc giới hạn tiến tới hằng số hữu hạn.</td>
        </tr>
      </tbody>
    </table>
  </div>

  <div style="font-weight:800;color:#1e3a8a;margin-bottom:6px;">📈 Đồ thị minh họa trực quan hàm bậc ba $y = x^3 - 3x + 1$</div>
  <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;padding:12px;text-align:center;">
    <svg viewBox="0 0 360 220" style="max-width:420px;width:100%;height:auto;display:inline-block;">
      <line x1="30" y1="115" x2="335" y2="115" stroke="#334155" stroke-width="1.5"/>
      <polygon points="335,115 327,111 327,119" fill="#334155"/>
      <line x1="180" y1="205" x2="180" y2="15" stroke="#334155" stroke-width="1.5"/>
      <polygon points="180,15 176,23 184,23" fill="#334155"/>
      <text x="326" y="132" font-size="13" font-style="italic" fill="#0f172a">x</text>
      <text x="190" y="24" font-size="13" font-style="italic" fill="#0f172a">y</text>
      <text x="166" y="130" font-size="13" font-style="italic" fill="#0f172a">O</text>
      <line x1="120" y1="55" x2="120" y2="115" stroke="#94a3b8" stroke-width="1.1" stroke-dasharray="4,3"/>
      <line x1="120" y1="55" x2="180" y2="55" stroke="#94a3b8" stroke-width="1.1" stroke-dasharray="4,3"/>
      <line x1="240" y1="175" x2="240" y2="115" stroke="#94a3b8" stroke-width="1.1" stroke-dasharray="4,3"/>
      <line x1="240" y1="175" x2="180" y2="175" stroke="#94a3b8" stroke-width="1.1" stroke-dasharray="4,3"/>
      <path d="M 75,195 C 102,115 112,55 120,55 C 145,55 162,115 180,115 C 198,115 215,175 240,175 C 248,175 258,115 285,35" fill="none" stroke="#2563eb" stroke-width="2.6"/>
      <circle cx="120" cy="55" r="4" fill="#dc2626"/>
      <text x="98" y="48" font-size="12" font-weight="bold" fill="#dc2626">CĐ(-1;3)</text>
      <circle cx="240" cy="175" r="4" fill="#059669"/>
      <text x="246" y="191" font-size="12" font-weight="bold" fill="#059669">CT(1;-1)</text>
      <text x="106" y="129" font-size="12" fill="#334155">-1</text>
      <text x="236" y="129" font-size="12" fill="#334155">1</text>
      <text x="158" y="59" font-size="12" fill="#334155">3</text>
      <text x="154" y="179" font-size="12" fill="#334155">-1</text>
    </svg>
    <div style="font-size:0.83rem;color:#475569;margin-top:4px;">Hàm số đồng biến trên $(-\\infty; -1)$ và $(1; +\\infty)$, nghịch biến trên $(-1; 1)$.</div>
  </div>
</div>
`
    },
    {
        "id": "BG_T12_C1_B1",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Bài 1. Tính đơn điệu và cực trị của hàm số",
        "summary": "Sơ đồ nhánh, bảng biến thiên và ví dụ chuẩn SGK.",
        "contentHTML": `
<div style="font-family:'Be Vietnam Pro','Segoe UI',sans-serif;color:#0f172a;">
  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:0.86rem;">
    <span style="background:#1d4ed8;color:#fff;padding:3px 9px;border-radius:6px;font-weight:700;">Bài 1</span>
    <span>Tính $y'$</span>
    <span>$\\to$</span>
    <span>Lập bảng biến thiên</span>
    <span>$\\to$</span>
    <span>Kết luận đơn điệu &amp; cực trị</span>
  </div>

  <ul>
    <li><b>Tính đơn điệu:</b> Cho hàm số $y = f(x)$ có đạo hàm trên tập $K$. Nếu $f'(x) &gt; 0$ với mọi $x \\in K$ thì hàm số <b>đồng biến</b> trên $K$; nếu $f'(x) &lt; 0$ với mọi $x \\in K$ thì hàm số <b>nghịch biến</b> trên $K$.</li>
    <li><b>Cực trị:</b> Nếu $f'(x)$ đổi dấu từ dương sang âm khi $x$ đi qua $x_0$ (từ trái sang phải) thì $x_0$ là <b>điểm cực đại</b>; nếu đổi dấu từ âm sang dương qua $x_0$ thì $x_0$ là <b>điểm cực tiểu</b>.</li>
  </ul>

  <div style="font-weight:700;color:#1e3a8a;margin:10px 0 6px;">Ví dụ: Xét sự biến thiên và cực trị của hàm số $y = x^3 - 3x + 1$</div>
  <p style="margin:0 0 8px;font-size:0.9rem;">Tập xác định: $\\mathbb{R}$. Ta có $y' = 3x^2 - 3$; $y' = 0 \\Leftrightarrow x = -1$ hoặc $x = 1$.</p>

  <div style="overflow-x:auto;margin-bottom:10px;">
    <table style="width:100%;border-collapse:collapse;background:#ffffff;text-align:center;font-size:0.88rem;">
      <thead>
        <tr style="background:#f1f5f9;">
          <th style="border:1px solid #cbd5e1;padding:7px;width:16%;">$x$</th>
          <th style="border:1px solid #cbd5e1;padding:7px;">$-\\infty$</th>
          <th style="border:1px solid #cbd5e1;padding:7px;"></th>
          <th style="border:1px solid #cbd5e1;padding:7px;">$-1$</th>
          <th style="border:1px solid #cbd5e1;padding:7px;"></th>
          <th style="border:1px solid #cbd5e1;padding:7px;">$1$</th>
          <th style="border:1px solid #cbd5e1;padding:7px;"></th>
          <th style="border:1px solid #cbd5e1;padding:7px;">$+\\infty$</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">$y'$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;"></td>
          <td style="border:1px solid #cbd5e1;padding:7px;color:#059669;font-weight:700;">$+$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">$0$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;color:#dc2626;font-weight:700;">$-$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">$0$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;color:#059669;font-weight:700;">$+$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;"></td>
        </tr>
        <tr>
          <td style="border:1px solid #cbd5e1;padding:7px;font-weight:700;">$y$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;vertical-align:bottom;">$-\\infty$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;color:#1d4ed8;font-weight:700;">$\\nearrow$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;vertical-align:top;font-weight:700;">$3$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;color:#dc2626;font-weight:700;">$\\searrow$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;vertical-align:bottom;font-weight:700;">$-1$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;color:#1d4ed8;font-weight:700;">$\\nearrow$</td>
          <td style="border:1px solid #cbd5e1;padding:7px;vertical-align:top;">$+\\infty$</td>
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
        "summary": "Sơ đồ nhánh, quy tắc tìm GTLN – GTNN trên đoạn và ví dụ minh họa.",
        "contentHTML": `
<div style="font-family:'Be Vietnam Pro','Segoe UI',sans-serif;color:#0f172a;">
  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:0.86rem;">
    <span style="background:#059669;color:#fff;padding:3px 9px;border-radius:6px;font-weight:700;">Bài 2</span>
    <span>Tìm $x_i \\in (a; b)$ làm $f'(x_i) = 0$ hoặc không xác định</span>
    <span>$\\to$</span>
    <span>Tính $f(a), f(b), f(x_i)$</span>
    <span>$\\to$</span>
    <span>Chọn $\\max$ / $\\min$</span>
  </div>

  <ul>
    <li><b>Định lí:</b> Mọi hàm số liên tục trên đoạn $[a; b]$ đều có giá trị lớn nhất và giá trị nhỏ nhất trên đoạn đó.</li>
    <li><b>Ví dụ:</b> Tìm giá trị lớn nhất và giá trị nhỏ nhất của hàm số $f(x) = x^2 - 2x + 3$ trên đoạn $[-1; 2]$.<br>
    Ta có $f'(x) = 2x - 2$; $f'(x) = 0 \\Leftrightarrow x = 1 \\in (-1; 2)$.<br>
    Tính các giá trị: $f(-1) = 6$, $f(1) = 2$, $f(2) = 3$.<br>
    Vậy $\\max_{[-1; 2]} f(x) = 6$ (tại $x = -1$) và $\\min_{[-1; 2]} f(x) = 2$ (tại $x = 1$).</li>
  </ul>
</div>
`
    },
    {
        "id": "BG_T12_C1_B3",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Bài 3. Đường tiệm cận của đồ thị hàm số",
        "summary": "Sơ đồ nhánh 3 đường tiệm cận và đồ thị tiệm cận minh họa.",
        "contentHTML": `
<div style="font-family:'Be Vietnam Pro','Segoe UI',sans-serif;color:#0f172a;">
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-bottom:12px;font-size:0.86rem;">
    <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:9px 11px;">
      <b>Tiệm cận đứng:</b> $x = x_0$ khi $\\lim_{x \\to x_0^+} y = \\pm\\infty$ hoặc $\\lim_{x \\to x_0^-} y = \\pm\\infty$.
    </div>
    <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:8px;padding:9px 11px;">
      <b>Tiệm cận ngang:</b> $y = y_0$ khi $\\lim_{x \\to +\\infty} y = y_0$ hoặc $\\lim_{x \\to -\\infty} y = y_0$.
    </div>
    <div style="background:#f5f3ff;border:1px solid #c4b5fd;border-radius:8px;padding:9px 11px;">
      <b>Tiệm cận xiên:</b> $y = ax + b$ ($a \\neq 0$) khi $\\lim_{x \\to \\pm\\infty} [y - (ax + b)] = 0$.
    </div>
  </div>

  <p style="margin:0 0 10px;font-size:0.9rem;"><b>Ví dụ minh họa:</b> Xét hàm số $y = \\frac{2x + 1}{x - 3}$ có tập xác định $\\mathbb{R} \\setminus \\{3\\}$. Vì $\\lim_{x \\to 3^+} y = +\\infty$, $\\lim_{x \\to 3^-} y = -\\infty$ nên đồ thị có tiệm cận đứng $x = 3$; vì $\\lim_{x \\to \\pm\\infty} y = 2$ nên đồ thị có tiệm cận ngang $y = 2$.</p>

  <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;padding:10px;text-align:center;">
    <svg viewBox="0 0 340 200" style="max-width:380px;width:100%;height:auto;display:inline-block;">
      <line x1="25" y1="130" x2="315" y2="130" stroke="#334155" stroke-width="1.4"/>
      <polygon points="315,130 307,126 307,134" fill="#334155"/>
      <line x1="95" y1="185" x2="95" y2="15" stroke="#334155" stroke-width="1.4"/>
      <polygon points="95,15 91,23 99,23" fill="#334155"/>
      <line x1="205" y1="20" x2="205" y2="185" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="5,4"/>
      <line x1="25" y1="78" x2="310" y2="78" stroke="#059669" stroke-width="1.5" stroke-dasharray="5,4"/>
      <path d="M 110,16 Q 155,70 196,74" fill="none" stroke="#2563eb" stroke-width="2.4"/>
      <path d="M 214,82 Q 255,86 302,168" fill="none" stroke="#2563eb" stroke-width="2.4"/>
      <text x="210" y="30" font-size="12" font-weight="bold" fill="#dc2626">x = 3 (TCĐ)</text>
      <text x="236" y="72" font-size="12" font-weight="bold" fill="#059669">y = 2 (TCN)</text>
      <text x="80" y="144" font-size="12" font-style="italic" fill="#0f172a">O</text>
      <text x="306" y="145" font-size="12" font-style="italic" fill="#0f172a">x</text>
      <text x="104" y="23" font-size="12" font-style="italic" fill="#0f172a">y</text>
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

  <ul>
    <li><b>Khảo sát &amp; vẽ đồ thị:</b> Xác định tập xác định, xét chiều biến thiên và cực trị qua đạo hàm, tìm các đường tiệm cận (nếu có), lập bảng biến thiên rồi vẽ đồ thị đi qua các điểm đặc biệt.</li>
    <li><b>Ứng dụng thực tế (Bài 5):</b> Chọn biến số phù hợp kèm điều kiện thực tế $\\to$ lập hàm số biểu diễn đại lượng cần tìm (diện tích, thể tích, chi phí, lợi nhuận...) $\\to$ khảo sát / tìm GTLN, GTNN trên miền hợp lệ.</li>
  </ul>
</div>
`
    }
];
