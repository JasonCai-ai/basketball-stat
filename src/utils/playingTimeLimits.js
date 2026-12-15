export const PLAYING_TIME_WARNING_SECONDS = 60 * 60;
const sides = ['红队', '黑队'];
const identity = p => JSON.stringify([p.team, String(p.number ?? ''), p.name ?? p.player ?? '']);
export const playingSeconds = p => (p.totalTime || 0) + (p.currentTime || 0);

// 按各队本场实际出场者计数；DNP 不计，已移除但有换人记录的人仍计入。
export function teamPlayingTimeRules(players, details = []) {
  return Object.fromEntries(sides.map(team => {
    const appeared = new Set(players.filter(p => p.team === team && (p.isPlaying || playingSeconds(p) > 0)).map(identity));
    for (const e of details) {
      if (e.team === team && (e.type === 'sub-in' || e.type === 'sub-out')) appeared.add(identity(e));
    }
    const count = appeared.size;
    return [team, { count, limitSeconds: count === 8 ? 75 * 60 : count >= 9 ? 70 * 60 : null }];
  }));
}

export function playingTimeState(player, limitSeconds) {
  const seconds = playingSeconds(player);
  return { warning: seconds > PLAYING_TIME_WARNING_SECONDS, reached: limitSeconds != null && seconds >= limitSeconds };
}

// 返回每位强制退场者在本次结算区间内的准确边界，后台延迟也不多记上场时间。
export function advancePlayingTime(players, elapsedSeconds, rules) {
  const exits = [];
  const elapsed = Math.max(0, elapsedSeconds);
  for (const player of players) {
    if (!player.isPlaying) continue;
    const limit = rules[player.team]?.limitSeconds;
    const remaining = limit == null ? Infinity : Math.max(0, limit - playingSeconds(player));
    const played = Math.min(elapsed, remaining);
    player.currentTime += played;
    if (limit != null && elapsed >= remaining) {
      player.totalTime += player.currentTime;
      player.currentTime = 0;
      player.isPlaying = false;
      exits.push({ player, afterSeconds: played, limitSeconds: limit });
    }
  }
  return exits.sort((a, b) => a.afterSeconds - b.afterSeconds);
}
