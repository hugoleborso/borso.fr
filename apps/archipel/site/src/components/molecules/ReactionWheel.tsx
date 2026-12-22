import { REACTIONS, type Reaction } from '@domain/views/live-message.types';
import type { ReactNode } from 'react';
import { GameIcon } from '@site/components/atoms/GameIcon';

interface ReactionWheelProps {
  readonly labelOf: (reaction: Reaction) => string;
  readonly onReact: (reaction: Reaction) => void;
  readonly centre: ReactNode;
}

const WHEEL_RADIUS_PIXELS = 92;
const HALF_TURNS_PER_TURN = 2;
const FULL_TURN_RADIANS = HALF_TURNS_PER_TURN * Math.PI;
const QUARTER_TURN_RADIANS = Math.PI / HALF_TURNS_PER_TURN;

function placeOnWheel(index: number): { left: number; top: number } {
  const angle = (index / REACTIONS.length) * FULL_TURN_RADIANS - QUARTER_TURN_RADIANS;
  return {
    left: Math.cos(angle) * WHEEL_RADIUS_PIXELS,
    top: Math.sin(angle) * WHEEL_RADIUS_PIXELS,
  };
}

// @FollowsBlueprint molecule-presentational
export function ReactionWheel({ labelOf, onReact, centre }: ReactionWheelProps) {
  return (
    <div className="animate-pop relative h-0 w-0" role="menu">
      <span className="absolute -translate-x-1/2 -translate-y-1/2">{centre}</span>
      {REACTIONS.map((reaction, index) => {
        const place = placeOnWheel(index);
        return (
          <button
            key={reaction}
            type="button"
            role="menuitem"
            aria-label={labelOf(reaction)}
            onClick={() => onReact(reaction)}
            className="pressable bg-parchment-light text-ink shadow-panel absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
            style={{ left: place.left, top: place.top }}
          >
            <GameIcon concept={`reaction.${reaction}`} size={30} />
          </button>
        );
      })}
    </div>
  );
}
