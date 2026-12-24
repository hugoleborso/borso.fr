/** @Feature boards */

import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { useTranslation } from 'react-i18next';
import { TextField } from '../atoms/TextField';
import { CheckboxField } from '../molecules/CheckboxField';
import type { ComponentPanelProps } from './component-panel.types';
import type { DrawingProps } from './board-drawing.types';

const TEXT_ROWS = 4;

type TextSettingsProps = ComponentPanelProps<DrawingProps<'text'>['component']>;

// @FollowsBlueprint organism-presentational
export function TextSettings({ component: { text, isPoster }, onChange }: TextSettingsProps) {
  const { t } = useTranslation();
  return (
    <>
      <TextField
        label={t('boards.kind.text')}
        rows={TEXT_ROWS}
        maxLength={INPUT_BOUNDS.componentTextLength.maximum}
        value={text}
        onValueChange={(typed) => {
          onChange({ text: typed });
        }}
      />
      <CheckboxField
        label={t('boards.field.poster')}
        isChecked={isPoster}
        onChange={(isChecked) => {
          onChange({ isPoster: isChecked });
        }}
      />
    </>
  );
}
