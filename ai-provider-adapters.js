'use strict';
// Experimental text-only adapters. Not integrated into application paths.
// Caller supplies a freshly verified model-specific pricing ceiling and maximum
// input context. Prices are integer microdollars per million tokens.
function positiveInteger(n) { return Number.isSafeInteger(n) && n > 0; }
function priceCost(tokens, rate) {
  if (!Number.isSafeInteger(tokens) || tokens < 0 || !positiveInteger(rate)) throw Error('Uncertain token pricing or usage');
  const value=(BigInt(tokens)*BigInt(rate)+999999n)/1000000n;
  if (value>BigInt(Number.MAX_SAFE_INTEGER)) throw Error('Cost is too large');
  return Number(value);
}
function createAdapters({env=process.env,transport=fetch,pricing,now=()=>Date.now()}={}) {
  function quoteFor(lane, model, req) {
    const p=pricing?.[lane]?.[model];
    if(!p || !positiveInteger(p.input) || !positiveInteger(p.output) || !positiveInteger(p.contextTokens) ||
       !Number.isFinite(p.verifiedUntil) || p.verifiedUntil<=now() || !positiveInteger(req.maxOutputTokens) ||
       req.maxOutputTokens>p.contextTokens) throw Error('Unknown or expired pricing or context');
    if(typeof req.prompt!=='string'||typeof req.system!=='string'||req.tools||req.images) throw Error('Unsupported request format');
    const maxMicrodollars=priceCost(p.contextTokens,p.input)+priceCost(req.maxOutputTokens,p.output);
    if(!positiveInteger(maxMicrodollars)) throw Error('Unknown maximum charge');
    return {model, pricing:{...p},maxMicrodollars};
  }
  async function call(url,body,headers){
    const r=await transport(url,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)});
    if(!r.ok) throw Error('Provider request failed; usage unknown');
    return r.json();
  }
  function usageCost(usage,p,maxOutputTokens){
    if (!usage || !Number.isSafeInteger(usage.input) || usage.input<0 || usage.input>p.contextTokens ||
        !Number.isSafeInteger(usage.output) || usage.output<0 || usage.output>maxOutputTokens) throw Error('Uncertain provider usage');
    return priceCost(usage.input,p.input)+priceCost(usage.output,p.output);
  }
  const adapters={
    openai:{
      async quote(r){if(!env.OPENAI_API_KEY)throw Error('OpenAI key unavailable');return quoteFor('openai',env.OPENAI_MODEL||'gpt-4.1-mini',r)},
      async request(r,q){const d=await call('https://api.openai.com/v1/responses',{model:q.model,instructions:r.system,input:r.prompt,max_output_tokens:r.maxOutputTokens},{Authorization:'Bearer '+env.OPENAI_API_KEY});
        if(d.model!==q.model)throw Error('Unpriced actual model');
        return {answer:(d.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('\n').trim(),model:d.model,generationId:d.id,actualMicrodollars:usageCost({input:d.usage?.input_tokens,output:d.usage?.output_tokens},q.pricing,r.maxOutputTokens)};}
    },
    gemini:{
      async quote(r){if(!env.GEMINI_API_KEY)throw Error('Gemini key unavailable');return quoteFor('gemini',env.GEMINI_MODEL||'gemini-3.5-flash-lite',r)},
      async request(r,q){const d=await call('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(q.model)+':generateContent',{systemInstruction:{parts:[{text:r.system}]},contents:[{role:'user',parts:[{text:r.prompt}]}],generationConfig:{maxOutputTokens:r.maxOutputTokens}},{'x-goog-api-key':env.GEMINI_API_KEY});
        if(d.modelVersion!==q.model)throw Error('Unpriced actual model');
        return {answer:(d.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim(),model:d.modelVersion,generationId:d.responseId,actualMicrodollars:usageCost({input:d.usageMetadata?.promptTokenCount,output:d.usageMetadata?.candidatesTokenCount},q.pricing,r.maxOutputTokens)};}
    },
    openrouter:{
      async quote(r){if(!env.OPENROUTER_API_KEY)throw Error('OpenRouter key unavailable');return quoteFor('openrouter',env.OPENROUTER_HELPER_MODEL||'google/gemini-2.5-flash-lite',r)},
      async request(r,q){const d=await call('https://openrouter.ai/api/v1/chat/completions',{model:q.model,messages:[{role:'system',content:r.system},{role:'user',content:r.prompt}],max_tokens:r.maxOutputTokens,provider:{max_price:{prompt:q.pricing.input/1000000,completion:q.pricing.output/1000000,request:0}},usage:{include:true}},{Authorization:'Bearer '+env.OPENROUTER_API_KEY});
        if(typeof d.model!=='string'||!d.model)throw Error('Actual model missing');
        const cost=usageCost({input:d.usage?.prompt_tokens,output:d.usage?.completion_tokens},q.pricing,r.maxOutputTokens);
        // The ceiling-based charge is intentionally conservative until exact
        // generation accounting and all provider fee categories are verified.
        return {answer:String(d.choices?.[0]?.message?.content||'').trim(),model:d.model,generationId:d.id,actualMicrodollars:cost};}
    }
  };
  return adapters;
}
module.exports={createAdapters,priceCost};
