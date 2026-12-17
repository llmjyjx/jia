import { api } from '../data.js';
import { avatarHTML, escapeHtml, toast, confirmBox } from '../utils.js';

export async function renderAdmins(mount, ctx) {
  const { data: users } = await api.profiles.listAll();
  const list = users || [];
  const admins = list.filter(u => u.role === 'admin');
  const members = list.filter(u => u.role !== 'admin');

  mount.innerHTML = `
    <div class="topbar">
      <div><h1>管理员 🛡️</h1><div class="desc">管理员可以管理成员、项目与分配关系</div></div>
    </div>
    <div class="stat-grid">
      <div class="card stat-box"><div class="stat-ico">🛡️</div><div><div class="num">${admins.length}</div><div class="cap">当前管理员</div></div></div>
      <div class="card stat-box"><div class="stat-ico">👥</div><div><div class="num">${members.length}</div><div class="cap">普通成员</div></div></div>
      <div class="card stat-box"><div class="stat-ico">🌿</div><div><div class="num">${list.length}</div><div class="cap">全部成员</div></div></div>
    </div>
    <div class="card panel">
      <div class="section-title"><h2>已经是管理员</h2><span class="hint">至少保留一位管理员</span></div>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>成员</th><th>邮箱</th><th>角色</th><th style="text-align:right">操作</th></tr></thead>
        <tbody>${admins.map(u => `
          <tr>
            <td><div class="user-cell">${avatarHTML(u, 36)}<div><div class="nm">${escapeHtml(u.display_name)}</div></div></div></td>
            <td class="muted">${escapeHtml(u.email || '')}</td>
            <td><span class="tag tag-admin">管理员</span></td>
            <td><div class="row-actions"><button class="btn btn-ghost btn-sm" data-demote="${u.id}">取消管理员</button></div></td>
          </tr>`).join('') || '<tr><td colspan="4" class="muted" style="text-align:center;padding:30px">暂无管理员</td></tr>'}</tbody>
      </table></div>
    </div>
    <div class="card panel">
      <div class="section-title"><h2>普通成员</h2><span class="hint">点一下即可授予管理权限</span></div>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>成员</th><th>邮箱</th><th>角色</th><th style="text-align:right">操作</th></tr></thead>
        <tbody>${members.map(u => `
          <tr>
            <td><div class="user-cell">${avatarHTML(u, 36)}<div><div class="nm">${escapeHtml(u.display_name)}</div></div></div></td>
            <td class="muted">${escapeHtml(u.email || '')}</td>
            <td><span class="tag tag-user">成员</span></td>
            <td><div class="row-actions"><button class="btn btn-outline btn-sm" data-promote="${u.id}">设为管理员</button></div></td>
          </tr>`).join('') || '<tr><td colspan="4" class="muted" style="text-align:center;padding:30px">没有其他成员</td></tr>'}</tbody>
      </table></div>
    </div>`;

  async function setRole(id, role) {
    if (role === 'user' && id === ctx.me.id) return toast('不能取消自己的管理员身份', 'warn');
    if (role === 'user' && admins.length <= 1 && !await confirmBox('确定取消吗？', '这是最后一位管理员，取消后将无人能管理后台。', '仍然取消')) return;
    const { error } = await api.profiles.update(id, { role }, ctx.me.id);
    if (error) return toast(error.message, 'err');
    toast(role === 'admin' ? '已授予管理员权限 🛡️' : '已取消管理员权限');
    renderAdmins(mount, ctx);
  }

  mount.querySelectorAll('[data-promote]').forEach(b => b.onclick = () => setRole(b.dataset.promote, 'admin'));
  mount.querySelectorAll('[data-demote]').forEach(b => b.onclick = () => setRole(b.dataset.demote, 'user'));
}
