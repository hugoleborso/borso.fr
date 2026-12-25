import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import type { ToldRefusal } from '../../lib/band/told-refusals.core';
import { selectSectionLabelKey } from './refused-change.core';

export interface RefusedChangePlaceProps {
  readonly change: ToldRefusal;
}

// @FollowsBlueprint molecule-presentational
export function RefusedChangePlace({ change }: RefusedChangePlaceProps): JSX.Element {
  const { t } = useTranslation();
  const section = t(selectSectionLabelKey(change.root));
  return (
    <span className="font-medium text-ink">
      {change.isDeletion ? `${section} · ${t('common.delete')}` : section}
    </span>
  );
}
