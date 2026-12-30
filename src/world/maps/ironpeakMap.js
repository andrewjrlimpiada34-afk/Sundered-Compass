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
  ctx.fillStyle = symbol === '!' ? '#FFD15C' : '#66E6DB';
  ctx.strokeStyle = '#122B5C';
  ctx.lineWidth = 7;
  ctx.fillRect(-26, -26, 52, 52);
  ctx.strokeRect(-26, -26, 52, 52);
  ctx.restore();
  ctx.fillStyle = '#122B5C';
  ctx.font = '900 44px Trebuchet MS, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 48, 51);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Complete Playable Map 2 — Ironpeak Ridge (Mountains, Easy-Medium, 12 Quests).
 * Features:
 *   - Stepped alpine granite & snow-capped flat-shaded terrain rising from y=4m to y=29m
 *   - Chalk-marked stamina climbing ledges (Scout Windstride bonus)
 *   - Thermal Warmth gauge draining in high snow zones and refilling at watchfire braziers
 *   - Timed rockfall tremors & tumbling low-poly boulders in Iron Gorge
 *   - Resonant Wind-Cave echo chamber
 *   - Alpine Eagle stealth gaze cone (Naturalist Softstep narrows cone)
 *   - 3D glowing Sun-Angle Mirror beams + interactive Mirror Puzzle
 *   - Pack Mule escort AI & Mountain Ram salt-lick distraction AI
 *   - Second Seal: Summit Spire unlock ceremony awarding Mountain Shard & unlocking Map 3
 */
export class IronpeakMap {
  constructor(
    gameScene,
    state,
    questEngine,
    { sfx, ambience, onOpenMirrorPuzzle, onSealCeremony } = {}
  ) {
    this.mapId = 'map_02_ironpeak';
    this.gameScene = gameScene;
    this.scene = gameScene.scene;
    this.state = state;
    this.quests = questEngine;
    this.sfx = sfx || null;
    this.ambience = ambience || null;
    this.onOpenMirrorPuzzle = onOpenMirrorPuzzle || null;
    this.onSealCeremony = onSealCeremony || null;

    this.root = new THREE.Group();
    this.root.name = 'Map02_IronpeakRidge';
    this.scene.add(this.root);

    this.waterLevel = -12.0; // High alpine ridge — no swimming water
    this.worldHalfSize = 72;
    this.snowlineY = 16.0;
    this.spawnPoint = new THREE.Vector3(-10, 4.2, 48);

    this.collision = new WorldCollision((x, z) => this.getTerrainHeight(x, z));

    // Dynamic world state
    this.foliageEntries = [];
    this.npcEntries = [];
    this.interactables = [];
    this.floatingItems = [];
    this.pulseRings = [];
    this.spatialAudioEmitters = [];

    // Signature Map 2 mechanics
    this.climbZones = []; // { x, z, radius, bottomY, topY, dirX, dirZ }
    this.braziers = []; // { id, pos, lit, light, flameMesh }
    this.rockfallBoulders = []; // { mesh, active, t, start, end }
    this.rockfallTimer = 3.5;
    this.tremorShake = 0;

    this.mule = null;
    this.ram = null;
    this.hasSaltLick = false;
    this.saltLickPlaced = false;
    this.snowHares = [];
    this.eagle = null;
    this.eagleAlertCooldown = 0;
    this.mirrorBeams = [];
    this.sealAnimation = null;

    this._wildlifeCallTimer = 6.5;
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
    this._buildAlpineTerrain();
    this._buildSnowParticles();
  }

  /**
   * Stepped alpine ridge elevation climbing smoothly from South Basecamp (+Z, y~4m)
   * up through Foundry/Larch Pass (y~12-16m) to Snowline & Summit Spire (-Z, y~28.5m).
   */
  getTerrainHeight(x, z) {
    if (this.grounder) return this.grounder.sampleHeight(x, z);
    return this._analyticalTerrainHeight(x, z);
  }

  sampleGroundNormalY(x, z) {
    return this.grounder ? this.grounder.sampleSurface(x, z, this._surfScratch).normalY : 1;
  }

