# The Sundered Compass — Game Specifications

**Version:** 1.0 (Pre-Production Lock)  
**Project Root:** `projects/sundered-compass/`  
**Target Platforms:** Windows PC (`.exe` / `.msi` via Tauri v2), Android (`.apk` via Capacitor), Web Preview (Vite)  
**Engine Stack:** Vite + Three.js (WebGL2) + Modular TypeScript/ES Engine  

---

## 1. High-Concept Overview & Genre

- **Title:** *The Sundered Compass*
- **Genre:** Single-Player 3D Low-Poly Exploration, Adventure & Quest Game
- **Visual Identity:** Minimal flat-shaded low-poly 3D dioramas — crisp triangular facets, shared flat matte color palettes, zero photographic textures, warm golden-peach sunlight paired with cool blue-teal/indigo shadows, flat-shaded puffy clouds, and gentle atmospheric distance fog over jagged mountains (see [`art-bible.md`](./art-bible.md)).
- **Session Pacing:** Relaxed-to-challenging environmental exploration without twitch combat or punishing fail states; difficulty scales through traversal complexity, spatial puzzles, resource timers (stamina, skiff currents, underwater oxygen), and multi-step quest chains across five distinct biomes.
- **Playtime Target:** ~6–10 hours for full 100% completion across all 5 regions and 60 quests.

---

## 2. Story Summary

Long ago, the island-continent of **Orelia** thrived as one connected realm guided by the **Grand Compass** atop the **Convergence Spire**. Five ancient stone **Waygates** linked river towns, alpine passes, sunlit cays, and sunken coastal sanctuaries into a single network of trade and discovery.

A spatial cataclysm known as **The Drift** struck the Spire, shattering the Grand Compass into **Five Cardinal Fragments** and raising shimmering indigo walls of **Drift Mist** around every Waygate. Overnight, Orelia's five regions were sealed off from one another: bridges fell into disrepair, mountain beacons went dark, island lighthouses failed, abyssal currents grew turbulent, and the ancient machinery of the Reach ground to a halt.

The player steps into the boots of one of four Guild **Wayfarers**—each with unique traversal or utility expertise—awakening in the sheltered valley of **Briarhaven Town**. By aiding stranded locals, repairing broken landmarks, solving Waygate mechanisms, and recovering all **5 Waygate Seals**, the Wayfarer reopens each region in order, restores the Grand Compass at the Convergence Spire, and calms the Drift across Orelia.

---

## 3. Core Gameplay Loop

```
[Arrive in Unlocked Region]
        │
        ▼
[Meet Local NPCs & Inspect Waygate Shrine]
        │
        ▼
[Track Active Quests via HUD Compass Ribbon & Drift Pulse]
        │
        ▼
[Explore, Traverse, Gather, Track Wildlife, Repair & Solve Puzzles]
        │
        ▼
[Complete All Regional Quests (100% Required)]
        │
        ▼
[Complete Regional Capstone Quest → Earn Waygate Seal]
        │
        ▼
[Activate Waygate Arch → Unlock Next Sequential Region]
```

### Key Loop Mechanics
- **Compass Pulse (`Q` / Pulse Button):** Emits a low-poly expanding golden ring from the Wayfarer's compass, briefly illuminating a vertical sky-beam over the currently tracked quest objective (5s cooldown).
- **Contextual Interactions (`E` / Interact Button):** Unified smart prompt for talking to NPCs, picking up relics, hammering/repairing broken structures, rotating mirror prisms, refilling O₂ at thermal vents, boarding the wooden skiff, and activating Waygate pedestals.
- **No Punishing Death:** Falling into deep rapids, running out of stamina while climbing, or depleting O₂ underwater smoothly respawns the Wayfarer at the nearest safe landmark/air-pocket with full stamina/O₂ and zero lost quest progress.
- **Carry-Over Progression:** Tools, Wayfarer cosmetic unlocks, earned Compass Shards, lore codex entries, and active avatar perks persist across all five regions. Previously completed regions remain revisitable via any activated Waygate.

---

## 4. Camera System

