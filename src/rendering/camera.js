import * as THREE from 'three';

/**
 * Spring-damped Third-Person Orbit Follow Camera + Scenic Title Screen Orbit.
 * Supports smooth mouse drag, pointer-lock, touch drag, scroll zoom,
 * terrain floor clearance, and sprint FOV kick.
 */
export class ThirdPersonCamera {
  constructor(aspect = 16 / 9) {
    this.camera = new THREE.PerspectiveCamera(56, aspect, 0.15, 420);
    this.yaw = 0.42; // Radians around Y
    this.pitch = 0.32; // Radians above horizon
    this.distance = 7.8;
    this.targetDistance = 7.8;
    this.minDistance = 4.4;
    this.maxDistance = 12.5;

    this.pivotOffset = new THREE.Vector3(0, 1.48, 0);
    this._currentPivot = new THREE.Vector3(0, 3.0, 14);
    this._desiredPivot = new THREE.Vector3();
    this._desiredPos = new THREE.Vector3();
    this._currentPos = new THREE.Vector3(6, 6, 22);
    this._titlePos = new THREE.Vector3();
    this._titleAngle = 0.25;
  }

  setAspect(width, height) {
    this.camera.aspect = Math.max(width, 1) / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
  }

  /**
   * Forward XZ unit vector projected onto the ground plane for camera-relative movement.
   */
  getForwardXZ(out = new THREE.Vector3()) {
    this.camera.getWorldDirection(out);
    out.y = 0;
    if (out.lengthSq() < 1e-6) out.set(0, 0, -1);
    return out.normalize();
  }

  getRightXZ(out = new THREE.Vector3()) {
    this.getForwardXZ(out);
    out.cross(THREE.Object3D.DEFAULT_UP).normalize();
    return out;
  }

  getCompassHeadingDeg() {
    const fwd = this.getForwardXZ();
    const deg = (Math.atan2(fwd.x, -fwd.z) * 180) / Math.PI;
    return (deg + 360) % 360;
  }

  update(dt, { mode, targetPos, isSprinting, input, getGroundHeight, isUnderwater = false, cinematicOverride = null }) {
    if (cinematicOverride?.active) {
      this.camera.position.lerp(cinematicOverride.cameraPos, Math.min(1, dt * 4.5));
      this.camera.lookAt(cinematicOverride.cameraTarget);
      return;
    }

    if (mode === 'title' || mode === 'worldmap') {
      // Gentle cinematic Briarhaven valley orbit matching the reference composition
      this._titleAngle += dt * 0.085;
      const radius = 21.5;
      const cx = 4 + Math.sin(this._titleAngle) * radius;
      const cz = 14 + Math.cos(this._titleAngle) * radius * 0.72;
      const groundY = getGroundHeight ? getGroundHeight(cx, cz) : 1.0;
      this._titlePos.set(cx, Math.max(groundY + 5.2, 7.6), cz);
      this.camera.position.lerp(this._titlePos, Math.min(1, dt * 3));
      this.camera.lookAt(5, 2.4, -6);
      return;
    }

    const { dx, dy, dz } = input.consumeCameraDelta();
    this.yaw -= dx;
    const minPitch = isUnderwater ? -0.95 : -0.22;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy, minPitch, 1.12);
    this.targetDistance = THREE.MathUtils.clamp(
      this.targetDistance + dz,
      this.minDistance,
      this.maxDistance
    );

    const smooth = 1 - Math.exp(-11 * dt);
    this.distance = THREE.MathUtils.lerp(this.distance, this.targetDistance, smooth);

    const targetFov = isSprinting ? 62 : 56;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
      this.camera.updateProjectionMatrix();
    }

    this._desiredPivot.copy(targetPos).add(this.pivotOffset);
    this._currentPivot.lerp(this._desiredPivot, 1 - Math.exp(-14 * dt));

    const horiz = Math.cos(this.pitch) * this.distance;
    const vert = Math.sin(this.pitch) * this.distance;
    this._desiredPos.set(
      this._currentPivot.x + Math.sin(this.yaw) * horiz,
      this._currentPivot.y + vert,
      this._currentPivot.z + Math.cos(this.yaw) * horiz
    );

    // Keep camera above terrain (and below abyssal ocean surface when underwater!)
    if (getGroundHeight) {
      const groundH = getGroundHeight(this._desiredPos.x, this._desiredPos.z);
      const minCamY = isUnderwater ? groundH + 0.75 : Math.max(groundH + 0.75, 0.55);
      if (this._desiredPos.y < minCamY) {
        this._desiredPos.y = minCamY;
      }
      if (isUnderwater && this._desiredPos.y > -1.4) {
        this._desiredPos.y = -1.4;
      }
    }

    this._currentPos.lerp(this._desiredPos, 1 - Math.exp(-16 * dt));
    this.camera.position.copy(this._currentPos);
    this.camera.lookAt(this._currentPivot);
  }
}

