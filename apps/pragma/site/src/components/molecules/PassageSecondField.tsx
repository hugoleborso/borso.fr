/** @Feature inspirations */

import type { JSX } from 'react';
import { Button } from '../atoms/Button';
import type { IconName } from '../atoms/Icon';
import { Input } from '../atoms/Input';
import { formatDuration } from './song-duration.utils';

export interface PassageSecondFieldProps {
  readonly label: string;
  readonly icon: IconName;
  readonly setHereLabel: string;
  readonly second: number;
  readonly onType: (typed: string) => void;
  readonly onSetHere: () => void;
}

// @FollowsBlueprint molecule-presentational
export function PassageSecondField({
  label,
  icon,
  setHereLabel,
  second,
  onType,
  onSetHere,
}: PassageSecondFieldProps): JSX.Element {
  return (
    <div className="flex flex-col justify-end gap-1">
      <label className="flex flex-col gap-1 text-meta text-ink-soft">
        <span>
          {label} <span className="font-mono text-ink">{formatDuration(second)}</span>
        </span>
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          value={String(second)}
          onChange={(event) => onType(event.target.value)}
        />
      </label>
      <Button icon={icon} size="sm" variant="secondary" onClick={onSetHere}>
        {setHereLabel}
      </Button>
    </div>
  );
}