- **Type:** Third-person spring-damped orbit follow camera.
- **Framing:** Target offset `(0, 1.45m, 0)` (slightly above Wayfarer shoulders) at a default boom distance of `7.5m` (zoom range `4.5m – 12.0m`), default pitch `22°` downward for wide horizon sightlines matching the stylized low-poly landscape framing.
- **Collision Avoidance:** Sphere-cast (`radius = 0.35m`) from pivot to desired camera position against terrain and solid buildings; instantly pulls forward on occlusion and smoothly springs back when clear.
- **Context Adjustments:**
  - **Sprinting / Skiff Sailing:** Subtle FOV kick (`55° → 62°`) and pulled-back boom (`9.5m`) for forward clarity.
  - **Underwater (Map 4):** Slightly wider pitch range (`-60°` to `+75°`) and damped inertia for 3D swim orientation.
  - **NPC Dialogue / Waygate Cutscene:** Smooth 0.6s cubic-ease blend to a clean two-shot framing showing both Wayfarer and NPC/monolith.
- **Auto-Alignment:** Optional gentle recenter behind movement direction when the player moves without touching the camera for >2.0 seconds (toggleable in Settings).

---

## 5. Controls Specification

### 5.1 PC Controls (Keyboard + Mouse)

| Action | Primary Binding | Alternate Binding | Notes |
|---|---|---|---|
| Move | `W` `A` `S` `D` | Arrow Keys | Camera-relative 360° movement |
| Camera Orbit | Mouse Move (Pointer Lock) | Right-Click Drag | Adjustable X/Y sensitivity & Y-invert |
| Camera Zoom | Mouse Scroll Wheel | `[` / `]` | Smooth stepped boom distance |
| Sprint / Swim Fast / Row Fast | `Left Shift` | `Right Shift` | Consumes stamina bar (Scout reduced cost) |
| Jump / Climb Up / Swim Up | `Space` | — | Double-tap/hold near ledges to mantle/climb |
| Crouch / Stealth / Dive Down | `C` | `Left Ctrl` | Lowers wildlife aggro; descends underwater |
| Interact / Talk / Repair / Board | `E` | `F` / Left Click | Context-sensitive prompt when in range |
| Compass Pulse (Objective Beam) | `Q` | `V` | Projects golden directional beam to tracked quest |
| Wayfarer Perk / Utility Focus | `R` | Middle Click | Triggers/toggles active highlight or tracking |
| Quest Journal & Hints | `J` | `Tab` | Opens active region quests & hint panel |
| Region Map & Waygate Fast-Travel | `M` | — | Displays landmarks, pins, and seal progress |
| Pause / Graphics & Audio Settings | `Esc` | `P` | Switches Mid/High presets live |

*Standard XInput/Gamepad support (Web Gamepad API) is also mapped automatically for PC and Android Bluetooth controllers.*

### 5.2 Android Controls (Touch UI)

| UI Zone | Control | Behavior |
|---|---|---|
| **Bottom-Left (38% width)** | Dynamic Floating Virtual Thumbstick | Appears on touch-down; 12% deadzone; pushing past 92% radius into the outer lock ring engages **Sprint** automatically |
| **Right Screen Area (Drag)** | Free Touch-Orbit Pad | Dragging orbits camera smoothly; two-finger pinch zooms boom distance |
| **Bottom-Right Cluster** | Context Action Buttons | Large primary **Interact/Talk/Repair** button (dynamically swaps icon & label when near target), **Jump/Climb/Swim-Up** button, **Dive/Crouch** button (contextual/toggle), and **Compass Pulse** button with radial cooldown ring |
| **Top-Left** | Mini Quest Tracker Pill | Tappable to expand full Quest Journal & Hint drawer |
| **Top-Center** | Stylized Compass Ribbon | Shows cardinal directions, nearby landmarks, and tracked quest chevron |
| **Top-Right** | Utility Buttons | **Map** icon, **Pause/Settings** icon, and subtle **O₂ / Stamina** radial gauges near the Wayfarer |

- **Mobile Ergonomics:** Respects Android safe-area cutouts (`env(safe-area-inset-*)`), locks orientation to landscape, scales HUD dynamically by viewport DPI, and triggers subtle **Capacitor Haptics** pulses on interactions, seal unlocks, and pulse chimes.

