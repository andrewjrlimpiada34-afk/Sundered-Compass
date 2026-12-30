import { GRAPHICS_PRESETS } from '../rendering/graphics.js';
import { AvatarPreviewRenderer } from './avatarPreview.js';
import { TouchLayoutEditor } from './touchLayoutEditor.js';
import { resolveContextualVerb, stripMobileKeyHints } from './interactVerbs.js';
import { renderIcon, renderCompassDialSvg } from './icons.js';
import driftLoreData from '../data/driftLore.json' with { type: 'json' };

const CARDINAL_LABELS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/**
 * Low-Poly Stylized UI Manager for The Sundered Compass.
 * Renders & manages:
 *   - Title Screen (with live Mid/High graphics toggle)
 *   - Avatar Selector (with live rotating 3D Wayfarer preview, swatches, hats, backpacks & perk card)
 *   - World Map Progression Screen (5 regions, strict 100% sequential Seal locks)
 *   - Minimal Playable HUD (quest badge, mini-compass, interaction prompt, conditional gauges, FPS pill)
 *   - Pause / Settings Modal (Mid/High live switch, audio sliders, touch toggle, FPS toggle, save/reset)
 *   - Android / Mobile Touch Controls Overlay
 */
export class UIManager {
  constructor(
    rootEl,
    state,
    input,
    {
      onEmbark,
      onSelectMap,
      onInteractClick,
      onAttackClick,
      onAbilityClick,
      onPreviewVoice,
      onOpenWaystones,
      onTravelWaystone,
      onReplayFinale,
      sfx,
    } = {}
  ) {
    this.root = rootEl;
    this.state = state;
    this.input = input;
    this.onEmbark = onEmbark;
    this.onSelectMap = onSelectMap;
    this.onInteractClick = onInteractClick;
    this.onAttackClick = onAttackClick;
    this.onAbilityClick = onAbilityClick;
    this.onPreviewVoice = onPreviewVoice;
    this.onOpenWaystones = onOpenWaystones;
    this.onTravelWaystone = onTravelWaystone;
    this.onReplayFinale = onReplayFinale;
    this.sfx = sfx || null;

    this._journalTab = 'quests'; // 'quests' | 'lore' | 'epilogue'
    this._journalRegionId = null;
    this._settingsTab = 'display'; // 'display' | 'audio' | 'controls' | 'wayfarer' | 'system'
    this._savedMasterBeforeMute = 0.85;
    this._resetArmedUntil = 0;

    this.avatarPreview = null;
    this._buildDom();
    this._bindState();
    this.refreshAll();
  }

