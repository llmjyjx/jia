/**
 * 自建后端适配器：把页面统一的 api.* 调用转成 REST 请求。
 * 令牌保存在 localStorage，请求自动携带 Bearer Token。
 */
import { BACKEND_URL } from './config.js';

const BASE = String(BACKEND_URL || '').replace(/\/$/, '');
// 发布平台要求每个请求都带 sharecode；从当前地址自动提取并附加到 API 请求。
const SHARECODE = new URLSearchParams(location.search).get('sharecode') || '';
const TOKEN_KEY = 'zen_token';
const USER_KEY = 'zen_user';
const EVENT = 'zen-auth-change';

const token = () => localStorage.getItem(TOKEN_KEY);
const cachedUser = () => {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
};

async function req(path, opts = {}) {
  const t = token();
  const join = path.includes('?') ? '&' : '?';
  const sc = SHARECODE ? `${join}sharecode=${encodeURIComponent(SHARECODE)}` : '';
  const res = await fetch(`${BASE}/api${path}${sc}`, {
    ...opts,
      headers: {
        'Content-Type': 'application/json',
        ...(t ? { Authorization: `Bearer ${t}`, 'X-Zen-Token': t } : {}),
        ...(opts.headers || {}),
      },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let out = {};
  try { out = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw new Error(out.error || `请求失败 (${res.status})`);
  return out;
}

function emit() { window.dispatchEvent(new CustomEvent(EVENT)); }

function saveAuth(data) {
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  emit();
}
function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  emit();
}

const wrap = fn => async (...args) => {
  try { return { data: await fn(...args), error: null }; }
  catch (e) { return { data: null, error: e }; }
};

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const remoteApi = {
  isDemo: false,

  auth: {
    session: wrap(async () => {
      const u = cachedUser();
      return token() && u ? { user: { id: u.id } } : null;
    }),

    onAuthChange(cb) {
      const handler = () => cb(token() ? { user: { id: cachedUser()?.id } } : null);
      window.addEventListener(EVENT, handler);
      return { unsubscribe() { window.removeEventListener(EVENT, handler); } };
    },

    signIn: wrap(async (email, password) => {
      const out = await req('/auth/login', { method: 'POST', body: { email, password } });
      saveAuth(out);
      return { user: { id: out.user.id } };
    }),

    signUp: wrap(async (email, password, display_name) => {
      const out = await req('/auth/signup', { method: 'POST', body: { email, password, display_name } });
      saveAuth(out);
      return { user: { id: out.user.id } };
    }),

    signOut: wrap(async () => {
      try { await req('/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
      clearAuth();
      return true;
    }),

    resetPassword: wrap(async () => {
      throw new Error('请联系管理员重置密码');
    }),

    profile: wrap(async id => req('/auth/me')),
  },

  profiles: {
    listAll: wrap(async () => req('/users')),

    create: wrap(async (payload, actorId) => req('/users', {
      method: 'POST',
      body: {
        email: payload.email,
        password: payload.password,
        display_name: payload.display_name,
        avatar_url: payload.avatar_url,
        role: payload.role,
      },
    })),

    update: wrap(async (id, patch, actorId) => req(`/users/${id}`, { method: 'PATCH', body: patch })),

    setPassword: wrap(async (id, password) => {
      await req(`/users/${id}/password`, { method: 'POST', body: { password } });
      return true;
    }),

    remove: wrap(async id => req(`/users/${id}`, { method: 'DELETE' })),
  },

  projects: {
    listAll: wrap(async () => req('/projects')),
    create: wrap(async (payload, actorId) => req('/projects', { method: 'POST', body: payload })),
    update: wrap(async (id, patch, actorId) => req(`/projects/${id}`, { method: 'PATCH', body: patch })),
    remove: wrap(async (id, actorId) => req(`/projects/${id}`, { method: 'DELETE' })),
  },

  assignments: {
    listAll: wrap(async () => req('/assignments')),
    add: wrap(async (user_id, project_id, actorId) => req('/assignments', { method: 'POST', body: { user_id, project_id } })),
    remove: wrap(async (user_id, project_id, actorId) => req('/assignments', { method: 'DELETE', body: { user_id, project_id } })),
    setForUser: wrap(async (userId, projectIds, actorId) => req(`/assignments/${userId}`, { method: 'PUT', body: { project_ids: projectIds } })),
  },

  checkins: {
    listAll: wrap(async () => req('/checkins')),
    list: wrap(async (userId, from, to) => {
      const q = new URLSearchParams();
      if (from) q.set('from', from);
      if (to) q.set('to', to);
      const s = q.toString();
      return req(`/checkins${s ? '?' + s : ''}`);
    }),
    toggle: wrap(async (userId, projectId, day) => {
      const out = await req('/checkins/toggle', { method: 'POST', body: { project_id: projectId, date: day || todayISO() } });
      return out.done;
    }),
    removeDay: wrap(async (userId, day) => req(`/checkins/${day}`, { method: 'DELETE' })),
  },
};
