// 实验室列表+详情+时段：筛选条件真实传后端；时段状态文字+颜色双标识
Views.labs = async function(el){
  el.innerHTML=`<div class="card"><h2>${I18N.t('labs')}</h2><form id="f"><div class="row">
  <div><label for="qname">名称</label><input id="qname"></div>
  <div><label for="qtype">属性</label><select id="qtype"><option value="">全部</option><option>教学实验室</option><option>科研实验室</option></select></div>
  <div><label for="qloc">位置</label><input id="qloc"></div>
  <div><label for="qpeople">所需人数</label><input id="qpeople" type="number" min="1"></div></div>
  <div><label for="qsort">排序</label><select id="qsort"><option value="id">按实验室ID</option><option value="capacityDesc">容量从大到小</option><option value="capacityAsc">容量从小到大</option></select></div></div>
  <div class="actions"><button type="submit">${I18N.t('search')}</button><button type="button" class="secondary" id="resetSearch">重置筛选</button></div></form>
  <p class="hint" id="labCount"></p><div id="list">${UI.loading()}</div></div>`;
  async function load(){
    const qs=new URLSearchParams(); const v=id=>document.getElementById(id).value.trim();
    if(v('qname'))qs.set('name',v('qname')); if(v('qtype'))qs.set('type',v('qtype')); if(v('qloc'))qs.set('location',v('qloc')); if(v('qpeople'))qs.set('people',v('qpeople'));
    try{ const d=await Api.get('/api/labs?'+qs.toString());
      const sort=document.getElementById('qsort').value;
      const items=[...d.items].sort((a,b)=>sort==='capacityDesc'?b.capacity-a.capacity:sort==='capacityAsc'?a.capacity-b.capacity:a.id-b.id);
      document.getElementById('labCount').textContent=`共找到 ${items.length} 个实验室`;
      document.getElementById('list').innerHTML = items.length? `<table><thead><tr><th>实验室ID</th><th>名称</th><th>属性</th><th>位置</th><th>容量</th><th>状态</th><th>操作</th></tr></thead><tbody>${items.map(l=>`<tr><td>#${l.id}</td><td>${Utils.esc(l.name)}</td><td>${Utils.esc(l.type)}</td><td>${Utils.esc(l.location)}</td><td>${l.capacity}人</td><td>${l.published?'已发布':'未发布'}</td><td><div class="actions"><a href="#/labs/${l.id}">详情/时段</a>${l.published&&Auth.hasRole('teacher')?`<a href="#/reserve?labId=${l.id}">预约</a>`:''}</div></td></tr>`).join('')}</tbody></table>` : UI.empty();
    }catch(e){ document.getElementById('list').innerHTML=`<p class="error">${Utils.esc(e.message)}</p>`; }
  }
  document.getElementById('f').addEventListener('submit',e=>{e.preventDefault();load();});
  let timer; ['qname','qloc','qpeople'].forEach(id=>document.getElementById(id).addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(load,350);}));
  ['qtype','qsort'].forEach(id=>document.getElementById(id).addEventListener('change',load));
  document.getElementById('resetSearch').addEventListener('click',()=>{['qname','qloc','qpeople'].forEach(id=>document.getElementById(id).value='');document.getElementById('qtype').value='';document.getElementById('qsort').value='id';load();});
  load();
};
Views.labDetail = async function(el, id){
  el.innerHTML=UI.loading();
  try{
    const lab=await Api.get('/api/labs/'+id); const date=Utils.nextWeekday();
    const slots=await Api.get(`/api/labs/${id}/slots?date=${date}`);
    el.innerHTML=`<div class="card"><h2>#${lab.id} ${Utils.esc(lab.name)}</h2><p>${Utils.esc(lab.type)} · ${Utils.esc(lab.location)} · 容量 ${lab.capacity}人</p><p>${Utils.esc(lab.purpose||'')}</p><p>${Utils.esc(lab.instructions||'')}</p>
    <div class="toolbar"><div><label for="slotDate">日期</label><input id="slotDate" type="date" value="${date}"></div>
    <div class="actions"><button id="prevDay" type="button" class="secondary">前一天</button><button id="reloadSlots" type="button">查看时段</button><button id="nextDay" type="button" class="secondary">后一天</button></div></div>
    <div id="slotBox" style="margin-top:12px"></div></div>`;
    function renderSlots(d){ document.getElementById('slotBox').innerHTML=`<div class="slot-grid">${d.slots.map(s=>`<div class="slot ${s.status}"><div>${s.start}-${s.end}</div>${Utils.badge(s.status)}${s.pendingCount!==undefined?`<div>待审 ${s.pendingCount}</div>`:''}${s.status==='可申请'&&Auth.hasRole('teacher')?`<div><a href="#/reserve?labId=${id}&date=${d.date}&start=${s.start}&end=${s.end}">预约</a></div>`:''}</div>`).join('')}</div>`; }
    renderSlots(slots);
    async function reload(){ const d2=await Api.get(`/api/labs/${id}/slots?date=${document.getElementById('slotDate').value}`); renderSlots(d2); }
    document.getElementById('reloadSlots').addEventListener('click', reload);
    document.getElementById('slotDate').addEventListener('change', reload);
    const shiftDay=n=>{ const inp=document.getElementById('slotDate'); const dt=new Date(inp.value+'T12:00:00'); dt.setDate(dt.getDate()+n); inp.value=dt.toISOString().slice(0,10); reload(); };
    document.getElementById('prevDay').addEventListener('click',()=>shiftDay(-1));
    document.getElementById('nextDay').addEventListener('click',()=>shiftDay(1));
  }catch(e){ el.innerHTML=`<div class="card"><p class="error">${Utils.esc(e.message)}</p></div>`; }
};
