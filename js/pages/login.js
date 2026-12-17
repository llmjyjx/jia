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
          <p class="sub" id="login-sub">登录后在自己的小角落里继续记录吧</p>

          <div class="login-tabs">
            <button class="active" data-tab="in">登录</button>
            <button data-tab="up">注册</button>
          </div>

          <form id="auth-form">
            <div class="field" id="name-field" style="display:none">
              <label>怎么称呼你</label>
              <input class="input" name="name" placeholder="例如：小满" autocomplete="nickname" />
            </div>
            <div class="field">
              <label>邮箱</label>
              <input class="input" name="email" type="email" placeholder="you@example.com" required autocomplete="email" />
            </div>
            <div class="field">
              <label>密码</label>
              <input class="input" name="password" type="password" placeholder="至少 6 位" minlength="6" required autocomplete="current-password" />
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

  let mode = 'in';
  const form = node.querySelector('#auth-form');
  const errBox = node.querySelector('#auth-error');
  const submit = node.querySelector('#auth-submit');
  const nameField = node.querySelector('#name-field');

  node.querySelectorAll('.login-tabs button').forEach(btn => {
    btn.onclick = () => {
      mode = btn.dataset.tab;
      node.querySelectorAll('.login-tabs button').forEach(b => b.classList.toggle('active', b === btn));
      nameField.style.display = mode === 'up' ? '' : 'none';
      node.querySelector('#login-title').textContent = mode === 'up' ? '一起开始吧' : '欢迎回来';
      node.querySelector('#login-sub').textContent = mode === 'up' ? '给自己起个名字，慢慢记录' : '登录后在自己的小角落里继续记录吧';
      submit.textContent = mode === 'up' ? '创建小角落 →' : '轻轻登录 →';
      errBox.textContent = '';
    };
  });

  form.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(form);
    const email = String(fd.get('email') || '').trim();
    const password = String(fd.get('password') || '');
    const name = String(fd.get('name') || '').trim();
    errBox.textContent = '';
    submit.disabled = true;
    submit.textContent = '请稍等…';
    const res = mode === 'up'
      ? await api.auth.signUp(email, password, name)
      : await api.auth.signIn(email, password);
    submit.disabled = false;
    submit.textContent = mode === 'up' ? '创建小角落 →' : '轻轻登录 →';
    if (res.error) { errBox.textContent = res.error.message; return; }
    toast(mode === 'up' ? '欢迎加入 🌿' : '回来啦，今天也要轻松一点');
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
