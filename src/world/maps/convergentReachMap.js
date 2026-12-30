import * as THREE from 'three';
import { assets } from '../../core/assets.js';
import { WorldCollision } from '../collision.js';
import { TerrainGrounder, createContactShadow } from '../terrainUtils.js';
import driftLoreData from '../../data/driftLore.json' with { type: 'json' };

function createQuestMarkerTexture(symbol) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.translate(48, 48);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = symbol === '!' ? '#FFD15C' : '#66FFF0';
  ctx.strokeStyle = '#07215A';
  ctx.lineWidth = 7;
  ctx.fillRect(-26, -26, 52, 52);
  ctx.strokeRect(-26, -26, 52, 52);
  ctx.restore();
  ctx.fillStyle = '#07215A';
  ctx.font = '900 44px Trebuchet MS, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 48, 51);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const REACH_WAYSTONES = [
  { id: 'ws_outpost', name: 'Crosswind Outpost', zone: 'Central Hub', x: 10, z: 10, alwaysActive: true },
  { id: 'ws_village', name: 'Market Village Terrace', zone: 'South Sub-Biome', x: -10, z: 56, alwaysActive: false },
  { id: 'ws_crag', name: 'Mountain Crag Overlook', zone: 'East Sub-Biome', x: 54, z: -6, alwaysActive: false },
  { id: 'ws_lagoon', name: 'Coastal Lagoon Pier', zone: 'West Sub-Biome', x: -34, z: 16, alwaysActive: false },
  { id: 'ws_trench', name: 'Sunken Trench Pier', zone: 'North Sub-Biome', x: 8, z: -52, alwaysActive: false },
];

/**
 * Complete Playable Map 5 — The Convergent Reach (Limited Open World, Master, 14 Quests).
 *
 * Layout & Signature Features:
 *   - Central Hub: Crosswind Outpost & Grand Sanctum Pedestal with live 3D Sundered Compass
 *   - 4 Seamless Mini Sub-Biomes: Market Village (S), Mountain Crag (E), Coastal Lagoon (W), Sunken Trench Shelf (N via Diving Bell)
 *   - Organic Limited Open-World Boundary: Sheer low-poly basalt sea cliffs + swirling Drift Mist wall
 *     that softly redirects players & skiffs back inward with wind/whisper audio cues
 *   - 5 Waystone Fast Travel Beacons between sub-biomes once activated
 *   - Rideable Sky-Bridge Zipline, Drivable Skiff, Stamina Climbing Ledges, Diving Bell 3D Swimming
 *   - All 14 quests (q05_01..q05_14) + 3D Grand Sanctum Shard-Assembly Finale, Brightened Mist Lift,
 *     Credits & Endless Free-Roam Epilogue.
 */
export class ConvergentReachMap {
  constructor(
    gameScene,
    state,
    questEngine,
    { sfx, ambience, onOpenWaystones, onShowFinaleCredits } = {}
  ) {
    this.mapId = 'map_05_convergent_reach';
    this.gameScene = gameScene;
    this.scene = gameScene.scene;
    this.state = state;
    this.quests = questEngine;
    this.sfx = sfx || null;
    this.ambience = ambience || null;
    this.onOpenWaystones = onOpenWaystones || null;
    this.onShowFinaleCredits = onShowFinaleCredits || null;

    this.root = new THREE.Group();
    this.root.name = 'Map05_ConvergentReach';
    this.scene.add(this.root);

    this.surfaceGroup = new THREE.Group();
    this.surfaceGroup.name = 'Reach_SurfaceBasin';
    this.root.add(this.surfaceGroup);

    this.trenchGroup = new THREE.Group();
    this.trenchGroup.name = 'Reach_SunkenTrenchShelf';
    this.trenchGroup.visible = false;
    this.root.add(this.trenchGroup);

    this.waterLevel = 0.0;
    this.ceilingY = -2.2;
    this.worldHalfSize = 112;
    this.driftSoftRadius = 94;
    this.driftHardRadius = 103;
    this.spawnPoint = new THREE.Vector3(0, 6.6, 42);

    this.inTrenchDive = false;
    this.epilogueBrightened = Boolean(this.state.data.epilogueUnlocked);

    this.collision = new WorldCollision((x, z) => this.getTerrainHeight(x, z));

    // World entity registries
    this.foliageEntries = [];
    this.npcEntries = [];
    this.interactables = [];
    this.floatingItems = [];
    this.pulseRings = [];
    this.spatialAudioEmitters = [];

    // Signature Map 5 interactive systems
    this.climbZones = [];
    this.waystones = new Map(); // id -> { mesh, glow, pos }
    this.merchant = null; // Wandering Merchant Pip + Pack Mule
    this.ziplineAnchors = [];
    this.ziplineCable = null;
    this.ziplineRide = { active: false, t: 0, from: new THREE.Vector3(), to: new THREE.Vector3() };
    this.herd = { active: false, pos: new THREE.Vector3(-14, 6.5, 62), stage: 0, members: [], gates: [] };
    this.skiff = null;
    this.scavengerSkiffs = [];
    this.manta = null;
    this.trenchAirPockets = [];
    this.harmonicBeams = {};
    this.surgeRifts = [];
    this.surgeActive = false;
    this.cardinalShards = [];
    this.compassCore = null;
    this.driftMistPanels = [];
    this.driftMistParticles = null;
    this.trenchBubbles = null;
    this.waterMesh = null;

    // Live 3D Grand Compass Finale sequence state
    this.finale = {
      active: false,
      elapsed: 0,
      duration: 6.2,
      isReplay: false,
      cameraPos: new THREE.Vector3(),
      cameraTarget: new THREE.Vector3(0, 17.5, -14),
    };

    this._driftWhisperCooldown = 0;
    this._wildlifeCallTimer = 7.5;
    this._markerTexExclaim = createQuestMarkerTexture('!');
    this._markerTexQuestion = createQuestMarkerTexture('?');
    this._qualityConfig = {
      foliageRatio: 1.0,
      foliageWindSway: true,
      waterHighDetail: true,
      particleRatio: 1.0,
    };

    this._buildBasinTerrain();
    this._buildLagoonWater();
    this._buildDriftMistPerimeter();
    this._buildSunkenTrenchShelf();

    // Support live quest replay resets from Free-Roam Epilogue Journal
    this._unsubReplay = this.state.on('questReplay', (q) => {
      if (q?.mapId === this.mapId) this._handleQuestReplay(q.id);
    });
  }

  get isUnderwaterMap() {
    return this.inTrenchDive;
  }

  /**
   * Dual-layer terrain heightfield:
   *  - Surface Mode: Central Outpost (10m) & Sanctum (13.5m), South Market Village (6.5m),
   *    East Mountain Crag (12..21m), West Coastal Lagoon (-2.4m basin + sandy islets 1.6m),
   *    North Trench Pier (2.2m) & outer sea cliff rim.
   *  - Sunken Trench Dive Mode: Submerged shelf canyon (-18.5m to -24.5m).
   */
  getTerrainHeight(x, z) {
    if (!this.inTrenchDive && this.grounder) {
      return this.grounder.sampleHeight(x, z);
    }
    return this._analyticalTerrainHeight(x, z);
  }

  sampleGroundNormalY(x, z) {
    if (this.inTrenchDive || !this.grounder) return 1;
    return this.grounder.sampleSurface(x, z, this._surfScratch || (this._surfScratch = { y: 0, normalY: 1, hit: false })).normalY;
  }

  _analyticalTerrainHeight(x, z) {
    if (this.inTrenchDive) {
      const northT = THREE.MathUtils.clamp((-46 - z) / 46, 0, 1);
      let th = -18.5 - northT * 5.8 + Math.sin(x * 0.14) * 0.9 + Math.cos(z * 0.12) * 0.8;
      // Flatten Diving Bell landing pad at (0, -54) and Shrine floor at (0, -86)
      const dBell = Math.hypot(x, z + 54);
      if (dBell < 10) th = THREE.MathUtils.lerp(-18.5, th, THREE.MathUtils.smoothstep(dBell, 4, 10));
      const dShrine = Math.hypot(x, z + 86);
      if (dShrine < 10) th = THREE.MathUtils.lerp(-23.8, th, THREE.MathUtils.smoothstep(dShrine, 4, 10));
      return th;
    }

    const r = Math.hypot(x, z);
    let h = 4.2 + Math.sin(x * 0.045) * 1.1 + Math.cos(z * 0.045) * 1.1;

    const blend = (cx, cz, targetH, innerR, outerR) => {
      const d = Math.hypot(x - cx, z - cz);
      if (d < outerR) {
        const t = THREE.MathUtils.smoothstep(d, innerR, outerR);
        h = THREE.MathUtils.lerp(targetH, h, t);
      }
    };

    // 1. West Coastal Lagoon depression (water at y = 0.0m)
    const lagoonDist = Math.hypot((x + 62) * 0.85, (z - 4) * 0.78);
    if (lagoonDist < 46) {
      const t = THREE.MathUtils.smoothstep(lagoonDist, 24, 46);
      h = THREE.MathUtils.lerp(-2.5, h, t);
    }

    // 2. North Trench Sinkhole water basin
    const trenchWaterDist = Math.hypot(x, z + 74);
    if (trenchWaterDist < 28) {
      const t = THREE.MathUtils.smoothstep(trenchWaterDist, 14, 28);
      h = THREE.MathUtils.lerp(-3.4, h, t);
    }

    // 3. Central Crosswind Outpost & Grand Sanctum
    blend(0, 6, 10.0, 18, 34);
    blend(0, -14, 13.5, 11, 22);

    // 4. South Market Village Terrace + smooth road from Outpost
    blend(0, 56, 6.5, 20, 34);
    if (Math.abs(x) < 9 && z > 14 && z < 44) {
      const roadT = THREE.MathUtils.clamp((z - 14) / 30, 0, 1);
      const roadH = THREE.MathUtils.lerp(10.0, 6.5, roadT);
      const sideT = THREE.MathUtils.smoothstep(Math.abs(x), 4, 9);
      h = THREE.MathUtils.lerp(roadH, h, sideT);
    }

    // 5. East Mountain Crag (lower camp + upper summit + gentle zig-zag footpath)
    blend(36, 14, 12.2, 8, 18);
    blend(50, 22, 16.5, 7, 15);
    blend(60, 2, 21.0, 14, 28);
    blend(58, -16, 18.5, 8, 16);

    // 6. West Coastal Lagoon sandy shore & 3 coral islets + Lighthouse Bluff
    blend(-32, 10, 1.5, 7, 15);
    blend(-44, 14, 1.6, 5.5, 11);
    blend(-62, -8, 1.6, 7, 13);
    blend(-54, 34, 1.6, 6, 12);
    blend(-74, -16, 4.5, 7, 15);

    // 7. North Sunken Trench Stone Causeway & Diving Bell Pier
    blend(0, -54, 2.2, 9, 17);
    if (Math.abs(x) < 7 && z < -22 && z > -50) {
      const nt = THREE.MathUtils.clamp((-22 - z) / 28, 0, 1);
      const rampH = THREE.MathUtils.lerp(13.0, 2.2, nt);
      const sideT = THREE.MathUtils.smoothstep(Math.abs(x), 3.2, 7);
      h = THREE.MathUtils.lerp(rampH, h, sideT);
    }

    // 8. Outer sheer low-poly basalt sea cliffs ringing the limited open world (r > 102)
    if (r > 100) {
      const rim = THREE.MathUtils.smoothstep(r, 100, 124);
      h += rim * 28.0;
    }

    return h;
  }

  getWalkableHeight(x, z) {
    let h = this.getTerrainHeight(x, z);
    if (!this.inTrenchDive) {
      // Wooden Lagoon Bamboo Pier deck at (-36..-41, z=6..10)
      if (x >= -41.5 && x <= -33.0 && z >= 6.2 && z <= 9.8) {
        h = Math.max(h, 1.55);
      }
      // North Trench Diving Bell Pier timber extension
      if (x >= -4.5 && x <= 4.5 && z >= -59.5 && z <= -51.0) {
        h = Math.max(h, 2.25);
      }
    }
    return h;
  }

  getSurfaceType(x, z, y, isSwimming) {
    if (this.inTrenchDive) return 'underwater';
    if (isSwimming || y < this.waterLevel + 0.15) return 'water_shallow';
    if (x >= -41.5 && x <= -33.0 && z >= 6.2 && z <= 9.8) return 'wood';
    if (x >= -4.5 && x <= 4.5 && z >= -59.5 && z <= -51.0) return 'wood';
    if (x > 42 && y > 17.5) return 'snow';
    if (x > 30) return 'stone';
    if (x < -25 && y < 3.0) return 'sand';
    if (Math.hypot(x, z + 14) < 16 || Math.hypot(x, z - 6) < 20) return 'stone';
    return 'grass';
  }

