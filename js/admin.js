/**
 * 小憩打卡 · 独立管理后台
 * 与前台 index.html 完全分离，只有管理员可以进入。
 */
import { api } from './data.js';
import { avatarHTML, escapeHtml, toast } from './utils.js';
import { renderAdminUsers } from './pages/admin-users.js';
import { renderAdminPoints } from './pages/admin-points.js';
import { renderAdminSettings } from './pages/admin-settings.js';
import { renderAdminProjects } from './pages/admin-projects.js';
import { renderAdminAssign } from './pages/admin-assign.js';

const app = document.getElementById('admin-app');
let me = null;
let lastUid = '__init__';

const NAV = [
  { hash: '#/users', ico: '👥', label: '用户列表' },
  { hash: '#/points', ico: '✨', label: '积分列表' },
  { hash: '#/projects', ico: '🎯', label: '打卡项目' },
  { hash: '#/assign', ico: '🔗', label: '分配池' },
  { hash: '#/settings', ico: '⚙️', label: '系统配置' },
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
          <a class="admin-nav-item admin-back-site" href="./index.html"><span class="ico">🌿</span><span>返回打卡前台</span></a>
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
      <main class="admin-main" id="admin-page"><div class="boot">正在加载…</div></main>
    </div>`;
  document.getElementById('admin-logout').onclick = () => {
    location.href = './index.html';
  };
}

function markNav() {
  document.querySelectorAll('.admin-nav-item').forEach(a => {
    if (a.classList.contains('admin-back-site')) return;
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
    if (hash === '#/points') await renderAdminPoints(mount, ctx());
    else if (hash === '#/projects') await renderAdminProjects(mount, ctx());
    else if (hash === '#/assign') await renderAdminAssign(mount, ctx());
    else if (hash === '#/settings') await renderAdminSettings(mount, ctx());
    else await renderAdminUsers(mount, ctx());
  } catch (err) {
    console.error(err);
    mount.innerHTML = `<div class="empty"><div class="empty-emoji">🍃</div><h3>这一页走神了</h3><p class="muted">${escapeHtml(err.message || '请稍后再试')}</p></div>`;
  }
}

async function boot(force = false) {
  // 免登录：静默登录公共管理员账号（失败则自动降级本地）
  const { data: auth } = await api.auth.autoLogin();
  const uid = auth?.user?.id || null;
  if (!uid) {
    app.innerHTML = '<div class="empty"><div class="empty-emoji">🛡️</div><h3>正在准备管理后台…</h3><p class="muted">请稍后刷新重试</p></div>';
    return;
  }
  if (!force && uid === lastUid && me) return;
  lastUid = uid;
  const { data: profile, error: pe } = await api.auth.profile(uid);
  if (pe) toast(pe.message, 'err');
  if (!profile || profile.role !== 'admin') {
    me = null;
    app.innerHTML = '<div class="empty"><div class="empty-emoji">🔒</div><h3>无管理权限</h3><p class="muted">当前账号没有管理员角色</p><a class="btn btn-outline" href="./index.html">返回前台</a></div>';
    return;
  }
  me = profile;
  shell();
  await route();
}

window.addEventListener('hashchange', () => { if (me) route(); });
boot(true);
