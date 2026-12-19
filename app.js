const $=id=>document.getElementById(id),KEY='polar-light-timer-v1';
let state={cooldown:1020000,freeze:480000,anchor:null,first:'cooldown',pausedAt:null,sound:false,soundStyle:'blizzard',volume:80,voiceWarning:true},audio,notificationOn=false,lastPhase=null,warned=null;
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved&&Number.isFinite(saved.cooldown)&&saved.cooldown>=1000&&(saved.freeze===null||(Number.isFinite(saved.freeze)&&saved.freeze>=1000))&&['cooldown','freeze'].includes(saved.first)&&(saved.anchor===null||Number.isFinite(saved.anchor))&&(saved.pausedAt===null||Number.isFinite(saved.pausedAt)))state={...state,...saved}}catch{}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}}
if(state.freezePresetVersion!==1){state.freeze=480000;state.freezePresetVersion=1;save()}
function fmt(ms){const s=Math.ceil(Math.max(0,ms)/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function phaseAt(now){const elapsed=Math.max(0,now-state.anchor);if(state.freeze===null){if(state.first==='freeze')return{phase:'freeze',elapsed,remaining:null,index:0};return elapsed<state.cooldown?{phase:'cooldown',elapsed,remaining:state.cooldown-elapsed,index:0}:{phase:'freeze',elapsed:elapsed-state.cooldown,remaining:null,index:1}}const total=state.cooldown+state.freeze,offset=elapsed%total,firstLength=state[state.first],second=state.first==='freeze'?'cooldown':'freeze',phase=offset<firstLength?state.first:second,inPhase=offset<firstLength?offset:offset-firstLength;return{phase,elapsed:inPhase,remaining:state[phase]-inPhase,index:Math.floor(elapsed/total)*2+(offset<firstLength?0:1)}}
function unlock(){try{audio ||=new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch{}}
let soundUntil=0,voiceReady=false;
function audioStatus(){
  $('audioStatus').textContent=!state.sound?'Alerts are off. Tap Enable & test voice to turn them on.':state.volume===0?'Alert volume is 0%. Increase Volume to hear warnings.':state.voiceWarning?(voiceReady?'Voice alerts enabled: storm start, two-minute warnings, and storm end.':'Voice alerts are selected. Tap Enable & test voice after opening or refreshing this page.'):'Sound alerts enabled. Icy voice alerts are off.';
}
async function beep(){
  unlock(); if(!audio)return;
  try{
    await audio.resume();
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
  }catch{$('notice').textContent='Sound could not play. Tap Test sound to enable audio in this browser.'}
}
function speakWarning(remaining=120000,phrase=null){
  if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window)){
    $('audioStatus').textContent='Voice is unavailable in this browser. Playing the sound alert instead.';beep();return;
  }
  try{
    const speech=new SpeechSynthesisUtterance(phrase||(remaining>=115000?'Two minutes.': 'Less than two minutes.'));
    const voices=window.speechSynthesis.getVoices().filter(v=>/^en(?:-|$)/i.test(v.lang));
    const voice=voices.find(v=>/Daniel|David|George|Alex|James/i.test(v.name))||voices[0];
    if(voice)speech.voice=voice;
    speech.lang=voice?.lang||'en-US';speech.pitch=.45;speech.rate=.78;speech.volume=Math.min(1,Math.max(0,state.volume/100));
    speech.onstart=()=>{voiceReady=true;audioStatus()};
    speech.onerror=event=>{if(event.error==='canceled'||event.error==='interrupted')return;voiceReady=false;$('audioStatus').textContent='Voice could not play. Tap Enable & test voice. Playing the sound alert instead.';beep()};
    window.speechSynthesis.cancel();window.speechSynthesis.resume();window.speechSynthesis.speak(speech);
  }catch{voiceReady=false;$('audioStatus').textContent='Voice could not play. Tap Enable & test voice. Playing the sound alert instead.';beep()}
}
function alertUser(message,warningRemaining=null,spoken=null){$('notice').textContent=message;if(state.sound){if(state.voiceWarning&&(warningRemaining!==null||spoken))speakWarning(warningRemaining??120000,spoken);else beep()}if(notificationOn&&'Notification'in window&&Notification.permission==='granted')try{new Notification('Division 2 Timer',{body:message})}catch{}}

function sync(phase){unlock();state.anchor=Date.now();state.first=phase;state.pausedAt=null;lastPhase=null;warned=null;save();$('notice').textContent=phase==='freeze'?'Synchronized to The Freeze starting now.':'Synchronized to the cooldown starting now.';if(phase==='freeze'&&state.sound&&state.voiceWarning)speakWarning(120000,'The Freeze is starting.');render()}
$('rain').onclick=()=>sync('freeze');$('dry').onclick=()=>sync('cooldown');
$('start').onclick=()=>{unlock();if(state.anchor===null){sync('cooldown');return}if(state.pausedAt!==null){state.anchor+=Date.now()-state.pausedAt;state.pausedAt=null;save();render()}};
$('stop').onclick=()=>{if(state.anchor===null||state.pausedAt!==null)return;state.pausedAt=Date.now();save();render()};
$('reset').onclick=()=>{state.anchor=null;state.pausedAt=null;lastPhase=null;warned=null;save();$('notice').textContent='Reset. Sync to the next observed Freeze start or end.';render()};
$('settings').onsubmit=e=>{e.preventDefault();const cooldown=(Number($('dryMin').value)*60+Number($('drySec').value))*1000,empty=$('rainMin').value===''&&$('rainSec').value==='',freeze=empty?null:(Number($('rainMin').value)*60+Number($('rainSec').value))*1000;if(!Number.isFinite(cooldown)||cooldown<1000||(freeze!==null&&(!Number.isFinite(freeze)||freeze<1000))){$('saved').textContent='Durations must be at least 1 second. Leave both Freeze fields blank for elapsed-time mode.';return}const phase=state.anchor===null?'cooldown':phaseAt(state.pausedAt??Date.now()).phase;Object.assign(state,{cooldown,freeze});if(state.anchor!==null){state.anchor=Date.now();state.first=phase;if(state.pausedAt!==null)state.pausedAt=state.anchor}lastPhase=null;warned=null;save();$('saved').textContent=freeze===null?'Saved. Mark when The Freeze ends to begin the cooldown.':'Saved. Cooldown and Freeze countdowns repeat automatically. Current phase restarted.';render()};
state.soundStyle=['blizzard','chime'].includes(state.soundStyle)?state.soundStyle:'blizzard';
state.volume=Number.isFinite(state.volume)?Math.min(100,Math.max(0,state.volume)):80;
$('soundStyle').value=state.soundStyle;$('alertVolume').value=state.volume;$('volumeValue').textContent=state.volume+'%';
$('soundStyle').onchange=()=>{state.soundStyle=$('soundStyle').value;save()};
$('alertVolume').oninput=()=>{state.volume=Number($('alertVolume').value);$('volumeValue').textContent=state.volume+'%';save();audioStatus()};
state.voiceWarning=state.voiceWarning!==false;
$('voiceWarning').checked=state.voiceWarning;
$('voiceWarning').onchange=()=>{state.voiceWarning=$('voiceWarning').checked;if(state.voiceWarning){state.sound=true;$('sound').checked=true;unlock();speakWarning(120000,'Voice alerts enabled. Two minutes until The Freeze ends.')}save();audioStatus()};
$('testVoice').onclick=()=>{state.sound=true;state.voiceWarning=true;$('sound').checked=true;$('voiceWarning').checked=true;unlock();save();audioStatus();speakWarning(120000,'Two minutes until The Freeze ends.')};
if(!('speechSynthesis' in window)){$('voiceWarning').disabled=true;$('testVoice').disabled=true;$('voiceHelp').textContent='Spoken warnings are unavailable in this browser.'}
$('sound').checked=state.sound;$('sound').onchange=()=>{unlock();state.sound=$('sound').checked;save();audioStatus()};$('test').onclick=()=>{unlock();beep()};
$('notifications').onclick=async()=>{if(!('Notification'in window)){$('notice').textContent='This browser does not support notifications. Sound alerts are available.';return}try{const permission=await Notification.requestPermission();notificationOn=permission==='granted';$('notifications').textContent=notificationOn?'Notifications enabled':'Notifications blocked';$('notice').textContent=notificationOn?'Notifications enabled for this open tab.':'Allow notifications in your browser settings, or use sound alerts.'}catch{$('notice').textContent='Notifications unavailable here. Try opening the app in a full browser.'}};

$('dryMin').value=Math.floor(state.cooldown/60000);$('drySec').value=(state.cooldown/1000)%60;$('rainMin').value=state.freeze===null?'':Math.floor(state.freeze/60000);$('rainSec').value=state.freeze===null?'':(state.freeze/1000)%60;
function renderTransition(active,p,paused){
  const countdown=active&&p.remaining!==null&&p.remaining<=120000;
  $('weatherFade').textContent=countdown?(paused?'PAUSED · ':'')+(p.phase==='cooldown'?'STORM APPROACHING':'STORM CLEARING'):'';
  if(countdown)$('weatherDescription').textContent=p.phase==='cooldown'?'The Freeze is expected to start within two minutes.':'The Freeze is expected to end within two minutes. Cooldown follows.';
}

function render(){const active=state.anchor!==null,paused=state.pausedAt!==null,p=active?phaseAt(state.pausedAt??Date.now()):null,freezing=active&&p.phase==='freeze';document.body.dataset.weather=active?(freezing?'freeze':'cooldown'):'idle';$('start').disabled=active&&!paused;$('stop').disabled=!active||paused;$('reset').disabled=!active;$('mode').textContent=state.freeze===null?'FREEZE DURATION NOT SET':fmt(state.cooldown+state.freeze)+' LOOP';$('status').textContent=!active?'AWAITING SYNC':(paused?'STOPPED · ':'')+(freezing?'THE FREEZE':'COOLDOWN');$('label').textContent=!active?'Sync to the weather in your session.':freezing?(p.remaining===null?'The Freeze elapsed':'The Freeze ends in'):'Next Freeze estimated in';$('clock').textContent=!active?'--:--':fmt(p.remaining===null?p.elapsed:p.remaining);$('weatherName').textContent=freezing?'The Freeze (Blizzard)':'Clear Skies & Fog';$('weatherDescription').textContent=freezing?'Keep moving through Lower Manhattan and watch for Freeze Followers.':'Clear Skies and Fog share one cooldown timer. Their individual durations are not assumed.';$('weatherStages').replaceChildren();$('rainCountdown').textContent=state.freeze===null?'Set a Freeze duration to enable a repeating countdown for both phases.':'Repeats automatically using your configured durations.';$('dryLive').textContent=fmt(active?(freezing?0:p.remaining):state.cooldown);$('rainLive').textContent=freezing?fmt(p.remaining===null?p.elapsed:p.remaining):state.freeze===null?'--:--':fmt(state.freeze);$('dryLiveStatus').textContent=!active?'Ready':freezing?'Complete':paused?'Stopped':'Counting down';$('rainLiveStatus').textContent=freezing?(paused?'Stopped':p.remaining===null?'Elapsed time':'Counting down'):state.freeze===null?'Set duration or track elapsed':'Waiting';$('dryLiveRow').classList.toggle('counting',active&&!freezing);$('rainLiveRow').classList.toggle('counting',freezing);$('progress').style.width=active&&p.remaining!==null?(p.elapsed/state[p.phase]*100)+'%':'0%';$('cycle').textContent=state.freeze===null?'Manual Freeze end':'Repeats automatically';document.title=active?$('clock').textContent+' · '+(freezing?'The Freeze':'Cooldown'):'Division 2 Timer';renderTransition(active,p,paused);if(active&&!paused){if(lastPhase!==null&&lastPhase!==p.index)alertUser(freezing?'The Freeze is expected to start. Resync to observed weather.':'The Freeze timer ended. Cooldown begins; watch for a possible nearby boss.',null,freezing?'The Freeze is starting.':'The Freeze has ended. Cooldown begins.');if(p.remaining!==null&&p.remaining<=120000&&warned!==p.index){warned=p.index;alertUser((p.phase==='cooldown'?'The Freeze is expected to start in ':'The Freeze is expected to end in ')+fmt(p.remaining)+'.',p.remaining,(p.remaining>=115000?'Two minutes':'Less than two minutes')+(p.phase==='cooldown'?' until The Freeze starts.':' until The Freeze ends.'))}lastPhase=p.index}}
audioStatus();render();setInterval(render,250);
