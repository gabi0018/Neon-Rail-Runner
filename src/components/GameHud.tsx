import { AlertTriangle, Coins, Magnet, Pause, Shield, Volume2, VolumeX, Zap } from 'lucide-react';
import type { HudSnapshot } from '../types/game';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}

export function GameHud({ hud, muted, onPause, onToggleMute }: GameHudProps) {
  const magnetPct =
    hud.magnetDuration > 0
      ? Math.max(0, Math.min(100, (hud.magnetTimeLeft / hud.magnetDuration) * 100))
      : 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Perimeter Cluster */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Score, Distance, Coins & Power-Ups */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-4 rounded-lg border border-cyan-400/35 bg-[#080d1a]/88 px-4 py-2.5">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-cyan-400">Score</div>
              <div className="font-mono-num text-2xl sm:text-3xl font-bold leading-none text-white">
                {hud.score.toLocaleString('fr-FR')}
              </div>
            </div>

            <div className="h-8 w-px bg-slate-800" />

            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Distance</div>
              <div className="font-mono-num text-base sm:text-lg font-bold leading-tight text-slate-100">
                {hud.distance} m
              </div>
            </div>

            <div className="h-8 w-px bg-slate-800" />

            <div className="flex items-center gap-1.5">
              <Coins className="h-4 w-4 text-amber-400" />
              <span className="font-mono-num text-base sm:text-lg font-bold text-amber-300">
                {hud.coins}
              </span>
            </div>

            <div
              className={`rounded px-2 py-0.5 font-display text-xs font-extrabold tracking-wider ${
                hud.multiplier > 1
                  ? 'border border-rose-400 bg-rose-500/25 text-rose-200'
                  : 'border border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              x{hud.multiplier}
            </div>
          </div>

          {/* Active Power-Up Status Chips */}
          {(hud.shieldActive || hud.magnetTimeLeft > 0) && (
            <div className="flex flex-wrap items-center gap-2">
              {hud.shieldActive && (
                <div className="flex items-center gap-1.5 rounded-md border border-cyan-400/60 bg-[#081526]/92 px-3 py-1 text-xs font-bold uppercase tracking-wider text-cyan-300">
                  <Shield className="h-3.5 w-3.5 text-cyan-400" />
                  Bouclier Actif
                </div>
              )}

              {hud.magnetTimeLeft > 0 && (
                <div className="flex items-center gap-2 rounded-md border border-rose-400/60 bg-[#1a0b1e]/92 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-200">
                  <Magnet className="h-3.5 w-3.5 text-rose-400" />
                  <span>Aimant</span>
                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-rose-400 transition-[width] duration-75"
                      style={{ width: `${magnetPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Train Lane Warnings & Near-Miss Callout */}
        <div className="hidden sm:flex flex-col items-center gap-2">
          {hud.laneWarnings.some(Boolean) && (
            <div className="flex items-center gap-2 rounded-md border border-rose-500/60 bg-[#190913]/90 px-3 py-1.5">
              <AlertTriangle className="h-4 w-4 text-rose-400" />
              <div className="flex items-center gap-1.5">
                {hud.laneWarnings.map((active, idx) => (
                  <span
                    key={idx}
                    className={`h-2.5 w-6 rounded-sm ${
                      active ? 'bg-rose-500' : 'bg-slate-800'
                    }`}
                  />
                ))}
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-200">
                Train
              </span>
            </div>
          )}

          {hud.nearMissEvent && (
            <div
              key={hud.nearMissEvent.id}
              className="flex items-center gap-2 rounded-lg border border-cyan-300 bg-[#061826]/95 px-4 py-1.5 shadow-[0_0_20px_rgba(0,240,255,0.4)]"
            >
              <Zap className="h-4 w-4 text-amber-300" />
              <span className="font-display text-xs font-extrabold uppercase tracking-wider text-cyan-200">
                {hud.nearMissEvent.label}
              </span>
              <span className="font-mono-num text-sm font-bold text-amber-300">
                +{hud.nearMissEvent.points}
              </span>
            </div>
          )}
        </div>

        {/* Top-Right: Speed, Mute & Pause Controls */}
        <div className="flex items-center gap-2">
          <div className="hidden md:flex flex-col items-end rounded-lg border border-slate-800 bg-[#080d1a]/88 px-3 py-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Vitesse</span>
            <span className="font-mono-num text-sm font-bold text-cyan-300">{hud.speedKmh} km/h</span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="pointer-events-auto rounded-lg border border-slate-700/80 bg-[#080d1a]/90 p-2.5 text-slate-200 transition-colors hover:border-cyan-400 hover:text-cyan-300 cursor-pointer"
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-400" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            className="pointer-events-auto rounded-lg border border-slate-700/80 bg-[#080d1a]/90 p-2.5 text-slate-200 transition-colors hover:border-cyan-400 hover:text-cyan-300 cursor-pointer"
            aria-label="Pause"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mobile Near-Miss Banner */}
      {hud.nearMissEvent && (
        <div className="sm:hidden self-center mb-4 flex items-center gap-2 rounded-lg border border-cyan-300 bg-[#061826]/95 px-3.5 py-1.5">
          <Zap className="h-4 w-4 text-amber-300" />
          <span className="font-display text-xs font-extrabold uppercase tracking-wider text-cyan-200">
            {hud.nearMissEvent.label}
          </span>
          <span className="font-mono-num text-sm font-bold text-amber-300">
            +{hud.nearMissEvent.points}
          </span>
        </div>
      )}
    </div>
  );
}
