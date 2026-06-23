import React, { useRef, useCallback, useEffect } from "react";
import { useBtn } from "./stores/useButtonStore";

const WRAP: React.CSSProperties = {
  userSelect: "none", MozUserSelect: "none", WebkitUserSelect: "none",
  msUserSelect: "none", touchAction: "none", overscrollBehavior: "none",
  position: "fixed", zIndex: 10, height: 60, width: 60,
  background: "rgba(0,0,0,0.1)", borderRadius: "50%",
};

const CAP: React.CSSProperties = {
  width: 45, height: 45, background: "rgba(255,255,255,0.8)",
  borderRadius: "50%", position: "absolute", top: "50%", left: "50%",
  transform: "translate(-50%,-50%)",
  transition: "transform 0.2s cubic-bezier(0.25,1.5,0.5,1)",
  willChange: "transform", display: "flex", justifyContent: "center",
  alignItems: "center", fontSize: 12, fontWeight: "bold",
  fontFamily: "Arial,sans-serif", color: "LightGray",
  userSelect: "none", pointerEvents: "none",
};

const Button = (props: ButtonProps) => {
  const cap = useRef<HTMLDivElement>(null);
  const { press, clear } = useBtn();

  const down = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      press(props.id, true);
      if (cap.current) {
        cap.current.style.transform = "translate(-50%,-50%) scale(1.3)";
        cap.current.style.opacity = "0.5";
      }
    },
    [press, props.id]
  );

  const up = useCallback(() => {
    press(props.id, false);
    if (cap.current) {
      cap.current.style.transform = "translate(-50%,-50%) scale(1)";
      cap.current.style.opacity = "1";
    }
  }, [press, props.id]);

  useEffect(() => () => clear(), [clear]);

  return (
    <div
      id="ecctrl-virtual-button"
      style={{ ...WRAP, ...props.wrapStyle }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={down}
      onPointerUp={up}
      onPointerLeave={up}
    >
      <div id="virtual-button-cap" style={{ ...CAP, ...props.capStyle }} ref={cap}>
        {props.label}
      </div>
    </div>
  );
};

export default React.memo(Button);

export interface ButtonProps extends React.HTMLAttributes<HTMLDivElement> {
  id: string;
  label?: string;
  wrapStyle?: React.CSSProperties;
  capStyle?: React.CSSProperties;
}
