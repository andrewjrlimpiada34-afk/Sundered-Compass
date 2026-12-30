import * as THREE from 'three';

/**
 * Crossfading 5-Biome Environmental Soundscape & 3D Spatial Emitter Engine.
 * Supports optional compressed .ogg/.mp3 ambience stems via SoundManager
 * with rich zero-footprint Web Audio API procedural soundscapes for all 5 regions:
 *   - Map 1 (Briarhaven Town): tree breeze, 3D babbling brook, morning birdsong, town bell, dusk fog hum
 *   - Map 2 (Ironpeak Ridge): elevation-modulated howling ridge wind, 3D crackling braziers, stone slides, eagle cry
 *   - Map 3 (Solis Cay): rolling surf waves, palm rustle, gulls, water laps, storm rain/thunder squall layer
 *   - Map 4 (The Abyssal Shelf): dynamic low-pass underwater pressure bed, bubbles, whale-song echoes, 3D thermal vents
 *   - Map 5 (The Convergent Reach): dynamic 4-quadrant zone crossfading + Waystone/Drift Mist wind chimes
 */
export class AmbienceManager {
  constructor(sound) {
    this.sound = sound;
    this.activeMapId = 'map_01_briarhaven';
    this.started = false;

    this.beds = {};
    this.stemGains = {};
    this.spatialEmitters = []; // { type, position, panner, gain, nodes[], extra }

    this.stormIntensity = 0.0; // Dynamic storm rain intensity (0..1)
    this.duskAmount = 0.25; // Map 1 subtle dusk fog hum factor (0..1)
    this.nightAmount = 0.0; // Astronomical night factor (0..1) for crickets/owls

    // Timers for organic one-shot environmental events
    this._timers = {
      bird: 2.5,
      cricket: 3.0,
      bell: 16.0,
      eagle: 9.0,
      pebble: 7.0,
      gull: 4.5,
      lap: 2.2,
      thunder: 8.0,
      bubble: 1.8,
      whale: 11.0,
      chime: 4.0,
      crackle: 0.35,
    };

    // Cached biome weights (briarhaven, ironpeak, solis, abyssal)
    this._weights = { briarhaven: 1, ironpeak: 0, solis: 0, abyssal: 0 };
    this._clocktowerPos = new THREE.Vector3(-22, 12, 13);
    this._waystonePositions = [];
    this._driftMistCenter = new THREE.Vector3(0, 10, 0);
    this._driftMistRadius = 90;

    this.sound.onUnlock(() => this._startEngine());
  }

  _startEngine() {
    if (this.started || !this.sound.ctx) return;
    this.started = true;

    this._buildBriarhavenBed();
    this._buildIronpeakBed();
    this._buildSolisBed();
    this._buildAbyssalBed();
    this._buildStormLayer();

    // Attempt optional .ogg/.mp3 stem layering (no-op when stems.json is empty)
    this._tryLoadOptionalStems();

    // Immediately crossfade to active map
    this.setBiome(this.activeMapId, 0.8);
    this._rebuildSpatialNodes();
  }

  _buildBriarhavenBed() {
    const ctx = this.sound.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.0;
    out.connect(this.sound.ambienceGain);

    // 1. Soft breeze through birch & oak canopy
    const noise = this.sound.createNoiseSource('pink');
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 540;
    bp.Q.value = 1.4;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 190;
    lfo.connect(lfoGain).connect(bp.frequency);

    const windGain = ctx.createGain();
    windGain.gain.value = 0.24;
    noise.connect(bp).connect(windGain).connect(out);
    noise.start();
    lfo.start();

    // 2. Soft dusk fog hum (warm fifth interval drone)
    const hum1 = ctx.createOscillator();
    const hum2 = ctx.createOscillator();
    hum1.type = 'sine';
    hum2.type = 'triangle';
    hum1.frequency.value = 110; // A2
    hum2.frequency.value = 165; // E3
    const humLP = ctx.createBiquadFilter();
    humLP.type = 'lowpass';
    humLP.frequency.value = 260;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.02;
    hum1.connect(humLP);
    hum2.connect(humLP);
    humLP.connect(humGain).connect(out);
    hum1.start();
    hum2.start();

    this.beds.briarhaven = { gain: out, windGain, humGain };
  }

