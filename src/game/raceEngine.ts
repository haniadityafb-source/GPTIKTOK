import { CIRCUITS, CircuitDefinition, getPreparedCircuit, PreparedCircuit, sampleTrackAt } from './circuits';
import { IncomingGiftEvent } from './gifts';
import {
  MANUFACTURER_SPECS,
  MOTOGP_ROSTER_2026,
  type OfficialRiderLiveryAsset,
} from '../data/motogpAssetsDb';

export const ALL_CIRCUIT_IDS = Object.keys(CIRCUITS) as CircuitDefinition['id'][];

export function pickRandomCircuitId(excludeId?: CircuitDefinition['id']): CircuitDefinition['id'] {
  const pool = excludeId ? ALL_CIRCUIT_IDS.filter((id) => id !== excludeId) : ALL_CIRCUIT_IDS;
  const list = pool.length > 0 ? pool : ALL_CIRCUIT_IDS;
  return list[Math.floor(Math.random() * list.length)];
}

export const MAX_RIDERS = 22;
export const TOTAL_LAPS = 4;
export const FINISH_HOLD_SEC = 8.0;
export const COUNTDOWN_SEC = 1.6;
export const REPLAY_CAPTURE_INTERVAL_SEC = 0.06;
export const REPLAY_MAX_FRAMES = 180;

export type RacePhase = 'waiting' | 'countdown' | 'racing' | 'finished';
export type TyreCompound = 'S' | 'M' | 'H';
export type PaceMode = 'push' | 'normal' | 'eco';

export type TeamPalette = OfficialRiderLiveryAsset;

// Authentic 2026 MotoGP 11-team / 22-rider official liveries
export const MOTOGP_TEAMS: TeamPalette[] = MOTOGP_ROSTER_2026;

