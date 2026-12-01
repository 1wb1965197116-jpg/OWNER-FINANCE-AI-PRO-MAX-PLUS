'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {DOCUMENTED_OPT_IN,findEligibleBuyer}=require('../buyer-eligibility');
test('only one server-saved Active buyer with documented opt-in is eligible',()=>{
 const eligible={id:'buyer-1',status:'Active',permission:DOCUMENTED_OPT_IN,name:'Verified buyer'};
 assert.equal(findEligibleBuyer([eligible],'buyer-1'),eligible);
});
test('browser-submitted status cannot substitute for a missing cloud buyer record',()=>{
 assert.equal(findEligibleBuyer([],'buyer-1'),null);
 assert.equal(findEligibleBuyer([{id:'buyer-1',status:'Active',permission:DOCUMENTED_OPT_IN}],'buyer-2'),null);
});
test('inactive, opted-out, unrecorded and duplicate buyer IDs are blocked',()=>{
 for(const buyer of [
  {id:'b',status:'Inactive',permission:DOCUMENTED_OPT_IN},
  {id:'b',status:'Do not contact',permission:DOCUMENTED_OPT_IN},
  {id:'b',status:'Active',permission:'Not recorded'},
  {id:'b',status:'Active',permission:'No'},
  {id:'b',status:'Active',permission:'Opted out'}
 ])assert.equal(findEligibleBuyer([buyer],'b'),null);
 const duplicate={id:'b',status:'Active',permission:DOCUMENTED_OPT_IN};
 assert.equal(findEligibleBuyer([duplicate,{...duplicate}],'b'),null);
});
