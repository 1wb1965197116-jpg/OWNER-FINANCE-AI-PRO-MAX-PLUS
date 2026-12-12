const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const tick=()=>new Promise(r=>setImmediate(r));
function setup(mode='ok'){
 const buttons={},recognizers=[],spoken=[],audios=[],requests=[];
 for(const id of ['voiceTalk','voiceStopCurrent','voiceControlStatus'])buttons[id]={textContent:'',setAttribute(){},addEventListener(event,fn){this[event]=fn}};
 function Recognition(){recognizers.push(this);this.start=()=>{};this.abort=()=>{}}
 function Audio(url){this.url=url;this.setAttribute=()=>{};this.pause=()=>{this.paused=true};let plays=0;this.play=()=>{plays++;return mode==='blocked'&&plays===2?Promise.reject(Object.assign(new Error('blocked'),{name:'NotAllowedError'})):Promise.resolve()};audios.push(this)}
 buttons.voiceControlStatus.insertAdjacentElement=(where,el)=>{buttons.retry=el};const w={document:{getElementById:id=>buttons[id],createElement:()=>({remove(){},onclick:null})},SpeechRecognition:Recognition,isSecureContext:true,OwnerFinanceTarget:{context:()=>''},addEventListener(){},speechSynthesis:{cancel(){},speak:u=>spoken.push(u)},SpeechSynthesisUtterance:function(t){this.text=t}};
 const fetch=async(url,opts)=>{requests.push([url,opts]);if(url.endsWith('answer'))return {ok:true,json:async()=>({answer:'x'.repeat(1500)})}; if(mode==='fail')return {ok:false};return {ok:true,blob:async()=>({})}};
 vm.runInNewContext(fs.readFileSync('talk-mode.js','utf8'),{window:w,fetch,Audio,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},AbortController,setTimeout,clearTimeout});
 const start=async()=>{buttons.voiceTalk.click();let rec=recognizers[0];rec.onresult({resultIndex:0,results:[Object.assign([{transcript:'hello'}],{isFinal:true})]});rec.onend();await tick()};return {buttons,recognizers,spoken,audios,requests,start};
}
test('long response plays all chunks then resumes listening',async()=>{const x=setup();await x.start();assert.equal(x.audios.length,1);x.audios[0].onended();await tick();assert.equal(x.audios.length,1);x.audios[0].onended();await tick();assert.equal(x.recognizers.length,2);const chunks=x.requests.filter(r=>r[0].endsWith('speech')).map(r=>JSON.parse(r[1].body).text);assert.equal(chunks.join(''),'x'.repeat(1500))});
test('failure falls back to device, and stopping cancels playback',async()=>{const x=setup('fail');await x.start();assert.equal(x.spoken[0].text.length,1000);x.spoken[0].onend();await tick();assert.equal(x.spoken[1].text.length,500);x.buttons.voiceStopCurrent.click();x.spoken[1].onend();await tick();assert.equal(x.recognizers.length,1);const y=setup();await y.start();y.buttons.voiceStopCurrent.click();assert.equal(y.audios[0].paused,true);y.audios[0].onended();await tick();assert.equal(y.audios.length,1)});

test('blocked autoplay offers a gesture retry and does not call device voice',async()=>{const x=setup('blocked');await x.start();assert.match(x.buttons.voiceControlStatus.textContent,/Tap Play George/);assert.equal(x.spoken.length,0);x.buttons.retry.onclick();await tick();assert.match(x.buttons.voiceControlStatus.textContent,/Speaking with George/);x.audios[0].onended();await tick();assert.equal(x.audios.length,1)});
