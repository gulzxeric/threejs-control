import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";

export interface JoyData {
  active: boolean;
  x: number;
  y: number;
}

export interface JoyStore {
  sticks: Record<string, JoyData>;
  move: (x: number, y: number, id?: string) => void;
  reset: (id?: string) => void;
}

const DEF = "default";
const IDLE: JoyData = { active: false, x: 0, y: 0 };

export const useJoy = /* @__PURE__ */ create(
  /* @__PURE__ */ subscribeWithSelector<JoyStore>((set) => ({
    sticks: { [DEF]: { ...IDLE } },
    move: (x, y, id) =>
      set((s) => ({
        sticks: {
          ...s.sticks,
          [id ?? DEF]: { active: !(x === 0 && y === 0), x, y },
        },
      })),
    reset: (id) =>
      set((s) => ({
        sticks: { ...s.sticks, [id ?? DEF]: { ...IDLE } },
      })),
  }))
);
