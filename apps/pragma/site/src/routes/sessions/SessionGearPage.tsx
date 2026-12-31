/** @Feature sessions */

import { type JSX, useState } from 'react';
import { sayWhenGone } from '../../lib/missing-record.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { UNSAFE_PortalProvider } from 'react-aria';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { lockFormDuring, whenSaved } from '../../lib/saving-follow-up.setup';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { NotFoundNotice } from '../../components/molecules/NotFoundNotice';
import { PageHeader } from '../../components/molecules/PageHeader';
import { GearChecklistSections } from '../../components/organisms/GearChecklistSections';
import { type GearItemDraft, GearItemSheet } from '../../components/organisms/GearItemSheet';
import { GearStageBoard } from '../../components/organisms/GearStageBoard';
import { createMovableHost } from '../../lib/movable-host.adapter';
import {
  type GearItemChange,
  type GearItemRecord,
  useCopyGearItems,
  useCreateGearItem,
  useDeleteGearItem,
  useGearChecklist,
  useUpdateGearItem,
} from '../../lib/queries/gear-items.queries';
import { type ListedMember, useMembersList } from '../../lib/queries/members.queries';
import { useSignedInMember } from '../../lib/queries/me.queries';
import { useSession } from '../../lib/queries/sessions.queries';
import { useSessionLabel } from '../../lib/session-label.hook';
import { listChannelChoices, selectStageObjectChange } from './gear-channel.core';
import { isStagedGear } from './gear-stage.core';
import { replaceOpened, selectTypedFields } from '../../lib/form-values.utils';
import { useNewRecordId } from '../../components/molecules/new-record-id.hook';
import { isSheetOverStage } from './stage-full-screen.core';
import { useStageFullScreen } from './stage-full-screen.hook';

const NO_MEMBERS: readonly ListedMember[] = [];

interface OpenedSheet {
  readonly editedItem: GearItemRecord | null;
}

function toDraft(item: GearItemRecord): GearItemDraft {
  return {
    label: item.label,
    holding: { status: item.status, memberId: item.memberId },
    stageObject: item.stageObject,
  };
}

