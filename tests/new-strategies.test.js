'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8');
test('all three sections have menu buttons, CRM routing and working tool links',()=>{
 for(const key of ['creative-subject-to','buy-and-hold','vacant-land']){assert.ok(html.includes('data-view="strategy-'+key+'"'));assert.ok(html.includes('id="view-strategy-'+key+'"'));assert.ok(html.includes('id="strategy-list-'+key+'"'));assert.ok(app.includes('["'+key+'",'))}
 const section=html.slice(html.indexOf('id="view-strategy-buy-and-hold"'),html.indexOf('id="view-strategy-vacant-land"'));
 for(const key of ['deals','portfolio','leadlists'])assert.ok(section.includes('data-go="'+key+'"'));
});
test('AI review sends selected facts to existing endpoint and displays response',async()=>{
 const src=app.slice(app.indexOf('async function reviewStrategyLead'),app.indexOf('function dateLabel',app.indexOf('async function reviewStrategyLead')));
 let request;const box={textContent:''},button={disabled:false},lead={id:'1',address:'Test',finance:'Unknown',phone:'do-not-send'};
 const ctx={sellerLeads:[lead],deals:[],document:{getElementById:()=>box},fetch:async(url,opts)=>{request={url,body:JSON.parse(opts.body)};return {ok:true,json:async()=>({answer:'Review carefully'})}}};vm.createContext(ctx);vm.runInContext(src,ctx);
 await ctx.reviewStrategyLead('1','creative',button);assert.equal(request.url,'/api/ai/analyze');assert.match(request.body.prompt,/subject-to/);assert.match(request.body.prompt,/Unknown/);assert.doesNotMatch(request.body.prompt,/do-not-send/);assert.equal(box.textContent,'Review carefully');assert.equal(button.disabled,false);
 await ctx.reviewStrategyLead('1','land',button);assert.match(request.body.prompt,/wetlands/);
 ctx.sellerLeads.push(lead);request=null;await ctx.reviewStrategyLead('1','land',button);assert.equal(request,null);assert.match(box.textContent,/duplicated/);
});
