import type { CardKind, ReviewOutcome } from '@domain/review-event.core';
import type { GameSite } from '@/games/played-game.types';
import type { Skill } from '@/training/training-card.types';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// @FollowsBlueprint core-parse-untrusted
export function readErrorTags(error: unknown): Record<string, string> {
  if (!isPlainRecord(error) || !isPlainRecord(error.tags)) return {};
  const tags: Record<string, string> = {};
  for (const [name, value] of Object.entries(error.tags)) {
    if (typeof value === 'string') tags[name] = value;
  }
  return tags;
}

export type ProductEvent =
  | { name: 'review_session_started' }
  | { name: 'review_session_completed' }
  | { name: 'card_reviewed'; cardKind: CardKind; outcome: ReviewOutcome }
  | { name: 'new_cards_introduced'; count: number }
  | { name: 'deck_opened'; deckId: string }
  | { name: 'line_learned'; deckId: string }
  | { name: 'opponent_game_started'; deckId: string }
  | { name: 'opponent_left_deck'; deckId: string }
  | { name: 'training_session_started'; skill: Skill }
  | {
      name: 'training_session_completed';
      skill: Skill;
      cardCount: number;
      recalledCount: number;
    }
  | { name: 'mission_completed'; missionId: string }
  | { name: 'games_imported'; site: GameSite; count: number }
  | { name: 'game_analysed'; blunderCount: number; missCount: number }
  | { name: 'sync_completed'; pushed: number; pulled: number };
