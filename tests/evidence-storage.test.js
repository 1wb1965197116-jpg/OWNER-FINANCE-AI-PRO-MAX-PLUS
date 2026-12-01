"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {MAX_FILE_BYTES,MAX_SELLER_FILES,MAX_SELLER_BYTES,cleanEvidenceName,decodeEvidenceDataUrl,validateEvidenceInput,publicEvidence}=require("../evidence-storage");

test("evidence filename strips path separators and control characters",()=>{
 assert.equal(cleanEvidenceName("../../deed.pdf"),".. ..deed.pdf".replace(" ",""));
 assert.equal(cleanEvidenceName("folder\\\\lease.pdf"),"folderlease.pdf");
 assert.equal(cleanEvidenceName(""),"evidence");
});
test("valid PDF evidence is decoded and bounded",()=>{
 const bytes=Buffer.from("%PDF-1.7\nowner copy","utf8");
 const dataUrl="data:application/pdf;base64,"+bytes.toString("base64");
 const out=decodeEvidenceDataUrl(dataUrl,"application/pdf");
 assert.equal(out.type,"application/pdf");assert.equal(out.size,bytes.length);assert.deepEqual(out.bytes,bytes);
});
test("PNG and JPEG signatures are verified rather than trusting browser MIME",()=>{
 const png=Buffer.from([137,80,78,71,13,10,26,10,1]);
 const jpg=Buffer.from([255,216,255,0,1]);
 assert.equal(decodeEvidenceDataUrl("data:image/png;base64,"+png.toString("base64")).type,"image/png");
 assert.equal(decodeEvidenceDataUrl("data:image/jpeg;base64,"+jpg.toString("base64")).type,"image/jpeg");
 assert.throws(()=>decodeEvidenceDataUrl("data:image/png;base64,"+Buffer.from("not png").toString("base64")),/signature/);
 assert.throws(()=>decodeEvidenceDataUrl("data:image/jpeg;base64,"+Buffer.from("not jpg").toString("base64")),/signature/);
});
test("MIME mismatch, unsupported types, invalid base64 and oversized files are rejected",()=>{
 const pdf=Buffer.from("%PDF-1.7");
 assert.throws(()=>decodeEvidenceDataUrl("data:application/pdf;base64,"+pdf.toString("base64"),"image/png"),/does not match/);
 assert.throws(()=>decodeEvidenceDataUrl("data:text/html;base64,"+Buffer.from("<script>").toString("base64")),/must be a base64/);
 assert.throws(()=>decodeEvidenceDataUrl("data:application/pdf;base64,%%%"),/must be a base64/);
 const huge=Buffer.alloc(MAX_FILE_BYTES+1,65);huge.write("%PDF-",0,"ascii");
 assert.throws(()=>decodeEvidenceDataUrl("data:application/pdf;base64,"+huge.toString("base64")),/too large/);
});
test("seller and checklist identifiers are validated and filenames are sanitized",()=>{
 const bytes=Buffer.from("title search notes","utf8");
 const input=validateEvidenceInput({sellerLeadId:"lead_1234",itemKey:"title-search",fileName:"../../title-search.txt",mimeType:"text/plain",dataUrl:"data:text/plain;base64,"+bytes.toString("base64")});
 assert.equal(input.sellerLeadId,"lead_1234");assert.equal(input.itemKey,"title-search");assert.equal(input.fileName,"....title-search.txt");
 assert.throws(()=>validateEvidenceInput({sellerLeadId:"bad id",itemKey:"title-search",mimeType:"text/plain",dataUrl:"data:text/plain;base64,"+bytes.toString("base64")}),/identifier/);
});
test("public evidence metadata never exposes file bytes",()=>{
 const result=publicEvidence({id:"abc",fileName:"deed.pdf",type:"application/pdf",size:22,addedAt:"2026-01-01T00:00:00Z",itemKey:"title"});
 assert.deepEqual(result,{id:"abc",fileName:"deed.pdf",type:"application/pdf",size:22,addedAt:"2026-01-01T00:00:00Z",storage:"cloud",itemKey:"title"});
 assert.equal("dataBase64" in result,false);
});
test("public evidence exposes safe background automation status without file contents",()=>{
 const result=publicEvidence({id:"abc",fileName:"deed.pdf",type:"application/pdf",size:22,addedAt:"2026-01-01T00:00:00Z",itemKey:"title",automationReview:{status:"running",startedAt:"2026-01-02T00:00:00Z",message:"Reviewing"}});
 assert.equal(result.automation.status,"running");
 assert.equal(result.automation.message,"Reviewing");
 assert.equal("dataBase64" in result,false);
});
test("server evidence endpoints encrypt diligence records and constrain every read/delete by owner",()=>{
 const server=fs.readFileSync(path.join(__dirname,"..","server.js"),"utf8");
 assert.match(server,/validateEvidenceInput/);
 assert.match(server,/encryptWorkspace\(record\)/);
 assert.match(server,/record_type='diligence'/);
 assert.match(server,/WHERE user_id=\$1 AND record_type='diligence' AND client_record_id=\$2/);
 assert.match(server,/safe_metadata->>'kind'='seller_qualification_evidence'/);
 assert.match(server,/pg_advisory_xact_lock/);assert.match(server,/ofpmplus_seller_crm_v1/);assert.match(server,/not uniquely present in your encrypted cloud CRM/);
 assert.match(server,/MAX_SELLER_FILES/);assert.match(server,/MAX_SELLER_BYTES/);
});
test("server queues uploaded evidence and preserves cloud automation on later device sync",()=>{
 const server=fs.readFileSync(path.join(__dirname,"..","server.js"),"utf8");
 assert.match(server,/automationReview:\{status:'queued'/);
 assert.match(server,/cloud\.autoUnderwriting/);
 assert.match(server,/cloud\.disposition/);
 assert.match(server,/incomingIds/);
});
test("seller checklist UI distinguishes encrypted cloud files from local-only copies",()=>{
 const app=fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8");
 assert.match(app,/Refresh cloud documents/);assert.match(app,/Upload to encrypted cloud/);
 assert.match(app,/Encrypted cloud storage/);assert.match(app,/This device only — not yet uploaded/);
 assert.match(app,/Uploaded documents are not automatically authenticated or verified/);
 assert.match(app,/data-seller-evidence-open/);
});
