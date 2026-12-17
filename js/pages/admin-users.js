import { api } from '../data.js';
import { avatarHTML, escapeHtml, toast, openModal, qs } from '../utils.js';

function fmtLogin(ts) {
  if (!ts) return '<span class="muted">从未登录</span>';
  const d = new Date(ts);
  if (isNaN(d)) return '<span class="muted">—</span>';
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 管理端 · 用户列表：搜索姓名/账号、最近登录时间、设置密码、新增用户 */
export async function renderAdminUsers(mount, ctx) {
  let keyword = '';
  let users = [];

  mount.innerHTML = `
    <div class="topbar">
      <div><h1>用户列表 👥</h1><div class="desc">账号统一由这里分配 · 共 <span id="user-count">0</span> 人</div></div>
      <div class="topbar-actions"><button class="btn btn-primary" id="add-user">＋ 新增用户</button></div>
    </div>
    <div class="card panel">
      <div class="admin-search-row">
        <input class="input" id="user-search" placeholder="搜索姓名或账号…" style="max-width:320px" />
      </div>
      <div class="table-wrap" id="user-table"><div class="boot" style="min-height:120px">正在加载…</div></div>
    </div>`;

  async function load() {
    const { data, error } = await api.profiles.listWithLogin(keyword);
    if (error) return toast(error.message, 'err');
    users = data || [];
    mount.querySelector('#user-count').textContent = users.length;
    paint();
  }

  function paint() {
    const box = mount.querySelector('#user-table');
    box.innerHTML = `<table class="data">
      <thead><tr><th>姓名</th><th>账号</th><th>最近登录</th><th>积分</th><th>角色</th><th style="text-align:right">操作</th></tr></thead>
      <tbody>${users.map(u => `<tr>
        <td><div class="user-cell">${avatarHTML(u, 34)}<span class="nm">${escapeHtml(u.display_name || '成员')}</span></div></td>
        <td class="muted">${escapeHtml(u.email || u.account || '')}</td>
        <td>${fmtLogin(u.last_login)}</td>
        <td><span class="tag tag-project">✨ ${u.points ?? 0}</span></td>
        <td><span class="tag ${u.role === 'admin' ? 'tag-admin' : 'tag-user'}">${u.role === 'admin' ? '管理员' : '成员'}</span></td>
        <td><div class="row-actions">
          <button class="btn btn-outline btn-sm" data-pwd="${u.id}">设置密码</button>
          ${u.id !== ctx.me.id ? `<button class="btn btn-warn btn-sm" data-del="${u.id}">移除</button>` : ''}
        </div></td>
      </tr>`).join('') || '<tr><td colspan="6" class="muted" style="text-align:center;padding:30px">没有匹配的成员</td></tr>'}</tbody>
    </table>`;
    box.querySelectorAll('[data-pwd]').forEach(b => b.onclick = () => openPwd(users.find(u => u.id === b.dataset.pwd)));
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const u = users.find(x => x.id === b.dataset.del);
      if (!await confirmRemove(u)) return;
      const { error } = await api.profiles.remove(u.id, ctx.me.id);
      if (error) return toast(error.message, 'err');
      toast('用户已移除'); load();
    });
  }

  function confirmRemove(u) {
    return new Promise(resolve => {
      const { root, close } = openModal('移除用户', `<p class="muted">确定移除「${escapeHtml(u.display_name)}」？其打卡与积分记录会一并删除，无法恢复。</p>`, {
        footer: `<div class="dialog-actions"><button class="btn btn-ghost" data-cancel>取消</button><button class="btn btn-warn" data-ok>确定移除</button></div>`,
      });
      root.querySelector('[data-cancel]').onclick = () => { close(); resolve(false); };
      root.querySelector('[data-ok]').onclick = async () => { close(); resolve(true); };
    });
  }

  function openPwd(u) {
    const { root, close } = openModal(`设置密码 · ${u.display_name}`, `
      <div class="field"><label>新密码</label><input class="input" id="npwd" type="text" placeholder="至少 6 位" /></div>
      <div class="form-error" id="npwd-err"></div>
    `, { footer: `<div class="dialog-actions"><button class="btn btn-ghost" data-cancel>取消</button><button class="btn btn-primary" data-ok>保存密码</button></div>` });
    root.querySelector('[data-cancel]').onclick = close;
    root.querySelector('[data-ok]').onclick = async () => {
      const pass = root.querySelector('#npwd').value.trim();
      if (pass.length < 6) return root.querySelector('#npwd-err').textContent = '密码至少 6 位';
      const { error } = await api.profiles.setPassword(u.id, pass, u.email, ctx.me.id);
      if (error) return root.querySelector('#npwd-err').textContent = error.message;
      close(); toast('密码已更新');
    };
  }

  function openAdd() {
    const { root, close } = openModal('新增用户', `
      <div class="field"><label>姓名</label><input class="input" id="nu-name" placeholder="例如：小满" /></div>
      <div class="field"><label>账号</label><input class="input" id="nu-account" placeholder="admin 或 name@zen.app" /></div>
      <div class="field"><label>密码</label><input class="input" id="nu-pass" type="text" placeholder="至少 6 位" /></div>
      <div class="form-error" id="nu-err"></div>
    `, { footer: `<div class="dialog-actions"><button class="btn btn-ghost" data-cancel>取消</button><button class="btn btn-primary" data-ok>创建用户</button></div>` });
    root.querySelector('[data-cancel]').onclick = close;
    root.querySelector('[data-ok]').onclick = async () => {
      const errBox = root.querySelector('#nu-err');
      errBox.textContent = '';
      const name = root.querySelector('#nu-name').value.trim();
      let account = root.querySelector('#nu-account').value.trim();
      const pass = root.querySelector('#nu-pass').value.trim();
      if (!name) return errBox.textContent = '请填写姓名';
      if (!account) return errBox.textContent = '请填写账号';
      if (pass.length < 6) return errBox.textContent = '密码至少 6 位';
      if (!account.includes('@')) account += '@zen.app';
      const { error } = await api.profiles.create({ email: account, password: pass, display_name: name, avatar_url: '🌱', role: 'user' }, ctx.me.id);
      if (error) return errBox.textContent = error.message;
      close(); toast('用户已创建'); load();
    };
  }

  let timer;
  mount.querySelector('#user-search').oninput = e => {
    clearTimeout(timer);
    keyword = e.target.value;
    timer = setTimeout(load, 300);
  };
  mount.querySelector('#add-user').onclick = openAdd;
  await load();
}
