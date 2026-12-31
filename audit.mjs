// Reproduce the dataset profile and controlled retrieval experiments with Node.
import { readFileSync } from 'node:fs';
import { parseCSV, search, normalise } from './search.mjs';

const raw = readFileSync(new URL('./companies.csv', import.meta.url), 'utf8');
const rows = parseCSV(raw);
const groups = new Map();
for (const row of rows) groups.set(row.name, (groups.get(row.name) || 0) + 1);
const repeated = [...groups.values()].filter(n => n > 1);
const unique = field => new Set(rows.map(row => row[field]).filter(Boolean)).size;
console.log({
  bytes: Buffer.byteLength(raw), records: rows.length, names: groups.size,
  repeatedNames: repeated.length, sharedRows: repeated.reduce((a,b) => a+b,0),
  oldNames: unique('old_name'), oldRows: rows.filter(r => r.old_name).length,
  states: unique('state'), statuses: unique('status'),
  longestKey: Math.max(...rows.flatMap(r => r.keys.map(key => key.length)))
});
for (const status of new Set(rows.map(r => r.status)))
  console.log(status, rows.filter(r => r.status === status).length);

// These edits target a fixed internal position. No query logs or personal data.
function variants(s) {
  const i = Math.floor(s.length / 2);
  const marker = s[i] === 'x' ? 'z' : 'x';
  return [
    s.slice(0, i) + marker + s.slice(i),
    s.slice(0, i) + s.slice(i + 1),
    s.slice(0, i) + marker + s.slice(i + 1),
    s.slice(0, i) + s[i+1] + s[i] + s.slice(i + 2)
  ];
}

for (const field of ['name', 'old_name', 'company_number']) {
  let total = 0, literal = 0, found = 0, first = 0, firstPage = 0, unchanged = 0;
  const misses = [];
  for (const row of rows) {
    const value = row[field];
    if (!value) continue;
    for (const q of variants(value.toLowerCase())) {
      const key = normalise(q);
      if (key === normalise(value)) { unchanged++; continue; }
      total++;
      if (row.keys.some(k => k.includes(key))) literal++;
      const hits = search(rows, q);
      const index = hits.findIndex(hit => hit.record === row);
      if (index >= 0) found++;
      else if (misses.length < 3) misses.push([value, q]);
      if (index === 0) first++;
      if (index >= 0 && index < 20) firstPage++;
    }
  }
  console.log(field, {total, literal, found, first, firstPage, unchanged, misses});
}

for (const length of [1, 2, 3, 4, 5]) {
  const counts = rows.map(row => search(rows, row.keys[0].slice(0, length))
    .filter(hit => [0, 1, 3].includes(hit.rank)).length).sort((a, b) => a - b);
  const mid = counts.length / 2;
  console.log('Literal prefix sample', length, 'median hits', (counts[mid - 1] + counts[mid]) / 2);
}
for (const query of ['agro', 'agor', 'Logistcis', 'Everline Foods Ptv Ltd'])
  console.log(query, search(rows, query).length);
