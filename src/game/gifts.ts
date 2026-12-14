export interface GiftPreset {
  id: string;
  name: string;
  coins: number;
  powerPoints: number;
  boostDurationSec: number;
  emoji: string;
  accentHex: string;
}

export const TIKTOK_GIFT_PRESETS: GiftPreset[] = [
  {
    id: 'rose',
    name: 'Mawar',
    coins: 1,
    powerPoints: 15,
    boostDurationSec: 4.5,
    emoji: '🌹',
    accentHex: '#f43f5e',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    coins: 1,
    powerPoints: 15,
    boostDurationSec: 4.5,
    emoji: '🎵',
    accentHex: '#06b6d4',
  },
  {
    id: 'finger_heart',
    name: 'Finger Heart',
    coins: 5,
    powerPoints: 35,
    boostDurationSec: 6.0,
    emoji: '🫰',
    accentHex: '#ec4899',
  },
  {
    id: 'coffee',
    name: 'Kopi',
    coins: 10,
    powerPoints: 55,
    boostDurationSec: 7.0,
    emoji: '☕',
    accentHex: '#f59e0b',
  },
  {
    id: 'doughnut',
    name: 'Donat',
    coins: 30,
    powerPoints: 110,
    boostDurationSec: 9.0,
    emoji: '🍩',
    accentHex: '#fb923c',
  },
  {
    id: 'corgi',
    name: 'Corgi',
    coins: 299,
    powerPoints: 420,
    boostDurationSec: 12.0,
    emoji: '🐕',
    accentHex: '#eab308',
  },
  {
    id: 'galaxy',
    name: 'Galaxy',
    coins: 1000,
    powerPoints: 1150,
    boostDurationSec: 16.0,
    emoji: '🌌',
    accentHex: '#38bdf8',
  },
  {
    id: 'lion',
    name: 'Lion',
    coins: 29999,
    powerPoints: 6500,
    boostDurationSec: 25.0,
    emoji: '🦁',
    accentHex: '#facc15',
  },
];

export interface IncomingGiftEvent {
  eventId: string;
  username: string;
  nickname: string;
  avatarUrl?: string;
  giftName: string;
  giftEmoji: string;
  coins: number;
  repeatCount: number;
  powerPoints: number;
  boostDurationSec: number;
  accentHex: string;
  timestamp: number;
}

export function mapTikTokGiftToPower(params: {
  giftName: string;
  diamondCount: number;
  repeatCount: number;
}): {
  powerPoints: number;
  boostDurationSec: number;
  emoji: string;
  accentHex: string;
} {
  const count = Math.max(1, params.repeatCount);
  const coins = Math.max(1, params.diamondCount) * count;
  const lower = params.giftName.toLowerCase();

  const matched = TIKTOK_GIFT_PRESETS.find(
    (g) =>
      lower.includes(g.id) ||
      lower.includes(g.name.toLowerCase()) ||
      (lower.includes('rose') && g.id === 'rose') ||
      (lower.includes('donut') && g.id === 'doughnut')
  );

  if (matched) {
    return {
      powerPoints: Math.round(matched.powerPoints * count),
      boostDurationSec: Math.min(28, matched.boostDurationSec + Math.log2(count + 1) * 1.5),
      emoji: matched.emoji,
      accentHex: matched.accentHex,
    };
  }

  // Dynamic scaling for any custom TikTok Live gift
  const powerPoints = Math.round(12 * count + Math.pow(coins, 0.85) * 4);
  const boostDurationSec = Math.min(26, 4 + Math.log10(coins + 1) * 5.5);
  const emoji = coins >= 1000 ? '🚀' : coins >= 100 ? '🔥' : coins >= 20 ? '⚡' : '🎁';
  const accentHex = coins >= 1000 ? '#facc15' : coins >= 100 ? '#f97316' : '#38bdf8';

  return { powerPoints, boostDurationSec, emoji, accentHex };
}
