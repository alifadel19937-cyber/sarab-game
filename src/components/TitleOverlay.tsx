import { Award, Flame, Gift, Map, Music, Play, Store, Volume2, VolumeX } from 'lucide-react';
import { getTodayKey } from '../game/daily';
import { getActiveEventWindow } from '../game/events';
import { DIFFICULTIES, getStage, STAGES } from '../game/themes';
import type { DifficultyId, GameMode, SavedData } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  save: SavedData;
  muted: boolean;
  musicMuted: boolean;
  onStart: () => void;
  onChangeMode: (mode: GameMode) => void;
  onChangeDifficulty: (diff: DifficultyId) => void;
  onOpenStages: () => void;
  onOpenEvent: () => void;
  onOpenShop: () => void;
  onOpenMissions: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
}

export function TitleOverlay({
  save,
  muted,
  musicMuted,
  onStart,
  onChangeMode,
  onChangeDifficulty,
  onOpenStages,
  onOpenEvent,
  onOpenShop,
  onOpenMissions,
  onToggleMute,
  onToggleMusic,
}: TitleOverlayProps) {
  const dailyDone = save.daily?.dateKey === getTodayKey() ? save.daily.completedIds.length : 0;
  const { cycleKey, event, remainingText } = getActiveEventWindow();
  const readyCount =
    save.event && save.event.cycleKey === cycleKey
      ? event.tiers.filter(
          (t) => save.event.progress >= t.target && !save.event.claimedTiers.includes(t.id)
        ).length
      : 0;
  const activeStage = getStage(save.selectedStage);

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between bg-gradient-to-b from-black/28 via-transparent to-black/52">
      {/* Top quiet utility row */}
      <header className="safe-top flex items-center justify-between px-4 sm:px-8">
        <div className="flex items-center gap-2.5 text-sm font-semibold text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.4)] tabular-nums">
          <span className="inline-flex items-center gap-1 text-[#FFE699]">
            <Flame className="h-4 w-4 fill-current" />
            {save.totalLanterns.toLocaleString('en-US')}
          </span>
          {save.bestDistance > 0 && (
            <>
              <span aria-hidden="true" className="text-white/50">·</span>
              <span>الأفضل {save.bestDistance} م</span>
            </>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={musicMuted ? 'تشغيل الموسيقى' : 'كتم الموسيقى'}
            className={`flex h-11 w-11 items-center justify-center rounded-full backdrop-blur-sm transition-colors active:scale-95 focus-visible:outline-2 focus-visible:outline-white ${
              musicMuted
                ? 'bg-black/25 text-white/45 hover:bg-black/40'
                : 'bg-black/30 text-[#FFE699] hover:bg-black/45'
            }`}
          >
            <Music className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'تشغيل المؤثرات' : 'كتم المؤثرات'}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-sm transition-colors hover:bg-black/40 active:scale-95 focus-visible:outline-2 focus-visible:outline-white"
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Center focal title + mode & difficulty switchers + primary CTA */}
      <main className="flex flex-col items-center px-6 text-center">
        <h1 className="font-display animate-float-gentle text-[clamp(4rem,13vw,6.75rem)] font-bold leading-none tracking-tight text-[#FFF8E8] drop-shadow-[0_8px_28px_rgba(25,12,8,0.48)]">
          سَراب
        </h1>
        <p className="mt-2.5 max-w-xs text-sm font-semibold leading-relaxed text-[#FFF1D6]/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)] sm:text-base">
          اهرب من العاصفة الرملية، تفادَ الشظايا، واصل لبوابة الواحة.
        </p>

        {/* Mode toggle: Stages vs Endless */}
        <div
          role="group"
          aria-label="نمط اللعب"
          className="pointer-events-auto mt-5 flex items-center gap-1 rounded-2xl border border-white/20 bg-black/30 p-1 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => onChangeMode('stages')}
            className={`h-9 min-w-[96px] rounded-xl px-4 text-xs font-bold transition-all active:scale-95 whitespace-nowrap ${
              save.mode === 'stages'
                ? 'bg-[#FFE28A] text-[#3A1E15]'
                : 'text-white/80 hover:bg-white/10 hover:text-white'
            }`}
          >
            مراحل ({STAGES.length})
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('endless')}
            className={`h-9 min-w-[96px] rounded-xl px-4 text-xs font-bold transition-all active:scale-95 whitespace-nowrap ${
              save.mode === 'endless'
                ? 'bg-[#FFE28A] text-[#3A1E15]'
                : 'text-white/80 hover:bg-white/10 hover:text-white'
            }`}
          >
            بلا نهاية
          </button>
        </div>

        {/* Difficulty segmented control */}
        <div
          role="group"
          aria-label="مستوى الصعوبة"
          className="pointer-events-auto mt-2.5 flex items-center gap-1 rounded-2xl border border-white/20 bg-black/30 p-1 backdrop-blur-md"
        >
          {DIFFICULTIES.map((diff) => {
            const active = save.difficulty === diff.id;
            return (
              <button
                key={diff.id}
                type="button"
                onClick={() => onChangeDifficulty(diff.id)}
                className={`h-9 min-w-[74px] rounded-xl px-3.5 text-xs font-bold transition-all active:scale-95 whitespace-nowrap ${
                  active
                    ? 'bg-[#FFF4D9] text-[#3A1E15] shadow-sm'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                {diff.name}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onStart}
          className="pointer-events-auto mt-5 flex h-14 min-w-[230px] items-center justify-center gap-2.5 rounded-2xl bg-[#FFF4D9] px-8 text-base font-extrabold text-[#3A1E15] shadow-[0_12px_30px_rgba(20,8,4,0.38)] transition-all duration-150 hover:bg-white hover:shadow-[0_16px_36px_rgba(20,8,4,0.45)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFE699]"
        >
          <Play className="h-5 w-5 fill-current" />
          <span className="whitespace-nowrap">
            {save.mode === 'stages' ? `ابدأ المرحلة ${activeStage.id}` : 'ابدأ المغامرة'}
          </span>
        </button>

        {save.mode === 'stages' && (
          <p className="mt-2 text-xs font-semibold text-[#FFE699]/90 drop-shadow">
            {activeStage.name} · هدف {activeStage.targetMeters} م
          </p>
        )}
      </main>

      {/* Bottom ergonomic thumb bar */}
      <footer className="safe-bottom flex flex-col items-center gap-2.5 px-3 sm:px-8">
        <button
          type="button"
          onClick={onOpenEvent}
          className="pointer-events-auto flex h-10 items-center justify-center gap-2 rounded-2xl border border-[#FFE28A]/40 bg-black/35 px-4 text-xs font-bold text-[#FFF3D8] backdrop-blur-md transition-colors hover:bg-black/50 active:scale-95 tabular-nums"
        >
          <Gift className="h-4 w-4 shrink-0" style={{ color: event.accentColor }} />
          <span className="whitespace-nowrap">
            {event.name} · {readyCount > 0 ? `جاهز (${readyCount})` : remainingText}
          </span>
        </button>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenStages}
            className="flex h-12 min-w-[96px] items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-black/30 px-3.5 text-xs font-bold text-white backdrop-blur-md transition-colors hover:bg-black/45 active:scale-95 sm:px-4 sm:text-sm"
          >
            <Map className="h-4 w-4 text-[#FFB880]" />
            <span className="whitespace-nowrap">المراحل</span>
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            className="flex h-12 min-w-[96px] items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-black/30 px-3.5 text-xs font-bold text-white backdrop-blur-md transition-colors hover:bg-black/45 active:scale-95 sm:px-4 sm:text-sm"
          >
            <Store className="h-4 w-4 text-[#FFE699]" />
            <span className="whitespace-nowrap">المتجر</span>
          </button>
          <button
            type="button"
            onClick={onOpenMissions}
            className="flex h-12 min-w-[104px] items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-black/30 px-3.5 text-xs font-bold text-white backdrop-blur-md transition-colors hover:bg-black/45 active:scale-95 sm:px-4 sm:text-sm"
          >
            <Award className="h-4 w-4 text-[#9FEFE0]" />
            <span className="whitespace-nowrap tabular-nums">
              اليومي ({dailyDone}/3)
            </span>
          </button>
        </div>

        <p className="text-xs font-medium text-white/75 drop-shadow">
          لمسة للقفز · ضغطة مطولة في الهواء للشقلبة
        </p>
      </footer>
    </div>
  );
}
