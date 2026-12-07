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
            <svg view
