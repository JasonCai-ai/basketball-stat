export const MIN_ANNUAL_GAMES = 3;

// 球员参赛数差异较大，GB 以净胜场最多者为参照，保证合格球员的胜场差非负。
export function buildAnnualStandings(players) {
  const isEligible = p => p.gamesPlayed >= MIN_ANNUAL_GAMES && p.wins + p.losses > 0;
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

export function gamesBehindDescription(leader) {
  const formula = '胜场差＝（榜首胜场－本人胜场＋本人负场－榜首负场）÷2。';
  if (!leader) return `暂无参赛至少${MIN_ANNUAL_GAMES}场且有胜负记录的球员。${formula}`;
  return `参照：${leader.name}（${leader.wins}胜${leader.losses}负）。仅比较参赛至少${MIN_ANNUAL_GAMES}场且有胜负记录的球员。参照取净胜场（胜场－负场）最多者，同净胜场先比胜率，再比胜场。${formula}净胜场并列最多者均为0，其余为正数；搜索与排序不改变参照。`;
}
