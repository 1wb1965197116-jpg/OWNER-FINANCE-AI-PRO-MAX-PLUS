'use strict';
function zpid(url){try{const u=new URL(url);if(!/(^|\.)zillow\.com$/i.test(u.hostname))return null;const m=u.pathname.match(/\/(\d+)_zpid\/?$/);return m&&m[1]}catch{return null}}
function merge(finder,second){const rows=[];const ids=new Map();for(const [items,provider] of [[finder,'Foreclosure Finder'],[second,'Real-Time Real-Estate Data']])for(const x of items){const item={...x,provider,originalSource:provider==='Foreclosure Finder'?x.source:null};const id=zpid(x.propertyLink);if(id&&ids.has(id)){const target=rows[ids.get(id)];if(!target.provider.includes(provider))target.provider+=' + '+provider;continue}if(id)ids.set(id,rows.length);rows.push(item)}return rows}
module.exports={merge,zpid};
