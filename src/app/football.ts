import type {Peer} from './shared';

export const sx=385, sz=16, radius=.11;
export const atStadium=(p:{x:number;z:number})=>Math.abs(p.x-sx)<55 && Math.abs(p.z-sz)<76;
export const actions:Record<string,string>={j:'pass',k:'shoot',l:'cross',h:'slide',q:'left',r:'right'};
export const sides=['Blue','Red'];
export type Member={side:number; keeper:boolean; move:string; at:number; joined:number};
const kickoff=()=>({x:0,z:0,y:radius,vx:0,vz:0,vy:0,wx:0,wz:0,spin:0});
export type Match={ball:ReturnType<typeof kickoff>; roster:Record<string,Member>; score:number[]; announcement:string; until:number; invite?:string};
export const duration=(move:string)=>move==='slide'?740:move==='left'||move==='right'?860:380;
export function formation(m:Match,id:string){
  const member=m.roster[id], dir=member.side?-1:1;
  const index=Object.values(m.roster).filter(q=>q.side===member.side && q.joined<member.joined).length;
  return {x:sx+(index?((index-1)%5-2)*5:0),z:sz+dir*(member.keeper?50:index?11+Math.floor((index-1)/5)*10:1.25),a:member.side?Math.PI:0};
}
export class Football {
  state:Match={ball:kickoff(),roster:{},score:[0,0],announcement:'',until:0};
  invites=new Map<string,{name:string;until:number}>();
  last=0; lastInvite=0; serial=0; touch?:{id:string;side:number;name:string;at:number};
  tick(players:Peer[],p:Peer,now:number,act:unknown,move:unknown,restricted:boolean){
    const m=this.state, roster=m.roster;
    for(const id of Object.keys(roster)){
      const q=players.find(v=>v.id===id);
      if(!q || q.drive || q.ride || !q.hp || (!atStadium(q)&&now-roster[id].joined>1500) || (id===p.id && (restricted || act==='leaveBall'))) delete roster[id];
    }
    for(const [id,i] of this.invites) if(now>i.until || !roster[i.name] || (id===p.id && act==='declineBall'))this.invites.delete(id);
    if(!Object.keys(roster).length){m.ball=kickoff();this.touch=undefined;m.score=[0,0];m.until=0;this.lastInvite=0;}
    const count=(side:number)=>Object.values(roster).filter(v=>v.side===side).length;
    const allowed=players.includes(p)&&p.hp>0&&!restricted&&!p.resting&&!p.drive&&!p.ride;
    const local=atStadium(p);
    if(allowed && !roster[p.id] && ((local && (act==='joinBall'||act==='inviteBall')) || (act==='acceptBall'&&this.invites.has(p.id)))){
      const side=count(0)<=count(1)?0:1;
      roster[p.id]={side,keeper:false,at:0,move:'',joined:this.serial=Math.max(now,this.serial+1)};
      this.invites.delete(p.id);
      Object.assign(p,formation(m,p.id),{rooftop:false});
    }
    const member=roster[p.id];
    if(member && allowed && local){
      if(act==='inviteBall' && now-this.lastInvite>10000){
        this.lastInvite=now;
        for(const q of players)if(!roster[q.id])this.invites.set(q.id,{name:p.id,until:now+45000});
      }
      if(act==='keeper' && !Object.values(roster).some(q=>q!==member&&q.side===member.side&&q.keeper)){
        member.keeper=!member.keeper;
        Object.assign(p,formation(m,p.id));
      }
    }
    let remaining=Math.min(.6,(now-this.last)/1000);this.last=now;
    if(Object.keys(roster).length)while(remaining>0){
      const dt=Math.min(remaining,1/150);
      this.step(dt,players,now-remaining*1000);remaining-=dt;
    }
    if(member&&allowed&&local&&act==='football'&&typeof move==='string'&&Object.values(actions).includes(move)&&now-member.at>=duration(member.move)){
      const dive=move==='left'||move==='right';
      if(!dive || member.keeper){
        member.move=move;member.at=now;
        const b=m.ball, dx=b.x+sx-p.x,dz=b.z+sz-p.z;
        if(!dive && move!=='slide' && Math.hypot(dx,dz)<2.15 && b.y<1.5){
          const [speed,lift]=move==='pass'?[13,1]:move==='cross'?[20,10]:[31,4.4];
          b.vx=-Math.sin(p.a)*speed;b.vz=-Math.cos(p.a)*speed;b.vy=lift;
          b.spin=Math.max(-10,Math.min(10,(dx*Math.cos(p.a)-dz*Math.sin(p.a))*8));
          b.wx=b.vz*2;b.wz=-b.vx*2;
          this.touch={id:p.id,side:member.side,name:p.name,at:now};
        }
      }
    }
    const host=this.invites.get(p.id)?.name;
    return {...m,invite:host?players.find(q=>q.id===host)?.name:undefined};
  }
  step(dt:number,players:Peer[],now:number){
    const m=this.state,b=m.ball;
    const air=b.y>radius+.001||b.vy>0;
    const speed=Math.hypot(b.vx,b.vz);
    const drag=air?Math.exp(-.006*speed*dt):Math.max(0,1-1.65*dt/Math.max(.001,speed));
    const curve=b.spin*.015*dt,oldX=b.vx;
    b.vx=drag*(b.vx+curve*b.vz);b.vz=drag*(b.vz-curve*oldX);b.spin*=Math.exp(-dt*(air?.36:2));
    b.vy-=9.81*dt;b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;
    if(b.y<=radius){
      b.y=radius;
      if(b.vy<-.65){b.vy*=-.61;b.vx*=.91;b.vz*=.91;}else b.vy=0;
      const grip=1-Math.exp(-dt*32);
      b.wx+=(b.vz/radius-b.wx)*grip;b.wz+=(-b.vx/radius-b.wz)*grip;
    }
    for(const q of players){
      const f=m.roster[q.id];if(!f || (this.touch?.id===q.id && now-this.touch.at<260))continue;
      const active=now-f.at<duration(f.move),slide=active&&f.move==='slide',dive=active&&f.keeper&&['left','right'].includes(f.move);
      const dx=b.x+sx-q.x,dz=b.z+sz-q.z,d=Math.hypot(dx,dz);
      if(d>(dive?1.42:slide?1.28:.59)||b.y>(dive?2.45:slide?.65:1.7))continue;
      const nx=slide||!d?-Math.sin(q.a):dx/d,nz=slide||!d?-Math.cos(q.a):dz/d;
      const power=Math.max(slide?10:dive?8:3.6,-1.56*(nx*b.vx+nz*b.vz));
      b.vx+=power*nx;b.vz+=power*nz;b.vy=dive?3:slide?1:.36;
      this.touch={id:q.id,side:f.side,name:q.name,at:now};
    }
    const end=Math.sign(b.z);
    if(Math.abs(Math.abs(b.z)-52.5)<.17 && ((Math.abs(Math.abs(b.x)-3.66)<.17 && b.y<2.5)||(Math.abs(b.x)<3.8 && Math.abs(b.y-2.44)<.17))){
      b.z=end*52.32;b.vz=-end*Math.abs(b.vz)*.67;
    }
    if(Math.abs(b.x)>34-radius){b.x=Math.sign(b.x)*(34-radius);b.vx*=-.68;}
    if(Math.abs(b.z)>52.5+radius){
      if(Math.abs(b.x)<3.66-radius && b.y<2.44-radius){
        // Blue defends +Z. Award by goal line, never by the kicker's affiliation.
        const winner=end>0?1:0,own=this.touch?.side===1-winner;
        m.score[winner]++;m.until=now+4800;
        m.announcement=`${own?'Own goal':'Goal'}${this.touch?' · '+this.touch.name:''} · ${sides[winner]} score!`;
        m.ball=kickoff();this.touch=undefined;
      }else{b.z=end*52.3;b.vz*=-.62;}
    }
  }
}
