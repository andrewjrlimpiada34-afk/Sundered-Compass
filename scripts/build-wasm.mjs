import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, '..');
const CRATE_DIR = path.join(PROJECT_DIR, 'crates', 'sundered-wasm');
const OUT_DIR = path.join(PROJECT_DIR, 'src', 'wasm');

const isDev = process.argv.includes('--dev');
const cargoBin = path.join(os.homedir(), '.cargo', 'bin');
const envPath = `${cargoBin}${path.delimiter}${process.env.PATH || ''}`;
const env = { ...process.env, PATH: envPath };

function hasCmd(cmd) {
  const res = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], {
    stdio: 'ignore',
    env,
  });
  return res.status === 0;
}

if (!hasCmd('wasm-pack') || !hasCmd('cargo')) {
  console.error('[build:wasm] Rust (cargo) and wasm-pack are required.');
  console.error('Install via https://rustup.rs/ + rustup target add wasm32-unknown-unknown + wasm-pack.');
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const profileFlag = isDev ? '--dev' : '--release';
console.log(`=== Compiling Rust/WASM Engine (sundered-core + sundered-ui -> src/wasm/) [${profileFlag}] ===`);

execSync(
  `wasm-pack build "${CRATE_DIR}" --target web --out-dir "${OUT_DIR}" ${profileFlag} --no-pack`,
  { cwd: PROJECT_DIR, stdio: 'inherit', env }
);

// Remove wasm-pack's auto-generated .gitignore so src/wasm stays clean & git-ignored only via root .gitignore
const wasmGitignore = path.join(OUT_DIR, '.gitignore');
if (fs.existsSync(wasmGitignore)) fs.unlinkSync(wasmGitignore);

const wasmFile = path.join(OUT_DIR, 'sundered_wasm_bg.wasm');
if (fs.existsSync(wasmFile)) {
  const kb = (fs.statSync(wasmFile).size / 1024).toFixed(1);
  console.log(`OK: Built ${path.relative(PROJECT_DIR, wasmFile)} (${kb} KB)`);
}
