import { api } from '../data.js';
import { todayStr, addDays, dateStr, parseDate, weekdayCN, fmtShort, escapeHtml, toast, progressBar, emptyState } from '../utils.js';
import { computeOverview, dayLevel } from '../stats.js';

export async function renderToday(mount, ctx) {
  const today = todayStr();
  const [{ data: assignments }, { data: projects }, { data: allCheckins }] = await Promise.all([
    api.assignments.listAll(), api.projects.listAll(), api.checkins.listAll(),
  ]);
  let myProjects = (projects || []).filter(p => !p.archived && (assignments || []).some(a => a.user_id === ctx.me.id && a.project_id === p.id));
  let checkins = (allCheckins || []).filter(c => c.user_id === ctx.me.id);
  const d = parseDate(today);

  mount.innerHTML = `
    <div class="topbar">
      <div>
        <h1>今天，也慢慢来 🌤️</h1>
        <div class="desc">${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · ${weekdayCN(today)} · 做到了就点一下，没做到也没关系</div>
      </div>
      <div class="topbar-actions">
        <a class="btn btn-outline btn-sm" href="#/history">看看走过的路 →</a>
      </div>
    </div>
    <div id="zone-stats"></div>
    <div id="zone-today"></div>
    <div id="zone-week"></div>`;

  function paintStats() {
    if (!document.getElementById('zone-stats')) return;
    const ov = computeOverview(checkins, myProjects.length, today);
    const doneToday = checkins.filter(c => c.checkin_date === today).length;
    document.getElementById('zone-stats').innerHTML = `
      <div class="stat-grid">
        <div class="card stat-box"><div class="stat-ico">🔥</div><div><div class="num">${ov.streak}<span style="font-size:13px;font-weight:600"> 天</span></div><div class="cap">连续记录</div></div></div>
        <div class="card stat-box"><div class="stat-ico">✨</div><div><div class="num">${ov.total}</div><div class="cap">累计打卡次数</div></div></div>
        <div class="card stat-box"><div class="stat-ico">🌱</div><div><div class="num">${doneToday}<span style="font-size:13px;color:var(--muted)">/${myProjects.length}</span></div><div class="cap">今天完成</div></div></div>
      </div>
      <div class="card panel">
        <div class="section-title"><h2>一步一步，已经走了很远</h2><span class="hint">按「有打卡的天数」计算</span></div>
        <div class="progress-grid">
          ${progressBar(ov.year.pct, '今年完成率', `${ov.year.active} / ${ov.year.total} 天留下脚印`)}
          ${progressBar(ov.month.pct, '本月完成率', `${ov.month.active} / ${ov.month.total} 天留下脚印`)}
        </div>
      </div>`;
  }

  function paintToday() {
    if (!document.getElementById('zone-today')) return;
    const doneToday = checkins.filter(c => c.checkin_date === today);
    const pct = myProjects.length ? Math.round(doneToday.length / myProjects.length * 100) : 0;
    const cards = myProjects.length ? myProjects.map(p => {
      const done = doneToday.some(c => c.project_id === p.id);
      const days = checkins.filter(c => c.project_id === p.id).length;
      return `
        <div class="project-card ${done ? 'done' : ''}" data-pid="${p.id}" style="--pc:${p.color || '#7fa98c'};--pwash:${p.color || '#7fa98c'}22">
          <div class="pc-top">
            <div class="pc-emoji">${escapeHtml(p.emoji || '🌱')}</div>
            <div><h3>${escapeHtml(p.name)}</h3><div class="pc-desc">${escapeHtml(p.description || '轻轻一点就好')}</div></div>
          </div>
          <div class="pc-foot">
            <button class="check-btn ${done ? 'checked' : ''}" data-toggle="${p.id}">
              <span class="tick">${done ? '✓' : '○'}</span>${done ? '今天完成啦' : '点一下打卡'}
            </button>
            <span class="pc-streak">累计 ${days} 次</span>
          </div>
        </div>`;
    }).join('') : emptyState('🍃', '还没有专属项目', ctx.me.role === 'admin' ? '去「打卡项目」里添加并分配给自己吧' : '等管理员给你分配小目标吧');

    document.getElementById('zone-today').innerHTML = `
      <div class="card panel">
        <div class="today-head">
          <div class="today-ring" style="--deg:${pct * 3.6}deg"><span>${pct}%</span></div>
          <div><h2>今日打卡项目</h2><p>${myProjects.length ? `完成 ${doneToday.length} / ${myProjects.length} 项 · 随心就好，不必完美` : '先给自己定个小目标'}</p></div>
        </div>
        <div class="project-grid">${cards}</div>
      </div>`;

    document.querySelectorAll('[data-toggle]').forEach(btn => {
      btn.onclick = async e => {
        const pid = btn.dataset.toggle;
        const card = btn.closest('.project-card');
        const { data: nowDone, error } = await api.checkins.toggle(ctx.me.id, pid, today);
        if (error) return toast(error.message, 'err');
        if (nowDone) {
          checkins.push({ id: 'tmp' + Date.now(), user_id: ctx.me.id, project_id: pid, checkin_date: today });
          sparkle(e.clientX, e.clientY);
          toast('记下啦，真棒 ✨');
        } else {
          checkins = checkins.filter(c => !(c.project_id === pid && c.checkin_date === today));
          toast('已取消今天的打卡');
        }
        paintStats(); paintToday(); paintWeek();
      };
    });
  }

  function paintWeek() {
    if (!document.getElementById('zone-week')) return;
    const ov = computeOverview(checkins, myProjects.length, today);
    const days = [];
    for (let i = 6; i >= 0; i--) days.push(addDays(today, -i));
    document.getElementById('zone-week').innerHTML = `
      <div class="card panel">
        <div class="section-title"><h2>最近七天</h2><span class="hint">深浅只是记录，不是评判</span></div>
        <div class="week-strip">${days.map(day => {
          const lv = dayLevel(ov.byDay, day, myProjects.length);
          const dd = parseDate(day);
          return `<div class="week-day ${day === today ? 'today' : ''}">
            <div class="wd">${weekdayCN(day)}</div>
            <div class="dot ${lv ? 'l' + Math.min(lv, 2) : ''}"></div>
            <div class="dd">${dd.getDate()}</div>
          </div>`;
        }).join('')}</div>
      </div>`;
  }

  function sparkle(x, y) {
    for (let i = 0; i < 7; i++) {
      const s = document.createElement('span');
      s.className = 'sparkle';
      s.textContent = ['✨', '🌿', '·'][i % 3];
      s.style.left = x + 'px'; s.style.top = y + 'px';
      s.style.setProperty('--dx', ((Math.random() - .5) * 90) + 'px');
      s.style.setProperty('--dy', (-30 - Math.random() * 60) + 'px');
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 750);
    }
  }

  paintStats(); paintToday(); paintWeek();
}
