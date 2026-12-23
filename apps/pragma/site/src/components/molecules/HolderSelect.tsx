/** @Feature sessions */

import type { GearHolding } from '@domain/gear-status.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { gearHoldingChoiceKey, readGearHoldingChoice } from '../../routes/sessions/gear-page.core';
import {
  NOBODY_HOLDER_KEY,
  type StageMember,
  VENUE_HOLDER_KEY,
} from '../../routes/sessions/gear-stage.core';
import { composeClassName } from '../atoms/class-name.utils';
import { inputVariants } from '../atoms/input.variants';

export interface HolderSelectProps {
  readonly label: string;
  readonly holding: GearHolding;
  readonly members: readonly StageMember[];
  readonly venueName: string;
  readonly onChange: (holding: GearHolding) => void;
}

// @FollowsBlueprint molecule-presentational
export function HolderSelect({
  label,
  holding,
  members,
  venueName,
  onChange,
}: HolderSelectProps): JSX.Element {
  const { t } = useTranslation();
  const holderKey = gearHoldingChoiceKey(holding);
  const isHolderUnknown =
    holding.memberId !== null && members.every((member) => member.id !== holding.memberId);
  return (
    <select
      aria-label={label}
      value={holderKey}
      onChange={(event) => onChange(readGearHoldingChoice(event.target.value))}
      className={composeClassName(
        inputVariants({ size: 'sm' }),
        'truncate px-1.5',
        holderKey === NOBODY_HOLDER_KEY ? 'border-warn bg-warn-soft text-warn' : null,
      )}
    >
      {isHolderUnknown ? <option value={holderKey} aria-label={label} /> : null}
      <option value={NOBODY_HOLDER_KEY}>{t('gear.stage.nobody')}</option>
      <option value={VENUE_HOLDER_KEY}>{venueName}</option>
      {members.map((member) => (
        <option key={member.id} value={member.id}>
          {member.firstName}
        </option>
      ))}
    </select>
  );
}
