import type { PlayerColour } from '@domain/game-settings.types';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { Check } from 'lucide-react';

interface ColourBeadProps {
  readonly colour: PlayerColour;
}

// @FollowsBlueprint atom-plain
export function ColourBead({ colour }: ColourBeadProps) {
  const { body, ink } = paintPlayerColour(colour);
  return (
    <span className="colour-bead" style={{ backgroundColor: body, color: ink }}>
      <Check aria-hidden="true" className="size-5" strokeWidth={3.5} />
    </span>
  );
}
