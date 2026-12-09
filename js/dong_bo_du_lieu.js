// Hệ thống đồng bộ đề thi, quản lý danh sách đề & giao diện Tab Đề kiểm tra
window._examSyncState = { status: "idle", text: "", sheetsSupported: null, remoteCount: 0 };

function compactQuestionForCloudSync(q) {
    if (!q || typeof q !== "object") return q;
    const src = (q._rawSource && typeof q._rawSource === "object") ? { ...q, ...q._rawSource } : { ...q };
    delete src._rawSource;
    // Rút gọn ảnh PNG vẽ bằng Canvas (có thể tự vẽ lại từ câu hỏi) để không vượt giới hạn 50.000 ký tự/ô của Google Sheets
    const stripAutoCanvasImg = (s) => {
        if (typeof s !== "string") return s;
        if (s.length > 1800 && /data:image\/png;base64,/i.test(s)) {
            return s.replace(/<img[^>]+src=["']data:image\/png;base64,[^"']{1200,}["'][^>]*>/gi, "").trim();
        }
        return s;
    };
    src.q = stripAutoCanvasImg(src.q || "");
    src.solution = stripAutoCanvasImg(src.solution || "");
    return src;
}

function getRecommendedAppsScriptCode() {
    return `function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : "getScores";
  if (action === "getExams") {
var sh = ss.getSheetByName("DeThi");
if (!sh) return ContentService.createTextOutput(JSON.stringify({ ok: true, exams: [] })).setMimeType(ContentService.MimeType.JSON);
var values = sh.getDataRange().getValues();
var out = [];
for (var i = 1; i < values.length; i++) {
  var r = values[i];
  if (!r[0]) continue;
  var jsonStr = "";
  for (var c = 4; c < r.length; c++) { if (r[c]) jsonStr += String(r[c]); }
  out.push({ examId: String(r[0]), grade: String(r[1]), title: String(r[2]), password: String(r[3] || ""), examJson: jsonStr });
}
return ContentService.createTextOutput(JSON.stringify({ ok: true, exams: out })).setMimeType(ContentService.MimeType.JSON);
  }
  var scoreSh = ss.getSheets()[0];
  var data = scoreSh.getDataRange().getValues();
  var res = [];
  for (var j = 1; j < data.length; j++) {
res.push({ time: data[j][0], name: data[j][1], cls: data[j][2], exam: data[j][3], score: data[j][4], detail: data[j][5] });
  }
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var body = JSON.parse(e.postData.contents || "{}");
  if (body.action === "saveExam" || body.action === "deleteExam") {
var sh = ss.getSheetByName("DeThi") || ss.insertSheet("DeThi");
if (sh.getLastRow() === 0) sh.appendRow(["examId", "grade", "title", "password", "chunk1", "chunk2", "chunk3"]);
var rows = sh.getDataRange().getValues();
var foundRow = -1;
for (var i = 1; i < rows.length; i++) {
  if (String(rows[i][0]) === String(body.examId)) { foundRow = i + 1; break; }
}
if (body.action === "deleteExam") {
  if (foundRow > 0) sh.deleteRow(foundRow);
  return ContentService.createTextOutput(JSON.stringify({ ok: true, deleted: true })).setMimeType(ContentService.MimeType.JSON);
}
var raw = String(body.examJson || "");
var chunks = [];
for (var p = 0; p < raw.length; p += 45000) chunks.push(raw.substring(p, p + 45000));
var rowData = [body.examId, body.grade || "", body.title || "", body.password || "", chunks[0] || "", chunks[1] || "", chunks[2] || ""];
if (foundRow > 0) sh.getRange(foundRow, 1, 1, rowData.length).setValues([rowData]);
else sh.appendRow(rowData);
return ContentService.createTextOutput(JSON.stringify({ ok: true, saved: body.examId })).setMimeType(ContentService.MimeType.JSON);
  }
  var scoreSh = ss.getSheets()[0];
  scoreSh.appendRow([new Date().toLocaleString("vi-VN"), body.name || "", body.cls || "", body.exam || "", body.score || "", body.detail || ""]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}`;
}

function openSyncCenterModal(diagText) {
    const modal = document.getElementById('sync-center-modal');
    const diagEl = document.getElementById('sync-center-diag');
    const codeEl = document.getElementById('sync-apps-script-code');
    const cfgSaved = (() => { try { return JSON.parse(localStorage.getItem('GH_SYNC_CFG') || '{}'); } catch (e) { return {}; } })();
    const repoEl = document.getElementById('gh-sync-repo');
    const tokEl = document.getElementById('gh-sync-token');
    if (repoEl && !repoEl.value) repoEl.value = cfgSaved.repo || "TinhHoa2026/on-tap-toan-an-phu";
    if (tokEl && !tokEl.value && cfgSaved.token) tokEl.value = cfgSaved.token;
    if (diagEl) diagEl.innerHTML = diagText || "Web GitHub Pages là web tĩnh: đề giáo viên tạo trên máy tính cần được <b>phát hành lên GitHub</b> (Cách 1 hoặc 2) hoặc <b>đồng bộ Google Sheets</b> (Cách 3) thì điện thoại học sinh mới tải về được.";
    if (codeEl) codeEl.value = getRecommendedAppsScriptCode();
    if (modal) modal.classList.remove('hidden');
}

function closeSyncCenterModal() {
    const modal = document.getElementById('sync-center-modal');
    if (modal) modal.classList.add('hidden');
}

