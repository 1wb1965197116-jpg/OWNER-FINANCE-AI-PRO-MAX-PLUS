"use strict";
(function(){
 const $=id=>document.getElementById(id);
 const val=id=>{const e=$(id);return e&&String(e.value).trim()!==""?String(e.value).trim():"Not agreed / to be negotiated"};
 const num=id=>{const e=$(id);return e&&e.value.trim()!==""&&Number.isFinite(Number(e.value))?Number(e.value):null};
 const usd=v=>v===null?"Not stated":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(v);
 function build(){
  const address=val("bufferProposalAddress"), seller=val("bufferProposalSeller"), buyer=val("bufferProposalBuyer");
  const price=num("bufferPrice"), cash=num("bufferCashDown"), deferred=num("bufferDeferredDown"), rate=num("bufferRate"), years=num("bufferYears"), delay=num("bufferDelay"), balloon=num("bufferBalloon"), due=num("bufferDueDiligence"), repairs=num("bufferRepairs"), expenses=num("bufferExpenses"), rent=num("bufferRent");
  const interest=val("bufferInterestTreatment"), deferredDue=val("bufferDeferredDue"), possession=val("bufferPossession"), rights=val("bufferRights"), contingency=val("bufferContingencies"), sellerCredit=val("bufferSellerCredit"), notes=val("bufferProposalNotes");
  const balance=price!==null?Math.max(0,price-(cash||0)):null;
  const lines=[
   "NON-BINDING SELLER-FINANCING DISCUSSION TERM SHEET",
   "Prepared: "+new Date().toLocaleDateString(),
   "STATUS: Discussion draft only — not an offer capable of acceptance, purchase contract, promissory note, deed, lease, option, legal advice or commitment.",
   "",
   "PROPERTY / PARTIES",
   "Property: "+address,
   "Seller: "+seller,
   "Proposed buyer / entity: "+buyer,
   "",
   "PROPOSED ECONOMIC TERMS",
   "Proposed purchase price: "+usd(price),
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
 const make=$("makeBufferProposal");if(make)make.addEventListener("click",build);
 const copyBtn=$("copyBufferProposal");if(copyBtn){copyBtn.disabled=true;copyBtn.addEventListener("click",copy)}
})();