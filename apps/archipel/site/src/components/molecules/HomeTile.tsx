import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';

interface HomeTileProps {
  readonly concept: IconConcept;
  readonly label: string;
  readonly onPress: () => void;
  readonly isDisabled?: boolean;
}

// @FollowsBlueprint molecule-presentational
export function HomeTile({ concept, label, onPress, isDisabled = false }: HomeTileProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={isDisabled}
      className="pressable bg-parchment rounded-panel shadow-button border-parchment-edge/40 flex min-h-28 flex-1 flex-col items-center justify-center gap-3 border text-lg disabled:opacity-50"
    >
      <GameIcon concept={concept} size={30} />
      <span>{label}</span>
    </button>
  );
}
