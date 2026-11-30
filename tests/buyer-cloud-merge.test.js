'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {mergeBuyers,saveMerged,BUYER_KEY}=require('../buyer-cloud-merge');
const a={id:'a',name:'A',phone:'111'},b={id:'b',phone:'222'};
test('preserves old buyer, appends new, and repeats idempotently',()=>{assert.deepEqual(mergeBuyers([a],[a,b]),[a,b]);assert.deepEqual(mergeBuyers([a,b],[b]),[a,b])});
test('rejects conflicts, duplicate contacts and malformed collections',()=>{assert.throws(()=>mergeBuyers([a],[{...a,name:'Changed'}]));assert.throws(()=>mergeBuyers([a],[{id:'z',phone:'111'}]));assert.throws(()=>mergeBuyers({},[b]));assert.throws(()=>mergeBuyers([a,a],[b]))});
test('real database serializes simultaneous merges, preserves data and user isolation',{skip:!process.env.FLOW_TEST_PG},async()=>{
 const {Pool}=require('pg');const pool=new Pool({connectionString:process.env.FLOW_TEST_PG});
 const ids=['10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002'];
 const enc=value=>({nonce:Buffer.alloc(12),authTag:Buffer.alloc(16),ciphertext:Buffer.from(JSON.stringify(value))});const dec=row=>JSON.parse(row.ciphertext.toString());
 const save=async(id,values)=>{const c=await pool.connect();try{await c.query('BEGIN');await c.query('SET LOCAL ROLE flow_buyer_test');await c.query("SELECT set_config('app.user_id',$1,true)",[id]);const result=await saveMerged(c,id,values,enc,dec);await c.query('COMMIT');return result}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}};
 try{await Promise.all([save(ids[0],[a]),save(ids[0],[b])]);const c=await pool.connect();await c.query('BEGIN');await c.query('SET LOCAL ROLE flow_buyer_test');await c.query("SELECT set_config('app.user_id',$1,true)",[ids[0]]);let q=await c.query('SELECT ciphertext FROM workspace_records WHERE client_record_id=$1',[BUYER_KEY]);assert.deepEqual(new Set(dec(q.rows[0]).map(x=>x.id)),new Set(['a','b']));await c.query('COMMIT');c.release();await assert.rejects(save(ids[0],[{...a,name:'Changed'}]));await save(ids[1],[{id:'c'}]);const d=await pool.connect();await d.query('BEGIN');await d.query('SET LOCAL ROLE flow_buyer_test');await d.query("SELECT set_config('app.user_id',$1,true)",[ids[0]]);q=await d.query('SELECT user_id FROM workspace_records');assert.equal(q.rowCount,1);assert.equal(q.rows[0].user_id,ids[0]);await d.query('ROLLBACK');d.release()}finally{await pool.end()}
});
