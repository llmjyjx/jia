import { api } from '../data.js';
import { escapeHtml, toast, todayStr, weekdayCN } from '../utils.js';

/**
 * 首页：横向打卡卡片轮播
 * - 中间卡片放大，左右滑动切换
 * - 在中间卡片上按住并下拉 → 出现滚动数字（下拉越多数值越大）
 * - 松手 → 记录该数值的打卡；打卡一项 +1 分，当日全部完成额外 +6 分
 */
export async function renderHome(mount, ctx) {
  const today = todayStr();
  const [{ data: assignments }, { data: projects }, { data: allCheckins }, { data: settings }] = await Promise.all([
    api.assignments.listAll(), api.projects.listAll(), api.checkins.listAll(), api.settings.get(),
  ]);
  const siteName = settings?.site_name || '小憩打卡';
  const myProjects = (projects || []).filter(p => !p.archived &&
    (assignments || []).some(a => a.user_id === ctx.me.id && a.project_id === p.id));
  let checkins = (allCheckins || []).filter(c => c.user_id === ctx.me.id && dayOf(c) === today);

  let active = 0;
  let points = ctx.me.points ?? 0;

  mount.innerHTML = `
    <div class="home-head">
      <div>
        <div class="home-eyebrow">${escapeHtml(siteName)}</div>
        <h1>今天，也轻轻记一笔 🌿</h1>
        <div class="home-date">${today.replaceAll('-', '.')} · ${weekdayCN(today)}</div>
      </div>
    </div>

    <div id="carousel-wrap">
      <div class="home-carousel" id="carousel"></div>
      <div class="pull-reel" id="reel" hidden>
        <div class="reel-num"><span id="reel-val">1</span> <span class="reel-unit" id="reel-unit"></span></div>
      </div>
    </div>

    <div class="home-tip">← 左右滑动切换 · 在中间卡片按住下拉记录数值 →</div>

    <div id="home-stats"></div>`;

  const carousel = mount.querySelector('#carousel');
  const wrap = mount.querySelector('#carousel-wrap');
  const reel = mount.querySelector('#reel');
  const reelVal = mount.querySelector('#reel-val');
  const reelUnit = mount.querySelector('#reel-unit');
  const pointsChip = mount.querySelector('.points-chip');

  function fmtVal(v) { return v == null ? '—' : (Number.isInteger(v) ? String(v) : Number(v).toFixed(1)); }

  function paint() {
    // 积分胶囊
    let chip = mount.querySelector('.points-chip');
    if (!chip) {
      chip = document.createElement('div');
      chip.className = 'points-chip'; chip.id = 'points-chip';
      mount.querySelector('.home-head').appendChild(chip);
    }
    chip.textContent = `✨ ${points}`;

    if (!myProjects.length) {
      carousel.innerHTML = `<div class="empty home-empty" style="width:100%"><div class="empty-emoji">🍃</div><h3>还没有专属打卡项目</h3><p class="muted">等管理员在后台给你分配吧</p></div>`;
      paintStats();
      return;
    }

    const n = myProjects.length;
    const idxs = [(active - 1 + n) % n, active, (active + 1) % n];
    carousel.innerHTML = idxs.map((i, pos) => {
      const p = myProjects[i];
      const done = checkins.find(c => c.project_id === p.id);
      const cls = pos === 1 ? 'center' : (pos === 0 ? 'side left' : 'side right');
      return `<div class="pcard ${cls} ${done ? 'done-today' : ''}" data-idx="${i}" style="--pwash:${p.color || '#7fa98c'}22">
        <div class="pcard-top">
          <div class="pc-emoji-big">${escapeHtml(p.emoji || '🌱')}</div>
          <span class="pc-unit-tag">单位 · ${escapeHtml(p.unit || '次')}</span>
        </div>
        <h2>${escapeHtml(p.name)}</h2>
        <div class="pc-desc">${escapeHtml(p.description || '今天也要好好照顾自己')}</div>
        <div class="pcard-spacer"></div>
        ${done
          ? `<div class="pc-today-val"><span class="lab">今日已记</span><span class="v">${fmtVal(done.value)} <small>${escapeHtml(p.unit || '')}</small></span></div>
             <div class="pc-hint">已完成 ✓ · 下拉可更新数值</div>`
          : `<div class="pc-hint">按住这张卡片<b>向下拉</b>，记录今天的数值</div>`}
      </div>`;
    }).join('');

    bindSwipe();
    paintStats();
  }

  function paintStats() {
    const done = checkins.length;
    const total = myProjects.length;
    const allDone = total > 0 && done >= total;
    mount.querySelector('#home-stats').innerHTML = `
      <div class="card panel">
        <div class="section-title"><h2>今日进度</h2><span class="hint">${done} / ${total} 项</span></div>
        <div class="progress-track" style="height:10px"><div class="progress-fill ${allDone ? 'full' : ''}" style="width:${total ? Math.round(done/total*100) : 0}%"></div></div>
        <div class="home-tip ${allDone ? 'bonus' : ''}" style="text-align:left;margin:12px 0 0">
          ${allDone ? '🎉 今日全部完成，已额外奖励 +6 分！' : '集齐今日全部项目，额外奖励 +6 分'}
        </div>
      </div>`;
  }

  function go(delta) {
    if (!myProjects.length) return;
    active = (active + delta + myProjects.length) % myProjects.length;
    paint();
  }

  function bindSwipe() {
    const centerEl = carousel.querySelector('.pcard.center');
    let sx = 0, sy = 0, lx = 0, val = 1, mode = null, pulling = false;

    wrap.onpointerdown = e => {
      sx = lx = e.clientX; sy = e.clientY;
      mode = null; pulling = false; val = 1;
      wrap.setPointerCapture?.(e.pointerId);
    };
    wrap.onpointermove = e => {
      lx = e.clientX;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (!mode) {
        const onCenter = e.target.closest('.pcard.center');
        if (dy > 16 && Math.abs(dy) > Math.abs(dx) && onCenter) mode = 'pull';
        else if (Math.abs(dx) > 28) mode = 'swipe';
      }
      if (mode === 'pull' && centerEl) {
        e.preventDefault();
        pulling = true;
        val = Math.max(1, Math.round(dy / 14));
        reelVal.textContent = String(val);
        reelUnit.textContent = myProjects[active]?.unit || '';
        reel.hidden = false;
        centerEl.style.transform = `translateY(${Math.min(dy, 70)}px) scale(1.02)`;
      }
    };
    const finish = () => {
      if (mode === 'pull' && pulling) commit(val);
      else if (mode === 'swipe') { const dx = lx - sx; if (Math.abs(dx) > 28) go(dx < 0 ? 1 : -1); else paint(); }
      reel.hidden = true;
      mode = null; pulling = false;
    };
    wrap.onpointerup = finish;
    wrap.onpointercancel = finish;
    carousel.querySelectorAll('.pcard.side').forEach(el => {
      el.onclick = () => go(el.classList.contains('left') ? -1 : 1);
    });
  }

  async function commit(value) {
    const p = myProjects[active];
    const { data, error } = await api.checkins.record(p.id, value);
    if (error) { toast(error.message, 'err'); paint(); return; }
    checkins = checkins.filter(c => c.project_id !== p.id);
    checkins.push({ user_id: ctx.me.id, project_id: p.id, checkin_date: today, value });
    points = data?.balance ?? points;
    ctx.me.points = points;
    const bonus = data?.bonus || 0;
    toast(bonus ? `记下 ${fmtVal(value)} ${p.unit || ''}，全勤 +${bonus} 分 🎉` : `记下 ${fmtVal(value)} ${p.unit || ''}，+1 分 ✨`);
    paint();
  }

  paint();
}

function dayOf(c) { return String(c.checkin_date || c.created_at || '').slice(0, 10); }
