'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createAdapters}=require('../ai-provider-adapters');
const pricing={openai:{'gpt-4.1-mini':{input:1000000,output:2000000,contextTokens:100,verifiedUntil:9999999999999}},gemini:{'gemini-3.5-flash-lite':{input:1000000,output:2000000,contextTokens:100,verifiedUntil:9999999999999}},openrouter:{'google/gemini-2.5-flash-lite':{input:1000000,output:2000000,contextTokens:100,verifiedUntil:9999999999999}}};
const env={OPENAI_API_KEY:'test',GEMINI_API_KEY:'test',OPENROUTER_API_KEY:'test'};
const req={role:'buyer',prompt:'p',system:'s',maxOutputTokens:10};
const mocked=data=>async(url,options)=>({ok:true,json:async()=>data});
test('OpenAI normalizes model, usage and output',async()=>{
 const a=createAdapters({env,pricing,transport:mocked({id:'a',model:'gpt-4.1-mini',usage:{input_tokens:5,output_tokens:2},output:[{content:[{type:'output_text',text:'result'}]}]})}).openai;
 const quote=await a.quote(req);assert.equal(quote.maxMicrodollars,120);assert.deepEqual(await a.request(req,quote),{answer:'result',model:'gpt-4.1-mini',generationId:'a',actualMicrodollars:9});
});
test('Gemini response normalized and unpriced actual model rejected',async()=>{
 const a=createAdapters({env,pricing,transport:mocked({responseId:'g',modelVersion:'different',usageMetadata:{promptTokenCount:5,candidatesTokenCount:2},candidates:[{content:{parts:[{text:'result'}]}}]})}).gemini;
 const q=await a.quote(req);await assert.rejects(()=>a.request(req,q),/Unpriced actual model/);
});
test('OpenRouter price ceilings cover a different fallback and return actual model',async()=>{
 let payload;
 const a=createAdapters({env,pricing,transport:async(u,o)=>{payload=JSON.parse(o.body);return {ok:true,json:async()=>({id:'r',model:'fallback/model',usage:{prompt_tokens:3,completion_tokens:2},choices:[{message:{content:'reply'}}]})}}}).openrouter;
 const q=await a.quote(req),result=await a.request(req,q);
 assert.deepEqual(payload.provider.max_price,{prompt:1,completion:2,request:0});assert.equal(result.model,'fallback/model');assert.equal(result.actualMicrodollars,7);
});
test('unsupported format and expired pricing fail before provider call',async()=>{
 let calls=0;const a=createAdapters({env,pricing,now:()=>9999999999999,transport:async()=>{calls++}}).openai;
 await assert.rejects(()=>a.quote(req),/expired/);assert.equal(calls,0);
 const b=createAdapters({env,pricing,transport:async()=>{calls++}}).openai;
 await assert.rejects(()=>b.quote({...req,images:[{}]}),/Unsupported/);assert.equal(calls,0);
});
test('missing usage rejects a response',async()=>{
 const a=createAdapters({env,pricing,transport:mocked({id:'a',model:'gpt-4.1-mini',output:[]})}).openai;
 const q=await a.quote(req);await assert.rejects(()=>a.request(req,q),/usage/);
});
