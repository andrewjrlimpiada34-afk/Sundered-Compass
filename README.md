# The Sundered Compass

A minimal flat-shaded low-poly 3D adventure and quest game built with **Three.js (WebGL2)**, **Vite**, **Headless Blender 5.2**, **Web Audio API**, **Tauri v2 (Windows PC)**, and **Capacitor (Android)**.

> Restore the **Grand Compass** across five sealed regions of Orelia, master **60 sequential quests**, switch live between **Mid** and **High** graphics presets, and unlock the endless **Free-Roam Epilogue**.

---

## Live Website & Browser Demo
- **Download Portal & Playable Demo:** `https://andrewjrlimpiada34-afk.github.io/Sundered-Compass/`
- **GitHub Releases (`.exe`, `.msi`, `.apk`, `SHA256SUMS.txt`):** `https://github.com/andrewjrlimpiada34-afk/Sundered-Compass/releases`

---

## Organized Project Structure

```text
Sundered-Compass/
├── .github/workflows/      # Automated CI: Windows/Android Release builds + GitHub Pages deploy
├── android/                # Capacitor Android Gradle project (landscape, immersive, Back->Pause, audio focus)
├── assets-source/          # Headless Blender 5.2 .blend files & modular Python asset generator scripts
│   ├── blend/
│   └── scripts/
├── builds/                 # Local build output targets (pc/, android/), SHA256SUMS.txt & build guide
├── docs/                   # Game Specifications (game-specs.md) & Art Bible (art-bible.md)
├── public/                 # Runtime static assets (94 flat-shaded .glb models + 16x16 palette_atlas.png)
├── resources/              # Master low-poly Compass emblem icons & splash source art
├── scripts/                # Build & checksum automation (build-pc.mjs, build-android.mjs, update-checksums.mjs)
├── src/                    # Modular WebGL2 Game Engine
│   ├── audio/              # 5-biome spatial Web Audio engine (ambience, 7-surface footsteps, SFX, acoustic cues)
│   ├── core/               # Fixed/clamped loop, reactive state + JSON save export/import, PC/Touch/Gamepad input
│   ├── data/               # avatars.json, maps.json, quests.json (60 quests), driftLore.json
│   ├── platform/           # Cross-platform native bridge (Web, Windows Tauri v2 F11, Android Capacitor)
│   ├── rendering/          # Reference-matched lighting, spring camera, live Mid/High graphics quality manager
│   ├── simulation/         # Unified 60-quest sequential progression engine
│   ├── ui/                 # Wayfarer selector, HUD, tabbed Journal, Waystone fast travel, Finale & 4 puzzles
│   └── world/              # Lazy-loaded regional WorldManager, player controller, collision, 5 handcrafted maps
├── src-tauri/              # Tauri v2 Rust desktop shell & NSIS (.exe) / WiX (.msi) installer config
└── website/                # Standalone responsive download showcase website (deploys to GitHub Pages)
```

---

## Quick Start (Local Development)

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/` to play in the browser (PC Keyboard+Mouse, Gamepad, or responsive Mobile Touch UI).

---

## Building Installers Locally & via GitHub Actions

### 1. Local Builds (See [`builds/README.md`](./builds/README.md) for prerequisites & keystore signing)
```bash
# Windows PC Installer (.exe NSIS + .msi WiX -> builds/pc/)
npm run build:pc

# Android Sideload APK (signed release if android/keystore.properties exists -> builds/android/)
npm run build:android
npm run build:android:debug

# Refresh SHA-256 Checksums & Website Release Manifest
npm run checksums

# Build Standalone Download Website + Embedded WebGL2 Browser Demo
npm run build:website:demo
```

### 2. Automated Cloud Builds (GitHub Actions)
- **GitHub Pages (`pages.yml`):** Automatically deploys `website/` + the live playable `/demo/` whenever you push to `main`. Enable **Settings → Pages → Source: GitHub Actions** once in your repository settings.
- **Native Release Installers (`release.yml`):** Push a version tag (`git tag v1.0.0 && git push --tags`) or trigger **Actions → Release Installers → Run workflow** to compile Windows `.exe`/`.msi` and Android `.apk`, compute real `SHA256SUMS.txt`, publish a GitHub Release, and update the live download page automatically.
  - *Optional Android Release Signing Secrets:* Add `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` under **Settings → Secrets and variables → Actions** to sign release APKs automatically (falls back cleanly to a sideloadable debug APK when unset).
