import { DEFAULT_TARGET_SONG_COUNT } from '@domain/setlist-vote.core';
/** @Feature setlist-voting */

import { indexRows } from '../../lib/found-row.utils';
import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { followSaving } from '../../lib/outbox-saving.setup';
import { useReturnTo } from '../../components/molecules/step-back.hook';
import { BottomActions } from '../../components/atoms/BottomActions';
import { Button } from '../../components/atoms/Button';
import { IconButton } from '../../components/atoms/IconButton';
import { PageHeader } from '../../components/molecules/PageHeader';
import { TargetSongCountField } from '../../components/molecules/TargetSongCountField';
import { DeckProgressBar } from '../../components/molecules/DeckProgressBar';
import { VoteBudgetBar } from '../../components/molecules/VoteBudgetBar';
import { SectionTabs } from '../../components/molecules/SectionTabs';
import { VoteCatalog } from '../../components/organisms/VoteCatalog';
import { VoteClosePanel } from '../../components/organisms/VoteClosePanel';
import { VoteDeck } from '../../components/organisms/VoteDeck';
import { VoteTally } from '../../components/organisms/VoteTally';
import { useMembersList } from '../../lib/queries/members.queries';
import { useSignedInMember } from '../../lib/queries/me.queries';
import { useSetlist } from '../../lib/queries/setlists.queries';
import { useSongsList } from '../../lib/queries/songs.queries';
import {
  useCloseVote,
  useClosingProposal,
  useScoreSong,
  useSetVoteStatus,
  useVoteBoard,
} from '../../lib/queries/voting.queries';
import { readMemberPoints } from '../../lib/queries/voting.utils';
import {
  DEFAULT_VOTE_PANEL,
  isBallotShown,
  isTallyShown,
  isVotingPageState,
  selectCloseIntent,
  selectVoteHeaderAction,
  projectPointsBySongId,
  selectVotePageState,
  type VotePanel,
} from './setlist-vote.core';
import {
  DEFAULT_VOTE_MODE,
  isDeckMode,
  selectScoredSongs,
  selectShuffledDeck,
  type VoteMode,
} from './vote-deck.core';
import { selectSetlistDisplayName } from '../../lib/setlist-name.utils';
import { ReadStatus } from '../../components/molecules/ReadStatus';
import { selectReadOutcome } from '../../lib/read-outcome.utils';

