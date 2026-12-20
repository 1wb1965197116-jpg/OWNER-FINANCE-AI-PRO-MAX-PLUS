'use strict';
const {createGateway}=require('./ai-gateway');
const {createLedger}=require('./ai-ledger');
const {createAdapters}=require('./ai-provider-adapters');
function createRuntime({pool,preferences,env=process.env,transport=fetch,pricing={}}){return createGateway({ledger:createLedger({pool,env}),providers:createAdapters({env,transport,pricing}),preferences})}
async function legacyCall(gateway,role,body){
 if(!body||body.tools||body.tool_choice||body.include||typeof body.input!=='string')return {ok:false,json:async()=>({error:{message:'Request format cannot be priced safely and is disabled.'}})};
 const out=await gateway.analyze({role,prompt:body.input,system:body.instructions||'',maxOutputTokens:body.max_output_tokens||1800});
 if(!out.answer)return {ok:false,json:async()=>({error:{message:out.results.map(x=>x.error).join('; ')||'AI unavailable'}})};
 return {ok:true,json:async()=>({model:out.model,output:[{type:'message',content:[{type:'output_text',text:out.answer}]}]})};
}
module.exports={createRuntime,legacyCall};
