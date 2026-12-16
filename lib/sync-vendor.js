import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcBase = path.join(rootDir, 'node_modules', 'three');
const dstBase = path.join(rootDir, 'site', 'vendor', 'three');

const FILES = [
  'build/three.module.js',
  'build/three.core.js',
  'examples/jsm/controls/OrbitControls.js',
  'examples/jsm/environments/RoomEnvironment.js',
];

export function syncThreeVendor() {
  for (const rel of FILES) {
    const src = path.join(srcBase, rel);
    const dst = path.join(dstBase, rel);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing Three.js source file: ${src}`);
    }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
  return FILES.map((rel) => path.join(dstBase, rel));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const copied = syncThreeVendor();
  console.log(`Synced ${copied.length} Three.js vendor files into site/vendor/three/`);
}
