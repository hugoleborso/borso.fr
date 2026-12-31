/** @Feature audience-voting */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsOnline } from '../../lib/online-status.hook';
import { type ReadOutcome, selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import {
  useConcertVoteState,
  useOpenRound,
  useRoundHistory,
} from '../../lib/queries/audience.queries';
import type { PoolEntryView } from '../../lib/queries/audience.utils';
import { Button } from '../atoms/Button';
import { RecordName } from '../atoms/RecordName';
import { Card } from '../atoms/Card';
import { FailureSentence } from '../molecules/FailureSentence';
import { OfflineStandIn } from '../atoms/OfflineStandIn';
import { PinnedControls } from '../atoms/PinnedControls';
import { type SectionTab, SectionTabs } from '../molecules/SectionTabs';
import { StandingSongRow } from '../molecules/StandingSongRow';
import { VoteCountdown } from '../molecules/VoteCountdown';
import {
  buildShortVoteAddress,
  buildVoteAddress,
  describeVotingRoundPanel,
  isRoundAlreadyOpen,
  type RoundOutcome,
  selectParticipation,
  selectRoundHistoryLines,
  type VotePart,
} from './voting-round-panel.core';

export interface VotingRoundPanelProps {
  readonly sessionId: string;
  readonly pinnedArea: HTMLElement | null;
  readonly openRoundVariant?: 'primary' | 'secondary';
}

const LIST_CLASS = 'm-0 flex list-none flex-col gap-1.5 p-0';

// @FollowsBlueprint organism-query-owning
export function VotingRoundPanel({
  sessionId,
  pinnedArea,
  openRoundVariant = 'primary',
}: VotingRoundPanelProps): JSX.Element {
  const { t, i18n } = useTranslation();
  const isOnline = useIsOnline();
  const voteState = useConcertVoteState(sessionId, null, isOnline);
  const history = useRoundHistory(sessionId, isOnline);
  const openRound = useOpenRound();
  const isAlreadyOpen = isRoundAlreadyOpen(openRound.error);
  const [part, setPart] = useState<VotePart>('vote');

  // eslint-disable-next-line borso/no-default-on-unread-data -- a past round is only ever drawn, no sentence says there was none
  const pastRounds = history.data?.rounds ?? [];
  const round = voteState.data?.state.round ?? null;
  const voteAddress = buildVoteAddress(globalThis.location.origin, sessionId);
  const shortVoteAddress = buildShortVoteAddress(globalThis.location.origin);
  const participation = selectParticipation(
    voteState.data?.state.ballotCount ?? 0,
    voteState.data?.state.capacity ?? null,
  );
  const historyLines = selectRoundHistoryLines(pastRounds, i18n.language);
  const standing = voteState.data?.state.pool ?? [];
  const outcome = selectReadOutcome([voteState]);
  const isOpening = useIsSending(openRound.sends, { sessionId });
  const view = describeVotingRoundPanel({
    isOnline,
    part,
    round,
    pastRoundCount: pastRounds.length,
    outcome,
    isOpening,
  });

  const parts: readonly SectionTab<VotePart>[] = [
    { value: 'vote', label: t('audience.parts.vote'), icon: 'audience' },
    { value: 'standing', label: t('audience.parts.standing'), icon: 'song' },
    { value: 'rounds', label: t('audience.parts.rounds'), icon: 'clock' },
  ];

  const OUTCOME_LABEL: Record<RoundOutcome['kind'], (outcome: RoundOutcome) => string> = {
    running: () => t('audience.roundRunning'),
    blank: () => t('audience.blankRound'),
    'won-unnamed': () => t('audience.winnerUnnamed'),
    won: (outcome) => (outcome.kind === 'won' ? outcome.title : ''),
  };

  const panelByPart: Readonly<Record<VotePart, JSX.Element>> = {
    vote: (
      <Card className="flex flex-col gap-3">
        {view.runningRound === null ? (
          <ReadStatus outcome={outcome}>
            {isOnline ? (
              <p className="text-meta text-ink-soft m-0">{t('audience.panelIdle')}</p>
            ) : null}
          </ReadStatus>
        ) : (
          <VoteCountdown
            openedAtEpochMs={new Date(view.runningRound.openedAt).getTime()}
            closesAtEpochMs={new Date(view.runningRound.closesAt).getTime()}
          />
        )}
        <Button
          variant={openRoundVariant}
          onClick={() => openRound.mutate({ sessionId })}
          needsNetwork
          disabled={view.isOpenDisabled}
          icon="play"
        >
          {t('audience.openRound')}
        </Button>
        {isAlreadyOpen ? (
          <FailureSentence error={openRound.error}>
            {t('audience.roundAlreadyOpen')}
          </FailureSentence>
        ) : null}
        {view.isParticipationShown ? (
          <p className="text-meta text-ink-soft m-0">
            {participation.sharePercent === null
              ? t('audience.ballotsCast', { ballots: participation.ballotCount })
              : t('audience.ballotsAgainstCapacity', {
                  ballots: participation.ballotCount,
                  capacity: participation.capacity,
                  share: participation.sharePercent,
                })}
          </p>
        ) : null}
        <p className="text-meta text-ink-soft m-0">
          {t('audience.sayThisAddress')}{' '}
          <span className="font-mono text-ink">{shortVoteAddress}</span>
        </p>
        <p className="font-mono text-meta text-ink-soft m-0 break-all">{voteAddress}</p>
      </Card>
    ),
    standing: <Standing entries={standing} outcome={outcome} />,
    rounds: (
      <ul aria-label={t('audience.parts.rounds')} className={LIST_CLASS}>
        {historyLines.map((line) => (
          <li
            key={line.roundId}
            className="flex items-baseline justify-between gap-3 border-b border-rule pb-1.5"
          >
            <span className="font-mono text-meta text-ink-soft">{line.openedAtLabel}</span>
            <RecordName
              name={OUTCOME_LABEL[line.outcome.kind](line.outcome)}
              className="text-meta text-ink text-right"
            />
          </li>
        ))}
      </ul>
    ),
  };

  return (
    <section className="flex flex-col gap-4">
      {view.areTabsShown ? (
        <PinnedControls area={pinnedArea}>
          <SectionTabs
            label={t('audience.panelTitle')}
            layout="stacked"
            tabs={parts}
            value={part}
            onChange={setPart}
          />
        </PinnedControls>
      ) : null}
      {view.isPartReachable ? panelByPart[part] : <OfflineStandIn />}
    </section>
  );
}

interface StandingProps {
  readonly entries: readonly PoolEntryView[];
  readonly outcome: ReadOutcome;
}

function Standing({ entries, outcome }: StandingProps): JSX.Element {
  const { t } = useTranslation();
  if (entries.length === 0) {
    return (
      <ReadStatus outcome={outcome}>
        <p className="text-meta text-ink-soft m-0">{t('audience.standingEmpty')}</p>
      </ReadStatus>
    );
  }
  return (
    <ul aria-label={t('audience.standingTitle')} className={LIST_CLASS}>
      {entries.map((entry) => (
        <li key={entry.songId}>
          <StandingSongRow
            title={entry.title}
            artist={entry.artist}
            status={entry.status}
            voteCount={entry.voteCount}
          />
        </li>
      ))}
    </ul>
  );
}
