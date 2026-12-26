import type { Action } from '@domain/action.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { IconButton } from '@site/components/molecules/IconButton';
import { readChoiceConcept } from '@site/lib/board/board-labels.core';
import { isBlockerMove } from '@site/lib/board/board-targets.core';
import { useEscapeKey } from '@site/lib/escape-key.hook';
import { useOutsidePress } from '@site/lib/outside-press.hook';

export interface BoardChoicePlace {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

interface BoardChoiceProps {
  readonly actions: readonly Action[];
  readonly colour: PlayerColour | null;
  readonly place: BoardChoicePlace;
  readonly canStartMove: boolean;
  readonly labelOf: (action: Action) => string;
  readonly secondStep: { readonly concept: IconConcept; readonly label: string };
  readonly onPick: (action: Action) => void;
  readonly onStartMove: () => void;
  readonly onDismiss: () => void;
}

const BUBBLE_ICON_SIZE = 28;
const BOARD_SURFACE = '[data-board]';

// @FollowsBlueprint molecule-presentational
export function BoardChoice({
  actions,
  colour,
  place,
  canStartMove,
  labelOf,
  secondStep,
  onPick,
  onStartMove,
  onDismiss,
}: BoardChoiceProps) {
  useEscapeKey(onDismiss, 'layer');
  useOutsidePress(BOARD_SURFACE, onDismiss);
  return (
    <div
      className="bg-parchment-light shadow-tile rounded-field animate-pop absolute z-20 flex flex-wrap items-center justify-center gap-2 p-2"
      style={place}
      role="group"
      data-testid="board-choice"
      data-floats-over
    >
      {actions.map((action, index) => (
        <IconButton
          key={index}
          concept={readChoiceConcept(action)}
          label={labelOf(action)}
          figureColour={isBlockerMove(action) ? null : colour}
          size="square"
          iconSize={BUBBLE_ICON_SIZE}
          onPress={() => onPick(action)}
        />
      ))}
      {canStartMove ? (
        <IconButton
          concept={secondStep.concept}
          label={secondStep.label}
          size="square"
          iconSize={BUBBLE_ICON_SIZE}
          onPress={onStartMove}
        />
      ) : null}
    </div>
  );
}
