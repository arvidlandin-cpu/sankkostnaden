import test from 'node:test';
import assert from 'node:assert/strict';
import { broadbandDecisionEvents, broadbandDecisionGa4Requests, broadbandDecisionPath, collectAdditionalContentObservations, priorityInspectionUrls } from '../scripts/google-organic-performance-report.mjs';
import { buildDailyReport, dailyReportMarkdown } from '../scripts/lib/dailyReport.mjs';
import {
  dateRange,
  normalizeGa4Channels,
  normalizeGa4Events,
  normalizeGa4LandingChannels,
  normalizeGa4ContentLandingChannels,
  normalizeGa4CampaignSources,
  normalizeGa4EventTotals,
  normalizeGa4EventChannels,
  normalizeGa4CommercialPageChannels,
  normalizeGa4Totals,
  normalizeGscRows,
  normalizeGscPairs,
  normalizeGscDateQueryRows,
  normalizeGscTotals,
  summarizeGscCompleteWindows,
  gscObservationPeriod,
  summarizeGscObservation,
  collectGscContentObservation,
  toMarkdown,
} from '../scripts/lib/googleOrganicPerformance.mjs';

test('broadband decision measurement uses the exact tool path and unique users without values',()=>{
  const requests=broadbandDecisionGa4Requests();
  assert.equal(broadbandDecisionPath,'/verktyg/forstaarskostnad-bredband/');
  assert.deepEqual(broadbandDecisionEvents,['broadband_contract_start','broadband_contract_result']);
  assert.equal(requests.length,2);
  assert.deepEqual(requests.map(request=>request.metrics),[
    [{name:'eventCount'},{name:'totalUsers'}],
    [{name:'eventCount'},{name:'totalUsers'}],
  ]);
  assert.deepEqual(requests[0].dimensions,[{name:'eventName'},{name:'pagePath'}]);
  assert.deepEqual(requests[1].dimensions,[{name:'eventName'},{name:'sessionDefaultChannelGroup'}]);
  for(const request of requests){
    const serialized=JSON.stringify(request);
    assert.ok(serialized.includes(broadbandDecisionPath));
    for(const event of broadbandDecisionEvents)assert.ok(serialized.includes(event));
    assert.ok(!serialized.match(/currentMonthly|campaignPrice|regularPrice|oneTimeFees|overlapCost|stayTotal|switchTotal|breakEven/));
  }
});

test('date range is inclusive and ends one day before now',()=>{
  const range=dateRange(30,new Date('2026-10-07T12:00:00Z'),1);
  assert.deepEqual(range,{startDate:'2026-09-07',endDate:'2026-10-06',days:30});
});

test('URL Inspection includes exact active experiment targets without duplicating fixed priorities',()=>{
  const urls=priorityInspectionUrls({activeExperiments:[
    {status:'running',target:'/forsakring/trygghetsforsakring/'},
    {status:'running',target:'/forsakring/hemforsakring-bostadsratt/'},
    {status:'closed',target:'/closed/'},
    {status:'running',target:'https://other.example/path/'},
    {status:'running',target:'/invalid/?private=1'},
  ]});
  assert.deepEqual(urls,[
    'https://sankkostnaden.se/forsakring/hemforsakring-bostadsratt/',
    'https://sankkostnaden.se/elavtal/jamfor-elavtal/',
    'https://sankkostnaden.se/elavtal/kvartspris/',
    'https://sankkostnaden.se/forsakring/trygghetsforsakring/',
  ]);
});

