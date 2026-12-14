import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUITS, getPreparedCircuit, sampleTrackAt } from './circuits';
import { mapTikTokGiftToPower } from './gifts';
import {
  ALL_CIRCUIT_IDS,
  assignRiderTeam,
  MAX_RIDERS,
  MOTOGP_TEAMS,
  TOTAL_LAPS,
  COUNTDOWN_SEC,
  FINISH_HOLD_SEC,
  createRaceEngine,
  startRace,
  applyGiftToRace,
  stepRaceEngine,
  startReplay,
  stepReplayPlayback,
  stopReplay,
  setReplayScrub,
  toggleReplayPause,
} from './raceEngine';
import * as THREE from 'three';
import { computeMotoGPTelemetryRpm } from '../audio/raceAudio';
import { MANUFACTURER_SPECS, MOTOGP_ROSTER_2026, type TeamId2026 } from '../data/motogpAssetsDb';
import { LIVERY_ATLAS, type AtlasRect } from '../three/textures';
import {
  AUTO_CAM_SEQUENCE,
  CAMERA_MODES,
  CameraObjectTracker,
  extractTrackedObjectSnapshot,
  type CameraMode,
} from '../three/cameraTracker';

test('all 10 MotoGP 2026 circuits form continuous non-crossing loops with authentic winding, pit lane & corner curvature', () => {
  assert.equal(ALL_CIRCUIT_IDS.length, 10);
  assert.ok(ALL_CIRCUIT_IDS.includes('goiania'));
  assert.ok(ALL_CIRCUIT_IDS.includes('balaton_park'));

  const ccw = (a: { x: number; z: number }, b: { x: number; z: number }, c: { x: number; z: number }) =>
    (c.z - a.z) * (b.x - a.x) > (b.z - a.z) * (c.x - a.x);

  for (const cid of ALL_CIRCUIT_IDS) {
    const circuit = getPreparedCircuit(cid);
    assert.equal(circuit.samples.length, 1024);
    assert.ok(circuit.totalLength > 2000, `${cid} too short: ${circuit.totalLength}`);

    const start = sampleTrackAt(circuit, 0);
    const almostEnd = sampleTrackAt(circuit, 0.9999);
    const dist = Math.hypot(start.x - almostEnd.x, start.z - almostEnd.z);
    assert.ok(dist < 2.5, `${cid} loop gap too large: ${dist}`);
    assert.equal(circuit.minimapPoints.length, 160);
    assert.equal(circuit.minimapSectors.length, 3);
    assert.ok(circuit.minimapSectors.every((sec) => sec.length >= 10), `${cid} sector empty`);
    assert.ok(circuit.minimapPitPoints.length >= 5, `${cid} pit lane missing`);
    assert.equal(circuit.minimapCornerLabels.length, CIRCUITS[cid].corners.length);
    assert.ok(circuit.minimapCornerLabels.length >= 9, `${cid} corners too few`);
    assert.ok(CIRCUITS[cid].turnsCount >= 10, `${cid} turnsCount too low`);

    // Verify signed area matches official clockwise vs counter-clockwise direction
    let area = 0;
    for (let i = 0; i < circuit.samples.length; i++) {
      const a = circuit.samples[i];
      const b = circuit.samples[(i + 1) % circuit.samples.length];
      area += a.x * b.z - b.x * a.z;
    }
    const actualDirection = area > 0 ? 'clockwise' : 'counter-clockwise';
    assert.equal(actualDirection, CIRCUITS[cid].direction, `${cid} winding mismatch`);

    // Verify zero self-intersections along subsampled track polygon
    const poly = circuit.samples.filter((_, idx) => idx % 4 === 0);
    const K = poly.length;
    let crossings = 0;
    for (let i = 0; i < K; i++) {
      for (let j = i + 4; j < K; j++) {
        if (i === 0 && j >= K - 4) continue;
        if (
          ccw(poly[i], poly[j], poly[(j + 1) % K]) !== ccw(poly[(i + 1) % K], poly[j], poly[(j + 1) % K]) &&
          ccw(poly[i], poly[(i + 1) % K], poly[j]) !== ccw(poly[i], poly[(i + 1) % K], poly[(j + 1) % K])
        ) {
          crossings++;
        }
      }
    }
    assert.equal(crossings, 0, `${cid} has ${crossings} self-intersection(s)`);

    // Verify every corner's direction matches actual spline curvature at corner.t
    for (const corner of CIRCUITS[cid].corners) {
      const cs = sampleTrackAt(circuit, corner.t);
      if (corner.direction === 'R') {
        assert.ok(cs.curvature > 0.002, `${cid} T${corner.number} (${corner.name}) expected R curvature > 0.002, got ${cs.curvature}`);
      } else {
        assert.ok(cs.curvature < -0.002, `${cid} T${corner.number} (${corner.name}) expected L curvature < -0.002, got ${cs.curvature}`);
      }
    }
  }
  assert.equal(CIRCUITS.lusail.lightingMode, 'night');
  const rbr = getPreparedCircuit('red_bull_ring');
  const ys = rbr.samples.map((s) => s.y);
  assert.ok(Math.max(...ys) - Math.min(...ys) > 8, 'Expected Red Bull Ring elevation climb');
});

