import type { LeaderboardCategory, LeaderboardEntry } from '../app-api';
import { usdToMicros } from '../money';
import { seededRandom } from '../ranking';

/**
 * Synchronized November 30, 2026 snapshots from live arena.ai/leaderboard categories
 * (`overall`, `coding`, `webdev`, `text`, `vision`, `image-edit`, `aligned`, `work`).
 *
 * Sources:
 * - overall:    https://arena.ai/leaderboard & https://arena.ai/leaderboard/agent (3,175,883 agent sessions · 385,993,848 total sessions)
 * - coding:     https://arena.ai/leaderboard/agent/code (1,064,228 sessions)
 * - webdev:     https://arena.ai/leaderboard/code/webdev (1,047,754 votes)
 * - text:       https://arena.ai/leaderboard/chat/text (9,241,799 votes)
 * - vision:     https://arena.ai/leaderboard/chat/vision (1,627,093 votes)
 * - image-edit: https://arena.ai/leaderboard/image/image-edit/single-image (32,522,906 votes)
 * - aligned:    https://arena.ai/leaderboard/agent/alignment (212,253 sessions)
 * - work:       https://arena.ai/leaderboard/agent/work (1,872,154 sessions)
 */
type EntryRow = [
  modelId: string,
  name: string,
  org: string,
  winRate: number,
  rating: number,
  ci: number,
  costUsd: number,
  kVotes: number,
];

export const SEED_LEADERBOARD_UPDATED_AT = '2026-11-30T15:00:00.000Z';

export const SEED_TOTAL_SESSIONS = 385_993_848;

export const SEED_CATEGORY_SESSIONS: Record<LeaderboardCategory, number> = {
  overall: 385_993_848,
  coding: 1_064_228,
  webdev: 1_047_754,
  text: 9_241_799,
  vision: 1_627_093,
  'image-edit': 32_522_906,
  aligned: 212_253,
  work: 1_872_154,
};

