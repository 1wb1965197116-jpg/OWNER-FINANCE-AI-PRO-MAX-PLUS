'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {PDFDocument}=require('pdf-lib');const make=require('../signnow-sandbox-client');
test('sandbox upload and fields on actual generated PDF, with mocked network',async()=>{
 const pdf=await PDFDocument.create();pdf.addPage([612,792]);const bytes=Buffer.from(await pdf.save());const calls=[];
 const c=make({token:'fake',fetchImpl:async(url,opt)=>{calls.push({url,opt});return Response.json(url.endsWith('/document')?{id:'abc123'}:{ok:true})}});
 const id=await c.upload(bytes);const fields=await c.addFields(id,[{page:1,x:10,y:10,width:150,height:30},{page:1,x:10,y:50,width:150,height:30}]);
 assert.equal(calls[0].url,'https://api-eval.signnow.com/document');assert.equal(calls[1].opt.method,'PUT');assert.deepEqual(fields.map(f=>[f.page_number,f.x,f.y,f.width,f.height]),[[0,13,13,200,40],[0,13,67,200,40]]);
});
test('fails closed with no token and hides provider response',async()=>{
 assert.throws(()=>make({token:''}),/SIGNNOW_SANDBOX_ACCESS_TOKEN/);
 const c=make({token:'secret',fetchImpl:async()=>new Response('secret',{status:400})});
 await assert.rejects(c.upload(Buffer.from('%PDF-fixture')),e=>!e.message.includes('secret'));
});
