"use strict";
(function(root){
 const KEY="ofpmplus_lender_directory_v1";
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const num=v=>{if(v===null||v===undefined||String(v).trim()==="")return null;const n=Number(String(v).replace(/[$,\\s]/g,""));return Number.isFinite(n)&&n>=0?n:null};
 const money=v=>v===null?"Unknown":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(v);
 function load(){try{const x=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(x)?x:[]}catch{return[]}}
 function save(rows){localStorage.setItem(KEY,JSON.stringify(rows))}
 function render(host,context={}){
  host.querySelectorAll(".lender-match-panel").forEach(x=>x.remove());
  let rows=load();
  const cash=window.InitialCashEngine?.calculate({...context.base,initialCashPlan:context.initialCash})||null;
  const stack=cash?.rows?.find(x=>x.name==="Combined financing stack");
  const need=stack?.cashGap??null;
  const candidates=rows.map(r=>{
   const age=r.verifiedAt?Math.floor((Date.now()-new Date(r.verifiedAt).getTime())/86400000):Infinity;
   const fresh=Number.isFinite(age)&&age>=0&&age<=90;
   const eligible=r.active&&r.verified&&fresh&&need!==null&&r.maxLoan!==null&&r.availableCapital!==null&&r.maxLoan>=need&&r.availableCapital>=need;
   return {...r,age,fresh,eligible};
  }).sort((a,b)=>Number(b.eligible)-Number(a.eligible)||(b.availableCapital||0)-(a.availableCapital||0));
  const section=document.createElement("section");section.className="panel lender-match-panel";
  section.innerHTML='<h3>Lender directory & preliminary funding match</h3><p>Enter lenders and funding partners you have independently contacted. A profile is a user-entered record—not a lender endorsement, approval, rate quote or commitment. Only profiles marked active, verified and verified within 90 days can appear as potential matches.</p><p><b>Current documented cash gap:</b> '+money(need)+'. This screening uses the combined financing stack above. Candidate lender capital is not counted as available deal funding until written terms and approval are received.</p><details><summary>Add a lender / private funding source</summary><form id="ofpmLenderForm" class="formgrid"><label class="span2">Lender / funding source name<input name="name" maxlength="100" required placeholder="Company or contact name"></label><label>Maximum loan amount ($)<input name="maxLoan" type="number" min="0" step="1000" required></label><label>Capital currently available ($)<input name="availableCapital" type="number" min="0" step="1000" required></label><label>Contact / website (optional)<input name="contact" maxlength="200" placeholder="Phone, email or website"></label><label>Last verified date<input name="verifiedAt" type="date" required value="'+new Date().toISOString().slice(0,10)+'"></label><label class="span2">Notes / loan criteria<input name="notes" maxlength="500" placeholder="Property types, states, LTV/LTC, credit, term, fees, draw rules"></label><label><input name="active" type="checkbox" checked> Active source</label><label><input name="verified" type="checkbox"> I independently verified current availability</label><div class="span2"><button class="primary" type="submit">Save funding profile</button></div></form></details><div id="ofpmLenderMatches"></div>';
  host.appendChild(section);
  const form=section.querySelector("#ofpmLenderForm");
  form.addEventListener("submit",e=>{
   e.preventDefault();const f=new FormData(form);
   const item={id:"lender-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),name:String(f.get("name")||"").trim(),maxLoan:num(f.get("maxLoan")),availableCapital:num(f.get("availableCapital")),contact:String(f.get("contact")||"").trim(),verifiedAt:String(f.get("verifiedAt")||""),notes:String(f.get("notes")||"").trim(),active:form.elements.active.checked,verified:form.elements.verified.checked,updatedAt:new Date().toISOString()};
   if(!item.name||item.maxLoan===null||item.availableCapital===null||!item.verifiedAt){return}
   rows=load();rows.push(item);save(rows);render(host,context);
  });
  const list=section.querySelector("#ofpmLenderMatches");
  if(!candidates.length){list.innerHTML='<p class="muted">No lender profiles saved yet. Add only sources you have independently checked.</p>';return}
  list.innerHTML='<div class="tablewrap"><table><thead><tr><th>Funding source</th><th>Max loan</th><th>Capital available</th><th>Verification</th><th>Screening result</th><th>Action</th></tr></thead><tbody>'+candidates.map(x=>'<tr><td><b>'+esc(x.name)+'</b><br><small>'+esc(x.contact||"No contact entered")+'</small><br><small>'+esc(x.notes||"No criteria notes")+'</small></td><td>'+money(x.maxLoan)+'</td><td>'+money(x.availableCapital)+'</td><td>'+(x.verified?'Self-marked verified':'Not verified')+' · '+(x.verifiedAt?esc(x.verifiedAt):"No date")+(x.fresh?'':' · Reverify (older than 90 days)')+'</td><td><b>'+(x.eligible?'Potential amount fit':'Not currently matched')+'</b><br><small>'+(need===null?'Complete documented financing inputs first':!x.active?'Inactive source':!x.verified?'Not verified':!x.fresh?'Verification is stale':x.maxLoan<need?'Below estimated gap':x.availableCapital<need?'Available capital below gap':'Amount screen only; confirm all underwriting criteria')+'</small></td><td><button type="button" class="secondary" data-remove-lender="'+esc(x.id)+'">Delete</button></td></tr>').join("")+'</tbody></table></div><p class="muted">A potential amount fit checks only the entered maximum loan and available capital against the current estimated cash gap. It does not check geography, property type, credit, LTV/LTC, collateral, title, experience, fees, debt-service coverage, appraisal or lender policy. Confirm every criterion directly before relying on a source.</p>';
  list.querySelectorAll("[data-remove-lender]").forEach(b=>b.addEventListener("click",()=>{rows=load().filter(x=>x.id!==b.dataset.removeLender);save(rows);render(host.parentElement,context)}));
 }
 root.OwnerFinanceLenderMatch={render,load};
})(window);
