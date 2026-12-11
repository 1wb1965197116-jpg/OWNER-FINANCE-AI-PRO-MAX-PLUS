'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {analyze}=require('../find-to-assign');
test('calculates from explicit assumptions',()=>{const a=analyze({arv:90000,repair:40000,factor:70,fee:4500,wholeCosts:0,novCosts:19000,price:23000,down:0,rate:0,years:30,income:500,expenses:200});assert.equal(a.wholesale,18500);assert.equal(a.novation,31000);assert.ok(Math.abs(a.payment-23000/360)<1e-8);assert.ok(Math.abs(a.cashflow-(300-23000/360))<1e-8)});
test('missing inputs stay unknown and impossible down is rejected',()=>{let a=analyze({arv:90000,repair:40000});assert.equal(a.wholesale,null);assert.equal(a.novation,null);assert.equal(a.payment,null);a=analyze({price:100,down:101,rate:0,years:30});assert.equal(a.payment,null)});