  _buildIronpeakBed() {
    const ctx = this.sound.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.0;
    out.connect(this.sound.ambienceGain);

    // High-altitude howling ridge wind dynamically modulated by player elevation
    const noise = this.sound.createNoiseSource('pink');
    const howlFilter = ctx.createBiquadFilter();
    howlFilter.type = 'bandpass';
    howlFilter.frequency.value = 420;
    howlFilter.Q.value = 4.2;

    const gustLfo = ctx.createOscillator();
    gustLfo.frequency.value = 0.17;
    const gustDepth = ctx.createGain();
    gustDepth.gain.value = 180;
    gustLfo.connect(gustDepth).connect(howlFilter.frequency);

    const windGain = ctx.createGain();
    windGain.gain.value = 0.38;
    noise.connect(howlFilter).connect(windGain).connect(out);

    // Sub-rumble mountain air pressure
    const subNoise = this.sound.createNoiseSource('pink');
    const subLP = ctx.createBiquadFilter();
    subLP.type = 'lowpass';
    subLP.frequency.value = 170;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.22;
    subNoise.connect(subLP).connect(subGain).connect(out);

    noise.start();
    subNoise.start();
    gustLfo.start();

    this.beds.ironpeak = { gain: out, howlFilter, windGain };
  }

  _buildSolisBed() {
    const ctx = this.sound.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.0;
    out.connect(this.sound.ambienceGain);

    // 1. Rhythmic rolling coastal surf waves (slow swell LFO opens filter & gain together)
    const surfNoise = this.sound.createNoiseSource('pink');
    const surfLP = ctx.createBiquadFilter();
    surfLP.type = 'lowpass';
    surfLP.frequency.value = 520;
    const surfGain = ctx.createGain();
    surfGain.gain.value = 0.28;

    const waveLfo = ctx.createOscillator();
    waveLfo.frequency.value = 0.13; // ~7.7s surf wave cycle
    const waveFreqDepth = ctx.createGain();
    waveFreqDepth.gain.value = 340;
    const waveAmpDepth = ctx.createGain();
    waveAmpDepth.gain.value = 0.14;
    waveLfo.connect(waveFreqDepth).connect(surfLP.frequency);
    waveLfo.connect(waveAmpDepth).connect(surfGain.gain);

    surfNoise.connect(surfLP).connect(surfGain).connect(out);

    // 2. Dry palm-frond rustle shimmer
    const palmNoise = this.sound.createNoiseSource('white');
    const palmHP = ctx.createBiquadFilter();
    palmHP.type = 'bandpass';
    palmHP.frequency.value = 3200;
    palmHP.Q.value = 1.6;
    const palmGain = ctx.createGain();
    palmGain.gain.value = 0.032;

    const palmLfo = ctx.createOscillator();
    palmLfo.frequency.value = 0.29;
    const palmDepth = ctx.createGain();
    palmDepth.gain.value = 0.018;
    palmLfo.connect(palmDepth).connect(palmGain.gain);

    palmNoise.connect(palmHP).connect(palmGain).connect(out);

    surfNoise.start();
    palmNoise.start();
    waveLfo.start();
    palmLfo.start();

    this.beds.solis = { gain: out };
  }

