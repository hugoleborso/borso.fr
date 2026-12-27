/** @Feature improvements */

import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { lockFormDuring, whenSaved } from '../../lib/saving-follow-up.setup';
import { Badge } from '../../components/atoms/Badge';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { Chip } from '../../components/atoms/Chip';
import { Icon, type IconName } from '../../components/atoms/Icon';
import { RecordName } from '../../components/atoms/RecordName';
import { ConfirmDialog } from '../../components/molecules/ConfirmDialog';
import { ImprovementKindBadge } from '../../components/molecules/ImprovementKindBadge';
import { FilterMenu } from '../../components/molecules/FilterMenu';
import { FilterPillGroup } from '../../components/molecules/FilterPillGroup';
import { ListRow } from '../../components/molecules/ListRow';
import { PageHeader } from '../../components/molecules/PageHeader';
import { ReadableText } from '../../components/molecules/ReadableText';
import {
  ImprovementFormSheet,
  type ImprovementFormValues,
} from '../../components/organisms/ImprovementFormSheet';
import {
  type ImprovementRow,
  useCreateImprovement,
  useDeleteImprovement,
  useImprovementsList,
  useUpdateImprovement,
  useVoteOnImprovement,
} from '../../lib/queries/improvements.queries';
import { selectVoteIntent } from '../../lib/queries/improvements.utils';
import {
  DEFAULT_IMPROVEMENT_KIND,
  DEFAULT_STATUS_FILTER,
  IMPROVEMENT_STATUSES,
  type ImprovementStatus,
  type StatusFilter,
  filterByStatus,
  formatFilterLabel,
  readStatus,
  selectImprovementDeletionEffect,
  selectStatusLabelKey,
} from './improvements-page.core';
import { replaceOpened, selectTypedFields } from '../../lib/form-values.utils';
import { useNewRecordId } from '../../components/molecules/new-record-id.hook';

interface EditedImprovement {
  readonly improvementId: string | null;
  readonly values: ImprovementFormValues;
}

const DEFAULT_STATUS: ImprovementStatus = 'idea';
const ALL_STATUSES: StatusFilter = 'all';
const OPEN_STATUSES: StatusFilter = 'open';
const NEW_IMPROVEMENT: EditedImprovement = {
  improvementId: null,
  values: { title: '', details: '', status: DEFAULT_STATUS, kind: DEFAULT_IMPROVEMENT_KIND },
};
const IMPROVEMENT_STATUS_ICON = {
  idea: 'bulb',
  planned: 'calendar',
  building: 'edit',
  shipped: 'check',
  declined: 'close',
} as const satisfies Readonly<Record<ImprovementStatus, IconName>>;

