import { api } from './data.js';
import { avatarHTML, escapeHtml, toast } from './utils.js';
import { renderLogin } from './pages/login.js';
import { renderToday } from './pages/today.js';
import { renderHistory } from './pages/history.js';
import { renderUsers } from './pages/users.js';
import { renderProjects } from './pages/projects.js';
import { renderAdmins } from './pages/admins.js';

const app = document.getElementById('app');
let me = null;
let lastUid = '__init__';

const NAV = [
  { group: '我的_space', items: [
    { hash: '#/today', ico: '🌤️', label: '今日打卡' },
    { hash: '#/history', ico: '🗓️', label: '历史记录' },
  ]},
  { group: '管理_space', admin: true, items: [
    { hash: '#/admin/users', ico: '👥', label: '成员管理' },
    { hash: '#/admin/projects', ico: '🎯', label: '打卡项目' },
    { hash: '#/admin/admins', ico: '🛡️', label: '管理员' },
  ]},
];

function navHTML() {
  return NAV.filter(g => !g.admin || me?.role === 'admin').map(g => `
    <div class="nav-group">${escapeHtml(g.group.replace('_space', ''))}</div>
    ${g.items.map(it => `<a class="nav-item ${location.hash === it.hash || (!location.hash && it.hash === '#/today') ? 'active' : ''}" href="${it.hash}">
        <span class="ico">${it.ico}</span><span>${it.label}</span>
        ${it.hash === '#/admin/admins' && me?.role === 'admin' ? '<span class="badge-admin">ADMIN</span>' : ''}
      </a>`).join('')}
  `).join('');
}

function shell() {
  const isAdmin = me?.role === 'admin';
  app.innerHTML = `
    <div class="shell">
      <aside class="sidebar">
        <div class="brand"><span class="leaf">🌿</span><span>小憩打卡</span></div>
        <nav id="nav">${navHTML()}</nav>
        <div class="sidebar-foot">
          <div class="me-row">
            ${avatarHTML(me, 38)}
            <div style="min-width:0">
              <div class="me-name">${escapeHtml(me?.display_name || '朋友')}</div>
              <div class="me-mail">${escapeHtml(me?.email || '')}</div>
            </div>
            <button class="icon-btn logout" id="logout" title="退出登录">↗</button>
          </div>
        </div>
      </aside>
      <main class="main" id="page">
        <div class="boot">正在加载…</div>
      </main>
    </div>`;
  document.getElementById('logout').onclick = async () => {
    const { error } = await api.auth.signOut();
    if (error) return toast(error.message, 'err');
    me = null; lastUid = null;
    location.hash = '#/login';
    renderLoginPage();
  };
}

function markNav() {
  document.querySelectorAll('.nav-item').forEach(a => {
    a.classList.toggle('active', a.getAttribute('href') === location.hash || (!location.hash && a.getAttribute('href') === '#/today'));
  });
}

const ctx = () => ({
  me,
  navigate: hash => { location.hash = hash; },
  reload: () => boot(true),
});

async function route() {
  if (!me) return;
  markNav();
  const mount = document.getElementById('page');
  if (!mount) return;
  const hash = location.hash || '#/today';
  mount.innerHTML = '<div class="boot">正在加载…</div>';
  try {
    if (hash === '#/today') await renderToday(mount, ctx());
    else if (hash === '#/history') await renderHistory(mount, ctx());
    else if (hash === '#/admin/users' && me.role === 'admin') await renderUsers(mount, ctx());
    else if (hash === '#/admin/projects' && me.role === 'admin') await renderProjects(mount, ctx());
    else if (hash === '#/admin/admins' && me.role === 'admin') await renderAdmins(mount, ctx());
    else await renderToday(mount, ctx());
  } catch (err) {
    console.error(err);
    mount.innerHTML = `<div class="empty"><div class="empty-emoji">🍃</div><h3>这一页走神了</h3><p class="muted">${escapeHtml(err.message || '请稍后再试')}</p></div>`;
  }
}

function renderLoginPage() {
  app.innerHTML = '';
  renderLogin(app, async () => { await boot(true); });
}

async function boot(force = false) {
  const { data: session, error } = await api.auth.session();
  if (error) { console.error(error); }
  const uid = session?.user?.id || null;
  if (!force && uid === lastUid) return;
  lastUid = uid;
  if (!uid) {
    me = null;
    if (!location.hash.startsWith('#/login')) location.hash = '#/login';
    renderLoginPage();
    return;
  }
  const { data: profile, error: pe } = await api.auth.profile(uid);
  if (pe) { toast(pe.message, 'err'); return; }
  me = profile || { id: uid, display_name: '朋友', role: 'user' };
  shell();
  await route();
}

window.addEventListener('hashchange', () => {
  if (!me) return;
  if (location.hash === '#/login') { location.hash = '#/today'; return; }
  route();
});

api.auth.onAuthChange(() => boot(true));

boot(true);
