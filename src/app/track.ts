import * as T from "three";
import { localAt as at, trackX, trackZ, length, defaults, type Tune } from "./circuit";
import { box, sign, group, material } from "./city";
export function buildTrack(scene: T.Scene, rails: number[][]) {
  const g = group(scene, trackX, 9, trackZ),
    batches = new Map<string, T.Matrix4[]>();
  function piece(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    a = 0,
    solid = false,
  ) {
    const m = new T.Matrix4()
      .makeRotationY(a)
      .scale(new T.Vector3(w, h, d))
      .setPosition(x, y, z);
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color)!.push(m);
    if (solid) rails.push([x+trackX, z+trackZ, w, d, a]);
  }
  const white = "#faf8e9",
    dark = "#181d26",
    red = "#ef2538",
    road = "#404248",
    lime = "!#cbff43";
  const n = Math.ceil(length / 2),
    step = length / n;
  // Adjacent ribbon quads share endpoints, including on the inside of a hairpin.
  const vertices: number[] = [],
    colors: number[] = [];
  for (let i = 0; i < n; i++) {
    const s = i * step,
      p = at(s),
      q = at(s + step);
    function stripe(lo: number, hi: number, y: number, color: string) {
      const c = new T.Color(color);
      for (const [a, u] of [
        [p, lo],
        [p, hi],
        [q, hi],
        [p, lo],
        [q, hi],
        [q, lo],
      ] as const) {
        vertices.push(a.x + Math.cos(a.a) * u, y, a.z - Math.sin(a.a) * u);
        colors.push(c.r, c.g, c.b);
      }
    }
    stripe(-9, 9, 0.047, road);
    for (const side of [-1, 1]) {
      const pit = side === 1 && p.x < 70 && p.z < -513 && p.z > -672;
      const gap = side === -1 && p.x < 75 && Math.abs(p.z + 530) < 9;
      const open = gap || (pit && Math.abs(p.z + 590) > 46);
      if (open) continue;
      stripe(7.25 * side, 7.44 * side, 0.061, white);
      const curve = Math.abs(Math.sin(at(s + 10).a - at(s - 10).a)) > 0.14;
      if (curve) stripe(7.45 * side, 8.63 * side, 0.077, i % 2 ? red : white);
      if (i % 2 === 0) {
        const a = at(s, side * 8.95),
          b = at(s + 2 * step, side * 8.95),
          angle = Math.atan2(a.x - b.x, a.z - b.z);
        const x = (a.x + b.x) / 2,
          z = (a.z + b.z) / 2,
          d = Math.hypot(a.x - b.x, a.z - b.z) + 0.15;
        piece(pit ? dark : "#adb3bf", x, 0.65, z, 0.34, 0.63, d, angle, true);
        piece(dark, a.x, 0.5, a.z, 0.23, 1, 0.24, angle);
        if (curve) piece(i % 4 ? red : white, x, 0.99, z, 0.36, 0.12, d, angle);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const surface = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.91,
    }),
  );
  surface.receiveShadow = true;
  g.add(surface);
  // Solid perimeter in short sections for the traffic collision broad phase.
  const wall=(x:number,z:number,span:number,a:number)=>{
    const count=Math.ceil(span/14),size=span/count;
    for(let i=0;i<count;i++){
      const offset=(i+.5)*size-span/2;
      const u=x+offset*Math.sin(a),v=z+offset*Math.cos(a);
      piece('#444e5c',u,4,v,1,8,size+.05,a,true);
      piece(dark,u,4,v,1.65,8.5,.7,a);
      piece(red,u,6.8,v,1.08,.56,size,a);
      for(const y of [8.1,9,9.9])piece('#bcc2c8',u,y,v,.15,.11,size,a);
      for(let k=-6;k<=6;k++)piece('#667481',u+k*size/13*Math.sin(a),9,v+k*size/13*Math.cos(a),.09,2,.09,a);
    }
  };
  wall(32,-723,374,0);wall(32,-446,152,0);wall(294,-640,540,0);
  for(const z of [-910,-370])wall(163,z,263,Math.PI/2);
  // Sections face the straights; aisles divide the seat banks.
  for(const side of [-1,1])for(const z of [-849,-777,-705,-633,-561,-489,-417]){
    if(side<0&&Math.abs(z+530)<46)continue;
    const back=side<0?34:292;
    for(let row=0;row<10;row++){
      const x=back-side*(15-row*1.4),h=1.1+row*.86;
      piece('#747e88',x,h/2,z,1.41,h,66,0,row===0);
      for(let bank=0;bank<6;bank++){
        const v=z+(bank-2.5)*11;
        const color=(bank+Math.floor(row/4))%3===0?white:side<0?'#b92136':'#205794';
        piece(color,x,h+.2,v,.85,.38,9.8);
        for(let seat=0;seat<10;seat++)piece(color,x+side*.41,h+.6,v+seat-4.5,.14,.6,.87);
      }
    }
    piece(dark,back-side*7,14,z,17,.5,67);
    piece(lime,back-side*15.5,14,z,.16,.23,66);
    for(const end of [-31,0,31])piece('#353f51',back,7,z+end,.45,14,.45);
  }
  for(const x of [51,272])for(const z of [-884,-738,-600,-396]){
    piece('#566575',x,12,z,.72,24,.72,0,true);
    piece(dark,x,24,z,1.1,4,10);
    for(let i=-3;i<=3;i++)for(const y of [22.9,24,25.1])
      piece('!#fff1ce',x+(x<100?.58:-.58),y,z+1.3*i,.22,.91,1.08);
  }
  for(const z of [-536,-522])piece(dark,32,3,z,2.1,6,1.5,0,true);
  piece(dark,32,5.7,-529,2.4,1.7,15);
  sign(g,'02  /  PIT ENTRY',30.75,5.7,-529,12,-Math.PI/2);
  sign(g,'EXIT  /  ITTIHAD',33.25,5.7,-529,12,Math.PI/2);
  const gate=group(g,32,0,-529);
  box(gate,white,0,.94,0,.32,.37,12.6);
  for(let i=-6;i<=6;i+=2)box(gate,red,0,.94,i,.36,.39,.86);
  const lamp=box(g,red,31,3,-522,.6,.6,.6);
  let opening=0;
  const updateGate=(x:number,z:number,dt:number)=>{
    const near=Math.hypot(x-trackX-32,z-trackZ+529)<32;
    opening=T.MathUtils.clamp(opening+(near?3:-1)*dt,0,1);
    gate.position.y=3.6*opening;
    lamp.material=material(opening>.65?lime:'!#ff3923');
    return opening<.65;
  };
  piece(road, 79, 0.02, -592, 14, 0.05, 164);
  piece(road, 90, 0.02, -590, 13, 0.05, 54);
  for (let z = -666; z < -515; z += 6)
    piece(white, 80, 0.053, z, 0.15, 0.01, 3);
  for (const x of [55, 73]) piece(dark, x, 3, -590, 0.75, 6, 0.8, 0, true);
  piece(dark, 64, 5.7, -590, 19, 0.95, 1);
  sign(g, "GAYSHAVEN   /   CIRCUIT", 64, 5.8, -589.45, 16);
  for (let i = 0; i < 28; i++)
    for (let j = 0; j < 3; j++)
      piece(
        (i + j) % 2 ? dark : white,
        57.25 + i * 0.5,
        0.07,
        -590 + j * 0.5,
        0.5,
        0.014,
        0.5,
      );
  for (let i = 0; i < 9; i++) {
    const x = 60 + (i % 3) * 4,
      z = -584 + Math.floor(i / 3) * 8;
    piece(white, x, 0.064, z - 2.5, 2.8, 0.01, 0.13);
    for (const side of [-1, 1])
      piece(white, x + side * 1.4, 0.064, z - 1.6, 0.12, 0.01, 1.9);
  }
  for (const x of [86, 96]) {
    piece(dark, x, 2.45, -590, 0.45, 4.9, 16, 0, true);
    piece(lime, x, 2, -581.93, 0.25, 4, 0.14);
    piece(lime, x, 2, -598.07, 0.25, 4, 0.14);
  }
  piece(dark, 91, 4.8, -590, 11, 0.55, 16.6);
  piece("#606878", 91, 0.04, -590, 10, 0.046, 16);
  for (const z of [-596, -590, -584])
    piece("!#ffffff", 91, 4.47, z, 9, 0.065, 0.28);
  sign(g, "01   /   TUNING BAY", 91, 4.35, -581.6, 10);
  sign(g, "TUNING  →", 85, 2.8, -571, 6);
  piece(dark, 85, 1.4, -571, 0.15, 2.8, 0.15);
  piece(white, 85, 2.8, -571.14, 6, 1, 0.02);
  for (const [color, ms] of batches) {
    const mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      material(color),
      ms.length,
    );
    ms.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
  return updateGate;
}
export function modify(g: T.Group, i: number, t?: Tune) {
  if (!t) return g;
  const stock = defaults(i);
  if ((Object.keys(stock) as (keyof Tune)[]).every((k) => stock[k] === t[k]))
    return g;
  const big = i >= 4,
    paint = new T.MeshStandardMaterial({
      color: t.paint,
      roughness: [0.29, 0.85, 0.15][t.finish],
      metalness: [0.35, 0.05, 0.83][t.finish],
    }),
    rim = new T.MeshStandardMaterial({
      color: t.metal,
      metalness: 0.7,
      roughness: 0.22,
    });
  const original = (g.children[big ? 1 : 0] as T.Mesh).material;
  for (const m of [...g.children]) {
    if (!(m instanceof T.Mesh) || m.name === "contact") continue;
    if (m.material === material(big ? "#73787c" : "#929698")) {
      if (t.metal !== stock.metal) m.material = rim;
      if (t.rim)
        for (let j = 0; j < (t.rim === 1 ? 3 : 5); j++)
          box(
            g,
            "#141416",
            m.position.x + Math.sign(m.position.x) * 0.045,
            m.position.y,
            m.position.z,
            0.025,
            0.048,
            big ? 0.54 : 0.41,
          ).rotation.x = (j * Math.PI) / (t.rim === 1 ? 3 : 5);
    }
    if (Math.abs(m.rotation.z) > 1) continue;
    if (t.tint && m.material === material(big ? "#253643" : "#263644")) {
      m.material = m.material.clone();
      m.material.color.multiplyScalar(1 - t.tint * 0.009);
      m.material.envMapIntensity *= 1 - t.tint * 0.008;
    }
    if (m.material === original && (t.paint !== stock.paint || t.finish))
      m.material = paint;
    m.position.y += (t.height - 50) * 0.002;
  }
  if (t.wing) {
    const y = big ? 2.45 : 1.56;
    for (const x of [-0.68, 0.68])
      box(g, "#15171c", x, y - 0.25, 1.89, 0.07, 0.54, 0.15);
    box(g, t.wing === 1 ? paint : "#15171c", 0, y, 1.89, 2.14, 0.1, 0.41);
  }
  return g;
}
