(function () {
  "use strict";
  const V = window.OTAP_V42;
  let currentUser = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
  }

  function refreshPendingBadge() {
    const pending = V.readJson(V.STORAGE.PENDING_TEACHERS, []).filter(x => x.status === "PENDING");
    const badge = $("admin-pending-badge");
    if (badge) badge.textContent = String(pending.length);
  }

  function switchAuthTab(tab) {
    ["student", "teacher-reg", "staff"].forEach(t => {
      $("auth-pane-" + t)?.classList.toggle("hidden", t !== tab);
      $("auth-tab-" + t)?.classList.toggle("active", t === tab);
    });
  }

  function loginStudentRoster() {
    const cls = ($("stu-class")?.value || "12A1").trim().toUpperCase();
    const name = ($("stu-name")?.value || "").trim() || "Học sinh";
    const contactInput = ($("stu-contact")?.value || "").trim();
    const key = V.normalizeContactKey(contactInput.includes("@") ? contactInput : "", contactInput);
    const linkedList = V.readJson(V.STORAGE.LINKED_STUDENTS, []);
    const matched = key ? linkedList.find(x => x.key === key && x.verified) : null;

    currentUser = {
      role: "student",
      name,
      cls,
      grade: cls.slice(0, 2) || "12",
      linked: Boolean(matched),
      studentKey: matched ? matched.key : ""
    };
    enterPortal();
  }

  function submitTeacherRegistration() {
    const res = V.registerTeacherPending({
      name: $("reg-gv-name")?.value,
      dept: $("reg-gv-dept")?.value,
      email: $("reg-gv-email")?.value
    });
    const box = $("reg-gv-msg");
    if (box) {
      box.className = "notice " + (res.ok ? "notice-ok" : "notice-warn");
      box.textContent = res.msg;
    }
    refreshPendingBadge();
  }

  function loginStaff() {
    const role = $("staff-role")?.value || "teacher";
    const email = ($("staff-email")?.value || "").trim().toLowerCase();
    const pass = ($("staff-pass")?.value || "").trim().toUpperCase();
    if (role === "admin") {
      if (pass !== "ADMIN2026") return alert("Mật khẩu Admin mặc định: ADMIN2026");
      currentUser = { role: "admin", name: "Admin Hệ Thống", cls: "Quản trị", linked: true };
      enterPortal();
      return;
    }
    const approved = V.readJson(V.STORAGE.APPROVED_TEACHERS, []);
    const isApproved = approved.some(t => t.email === email && t.status === "APPROVED");
    if (pass !== "GVTOAN2026" && !isApproved) {
      return alert("Tài khoản GV chưa được Admin duyệt hoặc sai mật khẩu (GVTOAN2026).");
    }
    currentUser = { role: "teacher", name: email || "Giáo viên", cls: "Tổ Toán", linked: true };
    enterPortal();
  }

  function enterPortal() {
    $("auth-screen")?.classList.add("hidden");
    $("portal-screen")?.classList.remove("hidden");
    const isStu = currentUser.role === "student";
    const isAdmin = currentUser.role === "admin";
    const tier = V.getStudentTier(currentUser);

    $("user-summary").textContent = `${currentUser.name} • ${currentUser.cls}`;
    $("role-pill").textContent = isAdmin ? "Admin" : (isStu ? (tier === "LINKED" ? "HS đã liên kết" : "HS chỉ xem đề chung") : "Giáo viên");
    $("role-pill").className = "badge " + (tier === "LINKED" ? "badge-linked" : (isStu ? "badge-roster" : ""));

    $("tab-stu-link")?.classList.toggle("hidden", !isStu);
    $("tab-gv-room")?.classList.toggle("hidden", isStu);
    $("tab-admin-approvals")?.classList.toggle("hidden", !isAdmin);

    refreshPendingBadge();
    switchPortalTab("content");
  }

  function logoutPortal() {
    currentUser = null;
    $("portal-screen")?.classList.add("hidden");
    $("auth-screen")?.classList.remove("hidden");
  }

  function switchPortalTab(tab) {
    ["content", "stu-link", "gv-room", "admin-approvals"].forEach(t => {
      $("pane-" + t)?.classList.toggle("hidden", t !== tab);
      $("tab-" + t)?.classList.toggle("active", t === tab);
    });
    if (tab === "content") renderContentPane();
    if (tab === "stu-link") renderStudentLinkPane();
    if (tab === "gv-room") renderTeacherRoomPane();
    if (tab === "admin-approvals") renderAdminPane();
  }

  function renderContentPane() {
    const data = V.getFilteredContentForUser(currentUser);
    const banner = $("content-tier-banner");
    if (currentUser.role === "student") {
      banner.className = "notice " + (data.tier === "LINKED" ? "notice-ok" : "notice-warn");
      banner.textContent = data.tier === "LINKED"
        ? "Đã liên kết tài khoản: Xem đủ đề chung, phòng riêng của GV (nếu được thêm) và nội dung Admin giao riêng."
        : "Chưa liên kết Gmail/SĐT: Chỉ xem đề phân bổ chung; GV không thể thêm em vào phòng riêng.";
    } else {
      banner.className = "notice";
      banner.textContent = "Chế độ nhân sự: Xem toàn bộ kho đề mẫu, phòng riêng và phân bổ.";
    }

    $("exams-tbody").innerHTML = data.exams.map(e =>
      `<tr><td>${esc(e.title)}</td><td>Khối ${esc(e.grade)}</td><td>${esc(e.scope)}</td><td>${e.duration} phút</td></tr>`
    ).join("") || `<tr><td colspan="4">Không có đề phù hợp.</td></tr>`;

    $("rooms-list").innerHTML = data.rooms.length
      ? data.rooms.map(r => `<div class="notice notice-ok">🚪 <b>${esc(r.code)}</b> – ${esc(r.title)} (Đề: ${(r.examIds || []).join(", ")})</div>`).join("")
      : `<div class="notice notice-warn">Chưa có phòng riêng nào được gán cho tài khoản hiện tại.</div>`;
  }

  function renderStudentLinkPane() {
    const linked = V.readJson(V.STORAGE.LINKED_STUDENTS, []);
    $("linked-students-tbody").innerHTML = linked.map(s =>
      `<tr><td>${esc(s.name)}</td><td>${esc(s.cls)}</td><td>${esc(s.type.toUpperCase())}</td><td>${esc(s.contact)}</td><td><span class="badge badge-linked">Đã liên kết</span></td></tr>`
    ).join("");
  }

  function bindStudentLinkForm() {
    $("btn-link-student")?.addEventListener("click", () => {
      const email = $("link-email")?.value;
      const phone = $("link-phone")?.value;
      const res = V.linkStudentContact(currentUser, email, phone);
      if (!res.ok) return alert(res.msg);
      currentUser.linked = true;
      currentUser.studentKey = res.record.key;
      $("link-msg").className = "notice notice-ok";
      $("link-msg").textContent = "Liên kết thành công (" + res.record.key + "). Giờ GV có thể thêm em vào phòng riêng.";
      renderStudentLinkPane();
      enterPortal();
    });
  }

  function renderTeacherRoomPane() {
    const rooms = V.readJson(V.STORAGE.TEACHER_ROOMS, []);
    const linked = V.readJson(V.STORAGE.LINKED_STUDENTS, []);
    $("gv-rooms-tbody").innerHTML = rooms.map(r =>
      `<tr><td><b>${esc(r.code)}</b></td><td>${esc(r.title)}</td><td>Khối ${esc(r.grade)}</td><td>${(r.memberKeys || []).length} HS liên kết</td></tr>`
    ).join("");
    const sel = $("gv-add-student-key");
    if (sel) {
      sel.innerHTML = linked.length
        ? linked.map(s => `<option value="${esc(s.key)}">${esc(s.name)} (${esc(s.cls)}) – ${esc(s.contact)}</option>`).join("")
        : `<option value="">Chưa có HS liên kết</option>`;
    }
  }

  function bindTeacherRoomForms() {
    $("btn-create-room")?.addEventListener("click", () => {
      const res = V.createTeacherRoom($("gv-room-code")?.value, $("gv-room-title")?.value, $("gv-room-grade")?.value, "EX_GV_ROOM_12");
      alert(res.msg);
      renderTeacherRoomPane();
    });
    $("btn-add-student-room")?.addEventListener("click", () => {
      const code = ($("gv-target-room-code")?.value || "AP12A1").trim().toUpperCase();
      const key = $("gv-add-student-key")?.value || "";
      const res = V.addStudentToRoom(code, key);
      alert(res.msg);
      renderTeacherRoomPane();
    });
  }

  function renderAdminPane() {
    refreshPendingBadge();
    const pending = V.readJson(V.STORAGE.PENDING_TEACHERS, []).filter(x => x.status === "PENDING");
    $("admin-pending-tbody").innerHTML = pending.length
      ? pending.map(p => `
        <tr>
          <td>${esc(p.name)}</td><td>${esc(p.dept)}</td><td>${esc(p.email)}</td><td>${esc(p.createdAt)}</td>
          <td class="row-flex">
            <button class="btn btn-success btn-sm" onclick="window.__v42Approve('${esc(p.id)}', true)">Duyệt</button>
            <button class="btn btn-danger btn-sm" onclick="window.__v42Approve('${esc(p.id)}', false)">Từ chối</button>
          </td>
        </tr>`).join("")
      : `<tr><td colspan="5">Không có hồ sơ GV chờ duyệt.</td></tr>`;

    const linked = V.readJson(V.STORAGE.LINKED_STUDENTS, []);
    const sel = $("admin-assign-student");
    if (sel) {
      sel.innerHTML = `<option value="">-- Hoặc giao theo lớp (chỉ HS liên kết) --</option>` +
        linked.map(s => `<option value="${esc(s.key)}">${esc(s.name)} (${esc(s.cls)}) – ${esc(s.contact)}</option>`).join("");
    }
  }

  window.__v42Approve = function (id, approve) {
    V.approveTeacher(id, approve);
    renderAdminPane();
  };

  function bindAdminForms() {
    $("btn-admin-assign")?.addEventListener("click", () => {
      const key = $("admin-assign-student")?.value || "";
      const cls = ($("admin-assign-cls")?.value || "").trim().toUpperCase();
      const examId = $("admin-assign-exam")?.value || "EX_ADMIN_ASSIGN_10";
      const res = V.assignPrivateExam(key, cls, examId);
      alert(res.msg);
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    V.seedDemoData();
    refreshPendingBadge();
    $("auth-tab-student")?.addEventListener("click", () => switchAuthTab("student"));
    $("auth-tab-teacher-reg")?.addEventListener("click", () => switchAuthTab("teacher-reg"));
    $("auth-tab-staff")?.addEventListener("click", () => switchAuthTab("staff"));
    $("btn-stu-login")?.addEventListener("click", loginStudentRoster);
    $("btn-reg-gv")?.addEventListener("click", submitTeacherRegistration);
    $("btn-staff-login")?.addEventListener("click", loginStaff);
    $("btn-logout")?.addEventListener("click", logoutPortal);
    $("tab-content")?.addEventListener("click", () => switchPortalTab("content"));
    $("tab-stu-link")?.addEventListener("click", () => switchPortalTab("stu-link"));
    $("tab-gv-room")?.addEventListener("click", () => switchPortalTab("gv-room"));
    $("tab-admin-approvals")?.addEventListener("click", () => switchPortalTab("admin-approvals"));
    bindStudentLinkForm();
    bindTeacherRoomForms();
    bindAdminForms();
  });
})();
