import type { PlayerColour } from '@domain/game-settings.types';
import { TableButton } from '@site/components/atoms/TableButton';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';

interface MainActionButtonProps {
  readonly concept: ShownConcept;
  readonly colour: PlayerColour | null;
  readonly label: string;
  readonly tally: string | null;
  readonly isLabelHidden: boolean;
  readonly onPress: (() => void) | undefined;
}

const ICON_SIZE = 20;

// @FollowsBlueprint molecule-presentational
export function MainActionButton({
  concept,
  colour,
  label,
  tally,
  isLabelHidden,
  onPress,
}: MainActionButtonProps) {
  return (
    <TableButton
      tone="go"
      size="band"
      className="shrink-0"
      isDisabled={onPress === undefined}
      onPress={onPress}
      testId="main-action"
    >
      <ConceptIcon concept={concept} colour={colour} size={ICON_SIZE} className="shrink-0" />
      <span className={isLabelHidden ? 'sr-only' : undefined}>{label}</span>
      {tally === null ? null : (
        <span className="text-[0.9375rem] lg:text-[1.0625rem]" data-testid="action-tally">
          {tally}
        </span>
      )}
    </TableButton>
  );
}
