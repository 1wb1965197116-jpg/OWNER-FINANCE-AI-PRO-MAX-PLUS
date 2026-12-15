'use strict';
const MAX_BYTES=1024*1024;
async function limitedJSON(response){
 const length=Number(response.headers.get('content-length'));if(length>MAX_BYTES)throw Error('Response too large');
 if(!response.body)throw Error('Missing response body');const reader=response.body.getReader();let size=0,chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES)throw Error('Response too large');chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(chunks.map(x=>Buffer.from(x))).toString('utf8'));
}
module.exports={limitedJSON,MAX_BYTES};
