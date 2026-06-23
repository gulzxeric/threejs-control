import React, { useCallback, useRef, useEffect } from "react";
import { clamp } from "three/src/math/MathUtils.js";
import type { Def, Point } from "../../curves/CurveLUT";

interface DragPt {
  i: number;
  ox: number;
  oy: number;
}

const CANVAS = 200;
const PAD = 20;
const R = 5;

function toCanvas(x: number, y: number, lo: number, hi: number) {
  return {
    cx: PAD + (x - lo) / (hi - lo) * (CANVAS - PAD * 2),
    cy: CANVAS - PAD - y * (CANVAS - PAD * 2),
  };
}

function toValue(cx: number, cy: number, lo: number, hi: number) {
  return {
    x: clamp((cx - PAD) / (CANVAS - PAD * 2), 0, 1) * (hi - lo) + lo,
    y: clamp(1 - (cy - PAD) / (CANVAS - PAD * 2), 0, 1),
  };
}

function draw(ctx: CanvasRenderingContext2D, pts: Point[], lo: number, hi: number, color: string) {
  ctx.clearRect(0, 0, CANVAS, CANVAS);
  ctx.strokeStyle = "#333";
  ctx.lineWidth = 1;
  ctx.strokeRect(PAD, PAD, CANVAS - PAD * 2, CANVAS - PAD * 2);

  if (pts.length < 2) return;
  const sorted = [...pts].sort((a, b) => a.x - b.x);
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let i = 0; i < CANVAS; i++) {
    const u = i / (CANVAS - 1);
    const x = lo + u * (hi - lo);
    const y = interp(sorted, x);
    const { cx, cy } = toCanvas(x, y, lo, hi);
    if (i === 0) ctx.moveTo(cx, cy);
    else ctx.lineTo(cx, cy);
  }
  ctx.stroke();

  for (const p of pts) {
    const { cx, cy } = toCanvas(p.x, p.y, lo, hi);
    ctx.beginPath();
    ctx.fillStyle = p.ri !== undefined || p.ro !== undefined ? "#ff0" : "#fff";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function interp(pts: Point[], x: number): number {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (x >= a.x && x <= b.x) {
      const t = (x - a.x) / (b.x - a.x);
      return a.y + (b.y - a.y) * t;
    }
  }
  return x < pts[0].x ? pts[0].y : pts[pts.length - 1].y;
}

export interface CurveEditorProps {
  label?: string;
  value: Def;
  onChange: (v: Def) => void;
}

function CurveEditor({ label = "Curve", value, onChange }: CurveEditorProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drag = useRef<DragPt | null>(null);
  const color = "#6495ED";
  const lo = 0;
  const hi = 1;

  const pts = value.pts;

  const redraw = useCallback(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    draw(ctx, pts, lo, hi, color);
  }, [pts, lo, hi, color]);

  useEffect(() => { redraw(); }, [redraw]);

  const hit = useCallback((cx: number, cy: number): number => {
    for (let i = pts.length - 1; i >= 0; i--) {
      const { cx: px, cy: py } = toCanvas(pts[i].x, pts[i].y, lo, hi);
      if (Math.abs(cx - px) < R * 2 && Math.abs(cy - py) < R * 2) return i;
    }
    return -1;
  }, [pts, lo, hi]);

  const handleDown = useCallback((e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const cx = e.clientX - r.left;
    const cy = e.clientY - r.top;
    const i = hit(cx, cy);
    if (i >= 0) {
      drag.current = { i, ox: cx - toCanvas(pts[i].x, pts[i].y, lo, hi).cx, oy: cy - toCanvas(pts[i].x, pts[i].y, lo, hi).cy };
    } else if (pts.length < 10) {
      const v = toValue(cx, cy, lo, hi);
      const next = [...pts, { x: v.x, y: v.y }].sort((a, b) => a.x - b.x);
      onChange({ ...value, pts: next });
    }
  }, [pts, hit, lo, hi, value, onChange]);

  const handleMove = useCallback((e: React.PointerEvent) => {
    if (!drag.current) return;
    const r = ref.current!.getBoundingClientRect();
    const cx = e.clientX - r.left;
    const cy = e.clientY - r.top;
    const v = toValue(cx - drag.current.ox, cy - drag.current.oy, lo, hi);
    const next = [...pts];
    next[drag.current.i] = { ...next[drag.current.i], x: clamp(v.x, 0, 1), y: clamp(v.y, 0, 1) };
    onChange({ ...value, pts: next });
  }, [pts, lo, hi, value, onChange]);

  const handleUp = useCallback(() => { drag.current = null; }, []);

  return (
    <div style={{ fontFamily: "monospace", fontSize: 12, color: "#888" }}>
      <div style={{ marginBottom: 4 }}>{label}</div>
      <canvas
        ref={ref}
        width={CANVAS}
        height={CANVAS}
        style={{ borderRadius: 4, cursor: "crosshair", background: "#1e1e1e" }}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerLeave={handleUp}
      />
    </div>
  );
}

export const CurveEditorPlugin = /* @__PURE__ */ React.memo(CurveEditor);
