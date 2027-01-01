"use strict";
(function(){
 const $=id=>document.getElementById(id);
 const val=id=>{const e=$(id);return e&&String(e.value).trim()!==""?String(e.value).trim():"Not agreed / to be negotiated"};
 const num=id=>{const e=$(id);return e&&e.value.trim()!==""&&Number.isFinite(Number(e.value))?Number(e.value):null};
 const DEALS_KEY="ofpmplus_workspace_v1",SELLERS_KEY="ofpmplus_seller_crm_v1";
 const readArray=key=>{try{const v=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(v)?v:[]}catch{return[]}};
 const safeText=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function refreshPropertyChoices(){
  const sel=$("bufferProposalDeal");if(sel){const old=sel.value,ds=readArray(DEALS_KEY);sel.innerHTML='<option value="">Choose a saved property</option>'+ds.map(d=>'<option value="'+safeText(d.id)+'">'+safeText(d.address||"Address not recorded")+' · '+safeText(d.status||"Stage unknown")+'</option>').join("");if(ds.some(d=>String(d.id)===old))sel.value=old;}
  const leadSel=$("bufferProposalSellerLead");if(leadSel){const old=leadSel.value,leads=readArray(SELLERS_KEY).filter(s=>!s.researchOnly);leadSel.innerHTML='<option value="">Choose a seller CRM lead</option>'+leads.map(s=>'<option value="'+safeText(s.id)+'">'+safeText(s.name||"Seller name not recorded")+' — '+safeText(s.address||"Address not recorded")+'</option>').join("");if(leads.some(s=>String(s.id)===old))leadSel.value=old;}
 }
 function loadSellerLead(){
  const id=$("bufferProposalSellerLead")?.value;if(!id){$("bufferProposalStatus").textContent="Choose a seller CRM lead first.";return}
  const matches=readArray(SELLERS_KEY).filter(s=>String(s.id)===String(id));if(matches.length!==1){$("bufferProposalStatus").textContent="Seller record is missing or duplicated. No fields were changed.";return}
  const s=matches[0],filled=[];fillIfBlank("bufferProposalSeller",s.name,filled);fillIfBlank("bufferProposalAddress",s.address,filled);fillIfBlank("bufferPrice",s.price,filled);
  const notes=$("bufferProposalNotes");if(notes&&notes.value.trim()===""){notes.value="Seller situation (seller-entered / unverified): "+(s.situation||"Not provided")+"; financing interest: "+(s.finance||"Not provided")+"; source: "+(s.source||"Not provided")+"; notes: "+(s.notes||"None recorded")+". Verify all facts and seller authority independently.";filled.push("bufferProposalNotes")}
  $("bufferProposalStatus").textContent="Loaded seller lead "+(s.name||"unnamed")+". Filled "+filled.length+" blank fields; existing entries were preserved. Research-only leads are excluded. Ownership, motivation, price and authority remain unverified.";
 }
 function fillIfBlank(id,value,filled){
  const e=$(id);if(!e||value===null||value===undefined||String(value).trim()==="")return;
  if(String(e.value||"").trim()===""){e.value=String(value);filled.push(id)}
 }
 function loadLinkedProperty(){
  const id=$("bufferProposalDeal")?.value;if(!id){$("bufferProposalStatus").textContent="Choose a saved property first.";return}
  const ds=readArray(DEALS_KEY),matches=ds.filter(d=>String(d.id)===String(id));
  if(matches.length!==1){$("bufferProposalStatus").textContent="Property record is missing or duplicated. No fields were changed.";return}
  const d=matches[0],filled=[];
  fillIfBlank("bufferProposalAddress",d.address,filled);
  fillIfBlank("bufferPrice",d.asking,filled);
  fillIfBlank("bufferArv",d.arv,filled);
  fillIfBlank("bufferRent",d.rent,filled);
  fillIfBlank("bufferRepairs",d.repairs,filled);
  fillIfBlank("bufferExpenses",d.expenses,filled);
  fillIfBlank("bufferClosing",d.closing,filled);
  const linkedId=String(d.sellerLeadId||"");
  if(linkedId){
   const sellers=readArray(SELLERS_KEY),sm=sellers.filter(s=>String(s.id)===linkedId);
   if(sm.length===1){
    const seller=sm[0];
    fillIfBlank("bufferProposalSeller",seller.name,filled);
    const contact=[seller.phone,seller.email].filter(Boolean).join(" / ");
    if(contact&&$("bufferProposalNotes")&&$("bufferProposalNotes").value.trim()==="")fillIfBlank("bufferProposalNotes","Seller CRM contact (not independently verified): "+contact,filled);
    if(seller.researchOnly&&$("bufferProposalNotes")&&$("bufferProposalNotes").value.trim()==="")fillIfBlank("bufferProposalNotes","Research-only seller lead. Seller identity, ownership and authority are not verified.",filled);
   }else $("bufferProposalStatus").textContent="Property loaded, but its seller link is missing or duplicated. Seller details were not imported.";
  }
  const source=d.ownerVerifiedArv===true&&Number(d.verifiedArv)>0?"ARV marked owner-verified; supporting evidence still needs review":"ARV not confirmed as owner-verified";
  const notes=$("bufferProposalNotes");
  if(notes&&notes.value.trim()===""){notes.value="Selected property: "+(d.address||"Address not recorded")+". Saved deal status: "+(d.status||"unknown")+". "+source+". Seller ownership/authority and all figures require independent verification.";filled.push("bufferProposalNotes")}
  $("bufferProposalStatus").textContent="Loaded "+(d.address||"saved property")+". Filled "+filled.length+" blank fields; existing entries were preserved. Seller identity, ownership and financial figures remain unverified unless separately evidenced.";
 }
 const usd=v=>v===null?"Not stated":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(v);
 function build(){
  const address=val("bufferProposalAddress"), seller=val("bufferProposalSeller"), buyer=val("bufferProposalBuyer");
  const price=num("bufferPrice"), cash=num("bufferCashDown"), deferred=num("bufferDeferredDown"), rate=num("bufferRate"), years=num("bufferYears"), delay=num("bufferDelay"), balloon=num("bufferBalloon"), due=num("bufferDueDiligence"), repairs=num("bufferRepairs"), expenses=num("bufferExpenses"), rent=num("bufferRent");
  const interest=val("bufferInterestTreatment"), deferredDue=val("bufferDeferredDue"), possession=val("bufferPossession"), rights=val("bufferRights"), contingency=val("bufferContingencies"), sellerCredit=val("bufferSellerCredit"), notes=val("bufferProposalNotes");
  const balance=price!==null?Math.max(0,price-(cash||0)):null;
  const dealId=$("bufferProposalDeal")?.value||"";
  const selectedDeal=dealId?readArray(DEALS_KEY).find(d=>String(d.id)===String(dealId)):null;
  const chosenSellerId=$("bufferProposalSellerLead")?.value||selectedDeal?.sellerLeadId||"";
  const sellerMatches=chosenSellerId?readArray(SELLERS_KEY).filter(x=>String(x.id)===String(chosenSellerId)):[];
  const selectedSeller=sellerMatches.length===1?sellerMatches[0]:null;
  const lines=[
   "NON-BINDING SELLER-FINANCING DISCUSSION TERM SHEET",
   "Prepared: "+new Date().toLocaleDateString(),
   "STATUS: Discussion draft only — not an offer capable of acceptance, purchase contract, promissory note, deed, lease, option, legal advice or commitment.",
   "",
   "PROPERTY / PARTIES",
   "Property: "+address,
   "Linked saved property record ID: "+(dealId||"None selected"),
   "Property data origin: "+(selectedDeal?"Saved property record; individual fields may be owner-entered or estimates":"Manually entered into proposal builder"),
   "Linked seller CRM record: "+(selectedSeller?"Present; seller identity, ownership and authority are NOT independently verified":selectedDeal?.sellerLeadId?"Missing or ambiguous seller link":"No linked seller CRM record"),
   "ARV verification status: "+(selectedDeal?.ownerVerifiedArv===true&&Number(selectedDeal?.verifiedArv)>0?"Marked owner-verified; independently review supporting evidence":"Not confirmed as verified"),
   "Seller: "+seller,
   "Seller motivation / situation (unverified): "+(selectedSeller?.situation||"Not provided"),
   "Seller financing interest (unverified): "+(selectedSeller?.finance||"Not provided"),
   "Seller source: "+(selectedSeller?.source||"Not provided"),
   "Proposed buyer / entity: "+buyer,
   "",
   "PROPOSED ECONOMIC TERMS",
   "Proposed purchase price: "+usd(price),
   "Owner-defined screening ceiling (70% of entered ARV less entered repairs): "+(num("bufferArv")===null?"Not calculable":usd(num("bufferArv")*.70-(repairs||0)))+" — screening rule only, not an appraisal, valuation or offer recommendation.",
   "Cash paid at closing: "+usd(cash),
   "Deferred / rolled-in down payment: "+usd(deferred),
   "Illustrative seller-financed balance (price less cash at closing): "+usd(balance),
   "Interest rate: "+(rate===null?"Not agreed / to be negotiated":rate+"% per year"),
   "Amortization: "+(years===null?"Not agreed / to be negotiated":years+" years"),
   "First scheduled payment: "+(delay===null?"Not agreed / to be negotiated":delay+" months after closing"),
   "Interest during payment delay: "+interest,
   "Deferred down payment due: "+deferredDue,
   "Balloon / maturity: "+(balloon===null?"No balloon specified":balloon+" months after closing; amount and payoff mechanics to be documented"),
   "Seller credit / repair escrow: "+sellerCredit,
   "",
   "DUE DILIGENCE / CONDITIONS",
   "Inspection and verification period: "+(due===null?"Not agreed / to be negotiated":due+" days after contract execution"),
   "Conditions and termination rights: "+contingency,
   "Additional buyer protections: title and lien review; seller identity and authority; leases, deposits and occupancy; taxes; zoning and permits; insurance availability and cost; property condition; environmental/flood review; utilities; existing loan and due-on-sale restrictions; independent rent and comparable-sale evidence; legal, tax and title approval.",
   "",
   "POSSESSION / OPERATING RESPONSIBILITIES",
   "Possession and rent-collection rights: "+possession,
   "Taxes, insurance, utilities, maintenance, repairs, management and casualty responsibility must be expressly allocated in final signed documents. No rent collection, possession, subletting, assignment or control right is assumed by this draft.",
   "",
   "TRANSFER / EXIT",
   "Assignment, resale, refinance and early payoff rights: "+rights,
   "Any assignment, lease-option, master lease, subject-to or simultaneous-closing structure is subject to applicable law, required disclosures/consents, lender restrictions, licensing rules, title approval and final attorney-prepared documents.",
   "",
   "OWNER-ENTERED OPERATING CONTEXT (NOT VERIFIED)",
   "Estimated ARV entered: "+usd(num("bufferArv"))+" (not a verified appraisal unless separately supported)",
   "Expected monthly rent entered: "+usd(rent),
   "Monthly operating expenses entered: "+usd(expenses),
   "Repairs entered: "+usd(repairs),
   "These are planning inputs only. No appraisal, rent guarantee, profitability, financing approval, title status or seller authority is represented.",
   "",
   "ADDITIONAL NOTES",
   notes,
   "",
   "NEXT STEP",
   "If the general framework is of interest, the parties should exchange supporting records and have their respective real-estate attorneys, title/closing professionals and tax advisers prepare and review definitive documents. No party is bound unless and until final documents are signed and all required approvals and conditions are satisfied.",
   "",
   "Prepared for internal review. Do not send until the owner has checked every figure, party name, condition and applicable legal requirement."
  ];
  const out=lines.join("\n");const box=$("bufferProposalOutput");box.value=out;box.classList.remove("hidden");$("copyBufferProposal").disabled=false;box.scrollIntoView({behavior:"smooth",block:"nearest"});
 }
 async function copy(){
  const text=$("bufferProposalOutput").value;if(!text)return;
  try{await navigator.clipboard.writeText(text);$("bufferProposalStatus").textContent="Term sheet copied. Review and edit it before sharing."}
  catch{$("bufferProposalOutput").focus();$("bufferProposalOutput").select();$("bufferProposalStatus").textContent="Select the text above and use Copy."}
 }
 const propertySelect=$("bufferProposalDeal");if(propertySelect){refreshPropertyChoices();propertySelect.addEventListener("focus",refreshPropertyChoices);propertySelect.addEventListener("change",loadLinkedProperty)}
 const sellerSelect=$("bufferProposalSellerLead");if(sellerSelect){sellerSelect.addEventListener("focus",refreshPropertyChoices);sellerSelect.addEventListener("change",loadSellerLead)}
 const loadSeller=$("loadBufferProposalSeller");if(loadSeller)loadSeller.addEventListener("click",loadSellerLead);
 const loadProperty=$("loadBufferProposalProperty");if(loadProperty)loadProperty.addEventListener("click",loadLinkedProperty);
 const make=$("makeBufferProposal");if(make)make.addEventListener("click",build);
 const copyBtn=$("copyBufferProposal");if(copyBtn){copyBtn.disabled=true;copyBtn.addEventListener("click",copy)}
})();