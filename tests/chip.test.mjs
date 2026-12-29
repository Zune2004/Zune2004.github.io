import assert from 'node:assert/strict';
import test from 'node:test';

await import('../assets/js/board.js');
const { matchday } = globalThis.MatchdayBoard;
const now = Date.parse('2026-12-29T10:00:00Z');
const deadline = { next_gw: 18, deadline: '2026-12-29T18:00:00Z' };
const squad = ['Raya', 'Havertz', 'Rogers', 'B.Fernandes', 'Silva'];
const picks = {
  gw: 18, updated: '29 Dec 2026', captain: 'B.Fernandes', expected: 59.3, chips: 'play wildcard',
  transfers: [{ out: 'Konsa', in: 'De Cuyper' }], accuracy: [],
};

test('a wildcard week shows the chip squad, not the transfers of a normal week', () => {
  const b = matchday(deadline, { ...picks, chipSquad: squad }, now);
  assert.equal(b.transferLabel, 'Wildcard squad · GW18 call');
  assert.equal(b.transfer, 'Raya, Havertz, Rogers, B.Fernandes, Silva');
  assert.equal(b.chips, 'Chips: play wildcard');
  assert.equal(b.captainNote, "The bot's pick");
  assert.equal(b.eleven, '59.3 xP');
  assert.equal(b.prediction, 'expected points without the wildcard');
});

test('a free hit week does the same', () => {
  const b = matchday(deadline, { ...picks, chips: 'play free hit', chipSquad: squad }, now);
  assert.equal(b.transferLabel, 'Free hit squad · GW18 call');
  assert.equal(b.transfer, squad.join(', '));
  assert.equal(b.prediction, 'expected points without the free hit');
});

test('without a usable squad the transfers are kept and labelled', () => {
  for (const chipSquad of [undefined, null, [], 'Raya', [1, 2]]) {
    const b = matchday(deadline, { ...picks, chipSquad }, now);
    assert.equal(b.transferLabel, 'Transfer without the wildcard · GW18 call');
    assert.equal(b.transfer, 'Konsa → De Cuyper');
  }
});

test('a captain outside the chip squad is named as the pick without the chip', () => {
  const b = matchday(deadline, { ...picks, captain: 'Haaland', chipSquad: squad }, now);
  assert.equal(b.captainNote, "The bot's pick without the wildcard");
});

test('weeks without such a chip stay as they were, also with a stray squad', () => {
  for (const chips of ['hold all chips', 'play bench boost', 'play triple captain', 'see report', undefined]) {
    const b = matchday(deadline, { ...picks, chips, chipSquad: squad }, now);
    assert.equal(b.transferLabel, 'Transfer · GW18 call');
    assert.equal(b.transfer, 'Konsa → De Cuyper');
    assert.equal(b.captainNote, "The bot's pick");
    assert.equal(b.prediction, 'expected points');
  }
});

test('an older chip week keeps its label, and a finished week shows its result', () => {
  const accuracy = [{ gw: 18, mae: 1, predicted: 59.3, actual: 61 }];
  const b = matchday({ next_gw: 19, deadline: '2027-01-02T18:00:00Z' }, { ...picks, accuracy, chipSquad: squad }, now);
  assert.equal(b.transferLabel, 'Wildcard squad · GW18 (last published call)');
  assert.equal(b.eleven, '61 pts');
  assert.equal(b.prediction, 'predicted 59 without the wildcard');
});
