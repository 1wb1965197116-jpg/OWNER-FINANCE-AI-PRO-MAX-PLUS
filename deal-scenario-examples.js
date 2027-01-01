'use strict';
(function(root){
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=v=>v===null||v===undefined||!Number.isFinite(Number(v))?'Unknown':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(Number(v));
 function sampleDeal(){
  return {address:'Illustrative property — not a real listing',asking:200000,arv:300000,repairs:30000,closing:8000,rate:7,down:40000,expenses:700,rent:2400,rentcast:{rent:{rent:2400}},holdDays:120,years:30,refi:75,cashBuyerResale:285000,rentToOwnSale:285000,rentToOwnMonths:24,
   allExitTerms:{
    rehabOverride:'30000',ownerSale:300000,ownerDown:30000,ownerPayment:1900,ownerMonths:360,ownerDays:45,
    creativeDown:20000,creativePayment:1500,creativeMonths:24,creativeDays:30,wholesaleDays:14,cashDays:21,
    novationSale:300000,novationSellerNet:240000,novationCosts:12000,
    jvProjectProfit:60000,jvSharePct:50,jvCashContribution:25000,jvAgreement:'yes',
    multiUnits:4,multiRent:1100,multiExpenses:1200,multiDebt:3000,multiCost:20000,multiApproved:'yes',
    strAdr:180,strOccupancy:65,strCosts:1400,strDebt:1500,strApproved:'yes',
    noteBalance:160000,noteDiscount:140000,noteCosts:5000,
    cashoutLtv:70,cashoutPayoff:150000,cashoutCosts:8000,
    subdivideLots:3,subdivideSale:55000,subdivideCosts:18000,subdivideApproved:'yes',
    groundAnnual:9000,groundExpenses:1200,groundYears:20,groundApproved:'yes',
    leaseOptionFee:8000,leaseOptionRent:2200,leaseOptionExpenses:700,leaseOptionMonths:24,leaseOptionSale:290000,
    portfolioSale:330000,portfolioPayoff:160000,portfolioCosts:12000,
    commercialSale:340000,commercialCost:25000,commercialApproved:'yes',
    auctionSale:280000,auctionCosts:16000,auctionDays:45,
    masterIncome:3000,masterRent:1900,masterExpenses:500,masterConsent:'yes',
    roomCount:3,roomRent:850,roomExpenses:900,roomDebt:1500,roomApproved:'yes',
    section8Rent:2500,section8Expenses:900,section8Debt:1500,section8Cash:12000,section8Approved:'yes',
    landDown:20000,landPayment:900,landMonths:36,landCosts:5000,
    buildSale:420000,buildCost:90000,buildOther:25000,buildDays:240,buildApproved:'yes',
    subjectToBalance:165000,subjectToPayment:1450,subjectToArrears:3000,subjectToDown:10000,subjectToSellerCash:5000,subjectToCosts:6000,subjectToRent:2400,subjectToExpenses:450,
    exitSellingCosts:18000,novationApproved:'yes',subdivideFit:'yes',subdivideZoning:'yes',groundApproved:'yes',
    landLotSqft:12000,barnSqft:800,barnFit:'yes',barnZoning:'yes',houseSqft:900,houseFit:'yes',houseZoning:'yes',
    houseSale:260000,houseExtraCosts:10000,barnLivingSqft:500,barnReadyExtra:15000,barnConversionCostRate:110,barnConversionQuoteRate:145,barnLayoutFit:'yes',barnConversionZoning:'yes',barnReadyDesign:'yes'
   },
   initialCashPlan:{closing:8000,repairs:30000,arrears:3000,reserves:5000,lenderFees:4000,holdingCosts:3000,otherCosts:2000,hardMoneyLoanProceeds:160000,privateMoneyLoanProceeds:10000,sellerCarrybackAmount:15000,partnerCashContribution:10000,approvedSellerCredit:2000,buyerCashContribution:15000,backendClosingFinanced:5000,backendRepairsFinanced:10000,backendArrearsFinanced:0,backendReservesFinanced:0,backendHoldingFinanced:0,backendOtherFinanced:0,contractorDeferredAmount:5000,subjectToDown:10000,subjectToSellerCash:5000,subjectToCosts:6000,subjectToArrears:3000}
  };
 }
 function build(){
  if(!root.AllExits||typeof root.AllExits.analyze!=='function')return '<p>Scenario calculator is unavailable on this page.</p>';
  const d=sampleDeal(),rows=root.AllExits.analyze(d,10,{});
  const cash=root.InitialCashEngine?.calculate(d);
  const rowHtml=rows.map(r=>'<tr><td><b>'+esc(r.label)+'</b></td><td>'+money(r.value)+'</td><td>'+esc(r.unit||'')+'</td><td>'+esc((r.missing||[]).join('; ')||'All displayed formula inputs supplied')+'</td><td>'+esc(r.why||'')+'</td></tr>').join('');
  const cashHtml=cash?cash.rows.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+money(x.totalUses)+'</td><td>'+money(x.knownSources)+'</td><td>'+money(x.availableCash)+'</td><td>'+money(x.cashGap)+'</td><td>'+esc(x.status)+'</td></tr>').join(''):'<tr><td colspan="6">Initial cash calculator unavailable.</td></tr>';
  const b=cash?.inputs||{};
  const backendHtml=[['Seller carryback note',b.sellerNote],['Lender-financed closing costs',b.backendClosing],['Renovation-loan repair funding',b.backendRepairs],['Arrears structured / financed',b.backendArrears],['Reserves financed if permitted',b.backendReserves],['Holding costs financed if permitted',b.backendHolding],['Other costs financed if permitted',b.backendOther],['Contractor deferred / milestone amount',b.contractorDeferred]].map(x=>'<tr><td>'+esc(x[0])+'</td><td>'+money(x[1])+'</td></tr>').join('');
  const backendRow=cash?.rows.find(x=>x.name==='Backend / deferred-cost structure');
  const initialUses=cash?money(cash.uses):'Unknown';
  return '<h1>Owner Finance AI Pro Max Plus — Printed Deal Scenario Examples</h1>'+
   '<p><b>Illustrative sample only.</b> This is a teaching example, not a property valuation, lender quote, offer, tax/legal opinion, approval or promised return. All amounts are hypothetical USD. Actual outcomes depend on title, property condition, market, loan documents, local law, taxes, insurance, permits, closing statements and verified financing.</p>'+
   '<h2>One sample property used across all strategies</h2><table><tbody><tr><th>Purchase price</th><td>$200,000</td><th>Estimated resale / ARV</th><td>$300,000</td></tr><tr><th>Repairs</th><td>$30,000</td><th>Closing costs</th><td>$8,000</td></tr><tr><th>Illustrative rent</th><td>$2,400/month</td><th>Operating costs</th><td>$700/month</td></tr><tr><th>Interest assumption</th><td>7%</td><th>Hold period</th><td>120 days</td></tr></tbody></table>'+
   '<h2>All exit scenarios — calculated from the same sample inputs</h2><p>One-time proceeds and monthly cash flow are different measures and should not be ranked against each other. The basis/missing-input column explains what is included or still needs confirmation.</p><table><thead><tr><th>Strategy</th><th>Example estimate</th><th>Measure</th><th>Missing inputs / status</th><th>Calculation notes and cautions</th></tr></thead><tbody>'+rowHtml+'</tbody></table>'+
   '<h2>Initial cash required and creative financing examples</h2><p><b>Total entered initial uses:</b> '+initialUses+'. This includes purchase, closing, repairs, arrears, reserves, lender fees, holding and other upfront costs only when inputs are complete. Funding amounts are hypothetical and are not approvals.</p><table><thead><tr><th>Funding structure</th><th>Total uses</th><th>Financing / credits</th><th>Buyer cash</th><th>Extra cash gap</th><th>Status</th></tr></thead><tbody>'+cashHtml+'</tbody></table>'+
   '<h2>Backend / deferred-cost scenario — how to reduce cash due now</h2><p>Illustrative backend funding/deferred obligations total: '+money(backendRow?.knownSources)+'; estimated cash gap after the entered buyer cash: '+money(backendRow?.cashGap)+'. The backend amount is still owed under the applicable note, lender or contractor agreement.</p><table><thead><tr><th>Backend item</th><th>Example amount</th></tr></thead><tbody>'+backendHtml+'</tbody></table><ol><li>Negotiate a seller carryback note with documented interest, payment, maturity, default and lien terms.</li><li>Ask the lender and settlement agent which closing costs, if any, the loan program allows to be financed or paid through approved credits.</li><li>Use a lender-approved renovation/draw loan for repairs, or written contractor milestone terms. Do not assume a contractor will defer payment.</li><li>Move arrears, reserves, holding costs or other costs to the backend only if the lender, servicer, contract and law expressly permit it.</li><li>Compare cash due today with the larger debt, monthly payments, balloon and total repayment later.</li></ol><h2>How to read the examples</h2><ul><li><b>Wholesale / assignment:</b> potential assignment fee only if the contract is assignable, the buyer closes and all required disclosures and licensing rules are followed.</li><li><b>Cash purchase / flip:</b> resale spread is not net profit until financing, holding, selling, taxes and all other costs are included.</li><li><b>BRRRR / refinance:</b> refinance proceeds are new debt, not profit; lender appraisal, seasoning, LTV and qualification rules apply.</li><li><b>Buy-and-hold / multifamily / room rental / Section 8:</b> monthly operating estimates are not cash-on-cash returns and must include vacancy, repairs, management, taxes, insurance, utilities, debt service and legal compliance.</li><li><b>Seller finance / lease option / rent-to-own:</b> upfront payments and future payments depend on enforceable documents, servicing, buyer performance and applicable lending/consumer laws.</li><li><b>Subject-to:</b> the existing mortgage generally remains in the seller’s name and the seller remains liable unless the lender formally releases them. Review due-on-sale, lender/servicer requirements, insurance, title, escrow, arrears, servicing and legal advice. The existing mortgage balance is not cash available to the buyer.</li><li><b>JV / partner funding:</b> partner capital is not free money; document contributions, control, return of capital, profit split, liability and exit rights.</li><li><b>Vacant land / subdivision / ground lease / build:</b> zoning, access, utilities, wetlands, easements, permits, lot yield, engineering and feasibility must be verified before relying on projected value.</li><li><b>Commercial / apartment:</b> verify rent roll, leases, occupancy, expenses, NOI, cap rate, DSCR, deferred maintenance, environmental and lender requirements.</li></ul>'+
   '<h2>Important</h2><p>Do not inflate the price, conceal debt, misstate down-payment sources, disguise borrowed funds as gifts, or count the same money twice. Seller credits must be permitted by the loan program and settlement agent. Seller notes must respect lien priority and any senior lender approval. Hard/private money must have written terms and a full review of points, interest, draws, maturity and exit costs. All calculations are preliminary examples; replace every sample figure with verified property-specific information.</p>';
 }
 function print(){
  const content=build(),w=window.open('','_blank');
  if(!w){alert('Allow pop-ups for this site, then tap Print scenario examples again.');return;}
  w.document.open();w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Deal Scenario Examples</title><style>body{font:12px Arial,sans-serif;color:#111;margin:24px}h1{font-size:22px}h2{font-size:17px;margin-top:26px}table{border-collapse:collapse;width:100%;margin:12px 0 20px}th,td{border:1px solid #888;padding:6px;text-align:left;vertical-align:top}th{background:#eee}p,li{line-height:1.45}tr{break-inside:avoid} @media print{body{margin:12mm}h2{break-after:avoid}table{font-size:9px}thead{display:table-header-group}}</style></head><body>'+content+'<script>window.onload=function(){window.focus();window.print()}<\/script></body></html>');w.document.close();
 }
 function init(){
  const host=document.getElementById('view-all-exits');if(!host||document.getElementById('printScenarioExamples'))return;
  const bar=document.createElement('div');bar.className='actions';bar.innerHTML='<button type="button" class="primary" id="printScenarioExamples">Print all scenario examples</button><span class="muted">Printable sample report · all available exit strategies and funding stacks</span>';
  const p=host.querySelector('.panel');if(p)p.insertBefore(bar,p.querySelector('#allExitsFull'));
  document.getElementById('printScenarioExamples')?.addEventListener('click',print);
 }
 if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();}
 root.DealScenarioExamples={build,print,sampleDeal};
})(typeof window==='undefined'?globalThis:window);
