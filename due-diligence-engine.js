"use strict";
(function(root){
 const STATUSES=["open","requested","received","owner_reviewed","issue","not_applicable"];
 const LABELS={open:"Not started",requested:"Requested",received:"Received",owner_reviewed:"Owner reviewed",issue:"Issue found",not_applicable:"Not applicable"};
 function normalizeRecord(raw={}){
  if(raw===true)raw={status:"owner_reviewed"};
  const status=STATUSES.includes(raw.status)?raw.status:"open";
  return {status,sourceName:String(raw.sourceName||"").slice(0,180),sourceUrl:String(raw.sourceUrl||"").slice(0,1000),checkedAt:String(raw.checkedAt||"").slice(0,40),notes:String(raw.notes||"").slice(0,3000),documentReferences:(Array.isArray(raw.documentReferences)?raw.documentReferences:[]).slice(0,12).map(x=>({id:String(x.id||"").slice(0,128),dealId:String(x.dealId||"").slice(0,128),category:String(x.category||"").slice(0,60),sellerLeadId:String(x.sellerLeadId||"").slice(0,128),qualificationItemKey:String(x.qualificationItemKey||"").slice(0,100),fileName:String(x.fileName||"").slice(0,180),storage:String(x.storage||"").slice(0,20),addedAt:String(x.addedAt||"").slice(0,40),aiReviewAt:String(x.aiReviewAt||"").slice(0,40),aiSummary:String(x.aiSummary||"").slice(0,700)})).filter(x=>x.id)};
 }
 function suggestDiligenceItem(groups,category,documentType=""){
 const keys={title:"0-1",tax:"2-0",insurance:"2-1",lease:"2-3",inspection:"1-0",zoning:"1-3",environmental:"1-4",financing:"3-2",closing:"3-5"};
 let key=keys[String(category||"").toLowerCase().trim()]||"";
 if(!key){const type=String(documentType||"").toLowerCase();const rules=[[/title|deed/,"0-1"],[/lien|mortgage/,"0-2"],[/tax/,"2-0"],[/insurance/,"2-1"],[/lease|rent roll/,"2-3"],[/inspection|condition/,"1-0"],[/zoning/,"1-3"],[/permit|code/,"1-2"],[/environment|flood/,"1-4"],[/financ/,"3-2"],[/closing/,"3-5"]];key=rules.find(x=>x[0].test(type))?.[1]||"";}
 if(!key)return null;const [gi,ii]=key.split("-").map(Number),g=groups?.[gi],label=g?.[1]?.[ii];return label?{key,label,group:g[0],reason:"Suggested from document category/type; owner confirmation required."}:null;
}
 function summarize(groups,records={}){
  const rows=[];let counts={open:0,requested:0,received:0,owner_reviewed:0,issue:0,not_applicable:0};
  (Array.isArray(groups)?groups:[]).forEach((g,gi)=>(Array.isArray(g[1])?g[1]:[]).forEach((label,i)=>{
   const key=gi+"-"+i,record=normalizeRecord(records[key]||((records.checks||{})[key]?{status:"owner_reviewed"}:{}));
   counts[record.status]++;rows.push({key,group:String(g[0]||""),label:String(label),...record});
  }));
  const applicable=rows.filter(x=>x.status!=="not_applicable"),complete=applicable.filter(x=>x.status==="owner_reviewed").length;
  const issues=rows.filter(x=>x.status==="issue"),missing=rows.filter(x=>x.status==="open"||x.status==="requested"||x.status==="received");
  return {rows,counts,total:rows.length,applicable:applicable.length,complete,issues,missing,completionPercent:applicable.length?Math.round(complete/applicable.length*100):0,gate:issues.length?"Issues recorded":missing.length?"Diligence outstanding":"Owner review recorded — professional verification still required",disclaimer:"This register records owner-entered workflow status only. It does not independently verify source documents, ownership, title, legal compliance, market value, rent, condition, insurance, financing or any third-party statement."};
 }
 function buildReport(address,summary,createdAt=new Date().toISOString()){
  const lines=["PROPERTY DUE-DILIGENCE REVIEW", "Property: "+(address||"Address not entered"),"Generated: "+createdAt,"Overall: "+summary.gate,"Owner-review completion: "+summary.complete+" / "+summary.applicable+" applicable items ("+summary.completionPercent+"%)","Status counts: "+Object.entries(summary.counts).map(([k,v])=>LABELS[k]+": "+v).join(" | "),"","ITEM REGISTER"];
  summary.rows.forEach(x=>{lines.push("["+LABELS[x.status]+"] "+x.group+" — "+x.label);if(x.sourceName)lines.push("  Source: "+x.sourceName);if(x.sourceUrl)lines.push("  Source URL: "+x.sourceUrl);if(x.checkedAt)lines.push("  Checked date: "+x.checkedAt);if(x.notes)lines.push("  Notes: "+x.notes)});
  lines.push("","LIMITATIONS",summary.disclaimer,"This report is not an appraisal, title report, inspection, legal opinion, financing approval, or recommendation to purchase.");
  return lines.join("\n");
 }
 function normalizeMarketResearch(raw={}){
  const cleanSet=(set)=>set&&typeof set==="object"?{value:Number(set.value??set.rent??set.price)||0,rangeLow:Number(set.rangeLow??set.rentRangeLow??set.priceRangeLow)||0,rangeHigh:Number(set.rangeHigh??set.rentRangeHigh??set.priceRangeHigh)||0,comparables:(Array.isArray(set.comparables)?set.comparables:[]).slice(0,5).map(x=>({formattedAddress:String(x.formattedAddress||"").slice(0,300),price:Number(x.price)||0,rent:Number(x.rent)||0,bedrooms:x.bedrooms??null,bathrooms:x.bathrooms??null,squareFootage:x.squareFootage??null,distance:x.distance??null,correlation:x.correlation??null,status:String(x.status||"").slice(0,80),lastSeenDate:String(x.lastSeenDate||"").slice(0,40)}))}:null;
  return {source:String(raw.source||"").slice(0,80),retrievedAt:String(raw.retrievedAt||"").slice(0,40),addressAtResearch:String(raw.addressAtResearch||"").slice(0,300),notice:String(raw.notice||"").slice(0,500),rent:cleanSet(raw.rent),value:cleanSet(raw.value)};
 }
 function attachEvidenceReference(raw,evidence,sellerLeadId,qualificationItemKey){
  const record=normalizeRecord(raw||{}),ev=evidence||{};
  const id=String(ev.id||"").trim();if(!id)throw new Error("A saved evidence ID is required.");
  if(record.documentReferences.some(x=>x.id===id))return record;
  if(record.documentReferences.length>=12)throw new Error("This diligence item already has 12 linked documents.");
  const review=ev.aiReview||{};
  record.documentReferences.push({id,sellerLeadId:String(sellerLeadId||"").slice(0,128),qualificationItemKey:String(qualificationItemKey||"").slice(0,100),fileName:String(ev.fileName||ev.name||"Evidence file").slice(0,180),storage:String(ev.storage||"").slice(0,20),addedAt:String(ev.addedAt||"").slice(0,40),aiReviewAt:String(review.reviewedAt||"").slice(0,40),aiSummary:String(review.review?.summary||"").slice(0,700)});
  if(record.status==="open"||record.status==="requested")record.status="received";
  if(!record.sourceName)record.sourceName=String(ev.fileName||ev.name||"Seller evidence document").slice(0,180);
  const note="Attached seller evidence: "+String(ev.fileName||ev.name||"Evidence file")+". Attachment records receipt only; owner must inspect the original. "+(review.review?.summary?"AI reading summary (unverified): "+String(review.review.summary).slice(0,500):"No saved AI reading summary.");
  record.notes=(record.notes?record.notes+"\n":"")+note;
  record.notes=record.notes.slice(0,3000);
  return record;
 }

 function attachPropertyEvidenceReference(raw,evidence,dealId,category){
  const record=normalizeRecord(raw||{}),ev=evidence||{},id=String(ev.id||"").trim();
  if(!id)throw new Error("A saved property document ID is required.");
  if(record.documentReferences.some(x=>x.id===id))return record;
  if(record.documentReferences.length>=12)throw new Error("This diligence item already has 12 linked documents.");
  const review=ev.aiReview||{},reviewAt=String(review.reviewedAt||"").slice(0,40),summary=String(review.summary||"").slice(0,700);
  record.documentReferences.push({id,dealId:String(dealId||"").slice(0,128),category:String(category||"other").slice(0,60),fileName:String(ev.fileName||"Property document").slice(0,180),storage:"cloud",addedAt:String(ev.addedAt||"").slice(0,40),aiReviewAt:reviewAt,aiSummary:summary});
  if(record.status==="open"||record.status==="requested")record.status="received";
  if(!record.sourceName)record.sourceName=String(ev.fileName||"Property document").slice(0,180);
  const note="Attached property document: "+String(ev.fileName||"Property document")+". Receipt only; owner must inspect the original. No authentication or independent verification is implied."+(summary?" AI reading summary (unverified): "+summary:"");
  record.notes=(record.notes?record.notes+"\\n":"")+note;record.notes=record.notes.slice(0,3000);return record;
 }

 function normalizePropertyDocumentReview(raw={}){
  const arr=(v,n=12)=>Array.isArray(v)?v.slice(0,n).map(x=>String(x||"").slice(0,500)).filter(Boolean):[];
  const fields=Array.isArray(raw.extractedFields)?raw.extractedFields.slice(0,30).map(x=>({field:String(x.field||"").slice(0,100),value:String(x.value||"").slice(0,500),sourceText:String(x.sourceText||"").slice(0,500),page:Number.isInteger(x.page)&&x.page>0?x.page:null,confidence:["high","medium","low","unclear"].includes(x.confidence)?x.confidence:"unclear"})).filter(x=>x.field||x.value):[];
  return {summary:String(raw.summary||"").slice(0,1600),documentType:String(raw.documentType||"").slice(0,100),extractedFields:fields,dates:arr(raw.dates,20),amounts:arr(raw.amounts,20),parcelIdentifiers:arr(raw.parcelIdentifiers,12),parties:arr(raw.parties,12),propertyReferences:arr(raw.propertyReferences,12),terms:arr(raw.terms,20),possibleInconsistencies:arr(raw.possibleInconsistencies,20),missingInformation:arr(raw.missingInformation,20),ownerQuestions:arr(raw.ownerQuestions,20),limitations:arr(raw.limitations,12),reviewedAt:String(raw.reviewedAt||"").slice(0,40),model:String(raw.model||"").slice(0,80),status:"ai_read_unverified"};
 }


 function buildConsolidatedDealReview(deal,groups){
  const d=deal&&typeof deal==="object"?deal:{},docs=Array.isArray(d.propertyEvidenceFiles)?d.propertyEvidenceFiles:[],records=d.diligence?.records||{},diligence=summarize(Array.isArray(groups)?groups:[],records),queue=Array.isArray(d.propertyVerificationQueue)?d.propertyVerificationQueue:[],cross=d.propertyEvidenceComparison?.comparison||{},field=d.propertyRecordComparison||{},publicResearch=d.publicRecordResearch||{},parcel=publicResearch.stateParcelLookup||{},market=d.diligence?.marketResearch||{},comparables=[...(market.rent?.comparables||[]),...(market.value?.comparables||[])];
  const crossFindings=Array.isArray(cross.possibleDiscrepancies)?cross.possibleDiscrepancies.length:0,fieldFindings=Array.isArray(field.findings)?field.findings.length:0,publicCandidates=Array.isArray(publicResearch.results)?publicResearch.results.length:0,retrievedPages=Array.isArray(publicResearch.retrievedPages)?publicResearch.retrievedPages.length:0,parcelCandidates=Array.isArray(parcel.features)?parcel.features.length:0;
  const rows=[
   {key:"underwriting",label:"Automatic underwriting",status:d.autoUnderwriting?.status||"not_started",detail:String(d.autoUnderwriting?.message||"No underwriting result saved.")},
   {key:"documents",label:"Property documents",status:docs.length+" uploaded",detail:docs.length+" original document(s); "+docs.filter(x=>x.aiReview||x.aiReading).length+" have a saved AI reading. AI readings are unverified."},
   {key:"cross_document",label:"Cross-document comparison",status:d.propertyEvidenceComparison?"completed":"not_run",detail:crossFindings+" possible discrepancy(ies); "+(Array.isArray(cross.ownerQuestions)?cross.ownerQuestions.length:0)+" owner question(s). AI findings only."},
   {key:"property_fields",label:"Document vs property details",status:d.propertyRecordComparison?"completed":"not_run",detail:fieldFindings+" possible field mismatch(es); "+(Array.isArray(field.uncompared)?field.uncompared.length:0)+" item(s) not safely compared."},
   {key:"public_records",label:"Public-record research",status:publicCandidates+" source candidates",detail:retrievedPages+" webpage snapshot(s); "+parcelCandidates+" NJ parcel candidate(s). Source discovery and parcel matches remain unverified."},
   {key:"diligence",label:"Due-diligence register",status:diligence.gate,detail:diligence.complete+" of "+diligence.applicable+" applicable items owner-reviewed; "+diligence.issues.length+" issue(s); "+diligence.missing.length+" outstanding."},
   {key:"comparables",label:"Comparable evidence",status:comparables.length+" comparables",detail:"RentCast research saved: "+(market.retrievedAt||"not retrieved")+". Provider comparables are estimates, not verified sales or leases."},
   {key:"owner_queue",label:"Owner verification queue",status:queue.length+" items",detail:queue.filter(x=>x.status==="open").length+" open; "+queue.filter(x=>x.status==="investigating").length+" investigating; "+queue.filter(x=>["resolved","accepted_difference","needs_professional"].includes(x.status)).length+" owner decisions."}
  ];
  const flags=[];
  if(d.autoUnderwriting?.status!=="complete")flags.push("Automatic underwriting is not marked complete.");
  if(docs.some(x=>!x.aiReview&&!x.aiReading))flags.push("One or more uploaded documents have no saved AI reading.");
  if(crossFindings||fieldFindings)flags.push("Possible document conflicts require inspection of original sources.");
  if(diligence.issues.length)flags.push(diligence.issues.length+" diligence item(s) are recorded as issues.");
  if(diligence.missing.length)flags.push(diligence.missing.length+" diligence item(s) remain open, requested or received.");
  if(publicCandidates||retrievedPages||parcelCandidates)flags.push("Public-record results are research leads, not independently verified records.");
  if(!docs.length)flags.push("No property documents are currently linked to this property.");
  return {generatedAt:new Date().toISOString(),address:String(d.address||""),status:"owner_review_snapshot",rows,flags,counts:{documents:docs.length,crossDocumentFindings:crossFindings,propertyFieldFindings:fieldFindings,publicSourceCandidates:publicCandidates,retrievedPages,parcelCandidates,diligenceComplete:diligence.complete,diligenceApplicable:diligence.applicable,queueItems:queue.length,comparables:comparables.length},disclaimer:"Consolidated workflow snapshot only. It combines saved app data and unverified provider/AI research. It is not a title report, appraisal, inspection, legal opinion, verified public-record search, financing approval or recommendation to purchase. No source records, property values, diligence statuses, seller/buyer contacts, offers, contracts or money movements are changed."};
 }

 function compareDocumentsToProperty(deal,evidence){
  const d=deal&&typeof deal==="object"?deal:{},docs=Array.isArray(evidence)?evidence:[];
  const targets=[
   {key:"address",labels:["property address","subject property address","site address"],value:d.address,kind:"text"},
   {key:"asking",labels:["asking price","purchase price","contract price","sale price"],value:d.asking,kind:"amount"},
   {key:"arv",labels:["after repair value","arv","estimated after repair value"],value:d.arv,kind:"amount"},
   {key:"rent",labels:["monthly rent","monthly rental income","total monthly rent"],value:d.rent,kind:"amount"},
   {key:"parcelId",labels:["parcel id","parcel number","apn","assessor parcel number","tax parcel id"],value:d.parcelProfile?.parcelId,kind:"identifier"}
  ];
  const normalizeText=v=>String(v??"").toLowerCase().replace(/[^a-z0-9]/g,"");
  const parseAmount=v=>{const s=String(v??"").trim();if(!s||/[\/]|\b(annual(?:ized)?|yearly|weekly|daily|per unit|per year|per annum)\b/i.test(s))return null;const m=s.match(/-?\s*\$?\s*\d[\d,]*(?:\.\d{1,2})?/);if(!m)return null;const n=Number(m[0].replace(/[$,\s]/g,""));return Number.isFinite(n)?n:null};
  const findings=[],matches=[],uncompared=[];
  for(const doc of docs){
   const review=doc?.aiReview?.review||doc?.aiReview||{};
   const fields=Array.isArray(review.extractedFields)?review.extractedFields:[];
   for(const field of fields){
    const label=normalizeText(field.field),target=targets.find(t=>t.labels.some(x=>normalizeText(x)===label));
    if(!target){uncompared.push({fileName:String(doc.fileName||"Property document"),field:String(field.field||""),value:String(field.value||""),reason:"No matching saved property field or exact field meaning."});continue}
    if(target.value===undefined||target.value===null||String(target.value).trim()===""){uncompared.push({fileName:String(doc.fileName||"Property document"),field:String(field.field||""),value:String(field.value||""),propertyField:target.key,reason:"The corresponding saved property value is blank."});continue}
    let same=false,comparable=true;
    if(target.kind==="amount"){const a=parseAmount(field.value),b=parseAmount(target.value);comparable=a!==null&&b!==null;same=comparable&&Math.abs(a-b)<0.005}
    else {const a=normalizeText(field.value),b=normalizeText(target.value);comparable=!!a&&!!b;same=comparable&&a===b}
    const item={documentId:String(doc.id||""),propertyField:target.key,documentField:String(field.field||""),documentValue:String(field.value||""),propertyValue:String(target.value),fileName:String(doc.fileName||"Property document"),sourceText:String(field.sourceText||""),confidence:["high","medium","low","unclear"].includes(field.confidence)?field.confidence:"unclear",comparisonBasis:target.kind==="amount"?"Numeric amount only; period, unit and document meaning must be checked manually.":"Normalized text comparison only.",status:!comparable?"not_comparable":same?"same_value":"possible_mismatch"};
    if(!comparable)uncompared.push({...item,reason:"Values could not be compared safely."});else if(same)matches.push(item);else findings.push(item);
   }
  }
  return {generatedAt:new Date().toISOString(),status:"owner_review_required",findings,matches,uncompared,disclaimer:"This is a deterministic comparison of unverified AI-extracted text against owner-entered property fields. It is not document authentication, parcel verification, proof of a discrepancy, or a determination of which value is correct. Amount comparisons do not establish matching periods, units or legal meaning. No property values, source documents or diligence statuses were changed."};
 }

 const api={STATUSES,LABELS,normalizeRecord,normalizeMarketResearch,normalizePropertyDocumentReview,compareDocumentsToProperty,buildConsolidatedDealReview,suggestDiligenceItem,attachEvidenceReference,attachPropertyEvidenceReference,summarize,buildReport};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.OwnerFinanceDiligence=api;
})(typeof window!=="undefined"?window:globalThis);
