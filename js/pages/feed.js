import { api } from '../data.js';
import { escapeHtml, avatarHTML, toast } from '../utils.js';

function fmtTime(ts) {
  const d = new Date(ts);
  if (isNaN(d)) return String(ts || '').slice(5, 16);
  const p = n => String(n).padStart(2, '0');
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const hm = `${p(d.getHours())}:${p(d.getMinutes())}`;
  return sameDay ? `今天 ${hm}` : `${p(d.getMonth()+1)}-${p(d.getDate())} ${hm}`;
}
function fmtVal(v) { return v == null ? '—' : (Number.isInteger(v) ? String(v) : Number(v).toFixed(1)); }

/** 一起吧：所有人打卡动态，按最新时间倒序，滚动加载，可点赞 */
export async function renderFeed(mount, ctx) {
  const [{ data: likes }, { data: settings }] = await Promise.all([api.likes.listAll(), api.settings.get()]);
  const myLikes = new Set((likes || []).filter(l => l.from_user === ctx.me.id).map(l => l.checkin_id));
  const pageSize = 15;
  let offset = 0;
  let items = [];
  let loading = false;
  let noMore = false;

  mount.innerHTML = `
    <div class="topbar">
      <div><h1>一起吧 🌱</h1><div class="desc">看看大家今天都在坚持什么 · 点赞会消耗 1 分，扣手续费后到对方账户</div></div>
    </div>
    <div class="feed-list" id="feed-list"></div>
    <div class="feed-sentinel" id="feed-sentinel"><span class="muted">继续往下滑，加载更多…</span></div>`;

  const listEl = mount.querySelector('#feed-list');
  const sentinel = mount.querySelector('#feed-sentinel');

  function row(c) {
    const liked = myLikes.has(c.id);
    const u = c.user;
    const p = c.project;
    return `<div class="feed-row" data-cid="${escapeHtml(c.id)}">
      ${avatarHTML(u || { id: c.user_id, display_name: '成员', avatar_url: '🌱' }, 42)}
      <div class="feed-body">
        <div class="feed-line1">
          <span class="feed-name">${escapeHtml(u?.display_name || '成员')}</span>
          <span class="feed-time">${fmtTime(c.created_at)}</span>
        </div>
        <div class="feed-line2">打卡了 <b>${escapeHtml(p?.name || '已移除的项目')}</b></div>
        <div class="feed-line3">
          <span class="feed-value">${fmtVal(c.value)} <small>${escapeHtml(p?.unit || '')}</small></span>
          <button class="like-btn ${liked ? 'liked' : ''}" data-like="${escapeHtml(c.id)}" ${liked ? 'disabled' : ''}>
            ${liked ? '❤️ 已赞' : '🤍 点赞'} ${c.like_count ? `<span class="like-count">${c.like_count}</span>` : ''}
          </button>
        </div>
      </div>
    </div>`;
  }

  function paint() {
    listEl.innerHTML = items.length
      ? items.map(row).join('')
      : `<div class="empty"><div class="empty-emoji">🌱</div><h3>还没有人打卡</h3><p class="muted">第一个来记录吧</p></div>`;
    listEl.querySelectorAll('[data-like]').forEach(btn => {
      btn.onclick = async () => {
        const cid = btn.dataset.like;
        btn.disabled = true;
        const { data, error } = await api.likes.add(cid);
        if (error) { toast(error.message, 'err'); btn.disabled = false; return; }
        myLikes.add(cid);
        const rowEl = btn.closest('.feed-row');
        const c = items.find(x => x.id === cid);
        if (c) c.like_count = (c.like_count || 0) + 1;
        btn.className = 'like-btn liked';
        btn.innerHTML = `❤️ 已赞 <span class="like-count">${c?.like_count || 1}</span>`;
        ctx.me.points = data?.myBalance ?? ctx.me.points;
        toast(`点赞成功，对方收到 ${data?.reward ?? 0.97} 分 ❤️`);
      };
    });
    if (noMore) sentinel.innerHTML = '<span class="muted">— 没有更多了 —</span>';
  }

  async function loadMore() {
    if (loading || noMore) return;
    loading = true;
    const { data, error } = await api.feed.list(pageSize, offset);
    loading = false;
    if (error) { toast(error.message, 'err'); return; }
    if (!data || data.length < pageSize) noMore = true;
    items = items.concat(data || []);
    offset += (data || []).length;
    paint();
  }

  const io = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) loadMore();
  }, { rootMargin: '120px' });
  io.observe(sentinel);
  await loadMore();
}
