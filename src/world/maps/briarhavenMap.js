import * as THREE from 'three';
import { assets } from '../../core/assets.js';
import { WorldCollision } from '../collision.js';
import { TerrainGrounder, createContactShadow, createQuestDiamondTexture } from '../terrainUtils.js';
import { getBiomeTerrainTextures, getCobblestoneTextures, getStylizedWaterTexture } from '../../rendering/stylizedTextures.js';

function createQuestMarkerTexture(symbol) {
  return createQuestDiamondTexture(symbol);
}

/**
 * Complete Playable Map 1 — Briarhaven (Town).
 * Inspired directly by the Briarhaven reference composition:
 *   - Winding aqua brook with cattails, lily pads & terraced sandstone riverbanks
 *   - Arched wooden plank footbridge with full slope & handrail collision
 *   - Clocktower Square, Guildhall, Bakery, Market Lane, Cottages, Fenced Coop, Dock & Dawnbreak Gate
 *   - All 10 structured Briarhaven quests, 6 interactive NPCs with '!' / '?' markers,
 *     living wildlife AI (bread-lured sheepdog, scurrying foxes, pecking chickens, circling gulls),
 *     live dusk fog shift for Dock Lanterns, and Dawnbreak Gate Seal unlock animation!
 */
export class BriarhavenMap {
  constructor(gameScene, state, questManager, { sfx, ambience, onOpenChimePuzzle, onSealCeremony } = {}) {
    this.gameScene = gameScene;
    this.scene = gameScene.scene;
    this.state = state;
    this.quests = questManager;
    this.sfx = sfx || null;
    this.ambience = ambience || null;
    this.onOpenChimePuzzle = onOpenChimePuzzle || null;
    this.onSealCeremony = onSealCeremony || null;

    this.root = new THREE.Group();
    this.root.name = 'Map01_Briarhaven';
    this.scene.add(this.root);

    this.waterLevel = 0.0;
    this.worldHalfSize = 68;
    this.spawnPoint = new THREE.Vector3(-2.2, 2.2, 11.5);

    this.bridgeSpec = {
      cx: 8.5,
      cz: -4.0,
      halfLen: 3.9,
      halfWid: 1.48,
      baseY: 0.36,
      archH: 0.96,
      rampExt: 1.35,
    };

    this.dockSpec = {
      cx: 4.4,
      cz: 22.0,
      width: 5.6,
      depth: 3.1,
      y: 1.05,
    };

    this.collision = new WorldCollision((x, z) => this.getTerrainHeight(x, z));

    // Dynamic world collections
    this.foliageEntries = [];
    this.npcEntries = []; // { id, name, role, root, mixer, markerSprite, baseY }
    this.interactables = [];
    this.floatingItems = [];
    this.pulseRings = [];
    this.spatialAudioEmitters = [];

    // Wildlife AI collections
    this.sheepdog = null;
    this.foxes = [];
    this.chickens = [];
    this.gulls = [];

    // Quest-specific runtime flags (also synchronized with saved quest state)
    this.hasMillstone = false;
    this.hasBreadLoaf = false;
    this.planksCollected = 0;
    this.lanternsLit = 0;
    this.duskBlend = 0; // 0 = bright morning, 1 = cozy dusk fog during Quest 8
    this.targetDuskBlend = 0;
    this.sealAnimation = null; // { age, duration, shardMesh, beams[] }

    this._wildlifeCallTimer = 5.0;
    this._markerTexExclaim = createQuestMarkerTexture('!');
    this._markerTexQuestion = createQuestMarkerTexture('?');
    this._qualityConfig = {
      foliageRatio: 1.0,
      foliageWindSway: true,
      waterHighDetail: true,
      particleRatio: 1.0,
    };

    // Cached morning vs dusk lighting colors for Quest 8 smooth atmosphere transition
    this._cDayBg = new THREE.Color('#5BBCCD');
    this._cDuskBg = new THREE.Color('#2E4674');
    this._cDayFog = new THREE.Color('#AEC3BE');
    this._cDuskFog = new THREE.Color('#59658A');
    this._cDaySun = new THREE.Color('#FFE8C2');
    this._cDuskSun = new THREE.Color('#FF9E68');
    this._tmpColor = new THREE.Color();
    this._dummy = new THREE.Object3D();
    this._surfScratch = { y: 0, normalY: 1, hit: false };
    this.grounder = null;

    this._buildFlatTerrain();
    this._buildWaterBrook();
    this._buildAtmosphericParticles();
  }

  getBrookCenterX(z) {
    return 8.5 + Math.sin(z * 0.062) * 5.2 + Math.cos(z * 0.028) * 2.1;
  }

  getTerrainHeight(x, z) {
    if (this.grounder) return this.grounder.sampleHeight(x, z);
    return this._analyticalTerrainHeight(x, z);
  }

  sampleGroundNormalY(x, z) {
    return this.grounder ? this.grounder.sampleSurface(x, z, this._surfScratch).normalY : 1;
  }

