"use strict";
(function(root){
 const clean=v=>String(v??"").trim();
 const present=v=>v!==null&&v!==undefined&&clean(v)!=="";
 const count=v=>v===null||v===undefined||v===""?null:(Number.isFinite(Number(v))?Number(v):null);
 function analyzeOpportunity(deal={},sellerLeads=[],riskEngine=null){
  const warnings=[],blockers=[],unknown=[];
  const sellerId=clean(deal.sellerLeadId),linked=sellerId?sellerLeads.filter(s=>clean(s?.id)===sellerId):[];
  const seller=linked.length===1?linked[0]:null;
  let sellerStatus="not linked";
  if(!sellerId)unknown.push("No seller lead is linked to this property");
  else if(linked.length!==1){blockers.push(linked.length?"Seller link is ambiguous or duplicated":"Linked seller lead was not found");sellerStatus="link unresolved";}
  else{
   sellerStatus="linked";
   const checklist=Array.isArray(seller.aiScreening?.qualificationChecklist)?seller.aiScreening.qualificationChecklist:[];
   const ownerAttested=checklist.filter(x=>x?.status==="verified"&&x?.verifiedBy==="owner").length;
   const outstanding=checklist.length-ownerAttested;
   if(outstanding)warnings.push(outstanding+" seller checklist item(s) still need owner review");
   if(!checklist.length)unknown.push("Seller qualification checklist has no recorded items");
   if(clean(seller.address)&&clean(deal.address)&&clean(seller.address).toLowerCase()!==clean(deal.address).toLowerCase())blockers.push("Seller-reported address differs from property address");
   if(clean(seller.price)&&present(deal.asking)&&Number(seller.price)!==Number(deal.asking))warnings.push("Seller-reported asking price differs from property asking price");
  }
  const missingProperty=["address","asking","arv","repairs","rent","expenses"].filter(k=>!present(deal[k]));
  if(missingProperty.length)unknown.push("Property inputs missing: "+missingProperty.join(", "));
  const underwriting=deal.autoUnderwriting||{},underwritingStatus=clean(underwriting.status)||"not started";
  if(!["complete","partial"].includes(underwritingStatus))blockers.push("Property underwriting is not complete");
  else if(underwritingStatus==="partial")warnings.push("Property underwriting is partial; review failed or unavailable sources");
  const risk=riskEngine&&typeof riskEngine.analyzeDeal==="function"?riskEngine.analyzeDeal(deal):null;
  if(!risk)unknown.push("Rule-based deal risk analysis unavailable");
  else{
   if(risk.riskLevel==="high")blockers.push("Deal risk engine reports high risk");
   else if(risk.riskLevel==="medium")warnings.push("Deal risk engine reports moderate risk");
   if(risk.riskLevel==="unknown")unknown.push("Risk analysis has insufficient financial inputs");
   if(Array.isArray(risk.flags))warnings.push(...risk.flags);
  }
  const snapshots=Array.isArray(deal.financingScenarioSnapshots)?deal.financingScenarioSnapshots:[];
  const plan=deal.financePlan||{},comparison=plan.comparison||plan.result||{};
  const scenarios=Array.isArray(comparison.scenarios)?comparison.scenarios:[];
  const hasFinancing=snapshots.length>0||scenarios.length>0;
  const financingComplete=hasFinancing&&(snapshots.some(s=>s?.comparison?.scenarios?.some(x=>x?.complete))||scenarios.some(s=>s?.complete));
  if(!hasFinancing)blockers.push("No saved financing comparison is attached");
  else if(!financingComplete)warnings.push("Financing comparison exists but no scenario is marked complete");
  const coverage=deal.disposition?.buyerCoverage||null;
  let buyerCoverageStatus="unknown — no coverage data";
  let buyerCounts={savedProfiles:null,criteriaMatches:null,completeCriteriaFits:null,strongCriteriaFits:null,documentedOptInCompleteCriteria:null};
  if(coverage){
   buyerCounts={
    savedProfiles:count(coverage.savedBuyerProfiles),
    criteriaMatches:count(coverage.potentialCriteriaMatches),
    completeCriteriaFits:count(coverage.completeCriteriaMatches),
    strongCriteriaFits:count(coverage.strongCriteriaFits),
    documentedOptInCompleteCriteria:count(coverage.activeWithDocumentedOptInAndCompleteCriteria)
   };
   buyerCoverageStatus=buyerCounts.strongCriteriaFits>0?"criteria-fit coverage recorded":buyerCounts.completeCriteriaFits>0?"complete criteria coverage recorded":"coverage recorded; no complete criteria fit recorded";
   if(buyerCounts.completeCriteriaFits===null)unknown.push("Buyer criteria coverage counts are incomplete");
   if(buyerCounts.savedProfiles===0)warnings.push("No saved buyer profiles in the last recorded coverage snapshot");
  }else unknown.push("Buyer coverage has not been recorded for this deal");
  // Consolidated evidence review contributes to workflow readiness, never purchase approval.
  const consolidated=deal.consolidatedDealReview&&typeof deal.consolidatedDealReview==="object"?deal.consolidatedDealReview:null;
  const propertyComparison=deal.propertyRecordComparison||{};
  const crossComparison=deal.propertyEvidenceComparison?.comparison||{};
  const propertyConflicts=Array.isArray(propertyComparison.findings)?propertyComparison.findings.length:0;
  const crossConflicts=Array.isArray(crossComparison.possibleDiscrepancies)?crossComparison.possibleDiscrepancies.length:0;
  const ownerQueue=Array.isArray(deal.propertyVerificationQueue)?deal.propertyVerificationQueue:[];
  const openReviewItems=ownerQueue.filter(x=>!["resolved","accepted_difference","needs_professional"].includes(x?.status)).length;
  const diligenceRecords=deal.diligence?.records||{};
  const diligenceRows=Object.values(diligenceRecords).filter(x=>x&&typeof x==="object");
  const diligenceIssues=diligenceRows.filter(x=>x.status==="issue").length;
  const diligenceOutstanding=diligenceRows.filter(x=>["open","requested","received"].includes(x.status)).length;
  const consolidatedAt=Date.parse(consolidated?.generatedAt||"");
  const evidenceDates=[
   ...((Array.isArray(deal.propertyEvidenceFiles)?deal.propertyEvidenceFiles:[]).flatMap(x=>[x?.addedAt,x?.aiReview?.reviewedAt,x?.aiReview?.review?.reviewedAt])),
   deal.diligence?.marketResearch?.retrievedAt,
   ...diligenceRows.map(x=>x.checkedAt),
   ...ownerQueue.map(x=>x.updatedAt||x.createdAt)
  ].map(x=>Date.parse(x||"")).filter(Number.isFinite);
  const latestEvidenceAt=evidenceDates.length?Math.max(...evidenceDates):null;
  const reviewFreshness=!consolidated?"not built":latestEvidenceAt===null?"cannot determine":consolidatedAt>=latestEvidenceAt?"no newer dated evidence detected":"may be outdated";
  if(!consolidated)warnings.push("Consolidated Deal Review has not been built for this property");
  else if(reviewFreshness==="may be outdated")warnings.push("Consolidated Deal Review may be older than saved evidence; rebuild it");
  else if(reviewFreshness==="cannot determine")unknown.push("Review snapshot freshness cannot be determined from available timestamps");
  if(propertyConflicts||crossConflicts)blockers.push((propertyConflicts+crossConflicts)+" possible document conflict(s) need owner review");
  if(diligenceIssues)blockers.push(diligenceIssues+" due-diligence item(s) recorded as issues");
  if(diligenceOutstanding)warnings.push(diligenceOutstanding+" due-diligence item(s) remain open, requested or received");
  if(openReviewItems)warnings.push(openReviewItems+" owner verification queue item(s) remain unresolved");
  const evidenceReview={status:!consolidated?"not built":reviewFreshness,generatedAt:consolidated?.generatedAt||"",propertyConflicts,crossConflicts,diligenceIssues,diligenceOutstanding,openReviewItems,latestEvidenceAt:latestEvidenceAt===null?null:new Date(latestEvidenceAt).toISOString()};
  // Public research candidates are deliberately excluded: they are not buyer profiles.
  let score=100;
  score-=blockers.length*22;score-=Math.min(unknown.length*7,28);score-=Math.min(warnings.length*3,18);
  if(risk?.riskLevel==="high")score-=20;
  if(risk?.riskLevel==="medium")score-=8;
  if(buyerCounts.strongCriteriaFits>0)score+=4;
  score=Math.max(0,Math.min(100,score));
  const tier=blockers.length?"Needs resolution":score>=75?"Higher review priority":score>=45?"Further diligence":"Low or unknown readiness";
  const stage=blockers.some(x=>/seller link|seller-reported address/i.test(x))?"Resolve seller/property link":blockers.some(x=>/underwriting/i.test(x))?"Complete property underwriting":blockers.some(x=>/financing/i.test(x))?"Complete financing comparison":risk?.riskLevel==="high"?"Resolve high-risk flags":unknown.some(x=>/Buyer coverage/.test(x))?"Buyer coverage unknown":"Owner review";
  return {dealId:clean(deal.id),score,tier,stage,sellerStatus,underwritingStatus,evidenceReview,riskLevel:risk?.riskLevel||"unknown",financingStatus:!hasFinancing?"not recorded":financingComplete?"at least one complete scenario":"incomplete scenarios",buyerCoverageStatus,buyerCounts,blockers:[...new Set(blockers)],warnings:[...new Set(warnings)],unknown:[...new Set(unknown)],interpretation:"Workflow review priority only — not a buy recommendation, profitability conclusion, verified buyer demand, appraisal, financing approval or legal opinion. Public research candidates are not counted as buyers. Documented opt-in and criteria fit do not prove funds, authority or commitment. Owner approval is required for every external action."};
 }
 function rankOpportunities(deals,sellers=[],riskEngine=null){
  return (Array.isArray(deals)?deals:[]).filter(Boolean).map(deal=>({deal,analysis:analyzeOpportunity(deal,sellers,riskEngine)})).sort((a,b)=>b.analysis.score-a.analysis.score||a.analysis.blockers.length-b.analysis.blockers.length||String(a.deal.address||"").localeCompare(String(b.deal.address||"")));
 }
 function nextAction(analysis){
  const has=(pattern,items)=>items.some(x=>pattern.test(x));
  if(analysis.sellerStatus==="link unresolved")return {key:"seller_link",title:"Resolve seller and property link",reason:"The linked seller record is missing, duplicated or inconsistent.",priority:"critical"};
  if(has(/document conflict|diligence item.*issues|high risk/i,analysis.blockers))return {key:"resolve_risk",title:"Review blocking evidence and risk flags",reason:analysis.blockers.slice(0,3).join(" · "),priority:"critical"};
  if(analysis.evidenceReview?.status==="not built"||analysis.evidenceReview?.status==="may be outdated")return {key:"consolidated_review",title:analysis.evidenceReview.status==="not built"?"Build Consolidated Deal Review":"Refresh Consolidated Deal Review",reason:"Bring the latest saved documents, diligence and comparison findings into one review.",priority:"high"};
  if(analysis.underwritingStatus!=="complete")return {key:"underwriting",title:"Complete property underwriting",reason:"Confirm the address and available RentCast/AI screening results; keep unavailable values unknown.",priority:"high"};
  if(analysis.financingStatus!=="at least one complete scenario")return {key:"financing",title:"Complete a financing comparison",reason:"Record and compare the known cash or creative-financing terms.",priority:"high"};
  if(analysis.evidenceReview?.openReviewItems>0)return {key:"owner_review",title:"Review outstanding owner verification items",reason:analysis.evidenceReview.openReviewItems+" owner-review item(s) remain open.",priority:"medium"};
  if(analysis.evidenceReview?.diligenceOutstanding>0)return {key:"diligence",title:"Continue property due diligence",reason:analysis.evidenceReview.diligenceOutstanding+" diligence item(s) remain open, requested or received.",priority:"medium"};
  if(analysis.buyerCoverageStatus.startsWith("unknown"))return {key:"buyer_coverage",title:"Evaluate saved buyer coverage",reason:"Buyer coverage has not been recorded. Public research candidates are not qualified buyers.",priority:"medium"};
  if(analysis.unknown.length)return {key:"confirm_unknowns",title:"Resolve or document unknown information",reason:analysis.unknown.slice(0,3).join(" · "),priority:"medium"};
  if(analysis.warnings.length)return {key:"review_warnings",title:"Review remaining warnings",reason:analysis.warnings.slice(0,3).join(" · "),priority:"medium"};
  return {key:"owner_decision",title:"Review the deal and choose the next step",reason:"No higher-priority workflow issue was identified by the current checks.",priority:"normal"};
 }
 function buildCommandCenter(deals,sellers=[],riskEngine=null){
  // Exclude ambiguous identifiers from task planning.
  const list=Array.isArray(deals)?deals.filter(Boolean):[], frequencies=new Map();
  list.forEach(d=>{const id=clean(d.id);if(id)frequencies.set(id,(frequencies.get(id)||0)+1)});
  const excluded=list.filter(d=>!clean(d.id)||frequencies.get(clean(d.id))!==1);
  const eligible=list.filter(d=>clean(d.id)&&frequencies.get(clean(d.id))===1);
  const ranked=rankOpportunities(eligible,sellers,riskEngine).map(row=>({...row,nextAction:nextAction(row.analysis)}));
  const counts={critical:0,high:0,medium:0,normal:0};
  ranked.forEach(row=>counts[row.nextAction.priority]++);
  return {generatedAt:new Date().toISOString(),total:ranked.length,excludedAmbiguous:excluded.length,counts,items:ranked.slice(0,12),disclaimer:"Internal workflow planning only. These tasks do not verify facts, approve a purchase, establish buyer commitment, or authorize external contact, offers, contracts, signatures or payments. Owner approval remains required."};
 }
 const api={analyzeOpportunity,rankOpportunities,nextAction,buildCommandCenter};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.OwnerFinanceOpportunities=api;
})(typeof window!=="undefined"?window:globalThis);
