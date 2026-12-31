import { annualMinimum, metricRanks } from './annualStandings.js';

// 与年度表的显示精度一致，同值并列、后续名次跳号。
const fields = [
  'powerRating', 'gamesPlayed', 'avgPoints', 'totalPoints', 'highScore', 'avgPlayTime',
  'avgPlusMinus', 'totalPlusMinus', 'avgFouls', 'totalFouls', 'wins', 'losses', 'winRate',
];
const withPeak = p => ({ ...p, highScore: Math.max(0, ...p.history.map(g => g.points)) });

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
  return { minimum, eligible, count: pool.length, ranks, highScore: current.highScore };
}
