"use strict";
(() => {
 const KEY="ofpmplus_delegated_authorization_v1";
 const defaults={enabled:false,continuous:true,allowResearch:true,allowFollowup:true,allowPartyContact:false,allowOfferDispatch:false,arvPct:70,repairsDeduct:true,verifiedArvOnly:true,updatedAt:null};
 const $=id=>document.getElementById(id);
 const read=()=>{try{return {...defaults,...JSON.parse(localStorage.getItem(KEY)||"{}")}}catch{return {...defaults}}};
 const formValue=()=>({enabled:$("delegationEnabled").checked,continuous:$("delegation24x7").checked,allowResearch:$("delegationResearch").checked,allowFollowup:$("delegationFollowup").checked,allowPartyContact:$("delegationContact").checked,allowOfferDispatch:$("delegationOffers").checked,arvPct:Number($("delegationArvPct").value),repairsDeduct:$("delegationRepairs").checked,verifiedArvOnly:true});
 async function save(){
  const p=formValue();
  if(!Number.isInteger(p.arvPct)||p.arvPct<1||p.arvPct>100){$("delegationStatus").textContent="Enter a whole-number ARV percentage between 1 and 100.";return}
  if(p.allowOfferDispatch&&(!p.enabled||!p.verifiedArvOnly||!p.repairsDeduct||p.arvPct!==70)){$("delegationStatus").textContent="Offer authority requires the enabled profile, owner-verified ARV, repair deductions, and the agreed 70% ceiling.";return}
  if(p.allowPartyContact&&!p.enabled){$("delegationStatus").textContent="Enable the delegation profile before allowing party contact.";return}
  p.updatedAt=new Date().toISOString();localStorage.setItem(KEY,JSON.stringify(p));
  const button=$("delegationSave");button.disabled=true;button.textContent="Saving securely…";
  try{
   const response=await fetch("/api/workspace/delegation",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify(p)});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(data.error||"Secure cloud save failed.");
   $("delegationStatus").textContent="Saved to encrypted cloud storage at "+new Date(data.policy.authorizedAt).toLocaleString()+". Owner authorization recorded. External contact and offer sending are still blocked until their separate server-side workflows and providers are connected.";
   render();
  }catch(e){$("delegationStatus").textContent="Saved on this device only. Secure cloud save not confirmed: "+e.message+" Sign in under Settings, then save again."}
  finally{button.disabled=false;button.textContent="Save authorization to secure cloud"}
 }
 function render(){
  const p=read();if(!$("delegationEnabled"))return;
  $("delegationEnabled").checked=p.enabled;$("delegation24x7").checked=p.continuous;$("delegationResearch").checked=p.allowResearch;$("delegationFollowup").checked=p.allowFollowup;$("delegationContact").checked=p.allowPartyContact;$("delegationOffers").checked=p.allowOfferDispatch;$("delegationArvPct").value=p.arvPct;$("delegationRepairs").checked=p.repairsDeduct;
  if(!p.updatedAt)$("delegationStatus").textContent="No authorization profile saved yet.";
 }
 async function loadCloud(){
  try{
   const response=await fetch("/api/workspace/delegation",{credentials:"same-origin"}),data=await response.json().catch(()=>({}));
   if(!response.ok){$("delegationStatus").textContent=response.status===401?"Sign in under Settings to save and load the secure cloud authorization profile.":"Cloud authorization status unavailable: "+(data.error||"try again later.");return}
   if(!data.policy){$("delegationStatus").textContent="No secure cloud authorization exists yet. Review permissions and save to cloud.";return}
   const p=data.policy;localStorage.setItem(KEY,JSON.stringify({...defaults,...p}));
   render();$("delegationStatus").textContent="Loaded owner authorization from encrypted cloud storage · "+new Date(p.authorizedAt||p.updatedAt).toLocaleString()+". External sending remains separately gated.";
  }catch{$("delegationStatus").textContent="Cloud authorization could not be reached. Device profile remains available."}
 }
 function bind(){
  if(!$("delegationSave"))return;
  $("delegationSave").addEventListener("click",save);render();loadCloud();
  $("autoSignOpen")?.addEventListener("click",()=>{if(typeof go==="function")go("contracts");const form=$("esignForm");form?.scrollIntoView({behavior:"smooth",block:"start"});$("esignPdf")?.focus()});
  $("delegationReadSummary")?.addEventListener("click",()=>{const p=read();const summary="AI authorization profile. "+(p.enabled?"Enabled. ":"Disabled. ")+(p.continuous?"Continuous 24 hour workflow requested. ":"Continuous workflow off. ")+"Offer ceiling: "+p.arvPct+" percent of owner-verified ARV minus the documented repair budget. External party contact and offer dispatch are "+(p.allowPartyContact&&p.allowOfferDispatch?"authorized in the saved profile but not yet activated for live sending.":"not both enabled.")+" Your own authenticated signature remains required. AI cannot move money or sign for you.";if("speechSynthesis"in window){speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(summary))}});
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind);else bind();
 window.OwnerFinanceDelegation={read,calculateOfferCap(deal){const p=read();const verified=deal?.ownerVerifiedArv===true&&Number(deal?.verifiedArv)>0;const repairs=Number(deal?.repairs);if(!verified||!Number.isFinite(repairs)||repairs<0)return {authorized:false,reason:"Owner-verified ARV and a valid repair budget are required.",cap:null};return {authorized:true,cap:Math.max(0,Number(deal.verifiedArv)*p.arvPct/100-(p.repairsDeduct?repairs:0)),basis:p.arvPct+"% of owner-verified ARV minus repairs"};}};
})();
