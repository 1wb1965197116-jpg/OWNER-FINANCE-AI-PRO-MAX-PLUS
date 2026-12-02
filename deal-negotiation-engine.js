"use strict";
(function(){
 const $=id=>document.getElementById(id);
 const ids=["negPrice","negArv","negRent","negExpenses","negRepairs","negClosing","negRate","negYears","negStandardDown","negCreativeDown","negDeferred","negDelay","negCredit","negBalloon"];
 let latestScenarios=new Map();
 const read=id=>{const e=$(id);if(!e||String(e.value).trim()==="")return null;const x=Number(e.value);return Number.isFinite(x)&&x>=0?x:null};
 const money=x=>x===null?"Unknown":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(x);
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const pct=x=>x===null?"Unknown":x.toFixed(1)+"%";
 function savedDeals(){try{const a=JSON.parse(localStorage.getItem("ofpmplus_workspace_v1")||"[]");return Array.isArray(a)?a:[]}catch{return[]}}
 function refreshDeals(){const s=$("negDealSelect");if(!s)return;const old=s.value,ds=savedDeals();s.innerHTML='<option value="">Choose saved property (optional)</option>'+ds.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.address||"Address not recorded")+'</option>').join("");if(ds.some(d=>String(d.id)===old))s.value=old}
 function loadDeal(){const id=$("negDealSelect")?.value,d=savedDeals().filter(x=>String(x.id)===String(id));if(!id||d.length!==1){$("negStatus").textContent="Choose one unique saved property first.";return}
  const x=d[0],map={negPrice:x.asking,negArv:x.arv,negRent:x.rent,negRepairs:x.repairs,negExpenses:x.expenses,negClosing:x.closing},filled= [],kept=[];
  for(const [k,v] of Object.entries(map)){const e=$(k);if(!e||v===null||v===undefined||String(v).trim()===""||!Number.isFinite(Number(v)))continue;if(e.value.trim()===""){e.value=String(v);filled.push(k)}else kept.push(k)}
  $("negStatus").textContent="Loaded "+(x.address||"saved property")+". Filled "+filled.length+" blank fields; preserved "+kept.length+" existing entries. Imported figures are not independently verified.";
 }
 function payment(principal,rate,years,delay){const r=rate/1200,bal=principal*Math.pow(1+r,delay);return {balance:bal,pmt:r===0?bal/(years*12):bal*r/(1-Math.pow(1+r,-years*12)),r};}
 function balloonBalance(balance,r,pmt,months,termMonths){if(!months||months>=termMonths)return null;return r===0?Math.max(0,balance-pmt*months):Math.max(0,balance*Math.pow(1+r,months)-pmt*(Math.pow(1+r,months)-1)/r)}
 function run(){
  const v=Object.fromEntries(ids.map(k=>[k,read(k)]));
  const common=["negPrice","negRent","negExpenses","negRepairs","negClosing","negRate","negYears"];
  const missing=common.filter(k=>v[k]===null);
  if(v.negPrice!==null&&v.negStandardDown!==null&&v.negStandardDown>v.negPrice)missing.push("standard down payment cannot exceed price");
  if(v.negPrice!==null&&v.negCreativeDown!==null&&v.negCreativeDown>v.negPrice)missing.push("creative down payment cannot exceed price");
  if(missing.length){$("negResults").innerHTML='<p class="notice">Enter required shared figures: '+esc(missing.join(", "))+'. ARV is optional; blank scenario terms will remain incomplete.</p>';return}
  const definitions=[
   {name:"1. Standard seller note",kind:"standard",down:v.negStandardDown,delay:0,deferred:0,credit:0,need:["negStandardDown"],terms:"Cash down at closing; scheduled payments begin immediately under the agreed note."},
   {name:"2. Roll / defer part of down payment",kind:"rolled",down:v.negCreativeDown,delay:v.negDelay,deferred:v.negDeferred,credit:0,need:["negCreativeDown","negDeferred","negDelay"],terms:"Lower cash down; unpaid price remains in the seller-financed balance. Deferred amount is still owed and must have a documented due date and remedies."},
   {name:"3. Performance-milestone deferral",kind:"milestone",down:v.negCreativeDown,delay:v.negDelay,deferred:v.negDeferred,credit:0,need:["negCreativeDown","negDeferred","negDelay"],terms:"Same modeled note balance as the rolled structure; deferred amount is separately due only when a written milestone occurs. Milestone, deadline, accounting and failure remedies are not modeled."},
   {name:"4. Seller credit / repair escrow",kind:"credit",down:v.negCreativeDown,delay:v.negDelay,deferred:0,credit:v.negCredit,need:["negCreativeDown","negDelay","negCredit"],terms:"Credit reduces estimated cash needed only to the extent seller agrees and title/closing permits it. It does not reduce purchase price or note principal in this model."}
  ];
  const scenarios=definitions.map(d=>{
   const miss=d.need.filter(k=>v[k]===null);
   if(miss.length)return {...d,complete:false,missing:miss};
   if(d.down+d.deferred>v.negPrice)return {...d,complete:false,missing:["cash down plus deferred amount exceeds purchase price"]};
   const p=payment(v.negPrice-d.down,v.negRate,v.negYears,d.delay);
   const op=v.negRent-v.negExpenses,net=op-p.pmt,stress=(v.negRent*.9)-(v.negExpenses*1.15)-p.pmt;
   const cashCost=v.negRepairs+v.negClosing;
   const appliedCredit=Math.min(d.credit,cashCost);
   const upfront=Math.max(0,d.down+cashCost-appliedCredit);
   const exit=v.negArv===null?null:v.negArv-v.negPrice-v.negRepairs-v.negClosing;
   const stressExit=v.negArv===null?null:v.negArv*.9-v.negPrice-v.negRepairs*1.2-v.negClosing;
   const maxPrice=v.negArv===null?null:v.negArv*.7-v.negRepairs;
   const balloon= v.negBalloon!==null&&v.negBalloon>0?balloonBalance(p.balance,p.r,p.pmt,v.negBalloon,v.negYears*12):null;
   const warnings=[];
   if(d.delay>0)warnings.push("Interest capitalizes during the payment delay in this illustration; negotiate the exact treatment.");
   if(d.deferred>0)warnings.push("Deferred amount remains owed; it is not free equity.");
   if(stress<0)warnings.push("Stress-case monthly cash flow is negative.");
   if(balloon!==null)warnings.push("Balloon balance is due before full amortization; refinancing is not guaranteed.");
   if(exit!==null&&exit<0)warnings.push("Preliminary resale spread is negative before holding, selling, taxes and financing costs.");
   if(stressExit!==null&&stressExit<0)warnings.push("Downside resale spread is negative before holding, selling, taxes and financing costs.");
   return {...d,inputSnapshot:{...v},complete:true,principal:v.negPrice-d.down,capitalized:p.balance,payment:p.pmt,net,dscr:p.pmt>0?op/p.pmt:null,stress,upfront,exit,stressExit,maxPrice,balloon,warnings,appliedCredit};
  });
  latestScenarios=new Map(scenarios.filter(x=>x.complete).map(x=>[x.kind,x]));
  const complete=scenarios.filter(x=>x.complete),maxUpfront=Math.max(1,...complete.map(x=>x.upfront));
  complete.forEach(x=>{const cashScore=30*(1-x.upfront/maxUpfront),bufferScore=15*Math.min(x.delay/6,1),stressScore=x.stress>=0?30:0,balloonScore=v.negBalloon===null||v.negBalloon===0?15:(v.negBalloon>=v.negYears*12?15:0),exitScore=x.stressExit===null?0:(x.stressExit>=0?10:0);x.score=Math.round(cashScore+bufferScore+stressScore+balloonScore+exitScore)});
  complete.sort((a,b)=>b.score-a.score);
  const rank=new Map(complete.map((x,i)=>[x.kind,i+1]));
  const cards=scenarios.map(x=>{
   if(!x.complete)return '<section class="crm-card"><h4>'+esc(x.name)+'</h4><p class="notice">Not comparable yet. Missing: '+esc(x.missing.join(", "))+'.</p></section>';
   return '<section class="crm-card"><h4>'+esc(x.name)+(rank.has(x.kind)?' · Rank '+rank.get(x.kind):'')+'</h4><div class="production-metrics">'+[
    ["Estimated cash needed",money(x.upfront)],["Seller note principal",money(x.principal)],["Balance after delay",money(x.capitalized)],["Monthly payment",money(x.payment)],["Monthly cash after debt",money(x.net)],["DSCR",x.dscr===null?"Unknown":x.dscr.toFixed(2)+"x"],["Stress monthly cash",money(x.stress)],["Deferred amount still owed",money(x.deferred||0)],["Balloon balance",money(x.balloon)],["Preliminary resale spread",money(x.exit)],["Stress resale spread",money(x.stressExit)],["70% ARV ceiling less repairs",money(x.maxPrice)]
   ].map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join("")+'</div><p>'+esc(x.terms)+'</p><p class="muted">Comparison score: '+x.score+'/100. Transparent weighting: lower initial cash (30), up to six months payment buffer (15), positive stress cash flow (30), no/late balloon (15), and nonnegative stress resale spread when ARV is supplied (10). A missing ARV earns no resale-spread points.</p>'+(x.warnings.length?'<p class="notice">'+x.warnings.map(esc).join(" · ")+'</p>':'<p class="muted">No model warning triggered; this does not verify inputs or prove profitability.</p>')+'<div class="actions"><button class="secondary" type="button" data-neg-save="'+esc(x.kind)+'">Save scenario to deal history</button><button class="secondary" type="button" data-neg-use="'+esc(x.kind)+'">Use this structure in the proposal and calculators</button></div></section>';
  }).join("");
  $("negResults").innerHTML='<p class="muted">Ranked only among scenarios with all required terms entered. Scenarios that are incomplete are shown separately and are not assigned a score. Stress assumptions: rent −10%, expenses +15%, repairs +20%, ARV −10%.</p>'+cards+'<p class="notice">Not modeled: title, taxes, insurance, vacancy, utilities, maintenance timing, lease rights, lender consent, due-on-sale, legal/title costs beyond the entered closing figure, seller solvency, buyer qualification, taxes, licensing, state law or whether a seller will accept the terms. Master lease/option and subject-to are not numerically ranked because they need separate legal, title, lender-consent and possession analysis. Have local real-estate counsel and title professionals review every structure.</p>';
  $("negStatus").textContent=complete.length+" complete structure(s) compared. No offer was created or sent.";
 }

 const HISTORY_KEY="ofpmplus_negotiation_history_v1";
 function readHistory(){try{const x=JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]");return Array.isArray(x)?x:[]}catch{return[]}}
 function writeHistory(rows){localStorage.setItem(HISTORY_KEY,JSON.stringify(rows.slice(-1000)));renderHistory()}
 function mergeHistory(a,b){const m=new Map();[...(Array.isArray(a)?a:[]),...(Array.isArray(b)?b:[])].forEach(x=>{if(x&&typeof x.id==="string")m.set(x.id,x)});return [...m.values()].sort((x,y)=>String(x.createdAt).localeCompare(String(y.createdAt))).slice(-1000)}
 async function loadCloudHistory(){const status=$("negCloudStatus");if(status)status.textContent="Loading encrypted cloud history…";try{const r=await fetch("/api/workspace/negotiation-history",{credentials:"same-origin"}),j=await r.json();if(!r.ok)throw new Error(j.error||"Cloud history load failed.");const merged=mergeHistory(readHistory(),j.history);localStorage.setItem(HISTORY_KEY,JSON.stringify(merged));renderHistory();if(status)status.textContent="Loaded "+(j.history||[]).length+" cloud record(s). Local-only records were merged; nothing was deleted."}catch(e){if(status)status.textContent=String(e.message||"Cloud history unavailable.")}}
 async function saveCloudHistory(){const status=$("negCloudStatus");if(status)status.textContent="Merging with encrypted cloud history before saving…";try{const get=await fetch("/api/workspace/negotiation-history",{credentials:"same-origin"}),cloud=await get.json();if(!get.ok)throw new Error(cloud.error||"Could not read cloud history; nothing was overwritten.");const rows=mergeHistory(readHistory(),cloud.history);localStorage.setItem(HISTORY_KEY,JSON.stringify(rows));renderHistory();const r=await fetch("/api/workspace/negotiation-history",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({history:rows})}),j=await r.json();if(!r.ok)throw new Error(j.error||"Cloud history save failed.");if(status)status.textContent="Merged and saved "+j.count+" record(s) to encrypted cloud storage. Existing cloud and device records were preserved."}catch(e){if(status)status.textContent=String(e.message||"Cloud history save failed.")}}

 function currentDeal(){const id=$("negDealSelect")?.value;const matches=savedDeals().filter(d=>String(d.id)===String(id));return matches.length===1?matches[0]:null}
 function saveScenario(kind){
  const x=latestScenarios.get(kind);if(!x){$("negStatus").textContent="Run comparison again before saving.";return}
  const deal=currentDeal();if(!deal){$("negStatus").textContent="Select one saved property before saving a scenario. No deal record was changed.";return}
  const rows=readHistory();rows.push({id:"neg-"+Date.now()+"-"+Math.random().toString(36).slice(2,8),dealId:String(deal.id),address:String(deal.address||""),type:"scenario",kind:x.kind,name:x.name,createdAt:new Date().toISOString(),inputs:x.inputSnapshot,metrics:{upfront:x.upfront,principal:x.principal,capitalized:x.capitalized,payment:x.payment,net:x.net,dscr:x.dscr,stress:x.stress,deferred:x.deferred||0,balloon:x.balloon,exit:x.exit,stressExit:x.stressExit,score:x.score},provenance:"Calculator snapshot of entered values and saved property link; inputs are not independently verified.",ownerConfirmed:false});
  writeHistory(rows);$("negStatus").textContent="Scenario saved to this device's Deal History for "+(deal.address||"the selected property")+". It is not yet in encrypted cloud storage.";
 }
 function renderHistory(){
  const host=$("negHistoryList");if(!host)return;const deal=currentDeal(),rows=readHistory().filter(r=>deal&&r.dealId===String(deal.id)).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  host.innerHTML=rows.length?rows.map(r=>{
   const terms=r.terms||{},a=r.analysis||{};
   const counterTerms=r.type==="counteroffer"?'<p><b>Recorded seller terms:</b> '+[["Price",terms.negCounterPrice],["Cash down",terms.negCounterDown],["Rate",terms.negCounterRate===null||terms.negCounterRate===undefined?null:terms.negCounterRate+"%"],["Amortization",terms.negCounterYears===null||terms.negCounterYears===undefined?null:terms.negCounterYears+" years"],["First payment delay",terms.negCounterDelay===null||terms.negCounterDelay===undefined?null:terms.negCounterDelay+" months"],["Deferred down",terms.negCounterDeferred],["Balloon",terms.negCounterBalloon===null||terms.negCounterBalloon===undefined?null:terms.negCounterBalloon+" months"],["Seller credit",terms.negCounterCredit]].map(([k,v])=>esc(k)+": "+(v===null||v===undefined?"Unknown":esc(typeof v==="number"?money(v):v))).join(" · ")+'</p>':"";
   const counterAnalysis=r.type==="counteroffer"&&a.complete?'<p><b>Calculated comparison:</b> Principal '+money(a.principal)+' · Balance after delay '+money(a.capitalized)+' · Monthly payment '+money(a.payment)+' · Cash after debt '+money(a.net)+' · Stress cash '+money(a.stress)+' · DSCR '+(a.dscr===null?"Unknown":a.dscr.toFixed(2)+"x")+'</p><p><b>Change vs baseline:</b> Upfront '+(a.delta?.upfront===null?"Unknown":money(a.delta.upfront))+' · Payment '+(a.delta?.payment===null?"Unknown":money(a.delta.payment))+' · Monthly net '+(a.delta?.net===null?"Unknown":money(a.delta.net))+' · Stress net '+(a.delta?.stress===null?"Unknown":money(a.delta.stress))+'</p><p class="muted">'+esc(a.assumptions||"Uses saved baseline operating assumptions.")+'</p>':r.type==="counteroffer"?'<p class="notice">Calculation incomplete. Missing: '+esc((a.missing||[]).join(", ")||"required counteroffer or baseline inputs")+'.</p>':"";
   return '<section class="crm-card"><b>'+esc(r.name||r.baselineName||r.type)+'</b><small>'+esc(new Date(r.createdAt).toLocaleString())+' · '+esc(r.type)+'</small><p>'+esc(r.notes||r.provenance||"Owner-entered record")+'</p>'+(r.metrics?'<p>Upfront '+money(r.metrics.upfront)+' · Monthly payment '+money(r.metrics.payment)+' · Monthly cash after debt '+money(r.metrics.net)+' · Stress cash '+money(r.metrics.stress)+'</p>':"")+counterTerms+counterAnalysis+(r.type==="counteroffer"?'<div class="actions"><button class="secondary" type="button" data-neg-reopen="'+esc(r.id)+'">Reopen in counteroffer form</button></div>':"")+(r.outcome?'<p><b>Owner-confirmed stage:</b> '+esc(r.outcome)+' · '+esc(r.closeDate||"No close date recorded")+'</p>':"")+'</section>';
  }).join(""):'<p class="muted">No history saved for the selected property on this device.</p>';
  const baseline=$("negBaselineSelect");if(baseline){const old=baseline.value;baseline.innerHTML='<option value="">Choose saved baseline scenario</option>'+rows.filter(r=>r.type==="scenario").map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name)+' · '+esc(new Date(r.createdAt).toLocaleDateString())+'</option>').join("");if(rows.some(r=>r.id===old))baseline.value=old}
 }
 function saveCounteroffer(){
  const deal=currentDeal(),base=readHistory().find(r=>r.id===$("negBaselineSelect")?.value&&r.type==="scenario");
  if(!deal){$("negHistoryStatus").textContent="Select one saved property first.";return}
  if(!base){$("negHistoryStatus").textContent="Choose a saved baseline scenario first.";return}
  const fields=["negCounterPrice","negCounterDown","negCounterRate","negCounterYears","negCounterDelay","negCounterDeferred","negCounterBalloon","negCounterCredit"];
  const vals={};for(const id of fields){const e=$(id);if(!e||e.value.trim()===""){vals[id]=null;continue}const n=Number(e.value);if(!Number.isFinite(n)||n<0){$("negHistoryStatus").textContent="Counteroffer fields must be non-negative numbers.";return}vals[id]=n}
  if(!Object.values(vals).some(v=>v!==null)){$("negHistoryStatus").textContent="Enter at least one counteroffer term.";return}
  if(vals.negCounterPrice!==null&&vals.negCounterDown!==null&&vals.negCounterDown>vals.negCounterPrice){$("negHistoryStatus").textContent="Cash down cannot exceed the counteroffer price.";return}
  if(vals.negCounterPrice!==null&&vals.negCounterDown!==null&&vals.negCounterDeferred!==null&&vals.negCounterDown+vals.negCounterDeferred>vals.negCounterPrice){$("negHistoryStatus").textContent="Cash down plus deferred down payment cannot exceed the counteroffer price.";return}
  const note=String($("negCounterNotes")?.value||"").trim();
  const source=base.inputSnapshot||{},required=[vals.negCounterPrice,vals.negCounterDown,vals.negCounterRate,vals.negCounterYears,vals.negCounterDelay,source.negRent,source.negExpenses,source.negRepairs,source.negClosing];
  let analysis={complete:false,missing:[]};
  const labels=["counter price","cash down","interest rate","amortization years","payment delay","baseline monthly rent","baseline monthly operating expenses","baseline repairs","baseline closing costs"];
  analysis.missing=required.map((x,i)=>x===null||x===undefined?labels[i]:null).filter(Boolean);
  if(!analysis.missing.length){
   const principal=vals.negCounterPrice-vals.negCounterDown;
   const p=payment(principal,vals.negCounterRate,vals.negCounterYears,vals.negCounterDelay);
   const operating=Number(source.negRent)-Number(source.negExpenses);
   const net=operating-p.pmt,stress=(Number(source.negRent)*.9)-(Number(source.negExpenses)*1.15)-p.pmt;
   let upfront=null,appliedCredit=null;
   if(vals.negCounterCredit!==null){appliedCredit=Math.min(vals.negCounterCredit,Number(source.negRepairs)+Number(source.negClosing));upfront=vals.negCounterDown+Number(source.negRepairs)+Number(source.negClosing)-appliedCredit}
   let balloon=null;
   if(vals.negCounterBalloon!==null&&vals.negCounterBalloon>0)balloon=balloonBalance(p.balance,p.r,p.pmt,vals.negCounterBalloon,vals.negCounterYears*12);
   const baseline=base.metrics||{};
   const delta=(a,b)=>Number.isFinite(Number(a))&&Number.isFinite(Number(b))?Number(a)-Number(b):null;
   analysis={complete:true,principal,capitalized:p.balance,payment:p.pmt,net,dscr:p.pmt>0?operating/p.pmt:null,stress,upfront,appliedCredit,balloon,deferred:vals.negCounterDeferred,baseline:{upfront:baseline.upfront??null,payment:baseline.payment??null,net:baseline.net??null,stress:baseline.stress??null,deferred:baseline.deferred??null,balloon:baseline.balloon??null},delta:{upfront:delta(upfront,baseline.upfront),payment:delta(p.pmt,baseline.payment),net:delta(net,baseline.net),stress:delta(stress,baseline.stress)},assumptions:"Counteroffer price/down/rate/amortization/delay are entered terms. Operating rent, expenses, repairs and closing costs are inherited from the saved baseline snapshot, not verified. Interest capitalizes during delay; amortization begins after delay."};
  }
  const rows=readHistory();rows.push({id:"counter-"+Date.now()+"-"+Math.random().toString(36).slice(2,8),dealId:String(deal.id),address:String(deal.address||""),type:"counteroffer",baselineId:base.id,baselineName:base.name,createdAt:new Date().toISOString(),terms:vals,analysis,notes:note,provenance:"Counteroffer terms manually entered by owner; not proof of seller communication or acceptance. Calculations inherit operating assumptions from the selected baseline scenario.",ownerConfirmed:false});
  writeHistory(rows);$("negHistoryStatus").textContent=analysis.complete?"Counteroffer saved and calculated against the selected baseline. Review inherited assumptions and unknown terms; seller acceptance is not implied.":"Counteroffer record saved, but full payment/cash-flow comparison is incomplete. Missing: "+analysis.missing.join(", ");
  const delta=$("negCounterDelta");
  const change=(x)=>x===null||x===undefined?"Unknown":(x>0?"+":"")+money(x);
  if(delta){
   if(!analysis.complete){delta.innerHTML='<p><b>Counteroffer vs baseline</b></p><p>Full comparison is not available yet. Missing: '+esc(analysis.missing.join(", "))+'. Enter these counteroffer terms and make sure the saved baseline contains rent, expenses, repairs and closing costs.</p>'}
   else delta.innerHTML='<p><b>Calculated counteroffer vs saved baseline</b></p><div class="production-metrics">'+[
    ["Counteroffer note principal",money(analysis.principal)],["Balance after payment delay",money(analysis.capitalized)],["Estimated monthly payment",money(analysis.payment)],["Monthly cash after debt",money(analysis.net)],["DSCR",analysis.dscr===null?"Unknown":analysis.dscr.toFixed(2)+"x"],["Stress monthly cash",money(analysis.stress)],["Cash needed (requires entered seller credit)",money(analysis.upfront)],["Deferred amount still owed",money(analysis.deferred)],["Balloon balance",money(analysis.balloon)]
   ].map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join("")+'</div><p><b>Change from baseline:</b> upfront cash '+change(analysis.delta.upfront)+' · monthly payment '+change(analysis.delta.payment)+' · monthly cash after debt '+change(analysis.delta.net)+' · stress cash '+change(analysis.delta.stress)+'. Positive payment/upfront changes mean more cash out; positive net changes mean more monthly cash.</p><p class="muted">'+esc(analysis.assumptions)+' A blank seller credit leaves cash needed unknown. A blank balloon term leaves balloon exposure unknown. Deferred down payment is a liability, not free equity. No missing term was treated as zero.</p>'
  }
 }
 function reopenCounteroffer(id){
  const deal=currentDeal(),record=readHistory().find(r=>r.id===id&&r.type==="counteroffer");
  if(!deal||!record||record.dealId!==String(deal.id)){$("negHistoryStatus").textContent="That counteroffer does not belong to the currently selected property. Nothing was changed.";return}
  const fields=["negCounterPrice","negCounterDown","negCounterRate","negCounterYears","negCounterDelay","negCounterDeferred","negCounterBalloon","negCounterCredit"];
  const vals=record.terms||{};let filled=0,kept=0;
  for(const id of fields){const el=$(id),value=vals[id];if(!el||value===null||value===undefined)continue;if(String(el.value||"").trim()===""){el.value=String(value);filled++}else kept++}
  const note=$("negCounterNotes");if(note&&record.notes&&note.value.trim()===""){note.value=String(record.notes);filled++}else if(note&&record.notes)kept++;
  const baseline=$("negBaselineSelect");
  if(baseline&&record.baselineId&&baseline.value===""){
   const exists=readHistory().some(r=>r.id===record.baselineId&&r.type==="scenario"&&r.dealId===String(deal.id));
   if(exists){baseline.value=record.baselineId;filled++}
  }
  $("negHistoryStatus").textContent="Reopened saved counteroffer. Filled "+filled+" blank field(s); preserved "+kept+" existing value(s). The saved history record was not changed. Review terms and baseline before recalculating or saving another record.";
  $("negCounterNotes")?.scrollIntoView({behavior:"smooth",block:"center"});
 }
 function saveOutcome(){
  const deal=currentDeal();if(!deal){$("negHistoryStatus").textContent="Select one saved property first.";return}
  const stage=$("negOutcomeStage")?.value;if(!stage){$("negHistoryStatus").textContent="Choose the owner-confirmed deal stage.";return}
  const date=$("negOutcomeDate")?.value||"",notes=String($("negOutcomeNotes")?.value||"").trim();
  if(stage==="closed"&&!date){$("negHistoryStatus").textContent="A closing date is required before recording Closed.";return}
  const rows=readHistory();rows.push({id:"outcome-"+Date.now()+"-"+Math.random().toString(36).slice(2,8),dealId:String(deal.id),address:String(deal.address||""),type:"outcome",outcome:stage,closeDate:date||null,notes,createdAt:new Date().toISOString(),ownerConfirmed:true,provenance:"Stage and date explicitly confirmed by owner; not independently verified."});
  writeHistory(rows);$("negHistoryStatus").textContent="Owner-confirmed stage recorded in device history. The property's main deal status was not changed.";
 }

 function useScenario(kind){
  const x=latestScenarios.get(kind);if(!x){$("negStatus").textContent="That scenario is no longer available. Run the comparison again.";return}
  const values={bufferPrice:read("negPrice"),bufferArv:read("negArv"),bufferRent:read("negRent"),bufferExpenses:read("negExpenses"),bufferRepairs:read("negRepairs"),bufferClosing:read("negClosing"),bufferCashDown:x.down,bufferDeferredDown:x.deferred||0,bufferRate:read("negRate"),bufferYears:read("negYears"),bufferDelay:x.delay,bufferBalloon:read("negBalloon")};
  const filled=[],kept=[];
  for(const [id,value] of Object.entries(values)){const e=$(id);if(!e||value===null||value===undefined)continue;if(String(e.value||"").trim()===""){e.value=String(value);filled.push(id)}else kept.push(id)}
  if(x.kind==="credit"&&$("bufferSellerCredit")&&$("bufferSellerCredit").value.trim()===""){$("bufferSellerCredit").value="Proposed seller credit / repair escrow: "+money(x.credit)+". Subject to seller agreement, title and closing approval; not deducted from note principal in the comparison.";filled.push("bufferSellerCredit")}
  const status=$("bufferProposalStatus");if(status)status.textContent="Scenario terms copied into blank calculator/proposal fields. Filled "+filled.length+" fields; preserved "+kept.length+" existing entries. Check preserved entries for consistency before generating a term sheet.";
  $("negStatus").textContent="Copied "+x.name+" to blank proposal and financing fields. Existing entries were preserved; verify any preserved values match this scenario.";
  $("sellerProposalBuilder")?.scrollIntoView({behavior:"smooth",block:"start"});
 }
 function clear(){ids.forEach(k=>{if($(k))$(k).value=""});$("negResults").innerHTML="";$("negStatus").textContent="Inputs cleared. No saved property data was changed."}
 document.addEventListener("DOMContentLoaded",()=>{refreshDeals();$("negDealSelect")?.addEventListener("focus",refreshDeals);$("negLoadDeal")?.addEventListener("click",loadDeal);$("runNegotiationCompare")?.addEventListener("click",run);$("resetNegotiationCompare")?.addEventListener("click",clear);document.addEventListener("click",e=>{const b=e.target.closest("[data-neg-use]");if(b)useScenario(b.getAttribute("data-neg-use"))});document.addEventListener("ofpm:deal-activity-updated",refreshDeals);document.addEventListener("ofpm:cloud-deals-updated",refreshDeals);$("negCloudLoad")?.addEventListener("click",loadCloudHistory);$("negCloudSave")?.addEventListener("click",saveCloudHistory);$("negDealSelect")?.addEventListener("change",renderHistory);$("negHistoryRefresh")?.addEventListener("click",renderHistory);$("negSaveCounteroffer")?.addEventListener("click",saveCounteroffer);$("negSaveOutcome")?.addEventListener("click",saveOutcome);document.addEventListener("click",e=>{const b=e.target.closest("[data-neg-save]");if(b)saveScenario(b.getAttribute("data-neg-save"))});document.addEventListener("click",e=>{const b=e.target.closest("[data-neg-reopen]");if(b)reopenCounteroffer(b.getAttribute("data-neg-reopen"))});renderHistory()});
})();