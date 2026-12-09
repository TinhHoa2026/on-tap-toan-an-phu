// Trình đọc file Word (.docx), chuyển đổi công thức OMML/MathType sang LaTeX chuẩn
function ommlNodeToLatex(node) {
    if (!node) return "";
    if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent;
    }
    const tag = node.localName || (node.tagName ? node.tagName.replace(/^.*:/, '') : '');
    const getChild = (name) => Array.from(node.childNodes).find(c => (c.localName || '') === name);
    const childLatex = () => Array.from(node.childNodes).map(ommlNodeToLatex).join("");

    if (tag === 't') return node.textContent || "";
    if (tag === 'f') {
        const numEl = getChild('num');
        const denEl = getChild('den');
        return `\\frac{${numEl ? ommlNodeToLatex(numEl) : ""}}{${denEl ? ommlNodeToLatex(denEl) : ""}}`;
    }
    if (tag === 'rad') {
        const degEl = getChild('deg');
        const eEl = getChild('e');
        const degStr = degEl ? ommlNodeToLatex(degEl).trim() : "";
        const eStr = eEl ? ommlNodeToLatex(eEl) : "";
        return degStr ? `\\sqrt[${degStr}]{${eStr}}` : `\\sqrt{${eStr}}`;
    }
    if (tag === 'sSup') {
        const eEl = getChild('e');
        const supEl = getChild('sup');
        return `{${eEl ? ommlNodeToLatex(eEl) : ""}}^{${supEl ? ommlNodeToLatex(supEl) : ""}}`;
    }
    if (tag === 'sSub') {
        const eEl = getChild('e');
        const subEl = getChild('sub');
        return `{${eEl ? ommlNodeToLatex(eEl) : ""}}_{${subEl ? ommlNodeToLatex(subEl) : ""}}`;
    }
    if (tag === 'sSubSup') {
        const eEl = getChild('e');
        const subEl = getChild('sub');
        const supEl = getChild('sup');
        return `{${eEl ? ommlNodeToLatex(eEl) : ""}}_{${subEl ? ommlNodeToLatex(subEl) : ""}}^{${supEl ? ommlNodeToLatex(supEl) : ""}}`;
    }
    if (tag === 'bar') {
        const eEl = getChild('e');
        return `\\overline{${eEl ? ommlNodeToLatex(eEl) : ""}}`;
    }
    if (tag === 'acc') {
        const eEl = getChild('e');
        const accPr = getChild('accPr');
        const chrEl = accPr ? Array.from(accPr.childNodes).find(c => (c.localName || '') === 'chr') : null;
        const chrVal = chrEl ? (chrEl.getAttribute('m:val') || chrEl.getAttribute('val') || '') : '';
        const inner = eEl ? ommlNodeToLatex(eEl) : "";
        if (chrVal === '\u20d7' || chrVal === '→' || chrVal === '\u2192') return `\\overrightarrow{${inner}}`;
        if (chrVal === '^' || chrVal === '\u0302') return `\\widehat{${inner}}`;
        return `\\overline{${inner}}`;
    }
    if (tag === 'nary') {
        const subEl = getChild('sub');
        const supEl = getChild('sup');
        const eEl = getChild('e');
        const naryPr = getChild('naryPr');
        const chrEl = naryPr ? Array.from(naryPr.childNodes).find(c => (c.localName || '') === 'chr') : null;
        const op = chrEl ? (chrEl.getAttribute('m:val') || chrEl.getAttribute('val') || '∫') : '∫';
        const opTex = op === '∑' ? '\\sum' : '\\int';
        const subStr = subEl ? `_{${ommlNodeToLatex(subEl)}}` : "";
        const supStr = supEl ? `^{${ommlNodeToLatex(supEl)}}` : "";
        return `${opTex}${subStr}${supStr} ${eEl ? ommlNodeToLatex(eEl) : ""}`;
    }
    if (tag === 'limLow') {
        const eEl = getChild('e');
        const limEl = getChild('lim');
        return `${eEl ? ommlNodeToLatex(eEl) : ""}_{${limEl ? ommlNodeToLatex(limEl) : ""}}`;
    }
    if (tag === 'd') {
        const dPr = getChild('dPr');
        const begChr = dPr ? Array.from(dPr.childNodes).find(c => (c.localName || '') === 'begChr') : null;
        const endChr = dPr ? Array.from(dPr.childNodes).find(c => (c.localName || '') === 'endChr') : null;
        const openC = begChr ? (begChr.getAttribute('m:val') || begChr.getAttribute('val') || '(') : '(';
        const closeC = endChr ? (endChr.getAttribute('m:val') || endChr.getAttribute('val') || ')') : ')';
        const inner = Array.from(node.childNodes).filter(c => (c.localName || '') === 'e').map(ommlNodeToLatex).join('; ');
        if (openC === '{' && (!closeC || closeC === '')) {
            return `\\left\\{ ${inner} \\right.`;
        }
        return `${openC}${inner}${closeC}`;
    }
    if (tag === 'eqArr' || tag === 'm') {
        const rows = Array.from(node.childNodes).filter(c => ['e', 'mr'].includes(c.localName || ''));
        return rows.map(ommlNodeToLatex).join('; ');
    }
    return childLatex();
}

