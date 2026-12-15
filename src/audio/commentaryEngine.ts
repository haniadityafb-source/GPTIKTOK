import { CIRCUITS } from '../game/circuits';
import { TOTAL_LAPS } from '../game/raceEngine';
import type { HudSnapshot } from '../components/MotoGPScene3D';
import type { MotoGPAudioEngine } from './raceAudio';

export type CommentaryVoiceProvider = 'gemini-hd' | 'browser-speech' | 'muted';

export interface CommentaryStatus {
  provider: CommentaryVoiceProvider;
  geminiAvailable: boolean;
  isSpeaking: boolean;
  lastLine: string;
  errorNote?: string;
}

type ExcitementLevel = 'normal' | 'high' | 'peak';

interface CommentaryTelemetryPayload {
  eventType: 'lights_out' | 'overtake' | 'gift_surge' | 'final_lap' | 'finish' | 'telemetry' | 'test';
  circuitName: string;
  lap: number;
  totalLaps: number;
  leaderName: string;
  bikeNumber?: number;
  teamName?: string;
  modelName?: string;
  speedKmh?: number;
  leanDegrees?: number;
  gapSec?: number;
  passedName?: string;
  newRank?: number;
  giftName?: string;
  giftSender?: string;
  winnerPoints?: number;
}

function speakableName(displayName: string): string {
  return displayName.replace(/^@+/, '').replace(/[_-]+/g, ' ').trim() || 'Pembalap';
}

export class MotoGPCommentaryController {
  private audio: MotoGPAudioEngine;
  private enabled = true;
  private muted = false;
  private voiceVolume = 0.95;

  private geminiAvailable = false;
  private geminiAiAvailable = false;
  private geminiChecked = false;
  private isSpeaking = false;
  private lastLine = '';
  private errorNote: string | undefined;

  private lastSpokenAtMs = 0;
  private lastOvertakeId = -1;
  private lastGiftId = '';
  private lastPhase: HudSnapshot['phase'] = 'waiting';
  private lastLapAnnounced = 0;
  private lastColorCommentaryMs = 0;
  private finishAnnouncedRaceNum = 0;

  private clientWavCache = new Map<string, string>();
  private inFlightAbort: AbortController | null = null;
  private onStatusChange?: (status: CommentaryStatus) => void;

  constructor(audio: MotoGPAudioEngine, onStatusChange?: (status: CommentaryStatus) => void) {
    this.audio = audio;
    this.onStatusChange = onStatusChange;
  }

