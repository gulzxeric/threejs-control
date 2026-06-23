import { useFrame } from "@react-three/fiber";
import type { RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import type { RefObject } from "react";

export interface PropellerProps {
  chassis: RefObject<RapierRigidBody | null>;
  dir: THREE.Vector3;
  maxThrust?: number;
  boost?: boolean;
}

const _f = new THREE.Vector3();

export function Propeller({ chassis, dir, maxThrust = 50, boost = false }: PropellerProps) {
  const d = dir.clone().normalize();

  useFrame((_, dt) => {
    const b = chassis.current;
    if (!b || b.isSleeping()) return;
    const mult = boost ? 2 : 1;
    _f.copy(d).multiplyScalar(maxThrust * mult * dt);
    b.applyImpulse(_f, true);
  });

  return null;
}
