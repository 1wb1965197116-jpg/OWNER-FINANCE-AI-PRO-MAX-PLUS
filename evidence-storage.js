"use strict";

const MAX_FILE_BYTES=300*1024;
const MAX_SELLER_FILES=4;
const MAX_SELLER_BYTES=1200*1024;
const ALLOWED_TYPES=new Set(["application/pdf","image/png","image/jpeg","text/plain"]);

function cleanEvidenceName(value){
 return String(value||"evidence").replace(/[\/\\\x00-\x1f\x7f]/g,"").trim().slice(0,140)||"evidence";
}
function decodeEvidenceDataUrl(value,declaredType){
 const match=String(value||"").match(/^data:(application\/pdf|image\/png|image\/jpeg|text\/plain);base64,([A-Za-z0-9+/]+={0,2})$/);
 if(!match)throw new Error("Evidence must be a base64 PDF, PNG, JPEG or plain-text file.");
 const type=match[1],encoded=match[2];
 if(declaredType&&declaredType!==type)throw new Error("The file type does not match its uploaded content.");
 if(!ALLOWED_TYPES.has(type))throw new Error("This evidence file type is not supported.");
 const bytes=Buffer.from(encoded,"base64");
 if(!bytes.length||bytes.length>MAX_FILE_BYTES||bytes.toString("base64")!==encoded)throw new Error("Evidence file is empty, too large, or has invalid base64 data.");
 if(type==="application/pdf"&&bytes.subarray(0,5).toString("ascii")!=="%PDF-")throw new Error("The PDF file signature is invalid.");
 if(type==="image/png"&&!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw new Error("The PNG file signature is invalid.");
 if(type==="image/jpeg"&&!(bytes[0]===255&&bytes[1]===216&&bytes[2]===255))throw new Error("The JPEG file signature is invalid.");
 if(type==="text/plain"&&(bytes.includes(0)||!Buffer.from(bytes.toString("utf8"),"utf8").equals(bytes)))throw new Error("The text file must contain valid UTF-8 without binary null bytes.");
 return {type,bytes,size:bytes.length,base64:bytes.toString("base64")};
}
function validateEvidenceInput(body){
 const sellerLeadId=String(body?.sellerLeadId||"").trim();
 const itemKey=String(body?.itemKey||"").trim().toLowerCase();
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(sellerLeadId))throw new Error("Seller lead identifier is invalid.");
 if(!/^[a-z0-9-]{1,100}$/.test(itemKey))throw new Error("Checklist item identifier is invalid.");
 const file=decodeEvidenceDataUrl(body?.dataUrl,body?.mimeType);
 return {sellerLeadId,itemKey,fileName:cleanEvidenceName(body?.fileName),type:file.type,size:file.size,dataBase64:file.base64};
}
function publicEvidence(record){
 const state=record.automationReview||{};
 return {id:record.id,fileName:record.fileName,type:record.type,size:record.size,addedAt:record.addedAt,storage:"cloud",itemKey:record.itemKey,
  automation:state.status?{status:state.status,startedAt:state.startedAt||"",completedAt:state.completedAt||"",message:state.message||"",error:state.error||""}:undefined};
}
module.exports={MAX_FILE_BYTES,MAX_SELLER_FILES,MAX_SELLER_BYTES,cleanEvidenceName,decodeEvidenceDataUrl,validateEvidenceInput,publicEvidence};