---

## 6. World Structure & Strict Sequential Map Unlock Rule

Orelia consists of **5 handcrafted regions** totaling **60 quests**.

### Hard Sequential Progression Rule
> **Strict 100% Lockout Enforcement:** Every region after Map 1 is **hard-locked** behind **100% quest completion** of the immediately preceding region AND collection of its **Waygate Seal**.  
> - Map *N* cannot be entered via Waygate, World Map UI, or save-warp unless `completedQuests(Map N-1) === totalQuests(Map N-1)` and `unlockedSeals.includes(Map N-1.sealId)`.  
> - Each region's final capstone quest (`order === questCount`, `unlocksSeal: true`) automatically becomes available only once all preceding quests in that same region (`1 .. questCount - 1`) are marked complete.

### Regional Progression Table

| # | Region Name | Biome / Setting | Quests | Difficulty | Unlock Requirement | Seal Earned | Signature Mechanics |
|---|---|---|---:|---|---|---|---|
| **1** | **Briarhaven Town** | Sunlit river meadow, cedar bridges, birch groves, rustic village | **10** | Beginner | Unlocked at Start | **Hearthstone Seal** *(North-Hearth Fragment)* | Gathering, bridge repair, NPC deliveries, Compass Pulse, gentle wildlife herding & lantern lighting |
| **2** | **Ironpeak Ridge** | Jagged alpine peaks, pine timberlines, old iron mines, suspension bridges | **12** | Easy–Medium | 100% Map 1 (10/10 + Seal 1) | **Ironcrest Seal** *(Peak-Iron Fragment)* | Ledge climbing & stamina pacing, wind-gust timing, cable-car repair, ore hauling, mountain goat tracking, summit signal beacons |
| **3** | **Solis Cay** | Sun-bleached coral island, turquoise coves, tidepools, cliffside lighthouse | **12** | Medium | 100% Map 2 (12/12 + Seal 2) | **Sunwake Seal** *(Sun-Tide Fragment)* | Wooden skiff sailing & current navigation, tide-cycle rock causeways, sunlight prism-mirror alignment, sea-cave exploration |
| **4** | **The Abyssal Shelf** | Submerged limestone ruins, bioluminescent kelp forests, thermal vent trenches | **12** | Hard | 100% Map 3 (12/12 + Seal 3) | **Tidebound Seal** *(Deep-Aether Fragment)* | Full 3D swimming, O₂ tank/breath management via thermal bubble vents, sonar pulse echoes, pressure-valve puzzles, kelp-current stealth around deep fauna |
| **5** | **The Convergent Reach** | Limited Open World — elevated ancient plateau uniting meadow, crag, tide-basin & ruin districts, **strictly bounded by sheer basalt cliffs & impassable Drift Mist walls** | **14** | Master | 100% Map 4 (12/12 + Seal 4) | **True-North Seal** *(True-Center Fragment)* | Synthesis of all prior mechanics: climbing crags, skiff crossing the Shattered Basin, diving the Conduit Well, wildlife spoor tracking, synchronized multi-monolith puzzles & final Grand Compass reassembly |

**Total Campaign Content:** `10 + 12 + 12 + 12 + 14 = 60 Quests` & `5 Waygate Seals`.

### Map 5 Limited Open World Boundary Design
Unlike the linear valleys or enclosed basins of Maps 1–4, **Map 5 (The Convergent Reach)** spans a larger, interconnected `480m × 480m` hub-and-spoke plateau where players freely traverse four miniature micro-biomes radiating from the central **Convergence Spire**. World boundaries are organically and strictly enforced without invisible immersion-breaking walls:
1. **Outer Perimeter:** Towering, sheer un-climbable flat-shaded obsidian-basalt cliffs (`45m+` vertical drops) ring the eastern and northern flanks.
2. **Drift Mist Barrier:** A luminous, swirling indigo-violet wall of **Drift Mist** surrounds open sky edges and abyssal canyons; stepping within `6m` triggers a directional mist-gust audio cue and gentle Compass pushback guiding the Wayfarer safely back inside the plateau.

---

