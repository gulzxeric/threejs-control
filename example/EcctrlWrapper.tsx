import * as THREE from "three";
import { useKeyboardControls } from "@react-three/drei";
import { Ctrl, type CtrlHandle } from "../src";
import { CamControls, type CamHandle } from "../src/camera";
import { useBtn, useJoy } from "../src/input";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState, type RefObject } from "react";
import { CapsuleCharacterModel } from "./CapsuleCharacterModel";

type EcctrlWrapperProps = {
  paused?: boolean;
  timeScale?: number | RefObject<number>;
};

export default function EcctrlWrapper({ paused = false, timeScale = 1 }: EcctrlWrapperProps) {
  const ctrlRef = useRef<CtrlHandle | null>(null);
  const initPos = useRef(new THREE.Vector3(0, 3, 0));
  const [respawnPos] = useState(initPos.current);

  const cameraUp = useRef<THREE.Vector3>(new THREE.Vector3());
  const cameraTarget = useRef<THREE.Vector3>(new THREE.Vector3());
  const cameraControlsRef = useRef<CamHandle>(null);
  const cameraCollisionMeshes = useRef<THREE.Mesh[]>([]);

  const [, getKeys] = useKeyboardControls();

  const stickState = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const unsub = useJoy.subscribe(
      (state) => state.sticks.default,
      (s) => { if (s) stickState.current = { x: s.x, y: s.y }; },
    );
    return unsub;
  }, []);

  const btnState = useRef({ b1: false, b2: false });
  useEffect(() => {
    const unsub = useBtn.subscribe(({ btns }) => {
      btnState.current.b1 = btns.b1 ?? false;
      btnState.current.b2 = btns.b2 ?? false;
    });
    return unsub;
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      const body = ctrlRef.current?.body;
      if (!body) return;
      if (document.visibilityState === "hidden") body.sleep();
      else setTimeout(() => body.wakeUp(), 1000);
    };
    window.addEventListener("visibilitychange", handleVisibility);
    return () => window.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  useFrame((state) => {
    const keys = getKeys();
    const ctrl = ctrlRef.current;

    if (ctrl && ctrl.body) {
      if (ctrl.currPos.lengthSq() > 0) {
        cameraTarget.current.copy(ctrl.currPos).addScaledVector(ctrl.bodyYAxis, 0.5);
        cameraUp.current.copy(ctrl.upAxis);
      }

      ctrl.setMovement({
        fwd: keys.W || keys.Up,
        bwd: keys.S || keys.Down,
        left: keys.A || keys.Left,
        right: keys.D || keys.Right,
        stick: stickState.current,
        run: keys.Shift || btnState.current.b1,
        jump: keys.Space || btnState.current.b2,
      });
    }

    if (cameraControlsRef.current) {
      cameraControlsRef.current.moveTo(cameraTarget.current.x, cameraTarget.current.y, cameraTarget.current.z, true);
      state.camera.up.lerp(cameraUp.current, 0.1);
      cameraControlsRef.current.setUp(state.camera.up);
    }
  });

  return (
    <>
      <CamControls
        ref={cameraControlsRef}
        makeDefault
        minPolarAngle={0.1}
        maxPolarAngle={Math.PI - 0.1}
        smoothTime={0.1}
        colliderMeshes={cameraCollisionMeshes.current}
      />

      <Ctrl
        ref={ctrlRef}
        debug={true}
        enable={!paused}
        enableCustomG={false}
        position={respawnPos}
        maxWalk={2}
        maxRun={5.5}
        jumpVel={6}
        autoBal={true}
        followPlat={true}
      >
        <CapsuleCharacterModel />
      </Ctrl>
    </>
  );
}
