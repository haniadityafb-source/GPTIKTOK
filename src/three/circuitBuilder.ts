import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PreparedCircuit, sampleTrackAt } from '../game/circuits';
import { ProceduralTextureBundle } from './textures';

export interface BuiltCircuitScene {
  group: THREE.Group;
  startLights: THREE.Mesh[];
  startLightMatRed: THREE.MeshBasicMaterial;
  startLightMatGreen: THREE.MeshBasicMaterial;
  paddockSide: 1 | -1;
  dispose: () => void;
}

function safeLateralOffset(offset: number, curvature: number): number {
  const prod = offset * curvature;
  if (prod > 0.72 && Math.abs(curvature) > 1e-4) {
    return 0.72 / curvature;
  }
  return offset;
}

function minDistToOtherTrack(
  circuit: PreparedCircuit,
  wx: number,
  wz: number,
  skipT?: number,
  skipHalfWindow = 0.06
): number {
  let minD = Infinity;
  const n = circuit.lutCount;
  for (let i = 0; i < n; i += 2) {
    if (skipT !== undefined) {
      let dt = Math.abs(i / n - skipT);
      if (dt > 0.5) dt = 1 - dt;
      if (dt < skipHalfWindow) continue;
    }
    const s = circuit.samples[i];
    const d = Math.hypot(wx - s.x, wz - s.z);
    if (d < minD) minD = d;
  }
  return minD;
}

export function resolveCircuitPaddockSide(circuit: PreparedCircuit): 1 | -1 {
  return circuit.paddockSide;
}

