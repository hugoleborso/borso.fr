/** @Feature members */

import type { JSX } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { followSaving } from '../../lib/outbox-saving.setup';
import { Avatar } from '../../components/atoms/Avatar';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { IconButton } from '../../components/atoms/IconButton';
import { memberInitial } from '../../components/atoms/member-palette.utils';
import { ConfirmDialog } from '../../components/molecules/ConfirmDialog';
import { ListRow } from '../../components/molecules/ListRow';
import { FailureNotice } from '../../components/molecules/FailureNotice';
import { PageHeader } from '../../components/molecules/PageHeader';
import { SectionTabs } from '../../components/molecules/SectionTabs';
import { MasteryMatrix } from '../../components/organisms/MasteryMatrix';
import { forgetFailures, selectChangeFailure } from '../../lib/change-set-aside.utils';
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

const NO_MEMBERS: readonly MemberRow[] = [];
const NO_INSTRUMENTS: readonly InstrumentRow[] = [];
const NO_ASSIGNED_INSTRUMENTS: readonly string[] = [];

// @FollowsBlueprint route-list-page
export function MembersPage(): JSX.Element {
  const { t } = useTranslation();
  const membersQuery = useMembersList();
  const instrumentsQuery = useInstrumentsList();
  const createMember = useCreateMember();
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
  const writes = [createMember, updateMember, deleteMember, assignInstruments];
  const changeError = selectChangeFailure(writes);
  const openMember = (selection: MemberSelection | null): void => {
    forgetFailures(writes);
    setSelected(selection);
    setIsFormOpen(true);
  };
  const closeForm = (): void => {
    setIsFormOpen(false);
    setSelected(null);
  };
  const [pendingDeletionId, setPendingDeletionId] = useState<string | null>(null);
  const selectedInstruments = useMemberInstruments(selected?.id ?? '', selected !== null);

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

  const assignedInstrumentIds = useMemo<readonly string[]>(
    () =>
      selectedInstruments.data?.instruments.map((instrument) => instrument.id) ??
      NO_ASSIGNED_INSTRUMENTS,
    [selectedInstruments.data],
  );

  const saveMember = (values: MemberFormValues): void => {
    const followUp = {
      onSaved: closeForm,
      onError: () => undefined,
    };
    applyMemberWriteIntent(selectMemberWriteIntent(selected, values), {
      skip: (): void => undefined,
      create: (input) => followSaving(createMember.mutateAsync(input), followUp),
      update: (input) => followSaving(updateMember.mutateAsync(input), followUp),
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

  const outcome = selectReadOutcome([membersQuery, instrumentsQuery]);
  const isUnreadSaidByMatrix = view === 'mastery' && outcome === 'unread';
  const panelByView: Readonly<Record<MembersView, JSX.Element>> = {
    members: (
      <ul className="flex max-w-[640px] flex-col gap-1.5" aria-label={t('members.title')}>
        {membersQuery.isLoading ? (
          <li className="text-ink-soft italic text-meta">{t('common.loading')}</li>
        ) : null}
        {sortedMembers.map((member) => (
          <li
            key={member.id}
            className="flex items-center gap-3 rounded-md bg-leaf px-3 py-2 shadow-leaf transition-colors hover:bg-hover"
          >
            <ListRow
              className="flex-1 text-body"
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
              {member.firstName}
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
    <section className="px-4 sm:px-9 py-4 sm:py-7 max-w-[1280px]">
      <PageHeader back={{ to: '/band', label: t('band.title') }} title={t('members.title')}>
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
      <FailureNotice
        changeError={isFormOpen ? null : changeError}
        readError={isUnreadSaidByMatrix ? null : (membersQuery.error ?? instrumentsQuery.error)}
        className="mb-3"
      />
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
          saveError={changeError}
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
