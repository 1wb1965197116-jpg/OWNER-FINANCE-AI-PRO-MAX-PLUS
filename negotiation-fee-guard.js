'use strict';
/* Fee proposal bounds are distinct from seller prices and small-deal eligibility. */
function validateNegotiationFee({purchasePrice,fee,floorPercent}) {
 if (![purchasePrice,fee,floorPercent].every(x=>typeof x==='number'&&Number.isFinite(x)) || purchasePrice<=0 || fee<0 || floorPercent<0 || floorPercent>100) return {ok:false,reason:'missing_or_invalid_inputs'};
 // Convert to cents before comparison; round the required minimum upward.
 const priceCents=Math.round(purchasePrice*100), feeCents=Math.round(fee*100);
 const requiredCents=Math.ceil(priceCents*floorPercent/100-1e-9);
 if (!Number.isSafeInteger(priceCents)||!Number.isSafeInteger(feeCents)||!Number.isSafeInteger(requiredCents)) return {ok:false,reason:'invalid_amount'};
 return feeCents<requiredCents ? {ok:false,reason:'floor_bound_applied',minimum:requiredCents/100} : {ok:true,minimum:requiredCents/100};
}
if(typeof module!=='undefined') module.exports={validateNegotiationFee};
