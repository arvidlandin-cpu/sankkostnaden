import assert from 'node:assert/strict';
import { annualCheckIcs, planAnnualCheck, stockholmToday } from '../lib/annualCheckCalendar';
import {test,expect} from '@playwright/test';
import {mkdirSync,readFileSync} from 'node:fs';
/* P0S browser evidence: ten legacy guide routes and household tool.
   No outbound partner clicks, no analytics requests intentionally fired. */
const routes=[
 ['basta-bredbandet','/bredband/basta-bredbandet/','bredband'],
 ['billigaste-bredbandet','/bredband/billigaste-bredbandet/','bredband'],
 ['bredband-adress','/bredband/bredband-pa-min-adress/','bredband'],
 ['billigaste-elavtalet','/elavtal/billigaste-elavtalet/','el'],
 ['rorligt-fast-kvartspris','/elavtal/rorligt-fast-kvartspris/','el'],
 ['elfaktura','/elavtal/sa-laser-du-elfakturan/','el'],
 ['arskoll','/guide/arskoll-fasta-kostnader/','text'],
 ['hushallets-fasta-kostnader','/guide/hushallets-fasta-kostnader-2026/','text'],
 ['sank-fasta-kostnader','/guide/sank-fasta-kostnader/','text'],
 ['sank-kostnader-automatiskt','/guide/sank-kostnader-automatiskt/','text'],
 ['hushallskostnadskollen','/verktyg/hushallskostnadskollen/','tool']
] as const;
for(const width of [390,1440]){
 test('P0S genuine screenshots and structure at '+width,async({page})=>{
  test.setTimeout(240000);
  await page.setViewportSize({width,height:width===390?844:900});
  mkdirSync('test-results/p0s-legacy-journey-evidence',{recursive:true});
  for(const [name,path,kind] of routes){
   const resp=await page.goto(path+'?qa=1',{waitUntil:'domcontentloaded'});
   expect(resp?.ok(),name+' HTTP').toBeTruthy();
   await expect(page.locator('main h1')).toHaveCount(1);
   const h1Width=await page.locator('main h1').evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));
   expect(h1Width.scroll,name+' heading must fit its own box').toBeLessThanOrEqual(h1Width.client+1);
   const hero=page.locator('main section.guideHero').first();
   await expect(hero).toBeVisible();
   const bg=await hero.evaluate(el=>getComputedStyle(el).backgroundImage);
   expect(bg,name+' must not load generic old photo').not.toContain('7019025');
   const photo=hero.locator('[data-testid^="legacy-photo-"]');
   if(kind==='bredband'||kind==='el'){
     await expect(photo).toHaveCount(1);
     await expect(photo).toHaveAttribute('src',`/design/category-${kind}.webp`);
     if(width<761){
       await expect(photo).toBeHidden();
     }else{
       await expect(photo).toBeVisible();
       await expect.poll(()=>photo.evaluate((e:HTMLImageElement)=>e.complete&&e.naturalWidth>=1200),{timeout:20000,message:name+' local illustration should decode'}).toBeTruthy();
       await photo.evaluate((e:HTMLImageElement)=>e.decode());
       const src=await photo.evaluate((e:HTMLImageElement)=>e.currentSrc);
       expect(new URL(src).pathname).toBe(`/design/category-${kind}.webp`);
     }
   }else{
     await expect(photo).toHaveCount(0);
   }
   await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://sankkostnaden.se'+path);
   expect(await page.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-document.documentElement.clientWidth),name+' overflow').toBeLessThanOrEqual(1);
   await page.screenshot({path:'test-results/p0s-legacy-journey-evidence/'+name+'-'+width+'-firstscreen.png',fullPage:false,animations:'disabled'});
   await page.screenshot({path:'test-results/p0s-legacy-journey-evidence/'+name+'-'+width+'-fullpage.png',fullPage:true,animations:'disabled'});
   if(kind==='tool'){
     const picker=page.getByTestId('household-category-picker');
     await expect(picker).toBeVisible();
     if(width===390){
       const firstChoiceTop=await picker.getByRole('button',{name:'El',exact:true}).evaluate(el=>el.getBoundingClientRect().top);
       expect(firstChoiceTop,'first usable choice must appear before the phone dock').toBeLessThan(755);
     }
     await picker.getByRole('button',{name:'El',exact:true}).click();
     await expect(page.getByRole('textbox',{name:/El, kronor per månad/})).toBeVisible();
     await page.getByRole('textbox',{name:/El, kronor per månad/}).fill('500');
     await expect(page.getByTestId('household-known-subtotal')).toContainText('6 000 kr per år');
   }
  }
 });
}


