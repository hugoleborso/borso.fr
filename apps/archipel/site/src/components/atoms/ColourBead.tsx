import type { PlayerColour } from '@domain/game-settings.types';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { Check, X } from 'lucide-react';

interface ColourBeadProps {
  readonly colour: PlayerColour;
  readonly isTaken?: boolean;
}

// @FollowsBlueprint atom-plain
export function ColourBead({ colour, isTaken = false }: ColourBeadProps) {
  const { body, ink } = paintPlayerColour(colour);
  const Mark = isTaken ? X : Check;
  return (
    <span
      className="colour-bead"
      style={{ backgroundColor: body, color: ink }}
      data-taken={isTaken ? '' : undefined}
    >
      <Mark aria-hidden="true" className="size-5" strokeWidth={3.5} />
    </span>
  );
}
