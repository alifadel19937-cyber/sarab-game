import type { EventDef, EventState, SavedData } from './types';

export const EVENT_CYCLE_DAYS = 3;

const EVENTS: EventDef[] = [
  {
    id: 'lantern_fest',
    name: 'مهرجان الفوانيس',
    description: 'اجمع الفوانيس عبر جولاتك لفتح الصناديق الثلاثة',
    metric: 'lanterns',
    unit: 'فانوس',
    accentColor: '#FFE28A',
    tiers: [
      { id: 't1', label: 'الصندوق البرونزي', target: 40, reward: 45 },
      { id: 't2', label: 'الصندوق الفضي', target: 110, reward: 95 },
      { id: 't3', label: 'الصندوق الذهبي', target: 220, reward: 185 },
    ],
  },
  {
    id: 'flips_show',
    name: 'تحدي الشقلبات',
    description: 'نفّذ شقلبات هوائية مثالية لجمع جوائز المهرجان',
    metric: 'flips',
    unit: 'شقلبة',
    accentColor: '#C7D2FF',
    tiers: [
      { id: 't1', label: 'الصندوق البرونزي', target: 3, reward: 50 },
      { id: 't2', label: 'الصندوق الفضي', target: 8, reward: 110 },
      { id: 't3', label: 'الصندوق الذهبي', target: 16, reward: 200 },
    ],
  },
  {
    id: 'rings_rush',
    name: 'سباق الحلقات',
    description: 'اعبر الحلقات السماوية في كل جولة لتربح المكافآت',
    metric: 'rings',
    unit: 'حلقة',
    accentColor: '#9FEFE0',
    tiers: [
      { id: 't1', label: 'الصندوق البرونزي', target: 5, reward: 50 },
      { id: 't2', label: 'الصندوق الفضي', target: 12, reward: 110 },
      { id: 't3', label: 'الصندوق الذهبي', target: 24, reward: 200 },
    ],
  },
  {
    id: 'storm_escape',
    name: 'الهروب الكبير',
    description: 'اقطع أطول مجموع مسافات قبل انتهاء الحدث',
    metric: 'distance',
    unit: 'م',
    accentColor: '#FFB880',
    tiers: [
      { id: 't1', label: 'الصندوق البرونزي', target: 900, reward: 60 },
      { id: 't2', label: 'الصندوق الفضي', target: 2200, reward: 125 },
      { id: 't3', label: 'الصندوق الذهبي', target: 4200, reward: 230 },
    ],
  },
];

function getLocalDayNumber(date = new Date()): number {
  const utcMid = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor(utcMid / 86400000);
}

export function getActiveEventWindow(date = new Date()): {
  cycleKey: string;
  event: EventDef;
  remainingText: string;
} {
  const dayNum = getLocalDayNumber(date);
  const cycleIndex = Math.floor(dayNum / EVENT_CYCLE_DAYS);
  const event = EVENTS[Math.abs(cycleIndex) % EVENTS.length];
  const nextCycleDay = (cycleIndex + 1) * EVENT_CYCLE_DAYS;

  const endDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + (nextCycleDay - dayNum),
    0,
    0,
    0
  );
  const diffMs = Math.max(0, endDate.getTime() - date.getTime());
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  const remainingText = days > 0 ? `${days} ي ${hours} س` : `${hours} س`;

  return {
    cycleKey: `ev_${cycleIndex}_${event.id}`,
    event,
    remainingText,
  };
}

export function createFreshEventState(cycleKey: string, prev?: EventState): EventState {
  return {
    cycleKey,
    progress: 0,
    claimedTiers: [],
    completedEventsCount: prev?.completedEventsCount ?? 0,
  };
}

export function ensureActiveEvent(save: SavedData): { state: EventState; event: EventDef; remainingText: string } {
  const { cycleKey, event, remainingText } = getActiveEventWindow();
  if (!save.event || save.event.cycleKey !== cycleKey) {
    save.event = createFreshEventState(cycleKey, save.event);
  }
  return { state: save.event, event, remainingText };
}

export function getUnclaimedEventRewardsCount(save: SavedData): number {
  const { state, event } = ensureActiveEvent(save);
  return event.tiers.filter(
    (t) => state.progress >= t.target && !state.claimedTiers.includes(t.id)
  ).length;
}

export function addEventProgress(
  save: SavedData,
  run: { distance: number; lanterns: number; rings: number; flips: number }
): { gained: number; newlyReadyCount: number } {
  const { state, event } = ensureActiveEvent(save);
  const beforeReady = event.tiers.filter(
    (t) => state.progress >= t.target && !state.claimedTiers.includes(t.id)
  ).length;

  const gained = run[event.metric];
  const maxTarget = event.tiers[event.tiers.length - 1].target;
  state.progress = Math.min(maxTarget, state.progress + gained);

  const afterReady = event.tiers.filter(
    (t) => state.progress >= t.target && !state.claimedTiers.includes(t.id)
  ).length;

  return {
    gained,
    newlyReadyCount: Math.max(0, afterReady - beforeReady),
  };
}
