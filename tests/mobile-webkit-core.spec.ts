import { expect, test } from '@playwright/test';

// Runs against Playwright WebKit on Linux with narrow iPhone-like viewports.
// This is useful Safari-engine regression, NOT a real iPhone / BrowserStack pass.
const pages=[
 {href:'/',heading:/Sänk kostnaden/},
 {href:'/elavtal/',heading:/Jämför elavtal\. Välj med bättre koll/},
 {href:'/bredband/',heading:/Hitta bredband som passar ditt hem/},
 {href:'/mobil/',heading:/Jämför mobilabonnemang utan att betala/},
 {href:'/forsakring/',heading:/Välj rätt försäkringsskydd/},
 {href:'/ekonomi/',heading:/Jämför hela lånekostnaden/},
 {href:'/app/',heading:/Vilket avtal bör du kontrollera först/},
];
for(const width of [360,390,430]){
 for(const target of pages){
  test('WebKit iPhone-width '+width+' '+target.href+' maintains a usable first screen',async({page})=>{
   await page.setViewportSize({width,height:844});
   await page.goto(target.href+'?qa=1',{waitUntil:'domcontentloaded'});
   await expect(page.getByRole('heading',{level:1,name:target.heading})).toBeVisible();
   const gap=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-document.documentElement.clientWidth);
   expect(gap).toBeLessThanOrEqual(1);
   if(target.href==='/app/'){
    const question=page.getByRole('group',{name:'Vad stämmer bäst om ditt elavtal?'});
    await expect(question.getByRole('button')).toHaveCount(3);
   }else{
    expect(await page.locator('a:visible').count()).toBeGreaterThan(0);
   }
  });
 }
}
test('WebKit mobile browser supports keyboard navigation, affiliate labels and real-price fallback',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/elavtal/?qa=1');
 await expect(page.locator('a[data-placement="electricity_hub_comparison"]')).toHaveAttribute('rel',/sponsored/);
 await expect(page.locator('a[data-placement="electricity_hub_supplier"][data-partner="Tibber"]')).toHaveAttribute('href',/go\.adt242\.com/);
 await expect(page.getByTestId('electricity-spot-prices')).toBeVisible();
 const nav=page.getByRole('navigation',{name:'Snabbnavigering'});
 await expect(nav).toBeVisible();
 const first=nav.getByRole('link').first();
 await first.focus();
 await expect(first).toBeFocused();
});


async function openBroadbandDecisionFromHome(page: import('@playwright/test').Page) {
  await page.goto('/?qa=1', { waitUntil: 'domcontentloaded' });
  const entry = page.getByTestId('home-broadband-decision');
  await expect(entry).toBeVisible();
  await expect(entry).toHaveAttribute('href', '/verktyg/forstaarskostnad-bredband/');
  await page.goto('/verktyg/forstaarskostnad-bredband/?qa=1', { waitUntil: 'domcontentloaded' });
}

for (const width of [360, 390]) {
  test(`WebKit broadband decision has an explicit mobile finish at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await openBroadbandDecisionFromHome(page);
    await page.getByLabel('Nuvarande månadspris').fill('549');
    await page.getByLabel('Erbjudandepris per månad').fill('299');
    await page.getByLabel('Antal månader med priset').fill('6');
    await page.getByLabel('Ordinarie pris därefter').fill('599');
    await page.getByLabel('Start-, frakt- och routeravgifter').fill('499');
    await page.getByLabel('Jag har bekräftat att bytet kan ske').check();
    await page.getByLabel('Nej, ingen dubbel kostnad').check();

    const finish = page.getByTestId('broadband-show-decision');
    await expect(finish).toBeVisible();
    await finish.click();

    const result = page.getByTestId('broadband-decision-result');
    await expect(result).toBeFocused();
    await expect(result).toBeInViewport();
    await expect(result).toContainText('Byta är 701 kr billigare');
    await expect(page.getByTestId('stay-total')).toContainText('6 588');
    await expect(page.getByTestId('switch-total')).toContainText('5 887');
    await expect(page.getByTestId('break-even')).toContainText('490');
    await page.screenshot({ path: `test-results/screenshots/broadband-mobile-finish-${info.project.name}-${width}.png`, fullPage: true });
  });
}

test('WebKit broadband finish explains missing input without clearing entered values', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openBroadbandDecisionFromHome(page);
  const current = page.getByLabel('Nuvarande månadspris');
  await current.fill('549');
  await page.getByTestId('broadband-show-decision').click();

  const feedback = page.getByTestId('broadband-form-feedback');
  await expect(feedback).toBeFocused();
  await expect(feedback).toBeInViewport();
  await expect(feedback).toContainText('det nya erbjudandets pris');
  await expect(feedback).toContainText('bekräftelse på när nuvarande avtal kan avslutas');
  await expect(current).toHaveValue('549');
  await feedback.getByRole('button', { name: 'det nya erbjudandets pris' }).click();
  await expect(page.getByLabel('Erbjudandepris per månad')).toBeFocused();
  await expect(page.getByTestId('broadband-decision-result')).not.toContainText('billigare under 12 månader');
});

test('WebKit broadband example reveals an example result without partner offers', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openBroadbandDecisionFromHome(page);
  await page.getByRole('button', { name: 'Visa ett färdigt exempel' }).click();

  const result = page.getByTestId('broadband-decision-result');
  await expect(result).toBeFocused();
  await expect(result).toBeInViewport();
  await expect(result).toContainText('EXEMPEL · INTE DINA UPPGIFTER');
  await expect(page.getByTestId('broadband-decision-partners')).toHaveCount(0);
});

test('WebKit mobile broadband answers own-router intent before partner handoff', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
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

test('WebKit no-binding guide links to the specific mobile path', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/bredband/utan-bindningstid/?qa=1', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('link', { name: 'Mobilt bredband med egen router' })).toHaveAttribute('href', '/bredband/mobilt-bredband/');
});
