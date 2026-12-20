import * as T from "three";
import { height, lots, skin, hair, colors, Look, base } from "./shared";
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
) {
  const h = Math.min(1.25, w * 0.235),
    map = texture(1024, 160, (c) => {
      c.fillStyle = "#13171f";
      c.fillRect(0, 0, 1024, 160);
      c.fillStyle = "#d1ff58";
      c.fillRect(0, 150, 1024, 10);
      c.fillStyle = "#fff";
      c.font = "bold 82px sans-serif";
      c.textAlign = "center";
      c.fillText(text, 512, 106, 970);
    });
  const mesh = box(
    p,
    new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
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
export function person(p: Parent, l: Look = base) {
  const g = group(p),
    s = skin[l.skin],
    t = colors[l.shirt];
  for (const i of [-1, 1]) {
    box(g, "#252531", i * 0.14, 0.46, 0, 0.23, 0.83, 0.27);
    box(g, "#dedddd", i * 0.14, 0.075, 0.055, 0.24, 0.15, 0.39);
    box(g, s, i * 0.32, 1, 0, 0.12, 0.57, 0.14);
    box(g, t, i * 0.32, 1.26, 0, 0.17, 0.28, 0.23);
    box(g, "#292427", i * 0.072, 1.61, 0.177, 0.043, 0.028, 0.025);
  }
  box(g, t, 0, 1.105, 0, l.body ? 0.43 : 0.51, 0.59, 0.33);
  box(g, s, 0, 1.59, 0, 0.35, 0.42, 0.36);
  box(g, hair[l.hair], 0, 1.79, 0, 0.39, 0.17, 0.41, rock);
  if (l.body) box(g, hair[l.hair], 0, 1.56, -0.16, 0.44, 0.57, 0.18);
  return g;
}
export function car(p: Parent, c = "#ae3335") {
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
  return g;
}
export function suv(p: Parent) {
  const g = group(p),
    paint = "#ef9f24",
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
  return g;
}
export function city(scene: T.Scene) {
  const residents: T.Group[] = [];
  function resident(shirt: number) {
    const g = person(scene, { ...base, shirt });
    residents.push(g);
    return g;
  }
  const showcase = suv(scene);
  showcase.position.set(-51, 0, 90);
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
  const terrain = new T.PlaneGeometry(900, 1560, 180, 312);
  terrain.rotateX(-Math.PI / 2);
  terrain.translate(0, 0, -415);
  const a = terrain.attributes.position;
  for (let i = 0; i < a.count; i++)
    a.setY(i, height(a.getX(i), a.getZ(i)) - 0.03);
  terrain.computeVertexNormals();
  const green = grain("#658344");
  green.map!.repeat.set(110, 180);
  scene.add(new T.Mesh(terrain, green));
  const glow = texture(128, 128, (c) => {
      const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, "#ffbf77");
      grad.addColorStop(0.44, "#ecac6a7a");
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
  const asphalt = grain("#303039"),
    stone = grain("#73717a"),
    glass = new T.MeshStandardMaterial({ color: 0x416682, emissive: 0xffc570 }),
    light = new T.MeshStandardMaterial({ color: 0xfff0bd, emissive: 0xffe8bd });
  function lamp(x: number, z: number) {
    const s = x > 0 ? -1 : 1;
    const l = b(pool, x + s * 1.6, 0.19, z, 12, 12, 1, plane);
    l.rotation.x = -Math.PI / 2;
    b("#474952", x, 3, z, 0.13, 6, 0.13);
    b("#444650", x + s * 0.78, 6, z, 1.7, 0.12, 0.15);
    b(light, x + s * 1.58, 5.9, z, 0.72, 0.13, 0.36);
  }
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
                : [96, 163]
          : z === -94
            ? [-54, 0, 54]
            : z === 163
              ? [-95, -48, 0, 48, 95]
              : z === 96
                ? [-96, -48, 0, 48, 96, 145]
                : [-96, 0, 96];
        let start = -len / 2;
        for (const v of [...roads, len / 2 + (vertical ? z : x) + 5]) {
          const end = v - (vertical ? z : x) - 5;
          if (end > start)
            stripe(
              "#a3a2a0",
              s * 5.93,
              0.125,
              (start + end) / 2,
              1.85,
              end - start,
            );
          start = Math.max(end + 10, start);
        }
      }
    }
    for (let i = -len / 2 + 2; i < len / 2; i += 6)
      stripe("#ffc439", 0, 0.073, i, 0.16, 3);
  }
  road(0, -555, 930, true, false);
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
  road(16, 96, 270);
  road(0, 163, 212);
  for (const x of [-95, -48, 48, 95]) road(x, 160, 110, true);
  for (let z = -990; z < 205; z += 32)
    if (z < -140 || z > -60)
      for (const s of [-1, 1]) {
        lamp(s * 6, z);
        if (
          z < -145 &&
          z % 128 !== -94 &&
          Math.abs(z + 505) > 26 &&
          Math.abs(z + 818) > 24
        ) {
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
    b(c, x, h / 2, z, w, h, d);
    block(x, z, w, d);
    for (const side of [-1, 1]) {
      b("#5f534c", x + side * w * 0.5, 1.8, z, 0.12, 3, d * 0.3);
      b(glass, x + side * w * 0.5, 2.4, z, 0.17, 1.65, d * 0.26);
      b("#45434a", x + side * w * 0.5, 2.5, z, 0.22, 0.08, d * 0.26);
      b("#484249", x + side * w * 0.46, h / 2, z + d * 0.5, 0.45, h, 0.4);
    }
    b("#373944", x, h, z, w + 1, 0.31, d + 0.8);
    b("#77594b", x, 1.43, z + d / 2, 2.2, 2.86, 0.16);
    for (const s of [-1, 1]) {
      b(glass, x + s * w * 0.29, h * 0.53, z, w * 0.32, h * 0.52, d + 0.1);
      b("#404354", x + s * w * 0.29, h * 0.58, z, w * 0.33, 0.12, d + 0.23);
    }
    label(t, x, 3.55, z + d / 2 + 0.15, Math.min(w * 0.72, 7));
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
  b("#d4be93", 0, 11, -122, 13, 11, 13, ball);
  for (const x of [-13, -8, 8, 13]) b("#ffefd7", x, 5, -113, 1.5, 10, 1.5, cyl);
  label("← Highway →", 0, 4.6, -98, 7);
  label("Susrutha Hills", 0, 6, -98, 11);
  label("Green Hill", 8, 2, -75);
  label("Green Hill", -8, 2, -75);
  house(-57, 79, 31, 6, 15, "Jidan Uddin • Dealership");
  house(47, 79, 21, 5, 13, "Shuhaib • Fuel");
  house(16, 152, 14, 5, 9, "Food • 5 CC");
  for (const x of [-57, 47]) resident(2).position.set(x, 0, 87.6);
  for (const x of [42, 52]) b("#dd4039", x, 1, 89, 1, 2, 1);
  for (const x of [-76, -25, 25, 76])
    for (const z of [122, 142, 183, 206]) {
      const h = 30 + rand() * 76;
      b("#263546", x, h / 2, z, 23, h, 15);
      block(x, z, 23, 15);
      for (let j = 2; j < h - 2; j += 3) b(glass, x, j, z, 23.3, 1.78, 15.3);
      for (const s of [-1, 1]) b("#8291a1", x + s * 10, h * 0.5, z, 1, h, 16);
      b("#51667c", x, h, z, 14, h * 0.23, 11);
      b("#9cabb6", x, h * 1.15, z, 0.45, h * 0.15, 0.45);
    }
  label("Qasim Avenue", 0, 6, 153, 10);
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
  wall(96, 66, 25, 1);
  wall(84, 78, 1, 24);
  wall(108, 78, 1, 24);
  wall(88, 90, 8, 1);
  wall(104, 90, 8, 1);
  b("#25242c", 96, 6, 78, 25, 0.3, 25);
  b("#424251", 96, 0.05, 78, 24, 0.1, 24);
  label("Siraj Gym  /  UFC", 96, 4.2, 90.6, 9);
  label("Train • E", 90, 3, 80, 4);
  for (const x of [88, 91]) {
    b("#b93b31", x, 1.6, 80, 1, 2.3, 1, cyl);
    b("#17171a", x, 4, 80, 0.1, 4, 0.1);
  }
  b("#4395bd", 96, 0.15, 73, 9, 0.2, 9);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1])
      b("#fcfafa", 96 + s * 4.5, 1, 73 + t * 4.5, 0.17, 2, 0.17);
    for (const y of [0.6, 1, 1.4]) {
      b("#ee4738", 96 + s * 4.5, y, 73, 0.06, 0.05, 9);
      b("#eeeefa", 96, y, 73 + s * 4.5, 9, 0.05, 0.06);
    }
  }
  resident(3).position.set(96, 0.24, 71);
  label("Coach Siraj", 104, 1, 70, 3);
  const frame = box(scene, "#b6ae95", 104, 2.6, 70, 2.1, 2.3, 0.1);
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
  label("Bonnie’s Puh", -113, 5, 77, 9);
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
  b(asphalt, 145, 0.04, -10, 16, 0.08, 242);
  for (let j = 0; j < 5; j++)
    b("#f2eeee", 137 + j * 4, 0.1, -10, 0.12, 0.02, 242);
  for (const z of [-115, 89]) {
    label(z < 0 ? "Finish" : "Drag Strip", 145, 5, z, 11);
    for (let j = 0; j < 32; j++)
      b(
        j % 2 ? "#141417" : "#ffffff",
        137.25 + j * 0.5,
        0.11,
        z,
        0.5,
        0.02,
        0.9,
      );
  }
  function tree(x: number, z: number) {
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
    if (Math.abs(x) < (z < -137 ? 12 : 168) || Math.abs(z + 818) < 6) continue;
    tree(x, z);
  }
  for (let j = 0; j < 5; j++)
    for (const x of [-65, -36, 36, 65]) tree(x, 24 * j - 48);
  for (let i = 0; i < 110; i++) {
    const x = i < 55 ? -345 : 345,
      z = (i % 55) * 25 - 1020,
      h = 70 + rand() * 158;
    b(stone, x, h * 0.36, z, rand() * 170 + 120, h, 175, cone);
    if (i < 17) b(stone, -38, 7, -155 - i * 12, 48, 32 + rand() * 20, 36, rock);
  }
  for (let i = -6; i <= 6; i++)
    b(stone, i * 55, 38, -1080, 176, 130 + rand() * 160, 180, cone);
  label("The Mountains", 8, 3, -505, 7);
  label("Poop Elisha Forest", 9, 3, -818, 8);
  for (let j = 0; j < 4; j++) {
    b("#e87d2e", 26 + j * 7, 1, -825, 5, 4, 5, cone);
    b("#393538", 24 + j * 7, 1, -822, 1.3, 1, 1);
  }
  b("!#ff952a", 22, 0.6, -818, 1, 1.8, 1, cone);
  const batches = new Map<string, T.Mesh[]>();
  for (const m of fixed.children as T.Mesh[]) {
    const k = m.geometry.uuid + (m.material as T.Material).uuid;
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
    scene.add(inst);
  }
  return { residents, showcase, blocks, glass, light, photo, pool };
}