  /**
   * Organic Limited Open-World boundary enforcement:
   * Gently redirects players back inward with wind/whisper audio cues instead of harsh walls!
   */
  resolveHorizontalMovement(prevX, prevZ, nextX, nextZ, radius = 0.44) {
    if (this.inTrenchDive) {
      const clampedX = THREE.MathUtils.clamp(nextX, -32, 32);
      const clampedZ = THREE.MathUtils.clamp(nextZ, -90, -47);
      return { x: clampedX, z: clampedZ };
    }

    const res = this.collision.resolveMovement(prevX, prevZ, nextX, nextZ, radius, this.worldHalfSize);
    const dist = Math.hypot(res.x, res.z);
    if (dist > this.driftSoftRadius) {
      const excess = dist - this.driftSoftRadius;
      const pull = Math.min(excess * 0.45, 2.6);
      const nx = res.x / dist;
      const nz = res.z / dist;
      const targetDist = Math.min(this.driftHardRadius, dist - pull * 0.28);
      res.x = nx * targetDist;
      res.z = nz * targetDist;
      this._triggerDriftBoundaryCue(new THREE.Vector3(res.x, this.getWalkableHeight(res.x, res.z) + 1.5, res.z));
    }
    return res;
  }

  _triggerDriftBoundaryCue(pos) {
    if (this._driftWhisperCooldown > 0) return;
    this._driftWhisperCooldown = 5.5;
    this.sfx?.playDriftWhisper(pos);
    this.spawnPulseRing(pos, this.epilogueBrightened ? '#AEE8E2' : '#9E7BFF');
    this.state.showToast(
      this.epilogueBrightened
        ? 'Gentle sea-mist winds guide you softly back into the Convergent Reach.'
        : 'Swirling Drift Mists whisper softly, turning your steps back inside the basin.'
    );
  }

  getActiveClimbZone(x, z, y) {
    if (this.inTrenchDive) return null;
    for (const cz of this.climbZones) {
      const dist = Math.hypot(x - cz.x, z - cz.z);
      if (dist <= cz.radius && y >= cz.baseY - 1.2 && y <= cz.topY + 0.35) {
        return cz;
      }
    }
    return null;
  }

  getSpatialAudioEmitters() {
    return this.spatialAudioEmitters;
  }

  // ---------------------------------------------------------------------------
  // 1. Flat-Shaded Multi-Biome Terrain, Lagoon Water, Drift Mist Rim & Trench
  // ---------------------------------------------------------------------------

