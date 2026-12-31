import Head from 'next/head';
import { useState } from 'react';
import { annualCheckIcs, planAnnualCheck, stockholmToday } from '../../lib/annualCheckCalendar';
import legacyStyles from '../../styles/LegacyJourney.module.css';
import Link from 'next/link';
import InteractiveChecklist from '../../components/InteractiveChecklist';
import { ArrowLeft, ArrowRight, Check, PiggyBank } from 'lucide-react';

const checklist = [
  'Hämta de senaste fakturorna – använd verkligt betalt pris, inte listpris.',
  'Skriv upp ordinarie pris och när eventuell rabatt eller kampanj tar slut.',
  'Notera bindningstid och uppsägningstid innan du ändrar något.',
  'Ta bort tillägg, extra surf, hastighet eller skydd som du inte behöver.',
  'Jämför likvärdiga alternativ och räkna hela kostnaden över tolv månader.',
  'Kontrollera nästa stora avtal när det första är klart.',
];

function Avtalspaminelse() {
  const [notice, setNotice] = useState(false);
  const [date, setDate] = useState('');
  const [days, setDays] = useState<30 | 60>(30);
  const [error, setError] = useState(false);
  const today = date ? stockholmToday() : '';
  const plan = date ? planAnnualCheck(date, notice, days, today) : null;

  function download() {
    if (!plan?.reminder) return;
    try {
      const file = new Blob([annualCheckIcs(plan.reminder, crypto.randomUUID())], {type:'text/calendar;charset=utf-8'});
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'avtalskontroll.ics';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setError(false);
    } catch { setError(true); }
  }

  return <section aria-labelledby='avtalspaminelse-title' id='avtalspaminelse'>
    <h2 id='avtalspaminelse-title'>Planera nästa avtalskontroll</h2>
    <p>Har ett nytt mobil- eller bredbandsvillkor meddelats? För en ändring som omfattas av reglerna räknas tre kalendermånader från <strong>underrättelsen</strong>, inte från dagen då det nya priset börjar gälla. En rabatt som löper ut enligt avtalet är något annat. Vid vanlig förnyelse, kontrollera avtalets egen uppsägningstid.</p>
    <details>
      <summary>Undantag och källor</summary>
      <p>Regeln gäller inte en ändring som bara gynnar dig, är administrativ utan nackdel eller krävs enligt lag. Vid bindningstid ska du också kontrollera vilket giltigt skäl operatören angett och om det står i avtalet. Kontrollera kostnaden för utrustning separat. Kalenderdatumet är en planeringsreferens, inte ett besked om din rätt eller exakt sista dag; exempelvis kan helgdagar påverka en lagstadgad frist.</p>
      <p><a href='https://www.konsumentverket.se/varor-och-tjanster/andring-av-pris-eller-villkor-i-telekomavtal/'>Konsumentverkets vägledning</a> · <a href='https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-2022482-om-elektronisk-kommunikation_sfs-2022-482/'>Lagen om elektronisk kommunikation, 7 kap. 12–16 §§</a></p>
    </details>
    <fieldset style={{display:'grid',gap:'0.75rem',minWidth:0}}>
      <legend>Frivillig kalenderfil</legend>
      <label>Vad ska du följa upp? <select value={notice?'notice':'review'} onChange={e=>{setNotice(e.target.value==='notice');setDate('');setError(false);}}>
        <option value='review'>Förnyelse eller kampanjslut</option><option value='notice'>Meddelad ändring av telekomvillkor</option>
      </select></label>
      <label>{notice?'Datum då du fick underrättelsen':'Förnyelse- eller kampanjslutdatum'} <input type='date' value={date} onChange={e=>{setDate(e.target.value);setError(false);}}/></label>
      <label>Planera kontroll <select value={days} onChange={e=>setDays(e.target.value==='60'?60:30)}>
        <option value='30'>30 dagar före</option><option value='60'>60 dagar före</option>
      </select></label>
    </fieldset>
    <p aria-live='polite'>{!date?'Vet du inte datumet? Börja med att leta upp avtalet eller meddelandet.':
      !plan?'Kontrollera datumet. En underrättelse ska ha kommit fram innan du räknar från den.':
      `Referens: ${plan.reference}. ${plan.reminder?`Kalenderpost: ${plan.reminder}.`:'Referensen är idag eller har passerat. Kontrollera dina villkor direkt.'}`}</p>
    {plan?.reminder&&<button type='button' className='secondary' onClick={download}>Ladda ned kalenderfil (.ics)</button>}
    {error&&<p role='alert'>Kalenderfilen kunde inte skapas. Lägg gärna in kontrollen manuellt.</p>}
    <p>Datumet hanteras i webbläsaren och skickas inte till oss. Öppna filen i din kalender; den skapar en heldagspost, inte ett garanterat larm.</p>
  </section>;
}

