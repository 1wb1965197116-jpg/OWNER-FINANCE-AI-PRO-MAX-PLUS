'use strict';
(function(root){
 const number=v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v);
 const names=['Wholesale','Rent to Own','BRRR','Fix and Flip','Owner Finance','Buy and Hold','Creative Financing (excluding Subject-To)','Cash Buyer','Barn / Outbuilding','Small 2–3 Bedroom House','Live in Main House, Rent Back House','Conversion-Ready Barn: Sell Main House'];
 function areaKey(address){
  if(typeof address!=='string')return null;
  const m=address.trim().match(/,\s*([^,]+),\s*([A-Za-z]{2})(?:\s+\d{5}(?:-\d{4})?)?\s*$/);
  return m?m[1].trim().toLowerCase().replace(/\s+/g,' ')+'|'+m[2].toUpperCase():null;
 }
 function rehabBudget(d={},areas={}){
  const override=number(d.allExitTerms?.rehabOverride), recorded=number(d.repairs), area=number((areas[areaKey(d.address)]||{}).rehab);
  if(override!==null&&override>=0)return {value:override,source:'deal override'};
  if(recorded!==null&&recorded>=0&&recorded!==70000)return {value:recorded,source:'existing deal repair amount'};
  if(area!==null&&area>=0)return {value:area,source:'entered town and state budget'};
  if(d.allExitTerms?.noDefaultRehab===true)return {value:null,source:'no repair estimate supplied; default disabled for incoming listing'};
  return {value:70000,source:'$70,000 budget-high default'};
 }
 function rehabBreakdown(d={},areas={}){
  const budget=rehabBudget(d,areas), area=areas[areaKey(d.address)]||{}, dealExpected=number(d.allExitTerms?.rehabExpectedOverride), areaExpected=number(area.rehabExpected);
  let expected=null,source='unknown';
  if(dealExpected!==null&&dealExpected>=0){expected=dealExpected;source='deal expected-work override'}
  else if(areaExpected!==null&&areaExpected>=0){expected=areaExpected;source='entered town and state expected work'}
  else if(budget.source==='$70,000 budget-high default'){expected=50000;source='William’s default planning assumption'}
  return {budget,expected,expectedSource:source,contingency:expected!==null&&expected<=budget.value?budget.value-expected:null,overBudget:expected!==null&&expected>budget.value};
 }
 function analyze(d={},fee=10,areaRates={}){
  const price=number(d.asking),arv=number(d.arv),repairs=rehabBudget(d,areaRates).value,closing=number(d.closing),rate=number(d.rate)??7,down=number(d.down),expenses=number(d.expenses),rent=number(d.rentcast?.rent?.rent),hold=number(d.holdDays),refi=number(d.refiPercent),rtoSale=number(d.rentToOwnSale),rtoMonths=number(d.rentToOwnMonths),cashSale=number(d.cashBuyerResale),years=number(d.years),terms=d.allExitTerms||{};
  const t=k=>number(terms[k]);
  const vals={price,arv,repairs,closing,rate,down,expenses,rent,hold,refi,rtoSale,rtoMonths,cashSale,years,ownerSale:t('ownerSale'),ownerDown:t('ownerDown'),ownerPayment:t('ownerPayment'),ownerMonths:t('ownerMonths'),creativeDown:t('creativeDown'),creativePayment:t('creativePayment'),creativeMonths:t('creativeMonths'),wholesaleDays:t('wholesaleDays'),cashDays:t('cashDays'),ownerDays:t('ownerDays'),creativeDays:t('creativeDays')};
  const labels={price:'purchase price',arv:'after-repair value',repairs:'rehab budget',closing:'closing costs',rate:'interest rate',down:'down payment',expenses:'monthly operating costs',rent:'area rent estimate',hold:'hold days',refi:'refinance percentage',rtoSale:'rent-to-own sale price',rtoMonths:'rent-to-own term',cashSale:'cash buyer sale price',years:'loan term',ownerSale:'owner-finance sale price',ownerDown:'buyer down payment',ownerPayment:'buyer monthly payment',ownerMonths:'payment months',creativeDown:'creative acquisition down payment',creativePayment:'creative monthly debt payment',creativeMonths:'hold months'};
  const mortgage=()=>{const principal=Math.max(0,price-down),n=years*12,r=rate/1200;return r===0?principal/n:principal*r/(1-Math.pow(1+r,-n))};
  const make=(label,req,fn,unit,why,days)=>{
   const missing=req.filter(k=>vals[k]===null||(k==='years'&&vals[k]<=0)).map(k=>labels[k]);
   const usesRehab=req.includes('repairs')||label===names[0];
   const budget=rehabBudget(d,areaRates);
   why+=usesRehab?(" Rehab used: "+(budget.value===null?"unknown ("+budget.source+")":"$"+budget.value.toLocaleString()+" total ("+budget.source+")")+". Rehab basis is the entered underwriting budget; contingency is not counted twice."):" This calculation does not use the rehab budget.";
   return {label,value:missing.length?null:fn(),unit,missing,why,days:days!=null&&days>=0?days:null};
  };
  function land(label,prefix,rate,rental=false){
   const lot=t('landLotSqft'), size=t(prefix+'Sqft'), rent=t('backRent'), expenses=t('backExpenses');
   const checks=[['lot size',lot!==null&&lot>0],['structure square footage',size!==null&&size>0],['lot and setbacks checked',terms[prefix+'Fit']==='yes'],['local zoning and approvals checked',terms[prefix+'Zoning']==='yes']];
   if(rental) checks.push(['back-house monthly rent',rent!==null&&rent>=0],['back-house monthly operating costs',expenses!==null&&expenses>=0]);
   const missing=checks.filter(x=>!x[1]).map(x=>x[0]);
   const declined=terms[prefix+'Fit']==='no'||terms[prefix+'Zoning']==='no'||(lot!==null&&size!==null&&size>lot);
   const reason=declined?'Not currently feasible based on your checks.':missing.length?'Unknown: '+missing.join(', '):null;
   const build=size!==null&&size>0?size*rate:null;
   const sale=t('houseSale'), extra=t('houseExtraCosts');
   const saleText=prefix==='house'? (sale!==null&&sale>=0&&extra!==null&&extra>=0&&price!==null&&price>=0&&build!==null&&!reason ? ' Whole-property sale price less purchase, build and entered additional costs: $'+(sale-price-build-extra).toLocaleString()+'. Not profit; excludes unentered costs.' : ' Whole-property sale scenario unknown: enter purchase price, projected sale price and additional costs, and complete checks.') : '';
   return {label,value:reason?null:(rental?rent-expenses:build),unit:rental?'estimated monthly rent less entered operating costs; not profit':'estimated construction cost only',missing:reason?[reason]:[],days:null,why:`Planning assumption: $${rate}/sq ft × ${size>0?size+' sq ft':'unknown size'} = ${build===null?'unknown build cost':'$'+build.toLocaleString()+' construction cost'}. Lot: ${lot>0?lot+' sq ft':'unknown'}. Local zoning and approval, lot size and setbacks must be checked by you. Not proof of permission or feasibility; excludes land, site work, utilities, permits, design, financing, taxes and other costs. ${rental?'Owner lives in main house; back-house rent less entered operating costs excludes financing and vacancy unless included; this is not a complete return.':''}${saleText}`};
  }
  function conversionBarn(){
   const size=t('barnSqft'),living=t('barnLivingSqft'),ready=t('barnReadyExtra'),key=areaKey(d.address),area=key&&areaRates[key]||{},costOverride=t('barnConversionCostRate'),quoteOverride=t('barnConversionQuoteRate'),areaCost=number(area.cost),areaQuote=number(area.quote),conversionRate=costOverride!==null&&costOverride>=0?costOverride:areaCost!==null&&areaCost>=0?areaCost:null,quoteRate=quoteOverride!==null&&quoteOverride>=0?quoteOverride:areaQuote!==null&&areaQuote>=0?areaQuote:null;
   const shell=size!==null&&size>0?size*150:null;
   const base=land(names[8],'barn',150);
   const missing=[];
   if(base.value===null)missing.push(...base.missing);
   if(ready===null||ready<0)missing.push('conversion-ready shell upgrade cost'); if(living===null||living<=0)missing.push('living-space conversion footprint'); if(terms.barnLayoutFit!=='yes')missing.push('two-bedroom layout fit verified by qualified professional'); if(conversionRate===null||conversionRate<0)missing.push('local conversion cost per square foot');
   if(terms.barnConversionZoning!=='yes')missing.push('living-space conversion zoning and local approvals');
   if(terms.barnReadyDesign!=='yes')missing.push('conversion-ready design verified by qualified professional');
   const no=(living!==null&&size!==null&&living>size)||terms.barnLayoutFit==='no'||terms.barnConversionZoning==='no'||terms.barnReadyDesign==='no'||base.missing.some(x=>x.startsWith('Not currently'));
   const status=no?'Not currently feasible based on your checks.':missing.length?'Unknown: '+missing.join(', '):null;
   const later=living!==null&&living>0&&size!==null&&living<=size&&conversionRate!==null&&conversionRate>=0?living*conversionRate:null;
   const fmt=n=>n===null?'unknown':'$'+n.toLocaleString();
   return {label:names[11],value:status?null:shell+ready+later,unit:'estimated shell plus later conversion cost, not profit',missing:status?[status]:[],days:null,
    why:`Rate area: ${key||'unknown; address must include town and two-letter state'}. Conversion cost rate source: ${costOverride!==null&&costOverride>=0?'deal override':conversionRate!==null?'entered area rate':'unknown'}. William quote rate source: ${quoteOverride!==null&&quoteOverride>=0?'deal override':quoteRate!==null?'entered area rate':'unknown'}. Potential selling point for the main house: a barn shell planned for possible future conversion into an open-plan two-bedroom studio, with two bedrooms, a combined kitchen, dining and living space, and a bathroom, not a promise of permission or a guaranteed sale. Shell assumption $150/sq ft × ${size>0?size+' sq ft':'unknown size'} = ${fmt(shell)}; conversion-ready upgrades = ${fmt(ready)} (enter a professional estimate); later conversion cost at ${conversionRate!==null&&conversionRate>=0?fmt(conversionRate)+'/sq ft':'unknown local rate'} × ${living>0?living+' sq ft of living space':'unknown living-space footprint'} = ${fmt(later)}; estimated total = ${status?'unknown pending checks and inputs':fmt(shell+ready+later)}. Conversion estimate is separate from the initial shell and may be paid later by a buyer. Optional offer: William can do the conversion after the buyer purchases the house, subject to agreement and required approvals. William's conversion charge: ${quoteRate!==null&&quoteRate>=0&&size!==null&&size>0?fmt(quoteRate)+' per sq ft × '+size+' sq ft barn footprint = '+fmt(quoteRate*size):'unknown; enter his per-square-foot rate and barn footprint'} (separate from estimated cost, not added to project costs). Check lot size, setbacks, structure, local zoning and all approvals before claiming conversion is possible; shell, readiness design and two-bedroom layout fit must be verified by a qualified professional; check permits and local approvals. Estimates exclude unentered site work, utilities, permit and design fees, financing, taxes and other costs; local quotes may be higher.`};
  }
  return [
   make(names[0],['price','arv','repairs','closing'],()=>Math.min(price*fee/100,arv-price-repairs-closing),'one-time','Assignment fee capped by the estimated available spread; no buyer or fee is guaranteed.',vals.wholesaleDays),
   make(names[1],['price','repairs','closing','down','rate','years','rent','expenses','rtoSale','rtoMonths'],()=>rtoSale-price-repairs-closing+(rent-expenses-mortgage())*rtoMonths,'rough cash before loan payoff','Sale spread plus estimated rent less operating costs and loan payments. Loan payoff, selling costs and taxes are not included, so this is not profit.',rtoMonths===null?null:rtoMonths*365/12),
   make(names[2],['price','arv','repairs','closing','refi'],()=>arv*refi/100-price-repairs-closing,'cash recovered / left in','Refinance proceeds less acquisition, rehab and closing costs. This is not profit; refinancing costs and remaining debt are excluded.',null),
   make(names[3],['price','arv','repairs','closing','rate','hold','down'],()=>arv-price-repairs-closing-Math.max(0,price-down)*rate/100*hold/365,'one-time','ARV less price, rehab, closing costs and estimated interest-only hold cost; excludes selling costs and taxes.',hold),
   make(names[4],['price','repairs','closing','ownerDown','ownerPayment','ownerMonths'],()=>vals.ownerDown+vals.ownerPayment*vals.ownerMonths-price-repairs-closing,'rough cash before financing costs','Buyer down payment plus payments less purchase, rehab and closing costs; financing, servicing, defaults and taxes are not included, so this is not profit.',vals.ownerDays),
   make(names[5],['price','down','rate','years','rent','expenses'],()=>rent-expenses-mortgage(),'per month','Area rent estimate less entered operating costs and estimated principal and interest; excludes unentered expenses.',null),
   make(names[6],['rent','expenses','creativePayment'],()=>rent-expenses-vals.creativePayment,'per month','Area rent less operating costs and entered monthly loan payment; excludes unentered costs and upfront cash. This is separate from the dedicated Subject-To scenario.',vals.creativeDays),
   make(names[7],['price','repairs','closing','cashSale'],()=>cashSale-price-repairs-closing,'one-time','Cash buyer sale price less purchase, rehab and closing costs; excludes unentered costs and a buyer is not guaranteed.',vals.cashDays),
   {...land(names[8],'barn',150),why:land(names[8],'barn',150).why+' This calculation does not use the rehab budget.'},
   {...land(names[9],'house',350),why:land(names[9],'house',350).why+' This calculation does not use the rehab budget.'},
   {...land(names[10],'house',350,true),why:land(names[10],'house',350,true).why+' This calculation does not use the rehab budget.'},
   {...conversionBarn(),why:conversionBarn().why+' This calculation does not use the rehab budget.'}
  ];
 }
 const api={analyze,names,areaKey,rehabBudget,rehabBreakdown};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.AllExits=api;
})(typeof window==='undefined'?globalThis:window);+budget.value.toLocaleString()+' total ('+budget.source+')')+'. Rehab basis is the entered underwriting budget; contingency is not counted twice.':' This calculation does not use the rehab budget.';
   return {label,value:missing.length?null:fn(),unit,missing,why,days:days!=null&&days>=0?days:null};
  };
  function land(label,prefix,rate,rental=false){
   const lot=t('landLotSqft'), size=t(prefix+'Sqft'), rent=t('backRent'), expenses=t('backExpenses');
   const checks=[['lot size',lot!==null&&lot>0],['structure square footage',size!==null&&size>0],['lot and setbacks checked',terms[prefix+'Fit']==='yes'],['local zoning and approvals checked',terms[prefix+'Zoning']==='yes']];
   if(rental) checks.push(['back-house monthly rent',rent!==null&&rent>=0],['back-house monthly operating costs',expenses!==null&&expenses>=0]);
   const missing=checks.filter(x=>!x[1]).map(x=>x[0]);
   const declined=terms[prefix+'Fit']==='no'||terms[prefix+'Zoning']==='no'||(lot!==null&&size!==null&&size>lot);
   const reason=declined?'Not currently feasible based on your checks.':missing.length?'Unknown: '+missing.join(', '):null;
   const build=size!==null&&size>0?size*rate:null;
   const sale=t('houseSale'), extra=t('houseExtraCosts');
   const saleText=prefix==='house'? (sale!==null&&sale>=0&&extra!==null&&extra>=0&&price!==null&&price>=0&&build!==null&&!reason ? ' Whole-property sale price less purchase, build and entered additional costs: $'+(sale-price-build-extra).toLocaleString()+'. Not profit; excludes unentered costs.' : ' Whole-property sale scenario unknown: enter purchase price, projected sale price and additional costs, and complete checks.') : '';
   return {label,value:reason?null:(rental?rent-expenses:build),unit:rental?'estimated monthly rent less entered operating costs; not profit':'estimated construction cost only',missing:reason?[reason]:[],days:null,why:`Planning assumption: $${rate}/sq ft × ${size>0?size+' sq ft':'unknown size'} = ${build===null?'unknown build cost':'$'+build.toLocaleString()+' construction cost'}. Lot: ${lot>0?lot+' sq ft':'unknown'}. Local zoning and approval, lot size and setbacks must be checked by you. Not proof of permission or feasibility; excludes land, site work, utilities, permits, design, financing, taxes and other costs. ${rental?'Owner lives in main house; back-house rent less entered operating costs excludes financing and vacancy unless included; this is not a complete return.':''}${saleText}`};
  }
  function conversionBarn(){
   const size=t('barnSqft'),living=t('barnLivingSqft'),ready=t('barnReadyExtra'),key=areaKey(d.address),area=key&&areaRates[key]||{},costOverride=t('barnConversionCostRate'),quoteOverride=t('barnConversionQuoteRate'),areaCost=number(area.cost),areaQuote=number(area.quote),conversionRate=costOverride!==null&&costOverride>=0?costOverride:areaCost!==null&&areaCost>=0?areaCost:null,quoteRate=quoteOverride!==null&&quoteOverride>=0?quoteOverride:areaQuote!==null&&areaQuote>=0?areaQuote:null;
   const shell=size!==null&&size>0?size*150:null;
   const base=land(names[8],'barn',150);
   const missing=[];
   if(base.value===null)missing.push(...base.missing);
   if(ready===null||ready<0)missing.push('conversion-ready shell upgrade cost'); if(living===null||living<=0)missing.push('living-space conversion footprint'); if(terms.barnLayoutFit!=='yes')missing.push('two-bedroom layout fit verified by qualified professional'); if(conversionRate===null||conversionRate<0)missing.push('local conversion cost per square foot');
   if(terms.barnConversionZoning!=='yes')missing.push('living-space conversion zoning and local approvals');
   if(terms.barnReadyDesign!=='yes')missing.push('conversion-ready design verified by qualified professional');
   const no=(living!==null&&size!==null&&living>size)||terms.barnLayoutFit==='no'||terms.barnConversionZoning==='no'||terms.barnReadyDesign==='no'||base.missing.some(x=>x.startsWith('Not currently'));
   const status=no?'Not currently feasible based on your checks.':missing.length?'Unknown: '+missing.join(', '):null;
   const later=living!==null&&living>0&&size!==null&&living<=size&&conversionRate!==null&&conversionRate>=0?living*conversionRate:null;
   const fmt=n=>n===null?'unknown':'$'+n.toLocaleString();
   return {label:names[11],value:status?null:shell+ready+later,unit:'estimated shell plus later conversion cost, not profit',missing:status?[status]:[],days:null,
    why:`Rate area: ${key||'unknown; address must include town and two-letter state'}. Conversion cost rate source: ${costOverride!==null&&costOverride>=0?'deal override':conversionRate!==null?'entered area rate':'unknown'}. William quote rate source: ${quoteOverride!==null&&quoteOverride>=0?'deal override':quoteRate!==null?'entered area rate':'unknown'}. Potential selling point for the main house: a barn shell planned for possible future conversion into an open-plan two-bedroom studio, with two bedrooms, a combined kitchen, dining and living space, and a bathroom, not a promise of permission or a guaranteed sale. Shell assumption $150/sq ft × ${size>0?size+' sq ft':'unknown size'} = ${fmt(shell)}; conversion-ready upgrades = ${fmt(ready)} (enter a professional estimate); later conversion cost at ${conversionRate!==null&&conversionRate>=0?fmt(conversionRate)+'/sq ft':'unknown local rate'} × ${living>0?living+' sq ft of living space':'unknown living-space footprint'} = ${fmt(later)}; estimated total = ${status?'unknown pending checks and inputs':fmt(shell+ready+later)}. Conversion estimate is separate from the initial shell and may be paid later by a buyer. Optional offer: William can do the conversion after the buyer purchases the house, subject to agreement and required approvals. William's conversion charge: ${quoteRate!==null&&quoteRate>=0&&size!==null&&size>0?fmt(quoteRate)+' per sq ft × '+size+' sq ft barn footprint = '+fmt(quoteRate*size):'unknown; enter his per-square-foot rate and barn footprint'} (separate from estimated cost, not added to project costs). Check lot size, setbacks, structure, local zoning and all approvals before claiming conversion is possible; shell, readiness design and two-bedroom layout fit must be verified by a qualified professional; check permits and local approvals. Estimates exclude unentered site work, utilities, permit and design fees, financing, taxes and other costs; local quotes may be higher.`};
  }
  return [
   make(names[0],['price','arv','repairs','closing'],()=>Math.min(price*fee/100,arv-price-repairs-closing),'one-time','Assignment fee capped by the estimated available spread; no buyer or fee is guaranteed.',vals.wholesaleDays),
   make(names[1],['price','repairs','closing','down','rate','years','rent','expenses','rtoSale','rtoMonths'],()=>rtoSale-price-repairs-closing+(rent-expenses-mortgage())*rtoMonths,'rough cash before loan payoff','Sale spread plus estimated rent less operating costs and loan payments. Loan payoff, selling costs and taxes are not included, so this is not profit.',rtoMonths===null?null:rtoMonths*365/12),
   make(names[2],['price','arv','repairs','closing','refi'],()=>arv*refi/100-price-repairs-closing,'cash recovered / left in','Refinance proceeds less acquisition, rehab and closing costs. This is not profit; refinancing costs and remaining debt are excluded.',null),
   make(names[3],['price','arv','repairs','closing','rate','hold','down'],()=>arv-price-repairs-closing-Math.max(0,price-down)*rate/100*hold/365,'one-time','ARV less price, rehab, closing costs and estimated interest-only hold cost; excludes selling costs and taxes.',hold),
   make(names[4],['price','repairs','closing','ownerDown','ownerPayment','ownerMonths'],()=>vals.ownerDown+vals.ownerPayment*vals.ownerMonths-price-repairs-closing,'rough cash before financing costs','Buyer down payment plus payments less purchase, rehab and closing costs; financing, servicing, defaults and taxes are not included, so this is not profit.',vals.ownerDays),
   make(names[5],['price','down','rate','years','rent','expenses'],()=>rent-expenses-mortgage(),'per month','Area rent estimate less entered operating costs and estimated principal and interest; excludes unentered expenses.',null),
   make(names[6],['rent','expenses','creativePayment'],()=>rent-expenses-vals.creativePayment,'per month','Area rent less operating costs and entered monthly loan payment; excludes unentered costs and upfront cash. This is separate from the dedicated Subject-To scenario.',vals.creativeDays),
   make(names[7],['price','repairs','closing','cashSale'],()=>cashSale-price-repairs-closing,'one-time','Cash buyer sale price less purchase, rehab and closing costs; excludes unentered costs and a buyer is not guaranteed.',vals.cashDays),
   {...land(names[8],'barn',150),why:land(names[8],'barn',150).why+' This calculation does not use the rehab budget.'},
   {...land(names[9],'house',350),why:land(names[9],'house',350).why+' This calculation does not use the rehab budget.'},
   {...land(names[10],'house',350,true),why:land(names[10],'house',350,true).why+' This calculation does not use the rehab budget.'},
   {...conversionBarn(),why:conversionBarn().why+' This calculation does not use the rehab budget.'}
  ];
 }
 const api={analyze,names,areaKey,rehabBudget,rehabBreakdown};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.AllExits=api;
})(typeof window==='undefined'?globalThis:window);