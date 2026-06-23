import type { AnimFn } from "./types";

export const resolve: AnimFn = ({
  onGround,
  wasOnGround,
  falling,
  moving,
  sprint,
  jump,
}) => {
  if (jump && wasOnGround) return "JUMP_START";
  if (onGround) {
    if (!wasOnGround) return "JUMP_LAND";
    if (!moving) return "IDLE";
    return sprint ? "RUN" : "WALK";
  }
  return falling ? "JUMP_FALL" : "JUMP_IDLE";
};
