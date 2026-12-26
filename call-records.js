'use strict';
(function(root){
 const clean=(v,n)=>String(v??'').trim().slice(0,n);
 function normalize(v){const duration=v.durationSeconds==null||v.durationSeconds===''?null:Number(v.durationSeconds);if(duration!==null&&(!Number.isFinite(duration)||duration<0))throw Error('Invalid duration');const occurredAt=clean(v.occurredAt,80);if(occurredAt&&(!/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(occurredAt)||!Number.isFinite(Date.parse(occurredAt))))throw Error('Call time requires a valid ISO timestamp with offset');const id=clean(v.providerCallId,180);return {id:id||'',occurredAt,answeredBy:clean(v.answeredBy,300),durationSeconds:duration,summary:clean(v.summary,4000),offer:clean(v.offer,2000),decision:clean(v.decision,2000),nextStep:clean(v.nextStep,2000),transcript:clean(v.transcript,12000),summaryStatus:clean(v.summaryStatus,40)||'not generated'}}
 function merge(a,b){const map=new Map();for(const x of [...(a||[]),...(b||[])])if(x&&x.id)map.set(x.id,{...map.get(x.id),...x});return [...map.values()]}
 const api={normalize,merge};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.CallRecords=api;
})(typeof window==='undefined'?globalThis:window);
