import { PageShell } from '@site/components/atoms/PageShell';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { TableButton } from '@site/components/atoms/TableButton';
import { GroupRow } from '@site/components/molecules/groups/GroupRow';
import { ScreenHeader } from '@site/components/molecules/ScreenHeader';
import { useMe } from '@site/lib/account/account.queries';
import { useMyGroups } from '@site/lib/groups/groups.queries';
import { useMomentLabel } from '@site/lib/history/moment-label.hook';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CreateGroupForm } from './CreateGroupForm';

interface GroupsScreenProps {
  readonly onBack: () => void;
  readonly onOpenGroup: (groupId: string) => void;
}

// @FollowsBlueprint organism-query-owning
export function GroupsScreen({ onBack, onOpenGroup }: GroupsScreenProps) {
  const { t } = useTranslation('groups');
  const groups = useMyGroups();
  const account = useMe();
  const canCreate = account.data !== undefined && account.data !== null;
  const labelMoment = useMomentLabel();
  const [isCreating, setIsCreating] = useState(false);
  return (
    <PageShell isScrollable>
      <ScreenHeader
        title={t('list.title')}
        backLabel={t('back')}
        onBack={onBack}
        aside={
          canCreate ? (
            <TableButton
              tone="primary"
              size="square"
              label={t('create.open')}
              onPress={() => setIsCreating(true)}
            >
              <Plus aria-hidden="true" className="size-[22px]" strokeWidth={3} />
            </TableButton>
          ) : null
        }
      />
      {groups.isError ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 py-8 text-center text-balance"
        >
          <p>{t('list.failed')}</p>
          <TableButton tone="paper" size="bar" onPress={() => void groups.refetch()}>
            {t('retry')}
          </TableButton>
        </div>
      ) : null}
      {groups.isSuccess && groups.data.length === 0 ? (
        <p className="text-ink-soft py-8 text-center text-balance">
          {t(canCreate ? 'list.empty' : 'list.emptyWithoutSession')}
        </p>
      ) : null}
      <ul className="flex flex-col gap-[5px]" aria-busy={groups.isPending}>
        {(groups.data ?? []).map((group) => (
          <GroupRow
            key={group.id}
            group={group}
            moment={group.lastPlayedAt === null ? null : labelMoment(group.lastPlayedAt)}
            onOpen={() => onOpenGroup(group.id)}
          />
        ))}
      </ul>
      {isCreating && canCreate ? (
        <SheetPanel
          dim="light"
          label={t('create.open')}
          reach="screen"
          onDismiss={() => setIsCreating(false)}
        >
          <CreateGroupForm onCreated={onOpenGroup} />
        </SheetPanel>
      ) : null}
    </PageShell>
  );
}
