import { useState } from 'react';
import { travelCoverDates } from '../lib/travelCoverDates';
import styles from '../styles/TravelCoverDateCheck.module.css';

export default function TravelCoverDateCheck() {
  const [start, setStart] = useState('');
  const [home, setHome] = useState('');
  const [length, setLength] = useState('');
  const days = length === '45' ? 45 : length === '60' ? 60 : null;
  const result = travelCoverDates(start, home, days);

  return <section className={styles.card} aria-labelledby='travel-cover-date-title'>
    <h2 id='travel-cover-date-title'>Vilket datum är dag 46 eller 61?</h2>
    <p>Räkna första resdagen som dag 1 om det är så dina villkor räknar. Vid 45 dagar är dag 46 första möjliga dagen utan det skyddet. Vid 60 dagar är det dag 61.</p>
    <p>Kontrollera när resan börjar och slutar enligt villkoren. Utgå från faktisk hemkomst, inte när hemresan avgår. En kort tur hem behöver inte starta en ny period.</p>
    <fieldset className={styles.fields}>
      <legend>Räkna på din resa (frivilligt)</legend>
      <label>Första resdagen enligt villkoren <input type='date' value={start} onChange={event => setStart(event.target.value)} /></label>
      <label>Datum då du kommer hem <input type='date' value={home} onChange={event => setHome(event.target.value)} /></label>
      <label>Antal dagar enligt dina villkor <select value={length} onChange={event => setLength(event.target.value)}>
        <option value=''>Vet inte / inget valt</option>
        <option value='45'>45 dagar</option>
        <option value='60'>60 dagar</option>
      </select></label>
    </fieldset>
    <div role='status'>
      {result.status === 'reversed' && <p>Hemkomsten kan inte vara före första resdagen.</p>}
      {result.status === 'invalid' && <p>Kontrollera att båda datumen är giltiga.</p>}
      {result.status === 'ok' && <div>
        <p><strong>{result.tripDays} kalenderdagar</strong> inklusive första dagen och hemkomstdagen.</p>
        {result.boundary ? <p>Sista dagen enligt räkneexemplet: <strong>{result.boundary.lastByCount}</strong>. Nästa dag: <strong>{result.boundary.nextDay}</strong>. Resan har {result.boundary.daysBeyond} kalenderdagar efter den räknade gränsen.</p> : <p>Ingen gräns beräknad. Kontrollera hur många dagar dina villkor anger.</p>}
      </div>}
    </div>
    <p>Datumen skickas eller sparas inte. Beräkningen säger inte om du är försäkrad. Kontrollera med ditt försäkringsbolag före avresa, särskilt om skydd saknas från dag 1 eller redan har löpt ut.</p>
    <a href='https://www.konsumenternas.se/konsumentstod/fragor--svar/forsakringar/reseforsakringar/langre-resa-an-45-dagar/jag-har-en-hemforsakring-med-45-dagars-reseskydd-men-ska-vara-borta-langre.-hur-ordnar-jag-reseskyddet/'>Oberoende vägledning om längre resor</a>
  </section>;
}
