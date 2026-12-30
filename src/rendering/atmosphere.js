import * as THREE from 'three';
import { assets } from '../core/assets.js';

export const SPEED_OF_SOUND_MPS = 343.0;
const DAY_DURATION_SECONDS = 720.0; // 12 real minutes per full Orelia 24h cycle

/**
 * Real acoustic delay (seconds) between instant lightning flash (c ≈ 3e8 m/s)
 * and audible thunder rumble traveling through air at v_sound = 343 m/s.
 */
export function computeThunderDelaySec(distanceMeters) {
  return Math.max(0.15, Number(distanceMeters || 0) / SPEED_OF_SOUND_MPS);
}

/**
 * Real freezing elevation threshold: alpine peaks (Map 2 or altitude >= 14.5m)
 * convert rain precipitation into drifting low-poly snowfall.
 */
export function isSnowAltitude(mapId, altitudeY = 0) {
  return mapId === 'map_02_ironpeak' || altitudeY >= 14.5;
}

/**
 * Astronomical solar & lunar orbital arc for a 24-hour clock (0..24).
 * Returns elevation angle, daylight/dusk/night blend factors, and directional light offset.
 */
export function computeSolarArc(hour24 = 10.0) {
  const h = ((hour24 % 24) + 24) % 24;
  // 06:00 sunrise (0 rad), 12:00 zenith (PI/2), 18:00 sunset (PI), 00:00 nadir (3PI/2)
  const orbitalAngle = ((h - 6.0) / 24.0) * Math.PI * 2.0;
  const sinElev = Math.sin(orbitalAngle); // +1 at noon, -1 at midnight
  const cosElev = Math.cos(orbitalAngle);

  const isNight = sinElev < -0.05;
  const daylight = THREE.MathUtils.clamp((sinElev + 0.12) / 0.52, 0, 1);
  const nightFactor = THREE.MathUtils.clamp((-sinElev - 0.04) / 0.36, 0, 1);
  // Dusk & dawn golden twilight peaks cleanly around horizon crossings
  const duskFactor = THREE.MathUtils.clamp(1.0 - Math.abs(sinElev - 0.08) / 0.34, 0, 1);

  // Orbiting sun / moon light position (elevation clamped >= 15 deg to keep facet shadows crisp)
  const activeSin = isNight ? Math.max(0.28, -sinElev) : Math.max(0.26, sinElev);
  const activeCos = isNight ? -cosElev : cosElev;
  const horizR = Math.sqrt(Math.max(0.05, 1.0 - activeSin * activeSin));
  const sunOffsetX = activeCos * horizR * 68;
  const sunOffsetY = activeSin * 68;
  const sunOffsetZ = (isNight ? -26 : 30) * horizR;

  return {
    hour: h,
    orbitalAngle,
    sinElev,
    cosElev,
    isNight,
    daylight,
    duskFactor,
    nightFactor,
    sunOffsetX,
    sunOffsetY,
    sunOffsetZ,
  };
}

/**
 * Unified Low-Poly Atmospheric Physics & Science Engine:
 *   - Continuous 24h Astronomical Day / Dawn / Dusk / Starry Night cycle
 *   - Wind-angled Rain streaks & high-altitude Snowfall (zero draw calls when clear)
 *   - Lightning bolts with real speed-of-sound delayed spatial Thunder (dt = d / 343 m/s)
 *   - Nocturnal emissive glow boost for windows, lanterns & Waystones
 *   - Rain surface wetness roughness shift + clean underwater bypass on Map 4 & Map 5 Trench
 */
