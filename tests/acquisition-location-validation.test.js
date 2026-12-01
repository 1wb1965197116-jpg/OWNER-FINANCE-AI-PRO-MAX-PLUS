'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const server=fs.readFileSync(path.join(__dirname,'..','server.js'),'utf8');

test('live listing search does not prefill an unsupported nationwide location',()=>{
  assert.match(html,/id="acqLocation" value="" placeholder="Example: NJ, 08050, or Jackson, NJ"/);
  assert.match(html,/live listings for one ZIP code, state, or City, ST at a time/i);
  assert.match(server,/Enter a ZIP code, state abbreviation or City, ST/);
});
