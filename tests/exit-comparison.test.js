'use strict';const test=require('node:test');const assert=require('node:assert/strict');const e=require('../exit-comparison');
test('six exits always shown and missing estimates stay unknown',()=>{const a=e.analyze({});assert.equal(a.rows.length,6);assert.ok(a.rows.every(x=>x.profit===null&&x.days===null));assert.deepEqual(a.quickCash,[]);assert.equal(a.unknownTiming,true)});
test('quickest entered timing handles ties, zeros, negatives and missing values',()=>{const a=e.analyze({wholesale:{profit:'0',days:'3'},cash_buyer:{days:'3'},hold:{days:'-1'}});assert.equal(a.rows[0].profit,0);assert.deepEqual(a.quickCash,['wholesale','cash_buyer']);assert.equal(a.rows[2].days,null);assert.equal(a.unknownTiming,true)});
test('auto candidates favor quickest positive cash over larger slower profit',()=>{const rows={wholesale:{profit:'25000',days:'10'},flip:{profit:'100000',days:'90'},hold:{profit:'-1',days:'1'},brrr:{profit:'',days:'1'}};assert.deepEqual(e.autoCandidates(rows).map(x=>x.id),['wholesale']);assert.equal(e.acceptAuto(rows,'flip'),null);assert.equal(e.acceptAuto(rows,'wholesale').profit,25000)});
test('auto will not select when profit or timing is unknown',()=>{assert.deepEqual(e.autoCandidates({flip:{profit:'30000'},wholesale:{days:'2'}}),[])});

test('hold and rent-to-own scenarios use entered rent before a RentCast estimate',()=>{
 const rows=e.derive({asking:200000,repairs:0,closing:0,down:40000,rate:6,expenses:500,rent:2500,rentcast:{rent:{rent:1800}},rentToOwnSale:300000,rentToOwnMonths:12});
 const hold=rows.find(x=>x.id==='hold');
 const rto=rows.find(x=>x.id==='rent_to_own');
 assert.equal(hold.profit,1200);
 assert.match(hold.basis,/Entered monthly rent/);
 assert.equal(rto.profit,300000-200000+(2500-500-800)*12);
});
