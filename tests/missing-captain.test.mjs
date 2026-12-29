import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/js/board.js';

test('missing captain leaves the completed XI score visible', () => {
  const board = globalThis.MatchdayBoard.matchday({ next_gw: null, current_gw: 38 }, {
    gw: 38, captain: null, updated: '24 May 2026',
    accuracy: [{ gw: 38, predicted: 55, actual: 63, mae: 1.2 }],
  }, Date.parse('2026-05-25T10:00:00Z'));
  assert.equal(board.eleven, '63 pts');
});
