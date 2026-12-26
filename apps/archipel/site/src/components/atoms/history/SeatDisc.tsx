import type { PlayerColour } from '@domain/game-settings.types';
import { RobotFace } from '@site/components/atoms/RobotFace';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { cva } from 'class-variance-authority';

const disc = cva(
  'flex shrink-0 items-center justify-center rounded-full font-display leading-none',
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

const FACE_SIZE = { small: 28, medium: 36, large: 44 } as const;

interface SeatDiscProps {
  readonly nickname: string;
  readonly colour: PlayerColour | null;
  readonly isBot?: boolean;
  readonly size?: 'small' | 'medium' | 'large';
}

// @FollowsBlueprint atom-variant
export function SeatDisc({ nickname, colour, isBot = false, size = 'medium' }: SeatDiscProps) {
  if (isBot) return <RobotFace colour={colour} size={FACE_SIZE[size]} className="shrink-0" />;
  const paint = colour === null ? null : paintPlayerColour(colour);
  const style = paint === null ? undefined : { backgroundColor: paint.fill, color: paint.ink };
  return (
    <span
      className={disc({
        size,
        className: paint === null ? 'on-panel bg-shoal-near' : '',
      })}
      style={style}
      aria-hidden="true"
    >
      {nickname.charAt(0).toLocaleUpperCase()}
    </span>
  );
}
