'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {answerTalk,MODEL}=require('../gemini-talk');
test('missing key is inert and never makes a request',async()=>{let called=false;const r=await answerTalk('hello','',async()=>{called=true});assert.equal(r.status,503);assert.equal(called,false)});
test('talk sends only to Gemini and parses answer',async()=>{let sent;const r=await answerTalk('hello','test-key',async(url,options)=>{sent={url,options};return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'Hello back'}]}}]})}});assert.equal(r.answer,'Hello back');assert.match(sent.url,new RegExp(MODEL));assert.equal(JSON.parse(sent.options.body).contents[0].parts[0].text,'hello');});
test('quota errors do not fall back to a paid provider',async()=>{let count=0;const r=await answerTalk('hello','test-key',async()=>{count++;return {ok:false,status:429}});assert.equal(count,1);assert.equal(r.status,429)});
