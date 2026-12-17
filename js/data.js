/**
 * 数据抽象层：DEMO_MODE=true 使用浏览器本地数据；false 使用 Supabase。
 * 页面统一调用 api.*，无需关心底层实现。
 */
import { MODE, DEMO_MODE as CONFIG_DEMO, SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_FUNCTION_URL, AUTO_LOGIN_EMAIL, AUTO_LOGIN_PASSWORD } from './config.js';
import { dateStr, addDays } from './utils.js';
import { remoteApi } from './remoteApi.js';

const REMOTE = MODE === 'remote';
// 运行时模式：默认跟随配置；自动登录失败时切换为本地模式兜底（所有 if(DEMO_MODE) 判断自动生效）
let DEMO_MODE = CONFIG_DEMO;
let sb = null;
if (MODE === 'supabase') {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// 账号补全：admin / xiaoman -> xxx@zen.app
function normalizeEmail(account) {
  const s = String(account || '').trim();
  return s && !s.includes('@') ? s + '@zen.app' : s;
}

// ============================================================
// 演示数据
// ============================================================
const STORE_KEY = 'zen_checkin_demo_v3';
const AUTH_KEY = 'zen_checkin_demo_uid';

function hash(s) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  return (x >>> 0) / 4294967295;
}

function seedDemo() {
  const users = [
    { id: 'u1', email: 'admin@zen.app', account: 'admin', display_name: '管理员', avatar_url: '🛡️', role: 'admin', points: 36, created_at: new Date().toISOString() },
    { id: 'u2', email: 'xiaoman@zen.app', display_name: '小满', avatar_url: '🌼', role: 'user', points: 28, created_at: new Date().toISOString() },
    { id: 'u3', email: 'azhe@zen.app', display_name: '阿哲', avatar_url: '🐻', role: 'user', points: 15, created_at: new Date().toISOString() },
    { id: 'u4', email: 'xiaoyu@zen.app', display_name: '小雨', avatar_url: '☔', role: 'user', points: 9, created_at: new Date().toISOString() },
  ];
  const projects = [
    { id: 'p1', name: '喝够 8 杯水', description: '慢慢喝，身体会记得', emoji: '💧', unit: '杯', color: '#6fa3b8', created_by: 'u1', archived: false, created_at: new Date().toISOString() },
    { id: 'p2', name: '阅读 20 分钟', description: '随手翻几页也算数', emoji: '📖', unit: '分钟', color: '#c79a6b', created_by: 'u1', archived: false, created_at: new Date().toISOString() },
    { id: 'p3', name: '晨间舒展', description: '伸个懒腰，唤醒身体', emoji: '🧘', unit: '分钟', color: '#9c8cc0', created_by: 'u1', archived: false, created_at: new Date().toISOString() },
    { id: 'p4', name: '记录三件小确幸', description: '写下今天温柔的瞬间', emoji: '✍️', unit: '件', color: '#7fa98c', created_by: 'u1', archived: false, created_at: new Date().toISOString() },
  ];
  const pair = { u1: ['p1','p2','p3','p4'], u2: ['p1','p2','p4'], u3: ['p1','p3'], u4: ['p2','p3','p4'] };
  const assignments = [];
  const checkins = [];
  const pointLogs = [];
  const likes = [];
  const loginLogs = [];
  const today = dateStr();
  for (const [uid, pids] of Object.entries(pair)) {
    pids.forEach(pid => assignments.push({ user_id: uid, project_id: pid, created_at: new Date().toISOString() }));
    for (let back = 20; back >= 0; back--) {
      const day = addDays(today, -back);
      for (const pid of pids) {
        const base = 0.6 + hash(uid + pid) * 0.25;
        if (hash(`${uid}|${pid}|${day}`) < base) {
          const val = Math.round((5 + hash(uid + pid + day) * 20) * 10) / 10;
          checkins.push({ id: `c_${uid}_${pid}_${day}`, user_id: uid, project_id: pid, checkin_date: day, value: val, created_at: `${day}T${String(7 + Math.floor(hash(uid+pid)*10)).padStart(2,'0')}:00:00` });
          pointLogs.push({ id: 'pl_'+hash(`${uid}${pid}${day}`).toFixed(8), user_id: uid, delta: 1, type: 'checkin', balance: 0, note: '打卡奖励', created_at: `${day}T08:00:00` });
        }
      }
    }
    loginLogs.push({ user_id: uid, email: users.find(u=>u.id===uid)?.email, created_at: `${addDays(today,-1)}T09:00:00` });
  }
  return { users, projects, assignments, checkins, pointLogs, likes, loginLogs, settings: { site_name: '小憩打卡', like_fee_rate: 3 } };
}