function decodeMathTypeBinData(uint8Arr) {
    try {
        const raw = new TextDecoder('latin1').decode(uint8Arr);
        const matches = raw.match(/[A-Za-z0-9αβγδεζηθλμνξπρστυφχψω≤≥≠±∞√∑∫∈∉⊂⊃∪∩→↔⇒⇔π]+/g) || [];
        const filtered = matches.filter(s => s.length >= 2 && /[A-Za-z0-9α-ωπ√∑∫≤≥≠±∞]/.test(s));
        return filtered.slice(0, 8).join(' ');
    } catch (e) {
        return "";
    }
}

async function extractMathSymbolsFromDocxZip(arrayBuffer) {
    const latexParts = [];
    const mathTypeChips = [];
    try {
        if (typeof JSZip !== 'undefined') {
            const zip = await JSZip.loadAsync(arrayBuffer);
            const docXmlFile = zip.file("word/document.xml");
            if (docXmlFile) {
                const xmlStr = await docXmlFile.async("string");
                const parser = new DOMParser();
                const xmlDoc = parser.parseFromString(xmlStr, "application/xml");
                const oMathNodes = xmlDoc.getElementsByTagNameNS("http://schemas.openxmlformats.org/officeDocument/2006/math", "oMath");
                for (let i = 0; i < oMathNodes.length; i++) {
                    const ltx = ommlNodeToLatex(oMathNodes[i]).trim();
                    if (ltx) latexParts.push(`$${ltx}$`);
                }
            }
            const entryNames = Object.keys(zip.files);
            for (const name of entryNames) {
                if (/mathtype|equation|oleObject|embeddings/i.test(name) && !zip.files[name].dir) {
                    const bytes = await zip.files[name].async("uint8array");
                    const snippet = decodeMathTypeBinData(bytes);
                    if (snippet) mathTypeChips.push(`<span class="math-eq-chip">MathType: ${snippet}</span>`);
                }
            }
        }
    } catch (e) {}
    return { latexParts, mathTypeChips };
}

function detectLevelFromText(txt, fallbackLevel) {
    const m = txt.match(/\[(NB|TH|VD|VDC|VDT)\]/i);
    if (!m) return fallbackLevel;
    const code = m[1].toUpperCase();
    if (code.startsWith("NB")) return "NB";
    if (code.startsWith("TH")) return "TH";
    return "VD";
}

function stripLevelTag(htmlOrText) {
    return htmlOrText
        .replace(/(?:<[^>]+>\s*)*\[(NB|TH|VD|VDC|VDT)\](?:\s*<\/[^>]+>)*\s*/gi, " ")
        .replace(/\s{2,}/g, " ")
        .trim();
}

