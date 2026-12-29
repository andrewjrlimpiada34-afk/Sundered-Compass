import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, '..');
const ANDROID_DIR = path.join(PROJECT_DIR, 'android');
const OUT_ANDROID_DIR = path.join(PROJECT_DIR, 'builds', 'android');
const pkg = JSON.parse(fs.readFileSync(path.join(PROJECT_DIR, 'package.json'), 'utf8'));
const APP_VER = pkg.version || '1.0.1';

const args = new Set(process.argv.slice(2));
const isDebug = args.has('--debug');

function hasCmd(cmd) {
  const res = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { stdio: 'ignore' });
  return res.status === 0;
}

console.log(`=== The Sundered Compass — Android APK Build (Capacitor · ${isDebug ? 'Debug APK' : 'Release APK'}) ===`);

execSync('npm run build', { cwd: PROJECT_DIR, stdio: 'inherit' });
execSync('npx cap sync android', { cwd: PROJECT_DIR, stdio: 'inherit' });

const sdkPath = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (!hasCmd('java') || !sdkPath) {
  console.error('\n[PREREQUISITE REQUIRED] Android build tools missing:');
  if (!hasCmd('java')) console.error('  - JDK 17 or 21 (Adoptium Temurin JDK / Android Studio JBR)');
  if (!sdkPath) console.error('  - ANDROID_HOME / ANDROID_SDK_ROOT (Android SDK Platform 34+ & Build-Tools)');
  console.error('See builds/README.md for local keystore signing, or trigger GitHub Actions "Release Installers"!');
  process.exit(1);
}

const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
const task = isDebug ? 'assembleDebug' : 'assembleRelease';
execSync(`${gradlew} ${task}`, { cwd: ANDROID_DIR, stdio: 'inherit' });

fs.mkdirSync(OUT_ANDROID_DIR, { recursive: true });
let srcArtifact = null;
let destName = null;

if (isDebug) {
  srcArtifact = path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  destName = `The-Sundered-Compass-v${APP_VER}.apk`;
} else {
  const signed = path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  const unsigned = path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'release', 'app-release-unsigned.apk');
  srcArtifact = fs.existsSync(signed) ? signed : unsigned;
  destName = fs.existsSync(signed)
    ? `The-Sundered-Compass-v${APP_VER}.apk`
    : `The-Sundered-Compass-v${APP_VER}-unsigned.apk`;
}

if (!srcArtifact || !fs.existsSync(srcArtifact)) {
  console.error('Expected Android APK not found at:', srcArtifact);
  process.exit(1);
}

const destPath = path.join(OUT_ANDROID_DIR, destName);
fs.copyFileSync(srcArtifact, destPath);
console.log('\nCopied Android APK to:', destPath);

execSync('node scripts/update-checksums.mjs', { cwd: PROJECT_DIR, stdio: 'inherit' });
