import Head from 'next/head';
import PartnerDirectory from '../../components/PartnerDirectory';
import BroadbandContractDecision from '../../components/BroadbandContractDecision';

export default function BroadbandFirstYearCostPage(){
  return <>
    <Head>
      <title>Behålla eller byta bredband? Räkna på 12 månader | Sänk Kostnaden</title>
      <meta name='description' content='Bredbandet blev dyrare? Jämför vad det kostar att stanna eller byta under 12 månader, inklusive kampanj, avgifter och bekräftad dubbel kostnad.'/>
      <meta name='robots' content='noindex,nofollow,noarchive'/>
      <link rel='canonical' href='https://sankkostnaden.se/verktyg/forstaarskostnad-bredband/'/>
    </Head>
    <BroadbandContractDecision after={<div id='commercial-broadband-options'><PartnerDirectory category='bredband' intent='compare' heading='Aktiva bredbandsalternativ att jämföra'/></div>} />
  </>;
}
