import { parseCSV, search, filter } from './search.mjs';

const form = document.querySelector('form');
const input = form.querySelector('input');
const [state, status] = form.querySelectorAll('select');
const count = form.querySelector('strong');
const list = document.querySelector('#results');
const more = document.querySelector('#more');
const template = document.querySelector('template');
const dates = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const pageSize = 20;
let records, matches, shown;

function createRow({ record, field, rank }) {
  const row = template.content.firstElementChild.cloneNode(true);
  row.querySelector('h2').textContent = record.name;
  row.querySelector('code').textContent = record.company_number;
  if (record.old_name) row.querySelector('small').textContent = 'Formerly ' + record.old_name;
  const reason = row.querySelector('b');
  if (rank === 3) reason.textContent = 'Possible match · Check the ' + ['name', 'former name', 'CIN'][field];
  else if (field === 1) reason.textContent = 'Matched former name';
  row.querySelector('span').textContent = record.state;
  const date = row.querySelector('time');
  date.dateTime = record.incorporated;
  date.textContent = dates.format(new Date(record.incorporated));
  const badge = row.querySelector('em');
  badge.textContent = badge.dataset.state = record.status;
  return row;
}

function appendPage() {
  const next = matches.slice(shown, shown + pageSize);
  list.append(...next.map(createRow));
  shown += next.length;
  more.hidden = shown >= matches.length;
  more.textContent = 'Show more (' + shown + ' of ' + matches.length + ')';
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
  more.hidden = true;
}

function render() {
  if (!records) return;
  const hits = search(records, input.value);
  matches = filter(hits, state.value, status.value);
  count.textContent = matches.length + (matches.length === 1 ? ' company' : ' companies');
  if (!matches.length) {
    if (hits.length) {
      message('No matches with these filters', 'Keep your search and try all states and statuses.',
        'Clear filters', () => { state.value = status.value = ''; render(); input.focus(); });
    } else {
      message('No company found', 'Try fewer words, a former name or the full company number.',
        'Clear search', () => { input.value = ''; render(); input.focus(); });
    }
    return;
  }
  list.replaceChildren();
  shown = 0;
  appendPage();
}

async function load() {
  count.textContent = 'Loading companies…';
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
  } catch (error) {
    console.error(error);
    count.textContent = 'Directory unavailable';
    message('Could not load company data', 'Check your connection and try again.', 'Retry', load);
    return;
  }
  render();
}

form.oninput = render;
form.onsubmit = event => { event.preventDefault(); render(); };
// Set all controls before rendering, independent of the native reset event timing.
form.onreset = event => {
  event.preventDefault();
  input.value = state.value = status.value = '';
  render();
  input.focus();
};
more.onclick = appendPage;
for (const button of form.querySelectorAll('.examples button')) {
  button.onclick = () => {
    form.reset();
    input.value = button.textContent;
    render();
    input.focus();
  };
}
load();
