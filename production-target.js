"use strict";
(() => {
 const KEY="ofpmplus_weekly_production_v1",TARGETS=[25,30,40,50,60,70,80,90,100],$=id=>document.getElementById(id);
 const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch{return {}}};
 const saved=read(),target=$("weeklyDealTarget"),targetValue=$("weeklyDealTargetValue"),closed=$("weeklyDealsClosed"),rate=$("weeklyLeadConversion"),leads=$("weeklyLeadsReceived");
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
  $("productionTargetStatus").textContent=done>=goal?"Weekly closing target reached. Record verified closings for accurate tracking.":"Planning pace: "+(goal/5).toFixed(1)+" closings per workday. Lead volume uses your "+conversion+"% estimated conversion rate.";
  try{localStorage.setItem(KEY,JSON.stringify({target:goal,closed:done,rate:conversion,leads:leadCount,updatedAt:new Date().toISOString()}))}catch{}
 }
 [target,closed,rate,leads].forEach(el=>el.addEventListener("input",render));render();
})();