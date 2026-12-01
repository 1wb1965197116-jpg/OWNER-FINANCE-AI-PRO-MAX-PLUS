'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');

test('nationwide acquisition search includes government and bank-owned property channels',()=>{
  for(const label of ['HUD-owned homes','Fannie Mae HomePath','Freddie Mac HomeSteps'])assert.ok(app.includes(label),label);
});

test('nationwide acquisition search includes auction, county sale, probate and expired-listing research',()=>{
  for(const label of ['Auction.com inventory','Xome auction listings','Hubzu auction listings','County sheriff sales','County tax sales and liens','Probate and inherited property','Expired and withdrawn listings'])assert.ok(app.includes(label),label);
});

test('acquisition research links clearly warn that leads are not verified and require due diligence',()=>{
  assert.match(app,/not verified leads or direct feeds/);
  assert.match(app,/redemption rights/);
  assert.match(app,/seller authority/);
});
