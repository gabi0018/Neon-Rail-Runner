import { Home, Play, RotateCcw } from 'lucide-react';

interface PauseModalProps {
  score: number;
  distance: number;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({
  score,
  distance,
  onResume,
  onRestart,
  onReturnTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#040711]/82 p-4">
      <div className="w-full max-w-sm rounded-xl border border-cyan-400/45 bg-[#090f20] p-6 shadow-2xl">
        <h2 className="font-display text-2xl font-black uppercase tracking-wider text-white text-center">
          Pause
        </h2>
        <p className="mt-1 text-center text-xs uppercase tracking-widest text-cyan-400">
          Course suspendue
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-slate-800 bg-[#0e162b] p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Score</div>
            <div className="font-mono-num text-lg font-bold text-white">
              {score.toLocaleString('fr-FR')}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0e162b] p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Distance</div>
            <div className="font-mono-num text-lg font-bold text-cyan-300">{distance} m</div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-3 font-display text-sm font-extrabold uppercase tracking-wider text-slate-950 hover:bg-cyan-300 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            Reprendre
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#111a33] px-4 py-2.5 text-sm font-bold uppercase tracking-wider text-slate-200 hover:border-cyan-400 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Recommencer
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-800 bg-transparent px-4 py-2.5 text-sm font-semibold uppercase tracking-wider text-slate-400 hover:text-white cursor-pointer"
          >
            <Home className="h-4 w-4" />
            Menu principal
          </button>
        </div>
      </div>
    </div>
  );
}