test('cornering physics synchronizes lean angle and apex line into turn direction and pitch under braking/boost', () => {
  const engine = createRaceEngine('mugello');
  applyGiftToRace(engine, {
    eventId: 'corner-1',
    username: 'apex_tester',
    nickname: 'Apex Tester',
    giftName: 'Mawar',
    giftEmoji: '🌹',
    coins: 1,
    repeatCount: 1,
    powerPoints: 15,
    boostDurationSec: 4.5,
    accentHex: '#f43f5e',
    timestamp: Date.now(),
  });
  startRace(engine);

  for (let i = 0; i < Math.ceil((COUNTDOWN_SEC + 0.4) / 0.05); i++) {
    stepRaceEngine(engine, 0.05);
  }
  assert.equal(engine.phase, 'racing');

  const rider = engine.riders[0];
  // Locate sustained right-hand and left-hand turn entry segments
  let rightIdx = 0;
  let bestRightScore = -Infinity;
  let leftIdx = 0;
  let bestLeftScore = Infinity;
  const n = engine.circuit.lutCount;
  for (let idx = 0; idx < n; idx++) {
    const avgCurv =
      (engine.circuit.samples[idx].curvature +
        engine.circuit.samples[(idx + 8) % n].curvature +
        engine.circuit.samples[(idx + 16) % n].curvature) /
      3;
    if (avgCurv > bestRightScore) {
      bestRightScore = avgCurv;
      rightIdx = idx;
    }
    if (avgCurv < bestLeftScore) {
      bestLeftScore = avgCurv;
      leftIdx = idx;
    }
  }
  assert.ok(bestRightScore > 0.004);
  assert.ok(bestLeftScore < -0.004);

  // Place rider entering the sustained right turn
  rider.lapT = rightIdx / n;
  rider.totalProgress = rider.lapT;
  rider.speedMps = 62;
  rider.leanAngle = 0;
  for (let i = 0; i < 8; i++) {
    stepRaceEngine(engine, 0.05);
  }
  assert.ok(rider.leanAngle > 0.15, `Expected positive right leanAngle on right turn, got ${rider.leanAngle}`);
  assert.ok(rider.targetLaneOffset > 0, `Expected positive inside apex lane offset on right turn, got ${rider.targetLaneOffset}`);

  // Place rider entering sustained left turn
  rider.lapT = leftIdx / n;
  rider.totalProgress = rider.lapT;
  rider.speedMps = 62;
  rider.leanAngle = 0;
  for (let i = 0; i < 8; i++) {
    stepRaceEngine(engine, 0.05);
  }
  assert.ok(rider.leanAngle < -0.15, `Expected negative left leanAngle on left turn, got ${rider.leanAngle}`);
  assert.ok(rider.targetLaneOffset < 0, `Expected negative inside apex lane offset on left turn, got ${rider.targetLaneOffset}`);

  // Apply Galaxy boost on main straight -> negative pitch (front end lifts under acceleration)
  rider.lapT = 0.02;
  rider.totalProgress = 0.02;
  rider.speedMps = 60;
  applyGiftToRace(engine, {
    eventId: 'corner-boost',
    username: 'apex_tester',
    nickname: 'Apex Tester',
    giftName: 'Galaxy',
    giftEmoji: '🌌',
    coins: 1000,
    repeatCount: 1,
    powerPoints: 1150,
    boostDurationSec: 16,
    accentHex: '#38bdf8',
    timestamp: Date.now(),
  });
  for (let i = 0; i < 8; i++) {
    stepRaceEngine(engine, 0.05);
  }
  assert.ok(rider.pitchAngle < -0.02, `Expected negative pitchAngle (nose lift) during boost accel, got ${rider.pitchAngle}`);
});

test('race starts with empty grid (0 riders) and cannot start until at least 1 viewer gifts', () => {
  const engine = createRaceEngine('mugello');
  assert.equal(engine.phase, 'waiting');
  assert.equal(engine.riders.length, 0);
  assert.equal(engine.viewerCount, 0);

  // Cannot start with 0 gifted viewers
  assert.equal(startRace(engine), false);
  assert.equal(engine.phase, 'waiting');

  // 1st viewer sends a gift -> joins grid slot 0, manual start succeeds
  const res = applyGiftToRace(engine, {
    eventId: 'ev-1',
    username: 'andi_live',
    nickname: 'Andi Live',
    giftName: 'Mawar',
    giftEmoji: '🌹',
    coins: 1,
    repeatCount: 1,
    powerPoints: 15,
    boostDurationSec: 4.5,
    accentHex: '#f43f5e',
    timestamp: Date.now(),
  });
  assert.equal(res.accepted, true);
  assert.equal(res.isNewJoin, true);
  assert.equal(res.autoStarted, false);
  assert.equal(engine.riders.length, 1);
  assert.equal(startRace(engine), true);
  assert.equal(engine.phase, 'countdown');
});

