// Bảng điều khiển Thống kê K12Online & Xuất Excel (.xlsx) 3 trang tính
function openStatsDashboard() {
    if (!hasStaffCapability('viewStats')) return;
    hideAllPortalViews();
    document.getElementById('view-stats-dashboard').classList.remove('hidden');

    const examSel = document.getElementById('stat-exam-filter');
    const allExams = getAllExamsList();
    const extraIds = [...new Set(examRecords.map(r => r.exam))].filter(id => !allExams.some(e => e.id === id));

    let opts = `<option value="ALL">-- Tất cả đề --</option>`;
    allExams.forEach(ex => {
        opts += `<option value="${ex.id}">${ex.title}</option>`;
    });
    extraIds.forEach(id => {
        opts += `<option value="${id}">${id}</option>`;
    });
    examSel.innerHTML = opts;

    const clsSel = document.getElementById('stat-class-filter');
    const allClasses = Object.keys(STUDENT_ROSTER);
    clsSel.innerHTML = `<option value="ALL">-- Tất cả 45 lớp --</option>` +
        allClasses.map(c => `<option value="${c}">Lớp ${c}</option>`).join('');

    refreshStatsDashboard();
}

async function syncFromGoogleSheets() {
    const sheetsEndpoint = siteConfig.sheetsUrl || "";
    if (!sheetsEndpoint) return;
    const btn = document.getElementById('btn-sync-sheets');
    const msg = document.getElementById('sheets-sync-msg');
    btn.disabled = true;
    btn.innerText = "⏳ Đang đồng bộ...";
    msg.innerText = "Đang kết nối tới Google Sheets...";

    try {
        const resp = await fetch(sheetsEndpoint + "?action=getScores&t=" + Date.now());
        const data = await resp.json();
        if (Array.isArray(data) && data.length > 0) {
            const existingKeys = new Set(examRecords.map(r => `${r.time}_${r.cls}_${r.name}_${r.exam}`));
            let added = 0;
            data.forEach(row => {
                const key = `${row.time}_${row.cls}_${row.name}_${row.exam}`;
                if (!existingKeys.has(key)) {
                    examRecords.push({
                        time: row.time || "",
                        name: row.name || "",
                        cls: row.cls || "",
                        exam: row.exam || "",
                        score: parseFloat(row.score) || 0,
                        detail: row.detail || "",
                        tabSwitches: parseInt((String(row.detail).match(/Tab:(\d+)/) || [0,0])[1]) || 0,
                        status: "DONE"
                    });
                    added++;
                }
            });
            saveExamRecordsToStorage();
            msg.innerText = `✔ Đã tải thêm ${added} lượt nộp bài mới (Tổng: ${examRecords.length}).`;
        } else {
            msg.innerText = "ℹ️ Đang hiển thị dữ liệu đã lưu trên trình duyệt.";
        }
    } catch (err) {
        msg.innerText = "ℹ️ Đang hiển thị dữ liệu điểm lưu trên máy hiện tại (" + examRecords.length + " lượt nộp).";
    }
    btn.disabled = false;
    btn.innerText = "🔄 Tải từ Google Sheets";
    refreshStatsDashboard();
}

function getFilteredRecords() {
    const examId = document.getElementById('stat-exam-filter').value;
    const clsFilter = document.getElementById('stat-class-filter').value;
    return examRecords.filter(r => {
        const matchExam = examId === "ALL" || r.exam === examId;
        const matchCls = clsFilter === "ALL" || r.cls === clsFilter;
        return matchExam && matchCls;
    });
}

function refreshStatsDashboard() {
    const recs = getFilteredRecords();
    const doneRecs = recs.filter(r => r.status === "DONE");
    const uniqueStudents = new Set(doneRecs.map(r => `${r.cls}_${r.name}`));
    const uniqueExams = new Set(doneRecs.map(r => r.exam));

    const totalSub = doneRecs.length;
    const avgScore = totalSub > 0 ? (doneRecs.reduce((s, r) => s + Number(r.score), 0) / totalSub) : 0;
    const avgPct = (avgScore * 10).toFixed(2);

    document.getElementById('kpi-sessions').innerText = uniqueExams.size || (doneRecs.length > 0 ? 1 : 0);
    document.getElementById('kpi-students').innerText = uniqueStudents.size;
    document.getElementById('kpi-submissions').innerText = totalSub;
    document.getElementById('kpi-accuracy').innerText = avgPct + "%";
    document.getElementById('kpi-avg-score').innerText = avgScore.toFixed(2);

    renderStatTabContent();
}

