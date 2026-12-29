import * as THREE from 'three';

/**
 * Lightweight 2.5D Collision, Slope, Arched Bridge & Dock Surface Resolver.
 * Keeps movement buttery smooth around cottages, stalls, fences, trees,
 * and ensures clean, clip-free traversal across the arched wooden plank bridge.
 */
export class WorldCollision {
  constructor(getTerrainHeight) {
    this.getTerrainHeight = getTerrainHeight;
    this.circles = []; // { x, z, r }
    this.boxes = []; // { cx, cz, hw, hd, cos, sin }
    this.bridges = []; // { cx, cz, halfLen, halfWid, baseY, archH, rampExt }
    this.decks = []; // { cx, cz, hw, hd, y }
    this.maxSlopeTan = Math.tan((44 * Math.PI) / 180);
  }

  clear() {
    this.circles.length = 0;
    this.boxes.length = 0;
    this.bridges.length = 0;
    this.decks.length = 0;
  }

  addCircle(x, z, radius) {
    this.circles.push({ x, z, r: radius });
  }

  addBox(cx, cz, width, depth, rotY = 0) {
    this.boxes.push({
      cx,
      cz,
      hw: width * 0.5,
      hd: depth * 0.5,
      cos: Math.cos(-rotY),
      sin: Math.sin(-rotY),
      invCos: Math.cos(rotY),
      invSin: Math.sin(rotY),
    });
  }

  addBridgeDeck({ cx, cz, halfLen, halfWid, baseY, archH, rampExt = 1.25 }) {
    this.bridges.push({ cx, cz, halfLen, halfWid, baseY, archH, rampExt });
  }

  addFlatDeck({ cx, cz, width, depth, y }) {
    this.decks.push({ cx, cz, hw: width * 0.5, hd: depth * 0.5, y });
  }

  /**
   * Returns { y, surfaceHint, onBridge, onDeck } for any XZ point.
   */
  sampleWalkableSurface(x, z) {
    const terrainY = this.getTerrainHeight(x, z);
    let bestY = terrainY;
    let surfaceHint = null;
    let onBridge = false;
    let onDeck = false;

    for (const b of this.bridges) {
      const dx = x - b.cx;
      const dz = z - b.cz;
      const totalLen = b.halfLen + b.rampExt;
      if (Math.abs(dx) <= totalLen && Math.abs(dz) <= b.halfWid) {
        let deckY;
        if (Math.abs(dx) <= b.halfLen) {
          const t = dx / b.halfLen;
          deckY = b.baseY + b.archH * Math.max(0, 1 - t * t);
        } else {
          // Smooth ground-blend entry ramp at both bridge ends
          const rampT = 1 - (Math.abs(dx) - b.halfLen) / b.rampExt;
          const endTerrainY = this.getTerrainHeight(x, z);
          deckY = THREE.MathUtils.lerp(endTerrainY, b.baseY, THREE.MathUtils.clamp(rampT, 0, 1));
        }
        if (deckY >= bestY - 0.15) {
          bestY = Math.max(bestY, deckY);
          surfaceHint = 'wood';
          onBridge = Math.abs(dx) <= b.halfLen;
        }
      }
    }

    for (const d of this.decks) {
      if (Math.abs(x - d.cx) <= d.hw && Math.abs(z - d.cz) <= d.hd) {
        if (d.y >= bestY - 0.25) {
          bestY = Math.max(bestY, d.y);
          surfaceHint = 'wood';
          onDeck = true;
        }
      }
    }

    return { y: bestY, surfaceHint, onBridge, onDeck };
  }

  /**
   * Resolve player horizontal movement against solid buildings, fences, trees,
   * bridge handrails, and steep unwalkable slopes.
   */
  resolveMovement(prevX, prevZ, nextX, nextZ, playerRadius = 0.42, worldLimit = 64) {
    let x = THREE.MathUtils.clamp(nextX, -worldLimit, worldLimit);
    let z = THREE.MathUtils.clamp(nextZ, -worldLimit, worldLimit);

    // 1. Bridge handrail containment: when already on the bridge span, keep cleanly inside wooden rails
    for (const b of this.bridges) {
      const prevOnSpan =
        Math.abs(prevX - b.cx) < b.halfLen - 0.15 && Math.abs(prevZ - b.cz) < b.halfWid;
      if (prevOnSpan && Math.abs(x - b.cx) < b.halfLen - 0.15) {
        const railMaxZ = b.halfWid - playerRadius * 0.7;
        z = THREE.MathUtils.clamp(z, b.cz - railMaxZ, b.cz + railMaxZ);
      }
    }

    // 2. Two-pass circle & OBB push-out for clean corner sliding
    for (let iter = 0; iter < 2; iter++) {
      for (const c of this.circles) {
        const dx = x - c.x;
        const dz = z - c.z;
        const minDist = c.r + playerRadius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const push = minDist - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        }
      }

      for (const box of this.boxes) {
        const rx = x - box.cx;
        const rz = z - box.cz;
        // Transform player center into box local frame
        const lx = rx * box.cos - rz * box.sin;
        const lz = rx * box.sin + rz * box.cos;

        const clampedX = THREE.MathUtils.clamp(lx, -box.hw, box.hw);
        const clampedZ = THREE.MathUtils.clamp(lz, -box.hd, box.hd);
        let dlx = lx - clampedX;
        let dlz = lz - clampedZ;
        const dSq = dlx * dlx + dlz * dlz;

        if (dSq < playerRadius * playerRadius) {
          let pushLX = 0;
          let pushLZ = 0;
          if (dSq > 1e-8) {
            const d = Math.sqrt(dSq);
            const pen = playerRadius - d;
            pushLX = (dlx / d) * pen;
            pushLZ = (dlz / d) * pen;
          } else {
            // Inside box: push along nearest local face
            const penX = box.hw - Math.abs(lx) + playerRadius;
            const penZ = box.hd - Math.abs(lz) + playerRadius;
            if (penX < penZ) pushLX = lx >= 0 ? penX : -penX;
            else pushLZ = lz >= 0 ? penZ : -penZ;
          }
          // Rotate local push back to world XZ
          x += pushLX * box.invCos - pushLZ * box.invSin;
          z += pushLX * box.invSin + pushLZ * box.invCos;
        }
      }
    }

    // 3. Steep slope check (prevents climbing vertical riverbank cliffs while keeping bridge/meadow smooth)
    const stepDist = Math.hypot(x - prevX, z - prevZ);
    if (stepDist > 0.005) {
      const prevSurf = this.sampleWalkableSurface(prevX, prevZ);
      const nextSurf = this.sampleWalkableSurface(x, z);
      const rise = nextSurf.y - prevSurf.y;
      if (!nextSurf.onBridge && !nextSurf.onDeck && rise > 0 && rise / stepDist > this.maxSlopeTan) {
        // Dampen uphill movement cleanly so player slides sideways along steep banks
        x = THREE.MathUtils.lerp(prevX, x, 0.25);
        z = THREE.MathUtils.lerp(prevZ, z, 0.25);
      }
    }

    return { x, z };
  }
}
