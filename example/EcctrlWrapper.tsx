import * as THREE from "three";
import { useKeyboardControls } from "@react-three/drei";
import { Ecctrl, EcctrlAnimationStateController, type EcctrlHandle } from "../src";
import { EcctrlCameraControls, type EcctrlCameraControlsHandle } from "../src/camera";
import { useButtonStore, useJoystickStore } from "../src/input";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState, type RefObject } from "react";
import AnimatedCharacterModel from "./AnimatedCharacterModel";

type EcctrlWrapperProps = {
  paused?: boolean;
  timeScale?: number | RefObject<number>;
};

export default function EcctrlWrapper({ paused = false, timeScale = 1 }: EcctrlWrapperProps) {
  const ecctrlRef = useRef<EcctrlHandle | null>(null);
  const ecctrlInitPosition = useRef(new THREE.Vector3(0, 3, 0));
  const [respawnPos] = useState(ecctrlInitPosition.current);

  /**
   * Camera controller preset
   */
  const cameraUp = useRef<THREE.Vector3>(new THREE.Vector3());
  const cameraTarget = useRef<THREE.Vector3>(new THREE.Vector3());
  const cameraControlsRef = useRef<EcctrlCameraControlsHandle>(null);
  const cameraCollisionMeshes = useRef<THREE.Mesh[]>([]);

  /**
   * Keyboard controls
   */
  const [, getKeys] = useKeyboardControls();

  /**
   * Joystick subscriptions
   */
  const joystickLState = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const unsubscribe = useJoystickStore.subscribe(
      (state) => state.joysticks.left,
      (joystick) => {
        if (!joystick) return;
        joystickLState.current.x = joystick.x;
        joystickLState.current.y = joystick.y;
      }
    );
    return unsubscribe;
  }, []);

  /**
   * Button subscriptions
   */
  const buttonState = useRef({ b1: false, b2: false });
  useEffect(() => {
    const unsubscribe = useButtonStore.subscribe(({ buttons }) => {
      buttonState.current.b1 = buttons.b1;
      buttonState.current.b2 = buttons.b2;
    });
    return unsubscribe;
  }, []);

  /**
   * Sleep on tab hidden
   */
  useEffect(() => {
    const handleVisibility = () => {
      const body = ecctrlRef.current?.body;
      if (!body) return;
      if (document.visibilityState === "hidden") body.sleep();
      else setTimeout(() => body.wakeUp(), 1000);
    };
    window.addEventListener("visibilitychange", handleVisibility);
    return () => window.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  useFrame((state) => {
    const keys = getKeys();

    if (ecctrlRef.current && ecctrlRef.current.body) {
      if (ecctrlRef.current.currPos.lengthSq() > 0) {
        cameraTarget.current.copy(ecctrlRef.current.currPos).addScaledVector(ecctrlRef.current.bodyYAxis, 0.5);
        cameraUp.current.copy(ecctrlRef.current.upAxis);
      }

      ecctrlRef.current.setMovement({
        forward: keys.W || keys.Up,
        backward: keys.S || keys.Down,
        leftward: keys.A || keys.Left,
        rightward: keys.D || keys.Right,
        joystick: joystickLState.current,
        run: keys.Shift || buttonState.current.b1,
        jump: keys.Space || buttonState.current.b2,
      });
    }

    // Camera follow
    if (cameraControlsRef.current) {
      cameraControlsRef.current.moveTo(cameraTarget.current.x, cameraTarget.current.y, cameraTarget.current.z, true);
      state.camera.up.lerp(cameraUp.current, 0.1);
      cameraControlsRef.current.setUp(state.camera.up);
    }
  });

  return (
    <>
      <EcctrlCameraControls
        ref={cameraControlsRef}
        makeDefault
        minPolarAngle={0.1}
        maxPolarAngle={Math.PI - 0.1}
        smoothTime={0.1}
        colliderMeshes={cameraCollisionMeshes.current}
      />

      <Ecctrl
        ref={ecctrlRef}
        debug={true}
        enable={!paused}
        enableCustomGravity={false}
        position={respawnPos}
        maxWalkVel={2}
        maxRunVel={5.5}
        jumpVel={6}
        autoBalance={true}
        followPlatform={true}
      >
        <EcctrlAnimationStateController ecctrl={ecctrlRef} enabled={!paused} />
        <AnimatedCharacterModel paused={paused} timeScale={timeScale} />
      </Ecctrl>
    </>
  );
}
