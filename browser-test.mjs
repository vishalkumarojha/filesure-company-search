// Run with Playwright installed and a local HTTP server on port 8182.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { readFile } from 'node:fs/promises';

const base = 'http://127.0.0.1:8182/';
for (const engine of [chromium, firefox, webkit]) {
  if (process.env.ENGINE && process.env.ENGINE !== engine.name()) continue;
  const options = engine === chromium && process.env.CHROME_PATH ?
    { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox', '--disable-gpu'] } : {};
  const browser = await engine.launch(options);
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + 'checks.html');
    await page.waitForFunction(() => document.querySelector('output').textContent !== 'Checking…');
    assert.match(await page.locator('output').innerText(), /Passed all 40/);
    await page.goto(base);
    const query = page.locator('input[type=search]');
    const total = page.locator('strong');
    await page.waitForSelector('article');
    await query.fill('Active logistics companies in Telangana');
    assert.equal(await page.locator('[aria-label=Status]').inputValue(), 'Active');
    assert.equal(await page.locator('[aria-label=State]').inputValue(), 'Telangana');
    assert((await page.locator('article').count()) >= 2);
    await page.locator('button[type=reset]').click();
    await query.fill('Chandkia');
    assert.equal(await page.locator('#hint button').innerText(), 'Chandika');
    await page.locator('#hint button').click();
    assert.equal(await query.inputValue(), 'Chandika');
    await query.fill('Manthan Logistics Private Limited');
    await page.locator('[aria-label=State]').selectOption('Telangana');
    assert.equal(await total.innerText(), '2 companies');
    const boxes = page.getByRole('checkbox');
    await boxes.nth(0).check();
    await boxes.nth(1).check();
    await page.locator('#compare').click();
    const dialog = page.locator('dialog');
    const comparison = await dialog.innerText();
    assert.match(comparison, /5 Dec 2000/);
    assert.match(comparison, /3,28,00,000/);
    assert.equal(await dialog.locator('.different').count(), 4);
    await page.keyboard.press('Escape');
    await page.locator('#clear').click();
    await query.press('ArrowDown');
    await page.keyboard.press('Enter');
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('#recent').click();
    await dialog.locator('dl button').first().click();
    assert(await dialog.evaluate(element => element.contains(document.activeElement)));
    await page.keyboard.press('Escape');
    assert(await page.locator('#recent').evaluate(element => document.activeElement === element));
    await page.locator('#recent').click();
    await dialog.getByText('Clear history').click();
    await page.goto(base + '#q=Logistics&page=2');
    await page.waitForFunction(() => document.querySelector('nav span').textContent.includes('Page 2'));
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#export').click()]);
    const csv = await readFile(await download.path(), 'utf8');
    assert.equal(csv.split('\r\n').length - 1, parseInt(await total.innerText()));
    await page.locator('button[type=reset]').click();
    await boxes.first().check();
    await page.locator('#next').click();
    await boxes.first().check();
    await page.locator('#compare').click();
    assert.equal(await dialog.locator('dd').count(), 7);
    await page.keyboard.press('Escape');
    await page.locator('#clear').click();
    await query.fill('x'.repeat(10000));
    assert.equal(await total.innerText(), '0 companies');
    // Simulate typing before the CSV arrives and again during a failed load.
    const slow = await browser.newPage({ viewport: {width: 320, height: 740} });
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    let failing = true;
    await slow.route('**/companies.csv', async route => {
      if (failing) {
        await gate;
        await route.fulfill({status: 503, body: 'Unavailable'});
      } else await route.continue();
    });
    await slow.goto(base + '#q=Old', {waitUntil: 'domcontentloaded'});
    const slowInput = slow.locator('[type=search]');
    await slowInput.fill('Chandika');
    release();
    await slow.getByText('Retry', {exact:true}).waitFor();
    assert.equal(await slowInput.inputValue(), 'Chandika');
    await slowInput.fill('Logistics Manthan');
    failing = false;
    await slow.getByText('Retry', {exact:true}).click();
    await slow.waitForSelector('article');
    assert.equal(await slowInput.inputValue(), 'Logistics Manthan');
    assert.equal(await slow.locator('strong').innerText(), '7 companies');
    await slow.close();

    const delayed = await browser.newPage();
    let resume;
    const blocked = new Promise(resolve => { resume = resolve; });
    await delayed.route('**/companies.csv', async route => { await blocked; await route.continue(); });
    await delayed.goto(base + '#q=Manthan', {waitUntil:'domcontentloaded'});
    await delayed.locator('[type=search]').fill('Chandika');
    resume();
    await delayed.waitForSelector('article');
    assert.equal(await delayed.locator('[type=search]').inputValue(), 'Chandika');
    assert.equal(await delayed.locator('strong').innerText(), '20 companies');
    await delayed.close();

    await page.goto(base + '#q=Manthan+Logistics+Private+Limited');
    await page.waitForFunction(() => document.querySelector('strong').textContent === '5 companies');
    const names = await page.locator('article h2 button').evaluateAll(all => all.map(b => b.getAttribute('aria-label')));
    assert.equal(new Set(names).size, 6);
    assert.equal(await page.getByRole('button', {name: /^Manthan Logistics Private Limited, CIN /}).count(), 5);
    for (const name of names.slice(0, 5))
      assert.match(name, /^Manthan Logistics Private Limited, CIN [A-Z0-9]{21}$/);
    assert.match(await page.locator('#ambiguity').innerText(), /5 companies share/);
    await page.locator('[aria-label=State]').selectOption('Telangana');
    await query.fill('Manthan in Rajasthan');
    assert.equal(await page.locator('[aria-label=State]').inputValue(), 'Rajasthan');
    await query.fill('Manthan');
    assert.equal(await page.locator('[aria-label=State]').inputValue(), 'Telangana');
    for (const q of ['Active in Telangana', 'Active companies in Telangana']) {
      await query.fill(q);
      assert.equal(await total.innerText(), '24 companies');
    }
    await page.locator('button[type=reset]').click();
    await query.fill('Kaveriya Trading Private Limited');
    await page.getByText(/^Similar registered names/).waitFor();
    const firstHit = page.locator('article').first();
    await firstHit.scrollIntoViewIfNeeded();
    await firstHit.getByText('Exact registered name', {exact:true}).waitFor();
    await query.fill('Harbourly Electricals Private Limited');
    assert.equal(await page.locator('.historical').count(), 2);
    const stateSelect = page.locator('[aria-label=State]');
    const statusSelect = page.locator('[aria-label=Status]');
    await page.locator('button[type=reset]').click();
    await stateSelect.selectOption('Rajasthan');
    await query.fill('Active Logistcis in Telangana');
    await page.locator('#hint button').click();
    assert.equal(await total.innerText(), '4 companies');
    assert.equal(await stateSelect.inputValue(), 'Telangana');
    assert.equal(await statusSelect.inputValue(), 'Active');
    await query.fill('Logistics');
    assert.equal(await stateSelect.inputValue(), 'Rajasthan');
    await stateSelect.selectOption('Telangana');
    await statusSelect.selectOption('Active');
    await query.fill('Logistcis');
    await page.locator('#hint button').click();
    assert.equal(await total.innerText(), '4 companies');
    await page.locator('button[type=reset]').click();
    await query.fill('Logistics Manthan Private Limited');
    assert.equal(await total.innerText(), '5 companies');
    assert.match(await page.locator('.similar').textContent(), /1 alternative/);
    await query.fill('Manthan Logistics P Ltd');
    assert.equal(await total.innerText(), '5 companies');
    await query.fill('U63241UP2!?023PTC100000');
    assert.match(await page.locator('article b').textContent(), /Unexpected characters/);
    await query.fill('U63241UP2023PTC100000');
    assert.equal(await page.locator('article b').textContent(), 'Exact CIN');
    const latency = await page.evaluate(() => {
      const input = document.querySelector('input[type=search]');
      const times = [];
      for (let i = 0; i < 110; i++) {
        const start = performance.now();
        input.value = ['Manthan', 'Logistics Manthan', 'Agro', 'Everline Foods', 'Chandkia',
          'Kaveriya Trading Private Limited', 'Active in Telangana', 'unknown', 'a', ''][i % 10];
        input.dispatchEvent(new Event('input', {bubbles:true}));
        document.body.getBoundingClientRect();
        if (i >= 10) times.push(performance.now() - start);
      }
      return times.sort((a,b) => a-b);
    });
    console.log(engine.name(), 'handler and layout median/p95 ms', latency[49], latency[94]);
    assert.deepEqual(errors, []);
    console.log(engine.name(), browser.version(), 'layout and interaction checks passed');
  } finally {
    await browser.close();
  }
}
