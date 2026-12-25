import type { GameReviewKind } from '@/games/game-list.core';

interface GameReviewBadgeProps {
  kind: GameReviewKind;
  label: string;
}

const BADGE_CLASS = 'shrink-0 text-sm leading-5 whitespace-nowrap';

const CLASS_BY_KIND: Record<GameReviewKind, string> = {
  'not-analysed': BADGE_CLASS + ' opacity-70',
  'nothing-to-replay': BADGE_CLASS + ' opacity-70',
  'to-replay':
    BADGE_CLASS + ' px-2 max-roomy:px-1.5 rounded-badge bg-points text-on-points font-bold',
  replayed: BADGE_CLASS + ' font-bold',
};

// @FollowsBlueprint atom-lookup-variants
export function GameReviewBadge({ kind, label }: GameReviewBadgeProps) {
  return <span className={CLASS_BY_KIND[kind]}>{label}</span>;
}
