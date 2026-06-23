import React, { useState, useRef, useCallback, useEffect } from "react";
import { useJoy } from "./stores/useJoystickStore";

const WRAP: React.CSSProperties = {
  userSelect: "none", MozUserSelect: "none", WebkitUserSelect: "none",
  msUserSelect: "none", touchAction: "none", overscrollBehavior: "none",
  position: "fixed", zIndex: 10, height: 200, width: 200, borderRadius: "50%",
};

const BASE: React.CSSProperties = {
  width: 100, height: 100, background: "rgba(0,0,0,0.1)",
  border: "2px solid white", borderRadius: "50%",
  position: "absolute", top: "50%", left: "50%",
  transform: "translate(-50%,-50%)", touchAction: "none",
};

const KNOB: React.CSSProperties = {
  width: 70, height: 70, background: "rgba(255,255,255,0.8)",
  borderRadius: "50%", position: "absolute", top: "50%", left: "50%",
  transform: "translate(-50%,-50%)",
  transition: "transform 0.2s cubic-bezier(0.25,1.5,0.5,1)",
  willChange: "transform", pointerEvents: "none",
};

const Stick = (props: StickProps) => {
  const maxR = props.maxR ?? 50;
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const { move, reset } = useJoy();

  const handle = useCallback(
    (cx: number, cy: number) => {
      if (!knob.current || !base.current) return;
      const r = base.current.getBoundingClientRect();
      const ox = r.left + r.width / 2;
      const oy = r.top + r.height / 2;
      let dx = cx - ox;
      let dy = cy - oy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx *= maxR / dist;
        dy *= maxR / dist;
      }
      knob.current.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      move(dx / maxR, -dy / maxR, props.id);
    },
    [move, props.id, maxR]
  );

  const release = useCallback(() => {
    setActive(false);
    if (knob.current) knob.current.style.transform = "translate(-50%,-50%)";
    reset(props.id);
  }, [reset, props.id]);

  useEffect(() => () => reset(props.id), [reset, props.id]);

  return (
    <div
      id="ecctrl-joystick"
      style={{ ...WRAP, ...props.wrapStyle }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); handle(e.clientX, e.clientY); setActive(true); }}
      onPointerMove={(e) => active && handle(e.clientX, e.clientY)}
      onPointerUp={release}
      onPointerLeave={release}
    >
      <div id="joystick-base" style={{ ...BASE, ...props.baseStyle }} ref={base}>
        <div id="joystick-knob" style={{ ...KNOB, ...props.knobStyle }} ref={knob} />
      </div>
    </div>
  );
};

export default React.memo(Stick);

export interface StickProps extends React.HTMLAttributes<HTMLDivElement> {
  id?: string;
  maxR?: number;
  wrapStyle?: React.CSSProperties;
  baseStyle?: React.CSSProperties;
  knobStyle?: React.CSSProperties;
}