test('22nd viewer gift auto-starts the race and enforces 22-participant cap', () => {
  const engine = createRaceEngine('mugello');

  for (let i = 1; i <= 21; i++) {
    const res = applyGiftToRace(engine, {
      eventId: `ev-${i}`,
      username: `viewer${i}`,
      nickname: `Viewer ${i}`,
      giftName: 'Mawar',
      giftEmoji: '🌹',
      coins: 1,
      repeatCount: 1,
      powerPoints: 15,
      boostDurationSec: 4.5,
      accentHex: '#f43f5e',
      timestamp: Date.now(),
    });
    assert.equal(res.accepted, true);
    assert.equal(res.autoStarted, false);
    assert.equal(engine.phase, 'waiting');
  }

  // 22nd viewer triggers automatic race start!
  const res22 = applyGiftToRace(engine, {
    eventId: 'ev-22',
    username: 'viewer22',
    nickname: 'Viewer 22',
    giftName: 'Mawar',
    giftEmoji: '🌹',
    coins: 1,
    repeatCount: 1,
    powerPoints: 15,
    boostDurationSec: 4.5,
    accentHex: '#f43f5e',
    timestamp: Date.now(),
  });
  assert.equal(res22.accepted, true);
  assert.equal(res22.autoStarted, true);
  assert.equal(engine.viewerCount, MAX_RIDERS);
  assert.equal(engine.phase, 'countdown');

  // 23rd distinct viewer cannot exceed 22-rider grid cap
  const extra = applyGiftToRace(engine, {
    eventId: 'ev-23',
    username: 'viewer23',
    nickname: 'Viewer 23',
    giftName: 'Mawar',
    giftEmoji: '🌹',
    coins: 1,
    repeatCount: 1,
    powerPoints: 15,
    boostDurationSec: 4.5,
    accentHex: '#f43f5e',
    timestamp: Date.now(),
  });
  assert.equal(extra.accepted, false);
  assert.equal(extra.reason, 'grid_full');

  // Existing viewer sending another gift accumulates points & boost
  const repeat = applyGiftToRace(engine, {
    eventId: 'ev-repeat',
    username: 'viewer5',
    nickname: 'Viewer 5',
    giftName: 'Galaxy',
    giftEmoji: '🌌',
    coins: 1000,
    repeatCount: 1,
    powerPoints: 1150,
    boostDurationSec: 16,
    accentHex: '#38bdf8',
    timestamp: Date.now(),
  });
  assert.equal(repeat.accepted, true);
  assert.equal(repeat.isNewJoin, false);
  const viewer5 = engine.riders.find((r) => r.username === 'viewer5');
  assert.ok(viewer5 && viewer5.giftPoints === 1165);
});

test('gift power accelerates viewer rider to overtake earlier grid starters', () => {
  const engine = createRaceEngine('mugello');

  // Join 3 viewers: viewer1 starts P1, viewer3 starts P3 then gets Galaxy gift
  for (let i = 1; i <= 3; i++) {
    applyGiftToRace(engine, {
      eventId: `join-${i}`,
      username: `pembalap${i}`,
      nickname: `Pembalap ${i}`,
      giftName: 'Mawar',
      giftEmoji: '🌹',
      coins: 1,
      repeatCount: 1,
      powerPoints: 15,
      boostDurationSec: 4.5,
      accentHex: '#f43f5e',
      timestamp: Date.now(),
    });
  }
  assert.equal(startRace(engine), true);

  for (let i = 0; i < Math.ceil((COUNTDOWN_SEC + 0.3) / 0.05); i++) {
    stepRaceEngine(engine, 0.05);
  }
  assert.equal(engine.phase, 'racing');

  const res = applyGiftToRace(engine, {
    eventId: 'boost-3',
    username: 'pembalap3',
    nickname: 'Pembalap 3',
    giftName: 'Galaxy',
    giftEmoji: '🌌',
    coins: 1000,
    repeatCount: 1,
    powerPoints: 1150,
    boostDurationSec: 16,
    accentHex: '#38bdf8',
    timestamp: Date.now(),
  });
  assert.equal(res.accepted, true);
  const giftedRider = engine.riders[res.slotIndex!];

  for (let i = 0; i < 300; i++) {
    stepRaceEngine(engine, 0.05);
  }

  assert.equal(giftedRider.rank, 1, `Expected gifted P3 rider to overtake to P1, got P${giftedRider.rank}`);
});

