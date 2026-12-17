import { api } from '../data.js';
import { h, escapeHtml, toast, avatarHTML } from '../utils.js';

export function renderLogin(mount, onSuccess) {
  const demo = api.isDemo;
  const node = h(`
    <div class="login-wrap">
      <section class="login-art">
        <div class="login-brand"><span class="leaf">🌿</span><span>小憩打卡</span></div>
        <div>
          <h1>把每一天，<br/>过成<em>喜欢的样子</em>。</h1>
          <p>不追赶，不苛责。喝杯水、翻几页书、早一点睡——小小的坚持，会慢慢长成你喜欢的自己。</p>
        </div>
        <div class="login-quote">“慢慢来，比较快。”</div>
        <div class="login-plants">🪴</div>
      </section>

      <section class="login-panel">
        <div class="login-card">
          <h2 id="login-title">欢迎回来</h2>
          <p class="sub" id="login-sub">账号由管理员统一分配，如需账号请联系管理员</p>

          <form id="auth-form">
            <div class="field">
              <label>账号</label>
              <input class="input" name="email" type="text" placeholder="账号，如 admin 或邮箱" required autocomplete="username" />
            </div>
            <div class="field">
              <label>密码</label>
              <input class="input" name="password" type="password" placeholder="输入管理员分配的密码" minlength="6" required autocomplete="current-password" />
            </div>
            <div class="form-error" id="auth-error"></div>
            <button class="btn btn-primary btn-block" type="submit" id="auth-submit">轻轻登录 →</button>
          </form>

          ${demo ? `
          <div class="demo-hint">
            <div class="label">演示模式 · 点一下即可进入（密码随意）</div>
            <div class="demo-users" id="demo-users"></div>
          </div>` : ''}
        </div>
      </section>
    </div>`);
  mount.appendChild(node);

  const form = node.querySelector('#auth-form');
  const errBox = node.querySelector('#auth-error');
  const submit = node.querySelector('#auth-submit');

  form.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(form);
    const email = String(fd.get('email') || '').trim();
    const password = String(fd.get('password') || '');
    errBox.textContent = '';
    submit.disabled = true;
    submit.textContent = '请稍等…';
    const res = await api.auth.signIn(email, password);
    submit.disabled = false;
    submit.textContent = '轻轻登录 →';
    if (res.error) { errBox.textContent = res.error.message; return; }
    toast('回来啦，今天也要轻松一点');
    onSuccess();
  };

  if (demo) {
    api.profiles.listAll().then(({ data }) => {
      const box = node.querySelector('#demo-users');
      if (!box || !data) return;
      box.innerHTML = data.map(u => `
        <button class="btn btn-outline btn-sm" data-email="${escapeHtml(u.email)}">
          ${avatarHTML(u, 22)} ${escapeHtml(u.display_name)}${u.role === 'admin' ? ' · 管理' : ''}
        </button>`).join('');
      box.querySelectorAll('button').forEach(b => {
        b.onclick = async () => {
          const { error } = await api.auth.signIn(b.dataset.email, 'demo1234');
          if (error) return toast(error.message, 'err');
          toast(`欢迎，${data.find(u => u.email === b.dataset.email)?.display_name} 🌿`);
          onSuccess();
        };
      });
    });
  }
}
