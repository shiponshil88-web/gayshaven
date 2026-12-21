import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {height,forestCenter,parkX,parkZ,fuelZ,northEdge,mountain,passProfile} from './shared';

const tau=2*Math.PI;
function generator(seed:number){return ()=>(seed=seed*16807%2147483647)/2147483647;}

// Bark and foliage share an atlas so a whole grove needs only one draw per species.
function atlas(){
  const rand=generator(44),canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#ddd';c.fillRect(0,0,512,512);
  for(let i=0;i<2400;i++){
    const x=rand()*245,y=rand()*550-38;
    c.strokeStyle=i%3?'#40271052':'#fff9df94';c.lineWidth=1+rand()*5;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+rand()*12-6,y+14,x,y+rand()*65);c.stroke();
  }
  for(let i=0;i<7500;i++){
    c.fillStyle=i%2?'#37462065':'#fffcc586';
    c.beginPath();c.ellipse(258+rand()*254,rand()*512,2+rand()*5,2,rand()*tau,0,tau);c.fill();
  }
  return new T.CanvasTexture(canvas);
}

function treeModel(species:number,low:boolean){
  const rand=generator(358+species),parts:T.BufferGeometry[]=[];
  function add(g:T.BufferGeometry,tint:string,bark=false){
    const mesh=g.index?g.toNonIndexed():g;
    const {position:p,uv}=mesh.attributes,colors=[],base=new T.Color(tint);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const fleck=Math.sin(x*71+y*55)*Math.cos(z*75-x*31);
      if(!bark)p.setXYZ(i,x*(1+fleck*.085),y+.019*fleck,z*(1+fleck*.085));
      const v=bark?1:.32+.82*y+fleck*.18;
      colors.push(base.r*v,base.g*v,base.b*v);
      uv.setX(i,(bark?.01:.52)+.46*uv.getX(i));
    }
    mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3));parts.push(mesh);
  }
  const palm=species===3,pine=species===0;
  add(new T.CylinderGeometry(.014,.036,palm?.77:.68,low?5:9,1,true).translate(0,palm?.385:.34,0),'#866042',true);
  const tone=['#328058','#69a337','#df822c','#63a83a'][species];
  const count=low?3:palm?12:8;
  for(let i=0;i<count;i++){
    const angle=i*2.4+species,t=i/(count-1),a=Math.cos(angle),b=Math.sin(angle);
    const r=pine?.105*(1-t):.16*(1-t*t),y=pine?.42+t*.52:.62+t*.27;
    if(palm){
      const frond=new T.PlaneGeometry(.115,.46,2,8).rotateX(-Math.PI/2);
      const p=frond.attributes.position;
      for(let j=0;j<p.count;j++){
        const u=.5+p.getZ(j)/.46;
        p.setXYZ(j,p.getX(j)*Math.sin(Math.PI*u),.76+.115*Math.sin(u*3)-u*(i%2?.12:.03)-Math.abs(p.getX(j))*.46,u*.46);
      }
      add(frond.rotateY(angle),i%2?'#3b862b':tone);continue;
    }
    if(!low && i<4)add(new T.CylinderGeometry(.007,.014,.29,5,1,true).translate(0,.145,0).rotateZ(-.64).rotateY(-angle).translate(0,y-.212,0),'#755138',true);
    const radius=(pine?.205-.134*t:.185+rand()*.045)*(low?1.14:1);
    const g=new T.IcosahedronGeometry(1,low?0:1);
    if(pine){
      const p=g.attributes.position;
      for(let j=0;j<p.count;j++)p.setY(j,p.getY(j)**3+.38*p.getY(j));
    }
    add(g.scale(radius,pine?.139:.166,radius*.91).rotateY(angle).translate(r*a,y,r*b),tone);
  }
  const model=mergeGeometries(parts);model.computeVertexNormals();return model;
}

