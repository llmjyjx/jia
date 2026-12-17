/**
 * 数据抽象层：DEMO_MODE=true 使用浏览器本地数据；false 使用 Supabase。
 * 页面统一调用 api.*，无需关心底层实现。
 */
import { MODE, DEMO_MODE, SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_FUNCTION_URL } from './config.js';
import { dateStr, addDays } from './utils.js';
import { remoteApi } from './remoteApi.js';

const REMOTE = MODE === 'remote';
let sb = null;
if (MODE === 'supabase') {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// ============================================================
// 演示数据
// ============================================================
const STORE_KEY = 'zen_checkin_demo_v2';
const AUTH_KEY = 'zen_checkin_demo_uid';

function hash(s) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  return (x >>> 0) / 4294967295;
}

function seedDemo() {
  const users = [
    { id: 'u1', email: 'hi@zen.app', display_name: '林间', avatar_url: '🌿', role: 'admin', created_at: new Date().toISOString() },
    { id: 'u2', email: 'xiaoman@zen.app', display_name: '小满', avatar_url: '🌼', role: 'user', created_at: new Date().toISOString() },
    { id: 'u3', email: 'azhe@zen.app', display_name: '阿哲', avatar_url: '🐻', role: 'user', created_at: new Date().toISOString() },
    { id: 'u4', email: 'xiaoyu@zen.app', display_name: '小雨', avatar_url: '☔', role: 'user', created_at: new Date().toISOString() },
  ];
  const projects = [
    { id: 'p1', name: '喝够 8 杯水', description: '慢慢喝，身体会记得', emoji: '💧', color: '#6fa3b8', created_by: 'u1', archived: false, created_at: new Date().toISOString() },
    { id: 'p2', name: '阅读 20 分钟', description: '随手翻几页也算数', emoji: '📖', color: '#c79a6b', created_by: 'u1', archived: false, created_at: new Date().toISOString() },
    { id: 'p3', name: '晨间舒展', description: '伸个懒腰，唤醒身体', emoji: '🧘', color: '#9c8cc0', created_by: 'u1', archived: false, created_at: new Date().toISOString() },
    { id: 'p4', name: '记录三件小确幸', description: '写下今天温柔的瞬间', emoji: '✍️', color: '#7fa98c', created_by: 'u1', archived: false, created_at: new Date().toISOString() },
    { id: 'p5', name: '23:30 前入睡', description: '早点休息，明天见', emoji: '🌙', color: '#7e9bb5', created_by: 'u1', archived: false, created_at: new Date().toISOString() },
  ];
  const pair = {
    u1: ['p1', 'p2', 'p3', 'p4', 'p5'],
    u2: ['p1', 'p2', 'p4'],
    u3: ['p1', 'p3', 'p5'],
    u4: ['p2', 'p3', 'p4', 'p5'],
  };
  const assignments = [];
  const checkins = [];
  const today = dateStr();
  for (const [uid, pids] of Object.entries(pair)) {
    pids.forEach(pid => assignments.push({ user_id: uid, project_id: pid, created_at: new Date().toISOString() }));
    for (let back = 120; back >= 0; back--) {
      const day = addDays(today, -back);
      for (const pid of pids) {
        const base = 0.62 + hash(uid + pid) * 0.24;
        const wave = back < 7 ? 0.12 : 0;
        if (hash(`${uid}|${pid}|${day}`) < base + wave) {
          checkins.push({ id: `c_${uid}_${pid}_${day}`, user_id: uid, project_id: pid, checkin_date: day, created_at: new Date().toISOString() });
        }
      }
    }
  }
  return { users, projects, assignments, checkins };
}

function loadDemo() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignore */ }
  const seed = seedDemo();
  localStorage.setItem(STORE_KEY, JSON.stringify(seed));
  return seed;
}
function saveDemo(d) { localStorage.setItem(STORE_KEY, JSON.stringify(d)); }
function demoUID() { return localStorage.getItem(AUTH_KEY); }
function setDemoUID(id) { id ? localStorage.setItem(AUTH_KEY, id) : localStorage.removeItem(AUTH_KEY); }
const clone = v => JSON.parse(JSON.stringify(v));