async function preprocessDocxWithInlineMath(arrayBuffer) {
    let latexCount = 0;
    let mathTypeChips = [];
    let processedBuffer = arrayBuffer;
    try {
        if (typeof JSZip !== 'undefined') {
            const zip = await JSZip.loadAsync(arrayBuffer);
            const docXmlFile = zip.file("word/document.xml");
            if (docXmlFile) {
                const xmlStr = await docXmlFile.async("string");
                const parser = new DOMParser();
                const xmlDoc = parser.parseFromString(xmlStr, "application/xml");
                const wNs = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
                const mNs = "http://schemas.openxmlformats.org/officeDocument/2006/math";

                // Chuyển toàn bộ m:oMathPara và m:oMath thành w:r > w:t chứa $LaTeX$ ngay đúng vị trí trong câu
                const oMathParas = Array.from(xmlDoc.getElementsByTagNameNS(mNs, "oMathPara"));
                oMathParas.forEach(paraNode => {
                    const innerMaths = Array.from(paraNode.getElementsByTagNameNS(mNs, "oMath"));
                    const ltx = innerMaths.map(ommlNodeToLatex).join(" ").trim();
                    if (ltx && paraNode.parentNode) {
                        latexCount++;
                        const rEl = xmlDoc.createElementNS(wNs, "w:r");
                        const tEl = xmlDoc.createElementNS(wNs, "w:t");
                        tEl.setAttribute("xml:space", "preserve");
                        tEl.textContent = ` $${ltx}$ `;
                        rEl.appendChild(tEl);
                        paraNode.parentNode.replaceChild(rEl, paraNode);
                    }
                });

                const oMaths = Array.from(xmlDoc.getElementsByTagNameNS(mNs, "oMath"));
                oMaths.forEach(mathNode => {
                    const ltx = ommlNodeToLatex(mathNode).trim();
                    if (ltx && mathNode.parentNode) {
                        latexCount++;
                        const rEl = xmlDoc.createElementNS(wNs, "w:r");
                        const tEl = xmlDoc.createElementNS(wNs, "w:t");
                        tEl.setAttribute("xml:space", "preserve");
                        tEl.textContent = ` $${ltx}$ `;
                        rEl.appendChild(tEl);
                        mathNode.parentNode.replaceChild(rEl, mathNode);
                    }
                });

                const serializer = new XMLSerializer();
                const updatedXml = serializer.serializeToString(xmlDoc);
                zip.file("word/document.xml", updatedXml);
                processedBuffer = await zip.generateAsync({ type: "arraybuffer" });

                const dollarMatches = updatedXml.match(/\$[^$]+\$/g) || [];
                if (dollarMatches.length > latexCount) {
                    latexCount = dollarMatches.length;
                }
            }

            const entryNames = Object.keys(zip.files);
            for (const name of entryNames) {
                if (/mathtype|equation|oleObject|embeddings/i.test(name) && !zip.files[name].dir) {
                    const bytes = await zip.files[name].async("uint8array");
                    const snippet = decodeMathTypeBinData(bytes);
                    if (snippet) mathTypeChips.push(`<span class="math-eq-chip">MathType: ${snippet}</span>`);
                }
            }
        }
    } catch (e) {}
    return { processedBuffer, latexCount, mathTypeChips };
}

