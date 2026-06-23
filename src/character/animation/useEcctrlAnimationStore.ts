import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { Anim } from "./types";

export interface AnimStore {
  cur: Anim;
  set: (s: Anim) => void;
}

export const useAnim = /* @__PURE__ */ create(
  /* @__PURE__ */ subscribeWithSelector<AnimStore>((set) => ({
    cur: "IDLE",
    set: (s) => set((p) => (p.cur === s ? p : { cur: s })),
  }))
);
