import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const source=app.slice(app.indexOf('function audioTimeout'),app.indexOf('function alertUser'));
function setup({decodeFails=false,mediaFails=false,fetchFails=false}={}){
 const elements={audioStatus:{textContent:''},audioRetry:{hidden:true}},document={visibilityState:'visible'},events=[],contexts=[],players=[];
 const node=()=>({connect(){},disconnect(){},start(){events.push('buffer-start')},stop(){},gain:{value:0}});
 class Context{constructor(){this.state='suspended';this.sampleRate=24000;contexts.push(this)}resume(){events.push('resume');this.state='running';return Promise.resolve()}createBufferSource(){return node()}createBuffer(){return{}}createGain(){return node()}decodeAudioData(){return decodeFails?Promise.reject(new Error('decode')):Promise.resolve({clip:true})}}
 class Media{constructor(){players.push(this)}setAttribute(){}pause(){}play(){events.push('media-play');return mediaFails?Promise.reject(new Error('blocked')):Promise.resolve()}}
 const context=vm.createContext({document,phaseAt:()=>({index:1,phase:'freeze',remaining:120000}),window:{AudioContext:Context},navigator:{userActivation:{isActive:true}},Audio:Media,fetch:()=>{events.push('fetch');return fetchFails?Promise.reject(new Error('offline')):Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve(new ArrayBuffer(2))})},setTimeout:(fn,ms)=>{const timer=setTimeout(fn,ms);timer.unref();return timer},clearTimeout,$:id=>elements[id],state:{volume:100,sound:true,anchor:1000,pausedAt:null}});
 vm.runInContext('let audio;'+source+';beep=()=>{};',context);
 return{context,document,elements,events,contexts,players,run:code=>vm.runInContext(code,context)};
}
test('resume is requested before asynchronous clip download and Web Audio plays',async()=>{
 const x=setup();await x.run("speakWarning(120000,'The Freeze is starting.')");assert.ok(x.events.indexOf('resume')<x.events.indexOf('fetch'));assert.ok(x.events.includes('buffer-start'));assert.equal(x.players.length,0);assert.equal(x.elements.audioRetry.hidden,true);
});
test('decode failures fall back to the correct uploaded voice recording',async()=>{
 const x=setup({decodeFails:true});await x.run("speakWarning(120000,'Two minutes until The Freeze ends.')");assert.match(x.players[0].src,/two-end\.mp3/);assert.equal(x.elements.audioRetry.hidden,true);
});
test('explicit retry starts media playback immediately within the call',async()=>{
 const x=setup();const result=x.run("speakWarning(120000,'Two minutes until The Freeze starts.',true)");assert.ok(x.events.includes('media-play'));await result;assert.equal(x.contexts.length,0);
});
test('blocked playback exposes the retry control instead of suggesting volume is the only cause',async()=>{
 const x=setup({fetchFails:true,mediaFails:true});await x.run("speakWarning(120000,'The Freeze is starting.')");assert.equal(x.elements.audioRetry.hidden,false);assert.match(x.elements.audioStatus.textContent,/Enable sound/);
});
test('cancelled pending voice work does not fall back or show an error',async()=>{
 const x=setup({decodeFails:true});const playing=x.run("speakWarning(120000,'The Freeze is starting.')");x.run('voiceRequest++;stopVoice()');await playing;assert.equal(x.players.length,0);assert.equal(x.elements.audioRetry.hidden,true);
});
test('closed audio contexts are recreated on the next gesture',()=>{
 const x=setup();x.run('unlock();audio.state="closed";unlock()');assert.equal(x.contexts.length,2);
});

test('the four uploaded custom recordings use their original MP3 files',()=>{
 const x=setup();for(const name of ['storm-start','storm-end','two-start','two-end'])assert.match(x.run('voiceURL('+JSON.stringify(name)+')'),/\.mp3/);assert.match(x.run('voiceURL("less-end")'),/\.wav/);
});

test('alerts reuse the media player after the user has enabled it',async()=>{
 const x=setup();x.run('preferMedia=true');await x.run('speakWarning(120000,"The Freeze is starting.")');assert.ok(x.events.includes('media-play'));assert.equal(x.contexts.length,0);
});

test('failed automatic announcements remain pending and retry when enabled',async()=>{
 const x=setup({decodeFails:true,mediaFails:true});x.run('pendingAutoVoice={phase:1,remaining:null,spoken:"The Freeze is starting.",attempted:false}');await x.run('deliverAutoVoice()');assert.equal(x.run('pendingAutoVoice.attempted'),true);
 const attempts=x.events.filter(e=>e==='media-play').length;await x.run('deliverAutoVoice()');assert.equal(x.events.filter(e=>e==='media-play').length,attempts);
 x.players[0].play=()=>Promise.resolve();await x.run('deliverAutoVoice(true)');assert.equal(x.run('pendingAutoVoice'),null);
});
test('background pages attempt automatic playback and discard stale phases',async()=>{
 const x=setup();x.document.visibilityState='hidden';x.run('preferMedia=true;pendingAutoVoice={phase:1,remaining:null,spoken:"The Freeze is starting.",attempted:false}');await x.run('deliverAutoVoice()');assert.equal(x.players.length,1);assert.equal(x.run('pendingAutoVoice'),null);
 x.document.visibilityState='visible';await x.run('deliverAutoVoice(true)');assert.equal(x.run('pendingAutoVoice'),null);
 x.run('pendingAutoVoice={phase:0,remaining:null,spoken:"The Freeze is starting.",attempted:false}');const count=x.events.length;await x.run('deliverAutoVoice()');assert.equal(x.run('pendingAutoVoice'),null);assert.equal(x.events.length,count);
});
