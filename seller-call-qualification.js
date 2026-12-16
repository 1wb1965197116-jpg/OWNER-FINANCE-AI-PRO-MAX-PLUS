'use strict';
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.SellerCallQualification=factory()})(globalThis,function(){
 const opening='Who else have you talked to about selling your property, and has anything been signed?';
 const aiInstructions='Ask the opening question first, then listen. Record actual answers separately as otherOffers and anythingSigned, each with answer and askedAt, the time the question was asked. Leave unanswered questions unknown; do not infer that anything is signed. Respect refusal and opt-out. This prompt does not authorize a call.';
 function voiceScript(content){return opening+(content&&content.trim()?' '+content.trim():'')}
 function preserveAnswers(local,prior){for(const key of ['otherOffers','anythingSigned'])if(!Object.prototype.hasOwnProperty.call(local,key)&&Object.prototype.hasOwnProperty.call(prior,key))local[key]=prior[key];return local}
 const aiPrompt=opening+'\n'+aiInstructions;
 return {opening,aiInstructions,aiPrompt,voiceScript,preserveAnswers};
});
