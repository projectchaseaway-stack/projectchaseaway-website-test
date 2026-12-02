import { expect, test } from '@playwright/test';

for (const route of ['/', '/work/', '/capabilities/', '/insights/', '/about/', '/contact/', '/privacy/']) {
  test(`route ${route} loads and fits the viewport`, async ({ page }) => {
    const failures: string[] = [];
    page.on('pageerror', error => failures.push(error.message));
    const response = await page.goto(route);
    expect(response?.ok()).toBe(true);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    expect(await page.title()).toMatch(/\S/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(failures).toEqual([]);
  });
}

test('a local example opens its full case study', async ({ page }) => {
  await page.goto('/work/');
  const card = page.getByRole('link', { name: /cellscope/i });
  await card.click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('CellScope');
  await expect(page.getByText(/local demonstration/i).first()).toBeVisible();
});

test('fallback sculpture stays visible when motion is reduced', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const image = page.locator('.sculpture img');
  await expect(image).toBeVisible();
  expect(await image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('.sculpture canvas')).toHaveCount(0);
});

test('homepage navigation is keyboard accessible', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', {name:'Skip to content'})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('local inquiry validates fields and makes no delivery request', async ({ page }) => {
  const outbound: string[] = [];
  await page.route('**/api/inquiry', async route => {
    outbound.push(route.request().method());
    await route.abort();
  });
  await page.goto('/contact/');
  const submit = page.getByRole('button', { name: /test inquiry/i });
  await submit.click();
  await expect(page.locator('#fullName')).toBeFocused();
  await expect(page.getByRole('status')).toContainText('Check the highlighted fields');
  for (const [id, value] of Object.entries({
    fullName: 'Sample Person', email: 'sample@example.invalid', company: 'Example Studio',
    country: 'United States', description: 'Test a clearer handoff for internal project reviews.',
  })) await page.locator('#' + id).fill(value);
  for (const id of ['service', 'budget', 'timeline']) await page.locator('#' + id).selectOption({ index: 1 });
  await page.locator('#consent').check();
  await submit.click();
  await expect(page.getByRole('status')).toContainText('stayed in this browser');
  expect(outbound).toEqual([]);
});
