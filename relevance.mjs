import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCSV, search, duplicateGroups, normalise } from './search.mjs';

const data = parseCSV(readFileSync(new URL('./companies.csv', import.meta.url), 'utf8'));
const reversed = ([a,b]) => b + ' ' + a;
const cases = [
  ['CIN', r => r.company_number],
  ['Registered', r => r.name],
  ['Former', r => r.old_name],
  ['Two words', (_, [a,b]) => a + ' ' + b],
  ['Partial', (_, [a,b]) => a + ' ' + b.slice(0,3)],
  ['Deletion', (_, [a,b]) => a + ' ' + b.slice(0,2) + b.slice(3)],
  ['Reversed', (_, tokens) => reversed(tokens)],
  ['India', r => r.name.includes(' India ') && r.name.replace(' India ', ' ')],
  ['(India)', r => r.name.includes(' (India) ') && r.name.replace(' (India) ', ' ')],
  ['Initial typo', r => 'x' + r.name.slice(1)],
  ['Final typo', r => r.name.slice(0,-1) + 'x'],
  ['Two errors', r => 'x' + r.name.slice(1,-1) + 'x']
];
for (const [label, query] of cases) {
  let n = 0, first = 0, page = 0, rr = 0, zero = 0, max = 0;
  for (const row of data) {
    const q = query(row, row.name.split(' '));
    if (!q) continue;
    const hits = search(data, q);
    const index = hits.findIndex(h => h.record === row);
    assert.equal(new Set(hits.map(h => h.record.company_number)).size, hits.length);
    assert(hits.every((h,i) => !i || hits[i-1].rank <= h.rank));
    for (const h of hits) {
      if (h.rank === 0) assert.equal(h.record.keys[h.field], normalise(q));
    }
    if (label.endsWith('India') || label === '(India)') assert.equal(hits[index]?.rank, 5);
    if (label === 'Reversed') assert.equal(hits[index]?.rank, 2);
    if (label === 'CIN') assert.equal(hits.length, 1);
    if (index >= 0) rr += 1 / (index + 1);
    if (!hits.length) zero++;
    if (index === 0) first++;
    if (index >= 0 && index < 20) page++;
    max = Math.max(max, hits.length);
    n++;
  }
  console.log(label, n, first, page, (rr/n).toFixed(4), zero, max);
  if (!label.includes('typo') && label !== 'Two errors') assert.equal(page, n);
}
const groups = duplicateGroups(search(data, ''));
assert.equal(groups.length, 132);
for (const [name,n] of groups) {
  const matches = search(data, name).filter(h => h.rank === 0 && h.field === 0);
  assert(duplicateGroups(matches).some(([raw,count]) => raw === name && count === n));
}
assert.equal(search(data, 'Harbourly Manthan').length, 0);
assert.equal(search(data, 'Manthan Manthan').length, 0);
assert.equal(search(data,'Harbourly Electricals Private Limited').filter(h => h.field === 1).length, 2);
console.log('Duplicate groups', groups.length);
const agro = data.filter(r => r.name.split(' ')[1] === 'Agro');
for (const q of ['Agro','Gro','Agr','Aro','Ago']) {
  const hits = search(data,q);
  const relevant = hits.filter(h => agro.includes(h.record)).length;
  console.log(q, 'registered second word Agro', relevant, '/', agro.length, 'total hits', hits.length);
}

// Explicit proxy label: the second registered word must be Agro.
// An otherwise valid former-name hit is a false positive under this narrow label.
for (const q of ['Agro', 'Gro', 'Agr', 'Aro', 'Ago']) {
  const hits = search(data,q);
  const top = hits.slice(0, 10);
  const positive = top.filter(h => agro.includes(h.record)).length;
  console.log(q, 'P@10 (empty slots count as misses)', positive / 10);
}
