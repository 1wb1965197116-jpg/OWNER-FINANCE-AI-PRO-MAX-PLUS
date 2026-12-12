(function(root){
 'use strict';
 if(!root.document)return;
 const talk=root.document.getElementById('voiceTalk'), stop=root.document.getElementById('voiceStopCurrent'), status=root.document.getElementById('voiceControlStatus');
 const Recognition=root.SpeechRecognition||root.webkitSpeechRecognition;
 let recognizer=null, active=false, generation=0, waiting=false, speaking=false, inFlight=null, timer=null, silenceCount=0, audio=null, audioUrl=null;
 function show(message){status.textContent=message;}
 function finish(message){
  active=false;generation++;waiting=false;speaking=false;clearTimeout(timer);
  if(inFlight){inFlight.abort();inFlight=null;}
  if(recognizer){try{recognizer.abort()}catch{} recognizer=null;}
  if(audio){audio.pause();audio=null;} if(audioUrl){URL.revokeObjectURL(audioUrl);audioUrl=null;}
  if(root.speechSynthesis)root.speechSynthesis.cancel();
  talk.textContent='🎤 Talk';talk.setAttribute('aria-pressed','false');show(message);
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
 async function answer(text,id){
  waiting=true;show('Thinking…');const controller=new AbortController();inFlight=controller;
  try{
   const response=await fetch('/api/talk/answer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt:root.OwnerFinanceTarget.context()+" User question: "+text}),signal:controller.signal});
   const data=await response.json();if(!active||id!==generation)return;
   if(!response.ok||!data.answer){finish(data.error||'Answer service unavailable.');return;}
   waiting=false;speaking=true;show('Speaking answer…');
   const chunks=data.answer.match(/[\s\S]{1,1000}/g)||[];let index=0;
   const cleanup=()=>{if(audioUrl){URL.revokeObjectURL(audioUrl);audioUrl=null;}audio=null;};
   const next=async()=>{
    cleanup();if(!active||id!==generation)return;
    if(index===chunks.length){inFlight=null;speaking=false;listen(id);return;}
    const part=chunks[index++];let fallbackUsed=false;
    const fallback=()=>{if(fallbackUsed||!active||id!==generation)return;fallbackUsed=true;cleanup();show('Using device voice.');const u=new root.SpeechSynthesisUtterance(part);u.rate=.96;u.onend=next;u.onerror=()=>finish('Could not play the answer. Tap Talk to retry.');root.speechSynthesis.speak(u);};
    try{const v=await fetch('/api/talk/speech',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:part}),signal:controller.signal});if(!v.ok)throw Error('unavailable');const blob=await v.blob();if(!active||id!==generation)return;audioUrl=URL.createObjectURL(blob);audio=new Audio(audioUrl);audio.onended=next;audio.onerror=fallback;await audio.play();}catch{fallback();}
   };
   root.speechSynthesis.cancel();await next();
  }catch(error){if(active&&id===generation)finish('Answer service unavailable. Check the connection and try again.');}
 }
 talk.addEventListener('click',()=>{
  if(active){finish('Talk stopped');return;}
  if(!root.isSecureContext){show('Talk needs HTTPS and microphone permission.');return;}
  if(!Recognition||!root.speechSynthesis||!root.SpeechSynthesisUtterance){show('Talk is not supported in this browser.');return;}
  active=true;generation++;talk.textContent='🎤 Talking';talk.setAttribute('aria-pressed','true');silenceCount=0;listen(generation);
 });
 stop.addEventListener('click',()=>finish('Stopped'));
 root.addEventListener('pagehide',()=>finish('Talk stopped'));
})(window);
