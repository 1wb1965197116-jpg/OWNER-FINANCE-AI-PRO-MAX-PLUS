"use strict";
(function(root){
 const STATUSES=Object.freeze(["open","investigating","resolved","accepted_difference","needs_professional"]);
 const LABELS=Object.freeze({open:"Open",investigating:"Investigating",resolved:"Owner marked resolved",accepted_difference:"Owner accepted difference",needs_professional:"Needs professional"});
 const clean=(v,n=1200)=>String(v??"").trim().slice(0,n);
 const arr=v=>Array.isArray(v)?v:[];
 function normalizeQueue(value){return arr(value).filter(x=>x&&typeof x==="object"&&clean(x.id,128)&&STATUSES.includes(x.status)).map(x=>({...x,title:clean(x.title,240),detail:clean(x.detail,2400),status:x.status,evidence:arr(x.evidence).slice(0,20).map(e=>({fileName:clean(e.fileName,240),field:clean(e.field,160),value:clean(e.value,500),supportingText:clean(e.supportingText,1200),documentId:clean(e.documentId,128),sourceUrl:clean(e.sourceUrl,1000),domain:clean(e.domain,255),sourceCategory:clean(e.sourceCategory,120),authoritySignal:clean(e.authoritySignal,160),retrievedAt:clean(e.retrievedAt,80)})),ownerNotes:clean(x.ownerNotes,3000),resolutionReason:clean(x.resolutionReason,2000),reviewedBy:clean(x.reviewedBy,160)})).slice(0,250)}
 function fingerprint(x){return [x.kind,x.title,...arr(x.evidence).map(e=>e.sourceUrl||e.fileName+"|"+e.field)].join("|").toLowerCase().replace(/\s+/g," ").slice(0,1800)}
 function addFromComparison(report,existing,now=new Date().toISOString(),makeId=()=>((root.crypto&&root.crypto.randomUUID)?root.crypto.randomUUID():"vq-"+Date.now()+"-"+Math.random().toString(36).slice(2,10))){
  const queue=normalizeQueue(existing),known=new Set(queue.map(fingerprint)),c=report?.comparison||{},candidates=[];
  for(const x of arr(c.possibleDiscrepancies))candidates.push({kind:"possible_discrepancy",title:clean(x.topic||"Possible document discrepancy",240),detail:clean(x.details||"",2400),evidence:arr(x.sources).map(s=>({fileName:s.fileName,field:s.field,value:s.value,supportingText:s.supportingText,documentId:s.documentId}))});
  for(const x of arr(c.ownerQuestions))candidates.push({kind:"owner_question",title:clean(typeof x==="string"?x:x.question||x.title||"Owner question",240),detail:clean(typeof x==="string"?"":x.detail||x.context||"",2400),evidence:arr(x.sources)});
  for(const x of arr(c.professionalFollowUps))candidates.push({kind:"professional_follow_up",title:clean(typeof x==="string"?x:x.title||x.question||"Professional follow-up",240),detail:clean(typeof x==="string"?"":x.detail||x.reason||"",2400),evidence:arr(x.sources)});
  for(const x of arr(c.missingOrUncompared))candidates.push({kind:"missing_or_uncompared",title:clean(typeof x==="string"?x:x.fileName||x.title||"Missing evidence",240),detail:clean(typeof x==="string"?"":x.reason||x.detail||"",2400),evidence:arr(x.sources)});
  let added=0;
  for(const cnd of candidates){if(!cnd.title)continue;const item={id:clean(makeId(),128),kind:cnd.kind,title:cnd.title,detail:cnd.detail,status:"open",evidence:arr(cnd.evidence).slice(0,20).map(e=>({fileName:clean(e.fileName,240),field:clean(e.field,160),value:clean(e.value,500),supportingText:clean(e.supportingText,1200),documentId:clean(e.documentId,128)})),ownerNotes:"",resolutionReason:"",reviewedBy:"",createdAt:now,updatedAt:now,sourceReportGeneratedAt:clean(report?.generatedAt,80),ownerDecisionOnly:true};const fp=fingerprint(item);if(known.has(fp))continue;known.add(fp);queue.push(item);added++}
  return {queue:queue.slice(-250),added};
 }
 function addPublicRecordSources(research,existing,now=new Date().toISOString(),makeId=()=>((root.crypto&&root.crypto.randomUUID)?root.crypto.randomUUID():"vq-"+Date.now()+"-"+Math.random().toString(36).slice(2,10))){
  const queue=normalizeQueue(existing),known=new Set(queue.map(fingerprint)),candidates=arr(research?.results);let added=0;
  for(const source of candidates){const url=clean(source.url,1000);if(!/^https?:\\/\\//i.test(url))continue;const title=clean(source.title||"Public-record source candidate",240),category=clean(source.category||"general",120),domain=clean(source.domain||"",255),signal=clean(source.authoritySignal||"Official status not established",160);const item={id:clean(makeId(),128),kind:"public_record_source_candidate",title:"Check source: "+title,detail:clean(source.description||"Open the source and determine whether it is the responsible county, municipal, state or federal record custodian. Search result text is not a record and is not independently verified.",2400),status:"open",evidence:[{fileName:"Public web search result",field:category,value:domain,supportingText:clean(source.description||"",1200),sourceUrl:url,domain,sourceCategory:category,authoritySignal:signal,retrievedAt:clean(research.retrievedAt,80)}],ownerNotes:"",resolutionReason:"",reviewedBy:"",createdAt:now,updatedAt:now,ownerDecisionOnly:true};const fp=fingerprint(item);if(known.has(fp))continue;known.add(fp);queue.push(item);added++}
  return {queue:queue.slice(-250),added};
 }
 function updateItem(queue,id,changes,now=new Date().toISOString()){
  const rows=normalizeQueue(queue),idx=rows.findIndex(x=>x.id===String(id));if(idx<0)throw new Error("Review item not found.");
  const current=rows[idx],status=changes?.status===undefined?current.status:String(changes.status);
  if(!STATUSES.includes(status))throw new Error("Choose a valid owner review status.");
  const resolutionReason=clean(changes?.resolutionReason===undefined?current.resolutionReason:changes.resolutionReason,2000);
  if(["resolved","accepted_difference","needs_professional"].includes(status)&&!resolutionReason)throw new Error("Add a reason before saving this decision.");
  rows[idx]={...current,status,ownerNotes:clean(changes?.ownerNotes===undefined?current.ownerNotes:changes.ownerNotes,3000),resolutionReason,reviewedBy:clean(changes?.reviewedBy===undefined?current.reviewedBy:changes.reviewedBy,160),updatedAt:now,ownerDecisionOnly:true};
  return rows;
 }
 function summarize(queue){const rows=normalizeQueue(queue);return {total:rows.length,open:rows.filter(x=>x.status==="open").length,investigating:rows.filter(x=>x.status==="investigating").length,ownerDecisions:rows.filter(x=>["resolved","accepted_difference","needs_professional"].includes(x.status)).length,disclaimer:"Statuses and decisions are owner-entered workflow records only. They do not independently verify a document, resolve a legal issue, confirm ownership, or change property financial inputs."}}
 root.OwnerFinanceVerificationQueue={STATUSES,LABELS,normalizeQueue,addFromComparison,addPublicRecordSources,updateItem,summarize};
 if(typeof module!=="undefined"&&module.exports)module.exports=root.OwnerFinanceVerificationQueue;
})(typeof window!=="undefined"?window:globalThis);
