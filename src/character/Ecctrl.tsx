import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import {
  RigidBody, CapsuleCollider, useRapier,
  type RapierRigidBody, type RigidBodyProps, type RapierCollider,
} from "@react-three/rapier";
import React, { useRef, useMemo, type ReactNode, forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import { QueryFilterFlags, type Collider, type ColliderShapeCastHit, type RayColliderIntersection } from "@dimforge/rapier3d-compat";
import { clamp } from "three/src/math/MathUtils.js";
import { useGrav } from "../gravity/useCustomGravity";
import { bake, evalLUT, type Def, type LUT } from "../curves/CurveLUT";
import { slerpVec3 } from "../shared/Math";
import type { UserData, FwdRef } from "../shared/types";
import type { CharCmd, RoCharCmd } from "./types";
import * as C from "../shared/constants/Color";

const DEF_CURVE: Def = {
  pts: [
    { x: 0, y: 0, ro: 0 },
    { x: 0.5, y: 0, ri: 0, ro: 0 },
    { x: 1, y: 1, ri: 0 },
  ],
};

const Ctrl: FwdRef<CtrlProps, CtrlHandle> = /* @__PURE__ */ forwardRef<CtrlHandle, CtrlProps>(({
  children, debug = false, enable = true,
  capHalf = 0.3, capR = 0.3,
  lockFwd = false, useCustomFwd = false, useCharUp = false,
  enableCustomG = false, gravLerp = 6,
  maxWalk = 2, maxRun = 5, accDt = 0.2, decDt = 0.2, rejectVel = 1,
  impOff = 0.5, jumpVel = 5, jumpDur = 0.1, slopeJump = 0,
  airDrag = 0.1, slideGrip = 0.5, fallGrav = 3, fallMaxVel = 20,
  toggleRun = true,
  groundMode = "shapeCast", slopeMax = Math.PI / 2.5,
  floatH = 0.2, rayOff = -capHalf, rayForgive = 0.28,
  rayLen = capR + 1, rayR = capR / 2, springK = 80, dampC = 6,
  autoBal = true, balK = 0.5, balD = 0.03, balY = 0.08, balYD = 0.006,
  followPlat = true, massCurveDef = DEF_CURVE,
  applyMass = true, applyJump = true, jumpFactor = 1,
  applyMove = true, moveFactor = 1,
  ...props
}, ref) => {
  const { rapier, world } = useRapier();
  const { camera } = useThree();

  const cmd = useRef<CharCmd>({ fwd: false, bwd: false, left: false, right: false, stick: { x: 0, y: 0 }, run: false, jump: false });
  const jumpT = useRef(0);
  const jumping = useRef(false);
  const jumpOk = useRef(true);
  const sprint = useRef(false);
  const sprintToggle = useRef(false);

  const zero = useMemo(() => new THREE.Vector3(), []);
  const xA = useMemo(() => new THREE.Vector3(1, 0, 0), []);
  const yA = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const zA = useMemo(() => new THREE.Vector3(0, 0, 1), []);
  const body = useRef<RapierRigidBody>(null);
  const bUp = useRef(new THREE.Vector3(0, 1, 0));
  const bRight = useRef(new THREE.Vector3(1, 0, 0));
  const bFwd = useRef(new THREE.Vector3(0, 0, 1));
  const coll = useRef<RapierCollider>(null);

  const setCmd = useCallback((i: CharCmd) => {
    if (i.fwd !== undefined) cmd.current.fwd = i.fwd;
    if (i.bwd !== undefined) cmd.current.bwd = i.bwd;
    if (i.left !== undefined) cmd.current.left = i.left;
    if (i.right !== undefined) cmd.current.right = i.right;
    if (i.stick) { cmd.current.stick!.x = i.stick.x; cmd.current.stick!.y = i.stick.y; }
    if (i.run !== undefined) cmd.current.run = i.run;
    if (i.jump !== undefined) cmd.current.jump = i.jump;
  }, []);

  const locked = useRef(lockFwd);
  const setLock = useCallback((v: boolean) => (locked.current = v), []);
  const fwdCustom = useRef(new THREE.Vector3());
  const setFwd = useCallback((v: THREE.Vector3) => fwdCustom.current.copy(v), []);

  const { fn: gravFn, apply: applyGrav } = useGrav();
  const noG = useRef(false);
  const up = useRef(new THREE.Vector3());
  const refUp = useMemo(() => useCharUp ? bUp.current : up.current, [useCharUp]);
  const gRef = useRef(new THREE.Vector3());
  const gMag = useRef(0);
  const gDir = useRef(new THREE.Vector3());
  const gTgt = useRef(new THREE.Vector3());
  const slerp = useRef(slerpVec3());

  const rVel = useRef(new THREE.Vector3());
  const rVelH = useRef(new THREE.Vector3());
  const rVelV = useRef(new THREE.Vector3());
  const p = useRef(new THREE.Vector3());
  const lv = useRef(new THREE.Vector3());
  const lvH = useRef(new THREE.Vector3());
  const lvV = useRef(new THREE.Vector3());
  const av = useRef(new THREE.Vector3());
  const avH = useRef(new THREE.Vector3());
  const avV = useRef(new THREE.Vector3());
  const q = useRef(new THREE.Quaternion());
  const balAx = useRef(new THREE.Vector3());
  const tAx = useRef(new THREE.Vector3());
  const tYA = useRef(new THREE.Vector3());
  const tYQ = useRef(new THREE.Quaternion());

  const fwdV = useRef(new THREE.Vector3());
  const camR = useRef(new THREE.Vector3());
  const rVec = useRef(new THREE.Vector3());
  const inp = useRef(new THREE.Vector3());
  const last = useRef(new THREE.Vector3());
  const bImp = useRef(new THREE.Vector3());
  const mImp = useRef(new THREE.Vector3());
  const mPt = useRef(new THREE.Vector3());
  const mToG = useRef(new THREE.Vector3());
  const mDir = useRef(new THREE.Vector3());
  const mCross = useRef(new THREE.Vector3());
  const wVel = useRef(new THREE.Vector3());
  const rVel_ = useRef(new THREE.Vector3());
  const onGnd = useRef(false);
  const jDir = useRef(new THREE.Vector3());
  const jVec = useRef(new THREE.Vector3());
  const jToG = useRef(new THREE.Vector3());
  const fall = useRef(false);
  const initG = useRef(props.gravityScale ?? 1);
  const dFric = useRef(new THREE.Vector3());

  const sDist = useRef(new THREE.Vector3());
  const dVel = useRef(new THREE.Vector3());
  const fForce = useRef(new THREE.Vector3());
  const fImp = useRef(new THREE.Vector3());
  const rOrg = useRef(new THREE.Vector3());
  const gHitOrg = useRef(new THREE.Vector3());
  const rDir = useRef(new THREE.Vector3());
  const rShape = useMemo(() => new rapier.Ball(rayR), [rayR]);
  const sHit = useRef<ColliderShapeCastHit>(null);
  const rHit = useRef<RayColliderIntersection>(null);
  const rCast = useMemo(() => new rapier.Ray(rOrg.current, rDir.current), []);
  const cHit = useRef<RayColliderIntersection>(null);
  const cShapeHit = useRef<ColliderShapeCastHit>(null);
  const gDist = useRef(0);
  const fDist = useRef(0);
  const hBody = useRef<RapierRigidBody>(null);

  useEffect(() => {
    if (groundMode === "rayCast") sHit.current = null;
    else rHit.current = null;
  }, [groundMode]);

  const sFront = useRef(0);
  const aSlope = useRef(0);
  const sNorm = useRef(new THREE.Vector3());

  const mRatio = useRef(1);
  const onMov = useRef(false);
  const sFric = useRef(0);
  const stFric = useRef(0);
  const stPt = useRef(new THREE.Vector3());
  const cMass = useRef(new THREE.Vector3());
  const mObjPos = useRef(new THREE.Vector3());
  const mObjVel = useRef(new THREE.Vector3());
  const mObjVelH = useRef(new THREE.Vector3());
  const mObjVelV = useRef(new THREE.Vector3());
  const mObjLV = useRef(new THREE.Vector3());
  const mObjAV = useRef(new THREE.Vector3());
  const mObjAVM = useRef(0);
  const mObjAA = useRef(new THREE.Vector3());
  const dChar = useRef(new THREE.Vector3());
  const mObjATL = useRef(new THREE.Vector3());
  const mCurve = useMemo(() => bake(massCurveDef.pts, massCurveDef.samples ?? 50), [massCurveDef]);

  const fwdIRef = useRef<THREE.Group>(null);
  const fwdMat = useRef(new THREE.Matrix4());
  const movIRef = useRef<THREE.Group>(null);
  const movMat = useRef(new THREE.Matrix4());
  const raySRef = useRef<THREE.Mesh>(null);
  const rayERef = useRef<THREE.Mesh>(null);
  const rayTRef = useRef<THREE.Mesh>(null);
  const rayStRef = useRef<THREE.Mesh>(null);
  const stPRef = useRef<THREE.Mesh>(null);
  const xPRef = useRef<THREE.Mesh>(null);
  const yPRef = useRef<THREE.Mesh>(null);
  const zPRef = useRef<THREE.Mesh>(null);
  const vARef = useRef<THREE.ArrowHelper>(null);
  const vDir = useRef(new THREE.Vector3());

  const dbg = useMemo(() => {
    if (!debug) return null;
    return {
      rFwd: new THREE.RingGeometry(capR * 2, capR * 2.1, 32),
      pFwd: new THREE.PlaneGeometry(capR / 2, capR / 2),
      mFwd: new THREE.MeshBasicMaterial({ color: C.AZURE, side: THREE.DoubleSide }),
      circ: groundMode === "rayCast" ? new THREE.CircleGeometry(rayR / 2, 12) : new THREE.CircleGeometry(rayR, 12),
      mRay: new THREE.MeshBasicMaterial({ color: C.PURPLE, side: THREE.DoubleSide, transparent: true, opacity: 0.5 }),
      oct: new THREE.OctahedronGeometry(rayR / 2, 3),
      mSt: new THREE.MeshBasicMaterial({ color: C.MED_PURPLE, transparent: true, opacity: 0.5 }),
      octM: new THREE.OctahedronGeometry(capR / 3, 0),
      rMov: new THREE.RingGeometry(capR * 1.5, capR * 2, 32),
      mMov: new THREE.MeshBasicMaterial({ color: C.BLUE, side: THREE.DoubleSide, transparent: true, opacity: 0.5 }),
      mX: new THREE.MeshBasicMaterial({ color: C.GREEN }),
      mY: new THREE.MeshBasicMaterial({ color: C.BLUE }),
      mZ: new THREE.MeshBasicMaterial({ color: C.RED }),
    };
  }, [debug, capR, rayR, groundMode]);

  useEffect(() => () => {
    if (!dbg) return;
    for (const k in dbg) { const v = dbg[k as keyof typeof dbg]; if ("dispose" in v && typeof v.dispose === "function") v.dispose(); }
  }, [dbg]);

  const syncB = useCallback((b: RapierRigidBody) => {
    p.current.copy(b.translation());
    q.current.copy(b.rotation());
    bUp.current.set(0, 1, 0).applyQuaternion(q.current);
    bRight.current.set(1, 0, 0).applyQuaternion(q.current);
    bFwd.current.set(0, 0, 1).applyQuaternion(q.current);
    lv.current.copy(b.linvel());
    lvH.current.copy(lv.current).projectOnPlane(refUp);
    lvV.current.copy(lv.current).projectOnVector(refUp);
    av.current.copy(b.angvel());
    avH.current.copy(av.current).projectOnPlane(bUp.current);
    avV.current.copy(av.current).projectOnVector(bUp.current);
  }, [refUp]);

  const updFwd = useCallback(() => {
    if (!useCustomFwd) {
      camera.getWorldDirection(fwdV.current);
      camR.current.crossVectors(fwdV.current, camera.up).normalize();
      fwdV.current.crossVectors(refUp, camR.current);
      rVec.current.crossVectors(fwdV.current, refUp).normalize();
    } else {
      fwdV.current.projectOnPlane(refUp).normalize();
      rVec.current.crossVectors(fwdV.current, refUp).normalize();
    }
  }, [useCustomFwd, refUp]);

  const applyCmd = useCallback((d: CharCmd) => {
    inp.current.set(0, 0, 0);
    if (d.stick && (d.stick.x !== 0 || d.stick.y !== 0)) {
      inp.current.addScaledVector(fwdV.current, d.stick.y).addScaledVector(rVec.current, d.stick.x);
    } else {
      if (d.fwd) inp.current.add(fwdV.current);
      if (d.bwd) inp.current.sub(fwdV.current);
      if (d.left) inp.current.sub(rVec.current);
      if (d.right) inp.current.add(rVec.current);
    }
    inp.current.normalize();
  }, []);

  const move = useCallback((b: RapierRigidBody, sprint: boolean, fps: number) => {
    mCross.current.crossVectors(inp.current, refUp);
    mDir.current.copy(inp.current).applyAxisAngle(mCross.current, sFront.current);
    wVel.current.copy(rVelH.current).projectOnVector(inp.current);
    rVel_.current.copy(rVelH.current).sub(wVel.current).multiplyScalar(onGnd.current ? rejectVel : 0);
    const mult = b.mass() * clamp(accDt, 0, 1) * (onGnd.current ? sFric.current : airDrag) * (aSlope.current > slopeMax ? airDrag : 1);
    bImp.current.copy(mDir.current).multiplyScalar(sprint ? maxRun : maxWalk).sub(rVelH.current);
    mImp.current.copy(bImp.current).sub(rVel_.current).multiplyScalar(mult);
    mPt.current.copy(p.current).addScaledVector(bUp.current, impOff);
    b.applyImpulseAtPoint(mImp.current.multiplyScalar(fps), mPt.current, true);
    if (applyMove && hBody.current && onGnd.current && hBody.current.bodyType() === 0) {
      mToG.current.copy(bImp.current).multiplyScalar(mult * mRatio.current * moveFactor).negate();
      hBody.current.applyImpulseAtPoint(mToG.current.multiplyScalar(fps), stPt.current, true);
    } else mToG.current.set(0, 0, 0);
  }, [refUp, rejectVel, maxRun, maxWalk, accDt, airDrag, slopeMax, impOff, applyMove, moveFactor]);

  const updGrav = useCallback((b: RapierRigidBody) => {
    if (enableCustomG) {
      gRef.current.copy(gravFn(p.current));
      if (!onGnd.current) applyGrav(b, world.timestep);
    } else gRef.current.copy(world.gravity);
    gMag.current = gRef.current.length();
    gTgt.current.copy(gRef.current).normalize();
    if (gTgt.current.lengthSq() === 0) gTgt.current.copy(bUp.current).negate();
    gDir.current.copy(slerpRef.current(gDir.current, gTgt.current, 1 - Math.exp(-gravLerp * world.timestep), bRight.current));
    up.current.copy(gDir.current).negate();
  }, [enableCustomG, gravLerp, gravFn, applyGrav]);

  const balance = useCallback((b: RapierRigidBody, fps: number) => {
    balAx.current.crossVectors(bUp.current, up.current);
    const t = balAx.current.multiplyScalar(balK).sub(avH.current.multiplyScalar(balD));
    b.applyTorqueImpulse(t.multiplyScalar(fps), false);
  }, [balK, balD]);

  const turn = useCallback((b: RapierRigidBody, dir: THREE.Vector3, fps: number) => {
    tAx.current.crossVectors(bFwd.current, dir);
    let d = clamp(bFwd.current.dot(dir), -1, 1);
    if (Math.abs(d) < 1e-10) d = 0;
    const a = Math.atan2(tAx.current.dot(bUp.current), d);
    const t = tYA.current.copy(bUp.current).multiplyScalar(a * balY).sub(avV.current.multiplyScalar(balYD));
    b.applyTorqueImpulse(t.multiplyScalar(fps), false);
  }, [balY, balYD]);

  const rFilter = useCallback((coll: Collider) => {
    const ud = coll.parent?.()?.userData as UserData | undefined;
    return !(ud?.ecctrl?.excludeRay || ud?.ecctrl?.excludeCharacterRay);
  }, []);

  const findWalk = useCallback((b: RapierRigidBody, maxD: number) => {
    cHit.current = null;
    rCast.origin = rOrg.current; rCast.dir = rDir.current;
    world.intersectionsWithRay(rCast, maxD, false, (hit) => {
      const a = sNorm.current.copy(hit.normal).angleTo(refUp);
      if (a < slopeMax && (!cHit.current || hit.timeOfImpact < cHit.current.timeOfImpact)) cHit.current = hit;
      return true;
    }, QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, b, rFilter);
    const sel = cHit.current as RayColliderIntersection | null;
    if (!sel) return false;
    rHit.current = sel;
    hBody.current = sel.collider.parent();
    sNorm.current.copy(sel.normal);
    aSlope.current = sNorm.current.angleTo(refUp);
    gDist.current = sel.timeOfImpact;
    fDist.current = rayR * 2 + floatH;
    gHitOrg.current.copy(rOrg.current);
    stFric.current = sel.collider.friction() ?? 0;
    return true;
  }, [rCast, refUp, slopeMax, rFilter, rayR, floatH]);

  const float = useCallback((b: RapierRigidBody) => {
    rOrg.current.copy(p.current).addScaledVector(bUp.current, rayOff);
    rDir.current.copy(refUp).negate();
    rHit.current = null; sHit.current = null; hBody.current = null;
    if (groundMode === "rayCast") {
      rCast.origin = rOrg.current; rCast.dir = rDir.current;
      cHit.current = world.castRayAndGetNormal(rCast, rayLen, false, QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, b, rFilter);
      if (cHit.current) {
        sNorm.current.copy(cHit.current.normal);
        aSlope.current = sNorm.current.angleTo(refUp);
        if (aSlope.current < slopeMax) {
          rHit.current = cHit.current; hBody.current = cHit.current.collider.parent();
          gHitOrg.current.copy(rOrg.current); gDist.current = cHit.current.timeOfImpact;
          fDist.current = rayR * 2 + floatH; stFric.current = cHit.current.collider.friction() ?? 0;
        } else findWalk(b, rayLen);
      }
    } else {
      cShapeHit.current = world.castShape(rOrg.current, b.rotation(), rDir.current, rShape, 0, rayLen, false, QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, b, rFilter);
      if (cShapeHit.current) {
        sNorm.current.copy(cShapeHit.current.normal1);
        aSlope.current = sNorm.current.angleTo(refUp);
        if (aSlope.current < slopeMax) {
          sHit.current = cShapeHit.current; gHitOrg.current.copy(rOrg.current);
          hBody.current = cShapeHit.current.collider.parent();
          gDist.current = cShapeHit.current.time_of_impact;
          fDist.current = rayR + floatH; stFric.current = cShapeHit.current.collider.friction() ?? 0;
        } else findWalk(b, rayLen + rayR);
      }
    }
    if (hBody.current) {
      onGnd.current = gDist.current < fDist.current + rayForgive;
      if (onGnd.current) {
        if (rHit.current) stPt.current.copy(gHitOrg.current).addScaledVector(rDir.current, gDist.current);
        else if (sHit.current) stPt.current.copy(sHit.current.witness1);
      } else stFric.current = 0;
    } else {
      hBody.current = null; onGnd.current = false; aSlope.current = 0; sFront.current = 0; stFric.current = 0;
    }
  }, [rayOff, refUp, groundMode, rCast, rShape, rayLen, rayR, floatH, rayForgive, slopeMax, rFilter, findWalk]);

  const applyFloat = useCallback((b: RapierRigidBody) => {
    const has = rHit.current || sHit.current;
    if (!has || !onGnd.current) { fImp.current.set(0, 0, 0); return; }
    sDist.current.copy(refUp).multiplyScalar(fDist.current - gDist.current);
    dVel.current.copy(rVel.current).projectOnVector(refUp);
    fForce.current.subVectors(sDist.current.multiplyScalar(springK), dVel.current.multiplyScalar(dampC));
    fImp.current.copy(fForce.current).multiplyScalar(world.timestep);
    if (jumping.current && fImp.current.dot(refUp) < 0) fImp.current.set(0, 0, 0);
    if (!b.isSleeping()) b.applyImpulse(fImp.current, false);
  }, [refUp, springK, dampC]);

  const applyMassF = useCallback((b: RapierRigidBody) => {
    if (!hBody.current || hBody.current.bodyType() !== 0 || !onGnd.current) return;
    const i = Math.max(-fImp.current.dot(up.current), 0);
    const w = b.mass() * gMag.current * world.timestep;
    cMass.current.copy(gDir.current).multiplyScalar(Math.max(i, w) * mRatio.current);
    if (applyMass) hBody.current.applyImpulseAtPoint(cMass.current, stPt.current, true);
  }, [applyMass]);

  const applyFric = useCallback((b: RapierRigidBody, fps: number) => {
    if (!hBody.current || !onGnd.current) return;
    sFric.current = clamp((stFric.current + slideGrip) * 0.5, 0, 1);
    dFric.current.copy(rVelH.current).negate().multiplyScalar(b.mass() * sFric.current * clamp(decDt, 0, 1));
    b.applyImpulse(dFric.current.multiplyScalar(fps), false);
  }, [slideGrip]);

  const detSlope = useCallback(() => {
    const has = rHit.current || sHit.current;
    if (has) {
      aSlope.current = sNorm.current.angleTo(refUp);
      sFront.current = onGnd.current ? -Math.asin(sNorm.current.dot(inp.current)) : 0;
    } else { aSlope.current = 0; sFront.current = 0; }
  }, [refUp]);

  const detFall = useCallback(() => { fall.current = lvV.current.dot(up.current) < 0 && !onGnd.current; }, []);
  const detZero = useCallback(() => { noG.current = gMag.current === 0; }, []);

  const detMov = useCallback((b: RapierRigidBody) => {
    if (followPlat && hBody.current && onGnd.current && (hBody.current.bodyType() === 0 || hBody.current.bodyType() === 2)) {
      onMov.current = true;
      if (hBody.current.bodyType() === 0) mRatio.current = evalLUT(clamp(hBody.current.mass() / Math.max(b.mass(), 1e-6), 0, 1), mCurve);
      else mRatio.current = 1;
      mObjPos.current.copy(hBody.current.worldCom());
      dChar.current.copy(p.current).sub(mObjPos.current);
      mObjLV.current.copy(hBody.current.linvel());
      mObjAV.current.copy(hBody.current.angvel());
      mObjATL.current.crossVectors(mObjAV.current, dChar.current);
      mObjVel.current.copy(mObjLV.current).addScaledVector(mObjATL.current, mRatio.current);
      mObjVelH.current.copy(mObjVel.current).projectOnPlane(refUp);
      mObjVelV.current.copy(mObjVel.current).projectOnVector(refUp);
      mObjAVM.current = mObjAV.current.length();
      mObjAA.current.copy(mObjAV.current).normalize();
      tYQ.current.setFromAxisAngle(mObjAA.current, mObjAVM.current * world.timestep);
    } else {
      onMov.current = false; mObjVel.current.set(0, 0, 0); mObjVelH.current.set(0, 0, 0); mObjVelV.current.set(0, 0, 0);
      tYQ.current.identity(); mRatio.current = 1;
    }
  }, [followPlat, refUp, mCurve]);

  const calcRel = useCallback(() => {
    rVel.current.copy(lv.current); rVelH.current.copy(lvH.current); rVelV.current.copy(lvV.current);
    if (onMov.current && followPlat) {
      rVel.current.sub(mObjVel.current); rVelH.current.sub(mObjVelH.current); rVelV.current.sub(mObjVelV.current);
    }
  }, [followPlat]);

  const doJump = useCallback((b: RapierRigidBody) => {
    jDir.current.copy(refUp).addScaledVector(sNorm.current, slopeJump).normalize();
    jVec.current.copy(rVelH.current).add(mObjVel.current).addScaledVector(jDir.current, jumpVel);
    b.setLinvel(jVec.current, true);
    if (applyJump && hBody.current && hBody.current.bodyType() === 0) {
      jToG.current.copy(jDir.current).multiplyScalar(-b.mass() * jumpVel * mRatio.current * jumpFactor);
      hBody.current.applyImpulseAtPoint(jToG.current, stPt.current, true);
    }
  }, [refUp, slopeJump, jumpVel, applyJump, jumpFactor]);

  const dynG = useCallback((b: RapierRigidBody) => {
    if (fall.current) {
      if (lvV.current.lengthSq() > fallMaxVel * fallMaxVel) { if (b.gravityScale() !== 0) b.setGravityScale(0, false); }
      else { if (b.gravityScale() !== fallGrav) b.setGravityScale(fallGrav, false); }
    } else {
      if (onGnd.current) { if (b.gravityScale() !== 0) b.setGravityScale(0, false); }
      else { if (b.gravityScale() !== initG.current) b.setGravityScale(initG.current, false); }
    }
  }, [fallMaxVel, fallGrav]);

  const getJump = useCallback((pressed: boolean) => {
    if (jumping.current) {
      jumpT.current += world.timestep;
      if (jumpT.current >= jumpDur) jumping.current = false;
    } else {
      if (pressed && jumpOk.current) { jumping.current = true; jumpT.current = 0; jumpOk.current = false; }
      if (!pressed) jumpOk.current = true;
    }
    return jumping.current;
  }, [jumpDur]);

  const getRun = useCallback((pressed: boolean) => {
    if (toggleRun) { if (pressed && !sprintToggle.current) sprint.current = !sprint.current; sprintToggle.current = pressed; }
    else sprint.current = pressed;
    return sprint.current;
  }, [toggleRun]);

  const updDbg = useCallback(() => {
    if (fwdIRef.current) {
      fwdIRef.current.position.copy(rOrg.current);
      fwdMat.current.lookAt(zero, fwdV.current, refUp);
      fwdIRef.current.quaternion.setFromRotationMatrix(fwdMat.current);
    }
    if (raySRef.current && rayERef.current && rayTRef.current && rayStRef.current && stPRef.current) {
      const sd = groundMode === "rayCast" ? rayR * 2 + floatH : rayR + fDist.current;
      raySRef.current.position.copy(rOrg.current); raySRef.current.quaternion.setFromUnitVectors(zA, refUp);
      rayERef.current.position.copy(rOrg.current).addScaledVector(refUp, -rayLen); rayERef.current.quaternion.setFromUnitVectors(zA, refUp);
      rayTRef.current.position.copy(rOrg.current).addScaledVector(refUp, -sd - rayForgive); rayTRef.current.quaternion.setFromUnitVectors(zA, refUp);
      rayStRef.current.position.copy(rOrg.current).addScaledVector(refUp, -sd); rayStRef.current.quaternion.setFromUnitVectors(zA, refUp);
      stPRef.current.position.copy(stPt.current);
    }
    if (movIRef.current) {
      movIRef.current.position.copy(rOrg.current);
      movMat.current.lookAt(zero, mDir.current, refUp);
      movIRef.current.quaternion.setFromRotationMatrix(movMat.current);
    }
    if (vARef.current) {
      vARef.current.position.copy(p.current);
      vARef.current.setDirection(vDir.current.copy(rVel.current).normalize());
      vARef.current.setLength(rVel.current.length() / (sprint.current ? maxRun : maxWalk));
    }
  }, [zero, zA, refUp, groundMode, rayLen, rayR, floatH, rayForgive, maxRun, maxWalk]);

  const slerpRef = useRef(slerp.current);
  useEffect(() => { slerpRef.current = slerp.current; }, []);

  useImperativeHandle(ref, () => ({
    get body() { return body.current!; },
    get collider() { return coll.current!; },
    get upAxis() { return up.current; },
    get gravityDir() { return gDir.current; },
    get gravityMag() { return gMag.current; },
    get currPos() { return p.current; },
    get currQuat() { return q.current; },
    get currLinVel() { return lv.current; },
    get currAngVel() { return av.current; },
    get input() { return cmd.current; },
    get inputDir() { return inp.current; },
    get movingDirection() { return mDir.current; },
    get relativeVel() { return rVel.current; },
    get relativeVelOnPlane() { return rVelH.current; },
    get relativeVelOnUp() { return rVelV.current; },
    get moveImpulse() { return mImp.current; },
    get floatingImpulse() { return fImp.current; },
    get dragFrictionImpulse() { return dFric.current; },
    get bodyXAxis() { return bRight.current; },
    get bodyYAxis() { return bUp.current; },
    get bodyZAxis() { return bFwd.current; },
    get standCollider() { return hBody.current; },
    get standPoint() { return stPt.current; },
    get standNormal() { return sNorm.current; },
    get isOnGround() { return onGnd.current; },
    get isFalling() { return fall.current; },
    get isOnPlatform() { return onMov.current; },
    get slopeAngle() { return sFront.current; },
    get actualSlopeAngle() { return aSlope.current; },
    get standFriction() { return stFric.current; },
    get slideFriction() { return sFric.current; },
    get isMoving() { return inp.current.lengthSq() > 1e-6; },
    get moveSpeed() { return rVelH.current.length(); },
    get verticalSpeed() { return rVelV.current.dot(refUp); },
    get runActive() { return sprint.current; },
    get jumpActive() { return jumping.current; },
    get lockForward() { return locked.current; },
    get turnOnYQuat() { return tYQ.current; },
    setMovement: setCmd,
    setLockForward: setLock,
    setForwardDir: setFwd,
  }), [setCmd, setLock, setFwd, refUp]);

  useFrame(() => {
    if (!enable || !body.current) return;
    const b = body.current;
    let sleep = b.isSleeping();
    const fps = 60 * world.timestep;

    const f = cmd.current.fwd, bw = cmd.current.bwd, l = cmd.current.left, r = cmd.current.right;
    const run = getRun(cmd.current.run || false);
    const jump = getJump(cmd.current.jump || false);
    const st = cmd.current.stick;
    const hasIn = f || bw || l || r || jump || Math.abs(st?.x ?? 0) > 1e-4 || Math.abs(st?.y ?? 0) > 1e-4;

    if (sleep && (onMov.current || hasIn)) { b.wakeUp(); sleep = false; }
    if (sleep) return;

    syncB(b);
    updGrav(b);
    updFwd();
    applyCmd({ fwd: f, bwd: bw, right: r, left: l, stick: st });
    const hasM = inp.current.lengthSq() > 0;

    if (autoBal && !noG.current) balance(b, fps);
    float(b);
    detMov(b);
    calcRel();
    applyFloat(b);
    applyMassF(b);
    detSlope();
    detZero();
    detFall();
    if (!hasM) applyFric(b, fps);
    dynG(b);
    if (jump && onGnd.current) doJump(b);

    if (locked.current) {
      if (!noG.current) turn(b, fwdV.current, fps);
      if (hasM) move(b, run, fps);
      last.current.copy(fwdV.current);
    } else {
      if (hasM) {
        if (!noG.current) turn(b, inp.current, fps);
        move(b, run, fps);
        last.current.copy(inp.current);
      } else {
        if (last.current.lengthSq() === 0) last.current.copy(bFwd.current);
        if (!noG.current) turn(b, onMov.current && followPlat ? last.current.applyQuaternion(tYQ.current) : last.current, fps);
        mDir.current.copy(last.current);
      }
    }
    if (debug) updDbg();
  });

  return <>
    <RigidBody colliders={false} ref={body} position={props.position || [0, 1, 0]} friction={props.friction ?? -0.5} {...props}>
      <CapsuleCollider name="character-capsule-collider" args={[capHalf, capR]} ref={coll} />
      {children}
      {debug && dbg && <>
        <group>
          <mesh scale={[0.5, 0.5, 2]} position={[0, rayOff, capR * 2]} geometry={dbg.octM} material={dbg.mMov} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, rayOff, 0]} geometry={dbg.rMov} material={dbg.mMov} />
        </group>
        <group>
          <mesh ref={xPRef} position={[1, 0, 0]} geometry={dbg.oct} material={dbg.mX} />
          <mesh ref={yPRef} position={[0, 1, 0]} geometry={dbg.oct} material={dbg.mY} />
          <mesh ref={zPRef} position={[0, 0, 1]} geometry={dbg.oct} material={dbg.mZ} />
        </group>
        <mesh position={[0, impOff, 0]}><octahedronGeometry args={[capR / 5, 0]} /></mesh>
      </>}
    </RigidBody>
    {debug && dbg && <group>
      <group ref={fwdIRef}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} geometry={dbg.rFwd} material={dbg.mFwd} />
        <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]} position={[0, 0, -capR * 2]} geometry={dbg.pFwd} material={dbg.mFwd} />
      </group>
      <group>
        <mesh ref={raySRef} geometry={dbg.circ} material={dbg.mRay} />
        <mesh ref={rayTRef} geometry={dbg.circ} material={dbg.mSt} />
        <mesh ref={rayStRef} geometry={dbg.circ} material={dbg.mSt} />
        <mesh ref={rayERef} geometry={dbg.circ} material={dbg.mRay} />
        <mesh ref={stPRef} geometry={dbg.oct} material={dbg.mRay} />
      </group>
      <group ref={movIRef}>
        <mesh scale={[0.5, 0.5, 2]} position={[0, 0, -capR * 2]} geometry={dbg.octM} material={dbg.mMov} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} geometry={dbg.rMov} material={dbg.mMov} />
      </group>
      <arrowHelper ref={vARef} args={[undefined, undefined, undefined, C.RED]} />
    </group>}
  </>;
});

