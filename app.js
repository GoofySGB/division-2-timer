const $=id=>document.getElementById(id),KEY='polar-light-timer-v1';
let state={cooldown:1020000,freeze:480000,anchor:null,first:'cooldown',pausedAt:null,sound:false,soundStyle:'blizzard',volume:100,voiceWarning:true,notifications:false},audio,notificationOn=false,lastPhase=null,warned=null;
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved&&Number.isFinite(saved.cooldown)&&saved.cooldown>=1000&&(saved.freeze===null||(Number.isFinite(saved.freeze)&&saved.freeze>=1000))&&['cooldown','freeze'].includes(saved.first)&&(saved.anchor===null||Number.isFinite(saved.anchor))&&(saved.pausedAt===null||Number.isFinite(saved.pausedAt)))state={...state,...saved}}catch{}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}}
if(state.freezePresetVersion!==1){state.freeze=480000;state.freezePresetVersion=1;save()}
function fmt(ms){const s=Math.ceil(Math.max(0,ms)/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function phaseAt(now){const elapsed=Math.max(0,now-state.anchor);if(state.freeze===null){if(state.first==='freeze')return{phase:'freeze',elapsed,remaining:null,index:0};return elapsed<state.cooldown?{phase:'cooldown',elapsed,remaining:state.cooldown-elapsed,index:0}:{phase:'freeze',elapsed:elapsed-state.cooldown,remaining:null,index:1}}const total=state.cooldown+state.freeze,offset=elapsed%total,firstLength=state[state.first],second=state.first==='freeze'?'cooldown':'freeze',phase=offset<firstLength?state.first:second,inPhase=offset<firstLength?offset:offset-firstLength;return{phase,elapsed:inPhase,remaining:state[phase]-inPhase,index:Math.floor(elapsed/total)*2+(offset<firstLength?0:1)}}
function audioTimeout(promise,ms,message){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),ms)})]).finally(()=>clearTimeout(timer))}
function audioProblem(){const message='Audio could not start. Tap Enable sound. If using Discord, open the timer in Safari or Chrome.';$('audioStatus').textContent=message;$('audioRetry').hidden=false}
function audioOkay(){ $('audioStatus').textContent='';$('audioRetry').hidden=true }
function unlock(){try{
  if(!audio||audio.state==='closed'){audio=new (window.AudioContext||window.webkitAudioContext)();voiceBuffers.clear();soundUntil=0}
  // Resume and prime during the tap, before any voice download is awaited.
  audio.resume().catch(()=>{});
  if(navigator.userActivation?.isActive){const prime=audio.createBufferSource();prime.buffer=audio.createBuffer(1,1,audio.sampleRate);prime.connect(audio.destination);prime.onended=()=>prime.disconnect();prime.start()}
  prepareVoice().catch(()=>{});
}catch{}}
let soundUntil=0,voiceReady=false,voiceSource=null,voiceRequest=0,voicePlayer=null,preferMedia=false,pendingAutoVoice=null,deliveringAuto=false;
const voiceBuffers=new Map();
function stopVoice(){if(voiceSource){try{voiceSource.stop()}catch{}voiceSource=null}if(voicePlayer){try{voicePlayer.pause();voicePlayer.currentTime=0}catch{}}}
const voiceURL=name=>'assets/voice/'+name+(['storm-start','storm-end','two-start','two-end'].includes(name)?'.mp3?v=original-1':'.wav?v=custom-voice-3');
function mediaVoice(name,request){
  if(request!==voiceRequest)return Promise.resolve(false);
  voicePlayer ||= $('voicePlayer')||new Audio();voicePlayer.preload='auto';voicePlayer.setAttribute('playsinline','');
  voicePlayer.pause();voicePlayer.src=voiceURL(name);voicePlayer.volume=Math.min(1,Math.max(0,state.volume/100));
  // play() runs immediately when called by the explicit retry/test button.
  return audioTimeout(Promise.resolve(voicePlayer.play()),7000,'Voice playback blocked').then(()=>request===voiceRequest);
}

