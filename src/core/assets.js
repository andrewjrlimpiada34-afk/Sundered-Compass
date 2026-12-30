import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const PALETTE_GRID = 16;
const CELL_PX = 64; // Matches v2.1.0 1024x1024 Stylized Hand-Painted PBR Atlas!

// Swatch grid positions matching assets-source/scripts/palette.py
const TINT_CELLS = {
  primary: { col: 15, row: 1 }, // flannel_coral -> tunic primary
  secondary: { col: 8, row: 2 }, // cloth_indigo -> stripes & trousers
  trim: { col: 7, row: 1 }, // wood_cedar_lit -> cuffs & accent trim
};

/**
 * Shared GLB + Stylized Hand-Painted PBR Atlas loader (v2.1.0).
 * Combines smooth crease-split normals with our 1024x1024 painterly albedo,
 * roughness, and bump maps while keeping draw calls ultra-low on PC & Android!
 */
class AssetManager {
  constructor() {
    this.loader = new GLTFLoader();
    this._gltfCache = new Map();
    this._paletteImage = null;
    this._paletteTexture = null;
    this._roughnessTexture = null;
    this._bumpTexture = null;
    this._sharedMaterials = null;
    this._tintMaterialCache = new Map();
  }

  resolveUrl(assetPath) {
    if (!assetPath) return '';
    return assetPath.startsWith('/') ? `.${assetPath}` : assetPath;
  }

  _loadImage(path, optional = false) {
    return new Promise((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = (err) => (optional ? resolve(null) : reject(err));
      el.src = this.resolveUrl(path);
    });
  }

  async ensureSharedPalette() {
    if (this._sharedMaterials) return this._sharedMaterials;

    const [img, roughImg, bumpImg] = await Promise.all([
      this._loadImage('/assets/textures/palette_atlas.png', false),
      this._loadImage('/assets/textures/palette_roughness.png', true),
      this._loadImage('/assets/textures/palette_bump.png', true),
    ]);

    this._paletteImage = img;
    const makeTex = (image, isColor) => {
      if (!image) return null;
      const t = new THREE.Texture(image);
      if (isColor) t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 4;
      t.flipY = false; // glTF UV convention
      t.needsUpdate = true;
      return t;
    };

    const tex = makeTex(img, true);
    const roughTex = makeTex(roughImg, false);
    const bumpTex = makeTex(bumpImg, false);
    this._paletteTexture = tex;
    this._roughnessTexture = roughTex;
    this._bumpTexture = bumpTex;

    const matte = new THREE.MeshStandardMaterial({
      name: 'SharedStylizedPBR',
      map: tex,
      roughnessMap: roughTex || null,
      bumpMap: bumpTex || null,
      bumpScale: 0.032,
      flatShading: false,
      roughness: roughTex ? 1.0 : 0.78,
      metalness: 0.06,
    });

    const emissive = new THREE.MeshStandardMaterial({
      name: 'SharedStylizedEmissive',
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xfff4d6),
      emissiveIntensity: 1.65,
      flatShading: false,
      roughness: 0.45,
      metalness: 0.08,
    });

    const glass = new THREE.MeshStandardMaterial({
      name: 'SharedStylizedGlass',
      map: tex,
      flatShading: false,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });

    this._sharedMaterials = { matte, emissive, glass };
    return this._sharedMaterials;
  }

  /**
   * Build/retrieve a tinted 1024x1024 painterly palette material for Wayfarer outfits
   * preserving warm-top / cool-bottom cloth brushwork on every swatch!
   */
  async getTintedAvatarMaterial(tint) {
    await this.ensureSharedPalette();
    if (!tint) return this._sharedMaterials.matte;

    const key = `${tint.primaryHex}_${tint.secondaryHex}_${tint.trimHex}`;
    if (this._tintMaterialCache.has(key)) return this._tintMaterialCache.get(key);

    const w = this._paletteImage.width || PALETTE_GRID * CELL_PX;
    const h = this._paletteImage.height || PALETTE_GRID * CELL_PX;
    const cellW = Math.floor(w / PALETTE_GRID);
    const cellH = Math.floor(h / PALETTE_GRID);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(this._paletteImage, 0, 0, w, h);

    const paintCell = (cell, hex) => {
      if (!hex) return;
      const x = cell.col * cellW;
      const y = cell.row * cellH;
      ctx.fillStyle = hex;
      ctx.fillRect(x, y, cellW, cellH);
      const grad = ctx.createLinearGradient(x, y, x, y + cellH);
      grad.addColorStop(0, 'rgba(255, 248, 224, 0.16)');
      grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.0)');
      grad.addColorStop(1, 'rgba(12, 26, 54, 0.18)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cellW, cellH);
    };
    paintCell(TINT_CELLS.primary, tint.primaryHex);
    paintCell(TINT_CELLS.secondary, tint.secondaryHex);
    paintCell(TINT_CELLS.trim, tint.trimHex);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.flipY = false;
    tex.needsUpdate = true;

    const mat = new THREE.MeshStandardMaterial({
      name: `WayfarerTint_${tint.id}`,
      map: tex,
      roughnessMap: this._roughnessTexture || null,
      bumpMap: this._bumpTexture || null,
      bumpScale: 0.028,
      flatShading: false,
      roughness: this._roughnessTexture ? 1.0 : 0.78,
      metalness: 0.06,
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
