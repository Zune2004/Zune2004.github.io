import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const ahead = Date.parse('2026-12-26T10:00:00Z');
const deadline = {
  next_gw: 17, deadline: '2026-12-26T11:00:00Z',
  current_gw: 16, current_avg: 68, current_top: 155,
};
const picks = {
  gw: 8, updated: '10 Nov 2026', captain: 'Haaland',
  transfers: [{ out: 'Semenyo', in: 'Stach' }], chips: 'hold all chips',
  accuracy: [{ gw: 8, actual: 43, predicted: 57.6, mae: 1.117 }], expected: 57.6,
};
async function board() {
  await import('../assets/js/board.js');
  return globalThis.MatchdayBoard;
}

test('equally dated and older bot calls have distinct labels and dated summaries', async () => {
  const { matchday } = await board();
  const current = matchday(deadline, { ...picks, gw: 17 }, ahead);
  assert.equal(current.captainLabel, 'Captain · GW17 call');
  assert.equal(current.captainNote, "The bot's pick");
  assert.equal(current.picksNote, "The bot's picks shown here are from GW17 (updated 10 Nov 2026).");
  const past = matchday(deadline, picks, ahead);
  assert.equal(past.captainLabel, 'Captain · GW8 (last published call)');
  assert.equal(past.transferLabel, 'Transfer · GW8 (last published call)');
  assert.equal(past.elevenLabel, "Bot's eleven · GW8 (last published call)");
  assert.equal(past.picksNote, "The bot's picks shown here are from GW8, 9 gameweeks ago (updated 10 Nov 2026).");
  assert.equal(matchday({ ...deadline, next_gw: 9 }, picks, ahead).picksNote,
    "The bot's picks shown here are from GW8, 1 gameweek ago (updated 10 Nov 2026).");
  assert.equal(past.eleven, '43 pts');
  assert.equal(current.eleven, '57.6 xP');
});

test('early picks say that they are early, before and after the deadline', async () => {
  const { matchday } = await board();
  const early = { ...picks, gw: 17, early: true };
  const now = matchday(deadline, early, ahead);
  assert.equal(now.captainLabel, 'Captain · GW17 early call');
  assert.equal(now.captainNote, "The bot's early pick");
  assert.equal(now.picksNote, "The bot's picks shown here are early picks for GW17 (updated 10 Nov 2026). Its final picks can differ.");
  assert.equal(matchday({ ...deadline, next_gw: 18 }, early, ahead).picksNote,
    "The bot's picks shown here are early picks for GW17, 1 gameweek ago (updated 10 Nov 2026). Its final picks can differ.");
});

test('deadline counts down, locks at expiry, and reports the time it passed', async () => {
  const { matchday } = await board();
  const upcoming = matchday(deadline, picks, ahead);
  assert.equal(upcoming.deadlineLabel, 'Next gameweek');
  assert.equal(upcoming.gameweek, 'GW17');
  assert.equal(upcoming.countdown, '01:00:00');
  const end = Date.parse(deadline.deadline);
  assert.equal(matchday(deadline, picks, end - 1).countdown, '00:00:01');
  const locked = matchday(deadline, picks, end);
  assert.equal(locked.deadlineLabel, 'Last deadline');
  assert.equal(locked.gameweek, 'GW17');
  assert.equal(locked.countdown, 'LOCKED');
  assert.match(locked.deadlineNote, /^Deadline passed .+26 Dec.+16:30 IST\.$/);
});

test('invalid deadlines and unavailable feeds never imply a gameweek age', async () => {
  const { matchday } = await board();
  for (const invalid of [
    null, { ...deadline, next_gw: null }, { ...deadline, next_gw: 0 },
    { ...deadline, next_gw: 39 }, { ...deadline, next_gw: '17' },
    { ...deadline, deadline: null }, { ...deadline, deadline: 'not a date' },
    { ...deadline, deadline: '2026-02-30T11:00:00Z' }, { ...deadline, deadline: 0 },
  ]) {
    const result = matchday(invalid, picks, ahead);
    assert.equal(result.deadlineLabel, 'No upcoming deadline');
    assert.equal(result.gameweek, '');
    assert.equal(result.countdown, '');
    assert.equal(result.captainLabel, 'Captain · GW8');
    assert.equal(result.picksNote, "The bot's picks shown here are from GW8 (updated 10 Nov 2026).");
  }
  const missing = matchday(deadline, null, ahead);
  assert.equal(missing.captain, 'Not available');
  assert.equal(missing.transfer, 'Not available');
  assert.equal(missing.eleven, 'Not available');
  assert.equal(missing.accuracyNote, 'Not available right now');
  assert.equal(missing.gameweek, 'GW17');
});

test('xG wording agrees with the number displayed, including rounded boundaries', async () => {
  const { describeChance } = await board();
  for (const [probability, number, words] of [
    [0.004, '0.00', 'almost never'],
    [0.10, '0.10', 'about 1 time in 10'],
    [0.23, '0.23', 'about 1 time in 4'],
    [0.40, '0.40', 'about 4 times in 10'],
    [0.90, '0.90', 'about 9 times in 10'],
    [0.97, '0.97', 'almost always'],
  ]) assert.deepEqual(describeChance(probability), { number, words });
});

