'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('../deal-writeup-engine');

test('writes a useful deal report from partial information instead of returning blank',()=>{
 const text=OwnerFinanceDealWriteup.build({address:'12 Main St, Jackson, NJ',asking:'200000',repairs:'40000',rent:'2500',strategy:'Fix and flip'});
 assert.ok(text.length>1200);
 assert.match(text,/12 Main St/);
 assert.match(text,/Purchase price entered: \$200,000/);
 assert.match(text,/ARV: Unknown/);
 assert.match(text,/Gross resale spread: Not calculated/);
 assert.match(text,/Subject-to/);
 assert.match(text,/NEXT ACTION PLAN/);
 assert.match(text,/Blank values were not invented/);
});

test('keeps missing buyer, seller and funding information explicit',()=>{
 const text=OwnerFinanceDealWriteup.build({address:'Unknown address'});
 assert.match(text,/No linked seller record found/);
 assert.match(text,/No buyer offers are recorded/);
 assert.match(text,/No documented backend funding amounts are saved/);
 assert.match(text,/Owner-verified ARV not present/);
});

test('uses linked seller record and recorded offers without inventing commitments',()=>{
 const text=OwnerFinanceDealWriteup.build({address:'1 Test Rd',asking:100000},{seller:{name:'Seller A',permission:'not yet confirmed',price:100000,finance:'seller carryback'},offers:[{buyer:'Buyer B',price:110000,status:'draft'}]});
 assert.match(text,/Seller A/);
 assert.match(text,/Contact permission: Recorded as not yet confirmed/);
 assert.match(text,/Buyer B/);
 assert.match(text,/No buyer commitment is assumed/);
});

test('includes every calculated exit scenario and labels missing inputs without inventing results',()=>{
 const text=OwnerFinanceDealWriteup.build({asking:200000,arv:325000,repairs:40000,closing:8000},{
  derivedExits:[
   {label:'Wholesale assignment',profit:10000,unit:'one-time',days:null,basis:'Capped by spread'},
   {label:'Hold and rent',profit:null,unit:'per month',missing:['monthly operating expenses'],basis:'Rent less expenses and interest'}
  ]
 });
 assert.match(text,/CALCULATED EXIT SCENARIOS/);
 assert.match(text,/Wholesale assignment: \$10,000 one-time/);
 assert.match(text,/Hold and rent: Unknown — missing monthly operating expenses/);
 assert.match(text,/different measures and must not be ranked/);
});

test('flags cash-purchase versus loan assumptions and separates both scenarios',()=>{
 const text=OwnerFinanceDealWriteup.build({address:'705 Daffodil Dr, Jackson, NJ',strategy:'Cash purchase',asking:200000,arv:325000,rent:2500,repairs:50000,down:8000,rate:7,years:30,expenses:600,closing:8000});
 assert.match(text,/FINANCING CONSISTENCY WARNING/);
 assert.match(text,/Separate all-cash scenario/);
 assert.match(text,/Separate hypothetical financed scenario/);
 assert.match(text,/\$192,000 loan at 7% for 30 years/);
 assert.match(text,/DSCR using NOI divided by principal-and-interest only: 1\.49x/);
});

test('records explicit acquisition funding method and avoids cash conflict when loan is selected',()=>{
 const text=OwnerFinanceDealWriteup.build({address:'705 Daffodil Dr, Jackson, NJ',strategy:'Cash purchase',financingMode:'loan',asking:200000,down:8000,rate:7,years:30});
 assert.match(text,/Selected acquisition funding method: New lender loan/);
 assert.doesNotMatch(text,/FINANCING CONSISTENCY WARNING/);
 assert.match(text,/not proof of funds, lender approval or seller agreement/);
});
