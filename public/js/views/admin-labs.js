// 管理员档案维护：编辑档案、发布/下架、开放规则/日期例外/占用 的增删查、临时关闭预览确认
Views.adminLabs = async function(el){
  el.innerHTML = UI.loading();
  const WEEK = ['周日','周一','周二','周三','周四','周五','周六'];
  try{
    const d = await Api.get('/api/labs');
    const myLabIds = Auth.user().adminLabIds || [];
    const labs = d.items.filter(l=>myLabIds.includes(l.id));
    if(!labs.length){ el.innerHTML = `<div class="card"><h2>档案维护与开放配置</h2>${UI.empty('你还没有负责的实验室，请联系超级管理员在「账号授权」里分配')}</div>`; return; }
    const details = {};
    for(const l of labs){
      const [rules, exceptions, occupancies] = await Promise.all([
        Api.get(`/api/labs/${l.id}/open-rules`), Api.get(`/api/labs/${l.id}/exceptions`), Api.get(`/api/labs/${l.id}/occupancies`)]);
      details[l.id] = {rules:rules.items, exceptions:exceptions.items, occupancies:occupancies.items.filter(o=>o.active)};
    }
    el.innerHTML = `<div class="card"><h2>档案维护与开放配置</h2>
    <p class="hint">这里只显示你负责的实验室（共 ${labs.length} 个）。点开每个实验室可以编辑档案、增删开放规则、日期例外和占用。</p>
    ${labs.map(l=>{ const det=details[l.id]; return `
    <details ${labs.length===1?'open':''}><summary>#${l.id} ${Utils.esc(l.name)} · ${Utils.esc(l.location)} · ${l.published?'已发布':'未发布'}</summary>
      <div class="actions">
        <button data-pub="${l.id}">发布</button>
        <button class="secondary" data-off="${l.id}">下架</button>
        <a href="#/labs/${l.id}"><button class="secondary" type="button">查看详情/时段</button></a>
      </div>
      <form data-edit-lab="${l.id}"><h3>编辑档案</h3><div class="row">
        <div><label>实验室名称</label><input name="name" value="${Utils.esc(l.name)}" required></div>
        <div><label>属性</label><select name="type"><option ${l.type==='教学实验室'?'selected':''}>教学实验室</option><option ${l.type==='科研实验室'?'selected':''}>科研实验室</option></select></div>
        <div><label>位置</label><input name="location" value="${Utils.esc(l.location)}" required></div>
        <div><label>容量（人）</label><input name="capacity" type="number" min="1" value="${l.capacity}" required></div>
      </div>
      <label>用途说明</label><textarea name="purpose">${Utils.esc(l.purpose||'')}</textarea>
      <label>使用须知</label><textarea name="instructions">${Utils.esc(l.instructions||'')}</textarea>
      <div class="actions"><button type="submit">保存档案</button></div></form>

      <h3>开放规则（${det.rules.length} 条）</h3>
      ${det.rules.length?det.rules.map(r=>`<div class="list-line"><span>${WEEK[r.weekday]} ${Utils.esc(r.start_time)}–${Utils.esc(r.end_time)}</span><button class="danger" data-del-rule="${l.id}" data-rule="${r.id}">删除</button></div>`).join(''):UI.empty('还没有开放规则，发布前必须先添加')}
      <form data-rule="${l.id}"><div class="row">
        <div><label>星期</label><select name="weekday">${WEEK.map((w,i)=>`<option value="${i}"${i===1?' selected':''}>${w}</option>`).join('')}</select></div>
        <div><label>开始</label><input name="startTime" type="time" value="08:00"></div>
        <div><label>结束</label><input name="endTime" type="time" value="22:00"></div>
      </div><div class="actions"><button type="submit">添加开放规则</button></div></form>

      <h3>日期例外（${det.exceptions.length} 条）</h3>
      ${det.exceptions.length?det.exceptions.map(x=>`<div class="list-line"><span>${Utils.esc(x.date)} ${x.closed&&!x.start_time?'整日关闭':`${Utils.esc(x.start_time||'')}–${Utils.esc(x.end_time||'')}`} ${Utils.esc(x.reason||'')}</span><button class="danger" data-del-exception="${l.id}" data-exception="${x.id}">删除</button></div>`).join(''):UI.empty('暂无日期例外')}
      <form data-exception="${l.id}"><div class="row">
        <div><label>日期</label><input name="date" type="date" required></div>
        <div><label>类型</label><select name="closed"><option value="1">整日关闭</option><option value="0">调整开放时间</option></select></div>
        <div><label>开始（调整时填）</label><input name="startTime" type="time"></div>
        <div><label>结束（调整时填）</label><input name="endTime" type="time"></div>
        <div><label>原因</label><input name="reason"></div>
      </div><div class="actions"><button type="submit">添加日期例外</button></div></form>

      <h3>教学/维护/关闭占用（${det.occupancies.length} 条）</h3>
      ${det.occupancies.length?det.occupancies.map(o=>`<div class="list-line"><span>${{teaching:'教学占用',maintenance:'计划维护',closure:'临时关闭'}[o.kind]||Utils.esc(o.kind)} ${Utils.fmtDT(o.start_at)} ~ ${Utils.fmtDT(o.end_at)} ${Utils.esc(o.reason||'')}</span><button class="danger" data-del-occ="${l.id}" data-occ="${o.id}">取消占用</button></div>`).join(''):UI.empty('暂无占用')}
      <form data-occ="${l.id}"><div class="row">
        <div><label>类型</label><select name="kind"><option value="teaching">教学占用</option><option value="maintenance">计划维护</option></select></div>
        <div><label>开始</label><input name="startAt" type="datetime-local" required></div>
        <div><label>结束</label><input name="endAt" type="datetime-local" required></div>
        <div><label>原因</label><input name="reason"></div>
      </div><div class="actions"><button type="submit">登记占用</button></div></form>

      <form data-closure="${l.id}"><h3>临时关闭</h3><div class="row">
        <div><label>关闭开始</label><input name="startAt" type="datetime-local" required></div>
        <div><label>关闭结束</label><input name="endAt" type="datetime-local" required></div>
        <div><label>原因</label><input name="reason" required></div>
      </div>
      <div class="actions"><button type="button" class="secondary" data-preview="${l.id}">预览影响</button><button type="submit" class="danger">确认关闭</button></div>
      <div id="prev-${l.id}" class="hint"></div></form>
    </details>`; }).join('')}
    </div>`;
    const refresh = msg => { UI.toast(msg); Views.adminLabs(el); };
    el.querySelectorAll('[data-pub]').forEach(b=>b.addEventListener('click',async()=>{ try{ await Api.post(`/api/labs/${b.dataset.pub}/publish`); refresh('已发布'); }catch(e){ UI.toast(e.message); } }));
    el.querySelectorAll('[data-off]').forEach(b=>b.addEventListener('click',async()=>{ if(!UI.confirm('确定下架这个实验室吗？下架后教师将看不到它。')) return; try{ await Api.post(`/api/labs/${b.dataset.off}/offline`); refresh('已下架'); }catch(e){ UI.toast(e.message); } }));
    el.querySelectorAll('form[data-edit-lab]').forEach(f=>f.addEventListener('submit',async e=>{ e.preventDefault(); const fd=new FormData(f);
      try{ await Api.put(`/api/labs/${f.dataset.editLab}`,{name:fd.get('name'),type:fd.get('type'),location:fd.get('location'),capacity:Number(fd.get('capacity')),purpose:fd.get('purpose'),instructions:fd.get('instructions')}); refresh('档案已保存'); }catch(err){ UI.toast(err.message); } }));
    el.querySelectorAll('form[data-rule]').forEach(f=>f.addEventListener('submit',async e=>{ e.preventDefault(); const fd=new FormData(f);
      try{ await Api.post(`/api/labs/${f.dataset.rule}/open-rules`,{weekday:Number(fd.get('weekday')),startTime:fd.get('startTime'),endTime:fd.get('endTime')}); refresh('规则已添加'); }catch(err){ UI.toast(err.message); } }));
    el.querySelectorAll('[data-del-rule]').forEach(b=>b.addEventListener('click',async()=>{ if(!UI.confirm('确定删除这条开放规则吗？')) return;
      try{ await Api.del(`/api/labs/${b.dataset.delRule}/open-rules/${b.dataset.rule}`); refresh('规则已删除'); }catch(e){ UI.toast(e.message); } }));
    el.querySelectorAll('form[data-exception]').forEach(f=>f.addEventListener('submit',async e=>{ e.preventDefault(); const fd=new FormData(f);
      const closed = fd.get('closed')==='1';
      try{ await Api.post(`/api/labs/${f.dataset.exception}/exceptions`,{date:fd.get('date'),closed,startTime:closed?null:(fd.get('startTime')||null),endTime:closed?null:(fd.get('endTime')||null),reason:fd.get('reason')}); refresh('日期例外已添加'); }catch(err){ UI.toast(err.message); } }));
    el.querySelectorAll('[data-del-exception]').forEach(b=>b.addEventListener('click',async()=>{ if(!UI.confirm('确定删除这条日期例外吗？')) return;
      try{ await Api.del(`/api/labs/${b.dataset.delException}/exceptions/${b.dataset.exception}`); refresh('日期例外已删除'); }catch(e){ UI.toast(e.message); } }));
    el.querySelectorAll('form[data-occ]').forEach(f=>f.addEventListener('submit',async e=>{ e.preventDefault(); const fd=new FormData(f);
      try{ await Api.post(`/api/labs/${f.dataset.occ}/occupancies`,{kind:fd.get('kind'),startAt:fd.get('startAt')+':00',endAt:fd.get('endAt')+':00',reason:fd.get('reason')}); refresh('占用已登记'); }catch(err){ UI.toast(err.message); } }));
    el.querySelectorAll('[data-del-occ]').forEach(b=>b.addEventListener('click',async()=>{ if(!UI.confirm('确定取消这条占用吗？')) return;
      try{ await Api.del(`/api/labs/${b.dataset.delOcc}/occupancies/${b.dataset.occ}`); refresh('占用已取消'); }catch(e){ UI.toast(e.message); } }));
    let hashes={};
    el.querySelectorAll('[data-preview]').forEach(b=>b.addEventListener('click',async()=>{ const f=b.closest('form'); const fd=new FormData(f);
      try{ const r=await Api.post(`/api/labs/${b.dataset.preview}/closure/preview`,{startAt:fd.get('startAt')+':00',endAt:fd.get('endAt')+':00'});
        hashes[b.dataset.preview]=r.previewHash;
        document.getElementById('prev-'+b.dataset.preview).textContent=`影响预约 ${r.affectedReservations.length} 条，排课 ${r.affectedOccupancies.length} 条。确认关闭后这些预约会被取消。`;
      }catch(e){ UI.toast(e.message); } }));
    el.querySelectorAll('form[data-closure]').forEach(f=>f.addEventListener('submit',async e=>{ e.preventDefault(); const fd=new FormData(f);
      if(!UI.confirm('确定临时关闭吗？受影响的预约会被取消。建议先点「预览影响」。')) return;
      try{ await Api.post(`/api/labs/${f.dataset.closure}/closure/confirm`,{startAt:fd.get('startAt')+':00',endAt:fd.get('endAt')+':00',reason:fd.get('reason'),previewHash:hashes[f.dataset.closure]}); refresh('已关闭'); }catch(err){ UI.toast(err.message); } }));
  }catch(e){ el.innerHTML=`<p class="error">${Utils.esc(e.message)}</p>`; }
};