const condoExperiment={id:'bostadsratt-price-example-20261110',type:'CONTENT_UTILITY_UPGRADE',status:'running',target:'/forsakring/hemforsakring-bostadsratt/',startedAt:'2026-11-10T12:00:00+01:00',measurement:{gscPostStartDate:'2026-11-11',gscMinCompletePostDays:7,minPostPageImpressions:30}};
const condoCanonical='https://sankkostnaden.se'+condoExperiment.target;
function observationQuery(calls,mutate=()=>{}){
  return async(dimensions,filters,dataState,period)=>{
    calls.push({dimensions,filters,dataState,period});
    const raw={rows:dimensions[0]==='date'
      ?[{keys:[period.startDate],clicks:1,impressions:10,ctr:.1,position:10},{keys:[period.endDate],clicks:2,impressions:20,ctr:.1,position:20}]
      :[{keys:['hemförsäkring bostadsrätt pris',condoCanonical],clicks:1,impressions:12,ctr:1/12,position:17}]};
    mutate(raw,dimensions,period);
    return raw;
  };
}

test('additional observation queries one exact canonical with final data in disjoint pre/post periods',async()=>{
  const calls=[];
  const result=await collectGscContentObservation({experiment:condoExperiment,finalThroughDate:'2026-11-17',query:observationQuery(calls)});
  assert.equal(result.status,'ok');
  assert.equal(result.experimentId,condoExperiment.id);
  assert.equal(result.page,condoCanonical);
  assert.deepEqual(result.period,{startDate:'2026-11-11',endDate:'2026-11-17',days:7});
  assert.equal(result.dataState,'final');
  assert.equal(result.reportTimezone,'America/Los_Angeles');
  assert.equal(result.position,50/3);
  assert.equal(result.impressions,30);
  assert.equal(result.eligibleForReview,true);
  assert.deepEqual(result.baseline.period,{startDate:'2026-11-03',endDate:'2026-11-09',days:7});
  assert.equal(result.baseline.scope,'page_pre_observation');
  assert.equal(calls.length,4);
  for(const call of calls){
    assert.deepEqual(call.filters,[{dimension:'page',operator:'equals',expression:condoCanonical}]);
    assert.equal(call.dataState,'final');
    assert.ok([['date'].join(),['query','page'].join()].includes(call.dimensions.join()));
  }
  assert.equal(result.queryPages[0].page,condoCanonical);
  // Anonymous query omission means query impressions are not page totals.
  assert.equal(result.queryPages[0].impressions,12);
  assert.match(result.queryCoverage,/Do not sum/);
});

test('unavailable complete post/pre periods remain unknown without manufactured zero metrics',async()=>{
  const calls=[];
  const result=await collectGscContentObservation({experiment:condoExperiment,finalThroughDate:'2026-11-08',query:observationQuery(calls)});
  assert.equal(calls.length,0);
  assert.equal(result.status,'UNKNOWN');
  assert.equal(result.baseline.status,'UNKNOWN');
  assert.equal(result.impressions,undefined);
  assert.equal(result.clicks,undefined);
  const baselineOnly=await collectGscContentObservation({experiment:condoExperiment,finalThroughDate:'2026-11-09',query:observationQuery(calls)});
  assert.equal(calls.length,2);
  assert.equal(baselineOnly.status,'UNKNOWN');
  assert.equal(baselineOnly.baseline.status,'ok');
  assert.equal(baselineOnly.impressions,undefined);
});

test('additional observation rejects wrong canonicals, invalid dates, metrics, truncation and incomplete data',async()=>{
  for(const mutate of [
    (raw,dims)=>{if(dims[0]==='query')raw.rows[0].keys[1]='https://sankkostnaden.se/forsakring/trygghetsforsakring/';},
    (raw,dims)=>{if(dims[0]==='date')raw.rows[0].keys[0]='2026-09-01';},
    raw=>{raw.rows[0].impressions=NaN;},
    raw=>{raw.rows[0].clicks=999;},
    raw=>{raw.rows.push(raw.rows[0]);},
    raw=>{raw.rows=Array(25000).fill(raw.rows[0]);},
    (raw,dims,period)=>{raw.metadata={first_incomplete_date:period.endDate};},
  ]){
    const result=await collectGscContentObservation({experiment:condoExperiment,finalThroughDate:'2026-11-17',query:observationQuery([],mutate)});
    assert.equal(result.status,'UNKNOWN');
    assert.equal(result.impressions,undefined);
  }
});

