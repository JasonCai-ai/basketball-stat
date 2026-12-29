import { analyzePlayerOnOff } from './playerOnOff.js';
import { teamPlayingTimeRules, playingTimeState, playingSeconds } from './playingTimeLimits.js';
import { activeTimeouts } from './timeouts.js';
import { buildScoreTimeline } from './scoreTimeline.js';

const sides = ['红队', '黑队'];
const key = p => JSON.stringify([p.team, String(p.number ?? ''), p.name ?? p.player ?? '']);

// UI projection only: the existing game store remains the only clock, roster and persistence source.
export function buildCourtsideModel(data) {
  const game = data.game[0];
  const players = sides.map(team => game.players.filter(p => p.team === team));
  const events = data.details.filter(e => Number.isFinite(e.timestamp)).slice().sort((a, b) => a.timestamp - b.timestamp);
  const q = Math.min(3, Math.max(0, (game.currentPeriod || 1) - 1));
  const rules = teamPlayingTimeRules(game.players, events);
  const impact = analyzePlayerOnOff(data);
  const stats = players.map(list => list.map(p => ({ on: p.isPlaying, played: playingSeconds(p) > 0 || p.isPlaying,
    limited: game.workspace !== 'company' && playingTimeState(p, rules[p.team].limitSeconds).reached,
    warning: game.workspace !== 'company' && playingSeconds(p) > 3600,
    pts: p.score, pf: p.fouls, pm: p.plusMinus, total: playingSeconds(p), stint: p.currentTime,
    periodPts: 0, periodPf: 0, periodTime: 0, forPts: 0, againstPts: 0, impact: impact.byName.get(p.name) })));
  const locate = new Map(players.flatMap((list, t) => list.map((p, i) => [key(p), [t, i]])));
  const active = new Set(game.players.filter(p => p.isPlaying).map(key));
  const seen = new Set();
  for (const e of events) if (['sub-in', 'sub-out'].includes(e.type) && !seen.has(key(e))) {
    seen.add(key(e)); if (e.type === 'sub-out') active.add(key(e)); else active.delete(key(e));
  }
  const times = [0, 0, 0, 0];
  const quarters = times.map(() => sides.map(() => ({ pts: 0, fouls: 0, timeouts: 0 })));
  const order = players.map(list => list.map((_, i) => i));
  const score = [0, 0], points = [{ at: 0, score: [0, 0], q: 0, sec: 0, on: [[], []] }];
  const countedTimeouts = new Set(activeTimeouts(events).map(e => e.timestamp));
  let previous = events[0]?.timestamp || 0, running = false, period = 0, duration = 0, gap = 0;
  function accumulate(timestamp) {
    const dt = Math.max(0, (timestamp - previous) / 1000);
    if (running) {
      times[period] += dt; duration += dt;
      if (period === q) for (const id of active) {
        const at = locate.get(id); if (at) stats[at[0]][at[1]].periodTime += dt;
      }
    }
    previous = timestamp;
  }
  const lineup = () => players.map(list => list.flatMap((p, i) => active.has(key(p)) ? [i] : []));
  for (const e of events) {
    accumulate(e.timestamp);
    period = Number.isInteger(e.period) && e.period >= 1 && e.period <= 4 ? e.period - 1 : period;
    const t = sides.indexOf(e.team), at = locate.get(key(e)), i = at?.[1] ?? -1;
    if (e.type === 'game-start') running = true;
    if (e.type === 'game-pause') running = false;
    if (e.type === 'sub-in') active.add(key(e));
    if (e.type === 'sub-out' || e.type === 'player-remove') active.delete(key(e));
    if (['sub-in', 'sub-out'].includes(e.type) && at) {
      order[t] = [...order[t].filter(id => id !== i), i];
      stats[t][i].played = true;
    }
    if (e.type === 'score' && t >= 0) {
      score[t] += e.value; quarters[period][t].pts += e.value;
      if (at && period === q) stats[t][i].periodPts += e.value;
      gap = Math.max(gap, Math.abs(score[0] - score[1]));
      for (const id of active) {
        const a = locate.get(id); if (a) stats[a[0]][a[1]][a[0] === t ? 'forPts' : 'againstPts'] += e.value;
      }
    }
    if (e.type === 'foul' && t >= 0) {
      quarters[period][t].fouls += e.value ?? 1;
      if (at && period === q) stats[t][i].periodPf += e.value ?? 1;
    }
    if (e.type === 'timeout' && countedTimeouts.has(e.timestamp) && t >= 0) quarters[period][t].timeouts++;
    let event;
    const common = { t, i, q: period, at: times[period], index: e.timestamp };
    if (['score', 'foul'].includes(e.type) && t >= 0 && i >= 0 && e.value !== 0) event = { ...common, type: e.type, n: e.value ?? 1 };
    if (e.type === 'timeout' && countedTimeouts.has(e.timestamp)) event = { ...common, i: 0, type: 'timeout', n: 1 };
    if (['sub-in', 'sub-out'].includes(e.type) && t >= 0 && i >= 0) event = { ...common, type: 'rotation', out: e.type === 'sub-out' ? [i] : [], into: e.type === 'sub-in' ? [i] : [] };
    if (['event-correction', 'timeout-cancel'].includes(e.type) && t >= 0) event = { ...common, type: 'deduct', kind: e.correctedType || 'timeout', amount: Math.abs(e.value || 1), ref: e.correctionOf, period, sec: times[period] };
    if (event) points.push({ at: duration, score: [...score], q: period, sec: times[period], event, on: lineup() });
  }
  if (game.isGameRunning && running && Number.isFinite(game.lastUpdateTime)) accumulate(game.lastUpdateTime);
  const lastPeriod = Math.max(q, ...events.map(e => (e.period || 1) - 1));
  return { stats, order, quarters, score: sides.map(side => game.teamScores[side]), gap, points, duration, now: times[q], times, q, lastPeriod,
    roster: players.map(list => list.map(p => [String(p.number), p.name])), players };
}

