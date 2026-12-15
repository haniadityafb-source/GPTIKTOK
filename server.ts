import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';
import { GoogleGenAI } from '@google/genai';
import { mapTikTokGiftToPower, IncomingGiftEvent } from './src/game/gifts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

interface TikTokStatusPayload {
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  username: string;
  roomId?: string;
  viewerCount: number;
  message?: string;
}

const app = express();
app.use(express.json());

// Module-scope Gemini clients (TTS uses v1beta for speechMetadata & speechConfig)
const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';
const textAi = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;
const ttsAi = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ttsCache = new Map<string, string>();
const MAX_TTS_CACHE = 40;

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

let activeConnection: TikTokLiveConnection | null = null;
let currentStatus: TikTokStatusPayload = {
  status: 'disconnected',
  username: '',
  viewerCount: 0,
};

// Track streak counts so giftType === 1 never double-counts at repeatEnd
const streakCounts = new Map<string, number>();

function broadcastWS(type: string, payload: unknown): void {
  const frame = JSON.stringify({ type, payload });
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(frame);
    }
  });
}

function updateAndBroadcastStatus(next: Partial<TikTokStatusPayload>): void {
  currentStatus = { ...currentStatus, ...next };
  broadcastWS('tiktok:status', currentStatus);
}

async function disconnectActiveTikTok(): Promise<void> {
  if (activeConnection) {
    try {
      await activeConnection.disconnect();
    } catch {
      // ignore disconnect errors
    }
    activeConnection = null;
  }
  streakCounts.clear();
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'tiktok:status', payload: currentStatus }));
});

app.get('/api/tiktok/status', (_req, res) => {
  res.json(currentStatus);
});

