import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import {
  MAX_RIDERS,
  MOTOGP_TEAMS,
  PaceMode,
  RaceEngineState,
  ReplayFrame,
  RiderState,
  stepRaceEngine,
  stepReplayPlayback,
} from '../game/raceEngine';
import type { ManufacturerId } from '../data/motogpAssetsDb';
import { CircuitDefinition, sampleTrackAt } from '../game/circuits';
import { createProceduralTextures, ProceduralTextureBundle } from '../three/textures';
import {
  createSharedBikeGeometries,
  buildBikeInstance,
  applyBikeLivery,
  setBikeLod,
  BikeInstanceRig,
} from '../three/bikeModel';
import { buildCircuitEnvironment, BuiltCircuitScene } from '../three/circuitBuilder';
import type { MotoGPAudioEngine } from '../audio/raceAudio';
import {
  AUTO_CAM_SEQUENCE,
  CameraMode,
  CameraObjectTracker,
  CameraOutputPose,
  extractTrackedObjectSnapshot,
  smoothDampVec3,
  TrackedObjectSnapshot,
  TrackStationHint,
} from '../three/cameraTracker';

export type { CameraMode };
export type GraphicsQuality = 'high' | 'ultra';
export type BikeInspectionAngle =
  | 'three_quarter'
  | 'front'
  | 'rear'
  | 'left'
  | 'right'
  | 'top'
  | 'cockpit'
  | 'drivetrain';

export interface BikeInspectionState {
  active: boolean;
  liveryId: string;
  angle: BikeInspectionAngle;
  showRider: boolean;
}

export interface HudSnapshot {
  phase: RaceEngineState['phase'];
  raceNumber: number;
  circuitId: CircuitDefinition['id'];
  countdownSec: number;
  finishHoldSec: number;
  elapsedSec: number;
  currentLap: number;
  viewerCount: number;
  activeCamera: CameraMode;
  autoCamActive: boolean;
  overtakeAlert: RaceEngineState['activeOvertake'];
  giftOverlay: RaceEngineState['lastGiftOverlay'];
  winnerSnapshot: RaceEngineState['winnerSnapshot'];
  replay: {
    active: boolean;
    mode: 'instant' | 'last_overtake';
    progress: number;
    paused: boolean;
    frameSec: number;
    available: boolean;
    hasOvertake: boolean;
  };
  standings: Array<{
    slotIndex: number;
    bikeNumber: number;
    rank: number;
    rankDelta: number;
    displayName: string;
    username: string;
    isViewer: boolean;
    giftPoints: number;
    boostPower: number;
    attackActive: boolean;
    paceMode: PaceMode;
    tireHealth: number;
    tireTempC: number;
    tireGripPct: number;
    tyreCompound: 'S' | 'M' | 'H';
    frontForkTravelMm: number;
    rearShockTravelMm: number;
    currentSector: 1 | 2 | 3;
    lastSectorTimesMs: [number | null, number | null, number | null];
    lastLapSec: number | null;
    gapToLeaderSec: number;
    leanDegrees: number;
    speedKmh: number;
    speedTrapKmh: number;
    teamPrimaryHex: string;
    teamName: string;
    teamLiveryId: string;
    manufacturer: ManufacturerId;
    motorcycleModel: string;
    worldX: number;
    worldZ: number;
  }>;
}

interface MotoGPScene3DProps {
  engineRef: React.MutableRefObject<RaceEngineState>;
  cameraMode: CameraMode;
  autoCam: boolean;
  overtakeAutoFocus: boolean;
  graphicsQuality: GraphicsQuality;
  focusedSlot: number | null;
  onEffectiveCameraChange: (cam: CameraMode) => void;
  onHudTick: (snapshot: HudSnapshot) => void;
  paused: boolean;
  audioEngine?: MotoGPAudioEngine | null;
  showRiderLabels?: boolean;
  bikeInspection?: BikeInspectionState;
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _desiredUp = new THREE.Vector3(0, 1, 0);
const _smoothUp = new THREE.Vector3(0, 1, 0);
const _camVel = new THREE.Vector3();
const _lookVel = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _bikePos = new THREE.Vector3();
const _trackedSnapshot: TrackedObjectSnapshot = {
  objectId: 'init',
  worldPos: new THREE.Vector3(),
  forwardDir: new THREE.Vector3(0, 0, 1),
  leanAngle: 0,
  pitchAngle: 0,
  boostPower: 0,
  speedMps: 0,
  lapT: 0,
};
const _stationHint: TrackStationHint = {
  x: 0,
  y: 0,
  z: 0,
  nx: 1,
  nz: 0,
  curvature: 0,
  defaultSide: -1,
};
const _camPoseOut: CameraOutputPose = {
  position: new THREE.Vector3(),
  lookAt: new THREE.Vector3(),
  up: new THREE.Vector3(0, 1, 0),
  fov: 50,
  trackedPos: new THREE.Vector3(),
  trackedForward: new THREE.Vector3(0, 0, 1),
};

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

// Procedural HDR Sky-Dome Scene (Daylight sky or Lusail Night stadium floodlight HDR array) for realistic reflections
function buildOutdoorEnvironmentTexture(
  renderer: THREE.WebGLRenderer,
  lightingMode: 'daylight' | 'night'
): THREE.Texture {
  const envScene = new THREE.Scene();

  const domeGeo = new THREE.SphereGeometry(40, 24, 16);
  const domeMat = new THREE.MeshBasicMaterial({
    color: lightingMode === 'night' ? 0x070b14 : 0x7ea2ca,
    side: THREE.BackSide,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);

  const groundGeo = new THREE.CircleGeometry(38, 24);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshBasicMaterial({
    color: lightingMode === 'night' ? 0x14171f : 0x262b24,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.y = -2;

  const horizonGeo = new THREE.CylinderGeometry(36, 36, 12, 24, 1, true);
  const horizonMat = new THREE.MeshBasicMaterial({
    color: lightingMode === 'night' ? 0x1b2130 : 0xd9e3ec,
    side: THREE.BackSide,
  });
  const horizon = new THREE.Mesh(horizonGeo, horizonMat);
  horizon.position.y = 3;

  envScene.add(dome, ground, horizon);

  const disposables: Array<{ dispose: () => void }> = [
    domeGeo,
    domeMat,
    groundGeo,
    groundMat,
    horizonGeo,
    horizonMat,
  ];

  if (lightingMode === 'night') {
    // 16 bright HDR stadium floodlight light-banks + 2 warm paddock glow panels (Lusail International Circuit)
    const bankGeo = new THREE.PlaneGeometry(3.8, 1.8);
    const bankMatMain = new THREE.MeshBasicMaterial({
      color: new THREE.Color(6.2, 6.5, 7.2),
      side: THREE.DoubleSide,
    });
    const bankMatWarm = new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.6, 2.8, 1.9),
      side: THREE.DoubleSide,
    });
    disposables.push(bankGeo, bankMatMain, bankMatWarm);

    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const radius = i % 2 === 0 ? 31 : 28;
      const y = i % 2 === 0 ? 15 : 21;
      const bank = new THREE.Mesh(bankGeo, bankMatMain);
      bank.position.set(Math.cos(ang) * radius, y, Math.sin(ang) * radius);
      bank.lookAt(0, 0, 0);
      envScene.add(bank);
    }

    const paddockGeo = new THREE.PlaneGeometry(16, 4.5);
    const paddock1 = new THREE.Mesh(paddockGeo, bankMatWarm);
    paddock1.position.set(22, 4.5, 0);
    paddock1.lookAt(0, 1, 0);
    const paddock2 = new THREE.Mesh(paddockGeo, bankMatWarm);
    paddock2.position.set(-22, 4.5, 0);
    paddock2.lookAt(0, 1, 0);
    envScene.add(paddock1, paddock2);
    disposables.push(paddockGeo);
  } else {
    // Bright HDR solar key disc + soft overhead cloud light boxes
    const sunGeo = new THREE.CircleGeometry(4.5, 16);
    const sunMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6.5, 6.1, 5.2) });
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.set(16, 22, 12);
    sun.lookAt(0, 0, 0);

    const cloudGeo = new THREE.PlaneGeometry(24, 10);
    const cloudMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.2, 2.3, 2.45),
      side: THREE.DoubleSide,
    });
    const cloud1 = new THREE.Mesh(cloudGeo, cloudMat);
    cloud1.position.set(-14, 20, -10);
    cloud1.lookAt(0, 0, 0);
    const cloud2 = new THREE.Mesh(cloudGeo, cloudMat);
    cloud2.position.set(8, 24, -14);
    cloud2.lookAt(0, 0, 0);

    envScene.add(sun, cloud1, cloud2);
    disposables.push(sunGeo, sunMat, cloudGeo, cloudMat);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(envScene, 0.035).texture;
  pmrem.dispose();
  for (const d of disposables) {
    d.dispose();
  }
  return envTex;
}

