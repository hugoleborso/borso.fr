/** @Feature sessions */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '../atoms/IconButton';
import { IconButtonLink } from '../atoms/IconButtonLink';

export interface ConcertHeaderActionsProps {
  readonly sessionId: string;
  readonly onEdit: () => void;
}

// @FollowsBlueprint molecule-presentational
export function ConcertHeaderActions({
  sessionId,
  onEdit,
}: ConcertHeaderActionsProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <>
      <IconButtonLink
        variant="secondary"
        icon="audience"
        label={t('audience.panelTitle')}
        to={`/sessions/${sessionId}/audience`}
      />
      <IconButton variant="secondary" icon="edit" label={t('common.edit')} onClick={onEdit} />
    </>
  );
}
