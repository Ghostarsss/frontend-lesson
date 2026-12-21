// 设备列表：搜索/筛选；二级管理员可新增、编辑、改状态、删除自己负责实验室的设备
Views.equipments = async function(el){
  el.innerHTML = UI.loading();
  try{
    const [d, labData] = await Promise.all([Api.get('/api/equipments'), Api.get('/api/labs')]);
    const labs = labData.items;
    const labName = id => { const l=labs.find(x=>x.id===Number(id)); return l?`#${l.id} ${l.name}`:`#${id}`; };
    const isAdmin = Auth.hasRole('lab_admin');
    const myLabIds = Auth.user().adminLabIds || [];
    const myLabs = labs.filter(l=>myLabIds.includes(l.id));
    el.innerHTML = `<div class="card"><h2>${I18N.t('equipments')}</h2>
      <div class="toolbar">
        <div><label for="eqSearch">搜索设备</label><input id="eqSearch" placeholder="名称或资产标识"></div>
        <div><label for="eqLab">实验室</label><select id="eqLab"><option value="">全部实验室</option>${UI.labOptions(labs)}</select></div>
        <div><label for="eqStatus">状态</label><select id="eqStatus"><option value="">全部状态</option><option>空闲</option><option>已预留</option><option>使用中</option><option>正常</option><option>损坏</option><option>维修中</option><option>停用</option></select></div>
        <div><label class="check"><input type="checkbox" id="eqBorrowable"> 只看可借</label></div>
      </div>
      <p class="hint" id="eqCount"></p><div id="eqList"></div></div>
    ${isAdmin && myLabs.length ? `<div class="card"><h2>新增设备</h2>
      <form id="newEqForm"><div class="row">
        <div><label for="neCode">资产标识</label><input id="neCode" required placeholder="如 EQ-009"></div>
        <div><label for="neName">设备名称</label><input id="neName" required></div>
        <div><label for="neLab">所属实验室</label><select id="neLab">${UI.labOptions(myLabs)}</select></div>
        <div><label for="neLocation">存放位置</label><input id="neLocation"></div>
      </div>
      <label class="check"><input type="checkbox" id="neBorrowable" checked> 可借用</label>
      <p class="error" id="neErr"></p>
      <div class="actions"><button type="submit">新增设备</button></div></form></div>` : ''}`;
    function render(){
      const q=document.getElementById('eqSearch').value.trim();
      const labId=document.getElementById('eqLab').value;
      const status=document.getElementById('eqStatus').value;
      const onlyBorrow=document.getElementById('eqBorrowable').checked;
      const items=d.items.filter(e=>(!q||e.name.includes(q)||e.asset_code.includes(q))&&(!labId||e.lab_id===Number(labId))&&(!status||e.occupancy_status===status||e.condition_status===status)&&(!onlyBorrow||e.canBorrow));
      document.getElementById('eqCount').textContent=`共 ${items.length} 台设备，其中可借 ${items.filter(e=>e.canBorrow).length} 台`;
      document.getElementById('eqList').innerHTML = items.length ? `<table><thead><tr><th>资产标识</th><th>名称</th><th>实验室</th><th>占用状态</th><th>设备状况</th><th>可借</th>${isAdmin?'<th>管理</th>':''}</tr></thead><tbody>
      ${items.map(e=>`<tr><td>${Utils.esc(e.asset_code)}</td><td>${Utils.esc(e.name)}${e.location?`<br><span class="hint">${Utils.esc(e.location)}</span>`:''}</td>
        <td>${Utils.esc(labName(e.lab_id))}</td><td>${Utils.badge(e.occupancy_status)}</td><td>${Utils.badge(e.condition_status)}</td><td>${e.canBorrow?'可借':'不可借'}</td>
        ${isAdmin?`<td>${myLabIds.includes(e.lab_id)?`<div class="actions">
          <button class="secondary" data-edit-eq="${e.id}">编辑</button>
          <button class="secondary" data-status-eq="${e.id}">改状况</button>
          <button class="danger" data-del-eq="${e.id}">删除</button></div>`:'<span class="hint">非负责范围</span>'}</td>`:''}</tr>`).join('')}
      </tbody></table>` : UI.empty('没有符合条件的设备');
      bind();
    }
    function bind(){
      el.querySelectorAll('[data-edit-eq]').forEach(b=>b.addEventListener('click', async()=>{
        const e=d.items.find(x=>x.id===Number(b.dataset.editEq));
        const name=window.prompt('设备名称', e.name); if(name===null||!name.trim()) return;
        const location=window.prompt('存放位置', e.location||''); if(location===null) return;
        try{ await Api.put(`/api/equipments/${e.id}`,{name:name.trim(),location}); UI.toast('设备已更新'); Views.equipments(el); }
        catch(err){ UI.toast(err.message); }
      }));
      el.querySelectorAll('[data-status-eq]').forEach(b=>b.addEventListener('click', async()=>{
        const e=d.items.find(x=>x.id===Number(b.dataset.statusEq));
        const condition=window.prompt('设备状况（正常/损坏/维修中/停用）', e.condition_status); if(condition===null) return;
        if(!['正常','损坏','维修中','停用'].includes(condition.trim())){ UI.toast('状况只能填：正常、损坏、维修中、停用'); return; }
        const reason=window.prompt('状态原因（可空）', e.status_reason||''); if(reason===null) return;
        try{ await Api.put(`/api/equipments/${e.id}/status`,{conditionStatus:condition.trim(),reason}); UI.toast('设备状况已更新'); Views.equipments(el); }
        catch(err){ UI.toast(err.message); }
      }));
      el.querySelectorAll('[data-del-eq]').forEach(b=>b.addEventListener('click', async()=>{
        const e=d.items.find(x=>x.id===Number(b.dataset.delEq));
        if(!UI.confirm(`确定删除设备「${e.asset_code} ${e.name}」吗？删除后不能恢复。`)) return;
        try{ await Api.del(`/api/equipments/${e.id}`); UI.toast('设备已删除'); Views.equipments(el); }
        catch(err){ UI.toast(err.message); }
      }));
    }
    ['eqSearch'].forEach(id=>document.getElementById(id).addEventListener('input',render));
    ['eqLab','eqStatus','eqBorrowable'].forEach(id=>document.getElementById(id).addEventListener('change',render));
    render();
    const form=document.getElementById('newEqForm');
    if(form) form.addEventListener('submit', async e=>{
      e.preventDefault();
      try{
        await Api.post('/api/equipments',{assetCode:document.getElementById('neCode').value.trim(),name:document.getElementById('neName').value.trim(),labId:Number(document.getElementById('neLab').value),location:document.getElementById('neLocation').value.trim(),borrowable:document.getElementById('neBorrowable').checked});
        UI.toast('设备已新增'); Views.equipments(el);
      }catch(err){ document.getElementById('neErr').textContent=err.message; }
    });
  }catch(e){ el.innerHTML=`<p class="error">${Utils.esc(e.message)}</p>`; }
};
