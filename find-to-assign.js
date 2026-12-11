'use strict';
(function(root){
 function analyze(v){
  const has=keys=>keys.every(k=>typeof v[k]==='number'&&Number.isFinite(v[k])&&v[k]>=0);
  const wholesale=has(['arv','repair','factor','fee','wholeCosts'])&&v.factor<=100?v.arv*v.factor/100-v.repair-v.fee-v.wholeCosts:null;
  const novation=has(['arv','repair','novCosts'])?v.arv-v.repair-v.novCosts:null;
  let payment=null,cashflow=null;
  if(has(['price','down','rate','years'])&&v.down<=v.price&&v.years>0&&v.years<=50&&v.rate<=100){const p=v.price-v.down,r=v.rate/1200,n=v.years*12;payment=r===0?p/n:p*r/(1-Math.pow(1+r,-n));if(has(['income','expenses']))cashflow=v.income-v.expenses-payment;}
  return {wholesale,novation,payment,cashflow};
 }
 if(typeof module!=='undefined')module.exports={analyze};
 if(!root.document)return;
 const $=id=>root.document.getElementById(id),val=id=>{const s=$(id).value.trim();return s===''?null:Number(s)};
 const ids={arv:'fArv',repair:'fRepair',factor:'fFactor',fee:'fFee',wholeCosts:'fWholeCosts',novCosts:'fNovCosts',price:'fPrice',down:'fDown',rate:'fRate',years:'fYears',income:'fIncome',expenses:'fExpenses'};
 const fmt=n=>n===null?'Unknown (missing or invalid inputs)':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(n);
 $('fCalculate').addEventListener('click',()=>{
  const v=Object.fromEntries(Object.entries(ids).map(([k,id])=>[k,val(id)])),a=analyze(v);
  const lines=['WHOLESALE maximum seller price: '+fmt(a.wholesale)+' | ARV × buyer factor minus repairs, target assignment fee and costs.','NOVATION estimated seller amount: '+fmt(a.novation)+' | ARV minus repairs and entered sale costs plus target profit. Assumes resale at ARV.','SELLER FINANCE price: '+fmt(v.price)+' | Monthly principal and interest: '+fmt(a.payment)+' | Monthly cash after entered expenses and debt: '+fmt(a.cashflow)+'. No balloon, delay or omitted expenses modeled.'];
  let rec='No recommendation until all inputs are complete.';
  if(a.wholesale!==null&&a.novation!==null&&a.cashflow!==null){const first=a.wholesale>0?'Wholesale':a.novation>0?'Novation':a.cashflow>0?'Seller finance':null;rec=first?'Preliminary review priority: '+first+'. Rule: first positive screen in wholesale, novation, then seller finance. This simple rule does not optimize or establish suitability.':'No structure passes these simple positive-value screens.';rec+=' Input completeness: complete. Confidence in actual outcome is unknown until evidence is verified.'}
  $('fResults').textContent=lines.join(' | ')+ ' | '+rec;
 });
 $('fPrompt').addEventListener('click',()=>{$('fQuestion').value='Help prepare a non-binding seller conversation for my review. Ask about motivation, condition and timing. Address price pushback and only if supported by my limits discuss monthly payments and down payment. Do not invent terms, agree to anything, send messages or sign. Identify missing facts. Seller statements: '+($('fSeller').value.trim()||'Not provided')+'. My limits: '+($('fLimits').value.trim()||'Not provided; ask questions only, do not propose numbers.');});
})(typeof window!=='undefined'?window:globalThis);
