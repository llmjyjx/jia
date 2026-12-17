import { api } from './data.js';
import { avatarHTML, escapeHtml, toast } from './utils.js';
import { renderLogin } from './pages/login.js';
import { renderToday } from './pages/today.js';
import { renderHistory } from './pages/history.js';

const app = document.getElementById('app');
let me = null;
let lastUid = '__init__';

// 前台只保留打卡相关导航；管理功能已迁移到独立的 admin.html
const NAV = [
  { group: '我的', items: [
    { hash: '#/today', ico: '🌤️', label: '今日打卡' },
    { hash: '#/history', ico: '🗓️', label: '历史记录' },
  ]},
];

function navHTML() {
  return NAV.map(g => `
    <div class="nav-group">${escapeHtml(g.group)}</div>
    ${g.items.map(it => `<a class="nav-item ${location.hash === it.hash || (!location.hash && it.hash === '#/today') ? 'active' : ''}" href="${it.hash}">
        <span class="ico">${it.ico}</span><span>${it.label}</span>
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
          ${isAdmin ? '<a class="admin-entry" href="./admin.html" title="进入独立管理后台"><span>🛡️</span><span>管理后台</span><span class="admin-entry-arrow">↗</span></a>' : ''}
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
    if (hash === '#/history') await renderHistory(mount, ctx());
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
