/** @Feature instruments */

import { findKnown, indexRows } from '../../lib/found-row.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { FALLBACK_INSTRUMENT_ICON, type InstrumentFamily } from '@domain/instrument.core';
import type { JSX } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { lockFormDuring, whenSaved } from '../../lib/saving-follow-up.setup';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { ConfirmDialog } from '../../components/molecules/ConfirmDialog';
import { ReadStatus } from '../../components/molecules/ReadStatus';
import { PageHeader } from '../../components/molecules/PageHeader';
import {
  InstrumentFormSheet,
  type InstrumentFormValues,
} from '../../components/organisms/InstrumentFormSheet';
import { InstrumentsList } from '../../components/organisms/InstrumentsList';
import {
  useCreateInstrument,
  useDeleteInstrument,
  useInstrumentsList,
  useReorderInstruments,
  useUpdateInstrument,
} from '../../lib/queries/instruments.queries';
import {
  INSTRUMENT_FAMILY_LABEL_KEY,
  selectInstrumentDeletionEffect,
} from './instruments-page.core';
import { replaceOpened, selectTypedFields } from '../../lib/form-values.utils';
import { useNewRecordId } from '../../components/molecules/new-record-id.hook';

interface EditedInstrument {
  readonly instrumentId: string | null;
  readonly values: InstrumentFormValues;
}

const DEFAULT_NEW_INSTRUMENT_FAMILY: InstrumentFamily = 'harmonic';
const NEW_INSTRUMENT: EditedInstrument = {
  instrumentId: null,
  values: { name: '', family: DEFAULT_NEW_INSTRUMENT_FAMILY, icon: FALLBACK_INSTRUMENT_ICON },
};
const NO_ROWS: readonly never[] = [];

// @FollowsBlueprint route-list-page
export function InstrumentsPage(): JSX.Element {
  const { t } = useTranslation();
  const list = useInstrumentsList();
  const create = useCreateInstrument();
  const newInstrument = useNewRecordId();
  const update = useUpdateInstrument();
  const remove = useDeleteInstrument();
  const reorder = useReorderInstruments();
  const [edited, setEdited] = useState<EditedInstrument | null>(null);
  const [pendingDeletionId, setPendingDeletionId] = useState<string | null>(null);

  const saveInstrument = async (values: InstrumentFormValues): Promise<void> => {
    if (edited === null) return;
    const { instrumentId, values: seen } = edited;
    await whenSaved(
      instrumentId === null
        ? lockFormDuring(create.mutateAsync({ id: newInstrument.id, ...values }))
        : update.mutateAsync({
            id: instrumentId,
            ...selectTypedFields(values, seen),
            seen,
          }),
      () => setEdited(null),
    );
    setEdited((current) => replaceOpened(current, edited, { instrumentId, values }));
  };

  const instruments = useMemo(() => list.data?.instruments ?? NO_ROWS, [list.data]);

  const rows = useMemo(
    () =>
      instruments.map((instrument) => ({
        id: instrument.id,
        name: instrument.name,
        icon: instrument.icon,
        familyLabel: t(INSTRUMENT_FAMILY_LABEL_KEY[instrument.family]),
      })),
    [instruments, t],
  );

  const openForm = (next: EditedInstrument): void => {
    newInstrument.renew();
    setEdited(next);
  };

  const editInstrument = (instrumentId: string): void => {
    const row = findKnown(indexRows(instruments), instrumentId);
    if (row === undefined) return;
    openForm({
      instrumentId: row.id,
      values: { name: row.name, family: row.family, icon: row.icon },
    });
  };

  const applyDeletionEffect = {
    'keep-form': (): void => undefined,
    'clear-form': (): void => setEdited(null),
  } as const;

  const removeInstrument = (instrumentId: string): void => {
    remove.mutate({ id: instrumentId });
    applyDeletionEffect[
      selectInstrumentDeletionEffect(edited?.instrumentId ?? null, instrumentId)
    ]();
  };

  return (
    <section className="px-4 sm:px-9 py-4 sm:py-7 max-w-3xl">
      <PageHeader back={{ to: '/band', label: t('band.title') }} title={t('instruments.title')} />
      <ReadStatus outcome={selectReadOutcome([list])} />
      <InstrumentsList
        rows={rows}
        listLabel={t('instruments.title')}
        dragHandleLabel={t('instruments.dragHandle')}
        deleteLabel={t('common.delete')}
        onSelect={editInstrument}
        onDelete={setPendingDeletionId}
        onReorder={(orderedInstrumentIds) =>
          reorder.mutate({
            instrumentIds: [...orderedInstrumentIds],
            instrumentIdsSeen: rows.map((row) => row.id),
          })
        }
      />
      {edited === null ? null : (
        <InstrumentFormSheet
          key={edited.instrumentId ?? 'new'}
          isNew={edited.instrumentId === null}
          initialValues={edited.values}
          onSave={saveInstrument}
          onClose={() => setEdited(null)}
        />
      )}
      {pendingDeletionId === null ? null : (
        <ConfirmDialog
          question={t('instruments.deleteConfirm')}
          confirmLabel={t('common.delete')}
          onConfirm={() => {
            removeInstrument(pendingDeletionId);
            setPendingDeletionId(null);
          }}
          onCancel={() => setPendingDeletionId(null)}
        />
      )}
      <BottomActions>
        <Button variant="primary" size="lg" icon="plus" onClick={() => openForm(NEW_INSTRUMENT)}>
          {t('instruments.add')}
        </Button>
      </BottomActions>
    </section>
  );
}
