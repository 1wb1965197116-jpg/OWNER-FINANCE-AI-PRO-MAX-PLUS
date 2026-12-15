'use strict';
const crypto=require('node:crypto');
const rules=require('./outreach');
const owner=require('./owner-send');
const selfTest=require('./self-test-sms');
module.exports=({json,readBody,originOkay,currentSession,tx,setUser,encryptWorkspace,decryptWorkspace,ready})=>async(req,res,url)=>{
 if(!ready())return json(res,503,{error:'Secure account and encrypted storage are required.'});
 let user;try{user=await currentSession(req)}catch{return json(res,503,{error:'Account service unavailable.'})}if(!user)return json(res,401,{error:'Sign in first.'});
 if(req.method!=='GET'&&!originOkay(req))return json(res,403,{error:'Request origin check failed.'});
 const id='seller-outreach-v1';
 async function read(c,lock=false){const q=await c.query("SELECT nonce,auth_tag,ciphertext FROM workspace_records WHERE user_id=$1 AND record_type='user_setting' AND client_record_id=$2"+(lock?' FOR UPDATE':''),[user.id,id]);return q.rowCount?decryptWorkspace(q.rows[0]):{contacts:{},dnc:[],history:[]}}
 async function save(c,data){const e=encryptWorkspace(data);await c.query("INSERT INTO workspace_records(user_id,record_type,client_record_id,schema_version,encryption_key_version,nonce,auth_tag,ciphertext,safe_metadata) VALUES($1,'user_setting',$2,1,1,$3,$4,$5,'{}'::jsonb) ON CONFLICT(user_id,record_type,client_record_id) DO UPDATE SET nonce=EXCLUDED.nonce,auth_tag=EXCLUDED.auth_tag,ciphertext=EXCLUDED.ciphertext,updated_at=now()",[user.id,id,e.nonce,e.authTag,e.ciphertext])}
 async function locked(c){await setUser(c,user.id);await c.query('SELECT pg_advisory_xact_lock(hashtext($1)::bigint)',['outreach:'+user.id]);return read(c,true)}
 if(req.method==='GET'&&url==='/api/outreach/status')return json(res,200,{connected:rules.configured(),sms:rules.configured()?'connected':'not connected',voice:rules.configured()?'connected':'not connected'});
 if(req.method==='GET'&&url==='/api/outreach/data'){try{const data=await tx(async c=>{await setUser(c,user.id);return read(c)});return json(res,200,data)}catch{return json(res,503,{error:'Outreach records unavailable.'})}}
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed.'});
 let body;try{body=await readBody(req,10000)}catch{return json(res,400,{error:'Invalid request.'})}
 if((url==='/api/outreach/send'||url==='/api/outreach/test-sms')&&!owner.authorized(user))return json(res,403,{error:owner.refusal});
 if(url==='/api/outreach/test-sms')return selfTest({body,json,res,user,tx,locked,save,rules});
 if(url==='/api/outreach/contact'){
  if(typeof body.id!=='string'||body.id.length>200||!rules.number(body.phone)||typeof body.optOut!=='boolean'||typeof body.smsConsent!=='boolean'||typeof body.voiceConsent!=='boolean'||typeof body.timeZone!=='string'||body.timeZone.length>100)return json(res,400,{error:'Valid contact details required.'});
  try{await tx(async c=>{const state=await locked(c);const phone=rules.number(body.phone);const prev=state.contacts[body.id];if(prev?.optOut&&body.optOut===false)throw Error('Opt-out cannot be cleared here.');state.contacts[body.id]={phone,optOut:body.optOut,smsConsent:body.smsConsent,voiceConsent:body.voiceConsent,timeZone:body.timeZone};if(body.optOut&&!state.dnc.includes(phone))state.dnc.push(phone);await save(c,state)});return json(res,200,{ok:true})}catch(e){return json(res,409,{error:e.message||'Could not save.'})}
 }
 if(url==='/api/outreach/dnc'){const phone=rules.number(body.phone);if(!phone)return json(res,400,{error:'Enter a valid US number.'});try{await tx(async c=>{const state=await locked(c);if(!state.dnc.includes(phone))state.dnc.push(phone);await save(c,state)});return json(res,200,{ok:true})}catch{return json(res,503,{error:'Could not save do-not-call number.'})}}
 if(url==='/api/outreach/send'){
  if(!rules.configured())return json(res,503,{error:'Texting and calling are not connected.'});
  if(typeof body.id!=='string'||!['sms','voice'].includes(body.channel))return json(res,400,{error:'Invalid request.'});
  const attempt=crypto.randomUUID();let row;
  try{row=await tx(async c=>{const state=await locked(c);const contact=state.contacts[body.id];const crm=await c.query("SELECT nonce,auth_tag,ciphertext FROM workspace_records WHERE user_id=$1 AND record_type='user_setting' AND client_record_id=$2",[user.id,'ofpmplus_seller_crm_v1']);const leads=crm.rowCount?decryptWorkspace(crm.rows[0]):[];const matches=Array.isArray(leads)?leads.filter(x=>String(x.id)===body.id):[];if(matches.length!==1||matches[0].researchOnly||rules.number(matches[0].phone)!==contact?.phone)throw Error('A matching synced seller and phone are required.');const to=rules.check({contact:{...contact,consent:body.channel==='sms'?contact.smsConsent:contact.voiceConsent},dnc:state.dnc,channel:body.channel,content:body.content});const item={id:attempt,leadId:body.id,to,channel:body.channel,content:body.content,at:new Date().toISOString(),status:'attempted, outcome unknown'};state.history.unshift(item);await save(c,state);return item})}catch(e){return json(res,409,{error:e.message||'Cannot safely send.'})}
  // Recheck suppression while holding the per-user lock for the single provider request.
  let result;try{result=await tx(async c=>{const state=await locked(c);const contact=state.contacts[body.id];const item=state.history.find(x=>x.id===attempt);if(!item)throw Error('Missing attempt.');rules.check({contact:{...contact,consent:body.channel==='sms'?contact?.smsConsent:contact?.voiceConsent},dnc:state.dnc,channel:body.channel,content:body.content});if(contact.phone!==row.to)throw Error('Contact number changed.');let sent;try{sent=await rules.twilio().send(row)}catch{sent=null}item.status=sent?'provider accepted: '+sent.status:'outcome unknown, do not retry without checking provider';if(sent)item.providerId=sent.id;await save(c,state);return sent})}catch{return json(res,503,{error:'Blocked or outcome could not be saved. Check history and provider before retrying.',attempt})}

  return json(res,result?200:502,{ok:!!result,attempt,status:result?'provider accepted: '+result.status:'outcome unknown, check provider before retrying'});
 }
 return json(res,404,{error:'Not found.'});
};
