"use strict";
(function(){
 const $=id=>document.getElementById(id), n=id=>{const v=$(id)?.value;if(v===undefined||v===null||String(v).trim()==="")return null;const x=Number(v);return Number.isFinite(x)&&x>=0?x:null}, money=v=>v===null?"Unknown":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(v), pct=v=>v===null?"Unknown":v.toFixed(1)+"%";
 function calc(){
  const price=n("bufferPrice"), arv=n("bufferArv"), down=n("bufferCashDown")??0, deferred=n("bufferDeferredDown")??0, rate=n("bufferRate"), years=n("bufferYears"), delay=n("bufferDelay"), rent=n("bufferRent"), expenses=n("bufferExpenses"), repairs=n("bufferRepairs")??0, closing=n("bufferClosing")??0, carrying=n("bufferCarry")??0, balloon=n("bufferBalloon");
  const errs=[];for(const [v,l] of [[price,"Purchase price"],[rate,"Interest rate"],[years,"Amortization years"],[delay,"Payment delay months"],[rent,"Monthly rent"],[expenses,"Monthly operating expenses"],[arv,"Estimated after-repair value"]])if(v===null)errs.push(l);
  if(price!==null&&down+deferred>price)errs.push("Cash down plus deferred down payment cannot exceed the purchase price.");
  if(errs.length){$("bufferResults").innerHTML='<p class="notice">Enter these required figures to calculate: '+errs.join(", ")+'. Blank fields are not treated as zero.</p>';return}
  const principal=Math.max(0,price-down);
  const monthlyRate=rate/1200;
  const accrued=principal*Math.pow(1+monthlyRate,delay);
  const pmt=years===0?null:(monthlyRate===0?accrued/(years*12):accrued*monthlyRate/(1-Math.pow(1+monthlyRate,-years*12)));
  const cashAtStart=down+repairs+closing+carrying;
  const prePaymentCarry=expenses+carrying; // carrying is one-time reserve/initial cost, separately disclosed
  const operatingNet=rent-expenses;
  const cashAfterDebt=operatingNet-(pmt||0);
  const dscr=pmt>0?operatingNet/pmt:null;
  const stressRent=rent*.9,stressExpenses=expenses*1.15,stressRepairs=repairs*1.2,stressArv=arv*.9,stressSpread=stressArv-price-stressRepairs-closing,stressOfferCeiling=stressArv*.7-stressRepairs;
  const stressPmt=pmt;
  const stressMonthly=stressRent-stressExpenses-stressPmt;
  const maxPrice70=arv*.7-repairs;
  const exitSpread=arv-price-repairs-closing;
  const balloonBalance=balloon!==null&&balloon>0&&balloon<years*12? (monthlyRate===0?Math.max(0,accrued-pmt*balloon):Math.max(0,accrued*Math.pow(1+monthlyRate,balloon)-pmt*(Math.pow(1+monthlyRate,balloon)-1)/monthlyRate)):null;
  const delayText=delay===0?"Payments begin immediately":delay+" months with no scheduled principal/interest payment (only if contract expressly says so)";
  const warning=[];
  if(delay>0)warning.push("Deferred-payment interest is capitalized in this illustration; negotiate whether interest accrues, is waived, or is added to principal.");
  if(deferred>0)warning.push("The deferred down payment is included in the seller-financed balance—not treated as free money. Document when and how it becomes due.");
  if(stressMonthly<0)warning.push("The stress test produces negative monthly cash flow after payments begin.");
  if(balloon!==null&&balloon>0&&balloon<years*12)warning.push("A balloon is due before full amortization. The estimated balance at that month is shown; refinancing or resale is not guaranteed.");
  if(exitSpread<0)warning.push("The entered ARV is below purchase price plus repairs and closing costs before holding, selling, tax and financing costs.");\n  if(stressSpread<0)warning.push("Under the downside assumptions, the preliminary resale spread turns negative before holding, selling, tax, and financing costs.");
  $("bufferResults").innerHTML='<div class="production-metrics">'+[
   ["Cash needed at start",money(cashAtStart)],["Seller-financed balance",money(principal)],["Capitalized balance after delay",money(accrued)],["Estimated payment after delay",money(pmt)],["Monthly cash flow after payment",money(cashAfterDebt)],["DSCR after payment",dscr===null?"Unknown":dscr.toFixed(2)+"x"],["Preliminary ARV spread",money(exitSpread)],["70% ARV less repairs ceiling",money(maxPrice70)],["Stress-case monthly cash flow",money(stressMonthly)],["Stress-case ARV",money(stressArv)],["Stress-case preliminary spread",money(stressSpread)],["Stress-case 70% ceiling less repairs",money(stressOfferCeiling)],["Deferred down payment still owed",money(deferred)]
  ].map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join("")+'</div><p class="muted"><b>Payment timing:</b> '+delayText+'. During the delay, rent may help offset costs only if possession, leasing, insurance and management rights are contractually established. Monthly operating expenses entered here are not waived during the delay.</p><p class="muted"><b>Stress test:</b> rent −10%, operating expenses +15%, repairs +20%, ARV −10%. It is a sensitivity test, not a forecast.</p>'+(balloonBalance!==null?'<p class="notice">Estimated remaining balance at '+balloon+' months: <b>'+money(balloonBalance)+'</b>. Balloon amount excludes fees and other adjustments.</p>':"")+(warning.length?'<div class="notice">'+warning.map(x=>'• '+x).join("<br>")+'</div>':'<p class="notice">No warning was triggered by the entered figures. That does not establish profitability or verify the inputs.</p>')+'<p class="muted">This model assumes fixed-rate monthly compounding and a payment amortized over the entered term after the delay. It does not model taxes, insurance changes, vacancy, repairs timing, late fees, servicing, legal fees, prepayment penalties, title defects, lender consent, transfer restrictions or taxes unless entered in the fields. The 70% ceiling is your requested screening formula, not a valuation or purchase recommendation.</p>';
 }
 function loadSavedDeals(){
  const sel=$("bufferDealSelect");if(!sel)return;
  let deals=[];try{deals=JSON.parse(localStorage.getItem("ofpmplus_workspace_v1")||"[]")}catch{}
  const prior=sel.value;sel.innerHTML='<option value="">Choose a saved deal</option>'+deals.map(d=>'<option value="'+String(d.id||"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]))+'">'+String(d.address||"Saved property").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]))+'</option>').join("");
  if(deals.some(d=>String(d.id)===prior))sel.value=prior;
 }
 function fillFromSavedDeal(){
  const id=$("bufferDealSelect")?.value;if(!id){$("bufferResults").textContent="Choose a saved property first.";return}
  let deals=[];try{deals=JSON.parse(localStorage.getItem("ofpmplus_workspace_v1")||"[]")}catch{}
  const d=deals.find(x=>String(x.id)===id);if(!d)return;
  const fields={bufferPrice:d.asking,bufferArv:d.arv,bufferRent:d.rent,bufferRepairs:d.repairs,bufferExpenses:d.expenses,bufferClosing:d.closing};
  const filled=[],kept=[];
  for(const [id,val] of Object.entries(fields)){
   const el=$(id);if(!el||val===null||val===undefined||val===""||!Number.isFinite(Number(val)))continue;
   if(el.value.trim()===""){el.value=String(val);filled.push(id)}else kept.push(id);
  }
  $("bufferResults").textContent="Loaded known saved-property figures for "+(d.address||"this property")+". Filled "+filled.length+" blank fields; left "+kept.length+" fields you had already entered unchanged. Values are still unverified—check their source and date. Add seller-finance terms and verified expense figures before calculating.";
 }
 const select=$("bufferDealSelect");if(select){loadSavedDeals();select.addEventListener("focus",loadSavedDeals);select.addEventListener("change",()=>{});document.addEventListener("ofpm:deal-activity-updated",loadSavedDeals);document.addEventListener("ofpm:cloud-deals-updated",loadSavedDeals)}
 const loadButton=$("loadBufferDeal");if(loadButton)loadButton.addEventListener("click",fillFromSavedDeal);
 const b=$("calculateBuffer");if(b)b.addEventListener("click",calc);
 const reset=$("resetBuffer");if(reset)reset.addEventListener("click",()=>{["bufferPrice","bufferArv","bufferCashDown","bufferDeferredDown","bufferRate","bufferYears","bufferDelay","bufferRent","bufferExpenses","bufferRepairs","bufferClosing","bufferCarry","bufferBalloon"].forEach(id=>{if($(id))$(id).value=""});$("bufferResults").innerHTML="Enter figures and calculate a scenario.";});
})();
