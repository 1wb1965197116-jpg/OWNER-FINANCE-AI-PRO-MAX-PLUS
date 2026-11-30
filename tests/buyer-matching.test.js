'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {matchBuyer}=require('../buyer-matching');
const buyer={states:'NJ',minBudget:'100000',maxBudget:'400000',propertyTypes:'Two-family',rehabTolerance:'Moderate rehab',financeType:'Cash',closingDays:'14'};
const deal={address:'1 Main St, Jackson, NJ 08527',asking:'200000',propertyType:'Two-family',condition:'Light rehab',acceptedFinance:'Cash',closingDays:'30'};
test('complete criteria match',()=>assert.equal(matchBuyer(buyer,deal).complete,true));
test('two family buyer excluded for three family',()=>assert.equal(matchBuyer(buyer,{...deal,propertyType:'Three-family'}).eligible,false));
for(const [field,value] of [['address','1 Main St, Boston, MA 02101'],['asking','500000'],['condition','Heavy rehab'],['acceptedFinance','Hard money'],['closingDays','7']])test('exclude conflict '+field,()=>assert.equal(matchBuyer(buyer,{...deal,[field]:value}).eligible,false));
test('missing details are unconfirmed, not a match',()=>{const m=matchBuyer(buyer,{...deal,propertyType:''});assert.equal(m.eligible,true);assert.equal(m.complete,false);assert.ok(m.unknown.length)});
test('multifamily includes two three and four',()=>{for(const type of ['Two-family','Three-family','Four-family'])assert.equal(matchBuyer({...buyer,propertyTypes:'Multifamily'},{...deal,propertyType:type}).eligible,true)});