  _buildDom() {
    this.root.innerHTML = `
      <!-- 1. TITLE SCREEN -->
      <section id="screen-title" class="screen-title">
        <div class="title-top">
          <div class="title-brand">
            <span class="title-kicker">Orelia · Low-Poly 3D Adventure</span>
            <h1 class="title-heading">The Sundered Compass</h1>
            <p class="title-subtitle">
              Mend the five Waygate Seals of Orelia and calm The Drift.
            </p>
          </div>
          <div class="panel title-quick-quality">
            <span>Graphics</span>
            <div class="segmented" data-quality-group="title">
              <button type="button" data-quality="mid">Mid</button>
              <button type="button" data-quality="high">High</button>
            </div>
          </div>
        </div>

        <div class="title-bottom">
          <div id="title-wayfarer-chip" class="panel title-wayfarer-chip"></div>
          <div class="title-actions">
            <button id="btn-title-play" class="btn btn-primary btn-with-icon" type="button">
              ${renderIcon('play', { size: 18 })}
              <span id="btn-title-play-text">Play Adventure</span>
            </button>
            <button id="btn-title-avatar" class="btn btn-with-icon" type="button">
              ${renderIcon('bag', { size: 18 })}
              <span>Wayfarer &amp; Cosmetics</span>
            </button>
            <button id="btn-title-worldmap" class="btn btn-with-icon" type="button">
              ${renderIcon('map', { size: 18 })}
              <span>World Map</span>
            </button>
            <button id="btn-title-settings" class="btn btn-ghost btn-with-icon" type="button">
              ${renderIcon('settings', { size: 18 })}
              <span>Settings</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 2. AVATAR SELECTOR -->
      <section id="screen-avatar" class="screen-modal hidden">
        <div class="panel avatar-shell">
          <div class="avatar-preview-col">
            <div class="avatar-canvas-wrap">
              <canvas id="avatar-preview-canvas"></canvas>
              <span class="avatar-canvas-hint">Drag to rotate Wayfarer</span>
            </div>
            <div id="avatar-perk-card" class="perk-card"></div>
          </div>

          <div class="avatar-config-col">
            <div class="modal-header">
              <h2 class="modal-title-icon">${renderIcon('bag', { size: 24, framed: true })}<span>Choose Your Wayfarer</span></h2>
              <button id="btn-avatar-back" class="btn btn-ghost btn-sm btn-with-icon" type="button">${renderIcon('back', { size: 15 })}<span>Back</span></button>
            </div>

            <div id="wayfarer-grid" class="wayfarer-grid"></div>

            <div class="cosmetic-section">
              <h3>Outfit Color Swatch</h3>
              <div id="tint-swatches" class="swatch-row"></div>
            </div>

            <div class="cosmetic-section">
              <h3>Headgear</h3>
              <div id="hat-chips" class="chip-row"></div>
            </div>

            <div class="cosmetic-section">
              <h3>Backpack</h3>
              <div id="pack-chips" class="chip-row"></div>
            </div>

            <div class="avatar-footer">
              <button id="btn-avatar-embark" class="btn btn-primary btn-with-icon" type="button">${renderIcon('play', { size: 17 })}<span>Confirm &amp; Enter Briarhaven</span></button>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. WORLD MAP PROGRESSION -->
      <section id="screen-worldmap" class="screen-modal hidden">
        <div class="panel worldmap-shell">
          <div class="modal-header">
            <h2 class="modal-title-icon">${renderIcon('map', { size: 24, framed: true })}<span>World Map &amp; Waygate Seals</span></h2>
            <button id="btn-worldmap-close" class="btn btn-ghost btn-sm btn-with-icon" type="button">${renderIcon('close', { size: 14 })}<span>Close</span></button>
          </div>
          <div class="worldmap-rule">
            Strict Progression Rule: Complete <strong>100% of quests</strong> in a region and claim its
            <strong>Waygate Seal</strong> to lift the Drift Mist locking the next region.
          </div>
          <div id="region-list" class="region-list"></div>
        </div>
      </section>

      <!-- 4. PLAYABLE HUD -->
      <section id="hud-layer" class="hud-layer hidden">
        <div class="hud-top">
          <div id="hud-quest-badge" class="panel hud-quest-badge" title="Click or press Tab for Quest Log">
            <div class="hud-quest-ico">${renderIcon('quest', { size: 28, framed: true })}</div>
            <div class="hud-quest-copy">
              <div id="hud-quest-kicker" class="q-kicker">Active Quest · Tab</div>
              <div id="hud-quest-title" class="q-title">First Bearing</div>
              <div id="hud-quest-sub" class="q-sub">0 / 3 · Briarhaven Town</div>
            </div>
          </div>

          <!-- Redesigned Live-Rotating Faceted Sundered Compass HUD -->
          <button id="hud-compass" class="panel hud-compass" type="button" title="Tap or press Q for Compass Pulse">
            <div class="compass-dial-wrap">${renderCompassDialSvg()}</div>
            <div class="compass-meta-col">
              <div class="compass-strip">
                <span id="compass-left" class="compass-side">NW</span>
                <span id="compass-center" class="compass-heading-pill">N · 0°</span>
                <span id="compass-right" class="compass-side">NE</span>
              </div>
              <div class="compass-sub-row">
                <span id="compass-obj-tag" class="compass-obj-tag hidden">★ Objective</span>
                <span id="compass-weather-chip" class="compass-weather-chip">
                  <span id="compass-weather-icon">${renderIcon('weather_day', { size: 13 })}</span>
                  <span id="compass-weather-text">10:00</span>
                </span>
              </div>
            </div>
          </button>

          <div class="hud-top-right">
            <div id="hud-fps-pill" class="panel fps-pill hidden">60 FPS</div>
            <button id="btn-hud-waystones" class="hud-icon-btn hidden" type="button" title="Waystone Fast Travel (T)">
              ${renderIcon('waystone', { size: 18 })}
              <span class="hud-btn-label">Warp</span>
            </button>
            <button id="btn-hud-quality" class="hud-icon-btn" type="button" title="Toggle Mid / High Graphics">
              <span id="hud-quality-icon">${renderIcon('gfx_high', { size: 18 })}</span>
              <span id="hud-quality-label" class="hud-btn-label">High</span>
            </button>
            <button id="btn-hud-audio" class="hud-icon-btn hud-icon-only" type="button" title="Mute / Unmute Audio" aria-label="Toggle Audio">
              <span id="hud-audio-icon">${renderIcon('audio', { size: 20 })}</span>
            </button>
            <button id="btn-hud-map" class="hud-icon-btn" type="button" title="World Map (M)">
              ${renderIcon('map', { size: 18 })}
              <span class="hud-btn-label">Map</span>
            </button>
            <button id="btn-hud-pause" class="hud-icon-btn hud-pause-tile" type="button" title="Pause &amp; Settings (Esc)" aria-label="Pause Menu">
              ${renderIcon('pause', { size: 20 })}
              <span class="hud-btn-label">Menu</span>
            </button>
          </div>
        </div>

        <!-- Centered Smooth Popup Quest / Journal Modal (Backdrop, Zero Controller Overlap) -->
        <section id="quest-drawer" class="screen-modal modal-animated hidden" role="dialog" aria-modal="true" aria-label="Wayfarer Journal">
          <div class="panel quest-modal-shell">
            <div class="modal-header">
              <h2 class="modal-title-icon" style="font-size:1.15rem;">${renderIcon('quest', { size: 22, framed: true })}<span>Wayfarer Journal</span></h2>
              <button id="btn-quest-close" class="btn btn-ghost btn-sm btn-with-icon" type="button">${renderIcon('close', { size: 13 })}<span>Close</span></button>
            </div>
            <div id="journal-tabs" class="segmented journal-tabs">
              <button type="button" data-jtab="quests" class="active">Quests</button>
              <button type="button" data-jtab="lore">Drift Lore</button>
              <button type="button" data-jtab="epilogue">Epilogue</button>
            </div>
            <div id="journal-region-bar" class="journal-region-bar"></div>
            <div id="quest-drawer-list" class="quest-modal-list"></div>
          </div>
        </section>

        <!-- Floating Voiced Hero Ability Callout Banner -->
        <div id="hud-callout-banner" class="hud-callout-banner hidden">TEMPEST DASH!</div>

        <div class="hud-bottom-center">
          <div id="hud-interact-prompt" class="panel interact-prompt hidden">
            <span id="hud-interact-key" class="interact-key">E</span>
            <div class="interact-text">
              <strong id="hud-interact-label">Interact</strong>
              <span id="hud-interact-sub">Press E or Tap</span>
            </div>
          </div>

          <div class="gauge-stack">
            <div id="gauge-hp" class="gauge-pill">
              <span class="gauge-label">HP</span>
              <div class="gauge-track"><div id="gauge-hp-fill" class="gauge-fill hp" style="width:100%"></div></div>
            </div>
            <div id="gauge-stamina" class="gauge-pill">
              <span class="gauge-label">STM</span>
              <div class="gauge-track"><div id="gauge-stamina-fill" class="gauge-fill" style="width:100%"></div></div>
            </div>
            <div id="gauge-warmth" class="gauge-pill hidden">
              <span class="gauge-label">WRM</span>
              <div class="gauge-track"><div id="gauge-warmth-fill" class="gauge-fill warmth" style="width:100%"></div></div>
            </div>
            <div id="gauge-tide" class="gauge-pill tide-pill hidden">
              <span id="gauge-tide-text" class="gauge-label" style="width:100%;text-align:center;color:var(--aqua-bright);">LOW TIDE</span>
            </div>
            <div id="gauge-oxygen" class="gauge-pill hidden">
              <span class="gauge-label">O2</span>
              <div class="gauge-track"><div id="gauge-oxygen-fill" class="gauge-fill oxygen" style="width:100%"></div></div>
            </div>
            <button id="btn-hud-lamp" class="gauge-pill lamp-pill hidden" type="button" title="Toggle Headlamp (L)">
              <span id="hud-lamp-text" class="gauge-label" style="width:100%;text-align:center;color:var(--gold);">☀ LAMP: BRIGHT</span>
            </button>
          </div>
        </div>

        <!-- Desktop Bottom-Right Weapon & Signature Ability Dock (auto-hidden when Touch Controls show) -->
        <div id="hud-combat-dock" class="hud-combat-dock">
          <button id="btn-hud-attack" class="combat-dock-btn" type="button" title="Basic Attack (F or Click)">
            <span class="dock-key">F</span>
            <span id="hud-attack-ico" class="dock-ico">${renderIcon('weapon_daggers', { size: 24 })}</span>
            <span id="hud-attack-lbl" class="dock-lbl">Daggers</span>
          </button>
          <button id="btn-hud-ability" class="combat-dock-btn ability-dock-btn" type="button" title="Active Ability (R)">
            <span class="dock-key">R</span>
            <span id="hud-ability-ico" class="dock-ico">${renderIcon('ability_tempest', { size: 26 })}</span>
            <span id="hud-ability-lbl" class="dock-lbl">Tempest</span>
            <span id="hud-ability-cd-mask" class="ability-cd-mask hidden">
              <span id="hud-ability-cd-text">7.0s</span>
            </span>
          </button>
        </div>
      </section>

      <!-- 5. ANDROID / TOUCH CONTROLS OVERLAY (Customizable Positions & Faceted Hero Icons) -->
      <section id="touch-overlay" class="touch-overlay hidden">
        <div id="touch-orbit-zone" class="touch-orbit-zone" aria-label="Camera Orbit Drag Zone"></div>

        <div id="touch-stick-zone" class="touch-stick-zone custom-touch-ctrl" data-cid="stick" aria-label="Movement Thumbstick">
          <div id="touch-stick-base" class="touch-stick-base">
            <div id="touch-stick-knob" class="touch-stick-knob"></div>
          </div>
        </div>

        <button id="touch-btn-attack" class="touch-btn primary attack-btn custom-touch-ctrl" data-cid="attack" type="button" aria-label="Basic Weapon Attack">
          <span id="touch-attack-ico" class="tb-ico">${renderIcon('weapon_daggers', { size: 24 })}</span>
          <span class="tb-lbl">ATK</span>
        </button>
        <button id="touch-btn-ability" class="touch-btn ability-btn custom-touch-ctrl" data-cid="ability" type="button" aria-label="Hero Signature Ability">
          <span id="touch-ability-ico" class="tb-ico">${renderIcon('ability_tempest', { size: 24 })}</span>
          <span id="touch-ability-lbl" class="tb-lbl">SKILL</span>
          <span id="touch-ability-cd" class="ability-cd-mask hidden">
            <span id="touch-ability-cd-text">7s</span>
          </span>
        </button>
        <button id="touch-btn-quest" class="touch-btn custom-touch-ctrl" data-cid="quest" type="button" aria-label="Quest Journal">
          <span class="tb-ico">${renderIcon('bag', { size: 22 })}</span>
          <span class="tb-lbl">QUEST</span>
        </button>
        <button id="touch-btn-sprint" class="touch-btn custom-touch-ctrl" data-cid="sprint" type="button" aria-label="Sprint">
          <span class="tb-ico">${renderIcon('sprint', { size: 22 })}</span>
          <span class="tb-lbl">SPRINT</span>
        </button>
        <button id="touch-btn-interact" class="touch-btn primary custom-touch-ctrl tone-idle" data-cid="interact" type="button" aria-label="Interact">
          <span id="touch-interact-ico" class="tb-ico">${renderIcon('use', { size: 24 })}</span>
          <span id="touch-interact-lbl" class="tb-lbl">USE</span>
        </button>
        <button id="touch-btn-jump" class="touch-btn custom-touch-ctrl" data-cid="jump" type="button" aria-label="Jump">
          <span id="touch-jump-ico" class="tb-ico">${renderIcon('jump', { size: 22 })}</span>
          <span id="touch-jump-lbl" class="tb-lbl">JUMP</span>
        </button>
        <button id="touch-btn-dive" class="touch-btn custom-touch-ctrl hidden" data-cid="dive" type="button" aria-label="Dive Down">
          <span class="tb-ico">${renderIcon('dive', { size: 22 })}</span>
          <span class="tb-lbl">DIVE</span>
        </button>
        <button id="touch-btn-lamp" class="touch-btn custom-touch-ctrl hidden" data-cid="lamp" type="button" aria-label="Headlamp">
          <span id="touch-lamp-ico" class="tb-ico">${renderIcon('lamp_bright', { size: 22 })}</span>
          <span class="tb-lbl">LAMP</span>
        </button>
      </section>

      <!-- 6. NPC DIALOGUE -->
      <div id="dialogue-box" class="panel dialogue-box hidden">
        <div>
          <span id="dialogue-speaker" class="dialogue-speaker"></span>
          <span id="dialogue-role" class="dialogue-role"></span>
        </div>
        <p id="dialogue-text" class="dialogue-text"></p>
        <div class="dialogue-footer">
          <button id="btn-dialogue-close" class="btn btn-gold btn-sm" type="button">Continue</button>
        </div>
      </div>

      <!-- 7. TOAST NOTIFICATION -->
      <div id="toast-banner" class="panel toast-banner hidden"></div>

      <!-- 7b. DAWNBREAK SEAL UNLOCKED CEREMONY -->
      <section id="modal-seal-ceremony" class="screen-modal hidden">
        <div class="panel ceremony-shell">
          <span class="ceremony-badge">★ Waygate Seal Awakened</span>
          <h2 id="ceremony-title" style="font-family:var(--font-display);font-size:1.5rem;color:var(--gold);">
            Dawnbreak Seal Restored!
          </h2>
          <p id="ceremony-body" class="chime-desc">
            You recovered the Town Shard and lifted the Drift Mist guarding Ironpeak Ridge. Progress saved!
          </p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
            <button id="btn-ceremony-worldmap" class="btn btn-primary" type="button">Open World Map</button>
            <button id="btn-ceremony-stay" class="btn btn-ghost" type="button">Keep Exploring</button>
          </div>
        </div>
      </section>

      <!-- 7c. WAYSTONE FAST TRAVEL MODAL (Map 5) -->
      <section id="modal-waystones" class="screen-modal hidden">
        <div class="panel waystone-shell">
          <div class="modal-header">
            <h2>✦ Waystone Fast Travel</h2>
            <button id="btn-waystones-close" class="btn btn-ghost btn-sm" type="button">Close</button>
          </div>
          <p class="chime-desc" style="text-align:left;">
            Warp instantaneously between activated Waystone beacons across The Convergent Reach.
          </p>
          <div id="waystone-list" class="waystone-list"></div>
        </div>
      </section>

      <!-- 7d. GRAND SANCTUM FINALE, CREDITS & FREE-ROAM EPILOGUE -->
      <section id="modal-finale-credits" class="screen-modal hidden">
        <div class="panel finale-shell">
          <span class="ceremony-badge">★ Fifth Seal Restored · True North Awakened</span>
          <h2 class="finale-title">The Sundered Compass Reassembled</h2>
          <p id="finale-summary" class="chime-desc"></p>

          <div class="finale-credits-box">
            <div class="credits-head">The Sundered Compass — Credits</div>
            <div class="credits-row"><span>Game Design &amp; World of Orelia</span><strong>Antigravity &amp; Wayfarer Studio</strong></div>
            <div class="credits-row"><span>Flat-Shaded Low-Poly 3D Assets</span><strong>Headless Blender 5.2 Pipeline (94 GLBs)</strong></div>
            <div class="credits-row"><span>Real-Time WebGL2 Engine</span><strong>Vite + Three.js (Mid &amp; High Presets)</strong></div>
            <div class="credits-row"><span>Spatial Environmental Audio</span><strong>Web Audio API 5-Biome Soundscape</strong></div>
            <div class="credits-row"><span>Free-Roam Epilogue Unlocked</span><strong>All Avatars, Cosmetics &amp; 60 Quests</strong></div>
          </div>

          <div class="finale-actions">
            <button id="btn-finale-freeroam" class="btn btn-primary" type="button">Enter Free-Roam Epilogue</button>
            <button id="btn-finale-journal" class="btn" type="button">Open Journal &amp; Lore</button>
            <button id="btn-finale-avatar" class="btn btn-ghost" type="button">Wayfarer &amp; Cosmetics</button>
          </div>
        </div>
      </section>

      <!-- 8. ENHANCED 5-TAB TWO-COLUMN PAUSE / SETTINGS MODAL -->
      <section id="screen-pause" class="screen-modal modal-animated hidden">
        <div class="panel settings-shell">
          <div class="modal-header settings-header">
            <h2 class="modal-title-icon">
              ${renderIcon('pause', { size: 24, framed: true })}
              <span id="pause-modal-title">Pause &amp; Settings</span>
            </h2>
            <button id="btn-pause-resume" class="btn btn-primary btn-sm btn-with-icon" type="button">
              ${renderIcon('resume', { size: 15 })}
              <span id="btn-pause-resume-text">Resume</span>
            </button>
          </div>

          <!-- Organized 5-Tab Bar with Faceted Low-Poly Icons -->
          <div id="settings-tabs" class="settings-tabs" role="tablist" aria-label="Settings Categories">
            <button type="button" role="tab" class="settings-tab active" data-stab="display">
              ${renderIcon('display', { size: 18 })}
              <span>Display</span>
            </button>
            <button type="button" role="tab" class="settings-tab" data-stab="audio">
              ${renderIcon('audio', { size: 18 })}
              <span>Audio</span>
            </button>
            <button type="button" role="tab" class="settings-tab" data-stab="controls">
              ${renderIcon('controls', { size: 18 })}
              <span>Controls</span>
            </button>
            <button type="button" role="tab" class="settings-tab" data-stab="wayfarer">
              ${renderIcon('bag', { size: 18 })}
              <span>Wayfarer</span>
            </button>
            <button type="button" role="tab" class="settings-tab" data-stab="system">
              ${renderIcon('system', { size: 18 })}
              <span>System</span>
            </button>
          </div>

          <div class="settings-body">
            <!-- TAB 1: DISPLAY & WORLD PHYSICS -->
            <div class="settings-pane" data-stab-pane="display">
              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Graphics Preset</span>
                  <span id="settings-gfx-desc" class="setting-sub"></span>
                </div>
                <div class="setting-control">
                  <div class="segmented" data-quality-group="pause">
                    <button type="button" data-quality="mid">Mid</button>
                    <button type="button" data-quality="high">High</button>
                  </div>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Atmosphere &amp; Time</span>
                  <span class="setting-sub">Day/Night solar arc, wind rain &amp; thunder</span>
                </div>
                <div class="setting-control">
                  <div class="segmented segmented-compact" id="atmosphere-mode-group">
                    <button type="button" data-atmo="auto">Auto</button>
                    <button type="button" data-atmo="day">Day</button>
                    <button type="button" data-atmo="dusk">Dusk</button>
                    <button type="button" data-atmo="night">Night</button>
                    <button type="button" data-atmo="storm">Storm</button>
                  </div>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">FPS Readout</span>
                  <span class="setting-sub">Lightweight HUD framerate counter</span>
                </div>
                <div class="setting-control">
                  <div class="segmented" id="fps-mode-group">
                    <button type="button" data-fps="off">Off</button>
                    <button type="button" data-fps="on">On</button>
                  </div>
                </div>
              </div>
            </div>

            <!-- TAB 2: AUDIO -->
            <div class="settings-pane hidden" data-stab-pane="audio">
              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Master Volume</span>
                  <span class="setting-sub">Overall game loudness</span>
                </div>
                <div class="setting-control setting-slider-wrap">
                  <input id="slider-master" class="faceted-slider" type="range" min="0" max="100" value="85" />
                  <span id="val-master" class="setting-val-pill">85%</span>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Environment / Ambience</span>
                  <span class="setting-sub">Wind, brooks, rain, thunder &amp; wildlife</span>
                </div>
                <div class="setting-control setting-slider-wrap">
                  <input id="slider-ambience" class="faceted-slider" type="range" min="0" max="100" value="75" />
                  <span id="val-ambience" class="setting-val-pill">75%</span>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">SFX Volume</span>
                  <span class="setting-sub">Footsteps, chimes, dialogue &amp; tools</span>
                </div>
                <div class="setting-control setting-slider-wrap">
                  <input id="slider-sfx" class="faceted-slider" type="range" min="0" max="100" value="85" />
                  <span id="val-sfx" class="setting-val-pill">85%</span>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Music Volume</span>
                  <span class="setting-sub">Gentle regional acoustic cues</span>
                </div>
                <div class="setting-control setting-slider-wrap">
                  <input id="slider-music" class="faceted-slider" type="range" min="0" max="100" value="65" />
                  <span id="val-music" class="setting-val-pill">65%</span>
                </div>
              </div>
            </div>

            <!-- TAB 3: CONTROLS -->
            <div class="settings-pane hidden" data-stab-pane="controls">
              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Touch Controls</span>
                  <span class="setting-sub">Auto-shows on Android &amp; touchscreens</span>
                </div>
                <div class="setting-control">
                  <div class="segmented" id="touch-mode-group">
                    <button type="button" data-touch="auto">Auto</button>
                    <button type="button" data-touch="on">On</button>
                    <button type="button" data-touch="off">Off</button>
                  </div>
                </div>
              </div>

              <div id="row-custom-touch" class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Custom Touch Layout</span>
                  <span class="setting-sub">Relocate &amp; resize Android buttons</span>
                </div>
                <div class="setting-control">
                  <button id="btn-customize-touch" class="btn btn-sm btn-with-icon" type="button">
                    ${renderIcon('controls', { size: 15 })}
                    <span>Customize</span>
                  </button>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Camera Sensitivity</span>
                  <span class="setting-sub">Orbit turn speed (mouse, touch, pad)</span>
                </div>
                <div class="setting-control setting-slider-wrap">
                  <input id="slider-sensitivity" class="faceted-slider" type="range" min="50" max="200" value="100" />
                  <span id="val-sensitivity" class="setting-val-pill">100%</span>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Invert Camera Y</span>
                  <span class="setting-sub">Flip vertical camera pitch drag</span>
                </div>
                <div class="setting-control">
                  <div class="segmented" id="inverty-mode-group">
                    <button type="button" data-inverty="off">Off</button>
                    <button type="button" data-inverty="on">On</button>
                  </div>
                </div>
              </div>
            </div>

            <!-- TAB 4: WAYFARER & BAG -->
            <div class="settings-pane hidden" data-stab-pane="wayfarer">
              <div id="pause-wayfarer-summary" class="pause-wayfarer-card"></div>

              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Wayfarer &amp; Cosmetics</span>
                  <span class="setting-sub">Switch class, outfit tint, hat &amp; pack</span>
                </div>
                <div class="setting-control">
                  <button id="btn-open-avatar-pause" class="btn btn-sm btn-with-icon" type="button">
                    ${renderIcon('bag', { size: 15 })}
                    <span>Open</span>
                  </button>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Wayfarer Journal &amp; Lore</span>
                  <span class="setting-sub">Inspect quests, seals &amp; Drift journals</span>
                </div>
                <div class="setting-control">
                  <button id="btn-open-journal-pause" class="btn btn-sm btn-with-icon" type="button">
                    ${renderIcon('quest', { size: 15 })}
                    <span>Journal</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- TAB 5: SYSTEM & SAVE -->
            <div class="settings-pane hidden" data-stab-pane="system">
              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Export Save Backup</span>
                  <span class="setting-sub">Download local progress as JSON</span>
                </div>
                <div class="setting-control">
                  <button id="btn-export-save" class="btn btn-ghost btn-sm btn-with-icon" type="button">
                    ${renderIcon('export', { size: 15 })}
                    <span>Export</span>
                  </button>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Import Save Backup</span>
                  <span class="setting-sub">Restore progress from a JSON file</span>
                </div>
                <div class="setting-control">
                  <button id="btn-import-save" class="btn btn-ghost btn-sm btn-with-icon" type="button">
                    ${renderIcon('import', { size: 15 })}
                    <span>Import</span>
                  </button>
                  <input id="input-import-save" type="file" accept=".json,application/json" class="hidden" />
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <span class="setting-label">Reset Local Save</span>
                  <span class="setting-sub">Start a fresh Orelia adventure</span>
                </div>
                <div class="setting-control">
                  <button id="btn-reset-save" class="btn btn-ghost btn-sm btn-with-icon btn-danger-outline" type="button">
                    ${renderIcon('reset', { size: 15 })}
                    <span id="btn-reset-save-text">Reset</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Strictly 2 bottom-most buttons: Save & Quit -->
          <div class="settings-footer-dual">
            <button id="btn-save-now" class="btn btn-with-icon" type="button">
              ${renderIcon('save', { size: 17 })}
              <span>Save</span>
            </button>
            <button id="btn-quit-game" class="btn btn-primary btn-with-icon" type="button">
              ${renderIcon('quit', { size: 17 })}
              <span id="btn-quit-game-text">Quit</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 9. SAVE AND QUIT CONFIRMATION MODAL (PC & Android) -->
      <section id="modal-confirm-quit" class="screen-modal modal-animated hidden" role="dialog" aria-modal="true" aria-labelledby="confirm-quit-title">
        <div class="panel confirm-quit-shell">
          <h2 id="confirm-quit-title" style="font-family:var(--font-display);font-size:1.35rem;color:var(--gold);">
            Save and Quit?
          </h2>
          <p class="chime-desc">
            Your progress will be saved and you will return to the Title Page.
          </p>
          <div class="confirm-quit-actions">
            <button id="btn-quit-yes" class="btn btn-primary" type="button">Yes</button>
            <button id="btn-quit-no" class="btn btn-ghost" type="button">No</button>
          </div>
        </div>
      </section>
    `;

    // Wire elements
    this.el = {
      title: this.root.querySelector('#screen-title'),
      avatar: this.root.querySelector('#screen-avatar'),
      worldmap: this.root.querySelector('#screen-worldmap'),
      hud: this.root.querySelector('#hud-layer'),
      touchOverlay: this.root.querySelector('#touch-overlay'),
      pause: this.root.querySelector('#screen-pause'),
      questDrawer: this.root.querySelector('#quest-drawer'),
      confirmQuit: this.root.querySelector('#modal-confirm-quit'),
      dialogueBox: this.root.querySelector('#dialogue-box'),
      toast: this.root.querySelector('#toast-banner'),
    };

    // Cached HUD DOM references + dirty cache (eliminates per-frame querySelector overhead on Android!)
    this._hud = {
      questKicker: this.root.querySelector('#hud-quest-kicker'),
      compassLeft: this.root.querySelector('#compass-left'),
      compassCenter: this.root.querySelector('#compass-center'),
      compassRight: this.root.querySelector('#compass-right'),
      compassObj: this.root.querySelector('#compass-obj-tag'),
      compassRoseNeedle: this.root.querySelector('#compass-rose-needle'),
      compassObjPip: this.root.querySelector('#compass-obj-pip'),
      compassWeatherIcon: this.root.querySelector('#compass-weather-icon'),
      compassWeatherText: this.root.querySelector('#compass-weather-text'),
      calloutBanner: this.root.querySelector('#hud-callout-banner'),
      gaugeHp: this.root.querySelector('#gauge-hp'),
      hpFill: this.root.querySelector('#gauge-hp-fill'),
      staminaFill: this.root.querySelector('#gauge-stamina-fill'),
      combatDock: this.root.querySelector('#hud-combat-dock'),
      hudAttackIco: this.root.querySelector('#hud-attack-ico'),
      hudAttackLbl: this.root.querySelector('#hud-attack-lbl'),
      hudAbilityIco: this.root.querySelector('#hud-ability-ico'),
      hudAbilityLbl: this.root.querySelector('#hud-ability-lbl'),
      hudAbilityCdMask: this.root.querySelector('#hud-ability-cd-mask'),
      hudAbilityCdText: this.root.querySelector('#hud-ability-cd-text'),
      btnWaystones: this.root.querySelector('#btn-hud-waystones'),
      gaugeWarmth: this.root.querySelector('#gauge-warmth'),
      warmthFill: this.root.querySelector('#gauge-warmth-fill'),
      gaugeTide: this.root.querySelector('#gauge-tide'),
      tideText: this.root.querySelector('#gauge-tide-text'),
      gaugeOxygen: this.root.querySelector('#gauge-oxygen'),
      oxygenFill: this.root.querySelector('#gauge-oxygen-fill'),
      btnLamp: this.root.querySelector('#btn-hud-lamp'),
      lampText: this.root.querySelector('#hud-lamp-text'),
      promptWrap: this.root.querySelector('#hud-interact-prompt'),
      promptKey: this.root.querySelector('#hud-interact-key'),
      promptLabel: this.root.querySelector('#hud-interact-label'),
      promptSub: this.root.querySelector('#hud-interact-sub'),
      fpsPill: this.root.querySelector('#hud-fps-pill'),
      touchAttack: this.root.querySelector('#touch-btn-attack'),
      touchAttackIco: this.root.querySelector('#touch-attack-ico'),
      touchAbility: this.root.querySelector('#touch-btn-ability'),
      touchAbilityIco: this.root.querySelector('#touch-ability-ico'),
      touchAbilityLbl: this.root.querySelector('#touch-ability-lbl'),
      touchAbilityCd: this.root.querySelector('#touch-ability-cd'),
      touchAbilityCdText: this.root.querySelector('#touch-ability-cd-text'),
      touchInteract: this.root.querySelector('#touch-btn-interact'),
      touchInteractIco: this.root.querySelector('#touch-interact-ico'),
      touchInteractLbl: this.root.querySelector('#touch-interact-lbl'),
      touchJump: this.root.querySelector('#touch-btn-jump'),
      touchJumpIco: this.root.querySelector('#touch-jump-ico'),
      touchJumpLbl: this.root.querySelector('#touch-jump-lbl'),
      touchDive: this.root.querySelector('#touch-btn-dive'),
      touchLamp: this.root.querySelector('#touch-btn-lamp'),
      touchLampIco: this.root.querySelector('#touch-lamp-ico'),
      touchControls: {
        stick: this.root.querySelector('#touch-stick-zone'),
        attack: this.root.querySelector('#touch-btn-attack'),
        ability: this.root.querySelector('#touch-btn-ability'),
        interact: this.root.querySelector('#touch-btn-interact'),
        jump: this.root.querySelector('#touch-btn-jump'),
        sprint: this.root.querySelector('#touch-btn-sprint'),
        quest: this.root.querySelector('#touch-btn-quest'),
        dive: this.root.querySelector('#touch-btn-dive'),
        lamp: this.root.querySelector('#touch-btn-lamp'),
      },
    };
    this._hudCache = {};

    // Bind live 3D preview canvas for Avatar Selector
    const previewCanvas = this.root.querySelector('#avatar-preview-canvas');
    this.avatarPreview = new AvatarPreviewRenderer(previewCanvas, this.state);

    // Bind Full-Screen Custom Touch Controls Editor
    this.touchEditor = new TouchLayoutEditor(this.root, this.state, {
      onClose: () => {
        this.applyTouchLayout();
        this._syncTouchOverlayVisibility();
      },
    });

    // Bind Touch Overlay to InputManager
    this.input.bindTouchOverlay({
      stickZone: this.root.querySelector('#touch-stick-zone'),
      stickBase: this.root.querySelector('#touch-stick-base'),
      stickKnob: this.root.querySelector('#touch-stick-knob'),
      orbitZone: this.root.querySelector('#touch-orbit-zone'),
      btnAttack: this.root.querySelector('#touch-btn-attack'),
      btnAbility: this.root.querySelector('#touch-btn-ability'),
      btnInteract: this.root.querySelector('#touch-btn-interact'),
      btnJump: this.root.querySelector('#touch-btn-jump'),
      btnSprint: this.root.querySelector('#touch-btn-sprint'),
      btnQuest: this.root.querySelector('#touch-btn-quest'),
      btnDive: this.root.querySelector('#touch-btn-dive'),
      btnLamp: this.root.querySelector('#touch-btn-lamp'),
    });

    this._bindDomEvents();
  }