function copyRecommendedAppsScriptCode() {
    const codeEl = document.getElementById('sync-apps-script-code');
    if (!codeEl) return;
    codeEl.select();
    try {
        navigator.clipboard.writeText(codeEl.value);
        alert("✔ Đã sao chép mã Google Apps Script chuẩn! Thầy dán vào Apps Script rồi chọn Triển khai (Deploy) → Phiên bản mới.");
    } catch (e) {
        document.execCommand("copy");
        alert("✔ Đã sao chép mã Google Apps Script.");
    }
}

function buildPublishedExamsBundleObject() {
    const delSet = new Set([
        ...getDeletedExamIdsSet(),
        ...(window.PUBLISHED_DELETED_IDS || [])
    ]);
    const localCreated = JSON.parse(localStorage.getItem('CUSTOM_MATRIX_EXAMS') || '[]');
    const mergedMap = new Map();
    [...(window.PUBLISHED_EXAMS || []), ...localCreated].forEach(rawEx => {
        const ex = normalizeSingleExamRecord(rawEx);
        if (ex && ex.id && !delSet.has(ex.id) && !MATRIX_EXAMS.some(m => m.id === ex.id)) {
            mergedMap.set(ex.id, ex);
        }
    });
    const examsOut = [...mergedMap.values()];
    const localPools = JSON.parse(localStorage.getItem('AI_CLONED_EXAM_POOLS') || '{}');
    const poolsOut = {};
    examsOut.forEach(ex => {
        const p = localPools[ex.id] || (window.PUBLISHED_EXAM_POOLS || {})[ex.id];
        if (Array.isArray(p) && p.length > 0) {
            poolsOut[ex.id] = p;
        }
    });
    return {
        updatedAt: new Date().toISOString(),
        exams: examsOut,
        pools: poolsOut,
        deletedIds: [...delSet]
    };
}

function downloadPublishedExamsJsFile() {
    try {
        const bundle = buildPublishedExamsBundleObject();
        const jsContent =
            "// File đồng bộ toàn bộ Đề kiểm tra & Đề ôn luyện cho mọi điện thoại và máy tính\n" +
            "// Tạo lúc: " + new Date().toLocaleString('vi-VN') + "\n" +
            "window.REGISTER_PUBLISHED_EXAMS(\n" +
            JSON.stringify(bundle.exams, null, 2) + ",\n" +
            JSON.stringify(bundle.pools, null, 2) + ",\n" +
            JSON.stringify(bundle.deletedIds, null, 2) + "\n" +
            ");\n";
        const blob = new Blob([jsContent], { type: "application/javascript;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "danh_sach_de_thi.js";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1200);
        alert(`✔ Đã tải file "danh_sach_de_thi.js" gồm ${bundle.exams.length} đề thi!\n\nThầy tải file này lên kho GitHub (cạnh file index.html) rồi bấm Commit changes. Sau 30 giây mọi điện thoại học sinh sẽ thấy đủ 100% đề!`);
    } catch (err) {
        alert("❌ Không thể xuất file danh_sach_de_thi.js: " + err.message);
    }
}

function downloadPublishedExamsJsonFile() {
    try {
        const bundle = buildPublishedExamsBundleObject();
        const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "danh_sach_de_thi.json";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1200);
        alert(`✔ Đã tải file "danh_sach_de_thi.json" gồm ${bundle.exams.length} đề thi! Tải file này lên kho GitHub cạnh index.html là xong.`);
    } catch (err) {
        alert("❌ Không thể xuất file danh_sach_de_thi.json: " + err.message);
    }
}

function saveGitHubSyncSettings() {
    const repo = (document.getElementById('gh-sync-repo')?.value || "TinhHoa2026/on-tap-toan-an-phu").trim();
    const token = (document.getElementById('gh-sync-token')?.value || "").trim();
    try {
        localStorage.setItem('GH_SYNC_CFG', JSON.stringify({ repo, token }));
    } catch (e) {}
    const st = document.getElementById('gh-sync-status');
    if (st) st.innerText = token ? "✔ Đã lưu GitHub Token trên máy này." : "⚠️ Chưa nhập Token.";
}

function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
}

