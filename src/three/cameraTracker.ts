import * as THREE from 'three';

export type CameraMode = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface CameraModeMeta {
  id: CameraMode;
  key: 'trackside' | 'chase' | 'helicopter' | 'cinema' | 'rider' | 'gyro_tail' | 'low_apex' | 'hero_side';
  label: string;
  shortLabel: string;
  description: string;
}

export const CAMERA_MODES: readonly CameraModeMeta[] = [
  {
    id: 1,
    key: 'trackside',
    label: 'Trackside',
    shortLabel: 'Trackside',
    description: 'Kamera broadcast pinggir lintasan tracking objek pembalap',
  },
  {
    id: 2,
    key: 'chase',
    label: 'Chase',
    shortLabel: 'Chase',
    description: 'Kamera kejar dinamis mengikuti belakang motor pembalap',
  },
  {
    id: 3,
    key: 'helicopter',
    label: 'Helikopter',
    shortLabel: 'Helikopter',
    description: 'Helikopter view udara yang terus tracking pembalap dari atas',
  },
  {
    id: 4,
    key: 'cinema',
    label: 'Cinema',
    shortLabel: 'Cinema',
    description: 'Kamera orbit sinematik mengelilingi objek pembalap',
  },
  {
    id: 5,
    key: 'rider',
    label: 'Rider',
    shortLabel: 'Rider',
    description: 'Kamera onboard kokpit pembalap mengikuti arah pandang',
  },
  {
    id: 6,
    key: 'gyro_tail',
    label: 'Gyro Tail',
    shortLabel: 'Gyro Tail',
    description: 'Kamera gyro ekor motor dengan horizon stabil ala MotoGP',
  },
  {
    id: 7,
    key: 'low_apex',
    label: 'Apex Curb',
    shortLabel: 'Apex Curb',
    description: 'Kamera sudut rendah kerb tikungan tracking motor melesat',
  },
  {
    id: 8,
    key: 'hero_side',
    label: 'Hero 3/4',
    shortLabel: 'Hero 3/4',
    description: 'Kamera depan serong 3/4 menyorot fairing, winglet & pembalap',
  },
] as const;

export const AUTO_CAM_SEQUENCE: readonly CameraMode[] = [2, 3, 1, 8, 4, 6, 7, 5];

export interface TrackedObjectSnapshot {
  objectId: string;
  worldPos: THREE.Vector3;
  forwardDir: THREE.Vector3;
  leanAngle: number;
  pitchAngle: number;
  boostPower: number;
  speedMps: number;
  lapT: number;
}

export interface TrackStationHint {
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  curvature: number;
  defaultSide: number;
}

export interface CameraOutputPose {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  up: THREE.Vector3;
  fov: number;
  trackedPos: THREE.Vector3;
  trackedForward: THREE.Vector3;
}

// Critically-damped spring (C1 velocity continuity — zero jerk or stutter on target/mode switches)
export function smoothDampVec3(
  current: THREE.Vector3,
  target: THREE.Vector3,
  velocity: THREE.Vector3,
  smoothTime: number,
  dt: number
): void {
  const st = Math.max(0.0001, smoothTime);
  const clampedDt = Math.max(0.0001, Math.min(0.1, dt));
  const omega = 2 / st;
  const x = omega * clampedDt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);

  const cx = current.x - target.x;
  const cy = current.y - target.y;
  const cz = current.z - target.z;

  const tx = (velocity.x + omega * cx) * clampedDt;
  const ty = (velocity.y + omega * cy) * clampedDt;
  const tz = (velocity.z + omega * cz) * clampedDt;

  velocity.x = (velocity.x - omega * tx) * exp;
  velocity.y = (velocity.y - omega * ty) * exp;
  velocity.z = (velocity.z - omega * tz) * exp;

  current.x = target.x + (cx + tx) * exp;
  current.y = target.y + (cy + ty) * exp;
  current.z = target.z + (cz + tz) * exp;
}

const _tmpQuat = new THREE.Quaternion();
const _tmpForward = new THREE.Vector3();
const _tmpWorldPos = new THREE.Vector3();

/**
 * Reads live world-space position & forward direction directly from a Three.js Object3D
 * (e.g. a rider's BikeInstanceRig.root or waiting-grid anchor Object3D).
 */