  _buildAbyssalBed() {
    const ctx = this.sound.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.0;
    out.connect(this.sound.ambienceGain);

    // Deep muffled underwater pressure bed via BiquadFilter lowpass + deep resonant hum
    const noise = this.sound.createNoiseSource('pink');
    const deepLP = ctx.createBiquadFilter();
    deepLP.type = 'lowpass';
    deepLP.frequency.value = 240;
    deepLP.Q.value = 2.4;

    const pressureGain = ctx.createGain();
    pressureGain.gain.value = 0.45;
    noise.connect(deepLP).connect(pressureGain).connect(out);

    const drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 58;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.08;
    drone.connect(droneGain).connect(out);

    // Subtle feedback delay line for haunting abyssal whale-song echoes
    const echoIn = ctx.createGain();
    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.62;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const echoLP = ctx.createBiquadFilter();
    echoLP.type = 'lowpass';
    echoLP.frequency.value = 520;
    echoIn.connect(out);
    echoIn.connect(delay);
    delay.connect(echoLP).connect(fb).connect(delay);
    echoLP.connect(out);

    noise.start();
    drone.start();

    this.beds.abyssal = { gain: out, deepLP, echoIn };
  }

  _buildStormLayer() {
    const ctx = this.sound.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.0;
    out.connect(this.sound.ambienceGain);

    const rainNoise = this.sound.createNoiseSource('white');
    const rainBP = ctx.createBiquadFilter();
    rainBP.type = 'bandpass';
    rainBP.frequency.value = 2400;
    rainBP.Q.value = 0.7;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.24;
    rainNoise.connect(rainBP).connect(rainGain).connect(out);
    rainNoise.start();

    this.stormBed = { gain: out };
  }

  async _tryLoadOptionalStems() {
    const mapToBed = {
      map_01_briarhaven: 'briarhaven',
      map_02_ironpeak: 'ironpeak',
      map_03_solis_cay: 'solis',
      map_04_abyssal_shelf: 'abyssal',
    };
    for (const [mapId, bedKey] of Object.entries(mapToBed)) {
      const buf = await this.sound.loadOptionalStem(mapId);
      if (!buf || !this.beds[bedKey]) continue;
      const ctx = this.sound.ctx;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const g = ctx.createGain();
      g.gain.value = 0.65;
      src.connect(g).connect(this.beds[bedKey].gain);
      src.start();
      this.stemGains[bedKey] = g;
    }
  }

  setBiome(mapId, fadeSec = 1.4) {
    this.activeMapId = mapId || 'map_01_briarhaven';
    if (!this.started) return;

    const mapWeights = {
      map_01_briarhaven: { briarhaven: 1, ironpeak: 0, solis: 0, abyssal: 0 },
      map_02_ironpeak: { briarhaven: 0, ironpeak: 1, solis: 0, abyssal: 0 },
      map_03_solis_cay: { briarhaven: 0, ironpeak: 0, solis: 1, abyssal: 0 },
      map_04_abyssal_shelf: { briarhaven: 0, ironpeak: 0, solis: 0, abyssal: 1 },
      map_05_convergent_reach: { briarhaven: 0.45, ironpeak: 0.2, solis: 0.2, abyssal: 0.15 },
    };
    this._applyBedWeights(mapWeights[this.activeMapId] || mapWeights.map_01_briarhaven, fadeSec);
  }

  setStormIntensity(amount) {
    this.stormIntensity = THREE.MathUtils.clamp(amount, 0, 1);
    if (this.stormBed && this.sound.ctx) {
      this.stormBed.gain.gain.setTargetAtTime(this.stormIntensity, this.sound.ctx.currentTime, 0.5);
    }
  }

  setNightAmount(amount) {
    this.nightAmount = THREE.MathUtils.clamp(amount, 0, 1);
  }

