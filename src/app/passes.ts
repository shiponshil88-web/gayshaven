import {surface} from './surfaces';
import * as T from 'three';
import {forestCenter,northEdge,passProfile,passStart,passLength,height} from './shared';
import {box,material,type Surface} from './city';

export function passes(scene:T.Scene,fixed:T.Group,rails:number[][]){
  const pavement=surface('pass','#42454c');
  for(const side of [0,-1,1]){
    const top=side?passStart:forestCenter, length=side?passLength:top-northEdge;
    const samples=Array.from({length:length+1},(_,i)=>{
      const z=top-i, p=passProfile(z,side||1);
      const left=side?p:passProfile(z,-1);
      return {z,split:Math.abs(p.x),left:Math.abs(left.x),x:side?p.x:0,w:side?p.scale:1};
    });
    // Integrate centreline distance, so bends keep the same dash length and texel scale.
    const distance=new Float32Array(samples.length);
    for(let i=1;i<samples.length;i++)distance[i]=distance[i-1]+Math.hypot(1,samples[i].x-samples[i-1].x);
    // Each strip follows the same one-metre stations as the wheel height field.
    function strip(c:Surface,u:number,v:number,lift:number,draw:(i:number,d:number)=>boolean,endLift=lift){
      const points=[],uv=[],indices=[];
      for(const [i,s] of samples.entries()){
        for(const edge of [u,v]){
          const x=s.x+edge*s.w;
          points.push(x,height(x,s.z)+(edge===u?lift:endLift),s.z);uv.push(edge===u?0:1,distance[i]/8);
        }
        if(i && draw(i,s.split)){
          const j=i*2;indices.push(j-2,j-1,j,j,j-1,j+1);
        }
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(indices);geo.computeVertexNormals();const stripMesh=new T.Mesh(geo,material(c));
      stripMesh.receiveShadow=true;scene.add(stripMesh);
    }
    const level=side ? .067+side*.004 : .055;
    strip(pavement,-5,5,level,()=>true);
    function shoulder(i:number,edge:number){
      if(!side && edge>0 && i<=11)return false;
      const gap=edge<0?samples[i].left:samples[i].split;
      return side===edge || gap>10.8 || (!side && gap===0);
    }
    strip('#606066',-5.55,-5,-.05,i=>shoulder(i,-1),level);
    strip('#606066',5,5.55,level,i=>shoulder(i,1),-.05);
    strip('#ffc439',-.08,.08,.088,(i,d)=>distance[i]%6<3 && (!side||d>7));
    for(const edge of [-1,1]){
      strip('#dedddb',edge*4.6-.055,edge*4.6+.055,.085,(i,d)=>{
        if(side)return edge===side||d>10.2;
        const split=edge<0?samples[i].left:samples[i].split;
        return (edge<0||i>11) && (split<.1||split>10.2);
      });
    }
    if(!side)continue;
    for(let i=0;i<length;i+=4){
      const a=samples[i],b=samples[i+4];
      if(a.split<39 || i%320<20)continue;
      const x=a.x-side*5.52*a.w, end=b.x-side*5.52*b.w;
      const y=height(x,a.z), dy=height(end,b.z)-y, yaw=Math.atan2(x-end,4), span=Math.hypot(x-end,4);
      const beam=box(fixed,'#abb4ba',(x+end)/2,y+dy/2+.72,a.z-2,.18,.29,Math.hypot(span,dy)+.04);
      beam.rotation.set(Math.atan2(dy,span),yaw,0,'YXZ');
      box(fixed,'#686e75',x,y+.43,a.z,.16,.92,.16);
      box(fixed,'!#ffcb71',x,y+.91,a.z,.18,.1,.18);
      rails.push([(x+end)/2,a.z-2,.18,span,yaw]);
    }
  }
}
