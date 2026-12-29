import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const PALETTE_GRID = 16;
const CELL_PX = 16;

// Swatch grid positions matching blender-source/scripts/palette.py
// (flannel_coral = idx 31 -> col 15, row 1; cloth_indigo = idx 40 -> col 8, row 2; wood_cedar_lit = idx 23 -> col 7, row 1)
const TINT_CELLS = {
  primary: { col: 15, row: 1 }, // flannel_coral -> tunic primary
  secondary: { col: 8, row: 2 }, // cloth_indigo -> stripes & trousers
  trim: { col: 7, row: 1 }, // wood_cedar_lit -> cuffs & accent trim
};

/**
 * Shared GLB + Palette Atlas loader enforcing flat-shaded matte aesthetics
 * and ultra-low material/draw-call overhead across desktop and Android.
 */
class AssetManager {
  constructor() {
    this.loader = new GLTFLoader();
    this._gltfCache = new Map();
    this._paletteImage = null;
    this._paletteTexture = null;
    this._sharedMaterials = null;
    this._tintMaterialCache = new Map();
  }

  resolveUrl(assetPath) {
    if (!assetPath) return '';
    return assetPath.startsWith('/') ? `.${assetPath}` : assetPath;
  }

  async ensureSharedPalette() {
    if (this._sharedMaterials) return this._sharedMaterials;

    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = this.resolveUrl('/assets/textures/palette_atlas.png');
    });

    this._paletteImage = img;
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.flipY = false; // glTF UV convention
    tex.needsUpdate = true;
    this._paletteTexture = tex;

    const matte = new THREE.MeshStandardMaterial({
      name: 'SharedPaletteMatte',
      map: tex,
      flatShading: true,
      roughness: 0.9,
      metalness: 0.0,
    });

    const emissive = new THREE.MeshStandardMaterial({
      name: 'SharedPaletteEmissive',
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.45,
      flatShading: true,
      roughness: 0.55,
      metalness: 0.05,
    });

    const glass = new THREE.MeshStandardMaterial({
      name: 'SharedPaletteGlass',
      map: tex,
      flatShading: true,
      roughness: 0.2,
      metalness: 0.08,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });

    this._sharedMaterials = { matte, emissive, glass };
    return this._sharedMaterials;
  }

  /**
   * Build/retrieve a custom 256x256 palette canvas material for Wayfarer outfit tints
   * without touching skin, hair, eyes, or leather palette swatches!
   */
  async getTintedAvatarMaterial(tint) {
    await this.ensureSharedPalette();
    if (!tint) return this._sharedMaterials.matte;

    const key = `${tint.primaryHex}_${tint.secondaryHex}_${tint.trimHex}`;
    if (this._tintMaterialCache.has(key)) return this._tintMaterialCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = PALETTE_GRID * CELL_PX;
    canvas.height = PALETTE_GRID * CELL_PX;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(this._paletteImage, 0, 0, canvas.width, canvas.height);

    const paintCell = (cell, hex) => {
      if (!hex) return;
      ctx.fillStyle = hex;
      ctx.fillRect(cell.col * CELL_PX, cell.row * CELL_PX, CELL_PX, CELL_PX);
    };
    paintCell(TINT_CELLS.primary, tint.primaryHex);
    paintCell(TINT_CELLS.secondary, tint.secondaryHex);
    paintCell(TINT_CELLS.trim, tint.trimHex);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.flipY = false;
    tex.needsUpdate = true;

    const mat = new THREE.MeshStandardMaterial({
      name: `WayfarerTint_${tint.id}`,
      map: tex,
      flatShading: true,
      roughness: 0.9,
      metalness: 0.0,
    });
    this._tintMaterialCache.set(key, mat);
    return mat;
  }

  async loadGltf(assetPath) {
    await this.ensureSharedPalette();
    const url = this.resolveUrl(assetPath);
    if (!this._gltfCache.has(url)) {
      const promise = new Promise((resolve, reject) => {
        this.loader.load(url, resolve, undefined, reject);
      });
      this._gltfCache.set(url, promise);
    }
    return this._gltfCache.get(url);
  }

  /**
   * Clone a static .glb model and bind our shared flat-shaded palette materials
   * so all meshes stay razor-sharp and ultra-low draw call.
   */
  async cloneStaticModel(assetPath, { castShadow = true, receiveShadow = true } = {}) {
    const gltf = await this.loadGltf(assetPath);
    const root = gltf.scene.clone(true);
    this._normalizeMaterials(root, castShadow, receiveShadow);
    return root;
  }

  /**
   * Clone a rigged/skinned .glb model (such as avatar_base.glb) using SkeletonUtils
   * so multiple independent characters + the Avatar Selector preview can animate simultaneously.
   */
  async cloneRiggedModel(assetPath, { castShadow = true, receiveShadow = true } = {}) {
    const gltf = await this.loadGltf(assetPath);
    const root = SkeletonUtils.clone(gltf.scene);
    this._normalizeMaterials(root, castShadow, receiveShadow);
    return {
      scene: root,
      animations: gltf.animations || [],
    };
  }

  _normalizeMaterials(root, castShadow, receiveShadow) {
    const { matte, emissive, glass } = this._sharedMaterials;
    root.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = castShadow;
      node.receiveShadow = receiveShadow;

      const swapMat = (m) => {
        const name = (m?.name || '').toLowerCase();
        if (name.includes('emissive')) return emissive;
        if (name.includes('glass')) return glass;
        return matte;
      };

      if (Array.isArray(node.material)) {
        node.material = node.material.map(swapMat);
      } else {
        node.material = swapMat(node.material);
      }
    });
  }
}

export const assets = new AssetManager();