function buildEmbankmentSkirtGeometry(
  circuit: PreparedCircuit,
  edgeOffset: number,
  groundOffset: number,
  yGround = -0.08,
  segments = 520
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const flipWinding = edgeOffset > groundOffset;

  for (let i = 0; i <= segments; i++) {
    const frac = i / segments;
    const t = frac % 1;
    const s = sampleTrackAt(circuit, t);
    const effEdge = safeLateralOffset(edgeOffset, s.curvature);
    const effGround = safeLateralOffset(groundOffset, s.curvature);

    positions.push(s.x + s.nx * effEdge, s.y + 0.018, s.z + s.nz * effEdge);
    positions.push(s.x + s.nx * effGround, yGround, s.z + s.nz * effGround);

    const outSign = groundOffset >= 0 ? 1 : -1;
    normals.push(s.nx * outSign * 0.45, 0.89, s.nz * outSign * 0.45);
    normals.push(s.nx * outSign * 0.45, 0.89, s.nz * outSign * 0.45);

    uvs.push(0, frac * 24);
    uvs.push(1, frac * 24);

    if (i < segments) {
      const base = i * 2;
      if (flipWinding) {
        indices.push(base, base + 2, base + 1);
        indices.push(base + 1, base + 2, base + 3);
      } else {
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildTrackRibbonGeometry(
  circuit: PreparedCircuit,
  offsetA: number,
  offsetB: number,
  yOffset: number,
  segments = 680,
  uRepeat = 1,
  vScale = 1,
  tStart = 0,
  tEnd = 1
): THREE.BufferGeometry {
  const offsetInner = Math.min(offsetA, offsetB);
  const offsetOuter = Math.max(offsetA, offsetB);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const frac = i / segments;
    const t = ((tStart + (tEnd - tStart) * frac) % 1 + 1) % 1;
    const s = sampleTrackAt(circuit, t);
    const effInner = safeLateralOffset(offsetInner, s.curvature);
    const effOuter = safeLateralOffset(offsetOuter, s.curvature);

    const ix = s.x + s.nx * effInner;
    const iz = s.z + s.nz * effInner;
    const ox = s.x + s.nx * effOuter;
    const oz = s.z + s.nz * effOuter;
    const py = s.y + yOffset;

    positions.push(ix, py, iz);
    positions.push(ox, py, oz);
    normals.push(0, 1, 0, 0, 1, 0);

    const vCoord = frac * vScale;
    uvs.push(0, vCoord);
    uvs.push(uRepeat, vCoord);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  const uvAttr = new THREE.Float32BufferAttribute(uvs, 2);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', uvAttr);
  geo.setAttribute('uv2', uvAttr.clone());
  geo.setIndex(indices);
  return geo;
}

function buildOrientedTrackRibbonGeometry(
  circuit: PreparedCircuit,
  offsetA0: number,
  offsetB0: number,
  offsetA1: number,
  offsetB1: number,
  yOffset: number,
  segments = 96,
  tStart = 0,
  tEnd = 1
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const flipWinding = (offsetA0 + offsetA1) * 0.5 > (offsetB0 + offsetB1) * 0.5;

  for (let i = 0; i <= segments; i++) {
    const frac = i / segments;
    const t = ((tStart + (tEnd - tStart) * frac) % 1 + 1) % 1;
    const s = sampleTrackAt(circuit, t);
    const curA = offsetA0 + (offsetA1 - offsetA0) * frac;
    const curB = offsetB0 + (offsetB1 - offsetB0) * frac;
    const effA = safeLateralOffset(curA, s.curvature);
    const effB = safeLateralOffset(curB, s.curvature);

    const py = s.y + yOffset;
    positions.push(s.x + s.nx * effA, py, s.z + s.nz * effA);
    positions.push(s.x + s.nx * effB, py, s.z + s.nz * effB);
    normals.push(0, 1, 0, 0, 1, 0);

    uvs.push(0, frac);
    uvs.push(1, frac);

    if (i < segments) {
      const base = i * 2;
      if (flipWinding) {
        indices.push(base, base + 2, base + 1);
        indices.push(base + 1, base + 2, base + 3);
      } else {
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  const uvAttr = new THREE.Float32BufferAttribute(uvs, 2);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', uvAttr);
  geo.setAttribute('uv2', uvAttr.clone());
  geo.setIndex(indices);
  return geo;
}

// 3D beveled rumble kerb strip (elevated outer crown + sloped track-side ramp)
function build3DKerbGeometry(
  circuit: PreparedCircuit,
  trackEdgeOffset: number,
  kerbWidth: number,
  side: 1 | -1,
  yBase: number,
  crownHeight = 0.055,
  segments = 680
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const innerOff = trackEdgeOffset - side * 0.14;
  const peakOff = trackEdgeOffset + side * (kerbWidth * 0.72);
  const outerOff = trackEdgeOffset + side * kerbWidth;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const s = sampleTrackAt(circuit, t);
    const o0 = safeLateralOffset(innerOff, s.curvature);
    const o1 = safeLateralOffset(peakOff, s.curvature);
    const o2 = safeLateralOffset(outerOff, s.curvature);

    positions.push(
      s.x + s.nx * o0, s.y + yBase, s.z + s.nz * o0,
      s.x + s.nx * o1, s.y + yBase + crownHeight, s.z + s.nz * o1,
      s.x + s.nx * o2, s.y + yBase + 0.015, s.z + s.nz * o2
    );

    uvs.push(0, t, 0.72, t, 1, t);

    if (i < segments) {
      const a0 = i * 3;
      const b0 = (i + 1) * 3;
      if (side === 1) {
        indices.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
        indices.push(a0 + 1, a0 + 2, b0 + 1, a0 + 2, b0 + 2, b0 + 1);
      } else {
        indices.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
        indices.push(a0 + 1, b0 + 1, a0 + 2, a0 + 2, b0 + 1, b0 + 2);
      }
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

function buildBarrierWallStrip(
  circuit: PreparedCircuit,
  tStart: number,
  tEnd: number,
  side: 1 | -1,
  distFromCenter: number,
  yBottom: number,
  height: number,
  steps = 22,
  uRepeatPerSegment = 4
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const t = ((tStart + (tEnd - tStart) * f) % 1 + 1) % 1;
    const s = sampleTrackAt(circuit, t);
    const effDist = safeLateralOffset(side * distFromCenter, s.curvature);
    const px = s.x + s.nx * effDist;
    const pz = s.z + s.nz * effDist;
    const py = s.y + yBottom;

    positions.push(px, py, pz);
    positions.push(px, py + height, pz);

    uvs.push(f * uRepeatPerSegment, 0);
    uvs.push(f * uRepeatPerSegment, 1);

    if (i < steps) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Create merged 9-frond arching tropical palm crown geometry
function createPalmCrownGeometry(): THREE.BufferGeometry {
  const frondGeos: THREE.BufferGeometry[] = [];
  const frondCount = 9;
  for (let i = 0; i < frondCount; i++) {
    const angle = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.14;
    const tierTilt = i % 2 === 0 ? 0.55 : 0.88;
    const g = new THREE.PlaneGeometry(2.8, 4.4, 2, 5);

    g.translate(0, 2.2, 0);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v);
      const y = pos.getY(v);
      const t = Math.max(0, Math.min(1, y / 4.4));
      const zArch = -Math.pow(t, 1.55) * 1.45 - Math.abs(x) * 0.15;
      pos.setZ(v, zArch);
    }
    g.rotateX(tierTilt);
    g.rotateY(angle);
    g.computeVertexNormals();
    frondGeos.push(g);
  }
  const merged = mergeGeometries(frondGeos, false);
  frondGeos.forEach((g) => g.dispose());
  return merged;
}

// Create curved tapered palm trunk geometry
function createPalmTrunkGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.14, 0.27, 7.6, 7, 6);
  g.translate(0, 3.8, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / 7.6));
    pos.setX(i, pos.getX(i) + Math.sin(t * Math.PI * 0.85) * 0.42);
  }
  g.computeVertexNormals();
  return g;
}

// Create natural intersecting multi-card broadleaf canopy geometry
function createBroadleafCrownGeometry(): THREE.BufferGeometry {
  const cards: THREE.BufferGeometry[] = [];
  const specs = [
    { rx: 0.15, ry: 0.0, rz: 0.08, px: 0, py: 1.5, pz: 0, s: 1.0 },
    { rx: -0.18, ry: Math.PI / 3, rz: -0.1, px: 0.3, py: 1.7, pz: 0.2, s: 0.94 },
    { rx: 0.22, ry: (Math.PI * 2) / 3, rz: 0.12, px: -0.25, py: 1.6, pz: -0.2, s: 0.92 },
    { rx: 1.22, ry: 0.4, rz: 0.0, px: 0, py: 2.3, pz: 0, s: 0.85 },
    { rx: -0.3, ry: 1.1, rz: 0.2, px: 0.15, py: 2.6, pz: -0.1, s: 0.78 },
  ];
  for (const sp of specs) {
    const g = new THREE.PlaneGeometry(5.0 * sp.s, 4.6 * sp.s);
    g.rotateX(sp.rx);
    g.rotateY(sp.ry);
    g.rotateZ(sp.rz);
    g.translate(sp.px, sp.py, sp.pz);
    g.computeVertexNormals();
    cards.push(g);
  }
  const merged = mergeGeometries(cards, false);
  cards.forEach((g) => g.dispose());
  return merged;
}

// Crossed 3-card tall slender Tuscan cypress / Japanese cedar geometry
function createCypressCrownGeometry(): THREE.BufferGeometry {
  const cards: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.PlaneGeometry(2.65, 9.2);
    g.translate(0, 4.6, 0);
    g.rotateY((i * Math.PI) / 3);
    g.computeVertexNormals();
    cards.push(g);
  }
  const merged = mergeGeometries(cards, false);
  cards.forEach((g) => g.dispose());
  return merged;
}

// Crossed 3-card grass tuft geometry
function createGrassTuftGeometry(): THREE.BufferGeometry {
  const cards: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.PlaneGeometry(1.15, 0.72);
    g.translate(0, 0.34, 0);
    g.rotateY((i * Math.PI) / 3);
    g.computeVertexNormals();
    cards.push(g);
  }
  const merged = mergeGeometries(cards, false);
  cards.forEach((g) => g.dispose());
  return merged;
}

export function buildCircuitEnvironment(
  circuit: PreparedCircuit,
  textures: ProceduralTextureBundle,
  enableShadows: boolean
): BuiltCircuitScene {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const trackW = circuit.def.trackWidth;
  const halfW = trackW * 0.5;
  const paddockSide = resolveCircuitPaddockSide(circuit);
  const spectatorSide: 1 | -1 = paddockSide === 1 ? -1 : 1;

  // 1. Vast Earthy Terrain Plane (y = -0.06)
  const groundGeo = new THREE.PlaneGeometry(2600, 2600);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.terrainMap,
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0.0,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.y = -0.06;
  groundMesh.receiveShadow = enableShadows;
  group.add(groundMesh);
  disposables.push(groundGeo, groundMat);

  const circuitId = circuit.def.id;
  const isNightCircuit = circuit.def.lightingMode === 'night';
  const isCoastalCircuit = circuitId === 'mandalika' || circuitId === 'phillip_island' || circuitId === 'misano';

  // 1b. Rolling Distant Mountain / Hill Horizon Ring (kept strictly outside any track bounds)
  const horizonInner = Math.max(460, Math.hypot(circuit.bounds.maxX, circuit.bounds.maxZ) + 125);
  const hillGeo = new THREE.RingGeometry(horizonInner, horizonInner + 840, 88, 6);
  hillGeo.rotateX(-Math.PI / 2);
  const hillPos = hillGeo.attributes.position;
  for (let i = 0; i < hillPos.count; i++) {
    const x = hillPos.getX(i);
    const z = hillPos.getZ(i);
    const dist = Math.hypot(x, z);
    const norm = Math.max(0, (dist - horizonInner) / 840);
    const angle = Math.atan2(z, x);
    // Keep ocean side flat for coastal tracks (positive Z)
    const coastFlatten = isCoastalCircuit && z > 180 ? 0.08 : 1.0;
    const peakHeight =
      circuitId === 'red_bull_ring'
        ? 98
        : circuitId === 'mugello'
          ? 78
          : circuitId === 'motegi'
            ? 72
            : circuitId === 'lusail'
              ? 24
              : circuitId === 'sepang'
                ? 38
                : circuitId === 'balaton_park'
                  ? 32
                  : 42;
    const ridgeH =
      norm *
      peakHeight *
      coastFlatten *
      (0.55 + 0.45 * Math.sin(angle * 5 + 0.7) * Math.cos(angle * 3 - 0.4));
    hillPos.setY(i, Math.max(-0.06, ridgeH));
  }
  hillGeo.computeVertexNormals();
  const hillColor =
    circuitId === 'red_bull_ring'
      ? 0x2b422a
      : circuitId === 'lusail'
        ? 0x5c4f3e
        : circuitId === 'mugello'
          ? 0x3d482e
          : circuitId === 'motegi'
            ? 0x2f3b26
            : circuitId === 'goiania'
              ? 0x3b4827
              : circuitId === 'balaton_park'
                ? 0x384a2d
                : isCoastalCircuit
                  ? 0x454f34
                  : 0x36412a;
  const hillMat = new THREE.MeshStandardMaterial({
    color: hillColor,
    roughness: 0.96,
    metalness: 0.0,
  });
  const hillMesh = new THREE.Mesh(hillGeo, hillMat);
  group.add(hillMesh);
  disposables.push(hillGeo, hillMat);

  // 1c. Authentic Coastal Cliffs, Beaches & Ocean (Mandalika Lombok Bay, Phillip Island Bass Strait Cliffs, Misano Adriatic)
  if (isCoastalCircuit) {
    const coastStart = Math.max(430, circuit.bounds.maxZ + 115);

    if (circuitId === 'phillip_island') {
      // Rugged Bass Strait stratified coastal cliff drop-off + deep Southern Ocean
      const cliffGeo = new THREE.BoxGeometry(2600, 14, 48);
      const cliffMat = new THREE.MeshStandardMaterial({
        map: textures.cliffRockMap,
        color: 0xffffff,
        roughness: 0.94,
      });
      const cliff = new THREE.Mesh(cliffGeo, cliffMat);
      cliff.position.set(0, -6.9, coastStart);
      cliff.receiveShadow = enableShadows;

      const foamGeo = new THREE.PlaneGeometry(2600, 18);
      foamGeo.rotateX(-Math.PI / 2);
      const foamMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.6 });
      const foam = new THREE.Mesh(foamGeo, foamMat);
      foam.position.set(0, -10.5, coastStart + 32);

      const seaGeo = new THREE.PlaneGeometry(2600, 820);
      seaGeo.rotateX(-Math.PI / 2);
      const seaMat = new THREE.MeshStandardMaterial({
        map: textures.oceanWaterMap,
        color: 0x245d80,
        roughness: 0.24,
        metalness: 0.28,
      });
      const sea = new THREE.Mesh(seaGeo, seaMat);
      sea.position.set(0, -10.8, coastStart + 445);
      group.add(cliff, foam, sea);
      disposables.push(cliffGeo, cliffMat, foamGeo, foamMat, seaGeo, seaMat);
    } else if (circuitId === 'mandalika') {
      // Mandalika Lombok white-gold sand shoreline + shallow turquoise bay + deep sea
      const sandGeo = new THREE.PlaneGeometry(2600, 110);
      sandGeo.rotateX(-Math.PI / 2);
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xd8cba8, roughness: 0.92 });
      const sand = new THREE.Mesh(sandGeo, sandMat);
      sand.position.set(0, -0.02, coastStart);

      const lagoonGeo = new THREE.PlaneGeometry(2600, 140);
      lagoonGeo.rotateX(-Math.PI / 2);
      const lagoonMat = new THREE.MeshStandardMaterial({
        map: textures.oceanWaterMap,
        color: 0x38bdf8,
        roughness: 0.18,
        metalness: 0.25,
      });
      const lagoon = new THREE.Mesh(lagoonGeo, lagoonMat);
      lagoon.position.set(0, -0.025, coastStart + 120);

      const seaGeo = new THREE.PlaneGeometry(2600, 680);
      seaGeo.rotateX(-Math.PI / 2);
      const seaMat = new THREE.MeshStandardMaterial({
        map: textures.oceanWaterMap,
        color: 0x165e85,
        roughness: 0.22,
        metalness: 0.30,
      });
      const sea = new THREE.Mesh(seaGeo, seaMat);
      sea.position.set(0, -0.03, coastStart + 510);
      group.add(sand, lagoon, sea);
      disposables.push(sandGeo, sandMat, lagoonGeo, lagoonMat, seaGeo, seaMat);
    } else {
      // Misano Adriatic sandy coastline
      const sandGeo = new THREE.PlaneGeometry(2600, 120);
      sandGeo.rotateX(-Math.PI / 2);
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xc9bb9e, roughness: 0.92 });
      const sand = new THREE.Mesh(sandGeo, sandMat);
      sand.position.set(0, -0.02, coastStart + 35);

      const seaGeo = new THREE.PlaneGeometry(2600, 700);
      seaGeo.rotateX(-Math.PI / 2);
      const seaMat = new THREE.MeshStandardMaterial({
        map: textures.oceanWaterMap,
        color: 0x1e6082,
        roughness: 0.25,
        metalness: 0.26,
      });
      const sea = new THREE.Mesh(seaGeo, seaMat);
      sea.position.set(0, -0.03, coastStart + 430);
      group.add(sand, sea);
      disposables.push(sandGeo, sandMat, seaGeo, seaMat);
    }
  } else if (circuitId === 'balaton_park') {
    // Shimmering Lake Balaton freshwater expanse visible beyond the southern perimeter
    const lakeStart = Math.max(460, circuit.bounds.maxZ + 185);
    const lakeGeo = new THREE.PlaneGeometry(2600, 650);
    lakeGeo.rotateX(-Math.PI / 2);
    const lakeMat = new THREE.MeshStandardMaterial({
      map: textures.oceanWaterMap,
      color: 0x2b7a78,
      roughness: 0.20,
      metalness: 0.24,
    });
    const lake = new THREE.Mesh(lakeGeo, lakeMat);
    lake.position.set(0, -0.025, lakeStart + 325);
    group.add(lake);
    disposables.push(lakeGeo, lakeMat);
  }

  // 2. Gravel Trap Apron (yOffset = 0.020) + Sloped Terrain Embankment Skirts for Elevated Sections
  const gravelGeo = buildTrackRibbonGeometry(circuit, -halfW - 10.2, halfW + 10.2, 0.020, 620, 1, 1);
  const gravelMat = new THREE.MeshStandardMaterial({
    map: textures.gravelMap,
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0.0,
  });
  const gravelMesh = new THREE.Mesh(gravelGeo, gravelMat);
  gravelMesh.receiveShadow = enableShadows;
  group.add(gravelMesh);
  disposables.push(gravelGeo, gravelMat);

  const skirtLeftGeo = buildEmbankmentSkirtGeometry(circuit, -halfW - 10.2, -halfW - 23.5, -0.08, 460);
  const skirtRightGeo = buildEmbankmentSkirtGeometry(circuit, halfW + 10.2, halfW + 23.5, -0.08, 460);
  const skirtLeft = new THREE.Mesh(skirtLeftGeo, groundMat);
  const skirtRight = new THREE.Mesh(skirtRightGeo, groundMat);
  skirtLeft.receiveShadow = enableShadows;
  skirtRight.receiveShadow = enableShadows;
  group.add(skirtLeft, skirtRight);
  disposables.push(skirtLeftGeo, skirtRightGeo);

  // 3. Muted Slate Asphalt Runoff Shoulder (yOffset = 0.045)
  const runoffGeo = buildTrackRibbonGeometry(circuit, -halfW - 4.2, halfW + 4.2, 0.045, 680, 1, 1);
  const runoffMat = new THREE.MeshStandardMaterial({
    map: textures.runoffMap,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.04,
  });
  const runoffMesh = new THREE.Mesh(runoffGeo, runoffMat);
  runoffMesh.receiveShadow = enableShadows;
  group.add(runoffMesh);
  disposables.push(runoffGeo, runoffMat);

  // 3b. FIM Green Painted Track-Limits Outer Verge (glowing emerald turf under Lusail floodlights)
  const vergeMat = new THREE.MeshStandardMaterial({
    color: isNightCircuit ? 0x16a34a : 0x1e5c3a,
    emissive: isNightCircuit ? 0x064e3b : 0x000000,
    emissiveIntensity: isNightCircuit ? 0.35 : 0,
    roughness: 0.84,
    metalness: 0.02,
  });
  const vergeLeftGeo = buildTrackRibbonGeometry(circuit, -halfW - 3.0, -halfW - 1.38, 0.060, 680, 1, 1);
  const vergeRightGeo = buildTrackRibbonGeometry(circuit, halfW + 1.38, halfW + 3.0, 0.060, 680, 1, 1);
  const vergeLeft = new THREE.Mesh(vergeLeftGeo, vergeMat);
  const vergeRight = new THREE.Mesh(vergeRightGeo, vergeMat);
  vergeLeft.receiveShadow = enableShadows;
  vergeRight.receiveShadow = enableShadows;
  group.add(vergeLeft, vergeRight);
  disposables.push(vergeLeftGeo, vergeRightGeo, vergeMat);

  // 3c. Complete MotoGP Pit Lane: Tapered Entry/Exit + Fast Lane + 11 Pit Stop Boxes + Pit Wall Timing Stands
  const pitInner = paddockSide * (halfW + 4.1);
  const pitOuter = paddockSide * (halfW + 14.8);
  const pitEntryGeo = buildOrientedTrackRibbonGeometry(
    circuit,
    paddockSide * (halfW - 0.1),
    paddockSide * (halfW + 0.4),
    pitInner,
    pitOuter,
    0.056,
    24,
    0.902,
    0.935
  );
  const pitExitGeo = buildOrientedTrackRibbonGeometry(
    circuit,
    pitInner,
    pitOuter,
    paddockSide * (halfW - 0.1),
    paddockSide * (halfW + 0.4),
    0.056,
    24,
    1.038,
    1.072
  );
  const pitBaseMat = new THREE.MeshStandardMaterial({
    map: textures.runoffMap,
    color: 0x94a3b8,
    roughness: 0.86,
    metalness: 0.04,
  });
  const pitEntryMesh = new THREE.Mesh(pitEntryGeo, pitBaseMat);
  const pitExitMesh = new THREE.Mesh(pitExitGeo, pitBaseMat);
  pitEntryMesh.receiveShadow = enableShadows;
  pitExitMesh.receiveShadow = enableShadows;

  const pitLaneGeo = buildOrientedTrackRibbonGeometry(
    circuit,
    pitInner,
    pitOuter,
    pitInner,
    pitOuter,
    0.061,
    88,
    0.935,
    1.038
  );
  const pitLaneMat = new THREE.MeshStandardMaterial({
    map: textures.pitLaneDeckMap,
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const pitLaneMesh = new THREE.Mesh(pitLaneGeo, pitLaneMat);
  pitLaneMesh.receiveShadow = enableShadows;
  group.add(pitEntryMesh, pitExitMesh, pitLaneMesh);
  disposables.push(pitEntryGeo, pitExitGeo, pitBaseMat, pitLaneGeo, pitLaneMat);

  // Pit Entry & Exit White Blend Threshold Lines + Low Pit Wall separating track from pit lane
  const pitLineGeo = buildTrackRibbonGeometry(
    circuit,
    paddockSide * (halfW + 4.05),
    paddockSide * (halfW + 4.35),
    0.065,
    110,
    1,
    1,
    0.922,
    1.055
  );
  const pitLineMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });
  const pitLineMesh = new THREE.Mesh(pitLineGeo, pitLineMat);
  group.add(pitLineMesh);
  disposables.push(pitLineGeo, pitLineMat);

  const pitWallMat = new THREE.MeshStandardMaterial({
    map: textures.barrierMap,
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });
  const pitWallGeo = buildBarrierWallStrip(circuit, 0.935, 1.038, paddockSide, halfW + 3.65, 0, 0.96, 36, 9);
  const pitWallMesh = new THREE.Mesh(pitWallGeo, pitWallMat);
  pitWallMesh.castShadow = enableShadows;
  pitWallMesh.receiveShadow = enableShadows;
  group.add(pitWallMesh);
  disposables.push(pitWallGeo, pitWallMat);

  // Pit Entry "60" Limit Sign & Pit Exit Green Signal Light Pole
  const signPostGeo = new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6);
  const signPostMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.72 });
  const signBoardGeo = new THREE.BoxGeometry(1.15, 1.15, 0.12);
  const pitSpeedMat = new THREE.MeshStandardMaterial({ map: textures.pitSpeedSignMap, color: 0xffffff, roughness: 0.4 });
  const pitExitMat = new THREE.MeshStandardMaterial({ map: textures.pitExitSignMap, color: 0xffffff, roughness: 0.35 });
  disposables.push(signPostGeo, signPostMat, signBoardGeo, pitSpeedMat, pitExitMat);

  const sPitIn = sampleTrackAt(circuit, 0.934);
  const pitInSign = new THREE.Group();
  pitInSign.position.set(
    sPitIn.x + sPitIn.nx * paddockSide * (halfW + 3.7),
    sPitIn.y,
    sPitIn.z + sPitIn.nz * paddockSide * (halfW + 3.7)
  );
  pitInSign.rotation.y = Math.atan2(sPitIn.tx, sPitIn.tz);
  const inPost = new THREE.Mesh(signPostGeo, signPostMat);
  inPost.position.y = 1.6;
  const inBoard = new THREE.Mesh(signBoardGeo, pitSpeedMat);
  inBoard.position.y = 2.85;
  pitInSign.add(inPost, inBoard);
  group.add(pitInSign);

  const sPitOut = sampleTrackAt(circuit, 1.039);
  const pitOutSign = new THREE.Group();
  pitOutSign.position.set(
    sPitOut.x + sPitOut.nx * paddockSide * (halfW + 3.7),
    sPitOut.y,
    sPitOut.z + sPitOut.nz * paddockSide * (halfW + 3.7)
  );
  pitOutSign.rotation.y = Math.atan2(sPitOut.tx, sPitOut.tz);
  const outPost = new THREE.Mesh(signPostGeo, signPostMat);
  outPost.position.y = 1.6;
  const outBoard = new THREE.Mesh(signBoardGeo, pitExitMat);
  outBoard.position.y = 2.85;
  pitOutSign.add(outPost, outBoard);
  group.add(pitOutSign);

  // 6 Covered MotoGP Team Pit Wall Command & Telemetry Stands along the pit wall
  const pwBaseGeo = new THREE.BoxGeometry(3.8, 1.12, 0.92);
  const pwPillarGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.3, 6);
  const pwRoofGeo = new THREE.BoxGeometry(4.1, 0.12, 1.55);
  const pwScreenGeo = new THREE.BoxGeometry(3.3, 0.86, 0.14);
  const pwFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 });
  const pwRoofMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.35 });
  const pwScreenMat = new THREE.MeshStandardMaterial({
    map: textures.pitWallTimingMap,
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.15,
  });
  disposables.push(pwBaseGeo, pwPillarGeo, pwRoofGeo, pwScreenGeo, pwFrameMat, pwRoofMat, pwScreenMat);

  for (const pwt of [0.954, 0.968, 0.982, 0.996, 1.010, 1.024]) {
    const pws = sampleTrackAt(circuit, pwt);
    const pwDist = halfW + 3.85;
    const pwx = pws.x + pws.nx * paddockSide * pwDist;
    const pwz = pws.z + pws.nz * paddockSide * pwDist;
    if (minDistToOtherTrack(circuit, pwx, pwz, pwt, 0.06) < halfW + 8.0) continue;

    const standGrp = new THREE.Group();
    standGrp.position.set(pwx, pws.y, pwz);
    standGrp.rotation.y = Math.atan2(pws.tx, pws.tz) + (paddockSide > 0 ? -Math.PI / 2 : Math.PI / 2);

    const pwBase = new THREE.Mesh(pwBaseGeo, pwFrameMat);
    pwBase.position.y = 0.56;
    pwBase.castShadow = enableShadows;
    const pwP1 = new THREE.Mesh(pwPillarGeo, signPostMat);
    pwP1.position.set(-1.7, 1.25, 0.35);
    const pwP2 = new THREE.Mesh(pwPillarGeo, signPostMat);
    pwP2.position.set(1.7, 1.25, 0.35);
    const pwRoof = new THREE.Mesh(pwRoofGeo, pwRoofMat);
    pwRoof.position.set(0, 2.42, -0.08);
    pwRoof.rotation.x = -0.10;
    pwRoof.castShadow = enableShadows;
    const pwScreen = new THREE.Mesh(pwScreenGeo, pwScreenMat);
    pwScreen.position.set(0, 1.56, 0.05);

    standGrp.add(pwBase, pwP1, pwP2, pwRoof, pwScreen);
    group.add(standGrp);
  }

  // 4. 3D Profiled Left & Right Rumble Kerbs with Sawtooth Bump Map
  const kerbMat = new THREE.MeshStandardMaterial({
    map: textures.kerbMap,
    bumpMap: textures.kerbBumpMap,
    bumpScale: 0.036,
    color: 0xffffff,
    roughness: 0.70,
    metalness: 0.04,
  });
  const kerbLeftGeo = build3DKerbGeometry(circuit, -halfW, 1.45, -1, 0.072, 0.052, 680);
  const kerbRightGeo = build3DKerbGeometry(circuit, halfW, 1.45, 1, 0.072, 0.052, 680);
  const kerbLeft = new THREE.Mesh(kerbLeftGeo, kerbMat);
  const kerbRight = new THREE.Mesh(kerbRightGeo, kerbMat);
  kerbLeft.receiveShadow = enableShadows;
  kerbRight.receiveShadow = enableShadows;
  group.add(kerbLeft, kerbRight);
  disposables.push(kerbLeftGeo, kerbRightGeo, kerbMat);

  // 5. Main Deep Charcoal FIM Grade-A Asphalt Track (Albedo + Roughness + Bump + AO)
  const asphaltGeo = buildTrackRibbonGeometry(circuit, -halfW, halfW, 0.088, 680, 1, 1);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    roughnessMap: textures.asphaltRoughnessMap,
    bumpMap: textures.asphaltBumpMap,
    bumpScale: 0.045,
    aoMap: textures.asphaltAoMap,
    aoMapIntensity: 0.65,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.06,
  });
  const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
  asphaltMesh.receiveShadow = enableShadows;
  group.add(asphaltMesh);
  disposables.push(asphaltGeo, asphaltMat);

  // 5b. Painted Trackside Runoff Circuit Branding (placed strictly on a clear outer runoff spot)
  const titleCandidates = [0.22, 0.28, 0.36, 0.52, 0.16];
  let titleChosen: { t: number; side: 1 | -1 } | null = null;
  for (const tc of titleCandidates) {
    const sc = sampleTrackAt(circuit, tc);
    const outerS: 1 | -1 = sc.curvature >= 0 ? -1 : 1;
    const tx = sc.x + sc.nx * outerS * (halfW + 6.4);
    const tz = sc.z + sc.nz * outerS * (halfW + 6.4);
    if (minDistToOtherTrack(circuit, tx, tz, tc, 0.06) >= halfW + 13) {
      titleChosen = { t: tc, side: outerS };
      break;
    }
  }
  if (titleChosen) {
    const titleSample = sampleTrackAt(circuit, titleChosen.t);
    const titleGeo = new THREE.PlaneGeometry(22, 4.2);
    titleGeo.rotateX(-Math.PI / 2);
    const titleMat = new THREE.MeshStandardMaterial({
      map: textures.circuitTitleMap,
      transparent: true,
      roughness: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const titleMesh = new THREE.Mesh(titleGeo, titleMat);
    titleMesh.position.set(
      titleSample.x + titleSample.nx * titleChosen.side * (halfW + 6.4),
      titleSample.y + 0.062,
      titleSample.z + titleSample.nz * titleChosen.side * (halfW + 6.4)
    );
    titleMesh.rotation.order = 'YXZ';
    titleMesh.rotation.y = Math.atan2(titleSample.tx, titleSample.tz) - Math.PI / 2;
    group.add(titleMesh);
    disposables.push(titleGeo, titleMat);
  }

  // 6. Crisp Checkered Start/Finish Line Strip (flush to road slope)
  const startSample = sampleTrackAt(circuit, 0);
  const startLineGeo = new THREE.PlaneGeometry(trackW * 0.98, 4.4);
  startLineGeo.rotateX(-Math.PI / 2);
  startLineGeo.rotateY(Math.PI);
  const startLineMat = new THREE.MeshStandardMaterial({
    map: textures.startFinishMap,
    transparent: true,
    alphaTest: 0.22,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.05,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const startLineMesh = new THREE.Mesh(startLineGeo, startLineMat);
  const startAngle = Math.atan2(startSample.tx, startSample.tz);
  startLineMesh.position.set(startSample.x, startSample.y + 0.091, startSample.z);
  startLineMesh.rotation.order = 'YXZ';
  startLineMesh.rotation.y = startAngle;
  startLineMesh.rotation.x = -Math.atan(startSample.slope);
  startLineMesh.receiveShadow = enableShadows;
  group.add(startLineMesh);
  disposables.push(startLineGeo, startLineMat);

  // 6b. 22 MotoGP Staggered 3-Wide Starting Grid Boxes, Painted Slot Numbers & Starter Podium
  const gridBoxGeo = new THREE.PlaneGeometry(1.86, 2.90);
  gridBoxGeo.rotateX(-Math.PI / 2);
  gridBoxGeo.rotateY(Math.PI);
  const gridBoxMat = new THREE.MeshStandardMaterial({
    map: textures.gridSlotMap,
    transparent: true,
    alphaTest: 0.16,
    color: 0xffffff,
    roughness: 0.80,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const gridBoxesInst = new THREE.InstancedMesh(gridBoxGeo, gridBoxMat, 22);
  const gridNumQuads: THREE.BufferGeometry[] = [];
  const gridDummy = new THREE.Object3D();

  for (let slot = 0; slot < 22; slot++) {
    const row = Math.floor(slot / 3);
    const col = slot % 3;
    const tSlot = ((-(0.006 + row * 0.0055 + col * 0.0014)) % 1 + 1) % 1;
    const laneOffset = (col - 1) * (halfW * 0.44);
    const gs = sampleTrackAt(circuit, tSlot);
    const yaw = Math.atan2(gs.tx, gs.tz);
    const pitch = -Math.atan(gs.slope);

    gridDummy.position.set(
      gs.x + gs.nx * laneOffset + gs.tx * 0.34,
      gs.y + 0.092,
      gs.z + gs.nz * laneOffset + gs.tz * 0.34
    );
    gridDummy.rotation.order = 'YXZ';
    gridDummy.rotation.set(pitch, yaw, 0);
    gridDummy.scale.set(1, 1, 1);
    gridDummy.updateMatrix();
    gridBoxesInst.setMatrixAt(slot, gridDummy.matrix);

    // Painted slot number quad placed just ahead of the chalk line so P1..P22 stay readable
    const numQuad = new THREE.PlaneGeometry(0.95, 0.86);
    numQuad.rotateX(-Math.PI / 2);
    numQuad.rotateY(Math.PI);
    const atlasCol = slot % 6;
    const atlasRow = Math.floor(slot / 6);
    const u0 = atlasCol / 6;
    const u1 = (atlasCol + 1) / 6;
    const v1 = 1 - atlasRow / 4;
    const v0 = 1 - (atlasRow + 1) / 4;
    const uvAttr = numQuad.attributes.uv;
    for (let k = 0; k < uvAttr.count; k++) {
      const u = uvAttr.getX(k);
      const v = uvAttr.getY(k);
      uvAttr.setXY(k, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
    }
    gridDummy.position.set(
      gs.x + gs.nx * laneOffset + gs.tx * 1.48,
      gs.y + 0.093,
      gs.z + gs.nz * laneOffset + gs.tz * 1.48
    );
    gridDummy.updateMatrix();
    numQuad.applyMatrix4(gridDummy.matrix);
    gridNumQuads.push(numQuad);
  }
  gridBoxesInst.instanceMatrix.needsUpdate = true;
  gridBoxesInst.computeBoundingSphere();

  const mergedGridNumsGeo = mergeGeometries(gridNumQuads, false);
  gridNumQuads.forEach((g) => g.dispose());
  const gridNumsMat = new THREE.MeshStandardMaterial({
    map: textures.gridNumbersAtlas,
    transparent: true,
    alphaTest: 0.14,
    color: 0xffffff,
    roughness: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const gridNumsMesh = new THREE.Mesh(mergedGridNumsGeo, gridNumsMat);
  group.add(gridBoxesInst, gridNumsMesh);
  disposables.push(gridBoxGeo, gridBoxMat, mergedGridNumsGeo, gridNumsMat);

  // Starting Grid Row Reference Marker Poles along track edge + Starter Flag Podium at t = 0
  const rowMarkerPostGeo = new THREE.CylinderGeometry(0.04, 0.05, 1.35, 6);
  const rowMarkerBoardGeo = new THREE.BoxGeometry(0.14, 0.42, 0.55);
  const rowMarkerMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const rowStripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  disposables.push(rowMarkerPostGeo, rowMarkerBoardGeo, rowMarkerMat, rowStripeMat);

  for (let row = 0; row < 8; row++) {
    const tRow = ((-(0.006 + row * 0.0055)) % 1 + 1) % 1;
    const rs = sampleTrackAt(circuit, tRow);
    const rm = new THREE.Group();
    rm.position.set(
      rs.x + rs.nx * paddockSide * (halfW + 2.95),
      rs.y,
      rs.z + rs.nz * paddockSide * (halfW + 2.95)
    );
    rm.rotation.y = Math.atan2(rs.tx, rs.tz);
    const post = new THREE.Mesh(rowMarkerPostGeo, signPostMat);
    post.position.y = 0.675;
    const board = new THREE.Mesh(rowMarkerBoardGeo, row % 2 === 0 ? rowMarkerMat : rowStripeMat);
    board.position.y = 1.25;
    rm.add(post, board);
    group.add(rm);
  }

  // Starter / Race Flag Marshal Podium on pit wall edge beside finish line
  const starterBaseGeo = new THREE.BoxGeometry(1.4, 2.2, 1.6);
  const starterFlagGeo = new THREE.BoxGeometry(0.08, 1.25, 0.9);
  const starterStand = new THREE.Group();
  starterStand.position.set(
    startSample.x + startSample.nx * paddockSide * (halfW + 3.25),
    startSample.y,
    startSample.z + startSample.nz * paddockSide * (halfW + 3.25)
  );
  starterStand.rotation.y = startAngle;
  const stBase = new THREE.Mesh(starterBaseGeo, pwFrameMat);
  stBase.position.y = 1.1;
  stBase.castShadow = enableShadows;
  const stCage = new THREE.Mesh(starterFlagGeo, rowMarkerMat);
  stCage.position.set(0, 2.45, 0);
  starterStand.add(stBase, stCage);
  group.add(starterStand);
  disposables.push(starterBaseGeo, starterFlagGeo);

  // 7. Sleek High-Clearance Start/Finish Gantry Bridge + Race Control Tower (clear sightline!)
  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(startSample.x, startSample.y, startSample.z);
  gantryGroup.rotation.y = startAngle;

  const trussMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.34, metalness: 0.74 });
  const pillarGeo = new THREE.BoxGeometry(0.85, 9.8, 1.05);
  const pillarL = new THREE.Mesh(pillarGeo, trussMat);
  pillarL.position.set(-(halfW + 4.8), 4.9, 0);
  pillarL.castShadow = enableShadows;
  const pillarR = new THREE.Mesh(pillarGeo, trussMat);
  pillarR.position.set(halfW + 4.8, 4.9, 0);
  pillarR.castShadow = enableShadows;

  const beamGeo = new THREE.BoxGeometry(trackW + 11.4, 1.45, 1.35);
  const beamMat = new THREE.MeshStandardMaterial({
    map: textures.sponsorMaps[0],
    color: 0xffffff,
    roughness: 0.44,
    metalness: 0.16,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 9.1, 0);
  beam.castShadow = enableShadows;

  const lightBoxGeo = new THREE.BoxGeometry(5.2, 0.9, 0.52);
  const lightBoxMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.55 });
  const lightBox = new THREE.Mesh(lightBoxGeo, lightBoxMat);
  lightBox.position.set(0, 7.8, 0);

  const startLightMatRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const startLightMatGreen = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const bulbGeo = new THREE.SphereGeometry(0.26, 10, 10);
  const startLights: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const bulb = new THREE.Mesh(bulbGeo, startLightMatRed);
    bulb.position.set((i - 2) * 0.98, 7.8, -0.30);
    gantryGroup.add(bulb);
    startLights.push(bulb);
  }

  // Architectural Multi-Tier Race Control Tower + Digital Position Pylon placed safely on paddockSide PAST the finish line (+34m)
  const towerBaseGeo = new THREE.CylinderGeometry(5.2, 5.8, 4.5, 16);
  const towerGeo = new THREE.CylinderGeometry(4.2, 4.5, 13.5, 22);
  const towerCapGeo = new THREE.CylinderGeometry(7.2, 5.4, 2.0, 24);
  const towerGlassGeo = new THREE.CylinderGeometry(5.2, 5.0, 3.2, 22);
  const antennaMastGeo = new THREE.CylinderGeometry(0.12, 0.20, 6.5, 6);
  const timingPylonGeo = new THREE.BoxGeometry(1.8, 12.0, 1.8);
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x2a3340, roughness: 0.52, metalness: 0.42 });
  const towerCapMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48, metalness: 0.25 });
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.65 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e3a5f,
    roughness: 0.08,
    metalness: 0.85,
    clearcoat: 1.0,
    envMapIntensity: 1.4,
  });
  const towerSideOffset = paddockSide * (halfW + 19.5);
  const towerWorldX = startSample.x + startSample.nx * towerSideOffset + startSample.tx * 34;
  const towerWorldZ = startSample.z + startSample.nz * towerSideOffset + startSample.tz * 34;
  if (minDistToOtherTrack(circuit, towerWorldX, towerWorldZ, 0.02, 0.08) >= halfW + 14) {
    const towerBase = new THREE.Mesh(towerBaseGeo, towerMat);
    towerBase.position.set(towerSideOffset, 2.25, 34);
    towerBase.castShadow = enableShadows;
    const tower = new THREE.Mesh(towerGeo, towerMat);
    tower.position.set(towerSideOffset, 10.5, 34);
    tower.castShadow = enableShadows;
    const towerCabin = new THREE.Mesh(towerGlassGeo, glassMat);
    towerCabin.position.set(towerSideOffset, 16.5, 34);
    const towerCap = new THREE.Mesh(towerCapGeo, towerCapMat);
    towerCap.position.set(towerSideOffset, 18.8, 34);
    towerCap.castShadow = enableShadows;
    const antenna = new THREE.Mesh(antennaMastGeo, trussMat);
    antenna.position.set(towerSideOffset, 22.8, 34);
    const pylon = new THREE.Mesh(timingPylonGeo, pylonMat);
    pylon.position.set(towerSideOffset - paddockSide * 5.2, 6.0, 22);
    pylon.castShadow = enableShadows;
    gantryGroup.add(towerBase, tower, towerCabin, towerCap, antenna, pylon);
  }
  gantryGroup.add(pillarL, pillarR, beam, lightBox);
  group.add(gantryGroup);
  disposables.push(
    trussMat,
    pillarGeo,
    beamGeo,
    beamMat,
    lightBoxGeo,
    lightBoxMat,
    bulbGeo,
    startLightMatRed,
    startLightMatGreen,
    towerBaseGeo,
    towerGeo,
    towerCapGeo,
    towerGlassGeo,
    antennaMastGeo,
    timingPylonGeo,
    towerMat,
    towerCapMat,
    pylonMat,
    glassMat
  );

  // 7b. High-Clearance Sector Sponsor Bridge Gantries (away from finish straight)
  const sectorBridges = [
    { t: 0.36, sponsorIdx: 1 },
    { t: 0.68, sponsorIdx: 2 % textures.sponsorMaps.length },
  ];
  for (const sb of sectorBridges) {
    const ss = sampleTrackAt(circuit, sb.t);
    const leftClear = minDistToOtherTrack(
      circuit,
      ss.x - ss.nx * (halfW + 5.2),
      ss.z - ss.nz * (halfW + 5.2),
      sb.t,
      0.05
    );
    const rightClear = minDistToOtherTrack(
      circuit,
      ss.x + ss.nx * (halfW + 5.2),
      ss.z + ss.nz * (halfW + 5.2),
      sb.t,
      0.05
    );
    if (leftClear < halfW + 4.5 || rightClear < halfW + 4.5) continue;

    const bridge = new THREE.Group();
    bridge.position.set(ss.x, ss.y, ss.z);
    bridge.rotation.y = Math.atan2(ss.tx, ss.tz);

    const pL = new THREE.Mesh(pillarGeo, trussMat);
    pL.position.set(-(halfW + 5.0), 4.9, 0);
    pL.castShadow = enableShadows;
    const pR = new THREE.Mesh(pillarGeo, trussMat);
    pR.position.set(halfW + 5.0, 4.9, 0);
    pR.castShadow = enableShadows;

    const bMat = new THREE.MeshStandardMaterial({
      map: textures.sponsorMaps[sb.sponsorIdx % textures.sponsorMaps.length],
      color: 0xffffff,
      roughness: 0.44,
      metalness: 0.16,
    });
    const bDeck = new THREE.Mesh(beamGeo, bMat);
    bDeck.position.set(0, 9.0, 0);
    bDeck.castShadow = enableShadows;
    bridge.add(pL, pR, bDeck);
    group.add(bridge);
    disposables.push(bMat);
  }

  // 8. Continuous Navy Safety Barriers + Catch Fencing (NEVER cutting across pit lane or infield!)
  const barrierMat = new THREE.MeshStandardMaterial({
    map: textures.barrierMap,
    color: 0xffffff,
    roughness: 0.54,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const catchFenceMat = new THREE.MeshStandardMaterial({
    map: textures.catchFenceMap,
    transparent: true,
    alphaTest: 0.28,
    roughness: 0.45,
    metalness: 0.72,
    side: THREE.DoubleSide,
  });
  const fencePostGeo = new THREE.CylinderGeometry(0.065, 0.075, 3.4, 5);
  const fencePostMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.75 });
  disposables.push(barrierMat, catchFenceMat, fencePostGeo, fencePostMat);

  const fencePostPositions: Array<{ x: number; y: number; z: number }> = [];
  const cornerScanSteps = 44;
  for (let c = 0; c < cornerScanSteps; c++) {
    const tStart = c / cornerScanSteps;
    const tEnd = (c + 1) / cornerScanSteps;
    const tMid = (tStart + tEnd) * 0.5;
    const sc = sampleTrackAt(circuit, tMid);

    const isStraight = tMid < 0.065 || tMid > 0.915;
    const hasCornerWall = Math.abs(sc.curvature) > 0.0085;
    if (!hasCornerWall && !isStraight) continue;

    // On main straight, barrier belongs on spectatorSide (never inside pit lane on paddockSide!)
    const outsideSide: 1 | -1 = isStraight ? spectatorSide : sc.curvature > 0 ? -1 : 1;
    const wallDist = halfW + 11.2;

    const midWX = sc.x + sc.nx * safeLateralOffset(outsideSide * wallDist, sc.curvature);
    const midWZ = sc.z + sc.nz * safeLateralOffset(outsideSide * wallDist, sc.curvature);
    if (minDistToOtherTrack(circuit, midWX, midWZ, tMid, 0.055) < halfW + 13.0) continue;

    const bGeo = buildBarrierWallStrip(circuit, tStart, tEnd, outsideSide, wallDist, 0, 1.32, 16, 3);
    const bMesh = new THREE.Mesh(bGeo, barrierMat);
    bMesh.castShadow = enableShadows;
    bMesh.receiveShadow = enableShadows;
    group.add(bMesh);
    disposables.push(bGeo);

    const fGeo = buildBarrierWallStrip(circuit, tStart, tEnd, outsideSide, wallDist + 0.35, 1.25, 2.25, 16, 8);
    const fMesh = new THREE.Mesh(fGeo, catchFenceMat);
    group.add(fMesh);
    disposables.push(fGeo);

    for (let p = 0; p < 4; p++) {
      const tp = tStart + (tEnd - tStart) * (p / 4);
      const sp = sampleTrackAt(circuit, tp);
      const effD = safeLateralOffset(outsideSide * (wallDist + 0.35), sp.curvature);
      fencePostPositions.push({ x: sp.x + sp.nx * effD, y: sp.y, z: sp.z + sp.nz * effD });
    }
  }

  if (fencePostPositions.length > 0) {
    const postsInst = new THREE.InstancedMesh(fencePostGeo, fencePostMat, fencePostPositions.length);
    const dummyPost = new THREE.Object3D();
    for (let i = 0; i < fencePostPositions.length; i++) {
      const p = fencePostPositions[i];
      dummyPost.position.set(p.x, p.y + 1.7, p.z);
      dummyPost.rotation.set(0, 0, 0);
      dummyPost.scale.set(1, 1, 1);
      dummyPost.updateMatrix();
      postsInst.setMatrixAt(i, dummyPost.matrix);
    }
    postsInst.instanceMatrix.needsUpdate = true;
    postsInst.computeBoundingSphere();
    group.add(postsInst);
  }

  // 9. Clean Corner Braking Distance Marker Boards (200m / 100m / 50m) + Flush Corner Sponsor Walls
  // Strictly excluded from pre-finish straight (t > 0.89 || t < 0.06) so finish approach is 100% unobstructed
  const brakeBoardGeo = new THREE.BoxGeometry(1.55, 1.55, 0.20);
  const brakePostGeo = new THREE.CylinderGeometry(0.065, 0.065, 1.85, 6);
  const brakePostMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.65 });
  const marshalPanelGeo = new THREE.BoxGeometry(1.05, 0.8, 0.14);
  const marshalPanelMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x16a34a,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });
  const brakeMats = textures.brakingMarkerMaps.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        map: tex,
        color: 0xffffff,
        roughness: 0.46,
        metalness: 0.12,
      })
  );
  const cornerBoardGeo = new THREE.PlaneGeometry(9.2, 1.45);
  const cornerBoardMats = textures.sponsorMaps.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        map: tex,
        color: 0xffffff,
        roughness: 0.46,
        metalness: 0.12,
        side: THREE.DoubleSide,
      })
  );
  disposables.push(
    brakeBoardGeo,
    brakePostGeo,
    brakePostMat,
    marshalPanelGeo,
    marshalPanelMat,
    cornerBoardGeo,
    ...brakeMats,
    ...cornerBoardMats
  );

  let lastCornerMarkerT = -0.15;
  let sponsorCycle = 0;
  for (let scan = 8; scan < 88; scan++) {
    const tCorner = scan / 100;
    const sc = sampleTrackAt(circuit, tCorner);
    const scPrev = sampleTrackAt(circuit, tCorner - 0.025);
    if (Math.abs(sc.curvature) > 0.015 && Math.abs(scPrev.curvature) < 0.009 && tCorner - lastCornerMarkerT > 0.12) {
      lastCornerMarkerT = tCorner;
      const outsideSide: 1 | -1 = sc.curvature > 0 ? -1 : 1;

      for (let mIdx = 0; mIdx < 3; mIdx++) {
        const tm = ((tCorner - (3 - mIdx) * 0.014) % 1 + 1) % 1;
        if (tm > 0.88 || tm < 0.06) continue;
        const sm = sampleTrackAt(circuit, tm);
        const dist = halfW + 5.4;
        const mx = sm.x + sm.nx * outsideSide * dist;
        const mz = sm.z + sm.nz * outsideSide * dist;
        if (minDistToOtherTrack(circuit, mx, mz, tm, 0.05) < halfW + 10.0) continue;

        const marker = new THREE.Group();
        marker.position.set(mx, sm.y, mz);
        marker.rotation.y = Math.atan2(sm.tx, sm.tz);

        const post = new THREE.Mesh(brakePostGeo, brakePostMat);
        post.position.y = 0.92;
        const panel = new THREE.Mesh(brakeBoardGeo, brakeMats[mIdx]);
        panel.position.y = 1.62;
        panel.castShadow = enableShadows;
        marker.add(post, panel);
        group.add(marker);
      }

      // Slim flush sponsor sign along outer barrier wall at heavy braking zones
      const sbSample = sampleTrackAt(circuit, tCorner);
      const sbX = sbSample.x + sbSample.nx * outsideSide * (halfW + 11.1);
      const sbZ = sbSample.z + sbSample.nz * outsideSide * (halfW + 11.1);
      if (minDistToOtherTrack(circuit, sbX, sbZ, tCorner, 0.06) >= halfW + 14.0) {
        const board = new THREE.Mesh(cornerBoardGeo, cornerBoardMats[sponsorCycle % cornerBoardMats.length]);
        board.position.set(sbX, sbSample.y + 1.48, sbZ);
        board.rotation.y = Math.atan2(sbSample.tx, sbSample.tz) + Math.PI / 2;
        group.add(board);
        sponsorCycle++;
      }

      // LED digital marshal light board at apex exit
      const exitT = tCorner + 0.016;
      const exitS = sampleTrackAt(circuit, exitT);
      const exX = exitS.x + exitS.nx * outsideSide * (halfW + 5.6);
      const exZ = exitS.z + exitS.nz * outsideSide * (halfW + 5.6);
      if (minDistToOtherTrack(circuit, exX, exZ, exitT, 0.05) >= halfW + 10.0) {
        const mBoard = new THREE.Group();
        mBoard.position.set(exX, exitS.y, exZ);
        mBoard.rotation.y = Math.atan2(exitS.tx, exitS.tz);
        const mPost = new THREE.Mesh(brakePostGeo, brakePostMat);
        mPost.position.y = 1.05;
        const mScreen = new THREE.Mesh(marshalPanelGeo, marshalPanelMat);
        mScreen.position.y = 2.05;
        mBoard.add(mPost, mScreen);
        group.add(mBoard);
      }
    }
  }

  // 10. Circuit-Specific Architectural Grandstands & Spectator Mounds (zero track collisions)
  const candidateStands: Array<{ t: number; side: 1 | -1; dist: number; isMain?: boolean }> = [
    { t: 0.018, side: spectatorSide, dist: halfW + 24.0, isMain: true },
    { t: 0.16, side: spectatorSide, dist: halfW + 23.5 },
    { t: 0.44, side: spectatorSide, dist: halfW + 23.5 },
    { t: 0.72, side: spectatorSide, dist: halfW + 23.5 },
    { t: 0.28, side: paddockSide, dist: halfW + 23.5 },
    { t: 0.58, side: paddockSide, dist: halfW + 23.5 },
  ];

  const standConcreteMat = new THREE.MeshStandardMaterial({
    color: circuitId === 'mugello' ? 0x5c5346 : 0x334155,
    aoMap: textures.grandstandAoMap,
    aoMapIntensity: 0.75,
    roughness: 0.85,
    metalness: 0.08,
  });
  const standRoofMat = new THREE.MeshStandardMaterial({
    map: circuitId === 'mugello' || circuitId === 'mandalika' ? textures.roofSolarMap : null,
    color: circuitId === 'sepang' ? 0xdbe2ea : circuitId === 'mugello' || circuitId === 'mandalika' ? 0xffffff : 0x242a34,
    roughness: 0.46,
    metalness: 0.38,
    side: THREE.DoubleSide,
  });
  const grassBermMat = new THREE.MeshStandardMaterial({
    map: textures.terrainMap,
    color: 0x9aa88a,
    roughness: 0.94,
    metalness: 0.0,
  });
  const standTrussMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.72 });
  const crowdBleacherMat = new THREE.MeshStandardMaterial({
    map: textures.grandstandCrowdMap,
    aoMap: textures.grandstandAoMap,
    aoMapIntensity: 0.85,
    color: 0xffffff,
    roughness: 0.88,
  });
  const standBaseGeo = new THREE.BoxGeometry(38, 5.0, 10.5);
  standBaseGeo.setAttribute('uv2', standBaseGeo.attributes.uv.clone());
  const standBleacherGeo = new THREE.PlaneGeometry(36, 9.2);
  standBleacherGeo.setAttribute('uv2', standBleacherGeo.attributes.uv.clone());
  const canopyVaultGeo = new THREE.CylinderGeometry(4.2, 4.2, 15.0, 14, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
  canopyVaultGeo.rotateX(Math.PI / 2);
  const solarRoofGeo = new THREE.BoxGeometry(40, 0.55, 13.8);
  // Hermann Tilke's signature Sepang twin oil-palm-leaf sweeping tensile canopy arches
  const sepangLeafRoofGeo = new THREE.CylinderGeometry(16, 16, 46, 18, 1, true, -Math.PI * 0.28, Math.PI * 0.56);
  sepangLeafRoofGeo.rotateZ(Math.PI / 2);
  // Phillip Island natural grass spectator amphitheater mound
  const grassBermGeo = new THREE.CylinderGeometry(6.5, 14.0, 4.2, 16);
  grassBermGeo.scale(2.8, 1, 1.0);
  const canopyPillarGeo = new THREE.CylinderGeometry(0.18, 0.22, 10.8, 6);
  disposables.push(
    standConcreteMat,
    standRoofMat,
    grassBermMat,
    standTrussMat,
    crowdBleacherMat,
    standBaseGeo,
    standBleacherGeo,
    canopyVaultGeo,
    solarRoofGeo,
    sepangLeafRoofGeo,
    grassBermGeo,
    canopyPillarGeo
  );

  for (const st of candidateStands) {
    const s = sampleTrackAt(circuit, st.t);
    const sx = s.x + s.nx * st.side * st.dist;
    const sz = s.z + s.nz * st.side * st.dist;
    const clearCenter = minDistToOtherTrack(circuit, sx, sz, st.t, 0.07);
    const clearFwd = minDistToOtherTrack(circuit, sx + s.tx * 19, sz + s.tz * 19, st.t, 0.07);
    const clearBack = minDistToOtherTrack(circuit, sx - s.tx * 19, sz - s.tz * 19, st.t, 0.07);
    if (Math.min(clearCenter, clearFwd, clearBack) < halfW + 19.0) continue;

    const stand = new THREE.Group();
    stand.position.set(sx, s.y, sz);
    stand.rotation.y = Math.atan2(s.tx, s.tz) + (st.side > 0 ? -Math.PI / 2 : Math.PI / 2);

    if (circuitId === 'phillip_island' && !st.isMain) {
      // Natural grassy viewing mounds characteristic of Phillip Island corners
      const berm = new THREE.Mesh(grassBermGeo, grassBermMat);
      berm.position.set(0, 2.0, -1.5);
      berm.receiveShadow = enableShadows;
      const crowdStrip = new THREE.Mesh(standBleacherGeo, crowdBleacherMat);
      crowdStrip.position.set(0, 2.8, 3.8);
      crowdStrip.rotation.x = -0.68;
      stand.add(berm, crowdStrip);
      group.add(stand);
      continue;
    }

    const base = new THREE.Mesh(standBaseGeo, standConcreteMat);
    base.position.set(0, 2.5, 0);
    base.castShadow = enableShadows;
    base.receiveShadow = enableShadows;

    const bleachers = new THREE.Mesh(standBleacherGeo, crowdBleacherMat);
    bleachers.position.set(0, 4.5, 2.2);
    bleachers.rotation.x = -0.82;

    if (circuitId === 'sepang' && st.isMain) {
      // Iconic double-peaked Sepang oil-palm-leaf tensile roof
      for (const offsetZ of [-2.4, 2.6]) {
        const wing = new THREE.Mesh(sepangLeafRoofGeo, standRoofMat);
        wing.position.set(0, 1.2, offsetZ);
        wing.castShadow = enableShadows;
        stand.add(wing);
      }
      for (let v = 0; v < 5; v++) {
        const col = new THREE.Mesh(canopyPillarGeo, standTrussMat);
        col.position.set((v - 2) * 9.5, 6.4, -4.4);
        stand.add(col);
      }
    } else if (circuitId === 'mugello' || circuitId === 'mandalika') {
      // Photovoltaic solar-paneled flat/tilted modern cantilevered roof
      const solarDeck = new THREE.Mesh(solarRoofGeo, standRoofMat);
      solarDeck.position.set(0, 9.6, 0.8);
      solarDeck.rotation.x = 0.14;
      solarDeck.castShadow = enableShadows;
      stand.add(solarDeck);
      for (let v = 0; v < 5; v++) {
        const col = new THREE.Mesh(canopyPillarGeo, standTrussMat);
        col.position.set((v - 2) * 8.4, 5.2, -4.2);
        col.castShadow = enableShadows;
        stand.add(col);
      }
    } else {
      for (let v = 0; v < 5; v++) {
        const vx = (v - 2) * 7.4;
        const vault = new THREE.Mesh(canopyVaultGeo, standRoofMat);
        vault.position.set(vx, 8.6, 0.5);
        vault.rotation.x = 0.08;
        vault.castShadow = enableShadows;
        stand.add(vault);

        const col = new THREE.Mesh(canopyPillarGeo, standTrussMat);
        col.position.set(vx, 5.4, -4.2);
        col.castShadow = enableShadows;
        stand.add(col);
      }
    }

    stand.add(base, bleachers);
    group.add(stand);
  }

  // 11. Circuit-Specific Paddock Complex, Pit Garage Canopy, Pit Box Equipment & Landmarks
  const paddockT = 0.996;
  const paddockSample = sampleTrackAt(circuit, paddockT);
  const paddockDist = halfW + 21.8;
  const padX = paddockSample.x + paddockSample.nx * paddockSide * paddockDist;
  const padZ = paddockSample.z + paddockSample.nz * paddockSide * paddockDist;
  const paddockClear = Math.min(
    minDistToOtherTrack(circuit, padX, padZ, paddockT, 0.09),
    minDistToOtherTrack(circuit, padX + paddockSample.tx * 34, padZ + paddockSample.tz * 34, paddockT, 0.09),
    minDistToOtherTrack(circuit, padX - paddockSample.tx * 34, padZ - paddockSample.tz * 34, paddockT, 0.09)
  );

  if (paddockClear >= halfW + 17.5) {
    const paddockGroup = new THREE.Group();
    paddockGroup.position.set(padX, paddockSample.y, padZ);
    // Local -Z faces the Pit Lane & Track; Local +Z faces Behind-Paddock Hospitality
    paddockGroup.rotation.y =
      Math.atan2(paddockSample.tx, paddockSample.tz) + (paddockSide > 0 ? -Math.PI / 2 : Math.PI / 2);

    const pitHeight = circuitId === 'phillip_island' ? 5.8 : 7.6;
    const garageGeo = new THREE.BoxGeometry(74, pitHeight, 11.0);
    const garageMat = new THREE.MeshStandardMaterial({
      map: textures.pitBuildingMap,
      color: 0xffffff,
      roughness: 0.56,
      metalness: 0.22,
    });
    const garage = new THREE.Mesh(garageGeo, garageMat);
    garage.position.set(0, pitHeight * 0.5, 0);
    garage.castShadow = enableShadows;
    garage.receiveShadow = enableShadows;

    const vipGlassGeo = new THREE.BoxGeometry(70, 1.85, 11.3);
    const vipGlass = new THREE.Mesh(vipGlassGeo, glassMat);
    vipGlass.position.set(0, pitHeight - 1.9, -0.15);

    const roofTrimGeo = new THREE.BoxGeometry(76, 0.65, 14.5);
    const roofTrimMat = new THREE.MeshStandardMaterial({
      map: circuitId === 'mugello' || circuitId === 'mandalika' ? textures.roofSolarMap : null,
      color: circuitId === 'mugello' || circuitId === 'mandalika' ? 0xffffff : 0xdbe2ea,
      roughness: 0.50,
      metalness: 0.25,
    });
    const roofTrim = new THREE.Mesh(roofTrimGeo, roofTrimMat);
    roofTrim.position.set(0, pitHeight + 0.32, -1.0);

    // Track-facing (-Z) cantilevered pit garage awning & pit bay dividing piers
    const pitCanopyGeo = new THREE.BoxGeometry(74, 0.28, 3.2);
    const pitCanopyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.55 });
    const pitCanopy = new THREE.Mesh(pitCanopyGeo, pitCanopyMat);
    pitCanopy.position.set(0, 3.85, -7.1);
    pitCanopy.castShadow = enableShadows;

    const bayPierGeo = new THREE.BoxGeometry(0.32, 3.85, 0.48);
    const bayPierMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.6 });
    for (let b = 0; b <= 11; b++) {
      const pier = new THREE.Mesh(bayPierGeo, bayPierMat);
      pier.position.set(-36 + b * 6.55, 1.925, -5.65);
      paddockGroup.add(pier);
    }

    // Track-facing (-Z) 3D Pit Box Props: overhead pit gantry booms, tire warmer racks & tool carts
    const boomPostGeo = new THREE.CylinderGeometry(0.06, 0.08, 3.1, 6);
    const boomArmGeo = new THREE.BoxGeometry(0.12, 0.12, 2.5);
    const tireRackGeo = new THREE.BoxGeometry(1.5, 0.95, 0.52);
    const toolCartGeo = new THREE.BoxGeometry(0.85, 0.92, 0.55);
    const rackTireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72 });
    const toolRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.35 });
    const toolBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.35 });

    for (let b = 0; b < 6; b++) {
      const bx = -30 + b * 12.0;
      const bPost = new THREE.Mesh(boomPostGeo, bayPierMat);
      bPost.position.set(bx, 1.55, -6.1);
      const bArm = new THREE.Mesh(boomArmGeo, pitCanopyMat);
      bArm.position.set(bx, 3.05, -7.3);

      const rack = new THREE.Mesh(tireRackGeo, rackTireMat);
      rack.position.set(bx + 2.1, 0.48, -6.2);
      rack.castShadow = enableShadows;

      const cart = new THREE.Mesh(toolCartGeo, b % 2 === 0 ? toolRedMat : toolBlueMat);
      cart.position.set(bx - 1.6, 0.46, -6.1);
      cart.castShadow = enableShadows;

      paddockGroup.add(bPost, bArm, rack, cart);
    }

    // Behind-paddock (+Z) hospitality village apron & team transporters
    const apronGeo = new THREE.PlaneGeometry(84, 28);
    apronGeo.rotateX(-Math.PI / 2);
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x353b46, roughness: 0.88 });
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.position.set(0, 0.03, 18.5);
    apron.receiveShadow = enableShadows;

    const truckGeo = new THREE.BoxGeometry(11.5, 3.8, 3.2);
    const truckColors = [0xb91c1c, 0x1e3a8a, 0x18181b, 0xea580c];
    for (let tIdx = 0; tIdx < 4; tIdx++) {
      const tMat = new THREE.MeshStandardMaterial({ color: truckColors[tIdx], roughness: 0.45, metalness: 0.25 });
      const truck = new THREE.Mesh(truckGeo, tMat);
      truck.position.set(-22 + tIdx * 14.5, 1.9, 14.5);
      truck.castShadow = enableShadows;
      paddockGroup.add(truck);
      disposables.push(tMat);
    }

    // Circuit-specific hero architectural landmark behind paddock (+Z)
    if (circuitId === 'mugello') {
      const helmDomGeo = new THREE.SphereGeometry(5.6, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.68);
      const helmDomMat = new THREE.MeshPhysicalMaterial({ color: 0xd9141d, roughness: 0.16, clearcoat: 0.9 });
      const helmDom = new THREE.Mesh(helmDomGeo, helmDomMat);
      helmDom.position.set(-26, 4.2, 20);
      helmDom.castShadow = enableShadows;
      const helmVisGeo = new THREE.CylinderGeometry(5.75, 5.75, 2.4, 20, 1, true, -Math.PI * 0.35, Math.PI * 0.70);
      const helmVis = new THREE.Mesh(helmVisGeo, glassMat);
      helmVis.position.set(-26, 4.4, 20);
      helmVis.rotation.y = Math.PI * 0.5;
      paddockGroup.add(helmDom, helmVis);
      disposables.push(helmDomGeo, helmDomMat, helmVisGeo);
    } else if (circuitId === 'motegi') {
      const hallGeo = new THREE.BoxGeometry(44, 14.5, 14);
      const hallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.35 });
      const hall = new THREE.Mesh(hallGeo, hallMat);
      hall.position.set(8, 7.25, 25);
      hall.castShadow = enableShadows;
      const hallGlassGeo = new THREE.BoxGeometry(40, 6.2, 14.3);
      const hallGlass = new THREE.Mesh(hallGlassGeo, glassMat);
      hallGlass.position.set(8, 8.8, 25);
      // Iconic Twin Ring Motegi Superspeedway banked oval behind main paddock
      const ovalGeo = new THREE.TorusGeometry(62, 6.5, 8, 48);
      ovalGeo.rotateX(Math.PI / 2);
      ovalGeo.scale(1.65, 1, 0.72);
      const ovalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 });
      const oval = new THREE.Mesh(ovalGeo, ovalMat);
      oval.position.set(0, 1.5, 92);
      paddockGroup.add(hall, hallGlass, oval);
      disposables.push(hallGeo, hallMat, hallGlassGeo, ovalGeo, ovalMat);
    } else if (circuitId === 'red_bull_ring') {
      // Iconic sweeping white/titanium voestalpine Wing pavilion behind Spielberg paddock
      const wingArcGeo = new THREE.TorusGeometry(28, 3.2, 10, 28, Math.PI * 0.82);
      wingArcGeo.rotateZ(Math.PI * 0.09);
      wingArcGeo.scale(1.8, 0.55, 1.0);
      const wingArcMat = new THREE.MeshPhysicalMaterial({
        color: 0xf1f5f9,
        roughness: 0.22,
        metalness: 0.65,
        clearcoat: 0.8,
      });
      const wingArc = new THREE.Mesh(wingArcGeo, wingArcMat);
      wingArc.position.set(0, 1.2, 26);
      wingArc.castShadow = enableShadows;
      const wingGlassGeo = new THREE.BoxGeometry(48, 5.2, 4.5);
      const wingGlass = new THREE.Mesh(wingGlassGeo, glassMat);
      wingGlass.position.set(0, 3.6, 26);
      paddockGroup.add(wingArc, wingGlass);
      disposables.push(wingArcGeo, wingArcMat, wingGlassGeo);
    } else if (circuitId === 'lusail') {
      // Sleek illuminated white/glass Arabian paddock complex & luminous arch
      const domeGeo = new THREE.CylinderGeometry(10, 13, 8.5, 18);
      const domeMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.16,
        roughness: 0.32,
      });
      const dome = new THREE.Mesh(domeGeo, domeMat);
      dome.position.set(0, 4.25, 22);
      const trimGlowGeo = new THREE.BoxGeometry(72, 0.6, 0.8);
      const trimGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const trimGlow = new THREE.Mesh(trimGlowGeo, trimGlowMat);
      trimGlow.position.set(0, pitHeight + 0.7, -5.8);
      paddockGroup.add(dome, trimGlow);
      disposables.push(domeGeo, domeMat, trimGlowGeo, trimGlowMat);
    } else if (circuitId === 'misano') {
      const tribGeo = new THREE.BoxGeometry(16, 8.5, 2.4);
      const tribMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.2 });
      const trib = new THREE.Mesh(tribGeo, tribMat);
      trib.position.set(-24, 4.25, 20);
      trib.castShadow = enableShadows;
      paddockGroup.add(trib);
      disposables.push(tribGeo, tribMat);
    } else if (circuitId === 'goiania') {
      // Goiânia modern Brazilian GP race control tower with green & gold signature trim
      const towerGeo = new THREE.BoxGeometry(9.5, 16.5, 9.5);
      const towerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.18 });
      const tower = new THREE.Mesh(towerGeo, towerMat);
      tower.position.set(22, 8.25, 19);
      tower.castShadow = enableShadows;
      const bandGeo = new THREE.BoxGeometry(10.0, 2.2, 10.0);
      const bandMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.38 });
      const band = new THREE.Mesh(bandGeo, bandMat);
      band.position.set(22, 13.8, 19);
      const capGeo = new THREE.BoxGeometry(11.4, 1.2, 11.4);
      const capMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.34, metalness: 0.3 });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(22, 16.6, 19);
      paddockGroup.add(tower, band, cap);
      disposables.push(towerGeo, towerMat, bandGeo, bandMat, capGeo, capMat);
    } else if (circuitId === 'balaton_park') {
      // Sleek white-and-glass Lake Balaton hospitality wing behind the paddock
      const wingGeo = new THREE.BoxGeometry(48, 9.8, 12);
      const wingMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.36, metalness: 0.25 });
      const wing = new THREE.Mesh(wingGeo, wingMat);
      wing.position.set(0, 4.9, 22);
      wing.castShadow = enableShadows;
      const wingGlassGeo = new THREE.BoxGeometry(44, 4.4, 12.3);
      const wingGlass = new THREE.Mesh(wingGlassGeo, glassMat);
      wingGlass.position.set(0, 6.2, 22);
      paddockGroup.add(wing, wingGlass);
      disposables.push(wingGeo, wingMat, wingGlassGeo);
    }

    paddockGroup.add(garage, vipGlass, roofTrim, pitCanopy, apron);
    group.add(paddockGroup);
    disposables.push(
      garageGeo,
      garageMat,
      vipGlassGeo,
      roofTrimGeo,
      roofTrimMat,
      pitCanopyGeo,
      pitCanopyMat,
      bayPierGeo,
      bayPierMat,
      boomPostGeo,
      boomArmGeo,
      tireRackGeo,
      toolCartGeo,
      rackTireMat,
      toolRedMat,
      toolBlueMat,
      apronGeo,
      apronMat,
      truckGeo
    );
  }

  // 11a. Red Bull Ring Monumental Bull Sculpture inside Turn 3/4 infield
  if (circuitId === 'red_bull_ring') {
    const bullS = sampleTrackAt(circuit, 0.27);
    const bullX = bullS.x + bullS.nx * (halfW + 34);
    const bullZ = bullS.z + bullS.nz * (halfW + 34);
    if (minDistToOtherTrack(circuit, bullX, bullZ, 0.27, 0.08) >= halfW + 22) {
      const bullGroup = new THREE.Group();
      bullGroup.position.set(bullX, bullS.y, bullZ);
      bullGroup.rotation.y = Math.atan2(bullS.tx, bullS.tz);

      const plinthGeo = new THREE.BoxGeometry(14, 3.6, 8);
      const plinthMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.y = 1.8;

      const bodyGeo = new THREE.CapsuleGeometry(2.1, 5.2, 6, 12);
      bodyGeo.rotateZ(Math.PI / 2);
      const bullChromeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.22, metalness: 0.85 });
      const body = new THREE.Mesh(bodyGeo, bullChromeMat);
      body.position.set(0, 5.6, 0);
      body.castShadow = enableShadows;

      const hornGeo = new THREE.ConeGeometry(0.42, 3.2, 8);
      const hornMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.18, metalness: 0.92 });
      const hornL = new THREE.Mesh(hornGeo, hornMat);
      hornL.position.set(4.1, 7.1, 1.1);
      hornL.rotation.set(0.4, 0, -0.8);
      const hornR = new THREE.Mesh(hornGeo, hornMat);
      hornR.position.set(4.1, 7.1, -1.1);
      hornR.rotation.set(-0.4, 0, -0.8);

      bullGroup.add(plinth, body, hornL, hornR);
      group.add(bullGroup);
      disposables.push(plinthGeo, plinthMat, bodyGeo, bullChromeMat, hornGeo, hornMat);
    }
  }

  // 11b. Trackside Broadcast Floodlight & Lusail Stadium Luminaires around perimeter
  const isLusailTowers = circuit.def.landmarks.includes('lusail_floodlight_towers');
  const mastPoleGeo = new THREE.CylinderGeometry(isLusailTowers ? 0.28 : 0.16, isLusailTowers ? 0.44 : 0.26, isLusailTowers ? 27.5 : 17.5, 6);
  const mastHeadGeo = new THREE.BoxGeometry(isLusailTowers ? 5.8 : 2.8, isLusailTowers ? 1.8 : 0.9, 0.75);
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.72 });
  const mastLightMat = new THREE.MeshStandardMaterial({
    color: isLusailTowers ? 0xf8fafc : 0xfef3c7,
    emissive: isLusailTowers ? 0xe0f2fe : 0xfde68a,
    emissiveIntensity: isLusailTowers ? 2.2 : 0.55,
    roughness: 0.2,
  });
  disposables.push(mastPoleGeo, mastHeadGeo, mastMat, mastLightMat);

  const mastLocations = isLusailTowers
    ? Array.from({ length: 20 }, (_, i) => i / 20)
    : [0.09, 0.24, 0.41, 0.57, 0.74, 0.87];

  for (const mt of mastLocations) {
    const ms = sampleTrackAt(circuit, mt);
    const mSide = spectatorSide;
    const mx = ms.x + ms.nx * mSide * (halfW + (isLusailTowers ? 27 : 26));
    const mz = ms.z + ms.nz * mSide * (halfW + (isLusailTowers ? 27 : 26));
    if (minDistToOtherTrack(circuit, mx, mz, mt, 0.07) < halfW + 21) continue;

    const mast = new THREE.Group();
    mast.position.set(mx, ms.y, mz);
    mast.rotation.y = Math.atan2(ms.tx, ms.tz) + (mSide > 0 ? -Math.PI / 2 : Math.PI / 2);

    const poleH = isLusailTowers ? 27.5 : 17.5;
    const pole = new THREE.Mesh(mastPoleGeo, mastMat);
    pole.position.y = poleH * 0.5;
    pole.castShadow = enableShadows;
    const head = new THREE.Mesh(mastHeadGeo, mastLightMat);
    head.position.set(0, poleH - 0.1, 0.7);
    head.rotation.x = 0.28;
    mast.add(pole, head);
    group.add(mast);
  }

  // 12. Biome-Accurate Botanical Vegetation (Palms, Tuscan/Alpine Cypress & Pines, Broadleaf & Coastal Scrub)
  const palmCount =
    circuitId === 'sepang' || circuitId === 'mandalika'
      ? 240
      : circuitId === 'goiania'
        ? 110
        : 0;
  const cypressCount =
    circuitId === 'red_bull_ring'
      ? 220
      : circuitId === 'mugello'
        ? 195
        : circuitId === 'motegi'
          ? 175
          : circuitId === 'misano'
            ? 95
            : circuitId === 'balaton_park'
              ? 75
              : 0;
  const broadleafCount =
    circuitId === 'lusail'
      ? 0
      : circuitId === 'phillip_island'
        ? 90
        : circuitId === 'motegi'
          ? 220
          : circuitId === 'mugello'
            ? 170
            : circuitId === 'goiania'
              ? 190
              : circuitId === 'balaton_park'
                ? 165
                : 140;

  let palmTrunkGeo: THREE.BufferGeometry | null = null;
  let palmTrunkMat: THREE.MeshStandardMaterial | null = null;
  let palmCrownGeo: THREE.BufferGeometry | null = null;
  let palmCrownMat: THREE.MeshStandardMaterial | null = null;
  let palmTrunksInst: THREE.InstancedMesh | null = null;
  let palmCrownsInst: THREE.InstancedMesh | null = null;

  if (palmCount > 0) {
    palmTrunkGeo = createPalmTrunkGeometry();
    palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4f3d, roughness: 0.94 });
    palmCrownGeo = createPalmCrownGeometry();
    palmCrownMat = new THREE.MeshStandardMaterial({
      map: textures.palmFrondMap,
      alphaTest: 0.40,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.02,
    });
    palmTrunksInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmCount);
    palmCrownsInst = new THREE.InstancedMesh(palmCrownGeo, palmCrownMat, palmCount);
    palmCrownsInst.castShadow = enableShadows;
    palmTrunksInst.castShadow = enableShadows;
  }

  let cypressGeo: THREE.BufferGeometry | null = null;
  let cypressMat: THREE.MeshStandardMaterial | null = null;
  let cypressInst: THREE.InstancedMesh | null = null;

  if (cypressCount > 0) {
    cypressGeo = createCypressCrownGeometry();
    cypressMat = new THREE.MeshStandardMaterial({
      map: textures.cypressFoliageMap,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0,
    });
    cypressInst = new THREE.InstancedMesh(cypressGeo, cypressMat, cypressCount);
    cypressInst.castShadow = enableShadows;
  }

  const leafTrunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 4.0, 6);
  leafTrunkGeo.translate(0, 2.0, 0);
  const leafTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3c2c, roughness: 0.94 });
  const leafCrownGeo = createBroadleafCrownGeometry();
  const leafCrownMat = new THREE.MeshStandardMaterial({
    map: textures.foliageClusterMap,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.0,
  });

  const leafTrunksInst = new THREE.InstancedMesh(leafTrunkGeo, leafTrunkMat, broadleafCount);
  const leafCrownsInst = new THREE.InstancedMesh(leafCrownGeo, leafCrownMat, broadleafCount);
  leafCrownsInst.castShadow = enableShadows;

  let palmPlaced = 0;
  let cypressPlaced = 0;
  let leafPlaced = 0;
  let attempt = 0;
  const totalNeeded = palmCount + cypressCount + broadleafCount;
  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();

  while (palmPlaced + cypressPlaced + leafPlaced < totalNeeded && attempt < 5200) {
    attempt++;
    const seedA = Math.sin(attempt * 12.9898 + 1.7) * 43758.5453;
    const rand1 = seedA - Math.floor(seedA);
    const seedB = Math.sin(attempt * 78.233 + 3.1) * 43758.5453;
    const rand2 = seedB - Math.floor(seedB);
    const seedC = Math.sin(attempt * 45.164 + 7.3) * 43758.5453;
    const rand3 = seedC - Math.floor(seedC);

    const t = rand1;
    const s = sampleTrackAt(circuit, t);
    const side = attempt % 2 === 0 ? 1 : -1;
    const radialOffset = halfW + 26 + rand2 * 175;
    const tx = s.x + s.nx * side * radialOffset;
    const tz = s.z + s.nz * side * radialOffset;

    if (isCoastalCircuit && tz > circuit.bounds.maxZ + 80) continue;
    if (minDistToOtherTrack(circuit, tx, tz) < halfW + 22) continue;
    // Keep start/finish straight & paddock area open and tree-free
    if (Math.hypot(tx - startSample.x, tz - startSample.z) < 62) continue;

    const remPalm = palmCount - palmPlaced;
    const remCyp = cypressCount - cypressPlaced;
    const remLeaf = broadleafCount - leafPlaced;
    const remTotal = remPalm + remCyp + remLeaf;
    const pick = rand3 * remTotal;

    if (pick < remPalm && palmTrunksInst && palmCrownsInst) {
      const scale = 0.84 + (attempt % 7) * 0.085;
      const yaw = rand1 * Math.PI * 2;
      const lean = (rand2 - 0.5) * 0.14;
      dummy.position.set(tx, -0.05, tz);
      dummy.rotation.set(lean, yaw, (rand3 - 0.5) * 0.12);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      palmTrunksInst.setMatrixAt(palmPlaced, dummy.matrix);

      dummy.position.set(tx + Math.sin(yaw) * 0.3 * scale, 7.35 * scale, tz + Math.cos(yaw) * 0.3 * scale);
      dummy.rotation.set(lean, yaw, 0);
      dummy.scale.set(scale * 1.05, scale * 1.05, scale * 1.05);
      dummy.updateMatrix();
      palmCrownsInst.setMatrixAt(palmPlaced, dummy.matrix);

      colorObj.setHSL(0.24 + (rand2 - 0.5) * 0.04, 0.34, 0.42 + rand3 * 0.14);
      palmCrownsInst.setColorAt(palmPlaced, colorObj);
      palmPlaced++;
    } else if (pick < remPalm + remCyp && cypressInst) {
      const scale = 0.88 + (attempt % 6) * 0.11;
      const yaw = rand1 * Math.PI * 2;
      dummy.position.set(tx, -0.05, tz);
      dummy.rotation.set((rand2 - 0.5) * 0.04, yaw, (rand3 - 0.5) * 0.04);
      dummy.scale.set(scale, scale * (0.95 + rand2 * 0.25), scale);
      dummy.updateMatrix();
      cypressInst.setMatrixAt(cypressPlaced, dummy.matrix);

      colorObj.setHSL(0.26 + (rand2 - 0.5) * 0.03, 0.28, 0.34 + rand3 * 0.12);
      cypressInst.setColorAt(cypressPlaced, colorObj);
      cypressPlaced++;
    } else if (remLeaf > 0) {
      const isScrub = circuitId === 'phillip_island';
      const baseScale = isScrub ? 0.55 + (attempt % 5) * 0.09 : 0.85 + (attempt % 6) * 0.12;
      const yaw = rand1 * Math.PI * 2;
      dummy.position.set(tx, isScrub ? -1.1 : -0.05, tz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(baseScale, baseScale, baseScale);
      dummy.updateMatrix();
      leafTrunksInst.setMatrixAt(leafPlaced, dummy.matrix);

      dummy.position.set(tx, (isScrub ? 1.15 : 2.2) * baseScale, tz);
      dummy.updateMatrix();
      leafCrownsInst.setMatrixAt(leafPlaced, dummy.matrix);

      if (isScrub) {
        colorObj.setHSL(0.25 + (rand2 - 0.5) * 0.05, 0.20, 0.40 + rand3 * 0.12);
      } else {
        colorObj.setHSL(0.25 + (rand2 - 0.5) * 0.05, 0.32, 0.38 + rand3 * 0.15);
      }
      leafCrownsInst.setColorAt(leafPlaced, colorObj);
      leafPlaced++;
    }
  }

  if (palmTrunksInst && palmCrownsInst && palmTrunkGeo && palmTrunkMat && palmCrownGeo && palmCrownMat) {
    palmTrunksInst.count = palmPlaced;
    palmCrownsInst.count = palmPlaced;
    palmTrunksInst.instanceMatrix.needsUpdate = true;
    palmCrownsInst.instanceMatrix.needsUpdate = true;
    if (palmCrownsInst.instanceColor) palmCrownsInst.instanceColor.needsUpdate = true;
    palmTrunksInst.computeBoundingSphere();
    palmCrownsInst.computeBoundingSphere();
    group.add(palmTrunksInst, palmCrownsInst);
    disposables.push(palmTrunkGeo, palmTrunkMat, palmCrownGeo, palmCrownMat);
  }

  if (cypressInst && cypressGeo && cypressMat) {
    cypressInst.count = cypressPlaced;
    cypressInst.instanceMatrix.needsUpdate = true;
    if (cypressInst.instanceColor) cypressInst.instanceColor.needsUpdate = true;
    cypressInst.computeBoundingSphere();
    group.add(cypressInst);
    disposables.push(cypressGeo, cypressMat);
  }

  leafTrunksInst.count = leafPlaced;
  leafCrownsInst.count = leafPlaced;
  leafTrunksInst.instanceMatrix.needsUpdate = true;
  leafCrownsInst.instanceMatrix.needsUpdate = true;
  if (leafCrownsInst.instanceColor) leafCrownsInst.instanceColor.needsUpdate = true;
  leafTrunksInst.computeBoundingSphere();
  leafCrownsInst.computeBoundingSphere();
  group.add(leafTrunksInst, leafCrownsInst);

  // 13. 3D Instanced Grass Tufts along barrier bases & track verges
  const grassCount = 320;
  const grassGeo = createGrassTuftGeometry();
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grassTuftMap,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.90,
  });
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  let grassPlaced = 0;
  for (let i = 0; i < grassCount * 2 && grassPlaced < grassCount; i++) {
    const seed1 = Math.sin(i * 19.71 + 2.3) * 43758.5453;
    const r1 = seed1 - Math.floor(seed1);
    const seed2 = Math.sin(i * 63.17 + 5.1) * 43758.5453;
    const r2 = seed2 - Math.floor(seed2);
    const s = sampleTrackAt(circuit, r1);
    const side = i % 2 === 0 ? 1 : -1;
    const off = halfW + 11.6 + r2 * 8.5;
    const gx = s.x + s.nx * side * off;
    const gz = s.z + s.nz * side * off;

    if (minDistToOtherTrack(circuit, gx, gz) < halfW + 10.8) continue;

    const sc = 0.75 + r2 * 0.75;
    dummy.position.set(gx, -0.05, gz);
    dummy.rotation.set(0, r1 * Math.PI * 2, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(grassPlaced, dummy.matrix);
    colorObj.setHSL(0.24 + (r1 - 0.5) * 0.04, 0.30, 0.44 + r2 * 0.14);
    grassInst.setColorAt(grassPlaced, colorObj);
    grassPlaced++;
  }
  grassInst.count = grassPlaced;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  group.add(grassInst);

  disposables.push(
    leafTrunkGeo,
    leafTrunkMat,
    leafCrownGeo,
    leafCrownMat,
    grassGeo,
    grassMat
  );

  return {
    group,
    startLights,
    startLightMatRed,
    startLightMatGreen,
    paddockSide,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
