// Schedule on the audio clock so background page-timer throttling does not
// determine when a recording starts. Normal page alerts remain the fallback.
class FreezeAudioSchedule {
  constructor(env){this.env=env;this.jobs=new Map();this.generation=0;this.signature='';this.refreshAt=0;this.context=null;this.busy=false;this.offset=null}
  clear(){this.generation++;for(const job of this.jobs.values()){try{job.source.stop()}catch{}job.source.disconnect();job.gain.disconnect()}this.jobs.clear();this.refreshAt=0}
  has(key){return this.context?.state==='running'&&this.jobs.has(key)}
  async update(){
    const e=this.env,s=e.state(),ctx=e.context();
    const signature=JSON.stringify([s.anchor,s.first,s.cooldown,s.freeze,s.pausedAt,s.sound]);
    const offset=ctx?ctx.currentTime*1000-e.now():null;
    if(signature!==this.signature||ctx!==this.context||(offset!==null&&this.offset!==null&&Math.abs(offset-this.offset)>2000)){this.clear();this.signature=signature;this.context=ctx;this.offset=offset}
    if(!s.sound||s.anchor===null||s.pausedAt!==null||!ctx||ctx.state!=='running'){if(this.jobs.size)this.clear();return}
    for(const job of this.jobs.values())job.gain.gain.value=s.volume/100;
    const now=e.now();
    if(this.busy||now<this.refreshAt)return;
    this.busy=true;const generation=this.generation;
    try{
      // Four future phase boundaries keep two complete cycles ready even if
      // JavaScript is throttled for a long stretch in another tab.
      let cursor=now;
      for(let i=0;i<4;i++){
        const phase=e.phaseAt(cursor);
        if(phase.remaining===null)break;
        const end=cursor+phase.remaining;
        const duration=phase.elapsed+phase.remaining;
        const events=[{at:Math.max(cursor-phase.elapsed,end-120000),key:phase.index+':warning',name:(duration>=115000?'two-':'less-')+(phase.phase==='cooldown'?'start':'end')},
          {at:end,key:(phase.index+1)+':transition',name:phase.phase==='cooldown'?'storm-start':'storm-end'}];
        for(const event of events){
          // Match the page's single warning for very short custom phases.
          const nextLength=phase.phase==='cooldown'?s.freeze:s.cooldown;
          if(event.key.endsWith(':transition')&&nextLength!==null&&nextLength<=120000)continue;
          if(event.at<=now||this.jobs.has(event.key))continue;
          const buffer=await e.load(event.name);
          if(generation!==this.generation||ctx.state!=='running')return;
          const delay=(event.at-e.now())/1000;
          if(delay<=0)continue;
          const source=ctx.createBufferSource(),gain=ctx.createGain();
          source.buffer=buffer;gain.gain.value=e.state().volume/100;source.connect(gain);gain.connect(ctx.destination);
          source.onended=()=>{source.disconnect();gain.disconnect()};
          source.start(ctx.currentTime+delay);
          this.jobs.set(event.key,{source,gain,at:event.at});
        }
        cursor=end;
      }
      // Keep recently played keys to suppress duplicate page-triggered alerts.
      for(const [key,job] of this.jobs)if(job.at<now-600000)this.jobs.delete(key);
      this.refreshAt=now+60000;
    }catch{this.refreshAt=now+5000}finally{this.busy=false}
  }
}
if(typeof window!=='undefined'){
  window.freezeAudioSchedule=new FreezeAudioSchedule({state:()=>state,context:()=>audio,now:()=>Date.now(),phaseAt,load:loadVoice});
  window.freezeAudioSchedule.update();
  setInterval(()=>window.freezeAudioSchedule.update(),1000);
  document.addEventListener('visibilitychange',()=>window.freezeAudioSchedule.update());
}