test('additional observation validates explicit Pacific start, canonical and bounded configuration before API calls',async()=>{
  for(const experiment of [
    {...condoExperiment,target:'https://other.example/forsakring/'},
    {...condoExperiment,target:'/forsakring/hemforsakring-bostadsratt/?x=1'},
    {...condoExperiment,measurement:{...condoExperiment.measurement,gscPostStartDate:'2026-11-10'}},
    {...condoExperiment,measurement:{...condoExperiment.measurement,gscPostStartDate:'2026-11-12'}},
    {...condoExperiment,measurement:{...condoExperiment.measurement,gscPostStartDate:'2026-02-30'}},
    {...condoExperiment,measurement:{...condoExperiment.measurement,minPostPageImpressions:1}},
  ]){
    const calls=[];
    const result=await collectGscContentObservation({experiment,finalThroughDate:'2026-11-17',query:observationQuery(calls)});
    assert.equal(result.status,'UNKNOWN');
    assert.equal(calls.length,0);
  }
});

test('verified empty final response has zero reported impressions but unknown CTR/position and no review claim',async()=>{
  const result=await collectGscContentObservation({experiment:condoExperiment,finalThroughDate:'2026-11-17',query:async()=>({})});
  assert.equal(result.status,'ok');
  assert.equal(result.impressions,0);
  assert.equal(result.ctr,null);
  assert.equal(result.position,null);
  assert.equal(result.eligibleForReview,false);
});

test('additional observation API failure is unknown rather than a zero or quarter-price cohort',async()=>{
  const result=await collectGscContentObservation({experiment:condoExperiment,finalThroughDate:'2026-11-17',query:async()=>{throw Error('source unavailable');}});
  assert.equal(result.status,'UNKNOWN');
  assert.equal(result.impressions,undefined);
  assert.equal(result.page,condoCanonical);
});

