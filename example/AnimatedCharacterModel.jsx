import * as THREE from "three";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useAnimations } from "@react-three/drei";
import { useAnim } from "../src";

const MAP = {
  IDLE: "Idle_Loop",
  WALK: "Walk_Loop",
  RUN: "Jog_Fwd_Loop",
  JUMP_START: "Jump_Start",
  JUMP_IDLE: "Jump_Loop",
  JUMP_FALL: "Jump_Loop",
  JUMP_LAND: "Jump_Land",
};

const ONE_SHOT = new Set(["Jump_Start", "Jump_Land"]);

export default function AnimatedCharacterModel({ paused, timeScale = 1 }) {
  const cur = useAnim((s) => s.cur);
  const prev = useRef("IDLE");
  const block = useRef(false);
  const tPrev = useRef(-1);
  const tCur = useRef(1);

  const { nodes, materials, animations } = useGLTF("/AnimationLibrary.glb");
  const { ref, actions, mixer } = useAnimations(animations);

  useEffect(() => {
    materials.M_Joints.side = THREE.FrontSide;
    materials.M_Joints.color = new THREE.Color(0x00ffff);
    materials.M_Main.side = THREE.FrontSide;
    materials.M_Main.color = new THREE.Color(0xdedede);
  }, [materials]);

  const fadeTo = (name, dur) => {
    const from = actions[prev.current];
    const to = actions[name];
    if (!to) return;
    if (ONE_SHOT.has(name)) {
      block.current = true;
      to.timeScale = 1.6;
      to.reset().setLoop(THREE.LoopOnce, 1).play();
      to.clampWhenFinished = true;
      if (from) to.crossFadeFrom(from, dur);
    } else {
      block.current = false;
      to.timeScale = 1;
      to.reset().play();
      if (from) to.crossFadeFrom(from, dur);
    }
    prev.current = name;
  };

  useEffect(() => {
    const name = MAP[cur];
    if (!name || name === prev.current) return;
    const dur = ONE_SHOT.has(name) ? 0.1 : 0.2;
    fadeTo(name, dur * Math.max(tCur.current, 0.05));
  }, [cur]);

  useEffect(() => {
    const onFinish = (e) => {
      if (ONE_SHOT.has(e.action._clip.name)) block.current = false;
    };
    mixer.addEventListener("finished", onFinish);
    return () => mixer.removeEventListener("finished", onFinish);
  }, []);

  useFrame(() => {
    const s = typeof timeScale === "number" ? timeScale : (timeScale.current ?? 1);
    const next = paused ? 0 : s;
    tCur.current = next;
    if (tPrev.current !== next) {
      mixer.timeScale = next;
      tPrev.current = next;
    }
  });

  return (
    <group ref={ref} dispose={null} position={[0, -0.95, 0]}>
      <group name="Mannequin">
        <skinnedMesh
          name="Mannequin_1"
          geometry={nodes.Mannequin_1.geometry}
          material={materials.M_Main}
          skeleton={nodes.Mannequin_1.skeleton}
          castShadow receiveShadow
        />
        <skinnedMesh
          name="Mannequin_2"
          geometry={nodes.Mannequin_2.geometry}
          material={materials.M_Joints}
          skeleton={nodes.Mannequin_2.skeleton}
          castShadow receiveShadow
        />
      </group>
      <primitive object={nodes.root} />
    </group>
  );
}

useGLTF.preload("/AnimationLibrary.glb");