  public async probeServerCapability(): Promise<void> {
    if (this.geminiChecked) return;
    this.geminiChecked = true;
    try {
      const res = await fetch('/api/commentary/status');
      if (res.ok) {
        const data = (await res.json()) as {
          geminiTtsAvailable?: boolean;
          geminiAiCommentatorAvailable?: boolean;
        };
        this.geminiAvailable = Boolean(data.geminiTtsAvailable);
        this.geminiAiAvailable = Boolean(data.geminiAiCommentatorAvailable ?? data.geminiTtsAvailable);
      }
    } catch {
      this.geminiAvailable = false;
      this.geminiAiAvailable = false;
    }
    this.emitStatus();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopSpeaking();
    }
    this.emitStatus();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopSpeaking();
    }
    this.emitStatus();
  }

  public setVoiceVolume(vol: number): void {
    this.voiceVolume = Math.max(0, Math.min(1, vol));
  }

  public getStatus(): CommentaryStatus {
    return {
      provider:
        !this.enabled || this.muted
          ? 'muted'
          : this.geminiAvailable
            ? 'gemini-hd'
            : 'browser-speech',
      geminiAvailable: this.geminiAvailable,
      isSpeaking: this.isSpeaking,
      lastLine: this.lastLine,
      errorNote: this.errorNote,
    };
  }

  private emitStatus(): void {
    this.onStatusChange?.(this.getStatus());
  }

  public stopSpeaking(): void {
    if (this.inFlightAbort) {
      this.inFlightAbort.abort();
      this.inFlightAbort = null;
    }
    this.audio.stopCurrentWav();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.isSpeaking) {
      this.isSpeaking = false;
      this.audio.endVoiceDuck();
    }
    this.emitStatus();
  }

  public resetRaceState(): void {
    this.lastOvertakeId = -1;
    this.lastGiftId = '';
    this.lastLapAnnounced = 0;
    this.lastColorCommentaryMs = 0;
  }

  private async callEventCommentary(
    payload: CommentaryTelemetryPayload,
    fallbackText: string,
    excitement: ExcitementLevel,
    priority: boolean
  ): Promise<void> {
    if (!this.enabled || this.muted) return;
    if (this.isSpeaking && !priority) return;

    const nowMs = Date.now();
    if (!priority && nowMs - this.lastSpokenAtMs < 4600) return;

    if (this.geminiAiAvailable && this.geminiAvailable && this.audio.isUnlocked()) {
      if (priority && this.isSpeaking) {
        this.stopSpeaking();
      }
      this.lastSpokenAtMs = nowMs;
      this.lastLine = fallbackText;
      this.isSpeaking = true;
      this.audio.beginVoiceDuck();
      this.emitStatus();

      const finishSpeech = () => {
        if (this.isSpeaking) {
          this.isSpeaking = false;
          this.audio.endVoiceDuck();
          this.emitStatus();
        }
      };

      try {
        this.inFlightAbort?.abort();
        this.inFlightAbort = new AbortController();
        const res = await fetch('/api/commentary/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, excitement }),
          signal: this.inFlightAbort.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { text?: string; audioBase64?: string };
          if (data.text && data.audioBase64) {
            this.errorNote = undefined;
            this.lastLine = data.text;
            this.emitStatus();
            await this.audio.playWavBase64(data.audioBase64, finishSpeech);
            return;
          }
        } else {
          const errPayload = (await res.json().catch(() => ({}))) as { available?: boolean; error?: string };
          if (errPayload.available === false) {
            this.geminiAiAvailable = false;
            this.geminiAvailable = false;
          }
          if (errPayload.error) {
            this.errorNote = errPayload.error;
          }
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') {
          finishSpeech();
          return;
        }
      }

      // Smooth fallback to browser SpeechSynthesis using fallbackText if AI request fails
      this.speakViaBrowserSpeech(fallbackText, excitement, finishSpeech);
      return;
    }

    await this.speak(fallbackText, excitement, priority);
  }

  public handleHudSnapshot(hud: HudSnapshot): void {
    if (!this.enabled || this.muted) {
      this.lastPhase = hud.phase;
      return;
    }

    const circuitName = CIRCUITS[hud.circuitId]?.name ?? 'Sirkuit MotoGP';
    const leader = hud.standings[0];
    const p2 = hud.standings[1];
    const nowMs = Date.now();

    // 1. Race Start Lights Countdown
    if (hud.phase === 'countdown' && this.lastPhase === 'waiting') {
      this.lastPhase = 'countdown';
      this.lastLapAnnounced = 0;
      void this.speak(
        `Seluruh pembalap mengunci garis start ${circuitName}. Lima lampu merah menyala, rpm meraung di launch control!`,
        'high',
        true
      );
      return;
    }

    // 2. Lights Out!
    if (hud.phase === 'racing' && this.lastPhase !== 'racing') {
      this.lastPhase = 'racing';
      this.lastLapAnnounced = 1;
      const leaderName = leader ? speakableName(leader.displayName) : 'Pembalap terdepan';
      const fallback = leader
        ? `Lights out! Balapan MotoGP ${circuitName} dimulai! ${leaderName} mencetak holeshot sempurna menuju tikungan pertama!`
        : `Lampu padam, balapan di ${circuitName} dimulai! Seluruh pembalap melesat menuju apex pertama!`;
      void this.callEventCommentary(
        {
          eventType: 'lights_out',
          circuitName,
          lap: 1,
          totalLaps: TOTAL_LAPS,
          leaderName,
          bikeNumber: leader?.bikeNumber,
          teamName: leader?.teamName,
          speedKmh: leader?.speedKmh,
        },
        fallback,
        'peak',
        true
      );
      return;
    }

    // 3. Checkered Flag Finish
    if (hud.phase === 'finished' && hud.winnerSnapshot && this.finishAnnouncedRaceNum !== hud.winnerSnapshot.raceNumber) {
      this.lastPhase = 'finished';
      this.finishAnnouncedRaceNum = hud.winnerSnapshot.raceNumber;
      const winName = speakableName(hud.winnerSnapshot.winnerName);
      const topEntry = hud.winnerSnapshot.topTen[0];
      const fallback = `Bendera finis berkibar di ${circuitName}! ${winName} merengkuh kemenangan gemilang bersama ${topEntry?.teamName ?? 'tim pabrikan'}!`;
      void this.callEventCommentary(
        {
          eventType: 'finish',
          circuitName,
          lap: TOTAL_LAPS,
          totalLaps: TOTAL_LAPS,
          leaderName: winName,
          bikeNumber: topEntry?.bikeNumber,
          teamName: topEntry?.teamName,
          winnerPoints: hud.winnerSnapshot.winnerPoints,
        },
        fallback,
        'peak',
        true
      );
      return;
    }

    if (hud.phase === 'waiting' && this.lastPhase !== 'waiting') {
      this.resetRaceState();
      this.lastPhase = 'waiting';
      return;
    }
    this.lastPhase = hud.phase;

    if (hud.phase !== 'racing') return;

    // 4. Lap Transitions (especially Final Lap!)
    if (hud.currentLap > this.lastLapAnnounced && hud.currentLap >= 2) {
      this.lastLapAnnounced = hud.currentLap;
      if (hud.currentLap === TOTAL_LAPS) {
        const lName = leader ? speakableName(leader.displayName) : 'Pemimpin balapan';
        const fallback = `Putaran terakhir di ${circuitName}! ${lName} memacu habis di final lap demi mempertahankan posisi terdepan!`;
        void this.callEventCommentary(
          {
            eventType: 'final_lap',
            circuitName,
            lap: hud.currentLap,
            totalLaps: TOTAL_LAPS,
            leaderName: lName,
            bikeNumber: leader?.bikeNumber,
            teamName: leader?.teamName,
            speedKmh: leader?.speedKmh,
            gapSec: p2?.gapToLeaderSec,
          },
          fallback,
          'peak',
          true
        );
        return;
      } else if (leader && nowMs - this.lastSpokenAtMs > 4200) {
        const gapText =
          p2 && p2.gapToLeaderSec > 0
            ? ` memimpin ${p2.gapToLeaderSec.toFixed(1)} detik di depan ${speakableName(p2.displayName)}`
            : '';
        void this.speak(
          `Memasuki lap ke-${hud.currentLap} di ${circuitName}, ${speakableName(leader.displayName)}${gapText}.`,
          'normal',
          false
        );
        return;
      }
    }

    // 5. Dynamic Overtake Call
    if (hud.overtakeAlert && hud.overtakeAlert.id !== this.lastOvertakeId) {
      this.lastOvertakeId = hud.overtakeAlert.id;
      if (nowMs - this.lastSpokenAtMs > 5200 && !this.isSpeaking) {
        const passer = speakableName(hud.overtakeAlert.passerName);
        const passed = speakableName(hud.overtakeAlert.passedName);
        const passerState = hud.standings.find((s) => s.slotIndex === hud.overtakeAlert?.passerSlot);
        const lines = [
          `Late braking luar biasa dari ${passer}! Menyelam ke apex dalam dan melewati ${passed} ke posisi ${hud.overtakeAlert.newRank}!`,
          `Slipstream sempurna di zona pengereman! ${passer} langsung menyalip ${passed}!`,
          `Duel wheel-to-wheel yang berani! ${passer} merebut peringkat ${hud.overtakeAlert.newRank} dari ${passed}!`,
        ];
        void this.callEventCommentary(
          {
            eventType: 'overtake',
            circuitName,
            lap: hud.currentLap,
            totalLaps: TOTAL_LAPS,
            leaderName: passer,
            bikeNumber: passerState?.bikeNumber,
            teamName: passerState?.teamName,
            speedKmh: passerState?.speedKmh,
            passedName: passed,
            newRank: hud.overtakeAlert.newRank,
          },
          lines[hud.overtakeAlert.id % lines.length],
          'high',
          false
        );
        return;
      }
    }

    // 6. Big Gift / Attack Surge Call
    if (hud.giftOverlay && hud.giftOverlay.eventId !== this.lastGiftId) {
      this.lastGiftId = hud.giftOverlay.eventId;
      if (hud.giftOverlay.powerPoints >= 50 && nowMs - this.lastSpokenAtMs > 5800 && !this.isSpeaking) {
        const sender = speakableName(hud.giftOverlay.username);
        const fallback = `Tambahan tenaga penuh untuk ${sender} lewat ${hud.giftOverlay.giftName}! Akselerasi motor langsung melesat!`;
        void this.callEventCommentary(
          {
            eventType: 'gift_surge',
            circuitName,
            lap: hud.currentLap,
            totalLaps: TOTAL_LAPS,
            leaderName: sender,
            giftName: hud.giftOverlay.giftName,
            giftSender: sender,
            speedKmh: leader?.speedKmh,
          },
          fallback,
          'high',
          false
        );
        return;
      }
    }

    // 7. Periodic MotoGP Speed / Lean Telemetry Color Commentary
    if (leader && nowMs - this.lastSpokenAtMs > 14000 && nowMs - this.lastColorCommentaryMs > 14000 && !this.isSpeaking) {
      this.lastColorCommentaryMs = nowMs;
      if (leader.speedKmh >= 280) {
        const fallback = `${speakableName(leader.displayName)} menyentuh top speed ${leader.speedKmh} kilometer per jam di lintasan lurus ${circuitName}!`;
        void this.callEventCommentary(
          {
            eventType: 'telemetry',
            circuitName,
            lap: hud.currentLap,
            totalLaps: TOTAL_LAPS,
            leaderName: speakableName(leader.displayName),
            bikeNumber: leader.bikeNumber,
            teamName: leader.teamName,
            speedKmh: leader.speedKmh,
            leanDegrees: leader.leanDegrees,
          },
          fallback,
          'normal',
          false
        );
      } else if (leader.leanDegrees >= 44) {
        const fallback = `Elbow down di apex! Kemiringan ekstrem ${leader.leanDegrees} derajat dari ${speakableName(leader.displayName)} menaklukkan tikungan ${circuitName}!`;
        void this.callEventCommentary(
          {
            eventType: 'telemetry',
            circuitName,
            lap: hud.currentLap,
            totalLaps: TOTAL_LAPS,
            leaderName: speakableName(leader.displayName),
            bikeNumber: leader.bikeNumber,
            teamName: leader.teamName,
            speedKmh: leader.speedKmh,
            leanDegrees: leader.leanDegrees,
          },
          fallback,
          'normal',
          false
        );
      }
    }
  }

  public async triggerTestCall(circuitName: string): Promise<void> {
    this.audio.unlock();
    await this.callEventCommentary(
      {
        eventType: 'test',
        circuitName,
        lap: 1,
        totalLaps: TOTAL_LAPS,
        leaderName: 'Pecco Bagnaia',
        bikeNumber: 63,
        teamName: 'Ducati Lenovo Team',
        speedKmh: 342,
      },
      `Selamat datang di siaran langsung MotoGP ${circuitName}! Seluruh pembalap siap bertarung habis-habisan menuju garis finis!`,
      'high',
      true
    );
  }

  public async speak(text: string, excitement: ExcitementLevel = 'normal', priority = false): Promise<void> {
    if (!this.enabled || this.muted || !text.trim()) return;
    if (this.isSpeaking && !priority) return;

    const nowMs = Date.now();
    if (!priority && nowMs - this.lastSpokenAtMs < 4600) return;

    if (priority && this.isSpeaking) {
      this.stopSpeaking();
    }

    this.lastSpokenAtMs = nowMs;
    this.lastLine = text;
    this.isSpeaking = true;
    this.audio.beginVoiceDuck();
    this.emitStatus();

    const finishSpeech = () => {
      if (this.isSpeaking) {
        this.isSpeaking = false;
        this.audio.endVoiceDuck();
        this.emitStatus();
      }
    };

    const cacheKey = `${excitement}:${text}`;
    const cachedWav = this.clientWavCache.get(cacheKey);
    if (cachedWav && this.audio.isUnlocked()) {
      await this.audio.playWavBase64(cachedWav, finishSpeech);
      return;
    }

    if (this.geminiAvailable && this.audio.isUnlocked()) {
      try {
        this.inFlightAbort?.abort();
        this.inFlightAbort = new AbortController();
        const res = await fetch('/api/commentary/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, excitement }),
          signal: this.inFlightAbort.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { audioBase64?: string };
          if (data.audioBase64) {
            this.errorNote = undefined;
            if (this.clientWavCache.size >= 30) {
              const firstKey = this.clientWavCache.keys().next().value;
              if (firstKey) this.clientWavCache.delete(firstKey);
            }
            this.clientWavCache.set(cacheKey, data.audioBase64);
            await this.audio.playWavBase64(data.audioBase64, finishSpeech);
            return;
          }
        } else {
          const errPayload = (await res.json().catch(() => ({}))) as { available?: boolean; error?: string };
          if (errPayload.available === false) {
            this.geminiAvailable = false;
          }
          if (errPayload.error) {
            this.errorNote = errPayload.error;
          }
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') {
          finishSpeech();
          return;
        }
      }
    }

    this.speakViaBrowserSpeech(text, excitement, finishSpeech);
  }

  private speakViaBrowserSpeech(text: string, excitement: ExcitementLevel, onEnd: () => void): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onEnd();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const idVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('id')) ||
        voices.find((v) => /indones/i.test(v.name)) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en-gb')) ||
        voices[0];
      if (idVoice) {
        utter.voice = idVoice;
        utter.lang = idVoice.lang;
      } else {
        utter.lang = 'id-ID';
      }
      utter.rate = excitement === 'peak' ? 1.22 : excitement === 'high' ? 1.15 : 1.08;
      utter.pitch = excitement === 'peak' ? 1.12 : 1.02;
      utter.volume = this.voiceVolume;

      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        clearTimeout(safetyTimer);
        onEnd();
      };
      // Safety timer in case headless/muted browser fails to emit onend
      const safetyTimer = window.setTimeout(done, Math.max(2500, Math.min(9500, text.length * 75)));
      utter.onend = done;
      utter.onerror = done;
      window.speechSynthesis.speak(utter);
    } catch {
      onEnd();
    }
  }

  public dispose(): void {
    this.stopSpeaking();
  }
}
