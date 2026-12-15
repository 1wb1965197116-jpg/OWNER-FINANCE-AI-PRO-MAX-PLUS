(function(root){
 'use strict';
 if(!root.document)return;
 const talk=root.document.getElementById('voiceTalk'), stop=root.document.getElementById('voiceStopCurrent'), status=root.document.getElementById('voiceControlStatus');
 const picker=root.document.getElementById('talkVoice'), voiceInfo=root.document.getElementById('talkVoiceInfo');
 const george='JBFqnCBsd6RMkjVDRZzb', storageKey='ownerFinanceTalkVoice';
 function saved(){try{return root.localStorage.getItem(storageKey)||'device'}catch{return 'device'}}
 if(picker){
  picker.value=saved();if(!picker.value)picker.value='device';
  picker.addEventListener('change',()=>{try{root.localStorage.setItem(storageKey,picker.value)}catch{}});
  voiceInfo.textContent='Device voice is free. George needs ElevenLabs; device voice is the fallback.';
 }
 const Recognition=root.SpeechRecognition||root.webkitSpeechRecognition;
 let history=[]; let recognizer=null, active=false, generation=0, waiting=false, speaking=false, inFlight=null, timer=null, silenceCount=0, audio=null, audioUrl=null, retryButton=null;
 const silence='data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
 function removeRetry(){if(retryButton){retryButton.remove();retryButton=null;}}
 function unlockAudio(){if(!audio){audio=new Audio();audio.setAttribute('playsinline','');}audio.src=silence;try{const p=audio.play();if(p&&p.catch)p.catch(()=>{});}catch{}}
 function show(message){status.textContent=message;}
 function finish(message){
  active=false;generation++;waiting=false;speaking=false;clearTimeout(timer);
  if(inFlight){inFlight.abort();inFlight=null;}
  if(recognizer){try{recognizer.abort()}catch{} recognizer=null;}
  removeRetry();if(audio){audio.pause();audio=null;} if(audioUrl){URL.revokeObjectURL(audioUrl);audioUrl=null;}
  if(root.speechSynthesis)root.speechSynthesis.cancel();
  history=[];talk.textContent='🎤 Talk';talk.setAttribute('aria-pressed','false');show(message);
 }
 function listen(id){
  if(!active||id!==generation)return;
  const r=new Recognition();recognizer=r;r.continuous=false;r.interimResults=true;r.lang='en-US';let finalText='';let hadResult=false;let failed=false;
  r.onstart=()=>{if(active&&id===generation)show('Listening. Speak now.');};
  r.onresult=event=>{
   if(!active||id!==generation)return;
   let interim=''; for(let i=event.resultIndex;i<event.results.length;i++){const result=event.results[i];if(result.isFinal)finalText+=result[0].transcript+' ';else interim+=result[0].transcript;}
   if(finalText.trim()||interim.trim()){hadResult=true;silenceCount=0;show('Heard: '+(finalText+interim).trim());}
  };
  r.onerror=event=>{
   if(!active||id!==generation)return;
   if(event.error==='no-speech'){show('Could not hear you. Speak again.');return;}
   failed=true;
   if(event.error==='not-allowed'||event.error==='service-not-allowed')finish('Microphone or speech permission denied. Allow microphone in Safari settings.');
   else finish('Cannot hear you: '+(event.error||'recognition unavailable')+'. Tap Talk to retry.');
  };
  r.onend=()=>{
   if(!active||id!==generation||failed||waiting||speaking)return;
   const text=finalText.trim();
   if(text){answer(text,id);return;}
   silenceCount++;show(hadResult?'Could not finish hearing you. Speak again.':'Could not hear you. Speak again.');
   if(silenceCount>=3){finish('Cannot hear you. Check your microphone and tap Talk to retry.');return;}
   timer=setTimeout(()=>listen(id),400);
  };
  try{r.start();show('Requesting microphone permission…');}catch{finish('Cannot start microphone. Check Safari permissions and tap Talk again.');}
 }
 function pageGuide(){
  const nav=Array.from(root.document.querySelectorAll?root.document.querySelectorAll('#nav [data-view]'):[]).map(e=>e.textContent.trim()).filter(Boolean);
  const view=root.document.querySelector?root.document.querySelector('.view.active'):null;
  const controls=view?Array.from(view.querySelectorAll('h2,h3,h4,button,label')).filter(e=>e.getClientRects().length&&!e.closest('[hidden],.hidden')).map(e=>e.textContent.trim().replace(/\s+/g,' ')).filter(Boolean).slice(0,100):[];
  return 'App navigation: '+nav.join(' | ')+'\nCurrent page: '+(root.document.getElementById('pageTitle')?.textContent||'unknown')+'\nVisible headings and controls: '+controls.join(' | ');
 }
 async function answer(text,id){
  waiting=true;show('Thinking…');const controller=new AbortController();inFlight=controller;
  try{
   const response=await fetch('/api/talk/answer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt:(pageGuide()+"\nRecent conversation: "+JSON.stringify(history)+"\nUser question: "+text).slice(0,12000)}),signal:controller.signal});
   const data=await response.json();if(!active||id!==generation)return;
   if(!response.ok||!data.answer){show(data.error||'The AI question service is unavailable.');waiting=false;timer=setTimeout(()=>listen(id),1500);return;}
   history.push({user:text.slice(0,800),assistant:data.answer.slice(0,1200)});history=history.slice(-5);
   const transcript=root.document.getElementById('talkTranscript');if(transcript)transcript.textContent='You: '+text+'\nAssistant: '+data.answer;
   waiting=false;speaking=true;show('Speaking answer…');
   const chunks=data.answer.match(/[\s\S]{1,1000}/g)||[];let index=0;
   const cleanup=()=>{removeRetry();if(audioUrl){URL.revokeObjectURL(audioUrl);audioUrl=null;}};
   const next=async()=>{
    cleanup();if(!active||id!==generation)return;
    if(index===chunks.length){inFlight=null;speaking=false;listen(id);return;}
    const part=chunks[index++];let fallbackUsed=false;const voiceId=picker?picker.value:george;const voiceName=picker&&picker.selectedOptions&&picker.selectedOptions[0]?picker.selectedOptions[0].textContent:'George';
    const fallback=()=>{if(fallbackUsed||!active||id!==generation)return;fallbackUsed=true;cleanup();if(audio)audio.pause();if(!status.textContent.includes('using device voice'))show('Using device voice.');const u=new root.SpeechSynthesisUtterance(part);u.rate=.96;u.onend=next;u.onerror=()=>finish('Could not play the answer. Tap Talk to retry.');root.speechSynthesis.speak(u);};
    if(voiceId==='device'){show('Using device voice.');fallback();return;}
    try{const v=await fetch('/api/talk/speech',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:part}),signal:controller.signal});if(!v.ok){show(voiceName+' request failed; using device voice.');fallback();return;}const blob=await v.blob();if(!active||id!==generation)return;audioUrl=URL.createObjectURL(blob);if(!audio){audio=new Audio();audio.setAttribute('playsinline','');}audio.src=audioUrl;audio.onended=next;audio.onerror=()=>{show(voiceName+' audio could not play; using device voice.');fallback();};try{await audio.play();if(active&&id===generation)show('Speaking with '+voiceName+'.');}catch(e){if(e&&e.name==='NotAllowedError'&&active&&id===generation){show('Tap Play '+voiceName+' to allow audio.');retryButton=root.document.createElement('button');retryButton.type='button';retryButton.textContent='▶ Play '+voiceName;retryButton.onclick=()=>{removeRetry();audio.play().then(()=>{if(active&&id===generation)show('Speaking with '+voiceName+'.');}).catch(()=>{show(voiceName+' playback blocked; using device voice.');fallback();});};status.insertAdjacentElement('afterend',retryButton);}else{show(voiceName+' audio could not play; using device voice.');fallback();}}}catch{if(active&&id===generation){show(voiceName+' request failed; using device voice.');fallback();}}
   };
   root.speechSynthesis.cancel();await next();
  }catch(error){if(active&&id===generation)finish('Answer service unavailable. Check the connection and try again.');}
 }
 talk.addEventListener('click',()=>{
  if(active){finish('Talk stopped');return;}
  if(!root.isSecureContext){show('Talk needs HTTPS and microphone permission.');return;}
  if(!Recognition||!root.speechSynthesis||!root.SpeechSynthesisUtterance){show('Talk is not supported in this browser.');return;}
  unlockAudio();active=true;generation++;talk.textContent='🎤 Talking';talk.setAttribute('aria-pressed','true');silenceCount=0;listen(generation);
 });
 stop.addEventListener('click',()=>finish('Stopped'));
 root.addEventListener('pagehide',()=>finish('Talk stopped'));
})(window);
