import type { CameraMode } from '../components/MotoGPScene3D';
import type { RacePhase } from '../game/raceEngine';

export interface EngineAudioFrame {
  phase: RacePhase;
  paused: boolean;
  cameraMode: CameraMode;
  speedMps: number;
  boostPower: number;
  pitchAngle: number;
  leanAngle: number;
  countdownSec: number;
  elapsedSec: number;
  nearbyBikesCount: number;
  cameraDistanceM: number;
  radialSpeedMps: number;
  stereoPan: number; // -1..1
  manufacturer: 'Ducati' | 'Aprilia' | 'Yamaha' | 'KTM' | 'Honda';
  hasRiders: boolean;
}

export interface GearRpmResult {
  gear: number;
  rpm: number;
}

const GEAR_TOP_KMH = [122, 174, 222, 266, 306, 362];
const GEAR_MIN_KMH = [0, 96, 146, 194, 238, 278];

export function computeMotoGPTelemetryRpm(
  speedMps: number,
  boostPower: number,
  pitchAngle: number,
  isCountdown: boolean,
  elapsedSec: number
): GearRpmResult {
  if (isCountdown) {
    // Launch control rev oscillation on starting grid (~10,200 - 12,400 RPM)
    const revWave = 0.5 + 0.5 * Math.sin(elapsedSec * 22);
    return { gear: 1, rpm: 9600 + revWave * 2800 };
  }

  const kmh = Math.max(0, speedMps * 3.6);
  if (kmh < 4) {
    return { gear: 1, rpm: 4100 + Math.sin(elapsedSec * 14) * 180 };
  }

  let gear = 1;
  for (let g = 0; g < GEAR_TOP_KMH.length; g++) {
    gear = g + 1;
    if (kmh <= GEAR_TOP_KMH[g]) break;
  }

  const low = GEAR_MIN_KMH[gear - 1];
  const high = GEAR_TOP_KMH[gear - 1];
  const ratio = Math.max(0, Math.min(1, (kmh - low) / Math.max(1, high - low)));

  // MotoGP torque band sits roughly 7,800 -> 16,300 RPM
  let rpm = 7600 + ratio * 8400 + boostPower * 650;
  // Slight downshift auto-blip when braking hard (pitchAngle > 0)
  if (pitchAngle > 0.04) {
    rpm += Math.min(1100, pitchAngle * 8500);
  }
  return {
    gear,
    rpm: Math.max(4000, Math.min(16800, rpm)),
  };
}

function makeExhaustDriveCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 1024;
  const buffer = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * amount) * 0.85;
  }
  return curve;
}

function makeNoiseBuffer(ctx: AudioContext, seconds = 2.0): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
  }
  return buf;
}

