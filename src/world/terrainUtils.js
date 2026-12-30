import * as THREE from 'three';

/**
 * O(1) Spatial-Grid Barycentric Ground Sampler for Flat-Shaded Low-Poly Terrain Meshes.
 * Solves the root cause of floating NPCs, wildlife, and props:
 *   - Procedural maps build coarse (~2.2m), X/Z-jittered non-indexed terrain meshes.
 *   - Analytical getTerrainHeight(x, z) diverges from the rendered triangle surface by up to 0.7m+
 *     on embankments, riverbanks, cliffs, and hills.
 *   - TerrainGrounder indexes the ACTUAL rendered triangles into a 2D uniform grid once on map load
 *     (<4ms) and performs zero-allocation exact barycentric (y, normalY) sampling in O(1) time.
 */
export class TerrainGrounder {
  constructor(terrainMesh, fallbackHeightFn = null, { cellSize = 4.0 } = {}) {
    this.fallbackHeightFn = fallbackHeightFn;
    this.cellSize = cellSize;
    this.minX = 0;
    this.minZ = 0;
    this.cols = 0;
    this.rows = 0;
    this.triData = null; // Flat Float32Array: 10 floats per tri [ax,ay,az, bx,by,bz, cx,cy,cz, ny]
    this.cells = null;

    if (terrainMesh?.geometry) {
      this._buildFromGeometry(terrainMesh.geometry, terrainMesh.position);
    }
  }

  _buildFromGeometry(geo, offset = null) {
    const pos = geo.attributes.position;
    if (!pos) return;
    const index = geo.index;
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
    if (triCount <= 0) return;

    const ox = offset ? offset.x : 0;
    const oy = offset ? offset.y : 0;
    const oz = offset ? offset.z : 0;

    const triData = new Float32Array(triCount * 10);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      const ax = pos.getX(i0) + ox;
      const ay = pos.getY(i0) + oy;
      const az = pos.getZ(i0) + oz;
      const bx = pos.getX(i1) + ox;
      const by = pos.getY(i1) + oy;
      const bz = pos.getZ(i1) + oz;
      const cx = pos.getX(i2) + ox;
      const cy = pos.getY(i2) + oy;
      const cz = pos.getZ(i2) + oz;

      // Face normal Y component for slope physics & grounding
      const e1x = bx - ax;
      const e1y = by - ay;
      const e1z = bz - az;
      const e2x = cx - ax;
      const e2y = cy - ay;
      const e2z = cz - az;
      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      const len = Math.hypot(nx, ny, nz) || 1;
      const unitNy = Math.abs(ny / len);

      const base = t * 10;
      triData[base] = ax;
      triData[base + 1] = ay;
      triData[base + 2] = az;
      triData[base + 3] = bx;
      triData[base + 4] = by;
      triData[base + 5] = bz;
      triData[base + 6] = cx;
      triData[base + 7] = cy;
      triData[base + 8] = cz;
      triData[base + 9] = unitNy;

      if (ax < minX) minX = ax;
      if (bx < minX) minX = bx;
      if (cx < minX) minX = cx;
      if (ax > maxX) maxX = ax;
      if (bx > maxX) maxX = bx;
      if (cx > maxX) maxX = cx;

      if (az < minZ) minZ = az;
      if (bz < minZ) minZ = bz;
      if (cz < minZ) minZ = cz;
      if (az > maxZ) maxZ = az;
      if (bz > maxZ) maxZ = bz;
      if (cz > maxZ) maxZ = cz;
    }

    const cs = this.cellSize;
    const cols = Math.max(1, Math.ceil((maxX - minX) / cs) + 1);
    const rows = Math.max(1, Math.ceil((maxZ - minZ) / cs) + 1);
    const cells = new Array(cols * rows);

    for (let t = 0; t < triCount; t++) {
      const base = t * 10;
      const ax = triData[base];
      const az = triData[base + 2];
      const bx = triData[base + 3];
      const bz = triData[base + 5];
      const cx = triData[base + 6];
      const cz = triData[base + 8];

      const tMinX = Math.min(ax, bx, cx);
      const tMaxX = Math.max(ax, bx, cx);
      const tMinZ = Math.min(az, bz, cz);
      const tMaxZ = Math.max(az, bz, cz);

      const c0 = Math.max(0, Math.floor((tMinX - minX) / cs));
      const c1 = Math.min(cols - 1, Math.floor((tMaxX - minX) / cs));
      const r0 = Math.max(0, Math.floor((tMinZ - minZ) / cs));
      const r1 = Math.min(rows - 1, Math.floor((tMaxZ - minZ) / cs));

      for (let r = r0; r <= r1; r++) {
        const rowOff = r * cols;
        for (let c = c0; c <= c1; c++) {
          const idx = rowOff + c;
          if (!cells[idx]) cells[idx] = [t];
          else cells[idx].push(t);
        }
      }
    }

