'use strict';
const SOURCES=['https://property-dashboard.onrender.com/houses.json','https://raw.githubusercontent.com/1wb1965197116-jpg/property-dashboard/main/houses.json','https://cdn.jsdelivr.net/gh/1wb1965197116-jpg/property-dashboard@main/houses.json'];
function createFeed(request=fetch){let last=null;return async function(){for(const source of SOURCES){try{const response=await request(source,{signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}});if(!response.ok)continue;const data=await response.json();if(!Array.isArray(data)||data.some(x=>!x||typeof x!=='object'||Array.isArray(x)))continue;last={houses:data,source,retrievedAt:new Date().toISOString(),stale:false};return last}catch{}}return last?{...last,stale:true}:null}}
module.exports={SOURCES,createFeed};
