import { useState } from 'react';
import { CalendarDays, CheckCircle2, Flame, Gift, X } from 'lucide-react';
import {
  DAILY_FULL_BONUS,
  getDailyChallenges,
  getTimeUntilReset,
  getTodayKey,
} from '../game/daily';
import { getMissionProgress } from '../game/storage';
import { MISSIONS } from '../game/themes';
import type { DailyState, SavedData } from '../game/types';

interface MissionsDrawerProps {
  save: SavedData;
  onClose: () => void;
}

export function MissionsDrawer({ save, onClose }: MissionsDrawerProps) {
  const [tab, setTab] = useState<'daily' | 'permanent'>('daily');
  const todayKey = getTodayKey();
  const dailyChallenges = getDailyChallenges(todayKey);
  const dailyState: Pick<DailyState, 'completedIds' | 'progress' | 'bonusClaimed' | 'streak'> =
    save.daily && save.daily.dateKey === todayKey
      ? save.daily
      : { completedIds: [], progress: {}, bonusClaimed: false, streak: 0 };
  const dailyDoneCount = dailyState.completedIds.length;
  const resetText = getTimeUntilReset();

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
              التحدي والمهام
            </h2>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-white/65 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5 text-[#9FEFE0]" />
                يتجدد بعد {resetText}
              </span>
              {dailyState.streak > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#FFE28A]">
                    سلسلة {dailyState.streak} {dailyState.streak === 1 ? 'يوم' : 'أيام'}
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

        {/* Segmented tabs: Daily Challenge vs Permanent Missions */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-white/8 p-1">
          <button
            type="button"
            onClick={() => setTab('daily')}
            className={`h-10 rounded-xl text-sm font-bold transition-colors whitespace-nowrap tabular-nums ${
              tab === 'daily'
                ? 'bg-[#FFE28A] text-[#3A1E15]'
                : 'text-white/75 hover:text-white'
            }`}
          >
            التحدي اليومي ({dailyDoneCount}/{dailyChallenges.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('permanent')}
            className={`h-10 rounded-xl text-sm font-bold transition-colors whitespace-nowrap tabular-nums ${
              tab === 'permanent'
                ? 'bg-[#FFF4D9] text-[#3A1E15]'
                : 'text-white/75 hover:text-white'
            }`}
          >
            المهام ({save.completedMissions.length}/{MISSIONS.length})
          </button>
        </div>

        {tab === 'daily' ? (
          <div className="mt-3 max-h-[56dvh] overflow-y-auto">
            {/* Full-day bonus strip */}
            <div className="mb-2 flex items-center justify-between gap-3 rounded-2xl bg-white/6 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Gift
                  className={`h-5 w-5 shrink-0 ${
                    dailyState.bonusClaimed ? 'text-[#5CE1C6]' : 'text-[#FFE28A]'
                  }`}
                />
                <div>
                  <p className="text-xs font-bold text-white">
                    مكافأة اليوم الكامل
                  </p>
                  <p className="text-[11px] text-white/60 tabular-nums">
                    {dailyState.bonusClaimed
                      ? 'تم استلام المكافأة · عُد غداً لتحديات جديدة!'
                      : `أكمل التحديات الثلاثة (${dailyDoneCount}/3)`}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold text-[#FFE699] tabular-nums">
                <Flame className="h-3.5 w-3.5 fill-current" />+{DAILY_FULL_BONUS}
              </span>
            </div>

            <ul className="divide-y divide-white/10">
              {dailyChallenges.map((ch) => {
                const done = dailyState.completedIds.includes(ch.id);
                const prog = done ? ch.target : Math.min(ch.target, dailyState.progress[ch.id] ?? 0);
                const pct = Math.min(100, (prog / Math.max(1, ch.target)) * 100);

                return (
                  <li key={ch.id} className="py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2
                          className={`mt-0.5 h-5 w-5 shrink-0 ${
                            done ? 'text-[#5CE1C6]' : 'text-white/25'
                          }`}
                        />
                        <div>
                          <p
                            className={`text-sm font-bold ${
                              done ? 'text-white/65 line-through' : 'text-white'
                            }`}
                          >
                            {ch.title}
                          </p>
                          <p className="mt-0.5 text-xs text-white/55 tabular-nums">
                            {done ? 'مكتمل اليوم' : `التقدم: ${prog} / ${ch.target}`}
                          </p>
                        </div>
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#FFE699] tabular-nums">
                        <Flame className="h-3.5 w-3.5 fill-current" />+{ch.reward}
                      </span>
                    </div>

                    {!done && (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-[#FFE28A] transition-all duration-150"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <ul className="mt-3 max-h-[56dvh] divide-y divide-white/10 overflow-y-auto">
            {MISSIONS.map((m) => {
              const done = save.completedMissions.includes(m.id);
              const prog = getMissionProgress(m, save);
              const pct = Math.min(100, (prog / m.target) * 100);

              return (
                <li key={m.id} className="py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2
                        className={`mt-0.5 h-5 w-5 shrink-0 ${
                          done ? 'text-[#5CE1C6]' : 'text-white/25'
                        }`}
                      />
                      <div>
                        <p
                          className={`text-sm font-bold ${
                            done ? 'text-white/65 line-through' : 'text-white'
                          }`}
                        >
                          {m.title}
                        </p>
                        {!done && m.mode === 'cumulative' && (
                          <p className="mt-0.5 text-xs text-white/55 tabular-nums">
                            التقدم: {prog} / {m.target}
                          </p>
                        )}
                      </div>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#FFE699] tabular-nums">
                      <Flame className="h-3.5 w-3.5 fill-current" />+{m.reward}
                    </span>
                  </div>

                  {!done && m.mode === 'cumulative' && (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-[#5CE1C6]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
