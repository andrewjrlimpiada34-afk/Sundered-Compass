import * as THREE from 'three';
import { assets } from '../../core/assets.js';
import { WorldCollision } from '../collision.js';
import { TerrainGrounder, createContactShadow } from '../terrainUtils.js';

function createQuestMarkerTexture(symbol) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.translate(48, 48);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = symbol === '!' ? '#FFD15C' : '#4CD1C8';
  ctx.strokeStyle = '#104973';
  ctx.lineWidth = 7;
  ctx.fillRect(-26, -26, 52, 52);
  ctx.strokeRect(-26, -26, 52, 52);
  ctx.restore();
  ctx.fillStyle = '#104973';
  ctx.font = '900 44px Trebuchet MS, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 48, 51);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Complete Playable Map 3 — Solis Cay (Island, Medium, 12 Quests).
 * Features:
 *   - Multi-island turquoise tropical archipelago with flat-shaded biscuit sand & coral bluffs
 *   - Drivable low-poly wooden skiff (skiff_boat.glb) honoring Mariner's Deep Lung & Keel perk
 *   - Dynamic Tide Clock (low/high tide raising & lowering ocean height, exposing sandbar cave & drifting crates)
 *   - Squall Storm weather system (darkening sky, angled rain streaks, choppy waves, rain/thunder audio layer)
 *   - Interactive Sundial Shadow Puzzle on Coral Bluff
 *   - Macaque Spyglass Chase AI, nesting Sea Turtles, scuttling Reef Crabs & circling Gulls
 *   - Western Mangrove Channel skiff navigation buoys
 *   - Third Seal: Tidegate Arch ceremony awarding Island Shard & unlocking Map 4 (The Abyssal Shelf)
 */
export class SolisCayMap {
  constructor(
    gameScene,
    state,
    questEngine,
    { sfx, ambience, onOpenSundialPuzzle, onSealCeremony } = {}
  ) {
    this.mapId = 'map_03_solis_cay';
    this.gameScene = gameScene;
    this.scene = gameScene.scene;
    this.state = state;
    this.quests = questEngine;
    this.sfx = sfx || null;
    this.ambience = ambience || null;
    this.onOpenSundialPuzzle = onOpenSundialPuzzle || null;
    this.onSealCeremony = onSealCeremony || null;

    this.root = new THREE.Group();
    this.root.name = 'Map03_SolisCay';
    this.scene.add(this.root);

    this.baseWaterLevel = 0.0;
    this.waterLevel = 0.0;
    this.worldHalfSize = 84;
    this.spawnPoint = new THREE.Vector3(0, 2.2, 16);

    // Dynamic Tide Clock (~42s full cycle, offsettable via Cora's Tide Chime!)
    this.tidePhaseOffset = 0.0;
    this.tideNormalized = 0.0; // -1 = Low Tide (-0.65m), +1 = High Tide (+0.55m)
    this.tideLabel = 'MID TIDE';

    // Squall Storm weather state (0 = sunny tropical, 1 = full tropical squall)
    this.stormActive = false;
    this.stormBlend = 0.0;
    this._cSunBg = new THREE.Color('#7CD5DC');
    this._cStormBg = new THREE.Color('#224963');
    this._cSunFog = new THREE.Color('#A8DEE0');
    this._cStormFog = new THREE.Color('#34586E');
    this._cSunLight = new THREE.Color('#FFF3D1');
    this._cStormLight = new THREE.Color('#8FB3C7');

    this.collision = new WorldCollision((x, z) => this.getTerrainHeight(x, z));

    // Drivable Skiff state
    this.skiff = {
      mesh: null,
      repaired: this.quests.isCompleted('q03_01'),
      occupied: false,
      position: new THREE.Vector3(4.5, 0.0, 31.5),
      yaw: Math.PI,
      speed: 0,
      turnVel: 0,
    };

    // World collections
    this.foliageEntries = [];
    this.npcEntries = [];
    this.interactables = [];
    this.floatingItems = [];
    this.driftingCrates = [];
    this.pulseRings = [];
    this.spatialAudioEmitters = [];

    // Wildlife & quest helpers
    this.macaque = null;
    this.turtles = [];
    this.crabs = [];
    this.gulls = [];
    this.lighthouseBeam = null;
    this.sealAnimation = null;

    this._wildlifeCallTimer = 6.0;
    this._markerTexExclaim = createQuestMarkerTexture('!');
    this._markerTexQuestion = createQuestMarkerTexture('?');
    this._qualityConfig = {
      foliageRatio: 1.0,
      foliageWindSway: true,
      waterHighDetail: true,
      particleRatio: 1.0,
    };

    this._dummy = new THREE.Object3D();
    this._surfScratch = { y: 0, normalY: 1, hit: false };
    this.grounder = null;

    this._buildArchipelagoTerrain();
    this._buildOceanWater();
    this._buildWeatherParticles();
  }

  /**
   * Sculpted multi-island seabed & sandy islets:
   *   - Main Island at (0, 4) with Lighthouse bluff at (-6, -8)
   *   - Low-Tide Coral Sandbar linking (20, 8) -> East Cave & Coral Bluff Islet (38, 10)
   *   - Western Mangrove Islets framing a navigable skiff channel (-34, -4)
   *   - Northeast Reef Islet for Diving Bell & Tidegate Arch (36, -42)
   */
  getTerrainHeight(x, z) {
    if (this.grounder) return this.grounder.sampleHeight(x, z);
    return this._analyticalTerrainHeight(x, z);
  }

  sampleGroundNormalY(x, z) {
    return this.grounder ? this.grounder.sampleSurface(x, z, this._surfScratch).normalY : 1;
  }

  _analyticalTerrainHeight(x, z) {
    let h = -3.4; // Turquoise lagoon seabed default

    const addIsland = (ix, iz, radius, peakH, flatTop = 0.45) => {
      const d = Math.hypot(x - ix, z - iz);
      if (d < radius) {
        const t = 1 - d / radius;
        const shaped = Math.pow(Math.min(1, t / (1 - flatTop)), 1.45);
        h = Math.max(h, -3.2 + (peakH + 3.2) * shaped);
      }
    };

    // 1. Central Main Island + Lighthouse Bluff + Palm Lagoon Cove
    addIsland(0, 6, 29, 3.2, 0.55);
    addIsland(-6, -8, 15, 8.8, 0.35); // Solis Lighthouse cliff bluff
    addIsland(-16, 10, 14, 2.2, 0.5); // Palm Lagoon beach

    // 2. Low-Tide Exposed Coral Sandbar (y ≈ -0.15m: dry at low tide -0.65m, submerged at high tide +0.55m!)
    const barDist = Math.abs(z - 9.5);
    if (x > 16 && x < 34 && barDist < 4.6) {
      const bt = 1 - barDist / 4.6;
      const sandbarH = -0.95 + bt * 0.88; // peaks at -0.07m!
      h = Math.max(h, sandbarH);
    }

    // 3. Eastern Coral Bluff & Tidal Sea-Cave Islet
    addIsland(40, 10, 16, 4.6, 0.42);

    // 4. Western Mangrove Channel flanking islets (leaving navigable water channel down x ≈ -34!)
    addIsland(-48, 2, 13, 2.8, 0.4);
    addIsland(-44, -22, 12, 2.6, 0.4);
    addIsland(-26, -24, 10, 2.4, 0.4);

    // 5. Northeast Reef Islet — Bell Anchor Shoal & Tidegate Arch
    addIsland(36, -42, 18, 5.4, 0.48);

    // Gentle organic low-poly dune ripple on land
    if (h > -1.0) {
      h += Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.25;
    }

    return h;
  }

