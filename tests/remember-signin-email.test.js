'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const code=app.slice(app.indexOf('const rememberedEmailKey='),app.indexOf('async function cloudRefresh()'));
function browser(initial={}, blocked=false){const data={...initial},field={value:''},ctx={document:{getElementById:id=>id==='cloudEmail'?field:null},localStorage:{getItem:k=>{if(blocked)throw Error();return data[k]??null},setItem:(k,v)=>{if(blocked)throw Error();data[k]=v}}};vm.createContext(ctx);vm.runInContext(code,ctx);return {ctx,data,field}}
test('first visit, remember email, restore and preserve entry',()=>{const b=browser();assert.equal(b.field.value,'');b.ctx.rememberSignedInEmail(' test@example.com ');assert.deepEqual(b.data,{ofpm_last_signin_email:'test@example.com'});const next=browser(b.data);assert.equal(next.field.value,'test@example.com');next.field.value='other@example.com';next.ctx.prefillSignedInEmail();assert.equal(next.field.value,'other@example.com');assert.ok(app.includes('if(me.authenticated){rememberSignedInEmail(me.user?.email)'))});
test('unavailable storage does not block',()=>{const b=browser({},true);assert.doesNotThrow(()=>b.ctx.rememberSignedInEmail('test@example.com'));assert.equal(b.field.value,'')});
