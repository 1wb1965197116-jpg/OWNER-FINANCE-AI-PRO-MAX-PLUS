'use strict';
(function(root){
 const exits=[['wholesale','Wholesale assignment'],['cash_buyer','Cash purchase and resale to a cash buyer'],['hold','Hold and rent'],['brrr','BRRR'],['flip','Fix and flip'],['rent_to_own','Rent to own']];
 const numeric=v=>v===null||v===undefined||String(v).trim()===''?null:(Number.isFinite(Number(v))?Number(v):null);
 function analyze(saved={}){const rows=exits.map(([id,label])=>{const s=saved[id]||{},profit=numeric(s.profit),days=numeric(s.days);return {id,label,profit,days:days!==null&&days>=0?days:null,basis:String(s.basis||'').trim().slice(0,500)}});const timed=rows.filter(x=>x.days!==null);let min=timed.length?Math.min(...timed.map(x=>x.days)):null;return {rows,quickCash:min===null?[]:timed.filter(x=>x.days===min).map(x=>x.id),unknownTiming:rows.some(x=>x.days===null)}}
 function autoCandidates(saved={}){const a=analyze(saved),eligible=a.rows.filter(x=>x.profit!==null&&x.profit>0&&x.days!==null);if(!eligible.length)return [];const fastest=Math.min(...eligible.map(x=>x.days));return eligible.filter(x=>x.days===fastest)}
 function acceptAuto(saved,id){return autoCandidates(saved).find(x=>x.id===id)||null}
 const api={exits,analyze,autoCandidates,acceptAuto};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.OwnerFinanceExitComparison=api;
})(typeof window==='undefined'?globalThis:window);