  /**
   * Speed-of-sound delayed spatial thunder triggered by AtmosphereSystem after (d / 343 m/s).
   * Models atmospheric high-frequency absorption: closer bolts crack crisply (360Hz cutoff),
   * distant bolts roll low and muffled (110Hz cutoff), panned cleanly toward the strike azimuth!
   */
  triggerSpatialThunder(azimuthRad = 0, distMeters = 900, strength = 0.85) {
    if (!this.started || !this.sound.ctx) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const distNorm = THREE.MathUtils.clamp((distMeters - 350) / 1800, 0, 1);

    const src = this.sound.createNoiseSource('pink');
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const startFreq = THREE.MathUtils.lerp(420, 130, distNorm);
    const endFreq = THREE.MathUtils.lerp(75, 42, distNorm);
    const dur = THREE.MathUtils.lerp(2.4, 4.4, distNorm);

    lp.frequency.setValueAtTime(startFreq, now);
    lp.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

    const g = ctx.createGain();
    const peak = Math.max(0.14, 0.48 * strength);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + (distNorm < 0.25 ? 0.08 : 0.42));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    // Stereo pan toward the horizon azimuth of the lightning bolt
    let outNode = this.sound.ambienceGain;
    if (typeof ctx.createStereoPanner === 'function') {
      const pan = ctx.createStereoPanner();
      pan.pan.value = THREE.MathUtils.clamp(Math.sin(azimuthRad) * 0.78, -0.85, 0.85);
      pan.connect(this.sound.ambienceGain);
      outNode = pan;
      setTimeout(() => pan.disconnect(), (dur + 0.3) * 1000);
    }

