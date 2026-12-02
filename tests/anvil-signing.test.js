const test=require('node:test'),assert=require('node:assert/strict');
const Anvil=require('@anvilco/anvil'),{PDFDocument}=require('pdf-lib');
const make=require('../anvil-signing');
process.env.ANVIL_API_KEY='unit-test-placeholder';
const records=new Map();let session={id:'user-a'},phase='draft';
Anvil.prototype.createEtchPacket=async arg=>{assert.equal(arg.variables.isDraft,true);assert.equal(arg.variables.files[0].fields[0].pageNum,0);return {data:{data:{createEtchPacket:{eid:'Packet123',status:'draft'}}}}};
Anvil.prototype.requestGraphQL=async ({query})=>query.includes('mutation Send')?(phase='sent',{data:{data:{sendEtchPacket:{eid:'Packet123',status:'sent',documentGroup:{eid:'Group123',status:'pending'}}}}}):{data:{data:{etchPacket:{eid:'Packet123',status:phase,documentGroup:{eid:'Group123',status:phase==='completed'?'completed':'pending'}}}}};
Anvil.prototype.downloadDocuments=async eid=>{assert.equal(eid,'Group123');return {data:Buffer.from('zip')}};
const h=make({json:(r,status,o)=>({status,body:o}),send:(r,status,body,type)=>({status,body,type}),readBody:async r=>r.body,originOkay:r=>!!r.origin,currentSession:async()=>session,ready:()=>true,workspaceKey:()=>true,encryptWorkspace:o=>({nonce:0,authTag:0,ciphertext:JSON.stringify(o)}),decryptWorkspace:r=>JSON.parse(r.ciphertext),setUser:async(c,id)=>{c.id=id},tx:async f=>f({query:async(q,args)=>{if(q.startsWith('SELECT client_record_id'))return {rows:[...records.entries()].filter(([k])=>k.startsWith(session.id+':')).map(([,v])=>({ciphertext:v}))};if(q.startsWith('INSERT'))records.set(args[0]+':'+args[1],args[4]);return {rows:[]}}})});
const call=(method,url,body,origin=true)=>h({method,body,origin},{},url);
test('draft, authorization, completion and signed download',async()=>{const pdf=await PDFDocument.create();pdf.addPage([612,792]);const bytes=await pdf.save();let body={name:'Contract',filename:'contract.pdf',pdf:Buffer.from(bytes).toString('base64'),isTest:true,signers:[{name:'Signer',email:'test@example.org',page:1,x:10,y:10,width:150,height:30}]};assert.equal((await call('POST','/api/esign/create',body,false)).status,403);assert.equal((await call('POST','/api/esign/create',body)).status,201);assert.equal((await call('POST','/api/esign/packets/Packet123/send',{})).status,400);assert.equal((await call('POST','/api/esign/packets/Packet123/send',{confirm:true})).status,200);assert.equal((await call('GET','/api/esign/packets/Packet123/download')).status,409);phase='completed';assert.equal((await call('GET','/api/esign/packets/Packet123/status')).body.packet.documentGroupStatus,'completed');assert.equal((await call('GET','/api/esign/packets/Packet123/download')).type,'application/zip');session={id:'user-b'};assert.equal((await call('GET','/api/esign/packets/Packet123/download')).status,404);session=null;assert.equal((await call('GET','/api/esign/packets')).status,401)});

test('server configuration defaults to live and can explicitly enable test mode',async()=>{
  session={id:'user-a'};
  const pdf=await PDFDocument.create();pdf.addPage([612,792]);
  const body={name:'Mode test',pdf:Buffer.from(await pdf.save()).toString('base64'),isTest:true,signers:[{name:'One',email:'one@example.org',page:1,x:10,y:10,width:150,height:30},{name:'Two',email:'two@example.org',page:1,x:10,y:50,width:150,height:30}]};
  const original=Anvil.prototype.createEtchPacket;const observed=[];
  Anvil.prototype.createEtchPacket=async arg=>{observed.push(arg.variables);return {data:{data:{createEtchPacket:{eid:'Mode123',status:'draft'}}}}};
  try{
    delete process.env.ANVIL_TEST_MODE;
    let response=await call('POST','/api/esign/create',body);assert.equal(response.status,201);assert.equal(response.body.packet.isTest,false);assert.equal(observed[0].isTest,false);
    assert.equal(observed[0].signers.length,2);assert.deepEqual(observed[0].signers.map(s=>s.email),['one@example.org','two@example.org']);assert.equal(observed[0].files[0].fields.length,2);
    process.env.ANVIL_TEST_MODE='true';response=await call('POST','/api/esign/create',body);assert.equal(response.status,201);assert.equal(response.body.packet.isTest,true);assert.equal(observed[1].isTest,true);
  }finally{delete process.env.ANVIL_TEST_MODE;Anvil.prototype.createEtchPacket=original}
});

test('provider GraphQL and HTTP errors surface their reason and redact the API key',async()=>{
  session={id:'user-a'};records.set('user-a:anvil_packet_Packet123',JSON.stringify({eid:'Packet123',status:'draft'}));
  const original=Anvil.prototype.requestGraphQL;const log=console.error;const lines=[];console.error=(...args)=>lines.push(args.join(' '));
  try{
    Anvil.prototype.requestGraphQL=async()=>({errors:[{message:'Signer email is not verified; key='+process.env.ANVIL_API_KEY}],statusCode:400});
    let response=await call('POST','/api/esign/packets/Packet123/send',{confirm:true});
    assert.equal(response.status,502);assert.match(response.body.error,/Signer email is not verified/);assert.doesNotMatch(response.body.error,/unit-test-placeholder/);assert.match(lines.join(' '),/Signer email is not verified/);assert.doesNotMatch(lines.join(' '),/unit-test-placeholder/);
    Anvil.prototype.requestGraphQL=async()=>({statusCode:429});
    response=await call('POST','/api/esign/packets/Packet123/send',{confirm:true});assert.match(response.body.error,/HTTP 429/);
    Anvil.prototype.requestGraphQL=async()=>({data:{errors:[{message:'Packet cannot be sent'}]}});
    response=await call('POST','/api/esign/packets/Packet123/send',{confirm:true});assert.match(response.body.error,/Packet cannot be sent/);
  }finally{Anvil.prototype.requestGraphQL=original;console.error=log}
});

test('packet creation surfaces provider errors',async()=>{
  session={id:'user-a'};const pdf=await PDFDocument.create();pdf.addPage([612,792]);
  const body={name:'Contract',pdf:Buffer.from(await pdf.save()).toString('base64'),signers:[{name:'One',email:'one@example.org',page:1,x:10,y:10,width:150,height:30}]};
  const original=Anvil.prototype.createEtchPacket;const log=console.error;console.error=()=>{};
  try{Anvil.prototype.createEtchPacket=async()=>({errors:[{message:'Account cannot create packet'}],statusCode:403});let response=await call('POST','/api/esign/create',body);assert.equal(response.status,502);assert.match(response.body.error,/Account cannot create packet/);
    Anvil.prototype.createEtchPacket=async()=>{const e=new Error('network timeout');throw e};response=await call('POST','/api/esign/create',body);assert.match(response.body.error,/network timeout/);
  }finally{Anvil.prototype.createEtchPacket=original;console.error=log}
});
