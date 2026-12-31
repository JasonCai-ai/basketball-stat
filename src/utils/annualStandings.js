import { minimumAppearances as annualMinimum } from './attendance.js';
export { annualMinimum };


// 球员参赛数差异较大，GB 以净胜场最多者为参照，保证合格球员的胜场差非负。
export function buildAnnualStandings(players, totalGames) {
  const minimum = annualMinimum(totalGames);
  const isEligible = p => p.gamesPlayed >= minimum && p.wins + p.losses > 0;
  const eligible = players.filter(isEligible);
  const leader = [...eligible].sort((a, b) =>
    (b.wins - b.losses) - (a.wins - a.losses) ||
    b.wins * a.gamesPlayed - a.wins * b.gamesPlayed ||
    b.wins - a.wins || a.name.localeCompare(b.name, 'zh-CN')
  )[0] ?? null;
  return {
    leader,
    players: players.map(p => ({
      ...p,
      // 沿用 GB 公式；样本未达门槛时留空，不把临时球员当成榜首或比较对象。
      gamesBehind: leader && isEligible(p) ? ((leader.wins - p.wins) + (p.losses - leader.losses)) / 2 : null,
    })),
  };
}

export function gamesBehindDescription(leader, totalGames) {
  const minimum = annualMinimum(totalGames);
  const formula = '胜场差＝（榜首胜场－本人胜场＋本人负场－榜首负场）÷2。';
  if (!leader) return `暂无参赛至少${minimum}场且有胜负记录的球员。${formula}`;
  return `参照：${leader.name}（${leader.wins}胜${leader.losses}负）。仅比较参赛至少${minimum}场且有胜负记录的球员。参照取净胜场（胜场－负场）最多者，同净胜场先比胜率，再比胜场。${formula}净胜场并列最多者均为0，其余为正数；搜索与排序不改变参照。`;
}

const lowerFirst = new Set(['avgFouls', 'totalFouls', 'losses']);

// 对页面显示的值排名。并列后跳号，空值不参与。
export function metricRanks(pool, field) {
  const direction = lowerFirst.has(field) ? 1 : -1;
  const values = pool.map(p => p[field]).filter(Number.isFinite).sort((a, b) => direction * (a - b));
  const ranks = new Map();
  values.forEach((value, i) => {
    if (!ranks.has(value)) ranks.set(value, i + 1);
  });
  return ranks;
}

// 先排全年榜再搜索，反向排序只改变行顺序，未达标者始终在末尾。
export function annualTableRows(players, totalGames, { prop, order }, search = '') {
  const minimum = annualMinimum(totalGames);
  const eligible = players.filter(p => p.gamesPlayed >= minimum);
  const rest = players.filter(p => p.gamesPlayed < minimum);
  const ranks = metricRanks(eligible, prop);
  const impacts = metricRanks(eligible, 'careerImpact');
  const direction = order === 'ascending' ? 1 : -1;
  eligible.sort((a, b) => {
    const av = a[prop], bv = b[prop];
    if (!Number.isFinite(av) || !Number.isFinite(bv)) return Number.isFinite(av) ? -1 : Number.isFinite(bv) ? 1 : 0;
    return direction * (av - bv);
  });
  const query = search.trim().toLowerCase();
  return [...eligible, ...rest]
    .filter(p => !query || p.name.toLowerCase().includes(query) || String(p.number).toLowerCase().includes(query))
    .map(p => {
      const qualified = p.gamesPlayed >= minimum;
      return {
        ...p, qualified,
        annualRank: qualified ? ranks.get(p[prop]) ?? null : null,
        annualImpactRank: qualified ? impacts.get(p.careerImpact) ?? null : null,
      };
    });
}
