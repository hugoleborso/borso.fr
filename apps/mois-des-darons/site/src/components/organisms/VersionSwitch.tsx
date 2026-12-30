/** @Feature boards */

import { useTranslation } from 'react-i18next';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { type BoardVersion, listVersionTabs, type OpenedBoard } from './board-faces.core';

interface VersionSwitchProps extends Pick<OpenedBoard, 'version' | 'versions'> {
  readonly onChange: (version: BoardVersion) => void;
}

// @FollowsBlueprint organism-presentational
export function VersionSwitch({ version, versions, onChange }: VersionSwitchProps) {
  const { t } = useTranslation();
  const tabs = listVersionTabs(versions);
  if (tabs.length === 0) return null;
  return (
    <div className="mb-1.5 shrink-0 lg:mb-2.5 lg:w-md">
      <SegmentedChoice
        variant="tabs"
        legend={t('boards.versions')}
        options={tabs.map(({ value, labelKey }) => ({ value, label: t(labelKey) }))}
        value={version}
        onChange={onChange}
      />
    </div>
  );
}
