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

import { createHash } from 'node:crypto';
import { compare, exportCSV, parseRequest, highlightRange, suggest } from './discovery.mjs';
const bytes = readFileSync(new URL('./companies.csv', import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),
  'fad7d590ec092e0fd3c67a2cd499b39f7e7a84906cfc5357fde6277b1a572e09');
const states = [...new Set(data.map(r => r.state))];
const statuses = [...new Set(data.map(r => r.status))];
assert.deepEqual(parseRequest('Active logistics companies in Telangana', states, statuses),
  {query:'logistics', state:'Telangana', status:'Active'});
assert.deepEqual(parseRequest('Under Liquidation companies in West Bengal', states, statuses),
  {query:'', state:'West Bengal', status:'Under Liquidation'});
assert.equal(parseRequest('Bluepeak Infra India Limited', states, statuses).query, 'Bluepeak Infra India Limited');
const pair = filter(twins, 'Telangana', 'Active').map(hit => hit.record);
assert.equal(pair[1].incorporated, '2000-12-05');
assert.deepEqual(compare(...pair).filter(row => row.changed).map(row => row.key),
  ['company_number', 'old_name', 'incorporated', 'paid_up_capital_inr']);
assert.equal(exportCSV(pair).split('\r\n').length, 3);
assert.equal(exportCSV(data).split('\r\n').length, 601);
assert.deepEqual(highlightRange('Everline Foods Pvt Ltd', 'foods private'), [9, 18]);
assert.equal(suggest('Chandkia', new Map([['chandika','Chandika']])), 'Chandika');
console.log('Passed file integrity, request parsing, comparison, export, highlighting and spelling hints.');

import { createSearchState } from './state.mjs';
const model = createSearchState();
model.select('state', 'Telangana');
model.select('status', 'Active');
assert.equal(model.derive('Manthan in Rajasthan', states, statuses).state, 'Rajasthan');
assert.equal(model.derive('Manthan', states, statuses).state, 'Telangana');
assert.deepEqual(model.derive('Active in Telangana', states, statuses),
  model.derive('Active companies in Telangana', states, statuses));
assert.equal(model.derive('Strike Off Manthan', states, statuses).status, 'Strike Off');
assert.equal(model.derive('Manthan', states, statuses).status, 'Active');
model.reset();
assert.equal(model.derive('Manthan', states, statuses).state, '');
assert.equal(search(data, 'Logistics Manthan').length, 7);
assert.equal(search(data, 'Kaveriya Trading Private Limited').find(hit =>
  hit.record.company_number === 'U63583TN2003PTC100274').rank, 5);
console.log('Passed explicit filters, temporary inferences and legal-name alternatives.');
