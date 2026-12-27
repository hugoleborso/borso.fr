/** @Feature members */

import type { JSX } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { followSaving, lockFormDuring } from '../../lib/saving-follow-up.setup';
import { Avatar } from '../../components/atoms/Avatar';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { IconButton } from '../../components/atoms/IconButton';
import { memberInitial } from '../../components/atoms/member-palette.utils';
import { RecordName } from '../../components/atoms/RecordName';
import { ConfirmDialog } from '../../components/molecules/ConfirmDialog';
import { ListRow } from '../../components/molecules/ListRow';
import { PageHeader } from '../../components/molecules/PageHeader';
import { SectionTabs } from '../../components/molecules/SectionTabs';
import { MasteryMatrix } from '../../components/organisms/MasteryMatrix';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useInstrumentsList } from '../../lib/queries/instruments.queries';
import {
  useAssignMemberInstruments,
  useCreateMember,
  useDeleteMember,
  useMemberInstruments,
  useMembersList,
  useUpdateMember,
} from '../../lib/queries/members.queries';
import { MemberEditForm } from '../../components/organisms/MemberEditForm';
import {
  applyMemberWriteIntent,
  buildMemberFormKey,
  buildMemberFormValues,
  type InstrumentRow,
  type MemberFormValues,
  type MemberRow,
  type MemberSelection,
  MEMBERS_VIEW_PARAM,
  type MembersView,
  readMembersView,
  selectMemberFormMode,
  selectMemberWriteIntent,
  selectSelectionAfterDeletion,
  sortInstrumentsByName,
  sortMembersByFirstName,
} from './members-page.core';
import { replaceOpened, selectTypedFields } from '../../lib/form-values.utils';
import { useNewRecordId } from '../../components/molecules/new-record-id.hook';

const NO_MEMBERS: readonly MemberRow[] = [];
const NO_INSTRUMENTS: readonly InstrumentRow[] = [];
const NO_ASSIGNED_INSTRUMENTS: readonly string[] = [];

