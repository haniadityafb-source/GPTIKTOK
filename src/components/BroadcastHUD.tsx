import React, { useMemo } from 'react';
import { CIRCUITS, getPreparedCircuit, projectToMinimap } from '../game/circuits';
import { MAX_RIDERS, TOTAL_LAPS } from '../game/raceEngine';
import { HudSnapshot } from './MotoGPScene3D';

interface BroadcastHUDProps {
  hud: HudSnapshot;
  focusedSlot: number | null;
  onFocusRider: (slotIndex: number | null) => void;
}

function formatSectorShort(ms: number | null): string {
  if (ms === null) return '--.-';
  return (ms / 1000).toFixed(1);
}

function isBrightHex(hexColor: string): boolean {
  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16) || 0;
  const g = parseInt(hex.slice(2, 4), 16) || 0;
  const b = parseInt(hex.slice(4, 6), 16) || 0;
  return r * 0.299 + g * 0.587 + b * 0.114 > 165;
}

interface PodiumEntry {
  rank: number;
  name: string;
  points: number;
  teamHex: string;
  secondaryHex: string;
  suitHex: string;
  helmetHex: string;
  bikeNumber: number;
  teamName: string;
}

const RiderPodiumSvg: React.FC<{
  rank: number;
  suitHex: string;
  teamHex: string;
  secondaryHex: string;
  helmetHex: string;
  isWinner: boolean;
}> = ({ rank, suitHex, teamHex, secondaryHex, helmetHex, isWinner }) => (
  <svg
    viewBox="0 0 120 128"
    className="w-full h-full object-contain select-none"
    aria-hidden="true"
  >
    <defs>
      <radialGradient id={`glow-${rank}`} cx="50%" cy="38%" r="55%">
        <stop offset="0%" stopColor={teamHex} stopOpacity={isWinner ? '0.42' : '0.26'} />
        <stop offset="100%" stopColor="#090a0e" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`visor-shine-${rank}`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.9" />
        <stop offset="50%" stopColor="#0f172a" />
        <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.6" />
      </linearGradient>
    </defs>

    <rect width="120" height="128" fill={`url(#glow-${rank})`} />

    {/* Racing Leathers Torso & Shoulder Armor */}
    <path
      d="M16 128 L24 88 C28 74 41 68 60 68 C79 68 92 74 96 88 L104 128 Z"
      fill={suitHex}
    />
    {/* Chest Secondary Panel */}
    <path d="M36 74 L60 112 L84 74 L74 70 L60 88 L46 70 Z" fill={secondaryHex} opacity="0.92" />
    {/* Shoulder Slider Stripes */}
    <path d="M22 92 L38 74 L44 77 L27 98 Z" fill={teamHex} />
    <path d="M98 92 L82 74 L76 77 L93 98 Z" fill={teamHex} />
    <path d="M25 104 L42 84 L45 87 L27 109 Z" fill="#f8fafc" opacity="0.8" />
    <path d="M95 104 L78 84 L75 87 L93 109 Z" fill="#f8fafc" opacity="0.8" />

    {/* Neck Brace & Collar */}
    <path d="M44 70 Q60 81 76 70 L72 60 Q60 65 48 60 Z" fill="#0f172a" />
    <path d="M47 64 Q60 72 73 64" fill="none" stroke="#f8fafc" strokeWidth="1.5" opacity="0.65" />

    {/* MotoGP Aero Racing Helmet */}
    <path
      d="M36 42 C36 22 46 13 60 13 C74 13 84 22 84 42 C84 55 75 65 60 66 C45 65 36 55 36 42 Z"
      fill={helmetHex}
    />
    {/* Helmet Aero Spoiler & Center Vent */}
    <path d="M52 14 L60 11 L68 14 L65 26 L55 26 Z" fill={secondaryHex} />
    <path d="M41 26 L54 22 L52 30 L39 32 Z" fill="#ffffff" opacity="0.85" />
    <path d="M79 26 L66 22 L68 30 L81 32 Z" fill="#ffffff" opacity="0.85" />
    {/* Reflective Full-Face Visor */}
    <path
      d="M41 38 C44 33 52 32 60 32 C68 32 76 33 79 38 C79 47 72 52 60 52 C48 52 41 47 41 38 Z"
      fill={`url(#visor-shine-${rank})`}
      stroke="#020617"
      strokeWidth="2"
    />
    {/* Visor Specular Glint */}
    <path d="M46 37 Q54 34 62 35" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
    {/* Chin Guard Intake */}
    <path d="M50 56 L70 56 L66 64 L54 64 Z" fill="#090d16" />
    <line x1="55" y1="59" x2="65" y2="59" stroke={teamHex} strokeWidth="1.5" />
  </svg>
);