  _analyticalTerrainHeight(x, z) {
    // Broad progressive south-to-north alpine ascent
    const northT = THREE.MathUtils.clamp((52 - z) / 104, 0, 1);
    let h = 3.8 + northT * 24.5;

    // Gentle stepped alpine terraces + natural mountain undulation
    h += Math.sin(x * 0.055) * 1.45 + Math.cos(z * 0.075) * 1.15;

    // Smooth flat terraces at key landmarks so buildings, braziers & puzzles sit cleanly
    const flatten = (lx, lz, targetH, innerR, outerR) => {
      const d = Math.hypot(x - lx, z - lz);
      if (d < outerR) {
        const t = THREE.MathUtils.smoothstep(d, innerR, outerR);
        h = THREE.MathUtils.lerp(targetH, h, t);
      }
    };

    flatten(-10, 46, 4.2, 7, 15);    // Ironpeak Basecamp
    flatten(-26, 18, 10.5, 6, 13);   // Old Ore Foundry
    flatten(20, 14, 12.2, 6, 13);    // Station Alpha
    flatten(-6, -4, 15.2, 6, 12);    // Golden Larch Pass
    flatten(22, -10, 16.5, 5, 11);   // Iron Gorge Rockfall Chute
    flatten(-26, -22, 19.0, 5, 11);  // Wind-Cave Alcove
    flatten(24, -28, 21.8, 5, 11);   // Eagle Aerie Ledge
    flatten(-4, -34, 24.5, 6, 12);   // Sun-Angle Mirror Terrace
    flatten(4, -50, 28.5, 6, 14);    // Summit Spire Waygate

    // Steep perimeter alpine gorge walls
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));
    if (edgeDist > 58) {
      const et = (edgeDist - 58) / 18;
      h += et * et * 14.0;
    }

    return h;
  }

  getWalkableHeight(x, z) {
    return this.collision.sampleWalkableSurface(x, z).y;
  }

  resolveHorizontalMovement(prevX, prevZ, nextX, nextZ, radius = 0.42) {
    // Also check if Stubborn Ram blocks Larch Pass before Salt-Lick distraction!
    let res = this.collision.resolveMovement(prevX, prevZ, nextX, nextZ, radius, this.worldHalfSize - 4);
    if (this.ram && !this.ram.distracted) {
      const rx = this.ram.mesh.position.x;
      const rz = this.ram.mesh.position.z;
      const dx = res.x - rx;
      const dz = res.z - rz;
      const d = Math.hypot(dx, dz);
      if (d < 2.2 && d > 1e-5) {
        res.x = rx + (dx / d) * 2.2;
        res.z = rz + (dz / d) * 2.2;
      }
    }
    return res;
  }

  /**
   * Returns active chalk-marked climbing ledge zone if player is touching one.
   */
  getActiveClimbZone(x, z, y) {
    for (const cz of this.climbZones) {
      const d = Math.hypot(x - cz.x, z - cz.z);
      if (d <= cz.radius && y >= cz.bottomY - 0.8 && y <= cz.topY + 0.6) {
        return cz;
      }
    }
    return null;
  }

  getSurfaceType(x, z, y) {
    const sample = this.collision.sampleWalkableSurface(x, z);
    if (sample.surfaceHint) return sample.surfaceHint;
    if (y >= this.snowlineY) return 'snow';
    if (y >= 9.5) return 'stone';
    return 'grass';
  }

  getSpatialAudioEmitters() {
    return this.spatialAudioEmitters;
  }

  _buildAlpineTerrain() {
    const size = 166;
    const segs = 72;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let z = pos.getZ(i);
      if (Math.abs(x) < size * 0.48 && Math.abs(z) < size * 0.48) {
        x += Math.sin(x * 1.21 + z * 0.89) * 0.42;
        z += Math.cos(x * 0.77 - z * 1.13) * 0.42;
      }
      pos.setXYZ(i, x, this.getTerrainHeight(x, z), z);
    }

    const flatGeo = geo.toNonIndexed();
    geo.dispose();
    flatGeo.computeVertexNormals();

    const fPos = flatGeo.attributes.position;
    const fNorm = flatGeo.attributes.normal;
    const colors = new Float32Array(fPos.count * 3);

    const cAlpineTurf = new THREE.Color('#628C73');
    const cGraniteLit = new THREE.Color('#B8B3A8');
    const cGraniteSlate = new THREE.Color('#7B8996');
    const cCobaltShade = new THREE.Color('#2B446E');
    const cSnowLit = new THREE.Color('#F4F1E6');
    const cSnowShade = new THREE.Color('#9BBCD1');
    const cIronTrail = new THREE.Color('#A87B54');
    const cOreSeam = new THREE.Color('#C96846');
    const tmp = new THREE.Color();

    for (let i = 0; i < fPos.count; i += 3) {
      const cx = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
      const cy = (fPos.getY(i) + fPos.getY(i + 1) + fPos.getY(i + 2)) / 3;
      const cz = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;
      const ny = fNorm.getY(i);
      const nx = fNorm.getX(i);

      // Switchback dirt/timber trail curving from Basecamp (-10,46) -> Foundry (-26,18) -> Larch Pass (-6,-4) -> Spire (4,-50)
      const onTrail =
        Math.abs(cx - (-10 - Math.sin((46 - cz) * 0.065) * 14)) < 2.2 && cz < 48 && cz > -48;

      if (cy >= this.snowlineY + 0.8 && ny > 0.82) {
        tmp.copy(nx > -0.15 ? cSnowLit : cSnowShade);
      } else if (ny < 0.72) {
        tmp.copy(nx > 0.2 ? cGraniteSlate : cCobaltShade);
      } else if (onTrail) {
        tmp.copy(cIronTrail);
      } else if (cy > 10 && cy < 15 && Math.sin(cx * 0.35) * Math.cos(cz * 0.35) > 0.55) {
        tmp.copy(cOreSeam);
      } else if (cy < 8.5) {
        tmp.copy(cAlpineTurf);
      } else {
        tmp.copy(nx > 0 ? cGraniteLit : cGraniteSlate);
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
      roughness: 0.91,
      metalness: 0.0,
    });
    this.terrainMesh = new THREE.Mesh(flatGeo, mat);
    this.terrainMesh.receiveShadow = true;
    this.root.add(this.terrainMesh);
    this.grounder = new TerrainGrounder(this.terrainMesh, (x, z) => this._analyticalTerrainHeight(x, z));
  }

  _buildSnowParticles() {
    this.maxParticles = 260;
    const pGeo = new THREE.TetrahedronGeometry(0.085, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: '#F4F1E6', transparent: true, opacity: 0.82 });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.frustumCulled = false;

    this._particleData = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.maxParticles; i++) {
      const x = ((i * 19.3) % 120) - 60;
      const z = ((i * 23.7) % 120) - 60;
      const baseY = this.getTerrainHeight(x, z) + 2 + (i % 12);
      this._particleData.push({ x, z, baseY, fallSpeed: 1.4 + (i % 5) * 0.35, drift: 2.2 + (i % 4) * 0.5, phase: i });
      dummy.position.set(x, baseY, z);
      dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.root.add(this.particleMesh);
  }

  async populate() {
    this.collision.clear();

    const place = async (
      path,
      x,
      z,
      { rotY = 0, scale = 1, yOffset = 0, castShadow = true, isFoliage = false, sway = 0.025, highOnly = false, colliderCircle = 0, colliderBox = null } = {}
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
          phase: x * 0.31 + z * 0.27,
          highOnly,
        });
      }
      return obj;
    };

    // =========================================================================
    // 1. ALPINE STRUCTURES: BASECAMP HUTS, FOUNDRY, STATION ALPHA, WIND-CAVE & SUMMIT SPIRE
    // =========================================================================
    await place('/assets/models/structures/mountain_hut.glb', -15, 48, { rotY: 0.4, colliderBox: [4.8, 5.4] });
    await place('/assets/models/structures/mountain_hut.glb', -31, 18, { rotY: 1.3, colliderBox: [4.8, 5.4] }); // Old Foundry
    await place('/assets/models/structures/mountain_hut.glb', 25, 14, { rotY: -1.4, colliderBox: [4.8, 5.4] }); // Station Alpha
    await place('/assets/models/structures/crate_wood.glb', -8, 43, { rotY: 0.3, colliderBox: [1.0, 1.0] });
    await place('/assets/models/structures/crate_wood.glb', -24, 15, { rotY: -0.2, colliderBox: [1.0, 1.0] });
    await place('/assets/models/structures/fence_wood.glb', -4, 48, { rotY: 0.1, colliderBox: [2.5, 0.35] });

    // Starter always-lit Basecamp Watchfire Brazier (warm safe respawn hub!)
    await this._spawnBrazier('brazier_basecamp', -9, 44, true, false);

    // --- QUEST 2: Watchfires Against the Frost (4 unlit snowline braziers) ---
    const brazierSpots = [
      ['q02_02_b1', -18, 12],
      ['q02_02_b2', -4, -10],
      ['q02_02_b3', 14, -22],
      ['q02_02_b4', -2, -39],
    ];
    for (const [id, bx, bz] of brazierSpots) {
      await this._spawnBrazier(id, bx, bz, this.quests.isCompleted('q02_02'), true);
    }

    // --- QUEST 1: Chalk Ledges of Basecamp (3 Stamina Climbing Walls + Cairns!) ---
    const ledgeSpecs = [
      { id: 'q02_01_c1', x: -2, z: 36, h: 4.2, name: 'South Chalk Ledge' },
      { id: 'q02_01_c2', x: 8, z: 24, h: 4.5, name: 'Timberline Cliff Ledge' },
      { id: 'q02_01_c3', x: -12, z: 26, h: 4.4, name: 'Foundry Overlook Ledge' },
    ];
    const stakedLedges = new Set();
    for (const ls of ledgeSpecs) {
      const baseY = this.getTerrainHeight(ls.x, ls.z);
      // Faceted granite climbing block with pale chalk grip stripes
      const cliffMesh = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, ls.h, 2.8),
        new THREE.MeshStandardMaterial({ color: '#7B8996', flatShading: true, roughness: 0.92 })
      );
      cliffMesh.position.set(ls.x, baseY + ls.h * 0.5 - 0.2, ls.z);
      cliffMesh.castShadow = true;
      cliffMesh.receiveShadow = true;
      this.root.add(cliffMesh);

      // Walkable flat ledge top + chalk climb face on +Z side
      this.collision.addFlatDeck({ cx: ls.x, cz: ls.z, width: 3.1, depth: 2.7, y: baseY + ls.h - 0.2 });
      for (let r = 0; r < 4; r++) {
        const chalk = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.14, 0.12),
          new THREE.MeshStandardMaterial({ color: '#F4F1E6', flatShading: true, roughness: 0.95 })
        );
        chalk.position.set(ls.x, baseY + 0.7 + r * 0.92, ls.z + 1.44);
        this.root.add(chalk);
      }

      this.climbZones.push({
        x: ls.x,
        z: ls.z + 1.65,
        radius: 1.5,
        bottomY: baseY,
        topY: baseY + ls.h,
        topCenterX: ls.x,
        topCenterZ: ls.z,
      });

      // Cairn Waystone on top of the climbed ledge!
      const cairn = await assets.cloneStaticModel('/assets/models/structures/waystone_beacon.glb');
      cairn.position.set(ls.x, baseY + ls.h - 0.2, ls.z);
      cairn.scale.setScalar(0.55);
      this.root.add(cairn);

      this.interactables.push({
        id: ls.id,
        questId: 'q02_01',
        position: new THREE.Vector3(ls.x, baseY + ls.h + 0.8, ls.z),
        radius: 2.8,
        label: `Stake Cairn (${ls.name})`,
        sublabel: 'Climb chalk ledge with Space + W',
        isActive: () => !this.quests.isCompleted('q02_01') && !stakedLedges.has(ls.id),
        onInteract: () => {
          stakedLedges.add(ls.id);
          this.sfx?.playCompassPulse(cairn.position);
          this.spawnPulseRing(cairn.position.clone(), '#E8B858');
          this.quests.advance('q02_01', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 3: Pack Mule Escort AI (Basecamp -> Old Foundry) ---
    const muleMesh = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_pack_mule.glb');
    muleMesh.position.set(-14, this.getTerrainHeight(-14, 42), 42);
    this.root.add(muleMesh);
    this.mule = {
      mesh: muleMesh,
      state: this.quests.isCompleted('q02_03') ? 'arrived' : 'waiting',
      targetPos: new THREE.Vector3(-26, this.getTerrainHeight(-26, 18), 18),
    };
    this.interactables.push({
      id: 'q02_03_mule',
      questId: 'q02_03',
      position: muleMesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)),
      radius: 3.4,
      label: 'Lead Pack Mule to Foundry',
      sublabel: 'Escort along switchback trail',
      isActive: () => this.mule.state === 'waiting' && !this.quests.isCompleted('q02_03'),
      onInteract: () => {
        this.mule.state = 'following';
        this.sfx?.playWildlifeCall('ram_grunt', muleMesh.position);
        this.state.showToast('Pack Mule is following! Lead it northwest to Old Ore Foundry.');
      },
    });

    // --- QUEST 4: Mountain Ram Salt-Lick Distraction AI (Larch Pass) ---
    const ramMesh = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_mountain_ram.glb');
    ramMesh.position.set(-6, this.getTerrainHeight(-6, -4), -4);
    this.root.add(ramMesh);
    this.ram = {
      mesh: ramMesh,
      distracted: this.quests.isCompleted('q02_04'),
      lureTarget: new THREE.Vector3(-13.5, this.getTerrainHeight(-13.5, -2.5), -2.5),
    };

    // Salt-lick pickup rock near Yara's camp
    const saltRock = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({ color: '#F4F1E6', emissive: '#8CF2E0', emissiveIntensity: 0.45, flatShading: true })
    );
    const sry = this.getTerrainHeight(-2.5, 4.5) + 0.45;
    saltRock.position.set(-2.5, sry, 4.5);
    this.root.add(saltRock);
    const saltEntry = { mesh: saltRock, baseY: sry, active: () => !this.hasSaltLick && !this.quests.isCompleted('q02_04') };
    this.floatingItems.push(saltEntry);

    this.interactables.push({
      id: 'q02_04_pickup_salt',
      questId: 'q02_04',
      position: saltRock.position.clone(),
      radius: 2.8,
      label: 'Pick Up Mineral Salt-Lick',
      sublabel: 'Distract the Mountain Ram at Larch Pass',
      isActive: saltEntry.active,
      onInteract: () => {
        this.hasSaltLick = true;
        saltRock.visible = false;
        this.sfx?.playCollectible(saltRock.position);
        this.state.showToast('Picked up Salt-Lick! Place it beside Larch Pass to draw the Ram clear.');
      },
    });

    // Flat placement boulder beside Larch Pass
    const lureRock = await place('/assets/models/nature/rock_boulder_a.glb', -13.5, -2.5, { scale: 0.75 });
    this.interactables.push({
      id: 'q02_04_place_salt',
      questId: 'q02_04',
      position: lureRock.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
      radius: 3.2,
      label: 'Place Salt-Lick for Mountain Ram',
      sublabel: 'Clears Golden Larch Pass',
      isActive: () => this.hasSaltLick && !this.saltLickPlaced && !this.quests.isCompleted('q02_04'),
      onInteract: () => {
        this.saltLickPlaced = true;
        this.ram.distracted = true;
        saltRock.visible = true;
        saltRock.position.set(-13.5, this.getTerrainHeight(-13.5, -2.5) + 0.85, -2.5);
        this.sfx?.playWildlifeCall('ram_grunt', this.ram.mesh.position);
        this.spawnPulseRing(saltRock.position.clone(), '#8CF2E0');
        this.quests.complete('q02_04');
        this.refreshAllNpcMarkers();
      },
    });

    // --- QUEST 5: Frost-Mint Harvest (5 icy alpine herbs) ---
    const mintSpots = [
      ['q02_05_m1', -14, -12],
      ['q02_05_m2', 4, -14],
      ['q02_05_m3', -16, -26],
      ['q02_05_m4', 10, -28],
      ['q02_05_m5', -8, -36],
    ];
    const pickedMints = new Set();
    for (const [id, mx, mz] of mintSpots) {
      const m = await place('/assets/models/nature/herb_frost_mint.glb', mx, mz, { scale: 1.3, castShadow: false });
      this.interactables.push({
        id,
        questId: 'q02_05',
        position: m.position.clone().add(new THREE.Vector3(0, 0.6, 0)),
        radius: 2.7,
        label: 'Harvest Frost-Mint Herb',
        sublabel: 'Quest: Frost-Mint Harvest',
        isActive: () => !pickedMints.has(id) && !this.quests.isCompleted('q02_05'),
        onInteract: () => {
          pickedMints.add(id);
          m.visible = false;
          this.sfx?.playCollectible(m.position);
          this.quests.advance('q02_05', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 6: Timed Rockfall Tremors in Iron Gorge (3 survey beacons + rolling boulders!) ---
    for (let i = 0; i < 4; i++) {
      const b = await assets.cloneStaticModel('/assets/models/nature/rock_boulder_b.glb');
      b.scale.setScalar(0.85);
      b.visible = false;
      this.root.add(b);
      this.rockfallBoulders.push({
        mesh: b,
        active: false,
        t: 0,
        start: new THREE.Vector3(26 + (i - 1.5) * 2.2, 0, -20),
        end: new THREE.Vector3(19 + (i - 1.5) * 2.4, 0, 2),
      });
    }
    const chuteFlags = [
      ['q02_06_f1', 21, -4],
      ['q02_06_f2', 23, -10],
      ['q02_06_f3', 24, -16],
    ];
    const pickedFlags = new Set();
    for (const [id, fx, fz] of chuteFlags) {
      const flag = await place('/assets/models/structures/waystone_beacon.glb', fx, fz, { scale: 0.5 });
      this.interactables.push({
        id,
        questId: 'q02_06',
        position: flag.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
        radius: 2.9,
        label: 'Collect Gorge Survey Beacon',
        sublabel: 'Watch out for timed rockfall tremors!',
        isActive: () => !pickedFlags.has(id) && !this.quests.isCompleted('q02_06'),
        onInteract: () => {
          pickedFlags.add(id);
          flag.visible = false;
          this.sfx?.playCollectible(flag.position);
          this.quests.advance('q02_06', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 7: Pulleys of Station Alpha (4 Pulley Gears) ---
    const pulleyCoords = [
      ['q02_07_p1', 16, 18],
      ['q02_07_p2', 22, 10],
      ['q02_07_p3', 13, 8],
      ['q02_07_p4', 19, 15],
    ];
    const fixedPulleys = new Set();
    for (const [id, px, pz] of pulleyCoords) {
      const pm = await assets.cloneStaticModel('/assets/models/items/item_pulley_gear.glb');
      const py = this.getTerrainHeight(px, pz) + 0.55;
      pm.position.set(px, py, pz);
      pm.scale.setScalar(1.3);
      this.root.add(pm);
      const entry = { mesh: pm, baseY: py, active: () => !fixedPulleys.has(id) && !this.quests.isCompleted('q02_07') };
      this.floatingItems.push(entry);
      this.interactables.push({
        id,
        questId: 'q02_07',
        position: pm.position.clone(),
        radius: 3.0,
        label: 'Install Cable Pulley Gear',
        sublabel: 'Quest: Pulleys of Station Alpha',
        isActive: entry.active,
        onInteract: () => {
          fixedPulleys.add(id);
          pm.visible = false;
          this.sfx?.playRepairHammer(pm.position);
          this.quests.advance('q02_07', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 8: Resonant Wind-Cave Echoes (Granite Cave Arch + 3 Echo Stones) ---
    const caveCenter = new THREE.Vector3(-26, this.getTerrainHeight(-26, -22), -22);
    const caveArch = new THREE.Mesh(
      new THREE.TorusGeometry(4.8, 1.4, 5, 8, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#4B5B6E', flatShading: true, roughness: 0.94 })
    );
    caveArch.position.set(caveCenter.x, caveCenter.y + 0.2, caveCenter.z);
    caveArch.rotation.y = 0.4;
    this.root.add(caveArch);

    const echoOffsets = [
      ['q02_08_e1', -2.5, 0.5],
      ['q02_08_e2', 0.0, -2.0],
      ['q02_08_e3', 2.4, 0.6],
    ];
    const attunedEchoes = new Set();
    for (const [id, ox, oz] of echoOffsets) {
      const ex = caveCenter.x + ox;
      const ez = caveCenter.z + oz;
      const stone = await place('/assets/models/structures/waystone_beacon.glb', ex, ez, { scale: 0.6 });
      this.spatialAudioEmitters.push({ type: 'waystone', position: stone.position.clone().add(new THREE.Vector3(0, 1.6, 0)) });
      this.interactables.push({
        id,
        questId: 'q02_08',
        position: stone.position.clone().add(new THREE.Vector3(0, 1.2, 0)),
        radius: 2.9,
        label: 'Resonate Wind-Cave Stone',
        sublabel: 'Quest: Echoes of the Wind-Cave',
        isActive: () => !attunedEchoes.has(id) && !this.quests.isCompleted('q02_08'),
        onInteract: () => {
          attunedEchoes.add(id);
          this.sfx?.playCompassPulse(stone.position);
          // Delayed mountain cave echo response!
          setTimeout(() => this.sfx?.playCompassPulse(stone.position), 380);
          this.spawnPulseRing(stone.position.clone(), '#66E6DB');
          this.quests.advance('q02_08', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 9: Eagle Stealth Gaze Cone (Aerie Ledge + Brass Spyglass!) ---
    const eagleMesh = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_eagle.glb');
    eagleMesh.scale.setScalar(1.3);
    this.root.add(eagleMesh);

    // Translucent golden-amber sweeping vision cone projected downward from the soaring eagle
    const coneGeo = new THREE.ConeGeometry(4.4, 9.5, 10, 1, true);
    coneGeo.translate(0, -4.75, 0);
    const coneMat = new THREE.MeshBasicMaterial({
      color: '#FFCA6B',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const gazeCone = new THREE.Mesh(coneGeo, coneMat);
    eagleMesh.add(gazeCone);

    this.eagle = {
      mesh: eagleMesh,
      gazeCone,
      center: new THREE.Vector3(24, this.getTerrainHeight(24, -28), -28),
      gazeGroundPos: new THREE.Vector3(24, 21.8, -28),
      baseRadius: 4.4,
    };

    // Cover boulders on Aerie Ledge
    await place('/assets/models/nature/rock_boulder_a.glb', 20, -25, { scale: 1.15, colliderCircle: 1.2 });
    await place('/assets/models/nature/rock_boulder_b.glb', 26, -24, { scale: 1.1, colliderCircle: 1.1 });

    const spyglass = await assets.cloneStaticModel('/assets/models/items/item_spyglass.glb');
    const spyY = this.getTerrainHeight(24, -31) + 0.55;
    spyglass.position.set(24, spyY, -31);
    spyglass.scale.setScalar(1.6);
    this.root.add(spyglass);
    const spyEntry = { mesh: spyglass, baseY: spyY, active: () => !this.quests.isCompleted('q02_09') };
    this.floatingItems.push(spyEntry);
    this.interactables.push({
      id: 'q02_09_spyglass',
      questId: 'q02_09',
      position: spyglass.position.clone(),
      radius: 2.9,
      label: 'Recover Brass Spyglass',
      sublabel: "Sneak past the Eagle's Gaze Cone",
      isActive: spyEntry.active,
      onInteract: () => {
        spyglass.visible = false;
        this.sfx?.playCollectible(spyglass.position);
        this.spawnPulseRing(spyglass.position.clone(), '#FFD15C');
        this.quests.complete('q02_09');
        this.refreshAllNpcMarkers();
      },
    });

    // --- QUEST 10: Hares of the Snowfield (3 Shy Snow Hares) ---
    const hareSpots = [
      ['q02_10_h1', -12, -28],
      ['q02_10_h2', 2, -26],
      ['q02_10_h3', -10, -40],
    ];
    for (let i = 0; i < hareSpots.length; i++) {
      const [id, hx, hz] = hareSpots[i];
      const hm = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_snow_hare.glb');
      hm.position.set(hx, this.getTerrainHeight(hx, hz), hz);
      this.root.add(hm);
      const entry = { id, mesh: hm, cx: hx, cz: hz, logged: this.quests.isCompleted('q02_10'), phase: i * 1.9 };
      this.snowHares.push(entry);
      this.interactables.push({
        id,
        questId: 'q02_10',
        position: hm.position,
        radius: 3.4,
        label: 'Observe Snow Hare',
        sublabel: 'Quest: Hares of the Snowfield',
        isActive: () => !entry.logged && !this.quests.isCompleted('q02_10'),
        onInteract: () => {
          entry.logged = true;
          this.sfx?.playCollectible(hm.position);
          this.spawnPulseRing(hm.position.clone(), '#F4F1E6');
          this.quests.advance('q02_10', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 11: Mirror of the Sun-Angle (3D Glowing Mirrors + Interactive Puzzle UI!) ---
    const mirrorCoords = [
      new THREE.Vector3(-10, this.getTerrainHeight(-10, -33) + 1.5, -33),
      new THREE.Vector3(-4, this.getTerrainHeight(-4, -36) + 1.5, -36),
      new THREE.Vector3(2, this.getTerrainHeight(2, -39) + 1.5, -39),
    ];
    const spireLockPos = new THREE.Vector3(4, this.getTerrainHeight(4, -50) + 3.2, -50);
    for (let i = 0; i < mirrorCoords.length; i++) {
      const p = mirrorCoords[i];
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.6, 1.5, 6),
        new THREE.MeshStandardMaterial({ color: '#D1AC77', flatShading: true, roughness: 0.55 })
      );
      ped.position.set(p.x, p.y - 0.75, p.z);
      this.root.add(ped);

      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.95, 0.14),
        new THREE.MeshStandardMaterial({ color: '#FFD15C', emissive: '#FFCA6B', emissiveIntensity: 0.85, flatShading: true })
      );
      glass.position.copy(p);
      glass.rotation.y = 0.5 - i * 0.35;
      this.root.add(glass);

      const nextTarget = i < mirrorCoords.length - 1 ? mirrorCoords[i + 1] : spireLockPos;
      const dist = p.distanceTo(nextTarget);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, dist, 6),
        new THREE.MeshBasicMaterial({ color: '#FFE566', transparent: true, opacity: this.quests.isCompleted('q02_11') ? 0.78 : 0.14 })
      );
      beam.position.copy(p).lerp(nextTarget, 0.5);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nextTarget.clone().sub(p).normalize());
      this.root.add(beam);
      this.mirrorBeams.push(beam);
    }

    this.interactables.push({
      id: 'q02_11_mirrors',
      questId: 'q02_11',
      position: mirrorCoords[1].clone(),
      radius: 4.0,
      label: 'Align Sun-Angle Mirrors',
      sublabel: 'Open Sun-Angle Reflector Puzzle',
      isActive: () => !this.quests.isCompleted('q02_11'),
      onInteract: () => {
        this.onOpenMirrorPuzzle?.(() => {
          for (const b of this.mirrorBeams) b.material.opacity = 0.85;
          this.sfx?.playCompassPulse(mirrorCoords[1]);
          this.spawnPulseRing(spireLockPos.clone(), '#FFD15C');
          this.quests.complete('q02_11');
          this.refreshAllNpcMarkers();
        });
      },
    });

    // --- QUEST 12: Second Seal: Summit Spire (Unlocks Map 3: Solis Cay!) ---
    const spireGate = await place('/assets/models/structures/gate_seal.glb', 4, -50, { scale: 1.18 });
    this.summitSpireGate = spireGate;
    this.collision.addCircle(1.3, -50, 1.1);
    this.collision.addCircle(6.7, -50, 1.1);
    this.spatialAudioEmitters.push({
      type: 'waystone',
      position: spireGate.position.clone().add(new THREE.Vector3(0, 4.2, 0)),
    });

    this.interactables.push({
      id: 'q02_12_summit_spire',
      questId: 'q02_12',
      position: spireGate.position.clone().add(new THREE.Vector3(0, 2.2, 0)),
      radius: 5.2,
      label: 'Awaken Summit Spire Seal',
      sublabel: 'Claim Mountain Shard & Unlock Solis Cay',
      isActive: () => true,
      onInteract: () => {
        if (this.quests.isCompleted('q02_12')) {
          this.state.setScreen('worldmap');
          return;
        }
        if (!this.quests.arePriorQuestsComplete('map_02_ironpeak')) {
          const prior = this.quests.getPriorCompletedCount('map_02_ironpeak');
          this.state.showToast(
            `Summit Spire is frost-sealed (${prior.done}/${prior.total} Ironpeak quests complete).`
          );
          return;
        }
        this.triggerSummitSealCeremony();
      },
    });

    // =========================================================================
    // 2. ALPINE PINE/LARCH FORESTS & JAGGED MOUNTAIN RING
    // =========================================================================
    const peaks = [
      ['mountain_peak_a.glb', -42, -98, 2.0, 0.1],
      ['mountain_peak_b.glb', 38, -104, 2.1, -0.3],
      ['mountain_peak_a.glb', 94, -44, 1.85, 0.9],
      ['mountain_peak_b.glb', -94, -36, 1.85, -0.8],
      ['mountain_peak_a.glb', -88, 52, 1.65, 1.4],
      ['mountain_peak_b.glb', 88, 56, 1.65, -1.5],
    ];
    for (const [f, x, z, s, r] of peaks) {
      const m = await assets.cloneStaticModel(`/assets/models/nature/${f}`, { castShadow: false, receiveShadow: false });
      m.position.set(x, 2, z);
      m.scale.setScalar(s);
      m.rotation.y = r;
      this.root.add(m);
    }

    const alpineTrees = [
      ['tree_pine_a.glb', -22, 42, 1.15],
      ['tree_pine_b.glb', 4, 45, 1.1],
      ['tree_larch_a.glb', -18, 28, 1.12],
      ['tree_larch_a.glb', -10, 12, 1.18],
      ['tree_larch_a.glb', -14, -6, 1.15],
      ['tree_larch_a.glb', 2, -2, 1.1],
      ['tree_pine_a.glb', 12, 22, 1.2],
      ['tree_pine_b.glb', 28, 22, 1.15],
      ['tree_pine_a.glb', -32, 4, 1.2],
      ['tree_larch_a.glb', -24, -12, 1.12],
      ['tree_pine_a.glb', 12, -16, 1.15],
      ['tree_pine_b.glb', -18, -32, 1.1],
      ['tree_pine_a.glb', 16, -38, 1.12],
      ['tree_larch_a.glb', -8, -44, 1.05],
      ['tree_pine_b.glb', 18, -48, 1.1],
      ['tree_pine_a.glb', -28, -42, 1.18],
    ];
    for (let i = 0; i < alpineTrees.length; i++) {
      const [file, tx, tz, sc] = alpineTrees[i];
      await place(`/assets/models/nature/${file}`, tx, tz, {
        scale: sc,
        rotY: i * 1.1,
        isFoliage: true,
        sway: 0.02,
        highOnly: i % 5 >= 3,
        colliderCircle: 0.55,
      });
    }

    // =========================================================================
    // 3. SIX ALPINE NPCs WITH OVERHEAD '!' / '?' MARKERS
    // =========================================================================
    await this._spawnNpc({
      id: 'npc_hilda',
      name: 'Foreman Hilda',
      role: 'Expedition Lead',
      x: -11,
      z: 45,
      rotY: 0.35,
      tint: { id: 'hilda', primaryHex: '#C96846', secondaryHex: '#122B5C', trimHex: '#E8B858' },
      hatPath: '/assets/models/characters/hat_alpine_beanie.glb',
      getDialogue: () => {
        if (this.quests.isCompleted('q02_12')) {
          return 'Summit Spire shines bright across the peaks! Open your World Map to sail for Solis Cay.';
        }
        if (this.quests.arePriorQuestsComplete('map_02_ironpeak')) {
          return 'Every ridge task is complete! Ascend past the mirrors to awaken the Summit Spire Seal!';
        }
        return 'Welcome to Ironpeak Ridge! Scale our chalk-marked ledges with Jump+Move, and kindle the watchfire braziers so the alpine snowline never drains your warmth.';
      },
    });

    await this._spawnNpc({
      id: 'npc_doran',
      name: 'Doran',
      role: 'Ironpeak Blacksmith',
      x: -25,
      z: 20,
      rotY: 0.85,
      tint: { id: 'doran', primaryHex: '#956A59', secondaryHex: '#3A4454', trimHex: '#FFCA6B' },
      hatPath: '/assets/models/characters/hair_traveler_bun.glb',
      getDialogue: () =>
        this.quests.isCompleted('q02_03')
          ? 'My pack mule made it safe and sound with the iron ingots! Fine escort work, Wayfarer.'
          : 'My laden pack mule is waiting down at Basecamp! Guide it up the switchback road here to Old Ore Foundry.',
    });

    await this._spawnNpc({
      id: 'npc_yara',
      name: 'Yara',
      role: 'Alpine Naturalist',
      x: -4,
      z: 2,
      rotY: 0.2,
      tint: { id: 'yara', primaryHex: '#3F6F6B', secondaryHex: '#122B5C', trimHex: '#8CF2E0' },
      hatPath: '/assets/models/characters/hat_naturalist_hood.glb',
      getDialogue: () =>
        !this.quests.isCompleted('q02_04')
          ? 'A stubborn mountain ram is guarding Larch Pass! Grab that mineral salt-lick beside my camp and place it off the trail to distract him.'
          : 'Look out for glowing frost-mint herbs and shy white snow hares up above the snowline!',
    });

    await this._spawnNpc({
      id: 'npc_orik',
      name: 'Orik',
      role: 'Cable Gondolier',
      x: 20,
      z: 16,
      rotY: -1.1,
      tint: { id: 'orik', primaryHex: '#7B8996', secondaryHex: '#0E3C52', trimHex: '#FFD15C' },
      hatPath: '/assets/models/characters/hat_tinker_goggles.glb',
      getDialogue: () =>
        this.quests.isCompleted('q02_07')
          ? 'Station Alpha winch gears are spinning smooth as silk!'
          : 'Four iron cable pulley gears rattled loose around Station Alpha—bolt all four back into place for me!',
    });

    await this._spawnNpc({
      id: 'npc_kest',
      name: 'Kest',
      role: 'Ridge Mountaineer',
      x: 17,
      z: -6,
      rotY: -0.6,
      tint: { id: 'kest', primaryHex: '#E8B858', secondaryHex: '#122B5C', trimHex: '#F4F1E6' },
      hatPath: '/assets/models/characters/hat_scout_brim.glb',
      getDialogue: () =>
        !this.quests.isCompleted('q02_06')
          ? 'Time your dash between rockfall tremors in Iron Gorge to grab our three beacons—and stay low beneath the golden eagle on Aerie Ledge!'
          : 'Watch the eagle gaze cone up on Aerie Ledge—crouch behind boulders until it sweeps clear!',
    });

    await this._spawnNpc({
      id: 'npc_nora',
      name: 'Nora',
      role: 'Signal-Keeper',
      x: -7,
      z: -31,
      rotY: 0.45,
      tint: { id: 'nora', primaryHex: '#F4F1E6', secondaryHex: '#4B96B8', trimHex: '#FFD15C' },
      hatPath: '/assets/models/characters/hair_bob_braid.glb',
      getDialogue: () =>
        !this.quests.isCompleted('q02_08')
          ? 'Tune the three humming echo stones inside the western Wind-Cave, then help me align our three Sun-Angle Mirrors right here!'
          : 'Inspect the central brass reflector pedestal to bounce sunlight straight into the Summit Spire lock!',
    });

    this.refreshAllNpcMarkers();
    this.applyQuality(this._qualityConfig);
  }

  async _spawnBrazier(id, x, z, initiallyLit, isQuestTarget) {
    const mesh = await assets.cloneStaticModel('/assets/models/structures/watchfire_brazier.glb');
    const y = this.getTerrainHeight(x, z);
    mesh.position.set(x, y, z);
    this.root.add(mesh);
    this.collision.addCircle(x, z, 0.85);

    const light = new THREE.PointLight('#FF9E44', initiallyLit ? 4.2 : 0.0, 16, 1.6);
    light.position.set(0, 2.3, 0);
    mesh.add(light);

    const brazier = { id, pos: mesh.position.clone(), lit: initiallyLit, light };
    this.braziers.push(brazier);
    this.spatialAudioEmitters.push({ type: 'brazier', position: mesh.position.clone().add(new THREE.Vector3(0, 1.6, 0)) });

    if (isQuestTarget) {
      this.interactables.push({
        id,
        questId: 'q02_02',
        position: mesh.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
        radius: 3.4,
        label: 'Kindle Watchfire Brazier',
        sublabel: 'Restores Thermal Warmth in snow zones',
        isActive: () => !brazier.lit && !this.quests.isCompleted('q02_02'),
        onInteract: () => {
          brazier.lit = true;
          brazier.light.intensity = 4.2;
          this.sfx?.playCollectible(mesh.position);
          this.spawnPulseRing(mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0)), '#FFCA6B');
          this.quests.advance('q02_02', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }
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
    this.collision.addCircle(x, z, 0.55);

    if (hatPath) {
      const sock = npcRoot.getObjectByName('socket_head');
      if (sock) sock.add(await assets.cloneStaticModel(hatPath));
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
      radius: 3.3,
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
      const marker = this.quests.getNpcMarker(npc.id, 'map_02_ironpeak');
      npc.markerSprite.visible = Boolean(marker);
      if (marker) {
        npc.markerSprite.material.map = marker === '!' ? this._markerTexExclaim : this._markerTexQuestion;
        npc.markerSprite.material.needsUpdate = true;
      }
    }
  }

  async triggerSummitSealCeremony() {
    if (this.sealAnimation || this.quests.isCompleted('q02_12')) return;
    const gatePos = this.summitSpireGate.position.clone();
    this.sfx?.playWaygateSealUnlock();

    const shard = await assets.cloneStaticModel('/assets/models/items/item_compass_shard.glb', { castShadow: false });
    shard.position.copy(gatePos).add(new THREE.Vector3(0, 3.2, 0));
    shard.scale.setScalar(2.4);
    this.root.add(shard);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.35, 36, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: '#E8B858', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.copy(gatePos).add(new THREE.Vector3(0, 18, 0));
    this.root.add(beam);

    this.spawnPulseRing(gatePos.clone().add(new THREE.Vector3(0, 0.6, 0)), '#E8B858');
    this.sealAnimation = { age: 0, duration: 3.2, shard, beam, gatePos };

    this.quests.complete('q02_12');
    this.refreshAllNpcMarkers();
    this.onSealCeremony?.({
      sealName: 'Summit Spire Seal',
      shardName: 'Mountain Shard',
      unlockedMapName: 'Solis Cay (Map 3)',
    });
  }

  spawnPulseRing(origin, colorHex = '#E8B858') {
    const geo = new THREE.RingGeometry(0.4, 0.72, 16);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.copy(origin);
    ring.position.y += 0.18;
    this.root.add(ring);
    this.pulseRings.push({ mesh: ring, age: 0, maxAge: 1.35 });
  }

  getTrackedObjectivePosition() {
    const active = this.state.getActiveQuest();
    if (!active) return null;
    if (active.id === 'q02_03' && this.mule) {
      return this.mule.state === 'following' ? this.mule.targetPos : this.mule.mesh.position;
    }
    const target = this.interactables.find((i) => i.questId === active.id && (!i.isActive || i.isActive()));
    if (target) return target.position;
    if (active.id === 'q02_12' && this.summitSpireGate) return this.summitSpireGate.position;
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
    if (this.particleMesh) {
      this.particleMesh.count = Math.max(28, Math.floor(this.maxParticles * cfg.particleRatio));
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
    return best;
  }

  update(dt, elapsed, playerPos, { isCrouching = false, onFrostRespawn = null, onEagleSpotted = null } = {}) {
    // 1. NPCs & bobbing overhead markers
    for (const npc of this.npcEntries) {
      npc.mixer.update(dt);
      if (npc.markerSprite.visible) {
        npc.markerSprite.position.y = 2.45 + Math.sin(elapsed * 3.1 + npc.root.position.x) * 0.14;
      }
    }

    // 2. Thermal Warmth Gauge logic (drains in snow zones, refills near lit watchfires!)
    if (playerPos) {
      const nearLitBrazier = this.braziers.find((b) => b.lit && b.pos.distanceTo(playerPos) < 6.8);
      let warmth = this.state.runtime.warmth ?? 100;
      if (nearLitBrazier) {
        warmth = Math.min(100, warmth + 34 * dt);
      } else if (playerPos.y >= this.snowlineY) {
        const chillRate = 4.8 + Math.max(0, (playerPos.y - this.snowlineY) * 0.22);
        warmth = Math.max(0, warmth - chillRate * dt);
        if (warmth <= 0.1) {
          warmth = 100;
          const safeBrazier = this.braziers.find((b) => b.lit) || { pos: this.spawnPoint };
          this.state.showToast('Frostbite chill! Restored warmth beside the nearest watchfire.');
          onFrostRespawn?.(safeBrazier.pos.clone().add(new THREE.Vector3(1.5, 0.2, 1.5)));
        }
      } else {
        warmth = Math.min(100, warmth + 10 * dt);
      }
      this.state.runtime.warmth = warmth;
    }

    // 3. Timed Rockfall Tremors & tumbling boulders in Iron Gorge
    this.rockfallTimer -= dt;
    this.tremorShake = Math.max(0, this.tremorShake - dt * 1.4);
    if (this.rockfallTimer <= 0) {
      this.rockfallTimer = 6.8;
      this.tremorShake = 0.65;
      if (playerPos && Math.hypot(playerPos.x - 22, playerPos.z + 10) < 34) {
        this.ambience?._triggerStoneSlide(new THREE.Vector3(22, 18, -10));
      }
      for (let i = 0; i < this.rockfallBoulders.length; i++) {
        const rb = this.rockfallBoulders[i];
        rb.active = true;
        rb.t = -i * 0.18;
        rb.mesh.visible = true;
      }
    }
    for (const rb of this.rockfallBoulders) {
      if (!rb.active) continue;
      rb.t += dt * 0.42;
      if (rb.t >= 1) {
        rb.active = false;
        rb.mesh.visible = false;
      } else if (rb.t >= 0) {
        const x = THREE.MathUtils.lerp(rb.start.x, rb.end.x, rb.t);
        const z = THREE.MathUtils.lerp(rb.start.z, rb.end.z, rb.t);
        const y = this.getTerrainHeight(x, z) + 0.55 + Math.abs(Math.sin(rb.t * 14)) * 0.45;
        rb.mesh.position.set(x, y, z);
        rb.mesh.rotation.x += dt * 7;
        rb.mesh.rotation.z += dt * 4;
        if (playerPos && rb.mesh.position.distanceTo(playerPos) < 1.35) {
          this.state.showToast('Bumped by a falling boulder! Time your dash between tremors.');
          playerPos.x -= 2.2;
        }
      }
    }

    // 4. Pack Mule Escort AI (Quest 3)
    if (this.mule && this.mule.state === 'following' && playerPos) {
      const mm = this.mule.mesh;
      const dx = playerPos.x - mm.position.x;
      const dz = playerPos.z - mm.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2.4) {
        const step = Math.min(dist - 2.2, 4.4 * dt);
        const nx = mm.position.x + (dx / dist) * step;
        const nz = mm.position.z + (dz / dist) * step;
        mm.position.set(nx, this.getTerrainHeight(nx, nz), nz);
        mm.rotation.y = Math.atan2(dx, dz);
      }
      if (mm.position.distanceTo(this.mule.targetPos) < 6.0) {
        this.mule.state = 'arrived';
        this.sfx?.playWildlifeCall('ram_grunt', mm.position);
        this.spawnPulseRing(mm.position.clone(), '#E8B858');
        this.quests.complete('q02_03');
        this.refreshAllNpcMarkers();
      }
    }

    // 5. Mountain Ram Salt-Lick Distraction AI (Quest 4)
    if (this.ram && this.ram.distracted) {
      const rm = this.ram.mesh;
      const dx = this.ram.lureTarget.x - rm.position.x;
      const dz = this.ram.lureTarget.z - rm.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.1) {
        const nx = rm.position.x + (dx / d) * 3.6 * dt;
        const nz = rm.position.z + (dz / d) * 3.6 * dt;
        rm.position.set(nx, this.getTerrainHeight(nx, nz), nz);
        rm.rotation.y = Math.atan2(dx, dz);
      } else {
        rm.rotation.x = Math.sin(elapsed * 4) * 0.16; // Happily munching salt-lick!
      }
    }

    // 6. Alpine Eagle Stealth Gaze Cone AI (Quest 9)
    if (this.eagle) {
      this.eagleAlertCooldown = Math.max(0, this.eagleAlertCooldown - dt);
      const a = elapsed * 0.65;
      const ex = this.eagle.center.x + Math.sin(a) * 7.5;
      const ez = this.eagle.center.z + Math.cos(a * 0.5) * 4.5;
      const ey = this.getTerrainHeight(ex, ez) + 8.6;
      this.eagle.mesh.position.set(ex, ey, ez);
      this.eagle.mesh.rotation.y = Math.atan2(Math.cos(a) * 7.5, -Math.sin(a * 0.5) * 2.25);

      // Naturalist perk shrinks eagle gaze cone width by 45%!
      const aggroMult = this.state.getAvatar()?.perk?.modifiers?.wildlifeAggroRadiusMult ?? 1.0;
      const effectiveRadius = this.eagle.baseRadius * aggroMult * (isCrouching ? 0.6 : 1.0);
      this.eagle.gazeCone.scale.set(aggroMult, 1, aggroMult);

      if (
        playerPos &&
        !this.quests.isCompleted('q02_09') &&
        this.eagleAlertCooldown <= 0 &&
        Math.hypot(playerPos.x - ex, playerPos.z - ez) < effectiveRadius &&
        Math.abs(playerPos.y - this.eagle.center.y) < 4.5
      ) {
        this.eagleAlertCooldown = 2.5;
        this.ambience?._triggerEagleCry(this.eagle.mesh.position);
        this.state.showToast('Spotted by the Alpine Eagle! Crouch (C) or slip behind cover when its golden cone sweeps past.');
        onEagleSpotted?.(new THREE.Vector3(19, this.getTerrainHeight(19, -23), -23));
      }
    }

    // 7. Snow Hares gentle hopping
    for (const h of this.snowHares) {
      const a = elapsed * 1.1 + h.phase;
      const nx = h.cx + Math.cos(a) * 2.1;
      const nz = h.cz + Math.sin(a) * 1.8;
      const hop = Math.abs(Math.sin(elapsed * 5 + h.phase)) * 0.25;
      h.mesh.position.set(nx, this.getTerrainHeight(nx, nz) + hop, nz);
      h.mesh.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    }

    // 8. Drifting alpine snow particles + foliage wind sway
    if (this.particleMesh) {
      const dummy = this._dummy;
      for (let i = 0; i < this.particleMesh.count; i++) {
        const p = this._particleData[i];
        const y = p.baseY - ((elapsed * p.fallSpeed + p.phase) % 10);
        const x = p.x + Math.sin(elapsed * 0.8 + p.phase) * p.drift;
        dummy.position.set(x, y, p.z);
        dummy.rotation.set(elapsed, elapsed * 0.7, 0);
        dummy.scale.setScalar(0.8);
        dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, dummy.matrix);
      }
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    if (this._qualityConfig.foliageWindSway) {
      for (const f of this.foliageEntries) {
        if (!f.obj.visible) continue;
        f.obj.rotation.z = f.baseRotZ + Math.sin(elapsed * 2.4 + f.phase) * f.sway;
      }
    }

    // 9. Floating items, seal animation & pulse rings
    for (const fi of this.floatingItems) {
      fi.mesh.visible = fi.active();
      if (!fi.mesh.visible) continue;
      fi.mesh.rotation.y += dt * 1.5;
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
    this.scene.remove(this.root);
    this.root.traverse((obj) => {
      if (obj.isMesh && obj.geometry) obj.geometry.dispose();
    });
    this._markerTexExclaim.dispose();
    this._markerTexQuestion.dispose();
  }
}
