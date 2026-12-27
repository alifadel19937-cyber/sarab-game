import { createFreshDailyState, getTodayKey } from './daily';
import { createFreshEventState, getActiveEventWindow } from './events';
import { MISSIONS, STAGES } from './themes';
import type { AbilityId, CharacterId, DifficultyId, GameMode, MissionDef, RiderThemeId, SavedData } from './types';

const STORAGE_KEY = 'kuthban_save_v1';

const DEFAULT_ABILITIES: Record<AbilityId, number> = {
  magnet: 0,
  startShield: 0,
  airBoost: 0,
  goldenTouch: 0,
};

export const DEFAULT_SAVE: SavedData = {
  bestScore: 0,
  bestDistance: 0,
  totalLanterns: 0,
  unlockedThemes: ['crimson'],
  selectedTheme: 'crimson',
  unlockedCharacters: ['nomad'],
  selectedCharacter: 'nomad',
  difficulty: 'normal',
  mode: 'stages',
  selectedStage: 1,
  unlockedStage: 1,
  stageStars: {},
  campaignCompleted: false,
  abilities: { ...DEFAULT_ABILITIES },
  muted: false,
  musicMuted: false,
  completedMissions: [],
  daily: createFreshDailyState(getTodayKey()),
  event: createFreshEventState(getActiveEventWindow().cycleKey),
  stats: {
    totalLanternsEarned: 0,
    totalRingsPassed: 0,
    totalPerfects: 0,
    totalFlips: 0,
    runsPlayed: 0,
  },
};

export function loadSave(): SavedData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SavedData>;
    const validDiff: DifficultyId =
      parsed.difficulty === 'easy' || parsed.difficulty === 'normal' || parsed.difficulty === 'hard'
        ? parsed.difficulty
        : 'normal';
    const validMode: GameMode =
      parsed.mode === 'stages' || parsed.mode === 'endless' ? parsed.mode : 'stages';

    return {
      ...DEFAULT_SAVE,
      ...parsed,
      difficulty: validDiff,
      mode: validMode,
      selectedStage:
        typeof parsed.selectedStage === 'number' && parsed.selectedStage >= 1 && parsed.selectedStage <= STAGES.length
          ? parsed.selectedStage
          : 1,
      unlockedStage:
        typeof parsed.unlockedStage === 'number' && parsed.unlockedStage >= 1 && parsed.unlockedStage <= STAGES.length
          ? parsed.unlockedStage
          : 1,
      stageStars: parsed.stageStars && typeof parsed.stageStars === 'object' ? parsed.stageStars : {},
      campaignCompleted: Boolean(parsed.campaignCompleted),
      musicMuted: typeof parsed.musicMuted === 'boolean' ? parsed.musicMuted : false,
      abilities: {
        ...DEFAULT_ABILITIES,
        ...(parsed.abilities ?? {}),
      },
      unlockedThemes:
        Array.isArray(parsed.unlockedThemes) && parsed.unlockedThemes.length > 0
          ? (Array.from(new Set(['crimson', ...parsed.unlockedThemes])) as RiderThemeId[])
          : ['crimson'],
      unlockedCharacters:
        Array.isArray(parsed.unlockedCharacters) && parsed.unlockedCharacters.length > 0
          ? (Array.from(new Set(['nomad', ...parsed.unlockedCharacters])) as CharacterId[])
          : ['nomad'],
      selectedCharacter:
        parsed.selectedCharacter === 'nomad' ||
        parsed.selectedCharacter === 'falcon' ||
        parsed.selectedCharacter === 'guardian' ||
        parsed.selectedCharacter === 'phantom'
          ? parsed.selectedCharacter
          : 'nomad',
      completedMissions: Array.isArray(parsed.completedMissions)
        ? parsed.completedMissions
        : [],
      daily:
        parsed.daily && parsed.daily.dateKey === getTodayKey()
          ? parsed.daily
          : createFreshDailyState(getTodayKey(), parsed.daily),
      event:
        parsed.event && parsed.event.cycleKey === getActiveEventWindow().cycleKey
          ? parsed.event
          : createFreshEventState(getActiveEventWindow().cycleKey, parsed.event),
      stats: {
        ...DEFAULT_SAVE.stats,
        ...(parsed.stats ?? {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function writeSave(data: SavedData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function getMissionProgress(mission: MissionDef, save: SavedData): number {
  if (save.completedMissions.includes(mission.id)) {
    return mission.target;
  }
  if (mission.mode === 'cumulative') {
    if (mission.metric === 'lanterns') return Math.min(mission.target, save.stats.totalLanternsEarned);
    if (mission.metric === 'rings') return Math.min(mission.target, save.stats.totalRingsPassed);
    if (mission.metric === 'perfects') return Math.min(mission.target, save.stats.totalPerfects);
    if (mission.metric === 'flips') return Math.min(mission.target, save.stats.totalFlips);
  }
  return 0;
}

export function checkCompletedMissions(
  save: SavedData,
  run: { distance: number; lanterns: number; rings: number; perfects: number; score: number; flips: number }
): { completedNow: MissionDef[]; bonusLanterns: number } {
  const completedNow: MissionDef[] = [];
  let bonusLanterns = 0;

  for (const m of MISSIONS) {
    if (save.completedMissions.includes(m.id)) continue;

    let value = 0;
    if (m.mode === 'single') {
      value = run[m.metric];
    } else {
      if (m.metric === 'lanterns') value = save.stats.totalLanternsEarned;
      else if (m.metric === 'rings') value = save.stats.totalRingsPassed;
      else if (m.metric === 'perfects') value = save.stats.totalPerfects;
      else if (m.metric === 'flips') value = save.stats.totalFlips;
      else value = run[m.metric];
    }

    if (value >= m.target) {
      save.completedMissions.push(m.id);
      completedNow.push(m);
      bonusLanterns += m.reward;
    }
  }

  return { completedNow, bonusLanterns };
}