export default function ArskollFastaKostnader() {
  return (
    <>
      <Head>
        <title>Årskoll av fasta kostnader – checklista och avtalspåminnelse</title>
        <meta name='description' content='Gratis årskoll för hushållets fasta kostnader. Gå igenom el, bredband, mobil och försäkring steg för steg och hitta avtal som är värda att jämföra.'/>
        <link rel='canonical' href='https://sankkostnaden.se/guide/arskoll-fasta-kostnader/'/><script type='application/ld+json' dangerouslySetInnerHTML={{__html: JSON.stringify({'@context':'https://schema.org','@type':'Article',headline:"Årskoll av fasta kostnader – checklista och avtalspåminnelse",description:"Gratis årskoll för hushållets fasta kostnader. Gå igenom el, bredband, mobil och försäkring steg för steg och hitta avtal som är värda att jämföra.",url:"https://sankkostnaden.se/guide/arskoll-fasta-kostnader/",dateModified:'2026-12-31',publisher:{'@type':'Organization',name:'Sänk Kostnaden',url:'https://sankkostnaden.se/'}})}} />
      </Head>
      <header className='topbar'><Link className='brand' href='/'><span className='brandMark'><PiggyBank size={22}/></span><span>Sänk Kostnaden</span></Link></header>
      <main>
        <section className={'guideHero '+legacyStyles.hero}><div className='guideWrap'><Link className='back' href='/'><ArrowLeft size={16}/> Startsidan</Link><div className='guideIcon'><Check size={25}/></div><p className='kicker'>GRATIS CHECKLISTA • UPPDATERAD 31 DECEMBER 2026</p><h1>Årskoll av hushållets fasta kostnader</h1><p className='lead'>En enkel kontroll en gång om året kan fånga kampanjpriser som löpt ut, onödiga tillägg och avtal som inte längre passar hushållet. Börja med de största posterna och gå vidare därifrån.</p></div></section>
        <article className={'article guideWrap '+legacyStyles.content}>
          <InteractiveChecklist title='Din årskoll, ett steg i taget' description='Gå igenom sex verkliga kontrollpunkter, i valfri ordning. Du behöver inte byta något för att använda listan.' items={checklist} nextHref='/verktyg/hushallskostnadskollen/' nextLabel='Räkna dina faktiska kostnader'/>
          <div className='intentActions'><Link className='primary' href='/verktyg/hushallskostnadskollen/'>Räkna hushållets kostnader <ArrowRight size={16}/></Link><Link className='secondary' href='/app/'>Prioritera vilka avtal du bör granska</Link></div>
          <Avtalspaminelse />
          <h2>1. Bredband: kontrollera adressen först</h2><p>Utbudet kan skilja mellan adresser. Börja därför med vad som faktiskt går att beställa och jämför sedan totalpris, hastighet och bindningstid.</p><div className='intentActions'><Link className='primary' href='/bredband/bredband-pa-min-adress/'>Kontrollera bredband <ArrowRight size={16}/></Link><Link className='secondary' href='/bredband/vilken-hastighet-behover-jag/'>Hur snabbt behöver du?</Link></div>
          <h2>2. El: jämför mer än öre per kWh</h2><p>Påslag, fasta avgifter, avtalsform och villkor påverkar vad du faktiskt betalar. Använd din egen årsförbrukning när du jämför.</p><div className='intentActions'><Link className='primary' href='/elavtal/jamfor-elavtal/'>Jämför elavtal <ArrowRight size={16}/></Link><Link className='secondary' href='/elavtal/sa-laser-du-elfakturan/'>Läs elfakturan</Link></div>
          <h2>3. Mobil: räkna hela familjen</h2><p>Kontrollera hur mycket surf som faktiskt används och vad priset blir efter kampanjperioden. För familjer är totalen för alla abonnemang viktigare än priset på en enskild rad.</p><div className='intentActions'><Link className='primary' href='/mobil/billigaste-mobilabonnemanget/'>Jämför mobil <ArrowRight size={16}/></Link><Link className='secondary' href='/mobil/familjeabonnemang/'>Familjeabonnemang</Link></div>
          <h2>4. Försäkring: jämför samma skydd</h2><p>Kontrollera premie, självrisk och omfattning tillsammans. Att sänka premien genom att ta bort ett skydd du behöver är inte samma sak som att sänka kostnaden.</p><div className='intentActions'><Link className='primary' href='/forsakring/jamfor-forsakring/'>Jämför försäkring <ArrowRight size={16}/></Link><Link className='secondary' href='/forsakring/vad-kostar-hemforsakring/'>Vad kostar hemförsäkring?</Link></div><h2>5. Lån: jämför total kostnad, inte bara månadsbelopp</h2><p>Om du har privatlån eller funderar på att samla lån ska du jämföra effektiv ränta, avgifter, löptid och total återbetalning. En lägre månadskostnad kan annars bero på längre återbetalningstid.</p><div className='intentActions'><Link className='primary' href='/ekonomi/'>Jämför lånekostnader <ArrowRight size={16}/></Link></div>
          <p>Vill du först kartlägga vilka poster som är störst kan du läsa <Link href='/guide/hushallets-fasta-kostnader-2026/'>guiden till hushållets fasta kostnader</Link> och därefter använda checklistan här.</p><div className='note'><strong>Spara sidan till nästa år.</strong> Gör samma kontroll när ett större avtal löper ut eller när ett kampanjpris går över till ordinarie pris.</div>
          <p className='disclosure'>Sänk Kostnaden kan finansieras genom affiliatelänkar som markeras tydligt. Vi rekommenderar att du alltid kontrollerar pris, innehåll och kostnader för att ändra eller avsluta ett avtal innan du byter.</p>
        </article>
      </main>
    </>
  );
}
