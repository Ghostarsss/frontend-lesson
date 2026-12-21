// 超管账号授权：实验室用下拉选择（显示 ID+名称+位置），可增账号、改姓名/状态、改角色、授权/撤销负责实验室
Views.users = async function(el){
  el.innerHTML = UI.loading();
  const ROLE_LIST = [['teacher','教师'],['dean','院长'],['lab_admin','二级管理员'],['super_admin','超级管理员'],['student','学生']];
  try{
    const [d, labData] = await Promise.all([Api.get('/api/users'), Api.get('/api/labs')]);
    const labs = labData.items;
    const labName = id => { const l = labs.find(x=>x.id===Number(id)); return l ? `#${l.id} ${l.name}` : `#${id}`; };
    el.innerHTML = `
    <div class="card"><h2>账号与授权</h2>
      <p class="hint">授权时从下拉框选实验室即可，不用手填 ID；下拉里同时显示实验室 ID、名称和位置。负责实验室只对「二级管理员」生效。</p>
      <div class="toolbar"><div><label for="userSearch">搜索账号</label><input id="userSearch" placeholder="输入姓名或用户名"></div>
      <div><label for="roleFilter">按角色筛选</label><select id="roleFilter"><option value="">全部角色</option>${ROLE_LIST.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></div></div>
      <div id="userList"></div>
    </div>
    <div class="card"><h2>新增账号</h2>
      <form id="newUserForm"><div class="row">
        <div><label for="nuUsername">用户名</label><input id="nuUsername" required placeholder="如 teacher3"></div>
        <div><label for="nuName">姓名</label><input id="nuName" required></div>
        <div><label for="nuPassword">初始密码（至少6位）</label><input id="nuPassword" type="password" required minlength="6"></div>
      </div>
      <div>${ROLE_LIST.map(([v,t])=>`<label class="check"><input type="checkbox" name="nuRole" value="${v}"> ${t}</label>`).join('')}</div>
      <p class="error" id="nuErr"></p>
      <div class="actions"><button type="submit">新增账号</button></div></form>
    </div>`;
    function renderList(){
      const q = document.getElementById('userSearch').value.trim();
      const role = document.getElementById('roleFilter').value;
      const items = d.items.filter(u => (!q || u.displayName.includes(q) || u.username.includes(q)) && (!role || (u.roles||[]).includes(role)));
      document.getElementById('userList').innerHTML = items.length ? `<table><thead><tr><th>用户</th><th>角色</th><th>状态</th><th>负责实验室</th><th>授权实验室</th></tr></thead><tbody>
      ${items.map(u=>`<tr>
        <td><strong>${Utils.esc(u.displayName)}</strong><br><span class="hint">${Utils.esc(u.username)}（用户ID ${u.id}）</span>
          <div class="actions"><button class="secondary" data-edit-user="${u.id}">改姓名</button>
          <button class="${u.status==='active'?'danger':'secondary'}" data-toggle-user="${u.id}" data-status="${u.status}">${u.status==='active'?'停用':'启用'}</button></div></td>
        <td>${ROLE_LIST.map(([v,t])=>`<label class="check"><input type="checkbox" data-role-for="${u.id}" value="${v}"${(u.roles||[]).includes(v)?' checked':''}> ${t}</label>`).join('')}
          <div class="actions"><button class="secondary" data-save-roles="${u.id}">保存角色</button></div></td>
        <td>${u.status==='active'?Utils.badge('正常'):Utils.badge('停用')}</td>
        <td>${(u.adminLabIds||[]).length ? u.adminLabIds.map(id=>`<span class="chip">${Utils.esc(labName(id))}<button class="danger" data-revoke="${u.id}" data-lab="${id}" title="撤销该实验室授权">撤销</button></span>`).join('') : '<span class="hint">未分配</span>'}</td>
        <td><div class="inline-form"><select id="lab-${u.id}" aria-label="选择要授权的实验室">${UI.labOptions(labs)}</select>
          <button data-grant="${u.id}">授权</button></div></td>
      </tr>`).join('')}</tbody></table>` : UI.empty('没有符合条件的账号');
      bind();
    }
    function bind(){
      el.querySelectorAll('[data-grant]').forEach(b=>b.addEventListener('click', async()=>{
        const labId = Number(document.getElementById('lab-'+b.dataset.grant).value);
        try{ await Api.post(`/api/users/${b.dataset.grant}/lab-admin`, {labId}); UI.toast('已授权：'+labName(labId)); Views.users(el); }
        catch(e){ UI.toast(e.message); }
      }));
      el.querySelectorAll('[data-revoke]').forEach(b=>b.addEventListener('click', async()=>{
        if(!UI.confirm(`确定撤销该账号对「${labName(b.dataset.lab)}」的管理授权吗？`)) return;
        try{ await Api.del(`/api/users/${b.dataset.revoke}/lab-admin/${b.dataset.lab}`); UI.toast('已撤销授权'); Views.users(el); }
        catch(e){ UI.toast(e.message); }
      }));
      el.querySelectorAll('[data-save-roles]').forEach(b=>b.addEventListener('click', async()=>{
        const roles = [...el.querySelectorAll(`[data-role-for="${b.dataset.saveRoles}"]:checked`)].map(c=>c.value);
        try{ await Api.put(`/api/users/${b.dataset.saveRoles}/roles`, {roles}); UI.toast('角色已保存'); Views.users(el); }
        catch(e){ UI.toast(e.message); }
      }));
      el.querySelectorAll('[data-edit-user]').forEach(b=>b.addEventListener('click', async()=>{
        const u = d.items.find(x=>x.id===Number(b.dataset.editUser));
        const name = window.prompt('修改姓名', u.displayName);
        if(name===null || !name.trim()) return;
        try{ await Api.put(`/api/users/${u.id}`, {displayName:name.trim()}); UI.toast('姓名已修改'); Views.users(el); }
        catch(e){ UI.toast(e.message); }
      }));
      el.querySelectorAll('[data-toggle-user]').forEach(b=>b.addEventListener('click', async()=>{
        const next = b.dataset.status==='active' ? 'disabled' : 'active';
        if(next==='disabled' && !UI.confirm('停用后该账号将无法登录，确定停用吗？')) return;
        try{ await Api.put(`/api/users/${b.dataset.toggleUser}`, {status:next}); UI.toast(next==='active'?'已启用':'已停用'); Views.users(el); }
        catch(e){ UI.toast(e.message); }
      }));
    }
    document.getElementById('userSearch').addEventListener('input', renderList);
    document.getElementById('roleFilter').addEventListener('change', renderList);
    renderList();
    document.getElementById('newUserForm').addEventListener('submit', async e=>{
      e.preventDefault();
      const roles = [...e.target.querySelectorAll('[name=nuRole]:checked')].map(c=>c.value);
      try{
        await Api.post('/api/users', {username:document.getElementById('nuUsername').value.trim(), displayName:document.getElementById('nuName').value.trim(), password:document.getElementById('nuPassword').value, roles});
        UI.toast('账号已新增'); Views.users(el);
      }catch(err){ document.getElementById('nuErr').textContent = err.message; }
    });
  }catch(e){ el.innerHTML = `<p class="error">${Utils.esc(e.message)}</p>`; }
};
