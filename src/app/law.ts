import {cellX, fuelStation, fuelZ, fillSeconds, cityUnits, type Account, type Peer} from './shared';

// Only deadlines and sentence progress belong in the saved account. Contact
// streaks are session-local and break if a simulation stops reporting.
export type ContactLog = {token:number; since:number; last:number}[];
type Position = Pick<Peer,'x'|'z'|'drive'|'ride'>;
export function lawTick(m:Account,p:Position,act:unknown,now:number,log:ContactLog,tokens?:unknown) {
  const jail=m.jail;
  if(jail){
    const inCell=Math.abs(p.x-cellX(jail.cell))<2.6;
    if(now>=jail.until){delete m.jail; return 'Sentence served';}
    if(act==='climb' && inCell && Math.hypot(p.x-cellX(jail.cell),p.z-155.6)<2.9 && !jail.stage){
      jail.stage=1; return 'On the bed';
    }
    if(act==='vent' && jail.stage===1 && inCell && Math.abs(p.z-155.6)<1){
      jail.stage=2; jail.entered=now; return 'Inside vent';
    }
    if(act==='escape' && jail.stage===2 && inCell && p.z<=148.1 && now>=(jail.entered??now)+2200){
      delete m.jail; return 'Escaped through the vent';
    }
    return '';
  }
  if(m.wantedUntil){
    if(now>=m.wantedUntil){delete m.wantedUntil; log.length=0; return 'Police evaded';}
    if(!Array.isArray(tokens)){log.length=0;return '';}
    for(let i=0;i<cityUnits;i++){
      const token=tokens[i], previous=log[i];
      if(!Number.isSafeInteger(token)||token<=0){delete log[i];continue;}
      if(!previous || previous.token!==token || now-previous.last>750) log[i]={token,since:now,last:now};
      log[i].last=now;
      if(now-log[i].since>=5000){
        delete m.wantedUntil; log.length=0;
        m.jail={until:now+1200000,cell:Math.floor(Math.random()*4),stage:0};
        return 'Busted · 20 minute sentence';
      }
    }
    return '';
  }
  if(act==='sidewalk' && p.drive){m.wantedUntil=now+120000;return 'Police pursuit · Pedestrians hit';}
  if(!m.fillUntil){
    if(act==='fuel' && m.car && !p.ride && Math.hypot(p.x-fuelStation,p.z-fuelZ)<13){
      m.fillUntil=now+fillSeconds*1000;return 'Filling tank';
    }
    return '';
  }
  if(now<m.fillUntil || (act!=='pay' && act!=='steal')) return '';
  if(act==='pay' && m.coins<20) return 'Not enough Cum-Coins';
  delete m.fillUntil;
  m.fuel=7200;
  if(act==='pay'){m.coins-=20;return 'Tank filled · Paid 20 CC';}
  m.wantedUntil=now+120000;
  return 'Police pursuit · Fuel theft';
}
