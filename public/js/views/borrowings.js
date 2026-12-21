// 借用申请/我的借用/院长审批/交付归还
Views.borrowApply = async function(el){
  el.innerHTML=UI.loading();
  try{
    const [d, labData]=await Promise.all([Api.get('/api/equipments'), Api.get('/api/labs')]);
    const labs=labData.items.filter(l=>l.published);
    const avail=d.items.filter(e=>e.canBorrow);
    el.innerHTML=`<div class="card"><h2>借用申请</h2><form id="f">
    <label for="labId">实验室</label><select id="labId" required>${UI.labOptions(labs)}</select>
    <label>设备（勾选同一实验室可借设备）</label><div id="eqBox"></div>
    <p class="hint" id="selectedCount"></p>
    <label for="purpose">用途</label><input id="purpose" required>
    <div class="row"><div><label for="pickup">预计领用</label><input id="pickup" type="datetime-local" required></div><div><label for="ret">应还</label><input id="ret" type="datetime-local" required></div></div>
    <p class="error" id="err"></p><div class="actions"><button type="submit">${I18N.t('submit')}</button></div></form></div>`;
    const labSel=document.getElementById('labId');
    function renderEq(){
      const items=avail.filter(e=>e.lab_id===Number(labSel.value));
      document.getElementById('eqBox').innerHTML=items.length?items.map(e=>`<label class="check"><input type="checkbox" value="${e.id}"> ${Utils.esc(e.asset_code)} ${Utils.esc(e.name)}</label>`).join(''):'<p class="hint">这个实验室暂无可借设备，换一个实验室试试</p>';
      document.getElementById('eqBox').querySelectorAll('input[type=checkbox]').forEach(c=>c.addEventListener('change',updateCount));
      updateCount();
    }
    function updateCount(){
      const n=document.querySelectorAll('#eqBox input[type=checkbox]:checked').length;
      document.getElementById('selectedCount').textContent=n?`已选 ${n} 台设备`:'还没有选择设备';
    }
    labSel.addEventListener('change',renderEq); renderEq();
    document.getElementById('f').addEventListener('submit', async e=>{ e.preventDefault();
      const ids=[...e.target.querySelectorAll('#eqBox input[type=checkbox]:checked')].map(c=>Number(c.value));
      if(!ids.length){ document.getElementById('err').textContent='请选择设备'; return; }
      const pickup=document.getElementById('pickup').value+':00', ret=document.getElementById('ret').value+':00';
      if(pickup>=ret){ document.getElementById('err').textContent='应还时间须晚于领用时间'; return; }
      try{ await Api.post('/api/borrowings',{labId:Number(labSel.value),equipmentIds:ids,purpose:document.getElementById('purpose').value,pickupAt:pickup,returnAt:ret}); UI.toast('已提交'); location.hash='#/my-borrowings'; }catch(err){ document.getElementById('err').textContent=err.message; }
    });
  }catch(e){ el.innerHTML=`<p class="error">${Utils.esc(e.message)}</p>`; }
};
function borrowingTable(items, actionsFn){ return items.length?`<table><thead><tr><th>编号</th><th>实验室</th><th>设备</th><th>状态</th><th>操作</th></tr></thead><tbody>${items.map(b=>`<tr><td>#${b.id}</td><td>${Utils.esc(b.labName)}</td><td>${b.items.map(i=>Utils.esc(i.asset_code)).join(',')}</td><td>${Utils.badge(b.status)}${b.overdue?' 逾期':''}</td><td>${actionsFn?actionsFn(b):''}</td></tr>`).join('')}</tbody></table>`:UI.empty(); }
Views.myBorrowings = async function(el){ el.innerHTML=UI.loading(); try{ const d=await Api.get('/api/borrowings/mine');
  const statuses=[...new Set(d.items.map(b=>b.status))];
  el.innerHTML=`<div class="card"><h2>我的借用</h2><div class="toolbar"><div><label for="borFilter">按状态筛选</label><select id="borFilter"><option value="">全部状态</option>${statuses.map(x=>`<option>${Utils.esc(x)}</option>`).join('')}</select></div></div><div id="borList"></div></div>`;
  function render(){ const f=document.getElementById('borFilter').value; const items=d.items.filter(b=>!f||b.status===f);
    document.getElementById('borList').innerHTML=borrowingTable(items,b=>['待院长审批','待交付'].includes(b.status)?`<button data-cancel="${b.id}">取消</button>`:'');
    el.querySelectorAll('[data-cancel]').forEach(btn=>btn.addEventListener('click',async()=>{ if(!UI.confirm('确定取消这笔借用申请吗？')) return; try{ await Api.post(`/api/borrowings/${btn.dataset.cancel}/cancel`,{}); UI.toast('已取消'); Views.myBorrowings(el);}catch(e){UI.toast(e.message);} })); }
  document.getElementById('borFilter').addEventListener('change',render); render();
 }catch(e){ el.innerHTML=`<p class="error">${Utils.esc(e.message)}</p>`; } };
Views.deanBorrowReview = async function(el){ el.innerHTML=UI.loading(); try{ const d=await Api.get('/api/borrowings/pending'); el.innerHTML=`<div class="card"><h2>院长借用审批</h2>${d.items.length?d.items.map(b=>`<div class="card">#${b.id} ${Utils.esc(b.borrowerName)} ${Utils.esc(b.labName)} 应还:${Utils.fmtDT(b.return_at)}<div class="row"><button data-a="approve" data-id="${b.id}">通过</button><input id="br-${b.id}" placeholder="驳回原因" aria-label="驳回原因"><button class="danger" data-a="reject" data-id="${b.id}">驳回</button></div></div>`).join(''):UI.empty()}</div>`; el.querySelectorAll('button[data-a]').forEach(btn=>btn.addEventListener('click',async()=>{ const body={decision:btn.dataset.a}; if(btn.dataset.a==='reject') body.reason=document.getElementById('br-'+btn.dataset.id).value; try{ await Api.post(`/api/borrowings/${btn.dataset.id}/review`,body); UI.toast('已处理'); Views.deanBorrowReview(el);}catch(e){UI.toast(e.message);} })); }catch(e){ el.innerHTML=`<p class="error">${Utils.esc(e.message)}</p>`; } };
Views.handover = async function(el){ el.innerHTML=UI.loading(); try{ const d=await Api.get('/api/borrowings'); el.innerHTML=`<div class="card"><h2>交付与归还验收</h2>${borrowingTable(d.items,b=> b.status==='待交付'?`<button data-deliver="${b.id}">交付</button>` : b.status==='借用中'?`<button data-return="${b.id}">归还验收</button> <button class="danger" data-return-dmg="${b.id}">损坏归还</button>`:'')}</div>`;
  el.querySelectorAll('[data-deliver]').forEach(btn=>btn.addEventListener('click',async()=>{ try{ await Api.post(`/api/borrowings/${btn.dataset.deliver}/deliver`,{handoverNote:'完好交付'}); Views.handover(el);}catch(e){UI.toast(e.message);} }));
  el.querySelectorAll('[data-return]').forEach(btn=>btn.addEventListener('click',async()=>{ try{ await Api.post(`/api/borrowings/${btn.dataset.return}/return`,{damaged:false,note:'正常归还'}); Views.handover(el);}catch(e){UI.toast(e.message);} }));
  el.querySelectorAll('[data-return-dmg]').forEach(btn=>btn.addEventListener('click',async()=>{ try{ await Api.post(`/api/borrowings/${btn.dataset.returnDmg}/return`,{damaged:true,note:'损坏'}); Views.handover(el);}catch(e){UI.toast(e.message);} }));
 }catch(e){ el.innerHTML=`<p class="error">${Utils.esc(e.message)}</p>`; } };