test('4-lap race finishes and automatically resets back to empty 0/22 waiting grid', () => {
  const engine = createRaceEngine('mugello');
  applyGiftToRace(engine, {
    eventId: 'solo',
    username: 'budi_live',
    nickname: '@budi_live',
    giftName: 'Mawar',
    giftEmoji: '🌹',
    coins: 1,
    repeatCount: 1,
    powerPoints: 15,
    boostDurationSec: 4.5,
    accentHex: '#f43f5e',
    timestamp: Date.now(),
  });
  startRace(engine);

  for (let i = 0; i < 50; i++) {
    stepRaceEngine(engine, 0.05);
  }
  assert.equal(engine.phase, 'racing');
  const startRaceNum = engine.raceNumber;

  const leader = engine.standings[0];
  leader.totalProgress = TOTAL_LAPS - 0.002;
  leader.lapT = 0.998;
  leader.speedMps = 75;

  for (let i = 0; i < 20; i++) {
    stepRaceEngine(engine, 0.05);
  }
  assert.equal(engine.phase, 'finished');
  assert.ok(engine.winnerSnapshot !== null);
  assert.equal(engine.winnerSnapshot!.topTen.length, 1);
  assert.ok(engine.winnerSnapshot!.topTen[0].bikeNumber > 0);
  assert.ok(engine.winnerSnapshot!.topTen[0].teamHex.startsWith('#'));

  for (let i = 0; i < Math.ceil((FINISH_HOLD_SEC + 0.5) / 0.05); i++) {
    stepRaceEngine(engine, 0.05);
  }

  assert.equal(engine.phase, 'waiting');
  assert.equal(engine.raceNumber, startRaceNum + 1);
  assert.equal(engine.riders.length, 0);
  assert.equal(engine.viewerCount, 0);
  assert.equal(engine.winnerSnapshot, null);
  assert.notEqual(engine.circuitId, 'mugello', 'Expected new race to automatically switch to a random different circuit');
  assert.ok(ALL_CIRCUIT_IDS.includes(engine.circuitId));
});

test('mapTikTokGiftToPower scales coins and repeat counts cleanly', () => {
  const rose = mapTikTokGiftToPower({ giftName: 'Rose', diamondCount: 1, repeatCount: 5 });
  assert.equal(rose.powerPoints, 75);
  assert.equal(rose.emoji, '🌹');
});

test('each race assigns 22 unique authentic MotoGP team liveries and reshuffles on reset', () => {
  const engine = createRaceEngine('mugello');
  const firstOrder = [...engine.liveryOrder];
  assert.equal(firstOrder.length, MAX_RIDERS);

  for (let i = 1; i <= MAX_RIDERS; i++) {
    applyGiftToRace(engine, {
      eventId: `liv-${i}`,
      username: `fan${i}`,
      nickname: `Fan ${i}`,
      giftName: 'Mawar',
      giftEmoji: '🌹',
      coins: 1,
      repeatCount: 1,
      powerPoints: 15,
      boostDurationSec: 4.5,
      accentHex: '#f43f5e',
      timestamp: Date.now(),
    });
  }

  const liveryIds = new Set(engine.riders.map((r) => r.team.liveryId));
  const bikeNumbers = new Set(engine.riders.map((r) => r.bikeNumber));
  assert.equal(liveryIds.size, MAX_RIDERS, 'All 22 bikes should have distinct MotoGP liveries');
  assert.equal(bikeNumbers.size, MAX_RIDERS, 'All 22 bikes should have distinct racing numbers');

  // Verify at least one reshuffled race produces a different livery order
  let changed = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    engine.phase = 'finished';
    engine.finishHoldRemainingSec = 0.01;
    stepRaceEngine(engine, 0.05);
    if (engine.liveryOrder.some((val, idx) => val !== firstOrder[idx])) {
      changed = true;
      break;
    }
  }
  assert.equal(changed, true, 'Expected liveryOrder to randomize across races');
});

test('computes MotoGP Rivals tyre compounds, gapToLeaderSec, and speedTrapKmh telemetry', () => {
  const engine = createRaceEngine('mugello');
  for (let i = 1; i <= 3; i++) {
    applyGiftToRace(engine, {
      eventId: `tel-${i}`,
      username: `racer${i}`,
      nickname: `Racer ${i}`,
      giftName: i === 3 ? 'Galaxy' : 'Mawar',
      giftEmoji: i === 3 ? '🌌' : '🌹',
      coins: i === 3 ? 1000 : 1,
      repeatCount: 1,
      powerPoints: i === 3 ? 1150 : 15,
      boostDurationSec: i === 3 ? 16 : 4.5,
      accentHex: '#38bdf8',
      timestamp: Date.now(),
    });
  }
  startRace(engine);
  for (let i = 0; i < 90; i++) {
    stepRaceEngine(engine, 0.05);
  }
  const p1 = engine.standings[0];
  const p2 = engine.standings[1];
  assert.equal(p1.gapToLeaderSec, 0);
  assert.ok(p2.gapToLeaderSec > 0, `Expected P2 positive gapToLeaderSec, got ${p2.gapToLeaderSec}`);
  assert.ok(['S', 'M', 'H'].includes(p1.tyreCompound));
  assert.ok(p1.speedTrapKmh > 180, `Expected high speed trap km/h, got ${p1.speedTrapKmh}`);
});

