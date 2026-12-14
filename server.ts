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

// Module-scope Gemini TTS client (v1beta required for speechMetadata & speechConfig)
const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';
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
    model: 'gemini-3.8-flash-lite-tts',
  });
});

app.post('/api/commentary/speak', async (req, res) => {
  const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const excitement =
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

  const cacheKey = `${excitement}:${text}`;
  const cachedBase64 = ttsCache.get(cacheKey);
  if (cachedBase64) {
    res.json({
      audioBase64: cachedBase64,
      mimeType: 'audio/wav',
      cached: true,
    });
    return;
  }

  const stylePrompt =
    excitement === 'peak'
      ? 'Explosive, breathless live MotoGP television race commentator screaming with peak excitement over roaring motorcycles in Indonesian'
      : excitement === 'high'
        ? 'Energetic, fast-paced live MotoGP broadcast commentator calling an overtake battle in Indonesian'
        : 'Authoritative, passionate live MotoGP television race commentator delivering race updates in Indonesian';

  try {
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
      res.status(502).json({ error: 'Respons audio dari Gemini TTS kosong.' });
      return;
    }

    if (ttsCache.size >= MAX_TTS_CACHE) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, base64Audio);

    res.json({
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
      cached: false,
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
