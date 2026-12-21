import type {Scene} from 'three';
import {box,car,group,sign} from './city';
import {closures,bridge,routeClearance} from './bridge';
import {body,contact,type Body} from './physics';
import {height,highway,northEdge,cityUnits,station,stationRoad,southRoad} from './shared';

// Each player's wanted state controls both this scene group and its collision set.
export function roadblocks(scene:Scene){
  const root=group(scene),lights=[] as ReturnType<typeof box>[];
  const barriers:Body[]=[];
  function wall(x:number,z:number,len:number,a=0){
    const row=group(root,x,9,z);row.rotation.y=a;
    barriers.push({...body(x,z,'car',a),w:len/2,d:.64,inv:0});
    box(row,'#d1d5db',0,.4,0,len,.8,1.25);
    box(row,'#172c54',0,1,0,len,.58,.68);
    for(let i=-len/2+1;i<len/2;i+=2)box(row,'#f6f4e8',i,1,0,.55,.57,.71).rotation.z=-.38;
    for(const s of [-1,1])lights.push(box(row,s===1?'!#ff2325':'!#318cff',s*len*.28,1.49,0,1,.38,.53));
  }
  for(const z of closures){
    wall(0,z,14);
    for(const s of [-1,1]){
      box(root,'#252e3c',s*3,10.65,z,.14,2,.14);
      sign(root,'POLICE   /   ROAD CLOSED',0,11.36,z+s*.12,7,s>0?0:Math.PI,true);
    }
  }
  // Seal the open forecourt shoulders without obstructing its highway exit.
  wall(23,-222,36);wall(23,-264,36);wall(41,-243,42,Math.PI/2);
  return (active:boolean,t:number)=>{
    root.visible=active;
    lights.forEach((v,i)=>v.visible=(Math.floor(t/145)+i)%2===0);
    return active?barriers:[];
  };
}
const streets:{x:number;z:number}[]=[];
for(let x=-96;x<=96;x+=12)for(const z of [-60,-36,-12,12,36,60])streets.push({x,z});
for(let x=-770;x<680;x+=12)streets.push({x,z:96});
for(let z=96;z<=210;z+=12)for(const x of [-96,-48,0,48,96])streets.push({x,z});
for(let x=-84;x<=84;x+=12)streets.push({x,z:southRoad});
for(let x=-120;x<=108;x+=12)streets.push({x,z:163});
for(const x of [station-9,station+9,station+21])streets.push({x,z:stationRoad});
for(let z=108;z<=168;z+=12)streets.push({x:175,z});
for(const x of [-54,54])for(let z=-142;z<=-94;z+=12)streets.push({x,z});
for(let x=-54;x<=54;x+=12)for(const z of [-142,-94])streets.push({x,z});
const deck=bridge.flat();
export function patrol(scene:Scene, blocked:(x:number,z:number,r:number)=>boolean, activeCars:Body[]){
  let serial=0;
  const units=Array.from({length:cityUnits},()=>{
    const mesh=car(scene,'#263546');
    mesh.visible=false;
    for(const side of [-1,1]) box(mesh,'#eceff5',side*0.95,0.6,0,0.05,0.45,2.4);
    const red=box(mesh,'!#ff4c51',-0.36,1.5,0,0.7,0.17,0.31);
    const blue=box(mesh,'!#62bbff',0.36,1.5,0,0.7,0.17,0.31);
    return {mesh,red,blue,b:body(0,0,'car'),token:0,stuck:0};
  });

  return function pursue(target:Body,active:boolean,dt:number,t:number){
    activeCars.length=0;
    const city=target.z>=-150;
    const onBridge=!city && routeClearance(target.x,target.z) && target.x< -6;
    const freeway=highway(target.x,target.z);
    const clear=(x:number,z:number)=>z>northEdge && z<238 && !blocked(x,z,1.1) &&
      !closures.some(v=>Math.abs(v-z)<2.5 && Math.abs(x)<8) &&
      (!onBridge || deck.some(p=>(p.x-x)**2+(p.z-z)**2<30));
    return units.map((unit,i)=>{
      const {mesh,b,red,blue}=unit;
      if(!active || (!city && i>=3)){mesh.visible=false;unit.token=0;return 0;}
      const distance=()=>Math.hypot(target.x-b.x,target.z-b.z);
      if(!mesh.visible || distance()>125 || unit.stuck>3){
        unit.stuck=unit.token=0;mesh.visible=false;
        const options=city?streets:onBridge?deck:[];
        const choices=options.filter(p=>{
          const d=Math.hypot(target.x-p.x,target.z-p.z);
          return d>=30 && d<=68;
        });
        for(let j=0;j<choices.length+48;j++){
          const a=target.a+i*2.094+j*0.37, r=34+6*i;
          const candidate=j<choices.length?choices[(Math.floor(i*choices.length/6)+j)%choices.length]:null;
          const x=candidate?.x??(freeway?(i%2?2.4:-2.4):target.x+Math.sin(a)*r);
          const z=candidate?.z??(freeway?target.z+(j%2?-r:r):target.z+Math.cos(a)*r);
          if(freeway && closures.some(v=>(target.z-v)*(z-v)<0))continue;
          if(!clear(x,z) || units.some(u=>u.mesh.visible && Math.hypot(u.b.x-x,u.b.z-z)<6)) continue;
          b.x=x;b.z=z;mesh.visible=true;break;
        }
        if(!mesh.visible)return 0;
      }
      // A gap breaks the streak even if the same cruiser catches up again
      // before the next world sync. Allow only numerical round-off.
      if(unit.token && !contact({...b,d:b.d+0.0001,w:b.w+0.0001},target))unit.token=0;
      activeCars.push(b);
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
