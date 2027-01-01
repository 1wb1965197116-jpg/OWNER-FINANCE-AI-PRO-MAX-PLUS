"use strict";
(function(root){
 const STRATEGIES=[
  ["Wholesale / assignment","Contract rights, assignability, buyer price, assignment fee, seller consent and closing costs."],
  ["Double closing","A-to-B and B-to-C prices, two closing statements, transactional funding and all costs."],
  ["Fix and flip","Verified ARV, itemized rehab, contingency, holding, financing, selling and closing costs."],
  ["Buy and hold","Actual rent roll, vacancy, taxes, insurance, utilities, maintenance, management, debt service and reserves."],
  ["BRRR","Acquisition, rehab, stabilized value, refinance LTV, seasoning, DSCR, fees and cash left in deal."],
  ["Owner / seller financing","Seller's payoff, down payment, note amount, rate, amortization, balloon, security and seller approval."],
  ["Subject-to","Existing loan balance, payment, arrears, rate, escrow, due-on-sale exposure, servicer and insurance review. Seller remains liable unless formally released."],
  ["Novation / listing partnership","Title and authority, listing terms, buyer price, seller net, disclosures and written agreement."],
  ["Lease option / rent-to-own","Option price, option fee, rent credit, term, maintenance, default and enforceable documents."],
  ["Vacant land resale / wholesale","Zoning, access, frontage, acreage, utilities, wetlands, flood, easements, survey, title and buyer demand."],
  ["Land seller financing / development","Entitlements, subdivision, engineering, infrastructure, carrying costs, financing, lot absorption and approvals."]
 ];
 const clean=v=>String(v??"").trim();
 const present=v=>v!==undefined&&v!==null&&clean(v)!=="";
 const money=v=>Number.isFinite(Number(v))?new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(Number(v)):"Unknown";
 const field=(label,v,unit)=>label+": "+(present(v)?clean(v)+(unit||""):"Unknown — not entered.");
 const safeDate=v=>present(v)?clean(v):"Not recorded";
 function build(d,ctx){
  d=d||{};ctx=ctx||{};
  const rows=[
   ["Property address",d.address],["Property type",d.propertyType],["Property profile / use",d.profile],["Deal stage",d.status],["Intake source",d.intakeSource||d.source],["Proposed strategy",d.strategy],
   ["Asking / purchase price",d.asking],["Estimated after-repair value (ARV)",d.arv],["Owner-verified ARV",d.ownerVerifiedArv??d.verifiedArv],["Repairs / rehab",d.repairs],["Closing costs",d.closing],
   ["Monthly rent",d.rent],["Monthly operating expenses entered",d.expenses],["Down payment",d.down],["Interest rate",d.rate,present(d.rate)?"%":""],["Loan term",d.years,present(d.years)?" years":""],["Balloon terms",d.balloon],
   ["Bedrooms",d.bedrooms],["Bathrooms",d.bathrooms],["Square footage",d.squareFootage],["Acreage",d.acres],["Unit count",d.units]
  ];
  const known=rows.filter(x=>present(x[1]));
  const missing=rows.filter(x=>!present(x[1]));
  const p=present(d.asking)?Number(d.asking):null, arv=present(d.arv)?Number(d.arv):null,rep=present(d.repairs)?Number(d.repairs):null,cl=present(d.closing)?Number(d.closing):null;
  const rent=present(d.rent)?Number(d.rent):null, down=present(d.down)?Number(d.down):null, rate=present(d.rate)?Number(d.rate):null, years=present(d.years)?Number(d.years):30, expenses=present(d.expenses)?Number(d.expenses):null;
  const out=["PRELIMINARY DEAL WRITE-UP","Generated from the property record currently saved in Owner Finance AI Pro Max Plus.","","1. DEAL AT A GLANCE",
   "Address: "+(present(d.address)?clean(d.address):"Not entered — property identity/location must be supplied."),
   "Stage: "+(present(d.status)?clean(d.status):"Not set."),
   "Strategy: "+(present(d.strategy)?clean(d.strategy):"Not selected. The exits below remain available for review."),
   "Source: "+(present(d.intakeSource||d.source)?clean(d.intakeSource||d.source):"Not recorded."),
   "Created: "+safeDate(d.created),
   "This is a working acquisition write-up, not an appraisal, inspection, title report, financing approval, legal opinion or offer."];
  out.push("","2. INFORMATION AVAILABLE");
  if(known.length)known.forEach(x=>out.push(field(x[0],x[1],x[2])));
  else out.push("No property-specific financial or physical details have been entered yet.");
  out.push("","3. PRELIMINARY NUMBERS");
  if(p!==null)out.push("Purchase price entered: "+money(p));else out.push("Purchase price: Unknown.");
  if(arv!==null)out.push("ARV entered: "+money(arv)+" (estimate unless separately owner-verified and supported).");else out.push("ARV: Unknown.");
  if(p!==null&&arv!==null&&rep!==null&&cl!==null)out.push("Preliminary gross spread before financing, holding, selling costs, taxes and other unentered costs: "+money(arv-p-rep-cl)+".");
  else out.push("Gross resale spread: Not calculated because one or more of purchase price, ARV, repairs or closing costs is missing.");
  if(p!==null&&down!==null&&rep!==null&&cl!==null)out.push("Known initial cash subtotal (down payment + entered repairs + entered closing costs): "+money(down+rep+cl)+". This is not a complete cash-to-close figure unless all other costs are entered.");
  else out.push("Complete cash-to-close: Unknown. Enter down payment, repairs, closing costs, arrears, lender fees, reserves, holding costs and other cash uses.");
  if(p!==null&&down!==null&&rate!==null&&years>0&&expenses!==null&&rent!==null){
   const loan=Math.max(0,p-down),m=rate/1200,n=years*12,payment=m?loan*m/(1-Math.pow(1+m,-n)):loan/n,monthly=payment+expenses;
   out.push("Illustrative loan amount: "+money(loan)+". Estimated principal and interest: "+money(payment)+"/month. Entered expenses: "+money(expenses)+"/month. Preliminary monthly cash flow before any omitted costs: "+money(rent-monthly)+"/month.");
   out.push("Preliminary NOI before debt service: "+money(rent-expenses)+"/month. DSCR using NOI divided by principal-and-interest only: "+(payment>0?((rent-expenses)/payment).toFixed(2)+"x":"Not calculated")+". This is only as complete as the entered operating expenses; missing taxes, insurance, vacancy, maintenance, management or other costs can materially reduce DSCR.");
  }else out.push("Monthly cash flow / debt service: Not calculated as a complete result. Required inputs include price, down payment, interest rate, term, rent and operating expenses.");
  const fundingMode=clean(d.financingMode||"").toLowerCase();
  if(fundingMode)out.push("Selected acquisition funding method: "+({cash:"All cash — no acquisition loan",loan:"New lender loan",seller:"Seller carryback / seller financing","subject-to":"Existing loan remains in seller name (subject-to)",hybrid:"Hybrid / multiple funding sources",unknown:"Not decided / not verified"}[fundingMode]||clean(d.financingMode))+". This is an intake selection, not proof of funds, lender approval or seller agreement.");
  if((fundingMode==="cash"||(!fundingMode&&String(d.strategy||"").toLowerCase().includes("cash")))&&down!==null&&(down>0||rate!==null)){
   const loan=Math.max(0,(p??0)-down),m=rate===null?null:rate/1200,n=years*12,pi=m===null?null:(m?loan*m/(1-Math.pow(1+m,-n)):loan/n);
   out.push("FINANCING CONSISTENCY WARNING: The selected strategy is Cash purchase, but the saved down payment / interest-rate inputs imply a possible financed scenario. These assumptions conflict; neither financing nor cash availability is verified.");
   out.push("Separate all-cash scenario: acquisition debt and principal/interest payment are $0; monthly operating result before omitted costs is "+(rent!==null&&expenses!==null?money(rent-expenses)+"/month":"Unknown because rent or expenses are missing")+". Cash required must include the full purchase price plus repairs, closing costs, reserves and other uses, less only documented credits or funding.");
   out.push("Separate hypothetical financed scenario: "+(p!==null&&down!==null&&rate!==null?money(loan)+" loan at "+clean(d.rate)+"% for "+years+" years; estimated principal and interest "+money(pi)+"/month. This is a mathematical illustration only, not a lender quote, approval or confirmed loan structure.":"Loan amount/payment cannot be calculated until price, down payment, rate and term are entered."));
  }
  if(d.metrics&&present(d.metrics.cash))out.push("App calculator's displayed cash figure: "+money(d.metrics.cash)+"; treat as a partial estimate if any cost inputs above are blank.");
  out.push("","4. FINANCING AND BACKEND FUNDING");
  const plan=d.initialCashPlan||d.cashPlan||d.backendFunding||{};
  const fundingKeys=[["Seller carryback",plan.sellerCarrybackAmount??d.sellerCarrybackAmount],["Repairs financed / deferred",plan.backendRepairsFinanced??d.backendRepairsFinanced],["Closing costs financed",plan.backendClosingFinanced??d.backendClosingFinanced],["Arrears financed",plan.backendArrearsFinanced??d.backendArrearsFinanced],["Contractor deferred amount",plan.contractorDeferredAmount??d.contractorDeferredAmount],["Buyer cash contribution",plan.buyerCashContribution??d.buyerCashContribution]];
  if(fundingKeys.some(x=>present(x[1])))fundingKeys.forEach(x=>out.push(field(x[0],x[1])));
  else out.push("No documented backend funding amounts are saved. Possible structures to investigate include seller carryback, lender financing, rehab financing, contractor deferral, partner capital and a properly documented second lien. None is committed or assumed available.");
  out.push("Backend financing is debt or deferred payment, not free money. Include repayment, lien priority, fees, maturity, consent and closing treatment; do not count the same source twice.");
  out.push("","5. CALCULATED EXIT SCENARIOS");
  const scenarios=Array.isArray(ctx.derivedExits)?ctx.derivedExits:[];
  if(scenarios.length){
   scenarios.forEach(r=>{
    const value=r.profit===null||r.profit===undefined?"Unknown — missing "+(Array.isArray(r.missing)?r.missing.join(", "):"required inputs"):money(r.profit)+" "+clean(r.unit||"estimated");
    out.push(clean(r.label)+": "+value+".");
    if(present(r.days))out.push("  Estimated time: "+clean(r.days)+" days.");
    if(present(r.basis))out.push("  Calculation basis: "+clean(r.basis)+".");
   });
   out.push("These are preliminary engine calculations from entered values and available estimates, not verified profit or guaranteed proceeds. Monthly cash flow, one-time profit and BRRR cash recovery are different measures and must not be ranked as if equivalent.");
  }else out.push("No calculated exit engine data was supplied. Exit scenarios remain unknown until the required inputs are entered.");
  out.push("","6. EXIT STRATEGIES TO UNDERWRITE");
  STRATEGIES.forEach(([name,need])=>out.push(name+" — "+need));
  out.push("No exit is declared the winner until the property-specific inputs and costs are sufficient for a fair comparison.");
  out.push("","7. SELLER, BUYER AND TRANSACTION STATUS");
  const s=ctx.seller||null;
  out.push("Seller record: "+(s?"Linked seller record exists; statements and contact details require verification.":"No linked seller record found."));
  if(s){out.push(field("Seller name",s.name),field("Seller asking price",s.price),field("Seller financing statement",s.finance),field("Seller notes",s.notes), "Contact permission: "+(s.permission?"Recorded as "+clean(s.permission):"Not established; do not contact until confirmed."));}
  const offers=Array.isArray(ctx.offers)?ctx.offers:[];
  out.push("Buyer offers recorded: "+offers.length+".");
  if(offers.length){offers.forEach((o,i)=>out.push((i+1)+". "+clean(o.buyer||"Buyer not named")+" — "+(present(o.price)?money(o.price):"price unknown")+"; status "+clean(o.status||"not set")+"; terms "+clean(o.terms||"not recorded")));out.push("Recorded offers are not treated as accepted or funded. No buyer commitment is assumed from a draft or unaccepted offer.");}
  else out.push("No buyer offers are recorded. No buyer commitment is assumed.");
  out.push("","8. DUE DILIGENCE AND RISKS");
  const risks=[];
  if(!present(d.address))risks.push("Property address and parcel identity missing.");
  if(!present(d.ownerVerifiedArv??d.verifiedArv))risks.push("Owner-verified ARV not present; do not treat a third-party estimate as verified value.");
  if(!present(d.repairs))risks.push("Repair scope and contractor pricing missing.");
  if(!present(d.rent))risks.push("Actual rent roll / lease evidence missing.");
  if(!present(d.expenses))risks.push("Operating expenses, including taxes, insurance, HOA, utilities, maintenance, vacancy and management, are incomplete.");
  if(!present(d.asking))risks.push("Purchase price or seller terms missing.");
  risks.push("Title, liens, taxes, permits, zoning, occupancy, condition, insurance and legal authority require source-document and professional review.");
  if(String(d.strategy||"").toLowerCase().includes("subject"))risks.push("Subject-to requires due-on-sale, servicer, existing-loan, escrow, insurance and legal review. Seller remains liable on the original loan unless formally released.");
  risks.forEach((x,i)=>out.push((i+1)+". "+x));
  out.push("","9. NEXT ACTION PLAN");
  const tasks=[];
  if(!present(d.address))tasks.push("Enter the full property address and confirm parcel identity.");
  if(!present(d.asking))tasks.push("Obtain the seller's written asking price and proposed terms.");
  if(!present(d.arv))tasks.push("Build an ARV from verified comparable sales; label the result as an estimate until reviewed.");
  if(!present(d.repairs))tasks.push("Obtain an itemized repair scope and contractor bids.");
  if(!present(d.rent))tasks.push("Obtain leases, rent roll and payment history if income property.");
  if(!present(d.expenses))tasks.push("Collect tax bill, insurance quote, HOA, utilities and operating expenses.");
  tasks.push("Review title, liens, ownership/authority, zoning, permits, occupancy and property condition.");
  tasks.push("Run every feasible exit with a complete cash-to-close and backend funding stack; remove double counting.");
  tasks.push("Owner reviews and approves any offer, contact, contract or transaction step.");
  tasks.forEach((x,i)=>out.push((i+1)+". "+x));
  out.push("","10. OWNER DECISIONS");
  out.push("Confirm target purchase price and maximum cash exposure; select which financing structures may be explored; choose which exit(s) to model; approve any seller/buyer contact; and decide whether the record is complete enough to proceed to professional diligence.");
  out.push("","DATA QUALITY");
  out.push("Known entered fields: "+known.length+". Missing fields in the standard property profile: "+missing.length+". Blank values were not invented or treated as verified zeros.");
  out.push("Source record snapshot: "+safeDate(d.updatedAt||d.created)+". Re-run this write-up after updating the deal.");
  return out.join("\n");
 }
 root.OwnerFinanceDealWriteup={build,strategies:STRATEGIES};
})(typeof window==="undefined"?globalThis:window);
