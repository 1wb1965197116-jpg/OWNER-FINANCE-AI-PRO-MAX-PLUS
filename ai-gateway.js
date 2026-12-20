'use strict';
// A transport-independent orchestration core. Adapters must enforce a bounded,
// verified price before reserving and issue only one bounded provider request.
// This module is NOT wired into production until all adapters and call sites are
// ready and tested against real PostgreSQL.
function roleName(role) {
  if (typeof role !== 'string' || !/^[a-z0-9_-]{1,80}$/.test(role)) throw Error('Invalid helper role');
  return role;
}
function createGateway({ ledger, providers, preferences }) {
  if (!ledger || !providers || !preferences) throw Error('Gateway dependencies required');
  async function runLane(lane, request) {
    let reservation;
    try {
      const adapter=providers[lane];
      if (!adapter) throw Error('Lane unavailable');
      const quote=await adapter.quote(request);
      if (!Number.isSafeInteger(quote?.maxMicrodollars) || quote.maxMicrodollars<=0) throw Error('Uncertain pricing');
      // reserve must commit before issuing a billable request.
      reservation=await ledger.reserve({role:request.role,lane,maxMicrodollars:quote.maxMicrodollars});
      if (!reservation || typeof reservation.id !== 'string') throw Error('Reservation was not confirmed');
      const response=await adapter.request(request,quote);
      if (!response || typeof response.answer!=='string' || !response.answer.trim() ||
          typeof response.model!=='string' || !response.model.trim() ||
          typeof response.generationId!=='string' || !response.generationId.trim() ||
          !Number.isSafeInteger(response.actualMicrodollars) || response.actualMicrodollars<0 ||
          response.actualMicrodollars>quote.maxMicrodollars) throw Error('Uncertain provider usage or result');
      await ledger.settle({id:reservation.id,generationId:response.generationId,actualMicrodollars:response.actualMicrodollars});
      return {lane,model:response.model,answer:response.answer};
    } catch (error) {
      // No automatic release: a timeout or lost response may still be billable.
      return {lane,error:String(error?.message||'Lane failed'),reservationId:reservation?.id||undefined};
    }
  }
  return {
    async analyze({role,prompt,system,existingLane='openai',compare=false,maxOutputTokens=1800}) {
      roleName(role);
      if (!['openai','gemini'].includes(existingLane)) throw Error('Invalid existing lane');
      if (typeof prompt!=='string' || !prompt.trim() || typeof system!=='string') throw Error('Invalid prompt');
      const preferred=await preferences.get(role);
      if (preferred && !['openrouter',existingLane].includes(preferred)) throw Error('Invalid saved preference');
      const selected=preferred||existingLane;
      const lanes=compare ? [existingLane,'openrouter'] : [selected];
      const results=await Promise.all(lanes.map(lane=>runLane(lane,{role,prompt,system,maxOutputTokens})));
      const selectedResult=results.find(x=>x.lane===selected&&x.answer)||results.find(x=>x.answer);
      return {answer:selectedResult?.answer||'',lane:selectedResult?.lane||null,model:selectedResult?.model||null,results};
    },
    async choose(role,lane,existingLane='openai') {
      roleName(role);
      if (!['openai','gemini'].includes(existingLane)||![existingLane,'openrouter'].includes(lane)) throw Error('Invalid lane');
      await preferences.set(role,lane);
      return {role,lane};
    }
  };
}
module.exports={createGateway,roleName};
