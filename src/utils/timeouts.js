const sides = ['红队', '黑队'];
export const isTimeoutRecord = e => Boolean(e) && ['timeout', 'timeout-cancel'].includes(e.type)
  && sides.includes(e.team) && Number.isInteger(e.period) && e.period >= 1 && e.period <= 4;

// 只读独立的手动暂停事件；开停表、恢复页面和切节均不属于暂停次数。
export function summarizeTimeouts(details = []) {
  const rows = sides.map(team => ({ team, periods: { 1: 0, 2: 0, 3: 0, 4: 0 }, total: 0 }));
  for (const e of details.filter(isTimeoutRecord).slice().sort((a, b) => a.timestamp - b.timestamp)) {
    const row = rows.find(row => row.team === e.team);
    row.periods[e.period] = Math.max(0, row.periods[e.period] + (e.type === 'timeout' ? 1 : -1));
  }
  for (const row of rows) row.total = Object.values(row.periods).reduce((a, b) => a + b, 0);
  return rows;
}
