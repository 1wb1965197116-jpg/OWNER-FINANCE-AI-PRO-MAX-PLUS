'use strict';
const Anvil = require('@anvilco/anvil');
const {PDFDocument} = require('pdf-lib');
module.exports = function makeSigning({json,send,readBody,originOkay,currentSession,tx,setUser,workspaceKey,encryptWorkspace,decryptWorkspace,ready}) {
 const prefix='anvil_packet_';
 async function list(user){return tx(async c=>{await setUser(c,user.id);const q=await c.query("SELECT client_record_id,nonce,auth_tag,ciphertext FROM workspace_records WHERE record_type='user_setting' AND client_record_id LIKE 'anvil_packet_%' ORDER BY updated_at DESC LIMIT 200");return q.rows.map(x=>decryptWorkspace(x))})}
 async function save(user,p){return tx(async c=>{await setUser(c,user.id);const e=encryptWorkspace(p);await c.query("INSERT INTO workspace_records(user_id,record_type,client_record_id,schema_version,encryption_key_version,nonce,auth_tag,ciphertext,safe_metadata) VALUES($1,'user_setting',$2,1,1,$3,$4,$5,'{}'::jsonb) ON CONFLICT(user_id,record_type,client_record_id) DO UPDATE SET nonce=EXCLUDED.nonce,auth_tag=EXCLUDED.auth_tag,ciphertext=EXCLUDED.ciphertext,updated_at=now()",[user.id,prefix+p.eid,e.nonce,e.authTag,e.ciphertext])})}
 async function get(user,id){return (await list(user)).find(x=>x.eid===id)}
 function client(){return new Anvil({apiKey:process.env.ANVIL_API_KEY,maxRetries:0,timeout:30000})}
 function safeMessage(value){return String(value).split(process.env.ANVIL_API_KEY||'\0').join('[REDACTED]').replace(/(authorization|api[_ -]?key|token|password)\s*[:=]\s*(?:bearer\s+)?[^\s,;]+/gi,'$1=[REDACTED]').replace(/bearer\s+[^\s,;]+/gi,'Bearer [REDACTED]').replace(/[\r\n]+/g,' ').slice(0,1000)}
 function providerError(result,fallback){const errors=result?.errors||result?.data?.errors;const entries=Array.isArray(errors)?errors:[errors];const messages=entries.filter(Boolean).map(e=>typeof e==='string'?e:e.message).filter(Boolean).map(safeMessage);const status=result?.statusCode;const reason=messages.join('; ')||(status?`HTTP ${status}`:fallback);const error=new Error(reason);error.isAnvilProviderError=true;return error}
 async function providerCall(fn,fallback){let r;try{r=await fn()}catch(e){throw providerError({errors:e.errors||[{message:e.message}],statusCode:e.statusCode},fallback)}if(r?.errors||r?.data?.errors||r?.statusCode>=400)throw providerError(r,fallback);return r}
 async function query(a,query,variables,key){const r=await providerCall(()=>a.requestGraphQL({query,variables}),'Anvil returned no result');if(!r.data?.data?.[key])throw providerError(r,'Anvil returned no result');return r.data.data[key]}
 return async function(req,res,url){
  if(!ready()||!workspaceKey())return json(res,503,{error:'Secure cloud storage is not ready.'});
  let user;try{user=await currentSession(req)}catch{return json(res,503,{error:'Account service unavailable.'})}
  if(!user)return json(res,401,{error:'Sign in to use e-signing.'});
  if(!process.env.ANVIL_API_KEY)return json(res,503,{error:'Anvil is not configured.'});
  if(req.method==='POST'&&!originOkay(req))return json(res,403,{error:'Request origin check failed.'});
  try{
   if(req.method==='GET'&&url==='/api/esign/packets')return json(res,200,{packets:await list(user)});
   if(req.method==='POST'&&url==='/api/esign/locate'){
    const b=await readBody(req,8*1024*1024);if(typeof b.pdf!=='string'||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(b.pdf))return json(res,400,{error:'Select a valid PDF.'});
    const bytes=Buffer.from(b.pdf,'base64');if(bytes.length>5*1024*1024||bytes.subarray(0,5).toString()!=='%PDF-')return json(res,400,{error:'PDF must be no larger than 5 MB.'});
    try{return json(res,200,await require('./signature-locator')(bytes))}catch{return json(res,422,{error:'Could not safely detect signature lines. Enter positions manually.'})}
   }
   if(req.method==='POST'&&url==='/api/esign/create'){
    const b=await readBody(req,8*1024*1024);const name=String(b.name||'').trim().slice(0,150),filename=String(b.filename||'contract.pdf').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,100);const signers=b.signers;
    if(!name||!Array.isArray(signers)||signers.length<1||signers.length>8||typeof b.pdf!=='string'||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(b.pdf))return json(res,400,{error:'Provide a PDF, a packet name, and one to eight signers.'});
    const bytes=Buffer.from(b.pdf,'base64');if(bytes.length>5*1024*1024||bytes.subarray(0,5).toString()!=='%PDF-')return json(res,400,{error:'PDF must be valid and no larger than 5 MB.'});
    let pdf;try{pdf=await PDFDocument.load(bytes)}catch{return json(res,400,{error:'Cannot read this PDF. It must not be encrypted or damaged.'})}
    const fields=[],people=[];
    for(let i=0;i<signers.length;i++){const s=signers[i],n=String(s.name||'').trim(),email=String(s.email||'').trim(),p=Number(s.page),x=Number(s.x),y=Number(s.y),w=Number(s.width),h=Number(s.height);if(!n||n.length>120||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||!Number.isInteger(p)||p<1||p>pdf.getPageCount()||![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<10||h<10)return json(res,400,{error:'Check each signer and signature field position.'});const page=pdf.getPage(p-1);if(page.getRotation().angle%360!==0||x+w>page.getWidth()||y+h>page.getHeight())return json(res,400,{error:'Signature field must fit on an unrotated PDF page.'});const id='signature'+i;fields.push({id,type:'signature',pageNum:p-1,rect:{x,y,width:w,height:h}});people.push({id:'signer'+i,name:n,email,signerType:'email',fields:[{fileId:'contract',fieldId:id}]})}
    const isTest=process.env.ANVIL_TEST_MODE==='true';
    const response=await providerCall(()=>client().createEtchPacket({variables:{name,isDraft:true,isTest,files:[{id:'contract',file:Anvil.prepareGraphQLFile(bytes,{filename,mimetype:'application/pdf'}),fields}],signers:people},responseQuery:'{ eid name status }'}),'Anvil did not create the packet');
    const packet=response.data?.data?.createEtchPacket;if(!packet?.eid)throw providerError(response,'Anvil did not create the packet');
    const record={eid:packet.eid,name,filename,status:packet.status||'draft',isTest,signers:people.map(({name,email})=>({name,email})),createdAt:new Date().toISOString()};
    try{await save(user,record)}catch{return json(res,500,{error:'Draft created in Anvil but could not be saved in the app. Find it in your Anvil dashboard before retrying.',packetEid:packet.eid})}
    return json(res,201,{packet:record});
   }
   const m=url.match(/^\/api\/esign\/packets\/([A-Za-z0-9]+)\/(send|status|download)$/);if(!m)return json(res,404,{error:'Not found.'});
   const p=await get(user,m[1]);if(!p)return json(res,404,{error:'Packet not found.'});const a=client();
   if(m[2]==='send'&&req.method==='POST'){if(p.status!=='draft')return json(res,409,{error:'Only a draft can be sent here. Check status before retrying.'});const b=await readBody(req);if(b.confirm!==true)return json(res,400,{error:'Explicit confirmation is required.'});const v=await query(a,'mutation Send($eid:String!){sendEtchPacket(eid:$eid){eid status documentGroup{eid status}}}',{eid:p.eid},'sendEtchPacket');p.status=v.status;p.documentGroupEid=v.documentGroup?.eid||null;await save(user,p);return json(res,200,{packet:p})}
   if((m[2]==='status'||m[2]==='download')&&req.method==='GET'){const v=await query(a,'query Packet($eid:String!){etchPacket(eid:$eid){eid status documentGroup{eid status}}}',{eid:p.eid},'etchPacket');p.status=v.status;p.documentGroupEid=v.documentGroup?.eid||null;p.documentGroupStatus=v.documentGroup?.status||null;await save(user,p);if(m[2]==='status')return json(res,200,{packet:p});if(p.documentGroupStatus!=='completed'||!p.documentGroupEid)return json(res,409,{error:'The complete signed packet is not ready yet.'});const d=await providerCall(()=>a.downloadDocuments(p.documentGroupEid,{dataType:'buffer'}),'Anvil download failed');if(!d.data)throw providerError(d,'Anvil download failed');return send(res,200,d.data,'application/zip',{'Content-Disposition':'attachment; filename="signed-packet.zip"'})}
   return json(res,405,{error:'Method not allowed.'});
  }catch(e){if(e.isAnvilProviderError){console.error('Anvil provider error:',e.message);return json(res,502,{error:'Anvil error: '+e.message+'. Check the packet in Anvil before retrying to avoid duplicates.'})}console.error('E-sign operation failed (non-provider error)');return json(res,502,{error:'Anvil operation could not be completed. Check the packet in Anvil before retrying to avoid duplicates.'})}
 }
};