function primeMedia(){
  if(!state.sound||preferMedia)return;
  voicePlayer ||= $('voicePlayer')||new Audio();
  voicePlayer.src='assets/voice/unlock.wav?v=1';
  preferMedia=true;
  Promise.resolve(voicePlayer.play()).catch(()=>{if(voicePlayer.src.includes('unlock.wav')){preferMedia=false;audioProblem()}});
}
async function deliverAutoVoice(force=false){
  const job=pendingAutoVoice;
  if(!job||!state.sound||deliveringAuto||state.anchor===null||state.pausedAt!==null||job.attempted&&!force)return;
  const phase=phaseAt(Date.now());
  if(phase.index!==job.phase){pendingAutoVoice=null;return}
  job.attempted=true;deliveringAuto=true;
  try{const warning=job.remaining!==null,remaining=warning?phase.remaining:120000;
    const phrase=warning?(remaining>=115000?'Two minutes':'Less than two minutes')+(phase.phase==='cooldown'?' until The Freeze starts.':' until The Freeze ends.'):job.spoken;
    if(await speakWarning(remaining??120000,phrase)){if(pendingAutoVoice===job)pendingAutoVoice=null}
  }finally{deliveringAuto=false;if(pendingAutoVoice&&pendingAutoVoice!==job)deliverAutoVoice()}
}

async function beep(){
  unlock(); if(!audio)return;
  try{
    await audioTimeout(audio.resume(),3000,'Audio blocked');
    if(audio.state!=='running')throw new Error('Audio blocked');
    const now=audio.currentTime;
    if(now<soundUntil)return;
    const volume=Math.min(1,Math.max(0,Number(state.volume)/100));
    if(!volume)return;
    const blizzard=state.soundStyle==='blizzard',duration=blizzard?4:1.8;
    soundUntil=now+duration;
    const master=audio.createGain(),limiter=audio.createDynamicsCompressor();
    master.gain.value=volume*.75;limiter.threshold.value=-6;limiter.knee.value=6;limiter.ratio.value=12;
    master.connect(limiter);limiter.connect(audio.destination);
    function tone(time,freq,length){
      const o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.value=freq;
      g.gain.setValueAtTime(0,time);g.gain.linearRampToValueAtTime(.65,time+.025);g.gain.setValueAtTime(.65,time+length-.08);g.gain.linearRampToValueAtTime(0,time+length);
      o.connect(g);g.connect(master);o.start(time);o.stop(time+length);o.onended=()=>{o.disconnect();g.disconnect()};
    }
    if(blizzard){
      const buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*duration),audio.sampleRate),data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(.65+.35*Math.sin(i/audio.sampleRate*5));
      const wind=audio.createBufferSource(),filter=audio.createBiquadFilter(),g=audio.createGain();wind.buffer=buffer;filter.type='lowpass';filter.Q.value=.8;
      filter.frequency.setValueAtTime(250,now);filter.frequency.linearRampToValueAtTime(1800,now+1.5);filter.frequency.linearRampToValueAtTime(400,now+duration);
      g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(.85,now+.6);g.gain.setValueAtTime(.85,now+2.8);g.gain.linearRampToValueAtTime(0,now+duration);
      wind.connect(filter);filter.connect(g);g.connect(master);wind.start(now);wind.stop(now+duration);wind.onended=()=>{wind.disconnect();filter.disconnect();g.disconnect()};
      tone(now+.4,440,.35);tone(now+.95,660,.45);tone(now+1.6,880,.6);
    }else{for(let i=0;i<3;i++)tone(now+i*.55,i%2?880:660,.4)}
    setTimeout(()=>{master.disconnect();limiter.disconnect()},(duration+.2)*1000);
  }catch{audioProblem()}
}
function loadVoice(name){
  if(!audio)return Promise.reject(new Error('Audio is not enabled'));
  if(!voiceBuffers.has(name)){
    const request=audioTimeout(fetch(voiceURL(name)).then(r=>{if(!r.ok)throw new Error('Voice download failed');return r.arrayBuffer()}).then(data=>audio.decodeAudioData(data)),8000,'Voice download timed out').catch(error=>{voiceBuffers.delete(name);throw error});
    voiceBuffers.set(name,request);
  }
  return voiceBuffers.get(name);
}
function prepareVoice(){return Promise.all(['storm-start','storm-end','two-start','two-end','less-start','less-end'].map(loadVoice))}
async function speakWarning(remaining=120000,phrase=null,direct=false){
  const request=++voiceRequest;
  const name=phrase==='The Freeze is starting.'?'storm-start':phrase==='The Freeze has ended. Cooldown begins.'?'storm-end':(remaining>=115000?'two-':'less-')+(phrase?.includes('starts')?'start':'end');
  stopVoice();
  try{
    if(direct){if(await mediaVoice(name,request)){audioOkay();return true}return false}
    if(preferMedia){try{if(await mediaVoice(name,request)){voiceReady=true;audioOkay();return true}}catch{}}
    unlock();if(!audio)throw new Error('Audio unavailable');
    const [buffer]=await Promise.all([loadVoice(name),audioTimeout(audio.resume(),3000,'Audio blocked')]);
    if(request!==voiceRequest)return;
    if(audio.state!=='running')throw new Error('Audio blocked');
    const source=audio.createBufferSource(),gain=audio.createGain();source.buffer=buffer;gain.gain.value=Math.min(1,Math.max(0,state.volume/100));source.connect(gain);gain.connect(audio.destination);
    source.onended=()=>{source.disconnect();gain.disconnect();if(voiceSource===source)voiceSource=null};
    voiceSource=source;source.start();voiceReady=true;audioOkay();return true;
  }catch{
    if(request!==voiceRequest)return;
    if(!direct)try{if(await mediaVoice(name,request)){voiceReady=true;audioOkay();return true}}catch{}
    if(request!==voiceRequest)return;
    voiceReady=false;audioProblem();beep();return false;
  }
}

