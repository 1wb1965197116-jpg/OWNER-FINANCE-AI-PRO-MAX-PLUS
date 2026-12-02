"use strict";
(function(){
 const $=id=>document.getElementById(id);
 const value=id=>$(id)?.value??"";
 const number=id=>value(id).trim()===""?null:Number(value(id));
 const money=v=>v===null||v===undefined?"Unknown":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(v);
 const percent=v=>v===null||v===undefined?"Unknown":v.toFixed(2)+"%";
 function addCell(row,text){const td=document.createElement("td");td.textContent=String(text);row.appendChild(td)}
 function render(result){
  const root=$("financingComparisonResults");root.replaceChildren();
  const table=document.createElement("table");table.className="data-table";
  const head=document.createElement("thead"),hr=document.createElement("tr");
  ["Scenario","Monthly P&I","Cash to close","Monthly cash flow","DSCR*","Exit loan payoff","Estimated net profit","Missing inputs"].forEach(x=>addCell(hr,x));head.appendChild(hr);table.appendChild(head);
  const body=document.createElement("tbody");
  for(const s of result.scenarios){const tr=document.createElement("tr");addCell(tr,s.label);addCell(tr,money(s.monthlyPrincipalAndInterest));addCell(tr,money(s.cashToClose));addCell(tr,money(s.monthlyCashflow));addCell(tr,s.dscr===null?"Unknown":s.dscr.toFixed(2)+"x");addCell(tr,money(s.estimatedPayoffAtExit));addCell(tr,money(s.estimatedNetProfit));addCell(tr,s.missingInputs.length?s.missingInputs.join("; "):"None");body.appendChild(tr)}
  table.appendChild(body);root.appendChild(table);
  const note=document.createElement("p");note.className="muted";note.textContent="* DSCR shown here is (monthly rent minus entered operating costs) divided by monthly principal and interest only. It excludes any debt items not entered. A scenario is complete only when its required inputs are supplied.";root.appendChild(note);
  const provenance=document.createElement("p");provenance.className="notice";provenance.textContent=result.notice;root.appendChild(provenance);
 }
 function run(){
  const api=window.OwnerFinanceFinancing;if(!api){$("financingStatus").textContent="Financing calculator did not load. Refresh the page and try again.";return}
  const base={purchasePrice:number("fxPrice"),repairs:number("fxRepairs"),closingCosts:number("fxClosing"),monthlyRent:number("fxRent"),monthlyOperatingCosts:number("fxOperating"),resalePrice:number("fxResale"),sellingCostPercent:number("fxSellingPct"),holdingMonths:number("fxHold")};
  const scenarios=[
   {id:"cash",label:"Cash purchase",type:"cash",upfrontFees:0},
   {id:"seller-finance",label:"Seller financing",type:"seller_finance",downPayment:number("fxSellerDown"),interestRate:number("fxSellerRate"),termYears:number("fxSellerTerm"),upfrontFees:number("fxSellerFees"),balloonMonths:number("fxSellerBalloon")},
   {id:"conventional-private",label:"Conventional / private debt",type:"debt",downPayment:number("fxDebtDown"),interestRate:number("fxDebtRate"),termYears:number("fxDebtTerm"),upfrontFees:number("fxDebtFees")},
   {id:"subject-to",label:"Subject-to existing loan",type:"subject_to",downPayment:number("fxSubDown"),upfrontFees:number("fxSubFees"),existingLoanBalance:number("fxSubBalance"),existingLoanRate:number("fxSubRate"),remainingTermMonths:number("fxSubMonths")}
  ];
  const result=api.buildFinancingComparison({base,scenarios});render(result);
  const incomplete=result.scenarios.filter(s=>!s.complete).length;
  $("financingStatus").textContent=incomplete+" of "+result.scenarios.length+" scenarios still need inputs. Unknowns are not estimated.";
 }
 function prefill(){
  const map=[["fxPrice",'[name="asking"]'],["fxRepairs",'[name="repairs"]'],["fxClosing",'[name="closing"]'],["fxRent",'[name="rent"]'],["fxResale",'[name="arv"]']];
  for(const [id,selector] of map){const target=$(id),source=document.querySelector("#dealForm "+selector);if(target&&source&&!target.value&&source.value)target.value=source.value}
 }
 function init(){
  const button=$("runFinancingComparison");if(!button)return;
  prefill();button.addEventListener("click",run);
  document.querySelectorAll("#dealForm input[name]").forEach(input=>input.addEventListener("change",prefill));
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();