'use strict';
const {PDFDocument}=require('pdf-lib');
module.exports=function make({json,send,readBody,originOkay,currentSession,tx,setUser,workspaceKey,encryptWorkspace,decryptWorkspace,ready}) {
 const prefix='signnow_packet_';
 const attachment=require('./signnow-attachment')({tx,setUser,encryptWorkspace,decryptWorkspace,fetchPdf:async id=>Buffer.from(await (await api('/document/'+encodeURIComponent(id)+'/download')).arrayBuffer())});
 async function list(u){return tx(async c=>{await setUser(c,u.id);const q=await c.query("SELECT client_record_id,nonce,auth_tag,ciphertext FROM workspace_records WHERE record_type='user_setting' AND client_record_id LIKE 'signnow_packet_%' ORDER BY updated_at DESC LIMIT 200");return q.rows.map(decryptWorkspace)})}
 async function save(u,p){return tx(async c=>{await setUser(c,u.id);const e=encryptWorkspace(p);await c.query("INSERT INTO workspace_records(user_id,record_type,client_record_id,schema_version,encryption_key_version,nonce,auth_tag,ciphertext,safe_metadata) VALUES($1,'user_setting',$2,1,1,$3,$4,$5,'{}'::jsonb) ON CONFLICT(user_id,record_type,client_record_id) DO UPDATE SET nonce=EXCLUDED.nonce,auth_tag=EXCLUDED.auth_tag,ciphertext=EXCLUDED.ciphertext,updated_at=now()",[u.id,prefix+p.eid,e.nonce,e.authTag,e.ciphertext])})}
 async function api(path,opt={}){let r;try{r=await fetch('https://api-eval.signnow.com'+path,{...opt,headers:{...opt.headers,Authorization:'Bearer '+process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN}})}catch{throw Error('SignNow sandbox request failed. Check SignNow before retrying.')};if(!r.ok)throw Error('SignNow sandbox HTTP '+r.status+'. Check SignNow before retrying.');return r}
 async function j(path,method,body){return (await api(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json()}
 return async function(req,res,url){
 if(!ready()||!workspaceKey())return json(res,503,{error:'Secure cloud storage is not ready.'});
 let u;try{u=await currentSession(req)}catch{return json(res,503,{error:'Account service unavailable.'})}if(!u)return json(res,401,{error:'Sign in to use e-signing.'});
 if(req.method==='POST'&&!originOkay(req))return json(res,403,{error:'Request origin check failed.'});
 if(req.method==='GET'&&url==='/api/esign/mode')return json(res,200,{mode:'test',provider:'SignNow sandbox',configured:!!process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN});
 try{
 if(req.method==='GET'&&url==='/api/esign/packets')return json(res,200,{packets:await list(u)});
 if(req.method==='GET'&&url.startsWith('/api/esign/property-documents?')){const id=new URL(url,'http://localhost').searchParams.get('dealId')||'';if(!/^[A-Za-z0-9_-]{1,128}$/.test(id))return json(res,400,{error:'Invalid property.'});return json(res,200,{documents:await attachment.list(u.id,id)})}
 if(req.method==='POST'&&url==='/api/esign/locate'){const b=await readBody(req,8*1024*1024);if(typeof b.pdf!=='string'||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(b.pdf))return json(res,400,{error:'Select a valid PDF.'});const bytes=Buffer.from(b.pdf,'base64');if(bytes.length>5*1024*1024||bytes.subarray(0,5).toString()!=='%PDF-')return json(res,400,{error:'Select a PDF no larger than 5 MB.'});try{return json(res,200,await require('./signature-locator')(bytes))}catch{return json(res,422,{error:'Could not safely detect lines. Enter positions manually.'})}}
 if(req.method==='POST'&&url==='/api/esign/create'){
  if(!process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN)return json(res,503,{error:'Set SIGNNOW_SANDBOX_ACCESS_TOKEN for SignNow test mode.'});
  const b=await readBody(req,8*1024*1024),dealId=String(b.dealId||'').trim(),name=String(b.name||'').trim().slice(0,150),filename=String(b.filename||'contract.pdf').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,100);
  if(dealId&&(!/^[A-Za-z0-9_-]{1,128}$/.test(dealId)||!await attachment.validDeal(u.id,dealId)))return json(res,400,{error:'Select a saved property.'});
  if(!name||!Array.isArray(b.signers)||b.signers.length!==2||typeof b.pdf!=='string'||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(b.pdf))return json(res,400,{error:'Provide a PDF, packet name, and two signers.'});
  const bytes=Buffer.from(b.pdf,'base64');if(bytes.length>5*1024*1024||bytes.subarray(0,5).toString()!=='%PDF-')return json(res,400,{error:'Select a PDF no larger than 5 MB.'});let pdf;try{pdf=await PDFDocument.load(bytes)}catch{return json(res,400,{error:'PDF is damaged or encrypted.'})}
  const signers=[],fields=[];for(let i=0;i<2;i++){const s=b.signers[i],n=String(s.name||'').trim(),email=String(s.email||'').trim(),p=Number(s.page),x=Number(s.x),y=Number(s.y),w=Number(s.width),h=Number(s.height);if(!n||n.length>120||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||!Number.isInteger(p)||p<1||p>pdf.getPageCount()||![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<10||h<10)return json(res,400,{error:'Check signer and signature positions.'});const page=pdf.getPage(p-1);if(page.getRotation().angle%360!==0||x+w>page.getWidth()||y+h>page.getHeight())return json(res,400,{error:'Fields must fit on an unrotated PDF page.'});signers.push({name:n,email});fields.push({type:'signature',required:true,role:'Signer '+(i+1),page_number:p-1,x:Math.round(x*4/3),y:Math.round(y*4/3),width:Math.round(w*4/3),height:Math.round(h*4/3)})}
  const form=new FormData();form.append('file',new Blob([bytes],{type:'application/pdf'}),filename);const v=await (await api('/document',{method:'POST',body:form})).json();if(!/^[A-Za-z0-9-]+$/.test(v.id||''))throw Error('SignNow returned no usable document ID; check the sandbox before retrying.');
  const record={eid:v.id,name,filename,dealId,status:'draft',isTest:true,signers,createdAt:new Date().toISOString()};
  try{await save(u,record)}catch{return json(res,500,{error:'Sandbox draft created but not saved. Check SignNow before retrying.',packetEid:v.id})}
  try{await j('/document/'+v.id,'PUT',{fields})}catch{return json(res,502,{error:'Sandbox draft created but fields could not be added. Check SignNow before retrying.',packetEid:v.id})}
  return json(res,201,{packet:record});
 }
 const m=url.match(/^\/api\/esign\/packets\/([A-Za-z0-9-]+)\/(send|status|download|stored)$/);if(!m)return json(res,404,{error:'Not found.'});const p=(await list(u)).find(x=>x.eid===m[1]);if(!p)return json(res,404,{error:'Packet not found.'});
 if(m[2]==='stored'&&req.method==='GET'){const r=await attachment.stored(u.id,p.eid);if(!r)return json(res,404,{error:'No saved PDF.'});return send(res,200,Buffer.from(r.dataBase64,'base64'),'application/pdf',{'Content-Disposition':'attachment; filename="signed-packet.pdf"'})}
 if(!process.env.SIGNNOW_SANDBOX_ACCESS_TOKEN)return json(res,503,{error:'Set SIGNNOW_SANDBOX_ACCESS_TOKEN for SignNow test mode.'});
 if(m[2]==='send'&&req.method==='POST'){return json(res,503,{error:'Sending is disabled until sandbox placement and signing workflow are verified.'})}
 if((m[2]==='status'||m[2]==='download')&&req.method==='GET'){
 const v=await (await api('/document/'+p.eid)).json();const inv=v.field_invites;
 if(p.status!=='draft'){if(!Array.isArray(inv)||inv.length!==p.signers.length)throw Error('Cannot verify all signer statuses.');p.status=inv.every(x=>x.status==='fulfilled')?'completed':'pending';p.documentGroupStatus=p.status;await save(u,p)}
 if(p.status==='completed'){try{p.attachment=await attachment.attach(u.id,p)}catch{p.attachment={state:'failed',message:'Saving signed PDF failed; refresh status to retry.'}}await save(u,p)}
 if(m[2]==='status')return json(res,200,{packet:p});if(p.status!=='completed')return json(res,409,{error:'Signed packet is not complete.'});const stored=await attachment.stored(u.id,p.eid);const bytes=stored?Buffer.from(stored.dataBase64,'base64'):Buffer.from(await (await api('/document/'+p.eid+'/download')).arrayBuffer());if(bytes.subarray(0,5).toString()!=='%PDF-')throw Error('Invalid signed PDF.');return send(res,200,bytes,'application/pdf',{'Content-Disposition':'attachment; filename="signed-packet.pdf"'})}
 return json(res,405,{error:'Method not allowed.'});
 }catch(e){return json(res,502,{error:String(e.message||'Signing operation failed').slice(0,500)})}
 }
};
