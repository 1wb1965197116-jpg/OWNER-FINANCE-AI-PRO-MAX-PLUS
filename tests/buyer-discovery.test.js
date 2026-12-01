"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {
 isBuyerDiscoveryEligible,marketFingerprint,analyzeBuyerCoverage,buildBuyerDiscoveryQuery,buildBuyerDiscoveryPrompt,
 normalizeBuyerResearchCandidates,mergeBuyerResearchCandidates,parseBuyerDiscoveryOutput,
 isBuyerVerificationEligible,buildBuyerVerificationPrompt,parseBuyerVerificationOutput
}=require("../buyer-discovery");

const deal=()=>({id:"d1",address:"Jackson, NJ",asking:750000,propertyType:"Multifamily",strategy:"Rental / owner financing",autoUnderwriting:{status:"complete"},disposition:{packageReady:true,matches:[]}});

test("buyer discovery only runs for underwritten deals with an assembled disposition package",()=>{
 assert.equal(isBuyerDiscoveryEligible(deal()),true);
 assert.equal(isBuyerDiscoveryEligible({...deal(),autoUnderwriting:{status:"queued"}}),false);
 assert.equal(isBuyerDiscoveryEligible({...deal(),disposition:{packageReady:false}}),false);
 assert.equal(isBuyerDiscoveryEligible({...deal(),disposition:{packageReady:true,matches:[1,2,3]}}),false);
});

test("buyer discovery suppresses fresh runs, recovers stale claims and retries failures after throttle",()=>{
 const now=Date.now(),fp=marketFingerprint(deal());
 assert.equal(isBuyerDiscoveryEligible({...deal(),buyerDiscovery:{status:"running",startedAt:new Date(now-60000).toISOString()}},now),false);
 assert.equal(isBuyerDiscoveryEligible({...deal(),buyerDiscovery:{status:"running",startedAt:new Date(now-11*60*1000).toISOString()}},now),true);
 assert.equal(isBuyerDiscoveryEligible({...deal(),buyerDiscovery:{status:"failed",completedAt:new Date(now-60*60*1000).toISOString()}},now),false);
 assert.equal(isBuyerDiscoveryEligible({...deal(),buyerDiscovery:{status:"failed",completedAt:new Date(now-25*60*60*1000).toISOString()}},now),true);
 assert.equal(isBuyerDiscoveryEligible({...deal(),buyerDiscovery:{status:"complete",completedAt:new Date(now-60*60*1000).toISOString(),marketFingerprint:fp}},now),false);
 assert.equal(isBuyerDiscoveryEligible({...deal(),buyerDiscovery:{status:"complete",completedAt:new Date(now-60*60*1000).toISOString(),marketFingerprint:"old"}},now),true);
});

test("buyer research query is specific to the saved property and never invents price criteria",()=>{
 const q=buildBuyerDiscoveryQuery(deal());
 assert.match(q,/Jackson, NJ/);assert.match(q,/Multifamily/);assert.match(q,/\$750000/);
 const p=buildBuyerDiscoveryPrompt(deal());
 assert.match(p,/Do not invent companies/);assert.match(p,/No outreach/);
});

test("candidate records require a URL actually returned by web search",()=>{
 const sources=[{url:"https://investor.example/buy",title:"Investor acquisition page"}];
 const candidates=normalizeBuyerResearchCandidates([
  {companyName:"Example Capital",sourceUrl:"https://investor.example/buy",website:"https://investor.example",evidenceOfBuying:"States it buys multifamily"},
  {companyName:"Invented Capital",sourceUrl:"https://made-up.example",evidenceOfBuying:"Buys properties"},
  {companyName:"Missing Source"}
 ],sources,deal(),Date.parse("2026-12-01T12:00:00Z"));
 assert.equal(candidates.length,1);
 assert.equal(candidates[0].companyName,"Example Capital");
 assert.equal(candidates[0].status,"unverified");
 assert.equal(candidates[0].website,"");
 assert.match(candidates[0].disclaimer,/Not a verified buyer/);
});

test("research merge deduplicates candidates and preserves owner verification and do-not-contact status",()=>{
 const old=[
  {id:"a",companyName:"A",status:"verified",ownerNotes:"Called and verified"},
  {id:"b",companyName:"B",status:"do_not_contact",ownerNotes:"Opted out"}
 ];
 const merged=mergeBuyerResearchCandidates(old,[{id:"a",companyName:"A updated",status:"unverified"},{id:"b",companyName:"B updated"},{id:"c",companyName:"C"}]);
 assert.equal(merged.length,3);
 assert.equal(merged.find(x=>x.id==="a").status,"verified");
 assert.equal(merged.find(x=>x.id==="a").ownerNotes,"Called and verified");
 assert.equal(merged.find(x=>x.id==="b").status,"do_not_contact");
});

test("buyer discovery parser rejects malformed output and filters uncited candidates",()=>{
 const parsed=parseBuyerDiscoveryOutput(JSON.stringify({summary:"Found one",candidates:[
  {companyName:"Cited",sourceUrl:"https://source.example/page"},
  {companyName:"Not cited",sourceUrl:"https://other.example"}
 ]}),[{url:"https://source.example/page"}],deal());
 assert.equal(parsed.candidates.length,1);
 assert.throws(()=>parseBuyerDiscoveryOutput("not JSON",[],deal()),/not valid JSON|no structured/);
});

