import { parseCSV, search, filter } from './search.mjs?v=2';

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
let records, matches, page;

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
  dialog.showModal();
}

document.querySelector('#help').onclick = () => showDetails('Search tips', [
  ['Similar names', 'Try Manthan Logistics. Compare the CIN and incorporation date before choosing a record.'],
  ['Former names', 'Try Everline Foods to find the current name and see what matched.'],
  ['Spelling', 'Try Chandkia. A possible match means the spelling may differ. Check the CIN.'],
  ['Full record', 'Select a company to see its paid-up capital and other details.']
]);

function createRow({ record, field, rank }) {
  const row = template.content.firstElementChild.cloneNode(true);
  row.querySelector('button').textContent = record.name;
  row.onclick = () => {
    if (window.getSelection().toString()) return;
    showDetails(record.name, [
      ['Company number (CIN)', record.company_number],
      ['Former name', record.old_name || 'No former name listed'],
      ['State', record.state],
      ['Incorporated', dates.format(new Date(record.incorporated))],
      ['Status', record.status],
      ['Paid-up capital', money.format(record.paid_up_capital_inr)]
    ]);
  };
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

function displayPage(index) {
  page = index;
  const start = index * pageSize;
  const total = Math.ceil(matches.length / pageSize);
  list.replaceChildren(...matches.slice(start, start + pageSize).map(createRow));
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
      const hint = input.value.length > 100
        ? 'Shorten your search to a company name or a single CIN.'
        : 'Try fewer words, a former name or the full company number.';
      message('No company found', hint,
        'Clear search', () => { input.value = ''; render(); input.focus(); });
    }
    return;
  }
  displayPage(0);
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
prev.onclick = () => turnPage(-1);
next.onclick = () => turnPage(1);
for (const button of form.querySelectorAll('.examples button')) {
  button.onclick = () => {
    form.reset();
    input.value = button.textContent;
    render();
    input.focus();
  };
}
load();