async function publishExamsDirectlyToGitHub() {
    const cfgSaved = (() => { try { return JSON.parse(localStorage.getItem('GH_SYNC_CFG') || '{}'); } catch (e) { return {}; } })();
    const repo = (document.getElementById('gh-sync-repo')?.value || cfgSaved.repo || "TinhHoa2026/on-tap-toan-an-phu").trim();
    const token = (document.getElementById('gh-sync-token')?.value || cfgSaved.token || "").trim();
    const stEl = document.getElementById('gh-sync-status');
    const btn = document.getElementById('btn-gh-direct-push');

    if (!token) {
        openSyncCenterModal("🔑 Để đẩy đề tự động 1 chạm lên GitHub, thầy dán <b>GitHub Token</b> vào ô Cách 1 (hoặc dùng <b>Cách 2: Tải file danh_sach_de_thi.js</b> không cần Token).");
        return;
    }
    saveGitHubSyncSettings();
    if (btn) btn.disabled = true;
    if (stEl) stEl.innerText = "⏳ Đang phát hành danh_sach_de_thi.json lên GitHub...";

    try {
        const bundle = buildPublishedExamsBundleObject();
        const filePath = "danh_sach_de_thi.json";
        const apiUrl = `https://api.github.com/repos/${repo}/contents/${filePath}`;
        let sha = undefined;
        const getResp = await fetch(apiUrl, {
            headers: { "Authorization": `Bearer ${token}`, "Accept": "application/vnd.github+json" }
        });
        if (getResp.ok) {
            const existing = await getResp.json();
            sha = existing.sha;
        }
        const putResp = await fetch(apiUrl, {
            method: "PUT",
            headers: {
                "Authorization": `Bearer ${token}`,
                "Accept": "application/vnd.github+json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: `Cap nhat ${bundle.exams.length} de thi cho hoc sinh (${new Date().toLocaleString('vi-VN')})`,
                content: utf8ToBase64(JSON.stringify(bundle, null, 2)),
                sha
            })
        });
        if (!putResp.ok) {
            const errTxt = await putResp.text();
            throw new Error(`GitHub HTTP ${putResp.status}: ${errTxt.slice(0, 140)}`);
        }
        bundle.exams.forEach(ex => window._cloudConfirmedExamIds.add(ex.id));
        window.PUBLISHED_EXAMS = bundle.exams;
        window._examSyncState = {
            status: "ok",
            text: `✔ Đã phát hành ${bundle.exams.length} đề trực tiếp lên GitHub! Chờ ~30 giây là mọi điện thoại học sinh thấy đủ.`,
            sheetsSupported: window._examSyncState.sheetsSupported,
            remoteCount: bundle.exams.length
        };
        if (stEl) stEl.innerText = `✔ Phát hành thành công ${bundle.exams.length} đề lên GitHub!`;
        if (typeof renderExamsPanel === "function") renderExamsPanel();
        alert(`✔ Đã đẩy thẳng ${bundle.exams.length} đề thi lên GitHub (${repo}) thành công!\n\nSau khoảng 30 giây, học sinh mở trên điện thoại bấm "Tải đề mới nhất" sẽ thấy đầy đủ 100%.`);
    } catch (err) {
        if (stEl) stEl.innerText = "❌ Lỗi: " + err.message;
        alert("❌ Không đẩy trực tiếp được lên GitHub: " + err.message + "\n\nThầy có thể dùng Cách 2 (Tải file danh_sach_de_thi.js rồi upload thủ công lên GitHub).");
    } finally {
        if (btn) btn.disabled = false;
    }
}

function syncExamToGoogleSheets(examObj, questionsArr) {
    try {
        const url = (siteConfig && siteConfig.sheetsUrl) ? String(siteConfig.sheetsUrl).trim() : "";
        if (!url || !examObj || !examObj.id) return Promise.resolve(false);
        let qList = Array.isArray(questionsArr) && questionsArr.length > 0 ? questionsArr : [];
        if (qList.length === 0) {
            try {
                const pools = JSON.parse(localStorage.getItem('AI_CLONED_EXAM_POOLS') || '{}');
                if (Array.isArray(pools[examObj.id])) qList = pools[examObj.id];
            } catch (e) {}
        }
        const compactQs = qList.map(compactQuestionForCloudSync);
        let bundleStr = JSON.stringify({ exam: examObj, questions: compactQs });
        if (bundleStr.length > 48000) {
            // Nếu vẫn vượt ngưỡng 1 ô Sheets do quá nhiều ảnh Word nhúng, giữ nguyên cấu trúc đề + câu hỏi rút gọn ảnh
            const lighterQs = compactQs.map(q => ({
                ...q,
                q: String(q.q || "").replace(/<img[^>]*data:image[^>]*>/gi, ""),
                solution: String(q.solution || "").replace(/<img[^>]*data:image[^>]*>/gi, "")
            }));
            bundleStr = JSON.stringify({ exam: examObj, questions: lighterQs });
        }
        const payload = {
            action: "saveExam",
            sheetName: "DeThi",
            examId: examObj.id,
            grade: String(examObj.grade || ""),
            title: String(examObj.title || ""),
            password: String(examObj.password || ""),
            examJson: bundleStr
        };
        return fetch(url, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(payload)
        }).then(() => true).catch(() => false);
    } catch (e) {
        return Promise.resolve(false);
    }
}

function deleteExamFromGoogleSheets(examId) {
    try {
        const url = (siteConfig && siteConfig.sheetsUrl) ? String(siteConfig.sheetsUrl).trim() : "";
        if (!url || !examId) return;
        fetch(url, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({ action: "deleteExam", sheetName: "DeThi", examId })
        }).catch(() => {});
    } catch (e) {}
}

