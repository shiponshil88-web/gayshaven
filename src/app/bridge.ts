// Cubic centre lines in world metres, sampled once for geometry, suspension and GPS.
type XY = [number,number];
function bend(a:XY,b:XY,c:XY,d:XY,n:number){
  return Array.from({length:n+1},(_,i)=>{
    const t=i/n,u=1-t;
    const axis=(j:number)=>u**3*a[j]+3*u*u*t*b[j]+3*u*t*t*c[j]+t**3*d[j];
    return {x:axis(0),z:axis(1)};
  });
}
const fork:XY=[-84,-490];
const lines=[bend([-2.5,-438],[-2.5,-482],[-38,-490],fork,55),
  bend([-2.5,-542],[-2.5,-498],[-38,-490],fork,55),
  [...bend(fork,[-136,-490],[-157,-460],[-157,-402],65).slice(0,-1),
   ...bend([-157,-402],[-157,-298],[-54,-263],[-54,-159],145)]];
export const bridge=lines.map((line,k)=>line.map((p,i)=>{
  const a=line[Math.max(0,i-1)],b=line[Math.min(i+1,line.length-1)];
  const yaw=Math.atan2(b.x-a.x,b.z-a.z);
  const half=k===2?7-2*Math.max(0,(i-184)/26):3.05+3.95*Math.min(i/32,1);
  const lift=k===2?13*Math.sin(Math.PI*i/(line.length-1))**2:0;
  return {...p,yaw,half,lift,edge:(s:number):XY=>[p.x+s*Math.cos(yaw),p.z-s*Math.sin(yaw)]};
}));
export const bridgeMap=lines.map(line=>line.map(p=>`${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' '));
export const closures=[-178,-566];
const bins=new Map<number,number[]>();
const span=bridge[2];
for(let i=1;i<span.length;i++){
  for(let j=Math.floor((span[i-1].z-13)/12);j<=Math.floor((span[i].z+13)/12);j++){
    if(!bins.has(j))bins.set(j,[]);
    bins.get(j)!.push(i);
  }
}
export function bridgeLift(x:number,z:number){
  if(x> -40||x< -171||z> -158||z< -503)return 0;
  let best=144,y=0;
  for(const i of bins.get(Math.floor(z/12))??[]){
    const a=span[i-1],b=span[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
    const r=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
    if(r<best){best=r;y=a.lift+t*(b.lift-a.lift);}
  }
  return y;
}
export function routeClearance(x:number,z:number){
  return x<0 && z< -140 && z> -560 && bridge.some(line=>line.some(p=>(p.x-x)**2+(p.z-z)**2<144));
}
