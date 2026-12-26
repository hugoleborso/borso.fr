import type { BuiltDeck } from '@/decks/deck.utils';
import type { Skill } from '@/training/training-card.types';

export interface AppScreenProps {
  decks: BuiltDeck[];
  deckId: string | null;
  lineName?: string | null;
  skill: Skill | null;
  gameId: string | null;
}
