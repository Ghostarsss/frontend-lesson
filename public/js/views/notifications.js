// 站内消息：筛选/搜索、单条已读、删除、全部已读
Views.notifications = async function(el){
  el.innerHTML = UI.loading();
  try{
    const d = await Api.get('/api/notifications');
    el.innerHTML = `<div class="card"><h2>${I18N.t('notifications')}</h2>
      <div class="toolbar">
        <div><label for="notiSearch">搜索消息</label><input id="notiSearch" placeholder="标题或内容"></div>
        <div><label for="notiFilter">状态</label><select id="notiFilter"><option value="">全部</option><option value="unread">未读</option><option value="read">已读</option></select></div>
        <div class="actions"><button id="readAll" class="secondary">全部已读</button></div>
      </div>
      <p class="hint" id="notiCount"></p><div id="notiList"></div></div>`;
    function render(){
      const q=document.getElementById('notiSearch').value.trim();
      const f=document.getElementById('notiFilter').value;
      const items=d.items.filter(n=>(!q||n.title.includes(q)||n.body.includes(q))&&(!f||(f==='unread'?!n.is_read:!!n.is_read)));
      document.getElementById('notiCount').textContent=`共 ${items.length} 条，未读 ${d.items.filter(n=>!n.is_read).length} 条`;
      document.getElementById('notiList').innerHTML = items.length ? items.map(n=>`
        <div class="card ${n.is_read?'':'unread'}"><strong>${Utils.esc(n.title)}</strong> ${n.is_read?Utils.badge('已读'):Utils.badge('未读')}
        <p>${Utils.esc(n.body)}</p><small>${Utils.fmtDT(n.created_at)}</small>
        <div class="actions">
          ${n.ref_id?`<a href="#/reservations/${n.ref_id}"><button class="secondary" type="button">查看相关预约</button></a>`:''}
          ${n.is_read?'':`<button data-read="${n.id}">标为已读</button>`}
          <button class="danger" data-del-noti="${n.id}">删除</button>
        </div></div>`).join('') : UI.empty('没有符合条件的消息');
      el.querySelectorAll('[data-read]').forEach(b=>b.addEventListener('click',async()=>{ await Api.post(`/api/notifications/${b.dataset.read}/read`); Views.notifications(el); }));
      el.querySelectorAll('[data-del-noti]').forEach(b=>b.addEventListener('click',async()=>{ if(!UI.confirm('确定删除这条消息吗？')) return; await Api.del(`/api/notifications/${b.dataset.delNoti}`); UI.toast('消息已删除'); Views.notifications(el); }));
    }
    document.getElementById('notiSearch').addEventListener('input',render);
    document.getElementById('notiFilter').addEventListener('change',render);
    document.getElementById('readAll').addEventListener('click',async()=>{ await Api.post('/api/notifications/read-all'); UI.toast('已全部标为已读'); Views.notifications(el); });
    render();
  }catch(e){ el.innerHTML=`<p class="error">${Utils.esc(e.message)}</p>`; }
};
