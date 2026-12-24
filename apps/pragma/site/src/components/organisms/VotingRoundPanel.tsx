/** @Feature audience-voting */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useConcertVoteState,
  useOpenRound,
  useRoundHistory,
} from '../../lib/queries/audience.queries';
import type { PoolEntryView } from '../../lib/queries/audience.utils';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { PinnedControls } from '../atoms/PinnedControls';
import { ScrollList } from '../atoms/ScrollList';
import { type SectionTab, SectionTabs } from '../molecules/SectionTabs';
import { StandingSongRow } from '../molecules/StandingSongRow';
import { VoteCountdown } from '../molecules/VoteCountdown';
import {
  buildShortVoteAddress,
  buildVoteAddress,
  hasAnyRoundOpened,
  type RoundOutcome,
  selectParticipation,
  selectRoundHistoryLines,
} from './voting-round-panel.core';

export interface VotingRoundPanelProps {
  readonly sessionId: string;
  readonly pinnedArea: HTMLElement | null;
  readonly openRoundVariant?: 'primary' | 'secondary';
}

type VotePart = 'vote' | 'standing' | 'rounds';

const LIST_CLASS = 'flex flex-col gap-1.5';

// @FollowsBlueprint organism-query-owning
export function VotingRoundPanel({
  sessionId,
  pinnedArea,
  openRoundVariant = 'primary',
}: VotingRoundPanelProps): JSX.Element {
  const { t, i18n } = useTranslation();
  const voteState = useConcertVoteState(sessionId, null);
  const history = useRoundHistory(sessionId);
  const openRound = useOpenRound();
  const [part, setPart] = useState<VotePart>('vote');

  const round = voteState.data?.state.round ?? null;
  const isRoundOpen = round?.isOpen === true;
  const voteAddress = buildVoteAddress(globalThis.location.origin, sessionId);
  const shortVoteAddress = buildShortVoteAddress(globalThis.location.origin);
  const participation = selectParticipation(
    voteState.data?.state.ballotCount ?? 0,
    voteState.data?.state.capacity ?? null,
  );
  const historyLines = selectRoundHistoryLines(history.data?.rounds ?? [], i18n.language);
  const standing = voteState.data?.state.pool ?? [];
  const isResultShown = hasAnyRoundOpened(round, history.data?.rounds.length ?? 0);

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
        {isRoundOpen ? (
          <VoteCountdown
            openedAtEpochMs={new Date(round.openedAt).getTime()}
            closesAtEpochMs={new Date(round.closesAt).getTime()}
          />
        ) : (
          <p className="text-meta text-ink-soft m-0">{t('audience.panelIdle')}</p>
        )}
        <Button
          variant={openRoundVariant}
          onClick={() => openRound.mutate({ sessionId })}
          disabled={isRoundOpen || openRound.isPending}
          icon="play"
        >
          {t('audience.openRound')}
        </Button>
        {openRound.error === null ? null : (
          <p className="text-meta text-danger m-0" role="alert">
            {t('audience.openRoundFailed')}
          </p>
        )}
        {isResultShown ? (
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
    standing: <Standing entries={standing} />,
    rounds: (
      <ScrollList isMovedByPage label={t('audience.parts.rounds')} className={LIST_CLASS}>
        {historyLines.map((line) => (
          <li
            key={line.roundId}
            className="flex items-baseline justify-between gap-3 border-b border-rule pb-1.5"
          >
            <span className="font-mono text-meta text-ink-soft">{line.openedAtLabel}</span>
            <span className="text-meta text-ink text-right">
              {OUTCOME_LABEL[line.outcome.kind](line.outcome)}
            </span>
          </li>
        ))}
      </ScrollList>
    ),
  };

  return (
    <section className="flex flex-col gap-4">
      {isResultShown ? (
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
      {panelByPart[part]}
    </section>
  );
}

interface StandingProps {
  readonly entries: readonly PoolEntryView[];
}

function Standing({ entries }: StandingProps): JSX.Element {
  const { t } = useTranslation();
  if (entries.length === 0) {
    return <p className="text-meta text-ink-soft m-0">{t('audience.standingEmpty')}</p>;
  }
  return (
    <ScrollList isMovedByPage label={t('audience.standingTitle')} className={LIST_CLASS}>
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
    </ScrollList>
  );
}