export function createShuffledLiveryOrder(): number[] {
  const indices = Array.from({ length: MOTOGP_TEAMS.length }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  return indices;
}

export interface RiderState {
  slotIndex: number;
  bikeNumber: number;
  username: string;
  displayName: string;
  avatarUrl?: string;
  isViewer: boolean;
  team: TeamPalette;
  tyreCompound: TyreCompound;

  // Spatial / Physics
  totalProgress: number;
  lapT: number; // [0, 1)
  speedMps: number;
  speedTrapKmh: number;
  basePace: number;
  laneOffset: number;
  targetLaneOffset: number;
  leanAngle: number; // radians (> 0 right lean, < 0 left lean)
  pitchAngle: number; // radians (> 0 nose down braking, < 0 nose up accel)
  slopeAngle: number; // track pitch from elevation gradient
  worldX: number;
  worldY: number;
  worldZ: number;
  headingRad: number;

  // Tires & Suspension Simulation
  tireHealth: number; // 68..100%
  tireTempC: number; // ~60..118°C
  tireGrip: number; // 0.76..1.07
  frontForkTravelMm: number; // 8..118 mm
  rearShockTravelMm: number; // 10..132 mm
  frontForkVelMmPerS: number;
  rearShockVelMmPerS: number;
  collisionCount: number;
  contactCooldownSec: number;

  // Gift & Power mechanics
  giftPoints: number;
  boostTimer: number;
  boostPower: number; // 0..1 normalized attack energy
  paceMode: PaceMode;

  // Leaderboard & Sector Timing
  rank: number;
  prevRank: number;
  rankDelta: number;
  gapToLeaderSec: number;
  currentLap: number; // 1..4
  currentSector: 1 | 2 | 3;
  sectorStartElapsedSec: number;
  lastSectorTimesMs: [number | null, number | null, number | null];
  bestSectorTimesMs: [number | null, number | null, number | null];
  finished: boolean;
  finishTimeSec: number | null;
  lastLapSec: number | null;
  bestLapSec: number | null;
  lapStartElapsedSec: number;
}

export interface ReplayRiderFrame {
  slotIndex: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  headingRad: number;
  leanAngle: number;
  pitchAngle: number;
  slopeAngle: number;
  speedMps: number;
  rank: number;
  frontForkTravelMm: number;
  rearShockTravelMm: number;
  tireGrip: number;
  tireTempC: number;
  boostTimer: number;
}

export interface ReplayFrame {
  elapsedSec: number;
  riders: ReplayRiderFrame[];
}

export interface ReplayState {
  active: boolean;
  mode: 'instant' | 'last_overtake';
  frames: ReplayFrame[];
  playheadFloat: number;
  captureAccumSec: number;
  lastOvertakeFrameIndex: number | null;
  speedMultiplier: number;
  paused: boolean;
  focusSlot: number | null;
}

export interface OvertakeEvent {
  id: number;
  passerSlot: number;
  passerName: string;
  passedSlot: number;
  passedName: string;
  newRank: number;
  timeSec: number;
}

export interface GiftResult {
  accepted: boolean;
  reason?: 'grid_full';
  slotIndex?: number;
  isNewJoin?: boolean;
  autoStarted?: boolean;
}

export interface RaceEngineState {
  circuitId: CircuitDefinition['id'];
  circuit: PreparedCircuit;
  phase: RacePhase;
  raceNumber: number;
  elapsedSec: number;
  countdownRemainingSec: number;
  finishHoldRemainingSec: number;
  riders: RiderState[];
  standings: RiderState[];
  viewerCount: number;
  liveryOrder: number[];
  preferredLiveryId: string | null;
  activeOvertake: OvertakeEvent | null;
  overtakeCooldownSec: number;
  nextOvertakeSeq: number;
  lastGiftOverlay: (IncomingGiftEvent & { riderRank: number; slotIndex: number }) | null;
  giftOverlayTimerSec: number;
  replay: ReplayState;
  winnerSnapshot: {
    raceNumber: number;
    winnerName: string;
    winnerPoints: number;
    podium: Array<{
      rank: number;
      name: string;
      points: number;
      isViewer: boolean;
      teamHex: string;
      secondaryHex: string;
      suitHex: string;
      helmetHex: string;
      bikeNumber: number;
      teamName: string;
    }>;
    topTen: Array<{
      rank: number;
      name: string;
      points: number;
      isViewer: boolean;
      teamHex: string;
      secondaryHex: string;
      suitHex: string;
      helmetHex: string;
      bikeNumber: number;
      teamName: string;
    }>;
  } | null;
}

function createEmptyReplayState(): ReplayState {
  return {
    active: false,
    mode: 'instant',
    frames: [],
    playheadFloat: 0,
    captureAccumSec: 0,
    lastOvertakeFrameIndex: null,
    speedMultiplier: 1.0,
    paused: false,
    focusSlot: null,
  };
}

function createGridRider(
  circuit: PreparedCircuit,
  slotIndex: number,
  liveryIndex: number,
  username: string,
  displayName: string,
  avatarUrl?: string
): RiderState {
  const halfW = circuit.def.trackWidth * 0.5;
  const row = Math.floor(slotIndex / 3);
  const col = slotIndex % 3;
  const startProgress = -(0.006 + row * 0.0055 + col * 0.0014);
  const wrappedT = ((startProgress % 1) + 1) % 1;
  const laneOffset = (col - 1) * (halfW * 0.44);
  const sample = sampleTrackAt(circuit, wrappedT);
  const worldX = sample.x + sample.nx * laneOffset;
  const worldZ = sample.z + sample.nz * laneOffset;
  const team = MOTOGP_TEAMS[liveryIndex % MOTOGP_TEAMS.length];

  const tyrePool: TyreCompound[] = ['S', 'M', 'H'];
  const tyreCompound = tyrePool[liveryIndex % tyrePool.length];
  const initialTempC = 72 + (tyreCompound === 'S' ? 2 : tyreCompound === 'H' ? -2 : 0);

  return {
    slotIndex,
    bikeNumber: team.bikeNumber,
    username,
    displayName: displayName.slice(0, 14),
    avatarUrl,
    isViewer: true,
    team,
    tyreCompound,
    totalProgress: startProgress,
    lapT: wrappedT,
    speedMps: 0,
    speedTrapKmh: 0,
    basePace: 72 + ((slotIndex * 3) % 5) * 0.3,
    laneOffset,
    targetLaneOffset: laneOffset,
    leanAngle: 0,
    pitchAngle: 0,
    slopeAngle: -Math.atan(sample.slope),
    worldX,
    worldY: sample.y,
    worldZ,
    headingRad: Math.atan2(sample.tx, sample.tz),
    tireHealth: 100,
    tireTempC: initialTempC,
    tireGrip: 1.0,
    frontForkTravelMm: 36,
    rearShockTravelMm: 34,
    frontForkVelMmPerS: 0,
    rearShockVelMmPerS: 0,
    collisionCount: 0,
    contactCooldownSec: 0,
    giftPoints: 0,
    boostTimer: 0,
    boostPower: 0,
    paceMode: 'normal',
    rank: slotIndex + 1,
    prevRank: slotIndex + 1,
    rankDelta: 0,
    gapToLeaderSec: 0,
    currentLap: 1,
    currentSector: 1,
    sectorStartElapsedSec: 0,
    lastSectorTimesMs: [null, null, null],
    bestSectorTimesMs: [null, null, null],
    finished: false,
    finishTimeSec: null,
    lastLapSec: null,
    bestLapSec: null,
    lapStartElapsedSec: 0,
  };
}

export function createRaceEngine(circuitId: CircuitDefinition['id'] = 'mugello'): RaceEngineState {
  const circuit = getPreparedCircuit(circuitId);
  return {
    circuitId,
    circuit,
    phase: 'waiting',
    raceNumber: 1,
    elapsedSec: 0,
    countdownRemainingSec: COUNTDOWN_SEC,
    finishHoldRemainingSec: FINISH_HOLD_SEC,
    riders: [],
    standings: [],
    viewerCount: 0,
    liveryOrder: createShuffledLiveryOrder(),
    preferredLiveryId: null,
    activeOvertake: null,
    overtakeCooldownSec: 0,
    nextOvertakeSeq: 1,
    lastGiftOverlay: null,
    giftOverlayTimerSec: 0,
    replay: createEmptyReplayState(),
    winnerSnapshot: null,
  };
}

function pinLiveryToSlotZero(liveryOrder: number[], liveryId: string | null): void {
  if (!liveryId) return;
  const targetIdx = MOTOGP_TEAMS.findIndex((t) => t.liveryId === liveryId);
  if (targetIdx < 0) return;
  const pos = liveryOrder.indexOf(targetIdx);
  if (pos > 0) {
    const tmp = liveryOrder[0];
    liveryOrder[0] = targetIdx;
    liveryOrder[pos] = tmp;
  } else if (pos < 0 && liveryOrder.length > 0) {
    liveryOrder[0] = targetIdx;
  }
}

export function setPreferredLivery(state: RaceEngineState, liveryId: string | null): boolean {
  if (!liveryId) {
    state.preferredLiveryId = null;
    return true;
  }
  const team = MOTOGP_TEAMS.find((t) => t.liveryId === liveryId);
  if (!team) return false;
  state.preferredLiveryId = liveryId;
  pinLiveryToSlotZero(state.liveryOrder, liveryId);
  if (state.riders.length > 0) {
    assignRiderTeam(state, 0, liveryId);
  }
  return true;
}

export interface LaunchParams {
  circuitId?: CircuitDefinition['id'];
  liveryId?: string;
  cameraMode?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  autostart: boolean;
}

export function parseLaunchParams(search: string): LaunchParams {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const rawCircuit = params.get('circuit')?.trim();
  const circuitId =
    rawCircuit && ALL_CIRCUIT_IDS.includes(rawCircuit as CircuitDefinition['id'])
      ? (rawCircuit as CircuitDefinition['id'])
      : undefined;

  const rawTeam = (params.get('team') || params.get('livery'))?.trim();
  const liveryId =
    rawTeam && MOTOGP_TEAMS.some((t) => t.liveryId === rawTeam) ? rawTeam : undefined;

  const rawCam = params.get('cam');
  const camNum = rawCam ? Number.parseInt(rawCam, 10) : NaN;
  const cameraMode =
    Number.isInteger(camNum) && camNum >= 1 && camNum <= 8
      ? (camNum as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8)
      : undefined;

  const rawAuto = params.get('autostart')?.trim().toLowerCase();
  const autostart = rawAuto === '1' || rawAuto === 'true';

  return { circuitId, liveryId, cameraMode, autostart };
}

export function seedAutostartGrid(state: RaceEngineState, count = 8): void {
  const clamped = Math.max(1, Math.min(MAX_RIDERS, count));
  for (let i = 0; i < clamped; i++) {
    const livIdx = state.liveryOrder[i % state.liveryOrder.length] ?? i;
    const team = MOTOGP_TEAMS[livIdx % MOTOGP_TEAMS.length];
    const cleanHandle = team.officialRiderName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    applyGiftToRace(state, {
      eventId: `autostart-${i + 1}`,
      username: `${cleanHandle}_${team.bikeNumber}`,
      nickname: team.officialRiderName,
      giftName: i === 0 ? 'Galaxy' : 'Mawar',
      giftEmoji: i === 0 ? '🌌' : '🌹',
      coins: i === 0 ? 1000 : 10,
      repeatCount: 1,
      powerPoints: i === 0 ? 220 : 40 - i * 2,
      boostDurationSec: i === 0 ? 6 : 2.5,
      accentHex: team.primaryHex,
      timestamp: Date.now(),
    });
  }
  startRace(state);
}

export function startRace(state: RaceEngineState): boolean {
  if (state.riders.length === 0) {
    return false;
  }
  if (state.phase === 'waiting') {
    state.phase = 'countdown';
    state.countdownRemainingSec = COUNTDOWN_SEC;
    return true;
  }
  return false;
}

export function switchCircuit(state: RaceEngineState, circuitId: CircuitDefinition['id']): void {
  state.circuitId = circuitId;
  state.circuit = getPreparedCircuit(circuitId);
  resetRace(state);
}

export function setRiderPaceMode(state: RaceEngineState, slotIndex: number, mode: PaceMode): void {
  const rider = state.riders[slotIndex];
  if (rider) {
    rider.paceMode = mode;
  }
}

export function triggerRiderAttack(state: RaceEngineState, slotIndex: number): void {
  const rider = state.riders[slotIndex];
  if (!rider || state.phase !== 'racing') return;
  rider.boostTimer = Math.max(rider.boostTimer, 2.8);
  rider.boostPower = Math.min(1.0, Math.max(rider.boostPower, 0.55));
  rider.paceMode = 'push';
}

export function assignRiderTeam(state: RaceEngineState, slotIndex: number, liveryId: string): boolean {
  const rider = state.riders[slotIndex];
  const livery = MOTOGP_TEAMS.find((t) => t.liveryId === liveryId);
  if (!rider || !livery) return false;
  rider.team = livery;
  rider.bikeNumber = livery.bikeNumber;
  return true;
}

export function resetRace(state: RaceEngineState, randomizeCircuit = false): void {
  const nextRaceNum = state.raceNumber + (state.phase === 'finished' ? 1 : 0);

  if (randomizeCircuit) {
    const nextCid = pickRandomCircuitId(state.circuitId);
    state.circuitId = nextCid;
    state.circuit = getPreparedCircuit(nextCid);
  }

  state.riders = [];
  state.standings = [];
  state.viewerCount = 0;
  state.liveryOrder = createShuffledLiveryOrder();
  pinLiveryToSlotZero(state.liveryOrder, state.preferredLiveryId);
  state.raceNumber = nextRaceNum;
  state.phase = 'waiting';
  state.elapsedSec = 0;
  state.countdownRemainingSec = COUNTDOWN_SEC;
  state.finishHoldRemainingSec = FINISH_HOLD_SEC;
  state.activeOvertake = null;
  state.overtakeCooldownSec = 0;
  state.lastGiftOverlay = null;
  state.giftOverlayTimerSec = 0;
  state.replay = createEmptyReplayState();
  state.winnerSnapshot = null;
}

export function applyGiftToRace(state: RaceEngineState, gift: IncomingGiftEvent): GiftResult {
  const cleanUser = gift.username.replace(/^@/, '').trim().toLowerCase();
  const display = gift.nickname?.trim() || `@${cleanUser}`;

  let target = state.riders.find((r) => r.username.toLowerCase() === cleanUser);
  let isNewJoin = false;

  if (!target) {
    if (state.riders.length >= MAX_RIDERS) {
      return { accepted: false, reason: 'grid_full' };
    }
    const newSlot = state.riders.length;
    const liveryIdx = state.liveryOrder[newSlot % state.liveryOrder.length] ?? newSlot;
    target = createGridRider(state.circuit, newSlot, liveryIdx, cleanUser, display, gift.avatarUrl);

    if (state.phase === 'racing' && state.standings.length > 0) {
      const tail = state.standings[state.standings.length - 1];
      const spawnProgress = Math.max(0, tail.totalProgress - 0.008);
      target.totalProgress = spawnProgress;
      target.lapT = ((spawnProgress % 1) + 1) % 1;
      const sample = sampleTrackAt(state.circuit, target.lapT);
      target.worldX = sample.x + sample.nx * target.laneOffset;
      target.worldY = sample.y;
      target.worldZ = sample.z + sample.nz * target.laneOffset;
      target.slopeAngle = -Math.atan(sample.slope);
      target.headingRad = Math.atan2(sample.tx, sample.tz);
      target.speedMps = tail.speedMps;
    }

    state.riders.push(target);
    state.viewerCount = state.riders.length;
    isNewJoin = true;
  } else {
    target.displayName = display.slice(0, 14);
    if (gift.avatarUrl) target.avatarUrl = gift.avatarUrl;
  }

  target.giftPoints += gift.powerPoints;
  target.boostTimer = Math.min(30, Math.max(target.boostTimer, 0) + gift.boostDurationSec);
  const strengthFromGift = Math.min(1.0, 0.35 + Math.log10(gift.powerPoints + 10) * 0.25);
  target.boostPower = Math.min(1.0, Math.max(target.boostPower, strengthFromGift));

  state.standings = [...state.riders].sort((a, b) => {
    if (b.totalProgress !== a.totalProgress) return b.totalProgress - a.totalProgress;
    return b.giftPoints - a.giftPoints;
  });
  state.standings.forEach((r, idx) => {
    r.rank = idx + 1;
  });

  state.lastGiftOverlay = {
    ...gift,
    riderRank: target.rank,
    slotIndex: target.slotIndex,
  };
  state.giftOverlayTimerSec = 4.2;

  let autoStarted = false;
  if (state.phase === 'waiting' && state.riders.length >= MAX_RIDERS) {
    state.phase = 'countdown';
    state.countdownRemainingSec = COUNTDOWN_SEC;
    autoStarted = true;
  }

  return {
    accepted: true,
    slotIndex: target.slotIndex,
    isNewJoin,
    autoStarted,
  };
}

function captureReplayFrame(state: RaceEngineState): void {
  if (state.riders.length === 0) return;
  const frame: ReplayFrame = {
    elapsedSec: state.elapsedSec,
    riders: state.riders.map((r) => ({
      slotIndex: r.slotIndex,
      worldX: r.worldX,
      worldY: r.worldY,
      worldZ: r.worldZ,
      headingRad: r.headingRad,
      leanAngle: r.leanAngle,
      pitchAngle: r.pitchAngle,
      slopeAngle: r.slopeAngle,
      speedMps: r.speedMps,
      rank: r.rank,
      frontForkTravelMm: r.frontForkTravelMm,
      rearShockTravelMm: r.rearShockTravelMm,
      tireGrip: r.tireGrip,
      tireTempC: r.tireTempC,
      boostTimer: r.boostTimer,
    })),
  };
  state.replay.frames.push(frame);
  if (state.replay.frames.length > REPLAY_MAX_FRAMES) {
    state.replay.frames.shift();
    if (state.replay.lastOvertakeFrameIndex !== null) {
      state.replay.lastOvertakeFrameIndex = Math.max(0, state.replay.lastOvertakeFrameIndex - 1);
    }
  }
}

export function startReplay(state: RaceEngineState, mode: 'instant' | 'last_overtake'): boolean {
  const { frames, lastOvertakeFrameIndex } = state.replay;
  if (frames.length < 2) return false;
  state.replay.active = true;
  state.replay.mode = mode;
  state.replay.paused = false;
  state.replay.speedMultiplier = mode === 'last_overtake' ? 0.65 : 1.0;

  if (mode === 'last_overtake' && lastOvertakeFrameIndex !== null) {
    state.replay.playheadFloat = Math.max(0, Math.min(frames.length - 2, lastOvertakeFrameIndex));
    state.replay.focusSlot = state.activeOvertake?.passerSlot ?? null;
  } else {
    state.replay.playheadFloat = 0;
    state.replay.focusSlot = null;
  }
  return true;
}

export function stopReplay(state: RaceEngineState): void {
  state.replay.active = false;
  state.replay.paused = false;
  state.replay.focusSlot = null;
}

export function toggleReplayPause(state: RaceEngineState): boolean {
  if (!state.replay.active) return false;
  state.replay.paused = !state.replay.paused;
  return state.replay.paused;
}

export function setReplayScrub(state: RaceEngineState, norm01: number): void {
  const maxIdx = Math.max(0, state.replay.frames.length - 1);
  if (maxIdx <= 0) return;
  const clamped = Math.max(0, Math.min(1, norm01));
  state.replay.playheadFloat = clamped * maxIdx;
}

function lerpAngleRad(a: number, b: number, alpha: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * alpha;
}

export function stepReplayPlayback(state: RaceEngineState, rawDt: number): ReplayFrame | null {
  const { replay } = state;
  if (!replay.active || replay.frames.length === 0) return null;
  const maxIdx = replay.frames.length - 1;

  if (!replay.paused && maxIdx > 0) {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    const frameAdvance = (dt * replay.speedMultiplier) / REPLAY_CAPTURE_INTERVAL_SEC;
    replay.playheadFloat += frameAdvance;
    if (replay.playheadFloat >= maxIdx) {
      if (replay.mode === 'last_overtake' && replay.lastOvertakeFrameIndex !== null) {
        replay.playheadFloat = replay.lastOvertakeFrameIndex;
      } else {
        replay.playheadFloat = 0;
      }
    }
  }

  const i0 = Math.max(0, Math.min(maxIdx, Math.floor(replay.playheadFloat)));
  const i1 = Math.max(0, Math.min(maxIdx, i0 + 1));
  const alpha = replay.playheadFloat - i0;
  const f0 = replay.frames[i0];
  const f1 = replay.frames[i1];

  if (i0 === i1 || alpha <= 1e-4) return f0;

  const riders: ReplayRiderFrame[] = f0.riders.map((a, idx) => {
    const b = f1.riders[idx] ?? a;
    return {
      slotIndex: a.slotIndex,
      worldX: a.worldX + (b.worldX - a.worldX) * alpha,
      worldY: a.worldY + (b.worldY - a.worldY) * alpha,
      worldZ: a.worldZ + (b.worldZ - a.worldZ) * alpha,
      headingRad: lerpAngleRad(a.headingRad, b.headingRad, alpha),
      leanAngle: a.leanAngle + (b.leanAngle - a.leanAngle) * alpha,
      pitchAngle: a.pitchAngle + (b.pitchAngle - a.pitchAngle) * alpha,
      slopeAngle: a.slopeAngle + (b.slopeAngle - a.slopeAngle) * alpha,
      speedMps: a.speedMps + (b.speedMps - a.speedMps) * alpha,
      rank: alpha < 0.5 ? a.rank : b.rank,
      frontForkTravelMm: a.frontForkTravelMm + (b.frontForkTravelMm - a.frontForkTravelMm) * alpha,
      rearShockTravelMm: a.rearShockTravelMm + (b.rearShockTravelMm - a.rearShockTravelMm) * alpha,
      tireGrip: a.tireGrip + (b.tireGrip - a.tireGrip) * alpha,
      tireTempC: a.tireTempC + (b.tireTempC - a.tireTempC) * alpha,
      boostTimer: a.boostTimer + (b.boostTimer - a.boostTimer) * alpha,
    };
  });

  return {
    elapsedSec: f0.elapsedSec + (f1.elapsedSec - f0.elapsedSec) * alpha,
    riders,
  };
}

export function stepRaceEngine(state: RaceEngineState, rawDt: number): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt <= 0) return;

  if (state.giftOverlayTimerSec > 0) {
    state.giftOverlayTimerSec = Math.max(0, state.giftOverlayTimerSec - dt);
    if (state.giftOverlayTimerSec === 0) {
      state.lastGiftOverlay = null;
    }
  }

  if (state.overtakeCooldownSec > 0) {
    state.overtakeCooldownSec = Math.max(0, state.overtakeCooldownSec - dt);
  }

  if (state.phase === 'waiting') {
    return;
  }

  if (state.phase === 'countdown') {
    state.countdownRemainingSec -= dt;
    if (state.countdownRemainingSec <= 0) {
      state.countdownRemainingSec = 0;
      state.phase = 'racing';
      captureReplayFrame(state);
    }
    return;
  }

  if (state.phase === 'finished') {
    state.finishHoldRemainingSec -= dt;
    advanceBikes(state, dt, true);
    if (state.finishHoldRemainingSec <= 0) {
      resetRace(state, true);
    }
    return;
  }

  // phase === 'racing'
  state.elapsedSec += dt;
  advanceBikes(state, dt, false);
  const overtakeTriggered = updateStandingsAndOvertakes(state);

  state.replay.captureAccumSec += dt;
  if (state.replay.captureAccumSec >= REPLAY_CAPTURE_INTERVAL_SEC || overtakeTriggered) {
    state.replay.captureAccumSec = 0;
    captureReplayFrame(state);
    if (overtakeTriggered) {
      state.replay.lastOvertakeFrameIndex = Math.max(0, state.replay.frames.length - 30);
    }
  }

  const leader = state.standings[0];
  if (leader && leader.totalProgress >= TOTAL_LAPS) {
    leader.finished = true;
    leader.finishTimeSec = state.elapsedSec;
    state.phase = 'finished';
    state.finishHoldRemainingSec = FINISH_HOLD_SEC;
    const buildEntry = (r: RiderState) => ({
      rank: r.rank,
      name: r.displayName,
      points: r.giftPoints,
      isViewer: r.isViewer,
      teamHex: r.team.primaryHex,
      secondaryHex: r.team.secondaryHex,
      suitHex: r.team.suitHex,
      helmetHex: r.team.helmetHex,
      bikeNumber: r.bikeNumber,
      teamName: r.team.teamName,
    });
    state.winnerSnapshot = {
      raceNumber: state.raceNumber,
      winnerName: leader.displayName,
      winnerPoints: leader.giftPoints,
      podium: state.standings.slice(0, 3).map(buildEntry),
      topTen: state.standings.slice(0, 10).map(buildEntry),
    };
  }
}