export class AtmosphereSystem {
  constructor(gameScene, state, ambience = null) {
    this.gameScene = gameScene;
    this.scene = gameScene.scene;
    this.state = state;
    this.ambience = ambience;

    this.timeOfDay = 10.0; // Opens at iconic sunlit Briarhaven morning (10:00)
    this.weatherState = 'clear'; // 'clear' | 'overcast' | 'rain' | 'thunderstorm'
    this.rainIntensity = 0.0;
    this.targetRainIntensity = 0.0;
    this.overcastAmount = 0.0;
    this.nightFactor = 0.0;
    this.duskFactor = 0.0;
    this.windStrength = 1.0;

    // Auto weather phase state machine
    this._weatherTimer = 95.0; // Start with generous sunny stretch before first passing shower
    this._lightningCooldown = 5.5;
    this._flashIntensity = 0.0;
    this._boltLife = 0.0;
    this._pendingThunders = []; // { triggerAt, azimuthRad, distMeters, intensity }

    // Quality & throttling caches
    this._isHighQuality = true;
    this._lastSkySig = -999;
    this._skyUpdateAccum = 0;

    // Scratch colors & matrix (zero per-frame allocations!)
    this._cZenith = new THREE.Color();
    this._cMid = new THREE.Color();
    this._cHorizon = new THREE.Color();
    this._cFog = new THREE.Color();
    this._cSun = new THREE.Color();
    this._cHemiSky = new THREE.Color();
    this._cHemiGround = new THREE.Color();
    this._cAmbient = new THREE.Color();
    this._dummy = new THREE.Object3D();

    // Stylized palette targets for twilight, night, storm & lightning flash
    this._cDuskZenith = new THREE.Color('#274378');
    this._cDuskMid = new THREE.Color('#5E5882');
    this._cDuskHorizon = new THREE.Color('#F29E72');
    this._cDuskSun = new THREE.Color('#FF9F66');

    this._cNightZenith = new THREE.Color('#07122E');
    this._cNightMid = new THREE.Color('#10234E');
    this._cNightHorizon = new THREE.Color('#1A3564');
    this._cMoonLight = new THREE.Color('#9EC4F2');
    this._cNightAmbient = new THREE.Color('#0A1C46');

    this._cStormZenith = new THREE.Color('#1D324D');
    this._cStormMid = new THREE.Color('#2D4B63');
    this._cStormHorizon = new THREE.Color('#47657A');
    this._cStormSun = new THREE.Color('#A8C4D8');
    this._cFlashWhite = new THREE.Color('#E8F6FF');

    this._buildCelestials();
    this._buildPrecipitation();
    this._buildLightningBolt();
  }

