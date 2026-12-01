export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type PowerUpType = 'magnet' | 'shield';

export type LaneIndex = -1 | 0 | 1;

export interface NearMissNotification {
  id: number;
  points: number;
  multiplier: number;
  label: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  distance: number;
  coins: number;
  multiplier: number;
  nearMissCount: number;
  speedKmh: number;
  magnetTimeLeft: number;
  magnetDuration: number;
  shieldActive: boolean;
  invulnTimeLeft: number;
  nearMissEvent: NearMissNotification | null;
  laneWarnings: [boolean, boolean, boolean];
  bestScore: number;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  score: number;
  distance: number;
  coins: number;
  nearMisses: number;
  createdAt: string;
}

export interface RunSummary {
  score: number;
  distance: number;
  coins: number;
  nearMisses: number;
  maxMultiplier: number;
}