export function extractTrackedObjectSnapshot(
  targetObject: THREE.Object3D,
  objectId: string,
  leanAngle: number,
  pitchAngle: number,
  boostPower: number,
  speedMps: number,
  lapT: number,
  out?: TrackedObjectSnapshot
): TrackedObjectSnapshot {
  targetObject.updateMatrixWorld(true);
  targetObject.getWorldPosition(_tmpWorldPos);
  targetObject.getWorldQuaternion(_tmpQuat);
  _tmpForward.set(0, 0, 1).applyQuaternion(_tmpQuat);
  _tmpForward.y = 0;
  if (_tmpForward.lengthSq() < 1e-6) {
    _tmpForward.set(0, 0, 1);
  } else {
    _tmpForward.normalize();
  }

  if (out) {
    out.objectId = objectId;
    out.worldPos.copy(_tmpWorldPos);
    out.forwardDir.copy(_tmpForward);
    out.leanAngle = leanAngle;
    out.pitchAngle = pitchAngle;
    out.boostPower = boostPower;
    out.speedMps = speedMps;
    out.lapT = lapT;
    return out;
  }

  return {
    objectId,
    worldPos: _tmpWorldPos.clone(),
    forwardDir: _tmpForward.clone(),
    leanAngle,
    pitchAngle,
    boostPower,
    speedMps,
    lapT,
  };
}

/**
 * Unified Object-Tracking Camera System used across ALL 8 camera modes (and pre-race grid orbit).
 * Guarantees continuous C1 target handoff, zero-lag object lock at 320 km/h, and smooth mode switching.
 */
export class CameraObjectTracker {
  private smoothTargetInitialized = false;
  private smoothCamInitialized = false;

  private lastObjectId: string | null = null;
  private handoffBlend = 1;
  private handoffStartPos = new THREE.Vector3();
  private handoffStartFwd = new THREE.Vector3(0, 0, 1);
  private handoffStartLean = 0;
  private handoffStartPitch = 0;
  private handoffStartBoost = 0;
  private handoffStartSpeed = 0;
  private handoffStartLapT = 0;

  private smoothPos = new THREE.Vector3();
  private smoothFwd = new THREE.Vector3(0, 0, 1);
  private smoothLean = 0;
  private smoothPitch = 0;
  private smoothBoost = 0;
  private smoothSpeed = 0;
  private smoothLapT = 0;
  private smoothTrackSide = -1;

  private currentCamPos = new THREE.Vector3();
  private currentLookAt = new THREE.Vector3();
  private currentUp = new THREE.Vector3(0, 1, 0);
  private currentFov = 50;

  private camWorldVel = new THREE.Vector3();
  private lookWorldVel = new THREE.Vector3();
  private camRelPos = new THREE.Vector3();
  private lookRelPos = new THREE.Vector3();
  private camRelVel = new THREE.Vector3();
  private lookRelVel = new THREE.Vector3();

  private previousMode: CameraMode | null = null;
  private wasRelativeRig = false;
  private modeTransitionTimer = 0;

  // Scratch vectors to avoid per-frame allocations
  private desiredCamPos = new THREE.Vector3();
  private desiredLookAt = new THREE.Vector3();
  private desiredUp = new THREE.Vector3(0, 1, 0);
  private desiredRelCam = new THREE.Vector3();
  private desiredRelLook = new THREE.Vector3();
  private tmpFwd = new THREE.Vector3();
  private tmpRight = new THREE.Vector3();
  private worldUp = new THREE.Vector3(0, 1, 0);

  public reset(defaultSide = -1): void {
    this.smoothTargetInitialized = false;
    this.smoothCamInitialized = false;
    this.lastObjectId = null;
    this.handoffBlend = 1;
    this.modeTransitionTimer = 0;
    this.previousMode = null;
    this.wasRelativeRig = false;
    this.smoothTrackSide = defaultSide;
    this.camWorldVel.set(0, 0, 0);
    this.lookWorldVel.set(0, 0, 0);
    this.camRelVel.set(0, 0, 0);
    this.lookRelVel.set(0, 0, 0);
  }

  public getSmoothLapT(): number {
    return this.smoothLapT;
  }

  public getHandoffBlend(): number {
    return this.handoffBlend;
  }

  public getTrackedSide(): number {
    return this.smoothTrackSide;
  }