  _buildCelestials() {
    this.celestialGroup = new THREE.Group();
    this.celestialGroup.name = 'AtmosphereCelestials';
    this.scene.add(this.celestialGroup);

    // 1. Low-poly octagonal Sun disc
    const sunGeo = new THREE.CircleGeometry(17, 8);
    this.sunDiscMat = new THREE.MeshBasicMaterial({
      color: '#FFF1BD',
      fog: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sunDisc = new THREE.Mesh(sunGeo, this.sunDiscMat);
    this.celestialGroup.add(this.sunDisc);

    // 2. Low-poly faceted Moon
    const moonGeo = new THREE.IcosahedronGeometry(12, 0);
    this.moonMat = new THREE.MeshBasicMaterial({
      color: '#E6F0FF',
      fog: false,
      depthWrite: false,
    });
    this.moonMesh = new THREE.Mesh(moonGeo, this.moonMat);
    this.celestialGroup.add(this.moonMesh);

    // 3. Single-draw-call low-poly Starfield (visible only during dusk/night!)
    this.maxStars = 220;
    const starPositions = new Float32Array(this.maxStars * 3);
    for (let i = 0; i < this.maxStars; i++) {
      // Deterministic golden-angle Fibonacci upper hemisphere distribution
      const u = (i + 0.5) / this.maxStars;
      const elev = 0.14 + u * 0.82; // Above horizon only
      const theta = i * 2.399963229728653;
      const rHoriz = Math.sqrt(Math.max(0, 1 - elev * elev));
      const rad = 335;
      starPositions[i * 3] = Math.cos(theta) * rHoriz * rad;
      starPositions[i * 3 + 1] = elev * rad;
      starPositions[i * 3 + 2] = Math.sin(theta) * rHoriz * rad;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: '#FFF6D8',
      size: 2.8,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.0,
      fog: false,
      depthWrite: false,
    });
    this.starField = new THREE.Points(starGeo, this.starMat);
    this.starField.visible = false;
    this.starField.frustumCulled = false;
    this.celestialGroup.add(this.starField);
  }

  _buildPrecipitation() {
    this.maxPrecip = 340;
    const geo = new THREE.BoxGeometry(0.048, 0.82, 0.048);
    this.precipMat = new THREE.MeshBasicMaterial({
      color: '#C7E7F5',
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.precipMesh = new THREE.InstancedMesh(geo, this.precipMat, this.maxPrecip);
    this.precipMesh.name = 'AtmospherePrecipitation';
    this.precipMesh.frustumCulled = false;
    this.precipMesh.visible = false;

    this._precipData = [];
    for (let i = 0; i < this.maxPrecip; i++) {
      this._precipData.push({
        ox: ((i * 19.73) % 48) - 24,
        oz: ((i * 23.41) % 48) - 24,
        yOff: (i * 2.71) % 24,
        spdMult: 0.85 + (i % 5) * 0.09,
        phase: i * 1.13,
      });
    }
    this.scene.add(this.precipMesh);
  }

  _buildLightningBolt() {
    // Stylized jagged low-poly horizon lightning bolt (single Line, zero per-strike allocations!)
    const pts = [
      new THREE.Vector3(0, 72, 0),
      new THREE.Vector3(-4.5, 56, 1.5),
      new THREE.Vector3(3.2, 43, -1.0),
      new THREE.Vector3(-3.8, 29, 0.8),
      new THREE.Vector3(2.4, 16, -0.6),
      new THREE.Vector3(-1.2, 0, 0),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    this.boltMat = new THREE.LineBasicMaterial({
      color: '#F2FAFF',
      transparent: true,
      opacity: 0.0,
      fog: false,
    });
    this.lightningBolt = new THREE.Line(geo, this.boltMat);
    this.lightningBolt.visible = false;
    this.lightningBolt.frustumCulled = false;
    this.scene.add(this.lightningBolt);
  }

  applyQuality(cfg) {
    this._isHighQuality = Boolean(cfg?.waterHighDetail ?? true);
    this.precipMesh.count = this._isHighQuality ? this.maxPrecip : 140;
    this.starField.geometry.setDrawRange(0, this._isHighQuality ? this.maxStars : 90);
    this.starMat.size = this._isHighQuality ? 2.8 : 2.1;
  }

  onBiomeChanged() {
    // Force immediate sky sync on map transition and clear stale pending thunders
    this._lastSkySig = -999;
    this._pendingThunders.length = 0;
    this._flashIntensity = 0;
    this._boltLife = 0;
    this.lightningBolt.visible = false;
  }

  _advanceAutoWeather(dt) {
    this._weatherTimer -= dt;
    if (this._weatherTimer <= 0) {
      if (this.weatherState === 'clear') {
        const roll = Math.random();
        if (roll < 0.45) {
          this.weatherState = 'overcast';
          this._weatherTimer = 35 + Math.random() * 25;
        } else if (roll < 0.82) {
          this.weatherState = 'rain';
          this._weatherTimer = 42 + Math.random() * 32;
        } else {
          this.weatherState = 'thunderstorm';
          this._weatherTimer = 34 + Math.random() * 22;
        }
      } else if (this.weatherState === 'overcast') {
        this.weatherState = Math.random() < 0.6 ? 'rain' : 'clear';
        this._weatherTimer = 40 + Math.random() * 30;
      } else if (this.weatherState === 'rain') {
        this.weatherState = Math.random() < 0.35 ? 'thunderstorm' : 'clear';
        this._weatherTimer = this.weatherState === 'thunderstorm' ? 30 + Math.random() * 18 : 75 + Math.random() * 45;
      } else {
        this.weatherState = 'rain';
        this._weatherTimer = 24 + Math.random() * 16;
      }
    }
  }

  _spawnLightningStrike(elapsed, playerPos) {
    // Physical strike distance: 350m..2150m -> realistic thunder delay ~1.0s..6.3s at 343 m/s!
    const distMeters = 350 + Math.random() * 1800;
    const azimuthRad = Math.random() * Math.PI * 2;
    const delaySec = computeThunderDelaySec(distMeters);
    const strength = THREE.MathUtils.clamp(1.15 - distMeters / 2600, 0.35, 1.0);

    // Instant visual flash + stylized jagged low-poly bolt on the horizon
    this._flashIntensity = 0.72 + strength * 0.48;
    this._boltLife = 0.24;
    if (playerPos) {
      const boltRadius = 128;
      this.lightningBolt.position.set(
        playerPos.x + Math.sin(azimuthRad) * boltRadius,
        playerPos.y - 4,
        playerPos.z - Math.cos(azimuthRad) * boltRadius
      );
      this.lightningBolt.rotation.y = azimuthRad;
      this.lightningBolt.visible = true;
      this.boltMat.opacity = 1.0;
    }

    // Queue delayed acoustic shockwave (v_sound = 343 m/s)
    this._pendingThunders.push({
      triggerAt: elapsed + delaySec,
      azimuthRad,
      distMeters,
      strength,
    });
  }

  getHudTelemetry(isUnderwater = false) {
    if (isUnderwater) {
      return { icon: 'dive', label: 'DEEP', timeLabel: 'SUBMERGED' };
    }
    const h = Math.floor(this.timeOfDay) % 24;
    const m = Math.floor((this.timeOfDay - Math.floor(this.timeOfDay)) * 60);
    const timeLabel = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

    if (this.rainIntensity > 0.68) {
      return { icon: 'weather_storm', label: 'STORM', timeLabel };
    }
    if (this.rainIntensity > 0.22) {
      return { icon: 'weather_rain', label: 'RAIN', timeLabel };
    }
    if (this.nightFactor > 0.45) {
      return { icon: 'weather_night', label: 'NIGHT', timeLabel };
    }
    if (this.duskFactor > 0.48) {
      return { icon: 'weather_dusk', label: h < 12 ? 'DAWN' : 'DUSK', timeLabel };
    }
    return { icon: 'weather_day', label: 'DAY', timeLabel };
  }

  update(dt, elapsed, { world, playerPos, mapId, isUnderwater = false } = {}) {
    // 1. Clean underwater bypass (Map 4 Abyssal Shelf & Map 5 Sunken Trench)
    if (isUnderwater) {
      this.celestialGroup.visible = false;
      this.precipMesh.visible = false;
      this.lightningBolt.visible = false;
      this.rainIntensity = 0;
      this.nightFactor = 0;
      this.ambience?.setStormIntensity?.(0);
      this.ambience?.setNightAmount?.(0);
      return;
    }

    this.celestialGroup.visible = true;
    const mode = this.state?.data?.settings?.atmosphereMode || 'auto';

    // 2. Resolve Time-of-Day & Weather Target from mode + scripted quest hooks
    let targetRain = 0.0;
    let targetOvercast = 0.0;
    let allowLightning = false;

    if (mode === 'auto') {
      this.timeOfDay = (this.timeOfDay + (dt * 24.0) / DAY_DURATION_SECONDS) % 24.0;
      this._advanceAutoWeather(dt);
      if (this.weatherState === 'overcast') {
        targetOvercast = 0.55;
      } else if (this.weatherState === 'rain') {
        targetOvercast = 0.82;
        targetRain = 0.62;
      } else if (this.weatherState === 'thunderstorm') {
        targetOvercast = 1.0;
        targetRain = 1.0;
        allowLightning = true;
      }
    } else if (mode === 'day') {
      this.timeOfDay = 10.5;
    } else if (mode === 'dusk') {
      this.timeOfDay = 18.2;
    } else if (mode === 'night') {
      this.timeOfDay = 22.5;
    } else if (mode === 'storm') {
      this.timeOfDay = 15.6;
      targetOvercast = 1.0;
      targetRain = 1.0;
      allowLightning = true;
    }

    // Harmonize with Map 1 Quest 8 (Dock Lanterns Dusk) & Map 3 Quest 8 (Solis Squall Storm)
    const questDusk = world?.duskBlend > 0.02 ? world.duskBlend : 0;
    const questStorm = world?.stormBlend > 0.02 ? world.stormBlend : 0;
    if (questStorm > 0.05) {
      targetRain = Math.max(targetRain, questStorm);
      targetOvercast = Math.max(targetOvercast, questStorm);
      if (questStorm > 0.65) allowLightning = true;
    }

    this.rainIntensity = THREE.MathUtils.lerp(this.rainIntensity, targetRain, Math.min(1, dt * 0.9));
    this.overcastAmount = THREE.MathUtils.lerp(this.overcastAmount, targetOvercast, Math.min(1, dt * 0.8));
    this.windStrength = 1.0 + this.rainIntensity * 1.15;

    // 3. Astronomical Solar / Lunar Arc
    const arc = computeSolarArc(this.timeOfDay);
    this.nightFactor = arc.nightFactor;
    this.duskFactor = Math.max(arc.duskFactor, questDusk);
    const effectiveDusk = this.duskFactor * (1 - this.nightFactor * 0.7);

    // Position Sun, Moon & Starfield centered around player XZ
    if (playerPos) {
      this.celestialGroup.position.set(playerPos.x, 0, playerPos.z);
    }
    const sunR = 255;
    this.sunDisc.position.set(arc.cosElev * sunR * 0.82, arc.sinElev * sunR, 115);
    this.sunDisc.lookAt(this.celestialGroup.position);
    this.sunDisc.visible = arc.sinElev > -0.06 && this.overcastAmount < 0.82;

    this.moonMesh.position.set(-arc.cosElev * sunR * 0.82, -arc.sinElev * sunR, -110);
    this.moonMesh.visible = arc.sinElev < 0.06 && this.overcastAmount < 0.85;

    const starOpacity = THREE.MathUtils.clamp((this.nightFactor - 0.1) * (1 - this.overcastAmount * 0.85), 0, 0.95);
    this.starField.visible = starOpacity > 0.03;
    if (this.starField.visible) {
      this.starMat.opacity = starOpacity * (0.88 + Math.sin(elapsed * 2.4) * 0.12);
      this.starField.rotation.y = elapsed * 0.004;
    }

    // 4. Lightning Flash + Speed-of-Sound Delayed Thunder Queue
    if (allowLightning && this.rainIntensity > 0.65) {
      this._lightningCooldown -= dt;
      if (this._lightningCooldown <= 0) {
        this._lightningCooldown = 6.5 + Math.random() * 9.5;
        this._spawnLightningStrike(elapsed, playerPos);
      }
    }
    if (this._flashIntensity > 0.005) {
      this._flashIntensity *= Math.exp(-9.5 * dt);
    } else {
      this._flashIntensity = 0;
    }
    if (this._boltLife > 0) {
      this._boltLife -= dt;
      this.boltMat.opacity = Math.max(0, this._boltLife / 0.24);
      if (this._boltLife <= 0) this.lightningBolt.visible = false;
    }
    for (let i = this._pendingThunders.length - 1; i >= 0; i--) {
      const th = this._pendingThunders[i];
      if (elapsed >= th.triggerAt) {
        this._pendingThunders.splice(i, 1);
        this.ambience?.triggerSpatialThunder?.(th.azimuthRad, th.distMeters, th.strength);
      }
    }

    // 5. Compose Sky, Fog & Key Directional Light (throttled buffer upload!)
    const env = this.gameScene.baseEnv;
    this.gameScene.setSunOffset(arc.sunOffsetX, arc.sunOffsetY, arc.sunOffsetZ);

    // Base biome palette -> Dawn/Dusk twilight -> Starry Night -> Overcast/Storm -> Lightning Flash
    this._cZenith.copy(env.skyZenith).lerp(this._cDuskZenith, effectiveDusk * 0.68).lerp(this._cNightZenith, this.nightFactor);
    this._cMid.copy(env.skyHorizon).lerp(this._cDuskMid, effectiveDusk * 0.65).lerp(this._cNightMid, this.nightFactor);
    this._cHorizon.copy(env.fog).lerp(this._cDuskHorizon, effectiveDusk * 0.72).lerp(this._cNightHorizon, this.nightFactor);

    if (this.overcastAmount > 0.01) {
      const stormTint = this.overcastAmount * (1 - this.nightFactor * 0.45);
      this._cZenith.lerp(this._cStormZenith, stormTint * 0.8);
      this._cMid.lerp(this._cStormMid, stormTint * 0.82);
      this._cHorizon.lerp(this._cStormHorizon, stormTint * 0.75);
    }
    if (this._flashIntensity > 0.01) {
      this._cZenith.lerp(this._cFlashWhite, this._flashIntensity * 0.52);
      this._cMid.lerp(this._cFlashWhite, this._flashIntensity * 0.58);
      this._cHorizon.lerp(this._cFlashWhite, this._flashIntensity * 0.42);
    }

    this.scene.background.copy(this._cMid);
    if (this.scene.fog) {
      this.scene.fog.color.copy(this._cHorizon);
    }

    // Directional Sun/Moon key color & intensity
    this._cSun
      .copy(env.sunLight)
      .lerp(this._cDuskSun, effectiveDusk * 0.78)
      .lerp(this._cMoonLight, this.nightFactor)
      .lerp(this._cStormSun, this.overcastAmount * 0.65);
    if (this._flashIntensity > 0.01) {
      this._cSun.lerp(this._cFlashWhite, this._flashIntensity * 0.85);
    }
    this.gameScene.sunLight.color.copy(this._cSun);

    const baseSunIntensity = THREE.MathUtils.lerp(2.25, 0.72, this.nightFactor) * (1 - effectiveDusk * 0.25);
    this.gameScene.sunLight.intensity =
      baseSunIntensity * (1 - this.overcastAmount * 0.42) + this._flashIntensity * 2.4;

    this._cHemiSky.copy(this._cMid);
    this._cHemiGround.copy(env.shadowAmbient).lerp(this._cNightAmbient, this.nightFactor * 0.65);
    this.gameScene.hemiLight.color.copy(this._cHemiSky);
    this.gameScene.hemiLight.groundColor.copy(this._cHemiGround);
    this.gameScene.hemiLight.intensity =
      THREE.MathUtils.lerp(0.92, 0.48, this.nightFactor) * (1 - this.overcastAmount * 0.2) + this._flashIntensity * 0.9;

    this._cAmbient.copy(env.shadowAmbient).lerp(this._cNightAmbient, this.nightFactor * 0.7);
    this.gameScene.ambientLight.color.copy(this._cAmbient);
    this.gameScene.ambientLight.intensity = THREE.MathUtils.lerp(0.32, 0.42, this.nightFactor);

    // Throttled sky-dome vertex color update (only uploads when visual delta is noticeable!)
    this._skyUpdateAccum += dt;
    const skySig =
      Math.round(this.timeOfDay * 40) +
      Math.round(this.overcastAmount * 50) * 1000 +
      Math.round(effectiveDusk * 50) * 100000 +
      Math.round(this._flashIntensity * 40) * 10000000;
    if (skySig !== this._lastSkySig && (this._skyUpdateAccum >= 0.08 || this._flashIntensity > 0.01)) {
      this._lastSkySig = skySig;
      this._skyUpdateAccum = 0;
      this.gameScene.updateSkyGradient(this._cZenith, this._cMid, this._cHorizon);
    }

    // 6. Nocturnal Emissive Glow Boost (cottage windows, lanterns, Waystones glow warmly at night!)
    if (assets._sharedMaterials?.emissive) {
      assets._sharedMaterials.emissive.emissiveIntensity =
        1.45 + Math.max(this.nightFactor, effectiveDusk * 0.65) * 0.85;
    }

    // 7. Wet Terrain Sheen (Rain subtly lowers matte roughness for cool specular sheen)
    if (world?.terrainMesh?.material && typeof world.terrainMesh.material.roughness === 'number') {
      world.terrainMesh.material.roughness = THREE.MathUtils.lerp(0.91, 0.64, this.rainIntensity);
    }

    // 8. Wind-Angled Rain Streaks / Alpine Snow Crystals (Zero draw calls when clear!)
    const showPrecip = this.rainIntensity > 0.06 && Boolean(playerPos);
    this.precipMesh.visible = showPrecip;
    if (showPrecip) {
      const snowing = isSnowAltitude(mapId, playerPos.y);
      this.precipMat.color.set(snowing ? '#F2F7FF' : '#C7E7F5');
      this.precipMat.opacity = THREE.MathUtils.clamp(this.rainIntensity * (snowing ? 0.84 : 0.68), 0.15, 0.85);

      const dummy = this._dummy;
      const baseX = playerPos.x;
      const baseY = playerPos.y;
      const baseZ = playerPos.z;
      const count = this.precipMesh.count;
      const fallSpd = snowing ? 2.9 : 17.5;
      const windX = snowing ? 1.8 : 4.2 * this.windStrength;
      const tiltZ = snowing ? 0 : Math.atan2(windX, fallSpd);

      for (let i = 0; i < count; i++) {
        const p = this._precipData[i];
        const cycleY = (elapsed * fallSpd * p.spdMult + p.yOff) % 24;
        const y = baseY + 18 - cycleY;
        const driftX = snowing
          ? Math.sin(elapsed * 1.4 + p.phase) * 1.4 + cycleY * 0.25
          : cycleY * (windX / fallSpd);
        const x = baseX + ((((p.ox + driftX + 24) % 48) + 48) % 48) - 24;
        const z = baseZ + p.oz;

        dummy.position.set(x, y, z);
        if (snowing) {
          dummy.rotation.set(elapsed * 1.2 + p.phase, elapsed * 0.9, 0);
          dummy.scale.set(2.4, 0.16, 2.4);
        } else {
          dummy.rotation.set(0, 0, tiltZ);
          dummy.scale.set(0.8, 0.7 + this.rainIntensity * 0.8, 0.8);
        }
        dummy.updateMatrix();
        this.precipMesh.setMatrixAt(i, dummy.matrix);
      }
      this.precipMesh.instanceMatrix.needsUpdate = true;
    }

    // 9. Sync Atmospheric Audio (Rain bed + Night crickets/owl + Dusk hum)
    if (this.ambience) {
      this.ambience.setStormIntensity(this.rainIntensity);
      this.ambience.setNightAmount(this.nightFactor);
      this.ambience.duskAmount = Math.max(0.2, effectiveDusk * 1.15);
    }
  }
}
