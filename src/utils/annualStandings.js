export const MIN_ANNUAL_GAMES = 3;

// 按年度表的参赛门槛选出胜率榜首。用原始场次比较，避免显示胜率的舍入误差。
export function buildAnnualStandings(players) {
  const eligible = players.filter(p => p.gamesPlayed >= MIN_ANNUAL_GAMES && p.wins + p.losses > 0);
  const leader = [...eligible].sort((a, b) =>
    b.wins * a.gamesPlayed - a.wins * b.gamesPlayed ||
    (b.wins - b.losses) - (a.wins - a.losses) ||
    b.wins - a.wins || a.name.localeCompare(b.name, 'zh-CN')
  )[0] ?? null;
  return {
    leader,
    players: players.map(p => ({
      ...p,
      // NBA GB 口径；参赛数不同时，胜率较低者的净胜场可能更多，允许负值。
      gamesBehind: leader ? ((leader.wins - p.wins) + (p.losses - leader.losses)) / 2 : null,
    })),
  };
}

export function gamesBehindDescription(leader) {
  const formula = '胜场差＝（榜首胜场－本人胜场＋本人负场－榜首负场）÷2。';
  if (!leader) return `暂无参赛至少${MIN_ANNUAL_GAMES}场且有胜负记录的球员。${formula}`;
  return `参照：${leader.name}（${leader.wins}胜${leader.losses}负）。榜首取参赛至少${MIN_ANNUAL_GAMES}场的胜率最高者；同胜率先比净胜场，再比胜场。${formula}场数不同可能出现负值，表示净胜场多于参照；搜索与排序不改变参照。`;
}
