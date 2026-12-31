// FileSure's fixed snapshot is unquoted. Fail visibly if its format changes.
export function parseCSV(text) {
  const [header, ...lines] = text.trim().split(/\r?\n/);
  const fields = header.split(',');
  if (header !== 'company_number,name,old_name,state,incorporated,status,paid_up_capital_inr' || text.includes('"'))
    throw Error('Unexpected CSV format');
  const ids = new Set();
  return lines.map(line => {
    const values = line.split(',');
    const [id, name, old] = values;
    if (values.length !== fields.length || !id || !name || ids.has(id))
      throw Error('Invalid or duplicate record');
    ids.add(id);
    return {
      ...Object.fromEntries(fields.map((field, i) => [field, values[i]])),
      keys: [normalise(name), old && normalise(old), normalise(id)]
    };
  });
}

export function normalise(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\bpvt\b/g, 'private').replace(/\bltd\b/g, 'limited').replaceAll(' ', '');
}

// One insertion, deletion, substitution or adjacent transposition.
function oneEdit(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) {
    if (a.length < b.length) return oneEdit(b, a);
    return a.slice(i + 1) === b.slice(i);
  }
  if (a.slice(i + 1) === b.slice(i + 1)) return true;
  return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

function score(key, query) {
  if (!key) return Infinity;
  if (key === query) return 0;
  if (key.startsWith(query)) return 1;
  if (key.includes(query)) return 2;
  if (query.length < 4 || query.length > key.length + 1) return Infinity;
  for (const size of [query.length, query.length + 1, query.length - 1]) {
    if (oneEdit(query, key.slice(0, size))) return 3;
  }
  return Infinity;
}

export function search(records, input) {
  if (!input.trim()) return records.map(record => ({ record }));
  const query = normalise(input);
  if (!query || query.length > 100) return [];
  const exact = records.find(r => r.keys[2] === query);
  if (exact) return [{ record: exact, field: 2, rank: 0 }];
  const hits = [];
  for (const record of records) {
    const scores = record.keys.map(key => score(key, query));
    const rank = Math.min(...scores);
    if (Number.isFinite(rank)) hits.push({ record, rank, field: scores.indexOf(rank) });
  }
  return hits.sort((a, b) => a.rank - b.rank || a.field - b.field ||
    a.record.name.localeCompare(b.record.name) || a.record.company_number.localeCompare(b.record.company_number));
}

export function filter(hits, state, status) {
  return hits.filter(({record: r}) => (!state || r.state === state) && (!status || r.status === status));
}
