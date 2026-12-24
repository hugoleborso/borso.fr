/** @Feature members */

import type { JSX } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Avatar } from '../../components/atoms/Avatar';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { IconButton } from '../../components/atoms/IconButton';
import { memberInitial } from '../../components/atoms/member-palette.utils';
import { ConfirmDialog } from '../../components/molecules/ConfirmDialog';
import { ListRow } from '../../components/molecules/ListRow';
import { PageHeader } from '../../components/molecules/PageHeader';
import { SectionTabs } from '../../components/molecules/SectionTabs';
import { MasteryMatrix } from '../../components/organisms/MasteryMatrix';
import { ApiError } from '../../lib/api.client';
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
  const [openForm, setOpenForm] = useState<symbol | null>(null);
  const isFormOpen = openForm !== null;
  const [saveFailure, setSaveFailure] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const view = readMembersView(searchParams.get(MEMBERS_VIEW_PARAM));
  const showView = (next: MembersView): void => {
    setSearchParams({ [MEMBERS_VIEW_PARAM]: next }, { replace: true });
  };
  const openMember = (selection: MemberSelection | null): void => {
    setSaveFailure(null);
    setSelected(selection);
    setOpenForm(Symbol('member form'));
  };
  const closeForm = (): void => {
    setOpenForm(null);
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

  const firstError =
    (isFormOpen ? null : saveFailure) ??
    (membersQuery.error instanceof ApiError ? membersQuery.error.message : null) ??
    (instrumentsQuery.error instanceof ApiError ? instrumentsQuery.error.message : null);

  const reportRefusedSave = useCallback((): void => {
    setSaveFailure(t('gear.writeFailed'));
  }, [t]);

  const closeSavedForm = (): void => {
    setOpenForm((current) => (current === openForm ? null : current));
  };

  const saveMember = (values: MemberFormValues): void => {
    setSaveFailure(null);
    applyMemberWriteIntent(selectMemberWriteIntent(selected, values), {
      skip: (): void => undefined,
      create: (input) =>
        void createMember.mutateAsync(input).then(closeSavedForm, reportRefusedSave),
      update: (input) =>
        void updateMember.mutateAsync(input).then(closeSavedForm, reportRefusedSave),
    });
  };

  const removeMember = (memberId: string): void => {
    setSaveFailure(null);
    deleteMember.mutateAsync({ id: memberId }).catch(reportRefusedSave);
    setSelected((current) => selectSelectionAfterDeletion(current, memberId));
  };

  const replaceAssignedInstruments = (instrumentIds: readonly string[]): void => {
    const memberId = selected?.id ?? '';
    setSaveFailure(null);
    assignInstruments
      .mutateAsync({ memberId, instrumentIds: [...instrumentIds] })
      .catch(reportRefusedSave);
  };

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
      <MasteryMatrix
        members={sortedMembers}
        instruments={sortedInstruments}
        onError={reportRefusedSave}
      />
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
    <section className="px-4 sm:px-9 py-3 sm:py-7 max-w-[1280px]">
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
      {firstError === null ? null : (
        <p className="text-danger text-meta mb-3" role="alert">
          {firstError}
        </p>
      )}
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
          failure={saveFailure}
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
