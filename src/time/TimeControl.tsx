import { useFrame } from "@react-three/fiber";
import { useRapier } from "@react-three/rapier";
import type { RefObject } from "react";
import { clamp } from "three/src/math/MathUtils.js";

type V = number | RefObject<number>;

export interface TimeProps {
  paused?: boolean;
  scale?: V;
  maxDt?: V;
}

function rd(v: V): number {
  return typeof v === "number" ? v : v.current;
}

export function TimeCtrl({ paused = false, scale = 1, maxDt = 1 / 30 }: TimeProps) {
  const { step } = useRapier();
  useFrame((_, d) => {
    if (paused) return;
    const cap = Math.max(0, rd(maxDt));
    const dt = clamp(d, 0, cap);
    const s = rd(scale);
    if (s <= 0 || dt <= 0) return;
    step(dt * s);
  });
  return null;
}
