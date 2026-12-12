"use strict";
(() => {
 const $=id=>document.getElementById(id);
 const KEY="ofpmplus_workspace_v1";
 const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v:[]}catch{return[]}};
 const localDate=d=>{const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");return y+"-"+m+"-"+day};
 function render(){
  const TARGET=window.OwnerFinanceTarget.current().perWorkday,uncapped=TARGET==="Uncapped"; const deals=read(),now=new Date(),today=localDate(now),weekday=now.getDay(),isWorkday=weekday>=1&&weekday<=5;
  const closed=deals.filter(d=>d&&d.status==="Closed"&&d.closeout?.ownerConfirmedAt&&d.closeout?.closedDate===today);
  const unique=new Set(closed.map(d=>String(d.id||"")).filter(Boolean));
  const actual=unique.size,remaining=isWorkday&&!uncapped?Math.max(0,TARGET-actual):0,pct=isWorkday&&!uncapped?Math.round(actual/TARGET*100):0;
  const target=$("dailyClosingTargetValue"),count=$("dailyClosingActual"),gap=$("dailyClosingRemaining"),bar=$("dailyClosingProgressBar"),label=$("dailyClosingProgressText"),status=$("dailyClosingTargetStatus");
  if(!target||!count||!gap||!bar||!label||!status)return;
  target.textContent=isWorkday?TARGET.toLocaleString("en-US"):"—";count.textContent=actual.toLocaleString("en-US");gap.textContent=isWorkday?(uncapped?"Uncapped":remaining.toLocaleString("en-US")):"Weekend research";bar.style.width=Math.min(100,pct)+"%";label.textContent=isWorkday?(uncapped?actual+" owner-confirmed closings today · Uncapped":actual+" / "+TARGET+" owner-confirmed closings today · "+pct+"%"):"Weekend research mode · weekday closing target resumes Monday";
  status.textContent=isWorkday?(uncapped?"Daily planning target is uncapped. Only deals marked Closed with an owner-confirmed closing date count.":actual>=TARGET?"Daily target reached or exceeded. More closings can count beyond the target; planning continues. Only owner-confirmed closings count.":"Remaining: "+remaining+" owner-confirmed closings today. Monday–Friday target: "+TARGET+". Only deals marked Closed with an owner-confirmed closing date are counted."):"Weekend operating mode: new listings and acquisition discoveries go directly into the Deal Analyzer or Seller CRM and can continue through research and preliminary underwriting. Your signature and final approval remain required.";
 }
 window.addEventListener("load",render);window.addEventListener("focus",render);window.addEventListener("pageshow",render);window.addEventListener("storage",render);window.addEventListener("ofpm:deal-activity-updated",render);window.addEventListener("ofpm:target-updated",render);render();
})();