export function ImprovementsPage(): JSX.Element {
  const { t } = useTranslation();
  const list = useImprovementsList();
  const create = useCreateImprovement();
  const newImprovement = useNewRecordId();
  const update = useUpdateImprovement();
  const remove = useDeleteImprovement();
  const vote = useVoteOnImprovement();
  const [edited, setEdited] = useState<EditedImprovement | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(DEFAULT_STATUS_FILTER);
  const [pendingDeletionId, setPendingDeletionId] = useState<string | null>(null);

  const openForm = (improvement: EditedImprovement): void => {
    newImprovement.renew();
    setEdited(improvement);
  };

  const saveImprovement = async (values: ImprovementFormValues): Promise<void> => {
    if (edited === null) return;
    const { improvementId, values: seen } = edited;
    await whenSaved(
      improvementId === null
        ? lockFormDuring(create.mutateAsync({ id: newImprovement.id, ...values }))
        : update.mutateAsync({
            id: improvementId,
            ...selectTypedFields(values, seen),
            seen,
          }),
      () => setEdited(null),
    );
    setEdited((current) => replaceOpened(current, edited, { improvementId, values }));
  };

  const editImprovement = (row: ImprovementRow): void => {
    openForm({
      improvementId: row.id,
      values: {
        title: row.title,
        details: row.details,
        status: readStatus(row.status),
        kind: row.kind,
      },
    });
  };

  const applyDeletionEffect = {
    'keep-form': (): void => undefined,
    'clear-form': (): void => setEdited(null),
  } as const;

  const removeImprovement = (improvementId: string): void => {
    remove.mutate({ id: improvementId });
    applyDeletionEffect[
      selectImprovementDeletionEffect(edited?.improvementId ?? null, improvementId)
    ]();
  };

  const improvements = list.data?.improvements ?? [];
  const visibleImprovements = filterByStatus(improvements, statusFilter);

  const outcome = selectReadOutcome([list]);
  const isLoading = outcome === 'loading';
  const isRead = outcome === 'read';
  const isKnownEmpty = isRead && visibleImprovements.length === 0;
  const countOf = (filter: StatusFilter): number | null =>
    isRead ? filterByStatus(improvements, filter).length : null;

  const filterOptions = [
    {
      value: OPEN_STATUSES,
      label: t('improvements.filterOpen'),
      icon: 'tasks' as const,
      count: countOf(OPEN_STATUSES),
    },
    {
      value: ALL_STATUSES,
      label: t('common.all'),
      icon: 'catalog' as const,
      count: countOf(ALL_STATUSES),
    },
    ...IMPROVEMENT_STATUSES.map((status) => ({
      value: status,
      label: t(selectStatusLabelKey(status)),
      icon: IMPROVEMENT_STATUS_ICON[status],
      count: countOf(status),
    })),
  ];

  return (
    <section className="px-4 sm:px-9 py-4 sm:py-7 max-w-[960px]">
      <PageHeader back={{ to: '/band', label: t('band.title') }} title={t('improvements.title')}>
        <div className="sm:hidden">
          <FilterMenu
            options={filterOptions.map((option) => ({
              value: option.value,
              label: formatFilterLabel(option.label, option.count),
            }))}
            value={statusFilter}
            onChange={setStatusFilter}
          />
        </div>
        <FilterPillGroup
          options={filterOptions}
          value={statusFilter}
          onChange={setStatusFilter}
          className="max-sm:hidden"
        />
      </PageHeader>
      <ul className="flex flex-col gap-1.5 list-none p-0 m-0" aria-label={t('improvements.title')}>
        {isLoading ? (
          <li className="text-ink-soft italic text-meta">{t('common.loading')}</li>
        ) : null}
        {isKnownEmpty ? (
          <li className="text-ink-soft italic text-meta">{t('improvements.empty')}</li>
        ) : null}
        {visibleImprovements.map((row) => (
          <li
            key={row.id}
            className="flex items-start gap-3 bg-leaf border border-rule rounded-md px-3 py-2 low-phone:py-1 hover:border-rule-strong transition-colors"
          >
            <Chip
              pressed={row.votedByViewer}
              aria-label={t('improvements.voteFor', { title: row.title })}
              onPress={() =>
                vote.mutate({ id: row.id, intent: selectVoteIntent(row.votedByViewer) })
              }
              className="shrink-0 gap-1"
            >
              <Icon name="chevD" className="rotate-180" />
              <span className="font-medium">{row.voteCount}</span>
            </Chip>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 low-phone:gap-1 flex-wrap">
                <ListRow onClick={() => editImprovement(row)} className="w-auto text-meta">
                  <RecordName
                    name={row.title}
                    keptLines="three"
                    className="wrap-anywhere low-phone:leading-tight"
                  />
                </ListRow>
                <ImprovementKindBadge kind={row.kind} />
                <Badge tone={row.status === 'shipped' ? 'accent' : 'default'}>
                  {t(selectStatusLabelKey(readStatus(row.status)))}
                </Badge>
              </div>
              {row.details === '' ? null : (
                <ReadableText
                  name={t('improvements.detailsField')}
                  text={row.details}
                  className="mt-1 text-meta text-ink-soft"
                />
              )}
            </div>
            <Button
              icon="trash"
              variant="quiet"
              size="sm"
              onClick={() => setPendingDeletionId(row.id)}
              aria-label={t('improvements.deleteFor', { title: row.title })}
            >
              {t('common.delete')}
            </Button>
          </li>
        ))}
      </ul>
      {edited === null ? null : (
        <ImprovementFormSheet
          key={edited.improvementId ?? 'new'}
          isNew={edited.improvementId === null}
          initialValues={edited.values}
          onSave={saveImprovement}
          onClose={() => setEdited(null)}
        />
      )}
      {pendingDeletionId === null ? null : (
        <ConfirmDialog
          question={t('improvements.deleteConfirm')}
          confirmLabel={t('common.delete')}
          onConfirm={() => {
            removeImprovement(pendingDeletionId);
            setPendingDeletionId(null);
          }}
          onCancel={() => setPendingDeletionId(null)}
        />
      )}
      <BottomActions>
        <Button variant="primary" size="lg" icon="plus" onClick={() => openForm(NEW_IMPROVEMENT)}>
          {t('improvements.newTitle')}
        </Button>
      </BottomActions>
    </section>
  );
}
