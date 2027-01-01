'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{PDFDocument}=require('pdf-lib');
const make=require('../signnow-signing');
const records=new Map(),calls=[];
const key=(u,t,id)=>u+':'+t+':'+id;
let user={id:'one',email:'bnsdealmachine6571@gmail.com'};
const enc=x=>({nonce:0,authTag:0,ciphertext:JSON.stringify(x)}),dec=r=>JSON.parse(r.ciphertext);
function put(u,t,id,x){records.set(key(u,t,id),{ciphertext:JSON.stringify(x),kind:t==='diligence'?'signwell_completed':null})}
put('one','user_setting','signwell_packet_old123',{eid:'old123',name:'Old',status:'completed',signers:[],attachment:{state:'saved'}});
put('one','diligence','old123',{id:'saved',packetId:'old123',dealId:'deal1',fileName:'signed.pdf',size:9,addedAt:'then',dataBase64:Buffer.from('%PDF-test').toString('base64')});
let providerDoc={field_invites:[]};
global.fetch=async(url,opt={})=>{calls.push({url,opt});if(url.endsWith('/download'))return new Response(Buffer.from('%PDF-test'));if(opt.method==='POST')return Response.json({id:'new123'});if(opt.method==='PUT')return Response.json({status:'success'});return Response.json(providerDoc)};
const h=make({json:(_,status,body)=>({status,body}),send:(_,status,body,type)=>({status,body,type}),readBody:async r=>r.body,originOkay:r=>r.origin,currentSession:async()=>user,ready:()=>true,workspaceKey:()=>true,encryptWorkspace:enc,decryptWorkspace:dec,setUser:async(c,id)=>{c.user=id},tx:async fn=>fn({query:async function(q,a=[]){if(q.includes('advisory'))return {rows:[],rowCount:1};if(q.startsWith('INSERT')){records.set(key(a[0],q.includes("'diligence'")?'diligence':'user_setting',a[1]),{ciphertext:a[4],kind:a[5]?JSON.parse(a[5]).kind:null});return {rows:[],rowCount:1}}let entries=[...records].filter(([k,v])=>k.startsWith(this.user+':'));if(q.includes("record_type='user_setting'"))entries=entries.filter(([k])=>k.includes(':user_setting:'));if(q.includes("record_type='diligence'"))entries=entries.filter(([k])=>k.includes(':diligence:'));if(q.includes("signwell_packet_%"))entries=entries.filter(([k])=>k.includes(':signwell_packet_'));if(q.includes("signnow_packet_%"))entries=entries.filter(([k])=>k.includes(':signnow_packet_'));if(q.includes("kind'='signwell_completed'"))entries=entries.filter(([k,v])=>v.kind==='signwell_completed');if(q.includes("kind'='signnow_completed'"))entries=entries.filter(([k,v])=>v.kind==='signnow_completed');if(q.includes('client_record_id=$2'))entries=entries.filter(([k])=>k.endsWith(':'+a[1]));const rows=entries.map(([,v])=>v);return {rows,rowCount:rows.length}}})});
const call=(method,url,body,origin=true)=>h({method,body,origin},{},url);
test('legacy packet and saved PDF stay readable and isolated; writes forbidden',async()=>{delete process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN;let p=await call('GET','/api/esign/packets');assert.equal(p.body.packets[0].eid,'sw-old123');const docs=await call('GET','/api/esign/property-documents?dealId=deal1');assert.equal(docs.body.documents[0].packetId,'sw-old123');assert.equal((await call('GET','/api/esign/packets/sw-old123/stored')).type,'application/pdf');assert.equal((await call('POST','/api/esign/packets/sw-old123/send',{confirm:true})).status,403);user={id:'two'};assert.equal((await call('GET','/api/esign/packets/sw-old123/stored')).status,404);user={id:'one',email:'bnsdealmachine6571@gmail.com'}});
test('uploads paused',async()=>{process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN='mock';const n=calls.length;assert.equal((await call('POST','/api/esign/create',{})).status,503);assert.equal(calls.length,n);delete process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN});
test.skip('one signer invite preview, pending and fulfilled status, encrypted deal PDF storage',async()=>{
 process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN='mock';
 put('one','user_setting','ofpmplus_workspace_v1',[{id:'deal1'}]);
 put('one','user_setting','signnow_packet_life123',{eid:'life123',name:'Fictional',filename:'fictional.pdf',dealId:'deal1',status:'pending',isTest:true,signers:[{name:'William',email:'1wb1965197116@gmail.com'}]});
 providerDoc={field_invites:[{role:'Signer 1',email:'1wb1965197116@gmail.com',status:'pending'}]};
 assert.equal((await call('GET','/api/esign/packets/life123/status')).body.packet.status,'pending');
 assert.equal((await call('GET','/api/esign/packets/life123/download')).status,409);
 providerDoc={field_invites:[{role:'Signer 1',email:'other@example.org',status:'fulfilled'}]};
 assert.equal((await call('GET','/api/esign/packets/life123/status')).status,502);
 providerDoc={field_invites:[{role:'Signer 1',email:'1wb1965197116@gmail.com',status:'fulfilled'}]};
 const done=await call('GET','/api/esign/packets/life123/status');assert.equal(done.body.packet.status,'completed');assert.equal(done.body.packet.attachment.state,'saved');
 assert.equal((await call('GET','/api/esign/packets/life123/stored')).type,'application/pdf');
 put('one','user_setting','signnow_packet_preview123',{eid:'preview123',name:'Fictional',filename:'fictional.pdf',status:'draft',isTest:true,signers:[{name:'William',email:'1wb1965197116@gmail.com'}]});
 const review=await call('GET','/api/esign/packets/preview123/preview');assert.equal(review.body.recipients.length,1);assert.equal(review.body.recipients[0].email,'1wb1965197116@gmail.com');assert.equal(review.body.sendingEnabled,false);assert.equal((await call('POST','/api/esign/packets/preview123/send',{confirm:true})).status,503);
 delete process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN;
});
test('inspection restricted to owner; provider error is safe',async()=>{process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN='mock';user={id:'two',email:'other@example.org'};assert.equal((await call('GET','/api/esign/sandbox-documents')).status,403);user={id:'one',email:'bnsdealmachine6571@gmail.com'};const old=global.fetch;global.fetch=async()=>Response.json({error:'SENSITIVE SECRET'}, {status:401});const out=await call('GET','/api/esign/sandbox-documents');assert.equal(out.status,502);assert.match(out.body.error,/unauthorized/);assert.doesNotMatch(JSON.stringify(out),/SENSITIVE/);global.fetch=async url=>url.endsWith('/user/folder')?Response.json({folders:[{name:'Documents',id:'abc',shared:false}]}):Response.json({documents:[{id:'doc1',document_name:'fictional',fields:[{secret:'hide'}],created:'123'}],total_documents:1});const list=await call('GET','/api/esign/sandbox-documents');assert.equal(list.body.complete,true);assert.equal(list.body.documents[0].id,'doc1');assert.doesNotMatch(JSON.stringify(list),/secret/);global.fetch=old;delete process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN});

