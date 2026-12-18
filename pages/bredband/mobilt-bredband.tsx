import { ArrowRight, Clock3, Router, Wifi } from 'lucide-react';
import IntentGuide from '../../components/IntentGuide';

export default function Page() {
  // The target is rendered by IntentGuide after this page-specific answer.
  const partnerAnchor = '#' + 'guide-partners';
  return (
    <IntentGuide
      title='Mobilt bredband med egen router – jämför utan bindningstid'
      description='Se om din router kan användas med ett nytt SIM och vilka kostnader som kan fortsätta efter att du sagt upp abonnemanget.'
      kicker='MOBILT BREDBAND · EGEN ROUTER'
      canonical='https://sankkostnaden.se/bredband/mobilt-bredband/'
      category='bredband'
      intent='mobile-broadband'
      intro={
        <section className='routerAnswer' aria-labelledby='router-answer-title'>
          <p className='answerEyebrow'>KORT SVAR</p>
          <h2 id='router-answer-title'>Kan jag använda routern jag redan har?</h2>
          <p className='answerLead'><strong>Ja, om routern är olåst och fungerar i operatörens nät.</strong> Välj ett SIM-abonnemang utan bindningstid och kontrollera uppsägningstid och eventuell separat utrustningskostnad.</p>
          <div className='routerChoices' aria-label='Tre sätt att gå vidare'>
            <article><span><Router size={21} aria-hidden='true' /></span><h3>Jag har en router</h3><p>Kontrollera att den är olåst, har plats för SIM och stöder operatörens 4G/5G-nät. Kontrollera sedan täckningen där routern ska stå och jämför SIM utan ny utrustning.</p></article>
            <article><span><Wifi size={21} aria-hidden='true' /></span><h3>Jag behöver en router</h3><p>Kontrollera om routern köps separat eller delbetalas, hårdvarans totalpris och om betalningen fortsätter efter att abonnemanget sagts upp.</p></article>
            <article><span><Clock3 size={21} aria-hidden='true' /></span><h3>Jag behöver internet tillfälligt</h3><p>Räkna kostnaden för hela tiden du behöver tjänsten, inklusive uppsägningstid, avgifter och router. Jämför med internetdelning från mobilen om surf och täckning räcker.</p></article>
          </div>
          <a className='answerCta' href={partnerAnchor}>Jämför aktuella alternativ <ArrowRight size={18} aria-hidden='true' /></a>
          <p className='answerDisclosure'>Partnerlänkarna längre ned är reklam. De kan visa både bundna och obundna alternativ – kontrollera bindningstid, uppsägningstid och utrustning innan du beställer.</p>
          <style jsx>{`
            .routerAnswer{margin:0 0 36px;padding:28px;border:1px solid #b9c9dd;border-radius:16px;background:#fffdfa;color:#53647a}
            .answerEyebrow{margin:0 0 8px;color:#2854e8;font-size:12px;font-weight:800;letter-spacing:.08em}
            h2{max-width:28ch;margin:0;color:#112b45;font-size:clamp(27px,2.7vw,38px);letter-spacing:-.035em}
            .answerLead{max-width:72ch;margin:14px 0 0;font-size:17px;line-height:1.65;color:#112b45}
            .routerChoices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:24px 0}
            article{min-width:0;padding:20px;border:1px solid #dddcd5;border-radius:12px;background:#f8f5ef}
            article>span{display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:10px;background:#e8eeff;color:#2854e8}
            h3{margin:14px 0 7px;color:#112b45;font-size:18px;line-height:1.3}
            article p{margin:0;font-size:14px;line-height:1.6}
            .answerCta{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:48px;padding:12px 18px;border-radius:10px;background:#2854e8;color:#fff;font-size:14px;font-weight:750;text-decoration:none}
            .answerCta:hover{background:#193daa}
            .answerDisclosure{max-width:76ch;margin:12px 0 0;font-size:12px;line-height:1.55}
            @media(max-width:760px){.routerAnswer{margin-bottom:28px;padding:20px 16px;border-radius:12px}.answerLead{font-size:15px}.routerChoices{grid-template-columns:1fr;gap:10px;margin:20px 0}article{padding:16px}.answerCta{width:100%}}
          `}</style>
        </section>
      }
      bullets={['Kontrollera att routern är olåst och stöder rätt mobilnät', 'Skilj abonnemangets bindningstid från uppsägningstiden', 'Ta med separat köp eller delbetalning av router', 'Kontrollera täckningen där routern faktiskt ska stå']}
      sections={[{ heading: 'Vad är mobilt bredband?', body: 'Mobilt bredband använder mobilnätet i stället för en fast fiber- eller kabelanslutning. Ett SIM-kort sitter i en kompatibel router eller ett modem och delar uppkopplingen med hushållets enheter.' }, { heading: 'Kontrollera detta på din befintliga router', body: 'Routern behöver vara olåst, ha plats för SIM och stödja nätet och frekvensbanden som operatören använder. En vanlig wifi-router utan inbyggt 4G/5G-modem kan inte ansluta direkt till mobilnätet.' }, { heading: 'Utan bindningstid kan fortfarande ha uppsägningstid', body: 'Ett abonnemang utan bindningstid kan fortsätta faktureras under uppsägningstiden. En router som köpts eller delbetalats separat kan också återstå att betala efter att tjänsten avslutats.' }, { heading: 'Täckningen avgör mer än reklamhastigheten', body: 'Prestandan påverkas av plats, signal, routerplacering och belastning i mobilnätet. Kontrollera därför nätets täckning där tjänsten ska användas och bedöm faktisk funktion under ångerfristen när en sådan gäller.' }, { heading: 'Surfbehov och fast bredband', body: 'Streaming, uppdateringar och flera användare kan kräva mycket data. Jämför datagräns eller villkor för fri surf. Där fiber finns bör du också väga totalpris, stabilitet och hastighet mot mobilt bredband.' }]}
      related={[{ href: '/bredband/utan-bindningstid/', label: 'Bredband utan bindningstid' }, { href: '/bredband/fiber-eller-mobilt-bredband/', label: 'Fiber eller mobilt bredband?' }, { href: '/bredband/bredband-pa-min-adress/', label: 'Bredband på min adress' }]}
    />
  );
}