test('notice reference is three calendar months, clamped including leap years', () => {
  assert.equal(planAnnualCheck('2026-01-31', true, 30, '2026-02-01')?.reference, '2026-04-30');
  assert.equal(planAnnualCheck('2027-11-30', true, 60, '2027-12-01')?.reference, '2028-02-29');
  assert.equal(planAnnualCheck('2026-11-30', true, 60, '2026-12-01')?.reference, '2027-02-28');
});
test('unknown/future notices and expired reminders do not export', () => {
  for (const bad of ['', '2026-02-30', '2027-01-01']) assert.equal(planAnnualCheck(bad, true, 30, '2026-12-29'), null);
  assert.equal(planAnnualCheck('2026-09-29', true, 30, '2026-12-29')?.reminder, null);
  assert.equal(planAnnualCheck('2027-01-01', false, 60, '2026-12-29')?.reminder, '2026-12-29');
  assert.equal(stockholmToday(new Date('2026-12-29T23:30:00Z')), '2026-12-30');
});
test('calendar contains only local reminder date, generic title and static return URL', () => {
  const uid = 'a'.repeat(36);
  const text = annualCheckIcs('2026-12-29', uid, new Date('2026-12-28T12:05:15Z'));
  assert.match(text, /DTSTART;VALUE=DATE:20261229\r\n/);
  assert.match(text, /DTSTAMP:20261228T120515Z\r\n/);
  assert.deepEqual(text.match(/^URL:.*$/gm), ['URL:https://sankkostnaden.se/guide/arskoll-fasta-kostnader/#avtalspaminelse']);
  assert.doesNotMatch(text, /DTEND|ATTENDEE|ORGANIZER|TRIGGER/);
});

test('telekomdatum stannar lokalt och kalenderfilen har rätt innehåll på mobil',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
 await page.goto('/guide/arskoll-fasta-kostnader/?qa=1#avtalspaminelse');
 const region=page.getByRole('region',{name:'Planera nästa avtalskontroll'});
 await expect(region.getByText(/tre kalendermånader från/)).toBeVisible();
 await expect(region.getByRole('button',{name:/Ladda ned kalenderfil/})).toHaveCount(0);
 const sent:string[]=[];
 page.on('request',req=>{if(/^https?:/.test(req.url()))sent.push(req.url()+' '+(req.postData()??''));});
 await region.getByLabel('Vad ska du följa upp?').selectOption('notice');
 await region.getByLabel('Datum då du fick underrättelsen').fill('2026-11-30');
 await expect(region.getByText(/Referens: 2027-02-28. Kalenderpost: 2027-01-29/)).toBeVisible();
 const download=page.waitForEvent('download');
 await region.getByRole('button',{name:/Ladda ned kalenderfil/}).click();
 const saved=await download;
 expect(saved.suggestedFilename()).toBe('avtalskontroll.ics');
 const item=readFileSync(await saved.path(),'utf8');
 expect(item).toContain('DTSTART;VALUE=DATE:20270129');
 expect(item).toContain('URL:https://sankkostnaden.se/guide/arskoll-fasta-kostnader/#avtalspaminelse\r\n');
 expect(item).not.toMatch(/20261130|20270228|ATTENDEE|ORGANIZER|TRIGGER/);
 await expect(page).toHaveURL(/\?qa=1#avtalspaminelse$/);
 const stored=await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage),document.cookie]));
 expect(stored+' '+sent.join(' ')).not.toMatch(/2026.?11.?30|2027.?02.?28|2027.?01.?29/);
});
