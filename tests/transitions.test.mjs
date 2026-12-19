import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const timing=app.slice(app.indexOf('function fmt'),app.indexOf('function audioTimeout'));
const triggering=app.slice(app.indexOf('function processAlerts'),app.indexOf('function sync'));
function setup(){let now=1000;const calls=[],state={anchor:1000,cooldown:1020000,freeze:480000,first:'cooldown',sound:true};const context=vm.createContext({Date:{now:()=>now},state,notificationOn:false,alertUser:(message,remaining,spoken)=>calls.push({message,remaining,spoken})});vm.runInContext('let lastPhase=null,warned=null;'+timing+triggering,context);return{calls,state,tick:elapsed=>{now=1000+elapsed;vm.runInContext('processAlerts(phaseAt(Date.now()))',context)}}}
test('all four scheduled announcements trigger once per repeating cycle',()=>{
 const x=setup();x.tick(0);x.tick(900000);x.tick(900250);x.tick(1020000);x.tick(1380000);x.tick(1500000);
 assert.deepEqual(x.calls.map(c=>c.spoken),['Two minutes until The Freeze starts.','The Freeze is starting.','Two minutes until The Freeze ends.','The Freeze has ended. Cooldown begins.']);
 x.tick(2400000);assert.equal(x.calls.at(-1).spoken,'Two minutes until The Freeze starts.');
});
test('enabling Sound inside the warning window rearms a previously silent warning',()=>{
 const x=setup();x.state.sound=false;x.tick(0);x.tick(900000);x.state.sound=true;x.tick(900250);assert.equal(x.calls.length,2);assert.equal(x.calls.at(-1).spoken,'Two minutes until The Freeze starts.');x.tick(900500);assert.equal(x.calls.length,2);
});
test('a delayed frame emits one current warning instead of cancelling it with a transition clip',()=>{
 const x=setup();x.tick(0);x.tick(1380000);assert.equal(x.calls.length,1);assert.equal(x.calls[0].spoken,'Two minutes until The Freeze ends.');
});
