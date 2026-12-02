"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {spawn}=require("node:child_process");
const net=require("node:net");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");

test("all local scripts referenced by HTML are served by the application",async t=>{
 const port=await new Promise((resolve,reject)=>{const s=net.createServer();s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p))});s.on("error",reject)});
 const server=spawn(process.execPath,["server.js"],{cwd:root,env:{PATH:process.env.PATH,PORT:String(port),NODE_ENV:"test"},stdio:["ignore","pipe","pipe"]});
 t.after(()=>server.kill("SIGTERM"));
 await new Promise((resolve,reject)=>{server.stdout.once("data",resolve);server.once("error",reject);server.once("exit",()=>reject(new Error("server exited")))});
 for(const file of ["index.html","buyer-portal.html","fee-commission.html"]){
  const html=fs.readFileSync(path.join(root,file),"utf8");
  for(const match of html.matchAll(/<script[^>]+src=["']([^"']+)["']/g)){
   const src=match[1];if(/^(https?:|\/\/)/.test(src))continue;
   const response=await fetch(`http://127.0.0.1:${port}/${src}`);
   assert.equal(response.status,200,`${file}: ${src}`);
   assert.match(response.headers.get("content-type"),/javascript/);
  }
 }
 const denied=await fetch(`http://127.0.0.1:${port}/server.js`);assert.equal(denied.status,404);
});
