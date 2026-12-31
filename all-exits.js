'use strict';
(function(root){
 const number=v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v);
 const names=['Wholesale','Rent to Own','BRRR','Fix and Flip','Owner Finance','Buy and Hold','Creative Financing & Subject-To','Cash Buyer'];
 function analyze(d={},fee=10){
  const price=number(d.asking),arv=number(d.arv),repairs=number(d.repairs)??70000,closing=number(d.closing),rate=number(d.rate)??7,down=number(d.down),expenses=number(d.expenses),rent=number(d.rentcast?.rent?.rent),hold=number(d.holdDays),refi=number(d.refiPercent),rtoSale=number(d.rentToOwnSale),rtoMonths=number(d.rentToOwnMonths),cashSale=number(d.cashBuyerResale),years=number(d.years),terms=d.allExitTerms||{};
  const t=k=>number(terms[k]);
  const vals={price,arv,repairs,closing,rate,down,expenses,rent,hold,refi,rtoSale,rtoMonths,cashSale,years,ownerSale:t('ownerSale'),ownerDown:t('ownerDown'),ownerPayment:t('ownerPayment'),ownerMonths:t('ownerMonths'),creativeDown:t('creativeDown'),creativePayment:t('creativePayment'),creativeMonths:t('creativeMonths'),wholesaleDays:t('wholesaleDays'),cashDays:t('cashDays'),ownerDays:t('ownerDays'),creativeDays:t('creativeDays')};
  const labels={price:'purchase price',arv:'after-repair value',repairs:'rehab budget',closing:'closing costs',rate:'interest rate',down:'down payment',expenses:'monthly operating costs',rent:'area rent estimate',hold:'hold days',refi:'refinance percentage',rtoSale:'rent-to-own sale price',rtoMonths:'rent-to-own term',cashSale:'cash buyer sale price',years:'loan term',ownerSale:'owner-finance sale price',ownerDown:'buyer down payment',ownerPayment:'buyer monthly payment',ownerMonths:'payment months',creativeDown:'creative acquisition down payment',creativePayment:'creative monthly debt payment',creativeMonths:'hold months'};
  const mortgage=()=>{const principal=Math.max(0,price-down),n=years*12,r=rate/1200;return r===0?principal/n:principal*r/(1-Math.pow(1+r,-n))};
  const make=(label,req,fn,unit,why,days)=>{const missing=req.filter(k=>vals[k]===null||(k==='years'&&vals[k]<=0)).map(k=>labels[k]);return {label,value:missing.length?null:fn(),unit,missing,why,days:days!=null&&days>=0?days:null}};
  return [
   make(names[0],['price','arv','closing'],()=>Math.min(price*fee/100,arv-price-repairs-closing),'one-time','Assignment fee capped by the estimated available spread; no buyer or fee is guaranteed.',vals.wholesaleDays),
   make(names[1],['price','repairs','closing','down','rate','years','rent','expenses','rtoSale','rtoMonths'],()=>rtoSale-price-repairs-closing+(rent-expenses-mortgage())*rtoMonths,'rough cash before loan payoff','Sale spread plus estimated rent less operating costs and loan payments. Loan payoff, selling costs and taxes are not included, so this is not profit.',rtoMonths===null?null:rtoMonths*365/12),
   make(names[2],['price','arv','repairs','closing','refi'],()=>arv*refi/100-price-repairs-closing,'cash recovered / left in','Refinance proceeds less acquisition, rehab and closing costs. This is not profit; refinancing costs and remaining debt are excluded.',null),
   make(names[3],['price','arv','repairs','closing','rate','hold','down'],()=>arv-price-repairs-closing-Math.max(0,price-down)*rate/100*hold/365,'one-time','ARV less price, rehab, closing costs and estimated interest-only hold cost; excludes selling costs and taxes.',hold),
   make(names[4],['price','repairs','closing','ownerDown','ownerPayment','ownerMonths'],()=>vals.ownerDown+vals.ownerPayment*vals.ownerMonths-price-repairs-closing,'rough cash before financing costs','Buyer down payment plus payments less purchase, rehab and closing costs; financing, servicing, defaults and taxes are not included, so this is not profit.',vals.ownerDays),
   make(names[5],['price','down','rate','years','rent','expenses'],()=>rent-expenses-mortgage(),'per month','Area rent estimate less entered operating costs and estimated principal and interest; excludes unentered expenses.',null),
   make(names[6],['rent','expenses','creativePayment'],()=>rent-expenses-vals.creativePayment,'per month','Area rent less operating costs and entered monthly loan payment; excludes unentered costs and upfront cash. Subject-to requires loan and insurance review.',vals.creativeDays),
   make(names[7],['price','repairs','closing','cashSale'],()=>cashSale-price-repairs-closing,'one-time','Cash buyer sale price less purchase, rehab and closing costs; excludes unentered costs and a buyer is not guaranteed.',vals.cashDays)
  ];
 }
 const api={analyze,names};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.AllExits=api;
})(typeof window==='undefined'?globalThis:window);
