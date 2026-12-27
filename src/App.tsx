/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { EventDrawer } from './components/EventDrawer';
import { GameHud } from './components/GameHud';
import { GameOverOverlay } from './components/GameOverOverlay';
import { MissionsDrawer } from './components/MissionsDrawer';
import { PauseOverlay } from './components/PauseOverlay';
import { ShopDrawer } from './components/ShopDrawer';
import { StagesDrawer } from './components/StagesDrawer';
import { TitleOverlay } from './components/TitleOverlay';
import { gameAudio } from './game/audio';
import { evaluateDailyChallenges } from './game/daily';
import { DesertGameEngine } from './game/engine';
import { addEventProgress, ensureActiveEvent } from './game/events';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { checkCompletedMissions, loadSave, writeSave } from './game/storage';
import { ABILITIES, CHARACTERS, getStage, RIDER_THEMES, STAGES } from './game/themes';
import type {
  AbilityId,
  CharacterId,
  DifficultyId,
  GameMode,
  HudSnapshot,
  RiderThemeId,
  RunSummary,
  SavedData,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  state: 'TITLE_MENU',
  mode: 'stages',
  stageId: 1,
  stageTarget: STAGES[0].targetMeters,
  score: 0,
  distance: 0,
  lanterns: 0,
  combo: 1,
  comboTimer: 0,
  hasShield: false,
  airJumpsLeft: 1,
  maxAirJumps: 1,
  canAirJump: true,
  isGrounded: true,
  timeOfDayIndex: 0,
  speedRatio: 0,
  stormDanger: 0,
  isFever: false,
  meteorWarning: false,
  callout: '',
  calloutId: 0,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DesertGameEngine | null>(null);
  const saveRef = useRef<SavedData>(loadSave());

  const [save, setSave] = useState<SavedData>(saveRef.current);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [drawer, setDrawer] = useState<'none' | 'stages' | 'event' | 'shop' | 'missions'>('none');
  const isOnline = useOnlineStatus();

  const persistSave = useCallback((next: SavedData) => {
    saveRef.current = next;
    setSave(next);
    writeSave(next);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    gameAudio.setMuted(saveRef.current.muted);
    gameAudio.setMusicMuted(saveRef.current.musicMuted);

    const engine = new DesertGameEngine(canvas, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onRunEnd: (stats) => {
        const current = saveRef.current;
        const next: SavedData = {
          ...current,
          unlockedThemes: [...current.unlockedThemes],
          completedMissions: [...current.completedMissions],
          abilities: { ...current.abilities },
          stageStars: { ...current.stageStars },
          daily: current.daily
            ? {
                ...current.daily,
                completedIds: [...current.daily.completedIds],
                progress: { ...current.daily.progress },
              }
            : current.daily,
          event: current.event
            ? {
                ...current.event,
                claimedTiers: [...current.event.claimedTiers],
              }
            : current.event,
          stats: { ...current.stats },
        };

        const isNewBestScore = stats.score > next.bestScore;
        const isNewBestDistance = stats.distance > next.bestDistance;

        if (isNewBestScore) next.bestScore = stats.score;
        if (isNewBestDistance) next.bestDistance = stats.distance;

        next.totalLanterns += stats.lanterns;
        next.stats.totalLanternsEarned += stats.lanterns;
        next.stats.totalRingsPassed += stats.rings;
        next.stats.totalPerfects += stats.perfects;
        next.stats.totalFlips += stats.flips;
        next.stats.runsPlayed += 1;

        let starsEarned = 0;
        let stageReward = 0;
        let campaignJustCompleted = false;
        const activeStage = getStage(current.selectedStage);

        if (current.mode === 'stages' && stats.won) {
          starsEarned = 1;
          if (stats.lanterns >= activeStage.star2Lanterns) starsEarned = 2;
          if (stats.score >= activeStage.star3Score) starsEarned = 3;

          const prevStars = next.stageStars[activeStage.id] ?? 0;
          if (starsEarned > prevStars) {
            next.stageStars[activeStage.id] = starsEarned;
          }

          // First clear awards full reward; replays award smaller bonus
          stageReward = prevStars === 0 ? activeStage.rewardLanterns : Math.round(activeStage.rewardLanterns * 0.3);
          next.totalLanterns += stageReward;
          next.stats.totalLanternsEarned += stageReward;

          if (activeStage.id < STAGES.length && next.unlockedStage <= activeStage.id) {
            next.unlockedStage = activeStage.id + 1;
          }
          if (activeStage.id === STAGES.length && !next.campaignCompleted) {
            next.campaignCompleted = true;
            campaignJustCompleted = true;
          }
        }

        const { completedNow, bonusLanterns } = checkCompletedMissions(next, stats);
        if (bonusLanterns > 0) {
          next.totalLanterns += bonusLanterns;
          next.stats.totalLanternsEarned += bonusLanterns;
        }

        const dailyRes = evaluateDailyChallenges(next, stats);
        if (dailyRes.rewardLanterns > 0) {
          next.totalLanterns += dailyRes.rewardLanterns;
          next.stats.totalLanternsEarned += dailyRes.rewardLanterns;
        }

        addEventProgress(next, stats);

        persistSave(next);
        setSummary({
          ...stats,
          mode: current.mode,
          stageId: current.mode === 'stages' ? activeStage.id : undefined,
          stageName: current.mode === 'stages' ? activeStage.name : undefined,
          stageTarget: current.mode === 'stages' ? activeStage.targetMeters : undefined,
          starsEarned,
          stageReward,
          campaignJustCompleted,
          difficulty: current.difficulty,
          isNewBestScore,
          isNewBestDistance,
          completedNow,
          bonusLanterns,
          dailyCompletedNow: dailyRes.completedNow,
          dailyBonusEarned: dailyRes.fullBonusEarned,
          dailyRewardLanterns: dailyRes.rewardLanterns,
        });
      },
    });

    engine.setTheme(saveRef.current.selectedTheme);
    engine.setCharacter(saveRef.current.selectedCharacter);
    engine.setDifficulty(saveRef.current.difficulty);
    engine.setModeAndStage(saveRef.current.mode, saveRef.current.selectedStage);
    engine.setAbilities(saveRef.current.abilities);
    engine.start();
    engineRef.current = engine;

    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, [persistSave]);

  // Keyboard support for desktop / tablets
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (e.repeat) return;
        if (hud.state === 'TITLE_MENU' && drawer === 'none') {
          setSummary(null);
          engine.startGame();
        } else if (hud.state === 'GAME_OVER') {
          setSummary(null);
          engine.startGame();
        } else if (hud.state === 'PLAYING') {
          engine.handlePressStart();
        }
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        engine.setDive(true);
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (!e.repeat && hud.state === 'PLAYING') {
          engine.triggerAirBoost();
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (drawer !== 'none') {
          setDrawer('none');
          return;
        }
        if (hud.state === 'PLAYING' || hud.state === 'PAUSED') {
          engine.togglePause();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        engine.handlePressEnd();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        engine.setDive(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [hud.state, drawer]);

  const handleStart = useCallback(() => {
    setDrawer('none');
    setSummary(null);
    engineRef.current?.setModeAndStage(saveRef.current.mode, saveRef.current.selectedStage);
    engineRef.current?.startGame();
  }, []);

  const handleNextStage = useCallback(() => {
    const current = saveRef.current;
    const nextStageId = Math.min(STAGES.length, current.selectedStage + 1);
    const next: SavedData = {
      ...current,
      mode: 'stages',
      selectedStage: nextStageId,
    };
    persistSave(next);
    setSummary(null);
    engineRef.current?.setModeAndStage('stages', nextStageId);
    engineRef.current?.startGame();
  }, [persistSave]);

  const handleReturnMenu = useCallback(() => {
    setDrawer('none');
    setSummary(null);
    gameAudio.playClick();
    engineRef.current?.returnToMenu();
  }, []);

  const handleTogglePause = useCallback(() => {
    gameAudio.playClick();
    engineRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !saveRef.current.muted;
    gameAudio.setMuted(nextMuted);
    if (!nextMuted) {
      gameAudio.unlock();
      gameAudio.playClick();
    }
    persistSave({ ...saveRef.current, muted: nextMuted });
  }, [persistSave]);

  const handleToggleMusic = useCallback(() => {
    const nextMusicMuted = !saveRef.current.musicMuted;
    gameAudio.unlock();
    gameAudio.setMusicMuted(nextMusicMuted);
    gameAudio.playClick();
    persistSave({ ...saveRef.current, musicMuted: nextMusicMuted });
  }, [persistSave]);

  const handleChangeMode = useCallback(
    (mode: GameMode) => {
      gameAudio.unlock();
      gameAudio.playClick();
      const next: SavedData = { ...saveRef.current, mode };
      persistSave(next);
      engineRef.current?.setModeAndStage(mode, next.selectedStage);
    },
    [persistSave]
  );

  const handleSelectStage = useCallback(
    (stageId: number, autoStart = false) => {
      if (stageId > saveRef.current.unlockedStage) return;
      gameAudio.unlock();
      gameAudio.playClick();
      const next: SavedData = {
        ...saveRef.current,
        mode: 'stages',
        selectedStage: stageId,
      };
      persistSave(next);
      engineRef.current?.setModeAndStage('stages', stageId);
      if (autoStart) {
        setDrawer('none');
        setSummary(null);
        engineRef.current?.startGame();
      }
    },
    [persistSave]
  );

  const handleChangeDifficulty = useCallback(
    (difficulty: DifficultyId) => {
      gameAudio.unlock();
      gameAudio.playClick();
      const next: SavedData = { ...saveRef.current, difficulty };
      persistSave(next);
      engineRef.current?.setDifficulty(difficulty);
    },
    [persistSave]
  );

  const handleSelectOrBuyCharacter = useCallback(
    (charId: CharacterId) => {
      const current = saveRef.current;
      const ch = CHARACTERS.find((c) => c.id === charId);
      if (!ch) return;

      if (current.unlockedCharacters.includes(charId)) {
        gameAudio.playClick();
        const next: SavedData = { ...current, selectedCharacter: charId };
        persistSave(next);
        engineRef.current?.setCharacter(charId);
        return;
      }

      if (current.totalLanterns >= ch.cost) {
        gameAudio.playShieldPickup();
        const next: SavedData = {
          ...current,
          totalLanterns: current.totalLanterns - ch.cost,
          unlockedCharacters: [...current.unlockedCharacters, charId],
          selectedCharacter: charId,
        };
        persistSave(next);
        engineRef.current?.setCharacter(charId);
      }
    },
    [persistSave]
  );

  const handleSelectOrBuyTheme = useCallback(
    (themeId: RiderThemeId) => {
      const current = saveRef.current;
      const theme = RIDER_THEMES.find((t) => t.id === themeId);
      if (!theme) return;

      if (current.unlockedThemes.includes(themeId)) {
        gameAudio.playClick();
        const next: SavedData = { ...current, selectedTheme: themeId };
        persistSave(next);
        engineRef.current?.setTheme(themeId);
        return;
      }

      if (current.totalLanterns >= theme.cost) {
        gameAudio.playShieldPickup();
        const next: SavedData = {
          ...current,
          totalLanterns: current.totalLanterns - theme.cost,
          unlockedThemes: [...current.unlockedThemes, themeId],
          selectedTheme: themeId,
        };
        persistSave(next);
        engineRef.current?.setTheme(themeId);
      }
    },
    [persistSave]
  );

  const handleClaimEventTier = useCallback(
    (tierId: string) => {
      const current = saveRef.current;
      const next: SavedData = {
        ...current,
        event: {
          ...current.event,
          claimedTiers: [...current.event.claimedTiers],
        },
        stats: { ...current.stats },
      };
      const { state, event } = ensureActiveEvent(next);
      const tier = event.tiers.find((t) => t.id === tierId);
      if (!tier) return;
      if (state.progress < tier.target || state.claimedTiers.includes(tier.id)) return;

      state.claimedTiers.push(tier.id);
      next.totalLanterns += tier.reward;
      next.stats.totalLanternsEarned += tier.reward;

      if (tier.id === event.tiers[event.tiers.length - 1].id) {
        state.completedEventsCount += 1;
      }

      gameAudio.unlock();
      gameAudio.playVictory();
      persistSave(next);
    },
    [persistSave]
  );

  const handleUpgradeAbility = useCallback(
    (abilityId: AbilityId) => {
      const current = saveRef.current;
      const def = ABILITIES.find((a) => a.id === abilityId);
      if (!def) return;

      const currentLevel = current.abilities[abilityId] ?? 0;
      if (currentLevel >= def.maxLevel) return;

      const cost = def.costs[currentLevel];
      if (current.totalLanterns < cost) return;

      gameAudio.unlock();
      gameAudio.playShieldPickup();
      const nextAbilities = {
        ...current.abilities,
        [abilityId]: currentLevel + 1,
      };
      const next: SavedData = {
        ...current,
        totalLanterns: current.totalLanterns - cost,
        abilities: nextAbilities,
      };
      persistSave(next);
      engineRef.current?.setAbilities(nextAbilities);
    },
    [persistSave]
  );

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#231922]">
      <canvas
        ref={canvasRef}
        className="game-canvas"
        onPointerDown={() => {
          if (hud.state === 'PLAYING') {
            engineRef.current?.handlePressStart();
          }
        }}
        onPointerUp={() => {
          engineRef.current?.handlePressEnd();
        }}
        onPointerCancel={() => {
          engineRef.current?.handlePressEnd();
        }}
        onPointerLeave={() => {
          engineRef.current?.handlePressEnd();
        }}
      />

      {hud.state === 'TITLE_MENU' && (
        <TitleOverlay
          save={save}
          muted={save.muted}
          musicMuted={save.musicMuted}
          onStart={handleStart}
          onChangeMode={handleChangeMode}
          onChangeDifficulty={handleChangeDifficulty}
          onOpenStages={() => {
            gameAudio.unlock();
            gameAudio.playClick();
            setDrawer('stages');
          }}
          onOpenEvent={() => {
            gameAudio.unlock();
            gameAudio.playClick();
            setDrawer('event');
          }}
          onOpenShop={() => {
            gameAudio.unlock();
            gameAudio.playClick();
            setDrawer('shop');
          }}
          onOpenMissions={() => {
            gameAudio.unlock();
            gameAudio.playClick();
            setDrawer('missions');
          }}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
        />
      )}

      {hud.state === 'PLAYING' && (
        <GameHud
          hud={hud}
          difficulty={save.difficulty}
          muted={save.muted}
          musicMuted={save.musicMuted}
          onPause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onAirBoost={() => engineRef.current?.triggerAirBoost()}
          onDiveStart={() => engineRef.current?.setDive(true)}
          onDiveEnd={() => engineRef.current?.setDive(false)}
        />
      )}

      {hud.state === 'PAUSED' && (
        <PauseOverlay
          onResume={handleTogglePause}
          onRestart={handleStart}
          onMenu={handleReturnMenu}
        />
      )}

      {hud.state === 'GAME_OVER' && summary && (
        <GameOverOverlay
          summary={summary}
          save={save}
          onRestart={handleStart}
          onNextStage={handleNextStage}
          onMenu={handleReturnMenu}
        />
      )}

      {drawer === 'stages' && (
        <StagesDrawer
          save={save}
          onClose={() => {
            gameAudio.playClick();
            setDrawer('none');
          }}
          onSelectStage={handleSelectStage}
        />
      )}

      {drawer === 'event' && (
        <EventDrawer
          save={save}
          onClose={() => {
            gameAudio.playClick();
            setDrawer('none');
          }}
          onClaimTier={handleClaimEventTier}
        />
      )}

      {drawer === 'shop' && (
        <ShopDrawer
          save={save}
          onClose={() => {
            gameAudio.playClick();
            setDrawer('none');
          }}
          onSelectOrBuyCharacter={handleSelectOrBuyCharacter}
          onSelectOrBuyTheme={handleSelectOrBuyTheme}
          onUpgradeAbility={handleUpgradeAbility}
        />
      )}

      {drawer === 'missions' && (
        <MissionsDrawer
          save={save}
          onClose={() => {
            gameAudio.playClick();
            setDrawer('none');
          }}
        />
      )}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none safe-top fixed inset-x-0 top-14 z-40 flex justify-center px-4"
        >
          <div className="flex items-center gap-1.5 rounded-full border border-[#FFE28A]/35 bg-[#24191F]/85 px-3.5 py-1.5 text-xs font-bold text-[#FFE699] backdrop-blur-md">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>وضع بدون إنترنت · اللعبة تعمل</span>
          </div>
        </div>
      )}
    </div>
  );
}
