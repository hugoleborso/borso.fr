import type { SettledReviewKind } from '@/games/game-list.core';

interface GameReviewBadgeProps {
  kind: SettledReviewKind;
  label: string;
}

const BADGE_CLASS = 'shrink-0 text-sm leading-5 whitespace-nowrap';

const CLASS_BY_KIND: Record<SettledReviewKind, string> = {
  'not-analysed': BADGE_CLASS + ' opacity-70',
  'nothing-to-replay': BADGE_CLASS + ' opacity-70',
  replayed: BADGE_CLASS + ' font-bold',
};

// @FollowsBlueprint atom-lookup-variants
export function GameReviewBadge({ kind, label }: GameReviewBadgeProps) {
  return <span className={CLASS_BY_KIND[kind]}>{label}</span>;
}
