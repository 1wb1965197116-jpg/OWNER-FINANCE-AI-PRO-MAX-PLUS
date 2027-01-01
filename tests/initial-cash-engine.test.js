'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('../initial-cash-engine');

test('cash gap stays unknown when buyer cash contribution is not entered',()=>{
 const result=InitialCashEngine.calculate({
  asking:200000,
  initialCashPlan:{closing:8000,repairs:30000,arrears:3000,reserves:5000,lenderFees:4000,holdingCosts:3000,otherCosts:2000}
 });
 const row=result.rows.find(x=>x.name==='Cash purchase');
 assert.equal(row.totalUses,255000);
 assert.equal(row.availableCash,null);
 assert.equal(row.cashGap,null);
 assert.equal(row.status,'Need buyer cash contribution');
});

test('cash gap uses an explicitly entered zero buyer contribution',()=>{
 const result=InitialCashEngine.calculate({
  asking:200000,
  initialCashPlan:{closing:8000,repairs:30000,arrears:3000,reserves:5000,lenderFees:4000,holdingCosts:3000,otherCosts:2000,buyerCashContribution:0}
 });
 const row=result.rows.find(x=>x.name==='Cash purchase');
 assert.equal(row.cashGap,255000);
 assert.equal(row.status,'Additional cash needed');
});

test('backend structure reports only explicitly entered backend funding and does not assume it is free',()=>{
 const result=InitialCashEngine.calculate({
  asking:200000,
  initialCashPlan:{closing:8000,repairs:30000,arrears:3000,reserves:5000,lenderFees:4000,holdingCosts:3000,otherCosts:2000,buyerCashContribution:15000,sellerCarrybackAmount:15000,backendClosingFinanced:5000,backendRepairsFinanced:10000,backendArrearsFinanced:0,backendReservesFinanced:0,backendHoldingFinanced:0,backendOtherFinanced:0,contractorDeferredAmount:5000}
 });
 const row=result.rows.find(x=>x.name==='Backend / deferred-cost structure');
 assert.equal(row.knownSources,35000);
 assert.equal(row.cashGap,220000);
 assert.match(row.detail,/not discounts or free money/i);
});
