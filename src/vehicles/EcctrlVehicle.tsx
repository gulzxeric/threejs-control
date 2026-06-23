import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import {
  RigidBody, useRapier,
  type RapierRigidBody, type RigidBodyProps,
} from "@react-three/rapier";
import React, { useRef, useMemo, type ReactNode, forwardRef, useImperativeHandle, useCallback } from "react";
import { clamp } from "three/src/math/MathUtils.js";
import { useGrav } from "../gravity/useCustomGravity";
import { Wheel, type WheelProps } from "./components/ShapeCastWheel";
import { Propeller, type PropellerProps } from "./components/ThrustPropeller";
import { slerpVec3 } from "../shared/Math";
import type { FwdRef } from "../shared/types";
import type { VehCmd, WheelCfg, PropellerCfg } from "./types";

export interface VehCtrlHandle {
  readonly body: RapierRigidBody;
  readonly currPos: THREE.Vector3;
  readonly currQuat: THREE.Quaternion;
  readonly speed: number;
  readonly isOnGround: boolean;
  setCmd: (s: VehCmd) => void;
}

export interface VehCtrlProps extends RigidBodyProps {
  children?: ReactNode;
  debug?: boolean;
  enable?: boolean;
  wheels?: WheelCfg[];
  propellers?: PropellerCfg[];
  engineForce?: number;
  brakeForce?: number;
  steerAngle?: number;
  steerSpeed?: number;
  maxSpeed?: number;
  enableCustomG?: boolean;
  gravLerp?: number;
}

