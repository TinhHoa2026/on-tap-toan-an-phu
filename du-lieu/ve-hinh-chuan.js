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
        const isWide = Number(w) >= 620;
        const figCls = isWide ? "ms-svg-fig ms-svg-wide" : "ms-svg-fig";
        const wrapCls = isWide ? "ms-svg-wrap ms-svg-wrap-wide" : "ms-svg-wrap";
        const hintHtml = isWide ? `<div class="ms-mobile-pan-hint">↔ Vuốt ngang để xem rõ toàn bộ hình trên điện thoại</div>` : "";
        return `<div class="${wrapCls}">${hintHtml}<svg class="${figCls}" viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" style="max-width:${w}px;height:auto;display:block;margin:4px auto;font-family:'Times New Roman',Times,serif;" xmlns="http://www.w3.org/2000/svg">${defs}${body}</svg></div>`;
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

    // Ước lượng chính xác chiều rộng ký tự Times New Roman (chữ hoa/thường) để mũi tên vectơ & gạch phân số ôm trọn 100%
    function estSvgTextWidth(str, sz) {
        let w = 0;
        const s = String(str || "");
        for (let i = 0; i < s.length; i++) {
            const ch = s[i];
            if (/[MW]/.test(ch)) w += sz * 0.88;
            else if (/[A-ZĐΔΩ]/.test(ch)) w += sz * 0.72;
            else if (/[mw]/.test(ch)) w += sz * 0.76;
            else if (/[ijlI1'.,;:!()\[\]]/.test(ch)) w += sz * 0.36;
            else if (ch === " ") w += sz * 0.28;
            else w += sz * 0.54;
        }
        return w;
    }

    // Vẽ ký hiệu vectơ chuẩn SGK: mũi tên kéo dài BAO TRÙM TRỌN VẸN 1, 2 hay nhiều chữ cái (AB, AC', u, n, ...)
    function svgVec(x, y, base, sub, opts) {
        const o = opts || {};
        const sz = o.size || 13.5;
        const col = o.fill || "#0f172a";
        const bold = o.bold !== false ? ` font-weight="bold"` : "";
        const italic = o.italic ? ` font-style="italic"` : "";
        const cls = o.noHalo ? "ms-txt" : "ms-txt ms-halo";
        const textW = Math.max(sz * 0.72, estSvgTextWidth(base, sz));
        const ay = y - sz * 0.92;
        const x1 = x - textW * 0.5 - 1.2;
        const x2 = x + textW * 0.5 + 1.8;
        let out = `<line x1="${r2(x1)}" y1="${r2(ay)}" x2="${r2(x2 - 2.6)}" y2="${r2(ay)}" stroke="${col}" stroke-width="1.15" stroke-linecap="round"/>`;
        out += `<polygon points="${r2(x2 + 1.2)},${r2(ay)} ${r2(x2 - 3.3)},${r2(ay - 2.3)} ${r2(x2 - 3.3)},${r2(ay + 2.3)}" fill="${col}"/>`;
        out += `<text class="${cls}" x="${r2(x)}" y="${r2(y)}" font-size="${sz}" text-anchor="middle" fill="${col}"${italic}${bold}>${escAmp(base)}</text>`;
        if (sub) {
            out += `<text class="${cls}" x="${r2(x + textW * 0.5 + 1.4)}" y="${r2(y + 3.4)}" font-size="${r2(sz * 0.72)}" text-anchor="start" fill="${col}"${bold}>${escAmp(sub)}</text>`;
        }
        return out;
    }

    // Vẽ độ dài vectơ |u|, |AB| với 2 dấu gạch đứng CAO PHỦ LÊN TRÊN cả mũi tên vectơ (chuẩn MathType)
    function svgAbsVec(x, y, base, sub, opts) {
        const o = opts || {};
        const sz = o.size || 13;
        const col = o.fill || "#0f172a";
        const textW = Math.max(sz * 0.72, estSvgTextWidth(base, sz));
        const subW = sub ? estSvgTextWidth(sub, sz * 0.72) + 1.5 : 0;
        const vecCx = x - subW * 0.5;
        const leftX = vecCx - textW * 0.5 - 3.8;
        const rightX = vecCx + textW * 0.5 + subW + 3.8;
        const topY = y - sz * 1.30 - 2.6;
        const botY = y + (sub ? 5.2 : 3.2);
        return `<line x1="${r2(leftX)}" y1="${r2(topY)}" x2="${r2(leftX)}" y2="${r2(botY)}" stroke="${col}" stroke-width="1.35" stroke-linecap="round"/>` +
               svgVec(vecCx, y, base, sub, o) +
               `<line x1="${r2(rightX)}" y1="${r2(topY)}" x2="${r2(rightX)}" y2="${r2(botY)}" stroke="${col}" stroke-width="1.35" stroke-linecap="round"/>`;
    }

    // Vẽ phân số đứng chuẩn MathType ngay bên trong SVG (y là đường cơ sở của dòng công thức)
    function svgFrac(x, y, num, den, opts) {
        const o = opts || {};
        const sz = o.size || 12;
        const fSz = o.fracSize || r2(sz * 0.88);
        const col = o.fill || "#0f172a";
        const bold = o.bold ? ` font-weight="bold"` : "";
        const numItalic = o.numItalic !== false ? ` font-style="italic"` : "";
        const denItalic = o.denItalic !== false ? ` font-style="italic"` : "";
        const cls = o.noHalo ? "ms-txt" : "ms-txt ms-halo";
        const barW = o.barWidth || Math.max(14, Math.max(estSvgTextWidth(num, fSz), estSvgTextWidth(den, fSz)) + 6);
        const barY = y - sz * 0.34;
        const numY = barY - 3.4;
        const denY = barY + fSz * 0.96;
        return `<text class="${cls}" x="${r2(x)}" y="${r2(numY)}" font-size="${fSz}" text-anchor="middle" fill="${col}"${numItalic}${bold}>${escAmp(num)}</text>` +
               `<line x1="${r2(x - barW / 2)}" y1="${r2(barY)}" x2="${r2(x + barW / 2)}" y2="${r2(barY)}" stroke="${col}" stroke-width="${o.barStroke || 1.15}" stroke-linecap="round"/>` +
               `<text class="${cls}" x="${r2(x)}" y="${r2(denY)}" font-size="${fSz}" text-anchor="middle" fill="${col}"${denItalic}${bold}>${escAmp(den)}</text>`;
    }

    // Vẽ gạch ngang phủ định / trung bình phủ TRỌN VẸN chiều ngang của toàn bộ biểu thức (vd: P(x), x, A)
    function svgOverline(x, y, text, opts) {
        const o = opts || {};
        const sz = o.size || 13;
        const fill = o.fill || "#0f172a";
        const anchor = o.anchor || "middle";
        const italic = o.italic ? ` font-style="italic"` : "";
        const bold = o.bold ? ` font-weight="bold"` : "";
        const cls = o.noHalo ? "ms-txt" : "ms-txt ms-halo";
        const w = o.barWidth || Math.max(10, String(text || "").length * sz * 0.54);
        let x1 = x - w / 2, x2 = x + w / 2;
        if (anchor === "start") { x1 = x; x2 = x + w; }
        else if (anchor === "end") { x1 = x - w; x2 = x; }
        const ly = y - sz * 0.86;
        return `<text class="${cls}" x="${r2(x)}" y="${r2(y)}" font-size="${sz}" text-anchor="${anchor}" fill="${fill}"${italic}${bold}>${escAmp(text)}</text>` +
               `<line x1="${r2(x1)}" y1="${r2(ly)}" x2="${r2(x2)}" y2="${r2(ly)}" stroke="${fill}" stroke-width="${o.barStroke || 1.25}" stroke-linecap="round"/>`;
    }

    // Vẽ căn thức bậc hai chuẩn Toán học: móc căn vector nối liền nét gạch ngang phủ TRỌN biểu thức dưới dấu căn!
    function svgSqrt(x, y, radicand, opts) {
        const o = opts || {};
        const sz = o.size || 13;
        const fill = o.fill || "#0f172a";
        const italic = o.italic !== false ? ` font-style="italic"` : "";
        const bold = o.bold ? ` font-weight="bold"` : "";
        const cls = o.noHalo ? "ms-txt" : "ms-txt ms-halo";
        const radText = String(radicand || "");
        const bodyW = o.bodyWidth || Math.max(16, radText.length * sz * 0.50 + 4);
        const hookW = sz * 0.62;
        const topY = y - sz * 0.92;
        const midY = y - sz * 0.34;
        const botY = y + sz * 0.14;
        const p0x = x, p0y = midY;
        const p1x = x + hookW * 0.25, p1y = midY - sz * 0.08;
        const p2x = x + hookW * 0.56, p2y = botY;
        const p3x = x + hookW, p3y = topY;
        const p4x = x + hookW + bodyW + 3, p4y = topY;
        const sw = o.strokeWidth || 1.35;
        return `<polyline points="${r2(p0x)},${r2(p0y)} ${r2(p1x)},${r2(p1y)} ${r2(p2x)},${r2(p2y)} ${r2(p3x)},${r2(p3y)} ${r2(p4x)},${r2(p4y)}" fill="none" stroke="${fill}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>` +
               `<text class="${cls}" x="${r2(p3x + 2.5)}" y="${r2(y)}" font-size="${sz}" text-anchor="start" fill="${fill}"${italic}${bold}>${escAmp(radText)}</text>`;
    }

    // Vẽ 1 dòng trục số minh họa tập con của ℝ (kèm phần gạch chéo bị loại bỏ & ngoặc tròn/vuông chuẩn SGK)
    function svgIntervalRow(x0, y0, lineW, kind, labelTxt, charTxt) {
        const axX1 = x0 + 186, axX2 = x0 + 186 + lineW;
        const ay = y0;
        let out = txt(x0, ay + 4, labelTxt, { size: 12.2, bold: true, fill: "#1e3a8a", noHalo: true });
        out += txt(x0 + 62, ay + 4, charTxt, { size: 11.4, italic: true, fill: "#334155", noHalo: true });
        // Trục số cơ sở
        out += arrowLine(axX1, ay, axX2, ay, "#475569", 1.25, null, false, 6.5);
        const pA = axX1 + lineW * 0.28;
        const pB = axX1 + lineW * 0.72;
        function hatch(hx1, hx2) {
            let h = "";
            for (let xx = hx1 + 4; xx <= hx2 - 4; xx += 7) {
                h += `<line x1="${r2(xx - 3)}" y1="${r2(ay + 5)}" x2="${r2(xx + 3)}" y2="${r2(ay - 5)}" stroke="#94a3b8" stroke-width="1.05"/>`;
            }
            return h;
        }
        const activeCol = "#1d4ed8";
        if (kind === "open_ab" || kind === "closed_ab" || kind === "half_L" || kind === "half_R") {
            out += hatch(axX1 + 2, pA - 4);
            out += hatch(pB + 4, axX2 - 10);
            out += `<line x1="${r2(pA)}" y1="${r2(ay)}" x2="${r2(pB)}" y2="${r2(ay)}" stroke="${activeCol}" stroke-width="3.0"/>`;
            const brL = (kind === "closed_ab" || kind === "half_L") ? "[" : "(";
            const brR = (kind === "closed_ab" || kind === "half_R") ? "]" : ")";
            out += txt(pA, ay + 4.5, brL, { size: 15, bold: true, fill: activeCol, anchor: "middle", noHalo: true });
            out += txt(pB, ay + 4.5, brR, { size: 15, bold: true, fill: activeCol, anchor: "middle", noHalo: true });
            out += txt(pA, ay + 16, "a", { size: 11.5, italic: true, anchor: "middle", noHalo: true });
            out += txt(pB, ay + 16, "b", { size: 11.5, italic: true, anchor: "middle", noHalo: true });
        } else if (kind === "open_a_inf" || kind === "closed_a_inf") {
            const pM = axX1 + lineW * 0.42;
            out += hatch(axX1 + 2, pM - 4);
            out += `<line x1="${r2(pM)}" y1="${r2(ay)}" x2="${r2(axX2 - 7)}" y2="${r2(ay)}" stroke="${activeCol}" stroke-width="3.0"/>`;
            out += txt(pM, ay + 4.5, kind === "closed_a_inf" ? "[" : "(", { size: 15, bold: true, fill: activeCol, anchor: "middle", noHalo: true });
            out += txt(pM, ay + 16, "a", { size: 11.5, italic: true, anchor: "middle", noHalo: true });
        } else if (kind === "open_inf_b" || kind === "closed_inf_b") {
            const pM = axX1 + lineW * 0.58;
            out += hatch(pM + 4, axX2 - 10);
            out += `<line x1="${r2(axX1 + 2)}" y1="${r2(ay)}" x2="${r2(pM)}" y2="${r2(ay)}" stroke="${activeCol}" stroke-width="3.0"/>`;
            out += txt(pM, ay + 4.5, kind === "closed_inf_b" ? "]" : ")", { size: 15, bold: true, fill: activeCol, anchor: "middle", noHalo: true });
            out += txt(pM, ay + 16, "b", { size: 11.5, italic: true, anchor: "middle", noHalo: true });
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
                return `<div class="ms-fm-line" style="display:block;max-width:100%;overflow-wrap:normal;word-break:keep-all;line-height:1.65;${topPad}">${lineHtml}</div>`;
            }).join("");
            const keyHtml = `<div class="ms-key-fm ms-fm-body" style="color:${fg};font-weight:700;height:auto;min-height:0;overflow:visible;width:100%;overflow-wrap:anywhere;word-break:break-word;">${renderedLines}</div>`;
            const note = it.note ? `<div class="ms-fm-note" style="font-size:10.2pt;color:#475569;margin-top:4px;height:auto;overflow:visible;overflow-wrap:anywhere;word-break:break-word;">${fmtMT(it.note)}</div>` : "";
            return `<div class="ms-fm-cell" style="background:${bg};border:1.2px solid ${bd};border-radius:8px;padding:7px 10px;text-align:center;line-height:1.5;height:auto;min-height:0;min-width:0;max-width:100%;overflow:visible;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;align-items:center;">${lbl}${keyHtml}${note}</div>`;
        }).join("");
        const gridCols = cols === 1 ? "minmax(0,1fr)" : (cols === 2 ? "repeat(2,minmax(0,1fr))" : (cols === 3 ? "repeat(3,minmax(0,1fr))" : "repeat(auto-fit,minmax(210px,1fr))"));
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
        return `<div class="ms-fig-block">${svgHtml}${formulaStrip(keyFormulas, maxW)}</div>`;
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
                txt(636, 156, "cos φ =", { size: 11, italic: true, bold: true, fill: "#1e3a8a", anchor: "end" }) +
                svgFrac(674, 156, "|u₁·u₂|", "|u₁|·|u₂|", { size: 10.5, bold: true, fill: "#1e3a8a", barWidth: 48 })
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


        ,
        // =========================================================================
        // BỘ 34 HÌNH MINH HỌA TOÁN 10 v4.1 (CHƯƠNG 1 → CHƯƠNG 9 & CHUYÊN ĐỀ – KNTT)
        // Kiểm định độc lập 2 vòng: Chuẩn MathType, đủ gạch căn/gạch đầu, khung cân đối!
        // =========================================================================
        T10_C1_B1: function () {
            const svg = svgWrap(740, 212,
                panelBox(6, 6, 354, 200, "1. Bảng chân trị Mệnh đề kéo theo & Tương đương") +
                `<rect x="24" y="38" width="318" height="152" fill="#ffffff" stroke="#1e3a8a" stroke-width="1.4"/>` +
                `<rect x="24" y="38" width="318" height="32" fill="#eff6ff"/>` +
                `<line x1="24" y1="70" x2="342" y2="70" stroke="#94a3b8"/>` +
                `<line x1="24" y1="100" x2="342" y2="100" stroke="#94a3b8"/>` +
                `<line x1="24" y1="130" x2="342" y2="130" stroke="#94a3b8"/>` +
                `<line x1="24" y1="160" x2="342" y2="160" stroke="#94a3b8"/>` +
                `<line x1="94" y1="38" x2="94" y2="190" stroke="#94a3b8"/>` +
                `<line x1="164" y1="38" x2="164" y2="190" stroke="#94a3b8"/>` +
                `<line x1="254" y1="38" x2="254" y2="190" stroke="#94a3b8"/>` +
                txt(59, 59, "P", { size: 13, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(129, 59, "Q", { size: 13, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(209, 59, "P ⇒ Q", { size: 13, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle", noHalo: true }) +
                txt(298, 59, "P ⇔ Q", { size: 13, italic: true, bold: true, fill: "#059669", anchor: "middle", noHalo: true }) +
                txt(59, 90, "Đ", { size: 12.5, bold: true, anchor: "middle", noHalo: true }) +
                txt(129, 90, "Đ", { size: 12.5, bold: true, anchor: "middle", noHalo: true }) +
                txt(209, 90, "Đ", { size: 12.5, bold: true, fill: "#059669", anchor: "middle", noHalo: true }) +
                txt(298, 90, "Đ", { size: 12.5, bold: true, fill: "#059669", anchor: "middle", noHalo: true }) +
                `<rect x="165" y="101" width="88" height="28" fill="#fee2e2"/>` +
                txt(59, 120, "Đ", { size: 12.5, bold: true, anchor: "middle", noHalo: true }) +
                txt(129, 120, "S", { size: 12.5, bold: true, anchor: "middle", noHalo: true }) +
                txt(209, 120, "S (duy nhất)", { size: 11.5, bold: true, fill: "#dc2626", anchor: "middle", noHalo: true }) +
                txt(298, 120, "S", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle", noHalo: true }) +
                txt(59, 150, "S", { size: 12.5, bold: true, anchor: "middle", noHalo: true }) +
                txt(129, 150, "Đ", { size: 12.5, bold: true, anchor: "middle", noHalo: true }) +
                txt(209, 150, "Đ", { size: 12.5, bold: true, fill: "#059669", anchor: "middle", noHalo: true }) +
                txt(298, 150, "S", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle", noHalo: true }) +
                txt(59, 180, "S", { size: 12.5, bold: true, anchor: "middle", noHalo: true }) +
                txt(129, 180, "S", { size: 12.5, bold: true, anchor: "middle", noHalo: true }) +
                txt(209, 180, "Đ", { size: 12.5, bold: true, fill: "#059669", anchor: "middle", noHalo: true }) +
                txt(298, 180, "Đ", { size: 12.5, bold: true, fill: "#059669", anchor: "middle", noHalo: true }) +

                panelBox(372, 6, 362, 200, "2. Phủ định mệnh đề chứa kí hiệu ∀, ∃") +
                `<rect x="390" y="42" width="326" height="48" rx="7" fill="#eff6ff" stroke="#2563eb" stroke-width="1.4"/>` +
                txt(553, 61, "Phủ định của “∀x ∈ X, P(x)”", { size: 12.5, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(533, 81, "là “∃x ∈ X, ", { size: 13, bold: true, fill: "#dc2626", anchor: "end", noHalo: true }) +
                svgOverline(550, 81, "P(x)", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "middle", barWidth: 28, noHalo: true }) +
                txt(567, 81, "”", { size: 13, bold: true, fill: "#dc2626", anchor: "start", noHalo: true }) +

                `<rect x="390" y="98" width="326" height="48" rx="7" fill="#ecfdf5" stroke="#059669" stroke-width="1.4"/>` +
                txt(553, 117, "Phủ định của “∃x ∈ X, P(x)”", { size: 12.5, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                txt(533, 137, "là “∀x ∈ X, ", { size: 13, bold: true, fill: "#dc2626", anchor: "end", noHalo: true }) +
                svgOverline(550, 137, "P(x)", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "middle", barWidth: 28, noHalo: true }) +
                txt(567, 137, "”", { size: 13, bold: true, fill: "#dc2626", anchor: "start", noHalo: true }) +

                txt(553, 170, "Đổi quan hệ: (= ↔ ≠)  •  (> ↔ ≤)  •  (< ↔ ≥)", { size: 12, bold: true, fill: "#334155", anchor: "middle" }) +
                txt(553, 189, "Đổi liên kết: (“và” ↔ “hoặc”)  •  (“hữu hạn” ↔ “vô hạn”)", { size: 11.5, fill: "#475569", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Mệnh đề kéo theo:", formula: "$P \\Rightarrow Q$ chỉ sai khi $P$ đúng và $Q$ sai<br>$P$: điều kiện đủ để có $Q$; $Q$: điều kiện cần để có $P$", tone: "red" },
                { label: "Hai mệnh đề tương đương:", formula: "$P \\Leftrightarrow Q$ đúng khi $(P \\Rightarrow Q)$ và $(Q \\Rightarrow P)$ cùng đúng<br>$P$ là điều kiện cần và đủ để có $Q$", tone: "blue" }
            ], 740);
        },

        T10_C1_B2: function () {
            const c1 = nextId("venn_inter");
            const vennSvg = svgWrap(740, 206,
                panelBox(6, 6, 236, 194, "1. Giao của hai tập hợp: A ∩ B") +
                `<circle cx="102" cy="102" r="45" fill="#dbeafe" fill-opacity="0.45" stroke="#1d4ed8" stroke-width="2"/>` +
                `<circle cx="146" cy="102" r="45" fill="#d1fae5" fill-opacity="0.45" stroke="#059669" stroke-width="2"/>` +
                `<g clip-path="url(#${c1})"><circle cx="146" cy="102" r="45" fill="#2563eb" fill-opacity="0.52"/></g>` +
                txt(74, 106, "A", { size: 15, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(174, 106, "B", { size: 15, italic: true, bold: true, fill: "#065f46", anchor: "middle" }) +
                txt(124, 174, "A ∩ B = {x | x ∈ A và x ∈ B}", { size: 12, bold: true, fill: "#1d4ed8", anchor: "middle" }) +

                panelBox(252, 6, 236, 194, "2. Hợp của hai tập hợp: A ∪ B") +
                `<circle cx="348" cy="102" r="45" fill="#3b82f6" fill-opacity="0.34" stroke="#1d4ed8" stroke-width="2"/>` +
                `<circle cx="392" cy="102" r="45" fill="#3b82f6" fill-opacity="0.34" stroke="#1d4ed8" stroke-width="2"/>` +
                txt(322, 106, "A", { size: 15, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(418, 106, "B", { size: 15, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(370, 174, "A ∪ B = {x | x ∈ A hoặc x ∈ B}", { size: 12, bold: true, fill: "#059669", anchor: "middle" }) +

                panelBox(498, 6, 236, 194, "3. Hiệu hai tập hợp: A \\ B") +
                `<circle cx="594" cy="102" r="45" fill="#ef4444" fill-opacity="0.34" stroke="#dc2626" stroke-width="2"/>` +
                `<circle cx="638" cy="102" r="45" fill="#ffffff" stroke="#64748b" stroke-width="1.8" stroke-dasharray="4,3"/>` +
                `<circle cx="594" cy="102" r="45" fill="none" stroke="#dc2626" stroke-width="2"/>` +
                txt(566, 106, "A", { size: 15, italic: true, bold: true, fill: "#b91c1c", anchor: "middle" }) +
                txt(666, 106, "B", { size: 15, italic: true, fill: "#475569", anchor: "middle" }) +
                txt(616, 174, "A \\ B = {x | x ∈ A và x ∉ B}", { size: 12, bold: true, fill: "#dc2626", anchor: "middle" }),
                `<clipPath id="${c1}"><circle cx="102" cy="102" r="45"/></clipPath>`
            );

            // Hình 2 ngay bên dưới: Biểu diễn hình học đầy đủ 8 tập con thường dùng của ℝ kèm tính chất đặc trưng!
            const subR = svgWrap(740, 214,
                panelBox(6, 6, 728, 202, "Biểu diễn các tập con thường dùng của ℝ trên trục số & Tính chất đặc trưng") +
                `<line x1="370" y1="32" x2="370" y2="198" stroke="#e2e8f0" stroke-width="1.2"/>` +
                svgIntervalRow(20, 56, 146, "open_ab", "(a; b)", "{x ∈ ℝ | a < x < b}") +
                svgIntervalRow(20, 96, 146, "closed_ab", "[a; b]", "{x ∈ ℝ | a ≤ x ≤ b}") +
                svgIntervalRow(20, 136, 146, "half_L", "[a; b)", "{x ∈ ℝ | a ≤ x < b}") +
                svgIntervalRow(20, 176, 146, "half_R", "(a; b]", "{x ∈ ℝ | a < x ≤ b}") +

                svgIntervalRow(384, 56, 146, "open_a_inf", "(a; +∞)", "{x ∈ ℝ | x > a}") +
                svgIntervalRow(384, 96, 146, "closed_a_inf", "[a; +∞)", "{x ∈ ℝ | x ≥ a}") +
                svgIntervalRow(384, 136, 146, "open_inf_b", "(−∞; b)", "{x ∈ ℝ | x < b}") +
                svgIntervalRow(384, 176, 146, "closed_inf_b", "(−∞; b]", "{x ∈ ℝ | x ≤ b}")
            );

            return figureWithFormulas(vennSvg + subR, [
                { label: "Quan hệ tập số & Số tập con:", formula: "$\\mathbb{N}^{∗} \\subset \\mathbb{N} \\subset \\mathbb{Z} \\subset \\mathbb{Q} \\subset \\mathbb{R}$<br>Tập $n$ phần tử có $2^n$ tập con", tone: "blue" },
                { label: "Công thức đếm & Phần bù:", formula: "$n(A \\cup B) = n(A) + n(B) - n(A \\cap B)$<br>$C_E A = E ∖ A$ (khi $A \\subset E$)", tone: "red" }
            ], 740);
        },

        T10_C1_BT: function () {
            const svg = svgWrap(740, 198,
                panelBox(6, 6, 354, 186, "1. Biểu diễn Khoảng (a; b) & Đoạn [a; b] trên trục số") +
                arrowLine(26, 76, 340, 76, "#0f172a", 1.5, null, false, 8) +
                `<line x1="108" y1="76" x2="254" y2="76" stroke="#1d4ed8" stroke-width="3.2"/>` +
                txt(108, 81, "(", { size: 18, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(254, 81, ")", { size: 18, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(108, 98, "a", { size: 13, italic: true, anchor: "middle" }) +
                txt(254, 98, "b", { size: 13, italic: true, anchor: "middle" }) +
                txt(181, 61, "(a; b) = {x ∈ ℝ | a < x < b}", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle" }) +

                arrowLine(26, 146, 340, 146, "#0f172a", 1.5, null, false, 8) +
                `<line x1="108" y1="146" x2="254" y2="146" stroke="#059669" stroke-width="3.2"/>` +
                txt(108, 151, "[", { size: 18, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(254, 151, "]", { size: 18, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(108, 168, "a", { size: 13, italic: true, anchor: "middle" }) +
                txt(254, 168, "b", { size: 13, italic: true, anchor: "middle" }) +
                txt(181, 131, "[a; b] = {x ∈ ℝ | a ≤ x ≤ b}", { size: 12, bold: true, fill: "#065f46", anchor: "middle" }) +

                panelBox(372, 6, 362, 186, "2. Quy tắc gạch bỏ trên trục số khi tìm A ∩ B, A \\ B") +
                `<rect x="390" y="42" width="326" height="42" rx="6" fill="#eff6ff" stroke="#2563eb" stroke-width="1.3"/>` +
                txt(553, 60, "Tìm A ∩ B: Biểu diễn A (gạch ngoài A),", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(553, 77, "biểu diễn B (gạch ngoài B) → Phần trắng là A ∩ B", { size: 11.8, fill: "#0f172a", anchor: "middle", noHalo: true }) +
                `<rect x="390" y="94" width="326" height="42" rx="6" fill="#fef2f2" stroke="#dc2626" stroke-width="1.3"/>` +
                txt(553, 112, "Tìm A \\ B: Biểu diễn A (gạch ngoài A),", { size: 12, bold: true, fill: "#b91c1c", anchor: "middle", noHalo: true }) +
                txt(553, 129, "gạch BÊN TRONG B → Phần trắng còn lại là A \\ B", { size: 11.8, fill: "#0f172a", anchor: "middle", noHalo: true }) +
                txt(553, 162, "Tập có n phần tử có đúng 2ⁿ tập con (kể cả ∅ và chính nó)", { size: 11.8, bold: true, fill: "#059669", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Phần bù trong ℝ:", formula: "$C_{\\mathbb{R}} A = \\mathbb{R} ∖ A$<br>$A \\cap C_{\\mathbb{R}} A = \\emptyset$; $A \\cup C_{\\mathbb{R}} A = \\mathbb{R}$", tone: "blue" },
                { label: "Điều kiện tập con trên trục số:", formula: "$[a; b] \\subset [c; d] \\Leftrightarrow c \\le a < b \\le d$<br>$(a; b) \\cap (c; d) = \\emptyset \\Leftrightarrow b \\le c$ hoặc $d \\le a$", tone: "green" }
            ], 740);
        },

        T10_C2_B3: function () {
            const box = makeCoordBox(88, 36, 404, 170, -1.0, 4.2, -1.0, 3.6);
            const p1 = [box.toX(-0.4), box.toY(3.4)], p2 = [box.toX(3.8), box.toY(-0.8)];
            const svg = svgWrap(580, 228,
                panelBox(6, 6, 568, 216, "Biểu diễn miền nghiệm của BPT bậc nhất hai ẩn: x + y ≤ 3") +
                `<polygon points="${r2(box.bx)},${r2(box.by)} ${r2(box.toX(-0.6))},${r2(box.by)} ${r2(box.toX(4.2))},${r2(box.toY(-1.2))} ${r2(box.bx)},${r2(box.toY(-1.2))}" fill="#3b82f6" fill-opacity="0.22" clip-path="url(#${box.clipId})"/>` +
                box.axesSvg +
                `<line x1="${r2(p1[0])}" y1="${r2(p1[1])}" x2="${r2(p2[0])}" y2="${r2(p2[1])}" stroke="#1d4ed8" stroke-width="2.4" clip-path="url(#${box.clipId})"/>` +
                dot(box.ox, box.oy, "#dc2626", 4.2) +
                dot(box.toX(3), box.oy, "#1e3a8a", 3.5) +
                dot(box.ox, box.toY(3), "#1e3a8a", 3.5) +
                txt(box.toX(3), box.oy + 16, "3", { size: 13, anchor: "middle" }) +
                txt(box.ox - 12, box.toY(3) + 4, "3", { size: 13, anchor: "end" }) +
                txt(box.ox + 10, box.oy + 16, "O(0; 0) ∈ miền nghiệm (0 + 0 ≤ 3)", { size: 12, bold: true, fill: "#dc2626" }) +
                txt(box.toX(2.5), box.toY(0.8) - 10, "d: x + y = 3", { size: 12.5, italic: true, bold: true, fill: "#1d4ed8" }) +
                txt(box.toX(0.9), box.toY(1.2), "Miền nghiệm", { size: 13.5, bold: true, fill: "#1e3a8a", anchor: "middle" }),
                box.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Vẽ bờ đường thẳng d: ax + by = c:", formula: "Dấu $\\le, \\ge$: vẽ bờ $d$ bằng **nét liền** (kể cả bờ $d$)<br>Dấu $<, >$: vẽ bờ $d$ bằng **nét đứt** (bỏ bờ $d$)", tone: "blue" },
                { label: "Quy tắc thử điểm M₀(x₀; y₀) ∉ d:", formula: "Thay $(x_0; y_0)$ vào $ax + by \\le c$<br>Đúng $\\Rightarrow$ lấy nửa mp chứa $M_0$ (gạch phần còn lại)", tone: "green" }
            ], 740);
        },

        T10_C2_B4: function () {
            const box = makeCoordBox(88, 36, 404, 170, -0.5, 5.2, -0.5, 4.4);
            const O = [box.toX(0), box.toY(0)], A = [box.toX(4), box.toY(0)], B = [box.toX(3), box.toY(2.2)], C = [box.toX(1.2), box.toY(3.4)], D = [box.toX(0), box.toY(3.4)];
            const svg = svgWrap(580, 228,
                panelBox(6, 6, 568, 216, "Miền nghiệm đa giác lồi & Tìm GTLN, GTNN của F(x; y) = mx + ny") +
                box.axesSvg +
                `<polygon points="${O.join(',')} ${A.join(',')} ${B.join(',')} ${C.join(',')} ${D.join(',')}" fill="#10b981" fill-opacity="0.24" stroke="#059669" stroke-width="2.2"/>` +
                dot(O[0], O[1], "#dc2626", 4.0) + dot(A[0], A[1], "#dc2626", 4.0) +
                dot(B[0], B[1], "#dc2626", 4.2) + dot(C[0], C[1], "#dc2626", 4.0) + dot(D[0], D[1], "#dc2626", 4.0) +
                txt(A[0], A[1] + 16, "A(x₁; y₁)", { size: 12, italic: true, fill: "#dc2626", anchor: "middle" }) +
                txt(B[0] + 8, B[1] + 4, "B(x₂; y₂)", { size: 12, italic: true, bold: true, fill: "#dc2626" }) +
                txt(C[0] + 8, C[1] - 6, "C(x₃; y₃)", { size: 12, italic: true, fill: "#dc2626" }) +
                txt(D[0] - 8, D[1] + 4, "D", { size: 12.5, italic: true, bold: true, fill: "#dc2626", anchor: "end" }) +
                txt(box.toX(1.8), box.toY(1.6), "Miền nghiệm", { size: 13.5, bold: true, fill: "#065f46", anchor: "middle" }) +
                txt(box.toX(1.8), box.toY(1.05), "đa giác lồi", { size: 12.5, bold: true, fill: "#065f46", anchor: "middle" }),
                box.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Miền nghiệm của hệ:", formula: "Là phần giao các miền nghiệm của từng BPT<br>(phần không bị gạch bỏ trên mặt phẳng $Oxy$)", tone: "blue" },
                { label: "Định lí tối ưu tuyến tính:", formula: "$F(x; y) = mx + ny$ trên miền đa giác lồi<br>đạt $\\max$ và $\\min$ tại các ĐỈNH của đa giác", tone: "green" }
            ], 740);
        },

        T10_C2_BT: function () {
            const svg = svgWrap(740, 190,
                panelBox(6, 6, 728, 178, "Quy trình 4 bước giải bài toán tối ưu thực tế bằng Hệ BPT bậc nhất hai ẩn") +
                `<rect x="24" y="54" width="152" height="86" rx="8" fill="#eff6ff" stroke="#2563eb" stroke-width="1.5"/>` +
                txt(100, 78, "Bước 1: Đặt ẩn", { size: 12.5, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(100, 98, "Gọi x, y (x ≥ 0, y ≥ 0)", { size: 11.5, italic: true, anchor: "middle", noHalo: true }) +
                txt(100, 116, "kèm điều kiện nguyên", { size: 11, fill: "#475569", anchor: "middle", noHalo: true }) +
                arrowLine(176, 97, 204, 97, "#2563eb", 2.0) +

                `<rect x="204" y="54" width="156" height="86" rx="8" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/>` +
                txt(282, 78, "Bước 2: Lập hệ & Hàm", { size: 12.5, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                txt(282, 98, "Hệ BPT ràng buộc", { size: 11.5, anchor: "middle", noHalo: true }) +
                txt(282, 116, "Hàm F(x; y) = mx + ny", { size: 11.5, italic: true, anchor: "middle", noHalo: true }) +
                arrowLine(360, 97, 388, 97, "#059669", 2.0) +

                `<rect x="388" y="54" width="156" height="86" rx="8" fill="#fffbeb" stroke="#d97706" stroke-width="1.5"/>` +
                txt(466, 78, "Bước 3: Tìm các đỉnh", { size: 12.5, bold: true, fill: "#b45309", anchor: "middle", noHalo: true }) +
                txt(466, 98, "Vẽ miền nghiệm", { size: 11.5, anchor: "middle", noHalo: true }) +
                txt(466, 116, "Tìm tọa độ các đỉnh Aᵢ", { size: 11.5, italic: true, anchor: "middle", noHalo: true }) +
                arrowLine(544, 97, 572, 97, "#d97706", 2.0) +

                `<rect x="572" y="54" width="144" height="86" rx="8" fill="#fef2f2" stroke="#dc2626" stroke-width="1.5"/>` +
                txt(644, 78, "Bước 4: Kết luận", { size: 12.5, bold: true, fill: "#b91c1c", anchor: "middle", noHalo: true }) +
                txt(644, 98, "Tính F(Aᵢ), so sánh", { size: 11.5, anchor: "middle", noHalo: true }) +
                txt(644, 116, "Chọn max / min", { size: 11.5, bold: true, fill: "#dc2626", anchor: "middle", noHalo: true })
            );
            return figureWithFormulas(svg, [
                { label: "Lưu ý bài toán thực tế:", formula: "Nếu $x, y$ biểu thị số sản phẩm hoặc số chuyến xe thì nghiệm tối ưu phải thỏa mãn $x, y \\in \\mathbb{N}$", tone: "red" }
            ], 740);
        },

        T10_C3_B5: function () {
            const cx = 195, cy = 178, R = 114;
            const ang = (60 * Math.PI) / 180;
            const mx = cx + R * Math.cos(ang), my = cy - R * Math.sin(ang);
            const m2x = cx - R * Math.cos(ang), m2y = my;

            const svg = svgWrap(580, 224,
                panelBox(6, 6, 568, 212, "Nửa đường tròn đơn vị (0° ≤ α ≤ 180°) & Hai góc bù nhau") +
                arrowLine(42, cy, 352, cy, "#0f172a", 1.5, null, false, 8) +
                arrowLine(cx, cy + 16, cx, 36, "#0f172a", 1.5, null, false, 8) +
                `<path d="M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}" fill="#eff6ff" fill-opacity="0.45" stroke="#1d4ed8" stroke-width="2.2"/>` +
                `<line x1="${cx}" y1="${cy}" x2="${r2(mx)}" y2="${r2(my)}" stroke="#dc2626" stroke-width="2.1"/>` +
                `<line x1="${cx}" y1="${cy}" x2="${r2(m2x)}" y2="${r2(m2y)}" stroke="#059669" stroke-width="2.0"/>` +
                `<line x1="${r2(mx)}" y1="${r2(my)}" x2="${r2(mx)}" y2="${cy}" stroke="#dc2626" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(m2x)}" y1="${r2(m2y)}" x2="${r2(mx)}" y2="${r2(my)}" stroke="#059669" stroke-width="1.3" stroke-dasharray="4,3"/>` +
                `<path d="M ${cx + 28} ${cy} A 28 28 0 0 0 ${r2(cx + 28 * Math.cos(ang))} ${r2(cy - 28 * Math.sin(ang))}" fill="none" stroke="#dc2626" stroke-width="1.7"/>` +
                dot(mx, my, "#dc2626", 4.2) + dot(m2x, m2y, "#059669", 4.2) +
                txt(cx - 12, cy + 16, "O", { size: 13, italic: true }) +
                txt(cx + R + 6, cy + 15, "1", { size: 12.5 }) +
                txt(cx - R - 10, cy + 15, "−1", { size: 12.5, anchor: "end" }) +
                txt(cx + 12, cy - R - 4, "1", { size: 12.5 }) +
                txt(mx + 8, my - 6, "M(cosα; sinα)", { size: 12, italic: true, bold: true, fill: "#dc2626" }) +
                txt(m2x - 8, m2y - 6, "M'(180°−α)", { size: 12, italic: true, bold: true, fill: "#059669", anchor: "end" }) +
                txt(cx + 35, cy - 12, "α", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(462, 74, "Góc bù nhau (α và 180° − α):", { size: 12.5, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(462, 100, "sin(180° − α) = sinα", { size: 13, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(462, 124, "cos(180° − α) = −cosα", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(462, 148, "tan(180° − α) = −tanα", { size: 13, italic: true, fill: "#334155", anchor: "middle" }) +
                txt(462, 172, "cot(180° − α) = −cotα", { size: 13, italic: true, fill: "#334155", anchor: "middle" })
            );
            // Khung công thức cân đối 2 cột đều nhau, mỗi công thức 1 dòng riêng — KHÔNG BAO GIỜ ngắt giữa phân số!
            return figureWithFormulas(svg, [
                { label: "Hệ thức cơ bản:", formula: "$\\sin^2\\alpha + \\cos^2\\alpha = 1$<br>$\\tan\\alpha \\cdot \\cot\\alpha = 1$ ($0^\\circ < \\alpha < 180^\\circ, \\alpha \\ne 90^\\circ$)", tone: "blue" },
                { label: "Công thức mở rộng:", formula: "$1 + \\tan^2\\alpha = \\frac{1}{\\cos^2\\alpha}$ ($\\alpha \\ne 90^\\circ$)<br>$1 + \\cot^2\\alpha = \\frac{1}{\\sin^2\\alpha}$ ($0^\\circ < \\alpha < 180^\\circ$)", tone: "red" }
            ], 740);
        },

        T10_C3_B6: function () {
            const cx = 186, cy = 122, R = 74;
            const A = [cx - 24, cy - 70], B = [cx - 64, cy + 37], C = [cx + 68, cy + 29];
            const svg = svgWrap(580, 224,
                panelBox(6, 6, 568, 212, "Tam giác ABC nội tiếp đường tròn (O; R) và các yếu tố cơ bản") +
                `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#eff6ff" fill-opacity="0.35" stroke="#93c5fd" stroke-width="1.5" stroke-dasharray="5,3"/>` +
                `<polygon points="${A.join(',')} ${B.join(',')} ${C.join(',')}" fill="#dbeafe" fill-opacity="0.45" stroke="#1d4ed8" stroke-width="2.1"/>` +
                `<line x1="${cx}" y1="${cy}" x2="${C[0]}" y2="${C[1]}" stroke="#dc2626" stroke-width="1.6" stroke-dasharray="4,3"/>` +
                dot(cx, cy, "#dc2626", 3.6) +
                dot(A[0], A[1], "#0f172a", 3.6) + dot(B[0], B[1], "#0f172a", 3.6) + dot(C[0], C[1], "#0f172a", 3.6) +
                txt(A[0], A[1] - 9, "A", { size: 14, italic: true, bold: true, anchor: "middle" }) +
                txt(B[0] - 12, B[1] + 10, "B", { size: 14, italic: true, bold: true }) +
                txt(C[0] + 8, C[1] + 10, "C", { size: 14, italic: true, bold: true }) +
                txt(cx - 12, cy + 4, "O", { size: 13, italic: true, fill: "#dc2626" }) +
                txt((cx + C[0]) / 2, (cy + C[1]) / 2 - 6, "R", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt((B[0] + C[0]) / 2, (B[1] + C[1]) / 2 + 16, "a", { size: 13.5, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt((A[0] + C[0]) / 2 + 10, (A[1] + C[1]) / 2, "b", { size: 13.5, italic: true, bold: true, fill: "#1e3a8a" }) +
                txt((A[0] + B[0]) / 2 - 12, (A[1] + B[1]) / 2, "c", { size: 13.5, italic: true, bold: true, fill: "#1e3a8a" }) +

                txt(426, 54, "Định lí Côsin:", { size: 12.2, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(426, 74, "a² = b² + c² − 2bc·cosA", { size: 12.8, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(426, 98, "Định lí Sin:", { size: 12.2, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                svgFrac(338, 122, "a", "sin A", { size: 12, bold: true, fill: "#059669", denItalic: false, barWidth: 32 }) +
                txt(362, 122, "=", { size: 12.2, bold: true, fill: "#059669", anchor: "middle" }) +
                svgFrac(386, 122, "b", "sin B", { size: 12, bold: true, fill: "#059669", denItalic: false, barWidth: 32 }) +
                txt(410, 122, "=", { size: 12.2, bold: true, fill: "#059669", anchor: "middle" }) +
                svgFrac(434, 122, "c", "sin C", { size: 12, bold: true, fill: "#059669", denItalic: false, barWidth: 32 }) +
                txt(458, 122, "= 2R", { size: 12.4, italic: true, bold: true, fill: "#059669", anchor: "start" }) +
                txt(396, 162, "Công thức Heron (p =", { size: 11.8, bold: true, fill: "#1e3a8a", anchor: "end" }) +
                svgFrac(426, 162, "a + b + c", "2", { size: 11.2, bold: true, fill: "#1e3a8a", denItalic: false, barWidth: 48 }) +
                txt(455, 162, "):", { size: 11.8, bold: true, fill: "#1e3a8a", anchor: "start" }) +
                txt(350, 198, "S =", { size: 13, italic: true, bold: true, fill: "#7c3aed", anchor: "end" }) +
                svgSqrt(356, 198, "p(p−a)(p−b)(p−c)", { size: 12.5, bold: true, fill: "#7c3aed", bodyWidth: 118 })
            );
            return figureWithFormulas(svg, [
                { label: "Định lí Côsin & Định lí Sin:", formula: "$a^2 = b^2 + c^2 - 2bc\\cos A$<br>$\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C} = 2R$", tone: "blue" },
                { label: "5 công thức diện tích △ABC:", formula: "$S = \\frac{1}{2}ah_a = \\frac{1}{2}bc\\sin A = \\frac{abc}{4R} = pr$<br>$S = \\sqrt{p(p-a)(p-b)(p-c)}$", tone: "red" }
            ], 740);
        },

        T10_C4_B7: function () {
            const svg = svgWrap(740, 200,
                panelBox(6, 6, 354, 188, "1. Khái niệm Vectơ, Giá & Độ dài") +
                `<line x1="34" y1="138" x2="328" y2="62" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="5,4"/>` +
                arrowLine(82, 125, 256, 81, "#1d4ed8", 2.6, null, false, 10) +
                dot(82, 125, "#0f172a", 4.0) + dot(256, 81, "#dc2626", 4.0) +
                txt(74, 145, "A (điểm đầu)", { size: 12, italic: true, fill: "#0f172a" }) +
                txt(246, 66, "B (điểm cuối)", { size: 12, italic: true, fill: "#dc2626", anchor: "middle" }) +
                svgVec(164, 88, "AB", "", { size: 13.5, fill: "#1d4ed8" }) +
                txt(304, 86, "Giá Δ", { size: 12, italic: true, fill: "#475569" }) +

                panelBox(372, 6, 362, 188, "2. Cùng phương – Cùng hướng – Bằng nhau") +
                arrowLine(400, 62, 520, 62, "#1d4ed8", 2.4, null, false, 9) +
                arrowLine(400, 84, 520, 84, "#1d4ed8", 2.4, null, false, 9) +
                txt(532, 77, "Cùng hướng, cùng độ dài", { size: 12, bold: true, fill: "#1e3a8a" }) +
                arrowLine(400, 126, 496, 126, "#059669", 2.4, null, false, 9) +
                arrowLine(520, 148, 400, 148, "#dc2626", 2.4, null, false, 9) +
                txt(532, 141, "Cùng phương, ngược hướng", { size: 12, bold: true, fill: "#dc2626" }) +
                txt(553, 178, "A, B, C thẳng hàng ⇔ giá của hai vectơ trùng nhau", { size: 11.8, bold: true, fill: "#065f46", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Hai vectơ bằng nhau:", formula: "$\\overrightarrow{a} = \\overrightarrow{b} \\Leftrightarrow \\overrightarrow{a}, \\overrightarrow{b}$ cùng hướng và $|\\overrightarrow{a}| = |\\overrightarrow{b}|$", tone: "blue" },
                { label: "Vectơ-không & Số vectơ:", formula: "$|\\overrightarrow{0}| = 0$ (cùng hướng mọi vectơ)<br>$n$ điểm phân biệt tạo $n(n-1)$ vectơ khác $\\overrightarrow{0}$", tone: "green" }
            ], 740);
        },

        T10_C4_B8: function () {
            const svg = svgWrap(740, 212,
                panelBox(6, 6, 236, 200, "1. Quy tắc ba điểm") +
                arrowLine(38, 158, 134, 68, "#1d4ed8", 2.3, null, false, 9) +
                arrowLine(134, 68, 214, 158, "#059669", 2.3, null, false, 9) +
                arrowLine(38, 158, 214, 158, "#dc2626", 2.6, null, false, 9.5) +
                dot(38, 158, "#0f172a", 3.5) + dot(134, 68, "#0f172a", 3.5) + dot(214, 158, "#0f172a", 3.5) +
                txt(26, 168, "A", { size: 13.5, italic: true }) +
                txt(134, 56, "B", { size: 13.5, italic: true, anchor: "middle" }) +
                txt(220, 168, "C", { size: 13.5, italic: true }) +
                svgVec(126, 182, "AC", "", { size: 13, fill: "#dc2626" }) +

                panelBox(252, 6, 236, 200, "2. Quy tắc hình bình hành") +
                arrowLine(280, 162, 412, 162, "#1d4ed8", 2.3, null, false, 9) +
                arrowLine(280, 162, 326, 78, "#059669", 2.3, null, false, 9) +
                arrowLine(280, 162, 458, 78, "#dc2626", 2.6, null, false, 9.5) +
                `<polyline points="326,78 458,78 412,162" fill="none" stroke="#64748b" stroke-width="1.4" stroke-dasharray="4,3"/>` +
                txt(268, 172, "A", { size: 13.5, italic: true }) +
                txt(418, 174, "B", { size: 13.5, italic: true }) +
                txt(464, 76, "C", { size: 13.5, italic: true }) +
                txt(314, 74, "D", { size: 13.5, italic: true }) +
                svgVec(384, 114, "AC", "", { size: 13, fill: "#dc2626" }) +

                panelBox(498, 6, 236, 200, "3. Quy tắc hiệu (chung gốc)") +
                arrowLine(534, 162, 694, 162, "#1d4ed8", 2.3, null, false, 9) +
                arrowLine(534, 162, 616, 68, "#059669", 2.3, null, false, 9) +
                arrowLine(694, 162, 616, 68, "#dc2626", 2.6, null, false, 9.5) +
                txt(522, 172, "A", { size: 13.5, italic: true }) +
                txt(616, 56, "B", { size: 13.5, italic: true, anchor: "middle" }) +
                txt(702, 172, "C", { size: 13.5, italic: true }) +
                svgVec(676, 112, "CB", "", { size: 13, fill: "#dc2626" })
            );
            return figureWithFormulas(svg, [
                { label: "Quy tắc ba điểm:", formula: "$\\overrightarrow{AB} + \\overrightarrow{BC} = \\overrightarrow{AC}$", tone: "blue" },
                { label: "Quy tắc hình bình hành:", formula: "$\\overrightarrow{AB} + \\overrightarrow{AD} = \\overrightarrow{AC}$", tone: "green" },
                { label: "Quy tắc hiệu:", formula: "$\\overrightarrow{AB} - \\overrightarrow{AC} = \\overrightarrow{CB}$", tone: "red" }
            ], 740);
        },

        T10_C4_B9: function () {
            const svg = svgWrap(740, 202,
                panelBox(6, 6, 354, 190, "1. Tích k·a (k > 0 cùng hướng, k < 0 ngược hướng)") +
                arrowLine(36, 62, 136, 62, "#0f172a", 2.4, null, false, 9) +
                svgVec(86, 52, "a", "", { size: 13.5, fill: "#0f172a" }) +
                arrowLine(36, 108, 236, 108, "#1d4ed8", 2.5, null, false, 9.5) +
                txt(126, 98, "2", { size: 13.5, bold: true, fill: "#1d4ed8", anchor: "end" }) +
                svgVec(134, 98, "a", "", { size: 13.5, fill: "#1d4ed8" }) +
                txt(250, 112, "(k = 2 > 0)", { size: 12, fill: "#1e3a8a" }) +
                arrowLine(186, 156, 36, 156, "#dc2626", 2.5, null, false, 9.5) +
                txt(106, 146, "−1,5", { size: 13, bold: true, fill: "#dc2626", anchor: "end" }) +
                svgVec(114, 146, "a", "", { size: 13.5, fill: "#dc2626" }) +
                txt(200, 160, "(k = −1,5 < 0)", { size: 12, fill: "#dc2626" }) +

                panelBox(372, 6, 362, 190, "2. Hệ thức trung điểm I & Trọng tâm G") +
                `<line x1="406" y1="74" x2="696" y2="74" stroke="#0f172a" stroke-width="2"/>` +
                dot(406, 74, "#1d4ed8", 4.0) + dot(551, 74, "#dc2626", 4.2) + dot(696, 74, "#1d4ed8", 4.0) +
                txt(406, 60, "A", { size: 13, italic: true, anchor: "middle" }) +
                txt(551, 60, "I (trung điểm AB)", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(696, 60, "B", { size: 13, italic: true, anchor: "middle" }) +
                `<polygon points="446,174 656,174 551,106" fill="#ecfdf5" fill-opacity="0.55" stroke="#059669" stroke-width="1.6"/>` +
                `<line x1="551" y1="106" x2="551" y2="174" stroke="#059669" stroke-width="1.2" stroke-dasharray="3,2"/>` +
                dot(551, 151, "#dc2626", 4.0) +
                txt(551, 100, "A", { size: 12.5, italic: true, anchor: "middle" }) +
                txt(434, 180, "B", { size: 12.5, italic: true }) +
                txt(664, 180, "C", { size: 12.5, italic: true }) +
                txt(563, 154, "G (trọng tâm)", { size: 12, bold: true, fill: "#dc2626" })
            );
            return figureWithFormulas(svg, [
                { label: "Trung điểm I & Trọng tâm G:", formula: "$\\overrightarrow{MA} + \\overrightarrow{MB} = 2\\overrightarrow{MI}$<br>$\\overrightarrow{MA} + \\overrightarrow{MB} + \\overrightarrow{MC} = 3\\overrightarrow{MG}$", tone: "green" },
                { label: "Cùng phương & Thẳng hàng:", formula: "$\\overrightarrow{a} = k\\overrightarrow{b}$ ($k \\in \\mathbb{R}$)<br>$A, B, C$ thẳng hàng $\\Leftrightarrow \\overrightarrow{AB} = k\\overrightarrow{AC}$", tone: "red" }
            ], 740);
        },

        T10_C4_B10: function () {
            const box = makeCoordBox(88, 34, 404, 174, -0.8, 5.2, -0.8, 4.2);
            const iP = [box.toX(1), box.oy], jP = [box.ox, box.toY(1)];
            const M = [box.toX(3.6), box.toY(2.8)];
            const svg = svgWrap(580, 228,
                panelBox(6, 6, 568, 216, "Hệ trục tọa độ Oxy & Tọa độ điểm M(x₀; y₀)") +
                box.axesSvg +
                arrowLine(box.ox, box.oy, iP[0], iP[1], "#dc2626", 2.6, null, false, 8.5) +
                arrowLine(box.ox, box.oy, jP[0], jP[1], "#059669", 2.6, null, false, 8.5) +
                `<line x1="${r2(M[0])}" y1="${r2(M[1])}" x2="${r2(M[0])}" y2="${r2(box.oy)}" stroke="#64748b" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(M[0])}" y1="${r2(M[1])}" x2="${r2(box.ox)}" y2="${r2(M[1])}" stroke="#64748b" stroke-dasharray="4,3"/>` +
                arrowLine(box.ox, box.oy, M[0], M[1], "#1d4ed8", 2.5, null, false, 9.5) +
                dot(M[0], M[1], "#dc2626", 4.2) +
                svgVec((box.ox + iP[0]) / 2, box.oy - 10, "i", "", { size: 13, fill: "#dc2626" }) +
                svgVec(box.ox - 14, (box.oy + jP[1]) / 2 + 4, "j", "", { size: 13, fill: "#059669" }) +
                txt(M[0], box.oy + 16, "x₀", { size: 13, italic: true, anchor: "middle" }) +
                txt(box.ox - 10, M[1] + 4, "y₀", { size: 13, italic: true, anchor: "end" }) +
                txt(M[0] + 10, M[1] - 6, "M(x₀; y₀)", { size: 13.5, italic: true, bold: true, fill: "#1d4ed8" }),
                box.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Tọa độ vectơ & Đoạn thẳng:", formula: "$\\overrightarrow{AB} = (x_B - x_A; y_B - y_A)$<br>$AB = \\sqrt{(x_B - x_A)^2 + (y_B - y_A)^2}$", tone: "blue" },
                { label: "Trung điểm I & Trọng tâm G:", formula: "$I\\left(\\frac{x_A + x_B}{2}; \\frac{y_A + y_B}{2}\\right)$<br>$G\\left(\\frac{x_A + x_B + x_C}{3}; \\frac{y_A + y_B + y_C}{3}\\right)$", tone: "green" }
            ], 740);
        },

        T10_C4_B11: function () {
            const svg = svgWrap(580, 206,
                panelBox(6, 6, 568, 194, "Góc giữa hai vectơ và Tích vô hướng") +
                arrowLine(68, 162, 268, 162, "#1d4ed8", 2.5, null, false, 9.5) +
                arrowLine(68, 162, 214, 58, "#059669", 2.5, null, false, 9.5) +
                `<path d="M 118 162 A 50 50 0 0 0 108 133" fill="none" stroke="#dc2626" stroke-width="2"/>` +
                dot(68, 162, "#0f172a", 3.8) +
                txt(128, 148, "φ", { size: 15, italic: true, bold: true, fill: "#dc2626" }) +
                svgVec(214, 184, "u", "", { size: 13.5, fill: "#1d4ed8" }) +
                svgVec(224, 56, "v", "", { size: 13.5, fill: "#059669" }) +
                `<rect x="308" y="42" width="244" height="142" rx="8" fill="#fef2f2" stroke="#fca5a5" stroke-width="1.3"/>` +
                txt(430, 66, "Các trường hợp đặc biệt:", { size: 13, bold: true, fill: "#991b1b", anchor: "middle", noHalo: true }) +
                txt(430, 92, "• φ = 0° (cùng hướng): cosφ = 1", { size: 12, italic: true, anchor: "middle", noHalo: true }) +
                txt(430, 116, "• φ = 180° (ngược hướng): cosφ = −1", { size: 12, italic: true, anchor: "middle", noHalo: true }) +
                txt(430, 142, "• φ = 90° (vuông góc): tích = 0", { size: 12.5, italic: true, bold: true, fill: "#dc2626", anchor: "middle", noHalo: true }) +
                txt(442, 168, "Bình phương vô hướng:", { size: 11.8, bold: true, fill: "#1e3a8a", anchor: "end", noHalo: true }) +
                svgVec(458, 168, "u", "", { size: 12.5, fill: "#1e3a8a", noHalo: true }) +
                txt(467, 163, "2", { size: 9.2, bold: true, fill: "#1e3a8a", anchor: "start", noHalo: true }) +
                txt(482, 168, "=", { size: 12.5, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                svgAbsVec(502, 168, "u", "", { size: 12.5, fill: "#1e3a8a", noHalo: true }) +
                txt(514, 163, "2", { size: 9.2, bold: true, fill: "#1e3a8a", anchor: "start", noHalo: true })
            );
            return figureWithFormulas(svg, [
                { label: "Định nghĩa & Biểu thức tọa độ:", formula: "$\\overrightarrow{u}\\cdot\\overrightarrow{v} = |\\overrightarrow{u}|\\cdot|\\overrightarrow{v}|\\cos(\\overrightarrow{u},\\overrightarrow{v})$<br>$\\overrightarrow{u}\\cdot\\overrightarrow{v} = x_1x_2 + y_1y_2$", tone: "red" },
                { label: "Góc & Điều kiện vuông góc:", formula: "$\\cos(\\overrightarrow{u},\\overrightarrow{v}) = \\frac{x_1x_2+y_1y_2}{\\sqrt{x_1^2+y_1^2}\\cdot\\sqrt{x_2^2+y_2^2}}$<br>$\\overrightarrow{u} \\perp \\overrightarrow{v} \\Leftrightarrow x_1x_2 + y_1y_2 = 0$", tone: "blue" }
            ], 740);
        },

        T10_C4_BT: function () {
            const svg = svgWrap(740, 198,
                panelBox(6, 6, 354, 186, "1. Chứng minh 3 điểm A, B, C thẳng hàng") +
                `<line x1="38" y1="112" x2="328" y2="112" stroke="#94a3b8" stroke-dasharray="4,3"/>` +
                arrowLine(56, 112, 174, 112, "#1d4ed8", 2.5, null, false, 9) +
                arrowLine(56, 128, 304, 128, "#dc2626", 2.5, null, false, 9) +
                dot(56, 112, "#0f172a", 3.8) + dot(174, 112, "#1d4ed8", 3.8) + dot(304, 112, "#dc2626", 3.8) +
                txt(56, 96, "A", { size: 13.5, italic: true, bold: true, anchor: "middle" }) +
                txt(174, 96, "B", { size: 13.5, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(304, 96, "C", { size: 13.5, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(183, 164, "A, B, C thẳng hàng ⇔ x₁y₂ − x₂y₁ = 0", { size: 12.2, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle" }) +

                panelBox(372, 6, 362, 186, "2. Chứng minh vuông góc & Tính độ dài") +
                arrowLine(420, 152, 558, 152, "#1d4ed8", 2.5, null, false, 9) +
                arrowLine(420, 152, 420, 56, "#059669", 2.5, null, false, 9) +
                rightAngleMark(420, 152, 1, 0, 0, -1, 10, "#dc2626") +
                svgVec(490, 174, "AB", "", { size: 13, fill: "#1d4ed8" }) +
                svgVec(398, 104, "AC", "", { size: 13, fill: "#059669" }) +
                txt(624, 92, "AB ⊥ AC", { size: 13.5, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(624, 118, "⇔ tích vô hướng bằng 0", { size: 12.2, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(624, 144, "⇔ x₁x₂ + y₁y₂ = 0", { size: 13, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Kiểm tra cùng phương (Oxy):", formula: "$\\overrightarrow{u} \\parallel \\overrightarrow{v} \\Leftrightarrow x_1y_2 - x_2y_1 = 0$", tone: "blue" },
                { label: "Kiểm tra vuông góc (Oxy):", formula: "$\\overrightarrow{u} \\perp \\overrightarrow{v} \\Leftrightarrow x_1x_2 + y_1y_2 = 0$", tone: "red" }
            ], 740);
        },

        T10_C5_B12: function () {
            const svg = svgWrap(580, 186,
                panelBox(6, 6, 568, 174, "Minh họa Số gần đúng a, Số đúng và Độ chính xác d") +
                arrowLine(36, 114, 544, 114, "#0f172a", 1.5, null, false, 8) +
                `<line x1="160" y1="114" x2="412" y2="114" stroke="#1d4ed8" stroke-width="3.6"/>` +
                txt(160, 119, "[", { size: 18, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(412, 119, "]", { size: 18, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                dot(286, 114, "#dc2626", 4.4) +
                dot(328, 114, "#059669", 4.0) +
                arrowLine(160, 74, 286, 74, "#1d4ed8", 1.6, null, true, 7.5) +
                arrowLine(286, 74, 412, 74, "#1d4ed8", 1.6, null, true, 7.5) +
                txt(223, 66, "d", { size: 13.5, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(349, 66, "d", { size: 13.5, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(160, 138, "a − d", { size: 12.5, italic: true, anchor: "middle" }) +
                txt(286, 138, "a (gần đúng)", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle" }) +
                svgOverline(328, 96, "a", { size: 12.5, italic: true, bold: true, fill: "#059669", anchor: "middle", barWidth: 11 }) +
                txt(362, 96, "(số đúng)", { size: 11.2, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(412, 138, "a + d", { size: 12.5, italic: true, anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Sai số tuyệt đối:", formula: "$\\Delta_a = |\\overline{a} - a| \\le d$<br>Viết chuẩn: $\\overline{a} = a \\pm d$", tone: "blue" },
                { label: "Sai số tương đối:", formula: "$\\delta_a = \\frac{\\Delta_a}{|a|} \\le \\frac{d}{|a|}$<br>($\\delta_a$ càng nhỏ phép đo càng chính xác)", tone: "green" }
            ], 740);
        },

        T10_C5_B13: function () {
            const svg = svgWrap(580, 192,
                panelBox(6, 6, 568, 180, "Tứ phân vị Q₁, Q₂ (Trung vị Me), Q₃ chia mẫu đã sắp xếp thành 4 phần") +
                arrowLine(32, 118, 548, 118, "#0f172a", 1.5, null, false, 8) +
                `<rect x="68" y="88" width="108" height="28" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.4"/>` +
                `<rect x="176" y="88" width="108" height="28" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="1.4"/>` +
                `<rect x="284" y="88" width="108" height="28" fill="#d1fae5" stroke="#059669" stroke-width="1.4"/>` +
                `<rect x="392" y="88" width="108" height="28" fill="#a7f3d0" stroke="#059669" stroke-width="1.4"/>` +
                txt(122, 106, "25%", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(230, 106, "25%", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(338, 106, "25%", { size: 12, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                txt(446, 106, "25%", { size: 12, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                dot(176, 118, "#dc2626", 4.2) + dot(284, 118, "#dc2626", 4.4) + dot(392, 118, "#dc2626", 4.2) +
                txt(68, 140, "x₁ (min)", { size: 12, italic: true, anchor: "middle" }) +
                txt(176, 142, "Q₁", { size: 13.5, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(284, 142, "Q₂ = Me", { size: 13.5, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(392, 142, "Q₃", { size: 13.5, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(500, 140, "xₙ (max)", { size: 12, italic: true, anchor: "middle" }) +
                txt(290, 66, "Sắp xếp mẫu theo thứ tự không giảm: x₁ ≤ x₂ ≤ ... ≤ xₙ", { size: 12.5, bold: true, fill: "#1e3a8a", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Số trung bình:", formula: "$\\overline{x} = \\frac{x_1 + x_2 + \\dots + x_n}{n}$", tone: "blue" },
                { label: "Trung vị & Mốt:", formula: "$Q_2 = M_e$ (giá trị ở giữa)<br>$M_o$: giá trị có tần số lớn nhất", tone: "green" }
            ], 740);
        },

        T10_C5_B14: function () {
            const svg = svgWrap(580, 196,
                panelBox(6, 6, 568, 184, "Đo độ phân tán: Khoảng biến thiên R, Khoảng tứ phân vị ΔQ & Ngoại lệ") +
                arrowLine(32, 128, 548, 128, "#0f172a", 1.5, null, false, 8) +
                `<rect x="184" y="76" width="204" height="36" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/>` +
                `<line x1="286" y1="76" x2="286" y2="112" stroke="#dc2626" stroke-width="2.3"/>` +
                `<line x1="100" y1="94" x2="184" y2="94" stroke="#1d4ed8" stroke-width="1.8"/>` +
                `<line x1="388" y1="94" x2="472" y2="94" stroke="#1d4ed8" stroke-width="1.8"/>` +
                arrowLine(184, 54, 388, 54, "#059669", 1.8, null, true, 8) +
                txt(286, 46, "ΔQ = Q₃ − Q₁", { size: 13, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +
                dot(56, 94, "#dc2626", 4.2) + dot(520, 94, "#dc2626", 4.2) +
                txt(56, 78, "Ngoại lệ", { size: 11, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(520, 78, "Ngoại lệ", { size: 11, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(100, 148, "x_min", { size: 12.5, italic: true, anchor: "middle" }) +
                txt(184, 148, "Q₁", { size: 13, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(286, 148, "Me", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(388, 148, "Q₃", { size: 13, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(472, 148, "x_max", { size: 12.5, italic: true, anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Khoảng biến thiên & Tứ phân vị:", formula: "$R = x_{\\max} - x_{\\min}$<br>$\\Delta_Q = Q_3 - Q_1$", tone: "blue" },
                { label: "Phương sai & Độ lệch chuẩn:", formula: "$s^2 = \\frac{1}{n}\\sum_{i=1}^n (x_i - \\overline{x})^2$<br>$s = \\sqrt{s^2}$ ($s$ càng nhỏ càng ổn định)", tone: "red" }
            ], 740);
        },

        T10_C5_BT: function () {
            const svg = svgWrap(580, 184,
                panelBox(6, 6, 568, 172, "Bấm máy tính Casio fx-580VN X / 880BTG tính nhanh các số đặc trưng") +
                `<rect x="34" y="46" width="234" height="112" rx="8" fill="#1e293b" stroke="#0f172a" stroke-width="1.5"/>` +
                `<rect x="48" y="58" width="206" height="36" rx="4" fill="#d1fae5"/>` +
                svgOverline(72, 81, "x", { size: 12, italic: true, bold: true, fill: "#065f46", anchor: "middle", barWidth: 10, noHalo: true }) +
                txt(166, 81, "|  σ²x  |  σx  |  Q₁, Med, Q₃", { size: 11.3, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                txt(151, 116, "MENU → 6 (Statistics) → 1 (1-Var)", { size: 11, bold: true, fill: "#93c5fd", anchor: "middle", noHalo: true }) +
                txt(151, 138, "OPTN → 3 (1-Variable Calc)", { size: 11, fill: "#fef08a", anchor: "middle", noHalo: true }) +
                txt(426, 74, "Lưu ý chọn đúng kí hiệu:", { size: 13, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(426, 100, "• σ²x : Phương sai của mẫu (s²)", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(426, 124, "• σx : Độ lệch chuẩn của mẫu (s)", { size: 12.5, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(426, 148, "• Ngoại lệ: x > Q₃ + 1,5ΔQ hoặc x < Q₁ − 1,5ΔQ", { size: 11.5, italic: true, fill: "#334155", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Khi cộng mỗi số liệu với c:", formula: "$\\overline{y} = \\overline{x} + c$<br>$R, \\Delta_Q, s^2, s$ KHÔNG thay đổi", tone: "blue" },
                { label: "Khi nhân mỗi số liệu với k:", formula: "$\\overline{y} = k\\overline{x}$<br>$s_y = |k|\\cdot s_x$; $s_y^2 = k^2\\cdot s_x^2$", tone: "green" }
            ], 740);
        },

        T10_C6_B15: function () {
            const b1 = makeCoordBox(30, 42, 304, 166, -0.5, 4.2, -0.4, 3.6);
            const fInc = (x) => 0.32 * x * x + 0.35 * x + 0.45;
            const b2 = makeCoordBox(404, 42, 304, 166, -0.5, 4.2, -0.4, 3.6);
            const fDec = (x) => -0.28 * x * x + 0.1 * x + 3.1;

            const svg = svgWrap(740, 224,
                panelBox(6, 6, 354, 212, "1. Hàm số đồng biến trên (a; b): x₁ < x₂ ⇒ f(x₁) < f(x₂)") +
                b1.axesSvg + plotFnPath(fInc, 0.3, 3.3, 70, b1, "#059669", 2.5) +
                dot(b1.toX(1.1), b1.toY(fInc(1.1)), "#1d4ed8", 3.8) +
                dot(b1.toX(2.6), b1.toY(fInc(2.6)), "#dc2626", 3.8) +
                `<line x1="${r2(b1.toX(1.1))}" y1="${r2(b1.toY(fInc(1.1)))}" x2="${r2(b1.toX(1.1))}" y2="${r2(b1.oy)}" stroke="#64748b" stroke-dasharray="3,2"/>` +
                `<line x1="${r2(b1.toX(2.6))}" y1="${r2(b1.toY(fInc(2.6)))}" x2="${r2(b1.toX(2.6))}" y2="${r2(b1.oy)}" stroke="#64748b" stroke-dasharray="3,2"/>` +
                txt(b1.toX(1.1), b1.oy + 15, "x₁", { size: 12.5, italic: true, anchor: "middle" }) +
                txt(b1.toX(2.6), b1.oy + 15, "x₂", { size: 12.5, italic: true, anchor: "middle" }) +
                txt(b1.toX(1.9), b1.toY(2.8), "Đồ thị đi lên", { size: 12.5, bold: true, fill: "#059669", anchor: "middle" }) +

                panelBox(372, 6, 362, 212, "2. Hàm số nghịch biến trên (a; b): x₁ < x₂ ⇒ f(x₁) > f(x₂)") +
                b2.axesSvg + plotFnPath(fDec, 0.3, 3.3, 70, b2, "#dc2626", 2.5) +
                dot(b2.toX(1.1), b2.toY(fDec(1.1)), "#1d4ed8", 3.8) +
                dot(b2.toX(2.6), b2.toY(fDec(2.6)), "#059669", 3.8) +
                `<line x1="${r2(b2.toX(1.1))}" y1="${r2(b2.toY(fDec(1.1)))}" x2="${r2(b2.toX(1.1))}" y2="${r2(b2.oy)}" stroke="#64748b" stroke-dasharray="3,2"/>` +
                `<line x1="${r2(b2.toX(2.6))}" y1="${r2(b2.toY(fDec(2.6)))}" x2="${r2(b2.toX(2.6))}" y2="${r2(b2.oy)}" stroke="#64748b" stroke-dasharray="3,2"/>` +
                txt(b2.toX(1.1), b2.oy + 15, "x₁", { size: 12.5, italic: true, anchor: "middle" }) +
                txt(b2.toX(2.6), b2.oy + 15, "x₂", { size: 12.5, italic: true, anchor: "middle" }) +
                txt(b2.toX(2.2), b2.toY(2.7), "Đồ thị đi xuống", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle" }),
                b1.clipDef + b2.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Dạng phân thức:", formula: "$\\frac{P(x)}{Q(x)}$ xác định $\\Leftrightarrow Q(x) \\ne 0$", tone: "blue" },
                { label: "Dạng chứa căn:", formula: "$\\sqrt{P(x)}$ xác định $\\Leftrightarrow P(x) \\ge 0$", tone: "green" },
                { label: "Căn ở mẫu:", formula: "$\\frac{P(x)}{\\sqrt{Q(x)}}$ xác định $\\Leftrightarrow Q(x) > 0$", tone: "red" }
            ], 740);
        },

        T10_C6_B16: function () {
            const b1 = makeCoordBox(30, 42, 304, 168, -1.2, 4.4, -1.2, 3.8);
            const f1 = (x) => 0.85 * (x - 1.8) * (x - 1.8) - 0.55;
            const b2 = makeCoordBox(404, 42, 304, 168, -1.2, 4.4, -1.2, 3.8);
            const f2 = (x) => -0.85 * (x - 1.8) * (x - 1.8) + 3.1;

            const svg = svgWrap(740, 226,
                panelBox(6, 6, 354, 214, "1. Parabol y = ax² + bx + c với a > 0 (bề lõm lên)") +
                b1.axesSvg +
                `<line x1="${r2(b1.toX(1.8))}" y1="${r2(b1.by)}" x2="${r2(b1.toX(1.8))}" y2="${r2(b1.by + b1.bh)}" stroke="#2563eb" stroke-width="1.4" stroke-dasharray="5,4"/>` +
                plotFnPath(f1, -0.4, 4.0, 90, b1, "#dc2626", 2.5) +
                dot(b1.toX(1.8), b1.toY(-0.55), "#1d4ed8", 4.3) +
                txt(b1.toX(1.8) + 8, b1.toY(-0.55) + 14, "Đỉnh I (Min)", { size: 12, bold: true, fill: "#1e3a8a" }) +
                txt(b1.toX(1.8) + 6, b1.by + 18, "x = −", { size: 11.8, italic: true, bold: true, fill: "#2563eb" }) +
                svgFrac(b1.toX(1.8) + 46, b1.by + 18, "b", "2a", { size: 11.5, bold: true, fill: "#2563eb", barWidth: 18 }) +

                panelBox(372, 6, 362, 214, "2. Parabol y = ax² + bx + c với a < 0 (bề lõm xuống)") +
                b2.axesSvg +
                `<line x1="${r2(b2.toX(1.8))}" y1="${r2(b2.by)}" x2="${r2(b2.toX(1.8))}" y2="${r2(b2.by + b2.bh)}" stroke="#2563eb" stroke-width="1.4" stroke-dasharray="5,4"/>` +
                plotFnPath(f2, -0.4, 4.0, 90, b2, "#dc2626", 2.5) +
                dot(b2.toX(1.8), b2.toY(3.1), "#1d4ed8", 4.3) +
                txt(b2.toX(1.8) + 8, b2.toY(3.1) - 6, "Đỉnh I (Max)", { size: 12, bold: true, fill: "#1e3a8a" }) +
                txt(b2.toX(1.8) + 6, b2.by + b2.bh - 14, "x = −", { size: 11.8, italic: true, bold: true, fill: "#2563eb" }) +
                svgFrac(b2.toX(1.8) + 46, b2.by + b2.bh - 14, "b", "2a", { size: 11.5, bold: true, fill: "#2563eb", barWidth: 18 }),
                b1.clipDef + b2.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Đỉnh Parabol:", formula: "$I\\left(-\\frac{b}{2a}; -\\frac{\\Delta}{4a}\\right)$", tone: "red" },
                { label: "Trục đối xứng & Giao Oy:", formula: "Trục đối xứng: $x = -\\frac{b}{2a}$<br>Giao trục $Oy$ tại $(0; c)$", tone: "blue" }
            ], 740);
        },

        T10_C6_B17: function () {
            const b1 = makeCoordBox(26, 44, 210, 146, -1.0, 3.6, -1.2, 2.8);
            const b2 = makeCoordBox(276, 44, 210, 146, -1.0, 3.6, -1.2, 2.8);
            const b3 = makeCoordBox(526, 44, 210, 146, -1.0, 3.6, -1.2, 2.8);
            const svg = svgWrap(760, 208,
                panelBox(6, 6, 240, 196, "1. Δ < 0: Luôn cùng dấu a") +
                b1.axesSvg + plotFnPath((x) => 0.65 * (x - 1.5) * (x - 1.5) + 0.65, -0.4, 3.4, 70, b1, "#059669", 2.4) +
                txt(130, 66, "f(x) cùng dấu a, ∀x ∈ ℝ", { size: 11.8, bold: true, fill: "#059669", anchor: "middle" }) +

                panelBox(256, 6, 244, 196, "2. Δ = 0: Cùng dấu a (x ≠ x₀)") +
                b2.axesSvg + plotFnPath((x) => 0.75 * (x - 1.5) * (x - 1.5), -0.4, 3.4, 70, b2, "#1d4ed8", 2.4) +
                dot(b2.toX(1.5), b2.oy, "#dc2626", 4.0) +
                txt(b2.toX(1.5) - 4, b2.oy + 22, "x₀ = −", { size: 11.5, italic: true, bold: true, fill: "#dc2626", anchor: "end" }) +
                svgFrac(b2.toX(1.5) + 9, b2.oy + 22, "b", "2a", { size: 11.2, bold: true, fill: "#dc2626", barWidth: 17 }) +

                panelBox(510, 6, 244, 196, "3. Δ > 0: Trong trái – Ngoài cùng") +
                b3.axesSvg + plotFnPath((x) => 0.95 * (x - 0.6) * (x - 2.6), -0.3, 3.5, 80, b3, "#dc2626", 2.4) +
                dot(b3.toX(0.6), b3.oy, "#1e3a8a", 3.6) + dot(b3.toX(2.6), b3.oy, "#1e3a8a", 3.6) +
                txt(b3.toX(0.6), b3.oy - 8, "x₁", { size: 12, italic: true, anchor: "middle" }) +
                txt(b3.toX(2.6), b3.oy - 8, "x₂", { size: 12, italic: true, anchor: "middle" }) +
                txt(b3.toX(1.6), b3.toY(-0.55), "Trái dấu a", { size: 11.5, bold: true, fill: "#dc2626", anchor: "middle" }),
                b1.clipDef + b2.clipDef + b3.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Tam thức luôn dương ∀x ∈ ℝ:", formula: "$ax^2 + bx + c > 0, \\forall x \\in \\mathbb{R} \\Leftrightarrow a > 0, \\Delta < 0$<br>$ax^2 + bx + c \\ge 0, \\forall x \\in \\mathbb{R} \\Leftrightarrow a > 0, \\Delta \\le 0$", tone: "green" },
                { label: "Tam thức luôn âm ∀x ∈ ℝ:", formula: "$ax^2 + bx + c < 0, \\forall x \\in \\mathbb{R} \\Leftrightarrow a < 0, \\Delta < 0$<br>$ax^2 + bx + c \\le 0, \\forall x \\in \\mathbb{R} \\Leftrightarrow a < 0, \\Delta \\le 0$", tone: "red" }
            ], 760);
        },

        // SỬA TRIỆT ĐỂ HÌNH 10 (Bài 18): Vẽ đầy đủ dấu căn có gạch ngang trên đầu f(x) và g(x)!
        T10_C6_B18: function () {
            const svg = svgWrap(740, 192,
                panelBox(6, 6, 354, 180, "") +
                txt(116, 26, "1. Dạng 1:", { size: 13.5, bold: true, fill: "#1e3a8a", anchor: "end", noHalo: true }) +
                svgSqrt(122, 26, "f(x)", { size: 13.5, bold: true, fill: "#1e3a8a", bodyWidth: 27, noHalo: true }) +
                txt(163, 26, "=", { size: 13.5, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                svgSqrt(171, 26, "g(x)", { size: 13.5, bold: true, fill: "#1e3a8a", bodyWidth: 27, noHalo: true }) +

                `<rect x="24" y="46" width="318" height="62" rx="8" fill="#eff6ff" stroke="#2563eb" stroke-width="1.5"/>` +
                svgSqrt(38, 70, "f(x)", { size: 12.5, bold: true, fill: "#1e3a8a", bodyWidth: 25, noHalo: true }) +
                txt(76, 70, "=", { size: 12.5, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                svgSqrt(84, 70, "g(x)", { size: 12.5, bold: true, fill: "#1e3a8a", bodyWidth: 25, noHalo: true }) +
                txt(124, 70, "⇔  f(x) ≥ 0 (hoặc g(x) ≥ 0)", { size: 12.2, italic: true, bold: true, fill: "#1e3a8a", anchor: "start", noHalo: true }) +
                txt(183, 94, "và  f(x) = g(x)", { size: 13, italic: true, bold: true, fill: "#dc2626", anchor: "middle", noHalo: true }) +

                txt(183, 136, "Mẹo: Chọn bất phương trình bậc thấp hơn", { size: 12, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(183, 156, "giữa f(x) ≥ 0 và g(x) ≥ 0 để đặt điều kiện!", { size: 11.8, fill: "#334155", anchor: "middle" }) +

                panelBox(372, 6, 362, 180, "") +
                txt(494, 26, "2. Dạng 2:", { size: 13.5, bold: true, fill: "#1e3a8a", anchor: "end", noHalo: true }) +
                svgSqrt(500, 26, "f(x)", { size: 13.5, bold: true, fill: "#1e3a8a", bodyWidth: 27, noHalo: true }) +
                txt(540, 26, "= g(x)", { size: 13.5, italic: true, bold: true, fill: "#1e3a8a", anchor: "start", noHalo: true }) +

                `<rect x="390" y="46" width="326" height="62" rx="8" fill="#fef2f2" stroke="#dc2626" stroke-width="1.5"/>` +
                svgSqrt(454, 70, "f(x)", { size: 12.8, bold: true, fill: "#b91c1c", bodyWidth: 25, noHalo: true }) +
                txt(492, 70, "= g(x)  ⇔  g(x) ≥ 0", { size: 12.8, italic: true, bold: true, fill: "#b91c1c", anchor: "start", noHalo: true }) +
                txt(553, 94, "và  f(x) = [g(x)]²", { size: 13, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +

                txt(553, 136, "Lưu ý: Khi f(x) = [g(x)]² ≥ 0 thì tự động có f(x) ≥ 0,", { size: 11.8, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(553, 156, "chỉ cần đặt điều kiện g(x) ≥ 0 rồi thử lại nghiệm!", { size: 11.8, fill: "#334155", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Nhắc nhở quan trọng:", formula: "Sau khi bình phương hai vế, luôn đối chiếu điều kiện xác định (hoặc thử lại nghiệm) trước khi kết luận tập nghiệm $S$", tone: "blue" }
            ], 740);
        },

        T10_C6_BT: function () {
            const svg = svgWrap(580, 180,
                panelBox(6, 6, 568, 168, "Quy tắc xét dấu tích / thương nhị thức bậc nhất & tam thức bậc hai") +
                arrowLine(32, 112, 548, 112, "#0f172a", 1.5, null, false, 8) +
                dot(146, 112, "#1d4ed8", 4.0) + dot(290, 112, "#dc2626", 4.2) + dot(434, 112, "#059669", 4.0) +
                txt(146, 134, "x₁", { size: 13, italic: true, anchor: "middle" }) +
                txt(290, 134, "x₂ (mẫu = 0)", { size: 12, italic: true, fill: "#dc2626", anchor: "middle" }) +
                txt(434, 134, "x₃", { size: 13, italic: true, anchor: "middle" }) +
                txt(88, 94, "+", { size: 15, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(218, 94, "−", { size: 15, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(290, 94, "||", { size: 14, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(362, 94, "+", { size: 15, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(492, 94, "−", { size: 15, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(290, 62, "Qua nghiệm bội lẻ: ĐỔI DẤU  •  Qua nghiệm bội chẵn (mũ chẵn): KHÔNG ĐỔI DẤU", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "BPT chứa ẩn ở mẫu:", formula: "Tuyệt đối KHÔNG nhân chéo khử mẫu khi chưa biết dấu của mẫu; phải chuyển vế, quy đồng và lập bảng xét dấu", tone: "red" }
            ], 740);
        },

        T10_C7_B19: function () {
            const svg = svgWrap(580, 210,
                panelBox(6, 6, 568, 198, "Đường thẳng Δ qua M₀(x₀; y₀): Vectơ pháp tuyến n & Vectơ chỉ phương u") +
                `<line x1="64" y1="176" x2="364" y2="66" stroke="#1d4ed8" stroke-width="2.4"/>` +
                arrowLine(196, 128, 158, 44, "#dc2626", 2.5, null, false, 9.5) +
                arrowLine(196, 128, 286, 95, "#059669", 2.5, null, false, 9.5) +
                rightAngleMark(196, 128, 0.94, -0.34, -0.38, -0.92, 10, "#dc2626") +
                dot(196, 128, "#0f172a", 4.2) +
                txt(206, 146, "M₀(x₀; y₀)", { size: 13, italic: true, bold: true }) +
                svgVec(142, 66, "n", "", { size: 14, fill: "#dc2626" }) +
                txt(152, 66, " = (a; b)", { size: 12.5, italic: true, fill: "#dc2626" }) +
                svgVec(266, 86, "u", "", { size: 14, fill: "#059669" }) +
                txt(276, 86, " = (−b; a)", { size: 12.5, italic: true, fill: "#059669" }) +
                txt(356, 58, "Δ", { size: 14, italic: true, bold: true, fill: "#1d4ed8" }) +
                txt(462, 74, "Chuyển đổi VTPT ↔ VTCP:", { size: 12.5, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                svgVec(398, 106, "n", "", { size: 12.5, fill: "#059669" }) +
                txt(436, 106, "= (a; b) ⇒", { size: 12.2, italic: true, bold: true, fill: "#059669", anchor: "middle" }) +
                svgVec(474, 106, "u", "", { size: 12.5, fill: "#059669" }) +
                txt(484, 106, "= (−b; a)", { size: 12.2, italic: true, bold: true, fill: "#059669", anchor: "start" }) +

                svgVec(412, 136, "n", "", { size: 12.5, fill: "#dc2626" }) +
                txt(426, 136, "⊥", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle" }) +
                svgVec(440, 136, "u", "", { size: 12.5, fill: "#dc2626" }) +
                txt(454, 136, "(", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle" }) +
                svgVec(464, 136, "n", "", { size: 12.5, fill: "#dc2626" }) +
                txt(475, 136, "·", { size: 13, bold: true, fill: "#dc2626", anchor: "middle" }) +
                svgVec(486, 136, "u", "", { size: 12.5, fill: "#dc2626" }) +
                txt(496, 136, "= 0)", { size: 12.2, bold: true, fill: "#dc2626", anchor: "start" }) +

                txt(442, 174, "Đoạn chắn:", { size: 12.2, bold: true, fill: "#334155", anchor: "end" }) +
                svgFrac(458, 174, "x", "a", { size: 12.5, bold: true, fill: "#1e3a8a", barWidth: 16 }) +
                txt(475, 174, "+", { size: 12.5, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                svgFrac(492, 174, "y", "b", { size: 12.5, bold: true, fill: "#1e3a8a", barWidth: 16 }) +
                txt(506, 174, "= 1", { size: 12.5, bold: true, fill: "#1e3a8a", anchor: "start" })
            );
            return figureWithFormulas(svg, [
                { label: "PT Tổng quát:", formula: "$a(x - x_0) + b(y - y_0) = 0$<br>$ax + by + c = 0$ ($a^2 + b^2 > 0$)", tone: "red" },
                { label: "PT Tham số:", formula: "$\\begin{cases} x = x_0 + u_1 t \\\\ y = y_0 + u_2 t \\end{cases}$ ($t \\in \\mathbb{R}$)", tone: "green" }
            ], 740);
        },

        T10_C7_B20: function () {
            const svg = svgWrap(740, 206,
                panelBox(6, 6, 354, 194, "1. Góc giữa hai đường thẳng Δ₁ và Δ₂") +
                `<line x1="36" y1="164" x2="326" y2="82" stroke="#1d4ed8" stroke-width="2.1"/>` +
                `<line x1="36" y1="86" x2="326" y2="164" stroke="#059669" stroke-width="2.1"/>` +
                arrowLine(181, 124, 157, 52, "#1e40af", 2.3, null, false, 8.5) +
                arrowLine(181, 124, 209, 52, "#047857", 2.3, null, false, 8.5) +
                `<path d="M 223 112 A 44 44 0 0 1 223 136" fill="none" stroke="#dc2626" stroke-width="1.9"/>` +
                dot(181, 124, "#0f172a", 3.6) +
                txt(237, 129, "φ", { size: 14, italic: true, bold: true, fill: "#dc2626" }) +
                svgVec(145, 68, "n", "1", { size: 12.5, fill: "#1e40af" }) +
                svgVec(221, 68, "n", "2", { size: 12.5, fill: "#047857" }) +

                panelBox(372, 6, 362, 194, "2. Khoảng cách từ điểm M₀(x₀; y₀) đến Δ") +
                `<line x1="400" y1="164" x2="704" y2="142" stroke="#1d4ed8" stroke-width="2.3"/>` +
                `<line x1="544" y1="62" x2="551" y2="153" stroke="#dc2626" stroke-width="2.1" stroke-dasharray="4,3"/>` +
                rightAngleMark(551, 153, 0.997, -0.075, -0.075, -0.997, 9, "#dc2626") +
                dot(544, 62, "#059669", 4.2) + dot(551, 153, "#0f172a", 3.6) +
                txt(556, 66, "M₀(x₀; y₀)", { size: 13, italic: true, bold: true, fill: "#059669" }) +
                txt(558, 168, "H", { size: 13, italic: true }) +
                txt(562, 112, "d(M₀, Δ)", { size: 13, italic: true, bold: true, fill: "#dc2626" }) +
                txt(698, 134, "Δ: ax+by+c=0", { size: 12, italic: true, fill: "#1d4ed8", anchor: "end" })
            );
            return figureWithFormulas(svg, [
                { label: "Góc giữa hai đường thẳng:", formula: "$\\cos(\\Delta_1,\\Delta_2) = \\frac{|a_1a_2 + b_1b_2|}{\\sqrt{a_1^2+b_1^2}\\cdot\\sqrt{a_2^2+b_2^2}}$", tone: "blue" },
                { label: "Khoảng cách từ điểm đến đường thẳng:", formula: "$d(M_0, \\Delta) = \\frac{|ax_0 + by_0 + c|}{\\sqrt{a^2 + b^2}}$", tone: "red" }
            ], 740);
        },

        T10_C7_B21: function () {
            const cx = 195, cy = 114, R = 74;
            const ang = (-32 * Math.PI) / 180;
            const mx = cx + R * Math.cos(ang), my = cy + R * Math.sin(ang);
            const svg = svgWrap(580, 214,
                panelBox(6, 6, 568, 202, "Đường tròn (C) tâm I(a; b), bán kính R và Tiếp tuyến tại M₀") +
                `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#eff6ff" fill-opacity="0.5" stroke="#1d4ed8" stroke-width="2.2"/>` +
                `<line x1="${cx}" y1="${cy}" x2="${r2(mx)}" y2="${r2(my)}" stroke="#dc2626" stroke-width="1.9" stroke-dasharray="4,3"/>` +
                `<line x1="${r2(mx - 42 * Math.sin(ang))}" y1="${r2(my + 42 * Math.cos(ang))}" x2="${r2(mx + 48 * Math.sin(ang))}" y2="${r2(my - 48 * Math.cos(ang))}" stroke="#059669" stroke-width="2.2"/>` +
                dot(cx, cy, "#1e3a8a", 4.0) + dot(mx, my, "#059669", 4.2) +
                txt(cx - 10, cy + 16, "I(a; b)", { size: 13, italic: true, bold: true, fill: "#1e3a8a" }) +
                txt((cx + mx) / 2 - 4, (cy + my) / 2 - 8, "R", { size: 13.5, italic: true, bold: true, fill: "#dc2626" }) +
                txt(mx + 10, my + 4, "M₀(x₀; y₀)", { size: 12.5, italic: true, bold: true, fill: "#059669" }) +
                txt(442, 72, "Dạng khai triển:", { size: 13, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(442, 96, "x² + y² − 2ax − 2by + c = 0", { size: 12.5, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(442, 120, "Điều kiện: a² + b² − c > 0", { size: 12.5, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(412, 146, "Bán kính R =", { size: 12.5, italic: true, fill: "#059669", anchor: "end" }) +
                svgSqrt(417, 146, "a² + b² − c", { size: 12.5, bold: true, fill: "#059669", bodyWidth: 74 }) +
                txt(442, 174, "Tiếp xúc Δ ⇔ d(I, Δ) = R", { size: 12.5, italic: true, bold: true, fill: "#334155", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "PT Đường tròn:", formula: "$(x - a)^2 + (y - b)^2 = R^2$<br>$R = \\sqrt{a^2 + b^2 - c}$", tone: "blue" },
                { label: "Tiếp tuyến tại M₀(x₀; y₀):", formula: "$(a - x_0)(x - x_0) + (b - y_0)(y - y_0) = 0$<br>Dây cung: $AB = 2\\sqrt{R^2 - d^2(I, \\Delta)}$", tone: "green" }
            ], 740);
        },

        T10_C7_B22: function () {
            const b1 = makeCoordBox(22, 42, 212, 156, -4.2, 4.2, -3.0, 3.0);
            const b2 = makeCoordBox(274, 42, 212, 156, -4.2, 4.2, -3.0, 3.0);
            const b3 = makeCoordBox(526, 42, 212, 156, -1.5, 4.5, -3.2, 3.2);
            const a1 = 3.1, b1v = 2.0, c1 = Math.sqrt(a1 * a1 - b1v * b1v);
            const a2 = 1.6, b2v = 1.5, c2 = Math.sqrt(a2 * a2 + b2v * b2v);
            const hypR = (y) => a2 * Math.sqrt(1 + (y * y) / (b2v * b2v));
            const hypL = (y) => -hypR(y);
            const p3 = 1.4;

            const svg = svgWrap(760, 216,
                panelBox(6, 6, 242, 204, "1. Elip (E): MF₁ + MF₂ = 2a") +
                b1.axesSvg +
                `<ellipse cx="${r2(b1.ox)}" cy="${r2(b1.oy)}" rx="${r2(b1.toX(a1) - b1.ox)}" ry="${r2(b1.oy - b1.toY(b1v))}" fill="#eff6ff" fill-opacity="0.4" stroke="#1d4ed8" stroke-width="2.2"/>` +
                dot(b1.toX(-c1), b1.oy, "#dc2626", 3.6) + dot(b1.toX(c1), b1.oy, "#dc2626", 3.6) +
                txt(b1.toX(-c1), b1.oy + 15, "F₁", { size: 12, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(b1.toX(c1), b1.oy + 15, "F₂", { size: 12, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(b1.toX(a1) + 6, b1.oy - 5, "a", { size: 11.5, italic: true }) +
                txt(b1.ox - 8, b1.toY(b1v) - 4, "b", { size: 11.5, italic: true, anchor: "end" }) +

                panelBox(258, 6, 242, 204, "2. Hypebol (H): |MF₁ − MF₂| = 2a") +
                b2.axesSvg +
                `<path d="M ${r2(b2.toX(hypR(-2.8)))} ${r2(b2.toY(-2.8))} Q ${r2(b2.toX(a2 * 0.72))} ${r2(b2.oy)} ${r2(b2.toX(hypR(2.8)))} ${r2(b2.toY(2.8))}" fill="none" stroke="#059669" stroke-width="2.2" clip-path="url(#${b2.clipId})"/>` +
                `<path d="M ${r2(b2.toX(hypL(-2.8)))} ${r2(b2.toY(-2.8))} Q ${r2(b2.toX(-a2 * 0.72))} ${r2(b2.oy)} ${r2(b2.toX(hypL(2.8)))} ${r2(b2.toY(2.8))}" fill="none" stroke="#059669" stroke-width="2.2" clip-path="url(#${b2.clipId})"/>` +
                dot(b2.toX(-c2), b2.oy, "#dc2626", 3.6) + dot(b2.toX(c2), b2.oy, "#dc2626", 3.6) +
                txt(b2.toX(-c2), b2.oy + 15, "F₁", { size: 12, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(b2.toX(c2), b2.oy + 15, "F₂", { size: 12, italic: true, bold: true, fill: "#dc2626", anchor: "middle" }) +

                panelBox(510, 6, 244, 204, "3. Parabol (P): MF = d(M, Δ)") +
                b3.axesSvg +
                `<line x1="${r2(b3.toX(-p3 / 2))}" y1="${r2(b3.by)}" x2="${r2(b3.toX(-p3 / 2))}" y2="${r2(b3.by + b3.bh)}" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="4,3"/>` +
                `<path d="M ${r2(b3.toX(3.2))} ${r2(b3.toY(-3.0))} Q ${r2(b3.toX(-3.2))} ${r2(b3.oy)} ${r2(b3.toX(3.2))} ${r2(b3.toY(3.0))}" fill="none" stroke="#7c3aed" stroke-width="2.2" clip-path="url(#${b3.clipId})"/>` +
                dot(b3.toX(p3 / 2), b3.oy, "#dc2626", 3.8) +
                txt(b3.toX(p3 / 2) - 4, b3.oy + 22, "F(", { size: 11.2, italic: true, bold: true, fill: "#dc2626", anchor: "end" }) +
                svgFrac(b3.toX(p3 / 2) + 4, b3.oy + 22, "p", "2", { size: 10.8, bold: true, fill: "#dc2626", denItalic: false, barWidth: 12 }) +
                txt(b3.toX(p3 / 2) + 12, b3.oy + 22, "; 0)", { size: 11.2, italic: true, bold: true, fill: "#dc2626", anchor: "start" }) +
                txt(b3.toX(-p3 / 2) - 4, b3.by + 14, "Δ", { size: 12, italic: true, bold: true, fill: "#dc2626", anchor: "end" }),
                b1.clipDef + b2.clipDef + b3.clipDef
            );
            return figureWithFormulas(svg, [
                { label: "Elip (a > b > 0):", formula: "$\\frac{x^2}{a^2} + \\frac{y^2}{b^2} = 1$<br>$c^2 = a^2 - b^2$", tone: "blue" },
                { label: "Hypebol (a, b > 0):", formula: "$\\frac{x^2}{a^2} - \\frac{y^2}{b^2} = 1$<br>$c^2 = a^2 + b^2$", tone: "green" },
                { label: "Parabol (p > 0):", formula: "$y^2 = 2px$<br>Tiêu điểm $F\\left(\\frac{p}{2}; 0\\right)$", tone: "purple" }
            ], 760);
        },

        T10_C8_B23: function () {
            const svg = svgWrap(740, 198,
                panelBox(6, 6, 354, 186, "1. Quy tắc cộng (Phương án độc lập)") +
                `<rect x="26" y="78" width="78" height="44" rx="7" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/>` +
                txt(65, 104, "Công việc", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                arrowLine(104, 90, 178, 62, "#1d4ed8", 2.0) +
                arrowLine(104, 110, 178, 138, "#059669", 2.0) +
                `<rect x="178" y="42" width="158" height="38" rx="6" fill="#dbeafe" stroke="#1d4ed8"/>` +
                txt(257, 65, "Phương án 1: m cách", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                `<rect x="178" y="120" width="158" height="38" rx="6" fill="#d1fae5" stroke="#059669"/>` +
                txt(257, 143, "Phương án 2: n cách", { size: 12, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                txt(183, 180, "Tổng số cách = m + n", { size: 13, bold: true, fill: "#dc2626", anchor: "middle" }) +

                panelBox(372, 6, 362, 186, "2. Quy tắc nhân (Công đoạn liên tiếp)") +
                `<rect x="392" y="72" width="92" height="52" rx="7" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/>` +
                txt(438, 94, "Bước 1", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(438, 112, "m cách", { size: 12, italic: true, anchor: "middle", noHalo: true }) +
                arrowLine(484, 98, 526, 98, "#dc2626", 2.2) +
                `<rect x="526" y="72" width="92" height="52" rx="7" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/>` +
                txt(572, 94, "Bước 2", { size: 12, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                txt(572, 112, "n cách", { size: 12, italic: true, anchor: "middle", noHalo: true }) +
                arrowLine(618, 98, 652, 98, "#dc2626", 2.2) +
                `<rect x="652" y="72" width="64" height="52" rx="7" fill="#fef2f2" stroke="#dc2626" stroke-width="1.5"/>` +
                txt(684, 102, "Xong", { size: 12, bold: true, fill: "#b91c1c", anchor: "middle", noHalo: true }) +
                txt(553, 162, "Tổng số cách = m · n", { size: 13, bold: true, fill: "#dc2626", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Dấu hiệu Quy tắc CỘNG:", formula: "Bỏ 1 nhánh mà công việc VẪN xong<br>Số cách $= m + n$", tone: "blue" },
                { label: "Dấu hiệu Quy tắc NHÂN:", formula: "Bỏ 1 bước thì công việc CHƯA xong<br>Số cách $= m \\cdot n$", tone: "green" }
            ], 740);
        },

        T10_C8_B24: function () {
            const svg = svgWrap(760, 196,
                panelBox(6, 6, 240, 184, "1. Hoán vị (Pₙ)") +
                `<rect x="24" y="48" width="204" height="48" rx="7" fill="#eff6ff" stroke="#1d4ed8"/>` +
                txt(126, 69, "Lấy TẤT CẢ n phần tử", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(126, 87, "và SẮP XẾP THỨ TỰ", { size: 12, bold: true, fill: "#dc2626", anchor: "middle", noHalo: true }) +
                txt(126, 134, "Pₙ = n! = 1·2·...·n", { size: 14, italic: true, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(126, 162, "Casio: n SHIFT x!", { size: 11.5, fill: "#475569", anchor: "middle" }) +

                panelBox(256, 6, 248, 184, "2. Chỉnh hợp (Aₙᵏ)") +
                `<rect x="274" y="48" width="212" height="48" rx="7" fill="#ecfdf5" stroke="#059669"/>` +
                txt(380, 69, "Chọn k trong n phần tử", { size: 12, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                txt(380, 87, "CÓ SẮP XẾP THỨ TỰ", { size: 12, bold: true, fill: "#dc2626", anchor: "middle", noHalo: true }) +
                txt(364, 134, "Aₙᵏ =", { size: 13.8, italic: true, bold: true, fill: "#059669", anchor: "end" }) +
                svgFrac(402, 134, "n!", "(n − k)!", { size: 13.2, bold: true, fill: "#059669", barWidth: 52 }) +
                txt(380, 162, "Casio: n SHIFT × (nPr) k", { size: 11.5, fill: "#475569", anchor: "middle" }) +

                panelBox(514, 6, 240, 184, "3. Tổ hợp (Cₙᵏ)") +
                `<rect x="532" y="48" width="204" height="48" rx="7" fill="#fef2f2" stroke="#dc2626"/>` +
                txt(634, 69, "Chọn k trong n phần tử", { size: 12, bold: true, fill: "#991b1b", anchor: "middle", noHalo: true }) +
                txt(634, 87, "KHÔNG PHÂN BIỆT THỨ TỰ", { size: 12, bold: true, fill: "#1d4ed8", anchor: "middle", noHalo: true }) +
                txt(610, 134, "Cₙᵏ =", { size: 13.8, italic: true, bold: true, fill: "#dc2626", anchor: "end" }) +
                svgFrac(654, 134, "n!", "k!(n − k)!", { size: 13.2, bold: true, fill: "#dc2626", barWidth: 62 }) +
                txt(634, 162, "Casio: n SHIFT ÷ (nCr) k", { size: 11.5, fill: "#475569", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Tính chất đối xứng:", formula: "$C_n^k = C_n^{n-k}$", tone: "blue" },
                { label: "Công thức Pascal:", formula: "$C_{n-1}^{k-1} + C_{n-1}^k = C_n^k$", tone: "green" },
                { label: "Liên hệ chỉnh hợp:", formula: "$A_n^k = k! \\cdot C_n^k$", tone: "red" }
            ], 760);
        },

        T10_C8_B25: function () {
            const svg = svgWrap(580, 198,
                panelBox(6, 6, 568, 186, "Tam giác Pascal & Khai triển Nhị thức Newton (a + b)ⁿ với n = 4, 5") +
                txt(290, 52, "n = 0:                1", { size: 12.5, bold: true, anchor: "middle" }) +
                txt(290, 74, "n = 1:             1     1", { size: 12.5, bold: true, anchor: "middle" }) +
                txt(290, 96, "n = 2:          1     2     1", { size: 12.5, bold: true, anchor: "middle" }) +
                txt(290, 118, "n = 3:       1     3     3     1", { size: 12.5, bold: true, anchor: "middle" }) +
                txt(290, 142, "n = 4:    1     4     6     4     1", { size: 13.5, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(290, 166, "n = 5: 1     5    10    10     5     1", { size: 13.5, bold: true, fill: "#dc2626", anchor: "middle" })
            );
            return figureWithFormulas(svg, [
                { label: "Khai triển bậc 4:", formula: "$(a+b)^4 = a^4 + 4a^3b + 6a^2b^2 + 4ab^3 + b^4$", tone: "blue" },
                { label: "Khai triển bậc 5:", formula: "$(a+b)^5 = a^5 + 5a^4b + 10a^3b^2 + 10a^2b^3 + 5ab^4 + b^5$", tone: "red" }
            ], 740);
        },

        T10_C9_B26: function () {
            const svg = svgWrap(580, 192,
                panelBox(6, 6, 568, 180, "Không gian mẫu Ω, Biến cố A và Biến cố đối") +
                `<rect x="36" y="38" width="508" height="132" rx="10" fill="#f8fafc" stroke="#1e3a8a" stroke-width="1.6"/>` +
                txt(524, 58, "Ω", { size: 15, italic: true, bold: true, fill: "#1e3a8a" }) +
                `<circle cx="180" cy="104" r="52" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2.2"/>` +
                txt(180, 109, "Biến cố A", { size: 13.5, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(356, 96, "Biến cố đối ", { size: 13.5, bold: true, fill: "#dc2626", anchor: "end" }) +
                svgOverline(366, 96, "A", { size: 13.5, italic: true, bold: true, fill: "#dc2626", anchor: "middle", barWidth: 13 }) +
                txt(378, 96, " = Ω \\ A", { size: 13.5, bold: true, fill: "#dc2626", anchor: "start" }) +
                txt(374, 122, "n(A) + n(", { size: 13, italic: true, bold: true, fill: "#059669", anchor: "end" }) +
                svgOverline(382, 122, "A", { size: 13, italic: true, bold: true, fill: "#059669", anchor: "middle", barWidth: 12 }) +
                txt(390, 122, ") = n(Ω)", { size: 13, italic: true, bold: true, fill: "#059669", anchor: "start" })
            );
            return figureWithFormulas(svg, [
                { label: "Định nghĩa cổ điển:", formula: "$P(A) = \\frac{n(A)}{n(\\Omega)}$<br>$0 \\le P(A) \\le 1$", tone: "blue" },
                { label: "Biến cố đối:", formula: "$P(\\overline{A}) = 1 - P(A)$<br>$P(\\emptyset) = 0$; $P(\\Omega) = 1$", tone: "red" }
            ], 740);
        },

        T10_C9_B27: function () {
            const svg = svgWrap(740, 188,
                panelBox(6, 6, 728, 176, "Quy trình 3 bước tính xác suất theo định nghĩa cổ điển") +
                `<rect x="26" y="52" width="208" height="90" rx="8" fill="#eff6ff" stroke="#2563eb" stroke-width="1.5"/>` +
                txt(130, 76, "Bước 1: Đếm n(Ω)", { size: 13, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                txt(130, 98, "Mô tả không gian mẫu Ω", { size: 11.8, anchor: "middle", noHalo: true }) +
                txt(130, 118, "Tính tổng số kết quả có thể", { size: 11.5, fill: "#475569", anchor: "middle", noHalo: true }) +
                arrowLine(234, 97, 266, 97, "#2563eb", 2.2) +

                `<rect x="266" y="52" width="208" height="90" rx="8" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/>` +
                txt(370, 76, "Bước 2: Đếm n(A) hoặc đối", { size: 12.5, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                txt(370, 98, "Dùng quy tắc đếm / Cₙᵏ / Aₙᵏ", { size: 11.8, anchor: "middle", noHalo: true }) +
                txt(370, 118, "Có “ít nhất 1” → xét biến cố đối", { size: 11.5, bold: true, fill: "#dc2626", anchor: "middle", noHalo: true }) +
                arrowLine(474, 97, 506, 97, "#059669", 2.2) +

                `<rect x="506" y="52" width="208" height="90" rx="8" fill="#fef2f2" stroke="#dc2626" stroke-width="1.5"/>` +
                txt(610, 76, "Bước 3: Tính P(A)", { size: 13, bold: true, fill: "#b91c1c", anchor: "middle", noHalo: true }) +
                txt(600, 104, "P(A) =", { size: 12.8, italic: true, bold: true, fill: "#dc2626", anchor: "end", noHalo: true }) +
                svgFrac(628, 104, "n(A)", "n(Ω)", { size: 12.2, bold: true, fill: "#dc2626", barWidth: 34, noHalo: true }) +
                txt(630, 132, "hoặc P(A) = 1 − P(", { size: 11.6, italic: true, anchor: "end", noHalo: true }) +
                svgOverline(638, 132, "A", { size: 11.6, italic: true, anchor: "middle", barWidth: 10, noHalo: true }) +
                txt(645, 132, ")", { size: 11.6, italic: true, anchor: "start", noHalo: true })
            );
            return figureWithFormulas(svg, [
                { label: "Dấu hiệu dùng biến cố đối:", formula: "Gặp cụm từ “ít nhất một...”, “không quá...”, “khác nhau đôi một” $\\Rightarrow$ Tính $n(\\overline{A})$ rồi lấy $P(A) = 1 - \\frac{n(\\overline{A})}{n(\\Omega)}$", tone: "green" }
            ], 740);
        },

        T10_C9_BT: function () {
            return PRESETS.T10_C9_B27();
        },

        T10_CD: function () {
            const svg = svgWrap(740, 198,
                panelBox(6, 6, 236, 186, "1. Hệ PT bậc nhất 3 ẩn") +
                txt(124, 62, "Dạng tam giác / Gauss:", { size: 12, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                txt(124, 88, "a₁x + b₁y + c₁z = d₁", { size: 12, italic: true, anchor: "middle" }) +
                txt(124, 110, "       b₂y + c₂z = d₂", { size: 12, italic: true, anchor: "middle" }) +
                txt(124, 132, "              c₃z = d₃", { size: 12, italic: true, anchor: "middle" }) +
                txt(124, 164, "Khử dần ẩn từ dưới lên", { size: 11.8, bold: true, fill: "#059669", anchor: "middle" }) +

                panelBox(252, 6, 236, 186, "2. Phương pháp Quy nạp") +
                txt(370, 62, "Chứng minh P(n) đúng ∀n ≥ n₀:", { size: 12, bold: true, fill: "#065f46", anchor: "middle" }) +
                txt(370, 90, "• Bước 1: Kiểm tra với n = n₀", { size: 12, anchor: "middle" }) +
                txt(370, 114, "• Bước 2: Giả sử đúng với n = k", { size: 12, anchor: "middle" }) +
                txt(370, 138, "Chứng minh đúng với n = k + 1", { size: 12, bold: true, fill: "#dc2626", anchor: "middle" }) +

                panelBox(498, 6, 236, 186, "3. Tâm sai e của Conic") +
                txt(564, 62, "e =", { size: 12.5, italic: true, bold: true, fill: "#7c3aed", anchor: "end" }) +
                svgFrac(598, 62, "MF", "d(M, Δ)", { size: 11.4, bold: true, fill: "#7c3aed", barWidth: 46 }) +
                txt(630, 62, "=", { size: 12.5, bold: true, fill: "#7c3aed", anchor: "middle" }) +
                svgFrac(648, 62, "c", "a", { size: 12, bold: true, fill: "#7c3aed", barWidth: 16 }) +
                txt(616, 90, "• 0 < e < 1: Đường Elip", { size: 12, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                txt(616, 114, "• e = 1: Đường Parabol", { size: 12, bold: true, fill: "#059669", anchor: "middle" }) +
                txt(616, 138, "• e > 1: Đường Hypebol", { size: 12, bold: true, fill: "#dc2626", anchor: "middle" }) +
                txt(622, 168, "Đường chuẩn: x = ±", { size: 11.8, italic: true, anchor: "end" }) +
                svgFrac(638, 168, "a", "e", { size: 11.6, bold: true, fill: "#0f172a", barWidth: 14 })
            );
            return figureWithFormulas(svg, [
                { label: "Nhị thức Newton tổng quát:", formula: "$(a + b)^n = \\sum_{k=0}^n C_n^k a^{n-k} b^k$<br>Số hạng tổng quát: $T_{k+1} = C_n^k a^{n-k} b^k$", tone: "purple" },
                { label: "Định nghĩa thống nhất Conic:", formula: "$\\frac{MF}{d(M, \\Delta)} = e$<br>$e < 1$: Elip; $e = 1$: Parabol; $e > 1$: Hypebol", tone: "blue" }
            ], 740);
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


        ,
        T10_C1: [
            function () {
                return svgWrap(230, 136,
                    `<circle cx="92" cy="64" r="40" fill="#3b82f6" fill-opacity="0.22" stroke="#1d4ed8" stroke-width="1.8"/>` +
                    `<circle cx="138" cy="64" r="40" fill="#10b981" fill-opacity="0.22" stroke="#059669" stroke-width="1.8"/>` +
                    txt(74, 68, "A", { size: 14, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle" }) +
                    txt(156, 68, "B", { size: 14, italic: true, bold: true, fill: "#065f46", anchor: "middle" }) +
                    txt(115, 124, "n(A ∪ B) = n(A) + n(B) − n(A ∩ B)", { size: 10.5, bold: true, fill: "#dc2626", anchor: "middle" }));
            },
            function () {
                return svgWrap(230, 136,
                    arrowLine(18, 66, 212, 66, "#0f172a", 1.4, null, false, 7.5) +
                    `<line x1="68" y1="66" x2="162" y2="66" stroke="#1d4ed8" stroke-width="3.2"/>` +
                    txt(68, 71, "[", { size: 17, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                    txt(162, 71, "]", { size: 17, bold: true, fill: "#1d4ed8", anchor: "middle" }) +
                    txt(68, 88, "a", { size: 12, italic: true, anchor: "middle" }) +
                    txt(162, 88, "b", { size: 12, italic: true, anchor: "middle" }) +
                    txt(115, 118, "Biểu diễn & tìm tham số trên trục số", { size: 10.5, bold: true, fill: "#1e3a8a", anchor: "middle" }));
            }
        ],
        T10_C2: [
            function () {
                const box = makeCoordBox(30, 16, 178, 102, 0, 5, 0, 4, { xLabel: "x", yLabel: "y" });
                return svgWrap(230, 138, box.axesSvg +
                    `<polygon points="${box.toX(0)},${box.toY(0)} ${box.toX(4)},${box.toY(0)} ${box.toX(3)},${box.toY(2.2)} ${box.toX(1)},${box.toY(3.3)} ${box.toX(0)},${box.toY(3.3)}" fill="#10b981" fill-opacity="0.25" stroke="#059669" stroke-width="1.8"/>` +
                    dot(box.toX(3), box.toY(2.2), "#dc2626", 3.8) +
                    txt(box.toX(3) + 6, box.toY(2.2), "Đỉnh max", { size: 10.5, bold: true, fill: "#dc2626" }), box.clipDef);
            },
            function () {
                const box = makeCoordBox(30, 16, 178, 102, 0, 5, 0, 4, { xLabel: "x", yLabel: "y" });
                return svgWrap(230, 138, box.axesSvg +
                    `<polygon points="${box.toX(1.2)},${box.toY(2.8)} ${box.toX(3.8)},${box.toY(0.8)} ${box.toX(4.6)},${box.toY(3.6)}" fill="#3b82f6" fill-opacity="0.22" stroke="#1d4ed8" stroke-width="1.7"/>` +
                    dot(box.toX(1.2), box.toY(2.8), "#059669", 3.8) +
                    txt(box.toX(1.2) + 6, box.toY(2.8) - 4, "Chi phí min", { size: 10.2, bold: true, fill: "#059669" }), box.clipDef);
            }
        ],
        T10_C3: [
            function () {
                return svgWrap(230, 138,
                    `<line x1="20" y1="114" x2="210" y2="114" stroke="#334155" stroke-width="1.6"/>` +
                    `<polygon points="154,114 184,114 184,32 154,32" fill="#dbeafe" stroke="#1e3a8a" stroke-width="1.5"/>` +
                    `<line x1="40" y1="114" x2="154" y2="32" stroke="#dc2626" stroke-width="1.8" stroke-dasharray="4,3"/>` +
                    txt(48, 106, "α", { size: 12, italic: true, bold: true, fill: "#dc2626" }) +
                    txt(194, 76, "h", { size: 13, italic: true, bold: true, fill: "#1d4ed8" }) +
                    txt(98, 129, "Đo chiều cao công trình", { size: 10.5, bold: true, fill: "#1e3a8a", anchor: "middle" }));
            },
            function () {
                return svgWrap(230, 138,
                    `<polygon points="34,110 194,110 132,34" fill="#ecfdf5" stroke="#059669" stroke-width="1.8"/>` +
                    dot(34, 110, "#1d4ed8", 3.4) + dot(194, 110, "#dc2626", 3.4) + dot(132, 34, "#059669", 3.4) +
                    txt(24, 116, "A", { size: 12, italic: true }) + txt(200, 116, "B", { size: 12, italic: true }) + txt(132, 26, "C", { size: 12, italic: true, anchor: "middle" }) +
                    txt(115, 129, "Đo khoảng cách bằng Định lí Côsin", { size: 10.2, bold: true, fill: "#065f46", anchor: "middle" }));
            }
        ],
        T10_C4: [
            function () {
                return svgWrap(230, 138,
                    arrowLine(42, 102, 158, 102, "#1d4ed8", 2.2, null, false, 8) +
                    arrowLine(42, 102, 92, 36, "#059669", 2.2, null, false, 8) +
                    arrowLine(42, 102, 208, 36, "#dc2626", 2.5, null, false, 9) +
                    `<polyline points="92,36 208,36 158,102" fill="none" stroke="#64748b" stroke-dasharray="3,2"/>` +
                    svgVec(106, 122, "F", "1", { size: 11.5, fill: "#1d4ed8" }) +
                    svgVec(54, 66, "F", "2", { size: 11.5, fill: "#059669" }) +
                    svgVec(142, 64, "F", "", { size: 12.5, fill: "#dc2626" }));
            },
            function () {
                return svgWrap(230, 138,
                    `<line x1="22" y1="106" x2="208" y2="106" stroke="#334155" stroke-width="1.5"/>` +
                    `<rect x="44" y="84" width="38" height="22" rx="3" fill="#dbeafe" stroke="#1e3a8a" stroke-width="1.4"/>` +
                    arrowLine(82, 95, 168, 48, "#dc2626", 2.2, null, false, 8) +
                    arrowLine(82, 95, 184, 95, "#059669", 2.0, "4,3", false, 8) +
                    svgVec(144, 52, "F", "", { size: 12, fill: "#dc2626" }) +
                    svgVec(156, 118, "d", "", { size: 12, fill: "#059669" }) +
                    txt(115, 24, "Công của lực: A = F·d·cosα", { size: 10.8, bold: true, fill: "#1e3a8a", anchor: "middle" }));
            }
        ],
        T10_C5: [
            function () {
                return svgWrap(230, 134,
                    arrowLine(18, 108, 212, 108, "#0f172a", 1.3, null, false, 7) +
                    `<rect x="78" y="34" width="66" height="22" fill="#d1fae5" stroke="#059669" stroke-width="1.6"/>` +
                    `<line x1="111" y1="34" x2="111" y2="56" stroke="#047857" stroke-width="2"/>` +
                    `<rect x="46" y="70" width="132" height="22" fill="#fee2e2" stroke="#dc2626" stroke-width="1.6"/>` +
                    `<line x1="111" y1="70" x2="111" y2="92" stroke="#b91c1c" stroke-width="2"/>` +
                    txt(115, 24, "s₁ < s₂ ⇒ Mẫu 1 ổn định hơn", { size: 10.8, bold: true, fill: "#059669", anchor: "middle" }));
            },
            function () {
                return svgWrap(230, 134,
                    arrowLine(18, 86, 212, 86, "#0f172a", 1.3, null, false, 7) +
                    `<rect x="66" y="42" width="94" height="32" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.7"/>` +
                    `<line x1="112" y1="42" x2="112" y2="74" stroke="#dc2626" stroke-width="2"/>` +
                    dot(32, 58, "#dc2626", 4.0) + dot(196, 58, "#dc2626", 4.0) +
                    txt(115, 114, "Phát hiện ngoại lệ bằng 1,5ΔQ", { size: 10.5, bold: true, fill: "#dc2626", anchor: "middle" }));
            }
        ],
        T10_C6: [
            function () {
                const box = makeCoordBox(30, 16, 178, 102, -2.5, 2.5, 0, 3.6, { xLabel: "x", yLabel: "y" });
                const f = (x) => 3.0 - 0.65 * x * x;
                return svgWrap(230, 138, box.axesSvg + plotFnPath(f, -2.15, 2.15, 60, box, "#dc2626", 2.3) +
                    dot(box.toX(0), box.toY(3.0), "#1d4ed8", 3.8) +
                    txt(box.toX(0) + 8, box.toY(3.0) - 2, "Đỉnh I", { size: 11, bold: true, fill: "#1e3a8a" }), box.clipDef);
            },
            function () {
                const box = makeCoordBox(30, 16, 178, 102, 0, 5, 0, 4, { xLabel: "x", yLabel: "R(x)" });
                const f = (x) => -0.5 * (x - 2.5) * (x - 2.5) + 3.3;
                return svgWrap(230, 138, box.axesSvg + plotFnPath(f, 0.2, 4.8, 60, box, "#059669", 2.3) +
                    dot(box.toX(2.5), box.toY(3.3), "#dc2626", 3.8) +
                    txt(box.toX(2.5) + 6, box.toY(3.3) - 2, "Max", { size: 11, bold: true, fill: "#dc2626" }), box.clipDef);
            }
        ],
        T10_C7: [
            function () {
                const box = makeCoordBox(30, 16, 178, 102, -3.5, 3.5, -2.4, 2.4, { xLabel: "x", yLabel: "y" });
                return svgWrap(230, 138, box.axesSvg +
                    `<ellipse cx="${r2(box.ox)}" cy="${r2(box.oy)}" rx="${r2(box.toX(2.7) - box.ox)}" ry="${r2(box.oy - box.toY(1.7))}" fill="#eff6ff" fill-opacity="0.45" stroke="#1d4ed8" stroke-width="2"/>` +
                    dot(box.toX(-2.1), box.oy, "#dc2626", 3.3) + dot(box.toX(2.1), box.oy, "#dc2626", 3.3), box.clipDef);
            },
            function () {
                return svgWrap(230, 138,
                    `<circle cx="115" cy="68" r="46" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/>` +
                    `<line x1="28" y1="36" x2="202" y2="100" stroke="#dc2626" stroke-width="1.9"/>` +
                    dot(115, 68, "#1e3a8a", 3.5) +
                    txt(115, 130, "Vùng phủ sóng hình tròn (C)", { size: 10.5, bold: true, fill: "#1e3a8a", anchor: "middle" }));
            }
        ],
        T10_C8: [
            function () {
                return svgWrap(230, 136,
                    `<rect x="26" y="44" width="38" height="44" rx="5" fill="#dbeafe" stroke="#1d4ed8"/>` +
                    `<rect x="74" y="44" width="38" height="44" rx="5" fill="#dbeafe" stroke="#1d4ed8"/>` +
                    `<rect x="122" y="44" width="38" height="44" rx="5" fill="#d1fae5" stroke="#059669"/>` +
                    `<rect x="170" y="44" width="38" height="44" rx="5" fill="#fee2e2" stroke="#dc2626"/>` +
                    txt(45, 71, "a", { size: 14, italic: true, bold: true, anchor: "middle", noHalo: true }) +
                    txt(93, 71, "b", { size: 14, italic: true, bold: true, anchor: "middle", noHalo: true }) +
                    txt(141, 71, "c", { size: 14, italic: true, bold: true, anchor: "middle", noHalo: true }) +
                    txt(189, 71, "d", { size: 14, italic: true, bold: true, anchor: "middle", noHalo: true }) +
                    txt(115, 114, "Lập số / mật khẩu bằng Quy tắc nhân", { size: 10.5, bold: true, fill: "#1e3a8a", anchor: "middle" }));
            },
            function () {
                return svgWrap(230, 136,
                    `<circle cx="115" cy="62" r="40" fill="#ecfdf5" stroke="#059669" stroke-width="1.8"/>` +
                    txt(115, 58, "Chọn k từ n", { size: 11.5, bold: true, fill: "#065f46", anchor: "middle", noHalo: true }) +
                    txt(115, 76, "Cₙᵏ  hoặc  Aₙᵏ", { size: 12.5, italic: true, bold: true, fill: "#dc2626", anchor: "middle", noHalo: true }) +
                    txt(115, 122, "Phân biệt có / không thứ tự", { size: 10.5, bold: true, fill: "#1e3a8a", anchor: "middle" }));
            }
        ],
        T10_C9: [
            function () {
                return svgWrap(230, 136,
                    `<rect x="24" y="20" width="182" height="86" rx="8" fill="#f8fafc" stroke="#1e3a8a" stroke-width="1.5"/>` +
                    `<circle cx="88" cy="63" r="30" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.8"/>` +
                    txt(88, 67, "A", { size: 14, italic: true, bold: true, fill: "#1e3a8a", anchor: "middle", noHalo: true }) +
                    txt(160, 67, "Ω \\ A", { size: 12.5, bold: true, fill: "#dc2626", anchor: "middle" }) +
                    txt(66, 122, "P(A) =", { size: 10.5, italic: true, bold: true, fill: "#059669", anchor: "end" }) +
                    svgFrac(86, 122, "n(A)", "n(Ω)", { size: 10, bold: true, fill: "#059669", barWidth: 28 }) +
                    txt(106, 122, "= 1 − P(", { size: 10.5, italic: true, bold: true, fill: "#059669", anchor: "start" }) +
                    svgOverline(153, 122, "A", { size: 10.5, italic: true, bold: true, fill: "#059669", anchor: "middle", barWidth: 9 }) +
                    txt(159, 122, ")", { size: 10.5, italic: true, bold: true, fill: "#059669", anchor: "start" }));
            }
        ],
        T10_CD: [
            function () {
                return svgWrap(230, 136,
                    `<rect x="26" y="22" width="178" height="84" rx="8" fill="#f5f3ff" stroke="#7c3aed" stroke-width="1.5"/>` +
                    txt(115, 48, "Gauss 3 ẩn • Quy nạp", { size: 11.5, bold: true, fill: "#5b21b6", anchor: "middle", noHalo: true }) +
                    txt(136, 74, "Tâm sai Conic: e =", { size: 11.5, italic: true, bold: true, fill: "#1d4ed8", anchor: "end", noHalo: true }) +
                    svgFrac(152, 74, "c", "a", { size: 11.2, bold: true, fill: "#1d4ed8", barWidth: 14, noHalo: true }) +
                    txt(115, 94, "(a + b)ⁿ tổng quát", { size: 11.5, italic: true, fill: "#059669", anchor: "middle", noHalo: true }));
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
            ? `<svg class="ms-mm-conn" viewBox="0 0 700 28" width="100%" style="max-width:700px;height:28px;display:block;margin:0 auto;">
                <path d="M 350 0 C 350 14, 175 10, 175 28" fill="none" stroke="#2563eb" stroke-width="2.2"/>
                <path d="M 350 0 C 350 14, 525 10, 525 28" fill="none" stroke="#059669" stroke-width="2.2"/>
              </svg>`
            : `<svg class="ms-mm-conn" viewBox="0 0 720 28" width="100%" style="max-width:720px;height:28px;display:block;margin:0 auto;">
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
            <div class="ms-mm-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(${cols === 3 ? '220px' : '290px'},1fr));gap:10px;">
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


        ,
        T10_C1_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY TOÁN 10 – CHƯƠNG 1: MỆNH ĐỀ VÀ TẬP HỢP",
                "Mệnh đề kéo theo, tương đương, kí hiệu ∀, ∃ & Các phép toán tập hợp",
                [
                    {
                        title: "1. Mệnh đề & Phủ định (Bài 1)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { text: "Mệnh đề: câu khẳng định hoặc đúng hoặc sai (không vừa đúng vừa sai)" },
                            { key: true, text: "Phủ định: $\\overline{\\forall x \\in X, P(x)} \\equiv \\exists x \\in X, \\overline{P(x)}$" },
                            { text: "$P \\Rightarrow Q$ chỉ sai khi $P$ đúng, $Q$ sai ($P$: ĐK đủ, $Q$: ĐK cần)" }
                        ]
                    },
                    {
                        title: "2. Tập hợp & Các phép toán (Bài 2)", color: "#059669", bg: "#ecfdf5", keyCol: "#065f46", keyBg: "#ecfdf5",
                        items: [
                            { text: "Giao $A \\cap B$ (và); Hợp $A \\cup B$ (hoặc); Hiệu $A ∖ B$ ($\\in A, \\notin B$)" },
                            { key: true, text: "Công thức đếm: $n(A \\cup B) = n(A) + n(B) - n(A \\cap B)$" },
                            { text: "Tập con $\\mathbb{R}$: $(a; b), [a; b], [a; b), (a; b], (-\\infty; b], [a; +\\infty)$" }
                        ]
                    }
                ]
            );
        },
        T10_C2_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY TOÁN 10 – CHƯƠNG 2: HỆ BPT BẬC NHẤT HAI ẨN",
                "Biểu diễn miền nghiệm trên Oxy & Bài toán tối ưu tuyến tính",
                [
                    {
                        title: "1. BPT bậc nhất hai ẩn (Bài 3)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#1e3a8a", keyBg: "#eff6ff",
                        items: [
                            { text: "Dạng $ax + by \\le c$ ($a^2 + b^2 \\ne 0$); đường bờ $d: ax + by = c$" },
                            { key: true, text: "Thử điểm $M_0(x_0; y_0) \\notin d$: đúng $\\Rightarrow$ lấy nửa mp chứa $M_0$" }
                        ]
                    },
                    {
                        title: "2. Hệ BPT & Tối ưu (Bài 4)", color: "#059669", bg: "#ecfdf5", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { text: "Miền nghiệm của hệ là giao các miền nghiệm từng BPT" },
                            { key: true, text: "$F(x; y) = mx + ny$ trên đa giác lồi đạt $\\max, \\min$ tại các ĐỈNH" }
                        ]
                    }
                ]
            );
        },
        T10_C3_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY TOÁN 10 – CHƯƠNG 3: HỆ THỨC LƯỢNG TAM GIÁC",
                "Giá trị lượng giác 0° đến 180° – Định lí Côsin, Sin & Diện tích",
                [
                    {
                        title: "1. Giá trị lượng giác (Bài 5)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#1e3a8a", keyBg: "#eff6ff",
                        items: [
                            { key: true, text: "Góc bù: $\\sin(180^\\circ - \\alpha) = \\sin\\alpha$, $\\cos(180^\\circ - \\alpha) = -\\cos\\alpha$" },
                            { text: "$\\sin^2\\alpha + \\cos^2\\alpha = 1$; $\\tan\\alpha \\cdot \\cot\\alpha = 1$" }
                        ]
                    },
                    {
                        title: "2. Hệ thức lượng △ABC (Bài 6)", color: "#059669", bg: "#ecfdf5", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { key: true, text: "Côsin: $a^2 = b^2 + c^2 - 2bc\\cos A$; Sin: $\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C} = 2R$" },
                            { key: true, text: "Diện tích: $S = \\frac{1}{2}bc\\sin A = \\frac{abc}{4R} = pr = \\sqrt{p(p-a)(p-b)(p-c)}$" }
                        ]
                    }
                ]
            );
        },
        T10_C4_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY TOÁN 10 – CHƯƠNG 4: VECTƠ",
                "Phép toán hình học – Tọa độ Oxy & Tích vô hướng",
                [
                    {
                        title: "1. Phép toán hình học (Bài 7, 8, 9)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { key: true, text: "Ba điểm: $\\overrightarrow{AB}+\\overrightarrow{BC}=\\overrightarrow{AC}$; HBH: $\\overrightarrow{AB}+\\overrightarrow{AD}=\\overrightarrow{AC}$" },
                            { text: "Trung điểm $I$: $\\overrightarrow{MA}+\\overrightarrow{MB}=2\\overrightarrow{MI}$; Trọng tâm $G$: $\\overrightarrow{MA}+\\overrightarrow{MB}+\\overrightarrow{MC}=3\\overrightarrow{MG}$" }
                        ]
                    },
                    {
                        title: "2. Tọa độ Oxy & Tích vô hướng (Bài 10, 11)", color: "#059669", bg: "#ecfdf5", keyCol: "#065f46", keyBg: "#ecfdf5",
                        items: [
                            { text: "$\\overrightarrow{AB} = (x_B-x_A; y_B-y_A)$; $AB = \\sqrt{(x_B-x_A)^2+(y_B-y_A)^2}$" },
                            { key: true, text: "$\\overrightarrow{u}\\cdot\\overrightarrow{v} = x_1x_2+y_1y_2$; $\\overrightarrow{u}\\perp\\overrightarrow{v} \\Leftrightarrow x_1x_2+y_1y_2=0$" }
                        ]
                    }
                ]
            );
        },
        T10_C5_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY TOÁN 10 – CHƯƠNG 5: THỐNG KÊ KHÔNG GHÉP NHÓM",
                "Số gần đúng – Xu thế trung tâm & Độ phân tán",
                [
                    {
                        title: "1. Sai số & Xu thế trung tâm (Bài 12, 13)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#1e3a8a", keyBg: "#eff6ff",
                        items: [
                            { text: "$\\Delta_a = |\\overline{a}-a| \\le d$; $\\delta_a = \\frac{\\Delta_a}{|a|}$" },
                            { key: true, text: "Trung bình $\\overline{x}$, Trung vị $M_e = Q_2$, Tứ phân vị $Q_1, Q_2, Q_3$, Mốt $M_o$" }
                        ]
                    },
                    {
                        title: "2. Độ phân tán & Ngoại lệ (Bài 14)", color: "#059669", bg: "#ecfdf5", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { key: true, text: "$R = x_{\\max}-x_{\\min}$; $\\Delta_Q = Q_3 - Q_1$; $s^2 = \\frac{1}{n}\\sum(x_i-\\overline{x})^2$" },
                            { text: "Ngoại lệ: $x > Q_3 + 1{,}5\\Delta_Q$ hoặc $x < Q_1 - 1{,}5\\Delta_Q$" }
                        ]
                    }
                ]
            );
        },
        T10_C6_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY TOÁN 10 – CHƯƠNG 6: HÀM SỐ & TAM THỨC BẬC HAI",
                "Hàm số bậc hai – Dấu tam thức & Phương trình quy về bậc hai",
                [
                    {
                        title: "1. Hàm số & Parabol (Bài 15, 16)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#1e3a8a", keyBg: "#eff6ff",
                        items: [
                            { key: true, text: "$y = ax^2+bx+c$ ($a\\ne 0$): Đỉnh $I\\left(-\\frac{b}{2a}; -\\frac{\\Delta}{4a}\\right)$, trục $x = -\\frac{b}{2a}$" },
                            { text: "$a > 0$: bề lõm lên; $a < 0$: bề lõm xuống" }
                        ]
                    },
                    {
                        title: "2. Dấu tam thức & PT căn (Bài 17, 18)", color: "#059669", bg: "#ecfdf5", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { text: "Tam thức $\\Delta > 0$: Trong trái dấu $a$ – Ngoài cùng dấu $a$" },
                            { key: true, text: "$\\sqrt{A} = B \\Leftrightarrow B \\ge 0$ và $A = B^2$" }
                        ]
                    }
                ]
            );
        },
        T10_C7_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY TOÁN 10 – CHƯƠNG 7: TỌA ĐỘ TRONG MẶT PHẲNG OXY",
                "Đường thẳng – Đường tròn & Ba đường Conic",
                [
                    {
                        title: "1. Đường thẳng & Đường tròn (Bài 19, 20, 21)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { key: true, text: "$d(M_0, \\Delta) = \\frac{|ax_0+by_0+c|}{\\sqrt{a^2+b^2}}$; $\\cos(\\Delta_1,\\Delta_2) = \\frac{|a_1a_2+b_1b_2|}{\\sqrt{a_1^2+b_1^2}\\sqrt{a_2^2+b_2^2}}$" },
                            { text: "$(C): (x-a)^2+(y-b)^2 = R^2$; $R = \\sqrt{a^2+b^2-c}$" }
                        ]
                    },
                    {
                        title: "2. Ba đường Conic (Bài 22)", color: "#059669", bg: "#ecfdf5", keyCol: "#065f46", keyBg: "#ecfdf5",
                        items: [
                            { key: true, text: "Elip: $\\frac{x^2}{a^2}+\\frac{y^2}{b^2}=1$; Hypebol: $\\frac{x^2}{a^2}-\\frac{y^2}{b^2}=1$; Parabol: $y^2=2px$" }
                        ]
                    }
                ]
            );
        },
        T10_C8_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY TOÁN 10 – CHƯƠNG 8: ĐẠI SỐ TỔ HỢP",
                "Quy tắc đếm – Hoán vị, Chỉnh hợp, Tổ hợp & Nhị thức Newton",
                [
                    {
                        title: "1. Đếm & Chọn phần tử (Bài 23, 24)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { text: "Quy tắc cộng ($m+n$); Quy tắc nhân ($m\\cdot n$)" },
                            { key: true, text: "$P_n = n!$; $A_n^k = \\frac{n!}{(n-k)!}$ (có thứ tự); $C_n^k = \\frac{n!}{k!(n-k)!}$ (không thứ tự)" }
                        ]
                    },
                    {
                        title: "2. Nhị thức Newton (Bài 25)", color: "#059669", bg: "#ecfdf5", keyCol: "#065f46", keyBg: "#ecfdf5",
                        items: [
                            { key: true, text: "$(a+b)^4 = a^4+4a^3b+6a^2b^2+4ab^3+b^4$" },
                            { text: "$(a+b)^5 = a^5+5a^4b+10a^3b^2+10a^2b^3+5ab^4+b^5$" }
                        ]
                    }
                ]
            );
        },
        T10_C9_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY TOÁN 10 – CHƯƠNG 9: XÁC SUẤT CỔ ĐIỂN",
                "Không gian mẫu – Biến cố & Quy tắc biến cố đối",
                [
                    {
                        title: "1. Không gian mẫu & Biến cố (Bài 26)", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#1e3a8a", keyBg: "#eff6ff",
                        items: [
                            { text: "Không gian mẫu $\\Omega$, biến cố $A \\subset \\Omega$, biến cố đối $\\overline{A} = \\Omega ∖ A$" },
                            { key: true, text: "$P(A) = \\frac{n(A)}{n(\\Omega)}$ ($0 \\le P(A) \\le 1$)" }
                        ]
                    },
                    {
                        title: "2. Thực hành tính xác suất (Bài 27)", color: "#059669", bg: "#ecfdf5", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { key: true, text: "Quy tắc biến cố đối: $P(A) = 1 - P(\\overline{A})$" },
                            { text: "Kết hợp quy tắc đếm, $P_n, A_n^k, C_n^k$ để đếm $n(\\Omega)$ và $n(A)$" }
                        ]
                    }
                ]
            );
        },
        T10_CD_MAP: function () {
            return renderHybridMindmap(
                "SƠ ĐỒ TƯ DUY CHUYÊN ĐỀ HỌC TẬP TOÁN 10",
                "Hệ 3 ẩn Gauss – Quy nạp & Nhị thức Newton tổng quát – Ba đường Conic",
                [
                    {
                        title: "1. Hệ 3 ẩn & Quy nạp", color: "#1d4ed8", bg: "#eff6ff", keyCol: "#1e3a8a", keyBg: "#eff6ff",
                        items: [
                            { text: "Khử Gauss đưa hệ 3 ẩn về dạng tam giác trên rồi thế ngược" },
                            { key: true, text: "Quy nạp: Kiểm tra $n = n_0$ $\\Rightarrow$ Giả sử đúng $n = k$ $\\Rightarrow$ Chứng minh đúng $n = k + 1$" }
                        ]
                    },
                    {
                        title: "2. Nhị thức Newton & Tâm sai Conic", color: "#059669", bg: "#ecfdf5", keyCol: "#b91c1c", keyBg: "#fef2f2",
                        items: [
                            { key: true, text: "$(a+b)^n = \\sum_{k=0}^n C_n^k a^{n-k} b^k$ ($T_{k+1} = C_n^k a^{n-k} b^k$)" },
                            { text: "Tâm sai $e = \\frac{MF}{d(M,\\Delta)} = \\frac{c}{a}$ ($e<1$: Elip, $e=1$: Parabol, $e>1$: Hypebol)" }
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
            const gradeHint = String(input.grade || (input.lesson_id && String(input.lesson_id).match(/^T(\d{2})_/)?.[1]) || "");
            if (gradeHint !== "10" && gradeHint !== "11") {
                const mBai = title.match(/bài\s*(\d+)\b/i);
                if (mBai) {
                    const mapByNum12 = {
                        1: "T12_C1_B1", 2: "T12_C1_B2", 3: "T12_C1_B3", 4: "T12_C1_B4", 5: "T12_C1_B5",
                        6: "T12_C2_B6", 7: "T12_C2_B7", 8: "T12_C2_B8",
                        9: "T12_C3_B9", 10: "T12_C3_B10",
                        11: "T12_C4_B11", 12: "T12_C4_B12", 13: "T12_C4_B13",
                        14: "T12_C5_B14", 15: "T12_C5_B15", 16: "T12_C5_B16", 17: "T12_C5_B17",
                        18: "T12_C6_B18", 19: "T12_C6_B19"
                    };
                    if (mapByNum12[Number(mBai[1])]) return mapByNum12[Number(mBai[1])];
                }
                const mEnd = title.match(/cuối\s*chương\s*(VI|IV|V|III|II|I|1|2|3|4|5|6)\b/i);
                if (mEnd) {
                    const rm = { "I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6 };
                    const cNum = rm[mEnd[1].toUpperCase()];
                    if (cNum && PRESETS[`T12_C${cNum}_BT`]) return `T12_C${cNum}_BT`;
                }
            }
        }
        return null;
    }

    function resolveChapterKey(input) {
        const s = typeof input === "string"
            ? input
            : String((input && (input.chapter_map_preset || input.chapter_id || input.id || input.title)) || "");
        if (/T10_CD/i.test(s) || /chuyên\s*đề/i.test(s)) return "T10_CD";
        const mFull = s.match(/T(10|11|12)_C(\d)/i);
        if (mFull) return `T${mFull[1]}_C${mFull[2]}`;
        const g = (input && typeof input === "object" && input.grade) ? String(input.grade) : "12";
        const mCh = s.match(/(?:CHUONG[-_\s]*|CHƯƠNG\s*)(\d)/i);
        return mCh ? `T${g}_C${mCh[1]}` : null;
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

    // =========================================================================
    // BỘ QUY TẮC MATHTYPE CHUẨN v4.2 (TỰ ĐỘNG ÁP DỤNG TOÀN TRANG WEB):
    // 1. Mũi tên vectơ (.mt-vec) kéo dài bao trùm TRỌN VẸN 1, 2 hay nhiều chữ cái (a, AB, AC')
    // 2. Dấu gạch trị tuyệt đối / độ dài vectơ (.mt-abs-vec) cao PHỦ LÊN TRÊN cả mũi tên vectơ
    // 3. Tách riêng tóm tắt & mô hình thực tế cho từng chương Toán 10 (không lẫn chương khác)
    // 4. Bảo vệ chuẩn MathType cho \iff, \leftrightarrow, \triangle, \mathbb{N}^* và ℝ ∖ A
    // =========================================================================
    function injectStrictMathTypeCss() {
        try {
            if (typeof document === "undefined" || !document.head) return;
            const prev = document.getElementById("mt-vec-abs-strict-css");
            if (prev) prev.remove();
            const st = document.createElement("style");
            st.id = "mt-vec-abs-strict-css";
            st.textContent = `
                /* 1. Cỡ chữ MathType cân đối, dễ đọc ngang bằng chữ Text xung quanh */
                .mt-eq {
                    font-family: 'Times New Roman', Times, serif !important;
                    font-size: 13.5pt !important;
                    line-height: 1.5;
                    white-space: nowrap;
                }
                .mt-eq.mt-eq-long {
                    white-space: normal;
                }
                .mt-frac {
                    font-size: 0.96em !important;
                }
                .mt-frac .mt-frac {
                    font-size: 0.84em !important;
                }
                .mt-sqrt {
                    font-size: 1em !important;
                }
                .mt-sub, .mt-sup {
                    font-size: 0.72em !important;
                }

                /* 2. Dấu mũi tên vectơ co giãn tự động bao trùm trọn vẹn 1, 2 hay nhiều chữ cái */
                .mt-vec {
                    position: relative !important;
                    display: inline-block !important;
                    font-family: 'Times New Roman', Times, serif !important;
                    font-size: 1em !important;
                    font-weight: 700 !important;
                    font-style: normal !important;
                    padding: 0.44em 0.14em 0 0.08em !important;
                    margin: 0 0.06em !important;
                    min-width: 0.78em !important;
                    text-align: center !important;
                    line-height: 1.0 !important;
                    vertical-align: baseline !important;
                    white-space: nowrap !important;
                }
                .mt-vec::before {
                    content: "" !important;
                    position: absolute !important;
                    top: 0.18em !important;
                    left: 0.04em !important;
                    right: 4px !important;
                    height: 1.25px !important;
                    background: currentColor !important;
                    border: none !important;
                }
                .mt-vec::after {
                    content: "" !important;
                    position: absolute !important;
                    top: calc(0.18em - 2.15px) !important;
                    right: -0.5px !important;
                    width: 0 !important;
                    height: 0 !important;
                    border-top: 2.75px solid transparent !important;
                    border-bottom: 2.75px solid transparent !important;
                    border-left: 5.2px solid currentColor !important;
                }

                /* 3. Dấu gạch đứng độ dài vectơ |AB|, |a| vượt hẳn lên trên mũi tên vectơ */
                .mt-abs-vec {
                    position: relative !important;
                    display: inline-flex !important;
                    align-items: baseline !important;
                    vertical-align: baseline !important;
                    border: none !important;
                    padding: 0.24em 0.28em 0.12em 0.28em !important;
                    margin: 0 0.10em !important;
                    line-height: 1.0 !important;
                    white-space: nowrap !important;
                }
                .mt-abs-vec::before,
                .mt-abs-vec::after {
                    content: "" !important;
                    position: absolute !important;
                    top: -0.04em !important;
                    bottom: -0.06em !important;
                    width: 1.35px !important;
                    background: currentColor !important;
                }
                .mt-abs-vec::before { left: 0.06em !important; }
                .mt-abs-vec::after { right: 0.06em !important; }

                /* 4. Kí hiệu góc có mũ nón phủ trọn trên tên góc (xOM, BAC, ABC) chuẩn SGK Việt Nam */
                .mt-angle-hat {
                    position: relative !important;
                    display: inline-block !important;
                    font-family: 'Times New Roman', Times, serif !important;
                    font-style: italic !important;
                    font-weight: normal !important;
                    padding: 0.44em 0.08em 0 0.08em !important;
                    line-height: 1.0 !important;
                    vertical-align: baseline !important;
                    white-space: nowrap !important;
                }
                .mt-angle-hat::before {
                    content: "" !important;
                    position: absolute !important;
                    top: 0.08em !important;
                    left: 0.04em !important;
                    right: 0.04em !important;
                    height: 0.28em !important;
                    background: no-repeat center / 100% 100% url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 8' preserveAspectRatio='none'%3E%3Cpolyline points='1,7 12,1.2 23,7' fill='none' stroke='%230f172a' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") !important;
                }

                /* 5. Dấu ngoặc () và [] cân đối chuẩn đường cơ sở (baseline) cho a + (-b) và cos(u, v) */
                .mt-delim-wrap {
                    display: inline-flex !important;
                    align-items: stretch !important;
                    vertical-align: baseline !important;
                    margin: 0 0.06em !important;
                    white-space: nowrap !important;
                }
                .mt-delim-mid {
                    display: inline-flex !important;
                    align-items: center !important;
                    padding: 0.04em 0.05em !important;
                    line-height: 1.05 !important;
                }
                .mt-delim-l, .mt-delim-r {
                    display: inline-block !important;
                    width: 0.36em !important;
                    min-height: 1.35em !important;
                    flex-shrink: 0 !important;
                    background-repeat: no-repeat !important;
                    background-size: 100% 100% !important;
                    background-position: center !important;
                }
                .mt-paren-l {
                    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 36' preserveAspectRatio='none'%3E%3Cpath d='M8.5,1 C2,8 2,28 8.5,35' fill='none' stroke='%230f172a' stroke-width='1.45' stroke-linecap='round'/%3E%3C/svg%3E") !important;
                }
                .mt-paren-r {
                    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 36' preserveAspectRatio='none'%3E%3Cpath d='M1.5,1 C8,8 8,28 1.5,35' fill='none' stroke='%230f172a' stroke-width='1.45' stroke-linecap='round'/%3E%3C/svg%3E") !important;
                }
                .mt-brack-l {
                    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 36' preserveAspectRatio='none'%3E%3Cpath d='M8.5,1.5 L2.5,1.5 L2.5,34.5 L8.5,34.5' fill='none' stroke='%230f172a' stroke-width='1.45' stroke-linecap='square'/%3E%3C/svg%3E") !important;
                }
                .mt-brack-r {
                    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 36' preserveAspectRatio='none'%3E%3Cpath d='M1.5,1.5 L7.5,1.5 L7.5,34.5 L1.5,34.5' fill='none' stroke='%230f172a' stroke-width='1.45' stroke-linecap='square'/%3E%3C/svg%3E") !important;
                }

                .mt-frac .mt-vec {
                    font-size: 0.90em !important;
                }
                .mt-frac .mt-abs-vec {
                    padding: 0.20em 0.22em 0.10em 0.22em !important;
                }

                /* Phân cấp kí hiệu đầu dòng rõ ràng (cấp 1: • | nhóm đồng cấp: ▸ | cấp con: ◦) */
                .mt-sub-item {
                    display: block;
                    margin: 4px 0 3px 16px;
                    padding-left: 16px;
                    text-indent: -16px;
                    line-height: 1.72;
                }
                .mt-sub-mark {
                    display: inline-block;
                    width: 16px;
                    text-indent: 0;
                    font-weight: 700;
                    color: #1d4ed8;
                }
                .mt-cat-equal {
                    display: block;
                    margin: 6px 0 3px 14px;
                    padding-left: 16px;
                    text-indent: -16px;
                    line-height: 1.72;
                }
                .mt-cat-equal .mt-sub-mark {
                    color: #0f766e;
                }
                .mt-cat-leaf {
                    display: block;
                    margin: 2px 0 2px 30px;
                    padding-left: 15px;
                    text-indent: -15px;
                    line-height: 1.66;
                }
                .mt-cat-leaf .mt-sub-mark {
                    color: #475569;
                }

                /* 6. Quy tắc co giãn hình vẽ SVG & Sơ đồ tư duy tối ưu cho điện thoại (Responsive Mobile) */
                .ms-fig-block {
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                }
                .ms-svg-wrap {
                    width: 100%;
                    max-width: 100%;
                    box-sizing: border-box;
                    text-align: center;
                }
                .ms-svg-fig {
                    width: 100%;
                    height: auto;
                    display: block;
                    margin: 4px auto;
                }
                .ms-fm-line {
                    white-space: normal;
                    word-break: keep-all;
                    overflow-wrap: normal;
                }
                .ms-mobile-pan-hint {
                    display: none;
                    font-family: 'Be Vietnam Pro', 'Segoe UI', sans-serif;
                    font-size: 11px;
                    color: #2563eb;
                    background: #eff6ff;
                    border: 1px solid #bfdbfe;
                    border-radius: 6px;
                    padding: 3px 8px;
                    margin: 0 auto 6px;
                    width: fit-content;
                }
                @media (max-width: 640px) {
                    .mt-eq, .ms-fm-body .mt-eq {
                        font-size: 12.2pt !important;
                    }
                    .ms-svg-wrap {
                        overflow-x: auto;
                        -webkit-overflow-scrolling: touch;
                        padding-bottom: 4px;
                    }
                    .ms-svg-fig {
                        max-width: 100% !important;
                        height: auto !important;
                    }
                    .ms-svg-fig.ms-svg-wide {
                        min-width: 520px !important;
                        max-width: none !important;
                    }
                    .ms-mobile-pan-hint {
                        display: block;
                    }
                    .ms-mindmap {
                        padding: 8px !important;
                    }
                    .ms-mm-conn {
                        display: none !important;
                    }
                    .ms-mm-grid {
                        grid-template-columns: minmax(0, 1fr) !important;
                        gap: 8px !important;
                        margin-top: 8px !important;
                    }
                    .ms-mindmap ul {
                        padding-left: 18px !important;
                        font-size: 11.2pt !important;
                        line-height: 1.6 !important;
                    }
                    .ms-fm-strip {
                        grid-template-columns: minmax(0, 1fr) !important;
                        gap: 7px !important;
                    }
                }
            `;
            document.head.appendChild(st);
        } catch (_) {}
    }

    function wrapVectorAbsoluteBarsInSegment(eqHtml) {
        if (!eqHtml || eqHtml.indexOf("mt-vec") === -1 || eqHtml.indexOf("|") === -1) return eqHtml;
        const parts = eqHtml.split("|");
        if (parts.length < 3) return eqHtml;
        let out = parts[0];
        let i = 1;
        while (i < parts.length) {
            if (i + 1 < parts.length) {
                const seg = parts[i];
                const plain = seg.replace(/<[^>]+>/g, "");
                const openSpans = (seg.match(/<span\b/gi) || []).length;
                const closeSpans = (seg.match(/<\/span>/gi) || []).length;
                const isValidVecNorm = seg.indexOf('class="mt-vec"') !== -1
                    && !/[=;{}⇒⇔]/.test(plain)
                    && !/<br\b/i.test(seg)
                    && openSpans === closeSpans;
                if (isValidVecNorm) {
                    out += `<span class="mt-abs-vec">${seg.trim()}</span>` + parts[i + 1];
                    i += 2;
                    continue;
                }
            }
            out += "|" + parts[i];
            i += 1;
        }
        return out;
    }

    function stretchTallDelimitersInSegment(eqHtml) {
        if (!eqHtml || (!/[()]/.test(eqHtml) && !/[\[\]]/.test(eqHtml))) return eqHtml;
        if (!/mt-(?:frac|vec|abs-vec|sqrt|angle-hat)/.test(eqHtml)) return eqHtml;
        const tokens = eqHtml.split(/(<[^>]+>|[()\[\]])/g);
        const stack = [];
        for (let i = 0; i < tokens.length; i++) {
            const tk = tokens[i];
            if (tk === "(" || tk === "[") {
                stack.push({ idx: i, ch: tk });
            } else if ((tk === ")" || tk === "]") && stack.length > 0) {
                const top = stack[stack.length - 1];
                if ((top.ch === "(" && tk === ")") || (top.ch === "[" && tk === "]")) {
                    stack.pop();
                    const inner = tokens.slice(top.idx + 1, i).join("");
                    if (/mt-(?:frac|vec|abs-vec|sqrt|angle-hat)/.test(inner)) {
                        const isParen = top.ch === "(";
                        tokens[top.idx] = `<span class="mt-delim-wrap"><span class="mt-delim-l ${isParen ? "mt-paren-l" : "mt-brack-l"}"></span><span class="mt-delim-mid">`;
                        tokens[i] = `</span><span class="mt-delim-r ${isParen ? "mt-paren-r" : "mt-brack-r"}"></span></span>`;
                    }
                }
            }
        }
        return tokens.join("");
    }

    function upgradeAngleSymbolsAndDelimsInHtml(htmlStr) {
        if (!htmlStr) return htmlStr;
        let out = htmlStr.replace(/<span class="mt-sym">∠<\/span>\s*<span class="mt-var">([^<]+)<\/span>/g, '<span class="mt-angle-hat">$1</span>');
        out = out.replace(/∠\s*([A-Za-z]{2,4})\b/g, '<span class="mt-angle-hat">$1</span>');
        const marker = '<span class="mt-eq">';
        let res = "";
        let pos = 0;
        while (pos < out.length) {
            const start = out.indexOf(marker, pos);
            if (start === -1) {
                res += out.slice(pos);
                break;
            }
            res += out.slice(pos, start);
            let depth = 0;
            let endTag = -1;
            const tagRx = /<\/?span\b[^>]*>/gi;
            tagRx.lastIndex = start;
            let m;
            while ((m = tagRx.exec(out)) !== null) {
                if (/^<\/span>/i.test(m[0])) {
                    depth--;
                    if (depth === 0) {
                        endTag = m.index + m[0].length;
                        break;
                    }
                } else {
                    depth++;
                }
            }
            if (endTag !== -1) {
                const inner = out.slice(start + marker.length, endTag - 7);
                const fixedInner = stretchTallDelimitersInSegment(wrapVectorAbsoluteBarsInSegment(inner));
                const plainLen = fixedInner.replace(/<[^>]+>/g, "").trim().length;
                const openTag = plainLen > 42 ? '<span class="mt-eq mt-eq-long">' : marker;
                res += openTag + fixedInner + "</span>";
                pos = endTag;
            } else {
                res += marker;
                pos = start + marker.length;
            }
        }
        return res;
    }

    // Tách các ý công thức cốt lõi chuẩn sư phạm:
    // - Giữ "Khi đó:" cùng dòng với "Định nghĩa trên nửa đường tròn đơn vị:" và bỏ dấu "-" đầu dòng
    // - Tập con của R: Khoảng, Đoạn, Nửa khoảng cùng cấp ngang hàng (kí hiệu ▸), các tập cụ thể thụt gọn dưới nhóm (kí hiệu ◦)
    // - Quy tắc ba điểm: tách rõ 2 loại Quy tắc tổng (nối đuôi) và Quy tắc hiệu (chung gốc), có khoảng cách sau dấu ":"
    function splitDenseLectureLines(htmlStr) {
        if (!htmlStr) return htmlStr;
        const protectedBlocks = [];
        let s = htmlStr.replace(/<svg\b[\s\S]*?<\/svg>|<img\b[^>]*>|<table\b[\s\S]*?<\/table>/gi, function (blk) {
            const id = protectedBlocks.length;
            protectedBlocks.push(blk);
            return `\uE301${id}\uE302`;
        });

        // 1. Giữ "Khi đó:" cùng dòng với "Định nghĩa trên nửa đường tròn đơn vị:" và bỏ dấu "-" thừa
        s = s.replace(/(<br\s*\/?>|\n|\s)+[-–—•◦▸]\s*(Khi đó\s*:)/gi, " $2");
        s = s.replace(/\.\s*[-–—]\s*(Khi đó\s*:)/gi, ". $1");

        // 2. Xử lý riêng "Quy tắc ba điểm": tách thành 2 loại rõ ràng (Quy tắc tổng & Quy tắc hiệu) với khoảng cách chuẩn sau ":"
        if (/Quy tắc ba điểm\s*:/i.test(s) && s.indexOf("mt-sub-item") === -1) {
            const idxQ = s.search(/Quy tắc ba điểm\s*:/i);
            const colonIdx = s.indexOf(":", idxQ);
            if (colonIdx !== -1) {
                const head = s.slice(0, colonIdx + 1);
                const rest = s.slice(colonIdx + 1).trim();
                const semiSplit = rest.split(/;\s+/);
                if (semiSplit.length >= 2) {
                    const part1 = semiSplit[0].replace(/;$/, "").trim();
                    const part2 = semiSplit.slice(1).join("; ").trim();
                    const p1Tagged = part1.replace(/^(Quy tắc tổng[^:]*:)\s*/i, "$1 ");
                    const p2Tagged = part2.replace(/^(Quy tắc hiệu[^:]*:)\s*/i, "$1 ");
                    s = `${head}<span class="mt-sub-item"><span class="mt-sub-mark">◦</span>${p1Tagged}</span><span class="mt-sub-item"><span class="mt-sub-mark">◦</span>${p2Tagged}</span>`;
                }
            }
        }

        // 3. Xử lý riêng "Các tập con thường dùng của ℝ": Khoảng, Đoạn, Nửa khoảng cùng cấp ngang hàng (kí hiệu ▸)
        if (/Các tập con thường dùng của\s*(?:<span[^>]*>)?ℝ(?:<\/span>)?/i.test(s) && s.indexOf("mt-cat-equal") === -1) {
            const headMatch = s.match(/^([\s\S]*?Các tập con thường dùng của\s*(?:<span[^>]*>)?ℝ(?:<\/span>)?[^:]*:)\s*([\s\S]*)$/i);
            if (headMatch) {
                const head = headMatch[1];
                const body = headMatch[2].trim();
                const catSplit = body.split(/(?=(?:<strong>|<b>)?(?:Khoảng|Đoạn|Nửa khoảng)\s*[:\.])/i);
                if (catSplit.length >= 2) {
                    const blocks = catSplit.map(sec => {
                        const tSec = sec.trim();
                        if (!tSec) return "";
                        const cPos = tSec.indexOf(":");
                        if (cPos === -1) {
                            return `<span class="mt-cat-equal"><span class="mt-sub-mark">▸</span>${tSec}</span>`;
                        }
                        const catTitle = tSec.slice(0, cPos + 1).trim();
                        const itemsStr = tSec.slice(cPos + 1).trim();
                        const subItems = itemsStr.split(/;\s+/).map(x => x.trim().replace(/;$/, "")).filter(Boolean);
                        let out = `<span class="mt-cat-equal"><span class="mt-sub-mark">▸</span>${catTitle}</span>`;
                        subItems.forEach(item => {
                            out += `<span class="mt-cat-leaf"><span class="mt-sub-mark">◦</span>${item}</span>`;
                        });
                        return out;
                    }).filter(Boolean).join("");
                    s = head + blocks;
                }
            }
        }

        // 4. Với các công thức song song phân tách bởi "; " khác (tránh đụng "Khi đó:" và tránh chạy lặp)
        if (s.indexOf("mt-sub-item") === -1 && s.indexOf("mt-cat-equal") === -1) {
            let pDepth = 0;
            let tagOpen = false;
            const semiPositions = [];
            let firstColonEnd = -1;
            for (let i = 0; i < s.length; i++) {
                const ch = s[i];
                if (ch === "<") tagOpen = true;
                else if (ch === ">") tagOpen = false;
                else if (!tagOpen) {
                    if (ch === "(" || ch === "[") pDepth++;
                    else if ((ch === ")" || ch === "]") && pDepth > 0) pDepth--;
                    else if (ch === ":" && pDepth === 0 && firstColonEnd === -1 && i < 160 && s[i + 1] === " ") {
                        firstColonEnd = i;
                    } else if (ch === ";" && pDepth === 0 && s[i + 1] === " ") {
                        const nextSlice = s.slice(i + 2, i + 48);
                        if (/^(?:<span class="mt-eq|<strong|<b\b|\$)/.test(nextSlice)) {
                            semiPositions.push(i);
                        }
                    }
                }
            }

            if (semiPositions.length > 0) {
                const breakFirstAfterColon = firstColonEnd !== -1 && semiPositions[0] > firstColonEnd;
                const head = breakFirstAfterColon ? s.slice(0, firstColonEnd + 1) : "";
                const bodyStart = breakFirstAfterColon ? firstColonEnd + 2 : 0;
                const parts = [];
                let cur = bodyStart;
                semiPositions.forEach(pos => {
                    if (pos >= cur) {
                        parts.push(s.slice(cur, pos + 1).trim());
                        cur = pos + 2;
                    }
                });
                const tail = s.slice(cur).trim();
                if (tail) parts.push(tail);

                if (breakFirstAfterColon && parts.length >= 2) {
                    s = head + parts.map(p => `<span class="mt-sub-item"><span class="mt-sub-mark">◦</span>${p}</span>`).join("");
                } else if (!breakFirstAfterColon && parts.length >= 2) {
                    s = parts[0] + parts.slice(1).map(p => `<span class="mt-sub-item"><span class="mt-sub-mark">◦</span>${p}</span>`).join("");
                }
            }
        }

        // Đảm bảo luôn có khoảng cách thoáng sau dấu ":" khi theo sau là công thức MathType
        s = s.replace(/:\s*(?=<span class="mt-eq")/g, ": ");

        if (protectedBlocks.length > 0) {
            s = s.replace(/\uE301(\d+)\uE302/g, (_, idx) => protectedBlocks[Number(idx)] || "");
        }
        return s;
    }

    function installGrade10RuntimePatches() {
        try {
            injectStrictMathTypeCss();

            if (typeof global.convertLatexToMathTypeFormat === "function" && !global.convertLatexToMathTypeFormat._mtV46Patched) {
                const origMt = global.convertLatexToMathTypeFormat;
                global.convertLatexToMathTypeFormat = function (inputStr, isSolutionMode, qObj) {
                    let s = String(inputStr || "");
                    s = s.replace(/\\{1,2}iff(?![a-zA-Z])/g, "\\Leftrightarrow");
                    s = s.replace(/\\{1,2}leftrightarrow(?![a-zA-Z])/g, "↔");
                    s = s.replace(/\\{1,2}triangle(?![a-zA-Z])/g, "△");
                    s = s.replace(/(\\mathbb\{N\}|ℕ)\s*\^\s*(?:\{\s*\*\s*\}|\*)/g, "$1^{∗}");
                    s = s.replace(/(\\mathbb\{[RNZQ]\}|[ℝℕℤℚ])\s*\\{1,2}setminus\s*([A-Z]\b)/g, "$1 ∖ $2");
                    const rendered = origMt(s, isSolutionMode, qObj);
                    return upgradeAngleSymbolsAndDelimsInHtml(rendered);
                };
                global.convertLatexToMathTypeFormat._mtV46Patched = true;
            }

            if (typeof global.formatLectureMathType === "function" && !global.formatLectureMathType._mtV46Patched) {
                const origFmt = global.formatLectureMathType;
                global.formatLectureMathType = function (rawText, preserveSteps) {
                    let s = String(rawText || "");
                    s = s.replace(/\\{1,2}iff(?![a-zA-Z])/g, "\\Leftrightarrow");
                    s = s.replace(/\\{1,2}leftrightarrow(?![a-zA-Z])/g, "↔");
                    s = s.replace(/\\{1,2}triangle(?![a-zA-Z])/g, "△");
                    s = s.replace(/(\\mathbb\{N\}|ℕ)\s*\^\s*(?:\{\s*\*\s*\}|\*)/g, "$1^{∗}");
                    s = s.replace(/(\\mathbb\{[RNZQ]\}|[ℝℕℤℚ])\s*\\{1,2}setminus\s*([A-Z]\b)/g, "$1 ∖ $2");
                    const rendered = upgradeAngleSymbolsAndDelimsInHtml(origFmt(s, preserveSteps));
                    return preserveSteps !== false ? splitDenseLectureLines(rendered) : rendered;
                };
                global.formatLectureMathType._mtV46Patched = true;
            }

            if (typeof global.assignGrade10BundleToChapters === "function" && !global.assignGrade10BundleToChapters._chV41Patched) {
                global.assignGrade10BundleToChapters = function (bundleObj) {
                    if (!bundleObj || typeof bundleObj !== "object") return false;
                    global.CURRENT_TOAN10_DATA = bundleObj;
                    const tree = (typeof CURRICULUM_TREE !== "undefined" ? CURRICULUM_TREE : global.CURRICULUM_TREE) || {};
                    const chList = tree["10"]?.chapters || [];
                    const allDetails = Array.isArray(bundleObj.lesson_details) ? bundleObj.lesson_details : [];
                    const chMap = (bundleObj.chapters && typeof bundleObj.chapters === "object") ? bundleObj.chapters : null;
                    if (!global.LECTURE_CHAPTER_STORE) global.LECTURE_CHAPTER_STORE = {};
                    let assignedAny = false;
                    chList.forEach(ch => {
                        const chNumMatch = String(ch.id || "").match(/_C(\d+)$/i);
                        const chNum = chNumMatch ? chNumMatch[1] : "";
                        const isCd = /_CD$/i.test(String(ch.id || ""));
                        const matchedLessons = allDetails.filter(ld => {
                            const lid = String(ld?.lesson_id || "");
                            if (!lid) return false;
                            if (isCd) return /^T10_CD/i.test(lid);
                            return chNum ? new RegExp(`^T10_C${chNum}_`, "i").test(lid) : false;
                        });
                        const own = chMap && chMap[ch.id] ? chMap[ch.id] : null;
                        global.LECTURE_CHAPTER_STORE[ch.id] = {
                            grade: "10",
                            chapter_id: ch.id,
                            title: (own && own.title) || ch.title,
                            summary: (own && own.summary) || ch.title,
                            summary_theory: (own && Array.isArray(own.summary_theory)) ? own.summary_theory : [],
                            practical_models: (own && Array.isArray(own.practical_models)) ? own.practical_models : [],
                            lesson_details: matchedLessons
                        };
                        assignedAny = true;
                    });
                    return assignedAny;
                };
                global.assignGrade10BundleToChapters._chV41Patched = true;
                if (global.CURRENT_TOAN10_DATA) {
                    global.assignGrade10BundleToChapters(global.CURRENT_TOAN10_DATA);
                    if (typeof global.renderLecturesTreePanel === "function") {
                        try { global.renderLecturesTreePanel(true); } catch (_) {}
                    }
                }
            }
        } catch (_) {}
    }

    injectStrictMathTypeCss();
    if (typeof document !== "undefined") {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", installGrade10RuntimePatches);
        } else {
            installGrade10RuntimePatches();
        }
        setTimeout(installGrade10RuntimePatches, 0);
    }

    global.MATH_SVG_ENGINE = {
        version: "4.6-council-2x5-2rounds-verified",
        listPresets: function () { return Object.keys(PRESETS); },
        listChapterMaps: function () { return Object.keys(CHAPTER_MAPS); },
        hasPreset: function (input) { return Boolean(resolvePresetKey(input)); },
        hasChapterMap: function (input) {
            const key = resolveChapterKey(input);
            return Boolean(key && CHAPTER_MAPS[`${key}_MAP`]);
        },
        render: function (input) {
            const key = resolvePresetKey(input);
            if (key && typeof PRESETS[key] === "function") return PRESETS[key]();
            if (input && typeof input === "object" && input.svg_spec) return renderFromParamSpec(input.svg_spec);
            return "";
        },
        renderChapterMap: function (input) {
            const key = resolveChapterKey(input);
            const fn = key ? CHAPTER_MAPS[`${key}_MAP`] : null;
            return typeof fn === "function" ? fn() : "";
        },
        renderPracticalModel: function (input, modelIdx) {
            const key = resolveChapterKey(input);
            const arr = key ? PRACTICAL_MODELS[key] : null;
            if (!Array.isArray(arr) || typeof arr[modelIdx] !== "function") return "";
            return arr[modelIdx]();
        }
    };
})(window);
