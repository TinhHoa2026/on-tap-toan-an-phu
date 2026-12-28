(function(global){
"use strict";

/* =========================================================================
   V57 — 10 TÀI KHOẢN GIÁO VIÊN THỰC NGHIỆM / CHẤM ĐIỂM SKKN (GV1 -> GV10)
   - Mỗi tài khoản có mật khẩu riêng & không gian phòng riêng độc lập.
   - KHÔNG điền sẵn mật khẩu mặc định lúc đăng nhập, KHÔNG lộ mật khẩu khi báo lỗi.
   - Riêng Admin có nút xem & sao chép nhanh danh sách 10 tài khoản trong mục Quản trị.
   ========================================================================= */

const SKKN_TEACHER_ACCOUNTS=[
  {code:"GV1", label:"Giáo viên thực nghiệm 01 (GV1)", email:"gv1@skkn.anphu.edu.vn",  pass:"SKKN@2026#01"},
  {code:"GV2", label:"Giáo viên thực nghiệm 02 (GV2)", email:"gv2@skkn.anphu.edu.vn",  pass:"SKKN@2026#02"},
  {code:"GV3", label:"Giáo viên thực nghiệm 03 (GV3)", email:"gv3@skkn.anphu.edu.vn",  pass:"SKKN@2026#03"},
  {code:"GV4", label:"Giáo viên thực nghiệm 04 (GV4)", email:"gv4@skkn.anphu.edu.vn",  pass:"SKKN@2026#04"},
  {code:"GV5", label:"Giáo viên thực nghiệm 05 (GV5)", email:"gv5@skkn.anphu.edu.vn",  pass:"SKKN@2026#05"},
  {code:"GV6", label:"Giáo viên thực nghiệm 06 (GV6)", email:"gv6@skkn.anphu.edu.vn",  pass:"SKKN@2026#06"},
  {code:"GV7", label:"Giáo viên thực nghiệm 07 (GV7)", email:"gv7@skkn.anphu.edu.vn",  pass:"SKKN@2026#07"},
  {code:"GV8", label:"Giáo viên thực nghiệm 08 (GV8)", email:"gv8@skkn.anphu.edu.vn",  pass:"SKKN@2026#08"},
  {code:"GV9", label:"Giáo viên thực nghiệm 09 (GV9)", email:"gv9@skkn.anphu.edu.vn",  pass:"SKKN@2026#09"},
  {code:"GV10",label:"Giáo viên thực nghiệm 10 (GV10)",email:"gv10@skkn.anphu.edu.vn", pass:"SKKN@2026#10"}
];

function findSkknAccountByInput(rawUser){
  const clean=String(rawUser||"").trim().toUpperCase().replace(/\s+/g,"");
  if(!clean)return null;
  return SKKN_TEACHER_ACCOUNTS.find(function(acc){
    return acc.code===clean||acc.email.toUpperCase()===clean;
  })||null;
}

function clearDefaultTeacherLoginInputsV57(){
  const nameInp=document.getElementById("teacher-name-input");
  const pwInp=document.getElementById("teacher-pass-input");
  if(nameInp){
    if(nameInp.value==="Giáo viên Tổ Toán")nameInp.value="";
    nameInp.placeholder="Nhập mã tài khoản (GV1..GV10) hoặc Họ tên...";
    nameInp.setAttribute("autocomplete","off");
  }
  if(pwInp){
    pwInp.value="";
    pwInp.placeholder="Nhập mật khẩu giáo viên...";
    pwInp.setAttribute("autocomplete","new-password");
  }
}

function installSkknTeacherLoginV57(){
  // 1. Không tự động điền mật khẩu giáo viên từ localStorage lúc mở trang
  if(typeof global.loadSavedPasswordsOnInit==="function"&&!global.loadSavedPasswordsOnInit._v57Wrapped){
    const origLoadPw=global.loadSavedPasswordsOnInit;
    const wrappedLoadPw=function(){
      origLoadPw.apply(this,arguments);
      const pwInp=document.getElementById("teacher-pass-input");
      if(pwInp)pwInp.value="";
    };
    wrappedLoadPw._v57Wrapped=true;
    global.loadSavedPasswordsOnInit=wrappedLoadPw;
  }

  // 2. Wrap enterStaffPortal để hỗ trợ xác thực GV1..GV10 và không lộ mật khẩu mặc định
  if(typeof global.enterStaffPortal==="function"&&!global.enterStaffPortal._v57Wrapped){
    const origEnter=global.enterStaffPortal;
    const wrappedEnter=function(role){
      if(role!=="teacher"){
        return origEnter.apply(this,arguments);
      }
      try{
        const rawUser=(document.getElementById("teacher-name-input")&&document.getElementById("teacher-name-input").value||"").trim();
        const rawPass=(document.getElementById("teacher-pass-input")&&document.getElementById("teacher-pass-input").value||"").trim();
        if(!rawUser||!rawPass){
          if(typeof global.showLoginInlineMessage==="function"){
            global.showLoginInlineMessage("⚠️ Vui lòng nhập đầy đủ Tên tài khoản (VD: GV1..GV10) và Mật khẩu giáo viên.",false);
          }
          return;
        }

        const skknAcc=findSkknAccountByInput(rawUser);
        if(skknAcc){
          if(rawPass!==skknAcc.pass){
            if(typeof global.showLoginInlineMessage==="function"){
              global.showLoginInlineMessage("❌ Mật khẩu tài khoản "+skknAcc.code+" không chính xác. Vui lòng kiểm tra lại!",false);
            }
            return;
          }
          // Đăng nhập thành công tài khoản thực nghiệm SKKN với không gian riêng theo email
          if(typeof global.currentUser==="object"&&global.currentUser){
            global.currentUser.name=skknAcc.label;
            global.currentUser.cls="Tổ Toán (SKKN)";
            global.currentUser.grade="10";
            global.currentUser.role="teacher";
            global.currentUser.email=skknAcc.email;
            global.currentUser.accountCode=skknAcc.code;
          }else{
            global.currentUser={name:skknAcc.label,cls:"Tổ Toán (SKKN)",grade:"10",role:"teacher",email:skknAcc.email,accountCode:skknAcc.code};
          }
          const lbl=document.getElementById("portal-user-label");
          if(lbl)lbl.innerText=skknAcc.label;
          // Cách ly ô API Key của GV1..GV10 khỏi khóa Admin trên máy dùng chung
          try{
            const keyInp=document.getElementById("ai-gemini-key");
            const perAccKey=localStorage.getItem("GEMINI_API_KEY_CFG_"+skknAcc.code)||"";
            if(keyInp){
              keyInp.value=perAccKey;
              keyInp.type="password";
            }
          }catch(_){}
          if(typeof global.showLoginInlineMessage==="function")global.showLoginInlineMessage("");
          if(typeof global.applyRolePermissions==="function")global.applyRolePermissions();
          const ls=document.getElementById("login-screen");if(ls)ls.classList.add("hidden");
          const ps=document.getElementById("portal-screen");if(ps)ps.classList.remove("hidden");
          if(typeof global.showRootFolders==="function")global.showRootFolders();
          window.scrollTo(0,0);
          return;
        }

        // Nếu không phải GV1..GV10: kiểm tra mật khẩu GV thông thường nhưng không tiết lộ mật khẩu mặc định khi sai
        const isOk=typeof global.isValidTeacherPassword==="function"?global.isValidTeacherPassword(rawPass):false;
        if(!isOk){
          if(typeof global.showLoginInlineMessage==="function"){
            global.showLoginInlineMessage("❌ Sai tên tài khoản hoặc mật khẩu giáo viên. Vui lòng kiểm tra lại!",false);
          }
          return;
        }
        return origEnter.apply(this,arguments);
      }catch(err){
        if(typeof global.showLoginInlineMessage==="function"){
          global.showLoginInlineMessage("Lỗi đăng nhập giáo viên: "+(err&&err.message?err.message:String(err)),false);
        }
      }
    };
    wrappedEnter._v57Wrapped=true;
    global.enterStaffPortal=wrappedEnter;
  }

  // 3. Khi đăng xuất thì xóa trắng ô mật khẩu giáo viên để không hiện sẵn cho người sau
  if(typeof global.logoutPortal==="function"&&!global.logoutPortal._v57Wrapped){
    const origLogout=global.logoutPortal;
    const wrappedLogout=function(){
      const r=origLogout.apply(this,arguments);
      clearDefaultTeacherLoginInputsV57();
      return r;
    };
    wrappedLogout._v57Wrapped=true;
    global.logoutPortal=wrappedLogout;
  }
}

/* =========================================================================
   4. BẢNG TRA CỨU & SAO CHÉP 10 TÀI KHOẢN GV1–GV10 (CHỈ HIỆN CHO ADMIN)
   ========================================================================= */
function openSkknAccountsModalForAdminV57(){
  if(!global.currentUser||global.currentUser.role!=="admin"){
    alert("Chỉ tài khoản Admin mới được xem danh sách 10 tài khoản thực nghiệm SKKN.");
    return;
  }
  let modal=document.getElementById("v57-skkn-accounts-modal");
  if(!modal){
    modal=document.createElement("div");
    modal.id="v57-skkn-accounts-modal";
    modal.className="modal-backdrop hidden";
    modal.style.zIndex="1350";
    modal.onclick=function(ev){if(ev.target===modal)modal.classList.add("hidden");};
    const rowsHtml=SKKN_TEACHER_ACCOUNTS.map(function(a,i){
      return "<tr>"
        +"<td style='padding:6px 10px;border:1px solid #cbd5e1;text-align:center;font-weight:700;'>"+(i+1)+"</td>"
        +"<td style='padding:6px 10px;border:1px solid #cbd5e1;font-weight:800;color:#1d4ed8;'>"+a.code+"</td>"
        +"<td style='padding:6px 10px;border:1px solid #cbd5e1;font-family:monospace;font-weight:800;color:#b91c1c;'>"+a.pass+"</td>"
        +"<td style='padding:6px 10px;border:1px solid #cbd5e1;color:#334155;'>"+a.label+"</td>"
      +"</tr>";
    }).join("");
    modal.innerHTML=
      "<div class='modal-box' style='max-width:680px;width:95vw;padding:18px 20px;'>"
        +"<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;'>"
          +"<h3 style='margin:0;color:#1e3a8a;font-size:1rem;'>📋 10 TÀI KHOẢN GIÁO VIÊN THỰC NGHIỆM / CHẤM SKKN</h3>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v57-skkn-accounts-modal').classList.add('hidden')\">✖ Đóng</button>"
        +"</div>"
        +"<div style='font-size:0.82rem;color:#475569;margin-bottom:10px;'>Hướng dẫn gửi GV thực nghiệm: Chọn tab <b>Giáo viên</b> → nhập <b>Mã tài khoản</b> (<code>GV1</code>..<code>GV10</code>) vào ô <i>Tên hiển thị / Tài khoản</i> và nhập đúng <b>Mật khẩu</b> tương ứng (mỗi GV có phòng riêng độc lập).</div>"
        +"<div style='overflow-x:auto;'><table style='width:100%;border-collapse:collapse;font-size:0.84rem;'>"
          +"<thead><tr style='background:#eff6ff;color:#1e3a8a;'><th style='padding:7px 10px;border:1px solid #cbd5e1;'>STT</th><th style='padding:7px 10px;border:1px solid #cbd5e1;'>Tài khoản</th><th style='padding:7px 10px;border:1px solid #cbd5e1;'>Mật khẩu</th><th style='padding:7px 10px;border:1px solid #cbd5e1;'>Tên hiển thị</th></tr></thead>"
          +"<tbody>"+rowsHtml+"</tbody>"
        +"</table></div>"
        +"<div style='display:flex;justify-content:flex-end;gap:8px;margin-top:12px;'>"
          +"<button type='button' class='btn btn-success btn-sm' onclick='window.OTAP_V57.copyAllAccountsText()'>📋 Sao chép bảng 10 tài khoản gửi Zalo/Word</button>"
          +"<button type='button' class='btn btn-outline btn-sm' onclick=\"document.getElementById('v57-skkn-accounts-modal').classList.add('hidden')\">Đóng</button>"
        +"</div>"
      +"</div>";
    document.body.appendChild(modal);
  }
  modal.classList.remove("hidden");
}

function copyAllSkknAccountsTextV57(){
  const lines=["DANH SÁCH 10 TÀI KHOẢN GIÁO VIÊN THỰC NGHIỆM / CHẤM ĐIỂM SKKN",
    "Link web: https://tinhhoa2026.github.io/on-tap-toan-an-phu/",
    "Cách vào: Chọn tab Giáo viên → nhập Mã tài khoản và Mật khẩu bên dưới:",
    ""];
  SKKN_TEACHER_ACCOUNTS.forEach(function(a,i){
    lines.push((i+1)+". Tài khoản: "+a.code+"  |  Mật khẩu: "+a.pass);
  });
  const txt=lines.join("\n");
  if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function"){
    navigator.clipboard.writeText(txt).then(function(){
      alert("✅ Đã sao chép danh sách 10 tài khoản GV1–GV10 kèm mật khẩu vào clipboard!");
    },function(){
      prompt("Thầy bấm Ctrl+C để sao chép:",txt);
    });
  }else{
    prompt("Thầy bấm Ctrl+C để sao chép:",txt);
  }
}

function mountAdminSkknButtonV57(){
  const adminPanel=document.getElementById("view-admin-panel");
  if(!adminPanel)return;
  const bar=adminPanel.querySelector(".nav-crumb-bar");
  if(!bar||document.getElementById("v57-btn-skkn-accounts"))return;
  const btn=document.createElement("button");
  btn.id="v57-btn-skkn-accounts";
  btn.type="button";
  btn.className="btn btn-sm";
  btn.style.cssText="background:#0f766e;color:#fff;font-weight:700;";
  btn.textContent="📋 10 TK GV1–GV10 (SKKN)";
  btn.onclick=openSkknAccountsModalForAdminV57;
  bar.appendChild(btn);
}

installSkknTeacherLoginV57();
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",function(){
    installSkknTeacherLoginV57();
    clearDefaultTeacherLoginInputsV57();
    mountAdminSkknButtonV57();
  });
}else{
  clearDefaultTeacherLoginInputsV57();
  mountAdminSkknButtonV57();
}

global.OTAP_V57={
  version:"57.0-skkn-teacher-accounts",
  openAccountsModal:openSkknAccountsModalForAdminV57,
  copyAllAccountsText:copyAllSkknAccountsTextV57
};
})(window);
