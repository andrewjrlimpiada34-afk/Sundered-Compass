import * as THREE from 'three';
import { assets } from '../core/assets.js';

/**
 * Core Three.js WebGL2 Scene & Reference-Matched Lighting Rig.
 * Matches docs/art-bible.md & the attached Briarhaven reference still:
 *   - Warm golden-peach directional sunlight key (#FFE8C2)
 *   - Teal sky / deep teal-indigo ground hemisphere bounce (#5BBCCD / #0B5C6F)
 *   - Deep cool indigo ambient shadow floor (#07215A)
 *   - Soft atmospheric horizon fog (#AEC3BE)
 *   - Vertex-colored low-poly sky dome + gently drifting flat-shaded clouds
 */
export class GameScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#70C5DC');
    this.scene.fog = new THREE.Fog('#C4D9D8', 110, 340);

    // Warm storybook golden-hour key sunlight (matching Picture 2 Briarhaven glow!)
    this.sunLight = new THREE.DirectionalLight('#FFF0D0', 2.55);
    this.sunLight.position.set(52, 48, 38);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 180;
    // Tightened shadow bias kills "Peter Panning" shadow detachment under NPC & player boots!
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.016;
    this.sunTarget = new THREE.Object3D();
    this.scene.add(this.sunTarget);
    this.sunLight.target = this.sunTarget;
    this.scene.add(this.sunLight);

    // Lush sunlit sky / warm meadow hemisphere bounce
    this.hemiLight = new THREE.HemisphereLight('#94D8EA', '#4D7354', 1.05);
    this.scene.add(this.hemiLight);

    // Subtle cool-indigo shadow fill
    this.ambientLight = new THREE.AmbientLight('#183666', 0.28);
    this.scene.add(this.ambientLight);

    // Low-poly gradient sky dome + cached base biome palette for AtmosphereSystem
    this.baseEnv = {
      skyZenith: new THREE.Color('#53ACBE'),
      skyHorizon: new THREE.Color('#5BBCCD'),
      fog: new THREE.Color('#AEC3BE'),
      sunLight: new THREE.Color('#FFE8C2'),
      shadowAmbient: new THREE.Color('#0B5C6F'),
    };
    this.skyDome = this._createSkyDome('#53ACBE', '#5BBCCD', '#BCD8D4');
    this.scene.add(this.skyDome);

    // Drifting flat-shaded puffy cloud deck
    this.cloudGroup = new THREE.Group();
    this.cloudGroup.name = 'CloudDeck';
    this.clouds = [];
    this.scene.add(this.cloudGroup);
    this._sunOffset = new THREE.Vector3(52, 46, 38);
    this._skyTmpColor = new THREE.Color();
  }

  _createSkyDome(zenithHex, midHex, horizonHex) {
    const geo = new THREE.SphereGeometry(380, 18, 10);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cZenith = new THREE.Color(zenithHex);
    const cMid = new THREE.Color(midHex);
    const cHorizon = new THREE.Color(horizonHex);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = THREE.MathUtils.clamp(y / 380, 0, 1);
      if (t < 0.28) {
        tmp.copy(cHorizon).lerp(cMid, t / 0.28);
      } else {
        tmp.copy(cMid).lerp(cZenith, (t - 0.28) / 0.72);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'SkyDome';
    return mesh;
  }

  /**
   * Zero-allocation in-place sky dome vertex color re-tinting for Day/Night, Dawn/Dusk & Lightning!
   */
  updateSkyGradient(cZenith, cMid, cHorizon) {
    if (!this.skyDome?.geometry) return;
    const pos = this.skyDome.geometry.attributes.position;
    const col = this.skyDome.geometry.attributes.color;
    const tmp = this._skyTmpColor;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = THREE.MathUtils.clamp(y / 380, 0, 1);
      if (t < 0.28) {
        tmp.copy(cHorizon).lerp(cMid, t / 0.28);
      } else {
        tmp.copy(cMid).lerp(cZenith, (t - 0.28) / 0.72);
      }
      col.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    col.needsUpdate = true;
  }

  setSunOffset(x, y, z) {
    this._sunOffset.set(x, y, z);
  }

  applyBiomeEnvironment(mapDef) {
    if (!mapDef?.environment) return;
    const env = mapDef.environment;
    this.baseEnv.skyZenith.set(env.skyZenithHex || '#53ACBE');
    this.baseEnv.skyHorizon.set(env.skyHorizonHex || '#5BBCCD');
    this.baseEnv.fog.set(env.fogHex || '#AEC3BE');
    this.baseEnv.sunLight.set(env.sunLightHex || '#FFE8C2');
    this.baseEnv.shadowAmbient.set(env.shadowAmbientHex || '#0B5C6F');

    this.scene.background = new THREE.Color(env.skyHorizonHex || '#5BBCCD');
    this.scene.fog.color.set(env.fogHex || '#AEC3BE');
    this.sunLight.color.set(env.sunLightHex || '#FFE8C2');
    this.hemiLight.color.set(env.skyHorizonHex || '#69C5D1');
    this.hemiLight.groundColor.set(env.shadowAmbientHex || '#0B5C6F');
    this.ambientLight.color.set(env.shadowAmbientHex || '#07215A');

    this.updateSkyGradient(this.baseEnv.skyZenith, this.baseEnv.skyHorizon, this.baseEnv.fog);
  }

  async populateClouds() {
    if (this.clouds.length > 0) return;
    const layouts = [
      { path: '/assets/models/nature/cloud_puff_a.glb', x: -75, y: 46, z: -90, s: 2.3, spd: 0.65 },
      { path: '/assets/models/nature/cloud_puff_b.glb', x: -18, y: 52, z: -110, s: 1.9, spd: 0.5 },
      { path: '/assets/models/nature/cloud_puff_a.glb', x: 56, y: 48, z: -95, s: 2.5, spd: 0.72 },
      { path: '/assets/models/nature/cloud_puff_b.glb', x: 96, y: 42, z: -60, s: 1.8, spd: 0.58 },
      { path: '/assets/models/nature/cloud_puff_a.glb', x: -95, y: 44, z: -25, s: 2.1, spd: 0.6 },
      { path: '/assets/models/nature/cloud_puff_b.glb', x: 18, y: 56, z: -45, s: 1.6, spd: 0.45 },
      { path: '/assets/models/nature/cloud_puff_a.glb', x: 82, y: 50, z: 35, s: 2.0, spd: 0.55 },
      { path: '/assets/models/nature/cloud_puff_b.glb', x: -58, y: 47, z: 68, s: 1.85, spd: 0.62 },
    ];

    for (const cfg of layouts) {
      const mesh = await assets.cloneStaticModel(cfg.path, {
        castShadow: false,
        receiveShadow: false,
      });
      mesh.position.set(cfg.x, cfg.y, cfg.z);
      mesh.scale.setScalar(cfg.s);
      mesh.rotation.y = (cfg.x * 0.13) % Math.PI;
      this.cloudGroup.add(mesh);
      this.clouds.push({ mesh, speed: cfg.spd, baseY: cfg.y, phase: cfg.x * 0.05 });
    }
  }

  update(dt, elapsed, focusPoint) {
    // Keep shadow frustum & sky dome centered smoothly around the Wayfarer
    if (focusPoint) {
      this.skyDome.position.set(focusPoint.x, 0, focusPoint.z);
      this.sunTarget.position.set(focusPoint.x, focusPoint.y, focusPoint.z);
      this.sunLight.position.copy(this.sunTarget.position).add(this._sunOffset);
    }

    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * dt;
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 0.35 + c.phase) * 0.45;
      if (c.mesh.position.x > 145) c.mesh.position.x = -145;
    }
  }

  resize(width, height) {
    this.renderer.setSize(width, height, false);
  }
}