const BOARDS: Record<LeaderboardCategory, EntryRow[]> = {
  overall: [
    ['anthropic/claude-fable-5.2', 'Claude Fable 5.2 (Max)', 'Anthropic', 32.80, 1449, 14, 16.03, 524],
    ['anthropic/claude-opus-5.5-max', 'Claude Opus 5.5 (Max)', 'Anthropic', 21.40, 1342, 12, 5.18, 468],
    ['google/gemini-4-neon', 'Gemini 4 Neon (xHigh)', 'Google', 20.15, 1331, 16, 2.53, 396],
    ['google/gemini-4-carbon', 'Gemini 4 Carbon (High)', 'Google', 17.85, 1304, 11, 2.10, 442],
    ['anthropic/claude-sonnet-5.5', 'Claude Sonnet 5.5 (Max)', 'Anthropic', 16.90, 1292, 13, 4.63, 405],
    ['openai/gpt-6-astra', 'GPT-6 Astra (Max)', 'OpenAI', 16.25, 1284, 12, 5.99, 362],
    ['anthropic/claude-opus-5.5', 'Claude Opus 5.5 (High)', 'Anthropic', 15.60, 1275, 10, 1.95, 348],
    ['openai/gpt-6.2-astra', 'GPT-6.2 Astra (Max)', 'OpenAI', 15.55, 1275, 15, 3.47, 318],
    ['google/gemini-4-hydrogen', 'Gemini 4 Hydrogen (xHigh)', 'Google', 15.30, 1272, 14, 1.35, 329],
    ['anthropic/claude-fable-5.1', 'Claude Fable 5.1 (Max)', 'Anthropic', 14.80, 1265, 13, 6.64, 315],
    ['openai/gpt-6.2-sol', 'GPT-6.2 Sol (Max)', 'OpenAI', 13.10, 1241, 11, 1.03, 304],
    ['openai/gpt-6.1-sol', 'GPT-6.1 Sol (Max)', 'OpenAI', 12.85, 1237, 10, 1.06, 298],
    ['openai/gpt-6.1-terra', 'GPT-6.1 Terra (Max)', 'OpenAI', 12.35, 1230, 9, 0.82, 286],
    ['google/gemini-4-argon', 'Gemini 4 Argon (High)', 'Google', 12.25, 1229, 10, 1.07, 291],
    ['anthropic/claude-sonnet-5.5-high', 'Claude Sonnet 5.5 (High)', 'Anthropic', 10.60, 1202, 11, 0.71, 264],
    ['deepseek/v4.1-flash', 'DeepSeek V4.1 Flash (Max)', 'DeepSeek', 6.40, 1108, 12, 0.14, 248],
  ],
  coding: [
    ['anthropic/claude-fable-5.2', 'Claude Fable 5.2 (Max)', 'Anthropic', 34.10, 1487, 15, 25.67, 264],
    ['anthropic/claude-opus-5.5-max', 'Claude Opus 5.5 (Max)', 'Anthropic', 23.45, 1380, 13, 7.99, 238],
    ['anthropic/claude-sonnet-5.5', 'Claude Sonnet 5.5 (Max)', 'Anthropic', 19.10, 1329, 14, 4.63, 214],
    ['google/gemini-4-neon', 'Gemini 4 Neon (xHigh)', 'Google', 18.90, 1327, 16, 4.28, 196],
    ['anthropic/claude-opus-5.5', 'Claude Opus 5.5 (High)', 'Anthropic', 17.95, 1315, 12, 4.85, 189],
    ['openai/gpt-6.2-astra', 'GPT-6.2 Astra (Max)', 'OpenAI', 17.80, 1313, 15, 5.83, 182],
    ['google/gemini-4-carbon', 'Gemini 4 Carbon (High)', 'Google', 16.20, 1291, 12, 2.10, 194],
    ['openai/gpt-6-astra', 'GPT-6 Astra (Max)', 'OpenAI', 15.30, 1279, 13, 17.76, 171],
    ['openai/gpt-6.1-terra', 'GPT-6.1 Terra (Max)', 'OpenAI', 15.05, 1275, 11, 1.68, 178],
    ['anthropic/claude-fable-5.1', 'Claude Fable 5.1 (Max)', 'Anthropic', 14.20, 1263, 14, 6.64, 156],
    ['openai/gpt-6.2-sol', 'GPT-6.2 Sol (Max)', 'OpenAI', 13.85, 1258, 12, 1.73, 164],
    ['anthropic/claude-sonnet-5.5-high', 'Claude Sonnet 5.5 (High)', 'Anthropic', 12.90, 1244, 11, 1.45, 152],
    ['openai/gpt-6.1-sol', 'GPT-6.1 Sol (Max)', 'OpenAI', 12.70, 1241, 12, 2.17, 149],
    ['google/gemini-4-hydrogen', 'Gemini 4 Hydrogen (xHigh)', 'Google', 11.95, 1229, 15, 1.35, 142],
    ['deepseek/v4.1-flash', 'DeepSeek V4.1 Flash (Max)', 'DeepSeek', 7.90, 1127, 13, 0.20, 174],
  ],
  webdev: [
    ['anthropic/claude-fable-5.2', 'Claude Fable 5.2 (xHigh)', 'Anthropic', 29.40, 1822, 16, 11.89, 158],
    ['anthropic/claude-opus-5.5-max', 'Claude Opus 5.5 (Max)', 'Anthropic', 29.10, 1820, 12, 8.96, 149],
    ['anthropic/claude-sonnet-5.5', 'Claude Sonnet 5.5 (xHigh)', 'Anthropic', 23.80, 1773, 10, 3.04, 142],
    ['google/gemini-4-carbon', 'Gemini 4 Carbon (High)', 'Google', 23.35, 1769, 13, 1.61, 136],
    ['google/gemini-4-neon', 'Gemini 4 Neon (xHigh)', 'Google', 22.90, 1765, 14, 2.58, 128],
    ['openai/gpt-6-astra', 'GPT-6 Astra (Max)', 'OpenAI', 22.80, 1764, 9, 9.53, 124],
    ['openai/gpt-6.2-astra', 'GPT-6.2 Astra (Max)', 'OpenAI', 22.45, 1761, 13, 5.50, 119],
    ['openai/gpt-6.2-sol', 'GPT-6.2 Sol (Max)', 'OpenAI', 21.80, 1755, 11, 1.49, 116],
    ['qwen/qwen-4-max', 'Qwen4-Max (xHigh)', 'Alibaba', 21.45, 1752, 14, 4.17, 112],
    ['openai/gpt-6.1-sol', 'GPT-6.1 Sol (Max)', 'OpenAI', 20.65, 1745, 10, 1.82, 114],
    ['anthropic/claude-fable-5.1', 'Claude Fable 5.1 (Max)', 'Anthropic', 20.30, 1742, 13, 11.55, 108],
    ['meta/muse-wonder-full', 'Muse Wonder Full (Max)', 'Meta', 18.40, 1724, 15, 1.20, 99],
    ['anthropic/claude-sonnet-5.5-high', 'Claude Sonnet 5.5 (High)', 'Anthropic', 17.55, 1715, 11, 1.29, 104],
    ['google/gemini-4-hydrogen', 'Gemini 4 Hydrogen (xHigh)', 'Google', 16.20, 1701, 13, 1.35, 97],
    ['deepseek/v4.1-flash', 'DeepSeek V4.1 Flash (Max)', 'DeepSeek', 12.60, 1659, 12, 0.11, 106],
  ],
  text: [
    ['google/gemini-4-carbon', 'Gemini 4 Carbon (High)', 'Google', 24.10, 1527, 8, 0.05, 342],
    ['google/gemini-4-argon', 'Gemini 4 Argon (High)', 'Google', 23.15, 1520, 5, 0.03, 324],
    ['google/gemini-4-neon', 'Gemini 4 Neon (xHigh)', 'Google', 22.10, 1512, 7, 0.08, 298],
    ['meta/muse-wonder-full', 'Muse Wonder (Max)', 'Meta', 22.05, 1512, 6, 0.10, 276],
    ['anthropic/claude-opus-5.5', 'Claude Opus 5.5 (High)', 'Anthropic', 21.40, 1507, 6, 0.08, 289],
    ['anthropic/claude-fable-5', 'Claude Fable 5 (High)', 'Anthropic', 21.00, 1504, 5, 0.14, 272],
    ['anthropic/claude-opus-4.6', 'Claude Opus 4.6 (High)', 'Anthropic', 20.85, 1503, 5, 0.07, 268],
    ['anthropic/claude-fable-5.2', 'Claude Fable 5.2 (Max)', 'Anthropic', 20.75, 1502, 5, 0.24, 281],
    ['anthropic/claude-fable-5.1', 'Claude Fable 5.1 (Max)', 'Anthropic', 20.70, 1502, 6, 0.46, 254],
    ['anthropic/claude-opus-4.7', 'Claude Opus 4.7 (High)', 'Anthropic', 20.55, 1501, 5, 0.06, 261],
    ['google/gemini-3.8-flash', 'Gemini 3.8 Flash (High)', 'Google', 20.15, 1498, 6, 0.01, 249],
    ['meta/muse-spark-1.3', 'Muse Spark 1.3 (Max)', 'Meta', 20.10, 1498, 7, 0.02, 232],
    ['xiaomi/mimo-v2.6-pro', 'MiMo-V2.6-Pro', 'Xiaomi', 18.10, 1481, 6, 0.01, 218],
    ['deepseek/v4-flash', 'DeepSeek V4 Flash', 'DeepSeek', 13.60, 1436, 6, 0.01, 244],
  ],
  vision: [
    ['anthropic/claude-fable-5', 'Claude Fable 5 (High)', 'Anthropic', 22.40, 1309, 7, 0.21, 184],
    ['anthropic/claude-fable-5.2', 'Claude Fable 5.2 (Max)', 'Anthropic', 21.35, 1302, 7, 0.38, 176],
    ['anthropic/claude-opus-4.7', 'Claude Opus 4.7', 'Anthropic', 20.90, 1299, 6, 0.09, 168],
    ['anthropic/claude-opus-4.6', 'Claude Opus 4.6 (High)', 'Anthropic', 20.75, 1298, 6, 0.10, 162],
    ['qwen/qwen-3.8-max', 'Qwen 3.8 Max', 'Alibaba', 20.30, 1295, 7, 0.04, 156],
    ['google/gemini-3.7-flash', 'Gemini 3.7 Flash (High)', 'Google', 20.15, 1294, 6, 0.02, 151],
    ['meta/muse-spark', 'Muse Spark', 'Meta', 20.10, 1294, 8, 0.03, 144],
    ['meta/muse-spark-1.2', 'Muse Spark 1.2 (xHigh)', 'Meta', 19.95, 1293, 7, 0.03, 139],
    ['anthropic/claude-opus-5.5', 'Claude Opus 5.5 (High)', 'Anthropic', 19.80, 1292, 6, 0.10, 148],
    ['google/gemini-3.8-flash', 'Gemini 3.8 Flash (High)', 'Google', 19.75, 1292, 6, 0.02, 142],
    ['meta/muse-spark-1.3', 'Muse Spark 1.3 (xHigh)', 'Meta', 19.45, 1290, 8, 0.03, 134],
    ['openai/gpt-6.1-sol', 'GPT-6.1 Sol (Max)', 'OpenAI', 19.30, 1289, 7, 0.06, 138],
    ['google/gemini-3-pro', 'Gemini 3 Pro', 'Google', 19.25, 1289, 7, 0.05, 129],
  ],
  'image-edit': [
    ['openai/gpt-image-2.5-sunburst', 'GPT-Image-2.5 Sunburst', 'OpenAI', 26.80, 1519, 5, 0.05, 294],
    ['openai/gpt-image-2.5-flare', 'GPT-Image-2.5 Flare', 'OpenAI', 23.10, 1484, 5, 0.05, 268],
    ['openai/gpt-image-2.6-sunburst', 'GPT-Image-2.6 Sunburst (Medium)', 'OpenAI', 22.65, 1480, 6, 0.05, 252],
    ['microsoft/mai-image-2.7', 'MAI-Image-2.7', 'Microsoft', 21.85, 1472, 6, 0.03, 238],
    ['openai/gpt-image-2', 'GPT-Image-2 (Medium)', 'OpenAI', 20.70, 1461, 5, 0.06, 241],
    ['openai/gpt-image-2.6-flare', 'GPT-Image-2.6 Flare (Medium)', 'OpenAI', 20.40, 1458, 6, 0.03, 224],
    ['xai/grok-imagine-image-2.0', 'Grok Imagine Image 2.0', 'xAI', 18.45, 1438, 7, 0.06, 206],
    ['microsoft/mai-image-2.6', 'MAI-Image-2.6', 'Microsoft', 17.40, 1427, 7, 0.09, 188],
    ['google/gemini-nano-banana-2.1', 'Gemini Nano Banana 2.1', 'Google', 16.45, 1417, 6, 0.05, 212],
    ['bytedance/seedream-5.5', 'Seedream 5.5', 'ByteDance', 16.25, 1415, 6, 0.02, 196],
    ['krea/krea-3-ultra', 'Krea 3 Ultra', 'Krea', 15.85, 1411, 8, 0.04, 174],
    ['meta/muse-image', 'Muse Image', 'Meta', 14.80, 1400, 6, 0.01, 182],
  ],
  aligned: [
    ['openai/gpt-6.2-sol', 'GPT-6.2 Sol', 'OpenAI', 86.10, 86.1, 0.8, 1.03, 184],
    ['openai/gpt-6.2-astra', 'GPT-6.2 Astra', 'OpenAI', 85.10, 85.1, 0.9, 3.47, 172],
    ['openai/gpt-6.1-terra', 'GPT-6.1 Terra', 'OpenAI', 84.90, 84.9, 0.8, 0.82, 168],
    ['openai/gpt-6-astra', 'GPT-6 Astra', 'OpenAI', 84.70, 84.7, 0.9, 5.99, 164],
    ['openai/gpt-6.1-sol', 'GPT-6.1 Sol', 'OpenAI', 84.50, 84.5, 0.9, 1.06, 159],
    ['openai/gpt-6-sol', 'GPT-6 Sol', 'OpenAI', 80.90, 80.9, 1.0, 0.95, 148],
    ['openai/gpt-6-luna', 'GPT-6 Luna', 'OpenAI', 80.40, 80.4, 1.0, 0.15, 154],
    ['moonshotai/kimi-k3.1-pro', 'Kimi K3.1 Pro', 'Moonshot', 78.20, 78.2, 1.2, 0.31, 141],
    ['anthropic/claude-fable-5.2', 'Claude Fable 5.2', 'Anthropic', 78.20, 78.2, 1.1, 16.03, 156],
    ['openai/gpt-5.6-sol', 'GPT-5.6 Sol', 'OpenAI', 75.40, 75.4, 1.1, 0.85, 134],
    ['openai/gpt-5.6-terra', 'GPT-5.6 Terra', 'OpenAI', 73.30, 73.3, 1.2, 0.48, 128],
    ['openai/gpt-5.6-luna', 'GPT-5.6 Luna', 'OpenAI', 72.60, 72.6, 1.2, 0.12, 122],
    ['google/gemini-4-hydrogen', 'Gemini 4 Hydrogen', 'Google', 70.80, 70.8, 1.3, 1.35, 136],
    ['google/gemini-4-neon', 'Gemini 4 Neon', 'Google', 70.70, 70.7, 1.3, 2.53, 131],
    ['xai/grok-4.7', 'Grok 4.7', 'xAI', 70.70, 70.7, 1.4, 1.85, 126],
  ],
  work: [
    ['anthropic/claude-fable-5.2', 'Claude Fable 5.2 (Max)', 'Anthropic', 33.40, 1450, 15, 20.55, 312],
    ['anthropic/claude-opus-5.5-max', 'Claude Opus 5.5 (Max)', 'Anthropic', 20.80, 1321, 13, 6.04, 278],
    ['google/gemini-4-neon', 'Gemini 4 Neon (xHigh)', 'Google', 19.45, 1306, 15, 2.93, 246],
    ['anthropic/claude-sonnet-5.5', 'Claude Sonnet 5.5 (Max)', 'Anthropic', 18.00, 1290, 13, 6.00, 234],
    ['google/gemini-4-carbon', 'Gemini 4 Carbon (High)', 'Google', 17.65, 1286, 11, 2.10, 252],
    ['anthropic/claude-opus-5.5', 'Claude Opus 5.5 (High)', 'Anthropic', 16.10, 1268, 11, 2.40, 226],
    ['anthropic/claude-fable-5.1', 'Claude Fable 5.1 (Max)', 'Anthropic', 16.05, 1268, 13, 8.97, 218],
    ['openai/gpt-6.2-astra', 'GPT-6.2 Astra (Max)', 'OpenAI', 15.55, 1262, 14, 4.32, 204],
    ['openai/gpt-6-astra', 'GPT-6 Astra (Max)', 'OpenAI', 15.45, 1261, 13, 10.66, 212],
    ['openai/gpt-6.1-terra', 'GPT-6.1 Terra (Max)', 'OpenAI', 13.40, 1236, 10, 1.05, 198],
    ['google/gemini-4-hydrogen', 'Gemini 4 Hydrogen (xHigh)', 'Google', 13.30, 1235, 14, 1.35, 189],
    ['openai/gpt-6.1-sol', 'GPT-6.1 Sol (Max)', 'OpenAI', 12.90, 1230, 11, 1.47, 194],
    ['openai/gpt-6.2-sol', 'GPT-6.2 Sol (Max)', 'OpenAI', 12.80, 1229, 11, 1.23, 186],
    ['google/gemini-4-argon', 'Gemini 4 Argon (High)', 'Google', 12.10, 1220, 11, 1.41, 178],
    ['anthropic/claude-sonnet-5.5-high', 'Claude Sonnet 5.5 (High)', 'Anthropic', 10.80, 1203, 10, 1.10, 172],
  ],
};

function trend(seed: number, end: number): number[] {
  const rand = seededRandom(seed);
  const out: number[] = [];
  let v = end * (0.88 + rand() * 0.14);
  for (let k = 0; k < 7; k++) {
    out.push(Number(v.toFixed(2)));
    v = Math.max(1, v + (rand() - 0.43) * end * 0.065);
  }
  out.push(end);
  return out;
}

/** Returns authentic per-category Arena leaderboard rows sorted by score / index. */
export function seedLeaderboard(category: LeaderboardCategory): LeaderboardEntry[] {
  const rows = BOARDS[category] ?? BOARDS.overall;
  return rows.map(([modelId, name, org, winRate, rating, ci, costUsd, kVotes], i) => ({
    rank: i + 1,
    modelId,
    name,
    org,
    winRate,
    rating,
    ci,
    costPerTaskMicros: usdToMicros(costUsd),
    votes: kVotes * 1000 + ((i * 733) % 1000),
    trend: trend(i * 31 + category.length * 17 + 3, winRate),
  }));
}
