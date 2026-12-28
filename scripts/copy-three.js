// Copies the parts of Three.js the 3D tour uses into public/vendor/three.
// Run it again with "npm run copy-three" after updating Three.js.
const fs = require("node:fs");
const path = require("node:path");
const from = path.join(__dirname, "../node_modules/three");
const to = path.join(__dirname, "../public/vendor/three");
const files = [
  "LICENSE",
  "build/three.core.js",
  "build/three.module.js",
  "examples/jsm/loaders/GLTFLoader.js",
  "examples/jsm/loaders/DRACOLoader.js",
  "examples/jsm/utils/BufferGeometryUtils.js",
  "examples/jsm/utils/SkeletonUtils.js",
  "examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js",
  "examples/jsm/libs/draco/gltf/draco_decoder.wasm",
];
for (const file of files) {
  const target = path.join(to, file.replace("examples/jsm/", "addons/"));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  let data = fs.readFileSync(path.join(from, file));
  // Browsers need a real address instead of the short name "three".
  if (/loaders|utils/.test(file)) data = data.toString().replace(/from 'three';/g, "from '/vendor/three/build/three.module.js';");
  fs.writeFileSync(target, data);
}
console.log("Copied", files.length, "Three.js files.");
