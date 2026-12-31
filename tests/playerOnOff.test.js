import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { analyzePlayerOnOff, aggregatePlayerOnOff, rankCareerOnOff, sortCareerRows, onOffRates } from '../src/utils/playerOnOff.js';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);
function fixture(scale = 1) {
  const players = [
    { name: '甲', team: '红队', number: '0', totalTime: 60 * scale, currentTime: 0, isPlaying: false, plusMinus: 2 },
    { name: '替补', team: '红队', number: '5', totalTime: 120 * scale, currentTime: 0, isPlaying: true, plusMinus: -1 },
    ...['乙', '丙', '丁', '戊'].map((name, i) => ({ name, team: '红队', number: String(i + 1), totalTime: 180 * scale, currentTime: 0, isPlaying: true, plusMinus: 1 })),
    ...['己', '庚', '辛', '壬', '癸'].map((name, i) => ({ name, team: '黑队', number: String(i), totalTime: 180 * scale, currentTime: 0, isPlaying: true, plusMinus: -1 })),
    { name: '未出场', team: '红队', number: '99', totalTime: 0, currentTime: 0, isPlaying: false, plusMinus: 0 },
  ];
  const event = (seconds, type, p = {}, value = null) => ({ timestamp: 1000 + seconds * 1000 * scale, type, team: p.team || '', player: p.name || '', number: p.number || '', value, gameTime: 99999 });
  return { game: [{ players, isGameRunning: false, teamScores: { '红队': 4, '黑队': 3 } }], details: [
    ...players.filter(p => !['替补', '未出场'].includes(p.name)).map(p => event(0, 'sub-in', p)),
    event(0, 'game-start'), event(30, 'score', players[0], 2),
    event(60, 'sub-out', players[0]), event(60, 'sub-in', players[1]),
    event(90, 'score', players[6], 3), event(120, 'game-pause'),
    event(180, 'game-start'), event(210, 'score', players[2], 2), event(240, 'game-pause'),
  ] };
}

test('按有效计时和换人区间计算全队得失分，排除暂停，不使用 gameTime，不修改源数据', () => {
  const data = fixture();
  const before = JSON.stringify(data);
  const analysis = analyzePlayerOnOff(data);
  assert.equal(analysis.error, '');
  close(analysis.durationSeconds, 180);
  const p = analysis.byName.get('甲');
  assert.equal(p.available, true);
  assert.deepEqual([p.onSeconds, p.offSeconds, p.onFor, p.onAgainst, p.offFor, p.offAgainst], [60, 120, 2, 0, 2, 3]);
  close(p.onForRate, 2);
  close(p.offForRate, 1);
  close(p.offAgainstRate, 1.5);
  close(p.netDifference, 2.5);
  assert.equal(JSON.stringify(data), before);
});

test('全程在场无离场对照，DNP 无个人比率，缺席比赛不混入职业生涯', () => {
  const a = analyzePlayerOnOff(fixture());
  assert.equal(a.byName.get('乙').offSeconds, 0);
  assert.equal(a.byName.get('乙').offForRate, null);
  assert.equal(a.byName.get('乙').netDifference, null);
  assert.equal(a.byName.get('未出场').available, false);
  assert.equal(aggregatePlayerOnOff([a, analyzePlayerOnOff({})], '甲').games, 1);
  assert.equal(aggregatePlayerOnOff([a], '未出场').games, 0);
});

test('生涯按总分除以总分钟加权，不能直接平均单场比率', () => {
  const result = aggregatePlayerOnOff([analyzePlayerOnOff(fixture()), analyzePlayerOnOff(fixture(2))], '甲');
  assert.equal(result.games, 2);
  assert.equal(result.onSeconds, 180);
  close(result.onForRate, 4 / 3);
  assert.notEqual(result.onForRate, 1.5);
});

test('比分、时长或结束时钟无法核对时不展示指标，汇总注明排除场次', () => {
  const wrongScore = fixture(); wrongScore.game[0].teamScores['红队']++;
  const a = analyzePlayerOnOff(wrongScore);
  assert.equal(a.byName.get('甲').available, false);
  const wrongTime = fixture(); wrongTime.game[0].players[0].totalTime += 30;
  assert.match(analyzePlayerOnOff(wrongTime).byName.get('甲').reason, /时长/);
  const missingPause = fixture(); missingPause.details.pop();
  assert.match(analyzePlayerOnOff(missingPause).error, /停表/);
  const result = aggregatePlayerOnOff([a, analyzePlayerOnOff(fixture())], '甲');
  assert.equal(result.games, 1);
  assert.equal(result.excludedGames, 1);
});

test('首条换人是离场可还原首发，重复开表不重复累计，记录扣分提醒', () => {
  const data = fixture();
  data.details = data.details.filter(e => !(e.type === 'sub-in' && e.player === '甲'));
  data.details.push({ timestamp: 16000, type: 'game-start' });
  const result = analyzePlayerOnOff(data);
  close(result.byName.get('甲').onSeconds, 60);
  assert.ok(result.warnings.some(w => w.includes('重复开表')));
  data.details.push({ timestamp: 221000, type: 'score', team: '红队', player: '乙', number: '1', value: -1 });
  data.game[0].teamScores['红队']--;
  for (const p of data.game[0].players) if (p.isPlaying) p.plusMinus += p.team === '红队' ? -1 : 1;
  const corrected = analyzePlayerOnOff(data);
  assert.equal(corrected.byName.get('甲').available, true);
  assert.equal(corrected.byName.get('甲').offFor, 1);
  assert.ok(corrected.warnings.some(w => w.includes('扣分修正')));
});

