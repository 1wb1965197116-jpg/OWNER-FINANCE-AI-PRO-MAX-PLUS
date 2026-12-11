"use strict";
(() => {
 const KEY="ofpmplus_fee_terms_v1", defaults={flat:25000,percent:4,threshold:150000};
 const fields={price:document.getElementById("feePrice"),flat:document.getElementById("feeFlat"),percent:document.getElementById("feePercent"),threshold:document.getElementById("feeThreshold")};
 const status=document.getElementById("feeStatus");
 const money=n=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n);
 const valid=t=>[t.flat,t.percent,t.threshold].every(n=>typeof n==="number"&&Number.isFinite(n)&&n>=0)&&t.percent<=100;
 let saved=defaults;
 try{const v=JSON.parse(localStorage.getItem(KEY));if(v&&valid(v)){saved=v;if(v.flat===5000&&!localStorage.getItem(KEY+"_target_v2")){saved={...v,flat:25000};localStorage.setItem(KEY,JSON.stringify(saved))}localStorage.setItem(KEY+"_target_v2","1")}else localStorage.setItem(KEY+"_target_v2","1")}catch(e){status.textContent="Saved terms could not be read; defaults shown."}
 for(const k of ["flat","percent","threshold"])fields[k].value=saved[k];
 const read=()=>Object.fromEntries(["flat","percent","threshold"].map(k=>[k,fields[k].value===""?NaN:Number(fields[k].value)]));
 function render(){
  const t=read(), price=fields.price.value===""?NaN:Number(fields.price.value), ok=valid(t);
  document.getElementById("feeTerms").textContent=ok?`Target estimates: ${money(t.flat)} flat below ${money(t.threshold)}; ${t.percent}% at or above ${money(t.threshold)}. Lower fees are workable and remain under consideration. No fee is realized until a deal closes.`:"Enter valid non-negative terms (percentage 0–100).";
  const priceOk=Number.isFinite(price)&&price>=0;
  document.getElementById("feeFlatResult").textContent=ok?money(t.flat):"—";
  document.getElementById("feePercentResult").textContent=ok&&priceOk?money(price*t.percent/100):"—";
  document.getElementById("feeActive").textContent=ok&&priceOk?(price<t.threshold?"Flat fee":"Percentage"):"—";
  document.getElementById("feeResult").textContent=ok&&priceOk?money(price<t.threshold?t.flat:price*t.percent/100):"—";
 }
 Object.values(fields).forEach(x=>x.addEventListener("input",()=>{status.textContent="";render()}));
 document.getElementById("saveFeeTerms").addEventListener("click",()=>{const t=read();if(!valid(t)){status.textContent="Enter valid non-negative terms (percentage 0–100).";return}try{localStorage.setItem(KEY,JSON.stringify(t));status.textContent="Terms saved on this device."}catch(e){status.textContent="Could not save terms on this device."}});
 document.getElementById("feeForm").addEventListener("submit",e=>e.preventDefault());render();
})();
