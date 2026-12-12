"use strict";
(() => {
 const KEY="ofpmplus_weekly_production_v1";
 const TARGETS=[200,250,300,400,500,750,1000,1500,2000,"Unlimited"];
 const $=id=>document.getElementById(id);
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||"null")??fallback}catch{return fallback}};
 const saved=read(KEY,{});
 const CREW_KEY='ofpmplus_crew_plan_v1',crewSaved=read(CREW_KEY,{}),crew=$("crewChosen"),capacity=$("crewCapacity"),ratio=$("crewTargetRatio"),volume=$("crewUnlimitedVolume");
 if(crew&&capacity&&ratio&&volume){crew.value=crewSaved.chosen||5;capacity.value=crewSaved.capacity||100;ratio.value=crewSaved.ratio||20;volume.value=crewSaved.unlimitedVolume||200;}
 function renderCrew(){if(!crew||!capacity||!ratio||!volume)return;const number=(el,fallback,max)=>{const n=Number(el.value);return Number.isInteger(n)&&n>=1&&n<=max?n:fallback};const chosen=number(crew,5,100),cap=number(capacity,100,100000),r=number(ratio,20,10000),daily=number(volume,200,1000000),goal=window.OwnerFinanceTarget.current().perWorkday,unlimited=goal==="Uncapped",attempts=unlimited?daily:Math.ceil(goal*5),suggested=unlimited?Math.ceil(attempts/cap):Math.max(Math.ceil(goal/r),Math.ceil(attempts/cap));$("crewChosenDisplay").textContent=String(chosen);$("crewAttempts").textContent=String(attempts);$("crewSuggested").textContent=String(suggested);$("crewUnlimitedWrap").hidden=!unlimited;try{localStorage.setItem(CREW_KEY,JSON.stringify({chosen,capacity:cap,ratio:r,unlimitedVolume:daily}))}catch{}}
 if(crew&&capacity&&ratio&&volume){for(const el of [crew,capacity,ratio,volume])el.addEventListener('input',renderCrew);window.addEventListener('ofpm:target-updated',renderCrew);}

 const target=$("weeklyDealTarget"),targetValue=$("weeklyDealTargetValue");
 const closed=$("weeklyDealsClosed"),rate=$("weeklyLeadConversion"),leads=$("weeklyLeadsReceived");
 if(!target||!closed||!rate||!leads)return;
 target.value=String(Math.max(0,TARGETS.indexOf(saved.target==="Unlimited"?"Unlimited":Number(saved.target))<0?0:TARGETS.indexOf(saved.target==="Unlimited"?"Unlimited":Number(saved.target))));
 closed.value=String(Math.max(0,Number(saved.closed)||0));
 rate.value=String(Math.max(.1,Math.min(100,Number(saved.rate)||1)));
 leads.value=String(Math.max(0,Number(saved.leads)||0));
 const fields={texts:$("funnelTexts"),calls:$("funnelCalls"),replyRate:$("funnelReplyRate"),conversationRate:$("funnelConversationRate"),contractRate:$("funnelContractRate")};
 function loadFunnel(s){for(const k of Object.keys(fields))fields[k].value=String(s?.[k]??window.OwnerFinanceTarget.defaults[k])} loadFunnel(saved.funnel);
 const funnelValues=()=>Object.fromEntries(Object.entries(fields).map(([k,e])=>[k,e.value]));
 const estimate=n=>Number(n.toFixed(4)).toLocaleString("en-US",{maximumFractionDigits:4});
 const fmt=n=>Number(n||0).toLocaleString("en-US");
 function render(){
  const goal=TARGETS[Math.max(0,Math.min(9,Number(target.value)||0))],done=Math.max(0,Number(closed.value)||0);
  const conversion=Math.max(.1,Math.min(100,Number(rate.value)||1)),leadCount=Math.max(0,Number(leads.value)||0);
  const unlimited=goal==="Unlimited",pct=unlimited?0:Math.round(done/goal*100),needed=unlimited?null:Math.ceil(goal/(conversion/100)),gap=unlimited?null:Math.max(0,needed-leadCount);
  const plan=window.OwnerFinanceTarget.plan(goal,funnelValues()); $("targetReplies").textContent=estimate(plan.estimatedReplies); $("targetConversations").textContent=estimate(plan.estimatedConversations); $("targetContracts").textContent=estimate(plan.estimatedContracts); $("targetGap").textContent=unlimited?"Uncapped":estimate(plan.estimatedGoalGap); targetValue.textContent=unlimited?"Unlimited":goal+" deals / week";
  $("weeklyDealProgressText").textContent=unlimited?done+" completed · Unlimited target":done+" / "+goal+" · "+pct+"%";
  $("weeklyDealProgressBar").style.width=Math.min(100,pct)+"%";
  $("weeklyDealsRemaining").textContent=unlimited?"Uncapped":String(Math.max(0,goal-done));
  $("weeklyDealsPerDay").textContent=unlimited?"Uncapped":(goal/5).toFixed(1).replace(/\.0$/,"");
  $("weeklyDealsPerCalendarDay").textContent=unlimited?"Uncapped":(goal/7).toFixed(1);
  $("weeklyLeadsNeeded").textContent=unlimited?"Uncapped":needed.toLocaleString("en-US");
  $("weeklyLeadGap").textContent=unlimited?"Uncapped":gap.toLocaleString("en-US");
  $("weeklyLeadsPerDay").textContent=unlimited?"Uncapped":Math.ceil(needed/5).toLocaleString("en-US");
  $("productionTargetStatus").textContent=unlimited?"Planning target is Unlimited; derived pace and lead needs are uncapped, not guaranteed.":done>=goal?"Weekly target reached or exceeded. More closings can count beyond the target; planning continues. Confirm closings in the pipeline records too.":"Planning pace: "+(goal/5).toFixed(1)+" closings per workday. Lead volume uses your "+conversion+"% estimated conversion rate.";
  window.OwnerFinanceTarget.setLive(goal,plan.assumptions); try{localStorage.setItem(KEY,JSON.stringify({target:goal,closed:done,rate:conversion,leads:leadCount,funnel:plan.assumptions,updatedAt:new Date().toISOString()}))}catch{ $("productionTargetStatus").textContent+=" Could not save target on this device; it may not persist after reload." } window.dispatchEvent(new Event("ofpm:target-updated"));
 }
 function startOfWeek(d){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));x.setHours(0,0,0,0);return x}
 function closedThisWeek(deals){
  const from=startOfWeek(new Date()),now=new Date();
  return deals.filter(d=>{const raw=d.closeout?.closedDate;if(!raw||!d.closeout?.ownerConfirmedAt||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(raw))return false;const p=raw.split("-").map(Number),dt=new Date(p[0],p[1]-1,p[2],12);return dt.getFullYear()===p[0]&&dt.getMonth()===p[1]-1&&dt.getDate()===p[2]&&dt>=from&&dt<=now}).length;
 }
 function pipelineCounts(records){
  const get=(key,fallback)=>{const found=records.find(r=>r.key===key);return found?found.value:fallback};
  const deals=get("ofpmplus_workspace_v1",[]),sellers=get("ofpmplus_seller_crm_v1",[]);
  const offers=get("ofpmplus_buyer_room_v1",[]),contracts=get("ofpmplus_contract_queue_v1",[]);
  const buyers=get("ofpmplus_cash_buyer_profiles_v1",[]),invites=get("ofpmplus_buyer_portal_v1",[]);
  const ds=Array.isArray(deals)?deals:[],ss=Array.isArray(sellers)?sellers:[];
  const os=Array.isArray(offers)?offers:[],cs=Array.isArray(contracts)?contracts:[];
  const bs=Array.isArray(buyers)?buyers:[],is=Array.isArray(invites)?invites:[];
  const closed=ds.filter(d=>d&&d.status==="Closed"&&d.closeout?.ownerConfirmedAt&&/^\d{4}-\d{2}-\d{2}$/.test(String(d.closeout?.closedDate||"")));
  const uniqueClosed=new Set(closed.map(d=>String(d.id||"")).filter(Boolean));
  return {
   cloudPipelineSellerLeads:ss.length,
   cloudPipelineDeals:ds.length,
   cloudPipelineUnderwritten:ds.filter(d=>["complete","partial"].includes(d.autoUnderwriting?.status)).length,
   cloudPipelineMatches:ds.reduce((n,d)=>n+(Array.isArray(d.disposition?.matches)?d.disposition.matches.length:0),0),
   cloudPipelineBuyers:bs.length,
   cloudPipelineOffers:os.length,
   cloudPipelineInvites:is.filter(x=>!x.revokedAt).length,
   cloudPipelineResponses:is.reduce((n,x)=>n+(Array.isArray(x.responses)?x.responses.length:0),0),
   cloudPipelineDrafts:cs.filter(c=>c.kind==="Outgoing draft"&&c.status==="Draft - not approved").length,
   cloudPipelineClosed:uniqueClosed.size,
   cloudPipelineClosedWeek:closedThisWeek(closed)
  };
 }
 function renderLocalPipeline(){
  const deals=read("ofpmplus_workspace_v1",[]),sellers=read("ofpmplus_seller_crm_v1",[]);
  const offers=read("ofpmplus_buyer_room_v1",[]),contracts=read("ofpmplus_contract_queue_v1",[]);
  const validDeals=Array.isArray(deals)?deals:[],validSellers=Array.isArray(sellers)?sellers:[];
  const validOffers=Array.isArray(offers)?offers:[],validContracts=Array.isArray(contracts)?contracts:[];
  const closed=validDeals.filter(d=>d.status==="Closed");
  const values={
   pipelineSellerLeads:validSellers.length,
   pipelineDeals:validDeals.length,
   pipelineUnderwritten:validDeals.filter(d=>["complete","partial"].includes(d.autoUnderwriting?.status)).length,
   pipelineBuyerMatches:validDeals.reduce((n,d)=>n+(Array.isArray(d.disposition?.matches)?d.disposition.matches.length:0),0),
   pipelineBuyerOffers:validOffers.length,
   pipelinePendingDocs:validContracts.filter(c=>c.kind==="Outgoing draft"&&c.status==="Draft - not approved").length,
   pipelineClosedTotal:closed.length,
   pipelineClosedWeek:closedThisWeek(closed)
  };
  for(const [id,value] of Object.entries(values)){const node=$(id);if(node)node.textContent=fmt(value)}
  const note=$("pipelineSnapshotNote");
  if(note)note.textContent="Updated "+new Date().toLocaleTimeString()+". Device-only records; upload separately in Settings to make them available in your encrypted cloud account. Buyer responses are held in the cloud portal.";
 }
 async function api(url){
  const response=await fetch(url,{credentials:"same-origin",headers:{"Accept":"application/json"}});
  let data={};try{data=await response.json()}catch{}
  if(!response.ok)throw new Error(data.error||("Request failed ("+response.status+")."));
  return data;
 }
 async function loadCloudPipeline(){
  const button=$("refreshCloudPipeline"),note=$("cloudPipelineNote");
  if(button)button.disabled=true;
  if(note)note.textContent="Checking secure account and retrieving your encrypted cloud records…";
  try{
   const health=await api("/api/health");
   if(!health.databaseConfigured)throw new Error("Secure cloud database is not connected yet. The device dashboard remains available.");
   if(!health.databaseReady)throw new Error("Cloud database security setup is not complete. Check Settings before using cloud reporting.");
   if(!health.cloudEncryptionConfigured)throw new Error("Cloud encryption is not configured yet. No cloud records were read.");
   const me=await api("/api/auth/me");
   if(!me.authenticated)throw new Error("Sign in under Settings → Secure account & encrypted cloud sync, then load this snapshot again.");
   const data=await api("/api/workspace/sync");
   if(!Array.isArray(data.records))throw new Error("The cloud returned an unexpected record format.");
   const values=pipelineCounts(data.records);
   for(const [id,value] of Object.entries(values)){const node=$(id);if(node)node.textContent=fmt(value)}
   const verified=Number(values.cloudPipelineClosed)||0,unlocked=verified>=200;
   const countNode=$("integrationVerifiedClosings"),badge=$("stagedIntegrationsBadge"),status=$("stagedIntegrationsStatus"),active=$("integrationActiveCount"),csv=$("importMotivatedCsv");
   const cashBadge=$("cashBuyerUnlockBadge"),cashCount=$("cashBuyerVerifiedClosings"),cashStatus=$("cashBuyerUnlockStatus"),cashActive=$("cashBuyerActiveCount"),cashUnlocked=verified>=20;
   for(const id of ["cashProviderInvestorBase","cashProviderAgreedment","cashProviderIndex","cashProviderCartel"]){const node=$(id);if(node)node.textContent=cashUnlocked?"UNLOCKED · READY TO CONNECT":"LOCKED · OFF"}
   if(cashCount)cashCount.textContent=fmt(verified);
   if(cashBadge){cashBadge.textContent=cashUnlocked?"CASH-BUYER LISTS UNLOCKED · "+fmt(verified)+" / 20":"CASH-BUYER LISTS LOCKED · "+fmt(verified)+" / 20";cashBadge.classList.toggle("success",cashUnlocked)}
   if(cashActive)cashActive.textContent="0";
   if(cashStatus)cashStatus.textContent=cashUnlocked?"20-deal milestone reached. All four cash-buyer providers are unlocked together and ready for your approval. iSpeedToLead remains enabled. Provider accounts and paid plans still require your authorization.":"Cash-buyer data providers remain OFF. "+fmt(Math.max(0,20-verified))+" more unique owner-confirmed cloud closings are required. Manual progress entries do not count.";

   for(const id of ["providerPropstream","providerBatchLeads","providerDealMachine"]){const node=$(id);if(node)node.textContent=unlocked?"UNLOCKED · READY TO CONNECT":"LOCKED · OFF"}
   if(countNode)countNode.textContent=fmt(verified);
   if(badge){badge.textContent=unlocked?"OTHER PROVIDERS UNLOCKED · "+fmt(verified)+" / 200":"OTHER PROVIDERS LOCKED · "+fmt(verified)+" / 200";badge.classList.toggle("success",unlocked)}
   if(active)active.textContent="1";
   if(csv)csv.disabled=false;
   if(status)status.textContent=unlocked?"Milestone reached: all three staged providers are unlocked together and ready for connection. iSpeedToLead intake remains enabled. Each provider still needs your account authorization and any required paid plan; nothing is purchased or connected automatically.":"iSpeedToLead intake remains enabled. PropStream, BatchLeads and DealMachine stay OFF until "+fmt(Math.max(0,200-verified))+" more unique owner-confirmed cloud closings are verified in encrypted cloud records. Manual target entries do not count.";
   const newest=data.records.reduce((latest,r)=>{const t=Date.parse(r.updatedAt||"");return Number.isFinite(t)?Math.max(latest,t):latest},0);
   const savedAt=newest?new Date(newest).toLocaleString():"No saved record timestamp";
   if(note)note.textContent="Secure cloud snapshot loaded for "+(me.user?.email||"your account")+". "+data.records.length+" encrypted records retrieved. Latest record update: "+savedAt+". This is the last uploaded cloud copy; newer changes on another device are not included until uploaded.";
  }catch(error){
   for(const id of ["cloudPipelineSellerLeads","cloudPipelineDeals","cloudPipelineUnderwritten","cloudPipelineMatches","cloudPipelineBuyers","cloudPipelineOffers","cloudPipelineInvites","cloudPipelineResponses","cloudPipelineDrafts","cloudPipelineClosed","cloudPipelineClosedWeek"]){const node=$(id);if(node)node.textContent="—"}
   for(const id of ["cashBuyerVerifiedClosings","integrationVerifiedClosings"]){const node=$(id);if(node)node.textContent="—"}
   for(const id of ["cashProviderInvestorBase","cashProviderAgreedment","cashProviderIndex","cashProviderCartel","providerPropstream","providerBatchLeads","providerDealMachine"]){const node=$(id);if(node)node.textContent="STATUS UNKNOWN · NOT ACTIVATED"}
   const cashBadgeNode=$("cashBuyerUnlockBadge"),cashStatusNode=$("cashBuyerUnlockStatus");
   if(cashBadgeNode)cashBadgeNode.textContent="VERIFY CLOUD RECORDS";
   if(cashStatusNode)cashStatusNode.textContent="Cloud milestone status unavailable. No provider activation is authorized.";
   if(note)note.textContent=error.message||"Cloud snapshot could not be loaded.";
  }finally{if(button)button.disabled=false}
 }
 [target,closed,rate,leads,...Object.values(fields)].forEach(el=>el.addEventListener("input",render));
 $("refreshProductionPipeline")?.addEventListener("click",renderLocalPipeline);
 $("refreshCloudPipeline")?.addEventListener("click",loadCloudPipeline);
 window.addEventListener("storage",event=>{if(event.key===KEY){window.OwnerFinanceTarget.clearLive();const fresh=read(KEY,{});target.value=String(Math.max(0,TARGETS.indexOf(fresh.target==="Unlimited"?"Unlimited":Number(fresh.target))));closed.value=String(Math.max(0,Number(fresh.closed)||0));rate.value=String(Math.max(.1,Math.min(100,Number(fresh.rate)||1)));leads.value=String(Math.max(0,Number(fresh.leads)||0));loadFunnel(fresh.funnel);render();}});
 window.addEventListener("focus",renderLocalPipeline);
 window.addEventListener("pageshow",renderLocalPipeline);
 render();renderLocalPipeline();
})();