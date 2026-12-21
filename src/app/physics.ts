// Ground-plane oriented boxes and the circular footprints of upright capsules.
export type Shape = "walk" | "car" | "suv";
export function body(x: number, z: number, kind: Shape, a = 0) {
  const vehicle = kind !== "walk",
    big = kind === "suv";
  return {
    x,
    z,
    a,
    vx: 0,
    vz: 0,
    vehicle,
    w: big ? 1.22 : vehicle ? 1.06 : 0.36,
    d: big ? 2.53 : vehicle ? 2.09 : 0.36,
    inv: big ? 0.65 : vehicle ? 1 : 5,
  };
}
export type Body = ReturnType<typeof body>;
const clamp = (x: number, r: number) => Math.min(r, Math.max(-r, x));
export function contact(a: Body, b: Body) {
  const x = b.x - a.x,
    z = b.z - a.z;
  if (!a.vehicle) {
    const l = Math.hypot(x, z);
    if (l >= a.w + b.w) return;
    return { nx: l ? x / l : 1, nz: l ? z / l : 0, depth: a.w + b.w - l };
  }
  const c = Math.cos(a.a),
    s = Math.sin(a.a),
    u = c * x - s * z,
    v = s * x + c * z;
  if (!b.vehicle) {
    const dx = u - clamp(u, a.w),
      dz = v - clamp(v, a.d),
      l = Math.hypot(dx, dz);
    if (l >= b.w) return;
    if (l > 0)
      return {
        nx: (c * dx + s * dz) / l,
        nz: (c * dz - s * dx) / l,
        depth: b.w - l,
      };
    if (a.w - Math.abs(u) < a.d - Math.abs(v)) {
      const k = u < 0 ? -1 : 1;
      return { nx: k * c, nz: -k * s, depth: b.w + a.w - Math.abs(u) };
    }
    const k = v < 0 ? -1 : 1;
    return { nx: k * s, nz: k * c, depth: b.w + a.d - Math.abs(v) };
  }
  // Separating axis test: project both chassis onto each of their four axes.
  const C = Math.cos(b.a),
    S = Math.sin(b.a);
  let depth = Infinity,
    nx = 0,
    nz = 0;
  for (const [i, j] of [
    [c, -s],
    [s, c],
    [C, -S],
    [S, C],
  ]) {
    const sep = x * i + z * j;
    const overlap =
      a.w * Math.abs(c * i - s * j) +
      a.d * Math.abs(s * i + c * j) +
      b.w * Math.abs(C * i - S * j) +
      b.d * Math.abs(S * i + C * j) -
      Math.abs(sep);
    if (overlap <= 0) return;
    if (overlap < depth) {
      depth = overlap;
      nx = sep < 0 ? -i : i;
      nz = sep < 0 ? -j : j;
    }
  }
  return { nx, nz, depth };
}
export function resolve(a: Body, b: Body): number {
  const sum = a.inv + b.inv;
  const reach = Math.max(6,a.w+b.w+2,a.d+b.d+2);
  if (!sum || Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) return 0;
  if (!a.vehicle && b.vehicle) return resolve(b, a);
  const hit = contact(a, b);
  if (!hit) return 0;
  const { nx, nz, depth } = hit;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  const impulse = (Math.max(0, closing) * (closing > 3 ? 1.24 : 1)) / sum;
  a.x -= (nx * depth * a.inv) / sum;
  a.z -= (nz * depth * a.inv) / sum;
  b.x += (nx * depth * b.inv) / sum;
  b.z += (nz * depth * b.inv) / sum;
  a.vx -= nx * impulse * a.inv;
  a.vz -= nz * impulse * a.inv;
  b.vx += nx * impulse * b.inv;
  b.vz += nz * impulse * b.inv;
  return Math.max(0, closing);
}
