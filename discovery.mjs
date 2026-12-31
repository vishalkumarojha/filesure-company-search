import { normalise } from './search.mjs?v=7';

export const fields = ['company_number', 'name', 'old_name', 'state', 'incorporated', 'status', 'paid_up_capital_inr'];

export function parseRequest(text, states, statuses) {
  let query = text.trim().replace(/\s+/g, ' ');
  const status = statuses.find(s => query.toLowerCase() === s.toLowerCase() ||
    query.toLowerCase().startsWith(s.toLowerCase() + ' '));
  if (status) query = query.slice(status.length).trim();
  const state = states.find(s => (' ' + query.toLowerCase()).endsWith(' in ' + s.toLowerCase()));
  if (state) query = query.slice(0, Math.max(0, query.length - state.length - 4)).trim();
  if (state || status) query = query.replace(/\bcompanies$/i, '').trim();
  return { query, state, status };
}

// Spelling hints are separate from ranking. A hint never silently changes the query.
function distance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < b.length; j++) {
      next.push(Math.min(previous[j + 1] + 1, next[j] + 1, previous[j] + Number(a[i] !== b[j])));
    }
    previous = next;
  }
  return previous[b.length];
}

export function suggest(query, words) {
  if (query.length > 100 || /\d/.test(query)) return '';
  const parts = query.trim().split(/\s+/);
  const corrected = parts.map(word => {
    const key = word.toLowerCase();
    if (!/^[a-z]{4,24}$/.test(key) || words.has(key)) return word;
    let best = key.length < 6 ? 2 : 3;
    let candidate = word;
    for (const [token, label] of words) {
      if (Math.abs(token.length - key.length) >= best) continue;
      const edits = distance(key, token);
      if (edits < best) { candidate = label; best = edits; }
    }
    return candidate;
  });
  return corrected.join(' ') === parts.join(' ') ? '' : corrected.join(' ');
}

export function compare(a, b) {
  return fields.map(key => ({ key, left: a[key], right: b[key], changed: a[key] !== b[key] }));
}

export function exportCSV(records) {
  const quote = value => '"' + String(value).replaceAll('"', '""') + '"';
  return [fields.join(','), ...records.map(row => fields.map(k => quote(row[k])).join(','))].join('\r\n');
}

export function explain({ rank, field, literalMatch, partial, qualification }) {
  if (rank === undefined) return '';
  const label = ['registered name', 'former name', 'CIN'][field];
  if (rank === 5) return 'Similar name · Registered with “India”';
  if (qualification) return qualification;
  if (literalMatch) return 'Exact ' + label;
  if (partial) return 'Some words in a different order · ' + label;
  return ['Same normalised ' + label, 'Starts with your search · ' + label,
    'Words in a different order · ' + label, 'Contains your search · ' + label,
    'Possible match · Check the ' + label][rank];
}

// Map normalised positions back to the original words, including Pvt and Ltd.
export function highlightRange(value, query) {
  const target = normalise(query);
  if (!target) return null;
  const offsets = [];
  for (const match of value.matchAll(/[a-z0-9]+/gi)) {
    const size = normalise(match[0]).length;
    for (let i = 0; i < size; i++) {
      offsets.push(match.index + Math.floor(i * match[0].length / size));
    }
  }
  const start = normalise(value).indexOf(target);
  return start < 0 ? null : [offsets[start], offsets[start + target.length - 1] + 1];
}