test('进行中比赛只累计到指定时刻，不猜测尚未发生的得分', () => {
  const data = fixture();
  data.details = data.details.filter(e => e.timestamp <= 31000);
  data.game[0].isGameRunning = true;
  data.game[0].teamScores = { '红队': 2, '黑队': 0 };
  for (const p of data.game[0].players) {
    p.totalTime = ['替补', '未出场'].includes(p.name) ? 0 : 45;
    p.plusMinus = p.totalTime ? (p.team === '红队' ? 2 : -2) : 0;
  }
  const result = analyzePlayerOnOff(data, { asOf: 46000 });
  close(result.durationSeconds, 45);
  close(result.byName.get('甲').onForRate, 2 * 60 / 45);
});

test('已发布普通比赛逐人可核对正负值与时长，得失分分解守恒', () => {
  for (const year of [2025, 2026]) {
    const directory = new URL(`../public/data/${year}/`, import.meta.url);
    const manifest = JSON.parse(fs.readFileSync(new URL('basketball_files_config.json', directory)));
    for (const filename of Object.values(manifest)) {
      const data = JSON.parse(fs.readFileSync(new URL(filename, directory)));
      const analysis = analyzePlayerOnOff(data);
      assert.equal(analysis.error, '', filename);
      for (const p of data.game[0].players) {
        if ((p.totalTime || 0) + (p.currentTime || 0) === 0) continue;
        const result = analysis.byName.get(p.name);
        assert.equal(result.available, true, `${filename}: ${p.name} ${result.reason}`);
        close(result.onSeconds + result.offSeconds, analysis.durationSeconds);
        close(result.onFor + result.offFor, data.game[0].teamScores[p.team]);
        close(result.onFor - result.onAgainst, p.plusMinus);
      }
    }
  }
});

test('负净得分也可以产生正向对照，计算不能先四舍五入', () => {
  const p = onOffRates({ onSeconds: 1632.033, offSeconds: 4175.984, onFor: 28, onAgainst: 38, offFor: 77, offAgainst: 104 });
  assert.ok(p.onNetRate < 0 && p.offNetRate < 0);
  close(p.netDifference, 0.020292895880201334);
  assert.equal(p.impactValue, undefined);
  assert.equal(Number(p.netDifference.toFixed(3)), 0.020);
});

test('全员排行保留小样本，按显示精度并列跳号，无离场对照者不强行排名', () => {
  const entry = (name, onFor, onSeconds, offSeconds = 60) => ({ name, number: '0', participated: true, available: true, warnings: [], onFor, onAgainst: 0, offFor: 0, offAgainst: 0, onSeconds, offSeconds });
  const analysis = { byName: new Map([
    ['甲', entry('甲', 10001, 600000)], ['乙', entry('乙', 1, 60)],
    ['丙', entry('丙', 1, 120)], ['丁', entry('丁', 2, 60, 0)],
  ]) };
  const rows = rankCareerOnOff([analysis]);
  assert.deepEqual(rows.map(p => [p.name, p.impactRank]), [['甲', 1], ['乙', 1], ['丙', 3], ['丁', null]]);
  assert.equal(rows[0].smallSample, true);
  assert.equal(rows[1].number, '0');
  const enough = rankCareerOnOff(Array.from({ length: 5 }, () => ({ byName: new Map([['甲', entry('甲', 12, 720, 720)]]) })))[0];
  assert.equal(enough.smallSample, false);
  assert.equal(enough.impactValue, 1);
});

test('生涯出勤达到 10% 才排名，少出场的高分不占位，排序始终置底', () => {
  const entry = (onFor, available = true) => ({ participated: true, available, warnings: [],
    onFor, onAgainst: 0, offFor: 0, offAgainst: 0, onSeconds: 60, offSeconds: 60 });
  const analyses = Array.from({ length: 48 }, (_, i) => {
    const byName = new Map();
    if (i < 4) byName.set('甲', entry(10));
    if (i < 5) byName.set('乙', entry(3, i !== 4));
    if (i < 6) byName.set('丙', entry(2));
    return { byName };
  });
  const rows = rankCareerOnOff(analyses);
  assert.deepEqual(rows.map(p => [p.name, p.appearances, p.games, p.impactRank]),
    [['乙', 5, 4, 1], ['丙', 6, 6, 2], ['甲', 4, 4, null]]);
  assert.equal(rows[2].impactValue, 10);
  assert.deepEqual(sortCareerRows(rows, { prop: 'impactValue', order: 'ascending' }).map(p => p.name), ['丙', '乙', '甲']);
  assert.equal(rankCareerOnOff(analyses.slice(0, 40))[0].name, '甲');
  assert.equal(rankCareerOnOff(analyses.slice(0, 40), 48)[0].name, '乙');
});