// Recalculate totals after an explicit correction to the original event, using that event's lineup.
export function correctedGameTotals(data) {
  const game = data.game[0];
  const players = game.players.map(p => ({ ...p, score: 0, fouls: 0, plusMinus: 0 }));
  const byKey = new Map(players.map(p => [key(p), p]));
  const teamScores = { 红队: 0, 黑队: 0 };
  const teamFouls = Object.fromEntries(sides.map(t => [t, { 1: 0, 2: 0, 3: 0, 4: 0 }]));
  for (const e of data.details) {
    const p = byKey.get(key(e));
    if (e.type === 'score' && sides.includes(e.team)) { teamScores[e.team] += e.value; if (p) p.score += e.value; }
    if (e.type === 'foul' && sides.includes(e.team)) { teamFouls[e.team][e.period] = (teamFouls[e.team][e.period] || 0) + (e.value ?? 1); if (p) p.fouls += e.value ?? 1; }
  }
  for (const point of buildScoreTimeline(data.details, game.players, game.gameStartTime).scores) if (point.event) {
    for (const side of sides) for (const member of point.lineup[side]) {
      const p = byKey.get(key(member)); if (p) p.plusMinus += (side === point.event.team ? 1 : -1) * point.event.value;
    }
  }
  return { players, teamScores, teamFouls };
}

export function leaders(data){
   const { roster } = data;
   const rows=roster.flatMap((r,t)=>r.map((p,i)=>({t,i,p,s:data.stats[t][i]})));
   rows.sort((a,b)=>b.s.pts-a.s.pts||b.s.total-a.s.total);
   let rank=0;
   rows.forEach((r,k)=>{
     if(k===0||r.s.pts!==rows[k-1].s.pts)rank=k+1;
     r.rank=r.s.pts?rank:null;
   });
   return rows;
 }
export function reportData(data,t,i,final){
   const list=leaders(data),{s,p,rank}=list.find(r=>r.t===t&&r.i===i);
   const byPeriod=[0,0,0,0],made=[0,0,0];
    for(const {event:e} of data.points){
      if(e?.type!=='score'||e.t!==t||e.i!==i)continue;
     byPeriod[e.q]+=e.n;if([1,2,3].includes(e.n))made[e.n-1]++;
   }
   const tie=rank&&list.some(r=>r.rank===rank&&(r.t!==t||r.i!==i));
   const title=rank===1?(tie?'并列得分榜首':'得分榜首'):rank?(tie?'并列第 ':'得分第 ')+rank+' 名':s.played?'本场出战':'未出场';
   return {t,p,s,title,score:data.score,byPeriod,made,last:data.lastPeriod,final};
 }
