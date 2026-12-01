import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal } from './components/GameOverModal';
import { PauseModal } from './components/PauseModal';
import { TitleOverlay } from './components/TitleOverlay';
import { NeonRunnerEngine } from './game/engine';
import {
  clearLeaderboard,
  getBestScore,
  loadLastPlayerName,
  loadLeaderboard,
  qualifiesForLeaderboard,
  saveLeaderboardScore,
} from './game/leaderboard';
import type { GamePhase, HudSnapshot, LeaderboardEntry, RunSummary } from './types/game';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  score: 0,
  distance: 0,
  coins: 0,
  multiplier: 1,
  nearMissCount: 0,
  speedKmh: 56,
  magnetTimeLeft: 0,
  magnetDuration: 9,
  shieldActive: false,
  invulnTimeLeft: 0,
  nearMissEvent: null,
  laneWarnings: [false, false, false],
  bestScore: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NeonRunnerEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    bestScore: getBestScore(),
  }));
  const [muted, setMuted] = useState(false);
  const [customTrackName, setCustomTrackName] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new NeonRunnerEngine(mount, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onPhaseChange: (nextPhase) => {
        setPhase(nextPhase);
      },
      onGameOver: (summary) => {
        setRunSummary(summary);
        setLeaderboard(loadLeaderboard());
      },
    });

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    setRunSummary(null);
    engineRef.current?.startNewRun();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setRunSummary(null);
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    if (!engineRef.current) return;
    const isMuted = engineRef.current.sound.toggleMute();
    setMuted(isMuted);
  }, []);

  const handleSaveScore = useCallback(
    (playerName: string) => {
      if (!runSummary) return;
      const updated = saveLeaderboardScore({
        playerName,
        score: runSummary.score,
        distance: runSummary.distance,
        coins: runSummary.coins,
        nearMisses: runSummary.nearMisses,
      });
      setLeaderboard(updated);
    },
    [runSummary]
  );

  const handleClearLeaderboard = useCallback(() => {
    const empty = clearLeaderboard();
    setLeaderboard(empty);
  }, []);

  const handleSelectMusicFile = useCallback((file: File) => {
    if (!engineRef.current) return;
    const trackName = engineRef.current.sound.setCustomMusicFile(file);
    setCustomTrackName(trackName);
  }, []);

  const handleResetMusic = useCallback(() => {
    if (!engineRef.current) return;
    engineRef.current.sound.clearCustomMusic();
    setCustomTrackName(null);
  }, []);

  // Sync mute icon when pressing M and allow Enter/Space quick restart on GameOver
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyM' && engineRef.current) {
        setMuted(engineRef.current.sound.isMuted());
        return;
      }
      if (phase === 'gameover' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, handleStart]);

  const bestScore = leaderboard.length > 0 ? leaderboard[0].score : hud.bestScore;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#070913]">
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {phase === 'title' && (
        <TitleOverlay
          bestScore={bestScore}
          leaderboard={leaderboard}
          muted={muted}
          customTrackName={customTrackName}
          onStart={handleStart}
          onToggleMute={handleToggleMute}
          onClearLeaderboard={handleClearLeaderboard}
          onSelectMusicFile={handleSelectMusicFile}
          onResetMusic={handleResetMusic}
        />
      )}

      {phase === 'playing' && (
        <GameHud
          hud={hud}
          muted={muted}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          score={hud.score}
          distance={hud.distance}
          onResume={handleResume}
          onRestart={handleStart}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {phase === 'gameover' && runSummary && (
        <GameOverModal
          summary={runSummary}
          qualifies={qualifiesForLeaderboard(runSummary.score)}
          defaultPlayerName={loadLastPlayerName()}
          leaderboard={leaderboard}
          onSaveScore={handleSaveScore}
          onRestart={handleStart}
          onReturnTitle={handleReturnTitle}
        />
      )}
    </div>
  );
}
