// Hệ thống dựng hình Toán học trực quan (Canvas 2D/3D, SVG, Bảng biến thiên & Bảng tần số ghép nhóm)
// =========================================================================\n    const CANVAS_ROUND_FONT = "'Times New Roman', 'Nunito', 'Be Vietnam Pro', serif";\n\n    function drawRoundText(ctx, text, x, y, sizePx, opts) {\n        const o = opts || {};\n        const weight = o.weight || "700";\n        const style = o.italic ? "italic " : "";\n        const family = o.fontFamily || CANVAS_ROUND_FONT;\n        ctx.save();\n        ctx.font = `${style}${weight} ${sizePx}px ${family}`;\n        ctx.textAlign = o.align || "left";\n        ctx.textBaseline = o.baseline || "alphabetic";\n        if (o.halo !== false) {\n            ctx.lineWidth = o.haloWidth || 4.2;\n            ctx.lineJoin = "round";\n            ctx.strokeStyle = o.haloColor || "rgba(255, 255, 255, 0.94)";\n            ctx.strokeText(String(text), x, y);\n        }\n        ctx.fillStyle = o.color || "#0f172a";\n        ctx.fillText(String(text), x, y);\n        ctx.restore();\n    }\n\n    function drawFunctionGraphPng(spec) {\n        try {\n            if (typeof document === "undefined" || !document.createElement) return "";\n            const canvas = document.createElement("canvas");\n            canvas.width = 500;\n            canvas.height = 390;\n            const ctx = canvas.getContext("2d");\n            if (!ctx) return "";\n\n            ctx.fillStyle = "#ffffff";\n            ctx.fillRect(0, 0, canvas.width, canvas.height);\n\n            const kind = (spec && spec.kind) || "cubic_pos";\n            let cx = 250, cy = 200, scale = 38;\n            const padL = 26, padR = 474, padT = 24, padB = 366;\n\n            function drawAxes2D() {\n                ctx.strokeStyle = "#f1f5f9";\n                ctx.lineWidth = 1;\n                for (let gx = -9; gx <= 9; gx++) {\n                    const px = cx + gx * scale;\n                    if (px >= padL && px <= padR) { ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padB); ctx.stroke(); }\n                }\n                for (let gy = -7; gy <= 7; gy++) {\n                    const py = cy - gy * scale;\n                    if (py >= padT && py <= padB) { ctx.beginPath(); ctx.moveTo(padL, py); ctx.lineTo(padR, py); ctx.stroke(); }\n                }\n\n                drawCanvasArrow(ctx, padL, cy, padR, cy, 11, "#1e293b", 1.9);\n                drawCanvasArrow(ctx, cx, padB, cx, padT, 11, "#1e293b", 1.9);\n\n                drawRoundText(ctx, "x", padR - 8, cy + 23, 20, { italic: true, align: "center" });\n                drawRoundText(ctx, "y", cx + 16, padT + 10, 20, { italic: true });\n                drawRoundText(ctx, "O", cx - 18, cy + 20, 19, { italic: true, align: "center" });\n            }\n\n            if (kind === "rational") {\n                const va = Number(spec.va ?? 1);\n                const ha = Number(spec.ha ?? 2);\n                const k = Number(spec.k ?? -1);\n                scale = 38;\n                cx = Math.max(105, Math.min(395, 250 - va * scale * 0.65));\n                cy = Math.max(98, Math.min(295, 200 + ha * scale * 0.65));\n                drawAxes2D();\n\n                const vx = cx + va * scale;\n                const hy = cy - ha * scale;\n                ctx.save();\n                ctx.setLineDash([7, 5]);\n                ctx.strokeStyle = "#2563eb";\n                ctx.lineWidth = 1.8;\n                if (vx >= padL && vx <= padR) { ctx.beginPath(); ctx.moveTo(vx, padT + 2); ctx.lineTo(vx, padB - 2); ctx.stroke(); }\n                if (hy >= padT && hy <= padB) { ctx.beginPath(); ctx.moveTo(padL + 2, hy); ctx.lineTo(padR - 2, hy); ctx.stroke(); }\n                ctx.restore();\n\n                const span = 6.5;\n                [[va - span, va - 0.06], [va + 0.06, va + span]].forEach(([xStart, xEnd]) => {\n                    ctx.strokeStyle = "#dc2626";\n                    ctx.lineWidth = 2.8;\n                    ctx.beginPath();\n                    let started = false;\n                    for (let x = xStart; x <= xEnd; x += 0.02) {\n                        const y = ha + k / (x - va);\n                        const px = cx + x * scale;\n                        const py = cy - y * scale;\n                        if (px < padL || px > padR || py < padT || py > padB) { started = false; continue; }\n                        if (!started) { ctx.moveTo(px, py); started = true; }\n                        else ctx.lineTo(px, py);\n                    }\n                    ctx.stroke();\n                });\n\n                if (va !== 0 && vx >= padL && vx <= padR) {\n                    drawRoundText(ctx, String(va), vx + (va > 0 ? 12 : -14), cy + 21, 18, { color: "#1e3a8a", align: "center" });\n                }\n                if (ha !== 0 && hy >= padT && hy <= padB) {\n                    drawRoundText(ctx, String(ha), cx + (va > 0 ? -18 : 16), hy - 8, 18, { color: "#1e3a8a", align: "center" });\n                }\n            } else if (kind === "oblique_rational") {\n                const va = Number(spec.va ?? 1);\n                const m = Number(spec.m ?? 1);\n                const nVal = Number(spec.n ?? 1);\n                const k = Number(spec.k ?? 1);\n                scale = 34;\n                const yCenter = m * va + nVal;\n                cx = Math.max(105, Math.min(395, 250 - va * scale * 0.55));\n                cy = Math.max(105, Math.min(295, 200 + yCenter * scale * 0.55));\n                drawAxes2D();\n\n                const vx = cx + va * scale;\n                ctx.save();\n                ctx.setLineDash([7, 5]);\n                ctx.strokeStyle = "#2563eb";\n                ctx.lineWidth = 1.8;\n                if (vx >= padL && vx <= padR) { ctx.beginPath(); ctx.moveTo(vx, padT + 2); ctx.lineTo(vx, padB - 2); ctx.stroke(); }\n                ctx.beginPath();\n                let oaStarted = false;\n                for (let x = -8; x <= 8; x += 0.05) {\n                    const px = cx + x * scale;\n                    const py = cy - (m * x + nVal) * scale;\n                    if (px < padL || px > padR || py < padT || py > padB) { oaStarted = false; continue; }\n                    if (!oaStarted) { ctx.moveTo(px, py); oaStarted = true; }\n                    else ctx.lineTo(px, py);\n                }\n                ctx.stroke();\n                ctx.restore();\n\n                const span = 7.0;\n                [[va - span, va - 0.06], [va + 0.06, va + span]].forEach(([xStart, xEnd]) => {\n                    ctx.strokeStyle = "#dc2626";\n                    ctx.lineWidth = 2.8;\n                    ctx.beginPath();\n                    let started = false;\n                    for (let x = xStart; x <= xEnd; x += 0.02) {\n                        const y = m * x + nVal + k / (x - va);\n                        const px = cx + x * scale;\n                        const py = cy - y * scale;\n                        if (px < padL || px > padR || py < padT || py > padB) { started = false; continue; }\n                        if (!started) { ctx.moveTo(px, py); started = true; }\n                        else ctx.lineTo(px, py);\n                    }\n                    ctx.stroke();\n                });\n\n                if (va !== 0 && vx >= padL && vx <= padR) drawRoundText(ctx, String(va), vx + (va > 0 ? 12 : -14), cy + 21, 18, { color: "#1e3a8a", align: "center" });\n                const yIntPx = cy - nVal * scale;\n                if (nVal !== 0 && yIntPx >= padT + 8 && yIntPx <= padB - 8) drawRoundText(ctx, String(nVal), cx - 18, yIntPx + 6, 18, { color: "#1e3a8a", align: "center" });\n            } else if (kind === "parabola") {\n                const a = Number(spec.a ?? 1) || 1;\n                const b = Number(spec.b ?? -2);\n                const c = Number(spec.c ?? -3);\n                const xv = -b / (2 * a);\n                const yv = a * xv * xv + b * xv + c;\n                scale = 36;\n                cx = Math.max(105, Math.min(395, 250 - xv * scale * 0.5));\n                cy = Math.max(96, Math.min(295, 200 + yv * scale * 0.35));\n                drawAxes2D();\n\n                const vPx = cx + xv * scale;\n                const vPy = cy - yv * scale;\n                ctx.save();\n                ctx.setLineDash([5, 4]);\n                ctx.strokeStyle = "#2563eb";\n                ctx.lineWidth = 1.5;\n                if (vPx >= padL && vPx <= padR) { ctx.beginPath(); ctx.moveTo(vPx, padT + 4); ctx.lineTo(vPx, padB - 4); ctx.stroke(); }\n                if (vPy >= padT && vPy <= padB && xv !== 0 && yv !== 0) {\n                    ctx.strokeStyle = "#64748b";\n                    ctx.beginPath(); ctx.moveTo(vPx, vPy); ctx.lineTo(cx, vPy); ctx.stroke();\n                }\n                ctx.restore();\n\n                ctx.strokeStyle = "#dc2626";\n                ctx.lineWidth = 2.8;\n                ctx.beginPath();\n                let started = false;\n                for (let x = xv - 5.5; x <= xv + 5.5; x += 0.025) {\n                    const y = a * x * x + b * x + c;\n                    const px = cx + x * scale;\n                    const py = cy - y * scale;\n                    if (px < padL || px > padR || py < padT || py > padB) { started = false; continue; }\n                    if (!started) { ctx.moveTo(px, py); started = true; }\n                    else ctx.lineTo(px, py);\n                }\n                ctx.stroke();\n\n                if (vPx >= padL && vPx <= padR && vPy >= padT && vPy <= padB) {\n                    ctx.fillStyle = "#1d4ed8";\n                    ctx.beginPath(); ctx.arc(vPx, vPy, 4.5, 0, Math.PI * 2); ctx.fill();\n                    if (xv !== 0) drawRoundText(ctx, Number.isInteger(xv) ? String(xv) : xv.toFixed(1).replace(".", ","), vPx, cy + (yv > 0 ? 21 : -10), 17, { align: "center" });\n                    if (yv !== 0) drawRoundText(ctx, Number.isInteger(yv) ? String(yv) : yv.toFixed(1).replace(".", ","), cx + (xv > 0 ? -20 : 18), vPy + 6, 17, { align: "center" });\n                }\n            } else {\n                const a = Number(spec.a ?? 1);\n                const b = Number(spec.b ?? 0);\n                const c = Number(spec.c ?? -3);\n                const d = Number(spec.d ?? 1);\n                scale = 38;\n                drawAxes2D();\n\n                ctx.strokeStyle = "#dc2626";\n                ctx.lineWidth = 2.8;\n                ctx.beginPath();\n                let started = false;\n                for (let x = -3.8; x <= 3.8; x += 0.025) {\n                    const y = a * x * x * x + b * x * x + c * x + d;\n                    const px = cx + x * scale;\n                    const py = cy - y * scale;\n                    if (py < padT || py > padB) { started = false; continue; }\n                    if (!started) { ctx.moveTo(px, py); started = true; }\n                    else ctx.lineTo(px, py);\n                }\n                ctx.stroke();\n\n                const ptsToShow = Array.isArray(spec.points) && spec.points.length > 0 ? spec.points : [];\n                if (ptsToShow.length === 0) {\n                    const disc = 4 * b * b - 12 * a * c;\n                    if (disc > 0 && a !== 0) {\n                        const x1 = (-2 * b - Math.sqrt(disc)) / (6 * a);\n                        const x2 = (-2 * b + Math.sqrt(disc)) / (6 * a);\n                        [x1, x2].forEach(xv => {\n                            const yv = a * xv * xv * xv + b * xv * xv + c * xv + d;\n                            if (Math.abs(xv) <= 4.2 && Math.abs(yv) <= 4.2) {\n                                ptsToShow.push({ x: +xv.toFixed(2), y: +yv.toFixed(2) });\n                            }\n                        });\n                    }\n                    if (d !== 0 && Math.abs(d) <= 4.2) {\n                        ptsToShow.push({ x: 0, y: d });\n                    }\n                }\n\n                ptsToShow.forEach(pt => {\n                    const xv = Number(pt.x);\n                    const yv = Number(pt.y);\n                    const px = cx + xv * scale;\n                    const py = cy - yv * scale;\n\n                    ctx.save();\n                    ctx.setLineDash([5, 4]);\n                    ctx.strokeStyle = "#64748b";\n                    ctx.lineWidth = 1.4;\n                    if (xv !== 0 && yv !== 0) {\n                        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, cy); ctx.stroke();\n                        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, py); ctx.stroke();\n                    }\n                    ctx.restore();\n\n                    ctx.fillStyle = "#1d4ed8";\n                    ctx.beginPath(); ctx.arc(px, py, 4.4, 0, Math.PI * 2); ctx.fill();\n\n                    if (xv !== 0) {\n                        const xStr = Number.isInteger(xv) ? String(xv) : xv.toFixed(1).replace(".", ",");\n                        drawRoundText(ctx, xStr, px, cy + (yv > 0 ? 21 : -10), 17, { align: "center" });\n                    }\n                    if (yv !== 0) {\n                        const yStr = Number.isInteger(yv) ? String(yv) : yv.toFixed(1).replace(".", ",");\n                        drawRoundText(ctx, yStr, cx + (xv > 0 ? -20 : 18), py + 6, 17, { align: "center" });\n                    }\n                });\n            }\n\n            const dataUrl = canvas.toDataURL("image/png");\n            return `<img src="${dataUrl}" alt="Đồ thị hàm số" style="display:block;max-width:100%;width:440px;margin:10px auto;border:1px solid #cbd5e1;border-radius:10px;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,0.06);">`;\n        } catch (e) {\n            return "";\n        }\n    }\n\n    function drawVariationTablePng(spec) {\n        try {\n            if (typeof document === "undefined" || !document.createElement) return "";\n            const canvas = document.createElement("canvas");\n            canvas.width = 820;\n            canvas.height = 290;\n            const ctx = canvas.getContext("2d");\n            if (!ctx) return "";\n\n            ctx.fillStyle = "#ffffff";\n            ctx.fillRect(0, 0, canvas.width, canvas.height);\n\n            ctx.strokeStyle = "#1e293b";\n            ctx.lineWidth = 2.0;\n            ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);\n\n            ctx.fillStyle = "#f8fafc";\n            ctx.fillRect(13, 13, 94, 264);\n\n            ctx.strokeStyle = "#334155";\n            ctx.lineWidth = 1.5;\n            [78, 144].forEach(y => {\n                ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(canvas.width - 12, y); ctx.stroke();\n            });\n            ctx.beginPath(); ctx.moveTo(107, 12); ctx.lineTo(107, 278); ctx.stroke();\n\n            const hdrLabelY = (spec && spec.yLabel) || "f(x)";\n            const hdrLabelYp = (spec && spec.ypLabel) || "f'(x)";\n            drawRoundText(ctx, "x", 60, 46, 21, { italic: true, weight: "600", align: "center", baseline: "middle", halo: false });\n            drawRoundText(ctx, hdrLabelYp, 60, 111, 20, { italic: true, weight: "600", align: "center", baseline: "middle", halo: false });\n            drawRoundText(ctx, hdrLabelY, 60, 210, 21, { italic: true, weight: "600", align: "center", baseline: "middle", halo: false });\n\n            const xList = (spec && Array.isArray(spec.x) && spec.x.length >= 2) ? spec.x : ["-∞", "-1", "1", "+∞"];\n            const rawYp = (spec && Array.isArray(spec.yp)) ? spec.yp : [];\n            const n = xList.length;\n\n            // Normalize interval signs (length n-1) and critical point markers (length n)\n            const segSigns = [];\n            const ptMarkers = [];\n            for (let i = 0; i < n; i++) {\n                const mTok = String(rawYp[2 * i + 1] ?? (i === 0 || i === n - 1 ? "" : "0")).trim();\n                ptMarkers.push(mTok);\n                if (i < n - 1) {\n                    const sRaw = String(rawYp[2 * i] ?? "+").trim();\n                    const sNorm = sRaw.includes("+") ? "+" : (sRaw.includes("-") || sRaw === "−" ? "-" : "+");\n                    segSigns.push(sNorm);\n                }\n            }\n\n            const leftPad = 158, rightPad = 762;\n            const stepX = n > 1 ? (rightPad - leftPad) / (n - 1) : 200;\n            const xs = xList.map((_, i) => leftPad + i * stepX);\n\n            xList.forEach((val, i) => {\n                drawRoundText(ctx, String(val), xs[i], 46, 20, { weight: "700", align: "center", baseline: "middle", halo: false });\n            });\n\n            // Draw f'(x) row: interval signs in midpoints, point markers ('0' or '||') at x_i
        for (let s = 0; s < segSigns.length; s++) {
            const midX = (xs[s] + xs[s + 1]) / 2;
            const sg = segSigns[s];
            drawRoundText(ctx, sg, midX, 111, 22, { color: sg === "+" ? "#059669" : "#dc2626", align: "center", baseline: "middle", halo: false });
        }
        for (let i = 0; i < n; i++) {
            const mk = ptMarkers[i];
            if (!mk) continue;
            if (mk === "||") {
                ctx.strokeStyle = "#1e3a8a";
                ctx.lineWidth = 1.8;
                ctx.beginPath(); ctx.moveTo(xs[i] - 3.5, 80); ctx.lineTo(xs[i] - 3.5, 276); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(xs[i] + 3.5, 80); ctx.lineTo(xs[i] + 3.5, 276); ctx.stroke();
            } else {
                drawRoundText(ctx, mk, xs[i], 111, 20, { align: "center", baseline: "middle", halo: false });
            }
        }

        const highY = 172, midY = 212, lowY = 252;
        const yList = (spec && Array.isArray(spec.y) && spec.y.length >= 2) ? spec.y : [];

        function getColHeights(colIdx) {
            const leftS = colIdx > 0 ? segSigns[colIdx - 1] : null;
            const rightS = colIdx < segSigns.length ? segSigns[colIdx] : null;
            const isAsym = ptMarkers[colIdx] === "||";

            if (isAsym) {
                const lY = leftS === "+" ? highY : (leftS === "-" ? lowY : highY);
                const rY = rightS === "-" ? highY : (rightS === "+" ? lowY : lowY);
                return { leftY: lY, rightY: rY };
            }

            // Determine vertical level strictly consistent with monotonicity (+ goes up, - goes down)
            let hVal = midY;
            if (leftS === "+" && rightS === "-") {
                hVal = highY; // Local maximum
            } else if (leftS === "-" && rightS === "+") {
                hVal = lowY;  // Local minimum
            } else if (leftS === "+" && rightS === "+") {
                hVal = midY;
            } else if (leftS === "-" && rightS === "-") {
                hVal = midY;
            } else if (leftS === "+") {
                hVal = highY;
            } else if (leftS === "-") {
                hVal = lowY;
            } else if (rightS === "+") {
                hVal = lowY;
            } else if (rightS === "-") {
                hVal = highY;
            }
            return { leftY: hVal, rightY: hVal };
        }

        const colNodes = xList.map((_, i) => {
            const { leftY, rightY } = getColHeights(i);
            const rawVal = yList[i] !== undefined ? String(yList[i]).trim() : "";
            if (ptMarkers[i] === "||" && rawVal.includes("|")) {
                const parts = rawVal.split("|").map(p => p.trim());
                return {
                    split: true,
                    left: { val: parts[0] || "+∞", x: xs[i] - 28, y: leftY },
                    right: { val: parts[1] || "-∞", x: xs[i] + 28, y: rightY }
                };
            }
            return {
                split: false,
                left: { val: rawVal, x: xs[i], y: leftY },
                right: { val: rawVal, x: xs[i], y: rightY }
            };
        });

        colNodes.forEach(node => {
            if (node.split) {
                drawRoundText(ctx, node.left.val, node.left.x, node.left.y, 19, { weight: "700", align: "center", baseline: "middle", halo: false });
                drawRoundText(ctx, node.right.val, node.right.x, node.right.y, 19, { weight: "700", align: "center", baseline: "middle", halo: false });
            } else if (node.left.val) {
                drawRoundText(ctx, node.left.val, node.left.x, node.left.y, 20, { weight: "700", align: "center", baseline: "middle", halo: false });
            }
        });

        for (let s = 0; s < segSigns.length; s++) {
            const p1 = colNodes[s].right;
            const p2 = colNodes[s + 1].left;
            const sg = segSigns[s];
            const yStart = sg === "+" ? Math.max(p1.y, lowY - 6) : Math.min(p1.y, highY + 6);
            const yEnd = sg === "+" ? Math.min(p2.y, highY + 6) : Math.max(p2.y, lowY - 6);
            const dx = p2.x - p1.x;
            const dy = yEnd - yStart;
            const len = Math.hypot(dx, dy);
            if (len < 24) continue;
            const ux = dx / len, uy = dy / len;
            const pad = Math.min(28, len * 0.24);
            const sx = p1.x + ux * pad;
            const sy = yStart + uy * pad;
            const ex = p2.x - ux * pad;
            const ey = yEnd - uy * pad;
            drawCanvasArrow(ctx, sx, sy, ex, ey, 11, "#1d4ed8", 2.4);
        }

        const dataUrl = canvas.toDataURL("image/png");
        return `<img src="${dataUrl}" alt="Bảng biến thiên" style="display:block;max-width:100%;width:680px;margin:10px auto;border:1px solid #cbd5e1;border-radius:10px;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,0.06);">`;
    } catch (e) {
        return "";
    }
}

