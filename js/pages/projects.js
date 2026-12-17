import { api } from '../data.js';
import { escapeHtml, toast, openModal, confirmBox, avatarHTML } from '../utils.js';

const COLORS = ['#7fa98c', '#6fa3b8', '#c79a6b', '#9c8cc0', '#d08c8c', '#8aa07a', '#c9a05b', '#7e9bb5'];
const EMOJIS = ['🌱', '💧', '📖', '🧘', '✍️', '🌙', '🏃', '🎧', '🥗', '☀️', '🪴', '🎯', '🧹', '💌', '🛁', '🍵'];

export async function renderProjects(mount, ctx) {
  const [{ data: projects }, { data: users }, { data: assignments }] = await Promise.all([
    api.projects.listAll(), api.profiles.listAll(), api.assignments.listAll(),
  ]);
  let list = projects || [];

  mount.innerHTML = `
    <div class="topbar">
      <div><h1>打卡项目 🎯</h1><div class="desc">定义小目标，再轻轻分配给需要的人</div></div>
      <div class="topbar-actions"><button class="btn btn-primary" id="add-project">＋ 新项目</button></div>
    </div>
    <div id="project-zone"></div>`;

  function countFor(pid) { return (assignments || []).filter(a => a.project_id === pid).length; }

  function paint() {
    document.getElementById('project-zone').innerHTML = list.length ? `
      <div class="admin-project-grid">${list.map(p => `
        <div class="card proj-admin-card" style="--pc:${p.color || '#7fa98c'}">
          <div class="pa-top">
            <div class="pc-emoji" style="background:${p.color || '#7fa98c'}22">${escapeHtml(p.emoji || '🌱')}</div>
            <div><h3>${escapeHtml(p.name)} ${p.archived ? '<span class="tag tag-user">已归档</span>' : ''}</h3>
              <div class="muted" style="font-size:11px">${countFor(p.id)} 位成员参与</div></div>
          </div>
          <div class="pa-desc">${escapeHtml(p.description || '还没有描述')}</div>
          <div class="pa-foot">
            <div class="du-chips">${(assignments || []).filter(a => a.project_id === p.id).slice(0, 4).map(a => {
              const u = (users || []).find(x => x.id === a.user_id);
              return u ? avatarHTML(u, 24) : '';
            }).join('')}</div>
            <div class="row-actions">
              <button class="btn btn-ghost btn-sm" data-edit="${p.id}">编辑</button>
              <button class="btn btn-warn btn-sm" data-del="${p.id}">删除</button>
            </div>
          </div>
        </div>`).join('')}</div>` : `<div class="card"><div class="empty"><div class="empty-emoji">🎯</div><h3>还没有项目</h3><p class="muted">点右上角新建一个吧</p></div></div>`;

    document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openEditor(list.find(p => p.id === b.dataset.edit)));
    document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const p = list.find(x => x.id === b.dataset.del);
      if (!await confirmBox('删除这个项目？', `「${p.name}」以及相关的分配与打卡记录都会一起消失。`, '确定删除')) return;
      const { error } = await api.projects.remove(p.id, ctx.me.id);
      if (error) return toast(error.message, 'err');
      list = list.filter(x => x.id !== p.id);
      paint(); toast('项目已删除');
    });
  }

  function openEditor(project) {
    const editing = !!project;
    const p = project || { name: '', description: '', emoji: '🌱', color: COLORS[0], archived: false };
    let emoji = p.emoji, color = p.color;
    const { root, close } = openModal(editing ? '编辑项目' : '新项目', `
      <div class="field"><label>项目名称</label><input class="input" id="p-name" value="${escapeHtml(p.name)}" placeholder="例如：喝够 8 杯水" /></div>
      <div class="field"><label>温柔的提示语</label><input class="input" id="p-desc" value="${escapeHtml(p.description || '')}" placeholder="例如：慢慢喝，身体会记得" /></div>
      <div class="field"><label>选个小图标</label>
        <div id="emoji-pick" class="du-chips">${EMOJIS.map(e => `<button type="button" class="emoji-opt btn btn-outline btn-sm" style="font-size:17px;padding:5px 9px ${e === emoji ? ';border-color:var(--green);background:var(--green-wash)' : ''}">${e}</button>`).join('')}</div>
      </div>
      <div class="field"><label>主题色</label><div class="color-dots" id="color-pick">
        ${COLORS.map(c => `<button type="button" class="color-dot ${c === color ? 'active' : ''}" style="background:${c}" data-color="${c}"></button>`).join('')}
      </div></div>
      <label style="font-size:13px;display:flex;gap:8px;align-items:center;color:var(--ink-soft)">
        <input type="checkbox" id="p-archived" ${p.archived ? 'checked' : ''} /> 归档（不再出现在打卡页，记录保留）
      </label>
      <div class="form-error" id="p-error"></div>
    `, { footer: `<div class="dialog-actions"><button class="btn btn-ghost" data-cancel>取消</button><button class="btn btn-primary" data-save>${editing ? '保存修改' : '创建项目'}</button></div>` });

    root.querySelectorAll('.emoji-opt').forEach(b => b.onclick = () => {
      emoji = b.textContent.trim();
      root.querySelectorAll('.emoji-opt').forEach(x => x.style.cssText = 'font-size:17px;padding:5px 9px');
      b.style.cssText = 'font-size:17px;padding:5px 9px;border-color:var(--green);background:var(--green-wash)';
    });
    root.querySelectorAll('.color-dot').forEach(b => b.onclick = () => {
      color = b.dataset.color;
      root.querySelectorAll('.color-dot').forEach(x => x.classList.toggle('active', x === b));
    });
    root.querySelector('[data-cancel]').onclick = close;
    root.querySelector('[data-save]').onclick = async () => {
      const name = root.querySelector('#p-name').value.trim();
      if (!name) return root.querySelector('#p-error').textContent = '给项目起个名字吧';
      const payload = {
        name, emoji, color,
        description: root.querySelector('#p-desc').value.trim(),
        archived: root.querySelector('#p-archived').checked,
      };
      const res = editing ? await api.projects.update(p.id, payload, ctx.me.id) : await api.projects.create(payload, ctx.me.id);
      if (res.error) return root.querySelector('#p-error').textContent = res.error.message;
      if (editing) list = list.map(x => x.id === p.id ? res.data : x);
      else list.push(res.data);
      close(); paint(); toast(editing ? '已保存' : '项目创建成功 🌱');
    };
  }

  document.getElementById('add-project').onclick = () => openEditor(null);
  paint();
}
