'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {sanitizeWorkspace,mayCreateForSeller,planDeletion}=require('../deal-deletion-policy');
test('deletion policy removes selected deal and replacement linked to same seller, retains unrelated records',()=>{
 const r={deals:['deal-1'],sellers:['seller-1']};
 const input=[{id:'deal-1',sellerLeadId:'seller-1'},{id:'replacement',sellerLeadId:'seller-1'},{id:'deal-2',sellerLeadId:'seller-2'}];
 assert.deepEqual(sanitizeWorkspace('ofpmplus_workspace_v1',input,r),[{id:'deal-2',sellerLeadId:'seller-2'}]);
 assert.deepEqual(sanitizeWorkspace('ofpmplus_buyer_room_v1',[{id:'offer1',dealId:'deal-1'},{id:'offer2',dealId:'deal-2'}],r),[{id:'offer2',dealId:'deal-2'}]);
});
test('seller kept but cancelled and fenced from replacement, including stale input',()=>{
 const r={deals:['d1'],sellers:['s1']};const seller={id:'s1',convertedDealId:'d1',aiScreening:{status:'running',workerClaimId:'old'}};
 const [out,other]=sanitizeWorkspace('ofpmplus_seller_crm_v1',[seller,{id:'s2'}],r);
 assert.equal(out.aiScreening.status,'cancelled');assert.equal(out.aiScreening.workerClaimId,'');assert.equal(out.convertedDealId,'');assert.equal(mayCreateForSeller(seller,r),false);assert.equal(mayCreateForSeller(out,r),false);assert.equal(mayCreateForSeller(other,r),true);
});
test('invalid registry fails closed',()=>{assert.throws(()=>sanitizeWorkspace('ofpmplus_workspace_v1',[],{}));assert.throws(()=>mayCreateForSeller({id:'a'},{deals:[],sellers:[null]}));});

test('shared sellers and ambiguous address-only documents fail safely',()=>{
 const a={id:'1',sellerLeadId:'s',address:'123 Example'};
 assert.throws(()=>planDeletion([a,{id:'2',sellerLeadId:'s'}],[],[],'1'),/shared/);
 assert.throws(()=>planDeletion([a],[{id:'x',property:'123 Example'}],[],'1'),/Legacy/);
 assert.deepEqual(planDeletion([a,{id:'2'}],[{id:'c',dealId:'1'},{id:'other',dealId:'2'}],[{id:'milestone',contractId:'c'}],'1'),{dealId:'1',sellerId:'s',contractIds:['c'],deadlineIds:['milestone']});
});

test('synthetic closed-deal map returns to its original groups after policy filtering',()=>{
 const map=require('../deal-map');
 const real={id:'real',status:'Closed',city:'Austin',state:'TX'};
 const sample={id:'test',status:'Closed',city:'Denver',state:'CO',name:'TEST ONLY'};
 const before=map.groupDeals([real],[]);
 const during=map.groupDeals([real,sample],[]);
 assert.equal(during.groups.CO.length,1);
 const after=map.groupDeals(sanitizeWorkspace('ofpmplus_workspace_v1',[real,sample],{deals:['test'],sellers:[]}),[]);
 assert.deepEqual(after,before);
});
