import { api } from '../data.js';
import { avatarHTML, escapeHtml, toast, openModal, confirmBox, qs, qsa } from '../utils.js';

const AVATAR_EMOJIS = ['🌿', '🌼', '🐻', '☔', '🍀', '🐳', '🦊', '🌻', '🐼', '⭐', '🎈', '🧸'];

export async function renderUsers(mount, ctx) {
  let [{ data: users }, { data: projects }, { data: assignments }] = await Promise.all([
    api.profiles.listAll(), api.projects.listAll(), api.assignments.listAll(),
  ]);
  users = users || []; projects = (projects || []).filter(p => !p.archived); assignments = assignments || [];
  let bindMode = 'drag';

  mount.innerHTML = `
    <div class="topbar">
      <div><h1>成员管理 👥</h1><div class="desc">在这里照顾每一位同行的人</div></div>
      <div class="topbar-actions"><button class="btn btn-primary" id="add-user">＋ 新增成员</button></div>
    </div>
    <div class="card panel">
      <div class="section-title"><h2>全部成员</h2><span class="hint">共 ${users.length} 人 · 点击编辑可改姓名、头像与密码</span></div>
      <div class="table-wrap" id="user-table"></div>
    </div>
    <div class="card panel">
      <div class="section-title">
        <h2>项目与成员绑定</h2>
        <span class="hint">多对多 · 一个项目可以给多个人，一个人也可以有多个项目</span>
      </div>
      <div class="bind-tabs">
        <button class="${bindMode === 'drag' ? 'active' : ''}" data-mode="drag">🖐 拖拽分配</button>
        <button class="${bindMode === 'check' ? 'active' : ''}" data-mode="check">☑️ 勾选分配</button>
      </div>
      <div id="bind-zone"></div>
    </div>`;

  // ---------- 成员表格 ----------
  function paintUsers() {
    const tableBox = qs('#user-table', mount);
    if (!tableBox) return;
    tableBox.innerHTML = `
      <table class="data">
        <thead><tr><th>成员</th><th>邮箱</th><th>角色</th><th>项目</th><th style="text-align:right">操作</th></tr></thead>
        <tbody>${users.map(u => {
          const count = assignments.filter(a => a.user_id === u.id).length;
          return `<tr>
            <td><div class="user-cell">${avatarHTML(u, 38)}<div class="nm">${escapeHtml(u.display_name)}</div></div></td>
            <td class="muted">${escapeHtml(u.email || '')}</td>
            <td><span class="tag ${u.role === 'admin' ? 'tag-admin' : 'tag-user'}">${u.role === 'admin' ? '管理员' : '成员'}</span></td>
            <td><span class="tag tag-project">${count} 项</span></td>
            <td><div class="row-actions">
              <button class="btn btn-ghost btn-sm" data-edit="${u.id}">编辑</button>
              <button class="btn btn-warn btn-sm" data-remove="${u.id}">移除</button>
            </div></td>
          </tr>`;
        }).join('')}</tbody>
      </table>`;
    qsa('[data-edit]', mount).forEach(b => b.onclick = () => openEditor(users.find(u => u.id === b.dataset.edit)));
    qsa('[data-remove]', mount).forEach(b => b.onclick = async () => {
      const u = users.find(x => x.id === b.dataset.remove);
      if (!await confirmBox('移除这位成员？', `「${u.display_name}」将失去登录与全部打卡记录。`, '确定移除')) return;
      const { error } = await api.profiles.remove(u.id, ctx.me.id);
      if (error) return toast(error.message, 'err');
      users = users.filter(x => x.id !== u.id);
      assignments = assignments.filter(a => a.user_id !== u.id);
      paintUsers(); paintBind(); toast('成员已移除');
    });
  }

  // ---------- 新增 / 编辑成员 ----------
  function openEditor(user) {
    const editing = !!user;
    const u = user || { display_name: '', email: '', avatar_url: '🌿', role: 'user' };
    let avatar = u.avatar_url || '🌿';
    const { root, close } = openModal(editing ? `编辑 · ${u.display_name}` : '新增成员', `
      ${editing ? '' : `
        <div class="form-row">
          <div class="field"><label>姓名</label><input class="input" id="u-name" value="${escapeHtml(u.display_name)}" placeholder="例如：小满" /></div>
          <div class="field"><label>邮箱</label><input class="input" id="u-email" type="email" value="${escapeHtml(u.email || '')}" placeholder="name@example.com" /></div>
        </div>
        <div class="field"><label>初始密码</label><input class="input" id="u-pass" type="text" placeholder="至少 6 位" /></div>
      `}
      ${editing ? `<div class="field"><label>姓名</label><input class="input" id="u-name" value="${escapeHtml(u.display_name)}" /></div>` : ''}
      <div class="field"><label>头像 · 选个表情</label>
        <div class="du-chips" id="avatar-pick">${AVATAR_EMOJIS.map(e => `<button type="button" class="btn btn-outline btn-sm av-opt" style="font-size:18px;padding:5px 9px ${e === avatar ? ';border-color:var(--green);background:var(--green-wash)' : ''}">${e}</button>`).join('')}</div>
      </div>
      <div class="field"><label>或者粘贴图片链接</label><input class="input" id="u-avatar-url" value="${/^https?:/.test(avatar) ? escapeHtml(avatar) : ''}" placeholder="https://..." /></div>
      <div class="field"><label>角色</label><select class="select" id="u-role">
        <option value="user" ${u.role !== 'admin' ? 'selected' : ''}>普通成员</option>
        <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>管理员</option>
      </select></div>
      ${editing ? `<div class="field"><label>修改密码（留空则不修改）</label><input class="input" id="u-pass" type="text" placeholder="新密码，至少 6 位" />
        ${api.isDemo ? '<div class="muted" style="font-size:11px">演示模式下密码不校验，随便填就好</div>' : ''}</div>` : ''}
      <div class="form-error" id="u-error"></div>
    `, { footer: `<div class="dialog-actions"><button class="btn btn-ghost" data-cancel>取消</button><button class="btn btn-primary" data-save>${editing ? '保存修改' : '创建成员'}</button></div>` });

    qsa('.av-opt', root).forEach(b => b.onclick = () => {
      avatar = b.textContent.trim();
      qsa('.av-opt', root).forEach(x => x.style.cssText = 'font-size:18px;padding:5px 9px');
      b.style.cssText = 'font-size:18px;padding:5px 9px;border-color:var(--green);background:var(--green-wash)';
      root.querySelector('#u-avatar-url').value = '';
    });

    root.querySelector('[data-cancel]').onclick = close;
    root.querySelector('[data-save]').onclick = async () => {
      const errBox = root.querySelector('#u-error');
      errBox.textContent = '';
      const name = root.querySelector('#u-name').value.trim();
      const role = root.querySelector('#u-role').value;
      const url = root.querySelector('#u-avatar-url').value.trim();
      if (url) avatar = url;
      if (!name) return errBox.textContent = '请填写姓名';

      if (!editing) {
        const email = root.querySelector('#u-email').value.trim();
        const pass = root.querySelector('#u-pass').value.trim();
        if (!email) return errBox.textContent = '请填写邮箱';
        if (pass.length < 6) return errBox.textContent = '密码至少 6 位';
        const res = await api.profiles.create({ email, password: pass, display_name: name, avatar_url: avatar, role }, ctx.me.id);
        if (res.error) return errBox.textContent = res.error.message;
        users.push(res.data);
        close(); paintUsers(); toast('新成员已经加入啦 🌿');
        return;
      }

      const patch = { display_name: name, avatar_url: avatar, role };
      const res = await api.profiles.update(u.id, patch, ctx.me.id);
      if (res.error) return errBox.textContent = res.error.message;
      const pass = root.querySelector('#u-pass').value.trim();
      if (pass) {
        const pr = await api.profiles.setPassword(u.id, pass, u.email, ctx.me.id);
        if (pr.error) return errBox.textContent = pr.error.message;
        if (pr.data === 'sent') toast('修改密码邮件已发送');
      }
      const idx = users.findIndex(x => x.id === u.id);
      users[idx] = { ...users[idx], ...patch };
      close(); paintUsers(); toast('资料已更新');
    };
  }

  // ---------- 绑定区 ----------
  function has(userId, pid) { return assignments.some(a => a.user_id === userId && a.project_id === pid); }

  function paintBind() {
    const zone = qs('#bind-zone', mount);
    if (!zone) return;
    qsa('.bind-tabs button', mount).forEach(b => b.classList.toggle('active', b.dataset.mode === bindMode));
    if (bindMode === 'drag') {
      zone.innerHTML = `
        <div class="bind-layout">
          <div class="card bind-pool" style="padding:18px">
            <h4>项目池</h4><p class="tip">按住拖到右边的成员身上</p>
            <div id="chip-pool">${projects.map(p => `
              <div class="drag-chip" draggable="true" data-pid="${p.id}" style="border-left:3px solid ${p.color || '#7fa98c'}">
                <span class="em">${escapeHtml(p.emoji || '🌱')}</span>${escapeHtml(p.name)}
              </div>`).join('') || '<p class="muted" style="font-size:12px">还没有项目</p>'}</div>
          </div>
          <div class="card bind-users" style="padding:18px">
            <h4>成员</h4><p class="tip">接住项目后会有轻轻的「吸收」动画</p>
            <div id="drop-users">${users.map(u => `
              <div class="drop-user" data-uid="${u.id}">
                ${avatarHTML(u, 34)}
                <div class="du-info"><div class="du-name">${escapeHtml(u.display_name)}</div>
                  <div class="du-count" data-count="${u.id}">${assignments.filter(a => a.user_id === u.id).length} 个项目</div></div>
                <div class="du-chips" data-chips="${u.id}">${projectChips(u.id)}</div>
              </div>`).join('')}</div>
          </div>
        </div>`;
      bindDragEvents();
    } else {
      zone.innerHTML = `
        <div class="card" style="padding:8px 14px 16px;overflow-x:auto">
          <p class="tip" style="margin:10px 2px 14px;font-size:12px;color:var(--muted)">勾选即分配，取消即移除 · 自动保存</p>
          <table class="matrix">
            <thead><tr><th>成员</th>${projects.map(p => `<th title="${escapeHtml(p.name)}">${escapeHtml(p.emoji || '🌱')}<br/><span style="font-size:10px">${escapeHtml(p.name)}</span></th>`).join('')}</tr></thead>
            <tbody>${users.map(u => `<tr>
              <td><div class="user-cell">${avatarHTML(u, 28)}<span style="font-weight:600">${escapeHtml(u.display_name)}</span></div></td>
              ${projects.map(p => `<td><input type="checkbox" data-matrix="${u.id}|${p.id}" ${has(u.id, p.id) ? 'checked' : ''} /></td>`).join('')}
            </tr>`).join('')}</tbody>
          </table>
        </div>`;
      qsa('[data-matrix]', zone).forEach(cb => cb.onchange = async () => {
        const [uid, pid] = cb.dataset.matrix.split('|');
        cb.disabled = true;
        const res = cb.checked ? await api.assignments.add(uid, pid, ctx.me.id) : await api.assignments.remove(uid, pid, ctx.me.id);
        cb.disabled = false;
        if (res.error) { cb.checked = !cb.checked; return toast(res.error.message, 'err'); }
        if (cb.checked) assignments.push({ user_id: uid, project_id: pid });
        else assignments = assignments.filter(a => !(a.user_id === uid && a.project_id === pid));
        toast(cb.checked ? '已分配' : '已取消分配');
      });
    }
  }

  function projectChips(userId) {
    return assignments.filter(a => a.user_id === userId).map(a => {
      const p = projects.find(x => x.id === a.project_id);
      if (!p) return '';
      return `<span class="mini-chip">${escapeHtml(p.emoji || '🌱')} ${escapeHtml(p.name)}
        <button data-unbind="${userId}|${p.id}" title="移除">×</button></span>`;
    }).join('');
  }

  function refreshUserChips(userId) {
    const chips = qs(`[data-chips="${userId}"]`, mount);
    if (chips) chips.innerHTML = projectChips(userId);
    const cnt = qs(`[data-count="${userId}"]`, mount);
    if (cnt) cnt.textContent = `${assignments.filter(a => a.user_id === userId).length} 个项目`;
  }

  function bindDragEvents() {
    let dragging = null;
    qsa('.drag-chip', mount).forEach(chip => {
      chip.ondragstart = e => {
        dragging = chip.dataset.pid;
        e.dataTransfer.setData('text/plain', dragging);
        e.dataTransfer.effectAllowed = 'copy';
        chip.classList.add('dragging');
      };
      chip.ondragend = () => { chip.classList.remove('dragging'); qsa('.drop-user', mount).forEach(x => x.classList.remove('drag-over')); };
    });
    qsa('.drop-user', mount).forEach(target => {
      target.ondragover = e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; target.classList.add('drag-over'); };
      target.ondragleave = () => target.classList.remove('drag-over');
      target.ondrop = async e => {
        e.preventDefault();
        target.classList.remove('drag-over');
        const pid = dragging || e.dataTransfer.getData('text/plain');
        const uid = target.dataset.uid;
        if (!pid || !uid || has(uid, pid)) { if (has(uid, pid)) toast('这位成员已经有这个项目啦', 'warn'); return; }
        const { error } = await api.assignments.add(uid, pid, ctx.me.id);
        if (error) return toast(error.message, 'err');
        assignments.push({ user_id: uid, project_id: pid });
        absorb(e.clientX, e.clientY, target.querySelector('.avatar'), projects.find(p => p.id === pid));
        refreshUserChips(uid);
        toast('分配成功 🌿');
      };
    });
    qsa('[data-unbind]', mount).forEach(b => b.onclick = async () => {
      const [uid, pid] = b.dataset.unbind.split('|');
      const { error } = await api.assignments.remove(uid, pid, ctx.me.id);
      if (error) return toast(error.message, 'err');
      assignments = assignments.filter(a => !(a.user_id === uid && a.project_id === pid));
      refreshUserChips(uid); toast('已取消分配');
    });
  }

  function absorb(x, y, avatarEl, project) {
    if (!avatarEl) return;
    const rect = avatarEl.getBoundingClientRect();
    const tx = rect.left + rect.width / 2, ty = rect.top + rect.height / 2;
    const ghost = document.createElement('div');
    ghost.className = 'absorb-ghost';
    ghost.textContent = `${project?.emoji || '🌱'} ${project?.name || ''}`;
    ghost.style.left = (x - 30) + 'px'; ghost.style.top = (y - 16) + 'px';
    document.body.appendChild(ghost);
    const anim = ghost.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${(tx - x) * .6}px,${(ty - y) * .6 - 30}px) scale(1.1)`, opacity: .95, offset: .55 },
      { transform: `translate(${tx - x}px,${ty - y}px) scale(.15)`, opacity: 0 },
    ], { duration: 620, easing: 'cubic-bezier(.3,.05,.4,1)' });
    anim.onfinish = () => {
      ghost.remove();
      avatarEl.classList.add('pop');
      setTimeout(() => avatarEl.classList.remove('pop'), 600);
      for (let i = 0; i < 8; i++) {
        const s = document.createElement('span');
        s.className = 'sparkle'; s.textContent = '✦';
        s.style.left = tx + 'px'; s.style.top = ty + 'px';
        s.style.setProperty('--dx', ((Math.random() - .5) * 70) + 'px');
        s.style.setProperty('--dy', ((Math.random() - .5) * 70) + 'px');
        document.body.appendChild(s);
        setTimeout(() => s.remove(), 720);
      }
    };
  }

  qsa('.bind-tabs button', mount).forEach(b => b.onclick = () => { bindMode = b.dataset.mode; paintBind(); });
  qs('#add-user', mount).onclick = () => openEditor(null);
  paintUsers(); paintBind();
}