export function computeMotoGPRacingLineOffset(
  currentCurvature: number,
  leanCurvature: number,
  entryCurvature: number,
  exitCurvature: number,
  maxLane: number
): number {
  const apexCurv = currentCurvature * 0.6 + leanCurvature * 0.4;
  const absApex = Math.abs(apexCurv);
  const absEntry = Math.abs(entryCurvature);
  const absExit = Math.abs(exitCurvature);

  // Phase 2 (In): Inside apex hugging (+nx on right turns, -nx on left turns)
  let baseLine = Math.max(-maxLane * 0.8, Math.min(maxLane * 0.8, apexCurv * 150));

  // Phase 1 (Out - Braking Entry): Straight/transition before a sharper corner -> swing wide outside
  if (absEntry > 0.0085 && absApex < absEntry * 0.62) {
    const entryWeight = Math.min(1, (absEntry - 0.0085) * 42) * (1 - absApex / (absEntry * 0.62));
    const wideEntry = -Math.sign(entryCurvature) * maxLane * 0.72;
    baseLine = baseLine * (1 - entryWeight * 0.85) + wideEntry * (entryWeight * 0.85);
  } else if (absExit > 0.0085 && absApex < absExit * 0.6) {
    // Phase 3 (Out - Corner Exit): Unwinding from a sharp corner -> run wide onto exit kerb
    const exitWeight = Math.min(1, (absExit - 0.0085) * 42) * (1 - absApex / (absExit * 0.6));
    const wideExit = -Math.sign(exitCurvature) * maxLane * 0.66;
    baseLine = baseLine * (1 - exitWeight * 0.8) + wideExit * (exitWeight * 0.8);
  }

  return Math.max(-maxLane * 0.82, Math.min(maxLane * 0.82, baseLine));
}

