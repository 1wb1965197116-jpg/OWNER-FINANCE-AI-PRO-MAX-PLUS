"use strict";
(() => {
 const KEY="ofpmplus_weekly_production_v1",TARGETS=[25,30,40,50,60,70,80,90,100],$=id=>document.getElementById(id);
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||"null")??fallback}catch{return fallback}};
 const saved=read(KEY,{}),target=$("weeklyDealTarget"),targetValue=$("weeklyDealTargetValue"),closed=$("weeklyDealsClosed"),rate=$("weeklyLeadConversion"),leads=$("weeklyLeadsReceived");
 if(!target||!closed||!rate||!leads)return;
 target.value=String(Math.max(0,TARGETS.indexOf(Number(saved.target))<0?0:TARGETS.indexOf(Number(saved.target))));
 closed.value=String(Math.max(0,Number(saved.closed)||0));
 rate.value=String(Math.max(.1,Math.min(100,Number(saved.rate)||1)));
 leads.value=String(Math.max(0,Number(saved.leads)||0));
 function render(){
  const goal=TARGETS[Math.max(0,Math.min(8,Number(target.value)||0))],done=Math.max(0,Number(closed.value)||0);
  const conversion=Math.max(.1,Math.min(100,Number(rate.value)||1)),leadCount=Math.max(0,Number(leads.value)||0);
  const pct=Math.round(done/goal*100),needed=Math.ceil(goal/(conversion/100)),gap=Math.max(0,needed-leadCount);
  targetValue.textContent=goal+" deals / week";
  $("weeklyDealProgressText").textContent=done+" / "+goal+" · "+pct+"%";
  $("weeklyDealProgressBar").style.width=Math.min(100,pct)+"%";
  $("weeklyDealsRemaining").textContent=String(Math.max(0,goal-done));
  $("weeklyDealsPerDay").textContent=(goal/5).toFixed(1).replace(/\.0$/,"");
  $("weeklyDealsPerCalendarDay").textContent=(goal/7).toFixed(1);
  $("weeklyLeadsNeeded").textContent=needed.toLocaleString("en-US");
  $("weeklyLeadGap").textContent=gap.toLocaleString("en-US");
  $("weeklyLeadsPerDay").textContent=Math.ceil(needed/5).toLocaleString("en-US");
  $("productionTargetStatus").textContent=done>=goal?"Weekly closing target reached. Confirm closings in the pipeline records too.":"Planning pace: "+(goal/5).toFixed(1)+" closings per workday. Lead volume uses your "+conversion+"% estimated conversion rate.";
  try{localStorage.setItem(KEY,JSON.stringify({target:goal,closed:done,rate:conversion,leads:leadCount,updatedAt:new Date().toISOString()}))}catch{}
 }
 const fmt=n=>Number(n||0).toLocaleString("en-US");
 function startOfWeek(d){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));x.setHours(0,0,0,0);return x}
 function renderPipeline(){
  const deals=read("ofpmplus_workspace_v1",[]),sellers=read("ofpmplus_seller_crm_v1",[]),offers=read("ofpmplus_buyer_room_v1",[]),contracts=read("ofpmplus_contract_queue_v1",[]);
  const validDeals=Array.isArray(deals)?deals:[],validSellers=Array.isArray(sellers)?sellers:[],validOffers=Array.isArray(offers)?offers:[],validContracts=Array.isArray(contracts)?contracts:[];
  const reviewed=validDeals.filter(d=>["complete","partial"].includes(d.autoUnderwriting?.status)).length;
  const matches=validDeals.reduce((n,d)=>n+(Array.isArray(d.disposition?.matches)?d.disposition.matches.length:0),0);
  const pending=validContracts.filter(c=>c.kind==="Outgoing draft"&&c.status==="Draft - not approved").length;
  const closedDeals=validDeals.filter(d=>d.status==="Closed"),weekStart=startOfWeek(new Date()),now=new Date();
  const closedWeek=closedDeals.filter(d=>{const raw=d.closeout?.closedDate;if(!raw)return false;const dt=new Date(raw+"T12:00:00");return !Number.isNaN(dt.getTime())&&dt>=weekStart&&dt<=now}).length;
  const values={pipelineSellerLeads:validSellers.length,pipelineDeals:validDeals.length,pipelineUnderwritten:reviewed,pipelineBuyerMatches:matches,pipelineBuyerOffers:validOffers.length,pipelinePendingDocs:pending,pipelineClosedTotal:closedDeals.length,pipelineClosedWeek:closedWeek};
  for(const [id,value] of Object.entries(values)){const node=$(id);if(node)node.textContent=fmt(value)}
  const note=$("pipelineSnapshotNote");if(note)note.textContent="Updated "+new Date().toLocaleTimeString()+". Counts reflect this browser's saved records only. AI underwriting includes complete or partial runs; buyer matches are candidate matches, not commitments. Closed-this-week requires a recorded close date.";
 }
 [target,closed,rate,leads].forEach(el=>el.addEventListener("input",render));
 $("refreshProductionPipeline")?.addEventListener("click",renderPipeline);
 window.addEventListener("focus",renderPipeline);
 window.addEventListener("pageshow",renderPipeline);
 render();renderPipeline();
})();