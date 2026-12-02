/* Deal-by-deal encrypted cloud change detection and owner-reviewed conflict resolution. */
(()=>{
 "use strict";
 const EXCLUDED_KEYS=new Set(["ofpmplus_delegated_authorization_v1","ofpmplus_buyer_portal_v1"]);
 const POLL_MS=30000, MAX_FIELDS=80;
 let busy=false,lastSnapshot="",panel=null,status=null,items=null;
 const BASELINE_KEY="__ofpmplus_sync_baseline_v1";
 const safe=(v)=>{try{return JSON.stringify(v)}catch{return String(v)}};
 const equal=(a,b)=>safe(a)===safe(b);
 const esc=(s)=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const short=(v)=>{let s=typeof v==="string"?v:safe(v);if(s===undefined)s="undefined";return s.length>500?s.slice(0,500)+"…":s};
 function api(url){return fetch(url,{credentials:"same-origin",headers:{"Content-Type":"application/json"}}).then(async r=>{let d={};try{d=await r.json()}catch{}if(!r.ok)throw Error(d.error||"Cloud request failed");return d})}
 function ensureUI(){
  const root=document.getElementById("cloudSyncControls");if(!root)return false;
  if(document.getElementById("cloudConflictReview"))return true;
  panel=document.createElement("section");panel.id="cloudConflictReview";panel.style.cssText="margin-top:16px;padding:14px;border:1px solid var(--line,#bbb);border-radius:12px";
  panel.innerHTML='<h4 style="margin:0 0 6px">Automatic cloud change detection &amp; review</h4><p class="muted" id="cloudConflictStatus" aria-live="polite">Waiting for secure cloud check…</p><div id="cloudConflictItems"></div>';
  root.appendChild(panel);status=panel.querySelector("#cloudConflictStatus");items=panel.querySelector("#cloudConflictItems");return true;
 }
 function localValue(key){try{const raw=localStorage.getItem(key);return raw===null?null:JSON.parse(raw)}catch{return null}}
 function readBaseline(){try{return JSON.parse(localStorage.getItem(BASELINE_KEY)||"{}")}catch{return {}}}
 function writeBaseline(v){try{localStorage.setItem(BASELINE_KEY,JSON.stringify(v))}catch{}}
 function hash(v){const s=safe(v) ?? "undefined";let a=0x811c9dc5,b=0x9e3779b9;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=Math.imul(b^c,0x85ebca6b)}return (a>>>0).toString(16)+":"+(b>>>0).toString(16)}
 function fieldHashes(v){const out={};for(const k of Object.keys(v||{}))out[k]=hash(v[k]);return out}
 function getId(x){return x&&x.id!==undefined?String(x.id):null}
 function dealTitle(x){return x?.address||x?.propertyAddress||x?.name||("Record "+getId(x))}
 function buildDifferences(local,cloud,base){
  const fields=[...new Set([...Object.keys(local||{}),...Object.keys(cloud||{})])].filter(k=>k!=="id"&&!equal(local?.[k],cloud?.[k])).slice(0,MAX_FIELDS);
  return fields.map(field=>{const prior=base?.fields?.[field],lh=hash(local?.[field]),ch=hash(cloud?.[field]);return {field,local:local?.[field],cloud:cloud?.[field],concurrent:prior!==undefined&&lh!==prior&&ch!==prior&&lh!==ch,baselineKnown:prior!==undefined}});
 }
 function recordArray(value){return Array.isArray(value)?value:[]}
 function recordLabel(key){return key.replace(/^ofpmplus_/,"").replace(/_v\d+$/,"").replace(/_/g," ")}
 function makeItems(local,remote,baseline){
  const output=[];
  const keys=[...new Set([...Object.keys(local),...Object.keys(remote)])].filter(key=>key.startsWith("ofpmplus_")&&!EXCLUDED_KEYS.has(key));
  for(const key of keys){
   const localValue=local[key],remoteEntry=remote[key],r=recordArray(remoteEntry?.value),l=recordArray(localValue);
   const lm=new Map(l.map(x=>[getId(x),x]).filter(x=>x[0]!==null));
   const rm=new Map(r.map(x=>[getId(x),x]).filter(x=>x[0]!==null));
   for(const [id,cloudRec] of rm){
    const localRec=lm.get(id);
    if(!localRec){output.push({kind:"missing",key,id,cloud:cloudRec,updatedAt:remoteEntry.updatedAt,title:dealTitle(cloudRec)});continue}
    const base=baseline[key]?.records?.[id];
    const diffs=buildDifferences(localRec,cloudRec,base);
    if(diffs.length)output.push({kind:"conflict",key,id,local:localRec,cloud:cloudRec,diffs,updatedAt:remoteEntry.updatedAt,title:dealTitle(localRec),baselineKnown:!!base});
   }
  }
  return output;
 }
 function applyChoice(item,field,source){
  const current=recordArray(localValue(item.key));
  const idx=current.findIndex(x=>getId(x)===item.id);if(idx<0)return;
  const updated={...current[idx]};
  if(source==="cloud"){
   if(Object.prototype.hasOwnProperty.call(item.cloud,field))updated[field]=item.cloud[field];
   else delete updated[field];
  }
  // Preserve append-only histories from both devices even when another field is selected.
  for(const historyKey of ["activityHistory","history"]){
   const a=Array.isArray(updated[historyKey])?updated[historyKey]:[];
   const b=Array.isArray(item.cloud?.[historyKey])?item.cloud[historyKey]:[];
   if(a.length||b.length){const seen=new Set();updated[historyKey]=[...a,...b].filter(e=>{const k=e?.id||safe(e);if(seen.has(k))return false;seen.add(k);return true}).slice(-300)}
  }
  current[idx]=updated;
  const baseline=readBaseline();baseline[item.key]=baseline[item.key]||{records:{},approvedRecords:[],approvedFields:{}};baseline[item.key].records=baseline[item.key].records||{};baseline[item.key].records[item.id]={fields:fieldHashes(item.cloud)};baseline[item.key].approvedFields=baseline[item.key].approvedFields||{};baseline[item.key].approvedFields[item.id]=baseline[item.key].approvedFields[item.id]||{};baseline[item.key].approvedFields[item.id][field]=hash(updated[field]);baseline[item.key].updatedAt=item.updatedAt;writeBaseline(baseline);
  localStorage.setItem(item.key,JSON.stringify(current));
  if(status)status.textContent="Choice saved on this device. Waiting for encrypted cloud upload before comparing again…";
  window.setTimeout(()=>poll(true),2500);
 }
 function approveLocalRecord(item){
  const baseline=readBaseline();if(!baseline[item.key])baseline[item.key]={updatedAt:item.updatedAt,records:{},approvedRecords:[]};
  baseline[item.key].updatedAt=item.updatedAt;baseline[item.key].records=baseline[item.key].records||{};baseline[item.key].records[item.id]={fields:fieldHashes(item.cloud)};
  const approved=new Set(baseline[item.key].approvedRecords||[]);approved.add(item.id);baseline[item.key].approvedRecords=[...approved];baseline[item.key].approvedFields=baseline[item.key].approvedFields||{};baseline[item.key].approvedFields[item.id]=fieldHashes(item.local);writeBaseline(baseline);
  const current=recordArray(localValue(item.key));localStorage.setItem(item.key,JSON.stringify(current));
  if(status)status.textContent="You approved this entire record from this device. It will upload only if the cloud version has not changed again.";
  window.setTimeout(()=>poll(true),2500);
 }
 function restoreMissing(item){
  const current=recordArray(localValue(item.key));
  if(current.some(x=>getId(x)===item.id))return;
  current.push(item.cloud);const baseline=readBaseline();baseline[item.key]=baseline[item.key]||{records:{}};baseline[item.key].records=baseline[item.key].records||{};baseline[item.key].records[item.id]={fields:fieldHashes(item.cloud)};baseline[item.key].updatedAt=item.updatedAt;writeBaseline(baseline);localStorage.setItem(item.key,JSON.stringify(current));
  if(status)status.textContent="Record restored locally. Waiting for encrypted cloud upload before comparing again…";
  window.setTimeout(()=>poll(true),2500);
 }
 function render(list){
  if(!items||!status)return;
  items.replaceChildren();
  if(!list.length){status.textContent="Cloud checked. No synchronized app-record differences were found.";return}
  const missing=list.filter(x=>x.kind==="missing").length,conflicts=list.filter(x=>x.kind==="conflict").length;
  status.textContent="Cloud checked just now: "+conflicts+" record(s) need review; "+missing+" cloud record(s) are missing on this device. Nothing was overwritten.";
  for(const item of list){
   const card=document.createElement("article");card.style.cssText="padding:12px;margin:10px 0;border:1px solid var(--line,#bbb);border-radius:10px";
   const heading=document.createElement("strong");heading.textContent=recordLabel(item.key)+": "+item.title;card.appendChild(heading);
   const sub=document.createElement("p");sub.className="muted";sub.textContent=item.kind==="missing"?"This record exists in encrypted cloud storage but not on this device.":"The local and cloud copies differ. Choose the version to keep for each field; other fields are not changed.";card.appendChild(sub);
   if(item.kind==="missing"){
    const b=document.createElement("button");b.type="button";b.className="secondary";b.textContent="Restore this record to this device";b.onclick=()=>restoreMissing(item);card.appendChild(b);
   }else{
    for(const d of item.diffs){
     const row=document.createElement("div");row.style.cssText="padding:9px 0;border-top:1px solid var(--line,#ddd)";
     const label=document.createElement("b");label.textContent=d.field+(d.concurrent?" — BOTH DEVICES CHANGED":" — DIFFERENCE TO REVIEW");row.appendChild(label);
     const values=document.createElement("div");values.style.cssText="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0";
     const left=document.createElement("div"),right=document.createElement("div");
     left.innerHTML="<small>THIS DEVICE</small>";const lv=document.createElement("div");lv.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px";lv.textContent=short(d.local);left.appendChild(lv);
     right.innerHTML="<small>CLOUD</small>";const rv=document.createElement("div");rv.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px";rv.textContent=short(d.cloud);right.appendChild(rv);
     values.append(left,right);row.appendChild(values);
     const actions=document.createElement("div");actions.style.cssText="display:flex;gap:8px;flex-wrap:wrap";
     for(const [choice,labelText] of [["local","Keep this device"],["cloud","Use cloud version"]]){
      const b=document.createElement("button");b.type="button";b.className="secondary small";b.textContent=labelText;b.onclick=()=>applyChoice(item,d.field,choice);actions.appendChild(b);
     }
     row.appendChild(actions);card.appendChild(row);
    }
    const keepRecord=document.createElement("button");keepRecord.type="button";keepRecord.className="secondary";keepRecord.textContent="Keep this entire record on this device";keepRecord.onclick=()=>approveLocalRecord(item);card.appendChild(keepRecord);
    const note=document.createElement("p");note.className="muted";note.textContent="Choosing individual fields does not authorize an entire record upload. Use the record-level approval only after reviewing all its fields. History fields are combined when a field is resolved.";card.appendChild(note);
   }
   items.appendChild(card);
  }
 }
 async function poll(force=false){
  if(busy)return;
  if(!ensureUI())return;
  const root=document.getElementById("cloudSyncControls");if(!root||root.classList.contains("hidden"))return;
  busy=true;
  try{
   const me=await api("/api/auth/me");if(!me.authenticated){status.textContent="Sign in to enable automatic cloud change detection.";return}
   const result=await api("/api/workspace/sync");
   const remote={};for(const r of result.records||[])if(r.key?.startsWith("ofpmplus_")&&!EXCLUDED_KEYS.has(r.key))remote[r.key]={value:r.value,updatedAt:r.updatedAt};
   const local={};for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith("ofpmplus_")&&!EXCLUDED_KEYS.has(key))local[key]=localValue(key);}
   const baseline=readBaseline();let seeded=false;for(const [key,entry] of Object.entries(remote)){if(!baseline[key])baseline[key]={updatedAt:entry.updatedAt,records:{},approvedRecords:[]};const records=baseline[key].records||{};if(baseline[key].updatedAt===entry.updatedAt){const lv=recordArray(local[key]),rv=recordArray(entry.value),localById=new Map(lv.map(x=>[getId(x),x]));for(const record of rv){const id=getId(record),device=localById.get(id);if(id!==null&&device&&equal(device,record)&&!records[id]){records[id]={fields:fieldHashes(record)};seeded=true}}baseline[key].records=records}}if(seeded)writeBaseline(baseline);
   const list=makeItems(local,remote,baseline);
   const snapshot=safe(list.map(x=>({key:x.key,id:x.id,kind:x.kind,diffs:x.diffs?.map(d=>[d.field,d.concurrent])})));
   if(force||snapshot!==lastSnapshot){lastSnapshot=snapshot;render(list)}
   else if(status)status.textContent="Cloud checked just now. "+list.length+" item(s) remain in the review queue; no data was overwritten.";
  }catch(e){if(status)status.textContent="Cloud change check paused: "+e.message}
  finally{busy=false}
 }
 function start(){if(!ensureUI())return;poll(true);setInterval(()=>poll(false),POLL_MS);document.addEventListener("visibilitychange",()=>{if(!document.hidden)poll(true)});window.addEventListener("focus",()=>poll(true));}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();