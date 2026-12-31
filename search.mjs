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
    const tokens = [splitName(name), splitName(old)];
    return {
      tokens,
      withoutIndia: tokens[0].includes('india') ? tokens[0].filter(t => t !== 'india').join('') : '',
      ...Object.fromEntries(fields.map((field, i) => [field, values[i]])),
      keys: [normalise(name), normalise(old), normalise(id)],
      alternatives: [nameVariants(name), nameVariants(old), []]
    };
  });
}

function splitName(value) {
  return (value.toLowerCase().match(/[a-z0-9]+/g) || []).map(normalise);
}

// Keep multiplicity and field boundaries. Only a genuine change in order
// qualifies here. A missing legal-name token is handled separately.
function reordered(words, query) {
  if (query.length < 2 || query.length > words.length) return false;
  // A legal suffix makes the request specific. Never promote an extra
  // legal token to an equivalent full name just because the order changed.
  if (query.includes('limited') && query.length !== words.length) return false;
  const used = new Set();
  let previous = -1, moved = false;
  for (const token of query) {
    const index = words.findIndex((word, i) => word === token && !used.has(i));
    if (index < 0) return false;
    used.add(index);
    if (index < previous) moved = true;
    previous = index;
  }
  return moved;
}

export function normalise(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\bpvt\b/g, 'private').replace(/\bltd\b/g, 'limited').replaceAll(' ', '');
}

// Keep both long and short legal forms. Expanding only recognised abbreviations
// would make a typo such as "Ptv Ltd" too far from "Private Limited".
function nameVariants(value) {
  if (!value) return [];
  const words = value.toLowerCase().match(/[a-z0-9]+/g);
  const variants = new Set(words);
  for (const suffix of ['private', 'pvt']) {
    for (const ending of ['limited', 'ltd']) {
      variants.add(words.map(word => {
        if (word === 'private' || word === 'pvt') return suffix;
        if (word === 'limited' || word === 'ltd') return ending;
        return word;
      }).join(''));
    }
  }
  variants.delete(normalise(value));
  return [...variants];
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

function score(key, query, words, tokens) {
  if (!key) return Infinity;
  if (key === query) return 0;
  if (key.startsWith(query)) return 1;
  if (words && reordered(words, tokens)) return 2;
  if (key.includes(query)) return 3;
  // Four-letter typos require a whole word. "Agro" is one edit away
  // from the prefix "Aaro" of Aarohan, which is a different company family.
  if (query.length < 5 || query.length > key.length + 1) return Infinity;
  for (const size of [query.length, query.length + 1, query.length - 1]) {
    if (oneEdit(query, key.slice(0, size))) return 4;
  }
  return Infinity;
}

function cinQualification(input, id) {
  if (input === id) return 'Exact CIN';
  if (input.toUpperCase() === id) return 'CIN matched after case conversion';
  if (/^[a-z0-9]+(?:[ -]+[a-z0-9]+)*$/i.test(input))
    return 'CIN matched after removing spaces or hyphens';
  return 'Unexpected characters removed · Verify the CIN';
}

export function search(records, input) {
  if (!input.trim()) return records.map(record => ({ record }));
  const literal = input.trim().toLowerCase();
  // Expand only a terminal P Ltd pair. A free-standing P is not a suffix.
  const expanded = literal.replace(/\bp\.?\s+ltd\.?$/, 'private limited');
  const query = normalise(expanded);
  if (!query || query.length > 100) return [];
  const exact = records.find(r => r.keys[2] === query);
  if (exact) return [{ record: exact, field: 2, rank: 0,
    qualification: cinQualification(input.trim(), exact.company_number) }];
  const tokens = splitName(expanded);
  const hits = [];
  for (const record of records) {
    const scores = record.keys.map((key, field) => {
      const primary = score(key, query, record.tokens[field], tokens);
      if (primary !== Infinity || query.length < 4) return primary;
      return record.alternatives[field].some(alias => oneEdit(query, alias)) ? 4 : Infinity;
    });
    const words = record.tokens[0];
    if (record.withoutIndia && (record.withoutIndia === query ||
        (words.length === tokens.length + 1 && reordered(words.filter(w => w !== 'india'), tokens)))) {
      scores[0] = 5;
    }
    const rank = Math.min(...scores);
    if (!Number.isFinite(rank)) continue;
    const field = scores.indexOf(rank);
    const raw = [record.name, record.old_name, record.company_number][field];
    const literalMatch = rank === 0 && raw.toLowerCase() === literal;
    const partial = rank === 2 && record.tokens[field].length !== tokens.length;
    hits.push({ record, rank, field, literalMatch, partial });
  }
  return hits.sort((a, b) => a.rank - b.rank || a.partial - b.partial || a.field - b.field ||
    b.literalMatch - a.literalMatch ||
    a.record.name.localeCompare(b.record.name) || a.record.company_number.localeCompare(b.record.company_number));
}

export function filter(hits, state, status) {
  return hits.filter(({record: r}) => (!state || r.state === state) && (!status || r.status === status));
}

// Only identical original names constitute a duplicate group.
export function duplicateGroups(hits) {
  const groups = new Map();
  for (const {record} of hits) groups.set(record.name, (groups.get(record.name) || 0) + 1);
  return [...groups].filter(([, count]) => count > 1);
}
