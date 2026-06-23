import * as THREE from "three";
import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { RapierRigidBody } from "@react-three/rapier";

export interface GravField {
  fn: (pos: THREE.Vector3) => THREE.Vector3;
  set: (f: (pos: THREE.Vector3) => THREE.Vector3) => void;
  apply: (body: RapierRigidBody, dt: number) => void;
}

const _p = new THREE.Vector3();
const _g = new THREE.Vector3();
const _i = new THREE.Vector3();

export const useGrav = /* @__PURE__ */ create(
  /* @__PURE__ */ subscribeWithSelector<GravField>((set, get) => ({
    fn: () => new THREE.Vector3(0, -9.81, 0),
    set: (f) => set({ fn: f }),
    apply: (body, dt) => {
      if (body.isSleeping()) return;
      _p.copy(body.translation());
      _g.copy(get().fn(_p));
      _i.copy(_g).multiplyScalar(body.mass() * body.gravityScale() * dt);
      body.applyImpulse(_i, false);
    },
  }))
);
