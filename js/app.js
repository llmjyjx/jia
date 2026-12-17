import { api } from './data.js';
import { avatarHTML, escapeHtml, toast } from './utils.js';
import { renderHome } from './pages/home.js';
import { renderHistory } from './pages/history.js';
import { renderFeed } from './pages/feed.js';
import { renderMe } from './pages/me.js';

const app = document.getElementById('app');
let me = null;
let lastUid = '__init__';

const TABS = [
  { hash: '#/home', ico: '🌤️', label: '首页' },
  { hash: '#/history', ico: '🗓️', label: '历史' },
  { hash: '#/feed', ico: '🌱', label: '一起吧' },
];

function tabHTML() {
  return TABS.map(t => `
    <a class="tab ${location.hash === t.hash || (!location.hash && t.hash === '#/home') ? 'active' : ''}" href="${t.hash}">
      <span class="tab-ico">${t.ico}</span><span>${t.label}</span>
    </a>`).join('');
}

// 免登录模式：不再提供退出。保留函数以兼容调用，仅刷新当前数据。
async function signOut() {
  toast('当前为免登录模式，无需退出');
}

function shell() {
  app.innerHTML = `
    <div class="app-shell">
      <header class="app-header">
        <div class="app-header-brand">🌿 <span>小憩打卡</span></div>
        <button class="app-avatar" id="app-avatar" title="我的">${avatarHTML(me, 36)}</button>
      </header>
      <main class="app-main" id="page"><div class="boot">正在加载…</div></main>
      <nav class="app-tabs" id="app-tabs">${tabHTML()}</nav>
    </div>`;
  document.getElementById('app-avatar').onclick = () => { location.hash = '#/me'; };
}

function markTabs() {
  document.querySelectorAll('.tab').forEach(a => {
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
  const mount = document.getElementById('page');
  if (!mount) return;
  const hash = location.hash || '#/home';
  const tabs = document.getElementById('app-tabs');
  if (tabs) tabs.style.display = hash === '#/me' ? 'none' : '';
  if (hash !== '#/me') markTabs();
  mount.innerHTML = '<div class="boot">正在加载…</div>';
  try {
    if (hash === '#/history') await renderHistory(mount, ctx());
    else if (hash === '#/feed') await renderFeed(mount, ctx());
    else if (hash === '#/me') await renderMe(mount, ctx(), signOut);
    else await renderHome(mount, ctx());
  } catch (err) {
    console.error(err);
    mount.innerHTML = `<div class="empty"><div class="empty-emoji">🍃</div><h3>这一页走神了</h3><p class="muted">${escapeHtml(err.message || '请稍后再试')}</p></div>`;
  }
}

async function boot(force = false) {
  // 免登录：先静默登录公共账号（失败则自动降级本地）
  const { data: auth } = await api.auth.autoLogin();
  const uid = auth?.user?.id || null;
  if (!uid) {
    app.innerHTML = '<div class="empty"><div class="empty-emoji">🍃</div><h3>正在准备中…</h3><p class="muted">请稍后刷新重试</p></div>';
    return;
  }
  if (!force && uid === lastUid && me) return;
  lastUid = uid;
  const { data: profile, error: pe } = await api.auth.profile(uid);
  if (pe) { toast(pe.message, 'err'); }
  me = profile || { id: uid, display_name: '朋友', role: 'user', points: 0 };
  if (location.hash === '#/login' || !location.hash) location.hash = '#/home';
  shell();
  await route();
}

window.addEventListener('hashchange', () => {
  if (!me) return;
  if (location.hash === '#/login') { location.hash = '#/home'; return; }
  route();
});

// 免登录模式下会话由 autoLogin 统一管理，不再监听登录态变化自动重进
boot(true);
