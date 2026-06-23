import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import type { CtrlHandle } from "../Ecctrl";
import { resolve } from "./resolveAnimationState";
import { useAnim } from "./useEcctrlAnimationStore";
import type { Anim, AnimCtx, AnimFn } from "./types";

type Mut = { -readonly [K in keyof AnimCtx]: AnimCtx[K] };

export interface AnimCtrlProps {
  ctrl: RefObject<CtrlHandle | null>;
  enabled?: boolean;
  fn?: AnimFn;
  onChange?: (s: Anim, ctx: AnimCtx) => void;
}

export function AnimCtrl({ ctrl, enabled = true, fn = resolve, onChange }: AnimCtrlProps) {
  const init = useRef(false);
  const prevG = useRef(false);
  const cur = useRef<Anim>("IDLE");
  const ctx = useRef<Mut>({
    handle: null as unknown as CtrlHandle,
    onGround: false,
    wasOnGround: false,
    falling: false,
    moving: false,
    sprint: false,
    jump: false,
  });

  useFrame(() => {
    if (!enabled) return;
    const h = ctrl.current;
    if (!h) return;
    const c = ctx.current;
    const g = h.isOnGround;
    c.handle = h;
    c.onGround = g;
    c.wasOnGround = init.current ? prevG.current : g;
    c.falling = h.isFalling;
    c.moving = h.isMoving;
    c.sprint = h.runActive;
    c.jump = h.jumpActive;
    const next = fn(c);
    if (cur.current !== next) {
      useAnim.getState().set(next);
      onChange?.(next, { ...c });
      cur.current = next;
    }
    prevG.current = g;
    init.current = true;
  });

  return null;
}
