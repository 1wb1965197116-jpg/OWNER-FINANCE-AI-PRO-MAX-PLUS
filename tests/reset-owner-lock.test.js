'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
test('actual password-reset request and link work with owner send key absent or wrong',async()=>{
 const src=fs.readFileSync('server.js','utf8'),code=src.slice(src.indexOf('async function handleAuth('),src.indexOf('\nasync function handleISpeedWebhook('));
 for(const key of ['', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb']){
  const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',user={id,email:'bns20224ever@gmail.com',password_hash:'old'},mails=[],env={OWNER_SEND_KEY:key,RESEND_API_KEY:'fake',RESET_FROM_EMAIL:'fake@example.com'},workspace=Buffer.alloc(32,2);
  const ctx={crypto,Buffer,Date,AbortSignal,process:{env},pool:{},dbReady:true,workspaceKey:()=>workspace,originOkay:()=>true,rateLimit:()=>true,readBody:async r=>r.body,json:(r,status,body)=>({status,body}),authMode:async()=>{},setUser:async()=>{},clearCookie:()=>'',passwordHash:async()=>{user.password_hash='new';return 'new'},fetch:async(u,o)=>{mails.push(JSON.parse(o.body));return {ok:true}},console,tx:async fn=>fn({query:async(q)=>{if(q.includes('SELECT id,email,password_hash FROM'))return {rows:[{...user}],rowCount:1};if(q.includes('SELECT id,password_hash FROM'))return {rows:[{...user}],rowCount:1};return {rows:[],rowCount:1}}})};
  // Preserve old hash until the reset request verifies the signed token.
  ctx.passwordHash=async()=> 'new';vm.createContext(ctx);vm.runInContext(code,ctx);const req=(body)=>({method:'POST',body,headers:{}});
  const request=await ctx.handleAuth(req({email:user.email}),{},'/api/auth/forgot-password');assert.equal(request.status,200);assert.equal(mails.length,1);assert.deepEqual(mails[0].to,[user.email]);assert.equal(mails[0].reply_to,'bnsdealmachine6571@gmail.com');const token=mails[0].text.match(/#reset=([^\s]+)/)[1];const reset=await ctx.handleAuth(req({token,password:'correct horse battery staple'}),{},'/api/auth/reset-password');assert.equal(reset.status,200);
 }
});
