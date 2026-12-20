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
    new T.MeshStandardMaterial({color,metalness:.24,roughness:.26}));
  const lights = [0xffb65e,0xffdfab,0xd9f1ff,0x79caff].map(emissive=>
    new T.MeshStandardMaterial({color:0x4a6578,roughness:.28,emissive}));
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
  return lights;
}