function drawGroupedFrequencyTablePng(spec, contextText) {
    try {
        if (typeof document === "undefined" || !document.createElement) return "";
        const rawGroups = (spec && Array.isArray(spec.groups) && spec.groups.length >= 2)
            ? spec.groups.map(g => String(g ?? "").trim()).filter(Boolean)
            : ["[150; 155)", "[155; 160)", "[160; 165)", "[165; 170)"];
        const groups = rawGroups.length >= 2 ? rawGroups : ["[150; 155)", "[155; 160)", "[160; 165)", "[165; 170)"];

        const candFreqs = spec && (spec.freqs || spec.frequencies || spec.counts || spec.values || spec.n);
        let freqs = Array.isArray(candFreqs)
            ? candFreqs.map(v => (v === undefined || v === null || String(v).trim() === "" || String(v).toLowerCase() === "undefined") ? null : String(v).trim())
            : [];

        const nMatch = String(contextText || "").match(/(?:của|cỡ mẫu(?:\s*n\s*=)?|gồm|tổng cộng)\s*(\d{2,4})\b/i);
        const expectedTotal = nMatch ? parseInt(nMatch[1], 10) : 0;

        if (freqs.length === 0) {
            const defaultPool = [5, 10, 14, 7, 4, 6, 8];
            freqs = groups.map((_, idx) => String(defaultPool[idx % defaultPool.length]));
            if (expectedTotal > 0 && groups.length > 0) {
                const sumFirst = freqs.slice(0, -1).reduce((a, b) => a + (parseInt(b, 10) || 0), 0);
                if (expectedTotal > sumFirst) {
                    freqs[freqs.length - 1] = String(expectedTotal - sumFirst);
                }
            }
        } else {
            if (freqs.length > groups.length) freqs = freqs.slice(0, groups.length);
            while (freqs.length < groups.length) freqs.push(null);
            const missingIndices = freqs.map((v, i) => v === null ? i : -1).filter(i => i !== -1);
            if (missingIndices.length > 0) {
                const sumValid = freqs.reduce((acc, v) => acc + (v !== null ? (parseInt(v, 10) || 0) : 0), 0);
                if (missingIndices.length === 1 && expectedTotal > sumValid) {
                    freqs[missingIndices[0]] = String(expectedTotal - sumValid);
                } else {
                    let rem = expectedTotal > sumValid ? (expectedTotal - sumValid) : missingIndices.length * 6;
                    missingIndices.forEach((mIdx, pos) => {
                        const share = pos === missingIndices.length - 1
                            ? Math.max(2, rem)
                            : Math.max(2, Math.round(rem / (missingIndices.length - pos)));
                        freqs[mIdx] = String(share);
                        rem = Math.max(2, rem - share);
                    });
                }
            }
        }
        freqs = freqs.map(v => (v === null || v === undefined || String(v).trim() === "" || String(v).toLowerCase() === "undefined") ? "5" : String(v).trim());

        const row1Label = (spec && spec.row1Label) || "Nhóm số liệu";
        const row2Label = (spec && spec.row2Label) || "Tần số (n)";

        const k = groups.length;
        const firstColW = 195;
        const dataColW = 138;
        const canvas = document.createElement("canvas");
        canvas.width = firstColW + k * dataColW + 24;
        canvas.height = 156;
        const ctx = canvas.getContext("2d");
        if (!ctx) return "";

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const x0 = 12, y0 = 12, w = firstColW + k * dataColW, h = 132;
        ctx.strokeStyle = "#1e3a8a";
        ctx.lineWidth = 2.2;
        ctx.strokeRect(x0, y0, w, h);

        ctx.fillStyle = "#eff6ff";
        ctx.fillRect(x0 + 1, y0 + 1, firstColW - 1, h - 2);

        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x0, y0 + h / 2); ctx.lineTo(x0 + w, y0 + h / 2); ctx.stroke();

        for (let i = 0; i < k; i++) {
            const vx = x0 + firstColW + i * dataColW;
            ctx.beginPath(); ctx.moveTo(vx, y0); ctx.lineTo(vx, y0 + h); ctx.stroke();
        }

        drawRoundText(ctx, row1Label, x0 + firstColW / 2, y0 + h * 0.25, 18, { color: "#1e3a8a", align: "center", baseline: "middle", halo: false });
        drawRoundText(ctx, row2Label, x0 + firstColW / 2, y0 + h * 0.75, 18, { color: "#1e3a8a", align: "center", baseline: "middle", halo: false });

        for (let i = 0; i < k; i++) {
            const cx = x0 + firstColW + (i + 0.5) * dataColW;
            drawRoundText(ctx, String(groups[i]), cx, y0 + h * 0.25, 18, { weight: "700", align: "center", baseline: "middle", halo: false });
            drawRoundText(ctx, String(freqs[i]), cx, y0 + h * 0.75, 19, { weight: "800", align: "center", baseline: "middle", halo: false });
        }

        const dataUrl = canvas.toDataURL("image/png");
        return `<img src="${dataUrl}" alt="Bảng phân bố tần số ghép nhóm" style="display:block;max-width:100%;width:${Math.min(700, canvas.width)}px;margin:10px auto;border:1px solid #cbd5e1;border-radius:10px;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,0.06);">`;
    } catch (e) {
        return "";
    }
}

function drawCanvasArrow(ctx, x1, y1, x2, y2, headLen, color, lineWidth) {
    const hl = headLen || 10;
    ctx.save();
    ctx.strokeStyle = color || "#1e293b";
    ctx.fillStyle = color || "#1e293b";
    ctx.lineWidth = lineWidth || 1.8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - hl * Math.cos(angle - Math.PI / 6.5), y2 - hl * Math.sin(angle - Math.PI / 6.5));
    ctx.lineTo(x2 - hl * 0.72 * Math.cos(angle), y2 - hl * 0.72 * Math.sin(angle));
    ctx.lineTo(x2 - hl * Math.cos(angle + Math.PI / 6.5), y2 - hl * Math.sin(angle + Math.PI / 6.5));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function parse3DPointsFromText(contextText) {
    const pts = {};
    if (!contextText) return pts;
    const clean = String(contextText).replace(/<[^>]+>/g, " ").replace(/\$/g, "");
    const rgx = /\b([A-Z])\s*\(\s*(-?\d+(?:[.,]\d+)?)\s*;\s*(-?\d+(?:[.,]\d+)?)\s*;\s*(-?\d+(?:[.,]\d+)?)\s*\)/g;
    let m;
    while ((m = rgx.exec(clean)) !== null) {
        const name = m[1];
        const x = parseFloat(m[2].replace(",", "."));
        const y = parseFloat(m[3].replace(",", "."));
        const z = parseFloat(m[4].replace(",", "."));
        if (!isNaN(x) && !isNaN(y) && !isNaN(z) && !pts[name]) {
            pts[name] = { name, x, y, z, label: `${name}(${m[2]}; ${m[3]}; ${m[4]})` };
        }
    }
    return pts;
}

function createTrue3DProjector(pointsList, canvasW, canvasH) {
    const allCoords = [{ x: 0, y: 0, z: 0 }];
    (pointsList || []).forEach(p => {
        allCoords.push({ x: p.x, y: p.y, z: p.z });
        allCoords.push({ x: p.x, y: p.y, z: 0 });
        allCoords.push({ x: p.x, y: 0, z: 0 });
        allCoords.push({ x: 0, y: p.y, z: 0 });
        allCoords.push({ x: 0, y: 0, z: p.z });
    });

    const rawMaxX = Math.max(1, ...allCoords.map(c => Math.abs(c.x)));
    const rawMaxY = Math.max(1, ...allCoords.map(c => Math.abs(c.y)));
    const rawMaxZ = Math.max(1, ...allCoords.map(c => Math.abs(c.z)));
    const maxSpan = Math.max(rawMaxX, rawMaxY, rawMaxZ);
    const floorAxis = maxSpan <= 8 ? 3.5 : (maxSpan <= 20 ? 6 : 10);
    const maxX = Math.max(floorAxis, rawMaxX * 1.28);
    const maxY = Math.max(floorAxis, rawMaxY * 1.28);
    const maxZ = Math.max(floorAxis, rawMaxZ * 1.20);

    const rawProj = (x, y, z) => ({
        u: -0.44 * x + 1.0 * y,
        v: 0.40 * x - 1.0 * z
    });

    const samples = [
        ...allCoords.map(c => rawProj(c.x, c.y, c.z)),
        rawProj(maxX, 0, 0),
        rawProj(0, maxY, 0),
        rawProj(0, 0, maxZ)
    ];

    const minU = Math.min(...samples.map(s => s.u));
    const maxU = Math.max(...samples.map(s => s.u));
    const minV = Math.min(...samples.map(s => s.v));
    const maxV = Math.max(...samples.map(s => s.v));

    const padL = 78, padR = 92, padT = 54, padB = 54;
    const spanU = Math.max(1e-3, maxU - minU);
    const spanV = Math.max(1e-3, maxV - minV);
    const scale = Math.min((canvasW - padL - padR) / spanU, (canvasH - padT - padB) / spanV);

    const usedW = spanU * scale;
    const usedH = spanV * scale;
    const offsetX = padL + (canvasW - padL - padR - usedW) / 2 - minU * scale;
    const offsetY = padT + (canvasH - padT - padB - usedH) / 2 - minV * scale;

    const project = (x, y, z) => {
        const rp = rawProj(x, y, z);
        return [offsetX + rp.u * scale, offsetY + rp.v * scale];
    };

    return {
        project,
        scale,
        maxX, maxY, maxZ,
        O: project(0, 0, 0),
        xTip: project(maxX, 0, 0),
        yTip: project(0, maxY, 0),
        zTip: project(0, 0, maxZ)
    };
}

