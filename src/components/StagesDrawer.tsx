import { Check, Flame, Lock, Play, Star, X } from 'lucide-react';
import { STAGES } from '../game/themes';
import type { SavedData } from '../game/types';

interface StagesDrawerProps {
  save: SavedData;
  onClose: () => void;
  onSelectStage: (stageId: number, autoStart?: boolean) => void;
}

export function StagesDrawer({ save, onClose, onSelectStage }: StagesDrawerProps) {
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
            <h2 className="font-display text-2xl font-bold text-[#FFF3D8]">
              المراحل
            </h2>
            <p className="mt-0.5 text-xs text-white/65 tabular-nums">
              {save.campaignCompleted
                ? `مبارك! ختمت جميع المراحل الـ${STAGES.length}`
                : `مفتوحة ${save.unlockedStage} من ${STAGES.length} · اهرب من العاصفة لتختم سَراب`}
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

        <ul className="mt-3 max-h-[60dvh] divide-y divide-white/10 overflow-y-auto">
          {STAGES.map((st) => {
            const unlocked = st.id <= save.unlockedStage;
            const stars = save.stageStars[st.id] ?? 0;
            const selected = save.selectedStage === st.id && save.mode === 'stages';

            return (
              <li
                key={st.id}
                className="flex items-center justify-between gap-3 py-3.5"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold tabular-nums ${
                      stars > 0
                        ? 'bg-[#2E7D6F] text-white'
                        : unlocked
                          ? 'bg-[#F5B041]/20 text-[#FFE28A]'
                          : 'bg-white/8 text-white/35'
                    }`}
                  >
                    {unlocked ? st.id : <Lock className="h-4 w-4" />}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className={`text-sm font-bold ${unlocked ? 'text-white' : 'text-white/45'}`}>
                        {st.name}
                      </p>
                      {st.meteorsEnabled && unlocked && (
                        <span className="text-[11px] font-semibold text-[#FF9B6B]">
                          شظايا
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-white/60">
                      {st.targetMeters} م · {st.tagline}
                    </p>
                    <div className="mt-1.5 flex items-center gap-3 text-xs tabular-nums">
                      <span className="inline-flex items-center gap-0.5">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`h-3.5 w-3.5 ${
                              n <= stars
                                ? 'fill-[#FFE28A] text-[#FFE28A]'
                                : 'text-white/20'
                            }`}
                          />
                        ))}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#FFE699]/90">
                        <Flame className="h-3 w-3 fill-current" />+{st.rewardLanterns}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectStage(st.id, true)}
                  className={`flex h-11 min-w-[84px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-all active:scale-95 ${
                    !unlocked
                      ? 'cursor-not-allowed bg-white/6 text-white/35'
                      : selected
                        ? 'bg-[#FFF4D9] text-[#3A1E15] hover:bg-white'
                        : 'bg-white/14 text-white hover:bg-white/24'
                  }`}
                >
                  {stars > 0 && selected ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span className="whitespace-nowrap">العب</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span className="whitespace-nowrap">{unlocked ? 'ابدأ' : 'مقفل'}</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
