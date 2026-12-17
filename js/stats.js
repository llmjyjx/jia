import { dateStr, parseDate, addDays, diffDays, daysInMonth } from './utils.js';

/** 把打卡记录整理成 { 日期: Set(项目id) } */
export function groupByDay(checkins) {
  const map = {};
  checkins.forEach(c => {
    if (!map[c.checkin_date]) map[c.checkin_date] = new Set();
    map[c.checkin_date].add(c.project_id);
  });
  return map;
}

/** 时间段活跃率：有任意打卡的天数 / 已经过的天数 */
export function activeRate(byDay, from, to) {
  const total = Math.max(1, diffDays(from, to) + 1);
  let active = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (byDay[d]?.size) active++;
  }
  return { pct: Math.round(active / total * 100), active, total };
}

/** 连续打卡天数（今天没打卡则从昨天算起） */
export function streakDays(byDay, today) {
  let day = byDay[today]?.size ? today : addDays(today, -1);
  let n = 0;
  while (byDay[day]?.size) { n++; day = addDays(day, -1); }
  return n;
}

/** 某天的热力等级：0 未打卡 / 1 少量 / 2 一半左右 / 3 基本完成 */
export function dayLevel(byDay, day, projectCount) {
  const done = byDay[day]?.size || 0;
  if (!done || !projectCount) return 0;
  if (done >= projectCount) return 3;
  if (done >= Math.ceil(projectCount / 2)) return 2;
  return 1;
}

export function computeOverview(checkins, projectCount, today = dateStr()) {
  const byDay = groupByDay(checkins);
  const now = parseDate(today);
  const yearStart = dateStr(new Date(now.getFullYear(), 0, 1));
  const monthStart = dateStr(new Date(now.getFullYear(), now.getMonth(), 1));
  return {
    byDay,
    year: activeRate(byDay, yearStart, today),
    month: activeRate(byDay, monthStart, today),
    streak: streakDays(byDay, today),
    total: checkins.length,
    projectCount,
  };
}
