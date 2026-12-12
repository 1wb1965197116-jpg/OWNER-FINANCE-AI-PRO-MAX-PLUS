"use strict";
async function speech(text,key,fetcher=fetch){
 if(typeof text!=="string"||!text.trim()||text.length>1200)return {status:400,error:"Invalid speech chunk."};
 if(!key)return {status:503,error:"ElevenLabs voice is not configured."};
 try{const response=await fetcher("https://api.elevenlabs.io/v1/text-to-speech/JBFqnCBsd6RMkjVDRZzb?output_format=mp3_22050_32",{method:"POST",headers:{"content-type":"application/json","xi-api-key":key},body:JSON.stringify({text,model_id:"eleven_flash_v2_5"}),signal:AbortSignal.timeout(20000)});
 if(!response.ok||!String(response.headers.get("content-type")||"").startsWith("audio/"))return {status:502,error:"Voice unavailable."};
 const audio=Buffer.from(await response.arrayBuffer());if(!audio.length)return {status:502,error:"Voice unavailable."};return {status:200,audio};
 }catch{return {status:502,error:"Voice unavailable."}}
}
module.exports={speech};
