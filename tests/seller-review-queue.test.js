"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const app=fs.readFileSync(require.resolve("../app.js"),"utf8");
const html=fs.readFileSync(require.resolve("../index.html"),"utf8");
test("seller CRM exposes one filtered review queue with source and search filters",()=>{for(const id of ["sellerQueueMetrics","sellerQueueStage","sellerQueueSource","sellerQueueSearch","sellerQueue"])assert.ok(html.includes('id="'+id+'"'),"missing "+id);assert.match(app,/function renderSellerCRM\(\)/);assert.match(app,/Source: '\+esc\(s\.source\|\|"Not recorded"\)/)});
test("review stages are explicit, owner-selected, and persisted locally",()=>{for(const stage of ["new","screening","qualified","follow_up","converted","disqualified","duplicate"])assert.ok(app.includes('value="'+stage+'"'));assert.match(app,/s\.intakeStatus=el\.value/);assert.match(app,/saveStore\(CRMKEY,sellerLeads\)/)});
test("linked property deals are displayed as converted",()=>{assert.match(app,/function sellerStage\(s\)\{if\(linkedSellerDeal\(s\)\)return "converted"/);assert.match(app,/s\.convertedDealId=d\.id/)});
test("new manual and CSV motivated leads enter as new without external contact",()=>{assert.match(app,/intakeStatus:"new"/);assert.match(app,/x\.intakeStatus=x\.intakeStatus\|\|"new"/);assert.match(html,/No messages sent automatically/)});
test("stage, source and search controls refresh the same queue",()=>{assert.match(app,/\["sellerQueueStage","sellerQueueSource","sellerQueueSearch"\]\.forEach/);assert.match(app,/\.addEventListener\("input",renderSellerCRM\)/)});


test("AI seller screening is available per lead and keeps review stages owner-controlled",()=>{const start=app.indexOf("async function screenSellerLead");const end=app.indexOf("function renderSellerCRM",start);const fn=app.slice(start,end);assert.ok(start>=0&&end>start);assert.match(app,/data-seller-screen=/);assert.match(fn,/\/api\/ai\/analyze/);assert.match(fn,/PROVIDED FACTS, INFERENCES, and UNKNOWN \/ VERIFY/);assert.match(fn,/s\.aiScreening=\{status:"completed",priority,review/);assert.match(fn,/if\(s\.aiScreening\?\.status==="running"\)return/);assert.doesNotMatch(fn,/s\.intakeStatus\s*=/);});
test("AI seller screening never initiates seller contact or external offers",()=>{const start=app.indexOf("async function screenSellerLead");const end=app.indexOf("function renderSellerCRM",start);const fn=app.slice(start,end);assert.match(fn,/Never contact the seller/);assert.match(fn,/owner alone controls status changes and all external contact/);assert.doesNotMatch(fn,/fetch\(["'](?:https?:)?\/\//);});

test("new seller leads are automatically screened through a serialized AI queue",()=>{assert.match(app,/function queueAutoSellerScreen\(s\)/);assert.match(app,/queueAutoSellerScreen\.pending=\(queueAutoSellerScreen\.pending\|\|Promise\.resolve\(\)\)\.then\(async\(\)=>/);assert.match(app,/queueAutoUnderwriting\(d\);\s*queueAutoSellerScreen\(s\);/);assert.match(app,/queueAutoSellerScreen\.pending=\(queueAutoSellerScreen\.pending\|\|Promise\.resolve\(\)\)\.then\(async\(\)=>/);assert.match(app,/current\.aiScreening\?\.status!=="queued"/);});
test("manual, motivated, CSV and cloud-imported seller leads use the automatic screening path",()=>{assert.match(app,/sellerForm["']\)\.addEventListener\("submit"[\s\S]{0,900}queueSellerLeadUnderwriting\(s\)/);assert.match(app,/motivatedLeadForm[\s\S]{0,1000}queueSellerLeadUnderwriting\(s\)/);assert.match(app,/newlyAdded\.forEach\(queueSellerLeadUnderwriting\)/);assert.match(app,/source==="iSpeedToLead via Zapier"[\s\S]{0,500}queueSellerLeadUnderwriting\(item\)/);});
test("queued AI screening is visibly disabled until it runs",()=>{assert.match(app,/\["queued","running"\]\.includes\(s\.aiScreening\?\.status\)\?"disabled"/);});

test("AI attention priority is explicitly parsed and high-priority leads sort first",()=>{assert.match(app,/ATTENTION PRIORITY: High, Medium, or Low/);assert.match(app,/priorityMatch=review\.match\(\/ATTENTION PRIORITY/);assert.match(app,/\{high:0,medium:1,low:2,unknown:3\}/);assert.match(app,/High AI priority/);});
