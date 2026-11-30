'use strict';
const {isDeepStrictEqual}=require('node:util');
const BUYER_KEY='ofpmplus_cash_buyer_profiles_v1';
function mergeBuyers(existing,incoming){
 if(!Array.isArray(existing)||!Array.isArray(incoming))throw new Error('Buyer collection must be an array.');
 const validate=b=>b&&typeof b==='object'&&!Array.isArray(b)&&typeof b.id==='string'&&b.id.length>0&&b.id.length<=180;
 if(!existing.every(validate)||!incoming.every(validate))throw new Error('Buyer records must have valid IDs.');
 const seen=new Map();for(const b of existing){if(seen.has(b.id))throw new Error('Existing buyer IDs are duplicated.');seen.set(b.id,b)}
 const out=existing.slice();
 for(const b of incoming){if(seen.has(b.id)){if(!isDeepStrictEqual(seen.get(b.id),b))throw new Error('Buyer ID conflict: restore or reconcile this buyer before uploading.');continue}const phone=String(b.phone||'').replace(/\D/g,'');const name=String(b.name||'').trim().toLowerCase();const company=String(b.company||'').trim().toLowerCase();if(out.some(x=>(phone&&String(x.phone||'').replace(/\D/g,'')===phone)||(name&&company&&String(x.name||'').trim().toLowerCase()===name&&String(x.company||'').trim().toLowerCase()===company)))throw new Error('Possible duplicate buyer: reconcile before uploading.');out.push(b);seen.set(b.id,b)}
 return out;
}
async function saveMerged(c,userId,incoming,encrypt,decrypt){
 await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['buyer-collection:'+userId]);
 const q=await c.query("SELECT nonce,auth_tag,ciphertext FROM workspace_records WHERE user_id=$1 AND record_type='user_setting' AND client_record_id=$2 FOR UPDATE",[userId,BUYER_KEY]);
 const old=q.rowCount?decrypt(q.rows[0]):[];const merged=mergeBuyers(old,incoming);const enc=encrypt(merged);
 await c.query("INSERT INTO workspace_records(user_id,record_type,client_record_id,schema_version,encryption_key_version,nonce,auth_tag,ciphertext,safe_metadata) VALUES($1,'user_setting',$2,1,1,$3,$4,$5,'{}'::jsonb) ON CONFLICT(user_id,record_type,client_record_id) DO UPDATE SET nonce=EXCLUDED.nonce,auth_tag=EXCLUDED.auth_tag,ciphertext=EXCLUDED.ciphertext,updated_at=now()",[userId,BUYER_KEY,enc.nonce,enc.authTag,enc.ciphertext]);
 await c.query("INSERT INTO audit_events(user_id,event_type,record_type,record_id) VALUES($1,'record_updated','user_setting',$2)",[userId,BUYER_KEY]);return merged;
}
module.exports={BUYER_KEY,mergeBuyers,saveMerged};
