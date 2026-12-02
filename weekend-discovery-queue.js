"use strict";
(() => {
 const KEY="ofpmplus_weekend_discoveries_v1";
 const $=id=>document.getElementById(id);
 const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v:[]}catch{return[]}};
 const write=v=>{try{localStorage.setItem(KEY,JSON.stringify(v))}catch{}};
 const isWeekend=d=>d.getDay()===0||d.getDay()===6;
 const mondayDate=d=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()+((8-x.getDay())%7||0));if(x.getDay()===0)x.setDate(x.getDate()+1);return x.toISOString().slice(0,10)};
 function capture(results,context){
  if(!isWeekend(new Date())||!Array.isArray(results))return 0;
  const rows=read(),known=new Set(rows.map(x=>x.url).filter(Boolean));let added=0;
  for(const x of results){const url=String(x.url||"");if(!url||known.has(url))continue;known.add(url);rows.unshift({id:"wknd-"+Date.now()+"-"+Math.random().toString(36).slice(2,8),title:String(x.title||"Untitled source"),url,description:String(x.description||""),category:String(x.category||"Research"),country:String(context?.country||""),location:String(context?.location||""),currency:String(context?.currency||""),foundAt:new Date().toISOString(),reviewStatus:"Queued for Monday review"});added++}
  write(rows);render();return added;
 }
 function render(){
  const host=$("weekendDiscoveryQueue");if(!host)return;
  const rows=read(),today=new Date(),weekend=isWeekend(today);
  host.innerHTML='<div class="production-metrics"><div><small>Saved weekend discoveries</small><b>'+rows.length.toLocaleString("en-US")+'</b></div><div><small>Queue status</small><b>'+(weekend?"Collecting":"Ready for review")+'</b></div></div>'+
   (rows.length?'<div class="live-list-grid">'+rows.slice(0,30).map((x,i)=>'<article class="live-list-card"><b>'+String(x.title).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</b><span>'+String(x.category)+' · '+String(x.country||"Market not specified")+'</span><small>'+String(x.location||"")+' · Found '+new Date(x.foundAt).toLocaleString()+'</small><a class="secondary small" href="'+String(x.url).replace(/"/g,"%22")+'" target="_blank" rel="noopener noreferrer">Open source ↗</a><small>Unverified research — owner review required</small></article>').join("")+'</div>':'<p class="muted">No weekend discoveries saved yet. Saturday and Sunday acquisition-search results will be stored here for Monday review.</p>')+
   '<p class="muted">'+(weekend?"Weekend research stays queued; it does not count as a closing.":"Saved weekend research remains here for Monday processing. Records are retained on this device until cleared.")+'</p>';
  const clear=$("clearWeekendQueue");if(clear)clear.disabled=!rows.length;
 }
 $("clearWeekendQueue")?.addEventListener("click",()=>{if(confirm("Clear the saved weekend research queue on this device?")){write([]);render()}});
 window.OwnerFinanceWeekendQueue={capture,render,read,isWeekend};
 window.addEventListener("load",render);window.addEventListener("focus",render);window.addEventListener("pageshow",render);render();
})();