  _bindDomEvents() {
    // Title screen buttons
    this.root.querySelector('#btn-title-play').addEventListener('click', () => {
      this.state.setScreen('playing');
      this.onEmbark?.();
    });
    this.root.querySelector('#btn-title-avatar').addEventListener('click', () => {
      this.state.setScreen('avatar');
    });
    this.root.querySelector('#btn-title-worldmap').addEventListener('click', () => {
      this.state.setScreen('worldmap');
    });
    this.root.querySelector('#btn-title-settings').addEventListener('click', () => {
      this._pauseReturnScreen = 'title';
      this.state.setScreen('paused');
    });

    // Avatar selector buttons
    this.root.querySelector('#btn-avatar-back').addEventListener('click', () => {
      this.state.setScreen(this._avatarReturnScreen || 'title');
    });
    this.root.querySelector('#btn-avatar-embark').addEventListener('click', () => {
      this.state.setScreen('playing');
      this.onEmbark?.();
    });

    // World map close
    this.root.querySelector('#btn-worldmap-close').addEventListener('click', () => {
      this.state.setScreen(this._mapReturnScreen || 'title');
    });

    // HUD buttons
    this.root.querySelector('#hud-quest-badge').addEventListener('click', () => {
      this.state.toggleQuestLog();
    });
    this.root.querySelector('#btn-quest-close').addEventListener('click', () => {
      this.state.toggleQuestLog(false);
    });
    // Clicking dimmed backdrop closes Quest Modal smoothly
    this.el.questDrawer.addEventListener('click', (e) => {
      if (e.target === this.el.questDrawer) this.state.toggleQuestLog(false);
    });
    this.el.confirmQuit.addEventListener('click', (e) => {
      if (e.target === this.el.confirmQuit) this.el.confirmQuit.classList.add('hidden');
    });
    this.root.querySelector('#btn-hud-map').addEventListener('click', () => {
      this._mapReturnScreen = 'playing';
      this.state.setScreen('worldmap');
    });
    this.root.querySelector('#btn-hud-waystones').addEventListener('click', () => {
      this.onOpenWaystones?.();
    });
    this.root.querySelector('#btn-waystones-close').addEventListener('click', () => {
      this.root.querySelector('#modal-waystones').classList.add('hidden');
      this._syncTouchOverlayVisibility();
    });
    this.root.querySelector('#btn-finale-freeroam').addEventListener('click', () => {
      this.root.querySelector('#modal-finale-credits').classList.add('hidden');
      this._syncTouchOverlayVisibility();
      this.state.showToast('Free-Roam Epilogue active! The Drift Mists have lifted brighter across Orelia.');
    });
    this.root.querySelector('#btn-finale-journal').addEventListener('click', () => {
      this.root.querySelector('#modal-finale-credits').classList.add('hidden');
      this._journalTab = 'lore';
      this.renderQuestHud();
      this.state.toggleQuestLog(true);
    });
    this.root.querySelector('#btn-finale-avatar').addEventListener('click', () => {
      this.root.querySelector('#modal-finale-credits').classList.add('hidden');
      this._avatarReturnScreen = 'playing';
      this.state.setScreen('avatar');
    });
    this.root.querySelectorAll('#journal-tabs [data-jtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._journalTab = btn.getAttribute('data-jtab');
        this.renderQuestHud();
      });
    });
    this.root.querySelector('#btn-hud-pause').addEventListener('click', () => {
      this._pauseReturnScreen = 'playing';
      this.state.setScreen('paused');
    });
    this.root.querySelector('#btn-hud-quality').addEventListener('click', () => {
      const next = this.state.data.settings.graphicsQuality === 'high' ? 'mid' : 'high';
      this.state.setGraphicsQuality(next);
      this.state.showToast(`Graphics Quality switched to ${GRAPHICS_PRESETS[next].label}`);
    });
    this.root.querySelector('#hud-compass').addEventListener('click', () => {
      this.input.triggerAction('pulse');
    });
    this.root.querySelector('#btn-hud-audio').addEventListener('click', () => {
      const cur = this.state.data.settings.masterVolume ?? 0.85;
      if (cur > 0.01) {
        this._savedMasterBeforeMute = cur;
        this.state.updateSettings({ masterVolume: 0 });
        this.state.showToast('Audio muted.');
      } else {
        this.state.updateSettings({ masterVolume: this._savedMasterBeforeMute || 0.85 });
        this.state.showToast('Audio restored.');
      }
    });
    this.root.querySelector('#hud-interact-prompt').addEventListener('click', () => {
      this.onInteractClick?.();
    });
    this.root.querySelector('#btn-hud-attack').addEventListener('click', () => {
      this.onAttackClick?.();
    });
    this.root.querySelector('#btn-hud-ability').addEventListener('click', () => {
      this.onAbilityClick?.();
    });
    this.root.querySelector('#btn-hud-lamp').addEventListener('click', () => {
      this.input.triggerAction('headlamp');
    });
    this.root.querySelector('#btn-dialogue-close').addEventListener('click', () => {
      this.state.setDialogue(null);
    });
    this.root.querySelector('#btn-ceremony-worldmap').addEventListener('click', () => {
      this.root.querySelector('#modal-seal-ceremony').classList.add('hidden');
      this._mapReturnScreen = 'playing';
      this.state.setScreen('worldmap');
    });
    this.root.querySelector('#btn-ceremony-stay').addEventListener('click', () => {
      this.root.querySelector('#modal-seal-ceremony').classList.add('hidden');
      this._syncTouchOverlayVisibility();
    });

    // All Mid/High graphics toggles (Title + Pause Settings)
    this.root.querySelectorAll('[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.getAttribute('data-quality');
        this.state.setGraphicsQuality(preset);
      });
    });

    // Subtle UI click sound on interactive buttons
    this.root.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || btn.disabled) return;
      const isBack = btn.id.includes('back') || btn.id.includes('close') || btn.id.includes('return');
      this.sfx?.playUiClick(isBack ? 'back' : 'click');
    });

    // Pause / Settings Tabs & Controls
    this.root.querySelectorAll('#settings-tabs [data-stab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._setSettingsTab(btn.getAttribute('data-stab'));
      });
    });
    this.root.querySelector('#btn-pause-resume').addEventListener('click', () => {
      this.state.setScreen(this._pauseReturnScreen || 'playing');
    });
    this.root.querySelector('#slider-master').addEventListener('input', (e) => {
      this.state.updateSettings({ masterVolume: Number(e.target.value) / 100 });
    });
    this.root.querySelector('#slider-ambience').addEventListener('input', (e) => {
      this.state.updateSettings({ ambienceVolume: Number(e.target.value) / 100 });
    });
    this.root.querySelector('#slider-sfx').addEventListener('input', (e) => {
      this.state.updateSettings({ sfxVolume: Number(e.target.value) / 100 });
    });
    this.root.querySelector('#slider-music').addEventListener('input', (e) => {
      this.state.updateSettings({ musicVolume: Number(e.target.value) / 100 });
    });
    this.root.querySelector('#slider-sensitivity').addEventListener('input', (e) => {
      this.state.updateSettings({ cameraSensitivity: Number(e.target.value) / 100 });
    });

    this.root.querySelectorAll('#atmosphere-mode-group [data-atmo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-atmo');
        this.state.updateSettings({ atmosphereMode: mode });
        const labels = {
          auto: 'Dynamic Day/Night & Weather Auto Cycle',
          day: 'Clear Sunlit Day',
          dusk: 'Golden Twilight Dusk',
          night: 'Starry Moonlit Night',
          storm: 'Rain & Thunderstorm Physics',
        };
        this.state.showToast(`Atmosphere: ${labels[mode] || mode}`);
      });
    });
    this.root.querySelectorAll('#touch-mode-group [data-touch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.updateSettings({ touchControlsMode: btn.getAttribute('data-touch') });
      });
    });
    this.root.querySelectorAll('#fps-mode-group [data-fps]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.updateSettings({ showFps: btn.getAttribute('data-fps') === 'on' });
      });
    });
    this.root.querySelectorAll('#inverty-mode-group [data-inverty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.updateSettings({ invertY: btn.getAttribute('data-inverty') === 'on' });
      });
    });
    this.root.querySelector('#btn-open-journal-pause').addEventListener('click', () => {
      this.state.setScreen('playing');
      this.state.toggleQuestLog(true);
    });

    this.root.querySelector('#btn-save-now').addEventListener('click', () => {
      this.state.save();
      this.state.showToast('Progress saved to local storage.');
    });
    this.root.querySelector('#btn-export-save').addEventListener('click', () => {
      const json = this.state.exportSaveJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sundered-compass-save-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.state.showToast('Save backup exported as JSON.');
    });
    const importInput = this.root.querySelector('#input-import-save');
    this.root.querySelector('#btn-import-save').addEventListener('click', () => {
      importInput.value = '';
      importInput.click();
    });
    importInput.addEventListener('change', async () => {
      const file = importInput.files?.[0];
      if (!file) return;
      const text = await file.text();
      const res = this.state.importSaveJson(text);
      if (res.ok) {
        this.state.showToast('Save backup imported successfully!');
        this.refreshAll();
      } else {
        this.state.showToast(res.error || 'Import failed.');
      }
    });
    this.root.querySelector('#btn-customize-touch').addEventListener('click', () => {
      this.touchEditor.open();
      this._syncTouchOverlayVisibility();
    });
    this.root.querySelector('#btn-open-avatar-pause').addEventListener('click', () => {
      this._avatarReturnScreen = this._pauseReturnScreen || 'playing';
      this.state.setScreen('avatar');
    });
    this.root.querySelector('#btn-reset-save').addEventListener('click', () => {
      const now = Date.now();
      const lbl = this.root.querySelector('#btn-reset-save-text');
      if (now > this._resetArmedUntil) {
        this._resetArmedUntil = now + 4500;
        if (lbl) lbl.textContent = 'Confirm?';
        this.state.showToast('Tap Reset again within 4s to confirm wiping save data.');
        return;
      }
      this._resetArmedUntil = 0;
      if (lbl) lbl.textContent = 'Reset';
      this.state.resetSave();
      this.state.showToast('Save data reset.');
    });
    this.root.querySelector('#btn-quit-game').addEventListener('click', () => {
      if (this._pauseReturnScreen === 'title') {
        this.state.setScreen('title');
      } else {
        this.el.confirmQuit.classList.remove('hidden');
      }
    });
    this.root.querySelector('#btn-quit-yes').addEventListener('click', () => {
      this.state.save();
      this.el.confirmQuit.classList.add('hidden');
      this.state.toggleQuestLog(false);
      this.state.setDialogue(null);
      this.state.showToast('Progress saved.');
      this.state.setScreen('title');
    });
    this.root.querySelector('#btn-quit-no').addEventListener('click', () => {
      this.el.confirmQuit.classList.add('hidden');
    });

    // Update touch controls visibility cleanly on viewport resize/orientation change
    window.addEventListener('resize', () => {
      this._syncTouchOverlayVisibility();
      if (this.state.runtime.screen === 'avatar') this.avatarPreview.resize();
    });
  }

  _bindState() {
    this.state.on('screen', () => this.refreshScreenVisibility());
    this.state.on('avatar', () => {
      this.renderTitleSummary();
      this.renderAvatarSelector();
      this.avatarPreview.syncAppearance();
    });
    this.state.on('cosmetics', () => {
      this.renderAvatarSelector();
      this.avatarPreview.syncAppearance();
    });
    this.state.on('settings', () => this.renderSettingsControls());
    this.state.on('touchLayout', () => this.applyTouchLayout());
    this.state.on('graphics', () => this.renderSettingsControls());
    this.state.on('quests', () => {
      this.renderQuestHud();
      this.renderWorldMap();
      this.renderTitleSummary();
    });
    this.state.on('map', () => {
      this._journalRegionId = null;
      this.renderQuestHud();
    });
    this.state.on('lore', () => this.renderQuestHud());
    this.state.on('epilogue', () => {
      this.renderQuestHud();
      this.renderTitleSummary();
      this.renderAvatarSelector();
    });
    this.state.on('questLog', (open) => {
      this.el.questDrawer.classList.toggle('hidden', !open);
      this._syncTouchOverlayVisibility();
    });
    this.state.on('dialogue', (dlg) => {
      if (!dlg) {
        this.el.dialogueBox.classList.add('hidden');
      } else {
        this.root.querySelector('#dialogue-speaker').textContent = dlg.speaker;
        this.root.querySelector('#dialogue-role').textContent = dlg.role || '';
        this.root.querySelector('#dialogue-text').textContent = dlg.text;
        this.el.dialogueBox.classList.remove('hidden');
      }
      this._syncTouchOverlayVisibility();
    });
    this.state.on('toast', (t) => {
      if (!t) {
        this.el.toast.classList.add('hidden');
      } else {
        this.el.toast.textContent = t.message;
        this.el.toast.classList.remove('hidden');
      }
    });
    this.state.on('hud', () => this.renderLiveHud());
  }

  refreshAll() {
    this.renderTitleSummary();
    this.renderAvatarSelector();
    this.renderWorldMap();
    this.renderSettingsControls();
    this.applyTouchLayout();
    this.renderQuestHud();
    this.refreshScreenVisibility();
  }

  applyTouchLayout() {
    const layout = this.state.getTouchLayout();
    const op = String(layout.opacity ?? 0.9);
    for (const [id, el] of Object.entries(this._hud.touchControls)) {
      const cfg = layout.controls[id];
      if (!el || !cfg) continue;
      el.style.left = `${cfg.xPct}%`;
      el.style.top = `${cfg.yPct}%`;
      el.style.transform = `translate3d(-50%, -50%, 0) scale(${cfg.scale})`;
      el.style.opacity = op;
    }
  }

  isBlockingOverlayOpen() {
    const checkOpen = (sel) => {
      const el = this.root.querySelector(sel);
      return Boolean(el && !el.classList.contains('hidden'));
    };
    return (
      this.state.runtime.questLogOpen ||
      Boolean(this.state.runtime.dialogue) ||
      Boolean(this.touchEditor?.isOpen) ||
      checkOpen('#modal-waystones') ||
      checkOpen('#modal-seal-ceremony') ||
      checkOpen('#modal-finale-credits') ||
      checkOpen('#modal-confirm-quit')
    );
  }

  refreshScreenVisibility() {
    const screen = this.state.runtime.screen;
    this.el.title.classList.toggle('hidden', screen !== 'title');
    this.el.avatar.classList.toggle('hidden', screen !== 'avatar');
    this.el.worldmap.classList.toggle('hidden', screen !== 'worldmap');
    this.el.hud.classList.toggle('hidden', screen !== 'playing');
    this.el.pause.classList.toggle('hidden', screen !== 'paused');
    if (screen !== 'paused') {
      this.el.confirmQuit.classList.add('hidden');
    }

    if (screen === 'avatar') {
      this.avatarPreview.syncAppearance().then(() => this.avatarPreview.start());
    } else {
      this.avatarPreview.stop();
    }

    if (screen === 'worldmap') {
      this.renderWorldMap();
    }

    if (screen === 'paused') {
      const fromTitle = this._pauseReturnScreen === 'title';
      this.root.querySelector('#pause-modal-title').textContent = fromTitle ? 'Settings' : 'Paused & Settings';
      const resumeTxt = this.root.querySelector('#btn-pause-resume-text');
      if (resumeTxt) resumeTxt.textContent = fromTitle ? 'Back' : 'Resume';
      const quitTxt = this.root.querySelector('#btn-quit-game-text');
      if (quitTxt) quitTxt.textContent = fromTitle ? 'Close' : 'Quit';
      this._resetArmedUntil = 0;
      const rstTxt = this.root.querySelector('#btn-reset-save-text');
      if (rstTxt) rstTxt.textContent = 'Reset';
      this.renderPauseWayfarerCard();
      this._setSettingsTab(this._settingsTab);
    }

    this._syncTouchOverlayVisibility();
  }

  _setSettingsTab(tabId = 'display') {
    this._settingsTab = tabId;
    this.root.querySelectorAll('#settings-tabs [data-stab]').forEach((btn) => {
      const active = btn.getAttribute('data-stab') === tabId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    this.root.querySelectorAll('.settings-pane[data-stab-pane]').forEach((pane) => {
      pane.classList.toggle('hidden', pane.getAttribute('data-stab-pane') !== tabId);
    });
  }

  renderPauseWayfarerCard() {
    const el = this.root.querySelector('#pause-wayfarer-summary');
    if (!el) return;
    const av = this.state.getAvatar();
    const map = this.state.getMap();
    const totalDone = this.state.data.completedQuestIds.length;
    const totalQ = this.state.questsData.quests.length;
    const seals = this.state.data.unlockedSealIds.length;
    const shards = this.state.data.inventory.compassShards || 0;
    el.innerHTML = `
      <div class="pw-icon">${renderIcon('bag', { size: 42, framed: true })}</div>
      <div class="pw-info">
        <div class="pw-name">${av.name} <span class="wf-badge">${av.classTitle}</span></div>
        <div class="pw-perk">${av.perk.name} · ${map.name}</div>
        <div class="pw-stats">Seals: <strong>${seals}/5</strong> · Shards: <strong>${shards}</strong> · Quests: <strong>${totalDone}/${totalQ}</strong></div>
      </div>
    `;
  }

  _syncTouchOverlayVisibility() {
    const isTouch = this.state.shouldShowTouchControls();
    const show =
      this.state.runtime.screen === 'playing' &&
      isTouch &&
      !this.isBlockingOverlayOpen();
    this.el.touchOverlay.classList.toggle('hidden', !show);

    // Strip PC keyboard badges ('E', '· Tab') automatically when playing on touch/Android
    this._hud.promptKey.classList.toggle('hidden', isTouch);
    if (this._hud.combatDock) {
      this._hud.combatDock.classList.toggle('hidden', isTouch);
    }
    const kickerText = isTouch ? 'Active Quest' : 'Active Quest · Tab';
    if (this._hud.questKicker.textContent !== kickerText) {
      this._hud.questKicker.textContent = kickerText;
    }

    // Show Customize Touch Layout button whenever Touch Controls are enabled/auto
    const customRow = this.root.querySelector('#row-custom-touch');
    if (customRow) {
      customRow.classList.toggle('hidden', this.state.data.settings.touchControlsMode === 'off');
    }

    // Toggle mobile performance CSS class (disables expensive live-HUD backdrop-filter blur on Android)
    document.body.classList.toggle(
      'mobile-perf',
      isTouch || this.state.data.settings.graphicsQuality === 'mid'
    );
  }

  renderTitleSummary() {
    const av = this.state.getAvatar();
    const map = this.state.getMap();
    const prog = this.state.getMapProgress(map.id);
    const playTxt = this.root.querySelector('#btn-title-play-text');
    if (playTxt) playTxt.textContent = this.state.hasExistingSave ? 'Continue Adventure' : 'Play Adventure';
    const epilogueBadge = this.state.data.epilogueUnlocked ? ' · ★ Free-Roam Epilogue' : '';
    this.root.querySelector('#title-wayfarer-chip').innerHTML = `
      <div>Wayfarer: <strong>${av.name} (${av.classTitle})</strong>${epilogueBadge}</div>
      <div>Region: <strong>${map.name}</strong> · ${prog.completed}/${prog.total} Quests · ${this.state.data.unlockedSealIds.length}/5 Seals</div>
    `;
  }

  renderAvatarSelector() {
    const selectedAvatar = this.state.getAvatar();
    const cosmetics = this.state.data.cosmetics;

    // Passive Perk + Basic Weapon + Signature Active Ability Card (with Voice Preview!)
    const ab = selectedAvatar.ability;
    const atk = selectedAvatar.basicAttack;
    const epTag = this.state.data.epilogueUnlocked
      ? '<div style="margin-top:6px;font-size:0.72rem;color:var(--gold);font-weight:800;">★ Free-Roam Epilogue: All Cosmetics Unlocked!</div>'
      : '';
    const cardEl = this.root.querySelector('#avatar-perk-card');
    cardEl.innerHTML = `
      <div class="perk-head-row">
        <h4>${selectedAvatar.name} · ${selectedAvatar.classTitle}</h4>
        <button id="btn-preview-voice" class="btn-voice-preview" type="button" title="Hear Ability Voice Callout">
          ${renderIcon('audio', { size: 14 })}
          <span>Voice</span>
        </button>
      </div>
      <p class="perk-passive"><strong>${selectedAvatar.perk.name}:</strong> ${selectedAvatar.perk.summary}</p>
      ${
        atk
          ? `<div class="perk-weapon-row">${renderIcon(atk.icon, { size: 16 })}<span><strong>Weapon:</strong> ${atk.name} (${atk.kind === 'ranged' ? 'Ranged' : 'Melee'} · ${atk.staminaCost} STM)</span></div>`
          : ''
      }
      ${
        ab
          ? `<div class="ability-card-box">
              <div class="ab-card-head">
                ${renderIcon(ab.icon, { size: 22, framed: true })}
                <div>
                  <strong>${ab.name}</strong>
                  <span class="ab-role-pill">${ab.role}</span>
                </div>
                <span class="ab-cost-pill">${ab.cooldownSec}s · ${ab.staminaCost} STM</span>
              </div>
              <p class="ab-card-text">${ab.cardText}</p>
            </div>`
          : ''
      }
      ${epTag}
    `;
    const voiceBtn = cardEl.querySelector('#btn-preview-voice');
    if (voiceBtn) {
      voiceBtn.addEventListener('click', () => this.onPreviewVoice?.(selectedAvatar.id));
    }

    // 4 Wayfarer cards
    const grid = this.root.querySelector('#wayfarer-grid');
    grid.innerHTML = '';
    for (const av of this.state.avatarsData.avatars) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `wayfarer-card${av.id === selectedAvatar.id ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="wf-name">
          <span>${av.name}</span>
          <span class="wf-badge">${av.classTitle}</span>
        </div>
        <div class="wf-tag">${av.tagline}</div>
      `;
      card.addEventListener('click', () => this.state.setAvatar(av.id, true));
      grid.appendChild(card);
    }

    // Outfit Tint Swatches (enforcing quest/seal unlock progression from avatars.json)
    const swatchBox = this.root.querySelector('#tint-swatches');
    swatchBox.innerHTML = '';
    for (const tint of this.state.avatarsData.cosmetics.tints) {
      const unlocked = this.state.isCosmeticUnlocked('tintId', tint.id);
      const req = this.state.getCosmeticUnlockRequirement('tintId', tint.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.title = unlocked ? tint.name : `${tint.name} — Locked (${req})`;
      btn.className = `swatch-btn${cosmetics.tintId === tint.id ? ' selected' : ''}${unlocked ? '' : ' locked'}`;
      btn.style.background = `linear-gradient(135deg, ${tint.primaryHex} 55%, ${tint.secondaryHex} 55%)`;
      if (!unlocked) btn.textContent = '🔒';
      btn.addEventListener('click', () => this.state.setCosmetic('tintId', tint.id));
      swatchBox.appendChild(btn);
    }

    // Hats
    const hatBox = this.root.querySelector('#hat-chips');
    hatBox.innerHTML = '';
    for (const hat of this.state.avatarsData.cosmetics.hats) {
      const unlocked = this.state.isCosmeticUnlocked('hatId', hat.id);
      const req = this.state.getCosmeticUnlockRequirement('hatId', hat.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.title = unlocked ? hat.name : `Locked — ${req}`;
      btn.className = `chip-btn${cosmetics.hatId === hat.id ? ' selected' : ''}${unlocked ? '' : ' locked'}`;
      btn.textContent = unlocked ? hat.name : `🔒 ${hat.name}`;
      btn.addEventListener('click', () => this.state.setCosmetic('hatId', hat.id));
      hatBox.appendChild(btn);
    }

    // Backpacks
    const packBox = this.root.querySelector('#pack-chips');
    packBox.innerHTML = '';
    for (const pack of this.state.avatarsData.cosmetics.backpacks) {
      const unlocked = this.state.isCosmeticUnlocked('backpackId', pack.id);
      const req = this.state.getCosmeticUnlockRequirement('backpackId', pack.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.title = unlocked ? pack.name : `Locked — ${req}`;
      btn.className = `chip-btn${cosmetics.backpackId === pack.id ? ' selected' : ''}${unlocked ? '' : ' locked'}`;
      btn.textContent = unlocked ? pack.name : `🔒 ${pack.name}`;
      btn.addEventListener('click', () => this.state.setCosmetic('backpackId', pack.id));
      packBox.appendChild(btn);
    }
  }

  renderWorldMap() {
    const list = this.root.querySelector('#region-list');
    list.innerHTML = '';
    for (const map of this.state.mapsData.maps) {
      const unlocked = this.state.isMapUnlocked(map.id);
      const isCurrent = this.state.data.activeMapId === map.id;
      const prog = this.state.getMapProgress(map.id);
      const hasSeal = this.state.data.unlockedSealIds.includes(map.rewardSeal.id);

      const card = document.createElement('div');
      card.className = `region-card${isCurrent ? ' active-map' : ''}${unlocked ? '' : ' locked'}`;
      card.innerHTML = `
        <div class="region-top">
          <span class="region-title">${map.order}. ${map.name}</span>
          <span class="region-diff">${map.difficulty}</span>
        </div>
        <div style="font-size:0.78rem;color:var(--cream-muted);">${map.subtitle}</div>
        <div class="region-progress-bar">
          <div class="region-progress-fill" style="width:${prog.percent}%"></div>
        </div>
        <div class="region-meta">
          <span>Quests: ${prog.completed}/${prog.total} (${prog.percent}%)</span>
          <span>${hasSeal ? '★ ' + map.rewardSeal.name : unlocked ? 'Seal Unclaimed' : '🔒 Locked'}</span>
        </div>
      `;

      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = `btn btn-sm ${unlocked ? 'btn-primary' : 'btn-ghost'}`;
      actionBtn.disabled = !unlocked;
      actionBtn.textContent = isCurrent
        ? 'Currently Exploring'
        : unlocked
        ? `Travel to ${map.name}`
        : `Requires 100% Map ${map.order - 1}`;
      if (unlocked && !isCurrent) {
        actionBtn.addEventListener('click', () => {
          this.state.setActiveMap(map.id);
          this.onSelectMap?.(map);
          this.state.setScreen('playing');
        });
      }
      card.appendChild(actionBtn);
      list.appendChild(card);
    }
  }

  renderSettingsControls() {
    const s = this.state.data.settings;
    const presetCfg = GRAPHICS_PRESETS[s.graphicsQuality] || GRAPHICS_PRESETS.high;

    // Sync all Mid/High segmented buttons
    this.root.querySelectorAll('[data-quality]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-quality') === s.graphicsQuality);
    });
    this.root.querySelector('#settings-gfx-desc').textContent = presetCfg.description;
    const gfxLbl = this.root.querySelector('#hud-quality-label');
    if (gfxLbl) gfxLbl.textContent = presetCfg.label;
    const gfxIco = this.root.querySelector('#hud-quality-icon');
    if (gfxIco) gfxIco.innerHTML = renderIcon(s.graphicsQuality === 'high' ? 'gfx_high' : 'gfx_mid', { size: 18 });

    // Atmosphere & Time mode selector
    const atmoMode = s.atmosphereMode || 'auto';
    this.root.querySelectorAll('#atmosphere-mode-group [data-atmo]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-atmo') === atmoMode);
    });

    // Audio sliders (Master, Environment/Ambience, SFX, Music) + HUD Quick Audio icon
    const masterPct = Math.round((s.masterVolume ?? 0.85) * 100);
    const ambPct = Math.round((s.ambienceVolume ?? 0.75) * 100);
    const sPct = Math.round((s.sfxVolume ?? 0.85) * 100);
    const mPct = Math.round((s.musicVolume ?? 0.65) * 100);
    this.root.querySelector('#slider-master').value = String(masterPct);
    this.root.querySelector('#val-master').textContent = `${masterPct}%`;
    this.root.querySelector('#slider-ambience').value = String(ambPct);
    this.root.querySelector('#val-ambience').textContent = `${ambPct}%`;
    this.root.querySelector('#slider-sfx').value = String(sPct);
    this.root.querySelector('#val-sfx').textContent = `${sPct}%`;
    this.root.querySelector('#slider-music').value = String(mPct);
    this.root.querySelector('#val-music').textContent = `${mPct}%`;
    const audioIco = this.root.querySelector('#hud-audio-icon');
    if (audioIco) audioIco.innerHTML = renderIcon(masterPct <= 0 ? 'audio_muted' : 'audio', { size: 20 });

    // Camera Sensitivity & Invert Y (Controls tab)
    const sensPct = Math.round((s.cameraSensitivity ?? 1.0) * 100);
    this.root.querySelector('#slider-sensitivity').value = String(sensPct);
    this.root.querySelector('#val-sensitivity').textContent = `${sensPct}%`;
    this.root.querySelectorAll('#inverty-mode-group [data-inverty]').forEach((btn) => {
      const on = btn.getAttribute('data-inverty') === 'on';
      btn.classList.toggle('active', on === Boolean(s.invertY));
    });

    // Touch controls toggle
    this.root.querySelectorAll('#touch-mode-group [data-touch]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-touch') === s.touchControlsMode);
    });

    // FPS toggle
    this.root.querySelectorAll('#fps-mode-group [data-fps]').forEach((btn) => {
      const on = btn.getAttribute('data-fps') === 'on';
      btn.classList.toggle('active', on === Boolean(s.showFps));
    });
    this.root.querySelector('#hud-fps-pill').classList.toggle('hidden', !s.showFps);

    this.renderPauseWayfarerCard();
    this._syncTouchOverlayVisibility();
  }

  renderQuestHud() {
    const map = this.state.getMap();
    const active = this.state.getActiveQuest();
    if (active) {
      const done = this.state.data.completedQuestIds.includes(active.id);
      const count = done ? active.targetCount : this.state.data.activeQuestProgress[active.id] || 0;
      this.root.querySelector('#hud-quest-title').textContent =
        this.state.data.epilogueUnlocked && done ? '★ Free-Roam Epilogue' : active.title;
      this.root.querySelector('#hud-quest-sub').textContent =
        this.state.data.epilogueUnlocked && done
          ? `All Seals Restored · ${map.name}`
          : `${count}/${active.targetCount} · ${map.name}`;
    }

    // Populate Wayfarer Journal tabs (Quests | Drift Lore | Epilogue)
    const loreCount = this.state.data.discoveredLoreIds.length;
    this.root.querySelectorAll('#journal-tabs [data-jtab]').forEach((btn) => {
      const tab = btn.getAttribute('data-jtab');
      btn.classList.toggle('active', tab === this._journalTab);
      if (tab === 'lore') btn.textContent = `Lore (${loreCount}/5)`;
      if (tab === 'epilogue') btn.textContent = this.state.data.epilogueUnlocked ? '★ Epilogue' : 'Journey';
    });

    const regionBar = this.root.querySelector('#journal-region-bar');
    const list = this.root.querySelector('#quest-drawer-list');
    list.innerHTML = '';

    if (this._journalTab === 'lore') {
      regionBar.innerHTML = '';
      for (const entry of driftLoreData.entries) {
        const found = this.state.data.discoveredLoreIds.includes(entry.id) || this.state.data.epilogueUnlocked;
        const card = document.createElement('div');
        card.className = `quest-item${found ? '' : ' done'}`;
        card.innerHTML = `
          <div class="quest-item-head">
            <span>${found ? '✦ ' : '🔒 '}${entry.title}</span>
            <span style="color:var(--aqua-bright);font-size:0.72rem;">${entry.location}</span>
          </div>
          <div class="quest-item-hint">${
            found
              ? `"${entry.excerpt}" — ${entry.author}`
              : `Hidden page near ${entry.location}. Recover in Map 5 to unlock.`
          }</div>
        `;
        list.appendChild(card);
      }
      return;
    }

    if (this._journalTab === 'epilogue') {
      regionBar.innerHTML = '';
      const totalDone = this.state.data.completedQuestIds.length;
      const totalQ = this.state.questsData.quests.length;
      const seals = this.state.data.unlockedSealIds.length;
      const unlocked = this.state.data.epilogueUnlocked;
      const panel = document.createElement('div');
      panel.className = 'epilogue-card';
      panel.innerHTML = `
        <div class="quest-item-head" style="margin-bottom:6px;">
          <span style="color:var(--gold);">${unlocked ? '★ Free-Roam Epilogue Active' : 'Campaign Progress'}</span>
          <span>${seals}/5 Seals</span>
        </div>
        <div class="quest-item-hint" style="margin-bottom:10px;">
          Quests Completed: <strong>${totalDone}/${totalQ}</strong> · Compass Shards: <strong>${this.state.data.inventory.compassShards}</strong><br/>
          ${
            unlocked
              ? 'The Drift Mists have lifted across Orelia! All 4 Wayfarers, all cosmetics, and all 60 quests are open to explore or replay from the Quests tab.'
              : 'Restore all five Waygate Seals across Orelia to reassemble the Grand Compass and unlock Free-Roam Epilogue.'
          }
        </div>
      `;
      if (unlocked) {
        const btnWrap = document.createElement('div');
        btnWrap.style.cssText = 'display:flex;flex-direction:column;gap:7px;';

        const bCredits = document.createElement('button');
        bCredits.type = 'button';
        bCredits.className = 'btn btn-primary btn-sm';
        bCredits.textContent = 'View Credits & Summary';
        bCredits.addEventListener('click', () => {
          this.state.toggleQuestLog(false);
          this.showFinaleCredits({
            isReplay: true,
            totalCompleted: totalDone,
            totalQuests: totalQ,
            totalShards: this.state.data.inventory.compassShards,
            wayfarer: this.state.getAvatar(),
          });
        });

        const bReplay = document.createElement('button');
        bReplay.type = 'button';
        bReplay.className = 'btn btn-sm';
        bReplay.textContent = 'Replay Grand Sanctum Finale';
        bReplay.addEventListener('click', () => {
          this.state.toggleQuestLog(false);
          this.onReplayFinale?.();
        });

        btnWrap.append(bCredits, bReplay);
        panel.appendChild(btnWrap);
      }
      list.appendChild(panel);
      return;
    }

    // Quests Tab: region filter pills so players can inspect all 60 quests across Orelia
    const viewedMapId = this._journalRegionId || map.id;
    regionBar.innerHTML = '';
    for (const m of this.state.mapsData.maps) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `region-mini-pill${viewedMapId === m.id ? ' active' : ''}`;
      btn.textContent = `M${m.order}`;
      btn.title = m.name;
      btn.addEventListener('click', () => {
        this._journalRegionId = m.id;
        this.renderQuestHud();
      });
      regionBar.appendChild(btn);
    }

    const viewedQuests = this.state.getQuestsForMap(viewedMapId);
    for (const q of viewedQuests) {
      const done = this.state.data.completedQuestIds.includes(q.id);
      const count = done ? q.targetCount : this.state.data.activeQuestProgress[q.id] || 0;
      const item = document.createElement('div');
      item.className = `quest-item${active?.id === q.id ? ' tracked' : ''}${done ? ' done' : ''}`;
      item.innerHTML = `
        <div class="quest-item-head">
          <span>${done ? '✓ ' : ''}${q.order}. ${q.title}</span>
          <span style="color:var(--gold)">${count}/${q.targetCount}</span>
        </div>
        <div class="quest-item-hint">${q.hint}</div>
      `;
      item.addEventListener('click', () => {
        if (viewedMapId === map.id) this.state.setActiveQuest(q.id);
      });
      if (done && this.state.data.epilogueUnlocked && viewedMapId === map.id) {
        const repBtn = document.createElement('button');
        repBtn.type = 'button';
        repBtn.className = 'btn btn-ghost btn-sm';
        repBtn.style.cssText = 'margin-top:6px;padding:3px 9px;font-size:0.7rem;';
        repBtn.textContent = '↻ Replay Quest';
        repBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this.state.replayQuest(q.id);
        });
        item.appendChild(repBtn);
      }
      list.appendChild(item);
    }
  }

  renderLiveHud() {
    const rt = this.state.runtime;
    const mapId = this.state.data.activeMapId;
    const H = this._hud;
    const C = this._hudCache;
    const isTouch = this.state.shouldShowTouchControls();

    // 1. Live-Rotating Faceted Sundered Compass Rose + Cardinal Ribbon (dirty-checked!)
    const deg = Math.round(rt.compassHeadingDeg || 0);
    if (C.deg !== deg) {
      C.deg = deg;
      const idx = Math.round(deg / 45) % 8;
      H.compassLeft.textContent = CARDINAL_LABELS[(idx + 7) % 8];
      H.compassCenter.textContent = `${CARDINAL_LABELS[idx]} · ${deg}°`;
      H.compassRight.textContent = CARDINAL_LABELS[(idx + 1) % 8];
      if (H.compassRoseNeedle) {
        H.compassRoseNeedle.style.transform = `rotate(${-deg}deg)`;
      }
    }

    // 2. Orbiting Objective Bearing Pip & Distance Tag
    let objTag = '';
    let objDeg = null;
    if (rt.objectiveBearing) {
      const { relDeg, distMeters } = rt.objectiveBearing;
      const arrow = relDeg < -22 ? '◄' : relDeg > 22 ? '►' : '▲';
      objTag = `${arrow} ★ ${Math.round(distMeters)}m`;
      objDeg = Math.round(relDeg);
    }
    if (C.objTag !== objTag || C.objDeg !== objDeg) {
      C.objTag = objTag;
      C.objDeg = objDeg;
      H.compassObj.textContent = objTag;
      H.compassObj.classList.toggle('hidden', !objTag);
      if (H.compassObjPip) {
        H.compassObjPip.classList.toggle('hidden', objDeg === null);
        if (objDeg !== null) {
          H.compassObjPip.style.transform = `rotate(${objDeg}deg)`;
        }
      }
    }

    // 2b. Compact Atmosphere / Time Chip inside Compass HUD
    const atmo = rt.atmosphereHud;
    if (atmo) {
      const atmoSig = `${atmo.icon}|${atmo.label}|${atmo.timeLabel}`;
      if (C.atmoSig !== atmoSig) {
        C.atmoSig = atmoSig;
        if (H.compassWeatherIcon) H.compassWeatherIcon.innerHTML = renderIcon(atmo.icon, { size: 13 });
        if (H.compassWeatherText) {
          H.compassWeatherText.textContent =
            atmo.label === 'STORM' || atmo.label === 'RAIN' || atmo.label === 'DEEP'
              ? atmo.label
              : atmo.timeLabel;
        }
      }
    }

    // 3. HP, Water Shield & Stamina gauges + Hero Weapon/Ability Icons & Cooldown Sweep
    const hpPct = Math.round(((rt.hp ?? 100) / Math.max(rt.maxHp || 100, 1)) * 100);
    if (C.hpPct !== hpPct && H.hpFill) {
      C.hpPct = hpPct;
      H.hpFill.style.width = `${hpPct}%`;
    }
    const shieldOn = Boolean(rt.waterShieldActive);
    if (C.shieldOn !== shieldOn && H.gaugeHp) {
      C.shieldOn = shieldOn;
      H.gaugeHp.classList.toggle('shielded', shieldOn);
    }

    const stmPct = Math.round(((rt.stamina || 0) / Math.max(rt.maxStamina || 100, 1)) * 100);
    if (C.stmPct !== stmPct) {
      C.stmPct = stmPct;
      H.staminaFill.style.width = `${stmPct}%`;
    }

    // Sync active hero weapon & signature ability icons on both PC dock and Android Touch buttons
    const avatar = this.state.getAvatar();
    if (C.avatarId !== avatar.id) {
      C.avatarId = avatar.id;
      const wepIcon = avatar.basicAttack?.icon || 'weapon_daggers';
      const abIcon = avatar.ability?.icon || 'ability_tempest';
      const abShort = (avatar.ability?.name || 'Skill').split(' ')[0];
      const wepShort = (avatar.basicAttack?.name || 'Attack').split(' ').slice(-1)[0];
      if (H.hudAttackIco) H.hudAttackIco.innerHTML = renderIcon(wepIcon, { size: 24 });
      if (H.hudAttackLbl) H.hudAttackLbl.textContent = wepShort;
      if (H.hudAbilityIco) H.hudAbilityIco.innerHTML = renderIcon(abIcon, { size: 26 });
      if (H.hudAbilityLbl) H.hudAbilityLbl.textContent = abShort;
      if (H.touchAttackIco) H.touchAttackIco.innerHTML = renderIcon(wepIcon, { size: 24 });
      if (H.touchAbilityIco) H.touchAbilityIco.innerHTML = renderIcon(abIcon, { size: 24 });
      if (H.touchAbilityLbl) H.touchAbilityLbl.textContent = abShort.toUpperCase().slice(0, 7);
    }

    // Live per-ability cooldown readout on both Desktop & Android touch button
    const cdVal = Math.max(0, rt.abilityCooldown || 0);
    const cdKey = cdVal > 0.05 ? cdVal.toFixed(1) : '';
    if (C.cdKey !== cdKey) {
      C.cdKey = cdKey;
      const onCd = Boolean(cdKey);
      if (H.hudAbilityCdMask) H.hudAbilityCdMask.classList.toggle('hidden', !onCd);
      if (H.hudAbilityCdText && onCd) H.hudAbilityCdText.textContent = `${cdKey}s`;
      if (H.touchAbilityCd) H.touchAbilityCd.classList.toggle('hidden', !onCd);
      if (H.touchAbilityCdText && onCd) H.touchAbilityCdText.textContent = `${Math.ceil(cdVal)}s`;
    }

    // Floating voiced ability callout banner
    const callout = rt.calloutBanner;
    const callSig = callout ? `${callout.text}|${callout.color}` : '';
    if (C.callSig !== callSig && H.calloutBanner) {
      C.callSig = callSig;
      if (callout) {
        H.calloutBanner.textContent = callout.text;
        H.calloutBanner.style.borderColor = callout.color || 'var(--gold)';
        H.calloutBanner.style.color = callout.color || 'var(--gold)';
        H.calloutBanner.classList.remove('hidden');
      } else {
        H.calloutBanner.classList.add('hidden');
      }
    }

    // 4. Region-specific gauges & shortcuts
    if (C.mapId !== mapId) {
      C.mapId = mapId;
      H.btnWaystones.classList.toggle('hidden', mapId !== 'map_05_convergent_reach');
      H.gaugeWarmth.classList.toggle('hidden', mapId !== 'map_02_ironpeak');
    }

    if (mapId === 'map_02_ironpeak') {
      const wrmPct = Math.round(rt.warmth ?? 100);
      if (C.wrmPct !== wrmPct) {
        C.wrmPct = wrmPct;
        H.warmthFill.style.width = `${wrmPct}%`;
      }
    }

    const showTideOrSkiff = mapId === 'map_03_solis_cay' || Boolean(rt.isSailing);
    const tideStr =
      mapId === 'map_03_solis_cay'
        ? `${rt.isSailing ? '⛵ SKIFF · ' : ''}${rt.tideLabel || 'MID TIDE'}`
        : rt.isSailing
        ? isTouch
          ? '⛵ REACH SKIFF · JUMP TO LAND'
          : '⛵ REACH SKIFF · SPACE TO LAND'
        : '';
    if (C.showTideOrSkiff !== showTideOrSkiff || C.tideStr !== tideStr) {
      C.showTideOrSkiff = showTideOrSkiff;
      C.tideStr = tideStr;
      H.gaugeTide.classList.toggle('hidden', !showTideOrSkiff);
      if (tideStr) H.tideText.textContent = tideStr;
    }

    const isUnderwater = Boolean(rt.isUnderwater || mapId === 'map_04_abyssal_shelf');
    if (C.isUnderwater !== isUnderwater) {
      C.isUnderwater = isUnderwater;
      H.gaugeOxygen.classList.toggle('hidden', !isUnderwater);
      H.btnLamp.classList.toggle('hidden', !isUnderwater);
      if (H.touchJumpLbl) H.touchJumpLbl.textContent = isUnderwater ? 'UP' : 'JUMP';
      if (H.touchJumpIco) H.touchJumpIco.innerHTML = renderIcon(isUnderwater ? 'swim_up' : 'jump', { size: 22 });
      H.touchDive.classList.toggle('hidden', !isUnderwater);
      H.touchLamp.classList.toggle('hidden', !isUnderwater);
    }

    if (isUnderwater) {
      const o2Pct = Math.round(((rt.oxygen ?? 45) / Math.max(rt.maxOxygen || 45, 1)) * 100);
      if (C.o2Pct !== o2Pct) {
        C.o2Pct = o2Pct;
        H.oxygenFill.style.width = `${o2Pct}%`;
      }
      const bright = rt.headlampBright !== false;
      if (C.lampBright !== bright) {
        C.lampBright = bright;
        H.lampText.textContent = bright ? '☀ LAMP: BRIGHT' : '☾ LAMP: DIM';
        if (H.touchLampIco) H.touchLampIco.innerHTML = renderIcon(bright ? 'lamp_bright' : 'lamp_dim', { size: 22 });
      }
    }

    // 5. Contextual Interaction Prompt + Dynamic Touch Action Button (Faceted Icon + Verb!)
    const activePrompt = rt.interactionPrompt && !rt.dialogue ? rt.interactionPrompt : null;
    const rawLabel = activePrompt ? activePrompt.label : '';
    const rawSub = activePrompt ? activePrompt.sublabel || '' : '';
    const cleanSub = isTouch ? stripMobileKeyHints(rawSub) : rawSub;
    const promptKeySig = `${rawLabel}|${cleanSub}|${isTouch}`;

    if (C.promptSig !== promptKeySig) {
      C.promptSig = promptKeySig;
      if (activePrompt) {
        H.promptLabel.textContent = rawLabel;
        H.promptSub.textContent = cleanSub;
        H.promptSub.classList.toggle('hidden', !cleanSub);
        H.promptWrap.classList.remove('hidden');
      } else {
        H.promptWrap.classList.add('hidden');
      }

      const ctx = resolveContextualVerb(rawLabel);
      if (H.touchInteractLbl) H.touchInteractLbl.textContent = ctx.verb;
      if (H.touchInteractIco && C.interactIcon !== ctx.icon) {
        C.interactIcon = ctx.icon;
        H.touchInteractIco.innerHTML = renderIcon(ctx.icon || 'use', { size: 24 });
      }
      H.touchInteract.classList.remove('tone-idle', 'tone-talk', 'tone-pick', 'tone-repair', 'tone-read', 'tone-action');
      H.touchInteract.classList.add(`tone-${ctx.tone}`);
      H.touchInteract.classList.toggle('ctx-ready', ctx.active);
    }
  }

  showWaystoneModal(waystoneList = []) {
    const list = this.root.querySelector('#waystone-list');
    list.innerHTML = '';
    for (const ws of waystoneList) {
      const row = document.createElement('div');
      row.className = `waystone-row${ws.activated ? '' : ' locked'}`;
      row.innerHTML = `
        <div>
          <strong style="display:block;font-size:0.9rem;">${ws.activated ? '✦ ' : '🔒 '}${ws.name}</strong>
          <span style="font-size:0.74rem;color:var(--cream-muted);">${ws.zone}</span>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn btn-sm ${ws.activated ? 'btn-primary' : 'btn-ghost'}`;
      btn.disabled = !ws.activated;
      btn.textContent = ws.activated ? 'Fast Travel' : 'Unawakened';
      if (ws.activated) {
        btn.addEventListener('click', () => {
          this.root.querySelector('#modal-waystones').classList.add('hidden');
          this._syncTouchOverlayVisibility();
          this.onTravelWaystone?.(ws.id);
        });
      }
      row.appendChild(btn);
      list.appendChild(row);
    }
    this.root.querySelector('#modal-waystones').classList.remove('hidden');
    this._syncTouchOverlayVisibility();
  }

  showFinaleCredits({ totalCompleted, totalQuests, totalShards, wayfarer } = {}) {
    this.root.querySelector('#finale-summary').textContent =
      `Wayfarer ${wayfarer?.name || 'Scout'} (${wayfarer?.classTitle || 'Path-Scout'}) united all five Seals of Orelia, completing ${totalCompleted}/${totalQuests} quests and gathering ${totalShards} Compass Shards. The Drift Mists have lifted brighter—welcome to endless Free-Roam Epilogue!`;
    this.root.querySelector('#modal-finale-credits').classList.remove('hidden');
    this._syncTouchOverlayVisibility();
    this.renderWorldMap();
    this.renderTitleSummary();
    this.renderQuestHud();
  }

  showSealCeremony({ sealName, shardName, unlockedMapName }) {
    const mapName = this.state.getMap()?.name || 'Orelia';
    this.root.querySelector('#ceremony-title').textContent = `${sealName} Awakened!`;
    this.root.querySelector(
      '#ceremony-body'
    ).textContent = `You earned the ${shardName}! ${mapName}'s Waygate shines bright, and ${unlockedMapName} is now unlocked. Progress saved.`;
    this.root.querySelector('#modal-seal-ceremony').classList.remove('hidden');
    this._syncTouchOverlayVisibility();
    this.renderWorldMap();
    this.renderTitleSummary();
  }

  updateFpsReadout(fps, frameTimeMs) {
    if (!this.state.data.settings.showFps) return;
    const q = this.state.data.settings.graphicsQuality.toUpperCase();
    this._hud.fpsPill.textContent = `${fps} FPS · ${frameTimeMs}ms · ${q}`;
  }
}
