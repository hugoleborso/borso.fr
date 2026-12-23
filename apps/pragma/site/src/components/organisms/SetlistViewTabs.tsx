/** @Feature setlists */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionTabs } from '../molecules/SectionTabs';
import type { SetlistViewName } from './SetlistViewContent';

export interface SetlistViewTabsProps {
  readonly value: SetlistViewName;
  readonly onChange: (view: SetlistViewName) => void;
}

// @FollowsBlueprint organism-presentational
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
