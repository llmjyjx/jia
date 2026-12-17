import { api } from '../data.js';
import { escapeHtml, toast, todayStr, dateStr, parseDate, addDays, weekdayCN, fmtShort } from '../utils.js';

function fmtVal(v) { return v == null ? '—' : (Number.isInteger(v) ? String(v) : Number(v).toFixed(1)); }
function dayOf(c) { return String(c.checkin_date || c.created_at || '').slice(0, 10); }

/**
 * 历史打卡记录：按日期倒序列出每天；当天有打卡=绿色✓，未打卡=淡红；
 * 点击某天进入「当日详情」（日期 / 项目 / 数值 / 单位）。
 */
export async function renderHistory(mount, ctx) {
  const [{ data: assignments }, { data: projects }, { data: allCheckins }] = await Promise.all([
    api.assignments.listAll(), api.projects.listAll(), api.checkins.listAll(),
  ]);
  const myProjects = (projects || []).filter(p => (assignments || []).some(a => a.user_id === ctx.me.id && a.project_id === p.id));
  const projectMap = Object.fromEntries((projects || []).map(p => [p.id, p]));
  const mine = (allCheckins || []).filter(c => c.user_id === ctx.me.id);

  // 生成最近 60 天的日期轴（含今天），倒序
  const today = todayStr();
  const days = [];
  for (let i = 0; i < 60; i++) days.push(addDays(today, -i));
  const byDay = {};
  mine.forEach(c => { (byDay[dayOf(c)] ||= []).push(c); });

  let view = 'list'; // list | detail
  let detailDay = null;

  mount.innerHTML = `
    <div class="topbar">
      <div><h1 id="hist-title">历史记录 🗓️</h1><div class="desc" id="hist-desc">按时间倒序 · 点某一天看当天详情</div></div>
      <div class="topbar-actions"><button class="btn btn-outline btn-sm" id="hist-back" style="display:none">← 返回列表</button></div>
    </div>
    <div id="hist-zone"></div>`;

  const zone = mount.querySelector('#hist-zone');
  const title = mount.querySelector('#hist-title');
  const desc = mount.querySelector('#hist-desc');
  const backBtn = mount.querySelector('#hist-back');

  function paintList() {
    view = 'list'; backBtn.style.display = 'none';
    title.textContent = '历史记录 🗓️';
    desc.textContent = '按时间倒序 · 点某一天看当天详情';
    const doneDays = days.filter(d => (byDay[d] || []).length).length;
    zone.innerHTML = `
      <div class="stat-grid">
        <div class="card stat-box"><div class="stat-ico">📅</div><div><div class="num">${doneDays}<span style="font-size:13px;color:var(--muted)"> 天</span></div><div class="cap">近 60 天打卡</div></div></div>
        <div class="card stat-box"><div class="stat-ico">✨</div><div><div class="num">${mine.length}</div><div class="cap">累计打卡次数</div></div></div>
        <div class="card stat-box"><div class="stat-ico">🎯</div><div><div class="num">${myProjects.length}</div><div class="cap">我的项目</div></div></div>
      </div>
      <div class="card panel">
        <div class="section-title"><h2>打卡日历列表</h2><span class="hint">绿色✓ 已打卡 · 淡红 未打卡</span></div>
        <div class="hist-legend"><span><i class="lg done"></i>已打卡</span><span><i class="lg miss"></i>未打卡</span><span><i class="lg future"></i>未来</span></div>
        <div class="hist-list">
          ${days.map(d => {
            const items = byDay[d] || [];
            const future = d > today;
            const cls = future ? 'future' : (items.length ? 'done' : 'miss');
            const mark = future ? '·' : (items.length ? '✓' : '×');
            const sub = items.length
              ? `${items.length} 项 · ${items.map(c => fmtVal(c.value) + (projectMap[c.project_id]?.unit || '')).join(' / ')}`
              : (future ? '还没到' : '这天休息');
            return `<button class="hist-row ${cls}" data-day="${d}" ${future ? 'disabled' : ''}>
              <span class="hist-mark">${mark}</span>
              <span class="hist-date">${fmtShort(d)} <small>${weekdayCN(d)}</small></span>
              <span class="hist-sub">${escapeHtml(sub)}</span>
              <span class="hist-arrow">›</span>
            </button>`;
          }).join('')}
        </div>
      </div>`;
    zone.querySelectorAll('[data-day]').forEach(b => {
      if (b.disabled) return;
      b.onclick = () => { detailDay = b.dataset.day; paintDetail(); };
    });
  }

  function paintDetail() {
    view = 'detail'; backBtn.style.display = '';
    title.textContent = `${fmtShort(detailDay)} 打卡详情`;
    desc.textContent = `${detailDay} · ${weekdayCN(detailDay)}`;
    const items = byDay[detailDay] || [];
    zone.innerHTML = `
      <div class="card panel">
        <div class="detail-date">📅 ${detailDay} · ${weekdayCN(detailDay)}</div>
        <div class="section-title"><h2>当日打卡明细</h2><span class="hint">共 ${items.length} 项</span></div>
        ${items.length ? `
          <div class="table-wrap"><table class="data detail-table">
            <thead><tr><th>打卡项目</th><th>数值</th><th>单位</th><th>时间</th></tr></thead>
            <tbody>${items.map(c => {
              const p = projectMap[c.project_id];
              const t = String(c.created_at || '').slice(11, 16);
              return `<tr>
                <td><span class="detail-emoji">${escapeHtml(p?.emoji || '🌱')}</span> ${escapeHtml(p?.name || '已移除的项目')}</td>
                <td><b>${fmtVal(c.value)}</b></td>
                <td>${escapeHtml(p?.unit || '—')}</td>
                <td class="muted">${escapeHtml(t)}</td>
              </tr>`;
            }).join('')}</tbody>
          </table></div>`
        : `<div class="empty"><div class="empty-emoji">🍂</div><h3>这天没有打卡</h3><p class="muted">休息也是生活的一部分</p></div>`}
      </div>`;
  }

  backBtn.onclick = paintList;
  paintList();
}
