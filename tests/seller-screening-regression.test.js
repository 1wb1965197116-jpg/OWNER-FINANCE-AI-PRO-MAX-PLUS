'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync(require.resolve('../app.js'),'utf8');
const sync=fs.readFileSync(require.resolve('../cloud-sync-review.js'),'utf8');
test('completed linked seller screen queues stale completed underwriting without treating array as a promise',async()=>{
 const start=app.indexOf('async function screenSellerLead('),end=app.indexOf('function parseSellerQualificationChecklist',start);
 assert.ok(start>=0&&end>start);
 const seller={id:'seller',convertedDealId:'deal'},deal={id:'deal',autoUnderwriting:{status:'complete',sellerQualificationContext:{screeningCompletedAt:'old'}}},queued=[];
 const ctx={sellerLeads:[seller],deals:[deal],autoUnderwritingQueue:[],queueAutoUnderwriting:(d,resume)=>queued.push([d.id,resume]),saveStore:()=>{},renderSellerCRM:()=>{},CRMKEY:'crm',parseSellerQualificationChecklist:()=>[],fetch:async()=>({ok:true,json:async()=>({answer:'ATTENTION PRIORITY: Low',model:'test'})}),alert:()=>{}};
 vm.createContext(ctx);vm.runInContext(app.slice(start,end),ctx);await ctx.screenSellerLead('seller');
 assert.equal(seller.aiScreening.status,'completed');assert.deepEqual(queued,[['deal',true]]);
});
test('conflict values retain full screening text',()=>{
 const start=sync.indexOf('const short='),end=sync.indexOf(String.fromCharCode(10),start);assert.ok(start>=0&&end>start);
 const format=vm.runInNewContext('(()=>{const safe=v=>JSON.stringify(v);'+sync.slice(start,end)+';return short})()');
 const value={review:'x'.repeat(900)};assert.equal(format(value),JSON.stringify(value));assert.equal(format(undefined),'undefined');
});
