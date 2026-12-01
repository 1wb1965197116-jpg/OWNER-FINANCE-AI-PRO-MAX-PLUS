'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const root=path.join(__dirname,'..');
const migration=fs.readFileSync(path.join(root,'database/migrations/001_secure_workspace.sql'),'utf8');
const server=fs.readFileSync(path.join(root,'server.js'),'utf8');

function allowedAuditEventTypes(sql){
  const match=sql.match(/event_type\s+text\s+NOT NULL\s+CHECK\s*\(\s*event_type\s+IN\s*\(([\s\S]*?)\)\s*\)/i);
  assert.ok(match,'audit_events.event_type CHECK constraint must be present');
  return new Set([...match[1].matchAll(/'([a-z_]+)'/g)].map(x=>x[1]));
}

test('buyer activity writes use a database-permitted audit event type',()=>{
  const allowed=allowedAuditEventTypes(migration);
  const start=server.indexOf('async function appendDealActivity(');
  const end=server.indexOf('async function handleBuyerPortal(',start);
  assert.ok(start>=0&&end>start,'appendDealActivity function must exist');
  const fn=server.slice(start,end);
  const insert=fn.match(/INSERT INTO audit_events\s*\(user_id,event_type,record_type,record_id\)\s*VALUES\s*\(\$1,'([a-z_]+)'/i);
  assert.ok(insert,'buyer activity audit insert must use an explicit event type');
  assert.ok(allowed.has(insert[1]),'buyer activity audit event must satisfy migration CHECK constraint');
  assert.equal(insert[1],'record_updated');
});

test('detailed buyer activity remains in encrypted deal activity history',()=>{
  const start=server.indexOf('async function appendDealActivity(');
  const end=server.indexOf('async function handleBuyerPortal(',start);
  const fn=server.slice(start,end);
  assert.match(fn,/deal\.activityHistory\s*=\s*Array\.isArray/);
  assert.match(fn,/deal\.activityHistory\.push\(event\)/);
  assert.match(fn,/event\.type\s*\+\s*":ofpmplus_workspace_v1"/);
});

test('buyer responses and owner reviews remain detailed activity events, not custom SQL enum values',()=>{
  assert.match(server,/type:"buyer_response_received"/);
  assert.match(server,/type:"buyer_response_reviewed"/);
  assert.ok(!/event_type\s*=\s*'buyer_response_(?:received|reviewed)'/.test(server));
});

test('public buyer responses are rate limited before parsing or storing submissions',()=>{
  const start=server.indexOf('if(url==="/api/buyer-portal/respond"&&req.method==="POST"){');
  const end=server.indexOf('if(req.method==="GET"&&url==="/api/buyer-portal/invites")',start);
  assert.ok(start>=0&&end>start,'public buyer response route must exist');
  const route=server.slice(start,end);
  const origin=route.indexOf('if(!originOkay(req))');
  const limit=route.indexOf('if(!rateLimit(req))');
  const parse=route.indexOf('readBody(req,5000)');
  assert.ok(origin>=0&&limit>origin&&parse>limit,'origin validation and rate limit must run before reading buyer response body');
  assert.match(route,/json\(res,429/);
});

test('buyer response requests are counted once by the dedicated response limiter',()=>{
  const start=server.indexOf('async function handleBuyerPortal(');
  const end=server.indexOf('async function handleEsign',start);
  const fn=server.slice(start,end>start?end:undefined);
  assert.match(fn,/if\(url!=="\/api\/buyer-portal\/respond"&&!rateLimit\(req\)\)/);
  const routeStart=fn.indexOf('if(url==="/api/buyer-portal/respond"&&req.method==="POST"){');
  const routeEnd=fn.indexOf('const user=await currentSession',routeStart);
  const route=fn.slice(routeStart,routeEnd);
  assert.match(route,/if\(!rateLimit\(req\)\)/);
});
