import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyGiftToRace,
  assignRiderTeam,
  createRaceEngine,
  MOTOGP_TEAMS,
  PaceMode,
  parseLaunchParams,
  pickRandomCircuitId,
  RaceEngineState,
  REPLAY_CAPTURE_INTERVAL_SEC,
  resetRace,
  seedAutostartGrid,
  setPreferredLivery,
  setReplayScrub,
  setRiderPaceMode,
  startRace,
  startReplay,
  stopReplay,
  switchCircuit,
  toggleReplayPause,
  triggerRiderAttack,
} from './game/raceEngine';
import { CIRCUITS, CircuitDefinition } from './game/circuits';
import { GiftPreset, IncomingGiftEvent } from './game/gifts';
import {
  BikeInspectionAngle,
  BikeInspectionState,
  CameraMode,
  GraphicsQuality,
  HudSnapshot,
  MotoGPScene3D,
} from './components/MotoGPScene3D';
import { BroadcastHUD } from './components/BroadcastHUD';
import { StudioPanel, TikTokConnectionStatus } from './components/StudioPanel';
import { MotoGPAudioEngine } from './audio/raceAudio';
import { CommentaryStatus, MotoGPCommentaryController } from './audio/commentaryEngine';

function buildInitialHud(engine: RaceEngineState): HudSnapshot {
  const leader = engine.standings[0];
  const maxReplayIdx = Math.max(0, engine.replay.frames.length - 1);
  const replayProgress =
    maxReplayIdx > 0 ? Math.max(0, Math.min(1, engine.replay.playheadFloat / maxReplayIdx)) : 0;
  const replayFrameIdx = Math.max(
    0,
    Math.min(maxReplayIdx, Math.round(engine.replay.playheadFloat))
  );
  const replayFrameSec =
    engine.replay.frames[replayFrameIdx]?.elapsedSec ??
    engine.replay.playheadFloat * REPLAY_CAPTURE_INTERVAL_SEC;

  return {
    phase: engine.phase,
    raceNumber: engine.raceNumber,
    circuitId: engine.circuitId,
    countdownSec: engine.countdownRemainingSec,
    finishHoldSec: engine.finishHoldRemainingSec,
    elapsedSec: engine.elapsedSec,
    currentLap: leader ? leader.currentLap : 1,
    viewerCount: engine.viewerCount,
    activeCamera: 1,
    autoCamActive: true,
    overtakeAlert: engine.activeOvertake,
    giftOverlay: engine.lastGiftOverlay,
    winnerSnapshot: engine.winnerSnapshot,
    replay: {
      active: engine.replay.active,
      mode: engine.replay.mode,
      progress: replayProgress,
      paused: engine.replay.paused,
      frameSec: replayFrameSec,
      available: engine.replay.frames.length >= 2,
      hasOvertake: engine.replay.lastOvertakeFrameIndex !== null,
    },
    standings: engine.standings.map((r) => ({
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
  };
}

export default function App() {
  const launchRef = useRef(
    parseLaunchParams(typeof window !== 'undefined' ? window.location.search : '')
  );
  const engineRef = useRef<RaceEngineState | null>(null);
  if (!engineRef.current) {
    const engine = createRaceEngine(launchRef.current.circuitId ?? pickRandomCircuitId());
    if (launchRef.current.liveryId) {
      setPreferredLivery(engine, launchRef.current.liveryId);
    }
    if (launchRef.current.autostart) {
      seedAutostartGrid(engine, 8);
    }
    engineRef.current = engine;
  }

  const [hud, setHud] = useState<HudSnapshot>(() => buildInitialHud(engineRef.current!));
  const [cameraMode, setCameraMode] = useState<CameraMode>(launchRef.current.cameraMode ?? 1);
  const [autoCam, setAutoCam] = useState<boolean>(!launchRef.current.cameraMode);
  const [overtakeAutoFocus, setOvertakeAutoFocus] = useState<boolean>(true);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>('ultra');
  const [focusedSlot, setFocusedSlot] = useState<number | null>(null);
  const [showRiderLabels, setShowRiderLabels] = useState<boolean>(true);
  const [paused, setPaused] = useState<boolean>(false);
  const [preferredLiveryId, setPreferredLiveryId] = useState<string>(
    () =>
      launchRef.current.liveryId ??
      MOTOGP_TEAMS[engineRef.current!.liveryOrder[0] ?? 0]?.liveryId ??
      'ducati-lenovo-63'
  );
  const [bikeInspection, setBikeInspection] = useState<BikeInspectionState>(() => ({
    active: false,
    liveryId: launchRef.current.liveryId ?? 'ducati-lenovo-63',
    angle: 'three_quarter',
    showRider: false,
  }));
  const [recentGifts, setRecentGifts] = useState<IncomingGiftEvent[]>([]);
  const [tiktokStatus, setTiktokStatus] = useState<TikTokConnectionStatus>({
    status: 'disconnected',
    username: '',
    viewerCount: 0,
  });

  const [audioEngine, setAudioEngine] = useState<MotoGPAudioEngine | null>(null);
  const audioEngineRef = useRef<MotoGPAudioEngine | null>(null);
  const commentaryRef = useRef<MotoGPCommentaryController | null>(null);
  const [audioMuted, setAudioMuted] = useState<boolean>(false);
  const [engineAudioEnabled, setEngineAudioEnabled] = useState<boolean>(true);
  const [commentaryEnabled, setCommentaryEnabled] = useState<boolean>(true);
  const [engineVolume, setEngineVolume] = useState<number>(0.65);
  const [voiceVolume, setVoiceVolume] = useState<number>(0.95);
  const [commentaryStatus, setCommentaryStatus] = useState<CommentaryStatus>({
    provider: 'browser-speech',
    geminiAvailable: false,
    isSpeaking: false,
    lastLine: '',
  });

  // Initialize Web Audio MotoGP engine & AI/Speech commentator controller
  useEffect(() => {
    const audio = new MotoGPAudioEngine();
    audioEngineRef.current = audio;
    setAudioEngine(audio);

    const ctrl = new MotoGPCommentaryController(audio, (st) => setCommentaryStatus(st));
    commentaryRef.current = ctrl;
    void ctrl.probeServerCapability();

    const unlockAudio = () => {
      audio.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      ctrl.dispose();
      audio.dispose();
      audioEngineRef.current = null;
      commentaryRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioEngineRef.current?.setMasterMuted(audioMuted);
    commentaryRef.current?.setMuted(audioMuted);
  }, [audioMuted, audioEngine]);

  useEffect(() => {
    audioEngineRef.current?.setEngineEnabled(engineAudioEnabled);
  }, [engineAudioEnabled, audioEngine]);

  useEffect(() => {
    audioEngineRef.current?.setEngineVolume(engineVolume);
  }, [engineVolume, audioEngine]);

  useEffect(() => {
    audioEngineRef.current?.setVoiceVolume(voiceVolume);
    commentaryRef.current?.setVoiceVolume(voiceVolume);
  }, [voiceVolume, audioEngine]);

  useEffect(() => {
    commentaryRef.current?.setEnabled(commentaryEnabled);
  }, [commentaryEnabled, audioEngine]);

  useEffect(() => {
    commentaryRef.current?.handleHudSnapshot(hud);
  }, [hud]);

  // Sync document.body.dataset.state for testability & game state machine
  useEffect(() => {
    if (paused) {
      document.body.dataset.state = 'paused';
    } else if (hud.phase === 'waiting') {
      document.body.dataset.state = 'title';
    } else if (hud.phase === 'finished') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [hud.phase, paused]);

  // WebSocket listener for real-time TikTok Live gifts & status
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let closed = false;

    const connectWS = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);

      ws.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(msg.data);
          if (parsed.type === 'tiktok:status') {
            setTiktokStatus(parsed.payload as TikTokConnectionStatus);
          } else if (parsed.type === 'tiktok:gift') {
            const gift = parsed.payload as IncomingGiftEvent;
            if (engineRef.current) {
              // Gift places viewer onto starting grid & auto-starts automatically when 22/22 full
              applyGiftToRace(engineRef.current, gift);
              setHud(buildInitialHud(engineRef.current));
            }
            setRecentGifts((prev) => [gift, ...prev].slice(0, 20));
          }
        } catch {
          // ignore malformed WS frames
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connectWS, 2000);
        }
      };
    };

    connectWS();

    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  const handleStartRace = useCallback(() => {
    if (!engineRef.current) return;
    audioEngineRef.current?.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setPaused(false);
    setFocusedSlot(null);
    setBikeInspection((prev) => (prev.active ? { ...prev, active: false } : prev));
    startRace(engineRef.current);
    setHud(buildInitialHud(engineRef.current));
  }, []);

  const handleResetRace = useCallback(() => {
    if (!engineRef.current) return;
    audioEngineRef.current?.unlock();
    setPaused(false);
    setFocusedSlot(null);
    commentaryRef.current?.stopSpeaking();
    commentaryRef.current?.resetRaceState();
    resetRace(engineRef.current, true);
    setRecentGifts([]);
    setHud(buildInitialHud(engineRef.current));
  }, []);

  const handleSelectCircuit = useCallback((circuitId: CircuitDefinition['id']) => {
    if (!engineRef.current) return;
    audioEngineRef.current?.unlock();
    setFocusedSlot(null);
    setBikeInspection((prev) => (prev.active ? { ...prev, active: false } : prev));
    commentaryRef.current?.stopSpeaking();
    commentaryRef.current?.resetRaceState();
    switchCircuit(engineRef.current, circuitId);
    setRecentGifts([]);
    setHud(buildInitialHud(engineRef.current));
  }, []);

  const handleSelectCamera = useCallback((cam: CameraMode) => {
    if (document.activeElement instanceof HTMLButtonElement) {
      document.activeElement.blur();
    }
    setAutoCam(false);
    setCameraMode(cam);
  }, []);

  const handleToggleAutoCam = useCallback(() => {
    setAutoCam((prev) => !prev);
  }, []);

  const handleSetPaceMode = useCallback((slotIndex: number, mode: PaceMode) => {
    if (!engineRef.current) return;
    setRiderPaceMode(engineRef.current, slotIndex, mode);
    setHud(buildInitialHud(engineRef.current));
  }, []);

  const handleTriggerAttack = useCallback((slotIndex: number) => {
    if (!engineRef.current) return;
    triggerRiderAttack(engineRef.current, slotIndex);
    setHud(buildInitialHud(engineRef.current));
  }, []);

  const handleAssignRiderTeam = useCallback((slotIndex: number, liveryId: string) => {
    if (!engineRef.current) return;
    if (assignRiderTeam(engineRef.current, slotIndex, liveryId)) {
      if (slotIndex === 0) {
        setPreferredLivery(engineRef.current, liveryId);
        setPreferredLiveryId(liveryId);
      }
      setHud(buildInitialHud(engineRef.current));
    }
  }, []);

  const handleChangePreferredLivery = useCallback((liveryId: string) => {
    setPreferredLiveryId(liveryId);
    setBikeInspection((prev) => (prev.active ? prev : { ...prev, liveryId }));
    if (engineRef.current) {
      setPreferredLivery(engineRef.current, liveryId);
      setHud(buildInitialHud(engineRef.current));
    }
  }, []);

  const handleToggleBikeInspection = useCallback(() => {
    setBikeInspection((prev) => ({ ...prev, active: !prev.active }));
  }, []);

  const handleChangeInspectionLivery = useCallback((liveryId: string) => {
    setBikeInspection((prev) => ({ ...prev, active: true, liveryId }));
  }, []);

  const handleChangeInspectionAngle = useCallback((angle: BikeInspectionAngle) => {
    setBikeInspection((prev) => ({ ...prev, active: true, angle }));
  }, []);

  const handleToggleInspectionRider = useCallback(() => {
    setBikeInspection((prev) => ({ ...prev, showRider: !prev.showRider }));
  }, []);

  const handleStartReplay = useCallback((mode: 'instant' | 'last_overtake') => {
    if (!engineRef.current) return;
    if (startReplay(engineRef.current, mode)) {
      setPaused(false);
      setHud(buildInitialHud(engineRef.current));
    }
  }, []);

  const handleStopReplay = useCallback(() => {
    if (!engineRef.current) return;
    stopReplay(engineRef.current);
    setHud(buildInitialHud(engineRef.current));
  }, []);

  const handleToggleReplayPause = useCallback(() => {
    if (!engineRef.current) return;
    toggleReplayPause(engineRef.current);
    setHud(buildInitialHud(engineRef.current));
  }, []);

  const handleScrubReplay = useCallback((norm01: number) => {
    if (!engineRef.current) return;
    setReplayScrub(engineRef.current, norm01);
    setHud(buildInitialHud(engineRef.current));
  }, []);

  const handleConnectTikTok = useCallback(async (username: string) => {
    const res = await fetch('/api/tiktok/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
    });
    const data = await res.json();
    if (data?.status) {
      setTiktokStatus(data.status);
    }
  }, []);

  const handleDisconnectTikTok = useCallback(async () => {
    const res = await fetch('/api/tiktok/disconnect', { method: 'POST' });
    const data = await res.json();
    if (data?.status) {
      setTiktokStatus(data.status);
    }
  }, []);

  const handleSendTestGift = useCallback(async (username: string, preset: GiftPreset) => {
    audioEngineRef.current?.unlock();
    if (document.activeElement instanceof HTMLButtonElement) {
      document.activeElement.blur();
    }
    await fetch('/api/tiktok/test-gift', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username,
        giftName: preset.name,
        coins: preset.coins,
        repeatCount: 1,
      }),
    });
  }, []);

  const handleToggleAudioMute = useCallback(() => {
    audioEngineRef.current?.unlock();
    setAudioMuted((prev) => !prev);
  }, []);

  const handleToggleEngineAudio = useCallback(() => {
    audioEngineRef.current?.unlock();
    setEngineAudioEnabled((prev) => !prev);
  }, []);

  const handleToggleCommentary = useCallback(() => {
    audioEngineRef.current?.unlock();
    setCommentaryEnabled((prev) => !prev);
  }, []);

  const handleTestCommentary = useCallback(() => {
    audioEngineRef.current?.unlock();
    if (audioMuted) setAudioMuted(false);
    if (!commentaryEnabled) setCommentaryEnabled(true);
    const circuitId = engineRef.current?.circuitId ?? 'mugello';
    void commentaryRef.current?.triggerTestCall(CIRCUITS[circuitId].name);
  }, [audioMuted, commentaryEnabled]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (
        engineRef.current?.phase === 'waiting' &&
        engineRef.current.riders.length > 0 &&
        (e.key === 'Enter' || e.key === ' ')
      ) {
        e.preventDefault();
        handleStartRace();
        return;
      }

      if (e.key === '1') handleSelectCamera(1);
      else if (e.key === '2') handleSelectCamera(2);
      else if (e.key === '3') handleSelectCamera(3);
      else if (e.key === '4') handleSelectCamera(4);
      else if (e.key === '5') handleSelectCamera(5);
      else if (e.key === '6') handleSelectCamera(6);
      else if (e.key === '7') handleSelectCamera(7);
      else if (e.key === '8') handleSelectCamera(8);
      else if (e.key === 'a' || e.key === 'A') setAutoCam((p) => !p);
      else if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && engineRef.current?.phase !== 'waiting') {
        setPaused((p) => !p);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectCamera, handleStartRace]);

  return (
    <main className="min-h-dvh w-full bg-[#070a0f] flex items-center justify-center p-2 lg:p-3 overflow-x-hidden">
      <div className="w-full max-w-[1520px] flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(340px,1fr)] items-center justify-items-center gap-4 lg:gap-5">
        {/* Left spacer to keep the 9:16 broadcast stage centered on screen */}
        <div className="hidden lg:block" aria-hidden="true" />

        {/* CENTERED 9:16 VERTICAL BROADCAST STAGE */}
        <div
          className="relative bg-black overflow-hidden shadow-2xl border border-white/10 w-full max-w-[490px] h-[min(860px,calc(100dvh-24px))] lg:w-auto lg:max-w-none aspect-[9/16] rounded-xl"
          data-testid="broadcast-stage"
        >
          <MotoGPScene3D
            engineRef={engineRef as React.MutableRefObject<RaceEngineState>}
            cameraMode={cameraMode}
            autoCam={autoCam}
            overtakeAutoFocus={overtakeAutoFocus}
            graphicsQuality={graphicsQuality}
            focusedSlot={focusedSlot}
            onEffectiveCameraChange={(eff) => setCameraMode(eff)}
            onHudTick={setHud}
            paused={paused}
            audioEngine={audioEngine}
            showRiderLabels={showRiderLabels}
            bikeInspection={bikeInspection}
          />

          {bikeInspection.active ? (
            (() => {
              const team =
                MOTOGP_TEAMS.find((t) => t.liveryId === bikeInspection.liveryId) ??
                MOTOGP_TEAMS[0];
              return (
                <div
                  className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 select-none"
                  data-testid="showroom-overlay"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="bg-[#090d16]/90 border border-white/15 rounded-lg px-3 py-2 shadow-lg max-w-[72%]">
                      <div className="flex items-center gap-2">
                        <span
                          className="px-1.5 py-0.5 rounded font-display font-bold text-xs text-white"
                          style={{ backgroundColor: team.primaryHex }}
                        >
                          #{team.bikeNumber}
                        </span>
                        <span className="font-display font-bold text-xs text-white truncate">
                          {team.officialRiderName}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-amber-300 mt-0.5 truncate">
                        {team.teamName} · {team.motorcycleModel}
                      </div>
                      <div className="text-[10px] text-slate-300 truncate">
                        {team.manufacturer} · Musim Resmi {team.seasonId}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleToggleBikeInspection}
                      className="pointer-events-auto px-2.5 py-1.5 rounded-lg bg-[#090d16]/90 hover:bg-slate-800 border border-white/20 text-[11px] font-display font-bold text-white shadow cursor-pointer"
                    >
                      Kembali ke Sirkuit
                    </button>
                  </div>

                  <div className="self-center bg-[#090d16]/85 border border-white/15 rounded-md px-2.5 py-1 text-[10px] text-slate-200">
                    Seret untuk putar 3D · Gulir untuk zoom
                  </div>
                </div>
              );
            })()
          ) : (
            <BroadcastHUD
              hud={hud}
              focusedSlot={focusedSlot}
              onFocusRider={setFocusedSlot}
            />
          )}

          {/* PAUSE MODAL */}
          {paused && (
            <div className="absolute inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
              <div className="w-full max-w-xs bg-[#111622] border border-white/15 rounded-xl p-5 text-center shadow-2xl">
                <h2 className="font-display font-bold text-xl text-white">Balapan Dijeda</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Putaran {hud.currentLap}/4 · {hud.viewerCount}/22 Peserta Gift
                </p>
                <div className="mt-4 space-y-2">
                  <button
                    type="button"
                    onClick={() => setPaused(false)}
                    className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-display font-bold text-sm cursor-pointer"
                  >
                    Lanjutkan Balapan
                  </button>
                  <button
                    type="button"
                    onClick={handleResetRace}
                    className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-display font-bold text-sm cursor-pointer"
                  >
                    Ulang dari Lap 1
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* PERSISTENT RIGHT-SIDE STUDIO CONTROL PANEL */}
        <div className="w-full max-w-[490px] lg:w-full lg:max-w-[430px] lg:justify-self-start">
          <StudioPanel
            tiktokStatus={tiktokStatus}
            hud={hud}
            cameraMode={cameraMode}
            autoCam={autoCam}
            overtakeAutoFocus={overtakeAutoFocus}
            graphicsQuality={graphicsQuality}
            recentGifts={recentGifts}
            onConnectTikTok={handleConnectTikTok}
            onDisconnectTikTok={handleDisconnectTikTok}
            onSendTestGift={handleSendTestGift}
            onSelectCircuit={handleSelectCircuit}
            onSelectCamera={handleSelectCamera}
            onToggleAutoCam={handleToggleAutoCam}
            onToggleOvertakeFocus={() => setOvertakeAutoFocus((p) => !p)}
            onSetGraphicsQuality={setGraphicsQuality}
            onStartRace={handleStartRace}
            onResetRace={handleResetRace}
            onSetPaceMode={handleSetPaceMode}
            onTriggerAttack={handleTriggerAttack}
            audioMuted={audioMuted}
            onToggleAudioMute={handleToggleAudioMute}
            showRiderLabels={showRiderLabels}
            onToggleRiderLabels={() => setShowRiderLabels((p) => !p)}
            engineAudioEnabled={engineAudioEnabled}
            commentaryEnabled={commentaryEnabled}
            engineVolume={engineVolume}
            voiceVolume={voiceVolume}
            commentaryStatus={commentaryStatus}
            onToggleEngineAudio={handleToggleEngineAudio}
            onToggleCommentary={handleToggleCommentary}
            onChangeEngineVolume={setEngineVolume}
            onChangeVoiceVolume={setVoiceVolume}
            onTestCommentary={handleTestCommentary}
            onStartReplay={handleStartReplay}
            onStopReplay={handleStopReplay}
            onToggleReplayPause={handleToggleReplayPause}
            onScrubReplay={handleScrubReplay}
            onAssignRiderTeam={handleAssignRiderTeam}
            preferredLiveryId={preferredLiveryId}
            onChangePreferredLivery={handleChangePreferredLivery}
            bikeInspection={bikeInspection}
            onToggleBikeInspection={handleToggleBikeInspection}
            onChangeInspectionLivery={handleChangeInspectionLivery}
            onChangeInspectionAngle={handleChangeInspectionAngle}
            onToggleInspectionRider={handleToggleInspectionRider}
          />
        </div>
      </div>
    </main>
  );
}
