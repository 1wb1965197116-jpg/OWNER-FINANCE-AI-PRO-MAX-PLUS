"use strict";
const crypto=require("node:crypto");
const STALE_RUNNING_MS=10*60*1000;
const RETRY_FAILED_MS=24*60*60*1000;
const RESEARCH_REFRESH_MS=7*24*60*60*1000;

function marketFingerprint(deal){
 return crypto.createHash("sha256").update(JSON.stringify({
  address:String(deal?.address||"").trim().toLowerCase(),
  propertyType:String(deal?.propertyType||"").trim().toLowerCase(),
  asking:Number(deal?.asking)||0,
  strategy:String(deal?.strategy||"").trim().toLowerCase()
 })).digest("hex");
}
function isBuyerDiscoveryEligible(deal,now=Date.now()){
 if(!deal?.id||!String(deal.address||"").trim())return false;
 if(!["complete","partial"].includes(deal.autoUnderwriting?.status))return false;
 if(!deal.disposition?.packageReady)return false;
 const matches=Array.isArray(deal.disposition.matches)?deal.disposition.matches:[];
 if(matches.length>=3)return false;
 const state=deal.buyerDiscovery||{},fingerprint=marketFingerprint(deal);
 const started=Date.parse(state.startedAt||0)||0,completed=Date.parse(state.completedAt||0)||0;
 if(state.status==="running"&&now-started<STALE_RUNNING_MS)return false;
 if(state.marketFingerprint&&state.marketFingerprint!==fingerprint)return true;
 if(state.status==="failed"&&now-completed<RETRY_FAILED_MS)return false;
 if(state.status==="complete"&&now-completed<RESEARCH_REFRESH_MS&&state.marketFingerprint===fingerprint)return false;
 return !state.status||["queued","running","failed","partial"].includes(state.status)||state.status==="complete";
}
function buildBuyerDiscoveryQuery(deal){
 const address=String(deal?.address||"").trim();
 const type=String(deal?.propertyType||"multifamily or residential property").trim();
 const strategy=String(deal?.strategy||"cash purchase, rental investment, renovation and seller financing").trim();
 const price=Number(deal?.asking)||0;
 const priceBand=price>0?"purchase price around $"+Math.round(price/25000)*25000:"property price not specified";
 return "Find real, publicly listed real-estate investor businesses, rental operators, house flippers, multifamily investors, builders, developers and owner-finance buyers that publicly state they acquire "+type+" properties in or near "+address+". Relevant "+priceBand+". Strategies: "+strategy+". Prioritize official company websites and public business pages that show acquisition activity or target markets. Return only businesses supported by sources found during this search.";
}
function buildBuyerDiscoveryPrompt(deal){
 return "Conduct targeted public-web research for potential real-estate buyers for this property. Search current public web sources. Property: "+JSON.stringify({
  address:deal.address,propertyType:deal.propertyType||"",asking:deal.asking||"",strategy:deal.strategy||"",condition:deal.condition||"",rent:deal.rent||"",arv:deal.arv||""
 })+". "+buildBuyerDiscoveryQuery(deal)+
 " Return ONLY valid JSON: {\"summary\":\"...\",\"candidates\":[{\"companyName\":\"...\",\"website\":\"https://...\",\"sourceUrl\":\"https://...\",\"sourceTitle\":\"...\",\"buyerCategory\":\"...\",\"marketServed\":\"...\",\"evidenceOfBuying\":\"short factual paraphrase grounded in the source\"}]}. Include up to 8 candidates. Each candidate must be a real business or investor organization named in a source you actually opened or searched. Do not invent companies, websites, phone numbers, emails, buying activity, budgets, funding, closings or contact permission. Do not include private individuals or personal contact details. If no source supports a candidate, omit it. A company website or public search listing is only an unverified research lead, never a qualified buyer or buyer commitment. No outreach, messages, offers or invitations.";
}
function canonicalUrl(value){
 try{const u=new URL(String(value||""));if(!["http:","https:"].includes(u.protocol))return"";u.hash="";u.search="";return u.toString().replace(/\/$/,"").toLowerCase()}catch{return""}
}
function normalizeBuyerResearchCandidates(raw,allowedSources=[],deal={},now=Date.now()){
 const allowed=new Map((Array.isArray(allowedSources)?allowedSources:[]).map(x=>{
  const url=canonicalUrl(typeof x==="string"?x:x?.url);return[url,typeof x==="string"?"":String(x?.title||"")];
 }).filter(x=>x[0]));
 const rows=Array.isArray(raw)?raw:[];
 const out=[],seen=new Set();
 for(const row of rows.slice(0,20)){
  const companyName=String(row?.companyName||row?.company||"").trim().slice(0,180);
  const sourceUrl=canonicalUrl(row?.sourceUrl||row?.url);
  const website=canonicalUrl(row?.website);
  if(!companyName||!sourceUrl||!allowed.has(sourceUrl)||seen.has(sourceUrl))continue;
  seen.add(sourceUrl);
  out.push({
   id:"buyer-research:"+crypto.createHash("sha256").update(sourceUrl).digest("hex").slice(0,32),
   companyName,website:website&&allowed.has(website)?website:"",
   sourceUrl,sourceTitle:String(row.sourceTitle||allowed.get(sourceUrl)||"Public web source").slice(0,240),
   buyerCategory:String(row.buyerCategory||"Real-estate investor").slice(0,100),
   marketServed:String(row.marketServed||deal.address||"Not established").slice(0,240),
   evidenceOfBuying:String(row.evidenceOfBuying||row.description||"No specific acquisition evidence extracted; verify independently.").slice(0,700),
   propertyAddress:String(deal.address||"").slice(0,300),
   discoveredAt:new Date(now).toISOString(),status:"unverified",
   verificationRequired:["Confirm legal business identity and active status","Confirm property type, market and price criteria directly","Independently verify recent acquisitions and funding","Obtain documented contact permission before outreach"],
   disclaimer:"Public research lead only. Not a verified buyer, proof of funds, commitment, endorsement or permission to contact."
  });
 }
 return out;
}
function mergeBuyerResearchCandidates(existing,incoming){
 const out=Array.isArray(existing)?existing.slice():[],byId=new Map(out.map(x=>[x.id,x]));
 for(const item of Array.isArray(incoming)?incoming:[]){
  if(!item?.id)continue;
  const old=byId.get(item.id);
  if(old){
   byId.set(item.id,{...old,...item,status:old.status==="verified"?"verified":old.status==="do_not_contact"?"do_not_contact":"unverified",ownerNotes:old.ownerNotes||""});
   const i=out.findIndex(x=>x.id===item.id);if(i>=0)out[i]=byId.get(item.id);
  }else{out.unshift(item);byId.set(item.id,item)}
 }
 return out.slice(0,1000);
}
function parseBuyerDiscoveryOutput(answer,allowedSources,deal,now=Date.now()){
 let parsed;
 try{parsed=JSON.parse(String(answer||"").trim())}
 catch{
  const match=String(answer||"").match(/\{[\s\S]*\}/);
  if(!match)throw new Error("Buyer research returned no structured candidate list.");
  try{parsed=JSON.parse(match[0])}catch{throw new Error("Buyer research response was not valid JSON.")}
 }
 const candidates=normalizeBuyerResearchCandidates(parsed.candidates,allowedSources,deal,now);
 return {summary:String(parsed.summary||"Public buyer research completed.").slice(0,1200),candidates};
}
module.exports={marketFingerprint,isBuyerDiscoveryEligible,buildBuyerDiscoveryQuery,buildBuyerDiscoveryPrompt,canonicalUrl,normalizeBuyerResearchCandidates,mergeBuyerResearchCandidates,parseBuyerDiscoveryOutput};
