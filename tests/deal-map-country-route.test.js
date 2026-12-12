'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const http=require('node:http');

test('server serves map country lookup without exposing unlisted files', async t=>{
 const child=spawn(process.execPath,['server.js'],{cwd:require('node:path').join(__dirname,'..'),env:{...process.env,PORT:'32187',DATABASE_URL:''},stdio:['ignore','pipe','pipe']});
 t.after(()=>child.kill('SIGTERM'));
 const port=await new Promise((resolve,reject)=>{let data='';const timer=setTimeout(()=>reject(Error('Server did not start')),10000);child.once('error',reject);child.stdout.on('data',chunk=>{data+=chunk;const match=data.match(/listening on (\d+)/);if(match){clearTimeout(timer);resolve(Number(match[1]))}})});
 const get=p=>new Promise((resolve,reject)=>http.get({host:'127.0.0.1',port,path:p},res=>{let s='';res.on('data',c=>s+=c);res.on('end',()=>resolve({status:res.statusCode,body:s}))}).on('error',reject));
 const countries=await get('/deal-map-countries.json');assert.equal(countries.status,200);assert.ok(JSON.parse(countries.body).Barbados);
 assert.equal((await get('/.env.example')).status,404);
});
