import type {Scene} from 'three';
import {box,car} from './city';
import {body,contact,type Body} from './physics';
import {height,highway,northEdge} from './shared';

export function patrol(scene:Scene, blocked:(x:number,z:number,r:number)=>boolean){
  let serial=0;
  const units=Array.from({length:3},()=>{
    const mesh=car(scene,'#263546');
    mesh.visible=false;
    for(const side of [-1,1]) box(mesh,'#eceff5',side*0.95,0.6,0,0.05,0.45,2.4);
    const red=box(mesh,'!#ff4c51',-0.36,1.5,0,0.7,0.17,0.31);
    const blue=box(mesh,'!#62bbff',0.36,1.5,0,0.7,0.17,0.31);
    return {mesh,red,blue,b:body(0,0,'car'),token:0,stuck:0};
  });
  const clear=(x:number,z:number)=>z>northEdge && z<238 && !highway(x,z) && !blocked(x,z,1.1);
  return function pursue(target:Body,active:boolean,dt:number,t:number){
    const enabled=active && !highway(target.x,target.z);
    return units.map((unit,i)=>{
      const {mesh,b,red,blue}=unit;
      if(!enabled){mesh.visible=false;unit.token=0;return 0;}
      const distance=()=>Math.hypot(target.x-b.x,target.z-b.z);
      if(!mesh.visible || distance()>125 || unit.stuck>3){
        unit.stuck=unit.token=0;mesh.visible=false;
        for(let j=0;j<48;j++){
          const a=target.a+i*2.094+j*0.37, r=34+6*i;
          const x=target.x+Math.sin(a)*r,z=target.z+Math.cos(a)*r;
          if(!clear(x,z) || units.some(u=>u.mesh.visible && Math.hypot(u.b.x-x,u.b.z-z)<6)) continue;
          b.x=x;b.z=z;mesh.visible=true;break;
        }
        if(!mesh.visible)return 0;
      }
      // A gap breaks the streak even if the same cruiser catches up again
      // before the next world sync. Allow only numerical round-off.
      if(unit.token && !contact({...b,d:b.d+0.0001,w:b.w+0.0001},target))unit.token=0;
      const range=distance();
      b.a=Math.atan2(b.x-target.x,b.z-target.z);
      const travel=Math.min(range,dt*(target.vehicle?37:12));
      // Substep the chase and stop the bumper at the actual contact plane.
      for(let left=travel;left>0;left-=0.3){
        if(contact(b,target))break;
        const step=Math.min(left,0.3);
        for(const offset of [0,0.65,-0.65,1.25,-1.25]){
          const a=b.a+offset*(i%2?-1:1),x=b.x-Math.sin(a)*step,z=b.z-Math.cos(a)*step;
          if(clear(x,z) && !units.some(u=>u!==unit && u.mesh.visible && Math.hypot(x-u.b.x,z-u.b.z)<3.5)){
            b.x=x;b.z=z;break;
          }
        }
      }
      const hit=contact(b,target);
      if(hit){
        b.x-=hit.nx*hit.depth;b.z-=hit.nz*hit.depth;
        unit.token ||= ++serial;
      }else unit.token=0;
      unit.stuck=!hit && distance()>=range-0.01 ? unit.stuck+dt : 0;
      mesh.position.set(b.x,height(b.x,b.z)+0.09,b.z);
      mesh.rotation.y=b.a;
      red.visible=Math.floor(t/180+i)%2===0;blue.visible=!red.visible;
      return unit.token;
    });
  };
}