function loadDemo() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const db = JSON.parse(raw);
      db.pointLogs ||= []; db.likes ||= []; db.loginLogs ||= [];
      db.settings ||= { site_name: '小憩打卡', like_fee_rate: 3 };
      db.users.forEach(u => { if (u.points == null) u.points = 0; });
      db.checkins.forEach(c => { if (c.value == null) c.value = null; });
      return db;
    }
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

function fmtNow() { return new Date().toISOString(); }
function round2(n) { return Math.round(Number(n) * 100) / 100; }
function checkinDay(c) { return String(c.checkin_date || c.created_at || '').slice(0, 10); }

// ============================================================
// API
// ============================================================
const localApi = {
  get isDemo() { return DEMO_MODE; },

  auth: {
    /**
     * 免登录入口：静默登录公共账号。成功 → Supabase 共享；失败 → 降级本地模式。
     * 幂等：已有会话时直接复用，不重复登录。
     */
    autoLogin: wrap(async () => {
      // 本地模式或已有公共账号会话：直接确认一个 uid 即可
      if (DEMO_MODE) {
        if (!demoUID()) setDemoUID('u1'); // u1 为内置管理员
        return { user: { id: demoUID() }, local: true };
      }
      try {
        const { data: sess } = await sb.auth.getSession();
        if (sess?.session?.user) return { user: sess.session.user, local: false };
      } catch (_) { /* 忽略，继续尝试登录 */ }
      try {
        const { data, error } = await sb.auth.signInWithPassword({
          email: AUTO_LOGIN_EMAIL, password: AUTO_LOGIN_PASSWORD,
        });
        if (!error && data?.user) {
          try { await sb.rpc('zen_log_login'); } catch (_) {}
          return { user: data.user, local: false };
        }
      } catch (_) { /* 落到降级 */ }
      // 自动登录失败（如账号 500）→ 降级本地模式，保证打开一定能用
      DEMO_MODE = true;
      const uid = demoUID() || 'u1';
      setDemoUID(uid);
      return { user: { id: uid }, local: true };
    }),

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

    signIn: wrap(async (account, password) => {
      const email = normalizeEmail(account);
      if (DEMO_MODE) {
        const db = loadDemo();
        const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
        if (!user) throw new Error('找不到这个账号对应的成员');
        if (!password) throw new Error('请输入密码');
        setDemoUID(user.id);
        db.loginLogs.push({ user_id: user.id, email: user.email, created_at: fmtNow() });
        saveDemo(db);
        return { user: { id: user.id } };
      }
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await sb.rpc('zen_log_login');
      return data;
    }),

    signUp: wrap(async (email, password, name) => {
      if (DEMO_MODE) {
        const db = loadDemo();
        if (db.users.some(u => u.email.toLowerCase() === email.toLowerCase())) throw new Error('这个账号已经存在');
        const user = { id: 'u' + Date.now().toString(36), email, display_name: name || email.split('@')[0], avatar_url: '🌱', role: 'user', points: 0, created_at: fmtNow() };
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
        if (db.users.some(u => u.email.toLowerCase() === payload.email.toLowerCase())) throw new Error('这个账号已经存在');
        const user = {
          id: 'u' + Date.now().toString(36), email: payload.email,
          display_name: payload.display_name, avatar_url: payload.avatar_url || '🌿',
          role: payload.role || 'user', points: 0, created_at: fmtNow(),
        };
        db.users.push(user); saveDemo(db); return user;
      }
      const { data: uid, error } = await sb.rpc('zen_admin_create_user', {
        p_email: payload.email, p_password: payload.password,
        p_name: payload.display_name, p_avatar: payload.avatar_url || '🌱', p_role: payload.role || 'user',
      });
      if (error) throw new Error(error.message?.includes('function') ? '请先在 Supabase 执行 provision_users.sql' : error.message);
      const { data } = await sb.from('zen_profiles').select('*').eq('id', uid).maybeSingle();
      return data;
    }),

    listAll: wrap(async () => {
      if (DEMO_MODE) return clone(loadDemo().users).sort((a, b) => (a.role === 'admin' ? -1 : 1) - (b.role === 'admin' ? -1 : 1));
      const { data, error } = await sb.from('zen_profiles').select('*').order('created_at');
      if (error) throw error;
      return data;
    }),

    /** 搜索（姓名/账号）+ 最近登录时间 */
    listWithLogin: wrap(async (keyword = '') => {
      if (DEMO_MODE) {
        const db = loadDemo();
        const q = String(keyword).trim().toLowerCase();
        let users = clone(db.users);
        if (q) users = users.filter(u => (u.display_name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q));
        users = users.map(u => ({
          ...u,
          last_login: db.loginLogs.filter(l => l.user_id === u.id).sort((a,b)=>b.created_at.localeCompare(a.created_at))[0]?.created_at || null,
        }));
        return users;
      }
      let query = sb.from('zen_profiles').select('*');
      const q = String(keyword).trim();
      if (q) query = query.or(`display_name.ilike.%${q}%,email.ilike.%${q}%`);
      const { data, error } = await query.order('created_at');
      if (error) throw error;
      const { data: logs } = await sb.from('zen_login_logs').select('user_id,created_at').order('created_at', { ascending: false });
      const lastMap = {};
      (logs || []).forEach(l => { if (!lastMap[l.user_id]) lastMap[l.user_id] = l.created_at; });
      return (data || []).map(u => ({ ...u, last_login: lastMap[u.id] || null }));
    }),

    update: wrap(async (id, patch, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        const i = db.users.findIndex(u => u.id === id);
        if (i < 0) throw new Error('成员不存在');
        db.users[i] = { ...db.users[i], ...patch }; saveDemo(db);
        return db.users[i];
      }
      const { role, points, ...rest } = patch;
      if (Object.keys(rest).length) {
        const { error } = await sb.from('zen_profiles').update(rest).eq('id', id);
        if (error) throw error;
      }
      if (role !== undefined) {
        const { error: e2 } = await sb.rpc('zen_admin_set_role', { p_id: id, p_role: role });
        if (e2) throw new Error(e2.message || '角色修改失败');
      }
      if (points !== undefined) {
        const { error: e3 } = await sb.from('zen_profiles').update({ points }).eq('id', id);
        if (e3) throw e3;
      }
      const { data } = await sb.from('zen_profiles').select('*').eq('id', id).maybeSingle();
      return data;
    }),

    setPassword: wrap(async (id, password, email, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        if (!password || password.length < 6) throw new Error('密码至少 6 位');
        return true;
      }
      const { error } = await sb.rpc('zen_admin_set_password', { p_id: id, p_password: password });
      if (error) throw new Error(error.message?.includes('function') ? '请先执行 provision_users.sql' : error.message);
      return true;
    }),

    remove: wrap(async (id, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        if (id === actorId) throw new Error('不能移除自己');
        db.users = db.users.filter(u => u.id !== id);
        db.assignments = db.assignments.filter(a => a.user_id !== id);
        db.checkins = db.checkins.filter(c => c.user_id !== id);
        saveDemo(db); return true;
      }
      const { error } = await sb.rpc('zen_admin_delete_user', { p_id: id });
      if (error) throw new Error(error.message?.includes('function') ? '请先执行 provision_users.sql' : error.message);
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

    usage: wrap(async (id) => {
      if (DEMO_MODE) return loadDemo().assignments.filter(a => a.project_id === id).length;
      const { data, error } = await sb.rpc('zen_project_usage', { p_project_id: id });
      if (error) throw error;
      return data;
    }),

    create: wrap(async (payload, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        if (db.projects.filter(p => !p.archived).length >= 10) throw new Error('最多只能有 10 个打卡项目');
        const p = { id: 'p' + Date.now().toString(36), archived: false, created_by: actorId, created_at: fmtNow(), ...payload };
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
        if (db.assignments.some(a => a.project_id === id)) throw new Error('该项目已分配给成员，请先取消分配');
        db.projects = db.projects.filter(p => p.id !== id); saveDemo(db); return true;
      }
      const { data: used, error: eu } = await sb.rpc('zen_project_usage', { p_project_id: id });
      if (eu) throw eu;
      if (used > 0) throw new Error('该项目已分配给成员，请先取消分配');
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
    add: wrap(async (uid, pid, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        if (!db.assignments.some(a => a.user_id === uid && a.project_id === pid)) db.assignments.push({ user_id: uid, project_id: pid, created_at: fmtNow() });
        saveDemo(db); return true;
      }
      const { error } = await sb.from('zen_project_assignments').insert({ user_id: uid, project_id: pid });
      if (error) throw error;
      return true;
    }),
    remove: wrap(async (uid, pid, actorId) => {
      if (DEMO_MODE) {
        const db = loadDemo(); needAdmin(db, actorId);
        db.assignments = db.assignments.filter(a => !(a.user_id === uid && a.project_id === pid)); saveDemo(db); return true;
      }
      const { error } = await sb.from('zen_project_assignments').delete().eq('user_id', uid).eq('project_id', pid);
      if (error) throw error;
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

    /** 打卡（带数值），返回 bonus / balance / isNew */
    record: wrap(async (projectId, value) => {
      if (DEMO_MODE) {
        const db = loadDemo();
        const uid = demoUID();
        const me = db.users.find(u => u.id === uid);
        if (!me) throw new Error('请先登录');
        const day = dateStr();
        const exist = db.checkins.find(c => c.user_id === uid && c.project_id === projectId && checkinDay(c) === day);
        let bonus = 0;
        if (!exist) {
          db.checkins.push({ id: 'c'+Date.now(), user_id: uid, project_id: projectId, checkin_date: day, value: Number(value), created_at: fmtNow() });
          me.points = round2((me.points || 0) + 1);
          db.pointLogs.push({ id:'pl'+Date.now(), user_id: uid, delta:1, type:'checkin', balance: me.points, note:'打卡奖励', created_at: fmtNow() });
          const total = db.assignments.filter(a => a.user_id === uid).length;
          const done = db.checkins.filter(c => c.user_id === uid && checkinDay(c) === day).length;
          const hasBonus = db.pointLogs.some(l => l.user_id === uid && l.type === 'bonus' && String(l.created_at).slice(0,10) === day);
          if (total > 0 && done >= total && !hasBonus) {
            bonus = 6; me.points = round2(me.points + 6);
            db.pointLogs.push({ id:'pl'+Date.now()+1, user_id: uid, delta:6, type:'bonus', balance: me.points, note:'当日全部完成奖励', created_at: fmtNow() });
          }
        } else {
          exist.value = Number(value);
        }
        saveDemo(db);
        return { bonus, balance: me.points, value: Number(value), isNew: !exist };
      }
      const { data, error } = await sb.rpc('zen_checkin_value', { p_project_id: projectId, p_value: Number(value) });
      if (error) throw error;
      return data;
    }),

    /** 兼容旧调用 */
    toggle: wrap(async (userId, projectId, day) => {
      const exist = (await localApi.checkins.listAll()).data?.find(c => c.user_id === userId && c.project_id === projectId && checkinDay(c) === day);
      if (exist) return false;
      const r = await localApi.checkins.record(projectId, 1);
      return !r.error;
    }),

    removeDay: wrap(async (userId, day) => {
      if (DEMO_MODE) return true;
      const { error } = await sb.from('zen_checkins').delete().eq('user_id', userId).eq('checkin_date', day);
      if (error) throw error;
      return true;
    }),
  },

  likes: {
    add: wrap(async (checkinId) => {
      if (DEMO_MODE) {
        const db = loadDemo();
        const uid = demoUID();
        const owner = db.checkins.find(c => c.id === checkinId)?.user_id;
        if (!owner) throw new Error('这条打卡不存在');
        if (owner === uid) throw new Error('不能给自己点赞');
        if (db.likes.some(l => l.from_user === uid && l.checkin_id === checkinId)) throw new Error('你已经点过赞啦');
        const me = db.users.find(u => u.id === uid);
        if ((me.points || 0) < 1) throw new Error('积分不足，点赞需要 1 分');
        const rate = Number(db.settings.like_fee_rate || 3);
        const reward = round2(1 - rate / 100);
        db.likes.push({ id: 'l'+Date.now(), from_user: uid, checkin_id: checkinId, created_at: fmtNow() });
        me.points = round2(me.points - 1);
        const target = db.users.find(u => u.id === owner);
        target.points = round2((target.points || 0) + reward);
        db.pointLogs.push(
          { id:'pl'+Date.now(), user_id: uid, delta:-1, type:'like_out', balance: me.points, note:'点赞消耗', peer_id: owner, created_at: fmtNow() },
          { id:'pl'+Date.now()+1, user_id: owner, delta:reward, type:'like_in', balance: target.points, note:'获得打赏', peer_id: uid, created_at: fmtNow() }
        );
        saveDemo(db);
        return { fee: round2(rate/100), reward, myBalance: me.points };
      }
      const { data, error } = await sb.rpc('zen_like', { p_checkin_id: checkinId });
      if (error) throw error;
      return data;
    }),

    listAll: wrap(async () => {
      if (DEMO_MODE) return clone(loadDemo().likes);
      const { data, error } = await sb.from('zen_likes').select('*');
      if (error) throw error;
      return data;
    }),
  },

  /** 积分明细 */
  pointLogs: {
    list: wrap(async (userId) => {
      if (DEMO_MODE) return clone(loadDemo().pointLogs.filter(l => !userId || l.user_id === userId)).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
      let q = sb.from('zen_point_logs').select('*');
      if (userId) q = q.eq('user_id', userId);
      const { data, error } = await q.order('created_at', { ascending: false }).limit(500);
      if (error) throw error;
      return data;
    }),
  },

  /** 一起吧动态：全部打卡，倒序分页 */
  feed: {
    list: wrap(async (limit = 20, offset = 0) => {
      const [{ data: checkins }, { data: users }, { data: projects }, { data: likes }] = await Promise.all([
        localApi.checkins.listAll(), localApi.profiles.listAll(), localApi.projects.listAll(), localApi.likes.listAll(),
      ]);
      const sorted = (checkins || []).slice().sort((a,b) => String(b.created_at).localeCompare(String(a.created_at)));
      const page = sorted.slice(offset, offset + limit);
      const uMap = Object.fromEntries((users || []).map(u => [u.id, u]));
      const pMap = Object.fromEntries((projects || []).map(p => [p.id, p]));
      const likeCount = {};
      (likes || []).forEach(l => { likeCount[l.checkin_id] = (likeCount[l.checkin_id] || 0) + 1; });
      return page.map(c => ({
        ...c,
        user: uMap[c.user_id] ? { id: c.user_id, display_name: uMap[c.user_id].display_name, avatar_url: uMap[c.user_id].avatar_url } : null,
        project: pMap[c.project_id] ? { id: c.project_id, name: pMap[c.project_id].name, unit: pMap[c.project_id].unit || '', emoji: pMap[c.project_id].emoji } : null,
        like_count: likeCount[c.id] || 0,
      }));
    }),
  },

  /** 系统配置 */
  settings: {
    get: wrap(async () => {
      if (DEMO_MODE) return clone(loadDemo().settings);
      const { data, error } = await sb.from('zen_settings').select('key,value');
      if (error) throw error;
      return Object.fromEntries((data || []).map(r => [r.key, r.value]));
    }),
    set: wrap(async (patch, actorId) => {
      if (DEMO_MODE) { const db = loadDemo(); needAdmin(db, actorId); db.settings = { ...db.settings, ...patch }; saveDemo(db); return true; }
      for (const [key, value] of Object.entries(patch)) {
        const { error } = await sb.from('zen_settings').upsert({ key, value: String(value) });
        if (error) throw error;
      }
      return true;
    }),
  },
};

/** 页面统一使用的数据接口 */
export const api = REMOTE ? remoteApi : localApi;

// 兼容旧调用
export const supabase = sb;
