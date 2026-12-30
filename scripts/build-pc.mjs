import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, '..');
const OUT_PC_DIR = path.join(PROJECT_DIR, 'builds', 'pc');

function hasCmd(cmd) {
  const res = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { stdio: 'ignore' });
  return res.status === 0;
}

console.log('=== The Sundered Compass — Windows PC Build (Tauri v2) ===');

execSync('npm run build', { cwd: PROJECT_DIR, stdio: 'inherit' });

if (!hasCmd('cargo') || !hasCmd('rustc')) {
  console.error('\n[PREREQUISITE REQUIRED] Rust toolchain (cargo / rustc) was not found on PATH.');
  console.error('Install Rustup + Visual Studio C++ Build Tools (Desktop development with C++):');
  console.error('  1. https://rustup.rs/  (or: winget install Rustlang.Rustup)');
  console.error('  2. https://visualstudio.microsoft.com/visual-cpp-build-tools/');
  console.error('  3. Ensure Microsoft Edge WebView2 Runtime is installed (pre-installed on Win 11).');
  console.error('Or run GitHub Actions workflow "Release Installers" to compile on windows-latest!');
  process.exit(1);
}

execSync('npx tauri build --bundles nsis,msi', { cwd: PROJECT_DIR, stdio: 'inherit' });

fs.mkdirSync(OUT_PC_DIR, { recursive: true });
const candidateRoots = [
  path.join(PROJECT_DIR, 'target', 'release', 'bundle'),
  path.join(PROJECT_DIR, 'src-tauri', 'target', 'release', 'bundle'),
];
const bundleRoot = candidateRoots.find((dir) => fs.existsSync(dir)) || candidateRoots[0];
const copied = [];

for (const sub of ['nsis', 'msi']) {
  const dir = path.join(bundleRoot, sub);
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir)) {
    if (file.endsWith('.exe') || file.endsWith('.msi')) {
      const targetName = file.endsWith('.exe')
        ? 'The-Sundered-Compass-Setup-x64.exe'
        : 'The-Sundered-Compass-x64.msi';
      const dest = path.join(OUT_PC_DIR, targetName);
      fs.copyFileSync(path.join(dir, file), dest);
      copied.push(dest);
    }
  }
}

console.log('\nCopied Windows installers to builds/pc/:', copied);
execSync('node scripts/update-checksums.mjs', { cwd: PROJECT_DIR, stdio: 'inherit' });
