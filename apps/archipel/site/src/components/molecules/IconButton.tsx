import type { PlayerColour } from '@domain/game-settings.types';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import { TableButton } from '@site/components/atoms/TableButton';
import type {
  TableButtonSize,
  TableButtonTone,
} from '@site/components/atoms/table-button.variants';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';

interface IconButtonProps {
  readonly concept: ShownConcept;
  readonly label: string;
  readonly onPress?: () => void;
  readonly tone?: TableButtonTone;
  readonly size?: TableButtonSize;
  readonly isDisabled?: boolean;
  readonly isPressed?: boolean;
  readonly iconSize?: number;
  readonly figureColour?: PlayerColour | null;
  readonly caption?: string;
  readonly testId?: string;
}

const DEFAULT_ICON_SIZE = 22;

// @FollowsBlueprint molecule-presentational
export function IconButton({
  concept,
  label,
  onPress,
  tone = 'plain',
  size = 'square',
  isDisabled = false,
  isPressed,
  iconSize = DEFAULT_ICON_SIZE,
  figureColour = null,
  caption,
  testId,
}: IconButtonProps) {
  return (
    <TableButton
      tone={tone}
      size={size}
      label={label}
      onPress={onPress}
      isDisabled={isDisabled}
      isPressed={isPressed}
      testId={testId}
    >
      <ConceptIcon concept={concept} colour={figureColour} size={iconSize} />
      {caption === undefined ? null : <span>{caption}</span>}
    </TableButton>
  );
}