export default React.memo(Ctrl);

export interface CtrlHandle {
  body: RapierRigidBody; collider: RapierCollider;
  readonly upAxis: THREE.Vector3; readonly gravityDir: THREE.Vector3; readonly gravityMag: number;
  readonly currPos: THREE.Vector3; readonly currQuat: THREE.Quaternion;
  readonly currLinVel: THREE.Vector3; readonly currAngVel: THREE.Vector3;
  readonly input: RoCharCmd; readonly inputDir: THREE.Vector3; readonly movingDirection: THREE.Vector3;
  readonly relativeVel: THREE.Vector3; readonly relativeVelOnPlane: THREE.Vector3; readonly relativeVelOnUp: THREE.Vector3;
  readonly moveImpulse: THREE.Vector3; readonly floatingImpulse: THREE.Vector3; readonly dragFrictionImpulse: THREE.Vector3;
  readonly bodyXAxis: THREE.Vector3; readonly bodyYAxis: THREE.Vector3; readonly bodyZAxis: THREE.Vector3;
  readonly standCollider: RapierRigidBody | null; readonly standPoint: THREE.Vector3; readonly standNormal: THREE.Vector3;
  readonly isOnGround: boolean; readonly isFalling: boolean; readonly isOnPlatform: boolean;
  readonly slopeAngle: number; readonly actualSlopeAngle: number;
  readonly standFriction: number; readonly slideFriction: number;
  readonly isMoving: boolean; readonly moveSpeed: number; readonly verticalSpeed: number;
  readonly runActive: boolean; readonly jumpActive: boolean; readonly lockForward: boolean;
  readonly turnOnYQuat: THREE.Quaternion;
  setMovement: (s: CharCmd) => void; setLockForward: (v: boolean) => void; setForwardDir: (v: THREE.Vector3) => void;
}

export interface CtrlProps extends RigidBodyProps {
  children?: ReactNode; debug?: boolean; enable?: boolean;
  capHalf?: number; capR?: number;
  lockFwd?: boolean; useCustomFwd?: boolean; useCharUp?: boolean;
  enableCustomG?: boolean; gravLerp?: number;
  maxWalk?: number; maxRun?: number; accDt?: number; decDt?: number; rejectVel?: number;
  impOff?: number; jumpVel?: number; jumpDur?: number; slopeJump?: number;
  airDrag?: number; slideGrip?: number; fallGrav?: number; fallMaxVel?: number; toggleRun?: boolean;
  groundMode?: "shapeCast" | "rayCast"; slopeMax?: number;
  floatH?: number; rayOff?: number; rayForgive?: number; rayLen?: number; rayR?: number; springK?: number; dampC?: number;
  autoBal?: boolean; balK?: number; balD?: number; balY?: number; balYD?: number;
  followPlat?: boolean; massCurveDef?: Def;
  applyMass?: boolean; applyJump?: boolean; jumpFactor?: number; applyMove?: boolean; moveFactor?: number;
}
