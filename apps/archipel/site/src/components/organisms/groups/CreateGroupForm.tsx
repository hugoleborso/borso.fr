import { useForm } from '@borso/shared/form/form';
import { TableButton } from '@site/components/atoms/TableButton';
import { useCreateGroup } from '@site/lib/groups/groups.queries';
import { Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MAXIMUM_GROUP_NAME_LENGTH } from '@domain/group.types';

interface CreateGroupFormProps {
  readonly fromGame?: string;
  readonly onCreated: (groupId: string) => void;
}

// @FollowsBlueprint organism-form
export function CreateGroupForm({ fromGame, onCreated }: CreateGroupFormProps) {
  const { t } = useTranslation('groups');
  const creation = useCreateGroup();

  const form = useForm({
    defaultValues: { name: '' },
    onSubmit: ({ value }) => {
      const name = value.name.trim();
      creation.mutate(fromGame === undefined ? { name } : { name, fromGame }, {
        onSuccess: (group) => onCreated(group.id),
      });
    },
  });

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <label className="text-ink-soft text-label flex flex-col gap-1">
        {fromGame === undefined ? t('create.label') : t('create.fromTable')}
        <form.Field name="name">
          {(field) => (
            <input
              name="name"
              required
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
              maxLength={MAXIMUM_GROUP_NAME_LENGTH}
              autoComplete="off"
              placeholder={t('create.placeholder')}
              className="field-well text-ink h-13 px-[17px] text-base"
            />
          )}
        </form.Field>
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
  );
}
