'use strict';
const HOST='real-time-real-estate-data.p.rapidapi.com';
const {WINDOW,CACHE}=require('./foreclosure-finder');
const {limitedJSON,MAX_BYTES}=require('./limited-provider-json');
function createSecond({store,request=fetch,now=()=>Date.now(),key=()=>process.env.REAL_ESTATE_DATA_RAPIDAPI_KEY}){return async county=>{
 county=String(county||'').trim().replace(/\s+/g,' ');if(!/^[a-zA-Z .'-]{2,80}$/.test(county))return {status:400,body:{error:'Enter a New Jersey county name.'}};
 if(!key())return {status:503,body:{error:'Real-Time Real-Estate Data is not configured.'}};
 const location=county.replace(/\s+county$/i,'')+' County, NJ', cacheKey='county:'+location.toLowerCase();let reservation;
 try{reservation=await store.reserve(cacheKey,now(),WINDOW,CACHE)}catch{return {status:503,body:{error:'Quota storage unavailable. No request was made.'}}}
 if(reservation.cached)return {status:200,body:{...reservation.cached,cached:true,used:reservation.used}};
 if(reservation.blocked)return {status:429,body:{error:reservation.reason,used:reservation.used}};
 const url=new URL('https://'+HOST+'/search');url.search=new URLSearchParams({location,page:'1',home_status:'FOR_SALE',listing_type:'BY_OWNER_OTHER',for_sale_by_agent:'false',for_sale_by_owner:'false',for_sale_is_new_construction:'false',for_sale_is_foreclosure:'true',for_sale_is_auction:'true',for_sale_is_foreclosed:'true',for_sale_is_preforeclosure:'true'});
 try{const response=await request(url.toString(),{headers:{'X-RapidAPI-Key':key(),'X-RapidAPI-Host':HOST,Accept:'application/json'},signal:AbortSignal.timeout(65000)});
 if(!response.ok){if(response.status===429)await store.block(now()+WINDOW);return {status:502,body:{error:`Real-Time Real-Estate Data returned HTTP ${response.status}; no automatic retry.`,used:reservation.used}}}
 const data=await limitedJSON(response);if(data.status!=='OK'||!Array.isArray(data.data))throw Error('Invalid response');
 const listings=data.data.map(x=>({source:'Real-Time Real-Estate Data',listingId:x.zpid??null,address:x.address??null,openingBid:x.price??null,status:x.homeStatus??null,bedrooms:x.bedrooms??null,bathrooms:x.bathrooms??null,propertyLink:x.detailUrl??null}));
 const body={listings,retrievedAt:new Date(now()).toISOString(),location};await store.save(cacheKey,body,now());return {status:200,body:{...body,cached:false,used:reservation.used}};
 }catch{return {status:502,body:{error:'Real-Time search failed or exceeded the response size limit. No automatic retry.',used:reservation.used}}}finally{await store.release(cacheKey).catch(()=>{})}
}}
module.exports={createSecond,limitedJSON,MAX_BYTES};
