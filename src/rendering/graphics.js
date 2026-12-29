import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Curated Graphics Quality Presets — strictly 'mid' and 'high' (per docs/game-specs.md).
 * Switchable live from Title Screen or Pause Menu with zero page reload.
 */
export const GRAPHICS_PRESETS = {
  mid: {
    id: 'mid',
    label: 'Mid',
    description: '1.0x DPR · 1024px Shadows · 60% Foliage · Fast Flat Water · No Bloom',
    maxDpr: 1.0,
    shadowMapSize: 1024,
    shadowType: THREE.PCFShadowMap,
    shadowFrustumHalf: 42,
    cameraFar: 230,
    fogNear: 68,
    fogFar: 185,
    foliageRatio: 0.6,
    foliageWindSway: false,
    waterHighDetail: false,
    particleRatio: 0.42,
    bloomEnabled: false,
  },
  high: {
    id: 'high',
    label: 'High',
    description: 'Up to 2.0x DPR · 2048px Soft Shadows · 100% Swaying Foliage · Specular Water · Warm Bloom',
    maxDpr: 2.0,
    shadowMapSize: 2048,
    shadowType: THREE.PCFSoftShadowMap,
    shadowFrustumHalf: 78,
    cameraFar: 420,
    fogNear: 115,
    fogFar: 335,
    foliageRatio: 1.0,
    foliageWindSway: true,
    waterHighDetail: true,
    particleRatio: 1.0,
    bloomEnabled: true,
  },
};

export class GraphicsQualityManager {
  constructor(gameScene, camera) {
    this.gameScene = gameScene;
    this.camera = camera;
    this.currentPresetId = 'high';
    this.preset = GRAPHICS_PRESETS.high;
    this._hooks = new Set();

    // Post-FX composer used strictly on 'high' preset (subtle warm bloom on emissives/lanterns)
    this.composer = null;
    this.bloomPass = null;
    this._initComposer();
  }

  _initComposer() {
    const renderer = this.gameScene.renderer;
    const width = Math.max(window.innerWidth, 1);
    const height = Math.max(window.innerHeight, 1);

    // WebGL2 multisampled render target gives crisp 4x MSAA even with post-FX active!
    const rt = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(this.gameScene.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.24, // Subtle warm glow strength — preserves crisp flat-shaded facets
      0.45, // Soft radius
      0.92  // High threshold: catches emissive lanterns, Waygate crystal, Compass Pulse & water glint
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  onQualityChange(fn) {
    this._hooks.add(fn);
    return () => this._hooks.delete(fn);
  }

  applyPreset(presetId) {
    const key = presetId === 'mid' ? 'mid' : 'high';
    const cfg = GRAPHICS_PRESETS[key];
    this.currentPresetId = key;
    this.preset = cfg;

    const renderer = this.gameScene.renderer;
    const sun = this.gameScene.sunLight;

    // 1. DPR scale
    const dpr = Math.min(window.devicePixelRatio || 1, cfg.maxDpr);
    renderer.setPixelRatio(dpr);

    // 2. Shadow map resolution, filter type & frustum bounds
    renderer.shadowMap.type = cfg.shadowType;
    if (sun.shadow.mapSize.x !== cfg.shadowMapSize) {
      sun.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    }
    const f = cfg.shadowFrustumHalf;
    sun.shadow.camera.left = -f;
    sun.shadow.camera.right = f;
    sun.shadow.camera.top = f;
    sun.shadow.camera.bottom = -f;
    sun.shadow.camera.updateProjectionMatrix();

    // 3. Draw distance & horizon fog
    this.camera.far = cfg.cameraFar;
    this.camera.updateProjectionMatrix();
    if (this.gameScene.scene.fog && this.gameScene.scene.fog.isFog) {
      this.gameScene.scene.fog.near = cfg.fogNear;
      this.gameScene.scene.fog.far = cfg.fogFar;
    }

    // 4. Resize renderer + composer cleanly
    this.resize(window.innerWidth, window.innerHeight);

    // 5. Notify world subsystems (foliage density/sway, water detail, particles)
    for (const fn of this._hooks) {
      fn(cfg);
    }
  }

  resize(width, height) {
    const w = Math.max(width, 1);
    const h = Math.max(height, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, this.preset.maxDpr);
    this.gameScene.renderer.setPixelRatio(dpr);
    this.gameScene.resize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
      this.bloomPass.setSize(w, h);
    }
  }

  render() {
    if (this.preset.bloomEnabled && this.composer) {
      this.composer.render();
    } else {
      this.gameScene.renderer.render(this.gameScene.scene, this.camera);
    }
  }
}

