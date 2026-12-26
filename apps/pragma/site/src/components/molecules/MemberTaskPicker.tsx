/** @Feature tasks */

import type { JSX } from 'react';
import { RadioButton, RadioField, RadioGroup } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import type { MemberTaskGroup } from '../../routes/band/band-tasks.core';
import { Avatar } from '../atoms/Avatar';
import { composeClassName } from '../atoms/class-name.utils';
import { memberInitial } from '../atoms/member-palette.utils';
import { RecordName } from '../atoms/RecordName';

export interface MemberTaskPickerProps {
  readonly groups: readonly MemberTaskGroup[];
  readonly pickedMemberId: string | null;
  readonly onPick: (memberId: string | null) => void;
}

const UNASSIGNED_VALUE = 'unassigned';

function valueOf(memberId: string | null): string {
  return memberId ?? UNASSIGNED_VALUE;
}

// @FollowsBlueprint molecule-choice-without-a-select
export function MemberTaskPicker({
  groups,
  pickedMemberId,
  onPick,
}: MemberTaskPickerProps): JSX.Element {
  const { t } = useTranslation();
  const pick = (chosen: string): void => {
    const group = groups.find((candidate) => valueOf(candidate.memberId) === chosen);
    if (group !== undefined) onPick(group.memberId);
  };
  return (
    <RadioGroup
      aria-label={t('tasks.assignee')}
      value={valueOf(pickedMemberId)}
      onChange={pick}
      orientation="horizontal"
      className="mt-2 flex flex-wrap gap-1"
    >
      {groups.map((group) => (
        <RadioField key={valueOf(group.memberId)} value={valueOf(group.memberId)}>
          <RadioButton
            className={({ isSelected }) =>
              composeClassName(
                'flex min-h-11 min-w-11 cursor-pointer items-center gap-1 rounded-pill p-1.5 pr-2 text-meta font-medium',
                'data-focus-visible:outline-3 data-focus-visible:outline-focus',
                isSelected ? 'bg-ink text-paper' : 'bg-glass text-ink hover:bg-hover',
              )
            }
          >
            <Avatar
              aria-hidden="true"
              initials={memberInitial(group.memberName)}
              color={group.memberColor}
              size="md"
            />
            <RecordName name={group.memberName} keptLines="one" className="max-sm:sr-only" />{' '}
            <span className="font-mono">{group.openCount}</span>
          </RadioButton>
        </RadioField>
      ))}
    </RadioGroup>
  );
}
