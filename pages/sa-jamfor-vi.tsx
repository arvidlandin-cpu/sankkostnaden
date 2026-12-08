import Head from 'next/head';
import trustStyles from '../styles/TrustPages.module.css';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, PiggyBank } from 'lucide-react';

export default function SaJamforVi() {
  return (
    <>
      <Head>
        <title>Så jämför vi – Sänk Kostnaden</title>
        <meta name='description' content='Så arbetar Sänk Kostnaden med jämförelser, urval, årskostnad och kommersiella länkar.'/>
        <link rel='canonical' href='https://sankkostnaden.se/sa-jamfor-vi/'/>
      </Head>
      <header className='topbar'>
        <Link className='brand' href='/'><span className='brandMark'><PiggyBank size={22}/></span><span>Sänk Kostnaden</span></Link>
      </header>
      <main>
        <section className={'guideHero '+trustStyles.hero}>
          <div className='guideWrap'>
            <Link className='back' href='/'><ArrowLeft size={16}/> Startsidan</Link>
            <p className='kicker'>SÅ JÄMFÖR VI</p>
            <h1>Så jämför vi</h1>
            <p className='lead'>Vi försöker göra hushållskostnader jämförbara genom att börja med verklig nytta och total kostnad, inte med den högsta provisionen.</p>
          </div>
        </section>
        <article className='article guideWrap'>
          <h2>Våra grundprinciper</h2>
          <div className='checkList'>
            {[
              'Räkna på hela året, inte bara kampanjmånaden',
              'Jämför så lika produkter och villkor som möjligt',
              'Synliggör bindningstid, avgifter och andra viktiga begränsningar',
              'Skilj redaktionell information från kommersiella länkar',
              'Påstå inte att urvalet omfattar hela marknaden när det inte gör det',
            ].map(x=><p key={x}><Check size={18}/>{x}</p>)}
          </div>
          <h2>Hur partnerurvalet fungerar</h2>
          <p>Vi kan bara tjäna provision på företag vars partnerprogram vi är godkända i. Det innebär att kommersiella alternativ på sajten kan vara ett mindre urval än hela marknaden. En högre ersättning är inte i sig skäl att beskriva ett alternativ som bättre.</p>
          <h2>Hur alternativen visas</h2>
          <p>Guider och behovssidor begränsar antalet kommersiella alternativ för att hålla valet överskådligt. Uttalade jämförelsesidor kan visa fler relevanta aktiva partners. Placeringen ska inte tolkas som en fullständig marknadsranking.</p>
          <h2>Priser förändras</h2>
          <p>Priser, kampanjer och villkor kan ändras snabbt. Därför ska uppgifter alltid kontrolleras hos leverantören innan avtal tecknas. Våra guider fokuserar främst på hur du ska jämföra, snarare än att lova att ett visst pris alltid är lägst.</p>
          <div className='note'><strong>Rättelseprincip:</strong> om vi upptäcker att sakinformation är felaktig eller inaktuell ska den korrigeras när sidan uppdateras.</div>

          <h2 id='fortsatt-jamforelse'>Fortsätt med din jämförelse</h2>
          <p>Välj den återkommande kostnad du vill kontrollera. Nästa sida hjälper dig att jämföra på lika villkor innan du tar ställning till ett alternativ.</p>
          <div className='trafficLinks'>
            <Link href='/elavtal/jamfor-elavtal/'><strong>Jämför elavtal <ArrowRight size={16}/></strong><span>Räkna på årsförbrukning, påslag, fasta avgifter och avtalsform.</span></Link>
            <Link href='/bredband/'><strong>Jämför bredband <ArrowRight size={16}/></strong><span>Kontrollera utbud, hastighet, kampanj och kostnad efter kampanjen.</span></Link>
            <Link href='/mobil/'><strong>Jämför mobilabonnemang <ArrowRight size={16}/></strong><span>Utgå från surfbehov, täckning och hela kostnaden över tolv månader.</span></Link>
            <Link href='/forsakring/jamfor-forsakring/'><strong>Jämför försäkring <ArrowRight size={16}/></strong><span>Jämför pris först när omfattning, självrisk och villkor är likvärdiga.</span></Link>
          </div>
          <div className='note'><strong>Osäker på var du ska börja?</strong> Summera hushållets återkommande kostnader i vår <Link href='/verktyg/hushallskostnadskollen/'>hushållskostnadskoll</Link> och välj sedan vilken post som är mest värd att kontrollera.</div>
        </article>
      </main>
    </>
  );
}