test('auth check detects only documented invalid token error without leaking arbitrary body',async()=>{process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN='mock';const old=global.fetch;global.fetch=async()=>Response.json({error:'invalid_token',code:1537,other:'secret'}, {status:400});const r=await call('GET','/api/esign/sandbox-auth-check');assert.equal(r.body.providerStatus,400);assert.equal(r.body.providerError,'invalid_token (1537)');assert.doesNotMatch(JSON.stringify(r),/secret/);global.fetch=old;delete process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN});

test('trimmed credential and dual host diagnostic are owner-only and do not return secrets',async()=>{
 const old=global.fetch;process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN='  sample-secret\n';let urls=[];
 global.fetch=async (url,opt)=>{urls.push(url);assert.equal(opt.headers.Authorization,'Bearer sample-secret');return Response.json({error:'invalid_token',code:1537,other:'sample-secret'},{status:400})};
 user={id:'two',email:'other@example.org'};assert.equal((await call('GET','/api/esign/auth-host-diagnostic')).status,403);assert.equal(urls.length,0);
 user={id:'one',email:'bnsdealmachine6571@gmail.com'};const r=await call('GET','/api/esign/auth-host-diagnostic');assert.deepEqual(urls,['https://api-eval.signnow.com/user','https://api.signnow.com/user']);assert.deepEqual(r.body,{trimChangedLength:true,sandbox:{status:400,providerCode:1537},production:{status:400,providerCode:1537}});assert.doesNotMatch(JSON.stringify(r),/sample-secret/);
 urls=[];await call('GET','/api/esign/sandbox-auth-check');assert.equal(urls[0],'https://api.signnow.com/user');global.fetch=old;delete process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN;
});

test('sandbox packet status and download stay disabled during production checks',async()=>{process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN='mock';put('one','user_setting','signnow_packet_pending123',{eid:'pending123',status:'pending',signers:[]});const n=calls.length;assert.equal((await call('GET','/api/esign/packets/pending123/status')).status,503);assert.equal((await call('GET','/api/esign/packets/pending123/download')).status,503);assert.equal(calls.length,n);delete process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN});
