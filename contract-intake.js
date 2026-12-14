'use strict';
function validateIntake(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Contract intake details are required.');
 const sender=String(value.sender||'').trim(),receivedDate=String(value.receivedDate||'').trim();
 const channel=String(value.channel||'').trim();
 if(!sender||sender.length>200||/[\x00-\x1f\x7f]/.test(sender))throw Error('Enter the sender name or email, up to 200 characters.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(receivedDate)||new Date(receivedDate+'T00:00:00Z').toISOString().slice(0,10)!==receivedDate)throw Error('Enter a valid date received.');
 if(!['upload','email attachment','forwarded','portal download'].includes(channel))throw Error('Select how the contract arrived.');
 return {sender,receivedDate,channel};
}
module.exports={validateIntake};