test('closely packed riders maintain smooth heading and lane separation without jitter spikes', () => {
  const engine = createRaceEngine('mugello');
  for (let i = 1; i <= 12; i++) {
    applyGiftToRace(engine, {
      eventId: `pack-${i}`,
      username: `pack${i}`,
      nickname: `Pack ${i}`,
      giftName: 'Mawar',
      giftEmoji: '🌹',
      coins: 1,
      repeatCount: 1,
      powerPoints: 15,
      boostDurationSec: 4.5,
      accentHex: '#f43f5e',
      timestamp: Date.now(),
    });
  }
  startRace(engine);

  for (let i = 0; i < Math.ceil((COUNTDOWN_SEC + 0.5) / 0.016); i++) {
    stepRaceEngine(engine, 0.016);
  }
  // Force all 12 riders into tight pack within 6 meters and same lane
  for (let i = 0; i < engine.riders.length; i++) {
    engine.riders[i].totalProgress = 0.05 + i * 0.0001;
    engine.riders[i].lapT = engine.riders[i].totalProgress;
    engine.riders[i].laneOffset = (i % 3) * 0.15;
    engine.riders[i].targetLaneOffset = engine.riders[i].laneOffset;
  }

  let maxHeadingStep = 0;
  let maxLaneStep = 0;
  const prevHeadings = engine.riders.map((r) => r.headingRad);
  const prevLanes = engine.riders.map((r) => r.laneOffset);

  for (let frame = 0; frame < 300; frame++) {
    stepRaceEngine(engine, 0.016);
    for (let i = 0; i < engine.riders.length; i++) {
      const r = engine.riders[i];
      let dH = Math.abs(r.headingRad - prevHeadings[i]);
      if (dH > Math.PI) dH = Math.PI * 2 - dH;
      const dL = Math.abs(r.laneOffset - prevLanes[i]);
      if (dH > maxHeadingStep) maxHeadingStep = dH;
      if (dL > maxLaneStep) maxLaneStep = dL;
      prevHeadings[i] = r.headingRad;
      prevLanes[i] = r.laneOffset;
    }
  }

  assert.ok(maxHeadingStep < 0.06, `Expected smooth heading change per 16ms frame, got ${maxHeadingStep}`);
  assert.ok(maxLaneStep < 0.12, `Expected smooth lane change per 16ms frame, got ${maxLaneStep}`);
});

test('computeMotoGPTelemetryRpm models 6-speed MotoGP gearbox, launch control countdown, and braking auto-blip', () => {
  const launch = computeMotoGPTelemetryRpm(0, 0, 0, true, 0.25);
  assert.equal(launch.gear, 1);
  assert.ok(launch.rpm >= 9600 && launch.rpm <= 12500, `Expected countdown launch RPM, got ${launch.rpm}`);

  const idle = computeMotoGPTelemetryRpm(0, 0, 0, false, 0.5);
  assert.equal(idle.gear, 1);
  assert.ok(idle.rpm >= 3900 && idle.rpm <= 4400, `Expected idle RPM, got ${idle.rpm}`);

  const speedsMps = [25, 42, 55, 68, 80, 94]; // ~90 km/h up to ~338 km/h
  let prevGear = 0;
  for (const v of speedsMps) {
    const res = computeMotoGPTelemetryRpm(v, 0.2, 0, false, 2.0);
    assert.ok(res.gear >= prevGear, `Expected monotonic gear progression for ${v} m/s`);
    assert.ok(res.rpm >= 7600 && res.rpm <= 16800, `Expected MotoGP RPM band for ${v} m/s, got ${res.rpm}`);
    prevGear = res.gear;
  }
  assert.equal(prevGear, 6);

  const normalCruise = computeMotoGPTelemetryRpm(55, 0, 0, false, 3.0);
  const brakingBlip = computeMotoGPTelemetryRpm(55, 0, 0.09, false, 3.0);
  assert.ok(brakingBlip.rpm > normalCruise.rpm, 'Expected downshift auto-blip RPM spike during braking');
});

