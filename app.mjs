import { parseCSV, search, filter, duplicateGroups } from './search.mjs?v=7';

import { parseRequest, suggest, compare, exportCSV, explain, highlightRange } from './discovery.mjs?v=7';

import { createSearchState } from './state.mjs?v=7';

const model = createSearchState();
const ambiguity = document.querySelector('#ambiguity');
const options = select => Array.from(select.options, option => option.value).filter(Boolean);
const form = document.querySelector('[role=search]');
const input = form.querySelector('input');
const [state, status] = form.querySelectorAll('select');
const count = form.querySelector('strong');
const list = document.querySelector('#results');
const pager = document.querySelector('nav');
const prev = document.querySelector('#prev');
const next = document.querySelector('#next');
const dialog = document.querySelector('dialog');
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const template = document.querySelector('template');
const dates = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const pageSize = 20;
let records, matches, page, typedQuery = '';
const words = new Map();
const choices = new Map();
const tray = document.querySelector('#tray');
const hint = document.querySelector('#hint');
const download = document.querySelector('#export');
const recent = document.querySelector('#recent');
const columns = { company_number: 'CIN', name: 'Registered name', old_name: 'Former name',
  state: 'State', status: 'Status', incorporated: 'Incorporated', paid_up_capital_inr: 'Paid-up capital' };
const format = (field, value) => {
  if (field === 'incorporated') return dates.format(new Date(value));
  if (field === 'paid_up_capital_inr') return money.format(value);
  return value || 'None listed';
};

function highlight(element, value, prefix = '') {
  element.textContent = prefix;
  const range = highlightRange(value, typedQuery);
  if (!range) return element.append(value);
  const [start, end] = range;
  const mark = document.createElement('mark');
  mark.textContent = value.slice(start, end);
  element.append(value.slice(0, start), mark, value.slice(end));
}

function syncSelection() {
  tray.hidden = choices.size === 0;
  document.body.classList.toggle('selecting', choices.size > 0);
  tray.querySelector('span').textContent = choices.size + ' of 2 selected';
  document.querySelector('#compare').disabled = choices.size !== 2;
  for (const box of list.querySelectorAll('input')) {
    box.checked = choices.has(box.value);
    box.disabled = !box.checked && choices.size === 2;
  }
}

document.querySelector('#clear').onclick = () => { choices.clear(); syncSelection(); };
document.querySelector('#compare').onclick = () => {
  const differences = compare(...choices.values());
  showDetails('Compare companies', []);
  dialog.classList.add('wide');
  const dl = dialog.querySelector('dl');
  for (const {key, left, right, changed} of differences) {
    const label = document.createElement('dt');
    label.textContent = columns[key] + (changed ? ' · Different' : '');
    const pair = document.createElement('dd');
    if (changed) pair.className = 'different';
    for (const [index, value] of [left, right].entries()) {
      const cell = document.createElement('span');
      cell.textContent = format(key, value);
      cell.setAttribute('aria-label', 'Company ' + (index + 1) + ' ' + cell.textContent);
      pair.append(cell);
    }
    dl.append(label, pair);
  }
};
dialog.onclose = () => dialog.classList.remove('wide');

let historyIds = [];
try {
  const stored = JSON.parse(localStorage.getItem('filesure.recent'));
  if (Array.isArray(stored)) historyIds = stored.slice(0, 5);
} catch { /* Private browsing can disable storage. */ }
function saveHistory(ids) {
  historyIds = ids;
  recent.hidden = !ids.length;
  try { localStorage.setItem('filesure.recent', JSON.stringify(ids)); } catch { /* Session only. */ }
}
recent.onclick = () => {
  showDetails('Recently viewed', []);
  const dl = dialog.querySelector('dl');
  for (const id of historyIds) {
    const record = records.find(r => r.company_number === id);
    const button = document.createElement('button');
    button.textContent = record.name + ' · ' + id;
    button.onclick = () => openRecord(record);
    dl.append(button);
  }
  const clear = document.createElement('button');
  clear.textContent = 'Clear history';
  clear.onclick = () => { saveHistory([]); dialog.close(); };
  dl.append(clear);
};
function openRecord(record) {
  const id = record.company_number;
  saveHistory([id, ...historyIds.filter(old => old !== id)].slice(0, 5));
  showDetails(record.name, Object.entries(columns).filter(([key]) => key !== 'name')
    .map(([key, label]) => [label, format(key, record[key])]));
}

function showDetails(title, entries) {
  dialog.querySelector('h2').textContent = title;
  const details = dialog.querySelector('dl');
  details.replaceChildren();
  for (const [label, value] of entries) {
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    details.append(term, description);
  }
  if (!dialog.open) dialog.showModal();
  else {
    dialog.scrollTop = 0;
    dialog.querySelector('button[aria-label="Close"]').focus();
  }
}

