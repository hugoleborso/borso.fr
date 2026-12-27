import type { Action } from '@domain/action.types';
import { IconButton } from '@site/components/molecules/IconButton';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface GameFloatsProps {
  readonly children: ReactNode;
  readonly skip: Action | null;
  readonly isSending: boolean;
  readonly onSkip: (action: Action) => void;
  readonly onCancelAim: (() => void) | null;
}

// @FollowsBlueprint organism-presentational
export function GameFloats({ children, skip, isSending, onSkip, onCancelAim }: GameFloatsProps) {
  const { t } = useTranslation('game');
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center gap-1 short:gap-0.5 px-2 pt-14 pb-2 *:pointer-events-auto lg:pt-20"
      data-testid="game-floats"
      data-floats-over
    >
      {children}
      {skip === null && onCancelAim === null ? null : (
        <div className="mt-auto flex gap-2">
          {skip === null ? null : (
            <IconButton
              concept="marker.refuse"
              label={t('board.skip')}
              tone="stop"
              size="round"
              isDisabled={isSending}
              onPress={() => onSkip(skip)}
            />
          )}
          {onCancelAim === null ? null : (
            <IconButton
              concept="marker.refuse"
              label={t('cancel')}
              tone="stop"
              size="round"
              onPress={onCancelAim}
            />
          )}
        </div>
      )}
    </div>
  );
}
