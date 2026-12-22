import { type CardId, type CardKind, parseCardId } from '@domain/review-event.core';
import type { Skill } from '@/training/training-card.types';

export const SKILLS: readonly Skill[] = [
  'blunders',
  'tactics',
  'endgames',
  'openings',
  'patterns',
  'strategy',
  'words',
  'vision',
  'reflex',
];

const SKILL_BY_KIND = {
  move: 'openings',
  name: 'openings',
  trap: 'openings',
  tactic: 'tactics',
  endgame: 'endgames',
  pattern: 'patterns',
  strategy: 'strategy',
  word: 'words',
  vision: 'vision',
  reflex: 'reflex',
  blunder: 'blunders',
  game: null,
} as const satisfies Record<CardKind, Skill | null>;

const KINDS_ASKED_ON_A_DECK_PAGE: ReadonlySet<CardKind> = new Set(['move', 'trap']);

export function findCardKind(cardId: CardId): CardKind | null {
  return parseCardId(cardId)?.kind ?? null;
}

// @FollowsBlueprint core-lookup-table
export function findCardSkill(cardId: CardId): Skill | null {
  const kind = findCardKind(cardId);
  return kind === null ? null : SKILL_BY_KIND[kind];
}

export function findSessionSkill(cardId: CardId): Skill | null {
  const kind = findCardKind(cardId);
  return kind === null || KINDS_ASKED_ON_A_DECK_PAGE.has(kind) ? null : SKILL_BY_KIND[kind];
}
