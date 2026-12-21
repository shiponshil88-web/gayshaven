import * as T from 'three';
import type { Surface } from './city';
import { towerX, towerZ } from './shared';

type Place = (c:Surface,x:number,y:number,z:number,w:number,h:number,d:number,g?:T.BufferGeometry)=>T.Mesh;

// Storeys and profiles are laid out west to east, not sampled on every visit.
const blocks = [
  [[18,1],[24,2],[15,3],[21,0]],
  [[25,3],[0,0],[22,4],[16,2]],
  [[14,2],[20,0],[26,1],[19,3]],
  [[23,4],[17,3],[21,2],[24,1]],
];
export function skyline(place:Place, block:(x:number,z:number,w:number,d:number)=>void, rand:()=>number){
  const panels = [0x25445c,0x384451,0x305668,0x343c51].map(color=>
    new T.MeshStandardMaterial({color,metalness:.48,roughness:.16,envMapIntensity:1.95}));
  // Recessed pane edges, a dim ceiling and a slim central mullion.
  const pane=document.createElement('canvas');pane.width=pane.height=64;
  const ctx=pane.getContext('2d')!;
  const light=ctx.createLinearGradient(0,0,0,64);
  light.addColorStop(0,'#242930');light.addColorStop(.18,'#fcfaf7');
  light.addColorStop(.65,'#d2d2d2');light.addColorStop(1,'#565961');
  ctx.fillStyle=light;ctx.fillRect(0,0,64,64);
  ctx.strokeStyle='#111822';ctx.lineWidth=4;ctx.strokeRect(0,0,64,64);
  ctx.fillStyle='#182330';ctx.fillRect(31,0,2,64);
  const recess=new T.CanvasTexture(pane);
  const lights = [0xffb65e,0xffdfab,0xd9f1ff,0x79caff].map(emissive=>
    new T.MeshStandardMaterial({map:recess,emissiveMap:recess,color:0x425e72,roughness:.17,metalness:.36,envMapIntensity:1.85,emissive}));
  const tapered = new T.BoxGeometry();
  const points = tapered.attributes.position;
  for(let i=0;i<points.count;i++) if(points.getY(i)>0) points.setX(i,points.getX(i)*.64);
  tapered.computeVertexNormals();
  for(const [row,z] of [122,142,183,206].entries()){
    for(const [col,x] of [-76,-25,25,76].entries()){
      // Consume the original height sample; do not move procedural trees or rocks.
      let seed = Math.floor(rand()*1e8)+1;
      const random=()=> (seed=seed*16807%2147483647)/2147483647;
      if(x===towerX && z===towerZ-1)continue;
      const [floors,profile]=blocks[row][col];
      const skin=panels[(col+row*3)%4];
      const trim=lights[[3,1,2,3,0][profile]];
      const warm=(col+row)%2===0;
      const step=3.35;
      block(x,z,23,15);
      place('#222f40',x,2,z,23,4,15);
      place(trim,x,3.78,z,23.14,.14,15.14);
      function section(cx:number,base:number,n:number,w:number,d:number,slope=false){
        const h=n*step, top=base+h, taper=slope ? .18*w : 0;
        const angle=Math.atan(taper/h);
        place(skin,cx,base+h/2,z,w,h,d,slope?tapered:undefined);
        const cols=Math.floor(w/(1.85+.36*(col%3)));
        const rows=profile===0?4:6;
        for(let j=0;j<n;j++){
          const f=(j+.5)/n, y=base+h*f, span=w-2*taper*f;
          const density=.23+random()*.56;
          const pane=()=>lights[(warm?0:2)+(random()<.45?1:0)];
          for(const side of [-1,1]){
            for(let k=0;k<cols;k++) if(random()<density){
              place(pane(),cx+span*((k+.5)/cols-.5),y,z+side*(d/2+.04),span/cols*.76,profile===0?1.3:2.05,.08);
            }
            for(let k=0;k<rows;k++) if(random()<density){
              place(pane(),cx+side*(span/2+.04),y,z+d*((k+.5)/rows-.5),.08,1.84,d/rows*.71).rotation.z=side*angle;
            }
          }
          const band=profile===0 && j%4===3;
          place(band?trim:'#192b3b',cx,y+step/2-.12,z,span-taper/n+.19,band?.22:.17,d+.19);
        }
        if(profile===2 || profile===3 || profile===4) for(const side of [-1,1]){
          for(const end of [-1,1]) place(trim,cx+side*(w/2-taper/2),base+h/2,z+end*d/2,.21,Math.hypot(h,taper),.21).rotation.z=side*angle;
        }
        const cap=w-2*taper;
        place('#506476',cx,top,z,cap+.55,.52,d+.52);
        place(trim,cx,top+.32,z,cap+.32,.17,d+.32);
        return top;
      }
      if(profile===3){
        for(const side of [-1,1]) section(x+side*6.35,4,floors-(side===1?4:0),10.15,side===1?12:15);
        place(skin,x,4+floors*1.8,z,3,3,6);
      }else if(profile===1){
        const terrace=section(x,4,floors-8,23,15);
        const crown=section(x+1,terrace,5,18,13);
        section(x+2,crown,3,13,10);
      }else{
        const roof=section(x,4,floors,23,15,profile===2);
        if(profile===4){
          for(let j=0;j<3;j++){
            place(skin,x,roof+j*2+1,z,18-j*4,2,12-j*3);
            place(trim,x,roof+j*2+2,z,18.15-j*4,.22,12.15-j*3);
          }
          place('#97aab9',x,roof+9,z,.28,6,.28);
        }
      }
    }
  }
  // Narrow infill beside the avenue, with the tallest setbacks on outer lots.
  const sites=[
    [-59.5,142,7,13,18],[59.5,142,7,13,22],[-59.5,183,7,13,21],[59.5,183,7,13,17],
    [-112,140,15,15,27],[114,138,18,14,29],[-112,121,15,16,21],[114,119,18,16,24],
    [-112,204,16,18,26],[114,204,18,18,31],[-142,208,20,17,30],[144,207,19,16,23]
  ];
  for(const [i,[x,z,w,d,floors]] of sites.entries()){
    const skin=panels[(i+2)%4], trim=lights[[2,0,3,1,3][i%5]], front=z<163?1:-1;
    block(x,z,w,d);
    place('#192b3b',x,2.3,z,w,4.6,d);
    // Framed shop windows, transoms and a recessed paired door.
    const bays=w<10?3:7;
    for(let j=0;j<bays;j++){
      const door=j===(bays-1)/2, u=x+w*((j+.5)/bays-.5);
      place(door?skin:lights[(i+j)%2],u,1.75,z+front*(d/2+.04),w/bays-.22,door?3.45:2.72,.08);
      place('#526371',u,1.8,z+front*(d/2+.1),.075,3.52,.08);
    }
    place(skin,x,3.63,z+front*(d/2+.45),w,.24,1.08);
    place(trim,x,3.53,z+front*(d/2+.99),w,.095,.07);
    let base=4.6;
    const stages=i%3===1?[floors-9,6,3]:i%3===2?[floors-5,5]:[floors];
    for(const [tier,count] of stages.entries()){
      const width=w*(1-tier*.15),depth=d*(1-tier*.18),h=count*3.4;
      place(skin,x,base+h/2,z,width,h,depth);
      for(let j=0;j<count;j++){
        const y=base+(j+.5)*3.4;
        place(j%5===0 && i%3===0?trim:'#192b3b',x,y+1.48,z,width+.15,.22,depth+.15);
        for(const side of [-1,1]){
          if((i*7+j*5+side)%9<5)place((j+i)%4?trim:lights[1],x,y,z+side*(depth/2+.03),width-.55,1.55,.06);
          if((i+j*3+side)%7<4)place(trim,x+side*(width/2+.03),y,z,.06,1.72,depth-.65);
        }
      }
      for(const side of [-1,1]){
        for(let k=-2;k<=2;k++)place('#374b5b',x+k*width*.187,base+h/2,z+side*(depth/2+.11),.13,h,.16);
        for(let k=-2;k<=2;k++)place(k===0 && i%2?trim:'#374b5b',x+side*(width/2+.11),base+h/2,z+k*depth*.187,.16,h,.17);
      }
      base+=h;
      place(trim,x,base,z,width+.32,.24,depth+.32);
    }
    place('#445669',x,base+1.45,z,w*.54,2.9,d*.5);
    for(let j=0;j<4;j++)place('#192b3b',x,base+.5+j*.58,z,w*.57,.17,d*.53);
    if(i%2===0){
      place('#aac4d4',x,base+6,z,.19,7,.19);
      place(trim,x,base+9.5,z,.32,.46,.32);
    }
  }
  return lights;
}
