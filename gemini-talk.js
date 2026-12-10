'use strict';
const MODEL='gemini-3.5-flash-lite';
async function answerTalk(prompt, key, request=fetch) {
 if (!key) return {status:503,error:'Talk mode is not connected. Add GEMINI_API_KEY from an unbilled free-tier Google AI Studio project.'};
 const response=await request('https://generativelanguage.googleapis.com/v1beta/models/'+MODEL+':generateContent',{
  method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
  body:JSON.stringify({systemInstruction:{parts:[{text:'You are a real estate deal analysis assistant. Respond concisely. Use only facts supplied, identify missing facts, never invent valuations or legal conclusions, and do not execute transactions or contact anyone.'}]},contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:600}}),signal:AbortSignal.timeout(45000)
 });
 if(!response.ok) return {status:response.status===429?429:502,error:response.status===429?'Gemini quota reached. Check the free-tier limits in Google AI Studio.':'Gemini could not answer. Check the free-tier key and try again.'};
 const data=await response.json();
 const text=(data.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim();
 return text?{status:200,answer:text}:{status:502,error:'Gemini did not return an answer.'};
}
module.exports={answerTalk,MODEL};
