'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const engine=require('../acquisition-opportunity-engine');
test('command center excludes duplicate and missing IDs from work planning',()=>{
 const board=engine.buildCommandCenter([{id:'same',address:'A'},{id:'same',address:'B'},{address:'C'},{id:'unique',address:'D'}]);
 assert.equal(board.excludedAmbiguous,3);assert.equal(board.total,1);assert.equal(board.items[0].deal.address,'D');
});
test('command center handles empty and entirely ambiguous inputs',()=>{
 assert.equal(engine.buildCommandCenter([]).excludedAmbiguous,0);
 const board=engine.buildCommandCenter([{id:'x'},{id:'x'}]);
 assert.equal(board.total,0);assert.equal(board.excludedAmbiguous,2);
});
