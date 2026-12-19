// Estimate a session's day length from two observed clock readings.
// positionOf must use the same nonuniform hour model as the running clock.
export function calibrateClock(clock,minutes,now,positionOf){
 if(!clock||!Number.isFinite(clock.anchor)||!Number.isFinite(clock.minutes)||!Number.isFinite(clock.cycle)||clock.cycle<=0)throw new Error('Sync the current game time first.');
 const elapsed=now-clock.anchor;
 if(elapsed<120000)throw new Error('Wait at least 2 real minutes after syncing, then enter the current game time. About 5 minutes gives a better reading.');
 if(elapsed>clock.cycle*60000*.45)throw new Error('That sync is too old to measure reliably. Sync again, wait about 5 minutes in the same session, then correct drift.');
 if(!Number.isFinite(minutes)||minutes<0||minutes>=1440)throw new Error('Enter the current 24-hour game time.');
 const advance=((positionOf(minutes)-positionOf(clock.minutes))%1+1)%1;
 const cycle=elapsed/(advance*60000);
 if(!Number.isFinite(cycle)||advance<=0||advance>.6||cycle<1||cycle>1440||cycle<clock.cycle*.5||cycle>clock.cycle*2)throw new Error('Those readings do not match one session. Check the time or use Sync to start again.');
 return {anchor:now,minutes,cycle};
}
