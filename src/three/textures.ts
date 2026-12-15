import * as THREE from 'three';
import { MOTOGP_TEAMS, TeamPalette } from '../game/raceEngine';
import type { TerrainStyleId } from '../game/circuits';

export interface AtlasRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const LIVERY_ATLAS = {
  size: 1024,
  leftSide: { x: 0, y: 0, w: 512, h: 340 },
  rightSide: { x: 512, y: 0, w: 512, h: 340 },
  frontNose: { x: 0, y: 340, w: 256, h: 280 },
  wingTop: { x: 256, y: 340, w: 256, h: 90 },
  frontFender: { x: 256, y: 430, w: 256, h: 95 },
  wingEndplate: { x: 256, y: 525, w: 256, h: 95 },
  fuelTank: { x: 512, y: 340, w: 512, h: 280 },
  leftTail: { x: 0, y: 620, w: 256, h: 140 },
  rightTail: { x: 256, y: 620, w: 256, h: 140 },
  tailTop: { x: 0, y: 760, w: 256, h: 120 },
  tailFin: { x: 256, y: 760, w: 256, h: 120 },
  leftBelly: { x: 512, y: 620, w: 256, h: 130 },
  rightBelly: { x: 768, y: 620, w: 256, h: 130 },
  swingarm: { x: 512, y: 750, w: 512, h: 130 },
  exhaustShield: { x: 0, y: 880, w: 512, h: 144 },
  accentSolid: { x: 512, y: 880, w: 512, h: 144 },
} as const satisfies Record<string, AtlasRect | number>;

export interface ProceduralTextureBundle {
  skyMap: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughnessMap: THREE.CanvasTexture;
  asphaltBumpMap: THREE.CanvasTexture;
  asphaltAoMap: THREE.CanvasTexture;
  runoffMap: THREE.CanvasTexture;
  kerbMap: THREE.CanvasTexture;
  kerbBumpMap: THREE.CanvasTexture;
  startFinishMap: THREE.CanvasTexture;
  gridSlotMap: THREE.CanvasTexture;
  gridNumbersAtlas: THREE.CanvasTexture;
  pitLaneDeckMap: THREE.CanvasTexture;
  pitWallTimingMap: THREE.CanvasTexture;
  pitSpeedSignMap: THREE.CanvasTexture;
  pitExitSignMap: THREE.CanvasTexture;
  terrainMap: THREE.CanvasTexture;
  gravelMap: THREE.CanvasTexture;
  barrierMap: THREE.CanvasTexture;
  catchFenceMap: THREE.CanvasTexture;
  palmFrondMap: THREE.CanvasTexture;
  foliageClusterMap: THREE.CanvasTexture;
  cypressFoliageMap: THREE.CanvasTexture;
  grassTuftMap: THREE.CanvasTexture;
  roofSolarMap: THREE.CanvasTexture;
  cliffRockMap: THREE.CanvasTexture;
  oceanWaterMap: THREE.CanvasTexture;
  brakeDiscMap: THREE.CanvasTexture;
  sprocketMap: THREE.CanvasTexture;
  rimDecalMap: THREE.CanvasTexture;
  carbonMap: THREE.CanvasTexture;
  carbonBumpMap: THREE.CanvasTexture;
  tireMap: THREE.CanvasTexture;
  tireBumpMap: THREE.CanvasTexture;
  radiatorMap: THREE.CanvasTexture;
  dashMap: THREE.CanvasTexture;
  fairingBumpMap: THREE.CanvasTexture;
  bikeAoMap: THREE.CanvasTexture;
  suitBumpMap: THREE.CanvasTexture;
  suitAoMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  pitBuildingMap: THREE.CanvasTexture;
  circuitTitleMap: THREE.CanvasTexture;
  grandstandCrowdMap: THREE.CanvasTexture;
  grandstandAoMap: THREE.CanvasTexture;
  brakingMarkerMaps: THREE.CanvasTexture[];
  sponsorMaps: THREE.CanvasTexture[];
  liveryMaps: Map<string, THREE.CanvasTexture>;
  suitMaps: Map<string, THREE.CanvasTexture>;
  helmetMaps: Map<string, THREE.CanvasTexture>;
  dispose: () => void;
}

