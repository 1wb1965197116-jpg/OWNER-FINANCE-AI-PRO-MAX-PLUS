'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {matchBuyer}=require('../buyer-matching');
const buyer={states:'NJ',minBudget:'100000',maxBudget:'400000',propertyTypes:'Two-family',rehabTolerance:'Moderate rehab',financeType:'Cash',closingDays:'14'};
const deal={address:'1 Main St, Jackson, NJ 08527',asking:'200000',propertyType:'Two-family',condition:'Light rehab',acceptedFinance:'Cash',closingDays:'30'};
test('complete criteria match',()=>assert.equal(matchBuyer(buyer,deal).complete,true));
test('two family buyer can receive three family',()=>assert.equal(matchBuyer(buyer,{...deal,propertyType:'Three-family'}).complete,true));
test('two family buyer excluded for four and larger',()=>{for(const type of ['Four-family','Five-family','Six-family or larger','Multifamily'])assert.equal(matchBuyer(buyer,{...deal,propertyType:type}).eligible,false)});
test('one tier above and smaller allowed, two tiers above excluded',()=>{for(const [type,allowed] of [['Single-family',true],['Two-family',true],['Three-family',true],['Four-family',false],['Five-family',false]])assert.equal(matchBuyer(buyer,{...deal,propertyType:type}).eligible,allowed)});
test('four family buyer can receive five family but not six or larger',()=>{const b={...buyer,propertyTypes:'Four-family'};assert.equal(matchBuyer(b,{...deal,propertyType:'Five-family'}).complete,true);assert.equal(matchBuyer(b,{...deal,propertyType:'Six-family or larger'}).eligible,false)});
for(const [field,value] of [['address','1 Main St, Boston, MA 02101'],['asking','500000'],['condition','Heavy rehab'],['acceptedFinance','Hard money'],['closingDays','7']])test('exclude conflict '+field,()=>assert.equal(matchBuyer(buyer,{...deal,[field]:value}).eligible,false));
test('missing details are unconfirmed, not a match',()=>{const m=matchBuyer(buyer,{...deal,propertyType:''});assert.equal(m.eligible,true);assert.equal(m.complete,false);assert.ok(m.unknown.length)});
test('multifamily includes two three and four',()=>{for(const type of ['Two-family','Three-family','Four-family'])assert.equal(matchBuyer({...buyer,propertyTypes:'Multifamily'},{...deal,propertyType:type}).eligible,true)});

test('as-is buyer is not excluded by any known condition',()=>{for(const condition of ['Move-in ready','Light rehab','Moderate rehab','Heavy rehab'])assert.equal(matchBuyer({...buyer,rehabTolerance:'As-is, any condition'},{...deal,condition}).eligible,true)});
test('unknown buyer property type remains unknown not all',()=>{const m=matchBuyer({...buyer,propertyTypes:''},deal);assert.equal(m.eligible,true);assert.equal(m.complete,false);assert.ok(m.unknown.includes('Property type not fully recorded'))});
test('as-is with unknown deal condition does not exclude and is unconfirmed',()=>{const m=matchBuyer({...buyer,rehabTolerance:'As-is, any condition'},{...deal,condition:''});assert.equal(m.eligible,true);assert.ok(m.unknown.includes('Rehab tolerance not fully recorded'))});
