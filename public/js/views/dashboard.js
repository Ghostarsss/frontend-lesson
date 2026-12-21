// 角色工作台：显示当前角色定位、待办计数和按角色的快捷入口
Views.dashboard = async function(el){
  const u = Auth.user(); el.innerHTML = UI.loading();
  const ROLE_DESC = {
    teacher:'查实验室和时段，提交预约、创建申请和设备借用，管理自己的申请并做用后确认。',
    dean:'只审批两类申请：实验室创建申请、设备借用申请；驳回必须写原因。',
    lab_admin:'只管理超级管理员分配给你的实验室：维护档案、开放配置、审预约、处理异常、交付归还设备。',
    super_admin:'管理全院账号、角色和实验室管理范围，查看审计记录；不直接处理业务申请。',
    student:'一期无系统访问权限。'
  };
  let stats = '', links = [['#/labs','实验室列表'],['#/equipments','设备列表'],['#/notifications','我的消息']];
  try{
    const cards = [];
    if(Auth.hasRole('lab_admin')){ const q=await Api.get('/api/reservations/queue'); cards.push([q.pendingCount,'待审核预约']); links.push(['#/review-queue','审核队列'],['#/admin-labs','档案维护'],['#/handover','交付归还']); }
    if(Auth.hasRole('dean')){ const a=await Api.get('/api/lab-applications/pending'); const b=await Api.get('/api/borrowings/pending');
      cards.push([a.items.length,'待审批创建申请'],[b.items.length,'待审批借用']); links.push(['#/dean-lab-review','创建审批'],['#/dean-borrow-review','借用审批']); }
    if(Auth.hasRole('teacher')) links.push(['#/my-reservations','我的预约'],['#/borrow-apply','借用申请'],['#/lab-apply','创建申请']);
    if(Auth.hasRole('super_admin')) links.push(['#/users','账号授权'],['#/audit-logs','操作记录']);
    const n = await Api.get('/api/notifications');
    cards.push([n.items.filter(x=>!x.is_read).length,'未读消息']);
    stats = `<div class="stat-grid">${cards.map(([num,label])=>`<div class="stat"><strong>${num}</strong><span>${label}</span></div>`).join('')}</div>`;
  }catch(e){ stats = `<p class="error">${Utils.esc(e.message)}</p>`; }
  el.innerHTML = `<div class="card"><h2>${I18N.t('dashboard')}</h2>
    <p>欢迎，${Utils.esc(u.displayName)}（${Utils.esc(UI.roleNames(u.roles))}）</p>
    ${(u.roles||[]).map(r=>`<p class="hint"><strong>${Utils.esc(UI.roleName(r))}</strong>：${Utils.esc(ROLE_DESC[r]||'')}</p>`).join('')}
    ${u.adminLabIds && u.adminLabIds.length?`<p class="hint">你负责的实验室 ID：${u.adminLabIds.join('、')}</p>`:''}
    ${stats}
    <div class="actions">${links.map(([h,t],i)=>`<a href="${h}"><button class="${i?'secondary':''}" type="button">${t}</button></a>`).join('')}</div>
  </div>`;
};
