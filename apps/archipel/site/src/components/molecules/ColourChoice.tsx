import type { PlayerColour } from '@domain/game-settings.types';
import { ColourBead } from '@site/components/atoms/ColourBead';
import { listColourOptions } from '@site/lib/lobby-screen.core';

interface ColourChoiceProps {
  readonly chosen: PlayerColour | null;
  readonly taken: readonly PlayerColour[];
  readonly label: string;
  readonly colourLabel: (colour: PlayerColour) => string;
  readonly onChoose: (colour: PlayerColour) => void;
}

// @FollowsBlueprint molecule-choice-without-a-select
export function ColourChoice({ chosen, taken, label, colourLabel, onChoose }: ColourChoiceProps) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-6 gap-1">
      {listColourOptions(chosen, taken).map(({ colour, isChosen, isTaken }) => {
        return (
          <button
            key={colour}
            type="button"
            role="radio"
            aria-checked={isChosen}
            aria-label={colourLabel(colour)}
            disabled={isTaken}
            onClick={() => onChoose(colour)}
            className="pressable focus-ring flex h-12.5 items-center justify-center rounded-full disabled:opacity-35"
          >
            <ColourBead colour={colour} />
          </button>
        );
      })}
    </div>
  );
}
