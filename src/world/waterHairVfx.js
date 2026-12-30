import * as THREE from 'three';

/**
 * Animated Upward-Flowing Water-Hair Droplet Emitter for Sera (Tide-Mariner).
 * Instead of falling downward with gravity, low-poly white & aqua triangular
 * water droplets continuously rise UPWARD (+Y) off Sera's sculpted water hair
 * with gentle sinusoidal tide-sway! Runs cleanly in BOTH the Avatar Selector
 * 3D Preview and live 3D gameplay with zero per-frame allocations (1 draw call).
 */
export class WaterHairEmitter {
  constructor(count = 16) {
    this.count = count;
    this.group = new THREE.Group();
    this.group.name = 'SeraWaterHairDroplets';

    const geo = new THREE.ConeGeometry(0.022, 0.056, 3);
    const mat = new THREE.MeshBasicMaterial({
      color: '#DCF9F7',
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.frustumCulled = false;

    const cFoam = new THREE.Color('#F2FEFD');
    const cAqua = new THREE.Color('#66E6DB');
    const cCyan = new THREE.Color('#A8F5F0');
    const palette = [cFoam, cAqua, cCyan];

    this._drops = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.4;
      const rad = 0.06 + (i % 4) * 0.036;
      this._drops.push({
        baseX: Math.cos(angle) * rad,
        baseZ: Math.sin(angle) * rad,
        phase: (i / count) * 1.0,
        speed: 0.62 + (i % 5) * 0.11,
        swayAmp: 0.022 + (i % 3) * 0.01,
        maxRise: 0.34 + (i % 4) * 0.08,
      });
      this.mesh.setColorAt(i, palette[i % palette.length]);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;

    this._dummy = new THREE.Object3D();
    this._time = 0;
    this.group.add(this.mesh);
    this.update(0.016);
  }

  update(dt) {
    this._time += dt;
    const dummy = this._dummy;
    for (let i = 0; i < this.count; i++) {
      const d = this._drops[i];
      const life = (this._time * d.speed + d.phase) % 1.0; // 0 (crown) -> 1 (high above hair)
      // Upward flow (+Y in glTF bone local space, rising from scalp crest upward!)
      const y = 0.14 + life * d.maxRise;
      const swirl = Math.sin(this._time * 3.8 + d.phase * Math.PI * 2) * d.swayAmp;
      const x = d.baseX * (1 + life * 0.45) + swirl;
      const z = d.baseZ * (1 + life * 0.45) + Math.cos(this._time * 3.2 + d.phase * 6) * d.swayAmp;

      // Smooth fade-in then taper near apex
      const sc = life < 0.18 ? life / 0.18 : 1.0 - (life - 0.18) / 0.82;
      dummy.position.set(x, y, z);
      dummy.rotation.set(swirl * 3.0, this._time * 2.5 + i, -swirl * 2.5);
      dummy.scale.set(sc * 0.9, sc * 1.25, sc * 0.9);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
