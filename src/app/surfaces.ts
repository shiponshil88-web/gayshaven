import * as T from 'three';

type Finish = 'road' | 'pass' | 'slab' | 'turf' | 'rock' | 'lot' | 'curb';
const cache = new Map<string,T.MeshStandardMaterial>();
const maps = new Map<string,T.CanvasTexture[]>();

// Linear albedo modulation plus a packed height (R) / roughness (G) tile.
function tiles(kind:Finish) {
  const key = kind==='pass'||kind==='lot' ? 'road' : kind==='curb'?'slab':kind;
  const existing=maps.get(key);
  if(existing) return existing;
  const size=512;
  const layers=[0,1].map(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d')!;
    return {ctx,pixels:ctx.createImageData(size,size)};
  });
  let seed=931;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  // Periodic value noise: independent clumps of clover and drier blades.
  const fields=[5,13,37,91].map(n=>{
    const values=Float32Array.from({length:n*n},()=>random()*2-1);
    const at=(x:number,y:number)=>values[(y%n)*n+x%n];
    const ease=(t:number)=>t*t*(3-2*t);
    return (x:number,y:number)=>{
      const u=x*n/size,v=y*n/size,i=Math.floor(u),j=Math.floor(v);
      const a=ease(u-i),b=ease(v-j);
      return (1-b)*((1-a)*at(i,j)+a*at(i+1,j))+b*((1-a)*at(i,j+1)+a*at(i+1,j+1));
    };
  });
  seed=931;
  const wave=(x:number)=>Math.sin(2*Math.PI*x/size);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const i=(y*size+x)*4, grit=random()+random()-1;
    let cloud=wave(2*x+y)*wave(3*y-x)+.4*wave(11*x-8*y);
    let light=193+grit*78+cloud*10, h=130+grit*100, rough=202+grit*43+cloud*15;
    if(key==='slab') {
      const edge=Math.min(x%128,y%128,127-x%128,127-y%128);
      const seam=edge<1?1:Math.exp(-edge*.35)*.38;
      light=210-110*seam+grit*26+cloud*6+9*wave(47*(x>>7)+122*(y>>7));
      h=165-140*seam+grit*32; rough=223+grit*21+seam*25;
    } else if(key==='turf') {
      cloud=fields[0](x,y)+.64*fields[1](x,y)+.32*fields[2](x,y);
      const clump=fields[3](x,y);
      light=184+cloud*31+clump*22+grit*79;
      h=123+clump*46+grit*89+cloud*14; rough=218+grit*24-clump*22-cloud*12;
    } else if(key==='rock') {
      const stratum=wave(17*y+96*wave(x)+25*cloud);
      light=175+cloud*24+stratum*25+grit*55;
      h=132+cloud*37+stratum*48+grit*45; rough=220-stratum*14+grit*20;
    }
    const a=layers[0].pixels.data,b=layers[1].pixels.data;
    a[i]=light+(key==='turf'?cloud*19:0);a[i+1]=light;a[i+2]=light-(key==='turf'?cloud*28:0);
    b[i]=h;b[i+1]=rough;a[i+3]=b[i+3]=255;
  }
  const result=layers.map(({ctx,pixels},index)=>{
    ctx.putImageData(pixels,0,0);
    if(key==='turf' && !index) {
      for(let i=0;i<25000;i++){
        const x=random()*size,y=random()*size;
        ctx.strokeStyle=i%2?'#faffb973':'#25392375';
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+random()*8-4,y+random()*8-4);ctx.stroke();
      }
    }
    const tile=new T.CanvasTexture(ctx.canvas);
    tile.wrapS=tile.wrapT=T.RepeatWrapping;
    tile.anisotropy=4;
    return tile;
  });
  maps.set(key,result);
  return result;
}

export function surface(kind:Finish,color:string) {
  const key=kind+color;
  const old=cache.get(key);
  if(old) return old;
  const [map,detail]=tiles(kind);
  const mat=new T.MeshStandardMaterial({color,map,roughnessMap:detail,bumpMap:detail,
    bumpScale:kind==='rock'?.14:kind==='turf'?.017:.009,roughness:1});
  const span=kind==='turf'?4.2:(kind==='slab'||kind==='curb')?3.7:kind==='rock'?7:4;
  mat.customProgramCacheKey=()=>kind;
  // Project in metres after instance scaling. The pass keeps its own curved station UVs.
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 vStreet;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      mat4 frame=modelMatrix;
      #ifdef USE_INSTANCING
        frame=frame*instanceMatrix;
      #endif
      vec3 pt=(frame*vec4(position,1.)).xyz;
      vec2 dim=vec2(length(frame[0].xyz),length(frame[2].xyz));
      vStreet=dim.x<dim.y ? position.xz*dim : position.zx*dim.yx;
      vec2 coord=pt.xz;
      ${kind==='pass'?'coord=uv*vec2(10.,8.);vStreet=coord-vec2(5.,0.);':''}
      ${kind==='rock'?'coord=vec2(pt.x+pt.z*.63,pt.y+pt.z*.31);':''}
      vMapUv=coord/${span.toFixed(2)};
      vBumpMapUv=vRoughnessMapUv=vMapUv;
    `);
    shader.fragmentShader='varying vec2 vStreet;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      ${kind==='road'||kind==='pass'?`
        float track=abs(abs(abs(vStreet.x)-2.45)-.79);
        float worn=(1.-smoothstep(.04,.56,track))*(.7+.2*sin(vStreet.y*.36));
        diffuseColor.rgb*=1.-.16*worn-.39*smoothstep(4.68,5.,abs(vStreet.x));
        roughnessFactor-=worn*.14;`:''}
      ${kind==='turf'?`
        vec3 patchTone=texture2D(map,mat2(.091,.063,-.063,.091)*vMapUv).rgb;
        diffuseColor.rgb*=vec3(.58,.68,.72)+patchTone*vec3(.55,.48,.38);`:''}
      ${kind==='curb'?'diffuseColor.rgb*=1.-.32*smoothstep(.80,.925,abs(vStreet.x));':''}
    `);
  };
  cache.set(key,mat);
  return mat;
}