type Plant={x:number;y:number;z:number;h:number;angle:number;tint:number};
function blades(){
  const positions=[],colors=[],rand=generator(569);
  for(let i=0;i<13;i++){
    const a=i*2.4,r=rand()*.16,x=r*Math.cos(a),z=r*Math.sin(a),w=.022;
    const dx=w*Math.sin(a),dz=w*Math.cos(a);
    positions.push(x-dx,0,z+dz,x+dx,0,z-dz,1.55*x,.1+rand()*.19,1.55*z);
    colors.push(.035,.115,.012,.05,.15,.02,.31,.56,.07);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}

export function vegetation(scene:T.Scene){
  const rand=generator(933),cells=new Map<string,{species:number;items:Plant[]}>();
  function plant(species:number,x:number,z:number,h:number,y=height(x,z)-.034){
    // Smaller cells limit near-detail triangles in dense forest; combine sparse ridge trees.
    const size=species===4?64:z<mountain?360:Math.abs(z-forestCenter)<300?112:240;
    const key=`${size}:${species}:${Math.floor(x/size)}:${Math.floor(z/size)}`;
    let cell=cells.get(key);
    if(!cell){cell={species,items:[]};cells.set(key,cell);}
    cell.items.push({x,y,z,h,angle:rand()*tau,tint:.75+rand()*.49});
  }
  function tuft(x:number,z:number){plant(4,x,z,.63+rand()*.68);}
  function tree(x:number,z:number,h:number,autumn:boolean){
    plant(autumn?2:rand()<(z<-200?.65:.25)?0:1,x,z,h);
    if(z<-300 && Math.abs(z-forestCenter)>18)for(let i=0;i<4;i++)tuft(x+rand()*1.6-.8,z+rand()*1.6-.8);
  }
  function finish(){
    for(let i=0;i<4600;i++){
      const a=rand()*tau,r=21.4+rand()*24.2;
      if((r>31.6&&r<35.4)||r*Math.abs(Math.sin(a-Math.round(a*4/Math.PI)*Math.PI/4))<2.15)continue;
      plant(4,parkX+r*Math.cos(a),parkZ+r*Math.sin(a),.36+rand()*.43,.01);
    }
    for(const side of [-1,1]){
      for(let z=-164;z>northEdge;z-=.15+rand()*.82){
        if((side<0 && z> -550 && z< -428) || (side>0 && (Math.abs(z-fuelZ)<18||Math.abs(z-forestCenter)<16)))continue;
        const p=passProfile(z,side),x=side*(6+rand()**2*6);
        if(Math.abs(x-p.x)>5.9*p.scale)tuft(x,z);
        if(z<mountain && Math.abs(p.x)>18){
          const offset=(6+rand()*2)*p.scale;tuft(p.x+offset,z);tuft(p.x-offset,z);
        }
      }
      for(let z=-50;z<55;z+=.26)if(Math.abs(z-24*Math.round(z/24))<4){
        for(const x of [7.3,33,63,88])tuft(side*(x+rand()*1.35),z);
      }
      for(let x=385;x<675;x+=.33)for(const s of [-1,1])tuft(side*x,96+s*(7.3+rand()*3));
    }
    const foliage=new T.MeshLambertMaterial({map:atlas(),vertexColors:true,side:T.DoubleSide});
    const lawn=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    lawn.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed *= 1.-smoothstep(42.,86.,length((modelViewMatrix*instanceMatrix[3]).xyz));`);};
    const models=[0,1,2,3].map(i=>treeModel(i,false)),simple=[0,1,2].map(i=>treeModel(i,true));
    const blade=blades(),dummy=new T.Object3D(),color=new T.Color();
    const batches:{mesh:T.InstancedMesh;species:number;bounds:T.Box3;near:boolean}[]=[];
    for(const {species,items} of cells.values()){
      const grass=species===4,mesh=new T.InstancedMesh(grass?blade:models[species],grass?lawn:foliage,items.length);
      items.forEach(({x,y,z,h,angle,tint},i)=>{
        dummy.position.set(x,y,z);dummy.rotation.y=angle;dummy.scale.setScalar(h);dummy.updateMatrix();
        mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,color.setRGB(tint,tint*.94+.06,1.5-tint*.5));
      });
      mesh.receiveShadow=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();scene.add(mesh);
      batches.push({mesh,species,bounds:mesh.boundingBox!,near:true});
    }
    const last=new T.Vector3(Infinity,0,0);
    return (camera:T.Vector3)=>{
      if(last.distanceToSquared(camera)<16)return;
      last.copy(camera);
      for(const batch of batches){
        const {mesh,species,bounds}=batch;
        const d=bounds.distanceToPoint(camera);
        mesh.visible=d<(species===4?94:1110);
        if(species<3){
          // Hysteresis prevents rapid swaps while driving along a cell boundary.
          const near=d<(batch.near?130:104);
          if(near!==batch.near){
            mesh.geometry=near?models[species]:simple[species];
            batch.near=near;
          }
        }
      }
    };
  }
  return {tree,plant,finish};
}
