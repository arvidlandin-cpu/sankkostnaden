import test from 'node:test';
import assert from 'node:assert/strict';
import { broadbandDecisionEvents, broadbandDecisionGa4Filter, broadbandDecisionPath } from '../scripts/google-organic-performance-report.mjs';
import { normalizeGa4EventChannels, normalizeGa4Events } from '../scripts/lib/googleOrganicPerformance.mjs';

test('broadband decision measurement is exact-path and excludes examples',()=>{
  assert.equal(broadbandDecisionPath,'/verktyg/forstaarskostnad-bredband/');
  assert.deepEqual(broadbandDecisionEvents,['broadband_contract_start','broadband_contract_result']);
  const filter=broadbandDecisionGa4Filter();
  assert.equal(filter.andGroup.expressions[0].filter.stringFilter.value,broadbandDecisionPath);
  assert.deepEqual(filter.andGroup.expressions[1].filter.inListFilter.values,broadbandDecisionEvents);
  assert.equal(filter.andGroup.expressions[1].filter.inListFilter.values.includes('broadband_contract_example'),false);
});

test('broadband decision report keeps unique users separate from event counts',()=>{
  const rows=normalizeGa4Events({rows:[{
    dimensionValues:[{value:'broadband_contract_start'},{value:broadbandDecisionPath}],
    metricValues:[{value:'9'},{value:'4'}],
  }]});
  assert.deepEqual(rows[0],{eventName:'broadband_contract_start',pagePath:broadbandDecisionPath,eventCount:9,totalUsers:4});
  const channels=normalizeGa4EventChannels({rows:[{
    dimensionValues:[{value:'broadband_contract_result'},{value:'Organic Search'}],
    metricValues:[{value:'5'},{value:'3'}],
  }]});
  assert.equal(channels[0].eventCount,5);
  assert.equal(channels[0].totalUsers,3);
  assert.equal(channels[0].channel,'Organic Search');
});
