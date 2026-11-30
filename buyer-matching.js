'use strict';
(function(root){
 function matchBuyer(b,d){
  const why=[], unknown=[], conflicts=[];
  const check=(label,bval,dval,fit)=>{if(!bval||!dval){unknown.push(label+' not fully recorded');return} if(fit(bval,dval))why.push(label+' fits');else conflicts.push(label+' does not fit')};
  const market=[b.states,b.cities,b.zipCodes,b.markets].filter(Boolean).join(',');
  check('Target area',market,d.address,(m,a)=>{m=m.toLowerCase();a=a.toLowerCase();if(/\bnationwide\b|\ball states\b/.test(m))return true;return m.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean).some(x=>new RegExp('(^|[^a-z0-9])'+x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'([^a-z0-9]|$)','i').test(a))});
  const price=Number(d.asking);if(!(price>0))unknown.push('Asking price not recorded');else if(!b.minBudget&&!b.maxBudget)unknown.push('Buyer price range not recorded');else if((b.minBudget&&price<Number(b.minBudget))||(b.maxBudget&&price>Number(b.maxBudget)))conflicts.push('Asking price outside buyer range');else why.push('Asking price within buyer range');
  const units={'Single-family':1,'Two-family':2,'Three-family':3,'Four-family':4,'Five-family':5};
  check('Property type',b.propertyTypes,d.propertyType,(a,c)=>a==='All'||a===c||(units[a]&&units[c]&&units[c]<=units[a]+1)||(a==='Multifamily'&&['Two-family','Three-family','Four-family','Five-family','Six-family or larger','Multifamily'].includes(c)));
  const levels={'Move-in ready':0,'Light rehab':1,'Moderate rehab':2,'Heavy rehab':3};
  check('Rehab tolerance',b.rehabTolerance,d.condition,(a,c)=>a==='As-is, any condition'||(levels[a]!==undefined&&levels[c]!==undefined&&levels[c]<=levels[a]));
  check('Financing',b.financeType,d.acceptedFinance,(a,c)=>a==='Any'||c==='Any'||a===c);
  check('Closing speed',Number(b.closingDays),Number(d.closingDays),(a,c)=>a<=c);
  return {why,unknown,conflicts,eligible:conflicts.length===0,complete:conflicts.length===0&&unknown.length===0,score:why.length};
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={matchBuyer};
 if(root)root.matchBuyerCriteria=matchBuyer;
})(typeof window!=='undefined'?window:null);
