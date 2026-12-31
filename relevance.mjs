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

// Combined transformations must preserve the qualification, not only recall.
import { explain } from './discovery.mjs';
let omitted = 0, suffix = 0, hybrids = 0;
for (const row of data) {
  const [a, b, ...rest] = row.name.split(' ');
  const full = [b, a, ...rest].join(' ');
  const ordered = search(data, row.name);
  assert.equal(ordered[0].record.name, row.name);
  const reversedFull = search(data, full);
  assert(reversedFull.slice(0,20).some(h => h.record === row && h.rank === 2));
  const signature = r => [...r.tokens[0]].sort().join(' ');
  assert.equal(signature(reversedFull[0].record), signature(row), full);
  if (!row.withoutIndia) {
    assert(!reversedFull.some(h => h.record.withoutIndia && h.field === 0 && h.rank !== 5));
  } else {
    const short = full.replace(/\(?India\)? /, '');
    const hit = search(data, short).slice(0,20).find(h => h.record === row);
    assert.equal(hit?.rank, 5, short);
    assert.match(explain(hit), /Similar name/);
    omitted++;
  }
  if (row.name.endsWith('Private Limited')) {
    const abbreviated = row.name.replace(/Private Limited$/, 'P Ltd');
    assert(search(data, abbreviated).slice(0,20).some(h => h.record === row && h.rank === 0));
    suffix++;
  }
  const id = row.company_number;
  for (const [q, label] of [[id, /^Exact CIN$/], [id.toLowerCase(), /case conversion/],
    [id.slice(0,9) + '-' + id.slice(9), /hyphens/],
    [id.slice(0,9) + '!?' + id.slice(9), /Unexpected characters/]]) {
    const result = search(data, q);
    assert.equal(result.length, 1);
    assert.equal(result[0].record, row);
    assert.match(explain(result[0]), label);
  }
  const [current, former] = row.tokens;
  for (const x of current.filter(t => !former.includes(t))) {
    for (const y of former.filter(t => !current.includes(t))) {
      for (const q of [x + ' ' + y, y + ' ' + x]) {
        assert(!search(data, q).some(h => h.record === row), q);
        hybrids++;
      }
    }
  }
}
assert.equal(omitted, 211);
assert.equal(suffix, 506);
console.log('Combined audit passed', { records: data.length, omitted, suffix, hybrids });
