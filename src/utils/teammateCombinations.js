const TEAMS = ['红队', '黑队'];
const dateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' });

function choose(names, size, visit, selected = [], start = 0) {
  if (selected.length === size) { visit([...selected]); return; }
  for (let i = start; i <= names.length - (size - selected.length); i++) {
    selected.push(names[i]);
    choose(names, size, visit, selected, i + 1);
    selected.pop();
  }
}

// 同队、每人均有实际出场；一场只计一次，不按换人片段重复增加样本。
export function buildTeammateCombinations(gamesData, size) {
  if (![2, 3, 4].includes(size)) throw new RangeError('组合人数仅支持2、3、4人');
  const combinations = new Map();
  const seen = new Set();
  let gameCount = 0;
  let skippedGames = 0;
  for (const entry of gamesData) {
    const game = entry.data?.game?.[0];
    const scores = game?.teamScores;
    if (!game || game.isTest || game.isGameRunning || game.workspace === 'company' || TEAMS.some(team => !Number.isFinite(scores?.[team]) || scores[team] < 0)) { skippedGames++; continue; }
    const gameId = game.matchId || (Number.isFinite(game.gameStartTime) && game.gameStartTime > 0 ? String(game.gameStartTime) : entry.date);
    if (seen.has(gameId)) continue;
    seen.add(gameId);
    gameCount++;
    const nameTeams = new Map();
    for (const p of game.players || []) {
      const name = typeof p.name === 'string' ? p.name.trim() : '';
      if (!name || !TEAMS.includes(p.team) || (Number(p.totalTime) || 0) + (Number(p.currentTime) || 0) <= 0) continue;
      if (!nameTeams.has(name)) nameTeams.set(name, new Set());
      nameTeams.get(name).add(p.team);
    }
    const date = Number.isFinite(game.gameStartTime) && game.gameStartTime > 0 ? dateFormatter.format(new Date(game.gameStartTime)) : entry.date;
    for (const team of TEAMS) {
      const opponent = team === '红队' ? '黑队' : '红队';
      const margin = scores[team] - scores[opponent];
      const names = [...nameTeams].filter(([, sides]) => sides.size === 1 && sides.has(team)).map(([name]) => name).sort((a, b) => a.localeCompare(b, 'zh-CN'));
      choose(names, size, members => {
        const key = JSON.stringify(members);
        if (!combinations.has(key)) combinations.set(key, { key, members, games: 0, wins: 0, losses: 0, draws: 0, pointsFor: 0, pointsAgainst: 0, matches: [] });
        const row = combinations.get(key);
        row.games++;
        row[margin > 0 ? 'wins' : margin < 0 ? 'losses' : 'draws']++;
        row.pointsFor += scores[team];
        row.pointsAgainst += scores[opponent];
        row.matches.push({ date, sourceDate: entry.date, team, pointsFor: scores[team], pointsAgainst: scores[opponent], result: margin > 0 ? '胜' : margin < 0 ? '负' : '平' });
      });
    }
  }
  return { gameCount, skippedGames, combinations: [...combinations.values()].map(row => ({ ...row,
    winRate: row.wins * 100 / row.games,
    avgMargin: (row.pointsFor - row.pointsAgainst) / row.games,
    lastDate: row.matches.map(m => m.date).sort().at(-1),
    matches: row.matches.sort((a, b) => b.date.localeCompare(a.date)),
  })) };
}

export function rankTeammateCombinations(combinations, minGames = 3) {
  if (!Number.isInteger(minGames) || minGames < 1) throw new RangeError('最低场次须为正整数');
  const rows = combinations.filter(row => row.games >= minGames).slice().sort((a, b) =>
    b.wins * a.games - a.wins * b.games || b.games - a.games || b.avgMargin - a.avgMargin || a.key.localeCompare(b.key, 'zh-CN'));
  let previous;
  let previousRank;
  return rows.map((row, index) => {
    const rank = previous && previous.wins * row.games === row.wins * previous.games ? previousRank : index + 1;
    previous = row;
    previousRank = rank;
    return { ...row, rank };
  });
}
