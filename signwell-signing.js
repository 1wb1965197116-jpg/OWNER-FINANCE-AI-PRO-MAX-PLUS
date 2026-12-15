'use strict';
const {PDFDocument} = require('pdf-lib');
module.exports = function makeSigning({json,send,readBody,originOkay,currentSession,tx,setUser,workspaceKey,encryptWorkspace,decryptWorkspace,ready}) {
 const prefix='signwell_packet_';
 function signingMode(){return process.env.SIGNWELL_TEST_MODE==='true'?'test':process.env.SIGNWELL_TEST_MODE==='false'?'live':'disabled'}
 async function list(user){return tx(async c=>{await setUser(c,user.id);const q=await c.query("SELECT client_record_id,nonce,auth_tag,ciphertext FROM workspace_records WHERE record_type='user_setting' AND client_record_id LIKE 'signwell_packet_%' ORDER BY updated_at DESC LIMIT 200");return q.rows.map(x=>decryptWorkspace(x))})}
 async function save(user,p){return tx(async c=>{await setUser(c,user.id);const e=encryptWorkspace(p);await c.query("INSERT INTO workspace_records(user_id,record_type,client_record_id,schema_version,encryption_key_version,nonce,auth_tag,ciphertext,safe_metadata) VALUES($1,'user_setting',$2,1,1,$3,$4,$5,'{}'::jsonb) ON CONFLICT(user_id,record_type,client_record_id) DO UPDATE SET nonce=EXCLUDED.nonce,auth_tag=EXCLUDED.auth_tag,ciphertext=EXCLUDED.ciphertext,updated_at=now()",[user.id,prefix+p.eid,e.nonce,e.authTag,e.ciphertext])})}
 async function get(user,id){return (await list(user)).find(x=>x.eid===id)}

 function safeMessage(v){return String(v).split(process.env.SIGNWELL_API_KEY||'\0').join('[REDACTED]').replace(/(authorization|api[_ -]?key|token|password)\s*[:=]\s*[^\s,;]+/gi,'$1=[REDACTED]').replace(/[\r\n]+/g,' ').slice(0,1000)}
 async function api(path,options={}){let r;try{r=await fetch('https://www.signwell.com/api/v1'+path,{...options,headers:{'X-Api-Key':process.env.SIGNWELL_API_KEY,'Content-Type':'application/json'}})}catch(e){throw Object.assign(new Error(safeMessage(e.message)),{isProviderError:true})}if(!r.ok){let msg;try{const b=await r.json();msg=b.message||JSON.stringify(b.errors||b.meta||'')}catch{}throw Object.assign(new Error(safeMessage(msg||`HTTP ${r.status}`)),{isProviderError:true})}return r}
 const attachment=require('./signwell-attachment')({tx,setUser,encryptWorkspace,decryptWorkspace,fetchPdf:async id=>Buffer.from(await (await api('/documents/'+encodeURIComponent(id)+'/completed_pdf')).arrayBuffer())});
 return async function(req,res,url){
  if(!ready()||!workspaceKey())return json(res,503,{error:'Secure cloud storage is not ready.'});
  let user;try{user=await currentSession(req)}catch{return json(res,503,{error:'Account service unavailable.'})}
  if(!user)return json(res,401,{error:'Sign in to use e-signing.'});
  if(!process.env.SIGNWELL_API_KEY)return json(res,503,{error:'SignWell is not configured.'});
  if(req.method==='POST'&&!originOkay(req))return json(res,403,{error:'Request origin check failed.'});
  try{
   if(req.method==='GET'&&url==='/api/esign/mode')return json(res,200,{mode:signingMode()});
   if(req.method==='GET'&&url==='/api/esign/packets')return json(res,200,{packets:await list(user)});
   if(req.method==='GET'&&url.startsWith('/api/esign/property-documents?')){const dealId=new URL(url,'http://localhost').searchParams.get('dealId')||'';if(!/^[A-Za-z0-9_-]{1,128}$/.test(dealId))return json(res,400,{error:'Invalid property.'});return json(res,200,{documents:await attachment.list(user.id,dealId)})}
   if(req.method==='POST'&&url==='/api/esign/locate'){
    const b=await readBody(req,8*1024*1024);if(typeof b.pdf!=='string'||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(b.pdf))return json(res,400,{error:'Select a valid PDF.'});
    const bytes=Buffer.from(b.pdf,'base64');if(bytes.length>5*1024*1024||bytes.subarray(0,5).toString()!=='%PDF-')return json(res,400,{error:'PDF must be no larger than 5 MB.'});
    try{return json(res,200,await require('./signature-locator')(bytes))}catch{return json(res,422,{error:'Could not safely detect signature lines. Enter positions manually.'})}
   }
   if(req.method==='POST'&&url==='/api/esign/create'){
    const b=await readBody(req,8*1024*1024);const dealId=String(b.dealId||'').trim();if(dealId&&(!/^[A-Za-z0-9_-]{1,128}$/.test(dealId)||!await attachment.validDeal(user.id,dealId)))return json(res,400,{error:'Select a property saved in encrypted cloud storage.'});const name=String(b.name||'').trim().slice(0,150),filename=String(b.filename||'contract.pdf').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,100);const signers=b.signers;
    if(!name||!Array.isArray(signers)||signers.length!==2||typeof b.pdf!=='string'||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(b.pdf))return json(res,400,{error:'Provide a PDF, a packet name, and two signers.'});
    const bytes=Buffer.from(b.pdf,'base64');if(bytes.length>5*1024*1024||bytes.subarray(0,5).toString()!=='%PDF-')return json(res,400,{error:'PDF must be valid and no larger than 5 MB.'});
    let pdf;try{pdf=await PDFDocument.load(bytes)}catch{return json(res,400,{error:'Cannot read this PDF. It must not be encrypted or damaged.'})}
    const fields=[],people=[];
    for(let i=0;i<signers.length;i++){const s=signers[i],n=String(s.name||'').trim(),email=String(s.email||'').trim(),p=Number(s.page),x=Number(s.x),y=Number(s.y),w=Number(s.width),h=Number(s.height);if(!n||n.length>120||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||!Number.isInteger(p)||p<1||p>pdf.getPageCount()||![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<10||h<10)return json(res,400,{error:'Check each signer and signature field position.'});const page=pdf.getPage(p-1);if(page.getRotation().angle%360!==0||x+w>page.getWidth()||y+h>page.getHeight())return json(res,400,{error:'Signature field must fit on an unrotated PDF page.'});const id='signature'+i;fields.push({api_id:id,type:'signature',page:p,x:Math.round(x*4/3),y:Math.round(y*4/3),width:Math.round(w*4/3),height:Math.round(h*4/3),recipient_id:String(i+1),required:true});people.push({id:String(i+1),name:n,email})}
    if(signingMode()==='disabled')return json(res,503,{error:'Signing mode is not configured. Set SIGNWELL_TEST_MODE to true or false.'});
    const isTest=signingMode()==='test';
    const packet=await (await api('/documents',{method:'POST',body:JSON.stringify({name,draft:true,test_mode:isTest,apply_signing_order:true,files:[{name:filename,file_base64:b.pdf}],recipients:people,fields:[fields]})})).json();
    if(!packet.id)throw Object.assign(new Error('SignWell did not return a document ID'),{isProviderError:true});
    const record={eid:packet.id,name,filename,dealId,status:'draft',isTest,signers:people.map(({name,email})=>({name,email})),createdAt:new Date().toISOString()};
    try{await save(user,record)}catch{return json(res,500,{error:'Draft created in SignWell but could not be saved in the app. Find it in your SignWell dashboard before retrying.',packetEid:packet.eid})}
    return json(res,201,{packet:record});
   }
   const m=url.match(/^\/api\/esign\/packets\/([A-Za-z0-9-]+)\/(send|status|download|stored)$/);if(!m)return json(res,404,{error:'Not found.'});
   const p=await get(user,m[1]);if(!p)return json(res,404,{error:'Packet not found.'});
   if(m[2]==='stored'&&req.method==='GET'){const r=await attachment.stored(user.id,p.eid);if(!r)return json(res,404,{error:'No saved signed PDF.'});return send(res,200,Buffer.from(r.dataBase64,'base64'),'application/pdf',{'Content-Disposition':'attachment; filename="signed-packet.pdf"'})}
   if(m[2]==='send'&&req.method==='POST'){if(signingMode()==='disabled')return json(res,503,{error:'Signing mode is not configured.'});if(typeof p.isTest!=='boolean'||p.isTest!==(signingMode()==='test'))return json(res,403,{error:'Packet mode does not match the server signing mode; create a new packet in the current mode.'});if(p.status!=='draft')return json(res,409,{error:'Only a draft can be sent here. Check status before retrying.'});const b=await readBody(req);if(b.confirm!==true)return json(res,400,{error:'Explicit confirmation is required.'});const v=await (await api('/documents/'+encodeURIComponent(p.eid)+'/send',{method:'POST',body:'{}'})).json();p.status=String(v.status||'sent').toLowerCase();p.sentObservedAt=new Date().toISOString();await save(user,p);return json(res,200,{packet:p})}
   if((m[2]==='status'||m[2]==='download')&&req.method==='GET'){const v=await (await api('/documents/'+encodeURIComponent(p.eid))).json();if(!v.status)throw Object.assign(new Error('SignWell did not return document status'),{isProviderError:true});p.status=String(v.status).toLowerCase();p.documentGroupStatus=p.status;if(p.status==='completed'&&!p.completedObservedAt)p.completedObservedAt=new Date().toISOString();await save(user,p);if(p.status==='completed'){try{p.attachment=await attachment.attach(user.id,p)}catch(e){p.attachment={state:'failed',message:'Saving signed PDF failed. Refresh status to retry: '+safeMessage(e.message)}}await save(user,p)}if(m[2]==='status')return json(res,200,{packet:p});if(p.status!=='completed')return json(res,409,{error:'The complete signed packet is not ready yet.'});const stored=await attachment.stored(user.id,p.eid);if(stored)return send(res,200,Buffer.from(stored.dataBase64,'base64'),'application/pdf',{'Content-Disposition':'attachment; filename="signed-packet.pdf"'});const bytes=Buffer.from(await (await api('/documents/'+encodeURIComponent(p.eid)+'/completed_pdf')).arrayBuffer());if(bytes.subarray(0,5).toString()!=='%PDF-')throw Object.assign(new Error('SignWell returned an invalid PDF'),{isProviderError:true});return send(res,200,bytes,'application/pdf',{'Content-Disposition':'attachment; filename="signed-packet.pdf"'})}
   return json(res,405,{error:'Method not allowed.'});
  }catch(e){if(e.isProviderError){console.error('SignWell provider error:',e.message);return json(res,502,{error:'SignWell error: '+e.message+'. Check the packet in SignWell before retrying to avoid duplicates.'})}console.error('E-sign operation failed (non-provider error)');return json(res,502,{error:'SignWell operation could not be completed. Check the packet in SignWell before retrying to avoid duplicates.'})}
 }
};
