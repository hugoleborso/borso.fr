import type { PlayedGame } from './played-game.types';

export type SiteFailure =
  | { outcome: 'unknown-player' | 'offline' | 'stopped' }
  | { outcome: 'refused' | 'unreadable'; status: string };

// @FollowsBlueprint domain-types-module
export type SiteRead<Value> = { outcome: 'read'; value: Value } | SiteFailure;

export type GameCandidate = () => PlayedGame | null;

export interface CreationRange {
  since: number | null;
  until: number | null;
}

export interface LichessPage {
  candidates: GameCandidate[];
  createdAts: number[];
}

export type ChesscomMonth = { kind: 'listed'; candidates: GameCandidate[] } | { kind: 'missing' };