test('report exposes exact additional observation periods and never calls sample eligibility a winner',async()=>{
  const observation=await collectGscContentObservation({experiment:condoExperiment,finalThroughDate:'2026-11-17',query:observationQuery([])});
  const period={startDate:'2026-10-19',endDate:'2026-11-17'};
  const markdown=toMarkdown({configured:true,generatedAt:'2026-11-19',ga4:{period,totals:{},organic:{},channels:[],sources:[]},gsc:{period,totals:{},pages:[],queries:[],contentUtilityObservations:[observation]}});
  assert.match(markdown,/2026-11-11 – 2026-11-17 \(7 dagar, America\/Los_Angeles\)/);
  assert.match(markdown,/2026-11-03 – 2026-11-09/);
  assert.match(markdown,/hemförsäkring bostadsrätt pris \| https:\/\/sankkostnaden.se\/forsakring\/hemforsakring-bostadsratt\//);
  assert.match(markdown,/inte en vinnare, bevisad orsak eller godkänd provision/);
});

test('consolidated daily report shows the separate final BRF source periods and suppresses unverified counts',async()=>{
  const now='2026-11-19T08:00:00Z';
  const observation=await collectGscContentObservation({experiment:condoExperiment,finalThroughDate:'2026-11-17',query:observationQuery([])});
  const google={configured:true,generatedAt:now,ga4:{},gsc:{contentUtilityObservations:[observation]}};
  const report=buildDailyReport({google,now});
  const markdown=dailyReportMarkdown(report);
  assert.match(markdown,/Bostadsrätt: prisexemplets egen sidobservation/);
  assert.match(markdown,/Första hela efterdagen: 2026-11-11/);
  assert.match(markdown,/Efterperiod: 2026-11-11 – 2026-11-17 \(7 dagar\) · status: ok/);
  assert.match(markdown,/Förperiod, samma exakta sida: 2026-11-03 – 2026-11-09 \(7 dagar\) · status: ok/);
  assert.match(markdown,/Det bevisar inte en vinnare, en orsak eller godkänd provision/);
  assert.deepEqual(report.revenue,buildDailyReport({google:{...google,gsc:{}},now}).revenue);
  google.gsc.contentUtilityObservations=[{...observation,status:'UNKNOWN',reason:'secret=do-not-echo',impressions:999999,clicks:999999,baseline:{status:'UNKNOWN',impressions:999999}}];
  const unknown=dailyReportMarkdown(buildDailyReport({google,now}));
  assert.match(unknown,/Efterperiod: UNKNOWN · status: UNKNOWN/);
  assert.match(unknown,/visningar: UNKNOWN · klick: UNKNOWN/);
  assert.match(unknown,/Förperiod, samma exakta sida: UNKNOWN · status: UNKNOWN/);
  assert.doesNotMatch(unknown,/999999|do-not-echo/);
});

test('normalizes GA4 totals and channels',()=>{
  const totals=normalizeGa4Totals({rows:[{metricValues:[{value:'12'},{value:'7'},{value:'8'},{value:'24'}]}]});
  assert.deepEqual(totals,{sessions:12,activeUsers:7,totalUsers:8,pageViews:24});
  const channels=normalizeGa4Channels({rows:[
    {dimensionValues:[{value:'Direct'}],metricValues:[{value:'9'},{value:'5'}]},
    {dimensionValues:[{value:'Organic Search'}],metricValues:[{value:'3'},{value:'2'}]},
  ]});
  assert.equal(channels[1].channel,'Organic Search');
  assert.equal(channels[1].sessions,3);
});

test('normalizes Search Console totals and rows',()=>{
  const totals=normalizeGscTotals({rows:[{clicks:2,impressions:40,ctr:0.05,position:12.3}]});
  assert.equal(totals.clicks,2);
  const rows=normalizeGscRows({rows:[{keys:['hemförsäkring bostadsrätt'],clicks:1,impressions:20,ctr:0.05,position:18.2}]},'query');
  assert.equal(rows[0].query,'hemförsäkring bostadsrätt');
  const pairs=normalizeGscPairs({rows:[{keys:['jämför elavtal','https://sankkostnaden.se/elavtal/jamfor-elavtal/'],clicks:0,impressions:58,ctr:0,position:24.7}]});
  assert.equal(pairs[0].page,'https://sankkostnaden.se/elavtal/jamfor-elavtal/');
});

test('unconfigured report does not expose credentials',()=>{
  const md=toMarkdown({generatedAt:'2026-10-07T00:00:00Z',configured:false,ga4:null,gsc:null});
  assert.match(md,/GOOGLE_SERVICE_ACCOUNT_JSON saknas/);
  assert.doesNotMatch(md,/private_key|client_email/);
});


test('normalizes app funnel events and landing channels',()=>{
  const events=normalizeGa4Events({rows:[
    {dimensionValues:[{value:'cost_check_complete'},{value:'/app/'}],metricValues:[{value:'4'},{value:'3'}]},
  ]});
  assert.equal(events[0].eventName,'cost_check_complete');
  assert.equal(events[0].eventCount,4);
  const landings=normalizeGa4LandingChannels({rows:[
    {dimensionValues:[{value:'/app/'},{value:'Organic Search'}],metricValues:[{value:'7'},{value:'5'},{value:'4'},{value:'0.5714'},{value:'38.5'}]},
  ]});
  assert.equal(landings[0].channel,'Organic Search');
  assert.equal(landings[0].sessions,7);
  assert.equal(landings[0].engagedSessions,4);
  assert.equal(landings[0].engagementRate,0.5714);
  assert.equal(landings[0].averageSessionDuration,38.5);
});


test('normalizes app funnel by traffic channel',()=>{
  const rows=normalizeGa4EventChannels({rows:[
    {dimensionValues:[{value:'cost_check_answer'},{value:'Organic Search'}],metricValues:[{value:'9'},{value:'4'}]},
  ]});
  assert.equal(rows[0].channel,'Organic Search');
  assert.equal(rows[0].eventCount,9);
});


test('normalizes daily Search Console query rows',()=>{
  const rows=normalizeGscDateQueryRows({rows:[
    {keys:['2026-10-06','jämför försäkring'],clicks:0,impressions:7,ctr:0,position:6.8},
    {keys:['2026-10-05','jämför försäkring'],clicks:0,impressions:5,ctr:0,position:7.2},
  ]});
  assert.equal(rows[0].date,'2026-10-05');
  assert.equal(rows[1].query,'jämför försäkring');
});


test('normalizes commercial events by page and channel',()=>{
  const rows=normalizeGa4CommercialPageChannels({rows:[
    {dimensionValues:[{value:'partner_impression'},{value:'/elavtal/billigaste-elavtalet/'},{value:'Organic Search'}],metricValues:[{value:'32'},{value:'11'}]},
    {dimensionValues:[{value:'affiliate_click'},{value:'/elavtal/billigaste-elavtalet/'},{value:'Organic Search'}],metricValues:[{value:'2'},{value:'2'}]},
  ]});
  assert.equal(rows[0].pagePath,'/elavtal/billigaste-elavtalet/');
  assert.equal(rows[0].channel,'Organic Search');
  assert.equal(rows[0].eventCount,32);
  assert.equal(rows[1].eventName,'affiliate_click');
});

test('normalizes acquisition, campaign and sitewide click user metrics',()=>{
  const landings=normalizeGa4ContentLandingChannels({rows:[
    {dimensionValues:[{value:'/forsakring/hemforsakring-bostadsratt/'},{value:'Organic Search'}],metricValues:[{value:'4'},{value:'3'},{value:'2'}]},
  ]});
  assert.deepEqual(landings[0],{landingPage:'/forsakring/hemforsakring-bostadsratt/',channel:'Organic Search',sessions:4,activeUsers:3,newUsers:2});
  const campaigns=normalizeGa4CampaignSources({rows:[
    {dimensionValues:[{value:'hemma_i_hsb'},{value:'referral'},{value:'brf_forsakringskoll_2026q4'}],metricValues:[{value:'3'},{value:'2'},{value:'2'}]},
  ]});
  assert.equal(campaigns[0].campaign,'brf_forsakringskoll_2026q4');
  assert.deepEqual(normalizeGa4EventTotals({rows:[{metricValues:[{value:'12'},{value:'5'}]}]}),{eventCount:12,totalUsers:5});
});

test('compares the latest two complete seven-day GSC windows',()=>{
  const rows=[];
  for(let day=1;day<=14;day++)rows.push({date:`2026-10-${String(day).padStart(2,'0')}`,clicks:day>7?1:0,impressions:10,position:day>7?8:10});
  const comparison=summarizeGscCompleteWindows(rows,7);
  assert.deepEqual(comparison.latest,{startDate:'2026-10-08',endDate:'2026-10-14',clicks:7,impressions:70,ctr:0.1,position:8});
  assert.deepEqual(comparison.previous,{startDate:'2026-10-01',endDate:'2026-10-07',clicks:0,impressions:70,ctr:0,position:10});
});

test('complete windows require coverage of both periods, not just seven recent rows',()=>{
  assert.equal(summarizeGscCompleteWindows([],7),null);
  const recent=[{date:'2026-10-14',clicks:1,impressions:10,position:8}];
  assert.equal(summarizeGscCompleteWindows(recent,7),null);
  assert.equal(summarizeGscCompleteWindows(recent,7,{startDate:'2026-10-08',endDate:'2026-10-14'}),null);
  assert.equal(summarizeGscCompleteWindows(recent,7,{startDate:'2026-10-02',endDate:'2026-10-14'}),null);
  const comparison=summarizeGscCompleteWindows(recent,7,{startDate:'2026-10-01',endDate:'2026-10-14'});
  assert.equal(comparison.latest.impressions,10);
  assert.equal(comparison.previous.impressions,0);
  assert.equal(comparison.previous.position,null);
  assert.equal(comparison.previous.ctr,null);
});

test('zero-impression windows retain zero counts but unknown CTR and position',()=>{
  const rows=Array.from({length:14},(_,i)=>({date:`2026-10-${String(i+1).padStart(2,'0')}`,clicks:0,impressions:0,position:0}));
  const comparison=summarizeGscCompleteWindows(rows,7,{startDate:'2026-10-01',endDate:'2026-10-14'});
  for(const window of [comparison.latest,comparison.previous]){
    assert.equal(window.clicks,0);
    assert.equal(window.impressions,0);
    assert.equal(window.ctr,null);
    assert.equal(window.position,null);
  }
  const period={startDate:'2026-10-01',endDate:'2026-10-14'};
  const markdown=toMarkdown({configured:true,generatedAt:'2026-10-22',ga4:{period,totals:{},organic:{},channels:[],sources:[]},gsc:{period,totals:{},pages:[],queries:[],completeSevenDayComparison:comparison}});
  assert.match(markdown,/2026-10-08 – 2026-10-14 \| 0 \| 0 \| UNKNOWN \| UNKNOWN/);
});

test('legacy landing query and fragment are removed without aggregating users',()=>{
  const rows=normalizeGa4ContentLandingChannels({rows:[
    {dimensionValues:[{value:'/forsakring/?token=private#answer'},{value:'Organic Search'}],metricValues:[{value:'2'},{value:'1'},{value:'1'}]},
    {dimensionValues:[{value:'/forsakring/#other'},{value:'Organic Search'}],metricValues:[{value:'3'},{value:'1'},{value:'0'}]},
    {dimensionValues:[{value:'(not set)'},{value:'Organic Search'}],metricValues:[{value:'1'},{value:'1'},{value:'0'}]},
  ]});
  assert.equal(rows.length,3);
  assert.deepEqual(rows.slice(0,2).map(row=>row.landingPage),['/forsakring/','/forsakring/']);
  assert.deepEqual(rows.slice(0,2).map(row=>row.activeUsers),[1,1]);
  assert.equal(rows[2].landingPage,'(not set)');
  assert.doesNotMatch(JSON.stringify(rows),/private|token|answer|other/);
});

test('content landing cohort excludes app and home with either GA4 trailing-slash form',()=>{
  const rows=normalizeGa4ContentLandingChannels({rows:['/','/app','/app/','/app/?qa=1','/bredband','(not set)'].map(value=>({dimensionValues:[{value},{value:'Organic Search'}],metricValues:[{value:'1'},{value:'1'},{value:'0'}]}))});
  assert.deepEqual(rows.map(row=>row.landingPage),['/bredband','(not set)']);
});

test('observation period starts after the experiment date in Search Console Pacific time',()=>{
  assert.deepEqual(gscObservationPeriod('2026-10-10T11:00:00+02:00','2026-10-17'),{startDate:'2026-10-11',endDate:'2026-10-17',days:7});
  // Before midnight Pacific, despite being the next calendar day in Sweden.
  assert.equal(gscObservationPeriod('2026-10-11T08:00:00+02:00','2026-10-17').startDate,'2026-10-11');
  assert.equal(gscObservationPeriod('2026-10-11T09:00:00+02:00','2026-10-17').startDate,'2026-10-12');
  for(const [start,end] of [['invalid','2026-10-17'],['2026-10-10T11:00:00','2026-10-17'],['2026-10-10T11:00:00+02:00','2026-10-10'],['2026-10-10T11:00:00+02:00','2026-02-30']])assert.equal(gscObservationPeriod(start,end),null);
});

test('exact-page final observation requires seven days and thirty impressions, not users',()=>{
  const period=gscObservationPeriod('2026-10-10T11:00:00+02:00','2026-10-17');
  for(const impressions of [0,29,30]){
    const result=summarizeGscObservation([{date:'2026-10-11',clicks:0,impressions,position:impressions?12:0,totalUsers:999}],period);
    assert.equal(result.scope,'page_post_observation');
    assert.deepEqual(result.period,period);
    assert.equal(result.completeDays,7);
    assert.equal(result.impressions,impressions);
    assert.equal(result.eligibleForReview,impressions===30);
    assert.equal(result.ctr,impressions?0:null);
    assert.equal(result.position,impressions?12:null);
    assert.equal(result.minCompleteDays,7);
    assert.equal(result.minImpressions,30);
  }
  const sixDays={startDate:'2026-10-11',endDate:'2026-10-16',days:6};
  assert.equal(summarizeGscObservation([{date:'2026-10-11',clicks:1,impressions:30,position:5}],sixDays).eligibleForReview,false);
  const weighted=summarizeGscObservation([{date:'2026-10-11',clicks:1,impressions:10,position:5},{date:'2026-10-12',clicks:2,impressions:20,position:20}],period);
  assert.equal(weighted.position,15);
  assert.equal(weighted.ctr,0.1);
  assert.equal(summarizeGscObservation([],period).position,null);
  assert.equal(summarizeGscObservation([],null),null);
  assert.equal(summarizeGscObservation([],{...period,days:8}),null);
  assert.equal(summarizeGscObservation([{date:'2026-10-10',clicks:0,impressions:30,position:5}],period),null);
});

const incomeExperiment={...condoExperiment,id:'trygghetsforsakring-intent-20261117',target:'/forsakring/trygghetsforsakring/',startedAt:'2026-11-17T12:00:00+01:00',measurement:{gscPostStartDate:'2026-11-18',gscMinCompletePostDays:7,minPostPageImpressions:30}};
const houseExperiment={...condoExperiment,id:'house-electricity-official-benchmark-20261203',target:'/elavtal/hur-mycket-el-drar-mitt-hus/',startedAt:'2026-12-03T17:45:00+01:00',measurement:{gscPostStartDate:'2026-12-04',gscMinCompletePostDays:7,minPostPageImpressions:30}};

test('registered additional collectors request separate exact final BRF and income cohorts',async()=>{
  const calls=[];
  const observations=await collectAdditionalContentObservations(null,'sc-domain:sankkostnaden.se','2026-11-24',{
    readState:async()=>({activeExperiments:[condoExperiment,incomeExperiment]}),
    query:async(dimensions,filters,dataState,period)=>{
      calls.push({dimensions,filters,dataState,period});
      const page=filters[0].expression;
      return {rows:dimensions[0]==='date'
        ?[{keys:[period.startDate],clicks:0,impressions:36,ctr:0,position:20}]
        :[{keys:[page.includes('trygghets')?'vad är en trygghetsförsäkring':'hemförsäkring bostadsrätt pris',page],clicks:0,impressions:12,ctr:0,position:20}]};
    },
  });
  assert.equal(calls.length,8);
  assert.deepEqual(observations.map(row=>row.experimentId),[condoExperiment.id,incomeExperiment.id]);
  assert.equal(observations[1].page,'https://sankkostnaden.se/forsakring/trygghetsforsakring/');
  assert.deepEqual(observations[0].baseline.period,{startDate:'2026-10-27',endDate:'2026-11-09',days:14});
  assert.deepEqual(observations[1].period,{startDate:'2026-11-18',endDate:'2026-11-24',days:7});
  assert.equal(observations[1].eligibleForReview,true);
  assert.deepEqual(observations[1].baseline.period,{startDate:'2026-11-10',endDate:'2026-11-16',days:7});
  for(const call of calls){
    assert.equal(call.dataState,'final');
    assert.deepEqual(call.filters,[{dimension:'page',operator:'equals',expression:call.filters[0].expression}]);
    assert.ok([condoCanonical,'https://sankkostnaden.se'+incomeExperiment.target].includes(call.filters[0].expression));
  }
  assert.notEqual(observations[0].queryPages[0].page,observations[1].queryPages[0].page);
});

test('additional collectors follow each running content utility and ignore closed or other experiment types',async()=>{
  const invalid=[{...incomeExperiment,target:'https://other.example/forsakring/trygghetsforsakring/'},{...incomeExperiment,status:'closed'},{...incomeExperiment,type:'SEO_SNIPPET_TEST'}];
  const result=await collectAdditionalContentObservations(null,null,'2026-11-24',{readState:async()=>({activeExperiments:invalid}),query:async()=>assert.fail('Unexpected query')});
  assert.equal(result.length,1);
  assert.equal(result[0].status,'UNKNOWN');
  assert.equal(result[0].page,null);
});

test('current house cohort captures its final-only baseline before the first complete post day',async()=>{
  const calls=[];
  const result=await collectAdditionalContentObservations(null,null,'2026-12-02',{
    readState:async()=>({activeExperiments:[houseExperiment]}),
    query:async(dimensions,filters,dataState,period)=>{
      calls.push({dimensions,filters,dataState,period});
      const page='https://sankkostnaden.se'+houseExperiment.target;
      return {rows:dimensions[0]==='date'
        ?[{keys:[period.startDate],clicks:0,impressions:36,ctr:0,position:24}]
        :[{keys:['hur mycket kwh drar ett hus',page],clicks:0,impressions:10,ctr:0,position:19.4}]};
    },
  });
  assert.equal(result.length,1);
  assert.equal(result[0].experimentId,houseExperiment.id);
  assert.equal(result[0].status,'UNKNOWN');
  assert.equal(result[0].postStartDate,'2026-12-04');
  assert.equal(result[0].baseline.status,'ok');
  assert.deepEqual(result[0].baseline.period,{startDate:'2026-11-05',endDate:'2026-12-02',days:28});
  assert.equal(result[0].baseline.dataState,'final');
  assert.equal(result[0].baseline.queryPages[0].page,'https://sankkostnaden.se'+houseExperiment.target);
  assert.equal(calls.length,2);
  assert.ok(calls.every(call=>call.dataState==='final'&&call.filters[0].expression==='https://sankkostnaden.se'+houseExperiment.target));
});

test('new cohort stays UNKNOWN before its first complete day and duplicate IDs or targets cannot collect',async()=>{
  const result=await collectAdditionalContentObservations(null,null,'2026-11-15',{readState:async()=>({activeExperiments:[incomeExperiment]}),query:async()=>assert.fail('No final pre/post period is available yet')});
  assert.equal(result.length,1);assert.equal(result[0].status,'UNKNOWN');assert.equal(result[0].postStartDate,'2026-11-18');
  assert.equal(result[0].impressions,undefined);assert.equal(result[0].clicks,undefined);
  const ambiguous=await collectAdditionalContentObservations(null,null,'2026-11-24',{readState:async()=>({activeExperiments:[incomeExperiment,{...incomeExperiment,id:'different-id'}]}),query:async()=>assert.fail('Ambiguous cohort')});
  assert.equal(ambiguous.length,2);assert.ok(ambiguous.every(row=>row.status==='UNKNOWN'&&row.impressions===undefined));
  const unreadable=await collectAdditionalContentObservations(null,null,'2026-11-24',{readState:async()=>{throw Error('secret=private');}});
  assert.equal(unreadable.length,1);assert.ok(unreadable.every(row=>row.status==='UNKNOWN'));
  assert.ok(!JSON.stringify(unreadable).includes('secret=private'));
});
