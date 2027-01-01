'use strict';
(function(root){
 const n=v=>{if(v===null||v===undefined||String(v).trim()==='')return null;const x=Number(String(v).replace(/[$,%\s,]/g,''));return Number.isFinite(x)&&x>=0?x:null};
 const pick=(o,keys)=>{for(const k of keys){const v=o?.[k];if(v!==undefined&&v!==null&&String(v).trim()!=='')return v}return null};
 const money=v=>v===null?'Unknown':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(v);
 function calculate(h={}){
  const t=h.allExitTerms||{},cash=h.initialCashPlan||h.initialCash||{};
  const get=(keys)=>n(pick(t,keys)??pick(cash,keys)??pick(h,keys));
  const price=get(['asking','price','purchasePrice','purchase_price','list_price']);
  const closing=get(['initialCashClosingCosts','closing','closingCosts','closing_costs']);
  const repairs=get(['initialCashRepairs','repairs','rehab','rehabBudget','repair_estimate']);
  const arrears=get(['initialCashArrears','subjectToArrears','arrears','reinstatementAmount']);
  const reserves=get(['initialCashReserves','reserves','cashReserves','requiredReserves']);
  const lenderFees=get(['initialCashLenderFees','lenderFees','loanFees','pointsAndFees']);
  const holding=get(['initialCashHolding','holdingCosts','initialHoldingCosts']);
  const other=get(['initialCashOther','otherUpfrontCosts','otherCosts']);
  const missing=[];
  for(const [label,v] of [['purchase price',price],['closing costs',closing],['repairs / initial work',repairs],['arrears / reinstatement',arrears],['required reserves',reserves],['lender fees / points',lenderFees],['initial holding costs',holding],['other upfront costs',other]])if(v===null)missing.push(label);
  const uses=[price,closing,repairs,arrears,reserves,lenderFees,holding,other].every(v=>v!==null)?price+closing+repairs+arrears+reserves+lenderFees+holding+other:null;
  const source=(keys)=>n(pick(cash,keys)??pick(t,keys)??pick(h,keys));
  const hard=source(['hardMoneyLoanProceeds','hardMoneyAmount','hard_money_amount']);
  const privateLoan=source(['privateMoneyLoanProceeds','privateMoneyAmount','private_money_amount']);
  const sellerNote=source(['sellerCarrybackAmount','sellerFinancedAmount','sellerNoteAmount','seller_carryback']);
  const subjectLoan=source(['subjectToLoanProceeds','existingMortgageBalance','subjectToBalance']);
  const partner=source(['partnerCashContribution','jvCashContribution','partnerFunding']);
  const sellerCredit=source(['approvedSellerCredit','sellerConcession','sellerCredit']);
  const backendClosing=source(['backendClosingFinanced','closingCostsFinanced']);
  const backendRepairs=source(['backendRepairsFinanced','repairsFinanced']);
  const backendArrears=source(['backendArrearsFinanced','arrearsFinanced']);
  const backendReserves=source(['backendReservesFinanced','reservesFinanced']);
  const backendHolding=source(['backendHoldingFinanced','holdingCostsFinanced']);
  const backendOther=source(['backendOtherFinanced','otherCostsFinanced']);
  const contractorDeferred=source(['contractorDeferredAmount','deferredContractorCosts']);
  const backendParts=[sellerNote,backendClosing,backendRepairs,backendArrears,backendReserves,backendHolding,backendOther,contractorDeferred];
  const backendTotal=backendParts.every(v=>v!==null)?backendParts.reduce((a,b)=>a+b,0):null;
  const subjectDown=source(['subjectToDown','subjectToDownPayment','down_payment','down']);
  const subjectSellerCash=source(['subjectToSellerCash','sellerConsideration','sellerCashAtClose']);
  const buyerCash=source(['buyerCashContribution','cashContribution','buyerCash']);
  const strategies=[
   {name:'Cash purchase',sources:0,detail:'No new acquisition financing.'},
   {name:'Hard money',sources:hard,detail:'Uses only a documented hard-money commitment; confirm LTC/LTV, points, draw schedule, interest, fees and exit requirements.'},
   {name:'Private money',sources:privateLoan,detail:'Uses only a documented private loan commitment; confirm rate, collateral, term, fees and repayment.'},
   {name:'Seller carryback',sources:sellerNote,detail:'Seller note reduces cash due but remains debt; lien priority and any senior-lender approval must be documented.'},
   {name:'Subject-to existing mortgage',uses:[subjectDown,subjectSellerCash,arrears,closing,repairs,reserves,lenderFees,holding,other].every(v=>v!==null)?subjectDown+subjectSellerCash+arrears+closing+repairs+reserves+lenderFees+holding+other:null,sources:0,detail:'Existing mortgage balance is not cash available and is not subtracted from the cash requirement. Calculate seller consideration/down payment, arrears, transfer/closing, repairs, reserves and other verified upfront uses. Existing debt remains in seller name unless lender formally releases them.'},
   {name:'Subject-to + backend / deferred costs',uses:[subjectDown,subjectSellerCash,arrears,closing,repairs,reserves,lenderFees,holding,other].every(v=>v!==null)?subjectDown+subjectSellerCash+arrears+closing+repairs+reserves+lenderFees+holding+other:null,sources:backendTotal,detail:'Subject-to cash uses plus only the entered backend/deferred funding. The existing mortgage balance is excluded from available funds; seller remains liable unless formally released. Any subordinate note, financed cost or deferral requires written approval and legal review.'},
   {name:'JV / partner capital',sources:partner,detail:'Partner contribution counts only when committed and documented; define ownership, control, capital return and profit split.'},
   {name:'Backend / deferred-cost structure',sources:backendTotal,detail:'Moves only the entered amounts to a documented seller note, lender-approved financed cost, or contractor deferral. These amounts remain debt or deferred obligations; they are not discounts or free money.'},
   {name:'Combined financing stack',sources:[hard,privateLoan,sellerNote,partner,sellerCredit,backendClosing,backendRepairs,backendArrears,backendReserves,backendHolding,backendOther,contractorDeferred].every(v=>v!==null)?hard+privateLoan+sellerNote+partner+sellerCredit+backendClosing+backendRepairs+backendArrears+backendReserves+backendHolding+backendOther+contractorDeferred:null,detail:'Combines documented sources only. Do not count seller carryback twice; seller note is included once here and in the backend breakdown. Check lien priority, lender consent, seller-credit limits and duplicate counting.'}
  ];
  const rows=strategies.map(s=>{
   const totalUses=s.uses!==undefined?s.uses:uses;
   const knownSources=s.sources===0?0:s.sources;
   const availableCash=buyerCash;
   const gap=totalUses!==null&&knownSources!==null&&availableCash!==null?Math.max(0,totalUses-knownSources-availableCash):null;
   return {...s,totalUses,knownSources,availableCash,cashGap:gap,missing:totalUses===null?missing:[],status:totalUses===null?'Need complete cost inputs':knownSources===null?'Need documented financing amount':availableCash===null?'Need buyer cash contribution':gap===0?'Covered by entered sources':'Additional cash needed'};
  });
  const lowest=rows.filter(r=>r.cashGap!==null).sort((a,b)=>a.cashGap-b.cashGap)[0]||null;
  return {uses,missing,buyerCash,rows,lowest,inputs:{price,closing,repairs,arrears,reserves,lenderFees,holding,other,hard,privateLoan,sellerNote,subjectLoan,partner,sellerCredit,subjectDown,subjectSellerCash,backendClosing,backendRepairs,backendArrears,backendReserves,backendHolding,backendOther,contractorDeferred,backendTotal}};
 }
 function render(h={}){
  const r=calculate(h),fmt=money;
  const list=r.rows.map(x=>'<tr><td><b>'+x.name+'</b></td><td>'+fmt(x.totalUses)+'</td><td>'+fmt(x.knownSources)+'</td><td>'+fmt(x.availableCash)+'</td><td><b>'+fmt(x.cashGap)+'</b></td><td>'+x.status+'</td></tr>').join('');
  const miss=r.missing.length?'<p><b>Still needed:</b> '+r.missing.join(', ')+'.</p>':'';
  const b=r.inputs;
  const backendRows=[['Seller carryback note',b.sellerNote],['Closing costs financed (lender-approved)',b.backendClosing],['Repairs financed (lender-approved)',b.backendRepairs],['Arrears financed (written approval required)',b.backendArrears],['Reserves financed (if program permits)',b.backendReserves],['Holding costs financed (if program permits)',b.backendHolding],['Other costs financed (if program permits)',b.backendOther],['Contractor milestone/deferred payment',b.contractorDeferred]].map(x=>'<tr><td>'+x[0]+'</td><td>'+fmt(x[1])+'</td></tr>').join('');
  return '<details class="initial-cash-financing" open><summary>Initial cash required & creative financing stack</summary><p>Every property is screened for the upfront cash needed to acquire, close, stabilize and carry it. Only amounts entered in the property record or financing terms are counted. No loan approval or seller agreement is assumed.</p><p><b>Total initial uses:</b> '+fmt(r.uses)+' · <b>Buyer cash entered:</b> '+fmt(r.buyerCash)+'</p>'+miss+'<div class="tablewrap"><table><thead><tr><th>Funding structure</th><th>Total initial uses</th><th>Documented financing / credits</th><th>Buyer cash</th><th>Estimated extra cash gap</th><th>Status</th></tr></thead><tbody>'+list+'</tbody></table></div><p><b>Lowest calculable cash gap:</b> '+(r.lowest?'<b>'+r.lowest.name+'</b> — '+fmt(r.lowest.cashGap):'Unknown until the missing costs and committed funding amounts are entered')+'.</p><h4>How to put upfront costs on the backend</h4><p>Enter only amounts actually agreed to in writing. The backend/deferred row subtracts these from cash due at closing while separately identifying the debt or deferred bill that remains.</p><div class="tablewrap"><table><thead><tr><th>Backend item</th><th>Amount entered</th></tr></thead><tbody>'+backendRows+'</tbody></table></div><p><b>Total backend / deferred obligation:</b> '+fmt(b.backendTotal)+'. This is not forgiven debt; it is due under the note, loan or contractor agreement.</p><ol><li><b>Seller carryback:</b> negotiate a seller note for an agreed portion of the price, with payment, interest, maturity, lien position and default terms in signed documents.</li><li><b>Closing costs:</b> ask the lender and settlement agent whether specific fees can legally be financed or paid through permitted credits. Do not simply add fees to the contract price.</li><li><b>Repairs:</b> use a renovation loan or approved draw facility, or a written contractor milestone/deferred-payment agreement. Confirm inspections, draw timing and final payoff.</li><li><b>Arrears and reserves:</b> only move these to a loan or structured payment if the lender/servicer and program expressly permit it; otherwise treat them as cash due.</li><li><b>Recalculate:</b> compare cash due now, total debt after closing, monthly payments, balloon/maturity and total cost. A lower cash-to-close can mean a higher payoff later.</li></ol><h4>Creative ways to reduce upfront cash</h4><ul><li>Negotiate seller carryback or a properly disclosed seller note, subject to lien priority and any senior-lender approval.</li><li>Use a documented hard-money or private-money commitment for eligible acquisition and repair costs; include points, interest, draw timing and exit costs.</li><li>Bring in a capital partner/JV with written contribution, control, return-of-capital and profit-sharing terms.</li><li>For subject-to, separately calculate seller consideration, arrears, transfer costs and reserves; the existing mortgage balance is not cash available to pay closing costs.</li><li>Negotiate eligible seller credits, repair credits, delayed closing or staged payments where legally permitted and reflected accurately in closing documents.</li><li>Ask contractors about documented milestone payments or approved deferred payment terms; do not assume unpaid invoices or hidden side agreements.</li></ul><p><b>Important:</b> Seller notes, private loans, hard-money advances and partner funds are financing—not free money. Do not inflate price, conceal debt, misstate down payment sources or count the same funds twice. Confirm actual cash-to-close with the title/settlement agent and written lender terms.</p></details>';
 }
 root.InitialCashEngine={calculate,render};
})(typeof window==='undefined'?globalThis:window);
