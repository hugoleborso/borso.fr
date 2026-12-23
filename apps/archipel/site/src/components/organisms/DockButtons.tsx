import type { Action } from '@domain/action.types';
import { IconButton } from '@site/components/molecules/IconButton';
import { useTranslation } from 'react-i18next';

interface DockButtonsProps {
  readonly skip: Action | null;
  readonly isSending: boolean;
  readonly onSkip: (action: Action) => void;
  readonly onCancelAim: (() => void) | null;
  readonly onOpenReactions: () => void;
}

// @FollowsBlueprint organism-presentational
export function DockButtons({
  skip,
  isSending,
  onSkip,
  onCancelAim,
  onOpenReactions,
}: DockButtonsProps) {
  const { t } = useTranslation('game');
  return (
    <>
      {skip === null ? null : (
        <IconButton
          concept="marker.refuse"
          label={t('board.skip')}
          tone="stop"
          size="square"
          isDisabled={isSending}
          onPress={() => onSkip(skip)}
        />
      )}
      {onCancelAim === null ? null : (
        <IconButton
          concept="marker.refuse"
          label={t('cancel')}
          tone="stop"
          size="square"
          onPress={onCancelAim}
        />
      )}
      <IconButton
        concept="marker.reaction"
        label={t('reaction.open')}
        size="square"
        onPress={onOpenReactions}
      />
    </>
  );
}
