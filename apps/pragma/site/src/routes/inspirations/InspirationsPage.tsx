/** @Feature inspirations */

import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../../components/molecules/ReadStatus';
import { whenSaved } from '../../lib/outbox-saving.setup';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { HintText } from '../../components/atoms/HintText';
import { ConfirmDialog } from '../../components/molecules/ConfirmDialog';
import { FailureSentence } from '../../components/molecules/FailureSentence';
import { PageHeader } from '../../components/molecules/PageHeader';
import { InspirationForm } from '../../components/organisms/InspirationForm';
import { InspirationList } from '../../components/organisms/InspirationList';
import {
  type InspirationFormValues,
  startInspirationForm,
} from '../../components/organisms/inspiration-form.core';
import type { InspirationFieldsShape } from '../../lib/queries/inspiration-cache.core';
import { readInspirationRefusal } from '../../lib/queries/inspiration-refusal.core';
import {
  type InspirationRecord,
  useCreateInspiration,
  useDeleteInspiration,
  useInspirationsList,
  useUpdateInspiration,
} from '../../lib/queries/inspirations.queries';
import { useSignedInMember } from '../../lib/queries/me.queries';
import { selectDeletionRefusalMessage } from './inspirations-page.core';
import { useNewRecordId } from '../../components/molecules/new-record-id.hook';

interface EditedInspiration {
  readonly inspirationId: string | null;
  readonly values: InspirationFormValues;
}

const NO_INSPIRATIONS: readonly InspirationRecord[] = [];
const NEW_INSPIRATION: EditedInspiration = {
  inspirationId: null,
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
  const deletionRefusal = readInspirationRefusal(remove.error);
  const deletionMessage =
    deletionRefusal === null ? null : selectDeletionRefusalMessage(deletionRefusal);

  const saveInspiration = async (fields: InspirationFieldsShape): Promise<void> => {
    const inspirationId = edited?.inspirationId ?? null;
    await whenSaved(
      inspirationId === null
        ? create.mutateAsync({
            id: newInspiration.id,
            fields,
            author: signedInMember.data ?? null,
          })
        : update.mutateAsync({ id: inspirationId, changes: fields }),
      () => setEdited(null),
    );
  };

  const editInspiration = (inspiration: InspirationRecord): void => {
    setEdited({ inspirationId: inspiration.id, values: startInspirationForm(inspiration) });
  };

  return (
    <section className="px-4 sm:px-9 py-4 sm:py-7 pb-20 max-w-[960px]">
      <PageHeader back={{ to: '/band', label: t('band.title') }} title={t('inspirations.title')} />
      {deletionMessage === null ? null : (
        <FailureSentence error={remove.error}>
          {t(deletionMessage.key, { sketches: deletionMessage.sketchTitles })}
        </FailureSentence>
      )}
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
          key={edited.inspirationId ?? 'new'}
          isNew={edited.inspirationId === null}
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
