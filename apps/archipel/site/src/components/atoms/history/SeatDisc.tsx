import type { PlayerColour } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { cva } from 'class-variance-authority';

const disc = cva(
  'font-display flex shrink-0 items-center justify-center rounded-full border-2 leading-none',
  {
    variants: {
      size: {
        small: 'size-7 text-sm',
        medium: 'size-9 text-base',
        large: 'size-11 text-xl',
      },
    },
  },
);

const ICON_SIZE = { small: 16, medium: 20, large: 26 } as const;

interface SeatDiscProps {
  readonly nickname: string;
  readonly colour: PlayerColour | null;
  readonly isBot?: boolean;
  readonly size?: 'small' | 'medium' | 'large';
}

// @FollowsBlueprint atom-variant
export function SeatDisc({ nickname, colour, isBot = false, size = 'medium' }: SeatDiscProps) {
  const paint = colour === null ? null : paintPlayerColour(colour);
  const style =
    paint === null
      ? undefined
      : { backgroundColor: paint.fill, borderColor: paint.edge, color: paint.ink };
  return (
    <span
      className={disc({
        size,
        className: paint === null ? 'bg-sea border-oak-deep text-on-dark' : '',
      })}
      style={style}
      aria-hidden="true"
    >
      {isBot ? (
        <GameIcon concept="marker.bot" size={ICON_SIZE[size]} />
      ) : (
        nickname.charAt(0).toLocaleUpperCase()
      )}
    </span>
  );
}
