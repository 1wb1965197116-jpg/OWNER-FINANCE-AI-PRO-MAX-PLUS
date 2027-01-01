'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const exits=require('../all-exits');
require('../exit-strategy-extensions');
test('extends the existing 12 scenarios to 30 rows: 25 core exits plus five property-specific scenarios',()=>{
  const rows=exits.analyze({});
  assert.equal(rows.length,30);
  for(const label of ['Novation Agreement','Joint Venture (JV)','Multifamily Conversion','Short-Term / Mid-Term Rental','Mortgage Note Sale','Cash-Out Refinance','Subdivide and Sell','Ground Lease','Lease with Purchase Option','Portfolio Sale','Commercial Conversion','Auction Exit','Master Lease','Room-by-Room Rental','Section 8 Rental','Seller-Financed Land Sale','Build-to-Sell']) assert.ok(rows.some(r=>r.label===label),label);
  assert.ok(rows.some(r=>r.label==='Conversion-Ready Barn: Sell Main House'));
});
test('missing required assumptions remain unknown and approval-gated conversions are not ranked',()=>{
  const d={asking:180000,arv:300000,allExitTerms:{multiUnits:4,multiRent:1500,multiExpenses:1000,multiDebt:500,multiCost:80000}};
  const rows=exits.analyze(d);
  const multi=rows.find(r=>r.label==='Multifamily Conversion');
  assert.equal(multi.value,null);
  assert.equal(multi.eligible,false);
  assert.ok(multi.missing.some(x=>/zoning|permits/i.test(x)));
  assert.ok(!exits.rankAdditional(rows,'monthly').some(x=>x.row.label==='Multifamily Conversion'));
});
test('novation and note-sale proceeds use entered assumptions',()=>{
  const rows=exits.analyze({allExitTerms:{novationSale:320000,novationSellerNet:280000,novationCosts:10000,novationApproved:'yes',noteBalance:250000,noteDiscount:10,noteCosts:2000}});
  assert.equal(rows.find(r=>r.label==='Novation Agreement').value,30000);
  assert.equal(rows.find(r=>r.label==='Mortgage Note Sale').value,223000);
});
test('switcher ranks monthly cash flow separately from one-time proceeds',()=>{
  const rows=exits.analyze({allExitTerms:{multiUnits:4,multiRent:1500,multiExpenses:1000,multiDebt:500,multiCost:80000,multiApproved:'yes',novationSale:320000,novationSellerNet:280000,novationCosts:10000,novationApproved:'yes'}});
  assert.equal(exits.rankAdditional(rows,'monthly')[0].row.label,'Multifamily Conversion');
  assert.equal(exits.rankAdditional(rows,'cash')[0].row.label,'Novation Agreement');
});
test('conservative, realistic and optimistic analyses return all 29 strategies',()=>{
  const result=exits.analyzeScenarios({asking:180000,arv:300000,repairs:40000,closing:10000,allExitTerms:{novationSale:320000,novationSellerNet:280000,novationCosts:10000,novationApproved:'yes'}},10,{});
  assert.deepEqual(result.map(x=>x.name),['Conservative','Realistic','Optimistic']);
  assert.ok(result.every(x=>x.rows.length===30));
  assert.ok(result[0].rows.find(r=>r.label==='Novation Agreement').value < result[2].rows.find(r=>r.label==='Novation Agreement').value);
});
