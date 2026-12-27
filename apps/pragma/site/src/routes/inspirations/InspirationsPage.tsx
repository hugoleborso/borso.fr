/** @Feature inspirations */

import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../../components/molecules/ReadStatus';
import { lockFormDuring, whenSaved } from '../../lib/saving-follow-up.setup';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { HintText } from '../../components/atoms/HintText';
import { ConfirmDialog } from '../../components/molecules/ConfirmDialog';
import { PageHeader } from '../../components/molecules/PageHeader';
import { InspirationForm } from '../../components/organisms/InspirationForm';
import { InspirationList } from '../../components/organisms/InspirationList';
import {
  type InspirationFormValues,
  startInspirationForm,
} from '../../components/organisms/inspiration-form.core';
import {
  type InspirationFieldsShape,
  type InspirationRecord,
  useCreateInspiration,
  useDeleteInspiration,
  useInspirationsList,
  useUpdateInspiration,
} from '../../lib/queries/inspirations.queries';
import { useSignedInMember } from '../../lib/queries/me.queries';
import { replaceOpened, selectTypedFields } from '../../lib/form-values.utils';
import { useNewRecordId } from '../../components/molecules/new-record-id.hook';

interface EditedInspiration {
  readonly seen: InspirationRecord | null;
  readonly values: InspirationFormValues;
}

const NO_INSPIRATIONS: readonly InspirationRecord[] = [];
const NEW_INSPIRATION: EditedInspiration = {
  seen: null,
  values: startInspirationForm(null),
};

// @FollowsBlueprint route-list-page
export function InspirationsPage(): JSX.Element {
  const { t } = useTranslation();
  const list = useInspirationsList();
  const signedInMember = useSignedInMember();
  const create = useCreateInspiration();
  const newInspiration = useNewRecordId();
  const update = useUpdateInspiration();
  const remove = useDeleteInspiration();
  const [edited, setEdited] = useState<EditedInspiration | null>(null);
  const [pendingDeletionId, setPendingDeletionId] = useState<string | null>(null);

  const inspirations = list.data?.inspirations ?? NO_INSPIRATIONS;

  const saveInspiration = async (fields: InspirationFieldsShape): Promise<void> => {
    if (edited === null) return;
    const { seen } = edited;
    await whenSaved(
      seen === null
        ? lockFormDuring(
            create.mutateAsync({
              id: newInspiration.id,
              fields,
              author: signedInMember.data ?? null,
            }),
          )
        : update.mutateAsync({
            id: seen.id,
            changes: selectTypedFields(fields, seen),
            seen,
          }),
      () => setEdited(null),
    );
    if (seen === null) return;
    setEdited((current) =>
      replaceOpened(current, edited, { ...edited, seen: { ...seen, ...fields } }),
    );
  };

  const editInspiration = (inspiration: InspirationRecord): void => {
    setEdited({
      seen: inspiration,
      values: startInspirationForm(inspiration),
    });
  };

  return (
    <section className="px-4 sm:px-9 py-4 sm:py-7 max-w-[960px]">
      <PageHeader back={{ to: '/band', label: t('band.title') }} title={t('inspirations.title')} />
      <ReadStatus outcome={selectReadOutcome([list])}>
        {inspirations.length > 0 ? null : (
          <HintText tone="muted">{t('inspirations.empty')}</HintText>
        )}
      </ReadStatus>
      <InspirationList
        inspirations={inspirations}
        onEdit={editInspiration}
        onDelete={setPendingDeletionId}
      />
      {edited === null ? null : (
        <InspirationForm
          key={edited.seen?.id ?? 'new'}
          isNew={edited.seen === null}
          initialValues={edited.values}
          onSave={saveInspiration}
          onClose={() => setEdited(null)}
        />
      )}
      {pendingDeletionId === null ? null : (
        <ConfirmDialog
          question={t('inspirations.deleteConfirm')}
          confirmLabel={t('common.delete')}
          onConfirm={() => {
            remove.mutate({ id: pendingDeletionId });
            setPendingDeletionId(null);
          }}
          onCancel={() => setPendingDeletionId(null)}
        />
      )}
      <BottomActions>
        <Button
          variant="primary"
          size="lg"
          icon="plus"
          onClick={() => {
            newInspiration.renew();
            setEdited(NEW_INSPIRATION);
          }}
        >
          {t('inspirations.new')}
        </Button>
      </BottomActions>
    </section>
  );
}
