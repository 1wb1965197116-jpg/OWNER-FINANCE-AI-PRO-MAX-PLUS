"use strict";
(function(root){
 const labels={asking:"Asking price",arv:"Estimated ARV",repairs:"Repair budget",down:"Down payment",rate:"Interest rate",years:"Amortization term",rent:"Monthly rent",expenses:"Monthly operating expenses",closing:"Acquisition closing costs"};
 const n=v=>v===null||v===undefined||String(v).trim()===""?null:(Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null);
 function payment(p,r,m){if(!(p>0)||!(m>0)||r===null)return null;const x=r/1200;return x===0?p/m:p*x/(1-Math.pow(1+x,-m))}
 function analyzeDeal(d={}){
  const v={};for(const k of Object.keys(labels))v[k]=n(d[k]);
  const missingInputs=Object.keys(labels).filter(k=>v[k]===null).map(k=>labels[k]);
  const strategy=String(d.strategy||"").toLowerCase(),cash=strategy==="cash purchase";
  let debt=null,loan=null,noi=null,flow=null,dscr=null,cashRequired=null;
  if(v.rent!==null&&v.expenses!==null)noi=v.rent-v.expenses;
  if(cash){debt=0;loan=0}else if(v.asking!==null&&v.down!==null&&v.rate!==null&&v.years!==null){loan=Math.max(0,v.asking-v.down);debt=payment(loan,v.rate,v.years*12)}
  if(noi!==null&&debt!==null)flow=noi-debt;
  if(noi!==null&&debt!==null&&debt>0)dscr=noi/debt;
  if(v.asking!==null&&v.repairs!==null&&v.closing!==null&&(cash||v.down!==null))cashRequired=(cash?v.asking:v.down)+v.repairs+v.closing;
  const spread=v.arv!==null&&v.asking!==null&&v.repairs!==null&&v.closing!==null?v.arv-v.asking-v.repairs-v.closing:null;
  const flags=[],penalties=[];
  if(flow!==null&&flow<0){flags.push("Negative monthly cash flow based on entered figures");penalties.push(35)}
  if(dscr!==null&&dscr<1){flags.push("DSCR below 1.00: entered NOI does not cover estimated principal and interest");penalties.push(30)}
  else if(dscr!==null&&dscr<1.2){flags.push("DSCR below 1.20: limited debt-service cushion");penalties.push(15)}
  if(spread!==null&&spread<0){flags.push("Negative pre-sale exit spread before selling and holding costs");penalties.push(30)}
  if(v.asking>0&&v.repairs!==null&&v.repairs/v.asking>.25){flags.push("Repair budget exceeds 25% of asking price; validate scope and contingency");penalties.push(10)}
  if(n(d.balloon)!==null&&n(d.balloon)>0&&n(d.balloon)<5){flags.push("Balloon maturity inside five years: document a payoff or refinance plan");penalties.push(15);missingInputs.push("Balloon repayment plan")}
  if(strategy.includes("subject-to")){flags.push("Subject-to: legal review needed for due-on-sale, servicing, insurance and title risks");penalties.push(10)}
  if(!d.address)flags.push("Property address missing");
  const required=["asking","repairs","rent","expenses"];if(!cash)required.push("down","rate","years");required.push("arv");
  const financialMissing=required.filter(k=>v[k]===null);
  const completenessPercent=Math.round((Object.keys(labels).length-Object.keys(labels).filter(k=>v[k]===null).length)/Object.keys(labels).length*100);
  const riskScore=Math.min(100,penalties.reduce((s,x)=>s+x,0));
  const riskLevel=financialMissing.length>=4&&riskScore===0?"unknown":riskScore>=30?"high":riskScore>=10?"medium":"low";
  return {riskScore,riskLevel,monthlyNOI:noi,monthlyDebtService:debt,monthlyCashflow:flow,dscr,cashRequired,loanAmount:loan,preSaleExitSpread:spread,missingInputs:[...new Set(missingInputs)],flags,completenessPercent,source:"Deterministic rules using only saved property inputs",disclaimer:"Screening aid only. Pre-sale exit spread is not net profit; it excludes selling costs, taxes, holding costs and unentered items. Not a buy recommendation, appraisal, financing approval or legal/tax advice."};
 }
 function rankDeals(deals){const order={high:0,medium:1,unknown:2,low:3};return (Array.isArray(deals)?deals:[]).filter(Boolean).map(deal=>({deal,analysis:analyzeDeal(deal)})).sort((a,b)=>order[a.analysis.riskLevel]-order[b.analysis.riskLevel]||b.analysis.riskScore-a.analysis.riskScore||b.analysis.completenessPercent-a.analysis.completenessPercent)}
 const api={analyzeDeal,rankDeals};if(typeof module!=="undefined"&&module.exports)module.exports=api;if(root)root.OwnerFinanceRisk=api;
})(typeof window!=="undefined"?window:globalThis);
