import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSearch } from '../assets/js/search.js';
import { about, offTopic } from './ask-questions.mjs';

test('search benchmark retains the baseline', () => {
  const search = createSearch(JSON.parse(readFileSync(new URL('../data/knowledge.json', import.meta.url))).entries);
  const right = about.filter(([q, ids]) => ids.split('|').includes(search(q)[0]?.e.id)).length;
  const unrelated = offTopic.filter(q => search(q).length).length;
  console.log(right + '/' + about.length + ' right, ' + unrelated + '/' + offTopic.length + ' unrelated answered');
  assert.ok(right >= 39 && unrelated <= 4);
});

test('personal questions keep second-person cues', () => {
  const search = createSearch(['study', 'work', 'free', 'salary'].map(q => ({ q, a: q })));
  for (const [question, expected] of [
    ['What do you study?', 'study'], ['Can you work in Dubai?', 'work'],
    ['Are you free in May?', 'free'], ['Could you tell me your salary expectations?', 'salary'],
  ]) assert.equal(search(question)[0]?.e.q, expected);
  for (const prefix of ['Can you tell me', 'Could you explain', 'Tell me', 'Do you know']) {
    assert.deepEqual(search(prefix + ' the salary of a nurse?'), []);
  }
});
