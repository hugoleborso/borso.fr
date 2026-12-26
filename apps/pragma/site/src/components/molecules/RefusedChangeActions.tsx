import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import type { ToldRefusal } from '../../lib/band/told-refusals.core';
import { Button } from '../atoms/Button';
import { IconButton } from '../atoms/IconButton';

export interface RefusedChangeActionsProps {
  readonly change: ToldRefusal;
  readonly onSendAgain: (key: string) => void;
  readonly onDismiss: (key: string) => void;
}

// @FollowsBlueprint molecule-presentational
export function RefusedChangeActions(props: RefusedChangeActionsProps): JSX.Element {
  const { t } = useTranslation();
  const { change } = props;
  return (
    <div className="flex shrink-0 items-center gap-2">
      {change.canSendAgain ? (
        <Button
          variant="quiet"
          size="sm"
          icon="arrowR"
          onClick={() => props.onSendAgain(change.key)}
        >
          {t('common.sendAgain')}
        </Button>
      ) : null}
      <IconButton
        icon="close"
        label={t(change.deleted === null ? 'common.dropChange' : 'common.closeFailure')}
        onClick={() => props.onDismiss(change.key)}
      />
    </div>
  );
}
