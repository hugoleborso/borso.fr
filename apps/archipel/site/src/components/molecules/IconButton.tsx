import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { TableButton } from '@site/components/atoms/TableButton';
import type {
  TableButtonSize,
  TableButtonTone,
} from '@site/components/atoms/table-button.variants';

interface IconButtonProps {
  readonly concept: IconConcept;
  readonly label: string;
  readonly onPress?: () => void;
  readonly tone?: TableButtonTone;
  readonly size?: TableButtonSize;
  readonly isDisabled?: boolean;
  readonly isPressed?: boolean;
  readonly iconSize?: number;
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
      <GameIcon concept={concept} size={iconSize} />
      {caption === undefined ? null : <span>{caption}</span>}
    </TableButton>
  );
}
