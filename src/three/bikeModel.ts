import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { TeamPalette } from '../game/raceEngine';
import { MANUFACTURER_SPECS, ManufacturerId } from '../data/motogpAssetsDb';
import { AtlasRect, LIVERY_ATLAS, ProceduralTextureBundle } from './textures';

const ATLAS_SIZE = LIVERY_ATLAS.size;

function mapRectUV(rect: AtlasRect, localU: number, localV: number): [number, number] {
  const cu = THREE.MathUtils.clamp(localU, 0.004, 0.996);
  const cv = THREE.MathUtils.clamp(localV, 0.004, 0.996);
  const u = (rect.x + cu * rect.w) / ATLAS_SIZE;
  const v = 1 - (rect.y + (1 - cv) * rect.h) / ATLAS_SIZE;
  return [u, v];
}

export interface ExhaustPlacement {
  pipePos: [number, number, number];
  canPos: [number, number, number];
  borePos: [number, number, number];
  lowerCanPos: [number, number, number];
  showLowerCan: boolean;
  canScale: [number, number, number];
  pipeRotX: number;
  canRotX: number;
}

export interface ManufacturerGeometrySet {
  fairingGeo: THREE.BufferGeometry;
  airIntakeGeo: THREE.BufferGeometry;
  wingletTopGeoL: THREE.BufferGeometry;
  wingletTopGeoR: THREE.BufferGeometry;
  wingletLowGeoL: THREE.BufferGeometry;
  wingletLowGeoR: THREE.BufferGeometry;
  wingletEndplateGeo: THREE.BufferGeometry;
  sidepodGeo: THREE.BufferGeometry;
  chassisFrameGeo: THREE.BufferGeometry;
  swingarmGeo: THREE.BufferGeometry;
  swingarmCoverGeo: THREE.BufferGeometry;
  tailGeo: THREE.BufferGeometry;
  tailFinGeo: THREE.BufferGeometry;
  windscreenGeo: THREE.BufferGeometry;
  exhaustPlacement: ExhaustPlacement;
  dispose: () => void;
}

export interface SharedBikeGeometries {
  byManufacturer: Record<ManufacturerId, ManufacturerGeometrySet>;
  frontTireGeo: THREE.BufferGeometry;
  rearTireGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  rimLipRingGeo: THREE.BufferGeometry;
  rimStripeGeo: THREE.TorusGeometry;
  ySpokeGeo: THREE.CylinderGeometry;
  hubGeo: THREE.CylinderGeometry;
  axleNutGeo: THREE.CylinderGeometry;
  brakeDiscGeo: THREE.CylinderGeometry;
  caliperGeo: THREE.ExtrudeGeometry;
  caliperBadgeGeo: THREE.BoxGeometry;
  brakeDuctGeo: THREE.ExtrudeGeometry;
  forkCoverGeo: THREE.ExtrudeGeometry;
  frontFenderGeo: THREE.BufferGeometry;
  forkOuterGeo: THREE.CylinderGeometry;
  forkInnerGeo: THREE.CylinderGeometry;
  forkCapGeo: THREE.CylinderGeometry;
  tripleClampGeo: THREE.ExtrudeGeometry;
  stemNutGeo: THREE.CylinderGeometry;
  dashGeo: THREE.PlaneGeometry;
  dashCowlGeo: THREE.BoxGeometry;
  handlebarGeo: THREE.CylinderGeometry;
  gripGeo: THREE.CylinderGeometry;
  switchPodGeo: THREE.BoxGeometry;
  switchBtnGeo: THREE.CylinderGeometry;
  reservoirGeo: THREE.CylinderGeometry;
  leverGeo: THREE.ExtrudeGeometry;
  leverGuardGeo: THREE.ExtrudeGeometry;
  swingarmSpoonGeo: THREE.ExtrudeGeometry;
  huggerGeo: THREE.CylinderGeometry;
  shockSpringGeo: THREE.CylinderGeometry;
  shockReservoirGeo: THREE.CylinderGeometry;
  sprocketGeo: THREE.CylinderGeometry;
  chainGeo: THREE.BufferGeometry;
  axleBlockGeo: THREE.BoxGeometry;
  spoolGeo: THREE.CylinderGeometry;
  engineBlockGeo: THREE.ExtrudeGeometry;
  clutchCoverGeo: THREE.CylinderGeometry;
  rearsetGeo: THREE.ExtrudeGeometry;
  footpegGeo: THREE.CylinderGeometry;
  radiatorGeo: THREE.ExtrudeGeometry;
  bellyPanGeo: THREE.BufferGeometry;
  subframeGeo: THREE.BufferGeometry;
  tankGeo: THREE.BufferGeometry;
  fuelCapRingGeo: THREE.CylinderGeometry;
  fuelCapInnerGeo: THREE.CylinderGeometry;
  seatGeo: THREE.BufferGeometry;
  brakeLightGeo: THREE.ExtrudeGeometry;
  brakeLightLedGeo: THREE.BoxGeometry;
  exhaustPipeGeo: THREE.CylinderGeometry;
  exhaustCanGeo: THREE.CylinderGeometry;
  exhaustLowerCanGeo: THREE.CylinderGeometry;
  exhaustBoreGeo: THREE.CylinderGeometry;
  exhaustShieldGeo: THREE.BufferGeometry;
  exhaustCollarGeo: THREE.CylinderGeometry;
  standTubeGeo: THREE.CylinderGeometry;
  standCrossGeo: THREE.CylinderGeometry;
  standWheelGeo: THREE.CylinderGeometry;
  riderPelvisGeo: THREE.BufferGeometry;
  riderTorsoGeo: THREE.BufferGeometry;
  riderHumpGeo: THREE.BufferGeometry;
  riderShoulderGeo: THREE.BufferGeometry;
  elbowJointGeo: THREE.SphereGeometry;
  kneeJointGeo: THREE.SphereGeometry;
  riderHelmetGeo: THREE.BufferGeometry;
  riderChinGeo: THREE.ExtrudeGeometry;
  riderSpoilerGeo: THREE.ExtrudeGeometry;
  riderVisorGeo: THREE.CylinderGeometry;
  riderUpperArmGeo: THREE.BufferGeometry;
  riderForearmGeo: THREE.BufferGeometry;
  elbowSliderGeo: THREE.ExtrudeGeometry;
  riderGloveGeo: THREE.BufferGeometry;
  riderThighGeo: THREE.BufferGeometry;
  riderShinGeo: THREE.BufferGeometry;
  riderBootGeo: THREE.BufferGeometry;
  kneeSliderGeo: THREE.ExtrudeGeometry;
  shadowPlaneGeo: THREE.PlaneGeometry;
  dispose: () => void;
}

export interface BikeInstanceRig {
  root: THREE.Group;
  leanPivot: THREE.Group;
  detailGroup: THREE.Group;
  frontSuspensionGroup: THREE.Group;
  rearSuspensionGroup: THREE.Group;
  paddockStandGroup: THREE.Group;
  riderHangPivot: THREE.Group;
  torsoPivot: THREE.Group;
  helmetGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  frontWheelDetail: THREE.Group;
  rearWheelDetail: THREE.Group;
  fairing: THREE.Mesh;
  airIntake: THREE.Mesh;
  sidepodL: THREE.Mesh;
  sidepodR: THREE.Mesh;
  frameL: THREE.Mesh;
  frameR: THREE.Mesh;
  swingL: THREE.Mesh;
  swingR: THREE.Mesh;
  swCoverL: THREE.Mesh;
  swCoverR: THREE.Mesh;
  tail: THREE.Mesh;
  windscreen: THREE.Mesh;
  forkCoverL: THREE.Mesh;
  forkCoverR: THREE.Mesh;
  wTopL: THREE.Mesh;
  wTopR: THREE.Mesh;
  wEndL: THREE.Mesh;
  wEndR: THREE.Mesh;
  wLowL: THREE.Mesh;
  wLowR: THREE.Mesh;
  tailFinL: THREE.Mesh;
  tailFinR: THREE.Mesh;
  exhaustPipe: THREE.Mesh;
  exhaustCan: THREE.Mesh;
  exhaustLowerCan: THREE.Mesh;
  exhaustBore: THREE.Mesh;
  exhaustShield: THREE.Mesh;
  exhaustCollar: THREE.Mesh;
  fairingMat: THREE.MeshPhysicalMaterial;
  accentMat: THREE.MeshStandardMaterial;
  stripeMat: THREE.MeshStandardMaterial;
  rimStripeMat: THREE.MeshStandardMaterial;
  suitMat: THREE.MeshStandardMaterial;
  helmetMat: THREE.MeshPhysicalMaterial;
  gloveMat: THREE.MeshStandardMaterial;
  bootMat: THREE.MeshStandardMaterial;
  frameMat: THREE.MeshStandardMaterial;
  shadowDisc: THREE.Mesh;
  currentLiveryId: string;
  currentManufacturer: ManufacturerId;
  highDetailActive: boolean;
}

interface LoftStation {
  z: number;
  yCenter: number;
  halfWidth: number;
  halfHeight: number;
  topPinch?: number;
  botPinch?: number;
  creaseAmp?: number;
}

function evalStationPoint(
  st: LoftStation,
  theta: number
): { x: number; y: number; z: number } {
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const topPinch = st.topPinch ?? 1.0;
  const botPinch = st.botPinch ?? 1.0;
  const crease = st.creaseAmp ?? 0;
  const widthMod =
    sinT >= 0
      ? THREE.MathUtils.lerp(1.0, topPinch, sinT)
      : THREE.MathUtils.lerp(1.0, botPinch, -sinT);
  const creaseDelta = crease !== 0 ? Math.cos(sinT * Math.PI * 1.4) * crease : 0;
  const x = cosT * (st.halfWidth * widthMod + creaseDelta);
  const y = st.yCenter + sinT * st.halfHeight;
  return { x, y, z: st.z };
}

