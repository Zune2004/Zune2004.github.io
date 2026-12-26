import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createSearch } from '../assets/js/search.js';
import { about, offTopic } from './ask-questions.mjs';

const kb = JSON.parse(readFileSync(new URL('../data/knowledge.json', import.meta.url), 'utf8'));
const suggestions = ['trait', 'agents', 'safety', 'fpl', 'stack', 'available'];
const reworded = [['Where does he live?', 'who'], ['What did he build for Kaggle?', 'kaggle'], ['Where did he study?', 'education']];
const unrelated = ['What is the capital of France?', 'Who won the Premier League last season?', 'Who owns the moon?'];

test('Ask answers most real questions and few unrelated ones', () => {
  const search = createSearch(kb.entries);
  const right = about.filter(([q, ids]) => ids.split('|').includes(search(q)[0]?.e.id));
  const answered = offTopic.filter(q => search(q).length);
  // Measured 25-12-2026: 39 of 44 right, 4 of 44 unrelated answered (before: 35 and 24).
  assert.ok(right.length >= 38, `only ${right.length} of ${about.length} right`);
  assert.ok(answered.length <= 5, `answered: ${answered.join(' / ')}`);
});

function element() {
  return {
    children: [],
    textContent: '',
    appendChild(child) { this.children.push(child); },
    append() {},
    addEventListener() {},
  };
}

test('Ask preserves suggestions, answers reworded questions, and declines unrelated questions', async () => {
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  };
  const form = get('ask-form');
  const log = get('ask-log');
  const input = get('ask-input');
  let submit;
  let ready;
  const initialized = new Promise(resolve => { ready = resolve; });
  form.addEventListener = (type, callback) => {
    assert.equal(type, 'submit');
    submit = callback;
    ready();
  };
  const installed = {
    document: { getElementById: get, createElement: element },
    fetch: async url => {
      assert.equal(url, 'data/knowledge.json');
      return { json: async () => kb };
    },
    self: {},
  };
  const original = Object.fromEntries(Object.keys(installed).map(key => [key, globalThis[key]]));
  Object.assign(globalThis, installed);
  try {
    await import('../assets/js/ask.js');
    await initialized;

    const counts = [];
    const failures = [];
    const declined = `I only answer questions about Zunnoon's work, projects and skills. Try one of the suggestions below, or email ${kb.contact}.`;
    for (const [group, cases] of [
      ['suggestions', kb.suggestions.map((q, i) => [q, suggestions[i]])],
      ['reworded', reworded],
      ['unrelated', unrelated.map(q => [q, null])],
    ]) {
      let passed = 0;
      for (const [q, id] of cases) {
        input.value = q;
        submit({ preventDefault() {} });
        const reply = log.children.at(-1).children[1].textContent;
        const expected = id ? kb.entries.find(e => e.id === id).a : declined;
        if (reply === expected) passed++;
        else {
          const actual = reply === declined ? 'declined' : kb.entries.find(e => e.a === reply)?.id;
          failures.push(`${q} expected ${id || 'declined'}, got ${actual}`);
        }
      }
      counts.push(`${group} ${passed}/${cases.length}`);
    }
    console.log(counts.join(', '));
    assert.deepEqual(failures, []);
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});
