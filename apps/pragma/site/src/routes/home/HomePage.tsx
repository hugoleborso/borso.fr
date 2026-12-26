/** @Feature home */

import { selectNextSession } from '@domain/session-schedule.core';
import type { JSX } from 'react';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../../components/molecules/ReadStatus';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { ButtonLink } from '../../components/atoms/ButtonLink';
import { Overline } from '../../components/atoms/Overline';
import { EmptyState } from '../../components/molecules/EmptyState';
import { FlameChip } from '../../components/molecules/FlameChip';
import { selectFlameTone } from '../../components/molecules/flame-tone.core';
import { PageHeader } from '../../components/molecules/PageHeader';
import { SectionTabs } from '../../components/molecules/SectionTabs';
import {
  describeTotalDuration,
  type TotalDurationLabel,
} from '../../components/molecules/song-duration.utils';
import { CreateSessionDialog } from '../../components/organisms/CreateSessionDialog';
import { HeldInstrumentList } from '../../components/organisms/HeldInstrumentList';
import { NextSessionCard } from '../../components/organisms/NextSessionCard';
import { StreakSheet } from '../../components/organisms/StreakSheet';
import { TaskList } from '../../components/organisms/TaskList';
import { TaskSheetHost } from '../../components/organisms/TaskSheetHost';
import { VisitorQrCodeAction } from '../../components/organisms/VisitorQrCodeAction';
import { useTaskRowLabels, useTaskSheet } from '../../components/organisms/task-sheet.hook';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock.store';
import { formatUpcomingDate, formatSessionDateTime } from '../../lib/formatters.utils';
import { useNavigateTo } from '../../lib/navigation.hook';
import { buildMemberSetlistPath } from '../../lib/next-concert.core';
import { useInstrumentsList } from '../../lib/queries/instruments.queries';
import { useSignedInMember } from '../../lib/queries/me.queries';
import { useMembersList } from '../../lib/queries/members.queries';
import { useSessionsList } from '../../lib/queries/sessions.queries';
import { useSetlistEntries } from '../../lib/queries/setlist-entries.queries';
import { useSetlistsBySession } from '../../lib/queries/setlists.queries';
import { useSongsList } from '../../lib/queries/songs.queries';
import { useStreaks } from '../../lib/queries/streaks.queries';
import { useTasksList } from '../../lib/queries/tasks.queries';
import { isPracticeModeOffered } from '../sessions/practice-mode.core';
import {
  buildHomeView,
  HOME_SECTION_PARAM,
  type HomeSection,
  readHomeSection,
  selectHomePrimaryAction,
  selectNextConcertBesideSession,
} from './home.core';
import { recordProductEvent } from '../../observability/product-event.adapter';

const NO_ROWS: readonly never[] = [];
const TOTAL_DURATION_KEY = {
  minutes: 'home.totalMinutes',
  hoursMinutes: 'home.totalHoursMinutes',
} as const;