function wrap(fn) {
  return async (...args) => {
    try { return { data: await fn(...args), error: null }; }
    catch (e) { return { data: null, error: e }; }
  };
}

function needAdmin(db, uid) {
  const me = db.users.find(u => u.id === uid);
  if (!me || me.role !== 'admin') throw new Error('需要管理员权限');
  return me;
}

// ============================================================
// API
// ============================================================
const localApi = {
  isDemo: DEMO_MODE,

  auth: {
    session: wrap(async () => {
      if (DEMO_MODE) {
        const uid = demoUID();
        return uid ? { user: { id: uid } } : null;
      }
      const { data } = await sb.auth.getSession();
      return data.session;
    }),

    onAuthChange(cb) {
      if (DEMO_MODE) { window.addEventListener('storage', e => { if (e.key === AUTH_KEY) cb(demoUID() ? { user: { id: demoUID() } } : null); }); return { unsubscribe() {} }; }
      const { data } = sb.auth.onAuthStateChange((_evt, session) => cb(session));
      return data.subscription;
    },

    signIn: wrap(async (email, password) => {
      if (DEMO_MODE) {
        const db = loadDemo();
        const user = db.users.find(u => u.email.toLowerCase() === String(email).toLowerCase());
        if (!user) throw new Error('找不到这个邮箱对应的成员');
        if (!password) throw new Error('请输入密码');
        setDemoUID(user.id);
        return { user: { id: user.id } };
      }
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data;
    }),

    signUp: wrap(async (email, password, name) => {
      if (DEMO_MODE) {
        const db = loadDemo();
        if (db.users.some(u => u.email.toLowerCase() === email.toLowerCase())) throw new Error('这个邮箱已经注册过啦');
        const user = { id: 'u' + Date.now().toString(36), email, display_name: name || email.split('@')[0], avatar_url: '🌱', role: 'user', created_at: new Date().toISOString() };
        db.users.push(user); saveDemo(db); setDemoUID(user.id);
        return { user: { id: user.id } };
      }
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { display_name: name } } });
      if (error) throw error;
      return data;
    }),

    signOut: wrap(async () => {
      if (DEMO_MODE) { setDemoUID(null); return true; }
      const { error } = await sb.auth.signOut();
      if (error) throw error;
      return true;
    }),

    resetPassword: wrap(async email => {
      if (DEMO_MODE) return true;
      const { error } = await sb.auth.resetPasswordForEmail(email);
      if (error) throw error;
      return true;
    }),

    profile: wrap(async id => {
      if (DEMO_MODE) return loadDemo().users.find(u => u.id === id) || null;
      const { data, error } = await sb.from('zen_profiles').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data;
    }),
  },

  profiles: {
    create: wrap(async (payload, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        if (db.users.some(u => u.email.toLowerCase() === payload.email.toLowerCase())) throw new Error('这个邮箱已经存在了');
        const user = {
          id: 'u' + Date.now().toString(36),
          email: payload.email,
          display_name: payload.display_name,
          avatar_url: payload.avatar_url || '🌿',
          role: payload.role || 'user',
          created_at: new Date().toISOString(),
        };
        db.users.push(user); saveDemo(db); return user;
      }
      if (!ADMIN_FUNCTION_URL) throw new Error('请在 config.js 配置 ADMIN_FUNCTION_URL 后才能新增成员');
      const { data: sess } = await sb.auth.getSession();
      const res = await fetch(ADMIN_FUNCTION_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess.session?.access_token}` },
        body: JSON.stringify({ action: 'create_user', ...payload }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || '创建失败');
      const { data } = await sb.from('zen_profiles').select('*').eq('id', out.user_id).maybeSingle();
      return data;
    }),

    listAll: wrap(async () => {
      if (DEMO_MODE) return clone(loadDemo().users).sort((a, b) => (a.role === 'admin' ? -1 : 1) - (b.role === 'admin' ? -1 : 1));
      const { data, error } = await sb.from('zen_profiles').select('*').order('created_at');
      if (error) throw error;
      return data;
    }),

    update: wrap(async (id, patch, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo();
        needAdmin(db, actorId);
        const i = db.users.findIndex(u => u.id === id);
        if (i < 0) throw new Error('成员不存在');
        db.users[i] = { ...db.users[i], ...patch };
        saveDemo(db);
        return db.users[i];
      }
      // 角色变更走安全函数，避免普通用户自行提权
      const { role, ...rest } = patch;
      if (Object.keys(rest).length) {
        const { error } = await sb.from('zen_profiles').update(rest).eq('id', id);
        if (error) throw error;
      }
      if (role && role !== undefined) {
        if (!ADMIN_FUNCTION_URL) throw new Error('请在 config.js 配置 ADMIN_FUNCTION_URL 后才能修改角色');
        const { data: sess } = await sb.auth.getSession();
        const res = await fetch(ADMIN_FUNCTION_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess.session?.access_token}` },
          body: JSON.stringify({ action: 'set_role', user_id: id, role }),
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(out.error || '角色修改失败');
      }
      const { data } = await sb.from('zen_profiles').select('*').eq('id', id).maybeSingle();
      return data;
    }),

    setPassword: wrap(async (id, password, email, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo();
        needAdmin(db, actorId);
        if (!password || password.length < 6) throw new Error('密码至少 6 位');
        return true;
      }
      if (!ADMIN_FUNCTION_URL) {
        const { error } = await sb.auth.resetPasswordForEmail(email);
        if (error) throw error;
        return 'sent';
      }
      const { data: sess } = await sb.auth.getSession();
      const res = await fetch(ADMIN_FUNCTION_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess.session?.access_token}` },
        body: JSON.stringify({ action: 'set_password', user_id: id, password }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || '密码修改失败');
      return true;
    }),

    remove: wrap(async (id, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo();
        needAdmin(db, actorId);
        if (id === actorId) throw new Error('不能移除自己');
        db.users = db.users.filter(u => u.id !== id);
        db.assignments = db.assignments.filter(a => a.user_id !== id);
        db.checkins = db.checkins.filter(c => c.user_id !== id);
        saveDemo(db);
        return true;
      }
      if (!ADMIN_FUNCTION_URL) throw new Error('请在 config.js 配置 ADMIN_FUNCTION_URL 后才能删除成员');
      const { data: sess } = await sb.auth.getSession();
      const res = await fetch(ADMIN_FUNCTION_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess.session?.access_token}` },
        body: JSON.stringify({ action: 'delete_user', user_id: id }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || '删除失败');
      return true;
    }),
  },

  projects: {
    listAll: wrap(async () => {
      if (DEMO_MODE) return clone(loadDemo().projects);
      const { data, error } = await sb.from('zen_projects').select('*').order('created_at');
      if (error) throw error;
      return data;
    }),

    create: wrap(async (payload, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        const p = { id: 'p' + Date.now().toString(36), archived: false, created_by: actorId, created_at: new Date().toISOString(), ...payload };
        db.projects.push(p); saveDemo(db); return p;
      }
      const { data, error } = await sb.from('zen_projects').insert({ ...payload, created_by: actorId }).select().single();
      if (error) throw error;
      return data;
    }),

    update: wrap(async (id, patch, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        const i = db.projects.findIndex(p => p.id === id);
        if (i < 0) throw new Error('项目不存在');
        db.projects[i] = { ...db.projects[i], ...patch }; saveDemo(db);
        return db.projects[i];
      }
      const { data, error } = await sb.from('zen_projects').update(patch).eq('id', id).select().single();
      if (error) throw error;
      return data;
    }),

    remove: wrap(async (id, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        db.projects = db.projects.filter(p => p.id !== id);
        db.assignments = db.assignments.filter(a => a.project_id !== id);
        db.checkins = db.checkins.filter(c => c.project_id !== id);
        saveDemo(db); return true;
      }
      const { error } = await sb.from('zen_projects').delete().eq('id', id);
      if (error) throw error;
      return true;
    }),
  },

  assignments: {
    listAll: wrap(async () => {
      if (DEMO_MODE) return clone(loadDemo().assignments);
      const { data, error } = await sb.from('zen_project_assignments').select('*');
      if (error) throw error;
      return data;
    }),

    add: wrap(async (userId, projectId, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        if (!db.assignments.some(a => a.user_id === userId && a.project_id === projectId)) {
          db.assignments.push({ user_id: userId, project_id: projectId, created_at: new Date().toISOString() });
          saveDemo(db);
        }
        return true;
      }
      const { error } = await sb.from('zen_project_assignments').upsert({ user_id: userId, project_id: projectId }, { ignoreDuplicates: true });
      if (error) throw error;
      return true;
    }),

    remove: wrap(async (userId, projectId, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        db.assignments = db.assignments.filter(a => !(a.user_id === userId && a.project_id === projectId));
        saveDemo(db); return true;
      }
      const { error } = await sb.from('zen_project_assignments').delete().eq('user_id', userId).eq('project_id', projectId);
      if (error) throw error;
      return true;
    }),

    setForUser: wrap(async (userId, projectIds, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        db.assignments = db.assignments.filter(a => a.user_id !== userId);
        projectIds.forEach(pid => db.assignments.push({ user_id: userId, project_id: pid, created_at: new Date().toISOString() }));
        saveDemo(db); return true;
      }
      const { error: e1 } = await sb.from('zen_project_assignments').delete().eq('user_id', userId);
      if (e1) throw e1;
      if (projectIds.length) {
        const { error: e2 } = await sb.from('zen_project_assignments').insert(projectIds.map(pid => ({ user_id: userId, project_id: pid })));
        if (e2) throw e2;
      }
      return true;
    }),
  },

  checkins: {
    listAll: wrap(async () => {
      if (DEMO_MODE) return clone(loadDemo().checkins);
      const { data, error } = await sb.from('zen_checkins').select('*');
      if (error) throw error;
      return data;
    }),

    list: wrap(async (userId, from, to) => {
      if (DEMO_MODE) {
        return clone(loadDemo().checkins.filter(c => c.user_id === userId && (!from || c.checkin_date >= from) && (!to || c.checkin_date <= to)));
      }
      let q = sb.from('zen_checkins').select('*').eq('user_id', userId);
      if (from) q = q.gte('checkin_date', from);
      if (to) q = q.lte('checkin_date', to);
      const { data, error } = await q.order('checkin_date', { ascending: false });
      if (error) throw error;
      return data;
    }),

    toggle: wrap(async (userId, projectId, day) => {
      if (DEMO_MODE) {
        const db = loadDemo();
        const i = db.checkins.findIndex(c => c.user_id === userId && c.project_id === projectId && c.checkin_date === day);
        if (i >= 0) { db.checkins.splice(i, 1); saveDemo(db); return false; }
        db.checkins.push({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), user_id: userId, project_id: projectId, checkin_date: day, created_at: new Date().toISOString() });
        saveDemo(db); return true;
      }
      const { data: exist, error: e0 } = await sb.from('zen_checkins').select('id').eq('user_id', userId).eq('project_id', projectId).eq('checkin_date', day).maybeSingle();
      if (e0) throw e0;
      if (exist) {
        const { error } = await sb.from('zen_checkins').delete().eq('id', exist.id);
        if (error) throw error;
        return false;
      }
      const { error } = await sb.from('zen_checkins').insert({ user_id: userId, project_id: projectId, checkin_date: day });
      if (error) throw error;
      return true;
    }),

    removeDay: wrap(async (userId, day) => {
      if (DEMO_MODE) {
        const db = loadDemo();
        db.checkins = db.checkins.filter(c => !(c.user_id === userId && c.checkin_date === day));
        saveDemo(db); return true;
      }
      const { error } = await sb.from('zen_checkins').delete().eq('user_id', userId).eq('checkin_date', day);
      if (error) throw error;
      return true;
    }),
  },
};

/** 页面统一使用的数据接口 */
export const api = REMOTE ? remoteApi : localApi;

// 兼容旧调用
export const supabase = sb;
