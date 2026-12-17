/**
 * 后端模式：
 *   'demo'     演示模式，数据存在浏览器本地（零配置）
 *   'remote'   自建后端（Node.js + SQLite），部署在 Wispbyte
 *   'supabase' Supabase 后端
 */
export const MODE = 'supabase';

/**
 * 自建后端地址，例如 'http://123.45.67.89:8080'。
 * 若前端也由同一个 Node 服务托管，留空表示同源 '/api'。
 */
export const BACKEND_URL = '';

// ===== Supabase 配置（MODE = 'supabase' 时使用）=====
export const SUPABASE_URL = 'https://fzxkivnukfzgvvnzkksr.supabase.co';
// 使用你提供的 publishable key（新版 Supabase 公开的 anon 等价密钥，可安全放前端）
export const SUPABASE_ANON_KEY = 'sb_publishable_0oHlsgkDR58D4jBhacm6AA_4XMYruVd';

// ===== 免登录：系统自动用这个公共账号静默登录，用户打开即用 =====
// 前端不显示任何登录页；账号自动登录成功 → Supabase 共享数据；
// 若该账号尚未修好（500）→ 自动降级为浏览器本地模式，保证打开一定能用。
export const AUTO_LOGIN_EMAIL = 'admin@zen.app';
export const AUTO_LOGIN_PASSWORD = 'admin1234';

/** 可选：Supabase 管理员 Edge Function 地址 */
export const ADMIN_FUNCTION_URL = '';

/** 兼容旧配置：MODE 未设置时的演示开关 */
export const DEMO_MODE = MODE === 'demo';
