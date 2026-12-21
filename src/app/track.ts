import * as T from "three";
import { at, length, defaults, type Tune } from "./circuit";
import { box, sign, group, material } from "./city";
export function buildTrack(scene: T.Scene, rails: number[][]) {
  const g = group(scene, 0, 9, 0),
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
    if (solid) rails.push([x, z, w, d, a]);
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
      const gap = side === -1 && p.x < 75 && Math.abs(p.z + 462) < 10;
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
  piece(road, 31, 0.02, -462, 53, 0.05, 14);
  for (let x = 9; x < 54; x += 7) piece(white, x, 0.063, -462, 3, 0.01, 0.16);
  for (const k of [-1, 1]) {
    piece(white, 30, 0.063, -462 + 6.5 * k, 50, 0.01, 0.2);
    piece("#707786", 10, 1.38, -462 + 10 * k, 0.15, 2.76, 0.15);
    sign(
      g,
      "Racing Circuit  " + (k > 0 ? "→" : "←"),
      10,
      2.65,
      -462 + 10 * k,
      7,
      k > 0 ? 0 : Math.PI,
      true,
    );
  }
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
