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
  ctx.fillStyle = symbol === '!' ? '#66FFF0' : '#FFB85C';
  ctx.strokeStyle = '#061B3A';
  ctx.lineWidth = 7;
  ctx.fillRect(-26, -26, 52, 52);
  ctx.strokeRect(-26, -26, 52, 52);
  ctx.restore();
  ctx.fillStyle = '#061B3A';
  ctx.font = '900 44px Trebuchet MS, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 48, 51);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Complete Playable Map 4 — The Abyssal Shelf (Under Oceans, Hard, 12 Quests).
 * Features:
 *   - Full 3D submerged low-poly ocean trench with overhead caustic shafts & pelagic fog
 *   - Oxygen gauge draining underwater & refilling at Diving Bell Haven, Underwater Dome & Thermal Vents
 *   - Dimmable Headlamp stealth against patrolling Deep-Trench Anglerfish
 *   - Bioluminescent Giant Kelp & Jellyfish guide trails
 *   - Alternating Canyon Jetstream currents pushing player through slalom rings
 *   - Giant Clam rhythmic open/close harvest cycles
 *   - Underwater Habitat Dome micro-leak repair
 *   - Interactive Rotating Brass Astrolabe Puzzle in the Abyssal Sanctum
 *   - Fourth Seal: Trench Vault awarding Abyss Shard & unlocking Map 5 (The Convergent Reach)
 */
export class AbyssalShelfMap {
  constructor(
    gameScene,
    state,
    questEngine,
    { sfx, ambience, onOpenAstrolabePuzzle, onSealCeremony } = {}
  ) {
    this.mapId = 'map_04_abyssal_shelf';
    this.isUnderwaterMap = true;
    this.gameScene = gameScene;
    this.scene = gameScene.scene;
    this.state = state;
    this.quests = questEngine;
    this.sfx = sfx || null;
    this.ambience = ambience || null;
    this.onOpenAstrolabePuzzle = onOpenAstrolabePuzzle || null;
    this.onSealCeremony = onSealCeremony || null;

    this.root = new THREE.Group();
    this.root.name = 'Map04_AbyssalShelf';
    this.scene.add(this.root);

    this.waterLevel = 0.0;
    this.ceilingY = -2.2;
    this.worldHalfSize = 74;
    this.spawnPoint = new THREE.Vector3(0, -10.5, 42);

    this.collision = new WorldCollision((x, z) => this.getTerrainHeight(x, z));

    // Dynamic world state
    this.foliageEntries = [];
    this.npcEntries = [];
    this.interactables = [];
    this.floatingItems = [];
    this.pulseRings = [];
    this.spatialAudioEmitters = [];

    // Signature underwater mechanics
    this.airPockets = []; // { pos, radius }
    this.clams = []; // { id, mesh, glowOrb, phase, isOpen, harvested }
    this.anglerfish = []; // { mesh, cx, cz, alt, radius, phase, cooldown }
    this.jellyfish = [];
    this.mantas = [];
    this.whaleCalf = null;
    this.jetstreamRings = [];
    this.jetstreamActive = true;
    this.astrolabeRings = [];
    this.sealAnimation = null;

    this._wildlifeCallTimer = 7.0;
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
    this._buildSeabedTerrain();
    this._buildCausticCeiling();
    this._buildBubbleParticles();
  }

  /**
   * Stepped submerged limestone shelf sloping from Diving Bell Haven (z=+42, y=-13m)
   * down into the deep Trench Vault canyon (z=-48, y=-25m).
   */
  getTerrainHeight(x, z) {
    if (this.grounder) return this.grounder.sampleHeight(x, z);
    return this._analyticalTerrainHeight(x, z);
  }

  sampleGroundNormalY(x, z) {
    return this.grounder ? this.grounder.sampleSurface(x, z, this._surfScratch).normalY : 1;
  }