function drawOxyzAxesWithArrows(ctx, proj, showOriginCoords) {
    const { O, xTip, yTip, zTip } = proj;
    drawCanvasArrow(ctx, O[0], O[1], xTip[0], xTip[1], 11, "#334155", 1.9);
    drawCanvasArrow(ctx, O[0], O[1], yTip[0], yTip[1], 11, "#334155", 1.9);
    drawCanvasArrow(ctx, O[0], O[1], zTip[0], zTip[1], 11, "#334155", 1.9);

    drawRoundText(ctx, showOriginCoords ? "O(0; 0; 0)" : "O", O[0] + (showOriginCoords ? 8 : -20), O[1] + (showOriginCoords ? 22 : -6), 17, { italic: !showOriginCoords });
    drawRoundText(ctx, "x", xTip[0] - 16, xTip[1] + 16, 20, { italic: true });
    drawRoundText(ctx, "y", yTip[0] + 10, yTip[1] + 6, 20, { italic: true });
    drawRoundText(ctx, "z", zTip[0] + 10, zTip[1] + 8, 20, { italic: true });
}

function drawFlycamIcon(ctx, x, y, tiltRad) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tiltRad || -0.14);

    ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
    ctx.beginPath(); ctx.ellipse(0, 17, 22, 4.8, 0, 0, Math.PI * 2); ctx.fill();

    const arms = [[-23, -10], [23, -10], [-20, 8], [20, 8]];
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 3.6;
    arms.forEach(([ax, ay]) => {
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ax, ay); ctx.stroke();
    });

    arms.forEach(([ax, ay], idx) => {
        ctx.fillStyle = "rgba(14, 165, 233, 0.24)";
        ctx.strokeStyle = "#0284c7";
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(ax, ay - 3.5, 13, 4.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.moveTo(ax - 11, ay - 3.5); ctx.lineTo(ax + 11, ay - 3.5); ctx.stroke();

        ctx.fillStyle = "#1e293b";
        ctx.beginPath(); ctx.arc(ax, ay, 3.1, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = idx % 2 === 1 ? "#22c55e" : "#ef4444";
        ctx.beginPath(); ctx.arc(ax, ay + 3, 1.8, 0, Math.PI * 2); ctx.fill();
    });

    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.moveTo(-8, 5); ctx.lineTo(-10, 12); ctx.lineTo(10, 12); ctx.lineTo(8, 5); ctx.stroke();

    const bodyGrad = ctx.createLinearGradient(0, -7, 0, 7);
    bodyGrad.addColorStop(0, "#ffffff");
    bodyGrad.addColorStop(1, "#94a3b8");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = "#1e3a8a";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-13, -6, 26, 12, 6) : ctx.rect(-13, -6, 26, 12);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.arc(5, 6.5, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath(); ctx.arc(6.2, 6.5, 1.7, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
}

function drawHelicopterIcon(ctx, x, y) {
    // Icon máy bay trực thăng thực tế (theo mẫu Trang 1 Mau_cau_thuc_te.pdf)
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = "#1e3a8a";
    ctx.lineWidth = 2;
    // Cánh quạt chính
    ctx.beginPath(); ctx.moveTo(-26, -15); ctx.lineTo(26, -15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, -7); ctx.stroke();
    // Đuôi + cánh quạt đuôi
    ctx.strokeStyle = "#1d4ed8";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-10, -2); ctx.lineTo(-29, -7); ctx.stroke();
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(-30, -8, 5, 0, Math.PI * 2); ctx.stroke();
    // Thân trực thăng
    const g = ctx.createLinearGradient(-12, -8, 18, 8);
    g.addColorStop(0, "#3b82f6");
    g.addColorStop(1, "#1e3a8a");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(2, 0, 17, 9, 0.08, 0, Math.PI * 2); ctx.fill();
    // Kính buồng lái
    ctx.fillStyle = "#bae6fd";
    ctx.beginPath(); ctx.ellipse(10, -1, 7, 5, 0.1, -Math.PI * 0.6, Math.PI * 0.4); ctx.fill();
    // Càng đáp
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(-8, 13); ctx.moveTo(8, 8); ctx.lineTo(10, 13);
    ctx.moveTo(-13, 13); ctx.lineTo(15, 13); ctx.stroke();
    ctx.restore();
}

function drawHotAirBalloonIcon(ctx, x, y) {
    // Icon khinh khí cầu rực rỡ (theo mẫu Trang 1 Mau_cau_thuc_te.pdf)
    ctx.save();
    ctx.translate(x, y);
    // Túi khí cầu
    const bg = ctx.createLinearGradient(-18, -32, 18, 2);
    bg.addColorStop(0, "#ef4444");
    bg.addColorStop(0.35, "#f59e0b");
    bg.addColorStop(0.7, "#3b82f6");
    bg.addColorStop(1, "#1e3a8a");
    ctx.fillStyle = bg;
    ctx.strokeStyle = "#7c2d12";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-5, 2);
    ctx.bezierCurveTo(-22, -8, -22, -36, 0, -36);
    ctx.bezierCurveTo(22, -36, 22, -8, 5, 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Sọc dọc khinh khí cầu
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -36); ctx.quadraticCurveTo(-8, -18, -2, 2);
    ctx.moveTo(0, -36); ctx.quadraticCurveTo(8, -18, 2, 2);
    ctx.stroke();
    // Dây treo + Giỏ mây
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-4, 10); ctx.moveTo(4, 2); ctx.lineTo(4, 10); ctx.stroke();
    ctx.fillStyle = "#b45309";
    ctx.fillRect(-6, 10, 12, 8);
    ctx.strokeRect(-6, 10, 12, 8);
    ctx.restore();
}

