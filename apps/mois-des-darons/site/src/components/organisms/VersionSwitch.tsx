/** @Feature boards */

import { useTranslation } from 'react-i18next';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { type BoardVersion, type OpenedBoard, selectVersionLabelKey } from './board-faces.core';

interface VersionSwitchProps extends Pick<OpenedBoard, 'version' | 'versions'> {
  readonly onChange: (version: BoardVersion) => void;
}

// @FollowsBlueprint organism-presentational
export function VersionSwitch({ version, versions, onChange }: VersionSwitchProps) {
  const { t } = useTranslation();
  const hasSeveralVersions = versions.length > 1;
  if (!hasSeveralVersions) return null;
  return (
    <div className="mb-1.5 shrink-0 lg:mb-2.5 lg:w-md">
      <SegmentedChoice
        variant="tabs"
        legend={t('boards.versions')}
        options={versions.map((value) => ({ value, label: t(selectVersionLabelKey(value)) }))}
        value={version}
        onChange={onChange}
      />
    </div>
  );
}
