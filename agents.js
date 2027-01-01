"use strict";
/* Multi-agent acquisition, buyer discovery, matching and disposition workspace.
   Buyer profiles and settings are stored locally under the app's existing backup prefix.
   External outreach is draft-only until a provider is connected and the owner approves it. */
(() => {
 const SETTINGS_KEY="ofpmplus_multi_agent_settings_v1";
 const BUYERS_KEY="ofpmplus_cash_buyer_profiles_v1";
 const OUTREACH_KEY="ofpmplus_buyer_outreach_drafts_v1";
 const defaults={markets:"nationwide",buyerTypes:"all",dealTypes:"both",outreach:"qualified"};
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||"null")??fallback}catch{return fallback}};
 const write=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
 let settings={...defaults,...read(SETTINGS_KEY,{})};
 let buyerProfiles=read(BUYERS_KEY,[]);
 let outreachDrafts=read(OUTREACH_KEY,[]);
 let searchResults=[];
 const el=id=>document.getElementById(id);
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const money=n=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(Number(n)||0);
 const stateOf=s=>{const m=String(s||"").match(/\b([A-Z]{2})\b/);return m?m[1]:""};
 const currentDeals=()=>Array.isArray(window.deals)?window.deals:(typeof deals!=="undefined"?deals:[]);
 function syncBuyerInviteActivity(items){
  const ds=currentDeals();let changed=false;
  for(const invite of items){
   const d=ds.find(x=>String(x.id)===String(invite.dealId));if(!d)continue;
   d.activityHistory=Array.isArray(d.activityHistory)?d.activityHistory:[];
   const response=invite.response;
   if(response?.submittedAt){
    const id="buyer-response:"+invite.id+":"+response.submittedAt;
    if(!d.activityHistory.some(x=>x.id===id)){d.activityHistory.push({id,type:"buyer_response_received",at:response.submittedAt,buyerName:invite.buyerName,response:response.choice,notes:response.notes||""});changed=true}
   }
   const review=invite.ownerReview;
   if(review?.reviewedAt){
    const id="buyer-review:"+invite.id+":"+review.reviewedAt;
    if(!d.activityHistory.some(x=>x.id===id)){d.activityHistory.push({id,type:"buyer_response_reviewed",at:review.reviewedAt,buyerName:invite.buyerName,response:response?.choice||"",decision:review.decision,notes:review.notes||""});changed=true}
   }
   d.activityHistory=d.activityHistory.slice(-200);
  }
  if(changed){try{localStorage.setItem("ofpmplus_workspace_v1",JSON.stringify(ds))}catch{}window.dispatchEvent(new CustomEvent("ofpm:deal-activity-updated"))}
 }
 const currentSellers=()=>typeof sellerLeads!=="undefined"&&Array.isArray(sellerLeads)?sellerLeads:[];
 function saveSettings(){settings={markets:el("agentMarkets").value,buyerTypes:el("agentBuyerTypes").value,dealTypes:el("agentDealTypes").value,outreach:el("agentOutreach").value};write(SETTINGS_KEY,settings);el("agentSettingsStatus").textContent="Settings saved on this device. They are included in the app's encrypted backup/cloud workspace transfer."}
 function hydrateSettings(){for(const [id,key] of [["agentMarkets","markets"],["agentBuyerTypes","buyerTypes"],["agentDealTypes","dealTypes"],["agentOutreach","outreach"]])el(id).value=settings[key]||defaults[key]}
 const matchScore=window.matchBuyerCriteria;
 const OWNER_REVIEW_KEY="ofpmplus_underwriting_review_v1";
 const REVIEW_ITEMS=["identity","price","value","condition","income","expenses","financing","ownership","legal"];
 function ownerVerification(d){try{const saved=JSON.parse(localStorage.getItem(OWNER_REVIEW_KEY)||"{}")[String(d?.id||"")]||{};const missing=REVIEW_ITEMS.filter(k=>!["verified","not_applicable"].includes(saved[k]?.status)||String(saved[k]?.note||"").trim().length<8);return {complete:missing.length===0,missing,package:saved._package||null}}catch{return {complete:false,missing:REVIEW_ITEMS,package:null}}}
 function cashPriority(b){const finance=String(b.financeType||"").toLowerCase(),strategy=String(b.strategies||"").toLowerCase();if(/cash/.test(finance)||/cash|wholesale|assignment/.test(strategy))return 0;if(/hard money|private money/.test(finance))return 1;if(/conventional/.test(finance))return 2;if(/seller financing/.test(finance)||/owner finance/.test(strategy))return 3;return 4}

 const RESEARCH_KEY="ofpmplus_buyer_research_leads_v1";
 function renderBuyerResearch(){
  const host=el("buyerResearchInbox");if(!host)return;
  const rows=read(RESEARCH_KEY,[]);
  if(!Array.isArray(rows)||!rows.length){host.className="empty";host.textContent="No automatic buyer research leads yet. Underwritten deals with fewer than three potential matches are researched in the background.";return}
  host.className="crm-list";
  host.innerHTML=rows.slice(0,40).map(x=>{const v=x.verification||{};const badge=v.status==="research_reviewed"?"Public evidence reviewed — owner verification required":v.status==="needs_owner_verification"?"Needs owner verification":v.status==="no_reliable_evidence"?"No reliable public evidence":v.status==="running"?"Researching public evidence":v.status==="failed"?"Research retry pending":"Unverified research lead";const evidence=[v.identityEvidence,v.acquisitionEvidence,v.marketFit,v.propertyTypeFit].filter(Boolean).join(" · ");const sources=Array.isArray(v.sourceTitles)?v.sourceTitles:[];return '<div class="crm-card"><div><b>'+esc(x.companyName||"Unidentified business")+'</b><small>'+esc(x.buyerCategory||"Investor")+' · '+esc(x.marketServed||"Market not established")+'</small><small>'+esc(x.evidenceOfBuying||"No specific acquisition evidence extracted.")+'</small><small><a href="'+esc(x.sourceUrl||"#")+'" target="_blank" rel="noopener noreferrer">'+esc(x.sourceTitle||"View discovery source")+'</a></small>'+(evidence?'<small><b>Research review:</b> '+esc(evidence)+'</small>':"")+(sources.length?'<small>Additional evidence: '+sources.map(z=>'<a href="'+esc(z.url)+'" target="_blank" rel="noopener noreferrer">'+esc(z.title||"Source")+'</a>').join(" · ")+'</small>':"")+(v.verificationGaps?.length?'<small>Gaps: '+esc(v.verificationGaps.join(" · "))+'</small>':"")+(v.lastCheckedAt?'<small>Last checked: '+esc(new Date(v.lastCheckedAt).toLocaleString())+'</small>':"")+'</div><div><span class="crm-flag">'+esc(badge)+'</span></div><div class="actions"><button class="textbtn" data-research-load="'+esc(x.id)+'">Load for owner verification</button></div></div>'}).join("");
  host.querySelectorAll("[data-research-load]").forEach(btn=>btn.onclick=()=>{
   const x=rows.find(y=>y.id===btn.dataset.researchLoad);if(!x)return;
   el("buyerCompany").value=x.companyName||"";
   el("buyerStates").value=x.marketServed||"";
   el("agentBuyerStatus").value="Needs verification";
   el("buyerPermission").value="Not recorded";
   el("buyerProofFunds").value="Not reviewed";
   el("buyerNotes").value="Automatically discovered public research lead. AI-assisted public evidence review is not buyer verification. Owner must confirm identity, criteria, recent closings, funding and contact permission. Source: "+(x.sourceUrl||"")+"\n"+(x.evidenceOfBuying||"")+"\nVerify legal identity, active acquisition criteria, recent transactions, funding and contact permission independently.";
   el("buyerProfileForm").scrollIntoView({behavior:"smooth",block:"center"});
   el("buyerCompany").focus();
   el("agentBuyerFormStatus").textContent="Loaded as an unverified lead. Review the source and complete verification before saving or contacting.";
  });
 }
 function renderBuyers(){
  const host=el("agentBuyerList");if(!host)return;
  el("agentBuyerCount").textContent=buyerProfiles.length;el("agentDealCount").textContent=currentDeals().length;
  if(!buyerProfiles.length){host.className="empty";host.textContent="No buyer profiles saved yet. Add buyers you know or research public investor businesses, then verify their details.";return}
  host.className="crm-list";
  host.innerHTML=buyerProfiles.map(b=>'<div class="crm-card"><div><b>'+esc(b.company||b.name||b.phone||"Unnamed buyer")+'</b><small>'+esc(b.name||"Contact not named")+' · '+esc(b.status||"Needs verification")+'</small><small>'+esc([b.states,b.cities,b.zipCodes].filter(Boolean).join(" · ")||"Market not recorded")+'</small><small>Budget: '+esc(b.minBudget?money(b.minBudget):"Any minimum")+' – '+esc(b.maxBudget?money(b.maxBudget):"Not set")+" "+esc(b.currency||"currency unknown")+' · '+esc(b.propertyTypes||"Property type unknown")+'</small><small>Strategies: '+esc(b.strategies||"Not recorded")+' · Contact permission: '+esc(b.permission||"Not recorded")+'</small><small>POF: '+esc(b.proofFunds||"Not reviewed")+'</small></div><div><span class="crm-flag">'+esc(b.status||"Needs verification")+'</span></div><div class="actions"><button class="textbtn" data-buyer-edit="'+esc(b.id)+'">Edit</button><button class="textbtn" data-buyer-cloud="'+esc(b.id)+'">Merge to cloud</button><button class="textbtn" data-buyer-delete="'+esc(b.id)+'">Delete</button></div></div>').join("");
  host.querySelectorAll("[data-buyer-cloud]").forEach(btn=>btn.onclick=async()=>{const b=buyerProfiles.find(x=>x.id===btn.dataset.buyerCloud);if(!b)return;btn.disabled=true;try{const r=await fetch('/api/workspace/buyers/merge',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({buyers:[b]})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Cloud merge failed');if(!Array.isArray(d.buyers)||!d.buyers.some(x=>x.id===b.id&&JSON.stringify(x)===JSON.stringify(b)))throw new Error('Cloud did not confirm this buyer');el('agentBuyerFormStatus').textContent='Buyer merged into encrypted cloud. Other cloud buyers were preserved.'}catch(e){el('agentBuyerFormStatus').textContent=e.message}finally{btn.disabled=false}});
  host.querySelectorAll("[data-buyer-delete]").forEach(btn=>btn.onclick=()=>{if(!confirm("Delete this buyer profile from this device?"))return;buyerProfiles=buyerProfiles.filter(x=>x.id!==btn.dataset.buyerDelete);write(BUYERS_KEY,buyerProfiles);renderBuyers();renderMatches()});
  host.querySelectorAll("[data-buyer-edit]").forEach(btn=>btn.onclick=()=>{const b=buyerProfiles.find(x=>x.id===btn.dataset.buyerEdit);if(!b)return;el("buyerContactName").value=b.name||"";el("buyerCompany").value=b.company||"";el("buyerEmail").value=b.email||"";el("buyerPhone").value=b.phone||"";el("buyerStates").value=b.states||"";el("buyerCities").value=b.cities||"";el("buyerZips").value=b.zipCodes||"";el("buyerMinBudget").value=b.minBudget||"";el("buyerMaxBudget").value=b.maxBudget||"";el("buyerCurrency").value=b.currency||"";el("buyerPropertyTypes").value=b.propertyTypes||"";el("buyerRehab").value=b.rehabTolerance||"";el("buyerFinanceType").value=b.financeType||"";el("buyerClosingDays").value=b.closingDays||"";el("buyerStrategies").value=b.strategies||"";el("agentBuyerStatus").value=b.status||"Needs verification";el("buyerPermission").value=b.permission||"Not recorded";el("buyerProofFunds").value=b.proofFunds||"Not reviewed";el("buyerNotes").value=b.notes||"";el("buyerProfileForm").dataset.editId=b.id;el("buyerProfileSave").textContent="Update buyer profile";el("buyerCompany").focus()});
 }
 function renderMatches(){
  const sel=el("agentMatchDeal"),host=el("agentMatchResults");if(!sel||!host)return;
  const ds=currentDeals(),old=sel.value;sel.innerHTML='<option value="">Choose a saved property</option>'+ds.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.address||"Address missing")+' · '+money(d.asking)+'</option>').join("");if(ds.some(d=>d.id===old))sel.value=old;
  const d=ds.find(x=>x.id===sel.value);if(!d){host.className="empty";host.textContent="Choose a saved property to see ranked buyer matches.";return}
  const coverage=d.disposition?.package?.buyerCoverage||d.disposition?.buyerCoverage;
  const coverageHtml=coverage?'<div class="crm-card"><div><b>Buyer coverage: '+esc(coverage.coverageStatus||"unknown").toUpperCase()+'</b><small>Potential matches: '+Number(coverage.savedPotentialMatches??coverage.potentialCriteriaMatches??0)+' · Complete criteria: '+Number(coverage.completeCriteriaMatches||0)+' · Strong fits: '+Number(coverage.strongCriteriaFits||0)+'</small><small>Coverage gaps: '+esc((coverage.coverageGaps||[]).join(", ")||"No recorded criteria gaps")+'</small><small>'+esc(coverage.explanation||coverage.interpretation||"Criteria coverage only; verify all buyers independently.")+'</small></div></div>':"";
  const ranked=buyerProfiles.map(b=>({b,m:matchScore(b,d)})).filter(x=>x.m.eligible).sort((a,b)=>cashPriority(a.b)-cashPriority(b.b)||Number(b.m.complete)-Number(a.m.complete)||Number(b.m.scorePercent||0)-Number(a.m.scorePercent||0)||b.m.score-a.m.score);
  if(!ranked.length){host.className="crm-list";host.innerHTML=coverageHtml+'<div class="empty">No compatible buyers found. Buyers with conflicting criteria are excluded.</div>';return}
  host.className="crm-list";host.innerHTML=coverageHtml+ranked.map(({b,m})=>'<div class="crm-card"><div><b>'+esc(b.company||b.name||b.phone||"Unnamed buyer")+'</b><small>'+esc(b.name||"Contact not named")+' · '+esc(b.email||b.phone||"No contact details")+'</small><small>'+esc(({0:'Cash / wholesale first',1:'Hard-money / private-money next',2:'Conventional financing',3:'Seller-finance / creative',4:'Other / not classified'})[cashPriority(b)])+' · '+esc(m.tier||"Possible fit — information missing")+' · '+Number(m.scorePercent||0)+'% criteria coverage</small><small>'+esc(m.why.join(" · ")||"No matching details recorded")+'</small><small>Conflicts: '+esc(m.conflicts.join(" · ")||"None identified") + '</small><small>Needs verification: '+esc(m.unknown.join(" · ")||"No missing criteria recorded")+'</small></div><div><span class="crm-flag">'+(m.complete?"Criteria match":"Possible match — details missing")+'</span><small>'+esc(b.status||"Needs verification")+'</small></div><div class="actions">'+(m.complete?'<button class="textbtn" data-outreach="'+esc(b.id)+'" data-score="'+m.score+'">Prepare contact draft</button>':'')+'</div></div>').join("");
  host.querySelectorAll("[data-outreach]").forEach(btn=>btn.onclick=()=>prepareOutreach(btn.dataset.outreach,d,Number(btn.dataset.score)));

 }
 function prepareOutreach(buyerId,d,score){
  const b=buyerProfiles.find(x=>x.id===buyerId);if(!b||!matchScore(b,d).complete)return;
  const eligible=b.permission==="Yes — documented opt-in"&&b.status==="Active";if(b.status==="Do not contact"||b.permission==="No"||b.permission==="Opted out"){el("agentOutreachNotice").textContent="Outreach blocked: this buyer is marked do-not-contact or has no/withdrawn permission.";return;}
  const draft={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),buyerId,dealId:d.id,buyer:b.company||b.name,address:d.address,score,eligible,created:new Date().toISOString(),status:"Draft — owner review required",subject:"Property opportunity for review",body:"Hello "+(b.name||"there")+",\n\nI have a property opportunity that may fit your stated buying criteria.\nProperty: "+(d.address||"Address available on request")+"\nAsking price: "+(d.asking?money(d.asking):"Not provided")+"\nStrategy: "+(d.strategy||"Not specified")+"\n\nPlease let me know if you would like the verified property package and additional details. No offer or representation is made by this message.\n\nRegards"};
  outreachDrafts.unshift(draft);write(OUTREACH_KEY,outreachDrafts);renderOutreach();
  el("agentOutreachNotice").textContent=eligible?"Draft prepared. Buyer is marked opted-in and active. Owner approval is mandatory before sending; the owner must review and approve. No message was sent.":"Draft prepared only. This buyer is not currently eligible for outreach because documented opt-in and Active status are both required.";
  go("agents");
 }
 function renderOutreach(){
  const host=el("agentOutreachList");if(!host)return;el("agentDraftCount").textContent=outreachDrafts.length;
  if(!outreachDrafts.length){host.className="empty";host.textContent="No buyer outreach drafts yet.";return}
  host.className="crm-list";host.innerHTML=outreachDrafts.slice(0,20).map(x=>'<div class="crm-card"><div><b>'+esc(x.buyer)+' · '+esc(x.address)+'</b><small>'+esc(x.status)+' · '+(x.eligible?"Opt-in recorded":"Permission needs review")+'</small><small>Prepared '+esc(new Date(x.created).toLocaleString())+'</small></div><div><span class="crm-flag">'+x.score+' criteria matched</span></div><div class="actions"><button class="textbtn" data-draft-view="'+esc(x.id)+'">View draft</button><button class="textbtn" data-draft-copy="'+esc(x.id)+'">Copy draft</button></div></div>').join("");
  host.querySelectorAll("[data-draft-view]").forEach(btn=>btn.onclick=()=>{const x=outreachDrafts.find(y=>y.id===btn.dataset.draftView);if(x)el("agentDraftOutput").textContent=x.subject+"\n\n"+x.body});
  host.querySelectorAll("[data-draft-copy]").forEach(btn=>btn.onclick=async()=>{const x=outreachDrafts.find(y=>y.id===btn.dataset.draftCopy);if(!x)return;try{await navigator.clipboard.writeText(x.subject+"\n\n"+x.body);el("agentOutreachNotice").textContent="Draft copied. No message was sent."}catch{el("agentDraftOutput").textContent=x.subject+"\n\n"+x.body}});
 }
 async function researchBuyers(e){
  e.preventDefault();const location=[el("buyerResearchCountry")?.value,el("buyerResearchLocation").value.trim()].filter(Boolean).join(" "),kind=el("buyerResearchKind").value;
  const out=el("buyerResearchResults"),btn=el("buyerResearchButton");btn.disabled=true;btn.textContent="Researching…";out.className="empty";out.textContent="Searching public web sources for buyer businesses and investor networks…";
  const buyerScope=settings.buyerTypes==="cash"?"cash buyers only":settings.buyerTypes==="both"?"cash buyers and financed real estate investors":"cash buyers, financed investors, landlords, builders and developers";const query="publicly listed real estate "+buyerScope+" "+kind+" buyer acquisition companies investor groups real estate investment firms contact information";
  try{const r=await fetch("/api/research/search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query,location,limit:8})}),data=await r.json();if(!r.ok)throw new Error(data.error||"Buyer research unavailable.");searchResults=data.results||[];if(!searchResults.length){out.className="empty";out.textContent="No useful public search results returned. Try a broader market or different buyer category.";return}
   out.className="crm-list";out.innerHTML=searchResults.map((x,i)=>'<div class="crm-card"><div><b>'+esc(x.title)+'</b><small>'+esc(x.description||"Public webpage result")+'</small><small><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">Open source</a></small></div><div><span class="crm-flag">Unverified lead</span></div><div class="actions"><button class="textbtn" data-research-add="'+i+'">Add to buyer review list</button></div></div>').join("");
   out.querySelectorAll("[data-research-add]").forEach(b=>b.onclick=()=>{const x=searchResults[Number(b.dataset.researchAdd)];if(!x)return;el("buyerCompany").value=x.title;el("buyerNotes").value="Found via public web research. Source: "+x.url+"\n"+(x.description||"")+"\nVerify identity, buying activity, contact details, consent and investment criteria before use.";el("agentBuyerStatus").value="Needs verification";el("buyerPermission").value="Not recorded";el("buyerCompany").focus();el("agentBuyerFormStatus").textContent="Research result loaded into the buyer profile form. Verify all details before saving."});
  }catch(err){out.className="empty";out.textContent=err.message}
  finally{btn.disabled=false;btn.textContent="Find potential buyers"}
 }
 async function runAgentTeam(){
  const ds=currentDeals(),ss=currentSellers(),context={settings,deals:ds.slice(0,20).map(d=>({address:d.address,asking:d.asking,arv:d.arv,repairs:d.repairs,rent:d.rent,strategy:d.strategy,status:d.status})),sellerLeads:ss.slice(0,20).map(s=>({address:s.address,price:s.price,situation:s.situation,timeline:s.timeline,finance:s.finance,source:s.source})),buyerProfiles:buyerProfiles.slice(0,30).map(b=>({company:b.company,name:b.name,markets:b.states+" "+b.cities+" "+b.zipCodes,budget:b.minBudget+"-"+b.maxBudget,currency:b.currency||"not recorded",types:b.propertyTypes,strategies:b.strategies,status:b.status,permission:b.permission,proofFunds:b.proofFunds})),buyerOffers:buyerOffersSafe()};
  const agents=[
   ["Acquisition Intelligence","Identify the strongest acquisition opportunities, seller follow-up priorities and missing facts. Never infer distress, equity, title or seller intent."],
   ["Property Underwriting","Review property figures, rent assumptions, repairs, valuation gaps and deal risks. Never invent comps, ARV, rents or repair costs."],
   ["Buyer Discovery","Assess gaps in buyer coverage by market, price band, asset type and strategy. Recommend public research queries, not fabricated buyers."],
   ["Buyer Matching","Review saved buyer profiles against saved properties. Explain match evidence, unknowns and verification gaps. Do not treat a score as buyer commitment."],
   ["Disposition Strategy","Recommend a cautious sale/disposition plan, potential cash vs owner-finance pathway, required package items and lawful review points. Do not claim assignment rights or legal compliance."]
  ];
  const host=el("agentTeamOutput"),btn=el("runAgentTeam");btn.disabled=true;btn.textContent="Agents working…";host.className="crm-list";host.innerHTML=agents.map(([n])=>'<div class="crm-card"><div><b>'+esc(n)+'</b><small>Waiting for analysis…</small></div></div>').join("");
  const cards=[...host.querySelectorAll(".crm-card")];
  await Promise.all(agents.map(async([name,role],i)=>{
   const prompt="You are the "+name+" role in a five-agent real-estate investment workflow. "+role+"\nReturn: 1) evidence-based findings; 2) priority actions; 3) missing/unknown information; 4) risk and compliance flags. Distinguish verified inputs, user-entered claims and estimates. Nationwide scope. Deal types: wholesale/assignment opportunities and owner financing. Outreach setting: qualified buyers only, documented opt-in and owner review. Never contact anyone, send offers, sign, or move money. Context JSON: "+JSON.stringify(context);
   try{const r=await fetch("/api/ai/analyze",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt})}),data=await r.json();if(!r.ok)throw new Error(data.error||"AI unavailable");cards[i].innerHTML='<div><b>'+esc(name)+'</b><small>'+esc(String(data.answer||"No result").slice(0,8000))+'</small></div>'}
   catch(err){cards[i].innerHTML='<div><b>'+esc(name)+'</b><small>Not available: '+esc(err.message)+'</small></div>'}
  }));
  btn.disabled=false;btn.textContent="Run the five-agent team";
 }
 function buyerOffersSafe(){try{return typeof buyerOffers!=="undefined"?buyerOffers.slice(0,20).map(x=>({deal:x.dealId,price:x.price,status:x.status,finance:x.finance})):[]}catch{return[]}}
 async function mergeNewBuyerToCloud(b){
  try{
   const r=await fetch("/api/workspace/buyers/merge",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({buyers:[b]})});
   const data=await r.json();if(!r.ok)throw new Error(data.error||"Cloud merge failed.");
   if(!Array.isArray(data.buyers)||!data.buyers.some(x=>x.id===b.id))throw new Error("Cloud did not confirm this buyer.");
   el("agentBuyerFormStatus").textContent="Buyer profile saved and merged into encrypted cloud. Verification and consent status remain exactly as entered.";
   window.dispatchEvent(new CustomEvent("ofpm:cloud-buyers-updated"));
  }catch(err){el("agentBuyerFormStatus").textContent="Buyer saved on this device; encrypted cloud merge needs review: "+String(err.message||err).slice(0,220)}
 }
 function saveBuyer(e){
  e.preventDefault();const v=id=>el(id).value.trim(),editId=el("buyerProfileForm").dataset.editId;
  const b={id:editId|| (crypto.randomUUID?crypto.randomUUID():String(Date.now())),name:v("buyerContactName"),company:v("buyerCompany"),email:v("buyerEmail"),phone:v("buyerPhone"),states:v("buyerStates"),cities:v("buyerCities"),zipCodes:v("buyerZips"),minBudget:v("buyerMinBudget"),maxBudget:v("buyerMaxBudget"),currency:el("buyerCurrency")?.value||"",propertyTypes:el("buyerPropertyTypes").value,rehabTolerance:el("buyerRehab").value,financeType:el("buyerFinanceType").value,closingDays:el("buyerClosingDays").value,strategies:el("buyerStrategies").value,status:el("agentBuyerStatus").value,permission:el("buyerPermission").value,proofFunds:el("buyerProofFunds").value,notes:v("buyerNotes"),updated:new Date().toISOString()};
  if(!b.company&&!b.name&&!b.phone){el("agentBuyerFormStatus").textContent="Enter a buyer name, company or phone.";return}
  if(b.minBudget&&b.maxBudget&&Number(b.minBudget)>Number(b.maxBudget)){el("agentBuyerFormStatus").textContent="Minimum budget cannot exceed maximum budget.";return}
  if(editId){buyerProfiles=buyerProfiles.map(x=>x.id===editId?{...x,...b}:x)}else buyerProfiles.unshift(b);
  write(BUYERS_KEY,buyerProfiles);if(!editId)mergeNewBuyerToCloud(b);el("buyerProfileForm").reset();delete el("buyerProfileForm").dataset.editId;el("buyerProfileSave").textContent="Save buyer profile";el("agentBuyerFormStatus").textContent="Buyer profile saved locally. Details and opt-in must be independently verified.";renderBuyers();renderMatches();
  try{window.dispatchEvent(new CustomEvent("ofpm:buyer-profiles-updated"))}catch{}
  currentDeals().filter(d=>!d.sellerLeadId&&["complete","partial"].includes(d.autoUnderwriting?.status)).forEach(d=>autoPrepareDealFlow(d,true));
 }
 const FLOW_KEY="ofpmplus_auto_deal_flow_v1";

 function renderDealResearchCandidates(d){
  const rows=read(RESEARCH_KEY,[]),items=Array.isArray(rows)?rows.filter(x=>String(x.dealId||"")===String(d.id)): [];
  if(!items.length)return '<p><b>Public research candidates for this property</b></p><p>No public buyer research candidates are attached yet. The background research stage will add sourced leads when it finds suitable public businesses.</p>';
  return '<p><b>Public research candidates for this property — not qualified buyers</b></p>'+items.slice(0,20).map(x=>{
   const v=x.verification||{},state=v.status==="research_reviewed"?"Public evidence reviewed — owner verification still required":v.status==="needs_owner_verification"?"Needs owner verification":v.status==="no_reliable_evidence"?"No reliable evidence":v.status==="running"?"Research in progress":v.status==="failed"?"Research retry pending":"Not yet reviewed";
   const evidence=[v.identityEvidence,v.acquisitionEvidence,v.marketFit,v.propertyTypeFit].filter(Boolean).join(" · ");
   const sources=Array.isArray(v.sourceTitles)?v.sourceTitles:[];
   return '<div class="crm-card"><div><b>'+esc(x.companyName||"Unidentified business")+'</b><small>'+esc(state)+' · '+esc(x.marketServed||"Market not established")+'</small><small>'+esc(evidence||x.evidenceOfBuying||"No public acquisition evidence recorded yet.")+'</small><small><a href="'+esc(x.sourceUrl||"#")+'" target="_blank" rel="noopener noreferrer">Open discovery source</a></small>'+(sources.length?'<small>Evidence: '+sources.map(z=>'<a href="'+esc(z.url)+'" target="_blank" rel="noopener noreferrer">'+esc(z.title||"Source")+'</a>').join(" · ")+'</small>':"")+(v.verificationGaps?.length?'<small>Verification gaps: '+esc(v.verificationGaps.join(" · "))+'</small>':"")+'</div><div><span class="crm-flag">Research lead only</span></div></div>';
  }).join("")+'<p class="notice">Public research leads are not qualified buyers. Verify identity, criteria, recent closings, funding and contact permission before treating any lead as a buyer. No buyer was contacted.</p>';
 }

 function renderAutoDealFlow(){
  const host=el("autoDealFlowBoard");if(!host)return;
  const rows=currentDeals().filter(d=>d.disposition);
  if(!rows.length){host.className="empty";host.textContent="Newly underwritten deals will automatically appear here with buyer matches and a prepared deal package.";return}
  host.className="crm-list";
  host.innerHTML=rows.slice(0,30).map(d=>{
   const f=d.disposition||{},matches=Array.isArray(f.matches)?f.matches:[],researchRows=read(RESEARCH_KEY,[]),researchCount=Array.isArray(researchRows)?researchRows.filter(x=>String(x.dealId||"")===String(d.id)).length:0,link=d.autoUnderwriting?.sellerDealLinkage||f.package?.sellerDealLinkage||null;
   const linkSummary=link?link.status==="linked"?"Seller lead linked · "+(link.screeningStatus||"not screened")+" · "+Number(link.attachedEvidenceItems||0)+" evidence attachments · "+Number(link.checklistItemsNeedingReview||0)+" checklist items need review"+((link.ownerReviewWarnings||[]).length?" · address/price conflict needs review":""):"Seller lead link needs owner resolution":"No seller lead linked";
   return '<div class="crm-card"><div><b>'+esc(d.address||"Property address needed")+'</b><small>'+esc(f.status||"Preparing buyer matches")+' · '+esc(f.updatedAt?new Date(f.updatedAt).toLocaleString():"")+'</small><small>'+esc(linkSummary)+'</small><small>'+matches.length+' saved-profile matches · '+researchCount+' public research leads (unverified) · '+(f.packageReady?"Deal package prepared":"Package pending")+'</small><small>'+esc(f.summary||"AI is preparing disposition recommendations.")+'</small></div><div><span class="crm-flag">'+(f.aiStatus==="complete"?"AI package reviewed":f.aiStatus||"Queued")+'</span></div><div class="actions"><button class="textbtn" data-flow-view="'+esc(d.id)+'">View deal package</button></div><div class="span2 hidden" data-flow-detail="'+esc(d.id)+'"></div></div>';
  }).join("");
  host.querySelectorAll("[data-flow-view]").forEach(btn=>btn.onclick=()=>{
   const d=currentDeals().find(x=>x.id===btn.dataset.flowView),f=d?.disposition;if(!d||!f)return;
   const box=host.querySelector('[data-flow-detail="'+CSS.escape(d.id)+'"]');if(!box)return;
   box.classList.toggle("hidden");
   if(!box.classList.contains("hidden"))box.innerHTML='<p><b>Seller-to-property linkage</b></p><pre class="draft">'+esc(JSON.stringify(f.package?.sellerDealLinkage||d.autoUnderwriting?.sellerDealLinkage||{status:"not yet available"},null,2))+'</pre><p><b>AI disposition review</b></p><p>'+esc(f.aiReview||"Not available yet").replace(/\n/g,"<br>")+'</p><p><b>Buyer shortlist</b></p>'+(f.matches||[]).map(m=>'<div class="crm-card"><div><b>'+esc(m.buyer)+'</b><small>'+esc(m.buyerPriority||"Other buyer")+' · '+esc(m.matchLabel)+' · '+esc(m.contactStatus)+'</small><small>'+esc((m.why||[]).join(", "))+'</small></div>'+(m.contactStatus==="Eligible for owner-reviewed outreach"?'<div class="actions"><button class="textbtn" data-buyer-invite="'+esc(d.id)+'" data-buyer-id="'+esc(m.buyerId)+'">Create private buyer link</button></div>':"")+'</div>').join("")+renderDealResearchCandidates(d)+'<p><b>Package facts</b></p><pre class="draft">'+esc(JSON.stringify(f.package,null,2))+'</pre><p class="notice">No buyer was contacted. This package is a draft. Buyer eligibility and contact permission must be verified, and you must approve any external communication.</p>';
   box.querySelectorAll("[data-buyer-invite]").forEach(b=>b.onclick=()=>createBuyerPortalInvite(b.dataset.buyerInvite,b.dataset.buyerId,b));
  });
 }

 async function createBuyerPortalInvite(dealId,buyerId,button){
  const d=currentDeals().find(x=>x.id===dealId),buyer=buyerProfiles.find(x=>x.id===buyerId);
  if(!d||!buyer||buyer.status!=="Active"||buyer.permission!=="Yes — documented opt-in"){el("agentOutreachNotice").textContent="Invitation blocked. Confirm Active status and documented opt-in.";return}const ownerCheck=ownerVerification(d);if(!ownerCheck.complete){el("agentOutreachNotice").textContent="Buyer distribution is on hold until you verify the property checklist. Missing: "+ownerCheck.missing.join(", ")+". Open the deal and complete Owner verification.";return}
  button.disabled=true;button.textContent="Creating link…";
  const terms=[];if(d.down)terms.push("Down payment: "+money(d.down));if(d.rate)terms.push("Interest rate: "+d.rate+"%");if(d.years)terms.push("Amortization: "+d.years+" years");if(d.balloon)terms.push("Balloon: "+d.balloon+" years");
  const safeDeal={property:d.address||"",dispositionPriority:"Cash-first: direct cash sale / wholesale assignment first; renovation and long-term hold are secondary alternatives.",askingPrice:d.asking?money(d.asking):"",propertyType:d.propertyType||"",condition:d.condition||"",strategy:d.strategy||"",estimatedRent:d.rent?money(d.rent)+" / month (estimate)":(d.rentcast?.rent?.rent?money(d.rentcast.rent.rent)+" / month (RentCast estimate)":""),estimatedValue:d.arv?money(d.arv)+" (estimate)":"",repairs:d.repairs?money(d.repairs)+" (estimate)":"",financingSummary:terms.join(" · ")||"Not provided",buyerSummary:"Preliminary opportunity summary only. Figures and terms require independent verification. This is not an offer or contract."};
  try{const r=await fetch("/api/buyer-portal/invite",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dealId,buyerId,safeDeal})}),data=await r.json();if(!r.ok)throw new Error(data.error||"Could not create buyer link.");let copied=false;try{await navigator.clipboard.writeText(data.url);copied=true}catch{}el("agentOutreachNotice").textContent=copied?"Private buyer link copied. No email or message was sent.":"Private buyer link created. Copy the URL shown below. No message was sent.";el("agentDraftOutput").textContent=data.url;await renderBuyerPortalInvites()}
  catch(e){el("agentOutreachNotice").textContent=e.message}
  finally{button.disabled=false;button.textContent="Create private buyer link"}
 }
 async function renderBuyerPortalInvites(){
  const host=el("buyerPortalInvites");if(!host)return;
  try{const r=await fetch("/api/buyer-portal/invites",{cache:"no-store"}),data=await r.json();if(!r.ok)throw new Error(data.error||"Sign in to manage private buyer links.");const items=data.invites||[];syncBuyerInviteActivity(items);if(!items.length){host.className="empty";host.textContent="No private buyer invitations have been created.";return}
   host.className="crm-list";host.innerHTML=items.slice().reverse().map(x=>'<div class="crm-card"><div><b>'+esc(x.buyerName)+' · '+esc(x.property||"Property")+'</b><small>Created '+esc(new Date(x.createdAt).toLocaleString())+'</small><small>'+(x.revoked?"Link revoked":x.response?"Buyer response: "+esc(x.response.choice)+" · "+esc(x.response.submittedAt?new Date(x.response.submittedAt).toLocaleString():""):"Awaiting buyer response")+'</small>'+(x.response?.notes?'<small>Buyer notes: '+esc(x.response.notes)+'</small>':"")+'</div><div>'+(x.revoked?'<span class="crm-flag">Revoked</span>':'<button class="textbtn" data-portal-revoke="'+esc(x.id)+'">Revoke link</button>')+(x.response?'<small>Owner review: '+esc(x.ownerReview?.decision||"Pending owner review")+(x.ownerReview?.reviewedAt?" · "+esc(new Date(x.ownerReview.reviewedAt).toLocaleString()):"")+'</small><div class="actions"><button class="textbtn" data-review="approve_followup" data-review-id="'+esc(x.id)+'">Approve follow-up</button><button class="textbtn" data-review="request_information" data-review-id="'+esc(x.id)+'">Request information</button><button class="textbtn" data-review="decline" data-review-id="'+esc(x.id)+'">Decline</button></div>':"")+'</div></div>').join("");
   host.querySelectorAll("[data-portal-revoke]").forEach(b=>b.onclick=async()=>{if(!confirm("Revoke this private buyer link?"))return;b.disabled=true;try{const q=await fetch("/api/buyer-portal/revoke",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({inviteId:b.dataset.portalRevoke})}),v=await q.json();if(!q.ok)throw new Error(v.error||"Could not revoke link.");await renderBuyerPortalInvites()}catch(e){el("agentOutreachNotice").textContent=e.message;b.disabled=false}});
   host.querySelectorAll("[data-review]").forEach(b=>b.onclick=async()=>{
    const labels={approve_followup:"Approve this buyer for further follow-up? This is not an offer or acceptance.",request_information:"Record that more information is needed? No message will be sent.",decline:"Record that you are declining this buyer response? No message will be sent."};
    if(!confirm(labels[b.dataset.review]))return;
    const notes=prompt("Optional owner-review notes (do not enter confidential information):")||"";
    b.disabled=true;
    try{const q=await fetch("/api/buyer-portal/review",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({inviteId:b.dataset.reviewId,decision:b.dataset.review,notes})}),v=await q.json();if(!q.ok)throw new Error(v.error||"Could not save owner review.");el("agentOutreachNotice").textContent=v.message||"Owner review saved.";await renderBuyerPortalInvites()}
    catch(e){el("agentOutreachNotice").textContent=e.message;b.disabled=false}
   });
  }catch(e){host.className="empty";host.textContent=e.message+" Secure cloud storage and owner sign-in are required."}
 }
 async function autoPrepareDealFlow(d,force=false){
  const underwritingCompletedAt=d?.autoUnderwriting?.completedAt||"";
  if(!d||!d.id||d.disposition?.status==="reviewing")return;
  if(d.disposition?.status==="ready"&&d.disposition.underwritingCompletedAt===underwritingCompletedAt&&!force)return;
  d.disposition={...(d.disposition||{}),status:"reviewing",underwritingCompletedAt,startedAt:new Date().toISOString(),matches:[],packageReady:false,aiStatus:"running",summary:"Automatically matching this deal against saved buyer profiles."};
  try{localStorage.setItem("ofpmplus_workspace_v1",JSON.stringify(currentDeals()))}catch{}
  const packageFacts={property:d.address||"Not provided",askingPrice:d.asking||"Not provided",propertyType:d.propertyType||"Not provided",condition:d.condition||"Not provided",strategy:d.strategy||"Not provided",estimatedRent:d.rent||"Not provided",rentCastEstimate:d.rentcast?.rent?.rent||"Not available",estimatedValue:d.arv||"Not provided",repairs:d.repairs||"Not provided",financing:{downPayment:d.down||"Not provided",rate:d.rate||"Not provided",amortizationYears:d.years||"Not provided",balloon:d.balloon||"Not provided"},preliminaryMetrics:d.metrics||{},underwritingStatus:d.autoUnderwriting?.status||"unknown",source:d.intakeSource||d.source||"Not recorded",importantUnknowns:["Actual rent roll and leases","Property taxes, insurance, utilities, HOA and operating expenses","Inspection, title, liens and ownership authority","Verified buyer funding and final financing terms"]};
  const ranked=buyerProfiles.map(b=>({b,m:matchScore?matchScore(b,d):{eligible:false,complete:false,score:0,why:[],unknown:["Matching module unavailable"],conflicts:[]}})).filter(x=>x.m.eligible).sort((a,b)=>cashPriority(a.b)-cashPriority(b.b)||Number(b.m.complete)-Number(a.m.complete)||((Number(a.b.closingDays)>0?Number(a.b.closingDays):9999)-(Number(b.b.closingDays)>0?Number(b.b.closingDays):9999))||b.m.score-a.m.score).slice(0,30);
  d.disposition.matches=ranked.map(({b,m})=>({buyerId:b.id,buyer:b.company||b.name||"Buyer not named",email:b.email||"",phone:b.phone||"",matchScore:m.score,complete:m.complete,matchLabel:m.tier|| (m.complete?"Criteria match":"Possible match — details missing"),fitTier:m.tier||"Possible fit — information missing",scorePercent:Number(m.scorePercent)||0,assessedCriteria:Number(m.assessedCriteria)||0,totalCriteria:Number(m.totalCriteria)||7,why:m.why||[],unknown:m.unknown||[],conflicts:m.conflicts||[],contactStatus:b.status==="Do not contact"||["No","Opted out"].includes(b.permission)?"Blocked — do not contact":b.status==="Active"&&b.permission==="Yes — documented opt-in"?"Eligible for owner-reviewed outreach":"Permission or buyer verification needed",buyerPriority:cashPriority(b)===0?"Cash / wholesale first":cashPriority(b)===1?"Hard-money / fast-close next":cashPriority(b)===2?"Conventional financing":cashPriority(b)===3?"Seller-finance / creative":"Other / not classified"}));
  const eligible=ranked.filter(({b,m})=>m.complete&&b.status==="Active"&&b.permission==="Yes — documented opt-in");
  const cashMatches=ranked.filter(({b})=>cashPriority(b)===0);
  const verification=ownerVerification(d);
  d.disposition.package={...packageFacts,dispositionOrder:["Cash sale to verified cash buyer","Wholesale / assignment to qualified cash buyer or wholesaler where legally permitted","Hard-money / fast-close investor","Renovation and resale","Seller financing / creative finance","Rental / BRRRR / long-term hold"],cashFirstRecommendation:"Evaluate fastest verified cash exit first. Compare net cash proceeds after payoff, liens, closing, assignment, transaction and selling costs; do not rank gross spread as net profit.",ownerVerification:{complete:verification.complete,missing:verification.missing},buyerMatches:d.disposition.matches.map(({buyer,email,matchLabel,matchScore,why,unknown,contactStatus,buyerPriority})=>({buyer,email,matchLabel,matchScore,why,unknown,contactStatus,buyerPriority})),proposedBuyerTerms:"Not generated until verified buyer requirements and owner-approved pricing are available."};
  d.disposition.packageReady=true;
  d.disposition.status="ready";
  d.disposition.summary=ranked.length?ranked.length+" potential buyer matches found; "+cashMatches.length+" cash/wholesale-first candidates; "+eligible.length+" meet saved criteria, active status and documented opt-in. Owner verification "+(verification.complete?"is complete":"is still required")+". No buyer has been contacted.":"No compatible saved buyer profile yet. AI will identify buyer criteria gaps; add verified buyers to expand the shortlist.";
  renderAutoDealFlow();
  const prompt="You are the CASH-FIRST disposition and underwriting AI for OWNER FINANCE AI PRO MAX PLUS. For every property, prioritize fastest realistic CASH conversion first: (1) direct cash sale to a verified cash buyer, (2) wholesale/assignment to a qualified cash buyer or wholesaler only where legally permitted and properly disclosed, (3) hard-money/fast-close investor, then (4) renovation and resale, (5) seller financing/creative finance, (6) rental/BRRRR/long-term hold. Do not assume cash buyers close faster without checking funding, proof of funds, title, access, inspection, contingencies and actual closing timeline. Estimate NET cash to owner/investor, not gross spread: subtract known mortgage/payoff, liens, seller concessions, closing, assignment, marketing, taxes and other known transaction costs; label missing costs and never treat unknown as zero. Compare estimated days to close only where evidence exists; otherwise say unknown. Do not invent or imply verified ownership, title, liens, leases, occupancy, comps, taxes, insurance, repairs, permits, zoning, financing approval, buyer funds or legal assignment rights. Clearly label RentCast estimates and seller/user supplied figures. Show cash-first exits side by side, followed by renovation and hold alternatives as fallback strategies. For each matched buyer, use only recorded criteria, place cash and wholesale buyers first, then fastest documented closing time, and say if contact permission or proof of funds is missing. Return: 1) fastest plausible cash route and confidence; 2) net cash calculation with every deduction and unknown; 3) ranked cash buyer/wholesaler shortlist; 4) fallback renovation, seller-finance and rental options; 5) key risks and unknowns; 6) exact verification steps before buyer distribution. Do not contact anyone, send anything, make offers, sign, or move money. Owner verification and explicit owner approval are mandatory. Data: "+JSON.stringify({package:d.disposition.package,aiUnderwriting:d.autoUnderwriting?.aiReview||"",matches:d.disposition.matches});
  try{const r=await fetch("/api/ai/analyze",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt})}),out=await r.json();if(!r.ok)throw new Error(out.error||"AI disposition review failed");d.disposition.aiReview=String(out.answer||"No review returned").slice(0,10000);d.disposition.aiStatus="complete"}
  catch(err){d.disposition.aiStatus="partial";d.disposition.aiReview="AI disposition review unavailable: "+String(err.message||err).slice(0,300)}
  d.disposition.status="ready";d.disposition.updatedAt=new Date().toISOString();d.disposition.summary=(d.disposition.summary||"")+" "+(d.disposition.aiStatus==="complete"?"AI prepared the internal disposition review.":"AI review needs retry.");
  try{localStorage.setItem("ofpmplus_workspace_v1",JSON.stringify(currentDeals()))}catch{}
  renderAutoDealFlow();
 }
 window.autoPrepareDealFlow=autoPrepareDealFlow;
 window.addEventListener("ofpm:deal-underwritten",e=>{const d=currentDeals().find(x=>String(x.id)===String(e.detail?.dealId));if(d)autoPrepareDealFlow(d)});
 function init(){
  if(!el("view-agents"))return;
  hydrateSettings();write(SETTINGS_KEY,settings);el("saveAgentSettings").addEventListener("click",saveSettings);
  el("buyerProfileForm").addEventListener("submit",saveBuyer);
  el("buyerResearchForm").addEventListener("submit",researchBuyers);
  const loadMatchDeal=()=>{const d=currentDeals().find(x=>x.id===el("agentMatchDeal").value);for(const [id,key] of [["matchPropertyType","propertyType"],["matchCondition","condition"],["matchFinance","acceptedFinance"],["matchClosingDays","closingDays"]])el(id).value=d?.[key]||""};
  el("agentMatchDeal").addEventListener("change",()=>{renderMatches();loadMatchDeal()});
  el("matchDealForm").addEventListener("submit",e=>{e.preventDefault();const d=currentDeals().find(x=>x.id===el("agentMatchDeal").value);if(!d){alert("Choose a saved property first.");return}for(const [id,key] of [["matchPropertyType","propertyType"],["matchCondition","condition"],["matchFinance","acceptedFinance"],["matchClosingDays","closingDays"]])d[key]=el(id).value;persist();renderMatches();alert("Property matching details saved locally.")});
  el("runAgentTeam").addEventListener("click",runAgentTeam);
  window.addEventListener("ofpm:buyer-profiles-updated",renderMatches);
  window.addEventListener("ofpm:cloud-buyers-updated",()=>{buyerProfiles=read(BUYERS_KEY,[]);renderBuyers();renderMatches()});
  window.addEventListener("ofpm:cloud-buyer-research-updated",renderBuyerResearch);
  window.addEventListener("ofpm:cloud-deals-updated",()=>{renderMatches();renderAutoDealFlow()});
  renderBuyers();renderBuyerResearch();renderMatches();renderOutreach();
  renderAutoDealFlow();renderBuyerPortalInvites();
  currentDeals().filter(d=>d.autoUnderwriting&&(d.autoUnderwriting.status==="complete"||d.autoUnderwriting.status==="partial")&&!d.disposition).forEach(d=>autoPrepareDealFlow(d));
  document.querySelectorAll('[data-view="agents"]').forEach(x=>x.addEventListener("click",()=>{setTimeout(()=>{renderMatches();renderBuyers();renderBuyerResearch();renderOutreach()},0)}));
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();