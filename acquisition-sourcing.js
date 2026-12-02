"use strict";
const TERMS={"All strategies":"investment property for sale","Owner financing":"owner financing OR owner carry OR seller carry","Seller financing":"seller financing OR seller carryback OR owner will carry","Motivated seller":"motivated seller OR must sell OR distressed property","For sale by owner (FSBO)":"for sale by owner FSBO","Subject-to / existing mortgage":"subject to existing mortgage real estate","Lease option":"lease option real estate","Foreclosure / auction":"foreclosure OR auction property","Off-market investment property":"off market investment property"};
function buildAcquisitionSweepQueries(input={}){const country=String(input.country||"United States").trim().slice(0,80),location=String(input.location||"United States").trim().slice(0,120),currency=String(input.currency||"USD").trim().slice(0,16),type=String(input.propertyType||"Any property type").trim().slice(0,80),strategy=String(input.strategy||"All strategies"),price=[];const min=Number(input.minPrice),max=Number(input.maxPrice);if(input.minPrice!==""&&input.minPrice!=null&&Number.isFinite(min)&&min>0)price.push("asking price above "+currency+" "+min);if(input.maxPrice!==""&&input.maxPrice!=null&&Number.isFinite(max)&&max>0)price.push("asking price below "+currency+" "+max);const scope=[type==="Any property type"?"real estate investment property":type,location,country,...price].join(" "),term=TERMS[strategy]||TERMS["All strategies"];return [{category:"Active sale listings",query:(term+" "+scope+" for sale current listing").slice(0,480)},{category:"Creative-finance opportunities",query:((strategy==="All strategies"?"owner financing OR seller financing OR owner carry":term)+" "+scope+" real estate seller").slice(0,480)},{category:"Motivated, off-market and distressed leads",query:("motivated seller OR FSBO OR off market OR foreclosure OR auction "+scope).slice(0,480)}]}
function normalizeAcquisitionResults(groups=[],retrievedAt=new Date().toISOString()){const seen=new Set(),results=[];for(const group of Array.isArray(groups)?groups:[])for(const item of Array.isArray(group.results)?group.results:[]){let url="";try{const u=new URL(String(item.url||""));if(!["http:","https:"].includes(u.protocol))continue;u.hash="";for(const k of [...u.searchParams.keys()])if(/^(utm_|gclid|fbclid)/i.test(k))u.searchParams.delete(k);url=u.toString()}catch{continue}const key=url.toLowerCase().replace(/\/$/,"");if(seen.has(key))continue;seen.add(key);results.push({title:String(item.title||"Untitled public result").slice(0,240),url,description:String(item.description||"").slice(0,900),category:String(group.category||"General property research").slice(0,80),verificationStatus:"unverified",retrievedAt})}return results.slice(0,30)}

function normalizeResearchSourceUrl(value){try{const u=new URL(String(value||""));if(!["http:","https:"].includes(u.protocol))return"";u.hash="";for(const k of [...u.searchParams.keys()])if(/^(utm_|gclid|fbclid)/i.test(k))u.searchParams.delete(k);return u.toString().replace(/\/$/,"").toLowerCase()}catch{return""}}
function buildResearchSellerLead(result,existing=[],now=new Date().toISOString()){
 const url=normalizeResearchSourceUrl(result?.url);if(!url)return {lead:null,duplicate:false,error:"A valid public source URL is required."};
 const rows=Array.isArray(existing)?existing:[];
 const duplicate=rows.find(x=>normalizeResearchSourceUrl(x?.researchSource?.url||"")===url);
 if(duplicate)return {lead:duplicate,duplicate:true};
 const category=String(result?.category||"General property research").slice(0,80);
 const title=String(result?.title||"Untitled public result").slice(0,240);
 const description=String(result?.description||"").slice(0,900);
 const lead={id:"research-"+(globalThis.crypto?.randomUUID?.()||String(Date.now())+"-"+Math.random().toString(36).slice(2,10)),name:"Seller not identified — research source",phone:"",email:"",address:"",price:"",estimatedValue:"",repairs:"",situation:"Unknown — public source only",timeline:"",finance:"Unknown — verify directly",follow:"",permission:"",notes:[title,description].filter(Boolean).join("\\n\\n"),source:"AI acquisition sweep — "+category,contact:"Not established",intakeStatus:"new",researchOnly:true,researchSource:{url,title,category,description,verificationStatus:"unverified",retrievedAt:String(result?.retrievedAt||now),savedAt:now,lastSeenAt:String(result?.retrievedAt||now)},history:[],created:now};
 return {lead,duplicate:false};
}
function normalizeResearchAddress(value){
 return String(value||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g," ");
}
function findResearchAddressDuplicate(address,deals=[],sellers=[],currentSellerId=""){
 const key=normalizeResearchAddress(address);if(!key)return null;
 const deal=(Array.isArray(deals)?deals:[]).find(x=>normalizeResearchAddress(x?.address)===key);
 if(deal)return {kind:"property",record:deal};
 const seller=(Array.isArray(sellers)?sellers:[]).find(x=>x?.id!==currentSellerId&&normalizeResearchAddress(x?.address)===key);
 return seller?{kind:"seller",record:seller}:null;
}
const acquisitionApi={buildAcquisitionSweepQueries,normalizeAcquisitionResults,normalizeResearchSourceUrl,buildResearchSellerLead,normalizeResearchAddress,findResearchAddressDuplicate};if(typeof module!=="undefined"&&module.exports)module.exports=acquisitionApi;if(typeof window!=="undefined")window.OwnerFinanceAcquisitionSourcing=acquisitionApi;