async function pushAllLocalExamsToGoogleSheets(showFeedback) {
    try {
        const localCreated = JSON.parse(localStorage.getItem('CUSTOM_MATRIX_EXAMS') || '[]');
        const pools = JSON.parse(localStorage.getItem('AI_CLONED_EXAM_POOLS') || '{}');
        const delSet = getDeletedExamIdsSet();
        const validList = localCreated.filter(e => e && e.id && !delSet.has(e.id));

        window._examSyncState = { status: "syncing", text: `⏳ Đang đẩy & kiểm tra ${validList.length} đề lên Google Sheets...`, sheetsSupported: null, remoteCount: 0 };
        if (typeof renderExamsPanel === "function") renderExamsPanel();

        for (const ex of validList) {
            await syncExamToGoogleSheets(ex, pools[ex.id] || []);
        }
        await new Promise(r => setTimeout(r, 1400));

        const verifyRes = await pullExamsFromGoogleSheets(true, false);
        if (verifyRes && verifyRes.sheetsSupported && verifyRes.remoteCount > 0) {
            window._examSyncState = {
                status: "ok",
                text: `✔ Đã xác nhận đồng bộ ${verifyRes.remoteCount} đề trên Google Sheets (Học sinh điện thoại thấy đầy đủ).`,
                sheetsSupported: true,
                remoteCount: verifyRes.remoteCount
            };
            if (typeof renderExamsPanel === "function") renderExamsPanel();
            if (showFeedback) {
                alert(`✔ Đồng bộ thành công! Máy chủ Google Sheets đã lưu ${verifyRes.remoteCount} đề. Học sinh đăng nhập điện thoại sẽ thấy đầy đủ.`);
            }
        } else {
            const reason = verifyRes?.reason || "Google Apps Script hiện tại chưa bật hàm lưu/đọc sheet DeThi (hiện chỉ có hàm lưu điểm).";
            window._examSyncState = {
                status: "warn",
                text: `⚠️ Chưa đồng bộ được qua Google Sheets (${reason}). Hãy dùng nút "📦 Tải file đồng bộ GitHub" để điện thoại thấy ngay!`,
                sheetsSupported: false,
                remoteCount: 0
            };
            if (typeof renderExamsPanel === "function") renderExamsPanel();
            if (showFeedback) {
                openSyncCenterModal(`⚠️ <b>Phát hiện nguyên nhân điện thoại chưa thấy đề:</b> ${reason}<br>👉 Máy tính thấy ${validList.length} đề là do đang đọc từ bộ nhớ trình duyệt máy tính. Để <b>100% học sinh điện thoại thấy đề ngay</b>, thầy làm theo <b>Cách 1</b> (tải 1 file úp lên GitHub) hoặc <b>Cách 2</b> (cập nhật mã Apps Script) bên dưới.`);
            }
        }
    } catch (e) {}
}

