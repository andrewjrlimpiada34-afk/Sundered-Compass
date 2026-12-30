import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(WEB_DIR, '..');
const BUILDS_DIR = path.join(REPO_ROOT, 'builds');
const PUBLIC_DIR = path.join(WEB_DIR, 'public');
const DOWNLOADS_DIR = path.join(PUBLIC_DIR, 'downloads');

const withDemo = process.argv.includes('--with-demo');

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return 0;
  fs.mkdirSync(dest, { recursive: true });
  let count = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === '.gitkeep') continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      count += copyDirRecursive(s, d);
    } else {
      fs.copyFileSync(s, d);
      count++;
    }
  }
  return count;
}

fs.mkdirSync(path.join(DOWNLOADS_DIR, 'pc'), { recursive: true });
fs.mkdirSync(path.join(DOWNLOADS_DIR, 'android'), { recursive: true });

let staged = 0;
staged += copyDirRecursive(path.join(BUILDS_DIR, 'pc'), path.join(DOWNLOADS_DIR, 'pc'));
staged += copyDirRecursive(path.join(BUILDS_DIR, 'android'), path.join(DOWNLOADS_DIR, 'android'));

for (const meta of ['release-manifest.json', 'SHA256SUMS.txt']) {
  const srcMeta = path.join(BUILDS_DIR, meta);
  if (fs.existsSync(srcMeta)) {
    fs.copyFileSync(srcMeta, path.join(PUBLIC_DIR, meta));
  }
}

if (withDemo) {
  const gameDist = path.join(REPO_ROOT, 'dist');
  const demoDest = path.join(PUBLIC_DIR, 'demo');
  if (fs.existsSync(gameDist)) {
    // Purge stale hashed Vite/WASM demo bundles before copying fresh v2.1.0 dist/
    fs.rmSync(demoDest, { recursive: true, force: true });
    const n = copyDirRecursive(gameDist, demoDest);
    console.log(`Staged clean browser demo (${n} files) into website/public/demo/`);
  }
}

console.log(`Staged ${staged} release binary artifact(s) from builds/ into website/public/downloads/`);
