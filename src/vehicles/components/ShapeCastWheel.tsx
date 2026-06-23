import { useFrame } from "@react-three/fiber";
import { useRapier, type RapierRigidBody } from "@react-three/rapier";
import { QueryFilterFlags, type ColliderShapeCastHit } from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import { useRef, type RefObject } from "react";
import { clamp } from "three/src/math/MathUtils.js";
import type { UserData } from "../../shared/types";

export interface WheelProps {
  chassis: RefObject<RapierRigidBody | null>;
  pos: THREE.Vector3;
  radius?: number;
  suspensionMax?: number;
  suspensionK?: number;
  suspensionD?: number;
  steer?: boolean;
  drive?: boolean;
  friction?: number;
  input?: RefObject<{ fwd: number; steer: number; brake: boolean; handbrake: boolean }>;
}

const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _org = new THREE.Vector3();
const _down = new THREE.Vector3();
const _imp = new THREE.Vector3();
const _frc = new THREE.Vector3();
const _lv = new THREE.Vector3();
const _vh = new THREE.Vector3();
const _fwdDir = new THREE.Vector3();

export function Wheel({
  chassis, pos,
  radius = 0.3,
  suspensionMax = 0.4,
  suspensionK = 30,
  suspensionD = 4,
  steer = false,
  drive = false,
  friction = 0.8,
  input,
}: WheelProps) {
  const { rapier, world } = useRapier();
  const ball = useRef(new rapier.Ball(radius));
  const hit = useRef<ColliderShapeCastHit | null>(null);

  useFrame(() => {
    const b = chassis.current;
    if (!b || b.isSleeping()) return;
    const dt = world.timestep;

    _p.copy(b.translation());
    _q.copy(b.rotation());
    _org.copy(pos).applyQuaternion(_q).add(_p);
    _down.set(0, -1, 0).applyQuaternion(_q).normalize();

    hit.current = world.castShape(
      _org, _q,
      _down, ball.current, 0,
      suspensionMax + radius, false,
      QueryFilterFlags.EXCLUDE_SENSORS,
      undefined, undefined, b,
      (c) => {
        const ud = c.parent()?.userData as UserData | undefined;
        return !(ud?.ecctrl?.excludeVehicleRay || ud?.ecctrl?.excludeRay);
      },
    ) as ColliderShapeCastHit | null;

    if (hit.current) {
      const d = hit.current.time_of_impact;
      const compress = clamp(1 - d / (suspensionMax + radius), 0, 1);
      const lv = b.linvel();
      _lv.set(lv.x, lv.y, lv.z);
      const vDown = _lv.dot(_down);
      const f = compress * suspensionK - vDown * suspensionD;
      _imp.copy(_down).multiplyScalar(f * dt);
      b.applyImpulse(_imp, true);

      const inp = input?.current;
      if (inp && drive && Math.abs(inp.fwd) > 0.01) {
        _fwdDir.set(0, 0, 1).applyQuaternion(_q);
        _frc.copy(_fwdDir).multiplyScalar(inp.fwd * friction * dt);
        b.applyImpulse(_frc, true);
      }

      if (inp && inp.brake) {
        _vh.copy(_lv).addScaledVector(_down, -_lv.dot(_down));
        _imp.copy(_vh).negate().multiplyScalar(friction * dt * 2);
        b.applyImpulse(_imp, true);
      }
    }
  });

  return null;
}
