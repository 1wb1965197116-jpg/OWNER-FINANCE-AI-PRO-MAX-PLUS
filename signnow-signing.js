'use strict';
const {PDFDocument}=require('pdf-lib');
const {createHash}=require('crypto');
module.exports=function make({json,send,readBody,originOkay,currentSession,tx,setUser,workspaceKey,encryptWorkspace,decryptWorkspace,ready}) {
 const prefix='signnow_packet_';
 const legacy=require('./signwell-attachment')({tx,setUser,encryptWorkspace,decryptWorkspace,fetchPdf:async()=>{throw Error('Historical records are read-only.')}});
 async function listLegacy(u){return tx(async c=>{await setUser(c,u.id);const q=await c.query("SELECT client_record_id,nonce,auth_tag,ciphertext FROM workspace_records WHERE record_type='user_setting' AND client_record_id LIKE 'signwell_packet_%' ORDER BY updated_at DESC LIMIT 200");return q.rows.map(decryptWorkspace).map(p=>({...p,eid:'sw-'+p.eid,provider:'SignWell',historical:true}))})}

 const attachment=require('./signnow-attachment')({tx,setUser,encryptWorkspace,decryptWorkspace,fetchPdf:async id=>Buffer.from(await (await api('/document/'+encodeURIComponent(id)+'/download')).arrayBuffer())});
 async function list(u){return tx(async c=>{await setUser(c,u.id);const q=await c.query("SELECT client_record_id,nonce,auth_tag,ciphertext FROM workspace_records WHERE record_type='user_setting' AND client_record_id LIKE 'signnow_packet_%' ORDER BY updated_at DESC LIMIT 200");return q.rows.map(decryptWorkspace)})}
 async function save(u,p){return tx(async c=>{await setUser(c,u.id);const e=encryptWorkspace(p);await c.query("INSERT INTO workspace_records(user_id,record_type,client_record_id,schema_version,encryption_key_version,nonce,auth_tag,ciphertext,safe_metadata) VALUES($1,'user_setting',$2,1,1,$3,$4,$5,'{}'::jsonb) ON CONFLICT(user_id,record_type,client_record_id) DO UPDATE SET nonce=EXCLUDED.nonce,auth_tag=EXCLUDED.auth_tag,ciphertext=EXCLUDED.ciphertext,updated_at=now()",[u.id,prefix+p.eid,e.nonce,e.authTag,e.ciphertext])})}
 async function api(path,opt={}){
  const operation=path==='/document'?'upload':path==='/user'?'get_user':path==='/user/folder'?'list_folders':path.startsWith('/folder/')?'list_documents':path.endsWith('/download')?'download':opt.method==='PUT'?'add_fields':'get_document';
  let r;try{r=await fetch('https://api.signnow.com'+path,{...opt,headers:{...opt.headers,Authorization:'Bearer '+String(process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN||'').trim()}})}catch{console.error(JSON.stringify({provider:'SignNow production',operation,status:null,error:'network_failure_or_timeout'}));throw Error('SignNow production network failure.')}
  let docId=null,reason=null;
  if(operation==='upload'&&r.ok){try{const d=await r.clone().json();if(typeof d.id==='string'&&/^[A-Za-z0-9-]{1,128}$/.test(d.id))docId=d.id;else reason='malformed_response'}catch{reason='malformed_response'}}
  let providerError=null; if(!r.ok){try{const data=await r.clone().json();if(data.error==='invalid_token'&&data.code===1537)providerError='invalid_token (1537)'}catch{}}
  if(!r.ok){reason=({400:'bad_request',401:'unauthorized',403:'forbidden',404:'not_found',429:'rate_limited'})[r.status]|| (r.status>=500?'provider_server_error':'provider_error');}
  console.info(JSON.stringify({provider:'SignNow production',operation,status:r.status,error:reason,providerError,documentId:docId}));
  if(!r.ok){const e=Error('SignNow production '+reason+' (HTTP '+r.status+').');e.status=r.status;e.reason=reason;e.providerError=providerError;throw e}return r
 }
 async function j(path,method,body){return (await api(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json()}
 return async function(req,res,url){
 if(!ready()||!workspaceKey())return json(res,503,{error:'Secure cloud storage is not ready.'});
 let u;try{u=await currentSession(req)}catch{return json(res,503,{error:'Account service unavailable.'})}if(!u)return json(res,401,{error:'Sign in to use e-signing.'});
 if(req.method==='POST'&&!originOkay(req))return json(res,403,{error:'Request origin check failed.'});
 if(req.method==='GET'&&url==='/api/esign/mode')return json(res,200,{mode:'production-read-only',provider:'SignNow production',configured:!!process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN});
 try{
 if(req.method==='GET'&&url==='/api/esign/auth-host-diagnostic'){
  if(String(u.email||'').toLowerCase()!=='bnsdealmachine6571@gmail.com')return json(res,403,{error:'Owner only.'});
  const raw=String(process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN||''), token=raw.trim();
  if(!token)return json(res,503,{error:'Sandbox token is not configured.'});
  async function probe(host){try{const response=await fetch(host+'/user',{headers:{Authorization:'Bearer '+token}});let code=null;if(!response.ok){try{const body=await response.json();if(Number.isSafeInteger(body.code)&&body.code>=0)code=body.code}catch{}}return {status:response.status,providerCode:code}}catch{return {status:null,providerCode:null}}}
  const sandbox=await probe('https://api-eval.signnow.com');const production=await probe('https://api.signnow.com');
  return json(res,200,{trimChangedLength:raw.length!==token.length,sandbox,production});
 }
 if(req.method==='GET'&&url==='/api/esign/sandbox-auth-check'){
  if(String(u.email||'').toLowerCase()!=='bnsdealmachine6571@gmail.com')return json(res,403,{error:'Owner only.'});
  if(!process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN)return json(res,503,{error:'Sandbox token is not configured.'});
  try{const r=await api('/user');return json(res,200,{providerStatus:r.status,authenticated:true})}catch(e){return json(res,502,{providerStatus:e.status||null,providerError:e.providerError||null,category:e.reason||'network_failure'})}
 }
 if(req.method==='GET'&&url==='/api/esign/sandbox-documents'){
  if(String(u.email||'').toLowerCase()!=='bnsdealmachine6571@gmail.com')return json(res,403,{error:'SignNow account inspection is restricted to the owner.'});
  if(!process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN)return json(res,503,{error:'Sandbox token is not configured.'});
  try{const root=await (await api('/user/folder')).json();const folders=(root.folders||[]).filter(f=>f.name==='Documents'&&!f.shared);if(folders.length!==1||!/^[A-Za-z0-9-]+$/.test(folders[0].id||''))throw Error('Unexpected folder response');let documents=[],total=null;for(let offset=0;offset<10000;offset+=100){const v=await (await api('/folder/'+encodeURIComponent(folders[0].id)+'?limit=100&offset='+offset+'&sortby=created&order=desc')).json();if(!Array.isArray(v.documents)||!Number.isInteger(v.total_documents)||v.total_documents<0)throw Error('Unexpected document list');total=v.total_documents;documents.push(...v.documents.map(d=>({id:d.id,name:d.document_name||d.name,originalFilename:d.original_filename,created:d.created})));if(documents.length>=total||v.documents.length===0)break}return json(res,200,{documents,total,complete:total===documents.length});}catch(e){return json(res,502,{error:e.reason?'SignNow production '+e.reason+' (HTTP '+e.status+').':'SignNow document list could not be verified.'})}
 }
 if(req.method==='GET'&&url==='/api/esign/packets')return json(res,200,{packets:[...(await list(u)).map(p=>({...p,provider:'SignNow sandbox'})),...await listLegacy(u)]});
 if(req.method==='GET'&&url.startsWith('/api/esign/property-documents?')){const id=new URL(url,'http://localhost').searchParams.get('dealId')||'';if(!/^[A-Za-z0-9_-]{1,128}$/.test(id))return json(res,400,{error:'Invalid property.'});const [a,b]=await Promise.all([attachment.list(u.id,id),legacy.list(u.id,id)]);return json(res,200,{documents:[...a,...b.map(d=>({...d,packetId:'sw-'+d.packetId}))]})}
 if(req.method==='POST'&&url==='/api/esign/locate'){const b=await readBody(req,8*1024*1024);if(typeof b.pdf!=='string'||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(b.pdf))return json(res,400,{error:'Select a valid PDF.'});const bytes=Buffer.from(b.pdf,'base64');if(bytes.length>5*1024*1024||bytes.subarray(0,5).toString()!=='%PDF-')return json(res,400,{error:'Select a PDF no larger than 5 MB.'});try{return json(res,200,await require('./signature-locator')(bytes))}catch{return json(res,422,{error:'Could not safely detect lines. Enter positions manually.'})}}
 if(req.method==='POST'&&url==='/api/esign/create'){
  return json(res,503,{error:'Sandbox uploads are paused during investigation. Do not retry.'});
  if(String(u.email||'').toLowerCase()!=='bnsdealmachine6571@gmail.com')return json(res,403,{error:'Sandbox uploads are restricted to the owner.'});
  if(!process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN)return json(res,503,{error:'Set SIGNNOW_SANDBOX_ACCESS_TOKEN for SignNow test mode.'});
  const b=await readBody(req,8*1024*1024),dealId=String(b.dealId||'').trim(),name=String(b.name||'').trim().slice(0,150),filename=String(b.filename||'contract.pdf').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,100);
  if(dealId&&(!/^[A-Za-z0-9_-]{1,128}$/.test(dealId)||!await attachment.validDeal(u.id,dealId)))return json(res,400,{error:'Select a saved property.'});
  if(!name||!Array.isArray(b.signers)||(b.signers.length<1||b.signers.length>2)||typeof b.pdf!=='string'||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(b.pdf))return json(res,400,{error:'Provide a PDF, packet name, and one or two signers.'});
  const bytes=Buffer.from(b.pdf,'base64');if(bytes.length>5*1024*1024||bytes.subarray(0,5).toString()!=='%PDF-')return json(res,400,{error:'Select a PDF no larger than 5 MB.'});let pdf;try{pdf=await PDFDocument.load(bytes)}catch{return json(res,400,{error:'PDF is damaged or encrypted.'})}
  const signers=[],fields=[];for(let i=0;i<b.signers.length;i++){const s=b.signers[i],n=String(s.name||'').trim(),email=String(s.email||'').trim(),p=Number(s.page),x=Number(s.x),y=Number(s.y),w=Number(s.width),h=Number(s.height);if(!n||n.length>120||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||!Number.isInteger(p)||p<1||p>pdf.getPageCount()||![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<10||h<10)return json(res,400,{error:'Check signer and signature positions.'});const page=pdf.getPage(p-1);if(page.getRotation().angle%360!==0||x+w>page.getWidth()||y+h>page.getHeight())return json(res,400,{error:'Fields must fit on an unrotated PDF page.'});signers.push({name:n,email});fields.push({type:'signature',required:true,role:'Signer '+(i+1),page_number:p-1,x:Math.round(x*4/3),y:Math.round(y*4/3),width:Math.round(w*4/3),height:Math.round(h*4/3)})}
  const hash=createHash('sha256').update(bytes).digest('hex');
  if(hash==='fd757c76882f059da79bd3106917eda7d99a9206845dbb55a2eaea00b4a8a7db'||filename==='signnow-fictional-test.pdf')return json(res,409,{error:'Previous sandbox upload unresolved. Do not retry.'});
  const marker='signnow_upload_'+hash;
  let claimed;try{claimed=await tx(async c=>{await setUser(c,u.id);await c.query('SELECT pg_advisory_xact_lock(hashtext($1)::bigint)',['signnow-upload:'+u.id+':'+hash]);const prior=await c.query("SELECT client_record_id FROM workspace_records WHERE user_id=$1 AND record_type='user_setting' AND client_record_id=$2 LIMIT 1",[u.id,marker]);if(prior.rowCount)return false;const e=encryptWorkspace({state:'uncertain',createdAt:new Date().toISOString()});await c.query("INSERT INTO workspace_records(user_id,record_type,client_record_id,schema_version,encryption_key_version,nonce,auth_tag,ciphertext,safe_metadata) VALUES($1,'user_setting',$2,1,1,$3,$4,$5,'{}'::jsonb)",[u.id,marker,e.nonce,e.authTag,e.ciphertext]);return true})}catch{return json(res,503,{error:'Upload safety state could not be saved. No upload attempted.'})}if(!claimed)return json(res,409,{error:'This document was already attempted. Reconcile it in the sandbox before retrying.'});
  const form=new FormData();form.append('file',new Blob([bytes],{type:'application/pdf'}),filename);const v=await (await api('/document',{method:'POST',body:form})).json();if(!/^[A-Za-z0-9-]+$/.test(v.id||''))throw Error('SignNow returned no usable document ID; check the sandbox before retrying.');
  const record={eid:v.id,name,filename,dealId,status:'fields_pending',isTest:true,signers,createdAt:new Date().toISOString()};
  try{await save(u,record)}catch{return json(res,500,{error:'Sandbox draft created but not saved. Check SignNow before retrying.',packetEid:v.id})}
  try{await j('/document/'+v.id,'PUT',{fields})}catch{return json(res,502,{error:'Sandbox draft created but fields could not be added. Check SignNow before retrying.',packetEid:v.id})}
  record.status='draft';try{await save(u,record)}catch{return json(res,500,{error:'Fields added but state could not be saved. Check SignNow before retrying.',packetEid:v.id})}
  return json(res,201,{packet:record});
 }
 const m=url.match(/^\/api\/esign\/packets\/([A-Za-z0-9-]+)\/(send|preview|status|download|stored)$/);if(!m)return json(res,404,{error:'Not found.'});if(m[1].startsWith('sw-')){if(req.method!=='GET'||m[2]!=='stored')return json(res,403,{error:'Historical SignWell packets are read-only.'});const old=(await listLegacy(u)).find(x=>x.eid===m[1]);if(!old)return json(res,404,{error:'Packet not found.'});const stored=await legacy.stored(u.id,m[1].slice(3));if(!stored)return json(res,404,{error:'No saved signed PDF.'});return send(res,200,Buffer.from(stored.dataBase64,'base64'),'application/pdf',{'Content-Disposition':'attachment; filename="signed-packet.pdf"'})}const p=(await list(u)).find(x=>x.eid===m[1]);if(!p)return json(res,404,{error:'Packet not found.'});
 if(m[2]==='stored'&&req.method==='GET'){const r=await attachment.stored(u.id,p.eid);if(!r)return json(res,404,{error:'No saved PDF.'});return send(res,200,Buffer.from(r.dataBase64,'base64'),'application/pdf',{'Content-Disposition':'attachment; filename="signed-packet.pdf"'})}
 if(!process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN)return json(res,503,{error:'Set SIGNNOW_SANDBOX_ACCESS_TOKEN for SignNow test mode.'});
 if(m[2]==='preview'&&req.method==='GET'){if(p.signers.length!==1||p.signers[0].email.toLowerCase()!=='1wb1965197116@gmail.com')return json(res,403,{error:'Only the authorized single-recipient test invitation can be reviewed.'});if(p.status!=='draft')return json(res,409,{error:'Only a ready draft can be reviewed.'});return json(res,200,{provider:'SignNow production',documentId:p.eid,documentName:p.name,from:'1wb1965197116@gmail.com',recipients:p.signers.map((s,i)=>({name:s.name,email:s.email,role:'Signer '+(i+1),order:i+1})),subject:'SignNow default; exact wording unavailable',message:'SignNow default; exact wording unavailable',sendingEnabled:false})}
 if(m[2]==='send'&&req.method==='POST'){return json(res,503,{error:'Sending is disabled until sandbox placement and signing workflow are verified.'})}
 if((m[2]==='status'||m[2]==='download')&&req.method==='GET'){
 return json(res,503,{error:'Sandbox packet status and download are unavailable while production read-only checks are underway.'});
 if(p.status==='fields_pending')return json(res,409,{error:'Field placement not confirmed. Check the SignNow sandbox before retrying.'});
 const v=await (await api('/document/'+p.eid)).json();const inv=v.field_invites;
 if(p.status!=='draft'){if(!Array.isArray(inv)||inv.length!==p.signers.length||!p.signers.every((signer,i)=>inv.filter(x=>x.role==='Signer '+(i+1)&&String(x.email||'').toLowerCase()===signer.email.toLowerCase()).length===1))throw Error('Cannot verify all signer statuses.');p.status=inv.every(x=>x.status==='fulfilled')?'completed':'pending';p.documentGroupStatus=p.status;await save(u,p)}
 if(p.status==='completed'){try{p.attachment=await attachment.attach(u.id,p)}catch{p.attachment={state:'failed',message:'Saving signed PDF failed; refresh status to retry.'}}await save(u,p)}
 if(m[2]==='status')return json(res,200,{packet:p});if(p.status!=='completed')return json(res,409,{error:'Signed packet is not complete.'});const stored=await attachment.stored(u.id,p.eid);const bytes=stored?Buffer.from(stored.dataBase64,'base64'):Buffer.from(await (await api('/document/'+p.eid+'/download')).arrayBuffer());if(bytes.subarray(0,5).toString()!=='%PDF-')throw Error('Invalid signed PDF.');return send(res,200,bytes,'application/pdf',{'Content-Disposition':'attachment; filename="signed-packet.pdf"'})}
 return json(res,405,{error:'Method not allowed.'});
 }catch{return json(res,502,{error:'SignNow operation failed. Check the account before retrying.'})}
 }
};
