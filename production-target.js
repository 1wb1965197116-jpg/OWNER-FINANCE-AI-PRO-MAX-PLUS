"use strict";
(() => {
 const KEY="ofpmplus_weekly_production_v1";
 const TARGETS=[25,30,40,50,60,70,80,90,100];
 const $=id=>document.getElementById(id);
 const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch{return {}}};
 const saved=read(),target=$("weeklyDealTarget"),targetValue=$("weeklyDealTargetValue"),closed=$("weeklyDealsClosed");
 if(!target||!closed)return;
 target.value=String(Math.max(0,TARGETS.indexOf(Number(saved.target))<0?0:TARGETS.indexOf(Number(saved.target))));
 closed.value=String(Math.max(0,Number(saved.closed)||0));
 function render(){
  const goal=TARGETS[Math.max(0,Math.min(8,Number(target.value)||0))];
  const done=Math.max(0,Number(closed.value)||0),pct=Math.round(done/goal*100);
  targetValue.textContent=goal+" deals / week";
  $("weeklyDealProgressText").textContent=done+" / "+goal+" · "+pct+"%";
  $("weeklyDealProgressBar").style.width=Math.min(100,pct)+"%";
  $("weeklyDealsRemaining").textContent=String(Math.max(0,goal-done));
  $("weeklyDealsPerDay").textContent=(goal/5).toFixed(1).replace(/\.0$/,"");
  $("weeklyDealsPerCalendarDay").textContent=(goal/7).toFixed(1);
  $("productionTargetStatus").textContent=done>=goal?"Weekly target reached. Keep recording verified closings; the target resets only when you change the actual count.":"Planning pace only: "+(goal/5).toFixed(1)+" closings per workday across five workdays. Actual closings must be entered and verified.";
  try{localStorage.setItem(KEY,JSON.stringify({target:goal,closed:done,updatedAt:new Date().toISOString()}))}catch{}
 }
 target.addEventListener("input",render);closed.addEventListener("input",render);render();
})();