  getWalkableHeight(x, z) {
    return this.collision.sampleWalkableSurface(x, z).y;
  }

  resolveHorizontalMovement(prevX, prevZ, nextX, nextZ, radius = 0.42) {
    return this.collision.resolveMovement(prevX, prevZ, nextX, nextZ, radius, this.worldHalfSize - 5);
  }

  getSurfaceType(x, z, y, isSwimming = false) {
    if (isSwimming && y < this.waterLevel - 0.3) return 'underwater';
    const sample = this.collision.sampleWalkableSurface(x, z);
    if (sample.surfaceHint) return sample.surfaceHint; // 'wood' on Driftwood Pier & Bamboo Docks
    if (y <= this.waterLevel + 0.22) return 'water_shallow';
    if (y > 4.8) return 'stone';
    if (y > 2.6) return 'grass';
    return 'sand';
  }

  getSpatialAudioEmitters() {
    return this.spatialAudioEmitters;
  }

  toggleSquallStorm(force) {
    this.stormActive = typeof force === 'boolean' ? force : !this.stormActive;
    this.state.showToast(
      this.stormActive
        ? 'Tropical Squall rolling in! Rain, wind, and thunder intensify.'
        : 'The squall breaks—bright tropical sun returns over Solis Cay!'
    );
  }

  advanceTideToLow() {
    // Shift tide clock cleanly into Low Tide so players can cross the exposed sandbar immediately!
    const nowSec = performance.now() * 0.001;
    const cycle = (nowSec * 0.15) % (Math.PI * 2);
    // sin(cycle + offset) == -1 => offset = 3*PI/2 - cycle
    this.tidePhaseOffset = (Math.PI * 1.5 - cycle + Math.PI * 2) % (Math.PI * 2);
    this.sfx?.playCompassPulse();
    this.state.showToast('Tide Chime sounded — ocean recedes to LOW TIDE! The eastern sandbar cave is exposed.');
  }

  /**
   * Skiff steering & buoyancy physics called by PlayerController when aboard the skiff.
   * Honors Mariner (Sera)'s Deep Lung & Keel modifiers!
   */
  updateSkiffControl(dt, elapsed, input, avatarMods = {}) {
    const sk = this.skiff;
    if (!sk.mesh || !sk.occupied) return;

    const speedMult = avatarMods.skiffSpeedMult ?? 1.0;
    const turnMult = avatarMods.skiffTurnRateMult ?? 1.0;
    const swayMult = avatarMods.skiffWaveSwayMult ?? 1.0;

    const throttle = input.moveY; // +1 forward, -1 reverse
    const steer = -input.moveX; // A turns left (+yaw), D turns right (-yaw)
    const maxSpeed = (input.sprint ? 12.2 : 8.8) * speedMult;

    const targetSpeed = throttle * maxSpeed;
    sk.speed = THREE.MathUtils.lerp(sk.speed, targetSpeed, 1 - Math.exp(-4.5 * dt));
    const turnRate = 1.95 * turnMult * (Math.abs(sk.speed) > 0.4 ? 1.0 : 0.65);
    sk.yaw += steer * turnRate * dt;

    // Forward direction (bow of skiff_boat.glb points along -Y in Blender -> +Z in glTF, wait: in generate_biomes bow is at -Y -> +Z in glTF!)
    const fwdX = Math.sin(sk.yaw);
    const fwdZ = Math.cos(sk.yaw);
    const nextX = THREE.MathUtils.clamp(sk.position.x + fwdX * sk.speed * dt, -this.worldHalfSize + 6, this.worldHalfSize - 6);
    const nextZ = THREE.MathUtils.clamp(sk.position.z + fwdZ * sk.speed * dt, -this.worldHalfSize + 6, this.worldHalfSize - 6);

    // Keep skiff floating in navigable water (prevent beaching deep inland!)
    const bedH = this.getTerrainHeight(nextX, nextZ);
    if (bedH < this.waterLevel - 0.15) {
      sk.position.x = nextX;
      sk.position.z = nextZ;
    } else {
      sk.speed *= 0.25;
    }

    const waveAmp = (this.stormBlend * 0.22 + 0.08) * swayMult;
    sk.position.y = this.waterLevel - 0.05 + Math.sin(elapsed * 2.4 + sk.position.x * 0.2) * waveAmp;
    sk.mesh.position.copy(sk.position);
    sk.mesh.rotation.y = sk.yaw;
    sk.mesh.rotation.z = Math.sin(elapsed * 2.1) * 0.09 * swayMult * (1 + this.stormBlend);
    sk.mesh.rotation.x = Math.cos(elapsed * 1.8) * 0.07 * swayMult * (1 + this.stormBlend);
  }

