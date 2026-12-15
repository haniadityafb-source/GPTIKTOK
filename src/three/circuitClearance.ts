import { PreparedCircuit, sampleTrackAt } from '../game/circuits';

export interface PlacedStandSpec {
  t: number;
  side: 1 | -1;
  dist: number;
  isMain: boolean;
  wx: number;
  wy: number;
  wz: number;
  yaw: number;
}

export interface PlacedSectorBridge {
  t: number;
  sponsorIdx: number;
  wx: number;
  wy: number;
  wz: number;
  yaw: number;
}

export interface PlacedTowerSpec {
  sideOffset: number;
  localZ: number;
  pylonLocalX: number;
  pylonLocalZ: number;
}

export interface SafeBarrierSegment {
  tStart: number;
  tEnd: number;
  side: 1 | -1;
  wallDist: number;
}

export interface PlacedFloodlight {
  t: number;
  side: 1 | -1;
  wx: number;
  wy: number;
  wz: number;
  yaw: number;
}

export interface PlacedPaddockPlan {
  clear: boolean;
  padX: number;
  padY: number;
  padZ: number;
  yaw: number;
  apronClear: boolean;
  trucksClear: boolean;
  landmarkClear: boolean;
  motegiOvalClear: boolean;
}

export function safeLateralOffset(offset: number, curvature: number): number {
  const prod = offset * curvature;
  if (prod > 0.72 && Math.abs(curvature) > 1e-4) {
    return 0.72 / curvature;
  }
  return offset;
}

/**
 * Computes minimum horizontal distance from (wx, wz) to EVERY sample along the entire track centerline.
 * Never skips a local curve window so adjacent bends/hairpins are always respected.
 */
