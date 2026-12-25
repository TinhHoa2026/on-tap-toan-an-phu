(function () {
  "use strict";
  const STORAGE = {
    PENDING_TEACHERS: "OTAP_V42_PENDING_TEACHERS",
    APPROVED_TEACHERS: "OTAP_V42_APPROVED_TEACHERS",
    LINKED_STUDENTS: "OTAP_V42_LINKED_STUDENTS",
    TEACHER_ROOMS: "OTAP_V42_TEACHER_ROOMS",
    ADMIN_ASSIGNMENTS: "OTAP_V42_ADMIN_ASSIGNMENTS",
    EXAMS: "OTAP_V42_EXAMS"
  };

  const DEFAULT_EXAMS = [
    { id: "EX_CHUNG_10", grade: "10", title: "Đề chung Toán 10 - Ôn tập giữa kì", scope: "public", duration: 45 },
    { id: "EX_CHUNG_12", grade: "12", title: "Đề chung Toán 12 - Khảo sát hàm số", scope: "public", duration: 60 },
    { id: "EX_GV_ROOM_12", grade: "12", title: "Đề phòng riêng GV - Bồi dưỡng HSG 12", scope: "room_only", duration: 90 },
    { id: "EX_ADMIN_ASSIGN_10", grade: "10", title: "Đề giao riêng Admin - Chuyên đề nâng cao", scope: "assigned_only", duration: 60 }
  ];

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }
  function writeJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function normalizeContactKey(email, phone) {
    const em = String(email || "").trim().toLowerCase();
    if (em && em.includes("@")) return "gmail:" + em;
    const ph = String(phone || "").replace(/\D+/g, "");
    if (ph.length >= 9) return "phone:" + ph;
    return "";
  }

  function seedDemoData() {
    if (!localStorage.getItem(STORAGE.EXAMS)) writeJson(STORAGE.EXAMS, DEFAULT_EXAMS);
    if (!localStorage.getItem(STORAGE.APPROVED_TEACHERS)) {
      writeJson(STORAGE.APPROVED_TEACHERS, [
        { email: "gv.toan@anphu.edu.vn", name: "Thầy Minh (Tổ Toán)", dept: "Khối 12", status: "APPROVED", approvedAt: "2026-09-01" }
      ]);
    }
    if (!localStorage.getItem(STORAGE.PENDING_TEACHERS)) writeJson(STORAGE.PENDING_TEACHERS, []);
    if (!localStorage.getItem(STORAGE.LINKED_STUDENTS)) {
      writeJson(STORAGE.LINKED_STUDENTS, [
        { key: "gmail:hs12a1@gmail.com", contact: "hs12a1@gmail.com", type: "gmail", name: "Nguyễn Văn An", cls: "12A1", verified: true }
      ]);
    }
    if (!localStorage.getItem(STORAGE.TEACHER_ROOMS)) {
      writeJson(STORAGE.TEACHER_ROOMS, [
        {
          id: "ROOM_12A1",
          code: "AP12A1",
          title: "Phòng bồi dưỡng 12A1",
          teacher: "Thầy Minh (Tổ Toán)",
          grade: "12",
          active: true,
          examIds: ["EX_GV_ROOM_12"],
          memberKeys: ["gmail:hs12a1@gmail.com"]
        }
      ]);
    }
    if (!localStorage.getItem(STORAGE.ADMIN_ASSIGNMENTS)) writeJson(STORAGE.ADMIN_ASSIGNMENTS, []);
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
    const myAssigns = assigns.filter(a => a.studentKey === user.studentKey || a.cls === user.cls);
    const allowedIds = new Set(publicExams.map(e => e.id));
    myRooms.forEach(r => (r.examIds || []).forEach(id => allowedIds.add(id)));
    myAssigns.forEach(a => (a.examIds || []).forEach(id => allowedIds.add(id)));
    return {
      exams: exams.filter(e => allowedIds.has(e.id)),
      rooms: myRooms,
      assignments: myAssigns,
      tier
    };
  }

  function registerTeacherPending(payload) {
    const email = String(payload.email || "").trim().toLowerCase();
    const name = String(payload.name || "").trim();
    const dept = String(payload.dept || "").trim() || "Tổ Toán";
    if (!email || !email.includes("@") || !name) {
      return { ok: false, msg: "Vui lòng nhập đầy đủ Họ tên và Gmail hợp lệ." };
    }
    const approved = readJson(STORAGE.APPROVED_TEACHERS, []);
    if (approved.some(t => t.email === email)) {
      return { ok: false, msg: "Gmail này đã được duyệt. Thầy/cô có thể đăng nhập GV ngay." };
    }
    const pending = readJson(STORAGE.PENDING_TEACHERS, []);
    if (pending.some(t => t.email === email && t.status === "PENDING")) {
      return { ok: false, msg: "Hồ sơ đang ở hàng chờ Admin duyệt (không cần gửi lại)." };
    }
    pending.unshift({
      id: "REQ_" + Date.now(),
      email, name, dept,
      status: "PENDING",
      createdAt: new Date().toLocaleString("vi-VN")
    });
    writeJson(STORAGE.PENDING_TEACHERS, pending);
    return { ok: true, msg: "Đã gửi đăng ký GV vào hàng chờ Admin duyệt!" };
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

  function linkStudentContact(user, email, phone) {
    const key = normalizeContactKey(email, phone);
    if (!key) return { ok: false, msg: "Nhập Gmail hợp lệ hoặc SĐT (>= 9 số)." };
    const list = readJson(STORAGE.LINKED_STUDENTS, []);
    const contact = key.startsWith("gmail:") ? key.slice(6) : key.slice(6);
    const type = key.startsWith("gmail:") ? "gmail" : "phone";
    const record = { key, contact, type, name: user.name, cls: user.cls, verified: true, linkedAt: new Date().toLocaleString("vi-VN") };
    const next = [record, ...list.filter(x => x.key !== key)];
    writeJson(STORAGE.LINKED_STUDENTS, next);
    return { ok: true, record };
  }

  function addStudentToRoom(roomCode, studentKey) {
    const linked = readJson(STORAGE.LINKED_STUDENTS, []);
    if (!linked.some(s => s.key === studentKey && s.verified)) {
      return { ok: false, msg: "Chặn: HS chưa liên kết Gmail/SĐT nên không thể thêm vào phòng riêng GV." };
    }
    const rooms = readJson(STORAGE.TEACHER_ROOMS, []);
    const room = rooms.find(r => r.code === roomCode);
    if (!room) return { ok: false, msg: "Không tìm thấy phòng." };
    room.memberKeys = Array.from(new Set([...(room.memberKeys || []), studentKey]));
    writeJson(STORAGE.TEACHER_ROOMS, rooms);
    return { ok: true, msg: "Đã thêm HS liên kết vào phòng " + roomCode };
  }

  function createTeacherRoom(code, title, grade, examId) {
    const cleanCode = String(code || "").trim().toUpperCase();
    if (!cleanCode || !title) return { ok: false, msg: "Nhập mã phòng và tên phòng." };
    const rooms = readJson(STORAGE.TEACHER_ROOMS, []);
    const existing = rooms.find(r => r.code === cleanCode);
    const roomObj = {
      id: existing ? existing.id : "ROOM_" + Date.now(),
      code: cleanCode,
      title: title.trim(),
      grade: grade || "12",
      active: true,
      examIds: examId ? [examId] : (existing ? existing.examIds : ["EX_GV_ROOM_12"]),
      memberKeys: existing ? existing.memberKeys : []
    };
    writeJson(STORAGE.TEACHER_ROOMS, [roomObj, ...rooms.filter(r => r.code !== cleanCode)]);
    return { ok: true, msg: "Đã lưu phòng riêng " + cleanCode };
  }

  function assignPrivateExam(studentKey, cls, examId) {
    const linked = readJson(STORAGE.LINKED_STUDENTS, []);
    if (studentKey && !linked.some(s => s.key === studentKey && s.verified)) {
      return { ok: false, msg: "Chặn: Chỉ giao riêng cho HS đã liên kết Gmail/SĐT." };
    }
    const assigns = readJson(STORAGE.ADMIN_ASSIGNMENTS, []);
    assigns.unshift({
      id: "ASG_" + Date.now(),
      studentKey: studentKey || "",
      cls: cls || "",
      examIds: [examId],
      createdAt: new Date().toLocaleString("vi-VN")
    });
    writeJson(STORAGE.ADMIN_ASSIGNMENTS, assigns);
    return { ok: true, msg: "Đã giao riêng nội dung thành công." };
  }

  window.OTAP_V42 = {
    STORAGE,
    seedDemoData,
    readJson,
    writeJson,
    normalizeContactKey,
    getStudentTier,
    getFilteredContentForUser,
    registerTeacherPending,
    approveTeacher,
    linkStudentContact,
    addStudentToRoom,
    createTeacherRoom,
    assignPrivateExam
  };
})();
