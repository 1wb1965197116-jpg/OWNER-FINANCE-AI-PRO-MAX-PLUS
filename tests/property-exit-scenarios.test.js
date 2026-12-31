'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('../all-exits');
require('../exit-strategy-extensions');
require('../property-exit-scenarios');
test('each incoming property receives its own exit scenario set',()=>{
 const a=OwnerFinancePropertyExitScenarios.analyze({address:'1 Main St',price:100000});
 const b=OwnerFinancePropertyExitScenarios.analyze({address:'2 Main St',price:250000});
 assert.equal(a.rows.length,29);
 assert.equal(b.rows.length,29);
 assert.equal(a.deal.asking,100000);
 assert.equal(b.deal.asking,250000);
 assert.notEqual(a.deal.address,b.deal.address);
});
test('unknown property inputs remain unknown instead of being invented',()=>{
 const x=OwnerFinancePropertyExitScenarios.analyze({address:'3 Main St',price:150000});
 const wholesale=x.rows.find(r=>r.label==='Wholesale');
 assert.equal(wholesale.value,null);
 assert.ok(wholesale.missing.length>0);
});
test('property scenario UI shows every strategy and unknown count',()=>{
 const html=OwnerFinancePropertyExitScenarios.render({address:'4 Main St',price:175000});
 assert.match(html,/Compare exit scenarios for this property/);
 assert.match(html,/Wholesale/);
 assert.match(html,/Build-to-Sell/);
 assert.match(html,/Unknown/);
});
