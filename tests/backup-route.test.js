"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"..","server.js"),"utf8");
const start=source.indexOf("async function handleWorkspace(req,res,url)");
const end=source.indexOf("async function handleAuth(",start);
assert.ok(start>=0&&end>start);

test("restore route validates the id and restores within an owner-scoped transaction",async()=>{
 const queries=[];
 const client={query:async(sql,args)=>{queries.push({sql,args});if(sql.startsWith("SELECT nonce,auth_tag,ciphertext"))return {rowCount:1,rows:[{}]};if(sql.startsWith("SELECT record_type,client_record_id"))return {rowCount:0,rows:[]};return {rowCount:1,rows:[]}}};
 const sandbox={readDeletionRegistry:async()=>({deals:[],sellers:[]}),DELETION_KEY:"server:deal-deletions:v1",pool:{},dbReady:true,workspaceKey:()=>Buffer.alloc(32),currentSession:async()=>({id:"test-owner"}),originOkay:()=>true,rateLimit:()=>true,readBody:async req=>req.body,json:(_res,status,body)=>({status,body}),tx:async fn=>fn(client),setUser:async(_c,id)=>queries.push({owner:id}),crypto:{randomUUID:()=>"00000000-0000-4000-8000-000000000001"},encryptWorkspace:()=>({nonce:Buffer.alloc(12),authTag:Buffer.alloc(16),ciphertext:Buffer.from("x")}),decryptWorkspace:()=>({version:1,records:[{record_type:"deal",client_record_id:"test-deal",nonce:Buffer.alloc(12),auth_tag:Buffer.alloc(16),ciphertext:Buffer.from("x"),safe_metadata:{}}]}),Buffer,console};
 const handle=vm.runInNewContext("("+source.slice(start,end)+")",sandbox);
 const invalid=await handle({method:"POST",body:{backupId:"bad"}},null,"/api/workspace/backups/restore");
 assert.equal(invalid.status,400);assert.match(invalid.body.error,/valid backup/);assert.equal(queries.length,0);
 const result=await handle({method:"POST",body:{backupId:"00000000-0000-4000-8000-000000000002"}},null,"/api/workspace/backups/restore");
 assert.equal(result.status,200);assert.equal(result.body.restored,1);
 assert.equal(queries[0].owner,"test-owner");
 assert.ok(queries.some(q=>q.sql?.includes("backup_restored")));
 assert.ok(queries.some(q=>q.sql?.includes("ON CONFLICT(user_id,record_type,client_record_id)")));
 assert.equal((await handle({method:"GET"},null,"/api/workspace/backups/restore")).status,405);
});

test('restore fails closed when durable deletion registry has entries',async()=>{
 const queries=[];
 const client={query:async(sql,args)=>{queries.push({sql,args});return {rowCount:0,rows:[]}}};
 const sandbox={readDeletionRegistry:async()=>({deals:['deleted'],sellers:[]}),DELETION_KEY:'server:deal-deletions:v1',pool:{},dbReady:true,workspaceKey:()=>Buffer.alloc(32),currentSession:async()=>({id:'test-owner'}),originOkay:()=>true,rateLimit:()=>true,readBody:async req=>req.body,json:(_res,status,body)=>({status,body}),tx:async fn=>fn(client),setUser:async()=>{},crypto:{},Buffer,console};
 const handle=vm.runInNewContext('('+source.slice(start,end)+')',sandbox);
 const result=await handle({method:'POST',body:{backupId:'00000000-0000-4000-8000-000000000002'}},null,'/api/workspace/backups/restore');
 assert.equal(result.status,400);
 assert.equal(queries.some(q=>q.sql?.includes('INSERT INTO workspace_records')),false);
 assert.ok(queries.some(q=>q.args?.[0]==='workspace:test-owner'));
});
