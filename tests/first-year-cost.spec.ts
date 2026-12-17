import { expect, test, type Page } from '@playwright/test';

const prototypeRoute = '/experiments/forstaarskostnad/';
const commercialRoute = '/verktyg/forstaarskostnad/';
const broadbandRoute = '/verktyg/forstaarskostnad-bredband/';

async function openExactComparison(page: Page) {
  const start = page.getByTestId('first-year-start');
  await start.getByRole('button', {name: /Ja, jämför mina priser/}).click();
  await page.getByRole('button', {name: /Exakt med kampanjer och avgifter/}).click();
}

async function fillOfferA(page: Page) {
  await openExactComparison(page);
  const offer = page.getByTestId('offer-a');
  const inputs = offer.locator('input[type="number"]');
  await inputs.nth(0).fill('199');
  await inputs.nth(1).fill('6');
  await inputs.nth(2).fill('449');
  await inputs.nth(3).fill('0');
  await inputs.nth(4).fill('299');
}

async function fillOfferB(page: Page) {
  const offer = page.getByTestId('offer-b');
  const inputs = offer.locator('input[type="number"]');
  await inputs.nth(0).fill('349');
  await inputs.nth(1).fill('12');
  await inputs.nth(2).fill('499');
  await inputs.nth(3).fill('0');
  await inputs.nth(4).fill('0');
}

test('calculates first-year cost and comparison correctly', async ({ page }) => {
  await page.goto(prototypeRoute);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,nofollow,noarchive');

  await fillOfferA(page);
  await fillOfferB(page);

  await expect(page.getByTestId('offer-a-total')).toContainText('4 187');
  await expect(page.getByTestId('offer-b-total')).toContainText('4 188');
  await expect(page.getByTestId('comparison-result')).toContainText('Alternativ A');
  await expect(page.getByTestId('comparison-result')).toContainText('1 kr');
});

test('never compares a filled offer against an empty offer', async ({ page }) => {
  await page.goto(commercialRoute);
  await fillOfferA(page);

  await expect(page.getByTestId('comparison-result')).toContainText('Komplettera uppgifterna innan vi jämför');
  await expect(page.getByTestId('comparison-result')).not.toContainText('billigare första året');
  await expect(page.getByTestId('first-year-commercial-cta')).toHaveCount(0);
});

