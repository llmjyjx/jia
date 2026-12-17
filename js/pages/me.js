import { api } from '../data.js';
import { escapeHtml, avatarHTML, toast, confirmBox } from '../utils.js';

const TYPE_LABEL = {
  checkin: { text: '打卡奖励', cls: 'gain' },
  bonus: { text: '全勤奖励', cls: 'gain' },
  like_out: { text: '点赞消耗', cls: 'cost' },
  like_in: { text: '获得打赏', cls: 'gain' },
};

function fmtTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d)) return String(ts).slice(0, 16);
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 我的（头像点击进入）：个人资料 + 积分余额 + 积分明细 + 退出 */
export async function renderMe(mount, ctx, signOut) {
  const [{ data: logs }, { data: profile }] = await Promise.all([
    api.pointLogs.list(ctx.me.id),
    api.auth.profile(ctx.me.id),
  ]);
  const points = profile?.points ?? ctx.me.points ?? 0;
  ctx.me.points = points;
  const list = logs || [];

  mount.innerHTML = `
    <div class="topbar">
      <div><h1>我的 👤</h1><div class="desc">你的每一步，都算数</div></div>
    </div>

    <div class="card me-profile">
      ${avatarHTML(ctx.me, 64)}
      <div class="me-profile-info">
        <div class="me-profile-name">${escapeHtml(ctx.me.display_name || '朋友')}</div>
        <div class="me-profile-mail">${escapeHtml(ctx.me.email || '')}</div>
      </div>
      <div class="me-points-box">
        <div class="me-points-num">✨ ${points}</div>
        <div class="me-points-cap">可用积分</div>
      </div>
    </div>

    <div class="card panel">
      <div class="section-title"><h2>积分明细</h2><span class="hint">共 ${list.length} 条记录</span></div>
      <div id="point-list" class="point-list">
        ${list.length ? list.map(l => {
          const t = TYPE_LABEL[l.type] || { text: l.type || '积分', cls: 'gain' };
          const delta = Number(l.delta) || 0;
          return `<div class="point-row">
            <div class="point-ico ${t.cls}">${t.cls === 'gain' ? '＋' : '－'}</div>
            <div class="point-main">
              <div class="point-type">${t.text}</div>
              <div class="point-note">${escapeHtml(l.note || '')} · ${fmtTime(l.created_at)}</div>
            </div>
            <div class="point-right">
              <div class="point-delta ${delta >= 0 ? 'gain' : 'cost'}">${delta >= 0 ? '+' : ''}${delta}</div>
              <div class="point-balance">余额 ${l.balance}</div>
            </div>
          </div>`;
        }).join('') : '<div class="empty"><div class="empty-emoji">✨</div><h3>还没有积分记录</h3><p class="muted">去首页打卡，就能攒下第一分</p></div>'}
      </div>
    </div>

    <div class="me-actions">
      ${ctx.me.role === 'admin' ? '<a class="btn btn-outline" href="./admin.html">🛡️ 进入管理后台</a>' : ''}
      <button class="btn btn-warn" id="me-logout">退出登录</button>
    </div>`;

  mount.querySelector('#me-logout').onclick = async () => {
    if (!await confirmBox('退出登录？', '下次进来还要再登录一次哦。', '确定退出')) return;
    await signOut();
  };
}