function switchStatTab(tab) {
    currentStatTab = tab;
    ['students', 'doing', 'violations', 'scores', 'distribution', 'ranking'].forEach(t => {
        document.getElementById('snav-' + t).classList.toggle('active', t === tab);
    });
    document.getElementById('stat-filter-bar').classList.toggle('hidden', ['distribution', 'ranking'].includes(tab));
    renderStatTabContent();
}

function buildStudentRosterStatusRows() {
    const examId = document.getElementById('stat-exam-filter').value;
    const clsFilter = document.getElementById('stat-class-filter').value;
    const statusFilter = document.getElementById('stat-status-filter').value;
    const searchName = document.getElementById('stat-search-name').value.trim().toLowerCase();

    let targetClasses = [];
    if (clsFilter !== "ALL") {
        targetClasses = [clsFilter];
    } else if (examId !== "ALL") {
        const exObj = getAllExamsList().find(e => e.id === examId);
        const g = exObj ? exObj.grade : (examId.includes("11") ? "11" : (examId.includes("12") ? "12" : "10"));
        targetClasses = Object.keys(STUDENT_ROSTER).filter(c => c.startsWith(g));
    } else {
        targetClasses = Object.keys(STUDENT_ROSTER);
    }

    const relevantRecs = examRecords.filter(r => examId === "ALL" || r.exam === examId);
    let rows = [];
    let stt = 1;

    targetClasses.forEach(cls => {
        const list = STUDENT_ROSTER[cls] || [];
        list.forEach(name => {
            if (searchName && !name.toLowerCase().includes(searchName)) return;
            const stuRecs = relevantRecs.filter(r => r.cls === cls && r.name === name);
            const doneList = stuRecs.filter(r => r.status === "DONE");
            const doingList = stuRecs.filter(r => r.status === "DOING");

            let statusCode = "NONE";
            let statusText = "Chưa làm";
            let bestScore = "-";
            let lastTime = "-";

            if (doneList.length > 0) {
                statusCode = "DONE";
                statusText = "Đã làm";
                bestScore = Math.max(...doneList.map(r => Number(r.score))).toFixed(2);
                lastTime = doneList[doneList.length - 1].time;
            } else if (doingList.length > 0) {
                statusCode = "DOING";
                statusText = "Đang làm";
                lastTime = doingList[doingList.length - 1].time;
            }

            if (statusFilter !== "ALL" && statusCode !== statusFilter) return;

            rows.push({
                stt: stt++,
                name,
                cls,
                statusCode,
                statusText,
                attempts: `${doneList.length}/1`,
                bestScore,
                lastTime
            });
        });
    });
    return rows;
}

