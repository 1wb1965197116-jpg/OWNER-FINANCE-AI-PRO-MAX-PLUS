"use strict";
(() => {
 const KEY="ofpmplus_delegated_authorization_v1";
 const defaults={enabled:false,continuous:true,allowResearch:true,allowFollowup:true,allowPartyContact:false,allowOfferDispatch:false,arvPct:70,repairsDeduct:true,verifiedArvOnly:true,updatedAt:null};
 const $=id=>document.getElementById(id);
 const read=()=>{try{return {...defaults,...JSON.parse(localStorage.getItem(KEY)||"{}")}}catch{return {...defaults}}};
 function save(){
  const p={enabled:$("delegationEnabled").checked,continuous:$("delegation24x7").checked,allowResearch:$("delegationResearch").checked,allowFollowup:$("delegationFollowup").checked,allowPartyContact:$("delegationContact").checked,allowOfferDispatch:$("delegationOffers").checked,arvPct:Number($("delegationArvPct").value),repairsDeduct:$("delegationRepairs").checked,verifiedArvOnly:true,updatedAt:new Date().toISOString()};
  if(!Number.isFinite(p.arvPct)||p.arvPct<1||p.arvPct>100){$("delegationStatus").textContent="Enter an ARV percentage between 1 and 100.";return}
  if(p.allowOfferDispatch&&(!p.verifiedArvOnly||!p.repairsDeduct)){ $("delegationStatus").textContent="Offer dispatch requires verified ARV and repair deductions.";return}
  localStorage.setItem(KEY,JSON.stringify(p));
  $("delegationStatus").textContent="Authorization profile saved on this device only. It is not yet a server-side standing authorization and does not activate external messages or offers. Connect the business communication provider and enable secure cloud authorization before live delegation.";
  render();
 }
 function render(){
  const p=read();if(!$("delegationEnabled"))return;
  $("delegationEnabled").checked=p.enabled;$("delegation24x7").checked=p.continuous;$("delegationResearch").checked=p.allowResearch;$("delegationFollowup").checked=p.allowFollowup;$("delegationContact").checked=p.allowPartyContact;$("delegationOffers").checked=p.allowOfferDispatch;$("delegationArvPct").value=p.arvPct;$("delegationRepairs").checked=p.repairsDeduct;
  $("delegationStatus").textContent=p.updatedAt?"Saved "+new Date(p.updatedAt).toLocaleString()+" · Device-only authorization profile; live sending remains disabled until server/provider activation.":"No authorization profile saved yet.";
 }
 function bind(){
  if(!$("delegationSave"))return;
  $("delegationSave").addEventListener("click",save);render();
  $("autoSignOpen")?.addEventListener("click",()=>{if(typeof go==="function")go("contracts");const form=$("esignForm");form?.scrollIntoView({behavior:"smooth",block:"start"});$("esignPdf")?.focus()});
  $("delegationReadSummary")?.addEventListener("click",()=>{const p=read();const summary="AI authorization profile. "+(p.enabled?"Enabled on this device. ":"Disabled. ")+(p.continuous?"Continuous 24 hour workflow requested. ":"Continuous workflow off. ")+"Offer ceiling formula: "+p.arvPct+" percent of verified after repair value, minus repair budget. External party contact and offer dispatch are "+(p.allowPartyContact&&p.allowOfferDispatch?"requested but not activated until connected and server authorization is enabled.":"not enabled for live sending.")+" Your authenticated signature remains required.";if("speechSynthesis"in window){speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(summary))}});
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind();
 window.OwnerFinanceDelegation={read,calculateOfferCap(deal){const p=read();const verified=deal?.ownerVerifiedArv===true&&Number(deal?.verifiedArv)>0;const repairs=Number(deal?.repairs);if(!verified||!Number.isFinite(repairs)||repairs<0)return {authorized:false,reason:"Owner-verified ARV and a valid repair budget are required.",cap:null};return {authorized:true,cap:Math.max(0,Number(deal.verifiedArv)*p.arvPct/100-(p.repairsDeduct?repairs:0)),basis:p.arvPct+"% of owner-verified ARV minus repairs"};}};
})();