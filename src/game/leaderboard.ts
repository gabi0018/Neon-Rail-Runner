import type { LeaderboardEntry } from '../types/game';

const STORAGE_KEY = 'neon_rail_runner_leaderboard_v1';
const LAST_NAME_KEY = 'neon_rail_runner_last_name_v1';
const MAX_ENTRIES = 8;

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is LeaderboardEntry =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.id === 'string' &&
          typeof item.playerName === 'string' &&
          typeof item.score === 'number' &&
          typeof item.distance === 'number' &&
          typeof item.coins === 'number' &&
          typeof item.nearMisses === 'number' &&
          typeof item.createdAt === 'string'
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_ENTRIES);
  } catch {
    return [];
  }
}

export function getBestScore(): number {
  const entries = loadLeaderboard();
  return entries.length > 0 ? entries[0].score : 0;
}

export function qualifiesForLeaderboard(score: number): boolean {
  if (score <= 0) return false;
  const entries = loadLeaderboard();
  if (entries.length < MAX_ENTRIES) return true;
  return score > entries[entries.length - 1].score;
}

export function saveLeaderboardScore(entry: Omit<LeaderboardEntry, 'id' | 'createdAt'>): LeaderboardEntry[] {
  const cleanName = entry.playerName.trim().slice(0, 16) || 'CYBER-77';
  const nextEntry: LeaderboardEntry = {
    ...entry,
    playerName: cleanName.toUpperCase(),
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };

  const current = loadLeaderboard();
  const updated = [...current, nextEntry]
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_ENTRIES);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.localStorage.setItem(LAST_NAME_KEY, nextEntry.playerName);
  } catch {
    // Ignore storage quota errors cleanly
  }

  return updated;
}

export function clearLeaderboard(): LeaderboardEntry[] {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return [];
}

export function loadLastPlayerName(): string {
  try {
    return window.localStorage.getItem(LAST_NAME_KEY) || 'RUNNER-01';
  } catch {
    return 'RUNNER-01';
  }
}
