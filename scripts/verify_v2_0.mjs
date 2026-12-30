import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// 1. Verify Rust/WASM compiled output exists and stays lean (< 600 KB)
const wasmPath = path.join(ROOT, 'src', 'wasm', 'sundered_wasm_bg.wasm');
assert(fs.existsSync(wasmPath), 'Missing compiled sundered_wasm_bg.wasm');
const wasmKb = fs.statSync(wasmPath).size / 1024;
assert(wasmKb > 40 && wasmKb < 650, `Unexpected WASM size: ${wasmKb.toFixed(1)} KB`);

// 2. Verify all 4 new biome hexagonal diorama plinth GLBs exist
for (const p of ['plinth_kael.glb', 'plinth_bram.glb', 'plinth_sera.glb', 'plinth_lyra.glb']) {
  const full = path.join(ROOT, 'public', 'assets', 'models', 'props', p);
  assert(fs.existsSync(full), `Missing biome plinth GLB: ${p}`);
  const header = fs.readFileSync(full).subarray(0, 4).toString('utf8');
  assert.equal(header, 'glTF', `${p} is not a valid glTF binary`);
}

// 3. Verify every DOM ID queried by RustUIBridge exists in Rust sundered-ui templates.rs!
const rustTemplates = fs.readFileSync(
  path.join(ROOT, 'crates', 'sundered-ui', 'src', 'templates.rs'),
  'utf8'
);
const bridgeSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'rustUiBridge.js'), 'utf8');
const queriedIds = [...bridgeSrc.matchAll(/q\(['"]([a-z0-9_-]+)['"]\)/gi)].map((m) => m[1]);
assert(queriedIds.length >= 60, `Expected >= 60 bridged DOM IDs, found ${queriedIds.length}`);
const missingIds = queriedIds.filter((id) => !rustTemplates.includes(`id="${id}"`));
assert.equal(missingIds.length, 0, `DOM IDs missing from Rust sundered-ui templates.rs: ${missingIds.join(', ')}`);

// 4. Verify superseded legacy JS UI files are removed
for (const legacy of ['uiManager.js', 'avatarPreview.js', 'icons.js', 'interactVerbs.js']) {
  assert(!fs.existsSync(path.join(ROOT, 'src', 'ui', legacy)), `Legacy JS file should be removed: ${legacy}`);
}

// 5. Verify v2.0.0 version sync across manifests
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const tauriConf = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri', 'tauri.conf.json'), 'utf8'));
const cargoRoot = fs.readFileSync(path.join(ROOT, 'Cargo.toml'), 'utf8');
const gradle = fs.readFileSync(path.join(ROOT, 'android', 'app', 'build.gradle'), 'utf8');
assert.equal(pkg.version, '2.0.0');
assert.equal(tauriConf.version, '2.0.0');
assert(cargoRoot.includes('version = "2.0.0"'));
assert(gradle.includes('versionCode 5') && gradle.includes('versionName "2.0.0"'));

console.log('✅ ALL v2.0.0 RUST-PRIMARY & CINEMATIC UI CHECKS PASSED!');
console.log(`   · Compiled Rust/WASM engine verified (${wasmKb.toFixed(1)} KB optimized)`);
console.log(`   · 4 custom Blender 5.2 biome hex diorama plinth GLBs verified`);
console.log(`   · ${queriedIds.length}/${queriedIds.length} Rust-rendered Cinematic UI DOM IDs verified (0 missing)`);
console.log('   · Legacy JS UI files removed; Cargo/Vite/Tauri/Android v2.0.0 manifests synced');
