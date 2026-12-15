'use strict';
function configured(e=process.env){return e.OUTREACH_ENABLED==='true' && /^AC[0-9a-f]{32}$/i.test(e.TWILIO_ACCOUNT_SID||'') && !!e.TWILIO_AUTH_TOKEN && /^\+[1-9]\d{7,14}$/.test(e.TWILIO_FROM_NUMBER||'')}
function missingSettings(e=process.env){const r=[];if(e.OUTREACH_ENABLED!=='true')r.push('OUTREACH_ENABLED');if(!/^AC[0-9a-f]{32}$/i.test(e.TWILIO_ACCOUNT_SID||''))r.push('TWILIO_ACCOUNT_SID');if(!e.TWILIO_AUTH_TOKEN)r.push('TWILIO_AUTH_TOKEN');if(!/^\+[1-9]\d{7,14}$/.test(e.TWILIO_FROM_NUMBER||''))r.push('TWILIO_FROM_NUMBER');return r}
function number(v){const s=String(v||'').replace(/[\s().-]/g,'');if(/^\+1\d{10}$/.test(s))return s;if(/^1\d{10}$/.test(s))return '+'+s;if(/^\d{10}$/.test(s))return '+1'+s;return null}
function check({env=process.env,contact,dnc=[],channel,content,now=new Date()}){
 if(!configured(env))throw Error('Texting and calling are not connected.');
 if(!['sms','voice'].includes(channel))throw Error('Invalid channel.');
 const to=number(contact?.phone);if(!to)throw Error('A valid US phone number is required.');
 if(contact.optOut!==false)throw Error('Contact opted out or status unknown.');
 if(dnc.includes(to))throw Error('Number is on the do-not-call list.');
 if(contact.consent!==true)throw Error('Documented channel consent must be confirmed.');
 if(!contact.timeZone || !/^America\//.test(contact.timeZone))throw Error('A verified recipient time zone is required.');
 let hour;try{hour=Number(new Intl.DateTimeFormat('en-US',{timeZone:contact.timeZone,hour:'2-digit',hourCycle:'h23'}).format(now))}catch{throw Error('Invalid time zone.')}
 if(!Number.isInteger(hour)||hour<8||hour>=20)throw Error('Outside the 8 AM to 8 PM recipient local time window.');
 if(typeof content!=='string'||!content.trim()||content.length>1000)throw Error('Enter a message of at most 1000 characters.');
 return to;
}
function xml(s){return s.replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]))}
function twilio(env=process.env,transport=fetch){return {async send({channel,to,content}){if(!configured(env))throw Error('Texting and calling are not connected.');const p=new URLSearchParams({From:env.TWILIO_FROM_NUMBER,To:to});if(channel==='sms')p.set('Body',content);else if(channel==='voice')p.set('Twiml','<Response><Say>'+xml(content)+'</Say></Response>');else throw Error('Invalid channel.');const r=await transport('https://api.twilio.com/2010-04-01/Accounts/'+encodeURIComponent(env.TWILIO_ACCOUNT_SID)+'/'+(channel==='sms'?'Messages':'Calls')+'.json',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(env.TWILIO_ACCOUNT_SID+':'+env.TWILIO_AUTH_TOKEN).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:p.toString(),signal:AbortSignal.timeout(15000)});if(!r.ok){let v={};try{v=await r.json()}catch{}const err=Error('Provider rejected request');err.providerCode=Number.isInteger(v.code)?v.code:null;err.providerMessage=typeof v.message==='string'?v.message:'';err.httpStatus=Number(r.status)||0;throw err;}const data=await r.json();if(!data.sid)throw Error('Provider did not confirm acceptance.');return {id:data.sid,status:data.status||'accepted'};}}}
module.exports={configured,missingSettings,number,check,twilio};
