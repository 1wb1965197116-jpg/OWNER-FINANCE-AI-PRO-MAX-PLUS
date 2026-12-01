const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('app.js','utf8');
const section=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to));
test('declined is closed and accepted pending review remains open',()=>{
 const c={};vm.createContext(c);vm.runInContext(section('function isOpenBuyerOffer','function renderReadinessDashboard'),c);
 for(const status of ['Declined','Rejected','Withdrawn','Expired','Accepted'])assert.equal(c.isOpenBuyerOffer({status}),false,status);
 for(const status of ['Interested','Offer received','Counteroffer','Accepted - pending review'])assert.equal(c.isOpenBuyerOffer({status}),true,status);
 assert.match(src,/buyerOffers\.filter\(isOpenBuyerOffer\)/);
});
test('conversion copies fields, links records, is idempotent and requires address',()=>{
 const store={},queued=[];
 const c={
  deals:[],
  sellerLeads:[{id:'lead',name:'Jane',address:'123 Example',phone:'555',email:'test@example.com',notes:'test notes',price:'123'}],
  KEY:'deal',CRMKEY:'crm',
  crypto:{randomUUID:()=> 'deal-id'},
  localStorage:{setItem:(k,v)=>store[k]=v},
  saveStore:(k,v)=>store[k]=JSON.stringify(v),
  calc:()=>({}),renderAll:()=>{},renderMotivatedLeads:()=>{},showAnalysis:()=>{},go:()=>{},
  queueSellerLeadUnderwriting:s=>queued.push(s.id),
  alert:x=>{c.message=x}
 };
 vm.createContext(c);
 vm.runInContext(section('function linkedSellerDeal','function renderSellerCRM'),c);
 c.convertSellerToDeal('lead');
 const d=c.deals[0],lead=c.sellerLeads[0];
 assert.equal(d.sellerLeadId,'lead');
 assert.equal(lead.convertedDealId,d.id);
 for(const [a,b] of [['name','sellerName'],['address','address'],['phone','sellerPhone'],['email','sellerEmail'],['notes','sellerNotes']])assert.equal(d[b],lead[a]);
 assert.equal(JSON.parse(store.deal)[0].sellerLeadId,'lead');
 assert.equal(JSON.parse(store.crm)[0].convertedDealId,d.id);
 assert.deepEqual(queued,['lead'],'newly converted seller lead should enter automatic underwriting');
 c.convertSellerToDeal('lead');
 assert.equal(c.deals.length,1);
 assert.deepEqual(queued,['lead'],'repeat conversion must not queue duplicate underwriting');
 c.sellerLeads.push({id:'no-address'});
 c.convertSellerToDeal('no-address');
 assert.equal(c.deals.length,1);
 assert.match(c.message,/address is required/);
});
