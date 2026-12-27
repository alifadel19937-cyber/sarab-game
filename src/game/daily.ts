import type { DailyChallengeDef, DailyState, SavedData } from './types';

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayKey(date = new Date()): string {
  const prev = new Date(date.getTime());
  prev.setDate(prev.getDate() - 1);
  return getTodayKey(prev);
}

export function getTimeUntilReset(date = new Date()): string {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0);
  const diffMs = Math.max(0, next.getTime() - date.getTime());
  const hours = Math.floor(diffMs / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  return `${hours} س ${mins} د`;
}

export const DAILY_FULL_BONUS = 100;

interface ChallengeTemplate {
  key: string;
  metric: DailyChallengeDef['metric'];
  mode: DailyChallengeDef['mode'];
  targets: number[];
  rewards: number[];
  formatTitle: (target: number) => string;
}

const TEMPLATES: ChallengeTemplate[] = [
  {
    key: 'dist_single',
    metric: 'distance',
    mode: 'single',
    targets: [350, 500, 700, 900],
    rewards: [30, 40, 55, 70],
    formatTitle: (t) => `اقطع ${t} م في جولة واحدة`,
  },
  {
    key: 'lantern_single',
    metric: 'lanterns',
    mode: 'single',
    targets: [18, 28, 40],
    rewards: [30, 45, 60],
    formatTitle: (t) => `اجمع ${t} فانوساً في جولة واحدة`,
  },
  {
    key: 'lantern_total',
    metric: 'lanterns',
    mode: 'dailyTotal',
    targets: [45, 75, 110],
    rewards: [35, 50, 65],
    formatTitle: (t) => `اجمع ${t} فانوساً اليوم`,
  },
  {
    key: 'flips_single',
    metric: 'flips',
    mode: 'single',
    targets: [2, 4, 6],
    rewards: [35, 50, 65],
    formatTitle: (t) => `نفّذ ${t} شقلبات في جولة واحدة`,
  },
  {
    key: 'rings_daily',
    metric: 'rings',
    mode: 'dailyTotal',
    targets: [4, 7, 10],
    rewards: [35, 45, 60],
    formatTitle: (t) => `اعبر ${t} حلقات سماوية اليوم`,
  },
  {
    key: 'perfects_daily',
    metric: 'perfects',
    mode: 'dailyTotal',
    targets: [4, 6, 9],
    rewards: [35, 45, 60],
    formatTitle: (t) => `حقق ${t} هبوطات مثالية اليوم`,
  },
  {
    key: 'score_single',
    metric: 'score',
    mode: 'single',
    targets: [1400, 2400, 3800],
    rewards: [35, 50, 65],
    formatTitle: (t) => `سجّل ${t.toLocaleString('en-US')} نقطة في جولة واحدة`,
  },
];

export function getDailyChallenges(dateKey = getTodayKey()): DailyChallengeDef[] {
  const rng = createRng(hashSeed(`sarab_daily_${dateKey}`));
  const pool = [...TEMPLATES];
  const picked: DailyChallengeDef[] = [];

  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(rng() * pool.length);
    const tpl = pool.splice(idx, 1)[0];
    const tierIdx = Math.min(tpl.targets.length - 1, Math.floor(rng() * tpl.targets.length));
    const target = tpl.targets[tierIdx];
    const reward = tpl.rewards[tierIdx];

    picked.push({
      id: `${dateKey}_${tpl.key}_${target}`,
      title: tpl.formatTitle(target),
      target,
      reward,
      metric: tpl.metric,
      mode: tpl.mode,
    });
  }

  return picked;
}

export function createFreshDailyState(dateKey = getTodayKey(), prev?: DailyState): DailyState {
  const yesterday = getYesterdayKey();
  const keepStreak =
    prev && (prev.lastStreakDate === dateKey || prev.lastStreakDate === yesterday);

  return {
    dateKey,
    completedIds: [],
    progress: {},
    bonusClaimed: false,
    streak: keepStreak ? prev.streak : 0,
    lastStreakDate: prev?.lastStreakDate ?? '',
  };
}

export function ensureTodayDaily(save: SavedData): DailyState {
  const today = getTodayKey();
  if (!save.daily || save.daily.dateKey !== today) {
    save.daily = createFreshDailyState(today, save.daily);
  }
  return save.daily;
}

export function evaluateDailyChallenges(
  save: SavedData,
  run: { distance: number; lanterns: number; rings: number; perfects: number; score: number; flips: number }
): {
  completedNow: DailyChallengeDef[];
  rewardLanterns: number;
  fullBonusEarned: boolean;
} {
  const daily = ensureTodayDaily(save);
  const challenges = getDailyChallenges(daily.dateKey);
  const completedNow: DailyChallengeDef[] = [];
  let rewardLanterns = 0;
  let fullBonusEarned = false;

  for (const ch of challenges) {
    if (daily.completedIds.includes(ch.id)) continue;

    const prevProg = daily.progress[ch.id] ?? 0;
    const nextProg =
      ch.mode === 'dailyTotal'
        ? Math.min(ch.target, prevProg + run[ch.metric])
        : Math.min(ch.target, Math.max(prevProg, run[ch.metric]));

    daily.progress[ch.id] = nextProg;

    if (nextProg >= ch.target) {
      daily.completedIds.push(ch.id);
      completedNow.push(ch);
      rewardLanterns += ch.reward;
    }
  }

  if (daily.completedIds.length >= challenges.length && !daily.bonusClaimed) {
    daily.bonusClaimed = true;
    rewardLanterns += DAILY_FULL_BONUS;
    fullBonusEarned = true;

    const yesterday = getYesterdayKey();
    if (daily.lastStreakDate === yesterday) {
      daily.streak += 1;
    } else if (daily.lastStreakDate !== daily.dateKey) {
      daily.streak = 1;
    }
    daily.lastStreakDate = daily.dateKey;
  }

  return { completedNow, rewardLanterns, fullBonusEarned };
}
