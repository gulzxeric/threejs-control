import "./style.css";
import * as THREE from "three";
import ReactDOM from "react-dom/client";
import { Canvas } from "@react-three/fiber";
import Experience from "../example/Experience";
import { Suspense } from "react";

const root = ReactDOM.createRoot(document.querySelector("#root")!);

root.render(
  <>
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      camera={{
        fov: 75,
        near: 0.1,
        far: 1000,
        position: [0, 5, 10],
      }}
    >
      <color attach="background" args={["#d0e8ff"]} />
      <fog attach="fog" args={["#d0e8ff", 50, 200]} />
      <Suspense fallback={null}>
        <Experience />
      </Suspense>
    </Canvas>
  </>
);