function renderStatTabContent() {
    const body = document.getElementById('stat-tab-body');
    const recs = getFilteredRecords();
    const doneRecs = recs.filter(r => r.status === "DONE");

    if (currentStatTab === "students") {
        const rows = buildStudentRosterStatusRows();
        const displayRows = rows.slice(0, 200);
        body.innerHTML = `
            <div style="font-size:0.85rem; color:var(--muted); margin-bottom:8px;">
                Hiển thị <b>${displayRows.length}</b> / <b>${rows.length}</b> học sinh.
            </div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th>STT</th>
                        <th>Họ và tên</th>
                        <th>Lớp</th>
                        <th>Trạng thái</th>
                        <th>Số lượt làm</th>
                        <th>Điểm cao nhất</th>
                        <th>Thời gian nộp</th>
                    </tr>
                </thead>
                <tbody>
                    ${displayRows.map(r => `
                        <tr>
                            <td>${r.stt}</td>
                            <td><b class="notranslate" translate="no">${r.name}</b></td>
                            <td class="notranslate" translate="no">${r.cls}</td>
                            <td class="${r.statusCode === 'DONE' ? 'status-done' : (r.statusCode === 'DOING' ? 'status-doing' : 'status-none')}">${r.statusText}</td>
                            <td>${r.attempts}</td>
                            <td><b>${r.bestScore}</b></td>
                            <td>${r.lastTime}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    } else if (currentStatTab === "doing") {
        const doingRecs = recs.filter(r => r.status === "DOING");
        body.innerHTML = doingRecs.length === 0
            ? `<p style="color:var(--muted); padding:12px;">Không có học sinh đang làm bài.</p>`
            : `<table class="data-table">
                <thead><tr><th>STT</th><th>Họ và tên</th><th>Lớp</th><th>Mã đề</th><th>Thời điểm bắt đầu</th><th>Trạng thái</th></tr></thead>
                <tbody>
                    ${doingRecs.map((r, i) => `
                        <tr>
                            <td>${i + 1}</td><td><b class="notranslate" translate="no">${r.name}</b></td><td class="notranslate" translate="no">${r.cls}</td><td>${r.exam}</td><td>${r.time}</td>
                            <td class="status-doing">Đang làm</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>`;
    } else if (currentStatTab === "violations") {
        const vioRecs = doneRecs.filter(r => (r.tabSwitches || 0) > 0);
        body.innerHTML = vioRecs.length === 0
            ? `<p style="color:var(--success); padding:12px; font-weight:600;">Chưa ghi nhận vi phạm chuyển tab.</p>`
            : `<table class="data-table">
                <thead><tr><th>STT</th><th>Họ và tên</th><th>Lớp</th><th>Mã đề</th><th>Số lần chuyển tab</th><th>Điểm số</th><th>Thời gian nộp</th></tr></thead>
                <tbody>
                    ${vioRecs.map((r, i) => `
                        <tr>
                            <td>${i + 1}</td><td><b class="notranslate" translate="no">${r.name}</b></td><td class="notranslate" translate="no">${r.cls}</td><td>${r.exam}</td>
                            <td class="status-none">${r.tabSwitches} lần</td><td><b>${Number(r.score).toFixed(2)}</b></td><td>${r.time}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>`;
    } else if (currentStatTab === "scores") {
        body.innerHTML = doneRecs.length === 0
            ? `<p style="color:var(--muted); padding:12px;">Chưa có dữ liệu điểm.</p>`
            : `<table class="data-table">
                <thead><tr><th>STT</th><th>Thời gian nộp</th><th>Họ và tên</th><th>Lớp</th><th>Mã đề</th><th>Điểm số</th><th>Chi tiết</th></tr></thead>
                <tbody>
                    ${doneRecs.map((r, i) => `
                        <tr>
                            <td>${i + 1}</td><td>${r.time}</td><td><b class="notranslate" translate="no">${r.name}</b></td><td class="notranslate" translate="no">${r.cls}</td>
                            <td>${r.exam}</td><td><b style="color:var(--primary)">${Number(r.score).toFixed(2)}</b></td><td>${r.detail}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>`;
    } else if (currentStatTab === "distribution") {
        const buckets = [
            { label: "Dưới 5.0", min: 0, max: 4.999, color: "#dc2626" },
            { label: "5.0 – 6.49", min: 5.0, max: 6.499, color: "#d97706" },
            { label: "6.5 – 7.99", min: 6.5, max: 7.999, color: "#2563eb" },
            { label: "8.0 – 10.0", min: 8.0, max: 10.01, color: "#059669" }
        ];
        const total = doneRecs.length || 1;
        body.innerHTML = `
            <h4 style="margin-top:0;">Phổ điểm (${doneRecs.length} bài)</h4>
            ${buckets.map(b => {
                const cnt = doneRecs.filter(r => Number(r.score) >= b.min && Number(r.score) <= b.max).length;
                const pct = doneRecs.length > 0 ? ((cnt / total) * 100).toFixed(1) : 0;
                return `
                    <div class="bar-row">
                        <div class="bar-lbl">${b.label}</div>
                        <div class="bar-track">
                            <div class="bar-fill" style="width:${Math.max(pct, 4)}%; background:${b.color};">${cnt} bài (${pct}%)</div>
                        </div>
                    </div>
                `;
            }).join('')}
        `;
    } else if (currentStatTab === "ranking") {
        const total = doneRecs.length;
        const gioi = doneRecs.filter(r => Number(r.score) >= 8.0).length;
        const kha = doneRecs.filter(r => Number(r.score) >= 6.5 && Number(r.score) < 8.0).length;
        const tb = doneRecs.filter(r => Number(r.score) >= 5.0 && Number(r.score) < 6.5).length;
        const yeu = doneRecs.filter(r => Number(r.score) < 5.0).length;
        const pct = (n) => total > 0 ? ((n / total) * 100).toFixed(2) + "%" : "0.00%";

        body.innerHTML = `
            <table class="data-table">
                <thead><tr><th>Mức xếp loại</th><th>Thang điểm</th><th>Số lượng</th><th>Tỷ lệ</th></tr></thead>
                <tbody>
                    <tr><td class="status-done">Giỏi</td><td>8.00 – 10.0</td><td><b>${gioi}</b></td><td><b>${pct(gioi)}</b></td></tr>
                    <tr><td style="color:var(--primary); font-weight:700;">Khá</td><td>6.50 – 7.99</td><td><b>${kha}</b></td><td><b>${pct(kha)}</b></td></tr>
                    <tr><td class="status-doing">Trung bình</td><td>5.00 – 6.49</td><td><b>${tb}</b></td><td><b>${pct(tb)}</b></td></tr>
                    <tr><td class="status-none">Chưa đạt</td><td>Dưới 5.00</td><td><b>${yeu}</b></td><td><b>${pct(yeu)}</b></td></tr>
                    <tr style="background:#f1f5f9;"><td><b>TỔNG CỘNG</b></td><td>0.00 – 10.0</td><td><b>${total}</b></td><td><b>100%</b></td></tr>
                </tbody>
            </table>
        `;
    }
}

function exportCurrentViewToExcel() {
    if (typeof XLSX === 'undefined') {
        alert("Đang tải thư viện xuất Excel, vui lòng thử lại sau 2 giây.");
        return;
    }
    const examId = document.getElementById('stat-exam-filter').value;
    const clsFilter = document.getElementById('stat-class-filter').value;
    const wb = XLSX.utils.book_new();

    const studentRows = buildStudentRosterStatusRows().map(r => ({
        "STT": r.stt,
        "Họ và tên": r.name,
        "Lớp": r.cls,
        "Trạng thái": r.statusText,
        "Số lượt làm": r.attempts,
        "Điểm cao nhất": r.bestScore === "-" ? "" : Number(r.bestScore),
        "Thời gian nộp": r.lastTime
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(studentRows), "Danh_Sach_Hoc_Sinh");

    const doneRecs = getFilteredRecords().filter(r => r.status === "DONE");
    const scoreRows = doneRecs.map((r, idx) => ({
        "STT": idx + 1,
        "Thời gian nộp": r.time,
        "Họ và tên": r.name,
        "Lớp": r.cls,
        "Mã đề": r.exam,
        "Điểm số": Number(r.score),
        "Chi tiết": r.detail,
        "Số lần chuyển tab": r.tabSwitches || 0
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(scoreRows.length > 0 ? scoreRows : [{ "Ghi chú": "Chưa có bài nộp" }]), "Bang_Diem");

    const total = doneRecs.length;
    const gioi = doneRecs.filter(r => Number(r.score) >= 8.0).length;
    const kha = doneRecs.filter(r => Number(r.score) >= 6.5 && Number(r.score) < 8.0).length;
    const tb = doneRecs.filter(r => Number(r.score) >= 5.0 && Number(r.score) < 6.5).length;
    const yeu = doneRecs.filter(r => Number(r.score) < 5.0).length;
    const rankRows = [
        { "Xếp loại": "Giỏi", "Số lượng": gioi, "Tỷ lệ (%)": total ? +(gioi*100/total).toFixed(2) : 0 },
        { "Xếp loại": "Khá", "Số lượng": kha, "Tỷ lệ (%)": total ? +(kha*100/total).toFixed(2) : 0 },
        { "Xếp loại": "Trung bình", "Số lượng": tb, "Tỷ lệ (%)": total ? +(tb*100/total).toFixed(2) : 0 },
        { "Xếp loại": "Chưa đạt", "Số lượng": yeu, "Tỷ lệ (%)": total ? +(yeu*100/total).toFixed(2) : 0 },
        { "Xếp loại": "TỔNG CỘNG", "Số lượng": total, "Tỷ lệ (%)": total ? 100 : 0 }
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rankRows), "Xep_Loai");

    const fileName = `Bang_Diem_Toan_THPT_An_Phu_${clsFilter}_${examId}_${new Date().toISOString().slice(0,10)}.xlsx`;
    XLSX.writeFile(wb, fileName);
}

function clearOldExamDataModal() {
    if (confirm("Xóa bộ nhớ tạm các lượt làm bài đã lưu trên trình duyệt này?")) {
        examRecords = [];
        saveExamRecordsToStorage();
        refreshStatsDashboard();
        alert("Đã làm sạch bộ nhớ thống kê trên trình duyệt.");
    }
}

