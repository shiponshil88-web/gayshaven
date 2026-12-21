import {surface} from './surfaces';
import * as T from 'three';
import {box, sign, type Surface} from './city';
import {mallX,mallZ} from './shared';

// The upper terrace and its ramps have solid plinths, so position alone
// determines floor height for both local and networked walkers.
export function mallFloor(x:number,z:number){
  const u=Math.abs(x-mallX),v=z-mallZ;
  if(u>20 || Math.abs(v)>30)return 0;
  return .08+(v<=-12?4.5:Math.abs(u-7)<2 && v<6?(6-v)*.25:0);
}
export function mall(scene:T.Scene,fixed:T.Group,block:(x:number,z:number,w:number,d:number)=>void){
  const ivory='#eee7da',metal='#374757',oak='#ac7349',gold='!#ffdb99',light='!#fff5db';
  const glass=new T.MeshStandardMaterial({color:0x76c8ef,transparent:true,opacity:.32,depthWrite:false,metalness:.24,roughness:.12,envMapIntensity:1.85});
  const globe=new T.SphereGeometry(.5,10,8),drum=new T.CylinderGeometry(.5,.5,1,20);
  const put=(c:Surface,x:number,y:number,z:number,w:number,h:number,d:number,g?:T.BufferGeometry)=>box(fixed,c,mallX+x,y,mallZ+z,w,h,d,g);
  const label=(text:string,x:number,y:number,z:number,w:number,r=0)=>sign(scene,text,mallX+x,y,mallZ+z,w,r);
  const stop=(x:number,z:number,w:number,d:number)=>block(mallX+x,mallZ+z,w,d);
  function solid(c:Surface,x:number,y:number,z:number,w:number,h:number,d:number){put(c,x,y,z,w,h,d);stop(x,z,w,d)}
  function planter(x:number,z:number){
    solid(ivory,x,.47,z,1.45,.8,1.45);
    put('#3c563a',x,.89,z,1.32,.06,1.32);
    for(let j=-1;j<=1;j++)put(j?'#498350':'#73a856',x+j*.34,1.34,z,.58,j?1.15:1.8,.81,globe).rotation.z=-j*.45;
  }
  // Drop-off loop, marked parking and entrance paving.
  put(surface('lot','#41464e'),0,.012,45,40,.076,20);
  put(surface('slab','#cecac0'),0,.045,32.5,40,.09,5);
  for(let j=-3;j<=3;j++)put(ivory,j*.85,.061,39,.46,.02,8);
  for(const s of [-1,1]){
    for(let j=0;j<5;j++)put(ivory,s*(6+j*3),.061,50,.11,.02,5);
    put('#d4d2ca',s*12,.11,35,16,.2,.32);
    planter(s*10,33);planter(s*18,33);
    solid(ivory,s*19.85,6,0,.3,12,60);
    solid(metal,s*12,1.95,30,16,3.9,.25);
    for(let j=0;j<4;j++){
      put('#236185',s*(6+j*4),2,30.15,3.8,3.7,.1);
      put(oak,s*(6+j*4),7.85,30.26,.24,8.2,.32);
    }
    solid(ivory,s*7.5,3,32.4,.7,6,.7);
    put(gold,s*7.5,3,32.78,.12,5.9,.06);
    put(glass,s*10,2,29.8,11,3.7,.09);
    put(ivory,s*14,12,0,12,.4,60);
    put(light,s*11,11.75,0,.34,.08,58);
  }
  solid(metal,0,6,-29.86,40,12,.28);
  put(glass,0,7.9,30,40,8.2,.16);
  for(let j=-10;j<=10;j++)put(metal,2*j,8,30,.1,8,.25);
  for(const y of [3.9,8,12])put(ivory,0,y,30,40.6,.32,.56);
  put(metal,0,5.7,31.9,18,.48,4.8);
  put(gold,0,5.69,34.34,18,.13,.1);
  put(metal,0,7.2,30.54,16,2.9,.6);
  label('Ahsan Mall',0,7.2,30.88,14).scale.y=2.2;
  label('ENTRANCE',0,4.43,30.3,5);
  put(glass,0,12,0,16,.14,60);
  for(let j=-28;j<=28;j+=4){
    put(metal,0,11.92,j,16,.28,.16);
    put(light,0,11.75,j,7,.06,.14);
  }
  put('#b6aca0',0,.01,0,40,.1,60);
  for(let x=-19;x<=19;x+=2)for(let z=-29;z<=29;z+=2)
    put(Math.abs(x)===11?'#b59779':ivory,x,z<-12?4.57:.07,z,1.968,.02,1.968);
  put('#c4b5a1',0,2.28,-21,40,4.56,18);
  const names=['Solstice','Thread','Pixel','Bloom','Forma','Orbit','Studio 8','Cedar'];
  for(const s of [-1,1]){
    const angle=-s*Math.PI/2;
    for(let i=0;i<4;i++){
      const z=-6+i*9,accent=['#456c84','#9c5944','#476354','#574561'][(i+(s+1))%4];
      solid(ivory,s*16,2.5,z-4.5,8,5,.18);
      put(accent,s*16,4.9,z,8,.28,9);
      put(light,s*15,4.73,z,.22,.08,7.7);
      put(accent,s*12,4.16,z,.28,1.42,9);
      label(names[i+(s===1?4:0)],s*11.82,4.15,z,5,angle);
      for(const end of [-1,1]){
        const at=z+end*2.9;
        solid(glass,s*12,1.8,at,.12,3.5,3.05);
        put(metal,s*12,1.8,z+end*1.38,.15,3.6,.1);
        solid(oak,s*13,.45,at,1.6,.8,2.7);
        put(gold,s*12.18,.82,at,.07,.06,2.7);
        for(let k=-1;k<=1;k++)put(k?accent:ivory,s*13,1.22,at+k*.78,.6,k?.68:1.05,.53,i%2?drum:undefined);
      }
      solid(accent,s*18.9,1.4,z,1.4,2.8,7);
      for(let j=0;j<3;j++)put(gold,s*18.17,.55+j*.88,z,.09,.07,6.8);
    }
    solid(ivory,s*16,2.5,25.5,8,5,.18);
    // Twin inclined walks, with continuous handrails and a level landing.
    const slope=Math.atan(.25),len=Math.hypot(18,4.5);
    put('#687785',s*7,2.23,-3,4,.2,len).rotation.x=slope;
    for(let i=0;i<36;i++)put('#aab4b8',s*7,.16+i*.125,5.75-i*.5,3.88,.028,.055).rotation.x=slope;
    for(const e of [-1,1]){
      const x=s*7+e*2;
      stop(x,-3,.15,18);
      put(glass,x,2.83,-3,.12,1,len).rotation.x=slope;
      put(gold,x,3.35,-3,.15,.11,len).rotation.x=slope;
      for(let j=0;j<18;j++)put(metal,x,(j+1)*.125,5.5-j,.16,(j+1)*.25,1);
    }
    solid(ivory,s*14.5,2.76,-12,11,5.52,.18);
    label('Food court  ↑',s*7,5.89,-12,4);
    for(const z of [10,20]){
      planter(s*8,z+2.6);
      solid(oak,s*8,.35,z,.92,.54,3.25);
      put(oak,s*8.42,.88,z,.12,.7,3.25);
    }
  }
  solid(oak,0,2.76,-12,10,5.52,.18);
  label('FOOD COURT',0,4.3,-11.87,8);
  solid(metal,0,.68,14,4,1.2,1.45);
  put(ivory,0,1.3,14,4.25,.12,1.6);
  label('Information',0,.76,14.76,3.3);
  put(metal,0,1.8,14,2.6,1,.15);
  label('Shops  •  Dining ↑',0,1.86,14.09,2.55);
  for(const [j,name] of ['Nori','Brick Oven','Citrus','Bean & Co.'].entries()){
    const x=-15+j*8;
    solid(oak,x,5.2,-26,7.5,1.25,2);
    put(ivory,x,5.86,-26,7.7,.14,2.2);
    put(metal,x,8,-26,7.6,1.6,2);
    label(name,x,8,-24.94,5);
    for(let i=-2;i<=2;i++)put(i%2?gold:light,x+i,6.06,-26,.59,.32,.59,drum);
    for(const z of [-21,-16]){
      solid(oak,x,5.28,z,2.4,.14,1.3);
      put(metal,x,4.91,z,.27,.7,.27);
      for(const e of [-1,1])for(const a of [-1,1]){
        solid('#406778',x+e*.68,4.84,z+a*1.15,.68,.54,.65);
        put('#406778',x+e*.68,5.39,z+a*1.43,.68,.68,.12);
      }
    }
  }
  solid(ivory,13.4,6.68,-26,.22,4.2,8);
  solid(ivory,18.2,6.68,-22,3.6,4.2,.22);
  label('Restrooms',16.6,8.1,-21.83,5.4);
  solid(metal,16.6,5.12,-29,6,1.1,1.1);
  put(glass,16.6,6.66,-29.6,5.8,1.6,.08);
}
