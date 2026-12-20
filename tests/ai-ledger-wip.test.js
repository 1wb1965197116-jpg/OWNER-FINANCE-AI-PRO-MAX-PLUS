'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parseUsd,createLedger}=require('../ai-ledger');
test('budgets must be explicitly supplied positive decimal dollars',()=>{
 assert.equal(parseUsd('1.123456'),1123456);
 for(const x of ['',undefined,'0','1e3','-1','0.0000001','NaN',' 1','1.1234567'])assert.throws(()=>parseUsd(x));
});
test('reservation commits via a single query before resolving',async()=>{
 const calls=[];const ledger=createLedger({env:{AI_DAILY_BUDGET_USD:'1',AI_PER_ROLE_DAILY_BUDGET_USD:'0.5'},pool:{async query(...args){calls.push(args)}}});
 const r=await ledger.reserve({role:'buyer',lane:'openai',maxMicrodollars:10});
 assert.match(r.id,/^[0-9a-f-]{36}$/);assert.deepEqual(calls[0][1].slice(1),['buyer','openai',10,1000000,500000]);
 await ledger.settle({id:r.id,generationId:'g',actualMicrodollars:3});assert.deepEqual(calls[1][1],[r.id,'g',3]);
});
test('missing budget rejects before touching database',async()=>{
 let n=0;const l=createLedger({pool:{async query(){n++}},env:{}});await assert.rejects(()=>l.reserve({role:'x',lane:'openai',maxMicrodollars:1}));assert.equal(n,0);
});
