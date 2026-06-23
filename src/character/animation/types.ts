import type { CtrlHandle } from "../Ecctrl";

export type Anim =
  | "IDLE" | "WALK" | "RUN"
  | "JUMP_START" | "JUMP_IDLE" | "JUMP_FALL" | "JUMP_LAND";

export interface AnimCtx {
  readonly handle: CtrlHandle;
  readonly onGround: boolean;
  readonly wasOnGround: boolean;
  readonly falling: boolean;
  readonly moving: boolean;
  readonly sprint: boolean;
  readonly jump: boolean;
}

export type AnimFn = (ctx: AnimCtx) => Anim;