async function handleWordFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const lessonId = document.getElementById('wu-lesson').value;
    const defaultLevel = document.getElementById('wu-level').value;
    const statusEl = document.getElementById('wu-status');
    const previewEl = document.getElementById('wu-preview-list');
    const saveActions = document.getElementById('wu-save-actions');

    statusEl.innerText = "⏳ Đang đọc file Word, nhận diện ký hiệu MathType / LaTeX và hình vẽ...";
    previewEl.innerHTML = "";
    saveActions.classList.add('hidden');

    try {
        const arrayBuffer = await file.arrayBuffer();
        const { processedBuffer, latexCount, mathTypeChips } = await preprocessDocxWithInlineMath(arrayBuffer);

        if (typeof mammoth === 'undefined') {
            alert("Thư viện đọc file Word chưa tải xong, vui lòng thử lại sau 2 giây.");
            return;
        }

        const result = await mammoth.convertToHtml({ arrayBuffer: processedBuffer });
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = result.value;

        const blocks = [];
        Array.from(tempDiv.children).forEach(el => {
            const tag = el.tagName.toLowerCase();
            if (tag === 'p' || tag === 'div' || tag === 'table') {
                const underlinedTexts = [];
                el.querySelectorAll('u').forEach(uEl => {
                    const ut = uEl.textContent.trim();
                    if (ut) underlinedTexts.push(ut);
                });
                // Nếu gạch chân bao cả dòng hoặc ký tự đầu tiên là chữ cái phương án gạch chân
                const firstU = el.querySelector('u');
                if (firstU) {
                    const mFirst = firstU.textContent.trim().match(/^([A-D])(?:[\.\)]|\b)/i);
                    if (mFirst) underlinedTexts.push(mFirst[1].toUpperCase());
                }
                el.querySelectorAll('img').forEach(img => {
                    img.style.maxWidth = "340px";
                    img.style.height = "auto";
                });
                const pHtml = el.innerHTML.trim();
                const pText = el.textContent.trim();
                const isPlaceholderImgText = /^(hình vẽ \(nếu có\)|hình vẽ chi tiết của lời giải \(nếu có\))$/i.test(pText);
                if (!isPlaceholderImgText && (pText || pHtml.includes("<img"))) {
                    blocks.push({ html: pHtml, plain: pText, underlined: underlinedTexts });
                }
            }
        });

        const chapterObj = CURRICULUM_TREE[selectedFolderGrade].chapters.find(c =>
            c.lessons.some(l => l.id === lessonId)
        );
        const chapterId = chapterObj ? chapterObj.id : "";

        const parsedQuestions = [];
        let currentQ = null;
        let mode = "question";
        let qCounter = 1;

        function finalizeQuestion() {
            if (!currentQ) return;
            if (currentQ.type === "tf") {
                currentQ.level = "";
                if (Array.isArray(currentQ.statements)) {
                    currentQ.statements = currentQ.statements.filter(Boolean).slice(0, 4);
                }
            }
            if (currentQ.solution) {
                currentQ.solution = String(currentQ.solution).replace(/^(?:<[^>]+>\s*)*(?:lời\s*giải\s*:\s*(?:<\/[^>]+>\s*)*)+/i, "").trim();
            }
            if (currentQ.type === "mcq") {
                if (!currentQ.options || currentQ.options.length < 2) {
                    currentQ.type = "short";
                    currentQ.answer = currentQ.shortAnswer || "";
                }
            } else if (currentQ.type === "tf") {
                if (!currentQ.statements || currentQ.statements.length === 0) {
                    currentQ.type = "short";
                    currentQ.answer = currentQ.shortAnswer || "";
                }
            }
            applyMathTypeConversionToQuestion(currentQ);
            parsedQuestions.push(currentQ);
            currentQ = null;
            mode = "question";
        }

        blocks.forEach(blk => {
            const plain = blk.plain;
            const htmlChunk = blk.html;
            const isQuestionStart = /^câu\s*\d+\s*(?:\[(?:NB|TH|VD|VDC|VDT)\]\s*)?:/i.test(plain);
            const isAnswerLine = /^đáp\s*án\s*:/i.test(plain);
            const isSolutionStart = /^lời\s*giải\s*:/i.test(plain);
            const isSubExplainLine = /^giải\s*ý\s*:/i.test(plain);
            const isTfLine = /^[a-d][\.\)]\s*/.test(plain);
            const isOptionLine = !isTfLine && /^[A-D][\.\)]\s*/.test(plain);

            if (isQuestionStart) {
                finalizeQuestion();
                const cycleLevels = ["NB", "TH", "VD"];
                const explicitMatch = plain.match(/\[(NB|TH|VD|VDC|VDT)\]/i);
                const qLevel = window._tfOnlyImportMode
                    ? ""
                    : (explicitMatch
                        ? detectLevelFromText(plain, defaultLevel)
                        : (window._batchImportAllMode ? cycleLevels[(qCounter - 1) % cycleLevels.length] : defaultLevel));
                const initType = window._tfOnlyImportMode ? "tf" : "mcq";
                const qTextHtml = stripLevelTag(
                    htmlChunk.replace(/^(?:<[^>]+>\s*)*câu\s*\d+\s*(?:\[(?:NB|TH|VD|VDC|VDT)\]\s*)?:\s*(?:<\/[^>]+>\s*)*/i, "")
                ).trim();
                currentQ = {
                    id: `WORD_${selectedFolderGrade}_${lessonId}_${qLevel || 'DS'}_${Date.now()}_${qCounter++}`,
                    grade: selectedFolderGrade,
                    chapterId,
                    lessonId,
                    type: initType,
                    level: qLevel,
                    q: qTextHtml,
                    options: [],
                    answer: 0,
                    statements: [],
                    shortAnswer: "",
                    solution: ""
                };
                mode = "question";
                return;
            }

            if (!currentQ) return;

            if (isSubExplainLine && currentQ.type === "tf" && currentQ.statements.length > 0) {
                const lastSt = currentQ.statements[currentQ.statements.length - 1];
                const expClean = htmlChunk.replace(/^giải\s*ý\s*:\s*/i, "").trim();
                const mBool = plain.replace(/^giải\s*ý\s*:\s*/i, "").trim().match(/^(đúng|sai)\b/i);
                if (mBool) {
                    lastSt.correct = mBool[1].toLowerCase() === "đúng";
                }
                lastSt.explain = expClean;
                return;
            }

            if (isAnswerLine) {
                const ansContent = plain.replace(/^đáp\s*án\s*:\s*/i, "").trim();
                if (/[a-d][\.\)]\s*(đúng|sai)/i.test(ansContent)) {
                    currentQ.type = "tf";
                    const parts = ansContent.split(/[;\n]+/);
                    parts.forEach(pt => {
                        const mSub = pt.match(/([a-d])[\.\)]\s*(đúng|sai)/i);
                        if (mSub) {
                            const idx = "abcd".indexOf(mSub[1].toLowerCase());
                            const val = mSub[2].toLowerCase() === "đúng";
                            if (currentQ.statements[idx]) {
                                currentQ.statements[idx].correct = val;
                            }
                        }
                    });
                } else if (/^[A-D]$/i.test(ansContent)) {
                    currentQ.type = "mcq";
                    currentQ.answer = "ABCD".indexOf(ansContent.toUpperCase());
                    currentQ._hasExplicitAnswer = true;
                } else if (ansContent) {
                    currentQ.type = "short";
                    currentQ.shortAnswer = ansContent;
                    currentQ.answer = ansContent;
                    currentQ._hasExplicitAnswer = true;
                }
                return;
            }

            if (isSolutionStart) {
                mode = "solution";
                const solAfterColon = htmlChunk.replace(/^(?:<[^>]+>\s*)*(?:lời\s*giải\s*:\s*(?:<\/[^>]+>\s*)*)+/i, "").trim();
                if (solAfterColon) {
                    currentQ.solution += (currentQ.solution ? "<br>" : "") + solAfterColon;
                }
                return;
            }

            if (mode === "solution") {
                currentQ.solution += (currentQ.solution ? "<br>" : "") + htmlChunk;
                return;
            }

            if (isOptionLine && currentQ.type === "mcq") {
                const optMatch = plain.match(/^([A-D])[\.\)]/i);
                const optLetter = optMatch ? optMatch[1].toUpperCase() : "";
                const optIdx = "ABCD".indexOf(optLetter);
                const isUnderlinedLetter = blk.underlined.some(u =>
                    u.replace(/[\.\)\s]/g, "").toUpperCase() === optLetter
                );
                if (isUnderlinedLetter && optIdx >= 0) {
                    currentQ.answer = optIdx;
                    currentQ._hasExplicitAnswer = true;
                }
                const cleanOptHtml = htmlChunk.replace(/^(?:<[^>]+>\s*)*[A-D][\.\)]\s*(?:<\/[^>]+>\s*)*/i, "").trim();
                const cleanOptPlain = plain.replace(/^[A-D][\.\)]\s*/i, "").trim();
                currentQ.options.push(cleanOptHtml || cleanOptPlain);
                mode = "option";
            } else if (mode === "option" && currentQ.type === "mcq" && currentQ.options.length > 0 && currentQ.options.length <= 4) {
                const prevOpt = currentQ.options[currentQ.options.length - 1] || "";
                currentQ.options[currentQ.options.length - 1] = prevOpt ? `${prevOpt} ${htmlChunk}` : htmlChunk;
            } else if (isTfLine) {
                currentQ.type = "tf";
                const subLetterIdx = "abcd".indexOf(plain.trim()[0].toLowerCase());
                const subLevel = detectLevelFromText(plain, currentQ.level);
                const cleanStmtHtml = stripLevelTag(
                    htmlChunk.replace(/^(?:<[^>]+>\s*)*[a-d][\.\)]\s*(?:<\/[^>]+>\s*)*/i, "")
                );
                const stObj = {
                    text: cleanStmtHtml || plain,
                    level: subLevel,
                    correct: true,
                    explain: ""
                };
                if (subLetterIdx >= 0 && subLetterIdx < 4) {
                    currentQ.statements[subLetterIdx] = stObj;
                } else if (currentQ.statements.length < 4) {
                    currentQ.statements.push(stObj);
                }
            } else {
                currentQ.q += (currentQ.q ? "<br>" : "") + htmlChunk;
            }
        });

        finalizeQuestion();

        if (mathTypeChips.length > 0 && parsedQuestions.length > 0) {
            parsedQuestions[0].q += "<br>" + mathTypeChips.join(" ");
        }

        parsedQuestions.forEach(item => {
            if (item.type === "mcq" && item.options.length === 0) {
                item.type = "essay";
            }
            if (!item.solution) {
                item.solution = "Đã nạp từ file Word: " + file.name;
            }
        });

        const draftKey = `${selectedFolderGrade}_${lessonId}`;
        wordUploadDrafts[draftKey] = parsedQuestions;

        const imgCount = (result.value.match(/<img/g) || []).length;
        statusEl.innerText = `✔ Đã đọc file "${file.name}" (${parsedQuestions.length} câu hỏi, ${imgCount} hình vẽ, ${latexCount} biểu thức toán/LaTeX).`;

        previewEl.innerHTML = parsedQuestions.map((pq, idx) => {
            let typeLabel = "Trắc nghiệm";
            if (pq.type === "tf") typeLabel = "Đúng / Sai";
            else if (pq.type === "short") typeLabel = "Trả lời ngắn";
            else if (pq.type === "essay") typeLabel = "Tự luận";

            let extraHtml = "";
            if (pq.type === "mcq") {
                extraHtml = `<div style="font-size:0.88rem; color:var(--muted); margin-top:6px;">Phương án: ${pq.options.join(" | ")} <b>(Đáp án: ${"ABCD"[pq.answer] || "A"})</b></div>`;
            } else if (pq.type === "tf") {
                extraHtml = `<ul style="margin:6px 0; padding-left:18px; font-size:0.88rem;">${pq.statements.map((st, sIdx) => `<li><b>${"abcd"[sIdx]})</b> ${st.level ? `<b>[${st.level}]</b> ` : ''}${st.text} — <b>${st.correct ? "Đúng" : "Sai"}</b></li>`).join("")}</ul>`;
            } else if (pq.type === "short") {
                extraHtml = `<div style="font-size:0.88rem; color:var(--success); margin-top:6px;"><b>Đáp án ngắn:</b> ${pq.answer}</div>`;
            }

            return `
                <div class="preview-q-item">
                    <div>${pq.type === 'tf' ? `<span class="badge" style="background:#dcfce7; color:#166534;">${typeLabel}</span>` : `<span class="badge">${typeLabel}</span>`} <b>Câu ${idx + 1}:</b> ${pq.type !== 'tf' && pq.level ? `<b>[${pq.level}]</b> ` : ''}${pq.q}</div>
                    ${extraHtml}
                    <div class="solution-box"><b>Lời giải:</b> ${pq.solution}</div>
                </div>
            `;
        }).join('');

        if (parsedQuestions.length > 0) {
            saveActions.classList.remove('hidden');
        }
        renderMath();
    } catch (err) {
        statusEl.innerText = "❌ Lỗi khi đọc file Word: " + err.message;
    }
}

