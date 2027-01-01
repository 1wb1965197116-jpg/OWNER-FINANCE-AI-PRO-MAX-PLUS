'use strict';
(function(root){
  const api=root.AllExits;
  if(!api || api.__extended25) return;
  const n=v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v);
  const labels=[
    'Novation Agreement','Joint Venture (JV)','Multifamily Conversion','Short-Term / Mid-Term Rental',
    'Mortgage Note Sale','Cash-Out Refinance','Subdivide and Sell','Ground Lease',
    'Lease with Purchase Option','Portfolio Sale','Commercial Conversion','Auction Exit',
    'Master Lease','Room-by-Room Rental','Section 8 Rental','Seller-Financed Land Sale','Build-to-Sell','Subject-To Existing Mortgage'
  ];
  function addRows(d={}){
    const t=d.allExitTerms||{}, v=k=>n(t[k]), price=n(d.asking), arv=n(d.arv), rehab=api.rehabBudget(d).value,
      closing=n(d.closing), rent=n(d.rentcast?.rent?.rent), expenses=n(d.expenses), debt=n(d.monthlyPayment)??n(d.payment)??n(d.metrics?.payment),
      selling=v('exitSellingCosts'), hold=n(d.holdDays), rate=n(d.rate)??7;
    const row=(label,required,calc,unit,why,extra={})=>{
      const missing=required.filter(k=>k.value===null || (k.positive && k.value<=0)).map(k=>k.name);
      const value=missing.length?null:calc();
      return {label,value,unit,missing,why,days:extra.days??null,cashRequired:extra.cashRequired??null,
        eligible:missing.length===0 && value!==null && Number.isFinite(value),risk:extra.risk||'medium',
        category:extra.category||unit,source:'User-entered assumptions and illustrative calculations'};
    };
    const req=(name,value,positive=false)=>({name,value,positive});
    const gate=(key,label)=>({name:label,value:t[key]==='yes'?1:t[key]==='no'?null:null});
    const gated=(key,label)=>t[key]==='yes'?[]:[t[key]==='no'?label+' marked not permitted / not feasible':'Confirm '+label+' before treating this exit as feasible'];
    const out=[];
    out.push(row(labels[0],[req('novation resale price',v('novationSale'),true),req('seller net proceeds',v('novationSellerNet')),req('novation transaction costs',v('novationCosts')),req('seller authority and novation review',t.novationApproved==='yes'?1:null)],
      ()=>v('novationSale')-v('novationSellerNet')-v('novationCosts'),'one-time net spread',
      'Resale proceeds less agreed seller net proceeds and entered transaction costs. Confirm seller authority, marketing rights, disclosures and local novation requirements.',
      {cashRequired:v('novationCash')??0,risk:'high',days:v('novationDays')}));
    out.push(row(labels[1],[req('underlying project profit',v('jvProjectProfit')),req('JV profit share percentage',v('jvSharePct')),req('signed JV agreement',t.jvAgreement==='yes'?1:null)],
      ()=>v('jvProjectProfit')*v('jvSharePct')/100,'one-time JV share',
      'Your contractual percentage of the entered project profit. This is not total project profit; verify contributions, control, expenses, waterfall and written JV agreement.',
      {cashRequired:v('jvCashContribution'),days:v('jvDays'),risk:'high'}));
    out.push(row(labels[2],[req('legal unit count',v('multiUnits'),true),req('monthly rent per unit',v('multiRent')),req('monthly operating expenses',v('multiExpenses')),req('monthly debt payment',v('multiDebt')),req('conversion budget',v('multiCost')),req('zoning and approvals',t.multiApproved==='yes'?1:null)],
      ()=>v('multiUnits')*v('multiRent')-v('multiExpenses')-v('multiDebt'),'per month net cash flow',
      'Monthly rent from entered unit count less entered operating expenses and debt payment. Requires verified legal units, zoning, permits, building/fire compliance and realistic vacancy/maintenance assumptions.',
      {cashRequired:v('multiCost'),risk:'high'}));
    out.push(row(labels[3],[req('average daily rate',v('strAdr'),true),req('occupancy percentage',v('strOccupancy')),req('monthly operating costs',v('strCosts')),req('monthly debt payment',v('strDebt')),req('short-term rental permission',t.strApproved==='yes'?1:null)],
      ()=>v('strAdr')*30*v('strOccupancy')/100-v('strCosts')-v('strDebt'),'per month estimated net',
      '30-day gross booking estimate using entered average daily rate and occupancy, less entered costs and debt. Does not establish legal short-term-rental permission; verify local rules, HOA, insurance, taxes, platform fees and seasonality.',
      {cashRequired:v('strSetupCost'),risk:'high'}));
    out.push(row(labels[4],[req('remaining note balance',v('noteBalance'),true),req('note sale discount percentage',v('noteDiscount')),req('note sale costs',v('noteCosts'))],
      ()=>v('noteBalance')*(1-v('noteDiscount')/100)-v('noteCosts'),'one-time estimated cash proceeds',
      'Estimated lump-sum proceeds from selling a note at the entered discount, less transaction costs. Not a profit calculation; buyer due diligence, note enforceability, payment history and servicing transfer matter.',
      {cashRequired:0,risk:'medium'}));
    out.push(row(labels[5],[req('ARV',arv,true),req('cash-out LTV percentage',v('cashoutLtv'),true),req('existing payoff',v('cashoutPayoff')),req('refinance costs',v('cashoutCosts'))],
      ()=>arv*v('cashoutLtv')/100-v('cashoutPayoff')-v('cashoutCosts'),'one-time cash proceeds before tax',
      'Estimated refinance proceeds less entered payoff and refinance costs. This is borrowed money, not profit; subject to appraisal, lender underwriting, seasoning, debt service and closing approval.',
      {cashRequired:0,risk:'high'}));
    out.push(row(labels[6],[req('purchase price',price,true),req('rehab budget',rehab),req('closing costs',closing),req('number of approved lots',v('subdivideLots'),true),req('sale price per lot',v('subdivideSale'),true),req('subdivision and site costs',v('subdivideCosts')),req('zoning / subdivision approval',t.subdivideApproved==='yes'?1:null)],
      ()=>v('subdivideLots')*v('subdivideSale')-price-rehab-(closing||0)-v('subdivideCosts'),'one-time estimated net',
      'Gross lot sale proceeds less purchase, rehab, closing and entered subdivision/site costs. Requires confirmed zoning, survey, access, utilities, wetlands/flood review, subdivision approval and per-lot market support.',
      {cashRequired:price+rehab+(closing||0)+v('subdivideCosts'),risk:'high'}));
    out.push(row(labels[7],[req('annual ground rent',v('groundAnnual'),true),req('annual land-owner expenses',v('groundExpenses')),req('lease term in years',v('groundYears'),true),req('land-use / lease feasibility checked',t.groundApproved==='yes'?1:null)],
      ()=>v('groundAnnual')/12-v('groundExpenses')/12,'per month net ground rent',
      'Annual ground rent less entered annual owner expenses, divided by 12. Review lease term, escalations, permitted use, environmental liability, tenant improvements and reversion terms.',
      {cashRequired:0,risk:'medium'}));
    out.push(row(labels[8],[req('purchase price',price,true),req('rehab budget',rehab),req('closing costs',closing),req('option fee',v('leaseOptionFee')),req('monthly lease rent',v('leaseOptionRent')),req('monthly owner expenses',v('leaseOptionExpenses')),req('option term months',v('leaseOptionMonths'),true),req('future option sale price',v('leaseOptionSale'),true),req('acquisition and improvement cost',price===null?null:price+rehab+(closing||0))],
      ()=>v('leaseOptionFee')+(v('leaseOptionRent')-v('leaseOptionExpenses'))*v('leaseOptionMonths')+v('leaseOptionSale')-price-rehab-(closing||0),'rough total before financing and tax',
      'Option fee plus net lease spread over the entered term plus future option price, less acquisition, rehab and closing. Avoid double-counting rent credits; obtain attorney-reviewed lease and option documents.',
      {cashRequired:price===null?null:price+rehab+(closing||0),risk:'high'}));
    out.push(row(labels[9],[req('portfolio sale price',v('portfolioSale'),true),req('portfolio debt / payoff',v('portfolioPayoff')),req('portfolio sale costs',v('portfolioCosts'))],
      ()=>v('portfolioSale')-v('portfolioPayoff')-v('portfolioCosts'),'one-time net proceeds',
      'Portfolio sale price less entered debt payoff and selling costs. Not investment profit unless the portfolio cost basis, capital improvements, taxes and all liabilities are also included.',
      {cashRequired:0,risk:'high'}));
    out.push(row(labels[10],[req('purchase price',price,true),req('rehab budget',rehab),req('closing costs',closing),req('commercial conversion resale value',v('commercialSale'),true),req('commercial conversion cost',v('commercialCost')),req('commercial approval',t.commercialApproved==='yes'?1:null),req('selling costs',selling)],
      ()=>v('commercialSale')-price-rehab-(closing||0)-v('commercialCost')-(selling||0),'one-time estimated net',
      'Projected sale proceeds less purchase, rehab, closing, conversion and selling costs. Requires written confirmation of zoning/use, permits, code, parking, utilities, accessibility, environmental and lender/insurance requirements.',
      {cashRequired:price+rehab+(closing||0)+v('commercialCost'),risk:'high'}));
    out.push(row(labels[11],[req('purchase price',price,true),req('rehab budget',rehab),req('closing costs',closing),req('auction sale price',v('auctionSale'),true),req('auction and marketing costs',v('auctionCosts')),req('auction days',v('auctionDays'))],
      ()=>v('auctionSale')-price-rehab-(closing||0)-v('auctionCosts'),'one-time estimated net',
      'Auction price less purchase, rehab, closing and auction costs. Auction price, reserve, buyer premium, cancellation terms, title and closing timing are not guaranteed.',
      {cashRequired:price+rehab+(closing||0)+v('auctionCosts'),days:v('auctionDays'),risk:'high'}));
    out.push(row(labels[12],[req('monthly sublease income',v('masterIncome'),true),req('monthly master lease payment',v('masterRent')),req('monthly operating expenses',v('masterExpenses')),req('written landlord consent',t.masterConsent==='yes'?1:null)],
      ()=>v('masterIncome')-v('masterRent')-v('masterExpenses'),'per month net spread',
      'Sublease income less master lease rent and entered operating costs. Requires landlord consent, lawful subletting, local occupancy compliance, insurance and a positive spread after vacancy and management.',
      {cashRequired:v('masterUpfront'),risk:'high'}));
    out.push(row(labels[13],[req('number of rentable rooms',v('roomCount'),true),req('monthly rent per room',v('roomRent')),req('monthly shared operating costs',v('roomExpenses')),req('monthly debt payment',v('roomDebt')),req('room rental / occupancy approval',t.roomApproved==='yes'?1:null)],
      ()=>v('roomCount')*v('roomRent')-v('roomExpenses')-v('roomDebt'),'per month net cash flow',
      'Room rent total less entered shared expenses and debt payment. Verify legal occupancy, rooming-house rules, fire safety, egress, parking, insurance and local rental licensing.',
      {cashRequired:v('roomSetup'),risk:'high'}));
    out.push(row(labels[14],[req('approved voucher monthly rent',v('section8Rent'),true),req('monthly operating expenses',v('section8Expenses')),req('monthly debt payment',v('section8Debt')),req('housing authority / program eligibility',t.section8Approved==='yes'?1:null)],
      ()=>v('section8Rent')-v('section8Expenses')-v('section8Debt'),'per month net cash flow',
      'Entered contract rent less operating expenses and debt payment. Voucher eligibility, rent reasonableness, inspection, payment standards, tenant portion and local housing authority approval must be confirmed.',
      {cashRequired:0,risk:'medium'}));
    out.push(row(labels[15],[req('purchase price',price,true),req('closing costs',closing),req('land buyer down payment',v('landDown')),req('monthly buyer payment',v('landPayment'),true),req('payment months',v('landMonths'),true),req('land acquisition and selling costs',v('landCosts'))],
      ()=>v('landDown')+v('landPayment')*v('landMonths')-price-(closing||0)-v('landCosts'),'rough cash received over entered term',
      'Down payment plus scheduled payments over the entered term less land acquisition, closing and entered costs. Not profit; unpaid principal, balloon, default, lien priority, servicing and tax treatment remain.',
      {cashRequired:price+(closing||0)+v('landCosts'),risk:'high'}));
    out.push(row(labels[16],[req('purchase price',price,true),req('rehab budget',rehab),req('closing costs',closing),req('completed build sale price',v('buildSale'),true),req('construction budget',v('buildCost')),req('other project costs',v('buildOther')),req('estimated build days',v('buildDays')),req('site, zoning and building approvals',t.buildApproved==='yes'?1:null)],
      ()=>v('buildSale')-price-rehab-(closing||0)-v('buildCost')-v('buildOther')-(selling||0),'one-time estimated net',
      'Projected sale price less acquisition, rehab, closing, construction, other project and selling costs. Requires site, zoning, permits, plans, contractor pricing, utilities, financing and schedule validation.',
      {cashRequired:price+rehab+(closing||0)+v('buildCost')+v('buildOther'),days:v('buildDays'),risk:'high'}));
    out.push(row(labels[17],[
      req('existing mortgage balance',v('subjectToBalance'),true),
      req('existing monthly mortgage payment',v('subjectToPayment'),true),
      req('arrears / reinstatement amount',v('subjectToArrears')),
      req('agreed subject-to down payment',v('subjectToDown')),
      req('agreed seller cash / consideration',v('subjectToSellerCash')),
      req('transfer and closing costs',v('subjectToCosts')),
      req('verified monthly rent',v('subjectToRent'),true),
      req('monthly operating expenses including taxes / insurance / maintenance / vacancy',v('subjectToExpenses'))
    ],()=>v('subjectToRent')-v('subjectToExpenses')-v('subjectToPayment'),'per month net cash flow',
      'Dedicated subject-to scenario. Monthly estimate = verified rent less entered existing mortgage payment and operating expenses. Initial cash required = agreed seller consideration + down payment + arrears/reinstatement + transfer/closing costs. The existing loan generally remains in the seller name; the seller is not released unless the lender formally releases them. Review due-on-sale, written disclosures, lender/servicer requirements, insurance, servicing, taxes, title, escrow, arrears and legal advice. Monthly figure is not profit and excludes unentered expense or reserve.',
      {cashRequired:[v('subjectToDown'),v('subjectToSellerCash'),v('subjectToArrears'),v('subjectToCosts')].every(x=>x!==null)?v('subjectToDown')+v('subjectToSellerCash')+v('subjectToArrears')+v('subjectToCosts'):null,risk:'high'}));
    for(const [idx,key,label] of [[0,'novationApproved','Novation seller authority / documents'],[2,'multiApproved','Multifamily conversion zoning / permits'],[6,'subdivideApproved','Subdivision approval'],[10,'commercialApproved','Commercial conversion approval'],[1,'jvAgreement','Written JV agreement'],[3,'strApproved','Short-term rental permission'],[7,'groundApproved','Ground lease land-use approval'],[12,'masterConsent','Written landlord consent'],[13,'roomApproved','Room-rental / occupancy approval'],[14,'section8Approved','Housing authority / program eligibility'],[16,'buildApproved','Build site / zoning / building approvals']]) if(t[key]==='no'){out[idx].value=null;out[idx].eligible=false;out[idx].missing=[label+' marked not approved'];}
    return out;
  }
  function rank(rows,objective){
    const eligible=rows.filter(r=>r.eligible!==false && r.value!==null && Number.isFinite(r.value));
    let pool=eligible,score=r=>r.value;
    if(objective==='monthly') pool=eligible.filter(r=>/per month/.test(r.unit));
    else if(objective==='cash'||objective==='lowcash') pool=eligible.filter(r=>r.cashRequired!==null&&Number.isFinite(r.cashRequired)),score=r=>-r.cashRequired;
    else if(objective==='fast') pool=eligible.filter(r=>r.days!==null&&Number.isFinite(r.days)),score=r=>-r.days;
    else if(objective==='long') {pool=eligible.filter(r=>/per month/.test(r.unit)|| (r.days!==null&&r.days>0&&/one-time|over entered term|over lease-option term/.test(r.unit)));score=r=>/per month/.test(r.unit)?r.value*12:r.value*365/r.days;}
    else pool=eligible.filter(r=>/one-time|net proceeds|net spread|JV share|cash proceeds/.test(r.unit));
    return pool.map(r=>({row:r,score:score(r)})).sort((a,b)=>b.score-a.score).slice(0,5);
  }
  function scenarios(d={},fee=10,areas={}){
    const base={...d}, assumptions=[
      {name:'Conservative',arv:.90,rent:.90,repairs:1.15,expenses:1.10,sale:.90,costs:1.15},
      {name:'Realistic',arv:1,rent:1,repairs:1,expenses:1,sale:1,costs:1},
      {name:'Optimistic',arv:1.05,rent:1.05,repairs:.95,expenses:.95,sale:1.05,costs:.95}
    ];
    return assumptions.map(a=>{
      const x={...base,allExitTerms:{...(base.allExitTerms||{})}};const rehabBase=api.rehabBudget(base,areas).value;x.allExitTerms.rehabOverride=String(rehabBase*a.repairs);
      const scale=(value,factor)=>{const z=n(value);return z===null?value:String(z*factor)};
      x.arv=scale(base.arv,a.arv);x.repairs=scale(rehabBase,a.repairs);x.expenses=scale(base.expenses,a.expenses);x.cashBuyerResale=scale(base.cashBuyerResale,a.sale);x.rentToOwnSale=scale(base.rentToOwnSale,a.sale);
      if(base.rentcast?.rent?.rent!=null)x.rentcast={...base.rentcast,rent:{...base.rentcast.rent,rent:n(base.rentcast.rent.rent)*a.rent}};
      for(const k of ['novationSale','jvProjectProfit','multiRent','strAdr','subdivideSale','groundAnnual','leaseOptionSale','portfolioSale','commercialSale','auctionSale','masterIncome','roomRent','section8Rent','buildSale']) if(x.allExitTerms[k]!=null)x.allExitTerms[k]=scale(x.allExitTerms[k],a.sale);
      for(const k of ['novationCosts','jvCashContribution','multiCost','strCosts','noteCosts','cashoutCosts','subdivideCosts','groundExpenses','portfolioCosts','commercialCost','auctionCosts','masterExpenses','roomExpenses','section8Expenses','landCosts','buildCost','buildOther','exitSellingCosts']) if(x.allExitTerms[k]!=null)x.allExitTerms[k]=scale(x.allExitTerms[k],a.costs);
      return {name:a.name,rows:original(x,fee,areas).concat(addRows(x))};
    });
  }
  const original=api.analyze;
  api.analyze=function(d,fee,areas){return original(d,fee,areas).concat(addRows(d));};
  api.names=api.names.concat(labels);
  api.rankAdditional=rank;
  api.analyzeScenarios=scenarios;
  api.__extended25=true;
  root.OwnerFinanceExitStrategySwitcher={rank,labels};
})(typeof window==='undefined'?globalThis:window);
