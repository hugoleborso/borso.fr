/** @Feature sessions */

import type { JSX } from 'react';
import { CheckboxButton, CheckboxField } from 'react-aria-components';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';

export interface InstalledCheckboxProps {
  readonly label: string;
  readonly isInstalled: boolean;
  readonly onChange: (isInstalled: boolean) => void;
}

// @FollowsBlueprint molecule-presentational
export function InstalledCheckbox({
  label,
  isInstalled,
  onChange,
}: InstalledCheckboxProps): JSX.Element {
  return (
    <CheckboxField aria-label={label} isSelected={isInstalled} onChange={onChange}>
      <CheckboxButton className="flex size-11 cursor-pointer items-center justify-center rounded-md data-focus-visible:outline-3 data-focus-visible:outline-focus">
        <span
          aria-hidden="true"
          className={composeClassName(
            'inline-flex size-7 items-center justify-center rounded-sm border-2',
            isInstalled ? 'border-good bg-good text-paper' : 'border-rule-strong',
          )}
        >
          {isInstalled ? <Icon name="check" /> : null}
        </span>
      </CheckboxButton>
    </CheckboxField>
  );
}