test("buyer verification research has throttles and never treats an AI review as owner verification",()=>{
 const now=Date.now(),base={id:"r1",companyName:"Example Capital",sourceUrl:"https://example.com/buy"};
 assert.equal(isBuyerVerificationEligible(base,now),true);
 assert.equal(isBuyerVerificationEligible({...base,verification:{status:"running",startedAt:new Date(now-60000).toISOString()}},now),false);
 assert.equal(isBuyerVerificationEligible({...base,verification:{status:"failed",completedAt:new Date(now-60*60*1000).toISOString()}},now),false);
 assert.equal(isBuyerVerificationEligible({...base,verification:{status:"research_reviewed",completedAt:new Date(now-60*60*1000).toISOString()}},now),false);
 assert.equal(isBuyerVerificationEligible({...base,status:"verified"},now),false);
 assert.match(buildBuyerVerificationPrompt(base),/proof of funds/);
 assert.match(buildBuyerVerificationPrompt(base),/No outreach/);
});
test("buyer verification accepts only returned source URLs and never claims proof of funds",()=>{
 const sources=[{url:"https://example.com/buy",title:"Official acquisition page"}];
 const result=parseBuyerVerificationOutput(JSON.stringify({summary:"Public review",identityEvidence:"Company website identifies the business.",acquisitionEvidence:"Website states it buys multifamily.",marketFit:"NJ",propertyTypeFit:"Multifamily",sourceUrls:["https://example.com/buy","https://fake.example"],verificationGaps:["Proof of funds not established"]}),sources,Date.parse("2026-12-01T12:00:00Z"));
 assert.equal(result.status,"research_reviewed");
 assert.deepEqual(result.sourceUrls,["https://example.com/buy"]);
 assert.match(result.disclaimer,/Not owner verification/);
 assert.equal(result.proofOfFunds,undefined);
 const empty=parseBuyerVerificationOutput(JSON.stringify({summary:"No evidence",sourceUrls:["https://fake.example"]}),sources);
 assert.equal(empty.status,"no_reliable_evidence");
});

test("discovered public buyer candidates retain the originating deal link and do not invent a market",()=>{
 const candidate=normalizeBuyerResearchCandidates([{companyName:"Example Capital",sourceUrl:"https://example.com/buy",evidenceOfBuying:"Public acquisition page"}],[{url:"https://example.com/buy",title:"Acquisitions"}],{id:"deal-42",address:"1 Main St, Jackson, NJ"});
 assert.equal(candidate.length,1);
 assert.equal(candidate[0].dealId,"deal-42");
 assert.equal(candidate[0].propertyAddress,"1 Main St, Jackson, NJ");
 assert.equal(candidate[0].marketServed,"Not established");
 assert.equal(candidate[0].status,"unverified");
});

test("buyer coverage identifies no-match gaps and strong complete fits",()=>{
 const empty=analyzeBuyerCoverage(deal(),[]);
 assert.equal(empty.coverageStatus,"gap");
 assert.deepEqual(empty.coverageGaps,["targetMarket","priceBand","propertyType","financing","rehabTolerance","investmentStrategy","closingTimeline"]);
 const strong=analyzeBuyerCoverage(deal(),[{complete:true,fitTier:"Strong fit",unknown:[],conflicts:[]}]);
 assert.equal(strong.coverageStatus,"strong");
 assert.equal(strong.coverageGaps.length,0);
 assert.equal(strong.strongCriteriaFits,1);
});
test("buyer coverage stays partial when criteria are missing and preserves conflicts",()=>{
 const partial=analyzeBuyerCoverage(deal(),[{complete:false,fitTier:"Possible fit",unknown:["Buyer budget not recorded","Closing timeline not fully recorded"],conflicts:[]}]);
 assert.equal(partial.coverageStatus,"partial");
 assert.ok(partial.coverageGaps.includes("priceBand"));
 assert.ok(partial.coverageGaps.includes("closingTimeline"));
 const conflict=analyzeBuyerCoverage(deal(),[{complete:false,unknown:[],conflicts:["Financing mismatch"]}]);
 assert.equal(conflict.conflictCount,1);
});
test("buyer discovery query targets the specific dimensions in the coverage gap",()=>{
 const d={...deal(),buyerCoverage:{coverageStatus:"gap",coverageGaps:["financing","rehabTolerance"]}};
 const q=buildBuyerDiscoveryQuery(d);
 assert.match(q,/cash and seller\/owner-financing compatibility/);
 assert.match(q,/rehab and property-condition tolerance/);
 const p=buildBuyerDiscoveryPrompt(d);
 assert.match(p,/Priority gaps to fill/);
});
test("buyer discovery candidates remain unverified research leads",()=>{
 const c=normalizeBuyerResearchCandidates([{companyName:"Example Capital",sourceUrl:"https://example.com/buy"}],[{url:"https://example.com/buy"}],deal());
 assert.equal(c[0].status,"unverified");
 assert.match(c[0].disclaimer,/Not a verified buyer/);
});
