'use strict';
// Pure policy: the service must store this registry outside the backup restore set,
// under a per-account lock, and apply it to all write and restore paths.
function validateRegistry(registry){
 if(!registry||typeof registry!=='object'||Array.isArray(registry)||!Array.isArray(registry.deals)||!Array.isArray(registry.sellers))throw Error('Invalid deletion registry');
 for(const id of [...registry.deals,...registry.sellers])if(typeof id!=='string'||!id.trim())throw Error('Invalid deletion ID');
 return {deals:new Set(registry.deals),sellers:new Set(registry.sellers)};
}
function sanitizeWorkspace(key,value,registry){
 const {deals,sellers}=validateRegistry(registry);
 if(!Array.isArray(value))throw Error('Expected record array');
 if(key==='ofpmplus_workspace_v1')return value.filter(d=>!deals.has(String(d?.id||''))&&!sellers.has(String(d?.sellerLeadId||'')));
 if(key==='ofpmplus_seller_crm_v1')return value.map(s=>{
  if(!s||!sellers.has(String(s.id||'')))return s;
  return {...s,dealCreationSuppressed:true,convertedDealId:'',aiScreening:{...(s.aiScreening||{}),status:'cancelled',workerClaimId:''}};
 });
 return value.filter(item=>!deals.has(String(item?.dealId||item?.propertyDealId||'')));
}
function planDeletion(deals, contracts, deadlines, dealId){
 if(!Array.isArray(deals)||!Array.isArray(contracts)||!Array.isArray(deadlines))throw Error('Incomplete workspace');
 const found=deals.filter(x=>String(x?.id||'')===String(dealId));
 if(found.length!==1)throw Error('Deal missing or duplicated');
 const deal=found[0],seller=String(deal.sellerLeadId||'');
 if(seller&&deals.some(x=>x!==deal&&String(x?.sellerLeadId||'')===seller))throw Error('Seller is shared by multiple deals');
 const property=String(deal.address||'').trim();
 const owned=contracts.filter(c=>String(c?.dealId||'')===String(dealId));
 const legacy=contracts.filter(c=>!c?.dealId&&property&&String(c?.property||'').trim()===property);
 if(legacy.length)throw Error('Legacy document has no durable deal link');
 const ids=new Set(owned.map(c=>String(c.id||'')));
 if(ids.has('')||ids.size!==owned.length)throw Error('Document identifier missing or duplicated');
 if(contracts.some(c=>!owned.includes(c)&&ids.has(String(c?.id||''))))throw Error('Document identifier is shared');
 return {dealId:String(dealId),sellerId:seller,contractIds:[...ids],deadlineIds:deadlines.filter(d=>ids.has(String(d?.contractId||''))).map(d=>String(d.id||''))};
}
function mayCreateForSeller(seller,registry){const {sellers}=validateRegistry(registry);return !!seller&&!seller.dealCreationSuppressed&&!sellers.has(String(seller.id||''));}
module.exports={validateRegistry,sanitizeWorkspace,mayCreateForSeller,planDeletion};
