import { performance } from 'node:perf_hooks';
import { readFileSync } from 'node:fs';
import { parseCSV, search, filter } from './search.mjs';
import { parseRequest } from './discovery.mjs';

const rows = parseCSV(readFileSync(new URL('./companies.csv', import.meta.url), 'utf8'));
const states = [...new Set(rows.map(row => row.state))];
const statuses = [...new Set(rows.map(row => row.status))];
const queries = ['', 'a', 'Manthan Logistics', 'Chandkia', 'Logistcis', 'Everline Foods Ptv Ltd',
  'Active logistics companies in Telangana', 'U63241UP2023PTC100000', 'U63241UP2023PTC100009', 'zzzzzz'];

function run(query) {
  const request = parseRequest(query, states, statuses);
  return filter(search(rows, request.query), request.state, request.status).length;
}
for (let i = 0; i < 100; i++) run(queries[i % queries.length]);
const times = [];
for (let i = 0; i < 1000; i++) {
  const start = performance.now();
  run(queries[i % queries.length]);
  times.push(performance.now() - start);
}
times.sort((a,b) => a - b);
const percentile = p => times[Math.ceil(times.length * p) - 1].toFixed(3);
console.log(process.version, process.platform, process.arch, 'n =', times.length,
  'median', percentile(0.50), 'ms, p95', percentile(0.95), 'ms');
