import { Check, Clock, Flame, Gift, Trophy, X } from 'lucide-react';
import { getActiveEventWindow } from '../game/events';
import type { SavedData } from '../game/types';

interface EventDrawerProps {
  save: SavedData;
  onClose: () => void;
  onClaimTier: (tierId: string) => void;
}

export function EventDrawer({ save, onClose, onClaimTier }: EventDrawerProps) {
  const { cycleKey, event, remainingText } = getActiveEventWindow();
  const state =
    save.event && save.event.cycleKey === cycleKey
      ? save.event
      : { cycleKey, progress: 0, claimedTiers: [] as string[], completedEventsCount: 0 };

  const maxTarget = event.tiers[event.tiers.length - 1].target;
  const totalPct = Math.min(100, (state.progress / Math.max(1, maxTarget)) * 100);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up safe-bottom w-full max-w-lg rounded-t-3xl bg-[#1E1619] px-5 pt-3 text-[#FAF3E8] shadow-2xl sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />

        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2
              className="font-display text-2xl font-bold"
              style={{ color: event.accentColor }}
            >
              {event.name}
            </h2>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-white/65 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" style={{ color: event.accentColor }} />
                يتجدد بعد {remainingText}
              </span>
              {state.completedEventsCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#FFE28A]">
                    <Trophy className="h-3 w-3" />
                    {state.completedEventsCount}
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-white/75">
          {event.description}
        </p>

        {/* Overall progress bar */}
        <div className="mt-3 rounded-2xl bg-white/6 px-4 py-3">
          <div className="flex items-center justify-between text-xs font-bold tabular-nums">
            <span className="text-white/85">تقدّمك في الحدث</span>
            <span style={{ color: event.accentColor }}>
              {state.progress.toLocaleString('en-US')} / {maxTarget.toLocaleString('en-US')} {event.unit}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/12">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{ width: `${totalPct}%`, backgroundColor: event.accentColor }}
            />
          </div>
        </div>

        {/* 3 Milestone Prize Chests */}
        <div className="mt-4 divide-y divide-white/10">
          {event.tiers.map((tier, idx) => {
            const reached = state.progress >= tier.target;
            const claimed = state.claimedTiers.includes(tier.id);

            return (
              <div
                key={tier.id}
                className="flex items-center justify-between gap-3 py-3.5"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                      claimed
                        ? 'bg-[#2E7D6F]/85 text-white'
                        : reached
                          ? 'bg-[#F5B041]/25 text-[#FFE28A]'
                          : 'bg-white/8 text-white/40'
                    }`}
                  >
                    {claimed ? (
                      <Check className="h-5 w-5" />
                    ) : (
                      <Gift className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">
                      {idx + 1}. {tier.label}
                    </p>
                    <p className="mt-0.5 text-xs text-white/60 tabular-nums">
                      الهدف: {tier.target.toLocaleString('en-US')} {event.unit}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!reached || claimed}
                  onClick={() => onClaimTier(tier.id)}
                  className={`flex h-11 min-w-[104px] shrink-0 items-center justify-center gap-1 rounded-xl px-3.5 text-xs font-bold transition-all active:scale-95 ${
                    claimed
                      ? 'bg-white/8 text-white/50'
                      : reached
                        ? 'bg-[#FFE28A] text-[#3A1E15] shadow-md shadow-[#FFE28A]/20 hover:bg-[#FFF0B8]'
                        : 'cursor-not-allowed bg-white/8 text-white/45'
                  }`}
                >
                  {claimed ? (
                    <span className="whitespace-nowrap">تم الاستلام</span>
                  ) : reached ? (
                    <span className="whitespace-nowrap">استلم +{tier.reward}</span>
                  ) : (
                    <>
                      <Flame className="h-3.5 w-3.5 fill-current" />
                      <span className="whitespace-nowrap tabular-nums">+{tier.reward}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
