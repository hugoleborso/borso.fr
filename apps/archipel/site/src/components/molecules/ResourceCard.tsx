import type { HandCard } from '@domain/board/board.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { CountBadge } from '@site/components/atoms/CountBadge';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { selectCardConcept } from '@site/lib/game-hand.core';

interface ResourceCardProps {
  readonly card: HandCard;
  readonly count: number | null;
  readonly label: string;
  readonly rate?: number | null;
  readonly isDimmed?: boolean;
  readonly isRaised?: boolean;
  readonly onPress?: () => void;
  readonly size?: 'hand' | 'small' | 'tray';
}

const ICON_CLASS = { hand: 'lg:size-9', small: '', tray: '' } as const;
const ICON_SIZE = { hand: 28, small: 20, tray: 24 } as const;
const FACE_SIZE = {
  hand: 'shadow-raised h-12 w-full lg:h-16',
  small: 'h-10 w-full',
  tray: 'aspect-square w-full',
} as const;

// @FollowsBlueprint molecule-presentational
export function ResourceCard({
  card,
  count,
  label,
  rate = null,
  isDimmed = false,
  isRaised = false,
  onPress,
  size = 'hand',
}: ResourceCardProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onPress}
      disabled={onPress === undefined}
      className="pressable relative flex min-w-0 flex-1 flex-col items-stretch disabled:cursor-default"
      data-card={card}
    >
      {rate === null ? null : (
        <span className="bg-ink-on-panel text-on-dark rounded-full absolute -top-2 left-0 z-10 px-1 text-xs leading-4">
          {`${rate}:1`}
        </span>
      )}
      <CardFace colour={card} isDimmed={isDimmed} isRaised={isRaised} className={FACE_SIZE[size]}>
        <GameIcon
          concept={selectCardConcept(card)}
          size={ICON_SIZE[size]}
          className={ICON_CLASS[size]}
        />
      </CardFace>
      {count === null ? null : (
        <span className="absolute -right-0.5 -bottom-1.5">
          <CountBadge value={count} />
        </span>
      )}
    </button>
  );
}
