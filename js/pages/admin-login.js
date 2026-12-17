import { api } from '../data.js';
import { h, escapeHtml, toast } from '../utils.js';

/**
 * 管理后台专用登录页（与前台登录完全分离）
 * 账号输入 admin 会自动补全为 admin@zen.app
 * 默认账号 admin / 密码 admin1234
 */
export function renderAdminLogin(mount, onSuccess) {
  const node = h(`
    <div class="admin-login-wrap">
      <div class="admin-login-bg"></div>
      <div class="admin-login-card">
        <div class="admin-login-logo">
          <span class="admin-login-shield">🛡️</span>
          <div>
            <h1>小憩打卡 · 管理后台</h1>
            <p>Administration Console</p>
          </div>
        </div>

        <div class="admin-login-heading">
          <h2>管理员登录</h2>
          <p class="muted">此入口仅限管理员，普通成员请使用前台页面登录</p>
        </div>

        <form id="admin-auth-form" autocomplete="on">
          <div class="field">
            <label>管理员账号</label>
            <input class="input" name="account" type="text" value="admin" placeholder="admin" autocomplete="username" required />
          </div>
          <div class="field">
            <label>密码</label>
            <input class="input" name="password" type="password" value="admin1234" placeholder="管理员密码" autocomplete="current-password" required />
          </div>
          <div class="admin-login-hint">
            默认账号 <b>admin</b> · 默认密码 <b>admin1234</b>
          </div>
          <div class="form-error" id="admin-auth-error"></div>
          <button class="btn btn-primary btn-block" type="submit" id="admin-auth-submit">进入管理后台 →</button>
        </form>

        <a class="admin-login-back" href="./index.html">← 返回打卡前台</a>
      </div>
    </div>`);
  mount.appendChild(node);

  const form = node.querySelector('#admin-auth-form');
  const errBox = node.querySelector('#admin-auth-error');
  const submit = node.querySelector('#admin-auth-submit');

  form.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(form);
    let account = String(fd.get('account') || '').trim();
    const password = String(fd.get('password') || '');
    // admin -> admin@zen.app
    if (account && !account.includes('@')) account += '@zen.app';

    errBox.textContent = '';
    submit.disabled = true;
    submit.textContent = '正在验证…';
    const res = await api.auth.signIn(account, password);
    submit.disabled = false;
    submit.textContent = '进入管理后台 →';
    if (res.error) {
      errBox.textContent = res.error.message?.includes('Invalid')
        ? '账号或密码不正确'
        : (res.error.message || '登录失败，请重试');
      return;
    }

    // 二次校验：必须是管理员
    const uid = res.data?.user?.id;
    if (uid) {
      const { data: profile, error: pe } = await api.auth.profile(uid);
      if (pe) { errBox.textContent = pe.message; return; }
      if (!profile || profile.role !== 'admin') {
        errBox.textContent = '该账号没有管理员权限，已为你退出登录';
        await api.auth.signOut();
        return;
      }
    }
    toast('欢迎回来，管理员 🛡️');
    onSuccess();
  };
}