export class MotoGPAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineDuckGain: GainNode | null = null;
  private engineVolumeGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private panner: StereoPannerNode | null = null;

  // Focus motorcycle V4/Inline-4 bank
  private oscFundamental: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private oscCrossplane: OscillatorNode | null = null;
  private oscCamScream: OscillatorNode | null = null;
  private oscPack: OscillatorNode | null = null;

  private exhaustShaper: WaveShaperNode | null = null;
  private exhaustFilter: BiquadFilterNode | null = null;
  private exhaustBodyFilter: BiquadFilterNode | null = null;
  private focusEngineGain: GainNode | null = null;
  private packGain: GainNode | null = null;
  private camScreamGain: GainNode | null = null;

  // Aerodynamic wind & exhaust overrun noise
  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private unlocked = false;
  private disposed = false;

  private engineEnabled = true;
  private masterMuted = false;
  private engineVolume = 0.65;
  private voiceVolume = 0.95;

  private prevGear = 1;
  private prevPhase: RacePhase = 'waiting';
  private lastCountdownBeepIdx = -1;
  private shiftCutTimer = 0;
  private duckLevel = 1.0;
  private activeVoiceCount = 0;
  private currentWavSource: AudioBufferSourceNode | null = null;

  public isUnlocked(): boolean {
    return this.unlocked && this.ctx?.state === 'running';
  }

  public unlock(): boolean {
    if (this.disposed) return false;
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.buildGraph(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => {
        this.unlocked = true;
      });
    } else {
      this.unlocked = true;
    }
    return true;
  }

  private buildGraph(ctx: AudioContext): void {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.16;
    compressor.connect(ctx.destination);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.masterMuted ? 0 : 1;
    this.masterGain.connect(compressor);

    this.engineDuckGain = ctx.createGain();
    this.engineDuckGain.gain.value = 1.0;
    this.engineDuckGain.connect(this.masterGain);

    this.engineVolumeGain = ctx.createGain();
    this.engineVolumeGain.gain.value = this.engineEnabled ? this.engineVolume : 0;
    this.engineVolumeGain.connect(this.engineDuckGain);

    this.panner = ctx.createStereoPanner();
    this.panner.connect(this.engineVolumeGain);

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.72;
    this.sfxGain.connect(this.masterGain);

    this.voiceGain = ctx.createGain();
    this.voiceGain.gain.value = this.voiceVolume;
    this.voiceGain.connect(this.masterGain);

    // Exhaust tone shaping pipeline
    this.focusEngineGain = ctx.createGain();
    this.focusEngineGain.gain.value = 0;

    this.exhaustShaper = ctx.createWaveShaper();
    this.exhaustShaper.curve = makeExhaustDriveCurve(2.4);
    this.exhaustShaper.oversample = '2x';

    this.exhaustFilter = ctx.createBiquadFilter();
    this.exhaustFilter.type = 'lowpass';
    this.exhaustFilter.frequency.value = 950;
    this.exhaustFilter.Q.value = 2.6;

    this.exhaustBodyFilter = ctx.createBiquadFilter();
    this.exhaustBodyFilter.type = 'peaking';
    this.exhaustBodyFilter.frequency.value = 340;
    this.exhaustBodyFilter.Q.value = 1.5;
    this.exhaustBodyFilter.gain.value = 5.5;

    this.focusEngineGain.connect(this.exhaustShaper);
    this.exhaustShaper.connect(this.exhaustBodyFilter);
    this.exhaustBodyFilter.connect(this.exhaustFilter);
    this.exhaustFilter.connect(this.panner);

    this.oscFundamental = ctx.createOscillator();
    this.oscFundamental.type = 'sawtooth';
    this.oscFundamental.frequency.value = 130;
    const fGain = ctx.createGain();
    fGain.gain.value = 0.34;
    this.oscFundamental.connect(fGain);
    fGain.connect(this.focusEngineGain);

    this.oscSub = ctx.createOscillator();
    this.oscSub.type = 'triangle';
    this.oscSub.frequency.value = 65;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.42;
    this.oscSub.connect(subGain);
    subGain.connect(this.focusEngineGain);

    this.oscCrossplane = ctx.createOscillator();
    this.oscCrossplane.type = 'sawtooth';
    this.oscCrossplane.frequency.value = 195;
    const crossGain = ctx.createGain();
    crossGain.gain.value = 0.19;
    this.oscCrossplane.connect(crossGain);
    crossGain.connect(this.focusEngineGain);

    this.oscCamScream = ctx.createOscillator();
    this.oscCamScream.type = 'sine';
    this.oscCamScream.frequency.value = 260;
    this.camScreamGain = ctx.createGain();
    this.camScreamGain.gain.value = 0.04;
    this.oscCamScream.connect(this.camScreamGain);
    this.camScreamGain.connect(this.focusEngineGain);

    // Nearby pack harmonic chorus
    this.oscPack = ctx.createOscillator();
    this.oscPack.type = 'sawtooth';
    this.oscPack.frequency.value = 134;
    this.packGain = ctx.createGain();
    this.packGain.gain.value = 0;
    this.oscPack.connect(this.packGain);
    this.packGain.connect(this.exhaustFilter);

    // Aerodynamic wind rush layer
    this.noiseBuffer = makeNoiseBuffer(ctx, 2.5);
    this.windSource = ctx.createBufferSource();
    this.windSource.buffer = this.noiseBuffer;
    this.windSource.loop = true;

    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 650;
    this.windFilter.Q.value = 0.8;

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;

    this.windSource.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.engineVolumeGain);

    this.oscFundamental.start();
    this.oscSub.start();
    this.oscCrossplane.start();
    this.oscCamScream.start();
    this.oscPack.start();
    this.windSource.start();
  }

  public setMasterMuted(muted: boolean): void {
    this.masterMuted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.03);
    }
  }

  public setEngineEnabled(enabled: boolean): void {
    this.engineEnabled = enabled;
    if (this.ctx && this.engineVolumeGain) {
      this.engineVolumeGain.gain.setTargetAtTime(enabled ? this.engineVolume : 0, this.ctx.currentTime, 0.04);
    }
  }

  public setEngineVolume(vol: number): void {
    this.engineVolume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.engineVolumeGain && this.engineEnabled) {
      this.engineVolumeGain.gain.setTargetAtTime(this.engineVolume, this.ctx.currentTime, 0.04);
    }
  }

  public setVoiceVolume(vol: number): void {
    this.voiceVolume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.voiceGain) {
      this.voiceGain.gain.setTargetAtTime(this.voiceVolume, this.ctx.currentTime, 0.04);
    }
  }

  public beginVoiceDuck(): void {
    this.activeVoiceCount++;
    this.duckLevel = 0.44;
    if (this.ctx && this.engineDuckGain) {
      this.engineDuckGain.gain.setTargetAtTime(this.duckLevel, this.ctx.currentTime, 0.08);
    }
  }

  public endVoiceDuck(): void {
    this.activeVoiceCount = Math.max(0, this.activeVoiceCount - 1);
    if (this.activeVoiceCount === 0) {
      this.duckLevel = 1.0;
      if (this.ctx && this.engineDuckGain) {
        this.engineDuckGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.28);
      }
    }
  }

  public async playWavBase64(base64: string, onEnd?: () => void): Promise<void> {
    if (!this.unlock() || !this.ctx || !this.voiceGain || this.masterMuted) {
      onEnd?.();
      return;
    }
    try {
      this.stopCurrentWav();
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const audioBuf = await this.ctx.decodeAudioData(bytes.buffer.slice(0));
      if (this.disposed) {
        onEnd?.();
        return;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(this.voiceGain);
      this.currentWavSource = src;
      src.onended = () => {
        if (this.currentWavSource === src) {
          this.currentWavSource = null;
        }
        onEnd?.();
      };
      src.start();
    } catch {
      onEnd?.();
    }
  }

  public stopCurrentWav(): void {
    if (this.currentWavSource) {
      try {
        this.currentWavSource.stop();
      } catch {
        // ignore if already stopped
      }
      this.currentWavSource = null;
    }
  }

  public playStartLightBeep(isLightsOut: boolean): void {
    if (!this.ctx || !this.sfxGain || !this.isUnlocked() || this.masterMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isLightsOut ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isLightsOut ? 880 : 540, now);
    if (isLightsOut) {
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
    }
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(isLightsOut ? 0.24 : 0.14, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (isLightsOut ? 0.42 : 0.16));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (isLightsOut ? 0.45 : 0.18));
  }

  public playShiftPop(upshift: boolean): void {
    if (!this.ctx || !this.exhaustFilter || !this.panner || !this.isUnlocked() || !this.engineEnabled || this.masterMuted) {
      return;
    }
    if (!this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(upshift ? 420 : 280, now);
    bp.Q.value = 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(upshift ? 0.22 : 0.18, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (upshift ? 0.075 : 0.14));

    src.connect(bp);
    bp.connect(g);
    g.connect(this.panner);
    src.start(now);
    src.stop(now + 0.16);
  }

  public updateFrame(frame: EngineAudioFrame, dt: number): void {
    if (this.disposed || !this.ctx || !this.isUnlocked()) return;
    if (!this.oscFundamental || !this.oscSub || !this.oscCrossplane || !this.oscCamScream || !this.oscPack) return;
    if (!this.focusEngineGain || !this.exhaustFilter || !this.packGain || !this.camScreamGain || !this.windGain || !this.windFilter || !this.panner) {
      return;
    }

    const now = this.ctx.currentTime;

    // Countdown lights & lights-out audio cues
    if (frame.phase === 'countdown') {
      const litIdx = Math.min(4, Math.floor((1.6 - frame.countdownSec) / 0.3));
      if (litIdx >= 0 && litIdx !== this.lastCountdownBeepIdx) {
        this.lastCountdownBeepIdx = litIdx;
        this.playStartLightBeep(false);
      }
    } else {
      if (this.prevPhase === 'countdown' && frame.phase === 'racing') {
        this.playStartLightBeep(true);
      }
      this.lastCountdownBeepIdx = -1;
    }
    this.prevPhase = frame.phase;

    if (frame.paused || !frame.hasRiders || this.masterMuted || !this.engineEnabled) {
      this.focusEngineGain.gain.setTargetAtTime(0, now, 0.06);
      this.packGain.gain.setTargetAtTime(0, now, 0.06);
      this.windGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const { gear, rpm } = computeMotoGPTelemetryRpm(
      frame.speedMps,
      frame.boostPower,
      frame.pitchAngle,
      frame.phase === 'countdown',
      frame.elapsedSec
    );

    if (frame.phase === 'racing' && gear !== this.prevGear) {
      if (gear > this.prevGear) {
        this.shiftCutTimer = 0.045;
        this.playShiftPop(true);
      } else {
        this.playShiftPop(false);
      }
      this.prevGear = gear;
    } else if (frame.phase === 'waiting') {
      this.prevGear = 1;
    }

    if (this.shiftCutTimer > 0) {
      this.shiftCutTimer = Math.max(0, this.shiftCutTimer - dt);
    }

    // Doppler shift for trackside / curbside / flyby cameras
    let doppler = 1.0;
    if (frame.cameraMode === 1 || frame.cameraMode === 4 || frame.cameraMode === 7 || frame.cameraMode === 8) {
      const clampedVel = Math.max(-55, Math.min(55, frame.radialSpeedMps));
      doppler = 343 / (343 + clampedVel * 0.72);
    }

    // Firing-rate multiplier by engine architecture (V4 crossplane vs Inline-4 Yamaha screamer)
    const crossplaneHarmonic = frame.manufacturer === 'Yamaha' ? 2.0 : frame.manufacturer === 'KTM' ? 1.48 : 1.505;
    const f0 = (rpm / 60) * 1.95 * doppler;

    this.oscFundamental.frequency.setTargetAtTime(f0, now, 0.025);
    this.oscSub.frequency.setTargetAtTime(f0 * 0.5, now, 0.025);
    this.oscCrossplane.frequency.setTargetAtTime(f0 * crossplaneHarmonic, now, 0.025);
    this.oscCamScream.frequency.setTargetAtTime(f0 * 2.02, now, 0.025);
    this.oscPack.frequency.setTargetAtTime(f0 * 1.032, now, 0.04);

    // Distance & camera-mode mix
    const distAtten =
      frame.cameraMode === 3
        ? 0.54
        : frame.cameraMode === 2 || frame.cameraMode === 5 || frame.cameraMode === 6
          ? 1.0
          : 1 / (1 + Math.max(0, frame.cameraDistanceM - 6) * 0.032);

    const waitingAtten = frame.phase === 'waiting' ? 0.34 : frame.phase === 'finished' ? 0.58 : 1.0;
    const shiftDip = this.shiftCutTimer > 0 ? 0.25 : 1.0;
    const rpmNorm = Math.max(0, Math.min(1, (rpm - 4000) / 12800));

    const targetGain = (0.16 + rpmNorm * 0.24 + frame.boostPower * 0.08) * distAtten * waitingAtten * shiftDip;
    this.focusEngineGain.gain.setTargetAtTime(targetGain, now, 0.025);

    const camScreamLevel = Math.max(0, (rpmNorm - 0.45) * 0.16) * (1 + frame.boostPower * 0.6);
    this.camScreamGain.gain.setTargetAtTime(camScreamLevel, now, 0.04);

    const filterFreq = 580 + rpmNorm * 2900 + frame.boostPower * 650;
    this.exhaustFilter.frequency.setTargetAtTime(filterFreq, now, 0.03);

    // Pack rumble when multiple bikes fight closely
    const packLevel = Math.min(0.22, frame.nearbyBikesCount * 0.032) * distAtten * waitingAtten;
    this.packGain.gain.setTargetAtTime(packLevel, now, 0.06);

    // Wind rush scales strongly above 130 km/h in close chase/rider/gyro-tail cams
    const speedKmh = frame.speedMps * 3.6;
    const windPresence =
      frame.cameraMode === 2 || frame.cameraMode === 5 || frame.cameraMode === 6 ? 1.0 : 0.35;
    const windLevel =
      frame.phase === 'racing' && speedKmh > 110
        ? Math.min(0.16, ((speedKmh - 110) / 240) * 0.16) * windPresence
        : 0;
    this.windFilter.frequency.setTargetAtTime(460 + speedKmh * 2.8, now, 0.05);
    this.windGain.gain.setTargetAtTime(windLevel, now, 0.06);

    // Stereo panning for trackside / curbside / hero sweeps
    const pan =
      frame.cameraMode === 1 || frame.cameraMode === 4 || frame.cameraMode === 7 || frame.cameraMode === 8
        ? Math.max(-0.85, Math.min(0.85, frame.stereoPan))
        : 0;
    this.panner.pan.setTargetAtTime(pan, now, 0.03);
  }

  public dispose(): void {
    this.disposed = true;
    this.stopCurrentWav();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
