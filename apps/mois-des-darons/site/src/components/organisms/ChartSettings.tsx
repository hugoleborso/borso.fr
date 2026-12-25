/** @Feature boards */

import { useTranslation } from 'react-i18next';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { CheckboxField } from '../molecules/CheckboxField';
import { SelectField } from '../molecules/SelectField';
import {
  type ChartedComponent,
  findCumulativeChoice,
  listSettingFields,
} from './component-editor.core';
import type { ComponentPanelProps } from './component-panel.types';

// @FollowsBlueprint organism-presentational
export function ChartSettings({
  component,
  data,
  onChange,
}: ComponentPanelProps<ChartedComponent>) {
  const { t } = useTranslation();
  const { nameMeasure, nameDimension } = useBoardWording(data);
  const naming = { nameMeasure, nameDimension, noColor: t('boards.no-color') };
  const isCumulative = findCumulativeChoice(component);
  return (
    <>
      {listSettingFields(component, naming).map(({ labelKey, value, options }) => (
        <SelectField
          key={labelKey}
          label={t(labelKey)}
          value={value}
          options={options}
          onPick={onChange}
        />
      ))}
      {isCumulative === null ? null : (
        <CheckboxField
          label={t('boards.field.cumulative')}
          isChecked={isCumulative}
          onChange={(isChecked) => {
            onChange({ isCumulative: isChecked });
          }}
        />
      )}
    </>
  );
}