  _buildBasinTerrain() {
    const size = 256;
    const segs = 68;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, this.getTerrainHeight(x, z));
    }

    const nonIndexed = geo.toNonIndexed();
    nonIndexed.computeVertexNormals();
    const p = nonIndexed.attributes.position;
    const colors = new Float32Array(p.count * 3);

    const cSage = new THREE.Color('#8BA472');
    const cMeadow = new THREE.Color('#A5B47A');
    const cStone = new THREE.Color('#BFA98E');
    const cSanctum = new THREE.Color('#DCD2BE');
    const cSlate = new THREE.Color('#6C7A8A');
    const cSnow = new THREE.Color('#E8EFF5');
    const cSand = new THREE.Color('#E8CC99');
    const cSeaBed = new THREE.Color('#196D7E');
    const cBasalt = new THREE.Color('#353A52');
    const tmp = new THREE.Color();

    for (let i = 0; i < p.count; i += 3) {
      const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
      const cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      const cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      const r = Math.hypot(cx, cz);

      if (r > 102) {
        tmp.copy(cBasalt);
      } else if (cy < -0.1) {
        tmp.copy(cSeaBed);
      } else if (cx < -24 && cy < 3.2) {
        tmp.copy(cSand);
      } else if (cx > 36 && cy > 18.2) {
        tmp.copy(cSnow);
      } else if (cx > 28) {
        tmp.copy(cSlate);
      } else if (Math.hypot(cx, cz + 14) < 16) {
        tmp.copy(cSanctum);
      } else if (Math.hypot(cx, cz - 6) < 21 || (Math.abs(cx) < 5 && cz > 14 && cz < 48)) {
        tmp.copy(cStone);
      } else if (cz < -34) {
        tmp.copy(cSlate).lerp(cStone, 0.35);
      } else {
        tmp.copy((Math.sin(cx * 0.2) + Math.cos(cz * 0.2)) > 0 ? cSage : cMeadow);
      }

      // Subtle flat-facet tonal variation
      const shade = 0.94 + ((Math.abs(Math.sin(cx * 0.7 + cz * 0.5)) * 0.12));
      tmp.multiplyScalar(shade);

      for (let k = 0; k < 3; k++) {
        colors[(i + k) * 3] = tmp.r;
        colors[(i + k) * 3 + 1] = tmp.g;
        colors[(i + k) * 3 + 2] = tmp.b;
      }
    }

    nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
      flatShading: true,
    });
    const terrainMesh = new THREE.Mesh(nonIndexed, mat);
    terrainMesh.receiveShadow = true;
    terrainMesh.name = 'ConvergentReachTerrain';
    this.terrainMesh = terrainMesh;
    this.surfaceGroup.add(terrainMesh);
    this.grounder = new TerrainGrounder(terrainMesh, (x, z) => this._analyticalTerrainHeight(x, z));
    geo.dispose();
  }

  _buildLagoonWater() {
    const geo = new THREE.PlaneGeometry(230, 230, 36, 36);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: '#34B4C2',
      emissive: '#0B4B62',
      emissiveIntensity: 0.22,
      roughness: 0.25,
      metalness: 0.08,
      transparent: true,
      opacity: 0.86,
      flatShading: true,
    });
    this.waterMesh = new THREE.Mesh(geo, mat);
    this.waterMesh.position.y = this.waterLevel;
    this.waterMesh.receiveShadow = true;
    this.surfaceGroup.add(this.waterMesh);
  }

  _buildDriftMistPerimeter() {
    // Faceted translucent Drift Mist curtain panels ringing the outer basin at r = 104m
    const panelCount = 24;
    const radius = 104;
    const panelMat = new THREE.MeshBasicMaterial({
      color: this.epilogueBrightened ? '#AEE8E2' : '#6A56A8',
      transparent: true,
      opacity: this.epilogueBrightened ? 0.14 : 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this._driftMistMat = panelMat;

    for (let i = 0; i < panelCount; i++) {
      const ang = (i / panelCount) * Math.PI * 2;
      const geo = new THREE.PlaneGeometry(32, 34, 3, 2);
      const mesh = new THREE.Mesh(geo, panelMat);
      const baseY = this.epilogueBrightened ? 24 : 11;
      mesh.position.set(Math.cos(ang) * radius, baseY, Math.sin(ang) * radius);
      mesh.lookAt(0, baseY, 0);
      this.surfaceGroup.add(mesh);
      this.driftMistPanels.push({ mesh, ang, phase: i * 0.52 });
    }

    // Orbiting Drift Mist particle wisps along perimeter
    const count = 160;
    const positions = new Float32Array(count * 3);
    const meta = [];
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const rad = 95 + Math.random() * 14;
      const y = 2 + Math.random() * 24;
      positions[i * 3] = Math.cos(ang) * rad;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(ang) * rad;
      meta.push({ ang, rad, y, spd: 0.04 + Math.random() * 0.06 });
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: this.epilogueBrightened ? '#FFF1BA' : '#C8AEFF',
      size: 1.4,
      transparent: true,
      opacity: this.epilogueBrightened ? 0.45 : 0.72,
      depthWrite: false,
    });
    this.driftMistParticles = new THREE.Points(pGeo, pMat);
    this.driftMistParticles.userData.meta = meta;
    this.surfaceGroup.add(this.driftMistParticles);
  }

  _buildSunkenTrenchShelf() {
    // Dedicated flat-shaded submerged limestone seabed beneath North Trench Pier
    const geo = new THREE.PlaneGeometry(82, 62, 24, 20);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i) - 69;
      const northT = THREE.MathUtils.clamp((-46 - wz) / 46, 0, 1);
      const y = -18.5 - northT * 5.8 + Math.sin(wx * 0.14) * 0.9 + Math.cos(wz * 0.12) * 0.8;
      pos.setXYZ(i, wx, y, wz);
    }
    const nonIdx = geo.toNonIndexed();
    nonIdx.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: '#19546E',
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    });
    const seabed = new THREE.Mesh(nonIdx, mat);
    seabed.receiveShadow = true;
    this.trenchGroup.add(seabed);
    geo.dispose();

    // Overhead pelagic caustic canopy
    const ceilGeo = new THREE.PlaneGeometry(90, 70, 12, 10);
    ceilGeo.rotateX(Math.PI / 2);
    const ceilMat = new THREE.MeshBasicMaterial({
      color: '#34B4C2',
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ceil = new THREE.Mesh(ceilGeo, ceilMat);
    ceil.position.set(0, -1.6, -69);
    this.trenchGroup.add(ceil);

    // Rising cyan bubble motes inside the trench
    const bCount = 95;
    const bPos = new Float32Array(bCount * 3);
    for (let i = 0; i < bCount; i++) {
      bPos[i * 3] = (Math.random() - 0.5) * 62;
      bPos[i * 3 + 1] = -24 + Math.random() * 20;
      bPos[i * 3 + 2] = -48 - Math.random() * 42;
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    const bMat = new THREE.PointsMaterial({
      color: '#88FFF4',
      size: 0.38,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.trenchBubbles = new THREE.Points(bGeo, bMat);
    this.trenchGroup.add(this.trenchBubbles);
  }

  // ---------------------------------------------------------------------------
  // 2. Populate All Sub-Biomes, Structures, NPCs, Wildlife & 14 Quests
  // ---------------------------------------------------------------------------

  async populate() {
    await Promise.all([
      this._populateOuterCliffs(),
      this._populateCentralHubAndSanctum(),
      this._populateMarketVillage(),
      this._populateMountainCrag(),
      this._populateCoastalLagoon(),
      this._populateSunkenTrench(),
      this._populateWaystones(),
      this._populateNpcs(),
      this._populateAllQuests(),
    ]);

    if (this.epilogueBrightened) {
      this._applyPostFinaleBrightWorld();
    }
    this.applyQuality(this._qualityConfig);
  }

  async _placeStatic(path, x, z, { yOffset = 0, scale = 1, rotY = 0, colliderR = 0, parent = null, yAbs = null } = {}) {
    const model = await assets.cloneStaticModel(path);
    const y = yAbs !== null ? yAbs : this.getTerrainHeight(x, z) + yOffset;
    model.position.set(x, y, z);
    model.scale.setScalar(scale);
    model.rotation.y = rotY;
    (parent || this.surfaceGroup).add(model);
    if (colliderR > 0 && (!parent || parent === this.surfaceGroup)) {
      this.collision.addCircle(x, z, colliderR);
    }
    return model;
  }

  async _populateOuterCliffs() {
    const peakCount = 22;
    for (let i = 0; i < peakCount; i++) {
      const ang = (i / peakCount) * Math.PI * 2;
      const rad = 114 + (i % 3) * 6;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      const path = i % 2 === 0 ? '/assets/models/nature/mountain_peak_a.glb' : '/assets/models/nature/mountain_peak_b.glb';
      await this._placeStatic(path, x, z, {
        yAbs: -2,
        scale: 1.45 + (i % 3) * 0.25,
        rotY: ang + Math.PI / 2,
      });
    }
  }

  async _populateCentralHubAndSanctum() {
    // Crosswind Outpost Expedition Guildhall & Market Stalls
    await this._placeStatic('/assets/models/structures/briarhaven_guildhall.glb', -14, 2, {
      rotY: Math.PI * 0.35,
      colliderR: 4.5,
    });
    await this._placeStatic('/assets/models/structures/market_stall.glb', 13, 14, { rotY: -0.7, colliderR: 1.8 });
    await this._placeStatic('/assets/models/structures/market_stall.glb', -12, 16, { rotY: 0.7, colliderR: 1.8 });
    await this._placeStatic('/assets/models/structures/watchfire_brazier.glb', 0, 14, { colliderR: 1.1 });
    await this._placeStatic('/assets/models/structures/watchfire_brazier.glb', -9, -4, { colliderR: 1.0 });
    await this._placeStatic('/assets/models/structures/watchfire_brazier.glb', 9, -4, { colliderR: 1.0 });

    this.spatialAudioEmitters.push(
      { type: 'brazier', position: new THREE.Vector3(0, 11.2, 14) },
      { type: 'brazier', position: new THREE.Vector3(60, 22.0, 10) }
    );

    // Grand Sanctum Pedestal at (0, 13.5, -14)
    await this._placeStatic('/assets/models/structures/grand_sanctum_pedestal.glb', 0, -14, {
      scale: 1.4,
      colliderR: 3.4,
    });
    await this._placeStatic('/assets/models/structures/gate_seal.glb', 0, -24, {
      scale: 1.25,
      rotY: 0,
    });

    // Live Floating 3D Grand Compass Assembly above the Grand Sanctum Pedestal
    this.compassCore = new THREE.Group();
    this.compassCore.position.set(0, 19.6, -14);
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.16, 6, 16),
      new THREE.MeshStandardMaterial({ color: '#FFD15C', emissive: '#D69A2B', emissiveIntensity: 0.65, flatShading: true })
    );
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.7, 0.12, 6, 12),
      new THREE.MeshStandardMaterial({ color: '#66FFF0', emissive: '#2FB9B0', emissiveIntensity: 0.65, flatShading: true })
    );
    const starCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshStandardMaterial({ color: '#FFF6CF', emissive: '#FFD15C', emissiveIntensity: 0.9, flatShading: true })
    );
    this.compassCore.add(outerRing, innerRing, starCore);
    this.compassCore.userData = { outerRing, innerRing, starCore };
    this.compassCore.scale.setScalar(this.epilogueBrightened ? 1.25 : 0.48);
    this.surfaceGroup.add(this.compassCore);

    // 4 Cardinal Plinths around Grand Sanctum (for Quest 13: Align the Four Cardinal Seals)
    const plinthDefs = [
      { id: 'plinth_south', name: 'Dawnbreak Town Plinth', x: 0, z: -7, color: '#FFD15C', seal: 'Town Shard' },
      { id: 'plinth_east', name: 'Summit Mountain Plinth', x: 7, z: -14, color: '#B0D8F5', seal: 'Mountain Shard' },
      { id: 'plinth_west', name: 'Tidegate Island Plinth', x: -7, z: -14, color: '#4CD1C8', seal: 'Island Shard' },
      { id: 'plinth_north', name: 'Trench Abyss Plinth', x: 0, z: -21, color: '#66FFF0', seal: 'Abyss Shard' },
    ];
    for (let i = 0; i < plinthDefs.length; i++) {
      const pd = plinthDefs[i];
      const baseY = this.getTerrainHeight(pd.x, pd.z);
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.85, 1.8, 6),
        new THREE.MeshStandardMaterial({ color: '#D4C7AE', roughness: 0.88, flatShading: true })
      );
      col.position.set(pd.x, baseY + 0.9, pd.z);
      col.castShadow = true;
      this.surfaceGroup.add(col);

      const shard = await assets.cloneStaticModel('/assets/models/items/item_compass_shard.glb');
      shard.position.set(pd.x, baseY + 2.35, pd.z);
      shard.scale.setScalar(1.1);
      const alreadyAligned = this.quests.isCompleted('q05_13');
      shard.visible = alreadyAligned;
      this.surfaceGroup.add(shard);

      // Ley-beam linking plinth to Grand Sanctum core
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 8.6, 5),
        new THREE.MeshBasicMaterial({ color: pd.color, transparent: true, opacity: 0.72 })
      );
      const from = new THREE.Vector3(pd.x, baseY + 2.5, pd.z);
      const to = new THREE.Vector3(0, 19.6, -14);
      beam.position.copy(from).lerp(to, 0.5);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      beam.visible = alreadyAligned;
      this.surfaceGroup.add(beam);

      this.cardinalShards.push({ ...pd, shard, beam, homePos: from.clone(), aligned: alreadyAligned });
    }
  }

  async _populateMarketVillage() {
    await this._placeStatic('/assets/models/structures/briarhaven_cottage.glb', -15, 50, { rotY: 0.8, colliderR: 3.2 });
    await this._placeStatic('/assets/models/structures/briarhaven_cottage.glb', 15, 52, { rotY: -0.9, colliderR: 3.2 });
    await this._placeStatic('/assets/models/structures/briarhaven_clocktower.glb', 14, 64, { rotY: -0.5, colliderR: 2.5 });
    await this._placeStatic('/assets/models/structures/market_stall.glb', -4, 48, { rotY: 0.2, colliderR: 1.8 });
    await this._placeStatic('/assets/models/structures/market_stall.glb', 6, 48, { rotY: -0.3, colliderR: 1.8 });

    this.spatialAudioEmitters.push({ type: 'clocktower', position: new THREE.Vector3(14, 18, 64) });

    // Briarhaven birch & oak cluster + meadow flowers
    const trees = [
      ['/assets/models/nature/tree_birch_a.glb', -22, 44, 1.15],
      ['/assets/models/nature/tree_oak_a.glb', -24, 62, 1.2],
      ['/assets/models/nature/tree_birch_b.glb', 22, 46, 1.1],
      ['/assets/models/nature/tree_oak_b.glb', 24, 60, 1.2],
      ['/assets/models/nature/tree_birch_a.glb', -12, 72, 1.15],
      ['/assets/models/nature/tree_oak_a.glb', 8, 74, 1.15],
      ['/assets/models/nature/tree_birch_b.glb', -18, 28, 1.05],
      ['/assets/models/nature/tree_oak_b.glb', 18, 28, 1.05],
    ];
    for (const [path, tx, tz, sc] of trees) {
      const m = await this._placeStatic(path, tx, tz, { scale: sc, rotY: tx * 0.4, colliderR: 0.85 });
      this.foliageEntries.push({ mesh: m, phase: tx * 0.2 });
    }
    const flowers = [[-8, 52], [9, 55], [-16, 58], [12, 42], [-6, 66], [4, 60]];
    for (const [fx, fz] of flowers) {
      const m = await this._placeStatic('/assets/models/nature/flower_meadow_a.glb', fx, fz, { scale: 1.15 });
      this.foliageEntries.push({ mesh: m, phase: fx * 0.3 });
    }
  }

  async _populateMountainCrag() {
    await this._placeStatic('/assets/models/structures/mountain_hut.glb', 65, 6, { rotY: -1.3, colliderR: 3.0 });
    await this._placeStatic('/assets/models/structures/watchfire_brazier.glb', 58, 10, { colliderR: 1.0 });

    // Stamina Climbing Ledges (chalk-marked alpine faces) up East Mountain Crag!
    const ledges = [
      { x: 43, z: 4, baseY: 12.2, topY: 17.5, topCenterX: 47, topCenterZ: 4, radius: 4.0 },
      { x: 51, z: 2, baseY: 16.5, topY: 21.1, topCenterX: 55, topCenterZ: 2, radius: 4.0 },
    ];
    for (const l of ledges) {
      this.climbZones.push(l);
      // Visual chalk climb-hold slab marker
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, l.topY - l.baseY, 0.9),
        new THREE.MeshStandardMaterial({ color: '#8A98A8', roughness: 0.95, flatShading: true })
      );
      slab.position.set(l.x, (l.baseY + l.topY) / 2, l.z);
      this.surfaceGroup.add(slab);
      for (let k = 0; k < 4; k++) {
        const chalk = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.16, 1.05),
          new THREE.MeshBasicMaterial({ color: '#F5F7FA' })
        );
        chalk.position.set(l.x, l.baseY + 0.8 + k * ((l.topY - l.baseY - 1.2) / 3), l.z);
        this.surfaceGroup.add(chalk);
      }
    }

    // Alpine pines & boulders
    const pines = [
      ['/assets/models/nature/tree_pine_a.glb', 44, -12, 1.2],
      ['/assets/models/nature/tree_larch_a.glb', 52, 18, 1.15],
      ['/assets/models/nature/tree_pine_b.glb', 68, -10, 1.25],
      ['/assets/models/nature/tree_pine_a.glb', 72, 14, 1.3],
      ['/assets/models/nature/tree_larch_a.glb', 38, 22, 1.1],
      ['/assets/models/nature/tree_pine_b.glb', 56, -22, 1.2],
    ];
    for (const [path, tx, tz, sc] of pines) {
      const m = await this._placeStatic(path, tx, tz, { scale: sc, rotY: tz * 0.3, colliderR: 0.9 });
      this.foliageEntries.push({ mesh: m, phase: tz * 0.25 });
    }
    await this._placeStatic('/assets/models/nature/rock_boulder_a.glb', 48, -4, { scale: 1.4, colliderR: 1.5 });
    await this._placeStatic('/assets/models/nature/rock_boulder_b.glb', 64, 16, { scale: 1.3, colliderR: 1.4 });
  }

  async _populateCoastalLagoon() {
    await this._placeStatic('/assets/models/structures/bamboo_pier.glb', -37, 8, {
      yAbs: 0.15,
      rotY: Math.PI / 2,
      scale: 1.25,
    });
    await this._placeStatic('/assets/models/structures/lighthouse.glb', -74, -16, {
      scale: 1.05,
      colliderR: 3.4,
    });
    await this._placeStatic('/assets/models/structures/dock_lantern.glb', -34, 10.5, { rotY: Math.PI / 2 });

    // Palms & tropical coral clusters across shore & islets
    const palms = [
      ['/assets/models/nature/tree_palm_a.glb', -32, 22, 1.15],
      ['/assets/models/nature/tree_palm_b.glb', -44, 16, 1.1],
      ['/assets/models/nature/tree_palm_a.glb', -62, -6, 1.2],
      ['/assets/models/nature/tree_palm_b.glb', -54, 36, 1.15],
      ['/assets/models/nature/tree_palm_a.glb', -70, -12, 1.15],
    ];
    for (const [path, tx, tz, sc] of palms) {
      const m = await this._placeStatic(path, tx, tz, { scale: sc, rotY: tx * 0.3, colliderR: 0.7 });
      this.foliageEntries.push({ mesh: m, phase: tx * 0.15 });
    }
    await this._placeStatic('/assets/models/nature/coral_cluster_a.glb', -42, 11, { scale: 1.1 });
    await this._placeStatic('/assets/models/nature/coral_cluster_b.glb', -58, -4, { scale: 1.2 });

    // Drivable Reach Wooden Skiff moored beside Bamboo Pier!
    const skiffMesh = await assets.cloneStaticModel('/assets/models/structures/skiff_boat.glb');
    skiffMesh.position.set(-42, 0.05, 8);
    skiffMesh.rotation.y = -Math.PI / 2;
    this.surfaceGroup.add(skiffMesh);
    this.skiff = {
      mesh: skiffMesh,
      position: skiffMesh.position,
      yaw: -Math.PI / 2,
      speed: 0,
      occupied: false,
      homePos: new THREE.Vector3(-42, 0.05, 8),
    };

    this.interactables.push({
      id: 'reach_skiff',
      get position() {
        return skiffMesh.position;
      },
      radius: 4.5,
      label: 'Board Reach Skiff',
      sublabel: 'Sail Coastal Lagoon (Space to Disembark)',
      isAvailable: () => !this.inTrenchDive && !this.skiff.occupied,
      onInteract: () => {
        this.skiff.occupied = true;
        this.state.runtime.isSailing = true;
        this.sfx?.playJump(true);
        this.state.showToast('Sailing the Coastal Lagoon! Press Space near a shore or islet to disembark.');
      },
    });
  }

  async _populateSunkenTrench() {
    // Surface North Trench Pier + Diving Bell entrance
    await this._placeStatic('/assets/models/structures/diving_bell.glb', 0, -56, {
      yAbs: 2.25,
      scale: 1.1,
      colliderR: 1.9,
    });
    await this._placeStatic('/assets/models/structures/dock_lantern.glb', -3.5, -53, { yAbs: 2.25 });
    await this._placeStatic('/assets/models/structures/dock_lantern.glb', 3.5, -53, { yAbs: 2.25 });

    this.interactables.push({
      id: 'trench_diving_bell_enter',
      position: new THREE.Vector3(0, 2.8, -56),
      radius: 4.2,
      label: 'Descend in Diving Bell',
      sublabel: 'Enter Sunken Trench Shelf (3D Swim)',
      isAvailable: () => !this.inTrenchDive && !this.skiff?.occupied,
      onInteract: () => this.enterSunkenTrench(),
    });

    // Underwater Return Diving Bell + Geodesic Habitat + Kelp + Coral + Thermal O2 Vents
    await this._placeStatic('/assets/models/structures/diving_bell.glb', 0, -54, {
      yAbs: -18.5,
      scale: 1.15,
      parent: this.trenchGroup,
    });
    await this._placeStatic('/assets/models/structures/underwater_dome.glb', -18, -58, {
      yAbs: -19.5,
      scale: 0.9,
      parent: this.trenchGroup,
    });

    this.interactables.push({
      id: 'trench_diving_bell_exit',
      position: new THREE.Vector3(0, -17.0, -54),
      radius: 4.8,
      label: 'Ascend to Trench Pier',
      sublabel: 'Return to Sunlit Reach Surface',
      isAvailable: () => this.inTrenchDive,
      onInteract: () => this.exitSunkenTrench(),
    });

    // Thermal O2 Vents in the Sunken Trench
    const ventPositions = [
      new THREE.Vector3(0, -18.5, -54),
      new THREE.Vector3(12, -20.2, -64),
      new THREE.Vector3(-12, -21.2, -74),
      new THREE.Vector3(2, -23.5, -84),
    ];
    for (const vp of ventPositions) {
      this.trenchAirPockets.push({ pos: vp, radius: 6.2 });
      const ventRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.4, 0.16, 6, 12),
        new THREE.MeshBasicMaterial({ color: '#66FFF0', transparent: true, opacity: 0.85 })
      );
      ventRing.rotation.x = Math.PI / 2;
      ventRing.position.set(vp.x, vp.y + 0.6, vp.z);
      this.trenchGroup.add(ventRing);
      this.spatialAudioEmitters.push({ type: 'thermal_vent', position: vp.clone() });
    }

    // Giant Kelp & Bioluminescent Coral along Trench Walls
    const kelps = [
      [-14, -52], [14, -54], [-22, -68], [22, -68], [-18, -82], [18, -82], [-8, -66], [10, -76],
    ];
    for (let i = 0; i < kelps.length; i++) {
      const [kx, kz] = kelps[i];
      const path = i % 2 === 0 ? '/assets/models/nature/tree_kelp_a.glb' : '/assets/models/nature/tree_kelp_b.glb';
      const y = -18.5 - THREE.MathUtils.clamp((-46 - kz) / 46, 0, 1) * 5.8;
      await this._placeStatic(path, kx, kz, { yAbs: y, scale: 1.4, rotY: i, parent: this.trenchGroup });
    }
    await this._placeStatic('/assets/models/nature/coral_cluster_a.glb', 8, -62, { yAbs: -20.2, scale: 1.3, parent: this.trenchGroup });
    await this._placeStatic('/assets/models/nature/coral_cluster_b.glb', -14, -76, { yAbs: -22.1, scale: 1.3, parent: this.trenchGroup });
  }

  enterSunkenTrench(onTeleport = null) {
    if (this.inTrenchDive) return;
    this.inTrenchDive = true;
    this.surfaceGroup.visible = false;
    this.trenchGroup.visible = true;
    this.gameScene.scene.background = new THREE.Color('#072E49');
    this.gameScene.scene.fog.color.set('#0B4866');
    this.gameScene.sunLight.color.set('#7CEEF2');
    this.state.runtime.oxygen = this.state.runtime.maxOxygen || 45;
    this.state.runtime.isUnderwater = true;
    this.sfx?.playJump(true);
    this.state.showToast('Descended into Sunken Trench Shelf! Space/UP ascends, C/DIVE descends, O2 refills at glowing vents.');
    const target = new THREE.Vector3(0, -16.5, -56);
    if (onTeleport) onTeleport(target);
    else this._pendingPlayerTeleport = target;
  }

  exitSunkenTrench(targetOverride = null) {
    if (!this.inTrenchDive) return;
    this.inTrenchDive = false;
    this.surfaceGroup.visible = true;
    this.trenchGroup.visible = false;
    this.state.runtime.isUnderwater = false;
    this.gameScene.applyBiomeEnvironment(this.state.getMap(this.mapId));
    if (this.epilogueBrightened) this._applyPostFinaleBrightWorld();
    this.sfx?.playJump(false);
    this._pendingPlayerTeleport = targetOverride || new THREE.Vector3(0, 2.35, -52);
  }

  async _populateWaystones() {
    for (const ws of REACH_WAYSTONES) {
      const y = this.getTerrainHeight(ws.x, ws.z);
      const mesh = await this._placeStatic('/assets/models/structures/waystone_beacon.glb', ws.x, ws.z, {
        yAbs: y,
        scale: 1.1,
        colliderR: 0.9,
      });

      const active = ws.alwaysActive || this.state.data.activatedWaystones.includes(ws.id);
      const glow = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55, 0),
        new THREE.MeshBasicMaterial({ color: active ? '#66FFF0' : '#7A8699' })
      );
      glow.position.set(ws.x, y + 4.9, ws.z);
      this.surfaceGroup.add(glow);

      this.waystones.set(ws.id, { ...ws, mesh, glow, pos: new THREE.Vector3(ws.x, y, ws.z) });
      this.spatialAudioEmitters.push({ type: 'waystone', position: new THREE.Vector3(ws.x, y + 3.0, ws.z) });

      this.interactables.push({
        id: `waystone_${ws.id}`,
        position: new THREE.Vector3(ws.x, y + 1.5, ws.z),
        radius: 4.0,
        get label() {
          const isAct = ws.alwaysActive || this._state.data.activatedWaystones.includes(ws.id);
          return isAct ? `Waystone Fast Travel (${ws.name})` : `Awaken ${ws.name} Waystone`;
        },
        _state: this.state,
        sublabel: 'Fast Travel & Survey Beacon',
        isAvailable: () => !this.inTrenchDive && !this.skiff?.occupied,
        onInteract: () => {
          const newlyActivated = this.state.activateWaystone(ws.id);
          if (newlyActivated) {
            glow.material.color.set('#66FFF0');
            this.sfx?.playWaystoneTeleport(new THREE.Vector3(ws.x, y + 2, ws.z));
            this.spawnPulseRing(new THREE.Vector3(ws.x, y + 0.5, ws.z), '#66FFF0');
            this.state.showToast(`Waystone Awakened: ${ws.name}! Fast Travel unlocked.`);
            if (!ws.alwaysActive) {
              this.quests.advance('q05_01', 1);
            }
          } else {
            this.onOpenWaystones?.(this.getWaystoneTravelList());
          }
        },
      });
    }
  }

  getWaystoneTravelList() {
    return REACH_WAYSTONES.map((ws) => ({
      ...ws,
      activated: ws.alwaysActive || this.state.data.activatedWaystones.includes(ws.id),
      position: new THREE.Vector3(ws.x + 2.2, this.getWalkableHeight(ws.x + 2.2, ws.z + 2.2), ws.z + 2.2),
    }));
  }

  travelToWaystone(waystoneId) {
    const ws = this.getWaystoneTravelList().find((w) => w.id === waystoneId && w.activated);
    if (!ws) return null;
    if (this.inTrenchDive) {
      this.exitSunkenTrench(ws.position);
    }
    if (this.skiff?.occupied) {
      this.skiff.occupied = false;
      this.state.runtime.isSailing = false;
    }
    this.sfx?.playWaystoneTeleport(ws.position);
    this.spawnPulseRing(ws.position, '#66FFF0');
    this.state.showToast(`Warped via Waystone to ${ws.name}`);
    this._pendingPlayerTeleport = ws.position.clone();
    return ws.position;
  }

  async _populateNpcs() {
    const specs = [
      {
        id: 'npc_archon',
        name: 'Grand Archivist Vance',
        role: 'Keeper of the Grand Sanctum',
        x: -3.5,
        z: 9,
        rotY: 0.4,
        tint: { id: 'npc_archon', primaryHex: '#251C5E', secondaryHex: '#E5DEC9', trimHex: '#FFD15C' },
        hat: '/assets/models/characters/hat_convergence_circlet.glb',
        line: () =>
          this.state.data.epilogueUnlocked
            ? 'The Grand Compass turns smoothly once more, Wayfarer! Roam Orelia freely—revisit any trial or replay the Sanctum Finale whenever you wish.'
            : 'Welcome to The Convergent Reach! Awaken the four sub-biome Waystones, gather the Drift lore, and unite all thirteen Reach deeds before ascending the Grand Sanctum.',
      },
      {
        id: 'npc_elara',
        name: 'Captain Elara',
        role: 'Crosswind Vanguard',
        x: -4,
        z: 54,
        rotY: 0.2,
        tint: { id: 'npc_elara', primaryHex: '#F4606C', secondaryHex: '#122B5C', trimHex: '#E8B858' },
        hat: '/assets/models/characters/hat_scout_brim.glb',
        line: () =>
          this.quests.isCompleted('q05_12')
            ? 'Crosswind Outpost stands steady thanks to you! The rescued herd is thriving and the Drift Rifts are calm.'
            : 'Guide the mixed meadow herd up to the Outpost, log five rare Reach specimens, and help us seal the five Drift Rifts when the Outpost Surge strikes!',
      },
      {
        id: 'npc_thorne',
        name: 'Crag-Master Thorne',
        role: 'Sky-Bridge Forgemaster',
        x: 59,
        z: 6,
        rotY: -1.4,
        tint: { id: 'npc_thorne', primaryHex: '#7B8996', secondaryHex: '#1D2940', trimHex: '#E8B858' },
        hat: '/assets/models/characters/hat_alpine_beanie.glb',
        line: () =>
          this.quests.isCompleted('q05_03')
            ? 'That Sky-Bridge zipline sings like new bronze! Use it anytime to zip cleanly between Crag Peak and Crosswind Outpost.'
            : 'Patch the four bronze pulley anchors on our Sky-Bridge zipline, and run courier satchels between my Crag Hut and the Coastal Lagoon!',
      },
      {
        id: 'npc_lyssa',
        name: 'Wave-Seer Lyssa',
        role: 'Lagoon Navigator',
        x: -31,
        z: 11,
        rotY: 1.3,
        tint: { id: 'npc_lyssa', primaryHex: '#249BB3', secondaryHex: '#07215A', trimHex: '#F7D7A0' },
        hat: '/assets/models/characters/hat_mariner_cap.glb',
        line: () =>
          this.quests.isCompleted('q05_08')
            ? 'Smooth sailing! Every Guild crate is back from those scavenger boats.'
            : 'Take the wooden skiff at the bamboo pier and slip quietly past the scavenger skiffs’ searchlights to recover three Guild crates.',
      },
      {
        id: 'npc_caspian',
        name: 'Scholar Caspian',
        role: 'Trench Diving Bell Master',
        x: -5,
        z: -52,
        rotY: 0.3,
        tint: { id: 'npc_caspian', primaryHex: '#176B87', secondaryHex: '#061B3A', trimHex: '#66FFF0' },
        hat: '/assets/models/characters/hat_abyssal_brass_crown.glb',
        line: () =>
          'Step into our bronze Diving Bell to descend straight into the Sunken Trench Shelf! Trail the luminous manta ray below to retrieve the Vault Key.',
      },
      {
        id: 'npc_echo',
        name: 'Automaton Orin',
        role: 'Grand Sanctum Steward',
        x: 5,
        z: -10,
        rotY: -0.5,
        tint: { id: 'npc_echo', primaryHex: '#E8B858', secondaryHex: '#251C5E', trimHex: '#66FFF0' },
        hat: '/assets/models/characters/hat_tinker_goggles.glb',
        line: () =>
          'Harmonic circuits online! Attune the four elemental beacons across Orelia’s sub-biomes and align the four Cardinal Seals around this pedestal.',
      },
    ];

    for (const sp of specs) {
      const { scene: rig, animations } = await assets.cloneRiggedModel('/assets/models/characters/avatar_base.glb');
      const mat = await assets.getTintedAvatarMaterial(sp.tint);
      rig.traverse((n) => {
        if (n.isMesh) n.material = mat;
      });
      const y = this.getTerrainHeight(sp.x, sp.z);
      rig.position.set(sp.x, y - 0.025, sp.z);
      rig.rotation.y = sp.rotY;
      rig.add(createContactShadow(0.46, 0.048));
      this.surfaceGroup.add(rig);

      const head = rig.getObjectByName('socket_head');
      if (head && sp.hat) {
        const hatM = await assets.cloneStaticModel(sp.hat);
        head.add(hatM);
      }

      const mixer = new THREE.AnimationMixer(rig);
      const idleClip = animations.find((a) => a.name.toLowerCase() === 'idle') || animations[0];
      if (idleClip) mixer.clipAction(idleClip).play();

      const marker = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: this._markerTexExclaim, transparent: true, depthTest: false })
      );
      marker.position.set(sp.x, y + 2.55, sp.z);
      marker.scale.set(0.85, 0.85, 0.85);
      this.surfaceGroup.add(marker);

      this.collision.addCircle(sp.x, sp.z, 0.65);
      this.npcEntries.push({ id: sp.id, mixer, marker, baseY: y + 2.55 });

      this.interactables.push({
        id: `talk_${sp.id}`,
        position: new THREE.Vector3(sp.x, y + 1.0, sp.z),
        radius: 3.6,
        label: `Speak with ${sp.name}`,
        sublabel: sp.role,
        isAvailable: () => !this.inTrenchDive && !this.skiff?.occupied,
        onInteract: () => {
          this.sfx?.playNpcTalk(sp.id, new THREE.Vector3(sp.x, y + 1.4, sp.z));
          if (sp.id === 'npc_elara' && !this.quests.isCompleted('q05_12') && !this.surgeActive) {
            this.surgeActive = true;
            this.state.showToast('OUTPOST SURGE! Seal all 5 erupting violet Drift Rifts around Crosswind Outpost!');
          }
          this.state.setDialogue({
            speaker: sp.name,
            role: sp.role,
            text: sp.line(),
          });
        },
      });
    }
  }

  async _populateAllQuests() {
    // --- Q2: Shifting Wandering Merchant Route (Pip + Pack Mule) ---
    const { scene: pipRig, animations: pipAnims } = await assets.cloneRiggedModel('/assets/models/characters/avatar_base.glb');
    const pipMat = await assets.getTintedAvatarMaterial({
      id: 'npc_pip',
      primaryHex: '#E8A55A',
      secondaryHex: '#0E4A5C',
      trimHex: '#FFD15C',
    });
    pipRig.traverse((n) => {
      if (n.isMesh) n.material = pipMat;
    });
    const pipPack = pipRig.getObjectByName('socket_back');
    if (pipPack) pipPack.add(await assets.cloneStaticModel('/assets/models/characters/backpack_tinker_satchel.glb'));
    const pipMixer = new THREE.AnimationMixer(pipRig);
    const pipWalk = pipAnims.find((a) => a.name.toLowerCase() === 'walk') || pipAnims[0];
    if (pipWalk) pipMixer.clipAction(pipWalk).play();

    const muleMesh = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_pack_mule.glb');
    this.surfaceGroup.add(pipRig, muleMesh);

    const routeStops = [
      new THREE.Vector3(8, 6.5, 50),
      new THREE.Vector3(-28, 1.8, 12),
      new THREE.Vector3(36, 12.2, 16),
    ];
    const startStop = Math.min(2, this.quests.getProgress('q05_02'));
    pipRig.position.copy(routeStops[startStop]);
    pipRig.position.y = this.getTerrainHeight(pipRig.position.x, pipRig.position.z) - 0.025;
    pipRig.add(createContactShadow(0.46, 0.048));
    muleMesh.position.copy(pipRig.position).add(new THREE.Vector3(1.8, 0, 1.4));
    muleMesh.position.y = this.getTerrainHeight(muleMesh.position.x, muleMesh.position.z);

    this.merchant = {
      rig: pipRig,
      mule: muleMesh,
      mixer: pipMixer,
      stops: routeStops,
      targetStop: startStop,
      stampedStops: new Set(),
    };
    this.interactables.push({
      id: 'q05_02_merchant_pip',
      get position() {
        return pipRig.position;
      },
      radius: 4.2,
      label: 'Trade with Merchant Pip',
      sublabel: 'Shifting Merchant Route',
      isAvailable: () => !this.inTrenchDive && !this.skiff?.occupied,
      onInteract: () => {
        this.sfx?.playNpcTalk('npc_pip', pipRig.position);
        if (this.quests.isCompleted('q05_02')) {
          this.state.setDialogue({
            speaker: 'Merchant Pip',
            role: 'Wandering Reach Peddler',
            text: 'All three trade stops stamped! My pack mule and I will keep circling the Reach—safe travels, Wayfarer!',
          });
          return;
        }
        const idx = this.merchant.targetStop;
        if (!this.merchant.stampedStops.has(idx)) {
          this.merchant.stampedStops.add(idx);
          this.quests.advance('q05_02', 1);
          this.sfx?.playCollectible(pipRig.position);
          this.merchant.targetStop = (idx + 1) % routeStops.length;
          const nextName = ['Market Village', 'Coastal Pier', 'Crag Foothill'][this.merchant.targetStop];
          this.state.showToast(`Merchant Pip stamped Stop ${idx + 1}/3! Heading next toward ${nextName}.`);
        } else {
          this.merchant.targetStop = (idx + 1) % routeStops.length;
          this.state.showToast('Pip is moving to the next trade stop—follow along the causeway!');
        }
      },
    });

    // --- Q3: Sky-Bridge Zipline Repair (4 anchors + rideable cable!) ---
    const zipFrom = new THREE.Vector3(20, this.getTerrainHeight(20, 2) + 3.2, 2);
    const zipTo = new THREE.Vector3(54, this.getTerrainHeight(54, 2) + 3.2, 2);
    for (const p of [zipFrom, zipTo]) {
      const pylon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.58, 4.4, 6),
        new THREE.MeshStandardMaterial({ color: '#9E6E46', roughness: 0.85, flatShading: true })
      );
      pylon.position.set(p.x, p.y - 1.2, p.z);
      this.surfaceGroup.add(pylon);
    }
    const cableLen = zipFrom.distanceTo(zipTo);
    this.ziplineCable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, cableLen, 5),
      new THREE.MeshBasicMaterial({ color: this.quests.isCompleted('q05_03') ? '#FFD15C' : '#6A7485' })
    );
    this.ziplineCable.position.copy(zipFrom).lerp(zipTo, 0.5);
    this.ziplineCable.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      zipTo.clone().sub(zipFrom).normalize()
    );
    this.surfaceGroup.add(this.ziplineCable);

    const anchorCoords = [
      { id: 'zip_a1', x: 18.5, z: 0.5, label: 'Outpost Pylon Pulley' },
      { id: 'zip_a2', x: 21.5, z: 3.8, label: 'Outpost Tension Strut' },
      { id: 'zip_a3', x: 52.0, z: 0.2, label: 'Crag Anchor Winch' },
      { id: 'zip_a4', x: 55.5, z: 4.2, label: 'Crag Cable Clamp' },
    ];
    for (const ac of anchorCoords) {
      const mesh = await this._placeStatic('/assets/models/items/item_pulley_gear.glb', ac.x, ac.z, {
        yOffset: 0.45,
        scale: 1.35,
      });
      const done = this.quests.isCompleted('q05_03');
      const spark = this._createGlowBeacon(ac.x, this.getTerrainHeight(ac.x, ac.z) + 1.4, ac.z, '#FF9E5C');
      spark.visible = !done;
      const entry = { ...ac, mesh, spark, repaired: done };
      this.ziplineAnchors.push(entry);
      this.interactables.push({
        id: ac.id,
        position: new THREE.Vector3(ac.x, this.getTerrainHeight(ac.x, ac.z) + 1.0, ac.z),
        radius: 3.8,
        label: `Repair ${ac.label}`,
        sublabel: 'Sky-Bridge Zipline',
        isAvailable: () => !this.inTrenchDive && !entry.repaired,
        onInteract: () => {
          entry.repaired = true;
          entry.spark.visible = false;
          this.sfx?.playRepairHammer(mesh.position);
          this.spawnPulseRing(mesh.position, '#FFD15C');
          this.quests.advance('q05_03', 1);
          if (this.quests.isCompleted('q05_03')) {
            this.ziplineCable.material.color.set('#FFD15C');
            this.state.showToast('Sky-Bridge Zipline restored! Interact at either pylon to glide across.');
          }
        },
      });
    }

    // Rideable Zipline Triggers at Both Ends once Q3 repaired!
    this.interactables.push(
      {
        id: 'zipline_ride_east',
        position: zipFrom.clone().setY(this.getTerrainHeight(20, 2) + 1.2),
        radius: 4.0,
        label: 'Ride Sky-Bridge to Crag Peak',
        sublabel: 'Zipline Express',
        isAvailable: () => !this.inTrenchDive && this.quests.isCompleted('q05_03') && !this.ziplineRide.active,
        onInteract: () => this._startZipline(zipFrom, zipTo),
      },
      {
        id: 'zipline_ride_west',
        position: zipTo.clone().setY(this.getTerrainHeight(54, 2) + 1.2),
        radius: 4.0,
        label: 'Ride Sky-Bridge to Outpost',
        sublabel: 'Zipline Express',
        isAvailable: () => !this.inTrenchDive && this.quests.isCompleted('q05_03') && !this.ziplineRide.active,
        onInteract: () => this._startZipline(zipTo, zipFrom),
      }
    );

    // --- Q4: Mixed Herd Migration (Sheepdog, Ram, Snow Hare, Mule -> 4 pasture gates) ---
    const herdModels = [
      { path: '/assets/models/wildlife/wildlife_sheepdog.glb', ox: 0, oz: 0, call: 'bark' },
      { path: '/assets/models/wildlife/wildlife_mountain_ram.glb', ox: -2.0, oz: 1.5, call: 'ram_grunt' },
      { path: '/assets/models/wildlife/wildlife_snow_hare.glb', ox: 1.8, oz: 1.2, call: 'chicken' },
      { path: '/assets/models/wildlife/wildlife_pack_mule.glb', ox: -1.4, oz: -1.8, call: 'ram_grunt' },
    ];
    for (const hm of herdModels) {
      const m = await assets.cloneStaticModel(hm.path);
      const hx = this.herd.pos.x + hm.ox;
      const hz = this.herd.pos.z + hm.oz;
      m.position.set(hx, this.getTerrainHeight(hx, hz), hz);
      this.surfaceGroup.add(m);
      this.herd.members.push({ mesh: m, ox: hm.ox, oz: hm.oz, call: hm.call });
    }
    const gateCoords = [
      new THREE.Vector3(-10, 0, 46),
      new THREE.Vector3(-7, 0, 34),
      new THREE.Vector3(-10, 0, 22),
      new THREE.Vector3(-12, 0, 12),
    ];
    for (let i = 0; i < gateCoords.length; i++) {
      const g = gateCoords[i];
      g.y = this.getTerrainHeight(g.x, g.z);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, 0.14, 6, 14),
        new THREE.MeshBasicMaterial({ color: '#B2F27A', transparent: true, opacity: 0.78 })
      );
      ring.position.set(g.x, g.y + 1.8, g.z);
      ring.visible = !this.quests.isCompleted('q05_04');
      this.surfaceGroup.add(ring);
      this.herd.gates.push({ pos: g, ring, passed: this.quests.isCompleted('q05_04') });
    }
    this.interactables.push({
      id: 'q05_04_herd_call',
      get position() {
        return this._herd.pos;
      },
      _herd: this.herd,
      radius: 5.0,
      label: 'Lead Mixed Herd North',
      sublabel: 'Mixed Herd Migration',
      isAvailable: () => !this.inTrenchDive && !this.quests.isCompleted('q05_04') && !this.herd.active,
      onInteract: () => {
        this.herd.active = true;
        this.sfx?.playWildlifeCall('bark', this.herd.pos);
        this.state.showToast('The mixed herd is following you! Lead them through the 4 green pasture rings up to Crosswind Outpost.');
      },
    });

    // --- Q5: Reef & Cliff Courier (4 cross-biome courier relay posts) ---
    const courierPosts = [
      { id: 'cour_1', x: 62, z: 8, name: 'Crag Watch-Hut Post' },
      { id: 'cour_2', x: -37, z: 8, name: 'Lagoon Bamboo Pier Post' },
      { id: 'cour_3', x: 58, z: -16, name: 'North Crag Ridge Post' },
      { id: 'cour_4', x: -62, z: -8, name: 'Coral Islet Relay Post' },
    ];
    for (const cp of courierPosts) {
      const y = this.getWalkableHeight(cp.x, cp.z);
      const crate = await this._placeStatic('/assets/models/structures/crate_wood.glb', cp.x, cp.z, { yAbs: y });
      const glow = this._createGlowBeacon(cp.x, y + 1.6, cp.z, '#FFD15C');
      let done = this.quests.isCompleted('q05_05');
      glow.visible = !done;
      this.interactables.push({
        id: cp.id,
        position: new THREE.Vector3(cp.x, y + 1.0, cp.z),
        radius: 4.0,
        label: `Deliver Satchel: ${cp.name}`,
        sublabel: 'Reef & Cliff Courier',
        isAvailable: () => !this.inTrenchDive && !done,
        onInteract: () => {
          done = true;
          glow.visible = false;
          this.sfx?.playCollectible(crate.position);
          this.spawnPulseRing(crate.position, '#FFD15C');
          this.quests.advance('q05_05', 1);
        },
      });
    }

    // --- Q6: 5 Lost Journals Revealing The Drift Lore ---
    const loreSpots = [
      { id: 'lore_01', x: 11, z: -18, underwater: false },
      { id: 'lore_02', x: 12, z: 62, underwater: false },
      { id: 'lore_03', x: 67, z: -2, underwater: false },
      { id: 'lore_04', x: -72, z: -14, underwater: false },
      { id: 'lore_05', x: -16, z: -72, underwater: true, yAbs: -20.8 },
    ];
    for (const ls of loreSpots) {
      const entryData = driftLoreData.entries.find((e) => e.id === ls.id);
      const parent = ls.underwater ? this.trenchGroup : this.surfaceGroup;
      const y = ls.underwater ? ls.yAbs : this.getTerrainHeight(ls.x, ls.z) + 1.0;
      const page = await this._placeStatic('/assets/models/items/item_journal_page.glb', ls.x, ls.z, {
        yAbs: y,
        scale: 1.8,
        parent,
      });
      const already = this.state.data.discoveredLoreIds.includes(ls.id) || this.quests.isCompleted('q05_06');
      page.visible = !already;
      this.floatingItems.push({ mesh: page, baseY: y, phase: ls.x * 0.3 });
      this.interactables.push({
        id: `q05_06_${ls.id}`,
        position: new THREE.Vector3(ls.x, y, ls.z),
        radius: 3.8,
        label: `Read ${entryData?.title || 'Lost Journal'}`,
        sublabel: 'Lost Journals of The Drift',
        isAvailable: () => page.visible && (ls.underwater ? this.inTrenchDive : !this.inTrenchDive),
        onInteract: () => {
          page.visible = false;
          this.state.unlockLore(ls.id);
          this.sfx?.playCollectible(page.position);
          this.spawnPulseRing(page.position, '#FFE39C');
          this.quests.advance('q05_06', 1);
          if (entryData) {
            this.state.setDialogue({
              speaker: `${entryData.title} (Saved to Journal)`,
              role: entryData.author,
              text: entryData.excerpt,
            });
          }
        },
      });
    }

    // --- Q7: Manta Ray Vault Key (Inside Sunken Trench Shelf!) ---
    const mantaMesh = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_manta_ray.glb');
    mantaMesh.scale.setScalar(1.3);
    const keyOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48, 0),
      new THREE.MeshBasicMaterial({ color: '#FFD15C' })
    );
    keyOrb.position.set(0, 0.8, 0);
    mantaMesh.add(keyOrb);
    this.trenchGroup.add(mantaMesh);

    const mantaPerches = [
      new THREE.Vector3(14, -19.2, -62),
      new THREE.Vector3(-14, -20.5, -75),
      new THREE.Vector3(4, -22.2, -83),
    ];
    mantaMesh.position.copy(mantaPerches[0]);
    this.manta = {
      mesh: mantaMesh,
      keyOrb,
      perches: mantaPerches,
      stage: this.quests.isCompleted('q05_07') ? 3 : this.quests.getProgress('q05_07'),
    };
    keyOrb.visible = this.manta.stage < 3;
    this.interactables.push({
      id: 'q05_07_manta_key',
      get position() {
        return mantaMesh.position;
      },
      radius: 5.5,
      label: 'Tag Manta Ray for Vault Key',
      sublabel: 'Manta Ray Vault Key (Sunken Trench)',
      isAvailable: () => this.inTrenchDive && !this.quests.isCompleted('q05_07'),
      onInteract: () => {
        this.manta.stage = Math.min(3, this.manta.stage + 1);
        this.sfx?.playWildlifeCall('whale_pulse', mantaMesh.position);
        this.spawnPulseRing(mantaMesh.position, '#66FFF0');
        this.quests.advance('q05_07', 1);
        if (this.manta.stage >= 3) {
          this.manta.keyOrb.visible = false;
          this.state.addInventoryItem('trench_vault_key', 1);
          this.state.showToast('Recovered the Bronze Vault Key from the Abyssal Manta Ray!');
        } else {
          this.state.showToast(`The luminous manta glides deeper! Follow it (${this.manta.stage}/3).`);
        }
      },
    });

    // --- Q8: Scavenger Skiff Stealth (2 patrolling scavenger skiffs + 3 Guild crates) ---
    const scavConfigs = [
      { cx: -56, cz: 16, rx: 14, rz: 12, spd: 0.48, phase: 0 },
      { cx: -64, cz: -10, rx: 13, rz: 14, spd: -0.44, phase: 2.1 },
    ];
    for (const sc of scavConfigs) {
      const boat = await assets.cloneStaticModel('/assets/models/structures/skiff_boat.glb');
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(4.2, 13.5, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#FF7058',
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      cone.rotation.x = Math.PI / 2;
      cone.position.set(0, 0.9, 7.6);
      boat.add(cone);
      this.surfaceGroup.add(boat);
      this.scavengerSkiffs.push({ ...sc, mesh: boat, cone, cooldown: 0 });
    }

    const stolenCrates = [
      { id: 'scav_crate_1', x: -53, z: 25 },
      { id: 'scav_crate_2', x: -72, z: 4 },
      { id: 'scav_crate_3', x: -54, z: -20 },
    ];
    for (const cr of stolenCrates) {
      const mesh = await this._placeStatic('/assets/models/structures/crate_wood.glb', cr.x, cr.z, { yAbs: 0.12 });
      const glow = this._createGlowBeacon(cr.x, 1.5, cr.z, '#FFD15C');
      let done = this.quests.isCompleted('q05_08');
      mesh.visible = !done;
      glow.visible = !done;
      this.floatingItems.push({ mesh, baseY: 0.12, phase: cr.z * 0.2 });
      this.interactables.push({
        id: cr.id,
        position: new THREE.Vector3(cr.x, 0.6, cr.z),
        radius: 5.2,
        label: 'Salvage Guild Compass Crate',
        sublabel: 'Scavenger Skiff Stealth',
        isAvailable: () => !this.inTrenchDive && !done,
        onInteract: () => {
          done = true;
          mesh.visible = false;
          glow.visible = false;
          this.sfx?.playCollectible(mesh.position);
          this.spawnPulseRing(mesh.position, '#FFD15C');
          this.quests.advance('q05_08', 1);
        },
      });
    }

    // --- Q9: Four Harmonic Elemental Beacons ---
    const beacons = [
      { id: 'hb_hearth', name: 'Hearth Beacon (Village)', x: -4, z: 68, color: '#FFD15C', underwater: false },
      { id: 'hb_gale', name: 'Gale Beacon (Crag)', x: 66, z: 12, color: '#B0E0FF', underwater: false },
      { id: 'hb_tide', name: 'Tide Beacon (Lagoon)', x: -54, z: 34, color: '#4CD1C8', underwater: false },
      { id: 'hb_abyss', name: 'Abyss Beacon (Trench)', x: 16, z: -78, color: '#66FFF0', underwater: true, yAbs: -22.2 },
    ];
    for (const hb of beacons) {
      const parent = hb.underwater ? this.trenchGroup : this.surfaceGroup;
      const y = hb.underwater ? hb.yAbs : this.getTerrainHeight(hb.x, hb.z);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.8, 2.4, 6),
        new THREE.MeshStandardMaterial({ color: '#DCD2BE', flatShading: true })
      );
      pillar.position.set(hb.x, y + 1.2, hb.z);
      parent.add(pillar);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.62, 0),
        new THREE.MeshBasicMaterial({ color: hb.color })
      );
      crystal.position.set(hb.x, y + 3.0, hb.z);
      parent.add(crystal);

      let lit = this.quests.isCompleted('q05_09');
      // Tall harmonic light pillar visible across the basin once lit
      const skyBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.45, 26, 6),
        new THREE.MeshBasicMaterial({ color: hb.color, transparent: true, opacity: 0.35, depthWrite: false })
      );
      skyBeam.position.set(hb.x, y + 15, hb.z);
      skyBeam.visible = lit;
      parent.add(skyBeam);
      this.harmonicBeams[hb.id] = skyBeam;

      this.interactables.push({
        id: hb.id,
        position: new THREE.Vector3(hb.x, y + 1.4, hb.z),
        radius: 4.2,
        label: `Attune ${hb.name}`,
        sublabel: 'Four Harmonic Beacons',
        isAvailable: () => !lit && (hb.underwater ? this.inTrenchDive : !this.inTrenchDive),
        onInteract: () => {
          lit = true;
          skyBeam.visible = true;
          this.sfx?.playCompassPulse(crystal.position);
          this.spawnPulseRing(crystal.position, hb.color);
          this.quests.advance('q05_09', 1);
        },
      });
    }

    // --- Q10: Rare Specimen Ledger (5 rare creatures across sub-biomes) ---
    const specimens = [
      { id: 'spec_hare', name: 'Alpine Snow Hare', path: '/assets/models/wildlife/wildlife_snow_hare.glb', x: 48, z: -10, call: 'chicken', underwater: false },
      { id: 'spec_fox', name: 'Sunlit Valley Fox', path: '/assets/models/wildlife/wildlife_fox.glb', x: 18, z: 48, call: 'fox_yip', underwater: false },
      { id: 'spec_crab', name: 'Solis Reef Crab', path: '/assets/models/wildlife/wildlife_reef_crab.glb', x: -35, z: 24, call: 'gull', underwater: false },
      { id: 'spec_turtle', name: 'Lagoon Sea Turtle', path: '/assets/models/wildlife/wildlife_sea_turtle.glb', x: -44, z: 14, call: 'gull', underwater: false },
      { id: 'spec_jelly', name: 'Bioluminescent Jellyfish', path: '/assets/models/wildlife/wildlife_jellyfish.glb', x: -10, z: -62, call: 'whale_pulse', underwater: true, yAbs: -17.5 },
    ];
    for (const sp of specimens) {
      const parent = sp.underwater ? this.trenchGroup : this.surfaceGroup;
      const y = sp.underwater ? sp.yAbs : this.getTerrainHeight(sp.x, sp.z);
      const mesh = await this._placeStatic(sp.path, sp.x, sp.z, { yAbs: y, scale: 1.25, parent });
      const glow = this._createGlowBeacon(sp.x, y + 1.4, sp.z, '#B2F27A', parent);
      let logged = this.quests.isCompleted('q05_10');
      glow.visible = !logged;
      this.interactables.push({
        id: sp.id,
        position: new THREE.Vector3(sp.x, y + 0.8, sp.z),
        radius: 4.4,
        label: `Sketch ${sp.name}`,
        sublabel: 'Rare Specimen Ledger',
        isAvailable: () => !logged && (sp.underwater ? this.inTrenchDive : !this.inTrenchDive),
        onInteract: () => {
          logged = true;
          glow.visible = false;
          this.sfx?.playWildlifeCall(sp.call, mesh.position);
          this.spawnPulseRing(mesh.position, '#B2F27A');
          this.quests.advance('q05_10', 1);
        },
      });
    }

    // --- Q11: Four Short Seal Trial Shrines ---
    const shrines = [
      { id: 'shrine_hearth', name: 'Village Bell Trial Shrine', x: 5, z: 68, underwater: false },
      { id: 'shrine_crag', name: 'Crag Climb Trial Shrine', x: 64, z: 2, underwater: false },
      { id: 'shrine_lagoon', name: 'Lagoon Slalom Trial Shrine', x: -64, z: -10, underwater: false },
      { id: 'shrine_trench', name: 'Trench Pearl Trial Shrine', x: 0, z: -86, underwater: true, yAbs: -23.8 },
    ];
    for (const sh of shrines) {
      const parent = sh.underwater ? this.trenchGroup : this.surfaceGroup;
      const y = sh.underwater ? sh.yAbs : this.getTerrainHeight(sh.x, sh.z);
      const gate = await this._placeStatic('/assets/models/structures/gate_seal.glb', sh.x, sh.z, {
        yAbs: y,
        scale: 0.52,
        parent,
      });
      if (sh.underwater) {
        await this._placeStatic('/assets/models/wildlife/wildlife_giant_clam.glb', sh.x + 2.4, sh.z + 1.5, {
          yAbs: y,
          parent,
        });
      }
      const glow = this._createGlowBeacon(sh.x, y + 3.2, sh.z, '#FFD15C', parent);
      let passed = this.quests.isCompleted('q05_11');
      glow.visible = !passed;
      this.interactables.push({
        id: sh.id,
        position: new THREE.Vector3(sh.x, y + 1.4, sh.z),
        radius: 4.4,
        label: `Complete ${sh.name}`,
        sublabel: 'Four Seal Trial Shrines',
        isAvailable: () => !passed && (sh.underwater ? this.inTrenchDive : !this.inTrenchDive),
        onInteract: () => {
          passed = true;
          glow.visible = false;
          this.sfx?.playQuestComplete();
          this.spawnPulseRing(gate.position, '#FFD15C');
          this.quests.advance('q05_11', 1);
        },
      });
    }

    // --- Q12: Hold the Outpost Surge Event (5 erupting Drift Rifts around Crosswind Outpost) ---
    const riftCoords = [
      { id: 'rift_1', x: 15, z: 14 },
      { id: 'rift_2', x: -15, z: 14 },
      { id: 'rift_3', x: 18, z: -4 },
      { id: 'rift_4', x: -18, z: -4 },
      { id: 'rift_5', x: 0, z: 22 },
    ];
    for (const rc of riftCoords) {
      const y = this.getTerrainHeight(rc.x, rc.z);
      const riftMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.15, 0),
        new THREE.MeshBasicMaterial({ color: '#B488FF', wireframe: false, transparent: true, opacity: 0.85 })
      );
      riftMesh.position.set(rc.x, y + 1.6, rc.z);
      const sealed = this.quests.isCompleted('q05_12');
      riftMesh.visible = !sealed;
      this.surfaceGroup.add(riftMesh);
      const entry = { ...rc, mesh: riftMesh, sealed, baseY: y + 1.6 };
      this.surgeRifts.push(entry);

      this.interactables.push({
        id: rc.id,
        position: new THREE.Vector3(rc.x, y + 1.4, rc.z),
        radius: 4.4,
        label: 'Seal Erupting Drift Rift',
        sublabel: 'Hold the Outpost Surge',
        isAvailable: () => !this.inTrenchDive && !entry.sealed,
        onInteract: () => {
          this.surgeActive = true;
          entry.sealed = true;
          entry.mesh.visible = false;
          this.sfx?.playRepairHammer(riftMesh.position);
          this.spawnPulseRing(riftMesh.position, '#C8AEFF');
          this.quests.advance('q05_12', 1);
          if (this.quests.isCompleted('q05_12')) {
            this.surgeActive = false;
            this.sfx?.playWaygateSealUnlock();
            this.state.showToast('Outpost Surge held! Crosswind Outpost wards blaze bright gold!');
          }
        },
      });
    }

    // --- Q13: Align the Four Cardinal Seals on Grand Sanctum Plinths ---
    for (const cs of this.cardinalShards) {
      this.interactables.push({
        id: `q05_13_${cs.id}`,
        position: cs.homePos.clone().setY(this.getTerrainHeight(cs.x, cs.z) + 1.2),
        radius: 3.8,
        label: `Align ${cs.name}`,
        sublabel: `Place ${cs.seal} onto Grand Sanctum`,
        isAvailable: () => !this.inTrenchDive && !cs.aligned,
        onInteract: () => {
          cs.aligned = true;
          cs.shard.visible = true;
          cs.beam.visible = true;
          this.sfx?.playCompassPulse(cs.homePos);
          this.spawnPulseRing(cs.homePos, cs.color);
          this.quests.advance('q05_13', 1);
        },
      });
    }

    // --- Q14: Fifth Seal — The Sundered Compass (Grand Sanctum Finale + Replay!) ---
    this.interactables.push({
      id: 'q05_14_grand_sanctum_crown',
      position: new THREE.Vector3(0, 14.8, -14),
      radius: 5.5,
      get label() {
        return this._state.data.epilogueUnlocked
          ? 'Replay Grand Compass Finale'
          : 'Reassemble the Grand Compass';
      },
      _state: this.state,
      sublabel: 'Fifth Seal: True North (Requires 13/13 Reach Quests)',
      isAvailable: () => !this.inTrenchDive && !this.finale.active,
      onInteract: () => this._triggerGrandCompassFinale(),
    });
  }

  _createGlowBeacon(x, y, z, colorHex, parent = null) {
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    orb.position.set(x, y, z);
    (parent || this.surfaceGroup).add(orb);
    this.floatingItems.push({ mesh: orb, baseY: y, phase: x * 0.25 + z * 0.2 });
    return orb;
  }

  _startZipline(from, to) {
    this.ziplineRide.active = true;
    this.ziplineRide.t = 0;
    this.ziplineRide.from.copy(from);
    this.ziplineRide.to.copy(to);
    this.sfx?.playZiplineGlide();
  }

  updateZiplineRide(dt) {
    if (!this.ziplineRide.active) return null;
    this.ziplineRide.t += dt / 2.2;
    const clamped = Math.min(1, this.ziplineRide.t);
    const pos = new THREE.Vector3().lerpVectors(this.ziplineRide.from, this.ziplineRide.to, clamped);
    pos.y -= Math.sin(clamped * Math.PI) * 1.1; // realistic slight cable sag
    if (this.ziplineRide.t >= 1) {
      this.ziplineRide.active = false;
      pos.y = this.getWalkableHeight(pos.x, pos.z);
    }
    return pos;
  }

  _triggerGrandCompassFinale() {
    const isReplay = this.quests.isCompleted('q05_14');
    if (!isReplay && !this.quests.arePriorQuestsComplete(this.mapId)) {
      const prior = this.quests.getPriorCompletedCount(this.mapId);
      this.state.showToast(
        `Complete all 13 Convergent Reach quests first (${prior.done}/${prior.total}) to reassemble the Grand Compass!`
      );
      return;
    }

    // Ensure all 4 cardinal shards are visible for the dramatic 3D assembly
    for (const cs of this.cardinalShards) {
      cs.shard.visible = true;
      cs.beam.visible = true;
    }

    this.finale.active = true;
    this.finale.elapsed = 0;
    this.finale.isReplay = isReplay;
    this.sfx?.playGrandCompassFinale();
    this.spawnPulseRing(new THREE.Vector3(0, 14.5, -14), '#FFD15C');
    this.state.showToast('The Four Shards rise — Reassembling the Grand Compass!');
  }

  _finishGrandCompassFinale() {
    this.finale.active = false;
    this.epilogueBrightened = true;
    this._applyPostFinaleBrightWorld();

    if (!this.quests.isCompleted('q05_14')) {
      this.quests.complete('q05_14');
    }
    this.state.unlockEpilogue();

    this.onShowFinaleCredits?.({
      isReplay: this.finale.isReplay,
      totalCompleted: this.state.data.completedQuestIds.length,
      totalQuests: this.state.questsData.quests.length,
      totalShards: this.state.data.inventory.compassShards,
      wayfarer: this.state.getAvatar(),
    });
  }

  _applyPostFinaleBrightWorld() {
    // Lift the Drift Mists higher & brighter, clear horizon fog, warm sunlight!
    if (this._driftMistMat) {
      this._driftMistMat.color.set('#AEE8E2');
      this._driftMistMat.opacity = 0.14;
    }
    if (this.driftMistParticles) {
      this.driftMistParticles.material.color.set('#FFF1BA');
      this.driftMistParticles.material.opacity = 0.45;
    }
    if (!this.inTrenchDive) {
      this.gameScene.scene.background = new THREE.Color('#69C9DC');
      this.gameScene.scene.fog.color.set('#D2E6DF');
      this.gameScene.sunLight.color.set('#FFF0C8');
      this.gameScene.sunLight.intensity = 2.4;
    }
    if (this.compassCore) {
      this.compassCore.scale.setScalar(1.25);
    }
  }

  _handleQuestReplay(questId) {
    if (questId === 'q05_02' && this.merchant) {
      this.merchant.stampedStops.clear();
    } else if (questId === 'q05_03') {
      for (const a of this.ziplineAnchors) {
        a.repaired = false;
        a.spark.visible = true;
      }
      if (this.ziplineCable) this.ziplineCable.material.color.set('#6A7485');
    } else if (questId === 'q05_04') {
      this.herd.active = false;
      this.herd.pos.set(-14, this.getTerrainHeight(-14, 62), 62);
      for (const g of this.herd.gates) {
        g.passed = false;
        g.ring.visible = true;
      }
    } else if (questId === 'q05_07' && this.manta) {
      this.manta.stage = 0;
      this.manta.keyOrb.visible = true;
    } else if (questId === 'q05_12') {
      this.surgeActive = true;
      for (const r of this.surgeRifts) {
        r.sealed = false;
        r.mesh.visible = true;
      }
    } else if (questId === 'q05_13') {
      for (const c of this.cardinalShards) {
        c.aligned = false;
        c.shard.visible = false;
        c.beam.visible = false;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Skiff Control (Coastal Lagoon + Organic Drift Mist Redirect)
  // ---------------------------------------------------------------------------

  updateSkiffControl(dt, elapsed, input, mods = {}) {
    if (!this.skiff?.occupied) return;
    const speedMult = mods.skiffSpeedMult ?? 1.0;
    const turnMult = mods.skiffTurnRateMult ?? 1.0;
    const swayMult = mods.skiffWaveSwayMult ?? 1.0;

    const accel = input.moveY * (input.sprint ? 12.5 : 8.5) * speedMult;
    this.skiff.speed = THREE.MathUtils.lerp(this.skiff.speed, accel, 1 - Math.exp(-3.5 * dt));
    this.skiff.yaw -= input.moveX * 1.95 * turnMult * dt;

    const nx = this.skiff.position.x + Math.sin(this.skiff.yaw) * this.skiff.speed * dt;
    const nz = this.skiff.position.z + Math.cos(this.skiff.yaw) * this.skiff.speed * dt;

    // Keep skiff in lagoon water & softly redirect inward if sailing into the Drift Mist!
    const dist = Math.hypot(nx, nz);
    if (dist > this.driftSoftRadius) {
      const inwardYaw = Math.atan2(-nx, -nz);
      this.skiff.yaw = THREE.MathUtils.lerp(this.skiff.yaw, inwardYaw, Math.min(1, dt * 3.5));
      this.skiff.position.x = (nx / dist) * (this.driftSoftRadius - 0.6);
      this.skiff.position.z = (nz / dist) * (this.driftSoftRadius - 0.6);
      this._triggerDriftBoundaryCue(this.skiff.position.clone());
    } else if (this.getTerrainHeight(nx, nz) < -0.22) {
      this.skiff.position.x = nx;
      this.skiff.position.z = nz;
    } else {
      this.skiff.speed *= 0.4;
    }

    this.skiff.position.y = this.waterLevel + Math.sin(elapsed * 2.2) * 0.09 * swayMult;
    this.skiff.mesh.rotation.y = this.skiff.yaw;
    this.skiff.mesh.rotation.z = Math.sin(elapsed * 1.9) * 0.04 * swayMult;
  }

  tryDisembarkSkiff() {
    if (!this.skiff?.occupied) return null;
    const shores = [
      new THREE.Vector3(-34, 1.5, 10),
      new THREE.Vector3(-44, 1.7, 14),
      new THREE.Vector3(-62, 1.7, -8),
      new THREE.Vector3(-54, 1.7, 34),
      new THREE.Vector3(-72, 4.6, -15),
    ];
    let best = shores[0];
    let bestD = Infinity;
    for (const s of shores) {
      const d = s.distanceTo(this.skiff.position);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (bestD > 16) {
      this.state.showToast('Sail closer to the Bamboo Pier or a sandy Coral Islet to disembark!');
      return null;
    }
    this.skiff.occupied = false;
    this.state.runtime.isSailing = false;
    this.sfx?.playLand('sand');
    return best.clone();
  }

  // ---------------------------------------------------------------------------
  // 4. Interaction Lookup, Objective Compass Tracking & Frame Update
  // ---------------------------------------------------------------------------

  findNearestInteractable(playerPos) {
    let best = null;
    let bestDist = Infinity;
    for (const it of this.interactables) {
      if (it.isAvailable && !it.isAvailable()) continue;
      const d = playerPos.distanceTo(it.position);
      if (d <= it.radius && d < bestDist) {
        best = it;
        bestDist = d;
      }
    }
    return best;
  }

  getTrackedObjectivePosition() {
    const active = this.state.getActiveQuest();
    if (!active || this.quests.isCompleted(active.id)) return null;
    const map = {
      q05_01: () => {
        const nextWs = REACH_WAYSTONES.find((w) => !w.alwaysActive && !this.state.data.activatedWaystones.includes(w.id));
        return nextWs ? new THREE.Vector3(nextWs.x, 8, nextWs.z) : new THREE.Vector3(0, 10, 6);
      },
      q05_02: () => this.merchant?.rig.position.clone() || new THREE.Vector3(8, 6.5, 50),
      q05_03: () => {
        const a = this.ziplineAnchors.find((z) => !z.repaired);
        return a ? a.mesh.position.clone() : new THREE.Vector3(20, 12, 2);
      },
      q05_04: () => {
        const g = this.herd.gates.find((x) => !x.passed);
        return g ? g.pos.clone() : this.herd.pos.clone();
      },
      q05_05: () => this._firstAvailablePos(['cour_1', 'cour_2', 'cour_3', 'cour_4']),
      q05_06: () => this._firstAvailablePos(['q05_06_lore_01', 'q05_06_lore_02', 'q05_06_lore_03', 'q05_06_lore_04', 'q05_06_lore_05'], new THREE.Vector3(0, 2.5, -56)),
      q05_07: () => (this.inTrenchDive ? this.manta?.mesh.position.clone() : new THREE.Vector3(0, 2.5, -56)),
      q05_08: () => this._firstAvailablePos(['scav_crate_1', 'scav_crate_2', 'scav_crate_3'], new THREE.Vector3(-39, 1, 8)),
      q05_09: () => this._firstAvailablePos(['hb_hearth', 'hb_gale', 'hb_tide', 'hb_abyss'], new THREE.Vector3(0, 2.5, -56)),
      q05_10: () => this._firstAvailablePos(['spec_hare', 'spec_fox', 'spec_crab', 'spec_turtle', 'spec_jelly'], new THREE.Vector3(0, 2.5, -56)),
      q05_11: () => this._firstAvailablePos(['shrine_hearth', 'shrine_crag', 'shrine_lagoon', 'shrine_trench'], new THREE.Vector3(0, 2.5, -56)),
      q05_12: () => this._firstAvailablePos(['rift_1', 'rift_2', 'rift_3', 'rift_4', 'rift_5']),
      q05_13: () => this._firstAvailablePos(['q05_13_plinth_south', 'q05_13_plinth_east', 'q05_13_plinth_west', 'q05_13_plinth_north']),
      q05_14: () => new THREE.Vector3(0, 15, -14),
    };
    return map[active.id]?.() || new THREE.Vector3(0, 14, -14);
  }

  _firstAvailablePos(ids, fallback = null) {
    for (const id of ids) {
      const it = this.interactables.find((x) => x.id === id);
      if (it && (!it.isAvailable || it.isAvailable())) return it.position.clone();
    }
    return fallback || new THREE.Vector3(0, 12, -14);
  }

  spawnPulseRing(pos, colorHex = '#FFD15C') {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.72, 16),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.3, pos.z);
    (this.inTrenchDive ? this.trenchGroup : this.surfaceGroup).add(ring);
    this.pulseRings.push({ mesh: ring, age: 0, maxAge: 1.25 });
  }

  applyQuality(cfg) {
    this._qualityConfig = { ...this._qualityConfig, ...(cfg || {}) };
    const ratio = this._qualityConfig.foliageRatio ?? 1.0;
    this.foliageEntries.forEach((f, idx) => {
      f.mesh.visible = idx / Math.max(1, this.foliageEntries.length) <= ratio;
    });
    if (this.driftMistParticles) {
      this.driftMistParticles.visible = (this._qualityConfig.particleRatio ?? 1.0) > 0.25;
    }
  }

  update(dt, elapsed, playerPos, hooks = {}) {
    if (this._driftWhisperCooldown > 0) this._driftWhisperCooldown -= dt;

    // Handle pending teleport from Diving Bell or Waystone Fast Travel
    if (this._pendingPlayerTeleport && hooks.onTeleportPlayer) {
      hooks.onTeleportPlayer(this._pendingPlayerTeleport);
      this._pendingPlayerTeleport = null;
    }

    // 1. Live 3D Grand Compass Shard-Assembly Finale Sequence!
    if (this.finale.active) {
      this.finale.elapsed += dt;
      const t = Math.min(1, this.finale.elapsed / this.finale.duration);
      const ease = t * t * (3 - 2 * t);

      // Orbit cinematic camera smoothly around Grand Sanctum
      const camAng = -Math.PI / 2 + ease * Math.PI * 1.45;
      const camRad = THREE.MathUtils.lerp(18, 12.5, ease);
      this.finale.cameraPos.set(
        Math.cos(camAng) * camRad,
        17.5 + Math.sin(ease * Math.PI) * 5.2,
        -14 + Math.sin(camAng) * camRad
      );

      // Spiral 4 Cardinal Shards upward into the rising Grand Compass Core
      for (let i = 0; i < this.cardinalShards.length; i++) {
        const cs = this.cardinalShards[i];
        const ang = (i / 4) * Math.PI * 2 + ease * Math.PI * 3.5;
        const rad = THREE.MathUtils.lerp(7.0, 2.35, ease);
        const y = THREE.MathUtils.lerp(15.8, 19.8, ease);
        cs.shard.position.set(Math.cos(ang) * rad, y, -14 + Math.sin(ang) * rad);
        cs.shard.rotation.y += dt * 4.5;
      }

      if (this.compassCore) {
        this.compassCore.scale.setScalar(THREE.MathUtils.lerp(0.55, 1.38, ease));
        this.compassCore.rotation.y += dt * (2.0 + ease * 5.5);
      }

      // Gradually lift & brighten Drift Mist curtain live during climax!
      for (const dp of this.driftMistPanels) {
        dp.mesh.position.y = THREE.MathUtils.lerp(11, 24, ease);
      }
      if (this._driftMistMat) {
        this._driftMistMat.opacity = THREE.MathUtils.lerp(0.34, 0.14, ease);
      }

      if (this.finale.elapsed >= this.finale.duration) {
        // Restore cardinal shard decorative hover positions
        for (const cs of this.cardinalShards) cs.shard.position.copy(cs.homePos);
        this._finishGrandCompassFinale();
      }
      return;
    }

    // 2. Ambient animations (NPCs, floating items, compass core, drift mist, foliage sway)
    for (const npc of this.npcEntries) {
      npc.mixer.update(dt);
      const m = this.quests.getNpcMarker(npc.id, this.mapId);
      npc.marker.visible = Boolean(m) && !this.inTrenchDive;
      if (m) {
        npc.marker.material.map = m === '!' ? this._markerTexExclaim : this._markerTexQuestion;
        npc.marker.position.y = npc.baseY + Math.sin(elapsed * 3.2) * 0.14;
      }
    }

    if (this.compassCore) {
      this.compassCore.userData.outerRing.rotation.z = elapsed * 0.55;
      this.compassCore.userData.innerRing.rotation.x = elapsed * 0.85;
      this.compassCore.userData.starCore.rotation.y = elapsed * 1.1;
    }

    for (const fi of this.floatingItems) {
      if (!fi.mesh.visible) continue;
      fi.mesh.position.y = fi.baseY + Math.sin(elapsed * 2.4 + fi.phase) * 0.18;
      fi.mesh.rotation.y += dt * 1.1;
    }

    if (this._qualityConfig.foliageWindSway) {
      for (const f of this.foliageEntries) {
        if (!f.mesh.visible) continue;
        f.mesh.rotation.z = Math.sin(elapsed * 1.2 + f.phase) * 0.025;
      }
    }

    // Swirling Drift Mist perimeter particles & curtains
    for (const dp of this.driftMistPanels) {
      const baseH = this.epilogueBrightened ? 24 : 11;
      dp.mesh.position.y = baseH + Math.sin(elapsed * 0.65 + dp.phase) * 1.8;
    }
    if (this.driftMistParticles?.visible) {
      const posAttr = this.driftMistParticles.geometry.attributes.position;
      const meta = this.driftMistParticles.userData.meta;
      for (let i = 0; i < meta.length; i++) {
        meta[i].ang += meta[i].spd * dt;
        const yOff = this.epilogueBrightened ? 11 : 0;
        posAttr.setXYZ(
          i,
          Math.cos(meta[i].ang) * meta[i].rad,
          meta[i].y + yOff + Math.sin(elapsed + i) * 0.6,
          Math.sin(meta[i].ang) * meta[i].rad
        );
      }
      posAttr.needsUpdate = true;
    }

    // 3. Wandering Merchant Pip + Pack Mule patrol
    if (this.merchant && !this.inTrenchDive) {
      this.merchant.mixer.update(dt);
      const target = this.merchant.stops[this.merchant.targetStop];
      const dx = target.x - this.merchant.rig.position.x;
      const dz = target.z - this.merchant.rig.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.2) {
        const step = Math.min(dist, 3.1 * dt);
        this.merchant.rig.position.x += (dx / dist) * step;
        this.merchant.rig.position.z += (dz / dist) * step;
        this.merchant.rig.position.y = this.getTerrainHeight(this.merchant.rig.position.x, this.merchant.rig.position.z) - 0.025;
        this.merchant.rig.rotation.y = Math.atan2(dx, dz);
      }
      const mx = this.merchant.rig.position.x - Math.sin(this.merchant.rig.rotation.y) * 2.1;
      const mz = this.merchant.rig.position.z - Math.cos(this.merchant.rig.rotation.y) * 2.1;
      this.merchant.mule.position.x = THREE.MathUtils.lerp(this.merchant.mule.position.x, mx, Math.min(1, dt * 3));
      this.merchant.mule.position.z = THREE.MathUtils.lerp(this.merchant.mule.position.z, mz, Math.min(1, dt * 3));
      this.merchant.mule.position.y = this.getTerrainHeight(this.merchant.mule.position.x, this.merchant.mule.position.z);
      this.merchant.mule.rotation.y = this.merchant.rig.rotation.y;
    }

    // 4. Mixed Herd Migration AI (follows player through 4 pasture gates)
    if (this.herd.active && !this.inTrenchDive && !this.quests.isCompleted('q05_04')) {
      const dx = playerPos.x - this.herd.pos.x;
      const dz = playerPos.z - this.herd.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 3.2 && d < 24) {
        const spd = Math.min(d - 2.6, 5.2 * dt);
        this.herd.pos.x += (dx / d) * spd;
        this.herd.pos.z += (dz / d) * spd;
        this.herd.pos.y = this.getTerrainHeight(this.herd.pos.x, this.herd.pos.z);
        const yaw = Math.atan2(dx, dz);
        for (const m of this.herd.members) {
          const tx = this.herd.pos.x + m.ox;
          const tz = this.herd.pos.z + m.oz;
          m.mesh.position.x = THREE.MathUtils.lerp(m.mesh.position.x, tx, Math.min(1, dt * 4));
          m.mesh.position.z = THREE.MathUtils.lerp(m.mesh.position.z, tz, Math.min(1, dt * 4));
          m.mesh.position.y = this.getTerrainHeight(m.mesh.position.x, m.mesh.position.z);
          m.mesh.rotation.y = yaw;
        }
      }
      for (const gate of this.herd.gates) {
        if (gate.passed) continue;
        if (this.herd.pos.distanceTo(gate.pos) < 5.5) {
          gate.passed = true;
          gate.ring.visible = false;
          this.sfx?.playWildlifeCall('bark', gate.pos);
          this.spawnPulseRing(gate.pos, '#B2F27A');
          this.quests.advance('q05_04', 1);
          if (this.quests.isCompleted('q05_04')) this.herd.active = false;
        }
      }
    }

    // 5. Scavenger Skiffs Patrol & Stealth Detection Cone (Quest 8)
    const aggroMult = this.state.getAvatar()?.perk?.modifiers?.wildlifeAggroRadiusMult ?? 1.0;
    for (const sc of this.scavengerSkiffs) {
      if (sc.cooldown > 0) sc.cooldown -= dt;
      const a = elapsed * sc.spd + sc.phase;
      const nx = sc.cx + Math.cos(a) * sc.rx;
      const nz = sc.cz + Math.sin(a) * sc.rz;
      const vx = -Math.sin(a) * sc.rx * sc.spd;
      const vz = Math.cos(a) * sc.rz * sc.spd;
      sc.mesh.position.set(nx, this.waterLevel + 0.08, nz);
      sc.mesh.rotation.y = Math.atan2(vx, vz);

      if (this.skiff?.occupied && !this.quests.isCompleted('q05_08') && sc.cooldown <= 0) {
        const toPlayer = new THREE.Vector3(playerPos.x - nx, 0, playerPos.z - nz);
        const dist = toPlayer.length();
        const fwd = new THREE.Vector3(Math.sin(sc.mesh.rotation.y), 0, Math.cos(sc.mesh.rotation.y));
        const coneDist = 11.5 * (0.75 + 0.25 * aggroMult);
        if (dist > 0.5 && dist < coneDist && fwd.dot(toPlayer.normalize()) > 0.82) {
          sc.cooldown = 3.0;
          this.skiff.position.copy(this.skiff.homePos);
          this.skiff.speed = 0;
          this.sfx?.playWildlifeCall('ram_grunt', sc.mesh.position);
          this.state.showToast('Spotted by a Scavenger Skiff searchlight! Returned safely to Lagoon Pier.');
        }
      }
    }

    // 6. Outpost Surge Drift Rifts animation
    for (const r of this.surgeRifts) {
      if (!r.mesh.visible) continue;
      r.mesh.rotation.y += dt * 2.4;
      r.mesh.rotation.x += dt * 1.1;
      r.mesh.position.y = r.baseY + Math.sin(elapsed * 4.0 + r.x) * 0.25;
    }

    // 7. Sunken Trench Shelf: Oxygen Drain/Vent Refill + Luminous Manta Ray Glide + Bubbles
    if (this.inTrenchDive) {
      const av = this.state.getAvatar();
      const mods = av?.perk?.modifiers || {};
      const maxO2 = av?.baseStats?.maxOxygenSeconds || 45;
      const inVent = this.trenchAirPockets.some((v) => playerPos.distanceTo(v.pos) < v.radius);
      let o2 = this.state.runtime.oxygen ?? maxO2;
      if (inVent) {
        o2 = Math.min(maxO2, o2 + 19 * (mods.ventO2RefillSpeedMult ?? 1.0) * dt);
      } else {
        o2 = Math.max(0, o2 - 1.0 * dt);
      }
      this.state.runtime.oxygen = o2;
      this.state.runtime.maxOxygen = maxO2;
      if (o2 <= 0.1) {
        this.state.runtime.oxygen = maxO2;
        this.state.showToast('Oxygen depleted! Buoyancy tether lifted you safely to the Diving Bell air pocket.');
        hooks.onOxygenRespawn?.(new THREE.Vector3(0, -16.5, -56));
      }

      if (this.manta) {
        const perch = this.manta.perches[Math.min(2, this.manta.stage)];
        const tx = perch.x + Math.cos(elapsed * 0.85) * 4.5;
        const ty = perch.y + Math.sin(elapsed * 1.4) * 1.1;
        const tz = perch.z + Math.sin(elapsed * 0.85) * 4.5;
        const dx = tx - this.manta.mesh.position.x;
        const dz = tz - this.manta.mesh.position.z;
        this.manta.mesh.position.lerp(new THREE.Vector3(tx, ty, tz), Math.min(1, dt * 2.2));
        this.manta.mesh.rotation.y = Math.atan2(dx, dz);
      }

      if (this.trenchBubbles) {
        const bp = this.trenchBubbles.geometry.attributes.position;
        for (let i = 0; i < bp.count; i++) {
          let by = bp.getY(i) + dt * 1.6;
          if (by > -2.5) by = -24.5;
          bp.setY(i, by);
        }
        bp.needsUpdate = true;
      }
    }

    // 8. Expanding Pulse Rings
    for (let i = this.pulseRings.length - 1; i >= 0; i--) {
      const pr = this.pulseRings[i];
      pr.age += dt;
      const t = pr.age / pr.maxAge;
      pr.mesh.scale.setScalar(1 + t * 9.5);
      pr.mesh.material.opacity = Math.max(0, (1 - t) * 0.9);
      if (pr.age >= pr.maxAge) {
        pr.mesh.parent?.remove(pr.mesh);
        pr.mesh.geometry.dispose();
        pr.mesh.material.dispose();
        this.pulseRings.splice(i, 1);
      }
    }
  }

  dispose() {
    this._unsubReplay?.();
    this.scene.remove(this.root);
    this.root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this._markerTexExclaim.dispose();
    this._markerTexQuestion.dispose();
  }
}
