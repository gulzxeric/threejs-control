import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";

export interface BtnStore {
  btns: Record<string, boolean>;
  press: (id: string, v: boolean) => void;
  clear: () => void;
}

export const useBtn = /* @__PURE__ */ create(
  /* @__PURE__ */ subscribeWithSelector<BtnStore>((set) => ({
    btns: {},
    press: (id, v) =>
      set((s) => ({ btns: { ...s.btns, [id]: v } })),
    clear: () => set({ btns: {} }),
  }))
);
