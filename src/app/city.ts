import {surface} from './surfaces';
import {passes} from "./passes";
import {mall} from "./mall";
import {racers} from "./race";
import {stadium} from "./stadium";
import {sx,sz} from "./football";
import { skyline } from "./skyline";
import { landmarks } from "./landmarks";
import * as T from "three";
import {
  height,
  lots,
  skin,
  hair,
  colors,
  Look,
  base,
  mountain, mallX,mallZ,nearPass,
  dealer, station, districtZ, cellX, forest, forestCenter, northEdge, gym, hospital, cinemaX, fuelStation, fuelZ, parkX, parkZ, towerX, towerZ,
} from "./shared";
export type Parent = T.Object3D;
const cube = new T.BoxGeometry(),
  ball = new T.SphereGeometry(0.5, 12, 9),
  cone = new T.ConeGeometry(0.5, 1, 8),
  cyl = new T.CylinderGeometry(0.5, 0.5, 1, 16),
  rock = new T.DodecahedronGeometry(0.55, 0);
export type Surface = string | T.Material;
const mats = new Map<string, T.Material>();
export function material(c: Surface) {
  if (typeof c !== "string") return c;
  if (!mats.has(c) && ['#929698','#73787c','#515257','#686b71'].includes(c))
    mats.set(c,new T.MeshStandardMaterial({color:c,metalness:.91,roughness:.19,envMapIntensity:1.9}));
  if (!mats.has(c) && ['#263644','#253643'].includes(c))
    mats.set(c,new T.MeshStandardMaterial({color:c,metalness:.42,roughness:.11,envMapIntensity:2}));
  if (!mats.has(c) && ['#141416','#17191d'].includes(c))
    mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.96}));
  if (!mats.has(c) && ['!#fff2be','!#ed2626','!#ff3923','!#fff1ce'].includes(c))
    mats.set(c,new T.MeshStandardMaterial({color:c.slice(1),emissive:c.slice(1),emissiveIntensity:3.6}));
  if (!mats.has(c))
    mats.set(
      c,
      c.startsWith("!")
        ? new T.MeshBasicMaterial({ color: c.slice(1) })
        : new T.MeshStandardMaterial({ color: c, roughness: 0.83 }),
    );
  return mats.get(c)!;
}
export function box(
  p: Parent,
  c: Surface,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  g: T.BufferGeometry = cube,
) {
  const m = new T.Mesh(g, material(c));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  p.add(m);
  return m;
}
export function group(p: Parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  p.add(g);
  g.position.set(x, y, z);
  return g;
}
export function texture(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
export function grain(color: string) {
  const map = texture(256, 256, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 23000; i++) {
      c.fillStyle = Math.random() < 0.5 ? "#ffffff10" : "#00000030";
      c.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(4, 9);
  return new T.MeshStandardMaterial({ map });
}
export function sign(
  p: Parent,
  text: string,
  x: number,
  y: number,
  z: number,
  w = 5,
  rot = 0,
  street = false,
) {
  const h = Math.min(1.25, w * 0.235),
    map = texture(1024, 160, (c) => {
      c.fillStyle = street ? "#fff" : "#13171f";
      c.fillRect(0, 0, 1024, 160);
      c.fillStyle = street ? "#293442" : "#d1ff58";
      c.fillRect(0, 150, 1024, 10);
      c.fillStyle = street ? "#162135" : "#fff";
      c.font = "bold 82px sans-serif";
      c.textAlign = "center";
      c.fillText(text, 512, 106, 970);
    });
  const mesh = box(
    p,
    new T.MeshBasicMaterial({ map, side: T.DoubleSide,
      color:new T.Color().multiplyScalar(text==='Ahsan Mall' && !street ? 2.4 : 1) }),
    x,
    y,
    z,
    w,
    h,
    1,
    new T.PlaneGeometry(),
  );
  mesh.rotation.y = rot;
  return mesh;
}
// Equal rigid links: solve the knee angle for a level sole at the requested contact.
function poseLeg(hip:T.Object3D, forward:number, lift:number) {
  const down = 0.775-lift;
  const lean = -Math.atan2(forward,down);
  const bend = Math.acos(Math.min(1,Math.hypot(forward,down)/0.81));
  const knee = hip.children[0];
  hip.rotation.x = lean-bend;
  knee.rotation.x = 2*bend;
  knee.children[0].rotation.x = -lean-bend;
}
export function walkingSurface(sidewalks:number[][], x:number,z:number) {
  if(sidewalks.some(([cx,cz,w,d])=>Math.abs(x-cx)<=w && Math.abs(z-cz)<=d))return .155;
  if(x<=towerX && z>=towerZ-3){
    const curve=Math.hypot(x-towerX,z-towerZ+3);
    if(curve>=16.2 && curve<=28)return curve<18 ? .154 : .062;
  }
  const towerDistance=Math.hypot(x-towerX,z-towerZ);
  if(towerDistance<=13)return .05;
  const parkDistance=Math.hypot(x-parkX,z-parkZ);
  if(parkDistance<14.5)return .13;
  if(parkDistance<=51)return .054;
  if(Math.abs(x-fuelStation)<13 && Math.abs(z-fuelZ)<7)return .055;
  if(Math.abs(z-184)<=5 && ((x>=95 && x<=136) || (x>=-362 && x<=-122)))return .065;
  if((Math.abs(x)<=5 && z<=212) || (Math.abs(z-96)<=5 && x>=-790 && x<=680) ||
    (Math.abs(x)<=106 && [163,60,-60,-36,-12,12,36].some(cz=>Math.abs(z-cz)<=5)))return .065;
  return 0;
}
export function strideLegs(g:T.Group, distance:number, dt:number) {
  if(g.userData.seated) return;
  const gait = g.userData;
  const moving = distance>dt*0.06 && distance<1;
  gait.weight = T.MathUtils.damp(gait.weight??0,moving?1:0,22,dt);
  // Each supporting foot travels backwards at exactly the root speed.
  gait.phase = ((gait.phase??0)+(moving?Math.min(distance,dt*3.8)/0.88:0))%1;
  for (const [i,name] of ["leftHip","rightHip"].entries()) {
    const hip=g.getObjectByName(name);
    if(!hip) continue;
    const phase=(gait.phase+i*0.5)%1, swing=phase>=0.5, f=phase*2%1;
    const z=swing ? -0.22-0.44*f+0.88*f*f*(3-2*f) : 0.22-0.44*f;
    poseLeg(hip,z*gait.weight,swing?0.145*Math.sin(Math.PI*f)**2*gait.weight:0);
  }
}
const footprint=new T.PlaneGeometry(1,1);
let shade:T.MeshBasicMaterial|undefined;
export function grounded(g:T.Group,vehicle=true) {
  g.traverse(m=>{if(m instanceof T.Mesh) m.castShadow=m.receiveShadow=true;});
  if(!shade) shade=new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.64,
    map:texture(64,64,c=>{
      const fade=c.createRadialGradient(32,32,3,32,32,32);
      fade.addColorStop(0,'#030508');fade.addColorStop(.58,'#030508bb');fade.addColorStop(1,'#03050800');
      c.fillStyle=fade;c.fillRect(0,0,64,64);
    })});
  const spot=new T.Mesh(footprint,shade);
  spot.rotation.x=-Math.PI/2;
  spot.scale.set(vehicle?3.45:1.05,vehicle?6.1:.87,1);
  spot.position.y=vehicle?.095:.023;
  spot.name='contact';g.add(spot);
  return g;
}
export function person(p: Parent, l: Look = base) {
  const g = group(p),
    s = skin[l.skin],
    t = colors[l.shirt];
  for (const i of [-1, 1]) {
    const hip = group(g, i*0.14, 0.85, 0);
    hip.name = i<0 ? "leftHip" : "rightHip";
    const knee = group(hip,0,-0.405,0), ankle = group(knee,0,-0.405,0);
    for (const joint of [hip,knee]) box(joint,"#252531",0,-0.2,0,0.23,0.44,0.27);
    box(ankle,"#dedddd",0,0,0.055,0.24,0.15,0.39);
    poseLeg(hip,0,0);
    box(g, s, i * 0.32, 1, 0, 0.12, 0.57, 0.14).name = i<0 ? "leftArm" : "rightArm";
    box(g, t, i * 0.32, 1.26, 0, 0.17, 0.28, 0.23);
    box(g, "#292427", i * 0.072, 1.61, 0.177, 0.043, 0.028, 0.025);
  }
  box(g, t, 0, 1.105, 0, l.body ? 0.43 : 0.51, 0.59, 0.33);
  box(g, s, 0, 1.59, 0, 0.35, 0.42, 0.36);
  box(g, hair[l.hair], 0, 1.79, 0, 0.39, 0.17, 0.41, rock);
  if (l.body) box(g, hair[l.hair], 0, 1.56, -0.16, 0.44, 0.57, 0.18);
  const head = group(g, 0, 1.59, 0);
  head.name = "head";
  for (const m of [...g.children])
    if (m !== head && m.position.y > 1.5) {
      m.position.y -= 1.59;
      head.add(m);
    }
  return grounded(g,false);
}
function enamel(color:string) {
  const key=`paint:${color}`;
  if(!mats.has(key)) mats.set(key,new T.MeshPhysicalMaterial({color,roughness:.28,metalness:.56,clearcoat:.8,clearcoatRoughness:.14,envMapIntensity:1.55}));
  return mats.get(key)!;
}
export function car(p: Parent, color = "#ae3335") {
  const c=enamel(color);
  const g = group(p);
  box(g, c, 0, 0.58, 0, 1.89, 0.61, 4.1);
  box(g, "#263644", 0, 1.03, 0.2, 1.68, 0.62, 2.26);
  box(g, c, 0, 1.36, 0.22, 1.72, 0.09, 2.15);
  for (const i of [-1, 1]) {
    box(g, "!#fff2be", i * 0.62, 0.66, -2.06, 0.48, 0.14, 0.03);
    box(g, "!#ed2626", i * 0.6, 0.64, 2.06, 0.59, 0.15, 0.03);
    for (const j of [-1, 1]) {
      box(
        g,
        "#141416",
        i * 0.91,
        0.34,
        j * 1.26,
        0.67,
        0.27,
        0.67,
        cyl,
      ).rotation.z = Math.PI / 2;
      box(
        g,
        "#929698",
        i * 1.06,
        0.34,
        j * 1.26,
        0.41,
        0.03,
        0.41,
        cyl,
      ).rotation.z = Math.PI / 2;
    }
  }
  return grounded(g,true);
}
export function suv(p: Parent, color = "#ef9f24") {
  const paint=enamel(color);
  const g = group(p),
    rubber = "#17191d",
    glass = "#253643";
  box(g, rubber, 0, 0.53, 0, 1.92, 0.25, 4.44);
  box(g, paint, 0, 0.94, 0, 2.12, 0.73, 4.5);
  box(g, glass, 0, 1.63, 0.51, 1.98, 0.7, 3.27);
  box(g, paint, 0, 2, 0.51, 2.06, 0.12, 3.37);
  box(g, rubber, 0, 1, -2.26, 1.96, 0.39, 0.05);
  for (let i = -3; i <= 3; i++)
    box(g, "#515257", i * 0.15, 1, -2.3, 0.055, 0.32, 0.04);
  for (const side of [-1, 1]) {
    box(g, rubber, 0, 0.61, side * 2.25, 2.17, 0.23, 0.21);
    box(g, "!#ff3923", side * 0.87, 1.03, 2.26, 0.22, 0.44, 0.04);
    box(
      g,
      "!#fff1ce",
      side * 0.75,
      1,
      -2.31,
      0.31,
      0.045,
      0.31,
      cyl,
    ).rotation.x = Math.PI / 2;
    box(g, rubber, side * 0.8, 2.15, 0.49, 0.085, 0.16, 2.94);
    box(g, rubber, side * 1.08, 1.47, -0.94, 0.26, 0.15, 0.19);
    for (const z of [-1.08, 0.19, 1.37, 2.09])
      box(g, paint, side * 0.97, 1.63, z, 0.11, 0.72, 0.115);
    for (const z of [-1.44, 1.44]) {
      box(g, rubber, side * 1.05, 0.94, z, 0.24, 0.14, 1.18);
      box(g, rubber, side * 1.03, 0.455, z, 0.91, 0.36, 0.91, cyl).rotation.z =
        Math.PI / 2;
      box(
        g,
        "#73787c",
        side * 1.22,
        0.455,
        z,
        0.56,
        0.02,
        0.56,
        cyl,
      ).rotation.z = Math.PI / 2;
      box(g, rubber, side * 1.24, 0.455, z, 0.33, 0.02, 0.33, cyl).rotation.z =
        Math.PI / 2;
    }
  }
  for (let j = 0; j < 5; j++)
    box(g, rubber, 0, 2.17, -0.8 + j * 0.64, 1.79, 0.07, 0.09);
  box(g, rubber, 0, 1.24, 2.4, 0.96, 0.31, 0.96, cyl).rotation.x = Math.PI / 2;
  box(g, "#686b71", 0, 1.24, 2.56, 0.58, 0.025, 0.58, cyl).rotation.x =
    Math.PI / 2;
  return grounded(g,true);
}
export function vehicle(parent: Parent, i = 0) {
  if (i >= 4) {
    const g = suv(parent, i === 5 ? "#427859" : undefined);
    if (i === 5) box(g, "#292932", 0, 2.33, 0.68, 1.48, 0.32, 1.9);
    return g;
  }
  const g = car(parent, ["#3356aa", "#ae3335", "#dcdcdc", "#663b55"][i]);
  if (i) {
    g.scale.y = 1 - i * 0.045;
    for (const s of [-1, 1]) {
      box(g, "#262632", s * 0.64, 1, 1.76, 0.07, 0.44, 0.13);
      if (i > 1)
        box(
          g,
          i === 2 ? "#282933" : "#dcdcdc",
          s * 0.23,
          0.9,
          -1.5,
          0.18,
          0.04,
          1.07,
        );
    }
    box(g, "#262632", 0, 1.25, 1.76, 2, 0.09, 0.35);
  }
  return g;
}
export function city(scene: T.Scene) {
  const residents: T.Group[] = [];
  const rails:number[][]=[];
  function resident(shirt: number) {
    const g = person(scene, { ...base, shirt });
    residents.push(g);
    return g;
  }
  const showcase = suv(scene);
  showcase.position.set(dealer+11, 0, 82);
  showcase.rotation.y = 2.56;
  let seed = 314;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const fixed = new T.Group(),
    blocks: number[][] = [];
  function b(
    c: Surface,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    g: T.BufferGeometry = cube,
  ) {
    return box(fixed, c, x, y + height(x, z), z, w, h, d, g);
  }
  function block(x: number, z: number, w: number, d: number) {
    blocks.push([x, z, w / 2, d / 2]);
  }
  const doors: {
    id: number;
    x: number;
    z: number;
    w: number;
    d: number;
    mesh: T.Mesh;
    block: number[];
  }[] = [];
  function street(t: string, x: number, z: number, w = 5) {
    b("#b6bbc1", x, 1, z, 0.11, 2, 0.11);
    sign(scene, t, x, 2 + height(x, z), z, w, 0, true);
    sign(scene, t, x, 2 + height(x, z), z - 0.018, w, Math.PI, true);
  }
  function label(
    t: string,
    x: number,
    y: number,
    z: number,
    w?: number,
    r?: number,
  ) {
    return sign(scene, t, x, y + height(x, z), z, w, r);
  }
  // Tile the distant terrain; the city keeps its original five-metre grid.
  const green=surface('turf','#67884f'), dirt=surface('rock','#967657');
  for (let top = 365; top > northEdge; top -= 500) {
    const rugged = top < mountain+500;
    const terrain = new T.PlaneGeometry(
      1800,
      500,
      rugged ? 720 : 360,
      rugged ? 250 : 100,
    );
    terrain.rotateX(-Math.PI / 2);
    terrain.translate(0, 0, top - 250);
    const a = terrain.attributes.position;
    for (let i = 0; i < a.count; i++)
      a.setY(i, height(a.getX(i), a.getZ(i)) - 0.03);
    terrain.computeVertexNormals();
    const ground=new T.Mesh(terrain,green);
    ground.receiveShadow=true;
    scene.add(ground);
  }
  const glow = texture(128, 128, (c) => {
      const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, "#ffbf77");
      grad.addColorStop(.27,"#ffd39ca8");
      grad.addColorStop(.68,"#edab6740");
      grad.addColorStop(1, "#f3a66400");
      c.fillStyle = grad;
      c.fillRect(0, 0, 128, 128);
    }),
    pool = new T.MeshBasicMaterial({
      map: glow,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    plane = new T.PlaneGeometry();
  const asphalt = surface('road','#42454c'),
    paving = surface('curb','#bcbab5'),
    stone = surface('rock','#837e79'),
    glass = new T.MeshStandardMaterial({ color: 0x416682, roughness:.15, metalness:.38, envMapIntensity:1.85, emissive: 0xffc570 }),
    light = new T.MeshStandardMaterial({ color: 0xfff0bd, emissive: 0xffe8bd });
  function lamp(x: number, z: number) {
    const s = x > 0 ? -1 : 1;
    const l = b(pool, x + s * 1.6, 0.19, z, 12, 12, 1, plane);
    l.rotation.x = -Math.PI / 2;
    b("#474952", x, 3, z, 0.13, 6, 0.13);
    b("#444650", x + s * 0.78, 6, z, 1.7, 0.12, 0.15);
    b(light, x + s * 1.58, 5.9, z, 0.72, 0.13, 0.36);
  }
  const sidewalks:number[][]=[];
  function road(
    x: number,
    z: number,
    len: number,
    vertical = false,
    walk = true,
  ) {
    const slope = vertical && z === -75;
    function stripe(
      c: Surface,
      offset: number,
      y: number,
      at: number,
      w: number,
      d: number,
    ) {
      const m = b(
        c,
        x + (vertical ? offset : at),
        y,
        z + (vertical ? at : offset),
        vertical ? w : d,
        0.06,
        vertical ? d * (slope ? 1.044 : 1) : w,
      );
      if (slope) m.rotation.x = 0.29146;
    }
    stripe(asphalt, 0, 0.025, 0, 10, len);
    for (const s of [-1, 1]) {
      stripe("#dedddb", s * 4.6, 0.067, 0, 0.09, len);
      if (walk) {
        const roads = vertical
          ? z === -75
            ? [-94, -60]
            : x === 0
              ? [-94, -60, -36, -12, 12, 36, 60, 96, 163]
              : z === 23
                ? [-60, -36, -12, 12, 36, 60, 96]
                : x===95 ? [96,163,184] : [96, 163]
          : z === -94
            ? [-54, 0, 54]
            : z === 163
              ? [-95, -48, 0, 48, 95]
              : z === 96
                ? [-357,-127,-96, -48, 0, 48, 96]
                : [-96, 0, 96];
        let start = -len / 2;
        for (const v of [...roads, len / 2 + (vertical ? z : x) + 5]) {
          const end = v - (vertical ? z : x) - 5;
          if (end > start) {
            const mid=(start+end)/2, half=(end-start)/2;
            sidewalks.push(vertical ? [x+s*5.93,z+mid,0.925,half] : [x+mid,z+s*5.93,half,0.925]);
            stripe(
              paving,
              s * 5.93,
              0.125,
              (start + end) / 2,
              1.85,
              end - start,
            );
          }
          start = Math.max(end + 10, start);
        }
      }
    }
    for (let i = -len / 2 + 2; i < len / 2; i += 6)
      stripe("#ffc439", 0, 0.073, i, 0.16, 3);
  }
  for (let top = -142; top > forestCenter; top -= 300) {
    const len = Math.min(300, top - forestCenter);
    road(0, top - len / 2, len, true, false);
  }
  passes(scene,fixed,rails);
  road(0, -75, 30, true);
  road(0, 76, 272, true);
  road(0, -113, 46, true);
  road(0, -94, 130);
  for (const s of [-1, 1]) road(s * 54, -118, 48, true, false);
  road(0, -142, 118, false, false);
  for (let i = 0; i < 6; i++) {
    const z = i * 24 - 60;
    road(0, z, 200);
    for (let j = -90; j <= 90; j += 30) if (j) lamp(j, z + 5.5);
  }
  for (const x of [-96, 96]) road(x, 23, 166, true);
  road(-55, 96, 1470);
  for (const x of [-357,-127]) road(x,140,88,true,false);
  road(-242,184,240,false,false);
  road(115.5,184,41,false,false);
  street("← Cinema", -136,104,6);
  street("Cinema",cinemaX-6,176);
  street("Police Station",station+8,178,6);
  street("Police Station →",104,178,6);
  street("← Car Dealership", -14,89,7);
  street("Hospital · Siraj Gym →",14,89,8);
  street("Car Dealership",dealer-10,89,6);
  street("Hospital",hospital+6,89);
  street("Siraj Gym →",106,89,6);
  b(dirt,30,0.02,forestCenter,50,0.06,6);
  street("Poop Elisha Forest · 5,000 m", 8, 56, 8);
  street("Poop Elisha Forest · 1,000 m", 9, forestCenter+1000, 8);
  road(0, 163, 212);
  for (const x of [-95, -48, 48, 95]) road(x, 155.5, 119, true);
  for (const z of [-50, -28, -4, 20, 44, 69, 87, 105, 155, 171])
    for (let i = -4; i <= 4; i++) b("#f6f4ee", i, 0.124, z, 0.58, 0.026, 3.2);
  for (const x of [-105, -87, dealer, -57, -38, -9, 9, hospital, 38, 57, 87, 105, gym])
    for (let i = -4; i <= 4; i++)
      b("#f6f4ee", x, 0.124, 96 + i, 3.1, 0.026, 0.58);
  for (let z = forestCenter + 2; z < 205; z += 32)
    if (z < -156 || z > -60)
      for (const s of [-1, 1]) {
        if(s!==1 || Math.abs(z-fuelZ)>12) lamp(s * 6, z);
        if (
          z < -145 &&
          !(s===1 && Math.abs(z-fuelZ)<16) &&
          z % 128 !== -94 &&
          z > forest &&
          Math.abs(z - forestCenter) > 24
        ) {
          rails.push([s*5.55,z,.17,32]);
          b("#a8a9b3", s * 5.55, 0.77, z, 0.17, 0.28, 32);
          for (let j = -15; j < 16; j += 5)
            b("#696979", s * 5.6, 0.42, z + j, 0.1, 0.84, 0.1);
        }
      }
  function house(
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    t: string,
    c = "#e8daca",
  ) {
    const lot = lots.findIndex(([u, v]) => x === u && z === v),
      id = t === "Palace" ? -1 : lot >= 0 ? lot : -2;
    const showroom = x === dealer && z === 78;
    const frontSurface = showroom ? new T.MeshStandardMaterial({color:0xb9eaff,transparent:true,opacity:.21,roughness:.09,metalness:.18,envMapIntensity:2.2,depthWrite:false}) : c;
    const front = z + d / 2,
      enter = t !== "Car Garage" && !t.startsWith("Food");
    if (!enter) {
      b(c, x, h / 2, z, w, h, d);
      block(x, z, w, d);
    } else {
      wall(x, z - d / 2, w, 0.25, c, h);
      for (const side of [-1, 1]) {
        wall(x + (side * w) / 2, z, 0.25, d, c, h);
        wall(x + (side * (w + 2.3)) / 4, front, (w - 2.3) / 2, 0.25, frontSurface, h);
        if(showroom){
          for(let i=0;i<=5;i++) b('#384854',x+side*(1.15+i*(w-2.3)/10),h/2,front,.105,h,.31);
          b('#384854',x,side>0?h-.13:.07,front,w,.14,.31);
          b('!#fff3d5',x+side*8.8,h-.28,front-3,14,.08,.22);
        }
      }
      b(frontSurface, x, (h + 2.86) / 2, front, 2.3, h - 2.86, 0.25);
      if(showroom)b('#384854',x,2.86,front,2.3,.12,.31);
      b("#99918c", x, 0, z, w, 0.08, d);
      b("!#fff3d5", x, h - 0.22, z, w * 0.42, 0.09, 0.48);
      const mesh = box(
        scene,
        showroom ? frontSurface : "#77594b",
        x,
        height(x, z) + 1.43,
        front,
        2.25,
        2.86,
        0.16,
      );
      if(showroom){
        mesh.castShadow=false;
        box(mesh,'#394851',.42,0,1,.027,.28,1);
      }
      const stop = [x, front, 1.15, 0.14];
      doors.push({ id, x, z: front, w, d, mesh, block: stop });
      blocks.push(stop);
      if (lot >= 0 || id === -1) {
        b("#5d4337", x - 6, 0.3, z - 2, 4, 0.6, 3);
        block(x - 6, z - 2, 4, 3);
        b("#eee3ce", x - 6, 0.69, z - 2, 3.8, 0.22, 2.9);
        b("#fffafa", x - 6, 0.9, z - 3, 2, 0.22, 0.62);
        b("#495973", x + 5, 0.43, z, 4, 0.77, 1.4);
        b("#3b485d", x + 5, 1, z - 0.6, 4, 1.1, 0.3);
        block(x + 5, z, 4, 1.4);
        b("#624532", x + 5, 0.42, z + 1.9, 2.9, 0.84, 1);
        b("#754147", x, 0.07, z, 3.5, 0.04, d * 0.83);
        if (id === -1) {
          b("#bc9754", 0, 1.9, z - 5, 3, 3.8, 1);
          b("#933238", 0, 0.65, z - 4, 3, 1.3, 2);
          for (const side of [-1, 1])
            b("#ffefd7", side * 11, 5, z, 1, 10, 1, cyl);
        }
      }
    }
    for (const side of [-1, 1]) {
      b("#5f534c", x + side * w * 0.5, 1.8, z, 0.12, 3, d * 0.3);
      b(glass, x + side * w * 0.5, 2.4, z, 0.17, 1.65, d * 0.26);
      b("#45434a", x + side * w * 0.5, 2.5, z, 0.22, 0.08, d * 0.26);
      b("#484249", x + side * w * 0.46, h / 2, z + d * 0.5, 0.45, h, 0.4);
    }
    b("#373944", x, h, z, w + 1, 0.31, d + 0.8);
    if (!enter) b("#77594b", x, 1.43, z + d / 2, 2.2, 2.86, 0.16);
    for (const s of [-1, 1]) {
      for (const end of [-1, 1]) {
        if(showroom && end===1) continue;
        b(
          glass,
          x + s * w * 0.29,
          h * 0.53,
          z + end * d * 0.5,
          w * 0.32,
          h * 0.52,
          0.35,
        );
        b(
          "#404354",
          x + s * w * 0.29,
          h * 0.58,
          z + end * d * 0.5,
          w * 0.33,
          0.12,
          0.45,
        );
      }
    }
    street(t, x - w * 0.29, front + 1.1, Math.min(w * 0.55, 5.4));
    b("#a7a6a4", x, 0.05, z + d / 2 + 1, 3, 0.1, 2);
  }
  lots.forEach(([x, z], i) => {
    house(
      x,
      z,
      19,
      4.6,
      10,
      `Villa ${i + 1}  •  400 CC`,
      ["#dcd4bf", "#c09678", "#d8d9de"][i % 3],
    );
    b("#434449", x + 4, 5.6, z - 1, 10, 2.1, 7);
    b(glass, x + 4, 5.6, z + 2.54, 9, 1.5, 0.1);
  });
  house(-33, -110, 24, 6, 16, "Car Garage");
  house(0, -122, 32, 11, 16, "Palace");
  street("Kanti Palace", 8,-110);
  b("#d4be93", 0, 11, -122, 13, 11, 13, ball);
  for (const x of [-13, -8, 8, 13]) b("#ffefd7", x, 5, -113, 1.5, 10, 1.5, cyl);
  street("← Highway →", -7, -100);
  street("Sasrutha Hils", 7, -100);
  street("Green Hill", 8, -75);
  street("Green Hill", -8, -75);
  house(dealer, 78, 35, 6, 19, "Jidan Uddin • Dealership");
  b(surface('lot','#42454c'),21,0.025,fuelZ,32,0.06,14);
  for(const [i,racer] of racers.entries()){
    const npc=resident([1,2,3][i]);
    npc.position.set(15+i*6,.06,fuelZ-5);
    sign(npc,`${i+1} · ${racer.name}`,0,2.22,0,4.7);
    sign(npc,`${i+1} · ${racer.name}`,0,2.22,.025,4.7,Math.PI);
  }
  for(let i=0;i<20;i++)for(let j=0;j<2;j++)b((i+j)%2?'#27262a':'#ffffff',i*.5-4.75,.12,forestCenter+j*.5,.5,.025,.5);
  street("Fuel Station →", 10, fuelZ+12, 7);
  street("Fuel Station", 31, fuelZ+7, 7);
  house(fuelStation, fuelZ-13, 21, 5, 13, "Shuhaib • Fuel");
  house(16, 152, 14, 5, 9, "Food • 5 CC");
  function desk(x: number, z: number, name: string, shirt: number) {
    b("#654633", x, 0.51, z, 4, 1, 1);
    block(x, z, 4, 1);
    b("#d2c8ae", x, 1.06, z, 4.2, 0.14, 1.2);
    b("#242733", x + 1, 1.45, z, 0.9, 0.6, 0.18);
    b("#373644", x, 0.36, z - 1, 0.8, 0.72, 0.85);
    const g = resident(shirt);
    g.position.set(x, 0, z - 1);
    g.userData.seated = true;
    for (const leg of g.children) if (leg.name.endsWith("Hip")) {
      leg.rotation.x=-Math.PI/2;
      leg.children[0].rotation.x=Math.PI/2;
      leg.children[0].children[0].rotation.x=0;
    }
    sign(g, name, 0, 2.11, 0, 2);
  }
  desk(dealer, 72, "Jidan", 2);
  desk(fuelStation, fuelZ-16, "Shuhaib", 1);
  for (const x of [fuelStation-7, fuelStation+7])
    for (let i = 0; i < 4; i++) {
      b("#75593d", x, 0.45 + i * 0.65, fuelZ-13, 3, 0.13, 1);
      for (let j = -2; j <= 2; j++)
        b(
          colors[(i + j + 6) % 6],
          x + j * 0.54,
          0.73 + i * 0.65,
          fuelZ-13,
          0.34,
          0.43,
          0.5,
        );
    }
  for (const [i, offset, z, a] of [
    [0, -13, 74, 2.42],
    [1, -6, 80, 3.5],
    [2, 9, 73, 3.7],
    [3, -13, 84, 2.05],
    [5, 5, 78, 2.65],
  ]) {
    const x = dealer+offset;
    const g = vehicle(scene, i);
    g.position.set(x, 0.05, z);
    g.rotation.y = a;
    block(x, z, 3.6, 4.4);
  }
  house(hospital, 79, 19, 6, 16, "Hospital", "#eceff5");
  desk(hospital-5, 77, "Jayden", 2);
  const nurse = resident(1);
  nurse.position.set(hospital-3,0,82);
  sign(nurse,"Nurse Haider",0,2.1,0,3);
  const doctor = resident(4);
  doctor.position.set(hospital+4, 0, 78);
  sign(doctor, "Junaid", 0, 2.1, 0, 2);
  for (const x of [hospital-1, hospital+3, hospital+7]) {
    b("#a9bac1", x, 0.4, 74, 2, 0.8, 4);
    b("#eefaff", x, 0.9, 74, 2, 0.26, 4);
    b("#83cdd6", x, 1.06, 74.6, 2, 0.12, 2.8);
    block(x, 74, 2, 4);
    b("!#ffffff", x, 5.7, 77, 0.65, 0.1, 8);
  }
  for (const k of [1, -1])
    b(
      "!#e52c4a",
      hospital,
      4.3,
      87.16,
      k === 1 ? 2 : 0.55,
      k === 1 ? 0.55 : 2,
      0.15,
    );
  house(station,districtZ,26,6,22,"Police Station","#eceff5");
  desk(station-7,171,"Officer Abyan",2);
  desk(station+7,171,"Officer Abu Bakar",2);
  const officer = resident(2);
  officer.position.set(station+3,0,166);
  sign(officer,"Officer Noor",0,2.1,0,3);
  const steel = "#45434a";
  for (let i=0;i<4;i++) {
    const x = cellX(i);
    wall(x-3,157,0.16,6,steel,4);
    if (i===3) wall(x+3,157,0.16,6,steel,4);
    block(x,160,6,0.15);
    for (let j=-11;j<=11;j++) b(steel,x+j/4,2,160,0.065,4,0.08);
    for (const y of [0.12,2.7,3.95]) b(steel,x,y,160,6,0.12,0.12);
    for (const side of [-1,1]) b(steel,x+side*0.75,1.35,160,0.14,2.7,0.15);
    b("#bc9754",x+0.56,1.1,160,0.3,0.3,0.17);
    label(`Cell ${i+1}`,x,3.1,160.1,1.7);
    b(steel,x,0.37,155.6,1.6,0.74,2.5);
    b("#eee3ce",x,0.84,155.6,1.6,0.22,2.5);
    b("#fffafa",x,1,154.8,1.2,0.16,0.5);
    block(x,155.6,1.6,2.5);
    b(steel,x,2.7,154.16,1.6,1.2,0.08);
    for(let j=-3;j<=3;j++) b("#a9bac1",x,2.7+j*0.14,154.23,1.45,0.05,0.08);
    // Short roof duct exits beyond the rear wall.
    for(const side of [-1,1]) {
      b(steel,x+side*0.75,3,151.5,0.12,1.4,7);
      b("#73717a",x,3+side*0.7,151.5,1.6,0.12,7);
    }
    for(let j=149;j<=153;j+=2) b("!#fff3d5",x,3.61,j,0.7,0.04,0.08);
  }
  house(cinemaX, districtZ, 20, 7, 16, "Cinema", "#453948");
  for (const z of [districtZ-3, districtZ, districtZ+3])
    for (const x of [cinemaX-6, cinemaX-4, cinemaX+4, cinemaX+6]) {
      b("#a12b38", x, 0.42, z, 1.55, 0.84, 1.52);
      b("#782233", x, 1, z + 0.73, 1.55, 1.6, 0.22);
      block(x, z, 1.55, 1.6);
    }
  const screen = new T.MeshBasicMaterial({ color: 0xffffff });
  box(scene, screen, cinemaX, 3.51, districtZ-7.7, 10.8, 6.07, 0.1);
  // A single indoor fixture follows the active interior, avoiding five global lights per fragment.
  const bulb = new T.PointLight(0xffffff, 0, 19);
  scene.add(bulb);
  const fixtures = [
    [dealer, station, districtZ, 0xe1faff],
    [hospital, 80, 0xe1faff],
    [gym, 73, 0xffefe1],
    [gym, 84, 0xa6cfff],
    [dealer, 79, 0xfff4df],
    [fuelStation, fuelZ-12, 0xfff4df],
    [towerX, towerZ+7, 0xfff4df],
  ];
  function illuminate(x: number, z: number) {
    let nearest = 28;
    for (const [u, v, color] of fixtures) {
      const distance = Math.hypot(x - u, z - v);
      if (distance < nearest) {
        nearest = distance;
        bulb.color.setHex(color);
        bulb.position.set(u, height(u,v)+(u>=mallX-14 && u<=mallX+14 && v<mallZ-12?9.2:4.7), v);
      }
    }
    bulb.intensity = Math.min(1, (28 - nearest) / 9) * 62;
  }
  for (const x of [fuelStation-5, fuelStation+5]) b("#dd4039", x, 1, fuelZ-3, 1, 2, 1);
  const facadeLights=skyline(b,block,rand);
  street("Qasim Avenue", 7, 153);
  function wall(
    x: number,
    z: number,
    w: number,
    d: number,
    c: Surface = "#292a36",
    h = 6,
  ) {
    b(c, x, h / 2, z, w, h, d);
    block(x, z, w, d);
  }
  wall(gym, 66, 25, 1);
  wall(gym-12, 78, 1, 24);
  wall(gym+12, 78, 1, 24);
  wall(gym-8, 90, 8, 1);
  wall(gym+8, 90, 8, 1);
  b("#25242c", gym, 6, 78, 25, 0.3, 25);
  b("#424251", gym, 0.05, 78, 24, 0.1, 24);
  street("Siraj Gym / UFC", gym-7, 91, 6);
  for (const x of [gym-9, gym+9]) {
    b(x === gym-9 ? "!#ff4c51" : "!#62bbff", x, 5.5, 78, 0.28, 0.12, 19);
    b("#434456", x, 1, 85, 4, 0.2, 1);
    for (let j = -1; j <= 1; j++) {
      b("#b4b9c2", x + j * 1.2, 1.32, 85, 0.8, 0.1, 0.1);
      for (const s of [-1, 1])
        b("#191924", x + j * 1.2 + s * 0.32, 1.32, 85, 0.17, 0.5, 0.5);
    }
  }
  label("Train • E", gym-6, 3, 80, 4);
  for (const x of [gym-8, gym-5]) {
    b("#b93b31", x, 1.6, 80, 1, 2.3, 1, cyl);
    b("#17171a", x, 4, 80, 0.1, 4, 0.1);
  }
  b("#4395bd", gym, 0.15, 73, 9, 0.2, 9);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1])
      b("#fcfafa", gym + s * 4.5, 1, 73 + t * 4.5, 0.17, 2, 0.17);
    for (const y of [0.6, 1, 1.4]) {
      b("#ee4738", gym + s * 4.5, y, 73, 0.06, 0.05, 9);
      b("#eeeefa", gym, y, 73 + s * 4.5, 9, 0.05, 0.06);
    }
  }
  const trainer = resident(3);
  trainer.position.set(gym, 0.24, 71);
  label("Coach Siraj", gym+8, 1, 70, 3);
  const frame = box(scene, "#b6ae95", gym+8, 2.6, 70, 2.1, 2.3, 0.1);
  function photo() {
    if (localStorage.ghPhoto) {
      const map = new T.TextureLoader().load(localStorage.ghPhoto);
      map.colorSpace = T.SRGBColorSpace;
      frame.material = new T.MeshBasicMaterial({ map });
    }
  }
  photo();
  const pink = grain("#f952ba");
  for (const x of [-122, -104]) wall(x, 43, 2, 68, pink, 9);
  wall(-113, 9, 20, 1, pink, 9);
  b(pink, -113, 8, 43, 20, 2, 68);
  b("#ff69bd", -113, 0.035, 43, 18, 0.08, 68);
  for (let j = 0; j < 175; j++)
    b(
      j % 2 ? "#ff9ed6" : "#eb3f97",
      -113 + (j % 2 ? 1 : -1) * (7 + rand()),
      rand() * 8,
      11 + rand() * 64,
      4,
      5,
      5,
      rock,
    ).rotation.x = rand() * 5;
  street("Bonnie’s Puh", -108, 78);
  label("Hamdan Mashkhoor, Guardian of the Feminist", -116, 2.5, 79, 10);
  resident(4).position.set(-116, 0, 79);
  label("Pickaxe • E", -116, 2.8, 71, 4);
  b("#73372e", -116, 1.3, 71, 0.14, 1.8, 0.14);
  b("#a7abb4", -116, 2.15, 71, 1, 0.22, 0.22);
  label("In memory of our fallen cave divers", -113, 4.4, 42, 11);
  ["Humayun", "Yahya", "Mustafa", "Danish", "Pansilu"].forEach((n, i) => {
    const x = -118 + i * 2.5;
    b("#ffdc99", x, 2.6, 42, 1.65, 2, 0.2);
    b("#452c4b", x, 2.6, 42.11, 1.4, 1.8, 0.05);
    b("#d4b8ce", x, 2.89, 42.16, 0.61, 0.72, 0.06, ball);
    b("#d4b8ce", x, 2.1, 42.16, 1.28, 0.8, 0.06, ball);
    label(n, x, 1.3, 42, 2.35);
  });
  label("Mine • E", -113, 3, 11);
  for (let j = 0; j < 15; j++)
    b(
      "!#ff84d7",
      -119 + rand() * 12,
      1,
      12 + rand() * 3,
      1,
      rand() * 4,
      1,
      cone,
    );
  function tree(x: number, z: number) {
    if (x < -118 && x > -366 && z > 58 && z < 195) return;
    if(Math.abs(x-mallX)<25 && Math.abs(z-mallZ)<57){
      // Consume the same height, crown and colour draws as the displaced tree.
      rand();if(rand()>.72)rand();
      return;
    }
    block(x, z, 0.36, 0.36);
    const h = 4 + rand() * 6;
    b("#533827", x, h * 0.28, z, 0.4, h * 0.56, 0.4);
    if (rand() > 0.72)
      b(
        rand() > 0.48 ? "#e98529" : "#ae4c19",
        x,
        h * 0.72,
        z,
        h * 0.64,
        h * 0.68,
        h * 0.62,
        rock,
      );
    else
      for (let k = 0; k < 2; k++)
        b(
          k ? "#245541" : "#163d31",
          x,
          h * (0.53 + 0.27 * k),
          z,
          h * (0.52 - 0.12 * k),
          h * 0.72,
          h * (0.52 - 0.12 * k),
          cone,
        );
  }
  for (let j = 0; j < 850; j++) {
    const z = rand() * 1160 - 945,
      x = (rand() - 0.5) * 620;
    if (Math.abs(x) < (z < -137 ? 12 : 168) || (z > 63 && z < 106))
      continue;
    if (Math.hypot(x-parkX,z-parkZ)>54 && !(x>5 && x<40 && Math.abs(z-fuelZ)<23)) tree(x, z);
  }
  for (let j = 0; j < 5; j++)
    for (const x of [-65, -36, 36, 65]) tree(x, 24 * j - 48);
  for (let j = 0; j < 1920; j++) {
    const x = (rand() - 0.5) * 590,
      z = -965 - rand() * (-mountain-965);
    if (Math.abs(x) > 12 && Math.abs(z-forestCenter)>20) tree(x, z);
  }
  for (let j = 0; j < 3600; j++) {
    const x = (rand() - 0.5) * 580,
      z = forest - rand() * 380;
    if (Math.abs(x) < 6 || (x > 5 && x < 58 && Math.abs(z - forestCenter) < 14))
      continue;
    tree(x, z);
    b(
      j % 2 ? "#385935" : "#57723c",
      x + Math.sign(x),
      0.28,
      z + 1,
      2,
      rand() + 0.4,
      1.8,
      rock,
    );
  }
  const rocks: number[][] = [];
  for (let j = 0; j < 6400; j++) {
    const x = (j%8 < 4 ? 1 : -1)*(14+rand()*800), z = mountain-rand()*2000;
    if(nearPass(x,z))continue;
    if (j%4 === 0) {
      const w = 2+rand()*9, d = 2+rand()*8;
      b(j%3 ? stone : dirt,x,0,z,w,2+rand()*10,d,rock);
      rocks.push([x,z,0.55*Math.max(w,d)]);
    } else {
      if (j%3 === 0) tree(x,z);
      b(j%2 ? "#385935" : "#57723c",x,0.25,z,2,0.5+rand(),1.8,rock);
      for(let k=1;k<=3;k++) b("#658344",x+k,0.16,z,0.35,0.5+rand()*0.35,0.3,cone);
    }
  }
  // Background peaks remain outside the playable highway corridor.
  for (let i=0;i<Math.ceil((-mountain-150)/49)*2;i++) {
    const z = -150-Math.floor(i/2)*49, h=55+rand()*88;
    b(stone,i%2 ? -452 : 452,h*0.36,z,250+rand()*60,h,245,cone);
  }
  for (let i=-10;i<=10;i++) b(stone,i*85,38,northEdge-125,230,95+rand()*65,200,cone);
  street("The Mountains", 8, mountain);
  street("Mountains ↑ 6,000 m", -9, 56, 7);
  street("Mountain pass ↑ 1,000 m", -9, forestCenter, 7);
  street("Forest ↓ 1,000 m", -9, mountain, 7);
  street("Poop Elisha Forest", 9, forestCenter+5, 7);
  for (let j = 0; j < 4; j++) {
    b("#e87d2e", 26 + j * 7, 1, forestCenter-7, 5, 4, 5, cone);
    b("#393538", 24 + j * 7, 1, forestCenter-4, 1.3, 1, 1);
  }
  b("!#ff952a", 22, 0.6, forestCenter-6, 1, 1.8, 1, cone);
  street("Ittihad Square Park",parkX+6,89,8);
  mall(scene,fixed,block);
  street("Ahsan Mall",mallX-12,89,7);
  block(mallX-12,89,.15,.15);
  for(const x of [-14,0,14])for(const z of [-20,0,20])fixtures.push([mallX+x,mallZ+z,0xffedd0]);
  stadium(scene,fixed,block);
  street("Football Stadium",sx-7,sz+72,8);
  const portrait=landmarks(scene,fixed,block,facadeLights);
  const batches = new Map<string, T.Mesh[]>();
  for (const m of fixed.children as T.Mesh[]) {
    const k =
      Math.floor(m.position.z / 500) +
      m.geometry.uuid +
      (m.material as T.Material).uuid;
    if (!batches.has(k)) batches.set(k, []);
    batches.get(k)!.push(m);
  }
  for (const arr of batches.values()) {
    const inst = new T.InstancedMesh(
      arr[0].geometry,
      arr[0].material,
      arr.length,
    );
    arr.forEach((m, i) => {
      m.updateMatrix();
      inst.setMatrixAt(i, m.matrix);
    });
    const finish=inst.material as T.Material;
    inst.castShadow=!finish.transparent && arr.some(m=>m.scale.y>=1.45 && m.geometry!==plane);
    inst.receiveShadow=finish instanceof T.MeshStandardMaterial && !finish.transparent;
    scene.add(inst);
  }
  const cells = new Map<number, number[][]>();
  for (const obstacle of blocks) {
    const key = Math.floor(obstacle[1] / 20);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key)!.push(obstacle);
  }
  function blocked(x: number, z: number, r: number) {
    if(Math.hypot(x-parkX,z-parkZ)<11.5+r) return true;
    const cell = Math.floor(z / 20);
    for (let i = cell - 2; i <= cell + 2; i++)
      if (
        cells
          .get(i)
          ?.some(
            ([a, b, w, d]) =>
              Math.abs(a - x) < w + r && Math.abs(b - z) < d + r,
          )
      )
        return true;
    return false;
  }
  return {
    rails,
    rocks,
    sidewalks,
    illuminate,
    blocked,
    doors,
    trainer,
    screen,
    residents,
    showcase,
    blocks,
    glass,
    facadeLights,
    light,
    portrait,
    photo,
    pool,
  };
}
