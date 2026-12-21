import type { Account } from "./shared";
export const paints = [
  "#3356aa",
  "#ae3335",
  "#dcdcdc",
  "#663b55",
  "#ef9f24",
  "#427859",
];
export const defaults = (i: number) => ({
  power: 50,
  top: 50,
  brakes: 50,
  grip: 50,
  stiffness: 50,
  height: 50,
  paint: paints[i],
  finish: 0,
  rim: 0,
  metal: i >= 4 ? "#73787c" : "#929698",
  tint: 0,
  wing: 0,
});
export type Tune = ReturnType<typeof defaults>;
export function sanitize(i: number, v: Record<string, unknown>) {
  const t = defaults(i);
  for (const k of Object.keys(t) as (keyof Tune)[]) {
    const n = v[k];
    if (k === "paint" || k === "metal") {
      if (typeof n === "string" && /^#[0-9a-f]{6}$/i.test(n)) t[k] = n;
    } else if (typeof n === "number" && Number.isFinite(n))
      t[k] = Math.min(
        ["rim", "finish", "wing"].includes(k) ? 2 : 100,
        Math.max(0, Math.round(n)),
      );
  }
  return t;
}
export const current = (m: Account) => m.variant ?? (m.suv ? 4 : 0);
// Track geometry stays in its original local frame. All gameplay uses world metres.
export const trackX = 160, trackZ = 280;
export const inArena = (x:number,z:number) => x>=trackX+32 && x<=trackX+294 && z>=trackZ-910 && z<=trackZ-370;
export const inBay = (p: Point) =>
  Math.abs(p.x - trackX - 91) < 4.2 && Math.abs(p.z - trackZ + 590) < 5;
export const nearLine = (p: Point) =>
  Math.abs(p.x - trackX - 68) < 16 && Math.abs(p.z - trackZ + 590) < 38;
type Point = { x: number; z: number };
const knots = [
  [64, -590],
  [64, -710],
  [73, -801],
  [128, -863],
  [209, -874],
  [256, -841],
  [247, -796],
  [170, -767],
  [139, -729],
  [163, -689],
  [238, -667],
  [260, -620],
  [222, -555],
  [231, -491],
  [203, -418],
  [134, -391],
  [78, -416],
  [64, -470],
  [64, -527],
];
// Uniform cubic segments, indexed by cumulative metres for speed-independent movement.
const samples = [{ x: 64, z: -590, s: 0 }];
for (let i = 0; i < knots.length; i++)
  for (let j = 1; j <= 40; j++) {
    const t = j / 40,
      coord = (k: number) => {
        const [a, b, c, d] = [-1, 0, 1, 2].map(
          (n) => knots[(i + n + knots.length) % knots.length][k],
        );
        return (
          b +
          0.5 *
            t *
            (c -
              a +
              t * (2 * a - 5 * b + 4 * c - d + t * (3 * b - a - 3 * c + d)))
        );
      };
    const x = coord(0),
      z = coord(1),
      p = samples.at(-1)!;
    samples.push({ x, z, s: p.s + Math.hypot(p.x - x, p.z - z) });
  }
export const length = samples.at(-1)!.s;
const headings = samples.map((_, i) => {
  const n = samples.length - 1,
    p = samples[(i + n - 1) % n],
    q = samples[(i + 1) % n];
  return Math.atan2(p.x - q.x, p.z - q.z);
});
export const path = samples
  .filter((_, i) => i % 4 === 0)
  .map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`)
  .join(" ");
export function at(distance:number, lane=0) {
  const p = localAt(distance,lane);
  return {x:p.x+trackX,z:p.z+trackZ,a:p.a};
}
export function localAt(distance: number, lane = 0) {
  const s = ((distance % length) + length) % length;
  let lo = 0,
    hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (hi + lo) >> 1;
    if (samples[mid].s > s) hi = mid;
    else lo = mid;
  }
  const p = samples[lo],
    q = samples[hi],
    f = (s - p.s) / (q.s - p.s);
  const diff = headings[hi] - headings[lo],
    a = headings[lo] + f * Math.atan2(Math.sin(diff), Math.cos(diff));
  return {
    x: p.x + (q.x - p.x) * f + lane * Math.cos(a),
    z: p.z + (q.z - p.z) * f - lane * Math.sin(a),
    a,
  };
}
export function locate(p: Point) {
  let d = Infinity,
    s = 0;
  for (let i = 1; i < samples.length; i++) {
    const u = samples[i - 1],
      v = samples[i],
      x = p.x - trackX - u.x,
      z = p.z - trackZ - u.z;
    if (x * x + z * z > d + 30) continue;
    const dx = v.x - u.x,
      dz = v.z - u.z,
      t = Math.max(0, Math.min(1, (dx * x + dz * z) / (dx * dx + dz * dz))),
      r = (x - dx * t) ** 2 + (z - dz * t) ** 2;
    if (r < d) {
      s = u.s + t * (v.s - u.s);
      d = r;
    }
  }
  return { s, d: Math.sqrt(d) };
}
export const delta = (s: number) => s - Math.round(s / length) * length;
export const laps = 2;
export function gridSpot(i: number) {
  return { x: trackX + 64 + [-4, 0, 4][i % 3], z: trackZ - 584 + 8 * Math.floor(i / 3), a: 0 };
}
export type Entry = {
  id: string;
  name: string;
  meters: number;
  time?: number;
  out?: boolean;
};
export type Meet = {
  start: number;
  host: string;
  expires: number;
  end: number;
  rows: Entry[];
};
export type Circuit = {
  meet?: Meet;
  bots: { meters: number; lane: number; speed: number }[];
};
export function stamp(ms?: number) {
  return ms == null
    ? "—"
    : `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(2).padStart(5, "0")}`;
}
