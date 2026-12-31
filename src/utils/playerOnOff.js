import { minimumAppearances } from './attendance.js';

const TEAMS = ['红队', '黑队'];
const identity = p => JSON.stringify([p.team, String(p.number ?? ''), p.name ?? p.player ?? '']);
const secondsOf = p => (p.totalTime || 0) + (p.currentTime || 0);
const rate = (points, seconds) => seconds > 0 ? points * 60 / seconds : null;

export function onOffRates(stats) {
  const onForRate = rate(stats.onFor, stats.onSeconds);
  const onAgainstRate = rate(stats.onAgainst, stats.onSeconds);
  const offForRate = rate(stats.offFor, stats.offSeconds);
  const offAgainstRate = rate(stats.offAgainst, stats.offSeconds);
  const onNetRate = onForRate === null ? null : onForRate - onAgainstRate;
  const offNetRate = offForRate === null ? null : offForRate - offAgainstRate;
  return { ...stats, onForRate, onAgainstRate, offForRate, offAgainstRate, onNetRate, offNetRate,
    netDifference: onNetRate === null || offNetRate === null ? null : onNetRate - offNetRate };
}

// 分钟按开停表区间与换人区间的交集回放，不能用 gameTime（含暂停的墙钟时间）。
export function analyzePlayerOnOff(data, { asOf } = {}) {
  const game = data?.game?.[0];
  if (!game) return { byName: new Map(), warnings: [], error: '缺少比赛记录' };
  const original = data.details || [];
  const events = original.filter(e => Number.isFinite(e.timestamp)).slice().sort((a, b) => a.timestamp - b.timestamp);
  const roster = new Map((game.players || []).map(p => [identity(p), { team: p.team, name: p.name, active: p.isPlaying === true }]));
  const seen = new Set();
  for (const e of events) {
    if (!TEAMS.includes(e.team) || !e.player) continue;
    const key = identity(e);
    if (!roster.has(key)) roster.set(key, { team: e.team, name: e.player, active: false });
    if ((e.type === 'sub-in' || e.type === 'sub-out') && !seen.has(key)) {
      roster.get(key).active = e.type === 'sub-out';
      seen.add(key);
    }
  }
  const totals = new Map([...roster.keys()].map(key => [key, { seconds: 0, for: 0, against: 0 }]));
  const scores = { '红队': 0, '黑队': 0 };
  const warnings = new Set();
  let error = original.length !== events.length ? '存在无效事件时间' : '';
  let running = false;
  let previous = events[0]?.timestamp ?? 0;
  let durationSeconds = 0;
  let starts = 0;
  function accumulate(timestamp) {
    const elapsed = Math.max(0, (timestamp - previous) / 1000);
    if (running) {
      durationSeconds += elapsed;
      for (const [key, p] of roster) if (p.active) totals.get(key).seconds += elapsed;
    }
    previous = timestamp;
  }
  for (const e of events) {
    accumulate(e.timestamp);
    const key = identity(e);
    if (e.type === 'game-start') {
      starts++;
      if (running) warnings.add('重复开表已按连续计时处理');
      running = true;
    } else if (e.type === 'game-pause') running = false;
    else if (e.type === 'sub-in' && roster.has(key)) roster.get(key).active = true;
    else if ((e.type === 'sub-out' || e.type === 'player-remove') && roster.has(key)) roster.get(key).active = false;
    else if (e.type === 'score' && TEAMS.includes(e.team)) {
      const value = Number(e.value);
      if (!Number.isFinite(value)) { error = '存在无效得分记录'; continue; }
      if (!running) error = '存在停表期间的得分，无法可靠匹配分钟';
      if (value < 0) warnings.add('扣分修正按记录时刻的在场名单归属');
      scores[e.team] += value;
      for (const team of TEAMS) if ([...roster.values()].filter(p => p.active && p.team === team).length !== 5) warnings.add('个别得分时刻的在场名单不足或超过5人');
      for (const [playerKey, p] of roster) if (p.active) totals.get(playerKey)[p.team === e.team ? 'for' : 'against'] += value;
    }
  }
  if (game.isGameRunning && running) {
    const end = Number.isFinite(asOf) ? asOf : game.lastUpdateTime;
    if (Number.isFinite(end) && end >= previous) accumulate(end);
  } else if (running) error = '缺少结束停表记录';
  if (!starts || durationSeconds <= 0) error = '缺少有效开停表记录';
  if (TEAMS.some(team => scores[team] !== (game.teamScores?.[team] || 0))) error = '得分明细与最终比分不一致';
  const byName = new Map();
  const counts = new Map();
  for (const p of game.players || []) counts.set(p.name, (counts.get(p.name) || 0) + 1);
  for (const p of game.players || []) {
    const recorded = secondsOf(p);
    const t = totals.get(identity(p));
    let reason = error;
    if (!TEAMS.includes(p.team) || !t) reason ||= '无法识别球员队伍';
    if (counts.get(p.name) > 1) reason ||= '同场存在重名球员';
    if (!seen.has(identity(p)) && recorded > 0) reason ||= '缺少该球员换人记录';
    if (t && Math.abs(t.seconds - recorded) > 10) reason ||= '回放时长与记录相差超过10秒';
    if (t && Number.isFinite(p.plusMinus) && t.for - t.against !== p.plusMinus) reason ||= '回放得失分与正负值不一致';
    if (!recorded || !t?.seconds) reason ||= '本场未上场';
    const opponent = p.team === '红队' ? '黑队' : '红队';
    byName.set(p.name, onOffRates({ name: p.name, number: String(p.number ?? ''), team: p.team, participated: recorded > 0, available: !reason, reason,
      onSeconds: t?.seconds ?? 0, offSeconds: Math.max(0, durationSeconds - (t?.seconds ?? 0)),
      onFor: t?.for ?? 0, onAgainst: t?.against ?? 0,
      offFor: scores[p.team] - (t?.for ?? 0), offAgainst: scores[opponent] - (t?.against ?? 0),
      warnings: [...warnings], games: 1, excludedGames: 0,
    }));
  }
  return { byName, warnings: [...warnings], error, durationSeconds, isLive: Boolean(game.isGameRunning) };
}

