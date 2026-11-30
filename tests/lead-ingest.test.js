"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {normalizeIncomingLead,isDuplicateLead,leadIdentifiers}=require("../lead-ingest");
test("normalizes common nested iSpeedToLead payload fields",()=>{const lead=normalizeIncomingLead({lead:{seller_name:"Jane Seller",property_address:"10 Main St",phone_number:"(732) 555-0100",email_address:"JANE@example.com",motivation:"Inherited property"}});assert.equal(lead.name,"Jane Seller");assert.equal(lead.address,"10 Main St");assert.equal(lead.phone,"(732) 555-0100");assert.equal(lead.email,"JANE@example.com");assert.equal(lead.source,"iSpeedToLead via Zapier")});
test("detects duplicate when any identifier matches",()=>{const incoming={address:"22 Oak Road",phone:"732-555-0100",email:"new@example.com"},existing=[{address:"different property",phone:"(732) 555-0100",email:"old@example.com"}];assert.equal(isDuplicateLead(incoming,existing),true)});
test("normalizes phone country code and email case",()=>{assert.deepEqual(leadIdentifiers({phone:"+1 (732) 555-0100",email:"TEST@EXAMPLE.COM"}),["7325550100","test@example.com"])});
test("does not treat unrelated leads as duplicates",()=>{assert.equal(isDuplicateLead({address:"1 A St",phone:"1111111111",email:"a@x.com"},[{address:"2 B St",phone:"2222222222",email:"b@x.com"}]),false)});
