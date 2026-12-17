import { api } from '../data.js';
import { escapeHtml, toast, openModal, confirmBox } from '../utils.js';

const COLORS = ['#7fa98c', '#6fa3b8', '#c79a6b', '#9c8cc0', '#d08c8c', '#8aa07a', '#c9a05b', '#7e9bb5'];
const EMOJIS = ['🌱', '💧', '📖', '🧘', '✍️', '🌙', '🏃', '🎧', '🥗', '☀️', '🪴', '🎯', '🧹', '💌', '🛁', '🍵'];

function fmtDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d)) return String(ts).slice(0, 10);
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;
}

/** 管理端 · 打卡项目：名称/单位/添加时间，最多 10 条，有人使用不可删 */
export async function renderAdminProjects(mount, ctx) {
  const [{ data: projects }, { data: assignments }] = await Promise.all([
    api.projects.listAll(), api.assignments.listAll(),
  ]);
  let list = projects || [];
  const activeCount = list.filter(p => !p.archived).length;

  mount.innerHTML = `
    <div class="topbar">
      <div><h1>打卡项目 🎯</h1><div class="desc">定义小目标与单位 · 最多 10 个（当前 ${activeCount} 个）</div></div>
      <div class="topbar-actions"><button class="btn btn-primary" id="add-project" ${activeCount >= 10 ? 'disabled title="已达上限"' : ''}>＋ 新项目</button></div>
    </div>
    <div class="card panel">
      <div class="table-wrap"><table class="data">
        <thead><tr><th>打卡名称</th><th>单位</th><th>添加时间</th><th>使用人数</th><th style="text-align:right">操作</th></tr></thead>
        <tbody id="proj-body"></tbody>
      </table></div>
    </div>`;

  function countFor(pid) { return (assignments || []).filter(a => a.project_id === pid).length; }

  function paint() {
    mount.querySelector('#proj-body').innerHTML = list.map(p => `<tr>
      <td><div class="user-cell"><span class="proj-emoji">${escapeHtml(p.emoji || '🌱')}</span><span class="nm">${escapeHtml(p.name)}</span>${p.archived ? '<span class="tag tag-user">已归档</span>' : ''}</div></td>
      <td>${escapeHtml(p.unit || '—')}</td>
      <td class="muted">${fmtDate(p.created_at)}</td>
      <td><span class="tag tag-project">${countFor(p.id)} 人</span></td>
      <td><div class="row-actions">
        <button class="btn btn-ghost btn-sm" data-edit="${p.id}">编辑</button>
        <button class="btn btn-warn btn-sm" data-del="${p.id}">删除</button>
      </div></td>
    </tr>`).join('') || '<tr><td colspan="5" class="muted" style="text-align:center;padding:30px">还没有打卡项目</td></tr>';

    mount.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openEditor(list.find(p => p.id === b.dataset.edit)));
    mount.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const p = list.find(x => x.id === b.dataset.del);
      const { data: used } = await api.projects.usage(p.id);
      if (used > 0) return toast('该项目已分配给成员，请先到「分配池」取消分配后再删除', 'err');
      if (!await confirmBox('删除项目？', `「${p.name}」将被删除。`, '确定删除')) return;
      const { error } = await api.projects.remove(p.id, ctx.me.id);
      if (error) return toast(error.message, 'err');
      list = list.filter(x => x.id !== p.id);
      paint(); toast('项目已删除');
    });
  }

  function openEditor(project) {
    const editing = !!project;
    const p = project || { name: '', unit: '', description: '', emoji: '🌱', color: COLORS[0], archived: false };
    let emoji = p.emoji, color = p.color;
    const { root, close } = openModal(editing ? '编辑项目' : '新项目', `
      <div class="field"><label>打卡名称</label><input class="input" id="p-name" value="${escapeHtml(p.name)}" placeholder="例如：喝够 8 杯水" /></div>
      <div class="field"><label>单位</label><input class="input" id="p-unit" value="${escapeHtml(p.unit || '')}" placeholder="例如：杯 / 分钟 / 页 / 件" />
        <div class="muted" style="font-size:11px;margin-top:4px">打卡数值的单位，会显示在打卡卡片和动态里</div></div>
      <div class="field"><label>温柔提示语（可选）</label><input class="input" id="p-desc" value="${escapeHtml(p.description || '')}" placeholder="例如：慢慢喝，身体会记得" /></div>
      <div class="field"><label>选个小图标</label><div class="du-chips">${EMOJIS.map(e => `<button type="button" class="emoji-opt btn btn-outline btn-sm" style="font-size:17px;padding:5px 9px ${e === emoji ? ';border-color:var(--green);background:var(--green-wash)' : ''}">${e}</button>`).join('')}</div></div>
      <div class="field"><label>主题色</label><div class="color-dots">${COLORS.map(c => `<button type="button" class="color-dot ${c === color ? 'active' : ''}" style="background:${c}" data-color="${c}"></button>`).join('')}</div></div>
      <label style="font-size:13px;display:flex;gap:8px;align-items:center;color:var(--ink-soft)"><input type="checkbox" id="p-archived" ${p.archived ? 'checked' : ''} /> 归档（不在打卡页显示，记录保留）</label>
      <div class="form-error" id="p-err"></div>
    `, { footer: `<div class="dialog-actions"><button class="btn btn-ghost" data-cancel>取消</button><button class="btn btn-primary" data-ok>${editing ? '保存' : '创建'}</button></div>`, wide: true });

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
    root.querySelector('[data-ok]').onclick = async () => {
      const errBox = root.querySelector('#p-err');
      errBox.textContent = '';
      const name = root.querySelector('#p-name').value.trim();
      if (!name) return errBox.textContent = '请填写打卡名称';
      const payload = {
        name, emoji, color,
        unit: root.querySelector('#p-unit').value.trim(),
        description: root.querySelector('#p-desc').value.trim(),
        archived: root.querySelector('#p-archived').checked,
      };
      const res = editing
        ? await api.projects.update(p.id, payload, ctx.me.id)
        : await api.projects.create(payload, ctx.me.id);
      if (res.error) return errBox.textContent = res.error.message;
      if (editing) list = list.map(x => x.id === p.id ? res.data : x);
      else list.push(res.data);
      close(); paint(); toast(editing ? '已保存' : '项目创建成功');
    };
  }

  mount.querySelector('#add-project').onclick = () => openEditor(null);
  paint();
}