function advanceBikes(state: RaceEngineState, dt: number, cooldownCruise: boolean): void {
  const { circuit } = state;
  const halfW = circuit.def.trackWidth * 0.5;
  const maxLane = halfW * 0.72;
  const [s1End, s2End] = circuit.def.sectorSplits;

  for (let i = 0; i < state.riders.length; i++) {
    const r = state.riders[i];
    if (r.contactCooldownSec > 0) {
      r.contactCooldownSec = Math.max(0, r.contactCooldownSec - dt);
    }

    const mfr = MANUFACTURER_SPECS[r.team.manufacturer];
    const sample = sampleTrackAt(circuit, r.lapT);

    // Look-ahead / look-behind samples for 3-phase Out -> In -> Out trajectory
    const brakeLookAheadT = Math.min(0.06, Math.max(0.01, (r.speedMps * 0.45) / circuit.totalLength));
    const brakeSample = sampleTrackAt(circuit, r.lapT + brakeLookAheadT);
    const leanLookAheadT = Math.min(0.035, Math.max(0.006, (r.speedMps * 0.22) / circuit.totalLength));
    const leanSample = sampleTrackAt(circuit, r.lapT + leanLookAheadT);
    const entryLookAheadT = Math.min(0.085, Math.max(0.018, (r.speedMps * 0.85) / circuit.totalLength));
    const entrySample = sampleTrackAt(circuit, r.lapT + entryLookAheadT);
    const exitLookBehindT = Math.min(0.055, Math.max(0.01, (r.speedMps * 0.42) / circuit.totalLength));
    const exitSample = sampleTrackAt(circuit, ((r.lapT - exitLookBehindT) % 1 + 1) % 1);

    const absCurv = Math.max(Math.abs(sample.curvature), Math.abs(brakeSample.curvature) * 0.92);
    const cornerFactor = 1 / (1 + absCurv * 34);
    const sustainedGiftBonus = Math.min(11, Math.log10(r.giftPoints + 1) * 3.2);

    let activeBoostBonus = 0;
    if (r.boostTimer > 0 && !cooldownCruise) {
      r.boostTimer = Math.max(0, r.boostTimer - dt);
      activeBoostBonus = 6 + r.boostPower * 10;
      if (r.boostTimer === 0) {
        r.boostPower = Math.max(0, r.boostPower - dt * 1.5);
      }
    } else {
      r.boostPower = Math.max(0, r.boostPower - dt * 1.5);
    }

    // Tire Thermal & Grip Model (affected by speed, cornering load, ambient track temp & compound)
    const optimalTemp = r.tyreCompound === 'S' ? 94 : r.tyreCompound === 'M' ? 99 : 104;
    const cornerHeat = Math.min(26, absCurv * r.speedMps * r.speedMps * 0.22);
    const paceHeat = r.paceMode === 'push' ? 6.5 : r.paceMode === 'eco' ? -4.0 : 1.0;
    const boostHeat = activeBoostBonus > 0 ? 5.5 : 0;
    const ambientFloor = Math.max(54, circuit.def.weatherTempC + 36);
    const targetTempC = Math.min(
      118,
      Math.max(ambientFloor, ambientFloor + (r.speedMps / 82) * 20 + cornerHeat + paceHeat + boostHeat)
    );
    r.tireTempC += (targetTempC - r.tireTempC) * (1 - Math.exp(-0.55 * dt));

    const tempDiff = Math.abs(r.tireTempC - optimalTemp);
    const tempEfficiency = Math.max(0.84, 1.0 - Math.pow(tempDiff / 56, 2) * 0.16);
    const healthFactor = 0.74 + 0.26 * (r.tireHealth / 100);
    const compoundPeak = r.tyreCompound === 'S' ? 1.055 : r.tyreCompound === 'M' ? 1.02 : 0.995;
    r.tireGrip = Math.max(0.76, Math.min(1.07, compoundPeak * tempEfficiency * healthFactor));

    const wave = Math.sin(state.elapsedSec * 0.9 + r.slotIndex * 1.7) * 1.0;
    const paceBias = r.paceMode === 'push' ? 2.4 : r.paceMode === 'eco' ? -1.8 : 0;
    const cornerGripScale = r.tireGrip * mfr.corneringStability;
    const minApex = (26.5 + sustainedGiftBonus * 0.45) * cornerGripScale;
    const topSpeed = r.basePace + 6 + sustainedGiftBonus + activeBoostBonus + paceBias + wave;
    let targetSpeed = minApex + (topSpeed - minApex) * Math.pow(cornerFactor, 0.78);

    if (cooldownCruise) {
      targetSpeed *= 0.65;
    }

    let lateralAvoidSum = 0;
    let collisionRepulse = 0;
    let passSpeedBonus = 0;
    let hadContact = false;

    let insideDiveBias = 0;
    for (let j = 0; j < state.riders.length; j++) {
      if (i === j) continue;
      const other = state.riders[j];
      const dMeters = (other.totalProgress - r.totalProgress) * circuit.totalLength;
      if (dMeters > -4.0 && dMeters < 22.0) {
        const laneDiff = r.laneOffset - other.laneOffset;
        const absLaneDiff = Math.abs(laneDiff);
        if (absLaneDiff < 2.6) {
          // Antisymmetric tie-breaker prevents sign-flip oscillation when bikes are inline
          const signedBias = laneDiff + (r.slotIndex > other.slotIndex ? 0.05 : -0.05);
          const avoidSign = signedBias >= 0 ? 1 : -1;
          const longWeight =
            dMeters >= 0
              ? 1 - Math.min(1, dMeters / 22.0)
              : 1 - Math.min(1, -dMeters / 4.0);
          const latWeight = 1 - absLaneDiff / 2.6;
          const w = longWeight * latWeight;
          lateralAvoidSum += avoidSign * w * 1.9;
          if (dMeters > 0.5 && dMeters < 16 && (r.boostTimer > 0 || targetSpeed > r.speedMps)) {
            passSpeedBonus = Math.max(passSpeedBonus, w * 2.2);
            if (Math.abs(entrySample.curvature) > 0.008) {
              insideDiveBias = Math.sign(entrySample.curvature) * 0.65 * w;
            }
          }

          // Close-quarters bike contact repulsion + mild momentum scrub
          if (Math.abs(dMeters) < 1.85 && absLaneDiff < 0.72) {
            collisionRepulse += avoidSign * (0.72 - absLaneDiff) * 2.2;
            hadContact = true;
          }
        }
      }
    }

    targetSpeed += passSpeedBonus;
    if (hadContact && !cooldownCruise) {
      targetSpeed *= 0.97;
      if (r.contactCooldownSec <= 0) {
        r.collisionCount += 1;
        r.contactCooldownSec = 1.6;
      }
    }

    // Authentic 3-phase Out -> In -> Out MotoGP racing line
    const idealLineOffset = computeMotoGPRacingLineOffset(
      sample.curvature,
      leanSample.curvature,
      entrySample.curvature,
      exitSample.curvature,
      maxLane
    );
    const spreadOffset = ((r.slotIndex % 5) - 2) * 0.38 * (1 - Math.min(0.88, absCurv * 25));
    const clampedAvoid = Math.max(-2.8, Math.min(2.8, lateralAvoidSum + collisionRepulse + insideDiveBias));
    const desiredTargetLane = Math.max(-maxLane, Math.min(maxLane, idealLineOffset + spreadOffset + clampedAvoid));
    r.targetLaneOffset += (desiredTargetLane - r.targetLaneOffset) * (1 - Math.exp(-3.4 * dt));

    const accelRate =
      targetSpeed > r.speedMps
        ? (2.5 + r.boostPower * 2.2) * mfr.maxWheelieTorque
        : 4.6 * mfr.engineBrakeBias;
    r.speedMps += (targetSpeed - r.speedMps) * (1 - Math.exp(-accelRate * dt));
    const currentKmh = Math.round(r.speedMps * 3.6);
    if (currentKmh > r.speedTrapKmh) {
      r.speedTrapKmh = currentKmh;
    }

    const prevLap = Math.floor(Math.max(0, r.totalProgress));
    const prevLapT = r.lapT;
    const dProgress = (r.speedMps * dt) / circuit.totalLength;
    r.totalProgress += dProgress;
    r.lapT = ((r.totalProgress % 1) + 1) % 1;

    const newLap = Math.floor(Math.max(0, r.totalProgress));

    // Sector timing updates (S1 -> S2 -> S3 -> Finish)
    if (!cooldownCruise && r.totalProgress > 0.02) {
      if (prevLap === newLap) {
        if (prevLapT < s1End && r.lapT >= s1End && r.currentSector === 1) {
          const s1Ms = Math.round((state.elapsedSec - r.sectorStartElapsedSec) * 1000);
          if (s1Ms > 500) {
            r.lastSectorTimesMs[0] = s1Ms;
            if (r.bestSectorTimesMs[0] === null || s1Ms < r.bestSectorTimesMs[0]) {
              r.bestSectorTimesMs[0] = s1Ms;
            }
          }
          r.currentSector = 2;
          r.sectorStartElapsedSec = state.elapsedSec;
        } else if (prevLapT < s2End && r.lapT >= s2End && r.currentSector === 2) {
          const s2Ms = Math.round((state.elapsedSec - r.sectorStartElapsedSec) * 1000);
          if (s2Ms > 500) {
            r.lastSectorTimesMs[1] = s2Ms;
            if (r.bestSectorTimesMs[1] === null || s2Ms < r.bestSectorTimesMs[1]) {
              r.bestSectorTimesMs[1] = s2Ms;
            }
          }
          r.currentSector = 3;
          r.sectorStartElapsedSec = state.elapsedSec;
        }
      } else if (newLap > prevLap && newLap <= TOTAL_LAPS) {
        const s3Ms = Math.round((state.elapsedSec - r.sectorStartElapsedSec) * 1000);
        if (s3Ms > 500) {
          r.lastSectorTimesMs[2] = s3Ms;
          if (r.bestSectorTimesMs[2] === null || s3Ms < r.bestSectorTimesMs[2]) {
            r.bestSectorTimesMs[2] = s3Ms;
          }
        }
        r.currentSector = 1;
        r.sectorStartElapsedSec = state.elapsedSec;

        const lapDuration = state.elapsedSec - r.lapStartElapsedSec;
        if (lapDuration > 5) {
          r.lastLapSec = lapDuration;
          if (r.bestLapSec === null || lapDuration < r.bestLapSec) {
            r.bestLapSec = lapDuration;
          }
        }
        r.lapStartElapsedSec = state.elapsedSec;
      }
    }

    r.currentLap = Math.min(TOTAL_LAPS, Math.max(1, Math.floor(Math.max(0, r.totalProgress)) + 1));

    if (!cooldownCruise) {
      const compoundWear = r.tyreCompound === 'S' ? 24 : r.tyreCompound === 'M' ? 18 : 13;
      const paceWearFactor = r.paceMode === 'push' ? 1.25 : r.paceMode === 'eco' ? 0.72 : 1.0;
      r.tireHealth = Math.max(
        68,
        100 - (Math.max(0, r.totalProgress) / TOTAL_LAPS) * compoundWear * paceWearFactor - r.boostPower * 4
      );
    }

    const prevLane = r.laneOffset;
    const rawLaneStep = (r.targetLaneOffset - r.laneOffset) * (1 - Math.exp(-2.4 * dt));
    const maxLateralStep = 5.8 * dt;
    r.laneOffset += Math.max(-maxLateralStep, Math.min(maxLateralStep, rawLaneStep));

    const nextSample = sampleTrackAt(circuit, r.lapT);
    r.worldX = nextSample.x + nextSample.nx * r.laneOffset;
    r.worldY = nextSample.y;
    r.worldZ = nextSample.z + nextSample.nz * r.laneOffset;

    // Smooth analytical heading (track tangent + damped lateral slip angle, zero finite-difference jitter)
    const lateralVel = dt > 1e-4 ? (r.laneOffset - prevLane) / dt : 0;
    const slipYaw = Math.max(-0.18, Math.min(0.18, Math.atan2(lateralVel, Math.max(10, r.speedMps))));
    const targetHeading = Math.atan2(nextSample.tx, nextSample.tz) - slipYaw;
    let dHeading = targetHeading - r.headingRad;
    while (dHeading > Math.PI) dHeading -= Math.PI * 2;
    while (dHeading < -Math.PI) dHeading += Math.PI * 2;
    r.headingRad += dHeading * (1 - Math.exp(-10 * dt));

    // Synchronized centripetal lean angle: positive curvature (right turn) => positive leanAngle (leans RIGHT into apex!)
    const effectiveCurv = nextSample.curvature * 0.55 + leanSample.curvature * 0.45;
    const centripetalG = (r.speedMps * r.speedMps * effectiveCurv) / 34.0;
    const desiredLean = Math.max(-1.02, Math.min(1.02, Math.atan(centripetalG)));
    r.leanAngle += (desiredLean - r.leanAngle) * (1 - Math.exp(-8.5 * dt));

    // Braking dives front forks (+X pitch), turbo acceleration lifts front (-X pitch)
    const accelDelta = targetSpeed - r.speedMps;
    const desiredPitch = Math.max(-0.14, Math.min(0.13, -accelDelta * 0.011));
    r.pitchAngle += (desiredPitch - r.pitchAngle) * (1 - Math.exp(-8.5 * dt));

    const desiredSlope = -Math.atan(nextSample.slope);
    r.slopeAngle += (desiredSlope - r.slopeAngle) * (1 - Math.exp(-9 * dt));

    // Spring-damper front fork & rear shock compression telemetry (mm)
    const brakingDive = Math.max(0, -accelDelta);
    const accelSquat = Math.max(0, accelDelta);
    const centripetalCompression = Math.min(1.8, (r.speedMps * r.speedMps * Math.abs(effectiveCurv)) / 38.0);
    const verticalCrestDelta = (nextSample.slope - sample.slope) * 420;
    const kerbBump =
      Math.abs(r.laneOffset) > halfW * 0.56 ? Math.sin(state.elapsedSec * 38 + r.slotIndex) * 4.5 : 0;

    const targetFrontMm = Math.max(
      10,
      Math.min(118, 36 + brakingDive * 3.8 + centripetalCompression * 15 - accelSquat * 2.4 - verticalCrestDelta + kerbBump)
    );
    const targetRearMm = Math.max(
      12,
      Math.min(132, 34 + accelSquat * 3.4 + centripetalCompression * 18 - brakingDive * 2.0 - verticalCrestDelta + kerbBump * 0.8)
    );

    const kSpring = 72;
    const cDamp = 14.5;
    const fAcc = (targetFrontMm - r.frontForkTravelMm) * kSpring - r.frontForkVelMmPerS * cDamp;
    r.frontForkVelMmPerS += fAcc * dt;
    r.frontForkTravelMm = Math.max(8, Math.min(118, r.frontForkTravelMm + r.frontForkVelMmPerS * dt));

    const rAcc = (targetRearMm - r.rearShockTravelMm) * kSpring - r.rearShockVelMmPerS * cDamp;
    r.rearShockVelMmPerS += rAcc * dt;
    r.rearShockTravelMm = Math.max(10, Math.min(132, r.rearShockTravelMm + r.rearShockVelMmPerS * dt));
  }
}

