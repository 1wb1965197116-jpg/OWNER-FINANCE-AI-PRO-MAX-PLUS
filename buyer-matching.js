'use strict';
(function(root){
 const norm=v=>String(v??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
 const list=v=>Array.isArray(v)?v.flatMap(x=>String(x??"").split(/[,;|\n]+/)):String(v??"").split(/[,;|\n]+/);
 const tokens=v=>list(v).map(norm).filter(Boolean);
 const hasAny=(hay,needles)=>needles.some(n=>n&&hay.includes(n));
 const locationParts=d=>({
  state:norm([d.state,d.address].filter(Boolean).join(" ")),
  city:norm([d.city,d.address].filter(Boolean).join(" ")),
  county:norm([d.county,d.address].filter(Boolean).join(" ")),
  zip:String(d.zipCode||d.zip||d.address||"").match(/\b\d{5}(?:-\d{4})?\b/)?.[0]||"",
  country:norm(d.country||"")
 });
 function locationMatch(b,d){
  const states=tokens([b.states,b.markets].filter(Boolean).join(",")),cities=tokens([b.cities,b.counties,b.parishes].filter(Boolean).join(",")),zips=tokens(b.zipCodes),p=locationParts(d);
  const countryNames=["united states","usa","us","barbados","canada","united kingdom","uk","jamaica","trinidad and tobago","bahamas","mexico","dominican republic","cayman islands","grenada","saint lucia","st lucia","antigua and barbuda","belize","guyana"];
  const countryCriteria=states.filter(x=>countryNames.includes(x));
  if(p.country&&countryCriteria.length&&!countryCriteria.some(x=>x===p.country||((x==="usa"||x==="us")&&p.country==="united states")||(x==="uk"&&p.country==="united kingdom")))return {known:true,fit:false,reason:"Property country is outside buyer target countries"};
  if(p.country&&countryCriteria.some(x=>x===p.country||((x==="usa"||x==="us")&&p.country==="united states")||(x==="uk"&&p.country==="united kingdom")))return {known:true,fit:true,reason:"Property country fits buyer target countries"};
  if([...states,...cities,...zips].some(x=>/^(nationwide|all states|united states|usa|us)$/.test(x)))return {known:true,fit:true,reason:"Nationwide target market fits"};
  const configured=states.length+cities.length+zips.length;
  if(!configured)return {known:false,fit:true,reason:"Buyer target market not recorded"};
  const stateAliases={"new jersey":"nj","new york":"ny","pennsylvania":"pa","california":"ca","florida":"fl","texas":"tx"};
  const stateFit=states.some(x=>x.length===2?(" "+p.state+" ").includes(" "+x+" "):p.state.includes(x)||(stateAliases[x]&&(" "+p.state+" ").includes(" "+stateAliases[x]+" "))||(stateAliases[norm(d.state)]&&x===stateAliases[norm(d.state)]));
  const cityFit=cities.some(x=>p.city.includes(x)||p.county.includes(x));
  const zipFit=!!p.zip&&zips.some(x=>x.replace(/[^0-9]/g,"").slice(0,5)===p.zip.slice(0,5));
  const fit=stateFit||cityFit||zipFit;
  return {known:true,fit,reason:fit?"Target market fits":"Property is outside recorded target markets"};
 }
 const units={"single family":1,"two family":2,"three family":3,"four family":4,"five family":5,"six family or larger":6,"multifamily":6};
 const rehab={"move in ready":0,"light rehab":1,"moderate rehab":2,"heavy rehab":3};
 const financing=v=>{const x=norm(v);if(!x)return"";if(x.includes("any"))return"any";if(x.includes("seller")||x.includes("owner")||x.includes("creative"))return"seller financing";if(x.includes("hard money")||x.includes("private money"))return"hard money";if(x.includes("cash"))return"cash";if(x.includes("conventional")||x.includes("bank"))return"conventional";return x};
 function strategyMatch(b,d){
  const bs=norm(b.strategies),ds=norm([d.strategy,d.exitStrategy,d.investmentStrategy].filter(Boolean).join(" "));
  if(!bs||!ds)return {known:false,fit:true,reason:"Investment strategy fit not fully recorded"};
  if(bs==="all"||ds==="all"||bs.includes("all"))return {known:true,fit:true,reason:"Buyer accepts all strategies"};
  const groups=[
   {key:"rental",b:/rental|landlord|buy and hold|multifamily/,d:/rental|landlord|buy and hold|multifamily|section 8/},
   {key:"flip",b:/flip|wholesale|cash/,d:/flip|wholesale|rehab|fix and flip|cash/},
   {key:"creative finance",b:/owner financing|seller financing|creative finance|subject to/,d:/owner financing|seller financing|creative finance|subject to/},
   {key:"development",b:/builder|developer|development|\bland\b/,d:/builder|developer|development|\bland\b/},
   {key:"financed investor",b:/financed investor|hard money|conventional|financing/,d:/financed|hard money|conventional|financing/}
  ];
  const fit=groups.some(g=>g.b.test(bs)&&g.d.test(ds));
  return {known:true,fit,reason:fit?"Investment strategy fits":"Investment strategy mismatch"};
 }
 function matchBuyer(b,d){
  b=b||{};d=d||{};
  const why=[],unknown=[],conflicts=[];
  const add=(r,label)=>{if(!r.known)unknown.push(label+" not fully recorded");else if(r.fit)why.push(r.reason);else conflicts.push(r.reason)};
  add(locationMatch(b,d),"Target area");
  const price=Number(d.asking),min=Number(b.minBudget),max=Number(b.maxBudget);
  if(!(price>0))unknown.push("Asking price not recorded");
  else if(!(b.minBudget||b.maxBudget))unknown.push("Buyer price range not recorded");
  else if(!b.currency||!d.currency)unknown.push("Buyer or property currency not recorded — budget comparison withheld");
  else if(norm(b.currency)!==norm(d.currency))conflicts.push("Buyer budget currency differs from property currency; no FX conversion is applied");
  else if((b.minBudget&&Number.isFinite(min)&&price<min)||(b.maxBudget&&Number.isFinite(max)&&price>max))conflicts.push("Asking price outside buyer range");
  else why.push("Asking price within buyer range and same currency");
  const bt=norm(b.propertyTypes),dt=norm(d.propertyType);
  if(!bt||!dt)unknown.push("Property type not fully recorded");
  else if(bt==="all"||bt===dt||(bt==="multifamily"&&(units[dt]>=2||dt==="multifamily"))||(bt==="six family or larger"&&(units[dt]>=6||dt==="multifamily"))||(units[bt]&&units[dt]&&units[bt]<6&&units[dt]<=units[bt]+1))why.push("Property type fits");
  else conflicts.push("Property type does not fit");
  const br=norm(b.rehabTolerance),dr=norm(d.condition);
  if(!br||!dr)unknown.push("Rehab tolerance not fully recorded");
  else if(br==="as is any condition"||rehab[br]!==undefined&&rehab[dr]!==undefined&&rehab[dr]<=rehab[br])why.push("Rehab tolerance fits");
  else conflicts.push("Rehab exceeds buyer tolerance");
  const bf=financing(b.financeType),df=financing(d.acceptedFinance);
  if(!bf||!df)unknown.push("Financing compatibility not fully recorded");
  else if(bf==="any"||df==="any"||bf===df)why.push("Financing compatibility fits");
  else conflicts.push("Financing type does not fit");
  add(strategyMatch(b,d),"Investment strategy");
  const buyerDays=Number(b.closingDays),dealDays=Number(d.closingDays);
  if(!(buyerDays>0)||!(dealDays>0))unknown.push("Closing timeline not fully recorded");
  else if(buyerDays<=dealDays)why.push("Closing timeline fits");
  else conflicts.push("Buyer needs more time than deal allows");
  const criteria=["Target market","Price range","Property type","Rehab tolerance","Financing","Investment strategy","Closing timeline"];
  const assessed=criteria.length-unknown.length;
  const score=why.length;
  const scorePercent=Math.round(score/criteria.length*100);
  const complete=conflicts.length===0&&unknown.length===0;
  const tier=conflicts.length?"Not a fit":complete?(scorePercent>=85?"Strong criteria fit":scorePercent>=65?"Good criteria fit":"Criteria fit"):"Possible fit — information missing";
  return {why,unknown,conflicts,eligible:conflicts.length===0,complete,score,scorePercent,assessedCriteria:assessed,totalCriteria:criteria.length,tier,disclaimer:"Criteria screening only. Not proof of funds, buyer commitment, legal authority or permission to contact."};
 }
 if(typeof module!=="undefined"&&module.exports)module.exports={matchBuyer,locationMatch,strategyMatch};
 if(root)root.matchBuyerCriteria=matchBuyer;
})(typeof window!=="undefined"?window:null);
