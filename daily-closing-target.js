"use strict";
(() => {
 const $=id=>document.getElementById(id);
 const KEY="ofpmplus_workspace_v1";
 const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v:[]}catch{return[]}};
 const localDate=d=>{const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");return y+"-"+m+"-"+day};
 function render(){
  const TARGET=window.OwnerFinanceTarget.daily(),unlimited=TARGET==="Unlimited"; const deals=read(),now=new Date(),today=localDate(now),weekday=now.getDay(),isWorkday=weekday>=1&&weekday<=5;
  const closed=deals.filter(d=>d&&d.status==="Closed"&&d.closeout?.ownerConfirmedAt&&d.closeout?.closedDate===today);
  const unique=new Set(closed.map(d=>String(d.id||"")).filter(Boolean));
  const actual=unique.size,remaining=isWorkday&&!unlimited?Math.max(0,TARGET-actual):0,pct=isWorkday&&!unlimited?Math.min(100,Math.round(actual/TARGET*100)):0;
  const target=$("dailyClosingTargetValue"),count=$("dailyClosingActual"),gap=$("dailyClosingRemaining"),bar=$("dailyClosingProgressBar"),label=$("dailyClosingProgressText"),status=$("dailyClosingTargetStatus");
  if(!target||!count||!gap||!bar||!label||!status)return;
  target.textContent=isWorkday?unlimited?"Unlimited":TARGET.toLocaleString("en-US"):"—";count.textContent=actual.toLocaleString("en-US");gap.textContent=isWorkday?(unlimited?"Uncapped":remaining.toLocaleString("en-US")):"Weekend research";bar.style.width=pct+"%";label.textContent=isWorkday?(unlimited?actual+" owner-confirmed closings today · Unlimited target":actual+" / "+TARGET+" owner-confirmed closings today · "+pct+"%"):"Weekend research mode · weekday closing target resumes Monday";
  status.textContent=isWorkday?(unlimited?"Unlimited daily planning target; remaining and lead estimates are uncapped. Only owner-confirmed closings count.":actual>=TARGET?"Daily target reached based on owner-confirmed closing dates.":"Remaining: "+remaining+" owner-confirmed closings today. Monday–Friday target: "+TARGET+". Only deals marked Closed with an owner-confirmed closing date are counted."):"Weekend operating mode: new listings and acquisition discoveries go directly into the Deal Analyzer or Seller CRM and can continue through research and preliminary underwriting. Your signature and final approval remain required.";
 }
 window.addEventListener("load",render);window.addEventListener("focus",render);window.addEventListener("pageshow",render);window.addEventListener("storage",render);window.addEventListener("ofpm:deal-activity-updated",render);window.addEventListener("ofpm:target-updated",render);render();
})();