// @FollowsBlueprint route-list-page
export function MembersPage(): JSX.Element {
  const { t } = useTranslation();
  const membersQuery = useMembersList();
  const instrumentsQuery = useInstrumentsList();
  const createMember = useCreateMember();
  const newMember = useNewRecordId();
  const updateMember = useUpdateMember();
  const deleteMember = useDeleteMember();
  const assignInstruments = useAssignMemberInstruments();
  const [selected, setSelected] = useState<MemberSelection | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const view = readMembersView(searchParams.get(MEMBERS_VIEW_PARAM));
  const showView = (next: MembersView): void => {
    setSearchParams({ [MEMBERS_VIEW_PARAM]: next }, { replace: true });
  };
  const openMember = (selection: MemberSelection | null): void => {
    newMember.renew();
    setSelected(selection);
    setIsFormOpen(true);
  };
  const closeForm = (): void => {
    setIsFormOpen(false);
    setSelected(null);
  };
  const [pendingDeletionId, setPendingDeletionId] = useState<string | null>(null);
  const selectedInstruments = useMemberInstruments(selected?.id ?? '');

  const members = useMemo<readonly MemberRow[]>(
    () => membersQuery.data?.members ?? NO_MEMBERS,
    [membersQuery.data],
  );
  const instruments = useMemo<readonly InstrumentRow[]>(
    () => instrumentsQuery.data?.instruments ?? NO_INSTRUMENTS,
    [instrumentsQuery.data],
  );
  const sortedMembers = useMemo(() => sortMembersByFirstName(members), [members]);
  const sortedInstruments = useMemo(() => sortInstrumentsByName(instruments), [instruments]);

  const assignedInstrumentIds = selectedInstruments.data?.instrumentIds ?? NO_ASSIGNED_INSTRUMENTS;

  const saveMember = (values: MemberFormValues): void => {
    const followUp = {
      onSaved: closeForm,
      onError: () => undefined,
    };
    applyMemberWriteIntent(selectMemberWriteIntent(selected, values), {
      skip: (): void => undefined,
      create: (input) =>
        followSaving(
          lockFormDuring(createMember.mutateAsync({ id: newMember.id, ...input })),
          followUp,
        ),
      update: ({ id, ...input }) => {
        if (selected === null) return;
        const typed = selectTypedFields(input, selected);
        const sentMember = { ...selected, ...input };
        setSelected(sentMember);
        followSaving(updateMember.mutateAsync({ id, ...typed, seen: selected }), {
          ...followUp,
          onError: () => setSelected((current) => replaceOpened(current, sentMember, selected)),
        });
      },
    });
  };

  const removeMember = (memberId: string): void => {
    deleteMember.mutate({ id: memberId });
    setSelected((current) => selectSelectionAfterDeletion(current, memberId));
  };

  const replaceAssignedInstruments = (instrumentIds: readonly string[]): void => {
    const memberId = selected?.id ?? '';
    assignInstruments.mutate({ memberId, instrumentIds: [...instrumentIds] });
  };

  const isLoading = selectReadOutcome([membersQuery]) === 'loading';
  const outcome = selectReadOutcome([membersQuery, instrumentsQuery]);
  const panelByView: Readonly<Record<MembersView, JSX.Element>> = {
    members: (
      <ul className="flex max-w-[640px] flex-col gap-1.5" aria-label={t('members.title')}>
        {isLoading ? (
          <li className="text-ink-soft italic text-meta">{t('common.loading')}</li>
        ) : null}
        {sortedMembers.map((member) => (
          <li
            key={member.id}
            className="flex items-center gap-3 rounded-md bg-leaf px-3 py-2 shadow-leaf transition-colors hover:bg-hover"
          >
            <ListRow
              className="min-w-0 flex-1 text-body wrap-anywhere"
              leading={
                <Avatar
                  size="md"
                  aria-hidden="true"
                  initials={memberInitial(member.firstName)}
                  color={member.color}
                />
              }
              onClick={() =>
                openMember({
                  id: member.id,
                  firstName: member.firstName,
                  color: member.color,
                })
              }
            >
              <RecordName name={member.firstName} keptLines="one" />
            </ListRow>
            <IconButton
              variant="danger"
              icon="trash"
              label={t('members.deleteMember', { name: member.firstName })}
              onClick={() => setPendingDeletionId(member.id)}
            />
          </li>
        ))}
      </ul>
    ),
    mastery: (
      <MasteryMatrix members={sortedMembers} instruments={sortedInstruments} outcome={outcome} />
    ),
  };
  const newMemberActionByView: Readonly<Record<MembersView, JSX.Element | null>> = {
    members: (
      <BottomActions>
        <Button variant="primary" size="lg" icon="plus" onClick={() => openMember(null)}>
          {t('members.newTitle')}
        </Button>
      </BottomActions>
    ),
    mastery: null,
  };

  return (
    <section className="px-4 sm:px-9 py-3 low-phone:py-1 low-phone-with-strip:py-0 sm:py-7 max-w-[1280px]">
      <PageHeader
        isTightOnLowPhone
        back={{ to: '/band', label: t('band.title') }}
        title={t('members.title')}
      >
        <SectionTabs
          label={t('members.viewsLabel')}
          tabs={[
            { value: 'members', label: t('members.title'), icon: 'members' },
            { value: 'mastery', label: t('nav.mastery'), icon: 'chart' },
          ]}
          value={view}
          onChange={showView}
        />
      </PageHeader>
      {panelByView[view]}
      {isFormOpen ? (
        <MemberEditForm
          key={buildMemberFormKey(selected)}
          mode={selectMemberFormMode(selected)}
          initialValues={buildMemberFormValues(
            selected,
            sortedMembers.map((member) => member.color),
          )}
          instruments={sortedInstruments}
          assignedInstrumentIds={assignedInstrumentIds}
          areInstrumentsRead={selectReadOutcome([instrumentsQuery, selectedInstruments]) === 'read'}
          onSave={saveMember}
          onCancel={closeForm}
          onInstrumentsChanged={replaceAssignedInstruments}
        />
      ) : null}
      {pendingDeletionId === null ? null : (
        <ConfirmDialog
          question={t('members.deleteConfirm')}
          confirmLabel={t('common.delete')}
          onConfirm={() => {
            removeMember(pendingDeletionId);
            setPendingDeletionId(null);
          }}
          onCancel={() => setPendingDeletionId(null)}
        />
      )}
      {newMemberActionByView[view]}
    </section>
  );
}
