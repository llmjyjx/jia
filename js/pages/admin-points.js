import { api } from '../data.js';
import { escapeHtml, toast } from '../utils.js';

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

/** 管理端 · 积分列表：时间 / 姓名 / 积分数量 / 类型 / 余额 */
export async function renderAdminPoints(mount, ctx) {
  const [{ data: logs }, { data: users }] = await Promise.all([api.pointLogs.list(), api.profiles.listAll()]);
  const uMap = Object.fromEntries((users || []).map(u => [u.id, u]));
  const list = logs || [];

  mount.innerHTML = `
    <div class="topbar">
      <div><h1>积分列表 ✨</h1><div class="desc">全部积分流动记录 · 共 ${list.length} 条</div></div>
    </div>
    <div class="card panel">
      <div class="table-wrap"><table class="data">
        <thead><tr><th>时间</th><th>姓名</th><th>积分数量</th><th>类型</th><th>余额</th></tr></thead>
        <tbody>${list.map(l => {
          const t = TYPE_LABEL[l.type] || { text: l.type || '积分', cls: 'gain' };
          const delta = Number(l.delta) || 0;
          return `<tr>
            <td class="muted">${fmtTime(l.created_at)}</td>
            <td>${escapeHtml(uMap[l.user_id]?.display_name || '成员')}</td>
            <td><b class="${delta >= 0 ? 'gain-text' : 'cost-text'}">${delta >= 0 ? '+' : ''}${delta}</b></td>
            <td><span class="tag ${t.cls === 'gain' ? 'tag-admin' : 'tag-user'}">${t.text}</span></td>
            <td>${l.balance}</td>
          </tr>`;
        }).join('') || '<tr><td colspan="5" class="muted" style="text-align:center;padding:30px">还没有积分记录</td></tr>'}</tbody>
      </table></div>
    </div>`;
}