// Deterministic non-lattice hash PRNG (prevents periodic stripe/dot artifacts)
function hashFloat(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2D(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2D(xi, yi);
  const b = hash2D(xi + 1, yi);
  const c = hash2D(xi, yi + 1);
  const d = hash2D(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function configureColorTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeSkyPanoramaCanvas(lightingMode: 'daylight' | 'night' = 'daylight'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  if (lightingMode === 'night') {
    const grad = ctx.createLinearGradient(0, 0, 0, 1024);
    grad.addColorStop(0.0, '#02050d');
    grad.addColorStop(0.24, '#060c1b');
    grad.addColorStop(0.42, '#0e192e');
    grad.addColorStop(0.50, '#1e2c44');
    grad.addColorStop(0.55, '#2b241d');
    grad.addColorStop(0.70, '#1b1611');
    grad.addColorStop(1.0, '#0f0c09');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2048, 1024);

    // Subtle crisp desert stars in upper sky dome
    for (let i = 0; i < 320; i++) {
      const sx = hashFloat(i * 11.7 + 3) * 2048;
      const sy = hashFloat(i * 19.3 + 7) * 390;
      const r = 0.6 + hashFloat(i * 5.3) * 1.4;
      const alpha = 0.25 + hashFloat(i * 7.9) * 0.65;
      ctx.fillStyle = `rgba(226, 238, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stadium floodlight atmospheric horizon bloom around Lusail circuit perimeter
    for (let i = 0; i < 12; i++) {
      const fx = (i / 12) * 2048 + 75;
      const fy = 492;
      const halo = ctx.createRadialGradient(fx, fy, 8, fx, fy, 175);
      halo.addColorStop(0, 'rgba(220, 236, 255, 0.34)');
      halo.addColorStop(0.45, 'rgba(147, 197, 253, 0.12)');
      halo.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
      ctx.fillStyle = halo;
      ctx.fillRect(fx - 180, fy - 180, 360, 360);
    }

    return c;
  }

  // Natural overcast-to-partly-cloudy motorsport daylight sky
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0.0, '#4f74a3');
  grad.addColorStop(0.16, '#6e92bd');
  grad.addColorStop(0.32, '#99b4d0');
  grad.addColorStop(0.45, '#c8d6e3');
  grad.addColorStop(0.50, '#e3e9ef');
  grad.addColorStop(0.55, '#b6c0c9');
  grad.addColorStop(0.68, '#5a6251');
  grad.addColorStop(1.0, '#32372c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 1024);

  // Subtle warm atmospheric sun glow near azimuth 38%
  const sunGlow = ctx.createRadialGradient(780, 320, 14, 780, 320, 420);
  sunGlow.addColorStop(0, 'rgba(255, 250, 232, 0.72)');
  sunGlow.addColorStop(0.25, 'rgba(255, 245, 220, 0.28)');
  sunGlow.addColorStop(1, 'rgba(255, 245, 220, 0.0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(280, 0, 1000, 740);

  // Soft layered realistic stratus & cumulus cloud banks
  for (let i = 0; i < 140; i++) {
    const cx = hashFloat(i * 3.1 + 1) * 2048;
    const cy = 220 + hashFloat(i * 7.3 + 2) * 270;
    const rx = 110 + hashFloat(i * 11.7 + 3) * 260;
    const ry = 18 + hashFloat(i * 17.9 + 4) * 44;
    const alpha = 0.12 + hashFloat(i * 23.1 + 5) * 0.24;
    const cloudGrad = ctx.createRadialGradient(cx, cy - ry * 0.25, 8, cx, cy, rx);
    cloudGrad.addColorStop(0, `rgba(250, 252, 255, ${alpha.toFixed(3)})`);
    cloudGrad.addColorStop(0.55, `rgba(226, 233, 242, ${(alpha * 0.45).toFixed(3)})`);
    cloudGrad.addColorStop(1, 'rgba(226, 233, 242, 0.0)');
    ctx.fillStyle = cloudGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shaded cloud undersides near mid-sky
  for (let i = 0; i < 55; i++) {
    const cx = hashFloat(i * 5.9 + 91) * 2048;
    const cy = 340 + hashFloat(i * 13.7 + 41) * 125;
    const rx = 115 + hashFloat(i * 19.3 + 12) * 210;
    const ry = 14 + hashFloat(i * 29.1 + 8) * 26;
    const shadeGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    shadeGrad.addColorStop(0, 'rgba(138, 152, 170, 0.22)');
    shadeGrad.addColorStop(1, 'rgba(138, 152, 170, 0.0)');
    ctx.fillStyle = shadeGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function makeAsphaltAlbedo(): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Pixel-level weathered dark FIM Grade-A tarmac (deep charcoal #1b1e23..#2c3038)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const vAngle = (y / size) * Math.PI * 2;
      const ny = Math.sin(vAngle) * 2.4 + 4.0;
      const nz = Math.cos(vAngle) * 2.4 + 4.0;

      const macro = valueNoise2D(u * 9 + ny * 0.6, nz * 0.6);
      const streak = valueNoise2D(u * 30, Math.sin(vAngle) * 1.6 + 3.0);
      const fine = hash2D(x * 1.37, y * 1.73);
      const sparkle = fine > 0.96 ? 12 : 0;

      // Two subtle darker rubbered racing grooves + braking-zone marbling + weathered center
      const grooveLeft = Math.exp(-Math.pow((u - 0.30) / 0.115, 2));
      const grooveRight = Math.exp(-Math.pow((u - 0.70) / 0.115, 2));
      const grooveCenter = Math.exp(-Math.pow((u - 0.50) / 0.22, 2)) * 0.35;
      const rubber = Math.min(1, grooveLeft + grooveRight + grooveCenter);

      // Subtle dark outer edge marbles
      const edgeDark = Math.exp(-Math.pow(u / 0.06, 2)) + Math.exp(-Math.pow((1 - u) / 0.06, 2));

      let base = 39 + macro * 13 + streak * 8 + (fine - 0.5) * 18 + sparkle;
      base -= rubber * 14;
      base -= edgeDark * 8;

      const clamped = Math.max(14, Math.min(80, base));
      const idx = (y * size + x) * 4;
      data[idx] = clamped;
      data[idx + 1] = clamped + 1;
      data[idx + 2] = clamped + 3;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Realistic rubber braking marks, dark longitudinal tire marbling & bitumen tar seams
  for (let i = 0; i < 16; i++) {
    const sx = 42 + hashFloat(i * 19.3) * 428;
    const isSkid = i % 2 === 0;
    ctx.strokeStyle = isSkid ? 'rgba(8, 10, 14, 0.28)' : 'rgba(14, 17, 22, 0.18)';
    ctx.lineWidth = isSkid ? 3.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + (hashFloat(i * 7.1) - 0.5) * 6, size);
    ctx.stroke();
  }

  // Crisp weathered white track limit lines (zero center dashes)
  ctx.fillStyle = '#dde2e9';
  ctx.fillRect(6, 0, 8, size);
  ctx.fillRect(size - 14, 0, 8, size);

  return c;
}

function makeAsphaltRoughness(): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const groove =
        Math.exp(-Math.pow((u - 0.30) / 0.125, 2)) +
        Math.exp(-Math.pow((u - 0.70) / 0.125, 2));
      const grain = hash2D(x * 2.1, y * 2.7);
      // Polished rubbered racing line (~112) catches grazing specular reflections, aggregate off-line rougher (~215)
      const val = Math.max(92, Math.min(238, 210 - groove * 76 + (grain - 0.5) * 30));
      const idx = (y * size + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeAsphaltBump(): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = hash2D(x * 3.17, y * 5.23);
      const val = Math.round(85 + n * 95);
      const idx = (y * size + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeAsphaltAo(): HTMLCanvasElement {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, '#c8c8c8');
  grad.addColorStop(0.08, '#f5f5f5');
  grad.addColorStop(0.5, '#ffffff');
  grad.addColorStop(0.92, '#f5f5f5');
  grad.addColorStop(1.0, '#c8c8c8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function makeRunoffCanvas(): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Muted slate-grey asphalt/concrete runoff (matching MotoGP Rivals)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = valueNoise2D((x / size) * 10, (y / size) * 10);
      const n2 = hash2D(x * 1.9, y * 2.3);
      const v = Math.round(72 + n1 * 16 + (n2 - 0.5) * 16);
      const idx = (y * size + x) * 4;
      data[idx] = v;
      data[idx + 1] = v + 2;
      data[idx + 2] = v + 5;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeKerbCanvas(palette: [string, string, string]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const blockH = 512 / 8;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = palette[i % palette.length];
    ctx.fillRect(0, i * blockH, 128, blockH + 1);

    // Concrete bevel joint + black tire scuff marks on apex edge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
    ctx.fillRect(0, i * blockH, 128, 3);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(6, i * blockH + 6, 30, blockH - 12);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.fillRect(92, i * blockH + 2, 24, blockH - 6);
  }
  return c;
}

function makeKerbBumpCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, 128, 512);
  const blockH = 512 / 8;
  for (let i = 0; i < 8; i++) {
    // Sawtooth rumble ridge across each painted kerb block
    const g = ctx.createLinearGradient(0, i * blockH, 0, (i + 1) * blockH);
    g.addColorStop(0.0, '#404040');
    g.addColorStop(0.18, '#e0e0e0');
    g.addColorStop(0.88, '#c5c5c5');
    g.addColorStop(1.0, '#383838');
    ctx.fillStyle = g;
    ctx.fillRect(0, i * blockH, 128, blockH);
  }
  return c;
}

function makeStartFinishCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 192);

  // Outer FIM white boundary lines & red/white control strip
  ctx.fillStyle = 'rgba(241, 245, 249, 0.94)';
  ctx.fillRect(0, 12, 512, 10);
  ctx.fillRect(0, 170, 512, 10);

  // Red timing loop accent strip at leading edge
  ctx.fillStyle = 'rgba(220, 38, 38, 0.88)';
  ctx.fillRect(0, 26, 512, 10);

  // 4-row FIM checkered finish banner
  const cellW = 16;
  const cellH = 26;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 32; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? 'rgba(241, 245, 249, 0.95)' : 'rgba(15, 23, 42, 0.96)';
      ctx.fillRect(col * cellW, 40 + row * cellH, cellW, cellH);
    }
  }

  // Painted START / FINISH stencil label below checkered line
  ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  ctx.font = 'bold 20px "Chakra Petch", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START  /  FINISH', 256, 156);

  // Subtle rubber tire scuff streaks so paint blends naturally into tarmac
  ctx.fillStyle = 'rgba(15, 18, 24, 0.16)';
  for (let i = 0; i < 18; i++) {
    const sx = 24 + hashFloat(i * 11.3) * 464;
    ctx.fillRect(sx, 12, 4 + hashFloat(i * 5.7) * 6, 168);
  }

  return c;
}

function makeGridSlotCanvas(): HTMLCanvasElement {
  // Plane aligned with +tangent forward (top of canvas = front of box)
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 512);

  // Weathered white MotoGP U-bracket starting grid chalk lines
  ctx.fillStyle = 'rgba(244, 247, 251, 0.92)';
  // Front stopping bar
  ctx.fillRect(14, 24, 228, 28);
  // Left & right side guide rails
  ctx.fillRect(14, 24, 24, 260);
  ctx.fillRect(218, 24, 24, 260);

  // Subtle yellow front-wheel positioning mark inside box
  ctx.fillStyle = 'rgba(250, 204, 21, 0.88)';
  ctx.fillRect(96, 62, 64, 10);

  // Tarmac scuffing across painted lines
  ctx.fillStyle = 'rgba(20, 24, 30, 0.18)';
  for (let i = 0; i < 14; i++) {
    const rx = 20 + hashFloat(i * 7.9) * 210;
    const ry = 20 + hashFloat(i * 13.1) * 250;
    ctx.fillRect(rx, ry, 8, 22);
  }

  return c;
}

function makeGridNumbersAtlasCanvas(): HTMLCanvasElement {
  // 6 columns x 4 rows = 24 cells (1..22 starting grid numbers)
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 1024);

  const cellW = 1024 / 6;
  const cellH = 1024 / 4;

  for (let slot = 0; slot < 22; slot++) {
    const col = slot % 6;
    const row = Math.floor(slot / 6);
    const cx = col * cellW + cellW * 0.5;
    const cy = row * cellH + cellH * 0.5;

    ctx.save();
    ctx.translate(cx, cy);

    if (slot === 0) {
      // Pole Position P1 crimson/gold painted badge
      ctx.fillStyle = 'rgba(185, 28, 28, 0.88)';
      ctx.fillRect(-cellW * 0.36, -cellH * 0.36, cellW * 0.72, cellH * 0.72);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.92)';
      ctx.lineWidth = 6;
      ctx.strokeRect(-cellW * 0.36, -cellH * 0.36, cellW * 0.72, cellH * 0.72);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 26px "Chakra Petch", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('POLE', 0, -cellH * 0.22);
    }

    ctx.fillStyle = slot === 0 ? '#ffffff' : 'rgba(241, 245, 249, 0.86)';
    ctx.font = 'italic bold 96px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(slot + 1), 0, slot === 0 ? 18 : 0);

    ctx.restore();
  }

  return c;
}

function makePitLaneDeckCanvas(): HTMLCanvasElement {
  // u (x: 0..256): 0 = Pit Wall side, 256 = Garage side
  // v (y: 2048..0): bottom = Pit Entry, top = Pit Exit
  const w = 256;
  const h = 2048;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Base pit tarmac: darker fast lane on left, concrete working apron on right
  ctx.fillStyle = '#2d333d';
  ctx.fillRect(0, 0, 94, h);
  ctx.fillStyle = '#3d4552';
  ctx.fillRect(94, 0, w - 94, h);

  // Subtle asphalt grain
  for (let y = 0; y < h; y += 6) {
    const shade = Math.round((hashFloat(y * 1.93) - 0.5) * 14);
    if (shade !== 0) {
      ctx.fillStyle = shade > 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(0, y, w, 4);
    }
  }

  // Pit wall edge white line
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(6, 0, 8, h);

  // Red/white diagonal safety corridor stripe separating fast lane from pit boxes
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(88, 0, 14, h);
  ctx.fillStyle = '#dc2626';
  for (let y = 0; y < h; y += 44) {
    ctx.fillRect(88, y, 14, 22);
  }

  // Fast lane forward directional arrows & "60" speed limit stencils
  ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
  for (const ay of [1840, 1420, 1024, 620, 210]) {
    ctx.beginPath();
    ctx.moveTo(48, ay - 36);
    ctx.lineTo(68, ay);
    ctx.lineTo(56, ay);
    ctx.lineTo(56, ay + 36);
    ctx.lineTo(40, ay + 36);
    ctx.lineTo(40, ay);
    ctx.lineTo(28, ay);
    ctx.closePath();
    ctx.fill();
  }

  // Pit entry & exit yellow/white speed-limit threshold bars
  ctx.fillStyle = '#facc15';
  ctx.fillRect(8, h - 42, w - 16, 14);
  ctx.fillRect(8, 28, w - 16, 14);

  // 11 numbered Team Pit Stop Boxes along working apron
  const boxColors = [
    '#dc2626',
    '#facc15',
    '#111827',
    '#2563eb',
    '#f97316',
    '#ef4444',
    '#7c3aed',
    '#0284c7',
    '#06b6d4',
    '#e11d48',
    '#b91c1c',
  ];
  const zoneTop = 140;
  const zoneBottom = h - 140;
  const slotSpan = (zoneBottom - zoneTop) / 11;

  for (let i = 0; i < 11; i++) {
    const by = zoneBottom - (i + 1) * slotSpan;
    const bh = slotSpan - 18;

    // Team-colored pit box apron highlight
    ctx.fillStyle = boxColors[i % boxColors.length];
    ctx.globalAlpha = 0.28;
    ctx.fillRect(114, by + 10, 128, bh);
    ctx.globalAlpha = 1.0;

    // Crisp white U-bracket stop box facing forward (upward toward pit exit)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(114, by + 10, 128, 7);
    ctx.fillRect(114, by + bh + 3, 128, 7);
    ctx.fillRect(114, by + 10, 7, bh);

    // Yellow front-wheel pit stop marker
    ctx.fillStyle = '#facc15';
    ctx.fillRect(142, by + 22, 68, 7);

    // Painted pit box number rotated to read from track/camera
    ctx.save();
    ctx.translate(184, by + bh * 0.56);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.font = 'bold 34px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`P${i + 1}`, 0, 0);
    ctx.restore();
  }

  return c;
}

function makePitWallTimingCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0b1018';
  ctx.fillRect(0, 0, 512, 256);

  // Team canopy trim bar
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 512, 18);

  // 3 telemetry timing screens
  for (let s = 0; s < 3; s++) {
    const sx = 20 + s * 162;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sx, 38, 146, 150);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(sx, 38, 146, 150);

    // Live timing rows
    for (let r = 0; r < 6; r++) {
      ctx.fillStyle = r === 0 ? '#a855f7' : r < 3 ? '#22c55e' : '#38bdf8';
      ctx.fillRect(sx + 10, 52 + r * 20, 40 + ((r * 19 + s * 23) % 76), 10);
    }
  }

  // Carbon lower bulkhead
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 206, 512, 50);

  return c;
}

function makePitSpeedSignCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(128, 114, 84, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(128, 114, 75, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 84px "Chakra Petch", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('60', 128, 118);

  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 28px "Chakra Petch", Arial, sans-serif';
  ctx.fillText('PIT LIMIT', 128, 228);
  return c;
}

function makePitExitSignCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0b111c';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(128, 104, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "Chakra Petch", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PIT EXIT', 128, 204);
  return c;
}

function makeSatelliteTerrainCanvas(style: TerrainStyleId): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const palettes: Record<
    TerrainStyleId,
    { r: number; g: number; b: number; dryR: number; dryG: number; dryB: number; soilR: number; soilG: number; soilB: number }
  > = {
    tuscany: { r: 64, g: 76, b: 44, dryR: 112, dryG: 98, dryB: 62, soilR: 92, soilG: 79, soilB: 54 },
    coastal: { r: 72, g: 82, b: 49, dryR: 122, dryG: 112, dryB: 75, soilR: 102, soilG: 90, soilB: 64 },
    tropical: { r: 54, g: 68, b: 36, dryR: 88, dryG: 86, dryB: 49, soilR: 78, soilG: 67, soilB: 45 },
    alpine: { r: 48, g: 74, b: 42, dryR: 86, dryG: 106, dryB: 58, soilR: 84, soilG: 86, soilB: 78 },
    desert_night: { r: 126, g: 105, b: 78, dryR: 152, dryG: 132, dryB: 98, soilR: 96, soilG: 82, soilB: 62 },
  };
  const pal = palettes[style];

  // Tileable multi-octave organic terrain albedo (eliminates artificial grid stripes)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ax = (x / size) * Math.PI * 2;
      const ay = (y / size) * Math.PI * 2;
      const nx = Math.cos(ax) * 2.1 + Math.sin(ay) * 0.4;
      const ny = Math.sin(ax) * 2.1 + Math.cos(ay) * 0.4;
      const n1 = valueNoise2D(nx + 4.2, ny + 4.2);
      const n2 = valueNoise2D((x / size) * 18 + 2.3, (y / size) * 18 + 7.1);
      const n3 = valueNoise2D((x / size) * 44 + 11.7, (y / size) * 44 + 3.9);
      const fine = hash2D(x * 1.63, y * 2.17);

      const grassBlend = Math.max(0, Math.min(1, n1 * 0.55 + n2 * 0.30 + n3 * 0.15));
      const soilPatch = Math.max(0, (n2 - 0.66) * 2.4) * (1 - n3 * 0.4);

      let r = pal.r + (pal.dryR - pal.r) * grassBlend;
      let g = pal.g + (pal.dryG - pal.g) * grassBlend;
      let b = pal.b + (pal.dryB - pal.b) * grassBlend;

      r = r * (1 - soilPatch) + pal.soilR * soilPatch + (fine - 0.5) * 16;
      g = g * (1 - soilPatch) + pal.soilG * soilPatch + (fine - 0.5) * 15;
      b = b * (1 - soilPatch) + pal.soilB * soilPatch + (fine - 0.5) * 11;

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(18, Math.min(185, r));
      data[idx + 1] = Math.max(18, Math.min(185, g));
      data[idx + 2] = Math.max(16, Math.min(170, b));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle organic service tracks & dry clover patches
  for (let i = 0; i < 24; i++) {
    const px = hashFloat(i * 11.3 + 2) * size;
    const py = hashFloat(i * 19.7 + 5) * size;
    const rx = 18 + hashFloat(i * 7.1) * 46;
    const ry = 10 + hashFloat(i * 5.9) * 24;
    const g = ctx.createRadialGradient(px, py, 2, px, py, rx);
    g.addColorStop(0, 'rgba(42, 50, 28, 0.16)');
    g.addColorStop(1, 'rgba(42, 50, 28, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, hashFloat(i * 3.7) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function makeGravelCanvas(): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = hash2D(x * 2.3, y * 2.9);
      const macro = valueNoise2D((x / size) * 14, (y / size) * 14);
      const base = 132 + macro * 22 + (n - 0.5) * 34;
      const idx = (y * size + x) * 4;
      data[idx] = Math.min(220, base + 8);
      data[idx + 1] = Math.min(215, base + 2);
      data[idx + 2] = Math.min(200, base - 10);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeBarrierCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  // Realistic desaturated FIM safety barrier (concrete base + navy satin Tecpro panels + scuff weathering)
  ctx.fillStyle = '#132138';
  ctx.fillRect(0, 0, 1024, 128);

  ctx.fillStyle = '#1b3154';
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillStyle = '#ca9e18';
  ctx.fillRect(0, 14, 1024, 4);
  ctx.fillStyle = '#2b303a';
  ctx.fillRect(0, 108, 1024, 20);

  for (let i = 0; i < 4; i++) {
    const x0 = i * 256;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x0 + 1, 19, 254, 88);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 + 3, 21, 250, 84);

    if (i % 2 === 0) {
      ctx.fillStyle = '#d4aa1a';
      ctx.beginPath();
      ctx.arc(x0 + 46, 64, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'italic bold 33px "Chakra Petch", Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('MICHELIN', x0 + 72, 65);
    } else {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 29px "Chakra Petch", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('alpinestars', x0 + 128, 65);
    }
  }

  // Subtle trackside rubber scuff & dust gradients along bottom edge
  const dirt = ctx.createLinearGradient(0, 86, 0, 128);
  dirt.addColorStop(0, 'rgba(12,14,18,0)');
  dirt.addColorStop(1, 'rgba(12,14,18,0.42)');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, 86, 1024, 42);

  return c;
}

function makeCatchFenceCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.58)';
  ctx.lineWidth = 1.4;
  for (let i = -256; i < 512; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + 256, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.88)';
  ctx.lineWidth = 3;
  [12, 88, 168, 246].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  });

  return c;
}

function makePalmFrondCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 1024);

  // Central woody arching rachis stem
  ctx.strokeStyle = '#5c5838';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(512, 1014);
  ctx.quadraticCurveTo(508, 520, 512, 36);
  ctx.stroke();

  // 42 pairs of slender realistic palm leaflets
  const pairs = 42;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = 974 - t * 920;
    const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * 435 + 28;
    const droop = 46 + (1 - t) * 78;

    for (const dir of [-1, 1]) {
      const greenShade = 50 + Math.floor(hashFloat(i * 7 + dir) * 32);
      const rShade = 40 + Math.floor(hashFloat(i * 11 + dir) * 22);
      ctx.fillStyle = `rgb(${rShade}, ${greenShade + 20}, ${Math.floor(rShade * 0.65)})`;

      ctx.beginPath();
      ctx.moveTo(512, y);
      ctx.quadraticCurveTo(512 + dir * span * 0.55, y - 30, 512 + dir * span, y + droop);
      ctx.quadraticCurveTo(512 + dir * span * 0.5, y - 4, 512, y + 12);
      ctx.closePath();
      ctx.fill();
    }
  }

  return c;
}

function makeFoliageClusterCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 1024);

  ctx.strokeStyle = '#47382b';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(512, 960);
  ctx.lineTo(512, 420);
  ctx.moveTo(512, 660);
  ctx.lineTo(300, 420);
  ctx.moveTo(512, 620);
  ctx.lineTo(724, 390);
  ctx.stroke();

  for (let i = 0; i < 280; i++) {
    const angle = hashFloat(i * 3.3 + 1) * Math.PI * 2;
    const radius = Math.sqrt(hashFloat(i * 7.9 + 2)) * 415;
    const cx = 512 + Math.cos(angle) * radius;
    const cy = 480 + Math.sin(angle) * radius * 0.88;
    const rx = 28 + hashFloat(i * 11.1) * 34;
    const ry = 14 + hashFloat(i * 13.7) * 18;
    const rot = hashFloat(i * 17.3) * Math.PI;

    const shade = hashFloat(i * 21.7);
    const r = Math.round(46 + shade * 32);
    const g = Math.round(68 + shade * 38);
    const b = Math.round(35 + shade * 20);
    ctx.fillStyle = `rgb(${r},${g},${b})`;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return c;
}

function makeGrassTuftCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  for (let i = 0; i < 24; i++) {
    const baseX = 36 + (i / 23) * 184;
    const lean = (hashFloat(i * 5.7) - 0.5) * 65;
    const h = 110 + hashFloat(i * 11.3) * 125;
    const shade = hashFloat(i * 3.1);
    const r = Math.round(62 + shade * 36);
    const g = Math.round(78 + shade * 32);
    const b = Math.round(40 + shade * 18);

    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.beginPath();
    ctx.moveTo(baseX - 6, 254);
    ctx.quadraticCurveTo(baseX + lean * 0.45, 254 - h * 0.55, baseX + lean, 254 - h);
    ctx.quadraticCurveTo(baseX + lean * 0.45 + 5, 254 - h * 0.55, baseX + 6, 254);
    ctx.closePath();
    ctx.fill();
  }
  return c;
}

function makeCypressFoliageCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 1024);

  // Dark central trunk/branches
  ctx.strokeStyle = '#33291f';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(256, 1012);
  ctx.lineTo(256, 80);
  ctx.stroke();

  // Tall slender Mediterranean cypress / Japanese cedar needle tufts
  for (let i = 0; i < 420; i++) {
    const t = hashFloat(i * 4.7 + 1); // 0 top .. 1 bottom
    const y = 55 + t * 910;
    // Tapered columnar flame silhouette
    const widthProfile = Math.sin(Math.pow(t, 0.78) * Math.PI * 0.92) * 155 + 16;
    const x = 256 + (hashFloat(i * 9.3 + 2) - 0.5) * 2 * widthProfile;
    const rx = 14 + hashFloat(i * 13.1) * 18;
    const ry = 22 + hashFloat(i * 17.7) * 24;
    const rot = (hashFloat(i * 23.3) - 0.5) * 0.45;

    const shade = hashFloat(i * 31.1);
    const r = Math.round(28 + shade * 24);
    const g = Math.round(52 + shade * 30);
    const b = Math.round(27 + shade * 16);
    ctx.fillStyle = `rgb(${r},${g},${b})`;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return c;
}

function makeRoofSolarCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Brushed architectural roof framing
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 512, 512);

  // Photovoltaic solar cell arrays in deep indigo/cobalt silicon
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      const px = 8 + col * 62;
      const py = 12 + row * 124;
      const grad = ctx.createLinearGradient(px, py, px + 56, py + 112);
      grad.addColorStop(0, '#10203a');
      grad.addColorStop(0.5, '#193259');
      grad.addColorStop(1, '#0d1a30');
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, 56, 112);

      // Fine silver busbars
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      for (let gx = px + 14; gx < px + 56; gx += 14) {
        ctx.beginPath();
        ctx.moveTo(gx, py);
        ctx.lineTo(gx, py + 112);
        ctx.stroke();
      }
      for (let gy = py + 28; gy < py + 112; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(px, gy);
        ctx.lineTo(px + 56, gy);
        ctx.stroke();
      }
    }
  }
  return c;
}

function makeCliffRockCanvas(): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      // Stratified horizontal basalt/sandstone cliff layers
      const strata = valueNoise2D(u * 4, v * 28 + Math.sin(u * 12) * 0.6);
      const crag = valueNoise2D(u * 22 + 5, v * 22 + 9);
      const fine = hash2D(x * 1.9, y * 2.3);
      const val = 68 + strata * 46 + crag * 28 + (fine - 0.5) * 22;
      const idx = (y * size + x) * 4;
      data[idx] = Math.min(180, val + 12);
      data[idx + 1] = Math.min(165, val + 2);
      data[idx + 2] = Math.min(145, val - 12);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeOceanWaterCanvas(): HTMLCanvasElement {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const swell = valueNoise2D(u * 12, v * 28);
      const ripple = valueNoise2D(u * 40 + 4, v * 65 + 7);
      const foam = ripple > 0.78 ? (ripple - 0.78) * 160 : 0;

      const r = 18 + swell * 16 + foam;
      const g = 74 + swell * 34 + foam;
      const b = 104 + swell * 38 + foam;
      const idx = (y * size + x) * 4;
      data[idx] = Math.min(235, r);
      data[idx + 1] = Math.min(242, g);
      data[idx + 2] = Math.min(248, b);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeBrakeDiscCanvas(): HTMLCanvasElement {
  // Authentic MotoGP Carbon-Carbon Brembo rotor (matte dark charcoal carbon ring + anodized aluminum carrier bell)
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#383c44';
  ctx.fillRect(0, 0, 256, 256);

  const cx = 128;
  const cy = 128;

  // Carbon friction surface subtle concentric brake pad glazing rings
  for (let r = 78; r <= 124; r += 2) {
    const shade = 52 + Math.round(hashFloat(r * 7.3) * 18);
    ctx.strokeStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Dark anodized CNC inner aluminum carrier spider
  ctx.fillStyle = '#12151c';
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.fill();

  // Machined spider cutouts
  ctx.fillStyle = '#262b35';
  for (let s = 0; s < 10; s++) {
    const th = (s / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(th) * 48, cy + Math.sin(th) * 48, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 10 titanium/gold floating bobbins
  for (let b = 0; b < 10; b++) {
    const theta = (b / 10) * Math.PI * 2;
    ctx.fillStyle = '#d4a017';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(theta) * 74, cy + Math.sin(theta) * 74, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(theta) * 74, cy + Math.sin(theta) * 74, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Carbon-disc perimeter cooling slots
  ctx.strokeStyle = '#181b20';
  ctx.lineWidth = 2.5;
  for (let a = 0; a < 24; a++) {
    const theta = (a / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(theta) * 84, cy + Math.sin(theta) * 84);
    ctx.lineTo(cx + Math.cos(theta + 0.14) * 118, cy + Math.sin(theta + 0.14) * 118);
    ctx.stroke();
  }

  return c;
}

function makeCarbonWeaveCanvas(): HTMLCanvasElement {
  // Authentic crisp 2x2 diagonal twill carbon fiber weave
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0e1015';
  ctx.fillRect(0, 0, 256, 256);

  const cell = 8;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const ix = x / cell;
      const iy = y / cell;
      const twillPhase = (ix + iy) % 4;
      const isWarp = twillPhase < 2;
      const g = ctx.createLinearGradient(x, y, x + cell, y + cell);
      if (isWarp) {
        g.addColorStop(0, '#2e3440');
        g.addColorStop(0.45, '#1d222b');
        g.addColorStop(1, '#101318');
      } else {
        g.addColorStop(0, '#101318');
        g.addColorStop(0.55, '#242a35');
        g.addColorStop(1, '#151920');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, y, cell - 0.5, cell - 0.5);
    }
  }
  return c;
}

function makeCarbonBumpCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  const cell = 8;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const twillPhase = (x / cell + y / cell) % 4;
      ctx.fillStyle = twillPhase < 2 ? '#b8b8b8' : '#585858';
      ctx.fillRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
    }
  }
  return c;
}

function makeTireSlickCanvas(): HTMLCanvasElement {
  // LatheGeometry U wraps circumference [0..1], V runs across sidewall->crown->sidewall [0..1]
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle heat-cycled rubber grain + scrubbed satin shoulder band
  for (let y = 0; y < 512; y += 2) {
    const v = y / 512;
    const crownDist = Math.abs(v - 0.5) * 2;
    if (crownDist < 0.72) {
      const scrubbed = crownDist > 0.28 && crownDist < 0.56 ? 4 : 0;
      const shade = 21 + scrubbed + Math.round(hashFloat(y * 3.7) * 8);
      ctx.fillStyle = `rgb(${shade},${shade + 1},${shade + 3})`;
      ctx.fillRect(0, y, 512, 2);
    }
  }

  // Faint center mold seam on crown
  ctx.fillStyle = 'rgba(42, 46, 54, 0.45)';
  ctx.fillRect(0, 254, 512, 3);

  // Michelin Power Slick yellow/blue sidewall branding + compound stripe
  ctx.fillStyle = 'rgba(234, 179, 8, 0.85)';
  ctx.fillRect(0, 44, 512, 5);
  ctx.fillRect(0, 463, 512, 5);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const xPos of [100, 256, 412]) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(xPos - 64, 60, 12, 16);
    ctx.fillRect(xPos - 64, 436, 12, 16);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.86)';
    ctx.font = 'italic bold 20px "Chakra Petch", Arial, sans-serif';
    ctx.fillText('MICHELIN', xPos + 6, 68);
    ctx.fillText('MICHELIN', xPos + 6, 444);
  }

  return c;
}

function makeTireBumpCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const n = hash2D(x * 2.7, y * 3.9);
      const val = Math.round(105 + n * 48);
      const idx = (y * 256 + x) * 4;
      img.data[idx] = val;
      img.data[idx + 1] = val;
      img.data[idx + 2] = val;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeRadiatorCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  // Recessed honeycomb aluminum MotoGP upper coolant + lower oil-cooler matrix
  ctx.fillStyle = '#0d1015';
  ctx.fillRect(0, 0, 256, 256);

  // Dense aluminum cooling fins
  for (let y = 2; y < 256; y += 3) {
    const isOilCooler = y > 176;
    const tone = isOilCooler ? (y % 6 === 0 ? '#575f6d' : '#252a33') : (y % 6 === 0 ? '#768294' : '#282e38');
    ctx.fillStyle = tone;
    ctx.fillRect(6, y, 244, 1.8);
  }

  // Vertical honeycomb serpentine waves & welded side end-tanks
  ctx.strokeStyle = 'rgba(180, 194, 212, 0.38)';
  ctx.lineWidth = 1.2;
  for (let x = 14; x < 244; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Brushed aluminum side core end-tanks & center divider bar (upper water rad / lower oil rad)
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(0, 0, 10, 256);
  ctx.fillRect(246, 0, 10, 256);
  ctx.fillStyle = '#1f242d';
  ctx.fillRect(0, 170, 256, 10);
  ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
  ctx.fillRect(0, 171, 256, 2);
  return c;
}

function makeSprocketCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  ctx.fillStyle = '#8b95a3';
  ctx.fillRect(0, 0, 256, 256);

  // Brushed radial CNC alloy ring
  const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 124);
  grad.addColorStop(0, '#475569');
  grad.addColorStop(0.28, '#94a3b8');
  grad.addColorStop(0.75, '#cbd5e1');
  grad.addColorStop(0.92, '#94a3b8');
  grad.addColorStop(1, '#334155');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  // Outer perimeter chain teeth shading
  for (let i = 0; i < 42; i++) {
    const th = (i / 42) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0 ? '#1e293b' : '#e2e8f0';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(th) * 120, cy + Math.sin(th) * 120, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6 CNC weight-reduction kidney cutouts
  ctx.fillStyle = '#0f172a';
  for (let s = 0; s < 6; s++) {
    const a0 = (s / 6) * Math.PI * 2 + 0.14;
    const a1 = ((s + 1) / 6) * Math.PI * 2 - 0.14;
    ctx.beginPath();
    ctx.arc(cx, cy, 88, a0, a1);
    ctx.arc(cx, cy, 46, a1, a0, true);
    ctx.closePath();
    ctx.fill();
  }

  // 6 titanium carrier bolts around inner hub
  for (let b = 0; b < 6; b++) {
    const th = (b / 6) * Math.PI * 2;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(th) * 32, cy + Math.sin(th) * 32, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(th) * 32, cy + Math.sin(th) * 32, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function makeRimDecalCanvas(): HTMLCanvasElement {
  // Cylinder rim circumference map: crisp forged black alloy lip + white/yellow MICHELIN & marchesini rim stickers
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#12151b';
  ctx.fillRect(0, 0, 512, 128);

  // Subtle machined rim lip highlight
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, 6, 512, 4);
  ctx.fillRect(0, 118, 512, 4);

  // Curved white/blue/yellow MICHELIN + marchesini rim lip decals repeated twice around wheel
  for (const xBase of [64, 320]) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(xBase - 22, 22, 16, 16);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(xBase - 22, 38, 16, 8);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'italic bold 22px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MICHELIN', xBase, 34);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.font = 'bold 14px "Chakra Petch", Arial, sans-serif';
    ctx.fillText('marchesini', xBase + 10, 94);
  }
  return c;
}

function makeCockpitDashCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#070a12';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 248, 120);

  // Top & side perimeter shift indicator LEDs matching MotoGP Marelli TFT dash
  const segColors = ['#22c55e', '#22c55e', '#22c55e', '#eab308', '#eab308', '#ef4444', '#ef4444', '#38bdf8'];
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = segColors[i];
    ctx.fillRect(20 + i * 27, 12, 20, 10);
  }
  for (let s = 0; s < 4; s++) {
    ctx.fillStyle = s < 2 ? '#38bdf8' : '#ef4444';
    ctx.fillRect(14, 30 + s * 22, 8, 14);
    ctx.fillRect(234, 30 + s * 22, 8, 14);
  }

  // Center TFT display frame
  ctx.fillStyle = '#0d1524';
  ctx.fillRect(30, 28, 196, 88);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 28, 196, 88);

  // Gear indicator + RPM arc + ECU map telemetry
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 54px "Chakra Petch", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 74, 76);

  ctx.fillStyle = '#22c55e';
  ctx.fillRect(114, 36, 98, 10);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('MAP A', 114, 62);
  ctx.fillStyle = '#facc15';
  ctx.fillText('TC 2  WC 1', 114, 84);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px monospace';
  ctx.fillText('LAP 1:45.8', 114, 104);
  return c;
}

function makeFairingBumpCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle recessed aerodynamic panel shutlines
  ctx.strokeStyle = '#353535';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 220);
  ctx.lineTo(512, 130);
  ctx.moveTo(190, 0);
  ctx.lineTo(155, 512);
  ctx.moveTo(350, 0);
  ctx.lineTo(310, 512);
  ctx.stroke();

  // Recessed radiator gill louvers
  ctx.fillStyle = '#242424';
  for (let v = 0; v < 4; v++) {
    ctx.fillRect(180 + v * 26, 330, 14, 46);
  }

  // Dzus quick-release fasteners
  ctx.fillStyle = '#4a4a4a';
  for (const [fx, fy] of [
    [168, 110],
    [162, 260],
    [332, 160],
    [320, 310],
  ]) {
    ctx.beginPath();
    ctx.arc(fx, fy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function makeBikeAoCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.55, '#f2f2f2');
  grad.addColorStop(0.85, '#b8b8b8');
  grad.addColorStop(1.0, '#858585');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return c;
}

function makeSuitBumpCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#828282';
  ctx.fillRect(0, 0, 512, 512);

  // Micro-perforated leather dimples on chest/back
  ctx.fillStyle = '#505050';
  for (let y = 120; y < 340; y += 8) {
    for (let x = 120; x < 392; x += 8) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Ribbed accordion stretch leather flex panels at lower back & shoulders
  for (let y = 344; y < 444; y += 10) {
    ctx.fillStyle = '#b4b4b4';
    ctx.fillRect(140, y, 232, 4);
    ctx.fillStyle = '#484848';
    ctx.fillRect(140, y + 4, 232, 3);
  }
  for (let x = 80; x < 126; x += 8) {
    ctx.fillStyle = '#afafaf';
    ctx.fillRect(x, 60, 3, 72);
    ctx.fillRect(512 - x, 60, 3, 72);
  }

  return c;
}

function makeSuitAoCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 120, 30, 128, 128, 150);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.7, '#e2e2e2');
  grad.addColorStop(1.0, '#9c9c9c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return c;
}

function makeContactShadowCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.85)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.46)');
  grad.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

function makeSponsorBannerCanvas(label: string, idx: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const styles = [
    { bg: '#0f274d', fg: '#f8fafc', accent: '#facc15' },
    { bg: '#111827', fg: '#facc15', accent: '#dc2626' },
    { bg: '#f8fafc', fg: '#b91c1c', accent: '#111827' },
    { bg: '#1e3a8a', fg: '#f8fafc', accent: '#38bdf8' },
    { bg: '#b91c1c', fg: '#f8fafc', accent: '#111827' },
    { bg: '#0f172a', fg: '#f8fafc', accent: '#38bdf8' },
  ];
  const st = styles[idx % styles.length];

  ctx.fillStyle = st.bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = st.accent;
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);

  ctx.fillStyle = st.fg;
  ctx.font = 'bold 58px "Chakra Petch", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.toUpperCase(), 256, 66);

  return c;
}

function makeCircuitRunoffTitleCanvas(circuitName: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 192);

  ctx.fillStyle = 'rgba(136, 19, 55, 0.80)';
  ctx.fillRect(28, 32, 968, 128);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 32, 968, 128);

  ctx.save();
  ctx.translate(512, 98);
  ctx.transform(1, 0, -0.15, 1, 0, 0);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 68px "Chakra Petch", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(circuitName.toUpperCase(), 0, 0);
  ctx.restore();

  return c;
}

function makePitBuildingCanvas(circuitName: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Architectural brushed composite aluminum cladding
  const wallGrad = ctx.createLinearGradient(0, 0, 0, 512);
  wallGrad.addColorStop(0, '#1e2530');
  wallGrad.addColorStop(0.42, '#2d3748');
  wallGrad.addColorStop(0.46, '#94a3b8');
  wallGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Vertical architectural cladding joints
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.lineWidth = 2;
  for (let x = 32; x < 1024; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Upper Paddock Club fascia + MotoGP circuit branding strip
  ctx.fillStyle = '#0b111c';
  ctx.fillRect(0, 0, 1024, 62);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 62, 1024, 12);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 26px "Chakra Petch", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${circuitName.toUpperCase()}  •  PADDOCK CLUB`, 512, 32);

  // Second-floor hospitality glass curtain wall with sky reflection & interior warm depth
  for (let i = 0; i < 8; i++) {
    const x = 18 + i * 126;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, 90, 114, 118);

    const glassGrad = ctx.createLinearGradient(x, 94, x + 110, 204);
    glassGrad.addColorStop(0, '#385778');
    glassGrad.addColorStop(0.45, '#1b314b');
    glassGrad.addColorStop(1, '#0e1928');
    ctx.fillStyle = glassGrad;
    ctx.fillRect(x + 4, 94, 106, 110);

    // Window mullions + subtle warm lounge lights inside
    ctx.fillStyle = 'rgba(253, 230, 138, 0.14)';
    ctx.fillRect(x + 12, 152, 88, 44);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x + 55, 94, 4, 110);
    ctx.fillRect(x + 4, 148, 106, 4);
  }

  // Pit garage header fascia beam with authentic 2026 MotoGP team garage bays
  ctx.fillStyle = '#bfc8d4';
  ctx.fillRect(0, 224, 1024, 42);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
  ctx.fillRect(0, 260, 1024, 6);

  const garageTeams = [
    { label: 'DUCATI', accent: '#dc2626' },
    { label: 'APRILIA', accent: '#be123c' },
    { label: 'KTM', accent: '#ea580c' },
    { label: 'YAMAHA', accent: '#1d4ed8' },
    { label: 'HONDA', accent: '#b91c1c' },
    { label: 'VR46', accent: '#ca8a04' },
    { label: 'GRESINI', accent: '#0284c7' },
    { label: 'TRACKHOUSE', accent: '#0369a1' },
  ];

  // 8 MotoGP Team Pit Garages: illuminated open workshop bays + closed shutter bays
  for (let i = 0; i < 8; i++) {
    const x = 18 + i * 126;
    const gTeam = garageTeams[i % garageTeams.length];
    ctx.fillStyle = '#090d14';
    ctx.fillRect(x, 266, 112, 246);

    if (i % 2 === 0 || i === 1) {
      // Illuminated open MotoGP garage interior (overhead LED battens, tool wall, telemetry rack, floor pad)
      const intGrad = ctx.createLinearGradient(x, 272, x, 512);
      intGrad.addColorStop(0, '#1e2736');
      intGrad.addColorStop(0.65, '#131922');
      intGrad.addColorStop(1, '#29303b');
      ctx.fillStyle = intGrad;
      ctx.fillRect(x + 4, 270, 104, 242);

      // Overhead garage fluorescent lighting bars
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.fillRect(x + 12, 276, 88, 6);
      // Team back-wall pit graphic banner & telemetry monitors
      ctx.fillStyle = gTeam.accent;
      ctx.fillRect(x + 10, 314, 92, 24);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 18, 360, 36, 26);
      ctx.fillRect(x + 60, 360, 36, 26);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x + 21, 363, 30, 18);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x + 63, 363, 30, 18);
      // Pit workbench / tool cabinet silhouette
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 10, 428, 92, 42);
    } else {
      ctx.fillStyle = '#222936';
      ctx.fillRect(x + 4, 270, 104, 242);
      ctx.fillStyle = '#323c4d';
      for (let s = 0; s < 8; s++) {
        ctx.fillRect(x + 6, 284 + s * 28, 100, 5);
      }
    }

    // Team fascia header plate above bay door
    ctx.fillStyle = gTeam.accent;
    ctx.fillRect(x + 4, 228, 104, 30);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(gTeam.label, x + 56, 244);
  }

  return c;
}

function makeGrandstandCrowdCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Realistic weathered concrete tiers + dark aluminum seat backs
  ctx.fillStyle = '#242a33';
  ctx.fillRect(0, 0, 512, 256);

  const fanColors = ['#7f8ea3', '#526075', '#872222', '#9e7417', '#25427d', '#2e3847', '#cbd5e1', '#1a1d24', '#185c57'];
  for (let row = 0; row < 14; row++) {
    const y = 8 + row * 18;
    ctx.fillStyle = '#151921';
    ctx.fillRect(0, y + 12, 512, 5);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.fillRect(0, y + 11, 512, 1);
    for (let col = 0; col < 64; col++) {
      // Concrete stairways & metal handrails every 16 seats
      if (col % 16 === 8) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(col * 8 + 1, y + 3, 6, 13);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(col * 8 + 3, y + 2, 1.5, 14);
        continue;
      }
      if (hash2D(col * 3.1, row * 7.7) < 0.30) {
        ctx.fillStyle = '#2e3744';
        ctx.fillRect(col * 8 + 1, y + 6, 5, 6);
        continue;
      }
      const color = fanColors[(row * 7 + col * 13) % fanColors.length];
      const x = col * 8 + 1;
      ctx.fillStyle = color;
      ctx.fillRect(x, y + 5, 5, 8);
      ctx.fillStyle = '#c4a680';
      ctx.fillRect(x + 1, y + 2, 3, 3);
    }
  }
  return c;
}

function makeGrandstandAoCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#727272');
  grad.addColorStop(0.35, '#a8a8a8');
  grad.addColorStop(1.0, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return c;
}

function makeBrakingBoardCanvas(meters: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 116px "Chakra Petch", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(meters, 128, 120);

  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 34px "Chakra Petch", Arial, sans-serif';
  ctx.fillText('METERS', 128, 204);
  return c;
}

function drawCarbonTwillPatch(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, ry, rw, rh);
  ctx.clip();
  ctx.fillStyle = '#101318';
  ctx.fillRect(rx, ry, rw, rh);
  ctx.strokeStyle = 'rgba(255,255,255,0.065)';
  ctx.lineWidth = 3;
  for (let x = rx - rh; x < rx + rw + rh; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, ry);
    ctx.lineTo(x + rh * 0.7, ry + rh);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMonsterClaw(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#22c55e';
  for (const [ox, lean, h] of [
    [-20, -0.06, 1.0],
    [0, 0.02, 1.1],
    [20, 0.08, 0.96],
  ]) {
    ctx.save();
    ctx.translate(ox, 0);
    ctx.rotate(lean);
    ctx.beginPath();
    ctx.moveTo(-6, -34 * h);
    ctx.lineTo(7, -30 * h);
    ctx.lineTo(3, 34 * h);
    ctx.lineTo(-5, 28 * h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawRedBullGraphic(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  tilt = 0
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Golden Red Bull sun disc
  const sunGrad = ctx.createRadialGradient(0, -2, 6, 0, 0, 44);
  sunGrad.addColorStop(0, '#fef08a');
  sunGrad.addColorStop(0.7, '#facc15');
  sunGrad.addColorStop(1, '#eab308');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fill();

  // Twin charging bulls silhouette facing center
  const drawBull = (dir: 1 | -1) => {
    ctx.save();
    ctx.scale(dir, 1);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.quadraticCurveTo(-18, -10, -34, -8);
    ctx.lineTo(-42, -16);
    ctx.lineTo(-30, -14);
    ctx.quadraticCurveTo(-22, -18, -12, -11);
    ctx.lineTo(-4, -3);
    ctx.lineTo(-10, 14);
    ctx.lineTo(-16, 14);
    ctx.lineTo(-13, 4);
    ctx.lineTo(-27, 6);
    ctx.lineTo(-34, 16);
    ctx.lineTo(-40, 14);
    ctx.lineTo(-32, 0);
    ctx.closePath();
    ctx.fill();

    // Horns & tail flourish
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.quadraticCurveTo(0, -14, -5, -18);
    ctx.moveTo(-36, -6);
    ctx.quadraticCurveTo(-48, -12, -52, -2);
    ctx.stroke();
    ctx.restore();
  };

  drawBull(1);
  drawBull(-1);
  ctx.restore();
}

function drawHondaWing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color = '#f8fafc'
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-34, 14);
  ctx.lineTo(36, 14);
  ctx.lineTo(28, 6);
  ctx.lineTo(-22, 6);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    const y0 = 2 - i * 6.5;
    const xEnd = 30 - i * 5;
    ctx.moveTo(-26 + i * 2, y0);
    ctx.lineTo(xEnd, y0 - 7);
    ctx.lineTo(xEnd - 4, y0 - 2);
    ctx.lineTo(-22 + i * 2, y0 + 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCamoPattern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colors: [string, string, string]
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = colors[0];
  ctx.fillRect(x, y, w, h);

  for (let i = 0; i < 24; i++) {
    const px0 = x + hashFloat(i * 13.7 + 1) * w;
    const py0 = y + hashFloat(i * 23.1 + 5) * h;
    const rw = 26 + hashFloat(i * 7.3) * 58;
    const rh = 14 + hashFloat(i * 11.9) * 32;
    ctx.fillStyle = i % 2 === 0 ? colors[1] : colors[2];
    ctx.beginPath();
    ctx.moveTo(px0, py0);
    ctx.lineTo(px0 + rw, py0 - rh * 0.25);
    ctx.lineTo(px0 + rw * 0.82, py0 + rh);
    ctx.lineTo(px0 - rw * 0.16, py0 + rh * 0.72);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawShellEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.beginPath();
  ctx.arc(0, -r * 0.1, r, Math.PI * 0.88, Math.PI * 0.12, false);
  ctx.lineTo(r * 0.35, r * 0.78);
  ctx.lineTo(-r * 0.35, r * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCarbonFairingOverlay(
  ctx: CanvasRenderingContext2D,
  rect: AtlasRect,
  opacity = 1
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  ctx.globalAlpha = opacity;
  ctx.fillStyle = '#101319';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = 'rgba(255,255,255,0.065)';
  ctx.lineWidth = 2;
  for (let x = rect.x - rect.h; x < rect.x + rect.w + rect.h; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, rect.y);
    ctx.lineTo(x + rect.h * 0.65, rect.y + rect.h);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFairingTechnicalDetails(
  ctx: CanvasRenderingContext2D,
  rect: AtlasRect,
  isRightSide: boolean
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();

  // Panel shutlines & recessed radiator / downwash aero shadow channels
  const ductX = isRightSide ? rect.x + rect.w * 0.42 : rect.x + rect.w * 0.24;
  const ductW = rect.w * 0.34;
  const ductGrad = ctx.createLinearGradient(ductX, rect.y + rect.h * 0.25, ductX + ductW, rect.y + rect.h * 0.72);
  ductGrad.addColorStop(0.0, 'rgba(0,0,0,0.0)');
  ductGrad.addColorStop(0.35, 'rgba(0,0,0,0.28)');
  ductGrad.addColorStop(0.65, 'rgba(0,0,0,0.12)');
  ductGrad.addColorStop(1.0, 'rgba(255,255,255,0.06)');
  ctx.fillStyle = ductGrad;
  ctx.fillRect(ductX, rect.y + rect.h * 0.24, ductW, rect.h * 0.50);

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = 2;
  const seam1 = isRightSide ? rect.x + rect.w * 0.68 : rect.x + rect.w * 0.32;
  const seam2 = isRightSide ? rect.x + rect.w * 0.36 : rect.x + rect.w * 0.64;
  ctx.beginPath();
  ctx.moveTo(seam1, rect.y);
  ctx.lineTo(seam1 + (isRightSide ? 16 : -16), rect.y + rect.h);
  ctx.moveTo(seam2, rect.y);
  ctx.lineTo(seam2 + (isRightSide ? 14 : -14), rect.y + rect.h);
  ctx.stroke();

  // Subtle recessed gill extraction louvers
  ctx.fillStyle = 'rgba(5, 7, 10, 0.88)';
  const gillStart = isRightSide ? rect.x + rect.w * 0.44 : rect.x + rect.w * 0.34;
  for (let g = 0; g < 3; g++) {
    ctx.fillRect(gillStart + g * 24, rect.y + rect.h * 0.68, 12, 34);
  }

  // Silver titanium Dzus quick-release fasteners
  ctx.fillStyle = '#cbd5e1';
  for (const [fx, fy] of [
    [seam1, rect.y + 42],
    [seam1, rect.y + 150],
    [seam2, rect.y + 62],
    [seam2, rect.y + 190],
  ]) {
    ctx.beginPath();
    ctx.arc(fx, fy, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSideFairingZone(
  ctx: CanvasRenderingContext2D,
  team: TeamPalette,
  rect: AtlasRect,
  isRightSide: boolean
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();

  // Base coat
  ctx.fillStyle = team.primaryHex;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

  // Helper to mirror graphic shapes cleanly while keeping typography 100% upright Left-to-Right!
  const px = (normFromFront: number): number =>
    isRightSide
      ? rect.x + rect.w * (1 - normFromFront)
      : rect.x + rect.w * normFromFront;
  const py = (normTop: number): number => rect.y + rect.h * normTop;
  const tilt = isRightSide ? 0.11 : -0.11;

  // Lower carbon ground-effect edge
  drawCarbonFairingOverlay(
    ctx,
    { x: rect.x, y: Math.round(py(0.79)), w: rect.w, h: Math.round(rect.h * 0.21) },
    0.95
  );

  if (team.pattern === 'ducati') {
    // Ducati Lenovo Centenary 2026: Glossy Rosso Corsa + dual white stripes + Lenovo + NetApp + GIVI + Shell + Monster
    ctx.fillStyle = '#12141a';
    ctx.beginPath();
    ctx.moveTo(px(0.42), py(0.58));
    ctx.lineTo(px(1.0), py(0.42));
    ctx.lineTo(px(1.0), py(1.0));
    ctx.lineTo(px(0.28), py(1.0));
    ctx.closePath();
    ctx.fill();

    // Dual white Centenario racing stripes sweeping down fairing shoulder
    ctx.fillStyle = '#f8fafc';
    for (const [yA, yB, yC, yD] of [
      [0.20, 0.11, 0.145, 0.24],
      [0.265, 0.175, 0.205, 0.30],
    ]) {
      ctx.beginPath();
      ctx.moveTo(px(0.04), py(yA));
      ctx.lineTo(px(0.94), py(yB));
      ctx.lineTo(px(0.94), py(yC));
      ctx.lineTo(px(0.04), py(yD));
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DUCATI', px(0.28), py(0.11));

    ctx.fillStyle = '#991b1b';
    ctx.fillRect(Math.min(px(0.26), px(0.54)), py(0.29), Math.abs(px(0.54) - px(0.26)), 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'italic bold 20px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.upperFairing, px(0.40), py(0.325));

    ctx.save();
    ctx.translate(px(0.50), py(0.53));
    ctx.rotate(tilt);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.sponsors.sideFairing, 0, 0);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 26px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.sideSubSponsor, 4, 42);
    ctx.restore();

    drawMonsterClaw(ctx, px(0.70), py(0.88), 0.68);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 16px "Chakra Petch", Arial, sans-serif';
    ctx.fillText('MONSTER', px(0.50), py(0.89));
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 14px "Chakra Petch", Arial, sans-serif';
    ctx.fillText('CARRERA', px(0.18), py(0.68));
    drawShellEmblem(ctx, px(0.15), py(0.87), 15);
  } else if (team.pattern === 'aprilia') {
    // Aprilia RS-GP26: Matte carbon black + bold red & purple flashes + diagonal white-to-red "aprilia" + sterilgarda + CAME + Castrol + FES
    drawCarbonFairingOverlay(ctx, rect, 0.96);

    ctx.fillStyle = '#e11d1e';
    ctx.beginPath();
    ctx.moveTo(px(0.03), py(0.20));
    ctx.lineTo(px(0.46), py(0.14));
    ctx.lineTo(px(0.84), py(0.30));
    ctx.lineTo(px(0.52), py(0.38));
    ctx.lineTo(px(0.03), py(0.42));
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = team.stripeHex;
    ctx.beginPath();
    ctx.moveTo(px(0.14), py(0.15));
    ctx.lineTo(px(0.95), py(0.11));
    ctx.lineTo(px(0.95), py(0.17));
    ctx.lineTo(px(0.18), py(0.21));
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.translate(px(0.52), py(0.53));
    ctx.rotate(tilt * 1.45);
    const aprGrad = ctx.createLinearGradient(-130, 0, 130, 0);
    aprGrad.addColorStop(0.0, '#f8fafc');
    aprGrad.addColorStop(0.54, '#f8fafc');
    aprGrad.addColorStop(0.60, '#ef4444');
    aprGrad.addColorStop(1.0, '#dc2626');
    ctx.fillStyle = aprGrad;
    ctx.font = 'italic bold 88px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('aprilia', 0, 0);
    ctx.restore();

    // Sterilgarda curved pill badge
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(Math.min(px(0.14), px(0.40)), py(0.25), Math.abs(px(0.40) - px(0.14)), 28, 6);
    ctx.fill();
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'italic bold 19px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(team.sponsors.sideSubSponsor, px(0.27), py(0.305));

    // Lower fairing CAME / Castrol / FES sponsor strip
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px "Chakra Petch", Arial, sans-serif';
    ctx.fillText('CAME', px(0.30), py(0.75));
    ctx.fillStyle = '#15803d';
    ctx.fillRect(Math.min(px(0.26), px(0.66)), py(0.83), Math.abs(px(0.66) - px(0.26)), 7);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.bellyPan, px(0.46), py(0.91));
    ctx.font = 'bold 18px "Chakra Petch", Arial, sans-serif';
    ctx.fillText('FES', px(0.68), py(0.91));
  } else if (team.pattern === 'monster') {
    // Monster Energy Yamaha 2026 (V4): Deep Yamaha blue + matte black camo pattern + neon green Monster claws + ENEOS + YAMALUBE
    drawCamoPattern(ctx, rect.x, rect.y, rect.w, rect.h, ['#090c12', '#171c26', '#222a38']);
    ctx.fillStyle = team.primaryHex;
    ctx.beginPath();
    ctx.moveTo(px(0.0), py(0.0));
    ctx.lineTo(px(0.72), py(0.0));
    ctx.lineTo(px(0.44), py(0.48));
    ctx.lineTo(px(0.0), py(0.48));
    ctx.closePath();
    ctx.fill();

    // Subtle geometric blue camo shards blending into matte black
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(px(0.56), py(0.14));
    ctx.lineTo(px(0.76), py(0.06));
    ctx.lineTo(px(0.68), py(0.28));
    ctx.closePath();
    ctx.fill();

    drawMonsterClaw(ctx, px(0.56), py(0.47), 1.38);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MONSTER', px(0.56), py(0.68));
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 16px "Chakra Petch", Arial, sans-serif';
    ctx.fillText('YAMALUBE', px(0.23), py(0.26));
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 21px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.bellyPan, px(0.48), py(0.90));
  } else if (team.pattern === 'redbull' || team.pattern === 'tech3') {
    // Red Bull KTM Factory / Tech3: Deep matte navy & vibrant KTM orange + Red Bull twin-bull sun + WP + MOTOREX
    ctx.fillStyle = team.secondaryHex;
    ctx.beginPath();
    ctx.moveTo(px(0.0), py(0.0));
    ctx.lineTo(px(0.56), py(0.0));
    ctx.lineTo(px(0.30), py(0.46));
    ctx.lineTo(px(0.0), py(0.46));
    ctx.closePath();
    ctx.fill();

    drawRedBullGraphic(ctx, px(0.56), py(0.46), 1.05, tilt);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic bold 40px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Red Bull', px(0.54), py(0.68));
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Chakra Petch", Arial, sans-serif';
    ctx.fillText('KTM', px(0.24), py(0.22));
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px "Chakra Petch", Arial, sans-serif';
    ctx.fillText('WP', px(0.20), py(0.58));
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 20px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.bellyPan, px(0.48), py(0.90));
  } else if (team.pattern === 'hrc' || team.pattern === 'castrol') {
    // Honda HRC Castrol 2026: Red/white/blue HRC tricolor + Castrol green & red lower fairing + Honda Wing
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(px(0.0), py(0.0));
    ctx.lineTo(px(0.44), py(0.0));
    ctx.lineTo(px(0.28), py(0.36));
    ctx.lineTo(px(0.0), py(0.36));
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(px(0.0), py(0.34));
    ctx.lineTo(px(1.0), py(0.20));
    ctx.lineTo(px(1.0), py(0.64));
    ctx.lineTo(px(0.0), py(0.68));
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.moveTo(px(0.0), py(0.64));
    ctx.lineTo(px(1.0), py(0.54));
    ctx.lineTo(px(1.0), py(0.80));
    ctx.lineTo(px(0.0), py(0.80));
    ctx.closePath();
    ctx.fill();

    drawHondaWing(ctx, px(0.54), py(0.28), 0.92, '#dc2626');

    ctx.save();
    ctx.translate(px(0.52), py(0.50));
    ctx.rotate(tilt);
    ctx.fillStyle = team.sponsorText === 'Pro Honda' ? '#1d4ed8' : '#15803d';
    ctx.font = 'italic bold 50px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.sponsors.sideFairing, 0, 0);
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 20px "Chakra Petch", Arial, sans-serif';
    ctx.fillText('HONDA HRC', 0, -34);
    ctx.restore();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(team.sponsors.bellyPan, px(0.48), py(0.90));
  } else if (team.pattern === 'vr46') {
    // Pertamina Enduro VR46 2026 ('Blackandlight'): Fluo neon yellow front/upper -> pitch-black lower & rear
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.moveTo(px(0.0), py(0.56));
    ctx.lineTo(px(0.46), py(0.36));
    ctx.lineTo(px(1.0), py(0.14));
    ctx.lineTo(px(1.0), py(0.82));
    ctx.lineTo(px(0.0), py(0.82));
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = team.stripeHex;
    ctx.beginPath();
    ctx.moveTo(px(0.0), py(0.54));
    ctx.lineTo(px(1.0), py(0.12));
    ctx.lineTo(px(1.0), py(0.165));
    ctx.lineTo(px(0.0), py(0.585));
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.translate(px(0.52), py(0.415));
    ctx.rotate(tilt);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(5, 7, 12, 0.92)';
    ctx.font = 'bold 42px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('PERTAMINA', 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PERTAMINA', 0, 0);
    ctx.font = 'bold 21px "Chakra Petch", Arial, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeText('ENDURO · VR46', 0, 31);
    ctx.fillStyle = '#e6f500';
    ctx.fillText('ENDURO · VR46', 0, 31);
    ctx.restore();
  } else if (team.pattern === 'gresini') {
    // BK8 Gresini 2026: Pastel sky-blue + metallic silver diagonal split with red trim pinstripes
    ctx.fillStyle = team.secondaryHex; // metallic silver
    ctx.beginPath();
    ctx.moveTo(px(0.40), py(0.0));
    ctx.lineTo(px(1.0), py(0.0));
    ctx.lineTo(px(1.0), py(0.80));
    ctx.lineTo(px(0.24), py(0.80));
    ctx.closePath();
    ctx.fill();

    // Red trim pinstripe borders
    ctx.fillStyle = team.stripeHex;
    ctx.beginPath();
    ctx.moveTo(px(0.38), py(0.0));
    ctx.lineTo(px(0.42), py(0.0));
    ctx.lineTo(px(0.26), py(0.80));
    ctx.lineTo(px(0.22), py(0.80));
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(px(0.0), py(0.34));
    ctx.lineTo(px(1.0), py(0.19));
    ctx.lineTo(px(1.0), py(0.23));
    ctx.lineTo(px(0.0), py(0.38));
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.translate(px(0.54), py(0.50));
    ctx.rotate(tilt);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'italic bold 56px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.sponsors.sideFairing, 0, 0);
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 21px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.sideSubSponsor, 0, 38);
    ctx.restore();
  } else if (team.pattern === 'trackhouse') {
    // Trackhouse Aprilia 2026: Gulf Heritage (#79 Ogura) vs Cobalt-Yellow Trackhouse Stars (#25 Fernandez)
    const isGulf = team.sponsorText === 'Gulf';
    ctx.fillStyle = team.secondaryHex;
    ctx.beginPath();
    ctx.moveTo(px(0.0), py(0.34));
    ctx.lineTo(px(1.0), py(0.16));
    ctx.lineTo(px(1.0), py(0.34));
    ctx.lineTo(px(0.0), py(0.54));
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = team.stripeHex;
    ctx.fillRect(Math.min(px(0.0), px(1.0)), py(0.56), rect.w, 12);

    if (isGulf) {
      // Signature white-rimmed Gulf Oil roundel badge
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(px(0.52), py(0.47), 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(px(0.52), py(0.47), 50, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'bold 38px "Chakra Petch", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Gulf', px(0.52), py(0.44));
    } else {
      ctx.save();
      ctx.translate(px(0.52), py(0.48));
      ctx.rotate(tilt);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic bold 48px "Chakra Petch", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(team.sponsors.sideFairing, 0, 0);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 21px "Chakra Petch", Arial, sans-serif';
      ctx.fillText(team.sponsors.sideSubSponsor, 0, 36);
      ctx.restore();
    }
  } else {
    // Prima Pramac Yamaha 2026 dynamic angled violet-blue livery
    ctx.fillStyle = team.secondaryHex;
    ctx.beginPath();
    ctx.moveTo(px(0.38), py(0.0));
    ctx.lineTo(px(1.0), py(0.0));
    ctx.lineTo(px(1.0), py(0.80));
    ctx.lineTo(px(0.22), py(0.80));
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = team.stripeHex;
    ctx.beginPath();
    ctx.moveTo(px(0.0), py(0.31));
    ctx.lineTo(px(1.0), py(0.16));
    ctx.lineTo(px(1.0), py(0.22));
    ctx.lineTo(px(0.0), py(0.37));
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.translate(px(0.52), py(0.49));
    ctx.rotate(tilt);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic bold 50px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.sponsors.sideFairing, 0, 0);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.sideSubSponsor, 0, 36);
    ctx.restore();
  }

  // Sculpted upper-to-lower fairing clearcoat shading
  const shade = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  shade.addColorStop(0.0, 'rgba(255,255,255,0.14)');
  shade.addColorStop(0.45, 'rgba(255,255,255,0.0)');
  shade.addColorStop(1.0, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = shade;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

  // Bellypan MICHELIN badge
  ctx.fillStyle = '#facc15';
  ctx.font = 'italic bold 16px "Chakra Petch", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MICHELIN', px(0.82), py(0.90));

  drawFairingTechnicalDetails(ctx, rect, isRightSide);
  ctx.restore();
}

function makeLiveryFairingCanvas(team: TeamPalette): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = LIVERY_ATLAS.size;
  c.height = LIVERY_ATLAS.size;
  const ctx = c.getContext('2d')!;

  // Base clearcoat fill
  ctx.fillStyle = team.primaryHex;
  ctx.fillRect(0, 0, 1024, 1024);

  // 1. Zone A & Zone B: Left & Right Side Fairings (both read Left-to-Right upright!)
  drawSideFairingZone(ctx, team, LIVERY_ATLAS.leftSide, false);
  drawSideFairingZone(ctx, team, LIVERY_ATLAS.rightSide, true);

  // 2. Zone C1: Front Nose, Number Plate, Stripes & Cheek Marks
  {
    const r = LIVERY_ATLAS.frontNose;
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();

    ctx.fillStyle =
      team.pattern === 'aprilia'
        ? '#12141a'
        : team.pattern === 'vr46'
          ? '#e6f500'
          : team.primaryHex;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    if (team.pattern === 'ducati') {
      // Twin Ducati Centenario white vertical nose stripes + dark air intake shadow at bottom
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(r.x + r.w * 0.40, r.y, 16, r.h * 0.72);
      ctx.fillRect(r.x + r.w * 0.54, r.y, 16, r.h * 0.72);
      ctx.fillStyle = '#12141a';
      ctx.fillRect(r.x + 28, r.y + r.h * 0.72, r.w - 56, r.h * 0.28);
    } else if (team.pattern === 'aprilia') {
      ctx.fillStyle = '#e11d1e';
      ctx.fillRect(r.x, r.y + r.h * 0.54, r.w, r.h * 0.30);
    } else if (team.pattern === 'gresini') {
      ctx.fillStyle = team.secondaryHex;
      ctx.fillRect(r.x + r.w * 0.36, r.y, r.w * 0.28, r.h);
      ctx.fillStyle = team.stripeHex;
      ctx.fillRect(r.x + r.w * 0.34, r.y, 5, r.h);
      ctx.fillRect(r.x + r.w * 0.64, r.y, 5, r.h);
    } else {
      ctx.fillStyle = team.secondaryHex;
      ctx.fillRect(r.x + r.w * 0.36, r.y + r.h * 0.65, r.w * 0.28, r.h * 0.35);
    }

    // Crisp Front Racing Number centered on nose cowl
    const numCx = r.x + r.w * 0.5;
    const numCy = r.y + r.h * 0.42;
    ctx.fillStyle = team.numberBgHex;
    ctx.beginPath();
    ctx.roundRect(numCx - 54, numCy - 40, 108, 80, 14);
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = team.pattern === 'vr46' ? '#e6f500' : '#ffffff';
    ctx.font = 'italic bold 66px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(team.bikeNumber), numCx, numCy + 4);

    // Nose crest manufacturer logo & cheek sponsor
    ctx.fillStyle = team.pattern === 'vr46' ? '#0b0d12' : '#f8fafc';
    ctx.font = 'bold 16px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.frontNose, numCx, r.y + 28);
    ctx.fillStyle = team.pattern === 'vr46' ? '#0b0d12' : '#e2e8f0';
    ctx.font = 'italic bold 14px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.upperFairing, r.x + 42, r.y + 68);
    ctx.fillText(team.sponsors.upperFairing, r.x + r.w - 42, r.y + 68);
    ctx.restore();
  }

  // 3. Zone C2: Bi-Plane Front Winglets (top plane) + Front Mudguard (Lenovo / crest) + Endplates (TIM)
  {
    const wt = LIVERY_ATLAS.wingTop;
    ctx.fillStyle = team.pattern === 'aprilia' || team.pattern === 'monster' ? '#12151c' : team.primaryHex;
    ctx.fillRect(wt.x, wt.y, wt.w, wt.h);
    ctx.fillStyle = team.stripeHex;
    ctx.fillRect(wt.x, wt.y + wt.h - 14, wt.w, 8);
    ctx.fillStyle = team.pattern === 'vr46' ? '#0b0d12' : '#ffffff';
    ctx.font = 'bold 34px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.sponsors.frontWinglets, wt.x + wt.w * 0.5, wt.y + wt.h * 0.46);

    const ff = LIVERY_ATLAS.frontFender;
    ctx.fillStyle = team.pattern === 'aprilia' ? '#12151c' : team.primaryHex;
    ctx.fillRect(ff.x, ff.y, ff.w, ff.h);
    if (team.pattern === 'ducati') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ff.x + ff.w * 0.44, ff.y, 10, ff.h);
      ctx.fillRect(ff.x + ff.w * 0.52, ff.y, 10, ff.h);
    }
    ctx.fillStyle = team.pattern === 'vr46' ? '#0b0d12' : '#ffffff';
    ctx.font = 'bold 28px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.frontFender, ff.x + ff.w * 0.5, ff.y + ff.h * 0.45);
    ctx.fillStyle = team.pattern === 'vr46' ? '#0b0d12' : '#f8fafc';
    ctx.font = 'bold 14px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.frontNose, ff.x + ff.w * 0.5, ff.y + ff.h * 0.78);

    const ep = LIVERY_ATLAS.wingEndplate;
    ctx.fillStyle =
      team.pattern === 'ducati'
        ? '#1d4ed8'
        : team.pattern === 'vr46'
          ? '#0b0d12'
          : team.secondaryHex;
    ctx.fillRect(ep.x, ep.y, ep.w, ep.h);
    ctx.fillStyle = team.pattern === 'gresini' ? '#dc2626' : '#f8fafc';
    ctx.fillRect(ep.x, ep.y, ep.w, 12);
    ctx.fillStyle = team.pattern === 'gresini' ? '#0f172a' : '#f8fafc';
    ctx.font = 'bold 32px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.wingletEndplates, ep.x + ep.w * 0.5, ep.y + ep.h * 0.58);
  }

  // 4. Zone D: Fuel Tank Top (Centenario twin stripes, Shell V-Power crest, DUCATI flanks, upright/cockpit tank pad)
  {
    const ft = LIVERY_ATLAS.fuelTank;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ft.x, ft.y, ft.w, ft.h);
    ctx.clip();

    if (team.pattern === 'monster') {
      drawCamoPattern(ctx, ft.x, ft.y, ft.w, ft.h, ['#090c12', '#1546b8', '#1a202c']);
    } else {
      ctx.fillStyle =
        team.pattern === 'aprilia'
          ? '#12151c'
          : team.pattern === 'vr46'
            ? '#0b0d12'
            : team.primaryHex;
      ctx.fillRect(ft.x, ft.y, ft.w, ft.h);
    }

    // Matte carbon knee grip lower skirts & front airbox neck
    drawCarbonFairingOverlay(ctx, { x: ft.x, y: ft.y, w: ft.w, h: 64 }, 0.92);
    drawCarbonFairingOverlay(ctx, { x: ft.x, y: ft.y + ft.h - 46, w: ft.w, h: 46 }, 0.92);

    if (team.pattern === 'ducati') {
      // Iconic twin white Ducati Centenario stripes down center spine
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ft.x + ft.w * 0.39, ft.y + 56, 36, ft.h - 90);
      ctx.fillRect(ft.x + ft.w * 0.54, ft.y + 56, 36, ft.h - 90);
      drawShellEmblem(ctx, ft.x + ft.w * 0.5, ft.y + 150, 22);
    } else if (team.pattern === 'vr46') {
      ctx.fillStyle = '#e6f500';
      ctx.fillRect(ft.x + ft.w * 0.42, ft.y + 56, 56, ft.h - 90);
    } else {
      ctx.fillStyle = team.stripeHex;
      ctx.fillRect(ft.x + ft.w * 0.46, ft.y + 56, 40, ft.h - 90);
    }

    // Tank pad (oriented facing rider / upside down from front, matching cockpit reference photo!)
    ctx.save();
    ctx.translate(ft.x + ft.w * 0.5, ft.y + 40);
    ctx.rotate(Math.PI);
    ctx.fillStyle = '#0f131a';
    ctx.fillRect(-105, -24, 210, 48);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.sponsors.tankPad, 0, 0);
    ctx.restore();

    // Left & Right Tank Shoulder Manufacturer Lettering (tops facing center stripe)
    ctx.fillStyle = team.pattern === 'gresini' ? '#0f172a' : '#ffffff';
    ctx.font = 'bold 24px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(ft.x + 112, ft.y + 158);
    ctx.rotate(Math.PI / 2);
    ctx.fillText(team.sponsors.fuelTank === 'Shell' ? 'DUCATI' : team.sponsors.fuelTank, 0, 0);
    ctx.restore();

    ctx.save();
    ctx.translate(ft.x + ft.w - 112, ft.y + 158);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(team.sponsors.fuelTank === 'Shell' ? 'DUCATI' : team.sponsors.fuelTank, 0, 0);
    ctx.restore();

    ctx.restore();
  }

  // 5. Zone E: Tail Left & Right Flanks (upright!), Tail Top Spine, Tail Aero Fins
  for (const isRight of [false, true]) {
    const tr = isRight ? LIVERY_ATLAS.rightTail : LIVERY_ATLAS.leftTail;
    ctx.save();
    ctx.beginPath();
    ctx.rect(tr.x, tr.y, tr.w, tr.h);
    ctx.clip();

    if (team.pattern === 'monster') {
      drawCamoPattern(ctx, tr.x, tr.y, tr.w, tr.h, ['#090c12', '#171c26', '#1546b8']);
    } else {
      ctx.fillStyle =
        team.pattern === 'aprilia' || team.pattern === 'vr46'
          ? '#0b0d12'
          : team.pattern === 'gresini'
            ? team.secondaryHex
            : team.primaryHex;
      ctx.fillRect(tr.x, tr.y, tr.w, tr.h);
    }

    // Carbon lower tail heat-shield section
    drawCarbonFairingOverlay(
      ctx,
      { x: tr.x, y: tr.y + Math.round(tr.h * 0.55), w: tr.w, h: Math.round(tr.h * 0.45) },
      0.95
    );

    ctx.fillStyle = team.pattern === 'gresini' ? '#0f172a' : '#f8fafc';
    ctx.font = 'bold 24px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.sponsors.tailSection, tr.x + tr.w * 0.52, tr.y + tr.h * 0.28);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 20px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.sideFairing, tr.x + tr.w * 0.52, tr.y + tr.h * 0.74);
    ctx.restore();
  }

  {
    const tt = LIVERY_ATLAS.tailTop;
    ctx.fillStyle =
      team.pattern === 'aprilia' || team.pattern === 'vr46'
        ? '#0b0d12'
        : team.primaryHex;
    ctx.fillRect(tt.x, tt.y, tt.w, tt.h);
    if (team.pattern === 'ducati') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(tt.x + tt.w * 0.34, tt.y, 24, tt.h);
      ctx.fillRect(tt.x + tt.w * 0.56, tt.y, 24, tt.h);
    } else {
      ctx.fillStyle = team.stripeHex;
      ctx.fillRect(tt.x + tt.w * 0.44, tt.y, 28, tt.h);
    }
    if (team.pattern === 'ducati' || team.pattern === 'monster') {
      drawMonsterClaw(ctx, tt.x + tt.w * 0.5, tt.y + tt.h * 0.52, 0.75);
    }

    const tf = LIVERY_ATLAS.tailFin;
    ctx.fillStyle =
      team.pattern === 'ducati'
        ? '#1d4ed8'
        : team.pattern === 'aprilia' || team.pattern === 'vr46'
          ? '#0b0d12'
          : team.primaryHex;
    ctx.fillRect(tf.x, tf.y, tf.w, tf.h);
    ctx.fillStyle = team.pattern === 'ducati' ? '#d9121a' : team.secondaryHex;
    ctx.fillRect(tf.x, tf.y + tf.h * 0.46, tf.w, tf.h * 0.54);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.sponsors.tailFins, tf.x + tf.w * 0.5, tf.y + tf.h * 0.25);
  }

  // 6. Zone F: Left/Right Bellypan & Swingarm Shroud Sponsor Strip
  for (const isRight of [false, true]) {
    const br = isRight ? LIVERY_ATLAS.rightBelly : LIVERY_ATLAS.leftBelly;
    drawCarbonFairingOverlay(ctx, br, 0.96);
    if (team.pattern === 'ducati' || team.pattern === 'monster') {
      drawMonsterClaw(ctx, br.x + 68, br.y + 64, 0.78);
    }
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.sponsors.bellyPan, br.x + br.w * 0.62, br.y + 64);
  }

  {
    const sw = LIVERY_ATLAS.swingarm;
    drawCarbonFairingOverlay(ctx, sw, 0.96);
    drawShellEmblem(ctx, sw.x + 64, sw.y + 64, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.sponsors.swingarm[1] || 'AKRAPOVIC', sw.x + 210, sw.y + 42);
    ctx.fillStyle = '#facc15';
    ctx.font = 'italic bold 24px "Chakra Petch", Arial, sans-serif';
    ctx.fillText('MICHELIN', sw.x + 210, sw.y + 94);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 30px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(team.sponsors.swingarm[2] || 'D.I.D', sw.x + 410, sw.y + 66);
  }

  // 7. Zone G: Perforated Titanium/Carbon Exhaust Heatshield & Accent Swatch
  {
    const ex = LIVERY_ATLAS.exhaustShield;
    drawCarbonFairingOverlay(ctx, ex, 0.96);

    // Metallic titanium/aluminum perforated baffle grille matching Aprilia SC-Project / Ducati Akrapovic guards
    ctx.fillStyle = '#525b68';
    ctx.beginPath();
    ctx.roundRect(ex.x + 28, ex.y + 18, ex.w * 0.44, ex.h - 36, 12);
    ctx.fill();
    ctx.fillStyle = '#090b10';
    for (let py = ex.y + 28; py < ex.y + ex.h - 24; py += 14) {
      for (let px = ex.x + 42; px < ex.x + ex.w * 0.44 + 16; px += 16) {
        const shift = ((py - ex.y) % 28 === 0) ? 0 : 8;
        ctx.beginPath();
        ctx.arc(px + shift, py, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Stainless M6 guard bolts
    ctx.fillStyle = '#cbd5e1';
    for (const [bx, by] of [
      [ex.x + 18, ex.y + 20],
      [ex.x + ex.w - 18, ex.y + 20],
      [ex.x + 18, ex.y + ex.h - 20],
      [ex.x + ex.w - 18, ex.y + ex.h - 20],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.sponsors.exhaustBrand, ex.x + ex.w * 0.72, ex.y + ex.h * 0.52);

    const ac = LIVERY_ATLAS.accentSolid;
    ctx.fillStyle = team.secondaryHex;
    ctx.fillRect(ac.x, ac.y, ac.w, ac.h);
  }

  return c;
}

function makeHelmetCanvas(team: TeamPalette): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Carbon twill shell base + custom aero livery
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  for (let x = -512; x < 1024; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 320, 512);
    ctx.stroke();
  }

  // Crown & side aero graphic sweep
  ctx.fillStyle = team.helmetHex;
  ctx.beginPath();
  ctx.moveTo(0, 74);
  ctx.lineTo(512, 34);
  ctx.lineTo(512, 344);
  ctx.lineTo(132, 382);
  ctx.lineTo(0, 260);
  ctx.closePath();
  ctx.fill();

  // Sharp contrast racing stripe & lightning chevron accent
  ctx.fillStyle = team.stripeHex;
  ctx.beginPath();
  ctx.moveTo(46, 206);
  ctx.lineTo(512, 122);
  ctx.lineTo(512, 182);
  ctx.lineTo(74, 258);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = team.primaryHex;
  ctx.beginPath();
  ctx.moveTo(116, 276);
  ctx.lineTo(512, 218);
  ctx.lineTo(512, 254);
  ctx.lineTo(132, 310);
  ctx.closePath();
  ctx.fill();

  // Metallic pinstripe border
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(50, 204);
  ctx.lineTo(512, 120);
  ctx.stroke();

  // Red Bull crown disc for Red Bull / Aprilia #89 / Tech3 riders
  if (team.pattern === 'redbull' || team.pattern === 'tech3' || team.bikeNumber === 89) {
    drawRedBullGraphic(ctx, 210, 122, 0.95, -0.18);
  }

  // Forehead aero scoop vents & visor rubber gasket seal
  ctx.fillStyle = '#07090d';
  ctx.fillRect(42, 66, 36, 18);
  ctx.fillRect(42, 98, 36, 18);
  ctx.fillRect(0, 412, 512, 100);

  // Brow visor strip sponsor
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(140, 396, 232, 24);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px "Chakra Petch", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(team.helmetBrand.toUpperCase(), 256, 408);

  // Rear number badge
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic bold 54px "Chakra Petch", Arial, sans-serif';
  ctx.fillText(String(team.bikeNumber), 432, 290);

  return c;
}

function makeRiderSuitCanvas(team: TeamPalette): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  // Base full-grain kangaroo leather
  const suitBase =
    team.pattern === 'aprilia'
      ? '#0e1118'
      : team.pattern === 'monster'
        ? '#0d1322'
        : team.suitHex;
  ctx.fillStyle = suitBase;
  ctx.fillRect(0, 0, 1024, 1024);

  // Dark Kevlar / Schoeller stretch gussets along inner arms, ribs & groin
  ctx.fillStyle = '#0f1218';
  ctx.fillRect(0, 0, 175, 1024);
  ctx.fillRect(849, 0, 175, 1024);
  ctx.fillRect(365, 650, 294, 374);

  // Pattern-specific authentic 2026 leather suit panel architecture
  if (team.pattern === 'ducati') {
    // Ducati Lenovo Centenary red-and-white racing suit with dual white stripes & chest armor
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(280, 160, 464, 105);
    ctx.fillRect(468, 0, 26, 1024);
    ctx.fillRect(530, 0, 26, 1024);
    ctx.fillStyle = '#11141b';
    ctx.fillRect(210, 560, 150, 240);
    ctx.fillRect(664, 560, 150, 240);
  } else if (team.pattern === 'aprilia') {
    // Aprilia Racing black-and-red/purple suit matching RS-GP26 rider
    ctx.fillStyle = '#e11d1e';
    ctx.beginPath();
    ctx.moveTo(190, 150);
    ctx.lineTo(834, 150);
    ctx.lineTo(790, 315);
    ctx.lineTo(234, 315);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = team.stripeHex;
    ctx.fillRect(204, 315, 616, 18);
    ctx.fillStyle = '#e11d1e';
    ctx.fillRect(216, 600, 130, 260);
    ctx.fillRect(678, 600, 130, 260);
  } else if (team.pattern === 'redbull' || team.pattern === 'tech3') {
    // Orange-and-navy Red Bull KTM suit with solar bull chest graphic
    ctx.fillStyle = '#ff5a00';
    ctx.fillRect(190, 120, 644, 175);
    ctx.fillRect(204, 580, 140, 280);
    ctx.fillRect(680, 580, 140, 280);
    drawRedBullGraphic(ctx, 512, 206, 1.08, 0);
  } else if (team.pattern === 'monster') {
    // Deep Yamaha blue + matte black camo panels + neon green Monster claw
    drawCamoPattern(ctx, 180, 290, 664, 480, ['#090c12', '#171c26', '#1546b8']);
    ctx.fillStyle = '#1546b8';
    ctx.fillRect(195, 90, 634, 195);
    drawMonsterClaw(ctx, 512, 395, 1.3);
  } else if (team.pattern === 'hrc' || team.pattern === 'castrol') {
    // HRC tricolor red/white/blue + Castrol green chest/thigh panels
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(205, 135, 614, 150);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(205, 285, 614, 72);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(205, 580, 150, 280);
    ctx.fillRect(669, 580, 150, 280);
    drawHondaWing(ctx, 512, 198, 1.1, '#dc2626');
  } else if (team.pattern === 'vr46') {
    // VR46 Blackandlight fluo yellow upper + pitch-black lower suit
    ctx.fillStyle = '#e6f500';
    ctx.fillRect(185, 60, 654, 285);
    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(185, 345, 654, 679);
    ctx.fillStyle = '#e6f500';
    ctx.fillRect(204, 345, 40, 520);
    ctx.fillRect(780, 345, 40, 520);
  } else if (team.pattern === 'gresini') {
    // Gresini pastel sky-blue + metallic silver chest/leg panels with red trim lines
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(210, 145, 604, 140);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(210, 138, 604, 10);
    ctx.fillRect(210, 285, 604, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(206, 580, 140, 250);
    ctx.fillRect(678, 580, 140, 250);
  } else {
    ctx.fillStyle = team.secondaryHex;
    ctx.fillRect(246, 175, 532, 84);
  }

  // Micro-perforated chest/back leather ventilation
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  for (let y = 230; y < 650; y += 14) {
    for (let x = 240; x < 784; x += 14) {
      ctx.fillRect(x, y, 3, 3);
    }
  }

  // Accordion flex ribs (lumbar & shoulder blades)
  for (let y = 678; y < 854; y += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(270, y, 484, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(270, y + 5, 484, 5);
  }

  // Contrast outer shoulder/leg piping stripes
  ctx.fillStyle = team.stripeHex;
  ctx.fillRect(198, 0, 36, 1024);
  ctx.fillRect(790, 0, 36, 1024);

  // Sponsor badge & rider race number integrated into leather chest/back
  const chestTextCol =
    team.pattern === 'ducati' || team.pattern === 'hrc' || team.pattern === 'castrol' || team.pattern === 'gresini' || team.pattern === 'vr46'
      ? '#0f172a'
      : '#f8fafc';
  if (team.pattern !== 'redbull' && team.pattern !== 'tech3') {
    ctx.fillStyle = chestTextCol;
    ctx.font = 'bold 34px "Chakra Petch", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.sponsorText.toUpperCase(), 512, 214);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic bold 110px "Chakra Petch", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(team.bikeNumber), 512, 425);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = 'italic bold 24px "Chakra Petch", Arial, sans-serif';
  ctx.fillText(team.suitBrand.toLowerCase(), 512, 530);

  // Molded shoulder/elbow/chest leather panel shading & titanium TPU protection cups
  const chestShade = ctx.createLinearGradient(0, 120, 0, 560);
  chestShade.addColorStop(0, 'rgba(255,255,255,0.10)');
  chestShade.addColorStop(0.5, 'rgba(0,0,0,0.0)');
  chestShade.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = chestShade;
  ctx.fillRect(198, 120, 628, 440);

  // Double-stitched leather seam outline
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 3;
  ctx.strokeRect(198, 14, 628, 996);

  return c;
}

export function createProceduralTextures(
  renderer: THREE.WebGLRenderer,
  kerbPalette: [string, string, string],
  sponsors: string[],
  terrainStyle: TerrainStyleId = 'tuscany',
  circuitName = 'Mugello Circuit',
  lightingMode: 'daylight' | 'night' = 'daylight'
): ProceduralTextureBundle {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const skyMap = new THREE.CanvasTexture(makeSkyPanoramaCanvas(lightingMode));
  skyMap.colorSpace = THREE.SRGBColorSpace;
  skyMap.mapping = THREE.EquirectangularReflectionMapping;
  skyMap.needsUpdate = true;

  const asphaltMap = configureColorTex(makeAsphaltAlbedo(), 1, 320, maxAniso);
  const asphaltRoughnessMap = configureDataTex(makeAsphaltRoughness(), 1, 320, maxAniso);
  const asphaltBumpMap = configureDataTex(makeAsphaltBump(), 2, 320, maxAniso);
  const asphaltAoMap = configureDataTex(makeAsphaltAo(), 1, 1, maxAniso);
  const runoffMap = configureColorTex(makeRunoffCanvas(), 2, 240, maxAniso);

  const kerbMap = configureColorTex(makeKerbCanvas(kerbPalette), 1, 220, maxAniso);
  const kerbBumpMap = configureDataTex(makeKerbBumpCanvas(), 1, 220, maxAniso);
  const startFinishMap = configureColorTex(makeStartFinishCanvas(), 1, 1, maxAniso);
  startFinishMap.wrapS = THREE.ClampToEdgeWrapping;
  startFinishMap.wrapT = THREE.ClampToEdgeWrapping;

  const gridSlotMap = configureColorTex(makeGridSlotCanvas(), 1, 1, maxAniso);
  gridSlotMap.wrapS = THREE.ClampToEdgeWrapping;
  gridSlotMap.wrapT = THREE.ClampToEdgeWrapping;

  const gridNumbersAtlas = configureColorTex(makeGridNumbersAtlasCanvas(), 1, 1, maxAniso);
  gridNumbersAtlas.wrapS = THREE.ClampToEdgeWrapping;
  gridNumbersAtlas.wrapT = THREE.ClampToEdgeWrapping;

  const pitLaneDeckMap = configureColorTex(makePitLaneDeckCanvas(), 1, 1, maxAniso);
  pitLaneDeckMap.wrapS = THREE.ClampToEdgeWrapping;
  pitLaneDeckMap.wrapT = THREE.ClampToEdgeWrapping;

  const pitWallTimingMap = configureColorTex(makePitWallTimingCanvas(), 1, 1, maxAniso);
  pitWallTimingMap.wrapS = THREE.ClampToEdgeWrapping;
  pitWallTimingMap.wrapT = THREE.ClampToEdgeWrapping;

  const pitSpeedSignMap = configureColorTex(makePitSpeedSignCanvas(), 1, 1, maxAniso);
  pitSpeedSignMap.wrapS = THREE.ClampToEdgeWrapping;
  pitSpeedSignMap.wrapT = THREE.ClampToEdgeWrapping;

  const pitExitSignMap = configureColorTex(makePitExitSignCanvas(), 1, 1, maxAniso);
  pitExitSignMap.wrapS = THREE.ClampToEdgeWrapping;
  pitExitSignMap.wrapT = THREE.ClampToEdgeWrapping;

  const terrainMap = configureColorTex(makeSatelliteTerrainCanvas(terrainStyle), 36, 36, maxAniso);
  const gravelMap = configureColorTex(makeGravelCanvas(), 14, 140, maxAniso);
  const barrierMap = configureColorTex(makeBarrierCanvas(), 4, 1, maxAniso);

  const catchFenceMap = configureColorTex(makeCatchFenceCanvas(), 6, 1, maxAniso);
  const palmFrondMap = configureColorTex(makePalmFrondCanvas(), 1, 1, maxAniso);
  palmFrondMap.wrapS = THREE.ClampToEdgeWrapping;
  palmFrondMap.wrapT = THREE.ClampToEdgeWrapping;

  const foliageClusterMap = configureColorTex(makeFoliageClusterCanvas(), 1, 1, maxAniso);
  foliageClusterMap.wrapS = THREE.ClampToEdgeWrapping;
  foliageClusterMap.wrapT = THREE.ClampToEdgeWrapping;

  const cypressFoliageMap = configureColorTex(makeCypressFoliageCanvas(), 1, 1, maxAniso);
  cypressFoliageMap.wrapS = THREE.ClampToEdgeWrapping;
  cypressFoliageMap.wrapT = THREE.ClampToEdgeWrapping;

  const grassTuftMap = configureColorTex(makeGrassTuftCanvas(), 1, 1, maxAniso);
  grassTuftMap.wrapS = THREE.ClampToEdgeWrapping;
  grassTuftMap.wrapT = THREE.ClampToEdgeWrapping;

  const roofSolarMap = configureColorTex(makeRoofSolarCanvas(), 4, 2, maxAniso);
  const cliffRockMap = configureColorTex(makeCliffRockCanvas(), 8, 2, maxAniso);
  const oceanWaterMap = configureColorTex(makeOceanWaterCanvas(), 14, 6, maxAniso);

  const brakeDiscMap = configureColorTex(makeBrakeDiscCanvas(), 1, 1, maxAniso);
  brakeDiscMap.wrapS = THREE.ClampToEdgeWrapping;
  brakeDiscMap.wrapT = THREE.ClampToEdgeWrapping;

  const sprocketMap = configureColorTex(makeSprocketCanvas(), 1, 1, maxAniso);
  sprocketMap.wrapS = THREE.ClampToEdgeWrapping;
  sprocketMap.wrapT = THREE.ClampToEdgeWrapping;

  const rimDecalMap = configureColorTex(makeRimDecalCanvas(), 1, 1, maxAniso);

  const carbonMap = configureColorTex(makeCarbonWeaveCanvas(), 6, 6, maxAniso);
  const carbonBumpMap = configureDataTex(makeCarbonBumpCanvas(), 6, 6, maxAniso);

  const tireMap = configureColorTex(makeTireSlickCanvas(), 1, 1, maxAniso);
  const tireBumpMap = configureDataTex(makeTireBumpCanvas(), 4, 2, maxAniso);

  const radiatorMap = configureColorTex(makeRadiatorCanvas(), 2, 2, maxAniso);
  const dashMap = configureColorTex(makeCockpitDashCanvas(), 1, 1, maxAniso);
  dashMap.wrapS = THREE.ClampToEdgeWrapping;
  dashMap.wrapT = THREE.ClampToEdgeWrapping;

  const fairingBumpMap = configureDataTex(makeFairingBumpCanvas(), 1, 1, maxAniso);
  fairingBumpMap.wrapS = THREE.ClampToEdgeWrapping;
  fairingBumpMap.wrapT = THREE.ClampToEdgeWrapping;

  const bikeAoMap = configureDataTex(makeBikeAoCanvas(), 1, 1, maxAniso);
  bikeAoMap.wrapS = THREE.ClampToEdgeWrapping;
  bikeAoMap.wrapT = THREE.ClampToEdgeWrapping;

  const suitBumpMap = configureDataTex(makeSuitBumpCanvas(), 1, 1, maxAniso);
  suitBumpMap.wrapS = THREE.ClampToEdgeWrapping;
  suitBumpMap.wrapT = THREE.ClampToEdgeWrapping;

  const suitAoMap = configureDataTex(makeSuitAoCanvas(), 1, 1, maxAniso);
  suitAoMap.wrapS = THREE.ClampToEdgeWrapping;
  suitAoMap.wrapT = THREE.ClampToEdgeWrapping;

  const contactShadowMap = new THREE.CanvasTexture(makeContactShadowCanvas());
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  contactShadowMap.needsUpdate = true;

  const pitBuildingMap = configureColorTex(makePitBuildingCanvas(circuitName), 2, 1, maxAniso);
  const circuitTitleMap = configureColorTex(makeCircuitRunoffTitleCanvas(circuitName), 1, 1, maxAniso);
  circuitTitleMap.wrapS = THREE.ClampToEdgeWrapping;
  circuitTitleMap.wrapT = THREE.ClampToEdgeWrapping;

  const grandstandCrowdMap = configureColorTex(makeGrandstandCrowdCanvas(), 2, 1, maxAniso);
  const grandstandAoMap = configureDataTex(makeGrandstandAoCanvas(), 1, 1, maxAniso);
  grandstandAoMap.wrapS = THREE.ClampToEdgeWrapping;
  grandstandAoMap.wrapT = THREE.ClampToEdgeWrapping;

  const brakingMarkerMaps = ['200', '100', '50'].map((m) => {
    const tex = configureColorTex(makeBrakingBoardCanvas(m), 1, 1, maxAniso);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  });

  const sponsorMaps = sponsors.map((name, idx) => {
    const tex = configureColorTex(makeSponsorBannerCanvas(name, idx), 1, 1, maxAniso);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  });

  const liveryMaps = new Map<string, THREE.CanvasTexture>();
  const suitMaps = new Map<string, THREE.CanvasTexture>();
  const helmetMaps = new Map<string, THREE.CanvasTexture>();
  for (const team of MOTOGP_TEAMS) {
    const livTex = configureColorTex(makeLiveryFairingCanvas(team), 1, 1, maxAniso);
    livTex.wrapS = THREE.ClampToEdgeWrapping;
    livTex.wrapT = THREE.ClampToEdgeWrapping;
    liveryMaps.set(team.liveryId, livTex);

    const suitTex = configureColorTex(makeRiderSuitCanvas(team), 1, 1, maxAniso);
    suitTex.wrapS = THREE.ClampToEdgeWrapping;
    suitTex.wrapT = THREE.ClampToEdgeWrapping;
    suitMaps.set(team.liveryId, suitTex);

    const helmTex = configureColorTex(makeHelmetCanvas(team), 1, 1, maxAniso);
    helmTex.wrapS = THREE.ClampToEdgeWrapping;
    helmTex.wrapT = THREE.ClampToEdgeWrapping;
    helmetMaps.set(team.liveryId, helmTex);
  }

  return {
    skyMap,
    asphaltMap,
    asphaltRoughnessMap,
    asphaltBumpMap,
    asphaltAoMap,
    runoffMap,
    kerbMap,
    kerbBumpMap,
    startFinishMap,
    gridSlotMap,
    gridNumbersAtlas,
    pitLaneDeckMap,
    pitWallTimingMap,
    pitSpeedSignMap,
    pitExitSignMap,
    terrainMap,
    gravelMap,
    barrierMap,
    catchFenceMap,
    palmFrondMap,
    foliageClusterMap,
    cypressFoliageMap,
    grassTuftMap,
    roofSolarMap,
    cliffRockMap,
    oceanWaterMap,
    brakeDiscMap,
    sprocketMap,
    rimDecalMap,
    carbonMap,
    carbonBumpMap,
    tireMap,
    tireBumpMap,
    radiatorMap,
    dashMap,
    fairingBumpMap,
    bikeAoMap,
    suitBumpMap,
    suitAoMap,
    contactShadowMap,
    pitBuildingMap,
    circuitTitleMap,
    grandstandCrowdMap,
    grandstandAoMap,
    brakingMarkerMaps,
    sponsorMaps,
    liveryMaps,
    suitMaps,
    helmetMaps,
    dispose: () => {
      skyMap.dispose();
      asphaltMap.dispose();
      asphaltRoughnessMap.dispose();
      asphaltBumpMap.dispose();
      asphaltAoMap.dispose();
      runoffMap.dispose();
      kerbMap.dispose();
      kerbBumpMap.dispose();
      startFinishMap.dispose();
      gridSlotMap.dispose();
      gridNumbersAtlas.dispose();
      pitLaneDeckMap.dispose();
      pitWallTimingMap.dispose();
      pitSpeedSignMap.dispose();
      pitExitSignMap.dispose();
      terrainMap.dispose();
      gravelMap.dispose();
      barrierMap.dispose();
      catchFenceMap.dispose();
      palmFrondMap.dispose();
      foliageClusterMap.dispose();
      cypressFoliageMap.dispose();
      grassTuftMap.dispose();
      roofSolarMap.dispose();
      cliffRockMap.dispose();
      oceanWaterMap.dispose();
      brakeDiscMap.dispose();
      sprocketMap.dispose();
      rimDecalMap.dispose();
      carbonMap.dispose();
      carbonBumpMap.dispose();
      tireMap.dispose();
      tireBumpMap.dispose();
      radiatorMap.dispose();
      dashMap.dispose();
      fairingBumpMap.dispose();
      bikeAoMap.dispose();
      suitBumpMap.dispose();
      suitAoMap.dispose();
      contactShadowMap.dispose();
      pitBuildingMap.dispose();
      circuitTitleMap.dispose();
      grandstandCrowdMap.dispose();
      grandstandAoMap.dispose();
      brakingMarkerMaps.forEach((t) => t.dispose());
      sponsorMaps.forEach((t) => t.dispose());
      liveryMaps.forEach((t) => t.dispose());
      suitMaps.forEach((t) => t.dispose());
      helmetMaps.forEach((t) => t.dispose());
    },
  };
}
