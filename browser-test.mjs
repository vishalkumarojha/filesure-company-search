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
    assert.deepEqual(errors, []);
    console.log(engine.name(), browser.version(), 'layout and interaction checks passed');
  } finally {
    await browser.close();
  }
}