// 只合并本人实际出场的比赛；不在场对照来自这些比赛中的替补时间。
export function aggregatePlayerOnOff(analyses, name) {
  const result = { name, onSeconds: 0, offSeconds: 0, onFor: 0, onAgainst: 0, offFor: 0, offAgainst: 0, games: 0, excludedGames: 0 };
  const warnings = new Set();
  const numbers = new Set();
  for (const analysis of analyses) {
    const p = analysis.byName.get(name);
    if (!p || !p.participated) continue;
    if (p.number !== undefined && p.number !== '') numbers.add(String(p.number));
    if (!p.available) { result.excludedGames++; continue; }
    result.games++;
    for (const key of ['onSeconds', 'offSeconds', 'onFor', 'onAgainst', 'offFor', 'offAgainst']) result[key] += p[key];
    for (const warning of p.warnings) warnings.add(warning);
  }
  return onOffRates({ ...result, number: [...numbers].sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true })).join(', '), available: result.games > 0, reason: result.games ? '' : '暂无可核对的出场记录', warnings: [...warnings] });
}

export const CAREER_IMPACT_MIN_GAMES = 5;
export const CAREER_IMPACT_MIN_SECONDS = 60 * 60;
export const CAREER_IMPACT_DESCRIPTION = '生涯净影响＝在场净得分/min－不在场净得分/min，涵盖全部已收录普通比赛。不在场仅取本人出场比赛中的替补时段。按显示的三位小数排名，并列名次跳号；生涯榜要求实际出场达到全部普通比赛的10%。有效样本少于5场或在场、离场任一不足60分钟标为小样本。这是同场对照，也受队友和对手影响。';

export function rankCareerOnOff(analyses, totalGames = analyses.length) {
  const minimum = minimumAppearances(totalGames);
  const names = new Set(analyses.flatMap(a => [...a.byName.keys()]));
  const rows = [...names].map(name => {
    const stats = aggregatePlayerOnOff(analyses, name);
    // 出勤看实际出场，净影响仅合并通过核对的场次。
    const appearances = stats.games + stats.excludedGames;
    return { ...stats, appearances, qualified: appearances >= minimum,
      impactValue: stats.available && Number.isFinite(stats.netDifference) ? Number(stats.netDifference.toFixed(3)) : null,
      smallSample: stats.games < CAREER_IMPACT_MIN_GAMES || Math.min(stats.onSeconds, stats.offSeconds) < CAREER_IMPACT_MIN_SECONDS,
    };
  }).sort((a, b) => {
    if (a.qualified !== b.qualified) return a.qualified ? -1 : 1;
    if (a.impactValue === null || b.impactValue === null) return a.impactValue === b.impactValue ? a.name.localeCompare(b.name, 'zh-CN') : a.impactValue === null ? 1 : -1;
    return b.impactValue - a.impactValue || b.games - a.games || a.name.localeCompare(b.name, 'zh-CN');
  });
  let previousValue;
  let previousRank;
  return rows.map((row, index) => {
    if (!row.qualified || row.impactValue === null) return { ...row, impactRank: null };
    const impactRank = row.impactValue === previousValue ? previousRank : index + 1;
    previousValue = row.impactValue;
    previousRank = impactRank;
    return { ...row, impactRank };
  });
}

export function sortCareerRows(rows, { prop, order }) {
  if (!prop || !order) return rows;
  const direction = order === 'ascending' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (a.qualified !== b.qualified) return a.qualified ? -1 : 1;
    if (!a.qualified) return 0;
    const av = a[prop], bv = b[prop];
    if (!Number.isFinite(av) || !Number.isFinite(bv)) return Number.isFinite(av) ? -1 : Number.isFinite(bv) ? 1 : 0;
    return direction * (av - bv);
  });
}