// @FollowsBlueprint route-detail-page
export function SessionGearPage(): JSX.Element {
  const { t } = useTranslation();
  const labelOf = useSessionLabel();
  const { sessionId = '' } = useParams<{ sessionId: string }>();
  const sessionQuery = useSession(sessionId);
  const checklistQuery = useGearChecklist(sessionId);
  const readMembers = useMembersList().data?.members;
  const members = readMembers ?? NO_MEMBERS;
  const signedInMemberId = useSignedInMember().data?.memberId ?? null;
  const createItem = useCreateGearItem();
  const newItem = useNewRecordId();
  const updateItem = useUpdateGearItem();
  const deleteItem = useDeleteGearItem();
  const copyItems = useCopyGearItems();
  const fullScreen = useStageFullScreen();
  const [openedSheet, setOpenedSheet] = useState<OpenedSheet | null>(null);
  const [pinnedArea, setPinnedArea] = useState<HTMLElement | null>(null);
  const [sheetHost] = useState(createMovableHost);

  const session = sessionQuery.data?.session ?? null;
  const checklist = checklistQuery.data ?? null;
  if (selectReadOutcome([sessionQuery, checklistQuery]) === 'loading') {
    return (
      <p className="px-4 sm:px-9 py-4 sm:py-7 text-ink-soft italic text-meta">
        {t('common.loading')}
      </p>
    );
  }
  if (session === null || checklist === null) {
    return (
      <NotFoundNotice
        message={sayWhenGone(
          sessionQuery.error ?? checklistQuery.error,
          t('sessions.sessionNotFound'),
        )}
        error={[sessionQuery.error, checklistQuery.error]}
        backTo="/sessions"
        backLabel={t('sessions.title')}
      />
    );
  }

  const isStaged = isStagedGear(checklist.items);
  const isSheetInStage = isSheetOverStage(isStaged, fullScreen.isFullScreen);
  const back = { to: `/sessions/${session.id}?view=details`, label: labelOf(session) };
  const editedItem = openedSheet?.editedItem ?? null;
  const closeSavedSheet = (): void =>
    setOpenedSheet((current) => replaceOpened(current, openedSheet, null));

  const openSheet = (item: GearItemRecord | null): void => {
    newItem.renew();
    setOpenedSheet({ editedItem: item });
  };

  const changeItem = (change: Omit<GearItemChange, 'sessionId'>): void =>
    updateItem.mutate({ sessionId, ...change });

  const saveDraft = async (draft: GearItemDraft): Promise<void> => {
    const written = { label: draft.label, ...draft.holding };
    await whenSaved(
      editedItem === null
        ? lockFormDuring(
            createItem.mutateAsync({
              sessionId,
              ...written,
              stageObject: draft.stageObject,
              id: newItem.id,
            }),
          )
        : updateItem.mutateAsync({
            sessionId,
            ...selectTypedFields(written, editedItem),
            ...selectStageObjectChange(editedItem.stageObject, draft.stageObject),
            id: editedItem.id,
            seen: editedItem,
          }),
      closeSavedSheet,
    );
    if (editedItem === null) return;
    const saved = { ...editedItem, ...written, stageObject: draft.stageObject };
    setOpenedSheet((current) => replaceOpened(current, openedSheet, { editedItem: saved }));
  };

  const removeEditedItem =
    editedItem === null
      ? null
      : async (): Promise<void> => {
          await whenSaved(
            deleteItem.mutateAsync({ sessionId, id: editedItem.id }),
            closeSavedSheet,
          );
        };

  const sheet =
    openedSheet === null ? null : (
      <GearItemSheet
        members={readMembers}
        channels={listChannelChoices(checklist.items, editedItem?.stageObject ?? null)}
        initial={editedItem === null ? null : toDraft(editedItem)}
        onSave={saveDraft}
        onDelete={removeEditedItem}
        onClose={() => setOpenedSheet(null)}
      />
    );

  return (
    <section className="has-[[data-fits-screen]]:flex has-[[data-fits-screen]]:min-h-0 has-[[data-fits-screen]]:flex-1 has-[[data-fits-screen]]:flex-col has-[[data-fills-screen]]:flex has-[[data-fills-screen]]:flex-1 has-[[data-fills-screen]]:flex-col lg:px-9 lg:py-7">
      <PageHeader
        back={back}
        title={t('gear.title')}
        className={isStaged ? 'stage-landscape:hidden' : undefined}
      >
        {isStaged ? <div ref={setPinnedArea} /> : undefined}
      </PageHeader>
      {isStaged ? (
        <GearStageBoard
          items={checklist.items}
          members={members}
          venueName={session.venue}
          back={back}
          pinnedArea={pinnedArea}
          fullScreen={fullScreen}
          settleSheetIn={sheetHost.settleIn}
          onChange={changeItem}
          onOpenSheet={openSheet}
        />
      ) : (
        <div
          data-fits-screen
          className="flex min-h-0 max-w-[960px] flex-1 flex-col gap-3 px-4 py-4 sm:px-9 sm:py-7 lg:p-0"
        >
          <GearChecklistSections
            checklist={checklist}
            members={members}
            signedInMemberId={signedInMemberId}
            isCopying={(fromSessionId) => copyItems.isPendingFor({ sessionId, fromSessionId })}
            onCopy={(fromSessionId) => copyItems.mutate({ sessionId, fromSessionId })}
            onHoldingChange={(id, holding) => changeItem({ id, ...holding, seen: 'as-shown' })}
            onOpenSheet={openSheet}
          />
          <BottomActions>
            <Button variant="primary" size="lg" icon="plus" onClick={() => openSheet(null)}>
              {t('gear.add')}
            </Button>
          </BottomActions>
        </div>
      )}
      {isSheetInStage ? null : <div ref={sheetHost.settleIn} />}
      <UNSAFE_PortalProvider getContainer={() => sheetHost.element}>{sheet}</UNSAFE_PortalProvider>
    </section>
  );
}
