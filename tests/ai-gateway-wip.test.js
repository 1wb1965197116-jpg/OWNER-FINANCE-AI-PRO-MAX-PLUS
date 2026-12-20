'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createGateway}=require('../ai-gateway');
function fixture() {
  const map=new Map(),reservations=[],settlements=[];
  const ledger={async reserve(x){reservations.push(x);return {id:String(reservations.length)}},async settle(x){settlements.push(x)}};
  const preferences={async get(r){return map.get(r)},async set(r,l){map.set(r,l)}};
  const make=(model,answer)=>({async quote(){return {maxMicrodollars:20}},async request(){return {model,answer,generationId:model+'-id',actualMicrodollars:10}}});
  const providers={openai:make('openai-actual','answer A'),openrouter:make('router-actual','answer B'),gemini:make('gemini-actual','answer C')};
  return {gateway:createGateway({ledger,providers,preferences}),providers,reservations,settlements};
}
test('both lanes get identical prompt and return actual model and normalized answer',async()=>{
  const f=fixture(),seen=[];
  for(const p of [f.providers.openai,f.providers.openrouter]) {const original=p.request;p.request=async r=>{seen.push(r);return original(r)}}
  const r=await f.gateway.analyze({role:'buyer',prompt:'same',system:'system',compare:true});
  assert.equal(r.answer,'answer A'); assert.equal(r.results.length,2);
  assert.deepEqual(r.results.map(x=>x.model),['openai-actual','router-actual']);
  assert.deepEqual(seen[0],seen[1]); assert.equal(f.reservations.length,2);assert.equal(f.settlements.length,2);
});
test('one lane failure preserves other answer and reservation',async()=>{
  const f=fixture(); f.providers.openai.request=async()=>{throw Error('timeout')};
  const r=await f.gateway.analyze({role:'buyer',prompt:'same',system:'',compare:true});
  assert.equal(r.answer,'answer B');assert.equal(r.results[0].error,'timeout');assert.equal(f.reservations.length,2);assert.equal(f.settlements.length,1);
});
test('per-role preference and comparison availability',async()=>{
  const f=fixture();await f.gateway.choose('buyer','openrouter');
  const selected=await f.gateway.analyze({role:'buyer',prompt:'same',system:''});
  const other=await f.gateway.analyze({role:'seller',prompt:'same',system:''});
  const both=await f.gateway.analyze({role:'buyer',prompt:'same',system:'',compare:true});
  assert.equal(selected.lane,'openrouter');assert.equal(other.lane,'openai');assert.equal(both.results.length,2);assert.equal(both.lane,'openrouter');
});
test('unknown pricing rejects before request; uncertain usage remains reserved',async()=>{
  const f=fixture();let sent=0;f.providers.openai.quote=async()=>({});f.providers.openai.request=async()=>{sent++};
  let r=await f.gateway.analyze({role:'buyer',prompt:'same',system:''});assert.equal(sent,0);assert.match(r.results[0].error,/pricing/);assert.equal(f.reservations.length,0);
  f.providers.openai.quote=async()=>({maxMicrodollars:10});f.providers.openai.request=async()=>({answer:'ok',model:'x',generationId:'id',actualMicrodollars:11});
  r=await f.gateway.analyze({role:'buyer',prompt:'same',system:''});assert.match(r.results[0].error,/uncertain/i);assert.equal(f.settlements.length,0);assert.equal(f.reservations.length,1);
});
test('Gemini can be selected as the existing lane',async()=>{
  const f=fixture();const r=await f.gateway.analyze({role:'talk',prompt:'same',system:'',existingLane:'gemini',compare:true});
  assert.deepEqual(r.results.map(x=>x.lane),['gemini','openrouter']);assert.equal(r.answer,'answer C');
});
