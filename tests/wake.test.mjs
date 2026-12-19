import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const script=readFileSync(new URL('../wake.js',import.meta.url),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function setup({supported=true,delayed=false,blocked=false}={}){
 const toggle=new EventTarget(),retry=new EventTarget(),help={open:false},jobs=new Map(),status={textContent:''},doc=new EventTarget(),win=new EventTarget(),locks=[],store=new Map();let complete;
 const state={anchor:1000,pausedAt:null};const elements={keepAwake:toggle,awakeStatus:status,awakeRetry:retry,awakeHelp:help};for(const id of ['start','stop','reset','rain','dry'])elements[id]=new EventTarget();toggle.checked=true;doc.visibilityState='visible';doc.getElementById=id=>elements[id];win.isSecureContext=true;
 const create=()=>{const lock=new EventTarget();lock.released=false;lock.release=async()=>{lock.released=true;lock.dispatchEvent(new Event('release'))};locks.push(lock);return lock};
 const nav=supported?{wakeLock:{request:()=>blocked?Promise.reject(new Error('OS blocked it')):delayed?new Promise(resolve=>{complete=()=>resolve(create())}):Promise.resolve(create())}}:{};
 vm.runInNewContext(script,{state,setTimeout:fn=>{const id=Symbol();jobs.set(id,fn);return id},clearTimeout:id=>jobs.delete(id),document:doc,window:win,navigator:nav,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
 return {state,elements,toggle,status,retry,help,doc,win,locks,store,jobs,runRetry:()=>{const [id,fn]=jobs.entries().next().value;jobs.delete(id);fn()},resolve:()=>complete()};
}
test('screen lock releases when off and reacquires after returning to the page',async()=>{
 const x=setup();await settle();assert.equal(x.locks.length,1);x.doc.visibilityState='hidden';x.doc.dispatchEvent(new Event('visibilitychange'));await settle();assert.equal(x.locks[0].released,true);
 x.doc.visibilityState='visible';x.doc.dispatchEvent(new Event('visibilitychange'));await settle();assert.equal(x.locks.length,2);x.toggle.checked=false;x.toggle.dispatchEvent(new Event('change'));await settle();assert.equal(x.locks[1].released,true);assert.equal(x.store.get('freeze-keep-awake'),'false');
});
test('switching off while a request is pending releases the acquired lock',async()=>{
 const x=setup({delayed:true});x.toggle.checked=false;x.toggle.dispatchEvent(new Event('change'));x.resolve();await settle();assert.equal(x.locks[0].released,true);assert.match(x.status.textContent,/off/);
});
test('unsupported browsers explain the unavailable control',()=>{
 const x=setup({supported:false});assert.equal(x.toggle.disabled,true);assert.match(x.status.textContent,/cannot keep/);
});

test('an unexpected OS release reconnects, with bounded automatic retries',async()=>{
 const x=setup();await settle();await x.locks[0].release();assert.equal(x.jobs.size,1);x.runRetry();await settle();assert.equal(x.locks.length,2);
 await x.locks[1].release();x.runRetry();await settle();assert.equal(x.locks.length,3);await x.locks[2].release();assert.equal(x.jobs.size,0);assert.match(x.status.textContent,/Reactivate/);
 x.retry.dispatchEvent(new Event('click'));await settle();assert.equal(x.locks.length,4);assert.equal(x.retry.hidden,true);
});
test('hiding the app cancels a scheduled retry instead of holding the phone awake',async()=>{
 const x=setup();await settle();await x.locks[0].release();assert.equal(x.jobs.size,1);x.doc.visibilityState='hidden';x.doc.dispatchEvent(new Event('visibilitychange'));await settle();assert.equal(x.jobs.size,0);
});

test('a blocked phone request shows help and allows an explicit retry',async()=>{
 const x=setup({blocked:true});await settle();assert.match(x.status.textContent,/blocked/);assert.equal(x.help.open,true);assert.equal(x.retry.hidden,false);assert.equal(x.jobs.size,0);
});

test('stopping Freeze releases the screen lock and starting reacquires it',async()=>{
 const x=setup();await settle();x.state.pausedAt=2000;x.elements.stop.dispatchEvent(new Event('click'));await settle();assert.equal(x.locks[0].released,true);assert.match(x.status.textContent,/timer starts/);assert.equal(x.retry.hidden,true);
 x.state.pausedAt=null;x.elements.start.dispatchEvent(new Event('click'));await settle();assert.equal(x.locks.length,2);assert.equal(x.locks[1].released,false);
});
