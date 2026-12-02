"use strict";
(function(root){
 const STATUSES=["open","requested","received","owner_reviewed","issue","not_applicable"];
 const LABELS={open:"Not started",requested:"Requested",received:"Received",owner_reviewed:"Owner reviewed",issue:"Issue found",not_applicable:"Not applicable"};
 function normalizeRecord(raw={}){
  if(raw===true)raw={status:"owner_reviewed"};
  const status=STATUSES.includes(raw.status)?raw.status:"open";
  return {status,sourceName:String(raw.sourceName||"").slice(0,180),sourceUrl:String(raw.sourceUrl||"").slice(0,1000),checkedAt:String(raw.checkedAt||"").slice(0,40),notes:String(raw.notes||"").slice(0,3000)};
 }
 function summarize(groups,records={}){
  const rows=[];let counts={open:0,requested:0,received:0,owner_reviewed:0,issue:0,not_applicable:0};
  (Array.isArray(groups)?groups:[]).forEach((g,gi)=>(Array.isArray(g[1])?g[1]:[]).forEach((label,i)=>{
   const key=gi+"-"+i,record=normalizeRecord(records[key]||((records.checks||{})[key]?{status:"owner_reviewed"}:{}));
   counts[record.status]++;rows.push({key,group:String(g[0]||""),label:String(label),...record});
  }));
  const applicable=rows.filter(x=>x.status!=="not_applicable"),complete=applicable.filter(x=>x.status==="owner_reviewed").length;
  const issues=rows.filter(x=>x.status==="issue"),missing=rows.filter(x=>x.status==="open"||x.status==="requested"||x.status==="received");
  return {rows,counts,total:rows.length,applicable:applicable.length,complete,issues,missing,completionPercent:applicable.length?Math.round(complete/applicable.length*100):0,gate:issues.length?"Issues recorded":missing.length?"Diligence outstanding":"Owner review recorded — professional verification still required",disclaimer:"This register records owner-entered workflow status only. It does not independently verify source documents, ownership, title, legal compliance, market value, rent, condition, insurance, financing or any third-party statement."};
 }
 function buildReport(address,summary,createdAt=new Date().toISOString()){
  const lines=["PROPERTY DUE-DILIGENCE REVIEW", "Property: "+(address||"Address not entered"),"Generated: "+createdAt,"Overall: "+summary.gate,"Owner-review completion: "+summary.complete+" / "+summary.applicable+" applicable items ("+summary.completionPercent+"%)","Status counts: "+Object.entries(summary.counts).map(([k,v])=>LABELS[k]+": "+v).join(" | "),"","ITEM REGISTER"];
  summary.rows.forEach(x=>{lines.push("["+LABELS[x.status]+"] "+x.group+" — "+x.label);if(x.sourceName)lines.push("  Source: "+x.sourceName);if(x.sourceUrl)lines.push("  Source URL: "+x.sourceUrl);if(x.checkedAt)lines.push("  Checked date: "+x.checkedAt);if(x.notes)lines.push("  Notes: "+x.notes)});
  lines.push("","LIMITATIONS",summary.disclaimer,"This report is not an appraisal, title report, inspection, legal opinion, financing approval, or recommendation to purchase.");
  return lines.join("\n");
 }
 const api={STATUSES,LABELS,normalizeRecord,summarize,buildReport};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.OwnerFinanceDiligence=api;
})(typeof window!=="undefined"?window:globalThis);
