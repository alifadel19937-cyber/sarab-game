import { AlertTriangle, Flame, Music, Pause, Shield, Volume2, VolumeX, Wind } from 'lucide-react';
import { getDifficulty, getStage, SKY_PALETTES } from '../game/themes';
import type { DifficultyId, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  difficulty: DifficultyId;
  muted: boolean;
  musicMuted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onAirBoost: () => void;
  onDiveStart: () => void;
  onDiveEnd: () => void;
}

export function GameHud({
  hud,
  difficulty,
  muted,
  musicMuted,
  onPause,
  onToggleMute,
  onToggleMusic,
  onAirBoost,
  onDiveStart,
  onDiveEnd,
}: GameHudProps) {
  const skyName = SKY_PALETTES[hud.timeOfDayIndex]?.name ?? 'فجر';
  const diffName = getDifficulty(difficulty).name;
  const stageName = hud.mode === 'stages' ? getStage(hud.stageId).name : '';
  const stagePct =
    hud.mode === 'stages'
      ? Math.min(100, (hud.distance / Math.max(1, hud.stageTarget)) * 100)
      : 0;

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
      {/* Top Bar */}
      <div className="safe-top px-4 sm:px-6">
        {/* Stage Progress hairline bar */}
        {hud.mode === 'stages' && (
          <div className="mb-2.5 flex items-center gap-2.5">
            <span className="shrink-0 text-[11px] font-bold text-white/90 drop-shadow">
              المرحلة {hud.stageId} · {stageName}
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/30">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#FFE28A] to-[#F59E42] transition-all duration-100"
                style={{ width: `${stagePct}%` }}
              />
            </div>
            <span className="shrink-0 text-[11px] font-bold text-[#FFE699] tabular-nums drop-shadow">
              {hud.distance}/{hud.stageTarget} م
            </span>
          </div>
        )}

        <header className="flex items-start justify-between gap-4">
          <div className="flex flex-col items-start text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-extrabold leading-none tabular-nums sm:text-4xl">
                {hud.score.toLocaleString('en-US')}
              </span>
              {hud.combo > 1 && (
                <span
                  className={`text-base font-bold tabular-nums ${
                    hud.isFever ? 'text-[#FFF2A6]' : 'text-[#FFE28A]'
                  }`}
                >
                  ×{hud.combo}
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-white/85 tabular-nums sm:text-sm">
              {hud.mode === 'endless' && (
                <>
                  <span>{hud.distance} م</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="inline-flex items-center gap-1 text-[#FFE699]">
                <Flame className="h-3.5 w-3.5 fill-current" />
                {hud.lanterns}
              </span>
              <span aria-hidden="true">·</span>
              <span>{diffName}</span>
              <span aria-hidden="true">·</span>
              <span>{skyName}</span>
              {hud.hasShield && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#9FEFE0]">
                    <Shield className="h-3.5 w-3.5 fill-current/30" />
                    درع
                  </span>
                </>
              )}
              {hud.isFever && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#FFF199]">سَراب الذهبي</span>
                </>
              )}
            </div>

            {/* Combo + Storm proximity slim bars */}
            <div className="mt-1.5 flex items-center gap-3">
              {hud.combo > 1 && (
                <div className="h-1 w-20 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full origin-right rounded-full bg-[#FFE28A] transition-transform duration-75"
                    style={{ transform: `scaleX(${hud.comboTimer})` }}
                  />
                </div>
              )}

              {hud.stormDanger > 0.25 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FFB27D] drop-shadow">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{hud.stormDanger > 0.65 ? 'العاصفة خلفك!' : 'العاصفة تقترب'}</span>
                </span>
              )}
            </div>
          </div>

          {/* Action controls */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMusic();
              }}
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
              onClick={(e) => {
                e.stopPropagation();
                onToggleMute();
              }}
              aria-label={muted ? 'تشغيل المؤثرات' : 'كتم المؤثرات'}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-sm transition-colors hover:bg-black/40 active:scale-95 focus-visible:outline-2 focus-visible:outline-white"
            >
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPause();
              }}
              aria-label="إيقاف مؤقت"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-sm transition-colors hover:bg-black/40 active:scale-95 focus-visible:outline-2 focus-visible:outline-white"
            >
              <Pause className="h-5 w-5" />
            </button>
          </div>
        </header>
      </div>

      {/* Transient center callout or meteor alert */}
      <div className="flex flex-col items-center gap-1">
        {hud.meteorWarning && (
          <p className="animate-fade-pop text-xs font-extrabold text-[#FFB880] drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]">
            شظية قادمة!
          </p>
        )}
        {hud.callout && (
          <div
            key={hud.calloutId}
            className="animate-fade-pop text-center text-xl font-extrabold text-[#FFF3C4] drop-shadow-[0_3px_12px_rgba(0,0,0,0.55)] sm:text-2xl"
          >
            {hud.callout}
          </div>
        )}
      </div>

      {/* Thumb-zone bottom controls */}
      <div className="safe-bottom flex items-end justify-between px-4 sm:px-6">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onDiveStart();
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            onDiveEnd();
          }}
          onPointerLeave={onDiveEnd}
          onPointerCancel={onDiveEnd}
          className={`pointer-events-auto flex h-12 min-w-[92px] items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-black/25 px-4 text-xs font-bold text-white backdrop-blur-sm transition-all active:scale-95 ${
            hud.isGrounded ? 'opacity-40' : 'opacity-90 hover:bg-black/40'
          }`}
        >
          <span>هبوط سريع</span>
        </button>

        {hud.distance < 34 && (
          <p className="hidden text-center text-xs font-semibold text-white/85 drop-shadow sm:block">
            اهرب من العاصفة · اضغط للقفز · ضغطة مطولة في الهواء للشقلبة
          </p>
        )}

        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onAirBoost();
          }}
          className={`pointer-events-auto flex h-12 min-w-[112px] items-center justify-center gap-1.5 rounded-2xl px-4 text-xs font-bold transition-all active:scale-95 ${
            hud.canAirJump && !hud.isGrounded
              ? 'border border-[#FFE699]/80 bg-[#F5B041]/90 text-[#2B190B] shadow-lg shadow-[#F5B041]/30'
              : 'border border-white/25 bg-black/25 text-white/85 backdrop-blur-sm hover:bg-black/40'
          }`}
        >
          <Wind className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap tabular-nums">
            {hud.isGrounded
              ? 'قفزة'
              : hud.airJumpsLeft > 0
                ? hud.maxAirJumps > 1
                  ? `اندفاع (${hud.airJumpsLeft})`
                  : 'اندفاع هوائي'
                : 'مشغول'}
          </span>
        </button>
      </div>
    </div>
  );
}
