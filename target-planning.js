'use strict';
(function(root){
 const KEY='ofpmplus_weekly_production_v1',TARGETS=[200,250,300,400,500,750,1000,1500,2000];
 function plan(target){const n=TARGETS.includes(Number(target))?Number(target):200;return {weeklyTarget:n,perWorkday:n/5,perCalendarDay:n/7,illustrativeWeeklyTexts:n*2000,illustrativeWeeklyReplies:n*200,illustrativeWeeklyConversations:n*20,illustrativeWeeklyContracts:n};}
 let live=null; function current(){if(live!==null)return plan(live);try{return plan(JSON.parse(root.localStorage.getItem(KEY)||"{}").target)}catch{return plan(200)}} function setLive(n){live=plan(n).weeklyTarget} function clearLive(){live=null}  function context(){return 'Production planning context (device-local target, not completed deals; illustrative funnel estimates, not guarantees or actual activity): '+JSON.stringify(current())+'. Never initiate outreach, sign or spend.'}
 const api={KEY,TARGETS,plan,current,context,setLive,clearLive};if(typeof module!=='undefined')module.exports=api;root.OwnerFinanceTarget=api;
})(typeof window!=='undefined'?window:globalThis);
