import { BAR_STATUSES, type BarStatus, type ConcertMood } from '@domain/bar-profile.core';
/** @Feature bars */

import { selectReadOutcome } from '../../lib/read-outcome.utils';
import type { JSX } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { followSaving, lockFormDuring } from '../../lib/saving-follow-up.setup';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { ConfirmDialog } from '../../components/molecules/ConfirmDialog';
import { ReadStatus } from '../../components/molecules/ReadStatus';
import { PageHeader } from '../../components/molecules/PageHeader';
import { SectionTabs } from '../../components/molecules/SectionTabs';
import {
  BREAKPOINT_BELOW_LG,
  useIsMediaQueryMatching,
} from '../../components/molecules/media-query-matching.hook';
import { BarsKanban } from '../../components/organisms/BarsKanban';
import { BarsList, type BarsListRow } from '../../components/organisms/BarsList';
import { didCopyTextToClipboard } from '../../lib/clipboard.adapter';
import { useMembersList } from '../../lib/queries/members.queries';
import { useSignedInMember } from '../../lib/queries/me.queries';
import { useOutreachTemplate, useSaveOutreachTemplate } from '../../lib/queries/outreach.queries';
import { BarPlaceSearch } from '../../components/organisms/BarPlaceSearch';
import { OutreachTemplateAction } from '../../components/organisms/OutreachTemplateAction';
import {
  renderOutreachMessage,
  selectOutreachTemplate,
  type OutreachSignature,
} from './outreach-message.core';
import {
  useBarsList,
  useCreateBar,
  useDeleteBar,
  useUpdateBar,
} from '../../lib/queries/bars.queries';
import { BarForm } from '../../components/organisms/BarForm';
import {
  BAR_STATUS_KEY,
  CONCERT_MOOD_KEY,
  type BarFormInitial,
  type BarFormSubmitPayload,
  BLANK_BAR_FORM,
  buildBarFormFromPlace,
  isPlaceSearchOffered,
} from './bar-form.core';
import {
  applyBarWriteIntent,
  type BarRow,
  buildBarFormKey,
  type BarsView,
  buildKanbanCardsByStatus,
  groupBarsByStatus,
  isBarBeingEdited,
  selectBarWriteIntent,
  selectDragDropIntent,
  selectFormAfterDeletion,
  selectFormForBar,
  addMoodLabelToCards,
  selectOwnerLabel,
  selectVisibleBarsView,
  sortBarsByName,
} from './bars-page.core';
import { replaceOpened, selectTypedFields } from '../../lib/form-values.utils';
import { findKnown, indexRows } from '../../lib/found-row.utils';
import { useNewRecordId } from '../../components/molecules/new-record-id.hook';

const NO_BARS: readonly BarRow[] = [];

