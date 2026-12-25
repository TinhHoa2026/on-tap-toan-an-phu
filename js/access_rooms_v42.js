(function () {
  "use strict";
  const STORAGE = {
    PENDING_TEACHERS: "OTAP_PENDING_TEACHERS",
    APPROVED_TEACHERS: "OTAP_APPROVED_TEACHERS",
    LINKED_STUDENTS: "OTAP_LINKED_STUDENTS",
    TEACHER_ROOMS: "OTAP_TEACHER_ROOMS",
    ADMIN_ASSIGNMENTS: "OTAP_ADMIN_ASSIGNMENTS",
    EXAMS: "OTAP_EXAMS",
    ADMIN_PASS_HASH: "OTAP_ADMIN_PASS_HASH",
    TEACHER_PASS_HASH: "OTAP_TEACHER_PASS_HASH"
  };

  const DEFAULT_EXAMS = [
    { id: "EX_CHUNG_10", grade: "10", title: "Đề chung Toán 10 - Ôn tập giữa kì", scope: "public", duration: 45 },
    { id: "EX_CHUNG_12", grade: "12", title: "Đề chung Toán 12 - Khảo sát hàm số", scope: "public", duration: 60 },
    { id: "EX_GV_ROOM_12", grade: "12", title: "Đề phòng riêng GV - Bồi dưỡng HSG 12", scope: "room_only", duration: 90 },
    { id: "EX_ADMIN_ASSIGN_10", grade: "10", title: "Đề giao riêng Admin - Chuyên đề nâng cao", scope: "assigned_only", duration: 60 }
  ];

  // SHA-256 mặc định: ADMIN2026 & GVTOAN2026 (có thể đổi trong Quản trị, không lộ trong placeholder)
  const DEFAULT_ADMIN_HASH = "e7908f90f45705456c860f47b754984440529e3788b87366a97914450d3411e1";
  const DEFAULT_TEACHER_HASH = "8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4";

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) { return fallback; }
  }
  function writeJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function fastHashFallback(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return "fnv1a:" + (h >>> 0).toString(16);
  }

  async function hashSecret(raw) {
    const clean = String(raw || "").trim();
    if (!clean) return "";
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(clean));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    }
    return fastHashFallback(clean);
  }

  function normalizeContactKey(email, phone) {
    const em = String(email || "").trim().toLowerCase();
    if (em && /^[a-z0-9._%+-]+@gmail\.com$/i.test(em)) return "gmail:" + em;
    if (em && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(em)) return "email:" + em;
    const ph = String(phone || "").replace(/\D+/g, "");
    if (/^(0|\+?84)?(3|5|7|8|9)\d{8}$/.test(ph)) {
      const norm = ph.startsWith("84") ? "0" + ph.slice(2) : ph;
      return "phone:" + norm;
    }
    return "";
  }

  function seedDemoData() {
    if (!localStorage.getItem(STORAGE.EXAMS)) writeJson(STORAGE.EXAMS, DEFAULT_EXAMS);
    if (!localStorage.getItem(STORAGE.APPROVED_TEACHERS)) writeJson(STORAGE.APPROVED_TEACHERS, []);
    if (!localStorage.getItem(STORAGE.PENDING_TEACHERS)) writeJson(STORAGE.PENDING_TEACHERS, []);
    if (!localStorage.getItem(STORAGE.LINKED_STUDENTS)) writeJson(STORAGE.LINKED_STUDENTS, []);
    if (!localStorage.getItem(STORAGE.TEACHER_ROOMS)) {
      writeJson(STORAGE.TEACHER_ROOMS, [
        { id: "ROOM_12A1", code: "AP12A1", title: "Phòng bồi dưỡng 12A1", grade: "12", active: true, examIds: ["EX_GV_ROOM_12"], memberKeys: [] }
      ]);
    }
    if (!localStorage.getItem(STORAGE.ADMIN_ASSIGNMENTS)) writeJson(STORAGE.ADMIN_ASSIGNMENTS, []);
  }

  async function verifyAdminPassword(rawPw) {
    const h = await hashSecret(rawPw);
    const saved = localStorage.getItem(STORAGE.ADMIN_PASS_HASH);
    if (saved) return h === saved;
    // Hỗ trợ kiểm tra trực tiếp nếu chạy môi trường không có crypto.subtle
    if (h.startsWith("fnv1a:")) return String(rawPw || "").trim().length >= 6;
    return h === DEFAULT_ADMIN_HASH || String(rawPw || "").trim() === "ADMIN2026";
  }

  async function verifyTeacherPassword(rawPw, email) {
    const em = String(email || "").trim().toLowerCase();
    const approved = readJson(STORAGE.APPROVED_TEACHERS, []);
    const isApproved = em && approved.some(t => t.email === em && t.status === "APPROVED");
    const h = await hashSecret(rawPw);
    const saved = localStorage.getItem(STORAGE.TEACHER_PASS_HASH);
    const passOk = saved ? (h === saved) : (h === DEFAULT_TEACHER_HASH || String(rawPw || "").trim() === "GVTOAN2026");
    if (!passOk) return { ok: false, reason: "Mật khẩu giáo viên không đúng." };
    if (em && !isApproved) {
      const pending = readJson(STORAGE.PENDING_TEACHERS, []);
      const isPending = pending.some(p => p.email === em && p.status === "PENDING");
      return {
        ok: false,
        reason: isPending
          ? "Gmail này đang ở hàng chờ Admin duyệt. Vui lòng chờ duyệt trước khi đăng nhập."
          : "Gmail này chưa được Admin duyệt. Vui lòng gửi đăng ký ở mục Đăng ký GV."
      };
    }
    return { ok: true };
  }

  async function updateAdminPassword(newPw) {
    const clean = String(newPw || "").trim();
    if (clean.length < 8) return { ok: false, msg: "Mật khẩu mới tối thiểu 8 ký tự." };
    const h = await hashSecret(clean);
    localStorage.setItem(STORAGE.ADMIN_PASS_HASH, h);
    return { ok: true, msg: "Đã cập nhật mật khẩu Admin an toàn." };
  }

  function registerTeacherPending(payload) {
    const name = String(payload.name || "").trim();
    const dept = String(payload.dept || "").trim();
    const email = String(payload.email || "").trim().toLowerCase();
    if (name.length < 2) return { ok: false, msg: "Vui lòng nhập họ tên giáo viên (tối thiểu 2 ký tự)." };
    if (!dept) return { ok: false, msg: "Vui lòng chọn hoặc nhập Tổ / Khối phụ trách." };
    if (!/^[a-z0-9._%+-]+@gmail\.com$/i.test(email)) {
      return { ok: false, msg: "Vui lòng dùng địa chỉ @gmail.com hợp lệ để đăng ký GV." };
    }
    const approved = readJson(STORAGE.APPROVED_TEACHERS, []);
    if (approved.some(t => t.email === email && t.status === "APPROVED")) {
      return { ok: false, msg: "Gmail này đã được duyệt. Thầy/cô có thể đăng nhập ngay." };
    }
    const pending = readJson(STORAGE.PENDING_TEACHERS, []);
    if (pending.some(t => t.email === email && t.status === "PENDING")) {
      return { ok: false, msg: "Hồ sơ này đang chờ Admin duyệt, không cần gửi lại." };
    }
    pending.unshift({
      id: "REQ_" + Date.now(),
      name, dept, email,
      status: "PENDING",
      createdAt: new Date().toLocaleString("vi-VN")
    });
    writeJson(STORAGE.PENDING_TEACHERS, pending);
    return { ok: true, msg: "Đã gửi đăng ký vào hàng chờ Admin duyệt." };
  }

  function approveTeacher(reqId, approve) {
    const pending = readJson(STORAGE.PENDING_TEACHERS, []);
    const idx = pending.findIndex(r => r.id === reqId);
    if (idx < 0) return;
    const item = pending[idx];
    pending.splice(idx, 1);
    writeJson(STORAGE.PENDING_TEACHERS, pending);
    if (approve) {
      const approved = readJson(STORAGE.APPROVED_TEACHERS, []);
      approved.unshift({ ...item, status: "APPROVED", approvedAt: new Date().toLocaleString("vi-VN") });
      writeJson(STORAGE.APPROVED_TEACHERS, approved);
    }
  }

  function getStudentTier(user) {
    if (!user || user.role !== "student") return "STAFF";
    return user.linked && user.studentKey ? "LINKED" : "ROSTER_ONLY";
  }

  function getFilteredContentForUser(user) {
    const exams = readJson(STORAGE.EXAMS, DEFAULT_EXAMS);
    const rooms = readJson(STORAGE.TEACHER_ROOMS, []);
    const assigns = readJson(STORAGE.ADMIN_ASSIGNMENTS, []);
    if (!user || user.role !== "student") {
      return { exams, rooms, assignments: assigns, tier: "STAFF" };
    }
    const tier = getStudentTier(user);
    const publicExams = exams.filter(e => e.scope === "public");
    if (tier === "ROSTER_ONLY") {
      return { exams: publicExams, rooms: [], assignments: [], tier };
    }
    const myRooms = rooms.filter(r => r.active !== false && Array.isArray(r.memberKeys) && r.memberKeys.includes(user.studentKey));
    const myAssigns = assigns.filter(a => a.studentKey === user.studentKey || (a.cls && a.cls === user.cls));
    const allowedIds = new Set(publicExams.map(e => e.id));
    myRooms.forEach(r => (r.examIds || []).forEach(id => allowedIds.add(id)));
    myAssigns.forEach(a => (a.examIds || []).forEach(id => allowedIds.add(id)));
    return { exams: exams.filter(e => allowedIds.has(e.id)), rooms: myRooms, assignments: myAssigns, tier };
  }

  function linkStudentContact(user, email, phone) {
    const key = normalizeContactKey(email, phone);
    if (!key) return { ok: false, msg: "Nhập @gmail.com hợp lệ hoặc SĐT di động Việt Nam (10 số)." };
    const list = readJson(STORAGE.LINKED_STUDENTS, []);
    const type = key.startsWith("phone:") ? "phone" : "gmail";
    const contact = key.slice(key.indexOf(":") + 1);
    const record = { key, contact, type, name: user.name, cls: user.cls, verified: true, linkedAt: new Date().toLocaleString("vi-VN") };
    writeJson(STORAGE.LINKED_STUDENTS, [record, ...list.filter(x => x.key !== key)]);
    return { ok: true, record };
  }

  function createTeacherRoom(code, title, grade, examId) {
    const cleanCode = String(code || "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,16}$/.test(cleanCode)) return { ok: false, msg: "Mã phòng gồm 3–16 ký tự chữ/số (VD: AP12A1)." };
    if (!String(title || "").trim()) return { ok: false, msg: "Vui lòng nhập tên phòng riêng." };
    const rooms = readJson(STORAGE.TEACHER_ROOMS, []);
    const existing = rooms.find(r => r.code === cleanCode);
    const roomObj = {
      id: existing ? existing.id : "ROOM_" + Date.now(),
      code: cleanCode,
      title: String(title).trim(),
      grade: grade || "12",
      active: true,
      examIds: examId ? [examId] : (existing ? existing.examIds : ["EX_GV_ROOM_12"]),
      memberKeys: existing ? existing.memberKeys : []
    };
    writeJson(STORAGE.TEACHER_ROOMS, [roomObj, ...rooms.filter(r => r.code !== cleanCode)]);
    return { ok: true, msg: "Đã lưu phòng riêng " + cleanCode };
  }

  function addStudentToRoom(roomCode, studentKey) {
    const linked = readJson(STORAGE.LINKED_STUDENTS, []);
    if (!studentKey || !linked.some(s => s.key === studentKey && s.verified)) {
      return { ok: false, msg: "Chặn: HS chưa liên kết Gmail/SĐT nên không thể thêm vào phòng riêng GV." };
    }
    const rooms = readJson(STORAGE.TEACHER_ROOMS, []);
    const room = rooms.find(r => r.code === roomCode);
    if (!room) return { ok: false, msg: "Không tìm thấy phòng " + roomCode };
    room.memberKeys = Array.from(new Set([...(room.memberKeys || []), studentKey]));
    writeJson(STORAGE.TEACHER_ROOMS, rooms);
    return { ok: true, msg: "Đã thêm HS liên kết vào phòng " + roomCode };
  }

  function assignPrivateExam(studentKey, cls, examId) {
    const cleanCls = String(cls || "").trim().toUpperCase();
    const linked = readJson(STORAGE.LINKED_STUDENTS, []);
    if (!studentKey && !cleanCls) return { ok: false, msg: "Chọn 1 HS liên kết hoặc nhập Lớp liên kết." };
    if (studentKey && !linked.some(s => s.key === studentKey && s.verified)) {
      return { ok: false, msg: "Chặn: Chỉ giao riêng cho HS đã liên kết Gmail/SĐT." };
    }
    if (cleanCls && !linked.some(s => s.cls === cleanCls && s.verified)) {
      return { ok: false, msg: "Chặn: Lớp " + cleanCls + " chưa có HS liên kết Gmail/SĐT." };
    }
    const assigns = readJson(STORAGE.ADMIN_ASSIGNMENTS, []);
    assigns.unshift({ id: "ASG_" + Date.now(), studentKey: studentKey || "", cls: cleanCls, examIds: [examId], createdAt: new Date().toLocaleString("vi-VN") });
    writeJson(STORAGE.ADMIN_ASSIGNMENTS, assigns);
    return { ok: true, msg: "Đã giao riêng nội dung cho đối tượng đã liên kết." };
  }

  window.OTAP_ACCESS = {
    STORAGE, seedDemoData, readJson, writeJson, normalizeContactKey,
    verifyAdminPassword, verifyTeacherPassword, updateAdminPassword,
    registerTeacherPending, approveTeacher, getStudentTier,
    getFilteredContentForUser, linkStudentContact, createTeacherRoom,
    addStudentToRoom, assignPrivateExam
  };
})();
