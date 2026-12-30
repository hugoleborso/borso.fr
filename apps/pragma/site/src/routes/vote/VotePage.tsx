/** @Feature audience-voting */

import { hasRead } from '@borso/shared/query-cache/query-read';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router-dom';
import { Button } from '../../components/atoms/Button';
import { Card } from '../../components/atoms/Card';
import { PinnedHeader } from '../../components/molecules/PinnedHeader';
import { Sheet } from '../../components/molecules/Sheet';
import { VoteCountdown } from '../../components/molecules/VoteCountdown';
import { AudienceVoteList } from '../../components/organisms/AudienceVoteList';
import { SuggestSongField } from '../../components/organisms/SuggestSongField';
import { useBallot, useConcertVoteState, useLiveConcert } from '../../lib/queries/audience.queries';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { resolveShortAddress } from './live-concert.core';

function VoteShell({ children }: { readonly children: JSX.Element }): JSX.Element {
  return (
    <main className="min-h-(--screen-height) bg-paper px-4 pt-[calc(2rem+var(--top-inset))] pb-8 sm:px-8 sm:pt-[calc(3rem+var(--top-inset))] sm:pb-12">
      <div className="mx-auto w-full max-w-2xl flex flex-col gap-6">{children}</div>
    </main>
  );
}

function LiveConcertGate(): JSX.Element {
  const { t } = useTranslation();
  const live = useLiveConcert(true);
  const resolution = resolveShortAddress({
    isResolving: selectReadOutcome([live]) === 'loading',
    liveSessionId: live.data?.sessionId,
  });
  if (resolution.kind === 'redirect') return <Navigate to={resolution.path} replace />;
  if (resolution.kind === 'resolving') {
    return (
      <VoteShell>
        <p className="text-ink-soft italic text-meta m-0">{t('common.loading')}</p>
      </VoteShell>
    );
  }
  return (
    <VoteShell>
      <Card className="flex flex-col gap-3">
        {live.data === undefined ? null : (
          <p className="text-ink m-0">{t('audience.noConcertLive')}</p>
        )}
        <Button icon="refresh" variant="secondary" onClick={() => void live.refetch()}>
          {t('audience.refresh')}
        </Button>
      </Card>
    </VoteShell>
  );
}

function ConcertVoteScreen({ sessionId }: { readonly sessionId: string }): JSX.Element {
  const { t } = useTranslation();
  const ballot = useBallot(sessionId);
  const ballotToken = ballot.data?.ballotToken ?? null;
  const voteState = useConcertVoteState(sessionId, ballotToken, hasRead(ballot));
  const round = voteState.data?.state.round ?? null;
  const isRoundOpen = round?.isOpen === true;
  const [isSuggesting, setIsSuggesting] = useState(false);

  return (
    <VoteShell>
      <div className="flex flex-col gap-6">
        <PinnedHeader className="sticky header-scrolls-away:static -mx-4 -mt-[calc(0.5rem+var(--top-inset))] mb-0 flex flex-col gap-1 sm:-mx-8 sm:mb-0 sm:px-8 lg:-mx-9 lg:mb-0 lg:px-9">
          <span className="text-label font-medium uppercase tracking-[0.16em] text-ink-soft">
            {t('audience.pageCrumb')}
          </span>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-display text-display sm:text-display text-ink m-0">
              {t('audience.pageTitle')}
            </h1>
            <Button icon="plus" variant="secondary" onClick={() => setIsSuggesting(true)}>
              {t('audience.suggestTitle')}
            </Button>
          </div>
          {isRoundOpen ? (
            <div className="mt-2">
              <VoteCountdown
                openedAtEpochMs={new Date(round.openedAt).getTime()}
                closesAtEpochMs={new Date(round.closesAt).getTime()}
              />
            </div>
          ) : null}
        </PinnedHeader>

        {isRoundOpen ? (
          <AudienceVoteList
            sessionId={sessionId}
            ballotToken={ballotToken}
            round={round}
            pool={voteState.data?.state.pool ?? []}
            ownVotes={voteState.data?.state.ownVotes ?? []}
          />
        ) : (
          <Card className="flex flex-col gap-3">
            {voteState.data === undefined ? null : (
              <p className="text-ink m-0">{t('audience.noRoundOpen')}</p>
            )}
            <Button icon="refresh" variant="secondary" onClick={() => void voteState.refetch()}>
              {t('audience.refresh')}
            </Button>
          </Card>
        )}

        {isSuggesting ? (
          <Sheet
            title={t('audience.suggestTitle')}
            label={t('audience.suggestTitle')}
            onClose={() => setIsSuggesting(false)}
          >
            <SuggestSongField sessionId={sessionId} ballotToken={ballotToken} />
          </Sheet>
        ) : null}
      </div>
    </VoteShell>
  );
}

// @FollowsBlueprint route-detail-page
export function VotePage(): JSX.Element {
  const { sessionId } = useParams<{ sessionId: string }>();
  if (sessionId === undefined) return <LiveConcertGate />;
  return <ConcertVoteScreen sessionId={sessionId} />;
}
