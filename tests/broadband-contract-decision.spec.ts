import { expect, test, type Page } from '@playwright/test';

const route = '/verktyg/forstaarskostnad-bredband/';

async function fillRealDecision(page: Page) {
  await page.getByLabel('Nuvarande månadspris').fill('549');
  await page.getByLabel('Erbjudandepris per månad').fill('299');
  await page.getByLabel('Antal månader med priset').fill('6');
  await page.getByLabel('Ordinarie pris därefter').fill('599');
  await page.getByLabel('Start-, frakt- och routeravgifter').fill('499');
  await page.getByLabel('Jag har bekräftat att bytet kan ske').check();
  await page.getByLabel('Ja, antal månader är bekräftat').check();
  await page.getByLabel('Bekräftade månader med dubbel kostnad').fill('2');
}

test('makes the documented keep-or-switch decision and counts overlap once', async ({ page }) => {
  await page.goto(route + '?qa=1');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,nofollow,noarchive');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://sankkostnaden.se/verktyg/forstaarskostnad-bredband/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Behålla, förhandla eller byta');

  await fillRealDecision(page);
  const result = page.getByTestId('broadband-decision-result');
  await expect(result).toContainText('Behålla är 397 kr billigare');
  await expect(page.getByTestId('stay-total')).toContainText('6 588');
  await expect(page.getByTestId('switch-total')).toContainText('6 985');
  await expect(page.getByTestId('break-even')).toContainText('582');
  await expect(result).toContainText('2 bekräftade överlappsmånader');
  await expect(page.getByTestId('broadband-decision-partners')).toBeVisible();
  await expect(page.locator('a[rel~="sponsored"]')).not.toHaveCount(0);
});

test('unknown dates or incomplete offer produce a checklist, not a decision or partners', async ({ page }) => {
  await page.goto(route + '?qa=1');
  await page.getByLabel('Nuvarande månadspris').fill('549');
  await page.getByLabel('Erbjudandepris per månad').fill('299');
  await page.getByLabel('Antal månader med priset').fill('6');
  await page.getByLabel('Datumet är inte bekräftat').check();
  await page.getByLabel('Jag vet inte ännu').check();
  const result = page.getByTestId('broadband-decision-result');
  await expect(result).toContainText('Vi ger inget råd');
  await expect(result).toContainText('ordinarie pris efter kampanjen');
  await expect(result).not.toContainText('billigare under 12 månader');
  await expect(page.getByTestId('broadband-decision-partners')).toHaveCount(0);
});

test('example is visibly separated and never emits real start or result events', async ({ page }) => {
  await page.addInitScript(() => {
    (window as Window & { capturedEvents?: unknown[][]; gtag?: (...args: unknown[]) => void }).capturedEvents = [];
    (window as Window & { capturedEvents?: unknown[][]; gtag?: (...args: unknown[]) => void }).gtag = (...args: unknown[]) => {
      (window as Window & { capturedEvents?: unknown[][] }).capturedEvents?.push(args);
    };
  });
  await page.goto(route);
  await page.getByRole('button', { name: 'Visa ett färdigt exempel' }).click();
  await expect(page.getByTestId('broadband-decision-result')).toContainText('EXEMPEL · INTE DINA UPPGIFTER');
  const names = await page.evaluate(() => ((window as Window & { capturedEvents?: unknown[][] }).capturedEvents || []).map(event => event[1]));
  expect(names).toContain('broadband_contract_example');
  expect(names).not.toContain('broadband_contract_start');
  expect(names).not.toContain('broadband_contract_result');
});

test('real journey emits one start and one valid result without amounts', async ({ page }) => {
  await page.addInitScript(() => {
    (window as Window & { capturedEvents?: unknown[][]; gtag?: (...args: unknown[]) => void }).capturedEvents = [];
    (window as Window & { capturedEvents?: unknown[][]; gtag?: (...args: unknown[]) => void }).gtag = (...args: unknown[]) => {
      (window as Window & { capturedEvents?: unknown[][] }).capturedEvents?.push(args);
    };
  });
  await page.goto(route);
  await page.getByLabel('Nuvarande månadspris').fill('5');
  await page.getByLabel('Nuvarande månadspris').fill('549');
  let events = await page.evaluate(() => (window as Window & { capturedEvents?: unknown[][] }).capturedEvents || []);
  expect(events.filter(event => event[1] === 'broadband_contract_start')).toHaveLength(1);
  expect(events.filter(event => event[1] === 'broadband_contract_result')).toHaveLength(0);

  await fillRealDecision(page);
  await expect.poll(async () => page.evaluate(() => (window as Window & { capturedEvents?: unknown[][] }).capturedEvents || [])).toEqual(expect.arrayContaining([expect.arrayContaining(['event', 'broadband_contract_result'])]));
  events = await page.evaluate(() => (window as Window & { capturedEvents?: unknown[][] }).capturedEvents || []);
  expect(events.filter(event => event[1] === 'broadband_contract_start')).toHaveLength(1);
  expect(events.filter(event => event[1] === 'broadband_contract_result')).toHaveLength(1);
  const serialized = JSON.stringify(events.filter(event => ['broadband_contract_start', 'broadband_contract_result'].includes(String(event[1]))));
  expect(serialized).not.toMatch(/549|299|599|499|6588|6985|397|582/);
});

test('qa mode emits no analytics and mobile layout does not overflow', async ({ page }) => {
  await page.addInitScript(() => {
    (window as Window & { capturedEvents?: unknown[][]; gtag?: (...args: unknown[]) => void }).capturedEvents = [];
    (window as Window & { capturedEvents?: unknown[][]; gtag?: (...args: unknown[]) => void }).gtag = (...args: unknown[]) => {
      (window as Window & { capturedEvents?: unknown[][] }).capturedEvents?.push(args);
    };
  });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(route + '?qa=1');
  await fillRealDecision(page);
  expect(await page.evaluate(() => (window as Window & { capturedEvents?: unknown[][] }).capturedEvents || [])).toHaveLength(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});
