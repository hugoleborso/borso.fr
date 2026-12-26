/** @Feature songs */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '../atoms/Input';
import { FIELD_LABEL_CLASS } from '../atoms/LabelledField';
import { formatDuration, maskDurationText, parseDurationText } from './song-duration.utils';

export interface EstimatedDurationFieldProps {
  readonly id: string;
  readonly durationSeconds: number | null;
  readonly onType: (typedSeconds: number | null) => void;
}

// @FollowsBlueprint molecule-presentational
export function EstimatedDurationField({
  id,
  durationSeconds,
  onType,
}: EstimatedDurationFieldProps): JSX.Element {
  const { t } = useTranslation();
  const [typedText, setTypedText] = useState<string | null>(null);
  const givenText = durationSeconds === null ? '' : formatDuration(durationSeconds);

  const changeText = (text: string): void => {
    const masked = maskDurationText(text);
    setTypedText(masked);
    onType(parseDurationText(masked));
  };

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <label className={FIELD_LABEL_CLASS} htmlFor={id}>
        {t('catalog.sourceTracks.estimatedDuration')}
      </label>
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        className="w-22 shrink-0 text-center font-mono"
        value={typedText ?? givenText}
        onChange={(event) => changeText(event.target.value)}
        onBlur={() => setTypedText(null)}
      />
    </div>
  );
}
