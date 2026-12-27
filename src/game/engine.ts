import { gameAudio } from './audio';
import { getCharacter, getDifficulty, getRiderTheme, getStage, lerpPalette, rgb, SKY_PALETTES } from './themes';
import type {
  AbilityId,
  CharacterDef,
  CharacterId,
  DifficultyConfig,
  DifficultyId,
  GameMode,
  GameState,
  HudSnapshot,
  LoseReason,
  RiderTheme,
  SkyPalette,
  StageDef,
} from './types';

interface Lantern {
  x: number;
  y: number;
  collected: boolean;
  phase: number;
  radius: number;
}

interface Rock {
  x: number;
  width: number;
  height: number;
  variant: number;
  cleared: boolean;
}

interface SkyRing {
  x: number;
  y: number;
  radius: number;
  passed: boolean;
  pulse: number;
}

interface ShieldOrb {
  x: number;
  y: number;
  collected: boolean;
  phase: number;
}

interface Meteor {
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  phase: 'warning' | 'falling' | 'impact';
  timer: number;
  duration: number;
  radius: number;
  dodged: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  kind: 'dust' | 'spark' | 'ring' | 'sand';
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
}

interface BgCloud {
  x: number;
  yRatio: number;
  scale: number;
  speed: number;
}

interface BgStar {
  xRatio: number;
  yRatio: number;
  size: number;
  twinklePhase: number;
  twinkleSpeed: number;
}

interface BgBird {
  x: number;
  y: number;
  speed: number;
  wingPhase: number;
  scale: number;
}

interface ScarfNode {
  x: number;
  y: number;
}

export interface RunEndPayload {
  won: boolean;
  loseReason?: LoseReason;
  score: number;
  distance: number;
  lanterns: number;
  rings: number;
  perfects: number;
  flips: number;
  maxCombo: number;
}

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunEnd: (stats: RunEndPayload) => void;
}

const GRAVITY = 1280;
const BASE_SPEED = 325;
const MAX_SPEED = 660;
const JUMP_VELOCITY = -570;
const DOUBLE_JUMP_VELOCITY = -520;
const DIVE_GRAVITY_BONUS = 1500;
const FLIP_SPEED = Math.PI * 2.55;
const COYOTE_DURATION = 0.11;
const JUMP_BUFFER_DURATION = 0.14;
const PIXELS_PER_METER = 26;
const CYCLE_METERS = 360;
const STORM_MAX_LAG = 520; // completely safe lag behind rider
const STORM_START_LAG = 430;