function alertUser(message,warningRemaining=null,spoken=null){
 $('notice').textContent=message;
 if(state.sound){if(state.voiceWarning&&(warningRemaining!==null||spoken)){
   const key=phaseAt(Date.now()).index+':'+(warningRemaining!==null?'warning':'transition');
   if(!window.freezeAudioSchedule?.has(key)){
   pendingAutoVoice={phase:phaseAt(Date.now()).index,remaining:warningRemaining,spoken,attempted:false};deliverAutoVoice();
   }
 }else beep()}
 if(notificationOn&&'Notification'in window&&Notification.permission==='granted')try{new Notification('Division 2 Timer',{body:message})}catch{}
}
function processAlerts(p){
 const changed=lastPhase!==null&&lastPhase!==p.index;
 const inWarning=p.remaining!==null&&p.remaining<=120000;
 const key=p.index+':'+state.sound+':'+notificationOn;
 // A delayed render can see both boundaries at once; announce the current warning
 // instead of starting two clips which immediately cancel each other.
 if(changed&&!inWarning)alertUser(p.phase==='freeze'?'The Freeze is expected to start. Resync to observed weather.':'The Freeze timer ended. Cooldown begins; watch for a possible nearby boss.',null,p.phase==='freeze'?'The Freeze is starting.':'The Freeze has ended. Cooldown begins.');
 if(inWarning&&warned!==key){warned=key;alertUser((p.phase==='cooldown'?'The Freeze is expected to start in ':'The Freeze is expected to end in ')+fmt(p.remaining)+'.',p.remaining,(p.remaining>=115000?'Two minutes':'Less than two minutes')+(p.phase==='cooldown'?' until The Freeze starts.':' until The Freeze ends.'))}
 lastPhase=p.index;
}