  public update(
    target: TrackedObjectSnapshot,
    mode: CameraMode,
    timeSec: number,
    dt: number,
    stationHint: TrackStationHint,
    isWaitingGrid = false,
    out?: CameraOutputPose
  ): CameraOutputPose {
    const clampedDt = Math.max(0.001, Math.min(0.06, dt));

    // 1. Track the target Object3D with smooth C1 handoff when switching objects
    if (!this.smoothTargetInitialized) {
      this.smoothPos.copy(target.worldPos);
      this.smoothFwd.copy(target.forwardDir).normalize();
      this.smoothLean = target.leanAngle;
      this.smoothPitch = target.pitchAngle;
      this.smoothBoost = target.boostPower;
      this.smoothSpeed = target.speedMps;
      this.smoothLapT = target.lapT;
      this.smoothTrackSide = stationHint.defaultSide;
      this.lastObjectId = target.objectId;
      this.handoffBlend = 1;
      this.smoothTargetInitialized = true;
    } else {
      if (target.objectId !== this.lastObjectId) {
        this.handoffStartPos.copy(this.smoothPos);
        this.handoffStartFwd.copy(this.smoothFwd);
        this.handoffStartLean = this.smoothLean;
        this.handoffStartPitch = this.smoothPitch;
        this.handoffStartBoost = this.smoothBoost;
        this.handoffStartSpeed = this.smoothSpeed;
        this.handoffStartLapT = this.smoothLapT;
        this.handoffBlend = 0;
        this.lastObjectId = target.objectId;
      }

      if (this.handoffBlend < 1) {
        this.handoffBlend = Math.min(1, this.handoffBlend + clampedDt / 0.65);
        const ease = this.handoffBlend * this.handoffBlend * (3 - 2 * this.handoffBlend);
        this.smoothPos.lerpVectors(this.handoffStartPos, target.worldPos, ease);
        this.smoothFwd.lerpVectors(this.handoffStartFwd, target.forwardDir, ease).normalize();
        this.smoothLean = this.handoffStartLean + (target.leanAngle - this.handoffStartLean) * ease;
        this.smoothPitch = this.handoffStartPitch + (target.pitchAngle - this.handoffStartPitch) * ease;
        this.smoothBoost = this.handoffStartBoost + (target.boostPower - this.handoffStartBoost) * ease;
        this.smoothSpeed = this.handoffStartSpeed + (target.speedMps - this.handoffStartSpeed) * ease;

        let dLap = target.lapT - this.handoffStartLapT;
        if (dLap > 0.5) dLap -= 1;
        if (dLap < -0.5) dLap += 1;
        this.smoothLapT = (((this.handoffStartLapT + dLap * ease) % 1) + 1) % 1;
      } else {
        // Locked onto the moving Object3D with smooth heading & lean damping
        this.smoothPos.copy(target.worldPos);
        this.smoothFwd.lerp(target.forwardDir, 1 - Math.exp(-16.0 * clampedDt)).normalize();
        this.smoothLean = THREE.MathUtils.damp(this.smoothLean, target.leanAngle, 12.0, clampedDt);
        this.smoothPitch = THREE.MathUtils.damp(this.smoothPitch, target.pitchAngle, 12.0, clampedDt);
        this.smoothBoost = THREE.MathUtils.damp(this.smoothBoost, target.boostPower, 8.0, clampedDt);
        this.smoothSpeed = THREE.MathUtils.damp(this.smoothSpeed, target.speedMps, 8.0, clampedDt);
        this.smoothLapT = target.lapT;
      }
    }

    const fx = this.smoothPos.x;
    const fy = this.smoothPos.y;
    const fz = this.smoothPos.z;
    const fwdX = this.smoothFwd.x;
    const fwdZ = this.smoothFwd.z;
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const speedNorm = Math.min(1, this.smoothSpeed / 82);

    let desiredFov = 48;
    let baseSmoothTime = 0.12;
    let useRelativeRig = true;
    let minGroundOffset = 0.55;

    if (isWaitingGrid) {
      // Pre-race grid mode still actively tracks the lead grid bike / start grid Object3D
      useRelativeRig = false;
      const orbit = Math.sin(timeSec * 0.28) * 3.4;
      const camSide = stationHint.defaultSide;
      this.desiredCamPos.set(
        fx - fwdX * 18 + rightX * camSide * (14.5 + orbit),
        fy + 8.8 + Math.cos(timeSec * 0.22) * 0.9,
        fz - fwdZ * 18 + rightZ * camSide * (14.5 + orbit)
      );
      this.desiredLookAt.set(fx + fwdX * 6.5, fy + 1.15, fz + fwdZ * 6.5);
      this.tmpFwd.subVectors(this.desiredLookAt, this.desiredCamPos).normalize();
      this.tmpRight.crossVectors(this.tmpFwd, this.worldUp).normalize();
      this.desiredLookAt.addScaledVector(this.tmpRight, -1.6 * camSide);
      this.desiredUp.set(0, 1, 0);
      desiredFov = 45;
      baseSmoothTime = 0.22;
    } else {
      switch (mode) {
        case 1: {
          // Cam 1: Trackside Broadcast Pan/Crane locking onto tracked rider Object3D
          const curvWeight = Math.max(-1, Math.min(1, stationHint.curvature * 95));
          const targetSide =
            Math.abs(stationHint.curvature) > 0.0025
              ? (stationHint.curvature > 0 ? -1 : 1) * Math.min(1, Math.abs(curvWeight)) +
                stationHint.defaultSide * (1 - Math.min(1, Math.abs(curvWeight)))
              : stationHint.defaultSide;
          this.smoothTrackSide = THREE.MathUtils.damp(this.smoothTrackSide, targetSide, 1.4, clampedDt);

          const lateralOffset = 15.2 * this.smoothTrackSide;
          this.desiredCamPos.set(
            stationHint.x + stationHint.nx * lateralOffset,
            stationHint.y + 10.2,
            stationHint.z + stationHint.nz * lateralOffset
          );
          this.desiredLookAt.set(fx + fwdX * 3.8, fy + 0.85, fz + fwdZ * 3.8);
          this.tmpFwd.subVectors(this.desiredLookAt, this.desiredCamPos).normalize();
          this.tmpRight.crossVectors(this.tmpFwd, this.worldUp).normalize();
          this.desiredLookAt.addScaledVector(
            this.tmpRight,
            -1.2 * Math.sign(this.smoothTrackSide || -1)
          );
          this.desiredUp.set(0, 1, 0);
          desiredFov = 40;
          baseSmoothTime = 0.2;
          useRelativeRig = true;
          break;
        }
        case 2: {
          // Cam 2: Pro MotoGP Rear Chase Camera tracking the bike Object3D
          this.desiredCamPos.set(
            fx - fwdX * 4.05 + rightX * (this.smoothLean * 0.72),
            fy + 1.62,
            fz - fwdZ * 4.05 + rightZ * (this.smoothLean * 0.72)
          );
          this.desiredLookAt.set(
            fx + fwdX * 15.5 - rightX * (this.smoothLean * 0.42),
            fy + 0.98,
            fz + fwdZ * 15.5 - rightZ * (this.smoothLean * 0.42)
          );
          const camRoll = this.smoothLean * 0.13;
          this.desiredUp
            .set(Math.sin(camRoll) * rightX, Math.cos(camRoll), Math.sin(camRoll) * rightZ)
            .normalize();
          desiredFov = 50 + this.smoothBoost * 8.0 + speedNorm * 2.5;
          baseSmoothTime = 0.085;
          useRelativeRig = true;
          break;
        }
        case 3: {
          // Cam 3: Helikopter Broadcast Aerial Tracking Cam (high hovering sweep locked onto rider Object3D)
          const heliOrbit = Math.sin(timeSec * 0.22) * 0.65;
          const heliDist = 18.5 + Math.cos(timeSec * 0.18) * 2.2;
          const heliAlt = 22.0 + Math.sin(timeSec * 0.16) * 1.5;
          const headingYaw = Math.atan2(fwdX, fwdZ);
          const azim = headingYaw + Math.PI * 0.72 + heliOrbit;
          this.desiredCamPos.set(
            fx + Math.sin(azim) * heliDist,
            fy + heliAlt,
            fz + Math.cos(azim) * heliDist
          );
          this.desiredLookAt.set(fx + fwdX * 3.2, fy + 0.75, fz + fwdZ * 3.2);
          this.desiredUp.set(0, 1, 0);
          desiredFov = 43;
          baseSmoothTime = 0.18;
          useRelativeRig = true;
          minGroundOffset = 15.0;
          break;
        }
        case 4: {
          // Cam 4: Cinematic Swooping Orbital Broadcast Camera
          const orbitAngle = Math.sin(timeSec * 0.36) * 1.48;
          const dist = 5.9 + Math.cos(timeSec * 0.26) * 1.25;
          const smoothYaw = Math.atan2(fwdX, fwdZ);
          const relX = Math.sin(smoothYaw + Math.PI + orbitAngle) * dist;
          const relZ = Math.cos(smoothYaw + Math.PI + orbitAngle) * dist;
          const camElev = 1.76 + Math.abs(Math.sin(timeSec * 0.22)) * 2.05;
          this.desiredCamPos.set(fx + relX, fy + camElev, fz + relZ);
          this.desiredLookAt.set(fx + fwdX * 2.2, fy + 0.88, fz + fwdZ * 2.2);
          this.desiredUp.set(0, 1, 0);
          desiredFov = 44;
          baseSmoothTime = 0.14;
          useRelativeRig = true;
          break;
        }
        case 5: {
          // Cam 5: Rider Onboard Cockpit/Shoulder Tracking Cam
          const tuckDrop = (1 - Math.min(1, Math.abs(this.smoothLean) * 2.2)) * speedNorm * 0.08;
          this.desiredCamPos.set(
            fx - fwdX * 1.85 + rightX * (this.smoothLean * 0.38),
            fy + 1.34 - tuckDrop,
            fz - fwdZ * 1.85 + rightZ * (this.smoothLean * 0.38)
          );
          this.desiredLookAt.set(
            fx + fwdX * 15.5 - rightX * (this.smoothLean * 0.32),
            fy + 0.94,
            fz + fwdZ * 15.5 - rightZ * (this.smoothLean * 0.32)
          );
          const camRoll = this.smoothLean * 0.22;
          this.desiredUp
            .set(Math.sin(camRoll) * rightX, Math.cos(camRoll), Math.sin(camRoll) * rightZ)
            .normalize();
          desiredFov = 57 + this.smoothBoost * 8.0 + speedNorm * 3.0;
          baseSmoothTime = 0.05;
          useRelativeRig = true;
          break;
        }
        case 6: {
          // Cam 6: Gyro Tail Cam — Mounted tightly behind tail cowl with locked level horizon so the bike leans dramatically
          this.desiredCamPos.set(
            fx - fwdX * 1.92 + rightX * (0.18 - this.smoothLean * 0.14),
            fy + 0.92,
            fz - fwdZ * 1.92 + rightZ * (0.18 - this.smoothLean * 0.14)
          );
          this.desiredLookAt.set(
            fx + fwdX * 7.5 + rightX * (this.smoothLean * 0.20),
            fy + 0.84,
            fz + fwdZ * 7.5 + rightZ * (this.smoothLean * 0.20)
          );
          this.desiredUp.set(0, 1, 0);
          desiredFov = 54 + this.smoothBoost * 6.0;
          baseSmoothTime = 0.045;
          useRelativeRig = true;
          minGroundOffset = 0.68;
          break;
        }
        case 7: {
          // Cam 7: Low Apex Curb Cam — Ground-hugging kerbside tracking shot ahead & beside the leaning bike
          const apexSide =
            Math.abs(stationHint.curvature) > 0.0018
              ? stationHint.curvature > 0
                ? 1
                : -1
              : -stationHint.defaultSide;
          this.smoothTrackSide = THREE.MathUtils.damp(this.smoothTrackSide, apexSide, 2.4, clampedDt);
          const kerbSide = Math.sign(this.smoothTrackSide || 1);
          this.desiredCamPos.set(
            fx + fwdX * 4.85 + rightX * (3.25 * kerbSide),
            fy + 0.56,
            fz + fwdZ * 4.85 + rightZ * (3.25 * kerbSide)
          );
          this.desiredLookAt.set(fx + fwdX * 0.22, fy + 0.68, fz + fwdZ * 0.22);
          this.desiredUp.set(0, 1, 0);
          desiredFov = 43;
          baseSmoothTime = 0.10;
          useRelativeRig = true;
          minGroundOffset = 0.45;
          break;
        }
        case 8: {
          // Cam 8: Hero Front-3/4 Tracking Cam — Looks back across front aero nose, winglets & cornering rider
          const diagSide = Math.abs(this.smoothLean) > 0.12 ? -Math.sign(this.smoothLean) : 1;
          const sway = Math.sin(timeSec * 0.35) * 0.45;
          this.desiredCamPos.set(
            fx + fwdX * 4.55 + rightX * (2.65 * diagSide + sway),
            fy + 1.24,
            fz + fwdZ * 4.55 + rightZ * (2.65 * diagSide + sway)
          );
          this.desiredLookAt.set(fx - fwdX * 0.35, fy + 0.82, fz - fwdZ * 0.35);
          this.desiredUp.set(0, 1, 0);
          desiredFov = 42;
          baseSmoothTime = 0.10;
          useRelativeRig = true;
          minGroundOffset = 0.85;
          break;
        }
      }
    }

    if (this.desiredCamPos.y < fy + minGroundOffset) {
      this.desiredCamPos.y = fy + minGroundOffset;
    }

    // 2. Smooth mode-transition blend (C1 continuous across all 8 camera switches)
    const camJustChanged = this.previousMode !== null && mode !== this.previousMode;
    if (camJustChanged || (useRelativeRig && !this.wasRelativeRig)) {
      this.modeTransitionTimer = 0.32;
      if (useRelativeRig && this.smoothCamInitialized) {
        this.camRelPos.subVectors(this.currentCamPos, this.smoothPos);
        this.lookRelPos.subVectors(this.currentLookAt, this.smoothPos);
        this.camRelVel.set(0, 0, 0);
        this.lookRelVel.set(0, 0, 0);
      }
    }
    if (this.modeTransitionTimer > 0) {
      this.modeTransitionTimer = Math.max(0, this.modeTransitionTimer - clampedDt);
    }
    this.previousMode = mode;
    this.wasRelativeRig = useRelativeRig;

    this.currentFov = THREE.MathUtils.damp(this.currentFov, desiredFov, 7.5, clampedDt);

    if (!this.smoothCamInitialized) {
      this.currentCamPos.copy(this.desiredCamPos);
      this.currentLookAt.copy(this.desiredLookAt);
      this.currentUp.copy(this.desiredUp).normalize();
      this.currentFov = desiredFov;
      this.camWorldVel.set(0, 0, 0);
      this.lookWorldVel.set(0, 0, 0);
      if (useRelativeRig) {
        this.camRelPos.subVectors(this.desiredCamPos, this.smoothPos);
        this.lookRelPos.subVectors(this.desiredLookAt, this.smoothPos);
        this.camRelVel.set(0, 0, 0);
        this.lookRelVel.set(0, 0, 0);
      }
      this.smoothCamInitialized = true;
    } else if (useRelativeRig) {
      this.desiredRelCam.subVectors(this.desiredCamPos, this.smoothPos);
      this.desiredRelLook.subVectors(this.desiredLookAt, this.smoothPos);
      const transitionCap = mode === 5 || mode === 6 ? 0.105 : 0.135;
      const posSmoothTime =
        this.modeTransitionTimer > 0 ? Math.max(baseSmoothTime, transitionCap) : baseSmoothTime;
      const lookSmoothTime =
        this.modeTransitionTimer > 0 ? 0.065 : Math.min(0.08, baseSmoothTime * 0.55);
      smoothDampVec3(this.camRelPos, this.desiredRelCam, this.camRelVel, posSmoothTime, clampedDt);
      smoothDampVec3(
        this.lookRelPos,
        this.desiredRelLook,
        this.lookRelVel,
        lookSmoothTime,
        clampedDt
      );
      this.currentCamPos.copy(this.smoothPos).add(this.camRelPos);
      this.currentLookAt.copy(this.smoothPos).add(this.lookRelPos);
      this.currentUp.lerp(this.desiredUp, 1 - Math.exp(-9.5 * clampedDt)).normalize();
    } else {
      smoothDampVec3(
        this.currentCamPos,
        this.desiredCamPos,
        this.camWorldVel,
        baseSmoothTime,
        clampedDt
      );
      smoothDampVec3(
        this.currentLookAt,
        this.desiredLookAt,
        this.lookWorldVel,
        baseSmoothTime * 0.78,
        clampedDt
      );
      this.currentUp.lerp(this.desiredUp, 1 - Math.exp(-8.5 * clampedDt)).normalize();
    }

    if (out) {
      out.position.copy(this.currentCamPos);
      out.lookAt.copy(this.currentLookAt);
      out.up.copy(this.currentUp);
      out.fov = this.currentFov;
      out.trackedPos.copy(this.smoothPos);
      out.trackedForward.copy(this.smoothFwd);
      return out;
    }

    return {
      position: this.currentCamPos.clone(),
      lookAt: this.currentLookAt.clone(),
      up: this.currentUp.clone(),
      fov: this.currentFov,
      trackedPos: this.smoothPos.clone(),
      trackedForward: this.smoothFwd.clone(),
    };
  }
}