  _analyticalTerrainHeight(x, z) {
    const southToNorth = THREE.MathUtils.clamp((48 - z) / 96, 0, 1);
    let h = -12.5 - southToNorth * 12.5;
    h += Math.sin(x * 0.07) * 1.4 + Math.cos(z * 0.08) * 1.2;

    const flatten = (lx, lz, targetH, innerR, outerR) => {
      const d = Math.hypot(x - lx, z - lz);
      if (d < outerR) {
        const t = THREE.MathUtils.smoothstep(d, innerR, outerR);
        h = THREE.MathUtils.lerp(targetH, h, t);
      }
    };

    flatten(0, 42, -13.0, 8, 16);     // Diving Bell Haven & Underwater Dome
    flatten(26, 16, -15.5, 7, 14);    // Eastern Coral Clam Shelf
    flatten(-26, 10, -17.5, 7, 14);   // Western Sunken Colonnade
    flatten(24, -14, -18.5, 7, 14);   // Giant Kelp Forest
    flatten(-28, -20, -21.5, 7, 14);  // Anglerfish Deep Trench
    flatten(0, -34, -22.5, 7, 14);    // Abyssal Sanctum & Brass Astrolabe
    flatten(0, -48, -24.5, 7, 15);    // Trench Vault Waygate

    // Steep basalt perimeter walls enclosing the ocean shelf
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));
    if (edgeDist > 58) {
      const et = (edgeDist - 58) / 16;
      h += et * et * 18.0;
    }

    return h;
  }

  getWalkableHeight(x, z) {
    return this.getTerrainHeight(x, z);
  }

  resolveHorizontalMovement(prevX, prevZ, nextX, nextZ, radius = 0.45) {
    return this.collision.resolveMovement(prevX, prevZ, nextX, nextZ, radius, this.worldHalfSize - 4);
  }

  getSurfaceType() {
    return 'underwater';
  }

  getSpatialAudioEmitters() {
    return this.spatialAudioEmitters;
  }

  /**
   * Returns 3D swim current force vector when player swims inside the Alternating Jetstream Canyon.
   */
  getCurrentForce(playerPos) {
    if (!this.jetstreamActive || !playerPos) return null;
    // Jetstream corridor runs north along x ≈ +6..+18, z = +10..-34
    if (playerPos.x > 6 && playerPos.x < 18 && playerPos.z < 12 && playerPos.z > -36 && playerPos.y > -23 && playerPos.y < -11) {
      return new THREE.Vector3(0, 0, -6.5);
    }
    return null;
  }

  _buildSeabedTerrain() {
    const size = 166;
    const segs = 70;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let z = pos.getZ(i);
      if (Math.abs(x) < size * 0.48 && Math.abs(z) < size * 0.48) {
        x += Math.sin(x * 1.17 + z * 0.79) * 0.4;
        z += Math.cos(x * 0.83 - z * 1.07) * 0.4;
      }
      pos.setXYZ(i, x, this.getTerrainHeight(x, z), z);
    }

    const flatGeo = geo.toNonIndexed();
    geo.dispose();
    flatGeo.computeVertexNormals();

    const fPos = flatGeo.attributes.position;
    const fNorm = flatGeo.attributes.normal;
    const colors = new Float32Array(fPos.count * 3);

    const cSilt = new THREE.Color('#88B8B0');
    const cRuinTeal = new THREE.Color('#4A7C85');
    const cBasalt = new THREE.Color('#193A57');
    const cTrench = new THREE.Color('#0B2245');
    const tmp = new THREE.Color();

    for (let i = 0; i < fPos.count; i += 3) {
      const cy = (fPos.getY(i) + fPos.getY(i + 1) + fPos.getY(i + 2)) / 3;
      const ny = fNorm.getY(i);
      if (ny < 0.78) tmp.copy(cBasalt);
      else if (cy > -16.5) tmp.copy(cSilt);
      else if (cy > -21.5) tmp.copy(cRuinTeal);
      else tmp.copy(cTrench);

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
      roughness: 0.92,
      metalness: 0.0,
    });
    this.terrainMesh = new THREE.Mesh(flatGeo, mat);
    this.terrainMesh.receiveShadow = true;
    this.root.add(this.terrainMesh);
    this.grounder = new TerrainGrounder(this.terrainMesh, (x, z) => this._analyticalTerrainHeight(x, z));
  }

  _buildCausticCeiling() {
    // Shimmering aqua ocean surface viewed from below + translucent caustic shafts
    const ceilGeo = new THREE.PlaneGeometry(210, 210, 28, 28);
    ceilGeo.rotateX(Math.PI / 2);
    const ceilMat = new THREE.MeshBasicMaterial({
      color: '#5FD4CF',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    });
    this.causticCeiling = new THREE.Mesh(ceilGeo, ceilMat);
    this.causticCeiling.position.y = -0.8;
    this.root.add(this.causticCeiling);

    this.causticShafts = new THREE.Group();
    const shaftMat = new THREE.MeshBasicMaterial({
      color: '#66FFF0',
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const [sx, sz] of [[0, 34], [22, 14], [-22, 8], [18, -14], [0, -34]]) {
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 6.2, 22, 7, 1, true), shaftMat);
      cone.position.set(sx, -11, sz);
      cone.rotation.z = 0.14;
      this.causticShafts.add(cone);
    }
    this.root.add(this.causticShafts);
  }

  _buildBubbleParticles() {
    this.maxParticles = 280;
    const pGeo = new THREE.IcosahedronGeometry(0.11, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: '#66FFF0', transparent: true, opacity: 0.72 });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.frustumCulled = false;

    this._particleData = [];
    for (let i = 0; i < this.maxParticles; i++) {
      this._particleData.push({
        x: ((i * 23.7) % 128) - 64,
        z: ((i * 29.1) % 128) - 64,
        yBase: -26 + (i % 16),
        riseSpd: 1.1 + (i % 6) * 0.35,
        phase: i * 0.7,
        sc: 0.55 + (i % 4) * 0.25,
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
      { rotY = 0, scale = 1, yOffset = 0, castShadow = true, isFoliage = false, sway = 0.04, highOnly = false, colliderCircle = 0 } = {}
    ) => {
      const obj = await assets.cloneStaticModel(path, { castShadow, receiveShadow: true });
      const y = this.getTerrainHeight(x, z) + yOffset;
      obj.position.set(x, y, z);
      obj.rotation.y = rotY;
      obj.scale.setScalar(scale);
      this.root.add(obj);
      if (colliderCircle > 0) this.collision.addCircle(x, z, colliderCircle);
      if (isFoliage) {
        this.foliageEntries.push({
          obj,
          sway,
          baseRotZ: obj.rotation.z,
          baseRotX: obj.rotation.x,
          phase: x * 0.27 + z * 0.31,
          highOnly,
        });
      }
      return obj;
    };

    // =========================================================================
    // 1. DIVING BELL HAVEN & UNDERWATER GLASS HABITAT DOME (AIR POCKETS!)
    // =========================================================================
    const bell = await place('/assets/models/structures/diving_bell.glb', 0, 44, { rotY: 0.2, colliderCircle: 1.8 });
    this.airPockets.push({ pos: bell.position.clone().add(new THREE.Vector3(0, 2, 0)), radius: 8.5 });

    const dome = await place('/assets/models/structures/underwater_dome.glb', -10, 38, { rotY: 0.6, colliderCircle: 4.4 });
    this.airPockets.push({ pos: dome.position.clone().add(new THREE.Vector3(0, 2.5, 0)), radius: 10.0 });
    const domeLight = new THREE.PointLight('#66FFF0', 4.0, 24, 1.5);
    domeLight.position.set(0, 4.5, 0);
    dome.add(domeLight);

    // =========================================================================
    // 2. ALL 12 ABYSSAL SHELF QUESTS
    // =========================================================================

    // --- QUEST 1: First Breath Below (4 Glowing Thermal O2 Bubble Vents!) ---
    const ventCoords = [
      ['q04_01_v1', 8, 28],
      ['q04_01_v2', -16, 20],
      ['q04_01_v3', 18, -2],
      ['q04_01_v4', -14, -24],
    ];
    const taggedVents = new Set();
    for (const [id, vx, vz] of ventCoords) {
      const vy = this.getTerrainHeight(vx, vz);
      const chimney = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 1.25, 1.8, 6),
        new THREE.MeshStandardMaterial({ color: '#193A57', flatShading: true, roughness: 0.92 })
      );
      chimney.position.set(vx, vy + 0.85, vz);
      this.root.add(chimney);

      const plume = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.85, 7.5, 6, 1, true),
        new THREE.MeshBasicMaterial({ color: '#66FFF0', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
      );
      plume.position.set(vx, vy + 4.8, vz);
      this.root.add(plume);

      const ventPos = new THREE.Vector3(vx, vy + 2.5, vz);
      this.airPockets.push({ pos: ventPos, radius: 6.2 });
      this.spatialAudioEmitters.push({ type: 'thermal_vent', position: ventPos });

      this.interactables.push({
        id,
        questId: 'q04_01',
        position: ventPos,
        radius: 4.5,
        label: 'Tag Thermal O2 Vent',
        sublabel: 'Refills Oxygen Gauge automatically nearby',
        isActive: () => !taggedVents.has(id) && !this.quests.isCompleted('q04_01'),
        onInteract: () => {
          taggedVents.add(id);
          this.sfx?.playCollectible(ventPos);
          this.spawnPulseRing(ventPos.clone(), '#66FFF0');
          this.quests.advance('q04_01', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }
    // Bonus Sanctum vent right next to Astrolabe so player never suffocates during puzzle
    const sanctumVentPos = new THREE.Vector3(5, this.getTerrainHeight(5, -34) + 2.5, -34);
    this.airPockets.push({ pos: sanctumVentPos, radius: 8.5 });
    this.spatialAudioEmitters.push({ type: 'thermal_vent', position: sanctumVentPos });

    // --- QUEST 2: Jellyfish Guide Trail (4 Glowing Cyan Rings + Pulsing Jellyfish!) ---
    const trailPoints = [
      ['q04_02_j1', 10, 20, -11.5],
      ['q04_02_j2', 16, 6, -13.0],
      ['q04_02_j3', 18, -8, -14.5],
      ['q04_02_j4', 10, -24, -17.5],
    ];
    const doneTrail = new Set();
    for (let i = 0; i < trailPoints.length; i++) {
      const [id, jx, jz, jy] = trailPoints[i];
      const jf = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_jellyfish.glb', { castShadow: false });
      jf.position.set(jx + 2.2, jy + 1.4, jz);
      jf.scale.setScalar(1.3);
      this.root.add(jf);
      this.jellyfish.push({ mesh: jf, baseY: jy + 1.4, phase: i * 1.5 });

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.16, 5, 10),
        new THREE.MeshBasicMaterial({ color: '#66FFF0', transparent: true, opacity: 0.78 })
      );
      ring.position.set(jx, jy, jz);
      this.root.add(ring);

      this.interactables.push({
        id,
        questId: 'q04_02',
        position: ring.position,
        radius: 4.2,
        label: 'Swim Through Jellyfish Guide Ring',
        sublabel: 'Quest: Jellyfish Guide Trail',
        isActive: () => !doneTrail.has(id) && !this.quests.isCompleted('q04_02'),
        onInteract: () => {
          doneTrail.add(id);
          ring.material.color.set('#FFD15C');
          this.sfx?.playCollectible(ring.position);
          this.quests.advance('q04_02', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 3: Outpost Micro-Leak Repair (4 Bubbling Bronze Seams around Underwater Dome!) ---
    const leakOffsets = [
      ['q04_03_l1', 4.6, 0.0],
      ['q04_03_l2', -4.6, 0.0],
      ['q04_03_l3', 0.0, 4.6],
      ['q04_03_l4', 0.0, -4.6],
    ];
    const fixedLeaks = new Set();
    for (const [id, ox, oz] of leakOffsets) {
      const lp = dome.position.clone().add(new THREE.Vector3(ox, 2.2, oz));
      const bubbleTag = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshBasicMaterial({ color: '#FFB85C' })
      );
      bubbleTag.position.copy(lp);
      this.root.add(bubbleTag);
      this.interactables.push({
        id,
        questId: 'q04_03',
        position: lp,
        radius: 3.4,
        label: 'Seal Dome Micro-Leak',
        sublabel: 'Bolt pressure patch onto bronze rib',
        isActive: () => !fixedLeaks.has(id) && !this.quests.isCompleted('q04_03'),
        onInteract: () => {
          fixedLeaks.add(id);
          bubbleTag.visible = false;
          this.sfx?.playRepairHammer(lp);
          this.spawnPulseRing(lp.clone(), '#66FFF0');
          this.quests.advance('q04_03', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 4: Clams of the Coral Shelf (4 Giant Clams with Open/Close Cycles!) ---
    const clamCoords = [
      ['q04_04_c1', 22, 18],
      ['q04_04_c2', 30, 14],
      ['q04_04_c3', 28, 22],
      ['q04_04_c4', 24, 9],
    ];
    for (let i = 0; i < clamCoords.length; i++) {
      const [id, cx, cz] = clamCoords[i];
      const cm = await place('/assets/models/wildlife/wildlife_giant_clam.glb', cx, cz, { scale: 1.25, rotY: i * 1.1 });
      const entry = {
        id,
        mesh: cm,
        phase: i * 1.8,
        isOpen: true,
        harvested: this.quests.isCompleted('q04_04'),
      };
      this.clams.push(entry);
      this.interactables.push({
        id,
        questId: 'q04_04',
        position: cm.position.clone().add(new THREE.Vector3(0, 1.2, 0)),
        radius: 3.6,
        label: () => (entry.isOpen ? 'Harvest Giant Clam Pearl (OPEN)' : 'Giant Clam Closing — Wait!'),
        sublabel: 'Time the open/close shell cycle',
        isActive: () => !entry.harvested && !this.quests.isCompleted('q04_04'),
        onInteract: () => {
          if (!entry.isOpen) {
            this.sfx?.playFootstep('water_shallow');
            this.state.showToast('Clam snapped shut! Wait a moment until its glowing shell opens wide.');
            return;
          }
          entry.harvested = true;
          this.sfx?.playCollectible(cm.position);
          this.spawnPulseRing(cm.position.clone().add(new THREE.Vector3(0, 0.8, 0)), '#FFF7E6');
          this.quests.advance('q04_04', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 5: Dim the Lamp — Anglerfish Trench Stealth (3 Anglerfish + 3 Sunken Logs!) ---
    const anglerSpecs = [
      { cx: -26, cz: -14, alt: -18.0, radius: 6.5, phase: 0.0 },
      { cx: -32, cz: -22, alt: -19.5, radius: 6.0, phase: 2.1 },
      { cx: -22, cz: -28, alt: -20.5, radius: 5.5, phase: 4.2 },
    ];
    for (const as of anglerSpecs) {
      const am = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_anglerfish.glb');
      am.scale.setScalar(1.45);
      const lureGlow = new THREE.PointLight('#FFB85C', 2.8, 12, 1.6);
      lureGlow.position.set(0, 0.8, 0.9);
      am.add(lureGlow);
      this.root.add(am);
      this.anglerfish.push({ ...as, mesh: am, cooldown: 0 });
    }

    const trenchLogs = [
      ['q04_05_t1', -26, -15],
      ['q04_05_t2', -32, -23],
      ['q04_05_t3', -23, -29],
    ];
    const pickedLogs = new Set();
    for (const [id, lx, lz] of trenchLogs) {
      const lm = await assets.cloneStaticModel('/assets/models/items/item_journal_page.glb');
      const ly = this.getTerrainHeight(lx, lz) + 1.1;
      lm.position.set(lx, ly, lz);
      lm.scale.setScalar(1.65);
      this.root.add(lm);
      const entry = { mesh: lm, baseY: ly, active: () => !pickedLogs.has(id) && !this.quests.isCompleted('q04_05') };
      this.floatingItems.push(entry);
      this.interactables.push({
        id,
        questId: 'q04_05',
        position: lm.position.clone(),
        radius: 3.4,
        label: 'Recover Sunken Bronze Log',
        sublabel: 'Dim Headlamp (L / LAMP) for Anglerfish Stealth',
        isActive: entry.active,
        onInteract: () => {
          pickedLogs.add(id);
          lm.visible = false;
          this.sfx?.playCollectible(lm.position);
          this.quests.advance('q04_05', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 6: Kelp Canopy Spores (6 Vertical Glowing Bulbs atop Giant Kelp!) ---
    const sporeCoords = [
      ['q04_06_s1', 22, -10, -11.5],
      ['q04_06_s2', 28, -14, -10.0],
      ['q04_06_s3', 24, -19, -12.5],
      ['q04_06_s4', 32, -18, -11.0],
      ['q04_06_s5', 20, -24, -13.0],
      ['q04_06_s6', 29, -8, -10.5],
    ];
    const pickedSpores = new Set();
    for (const [id, sx, sz, sy] of sporeCoords) {
      const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.42, 0),
        new THREE.MeshBasicMaterial({ color: '#FFB85C' })
      );
      orb.position.set(sx, sy, sz);
      this.root.add(orb);
      const entry = { mesh: orb, baseY: sy, active: () => !pickedSpores.has(id) && !this.quests.isCompleted('q04_06') };
      this.floatingItems.push(entry);
      this.interactables.push({
        id,
        questId: 'q04_06',
        position: orb.position,
        radius: 3.4,
        label: 'Pluck Kelp Canopy Spore',
        sublabel: 'Swim Up/Down in 3D buoyancy',
        isActive: entry.active,
        onInteract: () => {
          pickedSpores.add(id);
          orb.visible = false;
          this.sfx?.playCollectible(orb.position);
          this.quests.advance('q04_06', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 7: Thermal Trench Valves (4 Pressure Valves) ---
    const valveCoords = [
      ['q04_07_v1', 24, 2],
      ['q04_07_v2', 30, -4],
      ['q04_07_v3', 34, -22],
      ['q04_07_v4', 22, -32],
    ];
    const turnedValves = new Set();
    for (const [id, vx, vz] of valveCoords) {
      const vm = await place('/assets/models/items/item_pulley_gear.glb', vx, vz, { yOffset: 0.7, scale: 1.5 });
      this.interactables.push({
        id,
        questId: 'q04_07',
        position: vm.position.clone(),
        radius: 3.4,
        label: 'Bleed Thermal Pressure Valve',
        sublabel: 'Quest: Thermal Trench Valves',
        isActive: () => !turnedValves.has(id) && !this.quests.isCompleted('q04_07'),
        onInteract: () => {
          turnedValves.add(id);
          this.sfx?.playRepairHammer(vm.position);
          this.spawnPulseRing(vm.position.clone(), '#FFB85C');
          this.quests.advance('q04_07', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 8: Tablets of the Colonnade (4 Sunken Ruins Tablets!) ---
    const tabletCoords = [
      ['q04_08_t1', -24, 14],
      ['q04_08_t2', -30, 6],
      ['q04_08_t3', -20, 4],
      ['q04_08_t4', -28, -2],
    ];
    const readTablets = new Set();
    for (const [id, tx, tz] of tabletCoords) {
      const m = await place('/assets/models/structures/waystone_beacon.glb', tx, tz, { scale: 0.75 });
      this.interactables.push({
        id,
        questId: 'q04_08',
        position: m.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
        radius: 3.5,
        label: 'Transcribe Colonnade Tablet',
        sublabel: 'Quest: Tablets of the Colonnade',
        isActive: () => !readTablets.has(id) && !this.quests.isCompleted('q04_08'),
        onInteract: () => {
          readTablets.add(id);
          this.sfx?.playCompassPulse(m.position);
          this.spawnPulseRing(m.position.clone(), '#66FFF0');
          this.quests.advance('q04_08', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 9: Alternating Jetstream Run (5 Bronze Current Slalom Rings!) ---
    const jetZ = [6, -2, -10, -18, -26];
    const taggedJet = new Set();
    for (let i = 0; i < jetZ.length; i++) {
      const id = `q04_09_r${i + 1}`;
      const rPos = new THREE.Vector3(12, -15.5 - i * 0.9, jetZ[i]);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.22, 6, 12),
        new THREE.MeshBasicMaterial({ color: '#5FD4CF', transparent: true, opacity: 0.85 })
      );
      ring.position.copy(rPos);
      this.root.add(ring);
      this.jetstreamRings.push(ring);

      this.interactables.push({
        id,
        questId: 'q04_09',
        position: rPos,
        radius: 4.4,
        label: 'Glide Through Jetstream Ring',
        sublabel: 'Alternating Ocean Jetstream Current',
        isActive: () => !taggedJet.has(id) && !this.quests.isCompleted('q04_09'),
        onInteract: () => {
          taggedJet.add(id);
          ring.material.color.set('#FFD15C');
          this.sfx?.playCollectible(rPos);
          this.quests.advance('q04_09', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 10: Manta & Whale-Calf Chorus (Upper Pelagic Gliding Fauna + 3 Echo Buoys!) ---
    const whale = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_whale_calf.glb', { castShadow: false });
    whale.scale.setScalar(1.65);
    this.root.add(whale);
    this.whaleCalf = { mesh: whale, radius: 24, alt: -7.5, speed: 0.24 };

    for (let i = 0; i < 3; i++) {
      const mm = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_manta_ray.glb', { castShadow: false });
      mm.scale.setScalar(1.25);
      this.root.add(mm);
      this.mantas.push({ mesh: mm, cx: -6 + i * 10, cz: -4 - i * 8, radius: 13 + i * 3, alt: -9.5 - i * 1.4, phase: i * 2.1 });
    }

    const chorusBuoys = [
      ['q04_10_c1', -8, 12, -8.5],
      ['q04_10_c2', 6, -4, -9.2],
      ['q04_10_c3', -4, -22, -10.5],
    ];
    const doneChorus = new Set();
    for (const [id, bx, bz, by] of chorusBuoys) {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshBasicMaterial({ color: '#66FFF0' })
      );
      orb.position.set(bx, by, bz);
      this.root.add(orb);
      this.interactables.push({
        id,
        questId: 'q04_10',
        position: orb.position,
        radius: 4.5,
        label: 'Record Whale & Manta Chorus',
        sublabel: 'Quest: Manta & Whale-Calf Chorus',
        isActive: () => !doneChorus.has(id) && !this.quests.isCompleted('q04_10'),
        onInteract: () => {
          doneChorus.add(id);
          orb.visible = false;
          this.sfx?.playWildlifeCall('whale_pulse', orb.position);
          this.spawnPulseRing(orb.position.clone(), '#66FFF0');
          this.quests.advance('q04_10', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 11: Rotating Brass Astrolabe (3D Rotating Rings + Interactive Puzzle UI!) ---
    const astroPos = new THREE.Vector3(0, this.getTerrainHeight(0, -34) + 2.2, -34);
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(1.1 + i * 0.45, 0.08, 5, 16),
        new THREE.MeshStandardMaterial({ color: '#D1AC77', emissive: '#FFB85C', emissiveIntensity: 0.45, flatShading: true })
      );
      r.position.copy(astroPos);
      this.root.add(r);
      this.astrolabeRings.push(r);
    }
    this.interactables.push({
      id: 'q04_11_astrolabe',
      questId: 'q04_11',
      position: astroPos,
      radius: 4.5,
      label: 'Rotate Brass Astrolabe',
      sublabel: 'Open Celestial Astrolabe Puzzle',
      isActive: () => !this.quests.isCompleted('q04_11'),
      onInteract: () => {
        this.onOpenAstrolabePuzzle?.(() => {
          this.sfx?.playCompassPulse(astroPos);
          this.spawnPulseRing(astroPos.clone(), '#FFD15C');
          this.quests.complete('q04_11');
          this.refreshAllNpcMarkers();
        });
      },
    });

    // --- QUEST 12: Fourth Seal: Trench Vault (Unlocks Map 5: The Convergent Reach!) ---
    const vaultGate = await place('/assets/models/structures/gate_seal.glb', 0, -48, { scale: 1.25 });
    this.trenchVaultGate = vaultGate;
    this.spatialAudioEmitters.push({ type: 'waystone', position: vaultGate.position.clone().add(new THREE.Vector3(0, 4, 0)) });

    this.interactables.push({
      id: 'q04_12_trench_vault',
      questId: 'q04_12',
      position: vaultGate.position.clone().add(new THREE.Vector3(0, 2.5, 0)),
      radius: 5.8,
      label: 'Awaken Trench Vault Seal',
      sublabel: 'Claim Abyss Shard & Unlock The Convergent Reach',
      isActive: () => true,
      onInteract: () => {
        if (this.quests.isCompleted('q04_12')) {
          this.state.setScreen('worldmap');
          return;
        }
        if (!this.quests.arePriorQuestsComplete('map_04_abyssal_shelf')) {
          const prior = this.quests.getPriorCompletedCount('map_04_abyssal_shelf');
          this.state.showToast(
            `Trench Vault is pressure-locked (${prior.done}/${prior.total} Abyssal quests complete).`
          );
          return;
        }
        this.triggerTrenchSealCeremony();
      },
    });

    // =========================================================================
    // 3. GIANT KELP FORESTS & BIOLUMINESCENT CORAL REEFS
    // =========================================================================
    const kelpSpots = [
      [20, -8], [26, -12], [22, -18], [30, -16], [18, -24], [28, -6], [34, -10], [26, -24],
      [-18, 28], [-24, -8], [16, 26], [-16, -34], [14, -36],
    ];
    for (let i = 0; i < kelpSpots.length; i++) {
      const [kx, kz] = kelpSpots[i];
      await place(`/assets/models/nature/${i % 2 === 0 ? 'tree_kelp_a.glb' : 'tree_kelp_b.glb'}`, kx, kz, {
        scale: 1.2 + (i % 3) * 0.18,
        rotY: i * 1.1,
        isFoliage: true,
        sway: 0.045,
        highOnly: i % 5 >= 3,
      });
    }

    for (let i = 0; i < 14; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const rad = 14 + (i % 5) * 8;
      await place(`/assets/models/nature/${i % 2 === 0 ? 'coral_cluster_a.glb' : 'coral_cluster_b.glb'}`, Math.cos(a) * rad, Math.sin(a) * rad, {
        scale: 1.35,
        rotY: i,
        castShadow: false,
      });
    }

    // =========================================================================
    // 4. SIX DEEP-SEA DIVER NPCs WITH OVERHEAD '!' / '?' MARKERS
    // =========================================================================
    await this._spawnNpc({
      id: 'npc_vesper',
      name: 'Chief Vesper',
      role: 'Bathysphere Captain',
      x: -4,
      z: 40,
      rotY: 0.35,
      tint: { id: 'vesper', primaryHex: '#9E7A56', secondaryHex: '#061B3A', trimHex: '#66FFF0' },
      hatPath: '/assets/models/characters/npc_acc_diver_helmet.glb',
      getDialogue: () => {
        if (this.quests.isCompleted('q04_12')) {
          return 'Trench Vault is unsealed! Open your World Map to ascend into The Convergent Reach!';
        }
        return 'Welcome to The Abyssal Shelf! Swim freely in 3D (Space/UP & C/DIVE), refill O2 inside cyan bubble vents, and seal the four micro-leaks on our Glass Underwater Dome!';
      },
    });

    await this._spawnNpc({
      id: 'npc_kora',
      name: 'Kora',
      role: 'Kelp-Watcher',
      x: 14,
      z: 22,
      rotY: -0.7,
      tint: { id: 'kora', primaryHex: '#3C8C7E', secondaryHex: '#061B3A', trimHex: '#FFB85C' },
      hatPath: '/assets/models/characters/hat_abyssal_brass_crown.glb',
      getDialogue: () =>
        'Follow our glowing jellyfish trail through the kelp canopy—and remember to DIM your Headlamp (L or LAMP button) when sneaking past Anglerfish in the dark western trench!',
    });

    await this._spawnNpc({
      id: 'npc_sable',
      name: 'Sable',
      role: 'Deep-Sea Salvager',
      x: 18,
      z: 14,
      rotY: -0.4,
      tint: { id: 'sable', primaryHex: '#176B87', secondaryHex: '#9E7A56', trimHex: '#FFF7E6' },
      hatPath: '/assets/models/characters/npc_acc_diver_helmet.glb',
      getDialogue: () =>
        'Time the eastern giant clams when their shells swing open for pearls, then ride the surging alternating jetstream currents down the central canyon rings!',
    });

    await this._spawnNpc({
      id: 'npc_neris',
      name: 'Archivist Neris',
      role: 'Sunken Ruins Historian',
      x: -18,
      z: 12,
      rotY: 0.8,
      tint: { id: 'neris', primaryHex: '#4A7C85', secondaryHex: '#071636', trimHex: '#66FFF0' },
      hatPath: '/assets/models/characters/hat_abyssal_brass_crown.glb',
      getDialogue: () =>
        'Turn your Headlamp bright to transcribe four Deep-Aether tablets here in the Sunken Colonnade, and swim up beside the whale calf to record their harmonic chorus!',
    });

    await this._spawnNpc({
      id: 'npc_joren',
      name: 'Joren',
      role: 'Thermal Valve Engineer',
      x: 20,
      z: 4,
      rotY: -1.1,
      tint: { id: 'joren', primaryHex: '#C96846', secondaryHex: '#193A57', trimHex: '#FFD15C' },
      hatPath: '/assets/models/characters/npc_acc_diver_helmet.glb',
      getDialogue: () =>
        'Bleed all four oxidized thermal pressure valves along the southeast trench ridge so the Abyssal Sanctum remains stable!',
    });

    await this._spawnNpc({
      id: 'npc_alara',
      name: 'Alara',
      role: 'Tide-Scribe',
      x: -5,
      z: -32,
      rotY: 0.5,
      tint: { id: 'alara', primaryHex: '#7E5CA8', secondaryHex: '#061B3A', trimHex: '#66FFF0' },
      hatPath: '/assets/models/characters/hat_abyssal_brass_crown.glb',
      getDialogue: () =>
        this.quests.isCompleted('q04_11')
          ? 'The Brass Astrolabe rings align with the stars above—Trench Vault awaits!'
          : 'Inspect the rotating Brass Astrolabe right here in the Sanctum to unlock the Trench Vault bolts!',
    });

    this.refreshAllNpcMarkers();
    this.applyQuality(this._qualityConfig);
  }

  async _spawnNpc({ id, name, role, x, z, rotY, tint, hatPath, getDialogue }) {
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
    if (hatPath) {
      const sock = npcRoot.getObjectByName('socket_head');
      if (sock) sock.add(await assets.cloneStaticModel(hatPath));
    }

    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this._markerTexExclaim, transparent: true, depthTest: false })
    );
    sprite.scale.set(0.85, 0.85, 1);
    sprite.position.set(0, 2.5, 0);
    npcRoot.add(sprite);

    const mixer = new THREE.AnimationMixer(npcRoot);
    const idleClip = animations.find((a) => a.name.toLowerCase().includes('idle')) || animations[0];
    if (idleClip) mixer.clipAction(idleClip).play();

    this.npcEntries.push({ id, name, role, root: npcRoot, mixer, markerSprite: sprite });
    this.interactables.push({
      id: `npc_${id}`,
      position: new THREE.Vector3(x, y + 1.5, z),
      radius: 4.2,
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
      const marker = this.quests.getNpcMarker(npc.id, 'map_04_abyssal_shelf');
      npc.markerSprite.visible = Boolean(marker);
      if (marker) {
        npc.markerSprite.material.map = marker === '!' ? this._markerTexExclaim : this._markerTexQuestion;
        npc.markerSprite.material.needsUpdate = true;
      }
    }
  }

  async triggerTrenchSealCeremony() {
    if (this.sealAnimation || this.quests.isCompleted('q04_12')) return;
    const gatePos = this.trenchVaultGate.position.clone();
    this.sfx?.playWaygateSealUnlock();

    const shard = await assets.cloneStaticModel('/assets/models/items/item_compass_shard.glb', { castShadow: false });
    shard.position.copy(gatePos).add(new THREE.Vector3(0, 3.5, 0));
    shard.scale.setScalar(2.6);
    this.root.add(shard);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 1.5, 36, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: '#66FFF0', transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.copy(gatePos).add(new THREE.Vector3(0, 18, 0));
    this.root.add(beam);

    this.spawnPulseRing(gatePos.clone().add(new THREE.Vector3(0, 0.8, 0)), '#66FFF0');
    this.sealAnimation = { age: 0, duration: 3.2, shard, beam, gatePos };

    this.quests.complete('q04_12');
    this.refreshAllNpcMarkers();
    this.onSealCeremony?.({
      sealName: 'Trench Vault Seal',
      shardName: 'Abyss Shard',
      unlockedMapName: 'The Convergent Reach (Map 5)',
    });
  }

  spawnPulseRing(origin, colorHex = '#66FFF0') {
    const geo = new THREE.RingGeometry(0.45, 0.8, 16);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.copy(origin);
    this.root.add(ring);
    this.pulseRings.push({ mesh: ring, age: 0, maxAge: 1.4 });
  }

  getTrackedObjectivePosition() {
    const active = this.state.getActiveQuest();
    if (!active) return null;
    const target = this.interactables.find((i) => i.questId === active.id && (!i.isActive || i.isActive()));
    if (target) return target.position;
    if (active.id === 'q04_12' && this.trenchVaultGate) return this.trenchVaultGate.position;
    return null;
  }

  applyQuality(cfg) {
    this._qualityConfig = cfg;
    for (const f of this.foliageEntries) {
      f.obj.visible = cfg.foliageRatio >= 0.95 ? true : !f.highOnly;
    }
    if (this.causticShafts) this.causticShafts.visible = Boolean(cfg.waterHighDetail);
    if (this.particleMesh) {
      this.particleMesh.count = Math.max(40, Math.floor(this.maxParticles * cfg.particleRatio));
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

  update(dt, elapsed, playerPos, { headlampBright = true, onOxygenRespawn = null, onAnglerSpotted = null } = {}) {
    // 1. Oxygen Gauge drain & Thermal Vent / Air Dome refill (honoring Mariner Deep Lung!)
    if (playerPos) {
      const mods = this.state.getAvatar()?.perk?.modifiers || {};
      const maxO2 = (this.state.getAvatar()?.baseStats?.maxOxygenSeconds || 45);
      const refillMult = mods.ventO2RefillSpeedMult ?? 1.0;

      const inAirPocket = this.airPockets.some((ap) => ap.pos.distanceTo(playerPos) <= ap.radius);
      let o2 = this.state.runtime.oxygen ?? maxO2;
      if (inAirPocket) {
        o2 = Math.min(maxO2, o2 + 34 * refillMult * dt);
      } else {
        o2 = Math.max(0, o2 - 1.55 * dt);
        if (o2 <= 0.1) {
          o2 = maxO2;
          this.state.showToast('Low Oxygen! Emergency buoyancy returned you safely to Diving Bell Haven.');
          onOxygenRespawn?.(this.spawnPoint.clone());
        }
      }
      this.state.runtime.oxygen = o2;
      this.state.runtime.maxOxygen = maxO2;
    }

    // 2. Alternating Jetstream Current cycle (5.5s Surge / 4.0s Calm)
    const jetCycle = elapsed % 9.5;
    this.jetstreamActive = jetCycle < 5.5;
    for (let i = 0; i < this.jetstreamRings.length; i++) {
      const r = this.jetstreamRings[i];
      r.rotation.z += dt * (this.jetstreamActive ? 2.4 : 0.35);
      r.scale.setScalar(this.jetstreamActive ? 1.05 + Math.sin(elapsed * 5 + i) * 0.08 : 0.92);
    }

    // 3. Giant Clam rhythmic Open/Close cycles
    for (const cl of this.clams) {
      const wave = Math.sin(elapsed * 0.85 + cl.phase);
      cl.isOpen = wave > -0.15;
      // Visually animate clam shell pulse (tall & wide when open, compact shut when closed)
      cl.mesh.scale.set(1.25, cl.isOpen ? 1.35 : 0.72, 1.25);
    }

    // 4. Anglerfish Headlamp Stealth Patrol AI (Quest 5!)
    const aggroMult = this.state.getAvatar()?.perk?.modifiers?.wildlifeAggroRadiusMult ?? 1.0;
    const detectRadius = (headlampBright ? 9.5 : 3.0) * aggroMult;
    for (const af of this.anglerfish) {
      af.cooldown = Math.max(0, af.cooldown - dt);
      const a = elapsed * 0.55 + af.phase;
      const ax = af.cx + Math.cos(a) * af.radius;
      const az = af.cz + Math.sin(a) * af.radius;
      const ay = af.alt + Math.sin(elapsed * 1.4 + af.phase) * 0.8;
      af.mesh.position.set(ax, ay, az);
      af.mesh.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));

      if (
        playerPos &&
        !this.quests.isCompleted('q04_05') &&
        af.cooldown <= 0 &&
        af.mesh.position.distanceTo(playerPos) < detectRadius
      ) {
        af.cooldown = 2.6;
        this.sfx?.playWildlifeCall('ram_grunt', af.mesh.position);
        this.state.showToast(
          headlampBright
            ? 'Anglerfish spotted your bright Headlamp! Press L (or tap LAMP) to dim it!'
            : 'Too close to the Anglerfish! Slip wider around its amber lure.'
        );
        onAnglerSpotted?.(new THREE.Vector3(-15, -16.5, -10));
      }
    }

    // 5. Jellyfish, Manta Rays, Whale Calf, Astrolabe Rings, NPCs & Swaying Kelp
    for (const jf of this.jellyfish) {
      jf.mesh.position.y = jf.baseY + Math.sin(elapsed * 1.8 + jf.phase) * 0.75;
      jf.mesh.rotation.y += dt * 0.5;
    }
    for (const m of this.mantas) {
      const a = elapsed * 0.35 + m.phase;
      m.mesh.position.set(m.cx + Math.cos(a) * m.radius, m.alt + Math.sin(elapsed + m.phase) * 0.9, m.cz + Math.sin(a) * m.radius);
      m.mesh.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    }
    if (this.whaleCalf) {
      const a = elapsed * this.whaleCalf.speed;
      this.whaleCalf.mesh.position.set(
        Math.cos(a) * this.whaleCalf.radius,
        this.whaleCalf.alt + Math.sin(elapsed * 0.6) * 1.2,
        Math.sin(a) * this.whaleCalf.radius
      );
      this.whaleCalf.mesh.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    }
    for (let i = 0; i < this.astrolabeRings.length; i++) {
      this.astrolabeRings[i].rotation.x += dt * (0.35 + i * 0.18);
      this.astrolabeRings[i].rotation.y += dt * (0.28 - i * 0.12);
    }
    for (const npc of this.npcEntries) {
      npc.mixer.update(dt);
      if (npc.markerSprite.visible) npc.markerSprite.position.y = 2.5 + Math.sin(elapsed * 3 + npc.root.position.x) * 0.14;
    }

    if (this._qualityConfig.foliageWindSway) {
      for (const f of this.foliageEntries) {
        if (!f.obj.visible) continue;
        f.obj.rotation.z = f.baseRotZ + Math.sin(elapsed * 1.4 + f.phase) * f.sway;
      }
    }

    // 6. Rising bioluminescent bubble particles
    if (this.particleMesh) {
      const dummy = this._dummy;
      for (let i = 0; i < this.particleMesh.count; i++) {
        const p = this._particleData[i];
        const y = -26 + ((elapsed * p.riseSpd + p.phase * 4) % 24);
        dummy.position.set(p.x + Math.sin(elapsed + p.phase) * 0.6, y, p.z);
        dummy.scale.setScalar(p.sc);
        dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, dummy.matrix);
      }
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    for (const fi of this.floatingItems) {
      fi.mesh.visible = fi.active();
      if (!fi.mesh.visible) continue;
      fi.mesh.rotation.y += dt * 1.5;
      fi.mesh.position.y = fi.baseY + Math.sin(elapsed * 2.5) * 0.16;
    }

    if (this.sealAnimation) {
      const sa = this.sealAnimation;
      sa.age += dt;
      const t = Math.min(1, sa.age / sa.duration);
      sa.shard.rotation.y += dt * 5.2;
      sa.shard.position.y = sa.gatePos.y + 3.5 + Math.sin(t * Math.PI) * 4.0;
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
    this.scene.remove(this.root);
    this.root.traverse((obj) => {
      if (obj.isMesh && obj.geometry) obj.geometry.dispose();
    });
    this._markerTexExclaim.dispose();
    this._markerTexQuestion.dispose();
  }
}
