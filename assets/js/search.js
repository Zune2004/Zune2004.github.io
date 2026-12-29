// Finds the written answer for a question, or nothing when the question is not about Zunnoon.
const words = s => new Set(s.split(' '));
const STOP = words('a an the is are was were be been of to in on for and or with what whats who how does do did his he him about me tell can could you your this that it its has have there any some please');
// The question is about him, or names one of his projects.
const PREFACE = /^\s*(?:please\s+)?(?:(?:can|could)\s+you(?=\s+(?:please\s+)?(?:tell|show|explain|give|find|describe|list|share|answer|summari[sz]e|define|help|provide|check|calculate|name|write|recommend|suggest|compare|teach|say|talk|clarify|outline|discuss)\b)|tell\s+me|do\s+you\s+know)\b/i;
const CUE = /\b(he|his|him|you|your|yourself|zunnoon|aamir|mohammed|archtour|zaryah\w*|raya|evoqe|kaggle|pokemon|statsbomb)\b/i;
const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '');
const stem = w => w.replace(/(ing|ed|es|s)$/, '');
const tokens = s => plain(s).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w && !STOP.has(w)).map(stem);

export function createSearch(entries) {
  const df = new Map();
  const docs = entries.map(e => {
    const keys = tokens(e.q);
    const terms = [...keys, ...keys, ...tokens(e.a)]; // keywords count double: they say what the entry is for
    const tf = new Map();
    terms.forEach(w => tf.set(w, (tf.get(w) || 0) + 1));
    tf.forEach((_, w) => df.set(w, (df.get(w) || 0) + 1));
    return { e, tf, len: terms.length, keys: new Set(keys) };
  });
  const N = docs.length, k1 = 1.4, b = 0.7;
  const avgLen = docs.reduce((s, d) => s + d.len, 0) / N;

  return function search(question, k = 3) {
    const query = [...new Set(tokens(question))];
    const hits = docs.map(d => {
      let s = 0;
      for (const w of query) {
        const f = d.tf.get(w);
        if (f) s += Math.log(1 + (N - df.get(w) + 0.5) / (df.get(w) + 0.5)) * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / avgLen));
      }
      return { e: d.e, s, keyed: query.filter(w => d.keys.has(w)).length };
    }).filter(h => h.s >= 1.2 && h.keyed).sort((x, y) => y.s - x.s);
    // One keyword is enough in a question about him; otherwise the keywords must cover most of the question.
    if (!hits.length || (!CUE.test(plain(question).replace(PREFACE, '')) && hits[0].keyed / query.length < 0.6)) return [];
    return hits.slice(0, k).map(({ e, s }) => ({ e, s }));
  };
}
