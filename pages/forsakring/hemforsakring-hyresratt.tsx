import IntentGuide from '../../components/IntentGuide';

export default function Page() {
  return (
    <IntentGuide
      title='Vad kostar hemförsäkring för hyresrätt? Pris per månad och skydd'
      description='Se vad som påverkar premien för din hyresrätt och räkna på årspris och självrisk med ett fiktivt exempel. Jämför lösöre, reseskydd och villkor.'
      kicker='HEMFÖRSÄKRING HYRESRÄTT'
      canonical='https://sankkostnaden.se/forsakring/hemforsakring-hyresratt/'
      category='forsakring' intent='home'
      bullets={['Jämför likvärdig omfattning – inte bara premie', 'Kontrollera självrisker och ersättningsgränser', 'Se om allrisk ingår eller är tillval', 'Kontrollera reseskydd och viktiga undantag']}
      utility={{href:'/forsakring/hemforsakring-skyddskoll/',eyebrow:'VERKTYG · SKYDDSKOLL',title:'Kontrollera skyddet före priset',body:'Gör en snabb kontroll av boende, hushåll och sådant som kan kräva extra villkorskoll innan du jämför premie.',cta:'Gör skyddskollen'}}
      intro={<section aria-labelledby='hyresratt-premie-exempel'>
        <h2 id='hyresratt-premie-exempel'>Jämför årspris och självrisk på samma grund</h2>
        <p>Räkneexempel med påhittade priser: 99 kr/mån blir 1 188 kr per år och 119 kr/mån blir 1 428 kr. Utan skada är det första alternativet 240 kr billigare.</p>
        <p>Om den första försäkringen har 500 kr högre tillämplig självrisk blir den i stället 260 kr dyrare det året vid en likvärdig ersättningsbar skada där hela självrisken tas ut. Exemplet förutsätter samma ersättning före självrisk. Det är inte ett prisbesked eller ett råd att välja en viss självrisk.</p>
        <p>Be om ditt eget pris för samma hushåll och skydd. Jämför sedan årspremien och självrisken för just den skadetyp du vill bedöma. <a href='https://www.konsumenternas.se/forsakringar/boendeforsakringar/hemforsakringar/hur-bor-du'>Läs oberoende vägledning hos Konsumenternas</a>.</p>
      </section>}
      sections={[{ heading: 'Vad kostar hemförsäkring för hyresrätt per månad?', body: 'Priset varierar mellan hushåll och försäkringsbolag. Bostadsort, antal personer, valt skydd, självrisk och tillägg påverkar premien. Jämför därför ditt faktiska månadspris hos flera alternativ i stället för att utgå från ett generellt snitt.' }, { heading: 'Vad är relevant i en hyresrätt?', body: 'Hemförsäkringen handlar bland annat om dina saker och flera personliga skydd. Exakt omfattning och undantag skiljer mellan försäkringar, så läs villkoren för de delar som är viktiga för hushållet.' }, { heading: 'Billigast premie behöver inte ge lägst riskkostnad', body: 'En lägre premie kan kombineras med högre självrisk eller snävare ersättningsgränser. Jämför därför pris och skydd sida vid sida.' }, { heading: 'Kontrollera hushållet som ska omfattas', body: 'Se vilka personer försäkringen gäller för och vilka krav som ställs. Det minskar risken för att jämföra två produkter med olika förutsättningar.' }]}
      related={[{ href: '/forsakring/jamfor-hemforsakring/', label: 'Jämför hemförsäkring' }, { href: '/forsakring/vad-kostar-hemforsakring/', label: 'Vad kostar hemförsäkring?' }, { href: '/forsakring/hemforsakring-bostadsratt/', label: 'Hemförsäkring för bostadsrätt' }, { href: '/forsakring/hemforsakring-skyddskoll/', label: 'Gör skyddskollen för hemförsäkring' }]}
    />
  );
}