  _analyticalTerrainHeight(x, z) {
    const brookX = this.getBrookCenterX(z);
    const distBrook = Math.abs(x - brookX);

    let h =
      1.65 +
      Math.sin(x * 0.052 + 0.4) * 0.85 +
      Math.cos(z * 0.048 - 0.3) * 0.95 +
      Math.sin((x + z) * 0.032) * 0.65;

    // Smooth village square & market terrace around (-8, 12)
    const sqDist = Math.hypot(x + 8, z - 12);
    if (sqDist < 19) {
      const t = THREE.MathUtils.smoothstep(sqDist, 7, 19);
      h = THREE.MathUtils.lerp(2.05, h, t);
    }

    // Flat pasture pad for fenced chicken coop around (22, -14)
    const coopDist = Math.hypot(x - 22, z + 14);
    if (coopDist < 12) {
      const t = THREE.MathUtils.smoothstep(coopDist, 5, 12);
      h = THREE.MathUtils.lerp(2.1, h, t);
    }

    // Northern Dawnbreak Gate scenic ridge (10, -44)
    const gateDist = Math.hypot(x - 10, z + 44);
    if (gateDist < 18) {
      const t = 1 - THREE.MathUtils.smoothstep(gateDist, 4, 18);
      h += t * 2.45;
    }

    // Gentle valley foothill rim
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));
    if (edgeDist > 52) {
      const t = (edgeDist - 52) / 22;
      h += t * t * 9.5;
    }

    // Carve sandstone banks & aqua stream bed
    if (distBrook < 6.4) {
      const bankT = THREE.MathUtils.smoothstep(distBrook, 2.4, 6.4);
      const bedY = -1.15 + Math.sin(z * 0.2) * 0.12;
      h = THREE.MathUtils.lerp(bedY, h, bankT);
    }

    return h;
  }

  getWalkableHeight(x, z) {
    return this.collision.sampleWalkableSurface(x, z).y;
  }

  resolveHorizontalMovement(prevX, prevZ, nextX, nextZ, radius = 0.42) {
    return this.collision.resolveMovement(prevX, prevZ, nextX, nextZ, radius, this.worldHalfSize - 4);
  }

  getSurfaceType(x, z, y, isSwimming = false) {
    if (isSwimming && y < this.waterLevel - 0.35) return 'underwater';
    const sample = this.collision.sampleWalkableSurface(x, z);
    if (sample.surfaceHint) return sample.surfaceHint; // 'wood' on arched bridge & Brookside Dock
    if (y <= this.waterLevel + 0.18) return 'water_shallow';

    const distBrook = Math.abs(x - this.getBrookCenterX(z));
    if (distBrook < 5.6 && y < 1.48) return 'sand';

    // Stone cobblestone around Clocktower Square, Guildhall & Dawnbreak Gate
    if (
      Math.hypot(x + 12, z - 15) < 7.0 ||
      Math.hypot(x + 10, z - 24) < 6.0 ||
      Math.hypot(x - 10, z + 44) < 5.8
    ) {
      return 'stone';
    }
    return 'grass';
  }

  getSpatialAudioEmitters() {
    return this.spatialAudioEmitters;
  }

  _buildFlatTerrain() {
    const size = 154;
    const segs = 92;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setXYZ(i, x, this.getTerrainHeight(x, z), z);
    }
    geo.computeVertexNormals();

    const fPos = geo.attributes.position;
    const fNorm = geo.attributes.normal;
    const colors = new Float32Array(fPos.count * 3);

    const cMeadowLit = new THREE.Color('#B4C77B');
    const cMeadowMid = new THREE.Color('#8BA86A');
    const cMeadowShade = new THREE.Color('#668255');
    const cSandPeach = new THREE.Color('#F5B886');
    const cSandTan = new THREE.Color('#D9B487');
    const cClay = new THREE.Color('#AD806A');
    const cDirt = new THREE.Color('#C9A570');
    const cCobble = new THREE.Color('#CBC3AF');
    const cHillCool = new THREE.Color('#789A72');
    const tmp = new THREE.Color();

    for (let i = 0; i < fPos.count; i++) {
      const cx = fPos.getX(i);
      const cy = fPos.getY(i);
      const cz = fPos.getZ(i);
      const ny = fNorm.getY(i);
      const nx = fNorm.getX(i);

      const distBrook = Math.abs(cx - this.getBrookCenterX(cz));
      const onBridgeRoad =
        Math.abs((cx + 5) * 0.74 + (cz - 12) * 0.67) < 2.25 && cz < 16 && cz > -6 && cx > -14 && cx < 11;
      const onGateRoad = Math.abs(cx - 10) < 2.2 && cz < -4 && cz > -42;
      const onDockRoad = Math.abs(cx - 0.5) < 2.0 && cz > 12 && cz < 23;
      const onSquareCobble = Math.hypot(cx + 10, cz - 15) < 7.2;

      if (cy < 0.15) {
        tmp.copy(cClay);
      } else if (distBrook < 5.6 && (cy < 1.45 || ny < 0.92)) {
        tmp.copy(nx > 0 ? cSandPeach : cSandTan);
      } else if (onSquareCobble) {
        tmp.copy(cCobble);
      } else if (onBridgeRoad || onGateRoad || onDockRoad) {
        tmp.copy(cDirt);
      } else if (cy > 5.2) {
        tmp.copy(cHillCool);
      } else if (ny < 0.88) {
        tmp.copy(cMeadowShade);
      } else {
        const patch = 0.5 + 0.5 * Math.sin(cx * 0.18) * Math.cos(cz * 0.18);
        tmp.copy(cMeadowMid).lerp(cMeadowLit, patch);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const texSet = getBiomeTerrainTextures('meadow');
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: texSet.map,
      bumpMap: texSet.bumpMap,
      bumpScale: 0.12,
      flatShading: false,
      roughness: 0.92,
      metalness: 0.0,
    });

    this.terrainMesh = new THREE.Mesh(geo, mat);
    this.terrainMesh.name = 'BriarhavenTerrain';
    this.terrainMesh.receiveShadow = true;
    this.root.add(this.terrainMesh);
    this.grounder = new TerrainGrounder(this.terrainMesh, (x, z) => this._analyticalTerrainHeight(x, z));
    this._buildCobblestoneVillageRoads();
  }

  _buildCobblestoneVillageRoads() {
    // Hand-painted storybook cobblestone road strips matching Picture 2!
    const cobble = getCobblestoneTextures();
    const roadMat = new THREE.MeshStandardMaterial({
      map: cobble.map,
      bumpMap: cobble.bumpMap,
      bumpScale: 0.15,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const addRibbon = (waypoints, width) => {
      const segs = 28;
      const verts = [];
      const uvs = [];
      const indices = [];
      const curve = new THREE.CatmullRomCurve3(waypoints.map(([x, z]) => new THREE.Vector3(x, 0, z)));
      const len = curve.getLength();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const p = curve.getPoint(t);
        const tan = curve.getTangent(t);
        const nx = -tan.z;
        const nz = tan.x;
        const lX = p.x + nx * (width * 0.5);
        const lZ = p.z + nz * (width * 0.5);
        const rX = p.x - nx * (width * 0.5);
        const rZ = p.z - nz * (width * 0.5);
        const lY = this._analyticalTerrainHeight(lX, lZ) + 0.045;
        const rY = this._analyticalTerrainHeight(rX, rZ) + 0.045;
        verts.push(lX, lY, lZ, rX, rY, rZ);
        uvs.push(0, t * (len / 2.6), width / 2.6, t * (len / 2.6));
        if (i < segs) {
          const base = i * 2;
          indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, roadMat);
      mesh.receiveShadow = true;
      this.root.add(mesh);
    };

    // Main Market Lane -> Arched Stone-and-Timber Footbridge
    addRibbon([[-11.5, 16.5], [-6.0, 12.2], [-1.5, 8.2], [2.4, 2.5], [5.4, -3.5]], 3.3);
    // Clocktower Square -> Brookside Dock Lane
    addRibbon([[-9.5, 15.5], [-3.5, 16.0], [0.6, 19.5]], 2.6);
    // Clocktower Square Plaza Circle
    const plazaGeo = new THREE.CircleGeometry(6.8, 28);
    plazaGeo.rotateX(-Math.PI / 2);
    const pPos = plazaGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const wx = pPos.getX(i) - 10.0;
      const wz = pPos.getZ(i) + 15.0;
      pPos.setXYZ(i, wx, this._analyticalTerrainHeight(wx, wz) + 0.04, wz);
    }
    plazaGeo.computeVertexNormals();
    const plazaMesh = new THREE.Mesh(plazaGeo, roadMat);
    plazaMesh.receiveShadow = true;
    this.root.add(plazaMesh);
  }

  _buildWaterBrook() {
    const geo = new THREE.PlaneGeometry(34, 146, 26, 64);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    this._waterBaseY = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const localX = pos.getX(i);
      const z = pos.getZ(i);
      pos.setXYZ(i, localX + this.getBrookCenterX(z), this.waterLevel, z);
      this._waterBaseY[i] = this.waterLevel;
    }
    geo.computeVertexNormals();

    this._waterRippleTex = getStylizedWaterTexture().clone();
    this._waterRippleTex.needsUpdate = true;
    this._waterRippleTex.repeat.set(6, 22);

    this.waterMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#48B4C2'),
      emissive: new THREE.Color('#134A5E'),
      emissiveIntensity: 0.16,
      bumpMap: this._waterRippleTex,
      bumpScale: 0.18,
      flatShading: false,
      roughness: 0.14,
      metalness: 0.18,
      transparent: true,
      opacity: 0.88,
    });
    this.waterMesh = new THREE.Mesh(geo, this.waterMaterial);
    this.waterMesh.name = 'BriarhavenBrook';
    this.waterMesh.receiveShadow = true;
    this.root.add(this.waterMesh);

    // High-preset animated pale-mint shoreline foam ribbons
    this.foamGroup = new THREE.Group();
    const foamMat = new THREE.MeshBasicMaterial({ color: '#E8F4D8', transparent: true, opacity: 0.68 });
    this.foamPatches = [];
    for (let z = -54; z <= 54; z += 4.5) {
      const cx = this.getBrookCenterX(z);
      for (const side of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 3.2), foamMat);
        m.position.set(cx + side * 3.15, this.waterLevel + 0.03, z);
        m.rotation.y = Math.cos(z * 0.062) * 0.25;
        this.foamGroup.add(m);
        this.foamPatches.push({ mesh: m, baseX: m.position.x, side, phase: z * 0.3 });
      }
    }
    this.root.add(this.foamGroup);
  }

  _buildAtmosphericParticles() {
    this.maxParticles = 240;
    const pGeo = new THREE.TetrahedronGeometry(0.085, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: '#FFEF9A', transparent: true, opacity: 0.85 });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.frustumCulled = false;

    this._particleData = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.maxParticles; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 4 + ((i * 7.31) % 48);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const baseY = Math.max(0.6, this.getTerrainHeight(x, z)) + 0.6 + ((i * 1.73) % 4.5);
      this._particleData.push({
        x,
        z,
        baseY,
        speed: 0.4 + (i % 7) * 0.12,
        phase: i * 0.7,
        scale: 0.65 + (i % 5) * 0.18,
      });
      dummy.position.set(x, baseY, z);
      dummy.scale.setScalar(0.8);
      dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.root.add(this.particleMesh);
  }

  async populate() {
    this.collision.clear();
    this.collision.addBridgeDeck(this.bridgeSpec);
    this.collision.addFlatDeck(this.dockSpec);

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
          phase: x * 0.37 + z * 0.21,
          highOnly,
        });
      }
      return obj;
    };

    // =========================================================================
    // 1. ARCHED WOODEN BRIDGE, VILLAGE STRUCTURES & BROOKSIDE DOCK
    // =========================================================================

    // Arched wooden plank footbridge over Briarhaven Brook
    const bridge = await assets.cloneStaticModel('/assets/models/structures/bridge_wood.glb');
    bridge.position.set(this.bridgeSpec.cx, this.bridgeSpec.baseY, this.bridgeSpec.cz);
    bridge.rotation.y = Math.PI / 2;
    bridge.scale.set(1.06, 1.0, 1.06);
    this.root.add(bridge);

    // Brookside Dock extending over the southern stream bend
    const dock = await assets.cloneStaticModel('/assets/models/structures/bamboo_pier.glb');
    dock.position.set(this.dockSpec.cx, -0.75, this.dockSpec.cz);
    dock.rotation.y = Math.PI / 2;
    this.root.add(dock);

    // Clocktower Square: Clocktower + Wayfarer Guildhall
    const clocktower = await place('/assets/models/structures/briarhaven_clocktower.glb', -15, 16, {
      rotY: 0.78,
      colliderBox: [4.2, 4.2],
    });
    await place('/assets/models/structures/briarhaven_guildhall.glb', -9, 25, {
      rotY: 0.15,
      colliderBox: [8.4, 7.0],
    });

    // Baker Tomas's Bakery Cottage + 2 Residential Cottages (for Quest 9 Letters!)
    const bakery = await place('/assets/models/structures/briarhaven_cottage.glb', -16, 4, {
      rotY: 1.05,
      colliderBox: [5.0, 5.6],
    });
    const cottageNorth = await place('/assets/models/structures/briarhaven_cottage.glb', -17, -9, {
      rotY: 1.25,
      colliderBox: [5.0, 5.6],
    });
    const cottageEast = await place('/assets/models/structures/briarhaven_cottage.glb', 22, 8, {
      rotY: -1.1,
      colliderBox: [5.0, 5.6],
    });

    // 3 Market Stalls along Market Lane (Quest 3: Market Day Mix-Up)
    const stallSpecs = [
      { id: 'stall_1', name: 'Herb & Flower Stall', x: -5.5, z: 9.2, rotY: -0.35 },
      { id: 'stall_2', name: 'Bakery Pastry Stall', x: -1.6, z: 7.0, rotY: -0.5 },
      { id: 'stall_3', name: 'Cedar Craft Stall', x: -9.0, z: 11.8, rotY: -0.1 },
    ];
    const stallDone = new Set();
    for (const st of stallSpecs) {
      const m = await place('/assets/models/structures/market_stall.glb', st.x, st.z, {
        rotY: st.rotY,
        colliderBox: [3.1, 1.8],
      });
      this.interactables.push({
        id: `q01_03_${st.id}`,
        questId: 'q01_03',
        position: m.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        radius: 3.2,
        label: `Sort Crate at ${st.name}`,
        sublabel: 'Quest: Market Day Mix-Up',
        isActive: () => !this.quests.isCompleted('q01_03') && !stallDone.has(st.id),
        onInteract: () => {
          stallDone.add(st.id);
          this.sfx?.playRepairHammer(m.position);
          this.spawnPulseRing(m.position.clone(), '#FFD15C');
          this.quests.advance('q01_03', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // Fenced Sheepdog & Chicken Coop Pasture around (22, -14) with an open West gate facing the bridge!
    const fenceSegments = [
      [22, -19.5, 0], [19.4, -19.5, 0], [24.6, -19.5, 0], // North wall
      [22, -8.5, 0], [19.4, -8.5, 0], [24.6, -8.5, 0],   // South wall
      [26.2, -11.2, Math.PI / 2], [26.2, -14.0, Math.PI / 2], [26.2, -16.8, Math.PI / 2], // East wall
      [17.8, -11.0, Math.PI / 2], [17.8, -17.0, Math.PI / 2], // West wall (wide gate gap at z=-14!)
      // Reference-inspired foreground road fences near bakery & brook
      [-3.5, 2.2, 0.22], [-6.2, 2.9, 0.16],
    ];
    for (const [fx, fz, frot] of fenceSegments) {
      await place('/assets/models/structures/fence_wood.glb', fx, fz, {
        rotY: frot,
        colliderBox: [2.5, 0.35],
      });
    }

    // Crates by riverbank & dock
    await place('/assets/models/structures/crate_wood.glb', 1.2, 3.6, { rotY: 0.4, colliderBox: [1.0, 1.0] });
    await place('/assets/models/structures/crate_wood.glb', 2.2, 4.3, { rotY: -0.2, scale: 0.88, colliderBox: [0.9, 0.9] });
    await place('/assets/models/structures/crate_wood.glb', 0.2, 20.4, { rotY: 0.25, colliderBox: [1.0, 1.0] });

    // =========================================================================
    // 2. QUEST INTERACTABLES & COLLECTIBLES (ALL 10 QUESTS!)
    // =========================================================================

    // --- QUEST 1: First Footsteps (3 Waystone Beacons) ---
    const beaconSpecs = [
      { id: 'q01_01_b1', x: -5.0, z: 16.5, name: 'Clocktower Square Waystone' },
      { id: 'q01_01_b2', x: 14.4, z: -2.5, name: 'Arched Bridge Waystone' },
      { id: 'q01_01_b3', x: 1.5, z: -22.5, name: 'Birch Hollow Waystone' },
    ];
    const attunedBeacons = new Set();
    for (const b of beaconSpecs) {
      const obj = await place('/assets/models/structures/waystone_beacon.glb', b.x, b.z, {
        rotY: 0.4,
        colliderCircle: 0.9,
      });
      this.spatialAudioEmitters.push({
        type: 'waystone',
        position: obj.position.clone().add(new THREE.Vector3(0, 2.2, 0)),
      });
      this.interactables.push({
        id: b.id,
        questId: 'q01_01',
        position: obj.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
        radius: 3.4,
        label: `Attune ${b.name}`,
        sublabel: 'Quest: First Footsteps',
        isActive: () => !this.quests.isCompleted('q01_01') && !attunedBeacons.has(b.id),
        onInteract: () => {
          attunedBeacons.add(b.id);
          this.sfx?.playCompassPulse(obj.position);
          this.spawnPulseRing(obj.position.clone().add(new THREE.Vector3(0, 0.4, 0)), '#FFD15C');
          this.quests.advance('q01_01', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 2: Baker's Missing Millstone (Millstone Gear across the brook!) ---
    const millGear = await assets.cloneStaticModel('/assets/models/items/item_millstone_gear.glb');
    const mgY = this.getTerrainHeight(16.6, 3.2) + 0.45;
    millGear.position.set(16.6, mgY, 3.2);
    millGear.scale.setScalar(1.15);
    this.root.add(millGear);
    const millEntry = { mesh: millGear, baseY: mgY, active: () => !this.hasMillstone && !this.quests.isCompleted('q01_02') };
    this.floatingItems.push(millEntry);
    this.interactables.push({
      id: 'q01_02_millstone',
      questId: 'q01_02',
      position: millGear.position.clone(),
      radius: 2.9,
      label: 'Pick Up Millstone Gear',
      sublabel: "Return to Baker Tomas",
      isActive: millEntry.active,
      onInteract: () => {
        this.hasMillstone = true;
        millGear.visible = false;
        this.sfx?.playCollectible(millGear.position);
        this.spawnPulseRing(millGear.position.clone(), '#FFD15C');
        this.state.addInventoryItem('millstone_gear', 1);
        this.state.showToast("Found Tomas's Millstone Gear! Bring it back to Baker Tomas.");
        this.refreshAllNpcMarkers();
      },
    });

    // --- QUEST 4: Stray in the Square (Warm Bread Loaf lure beside Bakery!) ---
    const bread = await assets.cloneStaticModel('/assets/models/items/item_bread_loaf.glb');
    const breadY = this.getTerrainHeight(-12.2, 5.2) + 0.45;
    bread.position.set(-12.2, breadY, 5.2);
    bread.scale.setScalar(1.3);
    this.root.add(bread);
    const breadEntry = { mesh: bread, baseY: breadY, active: () => !this.hasBreadLoaf && !this.quests.isCompleted('q01_04') };
    this.floatingItems.push(breadEntry);
    this.interactables.push({
      id: 'q01_04_bread',
      questId: 'q01_04',
      position: bread.position.clone(),
      radius: 2.8,
      label: 'Take Warm Bread Loaf',
      sublabel: 'Lure the stray sheepdog to Square',
      isActive: breadEntry.active,
      onInteract: () => {
        this.hasBreadLoaf = true;
        bread.visible = false;
        this.sfx?.playCollectible(bread.position);
        this.state.addInventoryItem('bread_loaf', 1);
        this.state.showToast('Carrying warm bread! Walk near the sheepdog by the brook to lure it.');
        this.refreshAllNpcMarkers();
      },
    });

    // --- QUEST 5: Patching the Old Bridge (3 Timber Plank bundles + Bridge Hammer Repair) ---
    const plankCoords = [
      { id: 'q01_05_p1', x: 0.6, z: 1.6 },
      { id: 'q01_05_p2', x: 14.5, z: -8.5 },
      { id: 'q01_05_p3', x: -1.8, z: -8.2 },
    ];
    const pickedPlanks = new Set();
    for (const p of plankCoords) {
      const m = await assets.cloneStaticModel('/assets/models/items/item_timber_planks.glb');
      const py = this.getTerrainHeight(p.x, p.z) + 0.35;
      m.position.set(p.x, py, p.z);
      m.scale.setScalar(1.1);
      this.root.add(m);
      const entry = { mesh: m, baseY: py, active: () => !pickedPlanks.has(p.id) && !this.quests.isCompleted('q01_05') };
      this.floatingItems.push(entry);
      this.interactables.push({
        id: p.id,
        questId: 'q01_05',
        position: m.position.clone(),
        radius: 2.8,
        label: 'Gather Cedar Planks',
        sublabel: 'Quest: Patching the Old Bridge',
        isActive: entry.active,
        onInteract: () => {
          pickedPlanks.add(p.id);
          this.planksCollected += 1;
          m.visible = false;
          this.sfx?.playCollectible(m.position);
          this.state.addInventoryItem('timber_planks', 1);
          this.quests.advance('q01_05', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // Bridge repair spot right on the arched wooden bridge!
    this.interactables.push({
      id: 'q01_05_bridge_patch',
      questId: 'q01_05',
      position: new THREE.Vector3(this.bridgeSpec.cx, this.bridgeSpec.baseY + this.bridgeSpec.archH + 0.8, this.bridgeSpec.cz),
      radius: 3.4,
      label: 'Hammer-Patch Bridge Planks',
      sublabel: 'Finish Quest: Patching the Old Bridge',
      isActive: () =>
        !this.quests.isCompleted('q01_05') && this.quests.getProgress('q01_05') >= 3,
      onInteract: () => {
        this.sfx?.playRepairHammer(new THREE.Vector3(this.bridgeSpec.cx, 1.5, this.bridgeSpec.cz));
        this.spawnPulseRing(new THREE.Vector3(this.bridgeSpec.cx, 1.4, this.bridgeSpec.cz), '#DFCE9A');
        this.quests.complete('q01_05');
        this.refreshAllNpcMarkers();
      },
    });

    // --- QUEST 7: The Clocktower Chime (Interactive Chime Puzzle UI!) ---
    this.interactables.push({
      id: 'q01_07_chime',
      questId: 'q01_07',
      position: clocktower.position.clone().add(new THREE.Vector3(2.2, 1.6, -2.0)),
      radius: 4.2,
      label: 'Tune Clocktower Chime',
      sublabel: 'Open Harmonic Bell Puzzle',
      isActive: () => !this.quests.isCompleted('q01_07'),
      onInteract: () => {
        this.onOpenChimePuzzle?.(() => {
          this.ambience?._triggerTownBell(clocktower.position.clone().add(new THREE.Vector3(0, 12, 0)));
          this.spawnPulseRing(clocktower.position.clone().add(new THREE.Vector3(0, 2, 0)), '#FFD15C');
          this.quests.complete('q01_07');
          this.refreshAllNpcMarkers();
        });
      },
    });

    // --- QUEST 8: Lanterns on the Dock (4 Dock & Brook Lanterns + Dusk Fog Shift!) ---
    const lanternCoords = [
      { id: 'q01_08_l1', x: 1.4, z: 21.6, rotY: -1.4 },
      { id: 'q01_08_l2', x: 6.4, z: 22.8, rotY: 2.2 },
      { id: 'q01_08_l3', x: 3.6, z: -1.8, rotY: -0.5 },
      { id: 'q01_08_l4', x: 13.6, z: -6.2, rotY: 2.5 },
    ];
    const litSet = new Set();
    for (const lc of lanternCoords) {
      const m = await place('/assets/models/structures/dock_lantern.glb', lc.x, lc.z, {
        rotY: lc.rotY,
        yOffset: lc.z > 18 ? 0.55 : 0,
        colliderCircle: 0.45,
      });
      // Small warm glowing point light toggled ON when lit
      const glow = new THREE.PointLight('#FFCA6B', 0, 12, 1.8);
      glow.position.set(0, 2.3, -0.75);
      m.add(glow);

      this.interactables.push({
        id: lc.id,
        questId: 'q01_08',
        position: m.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
        radius: 3.2,
        label: 'Light Dock Lantern',
        sublabel: 'Dispel the dusk brook mist',
        isActive: () => !this.quests.isCompleted('q01_08') && !litSet.has(lc.id),
        onInteract: () => {
          litSet.add(lc.id);
          this.lanternsLit += 1;
          glow.intensity = 3.2;
          this.sfx?.playCollectible(m.position);
          this.spawnPulseRing(m.position.clone().add(new THREE.Vector3(0, 1.5, 0)), '#FFCA6B');
          // Shift Briarhaven smoothly into dusk mist while lighting lanterns 1..3, then clear to golden dawn at 4!
          this.targetDuskBlend = this.lanternsLit < 4 ? 0.85 : 0.0;
          this.quests.advance('q01_08', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 9: Letters Across the Lane (3 Cottage & Dock Mailboxes) ---
    const letterStops = [
      { id: 'q01_09_m1', name: 'North Birch Cottage Postbox', x: -13.2, z: -8.6 },
      { id: 'q01_09_m2', name: 'East Meadow Cottage Postbox', x: 18.4, z: 7.4 },
      { id: 'q01_09_m3', name: 'Brookside Dock Mail Crate', x: 1.6, z: 19.6 },
    ];
    const deliveredSet = new Set();
    for (const ls of letterStops) {
      const letterMesh = await assets.cloneStaticModel('/assets/models/items/item_journal_page.glb');
      const ly = this.getTerrainHeight(ls.x, ls.z) + 0.95;
      letterMesh.position.set(ls.x, ly, ls.z);
      letterMesh.scale.setScalar(1.4);
      this.root.add(letterMesh);
      const entry = {
        mesh: letterMesh,
        baseY: ly,
        active: () => !deliveredSet.has(ls.id) && !this.quests.isCompleted('q01_09'),
      };
      this.floatingItems.push(entry);
      this.interactables.push({
        id: ls.id,
        questId: 'q01_09',
        position: letterMesh.position.clone(),
        radius: 3.1,
        label: `Deliver Letter (${ls.name})`,
        sublabel: 'Quest: Letters Across the Lane',
        isActive: entry.active,
        onInteract: () => {
          deliveredSet.add(ls.id);
          letterMesh.visible = false;
          this.sfx?.playCollectible(letterMesh.position);
          this.spawnPulseRing(letterMesh.position.clone(), '#EFE0BC');
          this.quests.advance('q01_09', 1);
          this.refreshAllNpcMarkers();
        },
      });
    }

    // --- QUEST 10: First Seal: Dawnbreak Gate ---
    const gate = await place('/assets/models/structures/gate_seal.glb', 10, -44, {
      rotY: 0,
      scale: 1.15,
    });
    this.dawnbreakGate = gate;
    this.collision.addCircle(7.4, -44, 1.1);
    this.collision.addCircle(12.6, -44, 1.1);
    this.spatialAudioEmitters.push({
      type: 'waystone',
      position: gate.position.clone().add(new THREE.Vector3(0, 4.0, 0)),
    });

    this.interactables.push({
      id: 'q01_10_dawnbreak_gate',
      questId: 'q01_10',
      position: gate.position.clone().add(new THREE.Vector3(0, 2.2, 0)),
      radius: 5.0,
      label: 'Awaken Dawnbreak Gate',
      sublabel: 'Claim the Town Shard & Unlock Ironpeak Ridge',
      isActive: () => true,
      onInteract: () => {
        if (this.quests.isCompleted('q01_10')) {
          this.state.setScreen('worldmap');
          return;
        }
        if (!this.quests.arePriorQuestsComplete('map_01_briarhaven')) {
          const prior = this.quests.getPriorCompletedCount('map_01_briarhaven');
          this.state.showToast(
            `Dawnbreak Gate is sealed (${prior.done}/${prior.total} Briarhaven quests complete).`
          );
          return;
        }
        this.triggerDawnbreakSealCeremony();
      },
    });

    // =========================================================================
    // 3. DISTANT JAGGED MOUNTAINS & NATURAL FOLIAGE
    // =========================================================================
    const peaks = [
      ['mountain_peak_a.glb', -24, -96, 1.65, 0.2],
      ['mountain_peak_b.glb', 34, -102, 1.5, -0.3],
      ['mountain_peak_a.glb', 88, -76, 1.45, 0.8],
      ['mountain_peak_b.glb', -86, -64, 1.4, -0.7],
      ['mountain_peak_a.glb', -96, 24, 1.35, 1.5],
      ['mountain_peak_b.glb', 96, 36, 1.35, -1.4],
    ];
    for (const [f, x, z, s, r] of peaks) {
      const m = await assets.cloneStaticModel(`/assets/models/nature/${f}`, {
        castShadow: false,
        receiveShadow: false,
      });
      m.position.set(x, -2.5, z);
      m.scale.setScalar(s);
      m.rotation.y = r;
      this.root.add(m);
    }

    // Clustered angular birch & oak trees (matching reference foreground & meadow!)
    const trees = [
      ['tree_birch_a.glb', -7, -2, 1.12, 0.3],
      ['tree_birch_b.glb', -11, -14, 1.05, 1.4],
      ['tree_birch_a.glb', -2, -16, 1.15, 2.2],
      ['tree_birch_b.glb', -16, -24, 1.0, 0.9],
      ['tree_birch_a.glb', 26, 2, 1.1, 1.8],
      ['tree_oak_a.glb', -21, 19, 1.18, 0.5],
      ['tree_oak_b.glb', -5, 31, 1.1, 2.1],
      ['tree_oak_a.glb', 28, -22, 1.2, 1.2],
      ['tree_oak_b.glb', 30, -4, 1.05, 0.4],
      ['tree_oak_a.glb', 24, -30, 1.22, 2.5],
      ['tree_oak_b.glb', -24, -14, 1.15, 1.1],
      ['tree_birch_a.glb', 16, 18, 1.08, 0.6],
      ['tree_oak_a.glb', 2, -34, 1.15, 1.9],
      ['tree_birch_b.glb', 20, -36, 1.08, 2.9],
      ['tree_oak_b.glb', -14, -36, 1.15, 0.2],
      ['tree_birch_a.glb', -28, 4, 1.12, 1.3],
      ['tree_oak_a.glb', 33, 14, 1.25, 0.8],
      ['tree_birch_b.glb', 32, -16, 1.12, 2.4],
    ];
    for (let i = 0; i < trees.length; i++) {
      const [file, x, z, s, r] = trees[i];
      await place(`/assets/models/nature/${file}`, x, z, {
        scale: s,
        rotY: r,
        isFoliage: true,
        sway: 0.022,
        highOnly: i % 5 >= 3,
        colliderCircle: 0.55,
      });
    }

    // Lush meadow grass tufts, violet/marigold wildflowers & bushes
    for (let i = 0; i < 44; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const rad = 5.5 + ((i * 3.7) % 36);
      const x = Math.cos(a) * rad + 2;
      const z = Math.sin(a) * rad - 4;
      if (Math.abs(x - this.getBrookCenterX(z)) < 5.0) continue;
      if (Math.hypot(x + 10, z - 16) < 10 || Math.hypot(x - 22, z + 14) < 6) continue;

      const kind = i % 5;
      const file =
        kind === 1
          ? 'flower_meadow_a.glb'
          : kind === 2
          ? 'flower_meadow_b.glb'
          : kind === 3
          ? i % 2 === 0
            ? 'bush_a.glb'
            : 'bush_b.glb'
          : kind === 4
          ? 'grass_tuft_b.glb'
          : 'grass_tuft_a.glb';

      await place(`/assets/models/nature/${file}`, x, z, {
        rotY: i * 1.1,
        scale: kind === 3 ? 0.95 : 1.08,
        castShadow: kind === 3,
        isFoliage: true,
        sway: kind === 3 ? 0.03 : 0.065,
        highOnly: i % 5 >= 3,
      });
    }

    // Stream cattails, lily pads & sandstone slabs
    for (let z = -34; z <= 28; z += 7.5) {
      const cx = this.getBrookCenterX(z);
      if (Math.abs(z - this.bridgeSpec.cz) < 3.6 || Math.abs(z - this.dockSpec.cz) < 3.6) continue;
      const side = Math.round(z) % 2 === 0 ? -1 : 1;
      await place('/assets/models/nature/plant_cattails.glb', cx + side * 3.75, z, {
        rotY: z * 0.4,
        scale: 1.08,
        castShadow: false,
        isFoliage: true,
        sway: 0.055,
        highOnly: Math.abs(Math.round(z)) % 2 === 1,
      });

      const pad = await assets.cloneStaticModel('/assets/models/nature/plant_lilypad.glb', {
        castShadow: false,
        receiveShadow: true,
      });
      pad.position.set(cx - side * 1.2, this.waterLevel + 0.02, z + 1.4);
      pad.rotation.y = z * 0.7;
      this.root.add(pad);
    }

    await place('/assets/models/nature/rock_cliff_slab.glb', 16.0, 4.6, { rotY: 0.5, scale: 1.2, colliderCircle: 1.6 });
    await place('/assets/models/nature/rock_boulder_a.glb', -1.2, -7.5, { rotY: 1.2, scale: 1.0, colliderCircle: 1.1 });
    await place('/assets/models/nature/rock_boulder_b.glb', 17.5, -24.5, { rotY: 0.4, scale: 1.3, colliderCircle: 1.3 });

    // Positional audio emitters: Clocktower bell + 4 stream brook points
    this.spatialAudioEmitters.push({
      type: 'clocktower',
      position: clocktower.position.clone().add(new THREE.Vector3(0, 12, 0)),
    });
    for (const rz of [-26, -4, 12, 24]) {
      this.spatialAudioEmitters.push({
        type: 'river',
        position: new THREE.Vector3(this.getBrookCenterX(rz), this.waterLevel + 0.25, rz),
      });
    }

    // =========================================================================
    // 4. LIVING WILDLIFE AI (Sheepdog, 3 Foxes, 4 Chickens, 3 Circling Gulls)
    // =========================================================================

    // Wandering Sheepdog (follows bread-crumb lure to Clocktower Square!)
    const dogMesh = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_sheepdog.glb');
    dogMesh.position.set(3.2, this.getTerrainHeight(3.2, 8.2), 8.2);
    this.root.add(dogMesh);
    this.sheepdog = {
      mesh: dogMesh,
      state: this.quests.isCompleted('q01_04') ? 'homed' : 'wandering',
      homeCenter: new THREE.Vector3(-9.5, 0, 13.0),
      wanderCenter: new THREE.Vector3(3.2, 0, 8.2),
      phase: 0,
    };

    // 3 Sneaky Foxes prowling around the fenced coop (scurry away when approached!)
    const foxSpots = [
      { id: 'fox_1', x: 16.2, z: -13.5, fleeX: 3.0, fleeZ: -26.0 },
      { id: 'fox_2', x: 22.0, z: -6.8, fleeX: 34.0, fleeZ: -2.0 },
      { id: 'fox_3', x: 27.8, z: -15.5, fleeX: 38.0, fleeZ: -28.0 },
    ];
    for (let i = 0; i < foxSpots.length; i++) {
      const fs = foxSpots[i];
      const fm = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_fox.glb');
      fm.position.set(fs.x, this.getTerrainHeight(fs.x, fs.z), fs.z);
      this.root.add(fm);
      this.foxes.push({
        ...fs,
        mesh: fm,
        baseX: fs.x,
        baseZ: fs.z,
        scurried: this.quests.isCompleted('q01_06'),
        phase: i * 2.1,
      });
    }

    // 4 Pecking Chickens inside the fenced coop
    const coopOffsets = [
      [-1.8, -1.6],
      [1.4, -1.8],
      [-0.6, 1.5],
      [2.0, 1.2],
    ];
    for (let i = 0; i < coopOffsets.length; i++) {
      const cx = 22 + coopOffsets[i][0];
      const cz = -14 + coopOffsets[i][1];
      const cm = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_chicken.glb');
      cm.position.set(cx, this.getTerrainHeight(cx, cz), cz);
      this.root.add(cm);
      this.chickens.push({ mesh: cm, cx, cz, phase: i * 1.65 });
    }

    // 3 Circling Coastal Gulls overhead
    for (let i = 0; i < 3; i++) {
      const gm = await assets.cloneStaticModel('/assets/models/wildlife/wildlife_gull.glb', {
        castShadow: false,
      });
      gm.scale.setScalar(1.25);
      this.root.add(gm);
      this.gulls.push({
        mesh: gm,
        cx: 6 + i * 3,
        cz: 4 - i * 6,
        radius: 16 + i * 5,
        alt: 14.5 + i * 2.2,
        speed: 0.34 + i * 0.06,
        phase: i * 2.1,
      });
    }

    // =========================================================================
    // 5. SIX INTERACTIVE NPCs WITH CHARMING DIALOGUE & OVERHEAD '!' / '?' MARKERS
    // =========================================================================

    await this._spawnNpc({
      id: 'npc_maren',
      name: 'Archivist Maren',
      role: 'Briarhaven Archivist',
      x: -7.8,
      z: 17.5,
      rotY: 0.45,
      tint: { id: 'maren', primaryHex: '#749374', secondaryHex: '#0B5C6F', trimHex: '#DFCE9A' },
      hatPath: '/assets/models/characters/hair_bob_braid.glb',
      getDialogue: () => {
        if (this.quests.isCompleted('q01_10')) {
          return 'The Dawnbreak Seal shines bright once more! Open your World Map whenever you are ready to ascend toward Ironpeak Ridge.';
        }
        if (this.quests.arePriorQuestsComplete('map_01_briarhaven')) {
          return 'Every soul in Briarhaven sings your praises! Head north to Dawnbreak Gate now—the Town Shard is ready to awaken the First Seal!';
        }
        if (!this.quests.isCompleted('q01_01')) {
          return 'Welcome, Wayfarer! Before we mend the Dawnbreak Gate, orient your compass by attuning the three glowing Waystone Beacons around town.';
        }
        if (!this.quests.isCompleted('q01_07')) {
          return 'The Drift knocked our Clocktower bronze bells out of tune. Inspect the Clocktower door beside the square to harmonize the four chimes!';
        }
        const prior = this.quests.getPriorCompletedCount('map_01_briarhaven');
        return `Splendid progress (${prior.done}/${prior.total} Briarhaven tasks finished)! Lend a hand to Tomas, Clara, Pip, Rowan, and Torin so Dawnbreak Gate can open.`;
      },
    });

    await this._spawnNpc({
      id: 'npc_tomas',
      name: 'Baker Tomas',
      role: 'Village Baker',
      x: -11.5,
      z: 6.2,
      rotY: 0.9,
      tint: { id: 'tomas', primaryHex: '#F3E8D2', secondaryHex: '#956A59', trimHex: '#DFCE9A' },
      hatPath: '/assets/models/characters/hair_traveler_bun.glb',
      chestAccPath: '/assets/models/characters/npc_acc_baker_apron.glb',
      getDialogue: () => {
        // Turn in Quest 2 Millstone!
        if (!this.quests.isCompleted('q01_02') && this.hasMillstone) {
          this.quests.complete('q01_02');
          this.refreshAllNpcMarkers();
          return 'My notched millstone gear! Bless your swift boots, Wayfarer—fresh Briarhaven loaves will fill the whole valley by noon!';
        }
        if (!this.quests.isCompleted('q01_02')) {
          return 'Dratted Drift tremor rattled my spare millstone gear straight across the brook! Could you check near the sandstone slabs across the wooden bridge?';
        }
        if (!this.quests.isCompleted('q01_04')) {
          return 'Our friendly sheepdog wandered off toward the brook crates! Grab the warm loaf beside my porch—one sniff and the pup will follow you right back to Clocktower Square.';
        }
        return 'Fresh sourdough is rising, and our sheepdog is snoozing happily in the square. Thank you, Wayfarer!';
      },
    });

    await this._spawnNpc({
      id: 'npc_clara',
      name: 'Clara',
      role: 'Market Vendor',
      x: -4.2,
      z: 11.4,
      rotY: -0.35,
      tint: { id: 'clara', primaryHex: '#F4606C', secondaryHex: '#0E2366', trimHex: '#FFD15C' },
      hatPath: '/assets/models/characters/hat_scout_brim.glb',
      getDialogue: () => {
        if (!this.quests.isCompleted('q01_03')) {
          return 'Oh dear, morning deliveries got thoroughly scrambled! Tap each of our three Market Lane stalls to help me sort the mixed-up crates.';
        }
        if (!this.quests.isCompleted('q01_09')) {
          return 'Thank you for saving Market Day! I also have three wax-sealed letters waiting to reach the North Cottage, East Cottage, and Brookside Dock postboxes.';
        }
        return 'Market Lane is buzzing and every villager got their morning post. You have a true Wayfarer spirit!';
      },
    });

    await this._spawnNpc({
      id: 'npc_pip',
      name: 'Pip',
      role: 'Bridge Carpenter',
      x: 3.4,
      z: -3.2,
      rotY: 1.45,
      tint: { id: 'pip', primaryHex: '#C6A577', secondaryHex: '#0F5378', trimHex: '#DFCE9A' },
      hatPath: '/assets/models/characters/hat_tinker_goggles.glb',
      getDialogue: () => {
        if (!this.quests.isCompleted('q01_05')) {
          const p = this.quests.getProgress('q01_05');
          if (p >= 3) {
            return 'You got all three cedar plank bundles! Step onto the middle of the arched bridge and hammer-patch the loose span!';
          }
          return `The old arched footbridge needs three cedar plank bundles (${p}/3 found). Check near the brook banks and hammer the center planks once you gather them!`;
        }
        return 'Solid as oak heartwood! Listen to that crisp cedar knock underfoot—not a loose plank left.';
      },
    });

    await this._spawnNpc({
      id: 'npc_rowan',
      name: 'Rowan',
      role: 'Coop Keeper',
      x: 16.5,
      z: -11.4,
      rotY: -0.9,
      tint: { id: 'rowan', primaryHex: '#8A9D6F', secondaryHex: '#6D4735', trimHex: '#FFEF9A' },
      hatPath: '/assets/models/characters/hat_naturalist_hood.glb',
      getDialogue: () => {
        if (!this.quests.isCompleted('q01_06')) {
          const chased = this.quests.getProgress('q01_06');
          return `Three sly red foxes have been circling my chicken coop (${chased}/3 shooed)! Run right up to them around the fence to send them scurrying back into the birch trees.`;
        }
        return 'Clucking calm and cozy again! My hens owe you a basket of eggs, Wayfarer.';
      },
    });

    await this._spawnNpc({
      id: 'npc_torin',
      name: 'Torin',
      role: 'Dock Woodsman',
      x: 1.8,
      z: 18.0,
      rotY: 0.35,
      tint: { id: 'torin', primaryHex: '#F4606C', secondaryHex: '#0E2366', trimHex: '#C6A577' },
      hatPath: '/assets/models/characters/hair_traveler_bun.glb',
      getDialogue: () => {
        if (!this.quests.isCompleted('q01_08')) {
          // Talking to Torin previews the incoming twilight dusk mist!
          this.targetDuskBlend = Math.max(this.targetDuskBlend, 0.72);
          const lit = this.quests.getProgress('q01_08');
          return `Feel that cool indigo dusk mist creeping down the brook? Help me ignite all four lanterns on Brookside Dock and by the bridge (${lit}/4 lit)!`;
        }
        return 'Warm lantern light reflecting off the aqua brook—nothing finer in all of Orelia.';
      },
    });

    this.refreshAllNpcMarkers();
    this.applyQuality(this._qualityConfig);
  }

  async _spawnNpc({ id, name, role, x, z, rotY, tint, hatPath, chestAccPath, getDialogue }) {
    const { scene: npcRoot, animations } = await assets.cloneRiggedModel(
      '/assets/models/characters/avatar_base.glb'
    );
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

    // Overhead floating '!' / '?' quest marker sprite
    const spriteMat = new THREE.SpriteMaterial({
      map: this._markerTexExclaim,
      transparent: true,
      depthTest: false,
    });
    const markerSprite = new THREE.Sprite(spriteMat);
    markerSprite.scale.set(0.75, 0.75, 1);
    markerSprite.position.set(0, 2.45, 0);
    npcRoot.add(markerSprite);

    const mixer = new THREE.AnimationMixer(npcRoot);
    const idleClip = animations.find((a) => a.name.toLowerCase().includes('idle')) || animations[0];
    if (idleClip) mixer.clipAction(idleClip).play();

    this.npcEntries.push({ id, name, role, root: npcRoot, mixer, markerSprite });

    this.interactables.push({
      id: `npc_${id}`,
      position: new THREE.Vector3(x, y + 1.4, z),
      radius: 3.2,
      label: `Talk to ${name}`,
      sublabel: role,
      onInteract: () => {
        this.sfx?.playNpcTalk(id, npcRoot.position);
        const text = getDialogue();
        this.state.setDialogue({ speaker: name, role, text });
      },
    });
  }

  refreshAllNpcMarkers() {
    for (const npc of this.npcEntries) {
      const marker = this.quests.getNpcMarker(npc.id, 'map_01_briarhaven', (qid) => {
        if (qid === 'q01_02' && this.hasMillstone) return true;
        if (qid === 'q01_04' && this.hasBreadLoaf) return true;
        return false;
      });
      if (!marker) {
        npc.markerSprite.visible = false;
      } else {
        npc.markerSprite.visible = true;
        npc.markerSprite.material.map =
          marker === '!' ? this._markerTexExclaim : this._markerTexQuestion;
        npc.markerSprite.material.needsUpdate = true;
      }
    }
  }

  /**
   * Dawnbreak Gate Capstone Seal Animation + Town Shard + Map 2 Unlock!
   */
  async triggerDawnbreakSealCeremony() {
    if (this.sealAnimation || this.quests.isCompleted('q01_10')) return;

    const gatePos = this.dawnbreakGate.position.clone();
    this.sfx?.playWaygateSealUnlock();

    // Create dramatic rising & spinning Town Shard crystal + golden sky beam
    const shard = await assets.cloneStaticModel('/assets/models/items/item_compass_shard.glb', {
      castShadow: false,
    });
    shard.position.copy(gatePos).add(new THREE.Vector3(0, 3.2, 0));
    shard.scale.setScalar(2.4);
    this.root.add(shard);

    const beamGeo = new THREE.CylinderGeometry(0.45, 1.35, 34, 8, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#FFD15C',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.copy(gatePos).add(new THREE.Vector3(0, 17, 0));
    this.root.add(beam);

    this.spawnPulseRing(gatePos.clone().add(new THREE.Vector3(0, 0.5, 0)), '#FFD15C');
    this.spawnPulseRing(gatePos.clone().add(new THREE.Vector3(0, 2.5, 0)), '#66E6DB');

    this.sealAnimation = {
      age: 0,
      duration: 3.2,
      shard,
      beam,
      gatePos,
      awarded: false,
    };

    // Award Town Shard + Seal + unlock Map 2 immediately & save cleanly!
    this.quests.complete('q01_10');
    this.refreshAllNpcMarkers();
    this.onSealCeremony?.({
      sealName: 'Dawnbreak Seal',
      shardName: 'Town Shard',
      unlockedMapName: 'Ironpeak Ridge (Map 2)',
    });
  }

  spawnPulseRing(origin, colorHex = '#FFD15C') {
    const geo = new THREE.RingGeometry(0.4, 0.72, 16);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.copy(origin);
    ring.position.y += 0.16;
    this.root.add(ring);
    this.pulseRings.push({ mesh: ring, age: 0, maxAge: 1.35 });
  }

  /**
   * Returns world coordinate of the currently tracked quest's active objective
   * for HUD mini-compass directional arrow!
   */
  getTrackedObjectivePosition() {
    const active = this.state.getActiveQuest();
    if (!active) return null;
    if (active.id === 'q01_04') {
      if (!this.hasBreadLoaf) return new THREE.Vector3(-12.2, 2.5, 5.2);
      if (this.sheepdog && this.sheepdog.state !== 'following') return this.sheepdog.mesh.position;
      return new THREE.Vector3(-10.5, 2.2, 13.5);
    }
    if (active.id === 'q01_06') {
      const fox = this.foxes.find((f) => !f.scurried);
      if (fox) return fox.mesh.position;
    }
    if (active.id === 'q01_02' && this.hasMillstone) {
      return new THREE.Vector3(-11.5, 2.2, 6.2);
    }
    const target = this.interactables.find(
      (item) => item.questId === active.id && (!item.isActive || item.isActive())
    );
    if (target) return target.position;
    if (active.id === 'q01_10' && this.dawnbreakGate) return this.dawnbreakGate.position;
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
      this.waterMaterial.roughness = cfg.waterHighDetail ? 0.16 : 0.74;
      this.waterMaterial.metalness = cfg.waterHighDetail ? 0.2 : 0.0;
      this.waterMaterial.needsUpdate = true;
    }
    if (this.foamGroup) this.foamGroup.visible = !!cfg.waterHighDetail;
    if (this.particleMesh) {
      this.particleMesh.count = Math.max(24, Math.floor(this.maxParticles * cfg.particleRatio));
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

  update(dt, elapsed, playerPos) {
    // 1. NPC idle animations & bobbing overhead '!' / '?' quest markers
    for (const npc of this.npcEntries) {
      npc.mixer.update(dt);
      if (npc.markerSprite.visible) {
        npc.markerSprite.position.y = 2.45 + Math.sin(elapsed * 3.1 + npc.root.position.x) * 0.14;
      }
    }

    // 2. Smooth Dusk Quest 8 blend factor (composed harmoniously by AtmosphereSystem!)
    if (Math.abs(this.duskBlend - this.targetDuskBlend) > 0.002) {
      this.duskBlend = THREE.MathUtils.lerp(this.duskBlend, this.targetDuskBlend, Math.min(1, dt * 1.4));
    }

    // 3. Animated aqua brook water + shoreline foam
    if (this.waterMesh) {
      const pos = this.waterMesh.geometry.attributes.position;
      const amp = this._qualityConfig.waterHighDetail ? 0.12 : 0.055;
      const spd = this._qualityConfig.waterHighDetail ? 1.85 : 1.1;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const w =
          Math.sin(z * 0.45 + elapsed * spd) * amp +
          Math.cos(x * 0.65 - elapsed * spd * 0.7) * (amp * 0.6);
        pos.setY(i, this._waterBaseY[i] + w);
      }
      pos.needsUpdate = true;
      if (this._qualityConfig.waterHighDetail) this.waterMesh.geometry.computeVertexNormals();
      if (this._waterRippleTex) {
        this._waterRippleTex.offset.y = (elapsed * 0.16) % 1;
        this._waterRippleTex.offset.x = Math.sin(elapsed * 0.35) * 0.08;
      }
    }
    if (this.foamGroup && this.foamGroup.visible) {
      for (const fp of this.foamPatches) {
        fp.mesh.position.x = fp.baseX + Math.sin(elapsed * 2.1 + fp.phase) * 0.16 * fp.side;
      }
    }

    // 4. Foliage wind sway (High preset)
    if (this._qualityConfig.foliageWindSway) {
      for (const f of this.foliageEntries) {
        if (!f.obj.visible) continue;
        f.obj.rotation.z = f.baseRotZ + Math.sin(elapsed * 1.9 + f.phase) * f.sway;
        f.obj.rotation.x = f.baseRotX + Math.cos(elapsed * 1.3 + f.phase) * (f.sway * 0.6);
      }
    }

    // 5. Floating sunlit dust motes
    if (this.particleMesh) {
      const dummy = this._dummy;
      for (let i = 0; i < this.particleMesh.count; i++) {
        const p = this._particleData[i];
        dummy.position.set(
          p.x + Math.cos(elapsed * 0.35 + p.phase) * 0.45,
          p.baseY + Math.sin(elapsed * p.speed + p.phase) * 0.55,
          p.z
        );
        dummy.rotation.set(elapsed * 0.8 + p.phase, elapsed * 0.6, 0);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, dummy.matrix);
      }
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // 6. Wildlife AI updates
    this._updateWildlifeAI(dt, elapsed, playerPos);

    // 7. Floating quest items bobbing
    for (const fi of this.floatingItems) {
      fi.mesh.visible = fi.active();
      if (!fi.mesh.visible) continue;
      fi.mesh.rotation.y += dt * 1.4;
      fi.mesh.position.y = fi.baseY + Math.sin(elapsed * 2.8) * 0.14;
    }

    // 8. Dawnbreak Gate Seal Unlock Ceremony animation
    if (this.sealAnimation) {
      const sa = this.sealAnimation;
      sa.age += dt;
      const t = Math.min(1, sa.age / sa.duration);
      sa.shard.rotation.y += dt * 5.2;
      sa.shard.position.y = sa.gatePos.y + 3.2 + Math.sin(t * Math.PI) * 3.8;
      sa.beam.material.opacity = (1 - t) * 0.65;
      sa.beam.scale.set(1 + t * 1.6, 1, 1 + t * 1.6);
      if (t >= 1) {
        this.root.remove(sa.shard);
        this.root.remove(sa.beam);
        sa.beam.geometry.dispose();
        sa.beam.material.dispose();
        this.sealAnimation = null;
      }
    }

    // 9. Expanding Compass Pulse rings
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

  _updateWildlifeAI(dt, elapsed, playerPos) {
    // --- A. Sheepdog Bread-Crumb Lure AI (Quest 4: Stray in the Square) ---
    if (this.sheepdog && playerPos) {
      const dog = this.sheepdog;
      const dm = dog.mesh;
      if (dog.state === 'wandering') {
        const ang = elapsed * 0.65;
        const tx = dog.wanderCenter.x + Math.cos(ang) * 2.8;
        const tz = dog.wanderCenter.z + Math.sin(ang) * 2.8;
        const dx = tx - dm.position.x;
        const dz = tz - dm.position.z;
        dm.position.set(tx, this.getTerrainHeight(tx, tz), tz);
        if (Math.hypot(dx, dz) > 0.001) dm.rotation.y = Math.atan2(dx, dz);

        if (this.hasBreadLoaf && dm.position.distanceTo(playerPos) < 6.0) {
          dog.state = 'following';
          this.sfx?.playWildlifeCall('bark', dm.position);
          this.state.showToast('The sheepdog smelled your warm bread and is following you to Clocktower Square!');
        }
      } else if (dog.state === 'following') {
        const dx = playerPos.x - dm.position.x;
        const dz = playerPos.z - dm.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 2.0) {
          const step = Math.min(dist - 1.8, 5.2 * dt);
          const nx = dm.position.x + (dx / dist) * step;
          const nz = dm.position.z + (dz / dist) * step;
          dm.position.set(nx, this.getWalkableHeight(nx, nz), nz);
          dm.rotation.y = Math.atan2(dx, dz);
        }
        // Check arrival at Clocktower Square / Baker Tomas!
        if (Math.hypot(dm.position.x + 10.5, dm.position.z - 12.5) < 7.0) {
          dog.state = 'homed';
          this.sfx?.playWildlifeCall('bark', dm.position);
          this.spawnPulseRing(dm.position.clone(), '#FFD15C');
          this.quests.complete('q01_04');
          this.refreshAllNpcMarkers();
        }
      } else {
        // Happily trotting around Clocktower Square
        const ang = elapsed * 0.5;
        const tx = dog.homeCenter.x + Math.cos(ang) * 2.0;
        const tz = dog.homeCenter.z + Math.sin(ang) * 2.0;
        dm.position.set(tx, this.getTerrainHeight(tx, tz), tz);
        dm.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
      }
    }

    // --- B. Scurrying Coop Foxes (Quest 6: Foxes in the Coop) ---
    for (const fox of this.foxes) {
      const fm = fox.mesh;
      if (!fox.scurried) {
        const ang = elapsed * 0.9 + fox.phase;
        const tx = fox.baseX + Math.cos(ang) * 1.9;
        const tz = fox.baseZ + Math.sin(ang) * 1.9;
        const dx = tx - fm.position.x;
        const dz = tz - fm.position.z;
        fm.position.set(tx, this.getTerrainHeight(tx, tz), tz);
        if (Math.hypot(dx, dz) > 0.001) fm.rotation.y = Math.atan2(dx, dz);

        if (playerPos && fm.position.distanceTo(playerPos) < 4.6) {
          fox.scurried = true;
          this.sfx?.playWildlifeCall('fox_yip', fm.position);
          this.spawnPulseRing(fm.position.clone(), '#E07243');
          this.quests.advance('q01_06', 1);
          this.refreshAllNpcMarkers();
        }
      } else {
        // Scurry rapidly away into the birch treeline
        const dx = fox.fleeX - fm.position.x;
        const dz = fox.fleeZ - fm.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.6) {
          const spd = 8.5 * dt;
          const nx = fm.position.x + (dx / dist) * spd;
          const nz = fm.position.z + (dz / dist) * spd;
          fm.position.set(nx, this.getTerrainHeight(nx, nz), nz);
          fm.rotation.y = Math.atan2(dx, dz);
        }
      }
    }

    // --- C. Pecking Chickens inside the fenced coop ---
    for (const ch of this.chickens) {
      const t = elapsed * 0.7 + ch.phase;
      const nx = ch.cx + Math.cos(t) * 1.1;
      const nz = ch.cz + Math.sin(t * 1.2) * 1.1;
      const dx = nx - ch.mesh.position.x;
      const dz = nz - ch.mesh.position.z;
      ch.mesh.position.set(nx, this.getTerrainHeight(nx, nz), nz);
      if (Math.hypot(dx, dz) > 0.001) ch.mesh.rotation.y = Math.atan2(dx, dz);
      // Periodic downward pecking head-bob
      const peckWave = Math.max(0, Math.sin(elapsed * 4.5 + ch.phase * 2));
      ch.mesh.rotation.x = peckWave > 0.72 ? (peckWave - 0.72) * 1.8 : 0;
    }

    // --- D. Circling Overhead Gulls ---
    for (const g of this.gulls) {
      const a = elapsed * g.speed + g.phase;
      const gx = g.cx + Math.cos(a) * g.radius;
      const gz = g.cz + Math.sin(a) * g.radius * 0.78;
      const gy = g.alt + Math.sin(elapsed * 0.9 + g.phase) * 0.9;
      const dx = gx - g.mesh.position.x;
      const dz = gz - g.mesh.position.z;
      g.mesh.position.set(gx, gy, gz);
      if (Math.hypot(dx, dz) > 0.001) {
        g.mesh.rotation.y = Math.atan2(dx, dz);
        g.mesh.rotation.z = 0.24; // Subtle soaring wing bank
      }
    }

    // Periodic 3D wildlife vocalizations
    if (this.sfx) {
      this._wildlifeCallTimer -= dt;
      if (this._wildlifeCallTimer <= 0) {
        this._wildlifeCallTimer = 7.0 + Math.random() * 6.5;
        const r = Math.random();
        if (r < 0.33 && this.sheepdog) {
          this.sfx.playWildlifeCall('bark', this.sheepdog.mesh.position);
        } else if (r < 0.66 && this.chickens.length > 0) {
          this.sfx.playWildlifeCall('chicken', this.chickens[0].mesh.position);
        } else if (this.gulls.length > 0) {
          this.sfx.playWildlifeCall('gull', this.gulls[0].mesh.position);
        }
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
