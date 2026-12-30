use crate::icons::{render_gold_divider, render_icon};
use sundered_core::compass::{hero_ability_short_label, CompassRibbonState};
use sundered_core::data::catalog;
use sundered_core::quests::QuestEngine;
use sundered_core::state::GameState;

pub fn escape_html(raw: &str) -> String {
    raw.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

/// Complete Cinematic UI Shell rendered by Rust (`sundered-ui`) into `#ui-root`.
/// Matches Picture 1 (Full-Screen 4-Hero Biome Hex-Pedestal Wayfarer Selector) &
/// Picture 2 (Chamfered Gold Quest Card, Translucent Compass Ribbon, Sleek HP/STM Bars,
/// Gold-Framed Top-Right Controls, Ornate Gold Thumbstick & Jewel-Toned RPG Touch Cluster).
pub fn render_ui_shell_html(state: &GameState) -> String {
    let cat = catalog();
    let av = state.avatar();
    let gfx_label = if state.data.settings.graphics_quality == "high" {
        "High"
    } else {
        "Mid"
    };
    let gfx_icon = if state.data.settings.graphics_quality == "high" {
        "gfx_high"
    } else {
        "gfx_mid"
    };
    let ab_short = hero_ability_short_label(&av.id);
    let divider = render_gold_divider();

    // 4 Picture-1 Hero Pedestal Labels rendered transparently over the 4-Hero 3D Stage!
    let mut hero_slots_html = String::new();
    for hero in &cat.avatars.avatars {
        let sel = if hero.id == av.id { " selected" } else { "" };
        hero_slots_html.push_str(&format!(
            r#"<button type="button" class="cine-hero-column{sel}" data-avatar-id="{id}" aria-label="Choose {name}, {role}">
                 <div class="cine-hero-spotlight" style="--hero-accent:{accent};"></div>
                 <div class="cine-hero-plate">
                   <div class="cine-hero-name">{upper}</div>
                   <div class="cine-hero-role">{role}</div>
                 </div>
               </button>"#,
            sel = sel,
            id = hero.id,
            name = escape_html(&hero.name),
            upper = escape_html(&hero.name.to_uppercase()),
            role = escape_html(&hero.class_title),
            accent = hero.accent_color_hex,
        ));
    }

    format!(
        r##"
      <!-- Subtle Zero-Cost Filmic Edge Vignette & Dialogue Cinema Letterbox Bars -->
      <div class="cine-vignette" aria-hidden="true"></div>
      <div id="cine-letterbox-top" class="cine-letterbox cine-letterbox-top" aria-hidden="true"></div>
      <div id="cine-letterbox-bot" class="cine-letterbox cine-letterbox-bot" aria-hidden="true"></div>

      <!-- 0. ANIMATED GRAND COMPASS LOGO INTRO + SKIPPABLE 4-SCENE STORY CLIP -->
      <section id="screen-intro" class="screen-overlay cine-intro-screen hidden" aria-label="Opening Intro">
        <div id="intro-act-logo" class="cine-intro-act cine-intro-logo-act">
          <div class="intro-dust-layer" aria-hidden="true"></div>
          <div class="intro-compass-stage">
            <div class="intro-flare-ring"></div>
            <svg class="intro-compass-svg" viewBox="0 0 220 220" width="210" height="210" aria-hidden="true">
              <defs>
                <radialGradient id="introGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#FFF5D4" stop-opacity="0.95"/>
                  <stop offset="60%" stop-color="#F3BA42" stop-opacity="0.45"/>
                  <stop offset="100%" stop-color="#F3BA42" stop-opacity="0"/>
                </radialGradient>
              </defs>
              <circle cx="110" cy="110" r="96" fill="url(#introGlow)" class="intro-core-glow"/>
              <circle cx="110" cy="110" r="76" fill="none" stroke="#E8C97E" stroke-width="2.4" stroke-dasharray="8 6" class="intro-ring-outer"/>
              <circle cx="110" cy="110" r="56" fill="rgba(12,26,48,0.88)" stroke="#F5CA63" stroke-width="3" class="intro-ring-inner"/>
              <g class="intro-shard shard-1"><polygon points="110,16 126,96 110,110 94,96" fill="#F4606C" stroke="#FFF2CC" stroke-width="1.6"/></g>
              <g class="intro-shard shard-2"><polygon points="204,110 124,126 110,110 124,94" fill="#4CD1C8" stroke="#FFF2CC" stroke-width="1.6"/></g>
              <g class="intro-shard shard-3"><polygon points="110,204 94,124 110,110 126,124" fill="#F3BA42" stroke="#FFF2CC" stroke-width="1.6"/></g>
              <g class="intro-shard shard-4"><polygon points="16,110 96,94 110,110 96,126" fill="#68C889" stroke="#FFF2CC" stroke-width="1.6"/></g>
              <g class="intro-shard shard-5"><polygon points="110,88 132,110 110,132 88,110" fill="#FFF4CC" stroke="#D99B30" stroke-width="2"/></g>
            </svg>
          </div>
          <div class="intro-brand-kicker">WAYFARER STUDIO · RUST ENGINE v2.1</div>
          <h1 class="cine-gold-title intro-brand-title">THE SUNDERED COMPASS</h1>
          {divider}
          <p class="intro-brand-sub">Five Sealed Worlds · Four Wayfarers · One True North</p>
        </div>

        <div id="intro-act-story" class="cine-intro-act cine-intro-story-act hidden">
          <div id="intro-story-backdrop" class="intro-story-backdrop"></div>
          <div id="intro-story-fx" class="intro-story-fx" aria-hidden="true"></div>
          <div class="intro-letterbox-bar intro-lb-top"></div>
          <div class="intro-letterbox-bar intro-lb-bot"></div>
          <div class="intro-story-caption-wrap">
            <span id="intro-story-chapter" class="intro-story-chapter">CHAPTER I · THE AGE OF TRUE NORTH</span>
            <p id="intro-story-subtitle" class="intro-story-subtitle"></p>
            <div class="intro-story-progress-dots" id="intro-story-dots">
              <span class="dot active"></span><span class="dot"></span><span class="dot"></span><span class="dot"></span>
            </div>
          </div>
        </div>

        <button id="btn-intro-sound" class="cine-btn cine-btn-ghost cine-btn-sm intro-sound-btn hidden" type="button">
          {ico_audio_sm}<span>Tap for Voice &amp; Sound</span>
        </button>
        <button id="btn-intro-skip" class="cine-btn cine-btn-gold cine-btn-sm intro-skip-btn" type="button">
          <span>Skip Intro ⏭</span>
        </button>
      </section>

      <!-- 1. CINEMATIC TITLE SCREEN (4 Bottom Gold-Beveled Action Buttons) -->
      <section id="screen-title" class="screen-overlay cine-title-screen">
        <div class="title-hero-top">
          <div class="title-badge">ORELIA ARCHIPELAGO · RUST ENGINE v2.1</div>
          <h1 class="game-title cine-gold-title">THE SUNDERED COMPASS</h1>
          {divider}
          <p class="game-subtitle">
            The Drift shattered the Grand Compass and sealed five vibrant worlds. Choose your
            Wayfarer, restore all five Waygate Seals, and chart the way home.
          </p>
        </div>

        <div class="title-bottom-dock">
          <div class="title-selected-pill">
            <span id="title-avatar-summary">Wayfarer: {av_name} ({av_role}) · Map 1: Briarhaven Town</span>
          </div>
          <div class="title-actions-row">
            <button id="btn-title-play" class="cine-btn cine-btn-gold btn-with-icon" type="button">
              {ico_play}<span id="btn-title-play-label">Embark</span>
            </button>
            <button id="btn-title-avatar" class="cine-btn cine-btn-navy btn-with-icon" type="button">
              {ico_bag}<span>Wayfarers</span>
            </button>
            <button id="btn-title-worldmap" class="cine-btn cine-btn-navy btn-with-icon" type="button">
              {ico_map}<span>World Map</span>
            </button>
            <button id="btn-title-settings" class="cine-btn cine-btn-navy btn-with-icon" type="button">
              {ico_settings}<span>Settings</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 2. PICTURE-1 CINEMATIC "CHOOSE YOUR WAYFARER" 4-HERO STAGE -->
      <section id="screen-avatar" class="screen-overlay cine-wayfarer-screen hidden">
        <canvas id="avatar-preview-canvas" class="cine-wayfarer-canvas"></canvas>

        <div class="cine-wayfarer-header">
          <button id="btn-avatar-back" class="cine-btn cine-btn-ghost cine-btn-sm btn-with-icon" type="button">
            {ico_back}<span>Back</span>
          </button>
          <div class="cine-wayfarer-title-wrap">
            <h2 class="cine-gold-heading">CHOOSE YOUR WAYFARER</h2>
            {divider}
          </div>
          <button id="btn-avatar-customize-toggle" class="cine-btn cine-btn-navy cine-btn-sm btn-with-icon" type="button">
            {ico_customize}<span>Customize</span>
          </button>
        </div>

        <!-- 4 Full-Height Interactive Hero Pedestal Columns matching Picture 1 -->
        <div id="avatar-cards" class="cine-hero-stage-grid">
          {hero_slots_html}
        </div>

        <!-- Sleek Compact Bottom Showcase Bar (keeps 4 heroes unobstructed!) -->
        <div id="avatar-bottom-bar" class="cine-wayfarer-bottom-bar">
          {bottom_bar_html}
        </div>

        <!-- Slide-Out Cosmetics Drawer (Skins, Headgear, Backpacks — zero clutter on stage!) -->
        <aside id="avatar-customize-drawer" class="cine-customize-drawer hidden" aria-label="Customize Wayfarer Cosmetics">
          <div class="cine-drawer-head">
            <h3 class="heading-with-icon">{ico_bag}<span>Wayfarer Wardrobe</span></h3>
            <button id="btn-customize-close" class="cine-icon-btn" type="button" aria-label="Close Wardrobe">{ico_close}</button>
          </div>
          <div class="cine-drawer-hint">Drag anywhere on stage to spin your Wayfarer.</div>
          <div id="avatar-customize-body" class="cine-drawer-body">
            {customize_html}
          </div>
        </aside>
      </section>

      <!-- 3. WORLD MAP PROGRESSION SCREEN -->
      <section id="screen-worldmap" class="screen-modal hidden">
        <div class="modal-panel worldmap-panel cine-panel">
          <div class="panel-header">
            <div>
              <h2 class="heading-with-icon">{ico_map}<span>Orelia — The Five Sealed Regions</span></h2>
              <p class="panel-sub">Strict Waygate Seal Rule: Complete 100% of a region's quests to unlock the next realm.</p>
            </div>
            <button id="btn-worldmap-close" class="cine-btn cine-btn-ghost cine-btn-sm btn-with-icon" type="button">{ico_close}<span>Close</span></button>
          </div>
          <div id="worldmap-grid" class="worldmap-grid">{worldmap_html}</div>
        </div>
      </section>

      <!-- 4. PICTURE-2 CINEMATIC IN-GAME RPG HUD -->
      <div id="hud-layer" class="hud-layer hidden">
        <!-- Top Row: Chamfered Active Quest Card | Translucent Compass Ribbon | Gold-Framed Utility Tiles -->
        <div class="hud-top-row">
          <button id="hud-quest-badge" class="cine-quest-card" type="button" title="Open Quest Journal">
            <span class="cine-quest-kicker">ACTIVE QUEST</span>
            <strong id="hud-quest-title" class="cine-quest-title">First Footsteps</strong>
            <div class="cine-quest-divider"></div>
            <span id="hud-quest-progress" class="cine-quest-meta">0/3 · Briarhaven Town</span>
          </button>

          <button id="hud-compass-box" class="cine-compass-ribbon-btn" type="button" title="Tap for Compass Pulse">
            <div class="cine-compass-ribbon-track">
              <div id="hud-compass-ticks" class="cine-compass-ticks"></div>
              <div id="hud-compass-obj-marker" class="cine-compass-obj-marker hidden" aria-hidden="true"></div>
              <div class="cine-compass-center-readout">
                <span id="hud-compass-left" class="cine-cardinal-side">N</span>
                <span id="hud-compass-heading" class="cine-cardinal-main">NE · 57°</span>
                <span id="hud-compass-right" class="cine-cardinal-side">E</span>
              </div>
              <div class="cine-compass-center-diamond" aria-hidden="true"></div>
            </div>
            <div class="cine-compass-sub-row">
              <span id="hud-compass-target" class="cine-distance-pill hidden">29m</span>
              <span id="hud-weather-chip" class="cine-weather-chip" title="Time & Weather">
                <span id="hud-weather-icon">{ico_day}</span>
                <span id="hud-weather-label">DAY</span>
                <span id="hud-time-label">10:15</span>
              </span>
            </div>
          </button>

          <div class="hud-top-right">
            <span id="hud-fps-chip" class="hud-chip hidden">60 FPS</span>
            <button id="btn-hud-gfx" class="cine-gfx-pill btn-with-icon" type="button" title="Toggle Graphics Quality (Mid / High)">
              <span id="hud-gfx-icon">{ico_gfx}</span>
              <span id="hud-gfx-label">GFX: {gfx_label}</span>
            </button>
            <button id="btn-hud-waystones" class="cine-hud-square hidden" type="button" title="Waystone Fast Travel">
              {ico_waystone}<span>Travel</span>
            </button>
            <button id="btn-hud-worldmap" class="cine-hud-square" type="button" title="World Map">
              {ico_map}<span>Map</span>
            </button>
            <button id="btn-hud-audio" class="cine-hud-square cine-hud-square-compact" type="button" title="Mute / Unmute Audio">
              <span id="hud-audio-icon">{ico_audio}</span>
            </button>
            <button id="btn-hud-pause" class="cine-hud-square" type="button" title="Pause & Settings">
              {ico_pause}<span>Pause</span>
            </button>
          </div>
        </div>

        <!-- Voiced Signature Ability Callout Banner -->
        <div id="hud-ability-callout" class="hud-ability-callout hidden">
          <strong id="hud-callout-hero">Kael</strong>
          <span id="hud-callout-line">"Tempest Dash!"</span>
        </div>

        <!-- Toast Feedback -->
        <div id="hud-toast" class="hud-toast hidden"></div>

        <!-- Bottom-Center: Floating Prompt Pill + Ultra-Sleek Emerald HP & Amber STM Bars (Picture 2!) -->
        <div class="cine-bottom-center">
          <div id="hud-interact-prompt" class="cine-interact-pill hidden">
            <kbd id="hud-interact-key" class="cine-keycap">E</kbd>
            <span id="hud-interact-text">Talk to Baker Tomas</span>
            <small id="hud-interact-sub" class="hidden"></small>
          </div>

          <div class="cine-gauges-stack">
            <div class="cine-gauge-line" id="gauge-hp">
              <span class="cine-gauge-lbl">HP</span>
              <div class="cine-gauge-track cine-track-hp">
                <div id="bar-hp" class="cine-gauge-fill cine-fill-hp" style="width:100%"></div>
              </div>
              <span id="hp-shield-badge" class="cine-shield-pip hidden" title="Water Shield Active">SHIELD</span>
            </div>
            <div class="cine-gauge-line" id="gauge-stamina">
              <span class="cine-gauge-lbl">STM</span>
              <div class="cine-gauge-track cine-track-stm">
                <div id="bar-stamina" class="cine-gauge-fill cine-fill-stm" style="width:100%"></div>
              </div>
            </div>
            <div class="cine-gauge-line hidden" id="gauge-warmth">
              <span class="cine-gauge-lbl">WRM</span>
              <div class="cine-gauge-track"><div id="bar-warmth" class="cine-gauge-fill cine-fill-warmth" style="width:100%"></div></div>
            </div>
            <div class="cine-gauge-line hidden" id="gauge-oxygen">
              <span class="cine-gauge-lbl">O2</span>
              <div class="cine-gauge-track"><div id="bar-oxygen" class="cine-gauge-fill cine-fill-o2" style="width:100%"></div></div>
            </div>
          </div>
        </div>

        <!-- Desktop Compact Combat Ability Dock (Bottom-Right, hidden when touch controls active) -->
        <div id="hud-combat-dock" class="cine-desktop-combat-dock">
          <button id="btn-hud-attack" class="cine-rpg-btn cine-rpg-atk" type="button" title="Basic Weapon Attack (F / J / Click)">
            <span id="hud-atk-icon">{ico_atk}</span>
            <span class="cine-rpg-lbl">ATK</span>
            <kbd class="cine-rpg-key">F</kbd>
          </button>
          <button id="btn-hud-ability" class="cine-rpg-btn cine-rpg-skill ready" type="button" title="Signature Active Ability (R / 1)">
            <span id="hud-ab-icon">{ico_ab}</span>
            <span id="hud-ab-short" class="cine-rpg-lbl">{ab_short}</span>
            <span id="hud-ab-cd" class="cine-rpg-cd hidden"></span>
            <kbd class="cine-rpg-key">R</kbd>
          </button>
        </div>

        <!-- Picture-2 Ornate Gold Thumbstick & Tiered Jewel-Toned Android Touch Controls -->
        <div id="touch-controls-layer" class="touch-layer hidden">
          <div id="touch-orbit-zone" class="touch-orbit-zone" aria-hidden="true"></div>
          <div id="touch-stick-zone" class="cine-touch-stick-zone" data-touch-id="stick">
            <div id="touch-stick-base" class="cine-stick-outer-ring">
              <span class="cine-stick-tick tick-n"></span>
              <span class="cine-stick-tick tick-e"></span>
              <span class="cine-stick-tick tick-s"></span>
              <span class="cine-stick-tick tick-w"></span>
              <div id="touch-stick-knob" class="cine-stick-knob"></div>
            </div>
          </div>

          <button id="touch-btn-attack" class="cine-touch-btn cine-touch-atk" data-touch-id="attack" type="button" aria-label="Basic Attack">
            <span class="cine-touch-icon" id="touch-atk-icon">{ico_atk}</span>
            <span class="cine-touch-label">ATK</span>
          </button>

          <button id="touch-btn-ability" class="cine-touch-btn cine-touch-skill ready" data-touch-id="ability" type="button" aria-label="Signature Ability">
            <span class="cine-touch-icon" id="touch-ab-icon">{ico_ab}</span>
            <span class="cine-touch-label" id="touch-ab-label">{ab_short}</span>
            <span class="cine-touch-cd hidden" id="touch-ab-cd"></span>
          </button>

          <button id="touch-btn-interact" class="cine-touch-btn cine-touch-use" data-touch-id="interact" type="button" aria-label="Interact">
            <span class="cine-touch-icon" id="touch-interact-icon">{ico_use}</span>
            <span class="cine-touch-label" id="touch-interact-label">USE</span>
          </button>

          <button id="touch-btn-sprint" class="cine-touch-btn cine-touch-navy" data-touch-id="sprint" type="button" aria-label="Run">
            <span class="cine-touch-icon">{ico_sprint}</span>
            <span class="cine-touch-label">RUN</span>
          </button>

          <button id="touch-btn-jump" class="cine-touch-btn cine-touch-navy" data-touch-id="jump" type="button" aria-label="Jump">
            <span class="cine-touch-icon" id="touch-jump-icon">{ico_jump}</span>
            <span class="cine-touch-label" id="touch-jump-label">JUMP</span>
          </button>

          <button id="touch-btn-quest" class="cine-touch-btn cine-touch-navy cine-touch-mini" data-touch-id="quest" type="button" aria-label="Journal">
            <span class="cine-touch-icon">{ico_quest}</span>
            <span class="cine-touch-label">LOG</span>
          </button>

          <button id="touch-btn-dive" class="cine-touch-btn cine-touch-aqua hidden" data-touch-id="dive" type="button" aria-label="Dive">
            <span class="cine-touch-icon">{ico_dive}</span>
            <span class="cine-touch-label">DIVE</span>
          </button>

          <button id="touch-btn-lamp" class="cine-touch-btn cine-touch-gold-sm hidden" data-touch-id="lamp" type="button" aria-label="Headlamp">
            <span class="cine-touch-icon" id="touch-lamp-icon">{ico_lamp}</span>
            <span class="cine-touch-label">LAMP</span>
          </button>
        </div>

        <!-- Cinematic NPC Dialogue Box (sits cleanly above lower cinema letterbox bar!) -->
        <div id="hud-dialogue-box" class="cine-dialogue-card hidden">
          <div class="cine-dialogue-head">
            <div class="cine-dialogue-speaker-wrap">
              <strong id="dialogue-speaker">Archivist Maren</strong>
              <span id="dialogue-role">Briarhaven Archivist</span>
            </div>
            <button id="btn-dialogue-next" class="cine-btn cine-btn-gold cine-btn-sm" type="button">Continue</button>
          </div>
          <p id="dialogue-text"></p>
          <div id="dialogue-hint" class="cine-dialogue-hint hidden"></div>
        </div>
      </div>

      <!-- 5. SMOOTH CENTERED BACKDROP QUEST JOURNAL MODAL -->
      <section id="quest-drawer" class="screen-modal hidden" role="dialog" aria-modal="true" aria-label="Wayfarer Journal">
        <div class="modal-panel quest-modal-panel cine-panel">
          <div class="panel-header">
            <div>
              <h2 class="heading-with-icon">{ico_quest}<span>Wayfarer Journal</span></h2>
              <p class="panel-sub" id="quest-drawer-map">Briarhaven Town · 0/10 Completed</p>
            </div>
            <button id="btn-quest-close" class="cine-btn cine-btn-ghost cine-btn-sm btn-with-icon" type="button">{ico_close}<span>Close</span></button>
          </div>
          <div id="quest-list" class="quest-list">{quest_list_html}</div>
        </div>
      </section>

      <!-- 6. 5-TAB TWO-COLUMN PAUSE & SETTINGS MODAL (STRICT SAVE / QUIT FOOTER!) -->
      <section id="screen-pause" class="screen-modal hidden">
        <div class="modal-panel pause-panel cine-panel">
          <div class="panel-header">
            <h2 class="heading-with-icon">{ico_settings}<span id="pause-title">Menu &amp; Settings</span></h2>
            <button id="btn-pause-resume" class="cine-btn cine-btn-gold cine-btn-sm btn-with-icon" type="button">{ico_play}<span>Resume</span></button>
          </div>

          <nav class="settings-tabs" role="tablist" aria-label="Settings Categories">
            <button type="button" class="settings-tab-btn active" role="tab" data-settings-tab="display" aria-selected="true">{ico_display}<span>Display</span></button>
            <button type="button" class="settings-tab-btn" role="tab" data-settings-tab="audio" aria-selected="false">{ico_audio_sm}<span>Audio</span></button>
            <button type="button" class="settings-tab-btn" role="tab" data-settings-tab="controls" aria-selected="false">{ico_controls}<span>Controls</span></button>
            <button type="button" class="settings-tab-btn" role="tab" data-settings-tab="wayfarer" aria-selected="false">{ico_bag_sm}<span>Wayfarer</span></button>
            <button type="button" class="settings-tab-btn" role="tab" data-settings-tab="system" aria-selected="false">{ico_system}<span>System</span></button>
          </nav>

          <div class="settings-tab-viewport">
            <div class="settings-tab-panel active" data-tab-panel="display">
              <div class="setting-row">
                <div class="setting-meta">
                  <strong>Graphics Quality</strong>
                  <small>Switches live without reload (Mid for mobile, High for desktop).</small>
                </div>
                <div class="setting-control">
                  <div class="segmented" id="seg-graphics">
                    <button type="button" data-gfx="mid">Mid</button>
                    <button type="button" data-gfx="high">High</button>
                  </div>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-meta">
                  <strong>Atmosphere &amp; Weather</strong>
                  <small>24h Day/Night solar arc, alpine snowline &amp; speed-of-sound thunder.</small>
                </div>
                <div class="setting-control">
                  <div class="segmented segmented-compact" id="seg-atmosphere">
                    <button type="button" data-atmo="auto">Auto</button>
                    <button type="button" data-atmo="day">Day</button>
                    <button type="button" data-atmo="dusk">Dusk</button>
                    <button type="button" data-atmo="night">Night</button>
                    <button type="button" data-atmo="storm">Storm</button>
                  </div>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-meta">
                  <strong>FPS Readout</strong>
                  <small>Lightweight frame counter in the top-right corner.</small>
                </div>
                <div class="setting-control">
                  <div class="segmented" id="seg-fps">
                    <button type="button" data-fps="false">Off</button>
                    <button type="button" data-fps="true">On</button>
                  </div>
                </div>
              </div>
            </div>

            <div class="settings-tab-panel" data-tab-panel="audio">
              <div class="setting-row">
                <div class="setting-meta"><strong>Master Volume</strong><small>Overall volume across audio, voices &amp; music.</small></div>
                <div class="setting-control slider-control">
                  <input type="range" id="vol-master" min="0" max="100" value="85" />
                  <span id="vol-master-val" class="slider-val-pill">85%</span>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-meta"><strong>Environment &amp; Weather</strong><small>Brook, ridge wind, surf, rain, thunder &amp; crickets.</small></div>
                <div class="setting-control slider-control">
                  <input type="range" id="vol-ambience" min="0" max="100" value="75" />
                  <span id="vol-ambience-val" class="slider-val-pill">75%</span>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-meta"><strong>SFX &amp; Hero Voices</strong><small>Footsteps, weapons, abilities &amp; spoken callouts.</small></div>
                <div class="setting-control slider-control">
                  <input type="range" id="vol-sfx" min="0" max="100" value="85" />
                  <span id="vol-sfx-val" class="slider-val-pill">85%</span>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-meta"><strong>Music Volume</strong><small>Gentle acoustic exploration &amp; Seal melodies.</small></div>
                <div class="setting-control slider-control">
                  <input type="range" id="vol-music" min="0" max="100" value="65" />
                  <span id="vol-music-val" class="slider-val-pill">65%</span>
                </div>
              </div>
            </div>

            <div class="settings-tab-panel" data-tab-panel="controls">
              <div class="setting-row">
                <div class="setting-meta"><strong>Touch Controls</strong><small>Auto-shows on Android &amp; touchscreens.</small></div>
                <div class="setting-control">
                  <div class="segmented" id="seg-touch">
                    <button type="button" data-touch="auto">Auto</button>
                    <button type="button" data-touch="on">On</button>
                    <button type="button" data-touch="off">Off</button>
                  </div>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-meta"><strong>Custom Touch Layout</strong><small>Relocate, resize &amp; tune opacity for every touch button.</small></div>
                <div class="setting-control">
                  <button id="btn-pause-touch-editor" class="cine-btn cine-btn-navy cine-btn-sm btn-with-icon" type="button">{ico_controls}<span>Customize</span></button>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-meta"><strong>Camera Sensitivity</strong><small>Adjust mouse, right-stick &amp; touch-drag look speed.</small></div>
                <div class="setting-control slider-control">
                  <input type="range" id="cam-sens" min="40" max="200" value="100" />
                  <span id="cam-sens-val" class="slider-val-pill">100%</span>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-meta"><strong>Invert Camera Y-Axis</strong><small>Flip vertical look pitch.</small></div>
                <div class="setting-control">
                  <div class="segmented" id="seg-invert-y">
                    <button type="button" data-inverty="false">Normal</button>
                    <button type="button" data-inverty="true">Inverted</button>
                  </div>
                </div>
              </div>
            </div>

            <div class="settings-tab-panel" data-tab-panel="wayfarer">
              <div class="wayfarer-tab-card" id="pause-wayfarer-summary">{wayfarer_tab_html}</div>
              <div class="setting-row">
                <div class="setting-meta"><strong>Wayfarer &amp; Cosmetics</strong><small>Switch Wayfarer, preview voices, or equip unlocked gear.</small></div>
                <div class="setting-control">
                  <button id="btn-pause-avatar" class="cine-btn cine-btn-navy cine-btn-sm btn-with-icon" type="button">{ico_bag_sm}<span>Open Selector</span></button>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-meta"><strong>Wayfarer Journal</strong><small>Review active region quests &amp; Waygate Seals.</small></div>
                <div class="setting-control">
                  <button id="btn-pause-journal" class="cine-btn cine-btn-navy cine-btn-sm btn-with-icon" type="button">{ico_quest}<span>Open Journal</span></button>
                </div>
              </div>
            </div>

            <div class="settings-tab-panel" data-tab-panel="system">
              <div class="setting-row">
                <div class="setting-meta"><strong>Opening Story Intro</strong><small>Replay the animated Grand Compass &amp; Orelia story intro.</small></div>
                <div class="setting-control">
                  <button id="btn-pause-replay-intro" class="cine-btn cine-btn-navy cine-btn-sm btn-with-icon" type="button">{ico_play}<span>Watch Intro</span></button>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-meta"><strong>Save Backup (JSON)</strong><small>Validated by Rust sundered-core · export or restore anytime.</small></div>
                <div class="setting-control setting-btn-pair">
                  <button id="btn-pause-export" class="cine-btn cine-btn-navy cine-btn-sm btn-with-icon" type="button">{ico_export}<span>Export</span></button>
                  <button id="btn-pause-import" class="cine-btn cine-btn-navy cine-btn-sm btn-with-icon" type="button">{ico_import}<span>Import</span></button>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-meta"><strong>Reset Progress</strong><small>Clears quests &amp; seals while preserving your settings.</small></div>
                <div class="setting-control">
                  <button id="btn-pause-reset" class="cine-btn cine-btn-danger cine-btn-sm btn-with-icon" type="button">{ico_reset}<span>Reset Save</span></button>
                </div>
              </div>
            </div>
          </div>

          <input id="input-import-save" type="file" accept="application/json,.json" class="hidden" />

          <!-- STRICT 2-BUTTON FOOTER: SAVE & QUIT -->
          <div class="pause-footer-strict">
            <button id="btn-pause-save" class="cine-btn cine-btn-gold btn-with-icon" type="button">{ico_save}<span>Save</span></button>
            <button id="btn-pause-quit" class="cine-btn cine-btn-danger btn-with-icon" type="button">{ico_quit}<span>Quit</span></button>
          </div>
        </div>
      </section>

      <!-- 6B. SAVE AND QUIT? CONFIRMATION MODAL -->
      <section id="modal-quit-confirm" class="screen-modal hidden" role="dialog" aria-modal="true" aria-label="Save and Quit Confirmation">
        <div class="modal-panel confirm-panel cine-panel">
          <h3 class="heading-with-icon" style="justify-content:center;">{ico_quit}<span>Save and Quit?</span></h3>
          <p class="panel-sub" style="text-align:center;">Your current Wayfarer progress will be saved before returning to the Title Page.</p>
          <div class="confirm-actions">
            <button id="btn-quit-yes" class="cine-btn cine-btn-gold btn-with-icon" type="button">{ico_save}<span>Yes</span></button>
            <button id="btn-quit-no" class="cine-btn cine-btn-ghost btn-with-icon" type="button">{ico_close}<span>No</span></button>
          </div>
        </div>
      </section>

      <!-- 7. WAYGATE SEAL UNLOCK CEREMONY MODAL -->
      <section id="modal-seal-ceremony" class="screen-modal hidden">
        <div class="modal-panel seal-panel cine-panel">
          <div class="seal-emblem" id="seal-emblem">✦</div>
          <h2 id="seal-title">Dawnbreak Seal Restored!</h2>
          <p id="seal-desc" class="panel-sub"></p>
          <div class="seal-actions">
            <button id="btn-seal-stay" class="cine-btn cine-btn-navy" type="button">Explore Region</button>
            <button id="btn-seal-travel" class="cine-btn cine-btn-gold" type="button">Journey to Next Region</button>
          </div>
        </div>
      </section>

      <!-- 8. WAYSTONE FAST TRAVEL MODAL -->
      <section id="modal-waystones" class="screen-modal hidden">
        <div class="modal-panel waystone-panel cine-panel">
          <div class="panel-header">
            <div>
              <h2 class="heading-with-icon">{ico_waystone}<span>Waystone Fast Travel</span></h2>
              <p class="panel-sub">Instant compass-step between activated Waystones across The Convergent Reach.</p>
            </div>
            <button id="btn-waystones-close" class="cine-btn cine-btn-ghost cine-btn-sm btn-with-icon" type="button">{ico_close}<span>Close</span></button>
          </div>
          <div id="waystone-list" class="waystone-list"></div>
        </div>
      </section>

      <!-- 9. GRAND COMPASS FINALE & EPILOGUE CREDITS MODAL -->
      <section id="modal-finale-credits" class="screen-modal hidden">
        <div class="modal-panel credits-panel cine-panel">
          <div class="seal-emblem" style="color:#FFE082;border-color:#FFE082;">✦</div>
          <h2>The Grand Compass Is Restored</h2>
          <p class="panel-sub" id="credits-subtitle">All Five Waygate Seals shine across Orelia.</p>
          <div id="credits-stats" class="credits-stats"></div>
          <div class="credits-scroll">
            <p><strong>THE SUNDERED COMPASS v2.1</strong> — Rust + Three.js Stylized Hand-Painted 3D Adventure</p>
            <p><strong>Regions Restored:</strong> Briarhaven Town · Ironpeak Ridge · Solis Cay · The Abyssal Shelf · The Convergent Reach</p>
            <p><strong>Wayfarers:</strong> Kael (Path-Scout) · Bram (Guild Tinker) · Sera (Tide-Mariner) · Lyra (Wild-Naturalist)</p>
            <p><strong>Free-Roam Epilogue Unlocked:</strong> All cosmetics are now available, Drift Mists have lifted, and any quest can be replayed from your Journal.</p>
          </div>
          <div class="seal-actions">
            <button id="btn-credits-freeroam" class="cine-btn cine-btn-gold" type="button">Enter Free-Roam Epilogue</button>
            <button id="btn-credits-replay" class="cine-btn cine-btn-navy" type="button">Replay Finale Sequence</button>
          </div>
        </div>
      </section>
    "##,
        divider = divider,
        av_name = escape_html(&av.name),
        av_role = escape_html(&av.class_title),
        gfx_label = gfx_label,
        ab_short = ab_short,
        hero_slots_html = hero_slots_html,
        bottom_bar_html = render_wayfarer_bottom_bar_html(state),
        customize_html = render_wayfarer_customize_html(state),
        worldmap_html = render_world_map_cards_html(state),
        quest_list_html = render_quest_journal_html(state),
        wayfarer_tab_html = render_pause_wayfarer_tab_html(state),
        ico_play = render_icon("play", 18, false, ""),
        ico_bag = render_icon("bag", 20, false, ""),
        ico_bag_sm = render_icon("bag", 16, false, ""),
        ico_map = render_icon("map", 20, false, ""),
        ico_settings = render_icon("settings", 20, false, ""),
        ico_back = render_icon("back", 16, false, ""),
        ico_customize = render_icon("customize", 18, false, ""),
        ico_close = render_icon("close", 16, false, ""),
        ico_day = render_icon("weather_day", 14, false, ""),
        ico_gfx = render_icon(gfx_icon, 16, false, ""),
        ico_waystone = render_icon("waystone", 18, false, ""),
        ico_audio = render_icon("audio", 18, false, ""),
        ico_audio_sm = render_icon("audio", 16, false, ""),
        ico_pause = render_icon("pause", 18, false, ""),
        ico_atk = render_icon(&av.basic_attack.icon, 26, false, ""),
        ico_ab = render_icon(&av.ability.icon, 24, false, ""),
        ico_use = render_icon("use", 20, false, ""),
        ico_sprint = render_icon("sprint", 18, false, ""),
        ico_jump = render_icon("jump", 18, false, ""),
        ico_quest = render_icon("quest", 16, false, ""),
        ico_dive = render_icon("dive", 18, false, ""),
        ico_lamp = render_icon("lamp_bright", 18, false, ""),
        ico_display = render_icon("display", 16, false, ""),
        ico_controls = render_icon("controls", 16, false, ""),
        ico_system = render_icon("system", 16, false, ""),
        ico_export = render_icon("export", 15, false, ""),
        ico_import = render_icon("import", 15, false, ""),
        ico_reset = render_icon("reset", 15, false, ""),
        ico_save = render_icon("save", 18, false, ""),
        ico_quit = render_icon("quit", 18, false, ""),
    )
}

pub fn render_wayfarer_bottom_bar_html(state: &GameState) -> String {
    let av = state.avatar();
    let map = state.active_map();
    let ico_wep = render_icon(&av.basic_attack.icon, 20, true, "");
    let ico_ab = render_icon(&av.ability.icon, 22, true, "");
    let ico_voice = render_icon("voice", 16, false, "");
    let ico_play = render_icon("play", 18, false, "");

    format!(
        r#"
      <div class="cine-bar-identity">
        <div class="cine-bar-kicker" style="color:{accent};">{name} · {role}</div>
        <div class="cine-bar-perk"><strong>{perk}:</strong> {perk_sum}</div>
      </div>
      <div class="cine-bar-kit">
        <div class="cine-kit-chip">
          {ico_wep}
          <div>
            <strong>{wep_name}</strong>
            <span>{wep_kind} · {wep_dmg} DMG · {wep_stm} STM</span>
          </div>
        </div>
        <div class="cine-kit-chip cine-kit-ability">
          {ico_ab}
          <div>
            <strong>{ab_name} <em>({ab_role})</em></strong>
            <span>{ab_card}</span>
          </div>
          <span class="cine-cd-pill">{ab_cd}s · {ab_stm} STM</span>
        </div>
      </div>
      <div class="cine-bar-actions">
        <button id="btn-preview-voice" class="cine-btn cine-btn-navy cine-btn-sm btn-with-icon" type="button" title="Hear Hero Voice Callout">
          {ico_voice}<span>Voice</span>
        </button>
        <button id="btn-avatar-confirm" class="cine-btn cine-btn-gold btn-with-icon" type="button">
          {ico_play}<span>Confirm &amp; Enter {map_name}</span>
        </button>
      </div>
    "#,
        accent = av.accent_color_hex,
        name = escape_html(&av.name),
        role = escape_html(&av.class_title),
        perk = escape_html(&av.perk.name),
        perk_sum = escape_html(&av.perk.summary),
        ico_wep = ico_wep,
        wep_name = escape_html(&av.basic_attack.name),
        wep_kind = if av.basic_attack.kind == "ranged" { "Ranged" } else { "Melee" },
        wep_dmg = av.basic_attack.damage as u32,
        wep_stm = av.basic_attack.stamina_cost as u32,
        ico_ab = ico_ab,
        ab_name = escape_html(&av.ability.name),
        ab_role = escape_html(&av.ability.role),
        ab_card = escape_html(&av.ability.card_text),
        ab_cd = av.ability.cooldown_sec,
        ab_stm = av.ability.stamina_cost as u32,
        ico_voice = ico_voice,
        ico_play = ico_play,
        map_name = escape_html(map.name.split_whitespace().next().unwrap_or("Orelia")),
    )
}

pub fn render_wayfarer_customize_html(state: &GameState) -> String {
    let cat = &catalog().avatars.cosmetics;

    let mut swatches = String::new();
    for t in &cat.tints {
        let unlocked = state.is_cosmetic_unlocked("tintId", &t.id);
        let sel = if state.data.cosmetics.tint_id == t.id { " selected" } else { "" };
        let lck = if unlocked { "" } else { " locked" };
        let tip = if unlocked {
            t.name.clone()
        } else {
            format!("{} — Locked: {}", t.name, state.cosmetic_unlock_hint("tintId", &t.id))
        };
        let lock_mark = if unlocked { "" } else { r#"<span class="swatch-lock">🔒</span>"# };
        swatches.push_str(&format!(
            r#"<button type="button" class="swatch-btn{sel}{lck}" data-cosmetic-slot="tintId" data-cosmetic-id="{id}" title="{tip}" style="background:linear-gradient(135deg, {c1} 50%, {c2} 50%);">{lock_mark}</button>"#,
            sel = sel, lck = lck, id = t.id, tip = escape_html(&tip), c1 = t.primary_hex, c2 = t.secondary_hex, lock_mark = lock_mark
        ));
    }

    let mut hats = String::new();
    for h in &cat.hats {
        let unlocked = state.is_cosmetic_unlocked("hatId", &h.id);
        let sel = if state.data.cosmetics.hat_id == h.id { " selected" } else { "" };
        let lck = if unlocked { "" } else { " locked" };
        let label = if unlocked { h.name.clone() } else { format!("🔒 {}", h.name) };
        let tip = if unlocked { h.name.clone() } else { state.cosmetic_unlock_hint("hatId", &h.id) };
        hats.push_str(&format!(
            r#"<button type="button" class="pill-btn{sel}{lck}" data-cosmetic-slot="hatId" data-cosmetic-id="{id}" title="{tip}">{lbl}</button>"#,
            sel = sel, lck = lck, id = h.id, tip = escape_html(&tip), lbl = escape_html(&label)
        ));
    }

    let mut packs = String::new();
    for p in &cat.backpacks {
        let unlocked = state.is_cosmetic_unlocked("backpackId", &p.id);
        let sel = if state.data.cosmetics.backpack_id == p.id { " selected" } else { "" };
        let lck = if unlocked { "" } else { " locked" };
        let label = if unlocked { p.name.clone() } else { format!("🔒 {}", p.name) };
        let tip = if unlocked { p.name.clone() } else { state.cosmetic_unlock_hint("backpackId", &p.id) };
        packs.push_str(&format!(
            r#"<button type="button" class="pill-btn{sel}{lck}" data-cosmetic-slot="backpackId" data-cosmetic-id="{id}" title="{tip}">{lbl}</button>"#,
            sel = sel, lck = lck, id = p.id, tip = escape_html(&tip), lbl = escape_html(&label)
        ));
    }

    format!(
        r#"
      <div class="cosmetic-group">
        <label>Outfit Color Swatch</label>
        <div id="avatar-tints" class="swatch-row">{swatches}</div>
      </div>
      <div class="cosmetic-group">
        <label>Headgear (Default: Bareheaded)</label>
        <div id="avatar-hats" class="pill-row">{hats}</div>
      </div>
      <div class="cosmetic-group">
        <label>Backpack</label>
        <div id="avatar-packs" class="pill-row">{packs}</div>
      </div>
    "#
    )
}

pub fn render_world_map_cards_html(state: &GameState) -> String {
    let mut out = String::new();
    for map in &catalog().maps.maps {
        let unlocked = state.is_map_unlocked(&map.id);
        let active = state.data.active_map_id == map.id;
        let prog = state.map_progress(&map.id);
        let has_seal = state.data.unlocked_seal_ids.iter().any(|s| s == &map.reward_seal.id);
        let state_badge = if has_seal {
            "✦ Seal Claimed"
        } else if active {
            "Active Region"
        } else if unlocked {
            "Unlocked"
        } else {
            "🔒 Locked"
        };
        let cls = format!(
            "worldmap-card{}{}",
            if unlocked { "" } else { " locked" },
            if active { " active" } else { "" }
        );
        let disabled = if unlocked { "" } else { " disabled" };
        let req_note = if unlocked {
            String::new()
        } else {
            r#"<div class="wm-lock-note">Complete 100% of the previous region to break the Drift seal.</div>"#.into()
        };

        out.push_str(&format!(
            r#"<button type="button" class="{cls}" data-map-id="{id}"{disabled}>
                 <div class="wm-top">
                   <span class="wm-order">MAP {ord} · {diff}</span>
                   <span class="wm-state">{st}</span>
                 </div>
                 <h3>{name}</h3>
                 <p>{sub}</p>
                 <div class="wm-prog-track"><div class="wm-prog-fill" style="width:{pct}%;"></div></div>
                 <div class="wm-foot"><span>{done}/{tot} Quests</span><span>{seal}</span></div>
                 {req}
               </button>"#,
            cls = cls,
            id = map.id,
            disabled = disabled,
            ord = map.order,
            diff = escape_html(&map.difficulty),
            st = state_badge,
            name = escape_html(&map.name),
            sub = escape_html(&map.subtitle),
            pct = prog.percent,
            done = prog.completed,
            tot = prog.total,
            seal = escape_html(&map.reward_seal.name),
            req = req_note,
        ));
    }
    out
}

pub fn render_quest_journal_html(state: &GameState) -> String {
    let qs = QuestEngine::list_for_map(state, &state.data.active_map_id);
    let epilogue = state.data.epilogue_unlocked;
    let mut out = String::new();
    for q in qs {
        let cls = format!(
            "quest-item{}{}",
            if q.completed { " done" } else { "" },
            if q.is_active { " active" } else { "" }
        );
        let status = if q.completed {
            "✓ Completed".into()
        } else {
            format!("{}/{}", q.progress, q.target_count)
        };
        let replay_btn = if q.completed && epilogue {
            format!(
                r#"<button type="button" class="cine-btn cine-btn-ghost cine-btn-sm quest-replay-btn" data-replay-quest="{}">Replay Quest</button>"#,
                q.id
            )
        } else {
            String::new()
        };
        out.push_str(&format!(
            r#"<div class="{cls}" data-quest-id="{id}">
                 <div class="qi-head">
                   <strong>{ord}. {title}</strong>
                   <span>{status}</span>
                 </div>
                 <p>{hint}</p>
                 {replay}
               </div>"#,
            cls = cls,
            id = q.id,
            ord = q.order,
            title = escape_html(&q.title),
            status = status,
            hint = escape_html(&q.hint),
            replay = replay_btn,
        ));
    }
    out
}

pub fn render_pause_wayfarer_tab_html(state: &GameState) -> String {
    let av = state.avatar();
    let map = state.active_map();
    let prog = state.map_progress(&map.id);
    let seals = state.data.unlocked_seal_ids.len();
    let shards = state.data.inventory.compass_shards;
    format!(
        r#"
      <div class="wf-tab-top">
        <div>
          <strong style="color:{accent};font-size:1.05rem;">{name} · {role}</strong>
          <div class="wf-tab-perk">{perk}: {perk_sum}</div>
          <div class="wf-tab-perk" style="color:#F2D79B;">{wep} · {ab} ({cd}s CD)</div>
        </div>
        <span class="wf-tab-badge">Seals {seals}/5</span>
      </div>
      <div class="wf-tab-stats">
        <span>Region: <strong>{mname}</strong></span>
        <span>Quests: <strong>{done}/{tot}</strong></span>
        <span>Shards: <strong>{shards}</strong></span>
      </div>
    "#,
        accent = av.accent_color_hex,
        name = escape_html(&av.name),
        role = escape_html(&av.class_title),
        perk = escape_html(&av.perk.name),
        perk_sum = escape_html(&av.perk.summary),
        wep = escape_html(&av.basic_attack.name),
        ab = escape_html(&av.ability.name),
        cd = av.ability.cooldown_sec,
        seals = seals,
        mname = escape_html(&map.name),
        done = prog.completed,
        tot = prog.total,
        shards = shards,
    )
}

/// Generates Picture-2 flanking cardinal labels + ribbon tick offset cleanly in Rust.
pub fn compass_ribbon_neighbors(cardinal: &str) -> (&'static str, &'static str) {
    match cardinal {
        "N" => ("NW", "NE"),
        "NE" => ("N", "E"),
        "E" => ("NE", "SE"),
        "SE" => ("E", "S"),
        "S" => ("SE", "SW"),
        "SW" => ("S", "W"),
        "W" => ("SW", "NW"),
        "NW" => ("W", "N"),
        _ => ("N", "E"),
    }
}

pub fn format_compass_objective_pct(ribbon: &CompassRibbonState) -> f32 {
    // Map [-75 deg .. +75 deg] across [10% .. 90%] of the ribbon width
    let clamped = ribbon.objective_offset_deg.clamp(-75.0, 75.0);
    50.0 + (clamped / 75.0) * 40.0
}
