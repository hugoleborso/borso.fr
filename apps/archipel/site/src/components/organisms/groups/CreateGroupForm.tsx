import { clsx } from 'clsx';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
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
    <form
      className="bg-parchment border-parchment-edge rounded-panel shadow-panel flex flex-col gap-2 border-[1.5px] p-3"
      onSubmit={submit}
    >
      <label className="font-display flex flex-col gap-1 text-sm">
        {fromGame === undefined ? t('create.label') : t('create.fromTable')}
        <input
          name="name"
          required
          maxLength={MAXIMUM_GROUP_NAME_LENGTH}
          autoComplete="off"
          placeholder={t('create.placeholder')}
          className="bg-parchment-light border-parchment-edge rounded-panel text-ink h-11 border-[1.5px] px-3 font-sans text-base"
        />
      </label>
      {creation.isError ? (
        <p role="alert" className="text-sm">
          {t('create.failed')}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={creation.isPending}
        aria-busy={creation.isPending}
        className={clsx(
          RAISED_BUTTON_CLASS_BY_TONE.go,
          'rounded-panel flex h-11 items-center justify-center gap-2',
        )}
      >
        <Users aria-hidden="true" className="size-5" />
        {t('create.submit')}
      </button>
    </form>
  );
}
