import { TableButton } from '@site/components/atoms/TableButton';
import { TableCard } from '@site/components/atoms/TableCard';
import { useCreateGroup } from '@site/lib/groups/groups.queries';
import { Users } from 'lucide-react';
import type { SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MAXIMUM_GROUP_NAME_LENGTH } from '@domain/group.types';
import { readGroupName } from './group-view.core';

interface CreateGroupFormProps {
  readonly fromGame?: string;
  readonly onCreated: (groupId: string) => void;
}

// @FollowsBlueprint organism-form
export function CreateGroupForm({ fromGame, onCreated }: CreateGroupFormProps) {
  const { t } = useTranslation('groups');
  const creation = useCreateGroup();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = readGroupName(new FormData(event.currentTarget));
    if (name === '') return;
    creation.mutate(fromGame === undefined ? { name } : { name, fromGame }, {
      onSuccess: (group) => onCreated(group.id),
    });
  }

  return (
    <TableCard>
      <form className="flex flex-col gap-2" onSubmit={submit}>
        <label className="font-display text-ink-soft text-label flex flex-col gap-1">
          {fromGame === undefined ? t('create.label') : t('create.fromTable')}
          <input
            name="name"
            required
            maxLength={MAXIMUM_GROUP_NAME_LENGTH}
            autoComplete="off"
            placeholder={t('create.placeholder')}
            className="bg-field border-parchment-edge rounded-panel text-ink h-13 border-[1.5px] px-3 font-sans text-base"
          />
        </label>
        {creation.isError ? (
          <p role="alert" className="text-sm">
            {t('create.failed')}
          </p>
        ) : null}
        <TableButton type="submit" tone="primary" size="action" isBusy={creation.isPending}>
          <Users aria-hidden="true" className="size-[22px]" />
          {t('create.submit')}
        </TableButton>
      </form>
    </TableCard>
  );
}
