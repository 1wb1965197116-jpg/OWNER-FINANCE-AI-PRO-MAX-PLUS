"use strict";
(function(){
 const $=id=>document.getElementById(id);
 const value=id=>$ (id)?.value??"";
 const number=id=>value(id).trim()===""?null:Number(value(id));
 const money=v=>v===null||v===undefined?"Unknown":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(v);
 function addCell(row,text){const td=document.createElement("td");td.textContent=String(text);row.appendChild(td)}
 const fields=["fxPrice","fxRepairs","fxClosing","fxRent","fxOperating","fxResale","fxSellingPct","fxHold","fxSellerDown","fxSellerRate","fxSellerTerm","fxSellerFees","fxSellerBalloon","fxDebtDown","fxDebtRate","fxDebtTerm","fxDebtFees","fxSubBalance","fxSubRate","fxSubMonths","fxSubDown","fxSubFees","fxArrears","fxReserves","fxLenderFees","fxHoldingCosts","fxOtherCosts","fxHardMoney","fxPrivateMoney","fxSellerCarryback","fxPartnerCash","fxSellerCredit","fxBuyerCash","fxBackendClosing","fxBackendRepairs","fxBackendArrears","fxBackendReserves","fxBackendHolding","fxBackendOther","fxContractorDeferred"];
 function collect(){
  const base={purchasePrice:number("fxPrice"),repairs:number("fxRepairs"),closingCosts:number("fxClosing"),monthlyRent:number("fxRent"),monthlyOperatingCosts:number("fxOperating"),resalePrice:number("fxResale"),sellingCostPercent:number("fxSellingPct"),holdingMonths:number("fxHold")};
  const scenarios=[
   {id:"cash",label:"Cash purchase",type:"cash",upfrontFees:0},
   {id:"seller-finance",label:"Seller financing",type:"seller_finance",downPayment:number("fxSellerDown"),interestRate:number("fxSellerRate"),termYears:number("fxSellerTerm"),upfrontFees:number("fxSellerFees"),balloonMonths:number("fxSellerBalloon")},
   {id:"conventional-private",label:"Conventional / private debt",type:"debt",downPayment:number("fxDebtDown"),interestRate:number("fxDebtRate"),termYears:number("fxDebtTerm"),upfrontFees:number("fxDebtFees")},
   {id:"subject-to",label:"Subject-to existing loan",type:"subject_to",downPayment:number("fxSubDown"),upfrontFees:number("fxSubFees"),existingLoanBalance:number("fxSubBalance"),existingLoanRate:number("fxSubRate"),remainingTermMonths:number("fxSubMonths")}
  ];
  const initialCash={subjectToArrears:number("fxArrears"),initialCashReserves:number("fxReserves"),initialCashLenderFees:number("fxLenderFees"),initialCashHolding:number("fxHoldingCosts"),initialCashOther:number("fxOtherCosts"),hardMoneyLoanProceeds:number("fxHardMoney"),privateMoneyLoanProceeds:number("fxPrivateMoney"),sellerCarrybackAmount:number("fxSellerCarryback"),partnerCashContribution:number("fxPartnerCash"),approvedSellerCredit:number("fxSellerCredit"),buyerCashContribution:number("fxBuyerCash"),backendClosingFinanced:number("fxBackendClosing"),backendRepairsFinanced:number("fxBackendRepairs"),backendArrearsFinanced:number("fxBackendArrears"),backendReservesFinanced:number("fxBackendReserves"),backendHoldingFinanced:number("fxBackendHolding"),backendOtherFinanced:number("fxBackendOther"),contractorDeferredAmount:number("fxContractorDeferred"),subjectToDown:number("fxSubDown"),subjectToBalance:number("fxSubBalance"),subjectToSellerCash:0};
  return {base,scenarios,initialCash};
 }
 function render(result){
  const root=$("financingComparisonResults");root.replaceChildren();
  const table=document.createElement("table");table.className="data-table";
  const head=document.createElement("thead"),hr=document.createElement("tr");
  ["Scenario","Monthly P&I","Cash to close","Monthly cash flow","DSCR*","Exit loan payoff","Estimated net profit","Missing inputs"].forEach(x=>addCell(hr,x));head.appendChild(hr);table.appendChild(head);
  const body=document.createElement("tbody");
  for(const s of result.scenarios){const tr=document.createElement("tr");addCell(tr,s.label);addCell(tr,money(s.monthlyPrincipalAndInterest));addCell(tr,money(s.cashToClose));addCell(tr,money(s.monthlyCashflow));addCell(tr,s.dscr===null?"Unknown":s.dscr.toFixed(2)+"x");addCell(tr,money(s.estimatedPayoffAtExit));addCell(tr,money(s.estimatedNetProfit));addCell(tr,s.missingInputs.length?s.missingInputs.join("; "):"None");body.appendChild(tr)}
  table.appendChild(body);root.appendChild(table);
  const cashBox=document.createElement("div");cashBox.innerHTML=window.InitialCashEngine?window.InitialCashEngine.render({...result.base,initialCashPlan:result.initialCash}):"";root.appendChild(cashBox);
  const note=document.createElement("p");note.className="muted";note.textContent="* DSCR shown here is (monthly rent minus entered operating costs) divided by monthly principal and interest only. It excludes debt items not entered. A scenario is complete only when its required inputs are supplied.";root.appendChild(note);
  const provenance=document.createElement("p");provenance.className="notice";provenance.textContent=result.notice;root.appendChild(provenance);
  if(window.OwnerFinanceLenderMatch){const selected=dealList().find(d=>String(d.id)===value("fxDealSelect"))||{};window.OwnerFinanceLenderMatch.render(root,{base:result.base,initialCash:result.initialCash,property:{...selected,propertyType:selected.propertyType||selected.type,state:selected.state||selected.parcelProfile?.state,borrowerCreditScore:selected.borrowerCreditScore}});}
 }
 function run(){
  const api=window.OwnerFinanceFinancing;if(!api){$("financingStatus").textContent="Financing calculator did not load. Refresh the page and try again.";return null}
  const input=collect(),result=api.buildFinancingComparison(input);result.base=input.base;result.initialCash=input.initialCash;render(result);
  const incomplete=result.scenarios.filter(s=>!s.complete).length;
  $("financingStatus").textContent=incomplete+" of "+result.scenarios.length+" scenarios still need inputs. Unknowns are not estimated.";
  return {input,result};
 }
 function dealList(){return typeof deals!=="undefined"&&Array.isArray(deals)?deals:[]}
 function refreshSnapshots(){
  const dealId=value("fxDealSelect"),d=dealList().find(x=>String(x.id)===dealId),select=$("fxSavedSnapshot");if(!select)return;
  const snapshots=Array.isArray(d?.financingScenarioSnapshots)?d.financingScenarioSnapshots:[];
  select.replaceChildren(new Option(snapshots.length?"Choose a saved version":"No saved versions yet",""));
  snapshots.slice().reverse().forEach(s=>select.add(new Option((s.label||"Financing comparison")+" · "+new Date(s.savedAt).toLocaleString(),String(s.id))));
 }
 function refreshDeals(preferred){
  const select=$("fxDealSelect");if(!select)return;
  const current=preferred||select.value||((typeof activeDealId!=="undefined"&&activeDealId)?String(activeDealId):"");
  select.replaceChildren(new Option("Choose a saved property",""));
  dealList().forEach(d=>select.add(new Option((d.address||"Address not entered")+" · "+money(Number(d.asking)||null),String(d.id))));
  if([...select.options].some(o=>o.value===current))select.value=current;
  refreshSnapshots();
 }
 function prefill(){
  const map=[["fxPrice",'[name="asking"]'],["fxRepairs",'[name="repairs"]'],["fxClosing",'[name="closing"]'],["fxRent",'[name="rent"]'],["fxResale",'[name="arv"]']];
  for(const [id,selector] of map){const target=$(id),source=document.querySelector("#dealForm "+selector);if(target&&source&&!target.value&&source.value)target.value=source.value}
 }
 function save(){
  const d=dealList().find(x=>String(x.id)===value("fxDealSelect"));
  if(!d){$("financingStatus").textContent="Select a saved property before saving this comparison.";return}
  const calculated=run();if(!calculated)return;
  const snapshot={id:"fx-"+Date.now(),label:value("fxSnapshotName").trim()||"Financing comparison",savedAt:new Date().toISOString(),input:calculated.input,comparison:calculated.result,source:"Owner-entered scenario inputs"};
  if(!Array.isArray(d.financingScenarioSnapshots))d.financingScenarioSnapshots=[];
  d.financingScenarioSnapshots.push(snapshot);
  d.financePlan={...snapshot};d.initialCashPlan={...calculated.input.initialCash};
  if(typeof persist==="function")persist();
  refreshSnapshots();$("fxSavedSnapshot").value=snapshot.id;
  $("financingStatus").textContent="Saved to "+(d.address||"this property")+" on this device. Include this property record in Settings → encrypted cloud upload to back it up.";
 }
 function loadSaved(){
  const d=dealList().find(x=>String(x.id)===value("fxDealSelect"));
  const snapshot=d?.financingScenarioSnapshots?.find(x=>String(x.id)===value("fxSavedSnapshot"));
  if(!snapshot?.input){$("financingStatus").textContent="Choose a saved financing version to load.";return}
  const input=snapshot.input,base=input.base||{},scenarios=input.scenarios||[],initialCash=input.initialCash||{};
  const set=(id,v)=>{if($(id))$(id).value=v===null||v===undefined?"":String(v)};
  const baseMap={purchasePrice:"fxPrice",repairs:"fxRepairs",closingCosts:"fxClosing",monthlyRent:"fxRent",monthlyOperatingCosts:"fxOperating",resalePrice:"fxResale",sellingCostPercent:"fxSellingPct",holdingMonths:"fxHold"};
  Object.entries(baseMap).forEach(([k,id])=>set(id,base[k]));
  const byType=Object.fromEntries(scenarios.map(s=>[s.type,s]));
  const seller=byType.seller_finance||{},debt=byType.debt||{},subject=byType.subject_to||{};
  [["fxSellerDown",seller.downPayment],["fxSellerRate",seller.interestRate],["fxSellerTerm",seller.termYears],["fxSellerFees",seller.upfrontFees],["fxSellerBalloon",seller.balloonMonths],["fxDebtDown",debt.downPayment],["fxDebtRate",debt.interestRate],["fxDebtTerm",debt.termYears],["fxDebtFees",debt.upfrontFees],["fxSubBalance",subject.existingLoanBalance],["fxSubRate",subject.existingLoanRate],["fxSubMonths",subject.remainingTermMonths],["fxSubDown",subject.downPayment],["fxSubFees",subject.upfrontFees],["fxArrears",initialCash.subjectToArrears],["fxReserves",initialCash.initialCashReserves],["fxLenderFees",initialCash.initialCashLenderFees],["fxHoldingCosts",initialCash.initialCashHolding],["fxOtherCosts",initialCash.initialCashOther],["fxHardMoney",initialCash.hardMoneyLoanProceeds],["fxPrivateMoney",initialCash.privateMoneyLoanProceeds],["fxSellerCarryback",initialCash.sellerCarrybackAmount],["fxPartnerCash",initialCash.partnerCashContribution],["fxSellerCredit",initialCash.approvedSellerCredit],["fxBuyerCash",initialCash.buyerCashContribution],["fxBackendClosing",initialCash.backendClosingFinanced],["fxBackendRepairs",initialCash.backendRepairsFinanced],["fxBackendArrears",initialCash.backendArrearsFinanced],["fxBackendReserves",initialCash.backendReservesFinanced],["fxBackendHolding",initialCash.backendHoldingFinanced],["fxBackendOther",initialCash.backendOtherFinanced],["fxContractorDeferred",initialCash.contractorDeferredAmount]].forEach(([id,v])=>set(id,v));
  $("fxSnapshotName").value=snapshot.label||"";
  run();$("financingStatus").textContent="Loaded saved version from "+new Date(snapshot.savedAt).toLocaleString()+". Edit the inputs and save as a new version to preserve this one.";
 }
 function init(){
  const button=$("runFinancingComparison");if(!button)return;
  prefill();refreshDeals();
  button.addEventListener("click",run);
  $("saveFinancingSnapshot").addEventListener("click",save);
  $("loadFinancingSnapshot").addEventListener("click",loadSaved);
  $("fxDealSelect").addEventListener("change",refreshSnapshots);
  document.querySelectorAll("#dealForm input[name]").forEach(input=>input.addEventListener("change",prefill));
  $("dealForm").addEventListener("submit",()=>refreshDeals());
  document.addEventListener("ofpm:deal-activity-updated",()=>refreshDeals());
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();