'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('../all-exits');
require('../exit-strategy-extensions');
require('../property-exit-scenarios');
test('each incoming property receives its own exit scenario set',()=>{
 const a=OwnerFinancePropertyExitScenarios.analyze({address:'1 Main St',price:100000});
 const b=OwnerFinancePropertyExitScenarios.analyze({address:'2 Main St',price:250000});
 assert.equal(a.rows.length,29);
 assert.equal(b.rows.length,29);
 assert.equal(a.deal.asking,100000);
 assert.equal(b.deal.asking,250000);
 assert.notEqual(a.deal.address,b.deal.address);
});
test('unknown property inputs remain unknown instead of being invented',()=>{
 const x=OwnerFinancePropertyExitScenarios.analyze({address:'3 Main St',price:150000});
 const wholesale=x.rows.find(r=>r.label==='Wholesale');
 assert.equal(wholesale.value,null);
 assert.ok(wholesale.missing.length>0);
});
test('property scenario UI shows every strategy and unknown count',()=>{
 const html=OwnerFinancePropertyExitScenarios.render({address:'4 Main St',price:175000});
 assert.match(html,/Compare exit scenarios for this property/);
 assert.match(html,/Wholesale/);
 assert.match(html,/Build-to-Sell/);
 assert.match(html,/Unknown/);
});

test('incoming listing analysis does not apply the default repair budget',()=>{
 const x=OwnerFinancePropertyExitScenarios.analyze({address:'5 Main St',price:175000,arv:260000});
 assert.equal(x.deal.repairs,null);
 const flip=x.rows.find(r=>r.label==='Fix and Flip');
 assert.equal(flip.value,null);
 assert.ok(flip.missing.includes('rehab budget'));
});
test('portfolio ranking identifies each property and separates estimate types',()=>{
 const html=OwnerFinancePropertyExitScenarios.portfolioRender([
  {address:'10 Oak St',price:100000,monthly_rent:1800,monthly_expenses:400,down_payment:20000,interest_rate:6,loan_years:30},
  {address:'20 Pine St',price:200000,monthly_rent:2600,monthly_expenses:500,down_payment:40000,interest_rate:6,loan_years:30}
 ]);
 assert.match(html,/Portfolio overview — 2 properties ranked/);
 assert.match(html,/10 Oak St/);
 assert.match(html,/20 Pine St/);
 assert.match(html,/Top monthly estimates/);
 assert.match(html,/Top one-time \/ proceeds estimates/);
});

test('two-payday guide explains separate payments and avoids double counting',()=>{
 const html=OwnerFinancePropertyExitScenarios.twoPaydayRender({price:120000,monthly_rent:1600});
 assert.match(html,/Two-payday opportunities/);
 assert.match(html,/Double closing/);
 assert.match(html,/Owner financing/);
 assert.match(html,/Never count the same dollars twice/);
 assert.match(html,/estimated value missing/);
});

test('payment breakdown calculates only entered owner-finance terms',()=>{
 const html=OwnerFinancePropertyExitScenarios.paymentBreakdownRender({price:200000,down_payment:40000,interest_rate:6,loan_years:30});
 assert.match(html,/Payment 1 — at closing/);
 assert.match(html,/Payment 2 — monthly/);
 assert.match(html,/Total scheduled buyer payments/);
 assert.match(html,/Actual net profit/);
 assert.match(html,/Principal repayment is return/);
});
test('lease-option payment breakdown does not double count rent credits',()=>{
 const html=OwnerFinancePropertyExitScenarios.paymentBreakdownRender({option_fee:5000,monthly_rent:1800,lease_option_months:12});
 assert.match(html,/Payment 1 — option fee/);
 assert.match(html,/Payment 2 — scheduled rent/);
 assert.match(html,/Do not count any rent credit again/);
});
test('missing payment terms remain uncalculated',()=>{
 const html=OwnerFinancePropertyExitScenarios.paymentBreakdownRender({price:200000});
 assert.match(html,/waiting for complete sale price/);
 assert.match(html,/Actual net profit/);
});

test('motivated seller guide includes ethical qualification and verification',()=>{
 const html=OwnerFinancePropertyExitScenarios.motivatedSellerRender({});
 assert.match(html,/Motivated seller finder/);
 assert.match(html,/foreclosure pressure/);
 assert.match(html,/probate/);
 assert.match(html,/no-pressure process/);
 assert.match(html,/Verify ownership/);
});
test('down payment guide explains disclosed seller financing and avoids fake cash down',()=>{
 const html=OwnerFinancePropertyExitScenarios.downPaymentStructureRender({});
 assert.match(html,/seller financing with a smaller agreed cash down payment/i);
 assert.match(html,/fully disclosed/);
 assert.match(html,/Never do this/);
 assert.match(html,/fake gift/);
});
test('down payment breakdown treats seller carryback as debt',()=>{
 const html=OwnerFinancePropertyExitScenarios.downPaymentStructureRender({price:200000,down_payment:20000,seller_financed_down_payment:15000});
 assert.match(html,/Purchase price/);
 assert.match(html,/seller-financed portion/);
 assert.match(html,/additional debt/);
 assert.match(html,/first-lien loan would be/);
 assert.match(html,/total debt of/);
 assert.match(html,/Buyer cash down is only/);
 assert.match(html,/written lender approval/);
});