  tryDisembarkSkiff() {
    const sk = this.skiff;
    if (!sk.occupied) return null;
    // Find nearest dry shore or pier spot within 6.5m, or hop straight out into shallows!
    let best = null;
    let bestH = -99;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sx = sk.position.x + Math.cos(a) * 3.6;
      const sz = sk.position.z + Math.sin(a) * 3.6;
      const h = this.getWalkableHeight(sx, sz);
      if (h > bestH) {
        bestH = h;
        best = new THREE.Vector3(sx, Math.max(h, this.waterLevel), sz);
      }
    }
    sk.occupied = false;
    sk.speed = 0;
    this.sfx?.playFootstep('wood');
    this.state.showToast('Disembarked Wooden Skiff.');
    return best || sk.position.clone().add(new THREE.Vector3(0, 1.0, 0));
  }

  _buildArchipelagoTerrain() {
    const size = 186;
    const segs = 78;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let z = pos.getZ(i);
      if (Math.abs(x) < size * 0.48 && Math.abs(z) < size * 0.48) {
        x += Math.sin(x * 1.13 + z * 0.91) * 0.35;
        z += Math.cos(x * 0.87 - z * 1.09) * 0.35;
      }
      pos.setXYZ(i, x, this.getTerrainHeight(x, z), z);
    }

    const flatGeo = geo.toNonIndexed();
    geo.dispose();
    flatGeo.computeVertexNormals();

    const fPos = flatGeo.attributes.position;
    const fNorm = flatGeo.attributes.normal;
    const colors = new Float32Array(fPos.count * 3);

    const cDeepBed = new THREE.Color('#153363');
    const cShallowSand = new THREE.Color('#E8C99B');
    const cBiscuitSand = new THREE.Color('#F7D7A0');
    const cPalmGrass = new THREE.Color('#B8CF65');
    const cSeaGrape = new THREE.Color('#4D9668');
    const cCoralBluff = new THREE.Color('#E6996E');
    const cCliffPlum = new THREE.Color('#8E545F');
    const tmp = new THREE.Color();

    for (let i = 0; i < fPos.count; i += 3) {
      const cy = (fPos.getY(i) + fPos.getY(i + 1) + fPos.getY(i + 2)) / 3;
      const ny = fNorm.getY(i);
      const nx = fNorm.getX(i);

      if (cy < -1.2) {
        tmp.copy(cDeepBed);
      } else if (cy < 0.35) {
        tmp.copy(cShallowSand);
      } else if (cy < 1.8) {
        tmp.copy(cBiscuitSand);
      } else if (ny < 0.84) {
        tmp.copy(nx > 0 ? cCoralBluff : cCliffPlum);
      } else {
        tmp.copy(cy > 4.2 ? cCoralBluff : nx > 0 ? cPalmGrass : cSeaGrape);
      }

      for (let k = 0; k < 3; k++) {
        colors[(i + k) * 3] = tmp.r;
        colors[(i + k) * 3 + 1] = tmp.g;
        colors[(i + k) * 3 + 2] = tmp.b;
      }
    }

    flatGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.9,
      metalness: 0.0,
    });
    this.terrainMesh = new THREE.Mesh(flatGeo, mat);
    this.terrainMesh.receiveShadow = true;
    this.root.add(this.terrainMesh);
    this.grounder = new TerrainGrounder(this.terrainMesh, (x, z) => this._analyticalTerrainHeight(x, z));
  }

  _buildOceanWater() {
    const geo = new THREE.PlaneGeometry(240, 240, 52, 52);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    this._waterVertCount = pos.count;
    const colors = new Float32Array(pos.count * 3);
    const cLagoon = new THREE.Color('#4CD1C8');
    const cReef = new THREE.Color('#249BB3');
    const cDeep = new THREE.Color('#104973');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const bed = this.getTerrainHeight(x, z);
      if (bed > -1.3) tmp.copy(cLagoon);
      else if (bed > -2.8) tmp.copy(cReef);
      else tmp.copy(cDeep);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.waterMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.16,
      metalness: 0.18,
      transparent: true,
      opacity: 0.86,
    });
    this.waterMesh = new THREE.Mesh(geo, this.waterMaterial);
    this.waterMesh.receiveShadow = true;
    this.root.add(this.waterMesh);
  }

  _buildWeatherParticles() {
    // Dual-purpose instanced particles: sunlit tropical sea-motes normally, angled driving RAIN streaks in Squall Storm!
    this.maxParticles = 300;
    const geo = new THREE.BoxGeometry(0.05, 0.55, 0.05);
    this.weatherMat = new THREE.MeshBasicMaterial({
      color: '#FFF0D6',
      transparent: true,
      opacity: 0.72,
    });
    this.particleMesh = new THREE.InstancedMesh(geo, this.weatherMat, this.maxParticles);
    this.particleMesh.frustumCulled = false;

    this._particleData = [];
    for (let i = 0; i < this.maxParticles; i++) {
      this._particleData.push({
        x: ((i * 29.7) % 140) - 70,
        z: ((i * 31.3) % 140) - 70,
        yOff: (i * 3.1) % 18,
        spd: 12 + (i % 7) * 2.2,
        phase: i * 0.9,
      });
    }
    this.root.add(this.particleMesh);
  }

  async populate() {
    this.collision.clear();

    const place = async (
      path,
      x,
      z,
      { rotY = 0, scale = 1, yOffset = 0, castShadow = true, isFoliage = false, sway = 0.03, highOnly = false, colliderCircle = 0, colliderBox = null } = {}
    ) => {
      const obj = await assets.cloneStaticModel(path, { castShadow, receiveShadow: true });
      const y = this.getTerrainHeight(x, z) + yOffset;
      obj.position.set(x, y, z);
      obj.rotation.y = rotY;
      obj.scale.setScalar(scale);
      this.root.add(obj);
      if (colliderCircle > 0) this.collision.addCircle(x, z, colliderCircle);
      if (colliderBox) this.collision.addBox(x, z, colliderBox[0], colliderBox[1], rotY);
      if (isFoliage) {
        this.foliageEntries.push({
          obj,
          sway,
          baseRotZ: obj.rotation.z,
          baseRotX: obj.rotation.x,
          phase: x * 0.25 + z * 0.33,
          highOnly,
        });
      }
      return obj;
    };

    // =========================================================================
    // 1. ICONIC ISLAND STRUCTURES: PIER, LIGHTHOUSE, SKIFF, DIVING BELL, TIDEGATE ARCH
    // =========================================================================

    // Driftwood Pier extending south into the harbor
    const pier = await assets.cloneStaticModel('/assets/models/structures/bamboo_pier.glb');
    pier.position.set(0, -0.5, 26.5);
    this.root.add(pier);
    this.collision.addFlatDeck({ cx: 0, cz: 26.5, width: 3.2, depth: 6.0, y: 1.32 });

    // Solis Lighthouse atop the central coral cliff
    const lighthouse = await place('/assets/models/structures/lighthouse.glb', -6, -8, {
      rotY: 0.4,
      colliderCircle: 2.9,
    });
    // Glowing golden lighthouse beam (switches bright when Quest 11 Solis Prism finishes!)
    const beamTarget = new THREE.Vector3(36, 9, -42);
    const beamOrigin = lighthouse.position.clone().add(new THREE.Vector3(0, 11.2, 0));
    const beamLen = beamOrigin.distanceTo(beamTarget);
    const lhBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 1.15, beamLen, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#FFE566',
        transparent: true,
        opacity: this.quests.isCompleted('q03_11') ? 0.55 : 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    lhBeam.position.copy(beamOrigin).lerp(beamTarget, 0.5);
    lhBeam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), beamTarget.clone().sub(beamOrigin).normalize());
    this.root.add(lhBeam);
    this.lighthouseBeam = lhBeam;

    // Harbor cottage + Market Stall + Diving Bell on NE Shoal
    await place('/assets/models/structures/briarhaven_cottage.glb', -8, 14, { rotY: 0.5, colliderBox: [5.0, 5.5] });
    await place('/assets/models/structures/market_stall.glb', 8, 15, { rotY: -0.4, colliderBox: [3.1, 1.8] });

    // --- Drivable Wooden Sailing Skiff (Quest 1 repairs & unlocks boarding!) ---
    const skiffMesh = await assets.cloneStaticModel('/assets/models/structures/skiff_boat.glb');
    skiffMesh.position.copy(this.skiff.position);
    skiffMesh.rotation.y = this.skiff.yaw;
    this.root.add(skiffMesh);
    this.skiff.mesh = skiffMesh;

    this.interactables.push({
      id: 'q03_01_skiff',
      questId: 'q03_01',
      position: this.skiff.position,
      radius: 4.5,
      label: () =>
        !this.skiff.repaired
          ? 'Caulk & Repair Wooden Skiff'
          : this.skiff.occupied
          ? 'Disembark Wooden Skiff'
          : 'Board Wooden Skiff',
      sublabel: () =>
        !this.skiff.repaired
          ? 'Quest: Caulk the Driftwood Skiff'
          : 'WASD / Stick to Sail · Space to Hop Ashore',
      isActive: () => !this.skiff.occupied,
      onInteract: () => {
        if (!this.skiff.repaired) {
          this.skiff.repaired = true;
          this.sfx?.playRepairHammer(this.skiff.position);
          this.spawnPulseRing(this.skiff.position.clone(), '#F2666B');
          this.quests.complete('q03_01');
          this.refreshAllNpcMarkers();
          this.state.showToast('Skiff seaworthy! Interact again to board and sail Solis Cay!');
          return;
        }
        this.skiff.occupied = true;
        this.sfx?.playFootstep('wood');
        this.state.showToast('Aboard the Wooden Skiff! Use WASD / Stick to sail, Space to hop ashore.');
      },
    });

    // --- Interactive Squall Weather Bell & Tide Chime Posts ---
    const squallBell = await place('/assets/models/structures/dock_lantern.glb', -1.8, 24.5, { yOffset: 0.35, colliderCircle: 0.4 });
    this.interactables.push({
      id: 'solis_squall_bell',
      position: squallBell.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
      radius: 3.1,
      label: 'Ring Squall Weather Bell',
      sublabel: 'Toggle Tropical Squall Storm (Rain & Thunder)',
      onInteract: () => {
        this.sfx?.playCompassPulse(squallBell.position);
        this.toggleSquallStorm();
      },
    });

    const tidePost = await place('/assets/models/structures/waystone_beacon.glb', 16.5, 9.5, { scale: 0.65, colliderCircle: 0.6 });
    this.interactables.push({
      id: 'solis_tide_chime',
      position: tidePost.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
      radius: 3.2,
      label: 'Chime Tide Stone (Call Low Tide)',
      sublabel: 'Exposes the Eastern Sandbar & Sea-Cave',
      onInteract: () => this.advanceTideToLow(),
    });

    // =========================================================================
    // 2. ALL 12 SOLIS CAY QUEST INTERACTABLES
    // =========================================================================

    // --- QUEST 2: Chart the Outer Coves (4 Harbor Buoy Bells accessible by Skiff!) ---
    const coveBells = [
      ['q03_02_c1', -28, 28, 'South Lagoon Bell'],
      ['q03_02_c2', 32, 34, 'East Reef Bell'],
      ['q03_02_c3', -42, -36, 'Northwest Shoal Bell'],
      ['q03_02_c4', 12, -46, 'North Breaker Bell'],
    ];
    const rungCoves = new Set();
    for (const [id, cx, cz, name] of coveBells) {
      const m = await assets.cloneStaticModel('/assets/models/structures/waystone_beacon.glb');
      m.position.set(cx, 0.2, cz);
      m.scale.setScalar(0.8);
      this.root.add(m);
      this.interactables.push({
        id,
        questId: 'q03_02',
        position: m.position,
        radius: 6.2,
        label: `Ring ${name}`,
        sublabel: 'Quest: Chart the Outer Coves',
        isActive: () => !rungCoves.has(id) && !this.quests.isCompleted('q03_02'),
        onInteract: () => {
          rungCoves.add(id);
          this.sfx?.playCompassPulse(m.position);
          this.spawnPulseRing(m.position.clone(), '#4CD1C8');
          this.quests.advance('q03_02', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 3: Low-Tide Sandbar Cave (Tidal Cave Arch + 4 Pearl Shells!) ---
    const caveArch = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 1.3, 5, 8, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#E6996E', flatShading: true, roughness: 0.92 })
    );
    caveArch.position.set(34, this.getTerrainHeight(34, 10) + 0.1, 10);
    caveArch.rotation.y = Math.PI / 2;
    this.root.add(caveArch);

    const pearlCoords = [
      ['q03_03_p1', 23.0, 9.2],
      ['q03_03_p2', 28.5, 10.4],
      ['q03_03_p3', 34.5, 9.6],
      ['q03_03_p4', 37.5, 7.2],
    ];
    const pickedPearls = new Set();
    for (const [id, px, pz] of pearlCoords) {
      const pm = await assets.cloneStaticModel('/assets/models/items/item_pearl_shell.glb');
      const py = this.getTerrainHeight(px, pz) + 0.45;
      pm.position.set(px, py, pz);
      pm.scale.setScalar(1.35);
      this.root.add(pm);
      const entry = { mesh: pm, baseY: py, active: () => !pickedPearls.has(id) && !this.quests.isCompleted('q03_03') };
      this.floatingItems.push(entry);
      this.interactables.push({
        id,
        questId: 'q03_03',
        position: pm.position.clone(),
        radius: 3.1,
        label: 'Gather Tidal Pearl Shell',
        sublabel: 'Exposed cleanly during Low Tide',
        isActive: entry.active,
        onInteract: () => {
          pickedPearls.add(id);
          pm.visible = false;
          this.sfx?.playCollectible(pm.position);
          this.quests.advance('q03_03', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 4: Floating Driftwood Cargo Crates (move & bob dynamically with the Tide!) ---
    const crateCoords = [
      ['q03_04_cr1', 16, 26],
      ['q03_04_cr2', -18, 32],
      ['q03_04_cr3', 28, -14],
      ['q03_04_cr4', -12, -32],
      ['q03_04_cr5', 46, -12],
    ];
    for (let i = 0; i < crateCoords.length; i++) {
      const [id, bx, bz] = crateCoords[i];
      const cm = await assets.cloneStaticModel('/assets/models/structures/crate_wood.glb');
      cm.position.set(bx, 0, bz);
      this.root.add(cm);
      const entry = { id, mesh: cm, bx, bz, collected: this.quests.isCompleted('q03_04'), phase: i * 1.4 };
      this.driftingCrates.push(entry);
      this.interactables.push({
        id,
        questId: 'q03_04',
        position: cm.position,
        radius: 5.5,
        label: 'Salvage Floating Cargo Crate',
        sublabel: 'Quest: Floating Driftwood Salvage',
        isActive: () => !entry.collected && !this.quests.isCompleted('q03_04'),
        onInteract: () => {
          entry.collected = true;
          cm.visible = false;
          this.sfx?.playCollectible(cm.position);
          this.quests.advance('q03_04', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 5: Macaque Spyglass Chase AI (3 Palm Perches!) ---
    const macaquePerches = [
      new THREE.Vector3(6, this.getTerrainHeight(6, 4), 4),
      new THREE.Vector3(-4, this.getTerrainHeight(-4, 0), 0),
      new THREE.Vector3(10, this.getTerrainHeight(10, -4), -4),
    ];
    const macMesh = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_macaque.glb');
    macMesh.position.copy(macaquePerches[0]);
    this.root.add(macMesh);
    const heldSpy = await assets.cloneStaticModel('/assets/models/items/item_spyglass.glb');
    heldSpy.position.set(0, 0.85, 0.2);
    macMesh.add(heldSpy);

    this.macaque = {
      mesh: macMesh,
      spyglass: heldSpy,
      perches: macaquePerches,
      perchIdx: 0,
      chaseCount: this.quests.getProgress('q03_05'),
      done: this.quests.isCompleted('q03_05'),
      cooldown: 0,
    };
    if (this.macaque.done) heldSpy.visible = false;

    // --- QUEST 6: Mangrove Channel Navigation (5 Glowing Channel Buoys!) ---
    const mangroveBuoys = [
      ['q03_06_b1', -34, 18],
      ['q03_06_b2', -36, 8],
      ['q03_06_b3', -33, -2],
      ['q03_06_b4', -35, -14],
      ['q03_06_b5', -34, -26],
    ];
    const taggedBuoys = new Set();
    for (const [id, bx, bz] of mangroveBuoys) {
      const buoy = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.75, 0),
        new THREE.MeshStandardMaterial({ color: '#4CD1C8', emissive: '#4CD1C8', emissiveIntensity: 0.9, flatShading: true })
      );
      buoy.position.set(bx, 1.0, bz);
      this.root.add(buoy);
      this.interactables.push({
        id,
        questId: 'q03_06',
        position: buoy.position,
        radius: 5.5,
        label: 'Navigate Mangrove Buoy',
        sublabel: 'Quest: Mangrove Channel Run',
        isActive: () => !taggedBuoys.has(id) && !this.quests.isCompleted('q03_06'),
        onInteract: () => {
          taggedBuoys.add(id);
          buoy.material.color.set('#FFD15C');
          buoy.material.emissive.set('#FFD15C');
          this.sfx?.playCollectible(buoy.position);
          this.spawnPulseRing(buoy.position.clone(), '#4CD1C8');
          this.quests.advance('q03_06', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 7: Turtles & Reef Crabs (4 Driftwood Beach Snags on Palm Lagoon!) ---
    const snagCoords = [
      ['q03_07_s1', -18, 12],
      ['q03_07_s2', -21, 7],
      ['q03_07_s3', -15, 16],
      ['q03_07_s4', -12, 18],
    ];
    const clearedSnags = new Set();
    for (const [id, sx, sz] of snagCoords) {
      const m = await place('/assets/models/items/item_timber_planks.glb', sx, sz, { scale: 1.4, rotY: sx * 0.4 });
      this.interactables.push({
        id,
        questId: 'q03_07',
        position: m.position.clone().add(new THREE.Vector3(0, 0.5, 0)),
        radius: 2.9,
        label: 'Clear Nesting Beach Driftwood',
        sublabel: 'Quest: Turtles & Reef Crabs',
        isActive: () => !clearedSnags.has(id) && !this.quests.isCompleted('q03_07'),
        onInteract: () => {
          clearedSnags.add(id);
          m.visible = false;
          this.sfx?.playRepairHammer(m.position);
          this.quests.advance('q03_07', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 8: Squall Storm Beacons (4 Coastal Storm Lanterns) ---
    const stormLanterns = [
      ['q03_08_l1', 4, 22],
      ['q03_08_l2', -12, 4],
      ['q03_08_l3', 14, -4],
      ['q03_08_l4', 38, 16],
    ];
    const litStorm = new Set();
    for (const [id, lx, lz] of stormLanterns) {
      const lm = await place('/assets/models/structures/dock_lantern.glb', lx, lz, { colliderCircle: 0.4 });
      const glow = new THREE.PointLight('#FFCA6B', 0, 14, 1.7);
      glow.position.set(0, 2.3, -0.75);
      lm.add(glow);
      this.interactables.push({
        id,
        questId: 'q03_08',
        position: lm.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
        radius: 3.3,
        label: 'Ignite Storm Beacon Lantern',
        sublabel: 'Weather the Solis Squall Storm',
        isActive: () => !litStorm.has(id) && !this.quests.isCompleted('q03_08'),
        onInteract: () => {
          litStorm.add(id);
          glow.intensity = 3.8;
          this.stormActive = litStorm.size < 4;
          this.sfx?.playCollectible(lm.position);
          this.spawnPulseRing(lm.position.clone().add(new THREE.Vector3(0, 1.5, 0)), '#FFCA6B');
          this.quests.advance('q03_08', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 9: Sundial of Coral Bluff (Interactive Sundial Shadow Puzzle!) ---
    const sundialBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 1.9, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: '#E6996E', flatShading: true, roughness: 0.9 })
    );
    const sdy = this.getTerrainHeight(42, 11);
    sundialBase.position.set(42, sdy + 0.25, 11);
    this.root.add(sundialBase);
    const gnomon = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 1.5, 4),
      new THREE.MeshStandardMaterial({ color: '#FFD15C', emissive: '#FFCA6B', emissiveIntensity: 0.45, flatShading: true })
    );
    gnomon.position.set(42, sdy + 1.1, 11);
    gnomon.rotation.z = -0.35;
    this.root.add(gnomon);

    this.interactables.push({
      id: 'q03_09_sundial',
      questId: 'q03_09',
      position: new THREE.Vector3(42, sdy + 1.2, 11),
      radius: 3.6,
      label: 'Inspect Coral Bluff Sundial',
      sublabel: 'Open Sundial Shadow Puzzle',
      isActive: () => !this.quests.isCompleted('q03_09'),
      onInteract: () => {
        this.onOpenSundialPuzzle?.(() => {
          this.sfx?.playCompassPulse(gnomon.position);
          this.spawnPulseRing(gnomon.position.clone(), '#FFD15C');
          this.quests.complete('q03_09');
          this.refreshAllNpcMarkers();
        });
      },
    });

    // --- QUEST 10: Prepare the Diving Bell (NE Reef Islet + 3 Pressure Patches) ---
    await place('/assets/models/structures/diving_bell.glb', 31, -36, { rotY: 0.5, colliderCircle: 1.8 });
    const patchCoords = [
      ['q03_10_p1', 27, -38],
      ['q03_10_p2', 35, -34],
      ['q03_10_p3', 31, -33],
    ];
    const boltedPatches = new Set();
    for (const [id, px, pz] of patchCoords) {
      const pm = await assets.cloneStaticModel('/assets/models/items/item_pressure_patch.glb');
      const py = this.getTerrainHeight(px, pz) + 0.45;
      pm.position.set(px, py, pz);
      pm.scale.setScalar(1.5);
      this.root.add(pm);
      const entry = { mesh: pm, baseY: py, active: () => !boltedPatches.has(id) && !this.quests.isCompleted('q03_10') };
      this.floatingItems.push(entry);
      this.interactables.push({
        id,
        questId: 'q03_10',
        position: pm.position.clone(),
        radius: 3.0,
        label: 'Bolt Diving Bell Pressure Patch',
        sublabel: 'Quest: Prepare the Diving Bell',
        isActive: entry.active,
        onInteract: () => {
          boltedPatches.add(id);
          pm.visible = false;
          this.sfx?.playRepairHammer(pm.position);
          this.quests.advance('q03_10', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 11: Solis Lighthouse Prism (3 Cliff Prism Relays!) ---
    const prismCoords = [
      ['q03_11_pr1', -11, -6],
      ['q03_11_pr2', -2, -12],
      ['q03_11_pr3', -6, -3],
    ];
    const litPrisms = new Set();
    for (const [id, px, pz] of prismCoords) {
      const m = await place('/assets/models/structures/waystone_beacon.glb', px, pz, { scale: 0.65 });
      this.interactables.push({
        id,
        questId: 'q03_11',
        position: m.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        radius: 3.1,
        label: 'Align Lighthouse Prism Relay',
        sublabel: 'Focus sunlight toward Tidegate Arch',
        isActive: () => !litPrisms.has(id) && !this.quests.isCompleted('q03_11'),
        onInteract: () => {
          litPrisms.add(id);
          this.sfx?.playCompassPulse(m.position);
          this.spawnPulseRing(m.position.clone(), '#FFE566');
          if (litPrisms.size >= 3 && this.lighthouseBeam) {
            this.lighthouseBeam.material.opacity = 0.62;
          }
          this.quests.advance('q03_11', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 12: Third Seal: Tidegate Arch (Unlocks Map 4: The Abyssal Shelf!) ---
    const tidegate = await place('/assets/models/structures/gate_seal.glb', 36, -42, { scale: 1.18, rotY: 0.55 });
    this.tidegateArch = tidegate;
    this.spatialAudioEmitters.push({ type: 'waystone', position: tidegate.position.clone().add(new THREE.Vector3(0, 4.0, 0)) });

    this.interactables.push({
      id: 'q03_12_tidegate',
      questId: 'q03_12',
      position: tidegate.position.clone().add(new THREE.Vector3(0, 2.2, 0)),
      radius: 5.5,
      label: 'Awaken Tidegate Arch Seal',
      sublabel: 'Claim Island Shard & Unlock The Abyssal Shelf',
      isActive: () => true,
      onInteract: () => {
        if (this.quests.isCompleted('q03_12')) {
          this.state.setScreen('worldmap');
          return;
        }
        if (!this.quests.arePriorQuestsComplete('map_03_solis_cay')) {
          const prior = this.quests.getPriorCompletedCount('map_03_solis_cay');
          this.state.showToast(
            `Tidegate Arch is still sealed (${prior.done}/${prior.total} Solis Cay quests complete).`
          );
          return;
        }
        this.triggerTidegateSealCeremony();
      },
    });

    // =========================================================================
    // 3. TROPICAL PALMS, CORAL REEFS & COASTAL WILDLIFE
    // =========================================================================
    const palmSpots = [
      ['tree_palm_a.glb', 6, 4], ['tree_palm_b.glb', -4, 0], ['tree_palm_a.glb', 10, -4],
      ['tree_palm_b.glb', -18, 6], ['tree_palm_a.glb', -14, 15], ['tree_palm_b.glb', 14, 12],
      ['tree_palm_a.glb', 42, 6], ['tree_palm_b.glb', 44, 15], ['tree_palm_a.glb', -46, 4],
      ['tree_palm_b.glb', -44, -18], ['tree_palm_a.glb', -26, -22], ['tree_palm_b.glb', 40, -36],
      ['tree_palm_a.glb', 32, -46], ['tree_palm_b.glb', -14, -14],
    ];
    for (let i = 0; i < palmSpots.length; i++) {
      const [file, px, pz] = palmSpots[i];
      await place(`/assets/models/nature/${file}`, px, pz, {
        rotY: i * 1.2,
        scale: 1.05 + (i % 3) * 0.1,
        isFoliage: true,
        sway: 0.032,
        highOnly: i % 5 >= 3,
        colliderCircle: 0.45,
      });
    }

    const coralSpots = [
      [-30, 12], [-39, 4], [-30, -8], [-39, -18], [26, 6], [30, 14], [24, -34], [44, -34],
    ];
    for (let i = 0; i < coralSpots.length; i++) {
      const [cx, cz] = coralSpots[i];
      await place(`/assets/models/nature/${i % 2 === 0 ? 'coral_cluster_a.glb' : 'coral_cluster_b.glb'}`, cx, cz, {
        scale: 1.35,
        rotY: i * 0.9,
        castShadow: false,
      });
    }

    // Nesting Sea Turtles, Scuttling Reef Crabs & Soaring Gulls
    for (const [tx, tz] of [[-17, 13], [-20, 8]]) {
      const tm = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_sea_turtle.glb');
      tm.position.set(tx, this.getTerrainHeight(tx, tz), tz);
      this.root.add(tm);
      this.turtles.push({ mesh: tm, cx: tx, cz: tz, phase: tx });
    }
    for (const [cx, cz] of [[-13, 17], [18, 12], [38, 16]]) {
      const cm = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_reef_crab.glb');
      cm.position.set(cx, this.getTerrainHeight(cx, cz), cz);
      this.root.add(cm);
      this.crabs.push({ mesh: cm, cx, cz, phase: cx * 0.5 });
    }
    for (let i = 0; i < 3; i++) {
      const gm = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_gull.glb', { castShadow: false });
      gm.scale.setScalar(1.3);
      this.root.add(gm);
      this.gulls.push({ mesh: gm, radius: 22 + i * 7, alt: 16 + i * 2.5, speed: 0.35 + i * 0.05, phase: i * 2.1 });
    }

    // =========================================================================
    // 4. SIX SOLIS CAY NPCs WITH OVERHEAD '!' / '?' MARKERS
    // =========================================================================
    await this._spawnNpc({
      id: 'npc_bren',
      name: 'Bren',
      role: 'Island Shipwright',
      x: -2.2,
      z: 22.5,
      rotY: 0.3,
      tint: { id: 'bren', primaryHex: '#C9B294', secondaryHex: '#249BB3', trimHex: '#F2666B' },
      hatPath: '/assets/models/characters/hat_mariner_cap.glb',
      getDialogue: () =>
        !this.skiff.repaired
          ? 'Walk down Driftwood Pier and caulk my wooden skiff hull! Once patched, sail west through the Mangrove Channel buoys!'
          : 'Smooth sailing! Remember: press Space anytime while sailing to hop ashore cleanly.',
    });

    await this._spawnNpc({
      id: 'npc_maris',
      name: 'Captain Maris',
      role: 'Harbor Chart-Runner',
      x: 3.4,
      z: 19.2,
      rotY: -0.45,
      tint: { id: 'maris', primaryHex: '#104973', secondaryHex: '#F4ECDC', trimHex: '#FFD15C' },
      hatPath: '/assets/models/characters/hat_mariner_cap.glb',
      chestAccPath: '/assets/models/characters/npc_acc_captain_cape.glb',
      getDialogue: () =>
        'Ahoy, Wayfarer! Chart our four outer cove bells by skiff, scoop up the five tide-drifting crates, and chase down that cheeky macaque who stole my brass spyglass!',
    });

    await this._spawnNpc({
      id: 'npc_talia',
      name: 'Talia',
      role: 'Reef Botanist',
      x: -14,
      z: 12,
      rotY: 0.75,
      tint: { id: 'talia', primaryHex: '#4D9668', secondaryHex: '#F7D7A0', trimHex: '#F2666B' },
      hatPath: '/assets/models/characters/hat_naturalist_hood.glb',
      getDialogue: () =>
        this.quests.isCompleted('q03_07')
          ? 'Palm Lagoon beach is clear—the sea turtles and reef crabs are thriving!'
          : 'Tangled driftwood washed onto Palm Lagoon beach! Clear the four snags so our nesting sea turtles reach the water.',
    });

    await this._spawnNpc({
      id: 'npc_cora',
      name: 'Cora',
      role: 'Tide-Reader',
      x: 15.5,
      z: 11.5,
      rotY: -1.1,
      tint: { id: 'cora', primaryHex: '#4CD1C8', secondaryHex: '#153363', trimHex: '#FFF0D6' },
      hatPath: '/assets/models/characters/hair_bob_braid.glb',
      getDialogue: () =>
        'Watch the HUD Tide Clock! When Low Tide arrives (or chime my Tide Stone), cross the dry eastern sandbar to gather four cave pearl shells and solve Coral Bluff’s Sundial Shadow Puzzle!',
    });

    await this._spawnNpc({
      id: 'npc_sol',
      name: 'Keeper Sol',
      role: 'Lighthouse Tender',
      x: -3,
      z: -4,
      rotY: 0.25,
      tint: { id: 'sol', primaryHex: '#F4ECDC', secondaryHex: '#F2666B', trimHex: '#FFD15C' },
      hatPath: '/assets/models/characters/hair_traveler_bun.glb',
      getDialogue: () => {
        if (this.quests.isCompleted('q03_12')) {
          return 'Tidegate Arch is open! Check the World Map to dive down into The Abyssal Shelf.';
        }
        if (this.quests.arePriorQuestsComplete('map_03_solis_cay')) {
          return 'Solis Lighthouse shines bright upon the reef! Sail northeast to awaken Tidegate Arch!';
        }
        return 'Light our four coastal beacons to guide sailors through tropical squalls, and align the three Lighthouse Prism relays toward Tidegate Arch!';
      },
    });

    await this._spawnNpc({
      id: 'npc_finn',
      name: 'Diver Finn',
      role: 'Bell Tender',
      x: 29,
      z: -39,
      rotY: 0.8,
      tint: { id: 'finn', primaryHex: '#9E7A56', secondaryHex: '#104973', trimHex: '#66FFF0' },
      hatPath: '/assets/models/characters/npc_acc_diver_helmet.glb',
      getDialogue: () =>
        this.quests.isCompleted('q03_10')
          ? 'Twin O2 tanks pressurized and bronze diving bell watertight—ready for The Abyssal Shelf!'
          : 'Bolt three riveted pressure patches around my bronze Diving Bell before we descend into the ocean trench!',
    });

    this.refreshAllNpcMarkers();
    this.applyQuality(this._qualityConfig);
  }

  async _spawnNpc({ id, name, role, x, z, rotY, tint, hatPath, chestAccPath, getDialogue }) {
    const { scene: npcRoot, animations } = await assets.cloneRiggedModel('/assets/models/characters/avatar_base.glb');
    const tintedMat = await assets.getTintedAvatarMaterial(tint);
    npcRoot.traverse((n) => {
      if (n.isMesh) n.material = tintedMat;
    });
    const y = this.getTerrainHeight(x, z);
    npcRoot.position.set(x, y - 0.025, z);
    npcRoot.rotation.y = rotY;
    npcRoot.add(createContactShadow(0.46, 0.048));
    this.root.add(npcRoot);
    this.collision.addCircle(x, z, 0.55);

    if (hatPath) {
      const sock = npcRoot.getObjectByName('socket_head');
      if (sock) sock.add(await assets.cloneStaticModel(hatPath));
    }
    if (chestAccPath) {
      const chest = npcRoot.getObjectByName('Chest') || npcRoot;
      chest.add(await assets.cloneStaticModel(chestAccPath));
    }

    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this._markerTexExclaim, transparent: true, depthTest: false })
    );
    sprite.scale.set(0.75, 0.75, 1);
    sprite.position.set(0, 2.45, 0);
    npcRoot.add(sprite);

    const mixer = new THREE.AnimationMixer(npcRoot);
    const idleClip = animations.find((a) => a.name.toLowerCase().includes('idle')) || animations[0];
    if (idleClip) mixer.clipAction(idleClip).play();

    this.npcEntries.push({ id, name, role, root: npcRoot, mixer, markerSprite: sprite });
    this.interactables.push({
      id: `npc_${id}`,
      position: new THREE.Vector3(x, y + 1.4, z),
      radius: 3.4,
      label: `Talk to ${name}`,
      sublabel: role,
      onInteract: () => {
        this.sfx?.playNpcTalk(id, npcRoot.position);
        this.state.setDialogue({ speaker: name, role, text: getDialogue() });
      },
    });
  }

  refreshAllNpcMarkers() {
    for (const npc of this.npcEntries) {
      const marker = this.quests.getNpcMarker(npc.id, 'map_03_solis_cay');
      npc.markerSprite.visible = Boolean(marker);
      if (marker) {
        npc.markerSprite.material.map = marker === '!' ? this._markerTexExclaim : this._markerTexQuestion;
        npc.markerSprite.material.needsUpdate = true;
      }
    }
  }

  async triggerTidegateSealCeremony() {
    if (this.sealAnimation || this.quests.isCompleted('q03_12')) return;
    const gatePos = this.tidegateArch.position.clone();
    this.sfx?.playWaygateSealUnlock();

    const shard = await assets.cloneStaticModel('/assets/models/items/item_compass_shard.glb', { castShadow: false });
    shard.position.copy(gatePos).add(new THREE.Vector3(0, 3.2, 0));
    shard.scale.setScalar(2.4);
    this.root.add(shard);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.35, 36, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: '#4CD1C8', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.copy(gatePos).add(new THREE.Vector3(0, 18, 0));
    this.root.add(beam);

    this.spawnPulseRing(gatePos.clone().add(new THREE.Vector3(0, 0.5, 0)), '#4CD1C8');
    this.sealAnimation = { age: 0, duration: 3.2, shard, beam, gatePos };

    this.quests.complete('q03_12');
    this.refreshAllNpcMarkers();
    this.onSealCeremony?.({
      sealName: 'Tidegate Arch Seal',
      shardName: 'Island Shard',
      unlockedMapName: 'The Abyssal Shelf (Map 4)',
    });
  }

  spawnPulseRing(origin, colorHex = '#4CD1C8') {
    const geo = new THREE.RingGeometry(0.4, 0.72, 16);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.copy(origin);
    ring.position.y += 0.2;
    this.root.add(ring);
    this.pulseRings.push({ mesh: ring, age: 0, maxAge: 1.35 });
  }

  getTrackedObjectivePosition() {
    const active = this.state.getActiveQuest();
    if (!active) return null;
    if (active.id === 'q03_05' && this.macaque && !this.macaque.done) {
      return this.macaque.mesh.position;
    }
    const target = this.interactables.find((i) => i.questId === active.id && (!i.isActive || i.isActive()));
    if (target) return target.position;
    if (active.id === 'q03_12' && this.tidegateArch) return this.tidegateArch.position;
    return null;
  }

  applyQuality(cfg) {
    this._qualityConfig = cfg;
    for (const f of this.foliageEntries) {
      f.obj.visible = cfg.foliageRatio >= 0.95 ? true : !f.highOnly;
      if (!cfg.foliageWindSway) {
        f.obj.rotation.z = f.baseRotZ;
        f.obj.rotation.x = f.baseRotX;
      }
    }
    if (this.waterMaterial) {
      this.waterMaterial.roughness = cfg.waterHighDetail ? 0.14 : 0.72;
      this.waterMaterial.metalness = cfg.waterHighDetail ? 0.22 : 0.0;
      this.waterMaterial.needsUpdate = true;
    }
    if (this.particleMesh) {
      this.particleMesh.count = Math.max(36, Math.floor(this.maxParticles * cfg.particleRatio));
    }
  }

  findNearestInteractable(playerPos) {
    let best = null;
    let bestDist = Infinity;
    for (const item of this.interactables) {
      if (item.isActive && !item.isActive()) continue;
      const d = playerPos.distanceTo(item.position);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    if (!best) return null;
    return {
      ...best,
      label: typeof best.label === 'function' ? best.label() : best.label,
      sublabel: typeof best.sublabel === 'function' ? best.sublabel() : best.sublabel,
    };
  }

  update(dt, elapsed, playerPos) {
    // 1. Dynamic Tide Clock (~42s smooth sinusoidal tide height -0.65m .. +0.55m)
    const phase = (elapsed * 0.15 + this.tidePhaseOffset) % (Math.PI * 2);
    this.tideNormalized = Math.sin(phase);
    const tideSlope = Math.cos(phase);
    this.waterLevel = this.baseWaterLevel - 0.05 + this.tideNormalized * 0.6;

    if (this.tideNormalized < -0.45) this.tideLabel = 'LOW TIDE ↓';
    else if (this.tideNormalized > 0.45) this.tideLabel = 'HIGH TIDE ↑';
    else this.tideLabel = tideSlope >= 0 ? 'RISING TIDE ↗' : 'EBBING TIDE ↘';

    this.state.runtime.tideLabel = this.tideLabel;
    this.state.runtime.isSailing = this.skiff.occupied;

    // 2. Squall Storm quest blend factor (composed seamlessly with AtmosphereSystem!)
    const targetStorm = this.stormActive ? 1.0 : 0.0;
    if (Math.abs(this.stormBlend - targetStorm) > 0.002) {
      this.stormBlend = THREE.MathUtils.lerp(this.stormBlend, targetStorm, Math.min(1, dt * 1.1));
    }

    // 3. Animated Ocean Waves + Tide height + Drifting Cargo Crates + Unoccupied Skiff Bob
    if (this.waterMesh) {
      this.waterMesh.position.y = this.waterLevel;
      const pos = this.waterMesh.geometry.attributes.position;
      const amp = (this._qualityConfig.waterHighDetail ? 0.18 : 0.09) * (1 + this.stormBlend * 1.35);
      const spd = 1.6 + this.stormBlend * 1.4;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        pos.setY(i, Math.sin(x * 0.18 + elapsed * spd) * amp + Math.cos(z * 0.22 - elapsed * spd * 0.8) * amp * 0.7);
      }
      pos.needsUpdate = true;
      if (this._qualityConfig.waterHighDetail) this.waterMesh.geometry.computeVertexNormals();
    }

    if (this.skiff.mesh && !this.skiff.occupied) {
      this.skiff.position.y = this.waterLevel - 0.05 + Math.sin(elapsed * 2.2) * 0.08;
      this.skiff.mesh.position.copy(this.skiff.position);
      this.skiff.mesh.rotation.z = Math.sin(elapsed * 1.8) * 0.06;
    }

    for (const cr of this.driftingCrates) {
      if (cr.collected) continue;
      // Crates gently drift laterally with tide surge & bob at waterLevel!
      cr.mesh.position.set(
        cr.bx + this.tideNormalized * 2.4 + Math.sin(elapsed * 0.8 + cr.phase) * 0.6,
        this.waterLevel - 0.15 + Math.sin(elapsed * 2.4 + cr.phase) * 0.12,
        cr.bz + Math.cos(elapsed * 0.7 + cr.phase) * 0.6
      );
      cr.mesh.rotation.y += dt * 0.35;
    }

    // 4. Weather particles (gentle golden spray on sunny day -> diagonal driving rain in squall!)
    if (this.particleMesh) {
      this.weatherMat.color.set(this.stormBlend > 0.35 ? '#C4E4F2' : '#FFF0D6');
      const dummy = this._dummy;
      const isRain = this.stormBlend > 0.2;
      for (let i = 0; i < this.particleMesh.count; i++) {
        const p = this._particleData[i];
        if (isRain) {
          const y = 18 - ((elapsed * p.spd + p.yOff) % 18);
          dummy.position.set(p.x + (18 - y) * 0.28, y, p.z);
          dummy.rotation.set(0, 0, 0.26);
          dummy.scale.set(0.7, 1.5 * this.stormBlend + 0.4, 0.7);
        } else {
          dummy.position.set(p.x, 1.6 + Math.sin(elapsed * 0.7 + p.phase) * 1.1 + (p.yOff % 4), p.z);
          dummy.rotation.set(elapsed, elapsed * 0.6, 0);
          dummy.scale.set(1.2, 0.2, 1.2);
        }
        dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, dummy.matrix);
      }
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Macaque Spyglass Chase AI (Quest 5)
    if (this.macaque && !this.macaque.done && playerPos) {
      const mac = this.macaque;
      mac.cooldown = Math.max(0, mac.cooldown - dt);
      const targetPerch = mac.perches[mac.perchIdx];
      mac.mesh.position.lerp(targetPerch, Math.min(1, dt * 6.5));
      mac.mesh.position.y = targetPerch.y + Math.abs(Math.sin(elapsed * 5.2)) * 0.28;

      if (mac.cooldown <= 0 && mac.mesh.position.distanceTo(playerPos) < 4.5) {
        mac.cooldown = 1.4;
        mac.chaseCount += 1;
        this.sfx?.playWildlifeCall('macaque', mac.mesh.position);
        this.spawnPulseRing(mac.mesh.position.clone(), '#F2666B');
        this.quests.advance('q03_05', 1);
        if (mac.chaseCount >= 3 || this.quests.isCompleted('q03_05')) {
          mac.done = true;
          mac.spyglass.visible = false;
          this.sfx?.playCollectible(mac.mesh.position);
          this.state.showToast("The macaque dropped Captain Maris's Brass Spyglass!");
        } else {
          mac.perchIdx = (mac.perchIdx + 1) % mac.perches.length;
          this.state.showToast(`Cheeky macaque bounded to another palm! (${mac.chaseCount}/3)`);
        }
        this.refreshAllNpcMarkers();
      }
    }

    // 6. Turtles, Crabs, Gulls, NPCs & Foliage Wind Sway
    for (const npc of this.npcEntries) {
      npc.mixer.update(dt);
      if (npc.markerSprite.visible) {
        npc.markerSprite.position.y = 2.45 + Math.sin(elapsed * 3.1 + npc.root.position.x) * 0.14;
      }
    }
    for (const t of this.turtles) {
      const a = elapsed * 0.35 + t.phase;
      const nx = t.cx + Math.cos(a) * 1.8;
      const nz = t.cz + Math.sin(a) * 1.4;
      t.mesh.position.set(nx, this.getTerrainHeight(nx, nz), nz);
      t.mesh.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    }
    for (const c of this.crabs) {
      const nx = c.cx + Math.sin(elapsed * 1.4 + c.phase) * 1.8;
      c.mesh.position.set(nx, this.getTerrainHeight(nx, c.cz), c.cz);
    }
    for (const g of this.gulls) {
      const a = elapsed * g.speed + g.phase;
      g.mesh.position.set(Math.cos(a) * g.radius, g.alt + Math.sin(elapsed + g.phase), Math.sin(a) * g.radius);
      g.mesh.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
      g.mesh.rotation.z = 0.22;
    }

    if (this._qualityConfig.foliageWindSway) {
      const gust = 1 + this.stormBlend * 2.2;
      for (const f of this.foliageEntries) {
        if (!f.obj.visible) continue;
        f.obj.rotation.z = f.baseRotZ + Math.sin(elapsed * 2.2 * gust + f.phase) * f.sway * gust;
      }
    }

    for (const fi of this.floatingItems) {
      fi.mesh.visible = fi.active();
      if (!fi.mesh.visible) continue;
      fi.mesh.rotation.y += dt * 1.45;
      fi.mesh.position.y = fi.baseY + Math.sin(elapsed * 2.8) * 0.14;
    }

    if (this.sealAnimation) {
      const sa = this.sealAnimation;
      sa.age += dt;
      const t = Math.min(1, sa.age / sa.duration);
      sa.shard.rotation.y += dt * 5.2;
      sa.shard.position.y = sa.gatePos.y + 3.2 + Math.sin(t * Math.PI) * 3.8;
      sa.beam.material.opacity = (1 - t) * 0.65;
      if (t >= 1) {
        this.root.remove(sa.shard);
        this.root.remove(sa.beam);
        sa.beam.geometry.dispose();
        sa.beam.material.dispose();
        this.sealAnimation = null;
      }
    }

    for (let i = this.pulseRings.length - 1; i >= 0; i--) {
      const pr = this.pulseRings[i];
      pr.age += dt;
      const t = pr.age / pr.maxAge;
      if (t >= 1) {
        this.root.remove(pr.mesh);
        pr.mesh.geometry.dispose();
        pr.mesh.material.dispose();
        this.pulseRings.splice(i, 1);
      } else {
        pr.mesh.scale.setScalar(1 + t * 24);
        pr.mesh.material.opacity = (1 - t) * 0.9;
      }
    }
  }

  dispose() {
    this.ambience?.setStormIntensity(0);
    this.scene.remove(this.root);
    this.root.traverse((obj) => {
      if (obj.isMesh && obj.geometry) obj.geometry.dispose();
    });
    this._markerTexExclaim.dispose();
    this._markerTexQuestion.dispose();
  }
}