    src.connect(lp).connect(g).connect(outNode);
    src.start(now);
    src.stop(now + dur + 0.1);
  }

  _applyBedWeights(weights, fadeSec = 0.6) {
    this._weights = { ...weights };
    if (!this.sound.ctx) return;
    const now = this.sound.ctx.currentTime;
    const tc = Math.max(0.08, fadeSec * 0.35);
    for (const key of ['briarhaven', 'ironpeak', 'solis', 'abyssal']) {
      const bed = this.beds[key];
      if (bed) {
        bed.gain.gain.setTargetAtTime(weights[key] || 0, now, tc);
      }
    }
  }

  /**
   * Register 3D spatial emitter anchor points from the active world:
   * [{ type: 'river'|'waterfall'|'brazier'|'thermal_vent'|'clocktower'|'waystone', position: Vector3 }]
   */
  setSpatialEmitters(specs = []) {
    this._emitterSpecs = specs;
    this._waystonePositions = specs
      .filter((s) => s.type === 'waystone')
      .map((s) => s.position.clone());
    const tower = specs.find((s) => s.type === 'clocktower');
    if (tower) this._clocktowerPos.copy(tower.position);

    if (this.started) {
      this._rebuildSpatialNodes();
    }
  }

  _clearSpatialNodes() {
    for (const em of this.spatialEmitters) {
      for (const n of em.nodes) {
        try {
          if (typeof n.stop === 'function') n.stop();
          n.disconnect();
        } catch {
          // ignore already stopped
        }
      }
    }
    this.spatialEmitters = [];
  }

  _rebuildSpatialNodes() {
    this._clearSpatialNodes();
    if (!this.sound.ctx || !this._emitterSpecs) return;
    const ctx = this.sound.ctx;

    for (const spec of this._emitterSpecs) {
      if (!['river', 'waterfall', 'brazier', 'thermal_vent', 'waystone'].includes(spec.type)) {
        continue;
      }

      const refDistance = spec.type === 'waterfall' ? 9 : spec.type === 'river' ? 5.5 : 4.5;
      const maxDistance = spec.type === 'waterfall' ? 65 : 38;
      const panner = this.sound.createPanner(spec.position, { refDistance, maxDistance, rolloffFactor: 1.35 });
      const g = ctx.createGain();
      panner.connect(this.sound.ambienceGain);
      const nodes = [panner, g];

      if (spec.type === 'river' || spec.type === 'waterfall') {
        const src = this.sound.createNoiseSource('pink');
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = spec.type === 'waterfall' ? 620 : 1050;
        bp.Q.value = spec.type === 'waterfall' ? 0.65 : 1.3;

        const lfo = ctx.createOscillator();
        lfo.frequency.value = spec.type === 'waterfall' ? 0.45 : 2.2 + Math.random() * 1.4;
        const lfoG = ctx.createGain();
        lfoG.gain.value = spec.type === 'waterfall' ? 140 : 280;
        lfo.connect(lfoG).connect(bp.frequency);

        g.gain.value = spec.type === 'waterfall' ? 0.46 : 0.28;
        src.connect(bp).connect(g).connect(panner);
        src.start();
        lfo.start();
        nodes.push(src, bp, lfo, lfoG);
      } else if (spec.type === 'brazier') {
        const src = this.sound.createNoiseSource('pink');
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 340;
        g.gain.value = 0.34;
        src.connect(lp).connect(g).connect(panner);
        src.start();
        nodes.push(src, lp);
      } else if (spec.type === 'thermal_vent') {
        const src = this.sound.createNoiseSource('pink');
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 210;
        lp.Q.value = 2.0;
        g.gain.value = 0.48;
        src.connect(lp).connect(g).connect(panner);
        src.start();
        nodes.push(src, lp);
      } else if (spec.type === 'waystone') {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 329.63; // E4 gentle harmonic hum
        g.gain.value = 0.038;
        osc.connect(g).connect(panner);
        osc.start();
        nodes.push(osc);
      }

      this.spatialEmitters.push({
        type: spec.type,
        position: spec.position.clone(),
        panner,
        gain: g,
        nodes,
      });
    }
  }

  /**
   * Frame update: modulates elevation wind, underwater low-pass filter,
   * Map 5 4-quadrant zone crossfading, and organic spatial one-shot events.
   */
  update(dt, elapsed, { playerPos, waterLevel = 0, isUnderwaterMap = false }) {
    if (!this.started || !this.sound.ctx || !playerPos) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;

    // 1. Dynamic underwater BiquadFilter lowpass modulation
    const depthBelowWater = waterLevel - (playerPos.y + 1.2);
    const underwaterFactor = isUnderwaterMap ? 1.0 : THREE.MathUtils.clamp(depthBelowWater / 1.4, 0, 1);
    this.sound.setUnderwaterAmount(underwaterFactor);

    // 2. Map 5 dynamic 4-zone biome crossfading based on player quadrant
    if (this.activeMapId === 'map_05_convergent_reach') {
      const nx = THREE.MathUtils.clamp(playerPos.x / 72, -1, 1);
      const nz = THREE.MathUtils.clamp(playerPos.z / 72, -1, 1);
      const wBriar = Math.max(0.08, (nz + 0.8) * 0.45);
      const wIron = Math.max(0.06, (nx + 0.5) * 0.45);
      const wSolis = Math.max(0.06, (-nx + 0.5) * 0.45);
      const wAbyss = isUnderwaterMap ? 2.5 : Math.max(0.05, (-nz + 0.45) * 0.45);
      const sum = wBriar + wIron + wSolis + wAbyss;
      this._applyBedWeights(
        {
          briarhaven: wBriar / sum,
          ironpeak: wIron / sum,
          solis: wSolis / sum,
          abyssal: wAbyss / sum,
        },
        0.5
      );
    }

    // 3. Elevation-modulated Ironpeak wind + Briarhaven dusk hum sway
    if (this.beds.ironpeak && this._weights.ironpeak > 0.05) {
      const elevT = THREE.MathUtils.clamp((playerPos.y - 4) / 55, 0, 1);
      this.beds.ironpeak.howlFilter.frequency.setTargetAtTime(280 + elevT * 620, now, 0.25);
      this.beds.ironpeak.windGain.gain.setTargetAtTime(0.24 + elevT * 0.34, now, 0.25);
    }
    if (this.beds.briarhaven && this._weights.briarhaven > 0.05) {
      const duskOsc = 0.014 + (Math.sin(elapsed * 0.08) * 0.5 + 0.5) * 0.018 * this.duskAmount;
      this.beds.briarhaven.humGain.gain.setTargetAtTime(duskOsc, now, 0.4);
    }

    // 4. Organic spatial biome one-shots (morning birds fade out at night; nocturnal crickets awaken!)
    if (this._weights.briarhaven > 0.2) {
      if (this.nightAmount < 0.45 && this.stormIntensity < 0.55) {
        this._timers.bird -= dt;
        if (this._timers.bird <= 0) {
          this._timers.bird = 4.2 + Math.random() * 5.8;
          this._triggerMorningBird(playerPos);
        }
      }
      this._timers.bell -= dt;
      if (this._timers.bell <= 0) {
        this._timers.bell = 28.0 + Math.random() * 14.0;
        this._triggerTownBell(this._clocktowerPos);
      }
    }

    // Nocturnal crickets on outdoor land biomes during starry nights
    if (this.nightAmount > 0.42 && !isUnderwaterMap && this.stormIntensity < 0.5) {
      this._timers.cricket -= dt;
      if (this._timers.cricket <= 0) {
        this._timers.cricket = 2.6 + Math.random() * 3.8;
        this._triggerNightCricket(playerPos);
      }
    }

    if (this._weights.ironpeak > 0.2) {
      this._timers.eagle -= dt;
      if (this._timers.eagle <= 0) {
        this._timers.eagle = 14.0 + Math.random() * 12.0;
        this._triggerEagleCry(playerPos);
      }
      this._timers.pebble -= dt;
      if (this._timers.pebble <= 0) {
        this._timers.pebble = 9.0 + Math.random() * 10.0;
        this._triggerStoneSlide(playerPos);
      }
    }

    if (this._weights.solis > 0.2) {
      this._timers.gull -= dt;
      if (this._timers.gull <= 0) {
        this._timers.gull = 7.0 + Math.random() * 8.0;
        this._triggerSeabirdCall(playerPos);
      }
      this._timers.lap -= dt;
      if (this._timers.lap <= 0) {
        this._timers.lap = 2.4 + Math.random() * 2.8;
        this._triggerWaterLap(playerPos);
      }
      if (this.stormIntensity > 0.2) {
        this._timers.thunder -= dt;
        if (this._timers.thunder <= 0) {
          this._timers.thunder = 9.0 + Math.random() * 11.0;
          this._triggerThunderRumble();
        }
      }
    }

    if (this._weights.abyssal > 0.2 || underwaterFactor > 0.5) {
      this._timers.bubble -= dt;
      if (this._timers.bubble <= 0) {
        this._timers.bubble = 1.6 + Math.random() * 2.6;
        this._triggerBubbleBurst(playerPos);
      }
      this._timers.whale -= dt;
      if (this._timers.whale <= 0) {
        this._timers.whale = 15.0 + Math.random() * 14.0;
        this._triggerWhaleSong();
      }
    }

    // Crackling watchfire brazier embers (positional)
    this._timers.crackle -= dt;
    if (this._timers.crackle <= 0) {
      this._timers.crackle = 0.25 + Math.random() * 0.65;
      for (const em of this.spatialEmitters) {
        if (em.type === 'brazier' && em.position.distanceTo(playerPos) < 24) {
          this._triggerFireCrackle(em.position);
        }
      }
    }

    // Wind-chimes near Waystones or Map 5 Drift Mist perimeter
    this._timers.chime -= dt;
    if (this._timers.chime <= 0) {
      this._timers.chime = 3.5 + Math.random() * 4.5;
      const nearWaystone = this._waystonePositions.find((p) => p.distanceTo(playerPos) < 15);
      const nearDriftEdge =
        this.activeMapId === 'map_05_convergent_reach' &&
        playerPos.distanceTo(this._driftMistCenter) > this._driftMistRadius;
      if (nearWaystone) {
        this._triggerWindChime(nearWaystone);
      } else if (nearDriftEdge) {
        this._triggerWindChime(playerPos.clone().add(new THREE.Vector3(0, 3, 0)));
      }
    }
  }

  // --- Procedural Spatial Ambient Event Synthesizers ---

  _triggerNightCricket(playerPos) {
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const ang = Math.random() * Math.PI * 2;
    const dist = 6 + Math.random() * 14;
    const pos = new THREE.Vector3(
      playerPos.x + Math.cos(ang) * dist,
      playerPos.y + 0.5,
      playerPos.z + Math.sin(ang) * dist
    );
    const panner = this.sound.createPanner(pos, { refDistance: 5, maxDistance: 32 });
    panner.connect(this.sound.ambienceGain);

    for (let i = 0; i < 3; i++) {
      const t0 = now + i * 0.11;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 4150 + (i % 2) * 180;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.022 * this.nightAmount, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);
      osc.connect(g).connect(panner);
      osc.start(t0);
      osc.stop(t0 + 0.085);
    }
    setTimeout(() => panner.disconnect(), 600);
  }

  _triggerMorningBird(playerPos) {
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const ang = Math.random() * Math.PI * 2;
    const dist = 10 + Math.random() * 16;
    const pos = new THREE.Vector3(
      playerPos.x + Math.cos(ang) * dist,
      playerPos.y + 4.5 + Math.random() * 5,
      playerPos.z + Math.sin(ang) * dist
    );
    const panner = this.sound.createPanner(pos, { refDistance: 7, maxDistance: 45 });
    panner.connect(this.sound.ambienceGain);

    const base = 2200 + Math.random() * 1100;
    const notes = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < notes; i++) {
      const t0 = now + i * 0.14;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * (0.95 + i * 0.12), t0);
      osc.frequency.exponentialRampToValueAtTime(base * (1.28 + Math.random() * 0.15), t0 + 0.055);
      osc.frequency.exponentialRampToValueAtTime(base * 0.9, t0 + 0.11);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.055, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
      osc.connect(g).connect(panner);
      osc.start(t0);
      osc.stop(t0 + 0.13);
    }
    setTimeout(() => panner.disconnect(), 800);
  }

  _triggerTownBell(bellPos) {
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const panner = this.sound.createPanner(bellPos, { refDistance: 12, maxDistance: 95, rolloffFactor: 0.9 });
    panner.connect(this.sound.ambienceGain);

    // Warm bronze bell partials
    const fundamental = 392.0; // G4
    const partials = [
      [1.0, 0.09, 3.2],
      [2.0, 0.045, 2.2],
      [2.756, 0.028, 1.5],
      [4.07, 0.015, 0.9],
    ];
    for (const [ratio, amp, dur] of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = fundamental * ratio;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g).connect(panner);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }
    setTimeout(() => panner.disconnect(), 3600);
  }

  _triggerEagleCry(playerPos) {
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const pos = playerPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 30, 18, (Math.random() - 0.5) * 30));
    const panner = this.sound.createPanner(pos, { refDistance: 14, maxDistance: 85 });
    panner.connect(this.sound.ambienceGain);

    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    bp.type = 'bandpass';
    bp.frequency.value = 2300;
    bp.Q.value = 3.5;

    osc.frequency.setValueAtTime(2950, now);
    osc.frequency.exponentialRampToValueAtTime(1650, now + 0.85);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

    osc.connect(bp).connect(g).connect(panner);
    osc.start(now);
    osc.stop(now + 0.95);
    setTimeout(() => panner.disconnect(), 1100);
  }

  _triggerStoneSlide(playerPos) {
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const pos = playerPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 26, 4, (Math.random() - 0.5) * 26));
    const panner = this.sound.createPanner(pos, { refDistance: 8, maxDistance: 50 });
    panner.connect(this.sound.ambienceGain);

    for (let i = 0; i < 6; i++) {
      const t0 = now + i * (0.09 + Math.random() * 0.06);
      const src = this.sound.createNoiseSource('white');
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      bp.type = 'bandpass';
      bp.frequency.value = 900 + Math.random() * 1400;
      bp.Q.value = 3.0;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.08 * (1 - i * 0.12), t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
      src.connect(bp).connect(g).connect(panner);
      src.start(t0);
      src.stop(t0 + 0.08);
    }
    setTimeout(() => panner.disconnect(), 1400);
  }

  _triggerSeabirdCall(playerPos) {
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const pos = playerPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 24, 10, (Math.random() - 0.5) * 24));
    const panner = this.sound.createPanner(pos, { refDistance: 10, maxDistance: 65 });
    panner.connect(this.sound.ambienceGain);

    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    bp.type = 'bandpass';
    bp.frequency.value = 1650;
    bp.Q.value = 2.6;
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(1920, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(1020, now + 0.52);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.07, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);
    osc.connect(bp).connect(g).connect(panner);
    osc.start(now);
    osc.stop(now + 0.6);
    setTimeout(() => panner.disconnect(), 750);
  }

  _triggerWaterLap(playerPos) {
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const base = 240 + Math.random() * 140;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.9, now + 0.09);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g).connect(this.sound.ambienceGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  _triggerThunderRumble() {
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const src = this.sound.createNoiseSource('pink');
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(190, now);
    lp.frequency.exponentialRampToValueAtTime(55, now + 2.8);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.42 * this.stormIntensity, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 3.1);
    src.connect(lp).connect(g).connect(this.sound.ambienceGain);
    src.start(now);
    src.stop(now + 3.2);
  }

  _triggerBubbleBurst(playerPos) {
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const pos = playerPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 10, 1, (Math.random() - 0.5) * 10));
    const panner = this.sound.createPanner(pos, { refDistance: 5, maxDistance: 30 });
    panner.connect(this.sound.ambienceGain);

    for (let i = 0; i < 4; i++) {
      const t0 = now + i * 0.085;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const f = 320 + i * 110 + Math.random() * 90;
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 2.1, t0 + 0.075);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.055, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08);
      osc.connect(g).connect(panner);
      osc.start(t0);
      osc.stop(t0 + 0.09);
    }
    setTimeout(() => panner.disconnect(), 700);
  }

  _triggerWhaleSong() {
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const dest = this.beds.abyssal?.echoIn || this.sound.ambienceGain;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(215, now + 1.1);
    osc.frequency.exponentialRampToValueAtTime(118, now + 2.8);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 3.0);
    osc.connect(g).connect(dest);
    osc.start(now);
    osc.stop(now + 3.1);
  }

  _triggerFireCrackle(pos) {
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const panner = this.sound.createPanner(pos, { refDistance: 4, maxDistance: 24 });
    panner.connect(this.sound.ambienceGain);
    const src = this.sound.createNoiseSource('white');
    const hp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    hp.type = 'highpass';
    hp.frequency.value = 3600;
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    src.connect(hp).connect(g).connect(panner);
    src.start(now);
    src.stop(now + 0.04);
    setTimeout(() => panner.disconnect(), 120);
  }

  _triggerWindChime(pos) {
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const panner = this.sound.createPanner(pos, { refDistance: 6, maxDistance: 36 });
    panner.connect(this.sound.ambienceGain);
    const notes = [587.33, 659.25, 880.0, 1046.5, 1174.66]; // D pentatonic shimmer
    const picks = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < picks; i++) {
      const t0 = now + i * 0.22;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = notes[Math.floor(Math.random() * notes.length)];
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.045, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
      osc.connect(g).connect(panner);
      osc.start(t0);
      osc.stop(t0 + 1.7);
    }
    setTimeout(() => panner.disconnect(), 2600);
  }
}
