import { Award, Check, Home, RotateCcw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { LeaderboardEntry, RunSummary } from '../types/game';

interface GameOverModalProps {
  summary: RunSummary;
  qualifies: boolean;
  defaultPlayerName: string;
  leaderboard: LeaderboardEntry[];
  onSaveScore: (playerName: string) => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function GameOverModal({
  summary,
  qualifies,
  defaultPlayerName,
  leaderboard,
  onSaveScore,
  onRestart,
  onReturnTitle,
}: GameOverModalProps) {
  const [name, setName] = useState(defaultPlayerName);
  const [saved, setSaved] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (saved) return;
    onSaveScore(name);
    setSaved(true);
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#04060f]/86 p-4">
      <div className="w-full max-w-xl rounded-xl border border-rose-500/50 bg-[#090e1d] p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="text-center">
          <div className="inline-block rounded border border-rose-500/50 bg-rose-500/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest text-rose-300">
            Collision détectée
          </div>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl font-black uppercase tracking-wider text-white">
            Fin de course
          </h2>
        </div>

        {/* Summary Stats */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-lg border border-cyan-500/35 bg-[#0e162b] p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Score</div>
            <div className="font-mono-num text-xl font-bold text-white">
              {summary.score.toLocaleString('fr-FR')}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0e162b] p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Distance</div>
            <div className="font-mono-num text-xl font-bold text-cyan-300">
              {summary.distance} m
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0e162b] p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Pièces</div>
            <div className="font-mono-num text-xl font-bold text-amber-300">{summary.coins}</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0e162b] p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Frôlements</div>
            <div className="font-mono-num text-xl font-bold text-rose-300">
              {summary.nearMisses} <span className="text-xs text-slate-400">(x{summary.maxMultiplier})</span>
            </div>
          </div>
        </div>

        {/* Save High Score Input */}
        {qualifies && !saved && (
          <form
            onSubmit={handleSubmit}
            className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-lg border border-amber-400/45 bg-amber-500/10 p-3"
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300 shrink-0">
              <Award className="h-4 w-4" />
              Top 8 !
            </div>
            <input
              type="text"
              maxLength={16}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Votre tag (ex: CYBER-77)"
              className="flex-1 rounded-md border border-slate-700 bg-[#070b16] px-3 py-1.5 text-sm font-semibold uppercase tracking-wider text-white outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="rounded-md bg-amber-400 px-4 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              Enregistrer
            </button>
          </form>
        )}

        {saved && (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-emerald-500/45 bg-emerald-500/10 py-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
            <Check className="h-4 w-4" />
            Score enregistré dans le classement local
          </div>
        )}

        {/* Top 8 Local Leaderboard */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Classement local (Top 8)</span>
            <span>Dist. · Frôlements</span>
          </div>
          {leaderboard.length === 0 ? (
            <div className="rounded-lg border border-slate-800 bg-[#0d1427] py-4 text-center text-xs text-slate-500">
              Aucun score enregistré pour le moment.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {leaderboard.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`grid grid-cols-12 items-center rounded-md border px-3 py-1.5 text-xs ${
                    idx === 0
                      ? 'border-amber-400/50 bg-amber-500/10 text-amber-200'
                      : 'border-slate-800/90 bg-[#0d1427] text-slate-200'
                  }`}
                >
                  <span className="col-span-1 font-mono-num font-bold text-cyan-400">{idx + 1}</span>
                  <span className="col-span-5 truncate font-semibold">{entry.playerName}</span>
                  <span className="col-span-3 text-right font-mono-num font-bold text-white">
                    {entry.score.toLocaleString('fr-FR')}
                  </span>
                  <span className="col-span-3 text-right font-mono-num text-[11px] text-slate-400">
                    {entry.distance}m · {entry.nearMisses}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-cyan-400 px-5 py-3 font-display text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-[0_0_20px_rgba(0,240,255,0.35)] hover:bg-cyan-300 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Rejouer
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#10182e] px-5 py-3 text-sm font-bold uppercase tracking-wider text-slate-200 hover:border-cyan-400 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            Menu
          </button>
        </div>
      </div>
    </div>
  );
}