app.post('/api/tiktok/connect', async (req, res) => {
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
  const cleanUsername = rawUsername.replace(/^@/, '').trim();

  if (!cleanUsername || cleanUsername.length < 2 || /\s/.test(cleanUsername)) {
    res.status(400).json({ error: 'Username TikTok tidak valid. Contoh: @namapengguna' });
    return;
  }

  await disconnectActiveTikTok();
  updateAndBroadcastStatus({
    status: 'connecting',
    username: cleanUsername,
    viewerCount: 0,
    message: `Menghubungkan ke Live @${cleanUsername}...`,
  });

  try {
    const conn = new TikTokLiveConnection(cleanUsername, {
      enableExtendedGiftInfo: true,
      processInitialData: false,
      fetchRoomInfoOnConnect: true,
    });
    activeConnection = conn;

    conn.on(ControlEvent.CONNECTED, (state) => {
      if (activeConnection !== conn) return;
      updateAndBroadcastStatus({
        status: 'connected',
        username: cleanUsername,
        roomId: state.roomId ? String(state.roomId) : undefined,
        message: `Terhubung ke Live @${cleanUsername}`,
      });
    });

    conn.on(ControlEvent.DISCONNECTED, () => {
      if (activeConnection !== conn) return;
      updateAndBroadcastStatus({
        status: 'disconnected',
        message: `Koneksi Live @${cleanUsername} terputus`,
      });
    });

    conn.on(ControlEvent.ERROR, (err: unknown) => {
      if (activeConnection !== conn) return;
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn('[TikTokLive] Stream error:', errMsg);
    });

    conn.on(WebcastEvent.ROOM_USER, (data) => {
      if (activeConnection !== conn) return;
      const count = Number(data?.total ?? 0);
      if (Number.isFinite(count) && count >= 0) {
        updateAndBroadcastStatus({ viewerCount: count });
      }
    });

    conn.on(WebcastEvent.GIFT, (data) => {
      if (activeConnection !== conn) return;
      const userId = data.user?.id ? String(data.user.id) : '';
      const uniqueId = data.user?.displayId || userId || 'viewer';
      const nickname = data.user?.nickname || `@${uniqueId}`;
      const avatarUrl = data.user?.avatarThumb?.urlList?.[0];
      const extInfo = data.extendedGiftInfo as { name?: string; diamond_count?: number; type?: number } | undefined;
      const giftType = data.gift?.type ?? extInfo?.type ?? 0;
      const giftName = data.gift?.name || extInfo?.name || `Gift #${data.giftId}`;
      const diamondCount = Math.max(1, Number(data.gift?.diamondCount ?? extInfo?.diamond_count ?? 1));
      const repeatCount = Math.max(1, Number(data.repeatCount ?? 1));
      const groupId = String(data.groupId ?? data.giftId ?? '0');
      const streakKey = `${uniqueId}:${data.giftId}:${groupId}`;

      let deltaCount = repeatCount;
      if (giftType === 1) {
        const prev = streakCounts.get(streakKey) ?? 0;
        deltaCount = Math.max(0, repeatCount - prev);
        if (data.repeatEnd) {
          streakCounts.delete(streakKey);
        } else {
          streakCounts.set(streakKey, repeatCount);
        }
        if (deltaCount === 0) return;
      }

      const mapped = mapTikTokGiftToPower({
        giftName,
        diamondCount,
        repeatCount: deltaCount,
      });

      const event: IncomingGiftEvent = {
        eventId: `tt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        username: uniqueId,
        nickname,
        avatarUrl,
        giftName,
        giftEmoji: mapped.emoji,
        coins: diamondCount * deltaCount,
        repeatCount: deltaCount,
        powerPoints: mapped.powerPoints,
        boostDurationSec: mapped.boostDurationSec,
        accentHex: mapped.accentHex,
        timestamp: Date.now(),
      };

      broadcastWS('tiktok:gift', event);
    });

    const state = await conn.connect();
    if (activeConnection === conn) {
      updateAndBroadcastStatus({
        status: 'connected',
        username: cleanUsername,
        roomId: state.roomId ? String(state.roomId) : undefined,
        message: `Live aktif @${cleanUsername}`,
      });
    }
    res.json({ ok: true, status: currentStatus });
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const friendly =
      /offline|not live|UserOfflineError/i.test(rawMsg)
        ? `Akun @${cleanUsername} sedang tidak Live saat ini.`
        : `Gagal terhubung ke @${cleanUsername}: ${rawMsg}`;
    await disconnectActiveTikTok();
    updateAndBroadcastStatus({
      status: 'error',
      username: cleanUsername,
      message: friendly,
    });
    res.status(200).json({ ok: false, status: currentStatus, error: friendly });
  }
});

app.post('/api/tiktok/disconnect', async (_req, res) => {
  await disconnectActiveTikTok();
  updateAndBroadcastStatus({
    status: 'disconnected',
    viewerCount: 0,
    message: 'Koneksi TikTok Live diputus.',
  });
  res.json({ ok: true, status: currentStatus });
});

app.post('/api/tiktok/test-gift', (req, res) => {
  const rawUser = typeof req.body?.username === 'string' ? req.body.username : 'penonton_vip';
  const cleanUser = rawUser.replace(/^@/, '').trim() || 'penonton_vip';
  const giftName = typeof req.body?.giftName === 'string' ? req.body.giftName : 'Mawar';
  const diamondCount = Math.max(1, Number(req.body?.coins ?? 1));
  const repeatCount = Math.max(1, Number(req.body?.repeatCount ?? 1));

  const mapped = mapTikTokGiftToPower({ giftName, diamondCount, repeatCount });
  const event: IncomingGiftEvent = {
    eventId: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    username: cleanUser,
    nickname: `@${cleanUser}`,
    giftName,
    giftEmoji: mapped.emoji,
    coins: diamondCount * repeatCount,
    repeatCount,
    powerPoints: mapped.powerPoints,
    boostDurationSec: mapped.boostDurationSec,
    accentHex: mapped.accentHex,
    timestamp: Date.now(),
  };

  broadcastWS('tiktok:gift', event);
  res.json({ ok: true, event });
});

app.get('/api/commentary/status', (_req, res) => {
  res.json({
    geminiTtsAvailable: Boolean(ttsAi),
    geminiAiCommentatorAvailable: Boolean(textAi && ttsAi),
    textModel: 'gemini-4-hydrogen',
    model: 'gemini-3.8-flash-lite-tts',
  });
});

async function synthesizeTtsWav(
  text: string,
  excitement: 'normal' | 'high' | 'peak'
): Promise<{ audioBase64: string; cached: boolean }> {
  if (!ttsAi) {
    throw new Error('GEMINI_API_KEY tidak tersedia untuk Gemini HD Voice.');
  }

  const cacheKey = `${excitement}:${text}`;
  const cachedBase64 = ttsCache.get(cacheKey);
  if (cachedBase64) {
    return { audioBase64: cachedBase64, cached: true };
  }

  const stylePrompt =
    excitement === 'peak'
      ? 'Explosive, breathless live MotoGP world feed television commentator screaming with peak excitement over roaring motorcycles in Indonesian'
      : excitement === 'high'
        ? 'Energetic, fast-paced live MotoGP broadcast commentator calling an intense braking overtake duel in Indonesian'
        : 'Authoritative, passionate live MotoGP television race commentator delivering telemetry and track updates in Indonesian';

  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text,
            speechMetadata: {
              style: stylePrompt,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Fenrir' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('Respons audio dari Gemini TTS kosong.');
  }

  if (ttsCache.size >= MAX_TTS_CACHE) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(cacheKey, base64Audio);

  return { audioBase64: base64Audio, cached: false };
}

app.post('/api/commentary/speak', async (req, res) => {
  const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const excitement: 'normal' | 'high' | 'peak' =
    req.body?.excitement === 'peak' || req.body?.excitement === 'high'
      ? req.body.excitement
      : 'normal';

  if (!rawText) {
    res.status(400).json({ error: 'Teks komentar kosong.' });
    return;
  }

  const text = rawText.slice(0, 280);
  if (!ttsAi) {
    res.status(503).json({
      available: false,
      error: 'GEMINI_API_KEY tidak tersedia untuk Gemini HD Voice.',
    });
    return;
  }

  try {
    const { audioBase64, cached } = await synthesizeTtsWav(text, excitement);
    res.json({
      audioBase64,
      mimeType: 'audio/wav',
      cached,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const statusMatch = message.match(/\b(400|403|404|429|500|503)\b/);
    const httpCode = statusMatch ? Number(statusMatch[1]) : 500;
    res.status(httpCode).json({ error: message });
  }
});

app.post('/api/commentary/generate', async (req, res) => {
  if (!textAi || !ttsAi) {
    res.status(503).json({
      available: false,
      error: 'GEMINI_API_KEY tidak tersedia untuk AI Komentator MotoGP.',
    });
    return;
  }

  const eventType = typeof req.body?.eventType === 'string' ? req.body.eventType : 'telemetry';
  const circuitName = typeof req.body?.circuitName === 'string' ? req.body.circuitName.slice(0, 80) : 'Sirkuit MotoGP';
  const lap = Math.max(1, Number(req.body?.lap ?? 1));
  const totalLaps = Math.max(1, Number(req.body?.totalLaps ?? 4));
  const leaderName = typeof req.body?.leaderName === 'string' ? req.body.leaderName.slice(0, 48) : 'Pemimpin balapan';
  const bikeNumber = Number.isFinite(Number(req.body?.bikeNumber)) ? Number(req.body.bikeNumber) : 63;
  const teamName = typeof req.body?.teamName === 'string' ? req.body.teamName.slice(0, 64) : '';
  const modelName = typeof req.body?.modelName === 'string' ? req.body.modelName.slice(0, 48) : '';
  const speedKmh = Math.max(0, Math.round(Number(req.body?.speedKmh ?? 0)));
  const leanDegrees = Math.max(0, Math.round(Number(req.body?.leanDegrees ?? 0)));
  const gapSec = Number.isFinite(Number(req.body?.gapSec)) ? Number(req.body.gapSec) : 0;
  const passedName = typeof req.body?.passedName === 'string' ? req.body.passedName.slice(0, 48) : '';
  const newRank = Number.isFinite(Number(req.body?.newRank)) ? Number(req.body.newRank) : 1;
  const giftName = typeof req.body?.giftName === 'string' ? req.body.giftName.slice(0, 40) : '';
  const giftSender = typeof req.body?.giftSender === 'string' ? req.body.giftSender.slice(0, 48) : '';
  const winnerPoints = Number.isFinite(Number(req.body?.winnerPoints)) ? Number(req.body.winnerPoints) : 0;
  const excitement: 'normal' | 'high' | 'peak' =
    req.body?.excitement === 'peak' || req.body?.excitement === 'high'
      ? req.body.excitement
      : 'normal';

  const telemetryLines = [
    `Event: ${eventType}`,
    `Sirkuit: ${circuitName}`,
    `Lap: ${lap} dari ${totalLaps}`,
    `Pembalap fokus/leader: ${leaderName} (#${bikeNumber}, ${teamName} ${modelName})`,
    speedKmh > 0 ? `Kecepatan: ${speedKmh} km/jam` : '',
    leanDegrees > 0 ? `Sudut kemiringan: ${leanDegrees} derajat` : '',
    gapSec > 0 ? `Gap dengan P2: ${gapSec.toFixed(2)} detik` : '',
    passedName ? `Pembalap yang disalip: ${passedName}, kini posisi P${newRank}` : '',
    giftName ? `Gift penonton: ${giftName} dari ${giftSender}` : '',
    winnerPoints > 0 ? `Poin juara: ${winnerPoints}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const genResponse = await textAi.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Buat 1 hingga 2 kalimat pendek komentar siaran langsung TV MotoGP berdasarkan data telemetri berikut:\n${telemetryLines}`,
      config: {
        systemInstruction:
          'Kamu adalah komentator TV siaran langsung MotoGP dunia berbahasa Indonesia yang sangat ekspresif, tajam, dan autentik. Gunakan istilah balap nyata seperlunya seperti late braking, apex, slipstream, holeshot, corner speed, atau out-in-out. Jawab HANYA dengan 1-2 kalimat komentar langsung (maksimal 220 karakter), tanpa tanda kutip, tanpa emoji, tanpa markdown.',
      },
    });

    const generatedText = (genResponse.text ?? '')
      .replace(/^["'`]+|["'`]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 240);

    if (!generatedText) {
      res.status(502).json({ error: 'Respons teks komentar dari Gemini kosong.' });
      return;
    }

    const { audioBase64, cached } = await synthesizeTtsWav(generatedText, excitement);
    res.json({
      text: generatedText,
      audioBase64,
      mimeType: 'audio/wav',
      cached,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const statusMatch = message.match(/\b(400|403|404|429|500|503)\b/);
    const httpCode = statusMatch ? Number(statusMatch[1]) : 500;
    res.status(httpCode).json({ error: message });
  }
});

async function startServer(): Promise<void> {
  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`MotoGP Live Gift Race server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
