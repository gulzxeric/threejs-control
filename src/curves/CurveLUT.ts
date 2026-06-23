export interface Point {
  x: number;
  y: number;
  ri?: number;
  ro?: number;
  wi?: number;
  wo?: number;
}

export interface LUT {
  t: Float32Array;
  lo: number;
  hi: number;
  n: number;
}

export interface Def {
  pts: Point[];
  samples?: number;
}

function hermite(p0: Point, p1: Point, x: number): number {
  const dx = p1.x - p0.x;
  if (dx <= 0) return p0.y;
  const t = (x - p0.x) / dx;
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  const m0 = p0.ro !== undefined ? Math.tan(p0.ro) : 0;
  const m1 = p1.ri !== undefined ? Math.tan(p1.ri) : 0;
  const wo = p0.wo ?? 1;
  const wi = p1.wi ?? 1;
  const slope = (p1.y - p0.y) / dx;
  return (
    h00 * p0.y +
    h10 * (slope + (m0 - slope) * wo) * dx +
    h01 * p1.y +
    h11 * (slope + (m1 - slope) * wi) * dx
  );
}

function findSeg(x: number, pts: Point[]): number {
  let lo = 0;
  let hi = pts.length - 2;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (x < pts[m].x) hi = m - 1;
    else if (x > pts[m + 1].x) lo = m + 1;
    else return m;
  }
  return x < pts[0].x ? 0 : pts.length - 2;
}

function evalAt(x: number, pts: Point[]): number {
  const i = findSeg(x, pts);
  return hermite(pts[i], pts[i + 1], x);
}

export function bake(pts: Point[], n = 50): LUT {
  if (pts.length < 2) throw new Error("Need >= 2 points");
  const sorted = [...pts].sort((a, b) => a.x - b.x);
  const lo = sorted[0].x;
  const hi = sorted[sorted.length - 1].x;
  const t = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    t[i] = evalAt(lo + u * (hi - lo), sorted);
  }
  return { t, lo, hi, n };
}

export function evalLUT(x: number, lut: LUT): number {
  const { t, lo, hi, n } = lut;
  const u = (x - lo) / (hi - lo);
  if (u <= 0) return t[0];
  if (u >= 1) return t[n - 1];
  const f = u * (n - 1);
  const i = f | 0;
  const r = f - i;
  return t[i] * (1 - r) + t[i + 1] * r;
}
