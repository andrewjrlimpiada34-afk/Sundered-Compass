# The Sundered Compass — Release Builds & Packaging Guide

This folder stores the compiled, distribution-ready installers for **The Sundered Compass** and feeds directly into the standalone download website in [`../website/`](../website/).

```
builds/
├── pc/
│   ├── The-Sundered-Compass-Setup-x64.exe   # Windows NSIS installer (Tauri v2)
│   └── The-Sundered-Compass-x64.msi         # Windows MSI installer (Tauri v2)
├── android/
│   └── The-Sundered-Compass-v1.0.0.apk      # Signed Android sideload APK (Capacitor)
├── release-manifest.json                    # Auto-generated metadata consumed by website/
└── SHA256SUMS.txt                           # Auto-generated SHA-256 verification file
```

---

## Part A — Building the Windows PC Installer (Tauri v2)

### Prerequisites (One-Time Setup on Windows)
1. **Node.js 20+** (already installed)
2. **Rust Toolchain (`rustup` / `cargo`)**:
   - Download from [https://rustup.rs](https://rustup.rs) or run:
     ```powershell
     winget install Rustlang.Rustup
     ```
3. **Visual Studio C++ Build Tools**:
   - Install **Visual Studio 2022 Build Tools** with the **"Desktop development with C++"** workload (`MSVC v143` + `Windows 10/11 SDK`).
4. **Microsoft Edge WebView2 Runtime**:
   - Pre-installed on Windows 11 and updated Windows 10 systems. Tauri v2's `downloadBootstrapper` automatically installs WebView2 if missing on older Windows 10 machines.

### Build Command
```powershell
cd projects\sundered-compass
npm run build:pc
```

This command automatically:
1. Runs `npm run build` (Vite WebGL2 production bundle → `dist/`).
2. Runs `npx tauri build --bundles nsis,msi` inside `src-tauri/` (with app name *"The Sundered Compass"*, `F11` fullscreen toggle, and faceted low-poly Compass icons).
3. Copies both `.exe` (NSIS) and `.msi` (WiX) installers into `builds/pc/`.
4. Regenerates `builds/SHA256SUMS.txt` and `website/public/release-manifest.json`.

---

## Part B — Building & Signing the Android Installer (Capacitor)

### Prerequisites (One-Time Setup)
1. **JDK 17 or JDK 21** (Temurin / Android Studio bundled JBR) on `PATH` and `JAVA_HOME`.
2. **Android Studio / Android SDK** (Platform API 34+, Build-Tools 34+) with `ANDROID_HOME` set.

### Step 1 — Create Your Release Keystore (Keep Secret & Backed Up!)
Run once from `projects/sundered-compass/android/`:
```powershell
keytool -genkeypair -v -keystore release-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias sunderedcompass
```
> **Security Note:** Never commit `release-key.jks` or `keystore.properties` to Git. Both are excluded in `.gitignore`.

### Step 2 — Configure Gradle Signing (`projects/sundered-compass/android/keystore.properties`)
Create `keystore.properties` inside `projects/sundered-compass/android/`:
```properties
storeFile=../release-key.jks
storePassword=YOUR_KEYSTORE_PASSWORD
keyAlias=sunderedcompass
keyPassword=YOUR_KEY_PASSWORD
```
(`android/app/build.gradle` automatically reads `keystore.properties` when present for signed release builds!)

### Step 3 — Build Debug or Signed Release Sideload APK
```powershell
# Quick local sideload test (debug-key APK -> builds/android/)
npm run build:android:debug

# Production signed release APK for website download -> builds/android/The-Sundered-Compass-v1.0.0.apk
npm run build:android
```

### Android Native Features Configured
- **Landscape Orientation Lock:** `android:screenOrientation="sensorLandscape"` in `AndroidManifest.xml`.
- **Immersive Sticky Fullscreen:** Hides Android status & navigation bars edge-to-edge in `MainActivity.java` + `@capacitor/status-bar`.
- **Hardware Back Button:** Intercepted by `@capacitor/app` to open/close the Pause Menu or active dialogue instead of abruptly exiting the game.
- **Audio Focus & Lifecycle Pause:** Requests `AUDIOFOCUS_GAIN` in `MainActivity.java` and pauses gameplay/Web Audio smoothly when switching apps or receiving a call.
- **Adaptive Launcher Icon & Low-Poly Splash Screen:** Generated from our low-poly Grand Compass emblem (`resources/android/` → `android/app/src/main/res/`).

---

## Part C — Dropping Final Binaries Into `website/` for Publishing

Whenever you drop final signed installers into `builds/pc/` and `builds/android/`:
1. Run `npm run checksums` inside `projects/sundered-compass/` to refresh real byte sizes and SHA-256 checksums in `builds/SHA256SUMS.txt` and `website/public/release-manifest.json`.
2. Run `npm run build` inside `website/` — the website build script automatically bundles the download links and copies any binaries present in `builds/pc/` and `builds/android/` into `website/dist/downloads/` ready for **Netlify**, **Cloudflare Pages**, or **GitHub Pages**!