document.querySelector('#help').onclick = () => showDetails('Search tips', [
  ['Shortcuts', 'Press / to search, ↓ and ↑ to move between results, Enter to open and Escape to close.'],
  ['Filters', 'Try Active logistics companies in Telangana. Change either filter to refine your search.'],
  ['Comparison', 'Tick two rows, even across pages. Clear removes the selection. Recent keeps up to five viewed CINs on this device.'],
  ['Similar names', 'Try Manthan Logistics. Compare the CIN and incorporation date before choosing a record.'],
  ['Former names', 'Try Everline Foods to find the current name and see what matched.'],
  ['Spelling', 'Try Chandkia. A possible match means the spelling may differ. Check the CIN.'],
  ['Full record', 'Select a company to see its paid-up capital and other details.']
]);

function createRow(hit) {
  const {record, field} = hit;
  const row = template.content.firstElementChild.cloneNode(true);
  const opener = row.querySelector('button');
  highlight(opener, record.name);
  opener.setAttribute('aria-label', record.name + ', CIN ' + record.company_number);
  if (field === 1) row.classList.add('historical');
  highlight(row.querySelector('code'), record.company_number);
  if (record.old_name) highlight(row.querySelector('small'), record.old_name, 'Formerly ');
  row.querySelector('b').textContent = explain(hit);
  const box = row.querySelector('input');
  box.value = record.company_number;
  box.setAttribute('aria-label', 'Compare ' + record.name + ' ' + box.value);
  box.onchange = () => {
    if (box.checked) choices.set(box.value, record);
    else choices.delete(box.value);
    syncSelection();
  };
  row.onclick = event => {
    if (event.target === box || (event.detail && window.getSelection().toString())) return;
    openRecord(record);
  };
  row.querySelector('span').textContent = record.state;
  const date = row.querySelector('time');
  date.dateTime = record.incorporated;
  date.textContent = dates.format(new Date(record.incorporated));
  const badge = row.querySelector('em');
  badge.textContent = badge.dataset.state = record.status;
  return row;
}

function displayPage(index) {
  page = index;
  const start = index * pageSize;
  const total = Math.ceil(matches.length / pageSize);
  const rows = matches.slice(start, start + pageSize);
  const elements = rows.map(createRow);
  const similar = rows.findIndex(hit => hit.rank === 5);
  if (similar >= 0) {
    const heading = document.createElement('h2');
    heading.className = 'similar';
    heading.textContent = 'Similar registered names';
    const extra = matches.filter(hit => hit.rank === 5).length;
    heading.textContent += " · " + extra + (extra === 1 ? " alternative" : " alternatives");
    elements.splice(similar, 0, heading);
  }
  list.replaceChildren(...elements);
  syncSelection();
  pager.hidden = total <= 1;
  prev.disabled = index === 0;
  next.disabled = index === total - 1;
  pager.querySelector('span').textContent = 'Page ' + (index + 1) + ' of ' + total;
}

function turnPage(delta) {
  displayPage(page + delta);
  count.focus({ preventScroll: true });
  count.scrollIntoView({ block: 'start' });
}

function message(title, detail, action, handler) {
  const box = document.createElement('aside');
  const heading = document.createElement('h2');
  const hint = document.createElement('p');
  const button = document.createElement('button');
  heading.textContent = title;
  hint.textContent = detail;
  button.textContent = action;
  button.onclick = handler;
  box.append(heading, hint, button);
  list.replaceChildren(box);
  pager.hidden = true;
}

function render(requestedPage = 0) {
  if (!records) return;
  const hits = search(records, typedQuery);
  const correction = hits[0]?.rank < 4 ? '' : suggest(typedQuery, words);
  hint.hidden = !correction || !search(records, correction).length;
  hint.querySelector('button').textContent = correction;
  matches = filter(hits, state.value, status.value);
  const groups = typedQuery ? duplicateGroups(matches.filter(h => h.field === 0 && h.rank !== 5)) : [];
  ambiguity.hidden = !groups.length;
  ambiguity.textContent = groups.length === 1
    ? groups[0][1] + ' companies share the registered name “' + groups[0][0] + '”. Compare their CINs and incorporation dates.'
    : groups.length + ' registered names occur more than once. Compare CINs and incorporation dates.';
  download.disabled = !matches.length;
  const direct = matches.filter(hit => hit.rank !== 5).length;
  count.textContent = matches.length && !direct ? 'No direct matches' :
    direct + (direct === 1 ? ' company' : ' companies');
  download.textContent = matches.length > direct ? 'Export all ' + matches.length : 'Export results';
  if (!matches.length) {
    if (hits.length) {
      message('No matches with these filters', hits.length + ' found without filters. Keep your search and try all states and statuses.',
        'Clear filters',  () => { input.value = typedQuery; model.reset(); readInput(); input.focus(); });
    } else {
      const hint = input.value.length > 100
        ? 'Shorten your search to a company name or a single CIN.'
        : 'Try fewer words, a former name or the full company number.';
      message('No company found', hint,
        'Clear search', () => { input.value = ''; readInput(); input.focus(); });
    }
    return;
  }
  displayPage(Math.min(requestedPage, Math.ceil(matches.length / pageSize) - 1));
}

