'use strict';
(function(){
 function bind(){const select=document.getElementById('stateSourceSelect'),out=document.getElementById('stateSourceResults'),engine=window.OwnerFinanceStateSources;if(!select||!out||!engine)return;
  engine.all().forEach(s=>{const option=document.createElement('option');option.value=s.code;option.textContent=s.name;select.append(option)});select.value='NJ';
  function render(){const s=engine.lookup(select.value);out.replaceChildren();if(!s)return;const status=document.createElement('p');status.textContent=s.name+': '+(s.status==='partial'?'Partial official source directory. Not a complete set of state requirements.':'Official material not yet researched or obtained.');out.append(status);const disclaimer=document.createElement('p');disclaimer.textContent=s.notice;out.append(disclaimer);for(const source of s.sources){const p=document.createElement('p'),a=document.createElement('a');a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=source.label;p.append(document.createTextNode(source.category+' · Reviewed '+source.reviewed+' · '),a);out.append(p)}}
  select.addEventListener('change',render);render();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
})();
