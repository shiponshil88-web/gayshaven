import {bridge} from "./bridge";
import * as T from 'three';
import {height,forestCenter,fuelZ,southRoad,stationRoad,station} from './shared';
import {surface} from './surfaces';

type Point=[number,number];
type CrossSection=[Point,Point];
type Junction={x:number;z:number;r:number;arms:number[];walk:boolean;elbow:boolean};
const halfPi=Math.PI/2;
const directions:Point[]=[[1,0],[0,1],[-1,0],[0,-1]];

// Draw indexed strips together by finish. No mesh or draw call per curb segment.
export function streets(scene:T.Scene){
  const asphalt=surface('pass','#42454c'),paving=surface('slab','#bcbab5');
  const white=new T.MeshLambertMaterial({color:'#dedddb'}),yellow=new T.MeshLambertMaterial({color:'#ffc439'});
  const gravel=surface('rock','#967657');
  const batches=new Map<T.Material,{xyz:number[];uv:number[];faces:number[]}>();
  const sidewalks:number[][]=[];
  function strip(mat:T.Material,steps:number,span:number,section:(t:number)=>CrossSection,y=.055,y2=y){
    let data=batches.get(mat);
    if(!data){data={xyz:[],uv:[],faces:[]};batches.set(mat,data);}
    const {xyz,uv,faces}=data;
    let prev:CrossSection|undefined;
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=section(t),j=xyz.length/3;
      for(let k=0;k<2;k++){
        const [x,z]=p[k];xyz.push(x,height(x,z)+(k?y2:y),z);uv.push(k,t*span/8);
      }
      if(prev){
        const ax=xyz[3*j]-xyz[3*j-6],az=xyz[3*j+2]-xyz[3*j-4];
        const bx=xyz[3*j+3]-xyz[3*j-3],bz=xyz[3*j+5]-xyz[3*j-1];
        const dx=p[1][0]-p[0][0],dz=p[1][1]-p[0][1];
        if((ax+bx)*dz>(az+bz)*dx)faces.push(j-2,j-1,j,j,j-1,j+1);
        else faces.push(j-2,j,j-1,j,j+1,j-1);
        if(mat===paving && y===.155 && y===y2){
          const x=(p[0][0]+p[1][0]+prev[0][0]+prev[1][0])/4;
          const z=(p[0][1]+p[1][1]+prev[0][1]+prev[1][1])/4;
          sidewalks.push([x,z,Math.abs(dx)/2+Math.abs(ax+bx)/4,Math.abs(dz)/2+Math.abs(az+bz)/4]);
        }
      }
      prev=p;
    }
  }
  type Path=(t:number,offset:number)=>Point;
  function band(path:Path,mat:T.Material,n:number,len:number,a:number,b:number,y:number,end=y){
    strip(mat,n,len,t=>[path(t,a),path(t,b)],y,end);
  }
  function edge(path:Path,n:number,len:number,s:number,walk:boolean){
    band(path,white,n,len,s*4.55,s*4.65,.077);
    if(!walk)return;
    band(path,paving,n,len,s*5,s*6.85,.155);
    for(const d of [5,6.85])band(path,paving,n,len,s*d,s*d,.018,.155);
  }
  function center(path:Path,len:number,curved=false){
    const count=Math.max(1,Math.round(len/6));
    for(let k=0;k<count;k++)band((t,o)=>path((k+.25+t*.5)/count,o),yellow,curved?5:1,len/count/2,-.08,.08,.079);
  }
  function flush(){
    for(const [mat,{xyz,uv,faces}] of batches){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(faces);g.computeVertexNormals();
      mat.side=T.DoubleSide;
      const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;scene.add(mesh);
    }
    batches.clear();
  }
  const nodes:Junction[]=[];
  function junction(x:number,z:number,r:number,arms:number[],walk=true){
    const elbow=arms.length===2 && (arms[0]+2)%4!==arms[1];
    const node={x,z,r,arms,walk,elbow};nodes.push(node);
    if(!elbow){
      // Central unmarked box and the four approaches up to their tangencies.
      const across:Path=(t,o)=>[x+o,z-5+10*t];
      band(across,asphalt,10,10,-5,5,.055);
      for(const [d,[u,v]] of directions.entries()){
        if(!arms.includes(d)){
          edge((t,o)=>[x+u*o-v*(10*t-5),z+v*o+u*(10*t-5)],1,10,1,walk);
          continue;
        }
        const arm:Path=(t,o)=>[x+u*(5+t*(r-5))-v*o,z+v*(5+t*(r-5))+u*o];
        const n=Math.ceil(r-5);
        band(arm,asphalt,n,r-5,-5,5,.055);
        for(const s of [-1,1])if(!arms.includes((d+s+4)%4))edge(arm,n,r-5,s,walk);
      }
    }
    for(const sx of [-1,1])for(const sz of [-1,1]){
      if(!arms.includes(sx>0?0:2)||!arms.includes(sz>0?1:3))continue;
      const arc:Path=(t,o)=>[x+sx*(r-(r+o)*Math.cos(t*halfPi)),z+sz*(r-(r+o)*Math.sin(t*halfPi))];
      const n=24,len=r*halfPi;
      if(elbow){
        band(arc,asphalt,n,len,-5,5,.055);edge(arc,n,len,1,walk);center(arc,len,true);
      }else{
        // Fan from the old inside corner, without overlapping the straight approaches.
        strip(surface('lot','#42454c'),n,len,t=>[[x+sx*5,z+sz*5],arc(t,-5)]);
      }
      edge(arc,n,len,-1,walk);
    }
    return node;
  }
  const cross=[0,1,2,3];
  // Directions in map coordinates: east, south, west, north.
  junction(0,-142,19,[0,2,3],false);
  junction(0,-94,11,cross);
  for(const side of [-1,1]){
    const inward=side===1?2:0;
    junction(side*54,-142,17,side<0?[inward,1,3]:[inward,1],false);
    junction(side*54,-94,11,[inward,3],false);
    junction(side*96,-60,11,[inward,1]);
    for(const z of [-36,-12,12,36,60])junction(side*96,z,10,[inward,1,3]);
    junction(side*96,96,11,cross);
    for(const x of [side*48,side*95])junction(x,163,10,cross);
    junction(side*48,96,11,[0,1,2]);
  }
  for(const z of [-60,-36,-12,12,36,60,96,163])junction(0,z,11,cross);
  for(const x of [-357,-127]){
    junction(x,96,14,[0,1,2],false);
    junction(x,stationRoad,x===-357?14:11,[x===-357?0:2,3],false);
  }
  // Qasim connectors: cinema junction, station slip and southern return.
  junction(-127,163,10,[0,1,3],false);
  junction(115,163,10,[1,2]);
  junction(95,stationRoad,10,[0,1,3]);
  junction(115,stationRoad,10,[0,2,3]);
  junction(175,stationRoad,12,[2,3]);
  for(const x of [-48,0,48])junction(x,southRoad,10,[0,2,3]);
  for(const side of [-1,1])junction(side*95,southRoad,10,[side<0?0:2,3]);
  function run(x:number,z:number,to:number,vertical:boolean,walk=true){
    const start=vertical?z:x,len=to-start;if(len<=0)return;
    const path:Path=(t,o)=>vertical?[x+o,z+t*len]:[x+t*len,z+o];
    const n=vertical && z< -60 && to> -94?Math.ceil(len):1;
    band(path,asphalt,n,len,-5,5,.055);center(path,len);
    for(const s of [-1,1])edge(path,n,len,s,walk);
  }
  function line(axis:number,start:number,end:number,vertical:boolean,walk=true){
    const onLine=nodes.filter(p=>(vertical?p.x:p.z)===axis && (vertical?p.z:p.x)>=start && (vertical?p.z:p.x)<=end);
    const at=(p:Junction)=>vertical?p.z:p.x;
    let cursor=start;
    for(const node of onLine.sort((a,b)=>at(a)-at(b))){
      run(vertical?axis:cursor,vertical?cursor:axis,at(node)-node.r,vertical,walk);
      cursor=at(node)+node.r;
    }
    run(vertical?axis:cursor,vertical?cursor:axis,end,vertical,walk);
  }
  junction(175,96,12,cross);
  line(-142,-54,54,false,false);line(-94,-54,54,false);
  for(const side of [-1,1]){
    line(side*54,-142,-94,true,false);line(side*96,-60,96,true);
    line(side*48,96,southRoad,true);
    // Blend the original one-metre offset at the avenue instead of a step.
    const ease:Path=(t,o)=>[side*(96-t*t*(3-2*t))+o,107+t*22];
    band(ease,asphalt,16,22,-5,5,.055);center(ease,22,true);
    for(const s of [-1,1])edge(ease,16,22,s,true);
    line(side*95,129,southRoad,true);
  }
  for(const z of [-60,-36,-12,12,36,60])line(z,-96,96,false);
  line(0,-110,southRoad,true);line(96,-790,680,false);line(163,-127,115,false);
  line(southRoad,-95,95,false);
  line(115,163,stationRoad,true);line(175,96,stationRoad,true);
  for(const x of [-357,-127])line(x,96,stationRoad,true,false);
  line(stationRoad,-357,-127,false,false);
  // Leave an unmarked apron cut through the station-side curb.
  line(stationRoad,95,station-4,false);
  line(stationRoad,station+4,175,false);
  const apron:Path=(t,o)=>[station-4+8*t,stationRoad+o];
  band(apron,asphalt,1,8,-5,5,.055);center(apron,8);edge(apron,1,8,1,true);
  band(apron,paving,1,8,-8,-5,.055);
  flush();
  // West of Ittihad Square: approach the pit gate on the hill's natural grade.
  run(175,-226,84,true,false);
  const access:Path=(t,o)=>[199-(24+o)*Math.cos(t*halfPi),-226-(24+o)*Math.sin(t*halfPi)];
  band(access,asphalt,32,38,-5,5,.057);center(access,38,true);
  for(const s of [-1,1])edge(access,32,38,s,false);
  run(199,-250,217,false,false);
  bridge.forEach((line,k)=>{
    for(let i=1;i<line.length;i++){
      const p=line[i-1],q=line[i],len=Math.hypot(p.x-q.x,p.z-q.z);
      const ribbon=(mat:T.Material,side:number,a:number,b:number,y:number)=>strip(mat,1,len,t=>{
        const v=t?q:p;
        return [v.edge(side*v.half+a),v.edge(side*v.half+b)];
      },y);
      strip(asphalt,1,len,t=>{const v=t?q:p;return [v.edge(-v.half),v.edge(v.half)]},.061+k*.004);
      if(k!==2&&(p.x> -10||p.x< -55))continue;
      if(i%4<2)ribbon(yellow,0,-.1,.1,.095);
      for(const s of [-1,1])ribbon(white,s,-s*.62,-s*.45,.094);
    }
  });
  flush();
  // Highway entry and the forest turnout. The through lane stays straight for races.
  for(let z=-161;z>forestCenter;){
    const bottom=Math.max(forestCenter,z-300),len=z-bottom;
    const path:Path=(t,o)=>[o,z-t*len];
    band(path,asphalt,1,len,-5,5,.055);center(path,len);
    for(const [a,b] of [[z,Math.max(bottom,-432)],[Math.min(z,-548),bottom]])
      if(a>b)edge((t,o)=>[o,a+t*(b-a)],1,a-b,-1,false);
    let cursor=z;
    for(const [a,b] of [[fuelZ+7,fuelZ-7],[forestCenter+11,forestCenter]]){
      if(a<=bottom||b>=cursor)continue;
      if(a<cursor)edge((t,o)=>[o,cursor+t*(a-cursor)],1,cursor-a,1,false);
      cursor=b;
    }
    if(cursor>bottom)edge((t,o)=>[o,cursor+t*(bottom-cursor)],1,cursor-bottom,1,false);
    z=bottom;flush();
  }
  band((t,o)=>[5+50*t,forestCenter+o],gravel,1,50,-3,3,.055);
  for(const s of [-1,1]){
    const turn:Path=(t,o)=>[13-(8+o)*Math.cos(t*halfPi),forestCenter+s*(11-(8+o)*Math.sin(t*halfPi))];
    strip(gravel,20,12,t=>[[5,forestCenter+s*3],turn(t,0)]);
    band(turn,white,20,12,.32,.42,.081);
  }
  for(const side of [-1,1])band((t,o)=>[13+42*t,forestCenter+side*o],white,1,42,2.58,2.68,.081);
  flush();
  // Keep detailed curb collision samples local to each pedestrian.
  const cells=new Map<number,number[][]>();
  for(const rect of sidewalks){
    const [x,z,w,d]=rect;
    for(let i=Math.floor((x-w)/12);i<=Math.floor((x+w)/12);i++)
      for(let j=Math.floor((z-d)/12);j<=Math.floor((z+d)/12);j++){
        const key=i*2048+j;
        let bin=cells.get(key);
        if(!bin){bin=[];cells.set(key,bin);}
        bin.push(rect);
      }
  }
  return {bounds:sidewalks,contains(x:number,z:number){
    const bin=cells.get(Math.floor(x/12)*2048+Math.floor(z/12));
    if(bin)for(const r of bin)if(Math.abs(x-r[0])<=r[2] && Math.abs(z-r[1])<=r[3])return true;
    return false;
  }};
}
