import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test('egen router ger direkt svar och säker partnerhandoff på mobil', async ({ page }) => {
  await page.goto('/bredband/mobilt-bredband/?qa=1', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://sankkostnaden.se/bredband/mobilt-bredband/');
  await expect(page.getByRole('heading', { level: 1, name: 'Mobilt bredband med egen router – jämför utan bindningstid' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Kan jag använda routern jag redan har?' })).toBeVisible();
  await expect(page.getByText('Ja, om routern är olåst och fungerar i operatörens nät.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(3);

  const cta = page.getByRole('link', { name: 'Jämför aktuella alternativ' });
  await expect(cta).toHaveAttribute('href', '#guide-partners');
  await cta.click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#guide-partners');

  const partners = page.locator('#guide-partners a[data-partner]');
  expect(await partners.count()).toBeGreaterThan(0);
  for (const link of await partners.all()) {
    await expect(link).toHaveAttribute('rel', /sponsored/);
    await expect(link).toHaveAttribute('data-category', 'bredband');
    await expect(link).toHaveAttribute('data-intent', 'mobile-broadband');
  }
  await expect(page.getByText(/kan visa både bundna och obundna alternativ/)).toBeVisible();
  const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('bred guide länkar till den specifika mobilvägen', async ({ page }) => {
  await page.goto('/bredband/utan-bindningstid/?qa=1', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('link', { name: 'Mobilt bredband med egen router' })).toHaveAttribute('href', '/bredband/mobilt-bredband/');
});
