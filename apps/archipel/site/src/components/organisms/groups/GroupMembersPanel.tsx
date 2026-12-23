import { SeatDisc } from '@site/components/atoms/history/SeatDisc';
import { TableButton } from '@site/components/atoms/TableButton';
import { TableCard } from '@site/components/atoms/TableCard';
import { type GroupMember, useLeaveGroup } from '@site/lib/groups/groups.queries';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface GroupMembersPanelProps {
  readonly groupId: string;
  readonly members: readonly GroupMember[];
  readonly onLeft: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function GroupMembersPanel({ groupId, members, onLeft }: GroupMembersPanelProps) {
  const { t } = useTranslation('groups');
  const leave = useLeaveGroup(groupId);
  const [isConfirming, setIsConfirming] = useState(false);
  return (
    <TableCard label={t('members.title')} isShrinkable>
      <h2 className="font-display text-row shrink-0">{t('members.title')}</h2>
      <ul
        // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the sheet, the members of the group
        className="relative flex min-h-0 flex-col gap-1 overflow-y-auto"
      >
        {members.map((member) => (
          <li key={member.playerId} className="flex min-h-10 shrink-0 items-center gap-2">
            <SeatDisc nickname={member.nickname} colour={member.colour} size="small" />
            <span className="min-w-0 wrap-anywhere">{member.nickname}</span>
            {member.isYou ? (
              <span className="text-ink-soft shrink-0 text-sm">{t('you')}</span>
            ) : null}
          </li>
        ))}
      </ul>
      {leave.isError ? (
        <p role="alert" className="shrink-0 text-sm">
          {t('members.leaveFailed')}
        </p>
      ) : null}
      {isConfirming ? (
        <div className="flex shrink-0 gap-2">
          <TableButton tone="paper" size="bar" onPress={() => setIsConfirming(false)}>
            {t('members.stay')}
          </TableButton>
          <TableButton
            tone="danger"
            size="bar"
            isBusy={leave.isPending}
            onPress={() => leave.mutate(undefined, { onSuccess: onLeft })}
          >
            {t('members.confirmLeave')}
          </TableButton>
        </div>
      ) : (
        <TableButton
          tone="link"
          size="line"
          className="shrink-0"
          onPress={() => setIsConfirming(true)}
        >
          <LogOut aria-hidden="true" className="size-4" />
          {t('members.leave')}
        </TableButton>
      )}
    </TableCard>
  );
}