## 7. Playable Wayfarers (Avatar System)

Players choose one of **4 Wayfarers** sharing a single standardized humanoid rig (`wayfarer_rig_v1`) and animation library (detailed in [`src/data/avatars.json`](../src/data/avatars.json)). All quests are completable by every Wayfarer; each class offers distinct comfort and tactical strengths:

1. **Scout (Kael)** — Faster sprint (`+18%`), lower sprint stamina cost (`-25%`), and faster climbing with `-30%` climb stamina drain.
2. **Tinker (Bram)** — Faster mechanical repairs (`+35%` channel speed) and automatic golden highlight on nearby puzzle conduits, switches, and broken parts (`18m` radius).
3. **Mariner (Sera)** — Extended underwater O₂ capacity (`+45%`), faster vent O₂ refill (`+25%`), and steadier skiff handling (`-40%` wave sway, `+15%` boat speed).
4. **Naturalist (Lyra)** — Reduced wildlife aggro/spook radius (`-45%`) and glowing spoor tracking trails revealing fauna footprints, herbs, and hidden burrows (`22m` radius).

Cosmetic **outfit tints**, **hats**, and **backpacks** can be swapped at any Campfire or Waygate Mirror and unlock progressively through regional quests and seals.

---

## 8. Graphics Quality Presets (Strictly `Mid` & `High`)

Because minimal flat-shaded low-poly art is inherently GPU-friendly, *The Sundered Compass* intentionally exposes **exactly two curated presets: `Mid` and `High`** (no degraded "Low" that breaks visual readability, and no wasteful "Ultra" raytracing overhead). Players can toggle presets live from the Pause Menu with zero scene reload.

| Graphics Parameter | `Mid` Preset *(Default on Android & Integrated GPUs)* | `High` Preset *(Default on Desktop Discrete GPUs & Flagship Mobile)* |
|---|---|---|
| **DPR / Render Scale** | `Math.min(window.devicePixelRatio, 1.25)` (capped `1.0` on desktop if <4K, `1.25` on mobile) | `Math.min(window.devicePixelRatio, 2.0)` native crisp scaling |
| **Antialiasing (AA)** | Hardware MSAA disabled on high-DPI mobile / lightweight `FXAA` pass (or WebGL `antialias: false` + 1.15x scale) | Hardware WebGL2 MSAA (`antialias: true`, 4× samples) + clean edge preservation (`SMAA` when composer active) |
| **Shadow Map Resolution** | `1024 × 1024` (`THREE.PCFShadowMap`) | `2048 × 2048` (`THREE.PCFSoftShadowMap`) |
| **Shadow Frustum & Casters** | Tight `45m × 45m` follow box; Wayfarer, NPCs, buildings & large trees cast shadows; small props skip shadow pass | Wide `85m × 85m` follow box; full shadows from Wayfarer, NPCs, wildlife, buildings, trees, bridges & medium props |
| **Draw Distance & Fog** | Camera `far = 260m`; Linear/Exp2 fog begins at `95m`, full haze at `230m`; simplified distant mountain silhouette ring | Camera `far = 420m`; fog begins at `150m`, full haze at `380m`; full jagged far-mountain ridges & multi-tier flat-shaded cloud deck |
| **Water Shader Complexity** | Flat-shaded displaced vertex grid (`1` wave octave), dual shallow/deep palette tint, static shoreline foam ring | Custom GLSL flat-faceted wave shader (`3` Gerstner wave octaves with per-face normal recomputation), animated foam bands, sky Fresnel sheen, underwater light-shaft caustics (Map 4) |
| **Foliage Density & Sway** | `65%` instanced grass/wildflower/kelp density; static ground tufts; simple vertex-sine sway on tree canopies only | `100%` instanced density; synchronized wind-field vertex sway on trees, grass, reeds & kelp + player proximity bend radius |
| **Particle Budget** | `50%` cap (`≤ 250` active low-poly billboard/tetrahedron particles: dust puffs, splashes, bubbles, Drift motes) | `100%` cap (`≤ 800` active particles: floating fireflies, falling leaves, wind streaks, abyssal plankton, Drift Mist embers, beacon ribbons) |
| **Post-Processing (Post-FX)** | Built-in `THREE.ACESFilmicToneMapping` + sRGB output only (single render pass, zero extra framebuffer blits) | `ACESFilmicToneMapping` + selective low-threshold `UnrealBloomPass` (Waygate runes, Compass Pulse, Map 4 bioluminescence) + subtle warm/cool vignette & color balance |
| **Frame Rate Target** | Locked `60 FPS` (optional `30 FPS` battery-saver cap toggle on Android) | Locked `60 FPS` (uncapped/vsync `120–144 FPS` on high-refresh PC displays) |

