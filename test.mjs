import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCSV, search, filter } from './search.mjs';

const data = parseCSV(readFileSync(new URL('./companies.csv', import.meta.url), 'utf8'));
assert.equal(data.length, 600);
for (const row of data) {
  const hits = search(data, row.company_number.toLowerCase());
  assert.equal(hits.length, 1);
  assert.equal(hits[0].record, row);
  for (const name of [row.name, row.old_name].filter(Boolean)) {
    assert(search(data, name).some(h => h.record === row && h.rank === 0));
    assert(search(data, name.slice(0, 2) + name.slice(3)).some(h => h.record === row));
  }
}
const twins = search(data, 'Manthan Logistics Pvt. Ltd.');
assert.equal(twins.filter(h => h.rank === 0).length, 5);
assert.equal(filter(twins, 'Telangana', 'Active').length, 2);
assert.equal(filter(twins, 'Telangana', 'Strike Off').length, 0);
assert.equal(search(data, 'Everline Foods')[0].field, 1);
for (const input of ['Chandkia', 'Chandikka', 'Chandka', 'Chandxka', 'U63241UP2023PTC100009'])
  assert(search(data, input).some(hit => hit.record === data[0]));
for (const input of ['???', 'x'.repeat(10000), 'zzyyqq']) assert.equal(search(data, input).length, 0);
assert.equal(search(data, '  ').length, 600);
assert.equal(search(data, 'Manthan Logistics').length, 7);
assert.equal(search(data, 'Everline Foods Ptv Ltd')[0].record.company_number, 'U91543WB1991PTC100411');
assert(search(data, 'Logistcis').some(h => h.record.name.includes('Logistics')));
assert.throws(() => parseCSV('invalid header'));
const csv = readFileSync(new URL('./companies.csv', import.meta.url), 'utf8').trim();
assert.throws(() => parseCSV(csv + '\n' + csv.split('\n')[1]), /duplicate/);
for (const state of new Set(data.map(row => row.state))) {
  for (const status of new Set(data.map(row => row.status))) {
    const actual = filter(search(data, ''), state, status).map(hit => hit.record);
    const expected = data.filter(row => row.state === state && row.status === status);
    assert.deepEqual(actual, expected);
  }
}
assert.equal(search(data, "Agro").length, 59);
assert.equal(search(data, "Agor").length, 59);
console.log('Passed identifiers, aliases, typos, twins, 40 filter combinations, invalid CSV and edge cases.');
