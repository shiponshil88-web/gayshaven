import * as T from 'three';
import {box, sign, texture, type Surface} from './city';
import {parkX,parkZ,towerX,towerZ,roofY} from './shared';

type Block = (x:number,z:number,w:number,d:number)=>void;
const tau=Math.PI*2;
export function landmarks(scene:T.Scene,fixed:T.Group,block:Block,lights:T.MeshStandardMaterial[]) {
  const drum=new T.CylinderGeometry(.5,.5,1,96);
  const globe=new T.SphereGeometry(.5,24,16);
  const white='#eef3f6', steel='#aac4d4', navy='#17384d', gold='#dbab4b';
  function at(cx:number,cz:number){
    return (c:Surface,x:number,y:number,z:number,w:number,h:number,d:number,g?:T.BufferGeometry)=>
      box(fixed,c,cx+x,y,cz+z,w,h,d,g);
  }
  const t=at(towerX,towerZ);
  const glass = new T.MeshStandardMaterial({color:0x2879a6,roughness:.17,metalness:.23,emissive:0x071c31});
  // Tangential turn from the west cross street into Qasim Avenue.
  function curve(color:string,inner:number,outer:number,y:number,start=0,length=Math.PI/2){
    const arc=new T.RingGeometry(inner,outer,48,1,Math.PI+start,length);
    t(color,0,y,-3,1,1,1,arc).rotation.x=-Math.PI/2;
  }
  curve('#303039',18,28,.062);
  curve('#a3a2a0',16.2,18,.154);
  for(const radius of [18.4,27.6])curve('#dedddb',radius,radius+.09,.085);
  for(let i=0;i<6;i++)curve('#ffc439',22.92,23.08,.105,(i+.22)*Math.PI/12,.13);
  // Leave the south bay open. Each storefront follows the radius of the podium.
  t('#d7d5cd',0,.025,0,26,.05,26,drum);
  t(glass,0,8.5,0,25.8,8,25.8,drum);
  for(const y of [4.5,8.5,12.5]){
    t(white,0,y,0,26.7,.72,26.7,drum);
    t(steel,0,y-.41,0,26.4,.12,26.4,drum);
  }
  for(let i=0;i<20;i++){
    const a=i*tau/20, dx=Math.sin(a), dz=Math.cos(a);
    const bay=(c:Surface,r:number,y:number,w:number,h:number,d:number)=>{
      const m=t(c,dx*r,y,dz*r,w,h,d);m.rotation.y=a;return m;
    };
    if(i){
      bay(i%2?navy:glass,12.6,2,4.05,4,.15);
      bay(steel,12.75,2,.09,4,.1);
      bay(white,13.1,3.34,4.22,.15,1.5);
      bay('!#ffe7b4',13.82,3.32,3.9,.075,.08);
      for(const offset of [-.11,0,.11]) block(towerX+12.6*Math.sin(a+offset),towerZ+12.6*Math.cos(a+offset),1.35,1.35);
    }
    const edge=a+tau/40;
    t(white,12.85*Math.sin(edge),6,12.85*Math.cos(edge),.29,12,.29,drum);
  }
  t(navy,0,3.62,13.42,6.8,.26,2.6);
  sign(scene,'Qasim Real Estates',towerX,4.25,towerZ+14.75,8);
  t('#e4ded2',0,2.15,2,19,4.3,.4);
  block(towerX,towerZ+2,19,.4);
  for(const side of [-1,1]){
    t(steel,side*.68,1.55,2.26,1.33,3.1,.11);
    t(navy,side*1.46,1.6,2.3,.18,3.2,.19);
    t('!#fff4dc',side*3,4,7,.24,.1,6);
  }
  sign(scene,'E  •  Roof',towerX,3.54,towerZ+2.3,2.96);
  t(gold,4.5,2.1,2.29,2.35,2.68,.16);
  const portrait=box(scene,navy,towerX+4.5,2.1,towerZ+2.41,2.15,2.48,.1);
  sign(scene,'Qasim  •  E',towerX+4.5,.52,towerZ+2.46,2.2);
  const monogram=sign(scene,'Qasim',towerX+4.5,2.15,towerZ+2.48,1.98);
  let previous:T.MeshBasicMaterial|undefined;
  function updatePortrait(){
    const data=localStorage.ghQasim;
    if(!data)return;
    const map=new T.TextureLoader().load(data);
    map.colorSpace=T.SRGBColorSpace;
    previous?.map?.dispose();previous?.dispose();
    portrait.material=previous=new T.MeshBasicMaterial({map});
    monogram.visible=false;
  }
  updatePortrait();
  // Recessed blue curtain wall, spandrels, continuous fins and a stepped crown.
  const shaft = roofY - 15, middle = 12.5 + shaft/2;
  const accent = new T.MeshStandardMaterial({color:0x87bbd6,emissive:0x75dcff});
  const warm = new T.MeshStandardMaterial({color:0x396f92,emissive:0xffcb80});
  lights.push(accent,warm);
  t(glass,0,middle,0,18,shaft,16);
  for(let i=0;i<Math.floor(shaft/3.5);i++){
    const y=13+i*3.5;
    if(i%4===0)t(accent,0,y-.34,0,18.49,.19,16.49);
    for(const side of [-1,1])for(let j=-4;j<=4;j++) {
      if((j+6+i*3)%5<3)t(warm,(j+.5)*1.5,y+1.73,side*8.04,1.34,1.42,.07);
      if((j+5+i*2)%4<2)t(warm,side*9.04,y+1.73,(j+.5)*1.58,.07,1.42,1.41);
    }
    t(navy,0,y,0,18.13,.53,16.13);
    t(steel,0,y+.31,0,18.16,.09,16.16);
    if(i%5===0)t('#5892b9',0,y+1.9,0,18.04,2.94,16.04);
  }
  for(const side of [-1,1]){
    for(let i=-6;i<=6;i++) t(steel,i*1.5,middle,side*8.14,.095,shaft,.19);
    for(let i=-5;i<=5;i++) t(steel,side*9.14,middle,i*1.58,.19,shaft,.095);
    for(const end of [-1,1]) t(white,side*9,middle,end*8,.54,shaft,.54);
  }
  for(const y of [roofY-9,roofY-5,roofY-3]) t(white,0,y,0,19,.58,17);
  for(const side of [-1,1])for(const end of [-1,1])
    t(accent,side*9.23,middle,end*8.23,.24,shaft,.24);
  for(const y of [roofY-8.6,roofY-4.6,roofY-3.4])t(accent,0,y,0,19.1,.2,17.1);
  t(warm,0,roofY-1.72,0,20.12,.58,18.12);
  t(accent,0,roofY-.31,0,22.1,.24,20.1);
  t(navy,0,roofY-2,0,20,2,18);
  t(white,0,roofY-.5,0,22,1,20);
  t('#3b5059',0,roofY+.015,0,16,.03,16,drum);
  t('#ffcb38',0,roofY+.045,0,1,1,1,new T.RingGeometry(7,7.35,96)).rotation.x=-Math.PI/2;
  for(const side of [-1,1])t(white,side*1.8,roofY+.05,0,.9,.035,6);
  t(white,0,roofY+.05,0,3,.035,.9);
  t(steel,0,roofY+.04,8.65,3,.08,1.6);
  sign(scene,'E  •  Lobby',towerX,roofY+.1,towerZ+8.65,2.8).rotation.x=-Math.PI/2;

  const p=at(parkX,parkZ), stone='#f5dfb7', paving='#d6c6aa';
  const turf=texture(512,512,c=>{
    c.fillStyle='#478137';c.fillRect(0,0,512,512);
    const tones=['#24612c','#528d36','#89ad42','#356e30','#a3c65b'];
    for(let i=0;i<60000;i++){
      const x=Math.random()*512,y=Math.random()*512;
      c.strokeStyle=tones[i%5];c.beginPath();c.moveTo(x,y);
      c.lineTo(x+Math.random()*5-2.5,y-1-Math.random()*6);c.stroke();
    }
  });
  turf.wrapS=turf.wrapT=T.RepeatWrapping;turf.repeat.set(20,20);turf.anisotropy=4;
  const grass=new T.MeshStandardMaterial({map:turf,bumpMap:turf,bumpScale:.055,roughness:.99});
  p(grass,0,.015,0,1,1,1,new T.CircleGeometry(51,128)).rotation.x=-Math.PI/2;
  for(const [inner,outer] of [[14,21],[32,35],[46,49]]){
    p(paving,0,.052,0,1,1,1,new T.RingGeometry(inner,outer,128)).rotation.x=-Math.PI/2;
    p('#aa9371',0,.055,0,1,1,1,new T.RingGeometry(outer-.27,outer,128)).rotation.x=-Math.PI/2;
  }
  for(let i=0;i<4;i++) p(paving,0,.025+i*.003,0,3.6,.04,98).rotation.y=i*Math.PI/4;
  const frond=new T.SphereGeometry(.5,8,6), trunk=new T.CylinderGeometry(.17,.32,1,9);
  for(let i=0;i<24;i++){
    const a=(i+.5)*tau/24;
    for(const r of [25,41]){
      const x=r*Math.sin(a),z=r*Math.cos(a),h=6+1.2*Math.cos(a*7+r);
      p('#87623e',x,h/2,z,1,h,1,trunk);
      block(parkX+x,parkZ+z,.48,.48);
      for(let j=0;j<9;j++){
        const angle=j*tau/9+a;
        p(j%2?'#347538':'#5a9739',x+1.32*Math.sin(angle),h,z+1.32*Math.cos(angle),.88,.32,3.8,frond).rotation.set(j%2?.24:-.28,angle,0,'YXZ');
      }
      for(let j=-1;j<=1;j++) p('#337236',x+j*.68*Math.cos(a),.36,z-j*.68*Math.sin(a),1.4,.92,1.4,frond);
    }
  }
  const water=new T.MeshStandardMaterial({color:0x2cadd9,roughness:.15,emissive:0x074675});
  for(const [d,y,h,color] of [[29,.065,.13,paving],[23,.21,.28,stone],[20,.45,.44,stone],[19,.67,.08,water],[13,.76,.32,stone],[11,1,.2,gold],[10,1.3,.5,stone],[6,2,1.2,stone],[5.4,2.76,.32,gold]] as const)
    p(color,0,y,0,d,h,d,drum);
  p(stone,0,15.2,0,1,25,1,new T.CylinderGeometry(1.08,2.26,1,8));
  for(let i=0;i<8;i++){
    const a=i*tau/8,x=Math.sin(a),z=Math.cos(a);
    p(gold,x*1.69,15.2,z*1.69,.14,25,.14).rotation.set(-.047,a,0,'YXZ');
    // Bronze guardians and small jets on the basin perimeter.
    p('#93612d',4*x,3,4*z,1,2.9,1,new T.CylinderGeometry(.34,.7,1,8));
    p(gold,4*x,4.84,4*z,.86,.94,.86,globe);
    for(const side of [-1,1]) p(gold,4*x+side*.58*z,4.25,4*z-side*.58*x,.25,1.7,.25,drum).rotation.set(0,a,-side*.52,'YXZ');
    p('#89e5ff',8*x,1.43,8*z,.15,1.52,.15,drum);
    p('#b2f4ff',8*x,2.16,8*z,.38,.35,.38,globe);
  }
  p(gold,0,27.9,0,3.6,.52,3.6,drum);
  p('#ffc43e',0,30.35,0,4.55,4.55,4.55,globe);
  for(let i=0;i<24;i++){
    const a=i*tau/24;
    p(gold,2.93*Math.sin(a),30.35+2.93*Math.cos(a),0,.14,i%2?1:1.65,.2).rotation.z=-a;
  }
  return updatePortrait;
}
