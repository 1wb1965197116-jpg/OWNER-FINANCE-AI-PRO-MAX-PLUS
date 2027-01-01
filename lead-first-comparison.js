"use strict";
(()=>{
 const $=id=>document.getElementById(id);
 const CRM="ofpmplus_seller_crm_v1",DEALS="ofpmplus_workspace_v1";
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const num=v=>v!==""&&v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
 const money=v=>v===null?"Unknown":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(v);
 const read=k=>{try{const v=JSON.parse(localStorage.getItem(k)||"[]");return Array.isArray(v)?v:[]}catch{return[]}};
 const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
 let currentId="";
 const fields=["lcPropertyType","lcUnits","lcPrice","lcArv","lcRepairs","lcCosts","lcGross","lcOpex","lcOccupancy","lcDebtService","lcBuyerPrice","lcDown","lcMortgage","lcMortgagePayment"];
 function leads(){return read(CRM).filter(x=>x&&!x.researchOnly)}
 function label(s){return [s.address||"Address not recorded",s.name||"Seller not identified",s.propertyType||""].filter(Boolean).join(" · ")}
 function refresh(selected){
  const el=$("leadCompareSelect");if(!el)return;
  const rows=leads(),old=selected||el.value||currentId;
  el.innerHTML='<option value="">Choose an incoming lead</option>'+rows.map(s=>'<option value="'+esc(s.id)+'">'+esc(label(s))+'</option>').join("");
  if(rows.some(s=>String(s.id)===String(old)))el.value=String(old);
  if(el.value)load(el.value);
 }
 function load(id){
  const s=leads().find(x=>String(x.id)===String(id));if(!s)return;
  currentId=String(s.id);
  const d=read(DEALS).find(x=>String(x.sellerLeadId||"")===String(s.id)||String(x.id||"")===String(s.convertedDealId||""));
  const vals={
   lcPropertyType:s.propertyType||d?.propertyType||"Unknown",lcUnits:s.units||d?.units||"",
   lcPrice:s.price||d?.asking||"",lcArv:s.estimatedValue||d?.arv||"",lcRepairs:s.repairs||"",
   lcCosts:s.closing||d?.closing||"",lcGross:s.annualGrossIncome||"",lcOpex:s.annualOperatingExpenses||"",
   lcOccupancy:s.occupancy||"",lcDebtService:s.annualDebtService||"",lcBuyerPrice:s.buyerPrice||"",
   lcDown:s.proposedDownPayment||"",lcMortgage:s.existingMortgageBalance||"",lcMortgagePayment:s.existingMonthlyMortgagePayment||""
  };
  for(const [k,v] of Object.entries(vals))if($(k))$(k).value=String(v??"");
  $("leadCompareStatus").textContent="Loaded "+label(s)+". Imported and seller-provided figures are unverified. Fill missing numbers, then compare.";
 }
 function compare(){
  const s=leads().find(x=>String(x.id)===currentId);if(!s){$("leadCompareStatus").textContent="Select a seller lead first.";return}
  const v=Object.fromEntries(fields.map(k=>[k,$(k)?.value??""]));
  const p=num(v.lcPrice),arv=num(v.lcArv),rep=num(v.lcRepairs),cost=num(v.lcCosts),gross=num(v.lcGross),opex=num(v.lcOpex),occ=num(v.lcOccupancy),ds=num(v.lcDebtService),buyer=num(v.lcBuyerPrice),down=num(v.lcDown),mort=num(v.lcMortgage),mp=num(v.lcMortgagePayment);
  const noi=gross!==null&&opex!==null?gross-opex:null,cap=noi!==null&&p>0?noi/p*100:null,dscr=noi!==null&&ds>0?noi/ds:null;
  const rows=[
   ["Cash purchase → resale / flip",p!==null&&arv!==null&&rep!==null&&cost!==null?money(arv-p-rep-cost):"Incomplete","Estimated resale spread before financing, taxes, selling commission and unentered costs. Not verified profit."],
   ["Wholesale / assignment",p!==null&&buyer!==null?money(buyer-p):"Incomplete","Gross contract-to-buyer spread only; subtract transaction, marketing, legal and other permitted costs. Assignment and licensing rules apply."],
   ["Owner financing / seller carry",p!==null&&down!==null?money(down)+" cash down; "+money(Math.max(0,p-down))+" proposed seller note":"Incomplete","Down payment is cash only if actually funded. Remaining price is debt, not profit. Interest, amortization, balloon and security terms are still required."],
   ["Subject-to / existing loan",mort!==null&&mp!==null?money(mort)+" existing balance; "+money(mp)+"/mo payment":"Incomplete","Existing debt and payment must be verified with servicer statements. Seller may remain liable; due-on-sale, insurance and lender issues require review."],
   ["Apartment / commercial hold",noi!==null?money(noi)+" annual NOI":"Incomplete","Cap rate: "+(cap===null?"Unknown":cap.toFixed(2)+"%")+" · DSCR: "+(dscr===null?"Unknown":dscr.toFixed(2)+"x")+" · occupancy: "+(occ===null?"Unknown":occ+"%")+". NOI excludes debt service."]
  ];
  if(noi!==null&&noi<0)rows[4][2]+=" Current modeled NOI is negative.";
  if(occ!==null&&occ>100)rows[4][2]+=" Occupancy above 100% is invalid; correct it.";
  const complete=[p,arv,rep,cost,gross,opex].filter(x=>x!==null).length;
  $("leadCompareResults").innerHTML='<div class="comparison-summary"><b>'+esc(label(s))+'</b><p>Property type: '+esc(v.lcPropertyType)+' · Units / suites: '+esc(v.lcUnits||"Unknown")+'</p><p>Known core inputs: '+complete+' of 6 · Annual NOI: '+money(noi)+' · Cap rate: '+(cap===null?"Unknown":cap.toFixed(2)+"%")+' · DSCR: '+(dscr===null?"Unknown":dscr.toFixed(2)+"x")+'</p></div><div class="tablewrap"><table><thead><tr><th>Exit strategy</th><th>Indicative result</th><th>Meaning / missing items</th></tr></thead><tbody>'+rows.map(r=>'<tr><td><b>'+esc(r[0])+'</b></td><td>'+esc(r[1])+'</td><td>'+esc(r[2])+'</td></tr>').join("")+'</tbody></table></div><p class="notice">These are separate possible exits, not cumulative proceeds. Do not add the rows together. Seller notes and existing mortgages are debt, refinancing is borrowed money, and a deposit/down payment is not profit. Confirm title, authority, payoffs, rents, expenses, repairs, financing, lender permission, taxes and transaction costs before relying on any result.</p>';
  $("leadCompareStatus").textContent="Comparison calculated from the values currently entered. Save inputs to this lead if you want them retained.";
 }
 function save(){
  const s=leads().find(x=>String(x.id)===currentId);if(!s){$("leadCompareStatus").textContent="Select a lead first.";return}
  const map={propertyType:"lcPropertyType",units:"lcUnits",price:"lcPrice",estimatedValue:"lcArv",repairs:"lcRepairs",closing:"lcCosts",annualGrossIncome:"lcGross",annualOperatingExpenses:"lcOpex",occupancy:"lcOccupancy",annualDebtService:"lcDebtService",buyerPrice:"lcBuyerPrice",proposedDownPayment:"lcDown",existingMortgageBalance:"lcMortgage",existingMonthlyMortgagePayment:"lcMortgagePayment"};
  const rows=read(CRM),i=rows.findIndex(x=>String(x.id)===currentId);if(i<0)return;
  for(const [key,id] of Object.entries(map)){const val=$(id)?.value??"";if(val!=="")rows[i][key]=val;else if(key in rows[i])delete rows[i][key]}
  if(!write(CRM,rows)){$("leadCompareStatus").textContent="Could not save to this device. Check available storage.";return}
  $("leadCompareStatus").textContent="Comparison inputs saved to this seller lead on this device. Cloud sync remains separate.";
 }
 function sendToOffer(){
  const s=leads().find(x=>String(x.id)===currentId);if(!s){$("leadCompareStatus").textContent="Select a lead first.";return}
  const copy=(from,to)=>{const src=$(from),dst=$(to);if(src&&dst&&String(src.value).trim()!=="")dst.value=src.value};
  copy("lcPrice","bufferPrice");copy("lcArv","bufferArv");copy("lcRepairs","bufferRepairs");copy("lcCosts","bufferClosing");
  if(num($("lcDown")?.value)!==null)copy("lcDown","bufferCashDown");
  const monthlyGross=num($("lcGross")?.value),monthlyOpex=num($("lcOpex")?.value);
  if(monthlyGross!==null&&$("bufferRent"))$("bufferRent").value=String(Math.round(monthlyGross/12));
  if(monthlyOpex!==null&&$("bufferExpenses"))$("bufferExpenses").value=String(Math.round(monthlyOpex/12));
  const sellerSel=$("bufferProposalSellerLead");if(sellerSel){sellerSel.value=String(s.id);sellerSel.dispatchEvent(new Event("change",{bubbles:true}))}
  if($("bufferProposalAddress")&&String($("bufferProposalAddress").value).trim()==="")$("bufferProposalAddress").value=s.address||"";
  if($("bufferProposalSeller")&&String($("bufferProposalSeller").value).trim()==="")$("bufferProposalSeller").value=s.name||"";
  const note=$("bufferProposalNotes");const extra="Imported from first-stop lead comparison. Property type: "+($("lcPropertyType")?.value||"Unknown")+"; units/suites: "+($("lcUnits")?.value||"Unknown")+"; occupancy: "+($("lcOccupancy")?.value||"Unknown")+"%; existing mortgage balance: "+($("lcMortgage")?.value||"Unknown")+"; existing monthly mortgage payment: "+($("lcMortgagePayment")?.value||"Unknown")+". Annual NOI and debt service should be verified before proposing terms. All imported data remains unverified.";
  if(note&&!note.value.includes("Imported from first-stop lead comparison"))note.value=(note.value.trim()?note.value.trim()+"\n":"")+extra;
  const nav=document.querySelector('[data-view="finance"]');if(nav)nav.click();
  $("sellerProposalBuilder")?.scrollIntoView({behavior:"smooth",block:"start"});
  $("bufferProposalStatus").textContent="Comparison figures copied into the offer generator. Review every field; nothing was sent to the seller.";
 }
 function route(id){
  refresh(id);
  const nav=document.querySelector('[data-view="lead-compare"]');if(nav)nav.click();
  if(id)load(id);
 }
 document.addEventListener("DOMContentLoaded",()=>{
  refresh();
  $("leadCompareSelect")?.addEventListener("change",e=>load(e.target.value));
  $("runLeadFirstCompare")?.addEventListener("click",compare);
  $("sendLeadCompareToOffer")?.addEventListener("click",sendToOffer);
  $("clearLeadCompare")?.addEventListener("click",()=>{fields.forEach(k=>{if($(k))$(k).value=""});$("leadCompareResults").innerHTML="";$("leadCompareStatus").textContent="Inputs cleared. Saved lead records were not changed.";});
  const saveBtn=document.createElement("button");saveBtn.type="button";saveBtn.className="secondary";saveBtn.textContent="Save comparison inputs to lead";saveBtn.addEventListener("click",save);$("clearLeadCompare")?.parentElement?.appendChild(saveBtn);
  document.addEventListener("ofpm:lead-comparison-ready",e=>route(e.detail?.sellerLeadId||""));
  $("leadCompareSelect")?.addEventListener("focus",()=>refresh());
 });
})();