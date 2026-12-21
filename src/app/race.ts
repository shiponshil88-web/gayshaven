import {body,type Body} from './physics';
import {forestCenter,fuelZ} from './shared';

export const racers=[
  {name:'Street Rookie',level:'Casual',max:32,accel:5.8,lane:2.8},
  {name:'Highway Pro',level:'Mid-tier',max:43,accel:8.3,lane:2.1},
  {name:'Forest Ace',level:'High-speed',max:51,accel:10.4,lane:1.4},
];
export const grid=fuelZ-21;
export class Race {
  rival=body(-2.55,grid,'car');
  time=-3;
  lane=-2.55;
  result='';
  constructor(public tier:number){}
  get driver(){return racers[this.tier];}
  steer(dt:number,cars:Body[]){
    const b=this.rival, driver=this.driver;
    const range=29+this.tier*16;
    let best=-Infinity,target=this.lane;
    for(const x of [driver.lane,0,-2.7,3.62,-3.62]){
      let score=-Math.abs(x-driver.lane)*.5-Math.abs(x-this.lane)*1.25;
      for(const other of cars){
        if(other===b || !other.vehicle)continue;
        const gap=b.z-other.z;
        if(gap < -5 || gap>range || Math.abs(other.x-x)>2.5)continue;
        score-=(range-gap)*(other.vz>0?2:1);
      }
      if(score>best){best=score;target=x;}
    }
    this.lane=target;
    const cap=(v:number,n:number)=>Math.max(-n,Math.min(n,v));
    const desired=cap((target-b.x)*2.6,3+this.tier*1.6);
    b.vx+=cap(desired-b.vx,dt*(9+this.tier*4));
    b.vz+=cap(-driver.max-b.vz,dt*driver.accel);
    b.a=Math.atan2(-b.vx,Math.max(14,-b.vz));
  }
  finish(p:Body,h:number,oldPlayer:number,oldRival:number){
    const crossing=(before:number,after:number)=>after<=forestCenter?(before-forestCenter)/Math.max(.0001,before-after):Infinity;
    const a=crossing(oldPlayer,p.z),b=crossing(oldRival,this.rival.z);
    if(!Number.isFinite(Math.min(a,b)))return;
    const elapsed=(this.time-h+h*Math.min(a,b)).toFixed(2);
    this.result=`${a<=b?'You win':this.driver.name+' wins'} · Poop Elisha Forest · ${elapsed} s`;
  }
}