const VehCtrl: FwdRef<VehCtrlProps, VehCtrlHandle> = /* @__PURE__ */ forwardRef<VehCtrlHandle, VehCtrlProps>(({
  children, debug = false, enable = true,
  wheels = [], propellers = [],
  engineForce = 20, brakeForce = 10,
  steerAngle = 0.5, steerSpeed = 3, maxSpeed = 20,
  enableCustomG = false, gravLerp = 6,
  ...props
}, ref) => {
  const { world } = useRapier();
  const { camera } = useThree();

  const body = useRef<RapierRigidBody>(null);
  const cmd = useRef<VehCmd>({});
  const speed = useRef(0);
  const onGnd = useRef(false);
  const steer = useRef(0);
  const fwdInput = useRef({ fwd: 0, steer: 0, brake: false, handbrake: false });

  const p = useRef(new THREE.Vector3());
  const q = useRef(new THREE.Quaternion());
  const lv = useRef(new THREE.Vector3());
  const fwdDir = useRef(new THREE.Vector3());
  const rightDir = useRef(new THREE.Vector3());
  const upDir = useRef(new THREE.Vector3());

  const { fn: gravFn, apply: applyGrav } = useGrav();
  const gDir = useRef(new THREE.Vector3());
  const gTgt = useRef(new THREE.Vector3());
  const up = useRef(new THREE.Vector3(0, 1, 0));
  const slerp = useRef(slerpVec3());

  const camFwd = useRef(new THREE.Vector3());
  const camRight = useRef(new THREE.Vector3());

  const setCmd = useCallback((s: VehCmd) => {
    if (s.fwd !== undefined) cmd.current.fwd = s.fwd;
    if (s.bwd !== undefined) cmd.current.bwd = s.bwd;
    if (s.left !== undefined) cmd.current.left = s.left;
    if (s.right !== undefined) cmd.current.right = s.right;
    if (s.stick) cmd.current.stick = s.stick;
    if (s.brake !== undefined) cmd.current.brake = s.brake;
    if (s.handbrake !== undefined) cmd.current.handbrake = s.handbrake;
    if (s.boost !== undefined) cmd.current.boost = s.boost;
  }, []);

  const wheelRefs = useMemo(() => wheels.map(() => ({
    fwd: 0, steer: 0, brake: false, handbrake: false,
  })), [wheels.length]);

  useImperativeHandle(ref, () => ({
    get body() { return body.current!; },
    get currPos() { return p.current; },
    get currQuat() { return q.current; },
    get speed() { return speed.current; },
    get isOnGround() { return onGnd.current; },
    setCmd,
  }), [setCmd]);

  useFrame(() => {
    if (!enable || !body.current) return;
    const b = body.current;
    if (b.isSleeping()) return;

    p.current.copy(b.translation());
    q.current.copy(b.rotation());
    lv.current.copy(b.linvel());
    speed.current = lv.current.length();
    fwdDir.current.set(0, 0, 1).applyQuaternion(q.current);
    rightDir.current.set(1, 0, 0).applyQuaternion(q.current);
    upDir.current.set(0, 1, 0).applyQuaternion(q.current);

    if (enableCustomG) {
      const g = gravFn(p.current);
      gTgt.current.copy(g).normalize();
      if (gTgt.current.lengthSq() === 0) gTgt.current.copy(upDir.current).negate();
      gDir.current.copy(slerpRef.current(gDir.current, gTgt.current, 1 - Math.exp(-gravLerp * world.timestep), rightDir.current));
      up.current.copy(gDir.current).negate();
      applyGrav(b, world.timestep);
    } else {
      up.current.set(0, 1, 0);
    }

    camera.getWorldDirection(camFwd.current);
    camRight.current.crossVectors(camFwd.current, camera.up).normalize();
    camFwd.current.crossVectors(up.current, camRight.current);

    const c = cmd.current;
    const st = c.stick;
    let tSteer = 0;
    let tFwd = 0;
    if (st && (Math.abs(st.x) > 0.01 || Math.abs(st.y) > 0.01)) {
      tSteer = st.x;
      tFwd = st.y;
    } else {
      if (c.left) tSteer = -1;
      if (c.right) tSteer = 1;
      if (c.fwd) tFwd = 1;
      if (c.bwd) tFwd = -1;
    }

    const dt = world.timestep;
    const diff = tSteer - steer.current;
    steer.current += clamp(diff, -steerSpeed * dt, steerSpeed * dt);

    const wAng = steer.current * steerAngle;
    for (let i = 0; i < wheelRefs.length; i++) {
      const w = wheelRefs[i];
      const cfg = wheels[i];
      w.steer = cfg.steer ? wAng : 0;
      w.brake = c.brake ?? false;
      w.handbrake = c.handbrake ?? false;
      if (cfg.drive) {
        if (Math.abs(tFwd) > 0.01) {
          w.fwd = tFwd * engineForce;
          if (speed.current > maxSpeed) w.fwd = 0;
        } else {
          w.fwd = 0;
        }
      }
    }
    fwdInput.current = { fwd: tFwd * engineForce, steer: steer.current * steerAngle, brake: c.brake ?? false, handbrake: c.handbrake ?? false };
  });

  const slerpRef = useRef(slerp.current);
  useMemo(() => { slerpRef.current = slerp.current; }, []);

  return (
    <RigidBody colliders={false} ref={body} position={props.position || [0, 2, 0]} {...props}>
      {children}
      {wheels.map((cfg, i) => (
        <Wheel
          key={`wheel-${i}`}
          chassis={body}
          pos={new THREE.Vector3(cfg.pos[0], cfg.pos[1], cfg.pos[2])}
          radius={cfg.radius}
          steer={cfg.steer}
          drive={cfg.drive}
          friction={cfg.friction}
          input={{ current: wheelRefs[i] }}
        />
      ))}
      {propellers.map((cfg, i) => (
        <Propeller
          key={`prop-${i}`}
          chassis={body}
          dir={new THREE.Vector3(cfg.dir[0], cfg.dir[1], cfg.dir[2])}
          maxThrust={cfg.maxThrust}
          boost={cmd.current.boost}
        />
      ))}
    </RigidBody>
  );
});

export default React.memo(VehCtrl);
