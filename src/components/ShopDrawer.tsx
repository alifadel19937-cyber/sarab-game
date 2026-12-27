import { useState } from 'react';
import { Check, Flame, Lock, Magnet, Shield, Sparkles, Wind, X } from 'lucide-react';
import { ABILITIES, CHARACTERS, RIDER_THEMES } from '../game/themes';
import type { AbilityId, CharacterDef, CharacterId, RiderThemeId, SavedData } from '../game/types';

interface ShopDrawerProps {
  save: SavedData;
  onClose: () => void;
  onSelectOrBuyCharacter: (charId: CharacterId) => void;
  onSelectOrBuyTheme: (themeId: RiderThemeId) => void;
  onUpgradeAbility: (abilityId: AbilityId) => void;
}

function AbilityIcon({ id }: { id: AbilityId }) {
  switch (id) {
    case 'magnet':
      return <Magnet className="h-5 w-5 text-[#FFE28A]" />;
    case 'startShield':
      return <Shield className="h-5 w-5 text-[#9FEFE0]" />;
    case 'airBoost':
      return <Wind className="h-5 w-5 text-[#A5D8FF]" />;
    case 'goldenTouch':
      return <Sparkles className="h-5 w-5 text-[#FFD48A]" />;
  }
}

function CharacterPortrait({ ch }: { ch: CharacterDef }) {
  return (
    <div
      className="flex h-13 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/10"
      style={{ background: `linear-gradient(155deg, ${ch.bodyColor}, #140D11)` }}
    >
      <svg viewBox="0 0 60 56" className="h-full w-full">
        {/* Desert cart runner */}
        <path
          d="M8 46 L42 46 Q50 45 52 38"
          fill="none"
          stroke={ch.cartRunner}
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Cart hull */}
        <path
          d="M12 42 L15 34 L38 34 L46 39 L42 43 Z"
          fill={ch.cartColor}
        />
        <line x1="15" y1="38" x2="41" y2="38" stroke={ch.trimColor} strokeWidth="1.6" />
        {/* Front lamp */}
        <circle cx="44" cy="37" r="2.2" fill="#FFE48B" />
        {/* Character cloak */}
        <path d="M21 34 L24 22 L32 22 L34 34 Z" fill={ch.bodyColor} stroke={ch.trimColor} strokeWidth="0.9" />
        {/* Scarf */}
        <path d="M24 23 Q15 20 8 25" fill="none" stroke={ch.accentColor} strokeWidth="3.5" strokeLinecap="round" />
        {/* Head */}
        <circle cx="28" cy="17" r="5.5" fill={ch.bodyColor} />
        {/* Distinct headgear */}
        {ch.id === 'falcon' && (
          <path d="M26 13 L17 7 L22 15 Z" fill="#FFD67A" />
        )}
        {ch.id === 'guardian' && (
          <>
            <ellipse cx="28" cy="13.5" rx="7" ry="3.5" fill="#1E9E89" />
            <circle cx="30.5" cy="13.5" r="1.8" fill="#9FEFE0" />
          </>
        )}
        {ch.id === 'phantom' && (
          <>
            <path d="M24 9 A4.5 4.5 0 1 1 32 9 A3.5 3.5 0 1 0 24 9 Z" fill="#C7D2FF" />
            <circle cx="31" cy="17" r="1.3" fill="#9EB0FF" />
          </>
        )}
        {ch.id === 'nomad' && (
          <line x1="23" y1="15" x2="33" y2="16" stroke={ch.accentColor} strokeWidth="2.5" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
}

export function ShopDrawer({
  save,
  onClose,
  onSelectOrBuyCharacter,
  onSelectOrBuyTheme,
  onUpgradeAbility,
}: ShopDrawerProps) {
  const [tab, setTab] = useState<'characters' | 'abilities' | 'themes'>('characters');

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
              المتجر
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-[#FFE699] tabular-nums">
              <Flame className="h-3.5 w-3.5 fill-current" />
              الرصيد: {save.totalLanterns.toLocaleString('en-US')} فانوس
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

        {/* 3-tab switcher: Characters · Abilities · Skins */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-2xl bg-white/8 p-1">
          <button
            type="button"
            onClick={() => setTab('characters')}
            className={`h-10 rounded-xl text-xs font-bold transition-colors whitespace-nowrap sm:text-sm ${
              tab === 'characters'
                ? 'bg-[#FFE28A] text-[#3A1E15]'
                : 'text-white/75 hover:text-white'
            }`}
          >
            الشخصيات
          </button>
          <button
            type="button"
            onClick={() => setTab('abilities')}
            className={`h-10 rounded-xl text-xs font-bold transition-colors whitespace-nowrap sm:text-sm ${
              tab === 'abilities'
                ? 'bg-[#FFF4D9] text-[#3A1E15]'
                : 'text-white/75 hover:text-white'
            }`}
          >
            القدرات
          </button>
          <button
            type="button"
            onClick={() => setTab('themes')}
            className={`h-10 rounded-xl text-xs font-bold transition-colors whitespace-nowrap sm:text-sm ${
              tab === 'themes'
                ? 'bg-[#FFF4D9] text-[#3A1E15]'
                : 'text-white/75 hover:text-white'
            }`}
          >
            الوشاح
          </button>
        </div>

        {tab === 'characters' ? (
          <div className="mt-3 max-h-[55dvh] divide-y divide-white/10 overflow-y-auto">
            {CHARACTERS.map((ch) => {
              const unlocked = save.unlockedCharacters.includes(ch.id);
              const equipped = save.selectedCharacter === ch.id;
              const canAfford = save.totalLanterns >= ch.cost;

              return (
                <div
                  key={ch.id}
                  className="flex items-center justify-between gap-3 py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <CharacterPortrait ch={ch} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white">{ch.name}</p>
                      <p className="mt-0.5 text-xs leading-snug text-[#FFE699]/90">
                        {ch.perkLabel}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectOrBuyCharacter(ch.id)}
                    className={`flex h-11 min-w-[92px] shrink-0 items-center justify-center gap-1 rounded-xl px-3.5 text-xs font-bold transition-all active:scale-95 ${
                      equipped
                        ? 'bg-[#2E7D6F] text-white'
                        : unlocked
                          ? 'bg-white/15 text-white hover:bg-white/25'
                          : canAfford
                            ? 'bg-[#F5B041] text-[#2A1809] hover:bg-[#FFC45C]'
                            : 'cursor-not-allowed bg-white/8 text-white/40'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span className="whitespace-nowrap">يُقود الآن</span>
                      </>
                    ) : unlocked ? (
                      <span className="whitespace-nowrap">اختيار</span>
                    ) : (
                      <>
                        {!canAfford && <Lock className="h-3.5 w-3.5" />}
                        <Flame className="h-3.5 w-3.5 fill-current" />
                        <span className="whitespace-nowrap tabular-nums">{ch.cost}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : tab === 'abilities' ? (
          <div className="mt-3 max-h-[55dvh] divide-y divide-white/10 overflow-y-auto">
            {ABILITIES.map((ab) => {
              const currentLevel = save.abilities[ab.id] ?? 0;
              const maxed = currentLevel >= ab.maxLevel;
              const nextCost = maxed ? 0 : ab.costs[currentLevel];
              const canAfford = !maxed && save.totalLanterns >= nextCost;

              return (
                <div
                  key={ab.id}
                  className="flex items-center justify-between gap-3 py-3.5"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                      <AbilityIcon id={ab.id} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white">{ab.name}</p>
                      <p className="mt-0.5 text-xs leading-snug text-white/60">
                        {maxed ? ab.levelLabels[ab.maxLevel - 1] : ab.description}
                      </p>
                      <div className="mt-2 flex items-center gap-1.5">
                        {Array.from({ length: ab.maxLevel }).map((_, i) => (
                          <span
                            key={i}
                            className={`h-1.5 w-7 rounded-full transition-colors ${
                              i < currentLevel ? 'bg-[#FFE28A]' : 'bg-white/15'
                            }`}
                          />
                        ))}
                        <span className="mr-1 text-[11px] font-semibold text-white/55 tabular-nums">
                          {currentLevel}/{ab.maxLevel}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={maxed || !canAfford}
                    onClick={() => onUpgradeAbility(ab.id)}
                    className={`flex h-11 min-w-[92px] shrink-0 items-center justify-center gap-1 rounded-xl px-3.5 text-xs font-bold transition-all active:scale-95 ${
                      maxed
                        ? 'bg-[#2E7D6F]/85 text-white'
                        : canAfford
                          ? 'bg-[#F5B041] text-[#2A1809] hover:bg-[#FFC45C]'
                          : 'cursor-not-allowed bg-white/8 text-white/40'
                    }`}
                  >
                    {maxed ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span className="whitespace-nowrap">مكتمل</span>
                      </>
                    ) : (
                      <>
                        {!canAfford && <Lock className="h-3.5 w-3.5" />}
                        <Flame className="h-3.5 w-3.5 fill-current" />
                        <span className="whitespace-nowrap tabular-nums">{nextCost}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-3 max-h-[55dvh] divide-y divide-white/10 overflow-y-auto">
            {RIDER_THEMES.map((theme) => {
              const unlocked = save.unlockedThemes.includes(theme.id);
              const equipped = save.selectedTheme === theme.id;
              const canAfford = save.totalLanterns >= theme.cost;

              return (
                <div
                  key={theme.id}
                  className="flex items-center justify-between gap-4 py-3.5"
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl"
                      style={{ backgroundColor: theme.cloak }}
                    >
                      <svg viewBox="0 0 48 48" className="h-full w-full">
                        <path
                          d="M4 29 Q18 14 34 22 T46 18"
                          fill="none"
                          stroke={theme.scarfPrimary}
                          strokeWidth="6"
                          strokeLinecap="round"
                        />
                        <path
                          d="M6 34 Q20 20 35 28"
                          fill="none"
                          stroke={theme.scarfSecondary}
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                        <rect
                          x="10"
                          y="36"
                          width="28"
                          height="4.5"
                          rx="2.2"
                          fill={theme.cloakTrim}
                        />
                      </svg>
                    </div>

                    <div>
                      <p className="text-sm font-bold text-white">{theme.name}</p>
                      <p className="text-xs text-white/60">{theme.subtitle}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectOrBuyTheme(theme.id)}
                    className={`flex h-11 min-w-[92px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold transition-all active:scale-95 ${
                      equipped
                        ? 'bg-[#2E7D6F] text-white'
                        : unlocked
                          ? 'bg-white/15 text-white hover:bg-white/25'
                          : canAfford
                            ? 'bg-[#F5B041] text-[#2A1809] hover:bg-[#FFC45C]'
                            : 'cursor-not-allowed bg-white/8 text-white/40'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span className="whitespace-nowrap">مُختار</span>
                      </>
                    ) : unlocked ? (
                      <span className="whitespace-nowrap">اختيار</span>
                    ) : (
                      <>
                        {!canAfford && <Lock className="h-3.5 w-3.5" />}
                        <Flame className="h-3.5 w-3.5 fill-current" />
                        <span className="whitespace-nowrap tabular-nums">{theme.cost}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
