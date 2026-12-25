(function () {
  "use strict";
  const A = window.OTAP_ACCESS;
  let currentUser = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
  }
  function showMsg(id, msg, type) {
    const el = $(id);
    if (!el) return;
    el.className = "notice " + (type === "ok" ? "notice-ok" : (type === "err" ? "notice-err" : "notice-warn"));
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function refreshPendingBadge() {
    const pending = A.readJson(A.STORAGE.PENDING_TEACHERS, []).filter(x => x.status === "PENDING");
    const el = $("admin-pending-badge");
    if (el) el.textContent = String(pending.length);
  }

  function selectLoginRole(role) {
    ["student", "teacher", "admin"].forEach(r => {
      $("role-btn-" + r)?.classList.toggle("active", r === role);
      $("login-pane-" + r)?.classList.toggle("hidden", r !== role);
    });
    $("teacher-register-box")?.classList.add("hidden");
    $("login-msg")?.classList.add("hidden");
  }

  function toggleTeacherRegisterBox(forceShow) {
    const box = $("teacher-register-box");
    if (!box) return;
    const nextShow = typeof forceShow === "boolean" ? forceShow : box.classList.contains("hidden");
    box.classList.toggle("hidden", !nextShow);
  }

  function loginStudent() {
    const cls = ($("stu-class")?.value || "").trim().toUpperCase();
    const name = ($("stu-name")?.value || "").trim();
    const contactRaw = ($("stu-contact")?.value || "").trim();
    if (!cls || !/^(10|11|12)[A-Z0-9]{1,4}$/.test(cls)) {
      return showMsg("login-msg", "Vui lòng nhập Lớp hợp lệ (VD: 10A1, 11A2, 12A1).", "err");
    }
    if (name.length < 2) {
      return showMsg("login-msg", "Vui lòng nhập Họ tên học sinh.", "err");
    }
    let matched = null;
    if (contactRaw) {
      const key = A.normalizeContactKey(contactRaw.includes("@") ? contactRaw : "", contactRaw);
      if (!key) {
        return showMsg("login-msg", "Gmail/SĐT không đúng định dạng. Để trống nếu chỉ xem đề chung.", "warn");
      }
      matched = A.readJson(A.STORAGE.LINKED_STUDENTS, []).find(x => x.key === key && x.verified) || null;
    }
    currentUser = {
      role: "student",
      name,
      cls,
      grade: cls.slice(0, 2),
      linked: Boolean(matched),
      studentKey: matched ? matched.key : ""
    };
    enterPortal();
  }

  async function loginTeacher() {
    const name = ($("tea-name")?.value || "").trim() || "Giáo viên";
    const email = ($("tea-email")?.value || "").trim().toLowerCase();
    const pass = $("tea-pass")?.value || "";
    if (!pass.trim()) return showMsg("login-msg", "Vui lòng nhập mật khẩu giáo viên.", "err");
    const chk = await A.verifyTeacherPassword(pass, email);
    if (!chk.ok) return showMsg("login-msg", chk.reason, "warn");
    currentUser = { role: "teacher", name, cls: "Tổ Toán", linked: true, email };
    enterPortal();
  }

  async function loginAdmin() {
    const name = ($("adm-name")?.value || "").trim() || "Quản trị viên";
    const pass = $("adm-pass")?.value || "";
    if (!pass.trim()) return showMsg("login-msg", "Vui lòng nhập mật khẩu quản trị.", "err");
    const ok = await A.verifyAdminPassword(pass);
    if (!ok) return showMsg("login-msg", "Mật khẩu quản trị không chính xác.", "err");
    currentUser = { role: "admin", name, cls: "Quản trị", linked: true };
    enterPortal();
  }

  function submitTeacherRegister() {
    const res = A.registerTeacherPending({
      name: $("reg-gv-name")?.value,
      dept: $("reg-gv-dept")?.value,
      email: $("reg-gv-email")?.value
    });
    showMsg("reg-gv-msg", res.msg, res.ok ? "ok" : "warn");
    refreshPendingBadge();
  }

  function enterPortal() {
    $("login-screen")?.classList.add("hidden");
    $("portal-screen")?.classList.remove("hidden");
    const isStu = currentUser.role === "student";
    const isAdmin = currentUser.role === "admin";
    const tier = A.getStudentTier(currentUser);

    $("user-summary").textContent = `${currentUser.name} • ${currentUser.cls}`;
    $("role-pill").textContent = isAdmin ? "Admin" : (isStu ? (tier === "LINKED" ? "HS đã liên kết" : "HS đề chung") : "Giáo viên");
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
    $("login-screen")?.classList.remove("hidden");
    if ($("adm-pass")) $("adm-pass").value = "";
    if ($("tea-pass")) $("tea-pass").value = "";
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
    const data = A.getFilteredContentForUser(currentUser);
    const banner = $("content-tier-banner");
    if (currentUser.role === "student") {
      banner.className = "notice " + (data.tier === "LINKED" ? "notice-ok" : "notice-warn");
      banner.textContent = data.tier === "LINKED"
        ? "Đã liên kết tài khoản: Xem đề chung, phòng riêng của GV (nếu được thêm) và nội dung giao riêng."
        : "Chưa liên kết Gmail/SĐT: Chỉ xem đề phân bổ chung; GV không thể thêm vào phòng riêng.";
    } else {
      banner.className = "notice";
      banner.textContent = "Chế độ nhân sự: Xem toàn bộ kho đề, phòng riêng và phân bổ.";
    }
    $("exams-tbody").innerHTML = data.exams.map(e =>
      `<tr><td>${esc(e.title)}</td><td>Khối ${esc(e.grade)}</td><td>${esc(e.scope)}</td><td>${e.duration} phút</td></tr>`
    ).join("") || `<tr><td colspan="4">Không có đề phù hợp.</td></tr>`;
    $("rooms-list").innerHTML = data.rooms.length
      ? data.rooms.map(r => `<div class="notice notice-ok">🚪 <b>${esc(r.code)}</b> – ${esc(r.title)}</div>`).join("")
      : `<div class="notice notice-warn">Chưa có phòng riêng nào được gán.</div>`;
  }

  function renderStudentLinkPane() {
    const linked = A.readJson(A.STORAGE.LINKED_STUDENTS, []);
    $("linked-students-tbody").innerHTML = linked.length
      ? linked.map(s => `<tr><td>${esc(s.name)}</td><td>${esc(s.cls)}</td><td>${esc(s.type.toUpperCase())}</td><td>${esc(s.contact)}</td><td><span class="badge badge-linked">Đã liên kết</span></td></tr>`).join("")
      : `<tr><td colspan="5">Chưa có học sinh nào liên kết trên máy này.</td></tr>`;
  }

  function renderTeacherRoomPane() {
    const rooms = A.readJson(A.STORAGE.TEACHER_ROOMS, []);
    const linked = A.readJson(A.STORAGE.LINKED_STUDENTS, []);
    $("gv-rooms-tbody").innerHTML = rooms.map(r =>
      `<tr><td><b>${esc(r.code)}</b></td><td>${esc(r.title)}</td><td>Khối ${esc(r.grade)}</td><td>${(r.memberKeys || []).length} HS liên kết</td></tr>`
    ).join("");
    const sel = $("gv-add-student-key");
    if (sel) {
      sel.innerHTML = linked.length
        ? linked.map(s => `<option value="${esc(s.key)}">${esc(s.name)} (${esc(s.cls)}) – ${esc(s.contact)}</option>`).join("")
        : `<option value="">Chưa có HS đã liên kết Gmail/SĐT</option>`;
    }
  }

  function renderAdminPane() {
    refreshPendingBadge();
    const pending = A.readJson(A.STORAGE.PENDING_TEACHERS, []).filter(x => x.status === "PENDING");
    $("admin-pending-tbody").innerHTML = pending.length
      ? pending.map(p => `
        <tr>
          <td>${esc(p.name)}</td><td>${esc(p.dept)}</td><td>${esc(p.email)}</td><td>${esc(p.createdAt)}</td>
          <td class="row-flex">
            <button class="btn btn-success btn-sm" type="button" onclick="window.__otapApprove('${esc(p.id)}', true)">Duyệt</button>
            <button class="btn btn-danger btn-sm" type="button" onclick="window.__otapApprove('${esc(p.id)}', false)">Từ chối</button>
          </td>
        </tr>`).join("")
      : `<tr><td colspan="5">Không có hồ sơ GV chờ duyệt.</td></tr>`;

    const linked = A.readJson(A.STORAGE.LINKED_STUDENTS, []);
    const sel = $("admin-assign-student");
    if (sel) {
      sel.innerHTML = `<option value="">-- Hoặc giao theo lớp (chỉ HS liên kết) --</option>` +
        linked.map(s => `<option value="${esc(s.key)}">${esc(s.name)} (${esc(s.cls)}) – ${esc(s.contact)}</option>`).join("");
    }
  }

  window.__otapApprove = function (id, approve) {
    A.approveTeacher(id, approve);
    renderAdminPane();
  };

  document.addEventListener("DOMContentLoaded", () => {
    A.seedDemoData();
    refreshPendingBadge();

    $("role-btn-student")?.addEventListener("click", () => selectLoginRole("student"));
    $("role-btn-teacher")?.addEventListener("click", () => selectLoginRole("teacher"));
    $("role-btn-admin")?.addEventListener("click", () => selectLoginRole("admin"));
    $("btn-toggle-reg-gv")?.addEventListener("click", () => toggleTeacherRegisterBox());
    $("btn-cancel-reg-gv")?.addEventListener("click", () => toggleTeacherRegisterBox(false));
    $("btn-submit-reg-gv")?.addEventListener("click", submitTeacherRegister);

    $("btn-stu-login")?.addEventListener("click", loginStudent);
    $("btn-tea-login")?.addEventListener("click", loginTeacher);
    $("btn-adm-login")?.addEventListener("click", loginAdmin);
    $("btn-logout")?.addEventListener("click", logoutPortal);

    $("tab-content")?.addEventListener("click", () => switchPortalTab("content"));
    $("tab-stu-link")?.addEventListener("click", () => switchPortalTab("stu-link"));
    $("tab-gv-room")?.addEventListener("click", () => switchPortalTab("gv-room"));
    $("tab-admin-approvals")?.addEventListener("click", () => switchPortalTab("admin-approvals"));

    $("btn-link-student")?.addEventListener("click", () => {
      const res = A.linkStudentContact(currentUser, $("link-email")?.value, $("link-phone")?.value);
      if (!res.ok) return showMsg("link-msg", res.msg, "err");
      currentUser.linked = true;
      currentUser.studentKey = res.record.key;
      showMsg("link-msg", "Đã liên kết thành công (" + res.record.key + ").", "ok");
      renderStudentLinkPane();
      enterPortal();
    });

    $("btn-create-room")?.addEventListener("click", () => {
      const res = A.createTeacherRoom($("gv-room-code")?.value, $("gv-room-title")?.value, $("gv-room-grade")?.value, "EX_GV_ROOM_12");
      alert(res.msg);
      renderTeacherRoomPane();
    });

    $("btn-add-student-room")?.addEventListener("click", () => {
      const res = A.addStudentToRoom(($("gv-target-room-code")?.value || "").trim().toUpperCase(), $("gv-add-student-key")?.value || "");
      alert(res.msg);
      renderTeacherRoomPane();
    });

    $("btn-admin-assign")?.addEventListener("click", () => {
      const res = A.assignPrivateExam($("admin-assign-student")?.value || "", $("admin-assign-cls")?.value || "", $("admin-assign-exam")?.value || "EX_ADMIN_ASSIGN_10");
      alert(res.msg);
    });

    $("btn-change-admin-pw")?.addEventListener("click", async () => {
      const res = await A.updateAdminPassword($("admin-new-pw")?.value || "");
      alert(res.msg);
      if (res.ok && $("admin-new-pw")) $("admin-new-pw").value = "";
    });
  });
})();
