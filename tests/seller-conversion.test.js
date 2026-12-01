const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('app.js','utf8');
const slice=(from,to)=>{const a=src.indexOf(from),b=src.indexOf(to,a);if(a<0||b<=a)throw new Error('Missing source section: '+from);return src.slice(a,b)};
test('declined is closed and accepted pending review remains open',()=>{
 const c={};vm.createContext(c);vm.runInContext(slice('function isOpenBuyerOffer','function renderReadinessDashboard'),c);
 for(const status of ['Declined','Rejected','Withdrawn','Expired','Accepted'])assert.equal(c.isOpenBuyerOffer({status}),false,status);
 for(const status of ['Interested','Offer received','Counteroffer','Accepted - pending review'])assert.equal(c.isOpenBuyerOffer({status}),true,status);
 assert.match(src,/buyerOffers\.filter\(isOpenBuyerOffer\)/);
});
test('conversion links seller and deal, preserves fields, queues underwriting once, and accepts missing address for AI screening',()=>{
 const store={},queued=[];let id=0;
 const c={
  deals:[],sellerLeads:[
   {id:'lead',name:'Jane',address:'123 Example',phone:'555',email:'test@example.com',notes:'test notes',price:'123'},
   {id:'no-address',name:'No Address'}
  ],
  KEY:'deal',CRMKEY:'crm',
  crypto:{randomUUID:()=> 'deal-'+(++id)},
  localStorage:{setItem:(k,v)=>store[k]=v},
  saveStore:(k,v)=>store[k]=JSON.stringify(v),
  calc:()=>({}),persist:()=>store.deal=JSON.stringify(c.deals),
  queueAutoUnderwriting:d=>{if(d.autoUnderwriting&&['queued','running','complete'].includes(d.autoUnderwriting.status))return;d.autoUnderwriting={status:'queued'};queued.push(d.id)},
  renderAll:()=>{},renderMotivatedLeads:()=>{},showAnalysis:()=>{},go:()=>{},
  alert:x=>{c.message=x}
 };
 vm.createContext(c);
 vm.runInContext(slice('function queueSellerLeadUnderwriting','document.getElementById("dealForm")'),c);
 vm.runInContext(slice('function linkedSellerDeal','function renderSellerCRM'),c);
 c.convertSellerToDeal('lead');
 const d=c.deals[0],lead=c.sellerLeads[0];
 assert.equal(d.sellerLeadId,'lead');
 assert.equal(lead.convertedDealId,d.id);
 for(const [a,b] of [['name','sellerName'],['address','address'],['phone','sellerPhone'],['email','sellerEmail'],['notes','sellerNotes']])assert.equal(d[b],lead[a]);
 assert.equal(JSON.parse(store.deal)[0].sellerLeadId,'lead');
 assert.equal(JSON.parse(store.crm)[0].convertedDealId,d.id);
 assert.deepEqual(queued,[d.id]);
 c.convertSellerToDeal('lead');
 assert.equal(c.deals.length,1,'repeat conversion must not create a duplicate deal');
 assert.deepEqual(queued,[d.id],'repeat conversion must not enqueue duplicate underwriting while already queued');
 c.convertSellerToDeal('no-address');
 const missing=c.deals.find(x=>x.sellerLeadId==='no-address');
 assert.ok(missing,'seller leads without an address remain eligible for AI screening');
 assert.equal(missing.status,'Needs property address');
 assert.deepEqual(queued,[d.id,missing.id]);
});
