import fs from 'node:fs/promises';
import path from 'node:path';
import {
  aggregatePerformance,
  aggregateTotals,
  attributionCoverage,
  configuredPartnerSummary,
  dateRange,
  normalizeAdtractionClick,
  normalizeAdtractionProgram,
  normalizeAdtractionTransaction,
  parseConfiguredAdtractionPartners,
  reconcileConfiguredPartners,
  toMarkdown,
} from './lib/adtractionPerformance.mjs';

const days=Number(process.env.REPORT_DAYS||process.argv[2]||30);
const period=dateRange(days);
const outDir=process.env.REPORT_OUT_DIR||'adtraction-performance-report';
const token=process.env.ADTRACTION_API_TOKEN;
const attributionSince=process.env.ATTRIBUTION_TRACKING_SINCE||'2026-10-06T14:24:38Z';
const partnersFile=process.env.PARTNERS_FILE||'lib/partners.ts';
const partnerSource=await fs.readFile(partnersFile,'utf8');
const configuredPartners=parseConfiguredAdtractionPartners(partnerSource);
const channelIds=[...new Set(configuredPartners.map(partner=>partner.channelId))];

async function fetchJson(url,options={}){
  const response=await fetch(url,options);
  const body=await response.text();
  if(!response.ok) throw new Error(`${response.status} ${response.statusText}: ${body.slice(0,300)}`);
  return body?JSON.parse(body):null;
}

if(!token) throw new Error('ADTRACTION_API_TOKEN is not configured');

const headers={'X-Token':token,'content-type':'application/json','accept':'application/json'};
const fromDate=period.from+'T00:00:00+0000';
const toDate=period.to+'T23:59:59+0000';

async function fetchPrograms(channelId){
  try{
    const data=await fetchJson('https://api.adtraction.net/v3/partner/programs/',{
      method:'POST',
      headers,
      body:JSON.stringify({market:'SE',channelId:Number(channelId)}),
    });
    const rows=Array.isArray(data)?data:Array.isArray(data?.results)?data.results:[];
    return {channelId,status:'ok',programs:rows.map(program=>normalizeAdtractionProgram(program,channelId))};
  }catch(error){
    console.warn(`Adtraction program status unavailable for channel ${channelId}: ${error instanceof Error?error.message.split(':')[0]:'request failed'}`);
    return {channelId,status:'unavailable',programs:[]};
  }
}

const [transactionData,clickData,programResults]=await Promise.all([
  fetchJson('https://api.adtraction.net/v2/partner/transactions/',{
    method:'POST',
    headers,
    body:JSON.stringify({fromDate,toDate,transactionStatus:0}),
  }),
  fetchJson('https://api.adtraction.net/v2/partner/clicks/',{
    method:'POST',
    headers,
    body:JSON.stringify({
      fromDate,
      toDate,
      currency:'SEK',
      market:'SE',
      commissionOnly:false,
    }),
  }),
  Promise.all(channelIds.map(fetchPrograms)),
]);

const transactions=(Array.isArray(transactionData)?transactionData:[]).map(normalizeAdtractionTransaction);
const clicks=(Array.isArray(clickData)?clickData:[]).map(normalizeAdtractionClick);
const rows=aggregatePerformance(transactions,clicks);
const totals=aggregateTotals(transactions,clicks);
const coverage=attributionCoverage(clicks,attributionSince);
const programsByChannel=new Map(programResults.map(result=>[result.channelId,result]));
const partnerStatuses=configuredPartners.flatMap(partner=>{
  const result=programsByChannel.get(partner.channelId);
  return reconcileConfiguredPartners([partner],result?.status==='ok'?result.programs:[]);
});

const report={
  generatedAt:new Date().toISOString(),
  period,
  source:'Adtraction API v2 transactions + clicks and v3 programs',
  totals,
  attributionCoverage:coverage,
  configuredPartnerSummary:configuredPartnerSummary(partnerStatuses),
  configuredPartners:partnerStatuses,
  rows,
};

await fs.mkdir(outDir,{recursive:true});
await fs.writeFile(path.join(outDir,'adtraction-performance.json'),JSON.stringify(report,null,2)+'\n','utf8');
await fs.writeFile(path.join(outDir,'adtraction-performance.md'),toMarkdown(report),'utf8');

console.log(toMarkdown(report));