function confirmAddWordQuestionsToBank() {
    const lessonId = document.getElementById('wu-lesson').value;
    const draftKey = `${selectedFolderGrade}_${lessonId}`;
    const items = wordUploadDrafts[draftKey] || [];
    if (items.length === 0) {
        alert("Chưa có câu hỏi nào được đọc từ file Word.");
        return;
    }

    items.forEach(it => {
        if (it.type === "tf") {
            it.level = "";
        } else if (!it.level) {
            it.level = "NB";
        }
        applyMathTypeConversionToQuestion(it);
    });
    window._batchImportAllMode = false;
    window._tfOnlyImportMode = false;
    window.REGISTER_QUESTIONS(items);
    let existingSaved = [];
    try { existingSaved = JSON.parse(localStorage.getItem('CUSTOM_WORD_QUESTIONS') || '[]'); } catch (e) {}
    existingSaved.push(...items);
    localStorage.setItem('CUSTOM_WORD_QUESTIONS', JSON.stringify(existingSaved));

    delete wordUploadDrafts[draftKey];
    expandedLessonDrawerKey = draftKey;
    alert(`Đã đưa ${items.length} câu hỏi vào ngân hàng.`);
    renderQuestionBankTreePanel();
    renderMath();
}


// =========================================================================
// ĐỒNG BỘ ĐỀ KIỂM TRA / ĐỀ AI QUA GOOGLE SHEETS (SHEET "DeThi") + FILE GITHUB (danh_sach_de_thi.js)
