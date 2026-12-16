'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {createFeed,SOURCES}=require('../property-feed');
const ok=data=>({ok:true,json:async()=>data});
test('tries Render first and uses it when valid',async()=>{const calls=[];const feed=createFeed(async url=>{calls.push(url);return ok([{address:'A',price:null}])});const r=await feed();assert.deepEqual(calls,[SOURCES[0]]);assert.equal(r.houses[0].price,null);assert.equal(r.stale,false)});
test('falls back if first source is invalid',async()=>{const calls=[];const feed=createFeed(async url=>{calls.push(url);return ok(url!==SOURCES[2]?{}:[{address:'B'}])});const r=await feed();assert.deepEqual(calls,SOURCES);assert.equal(r.source,SOURCES[2])});
test('keeps last good copy on failure or reports no copy',async()=>{let failing=false;const feed=createFeed(async()=>{if(failing)throw Error();return ok([{address:'C'}])});await feed();failing=true;const r=await feed();assert.equal(r.stale,true);assert.equal(r.houses[0].address,'C');assert.equal(await createFeed(async()=>{throw Error()})(),null)});