---

## 9. Estimated System Requirements & Installer Sizes

### 9.1 Windows PC Requirements (Tauri v2 Native Build)

| Spec | Minimum *(Mid Preset — 1080p @ 60 FPS)* | Recommended *(High Preset — 1080p/1440p @ 60+ FPS)* |
|---|---|---|
| **OS** | Windows 10 (64-bit, build 19041+) with WebView2 Runtime | Windows 10 / Windows 11 (64-bit) |
| **CPU** | Intel Core i3-8100 / AMD Ryzen 3 2200G (4 cores) | Intel Core i5-10400 / AMD Ryzen 5 3600 (6 cores) |
| **RAM** | 4 GB | 8 GB |
| **GPU** | Intel UHD 630 / Vega 8 / GTX 750 Ti (WebGL2 & DX11+ compatible, 1 GB VRAM) | NVIDIA GTX 1050 Ti / RTX 2060 / AMD RX 570 / Apple-class iGPU (2+ GB VRAM) |
| **Storage** | 150 MB free disk space | 250 MB free SSD space |

### 9.2 Android Requirements (Capacitor Native APK)

| Spec | Minimum *(Mid Preset — 720p/1080p @ 30–60 FPS)* | Recommended *(High Preset — 1080p @ 60 FPS)* |
|---|---|---|
| **OS** | Android 10 (API 29) + Android System WebView 110+ | Android 12+ (API 31+) |
| **SoC / CPU** | Snapdragon 680 / 732G or MediaTek Helio G99 | Snapdragon 870 / 8 Gen 1+ or Dimensity 8100+ |
| **RAM** | 4 GB | 6–8 GB |
| **GPU** | Adreno 610 / Mali-G57 MC2 (OpenGL ES 3.0 / WebGL2) | Adreno 650+ / Mali-G78+ |
| **Storage** | 150 MB free internal storage | 250 MB free internal storage |

### 9.3 Estimated Package & Installer Sizes

Because *The Sundered Compass* uses flat-shaded low-poly `.glb` meshes paired with a single shared `256 × 256` palette texture atlas (zero large 4K PBR texture sets), total asset size stays exceptionally compact:

| Asset / Layer Breakdown | Estimated Size |
|---|---:|
| Three.js + Engine JS/CSS Bundle (minified) | ~1.2 MB |
| Shared Palette Atlas + UI Icons + Fonts | ~1.5 MB |
| Low-Poly `.glb` Models (Characters, Props, Trees, Wildlife, 5 Region Terrain Meshes) | ~18 – 26 MB |
| Ambient Loops, Music Stems & Stylized SFX (OGG Vorbis / M4A) | ~14 – 20 MB |
| **Total Game Payload (`dist/`)** | **~35 – 48 MB** |

| Distribution Artifact | Platform | Estimated Download Size | Estimated Installed Footprint |
|---|---|---:|---:|
| `The-Sundered-Compass_Setup.exe` (NSIS) | Windows x64 (Tauri v2) | **~40 – 54 MB** | ~90 – 115 MB |
| `The-Sundered-Compass.msi` (WiX) | Windows x64 (Tauri v2) | **~42 – 56 MB** | ~90 – 115 MB |
| `The-Sundered-Compass.apk` (Universal ARM64) | Android (Capacitor) | **~44 – 60 MB** | ~95 – 125 MB |

*(Tauri v2 leverages the OS-provided Microsoft Edge WebView2 runtime on Windows, and Capacitor uses Android System WebView—avoiding the 120+ MB Chromium bloat of Electron.)*

---

## 10. Packaging & Delivery Architecture