export function minDistToFullTrack(
  circuit: PreparedCircuit,
  wx: number,
  wz: number,
  step = 1
): number {
  let minD = Infinity;
  const n = circuit.lutCount;
  for (let i = 0; i < n; i += step) {
    const s = circuit.samples[i];
    const d = Math.hypot(wx - s.x, wz - s.z);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Same full-track check, excluding only a tiny bridge-crossing band (halfWindow <= 0.02)
 * when evaluating pillars of a structure that intentionally straddles the track at centerT.
 */
export function minDistToFullTrackExcludingLocal(
  circuit: PreparedCircuit,
  wx: number,
  wz: number,
  centerT: number,
  localHalfWindow: number
): number {
  let minD = Infinity;
  const n = circuit.lutCount;
  for (let i = 0; i < n; i++) {
    let dt = Math.abs(i / n - centerT);
    if (dt > 0.5) dt = 1 - dt;
    if (dt < localHalfWindow) continue;
    const s = circuit.samples[i];
    const d = Math.hypot(wx - s.x, wz - s.z);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Minimum distance from (wx, wz) to the active pit lane corridor (entry taper -> fast lane -> exit taper).
 */
export function minDistToPitCorridor(circuit: PreparedCircuit, wx: number, wz: number): number {
  const halfW = circuit.def.trackWidth * 0.5;
  const padSide = circuit.paddockSide;
  const tStart = 0.902;
  const tEnd = 1.072;
  const steps = 44;
  let minD = Infinity;
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const t = ((tStart + (tEnd - tStart) * frac) % 1 + 1) % 1;
    const s = sampleTrackAt(circuit, t);
    // Pit lane extends laterally from halfW+4.1 to halfW+14.8 (midline ~halfW+9.5)
    const taper =
      t < 0.935 && t > 0.85
        ? Math.max(0.15, (t - tStart) / (0.935 - tStart))
        : t > 0.038 && t < 0.1
          ? Math.max(0.15, (tEnd - (1 + t)) / (tEnd - 1.038))
          : 1;
    const pitMidOff = padSide * (halfW + 9.5 * taper);
    const px = s.x + s.nx * pitMidOff;
    const pz = s.z + s.nz * pitMidOff;
    const d = Math.hypot(wx - px, wz - pz);
    if (d < minD) minD = d;
  }
  return minD;
}

export function isBoxFootprintClear(
  circuit: PreparedCircuit,
  ox: number,
  oz: number,
  yaw: number,
  cx: number,
  cz: number,
  halfWBox: number,
  halfDBox: number,
  minTrackDist: number,
  minPitDist = 0,
  samplesX = 5,
  samplesZ = 3
): boolean {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  for (let ix = 0; ix < samplesX; ix++) {
    const fx = samplesX === 1 ? 0 : (ix / (samplesX - 1)) * 2 - 1;
    for (let iz = 0; iz < samplesZ; iz++) {
      const fz = samplesZ === 1 ? 0 : (iz / (samplesZ - 1)) * 2 - 1;
      const lx = cx + fx * halfWBox;
      const lz = cz + fz * halfDBox;
      const wx = ox + lx * cos + lz * sin;
      const wz = oz - lx * sin + lz * cos;
      if (minDistToFullTrack(circuit, wx, wz) < minTrackDist) {
        return false;
      }
      if (minPitDist > 0 && minDistToPitCorridor(circuit, wx, wz) < minPitDist) {
        return false;
      }
    }
  }
  return true;
}

export function planPaddockPlacement(circuit: PreparedCircuit): PlacedPaddockPlan {
  const halfW = circuit.def.trackWidth * 0.5;
  const paddockSide = circuit.paddockSide;
  const paddockT = 0.996;
  const ps = sampleTrackAt(circuit, paddockT);
  const paddockDist = halfW + 21.8;
  const padX = ps.x + ps.nx * paddockSide * paddockDist;
  const padZ = ps.z + ps.nz * paddockSide * paddockDist;
  const yaw = Math.atan2(ps.tx, ps.tz) + (paddockSide > 0 ? -Math.PI / 2 : Math.PI / 2);

  // Solid garage building (74m x 11m at z=0) stays strictly clear of road and pit fast lane;
  // cantilevered canopy/roof trim (76m x 14.5m at z=-1) stays >= halfW+12.2m outside track & kerbs
  const garageBodyClear = isBoxFootprintClear(circuit, padX, padZ, yaw, 0, 0, 37.0, 5.5, halfW + 14.5, 5.0, 7, 3);
  const canopyRoofClear = isBoxFootprintClear(circuit, padX, padZ, yaw, 0, -1.0, 38.0, 7.6, halfW + 12.2, 0, 7, 3);
  const garageClear = garageBodyClear && canopyRoofClear;
  if (!garageClear) {
    return {
      clear: false,
      padX,
      padY: ps.y,
      padZ,
      yaw,
      apronClear: false,
      trucksClear: false,
      landmarkClear: false,
      motegiOvalClear: false,
    };
  }

  const apronClear = isBoxFootprintClear(circuit, padX, padZ, yaw, 0, 18.5, 42.0, 14.0, halfW + 10.5, 0, 7, 3);
  const trucksClear = isBoxFootprintClear(circuit, padX, padZ, yaw, 0, 14.5, 28.0, 2.2, halfW + 12.0, 0, 5, 3);

  const cid = circuit.def.id;
  let landmarkClear = true;
  if (cid === 'mugello') {
    landmarkClear = isBoxFootprintClear(circuit, padX, padZ, yaw, -26, 20, 6.2, 6.2, halfW + 11.0, 0, 3, 3);
  } else if (cid === 'motegi') {
    landmarkClear = isBoxFootprintClear(circuit, padX, padZ, yaw, 8, 25, 22.0, 7.2, halfW + 11.0, 0, 5, 3);
  } else if (cid === 'red_bull_ring') {
    landmarkClear = isBoxFootprintClear(circuit, padX, padZ, yaw, 0, 26, 48.0, 8.0, halfW + 11.0, 0, 7, 3);
  } else if (cid === 'lusail') {
    landmarkClear = isBoxFootprintClear(circuit, padX, padZ, yaw, 0, 22, 13.0, 13.0, halfW + 11.0, 0, 3, 3);
  } else if (cid === 'misano') {
    landmarkClear = isBoxFootprintClear(circuit, padX, padZ, yaw, -24, 20, 8.2, 1.5, halfW + 11.0, 0, 3, 3);
  } else if (cid === 'goiania') {
    landmarkClear = isBoxFootprintClear(circuit, padX, padZ, yaw, 22, 19, 6.0, 6.0, halfW + 11.0, 0, 3, 3);
  } else if (cid === 'balaton_park') {
    landmarkClear = isBoxFootprintClear(circuit, padX, padZ, yaw, 0, 22, 24.0, 6.5, halfW + 11.0, 0, 5, 3);
  }

  let motegiOvalClear = false;
  if (cid === 'motegi') {
    motegiOvalClear = isBoxFootprintClear(circuit, padX, padZ, yaw, 0, 92, 108.0, 50.0, halfW + 14.0, 0, 9, 5);
  }

  return {
    clear: true,
    padX,
    padY: ps.y,
    padZ,
    yaw,
    apronClear,
    trucksClear,
    landmarkClear,
    motegiOvalClear,
  };
}

export function findGrandstandPlacements(
  circuit: PreparedCircuit,
  paddockPlan: PlacedPaddockPlan
): PlacedStandSpec[] {
  const halfW = circuit.def.trackWidth * 0.5;
  const paddockSide = circuit.paddockSide;
  const spectatorSide: 1 | -1 = paddockSide === 1 ? -1 : 1;
  const cid = circuit.def.id;
  const placed: PlacedStandSpec[] = [];

  const tryPlace = (tRaw: number, side: 1 | -1, dist: number, isMain: boolean): boolean => {
    const t = ((tRaw % 1) + 1) % 1;
    const s = sampleTrackAt(circuit, t);
    const sx = s.x + s.nx * side * dist;
    const sz = s.z + s.nz * side * dist;
    const yaw = Math.atan2(s.tx, s.tz) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);

    const halfWidthBox = cid === 'sepang' && isMain ? 23.2 : 20.4;
    const halfDepthBox = 7.4;

    // Require every corner & roof overhang to stay >= halfW + 15.0 from ANY track centerline & >= 8.5m from pit lane
    if (!isBoxFootprintClear(circuit, sx, sz, yaw, 0, 0, halfWidthBox, halfDepthBox, halfW + 15.0, 8.8, 7, 3)) {
      return false;
    }

    // Avoid overlapping already placed grandstands
    for (const prev of placed) {
      if (Math.hypot(sx - prev.wx, sz - prev.wz) < 42.0) {
        return false;
      }
    }

    // Avoid overlapping paddock garage/apron complex
    if (paddockPlan.clear && Math.hypot(sx - paddockPlan.padX, sz - paddockPlan.padZ) < 52.0) {
      return false;
    }

    placed.push({ t, side, dist, isMain, wx: sx, wy: s.y, wz: sz, yaw });
    return true;
  };

  // 1. Main Start/Finish Grandstand on spectatorSide
  for (const tTry of [0.018, 0.0, 0.982, 0.036, 0.964]) {
    if (
      tryPlace(tTry, spectatorSide, halfW + 24.5, true) ||
      tryPlace(tTry, spectatorSide, halfW + 27.5, true)
    ) {
      break;
    }
  }

  // 2. Trackside grandstands around the circuit (always preferring outside of turn / clear side)
  const anchors = [0.16, 0.28, 0.44, 0.58, 0.72, 0.84];
  const deltas = [0, 0.025, -0.025, 0.05, -0.05, 0.075, -0.075];

  for (let idx = 0; idx < anchors.length; idx++) {
    const baseT = anchors[idx];
    let done = false;
    for (const dt of deltas) {
      const t = ((baseT + dt) % 1 + 1) % 1;
      const sc = sampleTrackAt(circuit, t);
      const preferredOutside: 1 | -1 =
        Math.abs(sc.curvature) > 0.004
          ? sc.curvature > 0
            ? -1
            : 1
          : idx % 2 === 0
            ? spectatorSide
            : paddockSide;
      const altSide: 1 | -1 = preferredOutside === 1 ? -1 : 1;

      if (
        tryPlace(t, preferredOutside, halfW + 24.0, false) ||
        tryPlace(t, preferredOutside, halfW + 27.5, false) ||
        tryPlace(t, altSide, halfW + 24.0, false) ||
        tryPlace(t, altSide, halfW + 27.5, false)
      ) {
        done = true;
        break;
      }
    }
    if (done && placed.length >= 6) break;
  }

  return placed;
}

export function findRaceControlTowerPlacement(circuit: PreparedCircuit): PlacedTowerSpec | null {
  const halfW = circuit.def.trackWidth * 0.5;
  const paddockSide = circuit.paddockSide;
  const s0 = sampleTrackAt(circuit, 0);
  const startAngle = Math.atan2(s0.tx, s0.tz);

  // In gantryGroup (rotation.y = startAngle), local +X points in world (-nx, -nz),
  // so placing on world +paddockSide * n uses local X = -paddockSide * dist.
  for (const sideExtra of [23.0, 26.0, 20.5]) {
    const sideOffset = -paddockSide * (halfW + sideExtra);
    for (const zOff of [46, -44, 38, -36, 26]) {
      const pylonZ = zOff > 0 ? zOff - 12 : zOff + 12;
      const pylonX = sideOffset + paddockSide * 5.2;
      const towerClear = isBoxFootprintClear(
        circuit,
        s0.x,
        s0.z,
        startAngle,
        sideOffset,
        zOff,
        7.2,
        7.2,
        halfW + 13.0,
        7.5,
        3,
        3
      );
      const pylonClear = isBoxFootprintClear(
        circuit,
        s0.x,
        s0.z,
        startAngle,
        pylonX,
        pylonZ,
        1.2,
        1.2,
        halfW + 12.0,
        5.5,
        3,
        3
      );
      if (towerClear && pylonClear) {
        return { sideOffset, localZ: zOff, pylonLocalX: pylonX, pylonLocalZ: pylonZ };
      }
    }
  }
  return null;
}

export function findSectorBridgePlacements(
  circuit: PreparedCircuit,
  sponsorCount: number
): PlacedSectorBridge[] {
  const halfW = circuit.def.trackWidth * 0.5;
  const anchors = [
    { t: 0.36, sponsorIdx: 1 % Math.max(1, sponsorCount) },
    { t: 0.68, sponsorIdx: 2 % Math.max(1, sponsorCount) },
  ];
  const deltas = [0, 0.02, -0.02, 0.04, -0.04, 0.06, -0.06];
  const result: PlacedSectorBridge[] = [];

  for (const anc of anchors) {
    for (const dt of deltas) {
      const t = ((anc.t + dt) % 1 + 1) % 1;
      const ss = sampleTrackAt(circuit, t);
      if (Math.abs(ss.curvature) > 0.012) continue;

      const lx = ss.x - ss.nx * (halfW + 5.0);
      const lz = ss.z - ss.nz * (halfW + 5.0);
      const rx = ss.x + ss.nx * (halfW + 5.0);
      const rz = ss.z + ss.nz * (halfW + 5.0);

      // Pillars must stay clear of current road edge AND any adjacent track loop AND pit lane
      const lFull = minDistToFullTrack(circuit, lx, lz);
      const rFull = minDistToFullTrack(circuit, rx, rz);
      const lOther = minDistToFullTrackExcludingLocal(circuit, lx, lz, t, 0.015);
      const rOther = minDistToFullTrackExcludingLocal(circuit, rx, rz, t, 0.015);
      const lPit = minDistToPitCorridor(circuit, lx, lz);
      const rPit = minDistToPitCorridor(circuit, rx, rz);

      if (
        lFull >= halfW + 4.0 &&
        rFull >= halfW + 4.0 &&
        lOther >= halfW + 6.5 &&
        rOther >= halfW + 6.5 &&
        lPit >= 6.0 &&
        rPit >= 6.0
      ) {
        result.push({
          t,
          sponsorIdx: anc.sponsorIdx,
          wx: ss.x,
          wy: ss.y,
          wz: ss.z,
          yaw: Math.atan2(ss.tx, ss.tz),
        });
        break;
      }
    }
  }
  return result;
}

export function computeSafeBarrierSegments(circuit: PreparedCircuit): SafeBarrierSegment[] {
  const halfW = circuit.def.trackWidth * 0.5;
  const spectatorSide: 1 | -1 = circuit.paddockSide === 1 ? -1 : 1;
  const steps = 88;
  const wallDist = halfW + 11.2;
  const segments: SafeBarrierSegment[] = [];

  for (let c = 0; c < steps; c++) {
    const tStart = c / steps;
    const tEnd = (c + 1) / steps;
    const tMid = (tStart + tEnd) * 0.5;
    const sc = sampleTrackAt(circuit, tMid);

    const isStraightZone = tMid < 0.055 || tMid > 0.925;
    const hasCornerWall = Math.abs(sc.curvature) > 0.0085;
    if (!hasCornerWall && !isStraightZone) continue;

    let maxAbsCurv = 0;
    let hasCurvFlip = false;
    const expectedSign = Math.sign(sc.curvature);
    for (let k = 0; k <= 4; k++) {
      const tk = ((tStart + (tEnd - tStart) * (k / 4)) % 1 + 1) % 1;
      const sk = sampleTrackAt(circuit, tk);
      if (Math.abs(sk.curvature) > maxAbsCurv) maxAbsCurv = Math.abs(sk.curvature);
      if (!isStraightZone && expectedSign !== 0 && Math.sign(sk.curvature) !== 0 && Math.sign(sk.curvature) !== expectedSign) {
        hasCurvFlip = true;
      }
    }

    if (isStraightZone && maxAbsCurv > 0.011) continue;
    if (!isStraightZone && hasCurvFlip) continue;

    const outsideSide: 1 | -1 = isStraightZone ? spectatorSide : sc.curvature > 0 ? -1 : 1;

    // Verify every sample point along the barrier & catch-fence strip stays strictly off road & pit lane
    let segSafe = true;
    const checkSamples = 12;
    let prevX = 0;
    let prevZ = 0;
    for (let st = 0; st <= checkSamples; st++) {
      const t = ((tStart + (tEnd - tStart) * (st / checkSamples)) % 1 + 1) % 1;
      const sp = sampleTrackAt(circuit, t);
      const effWall = safeLateralOffset(outsideSide * wallDist, sp.curvature);
      const effFence = safeLateralOffset(outsideSide * (wallDist + 0.35), sp.curvature);
      const bx = sp.x + sp.nx * effWall;
      const bz = sp.z + sp.nz * effWall;
      const fx = sp.x + sp.nx * effFence;
      const fz = sp.z + sp.nz * effFence;

      if (
        minDistToFullTrack(circuit, bx, bz) < halfW + 8.8 ||
        minDistToFullTrack(circuit, fx, fz) < halfW + 8.8 ||
        minDistToPitCorridor(circuit, bx, bz) < 6.0
      ) {
        segSafe = false;
        break;
      }
      if (st > 0) {
        const midX = (prevX + bx) * 0.5;
        const midZ = (prevZ + bz) * 0.5;
        if (minDistToFullTrack(circuit, midX, midZ) < halfW + 8.5) {
          segSafe = false;
          break;
        }
      }
      prevX = bx;
      prevZ = bz;
    }

    if (segSafe) {
      segments.push({ tStart, tEnd, side: outsideSide, wallDist });
    }
  }

  return segments;
}

export function findFloodlightPlacements(
  circuit: PreparedCircuit,
  isLusailTowers: boolean,
  placedStands: PlacedStandSpec[],
  paddockPlan: PlacedPaddockPlan
): PlacedFloodlight[] {
  const halfW = circuit.def.trackWidth * 0.5;
  const spectatorSide: 1 | -1 = circuit.paddockSide === 1 ? -1 : 1;
  const paddockSide = circuit.paddockSide;
  const mastLocations = isLusailTowers
    ? Array.from({ length: 20 }, (_, i) => i / 20)
    : [0.09, 0.24, 0.41, 0.57, 0.74, 0.87];
  const dist = halfW + (isLusailTowers ? 27 : 26);
  const placed: PlacedFloodlight[] = [];

  for (const mt of mastLocations) {
    let chosen: PlacedFloodlight | null = null;
    for (const dt of [0, 0.022, -0.022]) {
      const t = ((mt + dt) % 1 + 1) % 1;
      const ms = sampleTrackAt(circuit, t);
      for (const mSide of [spectatorSide, paddockSide] as const) {
        const mx = ms.x + ms.nx * mSide * dist;
        const mz = ms.z + ms.nz * mSide * dist;
        if (minDistToFullTrack(circuit, mx, mz) < halfW + 17.5) continue;
        if (minDistToPitCorridor(circuit, mx, mz) < 10.5) continue;
        if (paddockPlan.clear && Math.hypot(mx - paddockPlan.padX, mz - paddockPlan.padZ) < 42) continue;

        let overlapsStandOrMast = false;
        for (const st of placedStands) {
          if (Math.hypot(mx - st.wx, mz - st.wz) < 22) {
            overlapsStandOrMast = true;
            break;
          }
        }
        for (const prev of placed) {
          if (Math.hypot(mx - prev.wx, mz - prev.wz) < 24) {
            overlapsStandOrMast = true;
            break;
          }
        }
        if (overlapsStandOrMast) continue;

        chosen = {
          t,
          side: mSide,
          wx: mx,
          wy: ms.y,
          wz: mz,
          yaw: Math.atan2(ms.tx, ms.tz) + (mSide > 0 ? -Math.PI / 2 : Math.PI / 2),
        };
        break;
      }
      if (chosen) break;
    }
    if (chosen) placed.push(chosen);
  }

  return placed;
}

export function isPointClearOfStructures(
  wx: number,
  wz: number,
  placedStands: PlacedStandSpec[],
  paddockPlan: PlacedPaddockPlan,
  standPad = 24.0,
  paddockPad = 48.0
): boolean {
  for (const st of placedStands) {
    if (Math.hypot(wx - st.wx, wz - st.wz) < standPad) return false;
  }
  if (paddockPlan.clear && Math.hypot(wx - paddockPlan.padX, wz - paddockPlan.padZ) < paddockPad) {
    return false;
  }
  return true;
}