// @FollowsBlueprint route-detail-page
export function HomePage(): JSX.Element {
  const { t, i18n } = useTranslation();
  const navigateTo = useNavigateTo();
  const nowEpochMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const sessionsQuery = useSessionsList();
  const signedInMember = useSignedInMember();
  const songsQuery = useSongsList();
  const instrumentsQuery = useInstrumentsList();
  const membersQuery = useMembersList();
  const tasksQuery = useTasksList();
  const taskSheet = useTaskSheet();
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const streaksQuery = useStreaks();
  const [isStreakSheetOpen, setIsStreakSheetOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const nextSession = useMemo(
    () => selectNextSession(sessionsQuery.data?.sessions ?? NO_ROWS, new Date(nowEpochMs)),
    [sessionsQuery.data, nowEpochMs],
  );
  const nextConcert = useMemo(
    () =>
      selectNextConcertBesideSession(
        sessionsQuery.data?.sessions ?? NO_ROWS,
        nextSession?.id ?? null,
        new Date(nowEpochMs),
      ),
    [sessionsQuery.data, nextSession, nowEpochMs],
  );
  const setlistsQuery = useSetlistsBySession(nextSession?.id ?? '', nextSession !== null);
  const setlist = setlistsQuery.data?.setlists[0] ?? null;
  const entriesQuery = useSetlistEntries(setlist?.id ?? '', setlist !== null);
  const memberId = signedInMember.data?.memberId ?? null;
  const songs = songsQuery.data?.songs;
  const rowLabels = useTaskRowLabels(songs);
  const sessionSongCount = (setlistsQuery.data?.setlists ?? NO_ROWS).reduce(
    (total, summary) => total + summary.songCount,
    0,
  );

  const view = useMemo(
    () =>
      buildHomeView({
        setlist,
        // eslint-disable-next-line borso/no-default-on-unread-data -- entries are only drawn, and their total is hidden when none is known
        entries: entriesQuery.data?.entries ?? NO_ROWS,
        songs,
        // eslint-disable-next-line borso/no-default-on-unread-data -- an unread instrument leaves its song without a glyph, and no sentence says so
        instruments: instrumentsQuery.data?.instruments ?? NO_ROWS,
        tasks: tasksQuery.data?.tasks ?? NO_ROWS,
        memberId,
        nextSessionId: nextSession?.id ?? null,
      }),
    [
      setlist,
      entriesQuery.data,
      songs,
      instrumentsQuery.data,
      tasksQuery.data,
      memberId,
      nextSession,
    ],
  );

  const totalLabel = (label: TotalDurationLabel): string =>
    t(TOTAL_DURATION_KEY[label.kind], { hours: label.hours, minutes: label.minutes });

  const sessionsOutcome = selectReadOutcome([sessionsQuery]);
  const primaryAction = selectHomePrimaryAction({
    isLoading: sessionsOutcome !== 'read',
    nextSessionId: nextSession?.id ?? null,
    setlistId: setlist?.id ?? null,
    isPracticeModeOffered:
      nextSession !== null &&
      isPracticeModeOffered({
        kind: nextSession.kind,
        date: nextSession.date,
        songCount: sessionSongCount,
        now: new Date(nowEpochMs),
      }),
  });
  const primaryLink = primaryAction.link;
  const isHeldInstrumentListShown = setlist !== null && view.heldInstrumentEntries.length > 0;
  const section = readHomeSection(searchParams.get(HOME_SECTION_PARAM), isHeldInstrumentListShown);
  const showSection = (next: HomeSection): void => {
    setSearchParams({ [HOME_SECTION_PARAM]: next }, { replace: true });
  };
  const greetingName = signedInMember.data?.firstName ?? '';
  const streaks = streaksQuery.data;
  const openStreakSheet = (): void => {
    recordProductEvent('streak_sheet_opened');
    setIsStreakSheetOpen(true);
  };

  const panelBySection: Readonly<Record<HomeSection, JSX.Element | null>> = {
    part:
      setlist === null ? null : (
        <div className="flex min-h-0 flex-col gap-2">
          {memberId === null ? <Overline>{t('home.yourPart')}</Overline> : null}
          <HeldInstrumentList
            label={t('home.yourPart')}
            rows={view.heldInstrumentEntries}
            path={buildMemberSetlistPath(setlist.id, memberId ?? '')}
          />
        </div>
      ),
    tasks:
      memberId === null ? null : (
        <div className="flex min-h-0 flex-col gap-2">
          {isHeldInstrumentListShown ? null : <Overline>{t('home.yourTasks')}</Overline>}
          {view.memberTasks.length === 0 ? (
            <ReadStatus outcome={selectReadOutcome([tasksQuery, signedInMember])}>
              <p className="m-0 text-meta text-ink-soft">{t('home.noOpenTask')}</p>
            </ReadStatus>
          ) : (
            <TaskList
              label={t('home.yourTasks')}
              tasks={view.memberTasks}
              {...rowLabels}
              onToggleDone={taskSheet.toggleDone}
              onOpen={taskSheet.openTask}
              onDelete={taskSheet.requestDeletion}
              // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the tab, the tasks of the member, on a page that does not scroll
              className="relative min-h-15 overflow-y-auto overscroll-contain"
            />
          )}
        </div>
      ),
  };

  return (
    <section
      data-fits-screen
      className="flex min-h-0 max-w-[640px] flex-1 flex-col px-4 pt-3 low-phone:pt-2 low-phone-with-strip:pt-0.5 sm:px-9 sm:pt-7 lg:gap-4"
    >
      <PageHeader
        crumb={greetingName === '' ? null : t('home.greeting', { name: greetingName })}
        title={t('home.title')}
        className="mb-0 low-phone:pt-[calc(0.5rem+var(--top-inset))] low-phone:pb-0 low-phone-with-strip:pt-[calc(0.25rem+var(--top-inset))] lg:mb-0"
        isTightOnLowPhone
        actions={
          <>
            {streaks === undefined ? null : (
              <FlameChip
                mineDays={streaks.mine.days}
                mineTone={selectFlameTone(streaks.mine)}
                bandDays={streaks.band.days}
                bandTone={selectFlameTone(streaks.band)}
                label={t('streaks.chipLabel', {
                  mine: t('streaks.mineChip', { count: streaks.mine.days }),
                  band: t('streaks.bandChip', { count: streaks.band.days }),
                })}
                onPress={openStreakSheet}
              />
            )}
            <VisitorQrCodeAction />
          </>
        }
      >
        {nextSession === null ? undefined : (
          <div className="flex flex-col gap-2 low-phone:gap-0.5">
            <NextSessionCard
              isConcert={nextSession.kind === 'concert'}
              dateLabel={formatSessionDateTime(nextSession.date, i18n.language)}
              sessionPath={`/sessions/${nextSession.id}`}
              venue={nextSession.venue}
              setlistName={setlist?.name ?? null}
              setlistOutcome={selectReadOutcome([setlistsQuery])}
              songCount={setlist?.songCount ?? null}
              totalLabel={
                view.totalSeconds === null
                  ? null
                  : totalLabel(describeTotalDuration(view.totalSeconds))
              }
              nextConcert={
                nextConcert === null
                  ? null
                  : {
                      dateLabel: formatUpcomingDate(nextConcert.date, nowEpochMs, i18n.language),
                      venue: nextConcert.venue,
                      path: `/sessions/${nextConcert.id}`,
                    }
              }
            />
            {isHeldInstrumentListShown && memberId !== null ? (
              <SectionTabs
                label={t('home.sectionsLabel')}
                tabs={[
                  { value: 'part', label: t('home.yourPart'), icon: 'song' },
                  { value: 'tasks', label: t('home.yourTasks'), icon: 'tasks' },
                ]}
                value={section}
                onChange={showSection}
              />
            ) : null}
          </div>
        )}
      </PageHeader>
      <ReadStatus outcome={sessionsOutcome} />

      {primaryAction.isNewSessionOffered ? (
        <EmptyState icon="sessions">{t('home.noSessionAhead')}</EmptyState>
      ) : null}
      {panelBySection[section]}

      <TaskSheetHost
        controller={taskSheet}
        // eslint-disable-next-line borso/no-default-on-unread-data -- the form presses no name for an assignee it does not know
        members={membersQuery.data?.members ?? NO_ROWS}
        songs={songs}
      />
      {isStreakSheetOpen && streaks !== undefined ? (
        <StreakSheet view={streaks} onClose={() => setIsStreakSheetOpen(false)} />
      ) : null}
      {isCreatingSession ? (
        <CreateSessionDialog
          kind="practice"
          onClose={() => setIsCreatingSession(false)}
          onCreated={(sessionId) => navigateTo(`/sessions/${sessionId}`)}
        />
      ) : null}
      <BottomActions>
        {primaryAction.isNewSessionOffered ? (
          <Button icon="plus" variant="primary" onClick={() => setIsCreatingSession(true)}>
            {t('sessions.newSession')}
          </Button>
        ) : null}
        {primaryLink === null ? null : (
          <ButtonLink
            icon={primaryLink.icon}
            variant="primary"
            to={primaryLink.to}
            onClick={() => {
              if (primaryLink.startsPracticeMode) recordProductEvent('practice_mode_started');
            }}
          >
            {t(primaryLink.labelKey)}
          </ButtonLink>
        )}
      </BottomActions>
    </section>
  );
}