function updateStandingsAndOvertakes(state: RaceEngineState): boolean {
  const prevRanks = new Map<number, number>();
  for (const r of state.riders) {
    prevRanks.set(r.slotIndex, r.rank);
  }

  const sorted = [...state.riders].sort((a, b) => b.totalProgress - a.totalProgress);

  let bestOvertakeCandidate: OvertakeEvent | null = null;
  const leaderProgress = sorted[0]?.totalProgress ?? 0;
  const nominalRefSpeed = 68;

  for (let idx = 0; idx < sorted.length; idx++) {
    const r = sorted[idx];
    const newRank = idx + 1;
    const oldRank = prevRanks.get(r.slotIndex) ?? newRank;
    r.prevRank = oldRank;
    r.rank = newRank;
    const gapDistM = Math.max(0, (leaderProgress - r.totalProgress) * state.circuit.totalLength);
    r.gapToLeaderSec = newRank === 1 ? 0 : Math.round((gapDistM / nominalRefSpeed) * 100) / 100;
    if (newRank !== oldRank) {
      r.rankDelta = oldRank - newRank;
    }

    if (
      newRank < oldRank &&
      state.elapsedSec > 1.2 &&
      state.overtakeCooldownSec <= 0
    ) {
      const passedRider = sorted[idx + 1];
      if (passedRider) {
        bestOvertakeCandidate = {
          id: state.nextOvertakeSeq++,
          passerSlot: r.slotIndex,
          passerName: r.displayName,
          passedSlot: passedRider.slotIndex,
          passedName: passedRider.displayName,
          newRank,
          timeSec: state.elapsedSec,
        };
      }
    }
  }

  state.standings = sorted;

  if (bestOvertakeCandidate) {
    state.activeOvertake = bestOvertakeCandidate;
    state.overtakeCooldownSec = 4.2;
    return true;
  } else if (state.activeOvertake && state.elapsedSec - state.activeOvertake.timeSec > 3.8) {
    state.activeOvertake = null;
  }
  return false;
}
