import {
  CIRCUIT_REFERENCE_DB,
  type CircuitCorner,
  type CircuitElevationNode,
  type CircuitId,
  type CircuitLandmarkId,
  type CircuitReferenceRecord,
  type TerrainStyleId,
} from '../data/circuitReferenceDb';

export interface TrackWaypoint {
  x: number;
  z: number;
}

export type {
  CircuitCorner,
  CircuitElevationNode,
  CircuitId,
  CircuitLandmarkId,
  TerrainStyleId,
};

export type CircuitDefinition = CircuitReferenceRecord;

export interface TrackSample {
  x: number;
  y: number;
  z: number;
  tx: number; // unit tangent x
  tz: number; // unit tangent z
  nx: number; // unit right normal x (positive = inside of right turn)
  nz: number; // unit right normal z
  curvature: number; // signed curvature (rad/m): > 0 right turn, < 0 left turn
  slope: number; // vertical slope dy/ds
}

export interface MinimapPoint {
  x: number;
  y: number;
}

export interface MinimapCornerLabel {
  number: number;
  name: string;
  x: number;
  y: number;
  direction: 'L' | 'R';
}

export interface PreparedCircuit {
  def: CircuitDefinition;
  totalLength: number;
  lutCount: number;
  paddockSide: 1 | -1;
  samples: TrackSample[];
  minimapPoints: MinimapPoint[];
  minimapSectors: [MinimapPoint[], MinimapPoint[], MinimapPoint[]];
  minimapPitPoints: MinimapPoint[];
  minimapCornerLabels: MinimapCornerLabel[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export const CIRCUITS: Record<CircuitId, CircuitDefinition> = CIRCUIT_REFERENCE_DB;

// Centripetal Catmull-Rom evaluation (alpha = 0.5) prevents cusps & overshoot on GPS corners
function evalCentripetalSegment(
  p0: TrackWaypoint,
  p1: TrackWaypoint,
  p2: TrackWaypoint,
  p3: TrackWaypoint,
  u: number
): TrackWaypoint {
  const dist01 = Math.max(1e-3, Math.pow(Math.hypot(p1.x - p0.x, p1.z - p0.z), 0.5));
  const dist12 = Math.max(1e-3, Math.pow(Math.hypot(p2.x - p1.x, p2.z - p1.z), 0.5));
  const dist23 = Math.max(1e-3, Math.pow(Math.hypot(p3.x - p2.x, p3.z - p2.z), 0.5));

  const t0 = 0;
  const t1 = t0 + dist01;
  const t2 = t1 + dist12;
  const t3 = t2 + dist23;
  const t = t1 + u * (t2 - t1);

  const lerp2 = (a: TrackWaypoint, b: TrackWaypoint, ta: number, tb: number): TrackWaypoint => {
    const f = (t - ta) / Math.max(1e-5, tb - ta);
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
  };

  const A1 = lerp2(p0, p1, t0, t1);
  const A2 = lerp2(p1, p2, t1, t2);
  const A3 = lerp2(p2, p3, t2, t3);

  const B1 = lerp2(A1, A2, t0, t2);
  const B2 = lerp2(A2, A3, t1, t3);

  return lerp2(B1, B2, t1, t2);
}

function evalRawSpline(waypoints: TrackWaypoint[], u: number): TrackWaypoint {
  const n = waypoints.length;
  const wrapped = ((u % 1) + 1) % 1;
  const scaled = wrapped * n;
  const idx = Math.floor(scaled);
  const localT = scaled - idx;

  const p0 = waypoints[(idx - 1 + n) % n];
  const p1 = waypoints[idx % n];
  const p2 = waypoints[(idx + 1) % n];
  const p3 = waypoints[(idx + 2) % n];

  return evalCentripetalSegment(p0, p1, p2, p3, localT);
}

// Smooth cosine interpolation over official elevation nodes, keeping start/finish grid level
function computeTrackElevation(def: CircuitDefinition, t: number): number {
  const nodes = def.elevationProfile;
  if (!nodes || nodes.length === 0) return 0;

  const wrapped = ((t % 1) + 1) % 1;
  let prev = nodes[0];
  let next = nodes[nodes.length - 1];

  for (let i = 0; i < nodes.length - 1; i++) {
    if (wrapped >= nodes[i].t && wrapped <= nodes[i + 1].t) {
      prev = nodes[i];
      next = nodes[i + 1];
      break;
    }
  }

  const span = Math.max(1e-5, next.t - prev.t);
  const frac = Math.min(1, Math.max(0, (wrapped - prev.t) / span));
  const smooth = 0.5 - 0.5 * Math.cos(frac * Math.PI);
  const rawElev = prev.elevM + (next.elevM - prev.elevM) * smooth;

  // Keep start/finish grid straight nearly level so 22 starting grid slots sit cleanly flat
  const gridFlat = 1 - Math.exp(-Math.pow(Math.sin(wrapped * Math.PI), 2) * 18);
  return Math.max(0, rawElev * gridFlat);
}

function interpolateSampleAt(
  samples: TrackSample[],
  lutCount: number,
  progressT: number
): TrackSample {
  const wrapped = ((progressT % 1) + 1) % 1;
  const exact = wrapped * lutCount;
  const i0 = Math.floor(exact) % lutCount;
  const i1 = (i0 + 1) % lutCount;
  const alpha = exact - Math.floor(exact);
  const a = samples[i0];
  const b = samples[i1];

  const tx = a.tx + (b.tx - a.tx) * alpha;
  const tz = a.tz + (b.tz - a.tz) * alpha;
  const tLen = Math.max(1e-6, Math.hypot(tx, tz));
  const utx = tx / tLen;
  const utz = tz / tLen;

  return {
    x: a.x + (b.x - a.x) * alpha,
    y: a.y + (b.y - a.y) * alpha,
    z: a.z + (b.z - a.z) * alpha,
    tx: utx,
    tz: utz,
    nx: -utz,
    nz: utx,
    curvature: a.curvature + (b.curvature - a.curvature) * alpha,
    slope: a.slope + (b.slope - a.slope) * alpha,
  };
}

function resolvePaddockSideFromSamples(
  def: CircuitDefinition,
  samples: TrackSample[],
  lutCount: number,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
): 1 | -1 {
  if (def.paddockSideHint) return def.paddockSideHint;
  const halfW = def.trackWidth * 0.5;
  const ps = interpolateSampleAt(samples, lutCount, 0.99);
  const probeDist = halfW + 32;

  const posX = ps.x + ps.nx * probeDist;
  const posZ = ps.z + ps.nz * probeDist;
  const negX = ps.x - ps.nx * probeDist;
  const negZ = ps.z - ps.nz * probeDist;

  const minClear = (wx: number, wz: number): number => {
    let minD = Infinity;
    for (let i = 0; i < lutCount; i += 2) {
      let dt = Math.abs(i / lutCount - 0.99);
      if (dt > 0.5) dt = 1 - dt;
      if (dt < 0.09) continue;
      const s = samples[i];
      const d = Math.hypot(wx - s.x, wz - s.z);
      if (d < minD) minD = d;
    }
    return minD;
  };

  const clearPos = minClear(posX, posZ);
  const clearNeg = minClear(negX, negZ);

  if (Math.abs(clearPos - clearNeg) > 14) {
    return clearPos > clearNeg ? 1 : -1;
  }

  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cz = (bounds.minZ + bounds.maxZ) * 0.5;
  const distCenterPos = Math.hypot(posX - cx, posZ - cz);
  const distCenterNeg = Math.hypot(negX - cx, negZ - cz);
  return distCenterPos >= distCenterNeg ? 1 : -1;
}

const preparedCache = new Map<string, PreparedCircuit>();

export function getPreparedCircuit(circuitId: CircuitId): PreparedCircuit {
  const cached = preparedCache.get(circuitId);
  if (cached) return cached;

  const def = CIRCUITS[circuitId];
  const rawSteps = 2400;
  const rawPoints: TrackWaypoint[] = [];
  const cumLengths = new Float64Array(rawSteps + 1);

  for (let i = 0; i <= rawSteps; i++) {
    const pt = evalRawSpline(def.waypoints, i / rawSteps);
    rawPoints.push(pt);
    if (i > 0) {
      const dx = pt.x - rawPoints[i - 1].x;
      const dz = pt.z - rawPoints[i - 1].z;
      cumLengths[i] = cumLengths[i - 1] + Math.hypot(dx, dz);
    }
  }

  const totalLength = cumLengths[rawSteps];
  const lutCount = 1024;
  const uniformPts: TrackWaypoint[] = [];
  let rawIdx = 0;

  for (let i = 0; i < lutCount; i++) {
    const targetDist = (i / lutCount) * totalLength;
    while (rawIdx < rawSteps - 1 && cumLengths[rawIdx + 1] < targetDist) {
      rawIdx++;
    }
    const segStart = cumLengths[rawIdx];
    const segLen = Math.max(1e-6, cumLengths[rawIdx + 1] - segStart);
    const alpha = (targetDist - segStart) / segLen;
    const a = rawPoints[rawIdx];
    const b = rawPoints[rawIdx + 1];
    uniformPts.push({
      x: a.x + (b.x - a.x) * alpha,
      z: a.z + (b.z - a.z) * alpha,
    });
  }

  const ds = totalLength / lutCount;
  const rawCurvature = new Float64Array(lutCount);
  const tangents: Array<{ tx: number; tz: number; nx: number; nz: number }> = [];
  const elevations = new Float64Array(lutCount);

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < lutCount; i++) {
    const prev = uniformPts[(i - 1 + lutCount) % lutCount];
    const curr = uniformPts[i];
    const next = uniformPts[(i + 1) % lutCount];

    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.max(1e-6, Math.hypot(dx, dz));
    const tx = dx / len;
    const tz = dz / len;
    // Right-hand normal on XZ plane (+nx/+nz points to inside of clockwise/right turn)
    const nx = -tz;
    const nz = tx;
    tangents.push({ tx, tz, nx, nz });

    const a1 = Math.atan2(curr.z - prev.z, curr.x - prev.x);
    const a2 = Math.atan2(next.z - curr.z, next.x - curr.x);
    let dAngle = a2 - a1;
    while (dAngle > Math.PI) dAngle -= Math.PI * 2;
    while (dAngle < -Math.PI) dAngle += Math.PI * 2;
    rawCurvature[i] = dAngle / ds;

    elevations[i] = computeTrackElevation(def, i / lutCount);

    if (curr.x < minX) minX = curr.x;
    if (curr.x > maxX) maxX = curr.x;
    if (curr.z < minZ) minZ = curr.z;
    if (curr.z > maxZ) maxZ = curr.z;
  }

  // Smooth curvature across +-7 samples (~16m window) for natural MotoGP lean anticipation & zero vertex jitter
  const samples: TrackSample[] = [];
  const win = 7;
  for (let i = 0; i < lutCount; i++) {
    let sumK = 0;
    let sumW = 0;
    for (let k = -win; k <= win; k++) {
      const w = win + 1 - Math.abs(k);
      sumK += rawCurvature[(i + k + lutCount) % lutCount] * w;
      sumW += w;
    }
    const yPrev = elevations[(i - 1 + lutCount) % lutCount];
    const yNext = elevations[(i + 1) % lutCount];
    const slope = (yNext - yPrev) / (2 * ds);
    const t = tangents[i];
    samples.push({
      x: uniformPts[i].x,
      y: elevations[i],
      z: uniformPts[i].z,
      tx: t.tx,
      tz: t.tz,
      nx: t.nx,
      nz: t.nz,
      curvature: sumK / sumW,
      slope,
    });
  }

  const bounds = { minX, maxX, minZ, maxZ };
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const maxSpan = Math.max(spanX, spanZ);
  const padX = (maxSpan - spanX) * 0.5;
  const padZ = (maxSpan - spanZ) * 0.5;
  const toNorm = (wx: number, wz: number): MinimapPoint => ({
    x: (wx - minX + padX) / maxSpan,
    y: (wz - minZ + padZ) / maxSpan,
  });

  const minimapPoints: MinimapPoint[] = [];
  for (let i = 0; i < 160; i++) {
    const s = samples[Math.floor((i / 160) * lutCount)];
    minimapPoints.push(toNorm(s.x, s.z));
  }

  const [s1End, s2End] = def.sectorSplits;
  const sampleSectorRange = (startT: number, endT: number, count: number): MinimapPoint[] => {
    const pts: MinimapPoint[] = [];
    for (let i = 0; i <= count; i++) {
      const t = startT + ((endT - startT) * i) / count;
      const s = interpolateSampleAt(samples, lutCount, t);
      pts.push(toNorm(s.x, s.z));
    }
    return pts;
  };
  const minimapSectors: [MinimapPoint[], MinimapPoint[], MinimapPoint[]] = [
    sampleSectorRange(0, s1End, 54),
    sampleSectorRange(s1End, s2End, 54),
    sampleSectorRange(s2End, 1.0, 54),
  ];

  const paddockSide = resolvePaddockSideFromSamples(def, samples, lutCount, bounds);
  const halfW = def.trackWidth * 0.5;
  const pitDist = halfW + 13.5;
  const pitSteps = 28;
  const minimapPitPoints: MinimapPoint[] = [];
  for (let i = 0; i <= pitSteps; i++) {
    const frac = i / pitSteps;
    const t = def.pitLane.entryT + (def.pitLane.exitT - def.pitLane.entryT) * frac;
    const s = interpolateSampleAt(samples, lutCount, t);
    // Taper pit lane smoothly from/to track edge at entry & exit
    const edgeFactor = Math.sin(Math.min(1, Math.max(0, frac)) * Math.PI);
    const offset = paddockSide * (halfW + (pitDist - halfW) * (0.25 + 0.75 * edgeFactor));
    minimapPitPoints.push(toNorm(s.x + s.nx * offset, s.z + s.nz * offset));
  }

  // Offset corner numbers slightly toward the outside of each bend so they don't cover the track trace
  const minimapCornerLabels: MinimapCornerLabel[] = def.corners.map((c) => {
    const s = interpolateSampleAt(samples, lutCount, c.t);
    const outDir = c.direction === 'R' ? -1 : 1;
    const labelDist = halfW + 24;
    const pt = toNorm(s.x + s.nx * outDir * labelDist, s.z + s.nz * outDir * labelDist);
    return {
      number: c.number,
      name: c.name,
      x: Math.min(0.95, Math.max(0.05, pt.x)),
      y: Math.min(0.95, Math.max(0.05, pt.y)),
      direction: c.direction,
    };
  });

  const prepared: PreparedCircuit = {
    def,
    totalLength,
    lutCount,
    paddockSide,
    samples,
    minimapPoints,
    minimapSectors,
    minimapPitPoints,
    minimapCornerLabels,
    bounds,
  };

  preparedCache.set(circuitId, prepared);
  return prepared;
}

export function sampleTrackAt(circuit: PreparedCircuit, progressT: number): TrackSample {
  return interpolateSampleAt(circuit.samples, circuit.lutCount, progressT);
}

export function projectToMinimap(
  circuit: PreparedCircuit,
  worldX: number,
  worldZ: number
): MinimapPoint {
  const { minX, maxX, minZ, maxZ } = circuit.bounds;
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const maxSpan = Math.max(spanX, spanZ);
  const padX = (maxSpan - spanX) * 0.5;
  const padZ = (maxSpan - spanZ) * 0.5;
  return {
    x: (worldX - minX + padX) / maxSpan,
    y: (worldZ - minZ + padZ) / maxSpan,
  };
}
