import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, Clipboard, PiggyBank, RotateCcw, Wifi } from 'lucide-react';
import { emitAnalyticsEvent } from '../lib/clientAttribution';
import styles from '../styles/BroadbandContractDecision.module.css';

type RunKind = 'idle' | 'real' | 'example';
type Overlap = 'unanswered' | 'none' | 'confirmed' | 'unknown';
type SwitchDate = 'unanswered' | 'confirmed' | 'unknown';

type FormState = {
  currentMonthly: string;
  campaignPrice: string;
  campaignMonths: string;
  regularPrice: string;
  oneTimeFees: string;
  overlap: Overlap;
  overlapMonths: string;
  switchDate: SwitchDate;
};

const emptyForm: FormState = {
  currentMonthly: '',
  campaignPrice: '',
  campaignMonths: '',
  regularPrice: '',
  oneTimeFees: '',
  overlap: 'unanswered',
  overlapMonths: '',
  switchDate: 'unanswered',
};

const exampleForm: FormState = {
  currentMonthly: '549',
  campaignPrice: '299',
  campaignMonths: '6',
  regularPrice: '599',
  oneTimeFees: '499',
  overlap: 'confirmed',
  overlapMonths: '2',
  switchDate: 'confirmed',
};

const money = new Intl.NumberFormat('sv-SE', {
  style: 'currency',
  currency: 'SEK',
  maximumFractionDigits: 0,
});

function parseValue(value: string) {
  if (!value.trim()) return null;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function NumberField({ label, value, onChange, suffix = 'kr', hint, max }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  suffix?: string;
  hint?: string;
  max?: number;
}) {
  return <label className={styles.field}>
    <span>{label}</span>
    {hint && <small>{hint}</small>}
    <div>
      <input type='number' min='0' max={max} step='1' inputMode='decimal' value={value} onChange={event => onChange(event.target.value)} />
      <b>{suffix}</b>
    </div>
  </label>;
}