async function pullExamsFromGoogleSheets(silent, userTriggered) {
    if (!silent || userTriggered) {
        await loadPublishedExamsFromRepo();
    }
    if (userTriggered) {
        window._examSyncState = { status: "syncing", text: "⏳ Đang tải đề mới nhất từ GitHub & Google Sheets...", sheetsSupported: null, remoteCount: (window.PUBLISHED_EXAMS || []).length };
        if (typeof renderExamsPanel === "function") renderExamsPanel();
    }
    try {
        const url = (siteConfig && siteConfig.sheetsUrl) ? String(siteConfig.sheetsUrl).trim() : "";
        if (!url) return { ok: false, sheetsSupported: false, remoteCount: 0, reason: "Chưa cấu hình link Google Sheets" };
        const sep = url.includes("?") ? "&" : "?";
        const resp = await fetch(`${url}${sep}action=getExams&sheetName=DeThi&t=${Date.now()}`, { redirect: "follow", cache: "no-store" });
        if (!resp.ok) {
            const fail = { ok: false, sheetsSupported: false, remoteCount: 0, reason: `HTTP ${resp.status}` };
            const repoCnt = (window.PUBLISHED_EXAMS || []).length;
            window._examSyncState = {
                status: repoCnt > 0 ? "ok" : "warn",
                text: repoCnt > 0
                    ? `✔ Đã tải ${repoCnt} đề từ GitHub.`
                    : "⚠️ Không kết nối được Google Sheets và chưa có file danh_sach_de_thi.json/.js trên GitHub.",
                sheetsSupported: false,
                remoteCount: repoCnt
            };
            if (!silent && typeof renderExamsPanel === "function") renderExamsPanel();
            return fail;
        }
        const text = await resp.text();
        let data = null;
        try { data = JSON.parse(text); } catch (e) {
            const fail = { ok: false, sheetsSupported: false, remoteCount: 0, reason: "Apps Script trả về HTML thay vì JSON (chưa có hàm action=getExams cho sheet DeThi)" };
            const repoCnt = (window.PUBLISHED_EXAMS || []).length;
            window._examSyncState = {
                status: repoCnt > 0 ? "ok" : "warn",
                text: repoCnt > 0
                    ? `✔ Đã tải ${repoCnt} đề phát hành từ GitHub.`
                    : (currentUser.role === "student"
                        ? "ℹ️ Chưa nhận được đề mới từ máy chủ (Giáo viên cần bấm '🚀 Phát hành lên GitHub' hoặc cập nhật Google Sheets)."
                        : "⚠️ Google Sheets chưa có hàm đọc/lưu DeThi. Bấm '🚀 Phát hành cho ĐT' để đẩy đề lên GitHub ngay!"),
                sheetsSupported: false,
                remoteCount: repoCnt
            };
            if (!silent && typeof renderExamsPanel === "function") renderExamsPanel();
            return fail;
        }
        const rows = Array.isArray(data) ? data : (Array.isArray(data?.exams) ? data.exams : (Array.isArray(data?.data) ? data.data : []));
        // Kiểm tra xem Apps Script có đang trả nhầm bảng ĐIỂM (có cột score/cls mà không có examJson/exam/matrix) hay không
        const looksLikeScoresTable = rows.length > 0 && rows.every(r => r && !r.examJson && !r.exam && !Array.isArray(r.matrix) && ("score" in r || "cls" in r));
        if (looksLikeScoresTable) {
            const fail = { ok: false, sheetsSupported: false, remoteCount: 0, reason: "Apps Script hiện tại chỉ trả bảng Điểm, chưa có code đọc/lưu sheet DeThi" };
            window._examSyncState = {
                status: "warn",
                text: currentUser.role === "student"
                    ? `ℹ️ Đang hiển thị đề đã phát hành trên hệ thống (${(window.PUBLISHED_EXAMS || []).length} đề GitHub).`
                    : "⚠️ Link Google Sheets hiện tại chỉ hỗ trợ lưu Điểm, chưa có hàm lưu Đề (DeThi). Bấm '☁️ Đồng bộ đề cho HS' để lấy file GitHub hoặc mã Apps Script mới.",
                sheetsSupported: false,
                remoteCount: 0
            };
            if (!silent && typeof renderExamsPanel === "function") renderExamsPanel();
            return fail;
        }
        if (!rows || rows.length === 0) {
            const hasRepo = (window.PUBLISHED_EXAMS || []).length > 0;
            window._examSyncState = {
                status: hasRepo ? "ok" : "idle",
                text: hasRepo
                    ? `✔ Đã tải ${window.PUBLISHED_EXAMS.length} đề phát hành từ hệ thống.`
                    : (userTriggered ? "ℹ️ Chưa có đề mới trên Google Sheets." : ""),
                sheetsSupported: Boolean(data && data.ok === true),
                remoteCount: 0
            };
            if (!silent && typeof renderExamsPanel === "function") renderExamsPanel();
            return { ok: true, sheetsSupported: Boolean(data && data.ok === true), remoteCount: 0 };
        }

        let localExams = [];
        try { localExams = JSON.parse(localStorage.getItem('CUSTOM_MATRIX_EXAMS') || '[]'); } catch (e) {}
        let localPools = {};
        try { localPools = JSON.parse(localStorage.getItem('AI_CLONED_EXAM_POOLS') || '{}'); } catch (e) {}
        const delSet = getDeletedExamIdsSet();

        let addedCnt = 0;
        let validRemoteCount = 0;
        rows.forEach(item => {
            let parsedBundle = null;
            if (item && typeof item.examJson === "string" && item.examJson.trim()) {
                try { parsedBundle = JSON.parse(item.examJson); } catch (e) {}
            } else if (item && item.exam && item.exam.id) {
                parsedBundle = item;
            }
            const ex = parsedBundle?.exam || (item && (item.examId || item.id) && (item.title || Array.isArray(item.matrix)) ? item : null);
            const exId = ex?.id || item?.examId;
            if (!ex || !exId || delSet.has(exId)) return;
            validRemoteCount++;
            window._cloudConfirmedExamIds.add(exId);
            const normalizedEx = {
                id: exId,
                grade: String(ex.grade || item.grade || "12"),
                chapterId: ex.chapterId || "",
                lessonId: ex.lessonId || "",
                lessonTitle: ex.lessonTitle || "",
                examCategory: ex.examCategory || "",
                title: ex.title || item.title || "Đề kiểm tra",
                durationMinutes: Number(ex.durationMinutes) || 15,
                strictMode: Boolean(ex.strictMode),
                password: ex.password || item.password || "",
                maxTabSwitches: Number(ex.maxTabSwitches) || 2,
                matrix: Array.isArray(ex.matrix) ? ex.matrix : []
            };
            const existIdx = localExams.findIndex(existing => existing.id === exId);
            if (existIdx === -1) {
                localExams.push(normalizedEx);
                addedCnt++;
            } else {
                localExams[existIdx] = { ...localExams[existIdx], ...normalizedEx };
            }
            if (Array.isArray(parsedBundle?.questions) && parsedBundle.questions.length > 0) {
                localPools[exId] = parsedBundle.questions;
            }
        });

        if (validRemoteCount > 0) {
            try { localStorage.setItem('CUSTOM_MATRIX_EXAMS', JSON.stringify(localExams)); } catch (e) {}
            try { localStorage.setItem('AI_CLONED_EXAM_POOLS', JSON.stringify(localPools)); } catch (e) {}
            try { migrateMisplacedFinalExamsOnce(); } catch (e) {}
            window._examSyncState = {
                status: "ok",
                text: `✔ Đã đồng bộ ${validRemoteCount} đề mới nhất từ máy chủ.`,
                sheetsSupported: true,
                remoteCount: validRemoteCount
            };
            if (!silent) {
                renderExamsPanel();
                if (typeof renderPracticePanel === "function") renderPracticePanel();
            }
            return { ok: true, sheetsSupported: true, remoteCount: validRemoteCount };
        }
    } catch (e) {
        if (userTriggered) {
            window._examSyncState = { status: "warn", text: "ℹ️ Không kết nối được Google Sheets từ trình duyệt này; đang hiển thị đề phát hành trên web.", sheetsSupported: false, remoteCount: 0 };
            if (typeof renderExamsPanel === "function") renderExamsPanel();
        }
    }
    return { ok: false, sheetsSupported: false, remoteCount: 0, reason: "Lỗi kết nối mạng hoặc CORS" };
}

