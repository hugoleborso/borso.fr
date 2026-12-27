import type { PlayerColour } from '@domain/game-settings.types';
import { paintPlayerColour } from '@site/styles/player-colours.utils';

interface RobotFaceProps {
  readonly colour: PlayerColour | null;
  readonly size: number;
  readonly className?: string;
}

const ANY_ROBOT = { body: 'var(--color-lagoon)', ink: 'var(--color-on-dark)' } as const;

// @FollowsBlueprint atom-generated-illustration
export function RobotFace({ colour, size, className }: RobotFaceProps) {
  const { body, ink } = colour === null ? ANY_ROBOT : paintPlayerColour(colour);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
      data-robot-face={colour ?? 'any'}
    >
      <path d="M15 3h2v6h-2z" className="fill-ink-on-panel" />
      <circle cx="16" cy="3.5" r="2.6" className="fill-sun" />
      <rect x="1.5" y="15" width="4" height="8" rx="2" className="fill-ink-on-panel" />
      <rect x="26.5" y="15" width="4" height="8" rx="2" className="fill-ink-on-panel" />
      <rect
        x="4"
        y="8"
        width="24"
        height="21"
        rx="9"
        strokeWidth="1.5"
        className={colour === 'white' ? 'stroke-robot-rim' : 'stroke-none'}
        style={{ fill: body }}
      />
      <rect x="7.5" y="13" width="17" height="9" rx="4.5" className="fill-robot-visor" />
      <circle cx="12.5" cy="17.5" r="1.9" className="fill-robot-eye" />
      <circle cx="19.5" cy="17.5" r="1.9" className="fill-robot-eye" />
      <path d="M13 25.3h6" strokeWidth="1.6" strokeLinecap="round" style={{ stroke: ink }} />
    </svg>
  );
}