test('MOTOGP_TEAMS covers 2026 5 manufacturers, new 2026 rookies/transfers, and assignRiderTeam swaps bike number & model', () => {
  assert.equal(MOTOGP_TEAMS.length, MAX_RIDERS);
  const manufacturers = new Set(MOTOGP_TEAMS.map((t) => t.manufacturer));
  assert.deepEqual(
    [...manufacturers].sort(),
    ['Aprilia', 'Ducati', 'Honda', 'KTM', 'Yamaha']
  );

  const toprak = MOTOGP_TEAMS.find((t) => t.bikeNumber === 7);
  assert.ok(toprak && toprak.officialRiderName.includes('Toprak'), 'Expected #7 Toprak Razgatlioglu in 2026 roster');
  assert.ok(toprak.motorcycleModel.includes('V4'), 'Expected 2026 Yamaha YZR-M1 V4');

  const diogo = MOTOGP_TEAMS.find((t) => t.bikeNumber === 11);
  assert.ok(diogo && diogo.officialRiderName.includes('Moreira'), 'Expected #11 Diogo Moreira in 2026 Pro Honda LCR');

  const martin = MOTOGP_TEAMS.find((t) => t.bikeNumber === 89);
  assert.ok(martin && martin.manufacturer === 'Aprilia' && martin.motorcycleModel.includes('GP26'));

  const engine = createRaceEngine('sepang');
  applyGiftToRace(engine, {
    eventId: 'swap-1',
    username: 'swap_user',
    nickname: 'Swap User',
    giftName: 'Mawar',
    giftEmoji: '🌹',
    coins: 1,
    repeatCount: 1,
    powerPoints: 15,
    boostDurationSec: 4.5,
    accentHex: '#f43f5e',
    timestamp: Date.now(),
  });
  const targetTeam = MOTOGP_TEAMS.find((t) => t.manufacturer === 'Aprilia')!;
  assert.equal(assignRiderTeam(engine, 0, targetTeam.liveryId), true);
  assert.equal(engine.riders[0].bikeNumber, targetTeam.bikeNumber);
  assert.equal(engine.riders[0].team.motorcycleModel, targetTeam.motorcycleModel);
  assert.equal(assignRiderTeam(engine, 0, 'nonexistent-livery'), false);
});

test('tire thermal/grip, spring-damper suspension, sector timing, collisions, and replay playback work end-to-end', () => {
  const engine = createRaceEngine('lusail');
  for (let i = 1; i <= 2; i++) {
    applyGiftToRace(engine, {
      eventId: `sim-${i}`,
      username: `sim${i}`,
      nickname: `Sim ${i}`,
      giftName: i === 2 ? 'Galaxy' : 'Mawar',
      giftEmoji: i === 2 ? '🌌' : '🌹',
      coins: i === 2 ? 1000 : 1,
      repeatCount: 1,
      powerPoints: i === 2 ? 1150 : 15,
      boostDurationSec: i === 2 ? 16 : 4.5,
      accentHex: '#38bdf8',
      timestamp: Date.now(),
    });
  }
  startRace(engine);

  // Run countdown + ~1 full lap (~15 seconds -> 300 steps of 0.05s)
  for (let i = 0; i < 450; i++) {
    stepRaceEngine(engine, 0.05);
  }

  const r0 = engine.riders[0];
  assert.ok(r0.tireTempC >= 60 && r0.tireTempC <= 130, `Unexpected tireTempC ${r0.tireTempC}`);
  assert.ok(r0.tireGrip >= 0.76 && r0.tireGrip <= 1.1, `Unexpected tireGrip ${r0.tireGrip}`);
  assert.ok(
    r0.frontForkTravelMm >= 8 && r0.frontForkTravelMm <= 118,
    `Unexpected fork mm ${r0.frontForkTravelMm}`
  );
  assert.ok(
    r0.rearShockTravelMm >= 10 && r0.rearShockTravelMm <= 132,
    `Unexpected shock mm ${r0.rearShockTravelMm}`
  );
  assert.ok(
    r0.lastSectorTimesMs[0] !== null && r0.lastSectorTimesMs[0] > 0,
    'Expected Sector 1 split recorded'
  );

  // Test close-quarters collision repulsion
  const r1 = engine.riders[1];
  r0.totalProgress = 1.25;
  r0.lapT = 0.25;
  r0.laneOffset = 0.2;
  r1.totalProgress = 1.25005;
  r1.lapT = 0.25005;
  r1.laneOffset = 0.25;
  r0.contactCooldownSec = 0;
  r1.contactCooldownSec = 0;
  stepRaceEngine(engine, 0.03);
  assert.ok(r0.collisionCount > 0 || r1.collisionCount > 0, 'Expected pairwise collision impulse');

  // Test Replay capture, scrub, pause & non-mutation of live progress
  assert.ok(engine.replay.frames.length >= 2, 'Expected replay frames captured during racing');
  const savedProgress = r0.totalProgress;
  assert.equal(startReplay(engine, 'instant'), true);
  assert.equal(engine.replay.active, true);
  setReplayScrub(engine, 0.5);
  const frameA = stepReplayPlayback(engine, 0.03);
  assert.ok(frameA !== null && frameA.riders.length === 2);
  assert.equal(toggleReplayPause(engine), true);
  assert.equal(r0.totalProgress, savedProgress, 'Replay playback must not mutate live progress');
  stopReplay(engine);
  assert.equal(engine.replay.active, false);
});

