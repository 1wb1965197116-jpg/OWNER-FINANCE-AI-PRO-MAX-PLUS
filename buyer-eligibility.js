'use strict';
const DOCUMENTED_OPT_IN='Yes — documented opt-in';
function findEligibleBuyer(buyers,buyerId){
 if(!Array.isArray(buyers)||typeof buyerId!=='string'||!buyerId)return null;
 const matches=buyers.filter(b=>b&&typeof b==='object'&&!Array.isArray(b)&&b.id===buyerId);
 if(matches.length!==1)return null;
 const buyer=matches[0];
 if(buyer.status!=='Active'||buyer.permission!==DOCUMENTED_OPT_IN)return null;
 return buyer;
}
module.exports={DOCUMENTED_OPT_IN,findEligibleBuyer};