function drawLocationPinIcon(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(15, 23, 42, 0.2)";
    ctx.beginPath(); ctx.ellipse(0, 2, 8, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#dc2626";
    ctx.strokeStyle = "#991b1b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-10, -11, -11, -24, 0, -24);
    ctx.bezierCurveTo(11, -24, 10, -11, 0, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, -15, 4.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

function drawScissorsIcon(ctx, x, y, rotRad) {
    ctx.save();
    ctx.translate(x, y);
    if (rotRad) ctx.rotate(rotRad);
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.1;
    ctx.beginPath(); ctx.moveTo(-6, -12); ctx.lineTo(5, 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -12); ctx.lineTo(-5, 6); ctx.stroke();
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(-6, 9, 4.2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(6, 9, 4.2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
}

function drawFabricRollIcon(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    const clothGrad = ctx.createLinearGradient(-50, 0, 140, 45);
    clothGrad.addColorStop(0, "#fbbf24");
    clothGrad.addColorStop(0.5, "#f59e0b");
    clothGrad.addColorStop(1, "#fde68a");
    ctx.fillStyle = clothGrad;
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, 32);
    ctx.bezierCurveTo(40, 20, 82, 50, 152, 26);
    ctx.lineTo(172, -32);
    ctx.bezierCurveTo(100, -10, 58, -36, 0, -24);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    const rollGrad = ctx.createLinearGradient(-75, -35, -10, 35);
    rollGrad.addColorStop(0, "#fef3c7");
    rollGrad.addColorStop(0.5, "#f59e0b");
    rollGrad.addColorStop(1, "#92400e");
    ctx.fillStyle = rollGrad;
    ctx.beginPath();
    ctx.moveTo(-64, -36); ctx.lineTo(0, -54);
    ctx.quadraticCurveTo(25, -30, 2, 18);
    ctx.lineTo(-60, 36); ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#fde68a";
    ctx.beginPath(); ctx.ellipse(-62, 0, 18, 36, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#92400e";
    ctx.lineWidth = 1.5;
    [27, 18, 9].forEach(r => {
        ctx.beginPath(); ctx.ellipse(-62, 0, r * 0.5, r, -0.1, 0, Math.PI * 1.7); ctx.stroke();
    });
    ctx.restore();
}

function drawChandelierIcon(ctx, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    const glow = ctx.createRadialGradient(0, 8, 5, 0, 8, 65);
    glow.addColorStop(0, "rgba(253, 224, 71, 0.58)");
    glow.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 8, 65, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = "#b45309";
    ctx.fillStyle = "rgba(254, 243, 199, 0.9)";
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, 0, 68, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    [-50, -22, 22, 50].forEach(bx => {
        ctx.fillStyle = "#fef08a";
        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(bx, -10, 6, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.4;
    [-36, -12, 12, 36].forEach(px => {
        ctx.beginPath(); ctx.moveTo(px, 16); ctx.lineTo(px * 0.5, 42); ctx.stroke();
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath(); ctx.arc(px * 0.5, 44, 4, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
}

function drawScooterIcon(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    // Bánh sau & trước
    ctx.fillStyle = "#1e293b";
    ctx.beginPath(); ctx.arc(-34, 18, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(36, 18, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath(); ctx.arc(-34, 18, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(36, 18, 6, 0, Math.PI * 2); ctx.fill();
    // Thân xe máy điện hiện đại
    ctx.fillStyle = "#e2e8f0";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-42, 8); ctx.quadraticCurveTo(-24, -14, -4, -6);
    ctx.lineTo(14, 10); ctx.lineTo(24, -22); ctx.lineTo(36, -20);
    ctx.lineTo(30, 14); ctx.lineTo(-34, 14); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Yên xe + đèn pha
    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.ellipse(-18, -11, 18, 5, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fef08a";
    ctx.beginPath(); ctx.arc(37, -18, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

function drawTourBusIcon(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#2563eb";
    ctx.strokeStyle = "#1e3a8a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-80, -34, 160, 62, 12) : ctx.rect(-80, -34, 160, 62);
    ctx.fill(); ctx.stroke();
    // Kính cửa sổ
    ctx.fillStyle = "#bae6fd";
    [-68, -32, 4, 40].forEach(wx => {
        ctx.fillRect(wx, -22, 28, 22);
    });
    // Bánh xe
    ctx.fillStyle = "#0f172a";
    [-48, 48].forEach(bx => {
        ctx.beginPath(); ctx.arc(bx, 28, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath(); ctx.arc(bx, 28, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#0f172a";
    });
    ctx.restore();
}

function drawPointDot(ctx, x, y, fillColor, radius) {
    const r = radius || 6;
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(x, y, r + 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fillColor || "#dc2626";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
}

function drawVectorLabel(ctx, baseLetter, subTxt, x, y, color) {
    const c = color || "#dc2626";
    drawRoundText(ctx, baseLetter, x, y, 18, { italic: true, color: c, align: "center" });
    // Mũi tên vectơ nhỏ sắc nét ngay phía trên chữ cái
    ctx.save();
    ctx.strokeStyle = c;
    ctx.fillStyle = c;
    ctx.lineWidth = 1.8;
    const ay = y - 19;
    ctx.beginPath(); ctx.moveTo(x - 7, ay); ctx.lineTo(x + 7, ay); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 8, ay); ctx.lineTo(x + 3.5, ay - 3); ctx.lineTo(x + 3.5, ay + 3); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (subTxt) {
        drawRoundText(ctx, subTxt, x + 11, y + 4, 13, { weight: "800", color: c, align: "left" });
    }
}

function drawOxyGroundGrid(ctx, proj, maxX, maxY) {
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.24)";
    ctx.lineWidth = 1;
    const steps = 4;
    for (let s = 1; s <= steps; s++) {
        const gx = (maxX * s) / steps;
        const gy = (maxY * s) / steps;
        const p1 = proj.project(gx, 0, 0), p2 = proj.project(gx, maxY, 0);
        const q1 = proj.project(0, gy, 0), q2 = proj.project(maxX, gy, 0);
        ctx.beginPath(); ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(...q1); ctx.lineTo(...q2); ctx.stroke();
    }
    ctx.restore();
}

function drawRealWorldIllustrationPng(spec, isSolutionMode, contextText) {
    try {
        if (typeof document === "undefined" || !document.createElement) return "";
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 430;
        const ctx = canvas.getContext("2d");
        if (!ctx) return "";

        const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        bgGrad.addColorStop(0, "#ffffff");
        bgGrad.addColorStop(1, "#f0f7ff");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const scene = (spec && spec.scene) || "drone_xyz";
        const cleanCtx = String(contextText || "").replace(/<[^>]+>/g, " ").replace(/\$/g, "");
        ctx.lineJoin = "round";
        ctx.lineCap = "round";

        if (scene === "drone_sphere") {
            // Chuẩn Trang 2–3 Mau_cau_thuc_te.pdf: Mặt cầu (S) trong Oxyz + Flycam từ M đến N cắt (S) tại A
            const parsed = parse3DPointsFromText(cleanCtx);
            const pM = parsed.M || parsed.A || { name: "M", x: 32, y: 26, z: 16, label: "M(32; 26; 16)" };
            const pN = parsed.N || parsed.B || { name: "N", x: 12, y: -4, z: 6, label: "N(12; -4; 6)" };

            const cx = 278, cy = 205, R = 108;
            // Trục Oxyz có mũi tên (nét đứt bên trong cầu, nét liền bên ngoài)
            ctx.save();
            // Nền cầu xanh trong suốt 3D
            const sphGrad = ctx.createRadialGradient(cx - 32, cy - 34, 16, cx, cy, R);
            sphGrad.addColorStop(0, "rgba(224, 242, 254, 0.85)");
            sphGrad.addColorStop(0.6, "rgba(125, 211, 252, 0.36)");
            sphGrad.addColorStop(1, "rgba(56, 189, 248, 0.52)");
            ctx.fillStyle = sphGrad;
            ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

            // Đường xích đạo & kinh tuyến (sau đứt, trước liền)
            ctx.setLineDash([6, 5]);
            ctx.strokeStyle = "#334155";
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.ellipse(cx, cy, R, R * 0.34, 0, Math.PI, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.34, R, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke();

            ctx.setLineDash([]);
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(cx, cy, R, R * 0.34, 0, 0, Math.PI); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.34, R, 0, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
            ctx.restore();

            // Trục tọa độ Ox, Oy, Oz có mũi tên rõ nét
            drawCanvasArrow(ctx, cx, cy, cx - 148, cy + 128, 11, "#1e293b", 1.9);
            drawCanvasArrow(ctx, cx, cy, cx + 195, cy, 11, "#1e293b", 1.9);
            drawCanvasArrow(ctx, cx, cy, cx, cy - 165, 11, "#1e293b", 1.9);

            drawRoundText(ctx, "x", cx - 156, cy + 146, 20, { italic: true });
            drawRoundText(ctx, "y", cx + 200, cy + 7, 20, { italic: true });
            drawRoundText(ctx, "z", cx + 12, cy - 158, 20, { italic: true });
            drawRoundText(ctx, "O(0; 0; 0)", cx + 8, cy + 24, 17);
            drawRoundText(ctx, "(S)", cx - 118, cy - 84, 19, { italic: true, color: "#1e3a8a" });

            // Quỹ đạo bay M -> A -> (xuyên mặt cầu nét đứt) -> N
            const Mpt = [462, 102], Npt = [96, 286];
            const Apt = [374, 146], Bpt = [180, 244];
            ctx.strokeStyle = "#1d4ed8";
            ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(...Mpt); ctx.lineTo(...Apt); ctx.stroke();
            drawCanvasArrow(ctx, Mpt[0], Mpt[1], (Mpt[0] + Apt[0]) / 2, (Mpt[1] + Apt[1]) / 2, 11, "#1d4ed8", 2.4);

            ctx.save();
            ctx.setLineDash([6, 5]);
            ctx.strokeStyle = "#1d4ed8";
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(...Apt); ctx.lineTo(...Bpt); ctx.stroke();
            ctx.restore();

            ctx.strokeStyle = "#1d4ed8";
            ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(...Bpt); ctx.lineTo(...Npt); ctx.stroke();

            // Icon Flycam tại M
            drawFlycamIcon(ctx, Mpt[0] + 18, Mpt[1] - 24, -0.2);

            // Điểm M, N, A
            ctx.fillStyle = "#0f172a";
            ctx.beginPath(); ctx.arc(...Mpt, 4.8, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(...Npt, 4.8, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#059669";
            ctx.beginPath(); ctx.arc(...Apt, 5.5, 0, Math.PI * 2); ctx.fill();

            drawRoundText(ctx, pM.label, Mpt[0] - 8, Mpt[1] + 24, 17, { align: "center" });
            drawRoundText(ctx, pN.label, Npt[0] - 6, Npt[1] - 14, 17, { align: "center" });
            drawRoundText(ctx, isSolutionMode && spec && spec.hitLabel ? spec.hitLabel : "A", Apt[0] + 12, Apt[1] + 16, 18, { italic: true, color: "#059669" });
        } else if (scene === "two_objects_xyz") {
            // Chuẩn Trang 1 Mau_cau_thuc_te.pdf: 2 vật chuyển động trong Oxyz (Trực thăng + Khinh khí cầu)
            const parsed = parse3DPointsFromText(cleanCtx);
            const pA = parsed.A || { name: "A", x: 1, y: 2, z: 1, label: "A(1; 2; 1)" };
            const pB = parsed.B || { name: "B", x: 21, y: 17, z: 11, label: "B(21; 17; 11)" };

            const O = [278, 286];
            drawCanvasArrow(ctx, O[0], O[1], 112, 355, 11, "#475569", 1.9);
            drawCanvasArrow(ctx, O[0], O[1], 548, 336, 11, "#475569", 1.9);
            drawCanvasArrow(ctx, O[0], O[1], 278, 36, 11, "#475569", 1.9);

            drawRoundText(ctx, "x", 96, 366, 20, { italic: true });
            drawRoundText(ctx, "y", 554, 344, 20, { italic: true });
            drawRoundText(ctx, "z", 290, 44, 20, { italic: true });
            drawRoundText(ctx, "O(0; 0; 0)", O[0] + 4, O[1] + 28, 17);

            const Apt = [115, 250], Mpt = [258, 166];
            const Bpt = [366, 98], Npt = [510, 214];
            // Đường gióng nét đứt xuống (Oxy)
            ctx.save();
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = "#94a3b8";
            ctx.lineWidth = 1.4;
            [[Apt, [115, 300]], [Bpt, [366, 260]], [Npt, [510, 312]], [[366, 260], [510, 312]]].forEach(([p1, p2]) => {
                ctx.beginPath(); ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.stroke();
            });
            ctx.restore();

            drawCanvasArrow(ctx, Apt[0], Apt[1], Mpt[0], Mpt[1], 12, "#1e3a8a", 3);
            drawCanvasArrow(ctx, Bpt[0], Bpt[1], Npt[0], Npt[1], 12, "#9a3412", 3);

            drawHelicopterIcon(ctx, Mpt[0] - 8, Mpt[1] - 32);
            drawHotAirBalloonIcon(ctx, Npt[0], Npt[1] - 22);

            ctx.fillStyle = "#0f172a";
            [Apt, Mpt, Bpt, Npt].forEach(pt => { ctx.beginPath(); ctx.arc(...pt, 4.6, 0, Math.PI * 2); ctx.fill(); });

            drawRoundText(ctx, pA.label, Apt[0] - 10, Apt[1] - 12, 17, { align: "center" });
            drawRoundText(ctx, pB.label, Bpt[0] + 10, Bpt[1] - 12, 17, { align: "center" });
            drawRoundText(ctx, "M(t)", Mpt[0] + 14, Mpt[1] + 6, 17, { italic: true });
            drawRoundText(ctx, "N(t)", Npt[0] + 14, Npt[1] + 12, 17, { italic: true });
        } else if (scene === "tarp_triangle") {
            const parsed = parse3DPointsFromText(cleanCtx);
            const pA = (spec && Array.isArray(spec.A)) ? { name: "A", x: Number(spec.A[0]), y: Number(spec.A[1]), z: Number(spec.A[2]), label: `A(${spec.A.join("; ")})` } : (parsed.A || { name: "A", x: 1, y: 2, z: 3, label: "A(1; 2; 3)" });
            const pB = (spec && Array.isArray(spec.B)) ? { name: "B", x: Number(spec.B[0]), y: Number(spec.B[1]), z: Number(spec.B[2]), label: `B(${spec.B.join("; ")})` } : (parsed.B || { name: "B", x: 3, y: 0, z: 1, label: "B(3; 0; 1)" });
            const pC = (spec && Array.isArray(spec.C)) ? { name: "C", x: Number(spec.C[0]), y: Number(spec.C[1]), z: Number(spec.C[2]), label: `C(${spec.C.join("; ")})` } : (parsed.C || { name: "C", x: 2, y: 4, z: 2, label: "C(2; 4; 2)" });

            const proj = createTrue3DProjector([pA, pB, pC], canvas.width, canvas.height);
            drawOxyGroundGrid(ctx, proj, proj.maxX * 0.85, proj.maxY * 0.85);
            drawOxyzAxesWithArrows(ctx, proj);

            const A = proj.project(pA.x, pA.y, pA.z), A0 = proj.project(pA.x, pA.y, 0);
            const B = proj.project(pB.x, pB.y, pB.z), B0 = proj.project(pB.x, pB.y, 0);
            const C = proj.project(pC.x, pC.y, pC.z), C0 = proj.project(pC.x, pC.y, 0);

            // Đường gióng nét đứt từ hình chiếu mặt đáy xuống trục Ox, Oy để thấy rõ đúng tỉ lệ 3D
            ctx.save();
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = "#94a3b8";
            ctx.lineWidth = 1.3;
            [pA, pB, pC].forEach(p => {
                const p0 = proj.project(p.x, p.y, 0);
                const px = proj.project(p.x, 0, 0);
                const py = proj.project(0, p.y, 0);
                if (p.y !== 0) { ctx.beginPath(); ctx.moveTo(...p0); ctx.lineTo(...px); ctx.stroke(); }
                if (p.x !== 0) { ctx.beginPath(); ctx.moveTo(...p0); ctx.lineTo(...py); ctx.stroke(); }
            });
            ctx.restore();

            // Bóng chiếu tấm bạt trên mặt phẳng (Oxy)
            ctx.fillStyle = "rgba(15, 23, 42, 0.08)";
            ctx.beginPath(); ctx.moveTo(...A0); ctx.lineTo(...B0); ctx.lineTo(...C0); ctx.closePath(); ctx.fill();

            // 3 cột trụ căng bạt có chiều cao đúng tỉ lệ zA, zB, zC
            [[A0, A], [B0, B], [C0, C]].forEach(([p0, p1]) => {
                ctx.strokeStyle = "#475569";
                ctx.lineWidth = 3.6;
                ctx.beginPath(); ctx.moveTo(...p0); ctx.lineTo(...p1); ctx.stroke();
                ctx.fillStyle = "#334155";
                ctx.beginPath(); ctx.ellipse(p0[0], p0[1], 7.5, 3.2, 0, 0, Math.PI * 2); ctx.fill();
            });

            // Tấm bạt tam giác ABC
            const tarpGrad = ctx.createLinearGradient(A[0], A[1], C[0], C[1]);
            tarpGrad.addColorStop(0, "rgba(14, 165, 233, 0.36)");
            tarpGrad.addColorStop(1, "rgba(37, 99, 235, 0.62)");
            ctx.fillStyle = tarpGrad;
            ctx.strokeStyle = "#0369a1";
            ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...C); ctx.closePath();
            ctx.fill(); ctx.stroke();

            // Chấm tròn biểu diễn rõ ràng tại 3 đỉnh A, B, C & đẩy nhãn ra ngoài trọng tâm tam giác để không chồng hình
            const triCx = (A[0] + B[0] + C[0]) / 3;
            const triCy = (A[1] + B[1] + C[1]) / 3;
            [[A, pA.label, "#1d4ed8"], [B, pB.label, "#dc2626"], [C, pC.label, "#059669"]].forEach(([pt, lbl, col]) => {
                drawPointDot(ctx, pt[0], pt[1], col, 6.2);
                const vx = pt[0] - triCx, vy = pt[1] - triCy;
                const vlen = Math.hypot(vx, vy) || 1;
                const lx = Math.max(58, Math.min(canvas.width - 68, pt[0] + (vx / vlen) * 32));
                const ly = Math.max(28, Math.min(canvas.height - 16, pt[1] + (vy / vlen) * 24));
                drawRoundText(ctx, lbl, lx, ly, 18, { align: "center" });
            });

            if (isSolutionMode) {
                const gx = +((pA.x + pB.x + pC.x) / 3).toFixed(2);
                const gy = +((pA.y + pB.y + pC.y) / 3).toFixed(2);
                const gz = +((pA.z + pB.z + pC.z) / 3).toFixed(2);
                const G = proj.project(gx, gy, gz);
                const Mbc = [(B[0] + C[0]) / 2, (B[1] + C[1]) / 2];
                ctx.save();
                ctx.setLineDash([5, 4]);
                ctx.strokeStyle = "#d97706";
                ctx.lineWidth = 2.2;
                ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...Mbc); ctx.stroke();
                ctx.restore();
                drawPointDot(ctx, G[0], G[1], "#d97706", 5.8);
                drawRoundText(ctx, `G(${gx}; ${gy}; ${gz})`, G[0] + 14, G[1] - 10, 17, { color: "#b45309" });
            }
        } else if (scene === "open_tank") {
            // QUY TẮC HÌNH VẼ THÔ: Bể nước không nắp CHỈ ký hiệu giả thuyết đã cho, KHÔNG chú thích thêm chiều cao h ở đề bài!
            const A = [185, 250], B = [125, 305], C = [355, 305], D = [415, 250];
            const tankH = 140;
            const A1 = [A[0], A[1] - tankH], B1 = [B[0], B[1] - tankH], C1 = [C[0], C[1] - tankH], D1 = [D[0], D[1] - tankH];

            ctx.fillStyle = "rgba(15, 23, 42, 0.08)";
            ctx.beginPath();
            ctx.moveTo(B[0] - 10, B[1] + 8); ctx.lineTo(C[0] + 12, C[1] + 8); ctx.lineTo(D[0] + 18, D[1] + 5); ctx.lineTo(A[0], A[1] + 5);
            ctx.closePath(); ctx.fill();

            const wLvl = tankH * 0.66;
            const Aw = [A[0], A[1] - wLvl], Bw = [B[0], B[1] - wLvl], Cw = [C[0], C[1] - wLvl], Dw = [D[0], D[1] - wLvl];
            ctx.fillStyle = "rgba(56, 189, 248, 0.36)";
            ctx.beginPath(); ctx.moveTo(...Aw); ctx.lineTo(...Bw); ctx.lineTo(...Cw); ctx.lineTo(...Dw); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = "rgba(2, 132, 199, 0.5)";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(205, Aw[1] + 22); ctx.quadraticCurveTo(240, Aw[1] + 14, 275, Aw[1] + 22);
            ctx.moveTo(250, Aw[1] + 36); ctx.quadraticCurveTo(290, Aw[1] + 28, 330, Aw[1] + 36);
            ctx.stroke();

            ctx.fillStyle = "rgba(14, 165, 233, 0.20)";
            ctx.beginPath(); ctx.moveTo(...B); ctx.lineTo(...C); ctx.lineTo(...C1); ctx.lineTo(...B1); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "rgba(3, 105, 161, 0.28)";
            ctx.beginPath(); ctx.moveTo(...C); ctx.lineTo(...D); ctx.lineTo(...D1); ctx.lineTo(...C1); ctx.closePath(); ctx.fill();

            ctx.save();
            ctx.setLineDash([7, 5]);
            ctx.strokeStyle = "#64748b";
            ctx.lineWidth = 1.7;
            [[A, B], [A, D], [A, A1]].forEach(([p, q]) => { ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); });
            ctx.restore();

            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 2.4;
            [[B, C], [C, D], [B, B1], [C, C1], [D, D1], [A1, B1], [B1, C1], [C1, D1], [D1, A1]].forEach(([p, q]) => {
                ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke();
            });

            const vMatch = cleanCtx.match(/(?:thể tích[^0-9]{0,25}|V\s*=\s*)(\d+(?:[.,]\d+)?)\s*(m³|m\^3|m3|dm³|lít|cm³)?/i);
            const volText = (spec && spec.volume) || (vMatch ? `V = ${vMatch[1]} ${vMatch[2] ? vMatch[2].replace(/\^3|3/, "³") : "m³"}` : "");
            const sideVarMatch = cleanCtx.match(/cạnh(?:\s*đáy)?\s*(?:là\s*|bằng\s*)?([a-z])\b/i);
            const sideLabel = (spec && spec.sideLabel) || (sideVarMatch ? sideVarMatch[1] : (/cạnh\s*x/i.test(cleanCtx) ? "x" : ""));

            if (sideLabel) {
                drawRoundText(ctx, sideLabel, (B[0] + C[0]) / 2, B[1] + 28, 20, { italic: true, color: "#1e3a8a", align: "center" });
                drawRoundText(ctx, sideLabel, (C[0] + D[0]) / 2 + 22, (C[1] + D[1]) / 2 + 18, 20, { italic: true, color: "#1e3a8a", align: "center" });
            }
            if (volText) {
                drawRoundText(ctx, volText, 278, 66, 20, { color: "#1e3a8a", align: "center" });
            }
            if (isSolutionMode) {
                drawRoundText(ctx, "h", D[0] + 20, (D[1] + D1[1]) / 2 + 6, 20, { italic: true, color: "#dc2626" });
            }
        } else if (scene === "cardboard_box") {
            // Chuẩn Trang 6 Mau_cau_thuc_te.pdf: Tấm bìa kraft cắt 4 góc có 4 kéo -> mũi tên cong -> hộp quà kraft 3D không nắp
            const x0 = 42, y0 = 78, w = 200, h = 200, cut = 46;
            ctx.fillStyle = "#d4a373";
            ctx.strokeStyle = "#7f5539";
            ctx.lineWidth = 2;
            ctx.fillRect(x0, y0, w, h);
            ctx.strokeRect(x0, y0, w, h);

            ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
            ctx.strokeStyle = "#7f5539";
            ctx.setLineDash([5, 3]);
            [[x0, y0], [x0 + w - cut, y0], [x0, y0 + h - cut], [x0 + w - cut, y0 + h - cut]].forEach(([cx, cy]) => {
                ctx.fillRect(cx, cy, cut, cut);
                ctx.strokeRect(cx, cy, cut, cut);
            });
            ctx.strokeStyle = "#9c6644";
            ctx.strokeRect(x0 + cut, y0 + cut, w - 2 * cut, h - 2 * cut);
            ctx.setLineDash([]);

            drawScissorsIcon(ctx, x0 + cut, y0 - 4, 0.2);
            drawScissorsIcon(ctx, x0 + w - cut, y0 - 4, -0.2);
            drawScissorsIcon(ctx, x0 - 4, y0 + h - cut, 1.4);
            drawScissorsIcon(ctx, x0 + w + 4, y0 + h - cut, -1.4);

            // Mũi tên cong chuyển hóa ở giữa
            ctx.strokeStyle = "#334155";
            ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(264, 180); ctx.quadraticCurveTo(302, 152, 336, 174); ctx.stroke();
            drawCanvasArrow(ctx, 322, 165, 340, 176, 10, "#334155", 2.4);

            // Hộp quà kraft 3D không nắp bên phải
            const bA = [445, 118], bB = [362, 162], bC = [455, 212], bD = [538, 168];
            const bh = 68;
            const bA2 = [bA[0], bA[1] + bh], bB2 = [bB[0], bB[1] + bh], bC2 = [bC[0], bC[1] + bh], bD2 = [bD[0], bD[1] + bh];

            // Lòng hộp tối hơn
            ctx.fillStyle = "#9c6644";
            ctx.beginPath(); ctx.moveTo(...bA); ctx.lineTo(...bB); ctx.lineTo(...bC); ctx.lineTo(...bD); ctx.closePath(); ctx.fill();
            // Mặt trước trái & phải sáng hơn
            ctx.fillStyle = "#d4a373";
            ctx.beginPath(); ctx.moveTo(...bB); ctx.lineTo(...bC); ctx.lineTo(...bC2); ctx.lineTo(...bB2); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "#b08968";
            ctx.beginPath(); ctx.moveTo(...bC); ctx.lineTo(...bD); ctx.lineTo(...bD2); ctx.lineTo(...bC2); ctx.closePath(); ctx.fill();

            ctx.strokeStyle = "#7f5539";
            ctx.lineWidth = 2;
            [[bA, bB], [bB, bC], [bC, bD], [bD, bA], [bB, bB2], [bC, bC2], [bD, bD2], [bB2, bC2], [bC2, bD2]].forEach(([p, q]) => {
                ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke();
            });

            const dims = cleanCtx.match(/(\d+(?:[.,]\d+)?)\s*(?:cm|dm|m)\b/gi);
            if (dims && dims.length >= 1) {
                drawRoundText(ctx, dims[0], x0 + w / 2, y0 + h + 28, 18, { color: "#1e3a8a", align: "center" });
            }
            if (isSolutionMode) {
                drawRoundText(ctx, "x", x0 + cut / 2, y0 + cut + 18, 18, { italic: true, color: "#dc2626", align: "center" });
            }
        } else if (scene === "fence_wall") {
            // Chuẩn Trang 5 Mau_cau_thuc_te.pdf: Khu đất trồng rau xanh rào 3 cạnh lưới thép sát tường đá
            // Bức tường đá phía sau
            ctx.fillStyle = "#94a3b8";
            ctx.strokeStyle = "#475569";
            ctx.lineWidth = 2;
            ctx.fillRect(60, 62, 460, 74);
            ctx.strokeRect(60, 62, 460, 74);
            // Vân gạch đá
            ctx.strokeStyle = "#64748b";
            ctx.lineWidth = 1.2;
            [86, 110].forEach(ry => { ctx.beginPath(); ctx.moveTo(60, ry); ctx.lineTo(520, ry); ctx.stroke(); });
            for (let rx = 100; rx < 500; rx += 56) {
                ctx.beginPath(); ctx.moveTo(rx, 62); ctx.lineTo(rx, 86); ctx.moveTo(rx + 28, 86); ctx.lineTo(rx + 28, 110); ctx.moveTo(rx, 110); ctx.lineTo(rx, 136); ctx.stroke();
            }
            drawRoundText(ctx, "Bức tường có sẵn", 290, 106, 18, { color: "#ffffff", haloColor: "rgba(30,41,59,0.75)", align: "center" });

            // Khu đất rau xanh rào 3 cạnh
            const A = [130, 136], D = [450, 136], B = [95, 290], C = [485, 290];
            ctx.fillStyle = "#dcfce7";
            ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...C); ctx.lineTo(...D); ctx.closePath(); ctx.fill();
            // Các luống rau xanh sinh động
            ctx.fillStyle = "#22c55e";
            for (let row = 0; row < 3; row++) {
                const ry = 178 + row * 38;
                for (let col = 0; col < 6; col++) {
                    const rx = 152 + col * 54;
                    ctx.beginPath(); ctx.arc(rx, ry, 11, 0, Math.PI * 2); ctx.fill();
                }
            }
            // 3 cạnh hàng rào lưới thép
            ctx.strokeStyle = "#1e3a8a";
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...C); ctx.lineTo(...D); ctx.stroke();
            // Cọc thép góc
            [A, B, C, D].forEach(pt => {
                ctx.fillStyle = "#334155";
                ctx.beginPath(); ctx.arc(...pt, 5.5, 0, Math.PI * 2); ctx.fill();
            });

            const fenceMatch = cleanCtx.match(/(\d+(?:[.,]\d+)?)\s*m\s*(?:lưới|hàng rào|dây)/i);
            drawRoundText(ctx, fenceMatch ? `Tổng chiều dài 3 cạnh rào: ${fenceMatch[1]} m` : "Khu đất rào 3 cạnh sát tường", 290, 338, 18, { color: "#1e3a8a", align: "center" });
        } else if (scene === "vehicle_motion") {
            // Chuẩn Trang 4 Mau_cau_thuc_te.pdf: Xe máy điện tăng tốc trên đường + đồng hồ tốc độ
            ctx.fillStyle = "#e0f2fe";
            ctx.fillRect(0, 0, canvas.width, 210);
            ctx.fillStyle = "#64748b";
            ctx.fillRect(0, 210, canvas.width, 170);
            ctx.strokeStyle = "#fef08a";
            ctx.lineWidth = 4;
            ctx.setLineDash([28, 18]);
            ctx.beginPath(); ctx.moveTo(0, 295); ctx.lineTo(canvas.width, 295); ctx.stroke();
            ctx.setLineDash([]);

            drawScooterIcon(ctx, 180, 240);
            drawCanvasArrow(ctx, 250, 232, 365, 232, 13, "#0284c7", 3.2);
            drawRoundText(ctx, "Chuyển động tăng tốc", 308, 216, 17, { color: "#1e3a8a", align: "center" });

            // Đồng hồ tốc độ trực quan (KHÔNG lộ đáp số!)
            ctx.fillStyle = "#0f172a";
            ctx.strokeStyle = "#38bdf8";
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(460, 132, 56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = "#ef4444";
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(460, 132); ctx.lineTo(492, 102); ctx.stroke();
            drawRoundText(ctx, "v(t)", 460, 162, 18, { italic: true, color: "#38bdf8", halo: false, align: "center" });
        } else if (scene === "travel_revenue") {
            // Chuẩn Trang 7 Mau_cau_thuc_te.pdf: Xe khách du lịch + biểu đồ doanh thu trực quan
            drawTourBusIcon(ctx, 165, 210);
            // Biểu đồ cột doanh thu bên phải
            const gx = 320, gy = 260;
            drawCanvasArrow(ctx, gx, gy, gx + 210, gy, 9, "#1e293b", 2);
            drawCanvasArrow(ctx, gx, gy, gx, gy - 165, 9, "#1e293b", 2);
            const heights = [45, 78, 118, 140, 112];
            heights.forEach((bh, idx) => {
                ctx.fillStyle = idx === 3 ? "#059669" : "#3b82f6";
                ctx.fillRect(gx + 20 + idx * 34, gy - bh, 22, bh);
            });
            drawRoundText(ctx, "Doanh thu", gx + 105, gy - 175, 19, { color: "#1e3a8a", align: "center" });
            drawRoundText(ctx, "Tour du lịch", 165, 286, 18, { color: "#1e3a8a", align: "center" });
        } else if (scene === "textile_factory") {
            drawFabricRollIcon(ctx, 235, 195);
            const unitMatch = cleanCtx.match(/x\s*(mét vải|sản phẩm|tấn|chiếc|kg)/i);
            const unitStr = unitMatch ? unitMatch[1] : "sản phẩm";
            drawRoundText(ctx, `Sản lượng mỗi ngày: x (${unitStr})`, 290, 56, 19, { color: "#1e3a8a", align: "center" });
            const rangeMatch = cleanCtx.match(/(\d+)\s*[≤<=]+\s*x\s*[≤<=]+\s*(\d+)/);
            if (rangeMatch) {
                drawRoundText(ctx, `${rangeMatch[1]} ≤ x ≤ ${rangeMatch[2]}`, 290, 336, 18, { italic: true, color: "#475569", align: "center" });
            }
        } else if (scene === "chandelier_force") {
            const isOxyzChandelier = /Oxyz|tọa độ|\(\s*-?\d+/i.test(cleanCtx);
            const hasForces = /lực căng|trọng lực|hợp lực|vectơ lực/i.test(cleanCtx);
            const parsed = parse3DPointsFromText(cleanCtx);
            const cableCount = (/3\s*sợi|ba\s*sợi/i.test(cleanCtx) || (parsed.A && parsed.B && parsed.C && !parsed.D)) ? 3 : 4;

            if (isOxyzChandelier && !hasForces) {
                const O = [320, 292];
                drawCanvasArrow(ctx, O[0], O[1], 128, 368, 11, "#334155", 1.9);
                drawCanvasArrow(ctx, O[0], O[1], 566, 292, 11, "#334155", 1.9);
                drawCanvasArrow(ctx, O[0], O[1], 320, 38, 11, "#334155", 1.9);
                drawRoundText(ctx, "x", 112, 380, 20, { italic: true });
                drawRoundText(ctx, "y", 572, 298, 20, { italic: true });
                drawRoundText(ctx, "z", 332, 46, 20, { italic: true });
                drawRoundText(ctx, "O", O[0] - 18, O[1] - 8, 18, { italic: true });

                const S = [320, 96];
                const anchors = cableCount === 3
                    ? [[222, 328, parsed.A ? parsed.A.label : "A"], [428, 328, parsed.B ? parsed.B.label : "B"], [348, 256, parsed.C ? parsed.C.label : "C"]]
                    : [[218, 268, parsed.A ? parsed.A.label : "A"], [274, 328, parsed.B ? parsed.B.label : "B"], [438, 328, parsed.C ? parsed.C.label : "C"], [382, 268, parsed.D ? parsed.D.label : "D"]];
                drawChandelierIcon(ctx, 320, 206);
                ctx.strokeStyle = "#1e3a8a";
                ctx.lineWidth = 2.2;
                anchors.forEach(([ax, ay, lbl]) => {
                    ctx.beginPath(); ctx.moveTo(...S); ctx.lineTo(ax, ay); ctx.stroke();
                    drawPointDot(ctx, ax, ay, "#1d4ed8", 5.2);
                    drawRoundText(ctx, lbl, ax, ay + 22, 16, { align: "center" });
                });
                drawPointDot(ctx, S[0], S[1], "#dc2626", 5.6);
                drawRoundText(ctx, parsed.S ? parsed.S.label : "S", S[0] + 14, S[1] - 6, 17);
            } else {
            // Đèn chùm treo bằng dây xích (khi đề bài hỏi lực căng / trọng lực)
            const S = [320, 56];
            const Omid = [320, 266];
            const A = [232, 248], B = [282, 286], C = [408, 284], D = [358, 246];

            // Trần nhà
            ctx.strokeStyle = "#334155";
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(190, 56); ctx.lineTo(450, 56); ctx.stroke();

            // Vòng đèn chùm đặt đúng tâm Omid
            drawChandelierIcon(ctx, Omid[0], Omid[1]);

            // Hình vuông ABCD nét đứt tinh tế thể hiện đáy chóp tứ giác đều
            ctx.save();
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = "rgba(100, 116, 139, 0.55)";
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...C); ctx.lineTo(...D); ctx.closePath(); ctx.stroke();
            ctx.restore();

            // Trục thẳng đứng nét đứt từ S xuống Omid
            ctx.save();
            ctx.setLineDash([6, 4]);
            ctx.strokeStyle = "#2563eb";
            ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(...S); ctx.lineTo(...Omid); ctx.stroke();
            ctx.restore();

            // Dây xích SA, SB, SC(, SD)
            const activePts = cableCount === 3 ? [A, B, C] : [A, B, C, D];
            ctx.strokeStyle = "#64748b";
            ctx.lineWidth = 2.2;
            activePts.forEach(pt => { ctx.beginPath(); ctx.moveTo(...S); ctx.lineTo(...pt); ctx.stroke(); });

            // Vectơ lực căng sợi dây hướng lên S + trọng lực P hướng xuống
            const vecSpecs = [
                { pt: A, sub: "1", lblDx: -26, lblDy: -8 },
                { pt: B, sub: "2", lblDx: -22, lblDy: 10 },
                { pt: C, sub: "3", lblDx: 26, lblDy: 8 },
                { pt: D, sub: "4", lblDx: 24, lblDy: -12 }
            ].slice(0, cableCount);
            vecSpecs.forEach(({ pt, sub, lblDx, lblDy }) => {
                const tFrac = 0.44;
                const ex = pt[0] + (S[0] - pt[0]) * tFrac;
                const ey = pt[1] + (S[1] - pt[1]) * tFrac;
                drawCanvasArrow(ctx, pt[0], pt[1], ex, ey, 11, "#dc2626", 3.0);
                drawVectorLabel(ctx, "T", sub, (pt[0] + ex) / 2 + lblDx, (pt[1] + ey) / 2 + lblDy, "#dc2626");
            });

            drawCanvasArrow(ctx, Omid[0], Omid[1] + 10, Omid[0], Omid[1] + 102, 12, "#059669", 3.2);
            drawVectorLabel(ctx, "P", "", Omid[0] + 22, Omid[1] + 84, "#059669");

            drawPointDot(ctx, S[0], S[1], "#1e293b", 5.5);
            activePts.forEach(pt => drawPointDot(ctx, pt[0], pt[1], "#1d4ed8", 5.0));

            drawRoundText(ctx, "S", S[0], S[1] - 16, 21, { italic: true, align: "center" });
            drawRoundText(ctx, "A", A[0] - 20, A[1] + 6, 18, { italic: true, align: "center" });
            drawRoundText(ctx, "B", B[0] - 12, B[1] + 24, 18, { italic: true, align: "center" });
            drawRoundText(ctx, "C", C[0] + 18, C[1] + 14, 18, { italic: true, align: "center" });
            if (cableCount === 4) drawRoundText(ctx, "D", D[0] + 22, D[1] + 4, 18, { italic: true, align: "center" });

            const angC = Math.atan2(C[1] - S[1], C[0] - S[0]);
            ctx.save();
            ctx.strokeStyle = "#2563eb";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(S[0], S[1], 56, Math.min(Math.PI / 2, angC), Math.max(Math.PI / 2, angC));
            ctx.stroke();
            ctx.restore();

            const angMatch = cleanCtx.match(/(\d+)\s*(?:°|\^\\?circ)/);
            if (angMatch) {
                drawRoundText(ctx, `${angMatch[1]}°`, S[0] + 22, S[1] + 76, 19, { color: "#1d4ed8" });
            }
            }
                            const massMatch = cleanCtx.match(/m\s*=\s*(\d+(?:[.,]\d+)?)\s*kg/i);
            if (massMatch) {
                drawRoundText(ctx, `m = ${massMatch[1]} kg`, Omid[0], Omid[1] + 132, 19, { align: "center" });
            }
        } else {
            // Flycam / Drone trong Oxyz (Câu 18/20): đúng tọa độ giả thuyết, đúng tỉ lệ 3D→2D,
            // BẮT BUỘC có CHẤM TRÒN rõ nét tại đúng điểm A và điểm B + Icon Flycam đặt lệch cạnh A không che mất chấm A!
            const parsed = parse3DPointsFromText(cleanCtx);
            const pA = (spec && Array.isArray(spec.A) && spec.A.length === 3)
                ? { name: "A", x: Number(spec.A[0]), y: Number(spec.A[1]), z: Number(spec.A[2]), label: `A(${spec.A.join("; ")})` }
                : (parsed.A || { name: "A", x: 10, y: 20, z: 5, label: "A(10; 20; 5)" });
            const pB = (spec && Array.isArray(spec.B) && spec.B.length === 3)
                ? { name: "B", x: Number(spec.B[0]), y: Number(spec.B[1]), z: Number(spec.B[2]), label: `B(${spec.B.join("; ")})` }
                : (parsed.B || { name: "B", x: 40, y: 60, z: 125, label: "B(40; 60; 125)" });

            const timeMatch = cleanCtx.match(/(\d+(?:[.,]\d+)?)\s*(giây|phút|giờ)/i);
            const timeText = (spec && spec.timeText) || (timeMatch ? `t = ${timeMatch[1]} ${timeMatch[2]}` : "");

            const proj = createTrue3DProjector([pA, pB], canvas.width, canvas.height);
            drawOxyGroundGrid(ctx, proj, proj.maxX * 0.85, proj.maxY * 0.85);
            drawOxyzAxesWithArrows(ctx, proj);

            const A = proj.project(pA.x, pA.y, pA.z), A0 = proj.project(pA.x, pA.y, 0);
            const Ax = proj.project(pA.x, 0, 0), Ay = proj.project(0, pA.y, 0), Az = proj.project(0, 0, pA.z);
            const B = proj.project(pB.x, pB.y, pB.z), B0 = proj.project(pB.x, pB.y, 0);
            const Bx = proj.project(pB.x, 0, 0), By = proj.project(0, pB.y, 0), Bz = proj.project(0, 0, pB.z);

            // Đường gióng nét đứt vuông góc xuống (Oxy) và sang trục Oz để thấy rõ tỷ lệ chiều cao & chiều sâu 3D
            ctx.save();
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = "#94a3b8";
            ctx.lineWidth = 1.4;
            [[A0, A], [A0, Ax], [A0, Ay], [A, Az], [B0, B], [B0, Bx], [B0, By], [B, Bz]].forEach(([p1, p2]) => {
                ctx.beginPath(); ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.stroke();
            });
            ctx.restore();

            // Chấm hình chiếu trên mặt phẳng (Oxy) và đánh dấu cao độ trên trục Oz
            ctx.fillStyle = "#64748b";
            [A0, B0].forEach(p0 => { ctx.beginPath(); ctx.arc(p0[0], p0[1], 3.4, 0, Math.PI * 2); ctx.fill(); });
            if (pB.z !== 0) drawRoundText(ctx, String(pB.z), Bz[0] - 12, Bz[1] + 5, 15, { color: "#475569", align: "right" });
            if (pA.z !== 0 && Math.abs(Az[1] - Bz[1]) > 22 && Math.abs(Az[1] - proj.O[1]) > 14) {
                drawRoundText(ctx, String(pA.z), Az[0] - 12, Az[1] + 5, 15, { color: "#475569", align: "right" });
            }

            // Quỹ đạo bay thẳng đều từ chấm A đến chấm B
            drawCanvasArrow(ctx, A[0], A[1], B[0], B[1], 13, isSolutionMode ? "#059669" : "#2563eb", 3.0);

            // CHẤM TRÒN BIỂU DIỄN CHÍNH XÁC TỌA ĐỘ ĐIỂM A VÀ ĐIỂM B (không bị Icon che khuất!)
            drawPointDot(ctx, A[0], A[1], "#1d4ed8", 6.2);
            drawPointDot(ctx, B[0], B[1], "#dc2626", 6.2);

            // Đặt Icon Flycam lệch nhẹ phía trên-trái điểm A kèm nét dẫn mảnh vào chấm A, và ghim định vị ngay đỉnh trên chấm B
            const flightAngle = Math.atan2(B[1] - A[1], B[0] - A[0]);
            const droneX = Math.max(48, A[0] - 34);
            const droneY = Math.max(42, A[1] - 32);
            ctx.save();
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = "#0284c7";
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(droneX + 10, droneY + 10); ctx.lineTo(A[0] - 5, A[1] - 5); ctx.stroke();
            ctx.restore();
            drawFlycamIcon(ctx, droneX, droneY, Math.max(-0.4, Math.min(0.4, flightAngle * 0.3)));
            drawLocationPinIcon(ctx, B[0], B[1] - 8);

            // Nhãn tọa độ điểm A và điểm B sắc nét, không đè trục
            const aLblX = Math.max(76, Math.min(canvas.width - 135, A[0] + 18));
            const aLblY = Math.min(canvas.height - 16, A[1] + 28);
            drawRoundText(ctx, pA.label, aLblX, aLblY, 18, { color: "#1e3a8a" });

            const bLblX = Math.max(76, Math.min(canvas.width - 165, B[0] + 18));
            const bLblY = Math.max(30, B[1] - 12);
            drawRoundText(ctx, pB.label, bLblX, bLblY, 18, { color: "#991b1b" });

            if (timeText) {
                const mx = (A[0] + B[0]) / 2;
                const my = (A[1] + B[1]) / 2;
                drawRoundText(ctx, timeText, mx + 20, my + 8, 18, { color: "#1d4ed8" });
            }

            if (isSolutionMode) {
                const dist = Math.hypot(pB.x - pA.x, pB.y - pA.y, pB.z - pA.z);
                const distStr = Number.isInteger(dist) ? String(dist) : dist.toFixed(1).replace(".", ",");
                drawRoundText(ctx, `AB = ${distStr} m`, (A[0] + B[0]) / 2 - 96, (A[1] + B[1]) / 2 - 14, 18, { color: "#059669" });
            }
        }

        const dataUrl = canvas.toDataURL("image/png");
        return `<img src="${dataUrl}" alt="Hình minh họa bài toán thực tế" style="display:block;max-width:100%;width:530px;margin:10px auto;border:1px solid #cbd5e1;border-radius:10px;background:#fff;box-shadow:0 3px 10px rgba(0,0,0,0.08);">`;
    } catch (e) {
        return "";
    }
}

function drawGeometryDiagramPng(spec, isSolutionMode) {
    try {
        if (typeof document === "undefined" || !document.createElement) return "";
        const canvas = document.createElement("canvas");
        canvas.width = 480;
        canvas.height = 340;
        const ctx = canvas.getContext("2d");
        if (!ctx) return "";

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const shape = (spec && spec.shape) || "pyramid_SA_perp";
        ctx.lineJoin = "round";
        ctx.lineCap = "round";

        if (shape === "cube" || shape === "box") {
            const A = [125, 245], B = [80, 290], C = [290, 290], D = [335, 245];
            const h = 152;
            const A1 = [A[0], A[1] - h], B1 = [B[0], B[1] - h], C1 = [C[0], C[1] - h], D1 = [D[0], D[1] - h];

            if (isSolutionMode) {
                ctx.fillStyle = "rgba(59, 130, 246, 0.14)";
                ctx.beginPath(); ctx.moveTo(...A1); ctx.lineTo(...C1); ctx.lineTo(...C); ctx.lineTo(...A); ctx.closePath(); ctx.fill();
            }

            ctx.save();
            ctx.setLineDash([7, 5]);
            ctx.strokeStyle = "#475569";
            ctx.lineWidth = 1.7;
            [[A, B], [A, D], [A, A1]].forEach(([p, q]) => { ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); });
            ctx.restore();

            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 2.2;
            [[B, C], [C, D], [B, B1], [C, C1], [D, D1], [A1, B1], [B1, C1], [C1, D1], [D1, A1]].forEach(([p, q]) => {
                ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke();
            });

            if (isSolutionMode) {
                ctx.strokeStyle = "#dc2626";
                ctx.lineWidth = 2.6;
                ctx.beginPath(); ctx.moveTo(...A1); ctx.lineTo(...C); ctx.stroke();
            }

            [["A", A[0] - 20, A[1] - 4], ["B", B[0] - 22, B[1] + 10], ["C", C[0] + 12, C[1] + 10], ["D", D[0] + 12, D[1] + 4],
             ["A'", A1[0] - 22, A1[1] - 8], ["B'", B1[0] - 24, B1[1] - 4], ["C'", C1[0] + 10, C1[1] - 4], ["D'", D1[0] + 12, D1[1] - 8]]
                .forEach(([txt, lx, ly]) => drawRoundText(ctx, txt, lx, ly, 20, { italic: true }));
        } else if (shape === "regular_pyramid") {
            const A = [142, 220], B = [85, 286], C = [318, 286], D = [375, 220];
            const O = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2];
            const S = [O[0], 54];

            if (isSolutionMode) {
                ctx.fillStyle = "rgba(16, 185, 129, 0.14)";
                ctx.beginPath(); ctx.moveTo(...S); ctx.lineTo(...O); ctx.lineTo(...C); ctx.closePath(); ctx.fill();
            }

            ctx.save();
            ctx.setLineDash([7, 5]);
            ctx.strokeStyle = "#475569";
            ctx.lineWidth = 1.7;
            const hiddenEdges = isSolutionMode ? [[A, B], [A, D], [S, A], [A, C], [B, D]] : [[A, B], [A, D], [S, A]];
            hiddenEdges.forEach(([p, q]) => { ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); });
            if (isSolutionMode) {
                ctx.strokeStyle = "#dc2626";
                ctx.lineWidth = 2.3;
                ctx.beginPath(); ctx.moveTo(...S); ctx.lineTo(...O); ctx.stroke();
            }
            ctx.restore();

            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 2.2;
            [[B, C], [C, D], [S, B], [S, C], [S, D]].forEach(([p, q]) => { ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); });

            if (isSolutionMode) {
                ctx.strokeStyle = "#334155";
                ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(O[0], O[1] - 12); ctx.lineTo(O[0] + 12, O[1] - 12); ctx.lineTo(O[0] + 12, O[1]); ctx.stroke();
            }

            const pyrLabels = [["S", S[0] - 8, S[1] - 12], ["A", A[0] - 22, A[1] - 2], ["B", B[0] - 22, B[1] + 10], ["C", C[0] + 10, C[1] + 10], ["D", D[0] + 12, D[1] + 4]];
            if (isSolutionMode) pyrLabels.push(["O", O[0] - 18, O[1] + 18]);
            pyrLabels.forEach(([txt, lx, ly]) => drawRoundText(ctx, txt, lx, ly, 20, { italic: true }));
        } else if (shape === "tetrahedron") {
            const A = [96, 255], B = [240, 300], C = [385, 240], S = [225, 56];
            const H = [236, 258];
            if (isSolutionMode) {
                ctx.fillStyle = "rgba(59, 130, 246, 0.12)";
                ctx.beginPath(); ctx.moveTo(...S); ctx.lineTo(...B); ctx.lineTo(...H); ctx.closePath(); ctx.fill();
            }
            ctx.save();
            ctx.setLineDash([7, 5]);
            ctx.strokeStyle = "#475569";
            ctx.lineWidth = 1.7;
            ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...C); ctx.stroke();
            if (isSolutionMode) {
                ctx.strokeStyle = "#dc2626";
                ctx.beginPath(); ctx.moveTo(...S); ctx.lineTo(...H); ctx.stroke();
            }
            ctx.restore();
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 2.2;
            [[A, B], [B, C], [S, A], [S, B], [S, C]].forEach(([p, q]) => { ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); });
            [["S", S[0] - 8, S[1] - 12], ["A", A[0] - 22, A[1] + 6], ["B", B[0] - 8, B[1] + 24], ["C", C[0] + 12, C[1] + 6]]
                .forEach(([txt, lx, ly]) => drawRoundText(ctx, txt, lx, ly, 20, { italic: true }));
        } else if (shape === "prism_tri") {
            const A = [120, 255], B = [240, 302], C = [372, 244];
            const h = 158;
            const A1 = [A[0], A[1] - h], B1 = [B[0], B[1] - h], C1 = [C[0], C[1] - h];
            if (isSolutionMode) {
                ctx.fillStyle = "rgba(16, 185, 129, 0.14)";
                ctx.beginPath(); ctx.moveTo(...A1); ctx.lineTo(...B); ctx.lineTo(...C); ctx.closePath(); ctx.fill();
            }
            ctx.save();
            ctx.setLineDash([7, 5]);
            ctx.strokeStyle = "#475569";
            ctx.lineWidth = 1.7;
            ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...C); ctx.stroke();
            ctx.restore();
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 2.2;
            [[A, B], [B, C], [A1, B1], [B1, C1], [C1, A1], [A, A1], [B, B1], [C, C1]].forEach(([p, q]) => {
                ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke();
            });
            if (isSolutionMode) {
                ctx.strokeStyle = "#dc2626";
                ctx.lineWidth = 2.5;
                ctx.beginPath(); ctx.moveTo(...A1); ctx.lineTo(...B); ctx.stroke();
            }
            [["A", A[0] - 22, A[1] + 6], ["B", B[0] - 8, B[1] + 24], ["C", C[0] + 12, C[1] + 6],
             ["A'", A1[0] - 26, A1[1] - 6], ["B'", B1[0] - 10, B1[1] - 10], ["C'", C1[0] + 12, C1[1] - 6]]
                .forEach(([txt, lx, ly]) => drawRoundText(ctx, txt, lx, ly, 20, { italic: true }));
        } else {
            const A = [132, 224], B = [86, 286], C = [306, 286], D = [356, 224];
            const S = [132, 58];

            if (isSolutionMode) {
                ctx.fillStyle = "rgba(16, 185, 129, 0.14)";
                ctx.beginPath(); ctx.moveTo(...S); ctx.lineTo(...A); ctx.lineTo(...C); ctx.closePath(); ctx.fill();
            }

            ctx.save();
            ctx.setLineDash([7, 5]);
            ctx.strokeStyle = "#475569";
            ctx.lineWidth = 1.7;
            [[A, B], [A, D], [S, A]].forEach(([p, q]) => { ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); });
            if (isSolutionMode) {
                ctx.strokeStyle = "#2563eb";
                ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...C); ctx.stroke();
            }
            ctx.restore();

            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 2.2;
            [[B, C], [C, D], [S, B], [S, C], [S, D]].forEach(([p, q]) => { ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); });

            ctx.strokeStyle = "#334155";
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(A[0], A[1] - 14); ctx.lineTo(A[0] + 14, A[1] - 14); ctx.lineTo(A[0] + 14, A[1]); ctx.stroke();

            if (isSolutionMode) {
                ctx.strokeStyle = "#dc2626";
                ctx.lineWidth = 2.6;
                ctx.beginPath(); ctx.moveTo(...S); ctx.lineTo(...C); ctx.stroke();
            }

            [["S", S[0] - 8, S[1] - 12], ["A", A[0] - 22, A[1] - 2], ["B", B[0] - 22, B[1] + 10], ["C", C[0] + 10, C[1] + 10], ["D", D[0] + 12, D[1] + 4]]
                .forEach(([txt, lx, ly]) => drawRoundText(ctx, txt, lx, ly, 20, { italic: true }));
        }

        const dataUrl = canvas.toDataURL("image/png");
        return `<img src="${dataUrl}" alt="${isSolutionMode ? 'Hình minh họa lời giải' : 'Hình vẽ giả thuyết'}" style="display:block;max-width:100%;width:410px;margin:10px auto;border:1px solid #cbd5e1;border-radius:10px;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,0.06);">`;
    } catch (e) {
        return "";
    }
}


function buildVectorSvgIllustration(spec, isSolutionMode) {
    try {
        const s = spec || {};
        const kind = s.kind || s.shape || s.scene || "geometry";
        if (kind === "open_tank") {
            return `<svg viewBox='0 0 440 230' width='100%' style='max-width:440px;height:auto;display:block;margin:10px auto;background:#fff;border:1px solid #cbd5e1;border-radius:8px;font-family:"Times New Roman",Times,serif;' xmlns='http://www.w3.org/2000/svg'>
                <polygon points='135,165 305,165 350,130 180,130' fill='#e0f2fe' stroke='#1d4ed8' stroke-width='1.5'/>
                <line x1='135' y1='165' x2='135' y2='55' stroke='#0f172a' stroke-width='2'/>
                <line x1='305' y1='165' x2='305' y2='55' stroke='#0f172a' stroke-width='2'/>
                <line x1='350' y1='130' x2='350' y2='20' stroke='#0f172a' stroke-width='2'/>
                <line x1='180' y1='130' x2='180' y2='20' stroke='#0f172a' stroke-width='1.5' stroke-dasharray='4,4'/>
                <line x1='135' y1='165' x2='305' y2='165' stroke='#0f172a' stroke-width='2'/>
                <line x1='305' y1='165' x2='350' y2='130' stroke='#0f172a' stroke-width='2'/>
                <line x1='135' y1='55' x2='305' y2='55' stroke='#0f172a' stroke-width='2'/>
                <line x1='305' y1='55' x2='350' y2='20' stroke='#0f172a' stroke-width='2'/>
                <line x1='180' y1='20' x2='350' y2='20' stroke='#0f172a' stroke-width='2'/>
                <line x1='135' y1='55' x2='180' y2='20' stroke='#0f172a' stroke-width='2'/>
                <text x='220' y='186' font-size='15' font-style='italic' text-anchor='middle' fill='#1e3a8a'>${(s.sideLabel||'x')}</text>
                <text x='338' y='156' font-size='15' font-style='italic' fill='#1e3a8a'>${(s.sideLabel||'x')}</text>
                ${isSolutionMode ? `<text x='362' y='80' font-size='15' font-style='italic' fill='#dc2626'>h</text>` : ''}
            </svg>`;
        }
        return "";
    } catch (e) {
        return "";
    }
}

function replaceDiagramTagsBalanced(rawStr, replacerFn) {
    if (!rawStr || typeof rawStr !== "string") return rawStr;
    let out = "";
    let i = 0;
    const prefix = "[DIAGRAM:";
    while (i < rawStr.length) {
        const startIdx = rawStr.indexOf(prefix, i);
        if (startIdx === -1) {
            out += rawStr.slice(i);
            break;
        }
        out += rawStr.slice(i, startIdx);
        const braceStart = startIdx + prefix.length;
        if (rawStr[braceStart] !== "{") {
            out += prefix;
            i = braceStart;
            continue;
        }
        let depth = 0;
        let inStr = false;
        let esc = false;
        let j = braceStart;
        let endTagIdx = -1;
        while (j < rawStr.length) {
            const ch = rawStr[j];
            if (inStr) {
                if (esc) esc = false;
                else if (ch === "\\") esc = true;
                else if (ch === '"') inStr = false;
            } else {
                if (ch === '"') inStr = true;
                else if (ch === "{") depth++;
                else if (ch === "}") {
                    depth--;
                    if (depth === 0) {
                        if (rawStr[j + 1] === "]") {
                            endTagIdx = j + 1;
                        }
                        break;
                    }
                }
            }
            j++;
        }
        if (endTagIdx !== -1) {
            const jsonStr = rawStr.slice(braceStart, endTagIdx);
            const fullTag = rawStr.slice(startIdx, endTagIdx + 1);
            out += replacerFn(fullTag, jsonStr);
            i = endTagIdx + 1;
        } else {
            out += rawStr.slice(startIdx, braceStart);
            i = braceStart;
        }
    }
    return out;
}

function parseCoeffToken(raw, defaultIfEmpty) {
    const t = String(raw || "").replace(/\s+/g, "").replace(",", ".");
    if (t === "" || t === "+") return defaultIfEmpty;
    if (t === "-") return -defaultIfEmpty;
    const fracM = t.match(/^([+-]?\d+)\/(\d+)$/);
    if (fracM) return Number(fracM[1]) / Number(fracM[2]);
    const v = Number(t);
    return isNaN(v) ? defaultIfEmpty : v;
}

function inferFunctionGraphSpecFromCorrectOption(qObj) {
    try {
        if (!qObj || !Array.isArray(qObj.options) || typeof qObj.answer !== "number") return null;
        const rawOpt = String(qObj.options[qObj.answer] || "");
        if (!rawOpt) return null;
        let expr = rawOpt
            .replace(/<span class="mt-frac"><span>([\s\S]*?)<\/span><span>([\s\S]*?)<\/span><\/span>/gi, "($1)/($2)")
            .replace(/<[^>]+>/g, "")
            .replace(/\$/g, "")
            .replace(/−/g, "-")
            .replace(/²/g, "^2")
            .replace(/³/g, "^3")
            .replace(/\s+/g, "");
        // Extract RHS after y= or f(x)=
        const eqIdx = expr.indexOf("=");
        if (eqIdx !== -1) expr = expr.slice(eqIdx + 1);

        // 1. Rational function (ax+b)/(cx+d) or rac{ax+b}{cx+d}
        let numStr = "", denStr = "";
        const latexFrac = expr.match(/^\\?[dt]?frac\{([^{}]+)\}\{([^{}]+)\}$/i);
        const parenFrac = expr.match(/^\(([^()]+)\)\/\(([^()]+)\)$/);
        if (latexFrac) { numStr = latexFrac[1]; denStr = latexFrac[2]; }
        else if (parenFrac) { numStr = parenFrac[1]; denStr = parenFrac[2]; }

        if (numStr && denStr && !/x\^3/i.test(numStr) && /x/i.test(denStr)) {
            const denM = denStr.match(/^([+-]?\d*)x([+-]\d+)?$/i);
            if (denM) {
                const c1 = parseCoeffToken(denM[1], 1);
                const d1 = denM[2] ? parseCoeffToken(denM[2], 0) : 0;
                if (c1 !== 0) {
                    const va = +(-d1 / c1).toFixed(3);
                    if (/x\^2/i.test(numStr)) {
                        const n2 = numStr.match(/^([+-]?\d*)x\^2(?:([+-]?\d*)x)?([+-]\d+)?$/i);
                        if (n2) {
                            const A = parseCoeffToken(n2[1], 1);
                            const B = n2[2] !== undefined ? parseCoeffToken(n2[2], 1) : 0;
                            const C = n2[3] !== undefined ? parseCoeffToken(n2[3], 0) : 0;
                            const mSlope = +(A / c1).toFixed(3);
                            const nInt = +((B * c1 - A * d1) / (c1 * c1)).toFixed(3);
                            const rem = +((A * va * va + B * va + C) / c1).toFixed(3);
                            if (rem !== 0) return { diagramType: "graph", kind: "oblique_rational", va, m: mSlope, n: nInt, k: rem };
                        }
                    } else {
                        const n1 = numStr.match(/^([+-]?\d*)x([+-]\d+)?$/i);
                        if (n1) {
                            const a1 = parseCoeffToken(n1[1], 1);
                            const b1 = n1[2] ? parseCoeffToken(n1[2], 0) : 0;
                            const ha = +(a1 / c1).toFixed(3);
                            const k = +((b1 * c1 - a1 * d1) / (c1 * c1)).toFixed(3);
                            if (k !== 0) return { diagramType: "graph", kind: "rational", va, ha, k };
                        }
                    }
                }
            }
        }

        // 2. Cubic polynomial ax^3 + bx^2 + cx + d
        if (/x\^3/i.test(expr)) {
            let sPoly = expr.replace(/^\+/, "");
            const terms = sPoly.match(/[+-]?[^+-]+/g) || [];
            let a = 0, b = 0, c = 0, d = 0;
            terms.forEach(t => {
                if (/x\^3$/i.test(t)) a += parseCoeffToken(t.replace(/x\^3$/i, ""), 1);
                else if (/x\^2$/i.test(t)) b += parseCoeffToken(t.replace(/x\^2$/i, ""), 1);
                else if (/x$/i.test(t)) c += parseCoeffToken(t.replace(/x$/i, ""), 1);
                else d += parseCoeffToken(t, 0);
            });
            if (a !== 0) {
                return { diagramType: "graph", kind: a > 0 ? "cubic_pos" : "cubic_neg", a, b, c, d };
            }
        }

        // 3. Quadratic parabola ax^2 + bx + c
        if (/x\^2/i.test(expr) && !/\//.test(expr)) {
            let sPoly = expr.replace(/^\+/, "");
            const terms = sPoly.match(/[+-]?[^+-]+/g) || [];
            let a = 0, b = 0, c = 0;
            terms.forEach(t => {
                if (/x\^2$/i.test(t)) a += parseCoeffToken(t.replace(/x\^2$/i, ""), 1);
                else if (/x$/i.test(t)) b += parseCoeffToken(t.replace(/x$/i, ""), 1);
                else c += parseCoeffToken(t, 0);
            });
            if (a !== 0) {
                return { diagramType: "graph", kind: "parabola", a, b, c };
            }
        }
    } catch (e) {}
    return null;
}

function renderDiagramTagInText(rawStr, isSolutionMode, qObj) {
    if (!rawStr || typeof rawStr !== "string") return rawStr;
    const isGraphRecognitionQ = !isSolutionMode && /đồ thị của hàm số nào|đường cong trong hình|đồ thị như hình/i.test(rawStr);
    const inferredFromAnswer = isGraphRecognitionQ ? inferFunctionGraphSpecFromCorrectOption(qObj) : null;

    return replaceDiagramTagsBalanced(rawStr, function(_, jsonStr) {
        try {
            const spec = JSON.parse(jsonStr);
            if (spec.diagramType === "graph") {
                // Nếu là câu hỏi nhận diện đồ thị hàm số và suy được chính xác công thức từ đáp án đúng -> ép vẽ đúng 100% đáp án!
                if (inferredFromAnswer) {
                    return drawFunctionGraphPng(inferredFromAnswer);
                }
                return drawFunctionGraphPng(spec);
            }
            if (spec.diagramType === "variation") return drawVariationTablePng(spec);
            if (spec.diagramType === "freq_table") return drawGroupedFrequencyTablePng(spec, rawStr);
            if (spec.diagramType === "geometry") return drawGeometryDiagramPng(spec, isSolutionMode);
            if (spec.diagramType === "realworld") return drawRealWorldIllustrationPng(spec, isSolutionMode, rawStr);
        } catch (e) {}
        return "";
    });
}

function autoParsePlainVariationBlock(s) {
    if (!/bảng biến thiên/i.test(s) || /<img|<table|<svg/i.test(s)) return s;
    const xIdx = s.search(/(?:\\n|<br>|\n|\s)x\s*[:\s]\s*(?:-∞|-\\infty)/i);
    if (xIdx === -1) return s;

    const prefix = s.slice(0, xIdx);
    const rest = s.slice(xIdx);
    const tailMatch = rest.match(/(?:\\n|<br>|\n)\s*([A-ZĐÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠ-Ỹ][^?\n<]*\?)/);
    const block = tailMatch ? rest.slice(0, tailMatch.index) : rest;
    const tail = tailMatch ? rest.slice(tailMatch.index) : "";

    const norm = block
        .replace(/<[^>]+>/g, " ")
        .replace(/\\infty/g, "∞")
        .replace(/\\nearrow/g, "↗")
        .replace(/\\searrow/g, "↘")
        .replace(/\\n|<br>/g, "\n");

    const lines = norm.split("\n").map(l => l.trim()).filter(Boolean);
    let xVals = ["-∞", "1", "3", "+∞"];
    let ypVals = ["+", "0", "-", "0", "+"];
    let yVals = ["-∞", "5", "1", "+∞"];
    let yPos = ["low", "high", "low", "high"];

    lines.forEach(line => {
        if (/^x\b/i.test(line)) {
            const toks = line.replace(/^x\s*:?\s*/i, "").split(/[\s,;]+/).filter(Boolean);
            if (toks.length >= 3) xVals = toks;
        } else if (/^y'/i.test(line)) {\n                const toks = line.replace(/^y'\s*:?\s*/i, "").split(/[\s,;]+/).filter(Boolean);
            if (toks.length >= 3) ypVals = toks;
        } else if (/^y\b/i.test(line)) {
            const rawToks = line.replace(/^y\s*:?\s*/i, "").split(/[\s,;]+/).filter(Boolean);
            const nums = rawToks.filter(t => t !== "↗" && t !== "↘");
            if (nums.length >= 3) {
                yVals = nums;
                yPos = nums.map((v, idx) => {
                    if (v === "-∞") return "low";
                    if (v === "+∞") return "high";
                    const prevArrow = rawToks[rawToks.indexOf(v) - 1];
                    if (prevArrow === "↗") return "high";
                    if (prevArrow === "↘") return "low";
                    return idx % 2 === 1 ? "high" : "low";
                });
            }
        }
    });

    const pngImg = drawVariationTablePng({ x: xVals, yp: ypVals, y: yVals, yPos });
    return prefix + pngImg + tail;
}

function autoParsePlainFreqTableBlock(s) {
    if (/<img|<table|<svg/i.test(s)) return s;

    // Dạng 1: Kể lể liên tiếp trong đoạn văn "nhóm [30; 40) có 5 học sinh, nhóm [40; 50) có 12 học sinh..." -> tự động dựng bảng trực quan!
    const inlinePairs = [...s.matchAll(/(?:nhóm\s*)?(\[\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*[\)\]])\s*(?:\(\s*tần\s*số\s*:?\s*(\d+)\s*\)|(?:có|:)\s*(\d+))/gi)];
    if (inlinePairs.length >= 2) {
        const groups = inlinePairs.map(m => m[1].replace(/\s+/g, " "));
        const freqs = inlinePairs.map(m => m[2] || m[3]);
        const firstStart = inlinePairs[0].index;
        const lastMatch = inlinePairs[inlinePairs.length - 1];
        let cutEnd = lastMatch.index + lastMatch[0].length;
        const afterSlice = s.slice(cutEnd);
        const trailingUnit = afterSlice.match(/^\s*(?:học sinh|người|cây|sản phẩm|em|thí sinh|bạn|ngày|lần|vận động viên)?\s*[\.,;]?/i);
        if (trailingUnit) cutEnd += trailingUnit[0].length;

        const isTime = /thời gian|phút|giây/i.test(s);
        const isScore = /điểm/i.test(s);
        const row1Label = isTime ? "Thời gian" : (isScore ? "Nhóm điểm" : "Nhóm số liệu");
        const row2Label = /học sinh/i.test(s) ? "Số học sinh" : (/vận động viên/i.test(s) ? "Số VĐV" : "Tần số (n)");
        const prefix = s.slice(0, firstStart).replace(/:\s*$/, "").trim();
        const tail = s.slice(cutEnd).trim();
        const imgHtml = drawGroupedFrequencyTablePng({ row1Label, row2Label, groups, freqs }, s);
        return `${prefix} như bảng sau:${imgHtml}${tail ? " " + tail : ""}`;
    }

    // Dạng 2: Bảng text nhiều dòng bắt đầu bằng "Nhóm"
    const grpIdx = s.search(/(?:\\n|<br>|\n)\s*Nhóm\b/i);
    if (grpIdx === -1) return s;

    const prefix = s.slice(0, grpIdx);
    const rest = s.slice(grpIdx);
    const tailMatch = rest.match(/(?:\\n|<br>|\n)\s*(Xét tính đúng sai|Khoảng|Phương sai|Độ lệch chuẩn|Cỡ mẫu|Tính|Tìm)[^<\n]*/i);
    const block = tailMatch ? rest.slice(0, tailMatch.index) : rest;
    const tail = tailMatch ? rest.slice(tailMatch.index) : "";

    const groupMatches = block.match(/\[\s*-?\d+(?:[.,]\d+)?\s*;\s*-?\d+(?:[.,]\d+)?\s*[\)\]]/g);
    const freqLineMatch = block.match(/Tần số(?:\s*\([^)]+\))?\s*:?\s*([^\n<]+)/i);
    if (groupMatches && groupMatches.length >= 2 && freqLineMatch) {
        const freqs = freqLineMatch[1].match(/\d+/g) || [];
        if (freqs.length === groupMatches.length) {
            const imgHtml = drawGroupedFrequencyTablePng({ groups: groupMatches, freqs }, s);
            return prefix + imgHtml + tail;
        }
    }
    return s;
}

function synthesizeVariationTableFromQuestion(stemText, qObj) {
    // Tự động suy luận bảng biến thiên khớp 100% đáp án & phương án khi AI lỡ quên chèn [DIAGRAM:{"diagramType":"variation",...}] (lỗi Câu 9!)
    const opts = (qObj && Array.isArray(qObj.options)) ? qObj.options.map(o => String(o || "").replace(/<[^>]+>/g, " ").replace(/\$/g, "")) : [];
    const ansIdx = (qObj && typeof qObj.answer === "number") ? qObj.answer : 0;
    const correctOpt = opts[ansIdx] || "";
    const solText = (qObj && qObj.solution) ? String(qObj.solution).replace(/<[^>]+>/g, " ").replace(/\$/g, "") : "";
    const bundle = [correctOpt, solText, ...opts].join(" ");

    // Tìm các mốc điểm tới hạn hữu hạn từ các khoảng (a; b)
    const numSet = new Set();
    const intRgx = /\(\s*(-?\d+(?:[.,]\d+)?|-∞|-\\infty)\s*;\s*(-?\d+(?:[.,]\d+)?|\+?∞|\+?\\infty)\s*\)/g;
    let m;
    while ((m = intRgx.exec(bundle)) !== null) {
        [m[1], m[2]].forEach(tok => {
            if (!/∞|infty/i.test(tok)) {
                const num = parseFloat(tok.replace(",", "."));
                if (!isNaN(num) && Math.abs(num) <= 20) numSet.add(num);
            }
        });
    }
    let critNums = Array.from(numSet).sort((a, b) => a - b);
    if (critNums.length >= 2) {
        // Ưu tiên 2 mốc xuất hiện trong đáp án đúng hoặc gần 0 nhất
        const ansNums = [];
        const aRgx = /-?\d+(?:[.,]\d+)?/g;
        let am;
        while ((am = aRgx.exec(correctOpt)) !== null) {
            const v = parseFloat(am[0].replace(",", "."));
            if (!isNaN(v) && !ansNums.includes(v)) ansNums.push(v);
        }
        if (ansNums.length >= 2) {
            critNums = ansNums.slice(0, 2).sort((a, b) => a - b);
        } else {
            critNums = critNums.slice(0, 2);
        }
    } else {
        critNums = [0, 2];
    }

    const x1 = String(critNums[0]).replace(".", ",");
    const x2 = String(critNums[1]).replace(".", ",");
    const asksInc = /đồng biến/i.test(stemText);
    const asksDec = /nghịch biến/i.test(stemText);
    const ansHasMidInterval = correctOpt.includes(`${x1}; ${x2}`) || correctOpt.includes(`${x1};${x2}`);
    const ansHasOuter = /∞|infty/i.test(correctOpt);

    // Mặc định: hàm bậc ba có 2 cực trị tại x1, x2
    let midPlus = true;
    if (asksInc) {
        midPlus = ansHasMidInterval ? true : (ansHasOuter ? false : true);
    } else if (asksDec) {
        midPlus = ansHasMidInterval ? false : (ansHasOuter ? true : false);
    }

    const yp = midPlus ? ["-", "0", "+", "0", "-"] : ["+", "0", "-", "0", "+"];
    const yVals = midPlus ? ["+∞", "-1", "3", "-∞"] : ["-∞", "3", "-1", "+∞"];
    const yPos = midPlus ? ["high", "low", "high", "low"] : ["low", "high", "low", "high"];

    return drawVariationTablePng({
        x: ["-∞", x1, x2, "+∞"],
        yp,
        y: yVals,
        yPos
    });
}

function buildContextAwareFallbackFreqTable(outText) {
    const isTimeMin = /thời gian|phút/i.test(outText);
    const isScore = /điểm kiểm tra|điểm thi|điểm môn/i.test(outText);
    const isAge = /tuổi/i.test(outText);
    const isWeight = /cân nặng|khối lượng|kg/i.test(outText);
    let spec;
    if (isTimeMin) {
        spec = { row1Label: "Thời gian (phút)", row2Label: "Số học sinh", groups: ["[10; 15)", "[15; 20)", "[20; 25)", "[25; 30)"], freqs: ["6", "14", "12", "8"] };
    } else if (isScore) {
        spec = { row1Label: "Nhóm điểm", row2Label: "Số học sinh", groups: ["[5; 6)", "[6; 7)", "[7; 8)", "[8; 9)", "[9; 10]"], freqs: ["4", "8", "14", "10", "4"] };
    } else if (isAge) {
        spec = { row1Label: "Độ tuổi", row2Label: "Số người", groups: ["[20; 30)", "[30; 40)", "[40; 50)", "[50; 60)"], freqs: ["8", "14", "12", "6"] };
    } else if (isWeight) {
        spec = { row1Label: "Cân nặng (kg)", row2Label: "Số học sinh", groups: ["[45; 50)", "[50; 55)", "[55; 60)", "[60; 65)"], freqs: ["6", "14", "12", "8"] };
    } else {
        spec = { row1Label: "Nhóm số liệu", row2Label: "Tần số (n)", groups: ["[150; 155)", "[155; 160)", "[160; 165)", "[165; 170)"], freqs: ["5", "12", "15", "8"] };
    }
    return drawGroupedFrequencyTablePng(spec, outText);
}

function ensureVisualConsistency(qHtml, isSolutionMode, qObj) {
    if (!qHtml || typeof qHtml !== "string") return qHtml;
    // Dọn sạch dấu ngoặc rác '}]' nếu đề cũ bị cắt thẻ DIAGRAM, và đưa thẻ [DIAGRAM:...] đầy đủ về cuối câu
    let extractedDiagTags = [];
    let cleanedInput = replaceDiagramTagsBalanced(qHtml, function(fullTag) {
        extractedDiagTags.push(fullTag);
        return " ";
    }).replace(/\s*\}\]\s*/g, " ").replace(/\s{2,}/g, " ").trim();
    if (extractedDiagTags.length > 0) {
        cleanedInput = cleanedInput + " " + extractedDiagTags.join("");
    }
    let out = renderDiagramTagInText(cleanedInput, isSolutionMode, qObj);
    out = autoParsePlainVariationBlock(out);
    out = autoParsePlainFreqTableBlock(out);

    // 0. SỬA TRIỆT ĐỂ CÂU 9: Nếu đề nhắc đến "bảng biến thiên" mà vẫn chưa có hình/bảng, tự dựng bảng biến thiên khớp 100% với phương án & đáp án!
    if (!isSolutionMode && /bảng biến thiên/i.test(out) && !/<img|<table|<svg/i.test(out)) {
        const vImg = synthesizeVariationTableFromQuestion(out, qObj);
        if (/như sau\s*:/i.test(out)) {
            out = out.replace(/(như sau\s*:)/i, `$1${vImg}`);
        } else {
            out += vImg;
        }
    }

    // 1. Only auto-attach a fallback graph when the stem EXPLICITLY asks to read from an accompanying figure/graph
    const asksToReadGraph = /hình vẽ bên|đường cong trong hình|đồ thị như hình|như hình vẽ|hình bên dưới/i.test(out);
    if (!isSolutionMode && asksToReadGraph && !/<img|<svg/i.test(out)) {
        const ratMatch = out.match(/y\s*=\s*\\frac\{\s*([+-]?\d*)\s*x\s*([+-]\s*\d+)?\s*\}\{\s*([+-]?\d*)\s*x\s*([+-]\s*\d+)?\s*\}/i);
        if (ratMatch) {
            const a1 = ratMatch[1] === "-" ? -1 : (ratMatch[1] === "" || ratMatch[1] === "+" ? 1 : Number(ratMatch[1]));
            const b1 = ratMatch[2] ? Number(ratMatch[2].replace(/\s+/g, "")) : 0;
            const c1 = ratMatch[3] === "-" ? -1 : (ratMatch[3] === "" || ratMatch[3] === "+" ? 1 : Number(ratMatch[3]));
            const d1 = ratMatch[4] ? Number(ratMatch[4].replace(/\s+/g, "")) : 0;
            const va = c1 !== 0 ? +(-d1 / c1).toFixed(2) : 1;
            const ha = c1 !== 0 ? +(a1 / c1).toFixed(2) : 2;
            const k = c1 !== 0 ? +((b1 * c1 - a1 * d1) / (c1 * c1)).toFixed(2) : -1;
            out += drawFunctionGraphPng({ kind: "rational", va, ha, k });
        } else {
            const inferredSpec = inferFunctionGraphSpecFromCorrectOption(qObj);
            if (inferredSpec) {
                out += drawFunctionGraphPng(inferredSpec);
            } else if (/tiệm cận|phân thức|\\frac/i.test(out)) {
                out += drawFunctionGraphPng({ kind: "rational", va: -1, ha: 2, k: -3 });
            } else {
                out += drawFunctionGraphPng({ kind: "cubic_pos", a: 1, b: 0, c: -3, d: 1 });
            }
        }
    }

    // 2. For grouped frequency questions (phù hợp đúng chủ đề thời gian/điểm/tuổi/chiều cao, tránh nhầm bảng 150-170 cho bài thời gian!)
    if (!isSolutionMode && !/<img|<table|<svg/i.test(out)) {
        const mentionsGrouped = /mẫu số liệu ghép nhóm/i.test(out);
        const alreadyGivenParams = /\[\s*\d+\s*;\s*\d+\s*[\)\]]|tứ phân vị|khoảng biến thiên\s*R|phương sai\s*s|độ lệch chuẩn\s*s|Q_1|Q_3|s\^2/i.test(out);
        const asksFromTable = /như bảng|bảng tần số|bảng sau|xét tính đúng sai|của\s*\d+\s*học sinh/i.test(out);
        if (mentionsGrouped && asksFromTable && !alreadyGivenParams) {
            out += buildContextAwareFallbackFreqTable(out);
        }
    }

    // 3. Tự động bổ sung hình vẽ thực tế chuẩn file mẫu Mau_cau_thuc_te.pdf khi AI quên gắn [DIAGRAM:...]
    if (!isSolutionMode && !/<img|<table|<svg/i.test(out)) {
        if (/mặt cầu|\(S\)|vùng phát sóng|vùng phủ sóng/i.test(out) && /flycam|drone|thiết bị bay|Oxyz/i.test(out)) {
            out += drawRealWorldIllustrationPng({ scene: "drone_sphere" }, false, out);
        } else if (/trực thăng|khinh khí cầu/i.test(out) && /Oxyz/i.test(out)) {
            out += drawRealWorldIllustrationPng({ scene: "two_objects_xyz" }, false, out);
        } else if (/flycam|drone|máy bay không người lái|thiết bị bay/i.test(out) && /Oxyz/i.test(out)) {
            out += drawRealWorldIllustrationPng({ scene: "drone_xyz" }, false, out);
        } else if (/bể chứa nước|bể nước|hình hộp chữ nhật không nắp/i.test(out)) {
            out += drawRealWorldIllustrationPng({ scene: "open_tank" }, false, out);
        } else if (/tấm bìa|cắt (?:bỏ )?(?:ở )?(?:bốn|4) góc|gấp (?:thành|lên).*hộp/i.test(out)) {
            out += drawRealWorldIllustrationPng({ scene: "cardboard_box" }, false, out);
        } else if (/rào|lưới thép|bức tường/i.test(out) && /khu đất|vườn|diện tích/i.test(out)) {
            out += drawRealWorldIllustrationPng({ scene: "fence_wall" }, false, out);
        } else if (/xe máy điện|tăng tốc|quãng đường.*vận tốc/i.test(out)) {
            out += drawRealWorldIllustrationPng({ scene: "vehicle_motion" }, false, out);
        } else if (/du lịch|chuyến tour|đoàn khách|xe khách/i.test(out)) {
            out += drawRealWorldIllustrationPng({ scene: "travel_revenue" }, false, out);
        } else if (/đèn chùm|dây xích.*treo|lực căng.*dây/i.test(out)) {
            out += drawRealWorldIllustrationPng({ scene: "chandelier_force" }, false, out);
        } else if (/tấm bạt/i.test(out) && /Oxyz/i.test(out)) {
            out += drawRealWorldIllustrationPng({ scene: "tarp_triangle" }, false, out);
        } else if (/dệt vải|vải lụa|hộ sản xuất.*chi phí.*lợi nhuận|linh kiện/i.test(out)) {
            out += drawRealWorldIllustrationPng({ scene: "textile_factory" }, false, out);
        } else if (/hình lập phương|hình hộp chữ nhật|hình hộp\b/i.test(out)) {
            out += drawGeometryDiagramPng({ shape: "cube" }, false);
        } else if (/hình lăng trụ tam giác|lăng trụ đứng.*tam giác/i.test(out)) {
            out += drawGeometryDiagramPng({ shape: "prism_tri" }, false);
        } else if (/hình chóp\s*S\.ABC\b|tứ diện\s*(?:đều\s*)?(?:S\.ABC|ABCD)/i.test(out)) {
            out += drawGeometryDiagramPng({ shape: "tetrahedron" }, false);
        } else if (/hình chóp tứ giác đều|hình chóp đều\s*S\.ABCD/i.test(out)) {
            out += drawGeometryDiagramPng({ shape: "regular_pyramid" }, false);
        } else if (/hình chóp\s*S\.ABCD/i.test(out)) {
            out += drawGeometryDiagramPng({ shape: "pyramid_SA_perp" }, false);
        }
    }
    return out;
}


