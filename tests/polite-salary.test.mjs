import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSearch } from '../assets/js/search.js';

test('polite wording does not make nurse salaries about Zunnoon', () => {
  const kb = JSON.parse(readFileSync(new URL('../data/knowledge.json', import.meta.url)));
  const search = createSearch(kb.entries);
  assert.deepEqual(search('Can you tell me the salary of a nurse?').map(hit => hit.e.a), []);
});
