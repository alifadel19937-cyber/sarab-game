export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type GameMode = 'stages' | 'endless';

export type DifficultyId = 'easy' | 'normal' | 'hard';

export type LoseReason = 'rock' | 'flip' | 'storm' | 'meteor';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  speedMult: number;
  rockChanceMult: number;
  rockStartMeters: number;
  slopeAmpMult: number;
  scoreMult: number;
  lanternBonusChance: number;
  stormMult: number;
}

export interface StageDef {
  id: number;
  name: string;
  tagline: string;
  targetMeters: number;
  skyIndex: number; // starting sky mood 0..3
  speedMult: number;
  rockChanceMult: number;
  rockStartMeters: number;
  stormSpeedFactor: number; // higher = storm chases faster
  meteorsEnabled: boolean;
  meteorInterval: number; // average seconds between meteors
  rewardLanterns: number;
  star2Lanterns: number;
  star3Score: number;
}

export type CharacterId = 'nomad' | 'falcon' | 'guardian' | 'phantom';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  perkLabel: string;
  cost: number;
  jumpMult: number;
  speedMult: number;
  scoreMult: number;
  flipSpeedMult: number;
  magnetBonus: number;
  hasInnateStartShield: boolean;
  bodyColor: string;
  trimColor: string;
  accentColor: string;
  cartColor: string;
  cartRunner: string;
}

export type AbilityId = 'magnet' | 'startShield' | 'airBoost' | 'goldenTouch';

export interface AbilityDef {
  id: AbilityId;
  name: string;
  description: string;
  maxLevel: number;
  costs: number[];
  levelLabels: string[];
}

export type RiderThemeId = 'crimson' | 'gold' | 'night' | 'oasis';

export interface RiderTheme {
  id: RiderThemeId;
  name: string;
  subtitle: string;
  cost: number;
  scarfPrimary: string;
  scarfSecondary: string;
  cloak: string;
  cloakTrim: string;
  board: string;
  glow: string;
}

export interface MissionDef {
  id: string;
  title: string;
  target: number;
  reward: number;
  metric: 'distance' | 'lanterns' | 'rings' | 'perfects' | 'score' | 'flips';
  mode: 'single' | 'cumulative';
}

export interface DailyChallengeDef {
  id: string;
  title: string;
  target: number;
  reward: number;
  metric: 'distance' | 'lanterns' | 'rings' | 'perfects' | 'score' | 'flips';
  mode: 'single' | 'dailyTotal';
}

export interface DailyState {
  dateKey: string;
  completedIds: string[];
  progress: Record<string, number>;
  bonusClaimed: boolean;
  streak: number;
  lastStreakDate: string;
}

export interface EventTier {
  id: string;
  label: string;
  target: number;
  reward: number;
}

export interface EventDef {
  id: string;
  name: string;
  description: string;
  metric: 'lanterns' | 'flips' | 'rings' | 'distance';
  unit: string;
  accentColor: string;
  tiers: EventTier[];
}

export interface EventState {
  cycleKey: string;
  progress: number;
  claimedTiers: string[];
  completedEventsCount: number;
}

export interface SavedData {
  bestScore: number;
  bestDistance: number;
  totalLanterns: number;
  unlockedThemes: RiderThemeId[];
  selectedTheme: RiderThemeId;
  unlockedCharacters: CharacterId[];
  selectedCharacter: CharacterId;
  difficulty: DifficultyId;
  mode: GameMode;
  selectedStage: number;
  unlockedStage: number; // highest unlocked stage 1..6
  stageStars: Record<number, number>; // stageId -> 0..3 stars
  campaignCompleted: boolean;
  abilities: Record<AbilityId, number>;
  muted: boolean;
  musicMuted: boolean;
  completedMissions: string[];
  daily: DailyState;
  event: EventState;
  stats: {
    totalLanternsEarned: number;
    totalRingsPassed: number;
    totalPerfects: number;
    totalFlips: number;
    runsPlayed: number;
  };
}

export interface RunSummary {
  won: boolean;
  loseReason?: LoseReason;
  mode: GameMode;
  stageId?: number;
  stageName?: string;
  stageTarget?: number;
  starsEarned: number;
  stageReward: number;
  campaignJustCompleted: boolean;
  score: number;
  distance: number;
  lanterns: number;
  rings: number;
  perfects: number;
  flips: number;
  maxCombo: number;
  difficulty: DifficultyId;
  isNewBestScore: boolean;
  isNewBestDistance: boolean;
  completedNow: MissionDef[];
  bonusLanterns: number;
  dailyCompletedNow: DailyChallengeDef[];
  dailyBonusEarned: boolean;
  dailyRewardLanterns: number;
}

export interface HudSnapshot {
  state: GameState;
  mode: GameMode;
  stageId: number;
  stageTarget: number;
  score: number;
  distance: number;
  lanterns: number;
  combo: number;
  comboTimer: number; // 0..1
  hasShield: boolean;
  airJumpsLeft: number;
  maxAirJumps: number;
  canAirJump: boolean;
  isGrounded: boolean;
  timeOfDayIndex: number; // 0 dawn, 1 noon, 2 sunset, 3 night
  speedRatio: number; // 0..1
  stormDanger: number; // 0 (safe) .. 1 (engulfed)
  isFever: boolean;
  meteorWarning: boolean;
  callout: string;
  calloutId: number;
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface SkyPalette {
  name: string;
  skyTop: RGB;
  skyMid: RGB;
  skyHorizon: RGB;
  sunColor: RGB;
  sunGlow: RGB;
  farMesa: RGB;
  midDune: RGB;
  nearDune: RGB;
  sandTop: RGB;
  sandHighlight: RGB;
  sandShadow: RGB;
  cloud: RGB;
  cloudAlpha: number;
  starAlpha: number;
  moonAlpha: number;
  ruin: RGB;
  rock: RGB;
  rockHighlight: RGB;
  lanternGlow: number;
  hudText: 'dark' | 'light';
}
