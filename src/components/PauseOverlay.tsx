import { Home, Play, RotateCcw } from 'lucide-react';

interface PauseOverlayProps {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

export function PauseOverlay({ onResume, onRestart, onMenu }: PauseOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-6 backdrop-blur-xs">
      <div className="animate-fade-pop w-full max-w-xs rounded-3xl bg-[#1E1619]/95 p-6 text-center text-[#FAF3E8] shadow-2xl">
        <h2 className="font-display text-3xl font-bold text-[#FFF4DC]">
          إيقاف مؤقت
        </h2>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#FFF4D9] px-5 text-sm font-extrabold text-[#3A1E15] transition-colors hover:bg-white active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-current" />
            <span className="whitespace-nowrap">متابعة</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white/12 px-5 text-sm font-bold text-white transition-colors hover:bg-white/20 active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="whitespace-nowrap">إعادة الجولة</span>
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white/6 px-5 text-sm font-semibold text-white/85 transition-colors hover:bg-white/14 active:scale-[0.98]"
          >
            <Home className="h-4 w-4" />
            <span className="whitespace-nowrap">الرئيسية</span>
          </button>
        </div>
      </div>
    </div>
  );
}
