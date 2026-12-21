import * as T from 'three';
import {box,sign,type Surface} from './city';
import {sx,sz,radius,duration,type Member,type Match} from './football';

export function stadium(scene:T.Scene,fixed:T.Group,block:(x:number,z:number,w:number,d:number)=>void){
  const white='!#f5fbff', steel='#414d60';
  function put(c:Surface,x:number,y:number,z:number,w:number,h:number,d:number,g?:T.BufferGeometry){
    return box(fixed,c,sx+x,y,sz+z,w,h,d,g);
  }
  const line=(x:number,z:number,w:number,d:number)=>put(white,x,.056,z,w,.012,d);
  put('#45683c',0,.01,0,80,.04,118);
  for(let i=0;i<14;i++)put(i%2?'#448454':'#4d905b',0,.036,-48.75+7.5*i,68,.023,7.5);
  line(0,0,68,.13);
  put(white,0,.064,0,1,1,1,new T.RingGeometry(9.03,9.15,72)).rotation.x=-Math.PI/2;
  line(0,0,.3,.3);
  for(const side of [-1,1]){
    line(side*34,0,.13,105);line(0,side*52.5,68,.13);line(0,side*41.5,.3,.3);
    for(const [w,d] of [[40.32,16.5],[18.32,5.5]]){
      line(0,side*(52.5-d),w,.13);
      for(const end of [-1,1])line(end*w/2,side*(52.5-d/2),.13,d);
    }
    const arc=Math.acos(5.5/9.15);
    put(white,0,.064,side*41.5,1,1,1,new T.RingGeometry(9.03,9.15,32,1,side*Math.PI/2-arc,2*arc)).rotation.x=-Math.PI/2;
    put(white,0,2.55,side*52.5,7.56,.12,.12);
    for(let i=-15;i<=15;i++){
      put('#ccd5db',i*.244,1.27,side*54.5,.018,2.44,.018);
      put('#ccd5db',i*.244,2.49,side*53.5,.018,.018,2);
    }
    for(let i=0;i<=10;i++)put('#ccd5db',0,.05+i*.244,side*54.5,7.32,.018,.018);
    for(const end of [-1,1]){
      put(white,end*3.72,1.3,side*52.5,.12,2.5,.12);
      block(sx+end*3.72,sz+side*52.5,.12,.12);
      for(let i=0;i<=10;i++)put('#ccd5db',end*3.66,.05+i*.244,side*53.5,.018,.018,2);
      put(steel,end*39,10,side*57,.4,20,.4);
      put(steel,end*39,20,side*57,6,2,.6);
      for(let i=-3;i<=3;i++)put(white,end*39+i*.79,20,side*56.66,.66,1.55,.1);
    }
    const color=side===1?'#365990':'#ae373a';
    // Section breaks leave the south and north entrances open.
    for(let i=0;i<10;i++){
      const h=1+i*.76;
      put(steel,side*(40+i*1.18),h/2,0,1.2,h,116);
      for(let j=-3;j<=3;j++)put(i===5?white:color,side*(40+i*1.18),h+.22,j*16.5,.74,.44,15.3);
      for(const end of [-1,1]){
        put(steel,end*28,h/2,side*(59+i),46,h,1.05);
        put(i===5?white:color,end*28,h+.22,side*(59+i),45,.44,.68);
      }
    }
    for(const end of [-1,1])block(sx+end*28,sz+side*63.5,46,10.2);
    for(let i=-2;i<=2;i++)block(sx+side*45.3,sz+i*23.2,12,23.2);
    put(steel,side*46,11,0,15,.4,116);
    put(white,side*38.5,10.92,0,.16,.18,116);
    for(let i=-3;i<=3;i++)put(steel,side*50,9,i*18,.45,4,.45);
  }
  sign(scene,'Football Stadium',sx,6,sz+68.6,11);
  for(const side of [-1,1])put(steel,side*5.2,3,68,.3,6,.3);
}

export function ballView(scene:T.Scene){
  const ball=new T.Mesh(new T.SphereGeometry(radius,32,20),new T.MeshStandardMaterial({color:0xffffff}));
  scene.add(ball);
  const patch=new T.CircleGeometry(radius*.33,5),ink=new T.MeshStandardMaterial({color:0x111420});
  const dirs=new T.IcosahedronGeometry(1).attributes.position;
  const seen=new Set<string>();
  for(let i=0;i<dirs.count;i++){
    const v=new T.Vector3().fromBufferAttribute(dirs,i),key=v.toArray().join();
    if(seen.has(key))continue;seen.add(key);
    const m=new T.Mesh(patch,ink);m.position.copy(v).multiplyScalar(radius*1.002);m.lookAt(v);ball.add(m);
  }
  const shadow=new T.Mesh(new T.CircleGeometry(.145,24),new T.MeshBasicMaterial({color:0x091e15,transparent:true,opacity:.48}));
  shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  const target=new T.Vector3(),axis=new T.Vector3();
  return (b:Match['ball'],dt:number,lead:number)=>{
    target.set(sx+b.x+b.vx*lead,.05+Math.max(radius,b.y+b.vy*lead-4.905*lead*lead),sz+b.z+b.vz*lead);
    ball.position.lerp(target,ball.position.distanceToSquared(target)>16?1:1-Math.exp(-dt*36));
    axis.set(b.wx,b.spin,b.wz);const angle=axis.length()*dt;
    if(angle)ball.rotateOnWorldAxis(axis.normalize(),angle);
    shadow.position.set(ball.position.x,.075,ball.position.z);
  };
}
export function animateFootball(g:T.Group,f:Member,now:number){
  const t=(now-f.at)/duration(f.move);if(t<0||t>1)return;
  const k=Math.sin(t*Math.PI);
  if(f.move==='slide'){
    g.rotateX(-1.13*k);g.getObjectByName('rightHip')!.rotation.x-=.6*k;
  }else if(f.move==='left'||f.move==='right'){
    g.rotateZ((f.move==='left'?-1:1)*1.3*k);g.position.y+=.63*k;
    for(const arm of ['leftArm','rightArm'])g.getObjectByName(arm)!.rotation.x=-2.8*k;
  }else g.getObjectByName('rightHip')!.rotation.x-=k*1.35;
}
