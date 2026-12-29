import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, '..');
const BUILDS_DIR = path.join(PROJECT_DIR, 'builds');
const WEBSITE_PUBLIC_DIR = path.join(PROJECT_DIR, 'website', 'public');

const pkg = JSON.parse(fs.readFileSync(path.join(PROJECT_DIR, 'package.json'), 'utf8'));
const releaseBaseUrl = (process.env.RELEASE_BASE_URL || '').replace(/\/+$/, '');

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function formatBytes(bytes) {
  if (!bytes) return 'Pending release build';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function inspectArtifact(subDir, candidates, fallbackFilename, estimatedSize) {
  const dir = path.join(BUILDS_DIR, subDir);
  fs.mkdirSync(dir, { recursive: true });
  for (const name of candidates) {
    const full = path.join(dir, name);
    if (fs.existsSync(full)) {
      const stat = fs.statSync(full);
      return {
        available: true,
        filename: name,
        relativePath: `downloads/${subDir}/${name}`,
        downloadUrl: releaseBaseUrl ? `${releaseBaseUrl}/${name}` : null,
        sizeBytes: stat.size,
        sizeLabel: formatBytes(stat.size),
        sha256: sha256File(full),
        updatedAt: stat.mtime.toISOString().slice(0, 10),
      };
    }
  }
  return {
    available: false,
    filename: fallbackFilename,
    relativePath: `downloads/${subDir}/${fallbackFilename}`,
    downloadUrl: 'https://github.com/andrewjrlimpiada34-afk/Sundered-Compass/releases',
    sizeBytes: 0,
    sizeLabel: estimatedSize,
    sha256: 'RUN_RELEASE_WORKFLOW_OR_NPM_RUN_CHECKSUMS',
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

const manifest = {
  appName: 'The Sundered Compass',
  version: pkg.version || '1.0.0',
  releaseDate: new Date().toISOString().slice(0, 10),
  releasesPage: 'https://github.com/andrewjrlimpiada34-afk/Sundered-Compass/releases',
  artifacts: {
    windowsExe: inspectArtifact(
      'pc',
      ['The-Sundered-Compass-Setup-x64.exe', 'The-Sundered-Compass_1.0.0_x64-setup.exe'],
      'The-Sundered-Compass-Setup-x64.exe',
      '~48 MB (NSIS Installer)'
    ),
    windowsMsi: inspectArtifact(
      'pc',
      ['The-Sundered-Compass-x64.msi', 'The-Sundered-Compass_1.0.0_x64_en-US.msi'],
      'The-Sundered-Compass-x64.msi',
      '~50 MB (MSI Package)'
    ),
    androidApk: inspectArtifact(
      'android',
      [
        `The-Sundered-Compass-v${pkg.version || '1.0.1'}.apk`,
        'The-Sundered-Compass-v1.0.0.apk',
        'The-Sundered-Compass-debug.apk',
        'The-Sundered-Compass.apk',
      ],
      `The-Sundered-Compass-v${pkg.version || '1.0.1'}.apk`,
      '~6 MB (Android Sideload APK)'
    ),
  },
};

fs.mkdirSync(BUILDS_DIR, { recursive: true });
fs.writeFileSync(path.join(BUILDS_DIR, 'release-manifest.json'), JSON.stringify(manifest, null, 2));

const sumLines = [
  `# The Sundered Compass v${manifest.version} — SHA-256 Checksums (${manifest.releaseDate})`,
  ...Object.values(manifest.artifacts).map((a) => `${a.sha256}  ${a.filename}`),
  '',
];
fs.writeFileSync(path.join(BUILDS_DIR, 'SHA256SUMS.txt'), sumLines.join('\n'));

fs.mkdirSync(WEBSITE_PUBLIC_DIR, { recursive: true });
fs.writeFileSync(path.join(WEBSITE_PUBLIC_DIR, 'release-manifest.json'), JSON.stringify(manifest, null, 2));
fs.writeFileSync(path.join(WEBSITE_PUBLIC_DIR, 'SHA256SUMS.txt'), sumLines.join('\n'));

console.log('Updated builds/release-manifest.json, builds/SHA256SUMS.txt, and website/public/release-manifest.json');
