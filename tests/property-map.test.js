'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('satellite default, confirmed match pin, failed lookup and switch',async()=>{
 const status={},matches={children:[],replaceChildren(){this.children=[]},append(b){this.children.push(b)}};let selected,markers=0,layers={};
 const map={setView(p){selected=p;return this},invalidateSize(){},removeLayer(){}};
 const L={map:()=>map,tileLayer:(url)=>({url,addTo(){return this}}),control:{layers:(v)=>{layers=v;return {addTo(){}}}},marker:()=>{markers++;return {addTo(){return this},bindPopup(){return this},openPopup(){return this}}}};
 let response=[{lat:'40',lon:'-74',display_name:'Address match'}];
 const context={window:{L},L,document:{getElementById:id=>id==='propertyMapStatus'?status:id==='propertyMapMatches'?matches:{scrollIntoView(){}},createElement:()=>({addEventListener(event,fn){this.click=fn}})},fetch:async()=>({ok:true,json:async()=>response}),Number,decodeURIComponent,encodeURIComponent};vm.runInNewContext(fs.readFileSync('property-map.js','utf8'),context);
 await context.window.showPropertyOnMap('https://waze.com/ul?q=10%20Alba%20Lane&navigate=yes');assert.match(layers.Satellite.url,/World_Imagery/);assert.match(layers.Streets.url,/openstreetmap/);assert.equal(markers,0);assert.equal(matches.children.length,1);matches.children[0].click();assert.equal(markers,1);assert.equal(selected[0],40);assert.equal(selected[1],-74);
 response=[];await context.window.showPropertyOnMap('https://waze.com/ul?q=unknown&navigate=yes');assert.match(status.textContent,/No match found/);assert.equal(matches.children.length,0);await context.window.showPropertyOnMap('');assert.match(status.textContent,/No complete street address/);
});
