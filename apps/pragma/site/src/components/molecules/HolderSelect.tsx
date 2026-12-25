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
import { Select } from '../atoms/Select';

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
    <Select
      label={label}
      size="sm"
      value={holderKey}
      options={[
        ...(isHolderUnknown ? [{ value: holderKey, label: '' }] : []),
        { value: NOBODY_HOLDER_KEY, label: t('gear.stage.nobody') },
        { value: VENUE_HOLDER_KEY, label: venueName },
        ...members.map((member) => ({ value: member.id, label: member.firstName })),
      ]}
      onSelect={(chosenKey) => onChange(readGearHoldingChoice(chosenKey))}
      className={composeClassName(
        'gap-0.5 px-1.5 text-meta',
        holderKey === NOBODY_HOLDER_KEY ? 'border-warn bg-warn-soft text-warn' : null,
      )}
    />
  );
}
