import { defineConfig } from "vite";
import * as path from "node:path";
import react from "@vitejs/plugin-react";
import ssl from "@vitejs/plugin-basic-ssl";

const isCodeSandbox =
  "SANDBOX_URL" in process.env || "CODESANDBOX_HOST" in process.env;

const dev = defineConfig({
  plugins: [react(), ssl()],
  root: "example/",
  publicDir: "../public/",
  base: "./",
  server: { host: true, open: !isCodeSandbox },
});

const build = defineConfig({
  plugins: [],
  publicDir: false,
  build: {
    minify: false,
    sourcemap: true,
    target: "es2018",
    lib: {
      formats: ["cjs", "es"],
      entry: {
        index: "src/index.ts",
        vehicle: "src/vehicle.ts",
        input: "src/input.ts",
        animation: "src/animation.ts",
        gravity: "src/gravity.ts",
        camera: "src/camera.ts",
        time: "src/time.ts",
        curves: "src/curves.ts",
        leva: "src/leva.ts",
        utils: "src/utils.ts",
        all: "src/all.ts",
      },
      fileName: (format, entryName) =>
        `${entryName}.${format === "es" ? "js" : "cjs"}`,
    },
    rollupOptions: {
      external: (id) => !id.startsWith(".") && !path.isAbsolute(id),
      output: { sourcemapExcludeSources: true },
    },
  },
});

export default defineConfig(({ command }) =>
  command === "build" ? build : dev
);