```
projects/sundered-compass/
├── docs/                      # Design specs & Art Bible (this folder)
│   ├── game-specs.md
│   └── art-bible.md
├── public/
│   └── assets/
│       ├── palettes/          # Shared 256x256 flat-color atlas PNGs
│       ├── models/            # Exported .glb meshes (characters, props, fauna, maps)
│       └── audio/             # Compressed regional music & SFX
├── src/
│   ├── data/                  # Authoritative game data (avatars.json, maps.json, quests.json)
│   ├── core/                  # Game loop, state store, save manager, quality preset controller
│   ├── rendering/             # Three.js renderer, flat-shaded lighting rigs, water & fog shaders
│   ├── world/                 # Region loader, terrain collider, instanced foliage, Waygate logic
│   ├── entities/              # Wayfarer controller, shared rig animator, NPCs, wildlife AI, Skiff
│   ├── quests/                # Quest engine, progression validator (strict 100% map unlock), hints
│   ├── ui/                    # Responsive HUD, PC prompts, Android virtual controls, Journal & Map
│   ├── audio/                 # Web Audio manager, dynamic biome crossfades, SFX triggers
│   ├── platform/              # Runtime adapter (Web vs Tauri v2 vs Capacitor)
│   └── main.ts                # Entry point
├── src-tauri/                 # Tauri v2 Windows shell (.exe NSIS & .msi WiX installers)
│   ├── tauri.conf.json
│   └── src/main.rs            # Native fullscreen, local save path, clean exit IPC
├── android/                   # Capacitor Android project (signed .apk / .aab pipeline)
├── website/                   # Standalone responsive download & showcase website
│   ├── index.html             # Hero diorama showcase, region map preview, Wayfarer cards
│   ├── styles.css             # Responsive palette-matched UI matching Briarhaven colors
│   ├── app.js                 # OS auto-detection (Windows vs Android CTA), checksum copy
│   └── downloads/             # Release binaries & SHA256SUMS.txt manifest
├── package.json
├── vite.config.ts
└── capacitor.config.ts
```

### 10.1 Build & Release Pipeline
1. **Core Web Bundle (`npm run build`):** Vite compiles TypeScript, bundles Three.js with tree-shaking, copies `public/assets/`, and outputs deterministic hashed files to `dist/`.
2. **Windows Installer (`npm run tauri:build`):** Tauri v2 embeds `dist/` into the Rust desktop binary and generates both NSIS `.exe` and WiX `.msi` installers in `src-tauri/target/release/bundle/`.
3. **Android Installer (`npm run cap:sync && npm run android:apk`):** Capacitor syncs `dist/` into `android/app/src/main/assets/public/`, configures landscape orientation + fullscreen immersive mode + Haptics/Filesystem plugins, and Gradle builds a release-signed `.apk`.
4. **Download Website (`website/`):** A lightweight, zero-framework (or Vite-built) responsive site deployable statically. Automatically highlights the visitor's platform (Windows `.exe`/`.msi` or Android `.apk`), displays the Mid/High visual comparison & system specs, lists SHA-256 verification hashes, and provides clear Android sideload / Windows SmartScreen install guides.

---

## 11. Save Data & Persistence Schema

Saves persist automatically on every quest objective update, Waygate activation, or settings change (`localStorage` on Web, Tauri AppData JSON on Windows, Capacitor Preferences/Filesystem on Android):

```json
{
  "saveVersion": 1,
  "avatarId": "scout",
  "cosmetics": {
    "tintId": "tint_briarhaven_crimson",
    "hatId": "hat_wayfarer_brim",
    "backpackId": "pack_canvas_trail"
  },
  "currentMapId": "map_01_briarhaven",
  "unlockedMapIds": ["map_01_briarhaven"],
  "unlockedSealIds": [],
  "completedQuestIds": [],
  "activeQuestProgress": {},
  "settings": {
    "graphicsQuality": "high",
    "musicVolume": 0.75,
    "sfxVolume": 0.85,
    "cameraSensitivity": 1.0,
    "invertY": false,
    "autoRecenterCamera": true,
    "androidBatteryCap30": false
  }
}
```
