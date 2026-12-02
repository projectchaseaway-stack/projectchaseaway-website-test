import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('../', import.meta.url));
const home = pathToFileURL(path.join(root, 'preview.html')).href;
const profile = await mkdtemp(path.join(process.env.CHASEAWAY_QA_TEMP || tmpdir(), 'chaseaway-offline-qa-'));
const errors = [];
const external = [];
let browser;

try {
  browser = await chromium.launchPersistentContext(profile, {
    channel: process.env.CHROME_PATH ? undefined : 'chrome',
    executablePath: process.env.CHROME_PATH,
    chromiumSandbox: process.env.CHASEAWAY_ISOLATED_QA !== '1',
    headless: true, reducedMotion: 'reduce',
  });
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url())) external.push(request.url()); });

  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto(home);
    await page.getByRole('heading', { level: 1 }).waitFor();
    assert.match(await page.locator('h1').innerText(), /next\s+version/i);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    const nav = page.getByRole('navigation', { name: width < 760 ? 'Mobile navigation' : 'Main navigation', exact: true });
    if (width < 760) await page.getByText('Menu', { exact: true }).click();
    await nav.getByRole('link', { name: /^Work\b/ }).click();
    assert.match(page.url(), /\/offline\/work\/index.html$/);
    const studies = await page.locator('a.story-link').evaluateAll(links => links.map(link => link.href));
    assert.equal(studies.length, 4);
    assert.equal(new Set(studies).size, 4);
    for (const url of studies) {
      await page.goto(url);
      assert.match(page.url(), /\/work\/[a-z0-9-]+\/index.html$/);
      await page.locator('article h1').waitFor();
      assert.ok((await page.locator('article h1').innerText()).trim());
      await page.locator('article img').first().evaluate(img => img.decode());
      await page.getByRole('link', { name: /All work/ }).click();
      assert.match(page.url(), /\/work\/index.html$/);
    }
  }
  // Follow all local navigation links, including contact, privacy and insights.
  const queue = [home];
  const seen = new Set();
  while (queue.length) {
    const url = queue.pop();
    if (seen.has(url)) continue;
    seen.add(url);
    await page.goto(url);
    assert.equal(await page.locator('h1').count(), 1, url);
    await page.locator('img').evaluateAll(images => Promise.all(images.map(image => {
      image.loading = 'eager';
      return image.decode();
    })));
    const links = await page.locator('a[href]').evaluateAll(items => items.map(link => {
      const url = new URL(link.href);
      url.hash = '';
      return url.href;
    }));
    for (const href of links.filter(link => link.startsWith('file:'))) if (!seen.has(href)) queue.push(href);
  }
  assert.ok(seen.size >= 11, 'Publicly linked pages: ' + seen.size);
  await page.goto(pathToFileURL(path.join(root, 'offline/contact/index.html')).href);
  await page.getByRole('button', { name: 'Test inquiry' }).click();
  assert.equal(await page.locator('#fullName').evaluate(field => field === document.activeElement), true);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log('Offline checks passed: desktop and mobile navigation, four independent case-study pages, ' + seen.size + ' linked pages, decoded images, inquiry validation, zero external requests.');
} finally {
  await browser?.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
}
