import React, { useEffect, useState } from 'react';
import {
  Camera,
  Eye,
  Flag,
  Gift,
  Mic,
  Pause,
  Play,
  Radio,
  Rewind,
  RotateCcw,
  Sparkles,
  Tag,
  Volume2,
  VolumeX,
  WifiOff,
  Zap,
} from 'lucide-react';
import { CIRCUITS, CircuitDefinition } from '../game/circuits';
import { GiftPreset, IncomingGiftEvent, TIKTOK_GIFT_PRESETS } from '../game/gifts';
import { MAX_RIDERS, MOTOGP_TEAMS, PaceMode, TOTAL_LAPS } from '../game/raceEngine';
import { MANUFACTURER_SPECS } from '../data/motogpAssetsDb';
import {
  BikeInspectionAngle,
  BikeInspectionState,
  CameraMode,
  GraphicsQuality,
  HudSnapshot,
} from './MotoGPScene3D';
import { CAMERA_MODES } from '../three/cameraTracker';
import type { CommentaryStatus } from '../audio/commentaryEngine';

export interface TikTokConnectionStatus {
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  username: string;
  roomId?: string;
  viewerCount: number;
  message?: string;
}

interface StudioPanelProps {
  tiktokStatus: TikTokConnectionStatus;
  hud: HudSnapshot;
  cameraMode: CameraMode;
  autoCam: boolean;
  overtakeAutoFocus: boolean;
  graphicsQuality: GraphicsQuality;
  recentGifts: IncomingGiftEvent[];
  onConnectTikTok: (username: string) => Promise<void>;
  onDisconnectTikTok: () => Promise<void>;
  onSendTestGift: (username: string, preset: GiftPreset) => Promise<void>;
  onSelectCircuit: (id: CircuitDefinition['id']) => void;
  onSelectCamera: (cam: CameraMode) => void;
  onToggleAutoCam: () => void;
  onToggleOvertakeFocus: () => void;
  onSetGraphicsQuality: (q: GraphicsQuality) => void;
  onStartRace: () => void;
  onResetRace: () => void;
  onSetPaceMode: (slotIndex: number, mode: PaceMode) => void;
  onTriggerAttack: (slotIndex: number) => void;
  audioMuted: boolean;
  onToggleAudioMute: () => void;
  showRiderLabels: boolean;
  onToggleRiderLabels: () => void;
  engineAudioEnabled: boolean;
  commentaryEnabled: boolean;
  engineVolume: number;
  voiceVolume: number;
  commentaryStatus: CommentaryStatus;
  onToggleEngineAudio: () => void;
  onToggleCommentary: () => void;
  onChangeEngineVolume: (v: number) => void;
  onChangeVoiceVolume: (v: number) => void;
  onTestCommentary: () => void;
  onStartReplay: (mode: 'instant' | 'last_overtake') => void;
  onStopReplay: () => void;
  onToggleReplayPause: () => void;
  onScrubReplay: (norm01: number) => void;
  onAssignRiderTeam: (slotIndex: number, liveryId: string) => void;
  preferredLiveryId: string;
  onChangePreferredLivery: (liveryId: string) => void;
  bikeInspection: BikeInspectionState;
  onToggleBikeInspection: () => void;
  onChangeInspectionLivery: (liveryId: string) => void;
  onChangeInspectionAngle: (angle: BikeInspectionAngle) => void;
  onToggleInspectionRider: () => void;
}

function formatSecOrDash(ms: number | null): string {
  if (ms === null) return '--.--';
  return (ms / 1000).toFixed(2);
}

