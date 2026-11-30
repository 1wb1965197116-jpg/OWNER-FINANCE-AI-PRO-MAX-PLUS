// Individual record deletion with an AI review and an explicit final choice.
const reviewDialog=document.createElement('dialog');
reviewDialog.id='deleteReview';
reviewDialog.setAttribute('aria-labelledby','deleteReviewTitle');
reviewDialog.innerHTML='<h3 id="deleteReviewTitle">Before you delete</h3><p id="deleteReviewRecord"></p><p>AI will look for a possible way to make money from this record. Nothing is sent or agreed to.</p><div id="deleteReviewAnswer" class="comparison-summary" aria-live="polite"></div><p class="muted">Deleting removes this record from this browser only. Copies and backups are not deleted.</p><div class="actions"><button type="button" class="secondary" id="deleteKeep">Keep record</button><button type="button" class="danger" id="deleteConfirm" disabled>Delete anyway</button></div>';
document.body.appendChild(reviewDialog);
const reviewAnswer=document.getElementById('deleteReviewAnswer'),reviewConfirm=document.getElementById('deleteConfirm');
let reviewSequence=0,reviewTarget=null;
async function reviewBeforeDelete(kind,id){
 const list=kind==='seller'?sellerLeads:buyerOffers,found=list.filter(x=>String(x.id)===id);
 if(found.length!==1){alert('This record cannot be safely deleted because its ID is missing or duplicated.');return}
 const record=found[0],sequence=++reviewSequence;reviewTarget={kind,id,snapshot:JSON.stringify(record)};
 document.getElementById('deleteReviewRecord').textContent=(kind==='seller'?'Seller lead: '+(record.name||'Unnamed seller'):'Buyer offer: '+(record.buyer||'Unnamed buyer'))+' | '+(record.address||'Address not recorded');
 reviewAnswer.textContent='Looking for a possible way to make money…';reviewConfirm.disabled=true;reviewDialog.showModal();
 const fields=kind==='seller'?['address','situation','price','estimatedValue','repairs','finance','timeline','notes']:['address','price','finance','proof','contingency','deadline','status','terms'];
 const facts={};for(const field of fields)if(record[field])facts[field]=record[field];
 const prompt='In plain English, suggest one realistic possible way to make money from this '+(kind==='seller'?'seller lead':'buyer offer')+' instead of deleting it. Consider a buyer match for a fee, an assignment or wholesale deal, or holding it as inventory if appropriate. Use only provided facts and label missing facts and assumptions. Do not invent buyers, contracts, fees, profits, permissions or deal ownership. Explain fees, assignments and wholesaling depend on agreements and local law and should be reviewed with a qualified professional. Give a practical next step without contacting anyone or making commitments. This is an idea, not a guarantee. Record: '+JSON.stringify(facts).slice(0,8000);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{const response=await fetch('/api/ai/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt}),signal:controller.signal}),data=await response.json();if(!response.ok)throw new Error();if(sequence===reviewSequence&&reviewDialog.open)reviewAnswer.textContent=data.answer&&data.answer!=='No text response returned.'?data.answer:'AI returned no suggestion. You can keep or delete the record.'}
 catch{if(sequence===reviewSequence&&reviewDialog.open)reviewAnswer.textContent='AI could not provide a suggestion. You can keep or delete the record.'}
 finally{clearTimeout(timer);if(sequence===reviewSequence&&reviewDialog.open)reviewConfirm.disabled=false}
}
document.getElementById('deleteKeep').onclick=()=>reviewDialog.close();
reviewDialog.addEventListener('close',()=>{reviewSequence++;reviewTarget=null});
reviewConfirm.onclick=()=>{
 if(!reviewTarget||reviewConfirm.disabled)return;
 const {kind,id,snapshot}=reviewTarget,list=kind==='seller'?sellerLeads:buyerOffers,key=kind==='seller'?CRMKEY:BUYERKEY;
 const current=list.filter(x=>String(x.id)===id);
 if(current.length!==1||JSON.stringify(current[0])!==snapshot){reviewAnswer.textContent='This record changed. Close this window and review it again.';reviewConfirm.disabled=true;return}
 let latest;try{latest=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(latest))throw new Error()}catch{reviewAnswer.textContent='Could not read saved records. Nothing was deleted.';return}
 const saved=latest.filter(x=>String(x.id)===id);
 if(saved.length!==1||JSON.stringify(saved[0])!==snapshot){reviewAnswer.textContent='Saved records changed. Reload the app and review the record again.';reviewConfirm.disabled=true;return}
 const remaining=latest.filter(x=>String(x.id)!==id);
 try{saveStore(key,remaining)}catch{reviewAnswer.textContent='Could not save the deletion. Nothing was deleted.';return}
 if(kind==='seller')sellerLeads=remaining;else buyerOffers=remaining;
 reviewDialog.close();renderAll();renderSellerHistory();renderMotivatedLeads();
};
const originalSellerRender=renderSellerCRM;
renderSellerCRM=function(){originalSellerRender();document.querySelectorAll('#sellerQueue [data-seller-log]').forEach(anchor=>{const button=document.createElement('button');button.className='textbtn';button.type='button';button.textContent='Delete';button.onclick=()=>reviewBeforeDelete('seller',anchor.dataset.sellerLog);anchor.parentNode.appendChild(button)})};
const originalBuyerRender=renderBuyerBoard;
renderBuyerBoard=function(){originalBuyerRender();const selected=document.getElementById('buyerDeal').value;const list=buyerOffers.filter(o=>!selected||o.dealId===selected).sort((a,b)=>num(b.price)-num(a.price));document.querySelectorAll('#buyerBoard .crm-card').forEach((card,i)=>{if(!list[i])return;const actions=document.createElement('div'),button=document.createElement('button');actions.className='actions';button.className='textbtn';button.type='button';button.textContent='Delete';button.onclick=()=>reviewBeforeDelete('buyer',String(list[i].id));actions.appendChild(button);card.appendChild(actions)})};
renderSellerCRM();renderBuyerBoard();
