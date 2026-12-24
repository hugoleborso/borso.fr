/** @Feature setlists */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import type { SetlistView } from '../../routes/setlists/setlist-view.core';
import { SectionTabs } from './SectionTabs';

export interface SetlistViewTabsProps {
  readonly value: SetlistView;
  readonly onChange: (view: SetlistView) => void;
}

// @FollowsBlueprint molecule-presentational
export function SetlistViewTabs({ value, onChange }: SetlistViewTabsProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <SectionTabs
      label={t('setlist.viewLabel')}
      tabs={[
        { value: 'songs', label: t('setlist.viewSongs'), icon: 'song' },
        { value: 'lineup', label: t('setlist.viewLineup'), icon: 'members' },
        { value: 'my-part', label: t('setlist.viewMyPart'), icon: 'user' },
      ]}
      value={value}
      onChange={onChange}
    />
  );
}