export const MotoGPScene3D: React.FC<MotoGPScene3DProps> = ({
  engineRef,
  cameraMode,
  autoCam,
  overtakeAutoFocus,
  graphicsQuality,
  focusedSlot,
  onEffectiveCameraChange,
  onHudTick,
  paused,
  audioEngine,
  showRiderLabels = true,
  bikeInspection,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const tagLayerRef = useRef<HTMLDivElement | null>(null);

  const propsRef = useRef({
    cameraMode,
    autoCam,
    overtakeAutoFocus,
    graphicsQuality,
    focusedSlot,
    onEffectiveCameraChange,
    onHudTick,
    paused,
    audioEngine,
    showRiderLabels,
    bikeInspection,
  });
  propsRef.current = {
    cameraMode,
    autoCam,
    overtakeAutoFocus,
    graphicsQuality,
    focusedSlot,
    onEffectiveCameraChange,
    onHudTick,
    paused,
    audioEngine,
    showRiderLabels,
    bikeInspection,
  };

  useEffect(() => {
    const mountEl = containerRef.current;
    if (!mountEl) return;

    const isSoftwareGl = detectSoftwareWebGL();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: isSoftwareGl,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setScissorTest(false);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const initW = Math.max(1, mountEl.clientWidth);
    const initH = Math.max(1, mountEl.clientHeight);
    const applyPixelRatio = (q: GraphicsQuality) => {
      const cap = q === 'ultra' ? 2.0 : 1.5;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, cap));
      renderer.setSize(Math.max(1, mountEl.clientWidth), Math.max(1, mountEl.clientHeight));
    };
    applyPixelRatio(propsRef.current.graphicsQuality);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xc7d2de, 0.00105);

    const dayEnvTexture = buildOutdoorEnvironmentTexture(renderer, 'daylight');
    const nightEnvTexture = buildOutdoorEnvironmentTexture(renderer, 'night');
    scene.environment = dayEnvTexture;
    scene.environmentIntensity = propsRef.current.graphicsQuality === 'ultra' ? 1.25 : 1.0;

    // 3-Point Realistic Outdoor Daylight Rig
    const hemiLight = new THREE.HemisphereLight(0xc8dcf0, 0x3b402d, 0.90);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5e4, 2.40);
    sunLight.position.set(140, 190, 110);
    sunLight.castShadow = !isSoftwareGl;
    scene.add(sunLight);
    scene.add(sunLight.target);

    if (!isSoftwareGl) {
      sunLight.shadow.mapSize.set(2048, 2048);
      sunLight.shadow.camera.near = 10;
      sunLight.shadow.camera.far = 480;
      const d = 140;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0004;
      sunLight.shadow.normalBias = 0.018;
      sunLight.shadow.radius = propsRef.current.graphicsQuality === 'ultra' ? 2.4 : 1.5;
    }

    const rimLight = new THREE.DirectionalLight(0xb8d4f0, 0.48);
    rimLight.position.set(-120, 90, -140);
    scene.add(rimLight);

    const applySceneLighting = (lightingMode: 'daylight' | 'night') => {
      const isUltra = propsRef.current.graphicsQuality === 'ultra';
      if (lightingMode === 'night') {
        scene.fog = new THREE.FogExp2(0x111927, 0.00082);
        scene.environment = nightEnvTexture;
        scene.environmentIntensity = isUltra ? 1.38 : 1.12;
        hemiLight.color.setHex(0x6488b8);
        hemiLight.groundColor.setHex(0x1f1914);
        hemiLight.intensity = 0.92;
        sunLight.color.setHex(0xdcebff);
        sunLight.intensity = 2.65;
        rimLight.color.setHex(0x93c5fd);
        rimLight.intensity = 0.68;
        renderer.toneMappingExposure = 1.12;
      } else {
        scene.fog = new THREE.FogExp2(0xc7d2de, 0.00105);
        scene.environment = dayEnvTexture;
        scene.environmentIntensity = isUltra ? 1.25 : 1.0;
        hemiLight.color.setHex(0xc8dcf0);
        hemiLight.groundColor.setHex(0x3b402d);
        hemiLight.intensity = 0.90;
        sunLight.color.setHex(0xfff5e4);
        sunLight.intensity = 2.40;
        rimLight.color.setHex(0xb8d4f0);
        rimLight.intensity = 0.48;
        renderer.toneMappingExposure = 1.04;
      }
    };

    // Main broadcast camera (all 8 modes use unified Object3D tracking)
    const mainCam = new THREE.PerspectiveCamera(50, initW / initH, 0.3, 1500);
    const gridTargetObject = new THREE.Object3D();
    scene.add(gridTargetObject);
    const cameraTracker = new CameraObjectTracker();

    // ULTRA HDR Post-Processing Pipeline (Bloom + ACESFilmic Output + SMAA Anti-Aliasing)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let smaaPass: SMAAPass | null = null;
    if (!isSoftwareGl) {
      const pr = renderer.getPixelRatio();
      const rt = new THREE.WebGLRenderTarget(initW * pr, initH * pr, {
        type: THREE.HalfFloatType,
      });
      composer = new EffectComposer(renderer, rt);
      composer.setPixelRatio(pr);
      composer.addPass(new RenderPass(scene, mainCam));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.14, 0.26, 0.96);
      composer.addPass(bloomPass);
      smaaPass = new SMAAPass();
      composer.addPass(smaaPass);
      composer.addPass(new OutputPass());
    }

    // Build shared bike geometries & 22 sculpted bikes
    const bikeGeos = createSharedBikeGeometries();
    let currentCircuitId = engineRef.current.circuitId;
    applySceneLighting(engineRef.current.circuit.def.lightingMode);
    let textures: ProceduralTextureBundle = createProceduralTextures(
      renderer,
      engineRef.current.circuit.def.kerbPalette,
      engineRef.current.circuit.def.sponsorNames,
      engineRef.current.circuit.def.terrainStyle,
      engineRef.current.circuit.def.name,
      engineRef.current.circuit.def.lightingMode
    );
    scene.background = textures.skyMap;
    let builtCircuit: BuiltCircuitScene = buildCircuitEnvironment(
      engineRef.current.circuit,
      textures,
      !isSoftwareGl
    );
    scene.add(builtCircuit.group);

    const bikeRigs: BikeInstanceRig[] = [];
    for (let i = 0; i < MAX_RIDERS; i++) {
      const team = MOTOGP_TEAMS[i % MOTOGP_TEAMS.length];
      const rig = buildBikeInstance(bikeGeos, team, textures, !isSoftwareGl, isSoftwareGl);
      rig.root.visible = false;
      scene.add(rig.root);
      bikeRigs.push(rig);
    }

    // Isolated 3D Bike Inspection Showroom Stage (below track Y so zero terrain bleed)
    const SHOWROOM_Y = -240;
    const showroomBgColor = new THREE.Color(0xe5e7eb);
    const showroomGroup = new THREE.Group();
    showroomGroup.position.set(0, SHOWROOM_Y, 0);
    showroomGroup.visible = false;
    scene.add(showroomGroup);

    const studioFloorGeo = new THREE.CircleGeometry(14, 48);
    studioFloorGeo.rotateX(-Math.PI / 2);
    const studioFloorMat = new THREE.MeshStandardMaterial({
      color: 0xe3e6ea,
      roughness: 0.92,
      metalness: 0.02,
    });
    const studioFloorMesh = new THREE.Mesh(studioFloorGeo, studioFloorMat);
    studioFloorMesh.receiveShadow = !isSoftwareGl;
    showroomGroup.add(studioFloorMesh);

    const showroomRig = buildBikeInstance(
      bikeGeos,
      MOTOGP_TEAMS[0],
      textures,
      !isSoftwareGl,
      isSoftwareGl
    );
    showroomRig.paddockStandGroup.visible = true;
    showroomRig.leanPivot.position.set(0, 0.022, 0);
    showroomRig.leanPivot.rotation.set(0.012, 0, 0);
    showroomRig.shadowDisc.position.set(0, 0.005, 0);
    setBikeLod(showroomRig, true);
    showroomGroup.add(showroomRig.root);

    // Interactive orbit drag state for 3D Bike Inspection Showroom
    let showroomDragging = false;
    let showroomLastX = 0;
    let showroomLastY = 0;
    let showroomYawOffset = 0;
    let showroomPitchOffset = 0;
    let showroomZoomFactor = 1;
    let wasInspectionActive = false;
    let lastInspectionAngle: BikeInspectionAngle | null = null;

    const onShowroomPointerDown = (ev: PointerEvent) => {
      if (!propsRef.current.bikeInspection?.active) return;
      showroomDragging = true;
      showroomLastX = ev.clientX;
      showroomLastY = ev.clientY;
    };
    const onShowroomPointerMove = (ev: PointerEvent) => {
      if (!showroomDragging || !propsRef.current.bikeInspection?.active) return;
      const dx = ev.clientX - showroomLastX;
      const dy = ev.clientY - showroomLastY;
      showroomLastX = ev.clientX;
      showroomLastY = ev.clientY;
      showroomYawOffset -= dx * 0.0085;
      showroomPitchOffset = THREE.MathUtils.clamp(showroomPitchOffset + dy * 0.006, -0.45, 0.72);
    };
    const onShowroomPointerUp = () => {
      showroomDragging = false;
    };
    const onShowroomWheel = (ev: WheelEvent) => {
      if (!propsRef.current.bikeInspection?.active) return;
      ev.preventDefault();
      showroomZoomFactor = THREE.MathUtils.clamp(
        showroomZoomFactor + ev.deltaY * 0.001,
        0.55,
        1.75
      );
    };
    renderer.domElement.addEventListener('pointerdown', onShowroomPointerDown);
    window.addEventListener('pointermove', onShowroomPointerMove);
    window.addEventListener('pointerup', onShowroomPointerUp);
    renderer.domElement.addEventListener('wheel', onShowroomWheel, { passive: false });

    // Create 22 reusable floating DOM tag nodes (zero per-frame allocations)
    interface TagPoolItem {
      root: HTMLDivElement;
      badge: HTMLDivElement;
      row: HTMLDivElement;
      rankSpan: HTMLSpanElement;
      nameSpan: HTMLSpanElement;
      visible: boolean;
      mode: 'none' | 'dot' | 'label';
      lastRank: number;
      lastName: string;
      lastBg: string;
    }
    const tagPool: TagPoolItem[] = [];
    if (tagLayerRef.current) {
      tagLayerRef.current.innerHTML = '';
      for (let i = 0; i < MAX_RIDERS; i++) {
        const root = document.createElement('div');
        root.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;will-change:transform;display:none;';

        const badge = document.createElement('div');
        badge.style.cssText =
          "width:20px;height:20px;border-radius:999px;background:#dc2626;color:#ffffff;border:1.5px solid #f8fafc;font-family:'Chakra Petch',sans-serif;font-weight:700;font-size:10px;display:none;align-items:center;justify-content:center;box-shadow:0 2px 5px rgba(0,0,0,0.55);";

        const row = document.createElement('div');
        row.style.cssText =
          'display:none;align-items:center;gap:4px;white-space:nowrap;font-family:"Chakra Petch",sans-serif;font-size:11px;font-weight:700;color:#ffffff;text-shadow:0 1px 3px rgba(0,0,0,0.95),0 0 6px rgba(0,0,0,0.85);';

        const rankSpan = document.createElement('span');
        rankSpan.style.cssText =
          'background:#1e293b;color:#fff;padding:0 4px;border-radius:2px;font-size:10px;line-height:14px;box-shadow:0 1px 3px rgba(0,0,0,0.65);';

        const nameSpan = document.createElement('span');
        row.appendChild(rankSpan);
        row.appendChild(nameSpan);
        root.appendChild(badge);
        root.appendChild(row);
        tagLayerRef.current.appendChild(root);

        tagPool.push({
          root,
          badge,
          row,
          rankSpan,
          nameSpan,
          visible: false,
          mode: 'none',
          lastRank: -1,
          lastName: '',
          lastBg: '',
        });
      }
    }

    let smoothCamInitialized = false;

    const rebuildCircuitIfNeeded = () => {
      const eng = engineRef.current;
      if (eng.circuitId === currentCircuitId) return;
      currentCircuitId = eng.circuitId;

      scene.remove(builtCircuit.group);
      builtCircuit.dispose();
      textures.dispose();

      applySceneLighting(eng.circuit.def.lightingMode);
      textures = createProceduralTextures(
        renderer,
        eng.circuit.def.kerbPalette,
        eng.circuit.def.sponsorNames,
        eng.circuit.def.terrainStyle,
        eng.circuit.def.name,
        eng.circuit.def.lightingMode
      );
      scene.background = textures.skyMap;
      for (const rig of bikeRigs) {
        rig.currentLiveryId = '';
      }
      builtCircuit = buildCircuitEnvironment(eng.circuit, textures, !isSoftwareGl);
      scene.add(builtCircuit.group);

      // Reset object-tracking camera rig cleanly for the new circuit coordinates
      smoothCamInitialized = false;
      cameraTracker.reset(-builtCircuit.paddockSide);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, mainCam);
    }

    // Resize handling
    const handleResize = () => {
      if (!mountEl) return;
      const w = Math.max(1, mountEl.clientWidth);
      const h = Math.max(1, mountEl.clientHeight);
      mainCam.aspect = w / h;
      mainCam.updateProjectionMatrix();
      applyPixelRatio(propsRef.current.graphicsQuality);
      if (composer) {
        composer.setPixelRatio(renderer.getPixelRatio());
        composer.setSize(w, h);
        if (bloomPass) bloomPass.resolution.set(w, h);
      }
      renderer.render(scene, mainCam);
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(mountEl);

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let hudEmitTimer = 0;
    let autoCamCycleTimer = 0;
    let autoCamIdx = 0;
    const autoCamSequence = AUTO_CAM_SEQUENCE;
    let lastReportedCam: CameraMode = propsRef.current.cameraMode;
    let lastQuality: GraphicsQuality = propsRef.current.graphicsQuality;
    let smoothFov = 50;
    const currentLookTarget = new THREE.Vector3();
    let lastShadowBounds = 140;

    let lastAutoFocusSlot: number | null = null;
    let lastAutoFocusHold = 0;

    const getFocusRider = (eng: RaceEngineState, dt: number): RiderState | null => {
      if (eng.riders.length === 0) {
        lastAutoFocusSlot = null;
        return null;
      }
      if (propsRef.current.focusedSlot !== null) {
        const manual = eng.riders[propsRef.current.focusedSlot];
        if (manual) {
          lastAutoFocusSlot = manual.slotIndex;
          return manual;
        }
      }
      if (propsRef.current.overtakeAutoFocus && eng.activeOvertake) {
        const passer = eng.riders[eng.activeOvertake.passerSlot];
        if (passer) {
          lastAutoFocusSlot = passer.slotIndex;
          lastAutoFocusHold = 0;
          return passer;
        }
      }

      lastAutoFocusHold += dt;
      const currentFocus = lastAutoFocusSlot !== null ? eng.riders[lastAutoFocusSlot] : null;
      const leader = eng.standings[0] || eng.riders[0] || null;

      if (!currentFocus) {
        lastAutoFocusSlot = leader?.slotIndex ?? null;
        lastAutoFocusHold = 0;
        return leader;
      }

      // Hysteresis: avoid flicking camera back and forth when riders battle side-by-side
      const boosted = eng.standings.find((r) => r.boostTimer > 0);
      const desired = boosted || leader;
      if (desired && desired.slotIndex !== currentFocus.slotIndex) {
        const gap = desired.totalProgress - currentFocus.totalProgress;
        if (gap > 0.002 || (lastAutoFocusHold > 1.2 && (boosted || currentFocus.boostTimer <= 0))) {
          lastAutoFocusSlot = desired.slotIndex;
          lastAutoFocusHold = 0;
          return desired;
        }
      }
      return currentFocus;
    };

    const resolveEffectiveCamera = (eng: RaceEngineState, dt: number): CameraMode => {
      const { cameraMode: manualCam, autoCam: isAuto, overtakeAutoFocus } = propsRef.current;

      if (overtakeAutoFocus && eng.activeOvertake && eng.phase === 'racing') {
        const overtakeCams: readonly CameraMode[] = [4, 8, 2, 3, 1, 7];
        const chosen: CameraMode = overtakeCams[eng.activeOvertake.id % overtakeCams.length];
        if (chosen !== lastReportedCam) {
          lastReportedCam = chosen;
          propsRef.current.onEffectiveCameraChange(chosen);
        }
        return chosen;
      }

      if (!isAuto) {
        if (manualCam !== lastReportedCam) {
          lastReportedCam = manualCam;
          propsRef.current.onEffectiveCameraChange(manualCam);
        }
        return manualCam;
      }

      autoCamCycleTimer += dt;
      const curMode = autoCamSequence[autoCamIdx] ?? 2;
      const holdLimit = curMode === 3 ? 8.0 : curMode === 4 || curMode === 8 ? 7.5 : 8.5;
      if (autoCamCycleTimer >= holdLimit) {
        autoCamCycleTimer = 0;
        autoCamIdx = (autoCamIdx + 1) % autoCamSequence.length;
      }
      const nextCam = autoCamSequence[autoCamIdx] ?? 2;
      if (nextCam !== lastReportedCam) {
        lastReportedCam = nextCam;
        propsRef.current.onEffectiveCameraChange(nextCam);
      }
      return nextCam;
    };

    const updateBikeVisuals = (
      eng: RaceEngineState,
      dt: number,
      quality: GraphicsQuality,
      replayFrame: ReplayFrame | null
    ) => {
      const lightsGreen = eng.phase === 'racing' || eng.phase === 'finished';
      for (const bulb of builtCircuit.startLights) {
        bulb.material = lightsGreen ? builtCircuit.startLightMatGreen : builtCircuit.startLightMatRed;
      }

      const lodThresholdSq = quality === 'ultra' ? 85 * 85 : 44 * 44;

      for (let i = 0; i < MAX_RIDERS; i++) {
        const rig = bikeRigs[i];
        if (i >= eng.riders.length) {
          rig.root.visible = false;
          continue;
        }
        rig.root.visible = true;
        const r = eng.riders[i];
        applyBikeLivery(rig, r.team, textures, bikeGeos);

        const rf = replayFrame ? replayFrame.riders[i] : null;
        const worldX = rf ? rf.worldX : r.worldX;
        const worldY = rf ? rf.worldY : r.worldY;
        const worldZ = rf ? rf.worldZ : r.worldZ;
        const headingRad = rf ? rf.headingRad : r.headingRad;
        const leanAngle = rf ? rf.leanAngle : r.leanAngle;
        const pitchAngle = rf ? rf.pitchAngle : r.pitchAngle;
        const slopeAngle = rf ? rf.slopeAngle : r.slopeAngle;
        const speedMps = rf ? rf.speedMps : r.speedMps;
        const frontForkTravelMm = rf ? rf.frontForkTravelMm : r.frontForkTravelMm;
        const rearShockTravelMm = rf ? rf.rearShockTravelMm : r.rearShockTravelMm;

        // Asphalt surface sits at worldY + 0.088; keep tires strictly above asphalt across all lean/pitch angles
        rig.root.position.set(worldX, worldY + 0.092, worldZ);
        rig.root.rotation.y = headingRad;

        _bikePos.set(worldX, worldY, worldZ);
        const distSq = mainCam.position.distanceToSquared(_bikePos);
        setBikeLod(rig, distSq < lodThresholdSq);

        // Compensate vertical drop of wide tire shoulder when leaning and front/rear tire drop under pitch
        const absLean = Math.abs(leanAngle);
        const tireLeanLift = Math.sin(absLean) * 0.088;
        const pitchLift = Math.abs(Math.sin(pitchAngle)) * 0.72;
        rig.leanPivot.position.y = tireLeanLift + pitchLift;
        rig.leanPivot.rotation.z = leanAngle;
        rig.leanPivot.rotation.x = pitchAngle + slopeAngle;
        rig.shadowDisc.position.x = -Math.sin(leanAngle) * 0.32;

        // Real-time spring-damper front fork & rear shock compression animation
        rig.frontSuspensionGroup.position.y = -(frontForkTravelMm - 36) * 0.00055;
        rig.rearSuspensionGroup.position.y = -(rearShockTravelMm - 34) * 0.00050;

        // Realistic MotoGP body hang-off + aero tuck on straights + braking sit-up + horizon-level helmet
        const speedNorm = Math.min(1, speedMps / 82);
        const straightTuck = (1 - Math.min(1, absLean * 2.2)) * speedNorm * 0.12;
        const brakeLift = Math.max(0, pitchAngle) * 1.1;

        rig.riderHangPivot.position.x = -Math.sin(leanAngle) * 0.165;
        rig.riderHangPivot.position.y = -Math.abs(Math.sin(leanAngle)) * 0.024 - straightTuck * 0.24;
        rig.riderHangPivot.rotation.z = leanAngle * 0.06;

        rig.torsoPivot.rotation.x = -0.48 + straightTuck - brakeLift;
        rig.torsoPivot.rotation.y = -leanAngle * 0.22;
        rig.torsoPivot.rotation.z = leanAngle * 0.16;
        rig.helmetGroup.position.x = -Math.sin(leanAngle) * 0.06;
        rig.helmetGroup.position.y = 1.132 - straightTuck * 0.45 + brakeLift * 0.22;
        rig.helmetGroup.rotation.y = -leanAngle * 0.42;
        rig.helmetGroup.rotation.z = -leanAngle * 0.44;

        // Dynamic elbow-out cornering posture
        const rightLean = Math.max(0, leanAngle);
        const leftLean = Math.max(0, -leanAngle);
        rig.rightArmPivot.rotation.z = -rightLean * 0.34;
        rig.leftArmPivot.rotation.z = leftLean * 0.34;

        // Articulated inside knee-down via hip abduction (keeps feet planted high on rearset pegs above tarmac)
        rig.rightLegPivot.rotation.z = -rightLean * 0.16 + 0.03;
        rig.rightLegPivot.rotation.y = -rightLean * 0.44;
        rig.leftLegPivot.rotation.z = leftLean * 0.16 - 0.03;
        rig.leftLegPivot.rotation.y = leftLean * 0.44;

        const wheelSpin = speedMps * dt * 3.1;
        rig.frontWheel.rotation.x += wheelSpin;
        rig.rearWheel.rotation.x += wheelSpin;
      }
    };

    const updateTagOverlay = (
      eng: RaceEngineState,
      activeCam: CameraMode,
      width: number,
      height: number
    ) => {
      const showLabels = propsRef.current.showRiderLabels !== false;
      for (let i = 0; i < MAX_RIDERS; i++) {
        const item = tagPool[i];
        if (!item) continue;
        if (!showLabels || i >= eng.riders.length) {
          if (item.visible) {
            item.root.style.display = 'none';
            item.visible = false;
          }
          continue;
        }
        const r = eng.riders[i];

        _projVec.set(r.worldX, r.worldY + (activeCam === 3 ? 2.4 : 2.1), r.worldZ);
        _projVec.project(mainCam);

        if (_projVec.z < -1 || _projVec.z > 1) {
          if (item.visible) {
            item.root.style.display = 'none';
            item.visible = false;
          }
          continue;
        }

        const sx = (_projVec.x * 0.5 + 0.5) * width;
        const sy = (-_projVec.y * 0.5 + 0.5) * height;

        // Keep floating labels clear of the left 104px vertical leaderboard tower
        if (sx < 112 || sx > width - 16 || sy < 18 || sy > height - 18) {
          if (item.visible) {
            item.root.style.display = 'none';
            item.visible = false;
          }
          continue;
        }

        const showTag = activeCam === 3 ? r.rank <= 8 || r.boostTimer > 0 : r.rank <= 6 || r.boostTimer > 0;
        if (!showTag) {
          if (item.visible) {
            item.root.style.display = 'none';
            item.visible = false;
          }
          continue;
        }
        const rankColor = r.rank === 1 ? '#0284c7' : r.rank === 2 ? '#0ea5e9' : '#1e293b';
        const cleanName = r.displayName.replace(/^@/, '');
        if (!item.visible) {
          item.root.style.display = 'block';
          item.visible = true;
        }
        if (item.mode !== 'label') {
          item.mode = 'label';
          item.badge.style.display = 'none';
          item.row.style.display = 'flex';
        }
        if (item.lastBg !== rankColor) {
          item.lastBg = rankColor;
          item.rankSpan.style.background = rankColor;
        }
        if (item.lastRank !== r.rank) {
          item.lastRank = r.rank;
          item.rankSpan.textContent = String(r.rank);
        }
        if (item.lastName !== cleanName) {
          item.lastName = cleanName;
          item.nameSpan.textContent = cleanName;
        }
        item.root.style.transform = `translate3d(${(sx - 24).toFixed(1)}px, ${(sy - 18).toFixed(1)}px, 0)`;
      }
    };

    const emitHudSnapshot = (
      eng: RaceEngineState,
      activeCam: CameraMode,
      replayFrame: ReplayFrame | null
    ) => {
      const leader = eng.standings[0];
      const maxIdx = Math.max(1, eng.replay.frames.length - 1);
      propsRef.current.onHudTick({
        phase: eng.phase,
        raceNumber: eng.raceNumber,
        circuitId: eng.circuitId,
        countdownSec: eng.countdownRemainingSec,
        finishHoldSec: eng.finishHoldRemainingSec,
        elapsedSec: eng.elapsedSec,
        currentLap: leader ? leader.currentLap : 1,
        viewerCount: eng.viewerCount,
        activeCamera: activeCam,
        autoCamActive: propsRef.current.autoCam,
        overtakeAlert: eng.activeOvertake,
        giftOverlay: eng.lastGiftOverlay,
        winnerSnapshot: eng.winnerSnapshot,
        replay: {
          active: eng.replay.active,
          mode: eng.replay.mode,
          progress: eng.replay.frames.length > 1 ? eng.replay.playheadFloat / maxIdx : 0,
          paused: eng.replay.paused,
          frameSec: replayFrame ? replayFrame.elapsedSec : eng.elapsedSec,
          available: eng.replay.frames.length >= 2,
          hasOvertake: eng.replay.lastOvertakeFrameIndex !== null,
        },
        standings: eng.standings.map((r) => ({
          slotIndex: r.slotIndex,
          bikeNumber: r.bikeNumber,
          rank: r.rank,
          rankDelta: r.rankDelta,
          displayName: r.displayName,
          username: r.username,
          isViewer: r.isViewer,
          giftPoints: r.giftPoints,
          boostPower: r.boostPower,
          attackActive: r.boostTimer > 0,
          paceMode: r.paceMode,
          tireHealth: Math.round(r.tireHealth),
          tireTempC: Math.round(r.tireTempC),
          tireGripPct: Math.round(r.tireGrip * 100),
          tyreCompound: r.tyreCompound,
          frontForkTravelMm: Math.round(r.frontForkTravelMm),
          rearShockTravelMm: Math.round(r.rearShockTravelMm),
          currentSector: r.currentSector,
          lastSectorTimesMs: [...r.lastSectorTimesMs] as [number | null, number | null, number | null],
          lastLapSec: r.lastLapSec,
          gapToLeaderSec: r.gapToLeaderSec,
          leanDegrees: Math.min(64, Math.round(Math.abs(r.leanAngle) * (180 / Math.PI))),
          speedKmh: Math.round(r.speedMps * 3.6),
          speedTrapKmh: r.speedTrapKmh,
          teamPrimaryHex: r.team.primaryHex,
          teamName: r.team.teamName,
          teamLiveryId: r.team.liveryId,
          manufacturer: r.team.manufacturer,
          motorcycleModel: r.team.motorcycleModel,
          worldX: r.worldX,
          worldZ: r.worldZ,
        })),
      });
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const rawDt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.06);
      lastTime = now;

      const quality = propsRef.current.graphicsQuality;
      if (quality !== lastQuality) {
        lastQuality = quality;
        applyPixelRatio(quality);
        const isNight = engineRef.current.circuit.def.lightingMode === 'night';
        scene.environmentIntensity = isNight
          ? quality === 'ultra'
            ? 1.38
            : 1.12
          : quality === 'ultra'
            ? 1.25
            : 1.0;
        if (!isSoftwareGl) {
          sunLight.shadow.radius = quality === 'ultra' ? 2.4 : 1.5;
        }
        if (composer) {
          const w = Math.max(1, mountEl.clientWidth);
          const h = Math.max(1, mountEl.clientHeight);
          composer.setPixelRatio(renderer.getPixelRatio());
          composer.setSize(w, h);
          if (bloomPass) bloomPass.resolution.set(w, h);
        }
      }

      const eng = engineRef.current;

      let activeReplayFrame: ReplayFrame | null = null;
      if (eng.replay.active) {
        activeReplayFrame = stepReplayPlayback(eng, rawDt);
      } else if (!propsRef.current.paused) {
        // Fine <=16ms physics sub-stepping prevents visible frame jitter at any refresh rate
        const steps = Math.max(1, Math.ceil(rawDt / 0.016));
        const subDt = rawDt / steps;
        for (let s = 0; s < steps; s++) {
          stepRaceEngine(eng, subDt);
        }
      }

      rebuildCircuitIfNeeded();

      const insp = propsRef.current.bikeInspection;
      if (insp?.active) {
        if (!wasInspectionActive) {
          wasInspectionActive = true;
          lastInspectionAngle = null;
          showroomYawOffset = 0;
          showroomPitchOffset = 0;
          showroomZoomFactor = 1;
          smoothCamInitialized = false;
        }
        if (lastInspectionAngle !== insp.angle) {
          lastInspectionAngle = insp.angle;
          showroomYawOffset = 0;
          showroomPitchOffset = 0;
          showroomZoomFactor = 1;
        }

        builtCircuit.group.visible = false;
        for (let i = 0; i < MAX_RIDERS; i++) {
          bikeRigs[i].root.visible = false;
        }
        showroomGroup.visible = true;

        const inspTeam =
          MOTOGP_TEAMS.find((t) => t.liveryId === insp.liveryId) ?? MOTOGP_TEAMS[0];
        applyBikeLivery(showroomRig, inspTeam, textures, bikeGeos);
        showroomRig.paddockStandGroup.visible = true;
        showroomRig.leanPivot.position.set(0, 0.022, 0);
        showroomRig.leanPivot.rotation.set(0.012, 0, 0);
        showroomRig.riderHangPivot.visible = insp.showRider;
        setBikeLod(showroomRig, true);

        scene.background = showroomBgColor;
        scene.environment = dayEnvTexture;
        scene.environmentIntensity = 1.18;
        scene.fog = null;
        hemiLight.color.setHex(0xffffff);
        hemiLight.groundColor.setHex(0xcbd5e1);
        hemiLight.intensity = 1.05;
        sunLight.color.setHex(0xfffcf5);
        sunLight.intensity = 2.05;
        rimLight.color.setHex(0xe2e8f0);
        rimLight.intensity = 0.72;
        renderer.toneMappingExposure = 1.0;

        if (!isSoftwareGl) {
          sunLight.target.position.set(0, SHOWROOM_Y + 0.5, 0);
          sunLight.position.set(4.5, SHOWROOM_Y + 7.5, 3.8);
          if (lastShadowBounds !== 3) {
            lastShadowBounds = 3;
            sunLight.shadow.camera.left = -2.4;
            sunLight.shadow.camera.right = 2.4;
            sunLight.shadow.camera.top = 2.4;
            sunLight.shadow.camera.bottom = -2.4;
            sunLight.shadow.camera.updateProjectionMatrix();
          }
        }

        const width = Math.max(1, mountEl.clientWidth);
        const height = Math.max(1, mountEl.clientHeight);
        const aspect = width / height;
        const portraitScale = aspect < 0.85 ? 0.5625 / Math.max(0.48, aspect) : 0.45;

        let baseRelX = 3.65 * portraitScale;
        let baseRelY = 1.18;
        let baseRelZ = 3.55 * portraitScale;
        let lookLocalX = 0;
        let lookLocalY = 0.56;
        let lookLocalZ = -0.10;
        let targetFov = 38;
        _desiredUp.set(0, 1, 0);

        if (insp.angle === 'front') {
          baseRelX = 0;
          baseRelY = 0.66;
          baseRelZ = 2.75 * Math.max(0.7, portraitScale);
          lookLocalY = 0.58;
          lookLocalZ = 0.22;
          targetFov = 36;
        } else if (insp.angle === 'rear') {
          baseRelX = 0;
          baseRelY = 0.72;
          baseRelZ = -2.85 * Math.max(0.7, portraitScale);
          lookLocalY = 0.56;
          lookLocalZ = -0.22;
          targetFov = 36;
        } else if (insp.angle === 'left') {
          baseRelX = 7.0 * Math.max(0.45, portraitScale);
          baseRelY = 0.68;
          baseRelZ = -0.12;
          lookLocalY = 0.56;
          lookLocalZ = -0.12;
          targetFov = 38;
        } else if (insp.angle === 'right') {
          baseRelX = -7.0 * Math.max(0.45, portraitScale);
          baseRelY = 0.68;
          baseRelZ = -0.12;
          lookLocalY = 0.56;
          lookLocalZ = -0.12;
          targetFov = 38;
        } else if (insp.angle === 'top') {
          baseRelX = 0;
          baseRelY = aspect < 0.85 ? 3.85 : 3.2;
          baseRelZ = -0.05;
          lookLocalY = 0.56;
          lookLocalZ = -0.04;
          targetFov = 38;
          if (aspect < 0.85) {
            _desiredUp.set(0, 0, 1);
          } else {
            _desiredUp.set(1, 0, 0);
          }
        } else if (insp.angle === 'cockpit') {
          baseRelX = 0;
          baseRelY = 1.38;
          baseRelZ = -0.82;
          lookLocalY = 0.80;
          lookLocalZ = 0.34;
          targetFov = 50;
        } else if (insp.angle === 'drivetrain') {
          baseRelX = 0.92 * Math.max(0.75, portraitScale);
          baseRelY = 0.44;
          baseRelZ = -1.68 * Math.max(0.75, portraitScale);
          lookLocalX = -0.02;
          lookLocalY = 0.40;
          lookLocalZ = -0.44;
          targetFov = 40;
        }

        // Apply pointer-drag yaw/pitch/zoom offset around look target
        const offX = baseRelX;
        const offY = baseRelY - lookLocalY;
        const offZ = baseRelZ - lookLocalZ;
        const radius = Math.max(0.45, Math.hypot(offX, offY, offZ) * showroomZoomFactor);
        const baseYaw = Math.atan2(offX, offZ);
        const basePitch = Math.asin(THREE.MathUtils.clamp(offY / Math.max(0.001, Math.hypot(offX, offY, offZ)), -0.99, 0.99));
        const finalYaw = baseYaw + showroomYawOffset;
        const finalPitch = THREE.MathUtils.clamp(basePitch + showroomPitchOffset, -0.35, 1.48);

        if (insp.angle === 'top' && Math.abs(showroomYawOffset) < 0.001 && Math.abs(showroomPitchOffset) < 0.001) {
          _camTargetPos.set(
            lookLocalX,
            SHOWROOM_Y + lookLocalY + (baseRelY - lookLocalY) * showroomZoomFactor,
            lookLocalZ - 0.015
          );
        } else {
          const horiz = Math.cos(finalPitch) * radius;
          _camTargetPos.set(
            lookLocalX + Math.sin(finalYaw) * horiz,
            SHOWROOM_Y + Math.max(0.14, lookLocalY + Math.sin(finalPitch) * radius),
            lookLocalZ + Math.cos(finalYaw) * horiz
          );
          _desiredUp.set(0, 1, 0);
        }
        _camLookAt.set(lookLocalX, SHOWROOM_Y + lookLocalY, lookLocalZ);
        smoothFov = THREE.MathUtils.damp(smoothFov, targetFov, 7, rawDt);

        if (!smoothCamInitialized) {
          mainCam.position.copy(_camTargetPos);
          currentLookTarget.copy(_camLookAt);
          _smoothUp.copy(_desiredUp);
          _camVel.set(0, 0, 0);
          _lookVel.set(0, 0, 0);
          smoothCamInitialized = true;
        } else {
          smoothDampVec3(mainCam.position, _camTargetPos, _camVel, 0.08, rawDt);
          smoothDampVec3(currentLookTarget, _camLookAt, _lookVel, 0.07, rawDt);
          _smoothUp.lerp(_desiredUp, 1 - Math.exp(-12.0 * rawDt)).normalize();
        }
        mainCam.up.copy(_smoothUp);
        mainCam.lookAt(currentLookTarget);
        if (Math.abs(mainCam.fov - smoothFov) > 0.04) {
          mainCam.fov = smoothFov;
          mainCam.updateProjectionMatrix();
        }

        for (let i = 0; i < MAX_RIDERS; i++) {
          const item = tagPool[i];
          if (item && item.visible) {
            item.root.style.display = 'none';
            item.visible = false;
          }
        }

        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, width, height);
        if (!isSoftwareGl && quality === 'ultra' && composer) {
          composer.render();
        } else {
          renderer.render(scene, mainCam);
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
        return;
      }

      if (wasInspectionActive) {
        wasInspectionActive = false;
        showroomGroup.visible = false;
        builtCircuit.group.visible = true;
        scene.background = textures.skyMap;
        applySceneLighting(eng.circuit.def.lightingMode);
        smoothCamInitialized = false;
        cameraTracker.reset(-builtCircuit.paddockSide);
      }

      updateBikeVisuals(eng, rawDt, quality, activeReplayFrame);
      const activeCam = resolveEffectiveCamera(eng, rawDt);
      const focus = getFocusRider(eng, rawDt);
      const replayFocusRider =
        activeReplayFrame && focus
          ? activeReplayFrame.riders.find(
              (rr) => rr.slotIndex === (eng.replay.focusSlot ?? focus.slotIndex)
            ) ?? activeReplayFrame.riders[focus.slotIndex] ?? null
          : null;

      const width = Math.max(1, mountEl.clientWidth);
      const height = Math.max(1, mountEl.clientHeight);

      // Unified Object-Tracking Camera System (binds directly to live 3D Object3D for ALL 8 modes + waiting grid)
      const isWaitingGrid = eng.phase === 'waiting' || !focus;
      if (isWaitingGrid && (!focus || eng.riders.length === 0)) {
        const startS = eng.circuit.samples[0];
        const gridCenterX = startS.x - startS.tx * 18;
        const gridCenterZ = startS.z - startS.tz * 18;
        gridTargetObject.position.set(gridCenterX, startS.y + 0.1, gridCenterZ);
        gridTargetObject.rotation.set(0, Math.atan2(startS.tx, startS.tz), 0);

        extractTrackedObjectSnapshot(
          gridTargetObject,
          'grid-center',
          0,
          0,
          0,
          0,
          0,
          _trackedSnapshot
        );
        _stationHint.x = startS.x;
        _stationHint.y = startS.y;
        _stationHint.z = startS.z;
        _stationHint.nx = startS.nx;
        _stationHint.nz = startS.nz;
        _stationHint.curvature = startS.curvature;
        _stationHint.defaultSide = -builtCircuit.paddockSide;
      } else {
        const trackedRider = focus ?? eng.riders[0];
        const trackedRig = bikeRigs[trackedRider.slotIndex] ?? bikeRigs[0];
        const focusLean = replayFocusRider ? replayFocusRider.leanAngle : trackedRider.leanAngle;
        const focusPitch = replayFocusRider ? replayFocusRider.pitchAngle : trackedRider.pitchAngle;

        extractTrackedObjectSnapshot(
          trackedRig.root,
          `rider-slot-${trackedRider.slotIndex}`,
          focusLean,
          focusPitch,
          trackedRider.boostPower,
          trackedRider.speedMps,
          trackedRider.lapT,
          _trackedSnapshot
        );

        const aheadOffset = activeCam === 7 ? 0.008 : 0.015;
        const aheadSample = sampleTrackAt(
          eng.circuit,
          cameraTracker.getSmoothLapT() + aheadOffset
        );
        _stationHint.x = aheadSample.x;
        _stationHint.y = aheadSample.y;
        _stationHint.z = aheadSample.z;
        _stationHint.nx = aheadSample.nx;
        _stationHint.nz = aheadSample.nz;
        _stationHint.curvature = aheadSample.curvature;
        _stationHint.defaultSide = -builtCircuit.paddockSide;
      }

      cameraTracker.update(
        _trackedSnapshot,
        activeCam,
        now * 0.001,
        rawDt,
        _stationHint,
        isWaitingGrid,
        _camPoseOut
      );

      mainCam.position.copy(_camPoseOut.position);
      mainCam.up.copy(_camPoseOut.up);
      currentLookTarget.copy(_camPoseOut.lookAt);
      mainCam.lookAt(currentLookTarget);
      if (Math.abs(mainCam.fov - _camPoseOut.fov) > 0.04) {
        mainCam.fov = _camPoseOut.fov;
        mainCam.updateProjectionMatrix();
      }

      // Dynamic sun shadow frustum snapped to tracked object world position
      if (!isSoftwareGl) {
        const fx = _camPoseOut.trackedPos.x;
        const fy = _camPoseOut.trackedPos.y;
        const fz = _camPoseOut.trackedPos.z;
        const desiredBounds = isWaitingGrid ? 110 : activeCam === 3 ? 88 : 48;
        const texelSize = (desiredBounds * 2) / 2048;
        const snapX = Math.round(fx / texelSize) * texelSize;
        const snapZ = Math.round(fz / texelSize) * texelSize;
        sunLight.target.position.set(snapX, fy, snapZ);
        sunLight.position.set(snapX + 65, fy + 85, snapZ + 52);
        if (lastShadowBounds !== desiredBounds) {
          lastShadowBounds = desiredBounds;
          sunLight.shadow.camera.left = -desiredBounds;
          sunLight.shadow.camera.right = desiredBounds;
          sunLight.shadow.camera.top = desiredBounds;
          sunLight.shadow.camera.bottom = -desiredBounds;
          sunLight.shadow.camera.updateProjectionMatrix();
        }
      }

      if (propsRef.current.audioEngine) {
        const audioFocus = focus ?? eng.riders[0] ?? null;
        let nearbyBikesCount = 0;
        let cameraDistanceM = 12;
        let radialSpeedMps = 0;
        let stereoPan = 0;

        if (audioFocus) {
          for (let j = 0; j < eng.riders.length; j++) {
            const other = eng.riders[j];
            if (other.slotIndex === audioFocus.slotIndex) continue;
            const d = Math.hypot(other.worldX - audioFocus.worldX, other.worldZ - audioFocus.worldZ);
            if (d < 18) nearbyBikesCount++;
          }
          const dx = audioFocus.worldX - mainCam.position.x;
          const dy = audioFocus.worldY - mainCam.position.y;
          const dz = audioFocus.worldZ - mainCam.position.z;
          cameraDistanceM = Math.max(1, Math.hypot(dx, dy, dz));
          const fwdX = Math.sin(audioFocus.headingRad);
          const fwdZ = Math.cos(audioFocus.headingRad);
          radialSpeedMps = ((dx * fwdX + dz * fwdZ) / cameraDistanceM) * audioFocus.speedMps;

          _camFwd.subVectors(currentLookTarget, mainCam.position).normalize();
          _camRight.crossVectors(_camFwd, _worldUp).normalize();
          stereoPan = (dx * _camRight.x + dz * _camRight.z) / Math.max(8, cameraDistanceM);
        }

        propsRef.current.audioEngine.updateFrame(
          {
            phase: eng.phase,
            paused: propsRef.current.paused,
            cameraMode: activeCam,
            speedMps: audioFocus?.speedMps ?? 0,
            boostPower: audioFocus?.boostPower ?? 0,
            pitchAngle: audioFocus?.pitchAngle ?? 0,
            leanAngle: audioFocus?.leanAngle ?? 0,
            countdownSec: eng.countdownRemainingSec,
            elapsedSec: eng.elapsedSec,
            nearbyBikesCount,
            cameraDistanceM,
            radialSpeedMps,
            stereoPan,
            manufacturer: audioFocus?.team.manufacturer ?? 'Ducati',
            hasRiders: eng.riders.length > 0,
          },
          rawDt
        );
      }

      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, width, height);

      if (!isSoftwareGl && quality === 'ultra' && composer) {
        composer.render();
      } else {
        renderer.render(scene, mainCam);
      }

      updateTagOverlay(eng, activeCam, width, height);

      hudEmitTimer += rawDt;
      if (hudEmitTimer >= 0.1) {
        hudEmitTimer = 0;
        emitHudSnapshot(eng, activeCam, activeReplayFrame);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    emitHudSnapshot(engineRef.current, propsRef.current.cameraMode, null);
    const startS0 = engineRef.current.circuit.samples[0];
    mainCam.position.set(startS0.x + 30, startS0.y + 12.5, startS0.z);
    mainCam.lookAt(startS0.x, startS0.y + 1.5, startS0.z);
    renderer.render(scene, mainCam);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onShowroomPointerDown);
      window.removeEventListener('pointermove', onShowroomPointerMove);
      window.removeEventListener('pointerup', onShowroomPointerUp);
      renderer.domElement.removeEventListener('wheel', onShowroomWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      scene.remove(builtCircuit.group);
      scene.remove(showroomGroup);
      studioFloorGeo.dispose();
      studioFloorMat.dispose();
      builtCircuit.dispose();
      textures.dispose();
      bikeGeos.dispose();
      dayEnvTexture.dispose();
      nightEnvTexture.dispose();
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    };
  }, [engineRef]);

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-slate-950 select-none"
      data-testid="motogp-viewport"
      data-camera-mode={cameraMode}
      data-inspection={bikeInspection?.active ? bikeInspection.liveryId : 'off'}
    >
      {/* Isolated WebGL canvas mount */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {/* 3D-to-2D projected rider tags */}
      <div ref={tagLayerRef} className="absolute inset-0 pointer-events-none overflow-hidden z-[5]" />
    </div>
  );
};
