// ---------- DOM ----------
export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

export function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ---------- 日期 ----------
export function dateStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayStr() { return dateStr(new Date()); }

export function parseDate(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s, n) {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return dateStr(d);
}

export function diffDays(a, b) {
  return Math.round((parseDate(b) - parseDate(a)) / 86400000);
}

export function daysInMonth(year, month) { // month: 1-12
  return new Date(year, month, 0).getDate();
}

export function monthLabel(ym) {
  const [y, m] = ym.split('-');
  return `${y} 年 ${Number(m)} 月`;
}

export function weekdayCN(dateString) {
  return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][parseDate(dateString).getDay()];
}

export function fmtShort(dateString) {
  const d = parseDate(dateString);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

// ---------- 视觉 ----------
const PALETTE = ['#7fa98c', '#6fa3b8', '#c79a6b', '#9c8cc0', '#d08c8c', '#8aa07a', '#c9a05b', '#7e9bb5'];

export function colorOf(str = '') {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) | 0;
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export function initials(name = '') {
  const s = String(name).trim();
  return s ? [...s].slice(-2).join('') : '友';
}

export function avatarHTML(profile, size = 40, extraClass = '') {
  if (!profile) return `<span class="avatar ${extraClass}" style="--sz:${size}px">?</span>`;
  const av = profile.avatar_url || '';
  const name = profile.display_name || profile.email || '朋友';
  const style = `--sz:${size}px;--av:${colorOf(name + profile.id)}`;
  if (/^https?:\/\//.test(av) || av.startsWith('data:image')) {
    return `<span class="avatar has-img ${extraClass}" style="${style}"><img src="${escapeHtml(av)}" alt="${escapeHtml(name)}" /></span>`;
  }
  const emoji = av.match(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u);
  return `<span class="avatar ${extraClass}" style="${style}">${escapeHtml(emoji ? emoji[0] : initials(name))}</span>`;
}

// ---------- 反馈 ----------
export function toast(message, type = 'ok', duration = 2800) {
  const area = document.getElementById('toast-area');
  if (!area) return;
  const icons = { ok: '✓', warn: '!', err: '×', info: '·' };
  const node = h(`<div class="toast toast-${type}"><span class="toast-icon">${icons[type] || '·'}</span><span>${escapeHtml(message)}</span></div>`);
  area.appendChild(node);
  requestAnimationFrame(() => node.classList.add('show'));
  setTimeout(() => {
    node.classList.remove('show');
    setTimeout(() => node.remove(), 300);
  }, duration);
}

/** 轻量确认弹窗，返回 Promise<boolean> */
export function confirmBox(title, message, okText = '确定') {
  return new Promise(resolve => {
    const root = document.getElementById('modal-root');
    const wrap = h(`
      <div class="modal-backdrop">
        <div class="dialog dialog-sm">
          <div class="dialog-body">
            <div class="dialog-mark">🌿</div>
            <h3>${escapeHtml(title)}</h3>
            <p class="muted">${escapeHtml(message)}</p>
          </div>
          <div class="dialog-actions">
            <button class="btn btn-ghost" data-act="cancel">再想想</button>
            <button class="btn btn-primary" data-act="ok">${escapeHtml(okText)}</button>
          </div>
        </div>
      </div>`);
    root.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('show'));
    const done = (v) => {
      wrap.classList.remove('show');
      setTimeout(() => wrap.remove(), 220);
      resolve(v);
    };
    wrap.querySelector('[data-act="cancel"]').onclick = () => done(false);
    wrap.querySelector('[data-act="ok"]').onclick = () => done(true);
    wrap.addEventListener('click', e => { if (e.target === wrap) done(false); });
  });
}

/** 通用弹窗：content 为 HTML 字符串，返回 { root, close } */
export function openModal(title, contentHtml, opts = {}) {
  const root = document.getElementById('modal-root');
  const wrap = h(`
    <div class="modal-backdrop">
      <div class="dialog ${opts.wide ? 'dialog-wide' : ''}">
        <div class="dialog-head">
          <h3>${escapeHtml(title)}</h3>
          <button class="icon-btn" data-close aria-label="关闭">×</button>
        </div>
        <div class="dialog-body">${contentHtml}</div>
        ${opts.footer || ''}
      </div>
    </div>`);
  root.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('show'));
  const close = () => {
    wrap.classList.remove('show');
    setTimeout(() => wrap.remove(), 220);
  };
  wrap.querySelector('[data-close]').onclick = close;
  wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); }
  });
  return { root: wrap, close };
}

export function progressBar(value, label, sub = '') {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return `
    <div class="progress-item">
      <div class="progress-top"><span class="progress-label">${escapeHtml(label)}</span><span class="progress-value">${pct}%</span></div>
      <div class="progress-track"><div class="progress-fill" style="--pct:${pct}%"></div></div>
      ${sub ? `<div class="progress-sub">${escapeHtml(sub)}</div>` : ''}
    </div>`;
}

export function emptyState(emoji, title, desc) {
  return `<div class="empty"><div class="empty-emoji">${emoji}</div><h3>${escapeHtml(title)}</h3><p class="muted">${escapeHtml(desc)}</p></div>`;
}