export class DesertGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private width = 390;
  private height = 844;
  private dpr = 1;
  private rafId: number | null = null;
  private lastTimestamp = 0;

  private state: GameState = 'TITLE_MENU';
  private mode: GameMode = 'stages';
  private stage: StageDef = getStage(1);
  private theme: RiderTheme = getRiderTheme('crimson');
  private character: CharacterDef = getCharacter('nomad');
  private difficulty: DifficultyConfig = getDifficulty('normal');
  private abilities: Record<AbilityId, number> = {
    magnet: 0,
    startShield: 0,
    airBoost: 0,
    goldenTouch: 0,
  };
  private worldTime = 0;
  private runSeed = 0;

  // Rider physics
  private riderX = 0;
  private riderY = 0;
  private vx = BASE_SPEED;
  private vy = 0;
  private angle = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private airJumpsLeft = 1;
  private maxAirJumps = 1;
  private airTime = 0;
  private flipAccum = 0;
  private flipCountThisJump = 0;
  private boostTimer = 0;
  private shieldActive = false;
  private shieldGraceTimer = 0;

  // Suspense hazards: Chasing Sandstorm & Falling Meteors
  private stormLag = STORM_START_LAG; // pixels behind rider
  private stormDanger = 0; // 0 safe .. 1 engulfed
  private meteorCooldown = 3.2;
  private meteors: Meteor[] = [];
  private wonRun = false;

  // Input state
  private pointerDown = false;
  private pointerHoldTime = 0;
  private diveHeld = false;
  private flipInputActive = false;

  // Camera
  private camX = 0;
  private camY = 0;
  private camZoom = 1;
  private shakeTime = 0;
  private shakeMag = 0;
  private hitstopTimer = 0;

  // Scoring & stats
  private startX = 0;
  private score = 0;
  private distance = 0;
  private lanternsCollected = 0;
  private ringsPassed = 0;
  private perfectLandings = 0;
  private totalFlips = 0;
  private combo = 1;
  private maxCombo = 1;
  private comboTimer = 0;
  private callout = '';
  private calloutId = 0;
  private calloutTimer = 0;
  private lastHudPush = 0;

  // World spawning
  private spawnedUntilX = 0;
  private lanterns: Lantern[] = [];
  private rocks: Rock[] = [];
  private rings: SkyRing[] = [];
  private shieldOrbs: ShieldOrb[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private scarf: ScarfNode[] = [];

  // Background atmosphere
  private clouds: BgCloud[] = [];
  private stars: BgStar[] = [];
  private birds: BgBird[] = [];

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;

    this.initBackdrop();
    this.resize();
    this.resetWorld('TITLE_MENU');
  }

  private initBackdrop(): void {
    this.clouds = Array.from({ length: 7 }, (_, i) => ({
      x: i * 260 + Math.random() * 120,
      yRatio: 0.1 + (i % 4) * 0.085 + Math.random() * 0.04,
      scale: 0.65 + Math.random() * 0.85,
      speed: 10 + Math.random() * 16,
    }));

    this.stars = Array.from({ length: 75 }, () => ({
      xRatio: Math.random(),
      yRatio: Math.random() * 0.56,
      size: 0.8 + Math.random() * 1.9,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 1.2 + Math.random() * 2.5,
    }));

    this.birds = Array.from({ length: 4 }, (_, i) => ({
      x: i * 320 + Math.random() * 200,
      y: 90 + Math.random() * 140,
      speed: 45 + Math.random() * 35,
      wingPhase: Math.random() * Math.PI * 2,
      scale: 0.7 + Math.random() * 0.5,
    }));
  }

  public setTheme(themeId: string): void {
    this.theme = getRiderTheme(themeId);
  }

  public setCharacter(characterId: CharacterId): void {
    this.character = getCharacter(characterId);
  }

  public setDifficulty(diffId: DifficultyId): void {
    this.difficulty = getDifficulty(diffId);
  }

  public setModeAndStage(mode: GameMode, stageId: number): void {
    this.mode = mode;
    this.stage = getStage(stageId);
  }

  public setAbilities(abilities: Record<AbilityId, number>): void {
    this.abilities = { ...abilities };
    this.maxAirJumps = this.abilities.airBoost >= 3 ? 2 : 1;
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || window.innerWidth));
    const h = Math.max(320, Math.round(rect.height || window.innerHeight));
    this.width = w;
    this.height = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const loop = (ts: number) => {
      const rawDt = (ts - this.lastTimestamp) / 1000;
      this.lastTimestamp = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    gameAudio.updateStormWind(0);
  }

  public startGame(): void {
    gameAudio.unlock();
    gameAudio.setMusicDucked(false);
    gameAudio.playJump(false);
    this.resetWorld('PLAYING');
    this.pushHud(true);
  }

  public returnToMenu(): void {
    gameAudio.setMusicDucked(false);
    gameAudio.updateStormWind(0);
    this.resetWorld('TITLE_MENU');
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.pointerDown = false;
      this.flipInputActive = false;
      this.diveHeld = false;
      gameAudio.setMusicDucked(true);
      gameAudio.updateStormWind(0);
      this.pushHud(true);
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.lastTimestamp = performance.now();
      gameAudio.setMusicDucked(false);
      this.pushHud(true);
    }
  }

  public handlePressStart(): void {
    if (this.state !== 'PLAYING') return;
    gameAudio.unlock();
    this.pointerDown = true;
    this.pointerHoldTime = 0;

    if (this.grounded || this.coyoteTimer > 0) {
      this.executeJump();
    } else {
      this.jumpBufferTimer = JUMP_BUFFER_DURATION;
    }
  }

  public handlePressEnd(): void {
    if (this.state !== 'PLAYING') {
      this.pointerDown = false;
      this.flipInputActive = false;
      return;
    }
    this.pointerDown = false;
    this.flipInputActive = false;
  }

  public triggerAirBoost(): void {
    if (this.state !== 'PLAYING') return;
    gameAudio.unlock();
    if (this.grounded || this.coyoteTimer > 0) {
      this.executeJump();
      return;
    }
    if (this.airJumpsLeft > 0) {
      this.executeAirJump();
    }
  }

  public setDive(active: boolean): void {
    this.diveHeld = active;
  }

  private getEffectiveSpeedMult(): number {
    const base =
      this.mode === 'stages'
        ? this.difficulty.speedMult * this.stage.speedMult
        : this.difficulty.speedMult;
    return base * this.character.speedMult;
  }

  private getEffectiveScoreMult(): number {
    return this.difficulty.scoreMult * this.character.scoreMult;
  }

  private getFinishX(): number {
    return this.startX + this.stage.targetMeters * PIXELS_PER_METER;
  }

  private resetWorld(targetState: GameState): void {
    this.state = targetState;
    this.wonRun = false;
    this.runSeed = Math.random() * 1000;
    this.riderX = 0;
    this.startX = 0;
    this.riderY = this.getTerrainHeight(0);
    this.vx = BASE_SPEED * this.getEffectiveSpeedMult();
    this.vy = 0;
    this.angle = this.getTerrainAngle(0);
    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.maxAirJumps = this.abilities.airBoost >= 3 ? 2 : 1;
    this.airJumpsLeft = this.maxAirJumps;
    this.airTime = 0;
    this.flipAccum = 0;
    this.flipCountThisJump = 0;
    this.boostTimer = 0;
    this.shieldActive =
      targetState === 'PLAYING' &&
      (this.abilities.startShield > 0 || this.character.hasInnateStartShield);
    this.shieldGraceTimer = 0;

    this.stormLag = STORM_START_LAG;
    this.stormDanger = 0;
    this.meteorCooldown = this.mode === 'stages' ? this.stage.meteorInterval : 6.0;
    this.meteors = [];

    this.pointerDown = false;
    this.pointerHoldTime = 0;
    this.diveHeld = false;
    this.flipInputActive = false;

    this.score = 0;
    this.distance = 0;
    this.lanternsCollected = 0;
    this.ringsPassed = 0;
    this.perfectLandings = 0;
    this.totalFlips = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.callout = '';
    this.calloutTimer = 0;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.hitstopTimer = 0;

    this.lanterns = [];
    this.rocks = [];
    this.rings = [];
    this.shieldOrbs = [];
    this.particles = [];
    this.floatingTexts = [];

    this.spawnedUntilX = 420;
    this.ensureWorldSpawned();

    this.camX = this.riderX;
    this.camY = this.riderY - this.height * 0.14;
    this.camZoom = 1;

    this.scarf = Array.from({ length: 12 }, (_, i) => ({
      x: this.riderX - i * 8,
      y: this.riderY - 24,
    }));
  }

  private getTerrainHeight(x: number): number {
    const base = this.height * 0.68;
    const scale = Math.min(1.15, Math.max(0.75, this.height / 760));
    const difficultyProg = Math.min(1, Math.max(0, (x - this.startX) / 14000));
    const amp = (1 + difficultyProg * 0.25) * scale * this.difficulty.slopeAmpMult;

    const s = x + this.runSeed * 12;
    const h1 = Math.sin(s * 0.0029) * 86 * amp;
    const h2 = Math.sin(s * 0.0061 + 1.4) * 34 * amp;
    const h3 = Math.sin(s * 0.0013 + 0.7) * 52 * amp;
    return base + h1 + h2 + h3;
  }

  private getTerrainSlope(x: number): number {
    const eps = 4;
    return (this.getTerrainHeight(x + eps) - this.getTerrainHeight(x - eps)) / (eps * 2);
  }

  private getTerrainAngle(x: number): number {
    return Math.atan(this.getTerrainSlope(x));
  }

  private ensureWorldSpawned(): void {
    const horizon = this.riderX + this.width * 2.2 + 900;
    const finishX = this.mode === 'stages' ? this.getFinishX() : Infinity;

    while (this.spawnedUntilX < horizon) {
      const segmentLen = 350 + Math.random() * 230;
      const start = this.spawnedUntilX;
      const distMeters = Math.max(0, (start - this.startX) / PIXELS_PER_METER);

      // Keep clear celebratory runway near the Oasis Finish Gate
      const nearFinish = this.mode === 'stages' && start > finishX - 240;

      // Lantern arcs
      if (!nearFinish && Math.random() < 0.86) {
        const count = 4 + Math.floor(Math.random() * 4);
        const arcLift = 62 + Math.random() * 78;
        const step = 54;
        for (let i = 0; i < count; i++) {
          const lx = start + i * step;
          if (lx > finishX - 80) break;
          const progress = count > 1 ? i / (count - 1) : 0.5;
          const arc = Math.sin(progress * Math.PI) * arcLift;
          this.lanterns.push({
            x: lx,
            y: this.getTerrainHeight(lx) - 42 - arc,
            collected: false,
            phase: Math.random() * Math.PI * 2,
            radius: 15,
          });
        }
      }

      // Sky ring (pushes storm back!)
      if (!nearFinish && distMeters > 30 && Math.random() < 0.42) {
        const rx = start + segmentLen * 0.55;
        if (rx < finishX - 180) {
          const ry = this.getTerrainHeight(rx) - (132 + Math.random() * 82);
          this.rings.push({
            x: rx,
            y: ry,
            radius: 46,
            passed: false,
            pulse: Math.random() * Math.PI * 2,
          });
        }
      }

      // Wind Shield pickup
      if (
        !nearFinish &&
        distMeters > 80 &&
        !this.shieldActive &&
        this.shieldOrbs.filter((s) => !s.collected).length === 0 &&
        Math.random() < 0.16
      ) {
        const sx = start + segmentLen * 0.35;
        this.shieldOrbs.push({
          x: sx,
          y: this.getTerrainHeight(sx) - 105,
          collected: false,
          phase: Math.random() * Math.PI * 2,
        });
      }

      // Boulders
      const rockStart =
        this.mode === 'stages'
          ? Math.min(this.difficulty.rockStartMeters, this.stage.rockStartMeters)
          : this.difficulty.rockStartMeters;
      const rockMult =
        this.mode === 'stages'
          ? this.difficulty.rockChanceMult * this.stage.rockChanceMult
          : this.difficulty.rockChanceMult;

      if (!nearFinish && this.state === 'PLAYING' && distMeters > rockStart) {
        const spawnChance = Math.min(0.86, (0.34 + distMeters / 2100) * rockMult);
        if (Math.random() < spawnChance) {
          const rx = start + 135 + Math.random() * (segmentLen - 190);
          if (rx < finishX - 240) {
            const rockWidth = 34 + Math.random() * 22;
            const rockHeight = 30 + Math.random() * 19;
            this.rocks.push({
              x: rx,
              width: rockWidth,
              height: rockHeight,
              variant: Math.floor(Math.random() * 3),
              cleared: false,
            });
          }
        }
      }

      this.spawnedUntilX += segmentLen;
    }

    const cutoff = this.riderX - this.width * 0.8 - 300;
    this.lanterns = this.lanterns.filter((l) => l.x > cutoff && !l.collected);
    this.rocks = this.rocks.filter((r) => r.x > cutoff);
    this.rings = this.rings.filter((r) => r.x > cutoff);
    this.shieldOrbs = this.shieldOrbs.filter((s) => s.x > cutoff && !s.collected);
  }

  private pushStormBack(amount: number): void {
    this.stormLag = Math.min(STORM_MAX_LAG, this.stormLag + amount);
  }

  private executeJump(): void {
    const slope = this.getTerrainSlope(this.riderX);
    const boost = slope < -0.15 ? 45 : 0;
    this.vy = (JUMP_VELOCITY - boost) * this.character.jumpMult;
    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.airTime = 0;
    this.flipAccum = 0;
    this.flipCountThisJump = 0;
    this.airJumpsLeft = this.maxAirJumps;
    gameAudio.playJump(false);
    this.spawnBurst(this.riderX, this.riderY, 10, 'dust', '#F6D6A8');
  }

  private executeAirJump(): void {
    const lvl = this.abilities.airBoost;
    const liftMult =
      (1 + (lvl === 1 ? 0.12 : lvl === 2 ? 0.22 : lvl >= 3 ? 0.3 : 0)) * this.character.jumpMult;
    const spdBonus = 48 + lvl * 24;
    this.vy = DOUBLE_JUMP_VELOCITY * liftMult;
    this.vx = Math.min((MAX_SPEED + 70) * this.getEffectiveSpeedMult(), this.vx + spdBonus);
    this.airJumpsLeft = Math.max(0, this.airJumpsLeft - 1);
    this.boostTimer = Math.max(this.boostTimer, 0.3 + lvl * 0.1);
    this.pushStormBack(18);
    gameAudio.playJump(true);
    this.spawnRingWave(this.riderX, this.riderY - 10, this.theme.scarfSecondary);
    this.spawnBurst(this.riderX, this.riderY - 8, 12, 'spark', this.theme.scarfSecondary);
  }

  private triggerCallout(text: string): void {
    this.callout = text;
    this.calloutId += 1;
    this.calloutTimer = 1.25;
  }

  private spawnFloatingText(x: number, y: number, text: string, color = '#FFF5D6'): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -62,
      text,
      life: 0.9,
      maxLife: 0.9,
      color,
    });
  }

  private spawnBurst(x: number, y: number, count: number, kind: 'dust' | 'spark', color: string): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = kind === 'spark' ? 90 + Math.random() * 240 : 40 + Math.random() * 145;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd + (kind === 'dust' ? -this.vx * 0.18 : 0),
        vy: Math.sin(a) * spd - (kind === 'dust' ? 45 : 20),
        size: kind === 'spark' ? 2.5 + Math.random() * 3.8 : 4 + Math.random() * 6,
        life: 0.35 + Math.random() * 0.38,
        maxLife: 0.73,
        color,
        gravity: kind === 'spark' ? 180 : 260,
        kind,
      });
    }
  }

  private spawnRingWave(x: number, y: number, color: string): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 14,
      life: 0.42,
      maxLife: 0.42,
      color,
      gravity: 0,
      kind: 'ring',
    });
  }

  private addShake(mag: number, duration: number): void {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private update(dt: number): void {
    if (this.state === 'PAUSED') return;

    this.worldTime += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.3);
      return;
    }

    if (this.calloutTimer > 0) {
      this.calloutTimer = Math.max(0, this.calloutTimer - dt);
      if (this.calloutTimer === 0) this.callout = '';
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeMag = 0;
    }

    if (this.shieldGraceTimer > 0) {
      this.shieldGraceTimer = Math.max(0, this.shieldGraceTimer - dt);
    }

    if (this.state === 'TITLE_MENU') {
      this.updateAutopilot(dt);
    } else if (this.state === 'PLAYING') {
      this.updateGameplay(dt);
    } else if (this.state === 'GAME_OVER') {
      this.vx *= Math.pow(0.14, dt);
      this.riderX += this.vx * dt;
      this.riderY = this.getTerrainHeight(this.riderX);
      this.angle = this.getTerrainAngle(this.riderX);
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
      this.updateScarf(dt);
      this.updateBackdrop(dt);
      // Celebratory fireworks after winning stage
      if (this.wonRun && Math.random() < 0.08) {
        this.spawnBurst(
          this.riderX + (Math.random() - 0.5) * 260,
          this.riderY - 120 - Math.random() * 140,
          14,
          'spark',
          Math.random() < 0.5 ? '#FFE28A' : '#9FEFE0'
        );
      }
      return;
    }

    this.updateBackdrop(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateScarf(dt);
    this.ensureWorldSpawned();

    // Ambient desert sand motes (intensifies when storm approaches!)
    const moteRate = 0.45 + this.stormDanger * 0.9;
    if (Math.random() < moteRate) {
      this.particles.push({
        x: this.camX + (this.stormDanger > 0.35 ? -this.width * 0.55 : this.width * 0.75),
        y: this.camY + (Math.random() - 0.5) * this.height * 0.9,
        vx: this.stormDanger > 0.35 ? 240 + Math.random() * 160 : -this.vx * 0.45 - 80,
        vy: 15 + Math.random() * 25,
        size: 1.8 + Math.random() * (2.2 + this.stormDanger * 2.5),
        life: 1.1 + Math.random() * 0.7,
        maxLife: 1.8,
        color:
          this.stormDanger > 0.45
            ? 'rgba(245, 130, 82, 0.55)'
            : 'rgba(255, 232, 192, 0.5)',
        gravity: 0,
        kind: 'sand',
      });
    }

    const speedNorm = Math.max(0, Math.min(1, (this.vx - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)));
    const airLift = Math.max(0, this.getTerrainHeight(this.riderX) - this.riderY);
    const targetZoom = Math.max(0.76, Math.min(1.0, 1 - speedNorm * 0.08 - (airLift / 520) * 0.14));
    this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * 3.5);

    const anchorAhead = this.width < 640 ? 115 : 190;
    const targetCamX = this.riderX + anchorAhead + speedNorm * 65;
    const targetCamY = this.riderY - this.height * 0.12 - Math.min(airLift * 0.12, 42);
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 10);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 6);

    if (this.worldTime - this.lastHudPush >= 0.065) {
      this.pushHud(false);
    }
  }

  private updateAutopilot(dt: number): void {
    const slope = this.getTerrainSlope(this.riderX);
    this.vx = 260 + Math.max(0, slope) * 90;
    this.riderX += this.vx * dt;
    const groundY = this.getTerrainHeight(this.riderX);

    if (this.grounded) {
      this.riderY = groundY;
      this.angle += (this.getTerrainAngle(this.riderX) - this.angle) * Math.min(1, dt * 12);
      if (slope < -0.18 && Math.sin(this.riderX * 0.004) > 0.85) {
        this.vy = -420;
        this.grounded = false;
      }
      if (Math.random() < 0.3) {
        this.particles.push({
          x: this.riderX - 10,
          y: this.riderY,
          vx: -60 - Math.random() * 40,
          vy: -15 - Math.random() * 25,
          size: 3 + Math.random() * 3,
          life: 0.45,
          maxLife: 0.45,
          color: 'rgba(255, 224, 178, 0.5)',
          gravity: 110,
          kind: 'dust',
        });
      }
    } else {
      this.vy += GRAVITY * 0.85 * dt;
      this.riderY += this.vy * dt;
      this.angle += (Math.atan2(this.vy, this.vx) * 0.45 - this.angle) * Math.min(1, dt * 6);
      if (this.riderY >= groundY) {
        this.riderY = groundY;
        this.vy = 0;
        this.grounded = true;
      }
    }
  }

  private updateGameplay(dt: number): void {
    if (this.pointerDown) {
      this.pointerHoldTime += dt;
      if (!this.grounded && this.pointerHoldTime > 0.1) {
        this.flipInputActive = true;
      }
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.combo > 1) {
      this.comboTimer -= dt * 0.19;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboTimer = 0;
      }
    }

    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - dt);
    }

    const isFever = this.combo >= 4;
    const slope = this.getTerrainSlope(this.riderX);
    const groundAngle = Math.atan(slope);
    const distFactor = Math.min(1, this.distance / 1400);
    const effSpeed = this.getEffectiveSpeedMult();
    const targetCruise =
      (BASE_SPEED + distFactor * 165) * effSpeed +
      (this.boostTimer > 0 ? 155 : 0) +
      (isFever ? 55 : 0);

    if (this.grounded) {
      this.coyoteTimer = COYOTE_DURATION;
      const slopeAccel = slope * 450;
      this.vx += (slopeAccel + (targetCruise - this.vx) * 1.45) * dt;
      this.vx = Math.max(
        BASE_SPEED * 0.8 * effSpeed,
        Math.min(MAX_SPEED * effSpeed + (this.boostTimer > 0 ? 95 : 0) + (isFever ? 45 : 0), this.vx)
      );

      this.riderX += this.vx * dt;
      const groundY = this.getTerrainHeight(this.riderX);
      this.riderY = groundY;
      this.vy = slope * this.vx;
      this.angle += (groundAngle - this.angle) * Math.min(1, dt * 16);

      if (Math.random() < (isFever ? 0.88 : 0.65)) {
        this.particles.push({
          x: this.riderX - 12,
          y: this.riderY - 1,
          vx: -this.vx * 0.32 - Math.random() * 60,
          vy: -18 - Math.random() * 55,
          size: isFever ? 4 + Math.random() * 4 : 3 + Math.random() * 4.5,
          life: 0.32 + Math.random() * 0.25,
          maxLife: 0.57,
          color:
            isFever || this.boostTimer > 0
              ? this.theme.scarfSecondary
              : 'rgba(249, 212, 160, 0.72)',
          gravity: 220,
          kind: isFever ? 'spark' : 'dust',
        });
      }

      if (this.jumpBufferTimer > 0) {
        this.executeJump();
      }
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      this.airTime += dt;

      this.vx += (targetCruise - this.vx) * 0.45 * dt;
      this.riderX += this.vx * dt;

      const grav = GRAVITY + (this.diveHeld ? DIVE_GRAVITY_BONUS : 0);
      this.vy += grav * dt;
      this.riderY += this.vy * dt;

      if (this.flipInputActive) {
        const deltaAngle = -FLIP_SPEED * this.character.flipSpeedMult * dt;
        this.angle += deltaAngle;
        this.flipAccum += Math.abs(deltaAngle);
        const completedFlips = Math.floor((this.flipAccum + 0.5) / (Math.PI * 2));
        if (completedFlips > this.flipCountThisJump) {
          this.flipCountThisJump = completedFlips;
          this.spawnRingWave(this.riderX, this.riderY - 18, this.theme.scarfSecondary);
          this.spawnFloatingText(this.riderX, this.riderY - 46, 'شقلبة!', '#FFE499');
          gameAudio.playLantern();
        }
        if (Math.random() < 0.75) {
          this.particles.push({
            x: this.riderX,
            y: this.riderY - 16,
            vx: -this.vx * 0.15 + (Math.random() - 0.5) * 40,
            vy: (Math.random() - 0.5) * 40,
            size: 3 + Math.random() * 2.5,
            life: 0.28,
            maxLife: 0.28,
            color: this.theme.scarfSecondary,
            gravity: 40,
            kind: 'spark',
          });
        }
      } else {
        const flightAngle = Math.max(-0.55, Math.min(0.65, Math.atan2(this.vy, this.vx) * 0.45));
        const diff = this.normalizeAngle(flightAngle - this.angle);
        this.angle += diff * Math.min(1, dt * 6);
      }

      const groundY = this.getTerrainHeight(this.riderX);
      if (this.riderY >= groundY) {
        this.handleLanding(groundY, this.getTerrainAngle(this.riderX), this.getTerrainSlope(this.riderX));
      }
    }

    // Distance & score progression
    const newDist = Math.max(this.distance, Math.floor((this.riderX - this.startX) / PIXELS_PER_METER));
    if (newDist > this.distance) {
      this.score += (newDist - this.distance) * this.combo * this.getEffectiveScoreMult() * (isFever ? 1.5 : 1);
      this.distance = newDist;
    }

    // Stage Victory Gate check!
    if (this.mode === 'stages' && this.riderX >= this.getFinishX()) {
      this.triggerVictory();
      return;
    }

    // Update chasing Sandstorm Wall (creates relentless thrilling tension!)
    this.updateStorm(dt, effSpeed, isFever);
    if (this.state !== 'PLAYING') return;

    // Update falling meteors
    this.updateMeteors(dt);
    if (this.state !== 'PLAYING') return;

    this.checkCollectibles(dt, isFever);
    this.checkRocks();
  }

  private updateStorm(dt: number, effSpeed: number, isFever: boolean): void {
    const stormFactor =
      this.difficulty.stormMult *
      (this.mode === 'stages' ? this.stage.stormSpeedFactor : 0.94 + Math.min(0.32, this.distance / 2800));
    const desiredStormSpeed = (BASE_SPEED + Math.min(155, this.distance * 0.14)) * effSpeed * (0.97 + (stormFactor - 1) * 0.35);

    // Storm naturally creeps slightly closer during slow climbs, retreats during fast boosts/fever
    const speedDelta = desiredStormSpeed - this.vx;
    const retreatBonus = isFever ? 38 : this.boostTimer > 0 ? 52 : 0;
    this.stormLag -= (speedDelta - retreatBonus) * dt * 0.42;

    // Gentle minimum creep pressure after 25m so suspense stays alive
    if (this.distance > 25 && this.boostTimer <= 0 && !isFever) {
      this.stormLag -= (12 + stormFactor * 10) * dt;
    }

    this.stormLag = Math.min(STORM_MAX_LAG, this.stormLag);
    this.stormDanger = Math.max(0, Math.min(1, 1 - (this.stormLag - 25) / (STORM_MAX_LAG - 80)));

    gameAudio.updateStormWind(this.stormDanger);

    if (this.stormLag <= 18) {
      if (this.shieldActive) {
        this.breakShield('دفعك الدرع خارج العاصفة!');
        this.pushStormBack(240);
        this.boostTimer = 1.6;
        this.vx = Math.max(this.vx, BASE_SPEED * 1.35);
        return;
      }
      this.triggerGameOver('storm');
    }
  }

  private updateMeteors(dt: number): void {
    const meteorsOn =
      (this.mode === 'stages' && this.stage.meteorsEnabled) ||
      (this.mode === 'endless' && this.distance > 210);

    // Don't spawn right over the finish gate
    const nearFinish = this.mode === 'stages' && this.riderX > this.getFinishX() - 320;

    if (meteorsOn && !nearFinish) {
      this.meteorCooldown -= dt;
      if (this.meteorCooldown <= 0) {
        const baseInterval =
          this.mode === 'stages'
            ? this.stage.meteorInterval
            : Math.max(2.6, 5.2 - this.distance / 900);
        this.meteorCooldown = baseInterval * (0.78 + Math.random() * 0.45);

        const targetX = this.riderX + this.vx * 1.12 + 100 + Math.random() * 140;
        const targetY = this.getTerrainHeight(targetX);
        const startX = targetX + 340;
        const startY = targetY - 560;

        this.meteors.push({
          targetX,
          targetY,
          x: startX,
          y: startY,
          startX,
          startY,
          phase: 'warning',
          timer: 0,
          duration: 0.92,
          radius: 26,
          dodged: false,
        });
        gameAudio.playMeteorWarning();
      }
    }

    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.timer += dt;

      if (m.phase === 'warning') {
        if (m.timer >= m.duration) {
          m.phase = 'falling';
          m.timer = 0;
          m.duration = 0.4;
        }
      } else if (m.phase === 'falling') {
        const t = Math.min(1, m.timer / m.duration);
        m.x = m.startX + (m.targetX - m.startX) * t;
        m.y = m.startY + (m.targetY - m.startY) * t;

        // Fiery meteor trail
        this.particles.push({
          x: m.x,
          y: m.y,
          vx: 80 + (Math.random() - 0.5) * 40,
          vy: -60 + (Math.random() - 0.5) * 40,
          size: 5 + Math.random() * 6,
          life: 0.28,
          maxLife: 0.28,
          color: Math.random() < 0.5 ? '#FF7A3D' : '#FFE07A',
          gravity: -40,
          kind: 'spark',
        });

        // Direct mid-air hit check
        const dx = this.riderX - m.x;
        const dy = (this.riderY - 18) - m.y;
        if (this.shieldGraceTimer <= 0 && dx * dx + dy * dy < 34 * 34) {
          this.meteors.splice(i, 1);
          if (this.shieldActive) {
            this.breakShield('صدّ الدرع الشظية!');
          } else {
            this.triggerGameOver('meteor');
          }
          return;
        }

        if (t >= 1) {
          m.phase = 'impact';
          m.timer = 0;
          m.duration = 0.45;
          this.addShake(9, 0.26);
          this.spawnRingWave(m.targetX, m.targetY - 6, '#FF9B54');
          this.spawnBurst(m.targetX, m.targetY - 8, 22, 'spark', '#FFB36B');
          this.spawnBurst(m.targetX, m.targetY - 4, 14, 'dust', '#E09F67');
          gameAudio.playMeteorImpact();

          // Blast radius hit check
          const bdx = Math.abs(this.riderX - m.targetX);
          const bdy = Math.abs((this.riderY - 14) - m.targetY);
          if (this.shieldGraceTimer <= 0 && bdx < 46 && bdy < 46) {
            if (this.shieldActive) {
              this.breakShield('صدّ الدرع الانفجار!');
            } else {
              this.triggerGameOver('meteor');
              return;
            }
          } else if (!m.dodged && bdx < 175) {
            m.dodged = true;
            const pts = Math.round(90 * this.combo * this.difficulty.scoreMult);
            this.score += pts;
            this.pushStormBack(32);
            this.triggerCallout('تفادٍ خطير!');
            this.spawnFloatingText(this.riderX, this.riderY - 52, `+${pts}`, '#FFD08A');
            gameAudio.playNearMiss();
          }
        }
      } else {
        if (m.timer >= m.duration) {
          this.meteors.splice(i, 1);
        }
      }
    }
  }

  private handleLanding(groundY: number, groundAngle: number, slope: number): void {
    this.riderY = groundY;
    this.grounded = true;
    this.airJumpsLeft = this.maxAirJumps;

    const angleDiff = Math.abs(this.normalizeAngle(this.angle - groundAngle));

    if (angleDiff > 1.72 && this.airTime > 0.28) {
      if (this.shieldActive) {
        this.breakShield('حماك درع الرياح!');
        this.vy = -340;
        this.grounded = false;
        this.angle = groundAngle;
        this.flipAccum = 0;
        this.flipCountThisJump = 0;
        return;
      }
      this.triggerGameOver('flip');
      return;
    }

    this.angle = groundAngle;
    this.vy = slope * this.vx;

    if (this.flipCountThisJump > 0) {
      const f = this.flipCountThisJump;
      this.totalFlips += f;
      this.perfectLandings += 1;
      this.bumpCombo(f);
      const pts = Math.round(180 * f * this.combo * this.difficulty.scoreMult);
      this.score += pts;
      this.vx = Math.min(MAX_SPEED * this.getEffectiveSpeedMult() + 90, this.vx + 135);
      this.boostTimer = 1.45;
      this.pushStormBack(55 * f);
      this.triggerCallout(f > 1 ? `شقلبة ×${f}!` : this.combo >= 4 ? 'سَراب الذهبي!' : 'هبوط مثالي!');
      this.spawnFloatingText(this.riderX, this.riderY - 52, `+${pts}`, '#FFE699');
      this.spawnBurst(this.riderX, this.riderY, 18, 'spark', this.theme.scarfSecondary);
      this.spawnRingWave(this.riderX, this.riderY - 6, this.theme.scarfSecondary);
      this.addShake(5, 0.16);
      gameAudio.playPerfect();
      gameAudio.vibrate(25);
    } else if (this.airTime > 0.45 && slope > 0.12 && angleDiff < 0.7) {
      this.perfectLandings += 1;
      this.bumpCombo(1);
      const pts = Math.round(75 * this.combo * this.difficulty.scoreMult);
      this.score += pts;
      this.vx = Math.min(MAX_SPEED * this.getEffectiveSpeedMult() + 60, this.vx + 75);
      this.boostTimer = Math.max(this.boostTimer, 0.95);
      this.pushStormBack(28);
      this.triggerCallout(this.combo >= 4 ? 'سَراب الذهبي!' : 'انسياب مثالي!');
      this.spawnFloatingText(this.riderX, this.riderY - 46, `+${pts}`, '#FFE699');
      this.spawnBurst(this.riderX, this.riderY, 12, 'dust', '#FDE2B3');
      gameAudio.playPerfect();
    } else if (this.airTime > 0.25) {
      this.spawnBurst(this.riderX, this.riderY, 8, 'dust', '#EED1A2');
    }

    this.airTime = 0;
    this.flipAccum = 0;
    this.flipCountThisJump = 0;
    this.flipInputActive = false;

    if (this.jumpBufferTimer > 0) {
      this.executeJump();
    }
  }

  private bumpCombo(amount = 1): void {
    this.combo = Math.min(6, this.combo + amount);
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = 1;
  }

  private checkCollectibles(dt: number, isFever: boolean): void {
    const rx = this.riderX;
    const ry = this.riderY - 22;
    const magLvl = this.abilities.magnet;
    const magnetRange =
      (magLvl === 0 ? 0 : 95 + magLvl * 45) +
      this.character.magnetBonus +
      (isFever ? 95 : 0);
    const doubleChance = this.abilities.goldenTouch * 0.25 + this.difficulty.lanternBonusChance;

    for (const l of this.lanterns) {
      if (l.collected) continue;
      const curY = l.y + Math.sin(this.worldTime * 3.2 + l.phase) * 5;
      const dx = rx - l.x;
      const dy = ry - curY;
      const distSq = dx * dx + dy * dy;

      if (magnetRange > 0 && distSq < magnetRange * magnetRange && distSq > 400) {
        const dist = Math.sqrt(distSq);
        const pull = 400 + magLvl * 115 + (isFever ? 90 : 0);
        l.x += (dx / dist) * pull * dt;
        l.y += (dy / dist) * pull * dt;
      }

      if (distSq < 40 * 40) {
        l.collected = true;
        const isDouble = doubleChance > 0 && Math.random() < doubleChance;
        const gain = isDouble ? 2 : 1;
        this.lanternsCollected += gain;
        this.score += 15 * gain * this.combo * this.getEffectiveScoreMult();
        this.comboTimer = Math.min(1, this.comboTimer + 0.16);
        this.pushStormBack(5);
        this.spawnBurst(l.x, curY, isDouble ? 12 : 8, 'spark', isDouble ? '#FFF6B8' : '#FFE28A');
        if (isDouble) {
          this.spawnFloatingText(l.x, curY - 18, '+2', '#FFF4A3');
        }
        gameAudio.playLantern();
      }
    }

    for (const r of this.rings) {
      if (r.passed) continue;
      const dx = r.x - rx;
      const dy = r.y - ry;
      if (Math.abs(dx) < 32 && Math.abs(dy) < r.radius + 14) {
        r.passed = true;
        this.ringsPassed += 1;
        this.bumpCombo(1);
        const pts = Math.round(120 * this.combo * this.getEffectiveScoreMult());
        this.score += pts;
        this.airJumpsLeft = this.maxAirJumps;
        this.boostTimer = 1.75;
        this.pushStormBack(70);
        this.vx = Math.min(MAX_SPEED * this.getEffectiveSpeedMult() + 95, this.vx + 125);
        this.vy = Math.min(this.vy, -190);
        this.triggerCallout(this.combo >= 4 ? 'سَراب الذهبي!' : 'عبور رائع!');
        this.spawnFloatingText(r.x, r.y - 44, `+${pts}`, '#FFF3C4');
        this.spawnRingWave(r.x, r.y, '#FFE599');
        this.spawnBurst(r.x, r.y, 18, 'spark', '#FFD772');
        this.addShake(4, 0.14);
        gameAudio.playRing();
        gameAudio.vibrate(20);
      }
    }

    for (const s of this.shieldOrbs) {
      if (s.collected) continue;
      const sy = s.y + Math.sin(this.worldTime * 2.8 + s.phase) * 7;
      const dx = s.x - rx;
      const dy = sy - ry;
      if (dx * dx + dy * dy < 38 * 38) {
        s.collected = true;
        this.shieldActive = true;
        this.triggerCallout('درع الرياح');
        this.spawnRingWave(s.x, sy, '#7DE2D1');
        this.spawnBurst(s.x, sy, 14, 'spark', '#A8F0DC');
        gameAudio.playShieldPickup();
      }
    }
  }

  private checkRocks(): void {
    if (this.shieldGraceTimer > 0) return;

    for (const rock of this.rocks) {
      const groundY = this.getTerrainHeight(rock.x);
      const hitW = rock.width * 0.34;
      const hitH = rock.height * 0.58;
      const dx = Math.abs(this.riderX - rock.x);
      const riderBottom = this.riderY - 4;
      const rockTop = groundY - hitH;

      if (dx < hitW + 10 && riderBottom > rockTop) {
        if (this.shieldActive) {
          this.breakShield('صدّ الدرع الصخرة!');
          rock.x = -99999;
          this.spawnBurst(this.riderX, this.riderY - 12, 20, 'spark', '#9FEFE0');
          return;
        }
        this.triggerGameOver('rock');
        return;
      }

      if (!rock.cleared && this.riderX > rock.x + rock.width * 0.6) {
        rock.cleared = true;
        if (!this.grounded && this.riderY < groundY - rock.height + 16 && this.riderY > groundY - 140) {
          const pts = Math.round(50 * this.combo * this.difficulty.scoreMult);
          this.score += pts;
          this.pushStormBack(22);
          this.spawnFloatingText(rock.x, groundY - rock.height - 22, `تفادٍ! +${pts}`, '#FFE8B6');
          gameAudio.playNearMiss();
        }
      }
    }
  }

  private breakShield(msg: string): void {
    this.shieldActive = false;
    this.shieldGraceTimer = 1.1 + this.abilities.startShield * 0.65;
    this.hitstopTimer = 0.05;
    this.addShake(9, 0.28);
    this.triggerCallout(msg);
    this.spawnRingWave(this.riderX, this.riderY - 20, '#7DE2D1');
    gameAudio.playShieldBreak();
    gameAudio.vibrate([30, 40, 30]);
  }

  private triggerVictory(): void {
    this.state = 'GAME_OVER';
    this.wonRun = true;
    this.pointerDown = false;
    this.flipInputActive = false;
    this.diveHeld = false;
    this.distance = this.stage.targetMeters;
    this.meteors = [];
    this.addShake(6, 0.22);
    this.spawnBurst(this.riderX, this.riderY - 40, 34, 'spark', '#FFE28A');
    this.spawnBurst(this.riderX, this.riderY - 60, 20, 'spark', '#9FEFE0');
    this.spawnRingWave(this.riderX, this.riderY - 30, '#FFE8A3');
    gameAudio.updateStormWind(0);
    gameAudio.playVictory();
    gameAudio.setMusicDucked(true);
    gameAudio.vibrate([40, 50, 70]);
    this.pushHud(true);

    this.callbacks.onRunEnd({
      won: true,
      score: Math.floor(this.score),
      distance: this.distance,
      lanterns: this.lanternsCollected,
      rings: this.ringsPassed,
      perfects: this.perfectLandings,
      flips: this.totalFlips,
      maxCombo: this.maxCombo,
    });
  }

  private triggerGameOver(reason: LoseReason): void {
    this.state = 'GAME_OVER';
    this.wonRun = false;
    this.pointerDown = false;
    this.flipInputActive = false;
    this.diveHeld = false;
    this.hitstopTimer = 0.09;
    this.addShake(14, 0.38);
    this.spawnBurst(this.riderX, this.riderY - 10, 26, 'dust', '#E5B27A');
    this.spawnBurst(this.riderX, this.riderY - 14, 16, 'spark', this.theme.scarfPrimary);
    gameAudio.updateStormWind(0);
    gameAudio.playCrash();
    gameAudio.setMusicDucked(true);
    gameAudio.vibrate([60, 40, 90]);
    this.pushHud(true);

    this.callbacks.onRunEnd({
      won: false,
      loseReason: reason,
      score: Math.floor(this.score),
      distance: this.distance,
      lanterns: this.lanternsCollected,
      rings: this.ringsPassed,
      perfects: this.perfectLandings,
      flips: this.totalFlips,
      maxCombo: this.maxCombo,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'ring') {
        p.size += dt * 195;
      } else {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy *= Math.pow(0.25, dt);
      if (f.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  private updateScarf(dt: number): void {
    if (this.scarf.length === 0) return;
    const nx = this.riderX + Math.sin(this.angle) * 34 - Math.cos(this.angle) * 4;
    const ny = this.riderY - Math.cos(this.angle) * 34 - Math.sin(this.angle) * 4;
    this.scarf[0].x = nx;
    this.scarf[0].y = ny;

    const segLen = 8.5;
    for (let i = 1; i < this.scarf.length; i++) {
      const prev = this.scarf[i - 1];
      const curr = this.scarf[i];
      curr.x -= Math.max(85, this.vx * 0.35) * dt;
      curr.y += Math.sin(this.worldTime * 15 + i * 0.7) * 28 * dt;

      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const d = Math.hypot(dx, dy) || 1;
      curr.x = prev.x + (dx / d) * segLen;
      curr.y = prev.y + (dy / d) * segLen;
    }
  }

  private updateBackdrop(dt: number): void {
    for (const c of this.clouds) {
      c.x -= c.speed * dt;
      if (c.x < -280) {
        c.x = this.width + 240 + Math.random() * 140;
        c.yRatio = 0.08 + Math.random() * 0.28;
      }
    }
    for (const b of this.birds) {
      b.x -= b.speed * dt;
      b.wingPhase += dt * 7.5;
      if (b.x < -120) {
        b.x = this.width + 180 + Math.random() * 240;
        b.y = 70 + Math.random() * (this.height * 0.28);
      }
    }
  }

  private getCurrentPalette(): { palette: SkyPalette; index: number } {
    let cyclePos: number;
    if (this.state === 'TITLE_MENU') {
      cyclePos = (this.worldTime * 0.03) % SKY_PALETTES.length;
    } else if (this.mode === 'stages') {
      // Gently progress mood across the stage starting from the stage's signature sky
      const progress = Math.min(1, this.distance / Math.max(1, this.stage.targetMeters));
      cyclePos = (this.stage.skyIndex + progress * 0.85) % SKY_PALETTES.length;
    } else {
      cyclePos = (this.distance / CYCLE_METERS) % SKY_PALETTES.length;
    }
    const i0 = Math.floor(cyclePos);
    const i1 = (i0 + 1) % SKY_PALETTES.length;
    const frac = cyclePos - i0;
    const t = frac * frac * (3 - 2 * frac);
    return {
      palette: lerpPalette(SKY_PALETTES[i0], SKY_PALETTES[i1], t),
      index: i0,
    };
  }

  private pushHud(force: boolean): void {
    if (!force && this.worldTime - this.lastHudPush < 0.065) return;
    this.lastHudPush = this.worldTime;
    const { index } = this.getCurrentPalette();
    this.callbacks.onHudUpdate({
      state: this.state,
      mode: this.mode,
      stageId: this.stage.id,
      stageTarget: this.stage.targetMeters,
      score: Math.floor(this.score),
      distance: this.distance,
      lanterns: this.lanternsCollected,
      combo: this.combo,
      comboTimer: Math.max(0, Math.min(1, this.comboTimer)),
      hasShield: this.shieldActive,
      airJumpsLeft: this.airJumpsLeft,
      maxAirJumps: this.maxAirJumps,
      canAirJump: this.airJumpsLeft > 0,
      isGrounded: this.grounded,
      timeOfDayIndex: index,
      speedRatio: Math.max(0, Math.min(1, (this.vx - BASE_SPEED) / (MAX_SPEED - BASE_SPEED))),
      stormDanger: this.stormDanger,
      isFever: this.combo >= 4,
      meteorWarning: this.meteors.some((m) => m.phase === 'warning'),
      callout: this.callout,
      calloutId: this.calloutId,
    });
  }

  private normalizeAngle(a: number): number {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // ===================== RENDERING =====================

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const { palette } = this.getCurrentPalette();

    this.drawSkyAndCelestial(ctx, palette);
    this.drawClouds(ctx, palette);
    this.drawBirds(ctx, palette);
    this.drawParallaxMountains(ctx, palette);

    const shakeX = this.shakeTime > 0 ? (Math.random() - 0.5) * 2 * this.shakeMag : 0;
    const shakeY = this.shakeTime > 0 ? (Math.random() - 0.5) * 2 * this.shakeMag : 0;

    ctx.save();
    ctx.translate(this.width * 0.5 + shakeX, this.height * 0.56 + shakeY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    if (this.mode === 'stages') {
      this.drawFinishGate(ctx, 'back');
    }
    this.drawRings(ctx, palette, 'back');
    this.drawTerrain(ctx, palette);
    this.drawRocks(ctx, palette);
    this.drawLanterns(ctx, palette);
    this.drawShieldOrbs(ctx);
    this.drawMeteors(ctx);
    this.drawRiderShadow(ctx);
    this.drawScarf(ctx);
    this.drawRider(ctx);
    this.drawRings(ctx, palette, 'front');
    if (this.mode === 'stages') {
      this.drawFinishGate(ctx, 'front');
    }
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // Screen-space chasing Sandstorm Wall!
    if (this.state === 'PLAYING' || this.state === 'PAUSED') {
      this.drawSandstormWall(ctx);
    }

    // Subtle speed lines during boost or Mirage Rush
    if ((this.boostTimer > 0 || this.combo >= 4) && this.state === 'PLAYING') {
      this.drawSpeedLines(ctx, this.combo >= 4);
    }

    ctx.restore();
  }

  private drawFinishGate(ctx: CanvasRenderingContext2D, layer: 'back' | 'front'): void {
    const fx = this.getFinishX();
    const viewW = this.width / this.camZoom;
    if (fx < this.camX - viewW * 0.8 || fx > this.camX + viewW * 0.9) return;
    const gy = this.getTerrainHeight(fx);

    ctx.save();
    ctx.translate(fx, gy);

    if (layer === 'back') {
      // Glowing Oasis beacon light pillar into the sky
      const pillar = ctx.createLinearGradient(0, -480, 0, 10);
      pillar.addColorStop(0, 'rgba(255, 232, 150, 0)');
      pillar.addColorStop(1, 'rgba(255, 224, 130, 0.34)');
      ctx.fillStyle = pillar;
      ctx.fillRect(-52, -480, 104, 490);

      // Left sandstone pillar
      ctx.fillStyle = '#593327';
      ctx.fillRect(-38, -175, 18, 185);
      ctx.fillStyle = '#F2C078';
      ctx.fillRect(-42, -182, 26, 12);
    } else {
      // Right sandstone pillar & ornate arch crown
      ctx.fillStyle = '#7A4633';
      ctx.fillRect(20, -175, 18, 185);
      ctx.fillStyle = '#F7D291';
      ctx.fillRect(16, -182, 26, 12);

      // Arch top
      ctx.strokeStyle = '#F5C471';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(0, -175, 38, 52, 0, Math.PI, 0);
      ctx.stroke();

      // Fluttering celebratory banner
      const wave = Math.sin(this.worldTime * 7) * 8;
      ctx.fillStyle = '#D94338';
      ctx.beginPath();
      ctx.moveTo(30, -175);
      ctx.quadraticCurveTo(62, -170 + wave, 86, -162 - wave * 0.5);
      ctx.lineTo(74, -148 - wave * 0.4);
      ctx.quadraticCurveTo(54, -152 + wave, 30, -156);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawMeteors(ctx: CanvasRenderingContext2D): void {
    for (const m of this.meteors) {
      if (m.phase === 'warning') {
        const t = m.timer / m.duration;
        const pulse = 0.55 + 0.45 * Math.sin(this.worldTime * 22);
        // Dashed trajectory preview line
        ctx.save();
        ctx.strokeStyle = `rgba(255, 145, 77, ${0.35 + t * 0.4})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(m.startX, m.startY);
        ctx.lineTo(m.targetX, m.targetY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Ground warning ring expanding/contracting
        ctx.fillStyle = `rgba(255, 94, 58, ${0.28 * pulse})`;
        ctx.strokeStyle = `rgba(255, 198, 120, ${0.85 * pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(m.targetX, m.targetY + 2, 34 * (1 - t * 0.3), 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (m.phase === 'falling') {
        ctx.save();
        ctx.translate(m.x, m.y);
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 38);
        g.addColorStop(0, 'rgba(255, 240, 175, 0.95)');
        g.addColorStop(0.45, 'rgba(255, 115, 55, 0.72)');
        g.addColorStop(1, 'rgba(255, 70, 35, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 38, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#3B1D17';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFCF70';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawSandstormWall(ctx: CanvasRenderingContext2D): void {
    const danger = this.stormDanger;
    if (danger <= 0.04) return;

    // Wall sweeps in from left screen edge toward rider as danger approaches 1
    const baseWallW = Math.min(this.width * 0.42, 22 + danger * (this.width * 0.36));
    const grad = ctx.createLinearGradient(0, 0, baseWallW + 50, 0);
    grad.addColorStop(0, `rgba(68, 22, 16, ${Math.min(0.95, 0.35 + danger * 0.65)})`);
    grad.addColorStop(0.55, `rgba(168, 66, 36, ${0.22 + danger * 0.56})`);
    grad.addColorStop(1, 'rgba(220, 128, 62, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, baseWallW + 50, this.height);

    // Billowing vortex clouds along storm front
    const puffs = 7;
    for (let i = 0; i < puffs; i++) {
      const py = (i / (puffs - 1)) * this.height + Math.sin(this.worldTime * 3.5 + i * 1.4) * 28;
      const px = baseWallW * 0.55 + Math.cos(this.worldTime * 4.2 + i * 2) * (16 + danger * 18);
      const r = 55 + danger * 58 + (i % 2) * 18;
      const pGrad = ctx.createRadialGradient(px, py, 8, px, py, r);
      pGrad.addColorStop(0, `rgba(194, 78, 42, ${0.18 + danger * 0.38})`);
      pGrad.addColorStop(1, 'rgba(194, 78, 42, 0)');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Danger vignette flash on top/bottom edges when storm is dangerously close
    if (danger > 0.65) {
      const pulse = 0.5 + 0.5 * Math.sin(this.worldTime * 11);
      ctx.strokeStyle = `rgba(255, 112, 67, ${(danger - 0.65) * 0.9 * pulse})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, this.width, this.height);
    }
  }

  private drawSkyAndCelestial(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    const grad = ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, rgb(p.skyTop));
    grad.addColorStop(0.52, rgb(p.skyMid));
    grad.addColorStop(1, rgb(p.skyHorizon));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    if (p.starAlpha > 0.02) {
      ctx.fillStyle = '#FFF9E8';
      for (const s of this.stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(this.worldTime * s.twinkleSpeed + s.twinklePhase);
        ctx.globalAlpha = p.starAlpha * twinkle;
        ctx.beginPath();
        ctx.arc(s.xRatio * this.width, s.yRatio * this.height, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    const sunX = this.width * 0.72;
    const sunY = this.height * 0.28;
    const sunR = Math.min(this.width, this.height) * 0.085;

    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 4.2);
    glow.addColorStop(0, rgb(p.sunGlow, 0.55));
    glow.addColorStop(0.45, rgb(p.sunGlow, 0.16));
    glow.addColorStop(1, rgb(p.sunGlow, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 4.2, 0, Math.PI * 2);
    ctx.fill();

    if (p.moonAlpha > 0.55) {
      ctx.save();
      ctx.fillStyle = rgb(p.sunColor);
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgb(p.skyTop);
      ctx.beginPath();
      ctx.arc(sunX - sunR * 0.28, sunY - sunR * 0.12, sunR * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = rgb(p.sunColor);
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawClouds(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    if (p.cloudAlpha <= 0.02) return;
    ctx.fillStyle = rgb(p.cloud, p.cloudAlpha);
    for (const c of this.clouds) {
      const y = c.yRatio * this.height;
      const w = 110 * c.scale;
      const h = 22 * c.scale;
      ctx.beginPath();
      ctx.roundRect(c.x, y, w, h, h * 0.5);
      ctx.roundRect(c.x + w * 0.2, y - h * 0.55, w * 0.52, h * 0.9, h * 0.45);
      ctx.fill();
    }
  }

  private drawBirds(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    ctx.strokeStyle = rgb(p.ruin, 0.55);
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    for (const b of this.birds) {
      const flap = Math.sin(b.wingPhase) * 6 * b.scale;
      const s = 9 * b.scale;
      ctx.beginPath();
      ctx.moveTo(b.x - s, b.y + flap);
      ctx.quadraticCurveTo(b.x - s * 0.4, b.y - 4 * b.scale, b.x, b.y);
      ctx.quadraticCurveTo(b.x + s * 0.4, b.y - 4 * b.scale, b.x + s, b.y + flap);
      ctx.stroke();
    }
  }

  private drawParallaxMountains(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    this.drawRidgeLayer(ctx, 0.08, this.height * 0.62, 58, 0.0022, rgb(p.farMesa), 1.3);
    this.drawRidgeLayer(ctx, 0.18, this.height * 0.7, 50, 0.0031, rgb(p.midDune), 3.1, true, p);
    this.drawRidgeLayer(ctx, 0.34, this.height * 0.78, 42, 0.0044, rgb(p.nearDune), 5.6);
  }

  private drawRidgeLayer(
    ctx: CanvasRenderingContext2D,
    parallax: number,
    baseY: number,
    amp: number,
    freq: number,
    color: string,
    seed: number,
    addSilhouettes = false,
    p?: SkyPalette
  ): void {
    const offset = this.camX * parallax;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    const step = 18;
    for (let sx = 0; sx <= this.width + step; sx += step) {
      const wx = sx + offset;
      const y = baseY + Math.sin(wx * freq + seed) * amp + Math.sin(wx * freq * 2.1 + seed * 2) * (amp * 0.35);
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();
    ctx.fill();

    if (addSilhouettes && p) {
      const spacing = 420;
      const firstIndex = Math.floor((offset - 120) / spacing);
      const lastIndex = Math.ceil((offset + this.width + 120) / spacing);
      ctx.fillStyle = rgb(p.ruin, 0.65);

      for (let i = firstIndex; i <= lastIndex; i++) {
        const wx = i * spacing + ((Math.abs(i * 197) % 130) - 65);
        const sx = wx - offset;
        const gy = baseY + Math.sin(wx * freq + seed) * amp + Math.sin(wx * freq * 2.1 + seed * 2) * (amp * 0.35);
        if (Math.abs(i) % 3 === 0) {
          this.drawPalmSilhouette(ctx, sx, gy + 4, 28 + (Math.abs(i * 31) % 14));
        } else if (Math.abs(i) % 4 === 1) {
          this.drawRuinedArch(ctx, sx, gy + 6, 36);
        }
      }
    }
  }

  private drawPalmSilhouette(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(6, -h * 0.55, 2, -h);
    ctx.stroke();

    ctx.translate(2, -h);
    ctx.lineWidth = 2.4;
    for (let a = -2.5; a <= 0.7; a += 0.65) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a) * 14, Math.sin(a) * 8 - 4, Math.cos(a) * 20, Math.sin(a) * 10 + 9);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRuinedArch(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillRect(-size * 0.5, -size * 0.85, size * 0.22, size * 0.9);
    ctx.fillRect(size * 0.28, -size * 0.65, size * 0.22, size * 0.7);
    ctx.beginPath();
    ctx.arc(0, -size * 0.65, size * 0.42, Math.PI, Math.PI * 1.9);
    ctx.lineWidth = size * 0.14;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.stroke();
    ctx.restore();
  }

  private drawTerrain(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    const viewW = this.width / this.camZoom;
    const viewH = this.height / this.camZoom;
    const leftX = this.camX - viewW * 0.62;
    const rightX = this.camX + viewW * 0.62;
    const bottomY = this.camY + viewH * 0.72;
    const step = 14;

    const sandGrad = ctx.createLinearGradient(0, this.camY, 0, bottomY);
    sandGrad.addColorStop(0, rgb(p.sandTop));
    sandGrad.addColorStop(0.45, rgb(p.sandShadow));
    sandGrad.addColorStop(1, rgb(p.rock));

    ctx.fillStyle = sandGrad;
    ctx.beginPath();
    ctx.moveTo(leftX, bottomY);
    for (let x = leftX; x <= rightX + step; x += step) {
      ctx.lineTo(x, this.getTerrainHeight(x));
    }
    ctx.lineTo(rightX + step, bottomY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = rgb(p.sandHighlight, 0.9);
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    for (let x = leftX; x <= rightX + step; x += step) {
      const y = this.getTerrainHeight(x) + 1.5;
      if (x === leftX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = rgb(p.sandHighlight, 0.22);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = leftX; x <= rightX + step; x += step) {
      const y = this.getTerrainHeight(x) + 28 + Math.sin(x * 0.012) * 5;
      if (x === leftX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  private drawRocks(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    const viewW = this.width / this.camZoom;
    for (const r of this.rocks) {
      if (r.x < this.camX - viewW * 0.7 || r.x > this.camX + viewW * 0.7) continue;
      const gy = this.getTerrainHeight(r.x);
      const slopeAngle = this.getTerrainAngle(r.x) * 0.65;

      ctx.save();
      ctx.translate(r.x, gy + 5);
      ctx.rotate(slopeAngle);

      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(2, 1, r.width * 0.62, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = rgb(p.rock);
      ctx.beginPath();
      ctx.moveTo(-r.width * 0.56, 4);
      ctx.lineTo(-r.width * 0.42, -r.height * 0.72);
      ctx.lineTo(-r.width * 0.08, -r.height);
      ctx.lineTo(r.width * 0.36, -r.height * 0.82);
      ctx.lineTo(r.width * 0.58, 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = rgb(p.rockHighlight, 0.82);
      ctx.beginPath();
      ctx.moveTo(-r.width * 0.08, -r.height);
      ctx.lineTo(r.width * 0.36, -r.height * 0.82);
      ctx.lineTo(r.width * 0.16, -r.height * 0.25);
      ctx.lineTo(-r.width * 0.06, -r.height * 0.35);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  private drawLanterns(ctx: CanvasRenderingContext2D, p: SkyPalette): void {
    const viewW = this.width / this.camZoom;
    for (const l of this.lanterns) {
      if (l.collected || l.x < this.camX - viewW * 0.68 || l.x > this.camX + viewW * 0.68) continue;
      const ly = l.y + Math.sin(this.worldTime * 3.2 + l.phase) * 5;
      const glowRadius = 24 + Math.sin(this.worldTime * 5 + l.phase) * 3;

      ctx.save();
      ctx.translate(l.x, ly);

      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, glowRadius);
      glow.addColorStop(0, `rgba(255, 232, 145, ${0.75 * p.lanternGlow + 0.18})`);
      glow.addColorStop(1, 'rgba(255, 190, 75, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFE48B';
      ctx.strokeStyle = '#9A5B1F';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(8, -2);
      ctx.lineTo(6, 9);
      ctx.lineTo(0, 12);
      ctx.lineTo(-6, 9);
      ctx.lineTo(-8, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFDF0';
      ctx.beginPath();
      ctx.arc(0, 1, 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  private drawShieldOrbs(ctx: CanvasRenderingContext2D): void {
    for (const s of this.shieldOrbs) {
      if (s.collected) continue;
      const sy = s.y + Math.sin(this.worldTime * 2.8 + s.phase) * 7;
      ctx.save();
      ctx.translate(s.x, sy);

      const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 28);
      g.addColorStop(0, 'rgba(130, 240, 222, 0.85)');
      g.addColorStop(1, 'rgba(72, 212, 184, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(this.worldTime * 1.4);
      ctx.strokeStyle = '#DFFCF6';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(13, 0);
      ctx.lineTo(0, 13);
      ctx.lineTo(-13, 0);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#48D4B8';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawRings(ctx: CanvasRenderingContext2D, p: SkyPalette, layer: 'back' | 'front'): void {
    const viewW = this.width / this.camZoom;
    for (const r of this.rings) {
      if (r.x < this.camX - viewW * 0.7 || r.x > this.camX + viewW * 0.7) continue;
      ctx.save();
      ctx.translate(r.x, r.y);
      const pulse = 1 + Math.sin(this.worldTime * 4 + r.pulse) * 0.04;
      ctx.scale(pulse, pulse);

      ctx.strokeStyle = r.passed ? 'rgba(255, 226, 145, 0.35)' : `rgba(255, 214, 112, ${0.7 + p.lanternGlow * 0.25})`;
      ctx.lineWidth = r.passed ? 4 : 7;
      ctx.beginPath();
      if (layer === 'back') {
        ctx.ellipse(0, 0, 16, r.radius, 0, Math.PI * 0.5, Math.PI * 1.5);
      } else {
        ctx.ellipse(0, 0, 16, r.radius, 0, -Math.PI * 0.5, Math.PI * 0.5);
      }
      ctx.stroke();

      if (!r.passed) {
        ctx.strokeStyle = 'rgba(255, 250, 220, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (layer === 'back') {
          ctx.ellipse(0, 0, 16, r.radius, 0, Math.PI * 0.5, Math.PI * 1.5);
        } else {
          ctx.ellipse(0, 0, 16, r.radius, 0, -Math.PI * 0.5, Math.PI * 0.5);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawRiderShadow(ctx: CanvasRenderingContext2D): void {
    const groundY = this.getTerrainHeight(this.riderX);
    const heightAbove = Math.max(0, groundY - this.riderY);
    const scale = Math.max(0.25, 1 - heightAbove / 260);
    const alpha = Math.max(0.06, 0.3 * scale);

    ctx.save();
    ctx.translate(this.riderX, groundY + 3);
    ctx.rotate(this.getTerrainAngle(this.riderX));
    ctx.fillStyle = `rgba(25, 12, 8, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawScarf(ctx: CanvasRenderingContext2D): void {
    if (this.scarf.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (this.boostTimer > 0 || this.combo >= 4) {
      ctx.strokeStyle = this.combo >= 4 ? 'rgba(255, 226, 130, 0.7)' : this.theme.glow;
      ctx.lineWidth = this.combo >= 4 ? 14 : 11;
      ctx.beginPath();
      ctx.moveTo(this.scarf[0].x, this.scarf[0].y);
      for (let i = 1; i < this.scarf.length; i++) {
        ctx.lineTo(this.scarf[i].x, this.scarf[i].y);
      }
      ctx.stroke();
    }

    for (let i = 0; i < this.scarf.length - 1; i++) {
      const a = this.scarf[i];
      const b = this.scarf[i + 1];
      const t = i / (this.scarf.length - 1);
      ctx.strokeStyle = i % 3 === 2 ? this.theme.scarfSecondary : this.theme.scarfPrimary;
      ctx.lineWidth = Math.max(2, 6.8 * (1 - t * 0.58));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRider(ctx: CanvasRenderingContext2D): void {
    const ch = this.character;
    ctx.save();
    ctx.translate(this.riderX, this.riderY);
    ctx.rotate(this.angle);

    // Mirage Rush golden aura
    if (this.combo >= 4 && this.state === 'PLAYING') {
      const aura = ctx.createRadialGradient(0, -18, 6, 0, -18, 44);
      aura.addColorStop(0, 'rgba(255, 232, 138, 0.48)');
      aura.addColorStop(1, 'rgba(255, 200, 80, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -18, 44, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.shieldActive) {
      const pulse = 1 + Math.sin(this.worldTime * 6) * 0.05;
      ctx.save();
      ctx.strokeStyle = 'rgba(130, 240, 222, 0.85)';
      ctx.fillStyle = 'rgba(72, 212, 184, 0.14)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -20, 34 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Desert sled / cart base runner
    ctx.strokeStyle = ch.cartRunner;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-25, -1.5);
    ctx.lineTo(18, -2);
    ctx.quadraticCurveTo(28, -4, 30, -14);
    ctx.stroke();

    // Small support struts between runner and cart hull
    ctx.strokeStyle = ch.cartRunner;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-14, -2);
    ctx.lineTo(-12, -9);
    ctx.moveTo(10, -2);
    ctx.lineTo(12, -9);
    ctx.stroke();

    // Desert cart / chariot body
    ctx.fillStyle = ch.cartColor;
    ctx.beginPath();
    ctx.moveTo(-20, -8);
    ctx.lineTo(-17, -19);
    ctx.lineTo(14, -18);
    ctx.lineTo(23, -12);
    ctx.lineTo(18, -7);
    ctx.closePath();
    ctx.fill();

    // Gold/metal trim along cart side
    ctx.strokeStyle = ch.trimColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-17, -13);
    ctx.lineTo(18, -12);
    ctx.stroke();

    // Glowing front lantern on cart prow
    ctx.fillStyle = '#FFE48B';
    ctx.beginPath();
    ctx.arc(21, -14, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Driver torso & cloak standing inside the cart
    ctx.fillStyle = ch.bodyColor;
    ctx.beginPath();
    ctx.moveTo(-8, -17);
    ctx.lineTo(-5, -34);
    ctx.lineTo(5, -34);
    ctx.lineTo(7, -17);
    ctx.closePath();
    ctx.fill();

    // Cloak trim sash
    ctx.strokeStyle = ch.trimColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -24);
    ctx.lineTo(6, -26);
    ctx.stroke();

    // Head
    ctx.fillStyle = ch.bodyColor;
    ctx.beginPath();
    ctx.arc(1, -40, 7, 0, Math.PI * 2);
    ctx.fill();

    // Character-specific headgear / crest
    if (ch.id === 'falcon') {
      // Swept golden falcon wings crest
      ctx.fillStyle = '#FFD67A';
      ctx.beginPath();
      ctx.moveTo(0, -45);
      ctx.lineTo(-12, -52);
      ctx.lineTo(-6, -42);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F5B041';
      ctx.beginPath();
      ctx.moveTo(5, -45);
      ctx.lineTo(11, -41);
      ctx.lineTo(5, -39);
      ctx.closePath();
      ctx.fill();
    } else if (ch.id === 'guardian') {
      // Royal emerald turban & glowing teal gem
      ctx.fillStyle = '#1E9E89';
      ctx.beginPath();
      ctx.ellipse(1, -44, 8.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9FEFE0';
      ctx.beginPath();
      ctx.arc(4, -44, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (ch.id === 'phantom') {
      // Glowing crescent indigo hood & eyes
      ctx.strokeStyle = '#C7D2FF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(1, -48, 5, 0.25 * Math.PI, 1.35 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = '#9EB0FF';
      ctx.beginPath();
      ctx.arc(5, -40, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Nomad headband
      ctx.strokeStyle = this.theme.scarfPrimary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-5, -42);
      ctx.lineTo(7, -41);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5 * alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.kind === 'dust' ? 1.2 - alpha * 0.3 : alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.font = '700 18px Cairo, sans-serif';
    ctx.textAlign = 'center';
    for (const f of this.floatingTexts) {
      const alpha = Math.max(0, f.life / f.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(20, 10, 6, 0.45)';
      ctx.fillText(f.text, f.x + 1, f.y + 1.5);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D, isFever: boolean): void {
    ctx.save();
    ctx.strokeStyle = isFever ? 'rgba(255, 226, 130, 0.36)' : 'rgba(255, 244, 214, 0.22)';
    ctx.lineWidth = isFever ? 2.2 : 1.6;
    const count = isFever ? 9 : 6;
    for (let i = 0; i < count; i++) {
      const y = (this.worldTime * 210 + i * 119) % this.height;
      const x = this.width - ((this.worldTime * 1550 + i * 280) % (this.width + 200));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (isFever ? 115 : 85), y);
      ctx.stroke();
    }
    ctx.restore();
  }
}
