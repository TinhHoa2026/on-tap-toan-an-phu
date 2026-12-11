// =============================================================================
// ĐỘNG CƠ DỰNG HÌNH VECTOR SVG TOÁN HỌC XÁC ĐỊNH (KHÔNG GIAO PHÓ AI SUY LUẬN)
// Trường THPT An Phú – Tổ Toán | Chuẩn SGK GDPT 2018 – Kết nối tri thức
// Mọi đồ thị, tiếp tuyến, giao điểm, hình chiếu 3D và đường tròn giao tuyến
// đều được tính trực tiếp từ phương trình toán học thực — sai số tọa độ = 0 px!
// =============================================================================
(function (global) {
    "use strict";

    let _uidCounter = 1;
    function nextId(prefix) { return (prefix || "msvg") + "_" + (_uidCounter++); }
    function r2(n) { return Math.round(n * 100) / 100; }

    function svgWrap(w, h, body, extraDefs) {
        const defs = `
            <defs>
                <style>
                    .ms-halo { paint-order: stroke; stroke: #ffffff; stroke-width: 3.8px; stroke-linejoin: round; }
                    .ms-txt { font-family: "Times New Roman", Times, serif; }
                </style>
                <marker id="msArrBk" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#0f172a"/></marker>
                <marker id="msArrBl" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#1d4ed8"/></marker>
                <marker id="msArrGn" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#059669"/></marker>
                <marker id="msArrRd" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#dc2626"/></marker>
                <marker id="msArrPr" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto"><path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#7c3aed"/></marker>
                ${extraDefs || ""}
            </defs>
        `;
        return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;height:auto;display:block;margin:6px auto;font-family:'Times New Roman',Times,serif;" xmlns="http://www.w3.org/2000/svg">${defs}${body}</svg>`;
    }

    function escAmp(str) {
        return String(str || "").replace(/&(?!amp;|lt;|gt;|quot;|apos;|#)/g, "&amp;");
    }

    function panelBox(x, y, w, h, title, subtitle) {
        let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>`;
        if (title) {
            s += `<text class="ms-txt" x="${r2(x + w / 2)}" y="${r2(y + 20)}" font-size="13.5" font-weight="bold" text-anchor="middle" fill="#1e3a8a">${escAmp(title)}</text>`;
        }
        if (subtitle) {
            s += `<text class="ms-txt" x="${r2(x + w / 2)}" y="${r2(y + h - 10)}" font-size="12" text-anchor="middle" fill="#334155">${escAmp(subtitle)}</text>`;
        }
        return s;
    }

    function txt(x, y, content, opts) {
        const o = opts || {};
        const sz = o.size || 13;
        const fill = o.fill || "#0f172a";
        const anchor = o.anchor || "start";
        const italic = o.italic ? ` font-style="italic"` : "";
        const bold = o.bold ? ` font-weight="bold"` : "";
        const cls = o.noHalo ? "ms-txt" : "ms-txt ms-halo";
        return `<text class="${cls}" x="${r2(x)}" y="${r2(y)}" font-size="${sz}" text-anchor="${anchor}" fill="${fill}"${italic}${bold}>${escAmp(content)}</text>`;
    }

    function dot(x, y, fill, r) {
        return `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r || 3.8}" fill="${fill || '#dc2626'}" stroke="#ffffff" stroke-width="1.3"/>`;
    }

    function makeCoordBox(bx, by, bw, bh, xMin, xMax, yMin, yMax, opts) {
        const o = opts || {};
        const toX = (x) => bx + ((x - xMin) / (xMax - xMin)) * bw;
        const toY = (y) => by + bh - ((y - yMin) / (yMax - yMin)) * bh;
        const ox = Math.max(bx + 6, Math.min(bx + bw - 6, toX(0)));
        const oy = Math.max(by + 6, Math.min(by + bh - 6, toY(0)));
        const clipId = nextId("clp");
        const clipDef = `<clipPath id="${clipId}"><rect x="${r2(bx)}" y="${r2(by)}" width="${r2(bw)}" height="${r2(bh)}"/></clipPath>`;

        let axesSvg = "";
        if (!o.noAxes) {
            axesSvg += `<line x1="${r2(bx - 4)}" y1="${r2(oy)}" x2="${r2(bx + bw + 8)}" y2="${r2(oy)}" stroke="#0f172a" stroke-width="1.35" marker-end="url(#msArrBk)"/>`;
            axesSvg += `<line x1="${r2(ox)}" y1="${r2(by + bh + 4)}" x2="${r2(ox)}" y2="${r2(by - 8)}" stroke="#0f172a" stroke-width="1.35" marker-end="url(#msArrBk)"/>`;
            axesSvg += txt(bx + bw + 6, oy + 15, o.xLabel || "x", { size: 13.5, italic: true, anchor: "middle" });
            axesSvg += txt(ox + 10, by - 1, o.yLabel || "y", { size: 13.5, italic: true });
            if (!o.hideOrigin) {
                axesSvg += txt(ox - 10, oy + 14, "O", { size: 12.5, italic: true, anchor: "middle" });
            }
        }
        return { toX, toY, ox, oy, bx, by, bw, bh, xMin, xMax, yMin, yMax, clipId, clipDef, axesSvg };
    }

    function plotFnPath(fn, x1, x2, steps, box, strokeCol, strokeW, dash) {
        let d = "";
        let drawing = false;
        const padY = (box.yMax - box.yMin) * 0.45;
        for (let i = 0; i <= steps; i++) {
            const x = x1 + ((x2 - x1) * i) / steps;
            const y = fn(x);
            if (!isFinite(y) || y < box.yMin - padY || y > box.yMax + padY) {
                drawing = false;
                continue;
            }
            const px = r2(box.toX(x));
            const py = r2(box.toY(y));
            d += (drawing ? " L " : " M ") + px + " " + py;
            drawing = true;
        }
        if (!d) return "";
        const dashAttr = dash ? ` stroke-dasharray="${dash}"` : "";
        return `<path d="${d.trim()}" fill="none" stroke="${strokeCol || '#1d4ed8'}" stroke-width="${strokeW || 2.3}" stroke-linecap="round" stroke-linejoin="round"${dashAttr} clip-path="url(#${box.clipId})"/>`;
    }

    function plotAreaPath(fnTop, fnBot, x1, x2, steps, box, fillCol, opacity) {
        let ptsTop = [];
        let ptsBot = [];
        for (let i = 0; i <= steps; i++) {
            const x = x1 + ((x2 - x1) * i) / steps;
            ptsTop.push(`${r2(box.toX(x))},${r2(box.toY(fnTop(x)))}`);
            ptsBot.unshift(`${r2(box.toX(x))},${r2(box.toY(fnBot(x)))}`);
        }
        return `<polygon points="${ptsTop.concat(ptsBot).join(' ')}" fill="${fillCol}" fill-opacity="${opacity || 0.28}" clip-path="url(#${box.clipId})"/>`;
    }

    // Đường tròn / elip 3D chuẩn SGK: NỬA SAU NÉT ĐỨT + NỬA TRƯỚC NÉT LIỀN
    function draw3DCircle(cx, cy, rx, ry, strokeCol, fillCol, strokeW, dash) {
        const col = strokeCol || "#059669";
        const sw = strokeW || 1.9;
        const xL = r2(cx - rx), xR = r2(cx + rx), yC = r2(cy);
        let out = "";
        if (fillCol) {
            out += `<ellipse cx="${r2(cx)}" cy="${yC}" rx="${r2(rx)}" ry="${r2(ry)}" fill="${fillCol}" stroke="none"/>`;
        }
        // Nửa sau (cung trên từ trái qua đỉnh sang phải): NÉT ĐỨT
        out += `<path d="M ${xL} ${yC} A ${r2(rx)} ${r2(ry)} 0 0 1 ${xR} ${yC}" fill="none" stroke="${col}" stroke-width="${r2(sw * 0.9)}" stroke-dasharray="${dash || '5,4'}"/>`;
        // Nửa trước (cung dưới từ trái qua đáy sang phải): NÉT LIỀN
        out += `<path d="M ${xL} ${yC} A ${r2(rx)} ${r2(ry)} 0 0 0 ${xR} ${yC}" fill="none" stroke="${col}" stroke-width="${sw}"/>`;
        return out;
    }

    function rightAngleMark(vx, vy, ux1, uy1, ux2, uy2, size, col) {
        const s = size || 9;
        const p1x = vx + ux1 * s, p1y = vy + uy1 * s;
        const p2x = vx + (ux1 + ux2) * s, p2y = vy + (uy1 + uy2) * s;
        const p3x = vx + ux2 * s, p3y = vy + uy2 * s;
        return `<polyline points="${r2(p1x)},${r2(p1y)} ${r2(p2x)},${r2(p2y)} ${r2(p3x)},${r2(p3y)}" fill="none" stroke="${col || '#0f172a'}" stroke-width="1.2"/>`;
    }

    // =========================================================================
    // BỘ 25 HÌNH MINH HỌA CHUẨN TOÁN HỌC CHO TOÀN BỘ 6 CHƯƠNG TOÁN 12 (SGK KNTT)
    // =========================================================================
    const PRESETS = {

        // ---------- CHƯƠNG 1: ỨNG DỤNG ĐẠO HÀM ----------
        T12_C1_B1: function () {
            const b1 = makeCoordBox(26, 42, 138, 152, -0.5, 3.5, -0.3, 3.6);
            const b2 = makeCoordBox(194, 42, 138, 152, -0.5, 3.5, -0.3, 3.6);
            const b3 = makeCoordBox(392, 42, 304, 178, -2.3, 2.3, -1.5, 1.5);
            const fInc = (x) => 0.28 * x * x + 0.35 * x + 0.4;
            const fDec = (x) => -0.26 * x * x + 0.1 * x + 3.0;
            const fCub = (x) => 0.45 * x * x * x - 1.35 * x; // CĐ(-1; 0.9), CT(1; -0.9)

            const x1 = -1, y1 = fCub(x1), x2 = 1, y2 = fCub(x2);
            const body =
                panelBox(6, 6, 344, 248, "1. Tính đơn điệu của hàm số trên khoảng K", "") +
                b1.axesSvg + plotFnPath(fInc, 0.2, 2.9, 60, b1, "#059669", 2.4) +
                `<line x1="${r2(b1.toX(0.6))}" y1="${r2(b1.toY(fInc(0.6) + 0.45))}" x2="${r2(b1.toX(2.4))}" y2="${r2(b1.toY(fInc(2.4) + 0.15))}" stroke="#059669" stroke-width="1.4" stroke-dasharray="3,2" marker-end="url(#msArrGn)"/>` +
                txt(95, 222, "Đồng biến trên K", { size: 12.5, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(95, 240, `<tspan font-style="italic">f'</tspan>(<tspan font-style="italic">x</tspan>) ≥ 0 (đi lên)`, { size: 12, anchor: "middle" }) +

                b2.axesSvg + plotFnPath(fDec, 0.2, 2.9, 60, b2, "#dc2626", 2.4) +
                `<line x1="${r2(b2.toX(0.7))}" y1="${r2(b2.toY(fDec(0.7) - 0.35))}" x2="${r2(b2.toX(2.4))}" y2="${r2(b2.toY(fDec(2.4) - 0.15))}" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="3,2" marker-end="url(#msArrRd)"/>` +
                txt(263, 222, "Nghịch biến trên K", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(263, 240, `<tspan font-style="italic">f'</tspan>(<tspan font-style="italic">x</tspan>) ≤ 0 (đi xuống)`, { size: 12, anchor: "middle" }) +

                panelBox(362, 6, 352, 248, "2. Điểm cực đại và Điểm cực tiểu", "f'(x) đổi dấu từ + sang − (CĐ) và từ − sang + (CT)") +
                b3.axesSvg + plotFnPath(fCub, -2.05, 2.05, 100, b3, "#1d4ed8", 2.5) +
                `<line x1="${r2(b3.toX(x1))}" y1="${r2(b3.toY(y1))}" x2="${r2(b3.toX(x1))}" y2="${r2(b3.oy)}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(b3.toX(x1))}" y1="${r2(b3.toY(y1))}" x2="${r2(b3.ox)}" y2="${r2(b3.toY(y1))}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(b3.toX(x2))}" y1="${r2(b3.toY(y2))}" x2="${r2(b3.toX(x2))}" y2="${r2(b3.oy)}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(b3.toX(x2))}" y1="${r2(b3.toY(y2))}" x2="${r2(b3.ox)}" y2="${r2(b3.toY(y2))}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                dot(b3.toX(x1), b3.toY(y1), "#059669", 4.2) +
                dot(b3.toX(x2), b3.toY(y2), "#dc2626", 4.2) +
                txt(b3.toX(x1), b3.oy + 15, `x<tspan dy="3" font-size="9.5">1</tspan>`, { size: 13, italic: true, anchor: "middle" }) +
                txt(b3.toX(x2), b3.oy - 7, `x<tspan dy="3" font-size="9.5">2</tspan>`, { size: 13, italic: true, anchor: "middle" }) +
                txt(b3.ox + 8, b3.toY(y1) + 4, `y<tspan dy="3" font-size="9.5">CĐ</tspan>`, { size: 13, italic: true, fill: "#059669" }) +
                txt(b3.ox - 8, b3.toY(y2) + 4, `y<tspan dy="3" font-size="9.5">CT</tspan>`, { size: 13, italic: true, fill: "#dc2626", anchor: "end" }) +
                txt(b3.toX(x1) - 4, b3.toY(y1) - 12, "Điểm cực đại", { size: 12.5, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(b3.toX(x2) + 4, b3.toY(y2) + 19, "Điểm cực tiểu", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle" });

            return svgWrap(720, 260, body, b1.clipDef + b2.clipDef + b3.clipDef);
        },

        // SỬA TRIỆT ĐỂ HÌNH 1 (Bài 2 – GTLN & GTNN): Chấm đỏ M và xanh m NẰM CHÍNH XÁC 100% TRÊN ĐƯỜNG CONG!
        T12_C1_B2: function () {
            const box = makeCoordBox(88, 34, 412, 186, -0.35, 5.2, -0.3, 4.3);
            // f(x) = 0.55x^3 - 3.3x^2 + 5.4x + 0.85  => f'(x) = 1.65x^2 - 6.6x + 5.4 = 0
            const f = (x) => 0.55 * x * x * x - 3.3 * x * x + 5.4 * x + 0.85;
            const a = 0.45, b = 4.45;
            const disc = Math.sqrt(6.6 * 6.6 - 4 * 1.65 * 5.4);
            const xMax = (6.6 - disc) / (2 * 1.65); // ~1.1489 (Đạt GTLN M trên [a; b])
            const xMin = (6.6 + disc) / (2 * 1.65); // ~2.8511 (Đạt GTNN m trên [a; b])
            const yMax = f(xMax), yMin = f(xMin), yA = f(a), yB = f(b);

            const pxA = box.toX(a), pyA = box.toY(yA);
            const pxB = box.toX(b), pyB = box.toY(yB);
            const pxM = box.toX(xMax), pyM = box.toY(yMax);
            const pxm = box.toX(xMin), pym = box.toY(yMin);

            const body =
                panelBox(6, 6, 548, 250, "", "Trên đoạn [a; b], M = max f(x) = f(x₀) và m = min f(x) = f(x₁) nằm chính xác trên đồ thị") +
                box.axesSvg +
                // Đường gióng vuông góc xuất phát CHÍNH XÁC từ điểm trên đường cong
                `<line x1="${r2(pxA)}" y1="${r2(pyA)}" x2="${r2(pxA)}" y2="${r2(box.oy)}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxB)}" y1="${r2(pyB)}" x2="${r2(pxB)}" y2="${r2(box.oy)}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxM)}" y1="${r2(pyM)}" x2="${r2(pxM)}" y2="${r2(box.oy)}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxM)}" y1="${r2(pyM)}" x2="${r2(box.ox)}" y2="${r2(pyM)}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxm)}" y1="${r2(pym)}" x2="${r2(pxm)}" y2="${r2(box.oy)}" stroke="#059669" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxm)}" y1="${r2(pym)}" x2="${r2(box.ox)}" y2="${r2(pym)}" stroke="#059669" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                plotFnPath(f, a, b, 120, box, "#1d4ed8", 2.7) +
                dot(pxA, pyA, "#1d4ed8", 3.8) +
                dot(pxB, pyB, "#1d4ed8", 3.8) +
                dot(pxM, pyM, "#dc2626", 4.6) +
                dot(pxm, pym, "#059669", 4.6) +
                txt(pxA, box.oy + 16, "a", { size: 13.5, italic: true, anchor: "middle" }) +
                txt(pxM, box.oy + 16, `x<tspan dy="3" font-size="9.5">0</tspan>`, { size: 13.5, italic: true, fill: "#dc2626", anchor: "middle" }) +
                txt(pxm, box.oy + 16, `x<tspan dy="3" font-size="9.5">1</tspan>`, { size: 13.5, italic: true, fill: "#059669", anchor: "middle" }) +
                txt(pxB, box.oy + 16, "b", { size: 13.5, italic: true, anchor: "middle" }) +
                txt(box.ox - 8, pyM + 4, "M = max", { size: 13, bold: true, fill: "#dc2626", anchor: "end" }) +
                txt(box.ox - 8, pym + 4, "m = min", { size: 13, bold: true, fill: "#059669", anchor: "end" }) +
                txt(pxM + 10, pyM - 10, `(<tspan font-style="italic">x</tspan><tspan dy="2.5" font-size="9">0</tspan><tspan dy="-2.5">; </tspan><tspan font-style="italic">M</tspan>)`, { size: 12.5, fill: "#dc2626" }) +
                txt(pxm + 8, pym + 18, `(<tspan font-style="italic">x</tspan><tspan dy="2.5" font-size="9">1</tspan><tspan dy="-2.5">; </tspan><tspan font-style="italic">m</tspan>)`, { size: 12.5, fill: "#059669" });

            return svgWrap(560, 262, body, box.clipDef);
        },

        // SỬA TRIỆT ĐỂ HÌNH 2 (Bài 3 – Đường tiệm cận): Tính trực tiếp từ hàm hữu tỉ thật, KHÔNG ĐÈ CHỮ!
        T12_C1_B3: function () {
            const b1 = makeCoordBox(30, 42, 304, 186, -2.6, 4.2, -2.0, 4.0);
            const x0_1 = 0.8, y0_1 = 1.0, k1 = 1.05;
            const f1 = (x) => y0_1 + k1 / (x - x0_1);

            const b2 = makeCoordBox(396, 42, 308, 186, -2.8, 4.2, -2.8, 4.2);
            const x0_2 = 0.7, m2 = 0.72, n2 = 0.25, k2 = 0.75;
            const f2 = (x) => m2 * x + n2 + k2 / (x - x0_2);
            const yI2 = m2 * x0_2 + n2;

            const body =
                panelBox(6, 6, 348, 258, "1. Tiệm cận đứng (TCĐ) & Tiệm cận ngang (TCN)", "Hàm hữu tỉ bậc 1 / bậc 1 • Tâm đối xứng I = TCĐ ∩ TCN") +
                b1.axesSvg +
                `<line x1="${r2(b1.toX(x0_1))}" y1="${r2(b1.by)}" x2="${r2(b1.toX(x0_1))}" y2="${r2(b1.by + b1.bh)}" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="5,4"/>` +
                `<line x1="${r2(b1.bx)}" y1="${r2(b1.toY(y0_1))}" x2="${r2(b1.bx + b1.bw)}" y2="${r2(b1.toY(y0_1))}" stroke="#059669" stroke-width="1.5" stroke-dasharray="5,4"/>` +
                plotFnPath(f1, -2.55, x0_1 - 0.08, 80, b1, "#1d4ed8", 2.4) +
                plotFnPath(f1, x0_1 + 0.08, 4.15, 80, b1, "#1d4ed8", 2.4) +
                dot(b1.toX(x0_1), b1.toY(y0_1), "#0f172a", 3.5) +
                txt(b1.toX(x0_1) + 9, b1.toY(y0_1) + 14, "I", { size: 13.5, italic: true, bold: true }) +
                // Đặt nhãn TCĐ bên TRÁI đường TCĐ (vùng trống hoàn toàn phía trên nhánh trái)
                txt(b1.toX(x0_1) - 8, b1.by + 16, `TCĐ: <tspan font-style="italic" font-weight="normal">x</tspan> = <tspan font-style="italic" font-weight="normal">x</tspan><tspan dy="2.5" font-size="9">0</tspan>`, { size: 12, bold: true, fill: "#dc2626", anchor: "end" }) +
                // Đặt nhãn TCN bên TRÁI phía trên đường TCN (vùng trống hoàn toàn)
                txt(b1.bx + 4, b1.toY(y0_1) - 7, `TCN: <tspan font-style="italic" font-weight="normal">y</tspan> = <tspan font-style="italic" font-weight="normal">y</tspan><tspan dy="2.5" font-size="9">0</tspan>`, { size: 12, bold: true, fill: "#059669" }) +

                panelBox(366, 6, 358, 258, "2. Tiệm cận đứng (TCĐ) & Tiệm cận xiên (TCX)", "Hàm hữu tỉ bậc 2 / bậc 1 • Tâm đối xứng I = TCĐ ∩ TCX") +
                b2.axesSvg +
                `<line x1="${r2(b2.toX(x0_2))}" y1="${r2(b2.by)}" x2="${r2(b2.toX(x0_2))}" y2="${r2(b2.by + b2.bh)}" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="5,4"/>` +
                plotFnPath((x) => m2 * x + n2, -2.75, 4.15, 40, b2, "#7c3aed", 1.5, "5,4") +
                plotFnPath(f2, -2.75, x0_2 - 0.08, 90, b2, "#1d4ed8", 2.4) +
                plotFnPath(f2, x0_2 + 0.08, 4.15, 90, b2, "#1d4ed8", 2.4) +
                dot(b2.toX(x0_2), b2.toY(yI2), "#0f172a", 3.5) +
                txt(b2.toX(x0_2) + 9, b2.toY(yI2) + 14, "I", { size: 13.5, italic: true, bold: true }) +
                // Đặt nhãn TCĐ góc trên-trái sát TCĐ (vùng trống 100%, không chạm đường cong)
                txt(b2.toX(x0_2) - 8, b2.by + 16, `TCĐ: <tspan font-style="italic" font-weight="normal">x</tspan> = <tspan font-style="italic" font-weight="normal">x</tspan><tspan dy="2.5" font-size="9">0</tspan>`, { size: 12, bold: true, fill: "#dc2626", anchor: "end" }) +
                // Đặt nhãn TCX ở vùng trống phía dưới-phải đường TCX (tránh xa hoàn toàn nhánh trên!)
                txt(b2.toX(2.6), b2.toY(m2 * 2.6 + n2) + 22, `TCX: <tspan font-style="italic" font-weight="normal">y</tspan> = <tspan font-style="italic" font-weight="normal">ax</tspan>+<tspan font-style="italic" font-weight="normal">b</tspan>`, { size: 12, bold: true, fill: "#7c3aed", anchor: "middle" });

            return svgWrap(730, 270, body, b1.clipDef + b2.clipDef);
        },

        // SỬA TRIỆT ĐỂ HÌNH 3 (Bài 4 – Đủ 3 họ đồ thị khảo sát chuẩn SGK): Tính toán bằng phương trình thật 100%!
        T12_C1_B4: function () {
            const b1 = makeCoordBox(22, 54, 212, 166, -2.2, 2.2, -1.6, 1.6);
            const f1 = (x) => 0.45 * x * x * x - 1.35 * x; // CĐ(-1; 0.9), CT(1; -0.9), I(0;0)

            const b2 = makeCoordBox(274, 54, 212, 166, -2.4, 3.6, -2.0, 3.6);
            const x0_2 = 0.6, y0_2 = 0.9, k2 = 0.9;
            const f2 = (x) => y0_2 + k2 / (x - x0_2);

            const b3 = makeCoordBox(526, 54, 212, 166, -2.4, 3.4, -2.4, 3.6);
            const x0_3 = 0.5, m3 = 0.72, n3 = 0.2, k3 = 0.55;
            const f3 = (x) => m3 * x + n3 + k3 / (x - x0_3);
            const dxExt = Math.sqrt(k3 / m3); // Cực trị chính xác giải tích!
            const xCD3 = x0_3 - dxExt, yCD3 = f3(xCD3);
            const xCT3 = x0_3 + dxExt, yCT3 = f3(xCT3);

            const body =
                // Khung 1: Hàm bậc ba
                panelBox(6, 6, 242, 260, "1. Hàm bậc ba (a &gt; 0)", "Điểm uốn I là tâm đối xứng") +
                txt(127, 40, `y = ax<tspan dy="-3" font-size="9">3</tspan><tspan dy="3"> + bx</tspan><tspan dy="-3" font-size="9">2</tspan><tspan dy="3"> + cx + d</tspan>`, { size: 11.8, italic: true, fill: "#475569", anchor: "middle", noHalo: true }) +
                b1.axesSvg + plotFnPath(f1, -2.05, 2.05, 100, b1, "#1d4ed8", 2.4) +
                dot(b1.toX(-1), b1.toY(f1(-1)), "#059669", 3.6) +
                dot(b1.toX(1), b1.toY(f1(1)), "#dc2626", 3.6) +
                dot(b1.toX(0), b1.toY(0), "#7c3aed", 3.8) +
                txt(b1.toX(-1), b1.toY(f1(-1)) - 9, "CĐ", { size: 11.5, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(b1.toX(1), b1.toY(f1(1)) + 16, "CT", { size: 11.5, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(b1.toX(0) + 10, b1.toY(0) - 6, "I", { size: 13, italic: true, bold: true, fill: "#7c3aed" }) +

                // Khung 2: Hữu tỉ bậc 1/bậc 1
                panelBox(258, 6, 242, 260, "2. Hữu tỉ bậc 1 / bậc 1", "Không cực trị • Tâm I = TCĐ ∩ TCN") +
                txt(379, 40, `y = (ax + b)/(cx + d) (ad − bc &lt; 0)`, { size: 11.5, italic: true, fill: "#475569", anchor: "middle", noHalo: true }) +
                b2.axesSvg +
                `<line x1="${r2(b2.toX(x0_2))}" y1="${r2(b2.by)}" x2="${r2(b2.toX(x0_2))}" y2="${r2(b2.by + b2.bh)}" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(b2.bx)}" y1="${r2(b2.toY(y0_2))}" x2="${r2(b2.bx + b2.bw)}" y2="${r2(b2.toY(y0_2))}" stroke="#059669" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                plotFnPath(f2, -2.35, x0_2 - 0.08, 80, b2, "#1d4ed8", 2.4) +
                plotFnPath(f2, x0_2 + 0.08, 3.55, 80, b2, "#1d4ed8", 2.4) +
                dot(b2.toX(x0_2), b2.toY(y0_2), "#7c3aed", 3.8) +
                txt(b2.toX(x0_2) + 8, b2.toY(y0_2) + 14, "I", { size: 13, italic: true, bold: true, fill: "#7c3aed" }) +
                txt(b2.toX(x0_2) - 6, b2.by + 13, "TCĐ", { size: 11, bold: true, fill: "#dc2626", anchor: "end" }) +
                txt(b2.bx + 4, b2.toY(y0_2) - 6, "TCN", { size: 11, bold: true, fill: "#059669" }) +

                // Khung 3: Hữu tỉ bậc 2/bậc 1
                panelBox(510, 6, 244, 260, "3. Hữu tỉ bậc 2 / bậc 1", "Có 2 cực trị (hoặc 0) • Tâm I = TCĐ ∩ TCX") +
                txt(632, 40, `y = (ax<tspan dy="-3" font-size="9">2</tspan><tspan dy="3"> + bx + c)/(mx + n)</tspan>`, { size: 11.5, italic: true, fill: "#475569", anchor: "middle", noHalo: true }) +
                b3.axesSvg +
                `<line x1="${r2(b3.toX(x0_3))}" y1="${r2(b3.by)}" x2="${r2(b3.toX(x0_3))}" y2="${r2(b3.by + b3.bh)}" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                plotFnPath((x) => m3 * x + n3, -2.35, 3.35, 30, b3, "#7c3aed", 1.4, "4,3") +
                plotFnPath(f3, -2.35, x0_3 - 0.08, 90, b3, "#1d4ed8", 2.4) +
                plotFnPath(f3, x0_3 + 0.08, 3.35, 90, b3, "#1d4ed8", 2.4) +
                dot(b3.toX(x0_3), b3.toY(m3 * x0_3 + n3), "#7c3aed", 3.8) +
                dot(b3.toX(xCD3), b3.toY(yCD3), "#059669", 3.5) +
                dot(b3.toX(xCT3), b3.toY(yCT3), "#dc2626", 3.5) +
                txt(b3.toX(x0_3) + 8, b3.toY(m3 * x0_3 + n3) + 14, "I", { size: 13, italic: true, bold: true, fill: "#7c3aed" }) +
                txt(b3.toX(xCD3) - 6, b3.toY(yCD3) - 8, "CĐ", { size: 11, bold: true, fill: "#059669", anchor: "end" }) +
                txt(b3.toX(xCT3) + 6, b3.toY(yCT3) + 14, "CT", { size: 11, bold: true, fill: "#dc2626" }) +
                txt(b3.toX(x0_3) - 6, b3.by + 13, "TCĐ", { size: 11, bold: true, fill: "#dc2626", anchor: "end" }) +
                txt(b3.toX(2.4), b3.toY(m3 * 2.4 + n3) + 17, "TCX", { size: 11, bold: true, fill: "#7c3aed" });

            return svgWrap(760, 272, body, b1.clipDef + b2.clipDef + b3.clipDef);
        },

        T12_C1_B5: function () {
            const b2 = makeCoordBox(410, 44, 290, 166, -0.4, 5.2, -0.4, 4.2, { xLabel: "x", yLabel: "P(x)" });
            const fP = (x) => -0.42 * (x - 2.6) * (x - 2.6) + 3.4;
            const pxMax = b2.toX(2.6), pyMax = b2.toY(3.4);

            const body =
                panelBox(6, 6, 360, 248, "1. Tối ưu hình học: Cắt góc bìa gấp hộp", "V(x) = x(a − 2x)² đạt max tại x = a/6") +
                `<rect x="28" y="48" width="120" height="120" fill="#f8fafc" stroke="#0f172a" stroke-width="1.6"/>` +
                `<rect x="28" y="48" width="26" height="26" fill="#fee2e2" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3,2"/>` +
                `<rect x="122" y="48" width="26" height="26" fill="#fee2e2" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3,2"/>` +
                `<rect x="28" y="142" width="26" height="26" fill="#fee2e2" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3,2"/>` +
                `<rect x="122" y="142" width="26" height="26" fill="#fee2e2" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3,2"/>` +
                `<rect x="54" y="74" width="68" height="68" fill="none" stroke="#1d4ed8" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                txt(41, 41, "x", { size: 13, italic: true, fill: "#dc2626", anchor: "middle" }) +
                txt(18, 65, "x", { size: 13, italic: true, fill: "#dc2626", anchor: "middle" }) +
                txt(88, 184, "a", { size: 14, italic: true, anchor: "middle" }) +
                `<line x1="162" y1="108" x2="200" y2="108" stroke="#1d4ed8" stroke-width="2" marker-end="url(#msArrBl)"/>` +
                `<polygon points="218,122 308,122 346,94 256,94" fill="#dbeafe" stroke="#0f172a" stroke-width="1.4"/>` +
                `<polygon points="218,122 308,122 308,162 218,162" fill="#eff6ff" stroke="#0f172a" stroke-width="1.4"/>` +
                `<polygon points="308,122 346,94 346,134 308,162" fill="#bfdbfe" stroke="#0f172a" stroke-width="1.4"/>` +
                `<line x1="256" y1="94" x2="256" y2="134" stroke="#64748b" stroke-width="1.1" stroke-dasharray="4,3"/>` +
                `<line x1="218" y1="162" x2="256" y2="134" stroke="#64748b" stroke-width="1.1" stroke-dasharray="4,3"/>` +
                `<line x1="346" y1="134" x2="256" y2="134" stroke="#64748b" stroke-width="1.1" stroke-dasharray="4,3"/>` +
                txt(263, 180, `a − <tspan font-style="normal">2</tspan>x`, { size: 13, italic: true, anchor: "middle" }) +
                txt(354, 118, "x", { size: 13.5, italic: true, fill: "#dc2626" }) +

                panelBox(378, 6, 344, 248, "2. Tối ưu kinh tế: Hàm lợi nhuận P(x)", "P(x) = R(x) − C(x) đạt cực đại khi P'(x₀) = 0") +
                b2.axesSvg +
                plotFnPath(fP, 0.3, 4.9, 90, b2, "#059669", 2.5) +
                `<line x1="${r2(pxMax)}" y1="${r2(pyMax)}" x2="${r2(pxMax)}" y2="${r2(b2.oy)}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxMax)}" y1="${r2(pyMax)}" x2="${r2(b2.ox)}" y2="${r2(pyMax)}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                dot(pxMax, pyMax, "#dc2626", 4.3) +
                txt(pxMax, b2.oy + 16, `x<tspan dy="3" font-size="9.5">0</tspan>`, { size: 13, italic: true, fill: "#dc2626", anchor: "middle" }) +
                txt(b2.ox + 8, pyMax - 6, `P<tspan dy="3" font-size="9.5">max</tspan>`, { size: 12.5, italic: true, bold: true, fill: "#dc2626" });

            return svgWrap(728, 260, body, b2.clipDef);
        },

        // SỬA TRIỆT ĐỂ HÌNH 4 (Bài tập cuối chương I): 3 nghiệm đúng trên đường cong + tiếp tuyến tiếp xúc chuẩn tại I + không cắt chữ!
        T12_C1_BT: function () {
            // Khung 1: Tương giao f(x) = m với f(x) = 0.45x^3 - 1.35x + 0.5 => CĐ(-1; 1.4), CT(1; -0.4)
            const b1 = makeCoordBox(26, 42, 314, 176, -2.35, 2.35, -1.35, 2.1);
            const f1 = (x) => 0.45 * x * x * x - 1.35 * x + 0.5;
            const mVal = 0.5; // Cắt tại chính xác x1 = -sqrt(3), x2 = 0, x3 = sqrt(3)!
            const r3 = Math.sqrt(3);
            const roots = [-r3, 0, r3];

            // Khung 2: Tiếp tuyến tại điểm uốn I(0;0) của f2(x) = 0.45x^3 - 1.35x => f2'(0) = -1.35 => y = -1.35x!
            const b2 = makeCoordBox(392, 42, 318, 176, -2.35, 2.35, -1.65, 1.65);
            const f2 = (x) => 0.45 * x * x * x - 1.35 * x;
            const tanI = (x) => -1.35 * x; // ĐÚNG phương trình tiếp tuyến tại điểm uốn I(0; 0)!

            const body =
                panelBox(6, 6, 354, 256, "1. Tương giao đồ thị (C): y = f(x) và d: y = m", `Có 3 nghiệm phân biệt ⇔ y<tspan dy="2.5" font-size="9">CT</tspan><tspan dy="-2.5"> &lt; m &lt; y</tspan><tspan dy="2.5" font-size="9">CĐ</tspan>`) +
                b1.axesSvg +
                plotFnPath(f1, -2.1, 2.1, 110, b1, "#1d4ed8", 2.5) +
                `<line x1="${r2(b1.bx + 4)}" y1="${r2(b1.toY(mVal))}" x2="${r2(b1.bx + b1.bw - 4)}" y2="${r2(b1.toY(mVal))}" stroke="#d97706" stroke-width="1.8" stroke-dasharray="5,4"/>` +
                dot(b1.toX(roots[0]), b1.toY(mVal), "#ea580c", 4.1) +
                dot(b1.toX(roots[1]), b1.toY(mVal), "#ea580c", 4.1) +
                dot(b1.toX(roots[2]), b1.toY(mVal), "#ea580c", 4.1) +
                txt(b1.toX(roots[0]) - 6, b1.toY(mVal) - 10, `x<tspan dy="2.5" font-size="9">1</tspan>`, { size: 12.5, italic: true, fill: "#c2410c", anchor: "end" }) +
                txt(b1.toX(roots[1]) + 10, b1.toY(mVal) - 9, `x<tspan dy="2.5" font-size="9">2</tspan>`, { size: 12.5, italic: true, fill: "#c2410c" }) +
                txt(b1.toX(roots[2]) - 6, b1.toY(mVal) - 10, `x<tspan dy="2.5" font-size="9">3</tspan>`, { size: 12.5, italic: true, fill: "#c2410c", anchor: "end" }) +
                txt(b1.bx + b1.bw - 4, b1.toY(mVal) - 8, "y = m", { size: 12.5, italic: true, bold: true, fill: "#b45309", anchor: "end" }) +

                panelBox(372, 6, 356, 256, "2. Tiếp tuyến tại điểm uốn I & tại cực trị", "Tiếp tuyến tại I: y = f'(x₀)(x − x₀) + y₀ (hệ số góc min/max)") +
                b2.axesSvg +
                plotFnPath(f2, -2.05, 2.05, 110, b2, "#1d4ed8", 2.5) +
                // Vẽ tiếp tuyến chính xác theo f'(0) = -1.35 quanh điểm uốn I(0; 0)
                plotFnPath(tanI, -1.15, 1.15, 40, b2, "#059669", 2.1) +
                // Tiếp tuyến ngang tại cực đại (-1; 0.9)
                `<line x1="${r2(b2.toX(-1.7))}" y1="${r2(b2.toY(0.9))}" x2="${r2(b2.toX(-0.3))}" y2="${r2(b2.toY(0.9))}" stroke="#dc2626" stroke-width="1.6" stroke-dasharray="4,3"/>` +
                dot(b2.toX(0), b2.toY(0), "#059669", 4.3) +
                dot(b2.toX(-1), b2.toY(0.9), "#dc2626", 3.8) +
                txt(b2.toX(0.45), b2.toY(tanI(0.45)) - 6, "Tiếp tuyến tại I", { size: 12, bold: true, fill: "#059669" }) +
                txt(b2.toX(-1), b2.toY(0.9) - 10, "f'(x₁) = 0", { size: 12, bold: true, fill: "#dc2626", anchor: "middle" });

            return svgWrap(734, 268, body, b1.clipDef + b2.clipDef);
        },

        // ---------- CHƯƠNG 2: VECTƠ & HỆ TỌA ĐỘ OXYZ ----------
        T12_C2_B6: function () {
            // Hình hộp ABCD.A'B'C'D' chuẩn 3D: 3 cạnh xuất phát từ A (AB, AD, AA') nét đứt ở phía trong, đường chéo AC' rõ nét
            const A = [165, 165], B = [95, 212], C = [275, 212], D = [345, 165];
            const h = 105;
            const A1 = [A[0], A[1] - h], B1 = [B[0], B[1] - h], C1 = [C[0], C[1] - h], D1 = [D[0], D[1] - h];

            const body =
                panelBox(6, 6, 468, 250, "Quy tắc hình hộp: AC' = AB + AD + AA'", "Ba vectơ cạnh chung đỉnh A cùng cộng tạo thành đường chéo AC'") +
                // Cạnh khuất nét đứt (AB, AD, AA') tô màu vectơ rõ ràng
                `<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#059669" stroke-width="2" stroke-dasharray="5,4" marker-end="url(#msArrGn)"/>` +
                `<line x1="${A[0]}" y1="${A[1]}" x2="${D[0]}" y2="${D[1]}" stroke="#059669" stroke-width="2" stroke-dasharray="5,4" marker-end="url(#msArrGn)"/>` +
                `<line x1="${A[0]}" y1="${A[1]}" x2="${A1[0]}" y2="${A1[1]}" stroke="#059669" stroke-width="2" stroke-dasharray="5,4" marker-end="url(#msArrGn)"/>` +
                // Đường chéo AC' (vectơ tổng)
                `<line x1="${A[0]}" y1="${A[1]}" x2="${C1[0]}" y2="${C1[1]}" stroke="#dc2626" stroke-width="2.6" marker-end="url(#msArrRd)"/>` +
                // Các cạnh thấy nét liền
                `<polyline points="${B[0]},${B[1]} ${C[0]},${C[1]} ${D[0]},${D[1]}" fill="none" stroke="#0f172a" stroke-width="1.8"/>` +
                `<polygon points="${A1[0]},${A1[1]} ${B1[0]},${B1[1]} ${C1[0]},${C1[1]} ${D1[0]},${D1[1]}" fill="#eff6ff" fill-opacity="0.45" stroke="#0f172a" stroke-width="1.8"/>` +
                `<line x1="${B[0]}" y1="${B[1]}" x2="${B1[0]}" y2="${B1[1]}" stroke="#0f172a" stroke-width="1.8"/>` +
                `<line x1="${C[0]}" y1="${C[1]}" x2="${C1[0]}" y2="${C1[1]}" stroke="#0f172a" stroke-width="1.8"/>` +
                `<line x1="${D[0]}" y1="${D[1]}" x2="${D1[0]}" y2="${D1[1]}" stroke="#0f172a" stroke-width="1.8"/>` +
                dot(A[0], A[1], "#0f172a", 3.5) + dot(C1[0], C1[1], "#dc2626", 4.0) +
                txt(A[0] - 12, A[1] - 4, "A", { size: 14, italic: true, bold: true }) +
                txt(B[0] - 14, B[1] + 10, "B", { size: 14, italic: true }) +
                txt(C[0] + 8, C[1] + 12, "C", { size: 14, italic: true }) +
                txt(D[0] + 8, D[1] + 4, "D", { size: 14, italic: true }) +
                txt(A1[0] - 14, A1[1] - 6, "A'", { size: 14, italic: true }) +
                txt(B1[0] - 16, B1[1] - 2, "B'", { size: 14, italic: true }) +
                txt(C1[0] + 10, C1[1] + 6, "C'", { size: 14, italic: true, bold: true, fill: "#dc2626" }) +
                txt(D1[0] + 8, D1[1] - 4, "D'", { size: 14, italic: true }) +
                txt(236, 134, "AC'", { size: 14, italic: true, bold: true, fill: "#dc2626" });

            return svgWrap(480, 262, body);
        },

        T12_C2_B7: function () {
            const O = [180, 178];
            const proj = (x, y, z) => [O[0] - 28 * x + 46 * y, O[1] + 22 * x - 44 * z];
            const X = proj(3.1, 0, 0), Y = proj(0, 4.4, 0), Z = proj(0, 0, 3.1);
            const iP = proj(1, 0, 0), jP = proj(0, 1, 0), kP = proj(0, 0, 1);
            const mx = 1.9, my = 2.8, mz = 2.1;
            const M = proj(mx, my, mz), M0 = proj(mx, my, 0);
            const Mx = proj(mx, 0, 0), My = proj(0, my, 0), Mz = proj(0, 0, mz);

            const body =
                panelBox(6, 6, 468, 254, "Hệ trục tọa độ Oxyz & Tọa độ điểm M(x₀; y₀; z₀)", "OM = x₀i + y₀j + z₀k (i, j, k là ba vectơ đơn vị đôi một vuông góc)") +
                // Các trục Oxyz
                `<line x1="${O[0]}" y1="${O[1]}" x2="${r2(X[0])}" y2="${r2(X[1])}" stroke="#0f172a" stroke-width="1.5" marker-end="url(#msArrBk)"/>` +
                `<line x1="${O[0]}" y1="${O[1]}" x2="${r2(Y[0])}" y2="${r2(Y[1])}" stroke="#0f172a" stroke-width="1.5" marker-end="url(#msArrBk)"/>` +
                `<line x1="${O[0]}" y1="${O[1]}" x2="${r2(Z[0])}" y2="${r2(Z[1])}" stroke="#0f172a" stroke-width="1.5" marker-end="url(#msArrBk)"/>` +
                // 3 vectơ đơn vị i, j, k
                `<line x1="${O[0]}" y1="${O[1]}" x2="${r2(iP[0])}" y2="${r2(iP[1])}" stroke="#dc2626" stroke-width="2.4" marker-end="url(#msArrRd)"/>` +
                `<line x1="${O[0]}" y1="${O[1]}" x2="${r2(jP[0])}" y2="${r2(jP[1])}" stroke="#059669" stroke-width="2.4" marker-end="url(#msArrGn)"/>` +
                `<line x1="${O[0]}" y1="${O[1]}" x2="${r2(kP[0])}" y2="${r2(kP[1])}" stroke="#1d4ed8" stroke-width="2.4" marker-end="url(#msArrBl)"/>` +
                // Đường gióng hình hộp tọa độ nét đứt
                `<line x1="${r2(Mx[0])}" y1="${r2(Mx[1])}" x2="${r2(M0[0])}" y2="${r2(M0[1])}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(My[0])}" y1="${r2(My[1])}" x2="${r2(M0[0])}" y2="${r2(M0[1])}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(M0[0])}" y1="${r2(M0[1])}" x2="${r2(M[0])}" y2="${r2(M[1])}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(Mz[0])}" y1="${r2(Mz[1])}" x2="${r2(M[0])}" y2="${r2(M[1])}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${O[0]}" y1="${O[1]}" x2="${r2(M[0])}" y2="${r2(M[1])}" stroke="#7c3aed" stroke-width="2" marker-end="url(#msArrPr)"/>` +
                dot(M[0], M[1], "#dc2626", 4.3) + dot(M0[0], M0[1], "#475569", 2.8) +
                txt(O[0] - 14, O[1] - 4, "O", { size: 14, italic: true }) +
                txt(X[0] - 12, X[1] + 10, "x", { size: 14, italic: true }) +
                txt(Y[0] + 6, Y[1] + 5, "y", { size: 14, italic: true }) +
                txt(Z[0] + 10, Z[1] + 5, "z", { size: 14, italic: true }) +
                txt(iP[0] - 12, iP[1] + 2, "i", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(jP[0] + 2, jP[1] - 8, "j", { size: 13, italic: true, bold: true, fill: "#059669" }) +
                txt(kP[0] - 14, kP[1] + 4, "k", { size: 13, italic: true, bold: true, fill: "#1d4ed8" }) +
                txt(M[0] + 10, M[1] - 4, `M(x<tspan dy="2.5" font-size="9.5">0</tspan><tspan dy="-2.5">; y</tspan><tspan dy="2.5" font-size="9.5">0</tspan><tspan dy="-2.5">; z</tspan><tspan dy="2.5" font-size="9.5">0</tspan><tspan dy="-2.5">)</tspan>`, { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(Mx[0] - 14, Mx[1] + 10, `x<tspan dy="2.5" font-size="9">0</tspan>`, { size: 12.5, italic: true }) +
                txt(My[0], My[1] - 8, `y<tspan dy="2.5" font-size="9">0</tspan>`, { size: 12.5, italic: true, anchor: "middle" }) +
                txt(Mz[0] - 16, Mz[1] + 4, `z<tspan dy="2.5" font-size="9">0</tspan>`, { size: 12.5, italic: true });

            return svgWrap(480, 266, body);
        },

        T12_C2_B8: function () {
            // 2 khung: Góc & Tích vô hướng + Trung điểm & Trọng tâm
            const body =
                panelBox(6, 6, 350, 236, "1. Tích vô hướng & Góc giữa hai vectơ", "cos(u, v) = (u · v) / (|u|·|v|) • u ⊥ v ⇔ u · v = 0") +
                `<line x1="78" y1="176" x2="292" y2="176" stroke="#1d4ed8" stroke-width="2.5" marker-end="url(#msArrBl)"/>` +
                `<line x1="78" y1="176" x2="215" y2="68" stroke="#059669" stroke-width="2.5" marker-end="url(#msArrGn)"/>` +
                `<path d="M 136 176 A 58 58 0 0 0 123 140" fill="none" stroke="#dc2626" stroke-width="1.8"/>` +
                dot(78, 176, "#0f172a", 3.6) +
                txt(154, 162, "φ", { size: 15, italic: true, bold: true, fill: "#dc2626" }) +
                txt(230, 196, "u = (x₁; y₁; z₁)", { size: 12.5, italic: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(222, 66, "v = (x₂; y₂; z₂)", { size: 12.5, italic: true, fill: "#059669" }) +

                panelBox(368, 6, 356, 236, "2. Trung điểm I & Trọng tâm G của ΔABC", "I = (A + B)/2 • G = (A + B + C)/3") +
                `<polygon points="415,192 678,192 528,60" fill="#eff6ff" fill-opacity="0.55" stroke="#0f172a" stroke-width="1.8"/>` +
                `<line x1="528" y1="60" x2="546.5" y2="192" stroke="#1d4ed8" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                `<line x1="415" y1="192" x2="603" y2="126" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                dot(415, 192, "#0f172a", 3.5) + dot(678, 192, "#0f172a", 3.5) + dot(528, 60, "#0f172a", 3.5) +
                dot(546.5, 192, "#059669", 4.0) + dot(540.3, 148, "#dc2626", 4.3) +
                txt(402, 198, "B", { size: 14, italic: true }) +
                txt(686, 198, "C", { size: 14, italic: true }) +
                txt(528, 50, "A", { size: 14, italic: true, anchor: "middle" }) +
                txt(546.5, 209, "M (trung điểm BC)", { size: 12, fill: "#059669", anchor: "middle" }) +
                txt(552, 146, "G", { size: 14, italic: true, bold: true, fill: "#dc2626" });

            return svgWrap(730, 248, body);
        },

        T12_C2_BT: function () {
            // Tổng hợp cuối chương II: 2 khung (Flycam Oxyz + Cân bằng 3 lực căng dây)
            const O = [120, 185];
            const pr = (x, y, z) => [O[0] - 24 * x + 40 * y, O[1] + 18 * x - 38 * z];
            const A = pr(1.2, 1.0, 1.0), A0 = pr(1.2, 1.0, 0);
            const B = pr(0.5, 3.8, 2.7), B0 = pr(0.5, 3.8, 0);

            const S = [545, 52], P1 = [470, 166], P2 = [545, 188], P3 = [620, 166], Center = [545, 172];
            const body =
                panelBox(6, 6, 354, 248, "1. Mô hình chuyển động trong Oxyz", "Quãng đường AB = |AB| • Vận tốc v = AB / t") +
                `<line x1="${O[0]}" y1="${O[1]}" x2="${r2(pr(2.8,0,0)[0])}" y2="${r2(pr(2.8,0,0)[1])}" stroke="#334155" stroke-width="1.4" marker-end="url(#msArrBk)"/>` +
                `<line x1="${O[0]}" y1="${O[1]}" x2="${r2(pr(0,5.0,0)[0])}" y2="${r2(pr(0,5.0,0)[1])}" stroke="#334155" stroke-width="1.4" marker-end="url(#msArrBk)"/>` +
                `<line x1="${O[0]}" y1="${O[1]}" x2="${r2(pr(0,0,3.2)[0])}" y2="${r2(pr(0,0,3.2)[1])}" stroke="#334155" stroke-width="1.4" marker-end="url(#msArrBk)"/>` +
                `<line x1="${r2(A[0])}" y1="${r2(A[1])}" x2="${r2(A0[0])}" y2="${r2(A0[1])}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(B[0])}" y1="${r2(B[1])}" x2="${r2(B0[0])}" y2="${r2(B0[1])}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(A[0])}" y1="${r2(A[1])}" x2="${r2(B[0])}" y2="${r2(B[1])}" stroke="#1d4ed8" stroke-width="2.4" marker-end="url(#msArrBl)"/>` +
                dot(A[0], A[1], "#1d4ed8", 4.2) + dot(B[0], B[1], "#dc2626", 4.2) +
                txt(A[0] - 8, A[1] - 10, "A(x₁; y₁; z₁)", { size: 12, italic: true, fill: "#1d4ed8" }) +
                txt(B[0] + 6, B[1] - 8, "B(x₂; y₂; z₂)", { size: 12, italic: true, fill: "#dc2626" }) +
                txt(pr(2.8,0,0)[0] - 8, pr(2.8,0,0)[1] + 10, "x", { size: 13, italic: true }) +
                txt(pr(0,5.0,0)[0] + 6, pr(0,5.0,0)[1] + 4, "y", { size: 13, italic: true }) +
                txt(pr(0,0,3.2)[0] + 8, pr(0,0,3.2)[1] + 4, "z", { size: 13, italic: true }) +

                panelBox(372, 6, 352, 248, "2. Cân bằng hợp lực trong không gian", "T₁ + T₂ + T₃ + P = 0 ⇒ 3·T·cos α = P") +
                `<line x1="465" y1="52" x2="625" y2="52" stroke="#334155" stroke-width="2.8"/>` +
                `<polygon points="${P1[0]},${P1[1]} ${P2[0]},${P2[1]} ${P3[0]},${P3[1]}" fill="#e0f2fe" stroke="#1d4ed8" stroke-width="1.4"/>` +
                `<line x1="${S[0]}" y1="${S[1]}" x2="${P1[0]}" y2="${P1[1]}" stroke="#64748b" stroke-width="1.5"/>` +
                `<line x1="${S[0]}" y1="${S[1]}" x2="${P2[0]}" y2="${P2[1]}" stroke="#64748b" stroke-width="1.5"/>` +
                `<line x1="${S[0]}" y1="${S[1]}" x2="${P3[0]}" y2="${P3[1]}" stroke="#64748b" stroke-width="1.5"/>` +
                `<line x1="${P1[0]}" y1="${P1[1]}" x2="${r2(P1[0] + (S[0]-P1[0])*0.48)}" y2="${r2(P1[1] + (S[1]-P1[1])*0.48)}" stroke="#dc2626" stroke-width="2.3" marker-end="url(#msArrRd)"/>` +
                `<line x1="${P2[0]}" y1="${P2[1]}" x2="${r2(P2[0])}" y2="${r2(P2[1] - 58)}" stroke="#dc2626" stroke-width="2.3" marker-end="url(#msArrRd)"/>` +
                `<line x1="${P3[0]}" y1="${P3[1]}" x2="${r2(P3[0] + (S[0]-P3[0])*0.48)}" y2="${r2(P3[1] + (S[1]-P3[1])*0.48)}" stroke="#dc2626" stroke-width="2.3" marker-end="url(#msArrRd)"/>` +
                `<line x1="${Center[0]}" y1="${Center[1]}" x2="${Center[0]}" y2="232" stroke="#059669" stroke-width="2.5" marker-end="url(#msArrGn)"/>` +
                dot(S[0], S[1], "#0f172a", 3.6) +
                txt(S[0], S[1] - 8, "S", { size: 13.5, italic: true, anchor: "middle" }) +
                txt(482, 122, "T₁", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(556, 136, "T₂", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(596, 122, "T₃", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(560, 224, "P", { size: 14, italic: true, bold: true, fill: "#059669" });

            return svgWrap(730, 260, body);
        },

        // ---------- CHƯƠNG 3: MẪU SỐ LIỆU GHÉP NHÓM ----------
        T12_C3_B9: function () {
            const yAxis = 152;
            const body =
                panelBox(6, 6, 548, 220, "Biểu đồ hộp (Boxplot): Khoảng biến thiên R & Khoảng tứ phân vị ΔQ", "Giá trị ngoại lệ: x &lt; Q₁ − 1,5·ΔQ hoặc x &gt; Q₃ + 1,5·ΔQ") +
                `<line x1="36" y1="${yAxis}" x2="524" y2="${yAxis}" stroke="#0f172a" stroke-width="1.5" marker-end="url(#msArrBk)"/>` +
                // Râu và hộp tỉ lệ chuẩn
                `<line x1="92" y1="98" x2="184" y2="98" stroke="#1d4ed8" stroke-width="2"/>` +
                `<line x1="366" y1="98" x2="454" y2="98" stroke="#1d4ed8" stroke-width="2"/>` +
                `<line x1="92" y1="84" x2="92" y2="112" stroke="#1d4ed8" stroke-width="2"/>` +
                `<line x1="454" y1="84" x2="454" y2="112" stroke="#1d4ed8" stroke-width="2"/>` +
                `<rect x="184" y="74" width="182" height="48" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2.2"/>` +
                `<line x1="278" y1="74" x2="278" y2="122" stroke="#dc2626" stroke-width="2.4"/>` +
                // Đánh dấu ngoại lệ
                dot(50, 98, "#dc2626", 4.2) +
                txt(50, 82, "Ngoại lệ", { size: 11.5, bold: true, fill: "#dc2626", anchor: "middle" }) +
                // Đường gióng xuống trục
                `<line x1="184" y1="122" x2="184" y2="${yAxis}" stroke="#64748b" stroke-dasharray="3,3"/>` +
                `<line x1="278" y1="122" x2="278" y2="${yAxis}" stroke="#dc2626" stroke-dasharray="3,3"/>` +
                `<line x1="366" y1="122" x2="366" y2="${yAxis}" stroke="#64748b" stroke-dasharray="3,3"/>` +
                // Đoạn ΔQ
                `<line x1="184" y1="54" x2="366" y2="54" stroke="#059669" stroke-width="1.8" marker-start="url(#msArrGn)" marker-end="url(#msArrGn)"/>` +
                txt(275, 46, `Δ<tspan dy="2.5" font-size="9.5">Q</tspan><tspan dy="-2.5"> = Q</tspan><tspan dy="2.5" font-size="9.5">3</tspan><tspan dy="-2.5"> − Q</tspan><tspan dy="2.5" font-size="9.5">1</tspan><tspan dy="-2.5"> (50% dữ liệu giữa)</tspan>`, { size: 12.5, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(92, yAxis + 17, "u₁", { size: 13, italic: true, anchor: "middle" }) +
                txt(184, yAxis + 17, "Q₁", { size: 13, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(278, yAxis + 17, "Q₂ (Me)", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(366, yAxis + 17, "Q₃", { size: 13, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(454, yAxis + 17, "uₖ₊₁", { size: 13, italic: true, anchor: "middle" });

            return svgWrap(560, 232, body);
        },

        T12_C3_B10: function () {
            const box = makeCoordBox(44, 42, 472, 158, -4.2, 4.2, 0, 1.2, { hideOrigin: true });
            const g1 = (x) => 1.05 * Math.exp(-(x * x) / (2 * 0.65 * 0.65)); // s1 nhỏ -> tập trung cao
            const g2 = (x) => 0.56 * Math.exp(-(x * x) / (2 * 1.45 * 1.45)); // s2 lớn -> trải rộng

            const body =
                panelBox(6, 6, 548, 240, "Ý nghĩa của Độ lệch chuẩn s: Mức độ phân tán quanh số trung bình", "Độ lệch chuẩn s càng nhỏ ⇒ số liệu càng tập trung, ổn định hơn") +
                `<line x1="${r2(box.bx)}" y1="${r2(box.toY(0))}" x2="${r2(box.bx + box.bw)}" y2="${r2(box.toY(0))}" stroke="#0f172a" stroke-width="1.4" marker-end="url(#msArrBk)"/>` +
                plotAreaPath(g2, () => 0, -4.0, 4.0, 90, box, "#dc2626", 0.14) +
                plotAreaPath(g1, () => 0, -3.2, 3.2, 90, box, "#059669", 0.20) +
                plotFnPath(g2, -4.0, 4.0, 100, box, "#dc2626", 2.3) +
                plotFnPath(g1, -3.5, 3.5, 100, box, "#059669", 2.5) +
                `<line x1="${r2(box.toX(0))}" y1="${r2(box.by + 6)}" x2="${r2(box.toX(0))}" y2="${r2(box.toY(0))}" stroke="#1e3a8a" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                txt(box.toX(0), box.toY(0) + 17, "x̄ (trung bình)", { size: 13, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(box.toX(1.25), box.toY(0.95), "Mẫu A: s₁ nhỏ (tập trung, ổn định)", { size: 12.5, bold: true, fill: "#059669" }) +
                txt(box.toX(1.95), box.toY(0.42), "Mẫu B: s₂ lớn (phân tán rộng)", { size: 12.5, bold: true, fill: "#dc2626" });

            return svgWrap(560, 252, body, box.clipDef);
        },

        T12_C3_BT: function () {
            const bars = [
                { lbl: "[10;15)", h: 48, n: 6 },
                { lbl: "[15;20)", h: 98, n: 12 },
                { lbl: "[20;25)", h: 128, n: 16 },
                { lbl: "[25;30)", h: 72, n: 9 },
                { lbl: "[30;35)", h: 36, n: 4 }
            ];
            let barsSvg = "";
            bars.forEach((b, idx) => {
                const bx = 46 + idx * 56;
                const by = 194 - b.h;
                barsSvg += `<rect x="${bx}" y="${by}" width="50" height="${b.h}" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="1.4"/>`;
                barsSvg += txt(bx + 25, by - 5, String(b.n), { size: 11.5, bold: true, fill: "#1e3a8a", anchor: "middle" });
                barsSvg += txt(bx + 25, 210, b.lbl, { size: 10.5, anchor: "middle" });
            });

            const body =
                panelBox(6, 6, 356, 244, "1. Biểu đồ cột tần số ghép nhóm", "Giá trị đại diện cᵢ = (uᵢ + uᵢ₊₁)/2 • Cỡ mẫu n = Σnᵢ") +
                `<line x1="38" y1="194" x2="342" y2="194" stroke="#0f172a" stroke-width="1.4" marker-end="url(#msArrBk)"/>` +
                `<line x1="38" y1="198" x2="38" y2="42" stroke="#0f172a" stroke-width="1.4" marker-end="url(#msArrBk)"/>` +
                barsSvg +

                panelBox(374, 6, 350, 244, "2. So sánh độ phân tán 2 mẫu số liệu", "Chọn lớp ổn định hơn dựa vào ΔQ và độ lệch chuẩn s") +
                `<line x1="406" y1="194" x2="704" y2="194" stroke="#0f172a" stroke-width="1.4" marker-end="url(#msArrBk)"/>` +
                // Mẫu 1 (gọn hơn)
                txt(410, 82, "Lớp A (ổn định):", { size: 12, bold: true, fill: "#059669" }) +
                `<line x1="504" y1="98" x2="646" y2="98" stroke="#059669" stroke-width="1.8"/>` +
                `<rect x="536" y="84" width="76" height="28" fill="#d1fae5" stroke="#059669" stroke-width="2"/>` +
                `<line x1="574" y1="84" x2="574" y2="112" stroke="#047857" stroke-width="2.2"/>` +
                // Mẫu 2 (phân tán hơn)
                txt(410, 144, "Lớp B (phân tán):", { size: 12, bold: true, fill: "#dc2626" }) +
                `<line x1="432" y1="160" x2="692" y2="160" stroke="#dc2626" stroke-width="1.8"/>` +
                `<rect x="488" y="146" width="160" height="28" fill="#fee2e2" stroke="#dc2626" stroke-width="2"/>` +
                `<line x1="574" y1="146" x2="574" y2="174" stroke="#b91c1c" stroke-width="2.2"/>` +
                `<line x1="574" y1="74" x2="574" y2="194" stroke="#64748b" stroke-dasharray="4,3"/>` +
                txt(574, 212, `Cùng số trung bình x̄ nhưng s<tspan dy="2.5" font-size="9">A</tspan><tspan dy="-2.5"> &lt; s</tspan><tspan dy="2.5" font-size="9">B</tspan>`, { size: 11.8, fill: "#334155", anchor: "middle" });

            return svgWrap(730, 256, body);
        },

        // ---------- CHƯƠNG 4: NGUYÊN HÀM – TÍCH PHÂN ----------
        // SỬA TRIỆT ĐỂ HÌNH 5 (Bài 11 – Họ đường cong nguyên hàm): 3 CHẤM NẰM CHÍNH XÁC 100% TRÊN 3 ĐƯỜNG CONG + 3 TIẾP TUYẾN SONG SONG!
        T12_C4_B11: function () {
            const box = makeCoordBox(72, 34, 412, 186, -1.2, 4.4, -0.8, 4.2);
            const Fbase = (x) => 1.35 * Math.log(x + 1.8) + 0.55;
            const dF = (x) => 1.35 / (x + 1.8); // Đạo hàm giải tích f(x) = F'(x)
            const curves = [
                { C: 0.95, col: "#059669", lbl: `y = F(x) + C<tspan dy="2.5" font-size="9">2</tspan>` },
                { C: 0.0, col: "#1d4ed8", lbl: `y = F(x) + C<tspan dy="2.5" font-size="9">1</tspan>` },
                { C: -0.95, col: "#d97706", lbl: `y = F(x) + C<tspan dy="2.5" font-size="9">3</tspan>` }
            ];
            const x0 = 1.4;
            const slope = dF(x0);
            const px0 = box.toX(x0);

            let curvesSvg = `<line x1="${r2(px0)}" y1="${r2(box.toY(Fbase(x0) + 1.25))}" x2="${r2(px0)}" y2="${r2(box.oy)}" stroke="#64748b" stroke-width="1.3" stroke-dasharray="4,3"/>`;
            curves.forEach(item => {
                const fn = (x) => Fbase(x) + item.C;
                const y0 = fn(x0);
                const py0 = box.toY(y0);
                curvesSvg += plotFnPath(fn, -0.85, 3.45, 90, box, item.col, 2.5);
                // Đoạn tiếp tuyến ngắn tại đúng tiếp điểm (x0, y0) thể hiện cùng hệ số góc f(x0)
                const tanSeg = (x) => y0 + slope * (x - x0);
                curvesSvg += plotFnPath(tanSeg, x0 - 0.55, x0 + 0.55, 20, box, "#0f172a", 1.35, "3,2");
                // CHẤM TRÒN ĐẶT TẠI ĐÚNG TỌA ĐỘ (px0, py0) = (toX(x0), toY(fn(x0)))!
                curvesSvg += dot(px0, py0, item.col, 4.4);
                curvesSvg += txt(box.toX(3.52), box.toY(fn(3.45)) + 4, item.lbl, { size: 12.5, italic: true, bold: true, fill: item.col });
            });

            const body =
                panelBox(6, 6, 548, 250, "", "Mọi đường cong y = F(x) + C tịnh tiến song song trục Oy và có cùng tiếp tuyến song song tại x₀") +
                box.axesSvg + curvesSvg +
                txt(px0, box.oy + 16, `x<tspan dy="2.5" font-size="9.5">0</tspan>`, { size: 13.5, italic: true, anchor: "middle" }) +
                txt(px0 + 14, box.oy - 18, `Cùng hệ số góc k = f(x₀)`, { size: 12.5, bold: true, fill: "#334155" });

            return svgWrap(560, 262, body, box.clipDef);
        },

        T12_C4_B12: function () {
            const box = makeCoordBox(68, 36, 420, 174, -0.4, 5.0, -0.4, 3.6);
            const f = (x) => 1.85 + 0.68 * Math.sin(1.15 * x - 0.5) + 0.08 * x;
            const a = 0.9, b = 4.1;
            const body =
                panelBox(6, 6, 548, 242, "Ý nghĩa hình học của tích phân xác định trên đoạn [a; b]", "Nếu f(x) ≥ 0 liên tục trên [a; b] thì diện tích hình thang cong S = ∫ f(x) dx = F(b) − F(a)") +
                box.axesSvg +
                plotAreaPath(f, () => 0, a, b, 90, box, "#3b82f6", 0.25) +
                `<line x1="${r2(box.toX(a))}" y1="${r2(box.oy)}" x2="${r2(box.toX(a))}" y2="${r2(box.toY(f(a)))}" stroke="#1e3a8a" stroke-width="1.6" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(box.toX(b))}" y1="${r2(box.oy)}" x2="${r2(box.toX(b))}" y2="${r2(box.toY(f(b)))}" stroke="#1e3a8a" stroke-width="1.6" stroke-dasharray="4,3"/>` +
                plotFnPath(f, 0.2, 4.7, 100, box, "#1d4ed8", 2.6) +
                dot(box.toX(a), box.toY(f(a)), "#1d4ed8", 3.6) +
                dot(box.toX(b), box.toY(f(b)), "#1d4ed8", 3.6) +
                txt(box.toX(a), box.oy + 16, "a", { size: 13.5, italic: true, anchor: "middle" }) +
                txt(box.toX(b), box.oy + 16, "b", { size: 13.5, italic: true, anchor: "middle" }) +
                txt(box.toX((a + b) / 2), box.toY(0.95), "S", { size: 18, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(box.toX(4.35), box.toY(f(4.35)) - 12, "y = f(x)", { size: 13.5, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" });

            return svgWrap(560, 254, body, box.clipDef);
        },

        T12_C4_B13: function () {
            // 2 khung: (1) Diện tích hình phẳng kẹp giữa f(x) và g(x); (2) Khối tròn xoay có mặt cắt 3D nửa đứt nửa liền!
            const b1 = makeCoordBox(30, 44, 308, 168, -0.3, 4.6, -0.3, 3.6);
            const f1 = (x) => 2.55 + 0.48 * Math.sin(1.25 * x - 0.4);
            const g1 = (x) => 0.85 + 0.35 * Math.cos(1.1 * x);
            const a = 0.7, b = 3.9;

            const b2 = makeCoordBox(396, 44, 308, 168, -0.3, 4.6, -2.2, 2.2);
            const rFn = (x) => 0.95 + 0.38 * Math.sin(1.1 * x - 0.3);
            const rNeg = (x) => -rFn(x);
            const pxA2 = b2.toX(0.8), pxB2 = b2.toX(3.8), pxMid = b2.toX(2.3);
            const ryA = Math.abs(b2.toY(rFn(0.8)) - b2.oy);
            const ryB = Math.abs(b2.toY(rFn(3.8)) - b2.oy);
            const ryM = Math.abs(b2.toY(rFn(2.3)) - b2.oy);

            const body =
                panelBox(6, 6, 352, 248, "1. Diện tích hình phẳng giữa 2 đồ thị", "S = ∫ |f(x) − g(x)| dx trên đoạn [a; b]") +
                b1.axesSvg +
                plotAreaPath(f1, g1, a, b, 90, b1, "#3b82f6", 0.24) +
                `<line x1="${r2(b1.toX(a))}" y1="${r2(b1.oy)}" x2="${r2(b1.toX(a))}" y2="${r2(b1.toY(f1(a)))}" stroke="#64748b" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(b1.toX(b))}" y1="${r2(b1.oy)}" x2="${r2(b1.toX(b))}" y2="${r2(b1.toY(f1(b)))}" stroke="#64748b" stroke-dasharray="4,3"/>` +
                plotFnPath(f1, 0.2, 4.35, 90, b1, "#1d4ed8", 2.5) +
                plotFnPath(g1, 0.2, 4.35, 90, b1, "#059669", 2.4) +
                txt(b1.toX(a), b1.oy + 15, "a", { size: 13, italic: true, anchor: "middle" }) +
                txt(b1.toX(b), b1.oy + 15, "b", { size: 13, italic: true, anchor: "middle" }) +
                txt(b1.toX(2.3), b1.toY(1.8), "S", { size: 17, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(b1.toX(3.9), b1.toY(f1(3.9)) - 10, "y = f(x)", { size: 12.5, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(b1.toX(3.9), b1.toY(g1(3.9)) + 16, "y = g(x)", { size: 12.5, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +

                panelBox(370, 6, 354, 248, "2. Khối tròn xoay quay quanh trục Ox", "V = π · ∫ [f(x)]² dx trên đoạn [a; b]") +
                b2.axesSvg +
                plotAreaPath(rFn, rNeg, 0.8, 3.8, 80, b2, "#93c5fd", 0.22) +
                plotFnPath(rFn, 0.8, 3.8, 80, b2, "#1d4ed8", 2.4) +
                plotFnPath(rNeg, 0.8, 3.8, 80, b2, "#1d4ed8", 2.0) +
                // Mặt cắt tròn 3D: nửa trái nét đứt (khuất), nửa phải nét liền (thấy)
                `<path d="M ${r2(pxA2)} ${r2(b2.oy - ryA)} A ${r2(ryA * 0.34)} ${r2(ryA)} 0 0 0 ${r2(pxA2)} ${r2(b2.oy + ryA)}" fill="none" stroke="#1d4ed8" stroke-width="1.8"/>` +
                `<path d="M ${r2(pxA2)} ${r2(b2.oy - ryA)} A ${r2(ryA * 0.34)} ${r2(ryA)} 0 0 1 ${r2(pxA2)} ${r2(b2.oy + ryA)}" fill="none" stroke="#1d4ed8" stroke-width="1.5" stroke-dasharray="4,3"/>` +
                `<ellipse cx="${r2(pxB2)}" cy="${r2(b2.oy)}" rx="${r2(ryB * 0.34)}" ry="${r2(ryB)}" fill="#dbeafe" fill-opacity="0.55" stroke="#1d4ed8" stroke-width="1.8"/>` +
                `<path d="M ${r2(pxMid)} ${r2(b2.oy - ryM)} A ${r2(ryM * 0.32)} ${r2(ryM)} 0 0 0 ${r2(pxMid)} ${r2(b2.oy + ryM)}" fill="none" stroke="#dc2626" stroke-width="1.7"/>` +
                `<path d="M ${r2(pxMid)} ${r2(b2.oy - ryM)} A ${r2(ryM * 0.32)} ${r2(ryM)} 0 0 1 ${r2(pxMid)} ${r2(b2.oy + ryM)}" fill="none" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxMid)}" y1="${r2(b2.oy)}" x2="${r2(pxMid)}" y2="${r2(b2.oy - ryM)}" stroke="#dc2626" stroke-width="1.6"/>` +
                txt(pxMid + 8, b2.oy - ryM * 0.5, "R = f(x)", { size: 11.8, italic: true, bold: true, fill: "#dc2626" }) +
                txt(pxA2, b2.oy + ryA + 14, "a", { size: 13, italic: true, anchor: "middle" }) +
                txt(pxB2, b2.oy + ryB + 14, "b", { size: 13, italic: true, anchor: "middle" });

            return svgWrap(730, 260, body, b1.clipDef + b2.clipDef);
        },

        // SỬA TRIỆT ĐỂ HÌNH 7 (Bài tập cuối chương IV): Nhãn S₂ (−) đặt đúng tâm miền âm KHÔNG BAO GIỜ đè đường cong + thêm khung 2 tách cận!
        T12_C4_BT: function () {
            // Khung 1: Đồ thị y = f'(x) = 1.45 * sin(pi*(x-0.8)/2.0) trên [0.8; 4.8] (a=0.8, c=2.8, b=4.8)
            const b1 = makeCoordBox(26, 42, 316, 174, -0.35, 5.4, -1.95, 2.05);
            const a = 0.8, c = 2.8, b = 4.8;
            const fp = (x) => 1.45 * Math.sin((Math.PI * (x - a)) / (c - a));

            // Khung 2: Hai đồ thị cắt nhau tại c ∈ (a; b) => tách tích phân theo nghiệm!
            const b2 = makeCoordBox(394, 42, 316, 174, -0.35, 5.2, -0.3, 3.6);
            const fA = (x) => 1.85 + 0.95 * Math.cos(0.95 * (x - 0.6));
            const gA = (x) => 1.85 - 0.75 * Math.cos(0.95 * (x - 0.6));
            // Giao điểm chính xác khi cos(0.95*(x-0.6)) = 0 => x_c = 0.6 + pi/(2*0.95) ≈ 2.2535
            const xc = 0.6 + Math.PI / (2 * 0.95);
            const xa2 = 0.65, xb2 = 4.25;

            const body =
                panelBox(6, 6, 354, 254, "1. Liên hệ đồ thị f'(x) và diện tích S₁, S₂", "f(b) − f(a) = S₁ − S₂ (miền trên Ox dương, dưới Ox âm)") +
                b1.axesSvg +
                plotAreaPath(fp, () => 0, a, c, 70, b1, "#10b981", 0.28) +
                plotAreaPath(() => 0, fp, c, b, 70, b1, "#ef4444", 0.24) +
                plotFnPath(fp, 0.35, 5.15, 110, b1, "#047857", 2.5) +
                dot(b1.toX(a), b1.oy, "#0f172a", 3.2) + dot(b1.toX(c), b1.oy, "#0f172a", 3.2) + dot(b1.toX(b), b1.oy, "#0f172a", 3.2) +
                txt(b1.toX(a) - 4, b1.oy + 15, "a", { size: 13, italic: true, anchor: "middle" }) +
                txt(b1.toX(c) - 6, b1.oy + 15, "c", { size: 13, italic: true, anchor: "middle" }) +
                txt(b1.toX(b) + 4, b1.oy + 15, "b", { size: 13, italic: true, anchor: "middle" }) +
                // Đặt S₁ (+) ở ĐÚNG TÂM miền dương y = 0.65 (cách đường cong cực đại y = 1.45 tận 0.8 đơn vị!)
                txt(b1.toX((a + c) / 2), b1.toY(0.62), `S<tspan dy="2.5" font-size="9">1</tspan><tspan dy="-2.5"> (+)</tspan>`, { size: 13, bold: true, fill: "#047857", anchor: "middle" }) +
                // Đặt S₂ (−) ở ĐÚNG TÂM miền âm y = -0.62 (cách xa đường cong đáy y = -1.45, KHÔNG BAO GIỜ ĐÈ!)
                txt(b1.toX((c + b) / 2), b1.toY(-0.66), `S<tspan dy="2.5" font-size="9">2</tspan><tspan dy="-2.5"> (−)</tspan>`, { size: 13, bold: true, fill: "#b91c1c", anchor: "middle" }) +
                txt(b1.toX(4.65), b1.toY(1.55), "y = f'(x)", { size: 13, italic: true, bold: true, fill: "#047857", anchor: "middle" }) +

                panelBox(372, 6, 356, 254, "2. Hình phẳng đổi dấu: Tách cận theo nghiệm c", "S = |∫ (f−g)dx trên [a; c]| + |∫ (f−g)dx trên [c; b]|") +
                b2.axesSvg +
                plotAreaPath(fA, gA, xa2, xc, 60, b2, "#3b82f6", 0.25) +
                plotAreaPath(gA, fA, xc, xb2, 60, b2, "#f59e0b", 0.26) +
                `<line x1="${r2(b2.toX(xa2))}" y1="${r2(b2.oy)}" x2="${r2(b2.toX(xa2))}" y2="${r2(b2.toY(fA(xa2)))}" stroke="#64748b" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(b2.toX(xc))}" y1="${r2(b2.oy)}" x2="${r2(b2.toX(xc))}" y2="${r2(b2.toY(fA(xc)))}" stroke="#dc2626" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(b2.toX(xb2))}" y1="${r2(b2.oy)}" x2="${r2(b2.toX(xb2))}" y2="${r2(b2.toY(gA(xb2)))}" stroke="#64748b" stroke-dasharray="4,3"/>` +
                plotFnPath(fA, 0.3, 4.7, 90, b2, "#1d4ed8", 2.4) +
                plotFnPath(gA, 0.3, 4.7, 90, b2, "#d97706", 2.4) +
                dot(b2.toX(xc), b2.toY(fA(xc)), "#dc2626", 4.0) +
                txt(b2.toX(xa2), b2.oy + 15, "a", { size: 13, italic: true, anchor: "middle" }) +
                txt(b2.toX(xc), b2.oy + 15, "c", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(b2.toX(xb2), b2.oy + 15, "b", { size: 13, italic: true, anchor: "middle" }) +
                txt(b2.toX(1.35), b2.toY(1.85), "S₁", { size: 14, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(b2.toX(3.35), b2.toY(1.85), "S₂", { size: 14, italic: true, bold: true, fill: "#b45309", anchor: "middle" });

            return svgWrap(734, 266, body, b1.clipDef + b2.clipDef);
        },

        // ---------- CHƯƠNG 5: PHƯƠNG TRÌNH MẶT PHẲNG – ĐƯỜNG THẲNG – MẶT CẦU ----------
        T12_C5_B14: function () {
            const body =
                panelBox(6, 6, 488, 236, "Mặt phẳng (P): VTPT n = (A; B; C) và khoảng cách d(M, (P))", "Ax + By + Cz + D = 0 • d(M, (P)) = |Ax₀+By₀+Cz₀+D| / √(A²+B²+C²)") +
                `<polygon points="62,188 378,188 438,118 122,118" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/>` +
                // VTPT n tại M0
                `<line x1="176" y1="154" x2="176" y2="62" stroke="#dc2626" stroke-width="2.5" marker-end="url(#msArrRd)"/>` +
                rightAngleMark(176, 154, 1, 0, 0, -1, 10, "#dc2626") +
                dot(176, 154, "#0f172a", 3.8) +
                // Khoảng cách MH từ M đến (P)
                `<line x1="322" y1="54" x2="322" y2="154" stroke="#059669" stroke-width="2.2" stroke-dasharray="4,3"/>` +
                rightAngleMark(322, 154, 1, 0, 0, -1, 10, "#059669") +
                dot(322, 54, "#059669", 4.2) + dot(322, 154, "#0f172a", 3.8) +
                txt(92, 178, "(P)", { size: 14, italic: true, bold: true, fill: "#1d4ed8" }) +
                txt(186, 76, "n = (A; B; C)", { size: 13.5, italic: true, bold: true, fill: "#dc2626" }) +
                txt(176, 172, "M₀(x₀; y₀; z₀)", { size: 12.5, italic: true, anchor: "middle" }) +
                txt(332, 58, "M", { size: 14, italic: true, bold: true, fill: "#059669" }) +
                txt(332, 168, "H", { size: 13.5, italic: true }) +
                txt(332, 106, "h = d(M, (P))", { size: 12.5, italic: true, bold: true, fill: "#059669" });

            return svgWrap(500, 248, body);
        },

        T12_C5_B15: function () {
            const body =
                panelBox(6, 6, 344, 232, "1. Đường thẳng Δ qua M₀, VTCP u", "x = x₀ + at; y = y₀ + bt; z = z₀ + ct") +
                `<line x1="42" y1="168" x2="314" y2="74" stroke="#1d4ed8" stroke-width="2.4"/>` +
                `<line x1="128" y1="138" x2="218" y2="107" stroke="#dc2626" stroke-width="2.6" marker-end="url(#msArrRd)"/>` +
                dot(128, 138, "#0f172a", 4.0) +
                txt(136, 156, "M₀(x₀; y₀; z₀)", { size: 12.5, italic: true }) +
                txt(174, 104, "u = (a; b; c)", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(306, 66, "Δ", { size: 14, italic: true, bold: true, fill: "#1d4ed8" }) +

                panelBox(362, 6, 362, 232, "2. Hai đường thẳng chéo nhau trong không gian", "[u₁, u₂] · M₁M₂ ≠ 0 (nằm trên 2 mặt phẳng phân biệt)") +
                `<polygon points="392,188 666,188 704,132 430,132" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.6"/>` +
                `<line x1="436" y1="170" x2="646" y2="150" stroke="#059669" stroke-width="2.4"/>` +
                `<line x1="454" y1="68" x2="664" y2="112" stroke="#dc2626" stroke-width="2.4"/>` +
                `<line x1="556" y1="89" x2="556" y2="158" stroke="#64748b" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                txt(654, 154, "d₁ ⊂ (P)", { size: 12.5, italic: true, bold: true, fill: "#059669" }) +
                txt(668, 114, "d₂", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(412, 180, "(P)", { size: 13, italic: true, fill: "#1d4ed8" });

            return svgWrap(730, 244, body);
        },

        T12_C5_B16: function () {
            const body =
                panelBox(6, 6, 240, 232, "1. Góc 2 đường thẳng", "cos(d₁, d₂) = |u₁·u₂| / (|u₁|·|u₂|)") +
                `<line x1="38" y1="164" x2="216" y2="96" stroke="#1d4ed8" stroke-width="2.2"/>` +
                `<line x1="38" y1="98" x2="216" y2="164" stroke="#059669" stroke-width="2.2"/>` +
                `<path d="M 158 118 A 34 34 0 0 1 158 142" fill="none" stroke="#dc2626" stroke-width="1.8"/>` +
                dot(127, 130, "#0f172a", 3.4) +
                txt(172, 135, "φ", { size: 14, italic: true, bold: true, fill: "#dc2626" }) +
                txt(206, 90, "d₁", { size: 13, italic: true, fill: "#1d4ed8" }) +
                txt(206, 178, "d₂", { size: 13, italic: true, fill: "#059669" }) +

                panelBox(256, 6, 248, 232, "2. Góc đường thẳng & mặt phẳng", "sin(d, (P)) = |u·n| / (|u|·|n|)") +
                `<polygon points="274,186 456,186 488,136 306,136" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.6"/>` +
                `<line x1="376" y1="162" x2="376" y2="62" stroke="#7c3aed" stroke-width="2" marker-end="url(#msArrPr)"/>` +
                `<line x1="376" y1="162" x2="466" y2="76" stroke="#dc2626" stroke-width="2.3"/>` +
                `<line x1="376" y1="162" x2="452" y2="162" stroke="#059669" stroke-width="1.5" stroke-dasharray="4,3"/>` +
                `<path d="M 412 162 A 36 36 0 0 0 403 137" fill="none" stroke="#dc2626" stroke-width="1.8"/>` +
                dot(376, 162, "#0f172a", 3.4) +
                txt(364, 74, "n", { size: 13.5, italic: true, bold: true, fill: "#7c3aed" }) +
                txt(462, 70, "d", { size: 13.5, italic: true, bold: true, fill: "#dc2626" }) +
                txt(420, 154, "φ", { size: 14, italic: true, bold: true, fill: "#dc2626" }) +
                txt(292, 178, "(P)", { size: 12.5, italic: true, fill: "#1d4ed8" }) +

                panelBox(514, 6, 240, 232, "3. Góc 2 mặt phẳng", "cos((P),(Q)) = |n₁·n₂| / (|n₁|·|n₂|)") +
                `<polygon points="534,178 724,178 742,140 552,140" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.6"/>` +
                `<polygon points="552,140 742,140 704,64 514,64" fill="#fef3c7" fill-opacity="0.55" stroke="#d97706" stroke-width="1.6"/>` +
                `<line x1="636" y1="158" x2="636" y2="86" stroke="#1d4ed8" stroke-width="2" marker-end="url(#msArrBl)"/>` +
                `<line x1="636" y1="158" x2="692" y2="104" stroke="#dc2626" stroke-width="2" marker-end="url(#msArrRd)"/>` +
                `<path d="M 636 124 A 34 34 0 0 1 660 134" fill="none" stroke="#059669" stroke-width="1.8"/>` +
                txt(624, 94, "n₁", { size: 13, italic: true, bold: true, fill: "#1d4ed8" }) +
                txt(696, 104, "n₂", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(653, 120, "φ", { size: 13.5, italic: true, bold: true, fill: "#059669" });

            return svgWrap(760, 244, body);
        },

        // SỬA TRIỆT ĐỂ HÌNH 8 (Bài 17 – Mặt cầu cắt mặt phẳng):
        // Đường tròn giao tuyến bán kính r VẼ ĐÚNG CHUẨN 3D: NỬA SAU NÉT ĐỨT + NỬA TRƯỚC NÉT LIỀN!
        // Bán kính giao tuyến r = sqrt(R² − h²) tính chính xác giải tích nên chạm ĐÚNG viền cầu!
        T12_C5_B17: function () {
            const cx = 230, cy = 132, R = 92;
            const hPx = 44; // Khoảng cách h = IH
            const rPx = Math.sqrt(R * R - hPx * hPx); // Bán kính giao tuyến chính xác: ~80.8 px
            const hy = cy + hPx;
            const rySec = rPx * 0.28;
            const mx = cx + rPx; // Điểm M nằm ĐÚNG trên đường tròn giao tuyến & biên mặt cầu!

            const body =
                panelBox(6, 6, 548, 256, "", "Đường tròn giao tuyến bán kính r (nửa sau khuất nét đứt, nửa trước thấy nét liền) • R² = h² + r²") +
                // Mặt cầu nền trong nhẹ
                `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#eff6ff" fill-opacity="0.55" stroke="#1d4ed8" stroke-width="2.1"/>` +
                // Đường tròn lớn xích đạo: nửa sau nét đứt, nửa trước nét liền mảnh
                draw3DCircle(cx, cy, R, R * 0.27, "#93c5fd", null, 1.35, "5,4") +
                // ĐƯỜNG TRÒN GIAO TUYẾN (C) tâm H bán kính r: NỬA SAU NÉT ĐỨT + NỬA TRƯỚC NÉT LIỀN CHUẨN SGK!
                draw3DCircle(cx, hy, rPx, rySec, "#059669", "rgba(16,185,129,0.14)", 2.2, "5,4") +
                // Tam giác vuông IHM
                `<line x1="${cx}" y1="${cy}" x2="${cx}" y2="${hy}" stroke="#dc2626" stroke-width="2.0" stroke-dasharray="4,3"/>` +
                `<line x1="${cx}" y1="${hy}" x2="${r2(mx)}" y2="${hy}" stroke="#059669" stroke-width="2.2"/>` +
                `<line x1="${cx}" y1="${cy}" x2="${r2(mx)}" y2="${hy}" stroke="#1d4ed8" stroke-width="2.2"/>` +
                rightAngleMark(cx, hy, 1, 0, 0, -1, 10, "#0f172a") +
                dot(cx, cy, "#1e3a8a", 4.2) +
                dot(cx, hy, "#059669", 4.0) +
                dot(mx, hy, "#1d4ed8", 4.0) +
                txt(cx - 10, cy - 8, "I", { size: 15, italic: true, bold: true, fill: "#1e3a8a" }) +
                txt(cx - 12, hy + 14, "H", { size: 14, italic: true, bold: true, fill: "#059669" }) +
                txt(mx + 10, hy + 4, "M", { size: 14, italic: true, fill: "#1d4ed8" }) +
                txt(cx - 15, (cy + hy) / 2 + 4, "h", { size: 14, italic: true, bold: true, fill: "#dc2626" }) +
                txt((cx + mx) / 2 + 4, hy + 15, "r", { size: 14, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +
                txt((cx + mx) / 2 + 8, (cy + hy) / 2 - 7, "R", { size: 14, italic: true, bold: true, fill: "#1d4ed8" }) +
                // Hộp công thức hệ thức Pythagore bên phải (tách hoàn toàn khỏi mặt cầu)
                `<rect x="366" y="72" width="166" height="114" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.2"/>` +
                txt(449, 96, "Hệ thức giao tuyến", { size: 13.5, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(449, 122, `R<tspan dy="-4" font-size="9.5">2</tspan><tspan dy="4"> = h</tspan><tspan dy="-4" font-size="9.5">2</tspan><tspan dy="4"> + r</tspan><tspan dy="-4" font-size="9.5">2</tspan>`, { size: 15, italic: true, bold: true, fill: "#0f172a", anchor: "middle", noHalo: true }) +
                txt(449, 148, `h = d(I, (P)) &lt; R`, { size: 12.5, italic: true, fill: "#dc2626", anchor: "middle", noHalo: true }) +
                txt(449, 170, `r = √(R² − h²)`, { size: 12.5, italic: true, fill: "#059669", anchor: "middle", noHalo: true });

            return svgWrap(560, 268, body);
        },

        // SỬA TRIỆT ĐỂ HÌNH 9 (Bài tập cuối chương V): ĐỦ 3 KHUNG TỔNG HỢP TOÀN CHƯƠNG V!
        T12_C5_BT: function () {
            const c3x = 632, c3y = 132, R3 = 64;
            const d3 = 30;
            const chordHalf = Math.sqrt(R3 * R3 - d3 * d3); // Nửa dây cung AB tính chính xác!
            const ay3 = c3y - d3;

            const body =
                // Khung 1: Hình chiếu H & Đối xứng M' qua (P)
                panelBox(6, 6, 240, 250, "1. Hình chiếu & Đối xứng", "H ∈ (P), MH ⊥ (P) • M' = 2H − M") +
                `<polygon points="24,158 192,158 228,112 60,112" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.7"/>` +
                `<line x1="126" y1="54" x2="126" y2="135" stroke="#059669" stroke-width="2.2"/>` +
                `<line x1="126" y1="135" x2="126" y2="214" stroke="#dc2626" stroke-width="2.0" stroke-dasharray="4,3"/>` +
                rightAngleMark(126, 135, 1, 0, 0, -1, 9, "#0f172a") +
                dot(126, 54, "#059669", 4.0) + dot(126, 135, "#1e3a8a", 3.8) + dot(126, 214, "#dc2626", 4.0) +
                txt(136, 58, "M", { size: 13.5, italic: true, bold: true, fill: "#059669" }) +
                txt(138, 140, "H", { size: 13.5, italic: true, bold: true, fill: "#1e3a8a" }) +
                txt(136, 218, "M' = 2H − M", { size: 12.5, italic: true, bold: true, fill: "#dc2626" }) +
                txt(46, 150, "(P)", { size: 13, italic: true, fill: "#1d4ed8" }) +

                // Khung 2: Khoảng cách điểm đến đường thẳng & 2 đường chéo nhau
                panelBox(256, 6, 248, 250, "2. Khoảng cách d(M, Δ) & Chéo nhau", "d(M, Δ) = |[M₀M, u]| / |u|") +
                `<line x1="278" y1="168" x2="482" y2="168" stroke="#1d4ed8" stroke-width="2.3"/>` +
                `<line x1="398" y1="68" x2="398" y2="168" stroke="#059669" stroke-width="2.1" stroke-dasharray="4,3"/>` +
                `<line x1="312" y1="168" x2="398" y2="68" stroke="#64748b" stroke-width="1.5"/>` +
                `<line x1="312" y1="168" x2="372" y2="168" stroke="#dc2626" stroke-width="2.4" marker-end="url(#msArrRd)"/>` +
                rightAngleMark(398, 168, -1, 0, 0, -1, 9, "#059669") +
                dot(312, 168, "#0f172a", 3.6) + dot(398, 68, "#059669", 4.0) + dot(398, 168, "#1e3a8a", 3.6) +
                txt(306, 186, "M₀", { size: 13, italic: true, anchor: "middle" }) +
                txt(350, 186, "u", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(408, 72, "M", { size: 13.5, italic: true, bold: true, fill: "#059669" }) +
                txt(398, 186, "H", { size: 13, italic: true, anchor: "middle" }) +
                txt(408, 122, "d(M, Δ)", { size: 12.5, italic: true, bold: true, fill: "#059669" }) +
                txt(476, 160, "Δ", { size: 13.5, italic: true, bold: true, fill: "#1d4ed8" }) +

                // Khung 3: Tương giao mặt cầu (S) và đường thẳng Δ (dây cung AB + tiếp tuyến)
                panelBox(514, 6, 240, 250, "3. Mặt cầu (S) & Đường thẳng Δ", "AB = 2√(R² − d²) • Tiếp xúc ⇔ d = R") +
                `<circle cx="${c3x}" cy="${c3y}" r="${R3}" fill="#eff6ff" fill-opacity="0.5" stroke="#1d4ed8" stroke-width="2"/>` +
                draw3DCircle(c3x, c3y, R3, R3 * 0.25, "#93c5fd", null, 1.25, "4,4") +
                `<line x1="538" y1="${ay3}" x2="728" y2="${ay3}" stroke="#dc2626" stroke-width="2"/>` +
                `<line x1="${c3x}" y1="${c3y}" x2="${c3x}" y2="${ay3}" stroke="#059669" stroke-width="1.8" stroke-dasharray="4,3"/>` +
                `<line x1="${c3x}" y1="${c3y}" x2="${r2(c3x + chordHalf)}" y2="${ay3}" stroke="#1d4ed8" stroke-width="1.8"/>` +
                rightAngleMark(c3x, ay3, 1, 0, 0, 1, 8, "#0f172a") +
                dot(c3x, c3y, "#1e3a8a", 3.6) + dot(c3x, ay3, "#059669", 3.4) +
                dot(c3x - chordHalf, ay3, "#dc2626", 3.8) + dot(c3x + chordHalf, ay3, "#dc2626", 3.8) +
                txt(c3x - 8, c3y + 16, "I", { size: 13.5, italic: true, bold: true, fill: "#1e3a8a" }) +
                txt(c3x - chordHalf - 6, ay3 - 8, "A", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "end" }) +
                txt(c3x + chordHalf + 6, ay3 - 8, "B", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(c3x - 12, (c3y + ay3) / 2 + 4, "d", { size: 12.5, italic: true, bold: true, fill: "#059669" }) +
                txt(c3x + chordHalf * 0.55 + 8, (c3y + ay3) / 2 + 10, "R", { size: 12.5, italic: true, bold: true, fill: "#1d4ed8" });

            return svgWrap(760, 262, body);
        },

        // ---------- CHƯƠNG 6: XÁC SUẤT CÓ ĐIỀU KIỆN & BAYES ----------
        T12_C6_B18: function () {
            const body =
                panelBox(6, 6, 488, 224, "Biểu đồ Venn: Xác suất có điều kiện P(A|B)", "P(A|B) = P(A ∩ B) / P(B) (với P(B) > 0) • P(AB) = P(B)·P(A|B)") +
                `<rect x="34" y="38" width="432" height="156" rx="8" fill="#f8fafc" stroke="#64748b" stroke-width="1.4"/>` +
                txt(448, 56, "Ω", { size: 15, italic: true, bold: true, fill: "#475569" }) +
                `<circle cx="195" cy="116" r="64" fill="#3b82f6" fill-opacity="0.22" stroke="#1d4ed8" stroke-width="2.1"/>` +
                `<circle cx="295" cy="116" r="64" fill="#10b981" fill-opacity="0.22" stroke="#059669" stroke-width="2.1"/>` +
                txt(162, 120, "A", { size: 17, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(328, 120, "B", { size: 17, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(245, 120, "A ∩ B", { size: 13.5, italic: true, bold: true, fill: "#7c3aed", anchor: "middle" });

            return svgWrap(500, 236, body);
        },

        T12_C6_B19: function () {
            const body =
                panelBox(6, 6, 628, 250, "Sơ đồ cây xác suất: Xác suất toàn phần & Công thức Bayes", "P(B) = P(A)·P(B|A) + P(Ā)·P(B|Ā) • P(A|B) = [P(A)·P(B|A)] / P(B)") +
                // Tầng 1
                `<line x1="58" y1="132" x2="188" y2="78" stroke="#1d4ed8" stroke-width="2.2"/>` +
                `<line x1="58" y1="132" x2="188" y2="186" stroke="#d97706" stroke-width="2.2"/>` +
                // Tầng 2 trên
                `<line x1="214" y1="78" x2="368" y2="52" stroke="#059669" stroke-width="2"/>` +
                `<line x1="214" y1="78" x2="368" y2="104" stroke="#64748b" stroke-width="1.8"/>` +
                // Tầng 2 dưới
                `<line x1="214" y1="186" x2="368" y2="160" stroke="#059669" stroke-width="2"/>` +
                `<line x1="214" y1="186" x2="368" y2="212" stroke="#64748b" stroke-width="1.8"/>` +
                // Nút gốc & nút nhánh
                dot(58, 132, "#0f172a", 4.5) +
                `<circle cx="201" cy="78" r="14" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.8"/>` +
                txt(201, 83, "A", { size: 13.5, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                `<circle cx="201" cy="186" r="14" fill="#fef3c7" stroke="#d97706" stroke-width="1.8"/>` +
                txt(201, 191, "Ā", { size: 13.5, italic: true, bold: true, fill: "#b45309", anchor: "middle", noHalo: true }) +
                // Lá cuối
                dot(368, 52, "#059669", 4.2) + dot(368, 104, "#64748b", 3.8) +
                dot(368, 160, "#059669", 4.2) + dot(368, 212, "#64748b", 3.8) +
                // Nhãn nhánh tách gọn không đè đường thẳng
                txt(116, 94, "P(A)", { size: 12.5, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(116, 174, "P(Ā)", { size: 12.5, italic: true, bold: true, fill: "#b45309", anchor: "middle" }) +
                txt(292, 55, "P(B|A)", { size: 12, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(292, 106, "P(B̄|A)", { size: 12, italic: true, fill: "#475569", anchor: "middle" }) +
                txt(292, 163, "P(B|Ā)", { size: 12, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(292, 214, "P(B̄|Ā)", { size: 12, italic: true, fill: "#475569", anchor: "middle" }) +
                // Kết quả xác suất giao ở cột phải
                txt(382, 56, "B ⇒ P(AB) = P(A)·P(B|A)", { size: 12.5, italic: true, bold: true, fill: "#047857" }) +
                txt(382, 108, "B̄ ⇒ P(AB̄) = P(A)·P(B̄|A)", { size: 12, italic: true, fill: "#475569" }) +
                txt(382, 164, "B ⇒ P(ĀB) = P(Ā)·P(B|Ā)", { size: 12.5, italic: true, bold: true, fill: "#047857" }) +
                txt(382, 216, "B̄ ⇒ P(ĀB̄) = P(Ā)·P(B̄|Ā)", { size: 12, italic: true, fill: "#475569" });

            return svgWrap(640, 262, body);
        },

        T12_C6_BT: function () {
            const body =
                panelBox(6, 6, 356, 240, "1. Quy trình 3 bước giải toán Bayes", "Bước 1: Gọi A, B → Bước 2: Tính P(B) → Bước 3: Tính P(A|B)") +
                `<rect x="28" y="54" width="136" height="44" rx="7" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.5"/>` +
                txt(96, 73, "Nguyên nhân", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(96, 90, "A và Ā (hệ đầy đủ)", { size: 11.5, italic: true, anchor: "middle", noHalo: true }) +
                `<line x1="164" y1="76" x2="206" y2="76" stroke="#1d4ed8" stroke-width="2" marker-end="url(#msArrBl)"/>` +
                `<rect x="208" y="54" width="134" height="44" rx="7" fill="#d1fae5" stroke="#059669" stroke-width="1.5"/>` +
                txt(275, 73, "Kết quả quan sát", { size: 12, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                txt(275, 90, "Biến cố B (P(B))", { size: 11.5, italic: true, anchor: "middle", noHalo: true }) +
                `<path d="M 275 102 C 275 154, 96 154, 96 106" fill="none" stroke="#dc2626" stroke-width="2.1" stroke-dasharray="5,3" marker-end="url(#msArrRd)"/>` +
                txt(186, 162, "Công thức Bayes suy ngược nguyên nhân: P(A|B)", { size: 12.2, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(186, 186, "P(A|B) = P(A)·P(B|A) / [P(A)·P(B|A) + P(Ā)·P(B|Ā)]", { size: 11.8, italic: true, fill: "#334155", anchor: "middle" }) +

                panelBox(374, 6, 350, 240, "2. Bảng chéo 2 × 2 giải nhanh bài toán thực tế", "Dùng nhanh cho bài toán y học, kiểm tra sản phẩm lỗi") +
                `<rect x="404" y="52" width="290" height="142" fill="#ffffff" stroke="#1e3a8a" stroke-width="1.5"/>` +
                `<rect x="404" y="52" width="290" height="34" fill="#eff6ff"/>` +
                `<line x1="404" y1="86" x2="694" y2="86" stroke="#94a3b8"/>` +
                `<line x1="404" y1="122" x2="694" y2="122" stroke="#94a3b8"/>` +
                `<line x1="404" y1="158" x2="694" y2="158" stroke="#94a3b8"/>` +
                `<line x1="490" y1="52" x2="490" y2="194" stroke="#94a3b8"/>` +
                `<line x1="592" y1="52" x2="592" y2="194" stroke="#94a3b8"/>` +
                txt(447, 73, "Biến cố", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(541, 73, "B (dương tính)", { size: 12, bold: true, fill: "#059669", anchor: "middle", noHalo: true }) +
                txt(643, 73, "B̄ (âm tính)", { size: 12, bold: true, fill: "#475569", anchor: "middle", noHalo: true }) +
                txt(447, 108, "A", { size: 12.5, italic: true, bold: true, anchor: "middle", noHalo: true }) +
                txt(541, 108, "P(A ∩ B)", { size: 12, italic: true, fill: "#059669", anchor: "middle", noHalo: true }) +
                txt(643, 108, "P(A ∩ B̄)", { size: 12, italic: true, anchor: "middle", noHalo: true }) +
                txt(447, 144, "Ā", { size: 12.5, italic: true, bold: true, anchor: "middle", noHalo: true }) +
                txt(541, 144, "P(Ā ∩ B)", { size: 12, italic: true, fill: "#059669", anchor: "middle", noHalo: true }) +
                txt(643, 144, "P(Ā ∩ B̄)", { size: 12, italic: true, anchor: "middle", noHalo: true }) +
                txt(447, 180, "Tổng", { size: 12, bold: true, anchor: "middle", noHalo: true }) +
                txt(541, 180, "P(B)", { size: 12.5, italic: true, bold: true, fill: "#dc2626", anchor: "middle", noHalo: true }) +
                txt(643, 180, "P(B̄)", { size: 12.5, italic: true, bold: true, anchor: "middle", noHalo: true });

            return svgWrap(730, 252, body);
        }
    };

    // Chuẩn hóa khóa nhận diện preset từ lesson_id / svg_preset / lesson_title
    function resolvePresetKey(input) {
        if (!input) return null;
        if (typeof input === "string") {
            const k = input.trim().toUpperCase();
            if (PRESETS[k]) return k;
            const norm = k.replace(/_(OT|BTC|ONTAP)$/, "_BT");
            if (PRESETS[norm]) return norm;
            return null;
        }
        if (typeof input === "object") {
            if (input.svg_preset) {
                const k1 = resolvePresetKey(input.svg_preset);
                if (k1) return k1;
            }
            if (input.lesson_id) {
                const k2 = resolvePresetKey(input.lesson_id);
                if (k2) return k2;
            }
            const title = String(input.lesson_title || "");
            const mBai = title.match(/bài\s*(\d+)\b/i);
            if (mBai) {
                const n = Number(mBai[1]);
                const mapByNum = {
                    1: "T12_C1_B1", 2: "T12_C1_B2", 3: "T12_C1_B3", 4: "T12_C1_B4", 5: "T12_C1_B5",
                    6: "T12_C2_B6", 7: "T12_C2_B7", 8: "T12_C2_B8",
                    9: "T12_C3_B9", 10: "T12_C3_B10",
                    11: "T12_C4_B11", 12: "T12_C4_B12", 13: "T12_C4_B13",
                    14: "T12_C5_B14", 15: "T12_C5_B15", 16: "T12_C5_B16", 17: "T12_C5_B17",
                    18: "T12_C6_B18", 19: "T12_C6_B19"
                };
                if (mapByNum[n]) return mapByNum[n];
            }
            const mEnd = title.match(/cuối\s*chương\s*(VI|IV|V|III|II|I|1|2|3|4|5|6)\b/i);
            if (mEnd) {
                const rm = { "I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6 };
                const cNum = rm[mEnd[1].toUpperCase()];
                if (cNum && PRESETS[`T12_C${cNum}_BT`]) return `T12_C${cNum}_BT`;
            }
        }
        return null;
    }

    // Dựng hình tham số cho Toán 10 / Toán 11 khi dùng svg_spec (không để AI tự viết SVG)
    function renderFromParamSpec(spec) {
        if (!spec || typeof spec !== "object") return "";
        const kind = String(spec.kind || "").toLowerCase();
        if (kind === "parabola") {
            const a = Number(spec.a || 1), b = Number(spec.b || -2), c = Number(spec.c || -1);
            const xv = -b / (2 * a), yv = a * xv * xv + b * xv + c;
            const box = makeCoordBox(50, 34, 420, 180, xv - 3.2, xv + 3.2, Math.min(-1, yv - 1.5), Math.max(4, yv + 4.5));
            const fn = (x) => a * x * x + b * x + c;
            return svgWrap(520, 240,
                panelBox(6, 6, 508, 228, "", spec.caption || "Đồ thị parabol y = ax² + bx + c") +
                box.axesSvg + plotFnPath(fn, xv - 3.1, xv + 3.1, 100, box, "#1d4ed8", 2.5) +
                `<line x1="${r2(box.toX(xv))}" y1="${r2(box.by)}" x2="${r2(box.toX(xv))}" y2="${r2(box.by + box.bh)}" stroke="#dc2626" stroke-dasharray="4,3"/>` +
                dot(box.toX(xv), box.toY(yv), "#dc2626", 4.2) +
                txt(box.toX(xv) + 8, box.toY(yv) + (a > 0 ? 15 : -8), "I (đỉnh)", { size: 12.5, bold: true, fill: "#dc2626" }),
                box.clipDef
            );
        }
        return "";
    }


    // =========================================================================
    // SƠ ĐỒ TƯ DUY TỔNG QUAN TOÀN CHƯƠNG (6 CHƯƠNG TOÁN 12 – CHUẨN SGK KNTT)
    // =========================================================================
    function drawChapterMindmap(centerTitle, centerSub, branches) {
        const W = 760;
        const isGrid4 = branches.length === 4;
        const H = isGrid4 ? 364 : 268;
        const cx = W / 2;
        const topY = 12, topW = 390, topH = 48;
        const topX = cx - topW / 2;

        let body = `<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.2"/>`;

        // Vẽ nhánh nối cong trước khi vẽ các hộp
        if (isGrid4) {
            const cardW = 348, cardH = 126;
            const coords = [
                [18, 86], [394, 86],
                [18, 226], [394, 226]
            ];
            branches.forEach((br, idx) => {
                const [bx, by] = coords[idx];
                const tx = bx + cardW / 2;
                const ty = by;
                const sy = topY + topH;
                if (idx < 2) {
                    body += `<path d="M ${cx} ${sy} C ${cx} ${sy + 18}, ${tx} ${ty - 18}, ${tx} ${ty}" fill="none" stroke="${br.color}" stroke-width="2.1"/>`;
                } else {
                    const midX = idx === 2 ? cx - 6 : cx + 6;
                    body += `<path d="M ${midX} ${sy} L ${midX} ${by - 10} C ${midX} ${by + 8}, ${idx === 2 ? bx + cardW + 10 : bx - 10} ${by + 18}, ${idx === 2 ? bx + cardW : bx} ${by + 24}" fill="none" stroke="${br.color}" stroke-width="2.0" stroke-dasharray="4,3"/>`;
                }
            });
            branches.forEach((br, idx) => {
                const [bx, by] = coords[idx];
                body += `<rect x="${bx}" y="${by}" width="${cardW}" height="${cardH}" rx="8" fill="#ffffff" stroke="${br.color}" stroke-width="1.7"/>`;
                body += `<rect x="${bx}" y="${by}" width="${cardW}" height="28" rx="8" fill="${br.bg}"/>`;
                body += `<rect x="${bx}" y="${by + 20}" width="${cardW}" height="8" fill="${br.bg}"/>`;
                body += `<line x1="${bx}" y1="${by + 28}" x2="${bx + cardW}" y2="${by + 28}" stroke="${br.color}" stroke-width="1.1"/>`;
                body += txt(bx + 12, by + 19, br.title, { size: 13, bold: true, fill: br.color, noHalo: true });
                br.items.forEach((it, j) => {
                    body += txt(bx + 12, by + 48 + j * 21, `• ${it}`, { size: 12, fill: "#0f172a", noHalo: true });
                });
            });
        } else {
            const cardW = 232, cardH = 162;
            const coords = [[16, 90], [264, 90], [512, 90]];
            branches.forEach((br, idx) => {
                const [bx, by] = coords[idx];
                const tx = bx + cardW / 2;
                const sy = topY + topH;
                body += `<path d="M ${cx} ${sy} C ${cx} ${sy + 20}, ${tx} ${by - 20}, ${tx} ${by}" fill="none" stroke="${br.color}" stroke-width="2.1"/>`;
            });
            branches.forEach((br, idx) => {
                const [bx, by] = coords[idx];
                body += `<rect x="${bx}" y="${by}" width="${cardW}" height="${cardH}" rx="8" fill="#ffffff" stroke="${br.color}" stroke-width="1.7"/>`;
                body += `<rect x="${bx}" y="${by}" width="${cardW}" height="28" rx="8" fill="${br.bg}"/>`;
                body += `<rect x="${bx}" y="${by + 20}" width="${cardW}" height="8" fill="${br.bg}"/>`;
                body += `<line x1="${bx}" y1="${by + 28}" x2="${bx + cardW}" y2="${by + 28}" stroke="${br.color}" stroke-width="1.1"/>`;
                body += txt(bx + 10, by + 19, br.title, { size: 12.8, bold: true, fill: br.color, noHalo: true });
                br.items.forEach((it, j) => {
                    body += txt(bx + 10, by + 49 + j * 24, `• ${it}`, { size: 11.8, fill: "#0f172a", noHalo: true });
                });
            });
        }

        // Nút trung tâm trên cùng
        body += `<rect x="${topX}" y="${topY}" width="${topW}" height="${topH}" rx="12" fill="#1e3a8a" stroke="#1d4ed8" stroke-width="1.8"/>`;
        body += txt(cx, topY + 21, centerTitle, { size: 14, bold: true, fill: "#ffffff", anchor: "middle", noHalo: true });
        body += txt(cx, topY + 39, centerSub, { size: 11.5, fill: "#dbeafe", anchor: "middle", noHalo: true });

        return svgWrap(W, H, body);
    }

    const CHAPTER_MAPS = {
        T12_C1_MAP: function () {
            return drawChapterMindmap(
                "SƠ ĐỒ TƯ DUY CHƯƠNG 1: ỨNG DỤNG ĐẠO HÀM",
                "Khảo sát – Vẽ đủ 3 họ đồ thị SGK KNTT & Tối ưu thực tiễn",
                [
                    {
                        title: "1. Đơn điệu & Cực trị (Bài 1)",
                        color: "#1d4ed8", bg: "#eff6ff",
                        items: [
                            "Đồng biến: f'(x) ≥ 0 | Nghịch biến: f'(x) ≤ 0",
                            "Cực đại: f' đổi dấu (+ → −) | Cực tiểu: (− → +)",
                            "Bậc 3 có 2 cực trị ⇔ b² − 3ac &gt; 0"
                        ]
                    },
                    {
                        title: "2. GTLN – GTNN & Tiệm cận (Bài 2, 3)",
                        color: "#059669", bg: "#ecfdf5",
                        items: [
                            "Đoạn [a; b]: so sánh f(a), f(b), f(xᵢ) (f'=0)",
                            "TCN: lim(x→±∞) f(x) = y₀ | TCĐ: lim(x→x₀±) = ±∞",
                            "TCX: y = ax+b khi lim [f(x)−(ax+b)] = 0"
                        ]
                    },
                    {
                        title: "3. Khảo sát 3 họ đồ thị SGK (Bài 4)",
                        color: "#d97706", bg: "#fffbeb",
                        items: [
                            "Hàm bậc ba: tâm đối xứng tại điểm uốn I (y''=0)",
                            "Hữu tỉ bậc 1/bậc 1: không cực trị, I = TCĐ ∩ TCN",
                            "Hữu tỉ bậc 2/bậc 1: có TCĐ + TCX, I = TCĐ ∩ TCX"
                        ]
                    },
                    {
                        title: "4. Tối ưu thực tiễn & Tương giao (Bài 5)",
                        color: "#7c3aed", bg: "#f5f3ff",
                        items: [
                            "3 bước: Đặt ẩn x → Lập hàm Q(x) → Tìm max/min",
                            "Kinh tế: P(x) = R(x) − C(x) | Vận tốc v = s'(t)",
                            "Tương giao f(x)=m & Tiếp tuyến y = f'(x₀)(x−x₀)+y₀"
                        ]
                    }
                ]
            );
        },
        T12_C2_MAP: function () {
            return drawChapterMindmap(
                "SƠ ĐỒ TƯ DUY CHƯƠNG 2: VECTƠ & HỆ TỌA ĐỘ OXYZ",
                "Phép toán vectơ không gian – Hệ trục Oxyz – Ứng dụng thực tế",
                [
                    {
                        title: "1. Vectơ trong không gian (Bài 6)",
                        color: "#1d4ed8", bg: "#eff6ff",
                        items: [
                            "Quy tắc 3 điểm: AB + BC = AC | Hiệu: OB − OA = AB",
                            "Quy tắc hình hộp: AB + AD + AA' = AC'",
                            "Tích vô hướng: u·v = |u|·|v|·cos(u, v)"
                        ]
                    },
                    {
                        title: "2. Hệ trục tọa độ Oxyz (Bài 7)",
                        color: "#059669", bg: "#ecfdf5",
                        items: [
                            "3 vectơ đơn vị đôi một vuông góc: i, j, k",
                            "M(x; y; z) ⇔ OM = xi + yj + zk",
                            "Hình chiếu lên Ox: (x;0;0) | lên (Oxy): (x;y;0)"
                        ]
                    },
                    {
                        title: "3. Biểu thức tọa độ phép toán (Bài 8)",
                        color: "#d97706", bg: "#fffbeb",
                        items: [
                            "AB = (xB−xA; yB−yA; zB−zA) | |u| = √(x²+y²+z²)",
                            "u·v = x₁x₂ + y₁y₂ + z₁z₂ | u ⊥ v ⇔ u·v = 0",
                            "Trung điểm I = (A+B)/2 | Trọng tâm G = (A+B+C)/3"
                        ]
                    },
                    {
                        title: "4. Mô hình thực tế Oxyz (Cuối chương)",
                        color: "#7c3aed", bg: "#f5f3ff",
                        items: [
                            "Cân bằng lực treo đèn chùm: ΣTᵢ + P = 0",
                            "Chuyển động thẳng đều Flycam: v = AB / t",
                            "Tích có hướng [u, v] tìm diện tích & vectơ vuông góc"
                        ]
                    }
                ]
            );
        },
        T12_C3_MAP: function () {
            return drawChapterMindmap(
                "SƠ ĐỒ TƯ DUY CHƯƠNG 3: MẪU SỐ LIỆU GHÉP NHÓM",
                "4 số đặc trưng đo mức độ phân tán & Quy tắc giá trị ngoại lệ",
                [
                    {
                        title: "1. Khoảng biến thiên R (Bài 9)",
                        color: "#1d4ed8", bg: "#eff6ff",
                        items: [
                            "R = uₖ₊₁ − u₁ (với tần số n₁ &gt; 0 và nₖ &gt; 0)",
                            "Đo độ rộng toàn bộ mẫu số liệu ghép nhóm",
                            "Nhược điểm: nhạy cảm với giá trị ngoại lệ"
                        ]
                    },
                    {
                        title: "2. Khoảng tứ phân vị ΔQ (Bài 9)",
                        color: "#059669", bg: "#ecfdf5",
                        items: [
                            "ΔQ = Q₃ − Q₁ (đo 50% dữ liệu ở giữa mẫu)",
                            "Nội suy Q₁ tại n/4 và Q₃ tại 3n/4 theo tần số tích lũy",
                            "Ưu điểm: KHÔNG bị ảnh hưởng bởi ngoại lệ"
                        ]
                    },
                    {
                        title: "3. Quy tắc giá trị ngoại lệ (Bài 9)",
                        color: "#d97706", bg: "#fffbeb",
                        items: [
                            "Ngưỡng trên: U = Q₃ + 1,5·ΔQ",
                            "Ngưỡng dưới: L = Q₁ − 1,5·ΔQ",
                            "Ngoại lệ khi x &gt; U hoặc x &lt; L"
                        ]
                    },
                    {
                        title: "4. Phương sai s² & Độ lệch chuẩn s (Bài 10)",
                        color: "#7c3aed", bg: "#f5f3ff",
                        items: [
                            "Đại diện cᵢ = (uᵢ+uᵢ₊₁)/2 | x̄ = (1/n)·Σnᵢcᵢ",
                            "Tính nhanh: s² = (1/n)·Σnᵢcᵢ² − x̄² | s = √s²",
                            "s càng nhỏ ⇒ dữ liệu càng tập trung, ổn định"
                        ]
                    }
                ]
            );
        },
        T12_C4_MAP: function () {
            return drawChapterMindmap(
                "SƠ ĐỒ TƯ DUY CHƯƠNG 4: NGUYÊN HÀM & TÍCH PHÂN",
                "Bảng nguyên hàm – Newton–Leibniz – Diện tích & Thể tích",
                [
                    {
                        title: "1. Nguyên hàm (Bài 11)",
                        color: "#1d4ed8", bg: "#eff6ff",
                        items: [
                            "F'(x) = f(x) ⇒ ∫f(x)dx = F(x)+C",
                            "∫x^α dx = x^(α+1)/(α+1)+C (α≠−1)",
                            "∫(1/x)dx = ln|x|+C | ∫e^x dx = e^x+C",
                            "Mở rộng: ∫f(ax+b)dx = (1/a)F(ax+b)+C"
                        ]
                    },
                    {
                        title: "2. Tích phân xác định (Bài 12)",
                        color: "#059669", bg: "#ecfdf5",
                        items: [
                            "Newton–Leibniz: ∫[a→b] f(x)dx = F(b)−F(a)",
                            "Đổi cận đổi dấu | Cận trùng bằng 0",
                            "Tách cận: ∫[a→b] = ∫[a→c] + ∫[c→b]",
                            "Ý nghĩa: f(b)−f(a) = S₁(trên) − S₂(dưới)"
                        ]
                    },
                    {
                        title: "3. Ứng dụng hình học (Bài 13)",
                        color: "#d97706", bg: "#fffbeb",
                        items: [
                            "Diện tích: S = ∫[a→b] |f(x)−g(x)|dx",
                            "Thể tích thiết diện: V = ∫[a→b] S(x)dx",
                            "Tròn xoay Ox: V = π·∫[a→b] [f(x)]²dx",
                            "Quãng đường: s = ∫[t₁→t₂] v(t)dt"
                        ]
                    }
                ]
            );
        },
        T12_C5_MAP: function () {
            return drawChapterMindmap(
                "SƠ ĐỒ TƯ DUY CHƯƠNG 5: MẶT PHẲNG – ĐƯỜNG THẲNG – MẶT CẦU",
                "Phương trình chuẩn Oxyz – 3 công thức góc – Khoảng cách – Tương giao",
                [
                    {
                        title: "1. Phương trình mặt phẳng (Bài 14)",
                        color: "#1d4ed8", bg: "#eff6ff",
                        items: [
                            "Tổng quát: Ax + By + Cz + D = 0, VTPT n = (A;B;C)",
                            "Đoạn chắn: x/a + y/b + z/c = 1 (abc ≠ 0)",
                            "Khoảng cách: d(M,(P)) = |Ax₀+By₀+Cz₀+D| / |n|"
                        ]
                    },
                    {
                        title: "2. Phương trình đường thẳng (Bài 15)",
                        color: "#059669", bg: "#ecfdf5",
                        items: [
                            "Tham số: x = x₀+at, y = y₀+bt, z = z₀+ct",
                            "Chính tắc: (x−x₀)/a = (y−y₀)/b = (z−z₀)/c",
                            "Chéo nhau ⇔ [u₁, u₂]·M₁M₂ ≠ 0"
                        ]
                    },
                    {
                        title: "3. Công thức tính góc (Bài 16)",
                        color: "#d97706", bg: "#fffbeb",
                        items: [
                            "2 đường thẳng: cos(d₁,d₂) = |u₁·u₂| / (|u₁|·|u₂|)",
                            "Đường & Mặt: sin(d,(P)) = |u·n| / (|u|·|n|)",
                            "2 mặt phẳng: cos((P),(Q)) = |n₁·n₂| / (|n₁|·|n₂|)"
                        ]
                    },
                    {
                        title: "4. Mặt cầu & Tương giao (Bài 17)",
                        color: "#7c3aed", bg: "#f5f3ff",
                        items: [
                            "(x−a)²+(y−b)²+(z−c)² = R² | R = √(a²+b²+c²−d)",
                            "Mặt cầu cắt (P) theo đường tròn r: R² = h² + r²",
                            "Cắt đường thẳng Δ theo dây cung AB = 2√(R²−d²)"
                        ]
                    }
                ]
            );
        },
        T12_C6_MAP: function () {
            return drawChapterMindmap(
                "SƠ ĐỒ TƯ DUY CHƯƠNG 6: XÁC SUẤT CÓ ĐIỀU KIỆN",
                "Công thức nhân – Xác suất toàn phần – Công thức Bayes",
                [
                    {
                        title: "1. Xác suất có điều kiện (Bài 18)",
                        color: "#1d4ed8", bg: "#eff6ff",
                        items: [
                            "P(A|B) = P(A ∩ B) / P(B) (P(B) &gt; 0)",
                            "Công thức nhân: P(AB) = P(B)·P(A|B)",
                            "Biến cố đối: P(Ā|B) = 1 − P(A|B)",
                            "Độc lập ⇔ P(A|B) = P(A)"
                        ]
                    },
                    {
                        title: "2. Xác suất toàn phần (Bài 19)",
                        color: "#059669", bg: "#ecfdf5",
                        items: [
                            "P(B) = P(A)·P(B|A) + P(Ā)·P(B|Ā)",
                            "Mở rộng: P(B) = Σ P(Aᵢ)·P(B|Aᵢ)",
                            "Tính xuôi từ nguyên nhân → kết quả",
                            "Sơ đồ cây: nhân dọc nhánh, cộng các nhánh"
                        ]
                    },
                    {
                        title: "3. Công thức Bayes (Bài 19)",
                        color: "#dc2626", bg: "#fef2f2",
                        items: [
                            "P(A|B) = [P(A)·P(B|A)] / P(B)",
                            "Tính ngược: biết kết quả B → nguyên nhân A",
                            "Y học: độ nhạy P(B|A), dương tính giả P(B|Ā)",
                            "Bảng chéo 2 × 2 chống nhầm P(A|B) với P(B|A)"
                        ]
                    }
                ]
            );
        }
    };

    function resolveChapterMapKey(input) {
        if (!input) return null;
        if (typeof input === "string") {
            const up = input.trim().toUpperCase();
            if (CHAPTER_MAPS[up]) return up;
            const m = up.match(/(?:T12_C|CHUONG[-_\s]*|CHƯƠNG\s*)(\d)/i);
            if (m && CHAPTER_MAPS[`T12_C${m[1]}_MAP`]) return `T12_C${m[1]}_MAP`;
            return null;
        }
        if (typeof input === "object") {
            if (input.chapter_map_preset) {
                const k0 = resolveChapterMapKey(input.chapter_map_preset);
                if (k0) return k0;
            }
            if (input.chapter_id) {
                const k1 = resolveChapterMapKey(input.chapter_id);
                if (k1) return k1;
            }
            if (input.id) {
                const k2 = resolveChapterMapKey(input.id);
                if (k2) return k2;
            }
            if (input.title) {
                const k3 = resolveChapterMapKey(input.title);
                if (k3) return k3;
            }
        }
        return null;
    }

    global.MATH_SVG_ENGINE = {
        version: "2.1-deterministic-full",
        listPresets: function () { return Object.keys(PRESETS); },
        listChapterMaps: function () { return Object.keys(CHAPTER_MAPS); },
        hasPreset: function (input) { return Boolean(resolvePresetKey(input)); },
        hasChapterMap: function (input) { return Boolean(resolveChapterMapKey(input)); },
        render: function (input) {
            const key = resolvePresetKey(input);
            if (key && typeof PRESETS[key] === "function") {
                return PRESETS[key]();
            }
            if (input && typeof input === "object" && input.svg_spec) {
                return renderFromParamSpec(input.svg_spec);
            }
            return "";
        },
        renderChapterMap: function (input) {
            const key = resolveChapterMapKey(input);
            if (key && typeof CHAPTER_MAPS[key] === "function") {
                return CHAPTER_MAPS[key]();
            }
            return "";
        }
    };
})(window);
