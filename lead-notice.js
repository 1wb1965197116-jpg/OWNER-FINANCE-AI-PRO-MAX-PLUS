'use strict';
const RECIPIENT='bnsdealmachine6571@gmail.com';
const FROM='noreply@bnsownerfinance.com';
function buildLeadNotice(lead){
 const lines=['A new seller lead was received.','',`Seller: ${lead.name || 'Not provided'}`,`Property: ${lead.address || 'Not provided'}`,`Phone: ${lead.phone || 'Not provided'}`,`Email: ${lead.email || 'Not provided'}`,`Asking price: ${lead.price || 'Not provided'}`,`Situation: ${lead.situation || 'Not provided'}`,`Timeline: ${lead.timeline || 'Not provided'}`,`Source: ${lead.source || 'Not provided'}`,'','Open your Owner Finance app to review the lead: https://bnsownerfinance.com'];
 return {from:FROM,to:[RECIPIENT],reply_to:RECIPIENT,subject:'New seller lead | Owner Finance',text:lines.join('\n')};
}
async function sendLeadNotice(lead,{apiKey=process.env.RESEND_API_KEY,fetchFn=fetch}={}){
 if(!apiKey)return {sent:false,reason:'not configured'};
 try {const response=await fetchFn('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify(buildLeadNotice(lead)),signal:AbortSignal.timeout(15000)});return response.ok?{sent:true}:{sent:false,reason:'provider rejected request',status:response.status};}
 catch{return {sent:false,reason:'provider request failed'};}
}
module.exports={buildLeadNotice,sendLeadNotice};
