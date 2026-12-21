import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { TableButton } from '@site/components/atoms/TableButton';

interface HomeTileProps {
  readonly concept: IconConcept;
  readonly label: string;
  readonly onPress: () => void;
  readonly isDisabled?: boolean;
}

// @FollowsBlueprint molecule-presentational
export function HomeTile({ concept, label, onPress, isDisabled = false }: HomeTileProps) {
  return (
    <TableButton tone="paper" size="tile-large" onPress={onPress} isDisabled={isDisabled}>
      <GameIcon concept={concept} size={30} />
      <span className="text-base">{label}</span>
    </TableButton>
  );
}