// Generic smooth lofted shell (used for anatomical rider parts, windscreen, seat)
function createLoftedBodyGeometry(stations: LoftStation[], ringSegs = 22): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const zMin = stations[0].z;
  const zMax = stations[stations.length - 1].z;
  const zSpan = Math.max(0.001, zMax - zMin);

  let yMin = Infinity;
  let yMax = -Infinity;
  for (const st of stations) {
    yMin = Math.min(yMin, st.yCenter - st.halfHeight);
    yMax = Math.max(yMax, st.yCenter + st.halfHeight);
  }
  const ySpan = Math.max(0.001, yMax - yMin);
  const stride = ringSegs + 1;

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    for (let r = 0; r <= ringSegs; r++) {
      const theta = (r / ringSegs) * Math.PI * 2;
      const pt = evalStationPoint(st, theta);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(1 - (pt.z - zMin) / zSpan, (pt.y - yMin) / ySpan);
    }
  }

  for (let s = 0; s < stations.length - 1; s++) {
    for (let r = 0; r < ringSegs; r++) {
      const a = s * stride + r;
      const b = (s + 1) * stride + r;
      const c = (s + 1) * stride + r + 1;
      const d = s * stride + r + 1;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const frontCenterIdx = positions.length / 3;
  positions.push(0, stations[0].yCenter, stations[0].z);
  uvs.push(1, 0.5);
  for (let r = 0; r < ringSegs; r++) {
    indices.push(frontCenterIdx, r + 1, r);
  }

  const lastBase = (stations.length - 1) * stride;
  const backCenterIdx = positions.length / 3;
  positions.push(0, stations[stations.length - 1].yCenter, stations[stations.length - 1].z);
  uvs.push(0, 0.5);
  for (let r = 0; r < ringSegs; r++) {
    indices.push(backCenterIdx, lastBase + r, lastBase + r + 1);
  }

  const geo = new THREE.BufferGeometry();
  const uvAttr = new THREE.Float32BufferAttribute(uvs, 2);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', uvAttr);
  geo.setAttribute('uv2', uvAttr.clone());
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Clean seam-split fairing / bellypan shell so Left (+X), Right (-X), and Front Nose never share UVs
function createSplitAtlasLoftGeometry(
  stations: LoftStation[],
  leftRect: AtlasRect,
  rightRect: AtlasRect,
  frontRect: AtlasRect | null,
  frontStartIdx: number,
  halfSegs = 12
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const uv2s: number[] = [];
  const indices: number[] = [];

  let globalYMin = Infinity;
  let globalYMax = -Infinity;
  for (const st of stations) {
    globalYMin = Math.min(globalYMin, st.yCenter - st.halfHeight);
    globalYMax = Math.max(globalYMax, st.yCenter + st.halfHeight);
  }
  const globalYSpan = Math.max(0.001, globalYMax - globalYMin);

  const sideEndIdx = frontRect ? Math.min(stations.length - 1, frontStartIdx) : stations.length - 1;
  const sideZMin = stations[0].z;
  const sideZMax = stations[sideEndIdx].z;
  const sideZSpan = Math.max(0.001, sideZMax - sideZMin);

  const emitStrip = (
    stStart: number,
    stEnd: number,
    thetaMin: number,
    thetaMax: number,
    segs: number,
    uvMapper: (x: number, y: number, z: number) => [number, number]
  ) => {
    const baseVertex = positions.length / 3;
    const stride = segs + 1;
    const count = stEnd - stStart + 1;

    for (let i = 0; i < count; i++) {
      const st = stations[stStart + i];
      for (let r = 0; r <= segs; r++) {
        const theta = thetaMin + (r / segs) * (thetaMax - thetaMin);
        const pt = evalStationPoint(st, theta);
        positions.push(pt.x, pt.y, pt.z);
        const [u, v] = uvMapper(pt.x, pt.y, pt.z);
        uvs.push(u, v);
        uv2s.push((pt.z - stations[0].z) / Math.max(0.001, stations[stations.length - 1].z - stations[0].z), (pt.y - globalYMin) / globalYSpan);
      }
    }

    for (let i = 0; i < count - 1; i++) {
      for (let r = 0; r < segs; r++) {
        const a = baseVertex + i * stride + r;
        const b = baseVertex + (i + 1) * stride + r;
        const c = baseVertex + (i + 1) * stride + r + 1;
        const d = baseVertex + i * stride + r + 1;
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }
  };

  // Left half (+X): camera at +X looking -X -> screen left is +Z (sideZMax), screen right is -Z (sideZMin)
  emitStrip(0, sideEndIdx, -Math.PI / 2, Math.PI / 2, halfSegs, (_x, y, z) =>
    mapRectUV(leftRect, (sideZMax - z) / sideZSpan, (y - globalYMin) / globalYSpan)
  );

  // Right half (-X): camera at -X looking +X -> screen left is -Z (sideZMin), screen right is +Z (sideZMax)
  emitStrip(0, sideEndIdx, Math.PI / 2, Math.PI * 1.5, halfSegs, (_x, y, z) =>
    mapRectUV(rightRect, (z - sideZMin) / sideZSpan, (y - globalYMin) / globalYSpan)
  );

  // Front nose cowl (camera at +Z looking -Z -> screen left is -X, screen right is +X)
  if (frontRect && frontStartIdx < stations.length - 1) {
    let frontMaxHalfW = 0.05;
    let frontYMin = Infinity;
    let frontYMax = -Infinity;
    for (let s = frontStartIdx; s < stations.length; s++) {
      frontMaxHalfW = Math.max(frontMaxHalfW, stations[s].halfWidth);
      frontYMin = Math.min(frontYMin, stations[s].yCenter - stations[s].halfHeight);
      frontYMax = Math.max(frontYMax, stations[s].yCenter + stations[s].halfHeight);
    }
    const frontYSpan = Math.max(0.001, frontYMax - frontYMin);
    emitStrip(frontStartIdx, stations.length - 1, -Math.PI / 2, Math.PI * 1.5, halfSegs * 2, (x, y) =>
      mapRectUV(frontRect, (x + frontMaxHalfW) / (2 * frontMaxHalfW), (y - frontYMin) / frontYSpan)
    );
  }

  // End caps (mapped cleanly to accentSolid so seams stay clean)
  const capRect = LIVERY_ATLAS.accentSolid;
  const [cu, cv] = mapRectUV(capRect, 0.5, 0.5);

  const rearCenter = positions.length / 3;
  positions.push(0, stations[0].yCenter, stations[0].z);
  uvs.push(cu, cv);
  uv2s.push(0, 0.5);
  for (let r = 0; r < halfSegs * 2; r++) {
    const t0 = -Math.PI / 2 + (r / (halfSegs * 2)) * Math.PI * 2;
    const t1 = -Math.PI / 2 + ((r + 1) / (halfSegs * 2)) * Math.PI * 2;
    const p0 = evalStationPoint(stations[0], t0);
    const p1 = evalStationPoint(stations[0], t1);
    const i0 = positions.length / 3;
    positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    uvs.push(cu, cv, cu, cv);
    uv2s.push(0, 0.5, 0, 0.5);
    indices.push(rearCenter, i0 + 1, i0);
  }

  const lastSt = stations[stations.length - 1];
  const frontCenter = positions.length / 3;
  positions.push(0, lastSt.yCenter, lastSt.z);
  uvs.push(cu, cv);
  uv2s.push(1, 0.5);
  for (let r = 0; r < halfSegs * 2; r++) {
    const t0 = -Math.PI / 2 + (r / (halfSegs * 2)) * Math.PI * 2;
    const t1 = -Math.PI / 2 + ((r + 1) / (halfSegs * 2)) * Math.PI * 2;
    const p0 = evalStationPoint(lastSt, t0);
    const p1 = evalStationPoint(lastSt, t1);
    const i0 = positions.length / 3;
    positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    uvs.push(cu, cv, cu, cv);
    uv2s.push(1, 0.5, 1, 0.5);
    indices.push(frontCenter, i0, i0 + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('uv2', new THREE.Float32BufferAttribute(uv2s, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Tail unit with separated Left flank, Top spine (Centenario stripes), and Right flank
function createSplitTailGeometry(stations: LoftStation[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const uv2s: number[] = [];
  const indices: number[] = [];

  const zMin = stations[0].z;
  const zMax = stations[stations.length - 1].z;
  const zSpan = Math.max(0.001, zMax - zMin);
  let yMin = Infinity;
  let yMax = -Infinity;
  let maxHalfW = 0.05;
  for (const st of stations) {
    yMin = Math.min(yMin, st.yCenter - st.halfHeight);
    yMax = Math.max(yMax, st.yCenter + st.halfHeight);
    maxHalfW = Math.max(maxHalfW, st.halfWidth);
  }
  const ySpan = Math.max(0.001, yMax - yMin);

  const emitZone = (
    thetaStart: number,
    thetaEnd: number,
    segs: number,
    uvMapper: (x: number, y: number, z: number) => [number, number]
  ) => {
    const base = positions.length / 3;
    const stride = segs + 1;
    for (let s = 0; s < stations.length; s++) {
      const st = stations[s];
      for (let r = 0; r <= segs; r++) {
        const theta = thetaStart + (r / segs) * (thetaEnd - thetaStart);
        const pt = evalStationPoint(st, theta);
        positions.push(pt.x, pt.y, pt.z);
        const [u, v] = uvMapper(pt.x, pt.y, pt.z);
        uvs.push(u, v);
        uv2s.push((pt.z - zMin) / zSpan, (pt.y - yMin) / ySpan);
      }
    }
    for (let s = 0; s < stations.length - 1; s++) {
      for (let r = 0; r < segs; r++) {
        const a = base + s * stride + r;
        const b = base + (s + 1) * stride + r;
        const c = base + (s + 1) * stride + r + 1;
        const d = base + s * stride + r + 1;
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }
  };

  // Left flank (-0.5PI .. +0.26PI) -> LIVERY_ATLAS.leftTail
  emitZone(-Math.PI * 0.5, Math.PI * 0.26, 8, (_x, y, z) =>
    mapRectUV(LIVERY_ATLAS.leftTail, (zMax - z) / zSpan, (y - yMin) / ySpan)
  );
  // Top tail spine (+0.26PI .. +0.74PI) -> LIVERY_ATLAS.tailTop
  emitZone(Math.PI * 0.26, Math.PI * 0.74, 6, (x, _y, z) =>
    mapRectUV(LIVERY_ATLAS.tailTop, (maxHalfW - x) / (2 * maxHalfW), (z - zMin) / zSpan)
  );
  // Right flank (+0.74PI .. +1.5PI) -> LIVERY_ATLAS.rightTail
  emitZone(Math.PI * 0.74, Math.PI * 1.5, 8, (_x, y, z) =>
    mapRectUV(LIVERY_ATLAS.rightTail, (z - zMin) / zSpan, (y - yMin) / ySpan)
  );

  // Rear & Front tail caps mapped cleanly to dark tail bottom
  const [cu, cv] = mapRectUV(LIVERY_ATLAS.leftTail, 0.5, 0.15);
  const rearSt = stations[0];
  const rCenter = positions.length / 3;
  positions.push(0, rearSt.yCenter, rearSt.z);
  uvs.push(cu, cv);
  uv2s.push(0, 0.5);
  for (let r = 0; r < 16; r++) {
    const t0 = (r / 16) * Math.PI * 2;
    const t1 = ((r + 1) / 16) * Math.PI * 2;
    const p0 = evalStationPoint(rearSt, t0);
    const p1 = evalStationPoint(rearSt, t1);
    const i0 = positions.length / 3;
    positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    uvs.push(cu, cv, cu, cv);
    uv2s.push(0, 0.5, 0, 0.5);
    indices.push(rCenter, i0 + 1, i0);
  }

  const frontSt = stations[stations.length - 1];
  const fCenter = positions.length / 3;
  positions.push(0, frontSt.yCenter, frontSt.z);
  uvs.push(cu, cv);
  uv2s.push(1, 0.5);
  for (let r = 0; r < 16; r++) {
    const t0 = (r / 16) * Math.PI * 2;
    const t1 = ((r + 1) / 16) * Math.PI * 2;
    const p0 = evalStationPoint(frontSt, t0);
    const p1 = evalStationPoint(frontSt, t1);
    const i0 = positions.length / 3;
    positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    uvs.push(cu, cv, cu, cv);
    uv2s.push(1, 0.5, 1, 0.5);
    indices.push(fCenter, i0, i0 + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('uv2', new THREE.Float32BufferAttribute(uv2s, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Fuel Tank mapped top-down into LIVERY_ATLAS.fuelTank (aligned with cockpit view)
function createTankAtlasGeometry(stations: LoftStation[]): THREE.BufferGeometry {
  const geo = createLoftedBodyGeometry(stations, 22);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const zMin = stations[0].z;
  const zMax = stations[stations.length - 1].z;
  const zSpan = Math.max(0.001, zMax - zMin);

  let maxHalfW = 0.05;
  for (const st of stations) maxHalfW = Math.max(maxHalfW, st.halfWidth);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Top surface + shoulders map cleanly; bottom underside clamps into carbon skirt band
    const localU = (maxHalfW - x) / (2 * maxHalfW);
    const localV = y < 0.78 ? 0.05 : (z - zMin) / zSpan;
    const [u, v] = mapRectUV(LIVERY_ATLAS.fuelTank, localU, localV);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.setAttribute('uv2', uv.clone());
  return geo;
}

// Planar-projected ExtrudeGeometry UV mapper (keeps side logos upright on BOTH +X and -X faces)
function remapExtrudeToAtlasRect(
  geo: THREE.BufferGeometry,
  rect: AtlasRect,
  mode: 'side_upright' | 'wing_left' | 'wing_right'
): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  nonIdx.computeBoundingBox();
  nonIdx.computeVertexNormals();
  const bb = nonIdx.boundingBox!;
  const xMin = bb.min.x;
  const xSpan = Math.max(0.001, bb.max.x - bb.min.x);
  const yMin = bb.min.y;
  const ySpan = Math.max(0.001, bb.max.y - bb.min.y);
  const zMin = bb.min.z;
  const zSpan = Math.max(0.001, bb.max.z - bb.min.z);

  const pos = nonIdx.attributes.position;
  const norm = nonIdx.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm.getX(i);

    let lu = 0.5;
    let lv = 0.5;
    if (mode === 'side_upright') {
      lu = nx >= 0 ? (bb.max.z - z) / zSpan : (z - zMin) / zSpan;
      lv = (y - yMin) / ySpan;
    } else if (mode === 'wing_left') {
      lu = (bb.max.x - x) / xSpan;
      lv = (z - zMin) / zSpan;
    } else {
      lu = (bb.max.x - x) / xSpan;
      lv = (z - zMin) / zSpan;
    }

    const [u, v] = mapRectUV(rect, lu, lv);
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }

  const uvAttr = new THREE.Float32BufferAttribute(uvs, 2);
  nonIdx.setAttribute('uv', uvAttr);
  nonIdx.setAttribute('uv2', uvAttr.clone());
  return nonIdx;
}

// Sculpted Front Mudguard mapped to LIVERY_ATLAS.frontFender (upright from front view)
function createFrontFenderGeometry(): THREE.BufferGeometry {
  const arcSegs = 16;
  const widthSegs = 8;
  const radius = 0.326;
  const halfW = 0.078;
  const startAngle = -0.35; // rear-upper near radiator
  const endAngle = 0.96; // front tip over tire

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let a = 0; a <= arcSegs; a++) {
    const tArc = a / arcSegs;
    const theta = startAngle + tArc * (endAngle - startAngle);
    const y = Math.cos(theta) * radius;
    const z = Math.sin(theta) * radius;
    // Slight crown arch across width
    for (let w = 0; w <= widthSegs; w++) {
      const tW = w / widthSegs;
      const x = (tW - 0.5) * 2 * halfW;
      const crownDrop = (x * x) / (halfW * halfW) * 0.024;
      positions.push(x, y - crownDrop, z);
      const [u, v] = mapRectUV(LIVERY_ATLAS.frontFender, tW, 1 - tArc);
      uvs.push(u, v);
    }
  }

  const stride = widthSegs + 1;
  for (let a = 0; a < arcSegs; a++) {
    for (let w = 0; w < widthSegs; w++) {
      const p0 = a * stride + w;
      const p1 = (a + 1) * stride + w;
      const p2 = (a + 1) * stride + w + 1;
      const p3 = a * stride + w + 1;
      indices.push(p0, p1, p3);
      indices.push(p1, p2, p3);
    }
  }

  const geo = new THREE.BufferGeometry();
  const uvAttr = new THREE.Float32BufferAttribute(uvs, 2);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', uvAttr);
  geo.setAttribute('uv2', uvAttr.clone());
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// True multi-strut welded tubular steel trellis frame for KTM RC16
function createKtmTrellisFrameGeometry(): THREE.BufferGeometry {
  const struts: Array<[number, number, number, number, number]> = [
    [-0.36, 0.05, 0.36, 0.21, 0.015], // top spar
    [-0.37, -0.05, 0.33, 0.09, 0.014], // lower spar
    [-0.35, -0.04, -0.14, 0.09, 0.012], // rear diag 1
    [-0.14, 0.09, 0.06, 0.02, 0.012], // diag 2
    [0.06, 0.02, 0.24, 0.16, 0.012], // diag 3
    [0.24, 0.16, 0.34, 0.09, 0.013], // front headstock brace
    [-0.36, -0.05, -0.35, 0.05, 0.016], // swingarm pivot vertical
  ];

  const parts: THREE.BufferGeometry[] = [];
  const upVec = new THREE.Vector3(0, 1, 0);
  for (const [z0, y0, z1, y1, radius] of struts) {
    const a = new THREE.Vector3(0, y0, z0);
    const b = new THREE.Vector3(0, y1, z1);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const cyl = new THREE.CylinderGeometry(radius, radius, len, 8).toNonIndexed();
    const q = new THREE.Quaternion().setFromUnitVectors(upVec, dir.clone().normalize());
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
    cyl.applyMatrix4(m);
    if (!cyl.attributes.uv2 && cyl.attributes.uv) {
      cyl.setAttribute('uv2', cyl.attributes.uv.clone());
    }
    parts.push(cyl);
  }

  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  merged.computeVertexNormals();
  return merged;
}

// Sculpted MotoGP racing slick tire via LatheGeometry (axis aligned along X after rotateZ)
function createSlickTireGeometry(
  outerRadius: number,
  innerRimRadius: number,
  halfWidth: number
): THREE.BufferGeometry {
  const crownRadius = outerRadius;
  const shoulderR = innerRimRadius + (outerRadius - innerRimRadius) * 0.62;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerRimRadius, -halfWidth * 0.72),
    new THREE.Vector2(innerRimRadius + 0.028, -halfWidth * 0.94),
    new THREE.Vector2(shoulderR, -halfWidth),
    new THREE.Vector2(outerRadius - 0.018, -halfWidth * 0.56),
    new THREE.Vector2(crownRadius, 0),
    new THREE.Vector2(outerRadius - 0.018, halfWidth * 0.56),
    new THREE.Vector2(shoulderR, halfWidth),
    new THREE.Vector2(innerRimRadius + 0.028, halfWidth * 0.94),
    new THREE.Vector2(innerRimRadius, halfWidth * 0.72),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Tapered anatomical limb lathe with realistic muscle bellies & joint taper (oriented along -Y from 0 down to -length)
function createTaperedLimbGeometry(
  rTop: number,
  rMid: number,
  rBot: number,
  length: number
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.016),
    new THREE.Vector2(rTop * 0.94, 0.004),
    new THREE.Vector2(rTop, -length * 0.08),
    new THREE.Vector2(rMid * 1.06, -length * 0.28),
    new THREE.Vector2(rMid * 1.04, -length * 0.46),
    new THREE.Vector2(THREE.MathUtils.lerp(rMid, rBot, 0.45), -length * 0.68),
    new THREE.Vector2(rBot * 1.02, -length * 0.86),
    new THREE.Vector2(rBot * 0.90, -length * 0.95),
    new THREE.Vector2(rBot * 0.78, -length),
    new THREE.Vector2(0.001, -length - 0.010),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.setAttribute('uv2', geo.attributes.uv.clone());
  geo.computeVertexNormals();
  return geo;
}

// Sculpted multi-station carbon side downwash aero duct (tucked cleanly along lower-mid fairing)
function createSidepodAeroDuctGeometry(m: ManufacturerId): THREE.BufferGeometry {
  const widthScale = m === 'Aprilia' ? 1.05 : m === 'Ducati' ? 0.96 : m === 'KTM' ? 0.92 : 0.84;
  const heightScale = m === 'Aprilia' ? 0.92 : m === 'Ducati' ? 0.86 : 0.80;
  const stations: LoftStation[] = [
    { z: -0.25, yCenter: 0.002, halfWidth: 0.008 * widthScale, halfHeight: 0.018 * heightScale, topPinch: 0.56, botPinch: 0.80 },
    { z: -0.14, yCenter: 0.006, halfWidth: 0.020 * widthScale, halfHeight: 0.034 * heightScale, topPinch: 0.60, botPinch: 0.76 },
    { z: -0.02, yCenter: 0.009, halfWidth: 0.026 * widthScale, halfHeight: 0.042 * heightScale, topPinch: 0.62, botPinch: 0.74 },
    { z: 0.11, yCenter: 0.010, halfWidth: 0.024 * widthScale, halfHeight: 0.040 * heightScale, topPinch: 0.62, botPinch: 0.76 },
    { z: 0.21, yCenter: 0.011, halfWidth: 0.018 * widthScale, halfHeight: 0.032 * heightScale, topPinch: 0.66, botPinch: 0.82 },
    { z: 0.26, yCenter: 0.010, halfWidth: 0.009 * widthScale, halfHeight: 0.019 * heightScale, topPinch: 0.72, botPinch: 0.86 },
  ];
  return createLoftedBodyGeometry(stations, 18);
}

// Sculpted 3D curved racing glove with knuckle armor & bar-grip finger curl
function createRiderGloveGeometry(): THREE.BufferGeometry {
  const stations: LoftStation[] = [
    { z: -0.050, yCenter: 0.004, halfWidth: 0.030, halfHeight: 0.024, topPinch: 0.86, botPinch: 0.88 },
    { z: -0.022, yCenter: 0.006, halfWidth: 0.034, halfHeight: 0.026, topPinch: 0.84, botPinch: 0.88 },
    { z: 0.008, yCenter: 0.010, halfWidth: 0.037, halfHeight: 0.027, topPinch: 0.76, botPinch: 0.90 }, // armored knuckle ridge
    { z: 0.034, yCenter: 0.002, halfWidth: 0.034, halfHeight: 0.021, topPinch: 0.82, botPinch: 0.92 },
    { z: 0.058, yCenter: -0.012, halfWidth: 0.029, halfHeight: 0.016, topPinch: 0.86, botPinch: 0.92 }, // curved fingers gripping bar
    { z: 0.072, yCenter: -0.022, halfWidth: 0.021, halfHeight: 0.011, topPinch: 0.88, botPinch: 0.90 },
  ];
  return createLoftedBodyGeometry(stations, 18);
}

// Sculpted 3D anatomical MotoGP racing boot (sole/heel/instep/toe-slider + ankle shin cuff)
function createRiderBootGeometry(): THREE.BufferGeometry {
  const foot = createLoftedBodyGeometry(
    [
      { z: -0.056, yCenter: 0.024, halfWidth: 0.035, halfHeight: 0.028, topPinch: 0.82, botPinch: 0.94 }, // heel cup
      { z: -0.022, yCenter: 0.026, halfWidth: 0.038, halfHeight: 0.031, topPinch: 0.80, botPinch: 0.96 }, // ankle base
      { z: 0.018, yCenter: 0.022, halfWidth: 0.039, halfHeight: 0.027, topPinch: 0.76, botPinch: 0.96 }, // instep arch
      { z: 0.062, yCenter: 0.017, halfWidth: 0.036, halfHeight: 0.021, topPinch: 0.78, botPinch: 0.96 }, // forefoot
      { z: 0.096, yCenter: 0.014, halfWidth: 0.031, halfHeight: 0.016, topPinch: 0.82, botPinch: 0.95 }, // toe box
      { z: 0.114, yCenter: 0.012, halfWidth: 0.020, halfHeight: 0.011, topPinch: 0.88, botPinch: 0.94 }, // toe tip
    ],
    18
  ).toNonIndexed();
  if (!foot.attributes.uv2 && foot.attributes.uv) {
    foot.setAttribute('uv2', foot.attributes.uv.clone());
  }

  const cuff = new THREE.CylinderGeometry(0.036, 0.039, 0.088, 18).toNonIndexed();
  cuff.rotateX(-0.18);
  cuff.translate(0, 0.056, -0.024);
  if (!cuff.attributes.uv2 && cuff.attributes.uv) {
    cuff.setAttribute('uv2', cuff.attributes.uv.clone());
  }

  const merged = BufferGeometryUtils.mergeGeometries([foot, cuff], false)!;
  foot.dispose();
  cuff.dispose();
  merged.center();
  merged.computeVertexNormals();
  return merged;
}

function makeWingletPair(
  shapePts: Array<[number, number]>,
  depth: number,
  rect: AtlasRect | null
): { left: THREE.BufferGeometry; right: THREE.BufferGeometry } {
  const sL = new THREE.Shape();
  shapePts.forEach(([x, z], idx) => (idx === 0 ? sL.moveTo(x, z) : sL.lineTo(x, z)));
  sL.closePath();
  const gL = new THREE.ExtrudeGeometry(sL, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.0035,
    bevelSize: 0.0035,
    bevelSegments: 2,
  });
  gL.rotateX(Math.PI / 2);

  // Build mirrored right-side winglet directly in 3D geometry (never negative scale!)
  const sR = new THREE.Shape();
  for (let i = shapePts.length - 1; i >= 0; i--) {
    const [x, z] = shapePts[i];
    if (i === shapePts.length - 1) sR.moveTo(-x, z);
    else sR.lineTo(-x, z);
  }
  sR.closePath();
  const gR = new THREE.ExtrudeGeometry(sR, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.0035,
    bevelSize: 0.0035,
    bevelSegments: 2,
  });
  gR.rotateX(Math.PI / 2);

  if (rect) {
    const leftMapped = remapExtrudeToAtlasRect(gL, rect, 'wing_left');
    const rightMapped = remapExtrudeToAtlasRect(gR, rect, 'wing_right');
    gL.dispose();
    gR.dispose();
    return { left: leftMapped, right: rightMapped };
  }

  return { left: gL, right: gR };
}

function makeManufacturerGeometrySet(m: ManufacturerId): ManufacturerGeometrySet {
  // 1. Manufacturer-specific fairing shell & ram-air intake & windscreen
  let fairingStations: LoftStation[];
  let intakeShape: THREE.Shape;
  let wingTopPts: Array<[number, number]>;
  let wingLowPts: Array<[number, number]>;
  let endplateShape: THREE.Shape;
  let chassisFrameGeo: THREE.BufferGeometry;
  let swingShape: THREE.Shape;
  let swCoverShape: THREE.Shape;
  let tailStations: LoftStation[];
  let finShape: THREE.Shape;
  let windscreenStations: LoftStation[];
  let exhaustPlacement: ExhaustPlacement;

  if (m === 'Aprilia') {
    // Aprilia RS-GP26: sharp-raked wide nose apron, twin-nostril intake, sweeping gull-wings, full-height lower fairing
    fairingStations = [
      { z: 0.00, yCenter: 0.56, halfWidth: 0.146, halfHeight: 0.262, topPinch: 0.72, botPinch: 0.78 },
      { z: 0.12, yCenter: 0.57, halfWidth: 0.178, halfHeight: 0.268, topPinch: 0.72, botPinch: 0.76 },
      { z: 0.24, yCenter: 0.58, halfWidth: 0.204, halfHeight: 0.270, topPinch: 0.74, botPinch: 0.74 },
      { z: 0.36, yCenter: 0.59, halfWidth: 0.218, halfHeight: 0.258, topPinch: 0.75, botPinch: 0.72 },
      { z: 0.48, yCenter: 0.608, halfWidth: 0.224, halfHeight: 0.224, topPinch: 0.76, botPinch: 0.71 },
      { z: 0.60, yCenter: 0.624, halfWidth: 0.210, halfHeight: 0.194, topPinch: 0.74, botPinch: 0.72 },
      { z: 0.70, yCenter: 0.634, halfWidth: 0.188, halfHeight: 0.168, topPinch: 0.70, botPinch: 0.75 },
      { z: 0.78, yCenter: 0.634, halfWidth: 0.166, halfHeight: 0.178, topPinch: 0.67, botPinch: 0.80 },
      { z: 0.84, yCenter: 0.636, halfWidth: 0.144, halfHeight: 0.142, topPinch: 0.64, botPinch: 0.86 },
      { z: 0.90, yCenter: 0.630, halfWidth: 0.118, halfHeight: 0.106, topPinch: 0.62, botPinch: 0.92 },
      { z: 0.95, yCenter: 0.622, halfWidth: 0.088, halfHeight: 0.072, topPinch: 0.65, botPinch: 0.96 },
    ];
    // Wide twin-nostril mustache snout with bridge
    intakeShape = new THREE.Shape();
    intakeShape.moveTo(-0.078, -0.022);
    intakeShape.lineTo(-0.012, -0.016);
    intakeShape.lineTo(0.0, 0.008);
    intakeShape.lineTo(0.012, -0.016);
    intakeShape.lineTo(0.078, -0.022);
    intakeShape.lineTo(0.064, 0.026);
    intakeShape.lineTo(-0.064, 0.026);
    intakeShape.closePath();

    wingTopPts = [
      [0, 0.015],
      [0.295, -0.028],
      [0.320, -0.115],
      [0.02, -0.082],
    ];
    wingLowPts = [
      [0, 0],
      [0.215, -0.022],
      [0.228, -0.082],
      [0.02, -0.056],
    ];
    endplateShape = new THREE.Shape();
    endplateShape.moveTo(-0.038, -0.044);
    endplateShape.lineTo(0.042, -0.018);
    endplateShape.lineTo(0.032, 0.028);
    endplateShape.lineTo(-0.032, 0.014);
    endplateShape.closePath();

    const fShape = new THREE.Shape();
    fShape.moveTo(-0.37, -0.05);
    fShape.lineTo(0.35, 0.14);
    fShape.lineTo(0.37, 0.21);
    fShape.lineTo(-0.35, 0.06);
    fShape.closePath();
    chassisFrameGeo = new THREE.ExtrudeGeometry(fShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    chassisFrameGeo.center();
    chassisFrameGeo.rotateY(-Math.PI / 2);

    swingShape = new THREE.Shape();
    swingShape.moveTo(-0.34, -0.036);
    swingShape.lineTo(0.28, -0.056);
    swingShape.lineTo(0.32, 0.064);
    swingShape.lineTo(-0.08, 0.082);
    swingShape.lineTo(-0.34, 0.044);
    swingShape.closePath();

    swCoverShape = new THREE.Shape();
    swCoverShape.moveTo(-0.28, -0.030);
    swCoverShape.lineTo(0.24, -0.048);
    swCoverShape.lineTo(0.26, 0.052);
    swCoverShape.lineTo(-0.08, 0.072);
    swCoverShape.lineTo(-0.28, 0.036);
    swCoverShape.closePath();

    tailStations = [
      { z: -0.98, yCenter: 0.905, halfWidth: 0.068, halfHeight: 0.042, topPinch: 0.82, botPinch: 0.72 },
      { z: -0.86, yCenter: 0.882, halfWidth: 0.090, halfHeight: 0.055, topPinch: 0.83, botPinch: 0.73 },
      { z: -0.74, yCenter: 0.86, halfWidth: 0.108, halfHeight: 0.066, topPinch: 0.84, botPinch: 0.74 },
      { z: -0.60, yCenter: 0.834, halfWidth: 0.123, halfHeight: 0.076, topPinch: 0.84, botPinch: 0.75 },
      { z: -0.48, yCenter: 0.81, halfWidth: 0.130, halfHeight: 0.082, topPinch: 0.84, botPinch: 0.76 },
      { z: -0.26, yCenter: 0.77, halfWidth: 0.120, halfHeight: 0.072, topPinch: 0.86, botPinch: 0.80 },
    ];
    // Tall upright Aprilia rear stabilizer blades
    finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.115, 0.008);
    finShape.lineTo(0.105, 0.165);
    finShape.lineTo(0.015, 0.155);
    finShape.closePath();

    windscreenStations = [
      { z: 0.44, yCenter: 0.905, halfWidth: 0.132, halfHeight: 0.070, topPinch: 0.64, botPinch: 1.0 },
      { z: 0.54, yCenter: 0.902, halfWidth: 0.126, halfHeight: 0.078, topPinch: 0.62, botPinch: 1.0 },
      { z: 0.64, yCenter: 0.888, halfWidth: 0.116, halfHeight: 0.080, topPinch: 0.60, botPinch: 1.0 },
      { z: 0.74, yCenter: 0.842, halfWidth: 0.103, halfHeight: 0.068, topPinch: 0.61, botPinch: 1.0 },
      { z: 0.82, yCenter: 0.785, halfWidth: 0.090, halfHeight: 0.052, topPinch: 0.62, botPinch: 1.0 },
    ];
    exhaustPlacement = {
      pipePos: [-0.145, 0.46, -0.48],
      canPos: [-0.148, 0.61, -0.74],
      borePos: [-0.148, 0.66, -0.88],
      lowerCanPos: [-0.145, 0.255, -0.42],
      showLowerCan: true,
      canScale: [1.05, 1.05, 1.04],
      pipeRotX: Math.PI / 2 + 0.24,
      canRotX: Math.PI / 2 + 0.30,
    };
  } else if (m === 'KTM') {
    // KTM RC16: angular faceted fairing, sharp-raked beak intake, swept tri-plane wings, EXPOSED ORANGE STEEL TRELLIS
    fairingStations = [
      { z: 0.00, yCenter: 0.57, halfWidth: 0.136, halfHeight: 0.252, topPinch: 0.68, botPinch: 0.74, creaseAmp: 0.014 },
      { z: 0.12, yCenter: 0.58, halfWidth: 0.162, halfHeight: 0.256, topPinch: 0.69, botPinch: 0.72, creaseAmp: 0.016 },
      { z: 0.24, yCenter: 0.59, halfWidth: 0.184, halfHeight: 0.258, topPinch: 0.70, botPinch: 0.70, creaseAmp: 0.018 },
      { z: 0.36, yCenter: 0.60, halfWidth: 0.198, halfHeight: 0.248, topPinch: 0.71, botPinch: 0.68, creaseAmp: 0.019 },
      { z: 0.48, yCenter: 0.618, halfWidth: 0.204, halfHeight: 0.218, topPinch: 0.72, botPinch: 0.67, creaseAmp: 0.020 },
      { z: 0.60, yCenter: 0.630, halfWidth: 0.188, halfHeight: 0.190, topPinch: 0.70, botPinch: 0.68, creaseAmp: 0.017 },
      { z: 0.70, yCenter: 0.638, halfWidth: 0.162, halfHeight: 0.164, topPinch: 0.66, botPinch: 0.72, creaseAmp: 0.013 },
      { z: 0.78, yCenter: 0.638, halfWidth: 0.136, halfHeight: 0.166, topPinch: 0.64, botPinch: 0.78, creaseAmp: 0.008 },
      { z: 0.85, yCenter: 0.636, halfWidth: 0.108, halfHeight: 0.132, topPinch: 0.62, botPinch: 0.84 },
      { z: 0.91, yCenter: 0.628, halfWidth: 0.082, halfHeight: 0.096, topPinch: 0.64, botPinch: 0.88 },
      { z: 0.96, yCenter: 0.618, halfWidth: 0.056, halfHeight: 0.064, topPinch: 0.68, botPinch: 0.92 },
    ];
    intakeShape = new THREE.Shape();
    intakeShape.moveTo(0, -0.028);
    intakeShape.lineTo(0.056, -0.006);
    intakeShape.lineTo(0.036, 0.028);
    intakeShape.lineTo(-0.036, 0.028);
    intakeShape.lineTo(-0.056, -0.006);
    intakeShape.closePath();

    wingTopPts = [
      [0, 0.01],
      [0.245, -0.045],
      [0.265, -0.125],
      [0.025, -0.085],
    ];
    wingLowPts = [
      [0, 0],
      [0.195, -0.032],
      [0.210, -0.092],
      [0.02, -0.062],
    ];
    endplateShape = new THREE.Shape();
    endplateShape.moveTo(-0.036, -0.046);
    endplateShape.lineTo(0.038, -0.022);
    endplateShape.lineTo(0.030, 0.030);
    endplateShape.lineTo(-0.028, 0.018);
    endplateShape.closePath();

    chassisFrameGeo = createKtmTrellisFrameGeometry();

    swingShape = new THREE.Shape();
    swingShape.moveTo(-0.34, -0.034);
    swingShape.lineTo(0.28, -0.044);
    swingShape.lineTo(0.32, 0.056);
    swingShape.lineTo(-0.34, 0.048);
    swingShape.closePath();

    swCoverShape = new THREE.Shape();
    swCoverShape.moveTo(-0.26, -0.028);
    swCoverShape.lineTo(0.22, -0.036);
    swCoverShape.lineTo(0.24, 0.046);
    swCoverShape.lineTo(-0.26, 0.038);
    swCoverShape.closePath();

    tailStations = [
      { z: -0.99, yCenter: 0.915, halfWidth: 0.062, halfHeight: 0.038, topPinch: 0.88, botPinch: 0.72 },
      { z: -0.87, yCenter: 0.892, halfWidth: 0.084, halfHeight: 0.051, topPinch: 0.86, botPinch: 0.71 },
      { z: -0.74, yCenter: 0.87, halfWidth: 0.102, halfHeight: 0.062, topPinch: 0.85, botPinch: 0.70 },
      { z: -0.60, yCenter: 0.84, halfWidth: 0.116, halfHeight: 0.072, topPinch: 0.84, botPinch: 0.71 },
      { z: -0.48, yCenter: 0.81, halfWidth: 0.122, halfHeight: 0.078, topPinch: 0.84, botPinch: 0.72 },
      { z: -0.26, yCenter: 0.77, halfWidth: 0.114, halfHeight: 0.070, topPinch: 0.86, botPinch: 0.80 },
    ];
    finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.145, 0.025);
    finShape.lineTo(0.16, 0.088);
    finShape.lineTo(0.025, 0.072);
    finShape.closePath();

    windscreenStations = [
      { z: 0.44, yCenter: 0.895, halfWidth: 0.122, halfHeight: 0.064, topPinch: 0.58, botPinch: 1.0 },
      { z: 0.54, yCenter: 0.892, halfWidth: 0.115, halfHeight: 0.070, topPinch: 0.56, botPinch: 1.0 },
      { z: 0.64, yCenter: 0.876, halfWidth: 0.106, halfHeight: 0.072, topPinch: 0.54, botPinch: 1.0 },
      { z: 0.74, yCenter: 0.830, halfWidth: 0.092, halfHeight: 0.060, topPinch: 0.55, botPinch: 1.0 },
      { z: 0.82, yCenter: 0.775, halfWidth: 0.080, halfHeight: 0.045, topPinch: 0.56, botPinch: 1.0 },
    ];
    exhaustPlacement = {
      pipePos: [-0.15, 0.40, -0.46],
      canPos: [-0.155, 0.49, -0.70],
      borePos: [-0.155, 0.53, -0.84],
      lowerCanPos: [-0.155, 0.32, -0.62],
      showLowerCan: true,
      canScale: [0.96, 0.96, 1.0],
      pipeRotX: Math.PI / 2 + 0.16,
      canRotX: Math.PI / 2 + 0.22,
    };
  } else if (m === 'Honda') {
    // Honda RC213V (2026): compact V-slot nose, swept crescent boomerang wings, slim carbon-hybrid frame, dual right exhaust
    fairingStations = [
      { z: 0.01, yCenter: 0.57, halfWidth: 0.134, halfHeight: 0.250, topPinch: 0.72, botPinch: 0.76 },
      { z: 0.13, yCenter: 0.58, halfWidth: 0.160, halfHeight: 0.254, topPinch: 0.73, botPinch: 0.74 },
      { z: 0.24, yCenter: 0.59, halfWidth: 0.182, halfHeight: 0.255, topPinch: 0.74, botPinch: 0.72 },
      { z: 0.36, yCenter: 0.60, halfWidth: 0.197, halfHeight: 0.244, topPinch: 0.75, botPinch: 0.70 },
      { z: 0.48, yCenter: 0.616, halfWidth: 0.204, halfHeight: 0.216, topPinch: 0.75, botPinch: 0.69 },
      { z: 0.60, yCenter: 0.628, halfWidth: 0.186, halfHeight: 0.188, topPinch: 0.73, botPinch: 0.70 },
      { z: 0.70, yCenter: 0.636, halfWidth: 0.160, halfHeight: 0.164, topPinch: 0.69, botPinch: 0.73 },
      { z: 0.78, yCenter: 0.636, halfWidth: 0.136, halfHeight: 0.166, topPinch: 0.66, botPinch: 0.78 },
      { z: 0.84, yCenter: 0.635, halfWidth: 0.112, halfHeight: 0.134, topPinch: 0.64, botPinch: 0.84 },
      { z: 0.90, yCenter: 0.628, halfWidth: 0.084, halfHeight: 0.098, topPinch: 0.66, botPinch: 0.88 },
      { z: 0.95, yCenter: 0.618, halfWidth: 0.058, halfHeight: 0.066, topPinch: 0.70, botPinch: 0.92 },
    ];
    intakeShape = new THREE.Shape();
    intakeShape.moveTo(-0.052, -0.020);
    intakeShape.lineTo(0, -0.008);
    intakeShape.lineTo(0.052, -0.020);
    intakeShape.lineTo(0.042, 0.024);
    intakeShape.lineTo(-0.042, 0.024);
    intakeShape.closePath();

    wingTopPts = [
      [0, 0.01],
      [0.230, -0.038],
      [0.265, -0.118],
      [0.032, -0.072],
    ];
    wingLowPts = [
      [0, 0],
      [0.175, -0.020],
      [0.195, -0.066],
      [0.02, -0.046],
    ];
    endplateShape = new THREE.Shape();
    endplateShape.moveTo(-0.032, -0.038);
    endplateShape.lineTo(0.036, -0.018);
    endplateShape.lineTo(0.028, 0.024);
    endplateShape.lineTo(-0.026, 0.014);
    endplateShape.closePath();

    const fShape = new THREE.Shape();
    fShape.moveTo(-0.37, -0.04);
    fShape.lineTo(0.36, 0.15);
    fShape.lineTo(0.37, 0.21);
    fShape.lineTo(-0.35, 0.05);
    fShape.closePath();
    chassisFrameGeo = new THREE.ExtrudeGeometry(fShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    chassisFrameGeo.center();
    chassisFrameGeo.rotateY(-Math.PI / 2);

    swingShape = new THREE.Shape();
    swingShape.moveTo(-0.34, -0.030);
    swingShape.lineTo(0.28, -0.048);
    swingShape.lineTo(0.32, 0.054);
    swingShape.lineTo(-0.10, 0.072);
    swingShape.lineTo(-0.34, 0.040);
    swingShape.closePath();

    swCoverShape = new THREE.Shape();
    swCoverShape.moveTo(-0.24, -0.024);
    swCoverShape.lineTo(0.20, -0.038);
    swCoverShape.lineTo(0.22, 0.042);
    swCoverShape.lineTo(-0.10, 0.058);
    swCoverShape.lineTo(-0.24, 0.030);
    swCoverShape.closePath();

    tailStations = [
      { z: -0.96, yCenter: 0.900, halfWidth: 0.050, halfHeight: 0.040, topPinch: 0.70, botPinch: 0.66 },
      { z: -0.84, yCenter: 0.878, halfWidth: 0.074, halfHeight: 0.053, topPinch: 0.73, botPinch: 0.67 },
      { z: -0.72, yCenter: 0.855, halfWidth: 0.092, halfHeight: 0.064, topPinch: 0.76, botPinch: 0.68 },
      { z: -0.59, yCenter: 0.830, halfWidth: 0.108, halfHeight: 0.073, topPinch: 0.78, botPinch: 0.70 },
      { z: -0.47, yCenter: 0.805, halfWidth: 0.116, halfHeight: 0.078, topPinch: 0.80, botPinch: 0.72 },
      { z: -0.26, yCenter: 0.77, halfWidth: 0.112, halfHeight: 0.070, topPinch: 0.84, botPinch: 0.80 },
    ];
    finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.115, 0.012);
    finShape.lineTo(0.125, 0.066);
    finShape.lineTo(0.025, 0.054);
    finShape.closePath();

    windscreenStations = [
      { z: 0.44, yCenter: 0.892, halfWidth: 0.124, halfHeight: 0.064, topPinch: 0.60, botPinch: 1.0 },
      { z: 0.54, yCenter: 0.888, halfWidth: 0.117, halfHeight: 0.070, topPinch: 0.59, botPinch: 1.0 },
      { z: 0.64, yCenter: 0.874, halfWidth: 0.108, halfHeight: 0.072, topPinch: 0.58, botPinch: 1.0 },
      { z: 0.74, yCenter: 0.830, halfWidth: 0.094, halfHeight: 0.061, topPinch: 0.59, botPinch: 1.0 },
      { z: 0.82, yCenter: 0.778, halfWidth: 0.082, halfHeight: 0.047, topPinch: 0.60, botPinch: 1.0 },
    ];
    exhaustPlacement = {
      pipePos: [-0.15, 0.40, -0.46],
      canPos: [-0.155, 0.48, -0.70],
      borePos: [-0.155, 0.52, -0.84],
      lowerCanPos: [-0.155, 0.31, -0.60],
      showLowerCan: true,
      canScale: [0.95, 0.95, 0.98],
      pipeRotX: Math.PI / 2 + 0.18,
      canRotX: Math.PI / 2 + 0.24,
    };
  } else if (m === 'Yamaha') {
    // Yamaha YZR-M1 V4: curved oval M1 mouth, compact ducted wings, high fairing cutaway exposing thick silver Deltabox beam
    fairingStations = [
      { z: 0.02, yCenter: 0.555, halfWidth: 0.132, halfHeight: 0.238, topPinch: 0.74, botPinch: 0.78 },
      { z: 0.13, yCenter: 0.57, halfWidth: 0.160, halfHeight: 0.246, topPinch: 0.75, botPinch: 0.76 },
      { z: 0.24, yCenter: 0.585, halfWidth: 0.184, halfHeight: 0.252, topPinch: 0.76, botPinch: 0.74 },
      { z: 0.36, yCenter: 0.60, halfWidth: 0.200, halfHeight: 0.248, topPinch: 0.77, botPinch: 0.73 },
      { z: 0.48, yCenter: 0.618, halfWidth: 0.208, halfHeight: 0.220, topPinch: 0.78, botPinch: 0.72 },
      { z: 0.60, yCenter: 0.628, halfWidth: 0.190, halfHeight: 0.192, topPinch: 0.76, botPinch: 0.72 },
      { z: 0.70, yCenter: 0.636, halfWidth: 0.166, halfHeight: 0.166, topPinch: 0.72, botPinch: 0.74 },
      { z: 0.78, yCenter: 0.638, halfWidth: 0.140, halfHeight: 0.168, topPinch: 0.69, botPinch: 0.79 },
      { z: 0.84, yCenter: 0.636, halfWidth: 0.116, halfHeight: 0.136, topPinch: 0.66, botPinch: 0.85 },
      { z: 0.90, yCenter: 0.628, halfWidth: 0.088, halfHeight: 0.102, topPinch: 0.68, botPinch: 0.90 },
      { z: 0.95, yCenter: 0.620, halfWidth: 0.062, halfHeight: 0.070, topPinch: 0.72, botPinch: 0.94 },
    ];
    intakeShape = new THREE.Shape();
    intakeShape.absellipse(0, 0, 0.056, 0.025, 0, Math.PI * 2, false, 0);

    wingTopPts = [
      [0, 0.01],
      [0.240, -0.026],
      [0.255, -0.108],
      [0.02, -0.086],
    ];
    wingLowPts = [
      [0, 0],
      [0.215, -0.020],
      [0.228, -0.082],
      [0.02, -0.064],
    ];
    // Slimmer, swept vertical duct fence
    endplateShape = new THREE.Shape();
    endplateShape.moveTo(-0.034, -0.048);
    endplateShape.lineTo(0.036, -0.042);
    endplateShape.lineTo(0.032, 0.028);
    endplateShape.lineTo(-0.030, 0.024);
    endplateShape.closePath();

    // Thick iconic silver Deltabox twin-spar aluminum beam
    const fShape = new THREE.Shape();
    fShape.moveTo(-0.39, -0.055);
    fShape.lineTo(0.36, 0.135);
    fShape.lineTo(0.38, 0.235);
    fShape.lineTo(-0.36, 0.075);
    fShape.closePath();
    chassisFrameGeo = new THREE.ExtrudeGeometry(fShape, {
      depth: 0.044,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.007,
      bevelSegments: 2,
    });
    chassisFrameGeo.center();
    chassisFrameGeo.rotateY(-Math.PI / 2);

    swingShape = new THREE.Shape();
    swingShape.moveTo(-0.34, -0.026);
    swingShape.lineTo(0.28, -0.046);
    swingShape.lineTo(0.32, 0.068);
    swingShape.lineTo(-0.06, 0.088);
    swingShape.lineTo(-0.34, 0.044);
    swingShape.closePath();

    swCoverShape = new THREE.Shape();
    swCoverShape.moveTo(-0.22, -0.022);
    swCoverShape.lineTo(0.20, -0.036);
    swCoverShape.lineTo(0.22, 0.050);
    swCoverShape.lineTo(-0.06, 0.064);
    swCoverShape.lineTo(-0.22, 0.032);
    swCoverShape.closePath();

    tailStations = [
      { z: -0.96, yCenter: 0.895, halfWidth: 0.054, halfHeight: 0.040, topPinch: 0.74, botPinch: 0.68 },
      { z: -0.84, yCenter: 0.876, halfWidth: 0.076, halfHeight: 0.053, topPinch: 0.76, botPinch: 0.69 },
      { z: -0.72, yCenter: 0.855, halfWidth: 0.094, halfHeight: 0.064, topPinch: 0.78, botPinch: 0.70 },
      { z: -0.59, yCenter: 0.830, halfWidth: 0.110, halfHeight: 0.074, topPinch: 0.80, botPinch: 0.71 },
      { z: -0.47, yCenter: 0.805, halfWidth: 0.118, halfHeight: 0.080, topPinch: 0.82, botPinch: 0.72 },
      { z: -0.26, yCenter: 0.77, halfWidth: 0.114, halfHeight: 0.070, topPinch: 0.86, botPinch: 0.80 },
    ];
    finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.11, 0.012);
    finShape.lineTo(0.12, 0.058);
    finShape.lineTo(0.02, 0.046);
    finShape.closePath();

    windscreenStations = [
      { z: 0.44, yCenter: 0.896, halfWidth: 0.128, halfHeight: 0.066, topPinch: 0.64, botPinch: 1.0 },
      { z: 0.54, yCenter: 0.892, halfWidth: 0.121, halfHeight: 0.074, topPinch: 0.62, botPinch: 1.0 },
      { z: 0.64, yCenter: 0.878, halfWidth: 0.112, halfHeight: 0.076, topPinch: 0.60, botPinch: 1.0 },
      { z: 0.74, yCenter: 0.832, halfWidth: 0.098, halfHeight: 0.064, topPinch: 0.61, botPinch: 1.0 },
      { z: 0.82, yCenter: 0.780, halfWidth: 0.086, halfHeight: 0.050, topPinch: 0.62, botPinch: 1.0 },
    ];
    exhaustPlacement = {
      pipePos: [-0.155, 0.36, -0.44],
      canPos: [-0.165, 0.42, -0.66],
      borePos: [-0.165, 0.46, -0.80],
      lowerCanPos: [-0.145, 0.255, -0.42],
      showLowerCan: false,
      canScale: [1.05, 1.05, 0.82],
      pipeRotX: Math.PI / 2 + 0.14,
      canRotX: Math.PI / 2 + 0.18,
    };
  } else {
    // Ducati Desmosedici GP26 (sharp wedge nose + biplane wings + full-height side fairing flowing to bellypan)
    fairingStations = [
      { z: 0.02, yCenter: 0.57, halfWidth: 0.140, halfHeight: 0.256, topPinch: 0.72, botPinch: 0.76 },
      { z: 0.13, yCenter: 0.58, halfWidth: 0.170, halfHeight: 0.262, topPinch: 0.73, botPinch: 0.74 },
      { z: 0.24, yCenter: 0.59, halfWidth: 0.194, halfHeight: 0.264, topPinch: 0.74, botPinch: 0.72 },
      { z: 0.36, yCenter: 0.60, halfWidth: 0.210, halfHeight: 0.252, topPinch: 0.75, botPinch: 0.70 },
      { z: 0.48, yCenter: 0.616, halfWidth: 0.216, halfHeight: 0.222, topPinch: 0.76, botPinch: 0.69 },
      { z: 0.60, yCenter: 0.628, halfWidth: 0.196, halfHeight: 0.192, topPinch: 0.74, botPinch: 0.70 },
      { z: 0.70, yCenter: 0.636, halfWidth: 0.170, halfHeight: 0.166, topPinch: 0.69, botPinch: 0.74 },
      { z: 0.78, yCenter: 0.638, halfWidth: 0.144, halfHeight: 0.172, topPinch: 0.66, botPinch: 0.80 },
      { z: 0.84, yCenter: 0.636, halfWidth: 0.120, halfHeight: 0.140, topPinch: 0.63, botPinch: 0.86 },
      { z: 0.90, yCenter: 0.628, halfWidth: 0.092, halfHeight: 0.104, topPinch: 0.64, botPinch: 0.90 },
      { z: 0.95, yCenter: 0.620, halfWidth: 0.064, halfHeight: 0.070, topPinch: 0.68, botPinch: 0.94 },
    ];
    intakeShape = new THREE.Shape();
    intakeShape.moveTo(-0.064, -0.020);
    intakeShape.lineTo(0.064, -0.020);
    intakeShape.lineTo(0.046, 0.026);
    intakeShape.lineTo(-0.046, 0.026);
    intakeShape.closePath();

    wingTopPts = [
      [0, 0.01],
      [0.245, -0.042],
      [0.265, -0.118],
      [0.025, -0.078],
    ];
    wingLowPts = [
      [0, 0],
      [0.195, -0.032],
      [0.210, -0.088],
      [0.022, -0.058],
    ];
    endplateShape = new THREE.Shape();
    endplateShape.moveTo(-0.036, -0.044);
    endplateShape.lineTo(0.040, -0.020);
    endplateShape.lineTo(0.032, 0.028);
    endplateShape.lineTo(-0.030, 0.016);
    endplateShape.closePath();

    const fShape = new THREE.Shape();
    fShape.moveTo(-0.38, -0.05);
    fShape.lineTo(0.36, 0.14);
    fShape.lineTo(0.38, 0.22);
    fShape.lineTo(-0.36, 0.06);
    fShape.closePath();
    chassisFrameGeo = new THREE.ExtrudeGeometry(fShape, {
      depth: 0.035,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    chassisFrameGeo.center();
    chassisFrameGeo.rotateY(-Math.PI / 2);

    swingShape = new THREE.Shape();
    swingShape.moveTo(-0.34, -0.032);
    swingShape.lineTo(0.28, -0.052);
    swingShape.lineTo(0.32, 0.058);
    swingShape.lineTo(-0.08, 0.078);
    swingShape.lineTo(-0.34, 0.042);
    swingShape.closePath();

    swCoverShape = new THREE.Shape();
    swCoverShape.moveTo(-0.26, -0.026);
    swCoverShape.lineTo(0.22, -0.042);
    swCoverShape.lineTo(0.25, 0.045);
    swCoverShape.lineTo(-0.08, 0.062);
    swCoverShape.lineTo(-0.26, 0.032);
    swCoverShape.closePath();

    tailStations = [
      { z: -0.98, yCenter: 0.910, halfWidth: 0.056, halfHeight: 0.044, topPinch: 0.72, botPinch: 0.65 },
      { z: -0.86, yCenter: 0.886, halfWidth: 0.080, halfHeight: 0.057, topPinch: 0.75, botPinch: 0.67 },
      { z: -0.74, yCenter: 0.86, halfWidth: 0.098, halfHeight: 0.068, topPinch: 0.78, botPinch: 0.68 },
      { z: -0.61, yCenter: 0.834, halfWidth: 0.114, halfHeight: 0.078, topPinch: 0.80, botPinch: 0.70 },
      { z: -0.48, yCenter: 0.81, halfWidth: 0.124, halfHeight: 0.084, topPinch: 0.82, botPinch: 0.72 },
      { z: -0.26, yCenter: 0.77, halfWidth: 0.118, halfHeight: 0.072, topPinch: 0.85, botPinch: 0.80 },
    ];
    finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.145, 0.015);
    finShape.lineTo(0.16, 0.118);
    finShape.lineTo(0.035, 0.088);
    finShape.closePath();

    windscreenStations = [
      { z: 0.44, yCenter: 0.896, halfWidth: 0.128, halfHeight: 0.066, topPinch: 0.62, botPinch: 1.0 },
      { z: 0.54, yCenter: 0.892, halfWidth: 0.121, halfHeight: 0.072, topPinch: 0.60, botPinch: 1.0 },
      { z: 0.64, yCenter: 0.878, halfWidth: 0.112, halfHeight: 0.074, topPinch: 0.58, botPinch: 1.0 },
      { z: 0.74, yCenter: 0.832, halfWidth: 0.098, halfHeight: 0.062, topPinch: 0.59, botPinch: 1.0 },
      { z: 0.82, yCenter: 0.780, halfWidth: 0.085, halfHeight: 0.048, topPinch: 0.60, botPinch: 1.0 },
    ];
    exhaustPlacement = {
      pipePos: [-0.12, 0.46, -0.50],
      canPos: [-0.082, 0.72, -0.78],
      borePos: [-0.082, 0.77, -0.92],
      lowerCanPos: [-0.145, 0.255, -0.42],
      showLowerCan: true,
      canScale: [1.0, 1.0, 1.0],
      pipeRotX: Math.PI / 2 + 0.22,
      canRotX: Math.PI / 2 + 0.28,
    };
  }

  const fairingGeo = createSplitAtlasLoftGeometry(
    fairingStations,
    LIVERY_ATLAS.leftSide,
    LIVERY_ATLAS.rightSide,
    LIVERY_ATLAS.frontNose,
    8,
    18
  );

  const airIntakeGeo = new THREE.ExtrudeGeometry(intakeShape, {
    depth: 0.034,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  airIntakeGeo.center();

  const topWings = makeWingletPair(wingTopPts, 0.011, LIVERY_ATLAS.wingTop);
  const lowWings = makeWingletPair(wingLowPts, 0.009, null);

  const epRaw = new THREE.ExtrudeGeometry(endplateShape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  epRaw.center();
  epRaw.rotateY(-Math.PI / 2);
  const wingletEndplateGeo = remapExtrudeToAtlasRect(epRaw, LIVERY_ATLAS.wingEndplate, 'side_upright');
  epRaw.dispose();

  const sidepodGeo = createSidepodAeroDuctGeometry(m);

  const swingarmGeo = new THREE.ExtrudeGeometry(swingShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  swingarmGeo.center();
  swingarmGeo.rotateY(-Math.PI / 2);

  const swRaw = new THREE.ExtrudeGeometry(swCoverShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
  });
  swRaw.center();
  swRaw.rotateY(-Math.PI / 2);
  const swingarmCoverGeo = remapExtrudeToAtlasRect(swRaw, LIVERY_ATLAS.swingarm, 'side_upright');
  swRaw.dispose();

  const tailGeo = createSplitTailGeometry(tailStations);

  const finRaw = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.012,
    bevelEnabled: false,
  });
  finRaw.center();
  finRaw.rotateY(-Math.PI / 2);
  const tailFinGeo = remapExtrudeToAtlasRect(finRaw, LIVERY_ATLAS.tailFin, 'side_upright');
  finRaw.dispose();

  const windscreenGeo = createLoftedBodyGeometry(windscreenStations, 22);

  return {
    fairingGeo,
    airIntakeGeo,
    wingletTopGeoL: topWings.left,
    wingletTopGeoR: topWings.right,
    wingletLowGeoL: lowWings.left,
    wingletLowGeoR: lowWings.right,
    wingletEndplateGeo,
    sidepodGeo,
    chassisFrameGeo,
    swingarmGeo,
    swingarmCoverGeo,
    tailGeo,
    tailFinGeo,
    windscreenGeo,
    exhaustPlacement,
    dispose: () => {
      fairingGeo.dispose();
      airIntakeGeo.dispose();
      topWings.left.dispose();
      topWings.right.dispose();
      lowWings.left.dispose();
      lowWings.right.dispose();
      wingletEndplateGeo.dispose();
      sidepodGeo.dispose();
      chassisFrameGeo.dispose();
      swingarmGeo.dispose();
      swingarmCoverGeo.dispose();
      tailGeo.dispose();
      tailFinGeo.dispose();
      windscreenGeo.dispose();
    },
  };
}

export function createSharedBikeGeometries(): SharedBikeGeometries {
  const byManufacturer: Record<ManufacturerId, ManufacturerGeometrySet> = {
    Ducati: makeManufacturerGeometrySet('Ducati'),
    Aprilia: makeManufacturerGeometrySet('Aprilia'),
    KTM: makeManufacturerGeometrySet('KTM'),
    Honda: makeManufacturerGeometrySet('Honda'),
    Yamaha: makeManufacturerGeometrySet('Yamaha'),
  };

  // 1. Realistic 17-inch MotoGP Michelin slick tires (front 120/70, wide rear 200/65)
  const frontTireGeo = createSlickTireGeometry(0.305, 0.212, 0.064);
  const rearTireGeo = createSlickTireGeometry(0.322, 0.215, 0.108);

  const rimGeo = new THREE.CylinderGeometry(0.214, 0.214, 0.11, 28, 1, true);
  rimGeo.rotateZ(Math.PI / 2);

  // Side-facing forged rim lip ring showing MICHELIN / marchesini wheel rim decals
  const rimLipRingGeo = new THREE.RingGeometry(0.184, 0.216, 32);
  rimLipRingGeo.rotateY(Math.PI / 2);

  const rimStripeGeo = new THREE.TorusGeometry(0.213, 0.0085, 6, 32);
  rimStripeGeo.rotateY(Math.PI / 2);

  const ySpokeGeo = new THREE.CylinderGeometry(0.0085, 0.012, 0.205, 6);
  const hubGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.135, 16);
  hubGeo.rotateZ(Math.PI / 2);

  const axleNutGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.165, 12);
  axleNutGeo.rotateZ(Math.PI / 2);

  const brakeDiscGeo = new THREE.CylinderGeometry(0.168, 0.168, 0.014, 28);
  brakeDiscGeo.rotateZ(Math.PI / 2);

  // Sculpted radial-mount Brembo GP4 nickel/silver monobloc caliper + red Brembo logo plate
  const calShape = new THREE.Shape();
  calShape.moveTo(-0.024, -0.044);
  calShape.lineTo(0.022, -0.038);
  calShape.lineTo(0.034, 0.0);
  calShape.lineTo(0.020, 0.040);
  calShape.lineTo(-0.024, 0.044);
  calShape.closePath();
  const caliperGeo = new THREE.ExtrudeGeometry(calShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  caliperGeo.center();
  const caliperBadgeGeo = new THREE.BoxGeometry(0.006, 0.024, 0.012);

  const ductShape = new THREE.Shape();
  ductShape.moveTo(0, -0.055);
  ductShape.lineTo(0.135, -0.036);
  ductShape.lineTo(0.155, 0.048);
  ductShape.lineTo(0.015, 0.058);
  ductShape.closePath();
  const brakeDuctGeo = new THREE.ExtrudeGeometry(ductShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  brakeDuctGeo.center();
  brakeDuctGeo.rotateY(-Math.PI / 2);

  // Sculpted crescent carbon front brake-cooling wheel covers hugging front disc (matching Ducati & Aprilia 2026)
  const fcShape = new THREE.Shape();
  fcShape.moveTo(-0.024, -0.135);
  fcShape.lineTo(0.068, -0.105);
  fcShape.lineTo(0.118, 0.005);
  fcShape.lineTo(0.088, 0.115);
  fcShape.lineTo(0.014, 0.138);
  fcShape.lineTo(-0.010, 0.062);
  fcShape.lineTo(0.022, 0.004);
  fcShape.lineTo(-0.018, -0.068);
  fcShape.closePath();
  const forkCoverGeo = new THREE.ExtrudeGeometry(fcShape, {
    depth: 0.015,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  forkCoverGeo.center();
  forkCoverGeo.rotateY(-Math.PI / 2);

  // Painted/Carbon front mudguard mapped cleanly into LIVERY_ATLAS.frontFender
  const frontFenderGeo = createFrontFenderGeometry();

  // Ohlins USD front forks + preload top caps + CNC triple clamp + stem nut + TFT dash + controls
  const forkOuterGeo = new THREE.CylinderGeometry(0.026, 0.024, 0.44, 12);
  const forkInnerGeo = new THREE.CylinderGeometry(0.019, 0.019, 0.36, 12);
  const forkCapGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.022, 14);

  const clampShape = new THREE.Shape();
  clampShape.moveTo(-0.125, -0.034);
  clampShape.lineTo(0.125, -0.034);
  clampShape.lineTo(0.108, 0.034);
  clampShape.lineTo(-0.108, 0.034);
  clampShape.closePath();
  const tripleClampGeo = new THREE.ExtrudeGeometry(clampShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
  });
  tripleClampGeo.center();
  tripleClampGeo.rotateX(Math.PI / 2);

  const stemNutGeo = new THREE.CylinderGeometry(0.019, 0.021, 0.028, 12);

  const dashGeo = new THREE.PlaneGeometry(0.128, 0.066);
  const dashCowlGeo = new THREE.BoxGeometry(0.142, 0.078, 0.018);

  const handlebarGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.24, 10);
  handlebarGeo.rotateZ(Math.PI / 2);
  const gripGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.11, 10);
  gripGeo.rotateZ(Math.PI / 2);

  const switchPodGeo = new THREE.BoxGeometry(0.044, 0.042, 0.036);
  const switchBtnGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 8);
  switchBtnGeo.rotateX(Math.PI / 2);

  const reservoirGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.028, 12);

  const levShape = new THREE.Shape();
  levShape.moveTo(0, 0);
  levShape.lineTo(0.105, 0.022);
  levShape.lineTo(0.105, 0.030);
  levShape.lineTo(0, 0.012);
  levShape.closePath();
  const leverGeo = new THREE.ExtrudeGeometry(levShape, { depth: 0.006, bevelEnabled: false });
  leverGeo.rotateX(Math.PI / 2);

  const guardShape = new THREE.Shape();
  guardShape.moveTo(0, 0);
  guardShape.lineTo(0.02, 0.095);
  guardShape.lineTo(-0.04, 0.115);
  guardShape.lineTo(-0.055, 0.10);
  guardShape.lineTo(0.004, 0.082);
  guardShape.lineTo(-0.01, 0);
  guardShape.closePath();
  const leverGuardGeo = new THREE.ExtrudeGeometry(guardShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  leverGuardGeo.rotateX(Math.PI / 2);

  // Under-swingarm carbon aero spoon + rear hugger + Ohlins shock
  const spoonShape = new THREE.Shape();
  spoonShape.moveTo(-0.14, 0.02);
  spoonShape.lineTo(0.08, -0.035);
  spoonShape.lineTo(0.11, -0.015);
  spoonShape.lineTo(-0.09, 0.042);
  spoonShape.closePath();
  const swingarmSpoonGeo = new THREE.ExtrudeGeometry(spoonShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  swingarmSpoonGeo.center();
  swingarmSpoonGeo.rotateY(-Math.PI / 2);

  const huggerGeo = new THREE.CylinderGeometry(0.345, 0.345, 0.21, 18, 1, true, -0.3, Math.PI * 0.55);
  huggerGeo.rotateZ(Math.PI / 2);

  const shockSpringGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.22, 12);
  const shockReservoirGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.11, 10);

  // Drivetrain: CNC 6-bolt rear sprocket + realistic dual-run gold D.I.D roller chain + rear wrap
  const sprocketGeo = new THREE.CylinderGeometry(0.118, 0.118, 0.014, 28);
  sprocketGeo.rotateZ(Math.PI / 2);

  const chainParts: THREE.BufferGeometry[] = [];
  const makeChainRun = (z0: number, y0: number, z1: number, y1: number) => {
    const dz = z1 - z0;
    const dy = y1 - y0;
    const len = Math.hypot(dz, dy);
    const box = new THREE.BoxGeometry(0.015, 0.014, len).toNonIndexed();
    const pitch = Math.atan2(-dy, dz);
    const rotM = new THREE.Matrix4().makeRotationX(pitch);
    const posM = new THREE.Matrix4().makeTranslation(0, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    box.applyMatrix4(rotM).applyMatrix4(posM);
    if (!box.attributes.uv2 && box.attributes.uv) box.setAttribute('uv2', box.attributes.uv.clone());
    return box;
  };
  chainParts.push(makeChainRun(-0.72, 0.438, -0.14, 0.415)); // Top tension chain run
  chainParts.push(makeChainRun(-0.72, 0.206, -0.14, 0.328)); // Bottom return chain run
  const rearWrap = new THREE.TorusGeometry(0.118, 0.0085, 6, 18, Math.PI).toNonIndexed();
  rearWrap.rotateY(Math.PI / 2);
  rearWrap.rotateX(-Math.PI / 2);
  rearWrap.translate(0, 0.322, -0.72);
  if (!rearWrap.attributes.uv2 && rearWrap.attributes.uv) {
    rearWrap.setAttribute('uv2', rearWrap.attributes.uv.clone());
  }
  chainParts.push(rearWrap);
  const chainGeo = BufferGeometryUtils.mergeGeometries(chainParts, false)!;
  chainParts.forEach((p) => p.dispose());

  const axleBlockGeo = new THREE.BoxGeometry(0.038, 0.062, 0.092);
  const spoolGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.034, 12);
  spoolGeo.rotateZ(Math.PI / 2);

  // V4 engine block + silver dry clutch cover + billet rearset footpegs + curved radiator
  const engShape = new THREE.Shape();
  engShape.moveTo(-0.17, -0.11);
  engShape.lineTo(0.15, -0.10);
  engShape.lineTo(0.18, 0.07);
  engShape.lineTo(0.04, 0.13);
  engShape.lineTo(-0.15, 0.11);
  engShape.closePath();
  const engineBlockGeo = new THREE.ExtrudeGeometry(engShape, {
    depth: 0.19,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  engineBlockGeo.center();
  engineBlockGeo.rotateY(-Math.PI / 2);

  const clutchCoverGeo = new THREE.CylinderGeometry(0.072, 0.076, 0.024, 18);
  clutchCoverGeo.rotateZ(Math.PI / 2);

  const rearsetShape = new THREE.Shape();
  rearsetShape.moveTo(-0.07, -0.05);
  rearsetShape.lineTo(0.07, -0.03);
  rearsetShape.lineTo(0.05, 0.06);
  rearsetShape.lineTo(-0.05, 0.04);
  rearsetShape.closePath();
  const rearsetGeo = new THREE.ExtrudeGeometry(rearsetShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  rearsetGeo.center();
  rearsetGeo.rotateY(-Math.PI / 2);

  const footpegGeo = new THREE.CylinderGeometry(0.010, 0.010, 0.068, 8);
  footpegGeo.rotateZ(Math.PI / 2);

  // Exposed honeycomb MotoGP upper coolant radiator + lower oil-cooler matrix framed behind front wheel
  const radShape = new THREE.Shape();
  radShape.moveTo(-0.156, -0.162);
  radShape.lineTo(0.156, -0.162);
  radShape.lineTo(0.178, 0.120);
  radShape.lineTo(-0.178, 0.120);
  radShape.closePath();
  const radiatorGeo = new THREE.ExtrudeGeometry(radShape, { depth: 0.044, bevelEnabled: false });
  radiatorGeo.center();

  // Lower Belly Pan integrated flush up into lower side fairing while leaving front radiator face exposed
  const bellyPanGeo = createSplitAtlasLoftGeometry(
    [
      { z: -0.44, yCenter: 0.275, halfWidth: 0.102, halfHeight: 0.078, topPinch: 1.12, botPinch: 0.68 },
      { z: -0.10, yCenter: 0.275, halfWidth: 0.146, halfHeight: 0.102, topPinch: 1.12, botPinch: 0.68 },
      { z: 0.28, yCenter: 0.285, halfWidth: 0.142, halfHeight: 0.100, topPinch: 1.10, botPinch: 0.66 },
      { z: 0.52, yCenter: 0.308, halfWidth: 0.102, halfHeight: 0.076, topPinch: 1.08, botPinch: 0.64 },
    ],
    LIVERY_ATLAS.leftBelly,
    LIVERY_ATLAS.rightBelly,
    null,
    4,
    12
  );

  // Under-seat carbon subframe structural cowl (eliminates see-through waist gap)
  const subframeGeo = createLoftedBodyGeometry(
    [
      { z: -0.58, yCenter: 0.74, halfWidth: 0.090, halfHeight: 0.068, topPinch: 0.85, botPinch: 0.78 },
      { z: -0.35, yCenter: 0.68, halfWidth: 0.102, halfHeight: 0.088, topPinch: 0.88, botPinch: 0.80 },
      { z: -0.12, yCenter: 0.66, halfWidth: 0.106, halfHeight: 0.092, topPinch: 0.90, botPinch: 0.82 },
    ],
    12
  );

  // Sculpted Fuel Tank mapped to LIVERY_ATLAS.fuelTank + flush silver CNC fuel cap
  const tankGeo = createTankAtlasGeometry([
    { z: -0.26, yCenter: 0.77, halfWidth: 0.112, halfHeight: 0.068, topPinch: 0.85, botPinch: 0.9 },
    { z: -0.06, yCenter: 0.83, halfWidth: 0.148, halfHeight: 0.096, topPinch: 0.82, botPinch: 0.85 },
    { z: 0.16, yCenter: 0.86, halfWidth: 0.168, halfHeight: 0.106, topPinch: 0.78, botPinch: 0.82 },
    { z: 0.34, yCenter: 0.85, halfWidth: 0.144, halfHeight: 0.09, topPinch: 0.75, botPinch: 0.85 },
  ]);
  const fuelCapRingGeo = new THREE.CylinderGeometry(0.052, 0.056, 0.012, 20);
  const fuelCapInnerGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.015, 16);

  // Sculpted racing Alcantara saddle + raised bum-stop pad
  const seatGeo = createLoftedBodyGeometry(
    [
      { z: -0.54, yCenter: 0.835, halfWidth: 0.092, halfHeight: 0.048, topPinch: 0.78, botPinch: 0.95 },
      { z: -0.37, yCenter: 0.785, halfWidth: 0.106, halfHeight: 0.026, topPinch: 0.85, botPinch: 0.95 },
      { z: -0.21, yCenter: 0.790, halfWidth: 0.092, halfHeight: 0.024, topPinch: 0.82, botPinch: 0.95 },
    ],
    14
  );

  const blShape = new THREE.Shape();
  blShape.moveTo(-0.022, -0.018);
  blShape.lineTo(0.022, -0.018);
  blShape.lineTo(0.016, 0.022);
  blShape.lineTo(-0.016, 0.022);
  blShape.closePath();
  const brakeLightGeo = new THREE.ExtrudeGeometry(blShape, { depth: 0.018, bevelEnabled: false });
  brakeLightGeo.center();
  const brakeLightLedGeo = new THREE.BoxGeometry(0.010, 0.028, 0.008);

  const exhaustPipeGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.42, 12);
  const exhaustCanGeo = new THREE.CylinderGeometry(0.034, 0.044, 0.30, 16);
  const exhaustLowerCanGeo = new THREE.CylinderGeometry(0.030, 0.038, 0.22, 14);
  const exhaustBoreGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.03, 14);

  // Perforated carbon/titanium exhaust heatshield mapped cleanly to LIVERY_ATLAS.exhaustShield + heat-tinted weld collar
  const exShieldShape = new THREE.Shape();
  exShieldShape.moveTo(-0.135, -0.026);
  exShieldShape.lineTo(0.115, -0.042);
  exShieldShape.lineTo(0.132, 0.034);
  exShieldShape.lineTo(-0.095, 0.048);
  exShieldShape.closePath();
  const exShieldRaw = new THREE.ExtrudeGeometry(exShieldShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  exShieldRaw.center();
  exShieldRaw.rotateY(-Math.PI / 2);
  const exhaustShieldGeo = remapExtrudeToAtlasRect(exShieldRaw, LIVERY_ATLAS.exhaustShield, 'side_upright');
  exShieldRaw.dispose();
  const exhaustCollarGeo = new THREE.CylinderGeometry(0.039, 0.034, 0.048, 16);

  // Showroom tubular steel rear paddock stand
  const standTubeGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.56, 10);
  const standCrossGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.36, 10);
  standCrossGeo.rotateZ(Math.PI / 2);
  const standWheelGeo = new THREE.CylinderGeometry(0.040, 0.040, 0.022, 14);
  standWheelGeo.rotateZ(Math.PI / 2);

  // === HUMAN-QUALITY ANATOMICAL MOTOGP RIDER ===
  const riderPelvisGeo = createLoftedBodyGeometry(
    [
      { z: -0.105, yCenter: 0.002, halfWidth: 0.118, halfHeight: 0.078, topPinch: 0.88, botPinch: 0.88 },
      { z: -0.050, yCenter: 0.008, halfWidth: 0.138, halfHeight: 0.090, topPinch: 0.86, botPinch: 0.86 },
      { z: 0.000, yCenter: 0.012, halfWidth: 0.146, halfHeight: 0.094, topPinch: 0.86, botPinch: 0.85 },
      { z: 0.048, yCenter: 0.011, halfWidth: 0.136, halfHeight: 0.088, topPinch: 0.87, botPinch: 0.87 },
      { z: 0.092, yCenter: 0.008, halfWidth: 0.118, halfHeight: 0.078, topPinch: 0.88, botPinch: 0.88 },
    ],
    20
  );

  // 7-station sculpted athletic rider torso (lumbar -> waist -> obliques -> lats/ribcage -> pecs/clavicle -> shoulder slope -> collar)
  const riderTorsoGeo = createLoftedBodyGeometry(
    [
      { z: -0.02, yCenter: 0.002, halfWidth: 0.118, halfHeight: 0.088, topPinch: 0.90, botPinch: 0.90 },
      { z: 0.07, yCenter: 0.010, halfWidth: 0.128, halfHeight: 0.096, topPinch: 0.89, botPinch: 0.88 },
      { z: 0.16, yCenter: 0.022, halfWidth: 0.144, halfHeight: 0.108, topPinch: 0.88, botPinch: 0.86 },
      { z: 0.25, yCenter: 0.034, halfWidth: 0.162, halfHeight: 0.114, topPinch: 0.86, botPinch: 0.84 },
      { z: 0.34, yCenter: 0.042, halfWidth: 0.172, halfHeight: 0.114, topPinch: 0.84, botPinch: 0.84 },
      { z: 0.42, yCenter: 0.042, halfWidth: 0.152, halfHeight: 0.098, topPinch: 0.82, botPinch: 0.86 },
      { z: 0.47, yCenter: 0.036, halfWidth: 0.104, halfHeight: 0.074, topPinch: 0.84, botPinch: 0.88 },
    ],
    24
  );

  const riderHumpGeo = createLoftedBodyGeometry(
    [
      { z: 0.06, yCenter: 0.008, halfWidth: 0.042, halfHeight: 0.026, topPinch: 0.70, botPinch: 1.0 },
      { z: 0.16, yCenter: 0.016, halfWidth: 0.056, halfHeight: 0.036, topPinch: 0.68, botPinch: 1.0 },
      { z: 0.27, yCenter: 0.024, halfWidth: 0.064, halfHeight: 0.042, topPinch: 0.66, botPinch: 1.0 },
      { z: 0.36, yCenter: 0.026, halfWidth: 0.060, halfHeight: 0.038, topPinch: 0.70, botPinch: 1.0 },
      { z: 0.43, yCenter: 0.020, halfWidth: 0.044, halfHeight: 0.028, topPinch: 0.74, botPinch: 1.0 },
    ],
    18
  );

  // Flush anatomical deltoid shoulder sleeve blending torso into upper arm
  const riderShoulderGeo = createLoftedBodyGeometry(
    [
      { z: -0.052, yCenter: 0.002, halfWidth: 0.044, halfHeight: 0.042, topPinch: 0.88, botPinch: 0.88 },
      { z: -0.014, yCenter: 0.004, halfWidth: 0.056, halfHeight: 0.054, topPinch: 0.86, botPinch: 0.88 },
      { z: 0.024, yCenter: 0.002, halfWidth: 0.054, halfHeight: 0.052, topPinch: 0.86, botPinch: 0.88 },
      { z: 0.056, yCenter: -0.004, halfWidth: 0.038, halfHeight: 0.038, topPinch: 0.88, botPinch: 0.90 },
    ],
    16
  );

  const elbowJointGeo = new THREE.SphereGeometry(0.041, 14, 12);
  const kneeJointGeo = new THREE.SphereGeometry(0.052, 14, 12);

  // 7-station sculpted rounded full-face MotoGP helmet
  const riderHelmetGeo = createLoftedBodyGeometry(
    [
      { z: -0.148, yCenter: 0.010, halfWidth: 0.088, halfHeight: 0.088, topPinch: 0.84, botPinch: 0.88 },
      { z: -0.084, yCenter: 0.012, halfWidth: 0.108, halfHeight: 0.112, topPinch: 0.85, botPinch: 0.88 },
      { z: -0.008, yCenter: 0.010, halfWidth: 0.116, halfHeight: 0.120, topPinch: 0.85, botPinch: 0.88 },
      { z: 0.058, yCenter: 0.004, halfWidth: 0.112, halfHeight: 0.116, topPinch: 0.84, botPinch: 0.84 },
      { z: 0.108, yCenter: -0.006, halfWidth: 0.098, halfHeight: 0.106, topPinch: 0.82, botPinch: 0.82 },
      { z: 0.142, yCenter: -0.018, halfWidth: 0.072, halfHeight: 0.082, topPinch: 0.80, botPinch: 0.80 },
      { z: 0.158, yCenter: -0.026, halfWidth: 0.042, halfHeight: 0.050, topPinch: 0.82, botPinch: 0.84 },
    ],
    26
  );

  const chinShape = new THREE.Shape();
  chinShape.moveTo(-0.055, -0.025);
  chinShape.lineTo(0.055, -0.025);
  chinShape.lineTo(0.044, 0.028);
  chinShape.lineTo(-0.044, 0.028);
  chinShape.closePath();
  const riderChinGeo = new THREE.ExtrudeGeometry(chinShape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  riderChinGeo.center();

  const spoilerShape = new THREE.Shape();
  spoilerShape.moveTo(0, 0);
  spoilerShape.lineTo(-0.088, 0.024);
  spoilerShape.lineTo(-0.065, -0.025);
  spoilerShape.lineTo(0, -0.036);
  spoilerShape.closePath();
  const riderSpoilerGeo = new THREE.ExtrudeGeometry(spoilerShape, {
    depth: 0.125,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  riderSpoilerGeo.center();
  riderSpoilerGeo.rotateY(-Math.PI / 2);

  const riderVisorGeo = new THREE.CylinderGeometry(
    0.112,
    0.114,
    0.072,
    26,
    1,
    true,
    -Math.PI * 0.42,
    Math.PI * 0.84
  );

  const riderUpperArmGeo = createTaperedLimbGeometry(0.054, 0.050, 0.041, 0.25);
  const riderForearmGeo = createTaperedLimbGeometry(0.044, 0.042, 0.031, 0.23);

  const elbowShape = new THREE.Shape();
  elbowShape.moveTo(-0.022, -0.018);
  elbowShape.lineTo(0.022, -0.020);
  elbowShape.lineTo(0.026, 0.018);
  elbowShape.lineTo(-0.018, 0.022);
  elbowShape.closePath();
  const elbowSliderGeo = new THREE.ExtrudeGeometry(elbowShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  elbowSliderGeo.center();
  elbowSliderGeo.rotateY(-Math.PI / 2);

  const riderGloveGeo = createRiderGloveGeometry();

  const riderThighGeo = createTaperedLimbGeometry(0.078, 0.070, 0.052, 0.30);
  const riderShinGeo = createTaperedLimbGeometry(0.051, 0.048, 0.035, 0.23);

  const riderBootGeo = createRiderBootGeometry();

  const sliderShape = new THREE.Shape();
  sliderShape.moveTo(-0.036, -0.024);
  sliderShape.lineTo(0.036, -0.028);
  sliderShape.lineTo(0.042, 0.022);
  sliderShape.lineTo(-0.028, 0.032);
  sliderShape.closePath();
  const kneeSliderGeo = new THREE.ExtrudeGeometry(sliderShape, {
    depth: 0.020,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  kneeSliderGeo.center();
  kneeSliderGeo.rotateY(-Math.PI / 2);

  const shadowPlaneGeo = new THREE.PlaneGeometry(1.45, 2.45);
  shadowPlaneGeo.rotateX(-Math.PI / 2);

  return {
    byManufacturer,
    frontTireGeo,
    rearTireGeo,
    rimGeo,
    rimLipRingGeo,
    rimStripeGeo,
    ySpokeGeo,
    hubGeo,
    axleNutGeo,
    brakeDiscGeo,
    caliperGeo,
    caliperBadgeGeo,
    brakeDuctGeo,
    forkCoverGeo,
    frontFenderGeo,
    forkOuterGeo,
    forkInnerGeo,
    forkCapGeo,
    tripleClampGeo,
    stemNutGeo,
    dashGeo,
    dashCowlGeo,
    handlebarGeo,
    gripGeo,
    switchPodGeo,
    switchBtnGeo,
    reservoirGeo,
    leverGeo,
    leverGuardGeo,
    swingarmSpoonGeo,
    huggerGeo,
    shockSpringGeo,
    shockReservoirGeo,
    sprocketGeo,
    chainGeo,
    axleBlockGeo,
    spoolGeo,
    engineBlockGeo,
    clutchCoverGeo,
    rearsetGeo,
    footpegGeo,
    radiatorGeo,
    bellyPanGeo,
    subframeGeo,
    tankGeo,
    fuelCapRingGeo,
    fuelCapInnerGeo,
    seatGeo,
    brakeLightGeo,
    brakeLightLedGeo,
    exhaustPipeGeo,
    exhaustCanGeo,
    exhaustLowerCanGeo,
    exhaustBoreGeo,
    exhaustShieldGeo,
    exhaustCollarGeo,
    standTubeGeo,
    standCrossGeo,
    standWheelGeo,
    riderPelvisGeo,
    riderTorsoGeo,
    riderHumpGeo,
    riderShoulderGeo,
    elbowJointGeo,
    kneeJointGeo,
    riderHelmetGeo,
    riderChinGeo,
    riderSpoilerGeo,
    riderVisorGeo,
    riderUpperArmGeo,
    riderForearmGeo,
    elbowSliderGeo,
    riderGloveGeo,
    riderThighGeo,
    riderShinGeo,
    riderBootGeo,
    kneeSliderGeo,
    shadowPlaneGeo,
    dispose: () => {
      Object.values(byManufacturer).forEach((mSet) => mSet.dispose());
      frontTireGeo.dispose();
      rearTireGeo.dispose();
      rimGeo.dispose();
      rimLipRingGeo.dispose();
      rimStripeGeo.dispose();
      ySpokeGeo.dispose();
      hubGeo.dispose();
      axleNutGeo.dispose();
      brakeDiscGeo.dispose();
      caliperGeo.dispose();
      caliperBadgeGeo.dispose();
      brakeDuctGeo.dispose();
      forkCoverGeo.dispose();
      frontFenderGeo.dispose();
      forkOuterGeo.dispose();
      forkInnerGeo.dispose();
      forkCapGeo.dispose();
      tripleClampGeo.dispose();
      stemNutGeo.dispose();
      dashGeo.dispose();
      dashCowlGeo.dispose();
      handlebarGeo.dispose();
      gripGeo.dispose();
      switchPodGeo.dispose();
      switchBtnGeo.dispose();
      reservoirGeo.dispose();
      leverGeo.dispose();
      leverGuardGeo.dispose();
      swingarmSpoonGeo.dispose();
      huggerGeo.dispose();
      shockSpringGeo.dispose();
      shockReservoirGeo.dispose();
      sprocketGeo.dispose();
      chainGeo.dispose();
      axleBlockGeo.dispose();
      spoolGeo.dispose();
      engineBlockGeo.dispose();
      clutchCoverGeo.dispose();
      rearsetGeo.dispose();
      footpegGeo.dispose();
      radiatorGeo.dispose();
      bellyPanGeo.dispose();
      subframeGeo.dispose();
      tankGeo.dispose();
      fuelCapRingGeo.dispose();
      fuelCapInnerGeo.dispose();
      seatGeo.dispose();
      brakeLightGeo.dispose();
      brakeLightLedGeo.dispose();
      exhaustPipeGeo.dispose();
      exhaustCanGeo.dispose();
      exhaustLowerCanGeo.dispose();
      exhaustBoreGeo.dispose();
      exhaustShieldGeo.dispose();
      exhaustCollarGeo.dispose();
      standTubeGeo.dispose();
      standCrossGeo.dispose();
      standWheelGeo.dispose();
      riderPelvisGeo.dispose();
      riderTorsoGeo.dispose();
      riderHumpGeo.dispose();
      riderShoulderGeo.dispose();
      elbowJointGeo.dispose();
      kneeJointGeo.dispose();
      riderHelmetGeo.dispose();
      riderChinGeo.dispose();
      riderSpoilerGeo.dispose();
      riderVisorGeo.dispose();
      riderUpperArmGeo.dispose();
      riderForearmGeo.dispose();
      elbowSliderGeo.dispose();
      riderGloveGeo.dispose();
      riderThighGeo.dispose();
      riderShinGeo.dispose();
      riderBootGeo.dispose();
      kneeSliderGeo.dispose();
      shadowPlaneGeo.dispose();
    },
  };
}

function applyManufacturerSilhouette(
  rig: BikeInstanceRig,
  team: TeamPalette,
  geos?: SharedBikeGeometries
): void {
  const spec = MANUFACTURER_SPECS[team.manufacturer];

  // Swap per-manufacturer 3D geometry set when manufacturer changes (zero runtime allocation)
  if (geos && rig.currentManufacturer !== team.manufacturer) {
    rig.currentManufacturer = team.manufacturer;
    const mGeo = geos.byManufacturer[team.manufacturer];
    rig.fairing.geometry = mGeo.fairingGeo;
    rig.airIntake.geometry = mGeo.airIntakeGeo;
    rig.wTopL.geometry = mGeo.wingletTopGeoL;
    rig.wTopR.geometry = mGeo.wingletTopGeoR;
    rig.wLowL.geometry = mGeo.wingletLowGeoL;
    rig.wLowR.geometry = mGeo.wingletLowGeoR;
    rig.wEndL.geometry = mGeo.wingletEndplateGeo;
    rig.wEndR.geometry = mGeo.wingletEndplateGeo;
    rig.sidepodL.geometry = mGeo.sidepodGeo;
    rig.sidepodR.geometry = mGeo.sidepodGeo;
    rig.frameL.geometry = mGeo.chassisFrameGeo;
    rig.frameR.geometry = mGeo.chassisFrameGeo;
    rig.swingL.geometry = mGeo.swingarmGeo;
    rig.swingR.geometry = mGeo.swingarmGeo;
    rig.swCoverL.geometry = mGeo.swingarmCoverGeo;
    rig.swCoverR.geometry = mGeo.swingarmCoverGeo;
    rig.tail.geometry = mGeo.tailGeo;
    rig.tailFinL.geometry = mGeo.tailFinGeo;
    rig.tailFinR.geometry = mGeo.tailFinGeo;
    rig.windscreen.geometry = mGeo.windscreenGeo;
  }

  // 1. Frame finish (KTM orange steel trellis vs Yamaha bright silver Deltabox vs Ducati/Aprilia dark vs Honda carbon)
  const frameX =
    team.manufacturer === 'Yamaha' || team.manufacturer === 'KTM' ? 0.125 : 0.102;
  rig.frameL.position.set(frameX, 0.60, 0.04);
  rig.frameR.position.set(-frameX, 0.60, 0.04);

  if (spec.frameFinish === 'steel_trellis_orange') {
    rig.frameMat.color.setHex(0xf97316);
    rig.frameMat.roughness = 0.28;
    rig.frameMat.metalness = 0.44;
  } else if (spec.frameFinish === 'aluminum_silver') {
    rig.frameMat.color.setHex(0xdbe4ee);
    rig.frameMat.roughness = 0.18;
    rig.frameMat.metalness = 0.94;
  } else if (spec.frameFinish === 'carbon_hybrid') {
    rig.frameMat.color.setHex(0x272c35);
    rig.frameMat.roughness = 0.34;
    rig.frameMat.metalness = 0.36;
  } else {
    rig.frameMat.color.setHex(0x2a303a);
    rig.frameMat.roughness = 0.32;
    rig.frameMat.metalness = 0.74;
  }

  // 2. Fairing PBR finish differentiation (matte carbon vs satin metallic vs gloss clearcoat)
  if (team.finishStyle === 'matte_carbon') {
    rig.fairingMat.roughness = 0.42;
    rig.fairingMat.clearcoat = 0.22;
    rig.fairingMat.clearcoatRoughness = 0.22;
  } else if (team.finishStyle === 'satin_metallic') {
    rig.fairingMat.roughness = 0.26;
    rig.fairingMat.clearcoat = 0.68;
    rig.fairingMat.clearcoatRoughness = 0.10;
  } else {
    rig.fairingMat.roughness = 0.16;
    rig.fairingMat.clearcoat = 1.0;
    rig.fairingMat.clearcoatRoughness = 0.045;
  }

  // 3. Front fork carbon aero covers
  rig.forkCoverL.visible = spec.hasForkAeroShroud;
  rig.forkCoverR.visible = spec.hasForkAeroShroud;

  // 4. Aero winglets & sleek wingtip endplates aligned cleanly with winglet chord (never blocking side sponsor)
  const endOffsetX =
    team.manufacturer === 'Aprilia'
      ? 0.435
      : team.manufacturer === 'KTM'
        ? 0.375
        : team.manufacturer === 'Yamaha'
          ? 0.370
          : team.manufacturer === 'Honda'
            ? 0.365
            : 0.375;
  rig.wEndL.position.x = endOffsetX;
  rig.wEndR.position.x = -endOffsetX;

  const showLowerWings =
    spec.wingStyle === 'ducati_biplane' ||
    spec.wingStyle === 'aprilia_wide' ||
    spec.wingStyle === 'ktm_triplane' ||
    spec.wingStyle === 'yamaha_box';
  rig.wLowL.visible = showLowerWings;
  rig.wLowR.visible = showLowerWings;

  // 5. Tail aero fin placement per manufacturer
  if (spec.tailAeroStyle === 'aprilia_high_blades') {
    rig.tailFinL.position.set(0.088, 0.96, -0.78);
    rig.tailFinR.position.set(-0.088, 0.96, -0.78);
    rig.tailFinL.rotation.z = -0.06;
    rig.tailFinR.rotation.z = 0.06;
  } else if (spec.tailAeroStyle === 'stegosaurus_fins') {
    rig.tailFinL.position.set(0.068, 0.935, -0.78);
    rig.tailFinR.position.set(-0.068, 0.935, -0.78);
    rig.tailFinL.rotation.z = -0.18;
    rig.tailFinR.rotation.z = 0.18;
  } else {
    rig.tailFinL.position.set(0.072, 0.915, -0.77);
    rig.tailFinR.position.set(-0.072, 0.915, -0.77);
    rig.tailFinL.rotation.z = -0.14;
    rig.tailFinR.rotation.z = 0.14;
  }

  // 6. Exhaust system routing & proportions + perforated shield + titanium heat collar per manufacturer
  const ex = (geos?.byManufacturer[team.manufacturer] ?? null)?.exhaustPlacement;
  if (ex) {
    rig.exhaustPipe.position.set(...ex.pipePos);
    rig.exhaustPipe.rotation.x = ex.pipeRotX;
    rig.exhaustCan.position.set(...ex.canPos);
    rig.exhaustCan.rotation.x = ex.canRotX;
    rig.exhaustCan.scale.set(...ex.canScale);
    rig.exhaustBore.position.set(...ex.borePos);
    rig.exhaustBore.rotation.x = ex.canRotX;
    rig.exhaustLowerCan.position.set(ex.lowerCanPos[0], ex.lowerCanPos[1] + 0.02, ex.lowerCanPos[2] - 0.04);
    rig.exhaustLowerCan.rotation.x = Math.PI / 2 - 0.14;
    rig.exhaustLowerCan.visible = ex.showLowerCan;
    rig.exhaustCollar.position.set(
      (ex.pipePos[0] + ex.canPos[0]) * 0.5,
      (ex.pipePos[1] + ex.canPos[1]) * 0.5,
      (ex.pipePos[2] + ex.canPos[2]) * 0.5
    );
    rig.exhaustCollar.rotation.x = ex.canRotX;
    rig.exhaustShield.position.set(ex.pipePos[0] - 0.022, 0.315, -0.49);
    rig.exhaustShield.rotation.x = 0.22;
  } else if (spec.exhaustStyle === 'aprilia_high_sc') {
    rig.exhaustPipe.position.set(-0.145, 0.46, -0.48);
    rig.exhaustCan.position.set(-0.15, 0.59, -0.74);
    rig.exhaustBore.position.set(-0.15, 0.64, -0.88);
    rig.exhaustLowerCan.position.set(-0.145, 0.275, -0.46);
    rig.exhaustLowerCan.rotation.x = Math.PI / 2 - 0.14;
    rig.exhaustLowerCan.visible = true;
    rig.exhaustCollar.position.set(-0.148, 0.52, -0.61);
    rig.exhaustShield.position.set(-0.168, 0.315, -0.49);
  } else if (spec.exhaustStyle === 'yamaha_single_right') {
    rig.exhaustPipe.position.set(-0.155, 0.36, -0.44);
    rig.exhaustCan.position.set(-0.165, 0.42, -0.66);
    rig.exhaustBore.position.set(-0.165, 0.46, -0.80);
    rig.exhaustLowerCan.visible = false;
    rig.exhaustCollar.position.set(-0.16, 0.39, -0.55);
    rig.exhaustShield.position.set(-0.178, 0.315, -0.48);
  } else if (spec.exhaustStyle === 'ktm_twin_stacked' || spec.exhaustStyle === 'honda_dual_right') {
    rig.exhaustPipe.position.set(-0.15, 0.40, -0.46);
    rig.exhaustCan.position.set(-0.155, 0.48, -0.70);
    rig.exhaustBore.position.set(-0.155, 0.52, -0.84);
    rig.exhaustLowerCan.position.set(-0.155, 0.31, -0.62);
    rig.exhaustLowerCan.rotation.x = Math.PI / 2 - 0.14;
    rig.exhaustLowerCan.visible = true;
    rig.exhaustCollar.position.set(-0.152, 0.44, -0.58);
    rig.exhaustShield.position.set(-0.174, 0.315, -0.49);
  } else {
    rig.exhaustPipe.position.set(-0.12, 0.46, -0.50);
    rig.exhaustCan.position.set(-0.08, 0.72, -0.78);
    rig.exhaustBore.position.set(-0.08, 0.77, -0.92);
    rig.exhaustLowerCan.position.set(-0.145, 0.275, -0.46);
    rig.exhaustLowerCan.rotation.x = Math.PI / 2 - 0.14;
    rig.exhaustLowerCan.visible = true;
    rig.exhaustCollar.position.set(-0.10, 0.59, -0.64);
    rig.exhaustShield.position.set(-0.166, 0.315, -0.48);
  }
}

export function applyBikeLivery(
  rig: BikeInstanceRig,
  team: TeamPalette,
  textures: ProceduralTextureBundle,
  geos?: SharedBikeGeometries
): void {
  if (rig.currentLiveryId === team.liveryId) return;
  rig.currentLiveryId = team.liveryId;

  const livMap = textures.liveryMaps.get(team.liveryId) ?? null;
  const suitMap = textures.suitMaps.get(team.liveryId) ?? null;
  const helmMap = textures.helmetMaps.get(team.liveryId) ?? null;

  rig.fairingMat.map = livMap;
  rig.fairingMat.color.setHex(0xffffff);
  if (!livMap) {
    rig.fairingMat.color.set(team.primaryHex);
  }
  rig.fairingMat.needsUpdate = true;

  rig.suitMat.map = suitMap;
  rig.suitMat.color.setHex(0xffffff);
  if (!suitMap) {
    rig.suitMat.color.set(team.suitHex);
  }
  rig.suitMat.needsUpdate = true;

  rig.helmetMat.map = helmMap;
  rig.helmetMat.color.setHex(0xffffff);
  if (!helmMap) {
    rig.helmetMat.color.set(team.helmetHex);
  }
  rig.helmetMat.needsUpdate = true;

  rig.accentMat.color.set(team.secondaryHex);
  rig.stripeMat.color.set(team.stripeHex);
  rig.rimStripeMat.color.set(team.rimStripeHex);
  rig.gloveMat.color.set(team.gloveHex);
  rig.bootMat.color.set(team.bootHex);
  applyManufacturerSilhouette(rig, team, geos);
}

export function setBikeLod(rig: BikeInstanceRig, highDetail: boolean): void {
  if (rig.highDetailActive === highDetail) return;
  rig.highDetailActive = highDetail;
  rig.detailGroup.visible = highDetail;
  rig.frontWheelDetail.visible = highDetail;
  rig.rearWheelDetail.visible = highDetail;
}

export function buildBikeInstance(
  geos: SharedBikeGeometries,
  team: TeamPalette,
  textures: ProceduralTextureBundle,
  castShadow: boolean,
  isSoftwareGl = false
): BikeInstanceRig {
  const mGeo = geos.byManufacturer[team.manufacturer];

  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  const detailGroup = new THREE.Group();
  const frontSuspensionGroup = new THREE.Group();
  const rearSuspensionGroup = new THREE.Group();
  const paddockStandGroup = new THREE.Group();
  paddockStandGroup.visible = false;
  root.add(leanPivot, paddockStandGroup);
  leanPivot.add(detailGroup, frontSuspensionGroup, rearSuspensionGroup);

  const tireMat = new THREE.MeshStandardMaterial({
    map: textures.tireMap,
    bumpMap: textures.tireBumpMap,
    bumpScale: 0.009,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.03,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x14171d,
    roughness: 0.24,
    metalness: 0.86,
  });
  const rimDecalMat = new THREE.MeshStandardMaterial({
    map: textures.rimDecalMap,
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.65,
    side: THREE.DoubleSide,
  });
  const rimStripeMat = new THREE.MeshStandardMaterial({
    color: team.rimStripeHex,
    roughness: 0.28,
    metalness: 0.24,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7e2,
    roughness: 0.18,
    metalness: 0.94,
  });
  // Brushed nickel/silver Brembo GP4 caliper finish matching Ducati Lenovo reference
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xd8dde6,
    roughness: 0.22,
    metalness: 0.90,
  });
  const bremboRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.28,
    metalness: 0.25,
  });
  // Carbon-carbon MotoGP Brembo disc material
  const discMat = new THREE.MeshStandardMaterial({
    map: textures.brakeDiscMap,
    color: 0xffffff,
    roughness: 0.54,
    metalness: 0.22,
  });
  const sprocketFaceMat = new THREE.MeshStandardMaterial({
    map: textures.sprocketMap,
    color: 0xffffff,
    roughness: 0.24,
    metalness: 0.88,
  });
  const forkGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd4a017,
    roughness: 0.18,
    metalness: 0.92,
  });
  const goldChainMat = new THREE.MeshStandardMaterial({
    color: 0xd4a017,
    roughness: 0.25,
    metalness: 0.85,
  });
  const shockYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.28,
    metalness: 0.35,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0xadb5c2,
    roughness: 0.24,
    metalness: 0.90,
  });
  const exhaustHeatMat = new THREE.MeshStandardMaterial({
    color: 0xa6845e,
    roughness: 0.22,
    metalness: 0.92,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    map: textures.carbonMap,
    bumpMap: textures.carbonBumpMap,
    bumpScale: 0.007,
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.24,
  });
  const radiatorMat = new THREE.MeshStandardMaterial({
    map: textures.radiatorMap,
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.72,
  });
  const dashMat = new THREE.MeshBasicMaterial({
    map: textures.dashMap,
  });
  const darkBoreMat = new THREE.MeshStandardMaterial({
    color: 0x07090c,
    roughness: 0.90,
    metalness: 0.10,
  });
  const alcantaraMat = new THREE.MeshStandardMaterial({
    color: 0x17171a,
    roughness: 0.94,
    metalness: 0.02,
  });
  const reservoirMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.20,
    metalness: 0.05,
    transparent: true,
    opacity: 0.86,
  });
  const brakeLightLedMat = new THREE.MeshStandardMaterial({
    color: 0xff1e1e,
    emissive: 0xdc2626,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const livMap = textures.liveryMaps.get(team.liveryId) ?? null;
  const suitMap = textures.suitMaps.get(team.liveryId) ?? null;
  const helmMap = textures.helmetMaps.get(team.liveryId) ?? null;

  const fairingMat = new THREE.MeshPhysicalMaterial({
    map: livMap,
    bumpMap: textures.fairingBumpMap,
    bumpScale: 0.006,
    aoMap: textures.bikeAoMap,
    aoMapIntensity: 0.55,
    color: livMap ? 0xffffff : new THREE.Color(team.primaryHex),
    roughness: 0.16,
    metalness: 0.20,
    clearcoat: 1.0,
    clearcoatRoughness: 0.045,
    envMapIntensity: 1.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(team.secondaryHex),
    roughness: 0.34,
    metalness: 0.22,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(team.stripeHex),
    roughness: 0.28,
    metalness: 0.18,
  });
  const suitMat = new THREE.MeshStandardMaterial({
    map: suitMap,
    bumpMap: textures.suitBumpMap,
    bumpScale: 0.014,
    aoMap: textures.suitAoMap,
    aoMapIntensity: 0.62,
    color: suitMap ? 0xffffff : new THREE.Color(team.suitHex),
    roughness: 0.48,
    metalness: 0.05,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    map: helmMap,
    color: helmMap ? 0xffffff : new THREE.Color(team.helmetHex),
    roughness: 0.10,
    metalness: 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.35,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x050914,
    roughness: 0.025,
    metalness: 0.92,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.78,
    iridescenceIOR: 1.38,
    envMapIntensity: 1.75,
  });
  const windscreenMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f0fa,
    roughness: 0.04,
    metalness: 0.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 0.22,
    transmission: isSoftwareGl ? 0 : 0.78,
    ior: 1.52,
    thickness: 0.012,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.5,
    depthWrite: false,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(team.gloveHex),
    roughness: 0.45,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(team.bootHex),
    roughness: 0.42,
    metalness: 0.12,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.88,
  });

  // Grounded contact shadow disc sitting cleanly on top of asphalt
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const shadowDisc = new THREE.Mesh(geos.shadowPlaneGeo, shadowMat);
  shadowDisc.position.set(0, 0.005, 0);
  root.add(shadowDisc);

  const buildWheel = (isFront: boolean): { group: THREE.Group; detail: THREE.Group } => {
    const wg = new THREE.Group();
    const detail = new THREE.Group();
    const tire = new THREE.Mesh(isFront ? geos.frontTireGeo : geos.rearTireGeo, tireMat);
    const rim = new THREE.Mesh(geos.rimGeo, rimMat);
    const hub = new THREE.Mesh(geos.hubGeo, rimMat);
    const axleNut = new THREE.Mesh(geos.axleNutGeo, bremboRedMat);

    const stripeOffset = isFront ? 0.048 : 0.072;
    const stripeL = new THREE.Mesh(geos.rimStripeGeo, rimStripeMat);
    stripeL.position.x = stripeOffset;
    const stripeR = new THREE.Mesh(geos.rimStripeGeo, rimStripeMat);
    stripeR.position.x = -stripeOffset;

    const rimLipL = new THREE.Mesh(geos.rimLipRingGeo, rimDecalMat);
    rimLipL.position.x = isFront ? 0.044 : 0.068;
    const rimLipR = new THREE.Mesh(geos.rimLipRingGeo, rimDecalMat);
    rimLipR.position.x = isFront ? -0.044 : -0.068;

    tire.castShadow = castShadow;
    wg.add(tire, rim, hub, axleNut, stripeL, stripeR, rimLipL, rimLipR, detail);

    // 7-spoke forged magnesium Y-spoke Marchesini wheel pattern (LOD-managed)
    for (let s = 0; s < 7; s++) {
      const baseAngle = (s * Math.PI * 2) / 7;
      for (const branch of [-0.125, 0.125]) {
        const spoke = new THREE.Mesh(geos.ySpokeGeo, rimMat);
        const angle = baseAngle + branch;
        spoke.position.set(0, Math.cos(angle) * 0.102, Math.sin(angle) * 0.102);
        spoke.rotation.x = angle;
        detail.add(spoke);
      }
    }

    if (isFront) {
      const discMats = [steelMat, discMat, discMat];
      const discL = new THREE.Mesh(geos.brakeDiscGeo, discMats);
      discL.position.x = 0.068;
      const discR = new THREE.Mesh(geos.brakeDiscGeo, discMats);
      discR.position.x = -0.068;
      detail.add(discL, discR);
    } else {
      const disc = new THREE.Mesh(geos.brakeDiscGeo, [steelMat, discMat, discMat]);
      disc.scale.set(1, 0.72, 0.72);
      disc.position.x = -0.088;
      const sprocket = new THREE.Mesh(geos.sprocketGeo, [steelMat, sprocketFaceMat, sprocketFaceMat]);
      sprocket.position.x = 0.106;
      detail.add(disc, sprocket);
    }
    return { group: wg, detail };
  };

  const frontBuilt = buildWheel(true);
  const frontWheel = frontBuilt.group;
  frontWheel.position.set(0, 0.305, 0.72);
  const rearBuilt = buildWheel(false);
  const rearWheel = rearBuilt.group;
  rearWheel.position.set(0, 0.322, -0.72);
  frontSuspensionGroup.add(frontWheel);
  rearSuspensionGroup.add(rearWheel);

  // Front mudguard (livery-mapped!) + rear tire hugger + brushed silver Brembo calipers + ducts + fork shrouds
  const frontFender = new THREE.Mesh(geos.frontFenderGeo, fairingMat);
  frontFender.position.set(0, 0.305, 0.72);
  frontFender.rotation.x = 0.10;

  const rearHugger = new THREE.Mesh(geos.huggerGeo, carbonMat);
  rearHugger.position.set(0, 0.322, -0.72);
  rearHugger.rotation.x = -0.35;

  const calL = new THREE.Mesh(geos.caliperGeo, caliperMat);
  calL.position.set(0.080, 0.335, 0.585);
  const calBadgeL = new THREE.Mesh(geos.caliperBadgeGeo, bremboRedMat);
  calBadgeL.position.set(0.101, 0.338, 0.585);

  const calR = new THREE.Mesh(geos.caliperGeo, caliperMat);
  calR.position.set(-0.080, 0.335, 0.585);
  const calBadgeR = new THREE.Mesh(geos.caliperBadgeGeo, bremboRedMat);
  calBadgeR.position.set(-0.101, 0.338, 0.585);

  const ductL = new THREE.Mesh(geos.brakeDuctGeo, carbonMat);
  ductL.position.set(0.104, 0.315, 0.655);
  const ductR = new THREE.Mesh(geos.brakeDuctGeo, carbonMat);
  ductR.position.set(-0.104, 0.315, 0.655);

  const forkCoverL = new THREE.Mesh(geos.forkCoverGeo, carbonMat);
  forkCoverL.position.set(0.098, 0.322, 0.72);
  forkCoverL.rotation.x = -0.14;
  const forkCoverR = new THREE.Mesh(geos.forkCoverGeo, carbonMat);
  forkCoverR.position.set(-0.098, 0.322, 0.72);
  forkCoverR.rotation.x = -0.14;
  frontSuspensionGroup.add(
    frontFender,
    calL,
    calBadgeL,
    calR,
    calBadgeR,
    ductL,
    ductR,
    forkCoverL,
    forkCoverR
  );
  rearSuspensionGroup.add(rearHugger);

  // Swingarm + livery-mapped carbon swingarm shroud + aero spoon + Ohlins shock + dual-run gold D.I.D chain
  const swingL = new THREE.Mesh(mGeo.swingarmGeo, steelMat);
  swingL.position.set(0.096, 0.376, -0.42);
  const swingR = new THREE.Mesh(mGeo.swingarmGeo, steelMat);
  swingR.position.set(-0.115, 0.345, -0.44);
  const swCoverL = new THREE.Mesh(mGeo.swingarmCoverGeo, fairingMat);
  swCoverL.position.set(0.116, 0.378, -0.34);
  swCoverL.scale.set(1, 0.88, 0.72);
  const swCoverR = new THREE.Mesh(mGeo.swingarmCoverGeo, fairingMat);
  swCoverR.position.set(-0.134, 0.345, -0.44);
  const spoon = new THREE.Mesh(geos.swingarmSpoonGeo, carbonMat);
  spoon.position.set(0, 0.215, -0.44);

  const axleBlockL = new THREE.Mesh(geos.axleBlockGeo, steelMat);
  axleBlockL.position.set(0.120, 0.322, -0.718);
  const axleBlockR = new THREE.Mesh(geos.axleBlockGeo, steelMat);
  axleBlockR.position.set(-0.120, 0.322, -0.718);
  const spoolL = new THREE.Mesh(geos.spoolGeo, bremboRedMat);
  spoolL.position.set(0.146, 0.278, -0.708);
  const spoolR = new THREE.Mesh(geos.spoolGeo, bremboRedMat);
  spoolR.position.set(-0.146, 0.278, -0.708);

  const shockSpring = new THREE.Mesh(geos.shockSpringGeo, shockYellowMat);
  shockSpring.position.set(0, 0.51, -0.32);
  shockSpring.rotation.x = 0.58;
  const shockReservoir = new THREE.Mesh(geos.shockReservoirGeo, forkGoldMat);
  shockReservoir.position.set(0.055, 0.57, -0.36);
  shockReservoir.rotation.z = 0.4;

  const chain = new THREE.Mesh(geos.chainGeo, goldChainMat);
  chain.position.set(0.106, 0, 0);

  const frameL = new THREE.Mesh(mGeo.chassisFrameGeo, frameMat);
  frameL.position.set(0.102, 0.60, 0.04);
  const frameR = new THREE.Mesh(mGeo.chassisFrameGeo, frameMat);
  frameR.position.set(-0.102, 0.60, 0.04);

  const engine = new THREE.Mesh(geos.engineBlockGeo, darkBoreMat);
  engine.position.set(0, 0.45, 0.06);

  const clutchCover = new THREE.Mesh(geos.clutchCoverGeo, steelMat);
  clutchCover.position.set(-0.112, 0.41, -0.02);

  const rearsetL = new THREE.Mesh(geos.rearsetGeo, steelMat);
  rearsetL.position.set(0.148, 0.44, -0.18);
  const rearsetR = new THREE.Mesh(geos.rearsetGeo, steelMat);
  rearsetR.position.set(-0.148, 0.44, -0.18);
  const pegL = new THREE.Mesh(geos.footpegGeo, steelMat);
  pegL.position.set(0.182, 0.425, -0.18);
  const pegR = new THREE.Mesh(geos.footpegGeo, steelMat);
  pegR.position.set(-0.182, 0.425, -0.18);

  const radiator = new THREE.Mesh(geos.radiatorGeo, radiatorMat);
  radiator.position.set(0, 0.425, 0.425);
  radiator.rotation.x = -0.18;

  const bellyPan = new THREE.Mesh(geos.bellyPanGeo, fairingMat);
  bellyPan.castShadow = castShadow;
  const subframe = new THREE.Mesh(geos.subframeGeo, carbonMat);
  const sidepodL = new THREE.Mesh(mGeo.sidepodGeo, carbonMat);
  sidepodL.position.set(0.184, 0.355, 0.30);
  sidepodL.rotation.z = -0.16;
  const sidepodR = new THREE.Mesh(mGeo.sidepodGeo, carbonMat);
  sidepodR.position.set(-0.184, 0.355, 0.30);
  sidepodR.rotation.z = 0.16;

  leanPivot.add(swingL, swingR, frameL, frameR, engine, bellyPan, subframe, sidepodL, sidepodR);
  detailGroup.add(
    swCoverL,
    swCoverR,
    spoon,
    axleBlockL,
    axleBlockR,
    spoolL,
    spoolR,
    shockSpring,
    shockReservoir,
    chain,
    clutchCover,
    rearsetL,
    rearsetR,
    pegL,
    pegR,
    radiator
  );

  // Showroom Rear Paddock Stand cradling rear axle spools (y=0 rests cleanly on showroom floor)
  {
    const armL = new THREE.Mesh(geos.standTubeGeo, darkBoreMat);
    armL.position.set(0.175, 0.16, -0.88);
    armL.rotation.x = 0.72;
    const armR = new THREE.Mesh(geos.standTubeGeo, darkBoreMat);
    armR.position.set(-0.175, 0.16, -0.88);
    armR.rotation.x = 0.72;
    const baseL = new THREE.Mesh(geos.standTubeGeo, darkBoreMat);
    baseL.position.set(0.175, 0.036, -0.94);
    baseL.rotation.x = Math.PI / 2;
    const baseR = new THREE.Mesh(geos.standTubeGeo, darkBoreMat);
    baseR.position.set(-0.175, 0.036, -0.94);
    baseR.rotation.x = Math.PI / 2;
    const crossRear = new THREE.Mesh(geos.standCrossGeo, darkBoreMat);
    crossRear.position.set(0, 0.036, -1.21);
    const wheelL = new THREE.Mesh(geos.standWheelGeo, rimMat);
    wheelL.position.set(0.205, 0.04, -0.71);
    const wheelR = new THREE.Mesh(geos.standWheelGeo, rimMat);
    wheelR.position.set(-0.205, 0.04, -0.71);
    paddockStandGroup.add(armL, armR, baseL, baseR, crossRear, wheelL, wheelR);
  }

  // Dual Ohlins USD Front Forks + Preload Caps + CNC Triple Clamp + TFT Cockpit Dash + 4-Color Switch Pod + Reservoirs
  for (const side of [-1, 1]) {
    const fOuter = new THREE.Mesh(geos.forkOuterGeo, forkGoldMat);
    fOuter.position.set(side * 0.102, 0.67, 0.56);
    fOuter.rotation.x = -0.39;
    const fCap = new THREE.Mesh(geos.forkCapGeo, steelMat);
    fCap.position.set(side * 0.102, 0.875, 0.478);
    fCap.rotation.x = -0.39;
    const fInner = new THREE.Mesh(geos.forkInnerGeo, steelMat);
    fInner.position.set(side * 0.102, 0.42, 0.67);
    fInner.rotation.x = -0.39;
    const bar = new THREE.Mesh(geos.handlebarGeo, carbonMat);
    bar.position.set(side * 0.16, 0.85, 0.41);
    bar.rotation.y = side * 0.22;
    const grip = new THREE.Mesh(geos.gripGeo, alcantaraMat);
    grip.position.set(side * 0.225, 0.845, 0.395);
    grip.rotation.y = side * 0.22;

    const lever = new THREE.Mesh(geos.leverGeo, steelMat);
    lever.position.set(side * 0.19, 0.845, 0.44);
    lever.rotation.y = side * 0.22;

    const reservoir = new THREE.Mesh(geos.reservoirGeo, reservoirMat);
    reservoir.position.set(side * 0.135, 0.89, 0.465);

    leanPivot.add(fOuter, bar, grip);
    frontSuspensionGroup.add(fInner);
    detailGroup.add(fCap, lever, reservoir);

    if (side === -1) {
      const guard = new THREE.Mesh(geos.leverGuardGeo, carbonMat);
      guard.position.set(side * 0.275, 0.845, 0.405);
      detailGroup.add(guard);
    } else {
      // Iconic MotoGP left handlebar 4-color electronic control pod (yellow/green/red/blue buttons)
      const pod = new THREE.Mesh(geos.switchPodGeo, steelMat);
      pod.position.set(0.195, 0.852, 0.405);
      const btnColors = [0xfacc15, 0x22c55e, 0xef4444, 0x3b82f6];
      const btnOffsets: Array<[number, number]> = [
        [-0.011, 0.009],
        [0.011, 0.009],
        [-0.011, -0.009],
        [0.011, -0.009],
      ];
      btnColors.forEach((col, bi) => {
        const bMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 });
        const btn = new THREE.Mesh(geos.switchBtnGeo, bMat);
        btn.position.set(0.195 + btnOffsets[bi][0], 0.854 + btnOffsets[bi][1], 0.386);
        detailGroup.add(btn);
      });
      detailGroup.add(pod);
    }
  }

  const tripleClamp = new THREE.Mesh(geos.tripleClampGeo, steelMat);
  tripleClamp.position.set(0, 0.87, 0.47);
  const stemNut = new THREE.Mesh(geos.stemNutGeo, bremboRedMat);
  stemNut.position.set(0, 0.884, 0.468);
  stemNut.rotation.x = -0.35;

  const dashCowl = new THREE.Mesh(geos.dashCowlGeo, carbonMat);
  dashCowl.position.set(0, 0.892, 0.562);
  dashCowl.rotation.set(-0.62, Math.PI, 0);
  const tftDash = new THREE.Mesh(geos.dashGeo, dashMat);
  tftDash.position.set(0, 0.892, 0.552);
  tftDash.rotation.set(-0.62, Math.PI, 0);
  detailGroup.add(tripleClamp, stemNut, dashCowl, tftDash);

  // Sculpted Fairing + Recessed Ram-Air Intake + Sleek Swept Winglets & Contoured Endplates
  const fairing = new THREE.Mesh(mGeo.fairingGeo, fairingMat);
  fairing.castShadow = castShadow;
  const airIntake = new THREE.Mesh(mGeo.airIntakeGeo, darkBoreMat);
  airIntake.position.set(0, 0.622, 0.918);

  const wTopL = new THREE.Mesh(mGeo.wingletTopGeoL, fairingMat);
  wTopL.position.set(0.125, 0.692, 0.79);
  wTopL.rotation.z = -0.16;
  const wTopR = new THREE.Mesh(mGeo.wingletTopGeoR, fairingMat);
  wTopR.position.set(-0.125, 0.692, 0.79);
  wTopR.rotation.z = 0.16;

  const wEndL = new THREE.Mesh(mGeo.wingletEndplateGeo, fairingMat);
  wEndL.position.set(0.375, 0.635, 0.712);
  const wEndR = new THREE.Mesh(mGeo.wingletEndplateGeo, fairingMat);
  wEndR.position.set(-0.375, 0.635, 0.712);

  const wLowL = new THREE.Mesh(mGeo.wingletLowGeoL, carbonMat);
  wLowL.position.set(0.145, 0.568, 0.72);
  wLowL.rotation.z = -0.10;
  const wLowR = new THREE.Mesh(mGeo.wingletLowGeoR, carbonMat);
  wLowR.position.set(-0.145, 0.568, 0.72);
  wLowR.rotation.z = 0.10;

  leanPivot.add(fairing, airIntake, wTopL, wTopR, wEndL, wEndR, wLowL, wLowR);

  // Optical Polycarbonate Bubble Windscreen (cockpit TFT dash & triple clamp stay visible through it)
  const windscreen = new THREE.Mesh(mGeo.windscreenGeo, windscreenMat);
  leanPivot.add(windscreen);

  // Contoured Fuel Tank + Flush CNC Fuel Cap + Alcantara Saddle + Aero Tail Cowl + Fins + LED Rain Light
  const tank = new THREE.Mesh(geos.tankGeo, fairingMat);
  tank.castShadow = castShadow;
  const fuelCapRing = new THREE.Mesh(geos.fuelCapRingGeo, steelMat);
  fuelCapRing.position.set(0, 0.916, -0.10);
  fuelCapRing.rotation.x = -0.26;
  const fuelCapInner = new THREE.Mesh(geos.fuelCapInnerGeo, titaniumMat);
  fuelCapInner.position.set(0, 0.918, -0.10);
  fuelCapInner.rotation.x = -0.26;

  const seat = new THREE.Mesh(geos.seatGeo, alcantaraMat);
  const tail = new THREE.Mesh(mGeo.tailGeo, fairingMat);
  tail.castShadow = castShadow;

  const tailFinL = new THREE.Mesh(mGeo.tailFinGeo, fairingMat);
  tailFinL.position.set(0.068, 0.935, -0.78);
  tailFinL.rotation.z = -0.18;
  const tailFinR = new THREE.Mesh(mGeo.tailFinGeo, fairingMat);
  tailFinR.position.set(-0.068, 0.935, -0.78);
  tailFinR.rotation.z = 0.18;

  const tailCap = new THREE.Mesh(geos.brakeLightGeo, carbonMat);
  tailCap.position.set(0, 0.90, -0.98);
  const tailLed = new THREE.Mesh(geos.brakeLightLedGeo, brakeLightLedMat);
  tailLed.position.set(0, 0.90, -0.992);
  leanPivot.add(tank, seat, tail, tailCap, tailLed);
  detailGroup.add(fuelCapRing, fuelCapInner, tailFinL, tailFinR);

  // Titanium & Carbon Exhaust System + Heat-Tinted Weld Collar + Perforated Heel/Collector Shield
  const exhaustPipe = new THREE.Mesh(geos.exhaustPipeGeo, titaniumMat);
  exhaustPipe.position.set(-0.145, 0.44, -0.48);
  const exhaustCan = new THREE.Mesh(geos.exhaustCanGeo, carbonMat);
  exhaustCan.position.set(-0.15, 0.56, -0.72);
  const exhaustLowerCan = new THREE.Mesh(geos.exhaustLowerCanGeo, titaniumMat);
  exhaustLowerCan.position.set(-0.145, 0.275, -0.46);
  exhaustLowerCan.rotation.x = Math.PI / 2 - 0.14;
  const exhaustBore = new THREE.Mesh(geos.exhaustBoreGeo, darkBoreMat);
  exhaustBore.position.set(-0.15, 0.61, -0.86);
  const exhaustCollar = new THREE.Mesh(geos.exhaustCollarGeo, exhaustHeatMat);
  exhaustCollar.position.set(-0.148, 0.50, -0.60);
  const exhaustShield = new THREE.Mesh(geos.exhaustShieldGeo, fairingMat);
  exhaustShield.position.set(-0.168, 0.315, -0.49);
  leanPivot.add(exhaustPipe, exhaustCan, exhaustLowerCan, exhaustBore, exhaustCollar);
  detailGroup.add(exhaustShield);

  // === REALISTIC ARTICULATED MOTOGP HUMAN RIDER ===
  const riderHangPivot = new THREE.Group();
  leanPivot.add(riderHangPivot);

  const pelvis = new THREE.Mesh(geos.riderPelvisGeo, suitMat);
  pelvis.position.set(0, 0.84, -0.27);
  pelvis.castShadow = castShadow;

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.86, -0.26);
  torsoPivot.rotation.x = -0.48;

  const torso = new THREE.Mesh(geos.riderTorsoGeo, suitMat);
  torso.castShadow = castShadow;

  const hump = new THREE.Mesh(geos.riderHumpGeo, suitMat);
  hump.position.set(0, 0.088, 0.02);
  hump.castShadow = castShadow;

  const shL = new THREE.Mesh(geos.riderShoulderGeo, suitMat);
  shL.position.set(0.152, 0.036, 0.382);
  shL.rotation.set(0.16, -0.32, 0.22);
  const shR = new THREE.Mesh(geos.riderShoulderGeo, suitMat);
  shR.position.set(-0.152, 0.036, 0.382);
  shR.rotation.set(0.16, 0.32, -0.22);

  torsoPivot.add(torso, hump, shL, shR);
  riderHangPivot.add(pelvis, torsoPivot);

  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 1.132, 0.195);
  helmetGroup.rotation.x = 0.12;

  const helmet = new THREE.Mesh(geos.riderHelmetGeo, helmetMat);
  helmet.castShadow = castShadow;
  const chin = new THREE.Mesh(geos.riderChinGeo, accentMat);
  chin.position.set(0, -0.048, 0.098);
  const spoiler = new THREE.Mesh(geos.riderSpoilerGeo, accentMat);
  spoiler.position.set(0, 0.060, -0.132);
  const visor = new THREE.Mesh(geos.riderVisorGeo, visorMat);
  visor.position.set(0, -0.008, 0.014);
  helmetGroup.add(helmet, chin, spoiler, visor);
  riderHangPivot.add(helmetGroup);

  const buildArm = (side: 1 | -1): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.152, 1.074, 0.072);

    const upperArm = new THREE.Mesh(geos.riderUpperArmGeo, suitMat);
    upperArm.rotation.set(-0.56, 0, side * 0.22);
    upperArm.castShadow = castShadow;

    const elbowJoint = new THREE.Mesh(geos.elbowJointGeo, suitMat);
    elbowJoint.position.set(side * 0.056, -0.194, 0.134);

    const forearm = new THREE.Mesh(geos.riderForearmGeo, suitMat);
    forearm.position.set(side * 0.057, -0.195, 0.138);
    forearm.rotation.set(-1.24, 0, -side * 0.05);

    const elbowPad = new THREE.Mesh(geos.elbowSliderGeo, accentMat);
    elbowPad.position.set(side * 0.076, -0.195, 0.114);

    const glove = new THREE.Mesh(geos.riderGloveGeo, gloveMat);
    glove.position.set(side * 0.068, -0.228, 0.312);
    glove.rotation.y = side * 0.18;

    armPivot.add(upperArm, elbowJoint, forearm, elbowPad, glove);
    return armPivot;
  };

  const leftArmPivot = buildArm(1);
  const rightArmPivot = buildArm(-1);
  riderHangPivot.add(leftArmPivot, rightArmPivot);

  const buildLeg = (side: 1 | -1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.11, 0.83, -0.25);

    const thigh = new THREE.Mesh(geos.riderThighGeo, suitMat);
    thigh.rotation.set(-1.18, 0, side * 0.14);
    thigh.castShadow = castShadow;

    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(side * 0.025, -0.112, 0.275);

    const kneeJoint = new THREE.Mesh(geos.kneeJointGeo, suitMat);

    const shin = new THREE.Mesh(geos.riderShinGeo, accentMat);
    shin.rotation.set(0.84, 0, -side * 0.05);
    shin.castShadow = castShadow;

    const slider = new THREE.Mesh(geos.kneeSliderGeo, stripeMat);
    slider.position.set(side * 0.040, -0.012, 0.02);

    const boot = new THREE.Mesh(geos.riderBootGeo, bootMat);
    boot.position.set(-side * 0.008, -0.158, -0.172);
    boot.rotation.x = 0.24;

    kneeGroup.add(kneeJoint, shin, slider, boot);
    legPivot.add(thigh, kneeGroup);
    return legPivot;
  };

  const leftLegPivot = buildLeg(1);
  const rightLegPivot = buildLeg(-1);
  riderHangPivot.add(leftLegPivot, rightLegPivot);

  root.scale.setScalar(1.04);

  const rig: BikeInstanceRig = {
    root,
    leanPivot,
    detailGroup,
    frontSuspensionGroup,
    rearSuspensionGroup,
    paddockStandGroup,
    riderHangPivot,
    torsoPivot,
    helmetGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    frontWheel,
    rearWheel,
    frontWheelDetail: frontBuilt.detail,
    rearWheelDetail: rearBuilt.detail,
    fairing,
    airIntake,
    sidepodL,
    sidepodR,
    frameL,
    frameR,
    swingL,
    swingR,
    swCoverL,
    swCoverR,
    tail,
    windscreen,
    forkCoverL,
    forkCoverR,
    wTopL,
    wTopR,
    wEndL,
    wEndR,
    wLowL,
    wLowR,
    tailFinL,
    tailFinR,
    exhaustPipe,
    exhaustCan,
    exhaustLowerCan,
    exhaustBore,
    exhaustShield,
    exhaustCollar,
    fairingMat,
    accentMat,
    stripeMat,
    rimStripeMat,
    suitMat,
    helmetMat,
    gloveMat,
    bootMat,
    frameMat,
    shadowDisc,
    currentLiveryId: team.liveryId,
    currentManufacturer: team.manufacturer,
    highDetailActive: true,
  };

  applyManufacturerSilhouette(rig, team, geos);
  return rig;
}
