'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('satellite default, confirmed match pin, failed lookup and switch',async()=>{
 const status={},matches={children:[],replaceChildren(){this.children=[]},append(b){this.children.push(b)}};let selected,markers=0,layers={};
 const map={setView(p){selected=p;return this},invalidateSize(){},removeLayer(){}};
 const L={map:()=>map,layerGroup:()=>({addTo(){return this},clearLayers(){}}),tileLayer:(url)=>({url,addTo(){return this}}),control:{layers:(v)=>{layers=v;return {addTo(){}}}},marker:()=>{markers++;return {addTo(){return this},bindPopup(){return this},openPopup(){return this}}}};
 let response=[{lat:'40',lon:'-74',display_name:'Address match'}];
 const context={window:{L},L,document:{getElementById:id=>id==='propertyMapStatus'?status:id==='propertyMapMatches'?matches:{scrollIntoView(){}},createElement:()=>({addEventListener(event,fn){this.click=fn},append(){}}),createTextNode:text=>({textContent:text})},fetch:async()=>({ok:true,json:async()=>response}),Number,decodeURIComponent,encodeURIComponent,URL};vm.runInNewContext(fs.readFileSync('property-map.js','utf8'),context);
 await context.window.showPropertyOnMap('https://waze.com/ul?q=10%20Alba%20Lane&navigate=yes');assert.match(layers.Satellite.url,/World_Imagery/);assert.match(layers.Streets.url,/openstreetmap/);assert.equal(markers,0);assert.equal(matches.children.length,1);matches.children[0].click();assert.equal(markers,1);assert.equal(selected[0],40);assert.equal(selected[1],-74);
 response=[];await context.window.showPropertyOnMap('https://waze.com/ul?q=10%20Missing%20Lane&navigate=yes');assert.match(status.textContent,/No match found/);assert.equal(matches.children.length,0);await context.window.showPropertyOnMap('');assert.match(status.textContent,/No complete street address/);
});

test('Street view link uses only the user-confirmed coordinate match',async()=>{
 const status={},matches={children:[],replaceChildren(){this.children=[]},append(b){this.children.push(b)}};
 let response=[{lat:'40.2766891',lon:'-74.0224576',display_name:'10 Alba Lane'}],popupContent;
 const map={setView(){return this},invalidateSize(){},removeLayer(){}};
 const L={map:()=>map,layerGroup:()=>({addTo(){return this},clearLayers(){}}),tileLayer:()=>({addTo(){return this}}),control:{layers:()=>({addTo(){}})},marker:()=>({addTo(){return this},bindPopup(content){popupContent=content;return this},openPopup(){return this}})};
 const makeElement=tag=>({tag,children:[],addEventListener(event,fn){this.click=fn},append(...items){this.children.push(...items)}});
 const ctx={window:{L},L,document:{getElementById:id=>id==='propertyMapStatus'?status:id==='propertyMapMatches'?matches:{scrollIntoView(){}},createElement:makeElement,createTextNode:text=>({textContent:text})},fetch:async()=>({ok:true,json:async()=>response}),Number,Math,decodeURIComponent,encodeURIComponent,URL};
 vm.runInNewContext(fs.readFileSync('property-map.js','utf8'),ctx);
 await ctx.window.showPropertyOnMap('https://waze.com/ul?q=10%20Alba%20Lane&navigate=yes','street');
 assert.equal(matches.children.length,1);
 matches.children[0].click();
 const street=popupContent.children.find(x=>x&&x.tag==='a'&&x.textContent==='Open Street View');
 assert.ok(street);
 assert.equal(street.href,'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=40.2766891%2C-74.0224576');
 assert.equal(street.target,'_blank');
 response=[];
 await ctx.window.showPropertyOnMap('https://waze.com/ul?q=unknown&navigate=yes','street');
 assert.equal(matches.children.length,0);
 await ctx.window.showPropertyOnMap('','street');
 assert.equal(matches.children.length,0);
});
