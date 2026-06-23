import * as THREE from "three";
import { clamp } from "three/src/math/MathUtils.js";

export function remap(
  v: number,
  a: number,
  b: number,
  c: number,
  d: number
): number {
  return ((v - a) * (d - c)) / (b - a) + c;
}

export function decayFn(
  a: number,
  b: number,
  c: number,
  d: number,
  t: number
): (x: number) => number {
  return (x: number) => a * Math.exp(-Math.pow((x + c) / d, t)) + b;
}

export function slerpVec3() {
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const r = new THREE.Vector3();

  return (
    from: THREE.Vector3,
    to: THREE.Vector3,
    t: number,
    alt?: THREE.Vector3
  ) => {
    const d = clamp(from.dot(to), -1, 1);

    if (Math.abs(d + 1) < 0.001) {
      if (alt && Math.abs(alt.dot(from)) < 0.99) {
        p.copy(alt).normalize();
      } else {
        if (Math.abs(from.y) > 0.99) p.set(1, 0, 0);
        else if (Math.abs(from.x) > 0.99) p.set(0, 1, 0);
        else p.set(0, 0, 1);
      }
      p.cross(from).normalize();
      const theta = Math.PI * t;
      r.copy(from)
        .multiplyScalar(Math.cos(theta))
        .addScaledVector(p, Math.sin(theta));
    } else {
      const theta = Math.acos(d) * t;
      p.copy(to)
        .sub(s.copy(from).multiplyScalar(d))
        .normalize();
      r.copy(from)
        .multiplyScalar(Math.cos(theta))
        .addScaledVector(p, Math.sin(theta));
    }

    return r.normalize();
  };
}
