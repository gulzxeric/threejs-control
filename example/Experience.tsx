import { KeyboardControls } from "@react-three/drei";
import { Physics, RigidBody } from "@react-three/rapier";
import Lights from "./Lights";
import { useEffect, useRef, useState } from "react";
import { TimeControl } from "../src/time";
import EcctrlWrapper from "./EcctrlWrapper";
import * as THREE from "three";

export default function Experience() {
  const EcctrlKeyboardMap = [
    { name: "W", keys: ["KeyW"] },
    { name: "S", keys: ["KeyS"] },
    { name: "A", keys: ["KeyA"] },
    { name: "D", keys: ["KeyD"] },
    { name: "Space", keys: ["Space"] },
    { name: "Shift", keys: ["Shift"] },
    { name: "Up", keys: ["ArrowUp"] },
    { name: "Down", keys: ["ArrowDown"] },
    { name: "Left", keys: ["ArrowLeft"] },
    { name: "Right", keys: ["ArrowRight"] },
  ];

  const timeScale = useRef(1);
  const [pausedPhysics, setPausedPhysics] = useState(true);

  useEffect(() => {
    const timeout = setTimeout(() => setPausedPhysics(false), 1000);
    return () => clearTimeout(timeout);
  }, []);

  return (
    <>
      <Lights />

      <Physics debug={false} timeStep="vary" gravity={[0, -9.81, 0]} paused>
        <TimeControl paused={pausedPhysics} timeScale={timeScale} />

        <KeyboardControls map={EcctrlKeyboardMap}>
          <EcctrlWrapper paused={pausedPhysics} timeScale={timeScale} />
        </KeyboardControls>

        {/* 地面 */}
        <RigidBody type="fixed" friction={1}>
          <mesh receiveShadow position={[0, -0.05, 0]}>
            <boxGeometry args={[200, 0.1, 200]} />
            <meshStandardMaterial color="#e0e0e0" />
          </mesh>
        </RigidBody>

        {/* 参考建筑：几组方块 */}
        <RigidBody type="fixed">
          {/* 前方高墙 */}
          <mesh castShadow receiveShadow position={[0, 3, -15]}>
            <boxGeometry args={[8, 6, 1]} />
            <meshStandardMaterial color="#b0c4de" />
          </mesh>
          {/* 右侧台阶 */}
          <mesh castShadow receiveShadow position={[12, 0.5, 0]}>
            <boxGeometry args={[4, 1, 4]} />
            <meshStandardMaterial color="#c8d8e8" />
          </mesh>
          <mesh castShadow receiveShadow position={[12, 1.5, 4]}>
            <boxGeometry args={[4, 2, 4]} />
            <meshStandardMaterial color="#b8c8d8" />
          </mesh>
          <mesh castShadow receiveShadow position={[12, 3, 8]}>
            <boxGeometry args={[4, 3, 4]} />
            <meshStandardMaterial color="#a8b8c8" />
          </mesh>
          {/* 左侧坡道 */}
          <mesh castShadow receiveShadow position={[-12, 1.5, 0]} rotation={[0, 0, Math.PI / 12]}>
            <boxGeometry args={[6, 0.3, 8]} />
            <meshStandardMaterial color="#d0d8e0" />
          </mesh>
          {/* 后方柱子群 */}
          {[-4, 0, 4].map((x, i) =>
            [-4, 0, 4].map((z, j) => (
              <mesh key={`${i}-${j}`} castShadow receiveShadow position={[x, 2 + i * 0.5, 15 + z]}>
                <cylinderGeometry args={[0.4, 0.4, 4 + i, 12]} />
                <meshStandardMaterial color={new THREE.Color().setHSL(0.6, 0.15, 0.6 + j * 0.05)} />
              </mesh>
            ))
          )}
          {/* 散布小方块（可交互参考物） */}
          {[
            [5, 0.5, 8],
            [-6, 0.5, -5],
            [8, 0.5, -8],
            [-3, 0.5, 10],
          ].map(([x, y, z], i) => (
            <mesh key={`cube-${i}`} castShadow receiveShadow position={[x, y, z]}>
              <boxGeometry args={[1, 1, 1]} />
              <meshStandardMaterial color={new THREE.Color().setHSL(0.05 + i * 0.12, 0.4, 0.65)} />
            </mesh>
          ))}
        </RigidBody>
      </Physics>
    </>
  );
}