async function load() {
  count.textContent = 'Loading…';
  list.replaceChildren();
  try {
    const response = await fetch('./companies.csv');
    if (!response.ok) throw Error('CSV unavailable');
    const rows = parseCSV(await response.text());
    if (rows.length !== 600) throw Error('Incomplete snapshot');
    for (const [select, key] of [[state, 'state'], [status, 'status']]) {
      const values = new Set(rows.map(row => row[key]));
      for (const value of [...values].sort()) select.add(new Option(value, value));
    }
    records = rows;
    for (const row of rows) {
      for (const word of (row.name + ' ' + row.old_name).match(/[a-z]+/gi)) words.set(word.toLowerCase(), word);
    }
    saveHistory(historyIds.filter(id => rows.some(r => r.company_number === id)));
  } catch (error) {
    console.error(error);
    count.textContent = 'Directory unavailable';
    message('Could not load company data', 'Check your connection and try again.', 'Retry', load);
    return;
  }
  if (model.edited) readInput();
  else restore();
}

function readInput(requestedPage = 0) {
  if (!records) return;
  const effective = model.derive(input.value, options(state), options(status));
  typedQuery = effective.query;
  state.value = effective.state;
  status.value = effective.status;
  render(requestedPage);
}

form.oninput = event => {
  model.edit();
  if (event.target !== input) {
    const isState = event.target === state;
    model.select(isState ? 'state' : 'status', event.target.value);
    const parsed = parseRequest(input.value, options(state), options(status));
    // Drop only the phrase the user overrode, keeping any independent phrase.
    input.value = [isState && parsed.status, parsed.query, !isState && parsed.state && 'in ' + parsed.state]
      .filter(Boolean).join(' ');
  }
  readInput();
};
form.onsubmit = event => { event.preventDefault(); model.edit(); readInput(); };
form.onreset = event => {
  event.preventDefault();
  model.reset();
  input.value = '';
  readInput();
  input.focus();
};
prev.onclick = () => turnPage(-1);
next.onclick = () => turnPage(1);
for (const button of form.querySelectorAll('.examples button, #hint button')) {
  button.onclick = () => {
    if (hint.contains(button)) {
      input.value = model.correct(input.value, button.textContent, options(state), options(status));
    } else {
      form.reset();
      input.value = button.textContent;
    }
    model.edit();
    readInput();
    input.focus();
  };
}

download.onclick = () => {
  const data = exportCSV(matches.map(hit => hit.record));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], {type:'text/csv;charset=utf-8'}));
  link.download = 'companies-' + matches.length + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

function restore() {
  if (!records) return;
  const params = new URLSearchParams(location.hash.slice(1));
  input.value = params.get('q') || '';
  model.restore(params, options(state), options(status));
  const number = Number(params.get('page'));
  readInput(Number.isSafeInteger(number) && number > 0 ? number - 1 : 0);
}
window.addEventListener('hashchange', restore);
document.querySelector('#share').onclick = async event => {
  const button = event.currentTarget;
  const url = new URL(location.href);
  url.hash = new URLSearchParams({q: typedQuery, state: state.value, status: status.value, page: (page || 0) + 1});
  try {
    await navigator.clipboard.writeText(url.href);
    button.textContent = 'Copied!';
    setTimeout(() => { button.textContent = 'Copy link'; }, 1800);
  } catch {
    showDetails('Copy this link', [['Search URL', url.href]]);
  }
};

document.addEventListener('keydown', event => {
  if (dialog.open || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
  const buttons = [...list.querySelectorAll('h2 button')];
  const index = buttons.indexOf(event.target);
  if (event.key === '/' && event.target !== input) {
    event.preventDefault();
    input.focus();
    input.select();
  } else if (event.key === 'Escape' && index >= 0) {
    input.focus();
  } else if (buttons.length && (event.target === input || index >= 0) &&
      ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    if (event.key === 'ArrowUp' && index <= 0) input.focus();
    else buttons[Math.min(index + (event.key === 'ArrowDown' ? 1 : -1), buttons.length - 1)].focus();
  }
});
load();
