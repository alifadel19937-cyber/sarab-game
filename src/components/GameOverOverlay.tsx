import { ArrowLeft, Crown, Flame, Home, RotateCcw, Star } from 'lucide-react';
import { getDifficulty, STAGES } from '../game/themes';
import type { LoseReason, RunSummary, SavedData } from '../game/types';

interface GameOverOverlayProps {
  summary: RunSummary;
  save: SavedData;
  onRestart: () => void;
  onNextStage: () => void;
  onMenu: () => void;
}

function getLoseLabel(reason?: LoseReason): string {
  switch (reason) {
    case 'storm':
      return 'ابتلعتك العاصفة الرملية!';
    case 'meteor':
      return 'أصابتك شظية سماوية!';
    case 'flip':
      return 'سقوط غير متوازن!';
    default:
      return 'اصطدمت بصخرة!';
  }
}

export function GameOverOverlay({
  summary,
  save,
  onRestart,
  onNextStage,
  onMenu,
}: GameOverOverlayProps) {
  const diffName = getDifficulty(summary.difficulty).name;
  const hasNextStage =
    summary.won && summary.mode === 'stages' && (summary.stageId ?? 0) < STAGES.length;

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-6">
      <div className="animate-sheet-up safe-bottom w-full max-w-md rounded-t-3xl bg-[#1E1619]/95 px-6 pt-4 text-[#FAF3E8] shadow-2xl sm:rounded-3xl sm:p-7">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />

        <div className="text-center">
          {summary.won ? (
            <>
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-[#FFE28A]/20 text-[#FFE28A]">
                <Crown className="h-6 w-6" />
              </div>
              <p className="text-xs font-bold text-[#9FEFE0]">
                {summary.campaignJustCompleted
                  ? 'مبارك! ختمت جميع مراحل سَراب'
                  : `أتممت المرحلة ${summary.stageId}`}
              </p>
              <h2 className="font-display mt-1 text-3xl font-bold text-[#FFF4DC]">
                {summary.campaignJustCompleted ? 'بطل سَراب!' : summary.stageName}
              </h2>

              {/* Star rating */}
              <div className="mt-3 flex items-center justify-center gap-2">
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`h-8 w-8 transition-transform ${
                      n <= summary.starsEarned
                        ? 'scale-105 fill-[#FFE28A] text-[#FFE28A]'
                        : 'text-white/20'
                    }`}
                  />
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="text-xs font-bold text-[#FFAB80]">
                {getLoseLabel(summary.loseReason)}
              </p>
              <h2 className="font-display mt-1 text-3xl font-bold text-[#FFF4DC]">
                {summary.mode === 'stages' && summary.stageName
                  ? summary.stageName
                  : 'انتهت الجولة'}
              </h2>
            </>
          )}

          <p className="mt-2.5 text-5xl font-extrabold text-white tabular-nums">
            {summary.score.toLocaleString('en-US')}
          </p>
          <p className="mt-1 text-xs text-white/60 tabular-nums">
            {diffName} · أفضل نتيجة: {save.bestScore.toLocaleString('en-US')} · أفضل مسافة: {save.bestDistance} م
          </p>
        </div>

        {/* Clean hairline-divided stats row */}
        <div className="mt-5 grid grid-cols-3 divide-x divide-x-reverse divide-white/12 border-y border-white/12 py-3.5 text-center">
          <div>
            <p className="text-lg font-extrabold text-white tabular-nums">
              {summary.mode === 'stages' && summary.stageTarget
                ? `${summary.distance}/${summary.stageTarget}`
                : `${summary.distance} م`}
            </p>
            <p className="text-xs text-white/60">المسافة</p>
          </div>
          <div>
            <p className="inline-flex items-center justify-center gap-1 text-lg font-extrabold text-[#FFE699] tabular-nums">
              <Flame className="h-4 w-4 fill-current" />
              {summary.lanterns + summary.stageReward}
            </p>
            <p className="text-xs text-white/60">
              {summary.stageReward > 0 ? 'فوانيس + مكافأة' : 'الفوانيس'}
            </p>
          </div>
          <div>
            <p className="text-lg font-extrabold text-[#9FEFE0] tabular-nums">
              {summary.flips + summary.rings}
            </p>
            <p className="text-xs text-white/60">شقلبات وحلقات</p>
          </div>
        </div>

        {summary.dailyCompletedNow.length > 0 && (
          <div className="mt-4 rounded-2xl bg-[#3D2F1C]/80 px-4 py-3 text-right">
            <p className="text-xs font-bold text-[#FFE28A] tabular-nums">
              تحديات يومية مكتملة (+{summary.dailyRewardLanterns} فانوس)
              {summary.dailyBonusEarned ? ' · شامل مكافأة اليوم!' : ''}
            </p>
            <ul className="mt-1 space-y-0.5 text-xs text-white/90">
              {summary.dailyCompletedNow.map((ch) => (
                <li key={ch.id}>{ch.title}</li>
              ))}
            </ul>
          </div>
        )}

        {summary.completedNow.length > 0 && (
          <div className="mt-3 rounded-2xl bg-[#274642]/70 px-4 py-3 text-right">
            <p className="text-xs font-bold text-[#A8F0DC] tabular-nums">
              مهام مكتملة (+{summary.bonusLanterns} فانوس)
            </p>
            <ul className="mt-1 space-y-0.5 text-xs text-white/90">
              {summary.completedNow.map((m) => (
                <li key={m.id}>{m.title}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {hasNextStage ? (
            <button
              type="button"
              onClick={onNextStage}
              className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#FFE28A] px-6 text-base font-extrabold text-[#3A1E15] transition-all hover:bg-[#FFF0B8] active:scale-[0.98]"
            >
              <span className="whitespace-nowrap">المرحلة التالية</span>
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onRestart}
              className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#FFF4D9] px-6 text-base font-extrabold text-[#3A1E15] transition-all hover:bg-white active:scale-[0.98]"
            >
              <RotateCcw className="h-5 w-5" />
              <span className="whitespace-nowrap">
                {summary.won ? 'إعادة المرحلة' : 'حاول مجدداً'}
              </span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {hasNextStage && (
              <button
                type="button"
                onClick={onRestart}
                className="flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-white/10 px-4 text-sm font-bold text-white transition-colors hover:bg-white/18 active:scale-[0.98]"
              >
                <RotateCcw className="h-4 w-4" />
                <span className="whitespace-nowrap">إعادة</span>
              </button>
            )}
            <button
              type="button"
              onClick={onMenu}
              className={`flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-white/10 px-4 text-sm font-bold text-white transition-colors hover:bg-white/18 active:scale-[0.98] ${
                hasNextStage ? '' : 'col-span-2'
              }`}
            >
              <Home className="h-4 w-4" />
              <span className="whitespace-nowrap">الرئيسية</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
