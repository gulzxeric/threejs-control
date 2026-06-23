import * as THREE from "three";
import { useMemo } from "react";

const gridTex = /* @__PURE__ */ (() => {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#888";
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = "#555";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    const p = (i / 8) * 64;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 64); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(64, p); ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  return t;
})();

export function CapsuleCharacterModel() {
  const geo = useMemo(() => {
    const s = new THREE.CylinderGeometry(0.3, 0.3, 0.6, 16, 1, true);
    const t = new THREE.SphereGeometry(0.3, 16, 8);
    return s;
  }, []);

  return (
    <group position={[0, -0.45, 0]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial map={gridTex} side={THREE.FrontSide} />
      </mesh>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial map={gridTex} side={THREE.FrontSide} />
      </mesh>
      <mesh position={[0, -0.45, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.3, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial map={gridTex} side={THREE.FrontSide} />
      </mesh>
    </group>
  );
}