export const BroadcastHUD: React.FC<BroadcastHUDProps> = ({
  hud,
  focusedSlot,
  onFocusRider,
}) => {
  const circuit = CIRCUITS[hud.circuitId];
  const gpTag = circuit.gpHashtag ?? '#MotoGP';

  const minimapGeometry = useMemo(() => {
    const prepared = getPreparedCircuit(hud.circuitId);
    const viewSize = 120;
    const pad = 14;
    const scale = viewSize - pad * 2;
    const toSvg = (nx: number, ny: number) => ({
      x: pad + nx * scale,
      y: pad + ny * scale,
    });

    const pts = prepared.minimapPoints.map((p) => toSvg(p.x, p.y));
    const toPathD = (arr: Array<{ x: number; y: number }>, close = false) =>
      arr
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ') + (close ? ' Z' : '');

    const pathD = toPathD(pts, true);

    const sectorPaths = prepared.minimapSectors.map((sectorPts) =>
      toPathD(
        sectorPts.map((p) => toSvg(p.x, p.y)),
        false
      )
    ) as [string, string, string];

    const pitPathD =
      prepared.minimapPitPoints.length >= 2
        ? toPathD(
            prepared.minimapPitPoints.map((p) => toSvg(p.x, p.y)),
            false
          )
        : '';

    // Filter corner labels so nearby chicanes never overlap in SVG coordinates
    const cornerLabels: Array<{ number: number; x: number; y: number }> = [];
    for (const c of prepared.minimapCornerLabels) {
      const p = toSvg(c.x, c.y);
      const tooClose = cornerLabels.some((kept) => Math.hypot(kept.x - p.x, kept.y - p.y) < 11.5);
      if (!tooClose) {
        cornerLabels.push({ number: c.number, x: p.x, y: p.y });
      }
    }

    // Start/finish line perpendicular tick at sample[0]
    const p0 = pts[0];
    const pNext = pts[2] ?? pts[1];
    const pPrev = pts[pts.length - 2] ?? pts[pts.length - 1];
    const tx = pNext.x - pPrev.x;
    const ty = pNext.y - pPrev.y;
    const tLen = Math.max(1e-4, Math.hypot(tx, ty));
    const ux = tx / tLen;
    const uy = ty / tLen;
    const nx = -uy;
    const ny = ux;

    // Directional chevron arrow ahead of start/finish line along race direction
    const arrowPt = pts[6] ?? pts[3];
    const arrowAngleDeg = (Math.atan2(uy, ux) * 180) / Math.PI;

    return {
      prepared,
      viewSize,
      pad,
      scale,
      pathD,
      sectorPaths,
      pitPathD,
      cornerLabels,
      startLine: {
        x1: p0.x - nx * 4.8,
        y1: p0.y - ny * 4.8,
        x2: p0.x + nx * 4.8,
        y2: p0.y + ny * 4.8,
      },
      arrowPt,
      arrowAngleDeg,
    };
  }, [hud.circuitId]);

  // Fullscreen Official MotoGP Crimson & Obsidian Post-Race Podium Standings Poster
  if (hud.phase === 'finished' && hud.winnerSnapshot) {
    const snap = hud.winnerSnapshot;
    const topTen: PodiumEntry[] = snap.topTen ?? snap.podium;
    const p1 = topTen[0];
    const p2 = topTen[1];
    const p3 = topTen[2];

    const podiumOrder: Array<{ rank: number; entry?: PodiumEntry; tall: boolean }> = [
      { rank: 2, entry: p2, tall: false },
      { rank: 1, entry: p1, tall: true },
      { rank: 3, entry: p3, tall: false },
    ];

    const rows4To10 = Array.from({ length: 7 }, (_, i) => ({
      rank: i + 4,
      entry: topTen[i + 3],
    }));

    return (
      <div
        className="absolute inset-0 z-20 pointer-events-auto flex flex-col justify-between px-3 pt-3 pb-2.5 overflow-hidden select-none"
        style={{
          background:
            'radial-gradient(circle at 50% 22%, rgba(220, 38, 38, 0.94) 0%, rgba(153, 27, 27, 0.96) 44%, rgba(24, 5, 7, 0.98) 100%)',
        }}
        data-testid="finish-overlay"
      >
        {/* Top MotoGP Header */}
        <div className="text-center shrink-0">
          <div className="inline-flex items-baseline justify-center font-display font-bold italic text-[30px] leading-none tracking-tight">
            <span className="text-white">Moto</span>
            <span
              className="ml-0.5"
              style={{
                color: 'transparent',
                WebkitTextStroke: '1.4px #ffffff',
              }}
            >
              GP
            </span>
          </div>
          <div className="font-display font-bold text-[14px] tracking-[0.16em] text-white uppercase mt-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
            RACE #{snap.raceNumber} LEADERBOARD
          </div>
        </div>

        {/* Top 3 Podium Showcase (2 Left | 1 Center | 3 Right) */}
        <div className="grid grid-cols-[1fr_1.16fr_1fr] items-end gap-1.5 mt-2 shrink-0">
          {podiumOrder.map(({ rank, entry, tall }) => {
            const cleanName = entry ? entry.name.replace(/^@/, '') : '---';
            const numColor = entry?.teamHex ?? '#64748b';
            return (
              <div
                key={rank}
                className={`flex flex-col bg-[#08090c] border overflow-hidden shadow-2xl ${
                  tall
                    ? 'border-red-400/60 shadow-[0_0_24px_rgba(239,68,68,0.4)]'
                    : 'border-white/15'
                }`}
              >
                <div className={`relative w-full overflow-hidden ${tall ? 'h-[120px] sm:h-[132px]' : 'h-[98px] sm:h-[108px]'}`}>
                  {/* Giant Top-Left Rank Numeral */}
                  <span
                    className={`absolute top-1 left-1.5 z-10 font-display font-bold leading-none text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
                      tall ? 'text-[34px]' : 'text-[27px]'
                    }`}
                  >
                    {rank}
                  </span>

                  {/* Rider Portrait */}
                  <div className="absolute inset-x-1 bottom-0 top-2">
                    {entry ? (
                      <RiderPodiumSvg
                        rank={rank}
                        suitHex={entry.suitHex}
                        teamHex={entry.teamHex}
                        secondaryHex={entry.secondaryHex}
                        helmetHex={entry.helmetHex}
                        isWinner={tall}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-600 font-display font-bold text-xs">
                        KOSONG
                      </div>
                    )}
                  </div>

                  {/* Stylized Slanted Bike Number */}
                  {entry && (
                    <span
                      className={`absolute right-1.5 bottom-1.5 z-10 font-display font-bold italic leading-none tabular-nums ${
                        tall ? 'text-[22px]' : 'text-[18px]'
                      }`}
                      style={{
                        color: numColor,
                        WebkitTextStroke: '0.8px #ffffff',
                        textShadow: '0 2px 6px rgba(0,0,0,0.95)',
                      }}
                    >
                      {entry.bikeNumber}
                    </span>
                  )}
                </div>

                {/* Bottom Name & Points Bar */}
                <div className="bg-[#050608] border-t border-white/15 px-1.5 py-1.5 flex items-end justify-between gap-1 min-w-0">
                  <div className="min-w-0 flex-1">
                    <div
                      className={`font-display font-bold uppercase leading-tight truncate ${
                        tall ? 'text-[10.5px] text-amber-300' : 'text-[9.5px] text-white'
                      }`}
                    >
                      {cleanName}
                    </div>
                    <div className="text-[8px] text-slate-400 truncate leading-none mt-0.5">
                      {entry ? entry.teamName : 'Podium'}
                    </div>
                  </div>
                  <div className="shrink-0 text-right leading-none font-mono-num">
                    <span className={`font-display font-bold text-white ${tall ? 'text-[13px]' : 'text-[11.5px]'}`}>
                      {entry ? entry.points : 0}
                    </span>
                    <span className="text-[7px] font-bold text-slate-300 ml-0.5">PTS</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Ranks 4 to 10 Rows */}
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-[3px] my-2">
          {rows4To10.map(({ rank, entry }) => {
            const cleanName = entry ? entry.name.replace(/^@/, '').toUpperCase() : '---';
            return (
              <div
                key={rank}
                className="flex-1 min-h-0 bg-[#090a0d]/95 border border-white/10 px-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="w-4 text-right font-display font-bold text-[12px] text-white font-mono-num shrink-0">
                    {rank}
                  </span>
                  <span
                    className={`truncate font-display font-bold text-[11.5px] tracking-wide ${
                      entry ? 'text-white' : 'text-slate-600'
                    }`}
                  >
                    {cleanName}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {entry ? (
                    <span
                      className="font-display font-bold italic text-[14px] leading-none tabular-nums w-7 text-center"
                      style={{
                        color: entry.teamHex,
                        WebkitTextStroke: '0.6px #ffffff',
                        textShadow: '0 1px 4px rgba(0,0,0,0.9)',
                      }}
                    >
                      {entry.bikeNumber}
                    </span>
                  ) : (
                    <span className="font-mono-num text-[11px] text-slate-600 w-7 text-center">--</span>
                  )}

                  <div className="w-14 text-right font-mono-num leading-none">
                    <span className={`font-display font-bold text-[12px] ${entry ? 'text-white' : 'text-slate-600'}`}>
                      {entry ? entry.points : 0}
                    </span>
                    <span className="text-[7.5px] font-bold text-slate-400 ml-0.5">PTS</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Broadcast Footer */}
        <div className="shrink-0 flex items-center justify-between text-[10px] font-display font-bold tracking-wider text-slate-200/90 px-1 pt-0.5">
          <span>
            {circuit.flagEmoji} {circuit.name.toUpperCase()}
          </span>
          <span className="font-mono-num text-amber-300">
            RACE BARU {Math.max(1, Math.ceil(hud.finishHoldSec))}S
          </span>
        </div>
      </div>
    );
  }

  const statusHeadline =
    hud.phase === 'countdown'
      ? 'START'
      : hud.phase === 'racing'
        ? hud.currentLap >= TOTAL_LAPS
          ? 'FINAL LAP'
          : `LAP ${hud.currentLap}/${TOTAL_LAPS}`
        : `GRID ${hud.viewerCount}/${MAX_RIDERS}`;

  const isHollowHeadline = hud.phase === 'countdown';

  const focusedRider =
    focusedSlot !== null
      ? hud.standings.find((r) => r.slotIndex === focusedSlot) ?? null
      : null;

  return (
    <div className="absolute inset-0 z-10 pointer-events-none flex overflow-hidden">
      {/* LEFT COMPACT SEMI-TRANSPARENT MOTOGP BROADCAST TIMING TOWER */}
      <aside
        className="pointer-events-auto h-full w-[96px] sm:w-[104px] bg-[#07090d]/48 backdrop-blur-[2px] border-r border-white/10 flex flex-col select-none"
        data-testid="leaderboard-rail"
        aria-label="Leaderboard Balapan MotoGP"
      >
        {/* Top MotoGP Race Header */}
        <div className="px-1.5 pt-1.5 pb-1">
          <div className="font-display font-bold italic text-[14px] leading-none tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            Moto<span className="text-red-500">GP</span>
          </div>
          <div className="text-[8.5px] font-display font-semibold tracking-[0.22em] text-slate-200/90 leading-tight mt-0.5">
            RACE
          </div>
        </div>

        {/* Checkered Racing Ribbon */}
        <div
          className="h-[3px] w-full shrink-0 opacity-85"
          style={{
            backgroundImage:
              'linear-gradient(45deg, #ffffff 25%, transparent 25%), linear-gradient(-45deg, #ffffff 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ffffff 75%), linear-gradient(-45deg, transparent 75%, #ffffff 75%)',
            backgroundSize: '5px 3px',
            backgroundPosition: '0 0, 0 1.5px, 2.5px -1.5px, -2.5px 0',
            backgroundColor: 'rgba(7,9,13,0.6)',
          }}
          aria-hidden="true"
        />

        {/* Phase / Lap Headline */}
        <div className="px-1.5 py-1 border-b border-white/10">
          <div
            className={`font-display font-bold leading-none tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${
              isHollowHeadline ? 'text-[16px]' : 'text-[13px] text-white'
            }`}
            style={
              isHollowHeadline
                ? {
                    color: 'transparent',
                    WebkitTextStroke: '0.9px #ffffff',
                  }
                : undefined
            }
          >
            {statusHeadline}
          </div>

          {hud.phase === 'countdown' && (
            <div className="flex items-center gap-1 mt-1" aria-label="Lampu Start">
              {[0, 1, 2, 3, 4].map((idx) => (
                <span
                  key={idx}
                  className={`w-1.5 h-1.5 rounded-full ${
                    hud.countdownSec < (5 - idx) * 0.3 ? 'bg-red-500' : 'bg-slate-800/80'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* 1..22 Rider Rows */}
        <div className="flex-1 min-h-0 flex flex-col justify-between py-1 px-1">
          {Array.from({ length: MAX_RIDERS }, (_, idx) => {
            const rankNum = idx + 1;
            const rider = hud.standings[idx];

            if (!rider) {
              return (
                <div
                  key={`empty-${rankNum}`}
                  className="w-full flex items-center gap-1 px-0.5 text-slate-300/55"
                >
                  <span className="w-3.5 text-right font-mono-num font-bold text-[8.5px] leading-none shrink-0">
                    {rankNum}
                  </span>
                  <span className="flex-1 min-w-0 truncate font-display text-[8.5px] leading-none">
                    ---
                  </span>
                  <span className="w-5 h-[12px] rounded-[2px] bg-slate-900/45 text-slate-400/60 font-mono-num font-bold text-[8px] leading-none flex items-center justify-center shrink-0">
                    --
                  </span>
                </div>
              );
            }

            const isFocused = focusedSlot === rider.slotIndex;
            const cleanName = rider.displayName.replace(/^@/, '');
            const lightBadge = isBrightHex(rider.teamPrimaryHex);

            return (
              <button
                key={rider.slotIndex}
                type="button"
                onClick={() => onFocusRider(isFocused ? null : rider.slotIndex)}
                title={`Fokus ke ${rider.displayName} (#${rider.bikeNumber} ${rider.teamName})`}
                className={`w-full flex items-center gap-1 px-0.5 py-[0.5px] rounded-[2px] text-left transition-colors cursor-pointer ${
                  isFocused ? 'bg-white/20' : 'hover:bg-white/10'
                }`}
              >
                <span className="w-3.5 text-right font-mono-num font-bold text-[9px] leading-none text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] shrink-0">
                  {rider.rank}
                </span>

                <span
                  className={`flex-1 min-w-0 truncate font-display font-semibold text-[9px] leading-none tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                    isFocused ? 'text-amber-300' : 'text-white'
                  }`}
                >
                  {cleanName}
                </span>

                <span
                  className={`w-5 h-[12px] rounded-[2px] font-display font-bold font-mono-num text-[8.5px] leading-none flex items-center justify-center shrink-0 opacity-90 ${
                    isFocused
                      ? 'ring-1 ring-amber-300'
                      : rider.attackActive
                        ? 'ring-1 ring-white'
                        : ''
                  }`}
                  style={{
                    backgroundColor: rider.teamPrimaryHex,
                    color: lightBadge ? '#07090d' : '#ffffff',
                  }}
                >
                  {rider.bikeNumber}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom GP Hashtag Footer */}
        <div className="px-1.5 py-1 border-t border-white/10 text-[8.5px] font-medium text-slate-200/90 truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {gpTag}
        </div>
      </aside>

      {/* REPLAY BROADCAST BUG */}
      {hud.replay.active && (
        <div className="absolute top-2.5 left-[106px] sm:left-[114px] bg-red-600/95 border border-white/30 px-2 py-1 rounded shadow-lg flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
          <span className="font-display font-bold text-[9.5px] tracking-wider text-white uppercase">
            {hud.replay.mode === 'last_overtake' ? 'REPLAY OVERTAKE' : 'INSTANT REPLAY'}
          </span>
        </div>
      )}

      {/* COMPACT FOCUSED RIDER BIOMECHANIC & SECTOR TELEMETRY STRIP */}
      {focusedRider && (
        <div className="pointer-events-auto absolute bottom-2.5 left-[104px] sm:left-[114px] max-w-[215px] bg-[#07090d]/75 backdrop-blur-[3px] border border-white/15 rounded-md px-2 py-1.5 shadow-xl select-none">
          <div className="flex items-center justify-between gap-2 text-[9.5px]">
            <span className="font-display font-bold text-amber-300 truncate">
              #{focusedRider.bikeNumber} {focusedRider.displayName}
            </span>
            <button
              type="button"
              onClick={() => onFocusRider(null)}
              className="text-[9px] text-slate-400 hover:text-white cursor-pointer shrink-0"
              title="Tutup fokus pembalap"
            >
              ×
            </button>
          </div>
          <div className="text-[8.5px] text-slate-300 truncate mt-0.5">
            {focusedRider.motorcycleModel}
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 mt-1 text-[8.5px] font-mono-num text-slate-200">
            <span>Grip {focusedRider.tireGripPct}% · {focusedRider.tireTempC}°C</span>
            <span>S{focusedRider.currentSector} {formatSectorShort(focusedRider.lastSectorTimesMs[focusedRider.currentSector - 1])}s</span>
            <span>Fork {focusedRider.frontForkTravelMm}mm</span>
            <span>Shock {focusedRider.rearShockTravelMm}mm</span>
          </div>
        </div>
      )}

      {/* TOP-RIGHT LIVE MOTOGP CIRCUIT MINIMAP WITH SECTORS, PIT LANE & MOVING RANK BADGES */}
      <div
        className="pointer-events-auto absolute top-2.5 right-2.5 w-[138px] sm:w-[152px] bg-[#07090d]/48 backdrop-blur-[2px] border border-white/15 rounded-lg p-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.45)] select-none"
        data-testid="track-minimap"
        aria-label={`Peta Sirkuit ${circuit.name}`}
      >
        <div className="flex items-center justify-between gap-1 px-0.5 mb-0.5">
          <span className="font-display font-bold text-[9px] text-white tracking-wide truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            {circuit.flagEmoji} {circuit.name.replace(/ Circuit| World Circuit|Mobility Resort /g, '')}
          </span>
          <span className="font-mono-num text-[7.5px] font-bold text-slate-300/90 shrink-0">
            {circuit.turnsCount}T·{circuit.officialLengthKm.toFixed(1)}k
          </span>
        </div>

        <svg
          viewBox={`0 0 ${minimapGeometry.viewSize} ${minimapGeometry.viewSize}`}
          className="w-full h-auto block overflow-visible"
          role="img"
          aria-label={`Posisi pembalap di peta ${circuit.name}`}
        >
          <defs>
            <filter id="minimap-shadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="1" stdDeviation="1.4" floodColor="#000000" floodOpacity="0.8" />
            </filter>
          </defs>

          {/* Pit lane trace */}
          {minimapGeometry.pitPathD && (
            <path
              d={minimapGeometry.pitPathD}
              fill="none"
              stroke="#94a3b8"
              strokeWidth="1.4"
              strokeDasharray="2.2 1.6"
              strokeLinecap="round"
              opacity="0.8"
            />
          )}

          {/* Outer dark outline for high contrast over sky or asphalt */}
          <path
            d={minimapGeometry.pathD}
            fill="none"
            stroke="rgba(7, 9, 13, 0.88)"
            strokeWidth="6.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Official 3 MotoGP track sectors (S1 Sky, S2 Amber, S3 Crimson) */}
          <path
            d={minimapGeometry.sectorPaths[0]}
            fill="none"
            stroke="#0ea5e9"
            strokeWidth="2.9"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d={minimapGeometry.sectorPaths[1]}
            fill="none"
            stroke="#eab308"
            strokeWidth="2.9"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d={minimapGeometry.sectorPaths[2]}
            fill="none"
            stroke="#ef4444"
            strokeWidth="2.9"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Spaced official corner numbers */}
          {minimapGeometry.cornerLabels.map((c) => (
            <text
              key={c.number}
              x={c.x.toFixed(1)}
              y={c.y.toFixed(1)}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#e2e8f0"
              stroke="#07090d"
              strokeWidth="1.2"
              paintOrder="stroke"
              fontSize="4.5"
              fontWeight="700"
              fontFamily="'JetBrains Mono', monospace"
            >
              {c.number}
            </text>
          ))}

          {/* Start / Finish line tick */}
          <line
            x1={minimapGeometry.startLine.x1}
            y1={minimapGeometry.startLine.y1}
            x2={minimapGeometry.startLine.x2}
            y2={minimapGeometry.startLine.y2}
            stroke="#ffffff"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Race direction chevron along main straight */}
          <g
            transform={`translate(${minimapGeometry.arrowPt.x.toFixed(1)}, ${minimapGeometry.arrowPt.y.toFixed(1)}) rotate(${minimapGeometry.arrowAngleDeg.toFixed(1)})`}
            opacity="0.95"
          >
            <path
              d="M -2.2 -3 L 2.2 0 L -2.2 3"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Moving numbered rider rank badges (drawn P22 -> P1 so P1..P3 stay cleanly on top) */}
          {[...hud.standings]
            .sort((a, b) => b.rank - a.rank)
            .map((rider) => {
              const norm = projectToMinimap(minimapGeometry.prepared, rider.worldX, rider.worldZ);
              const px = minimapGeometry.pad + norm.x * minimapGeometry.scale;
              const py = minimapGeometry.pad + norm.y * minimapGeometry.scale;
              const isFocused = focusedSlot === rider.slotIndex;
              const isP1 = rider.rank === 1;
              const isTop3 = rider.rank <= 3;

              const fillHex = isP1
                ? '#0284c7'
                : isTop3
                  ? '#dc2626'
                  : rider.teamPrimaryHex;
              const textHex =
                isP1 || isTop3 ? '#ffffff' : isBrightHex(fillHex) ? '#07090d' : '#ffffff';
              const radius = isP1 ? 7.6 : isTop3 ? 6.6 : 5.5;
              const fontSize = isP1 ? 7.6 : isTop3 ? 6.8 : rider.rank >= 10 ? 5.1 : 5.8;

              return (
                <g
                  key={rider.slotIndex}
                  onClick={() => onFocusRider(isFocused ? null : rider.slotIndex)}
                  style={{
                    transform: `translate(${px.toFixed(2)}px, ${py.toFixed(2)}px)`,
                    transition: 'transform 110ms linear',
                    cursor: 'pointer',
                  }}
                  filter={isTop3 || isFocused ? 'url(#minimap-shadow)' : undefined}
                >
                  <title>{`P${rider.rank} ${rider.displayName} (#${rider.bikeNumber})`}</title>
                  {isFocused && (
                    <circle
                      r={radius + 2.6}
                      fill="none"
                      stroke="#facc15"
                      strokeWidth="1.4"
                    />
                  )}
                  <circle
                    r={radius}
                    fill={fillHex}
                    stroke="#ffffff"
                    strokeWidth={isP1 ? 1.5 : 1.1}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    y="0.3"
                    fill={textHex}
                    fontSize={fontSize}
                    fontWeight="700"
                    fontFamily="'Chakra Petch', sans-serif"
                  >
                    {rider.rank}
                  </text>
                </g>
              );
            })}
        </svg>
      </div>
    </div>
  );
};
