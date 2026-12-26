'use strict';
(function(root){
 const val=v=>v==null||String(v).trim()===''?null:(Number.isFinite(Number(v))?Number(v):null);
 function estimate(d,p){const price=val(d.asking??d.price),arv=val(d.arv??d.estimatedValue),repairs=val(d.repairs),closing=val(d.closing);if(price===null||price<=0||arv===null||repairs===null||closing===null)return {profit:null,fee:null,spread:null};const spread=arv-price-repairs-closing,fee=price*p/100;return {profit:Math.min(fee,spread),fee,spread}}
 function compare(a,b,p){const x=estimate(a,p).profit,y=estimate(b,p).profit;return x===null?(y===null?0:1):y===null?-1:y-x}
 function label(f){return f===null?'Unknown':f>=25000?'At or above target':f>=10000?'At or above floor':'Below floor, still visible'}
 function scenario(d,kind,flat,percent){const existing=val(d.closing);if(existing!==null)return {...d,closing:existing};const price=val(d.asking??d.price);const amount=kind==='flat'?val(flat):kind==='percent'&&price!==null&&val(percent)!==null?price*val(percent)/100:null;return {...d,closing:amount};}
 const api={estimate,compare,label,scenario};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.ProfitRanking=api;
})(typeof window==='undefined'?globalThis:window);
