'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');

test('live listing import carries provider identity and retrieval provenance into saved deal',()=>{
  assert.match(app,/data-listing=.*provider:"RentCast"/);
  assert.match(app,/listingId:p\.id\|\|p\.listingId/);
  assert.match(app,/mlsNumber:p\.mlsNumber/);
  assert.match(app,/retrievedAt:data\.retrievedAt/);
  assert.match(app,/d\.listingSource=d\.listingSourceData\?JSON\.parse/);
  assert.match(app,/d\.intakeSource=d\.listingSource\?"RentCast live listing"/);
  assert.match(html,/name="listingSourceData"/);
});

test('re-importing a saved RentCast listing opens the existing deal instead of duplicating it',()=>{
  assert.match(app,/function findDuplicateListing\(source\)/);
  assert.match(app,/if\(listingId&&oldId&&listingId===oldId\)return true/);
  assert.match(app,/if\(mls&&oldMls&&mls===oldMls\)return true/);
  assert.match(app,/normalizeListingAddress\(d\.address\)===address&&Boolean\(d\.listingSource\)/);
  assert.match(app,/This listing is already saved as a deal/);
});

test('saved listing provenance is visible in the deal analysis',()=>{
  assert.match(app,/Original live listing source/);
  assert.match(app,/Status when retrieved/);
  assert.match(app,/Listing data is a snapshot and may change/);
});