function pickAssignedExamIdForStudent(groupExamIds) {
    if (!Array.isArray(groupExamIds) || groupExamIds.length === 0) return "";
    if (currentUser.role !== "student" || groupExamIds.length === 1) return groupExamIds[0];
    const lockKey = `ASSIGNED_CLONE_${currentUser.cls || ""}_${currentUser.name || ""}_${groupExamIds[0].slice(0, 18)}`;
    try {
        const saved = localStorage.getItem(lockKey);
        if (saved && groupExamIds.includes(saved)) return saved;
    } catch (e) {}
    const seedStr = `${currentUser.cls}|${currentUser.name}|${groupExamIds.join(",")}`;
    let hash = 0;
    for (let i = 0; i < seedStr.length; i++) {
        hash = ((hash << 5) - hash + seedStr.charCodeAt(i)) | 0;
    }
    const chosen = groupExamIds[Math.abs(hash) % groupExamIds.length];
    try { localStorage.setItem(lockKey, chosen); } catch (e) {}
    return chosen;
}

function getDeletedExamIdsSet() {
    try {
        return new Set(JSON.parse(localStorage.getItem('DELETED_EXAM_IDS') || '[]'));
    } catch (e) {
        return new Set();
    }
}

function saveDeletedExamIdsSet(idSet) {
    localStorage.setItem('DELETED_EXAM_IDS', JSON.stringify([...idSet]));
}

function deleteSingleExamByStaff(examId) {
    if (currentUser.role !== "admin" && currentUser.role !== "teacher") return;
    if (!confirm("Thầy/Admin có chắc chắn muốn xóa đề này không?")) return;
    try {
        const localCreated = JSON.parse(localStorage.getItem('CUSTOM_MATRIX_EXAMS') || '[]');
        const remaining = localCreated.filter(e => e.id !== examId);
        localStorage.setItem('CUSTOM_MATRIX_EXAMS', JSON.stringify(remaining));
    } catch (e) {}
    try {
        const pools = JSON.parse(localStorage.getItem('AI_CLONED_EXAM_POOLS') || '{}');
        delete pools[examId];
        localStorage.setItem('AI_CLONED_EXAM_POOLS', JSON.stringify(pools));
    } catch (e) {}
    const delSet = getDeletedExamIdsSet();
    delSet.add(examId);
    saveDeletedExamIdsSet(delSet);
    deleteExamFromGoogleSheets(examId);
    renderExamsPanel();
    if (typeof renderPracticePanel === "function") renderPracticePanel();
    populateAiCloneSourceSelect();
}

function deleteSingleExamByAdmin(examId) {
    deleteSingleExamByStaff(examId);
}

function deleteAllExamsInGradeByAdmin() {
    if (currentUser.role !== "admin" && currentUser.role !== "teacher") return;
    if (!confirm(`Có chắc chắn muốn xóa TẤT CẢ đề kiểm tra thuộc thư mục ${CURRICULUM_TREE[selectedFolderGrade].name} không?`)) return;
    const examsInGrade = getAllExamsList().filter(e => String(e.grade) === String(selectedFolderGrade) && isTeacherTestExamItem(e));
    const delSet = getDeletedExamIdsSet();
    examsInGrade.forEach(ex => delSet.add(ex.id));
    saveDeletedExamIdsSet(delSet);
    try {
        const localCreated = JSON.parse(localStorage.getItem('CUSTOM_MATRIX_EXAMS') || '[]');
        const remaining = localCreated.filter(e => !(String(e.grade) === String(selectedFolderGrade) && isTeacherTestExamItem(e)));
        localStorage.setItem('CUSTOM_MATRIX_EXAMS', JSON.stringify(remaining));
    } catch (e) {}
    renderExamsPanel();
    populateAiCloneSourceSelect();
}

function openTeacherMatrixForLesson(grade, chapterId, lessonId) {
    if (currentUser.role !== "admin" && currentUser.role !== "teacher") return;
    openTeacherMatrixModal();
    const gSel = document.getElementById('mb-grade');
    if (gSel) {
        gSel.value = grade || "12";
        renderMatrixBuilderTable();
    }
    if (lessonId) {
        const targetInp = document.querySelector(`.mb-cell[data-lesson="${lessonId}"]`);
        if (targetInp) {
            targetInp.scrollIntoView({ behavior: "smooth", block: "center" });
            targetInp.focus();
        }
    }
}

window._activeExamCategoryFilter = "ALL";

function setExamCategoryFilter(catKey) {
    window._activeExamCategoryFilter = catKey || "ALL";
    renderExamsPanel();
}