    this.minX = minX;
    this.minZ = minZ;
    this.cols = cols;
    this.rows = rows;
    this.triData = triData;
    this.cells = cells;
  }

  /**
   * Sample exact rendered triangle height & vertical normal at (x, z).
   * Writes into optional `out` object to stay strictly zero-allocation in frame loops.
   */
  sampleSurface(x, z, out = { y: 0, normalY: 1, hit: false }) {
    if (!this.cells || !this.triData) {
      out.y = this.fallbackHeightFn ? this.fallbackHeightFn(x, z) : 0;
      out.normalY = 1;
      out.hit = false;
      return out;
    }

    const c = Math.floor((x - this.minX) / this.cellSize);
    const r = Math.floor((z - this.minZ) / this.cellSize);
    if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) {
      out.y = this.fallbackHeightFn ? this.fallbackHeightFn(x, z) : 0;
      out.normalY = 1;
      out.hit = false;
      return out;
    }

    const bucket = this.cells[r * this.cols + c];
    if (!bucket) {
      out.y = this.fallbackHeightFn ? this.fallbackHeightFn(x, z) : 0;
      out.normalY = 1;
      out.hit = false;
      return out;
    }

    const d = this.triData;
    const eps = -1e-4;
    let bestY = -Infinity;
    let bestNy = 1;
    let found = false;

    for (let i = 0; i < bucket.length; i++) {
      const base = bucket[i] * 10;
      const ax = d[base];
      const az = d[base + 2];
      const bx = d[base + 3];
      const bz = d[base + 5];
      const cx = d[base + 6];
      const cz = d[base + 8];

      const v0x = cx - ax;
      const v0z = cz - az;
      const v1x = bx - ax;
      const v1z = bz - az;
      const v2x = x - ax;
      const v2z = z - az;

      const denom = v0x * v1z - v1x * v0z;
      if (Math.abs(denom) < 1e-10) continue;

      const inv = 1 / denom;
      const u = (v2x * v1z - v1x * v2z) * inv;
      if (u < eps) continue;
      const v = (v0x * v2z - v2x * v0z) * inv;
      if (v < eps || u + v > 1.0002) continue;

      const w = 1 - u - v;
      const y = w * d[base + 1] + v * d[base + 4] + u * d[base + 7];
      if (!found || y > bestY) {
        bestY = y;
        bestNy = d[base + 9];
        found = true;
      }
    }

    if (found) {
      out.y = bestY;
      out.normalY = bestNy;
      out.hit = true;
      return out;
    }

    out.y = this.fallbackHeightFn ? this.fallbackHeightFn(x, z) : 0;
    out.normalY = 1;
    out.hit = false;
    return out;
  }

  sampleHeight(x, z) {
    return this.sampleSurface(x, z, this._scratch || (this._scratch = { y: 0, normalY: 1, hit: false })).y;
  }
}

// --- Shared Low-Poly Grounded Contact Shadow Disc (Zero Texture, 1 Geo + 1 Mat!) ---
let _sharedShadowGeo = null;
let _sharedShadowMat = null;

/**
 * Creates a crisp, low-poly flat-shaded dark-indigo ground contact shadow disc.
 * Reuses a single CircleGeometry & MeshBasicMaterial across all NPCs, wildlife, and the player
 * so grounded characters visually anchor cleanly on both Mid (1024px) and High (2048px) presets.
 */
export function createContactShadow(radius = 0.44, yOffset = 0.03) {
  if (!_sharedShadowGeo) {
    _sharedShadowGeo = new THREE.CircleGeometry(1, 10);
    _sharedShadowGeo.rotateX(-Math.PI / 2);
  }
  if (!_sharedShadowMat) {
    _sharedShadowMat = new THREE.MeshBasicMaterial({
      color: '#061538',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  }
  const disc = new THREE.Mesh(_sharedShadowGeo, _sharedShadowMat);
  disc.name = 'ContactShadow';
  disc.scale.setScalar(radius);
  disc.position.y = yOffset;
  disc.castShadow = false;
  disc.receiveShadow = false;
  disc.renderOrder = 1;
  return disc;
}
