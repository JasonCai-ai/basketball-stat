import { analyzePlayerOnOff, aggregatePlayerOnOff } from './playerOnOff.js';

const guardsByYear = {
  2026: new Set(['诗胜', '祝程', '鹏东', '狗哥', '🐶哥', '龙腾', '晓涛', '洪鹏', '烟佬', '郁涛', '森辉']),
};

export const criteria = [
  { label: '场均得分', weight: 40, value: p => p.totalPoints / p.gamesPlayed },
  { label: '胜率', weight: 20, value: p => p.wins / p.gamesPlayed },
  { label: '场均正负值', weight: 15, value: p => p.totalPlusMinus / p.gamesPlayed },
  { label: '在场与不在场净得分差/min', weight: 10, value: (p, games) => aggregatePlayerOnOff(games, p.name).netDifference },
  { label: '每分钟得分', weight: 10, value: p => p.pointsPerMin },
  { label: '出勤率', weight: 5, value: (p, games) => p.gamesPlayed / games.length },
];

export function bestLineup(year, players, games) {
  const guards = guardsByYear[year];
  if (!guards || !games.length) return null;
  const minimum = Math.ceil(games.length / 2);
  const pool = players.filter(p => p.gamesPlayed >= minimum).map(player => ({
    player, position: guards.has(player.name) ? '后卫' : '锋线', score: 50,
  }));
  const analyses = games.map(g => analyzePlayerOnOff(g.data));
  // 全体达标球员统一标准化，分位置选人。缺失数据按该项平均水平计。
  for (const { value, weight } of criteria) {
    const values = pool.map(row => value(row.player, analyses));
    const valid = values.filter(Number.isFinite);
    if (!valid.length) continue;
    const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
    const sd = Math.sqrt(valid.reduce((sum, v) => sum + (v - mean) ** 2, 0) / valid.length);
    if (!sd) continue;
    values.forEach((v, i) => {
      if (Number.isFinite(v)) pool[i].score += 15 * weight / 100 * (v - mean) / sd;
    });
  }
  pool.sort((a, b) => b.score - a.score || b.player.gamesPlayed - a.player.gamesPlayed ||
    b.player.totalPoints - a.player.totalPoints || a.player.name.localeCompare(b.player.name, 'zh'));
  const back = pool.filter(p => p.position === '后卫');
  const front = pool.filter(p => p.position === '锋线');
  const teams = [0, 1, 2].map(i => [
    ...back.slice(i * 2, i * 2 + 2), ...front.slice(i * 3, i * 3 + 3),
  ]);
  return { teams, minimum, eligible: pool.length };
}
