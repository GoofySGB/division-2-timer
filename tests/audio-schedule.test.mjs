import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const schedule=readFileSync(new URL('../audio-schedule.js',import.meta.url),'utf8');
function setup({load}={}){
 let now=1000;
 const state={anchor:1000,cooldown:1020000,freeze:480000,first:'cooldown',sound:true,pausedAt:null,volume:100};
 const nodes=[],ctx={state:'running',currentTime:10,destination:{},createBufferSource(){const n={connect(){},disconnect(){},stop(){this.stopped=true},start(at){this.at=at}};nodes.push(n);return n},createGain(){return{gain:{value:1},connect(){},disconnect(){}}}};
 const env={state:()=>state,context:()=>ctx,now:()=>now,load:load|| (async name=>({name}))};
 const context=vm.createContext({env,state});
 vm.runInContext(app.slice(app.indexOf('function fmt'),app.indexOf('function audioTimeout'))+schedule+';env.phaseAt=phaseAt;globalThis.scheduler=new FreezeAudioSchedule(env)',context);
 return{state,ctx,nodes,scheduler:context.scheduler,advance(ms,audioMs=ms){now+=ms;ctx.currentTime+=audioMs/1000}};
}
test('all four alerts are scheduled before any background page timers run',async()=>{
 const x=setup();await x.scheduler.update();assert.equal(x.nodes.length,8);
 assert.deepEqual(x.nodes.slice(0,4).map(n=>n.buffer.name),['two-start','storm-start','two-end','storm-end']);
 assert.deepEqual(x.nodes.slice(0,4).map(n=>n.at),[910,1030,1390,1510]);
 x.advance(900000);assert.equal(x.scheduler.has('0:warning'),true);
 await x.scheduler.update();assert.equal(x.nodes.filter(n=>n.buffer.name==='two-start'&&n.at===910).length,1);
});
test('Stop and Sound off cancel already scheduled recordings immediately',async()=>{
 for(const change of [s=>s.pausedAt=2000,s=>s.sound=false,s=>s.anchor=null]){
  const x=setup();await x.scheduler.update();change(x.state);await x.scheduler.update();assert.ok(x.nodes.every(n=>n.stopped));assert.equal(x.scheduler.has('0:warning'),false);
 }
});
test('changing durations replaces old deadlines and volume applies to scheduled gains',async()=>{
 const x=setup();await x.scheduler.update();const old=[...x.nodes];x.state.cooldown=600000;await x.scheduler.update();assert.ok(old.every(n=>n.stopped));assert.equal(x.nodes[8].at,490);
 x.state.volume=35;await x.scheduler.update();assert.ok([...x.scheduler.jobs.values()].every(j=>j.gain.gain.value===.35));
});
test('a suspended audio clock is rebuilt against current wall time',async()=>{
 const x=setup();await x.scheduler.update();const old=[...x.nodes];x.ctx.state='suspended';assert.equal(x.scheduler.has('0:warning'),false);
 x.advance(300000,0);x.ctx.state='running';await x.scheduler.update();assert.ok(old.every(n=>n.stopped));assert.equal(x.nodes[8].at,610);
});
test('a late download cannot schedule recordings after Stop',async()=>{
 let release;const x=setup({load:()=>new Promise(resolve=>release=resolve)});const pending=x.scheduler.update();x.state.pausedAt=2000;await x.scheduler.update();release({name:'two-start'});await pending;assert.equal(x.nodes.length,0);
});
test('elapsed Freeze mode has no invented end announcement',async()=>{
 const x=setup();x.state.freeze=null;x.state.first='freeze';await x.scheduler.update();assert.equal(x.nodes.length,0);
});
test('short custom phases schedule their warning at phase start without competing transition',async()=>{
 const x=setup();x.state.freeze=60000;await x.scheduler.update();
 assert.equal(x.scheduler.jobs.has('1:transition'),false);
 const warning=x.scheduler.jobs.get('1:warning');assert.ok(warning);assert.equal(warning.source.buffer.name,'less-end');assert.equal(warning.source.at,1030);
});
test('page fallback does not replay an announcement already scheduled on the audio clock',()=>{
 const delivered=[],ctx=vm.createContext({$:()=>({textContent:''}),state:{sound:true,voiceWarning:true},window:{freezeAudioSchedule:{has:key=>key==='1:transition'}},phaseAt:()=>({index:1}),notificationOn:false,deliverAutoVoice:()=>delivered.push(true)});
 const start=app.indexOf('function alertUser'),end=app.indexOf('function processAlerts');
 vm.runInContext('let pendingAutoVoice=null;'+app.slice(start,end),ctx);
 vm.runInContext('alertUser("started",null,"The Freeze is starting.")',ctx);assert.equal(delivered.length,0);
 vm.runInContext('alertUser("ending",120000,"Two minutes until The Freeze ends.")',ctx);assert.equal(delivered.length,1);
});
