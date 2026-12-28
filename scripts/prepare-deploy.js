// Makes a clean copy of the website in deploy/elite-estates, ready to upload.
// Only the files listed here are copied, so saved messages and the big 3D work files stay on this computer.
// Run it with "npm run prepare-deploy" each time before you upload.
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const target = path.join(root, "deploy", "elite-estates");
const parts = ["public", "scripts", "test", "server.js", "package.json", "package-lock.json", "render.yaml", ".gitignore", "README.md", "DEPLOY.md"];

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });
for (const part of parts) fs.cpSync(path.join(root, part), path.join(target, part), { recursive: true });

const files = fs.readdirSync(target, { recursive: true, withFileTypes: true }).filter((item) => item.isFile());
const sizes = files.map((file) => fs.statSync(path.join(file.parentPath, file.name)).size);
const total = sizes.reduce((sum, size) => sum + size, 0);
if (files.some((file) => /jsonl$|^\.env/.test(file.name))) throw new Error("A private file was copied. Do not upload this folder.");
console.log(`Ready: ${target}`);
console.log(`${files.length} files, ${(total / 1e6).toFixed(1)} MB. Largest file: ${(Math.max(...sizes) / 1e6).toFixed(1)} MB.`);