test('Results follows About in the page and menu, and each row links to its project', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sections = [...html.matchAll(/<section[^>]+id="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(sections.slice(0, 3), ['about', 'results', 'matchday']);
  const nav = html.match(/<nav aria-label="Sections">([\s\S]+?)<\/nav>/)[1];
  assert.deepEqual([...nav.matchAll(/href="#([^"]+)"/g)].map(m => m[1]),
    ['about', 'results', 'matchday', 'projects', 'work', 'ask']);
  const results = html.match(/<section[^>]+id="results">([\s\S]+?)<\/section>/)[1];
  assert.deepEqual([...results.matchAll(/<tr><td class="n">([^<]+)<\/td><td><a href="#([^"]+)">/g)]
    .map(m => [m[1], m[2]]), [
    ['Top 13%', 'p-kaggle'], ['Top 16%', 'p-kaggle'], ['0.228', 'p-xg'],
    ['2,231', 'p-fpl'], ['0.97', 'p-fpl'],
  ]);
  for (const id of ['p-kaggle', 'p-xg', 'p-fpl']) assert.ok(html.includes(`<article class="project" id="${id}">`));
});

test('the Matchday intro describes daily pipelines and the dated published result', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /My Fantasy Premier League bot and my xG data pipeline run on their own every day\. This board shows the latest published results and their dates\./);
});

function loadPage() {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const nodes = new Map([...html.matchAll(/id="([^"]+)"/g)].map(([, id]) => [id, {
    textContent: '', innerHTML: '',
  }]));
  for (const id of ['theme', 'shotmap', 'demo']) nodes.delete(id);
  const card = nodes.get('live-acc');
  const skeleton = { textContent: 'Loading…', remove() { card.skeleton = null; } };
  Object.assign(card, {
    skeleton, classList: { add() {} },
    querySelector() { return this.skeleton; },
    insertAdjacentHTML(position, html) { this.innerHTML += html; },
  });
  const feeds = new Map();
  let now = ahead;
  let tick;
  class Clock extends Date { static now() { return now; } }
  const context = {
    document: { documentElement: {}, getElementById: id => nodes.get(id) },
    Date: Clock,
    setInterval(callback) { tick = callback; return 1; },
    clearInterval() { tick = null; },
    fetch: url => url === 'data/deadline.json' || url === 'data/fpl.json'
      ? new Promise(resolve => feeds.set(url, resolve))
      : Promise.reject(new Error('External fetch disabled')),
  };
  for (const [, src] of html.matchAll(/<script src="([^"]+)" defer><\/script>/g)) {
    runInNewContext(readFileSync(new URL(`../${src}`, import.meta.url), 'utf8'), context);
  }
  return {
    card,
    show: id => nodes.get(id)?.textContent || nodes.get(id)?.innerHTML,
    async load(name, data) {
      feeds.get(`data/${name}.json`)({ ok: data !== null, json: async () => data });
      await new Promise(resolve => setImmediate(resolve));
    },
    advance(value) { now = value; tick?.(); },
  };
}

test('page renders either feed order and updates the deadline on the clock tick', async () => {
  for (const order of [['fpl', 'deadline'], ['deadline', 'fpl']]) {
    const page = loadPage();
    const data = { fpl: picks, deadline };
    await page.load(order[0], data[order[0]]);
    if (order[0] === 'fpl') assert.equal(page.show('b-call'), 'Captain · GW8');
    else assert.equal(page.show('b-gw'), 'GW17');
    await page.load(order[1], data[order[1]]);
    assert.equal(page.show('b-call'), 'Captain · GW8 (last published call)');
    assert.equal(page.show('b-transfer-label'), 'Transfer · GW8 (last published call)');
    assert.equal(page.show('b-eleven-label'), "Bot's eleven · GW8 (last published call)");
    assert.equal(page.show('b-cap'), 'Haaland');
    assert.equal(page.show('b-transfer'), 'Semenyo → Stach');
    assert.equal(page.show('b-pts'), '43 pts');
    assert.equal(page.show('b-picks-note'), "The bot's picks shown here are from GW8, 9 gameweeks ago (updated 10 Nov 2026).");
    assert.match(page.card.innerHTML, /GW8 · error 1\.12 pts per player<\/span><span>XI 58 → 43/);
    page.advance(Date.parse(deadline.deadline));
    assert.equal(page.show('b-gw-label'), 'Last deadline');
    assert.equal(page.show('b-count'), 'LOCKED');
  }
});

test('page keeps the available feed visible when the other request fails', async () => {
  const noPicks = loadPage();
  await noPicks.load('fpl', null);
  await noPicks.load('deadline', deadline);
  for (const id of ['b-cap', 'b-transfer', 'b-pts']) assert.equal(noPicks.show(id), 'Not available');
  assert.equal(noPicks.card.skeleton.textContent, 'Not available right now');
  assert.equal(noPicks.show('b-gw'), 'GW17');

  const noDeadline = loadPage();
  await noDeadline.load('fpl', picks);
  await noDeadline.load('deadline', null);
  assert.equal(noDeadline.show('b-gw-label'), 'No upcoming deadline');
  assert.equal(noDeadline.show('b-call'), 'Captain · GW8');
  assert.equal(noDeadline.show('b-picks-note'), "The bot's picks shown here are from GW8 (updated 10 Nov 2026).");
});
