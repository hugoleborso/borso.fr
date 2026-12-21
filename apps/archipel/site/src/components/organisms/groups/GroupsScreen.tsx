import { PaperButton } from '@site/components/atoms/history/PaperButton';
import { GroupRow } from '@site/components/molecules/groups/GroupRow';
import { ScreenHeader } from '@site/components/molecules/history/ScreenHeader';
import { useMyGroups } from '@site/lib/groups/groups.queries';
import { useMomentLabel } from '@site/lib/history/moment-label.hook';
import { Plus, X } from 'lucide-react';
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
  const labelMoment = useMomentLabel();
  const [isCreating, setIsCreating] = useState(false);
  return (
    <main className="bg-parchment text-ink pt-safe flex min-h-svh flex-col gap-1.5 px-2 pb-24">
      <ScreenHeader
        title={t('list.title')}
        backLabel={t('back')}
        onBack={onBack}
        action={
          <PaperButton
            label={isCreating ? t('create.close') : t('create.open')}
            tone={isCreating ? 'paper' : 'go'}
            onClick={() => setIsCreating(!isCreating)}
          >
            {isCreating ? (
              <X aria-hidden="true" className="size-6" />
            ) : (
              <Plus aria-hidden="true" className="size-6" strokeWidth={3} />
            )}
          </PaperButton>
        }
      />
      {isCreating ? <CreateGroupForm onCreated={onOpenGroup} /> : null}
      {groups.isError ? (
        <div role="alert" className="flex flex-col items-center gap-2 py-8 text-center">
          <p>{t('list.failed')}</p>
          <PaperButton label={t('retry')} width="wide" onClick={() => void groups.refetch()}>
            {t('retry')}
          </PaperButton>
        </div>
      ) : null}
      {groups.isSuccess && groups.data.length === 0 && !isCreating ? (
        <p className="text-ink-soft py-8 text-center">{t('list.empty')}</p>
      ) : null}
      <ul className="flex flex-col gap-1.5" aria-busy={groups.isPending}>
        {(groups.data ?? []).map((group) => (
          <GroupRow
            key={group.id}
            group={group}
            moment={group.lastPlayedAt === null ? null : labelMoment(group.lastPlayedAt)}
            onOpen={() => onOpenGroup(group.id)}
          />
        ))}
      </ul>
    </main>
  );
}
