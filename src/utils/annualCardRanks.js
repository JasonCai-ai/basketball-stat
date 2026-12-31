import { annualMinimum, metricRanks } from './annualStandings.js';

// 与年度表的显示精度一致，同值并列、后续名次跳号。
const fields = [
  'powerRating', 'gamesPlayed', 'avgPoints', 'totalPoints', 'highScore', 'avgPlayTime',
  'avgPlusMinus', 'totalPlusMinus', 'avgFouls', 'totalFouls', 'wins', 'losses', 'winRate',
];
const withPeak = p => ({ ...p, highScore: Math.max(0, ...p.history.map(g => g.points)) });

// 同类荣誉只取一项。先选榜首，再按全年表现补充里程碑。
function annualTitles(p, ranks, totalGames) {
  const awards = [
    ['scoring', ranks.avgPoints === 1 && p.avgPoints > 0, '得分王'],
    ['impact', ranks.avgPlusMinus === 1 && p.avgPlusMinus > 0, '正负值之王'],
    ['minutes', ranks.avgPlayTime === 1 && p.avgPlayTime > 0, '铁人'],
    ['record', ranks.wins === 1 && p.wins > 0, '胜场王'],
    ['record', ranks.winRate === 1 && p.wins > 0, '胜率王'],
    ['attendance', ranks.gamesPlayed === 1, '出勤王'],
    ['scoring', ranks.highScore === 1 && p.highScore > 0, '单场得分王'],
    ['discipline', ranks.avgFouls === 1, '场均犯规最少'],
    ['scoring', p.avgPoints >= 20, '场均 20+'],
    ['attendance', p.gamesPlayed >= totalGames * 0.9, '出勤标兵'],
    ['impact', p.avgPlusMinus >= 3, '净胜先锋'],
    ['record', p.winRate >= 60, '胜率 60%+'],
    ['scoring', p.highScore >= 20, '单场 ' + Math.floor(p.highScore / 10) * 10 + '+'],
    ['attendance', p.gamesPlayed >= totalGames * 0.7, '赛场常客'],
    ['scoring', p.avgPoints >= 10, '场均上双'],
    ['scoring', p.highScore >= 10, '单场上双'],
  ];
  const titles = new Map();
  for (const [category, earned, title] of awards) {
    if (earned && !titles.has(category)) titles.set(category, title);
    if (titles.size === 2) break;
  }
  if (!titles.size && p.totalPlayTime >= 6000) return ['百分钟俱乐部'];
  return [...titles.values()];
}

export function annualCardRanks(player, players, totalGames) {
  const minimum = annualMinimum(totalGames);
  const pool = players.filter(p => p.gamesPlayed >= minimum).map(withPeak);
  const current = withPeak(player);
  const ranks = {};
  const eligible = player.gamesPlayed >= minimum;
  if (eligible) {
    for (const field of fields) {
      ranks[field] = metricRanks(pool, field).get(current[field]);
    }
  }
  const titles = eligible ? annualTitles(current, ranks, totalGames) : [];
  return { minimum, eligible, titles, count: pool.length, ranks, highScore: current.highScore };
}