test('commercial tool hands off to active mobile comparison only after both offers are filled', async ({ page }) => {
  await page.goto(commercialRoute);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,nofollow,noarchive');

  await fillOfferA(page);
  await fillOfferB(page);

  const cta = page.getByTestId('first-year-commercial-cta');
  await expect(cta).toBeVisible();
  await expect(cta).toHaveAttribute('href', '#commercial-mobile-options');
  await cta.click();

  await expect(page).toHaveURL(/#commercial-mobile-options$/);
  await expect(page.getByText('Vilka operatörer är mest relevanta för dig?')).toBeVisible();
  await expect(page.locator('a[rel~="sponsored"]')).not.toHaveCount(0);
});

test('mobile comparison exposes the first-year cost tool without changing metadata', async ({ page }) => {
  await page.goto('/mobil/billigaste-mobilabonnemanget/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://sankkostnaden.se/mobil/billigaste-mobilabonnemanget/');
  const link = page.getByRole('link', { name: /Räkna förstaårskostnaden/i });
  await expect(link).toHaveAttribute('href', '/verktyg/forstaarskostnad/?src=mobil_billigaste');
});

for (const viewport of [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
]) {
  test(`commercial mobile layout has no horizontal overflow @ ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(commercialRoute);
    await fillOfferA(page);
    await fillOfferB(page);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test('campaign period is capped at 12 months', async ({ page }) => {
  await page.goto(prototypeRoute);
  await openExactComparison(page);
  const inputs = page.getByTestId('offer-a').locator('input[type="number"]');
  await inputs.nth(0).fill('100');
  await inputs.nth(1).fill('24');
  await inputs.nth(2).fill('999');
  await expect(page.getByTestId('offer-a-total')).toContainText('1 200');
});

test('broadband decision never treats a blank post-campaign price as zero', async ({ page }) => {
  await page.goto(broadbandRoute + '?qa=1');
  await page.getByLabel('Nuvarande månadspris').fill('549');
  await page.getByLabel('Erbjudandepris per månad').fill('299');
  await page.getByLabel('Antal månader med priset').fill('6');
  await page.getByLabel('Start-, frakt- och routeravgifter').fill('499');
  await page.getByLabel('Jag har bekräftat att bytet kan ske').check();
  await page.getByLabel('Nej, ingen dubbel kostnad').check();

  await expect(page.getByTestId('broadband-decision-result')).toContainText('UNDERLAGET ÄR INTE KLART');
  await expect(page.getByTestId('broadband-decision-result')).toContainText('ordinarie pris efter kampanjen');
  await expect(page.getByTestId('broadband-decision-result')).not.toContainText('billigare under 12 månader');
  await expect(page.getByTestId('broadband-decision-partners')).toHaveCount(0);
});

test('broadband decision keeps its running example visibly separate', async ({ page }) => {
  await page.goto(broadbandRoute + '?qa=1');
  await page.getByRole('button', { name: /Visa ett färdigt exempel/ }).click();

  await expect(page.getByTestId('broadband-decision-result')).toContainText('EXEMPEL · INTE DINA UPPGIFTER');
  await expect(page.getByTestId('stay-total')).toContainText('6 588');
  await expect(page.getByTestId('switch-total')).toContainText('6 985');
});

test('a 12-month broadband campaign may produce a result while the later price is unknown', async ({ page }) => {
  await page.goto(broadbandRoute + '?qa=1');
  await page.getByLabel('Nuvarande månadspris').fill('549');
  await page.getByLabel('Erbjudandepris per månad').fill('299');
  await page.getByLabel('Antal månader med priset').fill('12');
  await page.getByLabel('Jag har bekräftat att bytet kan ske').check();
  await page.getByLabel('Nej, ingen dubbel kostnad').check();

  await expect(page.getByTestId('switch-total')).toContainText('3 588');
  await expect(page.getByTestId('post-campaign-price')).toContainText('Pris efter kampanjen: okänt');
  await expect(page.getByTestId('broadband-decision-partners')).toBeVisible();
});


test('broadband negotiation ceiling never rounds above the comparable 12-month cost', async ({ page }) => {
  await page.goto(broadbandRoute + '?qa=1');
  await page.getByLabel('Nuvarande månadspris').fill('549');
  await page.getByLabel('Erbjudandepris per månad').fill('299');
  await page.getByLabel('Antal månader med priset').fill('6');
  await page.getByLabel('Ordinarie pris därefter').fill('599');
  await page.getByLabel('Start-, frakt- och routeravgifter').fill('499');
  await page.getByLabel('Jag har bekräftat att bytet kan ske').check();
  await page.getByLabel('Nej, ingen dubbel kostnad').check();

  await expect(page.getByTestId('switch-total')).toContainText('5 887');
  await expect(page.getByTestId('break-even')).toContainText('490');
  await expect(page.getByTestId('break-even')).not.toContainText('491');
  await expect(page.getByText(/behöver mitt pris vara högst 490\s+kr per månad/)).toBeVisible();
});

test('broadband decision counts confirmed overlap once and reveals partners only after a complete result', async ({ page }) => {
  await page.goto(broadbandRoute + '?qa=1');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,nofollow,noarchive');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://sankkostnaden.se/verktyg/forstaarskostnad-bredband/');
  await expect(page.getByText('BESLUTSVERKTYG · BREDBAND')).toBeVisible();
  await expect(page.getByTestId('broadband-decision-partners')).toHaveCount(0);
  await page.getByLabel('Nuvarande månadspris').fill('549');
  await page.getByLabel('Erbjudandepris per månad').fill('299');
  await page.getByLabel('Antal månader med priset').fill('6');
  await page.getByLabel('Ordinarie pris därefter').fill('599');
  await page.getByLabel('Start-, frakt- och routeravgifter').fill('499');
  await page.getByLabel('Jag har bekräftat att bytet kan ske').check();
  await page.getByLabel('Ja, antal månader är bekräftat').check();
  await page.getByLabel('Bekräftade månader med dubbel kostnad').fill('2');
  await expect(page.getByTestId('broadband-decision-result')).toContainText('Behålla är 397 kr billigare');
  await expect(page.getByTestId('stay-total')).toContainText('6 588');
  await expect(page.getByTestId('switch-total')).toContainText('6 985');
  await expect(page.getByTestId('break-even')).toContainText('582');
  await expect(page.getByTestId('broadband-decision-partners')).toBeVisible();
  await expect(page.locator('a[rel~="sponsored"]')).not.toHaveCount(0);
});

test('cheapest broadband guide exposes first-year calculator without changing metadata', async ({ page }) => {
  await page.goto('/bredband/billigaste-bredbandet/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://sankkostnaden.se/bredband/billigaste-bredbandet/');
  await expect(page.getByRole('heading', { level: 1, name: /Billigaste bredbandet/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /Räkna förstaårskostnaden/i })).toHaveAttribute('href', '/verktyg/forstaarskostnad-bredband/?src=billigaste_bredbandet');
});

test('broadband no-binding guide exposes switch calendar without changing metadata', async ({ page }) => {
  await page.goto('/bredband/utan-bindningstid/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://sankkostnaden.se/bredband/utan-bindningstid/');
  await expect(page.getByRole('link', { name: /Öppna byteskalendern/i })).toHaveAttribute('href', '/verktyg/byteskalender/?kategori=bredband&src=bredband_utan_bindning');
});

for (const viewport of [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
]) {
  test(`commercial broadband layout has no horizontal overflow @ ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(broadbandRoute + '?qa=1');
    await page.getByRole('button', { name: 'Visa ett färdigt exempel' }).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

for (const [route, category] of [[commercialRoute,'mobil']] as const) {
  test('first useful result without any bill fields for '+category, async ({page}) => {
    await page.goto(route);
    await expect(page.getByTestId('first-year-start')).toBeVisible();
    await expect(page.getByTestId('offer-a')).toBeVisible();
    await expect(page.getByTestId('offer-b')).toBeVisible();
    await page.getByRole('button',{name:/Visa aktuella alternativ/}).click();
    await expect(page.getByTestId('offer-a')).toHaveCount(0);
    await expect(page.getByTestId('first-year-no-prices')).toBeVisible();
    const early = page.getByTestId('first-year-early-partners');
    await expect(early).toHaveAttribute('href',category==='mobil'?'#commercial-mobile-options':'#commercial-broadband-options');
    await early.click();
    await expect(page.locator('a[rel~="sponsored"]')).not.toHaveCount(0);
    await expect(page.getByTestId('comparison-result')).toHaveCount(0);
  });
  test('quick ordinary prices compare only stated 12-month scenario for '+category, async ({page}) => {
    await page.goto(route);
    await page.getByRole('button',{name:/Ja, jämför mina priser/}).click();
    const a = page.getByTestId('offer-a');
    const b = page.getByTestId('offer-b');
    await expect(a.locator('input[type="number"]')).toHaveCount(1);
    await a.getByLabel('Ordinarie månadspris').fill('249');
    await b.getByLabel('Ordinarie månadspris').fill('299');
    await expect(a.getByTestId('offer-a-total')).toContainText('2 988');
    await expect(b.getByTestId('offer-b-total')).toContainText('3 588');
    await expect(page.getByTestId('comparison-result')).toContainText('600 kr');
    await expect(page.getByTestId('comparison-result')).toContainText('Förenklad beräkning');
    await page.getByRole('button',{name:/Exakt med kampanjer och avgifter/}).click();
    await expect(a.locator('input[type="number"]')).toHaveCount(5);
    await expect(a.getByLabel('Ordinarie pris / mån')).toHaveValue('249');
  });
}
for(const width of [360,390,430,1024,1440]){
 test('first-year click-first layout no horizontal overflow '+width,async({page})=>{
  await page.setViewportSize({width,height:860});
  await page.goto(commercialRoute);
  await page.getByRole('button',{name:/Visa aktuella alternativ/}).click();
  const overflow = await page.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
 });
}

for (const route of [commercialRoute]) {
  test('switching detailed to quick and back never leaks hidden campaign fees into the result: '+route, async ({page}) => {
    await page.goto(route);
    await fillOfferA(page);
    await fillOfferB(page);
    await expect(page.getByTestId('offer-a-total')).toContainText('4 187');
    await expect(page.getByTestId('offer-b-total')).toContainText('4 188');
    await page.getByRole('button',{name:'Snabb jämförelse'}).click();
    await expect(page.getByTestId('offer-a').locator('input[type="number"]')).toHaveCount(1);
    await expect(page.getByTestId('offer-a-total')).toContainText('5 388');
    await expect(page.getByTestId('offer-b-total')).toContainText('5 988');
    await expect(page.getByTestId('comparison-result')).toContainText('600 kr');
    await expect(page.getByTestId('comparison-result')).toContainText('Förenklad beräkning');
    await page.getByRole('button',{name:'Exakt med kampanjer och avgifter'}).click();
    await expect(page.getByTestId('offer-a-total')).toContainText('4 187');
    await expect(page.getByTestId('offer-b-total')).toContainText('4 188');
    await expect(page.getByTestId('comparison-result')).toContainText('1 kr');
  });
}


/* Full-journey visual design acceptance: one shared palette on real pages, not mocks. */
for(const width of [360,390,430,1024,1440]){
  test('premium design foundation remains consistent for family and broadband at '+width+'px',async({page},info)=>{
    await page.setViewportSize({width,height:width<=430?844:900});
    await page.goto('/mobil/lonar-sig-familjeabonnemang/?qa=1');
    const tokens=await page.evaluate(()=>{
      const root=getComputedStyle(document.documentElement);
      return {
        canvas:root.getPropertyValue('--sk-canvas').trim(),
        ink:root.getPropertyValue('--sk-ink').trim(),
        action:root.getPropertyValue('--sk-action').trim(),
        surface:root.getPropertyValue('--sk-surface-soft').trim(),
        theme:document.querySelector('meta[name="theme-color"]')?.getAttribute('content')
      };
    });
    expect(tokens).toEqual({
      canvas:'#faf9f5',ink:'#101d42',action:'#234bd1',surface:'#f2f4ed',theme:'#101d42'
    });
    await page.getByRole('button',{name:/Nej, visa familjeabonnemang/}).click();
    await expect(page.getByTestId('family-mobile-no-prices')).toBeVisible();
    await expect(page.locator('a[rel~="sponsored"]').first()).toBeVisible();
    let overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({path:`test-results/screenshots/premium-family-${info.project.name}-${width}.png`,fullPage:true});
    await page.getByRole('button',{name:/Ja, räkna på våra priser/}).click();
    const quick=page.getByTestId('family-quick-calculator');
    await quick.getByLabel('Vad betalar ni tillsammans idag?').fill('550');
    await quick.getByLabel('Pris för familjens huvudabonnemang').fill('299');
    await quick.getByLabel('Pris per extra person (skriv 0 om gratis)').fill('49');
    await page.getByRole('button',{name:/Jämför era månadskostnader/}).click();
    await expect(page.getByTestId('family-mobile-result')).toBeVisible();
    expect(await page.getByTestId('family-mobile-result').evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(16, 37, 77)');
    await page.screenshot({path:`test-results/screenshots/premium-family-result-${info.project.name}-${width}.png`,fullPage:true});

    await page.goto('/verktyg/forstaarskostnad-bredband/?qa=1');
    await page.getByRole('button',{name:'Visa ett färdigt exempel'}).click();
    const decision=page.getByTestId('broadband-decision-result');
    await expect(decision).toBeVisible();
    expect(await decision.evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(16, 37, 77)');
    await expect(page.getByTestId('broadband-decision-partners')).toHaveCount(0);
    overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({path:`test-results/screenshots/premium-first-year-${info.project.name}-${width}.png`,fullPage:true});
  });
}



test('homepage makes the verified broadband decision tool the first product path', async ({ page }) => {
  await page.goto('/?qa=1');
  const decision = page.getByTestId('home-broadband-decision');
  await expect(decision).toBeVisible();
  await expect(decision).toHaveAttribute('href', '/verktyg/forstaarskostnad-bredband/');
  await expect(decision).toContainText('Räkna på mitt bredband');
  await expect(decision).not.toHaveAttribute('rel', /sponsored/);
  expect(await page.evaluate(() => {
    const decision = document.querySelector('[data-testid="home-broadband-decision"]');
    const category = document.querySelector('[data-testid="v10-category-bredband"]');
    return Boolean(decision && category && (decision.compareDocumentPosition(category) & Node.DOCUMENT_POSITION_FOLLOWING));
  })).toBe(true);
});

test('broadband hub leads with the internal decision before the sponsored address check', async ({ page }) => {
  await page.goto('/bredband/?qa=1');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://sankkostnaden.se/bredband/');
  const actions = page.locator('.categoryHeroActions a');
  await expect(actions.first()).toHaveAttribute('href', '/verktyg/forstaarskostnad-bredband/');
  await expect(actions.first()).toContainText('Behålla, förhandla eller byta');
  await expect(actions.first()).not.toHaveAttribute('rel', /sponsored/);
  const sponsored = page.locator('.categoryHeroActions a[rel~="sponsored"]');
  if (await sponsored.count()) {
    await expect(sponsored).toContainText('Kontrollera utbud på min adress');
  }
});
