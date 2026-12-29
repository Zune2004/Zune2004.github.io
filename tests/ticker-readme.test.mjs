import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('a README edit cannot date the xG run', async () => {
  const ticker = {};
  const nodes = { board: {}, 'b-ticker': ticker, 'live-acc': { querySelector: () => ({}) } };
  const context = {
    document: { getElementById: id => nodes[id] ?? (id.startsWith('b-') ? {} : null) },
    Date: class extends Date { static now() { return Date.parse('2026-12-29T10:00:00Z'); } },
    async fetch(url) {
      if (url.endsWith('/matches.csv')) return { ok: true, text: async () =>
        'complete,home,away,home_goals,away_goals,home_xg_lite,away_xg_lite\n1,Arsenal,Fulham,2,0,1.8,0.4' };
      if (url.endsWith('/commits?per_page=1')) return { ok: true, json: async () =>
        [{ commit: { message: 'Fix README typo', author: { date: '2026-12-29T09:58:00Z' } } }] };
      return { ok: false };
    },
  };
  for (const file of ['board','site']) {
    runInNewContext(readFileSync(new URL('../assets/js/' + file + '.js', import.meta.url), 'utf8'), context);
  }
  await new Promise(resolve => setImmediate(resolve));
  assert.match(ticker.innerHTML, /Arsenal <b>2–0<\/b> Fulham/);
  assert.doesNotMatch(ticker.innerHTML, /last run 2 min ago/);
});
