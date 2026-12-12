const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
function init(stored){
 const entries=['JBFqnCBsd6RMkjVDRZzb','device'];let value=entries[0],memory=stored;
 const select={get value(){return value},set value(v){value=entries.includes(v)?v:''},get selectedOptions(){return [{textContent:value==='device'?'Device voice':'George'}]},addEventListener(e,fn){this[e]=fn}};
 const status={},info={},button={addEventListener(){}};
 const root={document:{getElementById:id=>({talkVoice:select,talkVoiceInfo:info,voiceTalk:button,voiceStopCurrent:button,voiceControlStatus:status})[id]},localStorage:{getItem:()=>memory,setItem:(k,v)=>memory=v},addEventListener(){}};
 vm.runInNewContext(fs.readFileSync('talk-mode.js','utf8'),{window:root,setTimeout,clearTimeout});return {select,info,getMemory:()=>memory};
}
test('saved choice restored and changes persist',()=>{const x=init('device');assert.equal(x.select.value,'device');x.select.value='JBFqnCBsd6RMkjVDRZzb';x.select.change();assert.equal(x.getMemory(),'JBFqnCBsd6RMkjVDRZzb');assert.match(x.info.textContent,/George/)});
test('unknown saved voice falls back to George',()=>{const x=init('unknown');assert.equal(x.select.value,'JBFqnCBsd6RMkjVDRZzb')});
