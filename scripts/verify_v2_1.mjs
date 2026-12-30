/**
 * Automated v2.1.0 Integrity & Regression Audit for The Sundered Compass.
 * Validates:
 *   1. Zero `bindTouchElements` regressions & confirmed `bindTouchOverlay` wiring
 *   2. `.cine-title-screen` & `#screen-intro` full-screen fixed overlay CSS
 *   3. 1024x1024 Painterly PBR Atlas + Roughness + Bump PNG dimensions
 *   4. All 12 Distinct Voice WAVs (4 abilities, 4 greetings, 4 intro narrator lines)
 *   5. All 4 Opening Story Intro scene images & all 5 stylized website screenshots
 *   6. Clean `website/public/demo/` staging with zero stale legacy bundles
 *   7. Version parity (`2.1.0` / Android `versionCode 6`) across Cargo, Tauri, npm & Gradle
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
let failures = 0;

function check(cond, msg) {
  if (cond) {
    console.log(`  ✅ ${msg}`);
  } else {
    console.error(`  ❌ FAIL: ${msg}`);
    failures++;
  }
}

function readPngDims(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const buf = fs.readFileSync(filePath);
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), bytes: buf.length };
}

console.log('=== THE SUNDERED COMPASS v2.1.0 VERIFICATION AUDIT ===');

// 1. Startup Crash & Title Layout Guard
const bridgeSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'rustUiBridge.js'), 'utf8');
const inputSrc = fs.readFileSync(path.join(ROOT, 'src', 'core', 'input.js'), 'utf8');
const cssSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'styles.css'), 'utf8');
check(!bridgeSrc.includes('bindTouchElements'), 'No legacy bindTouchElements call in rustUiBridge.js');
check(bridgeSrc.includes('bindTouchOverlay'), 'rustUiBridge.js calls input.bindTouchOverlay');
check(inputSrc.includes('bindTouchOverlay('), 'InputManager defines bindTouchOverlay()');
check(cssSrc.includes('.cine-title-screen') && cssSrc.includes('position: fixed;') && cssSrc.includes('inset: 0;'), 'Title & screen overlays pinned full-viewport (position: fixed; inset: 0)');
check(cssSrc.includes('.cine-intro-screen'), 'Opening Animated Intro CSS present');

// 2. 1024x1024 Painterly PBR Atlas Trio
for (const tex of ['palette_atlas.png', 'palette_roughness.png', 'palette_bump.png']) {
  const dims = readPngDims(path.join(ROOT, 'public', 'assets', 'textures', tex));
  check(dims && dims.w === 1024 && dims.h === 1024, `${tex} is 1024x1024 (${dims ? `${dims.w}x${dims.h}, ${(dims.bytes / 1024).toFixed(1)} KB` : 'missing'})`);
}

// 3. All 12 Distinct Voice WAVs
const voiceDir = path.join(ROOT, 'public', 'assets', 'audio', 'voices');
const expectedVoices = [
  'kael_tempest_dash.wav',
  'bram_arc_coil.wav',
  'sera_riptide_surge.wav',
  'lyra_bramble_snare.wav',
  'kael_greet.wav',
  'bram_greet.wav',
  'sera_greet.wav',
  'lyra_greet.wav',
  'intro_01.wav',
  'intro_02.wav',
  'intro_03.wav',
  'intro_04.wav',
];
for (const v of expectedVoices) {
  const p = path.join(voiceDir, v);
  check(fs.existsSync(p) && fs.statSync(p).size > 4000, `Voice WAV ready: ${v}`);
}

// 4. Story Intro Frames & Website Screenshots
for (const f of ['scene1_briarhaven.png', 'scene2_drift.png', 'scene3_wayfarers.png', 'scene4_sanctum.png']) {
  const p = path.join(ROOT, 'public', 'assets', 'intro', f);
  check(fs.existsSync(p) && fs.statSync(p).size > 20000, `Intro story frame ready: ${f}`);
}
for (const f of [
  'map1_briarhaven.png',
  'map2_ironpeak.png',
  'map3_solis_cay.png',
  'map4_abyssal_shelf.png',
  'map5_convergent_reach.png',
]) {
  const p = path.join(ROOT, 'website', 'public', 'screenshots', f);
  check(fs.existsSync(p) && fs.statSync(p).size > 20000, `Stylized website screenshot ready: ${f}`);
}

// 5. Stylized GLB Manifest
const manifestPath = path.join(ROOT, 'public', 'assets', 'models', 'asset_manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
check(manifest.schemaVersion === '2.1.0' && manifest.totalAssets >= 110, `asset_manifest.json v2.1.0 (${manifest.totalAssets} models, ${(manifest.totalSizeBytes / 1024).toFixed(1)} KB)`);

// 6. Version Parity (2.1.0 / versionCode 6)
const cargoToml = fs.readFileSync(path.join(ROOT, 'Cargo.toml'), 'utf8');
const tauriConf = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri', 'tauri.conf.json'), 'utf8'));
const pkgJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const gradleSrc = fs.readFileSync(path.join(ROOT, 'android', 'app', 'build.gradle'), 'utf8');
check(cargoToml.includes('version = "2.1.0"'), 'Cargo.toml workspace version = 2.1.0');
check(tauriConf.version === '2.1.0', 'tauri.conf.json version = 2.1.0');
check(pkgJson.version === '2.1.0', 'package.json version = 2.1.0');
check(gradleSrc.includes('versionCode 6') && gradleSrc.includes('versionName "2.1.0"'), 'Android Gradle versionCode 6 / versionName 2.1.0');

// 7. Rust WASM Bundle & Clean Demo Staging (if built)
const wasmFile = path.join(ROOT, 'src', 'wasm', 'sundered_wasm_bg.wasm');
check(fs.existsSync(wasmFile) && fs.statSync(wasmFile).size > 50000, `Compiled Rust WASM bundle present (${fs.existsSync(wasmFile) ? (fs.statSync(wasmFile).size / 1024).toFixed(1) + ' KB' : 'missing'})`);

const demoAssetsDir = path.join(ROOT, 'website', 'public', 'demo', 'assets');
if (fs.existsSync(demoAssetsDir)) {
  const jsFiles = fs.readdirSync(demoAssetsDir).filter((f) => f.startsWith('index-') && f.endsWith('.js'));
  check(jsFiles.length === 1, `Clean single demo index bundle in website/public/demo/assets/ (${jsFiles.join(', ')})`);
}

// 8. 100% Rust Template DOM ID + JS Method Signature Integrity Check
const tplSrc = fs.readFileSync(path.join(ROOT, 'crates', 'sundered-ui', 'src', 'templates.rs'), 'utf8');
const introSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'introCinematic.js'), 'utf8');
const stageSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'avatarStage.js'), 'utf8');
const voiceSrc = fs.readFileSync(path.join(ROOT, 'src', 'audio', 'voices.js'), 'utf8');
const idsInTpl = new Set([...tplSrc.matchAll(/id="([a-zA-Z0-9_-]+)"/g)].map((m) => m[1]));
const queriedIds = new Set([
  ...[...bridgeSrc.matchAll(/querySelector\(['"]#([a-zA-Z0-9_-]+)['"]\)/g)].map((m) => m[1]),
  ...[...introSrc.matchAll(/querySelector\(['"]#([a-zA-Z0-9_-]+)['"]\)/g)].map((m) => m[1]),
]);
const missingIds = [...queriedIds].filter((id) => !idsInTpl.has(id));
check(missingIds.length === 0, `100% Rust UI DOM ID parity (${queriedIds.size}/${idsInTpl.size} matched; missing: ${missingIds.join(', ') || 'none'})`);

const inputMethods = [...bridgeSrc.matchAll(/this\.input\.([a-zA-Z0-9_]+)\s*\(/g)].map((m) => m[1]);
const missingInput = [...new Set(inputMethods)].filter((m) => !inputSrc.includes(`${m}(`));
check(missingInput.length === 0, `All InputManager methods verified (${[...new Set(inputMethods)].join(', ')})`);

const stageMethods = [...bridgeSrc.matchAll(/this\.avatarStage\??\.([a-zA-Z0-9_]+)\s*\(/g)].map((m) => m[1]);
const missingStage = [...new Set(stageMethods)].filter((m) => !stageSrc.includes(`${m}(`));
check(missingStage.length === 0, `All AvatarStage methods verified (${[...new Set(stageMethods)].join(', ')})`);

const voiceMethods = [...introSrc.matchAll(/this\.voices\??\.([a-zA-Z0-9_]+)\s*\??\(/g)].map((m) => m[1]);
const missingVoice = [...new Set(voiceMethods)].filter((m) => !voiceSrc.includes(`${m}(`));
check(missingVoice.length === 0, `All VoiceManager intro methods verified (${[...new Set(voiceMethods)].join(', ')})`);

if (failures > 0) {
  console.error(`\n❌ AUDIT FAILED WITH ${failures} ERROR(S)!`);
  process.exit(1);
} else {
  console.log('\n✅ ALL v2.1.0 CHECKS PASSED!');
}
