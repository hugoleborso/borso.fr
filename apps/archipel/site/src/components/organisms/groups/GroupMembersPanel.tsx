import { SeatDisc } from '@site/components/atoms/history/SeatDisc';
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
    <section
      aria-label={t('members.title')}
      className="bg-parchment border-parchment-edge rounded-panel shadow-panel flex flex-col gap-2 border-[1.5px] p-3"
    >
      <h2 className="font-display text-base">{t('members.title')}</h2>
      <ul className="flex flex-col gap-1">
        {members.map((member) => (
          <li key={member.playerId} className="flex min-h-10 items-center gap-2">
            <SeatDisc nickname={member.nickname} colour={member.colour} size="small" />
            <span className="truncate">{member.nickname}</span>
            {member.isYou ? <span className="text-ink-soft text-sm">{t('you')}</span> : null}
          </li>
        ))}
      </ul>
      <p className="text-ink-soft text-sm">{t('members.howToJoin')}</p>
      {leave.isError ? (
        <p role="alert" className="text-sm">
          {t('members.leaveFailed')}
        </p>
      ) : null}
      {isConfirming ? (
        <div className="flex gap-2">
          <button
            type="button"
            className="bg-parchment-light border-parchment-edge rounded-panel font-display h-11 flex-1 border-[1.5px]"
            onClick={() => setIsConfirming(false)}
          >
            {t('members.stay')}
          </button>
          <button
            type="button"
            disabled={leave.isPending}
            aria-busy={leave.isPending}
            className="bg-no border-no-edge text-on-dark rounded-panel font-display h-11 flex-1 border-[1.5px] disabled:opacity-60"
            onClick={() => leave.mutate(undefined, { onSuccess: onLeft })}
          >
            {t('members.confirmLeave')}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="text-ink-soft flex h-11 items-center justify-center gap-2 text-sm underline"
          onClick={() => setIsConfirming(true)}
        >
          <LogOut aria-hidden="true" className="size-4" />
          {t('members.leave')}
        </button>
      )}
    </section>
  );
}
