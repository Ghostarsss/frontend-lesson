// UI 工具：toast 提示、空态、按钮防重复提交、危险操作确认、角色中文名
window.UI = {
  toast(msg){ const el=document.getElementById('toast'); el.textContent=msg; el.style.display='block'; clearTimeout(this._toastTimer); this._toastTimer=setTimeout(()=>el.style.display='none', 3200); },
  empty(msg){ return `<div class="empty">${Utils.esc(msg||I18N.t('empty'))}</div>`; },
  loading(){ return `<div class="empty">${I18N.t('loading')}</div>`; },
  async withButton(btn, fn){ btn.disabled=true; const old=btn.textContent; btn.textContent='提交中...'; try{ await fn(); } finally { btn.disabled=false; btn.textContent=old; } },
  confirm(msg){ return window.confirm(msg); },
  roleName(r){ return {teacher:'教师',dean:'院长',lab_admin:'二级管理员',super_admin:'超级管理员',student:'学生（无访问权限）'}[r]||r; },
  roleNames(roles){ return (roles||[]).map(r=>UI.roleName(r)).join('、')||'未分配角色'; },
  labOptions(labs, selected){ return labs.map(l=>`<option value="${l.id}"${Number(selected)===l.id?' selected':''}>#${l.id} ${Utils.esc(l.name)}（${Utils.esc(l.location)}）</option>`).join(''); }
};
