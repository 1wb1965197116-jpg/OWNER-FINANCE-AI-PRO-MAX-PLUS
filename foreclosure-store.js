'use strict';
module.exports=({tx,setUser,authMode,encryptWorkspace,decryptWorkspace,user})=>{
 const id='foreclosure_finder_budget_v1';
 async function locked(fn){return tx(async c=>{
  await c.query("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)",['foreclosure-budget:shared-owner']);
  await authMode(c);const users=await c.query("SELECT id,email FROM app_users WHERE lower(email)=ANY($1::text[])",[['1wbillingsley@gmail.com','bns20224ever@gmail.com']]);
  const canonical=users.rows.find(x=>x.email.toLowerCase()==='bns20224ever@gmail.com');if(!canonical)throw Error('Owner quota account not found');
  const previous=users.rows.find(x=>x.email.toLowerCase()==='1wbillingsley@gmail.com');
  const ids=[canonical.id,...(previous&&previous.id!==canonical.id?[previous.id]:[])].sort();for(const uid of ids)await c.query("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)",['foreclosure-budget:'+uid]);
  async function read(uid){await setUser(c,uid);const q=await c.query("SELECT nonce,auth_tag,ciphertext FROM workspace_records WHERE user_id=$1 AND record_type='user_setting' AND client_record_id=$2 LIMIT 1",[uid,id]);return q.rowCount?decryptWorkspace(q.rows[0]):null}
  let state=await read(canonical.id)||{calls:[],cache:{},pending:{},blockedUntil:0};
  if(previous&&previous.id!==canonical.id){const old=await read(previous.id);if(old){state.calls=[...(state.calls||[]),...(old.calls||[])];state.cache={...(old.cache||{}),...(state.cache||{})};state.pending={...(old.pending||{}),...(state.pending||{})};state.blockedUntil=Math.max(state.blockedUntil||0,old.blockedUntil||0);await c.query("DELETE FROM workspace_records WHERE user_id=$1 AND record_type='user_setting' AND client_record_id=$2",[previous.id,id])}}
  await setUser(c,canonical.id);const result=fn(state);const e=encryptWorkspace(state);await c.query("INSERT INTO workspace_records(user_id,record_type,client_record_id,schema_version,encryption_key_version,nonce,auth_tag,ciphertext,safe_metadata) VALUES($1,'user_setting',$2,1,1,$3,$4,$5,'{}'::jsonb) ON CONFLICT(user_id,record_type,client_record_id) DO UPDATE SET nonce=EXCLUDED.nonce,auth_tag=EXCLUDED.auth_tag,ciphertext=EXCLUDED.ciphertext,updated_at=now()",[canonical.id,id,e.nonce,e.authTag,e.ciphertext]);return result})}

 return {reserve:(key,now,window,ttl)=>locked(s=>{s.calls=s.calls.filter(x=>x>now-window);for(const k of Object.keys(s.cache))if(s.cache[k].at<=now-ttl)delete s.cache[k];for(const k of Object.keys(s.pending))if(s.pending[k]<=now-120000)delete s.pending[k];const used=s.calls.length;if(s.cache[key])return {cached:s.cache[key].data,used};if(s.pending[key])return {blocked:true,reason:'This search is already in progress.',used};if(s.blockedUntil>now)return {blocked:true,reason:'Provider quota or rate limit reached; requests paused.',used};if(used>=200)return {blocked:true,reason:'App request limit reached: 200 attempts in the past 31 days.',used};s.calls.push(now);s.pending[key]=now;return {used:used+1}}),save:(key,data,now)=>locked(s=>{s.cache[key]={at:now,data}}),block:until=>locked(s=>{s.blockedUntil=until}),release:key=>locked(s=>{delete s.pending[key]})}
};
