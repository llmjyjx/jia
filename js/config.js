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

/** 可选：Supabase 管理员 Edge Function 地址 */
export const ADMIN_FUNCTION_URL = '';

/** 兼容旧配置：MODE 未设置时的演示开关 */
export const DEMO_MODE = MODE === 'demo';
