import { api } from '../data.js';
import { avatarHTML, escapeHtml, toast } from '../utils.js';

/**
 * 管理端 · 打卡分配池
 * 左侧人员大气泡，右侧项目气泡；把项目气泡拖到人员大气泡上被「吸收」即绑定；
 * 点击人员气泡内的小项目气泡「戳破」即取消绑定。
 */
export async function renderAdminAssign(mount, ctx) {
  const [{ data: users }, { data: projects }, { data: assignments }] = await Promise.all([
    api.profiles.listAll(), api.projects.listAll(), api.assignments.listAll(),
  ]);
  let pairs = (assignments || []).slice();
  const activeProjects = (projects || []).filter(p => !p.archived);

  mount.innerHTML = `
    <div class="topbar">
      <div><h1>打卡分配池 🔗</h1><div class="desc">把右边的打卡气泡拖到左边的人身上完成绑定 · 点人身上的小气泡取消绑定</div></div>
    </div>
    <div class="assign-board">
      <div class="assign-col">
        <h3>👥 成员（${(users || []).length}）</h3>
        <p class="tip">把项目拖进来，会被轻轻「吸收」</p>
        <div class="assign-users" id="assign-users"></div>
      </div>
      <div class="assign-col assign-pool">
        <h3>🎯 打卡项目（${activeProjects.length}）</h3>
        <p class="tip">按住拖到左边的成员上</p>
        <div class="assign-projects" id="assign-projects"></div>
      </div>
    </div>`;

  const usersBox = mount.querySelector('#assign-users');
  const projBox = mount.querySelector('#assign-projects');

  function has(uid, pid) { return pairs.some(a => a.user_id === uid && a.project_id === pid); }

  function paint() {
    usersBox.innerHTML = (users || []).map(u => {
      const chips = pairs.filter(a => a.user_id === u.id).map(a => {
        const p = activeProjects.find(x => x.id === a.project_id);
        if (!p) return '';
        return `<button class="assign-chip" data-unbind="${u.id}|${p.id}" title="点一下取消分配">${escapeHtml(p.emoji || '🌱')} ${escapeHtml(p.name)} <span>×</span></button>`;
      }).join('');
      return `<div class="assign-user" data-uid="${u.id}">
        <div class="au-top">${avatarHTML(u, 44)}<div class="au-name">${escapeHtml(u.display_name || '成员')}</div></div>
        <div class="au-chips">${chips || '<span class="au-empty">拖个项目给我吧</span>'}</div>
      </div>`;
    }).join('');

    projBox.innerHTML = activeProjects.map(p => `
      <div class="assign-proj" draggable="true" data-pid="${p.id}" style="--pc:${p.color || '#7fa98c'}">
        <span class="ap-emoji">${escapeHtml(p.emoji || '🌱')}</span>
        <span>${escapeHtml(p.name)}</span>
        <small>${escapeHtml(p.unit || '')}</small>
      </div>`).join('') || '<p class="muted">还没有打卡项目</p>';

    bind();
  }

  function refreshUser(uid) {
    const el = usersBox.querySelector(`[data-uid="${uid}"]`);
    if (!el) return;
    const u = users.find(x => x.id === uid);
    const chips = pairs.filter(a => a.user_id === uid).map(a => {
      const p = activeProjects.find(x => x.id === a.project_id);
      if (!p) return '';
      return `<button class="assign-chip" data-unbind="${uid}|${p.id}" title="点一下取消分配">${escapeHtml(p.emoji || '🌱')} ${escapeHtml(p.name)} <span>×</span></button>`;
    }).join('');
    el.querySelector('.au-chips').innerHTML = chips || '<span class="au-empty">拖个项目给我吧</span>';
    bindUnbind();
  }

  function bind() {
    let dragging = null;
    projBox.querySelectorAll('.assign-proj').forEach(chip => {
      chip.ondragstart = e => { dragging = chip.dataset.pid; e.dataTransfer.setData('text/plain', dragging); e.dataTransfer.effectAllowed = 'copy'; chip.classList.add('dragging'); };
      chip.ondragend = () => { chip.classList.remove('dragging'); usersBox.querySelectorAll('.assign-user').forEach(x => x.classList.remove('drag-over')); };
    });
    usersBox.querySelectorAll('.assign-user').forEach(target => {
      target.ondragover = e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; target.classList.add('drag-over'); };
      target.ondragleave = () => target.classList.remove('drag-over');
      target.ondrop = async e => {
        e.preventDefault();
        target.classList.remove('drag-over');
        const pid = dragging || e.dataTransfer.getData('text/plain');
        const uid = target.dataset.uid;
        if (!pid || !uid) return;
        if (has(uid, pid)) return toast('这位成员已经有这个项目啦', 'warn');
        const { error } = await api.assignments.add(uid, pid, ctx.me.id);
        if (error) return toast(error.message, 'err');
        pairs.push({ user_id: uid, project_id: pid });
        absorb(e.clientX, e.clientY, target.querySelector('.avatar'), activeProjects.find(p => p.id === pid));
        refreshUser(uid);
        toast('绑定成功 🌿');
      };
    });
    bindUnbind();
  }

  function bindUnbind() {
    usersBox.querySelectorAll('[data-unbind]').forEach(b => b.onclick = async () => {
      const [uid, pid] = b.dataset.unbind.split('|');
      const { error } = await api.assignments.remove(uid, pid, ctx.me.id);
      if (error) return toast(error.message, 'err');
      pairs = pairs.filter(a => !(a.user_id === uid && a.project_id === pid));
      pop(b);
      setTimeout(() => refreshUser(uid), 240);
      toast('已取消绑定');
    });
  }

  function absorb(x, y, avatarEl, project) {
    if (!avatarEl) return;
    const r = avatarEl.getBoundingClientRect();
    const tx = r.left + r.width/2, ty = r.top + r.height/2;
    const ghost = document.createElement('div');
    ghost.className = 'absorb-ghost';
    ghost.textContent = `${project?.emoji || '🌱'} ${project?.name || ''}`;
    ghost.style.left = (x - 30) + 'px'; ghost.style.top = (y - 16) + 'px';
    document.body.appendChild(ghost);
    const anim = ghost.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${(tx-x)*.6}px,${(ty-y)*.6-30}px) scale(1.1)`, opacity: .95, offset: .55 },
      { transform: `translate(${tx-x}px,${ty-y}px) scale(.15)`, opacity: 0 },
    ], { duration: 600, easing: 'cubic-bezier(.3,.05,.4,1)' });
    anim.onfinish = () => { ghost.remove(); avatarEl.classList.add('pop'); setTimeout(() => avatarEl.classList.remove('pop'), 600); };
  }

  function pop(el) {
    el.style.transition = 'transform .22s, opacity .22s';
    el.style.transform = 'scale(1.5)';
    el.style.opacity = '0';
  }

  paint();
}
