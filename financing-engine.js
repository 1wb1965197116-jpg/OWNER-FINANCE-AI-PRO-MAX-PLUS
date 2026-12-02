"use strict";
(function(root){
 function n(v){if(v===null||v===undefined||String(v).trim()==="")return null;const x=Number(v);return Number.isFinite(x)&&x>=0?x:null}
 function missing(list,fields){for(const [key,label] of fields)if(list[key]===null)list.push(label)}
 function payment(principal,annualRate,months){
  if(!(principal>0)||!(months>0)||annualRate===null)return null;
  const r=annualRate/1200;
  return r===0?principal/months:principal*r/(1-Math.pow(1+r,-months));
 }
 function balance(principal,annualRate,months,paid){
  if(!(principal>=0)||!(months>0)||annualRate===null||paid===null)return null;
  const pmt=payment(principal,annualRate,months);if(pmt===null)return null;
  const r=annualRate/1200;if(r===0)return Math.max(0,principal-pmt*Math.min(paid,months));
  const k=Math.min(paid,months);return Math.max(0,principal*Math.pow(1+r,k)-pmt*(Math.pow(1+r,k)-1)/r);
 }
 function calculateScenario(base,s){
  const missingInputs=[];
  const price=base.purchasePrice,repairs=base.repairs,closing=base.closingCosts,rent=base.monthlyRent,operating=base.monthlyOperatingCosts,resale=base.resalePrice,sellPct=base.sellingCostPercent,hold=base.holdingMonths;
  for(const [v,label] of [[price,"Purchase price"],[repairs,"Repair budget"],[closing,"Acquisition closing costs"],[rent,"Monthly rent"],[operating,"Monthly operating costs excluding debt"],[resale,"Expected resale price"],[sellPct,"Selling-cost percentage"],[hold,"Holding period in months"]])if(v===null)missingInputs.push(label);
  let principal=null,rate=null,months=null,down=s.downPayment,fees=s.upfrontFees,balloon=s.balloonMonths;
  if(s.type==="cash"){principal=0;down=price;fees=fees??0}
  else if(s.type==="subject_to"){
   principal=s.existingLoanBalance;rate=s.existingLoanRate;months=s.remainingTermMonths;
   if(principal===null)missingInputs.push("Existing loan balance");
   if(rate===null)missingInputs.push("Existing loan interest rate");
   if(months===null)missingInputs.push("Existing loan remaining term in months");
   if(down===null)missingInputs.push("Cash paid to seller / down payment");
   if(fees===null)missingInputs.push("Subject-to upfront costs");
  }else{
   rate=s.interestRate;months=s.termYears===null?null:s.termYears*12;
   if(down===null)missingInputs.push("Down payment");
   if(rate===null)missingInputs.push("Interest rate");
   if(months===null)missingInputs.push("Amortization term in years");
   if(fees===null)missingInputs.push("Upfront loan / financing fees");
   if(price!==null&&down!==null)principal=Math.max(0,price-down);
  }
  if(balloon!==null&&hold!==null&&balloon<hold){} 
  const pmt=principal===0?0:payment(principal,rate,months);
  if(principal>0&&pmt===null)missingInputs.push("Complete loan terms for monthly principal and interest");
  const debt=pmt;
  const monthlyCashflow=rent!==null&&operating!==null&&debt!==null?rent-operating-debt:null;
  const cashToClose=price!==null&&down!==null&&repairs!==null&&closing!==null&&fees!==null?down+repairs+closing+fees:null;
  const monthlyDebtService=debt;
  const dscr=operating!==null&&rent!==null&&monthlyDebtService>0?(rent-operating)/monthlyDebtService:null;
  let payoff=null;
  if(principal===0)payoff=0;
  else if(principal!==null&&rate!==null&&months!==null&&hold!==null){
   if(balloon!==null&&balloon<hold){
    missingInputs.push("Balloon matures before planned exit; enter a documented refinance or payoff plan");
   }else{
    payoff=balance(principal,rate,months,balloon!==null&&balloon===hold?balloon:hold);
   }
  }
  if(principal>0&&payoff===null)missingInputs.push("Loan terms and holding period to estimate exit payoff");
  const saleCosts=resale!==null&&sellPct!==null?resale*sellPct/100:null;
  const exitNet=resale!==null&&saleCosts!==null&&payoff!==null&&cashToClose!==null?resale-saleCosts-payoff-cashToClose:null;
  const operatingTotal=operating!==null&&hold!==null?operating*hold:null;
  const debtTotal=debt!==null&&hold!==null?debt*hold:null;
  const cumulativeCashflow=monthlyCashflow!==null&&hold!==null?monthlyCashflow*hold:null;
  const netProfit=exitNet!==null&&cumulativeCashflow!==null?exitNet+cumulativeCashflow:null;
  return {id:s.id,label:s.label,type:s.type,complete:missingInputs.length===0,missingInputs:[...new Set(missingInputs)],principal,interestRate:rate,termMonths:months,monthlyPrincipalAndInterest:debt,cashToClose,monthlyCashflow,dscr,estimatedPayoffAtExit:payoff,estimatedSellingCosts:saleCosts,estimatedExitNetAfterPayoffAndInitialCash:exitNet,estimatedOperatingCostsDuringHold:operatingTotal,estimatedDebtPaymentsDuringHold:debtTotal,estimatedCumulativeCashflow:cumulativeCashflow,estimatedNetProfit:netProfit,balloonMonths:balloon,provenance:"Every numeric input is owner-entered for this scenario; no lender terms, fees, taxes, insurance, rent or resale values are inferred."};
 }
 function buildFinancingComparison(input){
  const base={};for(const k of ["purchasePrice","repairs","closingCosts","monthlyRent","monthlyOperatingCosts","resalePrice","sellingCostPercent","holdingMonths"])base[k]=n(input?.base?.[k]);
  const scenarios=(Array.isArray(input?.scenarios)?input.scenarios:[]).map(s=>{const o={...s};for(const k of ["downPayment","interestRate","termYears","upfrontFees","balloonMonths","existingLoanBalance","existingLoanRate","remainingTermMonths"])o[k]=n(s[k]);return calculateScenario(base,o)});
  return {base,scenarios,notice:"Illustrative screening estimates only—not a loan offer, lender approval, appraisal, tax/legal advice, or guarantee. Seller-finance and subject-to terms must be documented and independently reviewed. No lender or seller is contacted."};
 }
 const api={buildFinancingComparison,calculateScenario,payment,balance};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.OwnerFinanceFinancing=api;
})(typeof window!=="undefined"?window:globalThis);