// @FollowsBlueprint route-list-page
export function BarsPage(): JSX.Element {
  const { t } = useTranslation();
  const [view, setView] = useState<BarsView>('list');
  const [formInitial, setFormInitial] = useState<BarFormInitial | null>(null);
  const [openedBar, setOpenedBar] = useState<BarRow | null>(null);
  const [writeCount, setWriteCount] = useState<number>(0);
  const [pendingDeletionId, setPendingDeletionId] = useState<string | null>(null);
  const [isTemplateOpen, setIsTemplateOpen] = useState(false);
  const isNarrow = useIsMediaQueryMatching(BREAKPOINT_BELOW_LG);
  const barsQuery = useBarsList();
  const membersQuery = useMembersList();
  const signedInMember = useSignedInMember();
  const outreachTemplateQuery = useOutreachTemplate();
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const createBar = useCreateBar();
  const newBar = useNewRecordId();
  const updateBar = useUpdateBar();
  const deleteBar = useDeleteBar();
  const saveTemplate = useSaveOutreachTemplate();

  const bars = useMemo<readonly BarRow[]>(() => barsQuery.data?.bars ?? NO_BARS, [barsQuery.data]);
  const sortedBars = useMemo(() => sortBarsByName(bars), [bars]);
  const owners = membersQuery.data?.members;
  const ownerNameOf = useCallback(
    (bar: BarRow): string | null =>
      selectOwnerLabel(owners, bar.ownerMemberId, t('bars.ownerNone')),
    [owners, t],
  );

  const moodLabelOf = useCallback(
    (mood: ConcertMood | null): string | null => (mood === null ? null : t(CONCERT_MOOD_KEY[mood])),
    [t],
  );

  const grouped = useMemo(() => groupBarsByStatus(sortedBars), [sortedBars]);
  const kanbanCardsByStatus = useMemo(
    () => buildKanbanCardsByStatus(grouped, ownerNameOf),
    [grouped, ownerNameOf],
  );
  const kanbanCardsWithMood = useMemo(
    () => addMoodLabelToCards(kanbanCardsByStatus, moodLabelOf),
    [kanbanCardsByStatus, moodLabelOf],
  );

  const listRows = useMemo<BarsListRow[]>(
    () =>
      sortedBars.map((bar) => ({
        id: bar.id,
        name: bar.name,
        status: bar.status,
        city: bar.city,
        capacity: bar.capacity,
        ownerName: ownerNameOf(bar),
        moodLabel: moodLabelOf(bar.concertMood),
        isBeingEdited: isBarBeingEdited(bar.id, formInitial ?? BLANK_BAR_FORM),
      })),
    [sortedBars, ownerNameOf, moodLabelOf, formInitial],
  );

  const isPlaceSearchShown = formInitial !== null && isPlaceSearchOffered(formInitial);
  const template =
    outreachTemplateQuery.data === undefined
      ? null
      : selectOutreachTemplate(outreachTemplateQuery.data.body, t('bars.outreachDefaultTemplate'));
  const sender = signedInMember.data;

  const copyMessageForBar = async (
    body: string,
    contact: Pick<OutreachSignature, 'phone' | 'email'> | null,
    barName: string,
  ): Promise<void> => {
    const message = renderOutreachMessage(body, {
      barName,
      phone: contact?.phone ?? null,
      email: contact?.email ?? null,
    });
    const isCopied = await didCopyTextToClipboard(message);
    setCopyMessage(isCopied ? t('bars.outreachCopied') : t('bars.outreachCopyFailed'));
  };

  const saveBar = (id: string | null, payload: BarFormSubmitPayload): void => {
    const followUp = {
      onSaved: () => {
        newBar.renew();
        setFormInitial(null);
        setWriteCount((current) => current + 1);
      },
      onError: () => undefined,
    };
    applyBarWriteIntent(selectBarWriteIntent(id, payload), {
      skip: (): void => undefined,
      create: (input) =>
        followSaving(lockFormDuring(createBar.mutateAsync({ id: newBar.id, ...input })), followUp),
      update: ({ id: barId, ...input }) => {
        if (openedBar === null) return;
        const typed = selectTypedFields(input, openedBar);
        const sentBar = { ...openedBar, ...input };
        setOpenedBar(sentBar);
        followSaving(updateBar.mutateAsync({ id: barId, ...typed, seen: openedBar }), {
          ...followUp,
          onError: () => setOpenedBar((current) => replaceOpened(current, sentBar, openedBar)),
        });
      },
    });
  };

  const removeBar = (barId: string): void => {
    followSaving(deleteBar.mutateAsync({ id: barId }), {
      onSaved: () =>
        setFormInitial((current) =>
          current === null ? null : selectFormAfterDeletion(current, barId, BLANK_BAR_FORM),
        ),
      onError: () => undefined,
    });
  };

  const openBar = (barId: string): void => {
    setOpenedBar(findKnown(indexRows(bars), barId) ?? null);
    setFormInitial(selectFormForBar(bars, barId, BLANK_BAR_FORM));
  };

  const moveBarToStatus = (status: BarStatus, draggedId: string): void => {
    const dropByIntent = {
      ignore: (): void => undefined,
      move: (): void => updateBar.mutate({ id: draggedId, status, seen: 'as-shown' }),
    } as const;
    dropByIntent[selectDragDropIntent(draggedId)]();
  };

  const panelByView: Readonly<Record<BarsView, JSX.Element>> = {
    list: (
      <BarsList
        bars={listRows}
        statusLabel={(status) => t(BAR_STATUS_KEY[status])}
        onSelect={openBar}
        onRemove={setPendingDeletionId}
      />
    ),
    kanban: (
      <BarsKanban
        statuses={BAR_STATUSES}
        cardsByStatus={kanbanCardsWithMood}
        statusLabel={(status) => t(BAR_STATUS_KEY[status])}
        onSelect={openBar}
        onMoveToStatus={moveBarToStatus}
      />
    ),
  };

  const visibleView = selectVisibleBarsView(view, isNarrow);

  return (
    <section
      data-fits-screen={visibleView === 'kanban' ? true : undefined}
      className="px-4 sm:px-9 py-4 sm:py-7 max-w-[1280px] data-[fits-screen]:flex data-[fits-screen]:min-h-0 data-[fits-screen]:flex-1 data-[fits-screen]:flex-col"
    >
      <PageHeader
        back={{ to: '/band', label: t('band.title') }}
        title={t('bars.title')}
        actions={
          <>
            {template === null ? null : (
              <OutreachTemplateAction
                template={template}
                stored={outreachTemplateQuery.data?.body ?? null}
                isOpen={isTemplateOpen}
                onOpenChange={setIsTemplateOpen}
                saving={saveTemplate}
              />
            )}
            <SectionTabs
              label={t('bars.title')}
              tabs={[
                { value: 'list', label: t('bars.viewList'), icon: 'catalog' },
                { value: 'kanban', label: t('bars.viewKanban'), icon: 'bars' },
              ]}
              value={view}
              onChange={setView}
              className="hidden lg:flex"
            />
          </>
        }
      />

      {copyMessage === null ? null : <p className="text-meta text-ink-soft mb-3">{copyMessage}</p>}
      <ReadStatus outcome={selectReadOutcome([barsQuery])}>{panelByView[visibleView]}</ReadStatus>
      {formInitial === null ? null : (
        <BarForm
          key={buildBarFormKey(formInitial, writeCount)}
          initial={formInitial}
          owners={owners}
          copyMessageLabel={t('bars.outreachCopy')}
          onCopyMessage={
            template === null || sender === undefined
              ? null
              : (barName) => void copyMessageForBar(template, sender, barName)
          }
          onSubmit={saveBar}
          onCancel={() => setFormInitial(null)}
          placeSearch={
            isPlaceSearchShown ? (
              <BarPlaceSearch
                onPick={(hit) => {
                  setFormInitial(buildBarFormFromPlace(hit, BLANK_BAR_FORM));
                  setWriteCount((current) => current + 1);
                }}
              />
            ) : null
          }
        />
      )}
      {pendingDeletionId === null ? null : (
        <ConfirmDialog
          question={t('bars.deleteConfirm')}
          confirmLabel={t('common.delete')}
          onConfirm={() => {
            removeBar(pendingDeletionId);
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
            newBar.renew();
            setFormInitial(BLANK_BAR_FORM);
          }}
        >
          {t('bars.newBar')}
        </Button>
      </BottomActions>
    </section>
  );
}
