'use strict';
module.exports=async function locate(bytes){
 const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
 const doc=await pdfjs.getDocument({data:new Uint8Array(bytes),useSystemFonts:true}).promise;
 if(doc.numPages>100)throw Error('Too many pages');
 const suggestions=[];let skippedPages=0;
 try { for(let n=1;n<=doc.numPages;n++){
  const page=await doc.getPage(n),v=page.view,ops=await page.getOperatorList();
  if(page.rotate%360!==0||v[0]!==0||v[1]!==0||ops.fnArray.includes(pdfjs.OPS.transform)){skippedPages++;continue}
  const lines=[];
  for(let i=0;i<ops.fnArray.length;i++)if(ops.fnArray[i]===pdfjs.OPS.constructPath&&[pdfjs.OPS.stroke,pdfjs.OPS.closeStroke].includes(ops.fnArray[i+1])||ops.fnArray[i]===pdfjs.OPS.constructPath&&[pdfjs.OPS.stroke,pdfjs.OPS.closeStroke].includes(ops.fnArray[i+2])){
   const [k,a]=ops.argsArray[i];if(k.length===2&&k[0]===pdfjs.OPS.moveTo&&k[1]===pdfjs.OPS.lineTo&&a.length===4){const [x,y,x2,y2]=a;if(Math.abs(y-y2)<0.2&&x2-x>=80&&x>=0&&x2<=v[2]&&y>=24&&y<=v[3])lines.push({x,y,w:x2-x})}
  }
  const texts=(await page.getTextContent()).items.filter(t=>t.str&&/\bsignature\b/i.test(t.str)&&!/\bdate\b/i.test(t.str));
  for(const t of texts){const label=t.str.trim().slice(0,120);if(!/\b(homeowner|contractor|buyer|seller|owner|purchaser|borrower|lender|witness|agent|tenant|landlord)\b/i.test(label))continue;
   const tx=t.transform[4],ty=t.transform[5];const matches=lines.filter(l=>ty<l.y&&l.y-ty<=35&&Math.abs(tx-l.x)<=20);
   if(matches.length!==1)continue;const l=matches[0];if(texts.filter(o=>o.transform[5]<l.y&&l.y-o.transform[5]<=35&&Math.abs(o.transform[4]-l.x)<=20).length!==1)continue;
   const x=Math.round(l.x),width=Math.floor(l.w),height=24,y=Math.round(v[3]-l.y-height);if(x>=0&&y>=0&&x+width<=v[2]&&y+height<=v[3])suggestions.push({label,page:n,x,y,width,height});
  }
 }return {suggestions,skippedPages};}finally{await doc.destroy()}
};
