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

export function buildV4ExhaustWaveformCoeffs(
  manufacturer: EngineAudioFrame['manufacturer'],
  harmonicCount = 24
): { real: Float32Array<ArrayBuffer>; imag: Float32Array<ArrayBuffer> } {
  const len = Math.max(8, harmonicCount) + 1;
  const real = new Float32Array(new ArrayBuffer(len * 4));
  const imag = new Float32Array(new ArrayBuffer(len * 4));

  // Uneven 4-cylinder crank firing intervals (degrees over 720° 4-stroke cycle)
  const firingDeg: number[] =
    manufacturer === 'Ducati'
      ? [0, 90, 270, 360] // 90° V4 Desmodromic Big-Bang
      : manufacturer === 'Aprilia'
        ? [0, 68, 248, 316] // Narrow-angle V4 bark
        : manufacturer === 'KTM'
          ? [0, 78, 258, 336] // Sharp KTM RC16 pulse
          : manufacturer === 'Honda'
            ? [0, 90, 255, 345] // RC213V staggered V4
            : [0, 84, 184, 286]; // 2026 Yamaha YZR-M1 V4 uneven pulse

  const tiltDecay = manufacturer === 'KTM' ? 0.66 : manufacturer === 'Ducati' ? 0.62 : 0.68;

  let maxMag = 0;
  for (let k = 1; k < len; k++) {
    let sumCos = 0;
    let sumSin = 0;
    for (let c = 0; c < firingDeg.length; c++) {
      // Scale across 720-deg cycle so k=1 is fundamental firing cycle & k=2/3/4 capture Big-Bang asymmetry
      const phase = (2 * Math.PI * k * firingDeg[c]) / 450;
      sumCos += Math.cos(phase);
      sumSin += Math.sin(phase);
    }
    const avgCos = sumCos / firingDeg.length;
    const avgSin = sumSin / firingDeg.length;
    const formantBoost = k >= 2 && k <= 6 ? 1.24 : k <= 10 ? 1.04 : 0.86;
    const ampScale = (formantBoost / Math.pow(k, tiltDecay)) * (manufacturer === 'Ducati' && k === 2 ? 1.18 : 1.0);
    real[k] = avgCos * ampScale;
    imag[k] = avgSin * ampScale;
    const mag = Math.hypot(real[k], imag[k]);
    if (mag > maxMag) maxMag = mag;
  }

  if (maxMag > 1e-6) {
    const norm = 0.85 / maxMag;
    for (let k = 1; k < len; k++) {
      real[k] *= norm;
      imag[k] *= norm;
    }
  }
  return { real, imag };
}

function makeExhaustDriveCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 1024;
  const buffer = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * amount) * 0.86;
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

  // Focus motorcycle V4 harmonic & mechanical bank
  private oscFundamental: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private oscCrossplane: OscillatorNode | null = null;
  private oscCamScream: OscillatorNode | null = null;
  private oscGearWhine: OscillatorNode | null = null;
  private oscPack: OscillatorNode | null = null;

  private v4Waves = new Map<EngineAudioFrame['manufacturer'], PeriodicWave>();
  private activeWaveformMfr: EngineAudioFrame['manufacturer'] | null = null;

  private exhaustShaper: WaveShaperNode | null = null;
  private exhaustFilter: BiquadFilterNode | null = null;
  private exhaustBodyFilter: BiquadFilterNode | null = null;
  private exhaustHeaderFilter: BiquadFilterNode | null = null;
  private exhaustMegaphoneFilter: BiquadFilterNode | null = null;
  private focusEngineGain: GainNode | null = null;
  private packGain: GainNode | null = null;
  private camScreamGain: GainNode | null = null;
  private gearWhineGain: GainNode | null = null;

  // Airbox induction roar & aerodynamic wind
  private intakeSource: AudioBufferSourceNode | null = null;
  private intakeFilter: BiquadFilterNode | null = null;
  private intakeGain: GainNode | null = null;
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
  private decelPopCooldown = 0;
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
    compressor.threshold.value = -13;
    compressor.knee.value = 16;
    compressor.ratio.value = 4.2;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.14;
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

    const mfrs: EngineAudioFrame['manufacturer'][] = ['Ducati', 'Aprilia', 'KTM', 'Honda', 'Yamaha'];
    for (const mfr of mfrs) {
      const { real, imag } = buildV4ExhaustWaveformCoeffs(mfr, 24);
      this.v4Waves.set(mfr, ctx.createPeriodicWave(real, imag));
    }

    // Parallel dual exhaust formant pipeline (header chest + open titanium megaphone bark)
    this.focusEngineGain = ctx.createGain();
    this.focusEngineGain.gain.value = 0;

    this.exhaustShaper = ctx.createWaveShaper();
    this.exhaustShaper.curve = makeExhaustDriveCurve(2.85);
    this.exhaustShaper.oversample = '2x';

    this.exhaustBodyFilter = ctx.createBiquadFilter();
    this.exhaustBodyFilter.type = 'peaking';
    this.exhaustBodyFilter.frequency.value = 310;
    this.exhaustBodyFilter.Q.value = 1.35;
    this.exhaustBodyFilter.gain.value = 4.8;

    this.exhaustFilter = ctx.createBiquadFilter();
    this.exhaustFilter.type = 'lowpass';
    this.exhaustFilter.frequency.value = 1250;
    this.exhaustFilter.Q.value = 1.9;

    this.exhaustHeaderFilter = ctx.createBiquadFilter();
    this.exhaustHeaderFilter.type = 'bandpass';
    this.exhaustHeaderFilter.frequency.value = 360;
    this.exhaustHeaderFilter.Q.value = 1.6;

    this.exhaustMegaphoneFilter = ctx.createBiquadFilter();
    this.exhaustMegaphoneFilter.type = 'bandpass';
    this.exhaustMegaphoneFilter.frequency.value = 1080;
    this.exhaustMegaphoneFilter.Q.value = 1.35;

    const bodyBusGain = ctx.createGain();
    bodyBusGain.gain.value = 0.54;
    const headerBusGain = ctx.createGain();
    headerBusGain.gain.value = 0.66;
    const megaphoneBusGain = ctx.createGain();
    megaphoneBusGain.gain.value = 0.78;

    this.focusEngineGain.connect(this.exhaustShaper);
    this.exhaustShaper.connect(this.exhaustBodyFilter);

    this.exhaustBodyFilter.connect(this.exhaustFilter);
    this.exhaustFilter.connect(bodyBusGain);
    bodyBusGain.connect(this.panner);

    this.exhaustBodyFilter.connect(this.exhaustHeaderFilter);
    this.exhaustHeaderFilter.connect(headerBusGain);
    headerBusGain.connect(this.panner);

    this.exhaustBodyFilter.connect(this.exhaustMegaphoneFilter);
    this.exhaustMegaphoneFilter.connect(megaphoneBusGain);
    megaphoneBusGain.connect(this.panner);

    this.oscFundamental = ctx.createOscillator();
    const defaultWave = this.v4Waves.get('Ducati');
    if (defaultWave) {
      this.oscFundamental.setPeriodicWave(defaultWave);
      this.activeWaveformMfr = 'Ducati';
    } else {
      this.oscFundamental.type = 'sawtooth';
    }
    this.oscFundamental.frequency.value = 130;
    const fGain = ctx.createGain();
    fGain.gain.value = 0.42;
    this.oscFundamental.connect(fGain);
    fGain.connect(this.focusEngineGain);

    this.oscSub = ctx.createOscillator();
    this.oscSub.type = 'triangle';
    this.oscSub.frequency.value = 65;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.36;
    this.oscSub.connect(subGain);
    subGain.connect(this.focusEngineGain);

    this.oscCrossplane = ctx.createOscillator();
    this.oscCrossplane.type = 'sawtooth';
    this.oscCrossplane.frequency.value = 195;
    const crossGain = ctx.createGain();
    crossGain.gain.value = 0.21;
    this.oscCrossplane.connect(crossGain);
    crossGain.connect(this.focusEngineGain);

    this.oscCamScream = ctx.createOscillator();
    this.oscCamScream.type = 'sine';
    this.oscCamScream.frequency.value = 260;
    this.camScreamGain = ctx.createGain();
    this.camScreamGain.gain.value = 0.04;
    this.oscCamScream.connect(this.camScreamGain);
    this.camScreamGain.connect(this.focusEngineGain);

    // Straight-cut MotoGP racing gearbox whine
    this.oscGearWhine = ctx.createOscillator();
    this.oscGearWhine.type = 'triangle';
    this.oscGearWhine.frequency.value = 520;
    this.gearWhineGain = ctx.createGain();
    this.gearWhineGain.gain.value = 0;
    this.oscGearWhine.connect(this.gearWhineGain);
    this.gearWhineGain.connect(this.panner);

    // Nearby pack harmonic chorus
    this.oscPack = ctx.createOscillator();
    this.oscPack.type = 'sawtooth';
    this.oscPack.frequency.value = 134;
    this.packGain = ctx.createGain();
    this.packGain.gain.value = 0;
    this.oscPack.connect(this.packGain);
    this.packGain.connect(this.exhaustFilter);

    this.noiseBuffer = makeNoiseBuffer(ctx, 2.5);

    // Airbox induction roar (opens cleanly under throttle)
    this.intakeSource = ctx.createBufferSource();
    this.intakeSource.buffer = this.noiseBuffer;
    this.intakeSource.loop = true;

    this.intakeFilter = ctx.createBiquadFilter();
    this.intakeFilter.type = 'bandpass';
    this.intakeFilter.frequency.value = 1150;
    this.intakeFilter.Q.value = 1.4;

    this.intakeGain = ctx.createGain();
    this.intakeGain.gain.value = 0;

    this.intakeSource.connect(this.intakeFilter);
    this.intakeFilter.connect(this.intakeGain);
    this.intakeGain.connect(this.panner);

    // Aerodynamic wind rush layer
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
    this.oscGearWhine.start();
    this.oscPack.start();
    this.intakeSource.start();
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
    bp.frequency.setValueAtTime(upshift ? 480 : 290, now);
    bp.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(upshift ? 0.24 : 0.20, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (upshift ? 0.065 : 0.12));

    src.connect(bp);
    bp.connect(g);
    g.connect(this.panner);
    src.start(now);
    src.stop(now + 0.15);
  }

  private playOverrunPop(): void {
    if (!this.ctx || !this.panner || !this.noiseBuffer || !this.isUnlocked() || !this.engineEnabled || this.masterMuted) {
      return;
    }
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(185 + Math.random() * 145, now);
    bp.Q.value = 2.1;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.14 + Math.random() * 0.06, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.panner);
    src.start(now, Math.random() * 1.4, 0.07);
  }

  public updateFrame(frame: EngineAudioFrame, dt: number): void {
    if (this.disposed || !this.ctx || !this.isUnlocked()) return;
    if (!this.oscFundamental || !this.oscSub || !this.oscCrossplane || !this.oscCamScream || !this.oscGearWhine || !this.oscPack) return;
    if (
      !this.focusEngineGain ||
      !this.exhaustFilter ||
      !this.exhaustHeaderFilter ||
      !this.exhaustMegaphoneFilter ||
      !this.packGain ||
      !this.camScreamGain ||
      !this.gearWhineGain ||
      !this.intakeGain ||
      !this.intakeFilter ||
      !this.windGain ||
      !this.windFilter ||
      !this.panner
    ) {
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
      this.gearWhineGain.gain.setTargetAtTime(0, now, 0.06);
      this.intakeGain.gain.setTargetAtTime(0, now, 0.06);
      this.windGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    // Switch cached 90-degree V4 PeriodicWave dynamically when focused bike changes manufacturer
    if (this.activeWaveformMfr !== frame.manufacturer) {
      const wave = this.v4Waves.get(frame.manufacturer);
      if (wave) {
        this.oscFundamental.setPeriodicWave(wave);
        this.activeWaveformMfr = frame.manufacturer;
      }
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
        this.shiftCutTimer = 0.028;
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

    // Overrun deceleration exhaust crackle-pops during heavy braking
    if (this.decelPopCooldown > 0) {
      this.decelPopCooldown = Math.max(0, this.decelPopCooldown - dt);
    } else if (frame.phase === 'racing' && frame.pitchAngle > 0.026 && frame.speedMps > 28) {
      this.playOverrunPop();
      this.decelPopCooldown = 0.08 + Math.random() * 0.14;
    }

    // Doppler shift for trackside / curbside / flyby cameras
    let doppler = 1.0;
    if (frame.cameraMode === 1 || frame.cameraMode === 4 || frame.cameraMode === 7 || frame.cameraMode === 8) {
      const clampedVel = Math.max(-55, Math.min(55, frame.radialSpeedMps));
      doppler = 343 / (343 + clampedVel * 0.72);
    }

    // Firing-rate multiplier by 2026 V4 engine architecture
    const crossplaneHarmonic = frame.manufacturer === 'KTM' ? 1.48 : frame.manufacturer === 'Ducati' ? 1.505 : 1.525;
    const f0 = (rpm / 60) * 1.92 * doppler;

    this.oscFundamental.frequency.setTargetAtTime(f0, now, 0.022);
    this.oscSub.frequency.setTargetAtTime(f0 * 0.5, now, 0.022);
    this.oscCrossplane.frequency.setTargetAtTime(f0 * crossplaneHarmonic, now, 0.022);
    this.oscCamScream.frequency.setTargetAtTime(f0 * 2.02, now, 0.022);
    this.oscPack.frequency.setTargetAtTime(f0 * 1.032, now, 0.04);

    // Distance & camera-mode mix
    const distAtten =
      frame.cameraMode === 3
        ? 0.54
        : frame.cameraMode === 2 || frame.cameraMode === 5 || frame.cameraMode === 6
          ? 1.0
          : 1 / (1 + Math.max(0, frame.cameraDistanceM - 6) * 0.032);

    const waitingAtten = frame.phase === 'waiting' ? 0.34 : frame.phase === 'finished' ? 0.58 : 1.0;
    const shiftDip = this.shiftCutTimer > 0 ? 0.18 : 1.0;
    const rpmNorm = Math.max(0, Math.min(1, (rpm - 4000) / 12800));
    const throttleLoad = frame.pitchAngle <= 0.015 ? 1.0 : Math.max(0.58, 1.0 - frame.pitchAngle * 4.2);

    const targetGain = (0.17 + rpmNorm * 0.24 + frame.boostPower * 0.08) * throttleLoad * distAtten * waitingAtten * shiftDip;
    this.focusEngineGain.gain.setTargetAtTime(targetGain, now, 0.022);

    const camScreamLevel = Math.max(0, (rpmNorm - 0.42) * 0.17) * (1 + frame.boostPower * 0.6);
    this.camScreamGain.gain.setTargetAtTime(camScreamLevel, now, 0.04);

    // Sweeping dual exhaust formants
    this.exhaustFilter.frequency.setTargetAtTime(620 + rpmNorm * 2900 + frame.boostPower * 650, now, 0.03);
    this.exhaustHeaderFilter.frequency.setTargetAtTime(280 + rpmNorm * 230, now, 0.03);
    this.exhaustMegaphoneFilter.frequency.setTargetAtTime(840 + rpmNorm * 880 + frame.boostPower * 220, now, 0.03);

    // Straight-cut MotoGP gearbox whine
    const speedKmh = frame.speedMps * 3.6;
    const closeCamPresence =
      frame.cameraMode === 2 || frame.cameraMode === 5 || frame.cameraMode === 6 ? 1.0 : 0.35;
    const gearFreq = (410 + speedKmh * 2.85 + gear * 46) * doppler;
    const gearLevel =
      frame.phase === 'racing' && speedKmh > 30
        ? (0.016 + rpmNorm * 0.024) * closeCamPresence * distAtten
        : 0;
    this.oscGearWhine.frequency.setTargetAtTime(gearFreq, now, 0.03);
    this.gearWhineGain.gain.setTargetAtTime(gearLevel, now, 0.04);

    // Airbox induction roar when accelerating under full load
    const intakeOpen = frame.phase === 'racing' && frame.pitchAngle <= 0.015 && speedKmh > 65;
    const intakeLevel = intakeOpen
      ? (0.03 + rpmNorm * 0.075 + frame.boostPower * 0.035) * closeCamPresence * distAtten
      : 0;
    this.intakeFilter.frequency.setTargetAtTime(760 + rpmNorm * 1680, now, 0.04);
    this.intakeGain.gain.setTargetAtTime(intakeLevel, now, 0.04);

    // Pack rumble when multiple bikes fight closely
    const packLevel = Math.min(0.22, frame.nearbyBikesCount * 0.032) * distAtten * waitingAtten;
    this.packGain.gain.setTargetAtTime(packLevel, now, 0.06);

    // Wind rush scales strongly above 110 km/h in close chase/rider/gyro-tail cams
    const windLevel =
      frame.phase === 'racing' && speedKmh > 110
        ? Math.min(0.15, ((speedKmh - 110) / 240) * 0.15) * closeCamPresence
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