function sync(phase){pendingAutoVoice=null;unlock();state.anchor=Date.now();state.first=phase;state.pausedAt=null;lastPhase=null;warned=null;save();$('notice').textContent=phase==='freeze'?'Synchronized to The Freeze starting now.':'Synchronized to the cooldown starting now.';if(phase==='freeze'&&state.sound&&state.voiceWarning)speakWarning(120000,'The Freeze is starting.');render()}
$('rain').onclick=()=>sync('freeze');$('dry').onclick=()=>sync('cooldown');
$('start').onclick=()=>{unlock();if(state.anchor===null){sync('cooldown');return}if(state.pausedAt!==null){state.anchor+=Date.now()-state.pausedAt;state.pausedAt=null;save();render()}};
$('stop').onclick=()=>{if(state.anchor===null||state.pausedAt!==null)return;state.pausedAt=Date.now();pendingAutoVoice=null;voiceRequest++;stopVoice();save();render()};
$('reset').onclick=()=>{pendingAutoVoice=null;voiceRequest++;stopVoice();state.anchor=null;state.pausedAt=null;lastPhase=null;warned=null;save();$('notice').textContent='Reset. Sync to the next observed Freeze start or end.';render()};
$('settings').onsubmit=e=>{e.preventDefault();const cooldown=(Number($('dryMin').value)*60+Number($('drySec').value))*1000,empty=$('rainMin').value===''&&$('rainSec').value==='',freeze=empty?null:(Number($('rainMin').value)*60+Number($('rainSec').value))*1000;if(!Number.isFinite(cooldown)||cooldown<1000||(freeze!==null&&(!Number.isFinite(freeze)||freeze<1000))){$('saved').textContent='Durations must be at least 1 second. Leave both Freeze fields blank for elapsed-time mode.';return}pendingAutoVoice=null;voiceRequest++;stopVoice();const phase=state.anchor===null?'cooldown':phaseAt(state.pausedAt??Date.now()).phase;Object.assign(state,{cooldown,freeze});if(state.anchor!==null){state.anchor=Date.now();state.first=phase;if(state.pausedAt!==null)state.pausedAt=state.anchor}lastPhase=null;warned=null;save();$('saved').textContent=freeze===null?'Saved. Mark when The Freeze ends to begin the cooldown.':'Saved. Cooldown and Freeze countdowns repeat automatically. Current phase restarted.';render()};
state.soundStyle=['blizzard','chime'].includes(state.soundStyle)?state.soundStyle:'blizzard';
state.volume=Number.isFinite(state.volume)?Math.min(100,Math.max(0,state.volume)):100;
$('alertVolume').value=state.volume;$('volumeValue').textContent=state.volume+'%';
$('alertVolume').oninput=()=>{state.volume=Number($('alertVolume').value);$('volumeValue').textContent=state.volume+'%';if(voicePlayer)voicePlayer.volume=state.volume/100;save()};
state.voiceWarning=true;
$('sound').checked=state.sound;
$('sound').onchange=()=>{
  state.sound=$('sound').checked;save();
  if(state.sound){unlock();primeMedia();beep();render()}else{pendingAutoVoice=null;voiceRequest++;stopVoice();audioOkay()}
};
for(const [id,phrase] of [
  ['testTwoStart','Two minutes until The Freeze starts.'],
  ['testStormStart','The Freeze is starting.'],
  ['testTwoEnd','Two minutes until The Freeze ends.'],
  ['testStormEnd','The Freeze has ended. Cooldown begins.']
]) $(id).onclick=()=>{unlock();speakWarning(120000,phrase,true)};
document.addEventListener('pointerup',()=>{if(state.sound){if(!audio||audio.state!=='running')unlock();primeMedia();deliverAutoVoice(true)}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(state.sound)unlock();render();deliverAutoVoice(true)}});
voicePlayer=$('voicePlayer');voicePlayer.volume=state.volume/100;
$('voicePlayer').addEventListener('play',()=>{preferMedia=true;audioOkay()});
$('voicePlayer').addEventListener('error',()=>audioProblem());
$('audioRetry').onclick=()=>{state.sound=true;$('sound').checked=true;save();if(pendingAutoVoice){preferMedia=true;deliverAutoVoice(true)}else{primeMedia();unlock();audioOkay();render()}};
notificationOn=!!state.notifications&&'Notification' in window&&Notification.permission==='granted';
$('notifications').checked=notificationOn;
$('notifications').onchange=async()=>{
  if(!$('notifications').checked){notificationOn=false;state.notifications=false;save();return}
  if(!('Notification' in window)){$('notifications').checked=false;$('notice').textContent='This browser does not support notifications. Sound alerts are available.';return}
  try{
    const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
    notificationOn=permission==='granted';state.notifications=notificationOn;$('notifications').checked=notificationOn;save();
    if(!notificationOn)$('notice').textContent='Notifications are blocked. Allow them in your browser settings, or use Sound.';
  }catch{$('notifications').checked=false;notificationOn=false;state.notifications=false;save();$('notice').textContent='Notifications unavailable here. Try opening the app in a full browser.'}
};

