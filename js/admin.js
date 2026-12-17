/**
 * 小憩打卡 · 独立管理后台
 * 与前台 index.html 完全分离，只有管理员可以进入。
 */
import { api } from './data.js';
import { avatarHTML, escapeHtml, toast } from './utils.js';
import { renderAdminLogin } from './pages/admin-login.js';
import { renderUsers } from './pages/users.js';
import { renderProjects } from './pages/projects.js';
import { renderAdmins } from './pages/admins.js';

const app = document.getElementById('admin-app');
let me = null;
let lastUid = '__init__';

const NAV = [
  { hash: '#/users', ico: '👥', label: '成员管理' },
  { hash: '#/projects', ico: '🎯', label: '打卡项目' },
  { hash: '#/admins', ico: '🛡️', label: '管理员' },
];

function navHTML() {
  return NAV.map(it => `
    <a class="admin-nav-item ${location.hash === it.hash ? 'active' : ''}" href="${it.hash}">
      <span class="ico">${it.ico}</span><span>${it.label}</span>
    </a>`).join('');
}

function shell() {
  app.innerHTML = `
    <div class="admin-shell">
      <aside class="admin-sidebar">
        <div class="admin-brand">
          <span class="admin-brand-badge">🛡️</span>
          <div>
            <div class="admin-brand-title">管理后台</div>
            <div class="admin-brand-sub">小憩打卡 · Console</div>
          </div>
        </div>
        <div class="admin-nav-label">管理菜单</div>
        <nav id="admin-nav">${navHTML()}</nav>
        <div class="admin-sidebar-foot">
          <a class="admin-nav-item admin-back-site" href="./index.html">
            <span class="ico">🌿</span><span>返回打卡前台</span>
          </a>
          <div class="admin-me-row">
            ${avatarHTML(me, 38)}
            <div style="min-width:0">
              <div class="admin-me-name">${escapeHtml(me?.display_name || '管理员')}</div>
              <div class="admin-me-mail">${escapeHtml(me?.email || '')}</div>
            </div>
            <button class="icon-btn logout" id="admin-logout" title="退出登录">↗</button>
          </div>
        </div>
      </aside>
      <main class="admin-main" id="admin-page">
        <div class="boot">正在加载…</div>
      </main>
    </div>`;

  document.getElementById('admin-logout').onclick = async () => {
    const { error } = await api.auth.signOut();
    if (error) return toast(error.message, 'err');
    me = null; lastUid = null;
    renderAdminLoginPage();
  };
}

function markNav() {
  document.querySelectorAll('.admin-nav-item').forEach(a => {
    a.classList.toggle('active', a.getAttribute('href') === location.hash);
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
  const mount = document.getElementById('admin-page');
  if (!mount) return;
  const hash = location.hash || '#/users';
  mount.innerHTML = '<div class="boot">正在加载…</div>';
  try {
    if (hash === '#/users') await renderUsers(mount, ctx());
    else if (hash === '#/projects') await renderProjects(mount, ctx());
    else if (hash === '#/admins') await renderAdmins(mount, ctx());
    else await renderUsers(mount, ctx());
  } catch (err) {
    console.error(err);
    mount.innerHTML = `<div class="empty"><div class="empty-emoji">🍃</div><h3>这一页走神了</h3><p class="muted">${escapeHtml(err.message || '请稍后再试')}</p></div>`;
  }
}

function renderAdminLoginPage() {
  app.innerHTML = '';
  renderAdminLogin(app, async () => { await boot(true); });
}

async function boot(force = false) {
  const { data: session, error } = await api.auth.session();
  if (error) console.error(error);
  const uid = session?.user?.id || null;
  if (!force && uid === lastUid) return;
  lastUid = uid;
  if (!uid) {
    me = null;
    renderAdminLoginPage();
    return;
  }
  const { data: profile, error: pe } = await api.auth.profile(uid);
  if (pe) { toast(pe.message, 'err'); renderAdminLoginPage(); return; }
  if (!profile || profile.role !== 'admin') {
    // 非管理员不允许进入后台
    await api.auth.signOut();
    me = null;
    renderAdminLoginPage();
    toast('该账号没有管理员权限', 'err');
    return;
  }
  me = profile;
  shell();
  await route();
}

window.addEventListener('hashchange', () => {
  if (!me) return;
  route();
});

api.auth.onAuthChange(() => boot(true));

boot(true);
