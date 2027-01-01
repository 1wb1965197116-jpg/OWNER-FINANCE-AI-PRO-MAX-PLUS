'use strict';
(function(root){
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const pick=(o,keys)=>{for(const k of keys){const v=o?.[k];if(v!==undefined&&v!==null&&String(v).trim()!=='')return v}return null};
 const money=v=>v===null?'Unknown':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(v);
 function toDeal(h={}){
  const terms={};
  const map={novationSale:['novationSale'],novationSellerNet:['novationSellerNet'],novationCosts:['novationCosts'],jvProjectProfit:['jvProjectProfit'],jvSharePct:['jvSharePct'],multiUnits:['units','multiUnits'],multiRent:['monthlyRentPerUnit','multiRent'],multiExpenses:['monthlyExpenses','multiExpenses'],multiDebt:['monthlyDebt','multiDebt'],strAdr:['averageDailyRate','strAdr'],strOccupancy:['occupancy','strOccupancy'],strCosts:['monthlyExpenses','strCosts'],strDebt:['monthlyDebt','strDebt'],noteBalance:['mortgageBalance','noteBalance'],noteDiscount:['noteDiscount'],noteCosts:['noteCosts'],cashoutLtv:['cashoutLtv'],cashoutPayoff:['mortgageBalance','cashoutPayoff'],cashoutCosts:['cashoutCosts'],subdivideLots:['approvedLots','subdivideLots'],subdivideSale:['salePricePerLot','subdivideSale'],subdivideCosts:['subdivisionCosts','subdivideCosts'],groundAnnual:['groundLeaseAnnualRent','groundAnnual'],groundExpenses:['groundLeaseExpenses','groundExpenses'],groundYears:['groundLeaseYears','groundYears'],leaseOptionFee:['optionFee','leaseOptionFee'],leaseOptionRent:['leaseOptionRent'],leaseOptionExpenses:['leaseOptionExpenses'],leaseOptionMonths:['leaseOptionMonths'],leaseOptionSale:['leaseOptionSale'],portfolioSale:['portfolioSale'],portfolioPayoff:['portfolioPayoff'],portfolioCosts:['portfolioCosts'],commercialSale:['commercialSale'],commercialCost:['commercialCost'],auctionSale:['auctionSale'],auctionCosts:['auctionCosts'],auctionDays:['auctionDays'],masterIncome:['masterLeaseIncome','masterIncome'],masterRent:['masterLeaseRent','masterRent'],masterExpenses:['masterLeaseExpenses','masterExpenses'],roomCount:['rooms','roomCount'],roomRent:['roomRent'],roomExpenses:['roomExpenses'],roomDebt:['monthlyDebt','roomDebt'],section8Rent:['section8Rent'],section8Expenses:['section8Expenses'],section8Debt:['monthlyDebt','section8Debt'],section8Cash:['section8Cash'],landDown:['landDown'],landPayment:['landPayment'],landMonths:['landMonths'],landCosts:['landCosts'],buildSale:['buildSale'],buildCost:['buildCost'],buildOther:['buildOther'],buildDays:['buildDays'],exitSellingCosts:['sellingCosts','exitSellingCosts']};
  for(const [to,keys] of Object.entries(map)){const v=pick(h,keys);if(v!==null)terms[to]=v}
  terms.noDefaultRehab=true;
  return {address:pick(h,['address','full_address']),asking:pick(h,['price','asking','list_price','asking_price']),arv:pick(h,['arv','estimated_value','estimatedValue','market_value','value']),repairs:pick(h,['repairs','repair_estimate','rehab_budget']),closing:pick(h,['closing','closing_costs']),rent:pick(h,['monthly_rent','rent','monthlyRent']),expenses:pick(h,['monthly_expenses','expenses']),down:pick(h,['down_payment','down']),rate:pick(h,['interest_rate','rate']),years:pick(h,['loan_years','years']),holdDays:pick(h,['hold_days','days_on_market']),propertyType:pick(h,['property_type','type']),allExitTerms:terms};
 }
 function analyze(h={}){
  if(!root.AllExits||typeof root.AllExits.analyze!=='function')return {deal:toDeal(h),rows:[],error:'Exit analysis engine is not available.'};
  const deal=toDeal(h);let rows=[];
  try{rows=root.AllExits.analyze(deal,10,{})}catch(e){return {deal,rows:[],error:'Could not calculate this listing: '+String(e.message||e)}}
  const known=rows.filter(r=>r.value!==null&&Number.isFinite(r.value));
  const monthly=known.filter(r=>/per month|monthly/i.test(String(r.unit||''))).sort((a,b)=>b.value-a.value).slice(0,3);
  const oneTime=known.filter(r=>/one-time|net proceeds|net spread|JV share|cash proceeds|cash received|rough cash|rough total|cash recovered/i.test(String(r.unit||''))).sort((a,b)=>b.value-a.value).slice(0,3);
  return {deal,rows,ranked:{monthly,oneTime}};
 }
 function portfolioRender(houses=[]){
  const records=houses.map((h,i)=>({address:pick(h,['address','full_address'])||'Property '+(i+1),result:analyze(h)}));
  const collect=kind=>records.flatMap(x=>(x.result.ranked?.[kind]||[]).map(r=>({address:x.address,label:r.label,value:r.value,unit:r.unit}))).sort((a,b)=>b.value-a.value).slice(0,10);
  const list=(items,empty)=>items.length?items.map((r,i)=>'<li><b>'+esc(r.address)+'</b> — '+esc(r.label)+': '+money(r.value)+' ('+esc(r.unit)+')</li>').join(''):'<li>'+empty+'</li>';
  const monthly=collect('monthly'),oneTime=collect('oneTime');
  return '<details class="portfolio-exit-ranking" open><summary>Portfolio overview — '+records.length+' properties ranked</summary><p>Ranks only currently calculable estimates from each property record. Monthly figures and one-time figures are kept separate. These are screening estimates, not verified profit, offers, or investment recommendations.</p><h4>Top monthly estimates</h4><ol>'+list(monthly,'No monthly estimates are currently calculable.')+'</ol><h4>Top one-time / proceeds estimates</h4><ol>'+list(oneTime,'No one-time estimates are currently calculable.')+'</ol><p>Missing inputs remain unknown. Complete property underwriting before relying on any ranking.</p></details>';
 }

 function twoPaydayRender(h={}){
  const hasPrice=pick(h,['price','asking','list_price','asking_price'])!==null;
  const hasArv=pick(h,['arv','estimated_value','estimatedValue','market_value','value'])!==null;
  const hasRent=pick(h,['monthly_rent','rent','monthlyRent'])!==null;
  const rows=[
   {name:'Wholesale assignment + separate service fee',first:'Assignment fee paid by the assignee at an authorized closing.',second:'A separate fee for genuine, documented services actually performed, only when allowed and fully disclosed.',check:'You must have contractual rights to assign; the second service must be real, separately scoped, reasonably priced, and not a disguised second assignment fee.'},
   {name:'Double closing (A-to-B then B-to-C)',first:'Resale proceeds from the end-buyer closing.',second:'The second transaction creates the resale spread after paying acquisition cost, funding, closing costs and other expenses.',check:'Two genuine closings, clear title/settlement handling, lawful funding, and all required disclosures. Do not treat the gross resale price as profit.'},
   {name:'Owner financing',first:'Buyer down payment at closing.',second:'Scheduled monthly principal and interest under the note.',check:'Document the note, security instrument, interest, amortization, servicing and default terms; check applicable lending, licensing and consumer-protection rules.'},
   {name:'Rent-to-own / lease option',first:'Option fee or other lawful upfront consideration.',second:'Rent over the lease term; a later purchase may create additional sale proceeds.',check:'Clearly document option consideration, rent credits, purchase price, deadlines, tenant rights and required disclosures. Do not count rent credits twice.'},
   {name:'Renovation + resale',first:'Net resale proceeds after acquisition and project costs.',second:'A separate renovation/service payment only if a real written contract exists and the work is legally permitted.',check:'Disclose related-party interests and avoid double-charging the project for costs already included in the resale calculation.'},
   {name:'Buy, improve, refinance + rent',first:'Refinance proceeds may return some invested capital.',second:'Ongoing rental cash flow after debt service and all operating costs.',check:'Refinance proceeds are borrowed money, not income or profit. Confirm appraisal, lender rules, reserves, debt and actual rental expenses.'},
   {name:'Land subdivision / phased sale',first:'Proceeds from an initial lot or phase sale.',second:'Later lot-sale proceeds or a separately contracted development/management fee.',check:'Confirm zoning, subdivision approval, access, utilities, wetlands, easements, infrastructure costs and fee disclosures before assuming either payment.'}
  ];
  const items=rows.map(r=>'<li><b>'+esc(r.name)+'</b><p><b>Payment 1:</b> '+esc(r.first)+'</p><p><b>Payment 2:</b> '+esc(r.second)+'</p><p><b>Before pursuing:</b> '+esc(r.check)+'</p></li>').join('');
  return '<details class="two-payday-opportunities"><summary>Two-payday opportunities — possible ways to get paid twice</summary><p>This is a strategy checklist, not a finding that this listing qualifies. Both payments must be genuine, separately supported, properly documented and disclosed where required. Never count the same dollars twice.</p><ol>'+items+'</ol><p><b>Property screening inputs:</b> Asking price '+(hasPrice?'provided':'missing')+'; estimated value '+(hasArv?'provided':'missing')+'; rent '+(hasRent?'provided':'missing')+'. Complete underwriting and obtain qualified legal, tax and lending guidance before signing.</p></details>';
 }
 function paymentBreakdownRender(h={}){
  const num=(keys)=>{const v=pick(h,keys);if(v===null)return null;const n=Number(String(v).replace(/[$, %]/g,''));return Number.isFinite(n)?n:null};
  const fmt=v=>v===null?'Not provided':money(v);
  const down=num(['down_payment','downPayment','down']);
  const price=num(['seller_finance_price','owner_finance_price','price','asking','list_price','asking_price']);
  const rate=num(['interest_rate','interestRate','rate']);
  const years=num(['loan_years','loanYears','years']);
  let owner='';
  if(price!==null&&down!==null&&rate!==null&&years!==null&&price>down&&down>=0&&rate>=0&&years>0&&years<=50){
   const principal=price-down,n=Math.round(years*12),m=rate/1200;
   const monthly=m===0?principal/n:principal*m/(1-Math.pow(1+m,-n));
   const total=monthly*n,interest=total-principal;
   owner='<details class="two-payday-ledger"><summary>Payment breakdown — owner financing (calculated from entered terms)</summary><p><b>Payment 1 — at closing:</b> '+fmt(down)+' down payment.</p><p><b>Payment 2 — monthly:</b> '+money(monthly)+' estimated principal and interest for '+n+' payments.</p><p><b>Total scheduled buyer payments:</b> '+money(down+total)+' over '+n+' months, assuming every payment is made as scheduled.</p><p><b>Estimated interest within those payments:</b> '+money(interest)+'. Principal repayment is return of the financed amount, not all profit.</p><p><b>Actual net profit:</b> Not calculated. Acquisition basis, servicing, taxes, insurance, maintenance, closing expenses, defaults and other costs are not fully known.</p><small>Illustrative amortization only; excludes escrow, fees, balloon terms, prepayment, late payments and legal review.</small></details>';
  } else {
   owner='<details class="two-payday-ledger"><summary>Payment breakdown — owner financing</summary><p>Payment 1 (down payment), Payment 2 (monthly principal and interest), total scheduled receipts and interest are waiting for complete sale price, down payment, interest rate and loan term inputs.</p><p><b>Actual net profit:</b> Not calculated until full project costs and obligations are known.</p></details>';
  }
  const option=num(['option_fee','optionFee','lease_option_fee']);
  const rent=num(['monthly_rent','rent','monthlyRent']);
  const months=num(['lease_option_months','leaseOptionMonths','option_months','optionMonths']);
  const optionHtml=option!==null&&rent!==null&&months!==null&&option>=0&&rent>=0&&months>0&&months<=600
   ? '<details class="two-payday-ledger"><summary>Payment breakdown — lease option (entered terms)</summary><p><b>Payment 1 — option fee:</b> '+fmt(option)+'.</p><p><b>Payment 2 — scheduled rent:</b> '+money(rent)+' × '+months+' months = '+money(rent*months)+'.</p><p><b>Total scheduled receipts:</b> '+money(option+rent*months)+', before expenses, credits, defaults or purchase closing.</p><p><b>Actual net profit:</b> Not calculated. Do not count any rent credit again as a separate payment; purchase proceeds are not guaranteed.</p></details>'
   : '<details class="two-payday-ledger"><summary>Payment breakdown — lease option</summary><p>Enter an option fee, monthly rent and lease-option term to calculate the two payment streams. Net profit remains unknown until costs and any rent credits are accounted for.</p></details>';
  return owner+optionHtml;
 }
 function render(h={}){
  const result=analyze(h);
  if(result.error)return '<p class="muted">'+esc(result.error)+'</p>';
  const complete=result.rows.filter(r=>r.value!==null&&Number.isFinite(r.value));
  const known=complete.length;
  const top=(items,empty)=>items.length?items.map(r=>'<li><b>'+esc(r.label)+'</b>: '+money(r.value)+' ('+esc(r.unit)+')</li>').join(''):'<li>'+empty+'</li>';
  const ranking='<section class="property-exit-ranking"><h4>Scenario ranking — this property only</h4><p>Highest currently calculable estimates are grouped by type; monthly cash flow is not compared with one-time proceeds. A larger estimate is not automatically the safest or most profitable choice.</p><div><b>Monthly estimates</b><ol>'+top(result.ranked.monthly,'No monthly scenario can be calculated from the supplied fields.')+'</ol></div><div><b>One-time / proceeds estimates</b><ol>'+top(result.ranked.oneTime,'No one-time scenario can be calculated from the supplied fields.')+'</ol></div></section>';
  return twoPaydayRender(h)+paymentBreakdownRender(h)+'<details class="incoming-exit-scenarios"><summary>Compare exit scenarios for this property ('+known+' of '+result.rows.length+' currently calculable)</summary><p>Each property is screened separately using only its supplied listing fields. Unknown inputs stay unknown; no rent, repairs, financing terms, comparable value, approvals or expenses are invented. These are preliminary estimates, not offers or investment recommendations.</p>'+ranking+'<div class="tablewrap"><table><thead><tr><th>Exit strategy</th><th>Current estimate</th><th>Missing inputs / basis</th></tr></thead><tbody>'+result.rows.map(r=>'<tr><td><b>'+esc(r.label)+'</b></td><td>'+(r.value===null?'Unknown':money(r.value)+' · '+esc(r.unit))+'</td><td>'+esc((r.missing||[]).join(', ')||r.why||'Based on supplied listing fields only')+'</td></tr>').join('')+'</tbody></table></div><p><b>Property inputs used:</b> Asking '+money(result.deal.asking===null?null:Number(result.deal.asking))+' · Estimated value '+money(result.deal.arv===null?null:Number(result.deal.arv))+' · Monthly rent '+money(result.deal.rent===null?null:Number(result.deal.rent))+'.</p><small>Save the property as a deal and complete underwriting to improve the scenario estimates. This screen does not establish legal or physical feasibility.</small></details>';
 }
 root.OwnerFinancePropertyExitScenarios={toDeal,analyze,render,portfolioRender,twoPaydayRender,paymentBreakdownRender};
})(window);