test('MOTOGP_ROSTER_2026 defines 22 unique motorcycles, 11 official teams, and authentic 2026 sponsor zones', () => {
  assert.equal(MOTOGP_ROSTER_2026.length, 22);
  const motorcycleIds = new Set(MOTOGP_ROSTER_2026.map((r) => r.motorcycleId));
  const liveryIds = new Set(MOTOGP_ROSTER_2026.map((r) => r.liveryId));
  const bikeNumbers = new Set(MOTOGP_ROSTER_2026.map((r) => r.bikeNumber));
  const teamIds = new Set(MOTOGP_ROSTER_2026.map((r) => r.teamId));

  assert.equal(motorcycleIds.size, 22);
  assert.equal(liveryIds.size, 22);
  assert.equal(bikeNumbers.size, 22);

  const expectedTeams: TeamId2026[] = [
    'ducati-lenovo',
    'bk8-gresini',
    'pertamina-vr46',
    'aprilia-racing',
    'trackhouse-motogp',
    'redbull-ktm-factory',
    'redbull-ktm-tech3',
    'honda-hrc-castrol',
    'honda-lcr-castrol',
    'honda-lcr-pro',
    'monster-yamaha',
    'prima-pramac-yamaha',
  ];
  for (const tid of expectedTeams) {
    assert.ok(teamIds.has(tid), `Expected 2026 teamId ${tid} in MOTOGP_ROSTER_2026`);
  }

  for (const bike of MOTOGP_ROSTER_2026) {
    assert.equal(bike.seasonId, '2026');
    assert.ok(
      ['gloss_racing', 'matte_carbon', 'satin_metallic'].includes(bike.finishStyle),
      `Invalid finishStyle on ${bike.liveryId}`
    );
    assert.ok(bike.sponsors.frontNose.length > 0);
    assert.ok(bike.sponsors.sideFairing.length > 0);
    assert.ok(bike.sponsors.fuelTank.length > 0);
    assert.ok(bike.sponsors.tankPad.length > 0);
    assert.ok(bike.sponsors.tailSection.length > 0);
    assert.ok(bike.sponsors.exhaustBrand.length > 0);
    assert.ok(bike.sponsors.swingarm.length >= 3);
  }
});

test('MANUFACTURER_SPECS provides 5 distinct prototype architectures and LIVERY_ATLAS has zero overlaps', () => {
  const specs = Object.values(MANUFACTURER_SPECS);
  assert.equal(specs.length, 5);
  assert.equal(new Set(specs.map((s) => s.wingStyle)).size, 5);
  assert.equal(new Set(specs.map((s) => s.exhaustStyle)).size, 5);
  assert.equal(new Set(specs.map((s) => s.tailAeroStyle)).size, 5);
  assert.equal(new Set(specs.map((s) => s.intakeShape)).size, 5);
  assert.equal(new Set(specs.map((s) => s.fairingSilhouette)).size, 5);

  const rects: Array<[string, AtlasRect]> = Object.entries(LIVERY_ATLAS).flatMap(([k, v]) =>
    typeof v === 'number' ? [] : [[k, { x: v.x, y: v.y, w: v.w, h: v.h }]]
  );
  assert.ok(rects.length >= 15);
  for (const [name, r] of rects) {
    assert.ok(r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0, `Invalid rect ${name}`);
    assert.ok(r.x + r.w <= LIVERY_ATLAS.size && r.y + r.h <= LIVERY_ATLAS.size, `Out of bounds ${name}`);
  }
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const [nameA, a] = rects[i];
      const [nameB, b] = rects[j];
      const overlapX = a.x < b.x + b.w && a.x + a.w > b.x;
      const overlapY = a.y < b.y + b.h && a.y + a.h > b.y;
      assert.equal(overlapX && overlapY, false, `LIVERY_ATLAS overlap between ${nameA} and ${nameB}`);
    }
  }
});