// @FollowsBlueprint organism-query-owning
export function SetlistVotePage(): JSX.Element {
  const { t } = useTranslation();
  const { setlistId = '' } = useParams<{ setlistId: string }>();
  const returnTo = useReturnTo();
  const signedInMember = useSignedInMember();
  const memberId = signedInMember.data?.memberId ?? '';
  const board = useVoteBoard(setlistId);
  const setlist = useSetlist(setlistId);
  const songs = useSongsList();
  const members = useMembersList();
  const scoreSong = useScoreSong(setlistId, memberId);
  const setVoteStatus = useSetVoteStatus(setlistId);
  const closeVote = useCloseVote(setlistId);
  const [isClosingOpen, setIsClosingOpen] = useState<boolean>(false);
  const [wasRefused, setWasRefused] = useState<boolean>(false);
  const [typedTarget, setTypedTarget] = useState<number | null>(null);
  const [cardIndex, setCardIndex] = useState<number>(0);
  const [voteMode, setVoteMode] = useState<VoteMode>(DEFAULT_VOTE_MODE);
  const [votePanel, setVotePanel] = useState<VotePanel>(DEFAULT_VOTE_PANEL);
  const [deckSeed] = useState<string>(() => crypto.randomUUID());
  const proposal = useClosingProposal(setlistId, isClosingOpen);

  const isVoting = isVotingPageState(
    board.data?.status ?? 'locked',
    isClosingOpen,
    board.data !== undefined,
  );
  const pageState = selectVotePageState({
    hasBoard: board.data !== undefined,
    status: board.data?.status ?? 'locked',
    isClosingOpen,
  });

  const targetSongCount = typedTarget ?? board.data?.targetSongCount ?? DEFAULT_TARGET_SONG_COUNT;
  const isDeck = isDeckMode(voteMode);
  const isBallotVisible = isBallotShown(isVoting, votePanel) && signedInMember.data !== undefined;
  const isTallyVisible = isTallyShown(isVoting, votePanel);
  const namesOutcome = selectReadOutcome([songs]);
  const isShowingClosing =
    pageState === 'closing' && proposal.data !== undefined && namesOutcome === 'read';
  const proposedSongIds = (proposal.data ?? []).map((tally) => tally.songId).join(',');
  const songList = songs.data?.songs ?? [];
  const deckSongs = selectShuffledDeck(songList, deckSeed);
  const boardData = board.data;
  const songsById = indexRows(songs.data?.songs);
  const membersById = indexRows(members.data?.members);
  const pointsBySongId = projectPointsBySongId(songList, (songId) =>
    boardData === undefined ? 0 : readMemberPoints(boardData, memberId, songId),
  );
  const scoredSongs = selectScoredSongs(songList, pointsBySongId);
  const closeOrReview = {
    'review-proposal': () => setIsClosingOpen(true),
    'lock-unchanged': () =>
      followSaving(setVoteStatus.mutateAsync({ status: 'locked', targetSongCount }), {
        onSaved: () => returnTo(`/setlists/${setlistId}`),
        onError: () => undefined,
      }),
  } as const;

  const closeVoteButton = (
    <Button
      icon="check"
      type="button"
      variant="primary"
      onClick={() => closeOrReview[selectCloseIntent(board.data?.tallies.length ?? 0)]()}
    >
      {t('voting.openClosing')}
    </Button>
  );
  const openVoteButton = (
    <Button
      icon="vote"
      type="button"
      variant="primary"
      onClick={() => setVoteStatus.mutate({ status: 'voting', targetSongCount })}
    >
      {t('voting.openVote')}
    </Button>
  );
  const stripActionByKind = {
    'back-to-vote': null,
    'close-vote': closeVoteButton,
    'open-vote': openVoteButton,
  } as const;
  const headerExtraByKind = {
    'back-to-vote': (
      <IconButton
        icon="close"
        label={t('voting.backToVote')}
        onClick={() => setIsClosingOpen(false)}
      />
    ),
    'close-vote': null,
    'open-vote': null,
  } as const;
  const headerAction = selectVoteHeaderAction(pageState);
  const stripAction = board.data === undefined ? null : stripActionByKind[headerAction];
  const displayedName =
    setlist.data === undefined
      ? t('setlist.title')
      : selectSetlistDisplayName(setlist.data.setlist.name, t('voting.untitled'));

  return (
    <section className="flex flex-col gap-4 pt-4 pb-8 sm:pt-7">
      <PageHeader
        className="mx-0 mb-0 sm:mx-0 sm:mb-0 lg:mx-0 lg:mb-0"
        back={{ to: `/setlists/${setlistId}`, label: displayedName }}
        title={t('voting.pageTitle')}
        actions={headerExtraByKind[headerAction]}
      />
      <div className="flex flex-col gap-1 px-4">
        <p className="m-0 text-meta text-ink-soft">{t('voting.howItRunsScore')}</p>
        <p className="m-0 text-meta text-ink-soft">{t('voting.howItRunsClose')}</p>
      </div>

      {board.data === undefined ? null : (
        <TargetSongCountField
          value={targetSongCount}
          onChange={setTypedTarget}
          onCommit={() => setVoteStatus.mutate({ status: 'voting', targetSongCount })}
          isVoting={isVoting}
        />
      )}

      {isShowingClosing ? (
        <VoteClosePanel
          key={proposedSongIds}
          proposal={proposal.data}
          songsById={songsById}
          addableSongs={songList}
          targetSongCount={board.data?.targetSongCount ?? 0}
          isClosing={closeVote.isPending}
          onCancel={() => setIsClosingOpen(false)}
          onClose={(songIds) => {
            followSaving(closeVote.mutateAsync({ songIds }), {
              onSaved: () => returnTo(`/setlists/${setlistId}`),
              onError: () => undefined,
            });
          }}
        />
      ) : null}

      {isVoting ? (
        <SectionTabs
          label={t('voting.panelLabel')}
          tabs={[
            { value: 'ballot', label: t('voting.panelBallot'), icon: 'vote' },
            { value: 'results', label: t('voting.panelResults'), icon: 'chart' },
          ]}
          value={votePanel}
          onChange={setVotePanel}
          className="mx-4"
        />
      ) : null}

      {isBallotVisible ? (
        <>
          <VoteBudgetBar
            total={board.data?.budget.total ?? 0}
            remaining={board.data?.budget.remaining ?? 0}
            isExhausted={wasRefused}
          />
          <SectionTabs
            label={t('voting.modeLabel')}
            tabs={[
              { value: 'list', label: t('voting.modeList'), icon: 'catalog' },
              { value: 'deck', label: t('voting.modeDeck'), icon: 'vote' },
            ]}
            value={voteMode}
            onChange={setVoteMode}
            className="mx-4"
          />
          {songs.data === undefined ? null : isDeck ? (
            <>
              <DeckProgressBar deckLength={deckSongs.length} cardIndex={cardIndex} />
              <div className="px-4">
                <VoteDeck
                  songs={deckSongs}
                  lastScoredAt={board.data?.lastScoredAt ?? null}
                  remainingPoints={board.data?.budget.remaining ?? 0}
                  pointsBySongId={pointsBySongId}
                  cardIndex={cardIndex}
                  onAdvance={setCardIndex}
                  onExhausted={() => setWasRefused(true)}
                  onScore={(songId, points) => {
                    setWasRefused(false);
                    scoreSong.mutate({ songId, points });
                  }}
                />
              </div>
              <VoteCatalog
                songs={scoredSongs}
                lastScoredAt={board.data?.lastScoredAt ?? null}
                remainingPoints={board.data?.budget.remaining ?? 0}
                pointsBySongId={pointsBySongId}
                onExhausted={() => setWasRefused(true)}
                onScore={(songId, points) => {
                  setWasRefused(false);
                  scoreSong.mutate({ songId, points });
                }}
              />
            </>
          ) : (
            <VoteCatalog
              songs={songList}
              lastScoredAt={board.data?.lastScoredAt ?? null}
              remainingPoints={board.data?.budget.remaining ?? 0}
              pointsBySongId={pointsBySongId}
              onExhausted={() => setWasRefused(true)}
              onScore={(songId, points) => {
                setWasRefused(false);
                scoreSong.mutate({ songId, points });
              }}
            />
          )}
        </>
      ) : null}

      {isTallyVisible && board.data !== undefined ? (
        <ReadStatus outcome={namesOutcome}>
          <VoteTally tallies={board.data.tallies} songsById={songsById} membersById={membersById} />
        </ReadStatus>
      ) : null}
      {stripAction === null ? null : <BottomActions>{stripAction}</BottomActions>}
    </section>
  );
}
