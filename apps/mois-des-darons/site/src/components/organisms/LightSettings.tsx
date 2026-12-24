/** @Feature boards */

import { COMPARISONS } from '@domain/board.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SYMBOL_BY_COMPARISON } from '../../lib/board-data/board-wording.core';
import type { LightComponent } from '../../lib/board-data/board-reading.core';
import { FieldRow } from '../atoms/FieldRow';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { TextBox } from '../atoms/TextBox';
import { readThreshold, writeThreshold } from './component-editor.core';
import type { ComponentPanelProps } from './component-panel.types';

const COMPARISON_OPTIONS = COMPARISONS.map((comparison) => ({
  value: comparison,
  label: SYMBOL_BY_COMPARISON[comparison],
}));

// @FollowsBlueprint organism-presentational
export function LightSettings({
  component: { comparison, threshold, onText, offText },
  onChange,
}: ComponentPanelProps<LightComponent>) {
  const { t } = useTranslation();
  const [typedThreshold, setTypedThreshold] = useState<string | null>(null);
  const maxLength = INPUT_BOUNDS.lightTextLength.maximum;
  return (
    <>
      <FieldRow label={t('boards.field.condition')}>
        <div className="min-w-22 basis-34">
          <SegmentedChoice
            legend={t('boards.field.condition')}
            options={COMPARISON_OPTIONS}
            value={comparison}
            onChange={(picked) => {
              onChange({ comparison: picked });
            }}
          />
        </div>
        <TextBox
          label={t('boards.field.threshold')}
          look="number"
          inputMode="decimal"
          value={typedThreshold ?? writeThreshold(threshold)}
          onType={(typed) => {
            setTypedThreshold(typed);
            const read = readThreshold(typed);
            if (read !== null) onChange({ threshold: read });
          }}
          onBlur={() => {
            setTypedThreshold(null);
          }}
        />
      </FieldRow>
      <FieldRow label={t('boards.field.on-text')}>
        <TextBox
          label={t('boards.field.on-text')}
          maxLength={maxLength}
          value={onText}
          onType={(typed) => {
            onChange({ onText: typed });
          }}
        />
      </FieldRow>
      <FieldRow label={t('boards.field.off-text')}>
        <TextBox
          label={t('boards.field.off-text')}
          maxLength={maxLength}
          value={offText}
          onType={(typed) => {
            onChange({ offText: typed });
          }}
        />
      </FieldRow>
    </>
  );
}
