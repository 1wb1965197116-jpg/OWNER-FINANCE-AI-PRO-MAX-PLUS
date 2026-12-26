(function(root){
 'use strict';
 const doc=root.document;if(!doc)return;
 const toggle=doc.getElementById('voiceToggle'),panel=doc.getElementById('voicePanel'),picker=doc.getElementById('talkVoice'),name=doc.getElementById('voiceName'),chevron=doc.getElementById('voiceChevron');
 if(!toggle||!panel||!picker)return;
 const key='ownerFinanceVoicePanelOpen';let open=false;
 try{open=root.localStorage.getItem(key)==='true'}catch{}
 function render(){panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));chevron.textContent=open?'▴':'▾';const option=picker.options[picker.selectedIndex];name.textContent=option?option.textContent:'Voice'}
 function setOpen(value){open=value;try{root.localStorage.setItem(key,String(open))}catch{}render()}
 toggle.addEventListener('click',()=>setOpen(!open));root.addEventListener('ofpm:voice-panel',e=>setOpen(!!e.detail.open));
 picker.addEventListener('change',render);render();
})(window);
