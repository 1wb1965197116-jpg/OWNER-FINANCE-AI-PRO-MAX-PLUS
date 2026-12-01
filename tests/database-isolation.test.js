"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const root=path.join(__dirname,"..");
const migration=fs.readFileSync(path.join(root,"database/migrations/001_secure_workspace.sql"),"utf8");
const server=fs.readFileSync(path.join(root,"server.js"),"utf8");

test("all account and workspace tables force row-level security",()=>{
  for(const table of ["app_users","app_sessions","workspace_records","audit_events"]){
    assert.match(migration,new RegExp("ALTER TABLE "+table+" ENABLE ROW LEVEL SECURITY","i"));
    assert.match(migration,new RegExp("ALTER TABLE "+table+" FORCE ROW LEVEL SECURITY","i"));
  }
});

test("workspace and audit policies bind rows to transaction-local authenticated user",()=>{
  for(const policy of ["app_users_self","app_sessions_self","workspace_records_self","audit_events_self"]){
    assert.match(migration,new RegExp("CREATE POLICY "+policy+"[\\s\\S]*?current_setting\\('app\\.user_id', true\\)", "i"));
  }
  assert.match(server,/function setUser\(c,id\)\{await c\.query\("SELECT set_config\('app\.user_id',\$1,true\)"\s*,\s*\[id\]\)/);
  assert.match(server,/function setUser\(c,id\)[\s\S]*?set_config\('app\.auth_mode','off',true\)/);
});

test("application database role is rejected unless it is non-owner and cannot bypass RLS",()=>{
  assert.match(server,/CREATE ROLE "\+roleIdent\+" WITH LOGIN NOSUPERUSER[\s\S]*?NOBYPASSRLS/);
  assert.match(server,/t\.table_count===4&&!t\.rolsuper&&!t\.rolbypassrls&&t\.tables_secured/);
  assert.match(server,/pg_get_userbyid\(t\.relowner\)<>current_user/);
  assert.match(server,/secured\.rows\[0\]\.n!==4/);
});

test("each cloud workspace request authenticates first and sets owner context inside its transaction",()=>{
  const start=server.indexOf("async function handleWorkspace(");
  const end=server.indexOf("async function handleAuth(",start);
  assert.ok(start>=0&&end>start);
  const fn=server.slice(start,end);
  assert.match(fn,/currentSession\(req\)/);
  assert.match(fn,/if\(!user\)return json\(res,401/);
  assert.match(fn,/tx\(async c=>\{await setUser\(c,user\.id\)/);
});

test("buyer invitation and response stores use owner-scoped transactions",()=>{
  const read=server.slice(server.indexOf("async function readBuyerPortalStore"),server.indexOf("async function appendDealActivity"));
  assert.match(read,/await setUser\(c,ownerId\)/);
  assert.match(read,/buyer-portal:\"\+ownerId/);
  assert.match(read,/workspace_records WHERE user_id=\$1 AND record_type='user_setting'/);
  assert.match(read,/INSERT INTO workspace_records\(user_id,record_type,client_record_id/);
  assert.match(read,/\[ownerId,BUYER_PORTAL_KEY/);
});

test("workspace record reads and activity writes include explicit owner predicates",()=>{
  assert.match(server,/SELECT client_record_id,nonce,auth_tag,ciphertext,updated_at FROM workspace_records WHERE user_id=\$1 AND record_type='user_setting'/);
  assert.match(server,/SELECT nonce,auth_tag,ciphertext FROM workspace_records WHERE user_id=\$1 AND record_type='user_setting' AND client_record_id=\$2 LIMIT 1",\[ownerId,BUYER_PORTAL_KEY\]\)/);
  assert.match(server,/SELECT nonce,auth_tag,ciphertext FROM workspace_records WHERE user_id=\$1 AND record_type='user_setting' AND client_record_id=\$2 LIMIT 1",\[ownerId,"ofpmplus_workspace_v1"\]\)/);
  assert.match(server,/UPDATE workspace_records SET nonce=\$1,auth_tag=\$2,ciphertext=\$3,updated_at=now\(\) WHERE user_id=\$4 AND record_type='user_setting' AND client_record_id=\$5/);
  assert.match(server,/SELECT nonce,auth_tag,ciphertext FROM workspace_records WHERE user_id=\$1 AND record_type='user_setting' AND client_record_id=\$2 LIMIT 1",\[u\.rows\[0\]\.id,clientId\]\)/);
});

test("cloud record deletion is explicitly restricted to the authenticated owner",()=>{
  assert.match(server,/DELETE FROM workspace_records WHERE user_id=\$1 AND record_type='user_setting' AND client_record_id=\$2 RETURNING id",\[user\.id,id\]\)/);
});
