"use strict";
(function(){
 const $=id=>document.getElementById(id);
 const ids=["negPrice","negArv","negRent","negExpenses","negRepairs","negClosing","negRate","negYears","negStandardDown","negCreativeDown","negDeferred","negDelay","negCredit","negBalloon"];
 let latestScenarios=new Map();
 const read=id=>{const e=$(id);if(!e||String(e.value).trim()==="")return null;const x=Number(e.value);return Number.isFinite(x)&&x>=0?x:null};
 const money=x=>x===null?"Unknown":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(x);
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const pct=x=>x===null?"Unknown":x.toFixed(1)+"%";
 function savedDeals(){try{const a=JSON.parse(localStorage.getItem("ofpmplus_workspace_v1")||"[]");return Array.isArray(a)?a:[]}catch{return[]}}
 function refreshDeals(){const s=$("negDealSelect");if(!s)return;const old=s.value,ds=savedDeals();s.innerHTML='<option value="">Choose saved property (optional)</option>'+ds.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.address||"Address not recorded")+'</option>').join("");if(ds.some(d=>String(d.id)===old))s.value=old}
 function loadDeal(){const id=$("negDealSelect")?.value,d=savedDeals().filter(x=>String(x.id)===String(id));if(!id||d.length!==1){$("negStatus").textContent="Choose one unique saved property first.";return}
  const x=d[0],map={negPrice:x.asking,negArv:x.arv,negRent:x.rent,negRepairs:x.repairs,negExpenses:x.expenses,negClosing:x.closing},filled= [],kept=[];
  for(const [k,v] of Object.entries(map)){const e=$(k);if(!e||v===null||v===undefined||String(v).trim()===""||!Number.isFinite(Number(v)))continue;if(e.value.trim()===""){e.value=String(v);filled.push(k)}else kept.push(k)}
  $("negStatus").textContent="Loaded "+(x.address||"saved property")+". Filled "+filled.length+" blank fields; preserved "+kept.length+" existing entries. Imported figures are not independently verified.";
 }
 function payment(principal,rate,years,delay){const r=rate/1200,bal=principal*Math.pow(1+r,delay);return {balance:bal,pmt:r===0?bal/(years*12):bal*r/(1-Math.pow(1+r,-years*12)),r};}
 function balloonBalance(balance,r,pmt,months,termMonths){if(!months||months>=termMonths)return null;return r===0?Math.max(0,balance-pmt*months):Math.max(0,balance*Math.pow(1+r,months)-pmt*(Math.pow(1+r,months)-1)/r)}
 function run(){
  const v=Object.fromEntries(ids.map(k=>[k,read(k)]));
  const common=["negPrice","negRent","negExpenses","negRepairs","negClosing","negRate","negYears"];
  const missing=common.filter(k=>v[k]===null);
  if(v.negPrice!==null&&v.negStandardDown!==null&&v.negStandardDown>v.negPrice)missing.push("standard down payment cannot exceed price");
  if(v.negPrice!==null&&v.negCreativeDown!==null&&v.negCreativeDown>v.negPrice)missing.push("creative down payment cannot exceed price");
  if(missing.length){$("negResults").innerHTML='<p class="notice">Enter required shared figures: '+esc(missing.join(", "))+'. ARV is optional; blank scenario terms will remain incomplete.</p>';return}
  const definitions=[
   {name:"1. Standard seller note",kind:"standard",down:v.negStandardDown,delay:0,deferred:0,credit:0,need:["negStandardDown"],terms:"Cash down at closing; scheduled payments begin immediately under the agreed note."},
   {name:"2. Roll / defer part of down payment",kind:"rolled",down:v.negCreativeDown,delay:v.negDelay,deferred:v.negDeferred,credit:0,need:["negCreativeDown","negDeferred","negDelay"],terms:"Lower cash down; unpaid price remains in the seller-financed balance. Deferred amount is still owed and must have a documented due date and remedies."},
   {name:"3. Performance-milestone deferral",kind:"milestone",down:v.negCreativeDown,delay:v.negDelay,deferred:v.negDeferred,credit:0,need:["negCreativeDown","negDeferred","negDelay"],terms:"Same modeled note balance as the rolled structure; deferred amount is separately due only when a written milestone occurs. Milestone, deadline, accounting and failure remedies are not modeled."},
   {name:"4. Seller credit / repair escrow",kind:"credit",down:v.negCreativeDown,delay:v.negDelay,deferred:0,credit:v.negCredit,need:["negCreativeDown","negDelay","negCredit"],terms:"Credit reduces estimated cash needed only to the extent seller agrees and title/closing permits it. It does not reduce purchase price or note principal in this model."}
  ];
  const scenarios=definitions.map(d=>{
   const miss=d.need.filter(k=>v[k]===null);
   if(miss.length)return {...d,complete:false,missing:miss};
   if(d.down+d.deferred>v.negPrice)return {...d,complete:false,missing:["cash down plus deferred amount exceeds purchase price"]};
   const p=payment(v.negPrice-d.down,v.negRate,v.negYears,d.delay);
   const op=v.negRent-v.negExpenses,net=op-p.pmt,stress=(v.negRent*.9)-(v.negExpenses*1.15)-p.pmt;
   const cashCost=v.negRepairs+v.negClosing;
   const appliedCredit=Math.min(d.credit,cashCost);
   const upfront=Math.max(0,d.down+cashCost-appliedCredit);
   const exit=v.negArv===null?null:v.negArv-v.negPrice-v.negRepairs-v.negClosing;
   const stressExit=v.negArv===null?null:v.negArv*.9-v.negPrice-v.negRepairs*1.2-v.negClosing;
   const maxPrice=v.negArv===null?null:v.negArv*.7-v.negRepairs;
   const balloon= v.negBalloon!==null&&v.negBalloon>0?balloonBalance(p.balance,p.r,p.pmt,v.negBalloon,v.negYears*12):null;
   const warnings=[];
   if(d.delay>0)warnings.push("Interest capitalizes during the payment delay in this illustration; negotiate the exact treatment.");
   if(d.deferred>0)warnings.push("Deferred amount remains owed; it is not free equity.");
   if(stress<0)warnings.push("Stress-case monthly cash flow is negative.");
   if(balloon!==null)warnings.push("Balloon balance is due before full amortization; refinancing is not guaranteed.");
   if(exit!==null&&exit<0)warnings.push("Preliminary resale spread is negative before holding, selling, taxes and financing costs.");
   if(stressExit!==null&&stressExit<0)warnings.push("Downside resale spread is negative before holding, selling, taxes and financing costs.");
   return {...d,complete:true,principal:v.negPrice-d.down,capitalized:p.balance,payment:p.pmt,net,dscr:p.pmt>0?op/p.pmt:null,stress,upfront,exit,stressExit,maxPrice,balloon,warnings,appliedCredit};
  });
  latestScenarios=new Map(scenarios.filter(x=>x.complete).map(x=>[x.kind,x]));
  const complete=scenarios.filter(x=>x.complete),maxUpfront=Math.max(1,...complete.map(x=>x.upfront));
  complete.forEach(x=>{const cashScore=30*(1-x.upfront/maxUpfront),bufferScore=15*Math.min(x.delay/6,1),stressScore=x.stress>=0?30:0,balloonScore=v.negBalloon===null||v.negBalloon===0?15:(v.negBalloon>=v.negYears*12?15:0),exitScore=x.stressExit===null?0:(x.stressExit>=0?10:0);x.score=Math.round(cashScore+bufferScore+stressScore+balloonScore+exitScore)});
  complete.sort((a,b)=>b.score-a.score);
  const rank=new Map(complete.map((x,i)=>[x.kind,i+1]));
  const cards=scenarios.map(x=>{
   if(!x.complete)return '<section class="crm-card"><h4>'+esc(x.name)+'</h4><p class="notice">Not comparable yet. Missing: '+esc(x.missing.join(", "))+'.</p></section>';
   return '<section class="crm-card"><h4>'+esc(x.name)+(rank.has(x.kind)?' · Rank '+rank.get(x.kind):'')+'</h4><div class="production-metrics">'+[
    ["Estimated cash needed",money(x.upfront)],["Seller note principal",money(x.principal)],["Balance after delay",money(x.capitalized)],["Monthly payment",money(x.payment)],["Monthly cash after debt",money(x.net)],["DSCR",x.dscr===null?"Unknown":x.dscr.toFixed(2)+"x"],["Stress monthly cash",money(x.stress)],["Deferred amount still owed",money(x.deferred||0)],["Balloon balance",money(x.balloon)],["Preliminary resale spread",money(x.exit)],["Stress resale spread",money(x.stressExit)],["70% ARV ceiling less repairs",money(x.maxPrice)]
   ].map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join("")+'</div><p>'+esc(x.terms)+'</p><p class="muted">Comparison score: '+x.score+'/100. Transparent weighting: lower initial cash (30), up to six months payment buffer (15), positive stress cash flow (30), no/late balloon (15), and nonnegative stress resale spread when ARV is supplied (10). A missing ARV earns no resale-spread points.</p>'+(x.warnings.length?'<p class="notice">'+x.warnings.map(esc).join(" · ")+'</p>':'<p class="muted">No model warning triggered; this does not verify inputs or prove profitability.</p>')+'<button class="secondary" type="button" data-neg-use="'+esc(x.kind)+'">Use this structure in the proposal and calculators</button></section>';
  }).join("");
  $("negResults").innerHTML='<p class="muted">Ranked only among scenarios with all required terms entered. Scenarios that are incomplete are shown separately and are not assigned a score. Stress assumptions: rent −10%, expenses +15%, repairs +20%, ARV −10%.</p>'+cards+'<p class="notice">Not modeled: title, taxes, insurance, vacancy, utilities, maintenance timing, lease rights, lender consent, due-on-sale, legal/title costs beyond the entered closing figure, seller solvency, buyer qualification, taxes, licensing, state law or whether a seller will accept the terms. Master lease/option and subject-to are not numerically ranked because they need separate legal, title, lender-consent and possession analysis. Have local real-estate counsel and title professionals review every structure.</p>';
  $("negStatus").textContent=complete.length+" complete structure(s) compared. No offer was created or sent.";
 }
 function useScenario(kind){
  const x=latestScenarios.get(kind);if(!x){$("negStatus").textContent="That scenario is no longer available. Run the comparison again.";return}
  const values={bufferPrice:read("negPrice"),bufferArv:read("negArv"),bufferRent:read("negRent"),bufferExpenses:read("negExpenses"),bufferRepairs:read("negRepairs"),bufferClosing:read("negClosing"),bufferCashDown:x.down,bufferDeferredDown:x.deferred||0,bufferRate:read("negRate"),bufferYears:read("negYears"),bufferDelay:x.delay,bufferBalloon:read("negBalloon")};
  const filled=[],kept=[];
  for(const [id,value] of Object.entries(values)){const e=$(id);if(!e||value===null||value===undefined)continue;if(String(e.value||"").trim()===""){e.value=String(value);filled.push(id)}else kept.push(id)}
  if(x.kind==="credit"&&$("bufferSellerCredit")&&$("bufferSellerCredit").value.trim()===""){$("bufferSellerCredit").value="Proposed seller credit / repair escrow: "+money(x.credit)+". Subject to seller agreement, title and closing approval; not deducted from note principal in the comparison.";filled.push("bufferSellerCredit")}
  const status=$("bufferProposalStatus");if(status)status.textContent="Scenario terms copied into blank calculator/proposal fields. Filled "+filled.length+" fields; preserved "+kept.length+" existing entries. Check preserved entries for consistency before generating a term sheet.";
  $("negStatus").textContent="Copied "+x.name+" to blank proposal and financing fields. Existing entries were preserved; verify any preserved values match this scenario.";
  $("sellerProposalBuilder")?.scrollIntoView({behavior:"smooth",block:"start"});
 }
 function clear(){ids.forEach(k=>{if($(k))$(k).value=""});$("negResults").innerHTML="";$("negStatus").textContent="Inputs cleared. No saved property data was changed."}
 document.addEventListener("DOMContentLoaded",()=>{refreshDeals();$("negDealSelect")?.addEventListener("focus",refreshDeals);$("negLoadDeal")?.addEventListener("click",loadDeal);$("runNegotiationCompare")?.addEventListener("click",run);$("resetNegotiationCompare")?.addEventListener("click",clear);document.addEventListener("click",e=>{const b=e.target.closest("[data-neg-use]");if(b)useScenario(b.getAttribute("data-neg-use"))});document.addEventListener("ofpm:deal-activity-updated",refreshDeals);document.addEventListener("ofpm:cloud-deals-updated",refreshDeals)});
})();