export default function BroadbandContractDecision({ after }: { after?: React.ReactNode }) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [runKind, setRunKind] = useState<RunKind>('idle');
  const [copied, setCopied] = useState(false);
  const startTracked = useRef(false);
  const resultTracked = useRef(false);

  const values = useMemo(() => ({
    current: parseValue(form.currentMonthly),
    campaign: parseValue(form.campaignPrice),
    months: parseValue(form.campaignMonths),
    regular: parseValue(form.regularPrice),
    fees: parseValue(form.oneTimeFees) ?? 0,
    overlapMonths: parseValue(form.overlapMonths),
  }), [form]);

  const missing = useMemo(() => {
    const items: string[] = [];
    if (values.current === null || values.current <= 0) items.push('nuvarande månadspris från fakturan');
    if (values.campaign === null) items.push('det nya erbjudandets pris');
    if (values.months === null || values.months < 1 || values.months > 12 || !Number.isInteger(values.months)) items.push('hur många månader erbjudandepriset gäller (1–12)');
    if (values.months !== null && values.months < 12 && (values.regular === null || values.regular <= 0)) items.push('ordinarie pris efter kampanjen');
    if (form.overlap === 'unanswered') items.push('om du får dubbel kostnad under bytet');
    if (form.overlap === 'unknown') items.push('bekräftat slutdatum eller besked om dubbel kostnad');
    if (form.overlap === 'confirmed' && (values.overlapMonths === null || values.overlapMonths < 1 || values.overlapMonths > 12 || !Number.isInteger(values.overlapMonths))) items.push('antal bekräftade överlappsmånader (1–12)');
    if (form.switchDate === 'unanswered' || form.switchDate === 'unknown') items.push('bekräftelse på när nuvarande avtal kan avslutas');
    return items;
  }, [form.overlap, form.switchDate, values]);

  const result = useMemo(() => {
    if (missing.length || values.current === null || values.campaign === null || values.months === null) return null;
    const regularMonths = 12 - values.months;
    const regularPrice = regularMonths > 0 ? (values.regular ?? 0) : 0;
    const overlapCost = form.overlap === 'confirmed' ? values.current * (values.overlapMonths ?? 0) : 0;
    const stayTotal = values.current * 12;
    const switchTotal = values.campaign * values.months + regularPrice * regularMonths + values.fees + overlapCost;
    const breakEven = Math.floor(switchTotal / 12);
    const difference = Math.abs(stayTotal - switchTotal);
    const outcome = stayTotal < switchTotal ? 'stay' : stayTotal > switchTotal ? 'switch' : 'equal';
    return { stayTotal, switchTotal, breakEven, difference, overlapCost, regularMonths, outcome };
  }, [form.overlap, missing.length, values]);

  const canTrack = () => typeof window !== 'undefined' && !new URLSearchParams(window.location.search).has('qa');
  const track = (eventName: string, params: Record<string, unknown> = {}) => {
    if (canTrack()) emitAnalyticsEvent(eventName, { source: 'broadband_contract_decision', ...params });
  };

  const beginRealRun = () => {
    setRunKind('real');
    setCopied(false);
    if (!startTracked.current) {
      startTracked.current = true;
      track('broadband_contract_start', { mode: 'real' });
    }
  };

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    beginRealRun();
    setForm(current => ({ ...current, [key]: value }));
  };

  useEffect(() => {
    if (!result || runKind !== 'real' || resultTracked.current) return;
    resultTracked.current = true;
    track('broadband_contract_result', { mode: 'real', result_state: 'valid' });
  }, [result, runKind]);

  const useExample = () => {
    setRunKind('example');
    setForm(exampleForm);
    setCopied(false);
    startTracked.current = false;
    resultTracked.current = false;
    track('broadband_contract_example', { mode: 'example' });
  };

  const reset = () => {
    setRunKind('idle');
    setForm(emptyForm);
    setCopied(false);
    startTracked.current = false;
    resultTracked.current = false;
  };

  const negotiationText = result
    ? `Hej! Mitt bredband kostar nu ${money.format(values.current ?? 0)} per månad. Ett jämförbart alternativ kostar ${money.format(result.switchTotal)} under 12 månader inklusive de avgifter och den överlapp jag har bekräftat. För att det inte ska bli dyrare att stanna behöver mitt pris vara högst ${money.format(result.breakEven)} per månad under samma period. Kan ni bekräfta pris, hastighet, bindningstid och eventuell utrustningsavgift skriftligt?`
    : '';

  const copyNegotiation = async () => {
    if (!negotiationText) return;
    await navigator.clipboard.writeText(negotiationText);
    setCopied(true);
    track('broadband_negotiation_copy', { mode: runKind });
  };

  return <>
    <header className={styles.topbar}>
      <Link href='/' className={styles.brand}><PiggyBank size={20} /><strong>Sänk Kostnaden</strong></Link>
      <span>Bredbandsavtalskoll</span>
    </header>
    <main className={styles.shell}>
      <Link href='/bredband/' className={styles.back}><ArrowLeft size={16} /> Till bredband</Link>

      <section className={styles.hero}>
        <div className={styles.icon}><Wifi size={24} /></div>
        <p className={styles.kicker}>BESLUTSVERKTYG · BREDBAND</p>
        <h1>Bredbandet blev dyrare. Behålla, förhandla eller byta?</h1>
        <p>Ta fram senaste fakturan och ett verkligt erbjudande. Vi jämför samma 12 månader, räknar bekräftad dubbel kostnad en gång och visar vad ditt nuvarande pris högst får vara för att det ska löna sig att stanna.</p>
        <button type='button' className={styles.exampleButton} onClick={useExample}>Visa ett färdigt exempel</button>
      </section>

      <section className={styles.formCard} aria-label='Uppgifter för bredbandsbeslutet'>
        <div className={styles.sectionHeading}>
          <span>1</span><div><h2>Din faktura</h2><p>Ange vad bredbandet faktiskt kostar nu, inte ett gammalt kampanjpris.</p></div>
        </div>
        <NumberField label='Nuvarande månadspris' value={form.currentMonthly} onChange={value => update('currentMonthly', value)} suffix='kr/mån' />

        <div className={styles.sectionHeading}>
          <span>2</span><div><h2>Erbjudandet du jämför med</h2><p>Fyll i ett verkligt erbjudande för samma hastighet och utrustning.</p></div>
        </div>
        <div className={styles.grid}>
          <NumberField label='Erbjudandepris per månad' value={form.campaignPrice} onChange={value => update('campaignPrice', value)} suffix='kr/mån' />
          <NumberField label='Antal månader med priset' value={form.campaignMonths} onChange={value => update('campaignMonths', value)} suffix='mån' max={12} />
          <NumberField label='Ordinarie pris därefter' value={form.regularPrice} onChange={value => update('regularPrice', value)} suffix='kr/mån' hint='Kan lämnas tomt om erbjudandepriset gäller alla 12 månader.' />
          <NumberField label='Start-, frakt- och routeravgifter' value={form.oneTimeFees} onChange={value => update('oneTimeFees', value)} suffix='kr' hint='Lämna tomt om inga sådana avgifter finns.' />
        </div>

        <div className={styles.sectionHeading}>
          <span>3</span><div><h2>Kan du faktiskt byta?</h2><p>Okända datum ger en checklista, inte ett råd.</p></div>
        </div>
        <fieldset className={styles.choiceGroup}>
          <legend>När kan nuvarande avtal avslutas?</legend>
          <label><input type='radio' name='switch-date' checked={form.switchDate === 'confirmed'} onChange={() => update('switchDate', 'confirmed')} /> Jag har bekräftat att bytet kan ske</label>
          <label><input type='radio' name='switch-date' checked={form.switchDate === 'unknown'} onChange={() => update('switchDate', 'unknown')} /> Datumet är inte bekräftat</label>
        </fieldset>
        <fieldset className={styles.choiceGroup}>
          <legend>Betalar du båda avtalen samtidigt under bytet?</legend>
          <label><input type='radio' name='overlap' checked={form.overlap === 'none'} onChange={() => update('overlap', 'none')} /> Nej, ingen dubbel kostnad</label>
          <label><input type='radio' name='overlap' checked={form.overlap === 'confirmed'} onChange={() => update('overlap', 'confirmed')} /> Ja, antal månader är bekräftat</label>
          <label><input type='radio' name='overlap' checked={form.overlap === 'unknown'} onChange={() => update('overlap', 'unknown')} /> Jag vet inte ännu</label>
        </fieldset>
        {form.overlap === 'confirmed' && <NumberField label='Bekräftade månader med dubbel kostnad' value={form.overlapMonths} onChange={value => update('overlapMonths', value)} suffix='mån' max={12} />}
      </section>

      <section className={styles.result} aria-live='polite' data-testid='broadband-decision-result'>
        {!result ? <>
          <span>UNDERLAGET ÄR INTE KLART</span>
          <h2>Vi ger inget råd förrän kostnader och bytesdatum går att jämföra.</h2>
          <p>Komplettera:</p>
          <ul>{missing.map(item => <li key={item}><Check size={17} /> {item}</li>)}</ul>
        </> : <>
          <span>{runKind === 'example' ? 'EXEMPEL · INTE DINA UPPGIFTER' : 'DITT 12-MÅNADERSBESLUT'}</span>
          <h2>{result.outcome === 'stay'
            ? <>Behålla är <strong>{money.format(result.difference)}</strong> billigare under 12 månader.</>
            : result.outcome === 'switch'
              ? <>Byta är <strong>{money.format(result.difference)}</strong> billigare under 12 månader.</>
              : <>Alternativen kostar lika mycket under 12 månader.</>}</h2>
          <div className={styles.totals}>
            <div><span>Behålla</span><strong data-testid='stay-total'>{money.format(result.stayTotal)}</strong></div>
            <div><span>Byta</span><strong data-testid='switch-total'>{money.format(result.switchTotal)}</strong></div>
          </div>
          <p data-testid='post-campaign-price'>Pris efter kampanjen: {values.months === 12 && values.regular === null ? 'okänt' : `${money.format(values.regular ?? values.campaign ?? 0)} / mån`}.</p>
          {result.overlapCost > 0 && <p>Byteskostnaden innehåller {form.overlapMonths} bekräftade överlappsmånader, totalt {money.format(result.overlapCost)}, exakt en gång.</p>}
          <div className={styles.breakEven}>
            <span>DIN FÖRHANDLINGSBRYTPUNKT</span>
            <strong data-testid='break-even'>{money.format(result.breakEven)} / mån</strong>
            <p>Om operatören kan ge dig högst detta pris under 12 månader blir det inte dyrare att stanna än att ta erbjudandet. Det är en beräkning från dina uppgifter, inte ett livepris eller löfte.</p>
          </div>
          <div className={styles.negotiation}>
            <h3>Text att kopiera till förhandlingen</h3>
            <p>{negotiationText}</p>
            <button type='button' onClick={copyNegotiation}><Clipboard size={17} /> {copied ? 'Kopierad' : 'Kopiera texten'}</button>
          </div>
          <div className={styles.confirmList}>
            <h3>Be om skriftlig bekräftelse</h3>
            <ul><li>pris under och efter kampanjen</li><li>hastighet och adress</li><li>bindnings- och uppsägningstid</li><li>router, frakt och övriga avgifter</li></ul>
          </div>
          <button type='button' className={styles.resetButton} onClick={reset}><RotateCcw size={16} /> Räkna på nytt</button>
        </>}
      </section>

      {result && after && <section className={styles.partners} data-testid='broadband-decision-partners'>
        <div className={styles.partnerIntro}><span>ANNONSLÄNKAR · EFTER DITT RESULTAT</span><h2>Kontrollera ett verkligt alternativ på din adress</h2><p>Resultatet ovan är din egen beräkning. Ett listat partneralternativ är inte automatiskt billigast.</p></div>
        {after}
      </section>}

      <aside className={styles.note}><strong>Verktygets gräns</strong><p>Vi hämtar inga livepriser och vet inte vad som finns på din adress. Jämför samma hastighet, utrustning och villkor. Dina belopp stannar i webbläsaren och skickas inte i mätningen.</p></aside>
    </main>
  </>;
}