$('dryMin').value=Math.floor(state.cooldown/60000);$('drySec').value=(state.cooldown/1000)%60;$('rainMin').value=state.freeze===null?'':Math.floor(state.freeze/60000);$('rainSec').value=state.freeze===null?'':(state.freeze/1000)%60;
function renderTransition(active,p,paused){
  const countdown=active&&p.remaining!==null&&p.remaining<=120000;
  $('weatherFade').textContent=countdown?(paused?'PAUSED · ':'')+(p.phase==='cooldown'?'STORM APPROACHING':'STORM CLEARING'):'';
  if(countdown)$('weatherDescription').textContent=p.phase==='cooldown'?'The Freeze is expected to start within two minutes.':'The Freeze is expected to end within two minutes. Cooldown follows.';
}

function render(){window.freezeAudioSchedule?.update();const active=state.anchor!==null,paused=state.pausedAt!==null,p=active?phaseAt(state.pausedAt??Date.now()):null,freezing=active&&p.phase==='freeze';document.body.dataset.weather=active?(freezing?'freeze':'cooldown'):'idle';$('start').disabled=active&&!paused;$('stop').disabled=!active||paused;$('reset').disabled=!active;$('mode').textContent=state.freeze===null?'FREEZE DURATION NOT SET':fmt(state.cooldown+state.freeze)+' LOOP';$('status').textContent=!active?'AWAITING SYNC':(paused?'STOPPED · ':'')+(freezing?'THE FREEZE':'COOLDOWN');$('label').textContent=!active?'Sync to the weather in your session.':freezing?(p.remaining===null?'The Freeze elapsed':'The Freeze ends in'):'Next Freeze estimated in';$('clock').textContent=!active?'--:--':fmt(p.remaining===null?p.elapsed:p.remaining);$('weatherName').textContent=freezing?'The Freeze (Blizzard)':'Clear Skies & Fog';$('weatherDescription').textContent='';$('weatherStages').replaceChildren();$('rainCountdown').textContent=state.freeze===null?'Set a Freeze duration to enable a repeating countdown for both phases.':'Repeats automatically using your configured durations.';$('dryLive').textContent=fmt(active?(freezing?0:p.remaining):state.cooldown);$('rainLive').textContent=freezing?fmt(p.remaining===null?p.elapsed:p.remaining):state.freeze===null?'--:--':fmt(state.freeze);$('dryLiveStatus').textContent=!active?'Ready':freezing?'Complete':paused?'Stopped':'Counting down';$('rainLiveStatus').textContent=freezing?(paused?'Stopped':p.remaining===null?'Elapsed time':'Counting down'):state.freeze===null?'Set duration or track elapsed':'Waiting';$('dryLiveRow').classList.toggle('counting',active&&!freezing);$('rainLiveRow').classList.toggle('counting',freezing);$('progress').style.width=active&&p.remaining!==null?(p.elapsed/state[p.phase]*100)+'%':'0%';$('cycle').textContent=state.freeze===null?'Manual Freeze end':'Repeats automatically';document.title=active?$('clock').textContent+' · '+(freezing?'The Freeze':'Cooldown'):'Division 2 Timer';renderTransition(active,p,paused);if(active&&!paused)processAlerts(p)}
render();setInterval(render,250);
