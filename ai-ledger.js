'use strict';
const {randomUUID}=require('node:crypto');
function parseUsd(value){
  if(typeof value!=='string'||!/^\d+(\.\d{1,6})?$/.test(value)) throw Error('AI budget must be a positive USD amount with at most six decimal places');
  const [whole,fraction='']=value.split('.');
  const units=BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));
  if(units<=0n||units>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Invalid AI budget');
  return Number(units);
}
function createLedger({pool,env=process.env}){
  if(!pool)throw Error('AI budget database unavailable');
  return {
    async reserve({role,lane,maxMicrodollars}){
      const daily=parseUsd(env.AI_DAILY_BUDGET_USD),perRole=parseUsd(env.AI_PER_ROLE_DAILY_BUDGET_USD);
      if(!Number.isSafeInteger(maxMicrodollars)||maxMicrodollars<=0)throw Error('Invalid reservation amount');
      const id=randomUUID();
      await pool.query('SELECT ai_budget_reserve($1,$2,$3,$4,$5,$6)',[id,role,lane,maxMicrodollars,daily,perRole]);
      return {id};
    },
    async settle({id,generationId,actualMicrodollars}){
      await pool.query('SELECT ai_budget_settle($1,$2,$3)',[id,generationId,actualMicrodollars]);
    }
  };
}
module.exports={parseUsd,createLedger};