export const StudioPanel: React.FC<StudioPanelProps> = ({
  tiktokStatus,
  hud,
  cameraMode,
  autoCam,
  overtakeAutoFocus,
  graphicsQuality,
  recentGifts,
  onConnectTikTok,
  onDisconnectTikTok,
  onSendTestGift,
  onSelectCircuit,
  onSelectCamera,
  onToggleAutoCam,
  onToggleOvertakeFocus,
  onSetGraphicsQuality,
  onStartRace,
  onResetRace,
  onSetPaceMode,
  onTriggerAttack,
  audioMuted,
  onToggleAudioMute,
  showRiderLabels,
  onToggleRiderLabels,
  engineAudioEnabled,
  commentaryEnabled,
  engineVolume,
  voiceVolume,
  commentaryStatus,
  onToggleEngineAudio,
  onToggleCommentary,
  onChangeEngineVolume,
  onChangeVoiceVolume,
  onTestCommentary,
  onStartReplay,
  onStopReplay,
  onToggleReplayPause,
  onScrubReplay,
  onAssignRiderTeam,
  preferredLiveryId,
  onChangePreferredLivery,
  bikeInspection,
  onToggleBikeInspection,
  onChangeInspectionLivery,
  onChangeInspectionAngle,
  onToggleInspectionRider,
}) => {
  const [usernameInput, setUsernameInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [testViewerName, setTestViewerName] = useState('budi_racer');
  const [busyConnect, setBusyConnect] = useState(false);
  const [inspectedSlot, setInspectedSlot] = useState<number>(0);

  useEffect(() => {
    if (hud.standings.length > 0 && !hud.standings.some((r) => r.slotIndex === inspectedSlot)) {
      setInspectedSlot(hud.standings[0].slotIndex);
    }
  }, [hud.standings, inspectedSlot]);

  const inspectedRider =
    hud.standings.find((r) => r.slotIndex === inspectedSlot) ?? hud.standings[0] ?? null;

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = usernameInput.replace(/^@/, '').trim();
    if (cleaned.length < 2 || /\s/.test(cleaned)) {
      setFormError('Masukkan username TikTok yang valid (minimal 2 karakter tanpa spasi).');
      return;
    }
    setFormError(null);
    setBusyConnect(true);
    try {
      await onConnectTikTok(cleaned);
    } finally {
      setBusyConnect(false);
    }
  };

  const isConnected = tiktokStatus.status === 'connected';
  const isConnecting = tiktokStatus.status === 'connecting' || busyConnect;

  const activeCircuit = CIRCUITS[hud.circuitId];
  const leader = hud.standings[0];
  const challenger = hud.standings[1];
  const selectedShowroomTeam =
    MOTOGP_TEAMS.find((t) => t.liveryId === bikeInspection.liveryId) ?? MOTOGP_TEAMS[0];
  const selectedShowroomSpec = MANUFACTURER_SPECS[selectedShowroomTeam.manufacturer];

  return (
    <aside
      className="w-full lg:w-full max-w-[430px] shrink-0 bg-[#111622] border border-white/10 rounded-xl flex flex-col max-h-[min(860px,calc(100dvh-24px))] overflow-hidden shadow-2xl"
      aria-label="Panel Kontrol TikTok Live Studio"
    >
      {/* Studio Panel Header */}
      <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display font-bold text-lg text-white leading-tight">
            Studio Control
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 truncate">
            {activeCircuit.flagEmoji} {activeCircuit.name} · Putaran {hud.currentLap}/{TOTAL_LAPS} · {hud.viewerCount}/{MAX_RIDERS}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleAudioMute}
          aria-label={audioMuted ? 'Aktifkan Semua Suara' : 'Bisukan Semua Suara'}
          title={audioMuted ? 'Suara Dibisukan (Klik untuk aktifkan)' : 'Suara Aktif (Klik untuk bisukan)'}
          className={`p-2 rounded-lg border transition-colors cursor-pointer shrink-0 ${
            audioMuted
              ? 'bg-rose-600/20 border-rose-400/60 text-rose-300'
              : 'bg-slate-800 border-white/15 text-emerald-300 hover:bg-slate-700'
          }`}
        >
          {audioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll p-5 space-y-5">
        {/* 1. REAL TIKTOK LIVE CONNECTION */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-display font-bold tracking-wider text-slate-200 uppercase">
              1. Koneksi Akun TikTok Live
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                isConnected
                  ? 'text-emerald-400'
                  : tiktokStatus.status === 'error'
                    ? 'text-rose-400'
                    : 'text-slate-400'
              }`}
            >
              {isConnected ? (
                <>
                  <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Live Terhubung</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isConnecting ? 'Menghubungkan...' : 'Belum Terhubung'}</span>
                </>
              )}
            </span>
          </div>

          <form onSubmit={handleConnectSubmit} className="space-y-2">
            <label htmlFor="tiktok-username-input" className="block text-xs text-slate-400">
              Username Akun TikTok yang sedang Live
            </label>
            <div className="flex gap-2">
              <input
                id="tiktok-username-input"
                type="text"
                value={usernameInput}
                onChange={(e) => {
                  setUsernameInput(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="@username_tiktok"
                className="flex-1 min-w-0 bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
              {isConnected ? (
                <button
                  type="button"
                  onClick={onDisconnectTikTok}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  Putuskan
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isConnecting}
                  className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  {isConnecting ? 'Proses...' : 'Hubungkan'}
                </button>
              )}
            </div>
            {formError && <p className="text-xs text-rose-400">{formError}</p>}
            {tiktokStatus.message && (
              <div className="flex items-center justify-between text-xs text-slate-300 bg-slate-900/80 border border-white/10 rounded-lg px-3 py-2">
                <span className="truncate">{tiktokStatus.message}</span>
                {isConnected && (
                  <span className="flex items-center gap-1 text-sky-300 font-mono-num shrink-0 ml-2">
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    {tiktokStatus.viewerCount}
                  </span>
                )}
              </div>
            )}
          </form>
        </section>

        <hr className="border-white/10" />

        {/* 2. CIRCUIT, RACE & CAMERA CONTROLS */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-display font-bold tracking-wider text-slate-200 uppercase">
              2. Sirkuit & Kamera Broadcast
            </h3>
            <div className="flex items-center gap-1.5">
              {hud.phase === 'waiting' ? (
                <button
                  type="button"
                  data-start="true"
                  onClick={onStartRace}
                  disabled={hud.viewerCount === 0}
                  title={
                    hud.viewerCount === 0
                      ? 'Minimal 1 penonton kirim gift untuk mulai'
                      : `Mulai balapan dengan ${hud.viewerCount} peserta`
                  }
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold ${
                    hud.viewerCount === 0
                      ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                      : 'bg-red-600 hover:bg-red-500 text-white cursor-pointer'
                  }`}
                >
                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                  Mulai ({hud.viewerCount}/{MAX_RIDERS})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onResetRace}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Reset Lap
                </button>
              )}
            </div>
          </div>

          {/* Circuit Switcher (8 Official MotoGP Circuits) */}
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(CIRCUITS) as CircuitDefinition['id'][]).map((cid) => {
              const c = CIRCUITS[cid];
              const active = hud.circuitId === cid;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => onSelectCircuit(cid)}
                  title={`${c.name} (${c.gpsCoordsLabel})`}
                  className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-600/20 border-sky-400 text-white'
                      : 'bg-slate-900/70 border-white/10 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-bold flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1 min-w-0">
                      <span>{c.flagEmoji}</span>
                      <span className="truncate">{c.countryLabel}</span>
                    </span>
                    {c.lightingMode === 'night' && (
                      <span className="text-[9px] font-mono-num text-amber-300 shrink-0">
                        MALAM
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">{c.name}</div>
                  <div className="text-[10px] font-mono-num text-slate-400 truncate mt-0.5">
                    {c.officialLengthKm.toFixed(2)}km · {c.turnsCount}T · {c.direction}
                  </div>
                  <div className="text-[9px] font-mono-num text-sky-400/90 truncate">
                    {c.gpsCoordsLabel}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Pre-race & Live P1 2026 Team / Bike Selector */}
          <label className="block bg-slate-900/75 border border-white/10 rounded-lg p-2.5 space-y-1">
            <span className="text-[10.5px] font-display font-bold text-slate-200 uppercase tracking-wider block">
              Tim / Motor Utama 2026 (Grid P1)
            </span>
            <select
              aria-label="Pilih Tim dan Motor Utama Grid P1 2026"
              value={preferredLiveryId}
              onChange={(e) => onChangePreferredLivery(e.target.value)}
              className="w-full bg-slate-950 border border-white/15 rounded px-2 py-1.5 text-[11px] text-white cursor-pointer"
            >
              {MOTOGP_TEAMS.map((t) => (
                <option key={t.liveryId} value={t.liveryId}>
                  #{t.bikeNumber} · {t.teamName} ({t.motorcycleModel})
                </option>
              ))}
            </select>
          </label>

          {/* Camera Mode 1..8 (Unified Object-Tracking Cameras) */}
          <div className="grid grid-cols-4 gap-1.5">
            {CAMERA_MODES.map((cam) => {
              const active = hud.activeCamera === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  title={cam.description}
                  onClick={() => onSelectCamera(cam.id)}
                  aria-pressed={active}
                  className={`px-1.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-white'
                      : 'bg-slate-900/70 border-white/10 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-1 text-[11px] font-display font-bold">
                    <Camera className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{cam.id}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">{cam.shortLabel}</div>
                </button>
              );
            })}
          </div>

          {/* Graphics Quality: HIGH / ULTRA */}
          <div className="grid grid-cols-2 gap-2">
            {(['high', 'ultra'] as GraphicsQuality[]).map((q) => {
              const active = graphicsQuality === q;
              return (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSetGraphicsQuality(q)}
                  className={`flex items-center justify-between px-3 py-1.5 rounded-lg border text-xs font-display font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-600/25 border-sky-400 text-sky-200'
                      : 'bg-slate-900/70 border-white/10 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  <span>GRAFIS {q.toUpperCase()}</span>
                  <span className="text-[10px] font-normal">
                    {q === 'ultra' ? 'HDR + SMAA' : 'PBR Fast'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Auto Cam, Overtake Focus & Track Rider Labels */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={onToggleAutoCam}
              aria-pressed={autoCam}
              className={`flex items-center justify-between px-2 py-2 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                autoCam
                  ? 'bg-emerald-600/20 border-emerald-400 text-emerald-300'
                  : 'bg-slate-900/70 border-white/10 text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1 truncate">
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="truncate">Auto Cam</span>
              </span>
              <span className="shrink-0 ml-1">{autoCam ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleOvertakeFocus}
              aria-pressed={overtakeAutoFocus}
              className={`flex items-center justify-between px-2 py-2 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                overtakeAutoFocus
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-slate-900/70 border-white/10 text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1 truncate">
                <Zap className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="truncate">Overtake</span>
              </span>
              <span className="shrink-0 ml-1">{overtakeAutoFocus ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleRiderLabels}
              aria-pressed={showRiderLabels}
              className={`flex items-center justify-between px-2 py-2 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                showRiderLabels
                  ? 'bg-sky-600/20 border-sky-400 text-sky-300'
                  : 'bg-slate-900/70 border-white/10 text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1 truncate">
                <Tag className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="truncate">Label</span>
              </span>
              <span className="shrink-0 ml-1">{showRiderLabels ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          {/* Replay Broadcast Controls */}
          <div className="bg-slate-900/75 border border-white/10 rounded-lg p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-display font-bold text-slate-200 flex items-center gap-1.5">
                <Rewind className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
                <span>Replay Broadcast</span>
              </span>
              {hud.replay.active ? (
                <button
                  type="button"
                  onClick={onStopReplay}
                  className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-[10px] font-display font-bold text-white cursor-pointer"
                >
                  Kembali Live
                </button>
              ) : (
                <span className="text-[10px] font-mono-num text-slate-400">
                  {hud.replay.available ? 'Buffer Siap' : 'Menunggu Balapan'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!hud.replay.available}
                onClick={() => onStartReplay('instant')}
                className={`py-1.5 px-2 rounded text-[10.5px] font-display font-bold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  hud.replay.active && hud.replay.mode === 'instant'
                    ? 'bg-red-600/25 border-red-400 text-white'
                    : 'bg-slate-800 border-white/10 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Replay 10s
              </button>
              <button
                type="button"
                disabled={!hud.replay.available || !hud.replay.hasOvertake}
                onClick={() => onStartReplay('last_overtake')}
                className={`py-1.5 px-2 rounded text-[10.5px] font-display font-bold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  hud.replay.active && hud.replay.mode === 'last_overtake'
                    ? 'bg-red-600/25 border-red-400 text-white'
                    : 'bg-slate-800 border-white/10 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Replay Overtake
              </button>
            </div>

            {hud.replay.active && (
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={onToggleReplayPause}
                  aria-label={hud.replay.paused ? 'Lanjutkan Replay' : 'Jeda Replay'}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-white/10 text-white cursor-pointer shrink-0"
                >
                  {hud.replay.paused ? (
                    <Play className="w-3 h-3 fill-current" />
                  ) : (
                    <Pause className="w-3 h-3" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(hud.replay.progress * 100)}
                  onChange={(e) => onScrubReplay(Number(e.target.value) / 100)}
                  aria-label="Scrubber Timeline Replay"
                  className="flex-1 accent-red-500 cursor-pointer"
                />
                <span className="text-[10px] font-mono-num text-slate-300 shrink-0 w-9 text-right">
                  {hud.replay.frameSec.toFixed(1)}s
                </span>
              </div>
            )}
          </div>

          {/* P1 & P2 Tactical Pace / Attack Controls */}
          {(leader || challenger) && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              {[
                { rider: leader, label: 'P1 PEMIMPIN' },
                { rider: challenger, label: 'P2 RIVAL' },
              ].map(({ rider, label }, idx) => (
                <div
                  key={idx}
                  className="bg-slate-900/80 border border-white/10 rounded-lg p-2 space-y-1.5 min-w-0"
                >
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-display font-bold text-white truncate">
                      {rider ? `P${rider.rank} ${rider.displayName}` : label}
                    </span>
                    <span className="font-mono-num text-emerald-400 font-bold shrink-0">
                      {rider ? `${rider.speedKmh} km/h` : '--'}
                    </span>
                  </div>
                  {rider ? (
                    <>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono-num">
                        <span className="truncate">#{rider.bikeNumber} · {rider.tyreCompound}</span>
                        <span>Ban {rider.tireHealth}%</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={() => onTriggerAttack(rider.slotIndex)}
                          disabled={hud.phase !== 'racing'}
                          className="py-1 rounded bg-red-600 hover:bg-red-500 disabled:opacity-45 text-[9.5px] font-display font-bold text-white cursor-pointer"
                        >
                          SERANG
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSetPaceMode(rider.slotIndex, rider.paceMode === 'push' ? 'normal' : 'push')
                          }
                          className={`py-1 rounded text-[9.5px] font-display font-bold cursor-pointer ${
                            rider.paceMode === 'push'
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          PUSH
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSetPaceMode(rider.slotIndex, rider.paceMode === 'eco' ? 'normal' : 'eco')
                          }
                          className={`py-1 rounded text-[9.5px] font-display font-bold cursor-pointer ${
                            rider.paceMode === 'eco'
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          ECO
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="text-[10px] text-slate-500">Menunggu peserta...</div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* 2026 3D Motorcycle Asset & Livery Showroom Inspector (Always Accessible) */}
          <div className="bg-slate-900/85 border border-sky-500/30 rounded-lg p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10.5px] font-display font-bold text-white uppercase tracking-wider block">
                  Showroom 3D Motor 2026
                </span>
                <span className="text-[10px] text-slate-400 block truncate">
                  {selectedShowroomTeam.teamName} · {selectedShowroomSpec.modelName}
                </span>
              </div>
              <button
                type="button"
                onClick={onToggleBikeInspection}
                aria-pressed={bikeInspection.active}
                className={`px-2.5 py-1.5 rounded text-[11px] font-display font-bold transition-colors cursor-pointer shrink-0 ${
                  bikeInspection.active
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-sky-600 text-white hover:bg-sky-500'
                }`}
              >
                {bikeInspection.active ? 'Tutup Showroom' : 'Inspeksi 3D Motor'}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                aria-label="Pilih Motor MotoGP 2026 di Showroom"
                value={bikeInspection.liveryId}
                onChange={(e) => onChangeInspectionLivery(e.target.value)}
                className="flex-1 min-w-0 bg-slate-950 border border-white/15 rounded px-2 py-1.5 text-[11px] text-white cursor-pointer"
              >
                {MOTOGP_TEAMS.map((t) => (
                  <option key={t.liveryId} value={t.liveryId}>
                    #{t.bikeNumber} · {t.officialRiderName} ({t.teamName} · {t.motorcycleModel})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onToggleInspectionRider}
                aria-pressed={bikeInspection.showRider}
                title="Tampilkan atau sembunyikan pembalap saat inspeksi motor"
                className={`px-2 py-1.5 rounded border text-[10.5px] font-display font-bold shrink-0 cursor-pointer transition-colors ${
                  bikeInspection.showRider
                    ? 'bg-emerald-600/25 border-emerald-400 text-emerald-300'
                    : 'bg-slate-950 border-white/15 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Pembalap {bikeInspection.showRider ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: 'three_quarter', label: '3/4' },
                  { id: 'front', label: 'Depan' },
                  { id: 'rear', label: 'Belakang' },
                  { id: 'left', label: 'Kiri' },
                  { id: 'right', label: 'Kanan' },
                  { id: 'top', label: 'Atas' },
                  { id: 'cockpit', label: 'Kokpit' },
                  { id: 'drivetrain', label: 'Rantai' },
                ] as const
              ).map((ang) => {
                const activeAngle = bikeInspection.active && bikeInspection.angle === ang.id;
                return (
                  <button
                    key={ang.id}
                    type="button"
                    onClick={() => onChangeInspectionAngle(ang.id)}
                    className={`py-1 px-1.5 rounded border text-[10px] font-display font-bold transition-colors cursor-pointer ${
                      activeAngle
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-slate-950/80 border-white/10 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {ang.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Official 2026 MotoGP Rider Telemetry Inspector & Team/Livery Swapper */}
          {inspectedRider && (
            <div className="bg-slate-900/80 border border-white/10 rounded-lg p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-display font-bold text-slate-200 uppercase tracking-wider">
                  Inspektor Motor &amp; Tim 2026
                </span>
                <select
                  aria-label="Pilih Pembalap untuk Inspeksi"
                  value={inspectedRider.slotIndex}
                  onChange={(e) => setInspectedSlot(Number(e.target.value))}
                  className="bg-slate-950 border border-white/15 rounded px-2 py-1 text-[11px] text-white max-w-[170px] cursor-pointer"
                >
                  {hud.standings.map((r) => (
                    <option key={r.slotIndex} value={r.slotIndex}>
                      P{r.rank} · {r.displayName} (#{r.bikeNumber})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-amber-300 truncate">
                  {inspectedRider.motorcycleModel}
                </span>
                <span className="text-[10px] font-mono-num text-slate-400 shrink-0">
                  {inspectedRider.manufacturer}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] font-mono-num text-slate-300">
                <div>Ban: {inspectedRider.tireHealth}% ({inspectedRider.tireTempC}°C)</div>
                <div>Grip: {inspectedRider.tireGripPct}%</div>
                <div>Fork Depan: {inspectedRider.frontForkTravelMm} mm</div>
                <div>Shock Blkg: {inspectedRider.rearShockTravelMm} mm</div>
              </div>

              <div className="flex items-center justify-between text-[10px] font-mono-num bg-slate-950/80 border border-white/5 rounded px-2 py-1 text-slate-300">
                <span className={inspectedRider.currentSector === 1 ? 'text-sky-400 font-bold' : ''}>
                  S1 {formatSecOrDash(inspectedRider.lastSectorTimesMs[0])}
                </span>
                <span className={inspectedRider.currentSector === 2 ? 'text-amber-300 font-bold' : ''}>
                  S2 {formatSecOrDash(inspectedRider.lastSectorTimesMs[1])}
                </span>
                <span className={inspectedRider.currentSector === 3 ? 'text-red-400 font-bold' : ''}>
                  S3 {formatSecOrDash(inspectedRider.lastSectorTimesMs[2])}
                </span>
                <span className="text-emerald-400 font-bold">
                  Lap {inspectedRider.lastLapSec !== null ? `${inspectedRider.lastLapSec.toFixed(2)}s` : '--.--'}
                </span>
              </div>

              <label className="block space-y-1">
                <span className="text-[10px] text-slate-400 block">
                  Ganti Motor, Livery &amp; Wearpack Resmi 2026:
                </span>
                <select
                  aria-label="Pilih Tim dan Livery Resmi MotoGP 2026"
                  value={inspectedRider.teamLiveryId}
                  onChange={(e) => onAssignRiderTeam(inspectedRider.slotIndex, e.target.value)}
                  className="w-full bg-slate-950 border border-white/15 rounded px-2 py-1.5 text-[11px] text-white cursor-pointer"
                >
                  {MOTOGP_TEAMS.map((t) => (
                    <option key={t.liveryId} value={t.liveryId}>
                      #{t.bikeNumber} · {t.teamName} ({t.motorcycleModel})
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </section>

        <hr className="border-white/10" />

        {/* 2b. ENGINE AUDIO & MOTOGP COMMENTATOR */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-display font-bold tracking-wider text-slate-200 uppercase">
              Suara Motor &amp; Komentator MotoGP
            </h3>
            <span className="text-[10px] font-mono-num text-sky-300">
              {commentaryStatus.geminiAvailable ? 'Gemini HD Voice' : 'Live Voice'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleEngineAudio}
              aria-pressed={engineAudioEnabled}
              className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                engineAudioEnabled
                  ? 'bg-emerald-600/20 border-emerald-400 text-emerald-300'
                  : 'bg-slate-900/70 border-white/10 text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                Suara Motor
              </span>
              <span>{engineAudioEnabled ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleCommentary}
              aria-pressed={commentaryEnabled}
              className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                commentaryEnabled
                  ? 'bg-sky-600/20 border-sky-400 text-sky-300'
                  : 'bg-slate-900/70 border-white/10 text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                Komentator
              </span>
              <span>{commentaryEnabled ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[11px] text-slate-300">
            <label className="space-y-1 block">
              <div className="flex justify-between">
                <span>Volume Motor</span>
                <span className="font-mono-num text-slate-400">{Math.round(engineVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(engineVolume * 100)}
                onChange={(e) => onChangeEngineVolume(Number(e.target.value) / 100)}
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </label>

            <label className="space-y-1 block">
              <div className="flex justify-between">
                <span>Volume Komentator</span>
                <span className="font-mono-num text-slate-400">{Math.round(voiceVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(voiceVolume * 100)}
                onChange={(e) => onChangeVoiceVolume(Number(e.target.value) / 100)}
                className="w-full accent-sky-400 cursor-pointer"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTestCommentary}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white transition-colors cursor-pointer shrink-0"
            >
              Tes Suara Komentator
            </button>
            <span className="text-[11px] text-slate-400 truncate flex-1">
              {commentaryStatus.isSpeaking
                ? commentaryStatus.lastLine
                : commentaryStatus.lastLine || 'Siap memandu jalannya balapan MotoGP.'}
            </span>
          </div>
          {commentaryStatus.errorNote && (
            <p className="text-[10px] text-amber-400/90 truncate">{commentaryStatus.errorNote}</p>
          )}
        </section>

        <hr className="border-white/10" />

        {/* 3. TEST GIFT PANEL (Via Real WebSocket Server) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-display font-bold tracking-wider text-slate-200 uppercase">
              3. Tes Kirim Gift (Power Boost)
            </h3>
            <span className="text-[11px] font-mono-num text-amber-300">
              Peserta: {hud.viewerCount}/{MAX_RIDERS}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="test-viewer-name" className="text-xs text-slate-400 shrink-0">
              Nama Penonton:
            </label>
            <input
              id="test-viewer-name"
              type="text"
              value={testViewerName}
              onChange={(e) => setTestViewerName(e.target.value)}
              placeholder="nama_penonton"
              className="flex-1 min-w-0 bg-slate-900 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {TIKTOK_GIFT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSendTestGift(testViewerName || 'penonton_vip', preset)}
                className="flex flex-col items-center justify-center p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 transition-colors cursor-pointer"
                title={`Kirim ${preset.name} (+${preset.powerPoints} Power)`}
              >
                <span className="text-lg leading-none" aria-hidden="true">
                  {preset.emoji}
                </span>
                <span className="text-[11px] font-semibold text-white mt-1 truncate max-w-full">
                  {preset.name}
                </span>
                <span className="text-[10px] font-mono-num text-emerald-400">
                  +{preset.powerPoints}p
                </span>
              </button>
            ))}
          </div>
        </section>

        <hr className="border-white/10" />

        {/* 4. LIVE GIFT LOG */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-display font-bold tracking-wider text-slate-200 uppercase flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              <span>Aktivitas Gift Masuk</span>
            </h3>
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <Flag className="w-3 h-3" aria-hidden="true" />
              Balapan #{hud.raceNumber}
            </span>
          </div>

          {recentGifts.length === 0 ? (
            <div className="text-xs text-slate-500 bg-slate-900/50 border border-white/5 rounded-lg px-3 py-3 text-center">
              Belum ada gift masuk di balapan ini. Hubungkan Live TikTok atau tekan tombol Tes Gift di atas.
            </div>
          ) : (
            <div className="space-y-1.5">
              {recentGifts.slice(0, 6).map((g) => (
                <div
                  key={g.eventId}
                  className="flex items-center justify-between bg-slate-900/80 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span aria-hidden="true">{g.giftEmoji}</span>
                    <span className="font-semibold text-white truncate">@{g.username}</span>
                    <span className="text-slate-400 truncate">{g.giftName}</span>
                  </div>
                  <span className="font-mono-num font-bold text-emerald-400 shrink-0 ml-2">
                    +{g.powerPoints}p
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
};
