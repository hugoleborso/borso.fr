/** @Feature boards */

import { useTranslation } from 'react-i18next';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { listSizeChoices } from './component-editor.core';
import type { ComponentPanelProps } from './component-panel.types';
import { KindChoice } from './KindChoice';

// @FollowsBlueprint organism-presentational
export function ComponentTypePanel({
  component: { kind, cells },
  room,
  onChange,
  onChangeKind,
}: ComponentPanelProps) {
  const { t } = useTranslation();
  const sizes = listSizeChoices(kind, room).map(({ labelKey, isDisabled, ...size }) => ({
    ...size,
    value: String(size.cells),
    label: t(labelKey),
    isDisabled,
  }));
  return (
    <>
      <KindChoice picked={kind} room={room} onPick={onChangeKind} />
      <SegmentedChoice
        legend={t('boards.size.legend')}
        options={sizes}
        value={String(cells)}
        onChange={(picked) => {
          const size = sizes.find(({ value }) => value === picked);
          if (size !== undefined) onChange({ cells: size.cells });
        }}
      />
    </>
  );
}
