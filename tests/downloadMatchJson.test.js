import test from 'node:test';
import assert from 'node:assert/strict';
import { downloadMatchJson } from '../src/utils/downloadMatchJson.js';

test('JSON 下载保留完整快照，按上海开赛日期和比赛空间命名', async t => {
  const link = { click: t.mock.fn(), remove() {} };
  globalThis.document = { createElement: () => link, body: { appendChild() {} } };
  t.after(() => { delete globalThis.document; });
  const create = t.mock.method(URL, 'createObjectURL', () => 'blob:mock');
  for (const workspace of ['daily', 'company']) {
    const data = { game: [{ workspace, matchId: 'abc', gameStartTime: Date.parse('2026-12-20T17:00:00Z'), players: [{name: '甲', fouls: 3}] }], details: [{type:'foul', period:1}] };
    downloadMatchJson(data);
    assert.equal(link.download, workspace === 'company' ? 'company_basketball_2026-12-21_abc.json' : 'basketball_stats_2026-12-21.json');
    const blob = create.mock.calls.at(-1).arguments[0];
    assert.equal(blob.type, 'application/json');
    assert.deepEqual(JSON.parse(await blob.text()), data);
  }
  assert.equal(link.click.mock.callCount(), 2);
});
