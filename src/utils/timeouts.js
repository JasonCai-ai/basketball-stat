const sides = ['红队', '黑队'];
export const isTimeoutRecord = e => Boolean(e) && ['timeout', 'timeout-cancel'].includes(e.type)
  && sides.includes(e.team) && Number.isInteger(e.period) && e.period >= 1 && e.period <= 4;

// 只读独立的手动暂停事件；开停表、恢复页面和切节均不属于暂停次数。
export function summarizeTimeouts(details = []) {
  const rows = sides.map(team => ({ team, periods: { 1: 0, 2: 0, 3: 0, 4: 0 }, total: 0 }));
  for (const e of activeTimeouts(details)) {
    const row = rows.find(row => row.team === e.team);
    row.periods[e.period]++;
  }
  for (const row of rows) row.total = Object.values(row.periods).reduce((a, b) => a + b, 0);
  return rows;
}

export function activeTimeouts(details = []) {
  const active = [];
  for (const e of details.filter(isTimeoutRecord).slice().sort((a, b) => a.timestamp - b.timestamp)) {
    if (e.type === 'timeout') active.push(e);
    else {
      const match = active.findLastIndex(a => a.team === e.team && a.period === e.period && (e.correctionOf == null || a.timestamp === e.correctionOf));
      if (match >= 0) active.splice(match, 1);
    }
  }
  return active;
}
