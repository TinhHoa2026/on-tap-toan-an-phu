window.LECTURE_LIBRARY = [
    {
        "id": "BG_T12_C1_TONG_QUAN",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Sơ đồ tư duy & Bảng trực quan Chương 1: Ứng dụng đạo hàm",
        "summary": "Nhánh sơ đồ tư duy toàn chương, bảng công thức - bẫy hay gặp và sơ đồ quy trình giải toán thực tế.",
        "contentHTML": `
            <h4>1. Sơ đồ tư duy tổng quan Chương 1 (Dạng nhánh)</h4>
            <pre style="background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:12px;overflow-x:auto;font-size:0.86rem;line-height:1.45;margin:8px 0;">CHƯƠNG 1: ỨNG DỤNG ĐẠO HÀM KHẢO SÁT HÀM SỐ
├── Bài 1: Tính đơn điệu &amp; Cực trị
│   ├── Đơn điệu: y' ≥ 0 (đồng biến), y' ≤ 0 (nghịch biến) trên K (bằng 0 tại hữu hạn điểm)
│   └── Cực trị: y' đổi dấu qua x₀ (+ → - là CĐ; - → + là CT) | Lưu ý giá trị cực trị f(x₀) ≠ điểm cực trị x₀
├── Bài 2: GTLN – GTNN (Max – Min)
│   ├── Trên đoạn [a; b]: So sánh f(a), f(b) và f(xᵢ) với xᵢ ∈ (a; b) làm y' = 0 hoặc không xác định
│   └── Trên khoảng / thực tế: Lập BBT hoặc đánh giá hàm hợp / đạo hàm hàm số thực tế
├── Bài 3: Đường tiệm cận
│   ├── Tiệm cận đứng (TCĐ): lim_{x→x₀⁺} y = ±∞ hoặc lim_{x→x₀⁻} y = ±∞  ⇒  x = x₀
│   ├── Tiệm cận ngang (TCN): lim_{x→+∞} y = y₀ hoặc lim_{x→-∞} y = y₀  ⇒  y = y₀
│   └── Tiệm cận xiên (TCX): lim_{x→±∞} [y - (ax + b)] = 0  ⇒  y = ax + b (a ≠ 0)
├── Bài 4: Khảo sát &amp; Vẽ đồ thị hàm số
│   ├── Bậc ba: y = ax³ + bx² + cx + d (a ≠ 0) — tâm đối xứng tại x = -b/(3a)
│   ├── Nhất biến: y = (ax + b)/(cx + d) (c ≠ 0, ad - bc ≠ 0) — giao 2 tiệm cận là tâm đối xứng
│   └── Bậc hai / bậc nhất: y = (ax² + bx + c)/(mx + n) — có tiệm cận xiên khi bậc tử &gt; bậc mẫu 1 bậc
└── Bài 5: Ứng dụng thực tế
    └── Đặt ẩn điều kiện → Lập hàm mục tiêu f(x) → Tìm max / min theo yêu cầu bài toán</pre>

            <h4>2. Bảng hệ thống trực quan kiến thức &amp; bẫy hay gặp</h4>
            <div style="overflow-x:auto;margin:8px 0;">
                <table style="width:100%;border-collapse:collapse;background:#ffffff;font-size:0.9rem;">
                    <thead>
                        <tr style="background:#eff6ff;color:#1e3a8a;">
                            <th style="border:1px solid #cbd5e1;padding:8px 10px;text-align:left;">Bài / Chủ đề</th>
                            <th style="border:1px solid #cbd5e1;padding:8px 10px;text-align:left;">Kiến thức &amp; công thức cốt lõi</th>
                            <th style="border:1px solid #cbd5e1;padding:8px 10px;text-align:left;">Lưu ý / Bẫy hay gặp</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;"><b>Bài 1.</b> Đơn điệu &amp; Cực trị</td>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;">$y' &gt; 0$ đồng biến; $y' &lt; 0$ nghịch biến. Đổi dấu $y'$ từ $+$ sang $-$ qua $x_0$ là cực đại; từ $-$ sang $+$ là cực tiểu.</td>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;">$y'(x_0) = 0$ chưa đủ kết luận cực trị; phân biệt điểm cực trị $x_0$ và giá trị cực trị $y_0$.</td>
                        </tr>
                        <tr>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;"><b>Bài 2.</b> GTLN – GTNN</td>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;">Trên $[a;b]$: so sánh $f(a)$, $f(b)$ và $f(x_i)$ với $x_i \in (a;b)$ làm $f'(x_i) = 0$ hoặc không xác định.</td>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;">Chỉ lấy $x_i$ nằm trong khoảng mở $(a;b)$; khoảng không đóng cần lập bảng biến thiên.</td>
                        </tr>
                        <tr>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;"><b>Bài 3.</b> Đường tiệm cận</td>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;">TCĐ: $x = x_0$ ($\lim_{x \to x_0^\pm} y = \pm\infty$); TCN: $y = y_0$ ($\lim_{x \to \pm\infty} y = y_0$); TCX: $y = ax+b$ ($a \neq 0$).</td>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;">Kiểm tra nghiệm mẫu có bị triệt tiêu bởi tử trước khi kết luận TCĐ.</td>
                        </tr>
                        <tr>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;"><b>Bài 4.</b> Khảo sát &amp; Đồ thị</td>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;">Nhận diện dạng bậc 3, phân thức hữu tỉ và đọc khoảng biến thiên, cực trị, tiệm cận từ đồ thị / BBT.</td>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;">Đọc kỹ trục tung/trục hoành và dấu hiệu mũi tên trên đồ thị.</td>
                        </tr>
                        <tr>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;"><b>Bài 5.</b> Ứng dụng thực tế</td>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;">Đặt ẩn + điều kiện thực tế $\rightarrow$ lập hàm $f(x)$ $\rightarrow$ tìm max / min.</td>
                            <td style="border:1px solid #cbd5e1;padding:8px 10px;">Luôn kiểm tra điều kiện thực tế của biến $x$ và đơn vị kết quả.</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <h4>3. Sơ đồ luồng giải toán thực tế (Bài 5)</h4>
            <pre style="background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:12px;overflow-x:auto;font-size:0.86rem;line-height:1.45;margin:8px 0;">Đề bài thực tế
  ──► 1. Đặt ẩn x &amp; điều kiện thực tế (x &gt; 0, miền giá trị...)
        ──► 2. Lập hàm số f(x) biểu diễn đại lượng cần tìm
              ──► 3. Tính f'(x), lập BBT trên miền hợp lệ
                    ──► 4. Kết luận giá trị max/min &amp; đơn vị</pre>
        `
    },
    {
        "id": "BG_T12_C1_B1",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Bài 1. Tính đơn điệu và cực trị của hàm số",
        "summary": "Sơ đồ nhánh nhận biết đơn điệu, cực trị và ví dụ minh họa nhanh.",
        "contentHTML": `
            <pre style="background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:10px;overflow-x:auto;font-size:0.85rem;line-height:1.4;margin:0 0 10px;">Bài 1: Đơn điệu &amp; Cực trị
├── Đơn điệu trên K: y' ≥ 0 (đồng biến) | y' ≤ 0 (nghịch biến)
└── Cực trị tại x₀: đổi dấu y' (+ → - là CĐ; - → + là CT)</pre>
            <ul>
                <li><b>Quy tắc xét tính đơn điệu:</b> Tìm TXĐ $\rightarrow$ tính $y'$ và các điểm làm $y'=0$ hoặc $y'$ không xác định $\rightarrow$ lập bảng biến thiên và kết luận.</li>
                <li><b>Cực trị:</b> Nếu $y'$ đổi dấu khi qua $x_0$ thì hàm số đạt cực trị tại $x_0$; giá trị cực trị là $y_{\\text{cực trị}} = f(x_0)$.</li>
                <li><b>Ví dụ nhanh:</b> $y = x^3 - 3x + 1 \Rightarrow y' = 3(x^2 - 1) = 0 \Leftrightarrow x = \\pm 1$. Hàm số đồng biến trên $(-\\infty; -1)$ và $(1; +\\infty)$, nghịch biến trên $(-1; 1)$; đạt cực đại tại $x = -1$ ($y_{\\text{CĐ}} = 3$) và cực tiểu tại $x = 1$ ($y_{\\text{CT}} = -1$).</li>
            </ul>
        `
    },
    {
        "id": "BG_T12_C1_B2",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Bài 2. Giá trị lớn nhất và giá trị nhỏ nhất của hàm số",
        "summary": "Sơ đồ nhánh tìm GTLN - GTNN trên đoạn [a; b] và ví dụ nhanh.",
        "contentHTML": `
            <pre style="background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:10px;overflow-x:auto;font-size:0.85rem;line-height:1.4;margin:0 0 10px;">Bài 2: GTLN – GTNN trên [a; b]
├── Tìm xᵢ ∈ (a; b) sao cho f'(xᵢ) = 0 hoặc không xác định
└── Tính f(a), f(b), f(xᵢ)  ⇒  Chọn số lớn nhất / nhỏ nhất</pre>
            <ul>
                <li><b>Định lí:</b> Mọi hàm số liên tục trên đoạn $[a; b]$ đều có giá trị lớn nhất và giá trị nhỏ nhất trên đoạn đó.</li>
                <li><b>Ví dụ nhanh:</b> Tìm $\\max_{[-1; 2]} (x^2 - 2x + 3)$: $y' = 2x - 2 = 0 \\Leftrightarrow x = 1 \\in [-1; 2]$. Tính $f(-1) = 6$, $f(1) = 2$, $f(2) = 3 \Rightarrow \\max = 6$, $\\min = 2$.</li>
            </ul>
        `
    },
    {
        "id": "BG_T12_C1_B3",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Bài 3. Đường tiệm cận của đồ thị hàm số",
        "summary": "Sơ đồ nhánh 3 loại tiệm cận (đứng, ngang, xiên) và ví dụ nhanh.",
        "contentHTML": `
            <pre style="background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:10px;overflow-x:auto;font-size:0.85rem;line-height:1.4;margin:0 0 10px;">Bài 3: Đường tiệm cận
├── TCĐ: x = x₀ khi lim_{x→x₀⁺} y = ±∞ hoặc lim_{x→x₀⁻} y = ±∞
├── TCN: y = y₀ khi lim_{x→+∞} y = y₀ hoặc lim_{x→-∞} y = y₀
└── TCX: y = ax + b (a ≠ 0) khi lim_{x→±∞} [y - (ax + b)] = 0</pre>
            <ul>
                <li><b>Hàm phân thức nhất biến $y = \\frac{ax+b}{cx+d}$ ($c \\neq 0, ad-bc \\neq 0$):</b> Tiệm cận đứng $x = -\\frac{d}{c}$, tiệm cận ngang $y = \\frac{a}{c}$.</li>
                <li><b>Ví dụ nhanh:</b> Đồ thị $y = \\frac{2x+1}{x-3}$ có tiệm cận đứng $x = 3$ và tiệm cận ngang $y = 2$.</li>
            </ul>
        `
    },
    {
        "id": "BG_T12_C1_B4_B5",
        "grade": "12",
        "chapterId": "T12_C1",
        "title": "Bài 4 & Bài 5. Khảo sát đồ thị và Ứng dụng thực tế",
        "summary": "Sơ đồ nhánh các bước khảo sát đồ thị và quy trình giải bài toán tối ưu thực tế.",
        "contentHTML": `
            <pre style="background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:10px;overflow-x:auto;font-size:0.85rem;line-height:1.4;margin:0 0 10px;">Bài 4 &amp; Bài 5
├── Khảo sát đồ thị: TXĐ → Đạo hàm/Cực trị/Tiệm cận/BBT → Đồ thị
└── Ứng dụng thực tế: Đặt ẩn &amp; điều kiện → Lập f(x) → Tìm max/min</pre>
            <ul>
                <li><b>Khảo sát &amp; vẽ đồ thị:</b> Nắm vững hình dáng đồ thị hàm bậc ba, phân thức hữu tỉ và liên hệ giữa bảng biến thiên với số nghiệm / cực trị.</li>
                <li><b>Ứng dụng thực tế:</b> Biểu diễn đại lượng cần tối ưu theo một biến số trên miền xác định hợp lệ, dùng đạo hàm tìm cực trị hoặc giá trị lớn nhất/nhỏ nhất.</li>
            </ul>
        `
    }
];
