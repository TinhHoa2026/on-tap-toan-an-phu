// =============================================================================
// ĐỘNG CƠ DỰNG HÌNH VECTOR SVG TOÁN HỌC XÁC ĐỊNH v3.0 (CHUẨN SGK GDPT 2018 – KNTT)
// Trường THPT An Phú – Tổ Toán | Không dùng <marker> gây lỗi ẩn trong Accordion,
// mọi mũi tên & vectơ tính hình học trực tiếp + công thức trọng tâm MathType tô đậm!
// =============================================================================
(function (global) {
    "use strict";

    let _uidCounter = 1;
    function nextId(prefix) { return (prefix || "msvg") + "_" + (_uidCounter++); }
    function r2(n) { return Math.round(n * 100) / 100; }

    function escAmp(str) {
        return String(str || "").replace(/&(?!amp;|lt;|gt;|quot;|apos;|#)/g, "&amp;");
    }

    // Gọi trực tiếp bộ định dạng MathType chuẩn của index.html cho công thức & sơ đồ tư duy
    function fmtMT(latexText) {
        const raw = String(latexText || "");
        if (typeof global.formatLectureMathType === "function") {
            return global.formatLectureMathType(raw, false);
        }
        return raw;
    }

    function svgWrap(w, h, body, extraDefs) {
        const defs = `<defs><style>.ms-halo{paint-order:stroke;stroke:#fff;stroke-width:3.6px;stroke-linejoin:round;}.ms-txt{font-family:"Times New Roman",Times,serif;}</style>${extraDefs || ""}</defs>`;
        return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;height:auto;display:block;margin:4px auto;font-family:'Times New Roman',Times,serif;" xmlns="http://www.w3.org/2000/svg">${defs}${body}</svg>`;
    }

    function panelBox(x, y, w, h, title) {
        let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>`;
        if (title) {
            s += `<text class="ms-txt" x="${r2(x + w / 2)}" y="${r2(y + 20)}" font-size="13.5" font-weight="bold" text-anchor="middle" fill="#1e3a8a">${escAmp(title)}</text>`;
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

    // Vẽ đoạn thẳng có đầu mũi tên hình học <polygon> thật (100% luôn hiển thị dù ẩn/hiện accordion)
    function arrowHead(x1, y1, x2, y2, col, headLen) {
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 1e-3) return "";
        const hl = headLen || 8.5;
        const hw = hl * 0.44;
        const ux = dx / len, uy = dy / len;
        const bx = x2 - ux * hl, by = y2 - uy * hl;
        const p1x = bx - uy * hw, p1y = by + ux * hw;
        const p2x = bx + uy * hw, p2y = by - ux * hw;
        const mx = x2 - ux * (hl * 0.72), my = y2 - uy * (hl * 0.72);
        return `<polygon points="${r2(x2)},${r2(y2)} ${r2(p1x)},${r2(p1y)} ${r2(mx)},${r2(my)} ${r2(p2x)},${r2(p2y)}" fill="${col || '#0f172a'}"/>`;
    }

    function arrowLine(x1, y1, x2, y2, col, sw, dash, bothEnds, headLen) {
        const c = col || "#0f172a";
        const w = sw || 1.8;
        const hl = headLen || Math.max(7.5, Math.min(10.5, w * 4.2));
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 1e-3) return "";
        const ux = dx / len, uy = dy / len;
        const sx = bothEnds ? x1 + ux * (hl * 0.6) : x1;
        const sy = bothEnds ? y1 + uy * (hl * 0.6) : y1;
        const ex = x2 - ux * (hl * 0.6);
        const ey = y2 - uy * (hl * 0.6);
        const dashAttr = dash ? ` stroke-dasharray="${dash}"` : "";
        let out = `<line x1="${r2(sx)}" y1="${r2(sy)}" x2="${r2(ex)}" y2="${r2(ey)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${dashAttr}/>`;
        out += arrowHead(x1, y1, x2, y2, c, hl);
        if (bothEnds) out += arrowHead(x2, y2, x1, y1, c, hl);
        return out;
    }

    // Vẽ ký hiệu vectơ chuẩn SGK có mũi tên vector ngay phía trên chữ (ví dụ: AC', u, v, n, i, j, k, T₁, P)
    function svgVec(x, y, base, sub, opts) {
        const o = opts || {};
        const sz = o.size || 13.5;
        const col = o.fill || "#0f172a";
        const bold = o.bold !== false ? ` font-weight="bold"` : "";
        const estW = Math.max(8.5, base.length * sz * 0.56);
        const ay = y - sz * 0.88;
        const x1 = x - estW * 0.5, x2 = x + estW * 0.55;
        let out = `<line x1="${r2(x1)}" y1="${r2(ay)}" x2="${r2(x2 - 2.2)}" y2="${r2(ay)}" stroke="${col}" stroke-width="1.15"/>`;
        out += `<polygon points="${r2(x2 + 1)},${r2(ay)} ${r2(x2 - 3.2)},${r2(ay - 2.3)} ${r2(x2 - 3.2)},${r2(ay + 2.3)}" fill="${col}"/>`;
        out += `<text class="ms-txt ms-halo" x="${r2(x)}" y="${r2(y)}" font-size="${sz}" text-anchor="middle" fill="${col}"${bold}>${escAmp(base)}</text>`;
        if (sub) {
            out += `<text class="ms-txt ms-halo" x="${r2(x + estW * 0.54)}" y="${r2(y + 3.5)}" font-size="${r2(sz * 0.72)}" text-anchor="start" fill="${col}"${bold}>${escAmp(sub)}</text>`;
        }
        return out;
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
            axesSvg += arrowLine(bx - 4, oy, bx + bw + 9, oy, "#0f172a", 1.35, null, false, 8);
            axesSvg += arrowLine(ox, by + bh + 4, ox, by - 9, "#0f172a", 1.35, null, false, 8);
            axesSvg += txt(bx + bw + 7, oy + 15, o.xLabel || "x", { size: 13.5, italic: true, anchor: "middle" });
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
        out += `<path d="M ${xL} ${yC} A ${r2(rx)} ${r2(ry)} 0 0 1 ${xR} ${yC}" fill="none" stroke="${col}" stroke-width="${r2(sw * 0.9)}" stroke-dasharray="${dash || '5,4'}"/>`;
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

    // Khung công thức trọng tâm MathType chuẩn (phân số đứng, vectơ, căn, tích phân) — TÔ ĐẬM & MÀU NỔI BẬT
    function formulaStrip(items, maxW) {
        if (!Array.isArray(items) || items.length === 0) return "";
        const cols = items.length;
        const cells = items.map(it => {
            const tone = it.tone || "red";
            const bg = tone === "blue" ? "#eff6ff" : (tone === "green" ? "#ecfdf5" : (tone === "purple" ? "#f5f3ff" : "#fef2f2"));
            const bd = tone === "blue" ? "#93c5fd" : (tone === "green" ? "#6ee7b7" : (tone === "purple" ? "#c4b5fd" : "#fca5a5"));
            const fg = tone === "blue" ? "#1e3a8a" : (tone === "green" ? "#065f46" : (tone === "purple" ? "#5b21b6" : "#b91c1c"));
            const lbl = it.label ? `<div class="ms-fm-lbl" style="font-weight:700;color:#334155;margin-bottom:4px;font-size:10.5pt;">${it.label}</div>` : "";
            const rawFm = String(it.formula || "");
            const fmLines = rawFm.split(/<br\s*\/?>/i).map(s => s.trim()).filter(Boolean);
            const renderedLines = fmLines.map((line, lIdx) => {
                const lineHtml = fmtMT(line);
                const topPad = lIdx > 0 ? "margin-top:5px;padding-top:5px;border-top:1px dashed rgba(148,163,184,0.38);" : "";
                return `<div class="ms-fm-line" style="display:block;max-width:100%;overflow-wrap:anywhere;word-break:break-word;${topPad}">${lineHtml}</div>`;
            }).join("");
            const keyHtml = `<div class="ms-key-fm ms-fm-body" style="color:${fg};font-weight:700;height:auto;min-height:0;overflow:visible;width:100%;overflow-wrap:anywhere;word-break:break-word;">${renderedLines}</div>`;
            const note = it.note ? `<div class="ms-fm-note" style="font-size:10.2pt;color:#475569;margin-top:4px;height:auto;overflow:visible;overflow-wrap:anywhere;word-break:break-word;">${fmtMT(it.note)}</div>` : "";
            return `<div class="ms-fm-cell" style="background:${bg};border:1.2px solid ${bd};border-radius:8px;padding:7px 10px;text-align:center;line-height:1.5;height:auto;min-height:0;min-width:0;max-width:100%;overflow:visible;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;align-items:center;">${lbl}${keyHtml}${note}</div>`;
        }).join("");
        const gridCols = cols === 1 ? "minmax(0,1fr)" : (cols === 2 ? "repeat(auto-fit,minmax(240px,1fr))" : "repeat(auto-fit,minmax(210px,1fr))");
        return `<style>
            @media (max-width: 640px) {
                .ms-fm-strip { grid-template-columns: minmax(0, 1fr) !important; gap: 7px !important; }
                .ms-fm-cell { padding: 7px 9px !important; }
                .ms-fm-body, .ms-fm-body .mt-eq, .ms-fm-body .mt-var, .ms-fm-body .mt-num, .ms-fm-body .mt-func, .ms-fm-body .mt-sym { font-size: 10.8pt !important; }
                .ms-fm-note { font-size: 9.8pt !important; }
            }
        </style><div class="ms-fm-strip" style="max-width:${maxW || 760}px;width:100%;margin:8px auto 2px;display:grid;grid-template-columns:${gridCols};gap:9px;align-items:stretch;box-sizing:border-box;font-family:'Times New Roman',Times,serif;font-size:11.2pt;">${cells}</div>`;
    }

    function figureWithFormulas(svgHtml, keyFormulas, maxW) {
        return `<div>${svgHtml}${formulaStrip(keyFormulas, maxW)}</div>`;
    }

    // =========================================================================
    // BỘ 25 HÌNH MINH HỌA BÀI HỌC CHUẨN TOÁN HỌC (6 CHƯƠNG TOÁN 12 – SGK KNTT)
    // =========================================================================
    const PRESETS = {

        // ---------- CHƯƠNG 1: ỨNG DỤNG ĐẠO HÀM ----------
        T12_C1_B1: function () {
            const b1 = makeCoordBox(26, 42, 138, 146, -0.5, 3.5, -0.3, 3.6);
            const b2 = makeCoordBox(194, 42, 138, 146, -0.5, 3.5, -0.3, 3.6);
            const b3 = makeCoordBox(392, 42, 304, 170, -2.3, 2.3, -1.5, 1.5);
            const fInc = (x) => 0.28 * x * x + 0.35 * x + 0.4;
            const fDec = (x) => -0.26 * x * x + 0.1 * x + 3.0;
            const fCub = (x) => 0.45 * x * x * x - 1.35 * x;
            const x1 = -1, y1 = fCub(x1), x2 = 1, y2 = fCub(x2);

            const svg = svgWrap(720, 232,
                panelBox(6, 6, 344, 220, "1. Tính đơn điệu của hàm số trên khoảng K") +
                b1.axesSvg + plotFnPath(fInc, 0.2, 2.9, 60, b1, "#059669", 2.4) +
                arrowLine(b1.toX(0.6), b1.toY(fInc(0.6) + 0.48), b1.toX(2.4), b1.toY(fInc(2.4) + 0.18), "#059669", 1.5, "3,2") +
                txt(95, 214, "Đồng biến (đi lên)", { size: 12.5, bold: true, fill: "#059669", anchor: "middle" }) +

                b2.axesSvg + plotFnPath(fDec, 0.2, 2.9, 60, b2, "#dc2626", 2.4) +
                arrowLine(b2.toX(0.7), b2.toY(fDec(0.7) - 0.38), b2.toX(2.4), b2.toY(fDec(2.4) - 0.18), "#dc2626", 1.5, "3,2") +
                txt(263, 214, "Nghịch biến (đi xuống)", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle" }) +

                panelBox(362, 6, 352, 220, "2. Điểm cực đại và Điểm cực tiểu") +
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
                txt(b3.toX(x1) - 4, b3.toY(y1) - 11, "Cực đại", { size: 12.5, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(b3.toX(x2) + 4, b3.toY(y2) + 18, "Cực tiểu", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle" }),
                b1.clipDef + b2.clipDef + b3.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Đơn điệu:", formula: "$f'(x) \\ge 0$ (đồng biến) | $f'(x) \\le 0$ (nghịch biến)", tone: "green" },
                { label: "Cực trị:", formula: "$f'(x)$ đổi dấu $(+ \\to -)$: CĐ | $(- \\to +)$: CT", tone: "red" }
            ], 720);
        },

        T12_C1_B2: function () {
            const box = makeCoordBox(88, 28, 412, 182, -0.35, 5.2, -0.3, 4.3);
            const f = (x) => 0.55 * x * x * x - 3.3 * x * x + 5.4 * x + 0.85;
            const a = 0.45, b = 4.45;
            const disc = Math.sqrt(6.6 * 6.6 - 4 * 1.65 * 5.4);
            const xMax = (6.6 - disc) / (2 * 1.65);
            const xMin = (6.6 + disc) / (2 * 1.65);
            const pxA = box.toX(a), pyA = box.toY(f(a));
            const pxB = box.toX(b), pyB = box.toY(f(b));
            const pxM = box.toX(xMax), pyM = box.toY(f(xMax));
            const pxm = box.toX(xMin), pym = box.toY(f(xMin));

            const svg = svgWrap(560, 232,
                panelBox(6, 6, 548, 220, "") +
                box.axesSvg +
                `<line x1="${r2(pxA)}" y1="${r2(pyA)}" x2="${r2(pxA)}" y2="${r2(box.oy)}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxB)}" y1="${r2(pyB)}" x2="${r2(pxB)}" y2="${r2(box.oy)}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxM)}" y1="${r2(pyM)}" x2="${r2(pxM)}" y2="${r2(box.oy)}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxM)}" y1="${r2(pyM)}" x2="${r2(box.ox)}" y2="${r2(pyM)}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxm)}" y1="${r2(pym)}" x2="${r2(pxm)}" y2="${r2(box.oy)}" stroke="#059669" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxm)}" y1="${r2(pym)}" x2="${r2(box.ox)}" y2="${r2(pym)}" stroke="#059669" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                plotFnPath(f, a, b, 120, box, "#1d4ed8", 2.7) +
                dot(pxA, pyA, "#1d4ed8", 3.8) + dot(pxB, pyB, "#1d4ed8", 3.8) +
                dot(pxM, pyM, "#dc2626", 4.6) + dot(pxm, pym, "#059669", 4.6) +
                txt(pxA, box.oy + 16, "a", { size: 13.5, italic: true, anchor: "middle" }) +
                txt(pxM, box.oy + 16, `x<tspan dy="3" font-size="9.5">0</tspan>`, { size: 13.5, italic: true, fill: "#dc2626", anchor: "middle" }) +
                txt(pxm, box.oy + 16, `x<tspan dy="3" font-size="9.5">1</tspan>`, { size: 13.5, italic: true, fill: "#059669", anchor: "middle" }) +
                txt(pxB, box.oy + 16, "b", { size: 13.5, italic: true, anchor: "middle" }) +
                txt(box.ox - 8, pyM + 4, "M = max", { size: 13, bold: true, fill: "#dc2626", anchor: "end" }) +
                txt(box.ox - 8, pym + 4, "m = min", { size: 13, bold: true, fill: "#059669", anchor: "end" }) +
                txt(pxM + 10, pyM - 10, `(<tspan font-style="italic">x</tspan><tspan dy="2.5" font-size="9">0</tspan><tspan dy="-2.5">; </tspan><tspan font-style="italic">M</tspan>)`, { size: 12.5, fill: "#dc2626" }) +
                txt(pxm + 8, pym + 18, `(<tspan font-style="italic">x</tspan><tspan dy="2.5" font-size="9">1</tspan><tspan dy="-2.5">; </tspan><tspan font-style="italic">m</tspan>)`, { size: 12.5, fill: "#059669" }),
                box.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Công thức chính trên [a; b]:", formula: "$M = \\max_{[a;b]} f(x) = f(x_0)$  và  $m = \\min_{[a;b]} f(x) = f(x_1)$", tone: "red" }
            ], 560);
        },

        T12_C1_B3: function () {
            const b1 = makeCoordBox(30, 40, 304, 178, -2.6, 4.2, -2.0, 4.0);
            const x0_1 = 0.8, y0_1 = 1.0, k1 = 1.05;
            const f1 = (x) => y0_1 + k1 / (x - x0_1);

            const b2 = makeCoordBox(396, 40, 308, 178, -2.8, 4.2, -2.8, 4.2);
            const x0_2 = 0.7, m2 = 0.72, n2 = 0.25, k2 = 0.75;
            const f2 = (x) => m2 * x + n2 + k2 / (x - x0_2);
            const yI2 = m2 * x0_2 + n2;

            const svg = svgWrap(730, 236,
                panelBox(6, 6, 348, 224, "1. Tiệm cận đứng (TCĐ) & Tiệm cận ngang (TCN)") +
                b1.axesSvg +
                `<line x1="${r2(b1.toX(x0_1))}" y1="${r2(b1.by)}" x2="${r2(b1.toX(x0_1))}" y2="${r2(b1.by + b1.bh)}" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="5,4"/>` +
                `<line x1="${r2(b1.bx)}" y1="${r2(b1.toY(y0_1))}" x2="${r2(b1.bx + b1.bw)}" y2="${r2(b1.toY(y0_1))}" stroke="#059669" stroke-width="1.5" stroke-dasharray="5,4"/>` +
                plotFnPath(f1, -2.55, x0_1 - 0.08, 80, b1, "#1d4ed8", 2.4) +
                plotFnPath(f1, x0_1 + 0.08, 4.15, 80, b1, "#1d4ed8", 2.4) +
                dot(b1.toX(x0_1), b1.toY(y0_1), "#0f172a", 3.5) +
                txt(b1.toX(x0_1) + 9, b1.toY(y0_1) + 14, "I", { size: 13.5, italic: true, bold: true }) +
                txt(b1.toX(x0_1) - 8, b1.by + 16, `TCĐ: <tspan font-style="italic" font-weight="normal">x</tspan> = <tspan font-style="italic" font-weight="normal">x</tspan><tspan dy="2.5" font-size="9">0</tspan>`, { size: 12, bold: true, fill: "#dc2626", anchor: "end" }) +
                txt(b1.bx + 4, b1.toY(y0_1) - 7, `TCN: <tspan font-style="italic" font-weight="normal">y</tspan> = <tspan font-style="italic" font-weight="normal">y</tspan><tspan dy="2.5" font-size="9">0</tspan>`, { size: 12, bold: true, fill: "#059669" }) +

                panelBox(366, 6, 358, 224, "2. Tiệm cận đứng (TCĐ) & Tiệm cận xiên (TCX)") +
                b2.axesSvg +
                `<line x1="${r2(b2.toX(x0_2))}" y1="${r2(b2.by)}" x2="${r2(b2.toX(x0_2))}" y2="${r2(b2.by + b2.bh)}" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="5,4"/>` +
                plotFnPath((x) => m2 * x + n2, -2.75, 4.15, 40, b2, "#7c3aed", 1.5, "5,4") +
                plotFnPath(f2, -2.75, x0_2 - 0.08, 90, b2, "#1d4ed8", 2.4) +
                plotFnPath(f2, x0_2 + 0.08, 4.15, 90, b2, "#1d4ed8", 2.4) +
                dot(b2.toX(x0_2), b2.toY(yI2), "#0f172a", 3.5) +
                txt(b2.toX(x0_2) + 9, b2.toY(yI2) + 14, "I", { size: 13.5, italic: true, bold: true }) +
                txt(b2.toX(x0_2) - 8, b2.by + 16, `TCĐ: <tspan font-style="italic" font-weight="normal">x</tspan> = <tspan font-style="italic" font-weight="normal">x</tspan><tspan dy="2.5" font-size="9">0</tspan>`, { size: 12, bold: true, fill: "#dc2626", anchor: "end" }) +
                txt(b2.toX(2.6), b2.toY(m2 * 2.6 + n2) + 22, `TCX: <tspan font-style="italic" font-weight="normal">y</tspan> = <tspan font-style="italic" font-weight="normal">ax</tspan>+<tspan font-style="italic" font-weight="normal">b</tspan>`, { size: 12, bold: true, fill: "#7c3aed", anchor: "middle" }),
                b1.clipDef + b2.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Bậc 1 / Bậc 1:", formula: "TCĐ: $x = -\\frac{d}{c}$  |  TCN: $y = \\frac{a}{c}$", tone: "blue" },
                { label: "Bậc 2 / Bậc 1:", formula: "TCĐ: $x = -\\frac{n}{m}$  |  TCX: $y = ax + b$", tone: "purple" }
            ], 730);
        },

        T12_C1_B4: function () {
            const b1 = makeCoordBox(22, 42, 212, 166, -2.2, 2.2, -1.6, 1.6);
            const f1 = (x) => 0.45 * x * x * x - 1.35 * x;

            const b2 = makeCoordBox(274, 42, 212, 166, -2.4, 3.6, -2.0, 3.6);
            const x0_2 = 0.6, y0_2 = 0.9, k2 = 0.9;
            const f2 = (x) => y0_2 + k2 / (x - x0_2);

            const b3 = makeCoordBox(526, 42, 212, 166, -2.4, 3.4, -2.4, 3.6);
            const x0_3 = 0.5, m3 = 0.72, n3 = 0.2, k3 = 0.55;
            const f3 = (x) => m3 * x + n3 + k3 / (x - x0_3);
            const dxExt = Math.sqrt(k3 / m3);
            const xCD3 = x0_3 - dxExt, yCD3 = f3(xCD3);
            const xCT3 = x0_3 + dxExt, yCT3 = f3(xCT3);

            const svg = svgWrap(760, 226,
                panelBox(6, 6, 242, 214, "1. Hàm bậc ba (a &gt; 0)") +
                b1.axesSvg + plotFnPath(f1, -2.05, 2.05, 100, b1, "#1d4ed8", 2.4) +
                dot(b1.toX(-1), b1.toY(f1(-1)), "#059669", 3.6) +
                dot(b1.toX(1), b1.toY(f1(1)), "#dc2626", 3.6) +
                dot(b1.toX(0), b1.toY(0), "#7c3aed", 3.8) +
                txt(b1.toX(-1), b1.toY(f1(-1)) - 9, "CĐ", { size: 11.5, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(b1.toX(1), b1.toY(f1(1)) + 16, "CT", { size: 11.5, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(b1.toX(0) + 10, b1.toY(0) - 6, "I", { size: 13, italic: true, bold: true, fill: "#7c3aed" }) +

                panelBox(258, 6, 242, 214, "2. Hữu tỉ bậc 1 / bậc 1") +
                b2.axesSvg +
                `<line x1="${r2(b2.toX(x0_2))}" y1="${r2(b2.by)}" x2="${r2(b2.toX(x0_2))}" y2="${r2(b2.by + b2.bh)}" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(b2.bx)}" y1="${r2(b2.toY(y0_2))}" x2="${r2(b2.bx + b2.bw)}" y2="${r2(b2.toY(y0_2))}" stroke="#059669" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                plotFnPath(f2, -2.35, x0_2 - 0.08, 80, b2, "#1d4ed8", 2.4) +
                plotFnPath(f2, x0_2 + 0.08, 3.55, 80, b2, "#1d4ed8", 2.4) +
                dot(b2.toX(x0_2), b2.toY(y0_2), "#7c3aed", 3.8) +
                txt(b2.toX(x0_2) + 8, b2.toY(y0_2) + 14, "I", { size: 13, italic: true, bold: true, fill: "#7c3aed" }) +
                txt(b2.toX(x0_2) - 6, b2.by + 13, "TCĐ", { size: 11, bold: true, fill: "#dc2626", anchor: "end" }) +
                txt(b2.bx + 4, b2.toY(y0_2) - 6, "TCN", { size: 11, bold: true, fill: "#059669" }) +

                panelBox(510, 6, 244, 214, "3. Hữu tỉ bậc 2 / bậc 1") +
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
                txt(b3.toX(2.4), b3.toY(m3 * 2.4 + n3) + 17, "TCX", { size: 11, bold: true, fill: "#7c3aed" }),
                b1.clipDef + b2.clipDef + b3.clipDef
            );
            return figureWithFormulas(svg, [
                { formula: "$y = ax^3+bx^2+cx+d$", note: "(Tâm uốn $I: x_I = -\\frac{b}{3a}$)", tone: "blue" },
                { formula: "$y = \\frac{ax+b}{cx+d}$", note: "(Tâm $I = \\text{TCĐ} \\cap \\text{TCN}$)", tone: "green" },
                { formula: "$y = \\frac{ax^2+bx+c}{mx+n}$", note: "(Tâm $I = \\text{TCĐ} \\cap \\text{TCX}$)", tone: "purple" }
            ], 760);
        },

        T12_C1_B5: function () {
            const b2 = makeCoordBox(410, 42, 290, 162, -0.4, 5.2, -0.4, 4.2, { xLabel: "x", yLabel: "P(x)" });
            const fP = (x) => -0.42 * (x - 2.6) * (x - 2.6) + 3.4;
            const pxMax = b2.toX(2.6), pyMax = b2.toY(3.4);

            const svg = svgWrap(728, 228,
                panelBox(6, 6, 360, 216, "1. Tối ưu hình học: Cắt góc bìa gấp hộp") +
                `<rect x="28" y="48" width="120" height="120" fill="#f8fafc" stroke="#0f172a" stroke-width="1.6"/>` +
                `<rect x="28" y="48" width="26" height="26" fill="#fee2e2" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3,2"/>` +
                `<rect x="122" y="48" width="26" height="26" fill="#fee2e2" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3,2"/>` +
                `<rect x="28" y="142" width="26" height="26" fill="#fee2e2" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3,2"/>` +
                `<rect x="122" y="142" width="26" height="26" fill="#fee2e2" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="3,2"/>` +
                `<rect x="54" y="74" width="68" height="68" fill="none" stroke="#1d4ed8" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                txt(41, 41, "x", { size: 13, italic: true, fill: "#dc2626", anchor: "middle" }) +
                txt(18, 65, "x", { size: 13, italic: true, fill: "#dc2626", anchor: "middle" }) +
                txt(88, 184, "a", { size: 14, italic: true, anchor: "middle" }) +
                arrowLine(160, 108, 204, 108, "#1d4ed8", 2.2) +
                `<polygon points="218,122 308,122 346,94 256,94" fill="#dbeafe" stroke="#0f172a" stroke-width="1.4"/>` +
                `<polygon points="218,122 308,122 308,162 218,162" fill="#eff6ff" stroke="#0f172a" stroke-width="1.4"/>` +
                `<polygon points="308,122 346,94 346,134 308,162" fill="#bfdbfe" stroke="#0f172a" stroke-width="1.4"/>` +
                `<line x1="256" y1="94" x2="256" y2="134" stroke="#64748b" stroke-width="1.1" stroke-dasharray="4,3"/>` +
                `<line x1="218" y1="162" x2="256" y2="134" stroke="#64748b" stroke-width="1.1" stroke-dasharray="4,3"/>` +
                `<line x1="346" y1="134" x2="256" y2="134" stroke="#64748b" stroke-width="1.1" stroke-dasharray="4,3"/>` +
                txt(263, 180, `a − <tspan font-style="normal">2</tspan>x`, { size: 13, italic: true, anchor: "middle" }) +
                txt(354, 118, "x", { size: 13.5, italic: true, fill: "#dc2626" }) +

                panelBox(378, 6, 344, 216, "2. Tối ưu kinh tế: Hàm lợi nhuận P(x)") +
                b2.axesSvg + plotFnPath(fP, 0.3, 4.9, 90, b2, "#059669", 2.5) +
                `<line x1="${r2(pxMax)}" y1="${r2(pyMax)}" x2="${r2(pxMax)}" y2="${r2(b2.oy)}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxMax)}" y1="${r2(pyMax)}" x2="${r2(b2.ox)}" y2="${r2(pyMax)}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                dot(pxMax, pyMax, "#dc2626", 4.3) +
                txt(pxMax, b2.oy + 16, `x<tspan dy="3" font-size="9.5">0</tspan>`, { size: 13, italic: true, fill: "#dc2626", anchor: "middle" }) +
                txt(b2.ox + 8, pyMax - 6, `P<tspan dy="3" font-size="9.5">max</tspan>`, { size: 12.5, italic: true, bold: true, fill: "#dc2626" }),
                b2.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Thể tích hộp max:", formula: "$V(x) = x(a - 2x)^2 \\Rightarrow x = \\frac{a}{6}$", tone: "blue" },
                { label: "Lợi nhuận max:", formula: "$P(x) = R(x) - C(x)$, đạt max khi $P'(x_0) = 0$", tone: "green" }
            ], 728);
        },

        // SỬA TRIỆT ĐỂ HÌNH 1 (Bài tập cuối chương I):
        // Dịch tâm uốn sang x = 0.55 để 3 nghiệm x1, x2, x3 tách rõ trục Oy, VẼ NÉT ĐỨT thẳng đứng xuống Ox và đặt x1, x2, x3 ĐÚNG TRÊN TRỤC HOÀNH Ox!
        T12_C1_BT: function () {
            const b1 = makeCoordBox(26, 40, 314, 174, -2.0, 2.95, -1.15, 2.35);
            const f1 = (x) => 0.45 * Math.pow(x - 0.55, 3) - 1.35 * (x - 0.55) + 0.78;
            const mVal = 0.78; // 3 nghiệm chính xác: x1 = 0.55 - √3 ≈ -1.182, x2 = 0.55, x3 = 0.55 + √3 ≈ 2.282
            const r3 = Math.sqrt(3);
            const roots = [0.55 - r3, 0.55, 0.55 + r3];

            const b2 = makeCoordBox(392, 40, 318, 174, -2.35, 2.35, -1.65, 1.65);
            const f2 = (x) => 0.45 * x * x * x - 1.35 * x;
            const tanI = (x) => -1.35 * x;

            let projLines = "";
            roots.forEach((rx, idx) => {
                const px = b1.toX(rx), py = b1.toY(mVal);
                projLines += `<line x1="${r2(px)}" y1="${r2(py)}" x2="${r2(px)}" y2="${r2(b1.oy)}" stroke="#dc2626" stroke-width="1.35" stroke-dasharray="4,3"/>`;
                projLines += `<line x1="${r2(px)}" y1="${r2(b1.oy - 3)}" x2="${r2(px)}" y2="${r2(b1.oy + 3)}" stroke="#dc2626" stroke-width="1.4"/>`;
                projLines += dot(px, py, "#ea580c", 4.1);
                projLines += txt(px, b1.oy + 17, `x<tspan dy="2.5" font-size="9.5">${idx + 1}</tspan>`, { size: 13, italic: true, bold: true, fill: "#b91c1c", anchor: "middle" });
            });

            const svg = svgWrap(734, 232,
                panelBox(6, 6, 354, 220, "1. Tương giao đồ thị (C): y = f(x) và d: y = m") +
                b1.axesSvg +
                plotFnPath(f1, -1.65, 2.75, 110, b1, "#1d4ed8", 2.5) +
                `<line x1="${r2(b1.bx + 4)}" y1="${r2(b1.toY(mVal))}" x2="${r2(b1.bx + b1.bw - 4)}" y2="${r2(b1.toY(mVal))}" stroke="#d97706" stroke-width="1.8" stroke-dasharray="5,4"/>` +
                projLines +
                txt(b1.bx + b1.bw - 4, b1.toY(mVal) - 9, "y = m", { size: 12.5, italic: true, bold: true, fill: "#b45309", anchor: "end" }) +

                panelBox(372, 6, 356, 220, "2. Tiếp tuyến tại điểm uốn I & tại cực trị") +
                b2.axesSvg +
                plotFnPath(f2, -2.05, 2.05, 110, b2, "#1d4ed8", 2.5) +
                plotFnPath(tanI, -1.15, 1.15, 40, b2, "#059669", 2.1) +
                `<line x1="${r2(b2.toX(-1.7))}" y1="${r2(b2.toY(0.9))}" x2="${r2(b2.toX(-0.3))}" y2="${r2(b2.toY(0.9))}" stroke="#dc2626" stroke-width="1.6" stroke-dasharray="4,3"/>` +
                dot(b2.toX(0), b2.toY(0), "#059669", 4.3) +
                dot(b2.toX(-1), b2.toY(0.9), "#dc2626", 3.8) +
                txt(b2.toX(0.5), b2.toY(tanI(0.5)) - 6, "Tiếp tuyến tại I", { size: 12, bold: true, fill: "#059669" }) +
                txt(b2.toX(-1), b2.toY(0.9) - 10, "f'(x₁) = 0", { size: 12, bold: true, fill: "#dc2626", anchor: "middle" }),
                b1.clipDef + b2.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "3 nghiệm phân biệt:", formula: "$y_{\\text{CT}} < m < y_{\\text{CĐ}}$", tone: "red" },
                { label: "Tiếp tuyến tại $M(x_0; y_0)$:", formula: "$y = f'(x_0)(x - x_0) + y_0$", tone: "green" }
            ], 734);
        },

        // ---------- CHƯƠNG 2: VECTƠ & HỆ TỌA ĐỘ OXYZ ----------
        // SỬA TRIỆT ĐỂ HÌNH 4 (Bài 6 – Quy tắc hình hộp): Đủ 4 mũi tên vectơ rõ nét (AB, AD, AA' đứt xanh; AC' liền đỏ) + ký hiệu mũi tên trên đầu chữ + công thức MathType nổi bật!
        T12_C2_B6: function () {
            const A = [145, 162], B = [82, 204], C = [242, 204], D = [305, 162];
            const h = 92;
            const A1 = [A[0], A[1] - h], B1 = [B[0], B[1] - h], C1 = [C[0], C[1] - h], D1 = [D[0], D[1] - h];

            const svg = svgWrap(740, 236,
                panelBox(6, 6, 356, 224, "1. Quy tắc hình hộp trong không gian") +
                arrowLine(A[0], A[1], B[0], B[1], "#059669", 2.0, "5,4", false, 8.5) +
                arrowLine(A[0], A[1], D[0], D[1], "#059669", 2.0, "5,4", false, 8.5) +
                arrowLine(A[0], A[1], A1[0], A1[1], "#059669", 2.0, "5,4", false, 8.5) +
                arrowLine(A[0], A[1], C1[0], C1[1], "#dc2626", 2.6, null, false, 10) +
                `<polyline points="${B[0]},${B[1]} ${C[0]},${C[1]} ${D[0]},${D[1]}" fill="none" stroke="#0f172a" stroke-width="1.65"/>` +
                `<polygon points="${A1[0]},${A1[1]} ${B1[0]},${B1[1]} ${C1[0]},${C1[1]} ${D1[0]},${D1[1]}" fill="#eff6ff" fill-opacity="0.42" stroke="#0f172a" stroke-width="1.65"/>` +
                `<line x1="${B[0]}" y1="${B[1]}" x2="${B1[0]}" y2="${B1[1]}" stroke="#0f172a" stroke-width="1.65"/>` +
                `<line x1="${C[0]}" y1="${C[1]}" x2="${C1[0]}" y2="${C1[1]}" stroke="#0f172a" stroke-width="1.65"/>` +
                `<line x1="${D[0]}" y1="${D[1]}" x2="${D1[0]}" y2="${D1[1]}" stroke="#0f172a" stroke-width="1.65"/>` +
                dot(A[0], A[1], "#0f172a", 3.4) + dot(C1[0], C1[1], "#dc2626", 3.8) +
                txt(A[0] - 12, A[1] - 4, "A", { size: 13.5, italic: true, bold: true }) +
                txt(B[0] - 14, B[1] + 8, "B", { size: 13.5, italic: true }) +
                txt(C[0] + 7, C[1] + 9, "C", { size: 13.5, italic: true }) +
                txt(D[0] + 7, D[1] + 4, "D", { size: 13.5, italic: true }) +
                txt(A1[0] - 13, A1[1] - 4, "A'", { size: 13.5, italic: true }) +
                txt(B1[0] - 15, B1[1] - 2, "B'", { size: 13.5, italic: true }) +
                txt(C1[0] + 9, C1[1] + 4, "C'", { size: 13.5, italic: true, bold: true, fill: "#dc2626" }) +
                txt(D1[0] + 7, D1[1] - 4, "D'", { size: 13.5, italic: true }) +
                svgVec(214, 136, "AC'", "", { size: 13, fill: "#dc2626" }) +

                panelBox(374, 6, 360, 224, "2. Vị trí tương đối vectơ trong không gian") +
                arrowLine(402, 58, 502, 58, "#1d4ed8", 2.2, null, false, 8.5) +
                arrowLine(402, 74, 502, 74, "#1d4ed8", 2.2, null, false, 8.5) +
                txt(512, 69, "Cùng hướng, bằng nhau", { size: 12, bold: true, fill: "#1e3a8a" }) +
                arrowLine(402, 114, 496, 114, "#059669", 2.2, null, false, 8.5) +
                arrowLine(496, 130, 402, 130, "#d97706", 2.2, null, false, 8.5) +
                txt(512, 125, "Ngược hướng / Đối nhau", { size: 12, bold: true, fill: "#065f46" }) +
                arrowLine(418, 202, 504, 202, "#7c3aed", 2.2, null, false, 8.5) +
                arrowLine(418, 202, 418, 152, "#dc2626", 2.2, null, false, 8.5) +
                rightAngleMark(418, 202, 1, 0, 0, -1, 9, "#0f172a") +
                txt(512, 180, "Vuông góc (u · v = 0)", { size: 12, bold: true, fill: "#b91c1c" })
            );
            return figureWithFormulas(svg, [
                { label: "Quy tắc hình hộp:", formula: "$\\overrightarrow{AC'} = \\overrightarrow{AB} + \\overrightarrow{AD} + \\overrightarrow{AA'}$", tone: "red" },
                { label: "Vị trí tương đối:", formula: "Cùng phương: giá $\\parallel$ hoặc trùng<br>Vuông góc: $\\overrightarrow{u} \\perp \\overrightarrow{v} \\Leftrightarrow \\overrightarrow{u}\\cdot\\overrightarrow{v} = 0$", tone: "blue" }
            ], 740);
        },

        T12_C2_B7: function () {
            const O = [180, 168];
            const proj = (x, y, z) => [O[0] - 27 * x + 46 * y, O[1] + 20 * x - 41 * z];
            const X = proj(2.9, 0, 0), Y = proj(0, 4.4, 0), Z = proj(0, 0, 3.0);
            const iP = proj(1.1, 0, 0), jP = proj(0, 1.1, 0), kP = proj(0, 0, 1.1);
            const mx = 1.85, my = 2.8, mz = 2.0;
            const M = proj(mx, my, mz), M0 = proj(mx, my, 0);
            const Mx = proj(mx, 0, 0), My = proj(0, my, 0), Mz = proj(0, 0, mz);

            const svg = svgWrap(480, 244,
                panelBox(6, 6, 468, 232, "Hệ trục tọa độ Oxyz & Tọa độ điểm M(x₀; y₀; z₀)") +
                arrowLine(O[0], O[1], X[0], X[1], "#0f172a", 1.5, null, false, 8.5) +
                arrowLine(O[0], O[1], Y[0], Y[1], "#0f172a", 1.5, null, false, 8.5) +
                arrowLine(O[0], O[1], Z[0], Z[1], "#0f172a", 1.5, null, false, 8.5) +
                arrowLine(O[0], O[1], iP[0], iP[1], "#dc2626", 2.5, null, false, 8.5) +
                arrowLine(O[0], O[1], jP[0], jP[1], "#059669", 2.5, null, false, 8.5) +
                arrowLine(O[0], O[1], kP[0], kP[1], "#1d4ed8", 2.5, null, false, 8.5) +
                `<line x1="${r2(Mx[0])}" y1="${r2(Mx[1])}" x2="${r2(M0[0])}" y2="${r2(M0[1])}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(My[0])}" y1="${r2(My[1])}" x2="${r2(M0[0])}" y2="${r2(M0[1])}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(M0[0])}" y1="${r2(M0[1])}" x2="${r2(M[0])}" y2="${r2(M[1])}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(Mz[0])}" y1="${r2(Mz[1])}" x2="${r2(M[0])}" y2="${r2(M[1])}" stroke="#64748b" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                arrowLine(O[0], O[1], M[0], M[1], "#7c3aed", 2.1, null, false, 9) +
                dot(M[0], M[1], "#dc2626", 4.3) + dot(M0[0], M0[1], "#475569", 2.8) +
                txt(O[0] - 14, O[1] - 4, "O", { size: 14, italic: true }) +
                txt(X[0] - 14, X[1] + 10, "x", { size: 14, italic: true }) +
                txt(Y[0] + 6, Y[1] + 5, "y", { size: 14, italic: true }) +
                txt(Z[0] + 10, Z[1] + 5, "z", { size: 14, italic: true }) +
                svgVec(iP[0] - 12, iP[1] + 2, "i", "", { size: 13, fill: "#dc2626" }) +
                svgVec(jP[0] + 2, jP[1] - 10, "j", "", { size: 13, fill: "#059669" }) +
                svgVec(kP[0] - 14, kP[1] + 5, "k", "", { size: 13, fill: "#1d4ed8" }) +
                txt(M[0] + 10, M[1] - 4, `M(x<tspan dy="2.5" font-size="9.5">0</tspan><tspan dy="-2.5">; y</tspan><tspan dy="2.5" font-size="9.5">0</tspan><tspan dy="-2.5">; z</tspan><tspan dy="2.5" font-size="9.5">0</tspan><tspan dy="-2.5">)</tspan>`, { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(Mx[0] - 14, Mx[1] + 11, `x<tspan dy="2.5" font-size="9">0</tspan>`, { size: 12.5, italic: true }) +
                txt(My[0], My[1] - 8, `y<tspan dy="2.5" font-size="9">0</tspan>`, { size: 12.5, italic: true, anchor: "middle" }) +
                txt(Mz[0] - 16, Mz[1] + 4, `z<tspan dy="2.5" font-size="9">0</tspan>`, { size: 12.5, italic: true })
            );
            return figureWithFormulas(svg, [
                { label: "Tọa độ & Hình chiếu:", formula: "$M(x_0;y_0;z_0) \\Leftrightarrow \\overrightarrow{OM}=x_0\\overrightarrow{i}+y_0\\overrightarrow{j}+z_0\\overrightarrow{k}$<br>Chiếu $(Oxy)$: $(x_0;y_0;0)$<br>Chiếu $Ox$: $(x_0;0;0)$", tone: "blue" },
                { label: "Điểm đối xứng:", formula: "Qua $(Oxy)$: $(x_0;y_0;-z_0)$<br>Qua $Ox$: $(x_0;-y_0;-z_0)$<br>Qua $O$: $(-x_0;-y_0;-z_0)$", tone: "green" }
            ], 740);
        },

        T12_C2_B8: function () {
            const svg = svgWrap(760, 224,
                panelBox(6, 6, 240, 212, "1. Góc 2 vectơ & Vuông góc") +
                arrowLine(46, 172, 212, 172, "#1d4ed8", 2.4, null, false, 9.5) +
                arrowLine(46, 172, 166, 72, "#059669", 2.4, null, false, 9.5) +
                `<path d="M 96 172 A 50 50 0 0 0 84 139" fill="none" stroke="#dc2626" stroke-width="1.8"/>` +
                dot(46, 172, "#0f172a", 3.5) +
                txt(106, 158, "φ", { size: 14, italic: true, bold: true, fill: "#dc2626" }) +
                svgVec(168, 194, "u", "", { size: 13, fill: "#1d4ed8" }) +
                svgVec(174, 68, "v", "", { size: 13, fill: "#059669" }) +

                panelBox(256, 6, 244, 212, "2. Trung điểm M & Trọng tâm G") +
                `<polygon points="282,184 474,184 378,56" fill="#eff6ff" fill-opacity="0.55" stroke="#0f172a" stroke-width="1.7"/>` +
                `<line x1="378" y1="56" x2="378" y2="184" stroke="#1d4ed8" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                dot(282, 184, "#0f172a", 3.4) + dot(474, 184, "#0f172a", 3.4) + dot(378, 56, "#0f172a", 3.4) +
                dot(378, 184, "#059669", 3.8) + dot(378, 141.3, "#dc2626", 4.1) +
                txt(272, 190, "B", { size: 13.5, italic: true }) +
                txt(482, 190, "C", { size: 13.5, italic: true }) +
                txt(378, 46, "A", { size: 13.5, italic: true, anchor: "middle" }) +
                txt(378, 202, "M (trung điểm BC)", { size: 11.5, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(390, 142, "G", { size: 13.5, italic: true, bold: true, fill: "#dc2626" }) +

                panelBox(510, 6, 244, 212, "3. Cùng phương & Thẳng hàng") +
                arrowLine(526, 64, 616, 64, "#1d4ed8", 2.2, null, false, 8.5) +
                arrowLine(526, 84, 728, 84, "#059669", 2.2, null, false, 8.5) +
                txt(632, 58, "u = kv", { size: 12.5, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                `<line x1="526" y1="146" x2="736" y2="146" stroke="#0f172a" stroke-width="1.7"/>` +
                dot(544, 146, "#1d4ed8", 3.8) + dot(628, 146, "#dc2626", 3.8) + dot(714, 146, "#059669", 3.8) +
                txt(544, 134, "A", { size: 13, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(628, 134, "B", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(714, 134, "C", { size: 13, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(632, 174, "A, B, C thẳng hàng ⇔ AB = kAC", { size: 11.5, bold: true, fill: "#334155", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Góc & Vuông góc:", formula: "$\\cos(\\overrightarrow{u}, \\overrightarrow{v}) = \\frac{\\overrightarrow{u} \\cdot \\overrightarrow{v}}{|\\overrightarrow{u}|\\cdot|\\overrightarrow{v}|}$<br>$\\overrightarrow{u} \\perp \\overrightarrow{v} \\Leftrightarrow x_1x_2+y_1y_2+z_1z_2=0$", tone: "red" },
                { label: "Vị trí tương đối:", formula: "Cùng phương: $\\overrightarrow{u} = k\\overrightarrow{v}$<br>Thẳng hàng: $[\\overrightarrow{AB}, \\overrightarrow{AC}] = \\overrightarrow{0}$", tone: "blue" }
            ], 760);
        },

        T12_C2_BT: function () {
            const O = [120, 174];
            const pr = (x, y, z) => [O[0] - 24 * x + 40 * y, O[1] + 18 * x - 36 * z];
            const A = pr(1.2, 1.0, 1.0), A0 = pr(1.2, 1.0, 0);
            const B = pr(0.5, 3.8, 2.7), B0 = pr(0.5, 3.8, 0);
            const S = [545, 50], P1 = [470, 158], P2 = [545, 178], P3 = [620, 158], Center = [545, 164];

            const svg = svgWrap(730, 232,
                panelBox(6, 6, 354, 220, "1. Mô hình chuyển động Flycam trong Oxyz") +
                arrowLine(O[0], O[1], pr(2.7, 0, 0)[0], pr(2.7, 0, 0)[1], "#334155", 1.4, null, false, 8) +
                arrowLine(O[0], O[1], pr(0, 5.0, 0)[0], pr(0, 5.0, 0)[1], "#334155", 1.4, null, false, 8) +
                arrowLine(O[0], O[1], pr(0, 0, 3.1)[0], pr(0, 0, 3.1)[1], "#334155", 1.4, null, false, 8) +
                `<line x1="${r2(A[0])}" y1="${r2(A[1])}" x2="${r2(A0[0])}" y2="${r2(A0[1])}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(B[0])}" y1="${r2(B[1])}" x2="${r2(B0[0])}" y2="${r2(B0[1])}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4,3"/>` +
                arrowLine(A[0], A[1], B[0], B[1], "#1d4ed8", 2.5, null, false, 9.5) +
                dot(A[0], A[1], "#1d4ed8", 4.2) + dot(B[0], B[1], "#dc2626", 4.2) +
                txt(A[0] - 8, A[1] - 10, "A(x₁; y₁; z₁)", { size: 12, italic: true, fill: "#1d4ed8" }) +
                txt(B[0] + 6, B[1] - 8, "B(x₂; y₂; z₂)", { size: 12, italic: true, fill: "#dc2626" }) +
                svgVec((A[0] + B[0]) / 2 + 12, (A[1] + B[1]) / 2 + 14, "v", "", { size: 13, fill: "#1d4ed8" }) +
                txt(pr(2.7, 0, 0)[0] - 10, pr(2.7, 0, 0)[1] + 9, "x", { size: 13, italic: true }) +
                txt(pr(0, 5.0, 0)[0] + 6, pr(0, 5.0, 0)[1] + 4, "y", { size: 13, italic: true }) +
                txt(pr(0, 0, 3.1)[0] + 8, pr(0, 0, 3.1)[1] + 4, "z", { size: 13, italic: true }) +

                panelBox(372, 6, 352, 220, "2. Cân bằng hợp lực trong không gian") +
                `<line x1="465" y1="50" x2="625" y2="50" stroke="#334155" stroke-width="2.8"/>` +
                `<polygon points="${P1[0]},${P1[1]} ${P2[0]},${P2[1]} ${P3[0]},${P3[1]}" fill="#e0f2fe" stroke="#1d4ed8" stroke-width="1.4"/>` +
                `<line x1="${S[0]}" y1="${S[1]}" x2="${P1[0]}" y2="${P1[1]}" stroke="#64748b" stroke-width="1.5"/>` +
                `<line x1="${S[0]}" y1="${S[1]}" x2="${P2[0]}" y2="${P2[1]}" stroke="#64748b" stroke-width="1.5"/>` +
                `<line x1="${S[0]}" y1="${S[1]}" x2="${P3[0]}" y2="${P3[1]}" stroke="#64748b" stroke-width="1.5"/>` +
                arrowLine(P1[0], P1[1], P1[0] + (S[0] - P1[0]) * 0.48, P1[1] + (S[1] - P1[1]) * 0.48, "#dc2626", 2.4, null, false, 9) +
                arrowLine(P2[0], P2[1], P2[0], P2[1] - 54, "#dc2626", 2.4, null, false, 9) +
                arrowLine(P3[0], P3[1], P3[0] + (S[0] - P3[0]) * 0.48, P3[1] + (S[1] - P3[1]) * 0.48, "#dc2626", 2.4, null, false, 9) +
                arrowLine(Center[0], Center[1], Center[0], 218, "#059669", 2.6, null, false, 9.5) +
                dot(S[0], S[1], "#0f172a", 3.6) +
                txt(S[0], S[1] - 8, "S", { size: 13.5, italic: true, anchor: "middle" }) +
                svgVec(484, 120, "T", "1", { size: 13, fill: "#dc2626" }) +
                svgVec(558, 134, "T", "2", { size: 13, fill: "#dc2626" }) +
                svgVec(604, 120, "T", "3", { size: 13, fill: "#dc2626" }) +
                svgVec(562, 208, "P", "", { size: 14, fill: "#059669" })
            );
            const relSvg = svgWrap(730, 176,
                panelBox(6, 6, 354, 164, "3. Ba vectơ đồng phẳng & không đồng phẳng") +
                `<polygon points="28,148 186,148 214,114 56,114" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.4"/>` +
                arrowLine(68, 134, 152, 134, "#1d4ed8", 2.0, null, false, 8) +
                arrowLine(68, 134, 124, 120, "#059669", 2.0, null, false, 8) +
                arrowLine(268, 134, 336, 134, "#1d4ed8", 2.0, null, false, 8) +
                arrowLine(268, 134, 312, 120, "#059669", 2.0, null, false, 8) +
                arrowLine(268, 134, 268, 52, "#dc2626", 2.2, null, false, 8.5) +
                txt(120, 158, "Đồng phẳng (cùng ∈ (P))", { size: 11, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(294, 158, "Không đồng phẳng ([a,b]·c ≠ 0)", { size: 11, bold: true, fill: "#b91c1c", anchor: "middle" }) +

                panelBox(372, 6, 352, 164, "4. Góc giữa 2 đường thẳng trong không gian") +
                `<polygon points="392,152 556,152 582,118 418,118" fill="#ecfdf5" stroke="#059669" stroke-width="1.4"/>` +
                `<line x1="414" y1="138" x2="544" y2="128" stroke="#059669" stroke-width="2.0"/>` +
                arrowLine(444, 136, 498, 132, "#047857", 2.3, null, false, 8.5) +
                `<line x1="422" y1="54" x2="554" y2="94" stroke="#dc2626" stroke-width="2.0"/>` +
                arrowLine(452, 63, 506, 79, "#b91c1c", 2.3, null, false, 8.5) +
                arrowLine(618, 136, 688, 84, "#1d4ed8", 2.1, null, false, 8.5) +
                arrowLine(618, 136, 702, 136, "#dc2626", 2.1, null, false, 8.5) +
                txt(488, 158, "Chéo nhau → dời về 1 điểm", { size: 11, bold: true, fill: "#065f46", anchor: "middle" }) +
                txt(662, 158, "cos φ = |u₁·u₂| / (|u₁||u₂|)", { size: 11, bold: true, fill: "#1e3a8a", anchor: "middle" })
            );
            return figureWithFormulas(svg + relSvg, [
                { label: "Chuyển động & Lực:", formula: "$s = |\\overrightarrow{AB}|$<br>$\\overrightarrow{T_1}+\\overrightarrow{T_2}+\\overrightarrow{T_3}+\\overrightarrow{P}=\\overrightarrow{0}$<br>$T = \\frac{P}{3\\cos\\alpha}$", tone: "red" },
                { label: "Vị trí tương đối & Góc:", formula: "Không đồng phẳng $\\Leftrightarrow [\\overrightarrow{a}, \\overrightarrow{b}]\\cdot\\overrightarrow{c} \\ne 0$<br>$\\cos(d_1, d_2) = \\frac{|\\overrightarrow{u_1}\\cdot\\overrightarrow{u_2}|}{|\\overrightarrow{u_1}|\\cdot|\\overrightarrow{u_2}|}$", tone: "blue" }
            ], 740);
        },

        T12_C3_B9: function () {
            const yAxis = 152;
            const svg = svgWrap(560, 204,
                panelBox(6, 6, 548, 192, "Biểu đồ hộp (Boxplot): Khoảng biến thiên R & Khoảng tứ phân vị ΔQ") +
                arrowLine(36, yAxis, 526, yAxis, "#0f172a", 1.5, null, false, 8.5) +
                `<line x1="92" y1="98" x2="184" y2="98" stroke="#1d4ed8" stroke-width="2"/>` +
                `<line x1="366" y1="98" x2="454" y2="98" stroke="#1d4ed8" stroke-width="2"/>` +
                `<line x1="92" y1="84" x2="92" y2="112" stroke="#1d4ed8" stroke-width="2"/>` +
                `<line x1="454" y1="84" x2="454" y2="112" stroke="#1d4ed8" stroke-width="2"/>` +
                `<rect x="184" y="74" width="182" height="48" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2.2"/>` +
                `<line x1="278" y1="74" x2="278" y2="122" stroke="#dc2626" stroke-width="2.4"/>` +
                dot(50, 98, "#dc2626", 4.2) +
                txt(50, 82, "Ngoại lệ", { size: 11.5, bold: true, fill: "#dc2626", anchor: "middle" }) +
                `<line x1="184" y1="122" x2="184" y2="${yAxis}" stroke="#64748b" stroke-dasharray="3,3"/>` +
                `<line x1="278" y1="122" x2="278" y2="${yAxis}" stroke="#dc2626" stroke-dasharray="3,3"/>` +
                `<line x1="366" y1="122" x2="366" y2="${yAxis}" stroke="#64748b" stroke-dasharray="3,3"/>` +
                arrowLine(184, 54, 366, 54, "#059669", 1.9, null, true, 8) +
                txt(275, 46, `Δ<tspan dy="2.5" font-size="9.5">Q</tspan><tspan dy="-2.5"> = Q</tspan><tspan dy="2.5" font-size="9.5">3</tspan><tspan dy="-2.5"> − Q</tspan><tspan dy="2.5" font-size="9.5">1</tspan><tspan dy="-2.5"> (50% dữ liệu giữa)</tspan>`, { size: 12.5, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(92, yAxis + 17, "u₁", { size: 13, italic: true, anchor: "middle" }) +
                txt(184, yAxis + 17, "Q₁", { size: 13, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(278, yAxis + 17, "Q₂ (Me)", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(366, yAxis + 17, "Q₃", { size: 13, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(454, yAxis + 17, "uₖ₊₁", { size: 13, italic: true, anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Công thức chính:", formula: "$R = u_{k+1} - u_1$  |  $\\Delta_Q = Q_3 - Q_1$", tone: "blue" },
                { label: "Ngoại lệ:", formula: "$x < Q_1 - 1{,}5\\Delta_Q$  hoặc  $x > Q_3 + 1{,}5\\Delta_Q$", tone: "red" }
            ], 560);
        },

        T12_C3_B10: function () {
            const box = makeCoordBox(44, 42, 472, 152, -4.2, 4.2, 0, 1.2, { hideOrigin: true, noAxes: true });
            const g1 = (x) => 1.05 * Math.exp(-(x * x) / (2 * 0.65 * 0.65));
            const g2 = (x) => 0.56 * Math.exp(-(x * x) / (2 * 1.45 * 1.45));

            const svg = svgWrap(560, 226,
                panelBox(6, 6, 548, 214, "Ý nghĩa của Độ lệch chuẩn s: Mức độ phân tán quanh số trung bình") +
                arrowLine(box.bx, box.toY(0), box.bx + box.bw + 8, box.toY(0), "#0f172a", 1.45, null, false, 8) +
                plotAreaPath(g2, () => 0, -4.0, 4.0, 90, box, "#dc2626", 0.14) +
                plotAreaPath(g1, () => 0, -3.2, 3.2, 90, box, "#059669", 0.20) +
                plotFnPath(g2, -4.0, 4.0, 100, box, "#dc2626", 2.3) +
                plotFnPath(g1, -3.5, 3.5, 100, box, "#059669", 2.5) +
                `<line x1="${r2(box.toX(0))}" y1="${r2(box.by + 6)}" x2="${r2(box.toX(0))}" y2="${r2(box.toY(0))}" stroke="#1e3a8a" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                txt(box.toX(0), box.toY(0) + 17, "x̄ (trung bình)", { size: 13, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(box.toX(1.2), box.toY(0.95), "Mẫu A: s₁ nhỏ (tập trung, ổn định)", { size: 12.5, bold: true, fill: "#059669" }) +
                txt(box.toX(1.85), box.toY(0.42), "Mẫu B: s₂ lớn (phân tán rộng)", { size: 12.5, bold: true, fill: "#dc2626" }),
                box.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Công thức tính nhanh:", formula: "$s^2 = \\frac{1}{n}\\sum_{i=1}^{k} n_i c_i^2 - \\overline{x}^2$  |  $s = \\sqrt{s^2}$", tone: "red" }
            ], 560);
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
                const bx = 46 + idx * 56, by = 190 - b.h;
                barsSvg += `<rect x="${bx}" y="${by}" width="50" height="${b.h}" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="1.4"/>`;
                barsSvg += txt(bx + 25, by - 5, String(b.n), { size: 11.5, bold: true, fill: "#1e3a8a", anchor: "middle" });
                barsSvg += txt(bx + 25, 206, b.lbl, { size: 10.5, anchor: "middle" });
            });

            const svg = svgWrap(730, 228,
                panelBox(6, 6, 356, 216, "1. Biểu đồ cột tần số ghép nhóm") +
                arrowLine(38, 190, 344, 190, "#0f172a", 1.4, null, false, 8) +
                arrowLine(38, 194, 38, 38, "#0f172a", 1.4, null, false, 8) +
                barsSvg +

                panelBox(374, 6, 350, 216, "2. So sánh độ phân tán 2 mẫu số liệu") +
                arrowLine(406, 190, 706, 190, "#0f172a", 1.4, null, false, 8) +
                txt(410, 80, "Lớp A (ổn định):", { size: 12, bold: true, fill: "#059669" }) +
                `<line x1="504" y1="96" x2="646" y2="96" stroke="#059669" stroke-width="1.8"/>` +
                `<rect x="536" y="82" width="76" height="28" fill="#d1fae5" stroke="#059669" stroke-width="2"/>` +
                `<line x1="574" y1="82" x2="574" y2="110" stroke="#047857" stroke-width="2.2"/>` +
                txt(410, 142, "Lớp B (phân tán):", { size: 12, bold: true, fill: "#dc2626" }) +
                `<line x1="432" y1="158" x2="692" y2="158" stroke="#dc2626" stroke-width="1.8"/>` +
                `<rect x="488" y="144" width="160" height="28" fill="#fee2e2" stroke="#dc2626" stroke-width="2"/>` +
                `<line x1="574" y1="144" x2="574" y2="172" stroke="#b91c1c" stroke-width="2.2"/>` +
                `<line x1="574" y1="72" x2="574" y2="190" stroke="#64748b" stroke-dasharray="4,3"/>` +
                txt(574, 208, `Cùng số trung bình x̄ nhưng s<tspan dy="2.5" font-size="9">A</tspan><tspan dy="-2.5"> &lt; s</tspan><tspan dy="2.5" font-size="9">B</tspan>`, { size: 11.8, fill: "#334155", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Giá trị đại diện:", formula: "$c_i = \\frac{u_i + u_{i+1}}{2}$  |  $n = \\sum_{i=1}^{k} n_i$", tone: "blue" },
                { label: "So sánh ổn định:", formula: "$s_A < s_B \\Rightarrow$ Lớp A học đồng đều hơn", tone: "green" }
            ], 730);
        },

        // ---------- CHƯƠNG 4: NGUYÊN HÀM – TÍCH PHÂN ----------
        T12_C4_B11: function () {
            const box = makeCoordBox(72, 28, 412, 180, -1.2, 4.4, -0.8, 4.2);
            const Fbase = (x) => 1.35 * Math.log(x + 1.8) + 0.55;
            const dF = (x) => 1.35 / (x + 1.8);
            const curves = [
                { C: 0.95, col: "#059669", lbl: `y = F(x) + C<tspan dy="2.5" font-size="9">2</tspan>` },
                { C: 0.0, col: "#1d4ed8", lbl: `y = F(x) + C<tspan dy="2.5" font-size="9">1</tspan>` },
                { C: -0.95, col: "#d97706", lbl: `y = F(x) + C<tspan dy="2.5" font-size="9">3</tspan>` }
            ];
            const x0 = 1.4, slope = dF(x0), px0 = box.toX(x0);

            let curvesSvg = `<line x1="${r2(px0)}" y1="${r2(box.toY(Fbase(x0) + 1.25))}" x2="${r2(px0)}" y2="${r2(box.oy)}" stroke="#64748b" stroke-width="1.3" stroke-dasharray="4,3"/>`;
            curves.forEach(item => {
                const fn = (x) => Fbase(x) + item.C;
                const y0 = fn(x0), py0 = box.toY(y0);
                curvesSvg += plotFnPath(fn, -0.85, 3.45, 90, box, item.col, 2.5);
                curvesSvg += plotFnPath((x) => y0 + slope * (x - x0), x0 - 0.55, x0 + 0.55, 20, box, "#0f172a", 1.35, "3,2");
                curvesSvg += dot(px0, py0, item.col, 4.4);
                curvesSvg += txt(box.toX(3.52), box.toY(fn(3.45)) + 4, item.lbl, { size: 12.5, italic: true, bold: true, fill: item.col });
            });

            const svg = svgWrap(560, 232,
                panelBox(6, 6, 548, 220, "") +
                box.axesSvg + curvesSvg +
                txt(px0, box.oy + 16, `x<tspan dy="2.5" font-size="9.5">0</tspan>`, { size: 13.5, italic: true, anchor: "middle" }) +
                txt(px0 + 14, box.oy - 18, `Cùng hệ số góc k = f(x₀)`, { size: 12.5, bold: true, fill: "#334155" }),
                box.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Họ nguyên hàm:", formula: "$\\int f(x)\\,\\mathrm{d}x = F(x) + C$  (với $F'(x) = f(x)$)", tone: "blue" }
            ], 560);
        },

        T12_C4_B12: function () {
            const box = makeCoordBox(68, 36, 420, 170, -0.4, 5.0, -0.4, 3.6);
            const f = (x) => 1.85 + 0.68 * Math.sin(1.15 * x - 0.5) + 0.08 * x;
            const a = 0.9, b = 4.1;
            const svg = svgWrap(560, 230,
                panelBox(6, 6, 548, 218, "Ý nghĩa hình học của tích phân xác định trên đoạn [a; b]") +
                box.axesSvg +
                plotAreaPath(f, () => 0, a, b, 90, box, "#3b82f6", 0.25) +
                `<line x1="${r2(box.toX(a))}" y1="${r2(box.oy)}" x2="${r2(box.toX(a))}" y2="${r2(box.toY(f(a)))}" stroke="#1e3a8a" stroke-width="1.6" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(box.toX(b))}" y1="${r2(box.oy)}" x2="${r2(box.toX(b))}" y2="${r2(box.toY(f(b)))}" stroke="#1e3a8a" stroke-width="1.6" stroke-dasharray="4,3"/>` +
                plotFnPath(f, 0.2, 4.7, 100, box, "#1d4ed8", 2.6) +
                dot(box.toX(a), box.toY(f(a)), "#1d4ed8", 3.6) + dot(box.toX(b), box.toY(f(b)), "#1d4ed8", 3.6) +
                txt(box.toX(a), box.oy + 16, "a", { size: 13.5, italic: true, anchor: "middle" }) +
                txt(box.toX(b), box.oy + 16, "b", { size: 13.5, italic: true, anchor: "middle" }) +
                txt(box.toX((a + b) / 2), box.toY(0.95), "S", { size: 18, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(box.toX(4.35), box.toY(f(4.35)) - 12, "y = f(x)", { size: 13.5, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }),
                box.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Công thức Newton – Leibniz:", formula: "$S = \\int_{a}^{b} f(x)\\,\\mathrm{d}x = F(b) - F(a)$", tone: "red" }
            ], 560);
        },

        T12_C4_B13: function () {
            const b1 = makeCoordBox(30, 40, 308, 166, -0.3, 4.6, -0.3, 3.6);
            const f1 = (x) => 2.55 + 0.48 * Math.sin(1.25 * x - 0.4);
            const g1 = (x) => 0.85 + 0.35 * Math.cos(1.1 * x);
            const a = 0.7, b = 3.9;

            const b2 = makeCoordBox(396, 40, 308, 166, -0.3, 4.6, -2.2, 2.2);
            const rFn = (x) => 0.95 + 0.38 * Math.sin(1.1 * x - 0.3);
            const rNeg = (x) => -rFn(x);
            const pxA2 = b2.toX(0.8), pxB2 = b2.toX(3.8), pxMid = b2.toX(2.3);
            const ryA = Math.abs(b2.toY(rFn(0.8)) - b2.oy);
            const ryB = Math.abs(b2.toY(rFn(3.8)) - b2.oy);
            const ryM = Math.abs(b2.toY(rFn(2.3)) - b2.oy);

            const svg = svgWrap(730, 226,
                panelBox(6, 6, 352, 214, "1. Diện tích hình phẳng giữa 2 đồ thị") +
                b1.axesSvg + plotAreaPath(f1, g1, a, b, 90, b1, "#3b82f6", 0.24) +
                `<line x1="${r2(b1.toX(a))}" y1="${r2(b1.oy)}" x2="${r2(b1.toX(a))}" y2="${r2(b1.toY(f1(a)))}" stroke="#64748b" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(b1.toX(b))}" y1="${r2(b1.oy)}" x2="${r2(b1.toX(b))}" y2="${r2(b1.toY(f1(b)))}" stroke="#64748b" stroke-dasharray="4,3"/>` +
                plotFnPath(f1, 0.2, 4.35, 90, b1, "#1d4ed8", 2.5) +
                plotFnPath(g1, 0.2, 4.35, 90, b1, "#059669", 2.4) +
                txt(b1.toX(a), b1.oy + 15, "a", { size: 13, italic: true, anchor: "middle" }) +
                txt(b1.toX(b), b1.oy + 15, "b", { size: 13, italic: true, anchor: "middle" }) +
                txt(b1.toX(2.3), b1.toY(1.8), "S", { size: 17, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(b1.toX(3.9), b1.toY(f1(3.9)) - 10, "y = f(x)", { size: 12.5, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(b1.toX(3.9), b1.toY(g1(3.9)) + 16, "y = g(x)", { size: 12.5, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +

                panelBox(370, 6, 354, 214, "2. Khối tròn xoay quay quanh trục Ox") +
                b2.axesSvg + plotAreaPath(rFn, rNeg, 0.8, 3.8, 80, b2, "#93c5fd", 0.22) +
                plotFnPath(rFn, 0.8, 3.8, 80, b2, "#1d4ed8", 2.4) +
                plotFnPath(rNeg, 0.8, 3.8, 80, b2, "#1d4ed8", 2.0) +
                `<path d="M ${r2(pxA2)} ${r2(b2.oy - ryA)} A ${r2(ryA * 0.34)} ${r2(ryA)} 0 0 0 ${r2(pxA2)} ${r2(b2.oy + ryA)}" fill="none" stroke="#1d4ed8" stroke-width="1.8"/>` +
                `<path d="M ${r2(pxA2)} ${r2(b2.oy - ryA)} A ${r2(ryA * 0.34)} ${r2(ryA)} 0 0 1 ${r2(pxA2)} ${r2(b2.oy + ryA)}" fill="none" stroke="#1d4ed8" stroke-width="1.5" stroke-dasharray="4,3"/>` +
                `<ellipse cx="${r2(pxB2)}" cy="${r2(b2.oy)}" rx="${r2(ryB * 0.34)}" ry="${r2(ryB)}" fill="#dbeafe" fill-opacity="0.55" stroke="#1d4ed8" stroke-width="1.8"/>` +
                `<path d="M ${r2(pxMid)} ${r2(b2.oy - ryM)} A ${r2(ryM * 0.32)} ${r2(ryM)} 0 0 0 ${r2(pxMid)} ${r2(b2.oy + ryM)}" fill="none" stroke="#dc2626" stroke-width="1.7"/>` +
                `<path d="M ${r2(pxMid)} ${r2(b2.oy - ryM)} A ${r2(ryM * 0.32)} ${r2(ryM)} 0 0 1 ${r2(pxMid)} ${r2(b2.oy + ryM)}" fill="none" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(pxMid)}" y1="${r2(b2.oy)}" x2="${r2(pxMid)}" y2="${r2(b2.oy - ryM)}" stroke="#dc2626" stroke-width="1.6" stroke-dasharray="3,2"/>` +
                txt(pxMid + 8, b2.oy - ryM * 0.5, "R = f(x)", { size: 11.8, italic: true, bold: true, fill: "#dc2626" }) +
                txt(pxA2, b2.oy + ryA + 14, "a", { size: 13, italic: true, anchor: "middle" }) +
                txt(pxB2, b2.oy + ryB + 14, "b", { size: 13, italic: true, anchor: "middle" }),
                b1.clipDef + b2.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Diện tích hình phẳng:", formula: "$S = \\int_{a}^{b} |f(x) - g(x)|\\,\\mathrm{d}x$", tone: "blue" },
                { label: "Thể tích tròn xoay Ox:", formula: "$V = \\pi \\int_{a}^{b} [f(x)]^2\\,\\mathrm{d}x$", tone: "red" }
            ], 730);
        },

        T12_C4_BT: function () {
            const b1 = makeCoordBox(26, 40, 316, 170, -0.35, 5.4, -1.95, 2.05);
            const a = 0.8, c = 2.8, b = 4.8;
            const fp = (x) => 1.45 * Math.sin((Math.PI * (x - a)) / (c - a));

            const b2 = makeCoordBox(394, 40, 316, 170, -0.35, 5.2, -0.3, 3.6);
            const fA = (x) => 1.85 + 0.95 * Math.cos(0.95 * (x - 0.6));
            const gA = (x) => 1.85 - 0.75 * Math.cos(0.95 * (x - 0.6));
            const xc = 0.6 + Math.PI / (2 * 0.95), xa2 = 0.65, xb2 = 4.25;

            const svg = svgWrap(734, 228,
                panelBox(6, 6, 354, 216, "1. Liên hệ đồ thị f'(x) và diện tích S₁, S₂") +
                b1.axesSvg +
                plotAreaPath(fp, () => 0, a, c, 70, b1, "#10b981", 0.28) +
                plotAreaPath(() => 0, fp, c, b, 70, b1, "#ef4444", 0.24) +
                plotFnPath(fp, 0.35, 5.15, 110, b1, "#047857", 2.5) +
                dot(b1.toX(a), b1.oy, "#0f172a", 3.2) + dot(b1.toX(c), b1.oy, "#0f172a", 3.2) + dot(b1.toX(b), b1.oy, "#0f172a", 3.2) +
                txt(b1.toX(a) - 4, b1.oy + 15, "a", { size: 13, italic: true, anchor: "middle" }) +
                txt(b1.toX(c) - 6, b1.oy + 15, "c", { size: 13, italic: true, anchor: "middle" }) +
                txt(b1.toX(b) + 4, b1.oy + 15, "b", { size: 13, italic: true, anchor: "middle" }) +
                txt(b1.toX((a + c) / 2), b1.toY(0.62), `S<tspan dy="2.5" font-size="9">1</tspan><tspan dy="-2.5"> (+)</tspan>`, { size: 13, bold: true, fill: "#047857", anchor: "middle" }) +
                txt(b1.toX((c + b) / 2), b1.toY(-0.66), `S<tspan dy="2.5" font-size="9">2</tspan><tspan dy="-2.5"> (−)</tspan>`, { size: 13, bold: true, fill: "#b91c1c", anchor: "middle" }) +
                txt(b1.toX(4.65), b1.toY(1.55), "y = f'(x)", { size: 13, italic: true, bold: true, fill: "#047857", anchor: "middle" }) +

                panelBox(372, 6, 356, 216, "2. Hình phẳng đổi dấu: Tách cận theo nghiệm c") +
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
                txt(b2.toX(3.35), b2.toY(1.85), "S₂", { size: 14, italic: true, bold: true, fill: "#b45309", anchor: "middle" }),
                b1.clipDef + b2.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Đồ thị đạo hàm:", formula: "$\\int_{a}^{b} f'(x)\\,\\mathrm{d}x = f(b) - f(a) = S_1 - S_2$", tone: "green" },
                { label: "Tách cận đổi dấu:", formula: "$S = \\left|\\int_{a}^{c}(f-g)\\,\\mathrm{d}x\\right| + \\left|\\int_{c}^{b}(f-g)\\,\\mathrm{d}x\\right|$", tone: "red" }
            ], 734);
        },

        // ---------- CHƯƠNG 5: MẶT PHẲNG – ĐƯỜNG THẲNG – MẶT CẦU ----------
        // SỬA TRIỆT ĐỂ HÌNH 8 (Bài 14): Mũi tên VTPT n thật + ký hiệu mũi tên trên đầu n + phân số khoảng cách chuẩn MathType tô đậm!
        T12_C5_B14: function () {
            const svg = svgWrap(500, 212,
                panelBox(6, 6, 488, 200, "Mặt phẳng (P): Vectơ pháp tuyến và Khoảng cách d(M, (P))") +
                `<polygon points="62,186 378,186 438,116 122,116" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/>` +
                arrowLine(176, 152, 176, 56, "#dc2626", 2.6, null, false, 10) +
                rightAngleMark(176, 152, 1, 0, 0, -1, 10, "#dc2626") +
                dot(176, 152, "#0f172a", 3.8) +
                `<line x1="322" y1="54" x2="322" y2="152" stroke="#059669" stroke-width="2.2" stroke-dasharray="4,3"/>` +
                rightAngleMark(322, 152, 1, 0, 0, -1, 10, "#059669") +
                dot(322, 54, "#059669", 4.2) + dot(322, 152, "#0f172a", 3.8) +
                txt(92, 176, "(P)", { size: 14, italic: true, bold: true, fill: "#1d4ed8" }) +
                svgVec(194, 78, "n", "", { size: 14, fill: "#dc2626" }) +
                txt(205, 78, " = (A; B; C)", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(176, 170, "M₀(x₀; y₀; z₀)", { size: 12.5, italic: true, anchor: "middle" }) +
                txt(332, 58, "M", { size: 14, italic: true, bold: true, fill: "#059669" }) +
                txt(332, 166, "H", { size: 13.5, italic: true }) +
                txt(332, 106, "h = d(M, (P))", { size: 12.5, italic: true, bold: true, fill: "#059669" })
            );
            return figureWithFormulas(svg, [
                { label: "PT (P):", formula: "$Ax + By + Cz + D = 0$", tone: "blue" },
                { label: "Khoảng cách:", formula: "$d(M,(P)) = \\frac{|Ax_0+By_0+Cz_0+D|}{\\sqrt{A^2+B^2+C^2}}$", tone: "red" }
            ], 540);
        },

        // SỬA TRIỆT ĐỂ HÌNH 9 (Bài 15): Mũi tên VTCP u, u1, u2 thật + ký hiệu vectơ + phân số chuẩn MathType tô đậm!
        T12_C5_B15: function () {
            const svg = svgWrap(730, 212,
                panelBox(6, 6, 344, 200, "1. Đường thẳng Δ qua M₀, VTCP u") +
                `<line x1="42" y1="170" x2="314" y2="74" stroke="#1d4ed8" stroke-width="2.2"/>` +
                arrowLine(128, 140, 224, 106, "#dc2626", 2.8, null, false, 10) +
                dot(128, 140, "#0f172a", 4.0) +
                txt(136, 159, "M₀(x₀; y₀; z₀)", { size: 12.5, italic: true }) +
                svgVec(156, 102, "u", "", { size: 14, fill: "#dc2626" }) +
                txt(167, 102, " = (a; b; c)", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(306, 66, "Δ", { size: 14, italic: true, bold: true, fill: "#1d4ed8" }) +

                panelBox(362, 6, 362, 200, "2. Hai đường thẳng chéo nhau trong không gian") +
                `<polygon points="392,184 666,184 704,128 430,128" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.6"/>` +
                `<line x1="436" y1="168" x2="646" y2="148" stroke="#059669" stroke-width="2.1"/>` +
                arrowLine(466, 165, 536, 158, "#047857", 2.7, null, false, 9.5) +
                `<line x1="454" y1="68" x2="664" y2="110" stroke="#dc2626" stroke-width="2.1"/>` +
                arrowLine(484, 74, 554, 88, "#b91c1c", 2.7, null, false, 9.5) +
                `<line x1="564" y1="90" x2="564" y2="156" stroke="#64748b" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                svgVec(502, 179, "u", "1", { size: 12.5, fill: "#047857" }) +
                svgVec(522, 68, "u", "2", { size: 12.5, fill: "#b91c1c" }) +
                txt(654, 152, "d₁ ⊂ (P)", { size: 12.5, italic: true, bold: true, fill: "#059669" }) +
                txt(668, 114, "d₂", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(412, 176, "(P)", { size: 13, italic: true, fill: "#1d4ed8" })
            );
            return figureWithFormulas(svg, [
                { label: "Chính tắc:", formula: "$\\frac{x-x_0}{a} = \\frac{y-y_0}{b} = \\frac{z-z_0}{c}$", tone: "blue" },
                { label: "Chéo nhau:", formula: "$[\\overrightarrow{u_1}, \\overrightarrow{u_2}] \\cdot \\overrightarrow{M_1M_2} \\ne 0$", tone: "red" }
            ], 730);
        },

        // SỬA TRIỆT ĐỂ HÌNH 10a (Bài 16 – Đủ 3 loại góc): Mũi tên thật trên u1, u2, n, u, n1, n2 + ký hiệu vectơ + 3 phân số MathType tô đậm!
        T12_C5_B16: function () {
            const svg = svgWrap(760, 212,
                panelBox(6, 6, 240, 200, "1. Góc 2 đường thẳng") +
                `<line x1="34" y1="164" x2="218" y2="94" stroke="#1d4ed8" stroke-width="2.0"/>` +
                arrowLine(126, 129, 192, 104, "#1e40af", 2.7, null, false, 9.5) +
                `<line x1="34" y1="96" x2="218" y2="164" stroke="#059669" stroke-width="2.0"/>` +
                arrowLine(126, 129, 192, 154, "#047857", 2.7, null, false, 9.5) +
                `<path d="M 158 117 A 34 34 0 0 1 158 141" fill="none" stroke="#dc2626" stroke-width="1.9"/>` +
                dot(126, 129, "#0f172a", 3.5) +
                txt(171, 134, "φ", { size: 14, italic: true, bold: true, fill: "#dc2626" }) +
                svgVec(168, 96, "u", "1", { size: 12.5, fill: "#1e40af" }) +
                svgVec(168, 174, "u", "2", { size: 12.5, fill: "#047857" }) +
                txt(214, 88, "d₁", { size: 12.5, italic: true, fill: "#1d4ed8" }) +
                txt(214, 176, "d₂", { size: 12.5, italic: true, fill: "#059669" }) +

                panelBox(256, 6, 248, 200, "2. Góc đường thẳng & mặt phẳng") +
                `<polygon points="274,184 456,184 488,134 306,134" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.6"/>` +
                arrowLine(376, 160, 376, 58, "#7c3aed", 2.4, null, false, 9.5) +
                `<line x1="376" y1="160" x2="472" y2="74" stroke="#dc2626" stroke-width="2.0"/>` +
                arrowLine(376, 160, 444, 99, "#b91c1c", 2.7, null, false, 9.5) +
                `<line x1="376" y1="160" x2="454" y2="160" stroke="#059669" stroke-width="1.5" stroke-dasharray="4,3"/>` +
                `<path d="M 412 160 A 36 36 0 0 0 403 135" fill="none" stroke="#dc2626" stroke-width="1.9"/>` +
                dot(376, 160, "#0f172a", 3.5) +
                svgVec(360, 76, "n", "", { size: 13.5, fill: "#7c3aed" }) +
                svgVec(426, 94, "u", "", { size: 13.5, fill: "#b91c1c" }) +
                txt(468, 68, "d", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(420, 152, "φ", { size: 14, italic: true, bold: true, fill: "#dc2626" }) +
                txt(292, 176, "(P)", { size: 12.5, italic: true, fill: "#1d4ed8" }) +

                panelBox(514, 6, 240, 200, "3. Góc 2 mặt phẳng") +
                `<polygon points="534,176 724,176 742,138 552,138" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.6"/>` +
                `<polygon points="552,138 742,138 704,62 514,62" fill="#fef3c7" fill-opacity="0.55" stroke="#d97706" stroke-width="1.6"/>` +
                arrowLine(634, 156, 634, 78, "#1d4ed8", 2.4, null, false, 9.5) +
                arrowLine(634, 156, 696, 98, "#dc2626", 2.4, null, false, 9.5) +
                `<path d="M 634 120 A 36 36 0 0 1 660 131" fill="none" stroke="#059669" stroke-width="1.9"/>` +
                svgVec(616, 92, "n", "1", { size: 13, fill: "#1d4ed8" }) +
                svgVec(704, 102, "n", "2", { size: 13, fill: "#dc2626" }) +
                txt(653, 118, "φ", { size: 13.5, italic: true, bold: true, fill: "#059669" })
            );
            return figureWithFormulas(svg, [
                { formula: "$\\cos(d_1, d_2) = \\frac{|\\overrightarrow{u_1}\\cdot\\overrightarrow{u_2}|}{|\\overrightarrow{u_1}|\\cdot|\\overrightarrow{u_2}|}$", tone: "blue" },
                { formula: "$\\sin(d,(P)) = \\frac{|\\overrightarrow{u}\\cdot\\overrightarrow{n}|}{|\\overrightarrow{u}|\\cdot|\\overrightarrow{n}|}$", tone: "red" },
                { formula: "$\\cos((P),(Q)) = \\frac{|\\overrightarrow{n_1}\\cdot\\overrightarrow{n_2}|}{|\\overrightarrow{n_1}|\\cdot|\\overrightarrow{n_2}|}$", tone: "green" }
            ], 760);
        },

        // SỬA TRIỆT ĐỂ HÌNH 10b (Bài 17 – Mặt cầu cắt mặt phẳng):
        // IH (h), HM (r), IM (R) ĐỀU VẼ NÉT ĐỨT chuẩn 3D vì nằm bên trong mặt cầu! Đường tròn giao tuyến nửa sau nét đứt, nửa trước nét liền!
        T12_C5_B17: function () {
            const cx = 225, cy = 124, R = 92;
            const hPx = 44;
            const rPx = Math.sqrt(R * R - hPx * hPx);
            const hy = cy + hPx, rySec = rPx * 0.28, mx = cx + rPx;

            const svg = svgWrap(560, 240,
                panelBox(6, 6, 548, 228, "") +
                `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#eff6ff" fill-opacity="0.55" stroke="#1d4ed8" stroke-width="2.1"/>` +
                draw3DCircle(cx, cy, R, R * 0.27, "#93c5fd", null, 1.35, "5,4") +
                draw3DCircle(cx, hy, rPx, rySec, "#059669", "rgba(16,185,129,0.14)", 2.2, "5,4") +
                // Cả 3 đoạn bên trong mặt cầu: IH (h), HM (r), IM (R) đều VẼ NÉT ĐỨT chuẩn hình học không gian!
                `<line x1="${cx}" y1="${cy}" x2="${cx}" y2="${hy}" stroke="#dc2626" stroke-width="2.0" stroke-dasharray="5,4"/>` +
                `<line x1="${cx}" y1="${hy}" x2="${r2(mx)}" y2="${hy}" stroke="#059669" stroke-width="2.1" stroke-dasharray="5,4"/>` +
                `<line x1="${cx}" y1="${cy}" x2="${r2(mx)}" y2="${hy}" stroke="#1d4ed8" stroke-width="2.1" stroke-dasharray="5,4"/>` +
                rightAngleMark(cx, hy, 1, 0, 0, -1, 10, "#0f172a") +
                dot(cx, cy, "#1e3a8a", 4.2) + dot(cx, hy, "#059669", 4.0) + dot(mx, hy, "#1d4ed8", 4.0) +
                txt(cx - 10, cy - 8, "I", { size: 15, italic: true, bold: true, fill: "#1e3a8a" }) +
                txt(cx - 12, hy + 14, "H", { size: 14, italic: true, bold: true, fill: "#059669" }) +
                txt(mx + 10, hy + 4, "M", { size: 14, italic: true, fill: "#1d4ed8" }) +
                txt(cx - 15, (cy + hy) / 2 + 4, "h", { size: 14, italic: true, bold: true, fill: "#dc2626" }) +
                txt((cx + mx) / 2 + 4, hy + 15, "r", { size: 14, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +
                txt((cx + mx) / 2 + 8, (cy + hy) / 2 - 7, "R", { size: 14, italic: true, bold: true, fill: "#1d4ed8" }) +
                `<rect x="364" y="62" width="170" height="122" rx="8" fill="#fef2f2" stroke="#fca5a5" stroke-width="1.4"/>` +
                txt(449, 86, "Hệ thức Pythagore", { size: 13.5, bold: true, fill: "#991b1b", anchor: "middle", noHalo: true }) +
                txt(449, 114, `R<tspan dy="-4" font-size="10">2</tspan><tspan dy="4"> = h</tspan><tspan dy="-4" font-size="10">2</tspan><tspan dy="4"> + r</tspan><tspan dy="-4" font-size="10">2</tspan>`, { size: 16, italic: true, bold: true, fill: "#b91c1c", anchor: "middle", noHalo: true }) +
                txt(449, 142, `h = d(I, (P)) &lt; R`, { size: 12.5, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(449, 162, `r = `, { size: 13.5, italic: true, bold: true, fill: "#059669", anchor: "end", noHalo: true }) + `<line x1="452" y1="146" x2="508" y2="146" stroke="#059669" stroke-width="1.6"/>` + txt(480, 162, `R² − h²`, { size: 13, italic: true, bold: true, fill: "#059669", anchor: "middle", noHalo: true })
            );
            return figureWithFormulas(svg, [
                { label: "Công thức giao tuyến:", formula: "$R^2 = h^2 + r^2 \\Rightarrow r = \\sqrt{R^2 - h^2}$", note: "(IH, HM, IM nằm trong cầu nên vẽ nét đứt)", tone: "red" }
            ], 560);
        },

        T12_C5_BT: function () {
            const c3x = 632, c3y = 122, R3 = 64;
            const d3 = 30;
            const chordHalf = Math.sqrt(R3 * R3 - d3 * d3);
            const ay3 = c3y - d3;

            const svg = svgWrap(760, 224,
                panelBox(6, 6, 240, 212, "1. Hình chiếu & Đối xứng") +
                `<polygon points="24,148 192,148 228,102 60,102" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.7"/>` +
                `<line x1="126" y1="48" x2="126" y2="125" stroke="#059669" stroke-width="2.2"/>` +
                `<line x1="126" y1="125" x2="126" y2="202" stroke="#dc2626" stroke-width="2.0" stroke-dasharray="4,3"/>` +
                rightAngleMark(126, 125, 1, 0, 0, -1, 9, "#0f172a") +
                dot(126, 48, "#059669", 4.0) + dot(126, 125, "#1e3a8a", 3.8) + dot(126, 202, "#dc2626", 4.0) +
                txt(136, 52, "M", { size: 13.5, italic: true, bold: true, fill: "#059669" }) +
                txt(138, 130, "H", { size: 13.5, italic: true, bold: true, fill: "#1e3a8a" }) +
                txt(136, 206, "M' = 2H − M", { size: 12.5, italic: true, bold: true, fill: "#dc2626" }) +
                txt(46, 140, "(P)", { size: 13, italic: true, fill: "#1d4ed8" }) +

                panelBox(256, 6, 248, 212, "2. Khoảng cách d(M, Δ)") +
                `<line x1="278" y1="164" x2="482" y2="164" stroke="#1d4ed8" stroke-width="2.2"/>` +
                `<line x1="398" y1="64" x2="398" y2="164" stroke="#059669" stroke-width="2.1" stroke-dasharray="4,3"/>` +
                `<line x1="312" y1="164" x2="398" y2="64" stroke="#64748b" stroke-width="1.5"/>` +
                arrowLine(312, 164, 376, 164, "#dc2626", 2.6, null, false, 9.5) +
                rightAngleMark(398, 164, -1, 0, 0, -1, 9, "#059669") +
                dot(312, 164, "#0f172a", 3.6) + dot(398, 64, "#059669", 4.0) + dot(398, 164, "#1e3a8a", 3.6) +
                txt(306, 182, "M₀", { size: 13, italic: true, anchor: "middle" }) +
                svgVec(346, 185, "u", "", { size: 13, fill: "#dc2626" }) +
                txt(408, 68, "M", { size: 13.5, italic: true, bold: true, fill: "#059669" }) +
                txt(398, 182, "H", { size: 13, italic: true, anchor: "middle" }) +
                txt(408, 118, "d(M, Δ)", { size: 12.5, italic: true, bold: true, fill: "#059669" }) +
                txt(476, 156, "Δ", { size: 13.5, italic: true, bold: true, fill: "#1d4ed8" }) +

                panelBox(514, 6, 240, 212, "3. Mặt cầu (S) & Đường thẳng Δ") +
                `<circle cx="${c3x}" cy="${c3y}" r="${R3}" fill="#eff6ff" fill-opacity="0.5" stroke="#1d4ed8" stroke-width="2"/>` +
                draw3DCircle(c3x, c3y, R3, R3 * 0.25, "#93c5fd", null, 1.25, "4,4") +
                // Phần ngoài cầu nét liền, dây cung AB và bán kính IB, IH bên trong cầu NÉT ĐỨT chuẩn 3D!
                `<line x1="538" y1="${ay3}" x2="${r2(c3x - chordHalf)}" y2="${ay3}" stroke="#dc2626" stroke-width="2"/>` +
                `<line x1="${r2(c3x - chordHalf)}" y1="${ay3}" x2="${r2(c3x + chordHalf)}" y2="${ay3}" stroke="#dc2626" stroke-width="2" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(c3x + chordHalf)}" y1="${ay3}" x2="728" y2="${ay3}" stroke="#dc2626" stroke-width="2"/>` +
                `<line x1="${c3x}" y1="${c3y}" x2="${c3x}" y2="${ay3}" stroke="#059669" stroke-width="1.8" stroke-dasharray="4,3"/>` +
                `<line x1="${c3x}" y1="${c3y}" x2="${r2(c3x + chordHalf)}" y2="${ay3}" stroke="#1d4ed8" stroke-width="1.8" stroke-dasharray="4,3"/>` +
                rightAngleMark(c3x, ay3, 1, 0, 0, 1, 8, "#0f172a") +
                dot(c3x, c3y, "#1e3a8a", 3.6) + dot(c3x, ay3, "#059669", 3.4) +
                dot(c3x - chordHalf, ay3, "#dc2626", 3.8) + dot(c3x + chordHalf, ay3, "#dc2626", 3.8) +
                txt(c3x - 8, c3y + 16, "I", { size: 13.5, italic: true, bold: true, fill: "#1e3a8a" }) +
                txt(c3x - chordHalf - 6, ay3 - 8, "A", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "end" }) +
                txt(c3x + chordHalf + 6, ay3 - 8, "B", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(c3x - 12, (c3y + ay3) / 2 + 4, "d", { size: 12.5, italic: true, bold: true, fill: "#059669" }) +
                txt(c3x + chordHalf * 0.55 + 8, (c3y + ay3) / 2 + 10, "R", { size: 12.5, italic: true, bold: true, fill: "#1d4ed8" })
            );
            return figureWithFormulas(svg, [
                { formula: "$M' = 2H - M$", tone: "blue" },
                { formula: "$d(M,\\Delta) = \\frac{|[\\overrightarrow{M_0M},\\overrightarrow{u}]|}{|\\overrightarrow{u}|}$", tone: "green" },
                { formula: "$AB = 2\\sqrt{R^2 - d^2}$", tone: "red" }
            ], 760);
        },

        // ---------- CHƯƠNG 6: XÁC SUẤT CÓ ĐIỀU KIỆN & BAYES ----------
        T12_C6_B18: function () {
            const svg = svgWrap(500, 204,
                panelBox(6, 6, 488, 192, "Biểu đồ Venn: Xác suất có điều kiện P(A|B)") +
                `<rect x="34" y="34" width="432" height="150" rx="8" fill="#f8fafc" stroke="#64748b" stroke-width="1.4"/>` +
                txt(448, 52, "Ω", { size: 15, italic: true, bold: true, fill: "#475569" }) +
                `<circle cx="195" cy="110" r="62" fill="#3b82f6" fill-opacity="0.22" stroke="#1d4ed8" stroke-width="2.1"/>` +
                `<circle cx="295" cy="110" r="62" fill="#10b981" fill-opacity="0.22" stroke="#059669" stroke-width="2.1"/>` +
                txt(162, 114, "A", { size: 17, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(328, 114, "B", { size: 17, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(245, 114, "A ∩ B", { size: 13.5, italic: true, bold: true, fill: "#7c3aed", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Công thức chính:", formula: "$P(A|B) = \\frac{P(A \\cap B)}{P(B)}$  |  $P(AB) = P(B)\\cdot P(A|B)$", tone: "red" }
            ], 500);
        },

        T12_C6_B19: function () {
            const svg = svgWrap(640, 232,
                panelBox(6, 6, 628, 220, "Sơ đồ cây xác suất: Xác suất toàn phần & Công thức Bayes") +
                `<line x1="58" y1="126" x2="188" y2="74" stroke="#1d4ed8" stroke-width="2.2"/>` +
                `<line x1="58" y1="126" x2="188" y2="178" stroke="#d97706" stroke-width="2.2"/>` +
                `<line x1="214" y1="74" x2="368" y2="48" stroke="#059669" stroke-width="2"/>` +
                `<line x1="214" y1="74" x2="368" y2="100" stroke="#64748b" stroke-width="1.8"/>` +
                `<line x1="214" y1="178" x2="368" y2="152" stroke="#059669" stroke-width="2"/>` +
                `<line x1="214" y1="178" x2="368" y2="204" stroke="#64748b" stroke-width="1.8"/>` +
                dot(58, 126, "#0f172a", 4.5) +
                `<circle cx="201" cy="74" r="14" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.8"/>` +
                txt(201, 79, "A", { size: 13.5, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                `<circle cx="201" cy="178" r="14" fill="#fef3c7" stroke="#d97706" stroke-width="1.8"/>` +
                txt(201, 183, "Ā", { size: 13.5, italic: true, bold: true, fill: "#b45309", anchor: "middle", noHalo: true }) +
                dot(368, 48, "#059669", 4.2) + dot(368, 100, "#64748b", 3.8) +
                dot(368, 152, "#059669", 4.2) + dot(368, 204, "#64748b", 3.8) +
                txt(116, 90, "P(A)", { size: 12.5, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(116, 168, "P(Ā)", { size: 12.5, italic: true, bold: true, fill: "#b45309", anchor: "middle" }) +
                txt(292, 51, "P(B|A)", { size: 12, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(292, 102, "P(B̄|A)", { size: 12, italic: true, fill: "#475569", anchor: "middle" }) +
                txt(292, 155, "P(B|Ā)", { size: 12, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(292, 206, "P(B̄|Ā)", { size: 12, italic: true, fill: "#475569", anchor: "middle" }) +
                txt(382, 52, "B ⇒ P(AB) = P(A)·P(B|A)", { size: 12.5, italic: true, bold: true, fill: "#047857" }) +
                txt(382, 104, "B̄ ⇒ P(AB̄) = P(A)·P(B̄|A)", { size: 12, italic: true, fill: "#475569" }) +
                txt(382, 156, "B ⇒ P(ĀB) = P(Ā)·P(B|Ā)", { size: 12.5, italic: true, bold: true, fill: "#047857" }) +
                txt(382, 208, "B̄ ⇒ P(ĀB̄) = P(Ā)·P(B̄|Ā)", { size: 12, italic: true, fill: "#475569" })
            );
            return figureWithFormulas(svg, [
                { label: "Toàn phần:", formula: "$P(B) = P(A)\\cdot P(B|A) + P(\\overline{A})\\cdot P(B|\\overline{A})$", tone: "green" },
                { label: "Công thức Bayes:", formula: "$P(A|B) = \\frac{P(A)\\cdot P(B|A)}{P(B)}$", tone: "red" }
            ], 640);
        },

        T12_C6_BT: function () {
            const svg = svgWrap(730, 224,
                panelBox(6, 6, 356, 212, "1. Quy trình 3 bước giải toán Bayes") +
                `<rect x="28" y="50" width="136" height="44" rx="7" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.5"/>` +
                txt(96, 69, "Nguyên nhân", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(96, 86, "A và Ā (hệ đầy đủ)", { size: 11.5, italic: true, anchor: "middle", noHalo: true }) +
                arrowLine(164, 72, 208, 72, "#1d4ed8", 2.2) +
                `<rect x="208" y="50" width="134" height="44" rx="7" fill="#d1fae5" stroke="#059669" stroke-width="1.5"/>` +
                txt(275, 69, "Kết quả quan sát", { size: 12, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                txt(275, 86, "Biến cố B (P(B))", { size: 11.5, italic: true, anchor: "middle", noHalo: true }) +
                `<path d="M 275 98 C 275 154, 96 154, 96 102" fill="none" stroke="#dc2626" stroke-width="2.1" stroke-dasharray="5,3"/>` +
                arrowHead(96, 118, 96, 98, "#dc2626", 9) +
                txt(186, 166, "Suy ngược nguyên nhân bằng Bayes: P(A|B)", { size: 12.2, bold: true, fill: "#dc2626", anchor: "middle" }) +

                panelBox(374, 6, 350, 212, "2. Bảng chéo 2 × 2 giải nhanh bài toán thực tế") +
                `<rect x="404" y="48" width="290" height="142" fill="#ffffff" stroke="#1e3a8a" stroke-width="1.5"/>` +
                `<rect x="404" y="48" width="290" height="34" fill="#eff6ff"/>` +
                `<line x1="404" y1="82" x2="694" y2="82" stroke="#94a3b8"/>` +
                `<line x1="404" y1="118" x2="694" y2="118" stroke="#94a3b8"/>` +
                `<line x1="404" y1="154" x2="694" y2="154" stroke="#94a3b8"/>` +
                `<line x1="490" y1="48" x2="490" y2="190" stroke="#94a3b8"/>` +
                `<line x1="592" y1="48" x2="592" y2="190" stroke="#94a3b8"/>` +
                txt(447, 69, "Biến cố", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(541, 69, "B (dương tính)", { size: 12, bold: true, fill: "#059669", anchor: "middle", noHalo: true }) +
                txt(643, 69, "B̄ (âm tính)", { size: 12, bold: true, fill: "#475569", anchor: "middle", noHalo: true }) +
                txt(447, 104, "A", { size: 12.5, italic: true, bold: true, anchor: "middle", noHalo: true }) +
                txt(541, 104, "P(A ∩ B)", { size: 12, italic: true, fill: "#059669", anchor: "middle", noHalo: true }) +
                txt(643, 104, "P(A ∩ B̄)", { size: 12, italic: true, anchor: "middle", noHalo: true }) +
                txt(447, 140, "Ā", { size: 12.5, italic: true, bold: true, anchor: "middle", noHalo: true }) +
                txt(541, 140, "P(Ā ∩ B)", { size: 12, italic: true, fill: "#059669", anchor: "middle", noHalo: true }) +
                txt(643, 140, "P(Ā ∩ B̄)", { size: 12, italic: true, anchor: "middle", noHalo: true }) +
                txt(447, 176, "Tổng", { size: 12, bold: true, anchor: "middle", noHalo: true }) +
                txt(541, 176, "P(B)", { size: 12.5, italic: true, bold: true, fill: "#dc2626", anchor: "middle", noHalo: true }) +
                txt(643, 176, "P(B̄)", { size: 12.5, italic: true, bold: true, anchor: "middle", noHalo: true })
            );
            return figureWithFormulas(svg, [
                { label: "Công thức Bayes:", formula: "$P(A|B) = \\frac{P(A)\\cdot P(B|A)}{P(A)\\cdot P(B|A) + P(\\overline{A})\\cdot P(B|\\overline{A})}$", tone: "red" }
            ], 730);
        }
    };

    // =========================================================================
    // HÌNH MINH HỌA THỰC TẾ CHO MỤC "II. MÔ HÌNH TOÁN THỰC TẾ" (CHƯƠNG 1 → 6)
    // =========================================================================
    const PRACTICAL_MODELS = {
        T12_C1: [
            function () {
                const box = makeCoordBox(34, 16, 176, 106, 0, 5, 0, 4, { xLabel: "x", yLabel: "P(x)" });
                const f = (x) => -0.45 * (x - 2.6) * (x - 2.6) + 3.2;
                return svgWrap(230, 140, box.axesSvg + plotFnPath(f, 0.2, 4.8, 60, box, "#059669", 2.3) +
                    `<line x1="${r2(box.toX(2.6))}" y1="${r2(box.toY(3.2))}" x2="${r2(box.toX(2.6))}" y2="${r2(box.oy)}" stroke="#dc2626" stroke-dasharray="3,2"/>` +
                    dot(box.toX(2.6), box.toY(3.2), "#dc2626", 3.6) + txt(box.toX(2.6) + 6, box.toY(3.2) - 4, "Pmax", { size: 11, bold: true, fill: "#dc2626" }), box.clipDef);
            },
            function () {
                const box = makeCoordBox(34, 16, 176, 106, 0, 5, 0, 4, { xLabel: "t", yLabel: "v(t)" });
                const f = (t) => 2.6 * (1 - Math.exp(-0.8 * t)) + 0.3;
                return svgWrap(230, 140, box.axesSvg +
                    `<line x1="${r2(box.bx)}" y1="${r2(box.toY(2.9))}" x2="${r2(box.bx + box.bw)}" y2="${r2(box.toY(2.9))}" stroke="#dc2626" stroke-dasharray="4,3"/>` +
                    plotFnPath(f, 0, 4.9, 60, box, "#1d4ed8", 2.3) + txt(box.toX(3.2), box.toY(3.15), "Bão hòa", { size: 10.5, bold: true, fill: "#dc2626" }), box.clipDef);
            },
            function () {
                return svgWrap(230, 140,
                    `<polygon points="48,74 148,74 188,46 88,46" fill="#dbeafe" stroke="#1e3a8a" stroke-width="1.4"/>` +
                    `<polygon points="48,74 148,74 148,118 48,118" fill="#eff6ff" stroke="#1e3a8a" stroke-width="1.4"/>` +
                    `<polygon points="148,74 188,46 188,90 148,118" fill="#bfdbfe" stroke="#1e3a8a" stroke-width="1.4"/>` +
                    `<line x1="88" y1="46" x2="88" y2="90" stroke="#64748b" stroke-dasharray="3,2"/>` +
                    `<line x1="48" y1="118" x2="88" y2="90" stroke="#64748b" stroke-dasharray="3,2"/>` +
                    `<line x1="188" y1="90" x2="88" y2="90" stroke="#64748b" stroke-dasharray="3,2"/>` +
                    txt(98, 134, "x", { size: 13, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                    txt(196, 72, "h", { size: 13, italic: true, bold: true, fill: "#dc2626" }));
            }
        ],
        // CHƯƠNG 2 — Đủ 3 hình thực tế sinh động có mũi tên vectơ (sửa Hình 2!)
        T12_C2: [
            function () {
                const S = [115, 22], P1 = [62, 92], P2 = [115, 108], P3 = [168, 92];
                return svgWrap(230, 148,
                    `<line x1="58" y1="22" x2="172" y2="22" stroke="#334155" stroke-width="3"/>` +
                    `<ellipse cx="115" cy="96" rx="54" ry="13" fill="#fef3c7" stroke="#d97706" stroke-width="1.6"/>` +
                    `<line x1="${S[0]}" y1="${S[1]}" x2="${P1[0]}" y2="${P1[1]}" stroke="#64748b" stroke-width="1.3"/>` +
                    `<line x1="${S[0]}" y1="${S[1]}" x2="${P2[0]}" y2="${P2[1]}" stroke="#64748b" stroke-width="1.3"/>` +
                    `<line x1="${S[0]}" y1="${S[1]}" x2="${P3[0]}" y2="${P3[1]}" stroke="#64748b" stroke-width="1.3"/>` +
                    arrowLine(P1[0], P1[1], P1[0] + (S[0] - P1[0]) * 0.52, P1[1] + (S[1] - P1[1]) * 0.52, "#dc2626", 2.2, null, false, 8) +
                    arrowLine(P2[0], P2[1], P2[0], P2[1] - 42, "#dc2626", 2.2, null, false, 8) +
                    arrowLine(P3[0], P3[1], P3[0] + (S[0] - P3[0]) * 0.52, P3[1] + (S[1] - P3[1]) * 0.52, "#dc2626", 2.2, null, false, 8) +
                    arrowLine(115, 102, 115, 142, "#059669", 2.4, null, false, 8.5) +
                    dot(S[0], S[1], "#0f172a", 3) +
                    svgVec(70, 68, "T", "1", { size: 11.5, fill: "#dc2626" }) +
                    svgVec(127, 74, "T", "2", { size: 11.5, fill: "#dc2626" }) +
                    svgVec(160, 68, "T", "3", { size: 11.5, fill: "#dc2626" }) +
                    svgVec(130, 136, "P", "", { size: 12, fill: "#059669" }));
            },
            function () {
                const O = [56, 106];
                const pr = (x, y, z) => [O[0] - 18 * x + 32 * y, O[1] + 14 * x - 30 * z];
                const A = pr(0.9, 0.8, 0.8), A0 = pr(0.9, 0.8, 0);
                const B = pr(0.3, 4.2, 2.5), B0 = pr(0.3, 4.2, 0);
                return svgWrap(230, 148,
                    arrowLine(O[0], O[1], pr(2.2, 0, 0)[0], pr(2.2, 0, 0)[1], "#334155", 1.3, null, false, 7) +
                    arrowLine(O[0], O[1], pr(0, 5.1, 0)[0], pr(0, 5.1, 0)[1], "#334155", 1.3, null, false, 7) +
                    arrowLine(O[0], O[1], pr(0, 0, 3.0)[0], pr(0, 0, 3.0)[1], "#334155", 1.3, null, false, 7) +
                    `<line x1="${r2(A[0])}" y1="${r2(A[1])}" x2="${r2(A0[0])}" y2="${r2(A0[1])}" stroke="#94a3b8" stroke-dasharray="3,2"/>` +
                    `<line x1="${r2(B[0])}" y1="${r2(B[1])}" x2="${r2(B0[0])}" y2="${r2(B0[1])}" stroke="#94a3b8" stroke-dasharray="3,2"/>` +
                    arrowLine(A[0], A[1], B[0], B[1], "#1d4ed8", 2.3, null, false, 8.5) +
                    // Mini icon Flycam tại A
                    `<rect x="${r2(A[0] - 9)}" y="${r2(A[1] - 18)}" width="18" height="7" rx="3" fill="#0ea5e9" stroke="#1e3a8a" stroke-width="1"/>` +
                    `<line x1="${r2(A[0] - 14)}" y1="${r2(A[1] - 19)}" x2="${r2(A[0] - 4)}" y2="${r2(A[1] - 19)}" stroke="#0f172a" stroke-width="1.3"/>` +
                    `<line x1="${r2(A[0] + 4)}" y1="${r2(A[1] - 19)}" x2="${r2(A[0] + 14)}" y2="${r2(A[1] - 19)}" stroke="#0f172a" stroke-width="1.3"/>` +
                    dot(A[0], A[1], "#1d4ed8", 3.5) + dot(B[0], B[1], "#dc2626", 3.5) +
                    txt(A[0] - 12, A[1] + 5, "A", { size: 12, italic: true, bold: true, fill: "#1d4ed8" }) +
                    txt(B[0] + 6, B[1] - 4, "B", { size: 12, italic: true, bold: true, fill: "#dc2626" }) +
                    svgVec((A[0] + B[0]) / 2 + 8, (A[1] + B[1]) / 2 + 12, "v", "", { size: 12, fill: "#1d4ed8" }) +
                    txt(pr(2.2, 0, 0)[0] - 8, pr(2.2, 0, 0)[1] + 8, "x", { size: 11.5, italic: true }) +
                    txt(pr(0, 5.1, 0)[0] + 4, pr(0, 5.1, 0)[1] + 4, "y", { size: 11.5, italic: true }) +
                    txt(pr(0, 0, 3.0)[0] + 7, pr(0, 0, 3.0)[1] + 4, "z", { size: 11.5, italic: true }));
            },
            function () {
                // Mô hình nhà/sân gắn trục Oxyz & góc nâng α giữa tia quan sát AB và phương ngang u_ngang
                const O = [54, 114];
                return svgWrap(230, 148,
                    `<polygon points="54,114 172,114 202,88 84,88" fill="#ecfdf5" stroke="#059669" stroke-width="1.2"/>` +
                    `<polygon points="154,104 190,104 190,56 154,56" fill="#dbeafe" stroke="#1e3a8a" stroke-width="1.3"/>` +
                    `<polygon points="148,56 172,34 196,56" fill="#fca5a5" stroke="#b91c1c" stroke-width="1.3"/>` +
                    arrowLine(O[0], O[1], 24, 136, "#334155", 1.3, null, false, 7) +
                    arrowLine(O[0], O[1], 216, 114, "#334155", 1.3, null, false, 7) +
                    arrowLine(O[0], O[1], 54, 18, "#334155", 1.3, null, false, 7) +
                    // Tia quan sát AB & vectơ phương ngang u_ngang
                    arrowLine(74, 104, 172, 34, "#dc2626", 2.1, null, false, 8) +
                    arrowLine(74, 104, 148, 104, "#059669", 2.0, "4,3", false, 8) +
                    `<path d="M 106 104 A 32 32 0 0 0 99 86" fill="none" stroke="#d97706" stroke-width="1.7"/>` +
                    dot(74, 104, "#1d4ed8", 3.3) + dot(172, 34, "#dc2626", 3.3) +
                    txt(66, 102, "A", { size: 11.5, italic: true, bold: true, fill: "#1d4ed8" }) +
                    txt(176, 30, "B", { size: 11.5, italic: true, bold: true, fill: "#dc2626" }) +
                    txt(112, 95, "α", { size: 12.5, italic: true, bold: true, fill: "#b45309" }) +
                    svgVec(118, 126, "u", "ngang", { size: 11, fill: "#059669" }) +
                    txt(16, 142, "x", { size: 11, italic: true }) +
                    txt(218, 118, "y", { size: 11, italic: true }) +
                    txt(60, 22, "z", { size: 11, italic: true }));
            }
        ],
        T12_C3: [
            function () {
                return svgWrap(230, 134,
                    arrowLine(18, 108, 212, 108, "#0f172a", 1.3, null, false, 7) +
                    `<rect x="78" y="34" width="66" height="22" fill="#d1fae5" stroke="#059669" stroke-width="1.6"/>` +
                    `<line x1="111" y1="34" x2="111" y2="56" stroke="#047857" stroke-width="2"/>` +
                    `<line x1="56" y1="45" x2="78" y2="45" stroke="#059669" stroke-width="1.5"/>` +
                    `<line x1="144" y1="45" x2="168" y2="45" stroke="#059669" stroke-width="1.5"/>` +
                    `<rect x="46" y="70" width="132" height="22" fill="#fee2e2" stroke="#dc2626" stroke-width="1.6"/>` +
                    `<line x1="111" y1="70" x2="111" y2="92" stroke="#b91c1c" stroke-width="2"/>` +
                    `<line x1="26" y1="81" x2="46" y2="81" stroke="#dc2626" stroke-width="1.5"/>` +
                    `<line x1="178" y1="81" x2="202" y2="81" stroke="#dc2626" stroke-width="1.5"/>` +
                    txt(115, 24, "Lớp A ổn định hơn (s₁ < s₂)", { size: 11, bold: true, fill: "#059669", anchor: "middle" }));
            },
            function () {
                return svgWrap(230, 134,
                    arrowLine(18, 86, 212, 86, "#0f172a", 1.3, null, false, 7) +
                    `<rect x="66" y="42" width="94" height="32" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.7"/>` +
                    `<line x1="112" y1="42" x2="112" y2="74" stroke="#dc2626" stroke-width="2"/>` +
                    dot(32, 58, "#dc2626", 4.2) + dot(196, 58, "#dc2626", 4.2) +
                    txt(32, 46, "Ngoại lệ", { size: 10, bold: true, fill: "#dc2626", anchor: "middle" }) +
                    txt(196, 46, "Ngoại lệ", { size: 10, bold: true, fill: "#dc2626", anchor: "middle" }) +
                    txt(66, 104, "L", { size: 11.5, italic: true, anchor: "middle" }) +
                    txt(160, 104, "U", { size: 11.5, italic: true, anchor: "middle" }));
            },
            function () {
                return svgWrap(230, 134,
                    `<rect x="44" y="14" width="142" height="106" rx="10" fill="#1e293b" stroke="#0f172a" stroke-width="1.6"/>` +
                    `<rect x="56" y="24" width="118" height="34" rx="4" fill="#d1fae5" stroke="#059669" stroke-width="1"/>` +
                    txt(115, 45, "x̄  |  σ²x  |  σx", { size: 12, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                    txt(115, 80, "CASIO fx-580 / 880", { size: 11, bold: true, fill: "#93c5fd", anchor: "middle", noHalo: true }) +
                    txt(115, 102, "Chọn σx (không chọn sx)", { size: 10, fill: "#fef08a", anchor: "middle", noHalo: true }));
            }
        ],
        T12_C4: [
            function () {
                const box = makeCoordBox(30, 16, 178, 102, 0, 5, 0, 4, { xLabel: "t", yLabel: "v(t)" });
                const f = (t) => 1.1 + 1.8 * Math.sin(0.65 * t) + 0.15 * t;
                return svgWrap(230, 138, box.axesSvg + plotAreaPath(f, () => 0, 0.8, 4.0, 50, box, "#3b82f6", 0.25) +
                    plotFnPath(f, 0.2, 4.7, 60, box, "#1d4ed8", 2.2) +
                    txt(box.toX(2.4), box.toY(1.1), "s = ∫v(t)dt", { size: 11, bold: true, fill: "#1e3a8a", anchor: "middle" }), box.clipDef);
            },
            function () {
                const box = makeCoordBox(30, 16, 178, 102, 0, 5, 0, 4, { xLabel: "t", yLabel: "r(t)" });
                const f = (t) => 2.8 - 0.35 * t;
                return svgWrap(230, 138, box.axesSvg + plotAreaPath(f, () => 0, 0.6, 4.0, 40, box, "#10b981", 0.25) +
                    plotFnPath(f, 0.2, 4.6, 40, box, "#059669", 2.2) +
                    txt(box.toX(2.2), box.toY(1.0), "ΔV", { size: 13, bold: true, fill: "#065f46", anchor: "middle" }), box.clipDef);
            },
            function () {
                const box = makeCoordBox(30, 16, 178, 102, -2.5, 2.5, 0, 3.6, { xLabel: "x", yLabel: "y" });
                const f = (x) => 3.0 - 0.65 * x * x;
                return svgWrap(230, 138, box.axesSvg + plotAreaPath(f, () => 0, -2.14, 2.14, 60, box, "#f59e0b", 0.26) +
                    plotFnPath(f, -2.2, 2.2, 60, box, "#b45309", 2.3) +
                    txt(box.toX(0), box.toY(1.2), "Cổng Parabol", { size: 10.5, bold: true, fill: "#92400e", anchor: "middle" }), box.clipDef);
            }
        ],
        T12_C6: [
            function () {
                return svgWrap(230, 136,
                    `<line x1="24" y1="68" x2="90" y2="36" stroke="#dc2626" stroke-width="2"/>` +
                    `<line x1="24" y1="68" x2="90" y2="100" stroke="#059669" stroke-width="2"/>` +
                    `<line x1="90" y1="36" x2="174" y2="22" stroke="#dc2626" stroke-width="1.8"/>` +
                    `<line x1="90" y1="36" x2="174" y2="50" stroke="#64748b" stroke-width="1.4"/>` +
                    `<line x1="90" y1="100" x2="174" y2="86" stroke="#d97706" stroke-width="1.8"/>` +
                    `<line x1="90" y1="100" x2="174" y2="114" stroke="#059669" stroke-width="1.6"/>` +
                    dot(24, 68, "#0f172a", 3.5) + dot(90, 36, "#dc2626", 3.5) + dot(90, 100, "#059669", 3.5) +
                    txt(78, 30, "Bệnh (A)", { size: 10.5, bold: true, fill: "#dc2626", anchor: "end" }) +
                    txt(78, 114, "Khỏe (Ā)", { size: 10.5, bold: true, fill: "#059669", anchor: "end" }) +
                    txt(178, 25, "Dương (+)", { size: 10, bold: true, fill: "#dc2626" }) +
                    txt(178, 90, "Dương giả", { size: 10, bold: true, fill: "#d97706" }));
            },
            function () {
                return svgWrap(230, 136,
                    `<rect x="16" y="22" width="66" height="36" rx="6" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.4"/>` +
                    txt(49, 44, "Máy 1 (A₁)", { size: 10.5, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                    `<rect x="16" y="76" width="66" height="36" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="1.4"/>` +
                    txt(49, 98, "Máy 2 (A₂)", { size: 10.5, bold: true, fill: "#b45309", anchor: "middle", noHalo: true }) +
                    arrowLine(82, 40, 136, 62, "#1d4ed8", 1.8, null, false, 7.5) +
                    arrowLine(82, 94, 136, 74, "#d97706", 1.8, null, false, 7.5) +
                    `<rect x="138" y="48" width="76" height="40" rx="6" fill="#fee2e2" stroke="#dc2626" stroke-width="1.6"/>` +
                    txt(176, 66, "Phế phẩm", { size: 10.5, bold: true, fill: "#b91c1c", anchor: "middle", noHalo: true }) +
                    txt(176, 81, "P(B) → Bayes", { size: 9.8, italic: true, fill: "#991b1b", anchor: "middle", noHalo: true }));
            },
            function () {
                return svgWrap(230, 136,
                    `<circle cx="48" cy="68" r="24" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.6"/>` +
                    txt(48, 72, "Hộp", { size: 11.5, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                    arrowLine(72, 58, 126, 36, "#1d4ed8", 1.8, null, false, 7.5) +
                    arrowLine(72, 78, 126, 100, "#059669", 1.8, null, false, 7.5) +
                    txt(132, 40, "Bước 1 → Bước 2", { size: 10.5, bold: true, fill: "#1d4ed8" }) +
                    txt(132, 104, "Nhân dọc nhánh", { size: 10.5, bold: true, fill: "#059669" }));
            }
        ],
        T12_C5: [
            function () {
                const cx = 115, cy = 74, R = 48;
                return svgWrap(230, 144,
                    `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#dbeafe" fill-opacity="0.55" stroke="#1d4ed8" stroke-width="1.8"/>` +
                    draw3DCircle(cx, cy, R, 14, "#60a5fa", null, 1.2, "4,3") +
                    arrowLine(32, 102, 204, 42, "#dc2626", 1.9, null, false, 8) +
                    `<line x1="${cx}" y1="${cy}" x2="115" y2="74" stroke="#059669"/>` +
                    dot(cx, cy, "#1e3a8a", 3.5) + txt(cx - 10, cy - 6, "I", { size: 12.5, italic: true, bold: true, fill: "#1e3a8a" }) +
                    txt(168, 36, "Vùng phủ sóng R", { size: 10.5, bold: true, fill: "#1d4ed8", anchor: "middle" }));
            },
            function () {
                return svgWrap(230, 144,
                    `<polygon points="28,118 196,118 214,96 46,96" fill="#ecfdf5" stroke="#059669" stroke-width="1.4"/>` +
                    `<polygon points="46,96 214,96 184,38 16,38" fill="#fef3c7" fill-opacity="0.7" stroke="#d97706" stroke-width="1.5"/>` +
                    arrowLine(122, 96, 122, 34, "#1d4ed8", 2.0, null, false, 8) +
                    arrowLine(122, 96, 166, 56, "#dc2626", 2.0, null, false, 8) +
                    txt(144, 62, "φ", { size: 13, italic: true, bold: true, fill: "#059669" }) +
                    txt(115, 134, "Độ dốc mái nhà (P) & (Oxy)", { size: 10.5, bold: true, fill: "#334155", anchor: "middle" }));
            },
            function () {
                return svgWrap(230, 144,
                    `<polygon points="24,116 196,116 214,82 42,82" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.3"/>` +
                    arrowLine(48, 102, 186, 94, "#059669", 2.0, null, false, 8) +
                    arrowLine(56, 36, 188, 62, "#dc2626", 2.0, null, false, 8) +
                    `<line x1="122" y1="49" x2="122" y2="98" stroke="#475569" stroke-dasharray="3,2"/>` +
                    txt(130, 76, "d", { size: 12, italic: true, bold: true, fill: "#1e3a8a" }) +
                    txt(115, 134, "Khoảng cách 2 đường bay", { size: 10.5, bold: true, fill: "#334155", anchor: "middle" }));
            }
        ]
    };

    // =========================================================================
    // SƠ ĐỒ TƯ DUY TỔNG QUAN TOÀN CHƯƠNG — LAI SVG + HTML MATHTYPE 100% CHUẨN!
    // Mọi công thức phân số, vectơ, căn, tích phân đều hiển thị đúng MathType
    // & công thức chính được tô đậm + màu nổi bật!
    // =========================================================================
    function renderHybridMindmap(centerTitle, centerSub, branches) {
        const cols = branches.length === 3 ? 3 : 2;
        const connSvg = cols === 2
            ? `<svg viewBox="0 0 700 28" width="100%" style="max-width:700px;height:28px;display:block;margin:0 auto;">
                <path d="M 350 0 C 350 14, 175 10, 175 28" fill="none" stroke="#2563eb" stroke-width="2.2"/>
                <path d="M 350 0 C 350 14, 525 10, 525 28" fill="none" stroke="#059669" stroke-width="2.2"/>
              </svg>`
            : `<svg viewBox="0 0 720 28" width="100%" style="max-width:720px;height:28px;display:block;margin:0 auto;">
                <path d="M 360 0 C 360 14, 120 10, 120 28" fill="none" stroke="#2563eb" stroke-width="2.2"/>
                <line x1="360" y1="0" x2="360" y2="28" stroke="#059669" stroke-width="2.2"/>
                <path d="M 360 0 C 360 14, 600 10, 600 28" fill="none" stroke="#d97706" stroke-width="2.2"/>
              </svg>`;

        const cardsHtml = branches.map(br => {
            const lis = br.items.map(it => {
                const isKey = Boolean(it.key);
                const textHtml = fmtMT(typeof it === "string" ? it : it.text);
                if (isKey) {
                    return `<li style="margin-bottom:6px;background:${br.keyBg || '#fef2f2'};border-left:3px solid ${br.keyCol || '#b91c1c'};padding:3px 7px;border-radius:4px;font-weight:700;color:${br.keyCol || '#b91c1c'};">${textHtml}</li>`;
                }
                return `<li style="margin-bottom:5px;color:#0f172a;">${textHtml}</li>`;
            }).join("");
            return `<div style="background:#fff;border:1.6px solid ${br.color};border-radius:10px;overflow:hidden;box-shadow:0 2px 6px rgba(15,23,42,0.05);">
                <div style="background:${br.bg};border-bottom:1px solid ${br.color};padding:7px 12px;font-weight:700;color:${br.color};font-size:11.5pt;">${escAmp(br.title)}</div>
                <ul style="margin:0;padding:8px 12px 9px 24px;font-size:11.2pt;line-height:1.62;">${lis}</ul>
            </div>`;
        }).join("");

        return `<div class="ms-mindmap" style="background:#f8fafc;border:1.2px solid #cbd5e1;border-radius:10px;padding:12px;font-family:'Times New Roman',Times,serif;">
            <div style="max-width:460px;margin:0 auto;background:linear-gradient(135deg,#1e3a8a,#1d4ed8);color:#fff;border-radius:12px;padding:9px 16px;text-align:center;box-shadow:0 3px 8px rgba(30,58,138,0.22);">
                <div style="font-size:12.5pt;font-weight:700;letter-spacing:0.2px;">${escAmp(centerTitle)}</div>
                <div style="font-size:10.5pt;color:#dbeafe;margin-top:2px;">${escAmp(centerSub)}</div>
            </div>
            ${connSvg}
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(${cols === 3 ? '220px' : '310px'},1fr));gap:10px;">
                ${cardsHtml}
            </div>
        </div>`;
    }

    const CHAPTER_MAPS = {
        T12_C1_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY CHƯƠNG 1: ỨNG DỤNG ĐẠO HÀM",
                "Khảo sát – Vẽ đủ 3 họ đồ thị SGK KNTT & Tối ưu thực tiễn",
                [
                    {
                        title: "1. Đơn điệu & Cực trị (Bài 1)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { key: true, text: "Đồng biến: $f'(x) \\ge 0$ | Nghịch biến: $f'(x) \\le 0$" },
                            { text: "Cực đại: $f'(x)$ đổi dấu $(+ \\to -)$ | Cực tiểu: $(- \\to +)$" },
                            { text: "Hàm bậc ba có 2 cực trị $\\Leftrightarrow b^2 - 3ac > 0$" }
                        ]
                    },
                    {
                        title: "2. GTLN – GTNN & Tiệm cận (Bài 2, 3)", color: "#059669", bg: "#ecfdf5", keyCol: "#065f46", keyBg: "#ecfdf5",
                        items: [
                            { key: true, text: "Đoạn $[a; b]$: so sánh $f(a), f(b), f(x_i)$ với $f'(x_i) = 0$" },
                            { text: "TCN: $\\lim_{x\\to\\pm\\infty} f(x) = y_0$ | TCĐ: $\\lim_{x\\to x_0^\\pm} f(x) = \\pm\\infty$" },
                            { text: "TCX: $y = ax + b$ khi $\\lim_{x\\to\\pm\\infty}[f(x)-(ax+b)] = 0$" }
                        ]
                    },
                    {
                        title: "3. Khảo sát đủ 3 họ đồ thị SGK (Bài 4)", color: "#d97706", bg: "#fffbeb", keyCol: "#b45309", keyBg: "#fffbeb",
                        items: [
                            { text: "Bậc ba $y=ax^3+bx^2+cx+d$: tâm uốn $I\\left(-\\frac{b}{3a}; y_I\\right)$" },
                            { key: true, text: "Bậc 1/Bậc 1 $y=\\frac{ax+b}{cx+d}$: TCĐ $x=-\\frac{d}{c}$, TCN $y=\\frac{a}{c}$" },
                            { text: "Bậc 2/Bậc 1 $y=\\frac{ax^2+bx+c}{mx+n}$: có TCĐ + TCX, tâm $I = \\text{TCĐ} \\cap \\text{TCX}$" }
                        ]
                    },
                    {
                        title: "4. Tối ưu thực tiễn & Tương giao (Bài 5)", color: "#7c3aed", bg: "#f5f3ff", keyCol: "#5b21b6", keyBg: "#f5f3ff",
                        items: [
                            { text: "Kinh tế: $P(x) = R(x) - C(x)$ | Chuyển động: $v(t) = s'(t)$" },
                            { key: true, text: "Tiếp tuyến tại $M(x_0; y_0)$: $y = f'(x_0)(x - x_0) + y_0$" },
                            { text: "Tương giao $f(x) = m$ có 3 nghiệm phân biệt $\\Leftrightarrow y_{\\text{CT}} < m < y_{\\text{CĐ}}$" }
                        ]
                    }
                ]
            );
        },

        // SỬA TRIỆT ĐỂ HÌNH 3 (Sơ đồ tư duy Chương 2): 100% MathType chuẩn + ĐỦ hình chiếu lên 3 trục, 3 mặt phẳng tọa độ & đối xứng qua 3 mặt phẳng, 3 trục, gốc O!
        T12_C2_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY CHƯƠNG 2: VECTƠ & HỆ TỌA ĐỘ OXYZ",
                "Đủ phép toán vectơ – Hình chiếu – Điểm đối xứng – Mô hình thực tế Oxyz",
                [
                    {
                        title: "1. Vectơ trong không gian (Bài 6)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { text: "Quy tắc 3 điểm: $\\overrightarrow{AB} + \\overrightarrow{BC} = \\overrightarrow{AC}$ | Hiệu: $\\overrightarrow{OB} - \\overrightarrow{OA} = \\overrightarrow{AB}$" },
                            { key: true, text: "Quy tắc hình hộp: $\\overrightarrow{AB} + \\overrightarrow{AD} + \\overrightarrow{AA'} = \\overrightarrow{AC'}$" },
                            { key: true, text: "Tích vô hướng: $\\overrightarrow{u}\\cdot\\overrightarrow{v} = |\\overrightarrow{u}|\\cdot|\\overrightarrow{v}|\\cdot\\cos(\\overrightarrow{u}, \\overrightarrow{v})$" }
                        ]
                    },
                    {
                        title: "2. Hệ trục Oxyz – Hình chiếu & Đối xứng của M(x₀; y₀; z₀) (Bài 7)", color: "#059669", bg: "#ecfdf5", keyCol: "#065f46", keyBg: "#ecfdf5",
                        items: [
                            { key: true, text: "Tọa độ điểm: $M(x_0; y_0; z_0) \\Leftrightarrow \\overrightarrow{OM} = x_0\\overrightarrow{i} + y_0\\overrightarrow{j} + z_0\\overrightarrow{k}$" },
                            { text: "**Chiếu lên 3 trục:** $Ox: (x_0;0;0)$ | $Oy: (0;y_0;0)$ | $Oz: (0;0;z_0)$" },
                            { text: "**Chiếu lên 3 mặt phẳng:** $(Oxy): (x_0;y_0;0)$ | $(Oyz): (0;y_0;z_0)$ | $(Oxz): (x_0;0;z_0)$" },
                            { text: "**Đối xứng qua 3 mp:** $(Oxy): (x_0;y_0;-z_0)$ | $(Oyz): (-x_0;y_0;z_0)$ | $(Oxz): (x_0;-y_0;z_0)$" },
                            { text: "**Đối xứng qua 3 trục & O:** $Ox: (x_0;-y_0;-z_0)$ | $Oy: (-x_0;y_0;-z_0)$ | $Oz: (-x_0;-y_0;z_0)$ | $O: (-x_0;-y_0;-z_0)$" }
                        ]
                    },
                    {
                        title: "3. Biểu thức tọa độ các phép toán (Bài 8)", color: "#d97706", bg: "#fffbeb", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { text: "$\\overrightarrow{AB} = (x_B-x_A; y_B-y_A; z_B-z_A)$ | $|\\overrightarrow{u}| = \\sqrt{x^2+y^2+z^2}$" },
                            { key: true, text: "Góc 2 vectơ: $\\cos(\\overrightarrow{u},\\overrightarrow{v}) = \\frac{x_1x_2+y_1y_2+z_1z_2}{\\sqrt{x_1^2+y_1^2+z_1^2}\\cdot\\sqrt{x_2^2+y_2^2+z_2^2}}$" },
                            { text: "Vuông góc: $\\overrightarrow{u} \\perp \\overrightarrow{v} \\Leftrightarrow x_1x_2 + y_1y_2 + z_1z_2 = 0$" },
                            { key: true, text: "Trung điểm $I\\left(\\frac{x_A+x_B}{2};\\frac{y_A+y_B}{2};\\frac{z_A+z_B}{2}\\right)$ | Trọng tâm $G = \\frac{A+B+C}{3}$" }
                        ]
                    },
                    {
                        title: "4. Mô hình thực tế Oxyz (Cuối chương II)", color: "#7c3aed", bg: "#f5f3ff", keyCol: "#5b21b6", keyBg: "#f5f3ff",
                        items: [
                            { key: true, text: "Cân bằng lực treo: $\\overrightarrow{T_1}+\\dots+\\overrightarrow{T_n}+\\overrightarrow{P} = \\overrightarrow{0} \\Rightarrow T = \\frac{P}{n\\cos\\alpha}$" },
                            { text: "Flycam thẳng đều: $s = AB$, vận tốc $\\overrightarrow{v} = \\frac{1}{t}\\overrightarrow{AB}$" },
                            { text: "Tích có hướng $[\\overrightarrow{u}, \\overrightarrow{v}]$: $S_{\\Delta ABC} = \\frac{1}{2}|[\\overrightarrow{AB}, \\overrightarrow{AC}]|$" }
                        ]
                    }
                ]
            );
        },

        T12_C3_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY CHƯƠNG 3: MẪU SỐ LIỆU GHÉP NHÓM",
                "4 số đặc trưng đo mức độ phân tán & Quy tắc giá trị ngoại lệ",
                [
                    {
                        title: "1. Khoảng biến thiên R (Bài 9)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#1e3a8a", keyBg: "#eff6ff",
                        items: [
                            { key: true, text: "$R = u_{k+1} - u_1$ (với $n_1 > 0$ và $n_k > 0$)" },
                            { text: "Đo độ rộng toàn mẫu; dễ bị ảnh hưởng bởi giá trị ngoại lệ" }
                        ]
                    },
                    {
                        title: "2. Khoảng tứ phân vị Δ_Q (Bài 9)", color: "#059669", bg: "#ecfdf5", keyCol: "#065f46", keyBg: "#ecfdf5",
                        items: [
                            { key: true, text: "$\\Delta_Q = Q_3 - Q_1$ (đo $50\\%$ dữ liệu trung tâm, chống ngoại lệ)" },
                            { text: "$Q_1 = u_p + \\frac{\\frac{n}{4}-C_{p-1}}{n_p}(u_{p+1}-u_p)$ | $Q_3 = u_q + \\frac{\\frac{3n}{4}-C_{q-1}}{n_q}(u_{q+1}-u_q)$" }
                        ]
                    },
                    {
                        title: "3. Quy tắc giá trị ngoại lệ (Bài 9)", color: "#d97706", bg: "#fffbeb", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { key: true, text: "Ngoại lệ khi $x > Q_3 + 1{,}5\\Delta_Q$ hoặc $x < Q_1 - 1{,}5\\Delta_Q$" },
                            { text: "Dùng phát hiện điểm bất thường trong thống kê thực tế" }
                        ]
                    },
                    {
                        title: "4. Phương sai s² & Độ lệch chuẩn s (Bài 10)", color: "#7c3aed", bg: "#f5f3ff", keyCol: "#5b21b6", keyBg: "#f5f3ff",
                        items: [
                            { text: "Đại diện $c_i = \\frac{u_i+u_{i+1}}{2}$ | Trung bình $\\overline{x} = \\frac{1}{n}\\sum_{i=1}^{k} n_i c_i$" },
                            { key: true, text: "$s^2 = \\frac{1}{n}\\sum_{i=1}^{k} n_i c_i^2 - \\overline{x}^2$  |  $s = \\sqrt{s^2}$ ($s$ càng nhỏ càng ổn định)" }
                        ]
                    }
                ]
            );
        },

        T12_C4_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY CHƯƠNG 4: NGUYÊN HÀM & TÍCH PHÂN",
                "Bảng nguyên hàm – Newton–Leibniz – Ứng dụng Diện tích & Thể tích",
                [
                    {
                        title: "1. Nguyên hàm (Bài 11)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#1e3a8a", keyBg: "#eff6ff",
                        items: [
                            { key: true, text: "$\\int f(x)\\,\\mathrm{d}x = F(x)+C \\Leftrightarrow F'(x) = f(x)$" },
                            { text: "$\\int x^\\alpha\\,\\mathrm{d}x = \\frac{x^{\\alpha+1}}{\\alpha+1}+C$ ($\\alpha\\ne -1$) | $\\int\\frac{1}{x}\\,\\mathrm{d}x = \\ln|x|+C$" },
                            { text: "$\\int e^x\\,\\mathrm{d}x = e^x+C$ | $\\int a^x\\,\\mathrm{d}x = \\frac{a^x}{\\ln a}+C$" },
                            { text: "Mở rộng: $\\int f(ax+b)\\,\\mathrm{d}x = \\frac{1}{a}F(ax+b)+C$" }
                        ]
                    },
                    {
                        title: "2. Tích phân xác định (Bài 12)", color: "#059669", bg: "#ecfdf5", keyCol: "#065f46", keyBg: "#ecfdf5",
                        items: [
                            { key: true, text: "Newton–Leibniz: $\\int_{a}^{b} f(x)\\,\\mathrm{d}x = F(x)\\big|_{a}^{b} = F(b)-F(a)$" },
                            { text: "Đổi cận: $\\int_{b}^{a} = -\\int_{a}^{b}$ | Tách cận: $\\int_{a}^{b} = \\int_{a}^{c} + \\int_{c}^{b}$" },
                            { text: "Đồ thị $f'(x)$: $f(b)-f(a) = S_{\\text{trên}} - S_{\\text{dưới}}$" }
                        ]
                    },
                    {
                        title: "3. Ứng dụng hình học (Bài 13)", color: "#d97706", bg: "#fffbeb", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { key: true, text: "Diện tích hình phẳng: $S = \\int_{a}^{b} |f(x)-g(x)|\\,\\mathrm{d}x$" },
                            { text: "Thể tích thiết diện $S(x)$: $V = \\int_{a}^{b} S(x)\\,\\mathrm{d}x$" },
                            { key: true, text: "Khối tròn xoay $Ox$: $V = \\pi\\int_{a}^{b} [f(x)]^2\\,\\mathrm{d}x$" }
                        ]
                    }
                ]
            );
        },

        T12_C5_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY CHƯƠNG 5: MẶT PHẲNG – ĐƯỜNG THẲNG – MẶT CẦU",
                "Phương trình chuẩn Oxyz – 3 công thức góc – Khoảng cách – Tương giao",
                [
                    {
                        title: "1. Phương trình mặt phẳng (Bài 14)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#1e3a8a", keyBg: "#eff6ff",
                        items: [
                            { text: "$(P): Ax+By+Cz+D = 0$ (VTPT $\\overrightarrow{n} = (A;B;C)$) | Đoạn chắn: $\\frac{x}{a}+\\frac{y}{b}+\\frac{z}{c}=1$" },
                            { key: true, text: "Khoảng cách: $d(M,(P)) = \\frac{|Ax_0+By_0+Cz_0+D|}{\\sqrt{A^2+B^2+C^2}}$" }
                        ]
                    },
                    {
                        title: "2. Phương trình đường thẳng (Bài 15)", color: "#059669", bg: "#ecfdf5", keyCol: "#065f46", keyBg: "#ecfdf5",
                        items: [
                            { key: true, text: "Chính tắc: $\\frac{x-x_0}{a} = \\frac{y-y_0}{b} = \\frac{z-z_0}{c}$ (VTCP $\\overrightarrow{u} = (a;b;c)$)" },
                            { text: "Chéo nhau $\\Leftrightarrow [\\overrightarrow{u_1},\\overrightarrow{u_2}]\\cdot\\overrightarrow{M_1M_2} \\ne 0$ | $d(M,\\Delta) = \\frac{|[\\overrightarrow{M_0M},\\overrightarrow{u}]|}{|\\overrightarrow{u}|}$" }
                        ]
                    },
                    {
                        title: "3. Công thức tính góc (Bài 16)", color: "#d97706", bg: "#fffbeb", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { text: "2 đường thẳng: $\\cos(d_1,d_2) = \\frac{|\\overrightarrow{u_1}\\cdot\\overrightarrow{u_2}|}{|\\overrightarrow{u_1}|\\cdot|\\overrightarrow{u_2}|}$" },
                            { key: true, text: "Đường & Mặt (dùng sin): $\\sin(d,(P)) = \\frac{|\\overrightarrow{u}\\cdot\\overrightarrow{n}|}{|\\overrightarrow{u}|\\cdot|\\overrightarrow{n}|}$" },
                            { text: "2 mặt phẳng: $\\cos((P),(Q)) = \\frac{|\\overrightarrow{n_1}\\cdot\\overrightarrow{n_2}|}{|\\overrightarrow{n_1}|\\cdot|\\overrightarrow{n_2}|}$" }
                        ]
                    },
                    {
                        title: "4. Phương trình mặt cầu (Bài 17)", color: "#7c3aed", bg: "#f5f3ff", keyCol: "#5b21b6", keyBg: "#f5f3ff",
                        items: [
                            { text: "$(x-a)^2+(y-b)^2+(z-c)^2 = R^2$ | $R = \\sqrt{a^2+b^2+c^2-d}$" },
                            { key: true, text: "Giao tuyến mặt phẳng: $R^2 = h^2 + r^2$ | Dây cung: $AB = 2\\sqrt{R^2-d^2}$" }
                        ]
                    }
                ]
            );
        },

        T12_C6_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY CHƯƠNG 6: XÁC SUẤT CÓ ĐIỀU KIỆN",
                "Công thức nhân – Xác suất toàn phần – Công thức Bayes",
                [
                    {
                        title: "1. Xác suất có điều kiện (Bài 18)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#1e3a8a", keyBg: "#eff6ff",
                        items: [
                            { key: true, text: "$P(A|B) = \\frac{P(A \\cap B)}{P(B)}$ (với $P(B) > 0$)" },
                            { text: "Công thức nhân: $P(AB) = P(B)\\cdot P(A|B)$ | Đối: $P(\\overline{A}|B) = 1 - P(A|B)$" }
                        ]
                    },
                    {
                        title: "2. Xác suất toàn phần (Bài 19)", color: "#059669", bg: "#ecfdf5", keyCol: "#065f46", keyBg: "#ecfdf5",
                        items: [
                            { key: true, text: "$P(B) = P(A)\\cdot P(B|A) + P(\\overline{A})\\cdot P(B|\\overline{A})$" },
                            { text: "Tính xuôi từ nguyên nhân $\\to$ kết quả bằng sơ đồ cây" }
                        ]
                    },
                    {
                        title: "3. Công thức Bayes (Bài 19)", color: "#dc2626", bg: "#fef2f2", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { key: true, text: "$P(A|B) = \\frac{P(A)\\cdot P(B|A)}{P(A)\\cdot P(B|A) + P(\\overline{A})\\cdot P(B|\\overline{A})}$" },
                            { text: "Suy ngược: biết kết quả $B \\to$ xác suất nguyên nhân $A$" }
                        ]
                    }
                ]
            );
        }
    };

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
            if (input.svg_preset) { const k1 = resolvePresetKey(input.svg_preset); if (k1) return k1; }
            if (input.lesson_id) { const k2 = resolvePresetKey(input.lesson_id); if (k2) return k2; }
            const title = String(input.lesson_title || "");
            const mBai = title.match(/bài\s*(\d+)\b/i);
            if (mBai) {
                const mapByNum = {
                    1: "T12_C1_B1", 2: "T12_C1_B2", 3: "T12_C1_B3", 4: "T12_C1_B4", 5: "T12_C1_B5",
                    6: "T12_C2_B6", 7: "T12_C2_B7", 8: "T12_C2_B8",
                    9: "T12_C3_B9", 10: "T12_C3_B10",
                    11: "T12_C4_B11", 12: "T12_C4_B12", 13: "T12_C4_B13",
                    14: "T12_C5_B14", 15: "T12_C5_B15", 16: "T12_C5_B16", 17: "T12_C5_B17",
                    18: "T12_C6_B18", 19: "T12_C6_B19"
                };
                if (mapByNum[Number(mBai[1])]) return mapByNum[Number(mBai[1])];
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

    function resolveChapterNum(input) {
        const s = typeof input === "string"
            ? input
            : String((input && (input.chapter_map_preset || input.chapter_id || input.id || input.title)) || "");
        const m = s.match(/(?:T12_C|CHUONG[-_\s]*|CHƯƠNG\s*)(\d)/i);
        return m ? Number(m[1]) : null;
    }

    function renderFromParamSpec(spec) {
        if (!spec || typeof spec !== "object") return "";
        if (String(spec.kind || "").toLowerCase() === "parabola") {
            const a = Number(spec.a || 1), b = Number(spec.b || -2), c = Number(spec.c || -1);
            const xv = -b / (2 * a), yv = a * xv * xv + b * xv + c;
            const box = makeCoordBox(50, 34, 420, 180, xv - 3.2, xv + 3.2, Math.min(-1, yv - 1.5), Math.max(4, yv + 4.5));
            return svgWrap(520, 232,
                panelBox(6, 6, 508, 220, spec.caption || "Đồ thị parabol y = ax² + bx + c") +
                box.axesSvg + plotFnPath((x) => a * x * x + b * x + c, xv - 3.1, xv + 3.1, 100, box, "#1d4ed8", 2.5) +
                `<line x1="${r2(box.toX(xv))}" y1="${r2(box.by)}" x2="${r2(box.toX(xv))}" y2="${r2(box.by + box.bh)}" stroke="#dc2626" stroke-dasharray="4,3"/>` +
                dot(box.toX(xv), box.toY(yv), "#dc2626", 4.2) +
                txt(box.toX(xv) + 8, box.toY(yv) + (a > 0 ? 15 : -8), "I (đỉnh)", { size: 12.5, bold: true, fill: "#dc2626" }),
                box.clipDef
            );
        }
        return "";
    }

    global.MATH_SVG_ENGINE = {
        version: "3.0-mathtype-arrows-full",
        listPresets: function () { return Object.keys(PRESETS); },
        listChapterMaps: function () { return Object.keys(CHAPTER_MAPS); },
        hasPreset: function (input) { return Boolean(resolvePresetKey(input)); },
        hasChapterMap: function (input) {
            const n = resolveChapterNum(input);
            return Boolean(n && CHAPTER_MAPS[`T12_C${n}_MAP`]);
        },
        render: function (input) {
            const key = resolvePresetKey(input);
            if (key && typeof PRESETS[key] === "function") return PRESETS[key]();
            if (input && typeof input === "object" && input.svg_spec) return renderFromParamSpec(input.svg_spec);
            return "";
        },
        renderChapterMap: function (input) {
            const n = resolveChapterNum(input);
            const fn = n ? CHAPTER_MAPS[`T12_C${n}_MAP`] : null;
            return typeof fn === "function" ? fn() : "";
        },
        renderPracticalModel: function (input, modelIdx) {
            const n = resolveChapterNum(input);
            const arr = n ? PRACTICAL_MODELS[`T12_C${n}`] : null;
            if (!Array.isArray(arr) || typeof arr[modelIdx] !== "function") return "";
            return arr[modelIdx]();
        }
    };
})(window);
