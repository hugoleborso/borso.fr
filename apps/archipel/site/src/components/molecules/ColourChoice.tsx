import { clsx } from 'clsx';
import type { PlayerColour } from '@domain/game-settings.types';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { listColourOptions } from '@site/lib/lobby-screen.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';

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
    <div role="radiogroup" aria-label={label} className="grid grid-cols-4 gap-2">
      {listColourOptions(chosen, taken).map(({ colour, isChosen, isTaken }) => {
        const paint = paintPlayerColour(colour);
        return (
          <button
            key={colour}
            type="button"
            role="radio"
            aria-checked={isChosen}
            aria-label={colourLabel(colour)}
            disabled={isTaken}
            onClick={() => onChoose(colour)}
            className={clsx(
              'pressable rounded-panel flex h-15 items-center justify-center disabled:opacity-45',
              isChosen
                ? 'bg-parchment border-gold border-[3px]'
                : 'bg-parchment-sunk border-parchment-edge border',
            )}
          >
            <ColourDisc fill={paint.body} ink={paint.ink} size={40} />
          </button>
        );
      })}
    </div>
  );
}
