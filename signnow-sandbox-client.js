'use strict';
// Experimental sandbox client; not wired to the application. Do not use for real documents.
module.exports = function makeSandboxClient({token, fetchImpl = fetch}) {
 if (!token) throw Error('SIGNNOW_SANDBOX_ACCESS_TOKEN is required');
 async function call(path, options = {}) {
  let r;
  try {r = await fetchImpl('https://api-eval.signnow.com' + path, {...options,headers:{...options.headers,Authorization:'Bearer '+token}})}
  catch {throw Error('SignNow sandbox request failed; check provider before retrying')}
  if (!r.ok) throw Error(`SignNow sandbox request failed (HTTP ${r.status}); check provider before retrying`);
  return r;
 }
 return {
  async upload(pdf,filename='fixture.pdf') {
   if (!Buffer.isBuffer(pdf)||pdf.subarray(0,5).toString()!=='%PDF-') throw Error('Invalid PDF');
   const form=new FormData();form.append('file',new Blob([pdf],{type:'application/pdf'}),filename);
   const response=await (await call('/document',{method:'POST',body:form})).json();
   if (!/^[A-Za-z0-9-]+$/.test(response.id||'')) throw Error('Missing document ID');
   return response.id;
  },
  async addFields(id,signers) {
   if (!/^[A-Za-z0-9-]+$/.test(id)) throw Error('Invalid ID');
   if (!Array.isArray(signers)||signers.length!==2) throw Error('Two signers required');
   const fields=signers.map((s,i)=>({type:'signature',required:true,role:`Signer ${i+1}`,page_number:s.page-1,x:Math.round(s.x*4/3),y:Math.round(s.y*4/3),width:Math.round(s.width*4/3),height:Math.round(s.height*4/3)}));
   await call('/document/'+id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields})});
   return fields;
  }
 };
};
