import type { Action } from '@domain/action.types';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { DismissLayer } from '@site/components/atoms/DismissLayer';
import { IconButton } from '@site/components/molecules/IconButton';
import { readChoiceConcept } from '@site/lib/board/board-labels.core';

interface BoardChoiceProps {
  readonly actions: readonly Action[];
  readonly canStartMove: boolean;
  readonly labelOf: (action: Action) => string;
  readonly secondStep: { readonly concept: IconConcept; readonly label: string };
  readonly cancelLabel: string;
  readonly onPick: (action: Action) => void;
  readonly onStartMove: () => void;
  readonly onDismiss: () => void;
}

// @FollowsBlueprint molecule-presentational
export function BoardChoice({
  actions,
  canStartMove,
  labelOf,
  secondStep,
  cancelLabel,
  onPick,
  onStartMove,
  onDismiss,
}: BoardChoiceProps) {
  return (
    <>
      <DismissLayer tone="clear" onDismiss={onDismiss} />
      <div
        className="bg-parchment-light shadow-panel rounded-panel animate-pop absolute inset-x-2 bottom-2 z-20 flex flex-wrap items-center justify-center gap-2 p-2"
        role="group"
        data-testid="board-choice"
      >
        {actions.map((action, index) => (
          <IconButton
            key={index}
            concept={readChoiceConcept(action)}
            label={labelOf(action)}
            size="square"
            onPress={() => onPick(action)}
          />
        ))}
        {canStartMove ? (
          <IconButton
            concept={secondStep.concept}
            label={secondStep.label}
            size="square"
            onPress={onStartMove}
          />
        ) : null}
        <IconButton
          concept="marker.refuse"
          label={cancelLabel}
          tone="stop"
          size="round"
          onPress={onDismiss}
        />
      </div>
    </>
  );
}