function renderExamsPanel() {
    const panel = document.getElementById('panel-exams');
    const delSet = getDeletedExamIdsSet();
    const gradeStr = String(selectedFolderGrade);
    const testExams = getAllExamsList().filter(e =>
        String(e.grade) === gradeStr &&
        !delSet.has(e.id) &&
        isTeacherTestExamItem(e)
    );
    const canStaffEdit = currentUser.role === "admin" || currentUser.role === "teacher";

    const sections = [
        { key: "thuong_xuyen", icon: "📌", label: "Đề kiểm tra thường xuyên", bg: "#eff6ff", border: "#3b82f6", text: "#1e3a8a", desc: "Đánh giá nhanh kiến thức theo từng bài / chương (15 phút)" },
        { key: "giua_ki", icon: "📘", label: "Đề kiểm tra giữa kì", bg: "#ecfdf5", border: "#10b981", text: "#065f46", desc: "Đề kiểm tra tổng hợp nửa học kì (60 phút)" },
        { key: "cuoi_ki_1", icon: "📕", label: "Đề kiểm tra cuối kì 1", bg: "#fef3c7", border: "#f59e0b", text: "#92400e", desc: "Bộ đề thi học kì 1 (90 phút)" },
        { key: "cuoi_ki_2", icon: "📙", label: "Đề kiểm tra cuối kì 2", bg: "#f3e8ff", border: "#a855f7", text: "#581c87", desc: "Bộ đề thi học kì 2 (90 phút)" }
    ];
    if (gradeStr === "12") {
        sections.push({
            key: "tot_nghiep", icon: "🎓", label: "Đề ôn thi tốt nghiệp THPT",
            bg: "#ffe4e6", border: "#e11d48", text: "#881337",
            desc: "Bộ đề luyện thi Tốt nghiệp THPT chuẩn cấu trúc 3 phần (riêng Khối 12)"
        });
    }

    const activeFilter = window._activeExamCategoryFilter || "ALL";
    const visibleSections = activeFilter === "ALL" ? sections : sections.filter(s => s.key === activeFilter);

    const isExamCloudPublished = (ex) => {
        if (!ex || !ex.id) return false;
        if (MATRIX_EXAMS.some(m => m.id === ex.id)) return true;
        if (window._cloudConfirmedExamIds && window._cloudConfirmedExamIds.has(ex.id)) return true;
        if ((window.PUBLISHED_EXAMS || []).some(p => p.id === ex.id)) return true;
        return false;
    };

    const unsyncedLocalExams = testExams.filter(ex => !isExamCloudPublished(ex));

    const renderExamTile = (ex, idx, sec) => {
        const hasPw = ex.password && ex.password.trim() !== "";
        const disp = getCleanExamCardDisplay(ex, idx, sec.key);
        const onCloud = isExamCloudPublished(ex);
        return `
            <div class="exam-tile" style="background:${sec.bg}; border:1.5px solid ${sec.border};">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <strong style="font-size:0.93rem; color:${sec.text}; line-height:1.3;">${sec.icon} ${disp.title}</strong>
                        <span style="background:#fff; color:${sec.text}; border:1px solid ${sec.border}; border-radius:10px; padding:1px 8px; font-size:0.74rem; font-weight:800; white-space:nowrap; flex-shrink:0;">${disp.badge}</span>
                    </div>
                    ${disp.subtitle ? `<div style="font-size:0.8rem; color:#1e3a8a; font-weight:600; margin-top:3px; line-height:1.3;">📄 ${disp.subtitle}</div>` : ''}
                    <div style="font-size:0.79rem; color:#475569; margin-top:5px; display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                        <span>⏱ ${ex.durationMinutes}p</span>
                        ${hasPw ? '<span style="color:#b45309; font-weight:700;">🔑 Mật khẩu</span>' : '<span style="color:#0284c7;">🔓 Tự do</span>'}
                        ${ex.strictMode ? '<span style="color:var(--danger); font-weight:700;">🔒 Nghiêm túc</span>' : '<span style="color:var(--success); font-weight:600;">📋 Thi thử</span>'}
                        ${canStaffEdit ? (onCloud
                            ? '<span class="exam-origin-badge cloud" title="Đề này đã có trên máy chủ, điện thoại học sinh thấy được">☁️ ĐT thấy</span>'
                            : '<span class="exam-origin-badge local" title="Đề mới chỉ lưu trên máy tính này, điện thoại học sinh CHƯA thấy">⚠️ Chỉ ở máy này</span>') : ''}
                    </div>
                </div>
                <div class="exam-tile-actions">
                    <button type="button" class="btn btn-sm" style="background:${sec.border}; flex:1;" onclick="launchMatrixExamById('${ex.id}')">${hasPw ? '🔑 NHẬP MÃ & THI' : 'LÀM BÀI ➔'}</button>
                    ${canStaffEdit ? `<button type="button" class="btn btn-danger btn-sm" title="Xóa đề này" onclick="deleteSingleExamByStaff('${ex.id}')">🗑️ Xóa</button>` : ''}
                </div>
            </div>
        `;
    };

    const pillsHtml = [
        `<button type="button" class="exam-cat-pill ${activeFilter === 'ALL' ? 'active' : ''}" onclick="setExamCategoryFilter('ALL')"><span>📚 Tất cả</span> <span class="exam-cat-count">${testExams.length}</span></button>`,
        ...sections.map(s => {
            const cnt = testExams.filter(e => getTestExamSubCategory(e) === s.key).length;
            const shortPill = s.label
                .replace(/^Đề kiểm tra\s*/i, '')
                .replace(/^Đề ôn thi\s*/i, 'Ôn ')
                .replace(/tốt nghiệp THPT/i, 'TN THPT');
            return `<button type="button" class="exam-cat-pill ${activeFilter === s.key ? 'active' : ''}" onclick="setExamCategoryFilter('${s.key}')"><span>${s.icon} ${shortPill}</span> <span class="exam-cat-count">${cnt}</span></button>`;
        })
    ].join('');

    const syncSt = window._examSyncState || {};
    let syncBannerHtml = "";
    if (canStaffEdit && unsyncedLocalExams.length > 0) {
        syncBannerHtml = `
            <div class="exam-sync-strip danger">
                <span>⚠️ <b>Đang có ${unsyncedLocalExams.length} đề mới chỉ lưu trên máy tính này — Điện thoại học sinh CHƯA THẤY!</b> Hãy phát hành ngay để đồng bộ sang điện thoại:</span>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm" style="background:#0f766e;" onclick="openSyncCenterModal()">🚀 Phát hành cho ĐT</button>
                    <button type="button" class="btn btn-success btn-sm" onclick="downloadPublishedExamsJsFile()">📦 Tải file GitHub</button>
                </div>
            </div>
        `;
    } else if (syncSt.text) {
        syncBannerHtml = `
            <div class="exam-sync-strip ${syncSt.status === 'ok' ? 'ok' : (syncSt.status === 'warn' ? 'warn' : '')}">
                <span>${syncSt.text}</span>
                ${canStaffEdit ? `<button type="button" class="btn btn-outline btn-sm" style="padding:3px 9px; font-size:0.78rem;" onclick="openSyncCenterModal()">⚙️ Trung tâm đồng bộ</button>` : ''}
            </div>
        `;
    }

    let html = `
        <div class="card" style="padding:16px 18px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:10px;">
                <div>
                    <h3 style="margin:0; color:var(--primary); font-size:1.08rem;">📝 ĐỀ KIỂM TRA & THI – ${CURRICULUM_TREE[gradeStr].name}</h3>
                    <div style="font-size:0.82rem; color:var(--muted); margin-top:2px;">Đề thường xuyên gắn theo từng bài học; đề giữa kì, cuối kì & ôn TN THPT phân mục riêng.</div>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    ${canStaffEdit ? `<button type="button" class="btn btn-success btn-sm" onclick="openCreateTestInCategory('${gradeStr}', 'cuoi_ki_1')">⚙️ Soạn từ kho</button>` : ''}
                    ${canStaffEdit ? `<button type="button" class="btn btn-outline btn-sm" onclick="openCreateAiTestInCategory('${gradeStr}', 'cuoi_ki_1')">🤖 AI tạo đề</button>` : ''}
                    ${canStaffEdit ? `<button type="button" class="btn btn-sm" style="background:#0f766e;" onclick="openSyncCenterModal()">🚀 Phát hành cho ĐT</button>` : `<button type="button" class="btn btn-outline btn-sm" onclick="pullExamsFromGoogleSheets(false, true)">🔄 Tải đề mới nhất</button>`}
                    ${canStaffEdit && testExams.length > 0 ? `<button type="button" class="btn btn-danger btn-sm" onclick="deleteAllExamsInGradeByAdmin()">🗑️ Xóa tất cả</button>` : ''}
                </div>
            </div>

            ${syncBannerHtml}
            <div class="exam-cat-bar" style="margin-bottom:14px;">${pillsHtml}</div>

            <div class="exam-workspace-shell">
    `;

    visibleSections.forEach(sec => {
        const secExams = testExams.filter(e => getTestExamSubCategory(e) === sec.key);
        let bodyHtml = "";
        if (secExams.length === 0) {
            bodyHtml = `<div style="padding:12px 16px; font-size:0.85rem; color:#64748b;">Chưa có đề trong mục này.${canStaffEdit ? ' Bấm <b>+ Soạn từ kho</b> hoặc <b>+ AI tạo đề</b> ngay bên trên để thêm đề.' : ''}</div>`;
        } else if (sec.key === "thuong_xuyen") {
            // Gom nhóm Đề kiểm tra thường xuyên theo đúng Bài học tương ứng cho gọn và dễ nhìn
            const groupsMap = new Map();
            secExams.forEach(ex => {
                const meta = resolveExamLessonMeta(ex);
                if (!groupsMap.has(meta.groupKey)) {
                    groupsMap.set(meta.groupKey, { title: meta.groupTitle, exams: [] });
                }
                groupsMap.get(meta.groupKey).exams.push(ex);
            });
            bodyHtml = [...groupsMap.values()].map(grp => `
                <div class="exam-lesson-group">
                    <div class="exam-lesson-subhead">
                        <span>📄 ${grp.title}</span>
                        <span class="q-badge" style="white-space:nowrap;">${grp.exams.length} đề</span>
                    </div>
                    <div class="exam-cards-grid" style="padding:0 0 10px;">
                        ${grp.exams.map((ex, idx) => renderExamTile(ex, idx, sec)).join('')}
                    </div>
                </div>
            `).join('');
        } else {
            bodyHtml = `<div class="exam-cards-grid">${secExams.map((ex, idx) => renderExamTile(ex, idx, sec)).join('')}</div>`;
        }

        html += `
            <div class="exam-section-card" style="border-color:${sec.border};">
                <div class="exam-section-head" style="background:${sec.bg}; color:${sec.text}; border-bottom:1px solid ${sec.border};">
                    <div style="min-width:180px;">
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                            <span>${sec.icon} ${sec.label}</span>
                            <span class="q-badge" style="background:#fff; color:${sec.text}; border:1px solid ${sec.border}; white-space:nowrap;">${secExams.length} đề</span>
                        </div>
                        <div style="font-size:0.78rem; font-weight:500; color:#475569; margin-top:2px;">${sec.desc}</div>
                    </div>
                    ${canStaffEdit ? `
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            <button type="button" class="btn btn-sm" style="background:${sec.border};" onclick="openCreateTestInCategory('${gradeStr}', '${sec.key}')">+ Soạn từ kho</button>
                            <button type="button" class="btn btn-outline btn-sm" style="border-color:${sec.border}; color:${sec.text};" onclick="openCreateAiTestInCategory('${gradeStr}', '${sec.key}')">+ AI tạo đề</button>
                        </div>
                    ` : ''}
                </div>
                ${bodyHtml}
            </div>
        `;
    });

    html += `</div></div>`;
    panel.innerHTML = html;
}

