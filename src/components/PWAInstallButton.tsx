import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { gameAudio } from '../game/audio';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstalled, isIOS, canNativeInstall, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    gameAudio.unlock();
    gameAudio.playClick();
    if (canNativeInstall) {
      const result = await promptInstall();
      if (result === 'unavailable') {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="تثبيت اللعبة على الجهاز"
        className="flex h-11 items-center gap-1.5 rounded-full border border-[#FFE28A]/45 bg-[#2B1D24]/55 px-3 text-xs font-bold text-[#FFE699] backdrop-blur-sm transition-colors hover:bg-[#2B1D24]/80 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#FFE699]"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className="whitespace-nowrap">تثبيت</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تثبيت لعبة سَراب"
          onClick={() => setShowGuide(false)}
          className="pointer-events-auto fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up safe-bottom w-full max-w-md rounded-t-3xl border border-[#FFE28A]/25 bg-[#24191F] p-5 text-[#FFF5E2] shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/apple-touch-icon.png"
                  alt="أيقونة سَراب"
                  className="h-14 w-14 shrink-0 rounded-2xl border border-[#FFE28A]/30 shadow-md"
                />
                <div className="text-right">
                  <h2 className="font-display text-xl font-bold text-[#FFE699]">تثبيت سَراب</h2>
                  <p className="text-xs font-medium text-white/70">
                    تلعبها مباشرة من الشاشة الرئيسية وبدون إنترنت
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playClick();
                  setShowGuide(false);
                }}
                aria-label="إغلاق"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-white/20 active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-right text-sm text-white/90">
                <li className="flex items-center gap-3 rounded-2xl bg-white/6 p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFE28A]/20 text-[#FFE699]">
                    <Share className="h-4 w-4" />
                  </span>
                  <span>اضغط على زر <strong>المشاركة</strong> في أسفل متصفح Safari.</span>
                </li>
                <li className="flex items-center gap-3 rounded-2xl bg-white/6 p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFE28A]/20 text-[#FFE699]">
                    <PlusSquare className="h-4 w-4" />
                  </span>
                  <span>اختر <strong>إضافة إلى الشاشة الرئيسية</strong>.</span>
                </li>
                <li className="flex items-center gap-3 rounded-2xl bg-white/6 p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFE28A]/20 text-[#FFE699] font-bold text-xs">
                    ٣
                  </span>
                  <span>اضغط <strong>إضافة</strong> وستظهر اللعبة كتطبيق مستقل.</span>
                </li>
              </ol>
            ) : (
              <div className="mt-5 space-y-3 text-right text-sm text-white/90">
                <div className="flex items-start gap-3 rounded-2xl bg-white/6 p-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFE28A]/20 text-[#FFE699]">
                    <Smartphone className="h-4 w-4" />
                  </span>
                  <div className="space-y-1">
                    <p className="font-bold text-[#FFF3D8]">على أندرويد (Chrome)</p>
                    <p className="text-xs leading-relaxed text-white/75">
                      افتح رابط اللعبة في المتصفح، ثم اضغط قائمة النقاط الثلاث ⋮ واختر <strong>تثبيت التطبيق</strong> أو <strong>إضافة إلى الشاشة الرئيسية</strong>.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-2xl bg-white/6 p-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#9FEFE0]/18 text-[#9FEFE0]">
                    <Share className="h-4 w-4" />
                  </span>
                  <div className="space-y-1">
                    <p className="font-bold text-[#FFF3D8]">على آيفون / آيباد (Safari)</p>
                    <p className="text-xs leading-relaxed text-white/75">
                      افتح رابط اللعبة في Safari، ثم اضغط <strong>المشاركة</strong> واختر <strong>إضافة إلى الشاشة الرئيسية</strong>.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                gameAudio.playClick();
                setShowGuide(false);
              }}
              className="mt-5 flex h-12 w-full items-center justify-center rounded-2xl bg-[#FFF4D9] text-sm font-extrabold text-[#3A1E15] transition-colors hover:bg-white active:scale-[0.98]"
            >
              حسناً
            </button>
          </div>
        </div>
      )}
    </>
  );
}
