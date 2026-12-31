'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const start=app.indexOf('const cloudLoginButton=');
const end=app.indexOf('const showSignUp=',start);
const code=app.slice(start,end);
async function run(mode){
 const fields={cloudLogin:{},cloudEmail:{value:'person@example.com'},cloudPassword:{value:'private'}};let calls=[],stored=[],status=[],refresh=0;
 const ctx={document:{getElementById:id=>fields[id],addEventListener(){},visibilityState:'hidden'},window:{addEventListener(){},setInterval(){},refreshTrackedEmail(){refresh++}},setInterval(){},deals:[],queueAutoUnderwriting(){},cloudApi:async url=>{calls.push(url);if(url==='/api/auth/me'){if(mode==='error')throw Error('network');return {authenticated:mode==='ok',user:{email:'person@example.com'}}}return {}},rememberSignedInEmail:e=>stored.push(e),cloudRefresh:async()=>{},refreshCloudDealAutomation:async()=>{},refreshImportedSellerLeads:async()=>{},resumeSellerAssemblyLine(){},cloudSetStatus:(m,e)=>status.push({m,e})};
 vm.createContext(ctx);vm.runInContext(code,ctx);await fields.cloudLogin.onclick();return {calls,stored,status,refresh,password:fields.cloudPassword.value};
}
test('login verifies session, remembers email and refreshes tracked status',async()=>{const r=await run('ok');assert.deepEqual(r.calls,['/api/auth/login','/api/auth/me']);assert.equal(r.stored[0],'person@example.com');assert.equal(r.refresh,1);assert.equal(r.password,'');assert.match(r.status[0].m,/Signed in/)});
test('no false success when session missing or verification fails',async()=>{for(const mode of ['missing','error']){const r=await run(mode);assert.match(r.status[0].m,/could not be verified/);assert.equal(r.status[0].e,true);assert.equal(r.stored.length,0);assert.equal(r.refresh,0)}});
test('reset sender uses tracked email validation and reset tokens are bound to changed hash',()=>{const source=fs.readFileSync('server.js','utf8'),mail=require('../tracked-email');for(const value of ['bad','bad@other.com','<oops>'])assert.equal(mail.config({RESEND_API_KEY:'x',RESEND_FROM:value,APP_BASE_URL:'https://example.com'}).from,'deals@bnsownerfinance.com');assert.equal(mail.config({RESEND_API_KEY:'x',RESEND_FROM:'support@bnsownerfinance.com',APP_BASE_URL:'https://example.com'}).from,'support@bnsownerfinance.com');assert.match(source,/RESEND_FROM:process.env.RESET_FROM_EMAIL/);assert.match(source,/Date.now\(\)\+30\*60\*1000/);assert.match(source,/password-reset:.*password_hash/);assert.match(source,/If an eligible account exists/);assert.match(source,/https:\/\/owner-finance-ai-pro-max-plus.onrender.com\/#reset=/)});
