// 操作记录：搜索/按动作筛选，超管看全院、二级管理员看负责范围
Views.auditLogs = async function(el){
  el.innerHTML = UI.loading();
  try{
    const d = await Api.get('/api/audit-logs');
    const actions = [...new Set(d.items.map(a=>a.action))].sort();
    el.innerHTML = `<div class="card"><h2>操作记录</h2>
      <div class="toolbar">
        <div><label for="auditSearch">搜索</label><input id="auditSearch" placeholder="动作、对象或详情"></div>
        <div><label for="auditAction">动作类型</label><select id="auditAction"><option value="">全部动作</option>${actions.map(a=>`<option>${Utils.esc(a)}</option>`).join('')}</select></div>
      </div>
      <p class="hint" id="auditCount"></p><div id="auditList"></div></div>`;
    function render(){
      const q=document.getElementById('auditSearch').value.trim();
      const act=document.getElementById('auditAction').value;
      const items=d.items.filter(a=>(!act||a.action===act)&&(!q||a.action.includes(q)||(a.target_type||'').includes(q)||(a.detail||'').includes(q)));
      document.getElementById('auditCount').textContent=`共 ${items.length} 条记录`;
      document.getElementById('auditList').innerHTML = items.length ? `<table><thead><tr><th>时间</th><th>动作</th><th>对象</th><th>实验室ID</th><th>详情</th></tr></thead><tbody>
        ${items.map(a=>`<tr><td>${Utils.fmtDT(a.created_at)}</td><td>${Utils.esc(a.action)}</td><td>${Utils.esc(a.target_type)}#${a.target_id||''}</td><td>${a.lab_id||'-'}</td><td>${Utils.esc(a.detail||'')}</td></tr>`).join('')}
        </tbody></table>` : UI.empty('没有符合条件的记录');
    }
    document.getElementById('auditSearch').addEventListener('input',render);
    document.getElementById('auditAction').addEventListener('change',render);
    render();
  }catch(e){ el.innerHTML=`<p class="error">${Utils.esc(e.message)}</p>`; }
};
