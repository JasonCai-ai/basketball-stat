export function downloadMatchJson(data) {
  const game = data.game[0];
  const date = new Date(game.gameStartTime || Date.now()).toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = game.workspace === 'company'
    ? `company_basketball_${date}_${game.matchId}.json`
    : `basketball_stats_${date}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
