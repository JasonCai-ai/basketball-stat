import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTeammateCombinations, rankTeammateCombinations } from '../src/utils/teammateCombinations.js';

function game(date, red = 10, black = 8) {
  const player = (name, team, seconds = 60) => ({ name, team, totalTime: seconds, currentTime: 0 });
  return { date, data: { game: [{ gameStartTime: Date.parse(`${date}T11:00:00Z`), isGameRunning: false,
    teamScores: { '红队': red, '黑队': black }, players: [
      ...['甲', '乙', '丙', '丁'].map(n => player(n, '红队')),
      ...['己', '庚', '辛'].map(n => player(n, '黑队')), player('未上场', '红队', 0),
    ],
  }] } };
}

test('二三四人组枚举完整，排除DNP，不要求换人时段重合，不改源数据', () => {
  const data = [game('2026-01-01')];
  const before = JSON.stringify(data);
  assert.equal(buildTeammateCombinations(data, 2).combinations.length, 9);
  assert.equal(buildTeammateCombinations(data, 3).combinations.length, 5);
  const fourth = buildTeammateCombinations(data, 4).combinations;
  assert.equal(fourth.length, 1);
  assert.equal(fourth[0].wins, 1);
  assert.equal(fourth[0].avgMargin, 2);
  assert.ok(!JSON.stringify(buildTeammateCombinations(data, 2)).includes('未上场'));
  assert.equal(JSON.stringify(data), before);
});

test('同队名单和比赛输入顺序不影响聚合，一场只计一次，平局计分母但不计负场', () => {
  const a = game('2026-01-01');
  a.data.game[0].players.push({ ...a.data.game[0].players[0] });
  const b = game('2026-01-02', 8, 10);
  b.data.game[0].players.reverse();
  const c = game('2026-01-03', 9, 9);
  const result = buildTeammateCombinations([c, a, b, a], 3);
  const row = result.combinations.find(r => r.members.includes('甲') && r.members.includes('乙') && r.members.includes('丙'));
  assert.equal(result.gameCount, 3);
  assert.deepEqual([row.games, row.wins, row.losses, row.draws], [3, 1, 1, 1]);
  assert.equal(row.winRate, 100 / 3);
  assert.deepEqual(row.matches.map(m => m.date), ['2026-01-03', '2026-01-02', '2026-01-01']);
});

test('测试场、进行中、公司比赛和无效比分不混入普通组合榜；重名跨队不猜身份', () => {
  const tests = ['isTest', 'isGameRunning', 'workspace'].map(key => {
    const entry = game('2026-01-01'); entry.data.game[0][key] = key === 'workspace' ? 'company' : true; return entry;
  });
  const invalid = game('2026-01-01'); delete invalid.data.game[0].teamScores['黑队'];
  assert.equal(buildTeammateCombinations([...tests, invalid], 2).gameCount, 0);
  const ambiguous = game('2026-01-01'); ambiguous.data.game[0].players.push({ name: '甲', team: '黑队', totalTime: 60 });
  assert.ok(buildTeammateCombinations([ambiguous], 2).combinations.every(r => !r.members.includes('甲')));
});

test('按精确胜率并列跳号，同胜率优先多场，筛选最低场次后才编号', () => {
  const rows = [
    { key: '少', games: 1, wins: 1, avgMargin: 5 },
    { key: '多', games: 3, wins: 3, avgMargin: 1 },
    { key: '后', games: 2, wins: 1, avgMargin: 2 },
  ];
  assert.deepEqual(rankTeammateCombinations(rows, 1).map(r => [r.key, r.rank]), [['多', 1], ['少', 1], ['后', 3]]);
  assert.deepEqual(rankTeammateCombinations(rows, 2).map(r => [r.key, r.rank]), [['多', 1], ['后', 2]]);
  assert.throws(() => buildTeammateCombinations([], 5), /人数/);
  assert.throws(() => rankTeammateCombinations([], 0), /场次/);
});

test('已核对的三人组合战绩可复现，旧索引日期与实际开赛日期分开展示', () => {
  const dir = new URL('../public/data/2026/', import.meta.url);
  const manifest = JSON.parse(fs.readFileSync(new URL('basketball_files_config.json', dir)));
  const games = Object.entries(manifest).filter(([date]) => date <= '2026-12-07')
    .map(([date, file]) => ({ date, data: JSON.parse(fs.readFileSync(new URL(file, dir))) }));
  const result = buildTeammateCombinations(games, 3);
  const first = result.combinations.find(r => ['庆敏', '诗胜', '爱文'].every(n => r.members.includes(n)));
  const second = result.combinations.find(r => ['庆敏', '爱文', '鹏东'].every(n => r.members.includes(n)));
  assert.deepEqual([first.games, first.wins, first.losses], [7, 4, 3]);
  assert.deepEqual([second.games, second.wins, second.losses], [2, 2, 0]);
  assert.ok(second.matches.some(m => m.date === '2026-05-18' && m.sourceDate === '2026-05-19'));
});
