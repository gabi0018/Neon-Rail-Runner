import { Award, Music, Play, Trash2, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import type { LeaderboardEntry } from '../types/game';

interface TitleOverlayProps {
  bestScore: number;
  leaderboard: LeaderboardEntry[];
  muted: boolean;
  customTrackName: string | null;
  onStart: () => void;
  onToggleMute: () => void;
  onClearLeaderboard: () => void;
  onSelectMusicFile: (file: File) => void;
  onResetMusic: () => void;
}

export function TitleOverlay({
  bestScore,
  leaderboard,
  muted,
  customTrackName,
  onStart,
  onToggleMute,
  onClearLeaderboard,
  onSelectMusicFile,
  onResetMusic,
}: TitleOverlayProps) {
  const [showBoard, setShowBoard] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectMusicFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between p-5 sm:p-8 pointer-events-none">
      {/* Top Bar: Best Score, Music Selector & Audio Toggle */}
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-cyan-400/35 bg-[#090e1c]/90 px-4 py-2">
          <Award className="h-4 w-4 text-amber-400" />
          <span className="text-xs uppercase tracking-widest text-slate-400">Record</span>
          <span className="font-mono-num text-base font-bold text-amber-300">
            {bestScore.toLocaleString('fr-FR')}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex items-center rounded-lg border border-slate-700/80 bg-[#090e1c]/90 overflow-hidden">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-200 transition-colors hover:bg-slate-800/80 hover:text-cyan-300 cursor-pointer"
              title="Importer votre propre musique (MP3, WAV, OGG)"
            >
              {customTrackName ? (
                <Music className="h-4 w-4 text-cyan-400" />
              ) : (
                <Upload className="h-4 w-4 text-cyan-400" />
              )}
              <span className="max-w-[140px] truncate hidden sm:inline">
                {customTrackName ? customTrackName : 'Musique : Synthwave'}
              </span>
            </button>

            {customTrackName && (
              <button
                type="button"
                onClick={onResetMusic}
                className="border-l border-slate-700/80 px-2 py-2 text-slate-400 hover:bg-slate-800 hover:text-rose-300 cursor-pointer"
                aria-label="Revenir à la musique Synthwave"
                title="Revenir à la musique intégrée"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#090e1c]/90 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-slate-200 transition-colors hover:border-cyan-400 hover:text-cyan-300 cursor-pointer"
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-400" />}
            <span className="hidden sm:inline">{muted ? 'Muet' : 'Audio'}</span>
          </button>
        </div>
      </div>

      {/* Left/Upper Hero Title Lockup — leaves center-right 3D world open */}
      <div className="my-auto flex flex-col items-start max-w-xl">
        <svg
          viewBox="0 0 540 132"
          className="w-full max-w-[460px] h-auto drop-shadow-[0_4px_24px_rgba(0,240,255,0.28)]"
          role="img"
          aria-label="Neon Rail Runner"
        >
          <defs>
            <linearGradient id="neonTitleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#00F0FF" />
              <stop offset="55%" stopColor="#E2F8FF" />
              <stop offset="100%" stopColor="#FF2A6D" />
            </linearGradient>
          </defs>
          <rect x="2" y="10" width="6" height="96" fill="#00F0FF" />
          <path d="M18 14 L520 14 L506 20 L18 20 Z" fill="#FF2A6D" opacity="0.85" />
          <text
            x="22"
            y="72"
            fill="url(#neonTitleGrad)"
            fontFamily="Orbitron, sans-serif"
            fontWeight="900"
            fontSize="48"
            letterSpacing="4"
          >
            NEON RAIL
          </text>
          <text
            x="24"
            y="112"
            fill="#F8FAFC"
            fontFamily="Orbitron, sans-serif"
            fontWeight="800"
            fontSize="32"
            letterSpacing="11"
          >
            RUNNER
          </text>
          <rect x="235" y="96" width="265" height="4" fill="#00F0FF" opacity="0.65" />
        </svg>

        <div className="mt-3 flex items-center gap-3 rounded-lg border border-cyan-400/30 bg-[#090e1c]/88 px-3 py-2">
          <img
            src="/assets/aistudio/anime-portrait-illustration-of-a-beautiful_978bca3f.jpg"
            alt="Kitsune Runner"
            className="h-11 w-11 rounded-md object-cover border border-cyan-300/60"
          />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-cyan-400">
              Coureuse active
            </div>
            <div className="font-display text-sm font-bold tracking-wide text-white">
              KITSUNE-09
            </div>
          </div>
        </div>

        <p className="mt-2.5 max-w-md text-sm sm:text-base font-medium text-slate-300/95">
          Esquivez les trains à grande vitesse, enchaînez les frôlements et survolez les rames dans la métropole nocturne.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3 pointer-events-auto">
          <button
            type="button"
            onClick={onStart}
            className="flex items-center gap-2.5 rounded-lg border border-cyan-300 bg-cyan-400 px-6 py-3.5 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-slate-950 shadow-[0_0_24px_rgba(0,240,255,0.45)] transition-transform hover:scale-[1.02] hover:bg-cyan-300 active:scale-[0.98] cursor-pointer"
          >
            <Play className="h-5 w-5 fill-slate-950" />
            Lancer la course
          </button>

          <button
            type="button"
            onClick={() => setShowBoard((v) => !v)}
            className="flex items-center gap-2 rounded-lg border border-rose-500/60 bg-[#0c1224]/92 px-4 py-3.5 font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-rose-200 transition-colors hover:border-rose-400 hover:bg-[#141c36] cursor-pointer"
          >
            <Award className="h-4 w-4 text-rose-400" />
            Classement ({leaderboard.length})
          </button>
        </div>
      </div>

      {/* Bottom Single Control-Hint Line */}
      <div className="flex justify-center">
        <div className="rounded-md border border-slate-800 bg-[#080c18]/90 px-4 py-2 text-center text-xs sm:text-sm font-medium tracking-wide text-slate-300">
          Q / D ou ← / → Voies · Z / Espace Sauter · S Glisser · Échap Pause · Entrée Démarrer
        </div>
      </div>

      {/* Local Leaderboard Drawer */}
      {showBoard && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#04060d]/80 p-4 pointer-events-auto">
          <div className="w-full max-w-lg rounded-xl border border-cyan-500/40 bg-[#0a1020] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <Award className="h-5 w-5 text-amber-400" />
                <h2 className="font-display text-lg font-extrabold uppercase tracking-wider text-white">
                  Classement Local
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowBoard(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {leaderboard.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                Aucun score enregistré pour le moment. Lancez une course pour établir le premier record !
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                <div className="grid grid-cols-12 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <span className="col-span-2">#</span>
                  <span className="col-span-4">Coureur</span>
                  <span className="col-span-3 text-right">Score</span>
                  <span className="col-span-3 text-right">Dist. / Frôl.</span>
                </div>
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className={`grid grid-cols-12 items-center rounded-lg border px-3 py-2 text-sm ${
                      idx === 0
                        ? 'border-amber-400/50 bg-amber-500/10 text-amber-200'
                        : 'border-slate-800/90 bg-[#0e162b] text-slate-200'
                    }`}
                  >
                    <span className="col-span-2 font-mono-num font-bold text-cyan-400">
                      {idx + 1}
                    </span>
                    <span className="col-span-4 truncate font-semibold">{entry.playerName}</span>
                    <span className="col-span-3 text-right font-mono-num font-bold text-white">
                      {entry.score.toLocaleString('fr-FR')}
                    </span>
                    <span className="col-span-3 text-right font-mono-num text-xs text-slate-400">
                      {entry.distance}m · {entry.nearMisses}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
              {leaderboard.length > 0 ? (
                <button
                  type="button"
                  onClick={onClearLeaderboard}
                  className="flex items-center gap-1.5 text-xs font-semibold text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Réinitialiser
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setShowBoard(false)}
                className="rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-4 py-2 text-xs font-bold uppercase tracking-wider text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
