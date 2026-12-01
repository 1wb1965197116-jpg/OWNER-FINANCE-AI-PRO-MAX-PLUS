"use strict";
(() => {
 const KEY="ofpmplus_weekly_production_v1";
 const $=id=>document.getElementById(id);
 const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch{return {}}};
 const saved=read();
 const target=$("weeklyDealTarget"),targetValue=$("weeklyDealTargetValue"),closed=$("weeklyDealsClosed");
 if(!target||!closed)return;
 target.value=String([25,30,35,40,45,50,55,60,65,70,75,80,85,90,95,100].includes(Number(saved.target))?Number(saved.target):25);
 closed.value=String(Math.max(0,Number(saved.closed)||0));
 function render(){
  const goal=Math.max(25,Math.min(100,Number(target.value)||25));
  const done=Math.max(0,Number(closed.value)||0);
  const pct=Math.round(done/goal*100);
  targetValue.textContent=goal+" deals / week";
  $("weeklyDealProgressText").textContent=done+" / "+goal+" · "+pct+"%";
  $("weeklyDealProgressBar").style.width=Math.min(100,pct)+"%";
  $("weeklyDealsRemaining").textContent=String(Math.max(0,goal-done));
  $("weeklyDealsPerDay").textContent=(goal/5).toFixed(1).replace(/\.0$/,"");
  $("weeklyDealsPerCalendarDay").textContent=(goal/7).toFixed(1);
  $("productionTargetStatus").textContent=done>=goal?"Weekly target reached. Keep recording verified closings; the target resets only when you change the actual count.":"Planning pace only: "+(goal/5).toFixed(1)+" closings per workday across five workdays. Actual closings must be entered and verified.";
  try{localStorage.setItem(KEY,JSON.stringify({target:goal,closed:done,updatedAt:new Date().toISOString()}))}catch{}
 }
 target.addEventListener("input",render);
 closed.addEventListener("input",render);
 render();
})();