test('CAMERA_MODES removes Map+PiP, includes Helikopter + new modes, and CameraObjectTracker tracks 3D objects smoothly across all 8 modes', () => {
  assert.equal(CAMERA_MODES.length, 8);
  assert.equal(
    CAMERA_MODES.some((m) => /pip/i.test(m.key) || /pip/i.test(m.label)),
    false,
    'Map+PiP must be completely removed'
  );
  const heli = CAMERA_MODES.find((m) => m.id === 3);
  assert.ok(heli && heli.key === 'helicopter' && heli.label === 'Helikopter');
  assert.ok(AUTO_CAM_SEQUENCE.includes(3));
  assert.ok(AUTO_CAM_SEQUENCE.includes(6));
  assert.ok(AUTO_CAM_SEQUENCE.includes(7));
  assert.ok(AUTO_CAM_SEQUENCE.includes(8));

  // Verify live THREE.Object3D extraction & tracking across all 8 modes
  const tracker = new CameraObjectTracker();
  const bikeObjA = new THREE.Group();
  bikeObjA.position.set(120, 4, -85);
  bikeObjA.rotation.y = Math.PI * 0.35;

  const snapA = extractTrackedObjectSnapshot(bikeObjA, 'rider-slot-0', 0.42, -0.05, 0.7, 74, 0.25);
  assert.ok(Math.abs(snapA.worldPos.x - 120) < 1e-4);
  assert.ok(Math.abs(snapA.worldPos.z + 85) < 1e-4);
  assert.ok(Math.abs(snapA.forwardDir.length() - 1) < 1e-4);

  const hint = { x: 130, y: 4, z: -78, nx: -0.6, nz: 0.8, curvature: 0.008, defaultSide: -1 };

  for (const meta of CAMERA_MODES) {
    const mode: CameraMode = meta.id;
    const firstFrame = tracker.update(snapA, mode, 12.5, 1 / 60, hint, false);
    assert.ok(Number.isFinite(firstFrame.position.x) && Number.isFinite(firstFrame.position.y) && Number.isFinite(firstFrame.position.z));
    assert.ok(Number.isFinite(firstFrame.lookAt.x) && Number.isFinite(firstFrame.lookAt.y) && Number.isFinite(firstFrame.lookAt.z));
    assert.ok(Number.isFinite(firstFrame.fov) && firstFrame.fov >= 30 && firstFrame.fov <= 80);

    let pose = firstFrame;
    for (let f = 1; f <= 45; f++) {
      pose = tracker.update(snapA, mode, 12.5 + f / 60, 1 / 60, hint, false);
    }

    if (mode === 3) {
      // Smooth transition from chase (y~5.6) to helicopter: first frame didn't teleport, settled frame is high overhead
      assert.ok(firstFrame.position.y < snapA.worldPos.y + 18, 'Mode transition to Helikopter must glide smoothly, not snap');
      assert.ok(pose.position.y >= snapA.worldPos.y + 20, `Helicopter alt too low after glide: ${pose.position.y}`);
      assert.ok(pose.lookAt.y < pose.position.y);
    }
    if (mode === 6) {
      // Gyro Tail maintains level horizon up=(0,1,0) and sits tightly behind the bike tail
      assert.ok(pose.up.y > 0.9);
      const tailDist = pose.position.distanceTo(snapA.worldPos);
      assert.ok(tailDist <= 2.6, `Gyro Tail too far from bike: ${tailDist}`);
    }
    if (mode === 7) {
      // Apex Curb stays low kerbside within 9m and aims directly toward tracked rider center (fits 9:16 portrait FOV)
      const curbDist = pose.position.distanceTo(snapA.worldPos);
      assert.ok(curbDist <= 9.0, `Apex Curb too far from bike: ${curbDist}`);
      assert.ok(pose.position.y <= snapA.worldPos.y + 0.9, `Apex Curb too high: ${pose.position.y}`);
      const camToLook = pose.lookAt.clone().sub(pose.position).normalize();
      const camToBike = snapA.worldPos.clone().add(new THREE.Vector3(0, 0.65, 0)).sub(pose.position).normalize();
      const aimAngleDeg = THREE.MathUtils.radToDeg(camToLook.angleTo(camToBike));
      assert.ok(aimAngleDeg < 8, `Apex Curb off-target by ${aimAngleDeg} deg`);
    }
  }

  // Verify smooth C1 handoff when switching tracked Object3D from rider A to rider B
  const bikeObjB = new THREE.Group();
  bikeObjB.position.set(220, 6, 40);
  bikeObjB.rotation.y = -0.5;
  const snapB = extractTrackedObjectSnapshot(bikeObjB, 'rider-slot-1', -0.3, 0, 0.2, 68, 0.35);

  const firstStep = tracker.update(snapB, 3, 12.6, 1 / 60, hint, false);
  assert.ok(tracker.getHandoffBlend() < 0.2, 'Switching objects must start smooth C1 handoff instead of teleporting');
  assert.ok(firstStep.trackedPos.distanceTo(snapB.worldPos) > 50, 'First step must blend gradually from A toward B');

  for (let i = 0; i < 60; i++) {
    tracker.update(snapB, 3, 12.6 + (i + 1) / 60, 1 / 60, hint, false);
  }
  assert.equal(tracker.getHandoffBlend(), 1);
  const settled = tracker.update(snapB, 3, 14.0, 1 / 60, hint, false);
  assert.ok(settled.trackedPos.distanceTo(snapB.worldPos) < 0.05);
});




