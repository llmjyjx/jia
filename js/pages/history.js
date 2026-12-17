import { api } from '../data.js';
import { todayStr, dateStr, parseDate, addDays, diffDays, daysInMonth, monthLabel, fmtShort, weekdayCN, escapeHtml, toast } from '../utils.js';
import { computeOverview, dayLevel } from '../stats.js';

export async function renderHistory(mount, ctx) {
  const today = todayStr();
  const [{ data: assignments }, { data: projects }, { data: allCheckins }] = await Promise.all([
    api.assignments.listAll(), api.projects.listAll(), api.checkins.listAll(),
  ]);
  const projectMap = Object.fromEntries((projects || []).map(p => [p.id, p]));
  const myProjects = (projects || []).filter(p => (assignments || []).some(a => a.user_id === ctx.me.id && a.project_id === p.id));
  let checkins = (allCheckins || []).filter(c => c.user_id === ctx.me.id);
  const ov = computeOverview(checkins, myProjects.length, today);

  let calMonth = today.slice(0, 7);          // YYYY-MM
  let range = '90';                          // 30 / 90 / year / all
  let selectedDay = today;

  const now = parseDate(today);
  const yearOptions = [];
  for (let y = now.getFullYear(); y >= Math.max(2020, now.getFullYear() - 5); y--) {
    for (let m = 12; m >= 1; m--) yearOptions.push(`${y}-${String(m).padStart(2, '0')}`);
  }

  mount.innerHTML = `
    <div class="topbar">
      <div><h1>走过的路 🗓️</h1><div class="desc">每一颗小点，都是你认真生活过的证据</div></div>
      <div class="topbar-actions"><a class="btn btn-outline btn-sm" href="#/today">← 回到今天</a></div>
    </div>

    <div class="stat-grid">
      <div class="card stat-box"><div class="stat-ico">📅</div><div><div class="num">${ov.year.active}<span style="font-size:13px;color:var(--muted)"> 天</span></div><div class="cap">今年留下脚印</div></div></div>
      <div class="card stat-box"><div class="stat-ico">🌿</div><div><div class="num">${ov.month.pct}%</div><div class="cap">本月完成率</div></div></div>
      <div class="card stat-box"><div class="stat-ico">✨</div><div><div class="num">${ov.total}</div><div class="cap">累计打卡次数</div></div></div>
    </div>

    <div class="card panel">
      <div class="section-title"><h2>筛选记录</h2><span class="hint">想看哪段日子都可以</span></div>
      <div class="form-row">
        <div class="field" style="margin:0"><label>指定年月</label>
          <select class="select" id="f-month">
            <option value="all">全部年月</option>
            ${yearOptions.map(ym => `<option value="${ym}" ${ym === calMonth ? 'selected' : ''}>${monthLabel(ym)}</option>`).join('')}
          </select>
        </div>
        <div class="field" style="margin:0"><label>时间范围</label>
          <select class="select" id="f-range">
            <option value="30">最近 30 天</option>
            <option value="90" selected>最近 90 天</option>
            <option value="year">今年</option>
            <option value="all">全部时间</option>
          </select>
        </div>
      </div>
      <div class="form-row" id="custom-range" style="display:none;margin-top:14px">
        <div class="field" style="margin:0"><label>开始日期</label><input class="input" type="date" id="f-from" value="${addDays(today, -30)}" /></div>
        <div class="field" style="margin:0"><label>结束日期</label><input class="input" type="date" id="f-to" value="${today}" /></div>
      </div>
    </div>

    <div class="card panel">
      <div class="cal-head">
        <div class="cal-nav">
          <button class="icon-btn" id="cal-prev" aria-label="上个月">‹</button>
          <strong id="cal-label">${monthLabel(calMonth)}</strong>
          <button class="icon-btn" id="cal-next" aria-label="下个月">›</button>
        </div>
        <span class="hint muted" style="font-size:12px">点一天看详情</span>
      </div>
      <div class="calendar" id="calendar"></div>
      <div class="cal-legend"><span>少</span><i style="background:#fafbf9;border:1px solid var(--line)"></i><i style="background:#eaf3e9"></i><i style="background:#c9e2cc"></i><i style="background:#96c6a1"></i><span>多</span></div>
      <div class="day-detail" id="day-detail"></div>
    </div>

    <div class="card panel">
      <div class="section-title"><h2>打卡明细</h2><span class="hint" id="list-count"></span></div>
      <div id="history-list"></div>
    </div>`;

  function rangeBounds() {
    const monthSel = document.getElementById('f-month').value;
    if (monthSel !== 'all') {
      const [y, m] = monthSel.split('-').map(Number);
      return { from: `${y}-${String(m).padStart(2, '0')}-01`, to: dateStr(new Date(y, m, 0)), label: monthLabel(monthSel) };
    }
    if (range === '30') return { from: addDays(today, -29), to: today, label: '最近 30 天' };
    if (range === '90') return { from: addDays(today, -89), to: today, label: '最近 90 天' };
    if (range === 'year') return { from: dateStr(new Date(now.getFullYear(), 0, 1)), to: today, label: '今年' };
    return { from: document.getElementById('f-from').value || '0000-01-01', to: document.getElementById('f-to').value || today, label: '自定义范围' };
  }

  function paintCalendar() {
    const [y, m] = calMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1).getDay();
    const total = daysInMonth(y, m);
    let html = ['日', '一', '二', '三', '四', '五', '六'].map(w => `<div class="cal-weekday">${w}</div>`).join('');
    for (let i = 0; i < first; i++) html += '<div class="cal-cell blank"></div>';
    for (let day = 1; day <= total; day++) {
      const ds = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const lv = dayLevel(ov.byDay, ds, myProjects.length);
      html += `<button class="cal-cell l${lv} ${ds === selectedDay ? 'selected' : ''} ${ds > today ? 'future' : ''}" data-day="${ds}">
        <span class="dnum">${day}</span>
        <span style="font-size:10px;opacity:.75">${(ov.byDay[ds]?.size || '') || ''}</span>
      </button>`;
    }
    document.getElementById('calendar').innerHTML = html;
    document.getElementById('cal-label').textContent = monthLabel(calMonth);
    document.querySelectorAll('[data-day]').forEach(b => b.onclick = () => { selectedDay = b.dataset.day; paintCalendar(); paintDetail(); });
  }

  function paintDetail() {
    const items = checkins.filter(c => c.checkin_date === selectedDay);
    const box = document.getElementById('day-detail');
    if (!items.length) {
      box.innerHTML = `<div class="muted" style="font-size:13px">${fmtShort(selectedDay)} ${weekdayCN(selectedDay)} · 这天没有记录，休息也是生活的一部分 🌙</div>`;
      return;
    }
    box.innerHTML = `
      <div style="font-weight:700;margin-bottom:8px">${fmtShort(selectedDay)} ${weekdayCN(selectedDay)} · 完成了 ${items.length} 项</div>
      <div class="du-chips">${items.map(c => `<span class="mini-chip">${escapeHtml(projectMap[c.project_id]?.emoji || '🌱')} ${escapeHtml(projectMap[c.project_id]?.name || '已移除的项目')}</span>`).join('')}</div>`;
  }

  function paintList() {
    const { from, to, label } = rangeBounds();
    const list = checkins.filter(c => c.checkin_date >= from && c.checkin_date <= to)
      .sort((a, b) => b.checkin_date.localeCompare(a.checkin_date));
    const byDate = {};
    list.forEach(c => { (byDate[c.checkin_date] ||= []).push(c); });
    const dates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));
    document.getElementById('list-count').textContent = `${label} · 共 ${list.length} 次打卡 / ${dates.length} 天`;
    const box = document.getElementById('history-list');
    if (!dates.length) {
      box.innerHTML = `<div class="empty"><div class="empty-emoji">🍂</div><h3>这段时间还没有记录</h3><p class="muted">没关系，随时都可以重新开始</p></div>`;
      return;
    }
    box.innerHTML = dates.slice(0, 120).map(day => `
      <div style="padding:12px 4px;border-bottom:1px solid var(--line-soft)">
        <div style="font-weight:700;font-size:13px;margin-bottom:7px">${fmtShort(day)} <span class="muted" style="font-weight:400">${weekdayCN(day)}</span></div>
        <div class="du-chips">${byDate[day].map(c => `<span class="mini-chip">${escapeHtml(projectMap[c.project_id]?.emoji || '🌱')} ${escapeHtml(projectMap[c.project_id]?.name || '已移除的项目')}</span>`).join('')}</div>
      </div>`).join('') + (dates.length > 120 ? `<div class="muted" style="text-align:center;padding:14px;font-size:12px">仅显示最近 120 天，缩小范围可查看更早记录</div>` : '');
  }

  document.getElementById('f-month').onchange = e => {
    calMonth = e.target.value === 'all' ? calMonth : e.target.value;
    paintCalendar(); paintList();
  };
  document.getElementById('f-range').onchange = e => {
    range = e.target.value;
    document.getElementById('custom-range').style.display = 'none';
    paintList();
  };
  document.getElementById('cal-prev').onclick = () => {
    const [y, m] = calMonth.split('-').map(Number);
    const d = new Date(y, m - 2, 1);
    calMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    selectedDay = calMonth + '-01'; paintCalendar(); paintDetail();
  };
  document.getElementById('cal-next').onclick = () => {
    const [y, m] = calMonth.split('-').map(Number);
    const d = new Date(y, m, 1);
    if (d > now) return toast('未来的日子还没到来呢');
    calMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    selectedDay = calMonth + '-01'; paintCalendar(); paintDetail();
  };

  paintCalendar(); paintDetail(); paintList();
}
