import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const assets = [
  "vision_wasm_internal.js",
  "vision_wasm_internal.wasm",
  "vision_wasm_module_internal.js",
  "vision_wasm_module_internal.wasm",
];
const destination = new URL("../public/mediapipe/", import.meta.url);

await mkdir(destination, { recursive: true });
await Promise.all(assets.map((name) => copyFile(
  fileURLToPath(import.meta.resolve(`@mediapipe/tasks-vision/${name}`)),
  new URL(name, destination),
)));
