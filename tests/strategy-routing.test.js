'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8'),server=fs.readFileSync('server.js','utf8');
test('five strategy views, menu buttons and shared-queue controls',()=>{
 for(const key of ['wholesale','rent-to-own','brrr','fix-and-flip','owner-finance']){assert.ok(html.includes('data-view="strategy-'+key+'"'));assert.ok(html.includes('id="view-strategy-'+key+'"'));assert.ok(html.includes('id="strategy-list-'+key+'"'))}
 assert.match(app,/data-strategy-select=/);assert.match(app,/saveStore\(CRMKEY,sellerLeads\);renderSellerCRM\(\);renderStrategyPanels\(\)/);assert.match(app,/s\.researchOnly\?'disabled'/);
});
test('same lead renders in multiple panels; remove label leaves CRM record',()=>{
 const part=app.slice(app.indexOf('const STRATEGIES='),app.indexOf('function dateLabel',app.indexOf('const STRATEGIES=')));
 const hosts={};for(const key of ['wholesale','rent-to-own','brrr','fix-and-flip','owner-finance'])hosts['strategy-list-'+key]={innerHTML:'',querySelectorAll(){return []}};
 const lead={id:'1',name:'Example',address:'A',strategyRoutes:['wholesale','brrr']},button={dataset:{strategyRemove:'1'}};let saves=0;
 hosts['strategy-list-wholesale'].querySelectorAll=sel=>sel==='[data-strategy-remove]'?[button]:[];
 const context={sellerLeads:[lead],document:{getElementById:id=>hosts[id]},esc:s=>String(s??''),saveStore:()=>saves++,CRMKEY:'crm',renderSellerCRM:()=>{},alert:()=>{}};
 vm.createContext(context);vm.runInContext(part+';renderStrategyPanels()',context);
 assert.match(hosts['strategy-list-wholesale'].innerHTML,/Example/);assert.match(hosts['strategy-list-brrr'].innerHTML,/Example/);assert.match(hosts['strategy-list-owner-finance'].innerHTML,/No leads routed/);
 button.onclick();assert.equal(lead.strategyRoutes.join(','),'brrr');assert.equal(context.sellerLeads.length,1);assert.equal(saves,1);
});
test('intake and workspace sync use the same owner lock',()=>{const start=server.indexOf('async function handleISpeedWebhook'),end=server.indexOf('const BUYER_PORTAL_KEY',start),handler=server.slice(start,end);assert.match(handler,/"workspace:"\+u\.rows\[0\]\.id/);assert.match(handler,/ofpmplus_seller_crm_v1/);assert.match(handler,/isDuplicateLead\(lead,leads\)/);assert.match(handler,/timingSafeEqual/)});
