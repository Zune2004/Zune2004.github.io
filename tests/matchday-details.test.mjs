import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import '../assets/js/board.js';

test('partial picks retain transfers and prediction while absent picks stay unavailable', () => {
  const show = picks => MatchdayBoard.matchday({ next_gw: 18 }, picks, 0);
  const partial = show({ gw: 18, captain: ' ', expected: 52, transfers: [{ out: 'A', in: 'B' }] });
  assert.equal(partial.captain, 'Not available');
  assert.equal(partial.captainNote, '');
  assert.equal(partial.transfer, 'A → B');
  assert.equal(partial.eleven, '52 xP');
  assert.equal(partial.prediction, 'expected points');
  const absent = show(null);
  assert.deepEqual([absent.captain, absent.transfer, absent.eleven], Array(3).fill('Not available'));
});

test('ticker dates only the results file and keeps scores without a date', async () => {
  for (const dated of [true, false]) {
    const ticker = {};
    const nodes = { board: {}, 'b-ticker': ticker, 'live-acc': { querySelector: () => ({}) } };
    runInNewContext(readFileSync(new URL('../assets/js/site.js', import.meta.url), 'utf8'), {
      MatchdayBoard,
      document: { getElementById: id => nodes[id] ?? (id.startsWith('b-') ? {} : null) },
      Date: class extends Date { static now() { return Date.parse('2026-12-29T10:00:00Z'); } },
      async fetch(url) {
        if (url.endsWith('/matches.csv')) return { ok: true, text: async () =>
          'complete,home,away,home_goals,away_goals,home_xg_lite,away_xg_lite\n1,Arsenal,Fulham,2,0,1.8,0.4' };
        if (dated && url === 'https://api.github.com/repos/Zune2004/football-xg-lab/commits?path=xg/season/matches.csv&per_page=1')
          return { ok: true, json: async () => [{ commit: { author: { date: '2026-12-29T09:58:00Z' } } }] };
        return { ok: false };
      },
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(ticker.innerHTML, '<span><b>xG pipeline</b> · 1 matches' +
      (dated ? ' · results updated 2 min ago' : '') +
      '</span><span>Arsenal <b>2–0</b> Fulham <span style="opacity:.7">xG 1.8–0.4</span></span>');
  }
});
